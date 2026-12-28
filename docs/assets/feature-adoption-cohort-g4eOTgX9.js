var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Feature Adoption Cohort: do teams that try a feature keep using it?
 *
 * Frame: LayoutHeader (which feature, which teams) | center: the answer in one
 * line, then a chart of curves standing on a cohort table that shares its weeks |
 * end 372: the chosen square, and what the teams who stay did first.
 *
 * Read a row to follow one group of teams, a column to compare groups at the
 * same age. A line across the table marks the week something shipped. Picking a
 * habit splits the curve into teams that did it and teams that did not, and
 * redraws the table for the ones that did.
 *
 * Responsive contract:
 * - >1120px: center and panel.
 * - <=1120px: the panel moves below the table.
 * - <=700px: the table keeps all ten weeks, drops the sizes and percent signs.
 * - Arrow keys walk the table.
 *
 * Container policy: squares are the only boxes. The rest is type and lines.
 *
 * Color policy: tokens, one indigo ramp for the table, three inks for team size.
 *
 * Fixture policy: curves come from fixed formulas. Today is June 30.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {CheckIcon} from 'lucide-react';

// ============= FIXTURES =============

type FeatureId = 'boards' | 'templates' | 'comments';
type SizeId = 'small' | 'middle' | 'large';
type Who = 'all' | SizeId;

interface Feature {
  id: FeatureId;
  name: string;
  /** Share still using it after one week, and where the curve settles. */
  start: number;
  floor: number;
  fade: number;
  /** Something that shipped, the first row it touched, and how much it moved things. */
  event: {name: string; before: string; row: number; effect: number};
  habits: {id: string; did: string; share: number; pull: number}[];
}

const FEATURES: Feature[] = [
  {
    id: 'boards',
    name: 'Shared boards',
    start: 0.63,
    floor: 0.25,
    fade: 0.36,
    event: {name: 'New tour', before: 'the new tour', row: 5, effect: 1.28},
    habits: [
      {id: 'invite', did: 'Invited two or more people', share: 0.31, pull: 0.72},
      {id: 'pin', did: 'Pinned a board', share: 0.24, pull: 0.55},
      {id: 'template', did: 'Started from a template', share: 0.46, pull: 0.21},
      {id: 'phone', did: 'Opened it on a phone', share: 0.38, pull: 0.06},
    ],
  },
  {
    id: 'templates',
    name: 'Templates',
    start: 0.55,
    floor: 0.11,
    fade: 0.44,
    event: {name: 'Template search', before: 'template search', row: 6, effect: 1.42},
    habits: [
      {id: 'own', did: 'Saved one of their own', share: 0.18, pull: 1.35},
      {id: 'share', did: 'Shared one with the team', share: 0.22, pull: 0.88},
      {id: 'three', did: 'Tried three or more', share: 0.41, pull: 0.3},
      {id: 'edit', did: 'Changed the colors', share: 0.52, pull: 0.04},
    ],
  },
  {
    id: 'comments',
    name: 'Comments',
    start: 0.76,
    floor: 0.54,
    fade: 0.3,
    event: {name: 'Email alerts off', before: 'we turned email alerts off', row: 5, effect: 0.82},
    habits: [
      {id: 'reply', did: 'Got a reply within a day', share: 0.57, pull: 0.34},
      {id: 'mention', did: 'Mentioned a teammate', share: 0.63, pull: 0.22},
      {id: 'resolve', did: 'Closed a thread', share: 0.35, pull: 0.18},
      {id: 'react', did: 'Used an emoji', share: 0.48, pull: 0.02},
    ],
  },
];

const SIZES: {id: SizeId; name: string; people: string; share: number; factor: number}[] = [
  {id: 'large', name: 'Large', people: 'Over 200 people', share: 0.18, factor: 1.27},
  {id: 'middle', name: 'Midsize', people: '20 to 200 people', share: 0.32, factor: 1.05},
  {id: 'small', name: 'Small', people: 'Under 20 people', share: 0.5, factor: 0.87},
];

const COHORTS = [
  {start: 'Apr 6', teams: 412},
  {start: 'Apr 13', teams: 388},
  {start: 'Apr 20', teams: 430},
  {start: 'Apr 27', teams: 365},
  {start: 'May 4', teams: 402},
  {start: 'May 11', teams: 471},
  {start: 'May 18', teams: 520},
  {start: 'May 25', teams: 446},
  {start: 'Jun 1', teams: 538},
  {start: 'Jun 8', teams: 561},
];
const WEEKS = 10;

/** How many weeks we have seen of a row. */
const seenOf = (row: number): number => Math.min(WEEKS, 12 - row);

// ============= NUMBERS =============

interface Slice {
  feature: Feature;
  who: Who;
  /** Only teams with this habit, only those without, or everyone. */
  habit: {id: string; isDone: boolean} | null;
}

/** Share of a row's teams still using the feature in a week, 0 to 1. */
function shareAt({feature, who, habit}: Slice, row: number, week: number): number {
  const {start, floor, fade, event} = feature;
  const factor = who === 'all' ? SIZES.reduce((total, size) => total + size.share * size.factor, 0) : (SIZES.find(size => size.id === who)?.factor ?? 1);
  const shipped = row >= event.row ? event.effect : 1;
  const wobble = Math.sin(row * 2.7 + week * 1.3 + (who === 'all' ? 0 : factor * 9)) * 0.012;
  let share = (floor + (start - floor) * Math.exp(-fade * (week - 1))) * factor * shipped + wobble;
  const found = feature.habits.find(item => item.id === habit?.id);
  if (found && habit) {
    // The habit tells teams apart more as the weeks go by.
    const odds = (share / (1 - share)) * (1 + found.pull * 2 * Math.min(1, 0.45 + week * 0.09));
    const did = odds / (1 + odds);
    share = habit.isDone ? did : Math.max(0.02, (share - found.share * did) / (1 - found.share));
  }
  return Math.min(0.98, Math.max(0.02, share));
}

function teamsIn({feature, who, habit}: Slice, row: number): number {
  const size = SIZES.find(item => item.id === who)?.share ?? 1;
  const found = feature.habits.find(item => item.id === habit?.id);
  const part = found && habit ? (habit.isDone ? found.share : 1 - found.share) : 1;
  return Math.round(COHORTS[row].teams * size * part);
}

/** Every row that has reached the week, bigger rows counting for more. */
function typicalAt(slice: Slice, week: number, from = 0, to = COHORTS.length): number {
  let teams = 0;
  let stayed = 0;
  for (let row = from; row < to; row += 1) {
    if (seenOf(row) < week) continue;
    teams += COHORTS[row].teams;
    stayed += COHORTS[row].teams * shareAt(slice, row, week);
  }
  return teams === 0 ? 0 : stayed / teams;
}
function curveOf(slice: Slice): number[] {
  return Array.from({length: WEEKS}, (_, i) => typicalAt(slice, i + 1));
}
const percent = (share: number): number => Math.round(share * 100);
function inWords(share: number): string {
  if (share > 0.45 && share < 0.55) return 'Half of teams do this';
  if (share >= 0.55) return \`\${Math.round(share * 10)} in 10 teams do this\`;
  return \`1 in \${Math.round(1 / share)} teams does this\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#3344B8, #A9B5FF)',
  '--color-text-accent': 'light-dark(#3344B8, #A9B5FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #12183E)',
  '--color-accent-muted': 'light-dark(#E8EBFB, #262B4A)',
  '--color-background-body': 'light-dark(#FFFFFF, #121319)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121319)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1D26)',
  '--color-background-popover': 'light-dark(#FFFFFF, #242733)',
  '--color-text-primary': 'light-dark(#1A1C28, #ECEDF3)',
  '--color-text-secondary': 'light-dark(#5F6374, #A4A8BA)',
  '--color-border': 'light-dark(#E3E5ED, #2C2F3C)',
  '--fa-side': 'light-dark(#F9F9FC, #16171F)',
  '--fa-cold': 'light-dark(#F1F2F9, #1E202B)',
  '--fa-hot': 'light-dark(#2C3CAB, #B4BEFF)',
  '--fa-on-hot': 'light-dark(#FFFFFF, #12183E)',
  '--fa-on-warm': 'light-dark(#12152A, #12183E)',
  '--fa-large': 'light-dark(#3344B8, #A9B5FF)',
  '--fa-middle': 'light-dark(#0B8276, #5CCFC2)',
  '--fa-small': 'light-dark(#C2621A, #F5A263)',
  '--fa-track': 'light-dark(#E5E7F0, #333746)',
  '--fa-up': 'light-dark(#1C7A4C, #5CCB93)',
  '--fa-down': 'light-dark(#C5322A, #FF8A80)',
} as CSSProperties;

const SIZE_INK: Record<SizeId, string> = {large: 'var(--fa-large)', middle: 'var(--fa-middle)', small: 'var(--fa-small)'};

const NARROW = '@media (max-width: 1120px)';
const PHONE = '@media (max-width: 700px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

/** The table and the chart above it share this grid. */
const COLUMNS = {default: '92px minmax(0, 1fr) 104px', [PHONE]: '48px minmax(0, 1fr) 0px'};

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontSize: 14, lineHeight: '20px'},
  soft: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  header: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, flexWrap: 'wrap', rowGap: 12},
  pick: {marginInlineEnd: 'auto'},
  who: {flexBasis: {default: 'auto', [PHONE]: '100%'}},
  side: {backgroundColor: 'var(--fa-side)'},
  body: {boxSizing: 'border-box', maxWidth: 1080, marginInline: 'auto', paddingBlockStart: {default: 28, [PHONE]: 20}, paddingBlockEnd: 40, paddingInline: {default: 32, [PHONE]: 16}},

  // ---- answer ----
  answer: {fontSize: {default: 28, [PHONE]: 23}, lineHeight: {default: '36px', [PHONE]: '30px'}, letterSpacing: '-0.02em', textWrap: 'balance', maxWidth: '26em'},
  answerNote: {margin: 0, marginBlockStart: 6, fontSize: 15.5, lineHeight: '23px', color: 'var(--color-text-secondary)'},
  up: {color: 'var(--fa-up)', fontWeight: 600},
  down: {color: 'var(--fa-down)', fontWeight: 600},

  // ---- chart ----
  shared: {display: 'grid', gridTemplateColumns: COLUMNS},
  chart: {marginBlockStart: 22, height: {default: 224, [PHONE]: 170}},
  yAxis: {position: 'relative', fontSize: 13, color: 'var(--color-text-secondary)'},
  yTick: (top: string) => ({top}),
  yTickBase: {position: 'absolute', insetInlineEnd: {default: 12, [PHONE]: 8}, transform: 'translateY(-50%)', lineHeight: '16px'},
  plot: {position: 'relative'},
  plotSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  ends: {position: 'relative', display: {default: 'block', [PHONE]: 'none'}},
  end: {
    position: 'absolute',
    insetInlineStart: 6,
    transform: 'translateY(-50%)',
    height: 22,
    paddingInline: 7,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 13.5,
    lineHeight: '18px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  endStill: {cursor: 'default', backgroundColor: {default: 'transparent', ':hover': 'transparent'}},
  endAt: (top: string, color: string) => ({top, color}),
  spotDot: (left: string, top: string) => ({left, top}),
  spotDotBase: {position: 'absolute', width: 14, height: 14, marginInlineStart: -7, marginBlockStart: -7, boxSizing: 'border-box', borderRadius: 7, borderWidth: 3, borderStyle: 'solid', borderColor: 'var(--color-text-primary)', backgroundColor: 'var(--color-background-body)', pointerEvents: 'none'},
  flag: (left: string) => ({left}),
  flagBase: {position: 'absolute', insetBlockStart: 0, transform: 'translate(-50%, -50%)', paddingBlock: 2, paddingInline: 8, borderRadius: 7, backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)', fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', pointerEvents: 'none'},
  legend: {display: {default: 'none', [PHONE]: 'flex'}, flexWrap: 'wrap', gap: 14, marginBlockStart: 16, fontSize: 13.5},
  legendItem: {display: 'flex', alignItems: 'center', gap: 6},
  swatch: {width: 14, height: 4, borderRadius: 2},
  ink: (color: string) => ({backgroundColor: color}),

  // ---- table ----
  weeks: {display: 'grid', gridTemplateColumns: \`repeat(\${WEEKS}, minmax(0, 1fr))\`, gap: {default: 3, [PHONE]: 2}},
  weekHead: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border-emphasized)', paddingBlock: 7, textAlign: 'center', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  weekHeadOn: {color: 'var(--color-text-primary)', fontWeight: 650},
  axisName: {paddingBlock: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', paddingInlineStart: {default: 13, [PHONE]: 0}, whiteSpace: 'nowrap'},
  axisNameStart: {paddingInlineStart: 0},
  hidePhone: {display: {default: 'block', [PHONE]: 'none'}},
  row: {alignItems: 'center', marginBlockEnd: {default: 3, [PHONE]: 2}},
  rowName: {fontSize: {default: 14, [PHONE]: 12.5}, whiteSpace: 'nowrap'},
  rowNameOn: {fontWeight: 650},
  rowTeams: {paddingInlineStart: 13, fontSize: 13.5, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', display: {default: 'block', [PHONE]: 'none'}},
  cell: {
    height: {default: 34, [PHONE]: 32},
    padding: 0,
    borderWidth: 0,
    borderRadius: {default: 6, [PHONE]: 5},
    fontFamily: 'inherit',
    fontSize: {default: 13.5, [PHONE]: 12},
    lineHeight: '18px',
    fontWeight: 550,
    cursor: 'pointer',
    transitionProperty: 'background-color',
    transitionDuration: {default: '0.25s', [STILL]: '0s'},
    outline: {default: 'none', ':hover': '2px solid var(--color-text-secondary)', ':focus-visible': '2.5px solid var(--color-text-primary)'},
    outlineOffset: -1,
  },
  cellInk: (backgroundColor: string, color: string) => ({backgroundColor, color}),
  cellOn: {outline: '2.5px solid var(--color-text-primary)', outlineOffset: 0, position: 'relative', zIndex: 1},
  event: {display: 'flex', alignItems: 'center', gap: 10, height: 26, fontSize: 13.5, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap'},
  eventLine: {flex: 1, height: 0, borderTopWidth: 2, borderTopStyle: 'solid', borderTopColor: 'var(--color-text-primary)'},

  // ---- panel ----
  panel: {boxSizing: 'border-box', paddingBlock: {default: 28, [NARROW]: 8}, paddingInline: {default: 24, [NARROW]: 32, [PHONE]: 16}, maxWidth: {default: 'none', [NARROW]: 1080}, marginInline: 'auto', paddingBlockEnd: 48, display: {default: 'block', [NARROW]: 'grid'}, gridTemplateColumns: {default: 'none', [NARROW]: '1fr 1fr', [PHONE]: '1fr'}, gap: 40},
  sub: {fontSize: 16, lineHeight: '22px'},
  big: {display: 'flex', alignItems: 'baseline', gap: 10, marginBlockStart: 10},
  bigNumber: {fontSize: 44, lineHeight: '50px', fontWeight: 650, letterSpacing: '-0.035em'},
  waffle: {display: 'block', width: '100%', marginBlockStart: 14, marginBlockEnd: 12},
  habits: {marginBlockStart: {default: 38, [NARROW]: 0}},
  habitsNote: {margin: 0, marginBlockStart: 2, marginBlockEnd: 10, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  habit: {
    display: 'block',
    width: 'calc(100% + 24px)',
    marginInline: -12,
    paddingBlock: 12,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  habitOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  habitName: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontWeight: 600},
  habitTick: {display: 'grid', color: 'var(--color-text-accent)'},
  bars: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 40px', alignItems: 'center', rowGap: 4, columnGap: 10, marginBlockStart: 8},
  barTrack: {height: 9, borderRadius: 5, backgroundColor: 'var(--fa-track)', overflow: 'hidden'},
  barFill: (width: string, color: string) => ({width, backgroundColor: color}),
  barFillBase: {display: 'block', height: '100%', borderRadius: 5, transitionProperty: 'width', transitionDuration: {default: '0.3s', [STILL]: '0s'}},
  right: {textAlign: 'end'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <rect x="6.5" y="6.5" width="4.4" height="4.4" rx="1.2" />
        <rect x="11.9" y="6.5" width="4.4" height="4.4" rx="1.2" opacity="0.75" />
        <rect x="17.3" y="6.5" width="4.4" height="4.4" rx="1.2" opacity="0.5" />
        <rect x="6.5" y="11.9" width="4.4" height="4.4" rx="1.2" />
        <rect x="11.9" y="11.9" width="4.4" height="4.4" rx="1.2" opacity="0.75" />
        <rect x="6.5" y="17.3" width="4.4" height="4.4" rx="1.2" />
      </g>
    </svg>
  );
}

interface CurveLine {
  id: string;
  name: string;
  color: string;
  values: number[];
  isStrong: boolean;
  onPick?: () => void;
}

const weekX = (week: number): number => ((week - 0.5) / WEEKS) * 100;
const pathOf = (values: number[], top: number): string => values.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${weekX(i + 1)} \${(100 - (value / top) * 100).toFixed(2)}\`).join('');

/** End labels keep at least a line's height apart. */
function spread(tops: number[], least: number): number[] {
  const order = tops.map((top, i) => ({top, i})).sort((a, b) => a.top - b.top);
  for (let i = 1; i < order.length; i += 1) order[i].top = Math.max(order[i].top, order[i - 1].top + least);
  // Share the push evenly, so the group stays level with its lines.
  const push = order.reduce((total, item) => total + item.top - tops[item.i], 0) / order.length;
  const out: number[] = [];
  for (const item of order) out[item.i] = item.top - push;
  return out;
}

interface CurvesProps {
  /** The chosen row's name, written on the week line. */
  started: string;
  lines: CurveLine[];
  cohort: number[];
  week: number;
}

function Curves({started, lines, cohort, week}: CurvesProps) {
  const highest = Math.max(...lines.flatMap(line => line.values), ...cohort);
  const top = Math.ceil((highest + 0.02) / 0.25) * 0.25;
  const ticks = Array.from({length: Math.round(top / 0.25)}, (_, i) => (i + 1) * 0.25);
  const tops = spread(
    lines.map(line => 100 - (line.values[WEEKS - 1] / top) * 100),
    10,
  );
  return (
    <>
      <div {...stylex.props(s.legend)}>
        {lines.map(line => (
          <span key={line.id} {...stylex.props(s.legendItem)}>
            <span {...stylex.props(s.swatch, s.ink(line.color))} />
            {line.name}
          </span>
        ))}
      </div>
      <div {...stylex.props(s.shared, s.chart)}>
        <div {...stylex.props(s.yAxis)}>
          {ticks.map(tick => (
            <span key={tick} {...stylex.props(s.yTickBase, s.yTick(\`\${100 - (tick / top) * 100}%\`))}>
              {percent(tick)}%
            </span>
          ))}
        </div>
        <div {...stylex.props(s.plot)}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={lines.map(line => \`\${line.name}: \${percent(line.values[0])}% after a week, \${percent(line.values[WEEKS - 1])}% after ten\`).join('. ')} {...stylex.props(s.plotSvg)}>
            {ticks.map(tick => (
              <path key={tick} d={\`M0 \${100 - (tick / top) * 100}H100\`} stroke="var(--color-border)" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={\`M\${weekX(week)} 0V100\`} stroke="var(--color-text-primary)" strokeWidth="1.5" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
            {lines.map(line => (
              <path key={line.id} d={pathOf(line.values, top)} fill="none" stroke={line.color} strokeWidth={line.isStrong ? 3.5 : 2} opacity={line.isStrong ? 1 : 0.35} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={pathOf(cohort, top)} fill="none" stroke="var(--color-background-body)" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path d={pathOf(cohort, top)} fill="none" stroke="var(--color-text-primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span {...stylex.props(s.flagBase, s.flag(\`\${weekX(week)}%\`))}>{started}</span>
          <span {...stylex.props(s.spotDotBase, s.spotDot(\`\${weekX(week)}%\`, \`\${100 - (cohort[week - 1] / top) * 100}%\`))} />
        </div>
        <div {...stylex.props(s.ends)}>
          {lines.map((line, i) => (
            <button key={line.id} type="button" disabled={!line.onPick} aria-pressed={line.onPick ? line.isStrong : undefined} onClick={line.onPick} {...stylex.props(s.end, !line.onPick && s.endStill, s.endAt(\`\${tops[i]}%\`, line.color))}>
              {line.name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** Warmer means more teams stayed. */
function heat(share: number): {fill: string; ink: string} {
  const amount = Math.min(100, Math.max(0, ((share - 0.06) / 0.74) * 100));
  return {fill: \`color-mix(in oklab, var(--fa-hot) \${amount.toFixed(0)}%, var(--fa-cold))\`, ink: amount > 66 ? 'var(--fa-on-hot)' : amount > 58 ? 'var(--fa-on-warm)' : 'var(--color-text-primary)'};
}

interface Spot {
  row: number;
  week: number;
}

function CohortTable({slice, spot, isPhone, onPick}: {slice: Slice; spot: Spot; isPhone: boolean; onPick: (spot: Spot) => void}) {
  const table = useRef<HTMLDivElement>(null);
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[event.key];
    if (!step) return;
    event.preventDefault();
    const row = Math.min(COHORTS.length - 1, Math.max(0, spot.row + step[0]));
    const week = Math.min(seenOf(row), Math.max(1, spot.week + step[1]));
    onPick({row, week});
    table.current?.querySelector<HTMLElement>(\`[data-cell="\${row}-\${week}"]\`)?.focus();
  };
  return (
    <div ref={table} role="grid" aria-label="Share of teams still using it, by the week they started" onKeyDown={walk}>
      <div role="row" {...stylex.props(s.shared)}>
        <span {...stylex.props(s.axisName, s.axisNameStart)}>{isPhone ? 'Weeks' : 'Weeks later'}</span>
        <div {...stylex.props(s.weeks)}>
          {Array.from({length: WEEKS}, (_, i) => (
            <span key={i} role="columnheader" {...stylex.props(s.weekHead, spot.week === i + 1 && s.weekHeadOn)}>
              {i + 1}
            </span>
          ))}
        </div>
        <span {...stylex.props(s.axisName, s.hidePhone)}>Started</span>
      </div>
      {COHORTS.map((cohort, row) => (
        <div key={cohort.start}>
          {row === slice.feature.event.row && (
            <div {...stylex.props(s.event)}>
              {slice.feature.event.name}
              <span {...stylex.props(s.eventLine)} />
            </div>
          )}
          <div role="row" {...stylex.props(s.shared, s.row)}>
            <span role="rowheader" {...stylex.props(s.rowName, spot.row === row && s.rowNameOn)}>
              {cohort.start}
            </span>
            <div {...stylex.props(s.weeks)}>
              {Array.from({length: seenOf(row)}, (_, i) => {
                const share = shareAt(slice, row, i + 1);
                const tone = heat(share);
                const isOn = spot.row === row && spot.week === i + 1;
                return (
                  <button key={i} type="button" role="gridcell" data-cell={\`\${row}-\${i + 1}\`} tabIndex={isOn ? 0 : -1} aria-selected={isOn} aria-label={\`Started \${cohort.start}, week \${i + 1}, \${percent(share)}%\`} onClick={() => onPick({row, week: i + 1})} {...stylex.props(s.cell, s.cellInk(tone.fill, tone.ink), isOn && s.cellOn)}>
                    {percent(share)}
                    {!isPhone && '%'}
                  </button>
                );
              })}
            </div>
            <span {...stylex.props(s.rowTeams)}>{teamsIn(slice, row)} teams</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** A hundred dots. Filled ones stayed. */
function Waffle({share}: {share: number}) {
  const filled = percent(share);
  return (
    <svg viewBox="0 0 320 80" role="img" aria-label={\`\${filled} of every 100 teams stayed\`} {...stylex.props(s.waffle)}>
      {Array.from({length: 100}, (_, i) => (
        <circle key={i} cx={8 + (Math.floor(i / 5) * 304) / 19} cy={8 + (i % 5) * 16} r="6" fill={i < filled ? 'var(--color-accent)' : 'var(--fa-track)'} />
      ))}
    </svg>
  );
}

// ============= PAGE =============

export default function FeatureAdoptionCohort() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [featureId, setFeatureId] = useState<FeatureId>('boards');
  const [who, setWho] = useState<Who>('all');
  const [habitId, setHabitId] = useState<string | null>(null);
  const [spot, setSpot] = useState<Spot>({row: 6, week: 4});

  const feature = FEATURES.find(item => item.id === featureId) ?? FEATURES[0];
  const habit = feature.habits.find(item => item.id === habitId) ?? null;
  const everyone: Slice = {feature, who, habit: null};
  const slice: Slice = {feature, who, habit: habit ? {id: habit.id, isDone: true} : null};

  // Compare at an age both sides of the change have reached.
  const age = Math.min(8, seenOf(feature.event.row));
  const before = percent(typicalAt(everyone, age, 0, feature.event.row));
  const after = percent(typicalAt(everyone, age, feature.event.row));
  const isUp = after > before;
  const whoName = who === 'all' ? 'teams' : \`\${SIZES.find(size => size.id === who)?.name.toLowerCase()} teams\`;

  const lines: CurveLine[] = habit
    ? [
        {id: 'did', name: 'Did it', color: 'var(--color-accent)', values: curveOf(slice), isStrong: true},
        {id: 'not', name: 'Did not', color: 'var(--color-text-secondary)', values: curveOf({feature, who, habit: {id: habit.id, isDone: false}}), isStrong: true},
      ]
    : SIZES.map(size => ({id: size.id, name: size.name, color: SIZE_INK[size.id], values: curveOf({feature, who: size.id, habit: null}), isStrong: who === 'all' || who === size.id, onPick: () => setWho(who === size.id ? 'all' : size.id)}));

  const seen = seenOf(spot.row);
  const cohort = Array.from({length: seen}, (_, i) => shareAt(slice, spot.row, i + 1));
  const share = cohort[Math.min(seen, spot.week) - 1];
  const teams = teamsIn(slice, spot.row);
  const usual = percent(typicalAt(slice, spot.week));
  const gap = percent(share) - usual;

  const panel = (
    <div {...stylex.props(s.panel)}>
      <section aria-live="polite">
        <Heading level={2} xstyle={s.sub}>
          Started {COHORTS[spot.row].start}, week {spot.week}
        </Heading>
        <div {...stylex.props(s.big)}>
          <span {...stylex.props(s.bigNumber)}>{percent(share)}%</span>
          <span {...stylex.props(s.soft)}>
            {Math.round(teams * share)} of {teams} teams
          </span>
        </div>
        <Waffle share={share} />
        <div>
          {gap === 0 ? (
            'The same as most groups at this age.'
          ) : (
            <>
              <span {...stylex.props(gap > 0 ? s.up : s.down)}>
                {Math.abs(gap)} {Math.abs(gap) === 1 ? 'point' : 'points'} {gap > 0 ? 'above' : 'below'}
              </span>{' '}
              the usual {usual}% at this age.
            </>
          )}
        </div>
      </section>
      <section {...stylex.props(s.habits)}>
        <Heading level={2} xstyle={s.sub}>
          What the ones who stay do first
        </Heading>
        <p {...stylex.props(s.habitsNote)}>In use after 10 weeks, for teams that did it in week one and teams that did not.</p>
        {feature.habits.map(item => {
          const isOn = item.id === habitId;
          const did = typicalAt({feature, who, habit: {id: item.id, isDone: true}}, WEEKS);
          const not = typicalAt({feature, who, habit: {id: item.id, isDone: false}}, WEEKS);
          return (
            <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setHabitId(isOn ? null : item.id)} {...stylex.props(s.habit, isOn && s.habitOn)}>
              <span {...stylex.props(s.habitName)}>
                {item.did}
                {isOn && (
                  <span {...stylex.props(s.habitTick)}>
                    <Icon icon={CheckIcon} size="sm" color="inherit" />
                  </span>
                )}
              </span>
              <span {...stylex.props(s.bars)}>
                <span {...stylex.props(s.barTrack)}>
                  <span {...stylex.props(s.barFillBase, s.barFill(\`\${did * 100}%\`, 'var(--color-accent)'))} />
                </span>
                <span {...stylex.props(s.right, s.strong)}>{percent(did)}%</span>
                <span {...stylex.props(s.barTrack)}>
                  <span {...stylex.props(s.barFillBase, s.barFill(\`\${not * 100}%\`, 'var(--color-text-secondary)'))} />
                </span>
                <span {...stylex.props(s.right, s.soft)}>{percent(not)}%</span>
              </span>
              <span {...stylex.props(s.small)}>{inWords(item.share)}</span>
            </button>
          );
        })}
      </section>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.pick)}>
                <Selector
                  label="Feature"
                  isLabelHidden
                  variant="ghost"
                  options={FEATURES.map(item => ({value: item.id, label: item.name}))}
                  value={featureId}
                  onChange={id => {
                    setFeatureId(FEATURES.find(item => item.id === id)?.id ?? 'boards');
                    setHabitId(null);
                  }}
                />
              </div>
              {habit && <Button label="Everyone again" variant="ghost" onClick={() => setHabitId(null)} />}
              <SegmentedControl label="Team size" layout={isPhone ? 'fill' : 'hug'} value={who} onChange={id => setWho(SIZES.find(size => size.id === id)?.id ?? 'all')} xstyle={s.who}>
                <SegmentedControlItem value="all" label={isPhone ? 'All' : 'All teams'} />
                <SegmentedControlItem value="small" label="Small" />
                <SegmentedControlItem value="middle" label="Midsize" />
                <SegmentedControlItem value="large" label="Large" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={372} hasDivider padding={0} label="Details" xstyle={s.side}>
              {panel}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label={feature.name}>
            <div {...stylex.props(s.body)}>
              <Heading level={1} xstyle={s.answer}>
                {after} in 100 {whoName} still use it after {age} weeks
              </Heading>
              <p {...stylex.props(s.answerNote)}>
                <span {...stylex.props(isUp ? s.up : s.down)}>
                  {isUp ? 'Up' : 'Down'} from {before}
                </span>{' '}
                before {feature.event.before}.
                {habit && \` Below, only teams that did this: \${habit.did.toLowerCase()}.\`}
              </p>
              <Curves started={COHORTS[spot.row].start} lines={lines} cohort={cohort} week={Math.min(seen, spot.week)} />
              <CohortTable slice={slice} spot={spot} isPhone={isPhone} onPick={setSpot} />
            </div>
            {isNarrow && panel}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};