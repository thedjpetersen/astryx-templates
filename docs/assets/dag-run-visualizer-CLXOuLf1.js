var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pipeline DAG Run Visualizer: one nightly pipeline, its runs, and what failed.
 *
 * Frame: LayoutHeader (mark, schedule switch, backfill, run now) | LayoutPanel
 * start 272: runs, each with a strip of task results | LayoutContent: the task
 * graph over a timing chart | LayoutPanel end 380: the selected task.
 *
 * Every region reads one list of runs. Retrying a task queues it and everything
 * after it, then a small clock walks the graph: a task starts when all of its
 * parents are done, so the graph, timing chart, run list and log move together.
 *
 * Responsive contract:
 * - >=1200px: runs, graph and task side by side.
 * - <1200px: the task opens in an end Drawer.
 * - <900px: the run list becomes a picker above the graph.
 * - The graph measures its own width, so three nodes fit across a phone.
 *
 * Container policy: hairlines between regions; only graph nodes are boxes.
 *
 * Color policy: tokens plus one cobalt, which also means running. Failed,
 * done and waiting each have one ink, always paired with a glyph.
 *
 * Fixture policy: fixed dates and durations. The clock only moves after a
 * retry, a backfill or a manual run, and it counts pipeline seconds.
 */

import {useCallback, useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {Button} from '@astryxdesign/core/Button';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {CalendarRangeIcon, CheckIcon, PlayIcon, RotateCwIcon, XIcon} from 'lucide-react';

// ============= PIPELINE =============

type TaskState = 'done' | 'failed' | 'running' | 'queued' | 'blocked';

interface TaskDef {
  id: string;
  /** Row in the graph, top to bottom. */
  row: number;
  /** Position across a three column grid; halves sit between columns. */
  col: number;
  parents: string[];
  usual: number;
  rows: string;
  about: string;
}

const TASKS: TaskDef[] = [
  {id: 'raw_orders', row: 0, col: 0, parents: [], usual: 95, rows: '184,220', about: 'Copies yesterday’s orders out of the store database.'},
  {id: 'raw_payments', row: 0, col: 1, parents: [], usual: 140, rows: '191,806', about: 'Pages through the payment provider’s API for yesterday’s charges and refunds.'},
  {id: 'fx_rates', row: 0, col: 2, parents: [], usual: 16, rows: '34', about: 'Fetches the closing exchange rate for each currency we sell in.'},
  {id: 'stg_orders', row: 1, col: 0, parents: ['raw_orders'], usual: 60, rows: '183,977', about: 'Drops test orders and gives every order one row.'},
  {id: 'stg_payments', row: 1, col: 1.5, parents: ['raw_payments', 'fx_rates'], usual: 75, rows: '191,806', about: 'Converts each charge to US dollars and pairs refunds with their charge.'},
  {id: 'fct_revenue', row: 2, col: 1, parents: ['stg_orders', 'stg_payments'], usual: 210, rows: '183,977', about: 'Joins orders to payments. Every revenue number in the company reads this table.'},
  {id: 'row_checks', row: 3, col: 0, parents: ['fct_revenue'], usual: 28, rows: '12', about: 'Compares row counts and totals with the payment provider’s own report.'},
  {id: 'by_region', row: 3, col: 1, parents: ['fct_revenue'], usual: 64, rows: '1,140', about: 'Daily revenue for each sales region.'},
  {id: 'by_plan', row: 3, col: 2, parents: ['fct_revenue'], usual: 52, rows: '312', about: 'Daily revenue for each subscription plan.'},
  {id: 'finance_sheet', row: 4, col: 0.5, parents: ['row_checks', 'by_region'], usual: 34, rows: '1,140', about: 'Writes the regional totals to the sheet Finance opens at 8 AM.'},
  {id: 'exec_tiles', row: 4, col: 1.5, parents: ['by_region', 'by_plan'], usual: 46, rows: '1,452', about: 'Refreshes the cached tiles behind the company dashboard.'},
];

const TASK_BY_ID = new Map(TASKS.map(task => [task.id, task]));

function downstreamOf(id: string): string[] {
  const found = new Set<string>([id]);
  // TASKS is in dependency order, so one pass reaches everything.
  for (const task of TASKS) {
    if (task.parents.some(parent => found.has(parent))) found.add(task.id);
  }
  found.delete(id);
  return [...found];
}

// ============= RUNS =============

interface Attempt {
  start: number;
  length: number;
  state: 'done' | 'failed' | 'running';
}

interface TaskRun {
  state: TaskState;
  attempts: Attempt[];
  isMarked?: boolean;
}

interface Run {
  id: string;
  /** Business day the run covers, November 2026. */
  day: number;
  trigger: 'schedule' | 'manual' | 'backfill';
  /** Seconds since the run started. */
  clock: number;
  tasks: Record<string, TaskRun>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** November 1, 2026 is a Sunday. */
function dayLabel(day: number): string {
  const inOctober = day < 1;
  const weekday = WEEKDAYS[(((day - 1) % 7) + 7) % 7];
  return \`\${weekday}, \${inOctober ? \`Oct \${31 + day}\` : \`Nov \${day}\`}\`;
}

function lengthOf(task: TaskDef, day: number): number {
  const wobble = ((day * 17 + task.id.length * 29 + task.usual) % 23) - 9;
  return Math.max(8, Math.round(task.usual * (1 + wobble / 100)));
}

interface RunPlan {
  day: number;
  fails?: string;
  /** Extra time a task took that day, as a multiplier. */
  slow?: [string, number];
  /** A task that failed once and then passed. */
  flaky?: string;
}

function buildRun({day, fails, slow, flaky}: RunPlan): Run {
  const tasks: Record<string, TaskRun> = {};
  const ends: Record<string, number> = {};
  let clock = 0;
  for (const task of TASKS) {
    if (task.parents.some(parent => tasks[parent].state !== 'done')) {
      tasks[task.id] = {state: 'blocked', attempts: []};
      continue;
    }
    let start = 4 + Math.max(0, ...task.parents.map(parent => ends[parent]));
    const length = Math.round(lengthOf(task, day) * (slow?.[0] === task.id ? slow[1] : 1));
    const attempts: Attempt[] = [];
    const misses = fails === task.id ? 3 : flaky === task.id ? 1 : 0;
    for (let i = 0; i < misses; i++) {
      const cut = Math.round(length * [0.62, 0.48, 0.71][i]);
      attempts.push({start, length: cut, state: 'failed'});
      start += cut + 45;
    }
    if (fails !== task.id) attempts.push({start, length, state: 'done'});
    const last = attempts[attempts.length - 1];
    ends[task.id] = last.start + last.length;
    clock = Math.max(clock, ends[task.id]);
    tasks[task.id] = {state: fails === task.id ? 'failed' : 'done', attempts};
  }
  return {id: \`nov-\${day}\`, day, trigger: 'schedule', clock, tasks};
}

function queuedRun(id: string, day: number, trigger: Run['trigger']): Run {
  return {
    id,
    day,
    trigger,
    clock: 0,
    tasks: Object.fromEntries(TASKS.map(task => [task.id, {state: 'queued' as const, attempts: []}])),
  };
}

const RUNS: Run[] = [
  {day: 12, fails: 'raw_payments'},
  {day: 11},
  {day: 10},
  {day: 9, flaky: 'raw_payments'},
  {day: 8, slow: ['fct_revenue', 2.3] as [string, number]},
  {day: 7},
  {day: 6},
  {day: 5, fails: 'row_checks'},
  {day: 4},
  {day: 3},
  {day: 2, flaky: 'stg_payments'},
  {day: 1},
].map(buildRun);

function statesOf(run: Run): TaskState[] {
  return TASKS.map(task => run.tasks[task.id].state);
}

function runState(run: Run): TaskState {
  const states = statesOf(run);
  if (states.includes('running')) return 'running';
  if (states.includes('queued')) return run.clock === 0 ? 'queued' : 'running';
  if (states.includes('failed')) return 'failed';
  return states.includes('blocked') ? 'blocked' : 'done';
}

/** Queue a task and everything after it. */
function retryFrom(run: Run, id: string): Run {
  const tasks = {...run.tasks};
  for (const next of [id, ...downstreamOf(id)]) tasks[next] = {state: 'queued', attempts: tasks[next].attempts};
  return {...run, clock: run.clock + 30, tasks};
}

function markDone(run: Run, id: string): Run {
  const tasks = {...run.tasks, [id]: {...run.tasks[id], state: 'done' as const, isMarked: true}};
  for (const next of downstreamOf(id)) {
    if (tasks[next].state === 'blocked') tasks[next] = {...tasks[next], state: 'queued'};
  }
  return {...run, clock: run.clock + 5, tasks};
}

const STEP = 9;

/** Move the oldest active run forward by one step. Only one run goes at a time. */
function advance(runs: Run[]): Run[] {
  const active = [...runs].reverse().find(run => runState(run) === 'running') ?? [...runs].reverse().find(run => runState(run) === 'queued');
  if (!active) return runs;
  const clock = active.clock + STEP;
  const tasks = {...active.tasks};
  for (const task of TASKS) {
    const now = tasks[task.id];
    const last = now.attempts[now.attempts.length - 1];
    if (now.state === 'running') {
      const length = lengthOf(task, active.day);
      const isOver = clock - last.start >= length;
      const updated: Attempt = {start: last.start, length: isOver ? length : clock - last.start, state: isOver ? 'done' : 'running'};
      tasks[task.id] = {state: isOver ? 'done' : 'running', attempts: [...now.attempts.slice(0, -1), updated]};
    } else if (now.state === 'queued' && task.parents.every(parent => tasks[parent].state === 'done')) {
      tasks[task.id] = {state: 'running', attempts: [...now.attempts, {start: clock, length: 0, state: 'running'}]};
    } else if (now.state === 'queued' && task.parents.some(parent => tasks[parent].state === 'failed' || tasks[parent].state === 'blocked')) {
      tasks[task.id] = {...now, state: 'blocked'};
    }
  }
  const next = {...active, clock, tasks};
  return runs.map(run => (run.id === active.id ? next : run));
}

// ============= WORDS =============

function took(seconds: number): string {
  const total = Math.round(seconds);
  if (total < 60) return \`\${total}s\`;
  return \`\${Math.floor(total / 60)}m \${String(total % 60).padStart(2, '0')}s\`;
}

/** Every run starts at 2:00 AM; \`offset\` is seconds after that. */
function clockTime(offset: number, withSeconds = false): string {
  const total = Math.round(offset);
  const minutes = Math.floor(total / 60);
  const hour = 2 + Math.floor(minutes / 60);
  const seconds = withSeconds ? \`:\${String(total % 60).padStart(2, '0')}\` : '';
  return \`\${hour}:\${String(minutes % 60).padStart(2, '0')}\${seconds}\${withSeconds ? '' : ' AM'}\`;
}

const STATE_WORD: Record<TaskState, string> = {
  done: 'Done',
  failed: 'Failed',
  running: 'Running',
  queued: 'Queued',
  blocked: 'Didn’t run',
};

function runSentence(run: Run): string {
  const state = runState(run);
  const states = statesOf(run);
  if (state === 'queued') return 'Waiting for the run before it to finish.';
  if (state === 'running') {
    const left = states.filter(one => one !== 'done').length;
    return \`\${TASKS.length - left} of \${TASKS.length} tasks done.\`;
  }
  if (state === 'failed') {
    const failed = TASKS.filter(task => run.tasks[task.id].state === 'failed');
    const held = states.filter(one => one === 'blocked').length;
    return \`\${failed.map(task => task.id).join(' and ')} failed, so \${held} \${held === 1 ? 'task' : 'tasks'} after it didn’t run.\`;
  }
  return \`All \${TASKS.length} tasks done in \${took(run.clock)}.\`;
}

function taskNote(task: TaskDef, now: TaskRun): string {
  const last = now.attempts[now.attempts.length - 1];
  if (now.isMarked) return 'Marked done';
  if (now.state === 'done' || now.state === 'running') return took(last.length);
  if (now.state === 'failed') return \`Failed \${now.attempts.length}×\`;
  return STATE_WORD[now.state];
}

interface LogLine {
  at: number;
  text: string;
  isError?: boolean;
}

const FAILURES: Record<string, string> = {
  raw_payments: 'HTTP 503 from api.payments.example/v2/charges, page 41 of 60',
  stg_payments: 'could not serialize access to stg_payments, will retry',
  row_checks: 'order total is $18,204.10 above the provider’s report, limit is $500',
};

function logFor(task: TaskDef, attempt: Attempt, number: number): LogLine[] {
  const total = attempt.state === 'running' ? task.usual : attempt.length;
  const reads = task.parents.length > 0 ? \`read \${task.parents.join(', ')}\` : 'connected to source';
  const lines: LogLine[] = [
    {at: 0, text: \`start \${task.id}, attempt \${number}\`},
    {at: total * 0.06, text: reads},
    {at: total * 0.34, text: 'wrote 1 of 3 partitions'},
    {at: total * 0.58, text: 'wrote 2 of 3 partitions'},
  ];
  if (attempt.state === 'failed') {
    return [
      ...lines.slice(0, 3),
      {at: total - 1, text: FAILURES[task.id] ?? 'worker stopped answering', isError: true},
      {at: total, text: 'exit 1, partitions rolled back', isError: true},
    ];
  }
  lines.push({at: total * 0.9, text: 'wrote 3 of 3 partitions'}, {at: total, text: \`done, \${task.rows} rows\`});
  return lines.filter(line => line.at <= attempt.length);
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1F4FD8, #8FB0FF)',
  '--color-text-accent': 'light-dark(#1F4FD8, #8FB0FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #071A4A)',
  '--color-accent-muted': 'light-dark(rgba(31, 79, 216, 0.08), rgba(143, 176, 255, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #101318)',
  '--color-background-surface': 'light-dark(#FFFFFF, #101318)',
  '--color-text-secondary': 'light-dark(#59616E, #A1A9B6)',
  '--dag-stage': 'light-dark(#F5F7FA, #0B0D11)',
  '--dag-node': 'light-dark(#FFFFFF, #181C23)',
  '--dag-line': 'light-dark(#B4BCC9, #4A5361)',
  '--dag-done': 'light-dark(#1A7F52, #5FD39A)',
  '--dag-failed': 'light-dark(#C9252D, #FF8A85)',
  '--dag-failed-wash': 'light-dark(#FFF1F0, #331A1C)',
  '--dag-idle': 'light-dark(#8A93A1, #7C8695)',
  '--dag-done-soft': 'light-dark(#8CCBAE, #2F6B50)',
} as CSSProperties;

const STATE_INK: Record<TaskState, string> = {
  done: 'var(--dag-done)',
  failed: 'var(--dag-failed)',
  running: 'var(--color-accent)',
  queued: 'var(--dag-idle)',
  blocked: 'var(--dag-idle)',
};

const NO_PANEL = '@media (max-width: 1199px)';
const NO_RAIL = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 640px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const march = stylex.keyframes({to: {strokeDashoffset: -20}});
const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 10, minHeight: 36},
  brand: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  schedule: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginInlineEnd: 'auto',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  scheduleWords: {display: {default: 'inline', [PHONE]: 'none'}},
  headerActions: {display: 'flex', gap: 8},

  // ---- runs ----
  railHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingInline: 20, paddingBlockStart: 18, paddingBlockEnd: 8},
  railTitle: {fontSize: 15, lineHeight: '20px'},
  railNote: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  runList: {margin: 0, padding: 0, paddingInline: 8, paddingBlockEnd: 16, listStyle: 'none'},
  run: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    columnGap: 8,
    rowGap: 7,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 9,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  runOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  runDay: {fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  runKind: {fontWeight: 400, color: 'var(--color-text-secondary)', marginInlineStart: 6},
  runTook: {color: 'var(--color-text-secondary)', fontSize: 13},
  strip: {gridColumn: '2 / -1', display: 'flex', gap: 2, height: 6},
  cell: (ink: string) => ({flexGrow: 1, flexBasis: 0, borderRadius: 1.5, backgroundColor: ink}),
  cellHollow: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--dag-line)'},

  // ---- run summary ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  picker: {paddingInline: 16, paddingBlockStart: 14, display: {default: 'none', [NO_RAIL]: 'block'}},
  summary: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 14,
  },
  summaryWords: {flexGrow: 1, flexBasis: 220, minWidth: 0},
  summaryTitle: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  summaryNote: {margin: 0, marginBlockStart: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- graph ----
  stage: {
    backgroundColor: 'var(--dag-stage)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    paddingBlock: 22,
    paddingInline: {default: 24, [PHONE]: 12},
  },
  graph: (height: number) => ({position: 'relative', height}),
  edges: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none'},
  edgeLive: {
    strokeDasharray: '6 4',
    animationName: {default: march, [STILL]: 'none'},
    animationDuration: '0.7s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  place: (left: number, top: number, width: number, height: number) => ({left, top, width, height}),
  node: {
    position: 'absolute',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignContent: 'center',
    rowGap: 1,
    boxSizing: 'border-box',
    paddingInline: {default: 14, [PHONE]: 10},
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 10,
    backgroundColor: 'var(--dag-node)',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    boxShadow: {default: 'none', ':hover': 'var(--shadow-low)'},
    transitionProperty: 'box-shadow, border-color',
    transitionDuration: '0.15s',
  },
  nodeIdle: {borderStyle: 'dashed', backgroundColor: 'var(--dag-stage)'},
  nodeFailed: {borderColor: 'var(--dag-failed)', backgroundColor: 'var(--dag-failed-wash)'},
  nodeRunning: {borderColor: 'var(--color-accent)'},
  nodeOn: {boxShadow: {default: '0 0 0 2px var(--color-accent)', ':hover': '0 0 0 2px var(--color-accent)'}, borderColor: 'transparent', borderStyle: 'solid'},
  nodeName: {
    fontSize: {default: 14, [PHONE]: 12.5},
    lineHeight: '19px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  nodeNote: {display: 'flex', alignItems: 'center', gap: 5, fontSize: {default: 13, [PHONE]: 12}, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  ink: (color: string) => ({color}),
  spin: {
    transformOrigin: 'center',
    animationName: {default: spin, [STILL]: 'none'},
    animationDuration: '0.9s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },

  // ---- timing ----
  timing: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 14, paddingBlockEnd: 14, flexGrow: 1},
  timingTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 6},
  lanes: {position: 'relative'},
  lane: {
    display: 'grid',
    gridTemplateColumns: {default: '132px minmax(0, 1fr)', [PHONE]: '106px minmax(0, 1fr)'},
    alignItems: 'center',
    width: '100%',
    height: 22,
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  laneOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  laneTrack: {position: 'relative', height: '100%'},
  bar: (left: string, width: string, ink: string) => ({insetInlineStart: left, width, backgroundColor: ink}),
  barBase: {position: 'absolute', top: 5, height: 12, minWidth: 3, borderRadius: 3},
  barWord: (left: string) => ({insetInlineStart: left}),
  barWordBase: {position: 'absolute', top: 2, marginInlineStart: 3, paddingInlineEnd: 4, backgroundColor: 'var(--color-background-body)', fontSize: 12, lineHeight: '18px', fontWeight: 400, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', paddingInlineStart: 3},
  scale: {display: 'grid', gridTemplateColumns: {default: '132px minmax(0, 1fr)', [PHONE]: '106px minmax(0, 1fr)'}, marginBlockStart: 6},
  scaleTrack: {position: 'relative', height: 16, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  tick: (left: string) => ({position: 'absolute', insetInlineStart: left, whiteSpace: 'nowrap'}),
  gridLines: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, insetInlineStart: {default: 132, [PHONE]: 106}, pointerEvents: 'none'},
  gridLine: (left: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width: 1, backgroundColor: 'var(--color-border)'}),

  // ---- task ----
  task: {paddingBlock: 20, paddingInline: {default: 24, [PHONE]: 16}},
  taskTop: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32},
  taskName: {fontSize: 20, lineHeight: '28px', letterSpacing: '-0.01em', marginInlineEnd: 'auto', overflowWrap: 'anywhere'},
  taskAbout: {margin: 0, marginBlockStart: 6, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 16},
  actionNote: {margin: 0, marginBlockStart: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(4, auto)', justifyContent: 'space-between', gap: 12, margin: 0, marginBlockStart: 22},
  fact: {display: 'flex', flexDirection: 'column-reverse'},
  factValue: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap'},
  factName: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  section: {marginBlockStart: 26},
  sectionTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 10},
  history: {display: 'flex', alignItems: 'flex-end', gap: 4, height: 64, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  historyBar: {
    display: 'flex',
    alignItems: 'flex-end',
    flexGrow: 1,
    flexBasis: 0,
    height: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 3,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  historyFill: (height: string, ink: string) => ({width: '100%', height, backgroundColor: ink, borderRadius: '3px 3px 0 0'}),
  historyEnds: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 5, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  attempts: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockEnd: 10},
  attempt: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 7,
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  attemptOn: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  log: {
    margin: 0,
    paddingBlock: 12,
    paddingInline: 14,
    listStyle: 'none',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--dag-stage)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '20px',
  },
  logLine: {display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr)', columnGap: 8},
  logTime: {color: 'var(--color-text-secondary)'},
  logText: {overflowWrap: 'anywhere'},
  logError: {color: 'var(--dag-failed)'},
  quiet: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},

  // ---- backfill ----
  dialogBody: {display: 'flex', flexDirection: 'column', gap: 16, paddingBlock: 16},
  dates: {display: 'grid', gridTemplateColumns: {default: '1fr 1fr', [PHONE]: '1fr'}, gap: 12},
  dialogActions: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2">
        <path d="M14 9.500v2.500c0 3-5.500 2-5.500 5.500M14 12c0 3 5.500 2 5.500 5.500" />
      </g>
      <g fill="var(--color-on-accent)">
        <circle cx="14" cy="8" r="2.600" />
        <circle cx="8.500" cy="19.500" r="2.600" />
        <circle cx="19.500" cy="19.500" r="2.600" />
      </g>
    </svg>
  );
}

function StateGlyph({state, size = 14}: {state: TaskState; size?: number}) {
  const ink = STATE_INK[state];
  const paper = 'var(--dag-node)';
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" role="img" aria-label={STATE_WORD[state]} style={{flexShrink: 0}}>
      {state === 'done' && (
        <>
          <circle cx="7" cy="7" r="6.500" fill={ink} />
          <path d="m4.200 7.200 1.900 1.900 3.600-4" fill="none" stroke={paper} strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {state === 'failed' && (
        <>
          <circle cx="7" cy="7" r="6.500" fill={ink} />
          <path d="m4.800 4.800 4.400 4.400m0-4.400-4.400 4.400" stroke={paper} strokeWidth="1.600" strokeLinecap="round" />
        </>
      )}
      {state === 'running' && (
        <g {...stylex.props(s.spin)}>
          <circle cx="7" cy="7" r="5.600" fill="none" stroke={ink} strokeWidth="1.800" opacity="0.25" />
          <path d="M7 1.400A5.600 5.600 0 0 1 12.600 7" fill="none" stroke={ink} strokeWidth="1.800" strokeLinecap="round" />
        </g>
      )}
      {state === 'queued' && (
        <>
          <circle cx="7" cy="7" r="5.700" fill="none" stroke={ink} strokeWidth="1.500" />
          <path d="M7 4.200V7l1.900 1.200" fill="none" stroke={ink} strokeWidth="1.400" strokeLinecap="round" />
        </>
      )}
      {state === 'blocked' && <circle cx="7" cy="7" r="5.700" fill="none" stroke={ink} strokeWidth="1.500" strokeDasharray="2.600 2.370" />}
    </svg>
  );
}

function ResultStrip({run}: {run: Run}) {
  return (
    <span {...stylex.props(s.strip)} aria-hidden="true">
      {TASKS.map(task => {
        const state = run.tasks[task.id].state;
        const isHollow = state === 'queued' || state === 'blocked';
        return <span key={task.id} {...stylex.props(s.cell(state === 'done' ? 'var(--dag-done-soft)' : STATE_INK[state]), isHollow && s.cellHollow)} />;
      })}
    </span>
  );
}

const TRIGGER_WORD: Record<Run['trigger'], string> = {schedule: '', manual: 'by hand', backfill: 'backfill'};

interface RunListProps {
  runs: Run[];
  selectedId: string;
  onSelect: (id: string) => void;
}

function RunList({runs, selectedId, onSelect}: RunListProps) {
  const failed = runs.filter(run => runState(run) === 'failed').length;
  return (
    <>
      <div {...stylex.props(s.railHead)}>
        <Heading level={2} xstyle={s.railTitle}>
          Runs
        </Heading>
        <span {...stylex.props(s.railNote)}>{failed === 0 ? 'None failed' : \`\${failed} of \${runs.length} failed\`}</span>
      </div>
      <ul {...stylex.props(s.runList)}>
        {runs.map(run => {
          const state = runState(run);
          return (
            <li key={run.id}>
              <button type="button" aria-current={run.id === selectedId || undefined} onClick={() => onSelect(run.id)} {...stylex.props(s.run, run.id === selectedId && s.runOn)}>
                <StateGlyph state={state} size={16} />
                <span {...stylex.props(s.runDay)}>
                  {dayLabel(run.day)}
                  {run.trigger !== 'schedule' && <span {...stylex.props(s.runKind)}>{TRIGGER_WORD[run.trigger]}</span>}
                </span>
                <span {...stylex.props(s.runTook)}>{state === 'queued' ? 'Queued' : took(run.clock)}</span>
                <ResultStrip run={run} />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

interface GraphProps {
  run: Run;
  selectedId: string;
  onSelect: (id: string) => void;
}

function Graph({run, selectedId, onSelect}: GraphProps) {
  const [attach, width] = useWidth();
  const isTight = width < 560;
  const gap = isTight ? 8 : 36;
  const nodeWidth = Math.min(212, Math.floor((width - gap * 2) / 3));
  const nodeHeight = isTight ? 52 : 50;
  const rowGap = isTight ? 34 : 32;
  const left0 = Math.floor((width - (nodeWidth * 3 + gap * 2)) / 2);
  const x = (task: TaskDef) => left0 + task.col * (nodeWidth + gap);
  const y = (task: TaskDef) => task.row * (nodeHeight + rowGap);
  const height = 5 * nodeHeight + 4 * rowGap;
  const related = new Set([selectedId, ...downstreamOf(selectedId)]);

  const edges = TASKS.flatMap(task =>
    task.parents.map((parentId, index) => {
      const parent = TASK_BY_ID.get(parentId)!;
      const children = TASKS.filter(other => other.parents.includes(parentId));
      const out = (children.indexOf(task) - (children.length - 1) / 2) * Math.min(18, nodeWidth / 5);
      const into = (index - (task.parents.length - 1) / 2) * Math.min(22, nodeWidth / 5);
      const x1 = x(parent) + nodeWidth / 2 + out;
      const y1 = y(parent) + nodeHeight;
      const x2 = x(task) + nodeWidth / 2 + into;
      const y2 = y(task) - 2;
      const bend = rowGap * 0.62;
      const state = run.tasks[task.id].state;
      return {
        id: \`\${parentId}-\${task.id}\`,
        d: \`M\${x1} \${y1}C\${x1} \${y1 + bend} \${x2} \${y2 - bend} \${x2} \${y2}\`,
        tip: \`M\${x2 - 4} \${y2 - 5}L\${x2} \${y2}L\${x2 + 4} \${y2 - 5}\`,
        state,
        isRelated: related.has(parentId) && related.has(task.id),
      };
    }),
  );

  return (
    <div ref={attach} {...stylex.props(s.graph(height))} role="group" aria-label="Task graph">
      {width > 0 && (
        <>
          <svg {...stylex.props(s.edges)} aria-hidden="true">
            {[...edges]
              .sort((a, b) => Number(a.isRelated) - Number(b.isRelated))
              .map(edge => {
                const stroke = edge.isRelated || edge.state === 'running' ? 'var(--color-accent)' : 'var(--dag-line)';
                const isWaiting = edge.state === 'blocked' || edge.state === 'queued';
                return (
                  <g key={edge.id} fill="none" stroke={stroke} strokeWidth={edge.isRelated ? 2 : 1.5} strokeLinecap="round">
                    <path d={edge.d} strokeDasharray={isWaiting ? '3 5' : undefined} {...stylex.props(edge.state === 'running' && s.edgeLive)} />
                    <path d={edge.tip} strokeLinejoin="round" />
                  </g>
                );
              })}
          </svg>
          {TASKS.map(task => {
            const now = run.tasks[task.id];
            const isIdle = now.state === 'blocked' || now.state === 'queued';
            return (
              <button
                key={task.id}
                type="button"
                aria-pressed={task.id === selectedId}
                onClick={() => onSelect(task.id)}
                {...stylex.props(
                  s.node,
                  s.place(x(task), y(task), nodeWidth, nodeHeight),
                  isIdle && s.nodeIdle,
                  now.state === 'failed' && s.nodeFailed,
                  now.state === 'running' && s.nodeRunning,
                  task.id === selectedId && s.nodeOn,
                )}>
                <span {...stylex.props(s.nodeName)}>{task.id}</span>
                <span {...stylex.props(s.nodeNote, now.state === 'failed' && s.ink('var(--dag-failed)'))}>
                  <StateGlyph state={now.state} size={13} />
                  {taskNote(task, now)}
                </span>
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}

function Timing({run, selectedId, onSelect}: GraphProps) {
  // Leave room at the end for the duration that follows the last bar.
  const span = Math.max(300, run.clock) * 1.18;
  const step = [120, 240, 300, 600, 1200, 1800].find(size => span / size <= 5) ?? 3600;
  const ticks = Array.from({length: Math.floor((span * 0.94) / step) + 1}, (_, i) => i * step);
  const at = (seconds: number) => \`\${(seconds / span) * 100}%\`;
  return (
    <section {...stylex.props(s.timing)}>
      <Heading level={3} xstyle={s.timingTitle}>
        Timing
      </Heading>
      <div {...stylex.props(s.lanes)}>
        <div {...stylex.props(s.gridLines)} aria-hidden="true">
          {ticks.map(tick => (
            <span key={tick} {...stylex.props(s.gridLine(at(tick)))} />
          ))}
        </div>
        {TASKS.map(task => {
          const now = run.tasks[task.id];
          const last = now.attempts[now.attempts.length - 1];
          const isOn = task.id === selectedId;
          return (
            <button key={task.id} type="button" aria-label={\`\${task.id}, \${taskNote(task, now)}\`} onClick={() => onSelect(task.id)} {...stylex.props(s.lane, isOn && s.laneOn)}>
              <span>{task.id}</span>
              <span {...stylex.props(s.laneTrack)}>
                {now.attempts.map((attempt, i) => (
                  <span key={i} {...stylex.props(s.barBase, s.bar(at(attempt.start), at(attempt.length), attempt.state === 'done' && !isOn ? 'var(--dag-done-soft)' : STATE_INK[attempt.state]))} />
                ))}
                <span {...stylex.props(s.barWordBase, s.barWord(last ? at(last.start + last.length) : '0%'))}>
                  {last && (now.state === 'done' || now.state === 'running') ? took(last.length) : now.state === 'failed' ? 'failed' : STATE_WORD[now.state].toLowerCase()}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.scale)} aria-hidden="true">
        <span />
        <div {...stylex.props(s.scaleTrack)}>
          {ticks.map(tick => (
            <span key={tick} {...stylex.props(s.tick(at(tick)))}>
              {clockTime(tick)}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

interface TaskPanelProps {
  task: TaskDef;
  run: Run;
  runs: Run[];
  onRetry: () => void;
  onMark: () => void;
  onSelectRun: (id: string) => void;
  onClose?: () => void;
}

function TaskPanel({task, run, runs, onRetry, onMark, onSelectRun, onClose}: TaskPanelProps) {
  const now = run.tasks[task.id];
  const [picked, setPicked] = useState<number | null>(null);
  const shown = picked !== null && picked < now.attempts.length ? picked : now.attempts.length - 1;
  const attempt = now.attempts[shown];
  const last = now.attempts[now.attempts.length - 1];
  const after = downstreamOf(task.id).length;
  const isBusy = now.state === 'running' || now.state === 'queued';
  const blocker = TASKS.find(other => run.tasks[other.id].state === 'failed' && downstreamOf(other.id).includes(task.id));

  const oldestFirst = [...runs].reverse().sort((a, b) => a.day - b.day);
  const history = oldestFirst.map(other => {
    const theirs = other.tasks[task.id];
    const final = theirs.attempts[theirs.attempts.length - 1];
    return {id: other.id, day: other.day, state: theirs.state, length: final?.length ?? 0};
  });
  const longest = Math.max(task.usual, ...history.map(one => one.length));

  return (
    <article {...stylex.props(s.task)}>
      <div {...stylex.props(s.taskTop)}>
        <StateGlyph state={now.state} size={18} />
        <Heading level={2} xstyle={s.taskName}>
          {task.id}
        </Heading>
        {onClose && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />}
      </div>
      <p {...stylex.props(s.taskAbout)}>{task.about}</p>
      {now.state === 'blocked' && blocker ? (
        <p {...stylex.props(s.taskAbout)}>It didn’t run because {blocker.id} failed.</p>
      ) : (
        <>
          <div {...stylex.props(s.actions)}>
            <Button label={now.state === 'failed' ? 'Retry from here' : 'Run again from here'} variant={now.state === 'failed' ? 'primary' : 'secondary'} icon={<Icon icon={RotateCwIcon} size="sm" />} isDisabled={isBusy} onClick={onRetry} />
            {now.state === 'failed' && <Button label="Mark as done" variant="secondary" icon={<Icon icon={CheckIcon} size="sm" />} onClick={onMark} />}
          </div>
          <p {...stylex.props(s.actionNote)}>{after === 0 ? 'Nothing runs after this task.' : \`Also runs the \${after} \${after === 1 ? 'task' : 'tasks'} after it.\`}</p>
        </>
      )}

      <dl {...stylex.props(s.facts)}>
        {[
          ['Started', last ? clockTime(last.start) : 'Not yet'],
          ['Took', last ? took(last.length) : 'None'],
          ['Usually', took(task.usual)],
          ['Rows', now.state === 'done' && !now.isMarked ? task.rows : '0'],
        ].map(([name, value]) => (
          <div key={name} {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factName)}>{name}</dt>
            <dd {...stylex.props(s.factValue)}>{value}</dd>
          </div>
        ))}
      </dl>

      <section {...stylex.props(s.section)}>
        <Heading level={3} xstyle={s.sectionTitle}>
          Attempts
        </Heading>
        {attempt ? (
          <>
            <div {...stylex.props(s.attempts)}>
              {now.attempts.map((one, i) => (
                <button key={i} type="button" aria-pressed={i === shown} onClick={() => setPicked(i)} {...stylex.props(s.attempt, i === shown && s.attemptOn)}>
                  <StateGlyph state={one.state} size={13} />
                  {clockTime(one.start)}
                </button>
              ))}
            </div>
            <ol {...stylex.props(s.log)} aria-label="Log">
              {logFor(task, attempt, shown + 1).map((line, i) => (
                <li key={i} {...stylex.props(s.logLine, line.isError && s.logError)}>
                  <span {...stylex.props(!line.isError && s.logTime)}>{clockTime(attempt.start + line.at, true)}</span>
                  <span {...stylex.props(s.logText)}>{line.text}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p {...stylex.props(s.quiet)}>{isBusy ? 'The log starts when the tasks before it are done.' : 'There is no log for this run.'}</p>
        )}
      </section>

      <section {...stylex.props(s.section)}>
        <Heading level={3} xstyle={s.sectionTitle}>
          Last {history.length} runs
        </Heading>
        <div {...stylex.props(s.history)}>
          {history.map(one => {
            const ink = one.state === 'failed' ? 'var(--dag-failed)' : one.id === run.id ? 'var(--color-accent)' : 'var(--dag-done-soft)';
            return (
              <button key={one.id} type="button" title={\`\${dayLabel(one.day)}: \${one.length ? took(one.length) : 'didn’t run'}\`} aria-label={\`\${dayLabel(one.day)}, \${one.length ? took(one.length) : 'didn’t run'}\`} aria-pressed={one.id === run.id} onClick={() => onSelectRun(one.id)} {...stylex.props(s.historyBar)}>
                <span {...stylex.props(s.historyFill(\`\${Math.max(3, (one.length / longest) * 100)}%\`, one.length ? ink : 'var(--color-border-emphasized)'))} />
              </button>
            );
          })}
        </div>
        <div {...stylex.props(s.historyEnds)} aria-hidden="true">
          <span>{dayLabel(history[0].day)}</span>
          <span>{dayLabel(history[history.length - 1].day)}</span>
        </div>
      </section>
    </article>
  );
}

// ============= PAGE =============

function dayOf(value: ISODateString | undefined): number | null {
  if (!value) return null;
  const [, month, day] = value.split('-').map(Number);
  return month === 10 ? day - 31 : month === 11 ? day : null;
}

export default function DagRunVisualizer() {
  const hasPanel = !useMediaQuery(NO_PANEL.replace('@media ', ''));
  const hasRail = !useMediaQuery(NO_RAIL.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [runs, setRuns] = useState(RUNS);
  const [runId, setRunId] = useState('nov-12');
  const [taskId, setTaskId] = useState('raw_payments');
  const [isTaskOpen, setIsTaskOpen] = useState(false);
  const [isOnSchedule, setIsOnSchedule] = useState(true);
  const [isBackfilling, setIsBackfilling] = useState(false);
  const [from, setFrom] = useState<ISODateString | undefined>('2026-10-29');
  const [to, setTo] = useState<ISODateString | undefined>('2026-10-31');
  const [serial, setSerial] = useState(1);

  const run = runs.find(one => one.id === runId) ?? runs[0];
  const task = TASK_BY_ID.get(taskId)!;
  const isAnyActive = runs.some(one => runState(one) === 'running' || runState(one) === 'queued');

  useEffect(() => {
    if (!isAnyActive) return;
    const timer = setInterval(() => setRuns(advance), 160);
    return () => clearInterval(timer);
  }, [isAnyActive]);

  const change = (next: Run) => setRuns(list => list.map(one => (one.id === next.id ? next : one)));
  const firstFailed = TASKS.find(one => run.tasks[one.id].state === 'failed');

  const fromDay = dayOf(from);
  const toDay = dayOf(to);
  const count = fromDay !== null && toDay !== null && toDay >= fromDay ? toDay - fromDay + 1 : 0;

  const runNow = () => {
    const id = \`manual-\${serial}\`;
    setRuns(list => [queuedRun(id, 12, 'manual'), ...list]);
    setSerial(serial + 1);
    setRunId(id);
  };
  const backfill = () => {
    if (count === 0 || fromDay === null) return;
    // Newest first, like the rest of the list; the oldest day runs first.
    const added = Array.from({length: count}, (_, i) => queuedRun(\`backfill-\${serial}-\${i}\`, fromDay + i, 'backfill')).reverse();
    setRuns(list => [...added, ...list]);
    setSerial(serial + 1);
    setRunId(added[added.length - 1].id);
    setIsBackfilling(false);
  };
  const selectTask = (id: string) => {
    setTaskId(id);
    setIsTaskOpen(true);
  };

  const panel = (
    <TaskPanel
      key={\`\${run.id}-\${task.id}\`}
      task={task}
      run={run}
      runs={runs}
      onRetry={() => change(retryFrom(run, task.id))}
      onMark={() => change(markDone(run, task.id))}
      onSelectRun={setRunId}
      onClose={hasPanel ? undefined : () => setIsTaskOpen(false)}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.title}>
                  Daily revenue
                </Heading>
              </div>
              <div {...stylex.props(s.schedule)}>
                <Switch label="Run on schedule" isLabelHidden value={isOnSchedule} onChange={setIsOnSchedule} />
                <span {...stylex.props(s.scheduleWords)}>{isOnSchedule ? 'Next run tonight at 2:00 AM' : 'Paused, runs only by hand'}</span>
              </div>
              <div {...stylex.props(s.headerActions)}>
                {isPhone ? (
                  <>
                    <IconButton label="Backfill" variant="ghost" icon={<Icon icon={CalendarRangeIcon} size="sm" />} onClick={() => setIsBackfilling(true)} />
                    <IconButton label="Run now" variant="secondary" icon={<Icon icon={PlayIcon} size="sm" />} onClick={runNow} />
                  </>
                ) : (
                  <>
                    <Button label="Backfill" variant="secondary" icon={<Icon icon={CalendarRangeIcon} size="sm" />} onClick={() => setIsBackfilling(true)} />
                    <Button label="Run now" variant={firstFailed ? 'secondary' : 'primary'} icon={<Icon icon={PlayIcon} size="sm" />} onClick={runNow} />
                  </>
                )}
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={272} padding={0} label="Runs">
              <RunList runs={runs} selectedId={run.id} onSelect={setRunId} />
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Run">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.picker)}>
                <Selector
                  label="Run"
                  isLabelHidden
                  width="100%"
                  value={run.id}
                  onChange={setRunId}
                  options={runs.map(one => ({
                    value: one.id,
                    label: [dayLabel(one.day), TRIGGER_WORD[one.trigger], STATE_WORD[runState(one)].toLowerCase()].filter(Boolean).join(', '),
                  }))}
                />
              </div>
              <div {...stylex.props(s.summary)}>
                <div {...stylex.props(s.summaryWords)} aria-live="polite">
                  <Heading level={2} xstyle={s.summaryTitle}>
                    {dayLabel(run.day)}
                  </Heading>
                  <p {...stylex.props(s.summaryNote)}>{runSentence(run)}</p>
                </div>
                {firstFailed && !hasPanel && <Button label={\`Retry \${firstFailed.id}\`} variant="primary" icon={<Icon icon={RotateCwIcon} size="sm" />} onClick={() => change(retryFrom(run, firstFailed.id))} />}
              </div>
              <div {...stylex.props(s.stage)}>
                <Graph run={run} selectedId={task.id} onSelect={selectTask} />
              </div>
              <Timing run={run} selectedId={task.id} onSelect={selectTask} />
            </div>
          </LayoutContent>
        }
        end={
          hasPanel ? (
            <LayoutPanel hasDivider width={380} padding={0} label="Task">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!hasPanel && (
        <Drawer isOpen={isTaskOpen} onOpenChange={setIsTaskOpen} side="end" width={isPhone ? '100%' : 400} experimental={{isFullWidthOnMobile: true}} padding={0} label="Task">
          {panel}
        </Drawer>
      )}
      <Dialog isOpen={isBackfilling} onOpenChange={setIsBackfilling} width={440} purpose="form">
        <DialogHeader title="Backfill" subtitle="Run the pipeline again for past days, oldest first." onOpenChange={setIsBackfilling} />
        <div {...stylex.props(s.dialogBody)}>
          <div {...stylex.props(s.dates)}>
            <DateInput label="From" value={from} onChange={setFrom} min="2026-10-15" max="2026-11-12" />
            <DateInput label="To" value={to} onChange={setTo} min="2026-10-15" max="2026-11-12" />
          </div>
          <p {...stylex.props(s.quiet)}>
            {count === 0 ? 'Pick an end date on or after the start date.' : \`\${count === 1 ? '1 run' : \`\${count} runs\`}, about \${took(count * 690)} in total.\`}
          </p>
        </div>
        <div {...stylex.props(s.dialogActions)}>
          <Button label="Cancel" variant="ghost" onClick={() => setIsBackfilling(false)} />
          <Button label={count > 1 ? \`Start \${count} runs\` : 'Start run'} variant="primary" isDisabled={count === 0} onClick={backfill} />
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};