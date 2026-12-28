var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Storefront Admin Home: how the day is going for a shop owner, and the orders
 * they still have to send.
 *
 * Frame: \`Layout\` with a 224px nav and one large sheet. The sheet has three
 * views: Home (today's numbers, orders to send, where visitors leave, stock),
 * Orders, and Products.
 *
 * All views share one set of orders and products. Moving an order along on Home
 * changes the count in the nav and the Orders view, and reordering stock shows
 * up in Products. The four numbers and the chart are added up from the same
 * hourly figures.
 *
 * Responsive contract:
 * - >=1100px: nav, then two columns under the chart.
 * - 760 to 1099px: nav, one column.
 * - <760px: nav becomes a bar at the bottom, sheet is edge to edge.
 *
 * Color: Carthill green for today and the next action. Last week is gray.
 *
 * Fixture policy: Fernway Goods at 4:00 PM on Tuesday, July 14, 2026. Hourly
 * figures are fixed. No clocks, randomness, or network images.
 */

import {useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, HouseIcon, PackageIcon, SearchIcon, TagIcon, type LucideIcon} from 'lucide-react';

// ============= FIXTURES =============

type View = 'home' | 'orders' | 'products';
type MetricId = 'sales' | 'orders' | 'visits' | 'rate';
type Stage = 'new' | 'packed' | 'labeled' | 'sent';
type Art = 'planter' | 'throw' | 'can' | 'candle' | 'mug';

/** Midnight to 4 PM today, one figure an hour. Sales are in cents. */
const TODAY = {
  sales: [0, 0, 0, 0, 0, 0, 9600, 14250, 26800, 39100, 41250, 54800, 70200, 56650, 42800, 29300],
  orders: [0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 4, 3, 2],
  visits: [12, 8, 5, 4, 6, 14, 31, 52, 78, 96, 118, 142, 168, 161, 139, 108],
};
/** All of last Tuesday. */
const LAST = {
  sales: [
    0, 0, 0, 0, 0, 4800, 8800, 12000, 21400, 30600, 35200, 44100, 49800, 52000, 40200, 21500, 26000,
    31000, 34400, 29000, 23800, 18000, 9600, 4000,
  ],
  orders: [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 3, 2, 2, 2, 3, 2, 2, 1, 1, 0],
  visits: [
    10, 7, 6, 4, 5, 12, 28, 47, 70, 88, 104, 126, 149, 151, 128, 101, 96, 104, 112, 98, 80, 61, 40, 22,
  ],
};
const NOW = TODAY.sales.length;

function runningTotal(values: number[]): number[] {
  let sum = 0;
  return [0, ...values.map(value => (sum += value))];
}
function ratio(orders: number[], visits: number[]): number[] {
  return orders.map((count, index) => (visits[index] > 0 ? count / visits[index] : 0));
}

interface Metric {
  id: MetricId;
  label: string;
  today: number[];
  last: number[];
  top: number;
  format: (value: number) => string;
}

function dollars(cents: number): string {
  return \`$\${(cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`;
}
function whole(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}
function percent(value: number): string {
  return \`\${(value * 100).toFixed(2)}%\`;
}

const todayOrders = runningTotal(TODAY.orders);
const todayVisits = runningTotal(TODAY.visits);
const lastOrders = runningTotal(LAST.orders);
const lastVisits = runningTotal(LAST.visits);

const METRICS: Metric[] = [
  {
    id: 'sales',
    label: 'Sales',
    today: runningTotal(TODAY.sales),
    last: runningTotal(LAST.sales),
    top: 500000,
    format: dollars,
  },
  {id: 'orders', label: 'Orders', today: todayOrders, last: lastOrders, top: 40, format: whole},
  {id: 'visits', label: 'Visits', today: todayVisits, last: lastVisits, top: 2000, format: whole},
  {
    id: 'rate',
    label: 'Visits that buy',
    today: ratio(todayOrders, todayVisits),
    last: ratio(lastOrders, lastVisits),
    top: 0.04,
    format: percent,
  },
];

const FUNNEL = [
  {label: 'Visited', count: 1142},
  {label: 'Looked at a product', count: 486},
  {label: 'Added to cart', count: 118},
  {label: 'Started checkout', count: 52},
  {label: 'Bought', count: 28},
];

interface Order {
  id: string;
  name: string;
  place: string;
  items: {art: Art; count: number}[];
  cents: number;
  due: string;
  isRush?: boolean;
  stage: Stage;
}

const ORDERS: Order[] = [
  {
    id: '4127',
    name: 'Halima Osei',
    place: 'Portland, OR',
    items: [{art: 'throw', count: 1}, {art: 'candle', count: 2}],
    cents: 18400,
    due: 'Send by 5 PM',
    isRush: true,
    stage: 'packed',
  },
  {
    id: '4129',
    name: 'Bram Keller',
    place: 'Austin, TX',
    items: [{art: 'planter', count: 3}],
    cents: 14400,
    due: 'Send by 5 PM',
    isRush: true,
    stage: 'new',
  },
  {
    id: '4131',
    name: 'Noor Haddad',
    place: 'Chicago, IL',
    items: [{art: 'can', count: 1}, {art: 'planter', count: 1}],
    cents: 11250,
    due: 'Send tomorrow',
    stage: 'new',
  },
  {
    id: '4132',
    name: 'Pia Lindgren',
    place: 'Duluth, MN',
    items: [{art: 'mug', count: 4}],
    cents: 8800,
    due: 'Send tomorrow',
    stage: 'new',
  },
  {
    id: '4134',
    name: 'Theo Marsh',
    place: 'Bend, OR',
    items: [{art: 'candle', count: 1}, {art: 'mug', count: 2}],
    cents: 7200,
    due: 'Send tomorrow',
    stage: 'new',
  },
  {
    id: '4119',
    name: 'Ada Whitcombe',
    place: 'Tacoma, WA',
    items: [{art: 'throw', count: 1}],
    cents: 12800,
    due: 'Sent 1:20 PM',
    stage: 'sent',
  },
  {
    id: '4116',
    name: 'Jonas Reyes',
    place: 'Boise, ID',
    items: [{art: 'can', count: 2}],
    cents: 12900,
    due: 'Sent 11:05 AM',
    stage: 'sent',
  },
];

const NEXT: Record<Stage, {label: string; stage: Stage}> = {
  new: {label: 'Pack it', stage: 'packed'},
  packed: {label: 'Print label', stage: 'labeled'},
  labeled: {label: 'Hand to carrier', stage: 'sent'},
  sent: {label: 'Sent', stage: 'sent'},
};
const STAGE_TEXT: Record<Stage, string> = {
  new: 'Not packed yet',
  packed: 'Packed, needs a label',
  labeled: 'Label on, ready to go',
  sent: 'On its way',
};
const STAGE_STEP: Record<Stage, number> = {new: 0, packed: 1, labeled: 2, sent: 3};

interface Product {
  art: Art;
  name: string;
  cents: number;
  sold: number;
  stock: number;
  /** Days the stock lasts at this week's pace. */
  days: number;
  reorder: number;
}

const PRODUCTS: Product[] = [
  {art: 'throw', name: 'Linen throw, oat', cents: 12800, sold: 6, stock: 41, days: 9, reorder: 24},
  {art: 'planter', name: 'Terracotta planter', cents: 4800, sold: 14, stock: 6, days: 1, reorder: 60},
  {art: 'can', name: 'Brass watering can', cents: 6450, sold: 8, stock: 11, days: 2, reorder: 40},
  {art: 'candle', name: 'Cedar candle', cents: 2800, sold: 17, stock: 134, days: 12, reorder: 100},
  {art: 'mug', name: 'Speckled mug', cents: 2200, sold: 12, stock: 88, days: 10, reorder: 72},
];

// ============= STYLES =============

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0B7A4B, #4FD394)',
  '--color-text-accent': 'light-dark(#0A6A42, #6ADDA6)',
  '--color-icon-accent': 'light-dark(#0A6A42, #6ADDA6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04261A)',
  '--color-accent-muted': 'light-dark(#DFF3E7, #14382A)',
  '--color-background-body': 'light-dark(#EDF1EC, #0D1210)',
  '--color-background-surface': 'light-dark(#FFFFFF, #171D1A)',
  '--color-text-primary': 'light-dark(#14211B, #EAF1ED)',
  '--color-text-secondary': 'light-dark(#51615A, #A6B5AD)',
  '--color-border': 'light-dark(#DFE7E1, #2A332E)',
  '--color-border-emphasized': 'light-dark(#BAC8BF, #47544D)',
  '--color-neutral': 'light-dark(rgba(16, 60, 40, 0.08), rgba(214, 240, 226, 0.12))',
  '--ch-last': 'light-dark(#94A39B, #708078)',
  '--ch-rush': 'light-dark(#A8420B, #FFAE7A)',
  '--ch-shadow': 'light-dark(rgba(18, 48, 32, 0.12), rgba(0, 0, 0, 0.4))',
} as CSSProperties;

const breathe = stylex.keyframes({
  '0%': {transform: 'scale(1)', opacity: 0.6},
  '100%': {transform: 'scale(2.6)', opacity: 0},
});

const s = stylex.create({
  root: {
    height: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  navPanel: {
    display: {default: 'block', [PHONE]: 'none'},
    backgroundColor: 'var(--color-background-body)',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    boxSizing: 'border-box',
    paddingInline: 14,
    paddingBlock: 20,
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingInline: 10,
    marginBlockEnd: 26,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    width: '100%',
    minHeight: 40,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 550,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  navItemOn: {
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': 'var(--color-background-surface)',
    },
    color: 'var(--color-text-primary)',
    boxShadow: '0 1px 3px var(--ch-shadow)',
  },
  navCount: {
    marginInlineStart: 'auto',
    minWidth: 22,
    paddingInline: 7,
    boxSizing: 'border-box',
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 13,
    lineHeight: '22px',
    fontWeight: 700,
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
  },
  payout: {
    marginBlockStart: 'auto',
    paddingInline: 10,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  payoutMoney: {
    display: 'block',
    fontSize: 20,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  bar: {
    display: {default: 'none', [PHONE]: 'grid'},
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    position: 'fixed',
    insetBlockEnd: 0,
    insetInline: 0,
    zIndex: 5,
    paddingBlock: '6px 14px',
    backgroundColor: 'var(--color-background-surface)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  barItem: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 50,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    fontWeight: 550,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
  },
  barItemOn: {color: 'var(--color-text-accent)', fontWeight: 700},
  barCount: {
    position: 'absolute',
    insetBlockStart: 2,
    insetInlineStart: 'calc(50% + 8px)',
    minWidth: 18,
    paddingInline: 5,
    boxSizing: 'border-box',
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 700,
  },

  content: {backgroundColor: 'var(--color-background-body)'},
  sheet: {
    boxSizing: 'border-box',
    minHeight: {default: 'calc(100dvh - 20px)', [PHONE]: '100dvh'},
    marginBlock: {default: 10, [PHONE]: 0},
    marginInlineEnd: {default: 10, [PHONE]: 0},
    paddingInline: {default: 40, [NARROW]: 28, [PHONE]: 18},
    paddingBlock: {default: '32px 48px', [PHONE]: '20px 100px'},
    borderRadius: {default: 22, [PHONE]: 0},
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: '0 1px 4px var(--ch-shadow)', [PHONE]: 'none'},
  },
  inner: {maxWidth: 1120, marginInline: 'auto'},

  // ---- the day ----
  head: {
    display: 'flex',
    alignItems: {default: 'flex-start', [PHONE]: 'stretch'},
    flexDirection: {default: 'row', [PHONE]: 'column'},
    justifyContent: 'space-between',
    gap: {default: 24, [PHONE]: 8},
  },
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [PHONE]: 27},
    lineHeight: {default: '42px', [PHONE]: '34px'},
    fontWeight: 720,
    letterSpacing: '-0.03em',
    textWrap: 'balance',
  },
  live: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    paddingBlockStart: {default: 11, [PHONE]: 0},
    whiteSpace: 'nowrap',
  },
  dot: {
    position: 'relative',
    width: 9,
    height: 9,
    borderRadius: '50%',
    backgroundColor: 'var(--color-accent)',
  },
  dotRing: {
    position: 'absolute',
    inset: 0,
    borderRadius: '50%',
    backgroundColor: 'var(--color-accent)',
    animationName: {default: breathe, [REDUCED]: 'none'},
    animationDuration: '2s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-out',
  },
  metrics: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    gap: 6,
    marginBlockStart: 22,
    marginInline: -14,
  },
  metric: {
    position: 'relative',
    paddingInline: 14,
    paddingBlock: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  metricOn: {
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
  },
  metricLabel: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  metricValue: {
    display: 'block',
    marginBlock: 2,
    fontSize: {default: 26, [PHONE]: 23},
    lineHeight: '32px',
    fontWeight: 720,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
  },
  up: {color: 'var(--color-text-accent)', fontWeight: 600},

  chart: {
    position: 'relative',
    height: {default: 232, [PHONE]: 190},
    marginBlockStart: 36,
    touchAction: 'pan-y',
    cursor: 'crosshair',
    borderRadius: 8,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 6,
  },
  plot: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  gridLabel: {
    position: 'absolute',
    insetInlineStart: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  at: (x: number, y: number) => ({insetInlineStart: \`\${x}%\`, insetBlockStart: \`\${y}%\`}),
  top: (y: number) => ({insetBlockStart: \`calc(\${y}% - 20px)\`}),
  head2: {
    position: 'absolute',
    width: 13,
    height: 13,
    marginBlockStart: -6.5,
    marginInlineStart: -6.5,
    boxSizing: 'border-box',
    borderRadius: '50%',
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-surface)',
    backgroundColor: 'var(--color-accent)',
    boxShadow: '0 0 0 1.5px var(--color-accent)',
    pointerEvents: 'none',
  },
  head2Last: {backgroundColor: 'var(--ch-last)', boxShadow: '0 0 0 1.5px var(--ch-last)'},
  wire: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
    pointerEvents: 'none',
  },
  tip: {
    position: 'absolute',
    insetBlockStart: -8,
    zIndex: 2,
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: 12,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
    fontSize: 14,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  tipSide: (x: number) => ({
    insetInlineStart: \`\${x}%\`,
    transform: x > 55 ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)',
  }),
  tipStrong: {display: 'block', fontWeight: 700},
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  legend: {display: 'flex', gap: 18, marginBlockStart: 10, fontSize: 14, lineHeight: '20px'},
  legendItem: {display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-secondary)'},

  // ---- below ----
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.45fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    columnGap: 56,
    rowGap: 36,
    marginBlockStart: 36,
  },
  stack: {display: 'flex', flexDirection: 'column', gap: 36, minWidth: 0},
  sectionHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    marginBlockEnd: 8,
  },
  h2: {margin: 0, fontSize: 19, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.015em'},
  quiet: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},

  order: {
    display: 'grid',
    gridTemplateColumns: {
      default: '76px minmax(0, 1fr) 148px 134px',
      [PHONE]: '76px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: 14,
    minHeight: 72,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  orderFull: {
    gridTemplateColumns: {
      default: '76px minmax(0, 1fr) minmax(0, 1fr) 96px 170px 134px',
      [NARROW]: '76px minmax(0, 1fr) 96px 170px 134px',
      [PHONE]: '76px minmax(0, 1fr) auto',
    },
  },
  orderFirst: {borderBlockStartWidth: 0},
  art: {display: 'block', borderRadius: 13, flexShrink: 0},
  artStack: {display: 'flex'},
  artBehind: {marginInlineStart: -22, boxShadow: '0 0 0 3px var(--color-background-surface)'},
  strong: {
    display: 'block',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 650,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  sub: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  rush: {color: 'var(--ch-rush)', fontWeight: 600},
  progress: {display: {default: 'block', [PHONE]: 'none'}},
  pips: {display: 'flex', gap: 4, marginBlockEnd: 6},
  pip: {width: 28, height: 5, borderRadius: 3, backgroundColor: 'var(--color-neutral)'},
  pipOn: {backgroundColor: 'var(--color-accent)'},
  action: {justifySelf: 'end'},
  sentMark: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    justifySelf: 'end',
    fontSize: 15,
    fontWeight: 600,
    color: 'var(--color-text-accent)',
  },
  done: {
    paddingBlock: 26,
    borderRadius: 18,
    backgroundColor: 'var(--color-accent-muted)',
    textAlign: 'center',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
  },

  step: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    paddingBlock: 6,
    fontSize: 15,
    lineHeight: '22px',
  },
  stepCount: {fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  stepTrack: {
    gridColumn: '1 / -1',
    height: 10,
    marginBlockStart: 4,
    borderRadius: 5,
    backgroundColor: 'var(--color-neutral)',
    overflow: 'hidden',
  },
  stepFill: (share: number) => ({
    width: \`max(\${share}%, 5px)\`,
    height: '100%',
    borderRadius: 5,
    backgroundColor: 'var(--color-accent)',
  }),
  note: {margin: 0, marginBlockStart: 10, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},

  stock: {
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    minHeight: 66,
  },

  tools: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBlock: '20px 12px',
  },
  search: {width: {default: 280, [PHONE]: '100%'}},
  product: {
    display: 'grid',
    gridTemplateColumns: {
      default: '48px minmax(0, 1fr) 90px 120px 120px 134px',
      [NARROW]: '48px minmax(0, 1fr) 100px 134px',
      [PHONE]: '48px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: 16,
    minHeight: 76,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 15,
    fontVariantNumeric: 'tabular-nums',
  },
  wide: {display: {default: 'block', [NARROW]: 'none'}},
  notPhone: {display: {default: 'block', [PHONE]: 'none'}},
  end: {textAlign: 'end'},
});

// ============= PIECES =============

function ProductArt({art, size}: {art: Art; size: number}) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} {...stylex.props(s.art)} aria-hidden="true">
      {art === 'planter' && (
        <>
          <rect width="48" height="48" fill="#DCE9D2" />
          <path d="M24 26C14 24 11 16 12 9c8 1 12 8 12 17ZM24 26c9-1 13-7 13-14-8 0-13 6-13 14Z" fill="#4F8A5B" />
          <path d="M24 27V14" stroke="#356542" strokeWidth="1.8" />
          <path d="M13 26h22v5H13Z" fill="#B85C38" />
          <path d="M15 31h18l-2.5 10h-13Z" fill="#CF7449" />
        </>
      )}
      {art === 'throw' && (
        <>
          <rect width="48" height="48" fill="#E9DDCB" />
          <path d="M9 14c10-4 20-4 30 0v17c-10-4-20-4-30 0Z" fill="#FBF6EC" />
          <path d="M9 31c10-4 20-4 30 0v6c-10-4-20-4-30 0Z" fill="#D8C4A3" />
          <path d="M11 37v5M16 36v5M21 35v5M27 35v5M32 36v5M37 37v5" stroke="#B99E74" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M9 20c10-4 20-4 30 0M9 25c10-4 20-4 30 0" stroke="#E2D3BA" strokeWidth="1.6" fill="none" />
        </>
      )}
      {art === 'can' && (
        <>
          <rect width="48" height="48" fill="#D5E4EA" />
          <path d="M17 21c0-10 14-11 17-3" stroke="#A97B2A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M15 22h19l2 17H13Z" fill="#D9A441" />
          <path d="M14.5 30 5 17l3-2 8 9Z" fill="#C08C31" />
          <path d="M3 17.5 9 13" stroke="#A97B2A" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M15 22h19l.6 5H14.5Z" fill="#E8BC63" />
        </>
      )}
      {art === 'candle' && (
        <>
          <rect width="48" height="48" fill="#F3D9C4" />
          <path d="M24 7c4 5 4 9 0 11-4-2-4-6 0-11Z" fill="#F29A3A" />
          <path d="M24 18v5" stroke="#4B3527" strokeWidth="1.8" />
          <rect x="13" y="22" width="22" height="19" rx="4" fill="#7C4A34" />
          <rect x="17" y="28" width="14" height="8" rx="1.5" fill="#F8EEDF" />
        </>
      )}
      {art === 'mug' && (
        <>
          <rect width="48" height="48" fill="#DAD7EA" />
          <path d="M33 21h4c5 0 5 11-1 11h-4" stroke="#EFE8DA" strokeWidth="3.5" fill="none" />
          <path d="M12 16h22v17c0 4-3 6-6 6H18c-3 0-6-2-6-6Z" fill="#FBF6EC" />
          <path d="M12 16h22v6c-7 3-15 3-22 0Z" fill="#6E8BA8" />
          <circle cx="18" cy="29" r="1" fill="#6E5B49" />
          <circle cx="25" cy="33" r="1" fill="#6E5B49" />
          <circle cx="29" cy="27" r="1" fill="#6E5B49" />
        </>
      )}
    </svg>
  );
}

function hourName(hour: number): string {
  if (hour === 0 || hour === 24) return 'Midnight';
  if (hour === 12) return 'Noon';
  return \`\${hour % 12} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function line(values: number[], top: number): string {
  return values
    .map((value, hour) => \`\${hour === 0 ? 'M' : 'L'}\${(hour / 24) * 1000} \${100 - (value / top) * 100}\`)
    .join('');
}

function DayChart({metric}: {metric: Metric}) {
  const [picked, setPicked] = useState<number | null>(null);
  const hour = picked ?? NOW;
  const {today, last, top, format} = metric;
  const hasToday = hour <= NOW;
  const x = (hour / 24) * 100;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setPicked(Math.max(0, Math.min(24, Math.round(((event.clientX - box.left) / box.width) * 24))));
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') setPicked(Math.max(0, hour - 1));
    if (event.key === 'ArrowRight') setPicked(Math.min(24, hour + 1));
    if (event.key === 'Escape') setPicked(null);
  };

  const path = line(today, top);
  return (
    <>
      <div
        role="slider"
        tabIndex={0}
        aria-label={\`\${metric.label} by hour\`}
        aria-valuemin={0}
        aria-valuemax={24}
        aria-valuenow={hour}
        aria-valuetext={\`\${hourName(hour)}, \${format(hasToday ? today[hour] : last[hour])}\`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setPicked(null)}
        onKeyDown={key}
        onBlur={() => setPicked(null)}
        {...stylex.props(s.chart)}>
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" {...stylex.props(s.plot)} aria-hidden="true">
          <defs>
            <linearGradient id="ch-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.26" />
              <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0, 50, 100].map(y => (
            <path
              key={y}
              d={\`M0 \${y}H1000\`}
              stroke="var(--color-border)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={line(last, top)}
            fill="none"
            stroke="var(--ch-last)"
            strokeWidth="2"
            strokeDasharray="2 6"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path d={\`\${path}V100H0Z\`} fill="url(#ch-fill)" />
          <path
            d={path}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span {...stylex.props(s.gridLabel, s.top(0))}>{format(top).replace('.00', '')}</span>
        <span {...stylex.props(s.gridLabel, s.top(50))}>{format(top / 2).replace('.00', '')}</span>
        {picked !== null && <span {...stylex.props(s.wire, s.at(x, 0))} />}
        {picked !== null && (
          <span {...stylex.props(s.head2, s.head2Last, s.at(x, 100 - (last[hour] / top) * 100))} />
        )}
        {hasToday && <span {...stylex.props(s.head2, s.at(x, 100 - (today[hour] / top) * 100))} />}
        {picked !== null && (
          <div {...stylex.props(s.tip, s.tipSide(x))}>
            <span {...stylex.props(s.quiet)}>By {hourName(hour).toLowerCase().replace('am', 'AM').replace('pm', 'PM')}</span>
            {hasToday && <span {...stylex.props(s.tipStrong)}>{format(today[hour])} today</span>}
            <span>{format(last[hour])} last Tuesday</span>
          </div>
        )}
      </div>
      <div {...stylex.props(s.axis)}>
        {['12 AM', '6 AM', 'Noon', '6 PM', '12 AM '].map(label => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div {...stylex.props(s.legend)}>
        <span {...stylex.props(s.legendItem)}>
          <svg width="22" height="4" aria-hidden="true">
            <path d="M2 2h18" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" />
          </svg>
          Today so far
        </span>
        <span {...stylex.props(s.legendItem)}>
          <svg width="22" height="4" aria-hidden="true">
            <path d="M2 2h18" stroke="var(--ch-last)" strokeWidth="2.5" strokeDasharray="1 6" strokeLinecap="round" />
          </svg>
          Last Tuesday
        </span>
      </div>
    </>
  );
}

interface OrderRowProps {
  order: Order;
  isFirst: boolean;
  /** The Orders view has room for the address and the amount. */
  isFull?: boolean;
  onNext: (id: string) => void;
}

function OrderRow({order, isFirst, isFull = false, onNext}: OrderRowProps) {
  const pieces = order.items.reduce((sum, item) => sum + item.count, 0);
  const isSent = order.stage === 'sent';
  return (
    <li {...stylex.props(s.order, isFull && s.orderFull, isFirst && s.orderFirst)}>
      <span {...stylex.props(s.artStack)}>
        {order.items.map((item, index) => (
          <span key={item.art} {...stylex.props(s.art, index > 0 && s.artBehind)}>
            <ProductArt art={item.art} size={48} />
          </span>
        ))}
      </span>
      <span style={{minWidth: 0}}>
        <span {...stylex.props(s.strong)}>{order.name}</span>
        <span {...stylex.props(s.sub)}>
          <span {...stylex.props(order.isRush && !isSent && s.rush)}>{order.due}</span>
        </span>
      </span>
      {isFull && (
        <>
          <span {...stylex.props(s.wide)}>
            <span {...stylex.props(s.sub)}>Order {order.id}</span>
            <span {...stylex.props(s.sub)}>{order.place}</span>
          </span>
          <span {...stylex.props(s.notPhone)}>
            <span {...stylex.props(s.sub)}>{dollars(order.cents)}</span>
          </span>
        </>
      )}
      <span {...stylex.props(s.progress)}>
        <span {...stylex.props(s.pips)}>
          {[1, 2, 3].map(step => (
            <span key={step} {...stylex.props(s.pip, STAGE_STEP[order.stage] >= step && s.pipOn)} />
          ))}
        </span>
        <span {...stylex.props(s.sub)}>
          {isSent ? \`\${pieces} \${pieces === 1 ? 'item' : 'items'}\` : STAGE_TEXT[order.stage]}
        </span>
      </span>
      {isSent ? (
        <span {...stylex.props(s.sentMark)}>
          <Icon icon={CheckIcon} size="sm" color="inherit" />
          Sent
        </span>
      ) : (
        <Button
          label={NEXT[order.stage].label}
          variant={order.isRush ? 'primary' : 'secondary'}
          xstyle={s.action}
          onClick={() => onNext(order.id)}
        />
      )}
    </li>
  );
}

// ============= PAGE =============

const VIEWS: {id: View; label: string; icon: LucideIcon}[] = [
  {id: 'home', label: 'Home', icon: HouseIcon},
  {id: 'orders', label: 'Orders', icon: PackageIcon},
  {id: 'products', label: 'Products', icon: TagIcon},
];

export default function StorefrontAdminHome() {
  const [view, setView] = useState<View>('home');
  const [metricId, setMetricId] = useState<MetricId>('sales');
  const [orders, setOrders] = useState(ORDERS);
  const [coming, setComing] = useState<Art[]>([]);
  const [filter, setFilter] = useState('open');
  const [query, setQuery] = useState('');

  const metric = METRICS.find(item => item.id === metricId) ?? METRICS[0];
  const open = orders.filter(order => order.stage !== 'sent');
  const sales = METRICS[0];
  const lead = Math.round((sales.today[NOW] / sales.last[NOW] - 1) * 100);
  const low = PRODUCTS.filter(product => product.days <= 2);
  const words = query.trim().toLowerCase();

  const shownOrders = orders.filter(
    order =>
      (filter === 'open') === (order.stage !== 'sent') &&
      \`\${order.name} \${order.id} \${order.place}\`.toLowerCase().includes(words),
  );
  const shownProducts = PRODUCTS.filter(product => product.name.toLowerCase().includes(words));

  const go = (next: View) => {
    setView(next);
    setQuery('');
  };
  const advance = (id: string) =>
    setOrders(list =>
      list.map(order => {
        if (order.id !== id) return order;
        const {stage} = NEXT[order.stage];
        return {...order, stage, due: stage === 'sent' ? 'Sent 4:00 PM' : order.due};
      }),
    );
  const reorder = (art: Art) => setComing(list => [...list, art]);

  const stockAction = (product: Product) =>
    coming.includes(product.art) ? (
      <span {...stylex.props(s.sentMark)}>
        <Icon icon={CheckIcon} size="sm" color="inherit" />
        {product.reorder} coming
      </span>
    ) : (
      <Button
        label={\`Order \${product.reorder}\`}
        variant="secondary"
        xstyle={s.action}
        onClick={() => reorder(product.art)}
      />
    );

  const home = (
    <>
      <header {...stylex.props(s.head)}>
        <h1 {...stylex.props(s.h1)}>You’re {lead}% ahead of last Tuesday</h1>
        <span {...stylex.props(s.live)}>
          <span {...stylex.props(s.dot)}>
            <span {...stylex.props(s.dotRing)} />
          </span>
          18 people in your store now
        </span>
      </header>
      <div role="group" aria-label="Show on the chart" {...stylex.props(s.metrics)}>
        {METRICS.map(item => {
          const change = Math.round((item.today[NOW] / item.last[NOW] - 1) * 100);
          const isOn = item.id === metricId;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => setMetricId(item.id)}
              {...stylex.props(s.metric, isOn && s.metricOn)}>
              <span {...stylex.props(s.metricLabel)}>{item.label}</span>
              <span {...stylex.props(s.metricValue)}>{item.format(item.today[NOW])}</span>
              <span {...stylex.props(s.quiet, change > 0 && s.up)}>
                {change > 0 ? \`Up \${change}%\` : \`Down \${Math.abs(change)}%\`}
              </span>
            </button>
          );
        })}
      </div>
      <DayChart metric={metric} />

      <div {...stylex.props(s.columns)}>
        <section aria-label="Orders to send" {...stylex.props(s.stack)}>
          <div>
            <div {...stylex.props(s.sectionHead)}>
              <h2 {...stylex.props(s.h2)}>
                {open.length === 0
                  ? 'Orders to send'
                  : \`\${open.length} \${open.length === 1 ? 'order' : 'orders'} to send\`}
              </h2>
              <span {...stylex.props(s.quiet)}>
                {orders.length - open.length} sent today
              </span>
            </div>
            {open.length === 0 ? (
              <div {...stylex.props(s.done)}>Every order is on its way.</div>
            ) : (
              <ul {...stylex.props(s.list)}>
                {open.map((order, index) => (
                  <OrderRow key={order.id} order={order} isFirst={index === 0} onNext={advance} />
                ))}
              </ul>
            )}
          </div>
        </section>
        <div {...stylex.props(s.stack)}>
          <section aria-label="From visit to sale">
            <h2 {...stylex.props(s.h2)}>From visit to sale</h2>
            <div style={{marginBlockStart: 8}}>
              {FUNNEL.map(step => (
                <div key={step.label} {...stylex.props(s.step)}>
                  <span>{step.label}</span>
                  <span {...stylex.props(s.stepCount)}>{whole(step.count)}</span>
                  <div {...stylex.props(s.stepTrack)}>
                    <div {...stylex.props(s.stepFill((step.count / FUNNEL[0].count) * 100))} />
                  </div>
                </div>
              ))}
            </div>
            <p {...stylex.props(s.note)}>
              Three in four people who look at a product leave without adding it.
            </p>
          </section>
          <section aria-label="Running low">
            <h2 {...stylex.props(s.h2)}>Running low</h2>
            {low.map(product => (
              <div key={product.art} {...stylex.props(s.stock)}>
                <ProductArt art={product.art} size={48} />
                <span style={{minWidth: 0}}>
                  <span {...stylex.props(s.strong)}>{product.name}</span>
                  <span {...stylex.props(s.sub)}>
                    {product.stock} left, {product.days === 1 ? 'gone tomorrow' : \`gone in \${product.days} days\`}
                  </span>
                </span>
                {stockAction(product)}
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );

  const ordersView = (
    <>
      <h1 {...stylex.props(s.h1)}>Orders</h1>
      <div {...stylex.props(s.tools)}>
        <SegmentedControl label="Which orders" value={filter} onChange={setFilter}>
          <SegmentedControlItem value="open" label={\`To send \${open.length}\`} />
          <SegmentedControlItem value="sent" label={\`Sent \${orders.length - open.length}\`} />
        </SegmentedControl>
        <div {...stylex.props(s.search)}>
          <TextInput
            label="Search orders"
            isLabelHidden
            startIcon={SearchIcon}
            placeholder="Name, city, or number"
            value={query}
            onChange={setQuery}
            hasClear
          />
        </div>
      </div>
      {shownOrders.length === 0 ? (
        <EmptyState
          title={words ? 'No orders match' : 'Every order is on its way'}
          description={words ? 'Try a name, a city, or an order number.' : 'New ones show up here.'}
        />
      ) : (
        <ul {...stylex.props(s.list)}>
          {shownOrders.map((order, index) => (
            <OrderRow key={order.id} order={order} isFirst={index === 0} isFull onNext={advance} />
          ))}
        </ul>
      )}
    </>
  );

  const productsView = (
    <>
      <h1 {...stylex.props(s.h1)}>Products</h1>
      <div {...stylex.props(s.tools)}>
        <div {...stylex.props(s.search)}>
          <TextInput
            label="Search products"
            isLabelHidden
            startIcon={SearchIcon}
            placeholder="Search products"
            value={query}
            onChange={setQuery}
            hasClear
          />
        </div>
      </div>
      {shownProducts.length === 0 ? (
        <EmptyState title="No products match" description="Try a different word." />
      ) : (
        <ul {...stylex.props(s.list)}>
          {shownProducts.map((product, index) => (
            <li key={product.art} {...stylex.props(s.product, index === 0 && s.orderFirst)}>
              <ProductArt art={product.art} size={48} />
              <span style={{minWidth: 0}}>
                <span {...stylex.props(s.strong)}>{product.name}</span>
                <span {...stylex.props(s.sub, product.days <= 2 && s.rush)}>{product.stock} in stock</span>
              </span>
              <span {...stylex.props(s.wide)}>{dollars(product.cents)}</span>
              <span {...stylex.props(s.wide)}>{product.sold} sold today</span>
              <span {...stylex.props(s.notPhone)}>{dollars(product.cents * product.sold)}</span>
              {stockAction(product)}
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <div style={brandVars} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        padding={0}
        start={
          <LayoutPanel width={224} padding={0} hasDivider={false} label="Shop" xstyle={s.navPanel}>
            <nav aria-label="Shop" {...stylex.props(s.nav)}>
              <div {...stylex.props(s.brand)}>
                <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">
                  <rect width="30" height="30" rx="9" fill="#0B7A4B" />
                  <path d="M15 24V13M15 17c-5 0-7-3-7-8 5 0 7 3 7 8ZM15 14c0-4 2-7 7-7 0 5-2 7-7 7Z" fill="#CFF2DD" stroke="#CFF2DD" strokeWidth="1.6" strokeLinejoin="round" />
                </svg>
                Fernway Goods
              </div>
              {VIEWS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  aria-current={view === item.id ? 'page' : undefined}
                  onClick={() => go(item.id)}
                  {...stylex.props(s.navItem, view === item.id && s.navItemOn)}>
                  <Icon icon={item.icon} size="sm" color="inherit" />
                  {item.label}
                  {item.id === 'orders' && open.length > 0 && (
                    <span {...stylex.props(s.navCount)}>{open.length}</span>
                  )}
                </button>
              ))}
              <div {...stylex.props(s.payout)}>
                Next payout
                <span {...stylex.props(s.payoutMoney)}>$9,214.60</span>
                Thursday, July 16
              </div>
            </nav>
          </LayoutPanel>
        }
        content={
          <LayoutContent padding={0} role="main" xstyle={s.content}>
            <div {...stylex.props(s.sheet)}>
              <div {...stylex.props(s.inner)}>
                {view === 'home' && home}
                {view === 'orders' && ordersView}
                {view === 'products' && productsView}
              </div>
            </div>
          </LayoutContent>
        }
      />
      <nav aria-label="Shop, phone" {...stylex.props(s.bar)}>
        {VIEWS.map(item => (
          <button
            key={item.id}
            type="button"
            aria-current={view === item.id ? 'page' : undefined}
            onClick={() => go(item.id)}
            {...stylex.props(s.barItem, view === item.id && s.barItemOn)}>
            <Icon icon={item.icon} size="md" color="inherit" />
            {item.label}
            {item.id === 'orders' && open.length > 0 && (
              <span {...stylex.props(s.barCount)}>{open.length}</span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}
`;export{e as default};