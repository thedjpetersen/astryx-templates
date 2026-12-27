var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Widget Grid Dashboard — a store's daily numbers in a layout people edit.
 *
 * Frame: LayoutHeader (mark, store, range, layout actions) | scrolling widget
 * grid, max 1360px. The widget library is a Drawer; widget settings are a
 * Dialog. Widgets are the one place this page uses bordered panels.
 *
 * Editing: "Edit layout" shows the column guides, a grip and a width handle on
 * each widget. Drag a grip (or focus it and press the arrow keys) to reorder;
 * drag the right edge (or press the arrow keys) to change the width. Done
 * keeps the layout, Discard restores the one you started from, and removing a
 * widget can be undone.
 *
 * Picking a category in "Orders by category" filters the sales widgets. The
 * goal and busiest hours always describe the whole store.
 *
 * Responsive contract:
 * - >=1080px: 12 columns, 148px rows. Metrics take one row, the rest two.
 * - 680-1079px: 6 columns; metrics span 3, everything else spans 6.
 * - <680px: 2 columns; metrics sit side by side, everything else is full
 *   width. Width handles hide; reordering still works.
 *
 * Fixture policy: order counts are generated per category at module scope
 * from an integer hash, and every other number is derived from them, so the
 * metrics, chart, and lists always agree. No clocks, randomness, or network.
 */

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {
  CheckIcon,
  CopyIcon,
  GripVerticalIcon,
  LayoutDashboardIcon,
  PackageIcon,
  PlusIcon,
  Settings2Icon,
  ShoppingBagIcon,
  StarIcon,
  Trash2Icon,
  Undo2Icon,
} from 'lucide-react';

// ============= FIXTURES =============

type Range = '24h' | '7d' | '30d';
const RANGES: {value: Range; label: string; caption: string}[] = [
  {value: '24h', label: '24h', caption: 'the day before'},
  {value: '7d', label: '7d', caption: 'the week before'},
  {value: '30d', label: '30d', caption: 'the month before'},
];

const CATEGORIES = [
  {id: 'kitchen', name: 'Kitchen', share: 0.31, price: 58},
  {id: 'apparel', name: 'Apparel', share: 0.26, price: 74},
  {id: 'outdoor', name: 'Outdoor', share: 0.19, price: 96},
  {id: 'bath', name: 'Bath and body', share: 0.14, price: 32},
  {id: 'paper', name: 'Paper goods', share: 0.1, price: 21},
];

const PRODUCTS = [
  {name: 'Enamel stockpot, 5 qt', category: 'kitchen', share: 0.34, stock: 9},
  {name: 'Linen overshirt', category: 'apparel', share: 0.38, stock: 64},
  {name: 'Trail thermos', category: 'outdoor', share: 0.42, stock: 118},
  {name: 'Walnut serving board', category: 'kitchen', share: 0.22, stock: 41},
  {name: 'Cedar bar soap', category: 'bath', share: 0.45, stock: 6},
  {name: 'Merino beanie', category: 'apparel', share: 0.21, stock: 87},
  {name: 'Dot-grid notebook', category: 'paper', share: 0.51, stock: 203},
  {name: 'Canvas camp stool', category: 'outdoor', share: 0.2, stock: 33},
  {name: 'Oat hand cream', category: 'bath', share: 0.27, stock: 58},
  {name: 'Letterpress card set', category: 'paper', share: 0.3, stock: 12},
];

interface Activity {
  id: string;
  kind: 'order' | 'review' | 'refund' | 'stock';
  text: string;
  detail: string;
  when: string;
  category: string;
}
const ACTIVITY: Activity[] = [
  {id: 'a1', kind: 'order', text: 'Order 20418', detail: 'Enamel stockpot and 2 more', when: '2m', category: 'kitchen'},
  {id: 'a2', kind: 'stock', text: 'Cedar bar soap is low', detail: '6 left', when: '9m', category: 'bath'},
  {id: 'a3', kind: 'review', text: '5 stars for Trail thermos', detail: '“Still hot at the summit.”', when: '14m', category: 'outdoor'},
  {id: 'a4', kind: 'order', text: 'Order 20417', detail: 'Linen overshirt', when: '21m', category: 'apparel'},
  {id: 'a5', kind: 'refund', text: 'Refunded $74 on 20391', detail: 'Wrong size', when: '38m', category: 'apparel'},
  {id: 'a6', kind: 'order', text: 'Order 20416', detail: 'Dot-grid notebook, 4', when: '44m', category: 'paper'},
  {id: 'a7', kind: 'review', text: '4 stars for Oat hand cream', detail: '“Lovely, small tube.”', when: '1h', category: 'bath'},
];
const ACTIVITY_ICON = {
  order: ShoppingBagIcon,
  review: StarIcon,
  refund: Undo2Icon,
  stock: PackageIcon,
};

const CHANNELS: [string, number][] = [
  ['Search', 0.38],
  ['Direct', 0.27],
  ['Email', 0.21],
  ['Social', 0.14],
];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JUNE_GOAL = 880_000;

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** Shopping rhythm: quiet overnight, a lunch bump, and an evening peak. */
function hourWeight(hour: number): number {
  const bump = (center: number, width: number) => Math.exp(-(((hour - center) / width) ** 2));
  return 0.16 + 0.75 * bump(12.5, 3.2) + 1.05 * bump(20, 2.8);
}

interface Point {
  label: string;
  orders: number;
  revenue: number;
  previousOrders: number;
  previousRevenue: number;
}

function buildPoints(range: Range, categoryId: string | null): Point[] {
  const size = range === '24h' ? 24 : range === '7d' ? 28 : 30;
  return Array.from({length: size}, (_, i) => {
    let label: string;
    let base: number;
    if (range === '24h') {
      label = \`\${i % 12 === 0 ? 12 : i % 12} \${i < 12 ? 'AM' : 'PM'}\`;
      base = 30 * hourWeight(i);
    } else if (range === '7d') {
      const quarter = i % 4;
      label = \`\${DAYS[Math.floor(i / 4)]} \${['night', 'morning', 'afternoon', 'evening'][quarter]}\`;
      base = [30, 72, 118, 152][quarter] * (i >= 20 ? 1.22 : 1);
    } else {
      label = i < 2 ? \`May \${30 + i}\` : \`Jun \${i - 1}\`;
      base = 318 + i * 4.2 + (i % 7 >= 5 ? 84 : 0);
    }
    const point: Point = {label, orders: 0, revenue: 0, previousOrders: 0, previousRevenue: 0};
    CATEGORIES.forEach((category, c) => {
      if (categoryId != null && category.id !== categoryId) return;
      const seed = size * 1000 + i * 17 + c * 401;
      const orders = Math.round(base * category.share * (0.78 + 0.44 * hash(seed)));
      const previous = Math.round(base * category.share * (0.68 + 0.42 * hash(seed + 7)));
      point.orders += orders;
      point.previousOrders += previous;
      point.revenue += orders * category.price * (1.04 + 0.14 * hash(seed + 3));
      point.previousRevenue += previous * category.price * (1.02 + 0.14 * hash(seed + 5));
    });
    return point;
  });
}

const sum = (points: Point[], key: keyof Omit<Point, 'label'>) =>
  points.reduce((total, point) => total + point[key], 0);

const integer = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const shortDollars = (n: number) =>
  n >= 1000 ? \`$\${(n / 1000).toFixed(n >= 10_000 || n % 1000 === 0 ? 0 : 1)}k\` : \`$\${Math.round(n)}\`;

// ============= WIDGET MODEL =============

type MetricId = 'revenue' | 'orders' | 'average' | 'refunds' | 'visitors' | 'conversion';
type Kind = MetricId | 'trend' | 'categories' | 'products' | 'activity' | 'goal' | 'hours' | 'channels';

interface Widget {
  id: string;
  kind: Kind;
  title: string;
  /** Width in twelfths of the grid. */
  span: number;
  hasComparison: boolean;
}

const LIBRARY: Record<Kind, {title: string; about: string; span: number}> = {
  revenue: {title: 'Revenue', about: 'Sales before refunds', span: 3},
  orders: {title: 'Orders', about: 'Orders placed', span: 3},
  average: {title: 'Average order', about: 'Revenue per order', span: 3},
  refunds: {title: 'Refund rate', about: 'Share of orders refunded', span: 3},
  visitors: {title: 'Visitors', about: 'People who opened the store', span: 3},
  conversion: {title: 'Conversion', about: 'Visitors who placed an order', span: 3},
  trend: {title: 'Revenue over time', about: 'This period against the last', span: 8},
  categories: {title: 'Orders by category', about: 'Pick one to filter the page', span: 4},
  products: {title: 'Top products', about: 'Units sold, with stock left', span: 5},
  activity: {title: 'Activity', about: 'Orders, reviews, and stock alerts', span: 4},
  goal: {title: 'June goal', about: 'Progress against the month', span: 3},
  hours: {title: 'Busiest hours', about: 'Orders by weekday and hour', span: 6},
  channels: {title: 'Where orders come from', about: 'Orders by channel', span: 4},
};
const METRICS: MetricId[] = ['revenue', 'orders', 'average', 'refunds', 'visitors', 'conversion'];
const isMetric = (kind: Kind): kind is MetricId => (METRICS as Kind[]).includes(kind);
const minSpan = (kind: Kind) => (isMetric(kind) ? 2 : 3);
const WIDTHS = [
  {span: 3, label: 'Quarter'},
  {span: 4, label: 'Third'},
  {span: 6, label: 'Half'},
  {span: 8, label: 'Two thirds'},
  {span: 12, label: 'Full'},
];

function makeWidget(kind: Kind, id: string): Widget {
  const {title, span} = LIBRARY[kind];
  return {id, kind, title, span, hasComparison: true};
}
const INITIAL: Widget[] = (
  ['revenue', 'orders', 'average', 'refunds', 'trend', 'categories', 'products', 'activity', 'goal'] as Kind[]
).map(kind => makeWidget(kind, kind));

// ============= STYLES =============

/** Scheme-aware pairs, set on the page root and read through var() below. */
const PALETTE = {
  '--wg-brand': 'light-dark(#C4461A, #FF9466)',
  '--wg-brand-ink': 'light-dark(#FFFFFF, #3A1405)',
  '--wg-brand-soft': 'light-dark(#EDB49E, #8A4E36)',
  '--wg-wash': 'light-dark(rgba(196, 70, 26, 0.09), rgba(255, 148, 102, 0.13))',
  '--wg-quiet': 'light-dark(rgba(5, 54, 89, 0.06), rgba(242, 244, 246, 0.08))',
  '--wg-previous': 'light-dark(#94A3B3, #7D858F)',
  '--wg-up': 'light-dark(#0B6B2B, #6FD58B)',
  '--wg-down': 'light-dark(#B3122D, #FF8C9A)',
} as CSSProperties;

const PHONE = '@media (max-width: 679px)';
const TABLET = '@media (min-width: 680px) and (max-width: 1079px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const TIGHT = '@container (max-width: 330px)';
const SLIM = '@container (max-width: 240px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  range: {
    flexBasis: {default: 'auto', [PHONE]: '100%'},
    order: {default: 0, [PHONE]: 1},
  },
  actions: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  column: {
    maxWidth: 1360,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  filterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-3)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },

  // ---- grid ----
  board: {position: 'relative'},
  guides: {
    position: 'absolute',
    insetBlock: -8,
    insetInline: 0,
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(12, minmax(0, 1fr))',
      [TABLET]: 'repeat(6, minmax(0, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    columnGap: 12,
    pointerEvents: 'none',
  },
  guide: {borderRadius: 8, backgroundColor: 'var(--wg-wash)'},
  grid: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(12, minmax(0, 1fr))',
      [TABLET]: 'repeat(6, minmax(0, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    gridAutoRows: 148,
    gap: 12,
  },
  widget: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    containerType: 'inline-size',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 12,
    backgroundColor: 'var(--color-background-card)',
  },
  widgetEditing: {borderColor: 'var(--color-border-emphasized)'},
  widgetHeld: {borderColor: 'var(--wg-brand)', boxShadow: 'var(--shadow-high)', zIndex: 3},
  widgetHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    height: 44,
    flexShrink: 0,
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-2)',
  },
  widgetTitle: {
    marginInlineEnd: 'auto',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  body: {
    flexGrow: 1,
    minHeight: 0,
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-4)',
  },
  grip: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 32,
    marginInlineStart: -10,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 6,
    flexShrink: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    cursor: {default: 'grab', ':active': 'grabbing'},
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  edge: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineEnd: -7,
    zIndex: 2,
    width: 14,
    display: {default: 'flex', '@media (max-width: 1079px)': 'none'},
    alignItems: 'center',
    justifyContent: 'center',
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: 'transparent',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  edgeBar: {
    width: 6,
    height: 36,
    borderRadius: 3,
    backgroundColor: 'var(--wg-brand)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
  },
  sizeTag: {
    position: 'absolute',
    insetBlockEnd: 8,
    insetInlineEnd: 12,
    zIndex: 3,
    paddingBlock: 2,
    paddingInline: 8,
    borderRadius: 6,
    backgroundColor: 'var(--wg-brand)',
    color: 'var(--wg-brand-ink)',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },

  // ---- metric ----
  metricValue: {
    fontSize: {default: 28, '@container (max-width: 190px)': 24},
    lineHeight: '32px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  metricRow: {
    display: 'flex',
    flexDirection: {default: 'row', [SLIM]: 'column'},
    alignItems: {default: 'flex-end', [SLIM]: 'stretch'},
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-4)',
    height: '100%',
  },
  metricText: {flexShrink: 0, alignSelf: 'flex-start', minWidth: 0},
  metricSpark: {
    flexGrow: {default: 1, [SLIM]: 0},
    flexShrink: 0,
    flexBasis: {default: 0, [SLIM]: 28},
    minWidth: 0,
    height: {default: 56, [SLIM]: 28},
  },
  delta: {fontSize: 12, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  up: {color: 'var(--wg-up)'},
  down: {color: 'var(--wg-down)'},
  secondary: {color: 'var(--color-text-secondary)'},
  svg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},

  // ---- trend ----
  trend: {display: 'flex', flexDirection: 'column', height: '100%'},
  trendHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 'var(--spacing-4)',
    marginBlockEnd: 'var(--spacing-3)',
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  trendTotal: {fontSize: 20, lineHeight: '28px', fontWeight: 600, color: 'var(--color-text-primary)'},
  key: {display: 'inline-flex', alignItems: 'center', gap: 6},
  keyLine: {width: 14, height: 0, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid'},
  keyDashed: {borderBlockStartStyle: 'dashed'},
  plot: {position: 'relative', flexGrow: 1, minHeight: 0, marginInlineStart: 40, touchAction: 'pan-y'},
  yLabel: {
    position: 'absolute',
    insetInlineStart: -40,
    width: 32,
    textAlign: 'end',
    fontSize: 11,
    lineHeight: '16px',
    marginBlockEnd: -8,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  gridline: {
    position: 'absolute',
    insetInline: 0,
    height: 1,
    backgroundColor: 'var(--color-border)',
  },
  xAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginInlineStart: 40,
    paddingBlockStart: 6,
    fontSize: 11,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  cross: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  dot: {
    position: 'absolute',
    width: 9,
    height: 9,
    marginInlineStart: -4,
    marginBlockEnd: -4.5,
    borderRadius: 'var(--radius-full)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
    pointerEvents: 'none',
  },
  tip: {
    position: 'absolute',
    top: 0,
    zIndex: 2,
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 8,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 12,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- rows ----
  list: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    marginInline: -8,
    overflowY: 'auto',
  },
  barRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    rowGap: 5,
    flexGrow: 1,
    alignContent: 'center',
    minHeight: 40,
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  barStatic: {cursor: 'default', backgroundColor: 'transparent'},
  barOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  track: {
    gridColumnStart: 1,
    gridColumnEnd: 3,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--wg-quiet)',
  },
  fill: {
    display: 'block',
    height: '100%',
    borderRadius: 3,
    backgroundColor: 'var(--wg-brand)',
    transitionProperty: 'width, background-color',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  fillOff: {backgroundColor: 'var(--wg-brand-soft)'},
  productRow: {
    display: 'grid',
    gridTemplateColumns: {
      default: '28px minmax(0, 1fr) 48px 84px',
      [TIGHT]: '28px minmax(0, 1fr) 48px',
    },
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 40,
    paddingInline: 8,
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  thumb: {width: 28, height: 28, borderRadius: 6, display: 'block'},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  end: {textAlign: 'end', whiteSpace: 'nowrap'},
  stock: {
    display: {default: 'block', [TIGHT]: 'none'},
    textAlign: 'end',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  restock: {
    height: 24,
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'var(--wg-wash)', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--wg-brand)',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  feedRow: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 48,
    paddingInline: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-primary)',
  },
  feedIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--wg-quiet)',
    color: 'var(--color-text-secondary)',
  },
  feedAlert: {backgroundColor: 'var(--wg-wash)', color: 'var(--wg-brand)'},
  small: {fontSize: 12, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- goal ----
  goal: {display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%'},
  gauge: {position: 'relative', width: '100%', maxWidth: 220, marginBlock: 'auto'},
  gaugeText: {position: 'absolute', insetInline: 0, bottom: 0, textAlign: 'center'},
  gaugeValue: {
    fontSize: 28,
    lineHeight: '32px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  goalNote: {textAlign: 'center', fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- hours ----
  hours: {
    display: 'grid',
    gridTemplateColumns: '32px repeat(24, minmax(0, 1fr))',
    gridTemplateRows: 'repeat(7, minmax(0, 1fr)) 18px',
    gap: 2,
    height: '100%',
    fontSize: 11,
    color: 'var(--color-text-secondary)',
  },
  hourCell: {borderRadius: 3},
  hourDay: {display: 'flex', alignItems: 'center'},

  // ---- overlays ----
  dialogHead: {padding: 'var(--spacing-5)', paddingBlockEnd: 0},
  drawerHead: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  drawerList: {display: 'flex', flexDirection: 'column', paddingBlock: 'var(--spacing-2)'},
  libraryRow: {
    display: 'grid',
    gridTemplateColumns: '72px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 72,
    paddingInline: 'var(--spacing-4)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-primary)',
  },
  preview: {
    width: 72,
    height: 48,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'var(--wg-wash)',
    color: 'var(--wg-brand)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    padding: 'var(--spacing-5)',
    paddingBlockStart: 'var(--spacing-4)',
  },
  fieldLabel: {
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
  },
  formActions: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
  snack: {
    position: 'fixed',
    insetInlineStart: '50%',
    bottom: 24,
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    height: 44,
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderRadius: 12,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    color: 'var(--color-text-primary)',
    fontSize: 14,
    whiteSpace: 'nowrap',
    transform: 'translateX(-50%)',
  },
  emptyBoard: {
    paddingBlock: 'var(--spacing-10)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 12,
  },
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

// ============= SMALL PIECES =============

/** Product mark: a paper shopping tag with a rising edge. */
function StoreMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--wg-brand)" />
      <path d="M7 21V13.5L14 7l7 6.5V21H7Z" fill="var(--wg-brand-ink)" />
      <circle cx="14" cy="13" r="1.8" fill="var(--wg-brand)" />
    </svg>
  );
}

function Delta({value, previous, isLowerBetter}: {value: number; previous: number; isLowerBetter?: boolean}) {
  const change = previous === 0 ? 0 : ((value - previous) / previous) * 100;
  const isFlat = Math.abs(change) < 0.05;
  const isGood = change > 0 !== (isLowerBetter === true);
  return (
    <span {...stylex.props(s.delta, isFlat ? s.secondary : isGood ? s.up : s.down)}>
      {isFlat ? '' : change > 0 ? '+' : '−'}
      {Math.abs(change).toFixed(1)}%
    </span>
  );
}

function linePath(values: number[], max: number, min = 0): string {
  const last = Math.max(1, values.length - 1);
  return values
    .map((v, i) => \`\${(i / last) * 100},\${100 - ((v - min) / (max - min || 1)) * 100}\`)
    .join(' ');
}

function Sparkline({values}: {values: number[]}) {
  const max = Math.max(...values);
  const min = Math.min(...values) * 0.85;
  const line = linePath(values, max, min);
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.svg)}>
      <polygon points={\`0,100 \${line} 100,100\`} fill="var(--wg-wash)" />
      <polyline
        points={line}
        fill="none"
        stroke="var(--wg-brand)"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// ============= WIDGET BODIES =============

interface StoreData {
  range: Range;
  points: Point[];
  category: string | null;
  setCategory: (id: string | null) => void;
  reordered: string[];
  reorder: (name: string) => void;
  activity: Activity[];
}

const REFUND_RATE: Record<Range, [number, number]> = {'24h': [2.1, 2.6], '7d': [2.4, 2.3], '30d': [2.3, 2.7]};
const CONVERSION: Record<Range, [number, number]> = {'24h': [3.2, 3.0], '7d': [3.1, 3.1], '30d': [3.3, 2.9]};

function MetricBody({metric, hasComparison, data}: {metric: MetricId; hasComparison: boolean; data: StoreData}) {
  const {points, range} = data;
  const orders = sum(points, 'orders');
  const previousOrders = sum(points, 'previousOrders');
  const revenue = sum(points, 'revenue');
  const previousRevenue = sum(points, 'previousRevenue');
  // Rates differ a little by category; the store-wide rate has no offset.
  const slot = CATEGORIES.findIndex(c => c.id === data.category);
  const offset = slot < 0 ? 0 : hash(slot + 3) - 0.5;
  const [refund, previousRefund] = REFUND_RATE[range].map(n => n + offset * 1.6);
  const [conversion, previousConversion] = CONVERSION[range].map(n => n + offset);
  const wobble = (base: number, salt: number) =>
    points.map((_, i) => base * (0.82 + 0.36 * hash(i * 13 + salt + points.length)));
  const view = {
    revenue: {
      value: revenue,
      previous: previousRevenue,
      format: dollars.format,
      series: points.map(p => p.revenue),
    },
    orders: {
      value: orders,
      previous: previousOrders,
      format: integer.format,
      series: points.map(p => p.orders),
    },
    average: {
      value: orders === 0 ? 0 : revenue / orders,
      previous: previousOrders === 0 ? 0 : previousRevenue / previousOrders,
      format: cents.format,
      series: points.map(p => (p.orders === 0 ? 0 : p.revenue / p.orders)),
    },
    refunds: {
      value: refund,
      previous: previousRefund,
      format: (n: number) => \`\${n.toFixed(1)}%\`,
      series: wobble(refund, 5),
    },
    visitors: {
      value: orders / (conversion / 100),
      previous: previousOrders / (previousConversion / 100),
      format: integer.format,
      series: points.map(p => p.orders),
    },
    conversion: {
      value: conversion,
      previous: previousConversion,
      format: (n: number) => \`\${n.toFixed(1)}%\`,
      series: wobble(conversion, 11),
    },
  }[metric];
  return (
    <div {...stylex.props(s.metricRow)}>
      <div {...stylex.props(s.metricText)}>
        <div {...stylex.props(s.metricValue)}>{view.format(view.value)}</div>
        {hasComparison && (
          <Delta value={view.value} previous={view.previous} isLowerBetter={metric === 'refunds'} />
        )}
      </div>
      <div {...stylex.props(s.metricSpark)}>
        <Sparkline values={view.series} />
      </div>
    </div>
  );
}

function niceMax(value: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return ([1, 1.5, 2, 3, 4, 5, 6, 8, 10].find(m => m * step >= value) ?? 10) * step;
}

function TrendBody({hasComparison, data}: {hasComparison: boolean; data: StoreData}) {
  const {points, range} = data;
  const plotRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...points.flatMap(p => [p.revenue, p.previousRevenue])));
  const current = linePath(points.map(p => p.revenue), max);
  const index = hover == null ? null : Math.min(hover, points.length - 1);
  const point = index == null ? null : points[index];
  const x = index == null ? 0 : (index / (points.length - 1)) * 100;
  const ticks = [0, 1, 2, 3, 4].map(i => points[Math.round((i / 4) * (points.length - 1))].label);

  const onMove = (event: ReactPointerEvent) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (rect == null) return;
    const raw = Math.round(((event.clientX - rect.left) / rect.width) * (points.length - 1));
    setHover(Math.min(points.length - 1, Math.max(0, raw)));
  };

  return (
    <div {...stylex.props(s.trend)}>
      <div {...stylex.props(s.trendHead)}>
        <span {...stylex.props(s.trendTotal)}>{dollars.format(sum(points, 'revenue'))}</span>
        <span {...stylex.props(s.key)}>
          <span {...stylex.props(s.keyLine)} style={{borderColor: 'var(--wg-brand)'}} />
          This period
        </span>
        {hasComparison && (
          <span {...stylex.props(s.key)}>
            <span
              {...stylex.props(s.keyLine, s.keyDashed)}
              style={{borderColor: 'var(--wg-previous)'}}
            />
            {RANGES.find(r => r.value === range)?.caption.replace('the', 'The')}
          </span>
        )}
      </div>
      <div
        ref={plotRef}
        role="img"
        aria-label={\`Revenue over time, \${dollars.format(sum(points, 'revenue'))} in total\`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        {...stylex.props(s.plot)}>
        {[0, 0.5, 1].map(f => (
          <span key={f}>
            <span {...stylex.props(s.gridline)} style={{bottom: \`\${f * 100}%\`}} />
            <span {...stylex.props(s.yLabel)} style={{bottom: \`\${f * 100}%\`}}>
              {shortDollars(max * f)}
            </span>
          </span>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          {...stylex.props(s.svg)}
          style={{position: 'absolute', inset: 0}}>
          <defs>
            <linearGradient id="wg-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--wg-brand)" stopOpacity="0.2" />
              <stop offset="1" stopColor="var(--wg-brand)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={\`0,100 \${current} 100,100\`} fill="url(#wg-area)" />
          {hasComparison && (
            <polyline
              points={linePath(points.map(p => p.previousRevenue), max)}
              fill="none"
              stroke="var(--wg-previous)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <polyline
            points={current}
            fill="none"
            stroke="var(--wg-brand)"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {point != null && (
          <>
            <span {...stylex.props(s.cross)} style={{insetInlineStart: \`\${x}%\`}} />
            <span
              {...stylex.props(s.dot)}
              style={{
                insetInlineStart: \`\${x}%\`,
                bottom: \`\${(point.revenue / max) * 100}%\`,
                backgroundColor: 'var(--wg-brand)',
              }}
            />
            <div
              {...stylex.props(s.tip)}
              style={
                x < 55
                  ? {insetInlineStart: \`calc(\${x}% + 12px)\`}
                  : {insetInlineEnd: \`calc(\${100 - x}% + 12px)\`}
              }>
              <div>{point.label}</div>
              <div {...stylex.props(s.strong)}>
                {dollars.format(point.revenue)}{' '}
                <Delta value={point.revenue} previous={point.previousRevenue} />
              </div>
              <div>{integer.format(point.orders)} orders</div>
            </div>
          </>
        )}
      </div>
      <div aria-hidden="true" {...stylex.props(s.xAxis)}>
        {ticks.map((label, i) => (
          <span key={i}>{range === '7d' ? label.split(' ')[0] : label}</span>
        ))}
      </div>
    </div>
  );
}

function CategoriesBody({data}: {data: StoreData}) {
  const rows = useMemo(
    () => CATEGORIES.map(c => ({...c, orders: sum(buildPoints(data.range, c.id), 'orders')})),
    [data.range],
  );
  const max = Math.max(...rows.map(r => r.orders));
  return (
    <div {...stylex.props(s.list)}>
      {rows.map(row => {
        const isOn = data.category === row.id;
        return (
          <button
            key={row.id}
            type="button"
            aria-pressed={isOn}
            onClick={() => data.setCategory(isOn ? null : row.id)}
            {...stylex.props(s.barRow, isOn && s.barOn)}>
            <span {...stylex.props(s.ellipsis)}>{row.name}</span>
            <span {...stylex.props(s.strong)}>{integer.format(row.orders)}</span>
            <span {...stylex.props(s.track)}>
              <span
                {...stylex.props(s.fill, data.category != null && !isOn && s.fillOff)}
                style={{width: \`\${(row.orders / max) * 100}%\`}}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Abstract product art, one motif per category. */
function ProductThumb({category}: {category: string}) {
  const art: Record<string, ReactNode> = {
    kitchen: <path d="M7 12h14v6a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4v-6Zm3-3h8" />,
    apparel: <path d="M10 7 5 11l3 3 1-1v9h10v-9l1 1 3-3-5-4c-1 2-7 2-8 0Z" />,
    outdoor: <path d="m5 21 6-11 4 7 2-3 6 7H5Z" />,
    bath: <path d="M14 6c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10Z" />,
    paper: <path d="M9 6h10v16H9V6Zm3 5h4m-4 4h4" />,
  };
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.thumb)}>
      <rect width="28" height="28" fill="var(--wg-wash)" rx="6" />
      <g
        fill="none"
        stroke="var(--wg-brand)"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round">
        {art[category]}
      </g>
    </svg>
  );
}

function ProductsBody({data}: {data: StoreData}) {
  const rows = useMemo(
    () =>
      PRODUCTS.filter(p => data.category == null || p.category === data.category)
        .map(p => ({
          ...p,
          units: Math.round(sum(buildPoints(data.range, p.category), 'orders') * p.share),
        }))
        .sort((a, b) => b.units - a.units),
    [data.range, data.category],
  );
  return (
    <div {...stylex.props(s.list)}>
      {rows.map(row => (
        <div key={row.name} {...stylex.props(s.productRow)}>
          <ProductThumb category={row.category} />
          <span {...stylex.props(s.ellipsis)}>{row.name}</span>
          <span {...stylex.props(s.end, s.strong)}>{integer.format(row.units)}</span>
          <span {...stylex.props(s.stock)}>
            {row.stock > 20 ? (
              \`\${row.stock} in stock\`
            ) : data.reordered.includes(row.name) ? (
              'On order'
            ) : (
              <button
                type="button"
                aria-label={\`Reorder \${row.name}, \${row.stock} left\`}
                onClick={() => data.reorder(row.name)}
                {...stylex.props(s.restock)}>
                {row.stock} left
              </button>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

function ActivityBody({data}: {data: StoreData}) {
  const rows = data.activity.filter(a => data.category == null || a.category === data.category);
  if (rows.length === 0) {
    return <EmptyState isCompact title="Nothing yet" description="No activity in this category." />;
  }
  return (
    <div {...stylex.props(s.list)}>
      {rows.map(row => {
        const Glyph = ACTIVITY_ICON[row.kind];
        return (
          <div key={row.id} {...stylex.props(s.feedRow)}>
            <span {...stylex.props(s.feedIcon, row.kind === 'stock' && s.feedAlert)}>
              <Glyph size={14} aria-hidden="true" />
            </span>
            <span style={{minWidth: 0}}>
              <span {...stylex.props(s.ellipsis)} style={{display: 'block'}}>
                {row.text}
              </span>
              <span {...stylex.props(s.ellipsis, s.small)} style={{display: 'block'}}>
                {row.detail}
              </span>
            </span>
            <span {...stylex.props(s.small)}>{row.when}</span>
          </div>
        );
      })}
    </div>
  );
}

/** The 30 day window ends on June 28, so the first two days are in May. */
const JUNE = buildPoints('30d', null).slice(2);

function GoalBody() {
  // Day 28 of 30: compare what is booked with an even pace to the goal.
  const booked = sum(JUNE, 'revenue');
  const share = Math.min(1, booked / JUNE_GOAL);
  const pace = 28 / 30;
  const gap = booked - JUNE_GOAL * pace;
  const angle = Math.PI * (1 - pace);
  const mark = (radius: number) =>
    \`\${100 + radius * Math.cos(angle)} \${98 - radius * Math.sin(angle)}\`;
  return (
    <div {...stylex.props(s.goal)}>
      <div {...stylex.props(s.gauge)}>
        <svg viewBox="0 0 200 104" aria-hidden="true" {...stylex.props(s.svg)}>
          <path
            d="M14 98a86 86 0 0 1 172 0"
            fill="none"
            stroke="var(--wg-quiet)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M14 98a86 86 0 0 1 172 0"
            fill="none"
            stroke="var(--wg-brand)"
            strokeWidth="14"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={\`\${share * 100} 200\`}
          />
          <path
            d={\`M\${mark(74)} L\${mark(98)}\`}
            stroke="var(--color-text-primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
        <div {...stylex.props(s.gaugeText)}>
          <div {...stylex.props(s.gaugeValue)}>{Math.round(share * 100)}%</div>
        </div>
      </div>
      <div {...stylex.props(s.goalNote)}>
        <div>
          <span {...stylex.props(s.strong)}>{shortDollars(booked)}</span> of {shortDollars(JUNE_GOAL)}
        </div>
        <div>
          {shortDollars(Math.abs(gap))} {gap >= 0 ? 'ahead of' : 'behind'} pace, 2 days left
        </div>
      </div>
    </div>
  );
}

function HoursBody() {
  return (
    <div role="img" aria-label="Orders peak around 8 PM, most of all on weekends" {...stylex.props(s.hours)}>
      {DAYS.map((day, d) => [
        <span key={day} {...stylex.props(s.hourDay)}>
          {day}
        </span>,
        ...Array.from({length: 24}, (_, hour) => {
          const weight =
            hourWeight(hour) * (d >= 5 ? 1 : 0.76) * (0.86 + 0.28 * hash(d * 31 + hour * 7));
          const mix = Math.min(100, Math.round(6 + weight * 74));
          return (
            <span
              key={\`\${day}-\${hour}\`}
              title={\`\${day} \${hour}:00, \${Math.round(weight * 30)} orders\`}
              {...stylex.props(s.hourCell)}
              style={{
                backgroundColor: \`color-mix(in srgb, var(--wg-brand) \${mix}%, var(--color-background-card))\`,
              }}
            />
          );
        }),
      ])}
      <span />
      {['12 AM', '6 AM', '12 PM', '6 PM'].map(label => (
        <span key={label} style={{gridColumn: 'span 6'}}>
          {label}
        </span>
      ))}
    </div>
  );
}

function ChannelsBody({data}: {data: StoreData}) {
  const orders = sum(data.points, 'orders');
  return (
    <div {...stylex.props(s.list)}>
      {CHANNELS.map(([name, share]) => (
        <div key={name} {...stylex.props(s.barRow, s.barStatic)}>
          <span>{name}</span>
          <span {...stylex.props(s.strong)}>{integer.format(orders * share)}</span>
          <span {...stylex.props(s.track)}>
            <span {...stylex.props(s.fill)} style={{width: \`\${(share / CHANNELS[0][1]) * 100}%\`}} />
          </span>
        </div>
      ))}
    </div>
  );
}

function WidgetBody({widget, data}: {widget: Widget; data: StoreData}) {
  const {kind, hasComparison} = widget;
  if (isMetric(kind)) return <MetricBody metric={kind} hasComparison={hasComparison} data={data} />;
  switch (kind) {
    case 'trend':
      return <TrendBody hasComparison={hasComparison} data={data} />;
    case 'categories':
      return <CategoriesBody data={data} />;
    case 'products':
      return <ProductsBody data={data} />;
    case 'activity':
      return <ActivityBody data={data} />;
    case 'goal':
      return <GoalBody />;
    case 'hours':
      return <HoursBody />;
    case 'channels':
      return <ChannelsBody data={data} />;
  }
}

/** Thumbnail glyphs for the widget library. */
function LibraryPreview({kind}: {kind: Kind}) {
  const art =
    kind === 'trend' || isMetric(kind) ? (
      <polyline points="0,26 10,20 20,23 30,11 42,15 56,4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
    ) : kind === 'goal' ? (
      <path d="M8 29a20 20 0 0 1 40 0" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray="50 80" />
    ) : kind === 'hours' ? (
      Array.from({length: 18}, (_, i) => (
        <rect key={i} x={(i % 6) * 9.6} y={Math.floor(i / 6) * 10.5} width="8" height="9" rx="1.5" fill="currentColor" opacity={0.2 + 0.75 * hash(i + 4)} />
      ))
    ) : (
      [52, 38, 27, 16].map((width, i) => (
        <rect key={i} y={2 + i * 8} width={width} height="4.5" rx="2" fill="currentColor" opacity={1 - i * 0.2} />
      ))
    );
  return (
    <svg viewBox="0 0 56 32" aria-hidden="true" {...stylex.props(s.preview)}>
      {art}
    </svg>
  );
}

// ============= SETTINGS =============

function SettingsDialog({
  widget,
  onClose,
  onSave,
}: {
  widget: Widget;
  onClose: () => void;
  onSave: (widget: Widget) => void;
}) {
  const [draft, setDraft] = useState(widget);
  const [isTouched, setIsTouched] = useState(false);
  const title = draft.title.trim();
  const save = () => {
    setIsTouched(true);
    if (title !== '') onSave({...draft, title});
  };
  return (
    <Dialog isOpen onOpenChange={isOpen => !isOpen && onClose()} width={420} padding={0} purpose="form">
      <div {...stylex.props(s.dialogHead)}>
        <DialogHeader title="Widget settings" onOpenChange={onClose} />
      </div>
      <div {...stylex.props(s.form)}>
        <TextInput
          label="Name"
          value={draft.title}
          onChange={value => setDraft(current => ({...current, title: value}))}
          onEnter={save}
          status={isTouched && title === '' ? {type: 'error', message: 'Enter a name'} : undefined}
        />
        <div>
          <div {...stylex.props(s.fieldLabel)}>Width</div>
          <SegmentedControl
            label="Width"
            layout="fill"
            value={String(draft.span)}
            onChange={value => setDraft(current => ({...current, span: Number(value)}))}>
            {WIDTHS.filter(w => w.span !== 8).map(w => (
              <SegmentedControlItem key={w.span} value={String(w.span)} label={w.label} />
            ))}
          </SegmentedControl>
        </div>
        {(isMetric(draft.kind) || draft.kind === 'trend') && (
          <Switch
            label="Compare with the period before"
            value={draft.hasComparison}
            onChange={value => setDraft(current => ({...current, hasComparison: value}))}
          />
        )}
        <div {...stylex.props(s.formActions)}>
          <Button label="Cancel" onClick={onClose} />
          <Button label="Save" variant="primary" onClick={save} />
        </div>
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

export default function DashboardWidgetGrid() {
  const isPhone = useMediaQuery('(max-width: 679px)');
  const isWide = useMediaQuery('(min-width: 1080px)', true);
  const columns = isWide ? 12 : isPhone ? 2 : 6;

  const [widgets, setWidgets] = useState(INITIAL);
  const [range, setRange] = useState<Range>('30d');
  const [category, setCategory] = useState<string | null>(null);
  const [reordered, setReordered] = useState<string[]>([]);
  const [activity, setActivity] = useState(ACTIVITY);
  const [isEditing, setIsEditing] = useState(false);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [sizingId, setSizingId] = useState<string | null>(null);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [removed, setRemoved] = useState<{title: string; before: Widget[]} | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const gridRef = useRef<HTMLDivElement>(null);
  const beforeEdit = useRef(INITIAL);
  const nextId = useRef(1);
  const lastTarget = useRef<string | null>(null);
  const places = useRef(new Map<string, {left: number; top: number}>());

  const points = useMemo(() => buildPoints(range, category), [range, category]);

  // FLIP: when the order or a width changes, each widget glides from where it
  // was. offsetLeft/offsetTop ignore the transforms already in flight.
  useLayoutEffect(() => {
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = new Map<string, {left: number; top: number}>();
    gridRef.current?.querySelectorAll<HTMLElement>('[data-widget]').forEach(element => {
      const id = element.dataset.widget ?? '';
      const place = {left: element.offsetLeft, top: element.offsetTop};
      const before = places.current.get(id);
      next.set(id, place);
      if (before == null || isCalm) return;
      const dx = before.left - place.left;
      const dy = before.top - place.top;
      if (dx === 0 && dy === 0) return;
      element.animate(
        [{transform: \`translate(\${dx}px, \${dy}px)\`}, {transform: 'translate(0, 0)'}],
        {duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)'},
      );
    });
    places.current = next;
  }, [widgets, columns]);

  useEffect(() => {
    if (removed == null) return;
    const timer = setTimeout(() => setRemoved(null), 6000);
    return () => clearTimeout(timer);
  }, [removed]);

  const spanFor = (widget: Widget): number => {
    if (columns === 12) return widget.span;
    if (columns === 6) return widget.span <= 3 && isMetric(widget.kind) ? 3 : 6;
    return isMetric(widget.kind) ? 1 : 2;
  };

  const move = (id: string, to: number) =>
    setWidgets(current => {
      const from = current.findIndex(w => w.id === id);
      const target = Math.min(current.length - 1, Math.max(0, to));
      if (from < 0 || from === target) return current;
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(target, 0, item);
      return next;
    });
  const resize = (id: string, span: number) =>
    setWidgets(current =>
      current.map(w =>
        w.id === id ? {...w, span: Math.min(12, Math.max(minSpan(w.kind), span))} : w,
      ),
    );

  const gripProps = (widget: Widget, index: number) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      lastTarget.current = null;
      setHeldId(widget.id);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (heldId !== widget.id) return;
      const over = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map(element => element.closest<HTMLElement>('[data-widget]')?.dataset.widget)
        .find(id => id != null);
      if (over == null) return;
      if (over === widget.id) {
        // Still gliding past the pointer does not count as settling under it.
        const held = event.currentTarget.closest('[data-widget]');
        if (held?.getAnimations().length === 0) lastTarget.current = null;
        return;
      }
      // One swap per widget entered; otherwise unequal widths would flicker.
      if (over === lastTarget.current) return;
      lastTarget.current = over;
      move(widget.id, widgets.findIndex(w => w.id === over));
    },
    onPointerUp: () => setHeldId(null),
    onPointerCancel: () => setHeldId(null),
    onKeyDown: (event: KeyboardEvent) => {
      const step = {ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1}[event.key];
      if (step == null) return;
      event.preventDefault();
      move(widget.id, index + step);
      const place = Math.min(widgets.length, Math.max(1, index + step + 1));
      setAnnouncement(\`\${widget.title} moved to position \${place} of \${widgets.length}\`);
    },
  });

  const edgeProps = (widget: Widget) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setSizingId(widget.id);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => {
      const grid = gridRef.current;
      const element = event.currentTarget.closest<HTMLElement>('[data-widget]');
      if (sizingId !== widget.id || grid == null || element == null) return;
      const track = (grid.clientWidth + 12) / 12;
      const left = grid.getBoundingClientRect().left + element.offsetLeft;
      const room = 12 - Math.round(element.offsetLeft / track);
      resize(widget.id, Math.min(room, Math.round((event.clientX - left + 12) / track)));
    },
    onPointerUp: () => setSizingId(null),
    onPointerCancel: () => setSizingId(null),
    onKeyDown: (event: KeyboardEvent) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (step === 0) return;
      event.preventDefault();
      resize(widget.id, widget.span + step);
      setAnnouncement(\`\${widget.title} width changed\`);
    },
  });

  const newId = (kind: Kind) => \`\${kind}-\${nextId.current++}\`;
  const add = (kind: Kind) => {
    setWidgets(current => [...current, makeWidget(kind, newId(kind))]);
    setAnnouncement(\`\${LIBRARY[kind].title} added\`);
  };
  const duplicate = (widget: Widget) => {
    const copy = {...widget, id: newId(widget.kind), title: \`\${widget.title} copy\`};
    setWidgets(current => current.flatMap(w => (w.id === widget.id ? [w, copy] : [w])));
  };
  const remove = (widget: Widget) => {
    setRemoved({title: widget.title, before: widgets});
    setWidgets(widgets.filter(w => w.id !== widget.id));
  };
  const reorder = (name: string) => {
    const product = PRODUCTS.find(p => p.name === name);
    setReordered(current => [...current, name]);
    setActivity(current => [
      {
        id: \`reorder-\${name}\`,
        kind: 'stock',
        text: \`Reordered \${name}\`,
        detail: '100 units from the supplier',
        when: 'now',
        category: product?.category ?? '',
      },
      ...current,
    ]);
  };

  const data: StoreData = {range, points, category, setCategory, reordered, reorder, activity};
  const settings = widgets.find(w => w.id === settingsId);
  const categoryName = CATEGORIES.find(c => c.id === category)?.name;

  const menuFor = (widget: Widget) => [
    {
      label: 'Settings',
      icon: <Icon icon={Settings2Icon} size="sm" />,
      onClick: () => setSettingsId(widget.id),
    },
    {
      label: 'Duplicate',
      icon: <Icon icon={CopyIcon} size="sm" />,
      onClick: () => duplicate(widget),
    },
    {type: 'divider' as const},
    {
      label: 'Remove',
      icon: <Icon icon={Trash2Icon} size="sm" />,
      variant: 'destructive' as const,
      onClick: () => remove(widget),
    },
  ];

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <StoreMark />
              <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}} xstyle={s.title}>
                {isEditing ? 'Editing layout' : 'Harbor Goods'}
              </Heading>
              {!isEditing && (
                <div {...stylex.props(s.range)}>
                  <SegmentedControl
                    label="Date range"
                    layout={isPhone ? 'fill' : 'hug'}
                    value={range}
                    onChange={value => setRange(value as Range)}>
                    {RANGES.map(r => (
                      <SegmentedControlItem key={r.value} value={r.value} label={r.label} />
                    ))}
                  </SegmentedControl>
                </div>
              )}
              <div {...stylex.props(s.actions)}>
                {isEditing ? (
                  <>
                    <Button
                      label="Discard"
                      variant="ghost"
                      onClick={() => {
                        setWidgets(beforeEdit.current);
                        setRemoved(null);
                        setIsEditing(false);
                      }}
                    />
                    <Button
                      label="Add widget"
                      isIconOnly={isPhone}
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      onClick={() => setIsLibraryOpen(true)}
                    />
                    <Button
                      label="Done"
                      variant="primary"
                      icon={<Icon icon={CheckIcon} size="sm" />}
                      onClick={() => setIsEditing(false)}
                    />
                  </>
                ) : (
                  <Button
                    label="Edit layout"
                    icon={<Icon icon={LayoutDashboardIcon} size="sm" />}
                    onClick={() => {
                      beforeEdit.current = widgets;
                      setIsEditing(true);
                    }}
                  />
                )}
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              {categoryName != null && (
                <div {...stylex.props(s.filterBar)}>
                  Showing only
                  <Token size="sm" label={categoryName} onRemove={() => setCategory(null)} />
                </div>
              )}
              {widgets.length === 0 ? (
                <div {...stylex.props(s.emptyBoard)}>
                  <EmptyState
                    icon={<Icon icon={LayoutDashboardIcon} size="lg" />}
                    title="No widgets"
                    description="Add a widget to start this dashboard again."
                    actions={
                      <Button
                        label="Add widget"
                        variant="primary"
                        onClick={() => setIsLibraryOpen(true)}
                      />
                    }
                  />
                </div>
              ) : (
                <div {...stylex.props(s.board)}>
                  {isEditing && (
                    <div aria-hidden="true" {...stylex.props(s.guides)}>
                      {Array.from({length: columns}, (_, i) => (
                        <span key={i} {...stylex.props(s.guide)} />
                      ))}
                    </div>
                  )}
                  <div ref={gridRef} {...stylex.props(s.grid)}>
                    {widgets.map((widget, index) => (
                      <section
                        key={widget.id}
                        data-widget={widget.id}
                        aria-label={widget.title}
                        {...stylex.props(
                          s.widget,
                          isEditing && s.widgetEditing,
                          (heldId === widget.id || sizingId === widget.id) && s.widgetHeld,
                        )}
                        style={{
                          gridColumn: \`span \${spanFor(widget)}\`,
                          gridRow: \`span \${isMetric(widget.kind) ? 1 : 2}\`,
                        }}>
                        <div {...stylex.props(s.widgetHead)}>
                          {isEditing && (
                            <button
                              type="button"
                              aria-label={\`Move \${widget.title}. Drag, or use the arrow keys.\`}
                              {...gripProps(widget, index)}
                              {...stylex.props(s.grip)}>
                              <GripVerticalIcon size={16} aria-hidden="true" />
                            </button>
                          )}
                          <Heading level={2} xstyle={s.widgetTitle}>
                            {widget.title}
                          </Heading>
                          <MoreMenu
                            size="sm"
                            label={\`\${widget.title} options\`}
                            items={menuFor(widget)}
                          />
                        </div>
                        <div {...stylex.props(s.body)}>
                          <WidgetBody widget={widget} data={data} />
                        </div>
                        {isEditing && (
                          <button
                            type="button"
                            aria-label={\`Width of \${widget.title}, \${widget.span} of 12 columns. Drag, or use the arrow keys.\`}
                            {...edgeProps(widget)}
                            {...stylex.props(s.edge)}>
                            <span {...stylex.props(s.edgeBar)} />
                          </button>
                        )}
                        {sizingId === widget.id && (
                          <span {...stylex.props(s.sizeTag)}>{widget.span} of 12</span>
                        )}
                      </section>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />

      <Drawer
        isOpen={isLibraryOpen}
        onOpenChange={setIsLibraryOpen}
        width={isPhone ? 340 : 400}
        padding={0}
        label="Add widget">
        <div {...stylex.props(s.drawerHead)}>
          <DrawerHeader title="Add widget" onOpenChange={setIsLibraryOpen} />
        </div>
        <div {...stylex.props(s.drawerList)}>
          {(Object.keys(LIBRARY) as Kind[]).map(kind => {
            const count = widgets.filter(w => w.kind === kind).length;
            return (
              <div key={kind} {...stylex.props(s.libraryRow)}>
                <LibraryPreview kind={kind} />
                <span style={{minWidth: 0}}>
                  <span {...stylex.props(s.strong)}>{LIBRARY[kind].title}</span>
                  <br />
                  <span {...stylex.props(s.small)}>
                    {count > 0 ? 'On the dashboard' : LIBRARY[kind].about}
                  </span>
                </span>
                <Button
                  label={\`Add \${LIBRARY[kind].title}\`}
                  size="sm"
                  variant={count > 0 ? 'ghost' : 'secondary'}
                  onClick={() => add(kind)}>
                  Add
                </Button>
              </div>
            );
          })}
        </div>
      </Drawer>

      {settings != null && (
        <SettingsDialog
          key={settings.id}
          widget={settings}
          onClose={() => setSettingsId(null)}
          onSave={next => {
            setWidgets(current => current.map(w => (w.id === next.id ? next : w)));
            setSettingsId(null);
          }}
        />
      )}

      {removed != null && (
        <div role="status" {...stylex.props(s.snack)}>
          {removed.title} removed
          <Button
            label="Undo"
            size="sm"
            variant="ghost"
            onClick={() => {
              setWidgets(removed.before);
              setRemoved(null);
            }}
          />
        </div>
      )}
      <div aria-live="polite" {...stylex.props(s.srOnly)}>
        {announcement}
      </div>
    </div>
  );
}
`;export{e as default};