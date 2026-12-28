var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Contractor Pay: approve what contractors billed, then pay everyone at once.
 *
 * Frame: LayoutHeader 56 (mark, view switch, search) | LayoutContent (invoices
 * grouped by what they need, or the tax form ledger) | LayoutPanel end 368
 * (the July 15 batch as a running receipt, one line per currency).
 *
 * Approving an invoice moves its row down into the batch and adds it to the
 * receipt. A missing or expired tax form keeps an invoice on hold until the
 * form arrives. The tax form ledger tracks who gets a 1099 this year.
 *
 * Responsive contract:
 * - >=1120px: queue with the batch panel.
 * - <1120px: the batch folds into a bottom bar and opens as a sheet.
 * - <760px: rows drop the tax form column and stack the action under the name.
 *
 * Fixture policy: fixed July 2026 invoices and rates, no clocks, no network.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ChevronDownIcon, ChevronUpIcon, FileCheckIcon, FileWarningIcon, SearchIcon} from 'lucide-react';

// ============= DATA =============

type Currency = 'USD' | 'EUR' | 'BRL' | 'INR' | 'CAD' | 'GBP';
type Country = 'US' | 'PT' | 'BR' | 'IN' | 'CA' | 'GB';
type Stage = 'review' | 'hold' | 'batch' | 'returned';
type FormState = 'filed' | 'missing' | 'expired' | 'asked';

const COUNTRY: Record<Country, {name: string; currency: Currency; rail: string; lands: string}> = {
  US: {name: 'United States', currency: 'USD', rail: 'ACH', lands: 'Wednesday, July 15'},
  PT: {name: 'Portugal', currency: 'EUR', rail: 'SEPA', lands: 'Wednesday, July 15'},
  BR: {name: 'Brazil', currency: 'BRL', rail: 'Pix', lands: 'Monday, July 13'},
  IN: {name: 'India', currency: 'INR', rail: 'NEFT', lands: 'Tuesday, July 14'},
  CA: {name: 'Canada', currency: 'CAD', rail: 'EFT', lands: 'Thursday, July 16'},
  GB: {name: 'United Kingdom', currency: 'GBP', rail: 'Faster Payments', lands: 'Monday, July 13'},
};

/** US dollars for one unit. */
const RATE: Record<Currency, number> = {USD: 1, EUR: 1.1712, BRL: 0.1824, INR: 0.01164, CAD: 0.7308, GBP: 1.3465};

/** Since 2026 a US contractor gets a 1099-NEC at $2,000 a year. */
const LIMIT_1099 = 2000;
const BALANCE = 186204.18;

interface Line {
  what: string;
  /** Hours, when the work is billed by the hour. */
  hours?: number;
  rate: number;
}

interface Contractor {
  id: string;
  name: string;
  job: string;
  country: Country;
  invoice: string;
  lines: Line[];
  /** Hours the contract allows this month. */
  agreed?: number;
  form: FormState;
  goodUntil: string;
  /** Dollars paid January through June. */
  ytd: number;
  stage: Stage;
  account: string;
}

const START: Contractor[] = [
  {id: 'ines', name: 'Inês Carvalho', job: 'Brand design', country: 'PT', invoice: 'IC-0714', agreed: 80, lines: [{what: 'Launch campaign', hours: 62, rate: 65}, {what: 'Sales deck refresh', hours: 32, rate: 65}], form: 'filed', goodUntil: 'December 2028', ytd: 31840, stage: 'review', account: 'Millennium 0091'},
  {id: 'marcus', name: 'Marcus Webb', job: 'Security review', country: 'US', invoice: '2026-19', lines: [{what: 'Q3 penetration test', rate: 9500}], form: 'filed', goodUntil: 'No end date', ytd: 9500, stage: 'review', account: 'Chase 7720'},
  {id: 'rafael', name: 'Rafael Moura', job: 'Android engineering', country: 'BR', invoice: 'NF-318', agreed: 160, lines: [{what: 'Offline sync', hours: 118, rate: 210}, {what: 'Crash fixes', hours: 34, rate: 210}], form: 'filed', goodUntil: 'December 2027', ytd: 34910, stage: 'review', account: 'Pix, email key'},
  {id: 'joy', name: 'Joy Adeyemi', job: 'Copywriting', country: 'US', invoice: 'JA-06', lines: [{what: 'Help center, 12 articles', rate: 1500}], form: 'filed', goodUntil: 'No end date', ytd: 0, stage: 'review', account: 'Ally 2206'},
  {id: 'ananya', name: 'Ananya Rao', job: 'Data labeling lead', country: 'IN', invoice: 'AR/26/07', lines: [{what: 'July retainer', rate: 183000}], form: 'missing', goodUntil: '', ytd: 0, stage: 'hold', account: 'HDFC 5514'},
  {id: 'owen', name: 'Owen Pritchard', job: 'Field research', country: 'GB', invoice: 'OP-0088', lines: [{what: 'Leeds interviews', rate: 2400}, {what: 'Travel', rate: 186}], form: 'expired', goodUntil: 'June 2026', ytd: 6120, stage: 'hold', account: 'Monzo 3391'},
  {id: 'tomas', name: 'Tomás Figueira', job: 'Site reliability', country: 'PT', invoice: 'TF-22', agreed: 120, lines: [{what: 'On-call and upgrades', hours: 116, rate: 78}], form: 'filed', goodUntil: 'December 2027', ytd: 54230, stage: 'batch', account: 'Novo Banco 6108'},
  {id: 'dev', name: 'Dev Malhotra', job: 'iOS engineering', country: 'IN', invoice: 'DM-114', agreed: 160, lines: [{what: 'Camera module', hours: 152, rate: 2100}], form: 'filed', goodUntil: 'December 2026', ytd: 21480, stage: 'batch', account: 'ICICI 0847'},
  {id: 'claire', name: 'Claire Bouchard', job: 'French translation', country: 'CA', invoice: 'CB-41', lines: [{what: '38,000 words', rate: 5320}], form: 'filed', goodUntil: 'December 2028', ytd: 15660, stage: 'batch', account: 'Desjardins 1175'},
  {id: 'lena', name: 'Lena Fischer', job: 'Motion design', country: 'US', invoice: 'LF-2607', agreed: 60, lines: [{what: 'Product tour', hours: 44, rate: 110}], form: 'filed', goodUntil: 'No end date', ytd: 27390, stage: 'batch', account: 'Mercury 9034'},
  {id: 'bruno', name: 'Bruno Teixeira', job: 'QA testing', country: 'BR', invoice: 'NF-0052', agreed: 120, lines: [{what: 'Regression pass 7.4', hours: 96, rate: 95}], form: 'filed', goodUntil: 'December 2028', ytd: 9870, stage: 'batch', account: 'Pix, phone key'},
];

// ============= MATH =============

const localOf = (c: Contractor) => c.lines.reduce((sum, l) => sum + (l.hours ?? 1) * l.rate, 0);
const currencyOf = (c: Contractor) => COUNTRY[c.country].currency;
const dollarsOf = (c: Contractor) => Math.round(localOf(c) * RATE[currencyOf(c)] * 100) / 100;
const hoursOf = (c: Contractor) => c.lines.reduce((sum, l) => sum + (l.hours ?? 0), 0);
const overBy = (c: Contractor) => (c.agreed ? Math.max(0, hoursOf(c) - c.agreed) : 0);
const isUS = (c: Contractor) => c.country === 'US';
const formName = (c: Contractor) => (isUS(c) ? 'W-9' : 'W-8BEN');
const first = (c: Contractor) => c.name.split(' ')[0];

function money(n: number, currency: Currency, digits = 2): string {
  return new Intl.NumberFormat('en-US', {style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits}).format(n);
}
const people = (n: number) => \`\${n} \${n === 1 ? 'person' : 'people'}\`;

// ============= STYLES =============

const NARROW = '@media (max-width: 759px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const riseIn = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}, paddingBlock: {default: 0, [NARROW]: 10}, flexWrap: 'wrap', rowGap: 10},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  views: {marginInlineStart: 'auto'},
  search: {width: {default: 220, [NARROW]: '100%'}},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  frame: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
  page: {maxWidth: 940, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: {default: '28px 48px', [NARROW]: '20px 32px'}, display: 'flex', flexDirection: 'column', gap: 28},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  lead: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', maxWidth: 560},

  // ---- groups and rows ----
  group: {display: 'flex', flexDirection: 'column', gap: 10},
  groupHead: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32},
  groupName: {margin: 0, whiteSpace: 'nowrap', fontSize: 16, lineHeight: '24px', fontWeight: 600},
  count: {fontSize: 15, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', overflow: 'hidden'},
  item: {borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', animationName: {default: riseIn, [CALM]: 'none'}, animationDuration: '.25s'},
  row: {position: 'relative', display: 'flex', alignItems: 'center', gap: 12, paddingInlineEnd: 16, rowGap: 0, flexWrap: {default: 'nowrap', [NARROW]: 'wrap'}, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  rowMain: {
    flex: 1,
    minWidth: 0,
    display: 'grid',
    gridTemplateColumns: {default: '36px minmax(0, 1fr) 148px 116px 16px', [NARROW]: '36px minmax(0, 1fr) auto 16px'},
    alignItems: 'center',
    columnGap: 12,
    minHeight: 64,
    paddingInlineStart: 16,
    paddingBlock: 8,
    border: 'none',
    background: 'none',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  face: {position: 'relative', width: 36, height: 36},
  flag: {position: 'absolute', insetInlineEnd: -4, insetBlockEnd: -3, width: 16, height: 16, borderRadius: 8, boxShadow: '0 0 0 2px var(--color-background-surface)'},
  flagInline: {width: 18, height: 18, borderRadius: 9, flexShrink: 0},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  name: {fontSize: 15, lineHeight: '21px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  formCol: {display: {default: 'flex', [NARROW]: 'none'}, flexDirection: 'column'},
  formLine: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, lineHeight: '21px'},
  warn: {color: 'var(--cp-warn)'},
  good: {color: 'var(--color-accent)'},
  amount: {textAlign: 'end', display: 'flex', flexDirection: 'column'},
  amountBig: {fontSize: 15, lineHeight: '21px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  chev: {display: 'grid', color: 'var(--color-text-secondary)', transition: {default: 'transform .2s', [CALM]: 'none'}},
  chevOpen: {transform: 'rotate(180deg)'},
  act: {width: {default: 124, [NARROW]: '100%'}, display: 'flex', justifyContent: {default: 'flex-end', [NARROW]: 'flex-start'}, paddingInlineStart: {default: 0, [NARROW]: 64}, paddingBlockEnd: {default: 0, [NARROW]: 14}, flexShrink: 0},
  actLater: {display: {default: 'flex', [NARROW]: 'none'}},

  // ---- opened invoice ----
  open: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.25fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 32, [NARROW]: 20}, paddingInline: {default: '64px 20px', [NARROW]: '16px 16px'}, paddingBlock: '6px 20px'},
  lineRow: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, fontSize: 14, lineHeight: '20px', paddingBlock: 7, fontVariantNumeric: 'tabular-nums'},
  lineSum: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', marginBlockStart: 4, paddingBlockStart: 11, fontWeight: 600},
  hours: {display: 'flex', flexDirection: 'column', gap: 6, marginBlockStart: 14},
  track: {position: 'relative', height: 10, borderRadius: 5, backgroundColor: 'var(--cp-track)', display: 'flex', overflow: 'hidden'},
  fill: {display: 'block', height: '100%', backgroundColor: 'var(--color-accent)'},
  fillOver: {display: 'block', height: '100%', backgroundColor: 'var(--cp-over)', marginInlineStart: 2},
  facts: {display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', columnGap: 12, rowGap: 8, margin: 0, fontSize: 14, lineHeight: '20px', alignContent: 'start', paddingBlockStart: 7},
  dd: {margin: 0, fontVariantNumeric: 'tabular-nums'},
  openEnd: {gridColumn: '1 / -1', display: 'flex', gap: 8, flexWrap: 'wrap'},

  // ---- batch receipt ----
  batch: {display: 'flex', flexDirection: 'column', gap: 20, padding: 24},
  batchTight: {paddingBlockStart: 32},
  h2: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  total: {fontFamily: 'var(--font-family-heading)', fontSize: 42, lineHeight: '48px', fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  cents: {fontSize: 24, letterSpacing: '-0.02em', color: 'var(--color-text-secondary)'},
  ribbon: {display: 'flex', gap: 2, height: 14, borderRadius: 4, overflow: 'hidden', backgroundColor: 'var(--cp-track)'},
  seg: {display: 'block', transition: {default: 'flex-grow .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  pays: {display: 'flex', flexDirection: 'column'},
  pay: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', paddingBlock: 10, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  payName: {fontSize: 14, lineHeight: '20px', fontWeight: 500},
  from: {display: 'flex', flexDirection: 'column', gap: 6, padding: 14, borderRadius: 12, backgroundColor: 'var(--cp-tint)'},
  pair: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  sent: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 600},
  sentDot: {width: 28, height: 28, borderRadius: 14, display: 'grid', placeItems: 'center', backgroundColor: 'var(--color-accent)', color: 'var(--cp-on)', flexShrink: 0},

  bar: {display: 'flex', alignItems: 'center', gap: 12, paddingInline: 16, paddingBlock: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  barBtn: {display: 'flex', flexDirection: 'column', flex: 1, padding: 0, border: 'none', background: 'none', font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 6, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 4},
  barTotal: {display: 'flex', alignItems: 'center', gap: 4, fontSize: 18, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- tax forms ----
  tax: {display: 'grid', gridTemplateColumns: {default: '36px minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1.5fr) 100px', [NARROW]: '36px minmax(0, 1fr) auto'}, alignItems: 'center', columnGap: 16, rowGap: 6, minHeight: 60, paddingInline: 16, paddingBlock: 9},
  taxHead: {minHeight: 36, paddingBlock: 6, fontSize: 13, color: 'var(--color-text-secondary)', display: {default: 'grid', [NARROW]: 'none'}},
  wideOnly: {display: {default: 'flex', [NARROW]: 'none'}},
  meter: {display: 'flex', flexDirection: 'column', gap: 5, order: {default: 0, [NARROW]: 2}, gridColumn: {default: 'auto', [NARROW]: '2 / -1'}},
  meterTrack: {position: 'relative', height: 8, borderRadius: 4, backgroundColor: 'var(--cp-track)'},
  meterFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 4, backgroundColor: 'var(--color-accent)'},
  meterMark: {position: 'absolute', insetBlock: -3, width: 2, borderRadius: 1, backgroundColor: 'var(--color-text-primary)'},
  end: {textAlign: 'end'},
});

const ROOT = {
  '--color-accent': 'light-dark(#0B6B70, #6FD0D0)',
  '--cp-on': 'light-dark(#FFFFFF, #06282A)',
  '--cp-track': 'light-dark(#E1E9EA, #293334)',
  '--cp-tint': 'light-dark(#E2F1F0, #16302F)',
  '--cp-warn': 'light-dark(#93480A, #F3B56B)',
  '--cp-over': 'light-dark(#D9822B, #E9A254)',
  height: '100dvh',
} as CSSProperties;

const SEG_COLOR: Record<Country, string> = {
  US: 'light-dark(#0B6B70, #6FD0D0)',
  PT: 'light-dark(#3C9A97, #3F9C9A)',
  BR: 'light-dark(#D9822B, #E9A254)',
  IN: 'light-dark(#7FC0B8, #2A6B69)',
  CA: 'light-dark(#5A7485, #8FA9B8)',
  GB: 'light-dark(#A9BAC4, #5A6F7B)',
};

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <circle cx="8.5" cy="14" r="2.500" fill="var(--cp-on)" />
      <path d="M11 14h3.500c2.500 0 2-5 5.500-5M14.500 14c2.500 0 2 5 5.500 5M11 14h9" fill="none" stroke="var(--cp-on)" strokeWidth="1.800" strokeLinecap="round" />
    </svg>
  );
}

function Flag({country, isInline}: {country: Country; isInline?: boolean}) {
  const id = \`cp-flag-\${country}\`;
  return (
    <svg viewBox="0 0 18 18" role="img" aria-label={COUNTRY[country].name} {...stylex.props(isInline ? s.flagInline : s.flag)}>
      <clipPath id={id}><circle cx="9" cy="9" r="9" /></clipPath>
      <g clipPath={\`url(#\${id})\`}>
        {country === 'US' && (
          <>
            <path fill="#fff" d="M0 0h18v18H0z" />
            <path fill="#C8313E" d="M0 0h18v2.600H0zM0 5.200h18v2.600H0zM0 10.400h18V13H0zM0 15.600h18V18H0z" />
            <path fill="#2B4A8B" d="M0 0h9.500v7.800H0z" />
          </>
        )}
        {country === 'PT' && (
          <>
            <path fill="#C8313E" d="M0 0h18v18H0z" />
            <path fill="#1F7A44" d="M0 0h7v18H0z" />
            <circle cx="7" cy="9" r="2.800" fill="#F2C73B" />
          </>
        )}
        {country === 'BR' && (
          <>
            <path fill="#1F8A4C" d="M0 0h18v18H0z" />
            <path fill="#F2C73B" d="M9 3l7 6-7 6-7-6z" />
            <circle cx="9" cy="9" r="2.900" fill="#2B4A8B" />
          </>
        )}
        {country === 'IN' && (
          <>
            <path fill="#F0913A" d="M0 0h18v6H0z" />
            <path fill="#fff" d="M0 6h18v6H0z" />
            <path fill="#1F8A4C" d="M0 12h18v6H0z" />
            <circle cx="9" cy="9" r="2" fill="none" stroke="#2B4A8B" strokeWidth="1" />
          </>
        )}
        {country === 'CA' && (
          <>
            <path fill="#fff" d="M0 0h18v18H0z" />
            <path fill="#C8313E" d="M0 0h4.500v18H0zM13.500 0H18v18h-4.500zM9 4.500l1.200 2 1.600-.5-.5 2.400 1.200.9-2.300 1.400.1 2.300h-.7L9 12l-.6 1h-.7l.1-2.300L5.500 9.300l1.200-.9L6.200 6l1.600.5z" />
          </>
        )}
        {country === 'GB' && (
          <>
            <path fill="#2B4A8B" d="M0 0h18v18H0z" />
            <path stroke="#fff" strokeWidth="3.400" d="M0 0l18 18M18 0L0 18" />
            <path stroke="#fff" strokeWidth="5.600" d="M9 0v18M0 9h18" />
            <path stroke="#C8313E" strokeWidth="3" d="M9 0v18M0 9h18" />
          </>
        )}
      </g>
    </svg>
  );
}

function formStatus(c: Contractor): {text: string; note: string; isBad: boolean} {
  if (c.form === 'missing') return {text: 'No W-8BEN', note: 'Needed before we pay', isBad: true};
  if (c.form === 'expired') return {text: 'W-8BEN expired', note: \`Ran out \${c.goodUntil}\`, isBad: true};
  if (c.form === 'asked') return {text: 'W-8BEN asked', note: 'Emailed just now', isBad: true};
  return {text: formName(c), note: isUS(c) ? 'On file' : \`Good to \${c.goodUntil.replace('December', 'Dec')}\`, isBad: false};
}

interface Actions {
  approve: (id: string) => void;
  remove: (id: string) => void;
  sendBack: (id: string) => void;
  ask: (id: string) => void;
  fileForm: (id: string) => void;
}

function InvoiceRow({c, isOpen, isSent, onToggle, act}: {c: Contractor; isOpen: boolean; isSent: boolean; onToggle: () => void; act: Actions}) {
  const currency = currencyOf(c);
  const over = overBy(c);
  const form = formStatus(c);
  const hours = hoursOf(c);
  const scale = Math.max(hours, c.agreed ?? 1);
  const isBatchClosed = c.stage === 'batch' && !isOpen;
  const isReviewOpen = c.stage === 'review' && isOpen;
  const wasReturned = c.stage === 'returned';
  let sub = c.job;
  if (c.stage === 'review' && over > 0) sub = \`\${over} hours over contract\`;
  if (wasReturned) sub = \`Sent back to \${first(c)}\`;
  return (
    <div {...stylex.props(s.item)}>
      <div {...stylex.props(s.row)}>
        <button type="button" aria-expanded={isOpen} onClick={onToggle} {...stylex.props(s.rowMain)}>
          <span {...stylex.props(s.face)}><Avatar name={c.name} size={36} /><Flag country={c.country} /></span>
          <span {...stylex.props(s.stack)}>
            <span {...stylex.props(s.name)}>{c.name}</span>
            <span {...stylex.props(s.quiet, (over > 0 && c.stage === 'review') && s.warn)}>{sub}</span>
          </span>
          <span {...stylex.props(s.formCol)}>
            <span {...stylex.props(s.formLine, form.isBad && s.warn)}>
              <Icon icon={form.isBad ? FileWarningIcon : FileCheckIcon} size="sm" color={form.isBad ? 'inherit' : 'secondary'} />
              {form.text}
            </span>
            <span {...stylex.props(s.quiet)}>{form.note}</span>
          </span>
          <span {...stylex.props(s.amount)}>
            <span {...stylex.props(s.amountBig)}>{money(localOf(c), currency)}</span>
            {currency !== 'USD' && <span {...stylex.props(s.quiet, s.num)}>{money(dollarsOf(c), 'USD')}</span>}
          </span>
          <span {...stylex.props(s.chev, isOpen && s.chevOpen)}><Icon icon={ChevronDownIcon} size="sm" color="inherit" /></span>
        </button>
        {!isSent && (
          <span {...stylex.props(s.act, (isBatchClosed || isReviewOpen) && s.actLater)}>
            {c.stage === 'review' && !isOpen && <Button label="Approve" aria-label={\`Approve \${c.name}\`} variant="secondary" onClick={() => act.approve(c.id)} />}
            {c.stage === 'batch' && <Button label="Remove" aria-label={\`Remove \${c.name}\`} variant="ghost" onClick={() => act.remove(c.id)} />}
            {c.stage === 'hold' && (c.form === 'asked'
              ? <Button label="Add form" aria-label={\`Add the form from \${c.name}\`} variant="secondary" onClick={() => act.fileForm(c.id)} />
              : <Button label="Ask for form" aria-label={\`Ask \${c.name} for a form\`} variant="secondary" onClick={() => act.ask(c.id)} />)}
            {wasReturned && <Button label="Undo" variant="ghost" onClick={() => act.remove(c.id)} />}
          </span>
        )}
      </div>
      {isOpen && (
        <div {...stylex.props(s.open)}>
          <div>
            {c.lines.map(l => (
              <div key={l.what} {...stylex.props(s.lineRow)}>
                <span>{l.what}{l.hours ? <span {...stylex.props(s.quiet)}>{\`\\u2002\${l.hours} h × \${money(l.rate, currency, 0)}\`}</span> : null}</span>
                <span>{money((l.hours ?? 1) * l.rate, currency)}</span>
              </div>
            ))}
            <div {...stylex.props(s.lineRow, s.lineSum)}><span>Invoice {c.invoice}</span><span>{money(localOf(c), currency)}</span></div>
            {c.agreed && (
              <div {...stylex.props(s.hours)}>
                <div {...stylex.props(s.track)}>
                  <span {...stylex.props(s.fill)} style={{width: \`\${(Math.min(hours, c.agreed) / scale) * 100}%\`}} />
                  {over > 0 && <span {...stylex.props(s.fillOver)} style={{width: \`\${(over / scale) * 100}%\`}} />}
                </div>
                <span {...stylex.props(s.quiet, s.num)}>{over > 0 ? \`\${hours} hours billed, \${c.agreed} in the contract\` : \`\${hours} of \${c.agreed} contract hours\`}</span>
              </div>
            )}
          </div>
          <dl {...stylex.props(s.facts)}>
            <dt {...stylex.props(s.quiet)}>Paid to</dt><dd {...stylex.props(s.dd)}>{c.account}</dd>
            <dt {...stylex.props(s.quiet)}>Sent by</dt><dd {...stylex.props(s.dd)}>{COUNTRY[c.country].rail}</dd>
            <dt {...stylex.props(s.quiet)}>Tax form</dt><dd {...stylex.props(s.dd)}>{form.isBad ? form.text : \`\${formName(c)}, on file\`}</dd>
            <dt {...stylex.props(s.quiet)}>This year</dt><dd {...stylex.props(s.dd)}>{money(c.ytd, 'USD', 0)} before this</dd>
          </dl>
          {c.stage === 'review' && !isSent && (
            <div {...stylex.props(s.openEnd)}>
              <Button label={over > 0 ? \`Approve all \${hours} hours\` : 'Approve'} variant="primary" onClick={() => act.approve(c.id)} />
              <Button label="Send back" variant="ghost" onClick={() => act.sendBack(c.id)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Batch({rows, isSent, onPay, isSheet}: {rows: Contractor[]; isSent: boolean; onPay: () => void; isSheet?: boolean}) {
  const total = rows.reduce((sum, c) => sum + dollarsOf(c), 0);
  const [whole, cents] = money(total, 'USD').split('.');
  const countries = (Object.keys(COUNTRY) as Country[])
    .map(country => {
      const mine = rows.filter(c => c.country === country);
      return {country, n: mine.length, local: mine.reduce((sum, c) => sum + localOf(c), 0), dollars: mine.reduce((sum, c) => sum + dollarsOf(c), 0)};
    })
    .filter(p => p.n > 0)
    .sort((a, b) => b.dollars - a.dollars);
  return (
    <div {...stylex.props(s.batch, isSheet && s.batchTight)}>
      <div>
        <h2 {...stylex.props(s.h2)}>{isSent ? 'Sent today' : 'July 15 batch'}</h2>
        <div {...stylex.props(s.total)} aria-live="polite">{whole}<span {...stylex.props(s.cents)}>.{cents}</span></div>
        <div {...stylex.props(s.quiet)}>{rows.length === 0 ? 'Approve an invoice to start the batch' : \`to \${people(rows.length)} in \${countries.length} \${countries.length === 1 ? 'country' : 'countries'}\`}</div>
      </div>
      {rows.length > 0 && (
        <>
          <div {...stylex.props(s.ribbon)} role="img" aria-label="Share of the batch by country">
            {countries.map(p => <span key={p.country} {...stylex.props(s.seg)} style={{flexGrow: p.dollars, backgroundColor: SEG_COLOR[p.country]}} />)}
          </div>
          <div {...stylex.props(s.pays)}>
            {countries.map(p => {
              const {name, currency, rail, lands} = COUNTRY[p.country];
              return (
                <div key={p.country} {...stylex.props(s.pay)}>
                  <Flag country={p.country} isInline />
                  <span {...stylex.props(s.stack)}>
                    <span {...stylex.props(s.payName)}>{name}</span>
                    <span {...stylex.props(s.quiet, s.num)}>{isSent ? \`Lands \${lands}\` : currency === 'USD' ? \`\${people(p.n)}, \${rail}\` : \`\${people(p.n)}, 1 \${currency} = $\${RATE[currency].toFixed(currency === 'INR' ? 5 : 4)}\`}</span>
                  </span>
                  <span {...stylex.props(s.amount)}>
                    <span {...stylex.props(s.payName, s.num)}>{money(p.local, currency)}</span>
                    {currency !== 'USD' && <span {...stylex.props(s.quiet, s.num)}>{money(p.dollars, 'USD')}</span>}
                  </span>
                </div>
              );
            })}
          </div>
          <div {...stylex.props(s.from)}>
            <div {...stylex.props(s.pair)}><span>Operating account</span><span>{money(BALANCE, 'USD')}</span></div>
            <div {...stylex.props(s.pair, s.strong)}><span>{isSent ? 'Left now' : 'Left after this'}</span><span>{money(BALANCE - total, 'USD')}</span></div>
          </div>
        </>
      )}
      {isSent ? (
        <div {...stylex.props(s.sent)} role="status"><span {...stylex.props(s.sentDot)}><Icon icon={CheckIcon} size="sm" color="inherit" /></span>Everyone got a receipt by email</div>
      ) : (
        <div>
          <Button label={rows.length === 0 ? 'Nothing to pay yet' : \`Pay \${people(rows.length)}\`} variant="primary" size="lg" width="100%" isDisabled={rows.length === 0} onClick={onPay} />
          {rows.length > 0 && <p {...stylex.props(s.quiet)} style={{margin: '10px 0 0', textAlign: 'center'}}>Exchange rates hold until 5 PM today</p>}
        </div>
      )}
    </div>
  );
}

function TaxForms({rows, isSent, act}: {rows: Contractor[]; isSent: boolean; act: Actions}) {
  const top = 60000;
  return (
    <div {...stylex.props(s.list)}>
      <div {...stylex.props(s.tax, s.taxHead)}><span /><span>Contractor</span><span>Tax form</span><span>Paid in 2026, mark at $2,000</span><span {...stylex.props(s.end)}>1099-NEC</span></div>
      {rows.map(c => {
        const paid = c.ytd + (isSent && c.stage === 'batch' ? dollarsOf(c) : 0);
        const form = formStatus(c);
        const canAsk = c.form === 'missing' || c.form === 'expired';
        const gets = isUS(c) && paid >= LIMIT_1099;
        return (
          <div key={c.id} {...stylex.props(s.item, s.tax)}>
            <span {...stylex.props(s.face)}><Avatar name={c.name} size={36} /><Flag country={c.country} /></span>
            <span {...stylex.props(s.stack)}>
              <span {...stylex.props(s.name)}>{c.name}</span>
              <span {...stylex.props(s.quiet)}>{COUNTRY[c.country].name}</span>
            </span>
            <span {...stylex.props(s.stack, s.wideOnly)}>
              <span {...stylex.props(s.formLine, form.isBad && s.warn)}>{form.text}</span>
              <span {...stylex.props(s.quiet)}>{form.note}</span>
            </span>
            <span {...stylex.props(s.meter)}>
              <span {...stylex.props(s.meterTrack)}>
                <span {...stylex.props(s.meterFill)} style={{width: \`\${(paid / top) * 100}%\`}} />
                {isUS(c) && <span {...stylex.props(s.meterMark)} style={{insetInlineStart: \`\${(LIMIT_1099 / top) * 100}%\`}} />}
              </span>
              <span {...stylex.props(s.quiet, s.num)}>{money(paid, 'USD', 0)}</span>
            </span>
            <span {...stylex.props(s.end)}>
              {canAsk ? (
                <Button label="Ask" aria-label={\`Ask \${c.name} for a form\`} size="sm" variant="secondary" onClick={() => act.ask(c.id)} />
              ) : c.form === 'asked' ? (
                <Button label="Add form" aria-label={\`Add the form from \${c.name}\`} size="sm" variant="secondary" onClick={() => act.fileForm(c.id)} />
              ) : (
                <span {...stylex.props(s.quiet, gets && s.good)}>{gets ? 'January 31' : isUS(c) ? 'Under $2,000' : 'Not needed'}</span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

const GROUPS: {id: string; name: string; stages: Stage[]}[] = [
  {id: 'review', name: 'Needs your approval', stages: ['review']},
  {id: 'hold', name: 'On hold', stages: ['hold', 'returned']},
  {id: 'batch', name: 'In the batch', stages: ['batch']},
];

export default function ContractorPayments() {
  const hasPanel = useMediaQuery('(min-width: 1120px)');
  const [rows, setRows] = useState(START);
  const [view, setView] = useState('invoices');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('ines');
  const [isAsking, setIsAsking] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const patch = (id: string, change: Partial<Contractor>) => setRows(prev => prev.map(c => (c.id === id ? {...c, ...change} : c)));
  const act: Actions = {
    approve: id => {
      patch(id, {stage: 'batch'});
      setOpenId(null);
    },
    remove: id => patch(id, {stage: 'review'}),
    sendBack: id => {
      patch(id, {stage: 'returned'});
      setOpenId(null);
    },
    ask: id => patch(id, {form: 'asked'}),
    fileForm: id => {
      const c = rows.find(r => r.id === id);
      patch(id, {form: 'filed', goodUntil: 'December 2029', stage: c?.stage === 'hold' ? 'review' : c?.stage});
    },
  };

  const needle = query.trim().toLowerCase();
  const shown = rows.filter(c => !needle || \`\${c.name} \${c.job} \${COUNTRY[c.country].name} \${c.invoice}\`.toLowerCase().includes(needle));
  const batch = rows.filter(c => c.stage === 'batch');
  const review = rows.filter(c => c.stage === 'review');
  const easy = review.filter(c => overBy(c) === 0);
  const total = batch.reduce((sum, c) => sum + dollarsOf(c), 0);
  const fast = [batch.some(c => c.country === 'BR') && 'Brazil', batch.some(c => c.country === 'GB') && 'the United Kingdom'].filter(Boolean);
  const badForms = rows.filter(c => c.form !== 'filed').length;
  const gets1099 = rows.filter(c => isUS(c) && c.ytd >= LIMIT_1099).length;

  let title = \`\${review.length} \${review.length === 1 ? 'invoice needs' : 'invoices need'} your approval\`;
  let lead = 'Approve them today and everyone gets paid by Thursday.';
  if (review.length === 1) lead = 'Approve it today to pay it with the others.';
  if (review.length === 0) title = 'Everything is approved';
  if (review.length === 0) lead = 'Pay the batch today and the money lands by Thursday.';
  if (isSent) {
    title = \`You paid \${people(batch.length)}\`;
    lead = \`\${money(total, 'USD')} left your operating account at 9:24 AM.\`;
  }
  if (view === 'forms') {
    title = 'Tax forms for 2026';
    lead = \`\${gets1099} contractors get a 1099 next January. \${badForms === 0 ? 'Every form is on file.' : \`\${badForms} \${badForms === 1 ? 'form is' : 'forms are'} still missing.\`}\`;
  }

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <span {...stylex.props(s.brand)}>Contractor pay</span>
              <div {...stylex.props(s.views)}>
                <SegmentedControl label="View" value={view} onChange={setView}>
                  <SegmentedControlItem value="invoices" label="Invoices" />
                  <SegmentedControlItem value="forms" label="Tax forms" />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput label="Search contractors" isLabelHidden placeholder="Name, country, invoice" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              <div {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.page)}>
                  <div>
                    <h1 {...stylex.props(s.title)}>{title}</h1>
                    <p {...stylex.props(s.lead)}>{lead}</p>
                  </div>
                  {shown.length === 0 && (
                    <EmptyState title={\`No one matches “\${query.trim()}”\`} description="Try a first name, a country or an invoice number." actions={<Button label="Clear search" variant="secondary" onClick={() => setQuery('')} />} />
                  )}
                  {shown.length > 0 && view === 'forms' && <TaxForms rows={shown} isSent={isSent} act={act} />}
                  {view === 'invoices' && GROUPS.map(g => {
                    const mine = shown.filter(c => g.stages.includes(c.stage));
                    if (mine.length === 0) return null;
                    return (
                      <section key={g.id} {...stylex.props(s.group)}>
                        <div {...stylex.props(s.groupHead)}>
                          <h2 {...stylex.props(s.groupName)}>{!isSent ? g.name : g.id === 'batch' ? 'Paid' : g.id === 'review' ? 'Waiting for the next batch' : g.name}</h2>
                          <span {...stylex.props(s.count)}>{mine.length}</span>
                          <span {...stylex.props(s.gap)} />
                          {g.id === 'review' && !isSent && !needle && easy.length > 1 && (
                            <Button label={hasPanel ? \`Approve the \${easy.length} that match\` : \`Approve \${easy.length}\`} variant="ghost" tooltip="These invoices match their contracts" onClick={() => setRows(prev => prev.map(c => (c.stage === 'review' && overBy(c) === 0 ? {...c, stage: 'batch'} : c)))} />
                          )}
                        </div>
                        <div {...stylex.props(s.list)}>
                          {mine.map(c => (
                            <InvoiceRow key={c.id} c={c} isOpen={openId === c.id} isSent={isSent} onToggle={() => setOpenId(openId === c.id ? null : c.id)} act={act} />
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
              {!hasPanel && (
                <div {...stylex.props(s.bar)}>
                  <button type="button" aria-label="Show the batch" onClick={() => setIsSheetOpen(true)} {...stylex.props(s.barBtn)}>
                    <span {...stylex.props(s.quiet)}>{isSent ? 'Sent today' : 'July 15 batch'}</span>
                    <span {...stylex.props(s.barTotal)}>{money(total, 'USD')}<Icon icon={ChevronUpIcon} size="sm" color="secondary" /></span>
                  </button>
                  <Button label={isSent ? 'Sent' : \`Pay \${people(batch.length)}\`} variant="primary" size="lg" isDisabled={isSent || batch.length === 0} onClick={() => setIsAsking(true)} />
                </div>
              )}
            </div>
            {!hasPanel && (
              <BottomSheet label="July 15 batch" padding={0} isOpen={isSheetOpen} onOpenChange={setIsSheetOpen}>
              <Batch rows={batch} isSent={isSent} isSheet onPay={() => { setIsSheetOpen(false); setIsAsking(true); }} />
            </BottomSheet>
            )}
            <AlertDialog
              isOpen={isAsking}
              onOpenChange={setIsAsking}
              title={\`Pay \${people(batch.length)}?\`}
              description={\`\${money(total, 'USD')} leaves your operating account now.\${fast.length > 0 ? \` Payments to \${fast.join(' and ')} land in minutes and can’t be called back.\` : ''}\`}
              cancelLabel="Not yet"
              actionLabel={\`Pay \${money(total, 'USD')}\`}
              actionVariant="primary"
              onAction={() => { setIsSent(true); setIsAsking(false); setOpenId(null); }}
            />
          </LayoutContent>
        }
        end={hasPanel ? (
          <LayoutPanel width={368} padding={0} hasDivider label="July 15 batch">
            <Batch rows={batch} isSent={isSent} onPay={() => setIsAsking(true)} />
          </LayoutPanel>
        ) : undefined}
      />
    </div>
  );
}
`;export{e as default};