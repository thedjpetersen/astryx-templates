var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Cloud Cost Analyzer — where the month will land, why, and how to change it.
 *
 * Frame: LayoutHeader (mark, title, range) | main column (forecast sentence
 * with a budget bar, daily stacked chart, breakdown ledger) | savings panel
 * (LayoutPanel end, 348px).
 *
 * Everything reads one table of line items (service x region x team x day).
 * Regrouping restacks the chart, picking a ledger row drills in, and unusual
 * days carry a callout with their cause. Savings levers act on the same line
 * items, so turning one on lowers the forecast days it touches, leaves a ghost
 * of the old forecast above them, and moves the budget sentence.
 *
 * Responsive contract:
 * - >=1140px: savings panel docked at the end edge.
 * - <1140px: savings become a section under the ledger.
 * - <=640px: callouts shrink to numbered pins (also in the 90-day view); ledger rows keep the name,
 *   spend, and change, and drop the share bar and forecast.
 *
 * Container policy: the chart and the ledger are two bordered panels; levers
 * and ledger entries are rows.
 *
 * Fixture policy: spend is generated at module scope from an integer hash for
 * Apr 24 to Jul 31, 2026, with Jul 22 as today. No clocks or randomness.
 */

import {useMemo, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {ChevronRightIcon} from 'lucide-react';

// ============= FIXTURES =============

type Dimension = 'service' | 'region' | 'team';
type Filters = Partial<Record<Dimension, string>>;

interface LineItem {
  service: string;
  region: string;
  team: string;
  perDay: number;
  /** Daily growth rate. */
  growth: number;
  /** Share of a weekday that a weekend day costs. */
  weekend: number;
}

const DIMENSIONS: {id: Dimension; label: string}[] = [
  {id: 'service', label: 'Service'},
  {id: 'region', label: 'Region'},
  {id: 'team', label: 'Team'},
];

const VALUES: Record<Dimension, string[]> = {
  service: ['Compute', 'Kubernetes', 'Database', 'Warehouse', 'AI inference', 'Storage', 'Network'],
  region: ['Virginia', 'Ireland', 'Oregon', 'Mumbai'],
  team: ['Platform', 'Checkout', 'Data', 'Search', 'Support'],
};

const line = (
  service: string,
  region: string,
  team: string,
  perDay: number,
  growth = 0.0012,
  weekend = 0.86,
): LineItem => ({service, region, team, perDay, growth, weekend});

const ITEMS: LineItem[] = [
  line('Compute', 'Virginia', 'Platform', 4300),
  line('Compute', 'Virginia', 'Search', 3000, 0.0018),
  line('Compute', 'Ireland', 'Checkout', 2500),
  line('Compute', 'Mumbai', 'Search', 1150, 0.003),
  line('Kubernetes', 'Virginia', 'Platform', 3250, 0.001, 0.94),
  line('Kubernetes', 'Ireland', 'Checkout', 1450, 0.001, 0.94),
  line('Kubernetes', 'Oregon', 'Data', 1100, 0.0005, 0.94),
  line('Database', 'Virginia', 'Checkout', 2850, 0.0008, 0.97),
  line('Database', 'Ireland', 'Checkout', 1650, 0.0008, 0.97),
  line('Database', 'Oregon', 'Platform', 900, 0, 0.98),
  line('Warehouse', 'Virginia', 'Data', 3300, 0.001, 0.55),
  line('Warehouse', 'Ireland', 'Data', 1250, 0.001, 0.55),
  line('AI inference', 'Virginia', 'Search', 1700, 0.0075, 0.8),
  line('AI inference', 'Ireland', 'Support', 760, 0.0085, 0.7),
  line('Storage', 'Virginia', 'Data', 1650, 0.0022, 1),
  line('Storage', 'Oregon', 'Platform', 940, 0.0012, 1),
  line('Storage', 'Ireland', 'Checkout', 580, 0.0012, 1),
  line('Network', 'Virginia', 'Platform', 1080, 0.001),
  line('Network', 'Ireland', 'Checkout', 840, 0.001),
  line('Network', 'Mumbai', 'Search', 480, 0.002),
];

const JULY = 68;
const TODAY = 89;
const LAST = 98;
const BUDGET = 1_220_000;

interface Anomaly {
  id: string;
  item: number;
  from: number;
  extra: number[];
  /** Repeats the last extra value until fixed. */
  isOngoing: boolean;
  title: string;
  short: string;
  cause: string;
  owner: string;
}

const itemIndex = (service: string, region: string) =>
  ITEMS.findIndex(item => item.service === service && item.region === region);

const ANOMALIES: Anomaly[] = [
  {
    id: 'scan',
    item: itemIndex('Warehouse', 'Virginia'),
    from: JULY + 7,
    extra: [9800, 12400, 6900],
    isOngoing: false,
    title: 'Full table scans in the warehouse',
    short: 'Table scans',
    cause:
      'A dashboard query lost its date filter on July 8 and read all of the events table every 10 minutes. The query was fixed on July 10.',
    owner: 'Data',
  },
  {
    id: 'route',
    item: itemIndex('Network', 'Ireland'),
    from: JULY + 16,
    extra: [3400, 3900, 4100],
    isOngoing: true,
    title: 'Ireland traffic takes the paid route',
    short: 'Paid route',
    cause:
      'A July 17 deploy sends storage traffic through the public gateway, which charges per GB. The private route is free.',
    owner: 'Checkout',
  },
];

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function extraOn(anomaly: Anomaly, day: number): number {
  const offset = day - anomaly.from;
  if (offset < 0) return 0;
  if (offset < anomaly.extra.length) return anomaly.extra[offset];
  return anomaly.isOngoing ? anomaly.extra[anomaly.extra.length - 1] : 0;
}

/** Day 0 is Friday, Apr 24. */
const isWeekend = (day: number) => day % 7 === 1 || day % 7 === 2;

/** Regular spend, before anomalies: SPEND[day][item]. */
const SPEND: number[][] = Array.from({length: LAST + 1}, (_, day) =>
  ITEMS.map((item, index) => {
    const noise = day > TODAY ? 1 : 0.95 + hash(day * 41 + index * 977) * 0.1;
    return item.perDay * (1 + item.growth) ** day * (isWeekend(day) ? item.weekend : 1) * noise;
  }),
);

const MONTHS = [
  {name: 'Apr', start: -23},
  {name: 'May', start: 7},
  {name: 'Jun', start: 38},
  {name: 'Jul', start: 68},
];

function dateOf(day: number): string {
  const month = MONTHS.filter(item => item.start <= day).at(-1)!;
  return \`\${month.name} \${day - month.start + 1}\`;
}
const WEEKDAYS = ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

// ============= SAVINGS =============

interface Lever {
  id: string;
  title: string;
  detail: string;
  /** Share of an item's daily spend this lever removes. */
  cut: (item: LineItem) => number;
  fixes?: string;
}

const LEVERS: Lever[] = [
  {
    id: 'route',
    title: 'Put Ireland traffic on the private route',
    detail: 'One line in the network config',
    cut: () => 0,
    fixes: 'route',
  },
  {
    id: 'idle',
    title: 'Turn off test clusters overnight',
    detail: '31 clusters idle from 20:00 to 07:00',
    cut: item => (item.service === 'Kubernetes' ? 0.17 : 0),
  },
  {
    id: 'databases',
    title: 'Resize 14 quiet databases',
    detail: 'All stay under 20% CPU',
    cut: item => (item.service === 'Database' ? 0.11 : 0),
  },
  {
    id: 'archive',
    title: 'Archive logs after 30 days',
    detail: '412 TB has not been read since May',
    cut: item => (item.service === 'Storage' ? 0.24 : 0),
  },
];
const COMMIT_DISCOUNT = 0.27;

interface Plan {
  levers: string[];
  /** Percent of compute under a one-year commitment. */
  coverage: number;
}

function amountOn(day: number, index: number, plan: Plan | null): number {
  const item = ITEMS[index];
  const isPlanned = plan != null && day > TODAY;
  let share = 1;
  if (isPlanned) {
    for (const lever of LEVERS) {
      if (plan.levers.includes(lever.id)) share -= lever.cut(item);
    }
    if (item.service === 'Compute') share -= (plan.coverage / 100) * COMMIT_DISCOUNT;
  }
  let amount = SPEND[day][index] * share;
  for (const anomaly of ANOMALIES) {
    if (anomaly.item !== index) continue;
    const isFixed =
      isPlanned &&
      LEVERS.some(lever => lever.fixes === anomaly.id && plan.levers.includes(lever.id));
    if (!isFixed) amount += extraOn(anomaly, day);
  }
  return amount;
}

function sum(from: number, to: number, indexes: number[], plan: Plan | null): number {
  let total = 0;
  for (let day = from; day <= to; day++) {
    for (const index of indexes) total += amountOn(day, index, plan);
  }
  return total;
}

const ALL = ITEMS.map((_, index) => index);
const FORECAST_DAYS = LAST - TODAY;

/** What a plan saves in a 30-day month, projected from the forecast days. */
function monthlySaving(plan: Plan): number {
  const saved = sum(TODAY + 1, LAST, ALL, null) - sum(TODAY + 1, LAST, ALL, plan);
  return (saved / FORECAST_DAYS) * 30;
}

// ============= FORMAT =============

function money(value: number): string {
  const abs = Math.abs(value);
  const text =
    abs >= 999_500
      ? \`$\${(abs / 1_000_000).toFixed(2)}M\`
      : abs >= 99_500
        ? \`$\${Math.round(abs / 1000)}K\`
        : abs >= 1000
          ? \`$\${(abs / 1000).toFixed(1)}K\`
          : \`$\${Math.round(abs)}\`;
  return value < 0 ? \`−\${text}\` : text;
}

const percent = (value: number) =>
  \`\${value > 0 ? '+' : value < 0 ? '−' : ''}\${Math.abs(value * 100).toFixed(value !== 0 && Math.abs(value) < 0.0995 ? 1 : 0)}%\`;

// ============= STYLES =============

const PALETTE = {
  '--cc-brand': 'light-dark(#1F55D6, #8FB2FF)',
  '--cc-brand-ink': 'light-dark(#FFFFFF, #07183F)',
  '--cc-1': 'light-dark(#2F62D9, #6E97F5)',
  '--cc-2': 'light-dark(#7FA6F2, #3F63B8)',
  '--cc-3': 'light-dark(#19A08F, #35B8A6)',
  '--cc-4': 'light-dark(#E79A26, #EDAF4B)',
  '--cc-5': 'light-dark(#C9508C, #E077AB)',
  '--cc-6': 'light-dark(#8C7AE0, #A698F0)',
  '--cc-7': 'light-dark(#8A9AAB, #7C8894)',
  '--cc-up': 'light-dark(#B5152E, #FF8C9A)',
  '--cc-down': 'light-dark(#0B6E3B, #7FD9A6)',
  '--cc-over': 'light-dark(#D3203B, #FF6B7D)',
  '--cc-save': 'light-dark(#1F9D5B, #55C389)',
  '--cc-quiet': 'light-dark(rgba(5, 54, 89, 0.08), rgba(242, 244, 246, 0.1))',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const HATCH =
  'repeating-linear-gradient(135deg, var(--color-background-card) 0 1.5px, transparent 1.5px 5px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1160,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
  },

  // ---- forecast ----
  lead: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  leadText: {
    fontSize: {default: 26, [PHONE]: 22},
    lineHeight: {default: '34px', [PHONE]: '28px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    textWrap: 'balance',
    fontVariantNumeric: 'tabular-nums',
  },
  over: {color: 'var(--cc-over)'},
  under: {color: 'var(--cc-down)'},
  budget: {position: 'relative', paddingBlockEnd: 26},
  budgetTrack: {
    position: 'relative',
    display: 'flex',
    height: 16,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'var(--cc-quiet)',
  },
  budgetPart: {
    height: '100%',
    flexShrink: 0,
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  spent: {backgroundColor: 'var(--cc-brand)'},
  expected: {backgroundColor: 'var(--cc-brand)', backgroundImage: HATCH, opacity: 0.7},
  budgetMark: {
    position: 'absolute',
    insetBlockStart: -4,
    width: 2,
    height: 24,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-primary)',
  },
  budgetLabel: {
    position: 'absolute',
    insetBlockEnd: 0,
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
  },

  // ---- panels ----
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },
  panelHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  panelTitle: {fontSize: 14, lineHeight: '20px', marginInlineEnd: 'auto'},
  crumbs: {marginInlineEnd: 'auto', minWidth: 0},

  // ---- chart ----
  chart: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr)',
    paddingInlineStart: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    paddingInlineEnd: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: 32,
    paddingBlockEnd: 'var(--spacing-3)',
  },
  plot: {
    position: 'relative',
    height: {default: 248, [PHONE]: 200},
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
    borderRadius: 2,
  },
  grid: {
    position: 'absolute',
    insetInline: 0,
    height: 1,
    backgroundColor: 'var(--color-border)',
  },
  yLabel: {
    position: 'absolute',
    insetInlineEnd: 'var(--spacing-2)',
    transform: 'translateY(50%)',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  bars: {position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end'},
  barsDaily: {gap: {default: 4, [PHONE]: 2}},
  barsDense: {gap: 1},
  bar: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column-reverse',
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: '100%',
  },
  segment: {
    width: '100%',
    flexShrink: 0,
    boxShadow: 'inset 0 1px 0 var(--color-background-card)',
    transitionProperty: 'height, opacity',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
  },
  segmentTop: {borderStartStartRadius: 3, borderStartEndRadius: 3},
  forecast: {backgroundImage: HATCH, opacity: 0.75},
  faded: {opacity: 0.18},
  ghost: {
    width: '100%',
    boxSizing: 'border-box',
    borderWidth: 1,
    borderBlockEndWidth: 0,
    borderStyle: 'dashed',
    borderColor: 'var(--cc-save)',
    backgroundColor: 'color-mix(in srgb, var(--cc-save) 12%, transparent)',
    borderStartStartRadius: 3,
    borderStartEndRadius: 3,
  },
  cursor: {
    position: 'absolute',
    insetBlock: 0,
    insetInline: -2,
    backgroundColor: 'var(--color-overlay-pressed)',
    borderRadius: 3,
  },
  pace: {
    position: 'absolute',
    insetInline: 0,
    borderBlockStartWidth: 1.5,
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: 'var(--color-text-primary)',
    pointerEvents: 'none',
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    fontSize: 12,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap'},
  legendLine: {
    width: 16,
    borderBlockStartWidth: 1.5,
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: 'var(--color-text-primary)',
  },
  legendForecast: {width: 12, height: 12, borderRadius: 3, backgroundColor: 'var(--cc-7)'},
  legendGhost: {width: 12, height: 12, borderRadius: 3, borderBlockEndWidth: 1},
  todayMark: {
    position: 'absolute',
    insetBlock: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border-emphasized)',
    pointerEvents: 'none',
  },
  xAxis: {
    position: 'relative',
    gridColumn: 2,
    height: 20,
    marginBlockStart: 6,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  xLabel: {position: 'absolute', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  tip: {
    position: 'absolute',
    insetBlockStart: 8,
    zIndex: 5,
    width: 212,
    padding: 'var(--spacing-3)',
    borderRadius: 10,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 12,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  tipRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  tipValue: {marginInlineStart: 'auto', color: 'var(--color-text-primary)'},
  swatch: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},

  // ---- anomaly callouts ----
  callout: {
    position: 'absolute',
    zIndex: 4,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 24,
    minWidth: 24,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 7,
    transform: 'translateX(-50%)',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--color-background-card)',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    '::before': {
      content: '""',
      position: 'absolute',
      insetBlockStart: '100%',
      insetInlineStart: 'calc(50% - 4px)',
      borderInlineStartWidth: 4,
      borderInlineEndWidth: 4,
      borderBlockStartWidth: 5,
      borderBlockEndWidth: 0,
      borderStyle: 'solid',
      borderColor: 'transparent',
      borderBlockStartColor: 'var(--color-text-primary)',
    },
    '::after': {content: '""', position: 'absolute', insetBlock: -9, insetInline: -6},
  },
  calloutSeen: {
    backgroundColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-primary)',
    '::before': {borderBlockStartColor: 'var(--color-border-emphasized)'},
  },
  calloutWide: {paddingInline: 8},
  calloutText: {fontWeight: 400},
  cause: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  causeTitle: {fontSize: 15, lineHeight: '20px'},
  causeText: {fontSize: 13, lineHeight: '20px', margin: 0, textWrap: 'pretty'},
  facts: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: 'var(--spacing-4)',
    margin: 0,
    fontSize: 13,
    lineHeight: '24px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  factValue: {margin: 0, textAlign: 'end', color: 'var(--color-text-primary)', fontWeight: 500},
  causeActions: {display: 'flex', gap: 'var(--spacing-2)'},

  // ---- ledger ----
  ledgerHead: {height: 36, fontSize: 12, cursor: 'default'},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '12px minmax(96px, 148px) minmax(0, 1fr) 84px 68px 84px 16px',
      [PHONE]: '12px minmax(0, 1fr) 72px 60px 16px',
    },
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    minHeight: {default: 44, [PHONE]: 48},
    paddingBlock: 0,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowLive: {
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowTotal: {fontWeight: 600, color: 'var(--color-text-primary)'},
  end: {textAlign: 'end'},
  wide: {display: {default: 'block', [PHONE]: 'none'}},
  share: {height: 8, borderRadius: 4, backgroundColor: 'var(--cc-quiet)', overflow: 'hidden'},
  shareFill: {
    height: '100%',
    borderRadius: 4,
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
  },
  up: {color: 'var(--cc-up)'},
  down: {color: 'var(--cc-down)'},

  // ---- savings ----
  savings: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  savingsTop: {paddingBlock: 'var(--spacing-5)', paddingInline: 'var(--spacing-5)'},
  savingsTitle: {fontSize: 16, lineHeight: '24px'},
  savingsTotal: {
    fontSize: 34,
    lineHeight: '40px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  savingsUnit: {
    fontSize: 16,
    letterSpacing: 0,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },
  savingsNote: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  lever: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-2)',
    alignItems: 'start',
    paddingBlock: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-5)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  leverTitle: {fontSize: 14, lineHeight: '20px', fontWeight: 500},
  leverDetail: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  leverSide: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 'var(--spacing-2)',
  },
  leverAmount: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  leverOn: {color: 'var(--cc-down)'},
  wideCell: {gridColumn: '1 / -1'},
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

const colorOf = (dimension: Dimension, value: string) => {
  // Regions and teams skip the pale blue, which only reads next to Compute.
  const slot = VALUES[dimension].indexOf(value);
  return \`var(--cc-\${dimension === 'service' || slot === 0 ? slot + 1 : slot + 2})\`;
};

function CostMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--cc-brand)" />
      <g fill="var(--cc-brand-ink)">
        <rect x="7" y="14" width="3.6" height="7" rx="1" opacity="0.6" />
        <rect x="12.2" y="10.5" width="3.6" height="10.5" rx="1" opacity="0.8" />
        <rect x="17.4" y="7" width="3.6" height="14" rx="1" />
      </g>
    </svg>
  );
}

// ============= SPEND CHART =============

interface ChartProps {
  groupBy: Dimension;
  indexes: number[];
  from: number;
  plan: Plan;
  /** Daily budget, only when the whole bill is in view. */
  pace: number | null;
  highlight: string | null;
  seen: string[];
  isPhone: boolean;
  onSeen: (id: string) => void;
  onFix: (leverId: string) => void;
}

function SpendChart(props: ChartProps) {
  const {groupBy, indexes, from, plan, pace, highlight, seen, isPhone} = props;
  const [cursor, setCursor] = useState<number | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const days = useMemo(() => {
    const names = VALUES[groupBy].filter(name =>
      indexes.some(index => ITEMS[index][groupBy] === name),
    );
    return Array.from({length: LAST - from + 1}, (_, offset) => {
      const day = from + offset;
      const parts = names.map(name => ({
        name,
        value: sum(
          day,
          day,
          indexes.filter(index => ITEMS[index][groupBy] === name),
          plan,
        ),
      }));
      const total = parts.reduce((acc, part) => acc + part.value, 0);
      return {day, parts, total, before: sum(day, day, indexes, null)};
    });
  }, [groupBy, indexes, from, plan]);

  const peak = Math.max(...days.map(item => item.before), pace ?? 0);
  const step = [500, 1000, 2000, 5000, 10000, 20000].find(size => peak / size <= 5) ?? 20000;
  const top = Math.ceil(peak / step) * step;
  const height = (value: number) => \`\${(value / top) * 100}%\`;
  const center = (day: number) => ((day - from + 0.5) / days.length) * 100;
  const isDense = days.length > 40;
  /** Full callouts need room; narrow or dense charts get numbered pins. */
  const isPin = isPhone || isDense;

  const ticks = days
    .filter(({day}) =>
      isDense
        ? MONTHS.some(month => month.start === day) || (!isPhone && dateOf(day).endsWith(' 15'))
        : (day - from) % (isPhone ? 10 : 5) === 0 || day === LAST,
    )
    .filter(
      ({day}, index, list) =>
        day === LAST || list[index + 1] == null || list[index + 1].day - day > 2,
    );

  const move = (event: KeyboardEvent) => {
    const change = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (change === 0) return;
    event.preventDefault();
    setCursor(current => Math.min(LAST, Math.max(from, (current ?? TODAY) + change)));
  };
  /** The tallest bar a callout would cover, so its label never sits on data. */
  const clearance = (day: number) => {
    const reach = isPin ? 1 : 2;
    return Math.max(
      ...days
        .slice(Math.max(0, day - from - reach), day - from + reach + 1)
        .map(item => item.before),
    );
  };
  const active = cursor == null ? undefined : days[cursor - from];
  const callouts = ANOMALIES.filter(item => indexes.includes(item.item));

  return (
    <>
      <div {...stylex.props(s.legend)}>
        {pace != null && (
          <span {...stylex.props(s.legendItem)}>
            <span {...stylex.props(s.legendLine)} />
            Budget, {money(pace)} a day
          </span>
        )}
        <span {...stylex.props(s.legendItem)}>
          <span {...stylex.props(s.legendForecast, s.forecast)} />
          Forecast
        </span>
        {days.some(item => item.before - item.total >= 1) && (
          <span {...stylex.props(s.legendItem)}>
            <span {...stylex.props(s.ghost, s.legendGhost)} />
            Planned savings
          </span>
        )}
      </div>
      <div {...stylex.props(s.chart)}>
        <div style={{position: 'relative'}} aria-hidden="true">
          {Array.from({length: top / step + 1}, (_, index) => (
            <span key={index} {...stylex.props(s.yLabel)} style={{bottom: height(index * step)}}>
              {index === 0 ? '$0' : \`$\${(index * step) / 1000}K\`}
            </span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label={\`Daily spend by \${groupBy}. Use the left and right arrow keys to read each day.\`}
          onKeyDown={move}
          onBlur={() => setCursor(null)}
          onPointerLeave={() => setCursor(null)}
          {...stylex.props(s.plot)}>
          {Array.from({length: top / step + 1}, (_, index) => (
            <span key={index} {...stylex.props(s.grid)} style={{bottom: height(index * step)}} />
          ))}
          <span
            {...stylex.props(s.todayMark)}
            style={{insetInlineStart: \`\${((TODAY - from + 1) / days.length) * 100}%\`}}
          />
          <div {...stylex.props(s.bars, isDense ? s.barsDense : s.barsDaily)}>
            {days.map(({day, parts, total, before}) => {
              const visible = parts.filter(part => part.value > 0);
              const saved = before - total;
              return (
                <div
                  key={day}
                  onPointerEnter={() => setCursor(day)}
                  onPointerDown={() => setCursor(day)}
                  {...stylex.props(s.bar)}>
                  {cursor === day && <span {...stylex.props(s.cursor)} />}
                  {visible.map((part, index) => (
                    <span
                      key={part.name}
                      {...stylex.props(
                        s.segment,
                        index === visible.length - 1 && saved < 1 && s.segmentTop,
                        day > TODAY && s.forecast,
                        highlight != null && highlight !== part.name && s.faded,
                      )}
                      style={{
                        height: height(part.value),
                        backgroundColor: colorOf(groupBy, part.name),
                      }}
                    />
                  ))}
                  {saved >= 1 && (
                    <span {...stylex.props(s.ghost)} style={{height: height(saved)}} />
                  )}
                </div>
              );
            })}
          </div>
          {pace != null && <span {...stylex.props(s.pace)} style={{bottom: height(pace)}} />}
          {callouts.map((anomaly, order) => {
            const peakOffset = anomaly.isOngoing
              ? 1
              : anomaly.extra.indexOf(Math.max(...anomaly.extra));
            const day = anomaly.from + peakOffset;
            const cost = anomaly.isOngoing
              ? Array.from({length: TODAY - anomaly.from + 1}, (_, i) =>
                  extraOn(anomaly, anomaly.from + i),
                ).reduce((a, b) => a + b, 0)
              : anomaly.extra.reduce((a, b) => a + b, 0);
            const lever = LEVERS.find(item => item.fixes === anomaly.id);
            const isPlanned = lever != null && plan.levers.includes(lever.id);
            return (
              <Popover
                key={anomaly.id}
                label={anomaly.title}
                width={320}
                placement="below"
                isOpen={openId === anomaly.id}
                onOpenChange={isOpen => {
                  setOpenId(isOpen ? anomaly.id : null);
                  setCursor(null);
                }}
                content={
                  <div {...stylex.props(s.cause)}>
                    <Heading level={3} xstyle={s.causeTitle}>
                      {anomaly.title}
                    </Heading>
                    <p {...stylex.props(s.causeText)}>{anomaly.cause}</p>
                    <dl {...stylex.props(s.facts)}>
                      <dt>Extra spend</dt>
                      <dd {...stylex.props(s.factValue)}>
                        {money(cost)}
                        {anomaly.isOngoing ? ' so far' : ''}
                      </dd>
                      <dt>When</dt>
                      <dd {...stylex.props(s.factValue)}>
                        {anomaly.isOngoing
                          ? \`Since \${dateOf(anomaly.from)}\`
                          : \`\${dateOf(anomaly.from)} to \${dateOf(anomaly.from + 2)}\`}
                      </dd>
                      <dt>Owner</dt>
                      <dd {...stylex.props(s.factValue)}>{anomaly.owner}</dd>
                    </dl>
                    <div {...stylex.props(s.causeActions)}>
                      {lever != null && (
                        <Button
                          label={isPlanned ? 'Fix is planned' : 'Plan the fix'}
                          size="sm"
                          variant="primary"
                          isDisabled={isPlanned}
                          onClick={() => {
                            props.onFix(lever.id);
                            setOpenId(null);
                          }}
                        />
                      )}
                      <Button
                        label={seen.includes(anomaly.id) ? 'Mark as new' : 'Mark as reviewed'}
                        size="sm"
                        onClick={() => {
                          props.onSeen(anomaly.id);
                          setOpenId(null);
                        }}
                      />
                    </div>
                  </div>
                }>
                {trigger => (
                  <button
                    type="button"
                    {...trigger}
                    aria-label={\`\${anomaly.title}, \${money(cost)} extra\`}
                    {...stylex.props(
                      s.callout,
                      !isPin && s.calloutWide,
                      seen.includes(anomaly.id) && s.calloutSeen,
                    )}
                    style={{
                      insetInlineStart: \`\${center(day)}%\`,
                      bottom: \`calc(\${height(clearance(day))} + 9px)\`,
                    }}>
                    {isPin ? (
                      order + 1
                    ) : (
                      <>
                        +{money(cost)}
                        <span {...stylex.props(s.calloutText)}>{anomaly.short}</span>
                      </>
                    )}
                  </button>
                )}
              </Popover>
            );
          })}
          {active != null && openId == null && (
            <div
              {...stylex.props(s.tip)}
              style={
                center(active.day) > 55
                  ? {insetInlineEnd: \`calc(\${100 - center(active.day)}% + 18px)\`}
                  : {insetInlineStart: \`calc(\${center(active.day)}% + 18px)\`}
              }>
              <div {...stylex.props(s.tipRow, s.strong)}>
                {WEEKDAYS[active.day % 7]}, {dateOf(active.day)}
                <span {...stylex.props(s.tipValue)}>{money(active.total)}</span>
              </div>
              {active.day > TODAY && (
                <div>
                  Forecast
                  {active.before - active.total >= 1 &&
                    \`, \${money(active.before - active.total)} saved\`}
                </div>
              )}
              {[...active.parts]
                .sort((a, b) => b.value - a.value)
                .map(part => (
                  <div key={part.name} {...stylex.props(s.tipRow)}>
                    <span
                      {...stylex.props(s.swatch)}
                      style={{backgroundColor: colorOf(groupBy, part.name)}}
                    />
                    {part.name}
                    <span {...stylex.props(s.tipValue)}>{money(part.value)}</span>
                  </div>
                ))}
            </div>
          )}
          <span role="status" {...stylex.props(s.srOnly)}>
            {active != null && \`\${dateOf(active.day)}, \${money(active.total)}\`}
          </span>
        </div>
        <div aria-hidden="true" {...stylex.props(s.xAxis)}>
          {ticks.map(({day}) => (
            <span
              key={day}
              {...stylex.props(s.xLabel)}
              style={{insetInlineStart: \`\${center(day)}%\`}}>
              {dateOf(day)}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

// ============= SAVINGS PANEL =============

function SavingsPanel({plan, onChange}: {plan: Plan; onChange: (plan: Plan) => void}) {
  const total = monthlySaving(plan);
  const count = plan.levers.length + (plan.coverage > 0 ? 1 : 0);
  const commit = monthlySaving({levers: [], coverage: plan.coverage});
  const most = monthlySaving({levers: LEVERS.map(item => item.id), coverage: 80});
  const toggle = (id: string) =>
    onChange({
      ...plan,
      levers: plan.levers.includes(id)
        ? plan.levers.filter(item => item !== id)
        : [...plan.levers, id],
    });
  return (
    <div {...stylex.props(s.savings)}>
      <div {...stylex.props(s.savingsTop)}>
        <Heading level={2} xstyle={s.savingsTitle}>
          Ways to save
        </Heading>
        <div role="status" {...stylex.props(s.savingsTotal)}>
          {money(total)}
          <span {...stylex.props(s.savingsUnit)}> a month</span>
        </div>
        <p {...stylex.props(s.savingsNote)}>
          {count === 0
            ? \`Turn on a change to see its effect. All of them save \${money(most)}.\`
            : \`From \${count} planned change\${count === 1 ? '' : 's'}, starting July 23.\`}
        </p>
      </div>
      {LEVERS.map(lever => {
        const isOn = plan.levers.includes(lever.id);
        return (
          <div key={lever.id} {...stylex.props(s.lever)}>
            <div>
              <div {...stylex.props(s.leverTitle)}>{lever.title}</div>
              <div {...stylex.props(s.leverDetail)}>{lever.detail}</div>
            </div>
            <div {...stylex.props(s.leverSide)}>
              <span {...stylex.props(s.leverAmount, isOn && s.leverOn)}>
                {money(monthlySaving({levers: [lever.id], coverage: 0}))}
              </span>
              <Switch
                label={lever.title}
                isLabelHidden
                size="sm"
                value={isOn}
                onChange={() => toggle(lever.id)}
              />
            </div>
          </div>
        );
      })}
      <div {...stylex.props(s.lever)}>
        <div>
          <div {...stylex.props(s.leverTitle)}>Commit to compute for a year</div>
          <div {...stylex.props(s.leverDetail)}>27% off the hours you commit to</div>
        </div>
        <span {...stylex.props(s.leverAmount, plan.coverage > 0 && s.leverOn)}>
          {money(commit)}
        </span>
        <div {...stylex.props(s.wideCell)}>
          <Slider
            label="Share of compute to commit"
            isLabelHidden
            width="100%"
            min={0}
            max={80}
            step={5}
            value={plan.coverage}
            valueDisplay="text"
            formatValue={value => \`\${value}%\`}
            onChange={(coverage: number) => onChange({...plan, coverage})}
          />
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function CloudCostAnalyzer() {
  const isDocked = useMediaQuery('(min-width: 1140px)', true);
  const isPhone = useMediaQuery('(max-width: 640px)');

  const [range, setRange] = useState('month');
  const [groupBy, setGroupBy] = useState<Dimension>('service');
  const [filters, setFilters] = useState<Filters>({});
  /** Drill order, so the breadcrumb reads in the order you went in. */
  const [trail, setTrail] = useState<Dimension[]>([]);
  const [plan, setPlan] = useState<Plan>({levers: ['route'], coverage: 0});
  const [seen, setSeen] = useState<string[]>([]);
  const [highlight, setHighlight] = useState<string | null>(null);

  const indexes = useMemo(
    () =>
      ALL.filter(index =>
        DIMENSIONS.every(({id}) => filters[id] == null || ITEMS[index][id] === filters[id]),
      ),
    [filters],
  );
  const isWhole = trail.length === 0;

  const spent = sum(JULY, TODAY, ALL, null);
  const forecast = spent + sum(TODAY + 1, LAST, ALL, plan);
  const gap = forecast - BUDGET;
  const scale = Math.max(forecast, BUDGET) * 1.04;

  const rows = useMemo(() => {
    const names = VALUES[groupBy].filter(name =>
      indexes.some(index => ITEMS[index][groupBy] === name),
    );
    return names
      .map(name => {
        const own = indexes.filter(index => ITEMS[index][groupBy] === name);
        const now = sum(JULY, TODAY, own, null);
        const prior = sum(38, 38 + TODAY - JULY, own, null);
        return {
          name,
          now,
          change: now / prior - 1,
          forecast: now + sum(TODAY + 1, LAST, own, plan),
          isDeep: own.length > 1,
        };
      })
      .sort((a, b) => b.now - a.now);
  }, [groupBy, indexes, plan]);
  const totals = {
    now: rows.reduce((acc, row) => acc + row.now, 0),
    forecast: rows.reduce((acc, row) => acc + row.forecast, 0),
    prior: rows.reduce((acc, row) => acc + row.now / (1 + row.change), 0),
  };
  const largest = Math.max(...rows.map(row => row.now));

  const drill = (name: string) => {
    const nextTrail = [...trail, groupBy];
    setFilters({...filters, [groupBy]: name});
    setTrail(nextTrail);
    setHighlight(null);
    const next = DIMENSIONS.find(({id}) => !nextTrail.includes(id));
    if (next != null) setGroupBy(next.id);
  };
  /** Keeps the first \`depth\` steps of the trail and returns to that level. */
  const backTo = (depth: number) => {
    const kept = trail.slice(0, depth);
    setGroupBy(trail[depth] ?? groupBy);
    setTrail(kept);
    setFilters(Object.fromEntries(kept.map(id => [id, filters[id]])) as Filters);
  };

  const savings = <SavingsPanel plan={plan} onChange={setPlan} />;
  const changeTone = (change: number) => (change > 0.02 ? s.up : change < -0.02 ? s.down : null);

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <CostMark />
              <Heading level={1} xstyle={s.title}>
                Cloud costs
              </Heading>
              <SegmentedControl label="Range" value={range} onChange={setRange}>
                <SegmentedControlItem value="month" label="July" />
                <SegmentedControlItem value="quarter" label="90 days" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              <section aria-label="Forecast" {...stylex.props(s.lead)}>
                <Heading level={2} xstyle={s.leadText}>
                  July is on track for {money(forecast)},{' '}
                  <span {...stylex.props(gap > 0 ? s.over : s.under)}>
                    {money(Math.abs(gap))} {gap > 0 ? 'over' : 'under'} budget
                  </span>
                </Heading>
                <div {...stylex.props(s.budget)}>
                  <div
                    role="img"
                    aria-label={\`\${money(spent)} spent, \${money(forecast - spent)} still expected, \${money(BUDGET)} budget\`}
                    {...stylex.props(s.budgetTrack)}>
                    <span
                      {...stylex.props(s.budgetPart, s.spent)}
                      style={{width: \`\${(spent / scale) * 100}%\`}}
                    />
                    <span
                      {...stylex.props(s.budgetPart, s.expected)}
                      style={{width: \`\${((forecast - spent) / scale) * 100}%\`}}
                    />
                  </div>
                  <span
                    {...stylex.props(s.budgetMark)}
                    style={{insetInlineStart: \`\${(BUDGET / scale) * 100}%\`}}
                  />
                  <span {...stylex.props(s.budgetLabel)} style={{insetInlineStart: 0}}>
                    <span {...stylex.props(s.strong)}>{money(spent)}</span> spent in 22 days
                  </span>
                  <span
                    {...stylex.props(s.budgetLabel)}
                    style={{insetInlineEnd: \`\${100 - (BUDGET / scale) * 100}%\`}}>
                    <span {...stylex.props(s.strong)}>{money(BUDGET)}</span> budget
                  </span>
                </div>
              </section>

              <section aria-label="Spend by day" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.panelHead)}>
                  {isWhole ? (
                    <Heading level={2} xstyle={s.panelTitle}>
                      Spend by day
                    </Heading>
                  ) : (
                    <div {...stylex.props(s.crumbs)}>
                      <Breadcrumbs label="Spend scope">
                        <BreadcrumbItem onClick={() => backTo(0)}>All spend</BreadcrumbItem>
                        {trail.map((id, index) => (
                          <BreadcrumbItem
                            key={id}
                            isCurrent={index === trail.length - 1}
                            onClick={
                              index === trail.length - 1 ? undefined : () => backTo(index + 1)
                            }>
                            {filters[id]}
                          </BreadcrumbItem>
                        ))}
                      </Breadcrumbs>
                    </div>
                  )}
                  <SegmentedControl
                    label="Group by"
                    size="sm"
                    value={groupBy}
                    onChange={value => setGroupBy(value as Dimension)}>
                    {DIMENSIONS.map(({id, label}) => (
                      <SegmentedControlItem
                        key={id}
                        value={id}
                        label={label}
                        isDisabled={filters[id] != null}
                      />
                    ))}
                  </SegmentedControl>
                </div>
                <SpendChart
                  groupBy={groupBy}
                  indexes={indexes}
                  from={range === 'month' ? JULY : 0}
                  plan={plan}
                  pace={isWhole ? BUDGET / 31 : null}
                  highlight={highlight}
                  seen={seen}
                  isPhone={isPhone}
                  onSeen={id =>
                    setSeen(current =>
                      current.includes(id) ? current.filter(item => item !== id) : [...current, id],
                    )
                  }
                  onFix={id =>
                    setPlan(current => ({
                      ...current,
                      levers: current.levers.includes(id)
                        ? current.levers
                        : [...current.levers, id],
                    }))
                  }
                />
              </section>

              <section
                aria-label="Breakdown"
                {...stylex.props(s.panel)}
                style={{overflow: 'hidden'}}>
                <div {...stylex.props(s.row, s.ledgerHead)} style={{borderBlockStartWidth: 0}}>
                  <span />
                  <span>{DIMENSIONS.find(({id}) => id === groupBy)?.label}</span>
                  <span {...stylex.props(s.wide)} />
                  <span {...stylex.props(s.end)}>So far</span>
                  <span {...stylex.props(s.end)}>vs June</span>
                  <span {...stylex.props(s.end, s.wide)}>Forecast</span>
                </div>
                {rows.map(row => {
                  const canDrill = row.isDeep && trail.length < 2;
                  const cells = (
                    <>
                      <span
                        {...stylex.props(s.swatch)}
                        style={{backgroundColor: colorOf(groupBy, row.name)}}
                      />
                      <span {...stylex.props(s.strong, s.ellipsis)}>{row.name}</span>
                      <span {...stylex.props(s.share, s.wide)}>
                        <span
                          {...stylex.props(s.shareFill)}
                          style={{
                            display: 'block',
                            width: \`\${(row.now / largest) * 100}%\`,
                            backgroundColor: colorOf(groupBy, row.name),
                          }}
                        />
                      </span>
                      <span {...stylex.props(s.end)} style={{color: 'var(--color-text-primary)'}}>
                        {money(row.now)}
                      </span>
                      <span {...stylex.props(s.end, changeTone(row.change))}>
                        {percent(row.change)}
                      </span>
                      <span {...stylex.props(s.end, s.wide)}>{money(row.forecast)}</span>
                      {canDrill && <Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
                    </>
                  );
                  const hover = {
                    onPointerEnter: () => setHighlight(row.name),
                    onPointerLeave: () => setHighlight(null),
                  };
                  return canDrill ? (
                    <button
                      key={row.name}
                      type="button"
                      aria-label={\`\${row.name}, \${money(row.now)} so far, \${percent(row.change)} against June. Show details.\`}
                      onClick={() => drill(row.name)}
                      onFocus={() => setHighlight(row.name)}
                      onBlur={() => setHighlight(null)}
                      {...hover}
                      {...stylex.props(s.row, s.rowLive)}>
                      {cells}
                    </button>
                  ) : (
                    <div key={row.name} {...hover} {...stylex.props(s.row)}>
                      {cells}
                    </div>
                  );
                })}
                <div {...stylex.props(s.row, s.rowTotal)}>
                  <span />
                  <span>Total</span>
                  <span {...stylex.props(s.wide)} />
                  <span {...stylex.props(s.end)}>{money(totals.now)}</span>
                  <span {...stylex.props(s.end)}>{percent(totals.now / totals.prior - 1)}</span>
                  <span {...stylex.props(s.end, s.wide)}>{money(totals.forecast)}</span>
                </div>
              </section>

              {!isDocked && (
                <section aria-label="Savings" {...stylex.props(s.panel)}>
                  {savings}
                </section>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={348}
              padding={0}
              role="complementary"
              label="Savings"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {savings}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};