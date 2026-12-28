var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Milestone Burnup: will Aurora 2.0 make its date, and what would it take?
 *
 * Frame: LayoutHeader (release, chart range) | LayoutContent, one scroll: the
 * projected date and the numbers behind it, the burnup chart at full width,
 * then the work that is left, one column per workstream.
 *
 * The page is a calculator. The chart stacks finished points by workstream
 * under a stepped scope line, hatches the scope added since the start, and runs
 * the current pace forward until it meets the scope. Hide a workstream, cut an
 * item or move the pace, and the date, the band and the chart all follow.
 *
 * Responsive contract:
 * - >1000px: numbers in one row, four workstream columns.
 * - <=1000px: numbers in two columns, workstreams in two columns.
 * - <=640px: one column; the chart is 300px tall and drops its inline names.
 * - The chart draws at its measured width, so its text never scales.
 *
 * Container policy: no cards. The chart sits on the page; columns are lists.
 *
 * Color policy: tokens, one ink per workstream, red only for late and added.
 *
 * Fixture policy: sixteen fixed weeks from Mar 9. "Today" is Jun 22.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';

// ============= FIXTURES =============

type StreamId = 'sync' | 'payments' | 'apps' | 'launch';

interface Item {
  id: string;
  name: string;
  points: number;
}

interface Stream {
  id: StreamId;
  name: string;
  lead: string;
  ink: string;
  /** Scope when the release began. */
  start: number;
  /** Finished points at the end of each week. */
  done: number[];
  open: Item[];
}

const STREAMS: Stream[] = [
  {
    id: 'sync',
    name: 'Sync',
    lead: 'Diego Fuentes',
    ink: 'var(--mb-sync)',
    start: 40,
    done: [0, 3, 6, 8, 11, 13, 16, 18, 21, 24, 26, 28, 31, 34, 37, 40],
    open: [
      {id: 's1', name: 'Keep EU writes in the EU', points: 8},
      {id: 's2', name: 'Move existing EU accounts', points: 5},
      {id: 's3', name: 'Switch regions when one is down', points: 3},
    ],
  },
  {
    id: 'payments',
    name: 'Payments',
    lead: 'Rose Okafor',
    ink: 'var(--mb-payments)',
    start: 20,
    done: [0, 0, 1, 3, 6, 8, 11, 14, 17, 20, 23, 26, 28, 30, 31, 32],
    open: [{id: 'p1', name: 'Refund to the original card', points: 2}],
  },
  {
    id: 'apps',
    name: 'Apps',
    lead: 'Sasha Kim',
    ink: 'var(--mb-apps)',
    start: 32,
    done: [0, 2, 4, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
    open: [
      {id: 'a1', name: 'Merge edits made offline', points: 3},
      {id: 'a2', name: 'Smaller iPhone download', points: 2},
    ],
  },
  {
    id: 'launch',
    name: 'Launch',
    lead: 'Priya Raman',
    ink: 'var(--mb-launch)',
    start: 28,
    done: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5],
    open: [
      {id: 'l1', name: 'Staged rollout', points: 8},
      {id: 'l2', name: 'Load test at three times traffic', points: 6},
      {id: 'l3', name: 'Upgrade guide', points: 5},
      {id: 'l4', name: 'Launch page', points: 4},
    ],
  },
];

interface Change {
  id: string;
  stream: StreamId;
  week: number;
  points: number;
  name: string;
  why: string;
  who: string;
}

const CHANGES: Change[] = [
  {id: 'c1', stream: 'payments', week: 3, points: 14, name: 'Payments v2 joined the release', why: 'Checkout needs the new card flow in the same upgrade, so customers only migrate once.', who: 'Rose Okafor'},
  {id: 'c2', stream: 'apps', week: 7, points: -8, name: 'Old CSV importer cut', why: 'Fewer than 2% of accounts still use it. The rewrite moved to the fall.', who: 'Minh Tran'},
  {id: 'c3', stream: 'sync', week: 11, points: 16, name: 'EU data must stay in the EU', why: 'Legal needs regional storage before the new sync can go live.', who: 'Lena Haugen'},
];

const NOW = 15;
/** Aug 3, counted in weeks from Mar 9. */
const TARGET = 21;
const LAST_WEEK = 40;
const DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dateOf(week: number): string {
  const day = new Date(Date.UTC(2026, 2, 9) + Math.ceil(week * 7 - 0.001) * DAY);
  return \`\${MONTHS[day.getUTCMonth()]} \${day.getUTCDate()}\`;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function scopeOf(stream: Stream, week: number): number {
  return stream.start + sum(CHANGES.filter(change => change.stream === stream.id && change.week <= week).map(change => change.points));
}

function lateness(week: number): string {
  const days = Math.ceil((week - TARGET) * 7 - 0.001);
  if (days === 0) return 'Right on the Aug 3 launch date';
  const size = Math.abs(days);
  const words = size >= 21 ? \`\${Math.round(size / 7)} weeks\` : \`\${size} \${size === 1 ? 'day' : 'days'}\`;
  return days > 0 ? \`\${words} after the Aug 3 launch date\` : \`\${words} before the Aug 3 launch date\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1B1D22, #F0F1F4)',
  '--color-text-accent': 'light-dark(#1B1D22, #F0F1F4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17181C)',
  '--color-background-body': 'light-dark(#FCFCFA, #121315)',
  '--color-background-surface': 'light-dark(#FCFCFA, #121315)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1E21)',
  '--color-background-popover': 'light-dark(#FFFFFF, #24262A)',
  '--color-text-primary': 'light-dark(#1B1D22, #ECEDEF)',
  '--color-text-secondary': 'light-dark(#5D6068, #A4A8B0)',
  '--color-border': 'light-dark(#E2E2DD, #2C2E33)',
  '--mb-sync': 'light-dark(#3466D6, #6F98FF)',
  '--mb-payments': 'light-dark(#12857A, #3FC2B1)',
  '--mb-apps': 'light-dark(#B06F00, #F2B63D)',
  '--mb-launch': 'light-dark(#A4469C, #E08AD8)',
  '--mb-late': 'light-dark(#C33A22, #FF8E74)',
  '--mb-early': 'light-dark(#1A7A4C, #5BD197)',
  '--mb-band': 'light-dark(rgba(27, 29, 34, 0.08), rgba(240, 241, 244, 0.12))',
  '--mb-track': 'light-dark(#E8E8E3, #303338)',
} as CSSProperties;

const MEDIUM = '@media (max-width: 1000px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  body: {boxSizing: 'border-box', maxWidth: 1480, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockEnd: 48},

  // ---- numbers ----
  answer: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr) 280px', [MEDIUM]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr) minmax(0, 1fr)'},
    alignItems: 'end',
    columnGap: 32,
    rowGap: 20,
    paddingBlockStart: {default: 28, [PHONE]: 18},
  },
  finish: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  finishDate: {fontSize: {default: 56, [PHONE]: 48}, lineHeight: 1, fontWeight: 650, letterSpacing: '-0.045em', margin: 0},
  finishWord: {marginBlockStart: 8, fontSize: 15, lineHeight: '22px', fontWeight: 550},
  late: {color: 'var(--mb-late)'},
  early: {color: 'var(--mb-early)'},
  figure: {fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.025em'},
  word: {marginBlockStart: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  pace: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  paceTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', minHeight: 28, fontSize: 14, lineHeight: '20px'},

  // ---- chart ----
  chart: {position: 'relative', marginBlockStart: {default: 26, [PHONE]: 22}, borderRadius: 10, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 6, touchAction: 'pan-y'},
  svg: {display: 'block', overflow: 'visible'},
  flag: (x: number, y: number) => ({left: x, top: y}),
  flagBase: {position: 'absolute', transform: 'translate(-50%, -100%)'},
  flagButton: {
    display: 'block',
    height: 26,
    minWidth: 36,
    paddingInline: 8,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--mb-late)',
    borderRadius: 13,
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--mb-late)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  flagCut: {borderColor: 'var(--mb-early)', color: 'var(--mb-early)'},
  flagCard: {fontSize: 14, lineHeight: '20px'},
  flagName: {fontSize: 15, lineHeight: '21px', fontWeight: 600},
  flagWhy: {margin: 0, marginBlock: 6, textWrap: 'pretty'},
  soft: {color: 'var(--color-text-secondary)'},
  read: (x: number) => ({left: x}),
  readBase: {
    position: 'absolute',
    insetBlockStart: 8,
    width: 176,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: 10,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
    fontSize: 13,
    lineHeight: '20px',
    pointerEvents: 'none',
  },
  readFlip: {transform: 'translateX(-100%)'},
  readDate: {fontWeight: 600},
  readRow: {display: 'flex', alignItems: 'center', gap: 8},
  readValue: {marginInlineStart: 'auto'},
  swatch: (color: string) => ({backgroundColor: color}),
  swatchBase: {width: 9, height: 9, borderRadius: 3, flexShrink: 0},

  // ---- workstreams ----
  streams: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [MEDIUM]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 32,
    rowGap: 32,
    marginBlockStart: 32,
  },
  streamHead: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 9,
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 40,
    paddingBlock: 6,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  streamName: {fontWeight: 600},
  bar: {height: 6, borderRadius: 3, backgroundColor: 'var(--mb-track)', overflow: 'hidden', marginBlockEnd: 6},
  barFill: (width: string, color: string) => ({width, backgroundColor: color}),
  barBase: {display: 'block', height: '100%', transitionProperty: 'width', transitionDuration: {default: '0.2s', [REDUCED]: '0s'}},
  items: {margin: 0, padding: 0, listStyle: 'none'},
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  itemMain: {flexGrow: 1, minWidth: 0},
  itemPoints: {color: 'var(--color-text-secondary)'},
  cut: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  dim: {opacity: 0.5},
  listHead: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32, marginBlockStart: 36},
  listName: {fontSize: 17, lineHeight: '24px'},
  none: {display: 'grid', placeItems: 'center', height: 380},
});

// ============= CHART =============

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

interface ChartProps {
  streams: Stream[];
  /** Points cut from the visible workstreams. */
  cut: number;
  pace: number;
  /** Projected finish, in weeks: at this pace, at the best and at the worst recent pace. */
  finish: number;
  soonest: number;
  latest: number;
  from: number;
  isPhone: boolean;
}

function BurnupChart({streams, cut, pace, finish, soonest, latest, from, isPhone}: ChartProps) {
  const [ref, width] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const height = isPhone ? 300 : 388;
  const pad = {top: 34, right: isPhone ? 8 : 20, bottom: 30, left: isPhone ? 28 : 36};
  const to = Math.min(LAST_WEEK, Math.max(TARGET + 1.5, Math.ceil(Math.min(latest, LAST_WEEK - 1)) + 1));

  const scopeAt = (week: number) => sum(streams.map(stream => scopeOf(stream, week)));
  const doneAt = (week: number) => sum(streams.map(stream => stream.done[week]));
  const first = scopeAt(0);
  const goal = scopeAt(NOW) - cut;
  const done = doneAt(NOW);
  const peak = Math.max(...Array.from({length: NOW + 1}, (_, week) => scopeAt(week)));
  const step = peak > 100 ? 40 : peak > 50 ? 20 : peak > 25 ? 10 : 5;
  const top = Math.ceil((peak * 1.1) / step) * step;

  const x = (week: number) => pad.left + ((week - from) / (to - from)) * (width - pad.left - pad.right);
  const y = (points: number) => height - pad.bottom - (points / top) * (height - pad.top - pad.bottom);
  const point = (week: number, points: number) => \`\${x(week).toFixed(1)} \${y(points).toFixed(1)}\`;

  const weeks = Array.from({length: NOW - from + 1}, (_, i) => from + i);
  // Scope is a staircase: flat all week, then a step on the day it changed.
  const stairs = weeks.flatMap((week, i) => (i === 0 ? [point(week, scopeAt(week))] : [point(week, scopeAt(week - 1)), point(week, scopeAt(week))])).join('L');
  const visible = CHANGES.filter(change => change.week > from && streams.some(stream => stream.id === change.stream));
  const gap = (width - pad.left - pad.right) / (to - from);
  const every = Math.max(1, Math.ceil((isPhone ? 58 : 76) / Math.max(gap, 1)));
  const ticks = Array.from({length: Math.floor(to) - from + 1}, (_, i) => from + i).filter(week => (week - NOW) % every === 0);

  const move = (event: KeyboardEvent) => {
    const turn = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (turn) {
      event.preventDefault();
      setAt(value => Math.min(Math.floor(to), Math.max(from, (value ?? NOW) + turn)));
    }
    if (event.key === 'Escape') setAt(null);
  };
  const expected = (week: number) => Math.min(goal, Math.round(done + pace * (week - NOW)));

  let base = weeks.map(() => 0);
  const areas = streams.map(stream => {
    const low = base;
    const high = weeks.map((week, i) => low[i] + stream.done[week]);
    base = high;
    return {
      stream,
      d: \`M\${weeks.map((week, i) => point(week, high[i])).join('L')}L\${[...weeks].reverse().map((week, i) => point(week, low[weeks.length - 1 - i])).join('L')}Z\`,
    };
  });

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="group"
      aria-label={\`Burnup chart. \${done} of \${goal} points done. At \${pace} points a week the work ends \${dateOf(finish)}. Use the arrow keys to read each week.\`}
      onKeyDown={move}
      onBlur={() => setAt(null)}
      onPointerMove={event => {
        const box = event.currentTarget.getBoundingClientRect();
        const week = Math.round(from + ((event.clientX - box.left - pad.left) / Math.max(1, width - pad.left - pad.right)) * (to - from));
        setAt(week >= from && week <= to ? week : null);
      }}
      onPointerLeave={() => setAt(null)}
      {...stylex.props(s.chart)}
      style={{height}}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true" {...stylex.props(s.svg)}>
          <defs>
            <pattern id="mb-added" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="var(--mb-late)" opacity="0.08" />
              <path d="M0 0V7" stroke="var(--mb-late)" strokeWidth="2.4" opacity="0.5" />
            </pattern>
            <clipPath id="mb-above">
              <rect x="0" y="0" width={width} height={y(first)} />
            </clipPath>
          </defs>
          {Array.from({length: Math.floor(top / step) + 1}, (_, i) => i * step).map(points => (
            <g key={points}>
              <path d={\`M\${pad.left} \${y(points)}H\${width - pad.right}\`} stroke={points === 0 ? 'var(--color-border-emphasized)' : 'var(--color-border)'} />
              <text x={pad.left - 8} y={y(points) + 4} textAnchor="end" fontSize="12.5" fill="var(--color-text-secondary)">
                {points}
              </text>
            </g>
          ))}
          {ticks.map(week => (
            <text key={week} x={x(week)} y={height - 8} textAnchor={week === from ? 'start' : 'middle'} fontSize="12.5" fontWeight={week === NOW ? 650 : 400} fill={week === NOW ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
              {week === NOW ? 'Today' : dateOf(week)}
            </text>
          ))}

          {areas.map(({stream, d}) => (
            <path key={stream.id} d={d} fill={stream.ink} stroke="var(--color-background-body)" strokeWidth="1.5" strokeLinejoin="round" />
          ))}

          <path d={\`M\${stairs}L\${point(NOW, first)}L\${point(from, first)}Z\`} fill="url(#mb-added)" clipPath="url(#mb-above)" />
          <path d={\`M\${point(from, first)}L\${point(NOW, first)}\`} stroke="var(--mb-late)" strokeWidth="1.2" strokeDasharray="2 4" />

          <path d={\`M\${point(NOW, done)}L\${point(Math.min(soonest, to), Math.min(goal, done + ((goal - done) * (Math.min(soonest, to) - NOW)) / Math.max(0.01, soonest - NOW)))}L\${point(Math.min(latest, to), goal)}Z\`} fill="var(--mb-band)" />
          <path d={\`M\${point(NOW, done)}L\${point(finish, goal)}\`} stroke="var(--color-text-primary)" strokeWidth="2" strokeDasharray="6 5" />

          <path d={\`M\${stairs}L\${point(NOW, goal)}L\${point(to, goal)}\`} fill="none" stroke="var(--color-text-primary)" strokeWidth="2.5" strokeLinejoin="round" />
          <path d={\`M\${x(NOW)} \${y(goal)}V\${height - pad.bottom}\`} stroke="var(--color-text-primary)" strokeWidth="1" opacity="0.5" />

          <path d={\`M\${x(TARGET)} \${pad.top - 12}V\${height - pad.bottom}\`} stroke={finish > TARGET + 0.01 ? 'var(--mb-late)' : 'var(--mb-early)'} strokeWidth="2" />
          <text x={x(TARGET)} y={pad.top - 18} textAnchor={isPhone ? 'end' : 'middle'} dx={isPhone ? 10 : 0} fontSize="13" fontWeight="650" fill={finish > TARGET + 0.01 ? 'var(--mb-late)' : 'var(--mb-early)'}>
            Launch, Aug 3
          </text>

          {!isPhone &&
            areas.map(({stream}, i) => {
              const under = sum(streams.slice(0, i).map(item => item.done[NOW]));
              const thick = y(under) - y(under + stream.done[NOW]);
              // The label needs room two weeks back too, or it spills out of a thin wedge.
              const wasThick = y(0) - y(stream.done[NOW - 2]);
              return thick < 22 || wasThick < 26 || width < 700 ? null : (
                <text key={stream.id} x={x(NOW) - 12} y={y(under + stream.done[NOW] / 2) + 5} textAnchor="end" fontSize="13.5" fontWeight="650" fill="var(--color-background-body)">
                  {stream.name}
                </text>
              );
            })}

          <g transform={\`translate(\${x(finish)} \${y(goal)})\`}>
            <path d="M0-9 9 0 0 9-9 0Z" fill="var(--color-text-primary)" stroke="var(--color-background-body)" strokeWidth="2.5" />
            <text y={isPhone ? -17 : 28} x={isPhone ? -11 : 4} textAnchor="start" fontSize="14" fontWeight="650" fill="var(--color-text-primary)" stroke="var(--color-background-body)" strokeWidth="4" paintOrder="stroke">
              {dateOf(finish)}
            </text>
          </g>

          {at !== null && (
            <g>
              <path d={\`M\${x(at)} \${pad.top}V\${height - pad.bottom}\`} stroke="var(--color-text-primary)" strokeWidth="1" />
              <circle cx={x(at)} cy={y(at <= NOW ? doneAt(at) : expected(at))} r="5" fill="var(--color-text-primary)" stroke="var(--color-background-body)" strokeWidth="2" />
            </g>
          )}
        </svg>
      )}
      {width > 0 &&
        visible.map(change => (
          <span key={change.id} {...stylex.props(s.flagBase, s.flag(x(change.week), y(Math.max(scopeAt(change.week), scopeAt(change.week - 1))) - 7))}>
            <Popover
              width={280}
              padding={4}
              label={change.name}
              content={
                <div {...stylex.props(s.flagCard)}>
                  <div {...stylex.props(s.flagName)}>{change.name}</div>
                  <p {...stylex.props(s.flagWhy)}>{change.why}</p>
                  <div {...stylex.props(s.soft)}>
                    {change.who}, {dateOf(change.week)}
                  </div>
                </div>
              }>
              {trigger => (
                <button type="button" {...trigger} aria-label={\`\${change.name}, \${change.points > 0 ? 'added' : 'removed'} \${Math.abs(change.points)} points\`} {...stylex.props(s.flagButton, change.points < 0 && s.flagCut)}>
                  {change.points > 0 ? '+' : '−'}
                  {Math.abs(change.points)}
                </button>
              )}
            </Popover>
          </span>
        ))}
      {at !== null && width > 0 && (
        <div {...stylex.props(s.readBase, s.read(x(at) + (at > (from + to) / 2 ? -12 : 12)), at > (from + to) / 2 && s.readFlip)} aria-live="polite">
          <div {...stylex.props(s.readDate)}>{dateOf(at)}</div>
          {at <= NOW ? (
            <>
              {[...streams].reverse().map(stream => (
                <div key={stream.id} {...stylex.props(s.readRow)}>
                  <span {...stylex.props(s.swatchBase, s.swatch(stream.ink))} />
                  {stream.name}
                  <span {...stylex.props(s.readValue)}>{stream.done[at]}</span>
                </div>
              ))}
              <div {...stylex.props(s.readRow, s.soft)}>
                Done
                <span {...stylex.props(s.readValue)}>
                  {doneAt(at)} of {scopeAt(at)}
                </span>
              </div>
            </>
          ) : (
            <div {...stylex.props(s.readRow, s.soft)}>
              Expected
              <span {...stylex.props(s.readValue)}>
                {expected(at)} of {goal}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6 20.5c4.5 0 6.5-10.5 16-11.5" fill="none" stroke="var(--mb-apps)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M6 8.5h6v-2h10" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StreamColumn({stream, isShown, cutIds, onShow, onCut}: {stream: Stream; isShown: boolean; cutIds: string[]; onShow: () => void; onCut: (id: string) => void}) {
  const cut = sum(stream.open.filter(item => cutIds.includes(item.id)).map(item => item.points));
  const scope = scopeOf(stream, NOW) - cut;
  const done = stream.done[NOW];
  return (
    <section aria-label={stream.name}>
      <button type="button" aria-pressed={isShown} onClick={onShow} {...stylex.props(s.streamHead)}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <rect x="1" y="1" width="16" height="16" rx="5" fill={isShown ? stream.ink : 'none'} stroke={stream.ink} strokeWidth="1.6" />
          {isShown && <path d="m5.2 9.2 2.6 2.6 5-5.4" fill="none" stroke="var(--color-background-body)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        <span {...stylex.props(s.streamName, !isShown && s.soft)}>{stream.name}</span>
        <span {...stylex.props(s.soft)}>
          {done} of {scope}
        </span>
      </button>
      <div {...stylex.props(!isShown && s.dim)}>
        <div {...stylex.props(s.bar)}>
          <span {...stylex.props(s.barBase, s.barFill(\`\${(done / scope) * 100}%\`, stream.ink))} />
        </div>
        <ul {...stylex.props(s.items)}>
          {stream.open.map(item => {
            const isCut = cutIds.includes(item.id);
            return (
              <li key={item.id} {...stylex.props(s.item)}>
                <CheckboxInput label={\`Keep \${item.name}\`} isLabelHidden size="sm" value={!isCut} onChange={() => onCut(item.id)} />
                <span {...stylex.props(s.itemMain, isCut && s.cut)}>{item.name}</span>
                <span {...stylex.props(s.itemPoints, isCut && s.cut)}>{item.points}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function MilestoneBurnup() {
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [range, setRange] = useState('all');
  const [shownIds, setShownIds] = useState<StreamId[]>(STREAMS.map(stream => stream.id));
  const [cutIds, setCutIds] = useState<string[]>([]);
  const [wantedPace, setWantedPace] = useState<number | null>(null);

  const shown = STREAMS.filter(stream => shownIds.includes(stream.id));
  const doneAt = (week: number) => sum(shown.map(stream => stream.done[week]));
  const scope = sum(shown.map(stream => scopeOf(stream, NOW)));
  const cut = sum(shown.flatMap(stream => stream.open.filter(item => cutIds.includes(item.id)).map(item => item.points)));
  const done = doneAt(NOW);
  const left = scope - cut - done;
  const added = scope - sum(shown.map(stream => stream.start));

  // The pace is the average of the last four weeks, unless you try another one.
  const actualPace = (done - doneAt(NOW - 4)) / 4;
  const recent = Array.from({length: 4}, (_, i) => doneAt(NOW - i) - doneAt(NOW - i - 1));
  const pace = wantedPace ?? actualPace;
  const spread = pace / Math.max(actualPace, 0.01);
  const finishAt = (speed: number) => (left <= 0 ? NOW : Math.min(LAST_WEEK - 1, NOW + left / Math.max(speed, 0.25)));
  const finish = finishAt(pace);
  // A steady team still has a little noise, so the band is never thinner than 10%.
  const soonest = finishAt(Math.max(...recent, actualPace * 1.1) * spread);
  const latest = finishAt(Math.min(...recent, actualPace * 0.9) * spread);
  const isLate = finish > TARGET + 0.01;

  const toggleStream = (id: StreamId) => {
    setShownIds(list => (list.includes(id) ? list.filter(item => item !== id) : [...list, id]));
    setWantedPace(null);
  };

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Aurora 2.0
                </Heading>
              </div>
              <SegmentedControl label="Weeks to show" value={range} onChange={setRange}>
                <SegmentedControlItem value="6" label={isPhone ? '6w' : '6 weeks'} />
                <SegmentedControlItem value="12" label={isPhone ? '12w' : '12 weeks'} />
                <SegmentedControlItem value="all" label="All" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Aurora 2.0">
            <div {...stylex.props(s.body)}>
              {shown.length === 0 ? (
                <div {...stylex.props(s.none)}>
                  <EmptyState title="Pick a workstream to see its burnup" actions={<Button label="Show all four" variant="secondary" onClick={() => setShownIds(STREAMS.map(stream => stream.id))} />} />
                </div>
              ) : (
                <>
                  <div {...stylex.props(s.answer)}>
                    <div {...stylex.props(s.finish)} aria-live="polite">
                      <p {...stylex.props(s.finishDate)}>{dateOf(finish)}</p>
                      <div {...stylex.props(s.finishWord, isLate ? s.late : s.early)}>{lateness(finish)}</div>
                    </div>
                    <div>
                      <div {...stylex.props(s.figure)}>
                        {done} of {scope - cut}
                      </div>
                      <div {...stylex.props(s.word)}>points done</div>
                    </div>
                    <div>
                      <div {...stylex.props(s.figure)}>
                        {added - cut > 0 ? '+' : added - cut < 0 ? '−' : ''}
                        {Math.abs(added - cut)}
                      </div>
                      <div {...stylex.props(s.word)}>{added - cut < 0 ? 'points removed' : 'points added'}</div>
                    </div>
                    <div {...stylex.props(s.pace)}>
                      <div {...stylex.props(s.paceTop)}>
                        <span>{pace.toFixed(pace % 1 === 0 ? 0 : pace % 0.5 === 0 ? 1 : 2)} {pace === 1 ? 'point' : 'points'} a week</span>
                        {wantedPace !== null && <Button label="Use the real pace" size="sm" variant="ghost" onClick={() => setWantedPace(null)} />}
                      </div>
                      <Slider label="Points a week" isLabelHidden min={1} max={12} step={0.5} value={Math.round(pace * 2) / 2} valueDisplay="none" onChange={setWantedPace} />
                    </div>
                  </div>
                  <BurnupChart streams={shown} cut={cut} pace={pace} finish={finish} soonest={soonest} latest={latest} from={range === 'all' ? 0 : NOW - Number(range)} isPhone={isPhone} />
                </>
              )}

              <div {...stylex.props(s.listHead)}>
                <Heading level={2} xstyle={s.listName}>
                  {shown.length === 0 ? 'Work left' : \`\${left} \${left === 1 ? 'point' : 'points'} left\`}
                </Heading>
                {cutIds.length > 0 && <Button label="Put everything back" size="sm" variant="ghost" onClick={() => setCutIds([])} />}
              </div>
              <div {...stylex.props(s.streams)} style={{marginBlockStart: 8}}>
                {STREAMS.map(stream => (
                  <StreamColumn
                    key={stream.id}
                    stream={stream}
                    isShown={shownIds.includes(stream.id)}
                    cutIds={cutIds}
                    onShow={() => toggleStream(stream.id)}
                    onCut={id => setCutIds(list => (list.includes(id) ? list.filter(item => item !== id) : [...list, id]))}
                  />
                ))}
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};