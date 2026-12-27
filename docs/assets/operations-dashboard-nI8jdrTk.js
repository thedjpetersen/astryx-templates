var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Operations Dashboard — a review desk where every open item has a deadline.
 *
 * Frame: LayoutHeader (mark, title, clock, New review) | main column (summary
 * line with deadline filters, deadline runway, review queue) | decision panel
 * (LayoutPanel end, 372px).
 *
 * The runway is the signature view: open reviews are plotted by due time on a
 * clock axis, one lane per kind, with the overdue zone, the next hour, and the
 * 18:00 handoff marked. The queue below is the same set as rows. Both select
 * into the decision panel, where checks gate the Approve button.
 *
 * Responsive contract:
 * - >=1120px: decision panel docked at the end edge.
 * - <1120px: the panel opens in a Drawer when a review is picked.
 * - <=720px: runway pills become dots and the axis covers fewer hours; queue
 *   rows keep the review and its timer, dropping amount, checks, and owner.
 *
 * Container policy: the runway and the queue are two bordered panels; inside
 * them everything is lanes and rows, never cards.
 *
 * Fixture policy: the desk opens at a frozen instant (Wed Jul 1, 14:30) and
 * counts up from mount. No wall clock, randomness, or network assets.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {LayerProvider} from '@astryxdesign/core/Layer';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  CircleCheckIcon,
  ClockPlusIcon,
  CornerUpLeftIcon,
  InboxIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'renewal' | 'security' | 'credit' | 'launch' | 'vendor';
type Bucket = 'overdue' | 'soon' | 'track' | 'blocked';
type Decision = 'approved' | 'returned';

interface Check {
  label: string;
  isDone: boolean;
}

interface Review {
  id: string;
  kind: Kind;
  title: string;
  account: string;
  amount?: string;
  requester: string;
  owner: string | null;
  note: string;
  /** Due time as seconds after midnight. */
  due: number;
  /** Time allowed for the decision, in seconds. */
  target: number;
  blockedBy?: string;
  checks: Check[];
  activity: {who: string; what: string; when: string}[];
}

interface Cleared {
  review: Review;
  decision: Decision;
  by: string;
  at: number;
  isLate: boolean;
}

const hm = (hours: number, minutes: number, seconds = 0) => hours * 3600 + minutes * 60 + seconds;
const HOUR = 3600;
const START = hm(14, 30, 12);
const HANDOFF = hm(18, 0);
const ME = 'Avery Stone';
const PEOPLE = [ME, 'Mina Park', 'Jon Bell', 'Leila Nasser', 'Theo Brandt'];

const KINDS: Record<Kind, string> = {
  renewal: 'Renewal',
  security: 'Security',
  credit: 'Credit',
  launch: 'Launch',
  vendor: 'Vendor',
};
const KIND_ORDER = Object.keys(KINDS) as Kind[];

const done = (label: string): Check => ({label, isDone: true});
const todo = (label: string): Check => ({label, isDone: false});

const INITIAL: Review[] = [
  {
    id: 'RV-2291',
    kind: 'security',
    title: 'SSO exception for contractors',
    account: 'Harbor Freight Lines',
    requester: 'Dana Osei',
    owner: ME,
    note: 'Forty contractors need password sign-in until their identity provider goes live on July 15. Access is limited to the dispatch workspace.',
    due: hm(14, 2),
    target: 4 * HOUR,
    checks: [
      done('Scope is limited to one workspace'),
      done('End date is set'),
      todo('Security lead has signed off'),
    ],
    activity: [
      {who: 'Mina Park', what: 'confirmed the end date', when: '13:41'},
      {who: 'Dana Osei', what: 'asked for this review', when: '10:02'},
    ],
  },
  {
    id: 'RV-2288',
    kind: 'credit',
    title: 'Outage credit, June 24',
    account: 'Northwind Foods',
    amount: '$18,400',
    requester: 'Caleb Ruiz',
    owner: 'Leila Nasser',
    note: 'Northwind lost checkout for 3h 12m. The contract gives 10% of monthly fees for any month under 99.5%.',
    due: hm(14, 21),
    target: 2 * HOUR,
    checks: [
      done('Downtime matches the status page'),
      done('Credit matches the contract'),
      done('Finance has a cost center'),
    ],
    activity: [
      {who: 'Leila Nasser', what: 'matched the credit to the contract', when: '14:08'},
      {who: 'Caleb Ruiz', what: 'asked for this review', when: '12:21'},
    ],
  },
  {
    id: 'RV-2296',
    kind: 'renewal',
    title: 'Three-year renewal at 22% off',
    account: 'Meridian Health',
    amount: '$412,000',
    requester: 'Priya Shah',
    owner: ME,
    note: 'Meridian will sign today for three years if we hold last year’s price. The discount is above the 15% limit, so it needs a desk decision.',
    due: hm(14, 48),
    target: 4 * HOUR,
    checks: [
      done('Usage supports the seat count'),
      done('Margin stays above 70%'),
      todo('Payment terms are net 30'),
    ],
    activity: [
      {who: 'Jon Bell', what: 'checked the margin', when: '14:11'},
      {who: 'Priya Shah', what: 'raised the discount to 22%', when: '13:30'},
      {who: 'Priya Shah', what: 'asked for this review', when: '10:48'},
    ],
  },
  {
    id: 'RV-2297',
    kind: 'launch',
    title: 'Self-serve plans, EU rollout',
    account: 'Growth',
    requester: 'Tomás Vidal',
    owner: 'Jon Bell',
    note: 'Opens paid sign-up in 14 EU countries at 16:00. VAT is live in staging and the rollback flag is tested.',
    due: hm(15, 6),
    target: 3 * HOUR,
    checks: [
      done('Rollback is tested'),
      done('Support is staffed'),
      done('VAT rates are loaded'),
      todo('Status page draft is ready'),
    ],
    activity: [
      {who: 'Tomás Vidal', what: 'attached the rollback test', when: '13:55'},
      {who: 'Tomás Vidal', what: 'asked for this review', when: '12:06'},
    ],
  },
  {
    id: 'RV-2299',
    kind: 'credit',
    title: 'Duplicate invoice refund',
    account: 'Pine & Co.',
    amount: '$2,150',
    requester: 'Caleb Ruiz',
    owner: null,
    note: 'Invoice 40918 was charged twice on June 28. Billing has confirmed both charges cleared.',
    due: hm(15, 24),
    target: 2 * HOUR,
    checks: [done('Both charges cleared'), todo('Refund goes to the original card')],
    activity: [{who: 'Caleb Ruiz', what: 'asked for this review', when: '13:24'}],
  },
  {
    id: 'RV-2293',
    kind: 'vendor',
    title: 'Translation vendor contract',
    account: 'Lingua Works',
    amount: '$64,000',
    requester: 'Ines Carvalho',
    owner: 'Theo Brandt',
    note: 'Twelve-month contract for nine languages. It replaces two vendors and saves about $21,000 a year.',
    due: hm(16, 10),
    target: 8 * HOUR,
    blockedBy: 'Legal still has the data processing terms.',
    checks: [
      done('Budget is approved'),
      todo('Data terms are signed'),
      todo('Old vendors have notice'),
    ],
    activity: [
      {who: 'Theo Brandt', what: 'sent the data terms to Legal', when: '11:37'},
      {who: 'Ines Carvalho', what: 'asked for this review', when: '08:10'},
    ],
  },
  {
    id: 'RV-2301',
    kind: 'renewal',
    title: 'Early renewal with 40 more seats',
    account: 'Copperline Studio',
    amount: '$96,000',
    requester: 'Priya Shah',
    owner: 'Mina Park',
    note: 'Copperline wants to renew four months early and add seats at the current price.',
    due: hm(16, 32),
    target: 4 * HOUR,
    checks: [
      done('Usage supports the seat count'),
      todo('Margin stays above 70%'),
      todo('Payment terms are net 30'),
    ],
    activity: [{who: 'Priya Shah', what: 'asked for this review', when: '12:32'}],
  },
  {
    id: 'RV-2302',
    kind: 'security',
    title: 'New subprocessor for support chat',
    account: 'Customer Support',
    requester: 'Owen Marsh',
    owner: 'Mina Park',
    note: 'Chat transcripts would be stored with a new vendor in Frankfurt for 30 days.',
    due: hm(17, 5),
    target: 8 * HOUR,
    checks: [done('Vendor has SOC 2'), done('Retention is 30 days'), todo('Customers have notice')],
    activity: [{who: 'Owen Marsh', what: 'asked for this review', when: '09:05'}],
  },
  {
    id: 'RV-2305',
    kind: 'launch',
    title: 'Usage alerts for all workspaces',
    account: 'Core Product',
    requester: 'Hana Ito',
    owner: ME,
    note: 'Turns on spend alerts at 80% and 100% for every paid workspace. Tested with 200 accounts for two weeks.',
    due: hm(17, 40),
    target: 6 * HOUR,
    checks: [
      done('Beta feedback is reviewed'),
      done('Rollback is tested'),
      done('Help article is live'),
    ],
    activity: [{who: 'Hana Ito', what: 'asked for this review', when: '11:40'}],
  },
  {
    id: 'RV-2306',
    kind: 'credit',
    title: 'Goodwill credit after migration',
    account: 'Alder Bank',
    amount: '$7,500',
    requester: 'Caleb Ruiz',
    owner: null,
    note: 'Alder’s migration ran nine days late. The account team wants to offer one month of the add-on.',
    due: hm(18, 25),
    target: 6 * HOUR,
    checks: [
      done('Delay is documented'),
      todo('Account team agrees'),
      todo('Finance has a cost center'),
    ],
    activity: [{who: 'Caleb Ruiz', what: 'asked for this review', when: '12:25'}],
  },
  {
    id: 'RV-2308',
    kind: 'renewal',
    title: 'Move from monthly to annual',
    account: 'Fieldnote',
    amount: '$28,800',
    requester: 'Priya Shah',
    owner: 'Jon Bell',
    note: 'Fieldnote will pay upfront for two months free. Standard offer, slightly over the usual size.',
    due: hm(19, 10),
    target: 8 * HOUR,
    checks: [
      done('Usage supports the seat count'),
      done('Margin stays above 70%'),
      done('Payment terms are net 30'),
    ],
    activity: [{who: 'Priya Shah', what: 'asked for this review', when: '11:10'}],
  },
  {
    id: 'RV-2310',
    kind: 'vendor',
    title: 'Second pager provider',
    account: 'Site Reliability',
    amount: '$11,200',
    requester: 'Owen Marsh',
    owner: null,
    note: 'A backup paging provider so one outage cannot silence on-call. Three-month trial with an exit clause.',
    due: hm(20, 0),
    target: 8 * HOUR,
    blockedBy: 'Waiting for a quote from the vendor.',
    checks: [
      todo('Budget is approved'),
      done('Data terms are signed'),
      done('Exit clause is included'),
    ],
    activity: [{who: 'Owen Marsh', what: 'asked for this review', when: '12:00'}],
  },
];

const clearedFixture = (
  id: string,
  kind: Kind,
  title: string,
  account: string,
  by: string,
  at: number,
  decision: Decision,
  isLate = false,
): Cleared => ({
  decision,
  by,
  at,
  isLate,
  review: {
    id,
    kind,
    title,
    account,
    requester: 'Priya Shah',
    owner: by,
    note: 'Cleared earlier today.',
    due: at + (isLate ? -900 : 2400),
    target: 4 * HOUR,
    checks: [done('All checks passed')],
    activity: [],
  },
});

const INITIAL_CLEARED: Cleared[] = [
  clearedFixture(
    'RV-2290',
    'credit',
    'Late delivery credit',
    'Orchard Supply',
    'Leila Nasser',
    hm(14, 19),
    'approved',
  ),
  clearedFixture(
    'RV-2287',
    'launch',
    'Invoice redesign',
    'Billing',
    'Jon Bell',
    hm(13, 52),
    'approved',
  ),
  clearedFixture(
    'RV-2283',
    'renewal',
    'Renewal with custom terms',
    'Tidewater',
    ME,
    hm(13, 20),
    'returned',
  ),
  clearedFixture(
    'RV-2285',
    'security',
    'API key rotation waiver',
    'Data Platform',
    'Mina Park',
    hm(12, 44),
    'approved',
    true,
  ),
  clearedFixture(
    'RV-2280',
    'vendor',
    'Office access badges',
    'Workplace',
    'Theo Brandt',
    hm(11, 31),
    'approved',
  ),
  clearedFixture(
    'RV-2279',
    'credit',
    'Trial extension',
    'Glasshouse',
    'Leila Nasser',
    hm(10, 58),
    'approved',
  ),
  clearedFixture(
    'RV-2274',
    'renewal',
    'Two-year renewal',
    'Kestrel Air',
    ME,
    hm(10, 15),
    'approved',
  ),
  clearedFixture(
    'RV-2272',
    'launch',
    'Mobile sign-in',
    'Core Product',
    'Jon Bell',
    hm(9, 36),
    'returned',
  ),
];

// ============= TIME =============

const pad = (value: number) => String(value).padStart(2, '0');

function clock(seconds: number): string {
  return \`\${pad(Math.floor(seconds / HOUR) % 24)}:\${pad(Math.floor((seconds % HOUR) / 60))}\`;
}

/** Minutes and seconds inside the hour, hours and minutes beyond it. */
function countdown(remaining: number): string {
  const abs = Math.abs(remaining);
  const text =
    abs < HOUR
      ? \`\${Math.floor(abs / 60)}:\${pad(abs % 60)}\`
      : \`\${Math.floor(abs / HOUR)}h \${pad(Math.floor((abs % HOUR) / 60))}m\`;
  return remaining < 0 ? \`−\${text}\` : text;
}

function bucketOf(review: Review, now: number): Bucket {
  if (review.due < now) return 'overdue';
  if (review.blockedBy != null) return 'blocked';
  return review.due - now <= HOUR ? 'soon' : 'track';
}

const BUCKETS: {id: Bucket; label: string}[] = [
  {id: 'overdue', label: 'Overdue'},
  {id: 'soon', label: 'Within the hour'},
  {id: 'track', label: 'Later today'},
  {id: 'blocked', label: 'Blocked'},
];

// ============= STYLES =============

const PALETTE = {
  '--op-brand': 'light-dark(#0B6B5C, #5FD0BB)',
  '--op-brand-ink': 'light-dark(#FFFFFF, #06231E)',
  '--op-overdue': 'light-dark(#CF1A36, #FF6B7D)',
  '--op-overdue-ink': 'light-dark(#FFFFFF, #2B0509)',
  '--op-overdue-zone': 'light-dark(rgba(207, 26, 54, 0.07), rgba(255, 107, 125, 0.12))',
  '--op-soon': 'light-dark(#F0A81C, #F2B84B)',
  '--op-soon-ink': 'light-dark(#2B1B00, #2B1B00)',
  '--op-soon-text': 'light-dark(#8A5300, #F2B84B)',
  '--op-track': 'light-dark(#BEDCD5, #2B5149)',
  '--op-track-ink': 'light-dark(#0A4A40, #C4EFE6)',
  '--op-quiet': 'light-dark(rgba(5, 54, 89, 0.08), rgba(242, 244, 246, 0.11))',
} as CSSProperties;

const COMPACT = '@media (max-width: 720px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  num: {fontVariantNumeric: 'tabular-nums'},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  titleBlock: {display: 'flex', flexDirection: 'column', minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px'},
  caption: {
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  // ---- column ----
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1240,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  lead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-6)',
    rowGap: 'var(--spacing-3)',
  },
  leadText: {
    fontSize: {default: 22, [COMPACT]: 20},
    lineHeight: '28px',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    textWrap: 'balance',
    maxWidth: 720,
  },
  leadStats: {
    display: 'flex',
    gap: 'var(--spacing-5)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- panels ----
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },

  // ---- deadline filters ----
  buckets: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [COMPACT]: 'repeat(2, minmax(0, 1fr))',
    },
    gap: 1,
    backgroundColor: 'var(--color-border)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  bucket: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minWidth: 0,
    height: 48,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-4)',
    borderWidth: 0,
    backgroundColor: 'var(--color-background-card)',
    backgroundImage: {
      default: 'none',
      ':hover': 'linear-gradient(var(--color-overlay-hover), var(--color-overlay-hover))',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  bucketOn: {
    color: 'var(--color-text-primary)',
    boxShadow: 'inset 0 -2px 0 var(--op-brand)',
  },
  bucketCount: {
    fontSize: 18,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  key: {width: 10, height: 10, borderRadius: 5, flexShrink: 0},
  keyBlocked: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-text-secondary)',
  },

  // ---- runway ----
  runway: {
    display: 'grid',
    gridTemplateColumns: {default: '84px minmax(0, 1fr)', [COMPACT]: '64px minmax(0, 1fr)'},
    paddingBlockStart: 'var(--spacing-3)',
    paddingBlockEnd: 'var(--spacing-2)',
    paddingInlineStart: 'var(--spacing-4)',
  },
  laneNames: {display: 'flex', flexDirection: 'column', paddingBlockStart: 24},
  laneName: {
    display: 'flex',
    alignItems: 'center',
    height: 32,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  track: {position: 'relative', overflow: 'hidden', height: 24 + 32 * 5 + 4},
  lane: {
    position: 'absolute',
    insetInline: 0,
    height: 1,
    backgroundColor: 'var(--color-border)',
  },
  zone: {
    position: 'absolute',
    insetBlockStart: 24,
    insetBlockEnd: 0,
    insetInlineStart: 0,
    backgroundColor: 'var(--op-overdue-zone)',
  },
  tick: {
    position: 'absolute',
    insetBlockStart: 0,
    fontSize: 11,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    transform: 'translateX(-50%)',
  },
  gridLine: {
    position: 'absolute',
    insetBlockStart: 24,
    insetBlockEnd: 0,
    width: 1,
    backgroundColor: 'var(--color-border)',
  },
  handoffLine: {
    position: 'absolute',
    insetBlockStart: 20,
    insetBlockEnd: 0,
    borderInlineStartWidth: 1.5,
    borderInlineStartStyle: 'dashed',
    borderInlineStartColor: 'var(--color-text-secondary)',
  },
  nowLine: {
    position: 'absolute',
    insetBlockStart: 16,
    insetBlockEnd: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--color-text-primary)',
  },
  nowLabel: {
    position: 'absolute',
    insetBlockStart: 0,
    height: 18,
    paddingInline: 6,
    borderRadius: 5,
    transform: 'translateX(-50%)',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--color-background-card)',
    fontSize: 11,
    lineHeight: '18px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  pin: {
    position: 'absolute',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: {default: 22, [COMPACT]: 16},
    minWidth: {default: 32, [COMPACT]: 16},
    paddingBlock: 0,
    paddingInline: {default: 7, [COMPACT]: 0},
    borderWidth: 0,
    borderRadius: 11,
    transform: {default: 'translate(-50%, -50%)', ':hover': 'translate(-50%, -50%) scale(1.1)'},
    fontFamily: 'inherit',
    fontSize: {default: 11, [COMPACT]: 0},
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
    // Enlarge the touch target without changing the drawn size.
    '::after': {content: '""', position: 'absolute', insetBlock: -6, insetInline: -4},
  },
  pinDim: {opacity: 0.22},
  pinOn: {
    boxShadow: '0 0 0 2px var(--color-background-card), 0 0 0 4px var(--color-text-primary)',
    zIndex: 2,
  },
  overdue: {backgroundColor: 'var(--op-overdue)', color: 'var(--op-overdue-ink)'},
  soon: {backgroundColor: 'var(--op-soon)', color: 'var(--op-soon-ink)'},
  track_: {backgroundColor: 'var(--op-track)', color: 'var(--op-track-ink)'},
  blocked: {
    backgroundColor: 'var(--color-background-card)',
    color: 'var(--color-text-secondary)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--op-quiet) 0 3px, transparent 3px 7px)',
  },

  // ---- queue ----
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
  },
  toolbarTitle: {fontSize: 14, lineHeight: '20px', marginInlineEnd: 'auto'},
  search: {width: {default: 208, [COMPACT]: '100%'}, order: {default: 0, [COMPACT]: 1}},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '24px minmax(0, 1fr) 88px 72px 28px 100px',
      [COMPACT]: '24px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    height: {default: 52, [COMPACT]: 60},
    paddingBlock: 0,
    paddingInline: 'var(--spacing-4)',
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: 'var(--color-overlay-pressed)',
    boxShadow: 'inset 2px 0 0 var(--op-brand)',
  },
  rowText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  rowTitle: {fontSize: 14, fontWeight: 500, color: 'var(--color-text-primary)'},
  rowMeta: {fontSize: 12, lineHeight: '16px'},
  wideOnly: {display: {default: null, [COMPACT]: 'none'}},
  amount: {textAlign: 'end', color: 'var(--color-text-primary)'},
  timer: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 'var(--spacing-2)',
    color: 'var(--color-text-primary)',
    whiteSpace: 'nowrap',
  },
  timerOverdue: {color: 'var(--op-overdue)', fontWeight: 600},
  timerSoon: {color: 'var(--op-soon-text)', fontWeight: 600},
  pips: {display: {default: 'inline-flex', [COMPACT]: 'none'}, gap: 3},
  pip: {width: 14, height: 5, borderRadius: 2.5, backgroundColor: 'var(--op-quiet)'},
  pipDone: {backgroundColor: 'var(--op-brand)'},
  unowned: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
  },
  queueFoot: {
    display: {default: 'flex', [COMPACT]: 'none'},
    alignItems: 'center',
    gap: 'var(--spacing-4)',
    height: 40,
    paddingInline: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  hint: {display: 'inline-flex', alignItems: 'center', gap: 6},
  emptyWrap: {padding: 'var(--spacing-8)'},
  outcome: {
    display: {default: 'inline-flex', [COMPACT]: 'none'},
    alignItems: 'center',
    gap: 6,
    whiteSpace: 'nowrap',
  },
  clearedRow: {
    gridTemplateColumns: {
      default: '24px minmax(0, 1fr) 28px 96px 64px 76px',
      [COMPACT]: '24px minmax(0, 1fr) auto',
    },
    cursor: 'default',
    backgroundColor: 'transparent',
  },

  // ---- decision panel ----
  decision: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  decisionBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: 'var(--spacing-5)',
  },
  decisionTop: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 28},
  decisionId: {fontSize: 13, color: 'var(--color-text-secondary)', marginInlineEnd: 'auto'},
  decisionTitle: {fontSize: 18, lineHeight: '24px', letterSpacing: '-0.005em'},
  decisionMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    marginBlockStart: 2,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  sla: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'end',
    rowGap: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-muted)',
  },
  slaOverdue: {backgroundColor: 'var(--op-overdue-zone)'},
  slaTime: {
    fontSize: 30,
    lineHeight: '34px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  slaBar: {
    gridColumn: '1 / -1',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--op-quiet)',
  },
  slaFill: {
    height: '100%',
    borderRadius: 3,
    transformOrigin: 'left center',
    backgroundColor: 'var(--op-brand)',
  },
  slaLegend: {
    gridColumn: '1 / -1',
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: -6,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  note: {fontSize: 14, lineHeight: '21px', color: 'var(--color-text-primary)', textWrap: 'pretty'},
  section: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  sectionHead: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  sectionTitle: {fontSize: 13, lineHeight: '20px', fontWeight: 600},
  checks: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-1)'},
  check: {display: 'flex', alignItems: 'center', minHeight: 28},
  activity: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-1)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  actions: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-5)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  actionNote: {
    gridColumn: '1 / -1',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  form: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)'},
  formPair: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr 1fr', [COMPACT]: 'minmax(0, 1fr)'},
    gap: 'var(--spacing-4)',
  },
  formActions: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
});

const BUCKET_STYLE = {
  overdue: s.overdue,
  soon: s.soon,
  track: s.track_,
  blocked: s.blocked,
};

// ============= GLYPHS =============

function DeskMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--op-brand)" />
      <g fill="none" stroke="var(--op-brand-ink)" strokeWidth="2" strokeLinecap="round">
        <path d="M7 9.5h9M7 14h5M7 18.5h3.5" opacity="0.65" />
        <circle cx="18" cy="17" r="4.5" />
        <path d="M18 14.8V17l1.5 1.2" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

const KIND_PATHS: Record<Kind, ReactNode> = {
  renewal: <path d="M16.5 9.5A5.2 5.2 0 0 0 7 10m.5 4.5A5.2 5.2 0 0 0 17 14M17 7v3h-3M7 17v-3h3" />,
  security: <path d="M12 6.5l4.8 1.7v3.6c0 2.9-2 4.9-4.8 5.9-2.8-1-4.8-3-4.8-5.9V8.2L12 6.5z" />,
  credit: <path d="M6.5 9h11v6.5h-11zM9 6.5h6M12 11v2.5" />,
  launch: <path d="M8 17V7.5M8 7.5h8l-2 2.75L16 13H8" />,
  vendor: <path d="M7 10.5h10V17H7zM9.5 10.5V7h5v3.5" />,
};

function KindGlyph({kind}: {kind: Kind}) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" role="img" aria-label={KINDS[kind]}>
      <rect width="24" height="24" rx="7" fill="var(--op-quiet)" />
      <g
        fill="none"
        stroke="var(--color-text-secondary)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round">
        {KIND_PATHS[kind]}
      </g>
    </svg>
  );
}

const TIMER_COLOR: Record<Bucket, string> = {
  overdue: 'var(--op-overdue)',
  soon: 'var(--op-soon)',
  track: 'var(--op-brand)',
  blocked: 'var(--color-text-secondary)',
};

/** The arc is the share of allowed time still left; an overdue ring is full. */
function DeadlineRing({share, bucket}: {share: number; bucket: Bucket}) {
  const length = 2 * Math.PI * 6;
  const arc = bucket === 'overdue' ? 1 : Math.max(0.04, Math.min(1, share));
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0}}>
      <circle cx="8" cy="8" r="6" fill="none" stroke="var(--op-quiet)" strokeWidth="2.5" />
      <circle
        cx="8"
        cy="8"
        r="6"
        fill={bucket === 'overdue' ? 'var(--op-overdue)' : 'none'}
        stroke={TIMER_COLOR[bucket]}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={\`\${length * arc} \${length}\`}
        transform="rotate(-90 8 8)"
      />
    </svg>
  );
}

function initials(name: string | null): string {
  if (name == null) return '?';
  return name
    .split(' ')
    .map(part => part[0])
    .join('');
}

// ============= RUNWAY =============

interface RunwayProps {
  reviews: Review[];
  matching: Set<string>;
  now: number;
  pickedId: string | null;
  isCompact: boolean;
  onPick: (id: string) => void;
}

function Runway({reviews, matching, now, pickedId, isCompact, onPick}: RunwayProps) {
  const from = hm(13, 30);
  const to = isCompact ? hm(19, 30) : hm(20, 40);
  const x = (time: number) => \`\${((time - from) / (to - from)) * 100}%\`;
  const hours = [];
  for (let hour = 14; hour * HOUR < to; hour += isCompact ? 2 : 1) hours.push(hour * HOUR);
  const laneY = (index: number) => 24 + 32 * index + 16;

  return (
    <div {...stylex.props(s.runway)}>
      <div aria-hidden="true" {...stylex.props(s.laneNames)}>
        {KIND_ORDER.map(kind => (
          <span key={kind} {...stylex.props(s.laneName)}>
            {KINDS[kind]}
          </span>
        ))}
      </div>
      <div role="group" aria-label="Open reviews by due time" {...stylex.props(s.track)}>
        <span {...stylex.props(s.zone)} style={{width: x(now)}} />
        {hours.map(time => (
          <span key={time}>
            {Math.abs(time - now) > (isCompact ? 2700 : 1500) && time !== HANDOFF && (
              <span {...stylex.props(s.tick)} style={{insetInlineStart: x(time)}}>
                {clock(time)}
              </span>
            )}
            {time !== HANDOFF && (
              <span {...stylex.props(s.gridLine)} style={{insetInlineStart: x(time)}} />
            )}
          </span>
        ))}
        {KIND_ORDER.map((kind, index) => (
          <span key={kind} {...stylex.props(s.lane)} style={{insetBlockStart: laneY(index)}} />
        ))}
        <span {...stylex.props(s.handoffLine)} style={{insetInlineStart: x(HANDOFF)}} />
        <span {...stylex.props(s.tick, s.strong)} style={{insetInlineStart: x(HANDOFF)}}>
          {isCompact ? '18:00' : '18:00 handoff'}
        </span>
        <span {...stylex.props(s.nowLine)} style={{insetInlineStart: x(now)}} />
        <span {...stylex.props(s.nowLabel)} style={{insetInlineStart: x(now)}}>
          {clock(now)}
        </span>
        {reviews
          .filter(review => review.due < to)
          .map(review => {
            const bucket = bucketOf(review, now);
            return (
              <button
                key={review.id}
                type="button"
                title={\`\${review.title}, due \${clock(review.due)}\`}
                aria-label={\`\${review.title}, \${KINDS[review.kind]}, due \${clock(review.due)}, \${
                  review.owner ?? 'no owner'
                }\`}
                aria-pressed={review.id === pickedId}
                onClick={() => onPick(review.id)}
                {...stylex.props(
                  s.pin,
                  BUCKET_STYLE[bucket],
                  !matching.has(review.id) && s.pinDim,
                  review.id === pickedId && s.pinOn,
                )}
                style={{
                  insetInlineStart: x(Math.max(review.due, from + 600)),
                  insetBlockStart: laneY(KIND_ORDER.indexOf(review.kind)),
                }}>
                {isCompact ? null : initials(review.owner)}
              </button>
            );
          })}
      </div>
    </div>
  );
}

// ============= QUEUE ROWS =============

function Timer({review, now}: {review: Review; now: number}) {
  const bucket = bucketOf(review, now);
  const remaining = review.due - now;
  return (
    <span
      {...stylex.props(
        s.timer,
        bucket === 'overdue' && s.timerOverdue,
        bucket === 'soon' && s.timerSoon,
      )}>
      {countdown(remaining)}
      <DeadlineRing share={remaining / review.target} bucket={bucket} />
    </span>
  );
}

function QueueRow({
  review,
  now,
  isPicked,
  onPick,
}: {
  review: Review;
  now: number;
  isPicked: boolean;
  onPick: (id: string) => void;
}) {
  const doneCount = review.checks.filter(check => check.isDone).length;
  return (
    <button
      type="button"
      data-review={review.id}
      aria-current={isPicked}
      onClick={() => onPick(review.id)}
      {...stylex.props(s.row, isPicked && s.rowOn)}>
      <KindGlyph kind={review.kind} />
      <span {...stylex.props(s.rowText)}>
        <span {...stylex.props(s.rowTitle, s.ellipsis)}>{review.title}</span>
        <span {...stylex.props(s.rowMeta, s.ellipsis)}>
          {review.blockedBy == null ? review.account : \`\${review.account}, blocked\`}
        </span>
      </span>
      <span {...stylex.props(s.amount, s.wideOnly)}>{review.amount}</span>
      <span
        role="img"
        aria-label={\`\${doneCount} of \${review.checks.length} checks done\`}
        {...stylex.props(s.pips)}>
        {review.checks.map((_, index) => (
          <span key={index} {...stylex.props(s.pip, index < doneCount && s.pipDone)} />
        ))}
      </span>
      <span {...stylex.props(s.wideOnly)}>
        {review.owner == null ? (
          <span
            role="img"
            aria-label="No owner"
            title="No owner"
            style={{display: 'block'}}
            {...stylex.props(s.unowned)}
          />
        ) : (
          <Avatar name={review.owner} size={24} />
        )}
      </span>
      <Timer review={review} now={now} />
    </button>
  );
}

// ============= DECISION PANEL =============

interface DecisionPanelProps {
  review: Review;
  now: number;
  onUpdate: (id: string, change: Partial<Review>) => void;
  onExtend: (id: string) => void;
  onDecide: (id: string, decision: Decision) => void;
  onClose?: () => void;
}

function DecisionPanel({review, now, onUpdate, onExtend, onDecide, onClose}: DecisionPanelProps) {
  const bucket = bucketOf(review, now);
  const remaining = review.due - now;
  const used = Math.min(1, Math.max(0, 1 - remaining / review.target));
  const left = review.checks.filter(check => !check.isDone).length;
  const isReady = left === 0 && review.blockedBy == null;

  return (
    <div {...stylex.props(s.decision)}>
      <div {...stylex.props(s.decisionBody)}>
        <div>
          <div {...stylex.props(s.decisionTop)}>
            <KindGlyph kind={review.kind} />
            <span {...stylex.props(s.decisionId, s.num)}>
              {KINDS[review.kind]} {review.id}
            </span>
            {onClose != null && (
              <IconButton
                label="Close"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={onClose}
              />
            )}
          </div>
          <Heading level={2} xstyle={s.decisionTitle} style={{marginBlockStart: 12}}>
            {review.title}
          </Heading>
          <div {...stylex.props(s.decisionMeta)}>
            <span {...stylex.props(s.ellipsis)}>{review.account}</span>
            <span {...stylex.props(s.strong)}>{review.amount}</span>
          </div>
        </div>

        <div {...stylex.props(s.sla, bucket === 'overdue' && s.slaOverdue)}>
          <span
            {...stylex.props(
              s.slaTime,
              bucket === 'overdue' && s.timerOverdue,
              bucket === 'soon' && s.timerSoon,
            )}>
            {countdown(remaining)}
          </span>
          <Button
            label="Add 1 hour"
            size="sm"
            icon={<Icon icon={ClockPlusIcon} size="sm" />}
            onClick={() => onExtend(review.id)}
          />
          <div {...stylex.props(s.slaBar)}>
            <div
              {...stylex.props(s.slaFill)}
              style={{transform: \`scaleX(\${used})\`, backgroundColor: TIMER_COLOR[bucket]}}
            />
          </div>
          <div {...stylex.props(s.slaLegend)}>
            <span>
              {bucket === 'overdue' ? 'Was due' : 'Due'} {clock(review.due)}
            </span>
            <span>{Math.round(review.target / HOUR)}h target</span>
          </div>
        </div>

        {review.blockedBy != null && (
          <Banner
            status="warning"
            title="Blocked"
            description={review.blockedBy}
            endContent={
              <Button
                label="Unblock"
                size="sm"
                onClick={() => onUpdate(review.id, {blockedBy: undefined})}
              />
            }
          />
        )}

        <p {...stylex.props(s.note)} style={{margin: 0}}>
          {review.note}
        </p>

        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={3} xstyle={s.sectionTitle}>
              Checks
            </Heading>
            <span>
              {review.checks.length - left} of {review.checks.length}
            </span>
          </div>
          <div {...stylex.props(s.checks)}>
            {review.checks.map((check, index) => (
              <div key={check.label} {...stylex.props(s.check)}>
                <CheckboxInput
                  size="sm"
                  label={check.label}
                  value={check.isDone}
                  onChange={isDone =>
                    onUpdate(review.id, {
                      checks: review.checks.map((item, at) =>
                        at === index ? {...item, isDone} : item,
                      ),
                    })
                  }
                />
              </div>
            ))}
          </div>
        </section>

        <Selector
          label="Owner"
          width="100%"
          placeholder="Pick an owner"
          options={PEOPLE.map(name => ({value: name, label: name === ME ? \`\${name} (you)\` : name}))}
          value={review.owner ?? undefined}
          onChange={owner => onUpdate(review.id, {owner})}
        />

        <section {...stylex.props(s.section)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Activity
          </Heading>
          <div {...stylex.props(s.activity)}>
            {review.activity.map(entry => (
              <ActivityLine key={\`\${entry.when}-\${entry.what}\`} {...entry} />
            ))}
          </div>
        </section>
      </div>

      <div {...stylex.props(s.actions)}>
        {!isReady && (
          <span {...stylex.props(s.actionNote)}>
            {review.blockedBy != null
              ? 'Unblock this review before you approve it.'
              : \`Finish \${left === 1 ? 'the last check' : \`\${left} checks\`} to approve.\`}
          </span>
        )}
        <Button
          label="Send back"
          icon={<Icon icon={CornerUpLeftIcon} size="sm" />}
          onClick={() => onDecide(review.id, 'returned')}
        />
        <Button
          label="Approve"
          variant="primary"
          isDisabled={!isReady}
          icon={<Icon icon={CheckIcon} size="sm" />}
          onClick={() => onDecide(review.id, 'approved')}
        />
      </div>
    </div>
  );
}

function ActivityLine({who, what, when}: {who: string; what: string; when: string}) {
  return (
    <>
      <span>
        <span {...stylex.props(s.strong)}>{who}</span> {what}
      </span>
      <span>{when}</span>
    </>
  );
}

// ============= NEW REVIEW =============

const TARGETS = [
  {value: '1', label: '1 hour'},
  {value: '2', label: '2 hours'},
  {value: '4', label: '4 hours'},
];

function NewReviewDialog({
  isOpen,
  onOpenChange,
  onCreate,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCreate: (draft: {title: string; account: string; kind: Kind; hours: number}) => void;
}) {
  const [title, setTitle] = useState('');
  const [account, setAccount] = useState('');
  const [kind, setKind] = useState<Kind>('renewal');
  const [hours, setHours] = useState('2');
  const [hasTried, setHasTried] = useState(false);
  const missing = (value: string, message: string) =>
    hasTried && value.trim() === '' ? {type: 'error' as const, message} : undefined;

  const submit = () => {
    setHasTried(true);
    if (title.trim() === '' || account.trim() === '') return;
    onCreate({title: title.trim(), account: account.trim(), kind, hours: Number(hours)});
    setTitle('');
    setAccount('');
    setHasTried(false);
    onOpenChange(false);
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={480}>
      <Layout
        header={<DialogHeader title="New review" onOpenChange={onOpenChange} hasDivider />}
        content={
          <LayoutContent>
            <form
              {...stylex.props(s.form)}
              onSubmit={event => {
                event.preventDefault();
                submit();
              }}>
              <TextInput
                label="What needs a decision?"
                placeholder="Discount above the limit"
                width="100%"
                value={title}
                onChange={setTitle}
                status={missing(title, 'Describe the decision.')}
              />
              <TextInput
                label="Account or team"
                placeholder="Meridian Health"
                width="100%"
                value={account}
                onChange={setAccount}
                status={missing(account, 'Add an account or team.')}
              />
              <div {...stylex.props(s.formPair)}>
                <Selector
                  label="Kind"
                  width="100%"
                  options={KIND_ORDER.map(value => ({value, label: KINDS[value]}))}
                  value={kind}
                  onChange={value => setKind(value as Kind)}
                />
                <Selector
                  label="Decide within"
                  width="100%"
                  options={TARGETS}
                  value={hours}
                  onChange={setHours}
                />
              </div>
              <div {...stylex.props(s.formActions)}>
                <Button label="Cancel" variant="ghost" onClick={() => onOpenChange(false)} />
                <Button label="Add to queue" variant="primary" type="submit" />
              </div>
            </form>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}

// ============= PAGE =============

type Scope = 'all' | 'mine' | 'unowned' | 'cleared';

function plural(count: number, one: string, many: string): string {
  return \`\${count} \${count === 1 ? one : many}\`;
}

function headline(overdue: number, soon: number): string {
  const late = \`\${plural(overdue, 'review is', 'reviews are')} overdue\`;
  if (overdue > 0 && soon > 0)
    return \`\${late} and \${soon} more \${soon === 1 ? 'is' : 'are'} due within the hour\`;
  if (overdue > 0) return late;
  if (soon > 0) return \`\${plural(soon, 'review is', 'reviews are')} due within the hour\`;
  return 'Nothing is due within the hour';
}

function ReviewDesk() {
  const isDocked = useMediaQuery('(min-width: 1120px)', true);
  const isCompact = useMediaQuery('(max-width: 720px)');
  const toast = useToast();

  const [reviews, setReviews] = useState(INITIAL);
  const [cleared, setCleared] = useState(INITIAL_CLEARED);
  const [now, setNow] = useState(START);
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [scope, setScope] = useState<Scope>('all');
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState<string | null>('RV-2296');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [nextNumber, setNextNumber] = useState(2311);

  useEffect(() => {
    const timer = setInterval(() => setNow(value => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const inScope = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    return reviews
      .filter(review => {
        if (scope === 'mine' && review.owner !== ME) return false;
        if (scope === 'unowned' && review.owner != null) return false;
        const haystack =
          \`\${review.title} \${review.account} \${review.id} \${KINDS[review.kind]} \${review.owner ?? ''}\`.toLowerCase();
        return words.every(word => haystack.includes(word));
      })
      .sort((a, b) => a.due - b.due);
  }, [reviews, scope, query]);

  const counts: Record<Bucket, number> = {overdue: 0, soon: 0, track: 0, blocked: 0};
  for (const review of inScope) counts[bucketOf(review, now)]++;
  const visible = bucket == null ? inScope : inScope.filter(r => bucketOf(r, now) === bucket);
  const matching = new Set((scope === 'cleared' ? reviews : visible).map(review => review.id));
  const picked = reviews.find(review => review.id === pickedId) ?? null;

  const clearedWords = query.trim().toLowerCase().split(/\\s+/).filter(Boolean);
  const visibleCleared = cleared.filter(({review, by}) =>
    clearedWords.every(word =>
      \`\${review.title} \${review.account} \${review.id} \${KINDS[review.kind]} \${by}\`
        .toLowerCase()
        .includes(word),
    ),
  );

  const lateCount = reviews.filter(review => review.due < now).length;
  const soonCount = reviews.filter(review => bucketOf(review, now) === 'soon').length;
  const afterHandoff = reviews.filter(review => review.due > HANDOFF).length;
  const onTime = cleared.filter(item => !item.isLate).length;

  const pick = useCallback((id: string) => {
    setPickedId(id);
    setIsDrawerOpen(true);
  }, []);

  const update = (id: string, change: Partial<Review>) =>
    setReviews(current => current.map(r => (r.id === id ? {...r, ...change} : r)));

  const reopen = (id: string) => {
    const item = cleared.find(entry => entry.review.id === id);
    if (item == null) return;
    setCleared(current => current.filter(entry => entry.review.id !== id));
    setReviews(current => [
      ...current,
      item.review.due < now ? {...item.review, due: now + 2 * HOUR} : item.review,
    ]);
    setScope('all');
    setBucket(null);
    setPickedId(id);
  };

  const decide = (id: string, decision: Decision) => {
    const review = reviews.find(r => r.id === id);
    if (review == null) return;
    const order = visible.map(r => r.id);
    const at = order.indexOf(id);
    const next = order[at + 1] ?? order[at - 1] ?? reviews.find(r => r.id !== id)?.id ?? null;
    setReviews(current => current.filter(r => r.id !== id));
    setCleared(current => [
      {review, decision, by: ME, at: now, isLate: review.due < now},
      ...current,
    ]);
    setPickedId(next);
    setIsDrawerOpen(false);
    const dismiss = toast({
      body: \`\${review.title} \${decision === 'approved' ? 'approved' : 'sent back'}\`,
      isAutoHide: true,
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setCleared(current => current.filter(entry => entry.review.id !== id));
            setReviews(current =>
              current.some(r => r.id === id) ? current : [...current, review],
            );
            setPickedId(id);
            dismiss();
          }}
        />
      ),
    });
  };

  const extend = (id: string) => {
    const review = reviews.find(r => r.id === id);
    if (review == null) return;
    update(id, {
      due: Math.max(review.due, now) + HOUR,
      target: review.target + HOUR,
      activity: [{who: ME, what: 'added 1 hour', when: clock(now)}, ...review.activity],
    });
  };

  const create = (draft: {title: string; account: string; kind: Kind; hours: number}) => {
    const id = \`RV-\${nextNumber}\`;
    setNextNumber(value => value + 1);
    setReviews(current => [
      ...current,
      {
        id,
        kind: draft.kind,
        title: draft.title,
        account: draft.account,
        requester: ME,
        owner: ME,
        note: 'No notes yet.',
        due: now + draft.hours * HOUR,
        target: draft.hours * HOUR,
        checks: [todo('Request has enough detail'), todo('Approver is identified')],
        activity: [{who: ME, what: 'asked for this review', when: clock(now)}],
      },
    ]);
    setScope('all');
    setBucket(null);
    setQuery('');
    setPickedId(id);
  };

  const reset = () => {
    setBucket(null);
    setQuery('');
    setScope('all');
  };

  // J and K walk the queue, matching the hint in its footer.
  const visibleIds = visible.map(review => review.id).join(' ');
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, [contenteditable], dialog') != null) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const step = event.key === 'j' ? 1 : event.key === 'k' ? -1 : 0;
      if (step === 0) return;
      const ids = visibleIds.split(' ').filter(Boolean);
      if (ids.length === 0) return;
      const at = pickedId == null ? -1 : ids.indexOf(pickedId);
      const next = ids[Math.max(0, Math.min(ids.length - 1, at + step))];
      setPickedId(next);
      document.querySelector(\`[data-review="\${next}"]\`)?.scrollIntoView({block: 'nearest'});
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visibleIds, pickedId]);

  const panel = (onClose?: () => void) =>
    picked == null ? (
      <div {...stylex.props(s.emptyWrap)}>
        <EmptyState
          isCompact
          icon={<Icon icon={InboxIcon} size="lg" />}
          title="No review selected"
          description="Pick one from the queue to decide on it."
        />
      </div>
    ) : (
      <DecisionPanel
        review={picked}
        now={now}
        onUpdate={update}
        onExtend={extend}
        onDecide={decide}
        onClose={onClose}
      />
    );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <DeskMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} xstyle={s.title}>
                  Review desk
                </Heading>
                <span {...stylex.props(s.caption)}>
                  {isCompact ? 'Wed, Jul 1' : 'Wed, Jul 1. Day shift ends at 18:00.'}
                </span>
              </div>
              <Button
                label="New review"
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setIsCreating(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.lead)}>
                <Heading level={2} xstyle={s.leadText}>
                  {headline(lateCount, soonCount)}
                </Heading>
                <div {...stylex.props(s.leadStats)}>
                  <span>
                    <span {...stylex.props(s.strong)}>{cleared.length}</span> cleared today
                  </span>
                  <span>
                    <span {...stylex.props(s.strong)}>
                      {Math.round((onTime / Math.max(1, cleared.length)) * 100)}%
                    </span>{' '}
                    on time
                  </span>
                </div>
              </div>

              <section aria-label="Deadlines" {...stylex.props(s.panel)}>
                <div role="group" aria-label="Filter by deadline" {...stylex.props(s.buckets)}>
                  {BUCKETS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={bucket === item.id}
                      onClick={() => {
                        setBucket(bucket === item.id ? null : item.id);
                        if (scope === 'cleared') setScope('all');
                      }}
                      {...stylex.props(s.bucket, bucket === item.id && s.bucketOn)}>
                      <span
                        {...stylex.props(s.key, item.id === 'blocked' && s.keyBlocked)}
                        style={
                          item.id === 'blocked'
                            ? undefined
                            : {backgroundColor: TIMER_COLOR[item.id]}
                        }
                      />
                      <span {...stylex.props(s.bucketCount)}>{counts[item.id]}</span>
                      <span {...stylex.props(s.ellipsis)}>{item.label}</span>
                    </button>
                  ))}
                </div>
                <Runway
                  reviews={reviews}
                  matching={matching}
                  now={now}
                  pickedId={pickedId}
                  isCompact={isCompact}
                  onPick={pick}
                />
              </section>

              <section aria-label="Review queue" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.toolbar)}>
                  <Heading level={2} xstyle={s.toolbarTitle}>
                    {scope === 'cleared' ? 'Cleared today' : 'Queue'}
                  </Heading>
                  <div {...stylex.props(s.search)}>
                    <TextInput
                      label="Search reviews"
                      isLabelHidden
                      hasClear
                      size="sm"
                      width="100%"
                      startIcon={SearchIcon}
                      placeholder="Search"
                      value={query}
                      onChange={setQuery}
                    />
                  </div>
                  <SegmentedControl
                    label="Queue scope"
                    size="sm"
                    value={scope}
                    onChange={value => {
                      setScope(value as Scope);
                      if (value === 'cleared') setBucket(null);
                    }}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="mine" label="Mine" />
                    <SegmentedControlItem value="unowned" label="No owner" />
                    <SegmentedControlItem value="cleared" label="Cleared" />
                  </SegmentedControl>
                </div>

                {scope === 'cleared' && visibleCleared.length > 0 ? (
                  visibleCleared.map(item => (
                    <div key={item.review.id} {...stylex.props(s.row, s.clearedRow)}>
                      <KindGlyph kind={item.review.kind} />
                      <span {...stylex.props(s.rowText)}>
                        <span {...stylex.props(s.rowTitle, s.ellipsis)}>{item.review.title}</span>
                        <span {...stylex.props(s.rowMeta, s.ellipsis)}>
                          {isCompact
                            ? \`\${item.decision === 'approved' ? 'Approved' : 'Sent back'} \${clock(item.at)}, \${item.review.account}\`
                            : item.review.account}
                        </span>
                      </span>
                      <span {...stylex.props(s.wideOnly)}>
                        <Avatar name={item.by} size={24} />
                      </span>
                      <span {...stylex.props(s.outcome)}>
                        <Icon
                          icon={item.decision === 'approved' ? CircleCheckIcon : CornerUpLeftIcon}
                          size="xsm"
                          color={item.decision === 'approved' ? 'green' : 'secondary'}
                        />
                        {item.decision === 'approved' ? 'Approved' : 'Sent back'}
                      </span>
                      <span
                        {...stylex.props(s.amount, s.wideOnly, item.isLate && s.timerOverdue)}
                        title={item.isLate ? 'After the deadline' : 'On time'}>
                        {clock(item.at)}
                      </span>
                      <Button
                        label="Reopen"
                        size="sm"
                        variant="ghost"
                        onClick={() => reopen(item.review.id)}
                      />
                    </div>
                  ))
                ) : visible.length === 0 || scope === 'cleared' ? (
                  <div {...stylex.props(s.emptyWrap)}>
                    <EmptyState
                      isCompact
                      icon={
                        <Icon
                          icon={reviews.length === 0 ? CircleCheckIcon : SearchIcon}
                          size="lg"
                        />
                      }
                      title={reviews.length === 0 ? 'The queue is clear' : 'No reviews match'}
                      description={
                        reviews.length === 0
                          ? 'New reviews show up here as teams ask for them.'
                          : 'Try another deadline or search.'
                      }
                      actions={
                        reviews.length === 0 ? undefined : (
                          <Button label="Clear filters" size="sm" onClick={reset} />
                        )
                      }
                    />
                  </div>
                ) : (
                  visible.map(review => (
                    <QueueRow
                      key={review.id}
                      review={review}
                      now={now}
                      isPicked={isDocked && review.id === pickedId}
                      onPick={pick}
                    />
                  ))
                )}
                {scope !== 'cleared' && visible.length > 0 && (
                  <div {...stylex.props(s.queueFoot)}>
                    <span {...stylex.props(s.hint)}>
                      <Kbd keys="j" />
                      <Kbd keys="k" />
                      to move
                    </span>
                    <span style={{marginInlineStart: 'auto'}}>
                      {plural(afterHandoff, 'review is', 'reviews are')} due after handoff
                    </span>
                  </div>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={372}
              padding={0}
              isScrollable={false}
              role="complementary"
              label="Decision"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {panel()}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isDrawerOpen && !isDocked}
        onOpenChange={setIsDrawerOpen}
        width={400}
        padding={0}
        experimental={{isFullWidthOnMobile: true}}
        label="Decision">
        {panel(() => setIsDrawerOpen(false))}
      </Drawer>
      <NewReviewDialog isOpen={isCreating} onOpenChange={setIsCreating} onCreate={create} />
    </div>
  );
}

export default function OperationsDashboard() {
  // Toasts sit at the start edge so they never cover the decision buttons.
  return (
    <LayerProvider toast={{position: 'bottomStart'}}>
      <ReviewDesk />
    </LayerProvider>
  );
}
`;export{e as default};