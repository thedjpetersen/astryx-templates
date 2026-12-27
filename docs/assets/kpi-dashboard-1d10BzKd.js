var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file kpi-dashboard.tsx
 * @input Deterministic fixtures only (route catalogue plus seeded series math)
 * @output Operations overview for "Relay", an API edge gateway. Four KPI tiles
 *   act as the metric picker for one large comparison chart; a sortable route
 *   table scopes every number on the page to the route you select.
 * @position Page template; emitted by \`astryx template kpi-dashboard\`
 *
 * Frame: LayoutHeader (brand, range, compare, refresh) over one scrolling
 *   LayoutContent. No side panels.
 * Container policy: the KPI strip and its chart share ONE card because the
 *   tiles control the chart. Routes, signups, and service level are separate.
 * Responsive contract:
 * - >1080px: routes table beside a 340px rail (signups, service level).
 * - <=1080px: the rail drops under the table and becomes two columns.
 * - <=900px: the table drops its Trend column so route paths stay whole.
 * - <=720px: KPI tiles go 2x2, the compare switch leaves the header, the table
 *   keeps Route / Requests / Errors, and rail cards stack.
 * Fixture policy: fixed anchor date (Jun 23, 2026), no clocks or randomness.
 */

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {
  HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  StackItem,
  VStack,
} from '@astryxdesign/core/Layout';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Switch} from '@astryxdesign/core/Switch';
import {
  Table,
  pixel,
  proportional,
  useTableSortable,
  useTableSortableState,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  MinusIcon,
  RefreshCwIcon,
  SearchIcon,
  SearchXIcon,
  XIcon,
} from 'lucide-react';

// ============= BRAND + SEMANTIC COLOR =============

/**
 * Scheme pairs live in custom properties on the frame. Putting light-dark()
 * inside stylex.create would let the CSS pipeline downlevel it to an OS-only
 * media query, which breaks an in-page theme toggle.
 */
const THEME = {
  // A viewport-tall frame keeps the header pinned while content scrolls.
  height: '100dvh',
  '--relay-brand': 'light-dark(#5753C9, #9B98F7)',
  '--relay-brand-soft': 'light-dark(rgba(87, 83, 201, 0.10), rgba(155, 152, 247, 0.16))',
  '--relay-selected': 'light-dark(#EEEDF9, #323140)',
  '--relay-good': 'light-dark(#0D7A2B, #5FD38A)',
  '--relay-bad': 'light-dark(#C0142F, #FF8A94)',
  '--relay-up': 'light-dark(#3BA55D, #3C9E62)',
} as CSSProperties;

const BRAND = 'var(--relay-brand)';
const BRAND_SOFT = 'var(--relay-brand-soft)';
const GOOD = 'var(--relay-good)';
const BAD = 'var(--relay-bad)';

const PHONE = '@media (max-width: 720px)';
const TABLET = '@media (max-width: 1080px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type RangeId = '24h' | '7d' | '30d' | '90d';
type MetricId = 'requests' | 'errors' | 'latency' | 'users';
type RouteStatus = 'healthy' | 'degraded' | 'failing';

interface RangeSpec {
  points: number;
  hoursPerPoint: number;
  /** Requests per point, in units. */
  volume: number;
  /** Amplitude of the day/night cycle; daily buckets have none. */
  cycle: number;
  compareLabel: string;
}

const RANGES: Record<RangeId, RangeSpec> = {
  '24h': {points: 24, hoursPerPoint: 1, volume: 3_360, cycle: 0.34, compareLabel: 'previous 24 hours'},
  '7d': {points: 28, hoursPerPoint: 6, volume: 20_050, cycle: 0.26, compareLabel: 'previous 7 days'},
  '30d': {points: 30, hoursPerPoint: 24, volume: 80_060, cycle: 0, compareLabel: 'previous 30 days'},
  '90d': {points: 30, hoursPerPoint: 72, volume: 231_400, cycle: 0, compareLabel: 'previous 90 days'},
};

const RANGE_IDS: RangeId[] = ['24h', '7d', '30d', '90d'];
const ANCHOR = Date.UTC(2026, 5, 23, 14);

interface RouteRow extends Record<string, unknown> {
  id: string;
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  /** Fraction of gateway traffic. */
  share: number;
  /** Error rate in percent. */
  errors: number;
  /** P95 latency in milliseconds. */
  latency: number;
  /** Fraction of active users that touch this route. */
  reach: number;
  status: RouteStatus;
  seed: number;
  drift: number;
}

const ROUTES: RouteRow[] = [
  {id: 'search', method: 'GET', path: '/v2/search', share: 0.172, errors: 0.21, latency: 188, reach: 0.81, status: 'healthy', seed: 1, drift: 0.22},
  {id: 'user', method: 'GET', path: '/v2/users/:id', share: 0.152, errors: 0.18, latency: 96, reach: 0.94, status: 'healthy', seed: 2, drift: 0.1},
  {id: 'events', method: 'POST', path: '/v2/events', share: 0.124, errors: 0.34, latency: 241, reach: 0.97, status: 'healthy', seed: 3, drift: 0.16},
  {id: 'feed', method: 'GET', path: '/v2/feed', share: 0.102, errors: 1.32, latency: 612, reach: 0.72, status: 'degraded', seed: 4, drift: -0.12},
  {id: 'checkout', method: 'POST', path: '/v2/checkout', share: 0.076, errors: 0.09, latency: 324, reach: 0.28, status: 'healthy', seed: 5, drift: 0.3},
  {id: 'recs', method: 'GET', path: '/v2/recommendations', share: 0.064, errors: 2.87, latency: 1204, reach: 0.55, status: 'failing', seed: 6, drift: -0.34},
  {id: 'settings', method: 'PUT', path: '/v2/settings', share: 0.041, errors: 0.12, latency: 142, reach: 0.19, status: 'healthy', seed: 7, drift: 0.04},
  {id: 'exports', method: 'GET', path: '/v2/exports', share: 0.026, errors: 1.61, latency: 890, reach: 0.06, status: 'degraded', seed: 8, drift: 0.12},
];

const OTHER_SHARE = 0.243;
const OTHER_ERRORS = 0.08;

/** Gateway-wide error rate is the traffic-weighted mean of its routes. */
const GATEWAY = {
  share: 1,
  errors:
    ROUTES.reduce((sum, r) => sum + r.share * r.errors, 0) +
    OTHER_SHARE * OTHER_ERRORS,
  latency: 284,
  reach: 1,
  drift: 0.16,
  seed: 0,
  strain: -0.2,
};

const STATUS: Record<
  RouteStatus,
  {label: string; dot: 'success' | 'warning' | 'error'}
> = {
  healthy: {label: 'Healthy', dot: 'success'},
  degraded: {label: 'Degraded', dot: 'warning'},
  failing: {label: 'Failing', dot: 'error'},
};

const CHANNELS = [
  {name: 'Organic search', perDay: 14.3, delta: 9},
  {name: 'Referral', perDay: 11.4, delta: 14},
  {name: 'Paid', perDay: 9.6, delta: -6},
  {name: 'Social', perDay: 7.1, delta: 3},
  {name: 'Email', perDay: 6.2, delta: 0},
  {name: 'Partner', perDay: 4.1, delta: 21},
];

const RANGE_DAYS: Record<RangeId, number> = {'24h': 1, '7d': 7, '30d': 30, '90d': 90};

/** Daily availability, oldest first. Below 99.9 is a miss of the objective. */
const UPTIME = [
  100, 100, 99.99, 100, 100, 100, 99.98, 100, 100, 99.72, 99.95, 100, 100, 100,
  100, 99.99, 100, 100, 100, 100, 99.97, 100, 100, 100, 98.91, 99.64, 100, 100,
  99.99, 99.81,
];

// ============= SERIES MATH =============

function shape(i: number, n: number, seed: number, trend: number, cycle: number, hours: number) {
  const day = cycle ? cycle * Math.sin(((i * hours) / 24) * Math.PI * 2 - 1.9) : 0;
  return (
    1 +
    trend * (i / (n - 1) - 0.5) +
    0.035 * Math.sin(i * 1.71 + seed) +
    0.028 * Math.sin(i * 0.77 + seed * 2.3) +
    day
  );
}

interface Series {
  current: number[];
  previous: number[];
}

type Scope = Pick<RouteRow, 'share' | 'errors' | 'latency' | 'reach' | 'drift' | 'seed'> & {
  /** Relative growth of errors and latency across the window. */
  strain: number;
};

const STRAIN: Record<RouteStatus, number> = {healthy: -0.16, degraded: 0.34, failing: 0.72};

const toScope = (route: RouteRow | null): Scope =>
  route ? {...route, strain: STRAIN[route.status]} : GATEWAY;

function buildSeries(range: RangeId, scope: Scope): Record<MetricId, Series> {
  const {points, hoursPerPoint, volume, cycle} = RANGES[range];
  // Dividing by the mean keeps period totals exact, so tiles and table agree.
  const run = (base: number, seed: number, trend: number, cycleScale: number) => {
    const raw = Array.from({length: points}, (_, i) =>
      shape(i, points, seed + scope.seed, trend, cycle * cycleScale, hoursPerPoint),
    );
    return raw.map(v => (base * v) / mean(raw));
  };
  const {drift, strain} = scope;
  const users = 18_204 * scope.reach;
  return {
    requests: {
      current: run(volume * scope.share, 0.4, drift, 1),
      previous: run(volume * scope.share * (1 - drift * 0.69), 2.1, drift * 0.3, 1),
    },
    errors: {
      current: run(scope.errors, 3.2, strain, -0.35),
      previous: run(scope.errors * (1 - strain * 0.72), 5.4, 0.04, -0.35),
    },
    latency: {
      current: run(scope.latency, 1.3, strain * 0.6 + 0.1, 0.3),
      previous: run(scope.latency * (0.93 - strain * 0.25), 4.2, 0.02, 0.3),
    },
    users: {
      current: run(users, 6.1, drift * 0.2, 0.8),
      previous: run(users * (1.02 - drift * 0.14), 0.9, 0.02, 0.8),
    },
  };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function compact(value: number): string {
  if (value >= 1e6) return \`\${(value / 1e6).toFixed(2)}M\`;
  if (value >= 1e4) return \`\${(value / 1e3).toFixed(value >= 1e5 ? 0 : 1)}k\`;
  return Math.round(value).toLocaleString('en-US');
}

/** Axis ticks drop trailing zeros: "75k", not "75.0k". */
const axisCount = (value: number) =>
  value >= 1e3 ? \`\${Number((value / 1e3).toFixed(1))}k\` : String(Math.round(value));

interface MetricSpec {
  id: MetricId;
  label: string;
  /** Which direction is good news. */
  better: 'up' | 'down';
  summarize: (xs: number[]) => number;
  format: (value: number) => string;
  tick: (value: number) => string;
  caption: string;
}

const METRICS: MetricSpec[] = [
  {
    id: 'requests',
    label: 'Requests',
    better: 'up',
    summarize: total,
    format: compact,
    tick: axisCount,
    caption: 'Requests served at the edge',
  },
  {
    id: 'errors',
    label: 'Error rate',
    better: 'down',
    summarize: mean,
    format: v => \`\${v.toFixed(2)}%\`,
    tick: v => \`\${v.toFixed(v < 1 ? 2 : 1)}%\`,
    caption: '5xx responses as a share of requests',
  },
  {
    id: 'latency',
    label: 'P95 latency',
    better: 'down',
    summarize: mean,
    format: v => \`\${Math.round(v).toLocaleString('en-US')} ms\`,
    tick: v => \`\${Math.round(v).toLocaleString('en-US')}\`,
    caption: '95th percentile, gateway to origin and back',
  },
  {
    id: 'users',
    label: 'Active users',
    better: 'up',
    summarize: mean,
    format: v => Math.round(v).toLocaleString('en-US'),
    tick: axisCount,
    caption: 'Distinct accounts seen per interval, averaged',
  },
];

function pointLabel(range: RangeId, i: number): string {
  const {points, hoursPerPoint} = RANGES[range];
  const at = new Date(ANCHOR - (points - 1 - i) * hoursPerPoint * 3_600_000);
  const date = at.toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
  if (hoursPerPoint >= 24) return date;
  const hour = \`\${String(at.getUTCHours()).padStart(2, '0')}:00\`;
  return range === '24h' ? hour : \`\${date}, \${hour}\`;
}

function niceTicks(lo: number, hi: number, count: number): number[] {
  const raw = (hi - lo) / count || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? raw;
  const start = Math.floor(lo / step) * step;
  const ticks: number[] = [];
  for (let v = start; v < hi + step * 0.999; v += step) ticks.push(v);
  return ticks;
}

function useElementWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const toPath = (points: Array<readonly [number, number]>) =>
  points.map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x.toFixed(1)} \${y.toFixed(1)}\`).join('');

// ============= STYLES =============

const s = stylex.create({
  page: {
    maxWidth: 1392,
    marginInline: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    fontSize: 'var(--font-size-base)',
  },
  // LayoutHeader brings 16px; this lines the brand up with the page gutter.
  header: {paddingInline: {default: 'var(--spacing-2)', [PHONE]: 0}},
  range: {fontSize: '0.8125rem'},
  mark: {display: 'block', flexShrink: 0, color: BRAND},
  crumb: {display: {default: 'inline', [PHONE]: 'none'}},
  num: {fontVariantNumeric: 'tabular-nums'},

  // Attention line
  attention: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-1)',
    minHeight: 28,
  },
  attentionText: {
    fontSize: 'var(--font-size-base)',
    color: 'var(--color-text-secondary)',
    margin: 0,
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  scopeChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingInlineStart: 10,
    paddingInlineEnd: 6,
    borderRadius: 'var(--radius-full)',
    borderWidth: 0,
    backgroundColor: BRAND_SOFT,
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 'var(--font-size-sm)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // KPI strip
  tiles: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  tile: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 84px', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'end',
    columnGap: 'var(--spacing-3)',
    minWidth: 0,
    paddingBlock: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderWidth: 0,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
    transitionProperty: 'background-color',
    transitionDuration: {default: 'var(--duration-fast)', [CALM]: '0s'},
  },
  tileLast: {borderInlineEndWidth: 0},
  tileEvenPhone: {borderInlineEndWidth: {default: 1, [PHONE]: 0}},
  tileTopPhone: {
    borderBlockEndWidth: {default: 0, [PHONE]: 1},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  tileMarker: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: -1,
    height: 2,
    backgroundColor: BRAND,
  },
  tileLabel: {
    display: 'block',
    fontSize: 'var(--font-size-sm)',
    lineHeight: 1.5,
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
  },
  tileLabelOn: {color: 'var(--color-text-primary)'},
  tileValue: {
    display: 'block',
    marginBlockStart: 2,
    fontSize: {default: '1.625rem', [PHONE]: '1.375rem'},
    lineHeight: 1.25,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  delta: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    fontSize: 'var(--font-size-sm)',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  good: {color: GOOD},
  bad: {color: BAD},
  flat: {color: 'var(--color-text-secondary)'},
  spark: {display: {default: 'block', [PHONE]: 'none'}, overflow: 'visible'},

  // Chart
  chartHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-1)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: 'var(--spacing-4)',
  },
  legend: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-4)',
    fontSize: 'var(--font-size-sm)',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  chart: {
    position: 'relative',
    marginInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    marginBlockStart: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-3)',
    borderRadius: 'var(--radius-inner)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
    touchAction: 'pan-y',
    cursor: 'crosshair',
  },
  axis: {
    fill: 'var(--color-text-secondary)',
    fontSize: 11,
    fontFamily: 'var(--font-family-body)',
    fontVariantNumeric: 'tabular-nums',
  },
  tip: {
    position: 'absolute',
    insetBlockStart: 4,
    minWidth: 168,
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    fontSize: 'var(--font-size-sm)',
    lineHeight: 1.6,
    pointerEvents: 'none',
    zIndex: 1,
  },
  tipRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-4)',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // Lower region
  lower: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 340px',
      [TABLET]: 'minmax(0, 1fr)',
    },
    gap: 'var(--spacing-4)',
    alignItems: 'start',
  },
  rail: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      [TABLET]: 'repeat(2, minmax(0, 1fr))',
      [PHONE]: 'minmax(0, 1fr)',
    },
    gap: 'var(--spacing-4)',
  },
  cardHead: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 'var(--spacing-2)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
  },
  chips: {display: 'flex', gap: 'var(--spacing-1)', flexWrap: 'wrap'},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingInline: 10,
    borderRadius: 'var(--radius-full)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 'var(--font-size-sm)',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  chipOn: {
    backgroundColor: BRAND_SOFT,
    borderColor: 'transparent',
    color: 'var(--color-text-primary)',
  },
  tableWrap: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    paddingInline: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-1)'},
    paddingBlockEnd: 'var(--spacing-2)',
  },
  route: {
    display: 'flex',
    alignItems: {default: 'baseline', [PHONE]: 'center'},
    gap: 10,
    width: '100%',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  method: {
    width: 34,
    flexShrink: 0,
    fontFamily: 'var(--font-family-code)',
    fontSize: '0.6875rem',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  path: {
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: '0.8125rem', [PHONE]: 'var(--font-size-sm)'},
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  cell: {
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  statusCell: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    fontSize: '0.8125rem',
    color: 'var(--color-text-secondary)',
  },
  empty: {paddingBlock: 'var(--spacing-8)'},

  // Rail cards
  railBody: {
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockEnd: 'var(--spacing-4)',
  },
  channel: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 52px 44px',
    alignItems: 'center',
    height: 32,
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
  },
  channelName: {
    position: 'relative',
    height: 24,
    display: 'flex',
    alignItems: 'center',
    paddingInlineStart: 'var(--spacing-2)',
    whiteSpace: 'nowrap',
  },
  channelBar: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    borderRadius: 4,
    backgroundColor: BRAND_SOFT,
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [CALM]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  channelText: {position: 'relative'},
  end: {textAlign: 'end'},
  uptime: {display: 'flex', gap: 3, height: 32, marginBlockStart: 'var(--spacing-3)'},
  uptimeDay: {
    flexGrow: 1,
    flexBasis: 0,
    borderRadius: 2,
    backgroundColor: 'var(--relay-up)',
    opacity: {default: 1, ':hover': {default: null, [HOVER]: 0.65}},
  },
  uptimeWarn: {backgroundColor: 'var(--color-warning)'},
  uptimeMiss: {backgroundColor: 'var(--color-error)'},
  uptimeFoot: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 'var(--font-size-sm)',
    color: 'var(--color-text-secondary)',
  },
  bigStat: {
    fontSize: 'var(--font-size-2xl)',
    lineHeight: 1.25,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
});

// ============= PIECES =============

/** Relay's mark: two hops passing a signal. */
function RelayMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden {...stylex.props(s.mark)}>
      <rect width="24" height="24" rx="7" fill="currentColor" />
      <path
        d="M6.5 15.5V12a3.5 3.5 0 0 1 3.5-3.5h3M17.5 8.5V12a3.5 3.5 0 0 1-3.5 3.5h-3"
        fill="none"
        stroke="var(--color-background-card)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Delta({now, before, better}: {now: number; before: number; better: 'up' | 'down'}) {
  const pct = ((now - before) / before) * 100;
  const isFlat = Math.abs(pct) < 0.5;
  const isGood = better === 'up' ? pct > 0 : pct < 0;
  const glyph = isFlat ? MinusIcon : pct > 0 ? ArrowUpRightIcon : ArrowDownRightIcon;
  return (
    <span {...stylex.props(s.delta, isFlat ? s.flat : isGood ? s.good : s.bad)}>
      <Icon icon={glyph} size="xsm" color="inherit" />
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

function Sparkline({
  values,
  width,
  height,
  color,
}: {
  values: number[];
  width: number;
  height: number;
  color: string;
}) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const points = values.map(
    (v, i) =>
      [
        1 + (i / (values.length - 1)) * (width - 5),
        height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6),
      ] as const,
  );
  const [lastX, lastY] = points[points.length - 1];
  return (
    <svg width={width} height={height} aria-hidden {...stylex.props(s.spark)}>
      <path d={toPath(points)} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r="2" fill={color} />
    </svg>
  );
}

function KpiTile({
  metric,
  series,
  index,
  isSelected,
  onSelect,
}: {
  metric: MetricSpec;
  series: Series;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const now = metric.summarize(series.current);
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      {...stylex.props(
        s.tile,
        index % 2 === 1 && s.tileEvenPhone,
        index < 2 && s.tileTopPhone,
        index === 3 && s.tileLast,
      )}>
      <span>
        <span {...stylex.props(s.tileLabel, isSelected && s.tileLabelOn)}>{metric.label}</span>
        <span {...stylex.props(s.tileValue)}>{metric.format(now)}</span>
        <Delta now={now} before={metric.summarize(series.previous)} better={metric.better} />
      </span>
      <Sparkline
        values={series.current}
        width={84}
        height={32}
        color={isSelected ? BRAND : 'var(--color-data-neutral)'}
      />
      {isSelected ? <span {...stylex.props(s.tileMarker)} /> : null}
    </button>
  );
}

/** Area + comparison line with a pointer and arrow-key crosshair. */
function MetricChart({
  metric,
  series,
  range,
  hasCompare,
}: {
  metric: MetricSpec;
  series: Series;
  range: RangeId;
  hasCompare: boolean;
}) {
  const [ref, width] = useElementWidth(960);
  const [active, setActive] = useState<number | null>(null);
  const height = 220;
  const pad = {top: 12, right: 6, bottom: 26, left: 46};
  const n = series.current.length;

  const shown = hasCompare ? [...series.current, ...series.previous] : series.current;
  const ticks = niceTicks(metric.id === 'requests' ? 0 : Math.min(...shown) * 0.9, Math.max(...shown), 4);
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const x = (i: number) => pad.left + (i / (n - 1)) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + (1 - (v - lo) / (hi - lo)) * (height - pad.top - pad.bottom);

  const line = series.current.map((v, i) => [x(i), y(v)] as const);
  const area = \`\${toPath(line)}L\${x(n - 1)} \${y(lo)}L\${x(0)} \${y(lo)}Z\`;
  const labelEvery = Math.ceil(n / Math.max(3, Math.floor(width / (range === '7d' ? 150 : 110))));

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left - pad.left) / (width - pad.left - pad.right);
    setActive(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') setActive(null);
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    setActive(prev => Math.max(0, Math.min(n - 1, (prev ?? n - 1) + (prev === null ? 0 : step))));
  };

  const at = active === null ? null : Math.min(active, n - 1);
  const isRightHalf = at !== null && x(at) > width / 2;

  return (
    <div
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label={\`\${metric.label} chart. Use left and right arrow keys to read values.\`}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={onKeyDown}
      {...stylex.props(s.chart)}>
      <svg width={width} height={height} aria-hidden style={{display: 'block'}}>
        <defs>
          <linearGradient id="relay-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={BRAND} stopOpacity="0.2" />
            <stop offset="1" stopColor={BRAND} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {ticks.map(tick => (
          <g key={tick}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--color-border)"
            />
            <text x={pad.left - 10} y={y(tick) + 4} textAnchor="end" {...stylex.props(s.axis)}>
              {metric.tick(tick)}
            </text>
          </g>
        ))}
        {series.current.map((_, i) =>
          (n - 1 - i) % labelEvery === 0 && x(i) > pad.left + 24 ? (
            <text
              key={i}
              x={x(i)}
              y={height - 6}
              textAnchor={i === n - 1 ? 'end' : 'middle'}
              {...stylex.props(s.axis)}>
              {pointLabel(range, i)}
            </text>
          ) : null,
        )}
        <path d={area} fill="url(#relay-area)" />
        {hasCompare ? (
          <path
            d={toPath(series.previous.map((v, i) => [x(i), y(v)] as const))}
            fill="none"
            stroke="var(--color-data-neutral)"
            strokeWidth="1.5"
            strokeDasharray="3 4"
          />
        ) : null}
        <path d={toPath(line)} fill="none" stroke={BRAND} strokeWidth="2" strokeLinejoin="round" />
        {at !== null ? (
          <g>
            <line
              x1={x(at)}
              x2={x(at)}
              y1={pad.top}
              y2={y(lo)}
              stroke="var(--color-border-emphasized)"
            />
            {hasCompare ? (
              <circle cx={x(at)} cy={y(series.previous[at])} r="3" fill="var(--color-data-neutral)" />
            ) : null}
            <circle
              cx={x(at)}
              cy={y(series.current[at])}
              r="4.5"
              fill={BRAND}
              stroke="var(--color-background-card)"
              strokeWidth="2"
            />
          </g>
        ) : null}
      </svg>
      {at !== null ? (
        <div
          aria-live="polite"
          {...stylex.props(s.tip)}
          style={isRightHalf ? {right: width - x(at) + 12} : {left: x(at) + 12}}>
          <strong {...stylex.props(s.strong)}>{pointLabel(range, at)}</strong>
          <div {...stylex.props(s.tipRow)}>
            <span>{metric.label}</span>
            <strong {...stylex.props(s.strong)}>{metric.format(series.current[at])}</strong>
          </div>
          {hasCompare ? (
            <div {...stylex.props(s.tipRow)}>
              <span>Previous</span>
              <span>{metric.format(series.previous[at])}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function routeTrend(route: RouteRow): number[] {
  return Array.from({length: 16}, (_, i) => shape(i, 16, route.seed, route.drift, 0, 24));
}

// ============= PAGE =============

export default function KpiDashboardTemplate() {
  const [range, setRange] = useState<RangeId>('30d');
  const [metricId, setMetricId] = useState<MetricId>('requests');
  const [hasCompare, setHasCompare] = useState(true);
  const [routeId, setRouteId] = useState<string | null>(null);
  const [status, setStatus] = useState<RouteStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const [refreshes, setRefreshes] = useState(0);
  const isPhone = useMediaQuery('(max-width: 720px)');
  const isTablet = useMediaQuery('(max-width: 900px)');

  const route = ROUTES.find(r => r.id === routeId) ?? null;
  const series = useMemo(() => buildSeries(range, toScope(route)), [range, route]);
  const gatewayRequests = useMemo(
    () => total(buildSeries(range, GATEWAY).requests.current),
    [range],
  );
  const metric = METRICS.find(m => m.id === metricId) ?? METRICS[0];

  const visible = ROUTES.filter(
    r =>
      (status === 'all' || r.status === status) &&
      \`\${r.method} \${r.path}\`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const countOf = (id: RouteStatus) => ROUTES.filter(r => r.status === id).length;

  const {sortedData, sortConfig} = useTableSortableState<RouteRow>({
    data: visible,
    defaultSort: [{sortKey: 'share', direction: 'descending'}],
  });
  const sortable = useTableSortable<RouteRow>(sortConfig);
  const selectable: TablePlugin<RouteRow> = {
    transformBodyRow: (props, item) => ({
      ...props,
      htmlProps: {
        ...props.htmlProps,
        onClick: () => setRouteId(prev => (prev === item.id ? null : item.id)),
        style: {
          ...props.htmlProps.style,
          cursor: 'pointer',
        },
      },
    }),
    // Fill cells, not the row: the 1px shadow hides seams between them.
    transformBodyCell: (props, _column, item) =>
      item.id === routeId
        ? {
            ...props,
            htmlProps: {
              ...props.htmlProps,
              style: {
                ...props.htmlProps.style,
                backgroundColor: 'var(--relay-selected)',
                boxShadow: '1px 0 0 var(--relay-selected)',
              },
            },
          }
        : props,
  };

  const columns: TableColumn<RouteRow>[] = [
    {
      key: 'path',
      header: 'Route',
      width: proportional(1, {minWidth: 140}),
      sortable: true,
      renderCell: item => (
        <button type="button" aria-pressed={item.id === routeId} {...stylex.props(s.route)}>
          {isPhone ? (
            <StatusDot variant={STATUS[item.status].dot} label={STATUS[item.status].label} />
          ) : (
            <span {...stylex.props(s.method)}>{item.method}</span>
          )}
          <span {...stylex.props(s.path)}>{item.path}</span>
        </button>
      ),
    },
    ...(isTablet
      ? []
      : [
          {
            key: 'trend',
            header: 'Trend',
            width: pixel(104),
            renderCell: (item: RouteRow) => (
              <Sparkline
                values={routeTrend(item)}
                width={72}
                height={20}
                color={item.id === routeId ? BRAND : 'var(--color-data-neutral)'}
              />
            ),
          },
        ]),
    {
      key: 'share',
      header: 'Requests',
      width: pixel(isPhone ? 88 : 108),
      align: 'end',
      sortable: true,
      renderCell: item => (
        <span {...stylex.props(s.cell)}>{compact(gatewayRequests * item.share)}</span>
      ),
    },
    {
      key: 'errors',
      header: 'Errors',
      width: pixel(isPhone ? 76 : 96),
      align: 'end',
      sortable: true,
      renderCell: item => (
        <span {...stylex.props(s.cell, item.errors > 1 && s.bad)}>{item.errors.toFixed(2)}%</span>
      ),
    },
    ...(isPhone
      ? []
      : [
          {
            key: 'latency',
            header: 'P95',
            width: pixel(104),
            align: 'end' as const,
            sortable: true,
            renderCell: (item: RouteRow) => (
              <span {...stylex.props(s.cell, item.latency > 600 && s.bad)}>
                {item.latency.toLocaleString('en-US')} ms
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            width: pixel(124),
            sortable: true,
            renderCell: (item: RouteRow) => (
              <span {...stylex.props(s.statusCell)}>
                <StatusDot variant={STATUS[item.status].dot} label={STATUS[item.status].label} />
                {STATUS[item.status].label}
              </span>
            ),
          },
        ]),
  ];

  const maxChannel = Math.max(...CHANNELS.map(c => c.perDay));
  const stamp = \`14:\${String(32 + refreshes).padStart(2, '0')} UTC\`;

  return (
    <Layout
      height="fill"
      style={THEME}
      header={
        <LayoutHeader hasDivider xstyle={s.header}>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <StackItem size="fill">
              <HStack gap={2} vAlign="center">
                <RelayMark />
                <Heading level={3} accessibilityLevel={1} maxLines={1}>
                  Operations overview
                </Heading>
                <span {...stylex.props(s.crumb)}>
                  <Badge variant="neutral" label="Production" />
                </span>
              </HStack>
            </StackItem>
            {isPhone ? null : (
              <Switch
                label="Compare"
                size="sm"
                labelPosition="start"
                value={hasCompare}
                onChange={setHasCompare}
              />
            )}
            <SegmentedControl
              label="Time range"
              size="sm"
              xstyle={s.range}
              value={range}
              onChange={value => setRange(value as RangeId)}>
              {RANGE_IDS.map(id => (
                <SegmentedControlItem key={id} value={id} label={id} />
              ))}
            </SegmentedControl>
            <IconButton
              label="Refresh"
              tooltip="Refresh"
              variant="ghost"
              size="sm"
              icon={<Icon icon={RefreshCwIcon} size="sm" />}
              onClick={() => setRefreshes(count => Math.min(count + 1, 27))}
            />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={isPhone ? 4 : 6} label="Operations metrics">
          <div {...stylex.props(s.page)}>
            <div {...stylex.props(s.attention)}>
              <StackItem size="fill">
                {route ? (
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text color="secondary">Every metric is scoped to</Text>
                    <button
                      type="button"
                      aria-label={\`Clear route filter \${route.path}\`}
                      onClick={() => setRouteId(null)}
                      {...stylex.props(s.scopeChip)}>
                      {route.method} {route.path}
                      <Icon icon={XIcon} size="xsm" color="secondary" />
                    </button>
                  </HStack>
                ) : (
                  <p {...stylex.props(s.attentionText)}>
                    <strong {...stylex.props(s.strong)}>/v2/recommendations is failing</strong> and
                    two routes are degraded. The other five are healthy.
                  </p>
                )}
              </StackItem>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                Updated Jun 23, {stamp}
              </Text>
            </div>

            <Card padding={0}>
              <div {...stylex.props(s.tiles)}>
                {METRICS.map((m, index) => (
                  <KpiTile
                    key={m.id}
                    metric={m}
                    series={series[m.id]}
                    index={index}
                    isSelected={m.id === metricId}
                    onSelect={() => setMetricId(m.id)}
                  />
                ))}
              </div>
              <div {...stylex.props(s.chartHead)}>
                <Text type="supporting" color="secondary">
                  {metric.caption}
                </Text>
                <div {...stylex.props(s.legend)}>
                  <span {...stylex.props(s.legendItem)}>
                    <svg width="14" height="8" aria-hidden>
                      <path d="M0 4H14" stroke={BRAND} strokeWidth="2" />
                    </svg>
                    This period
                  </span>
                  {hasCompare ? (
                    <span {...stylex.props(s.legendItem)}>
                      <svg width="14" height="8" aria-hidden>
                        <path
                          d="M0 4H14"
                          stroke="var(--color-data-neutral)"
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                        />
                      </svg>
                      {isPhone ? 'Previous' : \`vs. \${RANGES[range].compareLabel}\`}
                    </span>
                  ) : null}
                </div>
              </div>
              <MetricChart
                metric={metric}
                series={series[metric.id]}
                range={range}
                hasCompare={hasCompare}
              />
            </Card>

            <div {...stylex.props(s.lower)}>
              <Card padding={0}>
                <div {...stylex.props(s.cardHead)}>
                  <StackItem size="fill">
                    <Heading level={4} accessibilityLevel={2}>
                      Top routes
                    </Heading>
                  </StackItem>
                  <div role="group" aria-label="Filter by status" {...stylex.props(s.chips)}>
                    {(['all', 'healthy', 'degraded', 'failing'] as const).map(id => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={status === id}
                        onClick={() => setStatus(id)}
                        {...stylex.props(s.chip, status === id && s.chipOn)}>
                        {id === 'all' ? 'All' : STATUS[id].label}
                        <span>{id === 'all' ? ROUTES.length : countOf(id)}</span>
                      </button>
                    ))}
                  </div>
                  <TextInput
                    label="Search routes"
                    isLabelHidden
                    size="sm"
                    width={isPhone ? '100%' : 180}
                    placeholder="Search routes"
                    startIcon={SearchIcon}
                    hasClear
                    value={query}
                    onChange={setQuery}
                  />
                </div>
                <div {...stylex.props(s.tableWrap)}>
                  {sortedData.length > 0 ? (
                    <Table<RouteRow>
                      aria-label="Top routes"
                      data={sortedData}
                      columns={columns}
                      idKey="id"
                      density="compact"
                      dividers="rows"
                      textOverflow="truncate"
                      hasHover
                      plugins={{sortable, selectable}}
                    />
                  ) : (
                    <div {...stylex.props(s.empty)}>
                      <EmptyState
                        isCompact
                        headingLevel={3}
                        icon={<Icon icon={SearchXIcon} size="lg" color="secondary" />}
                        title="No routes match"
                        description="Try another status or clear the search."
                        actions={
                          <Button
                            label="Clear filters"
                            size="sm"
                            onClick={() => {
                              setStatus('all');
                              setQuery('');
                            }}
                          />
                        }
                      />
                    </div>
                  )}
                </div>
              </Card>

              <div {...stylex.props(s.rail)}>
                <Card padding={0}>
                  <div {...stylex.props(s.cardHead)}>
                    <StackItem size="fill">
                      <Heading level={4} accessibilityLevel={2}>
                        Signups by channel
                      </Heading>
                    </StackItem>
                    <Text type="supporting" color="secondary">
                      {range}
                    </Text>
                  </div>
                  <div {...stylex.props(s.railBody)}>
                    {CHANNELS.map(channel => (
                      <div key={channel.name} {...stylex.props(s.channel)}>
                        <span {...stylex.props(s.channelName)}>
                          <span
                            {...stylex.props(s.channelBar)}
                            style={{width: \`\${(channel.perDay / maxChannel) * 100}%\`}}
                          />
                          <span {...stylex.props(s.channelText)}>{channel.name}</span>
                        </span>
                        <span {...stylex.props(s.end)}>
                          {Math.round(channel.perDay * RANGE_DAYS[range]).toLocaleString('en-US')}
                        </span>
                        <span
                          {...stylex.props(
                            s.end,
                            channel.delta > 0 ? s.good : channel.delta < 0 ? s.bad : s.flat,
                          )}>
                          {channel.delta > 0 ? '+' : channel.delta < 0 ? '−' : ''}
                          {Math.abs(channel.delta)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding={0}>
                  <div {...stylex.props(s.cardHead)}>
                    <StackItem size="fill">
                      <Heading level={4} accessibilityLevel={2}>
                        Availability
                      </Heading>
                    </StackItem>
                    <Text type="supporting" color="secondary">
                      Target 99.90%
                    </Text>
                  </div>
                  <div {...stylex.props(s.railBody)}>
                    <VStack gap={0}>
                      <span {...stylex.props(s.bigStat)}>{mean(UPTIME).toFixed(2)}%</span>
                      <Text type="supporting" color="secondary">
                        {UPTIME.filter(day => day < 99.9).length} of 30 days missed target
                      </Text>
                    </VStack>
                    <div {...stylex.props(s.uptime)}>
                      {UPTIME.map((day, i) => (
                        <Tooltip key={i} content={\`\${pointLabel('30d', i)}: \${day.toFixed(2)}%\`}>
                          <span
                            {...stylex.props(
                              s.uptimeDay,
                              day < 99.9 && s.uptimeWarn,
                              day < 99.5 && s.uptimeMiss,
                            )}
                          />
                        </Tooltip>
                      ))}
                    </div>
                    <div {...stylex.props(s.uptimeFoot)}>
                      <span>{pointLabel('30d', 0)}</span>
                      <span>Today</span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};