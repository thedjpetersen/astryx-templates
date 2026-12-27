var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file dashboard-tabbed.tsx
 * @input Deterministic fixtures only (seeded daily series, funnel rates per
 *   device, traffic sources, product catalogue, and storefront issues)
 * @output Storefront analytics for "Harbor", an online goods shop. Four tabs
 *   share one frame and one reporting window, and each tab gets the picture its
 *   question needs: a purchase funnel, a visit heatmap, a product treemap, and
 *   an error timeline with a working issue list.
 * @position Page template; emitted by \`astryx template dashboard-tabbed\`
 *
 * Frame: LayoutHeader holds the title row and the TabList; LayoutContent holds
 *   the active tab panel.
 * Container policy: headline stats sit on the page. Each visual or table is a
 *   Card.
 * Responsive contract:
 * - >960px: widget pairs sit side by side. <=960px: they stack in reading order.
 * - <=640px: stats go 2x2, tables drop their middle column, the tab bar scrolls
 *   sideways inside itself, and heatmap cells shrink with the card.
 * Fixture policy: window ends Jun 28, 2026; no clocks, randomness, or network.
 */

import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {
  HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  StackItem,
} from '@astryxdesign/core/Layout';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {
  Table,
  pixel,
  proportional,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {Heading} from '@astryxdesign/core/Text';
import {useMediaQuery} from '@astryxdesign/core/hooks';

// ============= BRAND + SEMANTIC COLOR =============

/** Scheme pairs stay out of stylex.create so light-dark() is never downleveled. */
const THEME = {
  // A viewport-tall frame keeps the header pinned while content scrolls.
  height: '100dvh',
  '--harbor': 'light-dark(#C2491D, #F28A5B)',
  '--harbor-soft': 'light-dark(#FBE9E1, #44302A)',
  '--harbor-mid': 'light-dark(#EBB49E, #8A5441)',
  '--harbor-selected': 'light-dark(#FDF3EE, #33292A)',
  '--harbor-ink': 'light-dark(#24384F, #9DB4CF)',
  '--harbor-good': 'light-dark(#0D7A2B, #5FD38A)',
  '--harbor-bad': 'light-dark(#C0142F, #FF8A94)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 960px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type RangeId = '7d' | '30d' | '90d';
type TabId = 'overview' | 'traffic' | 'revenue' | 'quality';
type Device = 'all' | 'mobile' | 'desktop';

const RANGE_OPTIONS = [
  {value: '7d', label: 'Last 7 days'},
  {value: '30d', label: 'Last 30 days'},
  {value: '90d', label: 'Last 13 weeks'},
];

interface RangeSpec {
  sessions: number;
  bars: number;
  daysPerBar: number;
  /** Relative checkout success, and average order value in dollars. */
  checkoutLift: number;
  orderValue: number;
}

const RANGES: Record<RangeId, RangeSpec> = {
  '7d': {sessions: 104_270, bars: 7, daysPerBar: 1, checkoutLift: 1.03, orderValue: 88.1},
  '30d': {sessions: 412_806, bars: 30, daysPerBar: 1, checkoutLift: 1, orderValue: 86.4},
  '90d': {sessions: 1_184_900, bars: 13, daysPerBar: 7, checkoutLift: 0.97, orderValue: 84.9},
};

const LAST_DAY = Date.UTC(2026, 5, 28);

function barLabel(range: RangeId, i: number): string {
  const {bars, daysPerBar} = RANGES[range];
  const at = new Date(LAST_DAY - (bars - 1 - i) * daysPerBar * 86_400_000);
  return at.toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
}

/** A seeded daily series that sums to \`sum\`. Weekends run higher. */
function series(range: RangeId, sum: number, seed: number, trend: number): number[] {
  const {bars, daysPerBar} = RANGES[range];
  const raw = Array.from({length: bars}, (_, i) => {
    const fromEnd = bars - 1 - i;
    const weekend = daysPerBar === 1 && (fromEnd % 7 === 0 || fromEnd % 7 === 1) ? 0.16 : 0;
    return 1 + trend * (i / bars) + weekend + 0.06 * Math.sin(i * 1.9 + seed);
  });
  const scale = sum / raw.reduce((a, b) => a + b, 0);
  return raw.map(v => v * scale);
}

// --- Funnel: share of the previous step that continues ----------------

const FUNNEL_STEPS = ['Viewed a product', 'Added to cart', 'Started checkout', 'Placed an order'];

const DEVICE_RATES: Record<'mobile' | 'desktop', {share: number; steps: number[]}> = {
  mobile: {share: 0.68, steps: [0.54, 0.212, 0.43, 0.225]},
  desktop: {share: 0.32, steps: [0.606, 0.262, 0.5, 0.28]},
};

/** Visitor counts at each stage, sessions first. */
function funnel(range: RangeId, device: Device): number[] {
  const {sessions, checkoutLift} = RANGES[range];
  if (device === 'all') {
    const mobile = funnel(range, 'mobile');
    const desktop = funnel(range, 'desktop');
    return mobile.map((count, i) => count + desktop[i]);
  }
  const {share, steps} = DEVICE_RATES[device];
  const counts = [sessions * share];
  steps.forEach((rate, i) => {
    counts.push(counts[i] * rate * (i === steps.length - 1 ? checkoutLift : 1));
  });
  return counts;
}

// --- Tables -----------------------------------------------------------

interface LandingRow extends Record<string, unknown> {
  id: string;
  share: number;
  conversion: number;
}

const LANDING_PAGES: LandingRow[] = [
  {id: '/collections/summer-linen', share: 0.117, conversion: 2.1},
  {id: '/products/harbor-tote', share: 0.089, conversion: 1.8},
  {id: '/', share: 0.081, conversion: 1.2},
  {id: '/collections/new-arrivals', share: 0.067, conversion: 1.5},
  {id: '/products/atlas-sneaker', share: 0.051, conversion: 2.6},
  {id: '/pages/gift-guide', share: 0.036, conversion: 0.9},
];

interface Source {
  id: string;
  share: number;
  /** Hour the source peaks, and how much weekends matter to it. */
  peak: number;
  weekend: number;
}

const SOURCES: Source[] = [
  {id: 'Organic search', share: 0.34, peak: 20, weekend: 0.12},
  {id: 'Direct', share: 0.22, peak: 12, weekend: -0.05},
  {id: 'Paid social', share: 0.17, peak: 22, weekend: 0.3},
  {id: 'Email', share: 0.12, peak: 9, weekend: -0.45},
  {id: 'Referral', share: 0.09, peak: 15, weekend: 0.05},
  {id: 'Affiliates', share: 0.06, peak: 18, weekend: 0.18},
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type ProductGlyph = 'shoe' | 'tote' | 'jacket' | 'shirt' | 'cap' | 'sock';

interface ProductRow extends Record<string, unknown> {
  id: string;
  glyph: ProductGlyph;
  share: number;
  price: number;
  refunds: number;
  /** Treemap cell as fractions of the canvas. Areas equal \`share\`. */
  cell: [x: number, y: number, w: number, h: number];
}

const PRODUCTS: ProductRow[] = [
  {id: 'Atlas Sneaker', glyph: 'shoe', share: 0.319, price: 129, refunds: 2.4, cell: [0, 0, 0.513, 0.622]},
  {id: 'Harbor Tote', glyph: 'tote', share: 0.194, price: 55, refunds: 0.9, cell: [0, 0.622, 0.513, 0.378]},
  {id: 'Field Jacket', glyph: 'jacket', share: 0.18, price: 140, refunds: 3.1, cell: [0.513, 0, 0.291, 0.618]},
  {id: 'Summer Linen Shirt', glyph: 'shirt', share: 0.121, price: 62, refunds: 1.6, cell: [0.804, 0, 0.196, 0.618]},
  {id: 'Coastline Cap', glyph: 'cap', share: 0.106, price: 28, refunds: 0.4, cell: [0.513, 0.618, 0.277, 0.382]},
  {id: 'Trail Sock 3-Pack', glyph: 'sock', share: 0.08, price: 18, refunds: 0.2, cell: [0.79, 0.618, 0.21, 0.382]},
];

const DISCOUNT_RATE = 0.0341;

interface Issue {
  id: string;
  title: string;
  area: string;
  hits: number;
  severity: 'error' | 'warning' | 'neutral';
}

const ISSUES: Issue[] = [
  {id: 'QA-412', title: 'Payments declined after a 3-D Secure retry', area: 'Checkout', hits: 412, severity: 'error'},
  {id: 'QA-408', title: 'Product gallery images time out', area: 'Storefront', hits: 186, severity: 'warning'},
  {id: 'QA-405', title: 'Search finds nothing for hyphenated terms', area: 'Search', hits: 121, severity: 'warning'},
  {id: 'QA-399', title: 'Gift card balance rounds down on split payment', area: 'Checkout', hits: 57, severity: 'neutral'},
  {id: 'QA-396', title: 'Wishlist loses items when accounts merge', area: 'Accounts', hits: 31, severity: 'neutral'},
];

/** Seconds until the main content shows, median and 95th percentile. */
const PAGE_LOADS = [
  {name: 'Home', p50: 0.9, p95: 1.8},
  {name: 'Collection', p50: 1.1, p95: 2.2},
  {name: 'Product', p50: 1.4, p95: 3.1},
  {name: 'Cart', p50: 0.7, p95: 1.4},
  {name: 'Checkout', p50: 1.2, p95: 2.4},
];
const LOAD_TARGET = 2.5;
const LOAD_MAX = 3.5;

// ============= FORMATTERS =============

const count = (value: number) => Math.round(value).toLocaleString('en-US');
const dollars = (value: number) => \`$\${count(value)}\`;
const compact = (value: number) =>
  value >= 1000 ? \`\${Number((value / 1000).toFixed(1))}k\` : String(Math.round(value));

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
  // LayoutHeader brings 16px; this lines the brand up with the page gutter.
  header: {
    paddingInline: {default: 'var(--spacing-2)', [PHONE]: 0},
    paddingBlockEnd: 0,
  },
  control: {fontSize: '0.8125rem'},
  // Pull the first tab's inner padding out so its label meets the gutter.
  tabs: {marginBlockStart: 'var(--spacing-2)', marginInlineStart: 'calc(-1 * var(--spacing-3))', fontSize: 'var(--font-size-base)'},
  mark: {display: 'block', flexShrink: 0, color: 'var(--harbor)'},
  page: {
    maxWidth: 1392,
    marginInline: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    fontSize: 'var(--font-size-base)',
  },

  // Headline stats
  stats: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    gap: 'var(--spacing-4)',
    margin: 0,
    paddingBlockEnd: 'var(--spacing-2)',
  },
  statLabel: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  statValue: {
    margin: 0,
    fontSize: {default: '1.8125rem', [PHONE]: '1.5rem'},
    lineHeight: 1.25,
    fontWeight: 600,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
  },
  statDelta: {
    margin: 0,
    fontSize: 'var(--font-size-sm)',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  good: {color: 'var(--harbor-good)', fontWeight: 500},
  bad: {color: 'var(--harbor-bad)', fontWeight: 500},

  // Layout grids
  even: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [STACKED]: 'minmax(0, 1fr)'},
    gap: 'var(--spacing-4)',
  },
  wide: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [STACKED]: 'minmax(0, 1fr)'},
    gap: 'var(--spacing-4)',
  },
  cardHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 'var(--spacing-2)',
    minHeight: 28,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
  },
  cardBody: {
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockEnd: 'var(--spacing-4)',
  },
  tableWrap: {
    paddingInline: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    paddingBlockEnd: 'var(--spacing-2)',
  },
  readout: {
    fontSize: '0.8125rem',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // Bars over time
  bars: {position: 'relative', touchAction: 'pan-y'},
  axis: {fill: 'var(--color-text-secondary)', fontSize: 11, fontVariantNumeric: 'tabular-nums'},
  tip: {
    position: 'absolute',
    insetBlockStart: 0,
    minWidth: 156,
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-inner)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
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
  legend: {display: 'flex', gap: 'var(--spacing-4)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)'},
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  legendSwatch: {width: 10, height: 10, borderRadius: 3},

  // Funnel
  funnel: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
  },
  funnelTrack: {
    position: 'relative',
    height: 208,
    borderRadius: 'var(--radius-inner)',
    overflow: 'hidden',
    backgroundColor: 'var(--harbor-soft)',
    // Hatching marks the visitors who left at this step.
    backgroundImage:
      'repeating-linear-gradient(135deg, transparent 0 5px, var(--color-background-card) 5px 6px)',
  },
  funnelFill: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    backgroundColor: 'var(--harbor)',
    transitionProperty: 'height',
    transitionDuration: {default: 'var(--duration-medium)', [CALM]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  funnelRate: {
    position: 'absolute',
    insetInlineStart: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    insetBlockStart: 'var(--spacing-2)',
    paddingInline: 6,
    borderRadius: 6,
    backgroundColor: 'var(--color-background-card)',
    fontSize: '1.0625rem',
    lineHeight: '26px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  funnelCount: {
    display: 'block',
    marginBlockStart: 'var(--spacing-2)',
    fontSize: {default: '0.9375rem', [PHONE]: '0.8125rem'},
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  funnelLabel: {
    display: 'block',
    fontSize: 'var(--font-size-sm)',
    lineHeight: 1.4,
    color: 'var(--color-text-secondary)',
  },

  // Tables
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  path: {
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: '0.8125rem', [PHONE]: '0.6875rem'},
  },

  // Heatmap
  heat: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', rowGap: 3},
  heatDay: {fontSize: 11, lineHeight: 1, alignSelf: 'center', color: 'var(--color-text-secondary)'},
  heatRow: {display: 'grid', gridTemplateColumns: 'repeat(24, minmax(0, 1fr))', gap: {default: 3, [PHONE]: 1.5}},
  heatCell: {
    height: {default: 34, [PHONE]: 26},
    borderRadius: {default: 5, [PHONE]: 2},
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: {default: 'transparent', ':hover': {default: null, [HOVER]: 'var(--color-text-primary)'}},
    outlineOffset: 0,
  },
  heatHours: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 11,
    color: 'var(--color-text-secondary)',
    paddingBlockStart: 4,
    fontVariantNumeric: 'tabular-nums',
  },

  // Source list
  source: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    rowGap: 6,
    width: 'calc(100% + 2 * var(--spacing-2))',
    marginInline: 'calc(-1 * var(--spacing-2))',
    paddingInline: 'var(--spacing-2)',
    paddingBlock: 7,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: '0.8125rem',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  sourceOn: {backgroundColor: 'var(--harbor-selected)'},
  sourceTrack: {
    gridColumn: '1 / -1',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--harbor-soft)',
    overflow: 'hidden',
  },
  sourceFill: {display: 'block', height: '100%', borderRadius: 2, backgroundColor: 'var(--harbor)'},

  // Treemap
  treemap: {position: 'relative', height: {default: 288, [PHONE]: 320}},
  treeCell: {
    position: 'absolute',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    overflow: 'hidden',
    paddingBlock: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    paddingInline: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-card)',
    borderRadius: 10,
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
  },
  treeOn: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)'},
  treeName: {fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.3},
  treeValue: {
    fontSize: {default: '1.25rem', [PHONE]: '0.9375rem'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },
  product: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 500,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  thumb: {
    flexShrink: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--harbor-soft)',
    color: 'var(--harbor)',
  },

  treeGlyph: {
    position: 'absolute',
    insetInlineEnd: 'var(--spacing-2)',
    insetBlockEnd: 'var(--spacing-1)',
    color: 'var(--harbor)',
    opacity: 0.5,
    pointerEvents: 'none',
    display: {default: 'block', [PHONE]: 'none'},
  },

  // Page load ranges
  load: {
    display: 'grid',
    gridTemplateColumns: {default: '96px minmax(0, 1fr) 96px', [PHONE]: '76px minmax(0, 1fr) 84px'},
    alignItems: 'center',
    height: 34,
    fontSize: '0.8125rem',
  },
  loadTrack: {position: 'relative', height: 34},
  loadTarget: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  loadSpan: {position: 'absolute', insetBlockStart: 12, height: 10, borderRadius: 5},
  end: {textAlign: 'end'},

  // Issues
  issues: {margin: 0, padding: 0, listStyleType: 'none'},
  issue: {
    display: 'grid',
    gridTemplateColumns: '10px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  issueTitle: {margin: 0, fontWeight: 500, lineHeight: 1.4, textWrap: 'pretty'},
  issueDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  issueMeta: {
    margin: 0,
    fontSize: 'var(--font-size-sm)',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
});

// ============= SHARED PIECES =============

/** Harbor's mark: a lighthouse beam. */
function HarborMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden {...stylex.props(s.mark)}>
      <rect width="24" height="24" rx="7" fill="currentColor" />
      <path d="M10.2 9.5h3.6L15 19H9Z" fill="var(--color-background-card)" />
      <path
        d="M12 6.6 18.5 4M12 6.6 18.5 9M12 6.6 5.5 4M12 6.6 5.5 9"
        stroke="var(--color-background-card)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface StatSpec {
  label: string;
  value: string;
  delta: string;
  tone: 'good' | 'bad' | 'flat';
}

function StatRow({stats}: {stats: StatSpec[]}) {
  return (
    <dl {...stylex.props(s.stats)}>
      {stats.map(stat => (
        <div key={stat.label}>
          <dt {...stylex.props(s.statLabel)}>{stat.label}</dt>
          <dd {...stylex.props(s.statValue)}>{stat.value}</dd>
          <dd {...stylex.props(s.statDelta)}>
            <span {...stylex.props(stat.tone === 'good' && s.good, stat.tone === 'bad' && s.bad)}>
              {stat.delta}
            </span>{' '}
            {stat.tone === 'flat' ? null : 'on the period before'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Panel({
  title,
  aside,
  isTable = false,
  children,
}: {
  title: string;
  aside?: ReactNode;
  isTable?: boolean;
  children: ReactNode;
}) {
  return (
    <Card padding={0}>
      <div {...stylex.props(s.cardHead)}>
        <Heading level={4} accessibilityLevel={2}>
          {title}
        </Heading>
        {aside}
      </div>
      <div {...stylex.props(isTable ? s.tableWrap : s.cardBody)}>{children}</div>
    </Card>
  );
}

interface BarStack {
  name: string;
  color: string;
  values: number[];
}

/** Stacked bars over the reporting window, with a hover readout per bar. */
function TimeBars({range, stacks, height}: {range: RangeId; stacks: BarStack[]; height: number}) {
  const [ref, width] = useElementWidth(900);
  const [active, setActive] = useState<number | null>(null);
  const n = stacks[0].values.length;
  const totals = Array.from({length: n}, (_, i) => stacks.reduce((sum, b) => sum + b.values[i], 0));
  const rawStep = Math.max(...totals) / 3;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(m => m * mag).find(size => size >= rawStep) ?? rawStep;
  const ticks = [0, step, step * 2, step * 3];
  const left = 38;
  const base = height - 24;
  const band = (width - left) / n;
  const barWidth = Math.min(44, Math.max(3, band * 0.7));
  const y = (v: number) => base - (v / (step * 3)) * (base - 10);
  const every = Math.ceil(n / Math.max(3, Math.floor(width / 96)));
  const at = active === null ? null : Math.min(active, n - 1);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
    setActive(x < 0 ? null : Math.min(n - 1, Math.floor(x / band)));
  };

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setActive(null)}
      {...stylex.props(s.bars)}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={\`\${stacks.map(b => b.name).join(' and ')} from \${barLabel(range, 0)} to \${barLabel(range, n - 1)}. Latest: \${count(totals[n - 1])}.\`}
        style={{display: 'block'}}>
        {ticks.map(tick => (
          <g key={tick}>
            <line x1={left} x2={width} y1={y(tick) + 0.5} y2={y(tick) + 0.5} stroke="var(--color-border)" />
            <text x={left - 8} y={y(tick) + 4} textAnchor="end" {...stylex.props(s.axis)}>
              {compact(tick)}
            </text>
          </g>
        ))}
        {totals.map((_, i) => {
          let floor = 0;
          const x = left + band * i + (band - barWidth) / 2;
          return (
            <g key={i} opacity={at === null || at === i ? 1 : 0.45}>
              {stacks.map(stack => {
                const from = floor;
                floor += stack.values[i];
                return (
                  <rect
                    key={stack.name}
                    x={x}
                    y={y(floor)}
                    width={barWidth}
                    height={Math.max(0, y(from) - y(floor) - (from > 0 ? 1.5 : 0))}
                    rx={Math.min(3, barWidth / 3)}
                    fill={stack.color}
                  />
                );
              })}
            </g>
          );
        })}
        {totals.map((_, i) =>
          (n - 1 - i) % every === 0 ? (
            <text
              key={i}
              x={i === n - 1 && band < 40 ? width : left + band * (i + 0.5)}
              y={height - 5}
              textAnchor={i === n - 1 && band < 40 ? 'end' : 'middle'}
              {...stylex.props(s.axis)}>
              {barLabel(range, i)}
            </text>
          ) : null,
        )}
      </svg>
      {at !== null ? (
        <div
          {...stylex.props(s.tip)}
          style={
            at < n / 2
              ? {left: left + band * (at + 1) + 6}
              : {right: width - left - band * at + 6}
          }>
          <span {...stylex.props(s.strong)}>
            {RANGES[range].daysPerBar === 7 ? 'Week ending ' : ''}
            {barLabel(range, at)}
          </span>
          {stacks.map(stack => (
            <div key={stack.name} {...stylex.props(s.tipRow)}>
              <span>{stack.name}</span>
              <span {...stylex.props(s.strong)}>{count(stack.values[at])}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ============= OVERVIEW =============

function OverviewTab({range, isPhone}: {range: RangeId; isPhone: boolean}) {
  const [device, setDevice] = useState<Device>('all');
  const spec = RANGES[range];
  const everyone = funnel(range, 'all');
  const orders = everyone[4];
  const gross = orders * spec.orderValue;
  const stages = funnel(range, device);

  const columns: TableColumn<LandingRow>[] = [
    {
      key: 'id',
      header: 'Landing page',
      width: proportional(1, {minWidth: 140}),
      renderCell: row => <span {...stylex.props(s.path)}>{row.id}</span>,
    },
    ...(isPhone
      ? []
      : [
          {
            key: 'sessions',
            header: 'Sessions',
            width: pixel(92),
            align: 'end' as const,
            renderCell: (row: LandingRow) => (
              <span {...stylex.props(s.num)}>{count(row.share * spec.sessions)}</span>
            ),
          },
        ]),
    {
      key: 'conversion',
      header: isPhone ? 'Conv.' : 'Conversion',
      width: pixel(isPhone ? 68 : 104),
      align: 'end',
      renderCell: row => <span {...stylex.props(s.num)}>{row.conversion.toFixed(1)}%</span>,
    },
    {
      key: 'revenue',
      header: 'Revenue',
      width: pixel(92),
      align: 'end',
      renderCell: row => (
        <span {...stylex.props(s.num)}>
          {dollars(((row.share * spec.sessions * row.conversion) / 100) * spec.orderValue)}
        </span>
      ),
    },
  ];

  return (
    <>
      <StatRow
        stats={[
          {label: 'Sessions', value: count(spec.sessions), delta: '+8.2%', tone: 'good'},
          {label: 'Conversion rate', value: \`\${((orders / spec.sessions) * 100).toFixed(2)}%\`, delta: '+0.11 pts', tone: 'good'},
          {label: 'Orders', value: count(orders), delta: '+16.1%', tone: 'good'},
          {label: 'Gross revenue', value: dollars(gross), delta: '+19.4%', tone: 'good'},
        ]}
      />
      <Panel
        title="Sessions"
        aside={
          <span {...stylex.props(s.readout)}>
            {spec.daysPerBar === 7 ? 'Weekly total' : 'Daily total'}
          </span>
        }>
        <TimeBars
          range={range}
          height={216}
          stacks={[{name: 'Sessions', color: 'var(--harbor-ink)', values: series(range, spec.sessions, 1, 0.18)}]}
        />
      </Panel>
      <div {...stylex.props(s.even)}>
        <Panel
          title="From visit to order"
          aside={
            <SegmentedControl
              label="Device"
              size="sm"
              xstyle={s.control}
              value={device}
              onChange={value => setDevice(value as Device)}>
              <SegmentedControlItem value="all" label="All" />
              <SegmentedControlItem value="mobile" label="Mobile" />
              <SegmentedControlItem value="desktop" label="Desktop" />
            </SegmentedControl>
          }>
          <div {...stylex.props(s.funnel)}>
            {FUNNEL_STEPS.map((label, i) => {
              const rate = stages[i + 1] / stages[i];
              return (
                <div key={label}>
                  <div {...stylex.props(s.funnelTrack)}>
                    <div {...stylex.props(s.funnelFill)} style={{height: \`\${rate * 100}%\`}} />
                    <span {...stylex.props(s.funnelRate)}>{Math.round(rate * 100)}%</span>
                  </div>
                  <span {...stylex.props(s.funnelCount)}>{count(stages[i + 1])}</span>
                  <span {...stylex.props(s.funnelLabel)}>{label}</span>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel title="Top landing pages" isTable>
          <Table<LandingRow>
            aria-label="Top landing pages"
            data={LANDING_PAGES}
            columns={columns}
            idKey="id"
            density="compact"
            dividers="rows"
            textOverflow="truncate"
            hasHover
          />
        </Panel>
      </div>
    </>
  );
}

// ============= TRAFFIC =============

function visits(source: Source, day: number, hour: number): number {
  const wrap = Math.min(Math.abs(hour - source.peak), 24 - Math.abs(hour - source.peak));
  const night = hour < 6 ? 0.28 : 1;
  const weekend = day >= 5 ? 1 + source.weekend : 1;
  const grain = 1 + 0.07 * Math.sin(day * 2.7 + hour * 1.3);
  return source.share * (0.16 + Math.exp(-(wrap * wrap) / 22)) * night * weekend * grain;
}

const HOURS = Array.from({length: 24}, (_, hour) => hour);
const clock = (hour: number) => \`\${String(hour).padStart(2, '0')}:00\`;

function TrafficTab({range}: {range: RangeId}) {
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [cell, setCell] = useState<{day: number; hour: number} | null>(null);
  const spec = RANGES[range];

  const shown = SOURCES.filter(source => sourceId === null || source.id === sourceId);
  const raw = WEEKDAYS.map((_, day) =>
    HOURS.map(hour => shown.reduce((sum, source) => sum + visits(source, day, hour), 0)),
  );
  const rawTotal = raw.flat().reduce((a, b) => a + b, 0);
  const sessions = spec.sessions * shown.reduce((sum, source) => sum + source.share, 0);
  const grid = raw.map(row => row.map(v => (v / rawTotal) * sessions));
  const peak = Math.max(...grid.flat());
  const peakDay = grid.findIndex(row => row.includes(peak));
  const spot = cell ?? {day: peakDay, hour: grid[peakDay].indexOf(peak)};

  return (
    <>
      <StatRow
        stats={[
          {label: 'Unique visitors', value: count(spec.sessions * 0.65), delta: '+6.1%', tone: 'good'},
          {label: 'Bounce rate', value: '38.2%', delta: '−2.4 pts', tone: 'good'},
          {label: 'Pages per session', value: '4.8', delta: '+0.3', tone: 'good'},
          {label: 'Average visit', value: '3m 42s', delta: '+11s', tone: 'good'},
        ]}
      />
      <div {...stylex.props(s.wide)}>
        <Panel
          title={sourceId ? \`When \${sourceId.toLowerCase()} visitors arrive\` : 'When visitors arrive'}
          aside={
            <span aria-live="polite" {...stylex.props(s.readout)}>
              {cell ? '' : 'Busiest: '}
              {WEEKDAYS[spot.day]} {clock(spot.hour)},{' '}
              <span {...stylex.props(s.strong)}>{count(grid[spot.day][spot.hour])} sessions</span>
            </span>
          }>
          <div
            role="img"
            aria-label={\`Sessions by weekday and hour. Busiest \${WEEKDAYS[peakDay]} at \${clock(grid[peakDay].indexOf(peak))}.\`}
            onPointerLeave={() => setCell(null)}
            {...stylex.props(s.heat)}>
            {WEEKDAYS.map((name, day) => (
              <HeatRow
                key={name}
                name={name}
                values={grid[day]}
                peak={peak}
                onEnter={hour => setCell({day, hour})}
              />
            ))}
            <span />
            <div {...stylex.props(s.heatHours)}>
              {[0, 6, 12, 18].map(hour => (
                <span key={hour}>{clock(hour)}</span>
              ))}
              <span>23:00</span>
            </div>
          </div>
        </Panel>
        <Panel
          title="Sources"
          aside={
            <span {...stylex.props(s.readout)}>
              {sourceId ? 'Select again to clear' : 'Select one to filter'}
            </span>
          }>
          {SOURCES.map(source => (
            <button
              key={source.id}
              type="button"
              aria-pressed={sourceId === source.id}
              onClick={() => setSourceId(prev => (prev === source.id ? null : source.id))}
              {...stylex.props(s.source, sourceId === source.id && s.sourceOn)}>
              <span>{source.id}</span>
              <span>{count(source.share * spec.sessions)}</span>
              <span {...stylex.props(s.sourceTrack)}>
                <span
                  {...stylex.props(s.sourceFill)}
                  style={{width: \`\${(source.share / SOURCES[0].share) * 100}%\`}}
                />
              </span>
            </button>
          ))}
        </Panel>
      </div>
      <Panel
        title="Sessions by device"
        aside={
          <Legend
            items={[
              {name: 'Mobile', color: 'var(--harbor)'},
              {name: 'Desktop', color: 'var(--harbor-mid)'},
            ]}
          />
        }>
        <TimeBars
          range={range}
          height={184}
          stacks={[
            {name: 'Mobile', color: 'var(--harbor)', values: series(range, spec.sessions * 0.68, 1, 0.26)},
            {name: 'Desktop', color: 'var(--harbor-mid)', values: series(range, spec.sessions * 0.32, 3, 0.02)},
          ]}
        />
      </Panel>
    </>
  );
}

function HeatRow({
  name,
  values,
  peak,
  onEnter,
}: {
  name: string;
  values: number[];
  peak: number;
  onEnter: (hour: number) => void;
}) {
  return (
    <>
      <span {...stylex.props(s.heatDay)}>{name}</span>
      <div {...stylex.props(s.heatRow)}>
        {values.map((value, hour) => (
          <span
            key={hour}
            onPointerEnter={() => onEnter(hour)}
            {...stylex.props(s.heatCell)}
            style={{
              backgroundColor: \`color-mix(in oklab, var(--harbor) \${Math.round(6 + (value / peak) * 94)}%, var(--color-background-card))\`,
            }}
          />
        ))}
      </div>
    </>
  );
}

function Legend({items}: {items: Array<{name: string; color: string}>}) {
  return (
    <span {...stylex.props(s.legend)}>
      {items.map(item => (
        <span key={item.name} {...stylex.props(s.legendItem)}>
          <span {...stylex.props(s.legendSwatch)} style={{backgroundColor: item.color}} />
          {item.name}
        </span>
      ))}
    </span>
  );
}

// ============= REVENUE =============

const GLYPHS: Record<ProductGlyph, string> = {
  shoe: 'M7 20.5v-6l3 1.5 3-2 5.5 4.5c3 .5 5.5 1 5.5 4H7ZM7 22.5h17',
  tote: 'M9 14h14l1.5 11h-17ZM12.5 14v-2a3.5 3.5 0 0 1 7 0v2',
  jacket: 'M12 8 7 11v14h18V11l-5-3-4 4ZM16 12v13M11 19h2M19 19h2',
  shirt: 'M12.5 8 7 11l2 4.5 2-1V25h10V14.5l2 1L25 11l-5.5-3a3.5 3.5 0 0 1-7 0Z',
  cap: 'M8 20a8 8 0 0 1 16 0ZM24 20c2 0 3.5 1 3.5 2.5H17',
  sock: 'M13 7h7v10l-5.5 7a3.5 3.5 0 0 1-5.5-4.3l4-4.7ZM13 11h7',
};

function ProductThumb({glyph}: {glyph: ProductGlyph}) {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden {...stylex.props(s.thumb)}>
      <path d={GLYPHS[glyph]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function RevenueTab({range, isPhone}: {range: RangeId; isPhone: boolean}) {
  const [productId, setProductId] = useState<string | null>(null);
  const spec = RANGES[range];
  const gross = funnel(range, 'all')[4] * spec.orderValue;
  const refundRate = PRODUCTS.reduce((sum, p) => sum + p.share * p.refunds, 0);
  const net = gross * (1 - DISCOUNT_RATE - refundRate / 100);
  const toggle = (id: string) => setProductId(prev => (prev === id ? null : id));
  const maxRefunds = Math.max(...PRODUCTS.map(p => p.refunds));

  const selectable: TablePlugin<ProductRow> = {
    transformBodyRow: (props, item) => ({
      ...props,
      htmlProps: {
        ...props.htmlProps,
        onClick: () => toggle(item.id),
        style: {
          ...props.htmlProps.style,
          cursor: 'pointer',
        },
      },
    }),
    // Fill cells, not the row: the 1px shadow hides seams between them.
    transformBodyCell: (props, _column, item) =>
      item.id === productId
        ? {
            ...props,
            htmlProps: {
              ...props.htmlProps,
              style: {
                ...props.htmlProps.style,
                backgroundColor: 'var(--harbor-selected)',
                boxShadow: '1px 0 0 var(--harbor-selected)',
              },
            },
          }
        : props,
  };

  const columns: TableColumn<ProductRow>[] = [
    {
      key: 'id',
      header: 'Product',
      width: proportional(1, {minWidth: 150}),
      renderCell: row => (
        <button type="button" aria-pressed={row.id === productId} {...stylex.props(s.product)}>
          <ProductThumb glyph={row.glyph} />
          {row.id}
        </button>
      ),
    },
    ...(isPhone
      ? []
      : [
          {
            key: 'price',
            header: 'Price',
            width: pixel(96),
            align: 'end' as const,
            renderCell: (row: ProductRow) => <span {...stylex.props(s.num)}>\${row.price}</span>,
          },
          {
            key: 'units',
            header: 'Units',
            width: pixel(112),
            align: 'end' as const,
            renderCell: (row: ProductRow) => (
              <span {...stylex.props(s.num)}>{count((row.share * gross) / row.price)}</span>
            ),
          },
        ]),
    {
      key: 'revenue',
      header: 'Revenue',
      width: pixel(isPhone ? 88 : 128),
      align: 'end',
      renderCell: row => <span {...stylex.props(s.num)}>{dollars(row.share * gross)}</span>,
    },
    {
      key: 'refunds',
      header: 'Refunds',
      width: pixel(isPhone ? 76 : 112),
      align: 'end',
      renderCell: row => (
        <span {...stylex.props(s.num, row.refunds > 2 && s.bad)}>{row.refunds.toFixed(1)}%</span>
      ),
    },
  ];

  return (
    <>
      <StatRow
        stats={[
          {label: 'Gross revenue', value: dollars(gross), delta: '+19.4%', tone: 'good'},
          {label: 'Net of discounts and refunds', value: dollars(net), delta: '+18.8%', tone: 'good'},
          {label: 'Average order', value: \`$\${spec.orderValue.toFixed(2)}\`, delta: '+$3.10', tone: 'good'},
          {label: 'Refund rate', value: \`\${refundRate.toFixed(1)}%\`, delta: '+0.2 pts', tone: 'bad'},
        ]}
      />
      <Panel
        title="Where revenue comes from"
        aside={
          <span {...stylex.props(s.readout)}>Size is revenue. Stronger color is more refunds.</span>
        }>
        <div {...stylex.props(s.treemap)}>
          {PRODUCTS.map(product => {
            const [x, y, w, h] = product.cell;
            return (
              <button
                key={product.id}
                type="button"
                aria-pressed={product.id === productId}
                aria-label={\`\${product.id}: \${dollars(product.share * gross)}, \${product.refunds}% refunded\`}
                onClick={() => toggle(product.id)}
                {...stylex.props(s.treeCell, product.id === productId && s.treeOn)}
                style={{
                  left: \`\${x * 100}%\`,
                  top: \`\${y * 100}%\`,
                  width: \`\${w * 100}%\`,
                  height: \`\${h * 100}%\`,
                  backgroundColor: \`color-mix(in oklab, var(--harbor) \${Math.round(10 + (product.refunds / maxRefunds) * 42)}%, var(--color-background-card))\`,
                }}>
                <svg width="72" height="72" viewBox="0 0 32 32" aria-hidden {...stylex.props(s.treeGlyph)}>
                  <path
                    d={GLYPHS[product.glyph]}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
                <span {...stylex.props(s.treeName)}>{product.id}</span>
                <span {...stylex.props(s.treeValue)}>
                  {isPhone ? \`$\${compact(product.share * gross)}\` : dollars(product.share * gross)}
                </span>
              </button>
            );
          })}
        </div>
      </Panel>
      <Panel title="Products" isTable>
        <Table<ProductRow>
          aria-label="Products"
          data={PRODUCTS}
          columns={columns}
          idKey="id"
          density="compact"
          dividers="rows"
          hasHover
          plugins={{selectable}}
        />
      </Panel>
    </>
  );
}

// ============= QUALITY =============

function QualityTab({
  range,
  fixed,
  onToggle,
}: {
  range: RangeId;
  fixed: string[];
  onToggle: (id: string) => void;
}) {
  const spec = RANGES[range];
  const attempts = funnel(range, 'all')[3];
  const open = ISSUES.length - fixed.length;
  const failures = attempts * 0.036;
  const volume = spec.sessions / RANGES['30d'].sessions;

  return (
    <>
      <StatRow
        stats={[
          {label: 'Checkout error rate', value: '3.60%', delta: '+0.18 pts', tone: 'bad'},
          {label: 'P95 page load', value: '2.4 s', delta: '−0.3 s', tone: 'good'},
          {label: 'Crash-free sessions', value: '99.2%', delta: 'No change', tone: 'flat'},
          {label: 'Open issues', value: String(open), delta: \`−\${6 + fixed.length}\`, tone: 'good'},
        ]}
      />
      <div {...stylex.props(s.even)}>
        <Panel
          title="Checkout failures"
          aside={
            <Legend
              items={[
                {name: 'Declined payments', color: 'var(--harbor)'},
                {name: 'API errors', color: 'var(--harbor-ink)'},
              ]}
            />
          }>
          <TimeBars
            range={range}
            height={320}
            stacks={[
              {name: 'Declined payments', color: 'var(--harbor)', values: series(range, failures * 0.7, 2, 0.6)},
              {name: 'API errors', color: 'var(--harbor-ink)', values: series(range, failures * 0.3, 4, 0.4)},
            ]}
          />
        </Panel>
        <Panel
          title="Issues"
          aside={
            <span aria-live="polite" {...stylex.props(s.readout)}>
              {open === 0 ? 'All fixed' : \`\${open} of \${ISSUES.length} open\`}
            </span>
          }>
          <ul {...stylex.props(s.issues)}>
            {ISSUES.map(issue => {
              const isFixed = fixed.includes(issue.id);
              return (
                <li key={issue.id} {...stylex.props(s.issue)}>
                  <StatusDot
                    variant={isFixed ? 'success' : issue.severity}
                    label={isFixed ? 'Fixed' : 'Open'}
                  />
                  <div>
                    <p {...stylex.props(s.issueTitle, isFixed && s.issueDone)}>{issue.title}</p>
                    <p {...stylex.props(s.issueMeta)}>
                      {issue.id}, {issue.area}, {count(issue.hits * volume)} hits
                    </p>
                  </div>
                  <Button
                    label={isFixed ? \`Reopen \${issue.id}\` : \`Mark \${issue.id} fixed\`}
                    size="sm"
                    variant={isFixed ? 'ghost' : 'secondary'}
                    xstyle={s.control}
                    onClick={() => onToggle(issue.id)}>
                    {isFixed ? 'Reopen' : 'Mark fixed'}
                  </Button>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
      <Panel
        title="Page load"
        aside={
          <span {...stylex.props(s.readout)}>Median to P95. Target is 2.5 s or faster.</span>
        }>
        {PAGE_LOADS.map(page => {
          const isSlow = page.p95 > LOAD_TARGET;
          return (
            <div key={page.name} {...stylex.props(s.load)}>
              <span>{page.name}</span>
              <span {...stylex.props(s.loadTrack)}>
                <span
                  {...stylex.props(s.loadTarget)}
                  style={{left: \`\${(LOAD_TARGET / LOAD_MAX) * 100}%\`}}
                />
                <span
                  {...stylex.props(s.loadSpan)}
                  style={{
                    left: \`\${(page.p50 / LOAD_MAX) * 100}%\`,
                    width: \`\${((page.p95 - page.p50) / LOAD_MAX) * 100}%\`,
                    backgroundColor: isSlow ? 'var(--harbor)' : 'var(--harbor-ink)',
                  }}
                />
              </span>
              <span {...stylex.props(s.num, s.end, isSlow && s.bad)}>
                {page.p50.toFixed(1)} to {page.p95.toFixed(1)} s
              </span>
            </div>
          );
        })}
      </Panel>
    </>
  );
}

// ============= PAGE =============

export default function DashboardTabbedTemplate() {
  const [tab, setTab] = useState<TabId>('overview');
  const [range, setRange] = useState<RangeId>('30d');
  const [fixed, setFixed] = useState<string[]>([]);
  const isPhone = useMediaQuery('(max-width: 640px)');
  const openIssues = ISSUES.length - fixed.length;

  return (
    <Layout
      height="fill"
      style={THEME}
      header={
        <LayoutHeader hasDivider paddingBlockEnd={0} xstyle={s.header}>
          <HStack gap={3} vAlign="center">
            <StackItem size="fill">
              <HStack gap={2} vAlign="center">
                <HarborMark />
                <Heading level={3} accessibilityLevel={1} maxLines={1}>
                  Harbor store
                </Heading>
              </HStack>
            </StackItem>
            <Selector
              label="Reporting window"
              isLabelHidden
              size="sm"
              width={isPhone ? 144 : 156}
              options={RANGE_OPTIONS}
              value={range}
              onChange={value => setRange(value as RangeId)}
            />
          </HStack>
          <TabList
            aria-label="Dashboard views"
            value={tab}
            onChange={value => setTab(value as TabId)}
            overflow="scroll"
            xstyle={s.tabs}>
            <Tab value="overview" label="Overview" panelId="harbor-panel" />
            <Tab value="traffic" label="Traffic" panelId="harbor-panel" />
            <Tab value="revenue" label="Revenue" panelId="harbor-panel" />
            <Tab
              value="quality"
              label="Quality"
              panelId="harbor-panel"
              endContent={
                openIssues > 0 ? <Badge variant="orange" label={String(openIssues)} /> : undefined
              }
            />
          </TabList>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={isPhone ? 4 : 6} label="Store analytics">
          <div id="harbor-panel" role="tabpanel" aria-label={tab} {...stylex.props(s.page)}>
            {tab === 'overview' ? <OverviewTab range={range} isPhone={isPhone} /> : null}
            {tab === 'traffic' ? <TrafficTab range={range} /> : null}
            {tab === 'revenue' ? <RevenueTab range={range} isPhone={isPhone} /> : null}
            {tab === 'quality' ? (
              <QualityTab
                range={range}
                fixed={fixed}
                onToggle={id =>
                  setFixed(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
                }
              />
            ) : null}
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};