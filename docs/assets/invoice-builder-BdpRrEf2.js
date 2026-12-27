var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Invoice Builder — fill in the left side, watch the paper on the right.
 *
 * Frame: LayoutHeader (mark, number, status, print, send) | LayoutPanel start
 * 540: the form | LayoutContent: the invoice, or the email that carries it.
 *
 * The form and the paper are linked both ways. Focusing a field outlines the
 * part of the invoice it changes; clicking a part of the invoice puts the
 * cursor in its field. One set of values feeds the paper, the email, the
 * header, and the send dialog, so the totals can never disagree.
 *
 * Responsive contract:
 * - >=1200px: form and paper side by side, each with its own scroll.
 * - <1200px: one pane with an Edit / Preview switch. Tapping the paper returns
 *   to the matching field. A pinned bar keeps the amount due in view.
 * - <=640px: line items stack description over quantity, rate, and amount, on
 *   both the form and the paper. Nothing pans sideways.
 *
 * Container policy: the paper is the only raised object. The form is plain
 * sections; line items are one ruled table with cells you type into.
 *
 * Color policy: the paper is the document the customer gets, so it stays light
 * in dark mode with fixed ink colors. Everything around it uses tokens.
 *
 * Fixture policy: fixed customers, dates, and rates. No clocks or randomness.
 */

import {useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {CheckIcon, PlusIcon, PrinterIcon, SendIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Customer {
  id: string;
  name: string;
  contact: string;
  email: string;
  address: string[];
}

const CUSTOMERS: Customer[] = [
  {id: 'northwind', name: 'Northwind Robotics', contact: 'Ines Carvalho', email: 'billing@northwind.example', address: ['480 Foundry Street, Suite 12', 'Oakland, CA 94607']},
  {id: 'cascade', name: 'Cascade Provisions', contact: 'Tomas Reyes', email: 'accounts@cascade.example', address: ['77 Mill Road', 'Bend, OR 97701']},
  {id: 'halcyon', name: 'Halcyon Health', contact: 'Ruth Adeyemi', email: 'ap@halcyon.example', address: ['1900 Lakeview Avenue, Floor 6', 'Chicago, IL 60614']},
  {id: 'brightharbor', name: 'Bright Harbor Media', contact: 'Jonas Weil', email: 'finance@brightharbor.example', address: ['12 Pier Lane', 'Portland, ME 04101']},
];

const ISSUER = {
  name: 'Lumen Studio',
  email: 'hello@lumen.example',
  address: ['214 Alder Street, Unit 3', 'Portland, OR 97204'],
  bank: 'Mercury, routing 091311229, account ending 4821',
};

interface LineItem {
  id: number;
  text: string;
  /** Kept as typed so "1." and "" stay editable. */
  qty: string;
  rate: string;
}

const SAVED_ITEMS = [
  {text: 'Discovery workshop, per day', rate: '1,800.00'},
  {text: 'Design system build, per hour', rate: '145.00'},
  {text: 'Accessibility audit', rate: '2,400.00'},
  {text: 'Usability test, 5 people', rate: '3,200.00'},
  {text: 'Monthly support', rate: '950.00'},
];

const TERMS = [
  {value: '0', label: 'Due on receipt'},
  {value: '14', label: '14 days'},
  {value: '30', label: '30 days'},
  {value: '45', label: '45 days'},
  {value: 'custom', label: 'Pick a date'},
];

const INKS = [
  {id: 'clay', name: 'Clay', hex: '#B34A26'},
  {id: 'pine', name: 'Pine', hex: '#1F6B4C'},
  {id: 'harbor', name: 'Harbor', hex: '#1D5C94'},
  {id: 'plum', name: 'Plum', hex: '#7A3563'},
  {id: 'ink', name: 'Ink', hex: '#25282D'},
];

interface Invoice {
  number: string;
  customer: string;
  issued: string;
  terms: string;
  due: string;
  items: LineItem[];
  discount: number;
  discountKind: 'percent' | 'fixed';
  tax: number;
  note: string;
  ink: string;
}

const FIRST: Invoice = {
  number: 'INV-0142',
  customer: 'northwind',
  issued: '2026-07-02',
  terms: '30',
  due: '2026-08-01',
  items: [
    {id: 1, text: 'Discovery workshop, per day', qty: '2', rate: '1,800.00'},
    {id: 2, text: 'Design system build, per hour', qty: '64', rate: '145.00'},
    {id: 3, text: 'Accessibility audit', qty: '1', rate: '2,400.00'},
  ],
  discount: 10,
  discountKind: 'percent',
  tax: 8.5,
  note: 'Thank you for a great first phase. The audit report is in your shared folder.',
  ink: '#B34A26',
};

// ============= MATH AND FORMAT =============

const group = (n: number) => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
function money(cents: number): string {
  const abs = Math.abs(cents);
  return \`$\${group(Math.floor(abs / 100))}.\${String(abs % 100).padStart(2, '0')}\`;
}
const toNumber = (text: string) => {
  const value = Number(text.replace(/[$,\\s]/g, ''));
  return Number.isFinite(value) && value > 0 ? value : 0;
};
/** "1800" becomes "1,800.00" once the cell loses focus. */
const tidyRate = (text: string) => (toNumber(text) > 0 ? money(Math.round(toNumber(text) * 100)).slice(1) : text);
const amountOf = (item: LineItem) => Math.round(toNumber(item.qty) * toNumber(item.rate) * 100);

function totalsOf(invoice: Invoice) {
  const subtotal = invoice.items.reduce((total, item) => total + amountOf(item), 0);
  const asked = invoice.discountKind === 'percent' ? Math.round((subtotal * invoice.discount) / 100) : Math.round(invoice.discount * 100);
  const discount = Math.min(subtotal, asked);
  const tax = Math.round(((subtotal - discount) * invoice.tax) / 100);
  return {subtotal, discount, tax, due: subtotal - discount + tax};
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return year > 0 && month > 0 ? \`\${MONTHS[month - 1]} \${day}, \${year}\` : 'No date';
}
function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

type Region = 'number' | 'customer' | 'dates' | 'discount' | 'tax' | 'note' | \`item-\${number}\`;

interface Problem {
  region: Region;
  text: string;
}

function problemsOf(invoice: Invoice): Problem[] {
  const problems: Problem[] = [];
  if (invoice.number.trim() === '') problems.push({region: 'number', text: 'Enter an invoice number'});
  if (invoice.due < invoice.issued) problems.push({region: 'dates', text: 'The due date is before the issue date'});
  for (const item of invoice.items) {
    if (item.text.trim() === '') problems.push({region: \`item-\${item.id}\`, text: 'Describe this item'});
    else if (amountOf(item) === 0) problems.push({region: \`item-\${item.id}\`, text: 'Enter a quantity and a rate'});
  }
  return problems;
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1D4E89, #97C0F5)',
  '--color-text-accent': 'light-dark(#1A477D, #A8CBF7)',
  '--color-on-accent': 'light-dark(#FFFFFF, #071B33)',
  '--color-accent-muted': 'light-dark(rgba(29, 78, 137, 0.09), rgba(151, 192, 245, 0.14))',
  '--color-background-body': 'light-dark(#F5F6F8, #101215)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1D21)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1D21)',
  '--color-text-secondary': 'light-dark(#565E69, #A6ADB8)',
  '--ib-desk': 'light-dark(#E5E8EC, #0B0C0E)',
  '--ib-bad': 'light-dark(#B3203A, #FF97A2)',
  '--ib-good': 'light-dark(#1D7045, #86D4A5)',
  '--ib-paper': 'light-dark(#FFFFFF, #EFEEEA)',
  '--ib-text': '#1F2328',
  '--ib-quiet': '#5C636D',
  '--ib-rule': '#DADCE0',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const PRINT = '@media print';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  root: {
    height: {default: '100dvh', [PRINT]: 'auto'},
    width: '100%',
    overflow: {default: 'hidden', [PRINT]: 'visible'},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  noPrint: {display: {default: null, [PRINT]: 'none'}},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  strong: {fontWeight: 600},
  small: {fontSize: 13},
  bad: {color: 'var(--ib-bad)', fontSize: 13},
  good: {color: 'var(--ib-good)'},

  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  titles: {marginInlineEnd: 'auto', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  status: {display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  paneSwitch: {width: {default: 'auto', [PHONE]: '100%'}, order: {default: 0, [PHONE]: 1}},

  // ---- form ----
  form: {display: 'flex', flexDirection: 'column', maxWidth: 640, marginInline: 'auto'},
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', minHeight: 28},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  two: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 'var(--spacing-3)'},
  dates: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 184px minmax(0, 1fr)', [PHONE]: '184px minmax(0, 1fr)'}, gap: 'var(--spacing-3)'},
  number: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  withUnit: {display: 'flex', alignItems: 'flex-end', gap: 'var(--spacing-2)'},
  fill: {flexGrow: 1, minWidth: 0},

  // ---- line items ----
  table: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  tableHead: {
    display: {default: 'grid', [PHONE]: 'none'},
    fontSize: 12,
    lineHeight: '32px',
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-muted)',
  },
  cols: {gridTemplateColumns: 'minmax(0, 1fr) 60px 92px 96px 36px'},
  line: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 60px 92px 96px 36px', [PHONE]: '64px minmax(0, 1fr) minmax(0, 1fr) 40px'},
    alignItems: 'center',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  lineBad: {backgroundColor: 'color-mix(in srgb, var(--ib-bad) 7%, transparent)'},
  cell: {
    boxSizing: 'border-box',
    width: '100%',
    minWidth: 0,
    height: 44,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', ':focus': 'transparent'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: {default: 14, [PHONE]: 16},
    outline: {default: 'none', ':focus': FOCUS},
    outlineOffset: -2,
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  cellNumber: {textAlign: {default: 'end', [PHONE]: 'start'}, fontVariantNumeric: 'tabular-nums', paddingInline: {default: 'var(--spacing-2)', [PHONE]: 'var(--spacing-3)'}},
  cellText: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  headCell: {paddingInline: 'var(--spacing-3)'},
  headNumber: {textAlign: 'end', paddingInline: 'var(--spacing-2)'},
  lineAmount: {textAlign: 'end', paddingInline: 'var(--spacing-2)'},
  tableActions: {display: 'flex', gap: 'var(--spacing-2)', flexWrap: 'wrap'},

  // ---- color ----
  inks: {display: 'flex', gap: 'var(--spacing-3)'},
  ink: {
    position: 'relative',
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: '50%',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#FFFFFF',
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.18)',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },

  // ---- preview ----
  desk: {
    minHeight: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 'var(--spacing-4)',
    paddingBlock: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)', [PRINT]: 0},
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-3)', [PRINT]: 0},
    backgroundColor: {default: 'var(--ib-desk)', [PRINT]: 'transparent'},
  },
  paper: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 700,
    minHeight: {default: 880, [PHONE]: 0},
    display: 'flex',
    flexDirection: 'column',
    paddingBlock: {default: 44, [PHONE]: 24},
    paddingInline: {default: 40, [PHONE]: 14},
    borderRadius: 4,
    backgroundColor: {default: 'var(--ib-paper)', [PRINT]: '#FFFFFF'},
    color: 'var(--ib-text)',
    boxShadow: {default: '0 1px 2px rgba(16, 20, 28, 0.12), 0 14px 36px rgba(16, 20, 28, 0.13)', [PRINT]: 'none'},
    fontSize: 13,
  },
  region: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 4,
    paddingInline: 8,
    marginBlock: -4,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'rgba(31, 35, 40, 0.045)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--ib-ink)'},
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
  },
  regionOn: {boxShadow: {default: '0 0 0 1.5px var(--ib-ink)', [PRINT]: 'none'}},
  paperTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingInlineStart: 8},
  issuer: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, fontWeight: 600},
  paperNumber: {width: 'auto', textAlign: 'end'},
  hero: {marginBlockStart: {default: 40, [PHONE]: 28}, marginBlockEnd: {default: 32, [PHONE]: 24}},
  heroAmount: {
    fontSize: {default: 38, [PHONE]: 32},
    lineHeight: {default: '44px', [PHONE]: '38px'},
    fontWeight: 600,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--ib-ink)',
    overflowWrap: 'anywhere',
  },
  paperQuiet: {color: 'var(--ib-quiet)'},
  heroDue: {fontSize: 15, lineHeight: '22px', color: 'var(--ib-quiet)'},
  parties: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: {default: 24, [PHONE]: 8}, marginBlockEnd: {default: 36, [PHONE]: 24}, alignItems: 'start'},
  party: {paddingInline: 8, paddingBlockEnd: 4, overflowWrap: 'anywhere'},
  partyLabel: {fontSize: 12, lineHeight: '18px', color: 'var(--ib-quiet)'},
  docHead: {
    display: {default: 'grid', [PHONE]: 'none'},
    gridTemplateColumns: 'minmax(0, 1fr) 56px 96px 104px',
    columnGap: 8,
    paddingInline: 8,
    paddingBlockEnd: 8,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--ib-quiet)',
    borderBlockEndWidth: 1.5,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--ib-ink)',
  },
  docItem: {borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--ib-rule)', paddingBlock: 6},
  docLine: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 56px 96px 104px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 8,
    marginBlock: 0,
    paddingBlock: 6,
  },
  block: {display: 'block'},
  docText: {overflowWrap: 'break-word', minWidth: 0},
  end: {textAlign: 'end'},
  wide: {display: {default: 'block', [PHONE]: 'none'}},
  narrow: {display: {default: 'none', [PHONE]: 'block'}, color: 'var(--ib-quiet)', fontSize: 12, lineHeight: '18px'},
  totals: {alignSelf: 'flex-end', width: {default: 300, [PHONE]: '100%'}, marginBlockStart: 16, display: 'flex', flexDirection: 'column', gap: 4},
  totalRow: {display: 'flex', justifyContent: 'space-between', gap: 16, marginBlock: 0, fontVariantNumeric: 'tabular-nums'},
  totalPad: {paddingBlock: 4, paddingInline: 8},
  totalDue: {
    marginBlockStart: 8,
    paddingBlockStart: 12,
    paddingInline: 8,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    borderBlockStartWidth: 1.5,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--ib-ink)',
  },
  foot: {marginBlockStart: 'auto', paddingBlockStart: {default: 48, [PHONE]: 32}, display: 'flex', flexDirection: 'column', gap: 16},
  note: {whiteSpace: 'pre-wrap', textWrap: 'pretty', overflowWrap: 'anywhere'},
  payBy: {paddingInline: 8, paddingBlockStart: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--ib-rule)', fontSize: 12, lineHeight: '18px', color: 'var(--ib-quiet)'},
  stampBox: {position: 'relative'},
  stamp: {position: 'absolute', insetBlockStart: {default: -4, [PHONE]: -26}, insetInlineEnd: 8, width: {default: 128, [PHONE]: 100}, pointerEvents: 'none'},

  // ---- email ----
  email: {minHeight: 0, paddingInline: {default: 48, [PHONE]: 18}, gap: 0},
  mailHead: {display: 'flex', flexDirection: 'column', gap: 2, paddingBlockEnd: 20, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--ib-rule)'},
  mailSubject: {fontSize: 18, lineHeight: '26px', fontWeight: 600, margin: 0},
  mailBody: {paddingBlock: 24, fontSize: 14, lineHeight: '22px', display: 'flex', flexDirection: 'column', gap: 16},
  mailText: {margin: 0, textWrap: 'pretty'},
  mailCard: {borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--ib-rule)', borderRadius: 10, padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12},
  mailPay: {display: 'inline-flex', alignItems: 'center', height: 40, paddingInline: 20, borderRadius: 8, backgroundColor: 'var(--ib-ink)', color: '#FFFFFF', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- pinned total and dialog ----
  frame: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: {default: 'auto', [PRINT]: 'visible'}},
  dueBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  dueAmount: {fontSize: 18, lineHeight: '24px', fontWeight: 600},
  dialog: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlockStart: 'var(--spacing-4)'},
  dialogTotal: {fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  dialogEnd: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
});

function BuilderMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8.5 6.5h7.2l3.8 3.8v11.2h-11Z" fill="var(--color-on-accent)" />
      <path d="M11 13h6M11 15.8h6M14 18.6h3" stroke="var(--color-accent)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function StudioLogo({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M6 20a10 10 0 0 1 20 0Z" fill="var(--ib-ink)" />
      <path d="M4 24.5h24" stroke="var(--ib-ink)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16 3v3.4M5.6 7.6 8 10M26.4 7.6 24 10" stroke="var(--ib-ink)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function PaidStamp() {
  return (
    <svg viewBox="0 0 128 60" role="img" aria-label="Paid" {...stylex.props(s.stamp)}>
      <g transform="rotate(-8 64 30)" fill="none" stroke="#1D7045" opacity="0.85">
        <rect x="14" y="11" width="100" height="38" rx="6" strokeWidth="3" />
        <text x="64" y="39" textAnchor="middle" fontSize="25" fontWeight="700" letterSpacing="4" fill="#1D7045" stroke="none">
          PAID
        </text>
      </g>
    </svg>
  );
}

// ============= PAPER =============

interface PaperProps {
  invoice: Invoice;
  customer: Customer;
  active: Region | null;
  isPaid: boolean;
  onPick: (region: Region) => void;
}

interface SpotProps {
  region: Region;
  label: string;
  active: Region | null;
  onPick: (region: Region) => void;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

/** A part of the paper that belongs to one field in the form. */
function Spot({region, label, active, onPick, xstyle, children}: SpotProps) {
  return (
    <button type="button" title={\`Edit \${label}\`} onClick={() => onPick(region)} {...stylex.props(s.region, xstyle, active === region && s.regionOn)}>
      {children}
    </button>
  );
}

function InvoicePaper({invoice, customer, active, isPaid, onPick}: PaperProps) {
  const totals = totalsOf(invoice);
  const link = {active, onPick};
  return (
    <article aria-label="Invoice preview" {...stylex.props(s.paper)}>
      <div {...stylex.props(s.paperTop)}>
        <span {...stylex.props(s.issuer)}>
          <StudioLogo size={30} />
          {ISSUER.name}
        </span>
        <Spot region="number" label="the invoice number" xstyle={s.paperNumber} {...link}>
          Invoice <span {...stylex.props(s.strong)}>{invoice.number || 'No number'}</span>
        </Spot>
      </div>

      <div {...stylex.props(s.hero, s.stampBox)}>
        <Spot region="dates" label="the dates" {...link}>
          <span {...stylex.props(s.block, s.heroAmount)}>{money(totals.due)}</span>
          <span {...stylex.props(s.block, s.heroDue)}>{invoice.due === invoice.issued ? 'Due on receipt' : \`Due \${longDate(invoice.due)}\`}</span>
        </Spot>
        {isPaid && <PaidStamp />}
      </div>

      <div {...stylex.props(s.parties)}>
        <Spot region="customer" label="the customer" {...link}>
          <span {...stylex.props(s.block, s.partyLabel)}>To</span>
          <span {...stylex.props(s.block, s.strong)}>{customer.name}</span>
          {[customer.contact, ...customer.address].map(line => (
            <span key={line} {...stylex.props(s.block, s.docText)}>
              {line}
            </span>
          ))}
        </Spot>
        <div {...stylex.props(s.party)}>
          <div {...stylex.props(s.partyLabel)}>From</div>
          <div {...stylex.props(s.strong)}>{ISSUER.name}</div>
          <div>{ISSUER.email}</div>
          {ISSUER.address.map(line => (
            <div key={line}>{line}</div>
          ))}
        </div>
      </div>

      <div {...stylex.props(s.docHead)}>
        <span>Issued {longDate(invoice.issued)}</span>
        <span {...stylex.props(s.end)}>Qty</span>
        <span {...stylex.props(s.end)}>Rate</span>
        <span {...stylex.props(s.end)}>Amount</span>
      </div>
      {invoice.items.map(item => (
        <div key={item.id} {...stylex.props(s.docItem)}>
          <Spot region={\`item-\${item.id}\`} label="this item" xstyle={s.docLine} {...link}>
            <span {...stylex.props(s.docText, item.text.trim() === '' && s.paperQuiet)}>
              {item.text.trim() === '' ? 'New item' : item.text}
              <span {...stylex.props(s.narrow, s.num)}>
                {item.qty || '0'} at {money(Math.round(toNumber(item.rate) * 100))}
              </span>
            </span>
            <span {...stylex.props(s.end, s.num, s.wide)}>{item.qty || '0'}</span>
            <span {...stylex.props(s.end, s.num, s.wide)}>{money(Math.round(toNumber(item.rate) * 100))}</span>
            <span {...stylex.props(s.end, s.num)}>{money(amountOf(item))}</span>
          </Spot>
        </div>
      ))}

      <div {...stylex.props(s.totals)}>
        <div {...stylex.props(s.totalRow, s.totalPad, s.paperQuiet)}>
          <span>Subtotal</span>
          <span>{money(totals.subtotal)}</span>
        </div>
        {totals.discount > 0 && (
          <Spot region="discount" label="the discount" xstyle={s.totalRow} {...link}>
            <span>Discount{invoice.discountKind === 'percent' ? \`, \${invoice.discount}%\` : ''}</span>
            <span>−{money(totals.discount)}</span>
          </Spot>
        )}
        {invoice.tax > 0 && (
          <Spot region="tax" label="the tax" xstyle={s.totalRow} {...link}>
            <span>Tax, {invoice.tax}%</span>
            <span>{money(totals.tax)}</span>
          </Spot>
        )}
        <div {...stylex.props(s.totalRow, s.totalDue)}>
          <span>Amount due</span>
          <span>{money(isPaid ? 0 : totals.due)}</span>
        </div>
      </div>

      <div {...stylex.props(s.foot)}>
        {invoice.note.trim() !== '' && (
          <Spot region="note" label="the note" xstyle={s.note} {...link}>
            {invoice.note}
          </Spot>
        )}
        <div {...stylex.props(s.payBy)}>
          Pay by bank transfer to {ISSUER.name}. {ISSUER.bank}. Use {invoice.number || 'the invoice number'} as the reference.
        </div>
      </div>
    </article>
  );
}

function EmailPreview({invoice, customer}: {invoice: Invoice; customer: Customer}) {
  const {due} = totalsOf(invoice);
  return (
    <article aria-label="Email preview" {...stylex.props(s.paper, s.email)}>
      <div {...stylex.props(s.mailHead)}>
        <p {...stylex.props(s.mailSubject)}>
          Invoice {invoice.number} from {ISSUER.name}
        </p>
        <span {...stylex.props(s.paperQuiet)}>
          {ISSUER.email} to {customer.email}
        </span>
      </div>
      <div {...stylex.props(s.mailBody)}>
        <p {...stylex.props(s.mailText)}>Hi {customer.contact.split(' ')[0]},</p>
        {invoice.note.trim() !== '' && <p {...stylex.props(s.mailText, s.note)}>{invoice.note}</p>}
        <div {...stylex.props(s.mailCard)}>
          <StudioLogo size={28} />
          <div>
            <div {...stylex.props(s.heroAmount)}>{money(due)}</div>
            <div {...stylex.props(s.paperQuiet)}>{invoice.due === invoice.issued ? 'Due on receipt' : \`Due \${longDate(invoice.due)}\`}</div>
          </div>
          <span {...stylex.props(s.mailPay)}>View and pay</span>
        </div>
        <p {...stylex.props(s.mailText)}>
          Thank you,
          <br />
          {ISSUER.name}
        </p>
      </div>
    </article>
  );
}

// ============= LINE ITEMS =============

interface ItemTableProps {
  items: LineItem[];
  problems: Problem[];
  onChange: (id: number, patch: Partial<LineItem>) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
}

function ItemTable({items, problems, onChange, onAdd, onRemove}: ItemTableProps) {
  return (
    <div {...stylex.props(s.table)}>
      <div aria-hidden="true" {...stylex.props(s.tableHead, s.cols)}>
        <span {...stylex.props(s.headCell)}>Item</span>
        <span {...stylex.props(s.headNumber)}>Qty</span>
        <span {...stylex.props(s.headNumber)}>Rate</span>
        <span {...stylex.props(s.headNumber)}>Amount</span>
      </div>
      {items.map((item, index) => {
        const region: Region = \`item-\${item.id}\`;
        const hasProblem = problems.some(problem => problem.region === region);
        return (
          <div key={item.id} data-field={region} role="group" aria-label={\`Item \${index + 1}\`} {...stylex.props(s.line, hasProblem && s.lineBad)}>
            <input
              aria-label="Description"
              aria-invalid={hasProblem}
              placeholder="What did you do?"
              value={item.text}
              onChange={event => onChange(item.id, {text: event.target.value})}
              onKeyDown={event => {
                if (event.key === 'Enter' && index === items.length - 1) onAdd();
              }}
              {...stylex.props(s.cell, s.cellText)}
            />
            <input aria-label="Quantity" inputMode="decimal" placeholder="1" value={item.qty} onChange={event => onChange(item.id, {qty: event.target.value.replace(/[^\\d.]/g, '')})} {...stylex.props(s.cell, s.cellNumber)} />
            <input aria-label="Rate" inputMode="decimal" placeholder="0.00" value={item.rate} onChange={event => onChange(item.id, {rate: event.target.value.replace(/[^\\d.,]/g, '')})} onBlur={() => {
              const tidy = tidyRate(item.rate);
              if (tidy !== item.rate) onChange(item.id, {rate: tidy});
            }} {...stylex.props(s.cell, s.cellNumber)} />
            <span {...stylex.props(s.lineAmount, s.num)}>{money(amountOf(item))}</span>
            <IconButton size="sm" variant="ghost" label={\`Remove \${item.text || 'item'}\`} icon={<Icon icon={XIcon} size="sm" color="secondary" />} isDisabled={items.length === 1} onClick={() => onRemove(item.id)} />
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

type Pane = 'edit' | 'preview';

export default function InvoiceBuilder() {
  const showToast = useToast();
  const isSplit = useMediaQuery('(min-width: 1200px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const formRef = useRef<HTMLDivElement>(null);

  const [invoice, setInvoice] = useState(FIRST);
  const [pane, setPane] = useState<Pane>('edit');
  const [view, setView] = useState('invoice');
  const [active, setActive] = useState<Region | null>(null);
  const [isChecked, setIsChecked] = useState(false);
  const [isSending, setIsSending] = useState(false);
  /** The invoice as last sent. Compared with the live one to spot edits. */
  const [sentCopy, setSentCopy] = useState<{invoice: Invoice; to: string} | null>(null);
  const [isPaid, setIsPaid] = useState(false);

  const customer = CUSTOMERS.find(item => item.id === invoice.customer) ?? CUSTOMERS[0];
  const totals = useMemo(() => totalsOf(invoice), [invoice]);
  const found = problemsOf(invoice);
  const problems = isChecked ? found : [];
  const problemIn = (region: Region) => problems.find(problem => problem.region === region)?.text;
  const isEdited = sentCopy != null && sentCopy.invoice !== invoice;

  const change = (patch: Partial<Invoice>) => setInvoice(current => ({...current, ...patch}));

  /** Puts the cursor in the field behind a part of the paper. */
  const focusField = (region: Region) => {
    setPane('edit');
    setActive(region);
    // On small screens the form mounts first.
    requestAnimationFrame(() => {
      const field = formRef.current?.querySelector<HTMLElement>(\`[data-field="\${region}"]\`);
      field?.querySelector<HTMLElement>('input, textarea, button')?.focus();
      field?.scrollIntoView({block: 'nearest'});
    });
  };

  const addItem = (text = '', rate = '') => {
    const id = Math.max(0, ...invoice.items.map(item => item.id)) + 1;
    change({items: [...invoice.items, {id, text, qty: '1', rate}]});
    focusField(\`item-\${id}\`);
  };
  const removeItem = (id: number) => {
    const before = invoice.items;
    const gone = before.find(item => item.id === id);
    change({items: before.filter(item => item.id !== id)});
    const dismiss = showToast({
      body: \`Removed \${gone?.text.trim() || 'the empty item'}\`,
      uniqueID: 'remove',
      endContent: (
        <Button
          size="sm"
          variant="ghost"
          label="Undo"
          onClick={() => {
            change({items: before});
            dismiss();
          }}
        />
      ),
    });
  };

  const trySend = () => {
    setIsChecked(true);
    if (found.length > 0) {
      focusField(found[0].region);
      return;
    }
    setIsSending(true);
  };

  const status = isPaid
    ? 'Paid'
    : sentCopy == null
      ? 'Draft'
      : isEdited
        ? 'Changed since you sent it'
        : \`Sent to \${sentCopy.to}\`;

  const form = (
    <div
      ref={formRef}
      onFocus={event => {
        const field = (event.target as HTMLElement).closest<HTMLElement>('[data-field]');
        setActive((field?.dataset.field as Region | undefined) ?? null);
      }}
      onBlur={() => setActive(null)}
      {...stylex.props(s.form)}>
      <section {...stylex.props(s.section)}>
        <div data-field="customer">
          <Selector
            label="Customer"
            hasSearch
            searchPlaceholder="Search customers"
            options={CUSTOMERS.map(item => ({value: item.id, label: item.name, description: item.email}))}
            value={invoice.customer}
            onChange={value => change({customer: value})}
          />
        </div>
        <div {...stylex.props(s.dates)}>
          <div data-field="number" {...stylex.props(s.number)}>
            <TextInput
              label="Number"
              value={invoice.number}
              onChange={number => change({number})}
              status={problemIn('number') == null ? undefined : {type: 'error', message: problemIn('number')}}
            />
          </div>
          <div data-field="dates">
            <DateInput
              label="Issued"
              width="100%"
              value={invoice.issued as ISODateString}
              onChange={value => {
                if (value == null) return;
                change({issued: value, due: invoice.terms === 'custom' ? invoice.due : addDays(value, Number(invoice.terms))});
              }}
            />
          </div>
          <div data-field="dates">
            <Selector
              label="Terms"
              options={TERMS}
              value={invoice.terms}
              onChange={terms => change({terms, due: terms === 'custom' ? invoice.due : addDays(invoice.issued, Number(terms))})}
            />
          </div>
        </div>
        {invoice.terms === 'custom' && (
          <div data-field="dates">
            <DateInput
              label="Due"
              width="100%"
              value={invoice.due as ISODateString}
              onChange={value => value != null && change({due: value})}
              status={problemIn('dates') == null ? undefined : {type: 'error', message: problemIn('dates')}}
            />
          </div>
        )}
      </section>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            Items
          </Heading>
          <span {...stylex.props(s.quiet, s.num)}>{money(totals.subtotal)}</span>
        </div>
        <ItemTable
          items={invoice.items}
          problems={problems}
          onChange={(id, patch) => change({items: invoice.items.map(item => (item.id === id ? {...item, ...patch} : item))})}
          onAdd={() => addItem()}
          onRemove={removeItem}
        />
        {problems
          .filter(problem => problem.region.startsWith('item-'))
          .slice(0, 1)
          .map(problem => (
            <div key={problem.region} role="alert" {...stylex.props(s.bad)}>
              {problem.text}
            </div>
          ))}
        <div {...stylex.props(s.tableActions)}>
          <Button label="Add item" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => addItem()} />
          <DropdownMenu
            button={{label: 'Saved items', variant: 'ghost'}}
            items={SAVED_ITEMS.map(item => ({
              label: item.text,
              description: money(toNumber(item.rate) * 100),
              onClick: () => addItem(item.text, item.rate),
            }))}
          />
        </div>
      </section>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.two)}>
          <div data-field="discount" {...stylex.props(s.withUnit)}>
            <div {...stylex.props(s.fill)}>
              <NumberInput label="Discount" min={0} max={invoice.discountKind === 'percent' ? 100 : null} value={invoice.discount} onChange={discount => change({discount})} />
            </div>
            <SegmentedControl label="Discount type" value={invoice.discountKind} onChange={kind => change({discountKind: kind as Invoice['discountKind']})}>
              <SegmentedControlItem value="percent" label="%" />
              <SegmentedControlItem value="fixed" label="$" />
            </SegmentedControl>
          </div>
          <div data-field="tax">
            <NumberInput label="Tax" units="%" min={0} max={40} step={0.1} value={invoice.tax} onChange={tax => change({tax})} />
          </div>
        </div>
      </section>

      <section {...stylex.props(s.section)}>
        <div data-field="note">
          <TextArea label="Note" rows={3} placeholder="Add a thank you or a payment detail" value={invoice.note} onChange={note => change({note})} />
        </div>
        <div>
          <div {...stylex.props(s.quiet)} style={{marginBlockEnd: 8}}>
            Color
          </div>
          <div role="radiogroup" aria-label="Color" {...stylex.props(s.inks)}>
            {INKS.map(ink => {
              const isOn = invoice.ink === ink.hex;
              return (
                <button key={ink.id} type="button" role="radio" aria-checked={isOn} aria-label={ink.name} title={ink.name} onClick={() => change({ink: ink.hex})} {...stylex.props(s.ink)} style={{backgroundColor: ink.hex}}>
                  {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );

  const preview = (
    <div {...stylex.props(s.desk)}>
      <div {...stylex.props(s.noPrint)}>
        <SegmentedControl label="Preview" size="sm" value={view} onChange={setView}>
          <SegmentedControlItem value="invoice" label="Invoice" />
          <SegmentedControlItem value="email" label="Email" />
        </SegmentedControl>
      </div>
      {view === 'invoice' ? (
        <InvoicePaper invoice={invoice} customer={customer} active={active} isPaid={isPaid} onPick={focusField} />
      ) : (
        <EmailPreview invoice={invoice} customer={customer} />
      )}
    </div>
  );

  return (
    <div style={{...theme, '--ib-ink': invoice.ink} as CSSProperties} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider xstyle={s.noPrint}>
            <div {...stylex.props(s.header)}>
              <BuilderMark />
              <div {...stylex.props(s.titles)}>
                <Heading level={1} xstyle={s.title}>
                  {invoice.number.trim() || 'New invoice'}
                </Heading>
                <div role="status" {...stylex.props(s.status, isPaid && s.good)}>
                  {status}
                </div>
              </div>
              {!isSplit && (
                <div {...stylex.props(s.paneSwitch)}>
                  <SegmentedControl label="Pane" size="sm" layout={isPhone ? 'fill' : 'hug'} value={pane} onChange={value => setPane(value as Pane)}>
                    <SegmentedControlItem value="edit" label="Edit" />
                    <SegmentedControlItem value="preview" label="Preview" />
                  </SegmentedControl>
                </div>
              )}
              <Button
                label="Print"
                isIconOnly={isPhone}
                icon={<Icon icon={PrinterIcon} size="sm" color="inherit" />}
                onClick={() => {
                  setPane('preview');
                  setView('invoice');
                  requestAnimationFrame(() => window.print());
                }}
              />
              {sentCopy != null && !isEdited ? (
                <Button variant={isPaid ? 'secondary' : 'primary'} label={isPaid ? 'Mark as unpaid' : 'Mark as paid'} onClick={() => setIsPaid(!isPaid)} />
              ) : (
                <Button variant="primary" label={sentCopy == null ? 'Send' : 'Send again'} icon={<Icon icon={SendIcon} size="sm" color="inherit" />} onClick={trySend} />
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isSplit ? (
            <LayoutPanel width={540} padding={0} hasDivider label="Invoice details" xstyle={s.noPrint}>
              {form}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              <div {...stylex.props(s.scroll)}>{isSplit || pane === 'preview' ? preview : form}</div>
              {!isSplit && pane === 'edit' && (
                <div {...stylex.props(s.dueBar)}>
                  <span {...stylex.props(s.quiet)}>Amount due</span>
                  <span {...stylex.props(s.dueAmount, s.num)}>{money(totals.due)}</span>
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />
      <Dialog isOpen={isSending} onOpenChange={setIsSending} purpose="form" width={440} padding={5} aria-label="Send invoice">
        <SendInvoice
          key={customer.id}
          customer={customer}
          due={totals.due}
          dueDate={invoice.due}
          onClose={() => setIsSending(false)}
          onSend={to => {
            setSentCopy({invoice, to});
            setIsPaid(false);
            setIsSending(false);
            showToast({body: \`Sent \${invoice.number} to \${to}\`, uniqueID: 'sent'});
          }}
        />
      </Dialog>
    </div>
  );
}

// ============= SEND =============

interface SendInvoiceProps {
  customer: Customer;
  due: number;
  dueDate: string;
  onClose: () => void;
  onSend: (to: string) => void;
}

function SendInvoice({customer, due, dueDate, onClose, onSend}: SendInvoiceProps) {
  const [to, setTo] = useState(customer.email);
  const [hasReminder, setHasReminder] = useState(true);
  const [isChecked, setIsChecked] = useState(false);
  const isValid = /^\\S+@\\S+\\.\\S+$/.test(to.trim());
  const submit = () => {
    if (isValid) onSend(to.trim());
    else setIsChecked(true);
  };
  return (
    <>
      <DialogHeader style={{margin: '-20px -20px 0'}} title="Send invoice" onOpenChange={onClose} />
      <div {...stylex.props(s.dialog)}>
        <div>
          <div {...stylex.props(s.dialogTotal)}>{money(due)}</div>
          <div {...stylex.props(s.quiet)}>
            {customer.name}, due {longDate(dueDate)}
          </div>
        </div>
        <TextInput
          type="email"
          label="To"
          value={to}
          onChange={setTo}
          onEnter={submit}
          status={isChecked && !isValid ? {type: 'error', message: 'Enter an email address'} : undefined}
        />
        <Switch label="Remind them 3 days before it is due" value={hasReminder} onChange={setHasReminder} />
        <div {...stylex.props(s.dialogEnd)}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button variant="primary" label="Send" onClick={submit} />
        </div>
      </div>
    </>
  );
}
`;export{e as default};