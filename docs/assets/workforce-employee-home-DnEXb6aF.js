var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel Home: the page an employee opens in the morning.
 *
 * Frame: LayoutHeader 56 (mark, date, profile) | LayoutContent (a dawn
 * banner with the greeting and four shortcuts, then two columns: what needs
 * you and the days ahead on the left, the last paycheck and the team on the
 * right).
 *
 * The days ahead are the time off form. Tap a first and a last day and the
 * balance, the holiday and who else is out answer right there.
 *
 * Responsive contract:
 * - >=1000px: two columns, 1fr and 356.
 * - <1000px: one column, paycheck after the days ahead.
 * - <640px: shortcuts become a two by two grid.
 *
 * Fixture policy: Marcus Webb on Wednesday, July 8, 2026. Fixed pay and dates.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {CheckIcon, ChevronDownIcon, EyeIcon, EyeOffIcon, HeartIcon, PalmtreeIcon, PiggyBankIcon, UserPlusIcon} from 'lucide-react';

// ============= PAY =============

const GROSS = 8750;
const usd = (n: number, digits = 2) => n.toLocaleString('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits});
const cents = (n: number) => Math.round(n * 100) / 100;

interface Slice {
  id: string;
  name: string;
  amount: number;
  color: string;
  lines: [string, number][];
}

/** One paycheck. Saving more also lowers the two income taxes. */
function paycheck(save: number): Slice[] {
  const saved = cents((GROSS * save) / 100);
  const extra = saved - 525;
  const federal = cents(1489.72 - extra * 0.22);
  const state = cents(547.5 - extra * 0.08);
  const social = 542.5;
  const medicare = 126.88;
  const health = 170;
  const taxes = cents(federal + state + social + medicare);
  return [
    {id: 'net', name: 'Yours', amount: cents(GROSS - saved - health - taxes), color: 'var(--color-accent)', lines: []},
    {id: 'tax', name: 'Taxes', amount: taxes, color: 'var(--eh-tax)', lines: [['Federal income tax', federal], ['Social Security', social], ['California income tax', state], ['Medicare', medicare]]},
    {id: 'save', name: '401(k)', amount: saved, color: 'var(--eh-save)', lines: [[\`\${save}% of your pay\`, saved]]},
    {id: 'health', name: 'Health', amount: health, color: 'var(--eh-health)', lines: [['Medical', 148], ['Dental and vision', 22]]},
  ];
}

// ============= DAYS =============

interface Day {
  i: number;
  /** Shown in the cell. */
  n: number;
  month: 'July' | 'August';
  mark?: {text: string; short?: string; kind: 'pay' | 'due' | 'team' | 'closed'};
}
const MARKS: Record<string, Day['mark']> = {
  'July 10': {text: 'Handbook due', short: 'Sign', kind: 'due'},
  'July 15': {text: 'Payday', kind: 'pay'},
  'July 17': {text: 'Training due', short: 'Quiz', kind: 'due'},
  'July 20': {text: 'Ava starts', kind: 'team'},
  'July 24': {text: 'Office closed', kind: 'closed'},
  'July 31': {text: 'Payday', kind: 'pay'},
};
/** Five weeks of weekdays from Monday, July 6. */
const DAYS: Day[] = Array.from({length: 25}, (_, i) => {
  const date = 6 + Math.floor(i / 5) * 7 + (i % 5);
  const month = date > 31 ? 'August' : 'July';
  const n = date > 31 ? date - 31 : date;
  return {i, n, month, mark: MARKS[\`\${month} \${n}\`]};
});
const TODAY = 2;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const AWAY: {who: string; from: number; to: number}[] = [{who: 'Omar', from: 7, to: 9}, {who: 'Mara', from: 15, to: 16}];

interface Trip {
  from: number;
  to: number;
  isApproved: boolean;
}
const YEAR = 18;
const TAKEN = 4;
const isClosed = (i: number) => DAYS[i].mark?.kind === 'closed';
const cost = (from: number, to: number) => DAYS.filter(d => d.i >= from && d.i <= to && !isClosed(d.i)).length;
const dateOf = (i: number) => \`\${DAYS[i].month} \${DAYS[i].n}\`;
const range = (from: number, to: number) => (from === to ? dateOf(from) : DAYS[from].month === DAYS[to].month ? \`\${dateOf(from)} to \${DAYS[to].n}\` : \`\${dateOf(from)} to \${dateOf(to)}\`);
const plural = (n: number, one: string, many: string) => \`\${n} \${n === 1 ? one : many}\`;

// ============= TASKS AND TEAM =============

type TaskId = 'handbook' | 'training' | 'ava';
const TASKS: {id: TaskId; name: string; note: string; when: string; isSoon: boolean}[] = [
  {id: 'handbook', name: 'Sign the new handbook', note: 'Remote work and travel changed. 2 minutes.', when: 'By Friday', isSoon: true},
  {id: 'training', name: 'Finish security training', note: 'One question left.', when: 'By July 17', isSoon: false},
  {id: 'ava', name: 'Welcome Ava Lindqvist', note: 'She starts on your team July 20.', when: 'By July 20', isSoon: false},
];
const CHOICES = ['Buy them, Priya is my boss', 'Reply and ask what for', 'Report it, then ask Priya in person'];

const TEAM: {name: string; now: string; isIn: boolean}[] = [
  {name: 'Priya Raman', now: 'Your manager, in Reno today', isIn: true},
  {name: 'Tess Young', now: 'At home today', isIn: true},
  {name: 'Omar Haddad', now: 'In Reno today', isIn: true},
  {name: 'Ines Reyes', now: 'Out sick today', isIn: false},
  {name: 'Mara Osei', now: 'At home today', isIn: true},
];

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const ONE = '@media (max-width: 999px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 24, [PHONE]: 16}},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600},
  gap: {flex: 1},
  quiet: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  h2: {margin: 0, fontSize: 18, lineHeight: '25px', fontWeight: 600, letterSpacing: '-0.015em'},

  // ---- dawn ----
  dawn: {position: 'relative', overflow: 'hidden', backgroundImage: 'linear-gradient(180deg, var(--eh-sky-1), var(--eh-sky-2) 78%)'},
  dawnArt: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, width: '100%', height: '100%'},
  sun: {position: 'absolute', width: 260, height: 240, insetBlockStart: {default: 0, [ONE]: -176}, insetInlineEnd: {default: 170, [ONE]: -150}},
  dawnIn: {position: 'relative', boxSizing: 'border-box', maxWidth: 1160, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: {default: '34px 26px', [PHONE]: '24px 18px'}},
  hello: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 42, [PHONE]: 32}, lineHeight: 1.12, fontWeight: 600, letterSpacing: '-0.04em', color: 'var(--eh-sky-ink)'},
  helloSub: {margin: 0, marginBlockStart: 6, fontSize: 16, lineHeight: '24px', color: 'var(--eh-sky-ink)'},
  shorts: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, max-content)', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 10, marginBlockStart: 24},
  short: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, paddingInline: '8px 18px', borderWidth: 0, borderRadius: 24, font: 'inherit', fontSize: 14, lineHeight: '18px', fontWeight: 600, color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'var(--shadow-low)', [HOVER]: {default: 'var(--shadow-low)', ':hover': 'var(--shadow-med)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--eh-sky-ink)'}, outlineOffset: 2},
  shortIcon: {display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: 16, backgroundColor: 'var(--eh-tint)', color: 'var(--eh-tint-ink)', flexShrink: 0},

  page: {boxSizing: 'border-box', maxWidth: 1160, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: {default: '28px 56px', [PHONE]: '22px 36px'}, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 356px', [ONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 34, alignItems: 'start'},
  column: {display: 'flex', flexDirection: 'column', gap: 34, minWidth: 0},

  // ---- tasks ----
  tasks: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: 6},
  task: {borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  taskTop: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) auto 20px', columnGap: 12, alignItems: 'center', width: '100%', minHeight: 64, paddingInline: 0, paddingBlock: 10, borderWidth: 0, borderRadius: 10, backgroundColor: 'transparent', font: 'inherit', color: 'inherit', textAlign: 'start', cursor: {default: 'pointer', ':disabled': 'default'}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  taskName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 600},
  taskDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', fontWeight: 400},
  when: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  whenSoon: {color: 'var(--color-text-warning)', fontWeight: 600},
  chev: {display: 'grid', color: 'var(--color-text-secondary)', transition: {default: 'transform .2s', [CALM]: 'none'}},
  chevOpen: {transform: 'rotate(180deg)'},
  taskBody: {display: 'flex', flexDirection: 'column', gap: 14, paddingInlineStart: {default: 36, [PHONE]: 0}, paddingBlockEnd: 20, maxWidth: 520},
  sign: {position: 'relative', height: 74, borderRadius: 14, backgroundColor: 'var(--color-background-surface)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', display: 'flex', alignItems: 'flex-end', paddingInline: 20, paddingBlockEnd: 14, overflow: 'hidden'},
  signLine: {position: 'absolute', insetInline: 20, insetBlockEnd: 16, height: 1, backgroundColor: 'var(--color-border-emphasized)'},
  signName: {position: 'relative', fontFamily: '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive', fontSize: 32, lineHeight: '38px', fontStyle: 'italic', whiteSpace: 'nowrap', color: 'var(--color-accent)'},
  choice: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, paddingInline: 14, borderWidth: 0, borderRadius: 12, font: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'inset 0 0 0 1px var(--color-border-emphasized)', [HOVER]: {default: 'inset 0 0 0 1px var(--color-border-emphasized)', ':hover': 'inset 0 0 0 1.5px var(--color-accent)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  choiceBad: {boxShadow: 'inset 0 0 0 1.5px var(--color-error)'},
  choices: {display: 'flex', flexDirection: 'column', gap: 8},

  // ---- days ----
  daysTop: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBlockEnd: 12},
  left: {display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 14, color: 'var(--color-text-secondary)'},
  leftN: {fontSize: 26, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.03em', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  pips: {display: 'grid', gridTemplateColumns: 'repeat(18, minmax(0, 1fr))', gap: 3, marginBlockEnd: 14},
  pip: {height: 8, borderRadius: 3, backgroundColor: 'var(--color-accent)', transition: {default: 'background-color .2s', [CALM]: 'none'}},
  pipTaken: {backgroundColor: 'var(--eh-track)'},
  pipHeld: {backgroundColor: 'var(--eh-save)'},
  grid: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: {default: 6, [PHONE]: 4}, touchAction: 'manipulation'},
  weekday: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', paddingInlineStart: 10},
  day: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 66, paddingInline: {default: 10, [PHONE]: 7}, paddingBlock: 8, borderWidth: 0, borderRadius: 14, font: 'inherit', fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'inherit', textAlign: 'start', cursor: {default: 'pointer', ':disabled': 'default'}, overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'inset 0 0 0 1px var(--color-border)', [HOVER]: {default: 'inset 0 0 0 1px var(--color-border)', ':hover:not(:disabled)': 'inset 0 0 0 1.5px var(--color-accent)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2, fontVariantNumeric: 'tabular-nums'},
  dayPast: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontWeight: 400},
  dayToday: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)'},
  dayPicked: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  dayTrip: {backgroundColor: 'var(--eh-tint)', color: 'var(--eh-tint-ink)', boxShadow: 'none'},
  dayAsked: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  dayMark: {display: 'block', fontSize: 13, lineHeight: '15px', fontWeight: 400, color: 'var(--color-text-secondary)', maxWidth: '100%'},
  markPay: {color: 'var(--color-text-success)', fontWeight: 600},
  markDue: {color: 'var(--color-text-warning)', fontWeight: 600},
  markOn: {color: 'inherit', fontWeight: 600},
  ask: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 60, marginBlockStart: 12},
  askWords: {flex: '1 1 240px'},
  askTitle: {margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 600},

  // ---- paycheck ----
  slipWrap: {filter: 'drop-shadow(0 0 1px var(--eh-edge)) drop-shadow(0 8px 20px rgba(30, 20, 20, .09))'},
  slip: {backgroundColor: 'var(--color-background-surface)', borderRadius: '16px 16px 0 0', padding: '20px 20px 30px', maskImage: 'conic-gradient(from -45deg at bottom, transparent, black 1deg 89deg, transparent 90deg)', maskSize: '14px 100%', maskPosition: '50% 0', maskRepeat: 'repeat-x'},
  slipTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32},
  net: {fontFamily: 'var(--font-family-heading)', fontSize: 42, lineHeight: '50px', fontWeight: 600, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  hidden: {filter: 'blur(9px)', userSelect: 'none'},
  ribbon: {display: 'flex', gap: 2, height: 22, marginBlock: '16px 8px'},
  part: {display: 'block', borderRadius: 4, transition: {default: 'flex-grow .3s', [CALM]: 'none'}},
  slice: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', minHeight: 32, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  swatch: {width: 10, height: 10, borderRadius: 3},
  sub: {display: 'flex', justifyContent: 'space-between', gap: 10, paddingInlineStart: 20, fontSize: 13, lineHeight: '24px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  slipEnd: {marginBlockStart: 10, paddingBlockStart: 12, borderBlockStartWidth: 1.5, borderBlockStartStyle: 'dashed', borderBlockStartColor: 'var(--eh-track)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10},

  // ---- team ----
  team: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: 6},
  mate: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 54},
  mateName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  mateOut: {opacity: 0.5},

  form: {display: 'flex', flexDirection: 'column', gap: 16, paddingInline: 16, paddingBlock: 14},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8, paddingInline: 16},
  pair: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', fontSize: 15, lineHeight: '22px', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
});

const ROOT = {
  '--color-accent': 'light-dark(#B23A48, #FF9DA6)',
  '--eh-tint': 'light-dark(#FBE0DE, #47282D)',
  '--eh-tint-ink': 'light-dark(#8C2533, #FFC2C6)',
  '--eh-sky-1': 'light-dark(#FFD9A8, #1E2440)',
  '--eh-sky-2': 'light-dark(#FFC0B0, #5A3450)',
  '--eh-sky-ink': 'light-dark(#4A1823, #FFE9DE)',
  '--eh-sun': 'light-dark(#FFF3D2, #FFB27D)',
  '--eh-hill-1': 'light-dark(#F0A198, #4A2C48)',
  '--eh-hill-2': 'light-dark(#DC7F80, #38223B)',
  '--eh-hill-3': 'light-dark(#C06070, #28192D)',
  '--eh-tax': 'light-dark(#9AA7B8, #707A88)',
  '--eh-save': 'light-dark(#DDA02C, #E6B654)',
  '--eh-health': 'light-dark(#3E8C86, #6CBDB5)',
  '--eh-track': 'light-dark(#D3DBE5, #40434B)',
  '--eh-edge': 'light-dark(rgba(60, 30, 30, .35), rgba(255, 255, 255, .22))',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M5.500 17c4.500.5 6-6.500 8.500-6.500S18 17.500 22.500 17c-2.500 3-5.500 3.500-8.500 1-3 2.500-6 2-8.500-1Z" fill="var(--color-on-accent)" />
      <circle cx="19.500" cy="9" r="2.200" fill="var(--color-on-accent)" opacity=".6" />
    </svg>
  );
}

function DawnArt() {
  return (
    <svg viewBox="0 0 1440 240" preserveAspectRatio="xMaxYMax slice" aria-hidden {...stylex.props(s.dawnArt)}>
      <path d="M640 240c120-40 210-92 330-84s190 34 280 14 130-44 190-46v116Z" fill="var(--eh-hill-1)" />
      <path d="M760 240c110-14 200-54 320-48s240 34 360-14v62Z" fill="var(--eh-hill-2)" />
      <path d="M900 240c120-6 220-30 330-26s150 14 210 4v22Z" fill="var(--eh-hill-3)" />
    </svg>
  );
}

function Sun() {
  return (
    <svg viewBox="0 0 260 240" aria-hidden {...stylex.props(s.sun)}>
      <circle cx="140" cy="132" r="108" fill="var(--eh-sun)" opacity=".28" />
      <circle cx="140" cy="132" r="64" fill="var(--eh-sun)" />
      <g fill="none" stroke="var(--eh-sky-ink)" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" opacity=".7"><path d="M8 44c7-8 13-8 17 0 5-8 11-8 18-1" /><path d="M50 18c5-6 10-6 13 0 4-6 9-6 14-1" /></g>
    </svg>
  );
}

function TaskGlyph({isDone, isSoon}: {isDone: boolean; isSoon: boolean}) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" role="img" aria-label={isDone ? 'Done' : 'To do'}>
      {isDone ? <><circle cx="12" cy="12" r="11" fill="var(--color-success)" /><path d="m7.300 12.300 3.200 3.200 6.200-6.700" fill="none" stroke="#FFFFFF" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></> : <circle cx="12" cy="12" r="10" fill="none" stroke={isSoon ? 'var(--color-accent)' : 'var(--color-border-emphasized)'} strokeWidth="2" />}
    </svg>
  );
}

interface TaskRowProps {
  name: string;
  note: string;
  when: string;
  isSoon: boolean;
  isDone: boolean;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}
function TaskRow({name, note, when, isSoon, isDone, isOpen, onToggle, children}: TaskRowProps) {
  const isWarm = isSoon && !isDone;
  return (
    <li {...stylex.props(s.task)}>
      <button type="button" aria-expanded={isOpen} disabled={isDone} onClick={onToggle} {...stylex.props(s.taskTop)}>
        <TaskGlyph isDone={isDone} isSoon={isSoon} />
        <span><span {...stylex.props(s.taskName, isDone && s.taskDone)}>{name}</span><span {...stylex.props(s.quiet)}>{note}</span></span>
        <span {...stylex.props(s.when, isWarm && s.whenSoon)}>{isDone ? 'Done' : when}</span>
        {!isDone && <span {...stylex.props(s.chev, isOpen && s.chevOpen)}><Icon icon={ChevronDownIcon} size="sm" color="inherit" /></span>}
      </button>
      {isOpen && !isDone && <div {...stylex.props(s.taskBody)}>{children}</div>}
    </li>
  );
}

function Choice({text, isBad, onPick}: {text: string; isBad: boolean; onPick: () => void}) {
  return <button type="button" onClick={onPick} {...stylex.props(s.choice, isBad && s.choiceBad)}>{text}</button>;
}

interface DayCellProps {
  day: Day;
  isPicked: boolean;
  isTrip: boolean;
  isAsked: boolean;
  isTight: boolean;
  onPick: () => void;
}
function DayCell({day, isPicked, isTrip, isAsked, isTight, onPick}: DayCellProps) {
  const isPast = day.i < TODAY;
  const isToday = day.i === TODAY;
  const kind = day.mark?.kind;
  const isOff = isPast || isToday || isTrip || kind === 'closed';
  const text = isTrip ? (isAsked ? 'Asked' : 'Time off') : isToday ? 'Today' : isPast ? '' : isTight ? day.mark?.short ?? day.mark?.text : day.mark?.text;
  const isPay = kind === 'pay' && !isTrip && !isPicked;
  const isDue = kind === 'due' && !isTrip && !isPicked;
  const isLoud = isTrip || isPicked;
  return (
    <button type="button" disabled={isOff} aria-pressed={isPicked} aria-label={\`\${FULL[day.i % 5]}, \${day.month} \${day.n}\${text ? \`, \${text}\` : ''}\`} onClick={onPick} {...stylex.props(s.day, isPast && s.dayPast, isToday && s.dayToday, isTrip && s.dayTrip, isAsked && s.dayAsked, isPicked && s.dayPicked)}>
      {day.n === 1 || day.i === 0 || (day.month === 'August' && day.n === 3) ? \`\${day.month.slice(0, 3)} \${day.n}\` : day.n}
      {text && <span {...stylex.props(s.dayMark, isPay && s.markPay, isDue && s.markDue, isLoud && s.markOn)}>{text}</span>}
    </button>
  );
}

function Pip({kind}: {kind: 'left' | 'held' | 'taken'}) {
  return <span {...stylex.props(s.pip, kind === 'taken' && s.pipTaken, kind === 'held' && s.pipHeld)} />;
}

function Shortcut({icon, label, onClick}: {icon: IconType; label: string; onClick: () => void}) {
  return (
    <button type="button" onClick={onClick} {...stylex.props(s.short)}>
      <span {...stylex.props(s.shortIcon)}><Icon icon={icon} size="sm" color="inherit" /></span>
      {label}
    </button>
  );
}

function Mate({name, now, isIn, onThank}: {name: string; now: string; isIn: boolean; onThank: () => void}) {
  return (
    <li {...stylex.props(s.mate)}>
      <span {...stylex.props(!isIn && s.mateOut)}><Avatar name={name} size={36} /></span>
      <span><span {...stylex.props(s.mateName)}>{name}</span><span {...stylex.props(s.quiet)}>{now}</span></span>
      <IconButton label={\`Thank \${name.split(' ')[0]}\`} variant="ghost" icon={<Icon icon={HeartIcon} size="sm" />} onClick={onThank} />
    </li>
  );
}

// ============= PAGE =============

type Sheet = 'save' | 'thank' | 'refer' | null;

export default function WorkforceEmployeeHome() {
  const toast = useToast();
  const isTwo = useMediaQuery('(min-width: 1000px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [done, setDone] = useState<TaskId[]>([]);
  const [openTask, setOpenTask] = useState<TaskId | null>('handbook');
  const [signature, setSignature] = useState('');
  const [wrong, setWrong] = useState<string[]>([]);
  const [hello, setHello] = useState('Hi Ava! I am Marcus. Lunch on your first day?');
  const [trips, setTrips] = useState<Trip[]>([{from: 20, to: 24, isApproved: true}]);
  const [pick, setPick] = useState<{from: number; to: number} | null>(null);
  const [isHidden, setIsHidden] = useState(false);
  const [isLong, setIsLong] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [save, setSave] = useState(6);
  const [draft, setDraft] = useState(6);
  const [thankWho, setThankWho] = useState('Tess Young');
  const [thankText, setThankText] = useState('');
  const [friend, setFriend] = useState('');

  const todo = TASKS.filter(t => !done.includes(t.id)).length;
  const finish = (id: TaskId, message: string) => {
    const next = TASKS.find(t => t.id !== id && !done.includes(t.id));
    setDone([...done, id]);
    setOpenTask(next?.id ?? null);
    toast({body: message});
  };

  const held = trips.reduce((sum, t) => sum + cost(t.from, t.to), 0);
  const left = YEAR - TAKEN - held;
  const picking = pick ? cost(pick.from, pick.to) : 0;
  const after = left - picking;
  const away = pick ? AWAY.filter(a => a.from <= pick.to && a.to >= pick.from).map(a => a.who) : [];
  const hitsTrip = pick ? trips.some(t => t.from <= pick.to && t.to >= pick.from) : false;
  const tap = (i: number) => {
    if (!pick || pick.from !== pick.to || i < pick.from) setPick({from: i, to: i});
    else if (i === pick.from) setPick(null);
    else {
      const blocked = trips.some(t => t.from > pick.from && t.from <= i);
      setPick(blocked ? {from: i, to: i} : {from: pick.from, to: i});
    }
  };
  const askFor = () => {
    if (!pick) return;
    setTrips([...trips, {...pick, isApproved: false}]);
    toast({body: \`Asked Priya for \${range(pick.from, pick.to)}.\`});
    setPick(null);
  };
  const asked = trips.filter(t => !t.isApproved);

  const slices = paycheck(6);
  const next = paycheck(draft);
  const nextKept = paycheck(save);

  const showDays = () => document.getElementById('eh-days')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const thank = (name: string) => {
    setThankWho(name);
    setSheet('thank');
  };

  const pay = (
    <section aria-label="Your last paycheck" {...stylex.props(s.slipWrap)}>
      <div {...stylex.props(s.slip)}>
        <div {...stylex.props(s.slipTop)}>
          <h2 {...stylex.props(s.h2)} style={{fontSize: 16}}>Paid June 30</h2>
          <IconButton label={isHidden ? 'Show amounts' : 'Hide amounts'} variant="ghost" icon={<Icon icon={isHidden ? EyeIcon : EyeOffIcon} size="sm" />} onClick={() => setIsHidden(!isHidden)} />
        </div>
        <div {...stylex.props(s.net, isHidden && s.hidden)}>{usd(slices[0].amount)}</div>
        <p {...stylex.props(s.quiet)}>In Chase checking 4417</p>
        <div aria-hidden {...stylex.props(s.ribbon)}>{slices.map(x => <span key={x.id} {...stylex.props(s.part)} style={{flexGrow: x.amount, flexBasis: 0, backgroundColor: x.color}} />)}</div>
        {slices.map(x => (
          <div key={x.id}>
            <div {...stylex.props(s.slice)}><span {...stylex.props(s.swatch)} style={{backgroundColor: x.color}} /><span>{x.name}</span><span {...stylex.props(isHidden && s.hidden)}>{usd(x.amount)}</span></div>
            {isLong && x.lines.map(l => <div key={l[0]} {...stylex.props(s.sub)}><span>{l[0]}</span><span {...stylex.props(isHidden && s.hidden)}>{usd(l[1])}</span></div>)}
          </div>
        ))}
        <div {...stylex.props(s.slipEnd)}>
          <span {...stylex.props(s.quiet)}>Before all that<br /><span {...stylex.props(s.strong, isHidden && s.hidden)} style={{color: 'var(--color-text-primary)', display: 'inline-block'}}>{usd(GROSS)}</span></span>
          <Button label={isLong ? 'Show less' : 'Every line'} variant="secondary" size="sm" aria-expanded={isLong} onClick={() => setIsLong(!isLong)} />
        </div>
      </div>
    </section>
  );

  const team = (
    <section aria-label="Your team today">
      <h2 {...stylex.props(s.h2)}>Your team today</h2>
      <ul {...stylex.props(s.team)}>{TEAM.map(t => <Mate key={t.name} name={t.name} now={t.now} isIn={t.isIn} onThank={() => thank(t.name)} />)}</ul>
    </section>
  );

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={2} xstyle={s.brand}>Kestrel</Heading>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.quiet)}>Wednesday, July 8</span>
              <Avatar name="Marcus Webb" size={32} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <header {...stylex.props(s.dawn)}>
              <Sun />
              <DawnArt />
              <div {...stylex.props(s.dawnIn)}>
                <h1 {...stylex.props(s.hello)}>Good morning, Marcus</h1>
                <p {...stylex.props(s.helloSub)}>Payday is in 7 days, and your week off in 26.</p>
                <div {...stylex.props(s.shorts)}>
                  <Shortcut icon={PalmtreeIcon} label="Take time off" onClick={showDays} />
                  <Shortcut icon={PiggyBankIcon} label="Change my 401(k)" onClick={() => { setDraft(save); setSheet('save'); }} />
                  <Shortcut icon={HeartIcon} label="Thank someone" onClick={() => setSheet('thank')} />
                  <Shortcut icon={UserPlusIcon} label="Refer a friend" onClick={() => setSheet('refer')} />
                </div>
              </div>
            </header>

            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.column)}>
                <section aria-label="To do">
                  <h2 {...stylex.props(s.h2)} aria-live="polite">{todo === 0 ? 'You are all caught up' : \`\${plural(todo, 'thing needs', 'things need')} you\`}</h2>
                  <ul {...stylex.props(s.tasks)}>
                    {TASKS.map(t => (
                      <TaskRow key={t.id} name={t.name} note={t.note} when={t.when} isSoon={t.isSoon} isDone={done.includes(t.id)} isOpen={openTask === t.id} onToggle={() => setOpenTask(openTask === t.id ? null : t.id)}>
                        {t.id === 'handbook' && (
                          <>
                            <p {...stylex.props(s.quiet)}>You can now work from another state for 30 days a year, and flights over 6 hours can be premium economy.</p>
                            <TextInput label="Type your name to sign" placeholder="Marcus Webb" value={signature} onChange={v => setSignature(v.slice(0, 28))} width="100%" />
                            {signature && <div aria-hidden {...stylex.props(s.sign)}><span {...stylex.props(s.signLine)} /><span {...stylex.props(s.signName)}>{signature}</span></div>}
                            <div><Button label="Sign" variant="primary" isDisabled={signature.trim().toLowerCase() !== 'marcus webb'} onClick={() => finish('handbook', 'Handbook signed. A copy is in your email.')} /></div>
                          </>
                        )}
                        {t.id === 'training' && (
                          <>
                            <p {...stylex.props(s.quiet)}>Priya emails from a new address. She needs five gift cards in the next hour. What do you do?</p>
                            <div {...stylex.props(s.choices)}>{CHOICES.map((c, i) => <Choice key={c} text={c} isBad={wrong.includes(c)} onPick={() => (i === 2 ? finish('training', 'Right. Training done until next July.') : setWrong([...wrong, c]))} />)}</div>
                            {wrong.length > 0 && <p role="status" {...stylex.props(s.quiet)}>Not quite. Replying tells them the address works.</p>}
                          </>
                        )}
                        {t.id === 'ava' && (
                          <>
                            <TextArea label="Your note to Ava" rows={2} value={hello} onChange={setHello} width="100%" />
                            <div><Button label="Send" variant="primary" isDisabled={hello.trim().length === 0} onClick={() => finish('ava', 'Sent. Ava gets it today.')} /></div>
                          </>
                        )}
                      </TaskRow>
                    ))}
                  </ul>
                </section>

                <section id="eh-days" aria-label="The days ahead">
                  <div {...stylex.props(s.daysTop)}>
                    <div>
                      <h2 {...stylex.props(s.h2)}>The days ahead</h2>
                      <p {...stylex.props(s.quiet)}>Tap the first and last day you want off.</p>
                    </div>
                    <div {...stylex.props(s.left)} aria-live="polite"><span {...stylex.props(s.leftN)}>{after}</span>{after === 1 ? 'day' : 'days'} left to take</div>
                  </div>
                  <div aria-hidden {...stylex.props(s.pips)}>{Array.from({length: YEAR}, (_, i) => <Pip key={i} kind={i < after ? 'left' : i < YEAR - TAKEN ? 'held' : 'taken'} />)}</div>
                  <div {...stylex.props(s.grid)}>
                    {WEEKDAYS.map(d => <span key={d} aria-hidden {...stylex.props(s.weekday)}>{d}</span>)}
                    {DAYS.map(day => {
                      const trip = trips.find(t => day.i >= t.from && day.i <= t.to && !isClosed(day.i));
                      const inPick = Boolean(pick && day.i >= pick.from && day.i <= pick.to && !isClosed(day.i));
                      return <DayCell key={day.i} day={day} isPicked={inPick} isTrip={Boolean(trip)} isAsked={Boolean(trip && !trip.isApproved)} isTight={isPhone} onPick={() => tap(day.i)} />;
                    })}
                  </div>
                  <div {...stylex.props(s.ask)}>
                    <div {...stylex.props(s.askWords)} aria-live="polite">
                      {pick ? (
                        <>
                          <h3 {...stylex.props(s.askTitle)}>{range(pick.from, pick.to)}, {plural(picking, 'day', 'days')}</h3>
                          <p {...stylex.props(s.quiet)}>{away.length > 0 ? \`\${away.join(' and ')} will be out too.\` : 'Everyone else on the team is in.'}</p>
                        </>
                      ) : (
                        <p {...stylex.props(s.quiet)}>{asked.length > 0 ? \`Waiting for Priya: \${asked.map(t => range(t.from, t.to)).join(', ')}.\` : 'August 3 to 7 is approved. Enjoy the lake.'}</p>
                      )}
                    </div>
                    {pick && <Button label="Clear" variant="ghost" onClick={() => setPick(null)} />}
                    {pick && <Button label="Ask Priya" variant="primary" isDisabled={after < 0 || hitsTrip} onClick={askFor} />}
                    {!pick && asked.length > 0 && <Button label="Take it back" variant="ghost" onClick={() => setTrips(trips.filter(t => t.isApproved))} />}
                  </div>
                </section>
                {!isTwo && pay}
                {!isTwo && team}
              </div>
              {isTwo && <div {...stylex.props(s.column)}>{pay}{team}</div>}
            </div>
          </LayoutContent>
        }
      />

      <Dialog isOpen={sheet === 'save'} onOpenChange={() => setSheet(null)} width={420} purpose="form" style={ROOT_DIALOG}>
        <DialogHeader title="Change my 401(k)" subtitle="Kestrel matches the first 4%." onOpenChange={() => setSheet(null)} />
        <div {...stylex.props(s.form)}>
          <div>
            <div {...stylex.props(s.pair)}><span>Save from each check</span><span {...stylex.props(s.strong)}>{draft}%, {usd(next[2].amount, 0)}</span></div>
            <Slider label="Share of pay" isLabelHidden min={0} max={20} step={1} value={draft} valueDisplay="none" onChange={(v: number) => setDraft(v)} />
          </div>
          <div {...stylex.props(s.pair)}><span>You take home July 15</span><span {...stylex.props(s.strong)}>{usd(next[0].amount, 0)}</span></div>
          <p {...stylex.props(s.quiet)}>{draft === save ? 'This is what you save now.' : \`\${usd(Math.abs(next[0].amount - nextKept[0].amount), 0)} \${next[0].amount > nextKept[0].amount ? 'more' : 'less'} in your pocket each time, and \${usd(Math.abs(next[2].amount - nextKept[2].amount), 0)} \${next[2].amount > nextKept[2].amount ? 'more' : 'less'} saved.\`}</p>
        </div>
        <div {...stylex.props(s.formEnd)}>
          <Button label="Cancel" variant="ghost" onClick={() => setSheet(null)} />
          <Button label={\`Save \${draft}%\`} variant="primary" isDisabled={draft === save} onClick={() => { setSave(draft); setSheet(null); toast({body: \`You save \${draft}% from July 15.\`}); }} />
        </div>
      </Dialog>

      <Dialog isOpen={sheet === 'thank'} onOpenChange={() => setSheet(null)} width={420} purpose="form" style={ROOT_DIALOG}>
        <DialogHeader title="Thank someone" subtitle="They and their manager will see it." onOpenChange={() => setSheet(null)} />
        <div {...stylex.props(s.form)}>
          <Selector label="Who" width="100%" value={thankWho} onChange={setThankWho} options={TEAM.map(t => ({value: t.name, label: t.name}))} />
          <TextArea label="What did they do?" rows={3} width="100%" value={thankText} onChange={setThankText} />
        </div>
        <div {...stylex.props(s.formEnd)}>
          <Button label="Cancel" variant="ghost" onClick={() => setSheet(null)} />
          <Button label="Send thanks" variant="primary" isDisabled={thankText.trim().length === 0} icon={<Icon icon={HeartIcon} size="sm" color="inherit" />} onClick={() => { setSheet(null); setThankText(''); toast({body: \`\${thankWho.split(' ')[0]} will love that.\`}); }} />
        </div>
      </Dialog>

      <Dialog isOpen={sheet === 'refer'} onOpenChange={() => setSheet(null)} width={420} purpose="form" style={ROOT_DIALOG}>
        <DialogHeader title="Refer a friend" subtitle="You get $2,500 once they have been here 90 days." onOpenChange={() => setSheet(null)} />
        <div {...stylex.props(s.form)}>
          <TextInput label="Their email" type="email" width="100%" value={friend} onChange={setFriend} />
        </div>
        <div {...stylex.props(s.formEnd)}>
          <Button label="Cancel" variant="ghost" onClick={() => setSheet(null)} />
          <Button label="Send invite" variant="primary" isDisabled={!/^\\S+@\\S+\\.\\S+$/.test(friend)} icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} onClick={() => { setSheet(null); setFriend(''); toast({body: 'Invite sent. We will tell you if they apply.'}); }} />
        </div>
      </Dialog>
    </div>
  );
}

/** Dialogs open in the top layer, so they carry the accent themselves. */
const ROOT_DIALOG = {'--color-accent': 'light-dark(#B23A48, #FF9DA6)'} as CSSProperties;
`;export{e as default};