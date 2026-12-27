var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file dashboard-executive-summary.tsx
 * @input Deterministic fixtures only (three fiscal quarters of revenue, plan,
 *   company metrics, and regional results; regional rows sum to the headline)
 * @output Quarterly brief for "Meridian", a software company. It opens with the
 *   result as a sentence, then the evidence: revenue against plan for eight
 *   quarters, four company metrics, and regions with the story behind each.
 * @position Page template; emitted by \`astryx template dashboard-executive-summary\`
 *
 * Frame: LayoutHeader (brand, quarter picker, copy) over one scrolling
 *   LayoutContent. Both rows share a fluid column plus a 340px column, so the
 *   metric rail and the region story line up.
 * Container policy: the headline sits on the page; evidence sits in Cards.
 * Responsive contract:
 * - <=1000px: the 340px column drops under the fluid one; metrics go 2-up.
 * - <=640px: the table keeps Region / Revenue / Attainment, metrics stack, and
 *   the header puts the quarter picker on its own row.
 * Fixture policy: static figures, no clocks, randomness, or network assets.
 */

import {useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {
  HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  StackItem,
  VStack,
} from '@astryxdesign/core/Layout';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Icon} from '@astryxdesign/core/Icon';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {
  Table,
  pixel,
  proportional,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {Heading, Text} from '@astryxdesign/core/Text';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, CopyIcon} from 'lucide-react';

// ============= BRAND + SEMANTIC COLOR =============

/** Scheme pairs stay out of stylex.create so light-dark() is never downleveled. */
const THEME = {
  // A viewport-tall frame keeps the header pinned while content scrolls.
  height: '100dvh',
  '--meridian': 'light-dark(#0E6B50, #4CC498)',
  '--meridian-soft': 'light-dark(#CFE3DB, #2B473E)',
  '--meridian-hover': 'light-dark(#A9CDBF, #38655A)',
  '--meridian-selected': 'light-dark(#EDF5F2, #26312E)',
  '--meridian-good': 'light-dark(#0D7A2B, #5FD38A)',
  '--meridian-bad': 'light-dark(#B4231F, #FF9A8F)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 1000px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type QuarterId = 'Q4 FY25' | 'Q1 FY26' | 'Q2 FY26';
type RegionId = 'na' | 'emea' | 'apac' | 'japan' | 'latam';

const QUARTER_IDS: QuarterId[] = ['Q4 FY25', 'Q1 FY26', 'Q2 FY26'];

/** Net revenue and plan in $M, oldest first. */
const HISTORY = [
  {id: 'Q1 FY24', revenue: 28.4, plan: 28.0},
  {id: 'Q2 FY24', revenue: 29.9, plan: 30.5},
  {id: 'Q3 FY24', revenue: 31.2, plan: 31.0},
  {id: 'Q4 FY24', revenue: 33.8, plan: 33.0},
  {id: 'Q1 FY25', revenue: 35.1, plan: 35.5},
  {id: 'Q2 FY25', revenue: 39.5, plan: 38.5},
  {id: 'Q3 FY25', revenue: 41.7, plan: 41.0},
  {id: 'Q4 FY25', revenue: 43.9, plan: 43.0},
  {id: 'Q1 FY26', revenue: 44.4, plan: 45.5},
  {id: 'Q2 FY26', revenue: 48.6, plan: 50.0},
];

interface CompanyMetric {
  label: string;
  value: string;
  delta: string;
  against: string;
  isGood: boolean;
  spark: number[];
}

interface RegionResult {
  revenue: number;
  plan: number;
  priorYear: number;
  logos: number;
  retention: number;
  story: string;
}

interface QuarterBrief {
  /** The result as a sentence. Marked parts carry the numbers. */
  headline: ReactNode;
  plainHeadline: string;
  status: string;
  metrics: CompanyMetric[];
  regions: Record<RegionId, RegionResult>;
}

const REGIONS: Array<{id: RegionId; name: string; lead: string}> = [
  {id: 'na', name: 'North America', lead: 'Dana Whitlock'},
  {id: 'emea', name: 'EMEA', lead: 'Tomasz Reuter'},
  {id: 'apac', name: 'Asia Pacific', lead: 'Priya Raman'},
  {id: 'japan', name: 'Japan', lead: 'Kenji Morita'},
  {id: 'latam', name: 'Latin America', lead: 'Lucía Ferrer'},
];

/** The three largest accounts per region, as a share of regional revenue. */
const ACCOUNTS: Record<RegionId, Array<{name: string; share: number}>> = {
  na: [
    {name: 'Hartwell & Boone', share: 0.112},
    {name: 'Cobalt Health', share: 0.087},
    {name: 'Fairbanks Logistics', share: 0.061},
  ],
  emea: [
    {name: 'Osterberg Group', share: 0.134},
    {name: 'Meridiana Foods', share: 0.092},
    {name: 'Vantaa Mobility', share: 0.058},
  ],
  apac: [
    {name: 'Southbridge Bank', share: 0.171},
    {name: 'Kestrel Mining', share: 0.104},
    {name: 'Lotus Air', share: 0.079},
  ],
  japan: [
    {name: 'Kishimoto Retail', share: 0.243},
    {name: 'Aozora Rail', share: 0.166},
    {name: 'Tanabe Pharma', share: 0.121},
  ],
  latam: [
    {name: 'Rio Verde Media', share: 0.208},
    {name: 'Banco Andino', share: 0.154},
    {name: 'Selva Energy', share: 0.097},
  ],
};

const BRIEFS: Record<QuarterId, QuarterBrief> = {
  'Q4 FY25': {
    headline: (
      <>
        Fiscal 2025 closed with <Figure>$43.9M</Figure> in the fourth quarter,{' '}
        <Figure>$0.9M ahead of plan</Figure> and 30% above the year before.
      </>
    ),
    plainHeadline:
      'Fiscal 2025 closed with $43.9M in the fourth quarter, $0.9M ahead of plan and 30% above the year before.',
    status: 'Final, books closed',
    metrics: [
      {label: 'Annual recurring revenue', value: '$167.2M', delta: '+26%', against: 'year over year', isGood: true, spark: [132, 135, 138, 141, 143, 146, 149, 152, 155, 158, 162, 167]},
      {label: 'Net revenue retention', value: '113%', delta: '+1 pt', against: 'on last quarter', isGood: true, spark: [109, 109, 110, 110, 111, 111, 112, 112, 112, 113, 113, 113]},
      {label: 'Gross churn, annualized', value: '2.4%', delta: '−0.3 pts', against: 'on last quarter', isGood: true, spark: [3.1, 3, 3, 2.9, 2.9, 2.8, 2.7, 2.7, 2.6, 2.5, 2.5, 2.4]},
      {label: 'Qualified pipeline', value: '$82.5M', delta: '+5.6%', against: 'on last quarter', isGood: true, spark: [69, 70, 72, 71, 73, 75, 76, 78, 77, 80, 81, 82]},
    ],
    regions: {
      na: {revenue: 19.6, plan: 18.9, priorYear: 15.3, logos: 61, retention: 120, story: 'Year-end expansion at Hartwell & Boone landed three weeks early and covered the entire regional overage.'},
      emea: {revenue: 12.7, plan: 12.2, priorYear: 10.1, logos: 44, retention: 117, story: 'Nordic renewals closed at list price after the packaging change in October.'},
      apac: {revenue: 6.9, plan: 6.9, priorYear: 4.7, logos: 29, retention: 116, story: 'On plan to the dollar. Singapore carried the quarter while Sydney rebuilt its enterprise team.'},
      japan: {revenue: 2.9, plan: 3.1, priorYear: 2.4, logos: 11, retention: 109, story: 'One distributor contract moved to the new fiscal year. No accounts were lost.'},
      latam: {revenue: 1.8, plan: 1.9, priorYear: 1.3, logos: 12, retention: 110, story: 'Demand held, but peso weakness took about $0.1M off reported revenue.'},
    },
  },
  'Q1 FY26': {
    headline: (
      <>
        First-quarter revenue was <Figure>$44.4M</Figure>, 26% above last year but{' '}
        <Figure>$1.1M short of plan</Figure>. North America and EMEA account for all of it.
      </>
    ),
    plainHeadline:
      'First-quarter revenue was $44.4M, 26% above last year but $1.1M short of plan. North America and EMEA account for all of it.',
    status: 'Final, books closed',
    metrics: [
      {label: 'Annual recurring revenue', value: '$177.4M', delta: '+24%', against: 'year over year', isGood: true, spark: [143, 146, 149, 152, 155, 158, 162, 167, 169, 171, 174, 177]},
      {label: 'Net revenue retention', value: '115%', delta: '+2 pts', against: 'on last quarter', isGood: true, spark: [110, 110, 111, 111, 112, 112, 113, 113, 114, 114, 115, 115]},
      {label: 'Gross churn, annualized', value: '2.2%', delta: '−0.2 pts', against: 'on last quarter', isGood: true, spark: [2.9, 2.8, 2.8, 2.7, 2.7, 2.6, 2.5, 2.5, 2.4, 2.3, 2.3, 2.2]},
      {label: 'Qualified pipeline', value: '$80.9M', delta: '−1.9%', against: 'on last quarter', isGood: false, spark: [74, 75, 77, 78, 80, 81, 82, 83, 82, 81, 80, 81]},
    ],
    regions: {
      na: {revenue: 19.9, plan: 20.3, priorYear: 15.9, logos: 58, retention: 119, story: 'Two healthcare deals waited on security review. Both signed in the first week of April.'},
      emea: {revenue: 12.6, plan: 13.3, priorYear: 10.4, logos: 37, retention: 115, story: 'New-logo volume fell by seven after the partner program paused in Germany.'},
      apac: {revenue: 7.1, plan: 6.8, priorYear: 5.0, logos: 31, retention: 118, story: 'Southbridge Bank doubled its seats, putting the region ahead for the first time in a year.'},
      japan: {revenue: 2.8, plan: 3.2, priorYear: 2.4, logos: 8, retention: 107, story: 'The delayed distributor contract is still in legal review and is now forecast for summer.'},
      latam: {revenue: 2.0, plan: 1.9, priorYear: 1.4, logos: 15, retention: 111, story: 'Banco Andino went live in January and brought two sister companies with it.'},
    },
  },
  'Q2 FY26': {
    headline: (
      <>
        Second-quarter revenue stands at <Figure>$48.6M</Figure>, 23% above last year. We are{' '}
        <Figure>$1.4M short of plan</Figure> with four selling days left.
      </>
    ),
    plainHeadline:
      'Second-quarter revenue stands at $48.6M, 23% above last year. We are $1.4M short of plan with four selling days left.',
    status: 'Preliminary, as of June 24, 2026',
    metrics: [
      {label: 'Annual recurring revenue', value: '$186.2M', delta: '+22%', against: 'year over year', isGood: true, spark: [152, 155, 158, 162, 167, 169, 171, 174, 177, 180, 183, 186]},
      {label: 'Net revenue retention', value: '118%', delta: '+3 pts', against: 'on last quarter', isGood: true, spark: [111, 112, 112, 113, 114, 113, 115, 115, 116, 117, 117, 118]},
      {label: 'Gross churn, annualized', value: '1.8%', delta: '−0.4 pts', against: 'on last quarter', isGood: true, spark: [2.6, 2.5, 2.5, 2.4, 2.3, 2.3, 2.2, 2.1, 2, 2, 1.9, 1.8]},
      {label: 'Qualified pipeline', value: '$92.4M', delta: '+14%', against: 'on last quarter', isGood: true, spark: [79, 80, 82, 83, 82, 81, 80, 81, 84, 87, 90, 92]},
    ],
    regions: {
      na: {revenue: 21.4, plan: 21.2, priorYear: 17.7, logos: 64, retention: 121, story: 'Both healthcare deals from last quarter are now live, and Cobalt Health added analytics.'},
      emea: {revenue: 13.9, plan: 14.9, priorYear: 11.7, logos: 41, retention: 116, story: 'Osterberg Group moved a $0.8M renewal to July to line up with its own budget year. That is most of the gap.'},
      apac: {revenue: 8.2, plan: 8.1, priorYear: 5.8, logos: 38, retention: 119, story: 'The fastest-growing region again. Lotus Air chose us over the incumbent in a six-month trial.'},
      japan: {revenue: 3.1, plan: 3.5, priorYear: 2.7, logos: 9, retention: 108, story: 'The distributor contract signed on June 18, too late to book more than a month of revenue.'},
      latam: {revenue: 2.0, plan: 2.3, priorYear: 1.6, logos: 14, retention: 109, story: 'Selva Energy cut its deployment by half after a leadership change.'},
    },
  },
};

const money = (millions: number) => \`$\${millions.toFixed(1)}M\`;
const percent = (ratio: number) => \`\${Math.round(ratio * 100)}%\`;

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
  header: {paddingInline: {default: 'var(--spacing-2)', [PHONE]: 0}},
  quarterPicker: {fontSize: '0.8125rem'},
  page: {
    maxWidth: 1392,
    marginInline: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    fontSize: 'var(--font-size-base)',
  },
  mark: {display: 'block', flexShrink: 0, color: 'var(--meridian)'},

  // Headline
  opening: {
    paddingBlockStart: {default: 'var(--spacing-2)', [PHONE]: 0},
    paddingBlockEnd: 'var(--spacing-3)',
  },
  headline: {
    margin: 0,
    maxWidth: '40ch',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: '2rem', [STACKED]: '1.75rem', [PHONE]: '1.375rem'},
    lineHeight: 1.28,
    fontWeight: 500,
    letterSpacing: '-0.018em',
    textWrap: 'balance',
    color: 'var(--color-text-secondary)',
  },
  figure: {color: 'var(--color-text-primary)', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  status: {
    marginBlockStart: 'var(--spacing-3)',
    marginBlockEnd: 0,
    fontSize: '0.8125rem',
    color: 'var(--color-text-secondary)',
  },

  // Shared two-column grid
  split: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 340px', [STACKED]: 'minmax(0, 1fr)'},
    gap: 'var(--spacing-4)',
    alignItems: 'stretch',
  },
  cardPad: {
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-4)',
  },

  // Revenue card
  revenueHead: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-6)',
    rowGap: 'var(--spacing-3)',
  },
  hero: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: '1.8125rem',
    lineHeight: 1.25,
    fontWeight: 600,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
  },
  heroNote: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  attainment: {width: {default: 260, [PHONE]: '100%'}},
  attainmentRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  meter: {
    position: 'relative',
    height: 8,
    marginBlockStart: 'var(--spacing-2)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--meridian-soft)',
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--meridian)',
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [CALM]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  chart: {position: 'relative', marginBlockStart: 'var(--spacing-4)'},
  axis: {
    fill: 'var(--color-text-secondary)',
    fontSize: 11,
    fontVariantNumeric: 'tabular-nums',
  },
  barValue: {
    fill: 'var(--color-text-secondary)',
    fontSize: 12,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
  },
  barValueOn: {fill: 'var(--color-text-primary)', fontWeight: 700},
  bar: {
    fill: {default: 'var(--meridian-soft)', ':hover': {default: null, [HOVER]: 'var(--meridian-hover)'}},
    transitionProperty: 'fill',
    transitionDuration: {default: 'var(--duration-fast)', [CALM]: '0s'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  barOn: {fill: 'var(--meridian)'},
  barPick: {cursor: 'pointer'},
  tip: {
    position: 'absolute',
    insetBlockStart: 0,
    width: 164,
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
  },
  tipRow: {
    display: 'flex',
    justifyContent: 'space-between',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tipStrong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // Metric rail
  metrics: {
    display: 'grid',
    height: '100%',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      [STACKED]: 'repeat(2, minmax(0, 1fr))',
      [PHONE]: 'minmax(0, 1fr)',
    },
  },
  metric: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 96px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  metricFirst: {borderBlockStartWidth: 0},
  metricSecond: {borderBlockStartWidth: {default: 1, [STACKED]: 0, [PHONE]: 1}},
  metricLabel: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  metricValue: {
    fontSize: '1.375rem',
    lineHeight: 1.3,
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },
  metricDelta: {
    fontSize: 'var(--font-size-sm)',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  good: {color: 'var(--meridian-good)', fontWeight: 500},
  bad: {color: 'var(--meridian-bad)', fontWeight: 500},

  // Region table
  tableTitle: {
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-2)',
  },
  tableWrap: {
    paddingInline: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    paddingBlockEnd: 'var(--spacing-3)',
  },
  regionButton: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 'var(--font-size-base)',
    fontWeight: 500,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  bullet: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  bulletTrack: {
    position: 'relative',
    flexGrow: 1,
    minWidth: 0,
    height: 8,
    borderRadius: 2,
    backgroundColor: 'var(--color-background-muted)',
  },
  bulletFill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    borderRadius: 2,
    backgroundColor: 'var(--meridian)',
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [CALM]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  bulletPlan: {
    position: 'absolute',
    insetBlock: -4,
    width: 2,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-primary)',
  },
  bulletValue: {width: 40, textAlign: 'end', fontWeight: 500},

  // Region story
  story: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', height: '100%', boxSizing: 'border-box'},
  storyText: {margin: 0, fontSize: '0.9375rem', lineHeight: 1.55, textWrap: 'pretty'},
  accounts: {
    margin: 0,
    padding: 0,
    listStyleType: 'none',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    paddingBlockStart: 'var(--spacing-3)',
    marginBlockStart: 'auto',
  },
  account: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.8125rem',
    lineHeight: '26px',
    fontVariantNumeric: 'tabular-nums',
  },
  accountsLabel: {fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function Figure({children}: {children: ReactNode}) {
  return <strong {...stylex.props(s.figure)}>{children}</strong>;
}

/** Meridian's mark: a globe reduced to its prime meridian. */
function MeridianMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden {...stylex.props(s.mark)}>
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      <path
        d="M12 4.5c-5 4.4-5 10.6 0 15M12 4.5c5 4.4 5 10.6 0 15M12 4.5v15"
        fill="none"
        stroke="var(--color-background-card)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Eight quarters of revenue. The dark rule over each bar is that quarter's plan. */
function PlanChart({
  quarter,
  onPick,
}: {
  quarter: QuarterId;
  onPick: (id: QuarterId) => void;
}) {
  const [ref, width] = useElementWidth(820);
  const [hovered, setHovered] = useState<number | null>(null);
  const end = HISTORY.findIndex(q => q.id === quarter) + 1;
  const bars = HISTORY.slice(end - 8, end);

  const height = 216;
  const top = 26;
  const bottom = 40;
  const band = width / bars.length;
  const barWidth = Math.min(64, band * 0.62);
  const base = height - bottom;
  const y = (v: number) => base - (v / 52) * (base - top);
  const tip = hovered === null ? null : bars[hovered];

  return (
    <div ref={ref} {...stylex.props(s.chart)} onPointerLeave={() => setHovered(null)}>
      <svg width={width} height={height} style={{display: 'block'}} role="group" aria-label="Net revenue against plan, last eight quarters">
        <line x1="0" x2={width} y1={base + 0.5} y2={base + 0.5} stroke="var(--color-border-emphasized)" />
        {bars.map((bar, i) => {
          const center = band * i + band / 2;
          const isOn = bar.id === quarter;
          const pick = QUARTER_IDS.find(id => id === bar.id);
          const [q, year] = bar.id.split(' ');
          const showYear = i === 0 || q === 'Q1';
          return (
            <g key={bar.id} onPointerEnter={() => setHovered(i)}>
              {/* Full-band hit area so thin bars are easy to hover. */}
              <rect x={band * i} y="0" width={band} height={base} fill="transparent" />
              <path
                d={\`M\${center - barWidth / 2} \${base}V\${y(bar.revenue) + 4}q0-4 4-4h\${barWidth - 8}q4 0 4 4V\${base}Z\`}
                {...stylex.props(s.bar, isOn && s.barOn, Boolean(pick) && s.barPick)}
                {...(pick
                  ? {
                      role: 'button',
                      tabIndex: 0,
                      'aria-label': \`\${bar.id}: \${money(bar.revenue)}, plan \${money(bar.plan)}. Open this quarter\`,
                      'aria-pressed': isOn,
                      onClick: () => onPick(pick),
                      onKeyDown: event => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        onPick(pick);
                      },
                    }
                  : null)}
              />
              <line
                x1={center - barWidth / 2 - 5}
                x2={center + barWidth / 2 + 5}
                y1={y(bar.plan)}
                y2={y(bar.plan)}
                stroke="var(--color-text-primary)"
                strokeWidth="1.5"
                pointerEvents="none"
              />
              <text
                x={center}
                y={y(Math.max(bar.revenue, bar.plan)) - 8}
                textAnchor="middle"
                {...stylex.props(s.barValue, isOn && s.barValueOn)}>
                {bar.revenue.toFixed(1)}
              </text>
              <text x={center} y={base + 17} textAnchor="middle" {...stylex.props(s.axis)}>
                {q}
              </text>
              {showYear ? (
                <text x={center} y={base + 33} textAnchor="middle" {...stylex.props(s.axis)}>
                  {year}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {tip && hovered !== null ? (
        <div
          {...stylex.props(s.tip)}
          style={
            hovered < 4
              ? {left: band * hovered + band / 2 + barWidth / 2 + 12}
              : {right: width - (band * hovered + band / 2) + barWidth / 2 + 12}
          }>
          <span {...stylex.props(s.tipStrong)}>{tip.id}</span>
          <div {...stylex.props(s.tipRow)}>
            <span>Revenue</span>
            <span {...stylex.props(s.tipStrong)}>{money(tip.revenue)}</span>
          </div>
          <div {...stylex.props(s.tipRow)}>
            <span>Plan</span>
            <span>{money(tip.plan)}</span>
          </div>
          <div {...stylex.props(s.tipRow)}>
            <span>Attainment</span>
            <span>{percent(tip.revenue / tip.plan)}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TrendLine({values}: {values: number[]}) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const at = values.map(
    (v, i) => [2 + (i / (values.length - 1)) * 88, 30 - ((v - lo) / (hi - lo)) * 24] as const,
  );
  const path = at.map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x.toFixed(1)} \${y.toFixed(1)}\`).join('');
  const [endX, endY] = at[at.length - 1];
  return (
    <svg width="96" height="36" aria-hidden>
      <path d={\`\${path}L\${endX} 36L2 36Z\`} fill="var(--meridian)" opacity="0.1" />
      <path d={path} fill="none" stroke="var(--meridian)" strokeWidth="1.75" strokeLinejoin="round" />
      <circle cx={endX} cy={endY} r="2.75" fill="var(--meridian)" />
    </svg>
  );
}

/** Attainment on a 70–110% scale with the plan drawn as a fixed rule. */
function BulletBar({ratio}: {ratio: number}) {
  const scale = (value: number) => \`\${Math.max(0, Math.min(1, (value - 0.7) / 0.4)) * 100}%\`;
  return (
    <span {...stylex.props(s.bullet)}>
      <span {...stylex.props(s.bulletTrack)}>
        <span {...stylex.props(s.bulletFill)} style={{width: scale(ratio)}} />
        <span {...stylex.props(s.bulletPlan)} style={{left: scale(1)}} />
      </span>
      <span {...stylex.props(s.num, s.bulletValue, Math.round(ratio * 100) < 95 && s.bad)}>{percent(ratio)}</span>
    </span>
  );
}

interface RegionRow extends RegionResult, Record<string, unknown> {
  id: RegionId;
  name: string;
}

// ============= PAGE =============

export default function DashboardExecutiveSummaryTemplate() {
  const [quarter, setQuarter] = useState<QuarterId>('Q2 FY26');
  const [regionId, setRegionId] = useState<RegionId>('emea');
  const [copied, setCopied] = useState<QuarterId | null>(null);
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isTablet = useMediaQuery('(max-width: 860px)');

  const brief = BRIEFS[quarter];
  const index = HISTORY.findIndex(q => q.id === quarter);
  const now = HISTORY[index];
  const yearAgo = HISTORY[index - 4];
  const attainment = now.revenue / now.plan;
  const gap = now.revenue - now.plan;

  const region = REGIONS.find(r => r.id === regionId) ?? REGIONS[0];
  const result = brief.regions[region.id];
  const regionGap = result.revenue - result.plan;
  const rows: RegionRow[] = REGIONS.map(r => ({id: r.id, name: r.name, ...brief.regions[r.id]}));

  const copySummary = () => {
    void navigator.clipboard?.writeText(brief.plainHeadline).catch(() => undefined);
    setCopied(quarter);
  };

  const selectable: TablePlugin<RegionRow> = {
    transformBodyRow: (props, item) => ({
      ...props,
      htmlProps: {
        ...props.htmlProps,
        onClick: () => setRegionId(item.id),
        style: {
          ...props.htmlProps.style,
          cursor: 'pointer',
        },
      },
    }),
    // Fill cells, not the row: the 1px shadow hides seams between them.
    transformBodyCell: (props, _column, item) =>
      item.id === regionId
        ? {
            ...props,
            htmlProps: {
              ...props.htmlProps,
              style: {
                ...props.htmlProps.style,
                backgroundColor: 'var(--meridian-selected)',
                boxShadow: '1px 0 0 var(--meridian-selected)',
              },
            },
          }
        : props,
  };

  const columns: TableColumn<RegionRow>[] = [
    {
      key: 'name',
      header: 'Region',
      width: proportional(1, {minWidth: 112}),
      renderCell: item => (
        <button type="button" aria-pressed={item.id === regionId} {...stylex.props(s.regionButton)}>
          {item.name}
        </button>
      ),
    },
    {
      key: 'revenue',
      header: 'Revenue',
      width: pixel(isPhone ? 80 : 96),
      align: 'end',
      renderCell: item => <span {...stylex.props(s.num)}>{money(item.revenue)}</span>,
    },
    {
      key: 'plan',
      header: isPhone ? 'Of plan' : 'Attainment',
      width: pixel(isPhone ? 124 : isTablet ? 160 : 220),
      renderCell: item => <BulletBar ratio={item.revenue / item.plan} />,
    },
    ...(isPhone
      ? []
      : [
          {
            key: 'growth',
            header: 'Growth',
            width: pixel(84),
            align: 'end' as const,
            renderCell: (item: RegionRow) => (
              <span {...stylex.props(s.num)}>
                +{Math.round((item.revenue / item.priorYear - 1) * 100)}%
              </span>
            ),
          },
          {
            key: 'logos',
            header: 'New logos',
            width: pixel(100),
            align: 'end' as const,
            renderCell: (item: RegionRow) => <span {...stylex.props(s.num)}>{item.logos}</span>,
          },
          {
            key: 'retention',
            header: 'Retention',
            width: pixel(100),
            align: 'end' as const,
            renderCell: (item: RegionRow) => (
              <span {...stylex.props(s.num)}>{item.retention}%</span>
            ),
          },
        ]),
  ];

  return (
    <Layout
      height="fill"
      style={THEME}
      header={
        <LayoutHeader hasDivider xstyle={s.header}>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <StackItem size="fill">
              <HStack gap={2} vAlign="center">
                <MeridianMark />
                <Heading level={3} accessibilityLevel={1} maxLines={1}>
                  Quarterly brief
                </Heading>
              </HStack>
            </StackItem>
            <SegmentedControl
              label="Fiscal quarter"
              size="sm"
              xstyle={s.quarterPicker}
              value={quarter}
              onChange={value => setQuarter(value as QuarterId)}>
              {QUARTER_IDS.map(id => (
                <SegmentedControlItem key={id} value={id} label={id} />
              ))}
            </SegmentedControl>
            <Button
              label={copied === quarter ? 'Copied' : 'Copy summary'}
              size="sm"
              variant="secondary"
              isIconOnly={isPhone}
              xstyle={s.quarterPicker}
              icon={<Icon icon={copied === quarter ? CheckIcon : CopyIcon} size="sm" />}
              onClick={copySummary}
            />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={isPhone ? 4 : 6} label="Quarterly brief">
          <div {...stylex.props(s.page)}>
            <section aria-live="polite" {...stylex.props(s.opening)}>
              <p {...stylex.props(s.headline)}>{brief.headline}</p>
              <p {...stylex.props(s.status)}>{brief.status}</p>
            </section>

            <div {...stylex.props(s.split)}>
              <Card padding={0}>
                <div {...stylex.props(s.cardPad)}>
                  <div {...stylex.props(s.revenueHead)}>
                    <VStack gap={0}>
                      <Heading level={4} accessibilityLevel={2}>
                        Net revenue
                      </Heading>
                      <span {...stylex.props(s.hero)}>{money(now.revenue)}</span>
                      <span {...stylex.props(s.heroNote)}>
                        <span {...stylex.props(s.good)}>
                          +{Math.round((now.revenue / yearAgo.revenue - 1) * 100)}%
                        </span>{' '}
                        from {money(yearAgo.revenue)} in {yearAgo.id}
                      </span>
                    </VStack>
                    <div {...stylex.props(s.attainment)}>
                      <div {...stylex.props(s.attainmentRow)}>
                        <span>{percent(attainment)} of plan</span>
                        <span {...stylex.props(gap < 0 ? s.bad : s.good)}>
                          {money(Math.abs(gap))} {gap < 0 ? 'short' : 'ahead'}
                        </span>
                      </div>
                      <div
                        role="meter"
                        aria-label="Plan attainment"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.min(100, Math.round(attainment * 100))}
                        aria-valuetext={percent(attainment)}
                        {...stylex.props(s.meter)}>
                        <div
                          {...stylex.props(s.meterFill)}
                          style={{width: \`\${Math.min(100, attainment * 100)}%\`}}
                        />
                      </div>
                    </div>
                  </div>
                  <PlanChart quarter={quarter} onPick={setQuarter} />
                  <Text type="supporting" color="secondary">
                    $ millions. The rule across each bar marks that quarter’s plan.
                  </Text>
                </div>
              </Card>

              <Card padding={0}>
                <div {...stylex.props(s.metrics)}>
                  {brief.metrics.map((metric, i) => (
                    <div
                      key={metric.label}
                      {...stylex.props(
                        s.metric,
                        i === 0 && s.metricFirst,
                        i === 1 && s.metricSecond,
                      )}>
                      <VStack gap={0}>
                        <span {...stylex.props(s.metricLabel)}>{metric.label}</span>
                        <span {...stylex.props(s.metricValue)}>{metric.value}</span>
                        <span {...stylex.props(s.metricDelta)}>
                          <span {...stylex.props(metric.isGood ? s.good : s.bad)}>
                            {metric.delta}
                          </span>{' '}
                          {metric.against}
                        </span>
                      </VStack>
                      <TrendLine values={metric.spark} />
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <div {...stylex.props(s.split)}>
              <Card padding={0}>
                <div {...stylex.props(s.tableTitle)}>
                  <Heading level={4} accessibilityLevel={2}>
                    Regions
                  </Heading>
                </div>
                <div {...stylex.props(s.tableWrap)}>
                  <Table<RegionRow>
                    aria-label="Regional results"
                    data={rows}
                    columns={columns}
                    idKey="id"
                    density="balanced"
                    dividers="rows"
                    hasHover
                    plugins={{selectable}}
                  />
                </div>
              </Card>

              <Card padding={0}>
                <div aria-live="polite" {...stylex.props(s.cardPad, s.story)}>
                  <HStack gap={3} vAlign="center">
                    <Avatar name={region.lead} size={36} />
                    <VStack gap={0}>
                      <Heading level={4} accessibilityLevel={2}>
                        {region.name}
                      </Heading>
                      <Text type="supporting" color="secondary">
                        {region.lead},{' '}
                        <span {...stylex.props(s.num, regionGap < 0 ? s.bad : s.good)}>
                          {Math.abs(regionGap) < 0.05
                            ? 'on plan'
                            : \`\${money(Math.abs(regionGap))} \${regionGap < 0 ? 'short' : 'ahead'}\`}
                        </span>
                      </Text>
                    </VStack>
                  </HStack>
                  <p {...stylex.props(s.storyText)}>{result.story}</p>
                  <ul {...stylex.props(s.accounts)}>
                    <li {...stylex.props(s.accountsLabel)}>Largest accounts this quarter</li>
                    {ACCOUNTS[region.id].map(account => (
                      <li key={account.name} {...stylex.props(s.account)}>
                        <span>{account.name}</span>
                        <span>{\`$\${(account.share * result.revenue).toFixed(2)}M\`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            </div>
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};