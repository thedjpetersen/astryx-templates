var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Activation Funnel Analytics — how new users of a coding agent get from
 * sign-up to daily use, and where they stop.
 *
 * Frame: LayoutHeader (mark, title, period, segment, comparison) | scrolling
 * column, max 1280px: headline strip, then funnel + step inspector, then
 * weekly cohort heatmap + time-between-steps chart.
 *
 * One selected step ties the page together: picking it in the funnel, the
 * drop-off list, or the timing chart updates the inspector and highlights the
 * same step in the heatmap.
 *
 * Responsive contract:
 * - >=1080px: funnel and inspector side by side (minmax(0, 1fr) / 340px).
 * - <1080px: every section stacks in one column.
 * - <=640px: a funnel row becomes two lines (name and numbers, then the bar);
 *   rate and comparison columns drop, while connectors still show each loss;
 *   the heatmap scrolls sideways inside its panel, cohort column pinned.
 *
 * Container policy: four bordered panels on the page. Rows, bars, and cells
 * inside them, no nested cards.
 *
 * Fixture policy: fixed counts per period and segment. The two segments add
 * up to "All users", and the weekly cohorts add up to the 7 and 30 day
 * periods. Rates and drop-offs are always derived. No clocks or randomness.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {ArrowRightIcon, EyeIcon, EyeOffIcon, LightbulbIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Stage {
  id: string;
  label: string;
  short: string;
  /** Minutes since the previous step: 25th, 50th, and 75th percentile. */
  minutes: [number, number, number];
  /** What people who stopped before this step did last, as shares of 100. */
  exits: [string, number][];
  idea: string;
}

const HOUR = 60;
const DAY = 24 * HOUR;

const STAGES: Stage[] = [
  {id: 'signup', label: 'Signed up', short: 'Sign-up', minutes: [0, 0, 0], exits: [], idea: ''},
  {
    id: 'session',
    label: 'First session',
    short: 'Session',
    minutes: [2, 4, 11],
    exits: [
      ['Closed the welcome page', 62],
      ['Never opened the email', 38],
    ],
    idea: 'Open the first session automatically after sign-up.',
  },
  {
    id: 'turn',
    label: 'Second message',
    short: '2nd msg',
    minutes: [1, 2, 5],
    exits: [
      ['Left while waiting for a reply', 47],
      ['Got an answer and left', 35],
      ['Hit an error', 18],
    ],
    idea: 'Show progress in the first five seconds of a reply.',
  },
  {
    id: 'node',
    label: 'Node connected',
    short: 'Node',
    minutes: [9, 26, 95],
    exits: [
      ['Kept chatting without a machine', 55],
      ['Setup command failed', 31],
      ['Opened setup, did not run it', 14],
    ],
    idea: 'Offer a hosted machine when the setup command fails.',
  },
  {
    id: 'tool',
    label: 'First tool use',
    short: 'Tool',
    minutes: [20, 78, 6 * HOUR],
    exits: [
      ['Asked only general questions', 49],
      ['Declined the permission prompt', 33],
      ['Node went offline', 18],
    ],
    idea: 'Suggest three tasks from the connected repo right after setup.',
  },
  {
    id: 'edit',
    label: 'First edit',
    short: 'Edit',
    minutes: [40, 186, 11 * HOUR],
    exits: [
      ['Used it to read code only', 71],
      ['Rejected the proposed edit', 29],
    ],
    idea: 'Offer to apply the change at the end of a code explanation.',
  },
  {
    id: 'diff',
    label: 'First diff',
    short: 'Diff',
    minutes: [150, 9 * HOUR, 1.1 * DAY],
    exits: [
      ['Left edits uncommitted', 58],
      ['Tests failed', 27],
      ['Finished the change by hand', 15],
    ],
    idea: 'Prompt for a diff once tests pass on an edited branch.',
  },
  {
    id: 'day2',
    label: 'Day 2 return',
    short: 'Day 2',
    minutes: [20 * HOUR, 1.1 * DAY, 1.9 * DAY],
    exits: [
      ['Shipped one diff, never came back', 64],
      ['Diff was abandoned in review', 36],
    ],
    idea: 'Send a next-morning recap when review comments arrive.',
  },
  {
    id: 'power',
    label: 'Power user',
    short: 'Power',
    minutes: [4 * DAY, 6.4 * DAY, 10 * DAY],
    exits: [
      ['Uses it about once a week', 73],
      ['Stopped after the second day', 27],
    ],
    idea: 'Introduce automations after the third session.',
  },
];

type Period = '7d' | '30d' | '90d' | 'all';
type Segment = 'all' | 'engineers' | 'others';

const PERIODS: {value: Period; label: string}[] = [
  {value: '7d', label: '7d'},
  {value: '30d', label: '30d'},
  {value: '90d', label: '90d'},
  {value: 'all', label: 'All'},
];
const SEGMENT_LABEL: Record<Segment, string> = {
  all: 'All users',
  engineers: 'Engineers',
  others: 'Other roles',
};

const COUNTS: Record<Period, Record<'engineers' | 'others', number[]>> = {
  '7d': {
    engineers: [19, 18, 15, 14, 10, 8, 5, 2, 0],
    others: [9, 8, 6, 5, 3, 2, 1, 0, 0],
  },
  '30d': {
    engineers: [61, 57, 49, 46, 34, 29, 22, 13, 5],
    others: [31, 28, 22, 17, 13, 10, 8, 5, 1],
  },
  '90d': {
    engineers: [142, 133, 112, 104, 74, 64, 47, 30, 15],
    others: [72, 64, 52, 40, 30, 24, 19, 13, 5],
  },
  all: {
    engineers: [204, 192, 162, 151, 106, 91, 68, 45, 28],
    others: [108, 97, 79, 61, 45, 37, 29, 21, 9],
  },
};

function countsFor(period: Period, segment: Segment): number[] {
  const {engineers, others} = COUNTS[period];
  if (segment === 'engineers') return engineers;
  if (segment === 'others') return others;
  return engineers.map((n, i) => n + others[i]);
}

/** Oldest first. The last four add up to 30d, and the last one is 7d. */
const COHORTS: {week: string; counts: number[]}[] = [
  {week: 'May 4', counts: [26, 24, 20, 18, 12, 11, 8, 6, 3]},
  {week: 'May 11', counts: [29, 27, 23, 19, 14, 12, 9, 6, 4]},
  {week: 'May 18', counts: [24, 22, 19, 17, 12, 10, 8, 5, 3]},
  {week: 'May 25', counts: [27, 25, 21, 18, 13, 11, 8, 6, 4]},
  {week: 'Jun 1', counts: [22, 20, 17, 15, 12, 10, 8, 6, 3]},
  {week: 'Jun 8', counts: [20, 19, 16, 14, 11, 9, 8, 5, 2]},
  {week: 'Jun 15', counts: [22, 20, 17, 15, 11, 10, 8, 5, 1]},
  {week: 'Jun 22', counts: [28, 26, 21, 19, 13, 10, 6, 2, 0]},
];
const COHORTS_IN: Record<Period, number> = {'7d': 1, '30d': 4, '90d': 8, all: 8};
const PACE: Record<Segment, number> = {all: 1, engineers: 0.82, others: 1.55};

function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : (part / whole) * 100;
}

function shortTime(minutes: number): string {
  if (minutes < HOUR) return \`\${Math.max(1, Math.round(minutes))}m\`;
  if (minutes < DAY) {
    const hours = minutes / HOUR;
    return \`\${hours < 10 ? hours.toFixed(1).replace('.0', '') : Math.round(hours)}h\`;
  }
  return \`\${(minutes / DAY).toFixed(1).replace('.0', '')}d\`;
}

/** Splits a whole number by share so the parts always add back up. */
function allocate(total: number, shares: number[]): number[] {
  const exact = shares.map(share => (total * share) / 100);
  const parts = exact.map(Math.floor);
  const order = exact.map((n, i) => [n - parts[i], i]).sort((a, b) => b[0] - a[0]);
  let left = total - parts.reduce((a, b) => a + b, 0);
  for (const [, i] of order) {
    if (left <= 0) break;
    parts[i]++;
    left--;
  }
  return parts;
}

// ============= STYLES =============

/** Scheme-aware pairs, set on the page root and read through var() below. */
const PALETTE = {
  '--af-brand': 'light-dark(#2F62E8, #5C8DFF)',
  '--af-brand-ink': 'light-dark(#FFFFFF, #0C1A3D)',
  '--af-flow': 'light-dark(rgba(47, 98, 232, 0.13), rgba(92, 141, 255, 0.17))',
  '--af-heat': 'light-dark(#2459E0, #3566E0)',
  '--af-track': 'light-dark(rgba(5, 54, 89, 0.05), rgba(242, 244, 246, 0.06))',
  '--af-ghost': 'light-dark(rgba(5, 54, 89, 0.22), rgba(242, 244, 246, 0.26))',
  '--af-up': 'light-dark(#0B6B2B, #6FD58B)',
  '--af-down': 'light-dark(#B3122D, #FF8C9A)',
} as CSSProperties;

const COMPACT = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 1079px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto'},
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexBasis: {default: 'auto', [COMPACT]: '100%'},
  },
  period: {flexBasis: {default: 'auto', [COMPACT]: '100%'}},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1280,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 12,
    backgroundColor: 'var(--color-background-card)',
  },
  panelBody: {
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-4)',
  },
  panelHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 32,
    marginBlockEnd: 'var(--spacing-3)',
  },
  panelTitle: {fontSize: 15, lineHeight: '24px', fontWeight: 600, marginInlineEnd: 'auto'},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- headline strip ----
  headline: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(5, minmax(0, 1fr))',
      [COMPACT]: 'repeat(2, minmax(0, 1fr))',
    },
    rowGap: 'var(--spacing-4)',
  },
  metric: {
    minWidth: 0,
    paddingInlineStart: {default: 'var(--spacing-5)', [COMPACT]: 0},
    borderInlineStartWidth: {default: 1, ':first-child': 0, [COMPACT]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  metricFirst: {paddingInlineStart: 0, gridColumn: {default: 'auto', [COMPACT]: '1 / -1'}},
  metricLabel: {
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  metricValue: {
    fontSize: 28,
    lineHeight: '36px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  delta: {fontSize: 12, lineHeight: '18px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  up: {color: 'var(--af-up)'},
  down: {color: 'var(--af-down)'},
  flat: {color: 'var(--color-text-secondary)'},

  split: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 340px', [STACKED]: 'minmax(0, 1fr)'},
    alignItems: 'stretch',
    gap: 'var(--spacing-4)',
  },
  splitEven: {
    gridTemplateColumns: {
      default: 'minmax(0, 1.25fr) minmax(0, 1fr)',
      [STACKED]: 'minmax(0, 1fr)',
    },
  },

  // ---- funnel ----
  funnelGrid: {
    display: 'grid',
    gridTemplateColumns: {
      default: '28px 116px minmax(0, 1fr) 52px 60px 68px 76px',
      [COMPACT]: '32px minmax(0, 1fr) auto',
    },
    columnGap: {default: 'var(--spacing-3)', [COMPACT]: 'var(--spacing-2)'},
    alignItems: 'center',
  },
  funnelNoCompare: {
    gridTemplateColumns: {
      default: '28px 116px minmax(0, 1fr) 52px 60px 68px',
      [COMPACT]: '32px minmax(0, 1fr) auto',
    },
  },
  funnelHead: {
    display: {default: 'grid', [COMPACT]: 'none'},
    height: 24,
    marginBlockEnd: 'var(--spacing-1)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  cell: {
    textAlign: 'end',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    display: {default: 'block', [COMPACT]: 'none'},
  },
  cellUsers: {display: 'block', color: 'var(--color-text-primary)', fontWeight: 600},
  ofTotalInline: {
    display: {default: 'none', [COMPACT]: 'inline'},
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },
  row: {
    position: 'relative',
    marginInline: -8,
    paddingInline: 8,
    borderRadius: 8,
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  stageButton: {
    minWidth: 0,
    minHeight: {default: 32, [COMPACT]: 40},
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    textAlign: 'start',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  stageHidden: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  track: {
    position: 'relative',
    height: {default: 32, [COMPACT]: 24},
    minWidth: 0,
    gridColumn: {default: 'auto', [COMPACT]: '1 / -1'},
    gridRow: {default: 'auto', [COMPACT]: '2'},
  },
  bar: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    minWidth: 3,
    borderRadius: 4,
    backgroundColor: 'var(--af-brand)',
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  ghost: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    borderRadius: 4,
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--af-ghost) 0 1.5px, transparent 1.5px 6px)',
    backgroundColor: 'var(--af-track)',
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  marker: {
    position: 'absolute',
    insetBlock: -2,
    width: 2,
    marginInlineStart: -2,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 1.5px var(--color-background-card)',
  },
  hiddenNote: {
    position: 'absolute',
    insetBlock: 0,
    insetInline: 0,
    display: 'flex',
    alignItems: 'center',
    paddingInlineStart: 'var(--spacing-3)',
    borderRadius: 4,
    backgroundColor: 'var(--af-track)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  flow: {
    height: 24,
    pointerEvents: 'none',
    marginInline: -8,
    paddingInline: 8,
  },
  flowTrack: {
    position: 'relative',
    height: 24,
    gridColumn: {default: '3', [COMPACT]: '1 / -1'},
  },
  flowShape: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  flowLabel: {
    position: 'absolute',
    insetInlineEnd: 0,
    top: 4,
    fontSize: 11,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  flowWorst: {color: 'var(--af-down)', fontWeight: 600},
  legend: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  legendBar: {width: 16, height: 10, borderRadius: 2},

  // ---- inspector ----
  dropList: {display: 'flex', flexDirection: 'column', marginInline: -8},
  dropRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 40,
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  path: {display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0},
  pathText: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  arrow: {display: 'inline-flex', color: 'var(--color-text-secondary)', flexShrink: 0},
  rule: {
    height: 1,
    marginBlock: 'var(--spacing-4)',
    backgroundColor: 'var(--color-border)',
  },
  stepValue: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    marginBlock: 'var(--spacing-1)',
  },
  sub: {
    marginBlockStart: 'var(--spacing-4)',
    marginBlockEnd: 'var(--spacing-1)',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  meterRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 56px 36px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 28,
    paddingBlock: 4,
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  meter: {height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--af-track)'},
  meterFill: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--af-brand)'},
  end: {textAlign: 'end'},
  idea: {
    display: 'flex',
    gap: 'var(--spacing-2)',
    marginBlockStart: 'var(--spacing-4)',
    padding: 'var(--spacing-3)',
    borderRadius: 8,
    backgroundColor: 'var(--af-flow)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  ideaIcon: {display: 'inline-flex', paddingBlockStart: 2, color: 'var(--af-brand)', flexShrink: 0},

  // ---- cohort heatmap ----
  heatScroll: {overflowX: 'auto', marginInline: -4, paddingInline: 4},
  heat: {
    width: '100%',
    minWidth: 560,
    borderCollapse: 'separate',
    borderSpacing: 2,
    tableLayout: 'fixed',
    fontVariantNumeric: 'tabular-nums',
  },
  heatHead: {
    height: 28,
    padding: 0,
    fontSize: 12,
    fontWeight: 500,
    textAlign: 'center',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  heatHeadOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  heatWeek: {
    position: 'sticky',
    insetInlineStart: -4,
    zIndex: 1,
    width: 104,
    padding: 0,
    paddingInlineStart: 4,
    textAlign: 'start',
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-card)',
    whiteSpace: 'nowrap',
  },
  heatSize: {color: 'var(--color-text-secondary)', fontWeight: 400, marginInlineStart: 6},
  heatCell: {
    height: 32,
    padding: 0,
    borderRadius: 4,
    fontSize: 12,
    textAlign: 'center',
    color: 'var(--color-text-primary)',
    outlineWidth: {default: 0, ':hover': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
    outlineOffset: -1,
  },
  heatStrong: {color: 'var(--color-on-dark)', fontWeight: 600},
  heatZero: {color: 'var(--color-text-secondary)'},
  heatFoot: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    minHeight: 24,
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  ramp: {display: 'inline-flex', alignItems: 'center', gap: 6},
  rampBar: {
    width: 88,
    height: 8,
    borderRadius: 2,
    backgroundImage:
      'linear-gradient(to right, color-mix(in srgb, var(--af-heat) 6%, var(--color-background-card)), var(--af-heat))',
  },

  // ---- timing ----
  timeRow: {
    display: 'grid',
    gridTemplateColumns: '104px minmax(0, 1fr) 48px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: 'calc(100% + 16px)',
    height: 34,
    marginInline: -8,
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  timeAxisRow: {cursor: 'default', height: 28, backgroundColor: 'transparent'},
  timeTrack: {position: 'relative', height: '100%'},
  timeGrid: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-border)',
  },
  timeRange: {
    position: 'absolute',
    top: '50%',
    height: 10,
    marginBlockStart: -5,
    borderRadius: 5,
    backgroundColor: 'color-mix(in srgb, var(--af-brand) 32%, var(--color-background-card))',
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
  },
  timeMedian: {
    position: 'absolute',
    top: '50%',
    width: 4,
    height: 18,
    marginBlockStart: -9,
    marginInlineStart: -2,
    borderRadius: 2,
    backgroundColor: 'var(--af-brand)',
    boxShadow: '0 0 0 1.5px var(--color-background-card)',
  },
  timeTick: {
    position: 'absolute',
    top: 6,
    fontSize: 11,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    transform: 'translateX(-50%)',
  },
});

// ============= SMALL PIECES =============

/** Product mark: three narrowing bars with the last one landing. */
function FunnelMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--af-brand)" />
      <g fill="var(--af-brand-ink)">
        <rect x="6" y="7" width="16" height="3.6" rx="1.8" opacity="0.55" />
        <rect x="6" y="12.2" width="11" height="3.6" rx="1.8" opacity="0.78" />
        <rect x="6" y="17.4" width="6.5" height="3.6" rx="1.8" />
        <circle cx="19.5" cy="19.2" r="2.4" />
      </g>
    </svg>
  );
}

function PointsDelta({points, suffix}: {points: number; suffix?: string}) {
  const rounded = Math.round(points * 10) / 10;
  const tone = rounded > 0 ? s.up : rounded < 0 ? s.down : s.flat;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return (
    <span {...stylex.props(s.delta, tone)}>
      {sign}
      {Math.abs(rounded).toFixed(1)} pts{suffix != null && \` \${suffix}\`}
    </span>
  );
}

function StepPath({from, to}: {from: Stage; to: Stage}) {
  return (
    <span {...stylex.props(s.path)}>
      <span {...stylex.props(s.pathText)}>{from.label}</span>
      <span {...stylex.props(s.arrow)}>
        <ArrowRightIcon size={12} aria-label="to" />
      </span>
      <span {...stylex.props(s.pathText)}>{to.label}</span>
    </span>
  );
}

/** A visible step together with the visible step before it. */
interface Step {
  index: number;
  stage: Stage;
  users: number;
  previous: {index: number; stage: Stage; users: number} | null;
  lost: number;
  dropRate: number;
}

function buildSteps(counts: number[], hidden: string[]): Step[] {
  const steps: Step[] = [];
  STAGES.forEach((stage, index) => {
    if (hidden.includes(stage.id)) return;
    const last = steps[steps.length - 1];
    const previous =
      last == null ? null : {index: last.index, stage: last.stage, users: last.users};
    const users = counts[index];
    const lost = previous == null ? 0 : previous.users - users;
    steps.push({
      index,
      stage,
      users,
      previous,
      lost,
      dropRate: previous == null ? 0 : percent(lost, previous.users),
    });
  });
  return steps;
}

// ============= FUNNEL =============

function Funnel({
  steps,
  hidden,
  counts,
  compareCounts,
  selectedId,
  worstId,
  onSelect,
  onToggle,
}: {
  steps: Step[];
  hidden: string[];
  counts: number[];
  compareCounts: number[] | null;
  selectedId: string;
  worstId: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const total = counts[0];
  const columns = stylex.props(s.funnelGrid, compareCounts == null && s.funnelNoCompare);
  const byId = new Map(steps.map(step => [step.stage.id, step]));

  return (
    <div>
      <div className={\`\${columns.className} \${stylex.props(s.funnelHead).className}\`}>
        <span />
        <span>Step</span>
        <span />
        <span {...stylex.props(s.end)}>Users</span>
        <span {...stylex.props(s.end)}>Of total</span>
        <span {...stylex.props(s.end)}>Continued</span>
        {compareCounts != null && <span {...stylex.props(s.end)}>Versus</span>}
      </div>
      {STAGES.map((stage, index) => {
        const step = byId.get(stage.id);
        const isHidden = step == null;
        const share = percent(counts[index], total);
        // Connectors run straight past a hidden step, then narrow into the
        // next visible one, which also carries the loss label.
        const before = steps.filter(item => item.index <= index).at(-1);
        const after = steps.find(item => item.index > index);
        const next = after?.index === index + 1 ? after : undefined;
        const fromShare = percent(before?.users ?? 0, total);
        const nextShare = next == null ? fromShare : percent(next.users, total);
        const compareShare =
          compareCounts == null ? null : percent(compareCounts[index], compareCounts[0]);
        const isSelected = selectedId === stage.id && !isHidden;
        const isLast = index === STAGES.length - 1;
        return (
          <div key={stage.id}>
            <div
              onClick={() => index > 0 && !isHidden && onSelect(stage.id)}
              {...stylex.props(
                s.funnelGrid,
                compareCounts == null && s.funnelNoCompare,
                s.row,
                isSelected && s.rowOn,
              )}>
              {index === 0 ? (
                <span />
              ) : (
                <IconButton
                  size="sm"
                  variant="ghost"
                  label={isHidden ? \`Show \${stage.label}\` : \`Hide \${stage.label}\`}
                  icon={<Icon icon={isHidden ? EyeOffIcon : EyeIcon} size="xsm" color="secondary" />}
                  onClick={event => {
                    event.stopPropagation();
                    onToggle(stage.id);
                  }}
                />
              )}
              <button
                type="button"
                aria-pressed={isSelected}
                disabled={index === 0 || isHidden}
                {...stylex.props(s.stageButton, isHidden && s.stageHidden)}>
                {stage.label}
              </button>
              <div {...stylex.props(s.track)}>
                {isHidden ? (
                  <span {...stylex.props(s.hiddenNote)}>Hidden from the funnel</span>
                ) : (
                  <>
                    {compareShare != null && (
                      <span {...stylex.props(s.ghost)} style={{width: \`\${compareShare}%\`}} />
                    )}
                    <span {...stylex.props(s.bar)} style={{width: \`\${share}%\`}} />
                    {compareShare != null && index > 0 && (
                      <span
                        {...stylex.props(s.marker)}
                        style={{insetInlineStart: \`\${compareShare}%\`}}
                      />
                    )}
                  </>
                )}
              </div>
              <span {...stylex.props(s.cell, s.cellUsers)}>
                {counts[index]}
                <span {...stylex.props(s.ofTotalInline)}> ({Math.round(share)}%)</span>
              </span>
              <span {...stylex.props(s.cell)}>{Math.round(share)}%</span>
              <span {...stylex.props(s.cell)}>
                {step?.previous == null || step.previous.users === 0 ? '–' : \`\${Math.round(100 - step.dropRate)}%\`}
              </span>
              {compareShare != null && (
                <span {...stylex.props(s.cell)}>
                  {index === 0 || isHidden ? '–' : <PointsDelta points={share - compareShare} />}
                </span>
              )}
            </div>
            {!isLast && (
              <div
                aria-hidden="true"
                {...stylex.props(
                  s.funnelGrid,
                  compareCounts == null && s.funnelNoCompare,
                  s.flow,
                )}>
                <div {...stylex.props(s.flowTrack)}>
                  {after != null && (
                    <>
                      <svg
                        viewBox="0 0 100 20"
                        preserveAspectRatio="none"
                        {...stylex.props(s.flowShape)}>
                        <polygon
                          points={\`0,1 \${fromShare},1 \${nextShare},19 0,19\`}
                          fill="var(--af-flow)"
                        />
                      </svg>
                      {next?.previous != null && next.previous.users > 0 && (
                        <span
                          {...stylex.props(s.flowLabel, next.stage.id === worstId && s.flowWorst)}>
                          {next.lost} lost ({Math.round(next.dropRate)}%)
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ============= STEP INSPECTOR =============

function StepInspector({
  step,
  period,
  segment,
  hidden,
}: {
  step: Step;
  period: Period;
  segment: Segment;
  hidden: string[];
}) {
  const {stage, previous, users, lost, dropRate} = step;
  if (previous == null) return null;
  const segments: Segment[] = ['engineers', 'others'];
  const rates = segments.map(value => {
    const match = buildSteps(countsFor(period, value), hidden).find(
      candidate => candidate.stage.id === stage.id,
    );
    return match?.previous == null || match.previous.users === 0 ? null : 100 - match.dropRate;
  });
  const exits = allocate(
    lost,
    stage.exits.map(([, share]) => share),
  );
  const pace = PACE[segment];
  return (
    <div>
      <div {...stylex.props(s.note)}>
        <StepPath from={previous.stage} to={stage} />
      </div>
      <div {...stylex.props(s.stepValue)}>
        <span {...stylex.props(s.metricValue)}>
          {previous.users === 0 ? '–' : \`\${Math.round(100 - dropRate)}%\`}
        </span>
        <span {...stylex.props(s.note, s.num)}>
          {users} of {previous.users} continued
        </span>
      </div>
      <div {...stylex.props(s.note, s.num)}>
        Median {shortTime(stage.minutes[1] * pace)}, middle half {shortTime(stage.minutes[0] * pace)}{' '}
        to {shortTime(stage.minutes[2] * pace)}
      </div>

      <div {...stylex.props(s.sub)}>By role</div>
      {segments.map((value, i) => {
        const rate = rates[i];
        return (
          <div key={value} {...stylex.props(s.meterRow)}>
            <span>{SEGMENT_LABEL[value]}</span>
            <span {...stylex.props(s.meter)}>
              <span {...stylex.props(s.meterFill)} style={{width: \`\${rate ?? 0}%\`}} />
            </span>
            <span {...stylex.props(s.end)}>{rate == null ? '–' : \`\${Math.round(rate)}%\`}</span>
          </div>
        );
      })}

      {lost > 0 && (
        <>
          <div {...stylex.props(s.sub)}>Where the {lost} went</div>
          {stage.exits.map(([reason], i) => (
            <div key={reason} {...stylex.props(s.meterRow)}>
              <span>{reason}</span>
              <span {...stylex.props(s.meter)}>
                <span
                  {...stylex.props(s.meterFill)}
                  style={{width: \`\${percent(exits[i], lost)}%\`, backgroundColor: 'var(--af-down)'}}
                />
              </span>
              <span {...stylex.props(s.end)}>{exits[i]}</span>
            </div>
          ))}
          <div {...stylex.props(s.idea)}>
            <span {...stylex.props(s.ideaIcon)}>
              <LightbulbIcon size={16} aria-hidden="true" />
            </span>
            {stage.idea}
          </div>
        </>
      )}
    </div>
  );
}

// ============= COHORT HEATMAP =============

function CohortHeatmap({period, selectedId}: {period: Period; selectedId: string}) {
  const [unit, setUnit] = useState('percent');
  const [hover, setHover] = useState<{week: string; stage: number} | null>(null);
  const cohorts = COHORTS.slice(-COHORTS_IN[period]);
  const hovered = hover == null ? undefined : cohorts.find(c => c.week === hover.week);
  const columns = STAGES.map((stage, i) => ({stage, i})).slice(1);

  return (
    <section aria-label="Weekly cohorts" {...stylex.props(s.panel, s.panelBody)}>
      <div {...stylex.props(s.panelHead)}>
        <Heading level={2} xstyle={s.panelTitle}>
          Weekly cohorts
        </Heading>
        <SegmentedControl label="Heatmap unit" size="sm" value={unit} onChange={setUnit}>
          <SegmentedControlItem value="percent" label="Percent" />
          <SegmentedControlItem value="users" label="Users" />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.heatScroll)} onPointerLeave={() => setHover(null)}>
        <table {...stylex.props(s.heat)}>
          <thead>
            <tr>
              <th scope="col" {...stylex.props(s.heatWeek, s.heatHead)} style={{textAlign: 'start'}}>
                Signed up
              </th>
              {columns.map(({stage}) => (
                <th
                  key={stage.id}
                  scope="col"
                  {...stylex.props(s.heatHead, stage.id === selectedId && s.heatHeadOn)}>
                  {stage.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cohorts.map(cohort => (
              <tr key={cohort.week}>
                <th scope="row" {...stylex.props(s.heatWeek)}>
                  {cohort.week}
                  <span {...stylex.props(s.heatSize)}>{cohort.counts[0]}</span>
                </th>
                {columns.map(({stage, i}) => {
                  const share = percent(cohort.counts[i], cohort.counts[0]);
                  const isZero = cohort.counts[i] === 0;
                  return (
                    <td
                      key={stage.id}
                      onPointerEnter={() => setHover({week: cohort.week, stage: i})}
                      {...stylex.props(
                        s.heatCell,
                        share >= 85 && s.heatStrong,
                        isZero && s.heatZero,
                      )}
                      style={{
                        backgroundColor: isZero
                          ? 'var(--af-track)'
                          : \`color-mix(in srgb, var(--af-heat) \${Math.round(6 + share * 0.94)}%, var(--color-background-card))\`,
                      }}>
                      {isZero ? '–' : unit === 'users' ? cohort.counts[i] : \`\${Math.round(share)}%\`}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div {...stylex.props(s.heatFoot)}>
        <span>
          {hover != null && hovered != null
            ? \`\${hovered.week}: \${hovered.counts[hover.stage]} of \${hovered.counts[0]} reached \${STAGES[hover.stage].label.toLowerCase()}\`
            : 'Share of each week’s sign-ups that reached a step'}
        </span>
        <span aria-hidden="true" {...stylex.props(s.ramp)}>
          0%
          <span {...stylex.props(s.rampBar)} />
          100%
        </span>
      </div>
    </section>
  );
}

// ============= TIME BETWEEN STEPS =============

const TIME_TICKS: [string, number][] = [
  ['1m', 1],
  ['10m', 10],
  ['1h', HOUR],
  ['6h', 6 * HOUR],
  ['1d', DAY],
  ['7d', 7 * DAY],
];
const TIME_MAX = Math.log(18 * DAY);

/** Position on a log scale from under a minute to 18 days. */
function timeX(minutes: number): number {
  return Math.min(100, Math.max(0, 3 + (Math.log(Math.max(1, minutes)) / TIME_MAX) * 97));
}

function StepTiming({
  steps,
  segment,
  selectedId,
  onSelect,
}: {
  steps: Step[];
  segment: Segment;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const pace = PACE[segment];
  return (
    <section aria-label="Time between steps" {...stylex.props(s.panel, s.panelBody)}>
      <div {...stylex.props(s.panelHead)}>
        <Heading level={2} xstyle={s.panelTitle}>
          Time between steps
        </Heading>
        <span {...stylex.props(s.legend)}>
          <span
            {...stylex.props(s.legendBar)}
            style={{
              backgroundColor:
                'color-mix(in srgb, var(--af-brand) 32%, var(--color-background-card))',
            }}
          />
          Middle half
        </span>
        <span {...stylex.props(s.legend)}>
          <span
            {...stylex.props(s.legendBar)}
            style={{width: 4, height: 14, backgroundColor: 'var(--af-brand)'}}
          />
          Median
        </span>
      </div>
      {steps.slice(1).map(({stage}) => {
        const [low, median, high] = stage.minutes.map(n => n * pace);
        return (
          <button
            key={stage.id}
            type="button"
            aria-pressed={selectedId === stage.id}
            aria-label={\`\${stage.label}: median \${shortTime(median)}\`}
            onClick={() => onSelect(stage.id)}
            {...stylex.props(s.timeRow, selectedId === stage.id && s.rowOn)}>
            <span {...stylex.props(s.pathText)}>{stage.label}</span>
            <span {...stylex.props(s.timeTrack)}>
              {TIME_TICKS.map(([label, minutes]) => (
                <span
                  key={label}
                  {...stylex.props(s.timeGrid)}
                  style={{insetInlineStart: \`\${timeX(minutes)}%\`}}
                />
              ))}
              <span
                {...stylex.props(s.timeRange)}
                style={{
                  insetInlineStart: \`\${timeX(low)}%\`,
                  width: \`\${timeX(high) - timeX(low)}%\`,
                }}
              />
              <span
                {...stylex.props(s.timeMedian)}
                style={{insetInlineStart: \`\${timeX(median)}%\`}}
              />
            </span>
            <span {...stylex.props(s.end, s.strong)}>{shortTime(median)}</span>
          </button>
        );
      })}
      <div aria-hidden="true" {...stylex.props(s.timeRow, s.timeAxisRow)}>
        <span />
        <span {...stylex.props(s.timeTrack)}>
          {TIME_TICKS.map(([label, minutes]) => (
            <span
              key={label}
              {...stylex.props(s.timeTick)}
              style={{insetInlineStart: \`\${timeX(minutes)}%\`}}>
              {label}
            </span>
          ))}
        </span>
        <span />
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function ActivationFunnelAnalytics() {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [period, setPeriod] = useState<Period>('all');
  const [segment, setSegment] = useState<Segment>('all');
  const [compare, setCompare] = useState<Segment | 'none'>('engineers');
  const [hidden, setHidden] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState('tool');

  const comparison = compare === 'none' || compare === segment ? null : compare;
  const counts = useMemo(() => countsFor(period, segment), [period, segment]);
  const compareCounts = useMemo(
    () => (comparison == null ? null : countsFor(period, comparison)),
    [period, comparison],
  );
  const steps = useMemo(() => buildSteps(counts, hidden), [counts, hidden]);
  const worst = useMemo(
    () =>
      steps
        .slice(1)
        .filter(step => step.lost > 0)
        .sort((a, b) => b.lost - a.lost || b.dropRate - a.dropRate)
        .slice(0, 3),
    [steps],
  );
  const selected = steps.find(step => step.stage.id === selectedId) ?? worst[0] ?? steps[1];

  const toggle = (id: string) =>
    setHidden(current =>
      current.includes(id)
        ? current.filter(value => value !== id)
        : // Two visible steps are the least that still make a funnel.
          current.length >= STAGES.length - 2
          ? current
          : [...current, id],
    );

  const at = (id: string) => STAGES.findIndex(stage => stage.id === id);
  const metric = (id: string, base: string) => {
    const value = percent(counts[at(id)], counts[at(base)]);
    const other =
      compareCounts == null ? null : percent(compareCounts[at(id)], compareCounts[at(base)]);
    return {value, points: other == null ? null : value - other};
  };
  const metrics: {label: string; value: ReactNode; points: number | null}[] = [
    {label: 'Signed up', value: counts[0], points: null},
    ...(
      [
        ['Connected a node', 'node', 'signup'],
        ['Shipped a diff', 'diff', 'signup'],
        ['Returned after diff', 'day2', 'diff'],
        ['Became power users', 'power', 'signup'],
      ] as const
    ).map(([label, id, base]) => {
      const {value, points} = metric(id, base);
      return {label, value: \`\${Math.round(value)}%\`, points};
    }),
  ];

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <FunnelMark />
              <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}} xstyle={s.title}>
                Activation
              </Heading>
              <div {...stylex.props(s.controls)}>
                <Selector
                  label="Segment"
                  isLabelHidden
                  options={(['all', 'engineers', 'others'] as Segment[]).map(value => ({
                    value,
                    label: SEGMENT_LABEL[value],
                  }))}
                  value={segment}
                  onChange={value => setSegment(value as Segment)}
                />
                <Selector
                  label="Compare with"
                  isLabelHidden
                  options={[
                    {value: 'none', label: 'No comparison'},
                    ...(['all', 'engineers', 'others'] as Segment[])
                      .filter(value => value !== segment)
                      .map(value => ({value, label: \`vs \${SEGMENT_LABEL[value]}\`})),
                  ]}
                  value={comparison ?? 'none'}
                  onChange={value => setCompare(value as Segment | 'none')}
                />
                <div {...stylex.props(s.period)}>
                  <SegmentedControl
                    label="Period"
                    layout={isCompact ? 'fill' : 'hug'}
                    value={period}
                    onChange={value => setPeriod(value as Period)}>
                    {PERIODS.map(option => (
                      <SegmentedControlItem
                        key={option.value}
                        value={option.value}
                        label={option.label}
                      />
                    ))}
                  </SegmentedControl>
                </div>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              <section
                aria-label="Headline numbers"
                {...stylex.props(s.panel, s.panelBody, s.headline)}>
                {metrics.map((item, i) => (
                  <div key={item.label} {...stylex.props(s.metric, i === 0 && s.metricFirst)}>
                    <div {...stylex.props(s.metricLabel)}>{item.label}</div>
                    <div {...stylex.props(s.metricValue)}>{item.value}</div>
                    {item.points != null && comparison != null ? (
                      <PointsDelta
                        points={item.points}
                        suffix={isCompact ? undefined : \`vs \${SEGMENT_LABEL[comparison]}\`}
                      />
                    ) : (
                      <span {...stylex.props(s.delta, s.flat)}>
                        {i === 0
                          ? period === 'all'
                            ? 'Since launch'
                            : \`Last \${period.replace('d', ' days')}\`
                          : ' '}
                      </span>
                    )}
                  </div>
                ))}
              </section>

              <div {...stylex.props(s.split)}>
                <section aria-label="Funnel" {...stylex.props(s.panel, s.panelBody)}>
                  <div {...stylex.props(s.panelHead)}>
                    <Heading level={2} xstyle={s.panelTitle}>
                      Sign-up to power user
                    </Heading>
                    {hidden.length > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        label={\`Show \${hidden.length} hidden \${hidden.length === 1 ? 'step' : 'steps'}\`}
                        onClick={() => setHidden([])}
                      />
                    )}
                    <span {...stylex.props(s.legend)}>
                      <span
                        {...stylex.props(s.legendBar)}
                        style={{backgroundColor: 'var(--af-brand)'}}
                      />
                      {SEGMENT_LABEL[segment]}
                    </span>
                    {comparison != null && (
                      <span {...stylex.props(s.legend)}>
                        <span
                          {...stylex.props(s.legendBar)}
                          style={{
                            width: 2,
                            height: 14,
                            backgroundColor: 'var(--color-text-primary)',
                          }}
                        />
                        {SEGMENT_LABEL[comparison]}
                      </span>
                    )}
                  </div>
                  <Funnel
                    steps={steps}
                    hidden={hidden}
                    counts={counts}
                    compareCounts={compareCounts}
                    selectedId={selected.stage.id}
                    worstId={worst[0]?.stage.id ?? null}
                    onSelect={setSelectedId}
                    onToggle={toggle}
                  />
                </section>

                <section aria-label="Drop-offs" {...stylex.props(s.panel, s.panelBody)}>
                  <div {...stylex.props(s.panelHead)} style={{marginBlockEnd: 'var(--spacing-1)'}}>
                    <Heading level={2} xstyle={s.panelTitle}>
                      Biggest drop-offs
                    </Heading>
                    <span {...stylex.props(s.note)}>Users lost</span>
                  </div>
                  <div {...stylex.props(s.dropList)}>
                    {worst.map(step => (
                      <button
                        key={step.stage.id}
                        type="button"
                        aria-pressed={step.stage.id === selected.stage.id}
                        onClick={() => setSelectedId(step.stage.id)}
                        {...stylex.props(
                          s.dropRow,
                          step.stage.id === selected.stage.id && s.rowOn,
                        )}>
                        {step.previous != null && (
                          <StepPath from={step.previous.stage} to={step.stage} />
                        )}
                        <span {...stylex.props(s.strong)}>{step.lost}</span>
                      </button>
                    ))}
                  </div>
                  <div {...stylex.props(s.rule)} />
                  <StepInspector
                    step={selected}
                    period={period}
                    segment={segment}
                    hidden={hidden}
                  />
                </section>
              </div>

              <div {...stylex.props(s.split, s.splitEven)}>
                <CohortHeatmap period={period} selectedId={selected.stage.id} />
                <StepTiming
                  steps={steps}
                  segment={segment}
                  selectedId={selected.stage.id}
                  onSelect={setSelectedId}
                />
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};