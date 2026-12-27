var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Billing Portal — a workspace owner sees what the next bill will be, fixes a
 * failed payment, changes plan knowing the exact charge, and finds old invoices.
 *
 * Frame: LayoutHeader (mark, title, workspace) | LayoutContent, two columns
 * capped at 1120: next bill, usage, and invoices on the left; cards, invoice
 * email, and leaving on the right.
 *
 * Plan, discount, usage pace, and cards sit in one place, so the next bill, the
 * meters, the plan preview, and the ledger always agree. Changing plan shows
 * the days left in the month, the credit, and the charge before anything
 * happens. Paying, adding a card, and leaving can all be undone or reversed.
 *
 * Responsive contract:
 * - >=1000px: two columns.
 * - <1000px: one column, cards move under the next bill.
 * - <=640px: ledger rows keep date, state, and amount. Dialogs keep their
 *   buttons on screen. Nothing pans sideways.
 *
 * Container policy: one bordered panel per subject, rows inside.
 *
 * Fixture policy: twelve invoices in integer cents, today fixed at July 20,
 * 2026. No clocks or randomness.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {DownloadIcon, EllipsisIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

type PlanId = 'starter' | 'growth' | 'scale';

interface Plan {
  id: PlanId;
  name: string;
  cents: number;
  labels: number;
  people: number;
  stores: number;
  note: string;
}

const PLANS: Plan[] = [
  {id: 'starter', name: 'Starter', cents: 4900, labels: 2000, people: 3, stores: 1, note: 'One store, email support'},
  {id: 'growth', name: 'Growth', cents: 19900, labels: 10000, people: 15, stores: 5, note: 'Five stores, same day support'},
  {id: 'scale', name: 'Scale', cents: 39900, labels: 30000, people: 50, stores: 25, note: 'Twenty five stores, a named contact'},
];
const planOf = (id: PlanId) => PLANS.find(plan => plan.id === id) ?? PLANS[1];

/** Each label past the plan. */
const EXTRA_LABEL = 4;
const TODAY = 20;
const DAYS = 31;
const DAYS_LEFT = DAYS - TODAY;
const USED = {labels: 8140, people: 11, stores: 3};
const PACE = Math.round((USED.labels / TODAY) * DAYS);

type Brand = 'visa' | 'mastercard' | 'amex' | 'card';
interface PayCard {
  id: string;
  brand: Brand;
  last4: string;
  expires: string;
}
const BRANDS: Record<Brand, {name: string; face: string; edge: string}> = {
  visa: {name: 'Visa', face: '#23408E', edge: '#3E63C4'},
  mastercard: {name: 'Mastercard', face: '#2B2A33', edge: '#4B4957'},
  amex: {name: 'Amex', face: '#1F7A8C', edge: '#3EA0B3'},
  card: {name: 'Card', face: '#5E6472', edge: '#7F8696'},
};
const CARDS: PayCard[] = [
  {id: 'visa', brand: 'visa', last4: '4242', expires: '06/26'},
  {id: 'mc', brand: 'mastercard', last4: '5510', expires: '11/28'},
];

type InvoiceState = 'paid' | 'failed';
interface Invoice {
  id: string;
  date: string;
  period: string;
  plan: string;
  planCents: number;
  extraLabels: number;
  state: InvoiceState;
  card: string;
}

const INVOICES: Invoice[] = [
  {id: 'PB-2091', date: 'Jul 1, 2026', period: 'June', plan: 'Growth', planCents: 19900, extraLabels: 1180, state: 'failed', card: 'Visa 4242'},
  {id: 'PB-1987', date: 'Jun 1, 2026', period: 'May', plan: 'Growth', planCents: 19900, extraLabels: 640, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1880', date: 'May 1, 2026', period: 'April', plan: 'Growth', planCents: 19900, extraLabels: 0, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1774', date: 'Apr 1, 2026', period: 'March', plan: 'Growth', planCents: 19900, extraLabels: 0, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1669', date: 'Mar 1, 2026', period: 'February', plan: 'Growth', planCents: 19900, extraLabels: 0, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1571', date: 'Feb 1, 2026', period: 'January', plan: 'Growth', planCents: 19900, extraLabels: 310, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1470', date: 'Jan 1, 2026', period: 'December', plan: 'Growth', planCents: 19900, extraLabels: 2950, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1366', date: 'Dec 1, 2025', period: 'November', plan: 'Growth', planCents: 19900, extraLabels: 2210, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1265', date: 'Nov 1, 2025', period: 'October', plan: 'Growth', planCents: 19900, extraLabels: 0, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1160', date: 'Oct 1, 2025', period: 'September', plan: 'Starter', planCents: 4900, extraLabels: 1890, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-1058', date: 'Sep 1, 2025', period: 'August', plan: 'Starter', planCents: 4900, extraLabels: 720, state: 'paid', card: 'Visa 4242'},
  {id: 'PB-0961', date: 'Aug 1, 2025', period: 'July', plan: 'Starter', planCents: 4900, extraLabels: 0, state: 'paid', card: 'Visa 4242'},
];

type ReasonId = 'price' | 'slow' | 'tool' | 'closing';
type OfferId = 'discount' | 'pause';
const REASONS: {id: ReasonId; label: string; offer?: {id: OfferId; title: string; text: string; action: string}}[] = [
  {id: 'price', label: 'It costs too much', offer: {id: 'discount', title: 'Stay for 25% less', text: 'We take 25% off your plan for the next three months.', action: 'Take 25% off'}},
  {id: 'slow', label: 'We are not shipping much', offer: {id: 'pause', title: 'Pause instead', text: 'Pay nothing for two months. Your stores, rates, and history stay put.', action: 'Pause for two months'}},
  {id: 'tool', label: 'We found something better'},
  {id: 'closing', label: 'We are closing the business'},
];

// ============= MATH AND FORMAT =============

const group = (n: number) => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
const money = (cents: number) => \`\${cents < 0 ? '−' : ''}$\${group(Math.floor(Math.abs(cents) / 100))}.\${String(Math.abs(cents) % 100).padStart(2, '0')}\`;
const totalOf = (invoice: Invoice) => invoice.planCents + invoice.extraLabels * EXTRA_LABEL;
const extraOf = (plan: Plan) => Math.max(0, PACE - plan.labels);

interface Bill {
  plan: number;
  off: number;
  extra: number;
  total: number;
}
function billOf(plan: Plan, offer: OfferId | null): Bill {
  const off = offer === 'pause' ? plan.cents : offer === 'discount' ? Math.round(plan.cents / 4) : 0;
  const extra = extraOf(plan) * EXTRA_LABEL;
  return {plan: plan.cents, off, extra, total: plan.cents - off + extra};
}

/** Moving up is charged for the days left. Moving down waits for the next bill. */
function switchOf(from: Plan, to: Plan) {
  const isUp = to.cents > from.cents;
  const credit = Math.round((from.cents * DAYS_LEFT) / DAYS);
  const charge = Math.round((to.cents * DAYS_LEFT) / DAYS);
  return {isUp, credit, charge, due: isUp ? charge - credit : 0};
}

function tooSmall(plan: Plan): string[] {
  return [
    ...(USED.people > plan.people ? [\`\${USED.people - plan.people} of your \${USED.people} people would lose access\`] : []),
    ...(USED.stores > plan.stores ? [\`\${USED.stores - plan.stores} of your \${USED.stores} stores would disconnect\`] : []),
  ];
}

const digitsOf = (text: string) => text.replace(/\\D/g, '');
const brandOf = (digits: string): Brand => (digits.startsWith('4') ? 'visa' : /^3[47]/.test(digits) ? 'amex' : /^(5[1-5]|2[2-7])/.test(digits) ? 'mastercard' : 'card');

/** Saves a plain text copy of an invoice. */
function saveInvoice(invoice: Invoice) {
  const lines = [
    \`Parcelbase invoice \${invoice.id}\`,
    invoice.date,
    '',
    \`\${invoice.plan} plan, \${invoice.period}: \${money(invoice.planCents)}\`,
    ...(invoice.extraLabels > 0 ? [\`\${group(invoice.extraLabels)} extra labels: \${money(invoice.extraLabels * EXTRA_LABEL)}\`] : []),
    \`Total: \${money(totalOf(invoice))}\`,
  ];
  const url = URL.createObjectURL(new Blob([lines.join('\\n')], {type: 'text/plain'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = \`\${invoice.id}.txt\`;
  link.click();
  URL.revokeObjectURL(url);
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#5438C4, #BDB0FF)',
  '--color-text-accent': 'light-dark(#5438C4, #C6BBFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B1147)',
  '--color-accent-muted': 'light-dark(rgba(84, 56, 196, 0.08), rgba(189, 176, 255, 0.13))',
  '--color-background-body': 'light-dark(#F7F7F9, #121216)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1B21)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1B21)',
  '--color-text-secondary': 'light-dark(#5C5C69, #A8A8B6)',
  '--bp-track': 'light-dark(#ECECF2, #2B2B34)',
  '--bp-soft': 'light-dark(#C5BBF0, #4B4288)',
  '--bp-good': 'light-dark(#22734B, #80D0A5)',
  '--bp-warn': 'light-dark(#9A5B00, #F0B85E)',
  '--bp-warn-fill': 'light-dark(#D98A1F, #E8AE52)',
  '--bp-bad': 'light-dark(#B3203A, #FF97A2)',
  '--bp-bad-wash': 'light-dark(#FBECEE, #38232A)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const HATCH = 'repeating-linear-gradient(135deg, var(--bp-warn-fill) 0 3px, transparent 3px 6px)';

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  bad: {color: 'var(--bp-bad)'},
  good: {color: 'var(--bp-good)'},
  end: {textAlign: 'end'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', width: '100%', maxWidth: 1120, marginInline: 'auto'},
  title: {margin: 0, fontSize: 16, lineHeight: '20px', fontWeight: 650, marginInlineEnd: 'auto'},

  page: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 352px', [NARROW]: 'minmax(0, 1fr)'},
    gap: 'var(--spacing-4)',
    alignItems: 'start',
    maxWidth: 1168,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-3)'},
  },
  column: {display: {default: 'flex', [NARROW]: 'contents'}, flexDirection: 'column', gap: 'var(--spacing-4)', minWidth: 0},
  first: {order: {default: 0, [NARROW]: 1}},
  second: {order: {default: 0, [NARROW]: 2}},
  third: {order: {default: 0, [NARROW]: 3}},
  fourth: {order: {default: 0, [NARROW]: 4}},
  panel: {minWidth: 0, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-card)', overflow: 'hidden'},
  pad: {padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  panelHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--spacing-3)'},
  panelTitle: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},

  // ---- next bill ----
  lead: {margin: 0, fontSize: {default: 28, [PHONE]: 23}, lineHeight: {default: '36px', [PHONE]: '30px'}, fontWeight: 650, letterSpacing: '-0.02em', textWrap: 'balance', fontVariantNumeric: 'tabular-nums'},
  notice: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    backgroundColor: 'var(--bp-bad-wash)',
    color: 'var(--bp-bad)',
    fontWeight: 500,
  },
  noticeCalm: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-primary)'},
  bill: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 8, margin: 0, marginBlockStart: 'var(--spacing-5)', fontVariantNumeric: 'tabular-nums'},
  dd: {margin: 0, textAlign: 'end'},
  billTotal: {paddingBlockStart: 10, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontWeight: 650},
  buttons: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-5)'},

  // ---- usage ----
  meters: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', marginBlockStart: 'var(--spacing-5)'},
  meterHead: {display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-3)', fontVariantNumeric: 'tabular-nums'},
  meter: {position: 'relative', height: 12, marginBlockStart: 8, borderRadius: 4, backgroundColor: 'var(--bp-track)', overflow: 'hidden'},
  meterFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}},
  meterPace: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--bp-soft)'},
  meterOver: {backgroundColor: 'transparent', backgroundImage: HATCH},
  meterLimit: {position: 'absolute', insetBlock: 0, width: 2, backgroundColor: 'var(--color-text-primary)'},
  meterNote: {marginBlockStart: 6},

  // ---- cards ----
  payRow: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, paddingBlock: 12, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  payList: {marginBlockStart: 'var(--spacing-2)', marginBlockEnd: 'var(--spacing-2)'},
  mini: {display: 'block', width: 52, height: 34},
  emailForm: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-3)'},
  text: {margin: 0, marginBlockStart: 4, textWrap: 'pretty', color: 'var(--color-text-secondary)'},

  // ---- ledger ----
  ledgerTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 264px', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 'var(--spacing-5)', rowGap: 'var(--spacing-3)', alignItems: 'end'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 4, height: 52},
  bar: {flexGrow: 1, flexBasis: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'pointer', borderRadius: 3, outline: {default: 'none', ':focus-visible': FOCUS}},
  barFill: {borderRadius: 3, backgroundColor: {default: 'var(--bp-soft)', ':hover': 'var(--color-accent)'}},
  barBad: {backgroundColor: 'var(--bp-bad)'},
  line: {
    display: 'grid',
    gridTemplateColumns: {default: '116px minmax(0, 1fr) 110px 92px', [PHONE]: 'minmax(0, 1fr) auto auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    height: 48,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  wide: {display: {default: 'block', [PHONE]: 'none'}},
  state: {display: 'inline-flex', alignItems: 'center', gap: 7},
  moreRow: {display: 'flex', justifyContent: 'center', padding: 'var(--spacing-2)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- dialogs ----
  body: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlockStart: 'var(--spacing-3)'},
  options: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)', margin: 0, padding: 0, borderWidth: 0},
  option: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    minHeight: 48,
    paddingBlock: 10,
    paddingInline: 14,
    borderRadius: 'var(--radius-element)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  optionOn: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  radio: {width: 16, height: 16, margin: 0, accentColor: 'var(--color-accent)', borderRadius: 'var(--radius-full)', outline: {default: 'none', ':focus-visible': FOCUS}, outlineOffset: 2},
  preview: {padding: 'var(--spacing-4)', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-body)'},
  previewTitle: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  cycle: {display: 'flex', gap: 2, marginBlockStart: 'var(--spacing-3)'},
  cycleDay: {flexGrow: 1, height: 18, borderRadius: 2, backgroundColor: 'var(--bp-soft)'},
  cycleNew: {backgroundColor: 'var(--color-accent)'},
  cycleToday: {backgroundColor: 'var(--color-text-primary)'},
  cycleText: {display: 'grid', gridTemplateColumns: \`\${TODAY}fr \${DAYS_LEFT}fr\`, marginBlockStart: 6},
  sums: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 6, margin: 0, marginBlockStart: 'var(--spacing-4)', fontVariantNumeric: 'tabular-nums'},
  sumBig: {fontSize: 17, lineHeight: '24px', fontWeight: 650},
  warnings: {margin: 0, paddingInlineStart: 18, color: 'var(--bp-warn)'},
  dialogEnd: {display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 'var(--spacing-2)'},
  face: {display: 'block', width: '100%', maxWidth: 300, marginInline: 'auto', borderRadius: 14},
  pairFields: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 'var(--spacing-3)'},
  offer: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--spacing-3)', padding: 'var(--spacing-4)', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-accent-muted)'},

  // ---- invoice ----
  invoice: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', paddingBlockStart: 'var(--spacing-4)'},
  invoiceTotal: {fontSize: 32, lineHeight: '38px', fontWeight: 650, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},
});

// ============= SMALL PARTS =============

/** A parcel seen from above, taped down the middle. */
function ParcelMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M14 5.500 21.500 9.700v8.600L14 22.500 6.500 18.300V9.700z" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M6.500 9.700 14 13.900l7.500-4.200M14 13.900v8.600" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function BrandGlyph({brand}: {brand: Brand}) {
  if (brand === 'mastercard')
    return (
      <>
        <circle cx="-6" cy="0" r="9" fill="#E5483B" />
        <circle cx="6" cy="0" r="9" fill="#F2A33A" fillOpacity="0.88" />
      </>
    );
  if (brand === 'card') return <path d="M-9-5h18M-9 0h18M-9 5h10" stroke="#FFFFFF" strokeWidth="2.400" strokeLinecap="round" />;
  return (
    <text textAnchor="middle" dominantBaseline="central" fill="#FFFFFF" fontSize={brand === 'amex' ? 11 : 15} fontWeight="800" fontStyle={brand === 'visa' ? 'italic' : 'normal'} fontFamily="var(--font-family-body)">
      {brand === 'visa' ? 'VISA' : 'AMEX'}
    </text>
  );
}

function MiniCard({brand}: {brand: Brand}) {
  return (
    <svg viewBox="0 0 52 34" role="img" aria-label={BRANDS[brand].name} {...stylex.props(s.mini)}>
      <rect width="52" height="34" rx="6" fill={BRANDS[brand].face} />
      <path d="M0 24C16 18 30 32 52 18v10a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z" fill={BRANDS[brand].edge} opacity="0.6" />
      <g transform="translate(26 17) scale(0.92)">
        <BrandGlyph brand={brand} />
      </g>
    </svg>
  );
}

/** Fills in as the number is typed. */
function CardFace({digits, name, expires}: {digits: string; name: string; expires: string}) {
  const brand = brandOf(digits);
  const groups = brand === 'amex' ? [4, 6, 5] : [4, 4, 4, 4];
  let at = 0;
  const shown = groups.map(size => {
    const part = digits.slice(at, at + size).padEnd(size, '•');
    at += size;
    return part;
  });
  const text = {fill: '#FFFFFF', fontFamily: 'var(--font-family-code)'};
  return (
    <svg viewBox="0 0 300 176" aria-hidden="true" {...stylex.props(s.face)}>
      <rect width="300" height="176" fill={BRANDS[brand].face} />
      <path d="M0 122C80 88 170 164 300 92v84H0z" fill={BRANDS[brand].edge} opacity="0.55" />
      <rect x="22" y="26" width="38" height="28" rx="5" fill="#E9D7A4" />
      <path d="M22 40h38M35 26v28M48 26v28" stroke="#A98F4E" strokeWidth="1.200" />
      <g transform="translate(260 38) scale(1.300)">
        <BrandGlyph brand={brand} />
      </g>
      <text x="22" y="100" fontSize="18" letterSpacing="0.500" {...text}>
        {shown.join(' ')}
      </text>
      <text x="22" y="148" fontSize="12" {...text}>
        {name.trim() === '' ? 'Name on card' : name.trim().slice(0, 24)}
      </text>
      <text x="278" y="148" fontSize="12" textAnchor="end" {...text}>
        {expires === '' ? 'MM/YY' : expires}
      </text>
    </svg>
  );
}

function StateGlyph({state}: {state: InvoiceState}) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r="7" fill={state === 'paid' ? 'var(--bp-good)' : 'var(--bp-bad)'} />
      <path d={state === 'paid' ? 'm4 7.200 2 2 4-4.300' : 'm4.800 4.800 4.400 4.400M9.200 4.800 4.800 9.200'} fill="none" stroke="var(--color-background-card)" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Used so far, where this pace ends up, and the plan limit when it is passed. */
function UsageMeter({name, used, limit, pace, children}: {name: string; used: number; limit: number; pace?: number; children?: ReactNode}) {
  const max = Math.max(limit, pace ?? used, used);
  const at = (n: number) => \`\${(n / max) * 100}%\`;
  const reach = Math.min(pace ?? used, limit);
  const isOver = max > limit;
  return (
    <div>
      <div {...stylex.props(s.meterHead)}>
        <span {...stylex.props(s.strong)}>{name}</span>
        <span>
          {group(used)} <span {...stylex.props(s.quiet)}>of {group(limit)}</span>
        </span>
      </div>
      <div role="img" aria-label={\`\${group(used)} of \${group(limit)} used\`} {...stylex.props(s.meter)}>
        {reach > used && <span {...stylex.props(s.meterPace)} style={{insetInlineStart: at(used), width: at(reach - used)}} />}
        {isOver && <span {...stylex.props(s.meterPace, s.meterOver)} style={{insetInlineStart: at(limit), width: at(max - limit)}} />}
        <span {...stylex.props(s.meterFill)} style={{width: at(used)}} />
        {isOver && <span {...stylex.props(s.meterLimit)} style={{insetInlineStart: \`calc(\${at(limit)} - 1px)\`}} />}
      </div>
      {children != null && <div {...stylex.props(s.meterNote, s.quiet)}>{children}</div>}
    </div>
  );
}

// ============= CHANGE PLAN =============

function PlanDialog({current, offer, card, onClose, onConfirm}: {current: Plan; offer: OfferId | null; card: PayCard; onClose: () => void; onConfirm: (plan: Plan) => void}) {
  const [pickId, setPickId] = useState<PlanId>(current.id === 'scale' ? 'growth' : 'scale');
  const pick = planOf(pickId);
  const isSame = pick.id === current.id;
  const {isUp, credit, charge, due} = switchOf(current, pick);
  const warnings = tooSmall(pick);
  const next = billOf(pick, offer);
  return (
    <>
      <DialogHeader title="Change plan" onOpenChange={onClose} style={{margin: '-20px -20px 0'}} />
      <div {...stylex.props(s.body)}>
        <div role="radiogroup" aria-label="Plan" {...stylex.props(s.options)}>
          {PLANS.map(plan => (
            <label key={plan.id} {...stylex.props(s.option, plan.id === pickId && s.optionOn)}>
              <input type="radio" name="plan" checked={plan.id === pickId} onChange={() => setPickId(plan.id)} {...stylex.props(s.radio)} />
              <span>
                <span {...stylex.props(s.strong)}>{plan.name}</span>
                {plan.id === current.id && <span {...stylex.props(s.quiet)}>, your plan now</span>}
                <br />
                <span {...stylex.props(s.quiet)}>
                  {group(plan.labels)} labels, {plan.people} people
                </span>
              </span>
              <span {...stylex.props(s.num)}>{money(plan.cents).replace('.00', '')} a month</span>
            </label>
          ))}
        </div>
        {!isSame && (
          <div aria-live="polite" {...stylex.props(s.preview)}>
            <h3 {...stylex.props(s.previewTitle)}>{isUp ? \`\${pick.name} starts today\` : \`\${pick.name} starts August 1\`}</h3>
            <div aria-hidden="true" {...stylex.props(s.cycle)}>
              {Array.from({length: DAYS}, (_, day) => (
                <span key={day} {...stylex.props(s.cycleDay, isUp && day >= TODAY && s.cycleNew, day === TODAY - 1 && s.cycleToday)} />
              ))}
            </div>
            <div {...stylex.props(s.cycleText, s.small, s.quiet)}>
              <span>
                {current.name}, July 1 to {isUp ? TODAY : DAYS}
              </span>
              {isUp && <span {...stylex.props(s.end)}>{pick.name}, {DAYS_LEFT} days</span>}
            </div>
            <dl {...stylex.props(s.sums)}>
              {isUp && (
                <>
                  <dt {...stylex.props(s.quiet)}>
                    {pick.name}, {DAYS_LEFT} of {DAYS} days
                  </dt>
                  <dd {...stylex.props(s.dd)}>{money(charge)}</dd>
                  <dt {...stylex.props(s.quiet)}>{current.name} you have not used</dt>
                  <dd {...stylex.props(s.dd, s.good)}>{money(-credit)}</dd>
                </>
              )}
              <dt {...stylex.props(s.sumBig)}>Due today</dt>
              <dd {...stylex.props(s.dd, s.sumBig)}>{money(due)}</dd>
              {isUp && (
                <>
                  <dt {...stylex.props(s.quiet)}>From</dt>
                  <dd {...stylex.props(s.dd)}>
                    {BRANDS[card.brand].name} {card.last4}
                  </dd>
                </>
              )}
              <dt {...stylex.props(s.quiet)}>Bill on August 1, at this pace</dt>
              <dd {...stylex.props(s.dd)}>{money(next.total)}</dd>
            </dl>
          </div>
        )}
        {!isSame && warnings.length > 0 && (
          <ul {...stylex.props(s.warnings)}>
            {warnings.map(warning => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}
        <div {...stylex.props(s.dialogEnd)}>
          <Button variant="ghost" label="Not now" onClick={onClose} />
          <Button variant="primary" isDisabled={isSame} label={isSame ? 'Pick another plan' : isUp ? \`Pay \${money(due)}\` : \`Move to \${pick.name} on August 1\`} onClick={() => onConfirm(pick)} />
        </div>
      </div>
    </>
  );
}

// ============= ADD A CARD =============

function CardDialog({onClose, onAdd}: {onClose: () => void; onAdd: (card: PayCard) => void}) {
  const [number, setNumber] = useState('');
  const [expires, setExpires] = useState('');
  const [name, setName] = useState('');
  const [isTried, setIsTried] = useState(false);
  const digits = digitsOf(number).slice(0, 16);
  const brand = brandOf(digits);
  const isNumberBad = digits.length !== (brand === 'amex' ? 15 : 16);
  const month = Number(expires.slice(0, 2));
  const year = Number(expires.slice(3));
  const isDateBad = expires.length !== 5 || month < 1 || month > 12 || year * 12 + month < 26 * 12 + 7;
  const isNameBad = name.trim() === '';
  const spaced = brand === 'amex' ? digits.replace(/^(.{4})(.{0,6})(.*)$/, (_, a: string, b: string, c: string) => [a, b, c].filter(Boolean).join(' ')) : digits.replace(/(.{4})(?=.)/g, '$1 ');
  return (
    <>
      <DialogHeader title="Add a card" onOpenChange={onClose} style={{margin: '-20px -20px 0'}} />
      <form
        noValidate
        onSubmit={event => {
          event.preventDefault();
          setIsTried(true);
          if (!isNumberBad && !isDateBad && !isNameBad) onAdd({id: \`card-\${digits.slice(-4)}-\${expires}\`, brand, last4: digits.slice(-4), expires});
        }}
        {...stylex.props(s.body)}>
        <CardFace digits={digits} name={name} expires={expires} />
        <TextInput label="Card number" autoComplete="off" value={spaced} onChange={setNumber} placeholder="4000 0000 0000 0000" status={isTried && isNumberBad ? {type: 'error', message: 'Enter the full card number'} : undefined} />
        <div {...stylex.props(s.pairFields)}>
          <TextInput
            label="Expires"
            autoComplete="off"
            value={expires}
            onChange={value => {
              const raw = digitsOf(value).slice(0, 4);
              setExpires(raw.length > 2 ? \`\${raw.slice(0, 2)}/\${raw.slice(2)}\` : raw);
            }}
            placeholder="MM/YY"
            status={isTried && isDateBad ? {type: 'error', message: 'Enter a date that has not passed'} : undefined}
          />
          <TextInput label="Name on card" autoComplete="off" value={name} onChange={setName} status={isTried && isNameBad ? {type: 'error', message: 'Enter the name'} : undefined} />
        </div>
        <div {...stylex.props(s.dialogEnd)}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button variant="primary" type="submit" label="Add card" />
        </div>
      </form>
    </>
  );
}

// ============= LEAVING =============

function LeaveDialog({plan, onClose, onOffer, onLeave}: {plan: Plan; onClose: () => void; onOffer: (offer: OfferId) => void; onLeave: () => void}) {
  const [reasonId, setReasonId] = useState<ReasonId | null>(null);
  const offer = REASONS.find(reason => reason.id === reasonId)?.offer;
  return (
    <>
      <DialogHeader title={\`Cancel \${plan.name}\`} subtitle="What made you decide?" onOpenChange={onClose} style={{margin: '-20px -20px 0'}} />
      <div {...stylex.props(s.body)}>
        <div role="radiogroup" aria-label="Reason" {...stylex.props(s.options)}>
          {REASONS.map(reason => (
            <label key={reason.id} {...stylex.props(s.option, reason.id === reasonId && s.optionOn)}>
              <input type="radio" name="reason" checked={reason.id === reasonId} onChange={() => setReasonId(reason.id)} {...stylex.props(s.radio)} />
              <span>{reason.label}</span>
            </label>
          ))}
        </div>
        {offer != null && (
          <div {...stylex.props(s.offer)}>
            <div>
              <div {...stylex.props(s.strong)}>{offer.title}</div>
              <div>{offer.text}</div>
            </div>
            <Button variant="primary" label={offer.action} onClick={() => onOffer(offer.id)} />
          </div>
        )}
        <div {...stylex.props(s.quiet)}>If you cancel, everything keeps working until July 31. We hold your data for 90 days after that.</div>
        <div {...stylex.props(s.dialogEnd)}>
          <Button variant="ghost" label="Keep my plan" onClick={onClose} />
          <Button variant="destructive" label="Cancel on July 31" isDisabled={reasonId == null} onClick={onLeave} />
        </div>
      </div>
    </>
  );
}

// ============= INVOICE =============

function InvoiceView({invoice, payLabel, onPay}: {invoice: Invoice; payLabel: string; onPay: () => void}) {
  const isFailed = invoice.state === 'failed';
  return (
    <div {...stylex.props(s.invoice)}>
      <div>
        <div {...stylex.props(s.invoiceTotal)}>{money(totalOf(invoice))}</div>
        <span {...stylex.props(s.state, isFailed ? s.bad : s.good)}>
          <StateGlyph state={invoice.state} />
          {isFailed ? \`\${invoice.card} was declined\` : \`Paid with \${invoice.card}\`}
        </span>
      </div>
      <dl {...stylex.props(s.sums)} style={{marginBlockStart: 0}}>
        <dt>{invoice.plan}, {invoice.period}</dt>
        <dd {...stylex.props(s.dd)}>{money(invoice.planCents)}</dd>
        {invoice.extraLabels > 0 && (
          <>
            <dt>{group(invoice.extraLabels)} extra labels at $0.04</dt>
            <dd {...stylex.props(s.dd)}>{money(invoice.extraLabels * EXTRA_LABEL)}</dd>
          </>
        )}
        <dt {...stylex.props(s.billTotal)}>Total</dt>
        <dd {...stylex.props(s.dd, s.billTotal)}>{money(totalOf(invoice))}</dd>
      </dl>
      <div {...stylex.props(s.quiet)}>
        Billed to Larkspur Goods, 88 Quarry Road, Duluth, MN 55802
      </div>
      <div {...stylex.props(s.buttons)} style={{marginBlockStart: 0}}>
        {isFailed && <Button variant="primary" label={payLabel} onClick={onPay} />}
        <Button label="Download" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} onClick={() => saveInvoice(invoice)} />
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function SubscriptionBillingPortal() {
  const showToast = useToast();
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [planId, setPlanId] = useState<PlanId>('growth');
  /** A smaller plan that starts with the next bill. */
  const [nextPlanId, setNextPlanId] = useState<PlanId | null>(null);
  const [offer, setOffer] = useState<OfferId | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [cards, setCards] = useState(CARDS);
  const [mainId, setMainId] = useState('mc');
  const [invoices, setInvoices] = useState(INVOICES);
  const [email, setEmail] = useState('books@larkspurgoods.example');
  const [draftEmail, setDraftEmail] = useState(email);
  const [filter, setFilter] = useState<'all' | '2026' | '2025'>('all');
  const [isLong, setIsLong] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'plan' | 'card' | 'leave' | null>(null);

  const plan = planOf(planId);
  const billed = planOf(nextPlanId ?? planId);
  const bill = billOf(billed, offer);
  const main = cards.find(card => card.id === mainId) ?? cards[0];
  const mainName = \`\${BRANDS[main.brand].name} \${main.last4}\`;
  const failed = invoices.find(invoice => invoice.state === 'failed');
  const opened = invoices.find(invoice => invoice.id === openId);
  const rows = invoices.filter(invoice => filter === 'all' || invoice.date.endsWith(filter));
  const shown = isLong ? rows : rows.slice(0, 6);
  const paid = rows.filter(invoice => invoice.state === 'paid').reduce((sum, invoice) => sum + totalOf(invoice), 0);
  const top = Math.max(...invoices.map(totalOf));
  const isEmailBad = !/^\\S+@\\S+\\.\\S{2,}$/.test(draftEmail.trim());

  const undoToast = (body: string, undo: () => void) => {
    const dismiss = showToast({body, uniqueID: 'billing', endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { undo(); dismiss(); }} />});
  };
  const pay = (invoice: Invoice) => {
    setInvoices(current => current.map(item => (item.id === invoice.id ? {...item, state: 'paid', card: mainName} : item)));
    showToast({body: \`Paid \${money(totalOf(invoice))} with \${mainName}\`, uniqueID: 'billing'});
  };
  const changePlan = (next: Plan) => {
    const {isUp, due, charge, credit} = switchOf(plan, next);
    const before = {planId, nextPlanId};
    setDialog(null);
    if (isUp) {
      setPlanId(next.id);
      setNextPlanId(null);
      setInvoices(current => [{id: \`PB-\${2140 + current.length}\`, date: 'Jul 20, 2026', period: 'July, rest of the month', plan: \`\${next.name} less unused \${plan.name}\`, planCents: charge - credit, extraLabels: 0, state: 'paid', card: mainName}, ...current]);
      showToast({body: \`You are on \${next.name}. We charged \${money(due)}.\`, uniqueID: 'billing'});
    } else {
      setNextPlanId(next.id);
      undoToast(\`\${next.name} starts August 1\`, () => setNextPlanId(before.nextPlanId));
    }
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <ParcelMark />
              <h1 {...stylex.props(s.title)}>Billing</h1>
              <span {...stylex.props(s.quiet)}>Larkspur Goods</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.column)}>
                <section aria-label="Next bill" {...stylex.props(s.panel, s.first)}>
                  {failed != null && (
                    <div role="status" {...stylex.props(s.notice)}>
                      Your {failed.period} payment of {money(totalOf(failed))} did not go through
                      <Button size="sm" variant="secondary" label={\`Pay with \${mainName}\`} onClick={() => pay(failed)} />
                    </div>
                  )}
                  {failed == null && isLeaving && (
                    <div role="status" {...stylex.props(s.notice, s.noticeCalm)}>
                      {plan.name} ends July 31. Nothing else will be charged.
                      <Button size="sm" variant="secondary" label={\`Keep \${plan.name}\`} onClick={() => setIsLeaving(false)} />
                    </div>
                  )}
                  <div {...stylex.props(s.pad)}>
                    <h2 {...stylex.props(s.lead)}>
                      {isLeaving ? \`You leave \${plan.name} on July 31\` : \`About \${money(bill.total)} on August 1\`}
                    </h2>
                    {isLeaving ? (
                      <p {...stylex.props(s.text)}>Download anything you need before then. You can change your mind any time.</p>
                    ) : (
                      <dl {...stylex.props(s.bill)}>
                        <dt>
                          {billed.name} plan
                          {nextPlanId != null && <span {...stylex.props(s.quiet)}>, from August 1</span>}
                        </dt>
                        <dd {...stylex.props(s.dd)}>{money(bill.plan)}</dd>
                        {bill.off > 0 && (
                          <>
                            <dt {...stylex.props(s.good)}>{offer === 'pause' ? 'Paused until October 1' : '25% off for three months'}</dt>
                            <dd {...stylex.props(s.dd, s.good)}>{money(-bill.off)}</dd>
                          </>
                        )}
                        <dt>{bill.extra > 0 ? \`\${group(extraOf(billed))} extra labels, if this pace holds\` : 'Extra labels'}</dt>
                        <dd {...stylex.props(s.dd)}>{money(bill.extra)}</dd>
                        <dt {...stylex.props(s.billTotal)}>From {mainName}</dt>
                        <dd {...stylex.props(s.dd, s.billTotal)}>{money(bill.total)}</dd>
                      </dl>
                    )}
                    {!isLeaving && (
                      <div {...stylex.props(s.buttons)}>
                        <Button variant="primary" label="Change plan" onClick={() => setDialog('plan')} />
                        {nextPlanId != null && <Button label={\`Stay on \${plan.name}\`} onClick={() => setNextPlanId(null)} />}
                        {offer != null && <Button variant="ghost" label={offer === 'pause' ? 'End the pause' : 'Remove the discount'} onClick={() => setOffer(null)} />}
                      </div>
                    )}
                  </div>
                </section>

                <section aria-label="Usage" {...stylex.props(s.panel, s.pad, s.third)}>
                  <div {...stylex.props(s.panelHead)}>
                    <h2 {...stylex.props(s.panelTitle)}>July on {plan.name}</h2>
                    <span {...stylex.props(s.quiet, s.num)}>{DAYS_LEFT} days left</span>
                  </div>
                  <div {...stylex.props(s.meters)}>
                    <UsageMeter name="Shipping labels" used={USED.labels} limit={plan.labels} pace={PACE}>
                      {PACE > plan.labels ? (
                        <>
                          On pace for {group(PACE)}. You pass {group(plan.labels)} around July {Math.ceil(plan.labels / (USED.labels / TODAY))}, then each label is $0.04.
                        </>
                      ) : (
                        <>On pace for {group(PACE)}, which fits your plan.</>
                      )}
                    </UsageMeter>
                    <UsageMeter name="People" used={USED.people} limit={plan.people} />
                    <UsageMeter name="Stores" used={USED.stores} limit={plan.stores} />
                  </div>
                </section>

                <section aria-label="Invoices" {...stylex.props(s.panel, s.fourth)}>
                  <div {...stylex.props(s.pad, s.ledgerTop)}>
                    <div>
                      <h2 {...stylex.props(s.panelTitle)}>Invoices</h2>
                      <div {...stylex.props(s.quiet, s.num)}>{money(paid)} paid{filter === 'all' ? ' in the last year' : \` in \${filter}\`}</div>
                      <div style={{marginBlockStart: 12}}>
                        <SegmentedControl label="Year" size="sm" value={filter} onChange={value => { setFilter(value as 'all' | '2026' | '2025'); setIsLong(false); }}>
                          <SegmentedControlItem value="all" label="All" />
                          <SegmentedControlItem value="2026" label="2026" />
                          <SegmentedControlItem value="2025" label="2025" />
                        </SegmentedControl>
                      </div>
                    </div>
                    <div role="group" aria-label="Invoices by month" {...stylex.props(s.bars)}>
                      {[...invoices].reverse().map(invoice => (
                        <button key={invoice.id} type="button" title={\`\${invoice.date}, \${money(totalOf(invoice))}\`} aria-label={\`\${invoice.date}, \${money(totalOf(invoice))}\`} onClick={() => setOpenId(invoice.id)} {...stylex.props(s.bar)}>
                          <span {...stylex.props(s.barFill, invoice.state === 'failed' && s.barBad)} style={{height: \`\${(totalOf(invoice) / top) * 100}%\`, opacity: rows.includes(invoice) ? 1 : 0.35}} />
                        </button>
                      ))}
                    </div>
                  </div>
                  {rows.length === 0 && <EmptyState isCompact title="No invoices" />}
                  {shown.map(invoice => (
                    <button key={invoice.id} type="button" onClick={() => setOpenId(invoice.id)} {...stylex.props(s.line)}>
                      <span {...stylex.props(s.num)}>{invoice.date}</span>
                      <span {...stylex.props(s.quiet, s.wide)}>{invoice.extraLabels > 0 ? \`\${invoice.plan}, \${group(invoice.extraLabels)} extra labels\` : invoice.plan}</span>
                      <span {...stylex.props(s.state, invoice.state === 'failed' ? s.bad : s.quiet)}>
                        <StateGlyph state={invoice.state} />
                        {invoice.state === 'failed' ? 'Declined' : 'Paid'}
                      </span>
                      <span {...stylex.props(s.num, s.end, s.strong)}>{money(totalOf(invoice))}</span>
                    </button>
                  ))}
                  {rows.length > 6 && (
                    <div {...stylex.props(s.moreRow)}>
                      <Button variant="ghost" label={isLong ? 'Show fewer' : \`Show all \${rows.length}\`} onClick={() => setIsLong(!isLong)} />
                    </div>
                  )}
                </section>
              </div>

              <div {...stylex.props(s.column)}>
                <section aria-label="Cards" {...stylex.props(s.panel, s.pad, s.second)}>
                  <h2 {...stylex.props(s.panelTitle)}>Cards</h2>
                  <div {...stylex.props(s.payList)}>
                    {cards.map(card => {
                      const isExpired = card.expires === '06/26';
                      const isMain = card.id === main.id;
                      const cardName = \`\${BRANDS[card.brand].name} \${card.last4}\`;
                      return (
                        <div key={card.id} {...stylex.props(s.payRow)}>
                          <MiniCard brand={card.brand} />
                          <div>
                            <div {...stylex.props(s.strong, s.num)}>{cardName}</div>
                            <div {...stylex.props(s.small, isExpired ? s.bad : s.quiet, s.num)}>{isExpired ? \`Expired \${card.expires}\` : isMain ? \`Used for bills, expires \${card.expires}\` : \`Expires \${card.expires}\`}</div>
                          </div>
                          {!isMain && (
                            <DropdownMenu
                              hasChevron={false}
                              button={{label: \`Options for \${cardName}\`, isIconOnly: true, variant: 'ghost', size: 'sm', icon: <Icon icon={EllipsisIcon} size="sm" color="inherit" />}}
                              items={[
                                {label: 'Use for bills', isDisabled: isExpired, onClick: () => { const before = mainId; setMainId(card.id); undoToast(\`\${cardName} pays from now on\`, () => setMainId(before)); }},
                                {label: 'Remove', variant: 'destructive', onClick: () => setRemoveId(card.id)},
                              ]}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <Button label="Add a card" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setDialog('card')} />
                </section>

                <section aria-label="Invoice email" {...stylex.props(s.panel, s.pad, s.fourth)}>
                  <h2 {...stylex.props(s.panelTitle)}>Invoice email</h2>
                  <form
                    noValidate
                    onSubmit={event => {
                      event.preventDefault();
                      if (isEmailBad) return;
                      setEmail(draftEmail.trim());
                      showToast({body: \`Invoices go to \${draftEmail.trim()}\`, uniqueID: 'billing'});
                    }}
                    {...stylex.props(s.emailForm)}>
                    <TextInput label="Send invoices to" isLabelHidden type="email" autoComplete="off" value={draftEmail} onChange={setDraftEmail} status={isEmailBad ? {type: 'error', message: 'Enter an email address'} : undefined} />
                    {draftEmail.trim() !== email && (
                      <div {...stylex.props(s.dialogEnd)}>
                        <Button size="sm" variant="ghost" label="Undo" onClick={() => setDraftEmail(email)} />
                        <Button size="sm" variant="primary" type="submit" label="Save" isDisabled={isEmailBad} />
                      </div>
                    )}
                  </form>
                </section>

                {!isLeaving && (
                  <section aria-label="Leaving" {...stylex.props(s.panel, s.pad, s.fourth)}>
                    <h2 {...stylex.props(s.panelTitle)}>Leaving Parcelbase</h2>
                    <p {...stylex.props(s.text)}>You keep everything until the end of the month.</p>
                    <div {...stylex.props(s.buttons)} style={{marginBlockStart: 12}}>
                      <Button label="Cancel plan" onClick={() => setDialog('leave')} />
                    </div>
                  </section>
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />

      <Dialog isOpen={dialog != null} onOpenChange={() => setDialog(null)} width={isPhone ? 'calc(100vw - 24px)' : dialog === 'plan' ? 560 : 460} purpose="form" padding={5}>
        {dialog === 'plan' && <PlanDialog current={plan} offer={offer} card={main} onClose={() => setDialog(null)} onConfirm={changePlan} />}
        {dialog === 'card' && (
          <CardDialog
            onClose={() => setDialog(null)}
            onAdd={card => {
              setCards(current => [...current.filter(item => item.id !== card.id), card]);
              setMainId(card.id);
              setDialog(null);
              showToast({body: \`\${BRANDS[card.brand].name} \${card.last4} pays from now on\`, uniqueID: 'billing'});
            }}
          />
        )}
        {dialog === 'leave' && (
          <LeaveDialog
            plan={plan}
            onClose={() => setDialog(null)}
            onOffer={next => {
              const before = offer;
              setOffer(next);
              setDialog(null);
              undoToast(next === 'pause' ? 'Paused until October 1' : '25% off is on your next three bills', () => setOffer(before));
            }}
            onLeave={() => {
              setIsLeaving(true);
              setNextPlanId(null);
              setDialog(null);
              undoToast(\`\${plan.name} ends July 31\`, () => setIsLeaving(false));
            }}
          />
        )}
      </Dialog>
      <AlertDialog
        isOpen={removeId != null}
        onOpenChange={() => setRemoveId(null)}
        title="Remove this card?"
        description="Bills use your other card, so nothing changes with your plan."
        actionLabel="Remove card"
        onAction={() => {
          const before = cards;
          setCards(current => current.filter(card => card.id !== removeId));
          setRemoveId(null);
          undoToast('Card removed', () => setCards(before));
        }}
      />
      <Drawer isOpen={opened != null} onOpenChange={() => setOpenId(null)} width={420} experimental={{isFullWidthOnMobile: true}} padding={5} label="Invoice">
        {opened != null && (
          <>
            <DrawerHeader title={\`Invoice \${opened.id}\`} subtitle={opened.date} onOpenChange={() => setOpenId(null)} style={{margin: '-20px -20px 0'}} />
            <InvoiceView invoice={opened} payLabel={\`Pay with \${mainName}\`} onPay={() => pay(opened)} />
          </>
        )}
      </Drawer>
    </div>
  );
}
`;export{e as default};