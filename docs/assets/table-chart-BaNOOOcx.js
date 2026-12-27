var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file table-chart.tsx
 * @input Deterministic fixtures only: eight products at one outdoor store,
 *   twelve weeks of unit sales this year and last, with fixed prices and
 *   costs. Revenue, profit, shares, and changes are derived from the units.
 * @output Sales workbench: metric tabs that double as a live summary strip, an
 *   interactive SVG line chart, and a sortable product table. Chart and table
 *   share one hover, one set of pinned products, and one week cursor.
 * @position Page template; emitted by \`astryx template table-chart\`
 *
 * Frame: LayoutHeader (store, category filter, last-year switch) |
 * LayoutContent, one scroll region stacking summary strip, chart, and table.
 *
 * Linked-interaction contract:
 * - Hovering a row, a line, or a line's label lights up the same product in
 *   all three places. Clicking any of them pins it for comparison.
 * - Pointing at the chart (or arrow keys on it) moves the week cursor; the
 *   table's week column reads out that week for every product.
 * - The metric tabs re-plot the chart, move the share column to that metric,
 *   and carry the sort along. The strip totals whatever is highlighted.
 * - Category and search narrow the chart, the table, and the strip together.
 *
 * Responsive contract:
 * - > 1100px: every column, with product names labelled at the line ends.
 * - 721-1100px: the sparkline and the two inactive metrics drop.
 * - <= 720px: product, active metric, and change only; line-end labels go
 *   and the tooltip names the lines. Rows grow to 52px.
 *
 * Styling: StyleX over Astryx tokens. light-dark() pairs live in SCHEME as
 * inline custom properties, because the StyleX CSS pass downlevels them.
 */

import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {ArrowDownIcon, ArrowUpIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= SCHEME =============

const SCHEME = {
  '--tk-brand': 'light-dark(#C2410C, #FF9A6B)',
  '--tk-on-brand': 'light-dark(#FFFFFF, #2B1006)',
  '--tk-up': 'light-dark(#177A35, #62CF80)',
  '--tk-down': 'light-dark(#C4263A, #FF8A94)',
  '--tk-grid': 'light-dark(#E6EBF0, #303236)',
  '--tk-s1': 'light-dark(#2563EB, #78A9FF)',
  '--tk-s2': 'light-dark(#DB5A00, #FF9C52)',
  '--tk-s3': 'light-dark(#7C3AED, #B79BFF)',
  '--tk-s4': 'light-dark(#C4287F, #FF85C4)',
  '--tk-s5': 'light-dark(#0B8488, #3FD0CB)',
  '--tk-s6': 'light-dark(#2B8A3E, #66D17F)',
  '--tk-s7': 'light-dark(#9A7200, #EBC23C)',
  '--tk-s8': 'light-dark(#5B6B7D, #A9B6C5)',
} as CSSProperties;

const PHONE = '@media (max-width: 720px)';
const MEDIUM = '@media (max-width: 1100px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type Category = 'Camp' | 'Hike' | 'Apparel';
type Metric = 'revenue' | 'units' | 'profit';

const METRICS: {id: Metric; label: string}[] = [
  {id: 'revenue', label: 'Revenue'},
  {id: 'units', label: 'Units'},
  {id: 'profit', label: 'Gross profit'},
];

/** Twelve retail weeks, named by their Monday. */
const WEEKS = [
  'Mar 30', 'Apr 6', 'Apr 13', 'Apr 20', 'Apr 27', 'May 4',
  'May 11', 'May 18', 'May 25', 'Jun 1', 'Jun 8', 'Jun 15',
];
const LAST_WEEK = WEEKS.length - 1;

interface Product {
  id: string;
  name: string;
  category: Category;
  price: number;
  cost: number;
  color: string;
  units: number[];
  lastYear: number[];
}

const PRODUCTS: Product[] = [
  {
    id: 'tent', name: 'Alpine 2P Tent', category: 'Camp', price: 289, cost: 168, color: 'var(--tk-s1)',
    units: [6, 7, 7, 9, 9, 11, 10, 13, 17, 18, 21, 24],
    lastYear: [5, 6, 6, 7, 8, 8, 9, 10, 12, 13, 15, 16],
  },
  {
    id: 'pack', name: 'Ridgeline 65L Pack', category: 'Hike', price: 189, cost: 104, color: 'var(--tk-s3)',
    units: [10, 12, 11, 13, 14, 13, 16, 15, 18, 17, 20, 22],
    lastYear: [11, 12, 12, 13, 13, 14, 15, 15, 17, 18, 18, 19],
  },
  {
    id: 'shell', name: 'Cascade Rain Shell', category: 'Apparel', price: 129, cost: 58, color: 'var(--tk-s2)',
    units: [31, 33, 30, 28, 24, 25, 21, 18, 16, 14, 12, 11],
    lastYear: [27, 28, 27, 26, 25, 23, 21, 19, 17, 16, 15, 13],
  },
  {
    id: 'down', name: 'Ember Down Jacket', category: 'Apparel', price: 179, cost: 92, color: 'var(--tk-s4)',
    units: [19, 17, 16, 14, 12, 10, 9, 7, 6, 5, 4, 4],
    lastYear: [21, 20, 18, 15, 13, 12, 10, 9, 8, 6, 6, 5],
  },
  {
    id: 'poles', name: 'Summit Trek Poles', category: 'Hike', price: 79, cost: 33, color: 'var(--tk-s5)',
    units: [12, 14, 15, 17, 18, 20, 19, 23, 24, 26, 28, 31],
    lastYear: [12, 13, 15, 15, 17, 18, 19, 20, 22, 22, 24, 25],
  },
  {
    id: 'chair', name: 'Basecamp Chair', category: 'Camp', price: 59, cost: 27, color: 'var(--tk-s6)',
    units: [8, 10, 11, 14, 15, 17, 21, 24, 28, 33, 36, 41],
    lastYear: [7, 8, 10, 11, 13, 14, 17, 19, 21, 24, 26, 28],
  },
  {
    id: 'filter', name: 'Torrent Water Filter', category: 'Camp', price: 45, cost: 19, color: 'var(--tk-s7)',
    units: [7, 8, 10, 9, 11, 13, 12, 16, 18, 21, 24, 27],
    lastYear: [8, 9, 10, 11, 12, 14, 14, 16, 19, 21, 23, 26],
  },
  {
    id: 'lamp', name: 'Lumen 400 Headlamp', category: 'Hike', price: 39, cost: 15, color: 'var(--tk-s8)',
    units: [21, 22, 20, 24, 26, 24, 28, 27, 31, 33, 36, 38],
    lastYear: [20, 21, 22, 23, 24, 25, 26, 27, 29, 30, 31, 33],
  },
];

const UNIT_VALUE: Record<Metric, (product: Product) => number> = {
  revenue: product => product.price,
  units: () => 1,
  profit: product => product.price - product.cost,
};

const seriesOf = (product: Product, metric: Metric, year: 'units' | 'lastYear' = 'units') =>
  product[year].map(units => units * UNIT_VALUE[metric](product));
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const totalOf = (products: Product[], metric: Metric, year?: 'units' | 'lastYear') =>
  sum(products.map(product => sum(seriesOf(product, metric, year))));
const change = (now: number, before: number) => (before === 0 ? 0 : (now - before) / before);

function format(value: number, metric: Metric) {
  const text = Math.round(value).toLocaleString('en-US');
  return metric === 'units' ? text : \`$\${text}\`;
}

function formatTick(value: number, metric: Metric) {
  if (metric === 'units' || value === 0) {
    return format(value, metric);
  }
  return value >= 1000 ? \`$\${value / 1000}k\` : \`$\${value}\`;
}

const formatChange = (value: number) =>
  \`\${value > 0 ? '+' : value < 0 ? '−' : ''}\${Math.abs(value * 100).toFixed(1)}%\`;

/** Round axis steps: 1, 2, 2.5, or 5 times a power of ten. */
function axisTicks(max: number) {
  const rough = max / 5;
  const power = 10 ** Math.floor(Math.log10(rough || 1));
  const step = ([1, 2, 2.5, 5, 10].find(m => m * power >= rough) ?? 10) * power;
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({length: count + 1}, (_unused, i) => i * step);
}

/** Push line-end labels apart so none overlap, staying inside the plot. */
function spreadLabels(ends: {id: string; y: number}[], gap: number, top: number, bottom: number) {
  const placed = [...ends].sort((a, b) => a.y - b.y).map(end => ({...end}));
  for (let i = 0; i < placed.length; i++) {
    placed[i].y = Math.max(placed[i].y, i === 0 ? top : placed[i - 1].y + gap);
  }
  for (let i = placed.length - 1; i >= 0; i--) {
    placed[i].y = Math.min(placed[i].y, i === placed.length - 1 ? bottom : placed[i + 1].y - gap);
  }
  return new Map(placed.map(({id, y}) => [id, y]));
}

// ============= STYLES =============

const s = stylex.create({
  root: {
    // A definite height, so Layout height="fill" fills the viewport.
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-3)',
  },
  identity: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    flexGrow: 1,
    minWidth: 0,
    width: {default: 'auto', [PHONE]: '100%'},
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-3)',
    width: {default: 'auto', [PHONE]: '100%'},
  },
  meta: {
    fontSize: 12.5,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  up: {color: 'var(--tk-up)'},
  down: {color: 'var(--tk-down)'},
  // ---- summary strip ----
  strip: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(3, minmax(0, 1fr)) minmax(0, 1.2fr)',
      [PHONE]: 'repeat(3, minmax(0, 1fr))',
    },
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  stat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    minWidth: 0,
    paddingBlock: {default: 14, [PHONE]: 12},
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-1)',
    borderWidth: 0,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    textAlign: 'start',
  },
  metric: {
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  metricOn: {boxShadow: 'inset 0 -2px 0 var(--tk-brand)'},
  statLabel: {fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  statLabelOn: {color: 'var(--color-text-primary)'},
  statValue: {
    fontSize: {default: 24, [PHONE]: 19},
    lineHeight: {default: '30px', [PHONE]: '25px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },
  statNote: {display: 'flex', flexWrap: 'wrap', columnGap: 5},
  lastMetric: {borderInlineEndWidth: {default: 1, [PHONE]: 0}},
  best: {display: {default: 'flex', [PHONE]: 'none'}, borderInlineEndWidth: 0},
  // ---- chart ----
  chartSection: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  scope: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    minHeight: 28,
    paddingBlockStart: 12,
    paddingInline: 'var(--spacing-4)',
  },
  pin: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingInlineStart: 10,
    paddingInlineEnd: 7,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  dot: {width: 8, height: 8, borderRadius: '50%', flexShrink: 0},
  clear: {
    height: 26,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontSize: 12.5,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  plot: {position: 'relative', width: '100%'},
  svg: {
    display: 'block',
    width: '100%',
    overflow: 'visible',
    cursor: 'crosshair',
    touchAction: 'pan-y',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  axisText: {
    fontSize: 11.5,
    fill: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  axisOn: {fill: 'var(--color-text-primary)', fontWeight: 600},
  series: {
    transitionProperty: 'opacity, stroke-width',
    transitionDuration: {default: '140ms', [REDUCED]: '0s'},
  },
  endLabel: {
    fontSize: 12,
    fill: 'var(--color-text-primary)',
    cursor: 'pointer',
    transitionProperty: 'opacity',
    transitionDuration: {default: '140ms', [REDUCED]: '0s'},
  },
  endLabelOn: {fontWeight: 600},
  tooltip: {
    position: 'absolute',
    top: 12,
    zIndex: 2,
    pointerEvents: 'none',
    width: 'max-content',
    minWidth: 190,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 12.5,
    fontVariantNumeric: 'tabular-nums',
  },
  tipTitle: {fontWeight: 600, marginBlockEnd: 6},
  tipRow: {display: 'grid', gridTemplateColumns: '8px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 8, lineHeight: '20px'},
  tipValue: {textAlign: 'end', paddingInlineStart: 12},
  tipOn: {fontWeight: 600},
  // ---- table ----
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    paddingBlock: 10,
    paddingInline: 'var(--spacing-4)',
  },
  search: {width: {default: 240, [PHONE]: 180}},
  table: {width: '100%', borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed'},
  th: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    height: 34,
    padding: 0,
    paddingInline: 10,
    textAlign: 'end',
    fontWeight: 500,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 -1px 0 var(--color-border), inset 0 1px 0 var(--color-border)',
  },
  td: {
    height: {default: 42, [PHONE]: 54},
    padding: 0,
    paddingInline: 10,
    textAlign: 'end',
    fontSize: 13.5,
    fontWeight: 400,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
    boxShadow: 'inset 0 -1px 0 var(--color-border)',
  },
  start: {textAlign: 'start'},
  first: {
    paddingInlineStart: 'var(--spacing-4)',
    textAlign: 'start',
    color: 'var(--color-text-primary)',
  },
  last: {paddingInlineEnd: 'var(--spacing-4)'},
  active: {color: 'var(--color-text-primary)', fontWeight: 600},
  // Width per column; the product column takes what is left.
  wSpark: {width: 132, display: {default: 'table-cell', [MEDIUM]: 'none'}},
  wWeek: {width: 124, display: {default: 'table-cell', [PHONE]: 'none'}},
  wMetric: {width: {default: 118, [PHONE]: 92}},
  wIdle: {display: {default: 'table-cell', [MEDIUM]: 'none'}},
  wShare: {width: 176, display: {default: 'table-cell', [PHONE]: 'none'}},
  wChange: {width: {default: 128, [PHONE]: 92}},
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 26,
    paddingInline: 6,
    marginInline: -6,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontSize: 12,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  sortOn: {color: 'var(--color-text-primary)'},
  plainHead: {fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)'},
  row: {cursor: 'pointer'},
  product: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    height: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontSize: 13.5,
    textAlign: 'start',
    cursor: 'pointer',
    minWidth: 0,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  productText: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: {default: 'baseline', [PHONE]: 'flex-start'},
    columnGap: 8,
    minWidth: 0,
  },
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%'},
  strong: {fontWeight: 600},
  share: {display: 'flex', alignItems: 'center', gap: 10},
  track: {flexGrow: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--color-overlay-pressed)'},
  fill: {
    height: '100%',
    borderRadius: 3,
    transitionProperty: 'width',
    transitionDuration: {default: '220ms', [REDUCED]: '0s'},
  },
  shareText: {width: 40, textAlign: 'end', fontSize: 12.5},
  spark: {display: 'block', overflow: 'visible'},
  total: {height: 44, fontWeight: 600, color: 'var(--color-text-primary)', boxShadow: 'none'},
  hidden: {
    position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap',
  },
  empty: {paddingBlock: 48},
});

// ============= GLYPHS =============

/** Brand mark: a lighthouse lamp and its beam. */
function BeaconMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="32" height="32" rx="9" fill="var(--tk-brand)" />
      <path d="M16.5 10.5 27 6v9z" fill="var(--tk-on-brand)" opacity=".5" />
      <path d="M9.6 14.6h6.2l1.6 10.4H8z" fill="var(--tk-on-brand)" />
      <rect x="9.2" y="7.6" width="7" height="5.4" rx="1.6" fill="var(--tk-on-brand)" />
    </svg>
  );
}

/** Series key that is also the pin state: a line through a hollow or solid dot. */
function SeriesKey({color, isPinned}: {color: string; isPinned: boolean}) {
  return (
    <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M1 7h20" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle cx="11" cy="7" r="4.2" fill={isPinned ? color : 'var(--color-background-surface)'} stroke={color} strokeWidth="2" />
    </svg>
  );
}

const linePath = (points: [number, number][]) =>
  points.map(([x, y], i) => \`\${i === 0 ? 'M' : 'L'}\${x.toFixed(1)} \${y.toFixed(1)}\`).join('');

/** Row sparkline with the shared week cursor on it. */
function Sparkline({product, metric, week}: {product: Product; metric: Metric; week: number}) {
  const values = seriesOf(product, metric);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values.map((value, i): [number, number] => [
    2 + (i / LAST_WEEK) * 104,
    21 - ((value - min) / (max - min || 1)) * 18,
  ]);
  return (
    <svg {...stylex.props(s.spark)} width="108" height="24" aria-hidden="true">
      <path d={linePath(points)} fill="none" stroke={product.color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={points[week][0]} cy={points[week][1]} r="2.8" fill={product.color} stroke="var(--color-background-surface)" strokeWidth="1.4" />
    </svg>
  );
}

function Change({value}: {value: number}) {
  return (
    <span {...stylex.props(value > 0 ? s.up : value < 0 ? s.down : null)}>{formatChange(value)}</span>
  );
}

// ============= CHART =============

interface SalesChartProps {
  products: Product[];
  metric: Metric;
  lit: ReadonlySet<string>;
  hoverId: string | null;
  week: number | null;
  hasLastYear: boolean;
  isPhone: boolean;
  onHover: (id: string | null) => void;
  onWeek: (week: number | null) => void;
  onPin: (id: string) => void;
}

function SalesChart(props: SalesChartProps) {
  const {products, metric, lit, hoverId, week, hasLastYear, isPhone, onHover, onWeek, onPin} = props;
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1200);
  const gradientId = useId();

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) {
      return undefined;
    }
    const measure = () => setWidth(frame.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const height = isPhone ? 236 : 284;
  const pad = {top: 16, right: isPhone ? 18 : 164, bottom: 30, left: 54};
  const bottom = height - pad.bottom;
  const plotWidth = Math.max(80, width - pad.left - pad.right);

  const drawn = products.map(product => ({
    product,
    now: seriesOf(product, metric),
    before: seriesOf(product, metric, 'lastYear'),
  }));
  // Last year counts toward the scale even when hidden, so the switch never
  // makes the lines jump.
  const ticks = axisTicks(Math.max(1, ...drawn.flatMap(({now, before}) => [...now, ...before])));
  const top = ticks[ticks.length - 1];
  const x = (i: number) => pad.left + (i / LAST_WEEK) * plotWidth;
  const y = (value: number) => bottom - (value / top) * (bottom - pad.top);
  const pointsOf = (values: number[]) => values.map((value, i): [number, number] => [x(i), y(value)]);

  const hasLit = lit.size > 0;
  const isLit = (id: string) => !hasLit || lit.has(id);
  // Paint lit lines last so they sit on top.
  const ordered = [...drawn].sort((a, b) => Number(lit.has(a.product.id)) - Number(lit.has(b.product.id)));
  const labelY = spreadLabels(
    drawn.map(({product, now}) => ({id: product.id, y: y(now[LAST_WEEK])})),
    17,
    pad.top,
    bottom,
  );

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    if (px > pad.left + plotWidth + 12) {
      onWeek(null);
      return;
    }
    const i = Math.min(LAST_WEEK, Math.max(0, Math.round(((px - pad.left) / plotWidth) * LAST_WEEK)));
    onWeek(i);
    let nearest: {id: string; distance: number} | null = null;
    // Measure against the line itself, not only its weekly points.
    const at = Math.min(LAST_WEEK, Math.max(0, ((px - pad.left) / plotWidth) * LAST_WEEK));
    const lower = Math.floor(at);
    for (const {product, now} of drawn) {
      const next = now[Math.min(LAST_WEEK, lower + 1)];
      const distance = Math.abs(y(now[lower] + (next - now[lower]) * (at - lower)) - py);
      if (distance < 16 && (nearest === null || distance < nearest.distance)) {
        nearest = {id: product.id, distance};
      }
    }
    onHover(nearest?.id ?? null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const from = week ?? LAST_WEEK;
    const to: Record<string, number> = {
      ArrowLeft: from - 1, ArrowRight: week === null ? LAST_WEEK : from + 1, Home: 0, End: LAST_WEEK,
    };
    if (event.key in to) {
      event.preventDefault();
      onWeek(Math.min(LAST_WEEK, Math.max(0, to[event.key])));
    } else if (event.key === 'Escape') {
      onWeek(null);
    }
  };

  const tip = week === null ? [] : drawn
    .filter(({product}) => isLit(product.id))
    .sort((a, b) => b.now[week] - a.now[week]);
  const isTipLeft = week !== null && x(week) > width * 0.55;

  return (
    <div ref={frameRef} {...stylex.props(s.plot)}>
      <svg
        {...stylex.props(s.svg)}
        height={height}
        role="slider"
        tabIndex={0}
        aria-label="Week shown in the table"
        aria-valuemin={1}
        aria-valuemax={WEEKS.length}
        aria-valuenow={(week ?? LAST_WEEK) + 1}
        aria-valuetext={\`Week of \${WEEKS[week ?? LAST_WEEK]}\`}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerMove}
        onPointerLeave={() => {
          onHover(null);
          onWeek(null);
        }}
        onClick={() => {
          if (hoverId !== null) {
            onPin(hoverId);
          }
        }}
        onKeyDown={onKeyDown}
        onBlur={() => onWeek(null)}>
        <defs>
          {products.map(product => (
            <linearGradient key={product.id} id={\`\${gradientId}-\${product.id}\`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={product.color} stopOpacity=".18" />
              <stop offset="1" stopColor={product.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {ticks.map(tick => (
          <g key={tick}>
            <path d={\`M\${pad.left} \${y(tick)}H\${pad.left + plotWidth}\`} stroke="var(--tk-grid)" />
            <text {...stylex.props(s.axisText)} x={pad.left - 10} y={y(tick) + 4} textAnchor="end">
              {formatTick(tick, metric)}
            </text>
          </g>
        ))}
        {WEEKS.map((label, i) =>
          i % (isPhone ? 3 : 1) === (isPhone ? 2 : 0) || i === week ? (
            <text
              key={label}
              {...stylex.props(s.axisText, i === week && s.axisOn)}
              x={x(i)}
              y={bottom + 20}
              opacity={isPhone && week !== null && i !== week && Math.abs(i - week) < 3 ? 0 : 1}
              textAnchor={isPhone && i === LAST_WEEK ? 'end' : 'middle'}>
              {label}
            </text>
          ) : null,
        )}

        {week === null ? null : (
          <path d={\`M\${x(week)} \${pad.top - 6}V\${bottom}\`} stroke="var(--color-text-secondary)" strokeDasharray="3 3" />
        )}

        {ordered.map(({product, now, before}) => {
          const isOn = isLit(product.id);
          const isStrong = hasLit && isOn;
          const points = pointsOf(now);
          return (
            <g key={product.id} {...stylex.props(s.series)} opacity={isOn ? 1 : 0.2}>
              {isStrong && lit.size <= 2 ? (
                <path
                  d={\`\${linePath(points)}L\${x(LAST_WEEK)} \${bottom}L\${x(0)} \${bottom}Z\`}
                  fill={\`url(#\${gradientId}-\${product.id})\`}
                />
              ) : null}
              {hasLastYear && isStrong ? (
                <path
                  d={linePath(pointsOf(before))}
                  fill="none"
                  stroke={product.color}
                  strokeWidth="1.5"
                  strokeDasharray="1 5"
                  strokeLinecap="round"
                />
              ) : null}
              <path
                {...stylex.props(s.series)}
                d={linePath(points)}
                fill="none"
                stroke={product.color}
                strokeWidth={isStrong ? 2.75 : 1.75}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <circle
                cx={x(week ?? LAST_WEEK)}
                cy={points[week ?? LAST_WEEK][1]}
                r={isStrong ? 4.5 : 3}
                fill={product.color}
                stroke="var(--color-background-surface)"
                strokeWidth="2"
              />
            </g>
          );
        })}

        {isPhone ? null : drawn.map(({product, now}) => {
          const endY = y(now[LAST_WEEK]);
          const textY = labelY.get(product.id) ?? endY;
          const startX = x(LAST_WEEK) + 8;
          return (
            <g
              key={product.id}
              opacity={isLit(product.id) ? 1 : 0.55}
              onPointerEnter={() => onHover(product.id)}
              onPointerMove={event => event.stopPropagation()}>
              <path d={\`M\${startX} \${endY}L\${startX + 10} \${textY}\`} stroke={product.color} strokeWidth="1.2" fill="none" />
              <rect x={startX + 8} y={textY - 8.5} width={pad.right - 18} height="17" fill="transparent" />
              <text
                {...stylex.props(s.endLabel, lit.has(product.id) && s.endLabelOn)}
                x={startX + 15}
                y={textY + 4}>
                {product.name}
              </text>
            </g>
          );
        })}
      </svg>

      {week === null || tip.length === 0 ? null : (
        <div
          {...stylex.props(s.tooltip)}
          style={isTipLeft ? {right: width - x(week) + 14} : {left: x(week) + 14}}>
          <div {...stylex.props(s.tipTitle)}>Week of {WEEKS[week]}</div>
          {tip.map(({product, now}) => (
            <div key={product.id} {...stylex.props(s.tipRow, product.id === hoverId && s.tipOn)}>
              <span {...stylex.props(s.dot)} style={{backgroundColor: product.color}} />
              <span>{product.name}</span>
              <span {...stylex.props(s.tipValue)}>{format(now[week], metric)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

type SortKey = 'name' | 'week' | Metric | 'share' | 'change';

export default function TableChartTemplate() {
  const [metric, setMetric] = useState<Metric>('revenue');
  const [category, setCategory] = useState<Category | 'All'>('All');
  const [query, setQuery] = useState('');
  const [hasLastYear, setHasLastYear] = useState(true);
  const [pinned, setPinned] = useState<readonly string[]>(['tent', 'shell']);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const [sort, setSort] = useState<{key: SortKey; isDescending: boolean}>({
    key: 'revenue',
    isDescending: true,
  });
  const isPhone = useMediaQuery('(max-width: 720px)');

  const visible = useMemo(
    () =>
      PRODUCTS.filter(
        product =>
          (category === 'All' || product.category === category) &&
          product.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [category, query],
  );
  const pins = visible.filter(product => pinned.includes(product.id));
  const lit = new Set(pins.map(product => product.id));
  if (hoverId !== null && visible.some(product => product.id === hoverId)) {
    lit.add(hoverId);
  }

  // The strip follows the row under the pointer, then the pins, then all.
  const hovered = visible.find(product => product.id === hoverId);
  const scope = hovered ? [hovered] : pins.length > 0 ? pins : visible;
  const scopeName = hovered
    ? hovered.name
    : pins.length === 1
      ? pins[0].name
      : pins.length > 1
        ? \`\${pins.length} pinned products\`
        : \`\${visible.length} products\`;

  const weekly = WEEKS.map((_label, i) => sum(scope.map(product => seriesOf(product, metric)[i])));
  const bestWeek = weekly.indexOf(Math.max(...weekly));
  const shownWeek = week ?? LAST_WEEK;
  const visibleTotal = totalOf(visible, metric);

  const rows = useMemo(() => {
    const valueOf = (product: Product): number => {
      switch (sort.key) {
        case 'week':
          return seriesOf(product, metric)[shownWeek];
        case 'share':
          return totalOf([product], metric);
        case 'change':
          return change(sum(product.units), sum(product.lastYear));
        case 'name':
          return 0;
        default:
          return totalOf([product], sort.key);
      }
    };
    const sign = sort.isDescending ? -1 : 1;
    return [...visible].sort(
      (a, b) =>
        (sort.key === 'name' ? a.name.localeCompare(b.name, 'en') : valueOf(a) - valueOf(b)) * sign,
    );
  }, [visible, sort, metric, shownWeek]);

  const pickMetric = (next: Metric) => {
    setMetric(next);
    setSort(prev => (METRICS.some(({id}) => id === prev.key) ? {...prev, key: next} : prev));
  };

  const togglePin = (id: string) =>
    setPinned(prev => (prev.includes(id) ? prev.filter(other => other !== id) : [...prev, id]));

  const clearFilters = () => {
    setQuery('');
    setCategory('All');
  };

  const sortHead = (key: SortKey, label: string, ...xstyle: stylex.StyleXStyles[]) => {
    const isOn = sort.key === key;
    return (
      <th
        key={key}
        scope="col"
        aria-sort={isOn ? (sort.isDescending ? 'descending' : 'ascending') : 'none'}
        {...stylex.props(s.th, ...xstyle)}>
        <button
          type="button"
          {...stylex.props(s.sort, isOn && s.sortOn)}
          onClick={() => setSort({key, isDescending: isOn ? !sort.isDescending : key !== 'name'})}>
          {label}
          {isOn ? (
            <Icon icon={sort.isDescending ? ArrowDownIcon : ArrowUpIcon} size="xsm" color="inherit" />
          ) : null}
        </button>
      </th>
    );
  };

  return (
    <div {...stylex.props(s.root)} style={SCHEME}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.identity)}>
                <BeaconMark />
                <div>
                  <Heading level={1} style={{fontSize: 17, lineHeight: '22px'}}>
                    Weekly sales
                  </Heading>
                  <div {...stylex.props(s.meta)}>Beacon Outfitters, Portland. Mar 30 to Jun 21</div>
                </div>
              </div>
              <div {...stylex.props(s.controls)}>
                <Switch
                  label="Last year"
                  size="sm"
                  value={hasLastYear}
                  onChange={setHasLastYear}
                />
                <SegmentedControl
                  label="Category"
                  value={category}
                  onChange={value => setCategory(value as Category | 'All')}
                  size={isPhone ? 'sm' : 'md'}>
                  <SegmentedControlItem label="All" value="All" />
                  <SegmentedControlItem label="Camp" value="Camp" />
                  <SegmentedControlItem label="Hike" value="Hike" />
                  <SegmentedControlItem label="Apparel" value="Apparel" />
                </SegmentedControl>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div role="radiogroup" aria-label={\`Metric, totals for \${scopeName}\`} {...stylex.props(s.strip)}>
              {METRICS.map(({id, label}) => {
                const now = totalOf(scope, id);
                const isOn = id === metric;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    {...stylex.props(s.stat, s.metric, id === 'profit' && s.lastMetric, isOn && s.metricOn)}
                    onClick={() => pickMetric(id)}>
                    <span {...stylex.props(s.statLabel, isOn && s.statLabelOn)}>{label}</span>
                    <span {...stylex.props(s.statValue)}>{format(now, id)}</span>
                    <span {...stylex.props(s.meta, s.statNote)}>
                      <Change value={change(now, totalOf(scope, id, 'lastYear'))} />
                      {isPhone ? null : 'from last year'}
                    </span>
                  </button>
                );
              })}
              <div {...stylex.props(s.stat, s.best)}>
                <span {...stylex.props(s.statLabel)}>Best week</span>
                <span {...stylex.props(s.statValue)}>{scope.length > 0 ? WEEKS[bestWeek] : '—'}</span>
                <span {...stylex.props(s.meta)}>
                  {scope.length > 0 ? \`\${format(weekly[bestWeek], metric)} from \${scopeName}\` : 'No products'}
                </span>
              </div>
            </div>

            {visible.length > 0 ? (
              <section aria-label="Weekly trend" {...stylex.props(s.chartSection)}>
                <div {...stylex.props(s.scope)}>
                  {pins.length === 0 ? (
                    <span {...stylex.props(s.meta)}>Pick a line or a row to compare products</span>
                  ) : (
                    <>
                      {pins.map(product => (
                        <button
                          key={product.id}
                          type="button"
                          aria-label={\`Unpin \${product.name}\`}
                          {...stylex.props(s.pin)}
                          onClick={() => togglePin(product.id)}>
                          <span {...stylex.props(s.dot)} style={{backgroundColor: product.color}} />
                          {product.name}
                          <Icon icon={XIcon} size="xsm" color="secondary" />
                        </button>
                      ))}
                      {pins.length > 1 ? (
                        <button type="button" {...stylex.props(s.clear)} onClick={() => setPinned([])}>
                          Clear
                        </button>
                      ) : null}
                      {hasLastYear && !isPhone ? (
                        <span {...stylex.props(s.meta)}>Dotted lines are last year</span>
                      ) : null}
                    </>
                  )}
                </div>
                <SalesChart
                  products={visible}
                  metric={metric}
                  lit={lit}
                  hoverId={hoverId}
                  week={week}
                  hasLastYear={hasLastYear}
                  isPhone={isPhone}
                  onHover={setHoverId}
                  onWeek={setWeek}
                  onPin={togglePin}
                />
              </section>
            ) : null}

            <section aria-label="Products">
              <div {...stylex.props(s.toolbar)}>
                <Heading level={2} style={{fontSize: 15, lineHeight: '20px'}}>
                  Products
                </Heading>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Find a product"
                    isLabelHidden
                    placeholder="Find a product"
                    value={query}
                    onChange={setQuery}
                    hasClear
                    size={isPhone ? 'lg' : 'sm'}
                    width="100%"
                    startIcon={<Icon icon={SearchIcon} size="sm" />}
                  />
                </div>
              </div>
              {rows.length === 0 ? (
                <div {...stylex.props(s.empty)}>
                  <EmptyState
                    icon={<Icon icon={SearchIcon} size="lg" />}
                    title={\`No \${category === 'All' ? 'products' : \`\${category.toLowerCase()} products\`} match “\${query.trim()}”\`}
                    description="Clear the search and category to see the whole store."
                    actions={<Button label="Show all products" variant="secondary" onClick={clearFilters} />}
                  />
                </div>
              ) : (
                <table {...stylex.props(s.table)}>
                  <thead>
                    <tr>
                      {sortHead('name', 'Product', s.first)}
                      <th scope="col" {...stylex.props(s.th, s.start, s.wSpark)}>
                        <span {...stylex.props(s.plainHead)}>12 weeks</span>
                      </th>
                      {sortHead('week', \`Week of \${WEEKS[shownWeek]}\`, s.wWeek)}
                      {METRICS.map(({id, label}) =>
                        isPhone && id !== metric
                          ? null
                          : sortHead(id, label, s.wMetric, id !== metric && s.wIdle),
                      )}
                      {sortHead('share', \`Share of \${metric === 'profit' ? 'profit' : metric}\`, s.start, s.wShare)}
                      {sortHead('change', isPhone ? 'Change' : 'From last year', s.wChange, s.last)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(product => {
                      const isPinned = pinned.includes(product.id);
                      const isHovered = product.id === hoverId;
                      const share = totalOf([product], metric) / visibleTotal;
                      const tint = isHovered ? 13 : isPinned ? 7 : 0;
                      return (
                        <tr
                          key={product.id}
                          {...stylex.props(s.row)}
                          style={{
                            backgroundColor: tint
                              ? \`color-mix(in oklab, \${product.color} \${tint}%, transparent)\`
                              : undefined,
                          }}
                          onClick={() => togglePin(product.id)}
                          onPointerEnter={event => {
                            if (event.pointerType === 'mouse') {
                              setHoverId(product.id);
                            }
                          }}
                          onPointerLeave={() => setHoverId(null)}>
                          <th scope="row" {...stylex.props(s.td, s.first)}>
                            <button
                              type="button"
                              aria-pressed={isPinned}
                              aria-label={\`Compare \${product.name} on the chart\`}
                              {...stylex.props(s.product)}
                              onFocus={() => setHoverId(product.id)}
                              onBlur={() => setHoverId(null)}
                              onClick={event => {
                                event.stopPropagation();
                                togglePin(product.id);
                              }}>
                              <SeriesKey color={product.color} isPinned={isPinned} />
                              <span {...stylex.props(s.productText)}>
                                <span {...stylex.props(s.ellipsis, isPinned && s.strong)}>{product.name}</span>
                                <span {...stylex.props(s.meta)}>
                                  {product.category}, \${product.price}
                                </span>
                              </span>
                            </button>
                          </th>
                          <td {...stylex.props(s.td, s.wSpark)}>
                            <Sparkline product={product} metric={metric} week={shownWeek} />
                          </td>
                          <td {...stylex.props(s.td, s.wWeek)}>
                            {format(seriesOf(product, metric)[shownWeek], metric)}
                          </td>
                          {METRICS.map(({id}) =>
                            isPhone && id !== metric ? null : (
                              <td key={id} {...stylex.props(s.td, s.wMetric, id === metric ? s.active : s.wIdle)}>
                                {format(totalOf([product], id), id)}
                              </td>
                            ),
                          )}
                          <td {...stylex.props(s.td, s.wShare)}>
                            <span {...stylex.props(s.share)}>
                              <span {...stylex.props(s.track)}>
                                <span
                                  {...stylex.props(s.fill)}
                                  style={{display: 'block', width: \`\${share * 100}%\`, backgroundColor: product.color}}
                                />
                              </span>
                              <span {...stylex.props(s.shareText)}>{(share * 100).toFixed(1)}%</span>
                            </span>
                          </td>
                          <td {...stylex.props(s.td, s.wChange, s.last)}>
                            <Change value={change(sum(product.units), sum(product.lastYear))} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" {...stylex.props(s.td, s.first, s.total)}>
                        Total
                      </th>
                      <td {...stylex.props(s.td, s.wSpark, s.total)} />
                      <td {...stylex.props(s.td, s.wWeek, s.total)}>
                        {format(sum(visible.map(product => seriesOf(product, metric)[shownWeek])), metric)}
                      </td>
                      {METRICS.map(({id}) =>
                        isPhone && id !== metric ? null : (
                          <td key={id} {...stylex.props(s.td, s.wMetric, id !== metric && s.wIdle, s.total)}>
                            {format(totalOf(visible, id), id)}
                          </td>
                        ),
                      )}
                      <td {...stylex.props(s.td, s.wShare, s.total)} />
                      <td {...stylex.props(s.td, s.wChange, s.last, s.total)}>
                        <Change value={change(totalOf(visible, metric), totalOf(visible, metric, 'lastYear'))} />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </section>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};