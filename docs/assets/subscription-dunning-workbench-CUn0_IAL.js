var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Dunning Workbench — a billing team wins back subscriptions whose card was
 * declined, by choosing when to try again and what to say.
 *
 * Frame: LayoutHeader (mark, product) | LayoutContent: what is likely to come
 * back, the recovery funnel, three retry rules, and the schedule board |
 * LayoutPanel end 384: one account with its calendar and message.
 *
 * The board puts every account on the same five weeks, so weekends, paydays,
 * and today line up down the page. Rules move the planned retries and change
 * the odds; the money each rule is worth is the forecast with it on less the
 * forecast with it off. Any day on an account's calendar can be tapped to add
 * or drop a retry by hand.
 *
 * Responsive contract:
 * - >=1200px: account docked right.
 * - <1200px: account opens in a Drawer.
 * - <=760px: funnel becomes rows, each schedule moves under its account name.
 *   Nothing pans sideways.
 *
 * Container policy: bordered panels for the forecast, rules, and board; rows
 * inside.
 *
 * Fixture policy: twelve accounts in whole dollars, June 22 to July 26, 2026,
 * with today fixed at July 6. No clocks or randomness.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {useToast} from '@astryxdesign/core/Toast';

// ============= FIXTURES =============

/** Day 0 is Monday, June 22, 2026. */
const DAYS = 35;
const TODAY = 14;
const PAYDAYS = [9, 23];
const GRACE = 21;

type Reason = 'funds' | 'bank' | 'expired' | 'closed';
type Pace = 'slow' | 'normal' | 'fast';
type Tone = 'plain' | 'warm';
type Status = 'open' | 'paid' | 'lost';
/** 0 declined, 1 opened an email, 2 did something about it, 3 paid. */
type Stage = 0 | 1 | 2 | 3;

interface Account {
  id: string;
  company: string;
  contact: string;
  dollars: number;
  since: string;
  reason: Reason;
  declined: number;
  tried: number[];
  mails: number[];
  stage: Stage;
  status: Status;
  /** Day it was paid or written off. */
  ended?: number;
  pace: Pace;
  tone: Tone;
  /** Days picked by hand, instead of the rules. */
  picked?: number[];
  note?: string;
}

const ACCOUNTS: Account[] = [
  {id: 'northgate', company: 'Northgate Dental', contact: 'Paula', dollars: 2150, since: '2023', reason: 'expired', declined: 11, tried: [], mails: [11], stage: 0, status: 'open', pace: 'normal', tone: 'plain'},
  {id: 'bluebird', company: 'Bluebird Supply', contact: 'Marcus', dollars: 1240, since: '2024', reason: 'funds', declined: 10, tried: [13], mails: [10], stage: 1, status: 'open', pace: 'normal', tone: 'plain'},
  {id: 'hollis', company: 'Hollis and Reed', contact: 'Jen', dollars: 980, since: '2022', reason: 'bank', declined: 8, tried: [11], mails: [8, 11], stage: 1, status: 'open', pace: 'normal', tone: 'warm'},
  {id: 'kestrel', company: 'Kestrel Audio', contact: 'Ravi', dollars: 780, since: '2025', reason: 'funds', declined: 9, tried: [10, 13], mails: [9, 12], stage: 2, status: 'open', pace: 'fast', tone: 'warm', note: 'Ravi says the account is funded on the 15th.'},
  {id: 'loomis', company: 'Loomis Farms', contact: 'Greta', dollars: 640, since: '2021', reason: 'bank', declined: 14, tried: [], mails: [], stage: 0, status: 'open', pace: 'normal', tone: 'plain'},
  {id: 'fernway', company: 'Fernway Studio', contact: 'Theo', dollars: 420, since: '2025', reason: 'funds', declined: 13, tried: [], mails: [13], stage: 0, status: 'open', pace: 'normal', tone: 'plain'},
  {id: 'cobalt', company: 'Cobalt Cycles', contact: 'Ines', dollars: 360, since: '2024', reason: 'closed', declined: 7, tried: [10], mails: [7, 10], stage: 1, status: 'open', pace: 'normal', tone: 'plain'},
  {id: 'marigold', company: 'Marigold Press', contact: 'Owen', dollars: 310, since: '2023', reason: 'expired', declined: 6, tried: [9], mails: [6, 9, 13], stage: 2, status: 'open', pace: 'normal', tone: 'warm', note: 'Owen has a new card coming on Thursday.'},
  {id: 'tallow', company: 'Tallow Candle', contact: 'Bea', dollars: 149, since: '2026', reason: 'funds', declined: 12, tried: [13], mails: [12], stage: 0, status: 'open', pace: 'fast', tone: 'plain'},
  {id: 'stonefield', company: 'Stonefield Hotels', contact: 'Carla', dollars: 1890, since: '2022', reason: 'funds', declined: 3, tried: [6], mails: [3, 6], stage: 3, status: 'paid', ended: 9, pace: 'normal', tone: 'plain'},
  {id: 'juniper', company: 'Juniper Labs', contact: 'Sol', dollars: 540, since: '2024', reason: 'bank', declined: 2, tried: [5, 9], mails: [2, 5], stage: 3, status: 'paid', ended: 11, pace: 'normal', tone: 'warm'},
  {id: 'osprey', company: 'Osprey Rentals', contact: 'Dana', dollars: 59, since: '2025', reason: 'closed', declined: 0, tried: [3, 7], mails: [0, 3, 7], stage: 0, status: 'lost', ended: 12, pace: 'normal', tone: 'plain'},
];

const REASONS: Record<Reason, {name: string; text: string; odds: number; isHard: boolean}> = {
  funds: {name: 'Not enough money', text: 'The card works but there was not enough money in the account.', odds: 0.26, isHard: false},
  bank: {name: 'Bank said no', text: 'The bank turned it down without saying why. Another try often works.', odds: 0.32, isHard: false},
  expired: {name: 'Card expired', text: 'The card is past its date. Only a new card will fix this.', odds: 0.05, isHard: true},
  closed: {name: 'Card closed', text: 'The bank closed this card. Only a new card will fix this.', odds: 0.02, isHard: true},
};

const PACES: Record<Pace, {name: string; days: number[]}> = {
  slow: {name: 'Slow', days: [5, 12, 20]},
  normal: {name: 'Normal', days: [3, 7, 14]},
  fast: {name: 'Fast', days: [1, 4, 9, 16]},
};

const TONES: Record<Tone, {name: string; opens: number; hard: number; soft: number; text: (account: Account) => string}> = {
  plain: {name: 'Short', opens: 41, hard: 0.17, soft: 0.05, text: account => \`Your \${usd(account.dollars)} payment did not go through. \${REASONS[account.reason].isHard ? 'Add a new card' : 'Check your card'} to keep \${account.company} shipping.\`},
  warm: {name: 'Personal', opens: 56, hard: 0.24, soft: 0.08, text: account => \`Hi \${account.contact}, the \${usd(account.dollars)} for \${account.company} bounced. \${REASONS[account.reason].isHard ? 'It looks like the card needs replacing.' : 'We will try again soon, or you can pay now.'} Reply here if you want a hand.\`},
};

type RuleId = 'payday' | 'weekend' | 'hard';
type Rules = Record<RuleId, boolean>;
const RULES: {id: RuleId; name: string}[] = [
  {id: 'payday', name: 'Wait for payday'},
  {id: 'weekend', name: 'Skip weekends'},
  {id: 'hard', name: 'Stop retrying dead cards'},
];

const STAGES = [
  {name: 'Declined', stuck: 'have not opened an email'},
  {name: 'Opened an email', stuck: 'have not replied'},
  {name: 'Replied', stuck: 'have not paid'},
  {name: 'Paid', stuck: ''},
];

// ============= MODEL =============

const usd = (n: number) => \`$\${String(Math.round(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',')}\`;
const dayName = (day: number) => (day < 9 ? \`June \${22 + day}\` : \`July \${day - 8}\`);
const isWeekend = (day: number) => day % 7 >= 5;
const endOf = (account: Account) => Math.min(DAYS - 1, account.declined + GRACE);

/** The retries still to come, after the rules have moved them. */
function planOf(account: Account, rules: Rules): number[] {
  if (account.status !== 'open') return [];
  if (account.picked != null) return account.picked;
  if (rules.hard && REASONS[account.reason].isHard) return [];
  const last = endOf(account);
  const days = PACES[account.pace].days
    .map(offset => account.declined + offset)
    .filter(day => day > TODAY)
    .map(day => {
      const payday = PAYDAYS.find(pay => pay > TODAY && Math.abs(pay - day) <= 5);
      if (rules.payday && account.reason === 'funds' && payday != null) return payday;
      if (rules.weekend && isWeekend(day)) return day + (day % 7 === 5 ? 2 : 1);
      return day;
    });
  return [...new Set(days)].filter(day => day <= last).sort((a, b) => a - b);
}

/** Chance that one try works, by reason, day, and how many came before. */
function oddsOf(account: Account, day: number, order: number): number {
  const reason = REASONS[account.reason];
  const payday = account.reason === 'funds' && PAYDAYS.some(pay => day - pay >= 0 && day - pay <= 1) ? 1.9 : 1;
  const weekend = isWeekend(day) ? 0.6 : 1;
  return Math.min(0.8, reason.odds * payday * weekend * 0.88 ** (order + account.tried.length));
}

/** Chance the account pays at all, from every planned try and the emails. */
function chanceOf(account: Account, rules: Rules): number {
  if (account.status !== 'open') return account.status === 'paid' ? 1 : 0;
  const isHard = REASONS[account.reason].isHard;
  const tone = TONES[account.tone];
  const perMail = (isHard ? tone.hard : tone.soft) * (isHard && rules.hard ? 1.35 : 1);
  const miss = planOf(account, rules).reduce((left, day, order) => left * (1 - oddsOf(account, day, order)), 1);
  const quiet = (1 - perMail) ** Math.min(4, account.mails.length + 1);
  const cold = account.stage === 2 ? 0.5 : account.stage === 1 ? 0.92 : 1;
  return Math.min(0.96, 1 - miss * quiet * cold);
}

const forecastOf = (accounts: Account[], rules: Rules) => accounts.reduce((sum, account) => sum + account.dollars * chanceOf(account, rules), 0);
const sumOf = (accounts: Account[]) => accounts.reduce((sum, account) => sum + account.dollars, 0);

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#8A2C6B, #F2A5D8)',
  '--color-text-accent': 'light-dark(#862A68, #F4B0DD)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0A2B)',
  '--color-accent-muted': 'light-dark(rgba(138, 44, 107, 0.08), rgba(242, 165, 216, 0.12))',
  '--color-background-body': 'light-dark(#F8F7F8, #131214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1A1D)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1A1D)',
  '--color-text-secondary': 'light-dark(#625C63, #AFA7B0)',
  '--dw-track': 'light-dark(#EDEAED, #2D2A2F)',
  '--dw-weekend': 'light-dark(#F2EFF2, #29262B)',
  '--dw-payday': 'light-dark(#E3F1E8, #1E3228)',
  '--dw-soft': 'light-dark(#E4C3D9, #5E3552)',
  '--dw-line': 'light-dark(#C9C2CA, #57505A)',
  '--dw-good': 'light-dark(#23744B, #7FD0A4)',
  '--dw-bad': 'light-dark(#BC2B3B, #FF8F98)',
  '--dw-lost': 'light-dark(#8A838B, #8F8791)',
} as CSSProperties;

const STACK = '@media (max-width: 760px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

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
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  good: {color: 'var(--dw-good)'},
  end: {textAlign: 'end'},
  plain: {borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': FOCUS}},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {margin: 0, fontSize: 16, lineHeight: '20px', fontWeight: 650, marginInlineEnd: 'auto', whiteSpace: 'nowrap'},

  page: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', maxWidth: 1180, marginInline: 'auto', padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'}},
  panel: {minWidth: 0, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-card)', overflow: 'hidden'},
  pad: {padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  lead: {margin: 0, fontSize: {default: 26, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '28px'}, fontWeight: 650, letterSpacing: '-0.02em', textWrap: 'balance', fontVariantNumeric: 'tabular-nums'},

  // ---- funnel ----
  funnel: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr)'}, columnGap: 3, rowGap: 3, marginBlockStart: 'var(--spacing-5)'},
  stage: {display: {default: 'block', [STACK]: 'grid'}, gridTemplateColumns: 'minmax(0, 1fr) 40%', alignItems: 'center', columnGap: 'var(--spacing-3)', minWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, outlineOffset: -2},
  stageOn: {boxShadow: 'inset 0 -2px 0 var(--color-accent)', borderEndStartRadius: 0, borderEndEndRadius: 0},
  band: {display: {default: 'block', [STACK]: 'none'}, width: '100%', height: 76},
  barWrap: {display: {default: 'none', [STACK]: 'block'}, height: 16, borderRadius: 4, backgroundColor: 'var(--dw-track)', overflow: 'hidden', order: 2},
  barFill: {display: 'block', height: '100%', borderRadius: 4},
  stageText: {display: 'block', paddingBlock: 8, minWidth: 0},

  // ---- rules ----
  rules: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr)'}},
  rule: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 2,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderInlineStartWidth: {default: 1, ':first-child': 0, [STACK]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    borderBlockStartWidth: {default: 0, [STACK]: {default: 1, ':first-child': 0}},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },

  // ---- board ----
  boardHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', paddingBlock: 'var(--spacing-3)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  boardTitle: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 'var(--spacing-4)', rowGap: 4, paddingBlock: 'var(--spacing-3)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 14, height: 14, borderRadius: 3},
  grid: {
    display: 'grid',
    gridTemplateColumns: {default: '196px minmax(0, 1fr) 84px', [STACK]: 'minmax(0, 1fr) auto'},
    columnGap: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  axis: {alignItems: 'end', height: 38, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  axisCell: {display: {default: 'block', [STACK]: 'none'}, paddingBlockEnd: 8},
  axisDays: {position: 'relative', height: '100%', gridColumn: {default: 'auto', [STACK]: '1 / -1'}},
  tick: {position: 'absolute', insetBlockEnd: 8, fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  tickToday: {transform: 'translateX(-50%)', paddingInline: 6, borderRadius: 4, backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-card)', fontWeight: 600, zIndex: 1},
  row: {
    position: 'relative',
    width: '100%',
    alignItems: 'center',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    outlineOffset: -2,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  who: {paddingBlock: {default: 8, [STACK]: 10}},
  lane: {position: 'relative', height: {default: 56, [STACK]: 34}, gridColumn: {default: 'auto', [STACK]: '1 / -1'}, gridRow: {default: 'auto', [STACK]: 2}},
  shade: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--dw-weekend)'},
  shadePay: {backgroundColor: 'var(--dw-payday)'},
  now: {position: 'absolute', insetBlock: 0, width: 1.5, marginInlineStart: -0.75, backgroundColor: 'var(--color-text-primary)'},
  past: {position: 'absolute', insetBlockStart: 'calc(50% - 1px)', height: 2, backgroundColor: 'var(--dw-line)'},
  ahead: {position: 'absolute', insetBlockStart: 'calc(50% - 1px)', height: 2, backgroundImage: 'repeating-linear-gradient(90deg, var(--dw-line) 0 3px, transparent 3px 7px)'},
  stop: {position: 'absolute', insetBlockStart: 'calc(50% - 7px)', width: 2, height: 14, marginInlineStart: -1, backgroundColor: 'var(--dw-line)'},
  mark: {position: 'absolute', insetBlockStart: '50%', display: 'flex', transform: 'translate(-50%, -50%)', transitionProperty: 'inset-inline-start', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}},
  mail: {insetBlockStart: 'calc(50% + 14px)'},

  // ---- account ----
  account: {display: 'flex', flexDirection: 'column'},
  part: {paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-5)', borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  partFlush: {paddingInline: 0},
  accountTop: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 72px', alignItems: 'center', columnGap: 'var(--spacing-3)'},
  accountName: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 650, letterSpacing: '-0.01em'},
  partTitle: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  text: {margin: 0, marginBlockStart: 6, textWrap: 'pretty'},
  quote: {margin: 0, marginBlockStart: 'var(--spacing-3)', paddingBlock: 10, paddingInline: 12, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--dw-payday)', textWrap: 'pretty'},
  partHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', minHeight: 28, marginBlockEnd: 'var(--spacing-3)'},
  weekdays: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, marginBlockStart: 'var(--spacing-3)', textAlign: 'center', fontSize: 12, color: 'var(--color-text-secondary)'},
  days: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, marginBlockStart: 4},
  day: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 38,
    borderRadius: 'var(--radius-inner)',
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: {default: 'var(--dw-track)', ':hover': 'var(--dw-soft)'},
    outlineOffset: 2,
  },
  dayWeekend: {backgroundColor: {default: 'var(--dw-weekend)', ':hover': 'var(--dw-soft)'}, color: 'var(--color-text-secondary)'},
  dayPay: {backgroundColor: {default: 'var(--dw-payday)', ':hover': 'var(--dw-soft)'}},
  dayOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)', fontWeight: 650},
  dayOff: {backgroundColor: {default: 'transparent', ':hover': 'transparent'}, color: 'var(--color-text-disabled)', cursor: 'not-allowed'},
  dayToday: {boxShadow: 'inset 0 0 0 1.5px var(--color-text-primary)', color: 'var(--color-text-primary)'},
  note: {marginBlockStart: 10},
  letter: {margin: 0, marginBlockStart: 'var(--spacing-3)', padding: 12, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--dw-track)', textWrap: 'pretty'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-3)'},
});

// ============= SMALL PARTS =============

/** A coin on its way back. */
function DunningMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M20.500 10.500A7.500 7.500 0 1 0 21.500 14" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200" strokeLinecap="round" />
      <path d="M21.200 6.500v4.300h-4.300" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="14" r="2.600" fill="var(--color-on-accent)" />
    </svg>
  );
}

type Glyph = 'declined' | 'tried' | 'planned' | 'mail' | 'paid' | 'lost';

function MarkGlyph({kind, odds = 0.3}: {kind: Glyph; odds?: number}) {
  if (kind === 'mail')
    return (
      <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
        <path d="M4 .800 7.200 4 4 7.200.800 4z" fill="var(--color-text-secondary)" />
      </svg>
    );
  if (kind === 'planned') {
    // The filled part grows with the chance that this try works.
    const radius = 2 + odds * 6.5;
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.800" fill="var(--color-background-card)" stroke="var(--color-accent)" strokeWidth="1.800" />
        <circle cx="8" cy="8" r={Math.min(5, radius)} fill="var(--color-accent)" />
      </svg>
    );
  }
  const color = kind === 'paid' ? 'var(--dw-good)' : kind === 'lost' ? 'var(--dw-lost)' : 'var(--dw-bad)';
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      {kind === 'tried' ? (
        <>
          <circle cx="8" cy="8" r="5.200" fill="var(--color-background-card)" stroke={color} strokeWidth="1.800" />
          <path d="m4.600 11.400 6.800-6.800" stroke={color} strokeWidth="1.800" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="7.500" fill={color} />
          <path d={kind === 'paid' ? 'm4.700 8.200 2.200 2.200 4.400-4.700' : 'm5.300 5.300 5.400 5.400M10.700 5.300l-5.400 5.400'} fill="none" stroke="var(--color-background-card)" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

const at = (day: number) => \`\${((day + 0.5) / DAYS) * 100}%\`;

/** One account on the shared five weeks. */
function Lane({account, rules}: {account: Account; rules: Rules}) {
  const plan = planOf(account, rules);
  const end = account.ended ?? endOf(account);
  const until = Math.min(end, TODAY);
  return (
    <span aria-hidden="true" {...stylex.props(s.lane)}>
      {Array.from({length: 5}, (_, week) => (
        <span key={week} {...stylex.props(s.shade)} style={{insetInlineStart: \`\${((week * 7 + 5) / DAYS) * 100}%\`, width: \`\${(2 / DAYS) * 100}%\`}} />
      ))}
      {PAYDAYS.map(day => (
        <span key={day} {...stylex.props(s.shade, s.shadePay)} style={{insetInlineStart: \`\${(day / DAYS) * 100}%\`, width: \`\${(1 / DAYS) * 100}%\`}} />
      ))}
      <span {...stylex.props(s.now)} style={{insetInlineStart: at(TODAY)}} />
      <span {...stylex.props(s.past)} style={{insetInlineStart: at(account.declined), width: \`\${((until - account.declined) / DAYS) * 100}%\`}} />
      {account.status === 'open' && <span {...stylex.props(s.ahead)} style={{insetInlineStart: at(TODAY), width: \`\${((end - TODAY) / DAYS) * 100}%\`}} />}
      {account.status === 'open' && <span {...stylex.props(s.stop)} style={{insetInlineStart: at(end)}} />}
      <span {...stylex.props(s.mark)} style={{insetInlineStart: at(account.declined)}}>
        <MarkGlyph kind="declined" />
      </span>
      {account.tried.map(day => (
        <span key={day} {...stylex.props(s.mark)} style={{insetInlineStart: at(day)}}>
          <MarkGlyph kind="tried" />
        </span>
      ))}
      {plan.map((day, order) => (
        <span key={order} {...stylex.props(s.mark)} style={{insetInlineStart: at(day)}}>
          <MarkGlyph kind="planned" odds={oddsOf(account, day, order)} />
        </span>
      ))}
      {account.ended != null && (
        <span {...stylex.props(s.mark)} style={{insetInlineStart: at(account.ended)}}>
          <MarkGlyph kind={account.status === 'paid' ? 'paid' : 'lost'} />
        </span>
      )}
      {account.mails.map(day => (
        <span key={\`mail-\${day}\`} {...stylex.props(s.mark, s.mail)} style={{insetInlineStart: at(day)}}>
          <MarkGlyph kind="mail" />
        </span>
      ))}
    </span>
  );
}

/** Half ring that fills to the chance of being paid. */
function ChanceDial({chance}: {chance: number}) {
  const length = Math.PI * 28;
  return (
    <svg width="72" height="44" viewBox="0 0 72 44" role="img" aria-label={\`\${Math.round(chance * 100)}% likely to pay\`}>
      <path d="M8 38a28 28 0 0 1 56 0" fill="none" stroke="var(--dw-track)" strokeWidth="8" strokeLinecap="round" />
      <path d="M8 38a28 28 0 0 1 56 0" fill="none" stroke="var(--color-accent)" strokeWidth="8" strokeLinecap="round" strokeDasharray={\`\${chance * length} \${length * 2}\`} />
      <text x="36" y="38" textAnchor="middle" fill="var(--color-text-primary)" fontSize="15" fontWeight="650" fontFamily="var(--font-family-body)">
        {Math.round(chance * 100)}%
      </text>
    </svg>
  );
}

// ============= FUNNEL =============

type Filter = 'open' | 'paid' | 'lost' | 0 | 1 | 2;

function Funnel({accounts, filter, onFilter}: {accounts: Account[]; filter: Filter; onFilter: (filter: Filter) => void}) {
  const totals = STAGES.map((_, stage) => sumOf(accounts.filter(account => account.stage >= stage)));
  const most = totals[0];
  const color = (stage: number) => (stage === 3 ? 'var(--dw-good)' : 'var(--color-accent)');
  return (
    <div role="group" aria-label="Recovery funnel" {...stylex.props(s.funnel)}>
      {STAGES.map((stage, index) => {
        const own = (totals[index] / most) * 34;
        const next = ((totals[index + 1] ?? totals[index]) / most) * 34;
        const stuck = accounts.filter(account => account.stage === index && account.status === 'open');
        const key: Filter = index === 3 ? 'paid' : (index as 0 | 1 | 2);
        return (
          <button key={stage.name} type="button" aria-pressed={filter === key} onClick={() => onFilter(filter === key ? 'open' : key)} {...stylex.props(s.plain, s.stage, filter === key && s.stageOn)}>
            <svg viewBox="0 0 100 76" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.band)}>
              <path d={\`M0 \${38 - own}H52C76 \${38 - own} 76 \${38 - next} 100 \${38 - next}V\${38 + next}C76 \${38 + next} 76 \${38 + own} 52 \${38 + own}H0z\`} fill={color(index)} opacity={index === 3 ? 1 : 1 - index * 0.24} />
            </svg>
            <span aria-hidden="true" {...stylex.props(s.barWrap)}>
              <span {...stylex.props(s.barFill)} style={{width: \`\${(totals[index] / most) * 100}%\`, backgroundColor: color(index), opacity: index === 3 ? 1 : 1 - index * 0.24}} />
            </span>
            <span {...stylex.props(s.stageText)}>
              <span {...stylex.props(s.strong, s.num)}>
                {usd(totals[index])} {stage.name.toLowerCase()}
              </span>
              <br />
              <span {...stylex.props(s.quiet, s.small)}>
                {index === 3 ? \`\${accounts.filter(account => account.stage === 3).length} accounts are back\` : stuck.length === 0 ? 'Nobody is waiting here' : \`\${stuck.length} \${stage.stuck}\`}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============= ACCOUNT =============

interface AccountProps {
  account: Account;
  rules: Rules;
  isInDrawer?: boolean;
  onChange: (change: Partial<Account>) => void;
  onSend: () => void;
  onClose: (status: 'paid' | 'lost') => void;
  onReopen: () => void;
}

function AccountView({account, rules, isInDrawer = false, onChange, onSend, onClose, onReopen}: AccountProps) {
  const reason = REASONS[account.reason];
  const plan = planOf(account, rules);
  const chance = chanceOf(account, rules);
  const end = endOf(account);
  const isOpen = account.status === 'open';
  const isAsking = isOpen && account.picked == null && rules.hard && reason.isHard;
  const isSentToday = account.mails.includes(TODAY);
  const toggle = (day: number) => onChange({picked: (plan.includes(day) ? plan.filter(item => item !== day) : [...plan, day]).sort((a, b) => a - b)});
  return (
    <div {...stylex.props(s.account)}>
      <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
        <div {...stylex.props(s.accountTop)}>
          <div>
            {!isInDrawer && <h2 {...stylex.props(s.accountName)}>{account.company}</h2>}
            <div {...stylex.props(s.quiet, s.num)}>
              {usd(account.dollars)} a month, since {account.since}
            </div>
          </div>
          {isOpen ? <ChanceDial chance={chance} /> : <span {...stylex.props(s.strong, s.end, account.status === 'paid' ? s.good : s.quiet)}>{account.status === 'paid' ? 'Paid' : 'Lost'}</span>}
        </div>
        <p {...stylex.props(s.text)}>{isOpen ? reason.text : account.status === 'paid' ? \`Paid on \${dayName(account.ended ?? TODAY)} after \${account.tried.length + 1} tries.\` : \`Written off on \${dayName(account.ended ?? TODAY)}.\`}</p>
        {account.note != null && isOpen && <p {...stylex.props(s.quote)}>{account.note}</p>}
      </section>

      {isOpen && (
        <>
          <section aria-label="Retries" {...stylex.props(s.part, isInDrawer && s.partFlush)}>
            <div {...stylex.props(s.partHead)}>
              <h3 {...stylex.props(s.partTitle)}>{plan.length === 0 ? 'No tries planned' : plan.length === 1 ? 'One more try' : \`\${plan.length} more tries\`}</h3>
              {account.picked != null && <Button size="sm" variant="ghost" label="Use the rules" onClick={() => onChange({picked: undefined})} />}
            </div>
            <SegmentedControl label="How often to try" layout="fill" value={account.picked == null ? account.pace : 'own'} onChange={value => { if (value !== 'own') onChange({pace: value as Pace, picked: undefined}); }}>
              {(Object.keys(PACES) as Pace[]).map(pace => (
                <SegmentedControlItem key={pace} value={pace} label={PACES[pace].name} />
              ))}
              {account.picked != null && <SegmentedControlItem value="own" label="By hand" />}
            </SegmentedControl>
            <div aria-hidden="true" {...stylex.props(s.weekdays)}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(name => (
                <span key={name}>{name}</span>
              ))}
            </div>
            <div role="group" aria-label="Days to try the card" {...stylex.props(s.days)}>
              {Array.from({length: 21}, (_, index) => index + TODAY).map(day => {
                const isOff = day <= TODAY || day > end;
                const isOn = plan.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={isOn}
                    aria-label={\`\${dayName(day)}\${day === TODAY ? ', today' : ''}\${isOn ? \`, \${Math.round(oddsOf(account, day, plan.indexOf(day)) * 100)}% likely to work\` : ''}\`}
                    disabled={isOff}
                    onClick={() => toggle(day)}
                    {...stylex.props(s.plain, s.day, isWeekend(day) && s.dayWeekend, PAYDAYS.includes(day) && s.dayPay, isOff && s.dayOff, day === TODAY && s.dayToday, isOn && s.dayOn)}>
                    {day - 8}
                  </button>
                );
              })}
            </div>
            <div {...stylex.props(s.note, s.quiet, s.small)}>
              {isAsking ? 'We ask for a new card instead. Tap a day to try this one anyway.' : \`Tap a day to add or drop a try. Access ends \${dayName(end)}.\`}
            </div>
          </section>

          <section aria-label="Message" {...stylex.props(s.part, isInDrawer && s.partFlush)}>
            <div {...stylex.props(s.partHead)}>
              <h3 {...stylex.props(s.partTitle)}>Next email</h3>
              <span {...stylex.props(s.quiet, s.small)}>{TONES[account.tone].opens}% open it</span>
            </div>
            <SegmentedControl label="Email style" layout="fill" value={account.tone} onChange={value => onChange({tone: value as Tone})}>
              {(Object.keys(TONES) as Tone[]).map(tone => (
                <SegmentedControlItem key={tone} value={tone} label={TONES[tone].name} />
              ))}
            </SegmentedControl>
            <p {...stylex.props(s.letter)}>{TONES[account.tone].text(account)}</p>
            <div {...stylex.props(s.actions)}>
              <Button variant="primary" label={isSentToday ? 'Sent today' : 'Send now'} isDisabled={isSentToday} onClick={onSend} />
              <Button label="Mark as paid" onClick={() => onClose('paid')} />
              <Button variant="ghost" label="Write off" onClick={() => onClose('lost')} />
            </div>
          </section>
        </>
      )}
      {!isOpen && (
        <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
          <Button label="Reopen" onClick={onReopen} />
        </section>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function SubscriptionDunningWorkbench() {
  const showToast = useToast();
  const isDocked = useMediaQuery('(min-width: 1200px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [accounts, setAccounts] = useState(ACCOUNTS);
  const [rules, setRules] = useState<Rules>({payday: true, weekend: true, hard: true});
  const [selectedId, setSelectedId] = useState('bluebird');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>('open');

  const selected = accounts.find(account => account.id === selectedId) ?? accounts[0];
  const forecast = forecastOf(accounts, rules);
  const total = sumOf(accounts);
  const paid = sumOf(accounts.filter(account => account.status === 'paid'));
  const worth = useMemo(() => Object.fromEntries(RULES.map(({id}) => [id, forecastOf(accounts, {...rules, [id]: true}) - forecastOf(accounts, {...rules, [id]: false})])) as Record<RuleId, number>, [accounts, rules]);
  const count = (status: Status) => accounts.filter(account => account.status === status).length;
  const rows = accounts
    .filter(account => (typeof filter === 'number' ? account.status === 'open' && account.stage === filter : account.status === filter))
    .sort((a, b) => b.dollars - a.dollars);

  const patch = (id: string, change: Partial<Account>) => setAccounts(current => current.map(account => (account.id === id ? {...account, ...change} : account)));
  const act = (change: Partial<Account>, body: string) => {
    const before = accounts;
    patch(selected.id, change);
    const dismiss = showToast({body, uniqueID: 'dunning', endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { setAccounts(before); dismiss(); }} />});
  };

  const view = (isInDrawer: boolean) => (
    <AccountView
      account={selected}
      rules={rules}
      isInDrawer={isInDrawer}
      onChange={change => patch(selected.id, change)}
      onSend={() => act({mails: [...selected.mails, TODAY]}, \`Email sent to \${selected.contact} at \${selected.company}\`)}
      onClose={status => act({status, ended: TODAY, stage: status === 'paid' ? 3 : selected.stage}, status === 'paid' ? \`\${selected.company} is paid up\` : \`\${selected.company} written off\`)}
      onReopen={() => act({status: 'open', ended: undefined, stage: selected.stage === 3 ? 2 : selected.stage}, \`\${selected.company} is open again\`)}
    />
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <DunningMark />
              <h1 {...stylex.props(s.title)}>Failed payments</h1>
              <span {...stylex.props(s.quiet, s.num)}>Monday, July 6</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <section aria-label="Forecast" {...stylex.props(s.panel, s.pad)}>
                <h2 aria-live="polite" {...stylex.props(s.lead)}>
                  {usd(forecast)} of {usd(total)} should come back
                </h2>
                <div {...stylex.props(s.quiet, s.num)}>{usd(paid)} already has</div>
                <Funnel accounts={accounts} filter={filter} onFilter={setFilter} />
              </section>

              <section aria-label="Retry rules" {...stylex.props(s.panel, s.rules)}>
                {RULES.map(({id, name}) => (
                  <div key={id} {...stylex.props(s.rule)}>
                    <Switch label={name} labelPosition="start" labelSpacing="spread" value={rules[id]} onChange={isOn => setRules(current => ({...current, [id]: isOn}))} />
                    <span {...stylex.props(s.small, s.num, rules[id] && worth[id] > 0.5 ? s.good : s.quiet)}>{Math.abs(worth[id]) < 0.5 ? 'No change today' : rules[id] ? \`Worth \${usd(worth[id])} right now\` : \`Would add \${usd(worth[id])}\`}</span>
                  </div>
                ))}
              </section>

              <section aria-label="Schedule" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.boardHead)}>
                  <h2 {...stylex.props(s.boardTitle)}>{typeof filter === 'number' ? \`\${rows.length} \${STAGES[filter].stuck}\` : 'Schedule'}</h2>
                  <SegmentedControl label="Accounts" size="sm" layout={isPhone ? 'fill' : 'hug'} value={typeof filter === 'number' ? 'open' : filter} onChange={value => setFilter(value as Filter)}>
                    <SegmentedControlItem value="open" label={\`Open \${count('open')}\`} onClick={() => setFilter('open')} />
                    <SegmentedControlItem value="paid" label={\`Paid \${count('paid')}\`} />
                    <SegmentedControlItem value="lost" label={\`Lost \${count('lost')}\`} />
                  </SegmentedControl>
                </div>
                <div aria-hidden="true" {...stylex.props(s.grid, s.axis)}>
                  <span {...stylex.props(s.axisCell, s.small, s.quiet)}>Account</span>
                  <span {...stylex.props(s.axisDays)}>
                    {[0, 7, 21, 28].map(day => (
                      <span key={day} {...stylex.props(s.tick)} style={{insetInlineStart: \`\${(day / DAYS) * 100}%\`}}>
                        {dayName(day).replace('June', 'Jun').replace('July', 'Jul')}
                      </span>
                    ))}
                    <span {...stylex.props(s.tick, s.tickToday)} style={{insetInlineStart: at(TODAY)}}>
                      Today
                    </span>
                  </span>
                  <span {...stylex.props(s.axisCell, s.small, s.quiet, s.end)}>Amount</span>
                </div>
                {rows.length === 0 && <EmptyState isCompact title="Nobody here" description="Pick another group to see its accounts." />}
                {rows.map(account => {
                  const chance = chanceOf(account, rules);
                  const plan = planOf(account, rules);
                  return (
                    <button
                      key={account.id}
                      type="button"
                      aria-pressed={account.id === selected.id}
                      aria-label={\`\${account.company}, \${usd(account.dollars)}, \${REASONS[account.reason].name}. \${account.status !== 'open' ? account.status : plan.length === 0 ? 'No tries planned' : \`Next try \${dayName(plan[0])}\`}\`}
                      onClick={() => {
                        setSelectedId(account.id);
                        setIsDrawerOpen(true);
                      }}
                      {...stylex.props(s.plain, s.grid, s.row, isDocked && account.id === selected.id && s.rowOn)}>
                      <span {...stylex.props(s.who, s.clip)}>
                        <span {...stylex.props(s.strong)}>{account.company}</span>
                        <br />
                        <span {...stylex.props(s.quiet, s.small)}>{REASONS[account.reason].name}</span>
                      </span>
                      <Lane account={account} rules={rules} />
                      <span {...stylex.props(s.end, s.num)}>
                        <span {...stylex.props(s.strong)}>{usd(account.dollars)}</span>
                        <br />
                        <span {...stylex.props(s.small, account.status === 'paid' ? s.good : s.quiet)}>{account.status === 'open' ? \`\${Math.round(chance * 100)}% likely\` : account.status === 'paid' ? 'Paid' : 'Lost'}</span>
                      </span>
                    </button>
                  );
                })}
                <div {...stylex.props(s.legend, s.small, s.quiet)}>
                  {(
                    [
                      ['declined', 'Declined'],
                      ['tried', 'Tried again'],
                      ['planned', 'Will try, fuller is likelier'],
                      ['mail', 'Email'],
                    ] as [Glyph, string][]
                  ).map(([kind, name]) => (
                    <span key={kind} {...stylex.props(s.legendItem)}>
                      <MarkGlyph kind={kind} />
                      {name}
                    </span>
                  ))}
                  <span {...stylex.props(s.legendItem)}>
                    <span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--dw-payday)'}} />
                    Payday
                  </span>
                  <span {...stylex.props(s.legendItem)}>
                    <span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--dw-weekend)'}} />
                    Weekend
                  </span>
                </div>
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={384} padding={0} hasDivider label="Account">
              {view(false)}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} width={420} experimental={{isFullWidthOnMobile: true}} padding={5} label="Account">
          <DrawerHeader title={selected.company} onOpenChange={setIsDrawerOpen} style={{margin: '-20px -20px 0'}} />
          {view(true)}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};