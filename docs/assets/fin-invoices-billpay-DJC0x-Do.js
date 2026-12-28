var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Bills: read the invoice, check what the scanner read, code it, send it on.
 *
 * Frame: LayoutHeader 56 | LayoutPanel start 316 (cash going out by week, then
 * bills grouped by stage) | LayoutContent (the invoice itself, with a box over
 * every value the scanner read) | LayoutPanel end 392 (the same values as
 * fields, accounts, who approves, when to pay).
 *
 * Field and paper are linked both ways: pointing at a field lights its box,
 * clicking a box opens its field. A bill can only be sent on once every shaky
 * value is confirmed and every line has an account.
 *
 * Responsive contract:
 * - >=1200px: list, paper and fields side by side.
 * - 820-1199px: list beside one pane that switches between details and paper.
 * - <820px: list first, then the bill with the same switch and a way back.
 *
 * Fixture policy: fixed July 13, 2026 inbox, no clocks, no randomness, no network.
 */

import {useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, CheckIcon, SearchIcon} from 'lucide-react';

// ============= DATA =============

type Stage = 'review' | 'waiting' | 'scheduled' | 'paid';
type FieldId = 'number' | 'billed' | 'due' | 'po' | 'total';
type Method = 'ach' | 'wire' | 'check';
type Glyph = 'truck' | 'leaf' | 'bolt' | 'cloud' | 'bowl' | 'scale' | 'chair' | 'pipe';

const TODAY = 13;

const ACCOUNTS = [
  {value: '6100', label: '6100 Shipping'},
  {value: '6210', label: '6210 Office supplies'},
  {value: '6320', label: '6320 Software'},
  {value: '6450', label: '6450 Legal'},
  {value: '6500', label: '6500 Meals and events'},
  {value: '6610', label: '6610 Repairs'},
  {value: '7100', label: '7100 Utilities'},
  {value: '1540', label: '1540 Furniture'},
];

const PEOPLE = {maya: {name: 'Maya Ortiz', job: 'Operations'}, dana: {name: 'Dana Whitfield', job: 'Finance'}} as const;
type Person = keyof typeof PEOPLE;

interface BillLine {
  what: string;
  qty: string;
  amount: number;
  account?: string;
}

interface Bill {
  id: string;
  vendor: string;
  place: string;
  glyph: Glyph;
  color: string;
  number: string;
  /** Days counted from July 1. */
  billed: number;
  due: number;
  po?: string;
  /** How far the bill is over its purchase order. */
  poOver?: number;
  lines: BillLine[];
  tax: number;
  /** Values the scanner was not sure about. */
  unsure: FieldId[];
  /** Coffee on the paper, right over the due date. */
  hasStain?: boolean;
  discount?: {percent: number; by: number};
  stage: Stage;
  method: Method;
  payOn?: number;
  approvedBy: Person[];
}

const START: Bill[] = [
  {id: 'northwind', vendor: 'Northwind Freight', place: '88 Pier Road, Oakland CA', glyph: 'truck', color: '#1F4E8C', number: 'NF-20418', billed: 8, due: 38, po: 'PO-2231', poOver: 185, lines: [{what: 'Oakland to Reno, two pallets', qty: '2', amount: 6400, account: '6100'}, {what: 'Liftgate delivery', qty: '1', amount: 1240, account: '6100'}, {what: 'Fuel surcharge', qty: '1', amount: 185}], tax: 0, unsure: ['due'], hasStain: true, discount: {percent: 2, by: 20}, stage: 'review', method: 'ach', approvedBy: []},
  {id: 'pike', vendor: 'Pike & Sons Plumbing', place: '412 Alder St, San Francisco CA', glyph: 'pipe', color: '#8A4B1E', number: '7731', billed: 2, due: 10, lines: [{what: 'Kitchen leak, parts and labor', qty: '3 h', amount: 690, account: '6610'}], tax: 41.5, unsure: ['total'], stage: 'review', method: 'check', approvedBy: []},
  {id: 'orchard', vendor: 'Orchard Catering', place: '9 Mill Lane, Berkeley CA', glyph: 'bowl', color: '#A33B4A', number: 'OC-0619', billed: 11, due: 25, lines: [{what: 'Team lunch, 60 people', qty: '60', amount: 1380}, {what: 'Service and setup', qty: '1', amount: 240}], tax: 128.7, unsure: [], stage: 'review', method: 'ach', approvedBy: []},
  {id: 'fjord', vendor: 'Fjord Office', place: '1200 Harrison St, San Francisco CA', glyph: 'chair', color: '#2C6B57', number: 'INV-88124', billed: 9, due: 39, po: 'PO-2240', lines: [{what: 'Standing desks', qty: '12', amount: 8940, account: '1540'}, {what: 'Desk assembly', qty: '12', amount: 1080, account: '1540'}], tax: 804.6, unsure: ['number'], stage: 'review', method: 'ach', approvedBy: []},
  {id: 'tidewater', vendor: 'Tidewater Legal', place: '50 Beale St, San Francisco CA', glyph: 'scale', color: '#4A3F78', number: '26-1107', billed: 3, due: 18, lines: [{what: 'Lease review', qty: '14 h', amount: 7350, account: '6450'}], tax: 0, unsure: [], stage: 'waiting', method: 'ach', payOn: 18, approvedBy: []},
  {id: 'lumen', vendor: 'Lumen Cloud', place: 'Seattle WA', glyph: 'cloud', color: '#0E6E86', number: 'LC-556201', billed: 1, due: 31, lines: [{what: 'Hosting, June', qty: '1', amount: 11860, account: '6320'}, {what: 'Support plan', qty: '1', amount: 1200, account: '6320'}], tax: 0, unsure: [], stage: 'waiting', method: 'ach', payOn: 31, approvedBy: ['maya']},
  {id: 'brightline', vendor: 'Brightline Electric', place: 'Oakland CA', glyph: 'bolt', color: '#9A6B00', number: '0098-7714', billed: 5, due: 24, lines: [{what: 'Electricity, June', qty: '1', amount: 2416.2, account: '7100'}], tax: 0, unsure: [], stage: 'scheduled', method: 'ach', payOn: 22, approvedBy: ['maya']},
  {id: 'halden', vendor: 'Halden Paper', place: 'Portland OR', glyph: 'leaf', color: '#4F7A2A', number: 'HP-3307', billed: -8, due: 8, lines: [{what: 'Copy paper, 40 cases', qty: '40', amount: 1560, account: '6210'}], tax: 132.6, unsure: [], stage: 'paid', method: 'ach', payOn: 8, approvedBy: ['maya']},
];

const FIELD: Record<FieldId, string> = {number: 'Invoice number', billed: 'Billed', due: 'Due', po: 'Purchase order', total: 'Total'};
const STAGES: {id: Stage; name: string}[] = [
  {id: 'review', name: 'To review'},
  {id: 'waiting', name: 'With approvers'},
  {id: 'scheduled', name: 'Scheduled'},
  {id: 'paid', name: 'Paid'},
];
const WEEKS = [
  {from: 1, to: 12, name: 'Late'},
  {from: 13, to: 19, name: 'Jul 13'},
  {from: 20, to: 26, name: 'Jul 20'},
  {from: 27, to: 33, name: 'Jul 27'},
  {from: 34, to: 40, name: 'Aug 3'},
];

// ============= RULES =============

const subtotalOf = (b: Bill) => b.lines.reduce((sum, l) => sum + l.amount, 0);
const totalOf = (b: Bill) => subtotalOf(b) + b.tax;
const usd = (n: number, digits = 2) => n.toLocaleString('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits});

function dateOf(day: number, isLong = false): string {
  let d = day;
  let month = 'July';
  if (day > 31) {
    d = day - 31;
    month = 'August';
  } else if (day < 1) {
    d = day + 30;
    month = 'June';
  }
  return isLong ? \`\${month} \${d}, 2026\` : \`\${month} \${d}\`;
}

/** Up to $1,000 needs no one. Up to $10,000 needs Maya. Above that, Dana too. */
function routeOf(b: Bill): Person[] {
  const total = totalOf(b);
  if (total <= 1000) return [];
  return total <= 10000 ? ['maya'] : ['maya', 'dana'];
}

function payDays(b: Bill): {day: number; name: string; note: string}[] {
  const days = [{day: Math.max(b.due, TODAY + 1), name: b.due <= TODAY ? 'Tomorrow' : \`On the due date, \${dateOf(b.due)}\`, note: b.due <= TODAY ? \`It was due \${dateOf(b.due)}\` : 'Keeps the cash longest'}];
  if (b.discount) days.unshift({day: b.discount.by, name: \`By \${dateOf(b.discount.by)}\`, note: \`Takes \${usd((totalOf(b) * b.discount.percent) / 100)} off\`});
  return days;
}

function dueText(b: Bill): string {
  if (b.stage === 'paid') return \`Paid \${dateOf(b.payOn ?? b.due)}\`;
  if (b.stage === 'scheduled') return \`Pays \${dateOf(b.payOn ?? b.due)}\`;
  const left = b.due - TODAY;
  if (left < 0) return \`\${-left} days late\`;
  return \`Due in \${left} days\`;
}

function todoOf(b: Bill): string[] {
  const list = b.unsure.map(f => \`confirm the \${f === 'due' ? 'due date' : FIELD[f].toLowerCase()}\`);
  const open = b.lines.filter(l => !l.account).length;
  if (open === 1) list.push('pick 1 account');
  if (open > 1) list.push(\`pick \${open} accounts\`);
  return list;
}

// ============= STYLES =============

const NARROW = '@media (max-width: 819px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  warn: {color: 'var(--ib-warn)'},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em'},
  h2: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},

  // ---- list ----
  side: {display: 'flex', flexDirection: 'column', gap: 18, padding: 16, paddingBlockEnd: 32},
  weeks: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6},
  week: {display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: 0, paddingBlockEnd: 4, border: 'none', background: 'none', font: 'inherit', color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '16px', cursor: 'pointer', borderRadius: 8, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  weekOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  weekWell: {display: 'flex', alignItems: 'flex-end', height: 56, borderRadius: 6, backgroundColor: 'var(--ib-track)', overflow: 'hidden'},
  weekBar: {display: 'block', width: '100%', backgroundColor: {default: 'var(--ib-bar)', [HOVER]: {default: 'var(--ib-bar)', ':hover': 'var(--color-accent)'}}, transition: {default: 'height .3s', [CALM]: 'none'}},
  weekBarOn: {backgroundColor: 'var(--color-accent)'},
  weekLate: {backgroundColor: 'var(--ib-late)'},
  group: {display: 'flex', flexDirection: 'column', gap: 2},
  groupHead: {display: 'flex', justifyContent: 'space-between', paddingInline: 10, paddingBlockEnd: 4, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  bill: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    minHeight: 56,
    paddingInline: 10,
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  billOn: {backgroundColor: {default: 'var(--ib-tint)', [HOVER]: {default: 'var(--ib-tint)', ':hover': 'var(--ib-tint)'}}},
  logo: {width: 36, height: 36, flexShrink: 0},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  name: {fontSize: 14, lineHeight: '20px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  amount: {fontSize: 14, lineHeight: '20px', fontWeight: 500, fontVariantNumeric: 'tabular-nums', alignSelf: 'start', marginBlockStart: 8},

  // ---- paper ----
  desk: {minHeight: '100%', boxSizing: 'border-box', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: {default: 28, [NARROW]: 16}, backgroundColor: 'var(--ib-desk)'},
  paper: {display: 'block', width: '100%', maxWidth: 620, height: 'auto', borderRadius: 3, boxShadow: '0 1px 2px rgba(20, 24, 20, .16), 0 14px 36px rgba(20, 24, 20, .16)'},
  box: {cursor: 'pointer', outline: 'none', fill: 'rgba(31, 107, 69, .10)', stroke: 'transparent', strokeWidth: 1.5, transition: {default: 'fill .15s', [CALM]: 'none'}},
  boxOn: {fill: 'rgba(31, 107, 69, .24)', stroke: '#1F6B45', strokeWidth: 2},
  boxShaky: {fill: 'rgba(224, 139, 20, .20)', stroke: '#C47408', strokeDasharray: '5 4'},
  boxShakyOn: {fill: 'rgba(224, 139, 20, .38)', stroke: '#A35F00', strokeWidth: 2},

  // ---- fields ----
  form: {display: 'flex', flexDirection: 'column', gap: 24, padding: 20, paddingBlockEnd: 24},
  formTop: {display: 'flex', alignItems: 'flex-start', gap: 12},
  total: {fontFamily: 'var(--font-family-heading)', fontSize: 34, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  block: {display: 'flex', flexDirection: 'column', gap: 8},
  field: {display: 'grid', gridTemplateColumns: '116px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 36, paddingInline: 10, marginInline: -10, borderRadius: 8, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', transition: {default: 'background-color .15s', [CALM]: 'none'}},
  fieldOn: {backgroundColor: 'var(--ib-tint)'},
  fieldShaky: {backgroundColor: 'var(--ib-warn-tint)', paddingBlock: 6},
  tick: {display: 'grid', placeItems: 'center', width: 20, color: 'var(--color-accent)'},
  fieldNote: {gridColumn: '2 / -1', fontSize: 13, lineHeight: '18px', color: 'var(--ib-warn)'},
  code: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, rowGap: 6, alignItems: 'baseline', paddingBlock: 10, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  codePick: {gridColumn: '1 / -1'},
  route: {display: 'flex', flexDirection: 'column', margin: 0, padding: 0, listStyle: 'none'},
  hop: {position: 'relative', display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 48},
  hopLink: {position: 'absolute', insetInlineStart: 15, insetBlockStart: 40, width: 2, height: 16, backgroundColor: 'var(--color-border-emphasized)'},
  hopDone: {backgroundColor: 'var(--color-accent)'},
  days: {display: 'flex', flexDirection: 'column', gap: 8},
  day: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  dayOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  radio: {width: 18, height: 18, flexShrink: 0, borderRadius: 9, boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary)'},
  radioOn: {boxShadow: 'inset 0 0 0 5.5px var(--color-accent)'},
  foot: {position: 'sticky', insetBlockEnd: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: 20, paddingBlock: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  sent: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, lineHeight: '20px', fontWeight: 600},
  sentDot: {width: 28, height: 28, borderRadius: 14, display: 'grid', placeItems: 'center', backgroundColor: 'var(--color-accent)', color: 'var(--ib-on)', flexShrink: 0},
  tabs: {display: 'flex', justifyContent: 'center', paddingBlockStart: 14, paddingInline: 16},
});

const ROOT = {
  '--color-accent': 'light-dark(#1F6B45, #83D0A4)',
  '--ib-on': 'light-dark(#FFFFFF, #0C2A1A)',
  '--ib-tint': 'light-dark(#DFF0E6, #1D3327)',
  '--ib-track': 'light-dark(#E2E8E6, #262C29)',
  '--ib-bar': 'light-dark(#8DBCA2, #4C7A60)',
  '--ib-late': 'light-dark(#CF6A3C, #E08F63)',
  '--ib-desk': 'light-dark(#DDE3E1, #0B0D0C)',
  '--ib-paper': 'light-dark(#FFFFFF, #ECEAE3)',
  '--ib-warn': 'light-dark(#8A4B00, #F3BC6B)',
  '--ib-warn-tint': 'light-dark(#FCEFD8, #372B16)',
  height: '100dvh',
} as CSSProperties;

// ============= VENDOR LOGOS =============

const GLYPH: Record<Glyph, string> = {
  truck: 'M8 13h11v9H8zM19 16h5l3 3v3h-8zM12 24a2 2 0 1 0 0-.1M23 24a2 2 0 1 0 0-.1',
  leaf: 'M10 26c0-10 5-16 17-17-1 11-7 16-17 17ZM10 26l9-10',
  bolt: 'M20 8l-9 12h6l-2 9 10-13h-7z',
  cloud: 'M12 24h12a5 5 0 0 0 .5-10A7 7 0 0 0 11.500 15.500 4.300 4.300 0 0 0 12 24Z',
  bowl: 'M8 18h20a10 10 0 0 1-20 0ZM14 14c-2-2 2-3 0-5M20 14c-2-2 2-3 0-5',
  scale: 'M18 9v18M12 27h12M9 13h18M9 13l-3 7h6zM27 13l-3 7h6z',
  chair: 'M12 9v11h12V9M12 20l-2 7M24 20l2 7M12 15h12',
  pipe: 'M8 13h8v14M16 19h12M6 10v6M13 27h6M28 16v6',
};

function LogoShape({bill}: {bill: Bill}) {
  return (
    <>
      <rect width="36" height="36" rx="10" fill={bill.color} />
      <path d={GLYPH[bill.glyph]} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8.500 6.500h11v15l-2.750-1.800L14 21.500l-2.750-1.800-2.750 1.800Z" fill="none" stroke="var(--ib-on)" strokeWidth="1.700" strokeLinejoin="round" />
      <path d="M11.500 11h5M11.500 14.500h5" stroke="var(--ib-on)" strokeWidth="1.700" strokeLinecap="round" />
    </svg>
  );
}

// ============= THE PAPER =============

function Paper({bill, active, onActive}: {bill: Bill; active: FieldId | null; onActive: (f: FieldId | null) => void}) {
  const ink = '#23262B';
  const soft = '#6A6F78';
  const rows: {id: FieldId; label: string; value: string}[] = [
    {id: 'number', label: 'Invoice no.', value: bill.number},
    {id: 'billed', label: 'Date', value: dateOf(bill.billed, true)},
    {id: 'due', label: 'Due', value: dateOf(bill.due, true)},
  ];
  if (bill.po) rows.push({id: 'po', label: 'Your PO', value: bill.po});
  const tableY = 312;
  const lineH = 42;
  const sumY = tableY + 34 + bill.lines.length * lineH + 20;
  const totalY = sumY + (bill.tax > 0 ? 58 : 28);
  const box = (id: FieldId, x: number, y: number, w: number, h: number) => {
    const isShaky = bill.unsure.includes(id);
    const isOn = active === id;
    return (
      <rect
        key={id}
        x={x}
        y={y}
        width={w}
        height={h}
        rx="4"
        role="button"
        tabIndex={0}
        aria-label={\`\${FIELD[id]}, on the invoice\`}
        onClick={() => onActive(id)}
        onFocus={() => onActive(id)}
        onMouseEnter={() => onActive(id)}
        onMouseLeave={() => onActive(null)}
        onKeyDown={(e: KeyboardEvent<SVGRectElement>) => {
          if (e.key === 'Enter' || e.key === ' ') document.getElementById(\`ib-field-\${id}\`)?.focus();
        }}
        {...stylex.props(s.box, isOn && s.boxOn, isShaky && s.boxShaky, isShaky && isOn && s.boxShakyOn)}
      />
    );
  };
  return (
    <svg viewBox="0 0 620 800" aria-label={\`Invoice from \${bill.vendor}\`} {...stylex.props(s.paper)} style={{backgroundColor: 'var(--ib-paper)'}}>
      <defs>
        <radialGradient id="ib-stain"><stop offset=".72" stopColor="#8A5A2B" stopOpacity=".10" /><stop offset=".86" stopColor="#8A5A2B" stopOpacity=".20" /><stop offset=".93" stopColor="#7A4A1E" stopOpacity=".46" /><stop offset="1" stopColor="#8A5A2B" stopOpacity="0" /></radialGradient>
      </defs>
      <g transform="translate(44 44) scale(1.220)"><LogoShape bill={bill} /></g>
      <text x="102" y="64" fontSize="20" fontWeight="700" fill={bill.color}>{bill.vendor}</text>
      <text x="102" y="85" fontSize="13" fill={soft}>{bill.place}</text>
      <text x="576" y="70" textAnchor="end" fontSize="26" fontWeight="300" fill={ink}>Invoice</text>
      <path d="M44 116h532" stroke={bill.color} strokeWidth="3" />

      <text x="44" y="158" fontSize="13" fill={soft}>Bill to</text>
      <text x="44" y="180" fontSize="15" fontWeight="600" fill={ink}>Kestrel Labs</text>
      <text x="44" y="201" fontSize="14" fill={ink}>Accounts payable</text>
      <text x="44" y="221" fontSize="14" fill={ink}>600 Townsend St</text>
      <text x="44" y="241" fontSize="14" fill={ink}>San Francisco CA 94103</text>

      {rows.map((r, i) => (
        <g key={r.id}>
          <text x="410" y={160 + i * 30} textAnchor="end" fontSize="13" fill={soft}>{r.label}</text>
          {box(r.id, 422, 143 + i * 30, 154, 25)}
          <text x="430" y={160 + i * 30} fontSize="14.500" fontWeight="600" fill={ink} pointerEvents="none">{r.value}</text>
        </g>
      ))}

      <rect x="44" y={tableY - 20} width="532" height="30" fill={bill.color} opacity=".1" />
      <text x="54" y={tableY} fontSize="13" fontWeight="600" fill={ink}>What</text>
      <text x="430" y={tableY} textAnchor="end" fontSize="13" fontWeight="600" fill={ink}>Qty</text>
      <text x="566" y={tableY} textAnchor="end" fontSize="13" fontWeight="600" fill={ink}>Amount</text>
      {bill.lines.map((l, i) => {
        const y = tableY + 38 + i * lineH;
        return (
          <g key={l.what} fontSize="14.500" fill={ink}>
            <text x="54" y={y}>{l.what}</text>
            <text x="430" y={y} textAnchor="end">{l.qty}</text>
            <text x="566" y={y} textAnchor="end">{usd(l.amount)}</text>
            <path d={\`M44 \${y + 15}h532\`} stroke="#23262B" strokeOpacity=".14" />
          </g>
        );
      })}
      {bill.tax > 0 && (
        <g fontSize="14" fill={ink}>
          <text x="430" y={sumY + 8} textAnchor="end" fill={soft}>Subtotal</text><text x="566" y={sumY + 8} textAnchor="end">{usd(subtotalOf(bill))}</text>
          <text x="430" y={sumY + 32} textAnchor="end" fill={soft}>Sales tax</text><text x="566" y={sumY + 32} textAnchor="end">{usd(bill.tax)}</text>
        </g>
      )}
      <text x="418" y={totalY + 12} textAnchor="end" fontSize="15" fontWeight="600" fill={ink}>Total due</text>
      {box('total', 430, totalY - 10, 146, 32)}
      <text x="566" y={totalY + 13} textAnchor="end" fontSize="19" fontWeight="700" fill={ink} pointerEvents="none">{usd(totalOf(bill))}</text>

      {bill.id === 'pike' && <path d={\`M452 \${totalY + 26}c20-7 40 4 58-2s36-2 52-5\`} fill="none" stroke="#2F56A8" strokeWidth="2.200" strokeLinecap="round" opacity=".8" />}
      <path d="M44 690h532" stroke="#23262B" strokeOpacity=".14" />
      <text x="44" y="716" fontSize="13" fill={soft}>{bill.discount ? \`\${bill.discount.percent}% off when paid by \${dateOf(bill.discount.by)}.\` : 'Thank you for your business.'}</text>
      <text x="44" y="736" fontSize="13" fill={soft}>Questions? billing@{bill.vendor.toLowerCase().replace(/[^a-z]/g, '')}.example</text>
      {bill.hasStain && <ellipse cx="508" cy="206" rx="58" ry="55" fill="url(#ib-stain)" pointerEvents="none" />}
    </svg>
  );
}

// ============= THE FIELDS =============

function Fields({bill, active, onActive, onChange, onNext}: {bill: Bill; active: FieldId | null; onActive: (f: FieldId | null) => void; onChange: (patch: Partial<Bill>) => void; onNext: () => void}) {
  const [isReminded, setIsReminded] = useState(false);
  const [typed, setTyped] = useState<Partial<Record<FieldId, string>>>({});
  const total = totalOf(bill);
  const route = routeOf(bill);
  const days = payDays(bill);
  const payOn = bill.payOn ?? days[0].day;
  const isReview = bill.stage === 'review';
  const todo = todoOf(bill);
  const nextUp = route.find(p => !bill.approvedBy.includes(p));
  const values: Record<FieldId, string> = {number: bill.number, billed: dateOf(bill.billed), due: dateOf(bill.due), po: bill.po ?? 'None', total: usd(total)};
  const why: Partial<Record<FieldId, string>> = {
    due: 'A coffee stain covers part of it',
    total: 'Someone underlined it by hand',
    number: 'The 1 could be a 7',
  };
  const ids: FieldId[] = ['number', 'billed', 'due', 'total'];
  if (bill.po) ids.push('po');
  const confirm = (f: FieldId) => onChange({unsure: bill.unsure.filter(u => u !== f)});

  let status = '';
  if (bill.stage === 'waiting' && nextUp) status = \`Waiting for \${PEOPLE[nextUp].name.split(' ')[0]}\`;
  if (bill.stage === 'scheduled') status = \`Pays \${dateOf(payOn)}\`;
  if (bill.stage === 'paid') status = \`Paid \${dateOf(payOn)}\`;

  return (
    <>
      <div {...stylex.props(s.form)}>
        <div {...stylex.props(s.formTop)}>
          <div {...stylex.props(s.stack)}>
            <h1 {...stylex.props(s.h1)}>{bill.vendor}</h1>
            <span {...stylex.props(s.total)}>{usd(total)}</span>
            <span {...stylex.props(s.quiet, bill.due < TODAY && isReview && s.warn)}>{dueText(bill)}</span>
          </div>
        </div>

        <section {...stylex.props(s.block)} style={{gap: 2}}>
          {ids.map(f => {
            const isShaky = isReview && bill.unsure.includes(f);
            return (
              <div key={f} onMouseEnter={() => onActive(f)} onMouseLeave={() => onActive(null)} {...stylex.props(s.field, active === f && s.fieldOn, isShaky && s.fieldShaky)}>
                <span {...stylex.props(s.quiet)}>{FIELD[f]}</span>
                {isShaky ? (
                  <>
                    <TextInput id={\`ib-field-\${f}\`} label={FIELD[f]} isLabelHidden size="sm" width="100%" value={typed[f] ?? values[f]} onChange={v => setTyped({...typed, [f]: v})} onEnter={() => confirm(f)} onFocus={() => onActive(f)} />
                    <Button label="Confirm" aria-label={\`Confirm the \${FIELD[f].toLowerCase()}\`} size="sm" variant="secondary" onClick={() => confirm(f)} />
                    <span {...stylex.props(s.fieldNote)}>{why[f]}</span>
                  </>
                ) : (
                  <>
                    <span>{typed[f] ?? values[f]}{f === 'po' && bill.poOver ? <span {...stylex.props(s.warn)}>, {usd(bill.poOver, 0)} over</span> : null}</span>
                    {!(f === 'po' && bill.poOver) && <span {...stylex.props(s.tick)}><Icon icon={CheckIcon} size="sm" color="inherit" /></span>}
                  </>
                )}
              </div>
            );
          })}
        </section>

        <section>
          <h2 {...stylex.props(s.h2)}>Accounts</h2>
          <div>{bill.lines.map((l, i) => (
            <div key={l.what} {...stylex.props(s.code)}>
              <span>{l.what}</span>
              <span>{usd(l.amount)}</span>
              {isReview ? (
                <div {...stylex.props(s.codePick)}>
                  <Selector label={\`Account for \${l.what}\`} isLabelHidden size="sm" width="100%" placeholder="Pick an account" options={ACCOUNTS} value={l.account} status={l.account ? undefined : {type: 'warning'}} onChange={account => onChange({lines: bill.lines.map((x, j) => (j === i ? {...x, account} : x))})} />
                </div>
              ) : (
                <span {...stylex.props(s.quiet, s.codePick)}>{ACCOUNTS.find(a => a.value === l.account)?.label}</span>
              )}
            </div>
          ))}</div>
        </section>

        <section {...stylex.props(s.block)}>
          <h2 {...stylex.props(s.h2)}>{route.length === 0 ? 'No approval needed' : 'Who approves'}</h2>
          {route.length === 0 ? (
            <span {...stylex.props(s.quiet)}>Bills up to $1,000 go straight to payment.</span>
          ) : (
            <ol {...stylex.props(s.route)}>
              {route.map((p, i) => {
                const isDone = bill.approvedBy.includes(p);
                return (
                  <li key={p} {...stylex.props(s.hop)}>
                    <Avatar name={PEOPLE[p].name} size={32} />
                    <span {...stylex.props(s.stack)}>
                      <span {...stylex.props(s.name)}>{PEOPLE[p].name}</span>
                      <span {...stylex.props(s.quiet)}>{PEOPLE[p].job}</span>
                    </span>
                    <span {...stylex.props(s.quiet)}>{isDone ? 'Approved' : !isReview && p === nextUp ? 'Has it now' : p === 'dana' ? 'Over $10,000' : 'Over $1,000'}</span>
                    {i < route.length - 1 && <span {...stylex.props(s.hopLink, isDone && s.hopDone)} />}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {isReview && (
          <section {...stylex.props(s.block)}>
            <h2 {...stylex.props(s.h2)}>When to pay</h2>
            <div role="radiogroup" aria-label="When to pay" {...stylex.props(s.days)}>
              {days.map(d => (
                <button key={d.day} type="button" role="radio" aria-checked={payOn === d.day} onClick={() => onChange({payOn: d.day})} {...stylex.props(s.day, payOn === d.day && s.dayOn)}>
                  <span {...stylex.props(s.radio, payOn === d.day && s.radioOn)} />
                  <span {...stylex.props(s.stack)}><span {...stylex.props(s.name)}>{d.name}</span><span {...stylex.props(s.quiet)}>{d.note}</span></span>
                </button>
              ))}
            </div>
            <SegmentedControl label="How to pay" layout="fill" value={bill.method} onChange={v => onChange({method: v as Method})}>
              <SegmentedControlItem value="ach" label="ACH" />
              <SegmentedControlItem value="wire" label="Wire" />
              <SegmentedControlItem value="check" label="Check" />
            </SegmentedControl>
          </section>
        )}
      </div>

      <div {...stylex.props(s.foot)}>
        {isReview ? (
          <>
            {todo.length > 0 && <span aria-live="polite" {...stylex.props(s.quiet, s.warn)}>First, {todo.join(' and ')}.</span>}
            <Button
              label={route.length === 0 ? \`Schedule for \${dateOf(payOn)}\` : \`Send to \${PEOPLE[route[0]].name.split(' ')[0]}\`}
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={todo.length > 0}
              onClick={() => onChange({stage: route.length === 0 ? 'scheduled' : 'waiting', payOn})}
            />
          </>
        ) : (
          <>
            <div role="status" {...stylex.props(s.sent)}><span {...stylex.props(s.sentDot)}><Icon icon={CheckIcon} size="sm" color="inherit" /></span>{status}</div>
            <div style={{display: 'flex', gap: 8}}>
              <Button label="Next bill" variant="secondary" size="lg" endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={onNext} />
              {bill.stage === 'waiting' && nextUp && <Button label={isReminded ? 'Reminder sent' : \`Remind \${PEOPLE[nextUp].name.split(' ')[0]}\`} variant="ghost" size="lg" isDisabled={isReminded} onClick={() => setIsReminded(true)} />}
              {bill.stage === 'scheduled' && <Button label="Hold payment" variant="ghost" size="lg" onClick={() => onChange({stage: 'review', approvedBy: []})} />}
            </div>
          </>
        )}
      </div>
    </>
  );
}

// ============= THE LIST =============

function BillList({bills, selectedId, onSelect, isPage}: {bills: Bill[]; selectedId: string | null; isPage: boolean; onSelect: (id: string) => void}) {
  const [query, setQuery] = useState('');
  const [week, setWeek] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  const range = WEEKS.find(w => w.name === week);
  const shown = bills.filter(b => {
    const day = b.stage === 'review' ? b.due : b.payOn ?? b.due;
    if (range && (b.stage === 'paid' || day < range.from || day > range.to)) return false;
    return !needle || \`\${b.vendor} \${b.number}\`.toLowerCase().includes(needle);
  });
  const sums = WEEKS.map(w => bills.filter(b => b.stage !== 'paid').filter(b => {
    const day = b.stage === 'review' ? b.due : b.payOn ?? b.due;
    return day >= w.from && day <= w.to;
  }).reduce((sum, b) => sum + totalOf(b), 0));
  const most = Math.max(...sums);
  const open = sums.reduce((a, b) => a + b, 0);
  const Title = isPage ? 'h1' : 'h2';
  return (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.block)}>
        <div {...stylex.props(s.stack)}>
          <Title {...stylex.props(s.h1, s.num)}>{usd(range ? sums[WEEKS.indexOf(range)] : open, 0)}</Title>
          <span {...stylex.props(s.quiet)}>{!range ? 'to pay, by week' : range.name === 'Late' ? 'late' : \`to pay in the week of \${range.name}\`}</span>
        </div>
        <div {...stylex.props(s.weeks)}>
          {WEEKS.map((w, i) => (
            <button key={w.name} type="button" aria-pressed={week === w.name} aria-label={\`\${w.name}, \${usd(sums[i], 0)}\`} onClick={() => setWeek(week === w.name ? null : w.name)} {...stylex.props(s.week, week === w.name && s.weekOn)}>
              <span {...stylex.props(s.weekWell)}><span {...stylex.props(s.weekBar, week === w.name && s.weekBarOn, i === 0 && s.weekLate)} style={{height: \`\${(sums[i] / most) * 100}%\`}} /></span>
              {w.name}
            </button>
          ))}
        </div>
      </div>
      <TextInput label="Search bills" isLabelHidden placeholder="Vendor or number" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
      {shown.length === 0 && <EmptyState isCompact title="No bills here" description={needle ? 'Try part of the vendor name.' : 'Nothing is due that week.'} actions={<Button label="Show all" variant="secondary" onClick={() => { setQuery(''); setWeek(null); }} />} />}
      {STAGES.map(st => {
        const mine = shown.filter(b => b.stage === st.id);
        if (mine.length === 0) return null;
        return (
          <section key={st.id} {...stylex.props(s.group)}>
            <div {...stylex.props(s.groupHead)}><span>{st.name}</span><span>{mine.length}</span></div>
            {mine.map(b => (
              <button key={b.id} type="button" aria-pressed={b.id === selectedId} onClick={() => onSelect(b.id)} {...stylex.props(s.bill, b.id === selectedId && s.billOn)}>
                <svg viewBox="0 0 36 36" aria-hidden {...stylex.props(s.logo)}><LogoShape bill={b} /></svg>
                <span {...stylex.props(s.stack)}>
                  <span {...stylex.props(s.name)}>{b.vendor}</span>
                  <span {...stylex.props(s.quiet, b.stage === 'review' && b.due < TODAY && s.warn)}>{dueText(b)}</span>
                </span>
                <span {...stylex.props(s.amount)}>{usd(totalOf(b), 0)}</span>
              </button>
            ))}
          </section>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

export default function InvoicesBillPay() {
  const isWide = useMediaQuery('(min-width: 1200px)');
  const hasList = useMediaQuery('(min-width: 820px)');
  const [bills, setBills] = useState(START);
  const [selectedId, setSelectedId] = useState('northwind');
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState<FieldId | null>(null);
  const [pane, setPane] = useState('details');

  const bill = bills.find(b => b.id === selectedId) ?? bills[0];
  const review = bills.filter(b => b.stage === 'review');
  const change = (patch: Partial<Bill>) => setBills(prev => prev.map(b => (b.id === bill.id ? {...b, ...patch} : b)));
  const select = (id: string) => {
    setSelectedId(id);
    setIsOpen(true);
    setActive(null);
  };
  const next = () => {
    const to = review.find(b => b.id !== bill.id) ?? bills[(bills.indexOf(bill) + 1) % bills.length];
    select(to.id);
  };
  const isListOnly = !hasList && !isOpen;

  const list = <BillList isPage={isListOnly} bills={bills} selectedId={hasList ? bill.id : null} onSelect={select} />;
  const fields = <Fields key={bill.id} bill={bill} active={active} onActive={setActive} onChange={change} onNext={next} />;
  const paper = <div {...stylex.props(s.desk)}><Paper bill={bill} active={active} onActive={setActive} /></div>;

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              {!hasList && isOpen ? (
                <Button label="All bills" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsOpen(false)} />
              ) : (
                <>
                  <Mark />
                  <span {...stylex.props(s.brand)}>Bills</span>
                </>
              )}
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.quiet)}>{review.length === 0 ? 'Nothing left to review' : \`\${review.length} to review\`}</span>
            </div>
          </LayoutHeader>
        }
        start={hasList ? <LayoutPanel width={316} padding={0} hasDivider label="Bills">{list}</LayoutPanel> : undefined}
        content={
          <LayoutContent key={isListOnly ? 'list' : \`\${bill.id}-\${isWide ? 'wide' : pane}\`} padding={0}>
            {isListOnly && list}
            {!isListOnly && isWide && paper}
            {!isListOnly && !isWide && (
              <>
                <div {...stylex.props(s.tabs)}>
                  <SegmentedControl label="Show" value={pane} onChange={setPane}>
                    <SegmentedControlItem value="details" label="Details" />
                    <SegmentedControlItem value="paper" label="Invoice" />
                  </SegmentedControl>
                </div>
                {pane === 'details' ? fields : paper}
              </>
            )}
          </LayoutContent>
        }
        end={isWide ? <LayoutPanel width={392} padding={0} hasDivider label="Bill details">{fields}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};