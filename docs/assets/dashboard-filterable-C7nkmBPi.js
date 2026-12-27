var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file dashboard-filterable.tsx
 * @input Deterministic fixtures only (28 accounts with seeded monthly revenue,
 *   Jul 2025 to Jun 2026, plus the year before for comparison)
 * @output Revenue explorer for "Lantern", a sales analytics product. A filter
 *   panel (month brush, region, product, and health facets with live counts)
 *   drives every number, the stacked revenue chart, and the account table.
 *   Opening an account shows its year and lets you change its health.
 * @position Page template; emitted by \`astryx template dashboard-filterable\`
 *
 * Frame: LayoutHeader, a 280px start LayoutPanel for filters, LayoutContent for
 *   results. Account detail opens in an end Drawer.
 * Container policy: filters are bare sections in the panel; results are Cards.
 * Responsive contract:
 * - >900px: the filter panel is docked and can be hidden from the header.
 * - <=900px: the same filters open in a start Drawer with a result count, and
 *   the table drops its inline revenue bars.
 * - <=640px: summary cells go 2x2; the table keeps Account / Revenue / Change.
 * Data policy: accounts are the only source. Totals, facets, bars, and rows are
 *   all derived from them, so the numbers always agree.
 */

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {
  HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
  StackItem,
} from '@astryxdesign/core/Layout';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {
  Table,
  pixel,
  proportional,
  useTableSortable,
  useTableSortableState,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {ListFilterIcon, SearchIcon, SearchXIcon, XIcon} from 'lucide-react';

// ============= BRAND + SEMANTIC COLOR =============

/** Scheme pairs stay out of stylex.create so light-dark() is never downleveled. */
const THEME = {
  // A viewport-tall frame keeps the header pinned while content scrolls.
  height: '100dvh',
  '--lantern': 'light-dark(#0B756F, #3CC4BA)',
  '--lantern-soft': 'light-dark(#DDEFED, #22413F)',
  '--lantern-c1': 'light-dark(#0B756F, #3CC4BA)',
  '--lantern-c2': 'light-dark(#7CBFB9, #1F7F79)',
  '--lantern-c3': 'light-dark(#E3A33B, #E8B45C)',
  '--lantern-c4': 'light-dark(#5966B0, #97A3EE)',
  '--lantern-good': 'light-dark(#0D7A2B, #5FD38A)',
  '--lantern-bad': 'light-dark(#C0142F, #FF8A94)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type Region = 'North America' | 'EMEA' | 'APAC' | 'Latin America';
type Product = 'Atlas CRM' | 'Pulse Analytics' | 'Relay Support';
type Health = 'Growing' | 'Steady' | 'At risk';

const REGIONS: Region[] = ['North America', 'EMEA', 'APAC', 'Latin America'];
const PRODUCTS: Product[] = ['Atlas CRM', 'Pulse Analytics', 'Relay Support'];
const HEALTHS: Health[] = ['Growing', 'Steady', 'At risk'];

const SERIES_COLORS = ['var(--lantern-c1)', 'var(--lantern-c2)', 'var(--lantern-c3)', 'var(--lantern-c4)'];
const HEALTH_DOT: Record<Health, 'success' | 'neutral' | 'warning'> = {
  Growing: 'success',
  Steady: 'neutral',
  'At risk': 'warning',
};

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const monthName = (i: number) => \`\${MONTHS[i]} \${i < 6 ? '2025' : '2026'}\`;

interface Account {
  id: string;
  name: string;
  region: Region;
  product: Product;
  health: Health;
  owner: string;
  renews: string;
  /** Revenue in $ thousands for 24 months. The last 12 are on screen. */
  monthly: number[];
}

type Seed = [
  name: string,
  region: number,
  product: number,
  health: number,
  base: number,
  yearlyGrowth: number,
  owner: string,
  renews: string,
];

const SEEDS: Seed[] = [
  ['Hartwell & Boone', 0, 0, 0, 74, 0.38, 'Dana Whitlock', 'Mar 2027'],
  ['Cobalt Health', 0, 1, 0, 61, 0.44, 'Dana Whitlock', 'Jan 2027'],
  ['Fairbanks Logistics', 0, 2, 1, 42, 0.06, 'Marcus Oyelaran', 'Sep 2026'],
  ['Lumen Studio', 0, 1, 0, 28, 0.31, 'Marcus Oyelaran', 'Nov 2026'],
  ['Prairie Credit Union', 0, 0, 1, 37, 0.09, 'Dana Whitlock', 'Feb 2027'],
  ['Northlight Labs', 0, 1, 2, 24, -0.22, 'Marcus Oyelaran', 'Aug 2026'],
  ['Sable & Fir', 0, 2, 1, 15, 0.04, 'Dana Whitlock', 'Dec 2026'],
  ['Ridgeway Schools', 0, 2, 0, 21, 0.27, 'Marcus Oyelaran', 'Jul 2026'],
  ['Osterberg Group', 1, 0, 1, 58, 0.08, 'Tomasz Reuter', 'Jul 2026'],
  ['Meridiana Foods', 1, 0, 0, 49, 0.29, 'Tomasz Reuter', 'Apr 2027'],
  ['Vantaa Mobility', 1, 2, 2, 33, -0.18, 'Ingrid Solheim', 'Sep 2026'],
  ['Atelier Moreau', 1, 1, 0, 26, 0.33, 'Ingrid Solheim', 'Oct 2026'],
  ['Brandt Werke', 1, 0, 1, 31, 0.03, 'Tomasz Reuter', 'Jan 2027'],
  ['Clyde Energy', 1, 1, 1, 22, 0.07, 'Ingrid Solheim', 'Mar 2027'],
  ['Lisboa Transit', 1, 2, 0, 18, 0.24, 'Tomasz Reuter', 'Nov 2026'],
  ['Halcyon Press', 1, 1, 2, 13, -0.3, 'Ingrid Solheim', 'Aug 2026'],
  ['Southbridge Bank', 2, 1, 0, 52, 0.52, 'Priya Raman', 'May 2027'],
  ['Kishimoto Retail', 2, 0, 0, 46, 0.41, 'Kenji Morita', 'Feb 2027'],
  ['Lotus Air', 2, 0, 0, 34, 0.6, 'Priya Raman', 'Jun 2027'],
  ['Kestrel Mining', 2, 2, 1, 29, 0.05, 'Priya Raman', 'Oct 2026'],
  ['Aozora Rail', 2, 1, 1, 23, 0.1, 'Kenji Morita', 'Dec 2026'],
  ['Tanabe Pharma', 2, 0, 0, 19, 0.36, 'Kenji Morita', 'Apr 2027'],
  ['Coral Bay Resorts', 2, 2, 2, 12, -0.26, 'Priya Raman', 'Jul 2026'],
  ['Banco Andino', 3, 1, 0, 27, 0.34, 'Lucía Ferrer', 'Jan 2027'],
  ['Rio Verde Media', 3, 2, 1, 20, 0.02, 'Lucía Ferrer', 'Nov 2026'],
  ['Selva Energy', 3, 0, 2, 25, -0.34, 'Lucía Ferrer', 'Sep 2026'],
  ['Aurora Mining', 3, 0, 1, 17, 0.08, 'Lucía Ferrer', 'Mar 2027'],
  ['Casa Paloma', 3, 1, 0, 9, 0.47, 'Lucía Ferrer', 'Feb 2027'],
];

const ACCOUNTS: Account[] = SEEDS.map(
  ([name, region, product, health, base, growth, owner, renews], seed) => ({
    id: \`acct-\${seed + 1}\`,
    name,
    region: REGIONS[region],
    product: PRODUCTS[product],
    health: HEALTHS[health],
    owner,
    renews,
    monthly: Array.from(
      {length: 24},
      (_, i) => base * (1 + (growth * (i - 12)) / 12) * (1 + 0.07 * Math.sin(i * 1.3 + seed * 2.1)),
    ),
  }),
);

// ============= FILTERING =============

type Period = [from: number, to: number];

interface Filters {
  region: Region[];
  product: Product[];
  health: Health[];
  period: Period;
  query: string;
}

type Facet = 'region' | 'product' | 'health';

const FULL_YEAR: Period = [0, 11];
const NO_FILTERS: Filters = {region: [], product: [], health: [], period: FULL_YEAR, query: ''};

/** An empty facet means "any". \`skip\` leaves one facet out, for its own counts. */
function matches(account: Account, filters: Filters, skip?: Facet): boolean {
  const passes = (facet: Facet) =>
    facet === skip ||
    filters[facet].length === 0 ||
    (filters[facet] as string[]).includes(account[facet]);
  return (
    passes('region') &&
    passes('product') &&
    passes('health') &&
    account.name.toLowerCase().includes(filters.query.trim().toLowerCase())
  );
}

const sumRange = (xs: number[], from: number, to: number) =>
  xs.slice(from, to + 1).reduce((a, b) => a + b, 0);

/** Revenue in the period, and in the equally long period just before it. */
function revenueIn(account: Account, [from, to]: Period): {now: number; before: number} {
  const length = to - from + 1;
  return {
    now: sumRange(account.monthly, 12 + from, 12 + to),
    before: sumRange(account.monthly, 12 + from - length, 12 + to - length),
  };
}

const money = (thousands: number) =>
  thousands >= 1000 ? \`$\${(thousands / 1000).toFixed(2)}M\` : \`$\${Math.round(thousands)}K\`;

const signedPercent = (ratio: number) =>
  \`\${ratio < 0 ? '−' : '+'}\${Math.abs(ratio * 100).toFixed(1)}%\`;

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
  // LayoutHeader brings 16px; phones have no extra gutter to match.
  header: {paddingInline: {default: 'var(--spacing-1)', [PHONE]: 0}},
  control: {fontSize: '0.8125rem'},
  mark: {display: 'block', flexShrink: 0, color: 'var(--lantern)'},
  page: {
    maxWidth: 1280,
    marginInline: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    fontSize: 'var(--font-size-base)',
  },
  panel: {backgroundColor: 'var(--color-background-surface)'},

  // Filters
  filters: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)', fontSize: 'var(--font-size-base)'},
  facetHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
    marginBlockEnd: 'var(--spacing-1)',
  },
  clear: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {
      default: 'var(--color-text-secondary)',
      ':hover': {default: null, [HOVER]: 'var(--color-text-primary)'},
    },
    fontFamily: 'inherit',
    fontSize: 'var(--font-size-sm)',
    textDecorationLine: 'underline',
    textUnderlineOffset: 3,
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  option: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
    gap: 'var(--spacing-2)',
  },
  optionNone: {opacity: 0.5},
  optionCount: {
    fontSize: 'var(--font-size-sm)',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  brush: {position: 'relative', height: 64, touchAction: 'none', cursor: 'ew-resize', marginBlockStart: 'var(--spacing-2)'},
  handle: {
    position: 'absolute',
    insetBlock: -3,
    width: 14,
    marginInlineStart: -7,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'ew-resize',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  handleBar: {
    display: 'block',
    width: 4,
    height: '100%',
    marginInline: 'auto',
    borderRadius: 2,
    backgroundColor: 'var(--lantern)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
  },
  brushLabels: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 'var(--font-size-sm)',
    fontVariantNumeric: 'tabular-nums',
  },

  // Applied filters
  applied: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--spacing-2)', minHeight: 28},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingInlineStart: 12,
    paddingInlineEnd: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--lantern-soft)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.8125rem',
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  readout: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // Summary
  summary: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    margin: 0,
  },
  cell: {
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  cellFirst: {borderInlineStartWidth: 0},
  cellThird: {borderInlineStartWidth: {default: 1, [PHONE]: 0}},
  cellLower: {
    borderBlockStartWidth: {default: 0, [PHONE]: 1},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  cellLabel: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  cellValue: {
    margin: 0,
    fontSize: {default: '1.5rem', [PHONE]: '1.25rem'},
    lineHeight: 1.35,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  cellNote: {margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  shareTrack: {
    height: 4,
    marginBlockStart: 'var(--spacing-2)',
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: 'var(--lantern-soft)',
  },
  shareFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: 'var(--lantern)',
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [CALM]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  good: {color: 'var(--lantern-good)', fontWeight: 500},
  bad: {color: 'var(--lantern-bad)', fontWeight: 500},

  // Chart card
  cardHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 'var(--spacing-2)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
  },
  cardBody: {
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockEnd: 'var(--spacing-4)',
  },
  chart: {position: 'relative'},
  axis: {fill: 'var(--color-text-secondary)', fontSize: 11, fontVariantNumeric: 'tabular-nums'},
  tip: {
    position: 'absolute',
    insetBlockStart: 0,
    minWidth: 184,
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
    alignItems: 'center',
    gap: 6,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tipValue: {marginInlineStart: 'auto', paddingInlineStart: 'var(--spacing-3)'},
  swatch: {width: 10, height: 10, flexShrink: 0, borderRadius: 3},
  legend: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-1)', marginBlockStart: 'var(--spacing-2)', marginInlineStart: -8},
  legendItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 'var(--font-size-sm)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },

  // Table
  tableWrap: {
    paddingInline: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    paddingBlockEnd: 'var(--spacing-3)',
  },
  accountButton: {
    padding: 0,
    borderWidth: 0,
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 500,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  muted: {color: 'var(--color-text-secondary)'},
  revenueCell: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', justifyContent: 'flex-end'},
  revenueBar: {flexGrow: 1, display: 'flex', justifyContent: 'flex-end', height: 6},
  revenueFill: {height: '100%', borderRadius: 3, backgroundColor: 'var(--lantern-c2)'},
  healthCell: {display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap'},
  more: {display: 'flex', justifyContent: 'center', paddingBlockStart: 'var(--spacing-2)'},
  empty: {paddingBlock: 'var(--spacing-10)'},

  // Drawers
  drawerFrame: {display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--color-background-surface)'},
  drawerHead: {
    paddingInline: 'var(--spacing-5)',
    paddingBlock: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  drawerBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: 'var(--spacing-5)',
    paddingBlock: 'var(--spacing-4)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-6)',
    fontSize: 'var(--font-size-base)',
  },
  drawerFoot: {
    paddingInline: 'var(--spacing-5)',
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  facts: {margin: 0},
  fact: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingBlock: 'var(--spacing-2)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  factValue: {margin: 0, fontWeight: 500, fontVariantNumeric: 'tabular-nums'},
});

// ============= PIECES =============

/** Lantern's mark: a lamp with light spilling to one side. */
function LanternMark() {
  return (
    <svg width="19" height="24" viewBox="4 2 16 20" aria-hidden {...stylex.props(s.mark)}>
      <path
        d="M8.5 6.5a3.5 3.5 0 0 1 7 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="4.5" y="7" width="15" height="14.5" rx="4" fill="currentColor" />
      <path d="M12 10.5c2.6 2.5 3 4 3 5a3 3 0 0 1-6 0c0-1 .4-2.5 3-5Z" fill="var(--color-background-card)" />
    </svg>
  );
}

/**
 * Month range picker drawn over a revenue histogram. Drag anywhere to select a
 * span, or move either handle with the arrow keys.
 */
function MonthBrush({
  values,
  period,
  onChange,
}: {
  values: number[];
  period: Period;
  onChange: (period: Period) => void;
}) {
  const anchor = useRef<number | null>(null);
  const [from, to] = period;
  const peak = Math.max(...values, 1);

  const monthAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(11, Math.floor(((event.clientX - box.left) / box.width) * 12)));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const month = monthAt(event);
    // Grabbing an edge keeps the opposite edge fixed; elsewhere starts fresh.
    anchor.current = month === from && from !== to ? to : month === to && from !== to ? from : month;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (anchor.current === month) onChange([month, month]);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (anchor.current === null) return;
    const month = monthAt(event);
    onChange([Math.min(month, anchor.current), Math.max(month, anchor.current)]);
  };
  const release = () => {
    anchor.current = null;
  };
  const onKey = (edge: 0 | 1) => (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    if (edge === 0) onChange([Math.max(0, Math.min(to, from + step)), to]);
    else onChange([from, Math.min(11, Math.max(from, to + step))]);
  };

  return (
    <div>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        {...stylex.props(s.brush)}>
        <svg width="100%" height="64" viewBox="0 0 120 64" preserveAspectRatio="none" aria-hidden>
          {values.map((value, i) => {
            const h = Math.max(2, (value / peak) * 60);
            return (
              <rect
                key={MONTHS[i]}
                x={i * 10 + 0.8}
                y={64 - h}
                width="8.4"
                height={h}
                fill={i >= from && i <= to ? 'var(--lantern)' : 'var(--lantern-soft)'}
              />
            );
          })}
        </svg>
        {([0, 1] as const).map(edge => {
          const month = edge === 0 ? from : to;
          return (
            <button
              key={edge}
              type="button"
              role="slider"
              aria-label={edge === 0 ? 'First month' : 'Last month'}
              aria-valuemin={0}
              aria-valuemax={11}
              aria-valuenow={month}
              aria-valuetext={monthName(month)}
              onKeyDown={onKey(edge)}
              {...stylex.props(s.handle)}
              style={{left: \`\${((month + edge) / 12) * 100}%\`}}>
              <span {...stylex.props(s.handleBar)} />
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.brushLabels)}>
        <span>{monthName(from)}</span>
        <span>{monthName(to)}</span>
      </div>
    </div>
  );
}

function FacetGroup<T extends string>({
  title,
  options,
  selected,
  counts,
  onChange,
}: {
  title: string;
  options: T[];
  selected: T[];
  counts: Record<string, number>;
  onChange: (next: T[]) => void;
}) {
  return (
    <section role="group" aria-label={title}>
      <div {...stylex.props(s.facetHead)}>
        <Heading level={4} accessibilityLevel={3}>
          {title}
        </Heading>
        {selected.length > 0 ? (
          <button
            type="button"
            aria-label={\`Clear \${title.toLowerCase()}\`}
            onClick={() => onChange([])}
            {...stylex.props(s.clear)}>
            Clear
          </button>
        ) : null}
      </div>
      {options.map(option => (
        <div key={option} {...stylex.props(s.option, !counts[option] && s.optionNone)}>
          <CheckboxInput
            size="sm"
            label={option}
            value={selected.includes(option)}
            onChange={checked =>
              onChange(checked ? [...selected, option] : selected.filter(x => x !== option))
            }
          />
          <span {...stylex.props(s.optionCount)}>{counts[option] ?? 0}</span>
        </div>
      ))}
    </section>
  );
}

interface StackSeries {
  name: string;
  color: string;
  values: number[];
}

/** Monthly revenue bars. With no stacks the bar is one brand-colored block. */
function RevenueBars({
  labels,
  stacks,
  height,
}: {
  labels: string[];
  stacks: StackSeries[];
  height: number;
}) {
  const [ref, width] = useElementWidth(960);
  const [active, setActive] = useState<number | null>(null);
  const n = labels.length;
  const totals = labels.map((_, i) => stacks.reduce((sum, stack) => sum + stack.values[i], 0));
  const raw = Math.max(...totals, 1) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(m => m * mag).find(size => size >= raw) ?? raw;
  const left = 46;
  const base = height - 24;
  const band = (width - left) / n;
  const barWidth = Math.min(56, band * 0.62);
  const y = (v: number) => base - (v / (step * 3)) * (base - 8);
  const at = active !== null && active < n ? active : null;

  return (
    <div
      ref={ref}
      onPointerMove={event => {
        const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
        setActive(x < 0 ? null : Math.min(n - 1, Math.floor(x / band)));
      }}
      onPointerLeave={() => setActive(null)}
      {...stylex.props(s.chart)}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={\`Monthly revenue, \${labels[0]} to \${labels[n - 1]}. Latest month \${money(totals[n - 1])}.\`}
        style={{display: 'block'}}>
        {[0, 1, 2, 3].map(k => (
          <g key={k}>
            <line x1={left} x2={width} y1={y(step * k) + 0.5} y2={y(step * k) + 0.5} stroke="var(--color-border)" />
            <text x={left - 8} y={y(step * k) + 4} textAnchor="end" {...stylex.props(s.axis)}>
              {k === 0 ? '0' : step * 3 >= 1000 ? \`$\${Number(((step * k) / 1000).toFixed(2))}M\` : \`$\${Math.round(step * k)}K\`}
            </text>
          </g>
        ))}
        {labels.map((label, i) => {
          const x = left + band * i + (band - barWidth) / 2;
          let floor = 0;
          return (
            <g key={label}>
              <g opacity={at === null || at === i ? 1 : 0.45}>
                {stacks.map(stack => {
                  const from = floor;
                  floor += stack.values[i];
                  const h = y(from) - y(floor) - (from > 0 ? 1.5 : 0);
                  return h > 0 ? (
                    <rect key={stack.name} x={x} y={y(floor)} width={barWidth} height={h} rx={Math.min(3, h / 2)} fill={stack.color} />
                  ) : null;
                })}
              </g>
              <text x={x + barWidth / 2} y={height - 5} textAnchor="middle" {...stylex.props(s.axis)}>
                {band < 30 ? label[0] : label.slice(0, 3)}
              </text>
            </g>
          );
        })}
      </svg>
      {at !== null ? (
        <div
          {...stylex.props(s.tip)}
          style={
            at < n / 2 ? {left: left + band * (at + 1)} : {right: width - left - band * at}
          }>
          <div {...stylex.props(s.tipRow)}>
            <span {...stylex.props(s.strong)}>{labels[at]}</span>
            <span {...stylex.props(s.strong, s.tipValue)}>{money(totals[at])}</span>
          </div>
          {stacks.length > 1
            ? stacks.map(stack => (
                <div key={stack.name} {...stylex.props(s.tipRow)}>
                  <span {...stylex.props(s.swatch)} style={{backgroundColor: stack.color}} />
                  {stack.name}
                  <span {...stylex.props(s.tipValue)}>{money(stack.values[at])}</span>
                </div>
              ))
            : null}
        </div>
      ) : null}
    </div>
  );
}

function SummaryCell({
  label,
  value,
  index,
  share,
  children,
}: {
  label: string;
  value: string;
  index: number;
  /** Fraction of the unfiltered total; draws a bar when set. */
  share?: number;
  children: ReactNode;
}) {
  return (
    <div
      {...stylex.props(
        s.cell,
        index === 0 && s.cellFirst,
        index === 2 && s.cellThird,
        index > 1 && s.cellLower,
      )}>
      <dt {...stylex.props(s.cellLabel)}>{label}</dt>
      <dd {...stylex.props(s.cellValue)}>{value}</dd>
      <dd {...stylex.props(s.cellNote)}>
        {children}
        {share === undefined ? null : (
          <div {...stylex.props(s.shareTrack)}>
            <div {...stylex.props(s.shareFill)} style={{width: \`\${share * 100}%\`}} />
          </div>
        )}
      </dd>
    </div>
  );
}

interface AccountRow extends Record<string, unknown> {
  id: string;
  name: string;
  region: Region;
  product: Product;
  health: Health;
  revenue: number;
  change: number;
}

const PAGE_SIZE = 10;

// ============= PAGE =============

export default function DashboardFilterableTemplate() {
  const [filters, setFilters] = useState<Filters>({
    ...NO_FILTERS,
    region: ['North America', 'EMEA'],
    period: [3, 11],
  });
  const [healthEdits, setHealthEdits] = useState<Record<string, Health>>({});
  const [stackBy, setStackBy] = useState<'region' | 'product'>('region');
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showsAll, setShowsAll] = useState(false);
  const isNarrow = useMediaQuery('(max-width: 900px)');
  const isPhone = useMediaQuery('(max-width: 640px)');

  const update = (patch: Partial<Filters>) => {
    setFilters(prev => ({...prev, ...patch}));
    setShowsAll(false);
  };

  const accounts = useMemo(
    () => ACCOUNTS.map(a => ({...a, health: healthEdits[a.id] ?? a.health})),
    [healthEdits],
  );
  const view = useMemo(() => {
    const shown = accounts.filter(a => matches(a, filters));
    const count = (facet: Facet) => {
      const tally: Record<string, number> = {};
      for (const a of accounts) {
        if (matches(a, filters, facet)) tally[a[facet]] = (tally[a[facet]] ?? 0) + 1;
      }
      return tally;
    };
    const rows: AccountRow[] = shown.map(a => {
      const {now, before} = revenueIn(a, filters.period);
      return {
        id: a.id,
        name: a.name,
        region: a.region,
        product: a.product,
        health: a.health,
        revenue: now,
        change: now / before - 1,
      };
    });
    const totals = shown.reduce(
      (acc, a) => {
        const {now, before} = revenueIn(a, filters.period);
        return {now: acc.now + now, before: acc.before + before};
      },
      {now: 0, before: 0},
    );
    return {
      shown,
      rows,
      totals,
      everything: accounts.reduce((sum, a) => sum + revenueIn(a, filters.period).now, 0),
      counts: {region: count('region'), product: count('product'), health: count('health')},
      histogram: MONTHS.map((_, i) => shown.reduce((sum, a) => sum + a.monthly[12 + i], 0)),
    };
  }, [accounts, filters]);

  const [from, to] = filters.period;
  const months = MONTHS.map((_, i) => i).filter(i => i >= from && i <= to);
  const groups: string[] = stackBy === 'region' ? REGIONS : PRODUCTS;
  const stacks: StackSeries[] = groups
    .map((name, i) => ({
      name,
      color: SERIES_COLORS[stackBy === 'product' ? [0, 2, 3][i] : i],
      values: months.map(m =>
        view.shown
          .filter(a => a[stackBy] === name)
          .reduce((sum, a) => sum + a.monthly[12 + m], 0),
      ),
    }))
    .filter(stack => stack.values.some(v => v > 0));

  const {sortedData, sortConfig} = useTableSortableState<AccountRow>({
    data: view.rows,
    defaultSort: [{sortKey: 'revenue', direction: 'descending'}],
  });
  const sortable = useTableSortable<AccountRow>(sortConfig);
  const clickable: TablePlugin<AccountRow> = {
    transformBodyRow: (props, item) => ({
      ...props,
      htmlProps: {
        ...props.htmlProps,
        onClick: () => setOpenId(item.id),
        style: {...props.htmlProps.style, cursor: 'pointer'},
      },
    }),
  };
  const visibleRows = showsAll ? sortedData : sortedData.slice(0, PAGE_SIZE);
  const topRevenue = Math.max(...view.rows.map(r => r.revenue), 1);

  const isFullYear = from === 0 && to === 11;
  const chips: Array<{key: string; label: string; remove: () => void}> = [
    ...(isFullYear
      ? []
      : [
          {
            key: 'period',
            label: from === to ? monthName(from) : \`\${monthName(from)} to \${monthName(to)}\`,
            remove: () => update({period: FULL_YEAR}),
          },
        ]),
    ...filters.region.map(value => ({
      key: value,
      label: value,
      remove: () => update({region: filters.region.filter(x => x !== value)}),
    })),
    ...filters.product.map(value => ({
      key: value,
      label: value,
      remove: () => update({product: filters.product.filter(x => x !== value)}),
    })),
    ...filters.health.map(value => ({
      key: value,
      label: value,
      remove: () => update({health: filters.health.filter(x => x !== value)}),
    })),
  ];
  const clearAll = () => update(NO_FILTERS);

  const growth = view.totals.before > 0 ? view.totals.now / view.totals.before - 1 : 0;
  const riskRows = view.rows.filter(r => r.health === 'At risk');
  const riskRevenue = riskRows.reduce((sum, r) => sum + r.revenue, 0);
  const isEmpty = view.rows.length === 0;
  const opened = accounts.find(a => a.id === openId) ?? null;
  const openedRevenue = opened ? revenueIn(opened, filters.period) : null;

  const columns: TableColumn<AccountRow>[] = [
    {
      key: 'name',
      header: 'Account',
      width: proportional(1, {minWidth: 132}),
      sortable: true,
      renderCell: row => (
        <button type="button" {...stylex.props(s.accountButton)}>
          {row.name}
        </button>
      ),
    },
    ...(isPhone
      ? []
      : [
          {
            key: 'region',
            header: 'Region',
            width: pixel(isNarrow ? 120 : 132),
            sortable: true,
            renderCell: (row: AccountRow) => <span {...stylex.props(s.muted)}>{row.region}</span>,
          },
          {
            key: 'product',
            header: 'Product',
            width: pixel(isNarrow ? 128 : 136),
            sortable: true,
            renderCell: (row: AccountRow) => <span {...stylex.props(s.muted)}>{row.product}</span>,
          },
        ]),
    {
      key: 'revenue',
      header: 'Revenue',
      width: pixel(isNarrow ? 92 : 188),
      align: 'end',
      sortable: true,
      renderCell: row => (
        <span {...stylex.props(s.revenueCell)}>
          {isNarrow ? null : (
            <span {...stylex.props(s.revenueBar)}>
              <span
                {...stylex.props(s.revenueFill)}
                style={{width: \`\${(row.revenue / topRevenue) * 100}%\`}}
              />
            </span>
          )}
          <span {...stylex.props(s.num)}>{money(row.revenue)}</span>
        </span>
      ),
    },
    {
      key: 'change',
      header: 'Change',
      width: pixel(96),
      align: 'end',
      sortable: true,
      renderCell: row => (
        <span {...stylex.props(s.num, row.change < 0 ? s.bad : s.good)}>
          {signedPercent(row.change)}
        </span>
      ),
    },
    ...(isPhone
      ? []
      : [
          {
            key: 'health',
            header: 'Health',
            width: pixel(112),
            sortable: true,
            renderCell: (row: AccountRow) => (
              <span {...stylex.props(s.healthCell)}>
                <StatusDot variant={HEALTH_DOT[row.health]} label={row.health} />
                {row.health}
              </span>
            ),
          },
        ]),
  ];

  const filterForm = (
    <div {...stylex.props(s.filters)}>
      <section aria-label="Months">
        <div {...stylex.props(s.facetHead)}>
          <Heading level={4} accessibilityLevel={3}>
            Months
          </Heading>
          {isFullYear ? null : (
            <button
              type="button"
              aria-label="Clear months"
              onClick={() => update({period: FULL_YEAR})}
              {...stylex.props(s.clear)}>
              Clear
            </button>
          )}
        </div>
        <MonthBrush
          values={view.histogram}
          period={filters.period}
          onChange={period => update({period})}
        />
      </section>
      <FacetGroup
        title="Region"
        options={REGIONS}
        selected={filters.region}
        counts={view.counts.region}
        onChange={region => update({region})}
      />
      <FacetGroup
        title="Product"
        options={PRODUCTS}
        selected={filters.product}
        counts={view.counts.product}
        onChange={product => update({product})}
      />
      <FacetGroup
        title="Health"
        options={HEALTHS}
        selected={filters.health}
        counts={view.counts.health}
        onChange={health => update({health})}
      />
    </div>
  );

  return (
    <Layout
      height="fill"
      style={THEME}
      header={
        <LayoutHeader hasDivider xstyle={s.header}>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <StackItem size="fill">
              <HStack gap={2} vAlign="center">
                <LanternMark />
                <Heading level={3} accessibilityLevel={1} maxLines={1}>
                  Revenue explorer
                </Heading>
              </HStack>
            </StackItem>
            <Button
              label={!isNarrow && isPanelOpen ? 'Hide filters' : 'Filters'}
              size="sm"
              variant="secondary"
              xstyle={s.control}
              aria-expanded={isNarrow ? isSheetOpen : isPanelOpen}
              icon={<Icon icon={ListFilterIcon} size="sm" />}
              endContent={
                chips.length > 0 ? <Badge variant="teal" label={String(chips.length)} /> : undefined
              }
              onClick={() => (isNarrow ? setIsSheetOpen(true) : setIsPanelOpen(open => !open))}
            />
            <TextInput
              label="Find an account"
              isLabelHidden
              size="sm"
              width={isPhone ? '100%' : 220}
              placeholder="Find an account"
              startIcon={SearchIcon}
              hasClear
              value={filters.query}
              onChange={query => update({query})}
            />
          </HStack>
        </LayoutHeader>
      }
      start={
        !isNarrow && isPanelOpen ? (
          <LayoutPanel width={280} padding={5} hasDivider isScrollable label="Filters" xstyle={s.panel}>
            {filterForm}
          </LayoutPanel>
        ) : undefined
      }
      content={
        <LayoutContent padding={isPhone ? 4 : 6} label="Results">
          <div {...stylex.props(s.page)}>
            <div {...stylex.props(s.applied)}>
              <span aria-live="polite" {...stylex.props(s.readout)}>
                <span {...stylex.props(s.strong)}>{view.rows.length}</span> of {ACCOUNTS.length}{' '}
                accounts
              </span>
              {chips.map(chip => (
                <button
                  key={chip.key}
                  type="button"
                  aria-label={\`Remove filter \${chip.label}\`}
                  onClick={chip.remove}
                  {...stylex.props(s.chip)}>
                  {chip.label}
                  <Icon icon={XIcon} size="xsm" color="secondary" />
                </button>
              ))}
              {chips.length > 1 ? (
                <button type="button" onClick={clearAll} {...stylex.props(s.clear)}>
                  Clear all
                </button>
              ) : null}
            </div>

            {isEmpty ? (
              <Card padding={0}>
                <div {...stylex.props(s.empty)}>
                  <EmptyState
                    headingLevel={2}
                    icon={<Icon icon={SearchXIcon} size="lg" color="secondary" />}
                    title="No accounts match"
                    description="Remove a filter or search for a different name."
                    actions={
                      <Button label="Clear all filters" xstyle={s.control} onClick={clearAll} />
                    }
                  />
                </div>
              </Card>
            ) : (
              <>
                <Card padding={0}>
                  <dl {...stylex.props(s.summary)}>
                    <SummaryCell
                      index={0}
                      label="Revenue"
                      value={money(view.totals.now)}
                      share={view.totals.now / view.everything}>
                      {Math.round((view.totals.now / view.everything) * 100)}% of all accounts
                    </SummaryCell>
                    <SummaryCell index={1} label="Change" value={signedPercent(growth)}>
                      from {money(view.totals.before)} in the{' '}
                      {months.length === 1 ? 'month' : \`\${months.length} months\`} before
                    </SummaryCell>
                    <SummaryCell
                      index={2}
                      label="Per account"
                      value={\`\${money(view.totals.now / view.rows.length / months.length)}\`}>
                      average each month
                    </SummaryCell>
                    <SummaryCell
                      index={3}
                      label="At risk"
                      value={money(riskRevenue)}
                      share={riskRevenue / view.totals.now}>
                      {riskRows.length === 1 ? '1 account' : \`\${riskRows.length} accounts\`},{' '}
                      {Math.round((riskRevenue / view.totals.now) * 100)}% of revenue
                    </SummaryCell>
                  </dl>
                </Card>

                <Card padding={0}>
                  <div {...stylex.props(s.cardHead)}>
                    <Heading level={4} accessibilityLevel={2}>
                      Monthly revenue
                    </Heading>
                    <SegmentedControl
                      label="Split by"
                      size="sm"
                      xstyle={s.control}
                      value={stackBy}
                      onChange={value => setStackBy(value as 'region' | 'product')}>
                      <SegmentedControlItem value="region" label="By region" />
                      <SegmentedControlItem value="product" label="By product" />
                    </SegmentedControl>
                  </div>
                  <div {...stylex.props(s.cardBody)}>
                    <RevenueBars labels={months.map(monthName)} stacks={stacks} height={236} />
                    <div {...stylex.props(s.legend)}>
                      {stacks.map(stack => (
                        <button
                          key={stack.name}
                          type="button"
                          aria-label={\`Show only \${stack.name}\`}
                          onClick={() =>
                            update(
                              stackBy === 'region'
                                ? {region: [stack.name as Region]}
                                : {product: [stack.name as Product]},
                            )
                          }
                          {...stylex.props(s.legendItem)}>
                          <span {...stylex.props(s.swatch)} style={{backgroundColor: stack.color}} />
                          {stack.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </Card>

                <Card padding={0}>
                  <div {...stylex.props(s.cardHead)}>
                    <Heading level={4} accessibilityLevel={2}>
                      Accounts
                    </Heading>
                    <span {...stylex.props(s.readout)}>
                      {visibleRows.length < view.rows.length
                        ? \`Top \${visibleRows.length} of \${view.rows.length}\`
                        : \`\${view.rows.length} shown\`}
                    </span>
                  </div>
                  <div {...stylex.props(s.tableWrap)}>
                    <Table<AccountRow>
                      aria-label="Accounts"
                      data={visibleRows}
                      columns={columns}
                      idKey="id"
                      density="compact"
                      dividers="rows"
                      hasHover
                      plugins={{sortable, clickable}}
                    />
                    {view.rows.length > PAGE_SIZE ? (
                      <div {...stylex.props(s.more)}>
                        <Button
                          label={showsAll ? 'Show fewer' : \`Show all \${view.rows.length}\`}
                          size="sm"
                          variant="ghost"
                          xstyle={s.control}
                          onClick={() => setShowsAll(prev => !prev)}
                        />
                      </div>
                    ) : null}
                  </div>
                </Card>
              </>
            )}
          </div>

          <Drawer
            label="Filters"
            side="start"
            width={320}
            padding={0}
            isOpen={isNarrow && isSheetOpen}
            onOpenChange={setIsSheetOpen}>
            <div {...stylex.props(s.drawerFrame)}>
              <div {...stylex.props(s.drawerHead)}>
                <DrawerHeader title="Filters" onOpenChange={setIsSheetOpen} />
              </div>
              <div {...stylex.props(s.drawerBody)}>{filterForm}</div>
              <div {...stylex.props(s.drawerFoot)}>
                <Button
                  label={\`Show \${view.rows.length} \${view.rows.length === 1 ? 'account' : 'accounts'}\`}
                  variant="primary"
                  size="lg"
                  width="100%"
                  onClick={() => setIsSheetOpen(false)}
                />
              </div>
            </div>
          </Drawer>

          <Drawer
            label={opened ? opened.name : 'Account'}
            side="end"
            width={isPhone ? 340 : 420}
            padding={0}
            isOpen={opened !== null}
            onOpenChange={open => {
              if (!open) setOpenId(null);
            }}>
            {opened && openedRevenue ? (
              <div {...stylex.props(s.drawerFrame)}>
                <div {...stylex.props(s.drawerHead)}>
                  <DrawerHeader
                    title={opened.name}
                    subtitle={\`\${opened.region}, \${opened.product}\`}
                    onOpenChange={() => setOpenId(null)}
                  />
                </div>
                <div {...stylex.props(s.drawerBody)}>
                  <div>
                    <div {...stylex.props(s.facetHead)}>
                      <Heading level={4} accessibilityLevel={3}>
                        Revenue, last 12 months
                      </Heading>
                    </div>
                    <RevenueBars
                      labels={MONTHS.map((_, i) => monthName(i))}
                      height={180}
                      stacks={[
                        {name: 'Revenue', color: 'var(--lantern)', values: opened.monthly.slice(12)},
                      ]}
                    />
                  </div>
                  <Selector
                    label="Health"
                    options={HEALTHS}
                    value={opened.health}
                    onChange={value =>
                      setHealthEdits(prev => ({...prev, [opened.id]: value as Health}))
                    }
                  />
                  <dl {...stylex.props(s.facts)}>
                    {[
                      ['Selected months', money(openedRevenue.now)],
                      ['Change', signedPercent(openedRevenue.now / openedRevenue.before - 1)],
                      ['Account owner', opened.owner],
                      ['Renews', opened.renews],
                    ].map(([term, value]) => (
                      <div key={term} {...stylex.props(s.fact)}>
                        <dt {...stylex.props(s.muted)}>{term}</dt>
                        <dd {...stylex.props(s.factValue)}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            ) : null}
          </Drawer>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};