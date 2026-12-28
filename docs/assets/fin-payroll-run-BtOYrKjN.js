var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Payroll Run: check what changed, follow the money, submit.
 *
 * Frame: LayoutHeader 56 (mark, pay date, deadline) | LayoutPanel start 272
 * (four steps, then a running total against the last run) | LayoutContent (one
 * step at a time, with Back and Continue pinned below).
 *
 * One function pays each person. Settling a flag, filling in hours or adding a
 * bonus runs it again, so the rail total, the register, the money map and the
 * debit on the last step can never disagree.
 *
 * Responsive contract:
 * - >=1000px: step rail beside the step.
 * - <1000px: the rail becomes four numbered tabs above the step.
 * - <700px: change charts drop under the name, the register keeps name and
 *   take-home, the money map is redrawn at phone width.
 *
 * Fixture policy: fixed July 15, 2026 run, no clocks, no randomness, no network.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, CheckIcon, ChevronDownIcon, SearchIcon} from 'lucide-react';

// ============= DATA =============

interface Flag {
  /** What happened, in one line. */
  what: string;
  why: string;
  yes: string;
  /** The other way out: replaces the extra pay line. */
  fix?: {label: string; extra: number; done: string};
  isBlocking?: boolean;
}

interface Employee {
  id: string;
  name: string;
  job: string;
  pay: string;
  base: number;
  extra: number;
  extraName?: string;
  last: number;
  /** Share of gross into the 401(k). */
  save: number;
  health: number;
  federal: number;
  flag?: Flag;
}

const START: Employee[] = [
  {id: 'mei', name: 'Mei Tanaka', job: 'Lab technician', pay: '$40 an hour', base: 0, extra: 0, extraName: 'Scheduled hours', last: 2880, save: 0.04, health: 74, federal: 0.1, flag: {what: 'No hours yet', why: 'Mei didn’t send a timesheet for July 1 to 15. Her schedule says 72 hours.', yes: 'Use 72 hours', isBlocking: true}},
  {id: 'priya', name: 'Priya Nair', job: 'Account executive', pay: '$96,000 a year', base: 4000, extra: 4500, extraName: 'Q2 commission', last: 4000, save: 0.06, health: 112, federal: 0.19, flag: {what: '$4,500 more than last time', why: 'Q2 commission. It matches the signed plan.', yes: 'Looks right'}},
  {id: 'jonah', name: 'Jonah Reyes', job: 'Warehouse lead', pay: '$30 an hour', base: 2400, extra: 1395, extraName: 'Overtime, 31 hours', last: 2490, save: 0.03, health: 74, federal: 0.1, flag: {what: '31 hours of overtime', why: 'He usually has 2. Tahoe inventory ran three nights, but one night is logged twice.', yes: 'Pay all 31', fix: {label: 'Pay 21 hours', extra: 945, done: 'Paying 21 hours of overtime'}}},
  {id: 'aisha', name: 'Aisha Bello', job: 'Product designer', pay: '$132,000 a year', base: 5500, extra: -2200, extraName: 'Parental leave', last: 5500, save: 0.05, health: 168, federal: 0.13, flag: {what: '$2,200 less than last time', why: 'Parental leave began July 9. California pays her the rest.', yes: 'Looks right'}},
  {id: 'theo', name: 'Theo Lindqvist', job: 'Engineering manager', pay: '$198,000 a year', base: 8250, extra: 0, last: 7000, save: 0.08, health: 224, federal: 0.21, flag: {what: '$1,250 raise', why: 'Promoted to manager on July 1. Dana signed the letter.', yes: 'Looks right'}},
  {id: 'dana', name: 'Dana Whitfield', job: 'Finance lead', pay: '$186,000 a year', base: 7750, extra: 0, last: 7750, save: 0.1, health: 224, federal: 0.2},
  {id: 'marcus', name: 'Marcus Webb', job: 'Staff engineer', pay: '$228,000 a year', base: 9500, extra: 0, last: 9500, save: 0.12, health: 168, federal: 0.22},
  {id: 'nadia', name: 'Nadia Osei', job: 'People partner', pay: '$148,800 a year', base: 6200, extra: 0, last: 6200, save: 0.06, health: 188, federal: 0.16},
  {id: 'jo', name: 'Jo Okafor', job: 'Growth marketer', pay: '$124,800 a year', base: 5200, extra: 0, last: 5200, save: 0.05, health: 74, federal: 0.16},
  {id: 'luis', name: 'Luis Herrera', job: 'Support specialist', pay: '$31 an hour', base: 2480, extra: 0, last: 2480, save: 0.04, health: 74, federal: 0.09},
  {id: 'hana', name: 'Hana Kim', job: 'Firmware engineer', pay: '$187,200 a year', base: 7800, extra: 0, last: 7800, save: 0.1, health: 112, federal: 0.2},
  {id: 'omar', name: 'Omar Haddad', job: 'Office manager', pay: '$81,600 a year', base: 3400, extra: 0, last: 3400, save: 0.04, health: 112, federal: 0.11},
];

const STEPS = [
  {id: 'changes', name: 'What changed'},
  {id: 'people', name: 'Everyone’s pay'},
  {id: 'money', name: 'Where it goes'},
  {id: 'submit', name: 'Submit'},
];

// ============= THE MATH =============

const STATE = 0.058;
const FICA = 0.0765;
const MATCH = 0.04;
const MEI_HOURS = 2880;

function payOf(e: Employee, bonus = 0, gross = e.base + e.extra + bonus) {
  const save = gross * e.save;
  const health = gross > 0 ? e.health : 0;
  const taxable = gross - save - health;
  const federal = taxable * e.federal;
  const state = taxable * STATE;
  const fica = (gross - health) * FICA;
  return {gross, save, health, federal, state, fica, taxes: federal + state + fica, net: taxable - federal - state - fica, companyTax: (gross - health) * FICA, match: gross * Math.min(MATCH, e.save)};
}

type Pay = ReturnType<typeof payOf>;

function sumPay(list: Pay[]): Pay {
  const zero: Pay = {gross: 0, save: 0, health: 0, federal: 0, state: 0, fica: 0, taxes: 0, net: 0, companyTax: 0, match: 0};
  return list.reduce((a, b) => {
    const next = {...a};
    for (const k of Object.keys(zero) as (keyof Pay)[]) next[k] = a[k] + b[k];
    return next;
  }, zero);
}

const cashOf = (p: Pay) => p.gross + p.companyTax + p.match;
const LAST = sumPay(START.map(e => payOf(e, 0, e.last)));

const usd = (n: number, digits = 0) => {
  const text = Math.abs(n).toLocaleString('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits});
  return n < 0 && Math.abs(n) >= 0.5 ? \`−\${text}\` : text;
};

// ============= STYLES =============

const NARROW = '@media (max-width: 699px)';
const STACKED = '@media (max-width: 999px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  bad: {color: 'var(--color-text-error)'},
  end: {textAlign: 'end'},

  // ---- rail ----
  rail: {display: 'flex', flexDirection: 'column', gap: 28, minHeight: '100%', boxSizing: 'border-box', padding: 20, paddingBlockStart: 24},
  steps: {display: 'flex', flexDirection: {default: 'column', [STACKED]: 'row'}, margin: 0, padding: 0, listStyle: 'none', gap: {default: 0, [STACKED]: 4}},
  stepItem: {position: 'relative', flex: {default: 'none', [STACKED]: 1}},
  thread: {position: 'absolute', insetInlineStart: 23, insetBlockStart: 42, width: 2, height: 16, borderRadius: 1, backgroundColor: 'var(--color-border-emphasized)', display: {default: 'block', [STACKED]: 'none'}},
  threadOn: {backgroundColor: 'var(--color-accent)'},
  step: {
    display: 'flex',
    flexDirection: {default: 'row', [NARROW]: 'column'},
    alignItems: 'center',
    gap: {default: 12, [NARROW]: 4},
    width: '100%',
    minHeight: 50,
    paddingInline: {default: 10, [NARROW]: 2},
    paddingBlock: {default: 0, [NARROW]: 6},
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    fontSize: {default: 15, [NARROW]: 13},
    lineHeight: {default: '20px', [NARROW]: '16px'},
    textAlign: {default: 'start', [NARROW]: 'center'},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  stepOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  dot: {width: 28, height: 28, flexShrink: 0, borderRadius: 14, display: 'grid', placeItems: 'center', fontSize: 14, fontWeight: 600, boxSizing: 'border-box', color: 'var(--color-text-secondary)', boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)'},
  dotOn: {backgroundColor: 'var(--color-accent)', color: 'var(--pr-on)', boxShadow: 'none'},
  dotDone: {color: 'var(--color-accent)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  badge: {marginInlineStart: 'auto', minWidth: 20, height: 20, boxSizing: 'border-box', paddingInline: 6, borderRadius: 10, fontSize: 13, lineHeight: '20px', fontWeight: 600, textAlign: 'center', backgroundColor: 'var(--pr-tint)', color: 'var(--color-accent)', display: {default: 'block', [STACKED]: 'none'}},
  tally: {marginBlockStart: 'auto', display: 'flex', flexDirection: 'column', gap: 2},
  tallyBig: {fontFamily: 'var(--font-family-heading)', fontSize: 32, lineHeight: '38px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},

  // ---- page ----
  frame: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
  page: {maxWidth: 980, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: {default: '28px 44px', [NARROW]: '16px 28px'}, display: 'flex', flexDirection: 'column', gap: 24},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 30, [NARROW]: 25}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  lead: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', maxWidth: 600},
  bar: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  barTotal: {display: {default: 'none', [STACKED]: 'flex'}, flexDirection: 'column', fontSize: 17, lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- changes ----
  flags: {margin: 0, padding: 0, listStyle: 'none', borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', overflow: 'hidden'},
  flag: {display: 'grid', gridTemplateColumns: {default: '40px minmax(0, 1fr) minmax(0, 300px)', [NARROW]: '40px minmax(0, 1fr)'}, columnGap: 16, rowGap: 14, padding: {default: 20, [NARROW]: 16}, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  flagText: {display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0},
  flagWhat: {fontSize: 16, lineHeight: '22px', fontWeight: 600},
  flagWhy: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  flagActs: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockStart: 10, minHeight: 32},
  settled: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: 'var(--color-accent)'},
  jump: {position: 'relative', height: 70, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, alignSelf: 'center', marginInline: 24},
  jumpLine: {position: 'absolute', insetInline: 0, insetBlockStart: 33, height: 4, borderRadius: 2, backgroundColor: 'var(--pr-track)'},
  jumpMove: {position: 'absolute', insetBlockStart: 33, height: 4, backgroundColor: 'var(--color-accent)', transition: {default: 'left .3s, width .3s', [CALM]: 'none'}},
  jumpDot: {position: 'absolute', insetBlockStart: 27, width: 16, height: 16, marginInlineStart: -8, borderRadius: 8, boxSizing: 'border-box', transition: {default: 'left .3s', [CALM]: 'none'}},
  jumpWas: {backgroundColor: 'var(--color-background-surface)', borderWidth: 3, borderStyle: 'solid', borderColor: 'var(--pr-was)'},
  jumpNow: {backgroundColor: 'var(--color-accent)'},
  jumpText: {position: 'absolute', transform: 'translateX(-50%)', fontSize: 13, lineHeight: '18px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', transition: {default: 'left .3s', [CALM]: 'none'}},
  jumpTop: {insetBlockStart: 3, fontWeight: 600},
  jumpLow: {insetBlockStart: 49, color: 'var(--color-text-secondary)'},

  // ---- register ----
  tools: {display: 'flex', alignItems: 'center', gap: 12},
  table: {borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', overflow: 'hidden'},
  tr: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.8fr) repeat(4, minmax(0, 1fr)) 20px', [NARROW]: 'minmax(0, 1fr) auto 20px'}, alignItems: 'center', columnGap: 12, width: '100%', boxSizing: 'border-box', minHeight: 52, paddingInline: 16, border: 'none', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', background: 'none', font: 'inherit', fontSize: 14, color: 'inherit', textAlign: 'start', fontVariantNumeric: 'tabular-nums'},
  trBtn: {cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -3},
  trHead: {minHeight: 40, borderBlockStartWidth: 0},
  trSum: {fontWeight: 600, backgroundColor: 'var(--pr-tint)'},
  th: {display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0, border: 'none', background: 'none', font: 'inherit', fontSize: 13, color: 'var(--color-text-secondary)', cursor: 'pointer', borderRadius: 4, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 3},
  thEnd: {justifyContent: 'flex-end'},
  thOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  wide: {display: {default: 'block', [NARROW]: 'none'}},
  wideFlex: {display: {default: 'inline-flex', [NARROW]: 'none'}},
  who: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  name: {fontSize: 14, lineHeight: '20px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  chev: {display: 'grid', color: 'var(--color-text-secondary)', transition: {default: 'transform .2s', [CALM]: 'none'}},
  chevOpen: {transform: 'rotate(180deg)'},
  more: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr) 176px', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 14, paddingInline: {default: '60px 48px', [NARROW]: '16px'}, paddingBlock: '4px 20px'},
  pair: {display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px', paddingBlock: 4, fontVariantNumeric: 'tabular-nums'},

  // ---- money map ----
  map: {display: 'block', width: '100%', height: 'auto'},
  flow: {transition: {default: 'opacity .2s', [CALM]: 'none'}},
  due: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 1fr) 110px', [NARROW]: 'minmax(0, 1fr) auto'}, columnGap: 16, alignItems: 'center', minHeight: 48, paddingInline: 16, fontSize: 14, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  // ---- submit ----
  compare: {gridColumn: '1 / -1'},
  versus: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.6fr) repeat(3, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1.3fr) repeat(3, minmax(0, 1fr))'}, columnGap: 8, alignItems: 'center', minHeight: 44, paddingInline: 16, fontSize: 14, lineHeight: '18px', borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  versusHead: {minHeight: 36, fontSize: 13, color: 'var(--color-text-secondary)'},
  final: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 48, [NARROW]: 28}},
  debit: {fontFamily: 'var(--font-family-heading)', fontSize: {default: 60, [NARROW]: 46}, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  track: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column'},
  stop: {position: 'relative', display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', columnGap: 14, paddingBlockEnd: 24},
  stopDot: {width: 14, height: 14, marginBlockStart: 4, marginInlineStart: 3, borderRadius: 7, boxSizing: 'border-box', borderWidth: 3, borderStyle: 'solid', borderColor: 'var(--color-accent)'},
  stopDone: {backgroundColor: 'var(--color-accent)'},
  stopLine: {position: 'absolute', insetInlineStart: 9, insetBlockStart: 22, insetBlockEnd: 0, width: 2, backgroundColor: 'var(--pr-track)'},
  check: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, fontSize: 15, lineHeight: '20px'},
  checkDot: {width: 24, height: 24, borderRadius: 12, flexShrink: 0, display: 'grid', placeItems: 'center', backgroundColor: 'var(--color-accent)', color: 'var(--pr-on)'},
  checkOff: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--color-text-error)'},
});

const ROOT = {
  '--color-accent': 'light-dark(#A83F1B, #F4A17C)',
  '--pr-on': 'light-dark(#FFFFFF, #3A1405)',
  '--pr-tint': 'light-dark(#FAE9E1, #3A241B)',
  '--pr-track': 'light-dark(#DDE2EA, #35363C)',
  '--pr-was': 'light-dark(#8893A3, #8D929B)',
  '--pr-net': 'light-dark(#C2552C, #F4A17C)',
  '--pr-irs': 'light-dark(#4A5F86, #8FA6D0)',
  '--pr-state': 'light-dark(#2F8F87, #63BDB4)',
  '--pr-save': 'light-dark(#C99A2C, #E2BB5C)',
  '--pr-health': 'light-dark(#8A6BB8, #B79ADF)',
  '--pr-gross': 'light-dark(#7D4A35, #C98B70)',
  '--pr-company': 'light-dark(#9AA4B3, #6D7480)',
  height: '100dvh',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M7 17.500c2.300 0 2.300-7 4.700-7s2.300 7 4.600 7 2.400-7 4.700-7" fill="none" stroke="var(--pr-on)" strokeWidth="2.200" strokeLinecap="round" />
    </svg>
  );
}

/** Last check and this check on one shared dollar scale. */
function Jump({was, now}: {was: number; now: number}) {
  const top = 9000;
  const x = (n: number) => (Math.min(top, Math.max(0, n)) / top) * 100;
  const from = Math.min(x(was), x(now));
  const isClose = Math.abs(x(was) - x(now)) < 1;
  return (
    <div role="img" aria-label={\`Last time \${usd(was)}, now \${usd(now)}\`} {...stylex.props(s.jump)}>
      <span {...stylex.props(s.jumpLine)} />
      <span {...stylex.props(s.jumpMove)} style={{left: \`\${from}%\`, width: \`\${Math.abs(x(was) - x(now))}%\`}} />
      {!isClose && <span {...stylex.props(s.jumpDot, s.jumpWas)} style={{left: \`\${x(was)}%\`}} />}
      <span {...stylex.props(s.jumpDot, s.jumpNow)} style={{left: \`\${x(now)}%\`}} />
      <span {...stylex.props(s.jumpText, s.jumpTop)} style={{left: \`\${x(now)}%\`}}>{usd(now)}</span>
      <span {...stylex.props(s.jumpText, s.jumpLow)} style={{left: \`\${x(was)}%\`}}>{usd(was)} last time</span>
    </div>
  );
}

interface Settled {
  [id: string]: string;
}

function Changes({people, settled, onSettle, onUndo}: {people: Employee[]; settled: Settled; onSettle: (e: Employee, extra: number, text: string) => void; onUndo: (id: string) => void}) {
  return (
    <ul {...stylex.props(s.flags)}>
      {people.filter(e => e.flag).map(e => {
        const flag = e.flag as Flag;
        const done = settled[e.id];
        return (
          <li key={e.id} {...stylex.props(s.flag)}>
            <Avatar name={e.name} size={40} />
            <div {...stylex.props(s.flagText)}>
              <span {...stylex.props(s.quiet)}>{e.name}, {e.job.toLowerCase()}</span>
              <span {...stylex.props(s.flagWhat, Boolean(flag.isBlocking) && !done && s.bad)}>{flag.what}</span>
              <p {...stylex.props(s.flagWhy)}>{flag.why}</p>
              <div {...stylex.props(s.flagActs)}>
                {done ? (
                  <>
                    <span {...stylex.props(s.settled)}><Icon icon={CheckIcon} size="sm" color="inherit" />{done}</span>
                    <Button label="Undo" aria-label={\`Undo for \${e.name}\`} size="sm" variant="ghost" onClick={() => onUndo(e.id)} />
                  </>
                ) : (
                  <>
                    <Button label={flag.yes} aria-label={\`\${flag.yes}, \${e.name}\`} variant="secondary" onClick={() => onSettle(e, flag.isBlocking ? MEI_HOURS : e.extra, flag.isBlocking ? 'Paying 72 hours' : flag.yes === 'Looks right' ? 'Checked' : 'Paying all 31 hours')} />
                    {flag.fix && <Button label={flag.fix.label} variant="ghost" onClick={() => flag.fix && onSettle(e, flag.fix.extra, flag.fix.done)} />}
                  </>
                )}
              </div>
            </div>
            <Jump was={e.last} now={e.base + e.extra} />
          </li>
        );
      })}
    </ul>
  );
}

type SortKey = 'name' | 'gross' | 'save' | 'taxes' | 'net';

function Register({people, bonus, onBonus}: {people: Employee[]; bonus: Record<string, number>; onBonus: (id: string, n: number) => void}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{key: SortKey; isUp: boolean}>({key: 'gross', isUp: false});
  const [openId, setOpenId] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  const rows = people
    .filter(e => !needle || \`\${e.name} \${e.job}\`.toLowerCase().includes(needle))
    .map(e => ({e, pay: payOf(e, bonus[e.id] ?? 0)}))
    .sort((a, b) => {
      const by = sort.key === 'name' ? a.e.name.localeCompare(b.e.name) : a.pay[sort.key] - b.pay[sort.key];
      return sort.isUp ? by : -by;
    });
  const sum = sumPay(rows.map(r => r.pay));
  const head = (key: SortKey, label: string, isEnd: boolean, isWide: boolean) => {
    const isOn = sort.key === key;
    return (
      <button type="button" onClick={() => setSort({key, isUp: isOn ? !sort.isUp : key === 'name'})} {...stylex.props(s.th, isEnd && s.thEnd, isOn && s.thOn, isWide && s.wideFlex)}>
        {label}{isOn && <Icon icon={sort.isUp ? ArrowUpIcon : ArrowDownIcon} size="xsm" color="inherit" />}
      </button>
    );
  };
  return (
    <>
      <div {...stylex.props(s.tools)}>
        <TextInput label="Search people" isLabelHidden placeholder="Name or job" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width={260} />
      </div>
      {rows.length === 0 ? (
        <EmptyState title={\`No one matches “\${query.trim()}”\`} actions={<Button label="Clear search" variant="secondary" onClick={() => setQuery('')} />} />
      ) : (
        <div {...stylex.props(s.table)}>
          <div {...stylex.props(s.tr, s.trHead)}>
            {head('name', 'Person', false, false)}{head('gross', 'Gross', true, true)}{head('save', 'Savings', true, true)}{head('taxes', 'Taxes', true, true)}{head('net', 'Take-home', true, false)}<span />
          </div>
          {rows.map(({e, pay}) => {
            const isOpen = openId === e.id;
            return (
              <div key={e.id}>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : e.id)} {...stylex.props(s.tr, s.trBtn)}>
                  <span {...stylex.props(s.who)}>
                    <Avatar name={e.name} size={32} />
                    <span {...stylex.props(s.stack)}><span {...stylex.props(s.name)}>{e.name}</span><span {...stylex.props(s.quiet)}>{e.pay}</span></span>
                  </span>
                  <span {...stylex.props(s.end, s.wide)}>{usd(pay.gross)}</span>
                  <span {...stylex.props(s.end, s.wide)}>{usd(pay.save)}</span>
                  <span {...stylex.props(s.end, s.wide)}>{usd(pay.taxes)}</span>
                  <span {...stylex.props(s.end, s.strong, pay.net === 0 && s.bad)}>{pay.net === 0 ? 'No hours' : usd(pay.net)}</span>
                  <span {...stylex.props(s.chev, isOpen && s.chevOpen)}><Icon icon={ChevronDownIcon} size="sm" color="inherit" /></span>
                </button>
                {isOpen && (
                  <div {...stylex.props(s.more)}>
                    <div>
                      <div {...stylex.props(s.pair)}><span>Regular pay</span><span>{usd(e.base)}</span></div>
                      {e.extra !== 0 && <div {...stylex.props(s.pair)}><span>{e.extraName}</span><span>{usd(e.extra)}</span></div>}
                      <div {...stylex.props(s.pair)}><span>Health plan</span><span>{usd(-pay.health)}</span></div>
                      <div {...stylex.props(s.pair)}><span>401(k), {Math.round(e.save * 100)}%</span><span>{usd(-pay.save)}</span></div>
                    </div>
                    <div>
                      <div {...stylex.props(s.pair)}><span>Federal income tax</span><span>{usd(-pay.federal)}</span></div>
                      <div {...stylex.props(s.pair)}><span>California income tax</span><span>{usd(-pay.state)}</span></div>
                      <div {...stylex.props(s.pair)}><span>Social Security, Medicare</span><span>{usd(-pay.fica)}</span></div>
                    </div>
                    <NumberInput label="One-time bonus" value={bonus[e.id] ?? 0} min={0} max={20000} step={100} units="USD" width="100%" onChange={(n: number) => onBonus(e.id, n)} />
                  </div>
                )}
              </div>
            );
          })}
          <div {...stylex.props(s.tr, s.trSum)}>
            <span>{rows.length} people</span>
            <span {...stylex.props(s.end, s.wide)}>{usd(sum.gross)}</span>
            <span {...stylex.props(s.end, s.wide)}>{usd(sum.save)}</span>
            <span {...stylex.props(s.end, s.wide)}>{usd(sum.taxes)}</span>
            <span {...stylex.props(s.end)}>{usd(sum.net)}</span>
            <span />
          </div>
        </div>
      )}
    </>
  );
}

// ============= MONEY MAP =============

interface Target {
  id: string;
  name: string;
  note: string;
  due: string;
  color: string;
  fromGross: number;
  fromCompany: number;
}

function targetsOf(sum: Pay): Target[] {
  return [
    {id: 'net', name: 'Your team', note: 'Take-home pay', due: 'Wednesday, July 15', color: 'var(--pr-net)', fromGross: sum.net, fromCompany: 0},
    {id: 'irs', name: 'IRS', note: 'Income tax, Social Security, Medicare', due: 'Friday, July 17', color: 'var(--pr-irs)', fromGross: sum.federal + sum.fica, fromCompany: sum.companyTax},
    {id: 'save', name: 'Guideline 401(k)', note: 'Savings and your match', due: 'Friday, July 17', color: 'var(--pr-save)', fromGross: sum.save, fromCompany: sum.match},
    {id: 'state', name: 'California', note: 'State income tax', due: 'Friday, July 17', color: 'var(--pr-state)', fromGross: sum.state, fromCompany: 0},
    {id: 'health', name: 'Meridian Health', note: 'Employee premiums', due: 'August 1', color: 'var(--pr-health)', fromGross: sum.health, fromCompany: 0},
  ];
}

function MoneyMap({sum, isSmall}: {sum: Pay; isSmall: boolean}) {
  const [hot, setHot] = useState<string | null>(null);
  const targets = targetsOf(sum);
  const W = isSmall ? 358 : 916;
  const H = isSmall ? 470 : 430;
  const gap = 40;
  const total = cashOf(sum);
  const k = (H - gap * (targets.length - 1) - 16) / total;
  const left = 0;
  const right = isSmall ? 210 : 670;
  const nodeW = 14;
  const company = sum.companyTax + sum.match;
  const grossH = sum.gross * k;
  const companyH = company * k;
  const startY = (H - grossH - companyH - 48 - 40) / 2 + 4;
  let gy = startY;
  let cy = startY + grossH + 48;
  let ty = 4;
  const flows = targets.map(t => {
    const top = ty;
    const parts: {d: string; from: 'gross' | 'company'}[] = [];
    const band = (y0: number, h: number, y1: number) => {
      const x0 = left + nodeW;
      const mid = (x0 + right) / 2;
      return \`M\${x0} \${y0}C\${mid} \${y0} \${mid} \${y1} \${right} \${y1}V\${y1 + h}C\${mid} \${y1 + h} \${mid} \${y0 + h} \${x0} \${y0 + h}Z\`;
    };
    if (t.fromGross > 0) {
      parts.push({d: band(gy, t.fromGross * k, ty), from: 'gross'});
      gy += t.fromGross * k;
      ty += t.fromGross * k;
    }
    if (t.fromCompany > 0) {
      parts.push({d: band(cy, t.fromCompany * k, ty), from: 'company'});
      cy += t.fromCompany * k;
      ty += t.fromCompany * k;
    }
    const h = ty - top;
    ty += gap;
    return {t, top, h, parts, amount: t.fromGross + t.fromCompany};
  });
  const label = (y: number, h: number) => Math.min(H - 22, y + h / 2 - 3);
  return (
    <svg viewBox={\`0 0 \${W} \${H}\`} role="img" aria-label={\`How \${usd(total)} is split\`} {...stylex.props(s.map)}>
      {flows.map(({t, parts}) => (
        <g key={t.id} onMouseEnter={() => setHot(t.id)} onMouseLeave={() => setHot(null)} fill={t.color} {...stylex.props(s.flow)} style={{opacity: hot === null ? 0.34 : hot === t.id ? 0.62 : 0.12}}>
          {parts.map(p => <path key={p.from} d={p.d} />)}
        </g>
      ))}
      <rect x={left} y={startY} width={nodeW} height={grossH} rx="4" fill="var(--pr-gross)" />
      <rect x={left} y={startY + grossH + 48} width={nodeW} height={companyH} rx="4" fill="var(--pr-company)" />
      <g fill="var(--color-text-primary)" pointerEvents="none">
        <text x={left + 26} y={startY + (sum.net * k) / 2 - 4} fontSize="15" fontWeight="600">Gross pay</text>
        <text x={left + 26} y={startY + (sum.net * k) / 2 + 16} fontSize="15">{usd(sum.gross)}</text>
        <text x={left} y={startY + grossH + companyH + 48 + 21} fontSize="15" fontWeight="600">Kestrel adds</text>
        <text x={left} y={startY + grossH + companyH + 48 + 40} fontSize="15">{usd(company)}</text>
      </g>
      {flows.map(({t, top, h, amount}) => (
        <g key={t.id} onMouseEnter={() => setHot(t.id)} onMouseLeave={() => setHot(null)}>
          <rect x={right} y={top} width={nodeW} height={Math.max(3, h)} rx="4" fill={t.color} />
          <text x={right + 26} y={label(top, h)} fontSize="15" fontWeight="600" fill="var(--color-text-primary)">{t.name}</text>
          <text x={right + 26} y={label(top, h) + 19} fontSize="14" fill="var(--color-text-secondary)">{usd(amount)}{isSmall ? '' : \`, \${Math.round((amount / total) * 100)}%\`}</text>
        </g>
      ))}
    </svg>
  );
}

// ============= PAGE =============

export default function PayrollRun() {
  const hasRail = useMediaQuery('(min-width: 1000px)');
  const isSmall = useMediaQuery('(max-width: 699px)');
  const [people, setPeople] = useState(START);
  const [settled, setSettled] = useState<Settled>({});
  const [bonus, setBonus] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const [isAsking, setIsAsking] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const sum = sumPay(people.map(e => payOf(e, bonus[e.id] ?? 0)));
  const cash = cashOf(sum);
  const change = cash - cashOf(LAST);
  const open = people.filter(e => e.flag && !settled[e.id]);
  const isBlocked = open.some(e => e.flag?.isBlocking);
  const bonusSum = Object.values(bonus).reduce((a, b) => a + b, 0);

  const settle = (e: Employee, extra: number, text: string) => {
    setPeople(prev => prev.map(p => (p.id === e.id ? {...p, extra} : p)));
    setSettled({...settled, [e.id]: text});
  };
  const undo = (id: string) => {
    const was = START.find(e => e.id === id);
    if (was) setPeople(prev => prev.map(p => (p.id === id ? {...p, extra: was.extra} : p)));
    setSettled(prev => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)));
  };

  const heads: {title: string; lead: string}[] = [
    {title: open.length === 0 ? 'Every change is checked' : \`\${open.length} \${open.length === 1 ? 'paycheck looks' : 'paychecks look'} different\`, lead: \`The other \${people.length - people.filter(e => e.flag).length} people get what they got on June 30.\`},
    {title: 'What each person gets', lead: 'Open a person to see every line or add a one-time bonus.'},
    {title: \`\${usd(cash)} leaves your account\`, lead: 'Your team gets the largest share. We send the rest to each agency for you.'},
    isSubmitted
      ? {title: 'Payroll is on its way', lead: 'You can still cancel until 5 PM today.'}
      : {title: 'Ready when you are', lead: 'Submit by 5 PM today so everyone gets paid on Wednesday.'},
  ];

  const railSteps = (
    <ol aria-label="Payroll steps" {...stylex.props(s.steps)}>
      {STEPS.map((st, i) => {
        const isOn = i === step;
        const isDone = isSubmitted || (i === 0 ? open.length === 0 : i < step);
        return (
          <li key={st.id} {...stylex.props(s.stepItem)}>
            <button type="button" aria-current={isOn ? 'step' : undefined} onClick={() => setStep(i)} {...stylex.props(s.step, isOn && s.stepOn)}>
              <span {...stylex.props(s.dot, isDone && s.dotDone, isOn && s.dotOn)}>{isDone && !isOn ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : i + 1}</span>
              {st.name}
              {i === 0 && open.length > 0 && <span {...stylex.props(s.badge)}>{open.length}</span>}
            </button>
            {i < STEPS.length - 1 && <span {...stylex.props(s.thread, i < step && s.threadOn)} />}
          </li>
        );
      })}
    </ol>
  );

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <span {...stylex.props(s.brand)}>{isSmall ? 'July 15 payroll' : 'Payroll for July 1 to 15'}</span>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.quiet)}>{isSubmitted ? 'Submitted at 10:12 AM' : isSmall ? 'Due 5 PM today' : 'Submit by 5 PM today'}</span>
            </div>
          </LayoutHeader>
        }
        start={hasRail ? (
          <LayoutPanel width={272} padding={0} hasDivider label="Steps">
            <div {...stylex.props(s.rail)}>
              {railSteps}
              <div {...stylex.props(s.tally)}>
                <span {...stylex.props(s.quiet)}>Total cost</span>
                <span aria-live="polite" {...stylex.props(s.tallyBig)}>{usd(cash)}</span>
                <span {...stylex.props(s.quiet, s.num)}>{Math.abs(change) < 1 ? 'Same as June 30' : \`\${usd(Math.abs(change))} \${change > 0 ? 'more' : 'less'} than June 30\`}</span>
              </div>
            </div>
          </LayoutPanel>
        ) : undefined}
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              <div key={step} {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.page)}>
                  {!hasRail && railSteps}
                  <div>
                    <h1 {...stylex.props(s.title)}>{heads[step].title}</h1>
                    <p {...stylex.props(s.lead)}>{heads[step].lead}</p>
                  </div>

                  {step === 0 && <Changes people={people} settled={settled} onSettle={settle} onUndo={undo} />}
                  {step === 1 && <Register people={people} bonus={bonus} onBonus={(id, n) => setBonus({...bonus, [id]: n || 0})} />}
                  {step === 2 && (
                    <>
                      <MoneyMap sum={sum} isSmall={isSmall} />
                      <div {...stylex.props(s.table)}>
                        {targetsOf(sum).map(t => (
                          <div key={t.id} {...stylex.props(s.due)}>
                            <span {...stylex.props(s.strong)}>{t.name}</span>
                            <span {...stylex.props(s.quiet, s.wide)}>{t.note}</span>
                            <span {...stylex.props(s.quiet, s.wide)}>{t.due}</span>
                            <span {...stylex.props(s.end)}>{usd(t.fromGross + t.fromCompany, 2)}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  {step === 3 && (
                    <div {...stylex.props(s.final)}>
                      <div>
                        <div {...stylex.props(s.debit)}>{usd(cash)}</div>
                        <p {...stylex.props(s.lead)}>from Operating account 4417, which has $412,960.</p>
                        <div style={{marginBlockStart: 20}}>
                          {[
                            {ok: !isBlocked, yes: \`All \${people.length} people have pay\`, no: 'Mei still has no hours'},
                            {ok: open.length === 0, yes: 'Every change is checked', no: \`\${open.length} \${open.length === 1 ? 'change' : 'changes'} still to check\`},
                            {ok: true, yes: bonusSum > 0 ? \`\${usd(bonusSum)} in one-time bonuses\` : 'Your account covers the debit', no: ''},
                          ].map(c => (
                            <div key={c.yes} {...stylex.props(s.check)}>
                              <span {...stylex.props(s.checkDot, !c.ok && s.checkOff)}>{c.ok && <Icon icon={CheckIcon} size="sm" color="inherit" />}</span>
                              <span {...stylex.props(!c.ok && s.bad)}>{c.ok ? c.yes : c.no}</span>
                              {!c.ok && <Button label="Fix" size="sm" variant="secondary" onClick={() => setStep(0)} />}
                            </div>
                          ))}
                        </div>
                      </div>
                      <ol {...stylex.props(s.track)}>
                        {[
                          {when: 'Today by 5 PM', what: isSubmitted ? 'You submitted at 10:12 AM' : 'You submit', isDone: isSubmitted},
                          {when: 'Tuesday, July 14', what: \`\${usd(cash)} leaves your account\`, isDone: false},
                          {when: 'Wednesday, July 15', what: \`\${usd(sum.net)} lands with your team\`, isDone: false},
                          {when: 'Friday, July 17', what: \`\${usd(sum.federal + sum.fica + sum.companyTax + sum.state)} in taxes is filed and paid\`, isDone: false},
                        ].map((st, i, all) => (
                          <li key={st.when} {...stylex.props(s.stop)}>
                            <span {...stylex.props(s.stopDot, st.isDone && s.stopDone)} />
                            {i < all.length - 1 && <span {...stylex.props(s.stopLine)} />}
                            <span {...stylex.props(s.stack)}><span {...stylex.props(s.quiet)}>{st.when}</span><span {...stylex.props(s.flagWhat, s.num)}>{st.what}</span></span>
                          </li>
                        ))}
                      </ol>
                      <div {...stylex.props(s.table, s.compare)}>
                        <div {...stylex.props(s.versus, s.versusHead)}><span /><span {...stylex.props(s.end)}>June 30</span><span {...stylex.props(s.end)}>July 15</span><span {...stylex.props(s.end)}>Change</span></div>
                        {[
                          {name: 'Gross pay', was: LAST.gross, now: sum.gross},
                          {name: 'Payroll tax and match', was: LAST.companyTax + LAST.match, now: sum.companyTax + sum.match},
                          {name: 'Total cost', was: cashOf(LAST), now: cash},
                        ].map((v, i) => (
                          <div key={v.name} {...stylex.props(s.versus, i === 2 && s.strong)}>
                            <span>{v.name}</span>
                            <span {...stylex.props(s.end)}>{usd(v.was)}</span>
                            <span {...stylex.props(s.end)}>{usd(v.now)}</span>
                            <span {...stylex.props(s.end)}>{v.now > v.was ? '+' : ''}{usd(v.now - v.was)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div {...stylex.props(s.bar)}>
                <span {...stylex.props(s.barTotal)}><span {...stylex.props(s.quiet)}>Total cost</span>{usd(cash)}</span>
                <span {...stylex.props(s.gap)} />
                {step > 0 && <Button label="Back" variant="ghost" size="lg" onClick={() => setStep(step - 1)} />}
                {step < 3 && <Button label="Continue" variant="primary" size="lg" endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => setStep(step + 1)} />}
                {step === 3 && !isSubmitted && <Button label="Submit payroll" variant="primary" size="lg" isDisabled={open.length > 0} onClick={() => setIsAsking(true)} />}
                {step === 3 && isSubmitted && <Button label="Cancel payroll" variant="secondary" size="lg" onClick={() => setIsSubmitted(false)} />}
              </div>
            </div>
            <AlertDialog
              isOpen={isAsking}
              onOpenChange={setIsAsking}
              title="Submit payroll?"
              description={\`\${usd(cash, 2)} leaves your account on Tuesday and \${people.length} people get paid on Wednesday. You can cancel until 5 PM today.\`}
              cancelLabel="Not yet"
              actionLabel="Submit"
              actionVariant="primary"
              onAction={() => { setIsSubmitted(true); setIsAsking(false); }}
            />
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};