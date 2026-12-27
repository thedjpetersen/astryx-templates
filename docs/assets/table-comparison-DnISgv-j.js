var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file table-comparison.tsx
 * @input Deterministic fixtures only: five plans for "Relay", a workflow
 *   automation product, with monthly and annual seat prices, seat limits, and
 *   grouped feature values. Every total, saving, and count is derived.
 * @output Plan comparison matrix: frozen label column, sticky plan header with
 *   live pricing, a highlighted recommended column, collapsible feature
 *   groups, custom check / limit / unlimited / add-on glyphs, and an estimate
 *   bar that ends in an order review dialog.
 * @position Page template; emitted by \`astryx template table-comparison\`
 *
 * Frame: LayoutHeader (product, billing period, team size, differences) |
 * LayoutContent (one scroll container for both axes) | LayoutFooter (running
 * estimate for the chosen plan).
 *
 * Sticky contract: labels stick to the left edge (z 1), plan headers to the
 * top (z 2), and the corner cell to both (z 3). Sticky cells are opaque, and
 * edge shadows appear only once something has scrolled underneath.
 *
 * Interaction contract:
 * - Team size and billing period re-price every column, the savings line,
 *   and the estimate. A plan that cannot hold the team says so and locks.
 * - Differences only hides rows where all plans match. Groups fold, and
 *   their header keeps one pip per feature so a folded group still compares.
 *
 * Responsive contract:
 * - > 1300px: all five plans fit; nothing scrolls sideways.
 * - 641-1300px: plan columns hold 204px and scroll under the frozen labels.
 * - <= 640px: labels take 124px and exactly two plans share the rest with
 *   scroll snapping. Plan tabs jump between columns, and the first paint
 *   lands on the recommended plan.
 *
 * Styling: StyleX over Astryx tokens. light-dark() pairs live in SCHEME as
 * inline custom properties, because the StyleX CSS pass downlevels them.
 */

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type UIEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {ArrowRightIcon, CheckIcon, ChevronRightIcon} from 'lucide-react';

// ============= SCHEME =============

const SCHEME = {
  '--tc-brand': 'light-dark(#0A7A5A, #4CD3A6)',
  '--tc-on-brand': 'light-dark(#FFFFFF, #07261C)',
  '--tc-brand-ink': 'light-dark(#08664B, #6FE0BA)',
  '--tc-brand-soft': 'light-dark(rgba(10, 122, 90, 0.13), rgba(76, 211, 166, 0.2))',
  // Opaque on purpose: the recommended header has content sliding under it.
  '--tc-column': 'light-dark(#F1F9F6, #1D2A27)',
  '--tc-band': 'light-dark(#F6F8FA, #26272B)',
  '--tc-column-band': 'light-dark(#E6F4EE, #22332E)',
  '--tc-quiet': 'light-dark(#B4C0CC, #5C626B)',
  '--tc-warn': 'light-dark(#9A5B00, #F5BE4A)',
  '--tc-edge': 'light-dark(rgba(15, 23, 42, 0.16), rgba(0, 0, 0, 0.55))',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 1000px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type Billing = 'monthly' | 'annual';

interface Plan {
  id: string;
  name: string;
  tagline: string;
  /** Price per seat per month; null means the price is negotiated. */
  monthly: number | null;
  annual: number | null;
  /** Largest team the plan allows; null means no limit. */
  seatLimit: number | null;
  isRecommended?: boolean;
}

const PLANS: Plan[] = [
  {id: 'free', name: 'Free', tagline: 'Try a first workflow', monthly: 0, annual: 0, seatLimit: 3},
  {id: 'starter', name: 'Starter', tagline: 'Small crews', monthly: 12, annual: 10, seatLimit: 10},
  {
    id: 'team', name: 'Team', tagline: 'Product and ops teams',
    monthly: 29, annual: 24, seatLimit: 100, isRecommended: true,
  },
  {id: 'business', name: 'Business', tagline: 'Several departments', monthly: 59, annual: 49, seatLimit: 500},
  {id: 'enterprise', name: 'Enterprise', tagline: 'Regulated or global', monthly: null, annual: null, seatLimit: null},
];
const RECOMMENDED = PLANS.findIndex(plan => plan.isRecommended);

type Value =
  | {type: 'yes'}
  | {type: 'no'}
  /** level is the share of the largest published limit, for the ring. */
  | {type: 'limit'; text: string; level: number}
  | {type: 'unlimited'}
  | {type: 'addon'; text: string}
  | {type: 'custom'};

const yes: Value = {type: 'yes'};
const no: Value = {type: 'no'};
const unlimited: Value = {type: 'unlimited'};
const custom: Value = {type: 'custom'};
const limit = (text: string, level: number): Value => ({type: 'limit', text, level});
const addon = (text: string): Value => ({type: 'addon', text});

interface Feature {
  id: string;
  label: string;
  hint?: string;
  /** One value per plan, in PLANS order. */
  values: Value[];
}

interface FeatureGroup {
  id: string;
  label: string;
  features: Feature[];
}

const GROUPS: FeatureGroup[] = [
  {
    id: 'usage',
    label: 'Usage',
    features: [
      {
        id: 'seats',
        label: 'Seats',
        values: [limit('3', 0.08), limit('10', 0.2), limit('100', 0.5), limit('500', 0.8), unlimited],
      },
      {
        id: 'runs',
        label: 'Runs per month',
        hint: 'Failed runs count too',
        values: [limit('1,000', 0.08), limit('10,000', 0.25), limit('100,000', 0.55), limit('1 million', 0.85), custom],
      },
      {
        id: 'workflows',
        label: 'Active workflows',
        values: [limit('5', 0.12), limit('50', 0.4), unlimited, unlimited, unlimited],
      },
      {
        id: 'history',
        label: 'Run history',
        values: [limit('7 days', 0.08), limit('30 days', 0.25), limit('90 days', 0.5), limit('1 year', 0.85), custom],
      },
    ],
  },
  {
    id: 'build',
    label: 'Building',
    features: [
      {id: 'editor', label: 'Visual editor', values: [yes, yes, yes, yes, yes]},
      {
        id: 'interval',
        label: 'Fastest schedule',
        values: [limit('1 hour', 0.08), limit('15 min', 0.3), limit('1 min', 0.7), limit('1 min', 0.7), limit('10 sec', 1)],
      },
      {id: 'code', label: 'Code steps', hint: 'TypeScript and Python', values: [no, yes, yes, yes, yes]},
      {id: 'retries', label: 'Automatic retries', values: [no, no, yes, yes, yes]},
      {
        id: 'ai',
        label: 'AI steps',
        hint: 'Classify, extract, and draft',
        values: [no, addon('$8 a seat'), yes, yes, yes],
      },
    ],
  },
  {
    id: 'team',
    label: 'Working together',
    features: [
      {id: 'shared', label: 'Shared folders', values: [no, yes, yes, yes, yes]},
      {id: 'review', label: 'Review before publish', values: [no, no, yes, yes, yes]},
      {
        id: 'envs',
        label: 'Staging environments',
        values: [no, no, limit('1', 0.25), limit('5', 0.7), unlimited],
      },
      {id: 'roles', label: 'Custom roles', values: [no, no, no, yes, yes]},
    ],
  },
  {
    id: 'security',
    label: 'Security',
    features: [
      {id: '2fa', label: 'Two-factor sign-in', values: [yes, yes, yes, yes, yes]},
      {id: 'sso', label: 'SAML single sign-on', values: [no, no, addon('$5 a seat'), yes, yes]},
      {id: 'scim', label: 'SCIM provisioning', values: [no, no, no, yes, yes]},
      {
        id: 'audit',
        label: 'Audit log',
        values: [no, no, limit('30 days', 0.25), limit('1 year', 0.7), unlimited],
      },
      {id: 'residency', label: 'EU or US data residency', values: [no, no, no, addon('$400 a month'), yes]},
    ],
  },
  {
    id: 'support',
    label: 'Support',
    features: [
      {id: 'forum', label: 'Community forum', values: [yes, yes, yes, yes, yes]},
      {
        id: 'reply',
        label: 'First reply',
        values: [no, limit('2 days', 0.2), limit('8 hours', 0.5), limit('1 hour', 0.8), limit('15 min', 1)],
      },
      {id: 'sla', label: 'Uptime promise', values: [no, no, limit('99.9%', 0.6), limit('99.95%', 0.8), limit('99.99%', 1)]},
      {id: 'csm', label: 'Named contact', values: [no, no, no, no, yes]},
    ],
  },
];

const hasDifference = (feature: Feature) =>
  feature.values.some(value => JSON.stringify(value) !== JSON.stringify(feature.values[0]));

// ============= PRICING =============

const money = (amount: number) => \`$\${amount.toLocaleString('en-US')}\`;

/** Yearly cost and the saving against twelve monthly payments. */
function priceFor(plan: Plan, billing: Billing, seats: number) {
  if (plan.monthly === null || plan.annual === null) {
    return null;
  }
  const seat = billing === 'annual' ? plan.annual : plan.monthly;
  return {
    seat,
    perYear: seat * seats * 12,
    perMonth: seat * seats,
    annualSaving: (plan.monthly - plan.annual) * seats * 12,
  };
}

const fits = (plan: Plan, seats: number) => plan.seatLimit === null || seats <= plan.seatLimit;
const seatWord = (seats: number) => \`\${seats} seat\${seats === 1 ? '' : 's'}\`;

// ============= STYLES =============

const LABEL_WIDTH = 124;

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
  // ---- header ----
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-6)',
    rowGap: 'var(--spacing-3)',
  },
  identity: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', flexGrow: 1, minWidth: 0},
  meta: {
    fontSize: 12.5,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  brandText: {color: 'var(--tc-brand-ink)', fontWeight: 550},
  seats: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    width: {default: 300, [PHONE]: '100%'},
  },
  seatsLabel: {fontSize: 13, whiteSpace: 'nowrap', color: 'var(--color-text-secondary)'},
  seatsValue: {
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    minWidth: 62,
    textAlign: 'end',
  },
  grow: {flexGrow: 1, minWidth: 0},
  controls: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-5)',
    width: {default: 'auto', [STACKED]: '100%'},
  },
  // ---- plan tabs (phones) ----
  tabs: {
    display: {default: 'none', [PHONE]: 'flex'},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    paddingInline: 8,
  },
  tab: {
    flexGrow: 1,
    height: 40,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
    boxShadow: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
  },
  tabOn: {color: 'var(--color-text-primary)', boxShadow: 'inset 0 -2px 0 var(--tc-brand)'},
  // ---- matrix ----
  contentFrame: {display: 'flex', flexDirection: 'column', height: '100%'},
  scroller: {
    // Positioned, so visually hidden text cannot stretch the page.
    position: 'relative',
    flexGrow: 1,
    minHeight: 0,
    overflow: 'auto',
    scrollSnapType: {default: 'none', [PHONE]: 'x mandatory'},
    scrollPaddingInlineStart: {default: 0, [PHONE]: LABEL_WIDTH},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  table: {
    borderCollapse: 'separate',
    borderSpacing: 0,
    tableLayout: 'fixed',
    width: {default: '100%', [PHONE]: 'calc(124px + (100vw - 124px) * 2.5)'},
    minWidth: {default: 1300, [PHONE]: 0},
  },
  labelColumn: {width: {default: 272, [PHONE]: LABEL_WIDTH}},
  cell: {
    boxSizing: 'border-box',
    height: 44,
    paddingBlock: 0,
    paddingInline: {default: 20, [PHONE]: 12},
    textAlign: 'start',
    verticalAlign: 'middle',
    fontWeight: 400,
    fontSize: {default: 13.5, [PHONE]: 13},
    // Row rules are inset shadows, so the recommended outline runs unbroken.
    boxShadow: 'inset 0 -1px 0 var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
    // Row hover paints over whatever opaque fill the cell already has.
    backgroundImage: 'linear-gradient(var(--tc-row, transparent), var(--tc-row, transparent))',
    fontVariantNumeric: 'tabular-nums',
  },
  row: {
    '--tc-row': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  snap: {scrollSnapAlign: {default: 'none', [PHONE]: 'start'}},
  label: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 1,
    paddingInlineStart: 16,
    paddingInlineEnd: {default: 20, [PHONE]: 4},
  },
  labelText: {display: 'block', lineHeight: '18px'},
  hint: {
    display: 'block',
    fontSize: 12,
    lineHeight: '15px',
    color: 'var(--color-text-secondary)',
  },
  labelTall: {paddingBlock: 6},
  edge: {
    '::after': {
      content: '""',
      position: 'absolute',
      insetBlock: 0,
      insetInlineEnd: -10,
      width: 10,
      pointerEvents: 'none',
      backgroundImage: 'linear-gradient(to right, var(--tc-edge), transparent)',
      opacity: 0,
      transitionProperty: 'opacity',
      transitionDuration: {default: '140ms', [REDUCED]: '0s'},
    },
  },
  edgeOn: {'::after': {opacity: 0.55}},
  // Recommended column: one continuous outlined strip from header to foot.
  recommended: {
    backgroundColor: 'var(--tc-column)',
    boxShadow:
      'inset 1.5px 0 0 var(--tc-brand), inset -1.5px 0 0 var(--tc-brand), inset 0 -1px 0 var(--color-border)',
  },
  // ---- plan header ----
  head: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    height: 'auto',
    paddingBlockStart: 36,
    paddingBlockEnd: {default: 18, [PHONE]: 12},
    verticalAlign: 'top',
    boxShadow: 'inset 0 -1px 0 var(--color-border-emphasized)',
  },
  corner: {zIndex: 3, verticalAlign: 'bottom'},
  ribbon: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    height: 24,
    display: 'grid',
    placeItems: 'center',
    backgroundColor: 'var(--tc-brand)',
    color: 'var(--tc-on-brand)',
    fontSize: 12,
    fontWeight: 600,
  },
  planName: {display: 'block', fontSize: {default: 15, [PHONE]: 14}, fontWeight: 600, lineHeight: '20px'},
  tagline: {display: {default: 'block', [PHONE]: 'none'}},
  price: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    marginBlockStart: {default: 14, [PHONE]: 6},
    whiteSpace: 'nowrap',
  },
  amount: {
    fontSize: {default: 30, [PHONE]: 24},
    lineHeight: {default: '34px', [PHONE]: '28px'},
    fontWeight: 600,
    letterSpacing: '-0.02em',
  },
  was: {
    display: {default: 'inline', [PHONE]: 'none'},
    fontSize: 15,
    color: 'var(--color-text-secondary)',
    textDecorationLine: 'line-through',
    textDecorationThickness: 1,
  },
  total: {display: 'block', minHeight: 17, marginBlockEnd: {default: 14, [PHONE]: 10}, whiteSpace: 'nowrap'},
  warn: {color: 'var(--tc-warn)', fontWeight: 550},
  choose: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    height: {default: 34, [PHONE]: 40},
    paddingInline: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-muted)'},
    color: 'var(--color-text-primary)',
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  chooseBrand: {
    borderColor: 'var(--tc-brand)',
    color: 'var(--tc-brand-ink)',
  },
  chosen: {
    borderColor: 'transparent',
    backgroundColor: {default: 'var(--tc-brand)', ':hover': 'var(--tc-brand)'},
    color: 'var(--tc-on-brand)',
  },
  locked: {
    borderColor: 'transparent',
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-background-muted)'},
    color: 'var(--color-text-secondary)',
    cursor: 'not-allowed',
  },
  // ---- group rows ----
  band: {height: 40, backgroundColor: 'var(--tc-band)'},
  bandRecommended: {backgroundColor: 'var(--tc-column-band)'},
  groupButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    minHeight: 40,
    padding: 0,
    marginInlineStart: {default: -4, [PHONE]: -2},
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontSize: {default: 13.5, [PHONE]: 13},
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  caret: {
    display: 'grid',
    flexShrink: 0,
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0s'},
  },
  caretOpen: {transform: 'rotate(90deg)'},
  pips: {display: 'flex', alignItems: 'center', gap: 3},
  pip: {width: 9, height: 6, borderRadius: 2, backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--tc-quiet)'},
  pipOn: {backgroundColor: 'var(--color-text-secondary)', boxShadow: 'none'},
  pipBrand: {backgroundColor: 'var(--tc-brand)'},
  pipCount: {marginInlineStart: 6, fontSize: 12, color: 'var(--color-text-secondary)'},
  // ---- values ----
  value: {display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap'},
  valueQuiet: {color: 'var(--color-text-secondary)'},
  foot: {height: 14, boxShadow: 'none', backgroundImage: 'none'},
  footRecommended: {
    borderEndStartRadius: 10,
    borderEndEndRadius: 10,
    boxShadow:
      'inset 1.5px 0 0 var(--tc-brand), inset -1.5px 0 0 var(--tc-brand), inset 0 -1.5px 0 var(--tc-brand)',
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 18,
    rowGap: 8,
    position: 'sticky',
    insetInlineStart: 0,
    width: 'fit-content',
    maxWidth: {default: 'none', [PHONE]: '100vw'},
    boxSizing: 'border-box',
    paddingInline: 16,
    paddingBlock: 14,
  },
  hidden: {
    position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap',
  },
  // ---- estimate bar ----
  estimate: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-5)',
    paddingBlock: 10,
    paddingInline: 16,
  },
  estimatePlan: {flexGrow: 1, minWidth: 0},
  estimateTotal: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  big: {display: 'block', fontSize: 16, fontWeight: 600, lineHeight: '20px'},
  // ---- dialog ----
  review: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', padding: 'var(--spacing-4)'},
  lines: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 12, columnGap: 16, margin: 0, fontSize: 14, fontVariantNumeric: 'tabular-nums'},
  lineValue: {margin: 0, textAlign: 'end'},
  rule: {gridColumn: '1 / -1', height: 1, backgroundColor: 'var(--color-border)'},
  strong: {fontWeight: 600, fontSize: 16},
  dialogActions: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  done: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12},
});

// ============= GLYPHS =============

/** Brand mark: a baton changing hands. */
function RelayMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="32" height="32" rx="9" fill="var(--tc-brand)" />
      <g fill="none" stroke="var(--tc-on-brand)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M7.5 20.5h5.2c3.4 0 3.2-9 6.6-9h5.2" />
        <path d="M7.5 11.5h3M21.5 20.5h3" opacity=".55" />
      </g>
    </svg>
  );
}

const RING = 2 * Math.PI * 5.5;

/**
 * The matrix's vocabulary at 16px: a check for included, a short dash for
 * absent, a ring filled to the limit's size, an infinity loop, and a dashed
 * plus for a paid extra.
 */
function ValueGlyph({value, isStrong}: {value: Value; isStrong?: boolean}) {
  const ink = 'var(--tc-brand)';
  const size = {width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, style: {flexShrink: 0}} as const;
  switch (value.type) {
    case 'yes':
      return (
        <svg {...size}>
          <circle cx="8" cy="8" r="8" fill={isStrong ? ink : 'var(--tc-brand-soft)'} />
          <path
            d="M4.8 8.3 7 10.5l4.3-4.8"
            fill="none"
            stroke={isStrong ? 'var(--tc-on-brand)' : 'var(--tc-brand-ink)'}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'no':
      return (
        <svg {...size}>
          <path d="M4.5 8h7" stroke="var(--tc-quiet)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'limit':
      return (
        <svg {...size}>
          <circle cx="8" cy="8" r="5.5" fill="none" stroke="var(--tc-brand-soft)" strokeWidth="2.6" />
          <circle
            cx="8"
            cy="8"
            r="5.5"
            fill="none"
            stroke={ink}
            strokeWidth="2.6"
            strokeDasharray={\`\${RING * value.level} \${RING}\`}
            transform="rotate(-90 8 8)"
          />
        </svg>
      );
    case 'unlimited':
      return (
        <svg {...size}>
          <path
            d="M8 8c-1.3-1.9-2.4-2.8-3.8-2.8a2.8 2.8 0 0 0 0 5.6C5.6 10.8 6.7 9.9 8 8s2.4-2.8 3.8-2.8a2.8 2.8 0 0 1 0 5.6C10.4 10.8 9.3 9.9 8 8z"
            fill="none"
            stroke={ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'addon':
      return (
        <svg {...size}>
          <circle cx="8" cy="8" r="6.8" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.2" strokeDasharray="2.4 1.9" />
          <path d="M8 5.2v5.6M5.2 8h5.6" stroke="var(--color-text-secondary)" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'custom':
      return (
        <svg {...size}>
          <path d="M2.5 5.3h11M2.5 10.7h11" stroke="var(--tc-quiet)" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="10" cy="5.3" r="2.1" fill={ink} />
          <circle cx="5.8" cy="10.7" r="2.1" fill={ink} />
        </svg>
      );
  }
}

const VALUE_WORD: Record<'yes' | 'no' | 'unlimited' | 'custom', string> = {
  yes: 'Included',
  no: 'Not included',
  unlimited: 'Unlimited',
  custom: 'Custom',
};

function ValueCell({value, isStrong, isShort}: {value: Value; isStrong: boolean; isShort: boolean}) {
  if (value.type === 'yes' || value.type === 'no') {
    return (
      <span {...stylex.props(s.value)}>
        <ValueGlyph value={value} isStrong={isStrong} />
        <span {...stylex.props(s.hidden)}>{VALUE_WORD[value.type]}</span>
      </span>
    );
  }
  const text = value.type === 'unlimited' || value.type === 'custom' ? VALUE_WORD[value.type] : value.text;
  return (
    <span {...stylex.props(s.value, value.type === 'addon' && s.valueQuiet, isShort && s.warn)}>
      <ValueGlyph value={value} />
      {value.type === 'addon' ? <span {...stylex.props(s.hidden)}>Add-on, </span> : null}
      {text}
    </span>
  );
}

// ============= PLAN HEADER =============

function PlanHead({
  plan,
  billing,
  seats,
  isChosen,
  isPhone,
  onChoose,
}: {
  plan: Plan;
  billing: Billing;
  seats: number;
  isChosen: boolean;
  isPhone: boolean;
  onChoose: () => void;
}) {
  const price = priceFor(plan, billing, seats);
  const isFit = fits(plan, seats);
  const isDiscounted = billing === 'annual' && plan.monthly !== plan.annual;
  return (
    <>
      {plan.isRecommended ? <span {...stylex.props(s.ribbon)}>Recommended</span> : null}
      <span {...stylex.props(s.planName)}>{plan.name}</span>
      <span {...stylex.props(s.meta, s.tagline)}>{plan.tagline}</span>
      <span {...stylex.props(s.price)}>
        <span {...stylex.props(s.amount)}>{price ? money(price.seat) : 'Custom'}</span>
        {isDiscounted ? (
          <s {...stylex.props(s.was)}>
            <span {...stylex.props(s.hidden)}>was </span>
            {money(plan.monthly ?? 0)}
          </s>
        ) : null}
        {price && price.seat > 0 ? <span {...stylex.props(s.meta)}>{isPhone ? '/seat/mo' : 'per seat / mo'}</span> : null}
      </span>
      <span {...stylex.props(s.meta, s.total, !isFit && s.warn)}>
        {!isFit
          ? \`Holds up to \${seatWord(plan.seatLimit ?? 0)}\`
          : price === null
            ? 'Priced with sales'
            : price.seat === 0
              ? 'No card needed'
              : billing === 'annual'
                ? \`\${money(price.perYear)} a year\`
                : \`\${money(price.perMonth)} a month\`}
      </span>
      <button
        type="button"
        aria-pressed={isChosen}
        aria-label={isChosen ? \`\${plan.name} selected\` : \`Choose \${plan.name}\`}
        disabled={!isFit}
        {...stylex.props(
          s.choose,
          plan.isRecommended && s.chooseBrand,
          isChosen && s.chosen,
          !isFit && s.locked,
        )}
        onClick={onChoose}>
        {isChosen && isFit ? <Icon icon={CheckIcon} size="xsm" color="inherit" strokeWidth={3} /> : null}
        {!isFit ? 'Too small' : isChosen ? 'Selected' : isPhone ? 'Choose' : \`Choose \${plan.name}\`}
      </button>
    </>
  );
}

// ============= PAGE =============

const LEGEND: {value: Value; label: string}[] = [
  {value: yes, label: 'Included'},
  {value: limit('', 0.6), label: 'Included up to a limit'},
  {value: unlimited, label: 'Unlimited'},
  {value: addon(''), label: 'Paid add-on'},
  {value: no, label: 'Not included'},
];

const SEAT_MAX = 150;

export default function TableComparisonTemplate() {
  const [billing, setBilling] = useState<Billing>('annual');
  const [seats, setSeats] = useState(25);
  const [chosenId, setChosenId] = useState('team');
  const [isDiffOnly, setIsDiffOnly] = useState(false);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [scrolled, setScrolled] = useState({x: false, y: false, column: RECOMMENDED});
  const [review, setReview] = useState<'closed' | 'open' | 'done'>('closed');

  const isPhone = useMediaQuery('(max-width: 640px)');
  const scrollerRef = useRef<HTMLDivElement>(null);

  // A team that outgrows the chosen plan moves up to the first that fits.
  const chosen =
    PLANS.find((plan, i) => i >= PLANS.findIndex(p => p.id === chosenId) && fits(plan, seats)) ??
    PLANS[PLANS.length - 1];
  const isBumped = chosen.id !== chosenId;
  const price = priceFor(chosen, billing, seats);

  const groups = useMemo(
    () =>
      GROUPS.map(group => ({
        ...group,
        features: isDiffOnly ? group.features.filter(hasDifference) : group.features,
      })).filter(group => group.features.length > 0),
    [isDiffOnly],
  );
  const hiddenCount = GROUPS.flatMap(group => group.features).filter(f => !hasDifference(f)).length;

  const columnWidth = () => ((scrollerRef.current?.clientWidth ?? 390) - LABEL_WIDTH) / 2;

  // Phones show two plans at a time, so open on the recommended one.
  useLayoutEffect(() => {
    if (isPhone) {
      scrollerRef.current?.scrollTo({left: columnWidth() * RECOMMENDED});
    }
  }, [isPhone]);

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const {scrollLeft, scrollTop} = event.currentTarget;
    const next = {
      x: scrollLeft > 0,
      y: scrollTop > 0,
      column: Math.round(scrollLeft / columnWidth()),
    };
    setScrolled(prev =>
      prev.x === next.x && prev.y === next.y && prev.column === next.column ? prev : next,
    );
  };

  const toggleGroup = (id: string) =>
    setClosed(prev => {
      const next = new Set(prev);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });

  const savingsLine =
    price === null || price.annualSaving === 0 ? null : billing === 'annual' ? (
      <>
        <span {...stylex.props(s.brandText)}>Saving {money(price.annualSaving)} a year</span> on {chosen.name}
      </>
    ) : (
      <>
        Annual billing <span {...stylex.props(s.brandText)}>saves {money(price.annualSaving)} a year</span>
      </>
    );

  const totalText = price === null ? 'Custom' : money(billing === 'annual' ? price.perYear : price.perMonth);
  const periodText = billing === 'annual' ? 'a year' : 'a month';

  return (
    <div {...stylex.props(s.root)} style={SCHEME}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.identity)}>
                <RelayMark />
                <div>
                  <Heading level={1} style={{fontSize: 17, lineHeight: '22px'}}>
                    Compare Relay plans
                  </Heading>
                  <div role="status" {...stylex.props(s.meta)}>
                    {savingsLine ?? 'Prices in US dollars'}
                  </div>
                </div>
              </div>
              <div {...stylex.props(s.seats)}>
                <span {...stylex.props(s.seatsLabel)}>Team size</span>
                <div {...stylex.props(s.grow)}>
                  <Slider
                    label="Team size"
                    isLabelHidden
                    min={1}
                    max={SEAT_MAX}
                    value={seats}
                    onChange={setSeats}
                    valueDisplay="none"
                    formatValue={seatWord}
                    width="100%"
                  />
                </div>
                <span {...stylex.props(s.seatsValue)}>{seatWord(seats)}</span>
              </div>
              <div {...stylex.props(s.controls)}>
                <Switch
                  label="Differences only"
                  size="sm"
                  value={isDiffOnly}
                  onChange={setIsDiffOnly}
                />
                <SegmentedControl
                  label="Billing period"
                  value={billing}
                  onChange={value => setBilling(value as Billing)}
                  size={isPhone ? 'sm' : 'md'}>
                  <SegmentedControlItem label="Monthly" value="monthly" />
                  <SegmentedControlItem label="Annual" value="annual" />
                </SegmentedControl>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.contentFrame)}>
              <nav aria-label="Jump to plan" {...stylex.props(s.tabs)}>
                {PLANS.map((plan, i) => {
                  const isShown = i === scrolled.column || i === scrolled.column + 1;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      aria-current={isShown}
                      {...stylex.props(s.tab, isShown && s.tabOn)}
                      onClick={() =>
                        scrollerRef.current?.scrollTo({left: columnWidth() * i, behavior: 'smooth'})
                      }>
                      {plan.name}
                    </button>
                  );
                })}
              </nav>
              <div
                ref={scrollerRef}
                tabIndex={0}
                role="region"
                aria-label="Plan comparison"
                onScroll={onScroll}
                {...stylex.props(s.scroller)}>
                <table {...stylex.props(s.table)}>
                  <caption {...stylex.props(s.hidden)}>Relay plans by feature</caption>
                  <colgroup>
                    <col {...stylex.props(s.labelColumn)} />
                    {PLANS.map(plan => (
                      <col key={plan.id} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr>
                      <th
                        scope="col"
                        {...stylex.props(s.cell, s.label, s.head, s.corner, s.edge, scrolled.x && s.edgeOn)}>
                        <span {...stylex.props(s.meta)}>
                          {isDiffOnly
                            ? \`\${hiddenCount} matching rows hidden\`
                            : \`\${GROUPS.reduce((n, g) => n + g.features.length, 0)} features\`}
                        </span>
                      </th>
                      {PLANS.map(plan => (
                        <th
                          key={plan.id}
                          scope="col"
                          {...stylex.props(s.cell, s.head, s.snap, plan.isRecommended && s.recommended)}>
                          <PlanHead
                            plan={plan}
                            billing={billing}
                            seats={seats}
                            isChosen={plan.id === chosen.id}
                            isPhone={isPhone}
                            onChoose={() => setChosenId(plan.id)}
                          />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {groups.map(group => {
                    const isOpen = !closed.has(group.id);
                    return (
                      <tbody key={group.id}>
                        <tr>
                          <th
                            scope="rowgroup"
                            {...stylex.props(s.cell, s.label, s.band, s.edge, scrolled.x && s.edgeOn)}>
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              {...stylex.props(s.groupButton)}
                              onClick={() => toggleGroup(group.id)}>
                              <span {...stylex.props(s.caret, isOpen && s.caretOpen)}>
                                <Icon icon={ChevronRightIcon} size="xsm" color="inherit" strokeWidth={2.5} />
                              </span>
                              {group.label}
                            </button>
                          </th>
                          {PLANS.map((plan, i) => {
                            const on = group.features.filter(({values}) => values[i].type !== 'no').length;
                            return (
                              <td
                                key={plan.id}
                                {...stylex.props(
                                  s.cell,
                                  s.band,
                                  plan.isRecommended && s.recommended,
                                  plan.isRecommended && s.bandRecommended,
                                )}>
                                <span {...stylex.props(s.pips)}>
                                  {group.features.map(({id, values}) => (
                                    <span
                                      key={id}
                                      {...stylex.props(
                                        s.pip,
                                        values[i].type !== 'no' && s.pipOn,
                                        values[i].type !== 'no' && plan.isRecommended && s.pipBrand,
                                      )}
                                    />
                                  ))}
                                  <span {...stylex.props(s.pipCount)}>
                                    {on}/{group.features.length}
                                    <span {...stylex.props(s.hidden)}> included</span>
                                  </span>
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                        {isOpen
                          ? group.features.map(feature => (
                              <tr key={feature.id} {...stylex.props(s.row)}>
                                <th
                                  scope="row"
                                  {...stylex.props(
                                    s.cell,
                                    s.label,
                                    s.edge,
                                    s.labelTall,
                                    scrolled.x && s.edgeOn,
                                  )}>
                                  <span {...stylex.props(s.labelText)}>{feature.label}</span>
                                  {feature.hint ? (
                                    <span {...stylex.props(s.hint)}>{feature.hint}</span>
                                  ) : null}
                                </th>
                                {feature.values.map((value, i) => (
                                  <td
                                    key={PLANS[i].id}
                                    {...stylex.props(s.cell, PLANS[i].isRecommended && s.recommended)}>
                                    <ValueCell
                                      value={value}
                                      isStrong={PLANS[i].isRecommended === true}
                                      isShort={feature.id === 'seats' && !fits(PLANS[i], seats)}
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))
                          : null}
                      </tbody>
                    );
                  })}
                  <tfoot aria-hidden="true">
                    <tr>
                      <td {...stylex.props(s.cell, s.foot)} />
                      {PLANS.map(plan => (
                        <td
                          key={plan.id}
                          {...stylex.props(
                            s.cell,
                            s.foot,
                            plan.isRecommended && s.recommended,
                            plan.isRecommended && s.footRecommended,
                          )}
                        />
                      ))}
                    </tr>
                  </tfoot>
                </table>
                <div {...stylex.props(s.legend)}>
                  {LEGEND.map(item => (
                    <span key={item.label} {...stylex.props(s.value, s.meta)}>
                      <ValueGlyph value={item.value} />
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={0}>
            <div {...stylex.props(s.estimate)}>
              <div {...stylex.props(s.estimatePlan)}>
                <span {...stylex.props(s.big)}>{chosen.name}</span>
                <span {...stylex.props(s.meta)}>
                  {seatWord(seats)}
                  {isPhone ? '' : \`, billed \${billing === 'annual' ? 'yearly' : 'monthly'}\`}
                  {isBumped && !isPhone ? ' (moved up to fit your team)' : ''}
                </span>
              </div>
              <div role="status" {...stylex.props(s.estimateTotal)}>
                <span {...stylex.props(s.big)}>{totalText}</span>
                <span {...stylex.props(s.meta)}>{price === null ? 'priced with sales' : periodText}</span>
              </div>
              <Button
                label={price === null ? 'Talk to sales' : 'Review order'}
                variant="primary"
                size="lg"
                endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />}
                onClick={() => setReview('open')}
              />
            </div>
            <Dialog
              isOpen={review !== 'closed'}
              onOpenChange={isOpen => {
                if (!isOpen) {
                  setReview('closed');
                }
              }}
              width={440}
              padding={0}
              aria-label="Review order">
              <DialogHeader
                title={review === 'done' ? 'You are all set' : \`Relay \${chosen.name}\`}
                onOpenChange={() => setReview('closed')}
                hasDivider
                style={{padding: 'var(--spacing-4)'}}
              />
              <div {...stylex.props(s.review)} style={SCHEME}>
                {review === 'done' ? (
                  <div {...stylex.props(s.done)}>
                    <svg width="44" height="44" viewBox="0 0 16 16" aria-hidden="true">
                      <circle cx="8" cy="8" r="8" fill="var(--tc-brand)" />
                      <path d="M4.8 8.3 7 10.5l4.3-4.8" fill="none" stroke="var(--tc-on-brand)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>
                      {price === null
                        ? \`Sales has your request for \${seatWord(seats)} and will reply within one business day.\`
                        : \`\${chosen.name} is ready for \${seatWord(seats)}. Your first charge is \${totalText}, after a 14-day trial.\`}
                    </span>
                  </div>
                ) : (
                  <dl {...stylex.props(s.lines)}>
                    <dt>
                      {seatWord(seats)}
                      {price ? \` at \${money(chosen.monthly ?? 0)} a month\` : ''}
                    </dt>
                    <dd {...stylex.props(s.lineValue)}>
                      {price
                        ? money((chosen.monthly ?? 0) * seats * (billing === 'annual' ? 12 : 1))
                        : 'Custom'}
                    </dd>
                    {price && billing === 'annual' && price.annualSaving > 0 ? (
                      <>
                        <dt {...stylex.props(s.brandText)}>Annual billing</dt>
                        <dd {...stylex.props(s.lineValue, s.brandText)}>−{money(price.annualSaving)}</dd>
                      </>
                    ) : null}
                    <div {...stylex.props(s.rule)} />
                    <dt {...stylex.props(s.strong)}>
                      {price ? \`Due each \${billing === 'annual' ? 'year' : 'month'}\` : 'Total'}
                    </dt>
                    <dd {...stylex.props(s.lineValue, s.strong)}>{totalText}</dd>
                  </dl>
                )}
                <div {...stylex.props(s.dialogActions)}>
                  {review === 'done' ? (
                    <Button label="Close" variant="primary" onClick={() => setReview('closed')} />
                  ) : (
                    <>
                      <Button label="Keep comparing" variant="ghost" onClick={() => setReview('closed')} />
                      <Button
                        label={price === null ? 'Send request' : 'Start 14-day trial'}
                        variant="primary"
                        onClick={() => setReview('done')}
                      />
                    </>
                  )}
                </div>
              </div>
            </Dialog>
          </LayoutFooter>
        }
      />
    </div>
  );
}
`;export{e as default};