var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel Workflows: what happens when someone is hired, drawn as steps.
 *
 * Frame: LayoutHeader 56 (mark, what needs fixing, publish) | LayoutContent (a
 * canvas you can pan and zoom, with the test bar on top and the step dock at
 * the bottom) | LayoutPanel end 344 (the chosen step, or the test run).
 *
 * A test run is a person walking through the graph. A dot follows the lines,
 * each step shows what it made, and the side not taken fades out.
 *
 * Responsive contract:
 * - >=1040px: canvas and panel side by side.
 * - <1040px: the panel opens as a bottom sheet when a step is tapped.
 * - <640px: steps get narrower so both sides of a split stay in view.
 *
 * Fixture policy: three fixed people, fixed durations. The run plays on a frame
 * counter; nothing reads the clock and nothing is random.
 */

import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {CalendarIcon, ClockIcon, CloudIcon, GitBranchIcon, HashIcon, KeyRoundIcon, LaptopIcon, ListChecksIcon, MailIcon, MinusIcon, PhoneIcon, PlayIcon, PlusIcon, ScanIcon, SplitIcon, StampIcon, Trash2Icon, Undo2Icon, UserPlusIcon, UtensilsIcon} from 'lucide-react';

// ============= STEPS =============

type Kind = 'hired' | 'email' | 'split' | 'github' | 'laptop' | 'crm' | 'phone' | 'slack' | 'lunch' | 'wait' | 'approve' | 'task' | 'meet' | 'account';

interface Field {
  id: string;
  label: string;
  type: 'pick' | 'text' | 'area' | 'switch';
  options?: string[];
  missing?: string;
}

interface KindDef {
  name: string;
  icon: IconType;
  color: string;
  role: string;
  fields: Field[];
  start: Record<string, string>;
  /** Shown under the name, read from the values. */
  line: (v: Record<string, string>) => string;
  made: (v: Record<string, string>, who: Person) => string;
  took: string;
}

interface Person {
  id: string;
  name: string;
  first: string;
  team: string;
  starts: string;
}

const PEOPLE: Person[] = [
  {id: 'ava', name: 'Ava Lindqvist', first: 'Ava', team: 'Engineering', starts: 'July 20'},
  {id: 'leo', name: 'Leo Fontaine', first: 'Leo', team: 'Sales', starts: 'July 20'},
  {id: 'noor', name: 'Noor Haddad', first: 'Noor', team: 'Engineering', starts: 'August 3'},
];

const KINDS: Record<Kind, KindDef> = {
  hired: {name: 'New hire', icon: UserPlusIcon, color: '#0C6E7D', role: 'Starts the workflow', took: '0.1 s', start: {when: '7 days before'}, fields: [{id: 'when', label: 'Run', type: 'pick', options: ['As soon as they sign', '7 days before', 'On their first day']}], line: v => v.when, made: (_, p) => \`\${p.first} starts \${p.starts}\`},
  email: {name: 'Work email', icon: MailIcon, color: '#C2410C', role: 'Google Workspace', took: '2.4 s', start: {shape: 'first name', groups: 'Everyone'}, fields: [{id: 'shape', label: 'Address', type: 'pick', options: ['first name', 'first.last']}, {id: 'groups', label: 'Add to group', type: 'pick', options: ['Everyone', 'New people', 'No group']}], line: v => \`\${v.shape}@kestrel.co\`, made: (v, p) => (v.shape === 'first name' ? \`\${p.first.toLowerCase()}@kestrel.co\` : \`\${p.name.toLowerCase().replace(' ', '.')}@kestrel.co\`)},
  split: {name: 'Which team?', icon: SplitIcon, color: '#6D28D9', role: 'Splits the path', took: '0.1 s', start: {team: 'Engineering'}, fields: [{id: 'team', label: 'Yes if the team is', type: 'pick', options: ['Engineering', 'Sales', 'Design']}], line: v => \`Is it \${v.team}?\`, made: (v, p) => (p.team === v.team ? \`Yes, \${p.team}\` : \`No, \${p.team}\`)},
  github: {name: 'GitHub', icon: GitBranchIcon, color: '#2B323C', role: 'Makes an account', took: '3.1 s', start: {team: 'platform', role: 'Can write'}, fields: [{id: 'team', label: 'Add to team', type: 'pick', options: ['platform', 'web', 'mobile']}, {id: 'role', label: 'Access', type: 'pick', options: ['Can read', 'Can write']}], line: v => \`Team \${v.team}\`, made: (v, p) => \`\${p.first.toLowerCase()}-kestrel\`},
  laptop: {name: 'Laptop', icon: LaptopIcon, color: '#1D4ED8', role: 'Orders from the IT store', took: '1.8 s', start: {model: '', home: 'yes'}, fields: [{id: 'model', label: 'Model', type: 'pick', options: ['MacBook Pro 14', 'MacBook Air 15', 'ThinkPad X1'], missing: 'Pick a model'}, {id: 'home', label: 'Ship to their home', type: 'switch'}], line: v => v.model || 'Pick a model', made: () => 'Arrives July 16'},
  crm: {name: 'Salesforce', icon: CloudIcon, color: '#0369A1', role: 'Makes an account', took: '4.0 s', start: {role: 'Sales seat'}, fields: [{id: 'role', label: 'Role', type: 'pick', options: ['Sales seat', 'Manager seat', 'Read only']}], line: v => v.role, made: (_, p) => \`\${p.first} can sign in\`},
  phone: {name: 'Phone number', icon: PhoneIcon, color: '#15803D', role: 'Aircall', took: '1.2 s', start: {area: '775'}, fields: [{id: 'area', label: 'Area code', type: 'pick', options: ['775', '415', '212']}], line: v => \`Area code \${v.area}\`, made: v => \`(\${v.area}) 555-0148\`},
  slack: {name: 'Slack welcome', icon: HashIcon, color: '#A21C5B', role: 'Posts a message', took: '0.6 s', start: {channel: 'team-news', text: 'Say hi to {name}, who joins {team} on {start}.'}, fields: [{id: 'channel', label: 'Channel', type: 'pick', options: ['team-news', 'general', 'random']}, {id: 'text', label: 'Message', type: 'area', missing: 'Write a message'}], line: v => \`#\${v.channel}\`, made: v => \`Posted in #\${v.channel}\`},
  lunch: {name: 'Buddy lunch', icon: UtensilsIcon, color: '#B45309', role: 'Books a table', took: '0.9 s', start: {who: 'Someone on their team', budget: '40'}, fields: [{id: 'who', label: 'With', type: 'pick', options: ['Someone on their team', 'Their manager']}, {id: 'budget', label: 'Budget in dollars', type: 'text', missing: 'Set a budget'}], line: v => \`First Friday, $\${v.budget}\`, made: v => (v.who === 'Their manager' ? 'With Marcus, July 24' : 'With Tess, July 24')},
  wait: {name: 'Wait', icon: ClockIcon, color: '#52606D', role: 'Holds here', took: '3 days', start: {days: '3 days'}, fields: [{id: 'days', label: 'For', type: 'pick', options: ['1 day', '3 days', '1 week']}], line: v => v.days, made: () => 'Skipped in the test'},
  approve: {name: 'Approval', icon: StampIcon, color: '#9F1239', role: 'Someone says yes', took: '0.2 s', start: {who: 'Their manager'}, fields: [{id: 'who', label: 'Who decides', type: 'pick', options: ['Their manager', 'Finance', 'IT']}], line: v => v.who, made: v => \`\${v.who} said yes\`},
  task: {name: 'Task', icon: ListChecksIcon, color: '#4D7C0F', role: 'Gives someone a job', took: '0.3 s', start: {what: 'Set up their desk'}, fields: [{id: 'what', label: 'What to do', type: 'text', missing: 'Say what to do'}], line: v => v.what || 'Say what to do', made: () => 'Given to Sam Whitlock'},
  meet: {name: 'Meeting', icon: CalendarIcon, color: '#0F766E', role: 'Google Calendar', took: '0.8 s', start: {what: 'First day hello'}, fields: [{id: 'what', label: 'Title', type: 'text', missing: 'Name the meeting'}], line: v => v.what || 'Name the meeting', made: (_, p) => \`\${p.starts} at 10 AM\`},
  account: {name: 'Account', icon: KeyRoundIcon, color: '#7C2D92', role: 'Makes an account', took: '1.5 s', start: {app: 'Figma'}, fields: [{id: 'app', label: 'App', type: 'pick', options: ['Figma', 'Notion', 'Linear', 'Zoom']}], line: v => v.app, made: (v, p) => \`\${p.first} can use \${v.app}\`},
};
const DOCK: Kind[] = ['wait', 'approve', 'task', 'meet', 'account'];

interface Step {
  id: string;
  kind: Kind;
  values: Record<string, string>;
}
interface Link {
  from: string;
  to: string;
  side?: 'Yes' | 'No';
}
interface Flow {
  steps: Step[];
  links: Link[];
}

const step = (kind: Kind): Step => ({id: kind, kind, values: KINDS[kind].start});
const START: Flow = {
  steps: (['hired', 'email', 'split', 'github', 'laptop', 'crm', 'phone', 'slack', 'lunch'] as Kind[]).map(step),
  links: [
    {from: 'hired', to: 'email'},
    {from: 'email', to: 'split'},
    {from: 'split', to: 'github', side: 'Yes'},
    {from: 'split', to: 'laptop', side: 'Yes'},
    {from: 'split', to: 'crm', side: 'No'},
    {from: 'split', to: 'phone', side: 'No'},
    {from: 'github', to: 'slack'},
    {from: 'laptop', to: 'slack'},
    {from: 'crm', to: 'slack'},
    {from: 'phone', to: 'slack'},
    {from: 'slack', to: 'lunch'},
  ],
};

function problemOf(one: Step): string | null {
  const field = KINDS[one.kind].fields.find(f => f.missing && !one.values[f.id]?.trim());
  return field?.missing ?? null;
}

// ============= LAYOUT AND RUN =============

type Spots = Record<string, {x: number; y: number}>;

const laneId = (link: Link, row: number) => \`\${link.from}>\${link.to}@\${row}\`;
const LANE = 10;

/**
 * Rows by longest path; then each row slides toward its neighbors. A line that
 * skips rows gets a narrow lane in each one, so it never runs behind a step.
 */
function tidy(flow: Flow, width: number, gap: number, stepY: number): Spots {
  const depth: Record<string, number> = {};
  const rowOf = (id: string): number => {
    if (depth[id] !== undefined) return depth[id];
    const above = flow.links.filter(l => l.to === id);
    depth[id] = above.length === 0 ? 0 : 1 + Math.max(...above.map(l => rowOf(l.from)));
    return depth[id];
  };
  flow.steps.forEach(one => rowOf(one.id));
  const rows: string[][] = [];
  const add = (id: string, row: number) => (rows[row] ??= []).push(id);
  flow.steps.forEach(one => add(one.id, depth[one.id]));
  const pairs: {from: string; to: string; isNo: boolean}[] = [];
  for (const link of flow.links) {
    let from = link.from;
    for (let row = depth[link.from] + 1; row < depth[link.to]; row++) {
      const id = laneId(link, row);
      depth[id] = row;
      add(id, row);
      pairs.push({from, to: id, isNo: link.side === 'No'});
      from = id;
    }
    pairs.push({from, to: link.to, isNo: link.side === 'No'});
  }
  const x: Record<string, number> = {};
  const wide = (id: string) => (id.includes('>') ? LANE : width);
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  rows.forEach((row, d) => {
    const pull = (id: string) => (d === 0 ? 0 : mean(pairs.filter(p => p.to === id).map(p => x[p.from] + (p.isNo ? 1 : 0))));
    row.sort((a, b) => pull(a) - pull(b));
    const total = row.reduce((sum, id) => sum + wide(id) + gap, -gap);
    let at = -total / 2;
    for (const id of row) {
      x[id] = at + wide(id) / 2;
      at += wide(id) + gap;
    }
  });
  for (let pass = 0; pass < 120; pass++) {
    for (const row of rows) {
      const want = row.map(id => mean(pairs.filter(p => p.to === id || p.from === id).map(p => x[p.to === id ? p.from : p.to])));
      const placed: number[] = [];
      want.forEach((w, i) => placed.push(i === 0 ? w : Math.max(w, placed[i - 1] + (wide(row[i - 1]) + wide(row[i])) / 2 + gap)));
      const shift = mean(want.map((w, i) => w - placed[i]));
      row.forEach((id, i) => (x[id] = placed[i] + shift));
    }
  }
  // Steps that follow one another with nothing beside them share one column.
  for (let row = rows.length - 2; row >= 0; row--) {
    if (rows[row].length === 1 && rows[row + 1].length === 1) x[rows[row][0]] = x[rows[row + 1][0]];
  }
  return Object.fromEntries(Object.keys(x).map(id => [id, {x: Math.round(x[id]), y: depth[id] * stepY}]));
}

interface Trace {
  id: string;
  start: number;
  end: number;
  result: 'done' | 'failed' | 'skipped' | 'stopped';
}
const WORK = 26;
const TRAVEL = 20;

/** Frame numbers for every step, given who is walking through. */
function simulate(flow: Flow, who: Person): Trace[] {
  const out: Record<string, Trace> = {};
  const visit = (id: string): Trace => {
    if (out[id]) return out[id];
    const one = flow.steps.find(x => x.id === id)!;
    const above = flow.links.filter(l => l.to === id).map(l => {
      const parent = visit(l.from);
      const from = flow.steps.find(x => x.id === l.from)!;
      const isOff = l.side !== undefined && (l.side === 'Yes') !== (from.values.team === who.team);
      return isOff ? {...parent, result: 'skipped' as const} : parent;
    });
    const live = above.filter(t => t.result !== 'skipped');
    const start = live.length ? Math.max(...live.map(t => t.end)) + TRAVEL : 0;
    const result = above.length && !live.length ? 'skipped' : live.some(t => t.result === 'failed' || t.result === 'stopped') ? 'stopped' : problemOf(one) ? 'failed' : 'done';
    out[id] = {id, start, end: start + WORK, result};
    return out[id];
  };
  flow.steps.forEach(one => visit(one.id));
  return Object.values(out).sort((a, b) => a.start - b.start);
}

type Look = 'idle' | 'working' | 'done' | 'failed' | 'skipped' | 'stopped';
function lookAt(trace: Trace | undefined, frame: number): Look {
  if (!trace) return 'idle';
  if (trace.result === 'skipped') return frame >= trace.start ? 'skipped' : 'idle';
  if (trace.result === 'stopped') return 'stopped';
  if (frame < trace.start) return 'idle';
  if (frame < trace.end) return 'working';
  return trace.result;
}

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const turn = stylex.keyframes({to: {transform: 'rotate(360deg)'}});

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 20, [PHONE]: 14}},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  quiet: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  live: {fontSize: 13, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', display: {default: 'inline', [PHONE]: 'none'}},
  gap: {flex: 1},
  fixes: {display: 'inline-flex', alignItems: 'center', gap: 7, height: 32, paddingInline: 12, borderWidth: 0, borderRadius: 16, font: 'inherit', fontSize: 14, fontWeight: 600, color: 'var(--color-text-error)', cursor: 'pointer', whiteSpace: 'nowrap', backgroundColor: {default: 'var(--wf-bad)', [HOVER]: {default: 'var(--wf-bad)', ':hover': 'var(--color-error-muted)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},

  // ---- canvas ----
  canvas: {position: 'relative', height: '100%', overflow: 'hidden', touchAction: 'none', cursor: {default: 'grab', ':active': 'grabbing'}, backgroundColor: 'var(--wf-floor)', backgroundImage: 'radial-gradient(var(--wf-dot) 1.2px, transparent 1.4px)', userSelect: 'none'},
  world: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 0, width: 0, height: 0, transformOrigin: '0 0'},
  lines: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 0, width: 1, height: 1, overflow: 'visible', pointerEvents: 'none'},
  side: {position: 'absolute', transform: 'translate(-50%, -50%)', paddingInline: 11, height: 24, borderRadius: 12, fontSize: 13, lineHeight: '24px', fontWeight: 600, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--wf-edge)', color: 'var(--color-text-secondary)', pointerEvents: 'none'},
  sideOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  node: {
    position: 'absolute',
    boxSizing: 'border-box',
    display: 'grid',
    gridTemplateColumns: {default: '36px minmax(0, 1fr)', [PHONE]: '28px minmax(0, 1fr)'},
    columnGap: {default: 11, [PHONE]: 8},
    alignItems: 'center',
    height: 62,
    paddingInline: {default: 12, [PHONE]: 9},
    borderWidth: 0,
    borderRadius: 16,
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: '0 0 0 1px var(--wf-edge), 0 2px 6px rgba(15, 30, 50, .07)', [HOVER]: {default: '0 0 0 1px var(--wf-edge), 0 2px 6px rgba(15, 30, 50, .07)', ':hover': '0 0 0 1px var(--wf-line), 0 6px 16px rgba(15, 30, 50, .13)'}},
    cursor: 'pointer',
    touchAction: 'none',
    transition: {default: 'opacity .25s, box-shadow .15s', [CALM]: 'none'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  nodeRound: {borderRadius: 31},
  nodeDone: {boxShadow: '0 0 0 1.5px var(--color-accent), 0 2px 6px rgba(15, 30, 50, .07)'},
  nodeBad: {boxShadow: '0 0 0 2px var(--color-error), 0 2px 6px rgba(15, 30, 50, .07)'},
  nodeOn: {boxShadow: '0 0 0 2.5px var(--color-accent), 0 0 0 6px var(--wf-halo)'},
  nodeOnBad: {boxShadow: '0 0 0 2.5px var(--color-error), 0 0 0 6px var(--wf-bad)'},
  nodeOff: {opacity: 0.42},
  badge: {position: 'absolute', insetBlockStart: -7, insetInlineEnd: 12, width: 18, height: 18, borderRadius: '50%', boxShadow: '0 0 0 3px var(--color-background-surface)', backgroundColor: 'var(--color-background-surface)'},
  tile: {display: 'grid', placeItems: 'center', width: {default: 36, [PHONE]: 28}, height: {default: 36, [PHONE]: 28}, borderRadius: {default: 11, [PHONE]: 9}, color: '#FFFFFF', flexShrink: 0},
  tileRound: {borderRadius: '50%'},
  nodeName: {display: 'block', fontSize: 14, lineHeight: '19px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  nodeLine: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  bad: {color: 'var(--color-text-error)'},
  spin: {animationName: turn, animationDuration: {default: '.8s', [CALM]: '0s'}, animationTimingFunction: 'linear', animationIterationCount: 'infinite', transformOrigin: '9px 9px'},

  // ---- floating bars ----
  floatTop: {position: 'absolute', insetBlockStart: {default: 16, [PHONE]: 12}, insetInlineStart: {default: 16, [PHONE]: 12}, display: 'flex', alignItems: 'center', gap: 8, padding: 6, borderRadius: 18, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', cursor: 'default'},
  who: {width: {default: 190, [PHONE]: 164}},
  dock: {position: 'absolute', insetBlockEnd: {default: 16, [PHONE]: 12}, insetInlineStart: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 2, padding: 6, borderRadius: 20, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', cursor: 'default', maxWidth: 'calc(100% - 24px)', boxSizing: 'border-box'},
  dockItem: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, width: {default: 76, [PHONE]: 66}, height: 62, padding: 0, borderWidth: 0, borderRadius: 14, font: 'inherit', fontSize: 13, lineHeight: '16px', color: 'inherit', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  dockTile: {display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 10, color: '#FFFFFF'},
  zoom: {position: 'absolute', insetBlockEnd: {default: 16, [PHONE]: 'auto'}, insetBlockStart: {default: 'auto', [PHONE]: 12}, insetInlineEnd: {default: 16, [PHONE]: 12}, display: 'flex', flexDirection: 'column', padding: 4, borderRadius: 18, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', cursor: 'default'},

  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 20, padding: 20},
  stepTop: {display: 'flex', alignItems: 'center', gap: 12},
  stepName: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.02em'},
  fields: {display: 'flex', flexDirection: 'column', gap: 18},
  result: {display: 'flex', flexDirection: 'column', gap: 4, padding: 14, borderRadius: 14, backgroundColor: 'var(--wf-halo)'},
  resultBad: {backgroundColor: 'var(--wf-bad)'},
  resultWord: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  resultText: {fontSize: 15, lineHeight: '21px', fontWeight: 600, overflowWrap: 'anywhere'},
  trace: {listStyle: 'none', margin: 0, padding: 0},
  traceRow: {position: 'relative', display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', columnGap: 12, width: 'calc(100% + 20px)', marginInline: -10, padding: '9px 10px', borderWidth: 0, borderRadius: 12, font: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  traceGlyph: {paddingBlockStart: 1},
  traceName: {display: 'block', fontWeight: 600},
  traceNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', overflowWrap: 'anywhere'},
  traceTook: {fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  runTop: {display: 'flex', alignItems: 'center', gap: 12},
  sheet: {paddingBlockEnd: 24},
});

const ROOT = {
  '--color-accent': 'light-dark(#0C6E7D, #6CD0E0)',
  '--wf-floor': 'light-dark(#EAF0F7, #141416)',
  '--wf-dot': 'light-dark(#CBD6E3, #2A2B30)',
  '--wf-edge': 'light-dark(rgba(20, 50, 80, .12), rgba(255, 255, 255, .13))',
  '--wf-line': 'light-dark(#A5B4C5, #595F69)',
  '--wf-halo': 'light-dark(#D9EDF1, #1B3439)',
  '--wf-bad': 'light-dark(#FCE4E7, #43232A)',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8.500 14h3c3 0 2.500-5 5.500-5h1.500M11.500 14c3 0 2.500 5 5.500 5h1.500" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
      <g fill="var(--color-on-accent)"><circle cx="8" cy="14" r="2.500" /><circle cx="20" cy="9" r="2.500" /><circle cx="20" cy="19" r="2.500" /></g>
    </svg>
  );
}

const LOOK_WORD: Record<Look, string> = {idle: 'Waiting', working: 'Working', done: 'Done', failed: 'Failed', skipped: 'Not taken', stopped: 'Didn’t run'};

function LookGlyph({look}: {look: Look}) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" role="img" aria-label={LOOK_WORD[look]}>
      {look === 'done' && <><circle cx="9" cy="9" r="8.500" fill="var(--color-accent)" /><path d="m5.500 9.300 2.300 2.300 4.700-5" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" /></>}
      {look === 'failed' && <><circle cx="9" cy="9" r="8.500" fill="var(--color-error)" /><path d="M9 4.800v5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" /><circle cx="9" cy="12.800" r="1.200" fill="#FFFFFF" /></>}
      {look === 'working' && <g {...stylex.props(s.spin)}><circle cx="9" cy="9" r="7.500" fill="none" stroke="var(--wf-halo)" strokeWidth="2.200" /><path d="M9 1.500A7.500 7.500 0 0 1 16.500 9" fill="none" stroke="var(--color-accent)" strokeWidth="2.200" strokeLinecap="round" /></g>}
      {(look === 'idle' || look === 'stopped') && <circle cx="9" cy="9" r="7.500" fill="none" stroke="var(--wf-line)" strokeWidth="1.600" />}
      {look === 'skipped' && <path d="M5 9h8" stroke="var(--wf-line)" strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}

interface NodeCardProps {
  one: Step;
  look: Look;
  isOn: boolean;
  width: number;
  spot: {x: number; y: number};
  note: string;
  onGrab: (e: PointerEvent<HTMLButtonElement>, id: string) => void;
  onOpen: (id: string) => void;
}

function NodeCard({one, look, isOn, width, spot, note, onGrab, onOpen}: NodeCardProps) {
  const def = KINDS[one.kind];
  const problem = problemOf(one);
  const isBad = Boolean(problem);
  const isRound = one.kind === 'hired' || one.kind === 'split';
  const isOff = look === 'skipped';
  const isDone = look === 'done';
  return (
    <button
      type="button"
      aria-pressed={isOn}
      aria-label={\`\${def.name}, \${note}\`}
      onPointerDown={e => onGrab(e, one.id)}
      onClick={() => onOpen(one.id)}
      {...stylex.props(s.node, isRound && s.nodeRound, isDone && s.nodeDone, isBad && s.nodeBad, isOn && s.nodeOn, isOn && isBad && s.nodeOnBad, isOff && !isOn && s.nodeOff)}
      style={{width, left: spot.x - width / 2, top: spot.y}}>
      <span {...stylex.props(s.tile, isRound && s.tileRound)} style={{backgroundColor: def.color}}><Icon icon={def.icon} size="sm" color="inherit" /></span>
      <span style={{minWidth: 0}}>
        <span {...stylex.props(s.nodeName)}>{def.name}</span>
        <span {...stylex.props(s.nodeLine, isBad && s.bad)}>{note}</span>
      </span>
      {look !== 'idle' && look !== 'skipped' && look !== 'stopped' && <span {...stylex.props(s.badge)}><LookGlyph look={look} /></span>}
    </button>
  );
}

// ============= PAGE =============

const NODE_H = 62;
/** How far the Yes and No ports sit from the middle of a split. */
const PORT = 44;

export default function WorkflowStudioCanvas() {
  const toast = useToast();
  const hasPanel = useMediaQuery('(min-width: 1040px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const nodeW = isPhone ? 168 : 216;
  const gapX = isPhone ? 14 : 26;
  const stepY = NODE_H + (isPhone ? 45 : 56);

  const [flow, setFlow] = useState(START);
  const [past, setPast] = useState<Flow[]>([]);
  const [moved, setMoved] = useState<Spots>({});
  const [chosen, setChosen] = useState('laptop');
  const [tab, setTab] = useState<'step' | 'run'>('step');
  const [isSheet, setIsSheet] = useState(false);
  const [whoId, setWhoId] = useState('ava');
  const [frame, setFrame] = useState(9999);
  const [isStale, setIsStale] = useState(false);
  const [version, setVersion] = useState(7);
  const [isDirty, setIsDirty] = useState(true);
  const [view, setView] = useState({x: 0, y: 0, k: 1});
  const [serial, setSerial] = useState(1);
  const canvasRef = useRef<HTMLDivElement>(null);
  const grab = useRef<{id: string | null; x: number; y: number; at: {x: number; y: number}; didMove: boolean} | null>(null);
  const wasDrag = useRef(false);

  const who = PEOPLE.find(p => p.id === whoId)!;
  const base = useMemo(() => tidy(flow, nodeW, gapX, stepY), [flow, nodeW, gapX, stepY]);
  const spots: Spots = {...base, ...moved};
  const traces = useMemo(() => simulate(flow, who), [flow, who]);
  const last = Math.max(...traces.filter(t => t.result === 'done' || t.result === 'failed').map(t => t.end));
  const isRunning = !isStale && frame < last;
  const current = flow.steps.find(x => x.id === chosen) ?? flow.steps[0];
  const problems = flow.steps.filter(x => problemOf(x));
  const failed = traces.find(t => t.result === 'failed');

  const lookOf = (id: string): Look => (isStale ? 'idle' : lookAt(traces.find(t => t.id === id), frame));

  // The run plays forward one frame at a time.
  useEffect(() => {
    if (!isRunning) return;
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let handle = requestAnimationFrame(function next() {
      setFrame(f => (isCalm ? 9999 : f + 1));
      handle = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(handle);
  }, [isRunning]);

  const fit = useCallback(() => {
    const box = canvasRef.current?.getBoundingClientRect();
    if (!box) return;
    const all = Object.values(base);
    const minX = Math.min(...all.map(p => p.x)) - nodeW / 2;
    const maxX = Math.max(...all.map(p => p.x)) + nodeW / 2;
    const maxY = Math.max(...all.map(p => p.y)) + NODE_H;
    const top = 74;
    const bottom = 112;
    const k = isPhone ? 1 : Math.min(1, (box.width - 40) / (maxX - minX), (box.height - top - bottom) / maxY);
    setView({x: isPhone ? box.width / 2 : (box.width - (maxX + minX) * k) / 2, y: isPhone ? 78 : top + Math.max(0, (box.height - top - bottom - maxY * k) / 2), k});
  }, [base, isPhone, nodeW]);

  const fitRef = useRef(fit);
  fitRef.current = fit;
  useLayoutEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => fitRef.current());
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A new row can push the last step under the dock, so refit when steps change.
  const count = flow.steps.length;
  useLayoutEffect(() => fitRef.current(), [count]);

  const zoomBy = useCallback((factor: number, at?: {x: number; y: number}) => {
    setView(v => {
      const box = canvasRef.current?.getBoundingClientRect();
      const k = Math.min(1.6, Math.max(0.4, v.k * factor));
      const cx = at?.x ?? (box?.width ?? 0) / 2;
      const cy = at?.y ?? (box?.height ?? 0) / 2;
      return {k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k};
    });
  }, []);

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = element.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-e.deltaY / 240), {x: e.clientX - box.left, y: e.clientY - box.top});
      else setView(v => ({...v, x: v.x - e.deltaX, y: v.y - e.deltaY}));
    };
    element.addEventListener('wheel', wheel, {passive: false});
    return () => element.removeEventListener('wheel', wheel);
  }, [zoomBy]);

  const onGrab = (e: PointerEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    grab.current = {id, x: e.clientX, y: e.clientY, at: spots[id], didMove: false};
    wasDrag.current = false;
  };
  const onFloor = (e: PointerEvent<HTMLDivElement>) => {
    grab.current = {id: null, x: e.clientX, y: e.clientY, at: {x: view.x, y: view.y}, didMove: false};
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current;
    if (!g || e.buttons === 0) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.didMove && Math.hypot(dx, dy) < 5) return;
    g.didMove = true;
    if (g.id) {
      wasDrag.current = true;
      const id = g.id;
      setMoved(m => ({...m, [id]: {x: Math.round((g.at.x + dx / view.k) / 4) * 4, y: Math.round((g.at.y + dy / view.k) / 4) * 4}}));
    } else setView(v => ({...v, x: g.at.x + dx, y: g.at.y + dy}));
  };
  const onDrop = () => { grab.current = null; };

  const open = (id: string) => {
    if (wasDrag.current) {
      wasDrag.current = false;
      return;
    }
    setChosen(id);
    setTab('step');
    if (!hasPanel) setIsSheet(true);
  };

  const change = (next: Flow) => {
    setPast([...past, flow]);
    setFlow(next);
    setIsStale(true);
    setIsDirty(true);
  };
  const setValue = (field: string, value: string) => change({...flow, steps: flow.steps.map(x => (x.id === current.id ? {...x, values: {...x.values, [field]: value}} : x))});
  const add = (kind: Kind) => {
    const id = \`\${kind}-\${serial}\`;
    const isSplit = current.kind === 'split';
    const next: Link[] = flow.links.map(l => (l.from === current.id && (!isSplit || l.side === 'Yes') ? {from: id, to: l.to} : l));
    change({steps: [...flow.steps, {id, kind, values: KINDS[kind].start}], links: [...next, {from: current.id, to: id, side: isSplit ? 'Yes' : undefined}]});
    setSerial(serial + 1);
    setMoved({});
    setChosen(id);
    setTab('step');
  };
  const remove = () => {
    const above = flow.links.filter(l => l.to === current.id);
    const below = flow.links.filter(l => l.from === current.id);
    const rest = flow.links.filter(l => l.to !== current.id && l.from !== current.id);
    const joined = above.flatMap(a => below.map(b => ({from: a.from, to: b.to, side: a.side}))).filter(j => !rest.some(r => r.from === j.from && r.to === j.to));
    change({steps: flow.steps.filter(x => x.id !== current.id), links: [...rest, ...joined]});
    setMoved({});
    setChosen(above[0]?.from ?? 'hired');
    setIsSheet(false);
  };
  const undo = () => {
    if (past.length === 0) return;
    setFlow(past[past.length - 1]);
    setPast(past.slice(0, -1));
    setIsStale(true);
  };
  const run = () => {
    setIsStale(false);
    setFrame(0);
    setTab('run');
  };

  // ---- lines ----
  const lines = flow.links.map(link => {
    const a = spots[link.from];
    const b = spots[link.to];
    const outs = flow.links.filter(l => l.from === link.from).sort((p, q) => spots[p.to].x - spots[q.to].x);
    const ins = flow.links.filter(l => l.to === link.to).sort((p, q) => spots[p.from].x - spots[q.from].x);
    const x1 = link.side ? a.x + (link.side === 'Yes' ? -PORT : PORT) : a.x + (outs.indexOf(link) - (outs.length - 1) / 2) * 16;
    const x2 = b.x + (ins.indexOf(link) - (ins.length - 1) / 2) * 16;
    const y1 = a.y + NODE_H + (link.side ? 17 : 0);
    const y2 = b.y - 7;
    // Straight through each lane, curved between rows.
    const lanes = Object.keys(base).filter(id => id.startsWith(\`\${link.from}>\${link.to}@\`)).map(id => base[id]).sort((p, q) => p.y - q.y);
    const stops = [{x: x1, y: y1}, ...lanes.flatMap(p => [{x: p.x, y: p.y}, {x: p.x, y: p.y + NODE_H}]), {x: x2, y: y2}];
    const curves = stops.slice(1).map((end, i) => ({p: stops[i], q: end, bend: Math.max(20, Math.abs(end.y - stops[i].y) * 0.55)}));
    const d = \`M\${x1} \${y1}\${curves.map(c => \`C\${c.p.x} \${c.p.y + c.bend} \${c.q.x} \${c.q.y - c.bend} \${c.q.x} \${c.q.y}\`).join('')}\`;
    const at = (u: number) => {
      const i = Math.min(curves.length - 1, Math.floor(u * curves.length));
      const {p, q, bend} = curves[i];
      const w = u * curves.length - i;
      const v = 1 - w;
      return {x: (v * v * v + 3 * v * v * w) * p.x + (3 * v * w * w + w * w * w) * q.x, y: v * v * v * p.y + 3 * v * v * w * (p.y + bend) + 3 * v * w * w * (q.y - bend) + w * w * w * q.y};
    };
    const from = traces.find(t => t.id === link.from)!;
    const to = traces.find(t => t.id === link.to)!;
    const parent = flow.steps.find(x => x.id === link.from)!;
    const isTaken = !isStale && from.result === 'done' && (link.side === undefined || (link.side === 'Yes') === (parent.values.team === who.team));
    const u = (frame - from.end) / TRAVEL;
    return {link, d, tip: \`M\${x2 - 4.5} \${y2 - 5}L\${x2} \${y2}L\${x2 + 4.5} \${y2 - 5}\`, isLit: isTaken && u >= 0, isOff: !isStale && frame >= from.end && !isTaken, dot: isTaken && u >= 0 && u <= 1 && frame <= to.start ? at(u) : null};
  });

  const nodeNote = (one: Step) => {
    const look = lookOf(one.id);
    return look === 'done' ? KINDS[one.kind].made(one.values, who) : KINDS[one.kind].line(one.values);
  };

  const def = KINDS[current.kind];
  const look = lookOf(current.id);
  const problem = problemOf(current);
  const okCount = traces.filter(t => t.result === 'done').length;
  const runWord = isStale ? 'Not run since your last change' : isRunning ? \`\${who.first} is on the way\` : failed ? \`Stopped at \${KINDS[flow.steps.find(x => x.id === failed.id)!.kind].name}\` : \`All \${okCount} steps worked\`;

  const panel = (
    <div {...stylex.props(s.panel, !hasPanel && s.sheet)}>
      <SegmentedControl label="Panel" layout="fill" value={tab} onChange={v => setTab(v as 'step' | 'run')}>
        <SegmentedControlItem value="step" label="Step" />
        <SegmentedControlItem value="run" label="Test run" />
      </SegmentedControl>
      {tab === 'step' ? (
        <>
          <div {...stylex.props(s.stepTop)}>
            <span {...stylex.props(s.tile)} style={{backgroundColor: def.color, width: 44, height: 44, borderRadius: 14}}><Icon icon={def.icon} size="md" color="inherit" /></span>
            <div style={{flex: 1, minWidth: 0}}>
              <h2 {...stylex.props(s.stepName)}>{def.name}</h2>
              <p {...stylex.props(s.quiet)}>{def.role}</p>
            </div>
            {current.kind !== 'hired' && current.kind !== 'split' && <IconButton label={\`Remove \${def.name}\`} variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={remove} />}
          </div>
          <div {...stylex.props(s.fields)}>
            {def.fields.map(f => {
              const value = current.values[f.id] ?? '';
              const status = f.missing && !value.trim() ? ({type: 'error', message: f.missing} as const) : undefined;
              if (f.type === 'switch') return <Switch key={f.id} label={f.label} labelPosition="start" labelSpacing="spread" width="100%" value={value === 'yes'} onChange={on => setValue(f.id, on ? 'yes' : 'no')} />;
              if (f.type === 'pick') return <Selector key={f.id} label={f.label} width="100%" placeholder="Choose one" value={value || undefined} status={status} onChange={v => setValue(f.id, v)} options={(f.options ?? []).map(o => ({value: o, label: o}))} />;
              if (f.type === 'area') return <TextArea key={f.id} label={f.label} width="100%" rows={3} value={value} status={status} onChange={v => setValue(f.id, v)} />;
              return <TextInput key={f.id} label={f.label} width="100%" value={value} status={status} onChange={v => setValue(f.id, v)} />;
            })}
          </div>
          {look === 'done' && <div {...stylex.props(s.result)}><span {...stylex.props(s.resultWord)}>For {who.first}, in {def.took}</span><span {...stylex.props(s.resultText)}>{def.made(current.values, who)}</span></div>}
          {look === 'failed' && <div {...stylex.props(s.result, s.resultBad)}><span {...stylex.props(s.resultWord)}>Stopped here for {who.first}</span><span {...stylex.props(s.resultText)}>The IT store needs a model to order.</span></div>}
          {look === 'skipped' && <p {...stylex.props(s.quiet)}>{who.first} is in {who.team}, so this step was not used.</p>}
          {look === 'stopped' && <p {...stylex.props(s.quiet)}>This step runs once everything before it works.</p>}
          {isStale && !problem && <Button label={\`Test with \${who.first}\`} variant="secondary" width="100%" icon={<Icon icon={PlayIcon} size="sm" />} onClick={run} />}
        </>
      ) : (
        <>
          <div {...stylex.props(s.runTop)}>
            <Avatar name={who.name} size={40} />
            <div><h2 {...stylex.props(s.stepName)}>{who.name}</h2><p {...stylex.props(s.quiet)} aria-live="polite">{runWord}</p></div>
          </div>
          <ol {...stylex.props(s.trace)}>
            {traces.filter(t => t.result !== 'skipped').map(t => {
              const one = flow.steps.find(x => x.id === t.id)!;
              const its = lookOf(t.id);
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => { setChosen(t.id); setTab('step'); }} {...stylex.props(s.traceRow)}>
                    <span {...stylex.props(s.traceGlyph)}><LookGlyph look={its} /></span>
                    <span><span {...stylex.props(s.traceName)}>{KINDS[one.kind].name}</span><span {...stylex.props(s.traceNote)}>{its === 'done' ? KINDS[one.kind].made(one.values, who) : its === 'failed' ? problemOf(one) : LOOK_WORD[its]}</span></span>
                    <span {...stylex.props(s.traceTook)}>{its === 'done' ? KINDS[one.kind].took : ''}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={1} xstyle={s.brand}>New hire setup</Heading>
              <span {...stylex.props(s.live)}>Version {version} is live</span>
              <span {...stylex.props(s.gap)} />
              {problems.length > 0 && <button type="button" onClick={() => open(problems[0].id)} {...stylex.props(s.fixes)}>{isPhone ? \`Fix \${problems.length}\` : \`\${problems.length} \${problems.length === 1 ? 'thing' : 'things'} to fix\`}</button>}
              <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
              <Button label={isDirty ? 'Publish' : 'Published'} variant="primary" isDisabled={problems.length > 0 || !isDirty} onClick={() => { setVersion(version + 1); setIsDirty(false); toast({body: \`Version \${version + 1} is live. The next new hire gets it.\`}); }} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div ref={canvasRef} onPointerDown={onFloor} onPointerMove={onMove} onPointerUp={onDrop} onPointerCancel={onDrop} {...stylex.props(s.canvas)} style={{backgroundSize: \`\${22 * view.k}px \${22 * view.k}px\`, backgroundPosition: \`\${view.x}px \${view.y}px\`}}>
              <div {...stylex.props(s.world)} style={{transform: \`translate(\${view.x}px, \${view.y}px) scale(\${view.k})\`}}>
                <svg {...stylex.props(s.lines)} aria-hidden>
                  {[...lines].sort((a, b) => Number(a.isLit) - Number(b.isLit)).map(({link, d, tip, isLit, isOff}) => (
                    <g key={\`\${link.from}-\${link.to}\`} fill="none" stroke={isLit ? 'var(--color-accent)' : 'var(--wf-line)'} strokeWidth={isLit ? 2.5 : 1.75} strokeLinecap="round" strokeLinejoin="round" opacity={isOff ? 0.5 : 1}>
                      <path d={d} strokeDasharray={isOff ? '2 6' : undefined} />
                      <path d={tip} />
                    </g>
                  ))}
                  {lines.map(({link, dot}) => dot && <g key={\`dot-\${link.from}-\${link.to}\`}><circle cx={dot.x} cy={dot.y} r="11" fill="var(--color-accent)" opacity=".2" /><circle cx={dot.x} cy={dot.y} r="6" fill="var(--color-accent)" /></g>)}
                </svg>
                {flow.steps.map(one => <NodeCard key={one.id} one={one} look={lookOf(one.id)} isOn={one.id === current.id && (hasPanel || isSheet)} width={nodeW} spot={spots[one.id]} note={nodeNote(one)} onGrab={onGrab} onOpen={open} />)}
                {(['Yes', 'No'] as const).map(side => {
                  const mine = lines.filter(l => l.link.side === side);
                  if (mine.length === 0) return null;
                  const spot = spots[mine[0].link.from];
                  const isLit = mine[0].isLit;
                  return <span key={side} {...stylex.props(s.side, isLit && s.sideOn)} style={{left: spot.x + (side === 'Yes' ? -PORT : PORT), top: spot.y + NODE_H + 5}}>{side}</span>;
                })}
              </div>

              <div {...stylex.props(s.floatTop)} onPointerDown={e => e.stopPropagation()}>
                <div {...stylex.props(s.who)}><Selector label="Test with" isLabelHidden width="100%" variant="ghost" value={whoId} onChange={v => { setWhoId(v); setIsStale(true); }} options={PEOPLE.map(p => ({value: p.id, label: isPhone ? \`\${p.first}, \${p.team}\` : \`\${p.name}\`, description: p.team}))} /></div>
                <Button label={isPhone ? 'Test' : isRunning ? 'Running' : 'Run a test'} variant="secondary" icon={<Icon icon={PlayIcon} size="sm" />} isDisabled={isRunning} onClick={run} />
              </div>
              <div {...stylex.props(s.zoom)} onPointerDown={e => e.stopPropagation()}>
                <IconButton label="Zoom in" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => zoomBy(1.2)} />
                <IconButton label="Zoom out" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => zoomBy(1 / 1.2)} />
                <IconButton label="Tidy and fit" variant="ghost" icon={<Icon icon={ScanIcon} size="sm" />} onClick={() => { setMoved({}); fit(); }} />
              </div>
              <div role="group" aria-label={\`Add a step after \${def.name}\`} {...stylex.props(s.dock)} onPointerDown={e => e.stopPropagation()}>
                {DOCK.map(kind => (
                  <button key={kind} type="button" title={\`Add after \${def.name}\`} onClick={() => add(kind)} {...stylex.props(s.dockItem)}>
                    <span {...stylex.props(s.dockTile)} style={{backgroundColor: KINDS[kind].color}}><Icon icon={KINDS[kind].icon} size="sm" color="inherit" /></span>
                    {KINDS[kind].name}
                  </button>
                ))}
              </div>
            </div>
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel hasDivider width={344} padding={0} label="Step">{panel}</LayoutPanel> : undefined}
      />
      {!hasPanel && <BottomSheet isOpen={isSheet} onOpenChange={setIsSheet} label={def.name} padding={0}>{panel}</BottomSheet>}
    </div>
  );
}
`;export{e as default};