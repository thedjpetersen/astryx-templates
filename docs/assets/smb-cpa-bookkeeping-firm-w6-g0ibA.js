var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Local CPA, Tax & Bookkeeping Firm — the site for Okafor & Dale, two
 * accountants on Main Street.
 *
 * Frame: header | a desk with a shoebox of receipts and an adding machine |
 * three plans ruled like a ledger | the year's deadlines by quarter | the
 * client folder beside a first meeting | footer. The page scrolls as one
 * document.
 *
 * One answer runs through the page: the kind of business. It changes the
 * prices, the deadlines, and the papers in the folder. Pressing a receipt adds
 * it to the tape, so the first screen shows the job instead of describing it.
 *
 * Responsive contract:
 * - >=1024px: words beside the desk, plans in three ruled columns, deadlines in
 *   four, folder beside the meeting.
 * - 768-1023px: desk under the words, deadlines two across.
 * - <768px: one column, the plan switch shows one plan at a time.
 *
 * Fixture policy: fixed prices, a fixed "today" of December 28, 2026, and
 * federal dates moved off weekends. No clocks, randomness, or network images.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, LockIcon, MinusIcon} from 'lucide-react';

// ============= FIXTURES =============

type Entity = 'sole' | 'llc' | 'scorp';
const ENTITIES: {id: Entity; short: string}[] = [
  {id: 'sole', short: 'Sole prop'},
  {id: 'llc', short: 'LLC'},
  {id: 'scorp', short: 'S corp'},
];

interface Receipt {
  id: string;
  shop: string;
  cents: number;
  x: number;
  y: number;
  turn: number;
  h: number;
}
const RECEIPTS: Receipt[] = [
  {id: 'flour', shop: 'FLOUR', cents: 18640, x: 92, y: 300, turn: -18, h: 150},
  {id: 'gas', shop: 'VAN GAS', cents: 5212, x: 158, y: 262, turn: -5, h: 176},
  {id: 'rent', shop: 'STALL RENT', cents: 42000, x: 226, y: 286, turn: 8, h: 160},
  {id: 'boxes', shop: 'BOXES', cents: 9375, x: 290, y: 306, turn: 20, h: 140},
  {id: 'sign', shop: 'NEW SIGN', cents: 26500, x: 126, y: 336, turn: 6, h: 120},
  {id: 'lunch', shop: 'LUNCH?', cents: 3160, x: 250, y: 342, turn: -9, h: 116},
];
const money = (cents: number) => (cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const dollars = (n: number) => \`$\${n.toLocaleString('en-US')}\`;

type PlanId = 'tidy' | 'steady' | 'whole';
const PLANS: {id: PlanId; name: string; text: string; base: number; per50: number; rows: boolean[]}[] = [
  {id: 'tidy', name: 'Tidy books', text: 'We sort and match every transaction, once a month.', base: 190, per50: 14, rows: [true, true, false, false, false]},
  {id: 'steady', name: 'Books and taxes', text: 'The same, plus your return. Most shops on our street pick this.', base: 340, per50: 20, rows: [true, true, true, true, false]},
  {id: 'whole', name: 'The whole desk', text: 'We run payroll, pay the bills, and sit with you every month.', base: 640, per50: 26, rows: [true, true, true, true, true]},
];
const INCLUDED = ['Every transaction sorted by the 10th', 'Profit and loss you can read', 'Quarterly tax estimates, filed', 'Your yearly return, state and federal', 'Payroll and a monthly meeting'];
const ENTITY_MONTHLY: Record<Entity, number> = {sole: 0, llc: 45, scorp: 110};
const ENTITY_RETURN: Record<Entity, {fee: number; form: string}> = {
  sole: {fee: 380, form: 'Schedule C, filed with your own 1040'},
  llc: {fee: 720, form: 'Form 1065 and a K-1 for each partner'},
  scorp: {fee: 940, form: 'Form 1120-S and a K-1 for each owner'},
};
function planPrice(id: PlanId, entity: Entity, transactions: number) {
  const plan = PLANS.find(p => p.id === id) ?? PLANS[0];
  return plan.base + plan.per50 * Math.round(transactions / 50) + ENTITY_MONTHLY[entity];
}

interface Deadline {
  id: string;
  quarter: number;
  date: string;
  /** Days after December 28, 2026. */
  away: number;
  what: string;
  who: Entity[];
}
const ALL: Entity[] = ['sole', 'llc', 'scorp'];
const DEADLINES: Deadline[] = [
  {id: 'q4', quarter: 0, date: 'Jan 15', away: 18, what: 'Last 2026 estimated payment', who: ALL},
  {id: 'nec', quarter: 0, date: 'Feb 1', away: 35, what: '1099s to anyone you paid $600 or more', who: ['sole', 'llc']},
  {id: 'w2', quarter: 0, date: 'Feb 1', away: 35, what: 'W-2s, 1099s, and the last payroll return', who: ['scorp']},
  {id: '1065', quarter: 0, date: 'Mar 15', away: 77, what: 'Partnership return and K-1s', who: ['llc']},
  {id: '1120s', quarter: 0, date: 'Mar 15', away: 77, what: 'S corporation return and K-1s', who: ['scorp']},
  {id: '1040', quarter: 1, date: 'Apr 15', away: 108, what: 'Your own return, or an extension', who: ALL},
  {id: 'q1', quarter: 1, date: 'Apr 15', away: 108, what: 'First 2027 estimated payment', who: ALL},
  {id: '941a', quarter: 1, date: 'Apr 30', away: 123, what: 'First payroll return, Form 941', who: ['scorp']},
  {id: 'q2', quarter: 1, date: 'Jun 15', away: 169, what: 'Second estimated payment', who: ALL},
  {id: '941b', quarter: 2, date: 'Aug 2', away: 217, what: 'Second payroll return, Form 941', who: ['scorp']},
  {id: 'q3', quarter: 2, date: 'Sep 15', away: 261, what: 'Third estimated payment', who: ALL},
  {id: 'ext', quarter: 2, date: 'Sep 15', away: 261, what: 'Business return, if you extended', who: ['llc', 'scorp']},
  {id: '1040x', quarter: 3, date: 'Oct 15', away: 291, what: 'Your own return, if you extended', who: ALL},
  {id: '941c', quarter: 3, date: 'Nov 1', away: 308, what: 'Third payroll return, Form 941', who: ['scorp']},
  {id: 'plan', quarter: 3, date: 'Dec 10', away: 347, what: 'Year-end call, before it is too late to change anything', who: ALL},
];
const QUARTERS = ['January to March', 'April to June', 'July to September', 'October to December'];

const PAPERS: {id: string; name: string; hint: string; who: Entity[]}[] = [
  {id: 'last', name: 'Last year’s return', hint: 'Every page, even the boring ones', who: ALL},
  {id: 'bank', name: 'Bank and card statements', hint: 'January to December, as PDFs', who: ALL},
  {id: 'income', name: '1099-K and 1099-NEC forms', hint: 'They arrive in early February', who: ALL},
  {id: 'miles', name: 'Mileage log', hint: 'A photo of the notebook is fine', who: ['sole', 'llc']},
  {id: 'agree', name: 'Partnership agreement', hint: 'Signed by everyone on it', who: ['llc']},
  {id: 'elect', name: 'S election letter', hint: 'The IRS calls it CP261', who: ['scorp']},
  {id: 'pay', name: 'Payroll summary', hint: 'Including what you paid yourself', who: ['scorp']},
  {id: 'big', name: 'Receipts over $75', hint: 'The shoebox, if you must', who: ALL},
];

const PARTNERS = [
  {id: 'nneka', name: 'Nneka Okafor', note: 'Taxes, and letters from the IRS', back: '#F0C9A8', skin: '#6A402B', hair: '#17110F', shirt: '#14624A'},
  {id: 'paul', name: 'Paul Dale', note: 'Bookkeeping, and catching up', back: '#B9D3C4', skin: '#EDC2A0', hair: '#B9B2A6', shirt: '#2B3C63'},
];
const MEETINGS = ['Tue, Jan 5, 9:00 am', 'Tue, Jan 5, 4:30 pm', 'Thu, Jan 7, 8:00 am', 'Thu, Jan 7, 12:15 pm', 'Fri, Jan 8, 10:00 am', 'Mon, Jan 11, 5:30 pm'];

// ============= THEME =============

const theme = {
  '--color-accent': 'light-dark(#125A44, #8FD3B4)',
  '--color-text-accent': 'light-dark(#125A44, #9EDDC0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06231A)',
  '--color-accent-muted': 'light-dark(rgba(18, 90, 68, 0.1), rgba(143, 211, 180, 0.15))',
  '--color-neutral': 'light-dark(rgba(20, 44, 36, 0.07), rgba(224, 240, 231, 0.1))',
  '--color-background-body': 'light-dark(#F4F9F4, #0D1814)',
  '--color-background-surface': 'light-dark(#FFFFFF, #2C473A)',
  '--color-background-card': 'light-dark(#FFFFFF, #22382E)',
  '--color-text-primary': 'light-dark(#14261F, #E8F2EB)',
  '--color-text-secondary': 'light-dark(#4C6158, #A3B8AD)',
  '--color-border': 'light-dark(rgba(18, 90, 68, 0.26), rgba(143, 211, 180, 0.24))',
  '--color-track': 'light-dark(rgba(20, 44, 36, 0.2), rgba(224, 240, 231, 0.22))',
  '--size-element-md': '44px',
  '--size-element-lg': '52px',
  '--radius-element': '6px',
  '--text-body-size': '16px',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--od-red': 'light-dark(#B92B22, #FF8A7C)',
  '--od-paper': 'light-dark(#DFEEDF, #14271F)',
  '--od-rule': 'light-dark(rgba(18, 90, 68, 0.2), rgba(143, 211, 180, 0.16))',
  '--od-wall': 'light-dark(#CFE3D3, #12231C)',
  '--od-wall2': 'light-dark(#BCD6C3, #0C1914)',
  '--od-desk': 'light-dark(#B9774A, #5B3A26)',
  '--od-desk2': 'light-dark(#96592F, #3B2417)',
  '--od-pool': 'light-dark(rgba(255, 244, 208, 0.75), rgba(255, 208, 122, 0.62))',
  '--od-slip': 'light-dark(#FFFEF8, #F1ECDD)',
  '--od-manila': 'light-dark(#F2D9A6, #C9A768)',
  '--od-manila2': 'light-dark(#E3C487, #A98A4F)',
} as CSSProperties;

const SLAB = 'Rockwell, "Rockwell Nova", "Roboto Slab", "Zilla Slab", Georgia, serif';
const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1023px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1240, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  header: {backgroundColor: 'var(--od-wall)'},
  headerIn: {display: 'flex', alignItems: 'center', gap: 8, height: 76},
  brand: {marginInlineEnd: 'auto', fontFamily: SLAB, fontWeight: 600, fontSize: 24, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  btn: {paddingInline: 22},
  hideOnPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},

  hero: {position: 'relative', overflow: 'hidden', backgroundImage: 'linear-gradient(var(--od-wall), var(--od-wall2))'},
  heroDesk: {position: 'absolute', insetInline: 0, bottom: 0, height: {default: 118, [NARROW]: 90, [PHONE]: 50}, backgroundImage: 'linear-gradient(var(--od-desk), var(--od-desk2))'},
  heroGrid: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 6fr)', [NARROW]: 'minmax(0, 1fr)'}, alignItems: 'end', gap: {default: 20, [NARROW]: 8}, minHeight: {default: 'min(calc(100dvh - 76px), 720px)', [NARROW]: 0}},
  heroWords: {alignSelf: 'center', paddingBlock: {default: '0 110px', [NARROW]: '36px 0'}},
  h1: {margin: 0, fontFamily: SLAB, fontWeight: 600, fontSize: {default: 82, [PHONE]: 52}, lineHeight: {default: '80px', [PHONE]: '52px'}, letterSpacing: '-0.035em', textWrap: 'balance'},
  lede: {marginBlock: '20px 28px', fontSize: 20, lineHeight: '30px', maxWidth: 430, color: 'var(--color-text-primary)'},
  acts: {display: 'flex', flexWrap: 'wrap', gap: 10},
  desk: {display: 'block', width: {default: '108%', [NARROW]: '100%'}, height: 'auto', overflow: 'visible'},
  slip: {cursor: 'pointer', outlineStyle: 'none', transitionProperty: 'transform, opacity', transitionDuration: '0.45s', stroke: {default: 'rgba(20, 38, 31, 0.14)', ':focus-visible': 'var(--od-red)'}, strokeWidth: 2},
  slipGone: {opacity: 0, pointerEvents: 'none'},

  section: {paddingBlock: {default: 104, [PHONE]: 64}},
  h2: {margin: 0, fontFamily: SLAB, fontWeight: 600, fontSize: {default: 50, [PHONE]: 36}, lineHeight: {default: '53px', [PHONE]: '39px'}, letterSpacing: '-0.03em', textWrap: 'balance', fontVariantNumeric: 'lining-nums'},
  h3: {margin: 0, fontFamily: SLAB, fontWeight: 600, fontSize: 25, lineHeight: '30px', letterSpacing: '-0.015em', fontVariantNumeric: 'lining-nums'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},

  ask: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 72, [NARROW]: 32}, alignItems: 'end', marginBlockEnd: 48},
  askForm: {display: 'flex', flexDirection: 'column', gap: 24},
  label: {display: 'block', marginBlockEnd: 8, fontSize: 16, fontWeight: 500, color: 'var(--color-text-secondary)'},

  onePlan: {display: {default: 'none', [PHONE]: 'block'}, marginBlockEnd: 16},
  sheet: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 13fr) repeat(3, minmax(0, 10fr))', [PHONE]: 'minmax(0, 1fr) auto'}, backgroundColor: 'var(--od-paper)', borderTopWidth: 3, borderTopStyle: 'double', borderTopColor: 'var(--color-accent)', borderBottomWidth: 3, borderBottomStyle: 'double', borderBottomColor: 'var(--color-accent)'},
  cell: {paddingBlock: 16, paddingInline: {default: 20, [NARROW]: 14}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--od-rule)', borderInlineStartWidth: {default: 1, [PHONE]: 0}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--od-red)', display: 'flex', alignItems: 'center'},
  cellFirst: {borderInlineStartWidth: 0},
  cellTop: {alignItems: 'start', paddingBlock: 24},
  cellHead: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  cellOn: {backgroundColor: 'var(--color-background-card)'},
  hideCell: {display: {default: 'flex', [PHONE]: 'none'}},
  hideAlways: {display: {default: 'block', [PHONE]: 'none'}},
  price: {display: 'block', marginBlock: '14px 16px', fontFamily: SLAB, fontWeight: 600, fontSize: {default: 46, [NARROW]: 38, [PHONE]: 52}, lineHeight: 1, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  per: {fontFamily: 'var(--font-family-body)', fontSize: 16, fontWeight: 400, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  yes: {color: 'var(--color-accent)', display: 'flex', gap: 8, alignItems: 'center', fontSize: 16},
  no: {color: 'var(--color-text-secondary)', display: 'flex', gap: 8, alignItems: 'center', fontSize: 16},

  yearHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 24, marginBlockEnd: 12},
  meter: {display: 'flex', gap: 4, height: 12, marginBlock: '26px 34px'},
  tick: {flexGrow: 1, backgroundColor: 'var(--color-track)', transitionProperty: 'background-color', transitionDuration: '0.25s'},
  tickOn: {backgroundColor: 'var(--color-accent)'},
  quarters: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 40},
  quarterName: {margin: '0 0 8px', paddingBlockEnd: 10, borderBottomWidth: 2, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-text-primary)', fontFamily: SLAB, fontWeight: 600, fontSize: 19},
  due: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 8, paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--od-rule)', cursor: 'pointer', minHeight: 44},
  dueDate: {display: 'block', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  dueSoon: {color: 'var(--od-red)'},
  dueDone: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', fontWeight: 400},

  bandIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 64, [NARROW]: 56}, alignItems: 'start'},
  folder: {position: 'relative', marginBlockStart: 32, color: '#2A2110'},
  tab: {display: 'inline-flex', alignItems: 'center', gap: 8, height: 46, paddingInline: 20, borderStartStartRadius: 14, borderStartEndRadius: 14, backgroundColor: 'var(--od-manila2)', fontWeight: 600, fontSize: 16},
  folderBody: {backgroundColor: 'var(--od-manila)', borderRadius: '0 14px 14px 14px', padding: {default: 24, [PHONE]: 14}, boxShadow: 'inset 0 10px 0 var(--od-manila2)', paddingBlockStart: {default: 34, [PHONE]: 26}},
  papers: {backgroundColor: '#FFFEF8', borderRadius: 4, paddingInline: {default: 22, [PHONE]: 14}, paddingBlock: 6, boxShadow: '0 1px 0 rgba(42, 33, 16, 0.18), 6px 6px 0 -1px #F6F1E2, 6px 7px 0 -1px rgba(42, 33, 16, 0.2)', colorScheme: 'light'},
  paper: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 10, paddingBlock: 13, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'rgba(42, 33, 16, 0.14)', cursor: 'pointer'},
  paperName: {display: 'block', fontWeight: 600, color: '#14261F'},
  paperHint: {display: 'block', fontSize: 15, lineHeight: '21px', color: '#4C6158'},
  folderFoot: {marginBlock: '16px 0', fontSize: 16, color: '#2A2110'},

  meet: {display: 'flex', flexDirection: 'column', gap: 24, marginBlockStart: 32},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2},
  partners: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 10},
  partner: {display: 'flex', alignItems: 'center', gap: 14, padding: 12, borderRadius: 10, backgroundColor: 'var(--color-background-card)', lineHeight: '21px', fontSize: 15},
  partnerOn: {boxShadow: 'inset 0 0 0 3px var(--color-accent)'},
  partnerName: {display: 'block', fontWeight: 600, fontSize: 17, lineHeight: '23px'},
  face: {width: 72, height: 72, borderRadius: 6, flexShrink: 0, display: 'block'},
  slots: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8},
  slot: {minHeight: 60, lineHeight: '21px', paddingInline: 14, borderRadius: 6, backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-accent-muted)'}, fontSize: 16, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  slotDay: {display: 'block', fontSize: 15, fontWeight: 400},
  slotOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 16},
  bad: {margin: 0, color: 'var(--color-text-error)', fontSize: 16},
  paperBand: {backgroundColor: 'var(--od-paper)'},

  footer: {backgroundColor: '#0E2A21', color: '#E8F2EB', paddingBlock: 52},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 20},
  footText: {margin: 0, color: '#BFD3C8', fontSize: 16, lineHeight: '26px'},
  footBig: {margin: 0, color: '#FFFFFF', fontFamily: SLAB, fontWeight: 600, fontSize: 27, lineHeight: '34px', maxWidth: 440},
});

// ============= THE DESK =============

function Desk({filed, onFile}: {filed: string[]; onFile: (id: string) => void}) {
  const done = RECEIPTS.filter(r => filed.includes(r.id)).sort((a, b) => filed.indexOf(a.id) - filed.indexOf(b.id));
  const total = done.reduce((sum, r) => sum + r.cents, 0);
  const tapeTop = 214 - done.length * 27;
  return (
    <svg viewBox="0 0 720 600" role="group" aria-label="A desk with a shoebox of receipts and an adding machine. Press a receipt to add it up." {...stylex.props(s.desk)}>
      <defs>
        <radialGradient id="od-pool">
          <stop offset="0" stopColor="var(--od-pool)" />
          <stop offset="1" stopColor="var(--od-pool)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="od-box" x1="0" x2="1">
          <stop offset="0" stopColor="#D4673F" />
          <stop offset="1" stopColor="#A5442A" />
        </linearGradient>
        <linearGradient id="od-machine" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#3C5A74" />
          <stop offset="1" stopColor="#22384D" />
        </linearGradient>
      </defs>
      <ellipse cx="380" cy="330" rx="400" ry="290" fill="url(#od-pool)" />

      <g>
        <ellipse cx="640" cy="516" rx="66" ry="10" fill="#14261F" opacity="0.26" />
        <path d="M596 512 Q596 496 640 494 Q684 496 684 512Z" fill="#125A44" />
        <path d="M640 496 L676 316 L560 172" stroke="#125A44" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="676" cy="316" r="10" fill="#E0B354" />
        <g transform="translate(556 166) rotate(42)">
          <path d="M-17 -22 Q0 -36 17 -22 L56 46 H-56Z" fill="#125A44" />
          <path d="M4 -29 Q12 -28 17 -22 L56 46 H22Z" fill="#0B3D2E" opacity="0.6" />
          <ellipse cy="46" rx="56" ry="11" fill="#FFE9AE" />
        </g>
      </g>

      <ellipse cx="206" cy="528" rx="210" ry="16" fill="#14261F" opacity="0.3" />
      <path d="M36 388 H376 L366 420 H46Z" fill="#6E2C1B" />
      {RECEIPTS.map(r => {
        const isGone = filed.includes(r.id);
        const file = () => !isGone && onFile(r.id);
        return (
          <g
            key={r.id}
            role="button"
            tabIndex={isGone ? -1 : 0}
            aria-label={\`Add \${r.shop.toLowerCase().replace('?', '')}, \${money(r.cents)} dollars\`}
            aria-hidden={isGone}
            onClick={file}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                file();
              }
            }}
            style={{transform: isGone ? 'translate(430px, 120px) rotate(0deg) scale(0.4)' : \`translate(\${r.x}px, \${r.y}px) rotate(\${r.turn}deg)\`}}
            {...stylex.props(s.slip, isGone && s.slipGone)}>
            <path d={\`M-42 0 l7 -8 7 8 7 -8 7 8 7 -8 7 8 7 -8 7 8 7 -8 7 8 7 -8 7 8 V\${r.h} H-42Z\`} fill="var(--od-slip)" />
            <g fill="#14261F" stroke="none">
              <text x="0" y="24" fontSize="13" fontWeight="700" textAnchor="middle">
                {r.shop}
              </text>
              <text x="34" y="48" fontSize="14" textAnchor="end">
                {money(r.cents)}
              </text>
            </g>
            <path d={\`M-32 60 H32 M-32 70 H18 M-32 80 H26\`} stroke="#14261F" strokeOpacity="0.3" strokeWidth="2.6" />
          </g>
        );
      })}
      <path d="M46 414 H366 L354 526 H58Z" fill="url(#od-box)" />
      <path d="M46 414 H366 L364 432 H48Z" fill="#8A3520" opacity="0.6" />
      <path d="M134 452 H278 V500 H134Z" fill="#FFF6E6" />
      <text x="206" y="484" fontSize="25" fontWeight="700" textAnchor="middle" fill="#8A3520">
        2026
      </text>

      <ellipse cx="482" cy="548" rx="120" ry="14" fill="#14261F" opacity="0.32" />
      <g style={{transition: 'transform 0.35s'}}>
        <path d={\`M428 \${tapeTop + 116} H538 V372 H428Z\`} fill="var(--od-slip)" />
        <path d={\`M428 \${tapeTop + 116} l9 -9 9 9 9 -9 9 9 9 -9 9 9 9 -9 9 9 9 -9 10 9 9 -9 10 9 V\${tapeTop + 122} H428Z\`} fill="var(--od-slip)" />
        <g fontSize="16" fill="#14261F" textAnchor="end" style={{fontVariantNumeric: 'tabular-nums'}}>
          {done.map((r, i) => (
            <text key={r.id} x="528" y={tapeTop + 142 + i * 27} fill={r.id === 'lunch' ? '#B92B22' : '#14261F'}>
              {money(r.cents)}
            </text>
          ))}
        </g>
      </g>
      <path d="M400 370 Q400 352 418 352 H548 Q566 352 566 370 L584 526 Q586 544 568 544 H398 Q380 544 382 526Z" fill="url(#od-machine)" />
      <path d="M418 352 H548 Q560 352 564 362 H402 Q406 352 418 352Z" fill="#5C7F9C" />
      <rect x="418" y="372" width="130" height="34" rx="5" fill="#10201A" />
      <text x="538" y="397" fontSize="22" fontWeight="700" textAnchor="end" fill="#A6F0C8" aria-live="polite" style={{fontVariantNumeric: 'tabular-nums'}}>
        {money(total)}
      </text>
      {[0, 1, 2, 3].map(row =>
        [0, 1, 2, 3].map(col => {
          const isPlus = col === 3 && row > 1;
          if (col === 3 && row === 3) return null;
          return <rect key={\`\${row}-\${col}\`} x={412 + col * 37 - row * 1.5} y={418 + row * 29} width="29" height={isPlus ? 50 : 21} rx="4" fill={isPlus ? '#E0B354' : col === 3 ? '#D4673F' : '#EDF3EC'} />;
        }),
      )}
      <path d="M566 392 h26 q8 0 8 8 v36" stroke="#22384D" strokeWidth="9" fill="none" strokeLinecap="round" />
      <circle cx="600" cy="442" r="12" fill="#D4673F" />
      <g transform="translate(338 520) rotate(-8)">
        <rect x="-70" y="-6" width="128" height="11" rx="3" fill="#E0B354" />
        <path d="M58 -6 L80 -0.5 L58 5Z" fill="#F6E3BE" />
        <path d="M73 -2 L80 -0.5 L73 1.4Z" fill="#14261F" />
        <rect x="-82" y="-6" width="14" height="11" rx="3" fill="#D98078" />
      </g>
    </svg>
  );
}

function PartnerFace({who}: {who: (typeof PARTNERS)[number]}) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" {...stylex.props(s.face)}>
      <rect width="120" height="120" fill={who.back} />
      {who.id === 'nneka' && <circle cx="60" cy="34" r="27" fill={who.hair} />}
      <path d="M8 120 Q12 90 46 84 H74 Q108 90 112 120Z" fill={who.shirt} />
      <path d="M48 70 H72 V88 Q60 100 48 88Z" fill={who.skin} />
      <path d="M36 50 Q36 24 60 24 Q84 24 84 50 Q84 76 60 86 Q36 76 36 50Z" fill={who.skin} />
      {who.id === 'nneka' && <path d="M34 50 Q32 20 60 20 Q88 20 86 50 Q80 34 60 32 Q40 34 34 50Z" fill={who.hair} />}
      {who.id === 'paul' && (
        <>
          <path d="M34 48 Q30 34 40 28 Q38 40 38 52Z M86 48 Q90 34 80 28 Q82 40 82 52Z" fill={who.hair} />
          <path d="M44 66 Q60 58 76 66 Q72 72 60 70 Q48 72 44 66Z" fill={who.hair} />
          <path d="M42 46 h15 v11 h-15Z M63 46 h15 v11 h-15Z M57 50 h6" fill="none" stroke="#14261F" strokeWidth="2.2" />
        </>
      )}
      <circle cx="50" cy="51" r="2.6" fill="#14100E" />
      <circle cx="70" cy="51" r="2.6" fill="#14100E" />
      <path d="M50 73 Q60 80 71 73" stroke="#7E2B20" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

export default function SmbCpaBookkeepingFirm() {
  const [filed, setFiled] = useState<string[]>(['flour', 'gas']);
  const [entity, setEntity] = useState<Entity>('llc');
  const [transactions, setTransactions] = useState(150);
  const [planId, setPlanId] = useState<PlanId>('steady');
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [haveIds, setHaveIds] = useState<string[]>(['last']);
  const [partnerId, setPartnerId] = useState('nneka');
  const [slot, setSlot] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [isTried, setTried] = useState(false);
  const [isBooked, setBooked] = useState(false);
  const priceRef = useRef<HTMLElement>(null);
  const yearRef = useRef<HTMLElement>(null);
  const meetRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const plan = PLANS.find(p => p.id === planId) ?? PLANS[0];
  const partner = PARTNERS.find(p => p.id === partnerId) ?? PARTNERS[0];
  const due = DEADLINES.filter(d => d.who.includes(entity));
  const ticks = due.map(d => doneIds.includes(d.id));
  const next = due.find(d => !doneIds.includes(d.id));
  const papers = PAPERS.filter(p => p.who.includes(entity));
  const have = papers.filter(p => haveIds.includes(p.id)).length;
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const isAllFiled = filed.length === RECEIPTS.length;
  const hasMail = email.includes('@');
  const book = () => {
    setTried(true);
    if (slot && name.trim() && hasMail) setBooked(true);
  };

  const entityPicker = (
    <SegmentedControl label="Kind of business" value={entity} onChange={value => setEntity(value as Entity)}>
      {ENTITIES.map(e => (
        <SegmentedControlItem key={e.id} value={e.id} label={e.short} />
      ))}
    </SegmentedControl>
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.wrap, s.headerIn)}>
          <span {...stylex.props(s.brand)}>Okafor &amp; Dale</span>
          <Button variant="ghost" xstyle={s.hideOnPhone} label="Prices" onClick={() => go(priceRef)} />
          <Button variant="ghost" xstyle={s.hideOnPhone} label="Deadlines" onClick={() => go(yearRef)} />
          <Button variant="primary" xstyle={s.btn} label="Meet us" onClick={() => go(meetRef)} />
        </div>
      </header>

      <main>
        <section {...stylex.props(s.hero)}>
          <div {...stylex.props(s.heroDesk)} />
          <div {...stylex.props(s.wrap, s.heroGrid)}>
            <div {...stylex.props(s.heroWords)}>
              <h1 {...stylex.props(s.h1)}>Bring the shoebox</h1>
              <p aria-live="polite" {...stylex.props(s.lede)}>
                {isAllFiled ? 'That is six. A shop your size makes about 150 a month, and we sort every one of them by the 10th.' : 'We do books and taxes for the shops on Main Street. Press a receipt and see how it feels to have one less.'}
              </p>
              <div {...stylex.props(s.acts)}>
                <Button variant="primary" size="lg" xstyle={s.btn} label="See what it costs" onClick={() => go(priceRef)} />
                <Button variant="ghost" size="lg" label={isAllFiled ? 'Put them back' : 'Add them all'} onClick={() => setFiled(isAllFiled ? [] : [...filed, ...RECEIPTS.map(r => r.id).filter(id => !filed.includes(id))])} />
              </div>
            </div>
            <Desk filed={filed} onFile={id => setFiled(before => [...before, id])} />
          </div>
        </section>

        <section ref={priceRef} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.ask)}>
            <h2 {...stylex.props(s.h2)}>The price is on this page, not on the phone</h2>
            <div {...stylex.props(s.askForm)}>
              <div>
                <span {...stylex.props(s.label)}>What are you?</span>
                {entityPicker}
              </div>
              <Slider label="Transactions in a normal month" min={50} max={500} step={50} value={transactions} onChange={(value: number) => setTransactions(value)} valueDisplay="text" />
            </div>
          </div>

          <div {...stylex.props(s.onePlan)}>
            <SegmentedControl label="Plan" layout="fill" value={planId} onChange={value => setPlanId(value as PlanId)}>
              <SegmentedControlItem value="tidy" label="Tidy" />
              <SegmentedControlItem value="steady" label="Taxes too" />
              <SegmentedControlItem value="whole" label="Whole desk" />
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.sheet)}>
            <div {...stylex.props(s.cell, s.cellFirst, s.cellTop, s.hideCell)}>
              <p {...stylex.props(s.quiet)}>
                For {entity === 'sole' ? 'a sole proprietor' : entity === 'llc' ? 'an LLC' : 'an S corporation'} with about {transactions} transactions a month.
              </p>
            </div>
            {PLANS.map(p => {
              const isOn = p.id === planId;
              return (
                <div key={p.id} {...stylex.props(s.cell, s.cellTop, s.cellHead, isOn ? s.cellOn : s.hideCell)}>
                  <div>
                    <h3 {...stylex.props(s.h3)}>{p.name}</h3>
                    <span {...stylex.props(s.price)}>
                      {dollars(planPrice(p.id, entity, transactions))} <span {...stylex.props(s.per)}>a month</span>
                    </span>
                    <p {...stylex.props(s.quiet)}>{p.text}</p>
                    <Button variant={isOn ? 'primary' : 'secondary'} xstyle={s.btn} label={isOn ? \`\${p.name}, chosen. Meet us\` : \`Choose \${p.name}\`} onClick={() => (isOn ? go(meetRef) : setPlanId(p.id))} style={{marginTop: 18}}>
                      {isOn ? 'Meet us' : 'Choose'}
                    </Button>
                  </div>
                </div>
              );
            })}
            {INCLUDED.map((line, i) => (
              <Row key={line} line={line} index={i} planId={planId} />
            ))}
            <div {...stylex.props(s.cell, s.cellFirst)}>
              <span>
                The return itself
                <span {...stylex.props(s.paperHint)} style={{color: 'var(--color-text-secondary)'}}>
                  {ENTITY_RETURN[entity].form}
                </span>
              </span>
            </div>
            {PLANS.map(p => {
              const isOn = p.id === planId;
              return (
                <div key={p.id} {...stylex.props(s.cell, isOn ? s.cellOn : s.hideCell)}>
                  <strong>{p.rows[3] ? 'Included' : \`\${dollars(ENTITY_RETURN[entity].fee)} once a year\`}</strong>
                </div>
              );
            })}
          </div>
        </section>

        <section ref={yearRef} {...stylex.props(s.wrap)}>
          <div {...stylex.props(s.yearHead)}>
            <div>
              <h2 {...stylex.props(s.h2)}>
                {due.length} dates in 2027 for {entity === 'sole' ? 'a sole proprietor' : entity === 'llc' ? 'an LLC' : 'an S corp'}
              </h2>
              <p aria-live="polite" {...stylex.props(s.quiet)} style={{marginTop: 12}}>
                {next ? \`Next up: \${next.what.charAt(0).toLowerCase()}\${next.what.slice(1)}, \${next.date}. That is \${next.away} days from today.\` : 'All done. Go outside.'}
              </p>
            </div>
            {entityPicker}
          </div>
          <div aria-hidden="true" {...stylex.props(s.meter)}>
            {ticks.map((isOn, i) => (
              <span key={due[i].id} {...stylex.props(s.tick, isOn && s.tickOn)} />
            ))}
          </div>
          <div {...stylex.props(s.quarters)}>
            {QUARTERS.map((quarter, q) => (
              <div key={quarter}>
                <h3 {...stylex.props(s.quarterName)}>{quarter}</h3>
                {due
                  .filter(d => d.quarter === q)
                  .map(d => {
                    const isDone = doneIds.includes(d.id);
                    const isSoon = d.away < 40;
                    return (
                      <label key={d.id} {...stylex.props(s.due)}>
                        <CheckboxInput label={\`\${d.date}, \${d.what}\`} isLabelHidden value={isDone} onChange={() => setDoneIds(before => toggle(before, d.id))} />
                        <span>
                          <span {...stylex.props(s.dueDate, isSoon && s.dueSoon, isDone && s.dueDone)}>{d.date}</span>
                          <span {...stylex.props(s.quiet)}>{d.what}</span>
                        </span>
                      </label>
                    );
                  })}
              </div>
            ))}
          </div>
        </section>

        <div {...stylex.props(s.section)} style={{paddingBottom: 0}}>
          <section ref={meetRef} {...stylex.props(s.paperBand)}>
            <div {...stylex.props(s.wrap, s.section, s.bandIn)}>
              <div>
                <h2 {...stylex.props(s.h2)}>Your folder, before we even meet</h2>
                <div {...stylex.props(s.folder)}>
                  <span {...stylex.props(s.tab)}>
                    <Icon icon={LockIcon} size="sm" color="inherit" />
                    {name.trim() ? \`\${name.trim()}, 2026\` : 'Your name, 2026'}
                  </span>
                  <div {...stylex.props(s.folderBody)}>
                    <div {...stylex.props(s.papers)}>
                      {papers.map(p => {
                        const isHave = haveIds.includes(p.id);
                        return (
                          <label key={p.id} {...stylex.props(s.paper)}>
                            <CheckboxInput label={\`\${p.name}, I have it\`} isLabelHidden value={isHave} onChange={() => setHaveIds(before => toggle(before, p.id))} />
                            <span>
                              <span {...stylex.props(s.paperName)}>{p.name}</span>
                              <span {...stylex.props(s.paperHint)}>{p.hint}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <p aria-live="polite" {...stylex.props(s.folderFoot)}>
                      {have === papers.length ? 'You have everything. You are ahead of most people.' : \`You have \${have} of \${papers.length}. Tick what you can find.\`} Only you, Nneka, and Paul can open it.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h2 {...stylex.props(s.h2)}>{isBooked ? 'The kettle is on' : 'The first half hour is free'}</h2>
                {isBooked && slot ? (
                  <div role="status" {...stylex.props(s.meet)}>
                    <h3 {...stylex.props(s.h3)}>
                      {slot}, with {partner.name.split(' ')[0]}
                    </h3>
                    <p {...stylex.props(s.quiet)}>
                      Come to 18 Main Street, or use the video link we sent to {email.trim()}. We will talk about {plan.name.toLowerCase()} for {dollars(planPrice(planId, entity, transactions))} a month, and what is still missing from the folder.
                    </p>
                    <Button variant="secondary" xstyle={s.btn} label="Pick another time" onClick={() => setBooked(false)} style={{alignSelf: 'start'}} />
                  </div>
                ) : (
                  <div {...stylex.props(s.meet)}>
                    <div role="group" aria-label="Who to meet" {...stylex.props(s.partners)}>
                      {PARTNERS.map(p => {
                        const isOn = p.id === partnerId;
                        return (
                          <button key={p.id} type="button" aria-pressed={isOn} onClick={() => setPartnerId(p.id)} {...stylex.props(s.tap, s.partner, isOn && s.partnerOn)}>
                            <PartnerFace who={p} />
                            <span>
                              <span {...stylex.props(s.partnerName)}>{p.name}</span>
                              {p.note}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div role="group" aria-label="Time" {...stylex.props(s.slots)}>
                      {MEETINGS.map(m => {
                        const isOn = m === slot;
                        return (
                          <button key={m} type="button" aria-pressed={isOn} onClick={() => setSlot(m)} {...stylex.props(s.tap, s.slot, isOn && s.slotOn)}>
                            <span {...stylex.props(s.slotDay)}>{m.slice(0, m.lastIndexOf(','))}</span>
                            {m.slice(m.lastIndexOf(',') + 2)}
                          </button>
                        );
                      })}
                    </div>
                    {isTried && !slot && <p {...stylex.props(s.bad)}>Pick a time first.</p>}
                    <div {...stylex.props(s.two)}>
                      <TextInput label="Business name" size="lg" value={name} onChange={setName} autoComplete="organization" status={isTried && !name.trim() ? {type: 'error', message: 'It goes on the folder'} : undefined} />
                      <TextInput label="Email" type="email" size="lg" value={email} onChange={setEmail} autoComplete="email" status={isTried && !hasMail ? {type: 'error', message: 'For the video link'} : undefined} />
                    </div>
                    <Button variant="primary" size="lg" width="100%" label={slot ? \`Book \${slot}\` : 'Book the half hour'} onClick={book} />
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.footBig)}>A letter from the IRS is usually nothing. Call us before you open the wine.</p>
          <p {...stylex.props(s.footText)}>
            18 Main Street, Yellow Springs, Ohio
            <br />
            (937) 555-0121
            <br />
            Monday to Friday, 8 to 5:30
          </p>
        </div>
      </footer>
    </div>
  );
}

/** One ruled line of the plan sheet. */
function Row({line, index, planId}: {line: string; index: number; planId: PlanId}) {
  return (
    <>
      <div {...stylex.props(s.cell, s.cellFirst)}>{line}</div>
      {PLANS.map(p => {
        const isOn = p.id === planId;
        const isIn = p.rows[index];
        return (
          <div key={p.id} {...stylex.props(s.cell, isOn ? s.cellOn : s.hideCell)}>
            <span {...stylex.props(isIn ? s.yes : s.no)}>
              <Icon icon={isIn ? CheckIcon : MinusIcon} size="md" color="inherit" label={isIn ? 'Yes' : 'No'} />
            </span>
          </div>
        );
      })}
    </>
  );
}
`;export{e as default};