var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Payroll Tax Filings: every agency, every quarter, and what is still open.
 *
 * Frame: LayoutHeader 56 | LayoutContent (agency by quarter grid, July
 * calendar, letters from agencies) | LayoutPanel end 384 (the picked filing as
 * a numbered form, with the one thing it needs) | Drawer end 480 (a letter,
 * what it means, and the answer).
 *
 * Filings and letters share state. Answering California's rate letter reprices
 * and unblocks its form, filing a form stamps it and clears it from the
 * calendar, and the headline counts what is left.
 *
 * Responsive contract:
 * - >=1120px: grid with the form panel.
 * - <1120px: picking a filing opens the form in a sheet.
 * - <720px: each agency name sits above its four cells, the calendar becomes a
 *   list of dates, letters open at full width.
 *
 * Fixture policy: fixed at July 13, 2026, no clocks, no randomness, no network.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ClockIcon, HandIcon, MailIcon, MailOpenIcon, PenLineIcon, type LucideIcon} from 'lucide-react';

// ============= DATA =============

type AgencyId = 'irs' | 'futa' | 'ca' | 'ny' | 'tx' | 'wa';
type State = 'filed' | 'scheduled' | 'ready' | 'blocked';

const QUARTERS = [
  {name: 'Jul to Sep', year: '2025', share: 0.86, filed: ['Oct 28', 'Oct 28', 'Oct 24', 'Oct 27', 'Oct 22', '']},
  {name: 'Oct to Dec', year: '2025', share: 0.91, filed: ['Jan 29', 'Jan 29', 'Jan 26', 'Jan 28', 'Jan 21', '']},
  {name: 'Jan to Mar', year: '2026', share: 0.95, filed: ['Apr 28', 'Apr 28', 'Apr 27', 'Apr 29', 'Apr 22', 'Apr 24']},
  {name: 'Apr to Jun', year: '2026', share: 1, filed: ['', '', '', 'Jul 10', '', '']},
];
const NOW = 3;

interface Agency {
  id: AgencyId;
  name: string;
  form: string;
  what: string;
  /** First quarter with people there. */
  since: number;
}

const AGENCIES: Agency[] = [
  {id: 'irs', name: 'IRS', form: 'Form 941', what: 'Income tax, Social Security, Medicare', since: 0},
  {id: 'futa', name: 'IRS unemployment', form: 'Form 940', what: 'Federal unemployment deposit', since: 0},
  {id: 'ca', name: 'California', form: 'DE 9', what: 'Income tax, unemployment, disability', since: 0},
  {id: 'ny', name: 'New York', form: 'NYS-45', what: 'Income tax and unemployment', since: 0},
  {id: 'tx', name: 'Texas', form: 'C-3', what: 'Unemployment', since: 0},
  {id: 'wa', name: 'Washington', form: 'Paid leave report', what: 'Paid leave and unemployment', since: 2},
];

interface FormLine {
  no: string;
  name: string;
  amount: number;
  note?: string;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Every amount comes from wages, a rate and the size of that quarter. */
function linesOf(id: AgencyId, quarter: number, caRate: number): FormLine[] {
  const k = QUARTERS[quarter].share;
  const of = (wages: number, rate: number) => round(wages * k * rate);
  const pct = (rate: number) => \`\${round(rate * 100)}%\`;
  if (id === 'irs') {
    return [
      {no: '3', name: 'Income tax you held back', amount: of(1458600, 0.165)},
      {no: '5a', name: 'Social Security', amount: of(1412300, 0.124), note: '12.4% of wages under the cap'},
      {no: '5c', name: 'Medicare', amount: of(1458600, 0.029), note: '2.9% of all wages'},
    ];
  }
  if (id === 'futa') return [{no: '8', name: 'Federal unemployment', amount: of(91000, 0.006), note: '0.6% of each person’s first $7,000'}];
  if (id === 'ca') {
    return [
      {no: 'D', name: 'Unemployment', amount: of(42000, caRate), note: \`\${pct(caRate)}, your rate\`},
      {no: 'E', name: 'Training tax', amount: of(42000, 0.001), note: '0.1%'},
      {no: 'F', name: 'Disability', amount: of(918000, 0.013), note: '1.3%, paid by employees'},
      {no: 'G', name: 'Income tax you held back', amount: of(918000, 0.064)},
    ];
  }
  if (id === 'ny') return [{no: '9', name: 'Unemployment', amount: of(38400, 0.031), note: '3.1%, your rate'}, {no: '12', name: 'Income tax you held back', amount: of(331200, 0.06)}];
  if (id === 'tx') return [{no: '15', name: 'Unemployment', amount: of(18000, 0.027), note: '2.7%, new employer rate'}];
  return [{no: '1', name: 'Paid leave', amount: of(148400, 0.0113), note: '1.13% of wages'}, {no: '2', name: 'Unemployment', amount: of(148400, 0.012), note: '1.2%, your rate'}];
}

interface Letter {
  id: string;
  from: AgencyId;
  title: string;
  arrived: string;
  answerBy?: string;
  amount?: string;
  body: string[];
  plain: string;
  reply?: string;
  action: string;
  done: string;
}

const LETTERS: Letter[] = [
  {
    id: 'owed', from: 'ca', title: 'California says you owe $1,842', arrived: 'July 9', answerBy: 'July 24', amount: '$1,842.00',
    body: ['Our records show a balance due for the quarter ended March 31, 2026.', 'If you believe this is wrong, reply with proof of payment by July 24, 2026.'],
    plain: 'You already paid this. The money arrived on April 3 and California counted it toward the next quarter.',
    reply: 'We paid $1,842.00 on April 3, 2026. Please move it to the quarter ended March 31, 2026. The bank confirmation is attached.',
    action: 'Send the proof', done: 'Proof sent. California usually answers in 3 weeks.',
  },
  {
    id: 'rate', from: 'ca', title: 'Your California rate went down', arrived: 'July 8', amount: '2.9%',
    body: ['Your unemployment insurance rate has been updated.', 'The new rate replaces 3.4% and applies from April 1, 2026.'],
    plain: 'Good news. You pay 2.9% instead of 3.4%. Your April to June form is waiting for this number.',
    action: 'Use 2.9%', done: 'Rate updated. The California form is ready to file.',
  },
  {
    id: 'schedule', from: 'irs', title: 'The IRS confirmed how often you pay', arrived: 'June 29',
    body: ['Based on the taxes you reported, you are a semiweekly schedule depositor for 2026.'],
    plain: 'Nothing to do. We already send your federal taxes on this schedule after every payday.',
    action: 'Got it', done: 'Nothing left to do here.',
  },
];

// ============= HELPERS =============

const usd = (n: number, digits = 2) => n.toLocaleString('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits});
const sumOf = (lines: FormLine[]) => lines.reduce((sum, l) => sum + l.amount, 0);
const agencyOf = (id: AgencyId) => AGENCIES.find(a => a.id === id) ?? AGENCIES[0];

const STATE: Record<State, {text: string; icon: LucideIcon}> = {
  filed: {text: 'Filed', icon: CheckIcon},
  scheduled: {text: 'Jul 31', icon: ClockIcon},
  ready: {text: 'Ready', icon: PenLineIcon},
  blocked: {text: 'Needs you', icon: HandIcon},
};

function receiptOf(id: AgencyId, quarter: number): string {
  const seed = id.charCodeAt(0) * 7919 + id.charCodeAt(1) * 613 + quarter * 4513;
  return \`\${QUARTERS[quarter].year}-\${String(seed % 100000).padStart(5, '0')}\`;
}

// ============= STYLES =============

const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const stampIn = stylex.keyframes({from: {opacity: 0, transform: 'scale(1.5) rotate(-2deg)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  warn: {color: 'var(--tf-warn)'},

  page: {boxSizing: 'border-box', maxWidth: 1080, marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: {default: '28px 48px', [NARROW]: '20px 32px'}, display: 'flex', flexDirection: 'column', gap: 30},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  lead: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},

  // ---- grid ----
  grid: {display: 'flex', flexDirection: 'column', gap: {default: 6, [NARROW]: 16}},
  row: {display: 'grid', gridTemplateColumns: {default: '228px repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(4, minmax(0, 1fr))'}, gap: 6, alignItems: 'stretch'},
  quarter: {display: 'flex', flexDirection: 'column', paddingInline: {default: 14, [NARROW]: 2}, paddingBlockEnd: 4, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  quarterNow: {color: 'var(--color-text-primary)', fontWeight: 600},
  corner: {display: {default: 'block', [NARROW]: 'none'}},
  agency: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  seal: {width: 34, height: 34, flexShrink: 0, color: 'var(--color-accent)'},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  name: {fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  cell: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 1,
    minHeight: {default: 58, [NARROW]: 54},
    paddingInline: {default: 14, [NARROW]: 8},
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    color: 'var(--color-text-primary)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transition: {default: 'background-color .25s', [CALM]: 'none'},
  },
  filed: {backgroundColor: {default: 'var(--tf-tint)', [HOVER]: {default: 'var(--tf-tint)', ':hover': 'var(--tf-tint-on)'}}},
  open: {backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)'},
  blocked: {backgroundColor: {default: 'var(--tf-warn-tint)', [HOVER]: {default: 'var(--tf-warn-tint)', ':hover': 'var(--tf-warn-on)'}}},
  picked: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  empty: {display: 'grid', placeItems: 'center', borderRadius: 12, minHeight: {default: 58, [NARROW]: 54}, color: 'var(--color-text-secondary)', fontSize: 13, backgroundImage: 'repeating-linear-gradient(-45deg, var(--tf-hatch) 0 1px, transparent 1px 7px)'},
  cellTop: {display: 'flex', alignItems: 'center', gap: {default: 6, [NARROW]: 4}, fontWeight: 600, whiteSpace: 'nowrap', fontSize: {default: 14, [NARROW]: 13}},
  cellIcon: {display: {default: 'grid', [NARROW]: 'none'}},
  cellIconOn: {color: 'var(--color-accent)'},
  mailDot: {position: 'absolute', insetBlockStart: 8, insetInlineEnd: 8, color: 'var(--tf-warn)', display: 'grid'},

  // ---- calendar and letters ----
  lower: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.55fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 32, alignItems: 'start'},
  block: {display: 'flex', flexDirection: 'column', gap: 12},
  month: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', borderRadius: 14, overflow: 'hidden', backgroundColor: 'var(--color-border)', gap: 1, boxShadow: '0 0 0 1px var(--color-border)'},
  weekday: {paddingInline: 8, paddingBlock: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-background-surface)'},
  day: {minHeight: 62, boxSizing: 'border-box', padding: 6, display: 'flex', flexDirection: 'column', gap: 4, backgroundColor: 'var(--color-background-surface)', fontSize: 13, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  dayPast: {color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-background-body)'},
  dayNo: {width: 24, height: 20, textAlign: 'center', borderRadius: 10},
  dayToday: {backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-surface)', fontWeight: 600},
  event: {display: 'block', width: '100%', padding: '2px 7px', border: 'none', borderRadius: 6, font: 'inherit', fontSize: 13, lineHeight: '18px', textAlign: 'start', color: 'var(--color-text-primary)', backgroundColor: 'var(--tf-tint)', boxSizing: 'border-box', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  eventBtn: {cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  eventWarn: {backgroundColor: 'var(--tf-warn-tint)'},
  eventStrong: {backgroundColor: 'var(--color-accent)', color: 'var(--tf-on)', fontWeight: 600},
  agenda: {display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyle: 'none'},
  agendaRow: {display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr)', alignItems: 'center', gap: 10, fontSize: 14, fontVariantNumeric: 'tabular-nums'},
  agendaEvent: {fontSize: 14, lineHeight: '20px', padding: '8px 12px', borderRadius: 10},
  letters: {display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyle: 'none'},
  letter: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 12,
    width: '100%',
    boxSizing: 'border-box',
    padding: 14,
    border: 'none',
    borderRadius: 14,
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: '0 0 0 1px var(--color-border)', [HOVER]: {default: '0 0 0 1px var(--color-border)', ':hover': '0 0 0 1px var(--color-border-emphasized)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  letterIcon: {display: 'grid', paddingBlockStart: 2, color: 'var(--color-text-secondary)'},
  letterTitle: {fontSize: 14, lineHeight: '20px', fontWeight: 600, textWrap: 'pretty'},
  letterRead: {fontWeight: 500, color: 'var(--color-text-secondary)'},

  // ---- form panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 20, padding: 24},
  panelSheet: {paddingBlockStart: 32},
  form: {position: 'relative', borderRadius: 4, overflow: 'hidden', backgroundColor: 'var(--tf-paper)', color: '#1F221C', boxShadow: '0 1px 2px rgba(20, 24, 10, .2), 0 8px 24px rgba(20, 24, 10, .12)', fontVariantNumeric: 'tabular-nums'},
  formTop: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12, padding: 16, borderBlockEndWidth: 2, borderBlockEndStyle: 'solid', borderBlockEndColor: '#1F221C'},
  formName: {margin: 0, color: 'inherit', fontFamily: 'var(--font-family-heading)', fontSize: 22, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  formInk: {fontSize: 13, lineHeight: '18px', color: '#5A5F52'},
  formRow: {display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 46, paddingInlineEnd: 16, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'rgba(31, 34, 28, .16)', fontSize: 14, lineHeight: '18px'},
  formNo: {alignSelf: 'stretch', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 600, backgroundColor: 'rgba(31, 34, 28, .07)'},
  formSum: {borderBlockEndWidth: 0, minHeight: 52, fontSize: 16, fontWeight: 700},
  formFoot: {position: 'relative', minHeight: 92, paddingInline: 16, paddingBlock: 14, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid', borderBlockStartColor: '#1F221C'},
  stamp: {position: 'absolute', insetInlineEnd: 14, insetBlockStart: 8, width: 128, height: 78, animationName: {default: stampIn, [CALM]: 'none'}, animationDuration: '.28s', animationTimingFunction: 'cubic-bezier(.2,.9,.3,1)'},
  need: {display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 14, backgroundColor: 'var(--tf-warn-tint)', fontSize: 14, lineHeight: '20px'},
  strong: {fontWeight: 600},

  // ---- letter drawer ----
  drawer: {display: 'flex', flexDirection: 'column', gap: 22, paddingBlockStart: 14, paddingInline: {default: 16, [NARROW]: 0}},
  sheet: {position: 'relative', padding: 24, paddingBlockEnd: 28, borderRadius: 3, backgroundColor: 'var(--tf-paper)', color: '#1F221C', fontSize: 14, lineHeight: '21px', boxShadow: '0 1px 2px rgba(20, 24, 10, .2), 0 8px 24px rgba(20, 24, 10, .12)'},
  sheetTop: {display: 'flex', alignItems: 'center', gap: 10, paddingBlockEnd: 14, marginBlockEnd: 14, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'rgba(31, 34, 28, .3)', fontWeight: 600},
  sheetSeal: {width: 30, height: 30, color: '#4E5A12'},
  sheetAmount: {display: 'inline-block', marginBlock: '4px 10px', paddingInline: 6, fontSize: 24, lineHeight: '32px', fontWeight: 700, backgroundColor: '#FFE88A', fontVariantNumeric: 'tabular-nums'},
  p: {margin: 0, marginBlockEnd: 8, color: 'inherit'},
  plain: {margin: 0, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},
  reply: {padding: 14, borderRadius: 12, fontSize: 14, lineHeight: '21px', backgroundColor: 'var(--tf-tint)'},
  done: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, lineHeight: '21px', fontWeight: 600},
  doneDot: {width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: 'grid', placeItems: 'center', backgroundColor: 'var(--color-accent)', color: 'var(--tf-on)'},
});

const ROOT = {
  '--color-accent': 'light-dark(#5C6A14, #CAD67C)',
  '--tf-on': 'light-dark(#FFFFFF, #23290A)',
  '--tf-tint': 'light-dark(#E8ECCF, #2B301B)',
  '--tf-tint-on': 'light-dark(#DDE3BA, #363D21)',
  '--tf-hatch': 'light-dark(#C9D0DB, #3A3B40)',
  '--tf-paper': 'light-dark(#FFFFFF, #EAE8DF)',
  '--tf-warn': 'light-dark(#A2410B, #FFAF7E)',
  '--tf-warn-tint': 'light-dark(#FCE5D7, #40271A)',
  '--tf-warn-on': 'light-dark(#F8D7C2, #4E3020)',
  height: '100dvh',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6.500 12 14 7l7.500 5Z" fill="var(--tf-on)" />
      <path d="M8.500 14v5M14 14v5M19.500 14v5M6.500 21.500h15" stroke="var(--tf-on)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const SHAPE: Record<AgencyId, string> = {
  irs: 'M18 5 30 9v8c0 7-5 11-12 14C11 28 6 24 6 17V9Z',
  futa: 'M18 5 30 9v8c0 7-5 11-12 14C11 28 6 24 6 17V9Z',
  ca: 'M9 5h10v9l11 12-1 6h-7l-2-4-5-3-2-7-3-5Z',
  ny: 'M4 24l3-5 9-1 3-8 7-3 1 12 1 5 5 1-6 3-5-5H5Z',
  tx: 'M14 5h7v8l8 2 2 8-7 5-1 5-4-2-3-6-4 1-5-7h7Z',
  wa: 'M5 9l6 3 1-4h20v18H14l-7-2Z',
};

function Seal({id, isOnPaper}: {id: AgencyId; isOnPaper?: boolean}) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden {...stylex.props(s.seal, isOnPaper && s.sheetSeal)}>
      <path d={SHAPE[id]} fill="currentColor" fillOpacity={id === 'futa' ? 0 : 0.9} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      {(id === 'irs' || id === 'futa') && <path d="M12 14h12M12 19h12" stroke={id === 'futa' ? 'currentColor' : isOnPaper ? '#FFFFFF' : 'var(--tf-on)'} strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}

function Stamp({date}: {date: string}) {
  return (
    <svg viewBox="0 0 128 78" role="img" aria-label={\`Filed \${date}\`} {...stylex.props(s.stamp)}>
      <g transform="rotate(-7 64 39)" fill="none" stroke="#5C6A14">
        <rect x="10" y="12" width="108" height="54" rx="8" strokeWidth="3" />
        <rect x="15" y="17" width="98" height="44" rx="5" strokeWidth="1" />
        <text x="64" y="39" textAnchor="middle" fontSize="20" fontWeight="800" fill="#5C6A14" stroke="none">Filed</text>
        <text x="64" y="55" textAnchor="middle" fontSize="13" fontWeight="600" fill="#5C6A14" stroke="none">{date}, 2026</text>
      </g>
    </svg>
  );
}

interface Pick {
  agency: AgencyId;
  quarter: number;
}

function FilingPanel({pick, state, filedOn, caRate, isSheet, onFile, onAccount, onRateLetter, onUndoSchedule}: {pick: Pick; state: State; filedOn: string; caRate: number; isSheet: boolean; onFile: () => void; onAccount: () => void; onRateLetter: () => void; onUndoSchedule: () => void}) {
  const [account, setAccount] = useState('');
  const [hasTried, setHasTried] = useState(false);
  const agency = agencyOf(pick.agency);
  const lines = linesOf(pick.agency, pick.quarter, caRate);
  const total = sumOf(lines);
  const quarter = QUARTERS[pick.quarter];
  const digits = account.replace(/\\D/g, '');
  const isBad = hasTried && digits.length !== 9;
  const isPaidAhead = pick.agency !== 'futa' && pick.agency !== 'tx' && pick.agency !== 'wa';
  const save = () => {
    setHasTried(true);
    if (digits.length === 9) onAccount();
  };
  return (
    <div {...stylex.props(s.panel, isSheet && s.panelSheet)}>
      <div {...stylex.props(s.form)}>
        <div {...stylex.props(s.formTop)}>
          <div>
            <h2 {...stylex.props(s.formName)}>{agency.form}</h2>
            <div {...stylex.props(s.formInk)}>{agency.what}</div>
          </div>
          <div style={{textAlign: 'end'}}>
            <div {...stylex.props(s.strong)}>{quarter.name}</div>
            <div {...stylex.props(s.formInk)}>{quarter.year}</div>
          </div>
        </div>
        {lines.map(l => (
          <div key={l.no} {...stylex.props(s.formRow)}>
            <span {...stylex.props(s.formNo)}>{l.no}</span>
            <span {...stylex.props(s.stack)}><span>{l.name}</span>{l.note && <span {...stylex.props(s.formInk)}>{l.note}</span>}</span>
            <span>{usd(l.amount)}</span>
          </div>
        ))}
        <div {...stylex.props(s.formRow, s.formSum)}><span {...stylex.props(s.formNo)} /><span>Total</span><span>{usd(total)}</span></div>
        <div {...stylex.props(s.formFoot)}>
          <div {...stylex.props(s.formInk)}>Kestrel Labs, Inc.</div>
          <div {...stylex.props(s.formInk)}>{state === 'filed' ? \`Receipt \${receiptOf(pick.agency, pick.quarter)}\` : 'Due July 31, 2026'}</div>
          {state === 'filed' && <Stamp date={filedOn} />}
        </div>
      </div>

      {state === 'filed' && <span {...stylex.props(s.quiet)}>{agency.name} accepted this form. Nothing left to pay.</span>}
      {state === 'scheduled' && (
        <>
          <span {...stylex.props(s.quiet)}>We send the form and {usd(total)} on July 31. There is nothing you need to do.</span>
          <Button label="Send it today instead" variant="secondary" size="lg" width="100%" onClick={onUndoSchedule} />
        </>
      )}
      {state === 'ready' && (
        <>
          <span {...stylex.props(s.quiet)}>{isPaidAhead ? 'You paid all of this after each payday, so nothing more leaves your account.' : \`Filing also takes \${usd(total)} from Operating account 4417.\`}</span>
          <Button label={\`File with \${agency.id === 'irs' ? 'the IRS' : agency.name}\`} variant="primary" size="lg" width="100%" onClick={onFile} />
        </>
      )}
      {state === 'blocked' && pick.agency === 'ca' && (
        <div {...stylex.props(s.need)}>
          <span><span {...stylex.props(s.strong)}>California sent you a new rate.</span> Check the letter so we use the right one.</span>
          <Button label="Open the letter" variant="primary" size="lg" width="100%" onClick={onRateLetter} />
        </div>
      )}
      {state === 'blocked' && pick.agency === 'wa' && (
        <div {...stylex.props(s.need)}>
          <span><span {...stylex.props(s.strong)}>We need your paid leave account number.</span> It has 9 digits and is on your welcome letter from Washington.</span>
          <TextInput label="Account number" placeholder="000 000 000" value={account} onChange={setAccount} onEnter={save} width="100%" status={isBad ? {type: 'error', message: \`That has \${digits.length} digits. It needs 9.\`} : undefined} />
          <Button label="Save number" variant="primary" size="lg" width="100%" onClick={save} />
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function TaxFilings() {
  const hasPanel = useMediaQuery('(min-width: 1120px)');
  const isSmall = useMediaQuery('(max-width: 719px)');
  const [states, setStates] = useState<Record<AgencyId, State>>({irs: 'ready', futa: 'scheduled', ca: 'blocked', ny: 'filed', tx: 'ready', wa: 'blocked'});
  const [caRate, setCaRate] = useState(0.034);
  const [pick, setPick] = useState<Pick>({agency: 'ca', quarter: NOW});
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [letterId, setLetterId] = useState<string | null>(null);
  const [answered, setAnswered] = useState<string[]>([]);

  const stateOf = (id: AgencyId, quarter: number): State => (quarter === NOW ? states[id] : 'filed');
  const filedOn = (id: AgencyId, quarter: number) => QUARTERS[quarter].filed[AGENCIES.findIndex(a => a.id === id)] || 'Jul 13';
  const rateFor = (quarter: number) => (quarter === NOW ? caRate : 0.034);
  const choose = (next: Pick) => {
    setPick(next);
    setIsFormOpen(true);
  };
  const file = (id: AgencyId) => setStates({...states, [id]: 'filed'});

  const needsYou = AGENCIES.filter(a => states[a.id] === 'ready' || states[a.id] === 'blocked');
  const blocked = needsYou.filter(a => states[a.id] === 'blocked');
  const unfiled = AGENCIES.filter(a => states[a.id] !== 'filed').length;
  const letter = LETTERS.find(l => l.id === letterId) ?? null;
  const [shownLetter, setShownLetter] = useState<Letter>(LETTERS[0]);
  const openLetter = (id: string) => {
    setShownLetter(LETTERS.find(l => l.id === id) ?? LETTERS[0]);
    setIsFormOpen(false);
    setLetterId(id);
  };
  const isOwedOpen = !answered.includes('owed');
  const isAnswered = answered.includes(shownLetter.id);
  const answer = () => {
    setAnswered([...answered, shownLetter.id]);
    if (shownLetter.id === 'rate') {
      setCaRate(0.029);
      if (states.ca === 'blocked') setStates({...states, ca: 'ready'});
      setPick({agency: 'ca', quarter: NOW});
    }
  };

  interface CalendarEvent {
    day: number;
    text: string;
    long: string;
    tone: 'plain' | 'warn' | 'strong';
    onClick?: () => void;
  }
  const events: CalendarEvent[] = [
    {day: 6, text: 'Taxes paid', long: 'Federal and state taxes paid', tone: 'plain'},
    {day: 15, text: 'Payday', long: 'Payday', tone: 'plain'},
    {day: 22, text: 'Taxes go out', long: 'Taxes for the July 15 payday go out', tone: 'plain'},
    ...(isOwedOpen ? [{day: 24, text: 'Letter due', long: 'Answer California’s letter', tone: 'warn' as const, onClick: () => openLetter('owed')}] : []),
    {day: 31, text: unfiled > 0 ? \`\${unfiled} \${unfiled === 1 ? 'form' : 'forms'} due\` : 'All filed', long: unfiled > 0 ? \`\${unfiled} \${unfiled === 1 ? 'form' : 'forms'} due\` : 'Every form is filed', tone: unfiled > 0 ? 'strong' : 'plain', onClick: () => choose({agency: needsYou[0]?.id ?? 'irs', quarter: NOW})},
  ];
  const eventOf = (e: CalendarEvent, isLong: boolean) => {
    const isWarn = e.tone === 'warn';
    const isStrong = e.tone === 'strong';
    return e.onClick ? (
      <button key={e.text} type="button" onClick={e.onClick} {...stylex.props(s.event, s.eventBtn, isLong && s.agendaEvent, isWarn && s.eventWarn, isStrong && s.eventStrong)}>{isLong ? e.long : e.text}</button>
    ) : (
      <span key={e.text} {...stylex.props(s.event, isLong && s.agendaEvent)}>{isLong ? e.long : e.text}</span>
    );
  };

  const form = (isSheet: boolean) => (
    <FilingPanel
      key={\`\${pick.agency}-\${pick.quarter}\`}
      pick={pick}
      state={stateOf(pick.agency, pick.quarter)}
      filedOn={filedOn(pick.agency, pick.quarter)}
      caRate={rateFor(pick.quarter)}
      isSheet={isSheet}
      onFile={() => file(pick.agency)}
      onUndoSchedule={() => file(pick.agency)}
      onAccount={() => setStates({...states, wa: 'ready'})}
      onRateLetter={() => openLetter('rate')}
    />
  );

  let title = \`\${needsYou.length} \${needsYou.length === 1 ? 'form needs' : 'forms need'} you by July 31\`;
  let lead = blocked.length > 0 ? \`\${blocked.map(a => a.name).join(' and ')} \${blocked.length === 1 ? 'is' : 'are'} missing something. The rest you can file now.\` : 'All of them are ready to file.';
  if (needsYou.length === 0) {
    title = 'April to June is done';
    lead = 'The next forms are due October 31.';
  }

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <span {...stylex.props(s.brand)}>Payroll taxes</span>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.quiet)}>Monday, July 13</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <div>
                <h1 {...stylex.props(s.title)}>{title}</h1>
                <p {...stylex.props(s.lead)}>{lead}</p>
              </div>

              <section aria-label="Forms by agency and quarter" {...stylex.props(s.grid)}>
                <div {...stylex.props(s.row)}>
                  <span {...stylex.props(s.corner)} />
                  {QUARTERS.map((q, i) => <span key={q.name} {...stylex.props(s.quarter, i === NOW && s.quarterNow)}><span>{q.name}</span><span>{q.year}</span></span>)}
                </div>
                {AGENCIES.map(a => (
                  <div key={a.id} {...stylex.props(s.row)}>
                    <div {...stylex.props(s.agency)}>
                      <Seal id={a.id} />
                      <span {...stylex.props(s.stack)}><span {...stylex.props(s.name)}>{a.name}</span><span {...stylex.props(s.quiet)}>{a.form}</span></span>
                    </div>
                    {QUARTERS.map((q, i) => {
                      if (i < a.since) return <span key={q.name} {...stylex.props(s.empty)}>{i === 0 ? (isSmall ? 'No one' : 'No one there yet') : ''}</span>;
                      const state = stateOf(a.id, i);
                      const isPicked = hasPanel && pick.agency === a.id && pick.quarter === i;
                      const hasMail = a.id === 'ca' && i === 2 && isOwedOpen;
                      const text = state === 'filed' ? filedOn(a.id, i) : STATE[state].text;
                      return (
                        <button
                          key={q.name}
                          type="button"
                          aria-pressed={isPicked}
                          aria-label={\`\${a.name}, \${q.name} \${q.year}, \${state === 'filed' ? \`filed \${text}\` : text}\`}
                          onClick={() => choose({agency: a.id, quarter: i})}
                          {...stylex.props(s.cell, state === 'filed' && s.filed, (state === 'ready' || state === 'scheduled') && s.open, state === 'blocked' && s.blocked, isPicked && s.picked)}>
                          <span {...stylex.props(s.cellTop, state === 'blocked' && s.warn)}>
                            <span {...stylex.props(s.cellIcon, state !== 'blocked' && s.cellIconOn)}><Icon icon={STATE[state].icon} size="sm" color="inherit" /></span>
                            {text}
                          </span>
                          <span {...stylex.props(s.quiet, s.num)}>{usd(sumOf(linesOf(a.id, i, rateFor(i))), 0)}</span>
                          {hasMail && <span role="img" aria-label="Has a letter" {...stylex.props(s.mailDot)}><Icon icon={MailIcon} size="sm" color="inherit" /></span>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </section>

              <div {...stylex.props(s.lower)}>
                <section {...stylex.props(s.block)}>
                  <h2 {...stylex.props(s.h2)}>July</h2>
                  {isSmall ? (
                    <ol {...stylex.props(s.agenda)}>
                      {events.map(e => <li key={e.day} {...stylex.props(s.agendaRow)}><span {...stylex.props(e.day < 13 && s.quiet)}>July {e.day}</span>{eventOf(e, true)}</li>)}
                    </ol>
                  ) : (
                    <div {...stylex.props(s.month)}>
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(d => <span key={d} {...stylex.props(s.weekday)}>{d}</span>)}
                      {Array.from({length: 25}, (_, i) => {
                        const day = Math.floor(i / 5) * 7 + (i % 5) - 1;
                        const mine = events.filter(e => e.day === day);
                        return (
                          <div key={i} {...stylex.props(s.day, day < 13 && s.dayPast)}>
                            <span {...stylex.props(s.dayNo, day === 13 && s.dayToday)}>{day < 1 ? day + 30 : day}</span>
                            {mine.map(e => eventOf(e, false))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
                <section {...stylex.props(s.block)}>
                  <h2 {...stylex.props(s.h2)}>Letters</h2>
                  <ul {...stylex.props(s.letters)}>
                    {LETTERS.map(l => {
                      const isDone = answered.includes(l.id);
                      return (
                        <li key={l.id}>
                          <button type="button" onClick={() => openLetter(l.id)} {...stylex.props(s.letter)}>
                            <span {...stylex.props(s.letterIcon, Boolean(l.answerBy) && !isDone && s.warn)}><Icon icon={isDone ? MailOpenIcon : MailIcon} size="sm" color="inherit" /></span>
                            <span {...stylex.props(s.stack)}>
                              <span {...stylex.props(s.letterTitle, isDone && s.letterRead)}>{l.title}</span>
                              <span {...stylex.props(s.quiet, Boolean(l.answerBy) && !isDone && s.warn)}>{isDone ? 'Answered today' : l.answerBy ? \`Answer by \${l.answerBy}\` : \`Came \${l.arrived}\`}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            </div>
            {!hasPanel && (
              <BottomSheet label={\`\${agencyOf(pick.agency).name}, \${agencyOf(pick.agency).form}\`} padding={0} isOpen={isFormOpen} onOpenChange={setIsFormOpen}>{form(true)}</BottomSheet>
            )}
            <Drawer label={shownLetter.title} isOpen={letter !== null} onOpenChange={isOpen => { if (!isOpen) setLetterId(null); }} width={500} experimental={{isFullWidthOnMobile: true}}>
              <DrawerHeader title={shownLetter.title} subtitle={\`Came \${shownLetter.arrived}\`} onOpenChange={() => setLetterId(null)} />
              <div {...stylex.props(s.drawer)}>
                <div {...stylex.props(s.sheet)}>
                  <div {...stylex.props(s.sheetTop)}><Seal id={shownLetter.from} isOnPaper />{shownLetter.from === 'ca' ? 'State of California' : 'Internal Revenue Service'}</div>
                  <p {...stylex.props(s.p)}>{shownLetter.body[0]}</p>
                  {shownLetter.amount && <span {...stylex.props(s.sheetAmount)}>{shownLetter.amount}</span>}
                  {shownLetter.body[1] && <p {...stylex.props(s.p)}>{shownLetter.body[1]}</p>}
                </div>
                <div {...stylex.props(s.block)}>
                  <h3 {...stylex.props(s.h2)}>What it means</h3>
                  <p {...stylex.props(s.plain)}>{shownLetter.plain}</p>
                </div>
                {shownLetter.reply && (
                  <div {...stylex.props(s.block)}>
                    <h3 {...stylex.props(s.h2)}>{isAnswered ? 'What you sent' : 'Your answer'}</h3>
                    <div {...stylex.props(s.reply)}>{shownLetter.reply}</div>
                  </div>
                )}
                {isAnswered ? (
                  <div role="status" {...stylex.props(s.done)}><span {...stylex.props(s.doneDot)}><Icon icon={CheckIcon} size="sm" color="inherit" /></span>{shownLetter.done}</div>
                ) : (
                  <Button label={shownLetter.action} variant="primary" size="lg" width="100%" onClick={answer} />
                )}
              </div>
            </Drawer>
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel width={384} padding={0} hasDivider label={\`\${agencyOf(pick.agency).name}, \${agencyOf(pick.agency).form}\`}>{form(false)}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};