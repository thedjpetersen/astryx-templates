var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file dashboard-split.tsx
 * @input Deterministic fixtures only (revenue series per range, plan mix,
 *   recurring-revenue movement, and ten invoices)
 * @output Billing dashboard for "Atlas Cloud", split into two panes. The left
 *   pane is one revenue chart whose headline follows the pointer, plus what
 *   moved recurring revenue. The right pane answers "from whom": plan mix and
 *   recent invoices. Picking a plan re-scopes both panes.
 * @position Page template; emitted by \`astryx template dashboard-split\`
 *
 * Frame: LayoutHeader over a full-bleed two-pane grid (11fr / 9fr) with one
 *   rule between the panes.
 * Container policy: no cards. The panes are the containers; sections inside
 *   them are separated by space and hairlines.
 * Responsive contract:
 * - <=1000px: panes stack, chart first, and the rule turns horizontal.
 * - <=640px: supporting stats go to one column of rows, invoices drop the date
 *   column, and pane padding tightens to 16px.
 * Fixture policy: fixed window ending Jun 30, 2026; no clocks or randomness.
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
} from '@astryxdesign/core/Layout';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Heading, Text} from '@astryxdesign/core/Text';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, DownloadIcon, ReceiptIcon, XIcon} from 'lucide-react';

// ============= BRAND + SEMANTIC COLOR =============

/** Scheme pairs stay out of stylex.create so light-dark() is never downleveled. */
const THEME = {
  // A viewport-tall frame keeps the header pinned while content scrolls.
  height: '100dvh',
  '--atlas': 'light-dark(#1F55DB, #7FA6FF)',
  '--atlas-soft': 'light-dark(#EAF0FE, #26314C)',
  '--atlas-1': 'light-dark(#1F55DB, #A9C4FF)',
  '--atlas-2': 'light-dark(#5C88F0, #7FA6FF)',
  '--atlas-3': 'light-dark(#93B1F7, #5680DB)',
  '--atlas-4': 'light-dark(#BFD1FB, #3F5FA8)',
  '--atlas-5': 'light-dark(#C5CCD6, #5A6170)',
  '--atlas-good': 'light-dark(#0D7A2B, #5FD38A)',
  '--atlas-bad': 'light-dark(#C0142F, #FF8A94)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 1000px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type RangeId = '7d' | '30d' | '90d';
type PlanId = 'enterprise' | 'growth' | 'starter' | 'usage' | 'marketplace';

interface Plan {
  id: PlanId;
  name: string;
  color: string;
  share: number;
  customers: number;
  /** Prior-period share of revenue, so plans can grow at different rates. */
  priorShare: number;
  /** This plan's part of each recurring-revenue movement. */
  movement: [added: number, expansion: number, contraction: number, churn: number];
}

const PLANS: Plan[] = [
  {id: 'enterprise', name: 'Enterprise', color: 'var(--atlas-1)', share: 0.41, priorShare: 0.392, customers: 84, movement: [0.31, 0.52, 0.22, 0.16]},
  {id: 'growth', name: 'Growth', color: 'var(--atlas-2)', share: 0.28, priorShare: 0.274, customers: 1_210, movement: [0.36, 0.29, 0.31, 0.24]},
  {id: 'starter', name: 'Starter', color: 'var(--atlas-3)', share: 0.17, priorShare: 0.189, customers: 5_480, movement: [0.24, 0.08, 0.33, 0.46]},
  {id: 'usage', name: 'Usage add-ons', color: 'var(--atlas-4)', share: 0.09, priorShare: 0.087, customers: 640, movement: [0.06, 0.09, 0.1, 0.08]},
  {id: 'marketplace', name: 'Marketplace', color: 'var(--atlas-5)', share: 0.05, priorShare: 0.058, customers: 312, movement: [0.03, 0.02, 0.04, 0.06]},
];

interface RangeFixture {
  prior: string;
  unit: string;
  labels: string[];
  /** Net revenue, $ thousands per point. */
  current: number[];
  previous: number[];
  /** New, expansion, contraction, churn in $ thousands of monthly recurring. */
  movement: [number, number, number, number];
  subscriptions: number;
}

const RANGES: Record<RangeId, RangeFixture> = {
  '7d': {
    prior: 'prior 7 days',
    unit: 'per day',
    labels: ['Jun 24', 'Jun 25', 'Jun 26', 'Jun 27', 'Jun 28', 'Jun 29', 'Jun 30'],
    current: [41, 44, 43, 47, 39, 35, 49],
    previous: [38, 37, 40, 39, 36, 34, 41],
    movement: [14.2, 9.8, -3.1, -4.1],
    subscriptions: 164,
  },
  '30d': {
    prior: 'prior 30 days',
    unit: 'every 2 days',
    labels: ['Jun 2', 'Jun 4', 'Jun 6', 'Jun 8', 'Jun 10', 'Jun 12', 'Jun 14', 'Jun 16', 'Jun 18', 'Jun 20', 'Jun 22', 'Jun 24', 'Jun 26', 'Jun 28', 'Jun 30'],
    current: [79, 83, 78, 86, 85, 90, 82, 88, 91, 87, 94, 89, 96, 91, 98],
    previous: [71, 74, 73, 72, 78, 75, 80, 76, 79, 82, 77, 81, 84, 80, 83],
    movement: [61.4, 38.2, -11.7, -18.6],
    subscriptions: 712,
  },
  '90d': {
    prior: 'prior quarter',
    unit: 'per week',
    labels: ['Apr 7', 'Apr 14', 'Apr 21', 'Apr 28', 'May 5', 'May 12', 'May 19', 'May 26', 'Jun 2', 'Jun 9', 'Jun 16', 'Jun 23', 'Jun 30'],
    current: [262, 258, 271, 266, 279, 284, 276, 291, 288, 297, 304, 299, 312],
    previous: [231, 236, 229, 241, 238, 247, 251, 249, 256, 254, 262, 266, 264],
    movement: [182.5, 121.3, -34.8, -52.4],
    subscriptions: 2_138,
  },
};

const RANGE_IDS: RangeId[] = ['7d', '30d', '90d'];
const MOVEMENTS = ['New', 'Expansion', 'Contraction', 'Churn'];

type InvoiceState = 'paid' | 'open' | 'failed';

interface Invoice {
  id: string;
  customer: string;
  plan: PlanId;
  date: string;
  amount: number;
  state: InvoiceState;
}

const INVOICES: Invoice[] = [
  {id: 'AT-4821', customer: 'Hartwell & Boone', plan: 'enterprise', date: 'Jun 30', amount: 18_400, state: 'paid'},
  {id: 'AT-4820', customer: 'Lumen Studio', plan: 'growth', date: 'Jun 30', amount: 890, state: 'failed'},
  {id: 'AT-4819', customer: 'Cobalt Health', plan: 'enterprise', date: 'Jun 29', amount: 12_250, state: 'open'},
  {id: 'AT-4818', customer: 'Paper Crane Books', plan: 'starter', date: 'Jun 29', amount: 49, state: 'paid'},
  {id: 'AT-4817', customer: 'Vantaa Mobility', plan: 'usage', date: 'Jun 28', amount: 2_316, state: 'paid'},
  {id: 'AT-4816', customer: 'Fieldnote', plan: 'growth', date: 'Jun 28', amount: 640, state: 'paid'},
  {id: 'AT-4815', customer: 'Kishimoto Retail', plan: 'enterprise', date: 'Jun 27', amount: 9_800, state: 'paid'},
  {id: 'AT-4814', customer: 'Sable & Fir', plan: 'starter', date: 'Jun 27', amount: 98, state: 'failed'},
  {id: 'AT-4813', customer: 'Orbit Connect', plan: 'marketplace', date: 'Jun 26', amount: 1_120, state: 'paid'},
  {id: 'AT-4812', customer: 'Northlight Labs', plan: 'growth', date: 'Jun 26', amount: 1_340, state: 'open'},
];

const INVOICE_STATE: Record<
  InvoiceState,
  {label: string; dot: 'success' | 'neutral' | 'error'}
> = {
  paid: {label: 'Paid', dot: 'success'},
  open: {label: 'Open', dot: 'neutral'},
  failed: {label: 'Failed', dot: 'error'},
};

// ============= MATH =============

/** A named function because StyleX tries to evaluate inline lookups at build time. */
function indexOfPlan(id: PlanId | null): number {
  return PLANS.findIndex(p => p.id === id);
}

const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Split one point of revenue across plans; the parts always sum to the whole. */
function planPart(value: number, i: number, planIndex: number, key: 'share' | 'priorShare') {
  const weight = (p: Plan, seed: number) => p[key] * (1 + 0.09 * Math.sin(i * 0.9 + seed * 1.7));
  const sum = PLANS.reduce((acc, p, seed) => acc + weight(p, seed), 0);
  return (value * weight(PLANS[planIndex], planIndex)) / sum;
}

/** $ thousands to a short currency string. */
function money(thousands: number): string {
  const abs = Math.abs(thousands);
  if (abs >= 1000) return \`$\${(abs / 1000).toFixed(2)}M\`;
  if (abs >= 100) return \`$\${Math.round(abs)}K\`;
  return \`$\${abs.toFixed(1)}K\`;
}

const signed = (thousands: number) => \`\${thousands < 0 ? '−' : '+'}\${money(thousands)}\`;

/** Round gridline values strictly inside the plotted range. */
function niceTicks(lo: number, hi: number, count: number): number[] {
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(m => m * mag).find(size => size >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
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

// ============= STYLES =============

const s = stylex.create({
  // LayoutHeader brings 16px; this lines the brand up with the pane gutter.
  header: {paddingInline: {default: 'var(--spacing-4)', [PHONE]: 0}},
  control: {fontSize: '0.8125rem'},
  mark: {display: 'block', flexShrink: 0, color: 'var(--atlas)'},

  panes: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 11fr) minmax(0, 9fr)', [STACKED]: 'minmax(0, 1fr)'},
    minHeight: {default: 'calc(100dvh - 61px)', [STACKED]: 0},
    fontSize: 'var(--font-size-base)',
  },
  pane: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-8)',
    minWidth: 0,
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: {default: 'var(--spacing-7)', [PHONE]: 'var(--spacing-5)'},
  },
  primary: {backgroundColor: 'var(--color-background-surface)'},
  secondary: {
    borderInlineStartWidth: {default: 1, [STACKED]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    borderBlockStartWidth: {default: 0, [STACKED]: 1},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },

  // Headline that follows the pointer
  lead: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-3)', flexWrap: 'wrap'},
  leadText: {flexGrow: 1, minWidth: 0},
  headline: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: '2.625rem', [PHONE]: '2.1875rem'},
    lineHeight: 1.2,
    fontWeight: 600,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  leadNote: {
    fontSize: '0.8125rem',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  good: {color: 'var(--atlas-good)', fontWeight: 500},
  bad: {color: 'var(--atlas-bad)', fontWeight: 500},
  strong: {color: 'var(--color-text-primary)', fontWeight: 500},

  // Chart
  chart: {
    position: 'relative',
    marginBlockStart: 'var(--spacing-4)',
    borderRadius: 'var(--radius-inner)',
    cursor: 'crosshair',
    touchAction: 'pan-y',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 6,
  },
  axis: {fill: 'var(--color-text-secondary)', fontSize: 11, fontVariantNumeric: 'tabular-nums'},
  axisOn: {fill: 'var(--color-text-primary)', fontWeight: 600},
  legend: {
    display: 'flex',
    gap: 'var(--spacing-4)',
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 'var(--font-size-sm)',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},

  // Supporting stats
  stats: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    margin: 0,
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
  },
  stat: {
    display: {default: 'block', [PHONE]: 'flex'},
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingBlock: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    paddingInlineStart: {default: 'var(--spacing-5)', [PHONE]: 0},
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  statFirst: {paddingInlineStart: 0, borderInlineStartWidth: 0},
  statRule: {
    borderBlockStartWidth: {default: 0, [PHONE]: 1},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  statLabel: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  statValue: {
    margin: 0,
    fontSize: '1.25rem',
    lineHeight: 1.4,
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },

  // Movement
  sectionHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-3)',
  },
  move: {
    display: 'grid',
    gridTemplateColumns: {default: '92px minmax(0, 1fr) 76px', [PHONE]: '84px minmax(0, 1fr) 68px'},
    alignItems: 'center',
    height: 32,
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
  },
  moveTrack: {position: 'relative', height: 16},
  moveBar: {
    position: 'absolute',
    insetBlock: 0,
    borderRadius: 3,
    transitionProperty: 'left, width',
    transitionDuration: {default: 'var(--duration-medium)', [CALM]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  moveAxis: {position: 'absolute', insetBlock: -8, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  end: {textAlign: 'end'},

  // Plan mix
  mix: {display: 'flex', gap: 2, height: 14, marginBlockEnd: 'var(--spacing-3)'},
  mixPart: {
    borderRadius: 3,
    transitionProperty: 'opacity, flex-grow',
    transitionDuration: {default: 'var(--duration-fast)', [CALM]: '0s'},
  },
  dim: {opacity: 0.28},
  plan: {
    display: 'grid',
    gridTemplateColumns: {
      default: '10px minmax(0, 1fr) 44px 72px 56px',
      [PHONE]: '10px minmax(0, 1fr) 40px 64px 52px',
    },
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: 'calc(100% + 2 * var(--spacing-2))',
    marginInline: 'calc(-1 * var(--spacing-2))',
    minHeight: 44,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  planOn: {backgroundColor: 'var(--atlas-soft)'},
  swatch: {width: 10, height: 10, borderRadius: 3},
  planName: {display: 'block', fontSize: 'var(--font-size-base)', fontWeight: 500},
  muted: {color: 'var(--color-text-secondary)'},

  // Invoices
  invoice: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 56px 76px 124px',
      [PHONE]: 'minmax(0, 1fr) 64px 116px',
    },
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    minHeight: 44,
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  customer: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500},
  invoiceDate: {display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)'},
  invoiceState: {display: 'flex', alignItems: 'center', gap: 8, paddingInlineStart: 'var(--spacing-3)'},
  retry: {
    marginInlineStart: 'auto',
    height: 24,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 'var(--font-size-sm)',
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  empty: {paddingBlock: 'var(--spacing-8)'},
});

// ============= PIECES =============

/** Atlas Cloud's mark: stacked strata. */
function AtlasMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden {...stylex.props(s.mark)}>
      <path d="M12 2 22 7.5 12 13 2 7.5Z" fill="currentColor" />
      <path
        d="m2.5 12.3 9.5 5.2 9.5-5.2M2.5 16.8 12 22l9.5-5.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

function RevenueChart({
  labels,
  current,
  previous,
  active,
  onActiveChange,
}: {
  labels: string[];
  current: number[];
  previous: number[];
  active: number | null;
  onActiveChange: (index: number | null) => void;
}) {
  const [ref, width] = useElementWidth(700);
  const height = 300;
  const top = 10;
  const bottom = 28;
  const n = current.length;
  const lowest = Math.min(...current, ...previous);
  const highest = Math.max(...current, ...previous);
  const lo = lowest - (highest - lowest) * 0.3;
  const hi = highest + (highest - lowest) * 0.12;
  const inset = 6;
  // The scale does not start at zero, so the right gutter labels it.
  const plotEnd = width - 48;
  const x = (i: number) => inset + (i / (n - 1)) * (plotEnd - inset * 2);
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo)) * (height - top - bottom);
  const path = (xs: number[]) =>
    xs.map((v, i) => \`\${i ? 'L' : 'M'}\${x(i).toFixed(1)} \${y(v).toFixed(1)}\`).join('');
  const every = Math.ceil(n / Math.max(3, Math.floor(plotEnd / 84)));
  const grid = niceTicks(lo, hi, 4);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left - inset) / (plotEnd - inset * 2);
    onActiveChange(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') onActiveChange(null);
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    onActiveChange(active === null ? n - 1 : Math.max(0, Math.min(n - 1, active + step)));
  };

  return (
    <div
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label="Net revenue chart. Use left and right arrow keys to read values."
      onPointerMove={onPointerMove}
      onPointerLeave={() => onActiveChange(null)}
      onBlur={() => onActiveChange(null)}
      onKeyDown={onKeyDown}
      {...stylex.props(s.chart)}>
      <svg width={width} height={height} aria-hidden style={{display: 'block'}}>
        <defs>
          <linearGradient id="atlas-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--atlas)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--atlas)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {grid.map(value => (
          <g key={value}>
            <line x1="0" x2={plotEnd} y1={y(value)} y2={y(value)} stroke="var(--color-border)" />
            <text x={width} y={y(value) + 4} textAnchor="end" {...stylex.props(s.axis)}>
              \${Number(value.toFixed(1))}K
            </text>
          </g>
        ))}
        <path
          d={\`\${path(current)}L\${x(n - 1)} \${height - bottom}L\${x(0)} \${height - bottom}Z\`}
          fill="url(#atlas-area)"
        />
        <path
          d={path(previous)}
          fill="none"
          stroke="var(--color-data-neutral)"
          strokeWidth="1.5"
          strokeDasharray="3 4"
        />
        <path d={path(current)} fill="none" stroke="var(--atlas)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        {active !== null ? (
          <>
            <line x1={x(active)} x2={x(active)} y1={0} y2={height - bottom} stroke="var(--color-border-emphasized)" />
            <circle cx={x(active)} cy={y(previous[active])} r="3" fill="var(--color-data-neutral)" />
          </>
        ) : null}
        <circle
          cx={x(active ?? n - 1)}
          cy={y(current[active ?? n - 1])}
          r="4.5"
          fill="var(--atlas)"
          stroke="var(--color-background-surface)"
          strokeWidth="2"
        />
        {labels.map((label, i) => {
          const isActive = active === i;
          const isAnchor = (n - 1 - i) % every === 0 && (i === 0 || x(i) > 40);
          if (!isActive && (!isAnchor || (active !== null && Math.abs(x(i) - x(active)) < 48))) {
            return null;
          }
          const anchor = x(i) < 24 ? 'start' : x(i) > plotEnd - 24 ? 'end' : 'middle';
          return (
            <text
              key={label}
              x={anchor === 'start' ? 0 : anchor === 'end' ? plotEnd : x(i)}
              y={height - 6}
              textAnchor={anchor}
              {...stylex.props(s.axis, isActive && s.axisOn)}>
              {label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

/** Four recurring-revenue movements on a shared zero line. */
function MovementBars({values}: {values: number[]}) {
  const gain = Math.max(...values, 0.1);
  const loss = Math.max(...values.map(v => -v), 0.1);
  const zero = (loss / (gain + loss)) * 100;
  return (
    <div>
      {values.map((value, i) => {
        const size = (Math.abs(value) / (gain + loss)) * 100;
        return (
          <div key={MOVEMENTS[i]} {...stylex.props(s.move)}>
            <span>{MOVEMENTS[i]}</span>
            <span {...stylex.props(s.moveTrack)}>
              <span
                {...stylex.props(s.moveBar)}
                style={{
                  left: \`\${value < 0 ? zero - size : zero}%\`,
                  width: \`\${size}%\`,
                  backgroundColor: value < 0 ? 'var(--color-data-neutral)' : 'var(--atlas)',
                }}
              />
              <span {...stylex.props(s.moveAxis)} style={{left: \`\${zero}%\`}} />
            </span>
            <span {...stylex.props(s.end)}>{signed(value)}</span>
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

export default function DashboardSplitTemplate() {
  const [range, setRange] = useState<RangeId>('30d');
  const [planId, setPlanId] = useState<PlanId | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [retried, setRetried] = useState<string[]>([]);
  const [exported, setExported] = useState<string | null>(null);
  const isPhone = useMediaQuery('(max-width: 640px)');

  const fixture = RANGES[range];
  const planIndex = indexOfPlan(planId);
  const plan = planIndex >= 0 ? PLANS[planIndex] : null;

  const byPlan = useMemo(
    () =>
      PLANS.map((_, index) => ({
        current: fixture.current.map((v, i) => planPart(v, i, index, 'share')),
        previous: fixture.previous.map((v, i) => planPart(v, i, index, 'priorShare')),
      })),
    [fixture],
  );
  const series = plan ? byPlan[planIndex] : fixture;
  const periodTotal = total(fixture.current);

  const at = active === null ? null : Math.min(active, series.current.length - 1);
  const now = at === null ? total(series.current) : series.current[at];
  const before = at === null ? total(series.previous) : series.previous[at];
  const change = (now / before - 1) * 100;

  const movement = fixture.movement.map((v, i) => v * (plan ? plan.movement[i] : 1));
  const customers = plan ? plan.customers : total(PLANS.map(p => p.customers));
  const rangeDays = Number.parseInt(range, 10);
  const perCustomer = (total(series.current) * 1000 * (30 / rangeDays)) / customers;

  const stateOf = (invoice: Invoice): InvoiceState =>
    retried.includes(invoice.id) ? 'paid' : invoice.state;
  const invoices = INVOICES.filter(invoice => !plan || invoice.plan === plan.id);
  const failed = invoices.filter(invoice => stateOf(invoice) === 'failed');

  const viewKey = \`\${range}-\${planId ?? 'all'}\`;
  const exportCsv = () => {
    const rows = fixture.labels.map((label, i) =>
      [label, series.current[i].toFixed(1), series.previous[i].toFixed(1)].join(','),
    );
    const url = URL.createObjectURL(
      new Blob([['date,net_revenue_k,prior_k', ...rows].join('\\n')], {type: 'text/csv'}),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = \`atlas-revenue-\${viewKey}.csv\`;
    link.click();
    URL.revokeObjectURL(url);
    setExported(viewKey);
  };

  const stats = [
    {
      label: 'New subscriptions',
      value: Math.round(fixture.subscriptions * (plan ? plan.movement[0] : 1)).toLocaleString('en-US'),
    },
    {label: 'Paying customers', value: customers.toLocaleString('en-US')},
    {
      label: 'Monthly revenue per customer',
      value: \`$\${Math.round(perCustomer).toLocaleString('en-US')}\`,
    },
  ];

  return (
    <Layout
      height="fill"
      style={THEME}
      header={
        <LayoutHeader hasDivider xstyle={s.header}>
          <HStack gap={3} vAlign="center">
            <StackItem size="fill">
              <HStack gap={2} vAlign="center">
                <AtlasMark />
                <Heading level={3} accessibilityLevel={1} maxLines={1}>
                  Revenue
                </Heading>
              </HStack>
            </StackItem>
            <SegmentedControl
              label="Time range"
              size="sm"
              xstyle={s.control}
              value={range}
              onChange={value => setRange(value as RangeId)}>
              {RANGE_IDS.map(id => (
                <SegmentedControlItem key={id} value={id} label={id} />
              ))}
            </SegmentedControl>
            <Button
              label={exported === viewKey ? 'Exported' : 'Export CSV'}
              size="sm"
              variant="secondary"
              isIconOnly={isPhone}
              xstyle={s.control}
              icon={<Icon icon={exported === viewKey ? CheckIcon : DownloadIcon} size="sm" />}
              onClick={exportCsv}
            />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} label="Revenue dashboard">
          <div {...stylex.props(s.panes)}>
            {/* Left pane: how much, and why it moved */}
            <section aria-label="Net revenue" {...stylex.props(s.pane, s.primary)}>
              <div>
                <div {...stylex.props(s.lead)}>
                  <div {...stylex.props(s.leadText)}>
                    <Heading level={4} accessibilityLevel={2}>
                      {plan ? \`\${plan.name} net revenue\` : 'Net revenue'}
                    </Heading>
                    <div aria-live="polite" {...stylex.props(s.headline)}>
                      {money(now)}
                    </div>
                    <span {...stylex.props(s.leadNote)}>
                      <span {...stylex.props(change < 0 ? s.bad : s.good)}>
                        {change < 0 ? '−' : '+'}
                        {Math.abs(change).toFixed(1)}%
                      </span>{' '}
                      from {money(before)}{' '}
                      {at === null ? \`in the \${fixture.prior}\` : \`at this point in the \${fixture.prior}\`}
                    </span>
                  </div>
                  {plan ? (
                    <Button
                      label="All plans"
                      size="sm"
                      variant="ghost"
                      xstyle={s.control}
                      icon={<Icon icon={XIcon} size="sm" />}
                      onClick={() => setPlanId(null)}
                    />
                  ) : null}
                </div>
                <RevenueChart
                  labels={fixture.labels}
                  current={series.current}
                  previous={series.previous}
                  active={at}
                  onActiveChange={setActive}
                />
                <div {...stylex.props(s.legend)}>
                  <span {...stylex.props(s.legendItem)}>
                    <svg width="14" height="8" aria-hidden>
                      <path d="M0 4H14" stroke="var(--atlas)" strokeWidth="2.25" />
                    </svg>
                    This period, {fixture.unit}
                  </span>
                  <span {...stylex.props(s.legendItem)}>
                    <svg width="14" height="8" aria-hidden>
                      <path d="M0 4H14" stroke="var(--color-data-neutral)" strokeWidth="1.5" strokeDasharray="3 3" />
                    </svg>
                    {fixture.prior[0].toUpperCase() + fixture.prior.slice(1)}
                  </span>
                </div>
              </div>

              <dl {...stylex.props(s.stats)}>
                {stats.map((stat, i) => (
                  <div key={stat.label} {...stylex.props(s.stat, i === 0 ? s.statFirst : s.statRule)}>
                    <dt {...stylex.props(s.statLabel)}>{stat.label}</dt>
                    <dd {...stylex.props(s.statValue)}>{stat.value}</dd>
                  </div>
                ))}
              </dl>

              <div>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={4} accessibilityLevel={2}>
                    Monthly recurring revenue
                  </Heading>
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    Net {signed(total(movement))}
                  </Text>
                </div>
                <MovementBars values={movement} />
              </div>
            </section>

            {/* Right pane: from whom */}
            <section aria-label="Plans and invoices" {...stylex.props(s.pane, s.secondary)}>
              <div>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={4} accessibilityLevel={2}>
                    Revenue by plan
                  </Heading>
                  <Text type="supporting" color="secondary">
                    Select a plan to focus
                  </Text>
                </div>
                <div aria-hidden {...stylex.props(s.mix)}>
                  {PLANS.map((p, i) => (
                    <span
                      key={p.id}
                      {...stylex.props(s.mixPart, plan !== null && plan.id !== p.id && s.dim)}
                      style={{
                        flexGrow: total(byPlan[i].current) / periodTotal,
                        flexBasis: 0,
                        backgroundColor: p.color,
                      }}
                    />
                  ))}
                </div>
                {PLANS.map((p, i) => {
                  const amount = total(byPlan[i].current);
                  const growth = (amount / total(byPlan[i].previous) - 1) * 100;
                  const isOn = p.id === planId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={isOn}
                      onClick={() => setPlanId(isOn ? null : p.id)}
                      {...stylex.props(s.plan, isOn && s.planOn)}>
                      <span {...stylex.props(s.swatch)} style={{backgroundColor: p.color}} />
                      <span {...stylex.props(s.planName)}>{p.name}</span>
                      <span {...stylex.props(s.end, s.muted)}>
                        {Math.round((amount / periodTotal) * 100)}%
                      </span>
                      <span {...stylex.props(s.end, s.strong)}>{money(amount)}</span>
                      <span {...stylex.props(s.end, growth < 0 ? s.bad : s.good)}>
                        {growth < 0 ? '−' : '+'}
                        {Math.abs(growth).toFixed(0)}%
                      </span>
                    </button>
                  );
                })}
              </div>

              <div>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={4} accessibilityLevel={2}>
                    Recent invoices
                  </Heading>
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {failed.length > 0
                      ? \`\${failed.length} failed, $\${total(failed.map(f => f.amount)).toLocaleString('en-US')}\`
                      : 'No failed payments'}
                  </Text>
                </div>
                {invoices.length > 0 ? (
                  <ul {...stylex.props(s.list)}>
                    {invoices.map(invoice => {
                      const state = stateOf(invoice);
                      return (
                        <li key={invoice.id} {...stylex.props(s.invoice)}>
                          <span {...stylex.props(s.customer)}>{invoice.customer}</span>
                          <span {...stylex.props(s.invoiceDate)}>{invoice.date}</span>
                          <span {...stylex.props(s.end)}>
                            \${invoice.amount.toLocaleString('en-US')}
                          </span>
                          <span {...stylex.props(s.invoiceState, s.muted)}>
                            <StatusDot
                              variant={INVOICE_STATE[state].dot}
                              label={INVOICE_STATE[state].label}
                            />
                            {INVOICE_STATE[state].label}
                            {state === 'failed' ? (
                              <button
                                type="button"
                                aria-label={\`Retry payment from \${invoice.customer}\`}
                                onClick={() => setRetried(prev => [...prev, invoice.id])}
                                {...stylex.props(s.retry)}>
                                Retry
                              </button>
                            ) : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      isCompact
                      headingLevel={3}
                      icon={<Icon icon={ReceiptIcon} size="lg" color="secondary" />}
                      title="No invoices yet"
                      description="Invoices for this plan will show up here."
                    />
                  </div>
                )}
              </div>
            </section>
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};