var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel Approvals: time off, expenses, access, hires and offers in one queue.
 *
 * Frame: LayoutHeader 56 (mark, waiting or decided) | LayoutPanel start 348
 * (the queue, grouped by when an answer is due) | LayoutContent (one question
 * with the evidence for its kind) | LayoutFooter (deny or approve).
 *
 * Each kind gets its own evidence: a team calendar, a drawn receipt, a budget
 * and a workload chart, who already has access, or a pay band. A approves, D
 * denies, J and K move, U takes the last answer back.
 *
 * Responsive contract:
 * - >=900px: queue and question side by side.
 * - <900px: the queue is the first screen; a question opens over it with a
 *   back button, and the two answers stay at the bottom.
 *
 * Fixture policy: fixed people, dates and money on Wednesday, July 8, 2026.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ArrowLeftIcon, CheckIcon, KeyRoundIcon, PalmtreeIcon, ReceiptIcon, TriangleAlertIcon, UndoIcon, UserPlusIcon, WalletIcon, XIcon} from 'lucide-react';

// ============= QUEUE =============

type Kind = 'off' | 'spend' | 'access' | 'hire' | 'offer';
const KIND: Record<Kind, {name: string; icon: IconType; color: string}> = {
  off: {name: 'Time off', icon: PalmtreeIcon, color: '#0F7B8A'},
  spend: {name: 'Expense', icon: ReceiptIcon, color: '#B4570D'},
  access: {name: 'Access', icon: KeyRoundIcon, color: '#3B53C4'},
  hire: {name: 'New role', icon: UserPlusIcon, color: '#8A2F7E'},
  offer: {name: 'Offer', icon: WalletIcon, color: '#4A5A2A'},
};

interface Bill {
  id: string;
  what: string;
  place: string;
  day: string;
  amount: number;
  hasReceipt: boolean;
  rows: [string, number][];
  flag?: string;
}

type Proof =
  | {type: 'off'; from: number; to: number; left: number}
  | {type: 'spend'; bills: Bill[]}
  | {type: 'access'; has: string[]; sees: [string, boolean][]}
  | {type: 'hire'; budget: number; spent: number; cost: number; load: number[]; goal: number}
  | {type: 'offer'; low: number; high: number; pay: number; team: number[]};

interface Ask {
  id: string;
  kind: Kind;
  who: string;
  role: string;
  title: string;
  short: string;
  due: 'Late' | 'Today' | 'This week';
  dueNote: string;
  why: string;
  note: string;
  isWarning: boolean;
  proof: Proof;
}

/** Weekdays from Monday, July 6 to Friday, August 14. */
const DAYS = Array.from({length: 30}, (_, i) => {
  const date = 6 + Math.floor(i / 5) * 7 + (i % 5);
  return date <= 31 ? {label: \`Jul \${date}\`, n: date} : {label: \`Aug \${date - 31}\`, n: date - 31};
});
const TEAM = ['Tess Young', 'Ava Lindqvist', 'Omar Haddad', 'Ines Reyes', 'Ken Tanaka', 'Jonah Bae', 'Mara Osei'];
const OFF: [who: string, from: number, to: number][] = [['Omar Haddad', 7, 9], ['Jonah Bae', 5, 7], ['Mara Osei', 19, 21], ['Ava Lindqvist', 23, 24]];
const NEED = 5;

const ASKS: Ask[] = [
  {id: 'tess', kind: 'off', who: 'Tess Young', role: 'Platform engineer', title: 'Tess wants July 13 to 17 off', short: 'July 13 to 17 off', due: 'Late', dueNote: 'since Tuesday', why: 'My sister is getting married in Lisbon. I can finish the migration notes before I go.', note: 'Only 4 of 7 people would be in on July 15. You try to keep 5.', isWarning: true, proof: {type: 'off', from: 5, to: 9, left: 9}},
  {id: 'leo', kind: 'spend', who: 'Leo Fontaine', role: 'Account executive', title: 'Leo spent $1,284.60 in Chicago', short: '$1,284.60 in Chicago', due: 'Today', dueNote: 'by 5 PM', why: 'Two days with Northwind Freight. They signed on Thursday.', note: 'The hotel is $78.60 over the limit, and the taxi has no receipt.', isWarning: true, proof: {type: 'spend', bills: [
    {id: 'flight', what: 'Flight', place: 'Alder Air', day: 'June 30', amount: 412, hasReceipt: true, rows: [['Reno to Chicago', 206], ['Chicago to Reno', 206]]},
    {id: 'hotel', what: 'Hotel, 2 nights', place: 'The Larkin', day: 'July 2', amount: 518.6, hasReceipt: true, rows: [['Room, 2 nights', 456], ['City tax', 62.6]], flag: '$78.60 over the $220 a night limit'},
    {id: 'dinner', what: 'Dinner for 4', place: 'Copper Hen', day: 'July 1', amount: 241, hasReceipt: true, rows: [['Dinner', 201], ['Tip', 40]]},
    {id: 'taxi', what: 'Taxis', place: 'City Cab', day: 'July 2', amount: 113, hasReceipt: false, rows: [], flag: 'No receipt'},
  ]}},
  {id: 'noor', kind: 'access', who: 'Noor Haddad', role: 'Platform engineer', title: 'Noor needs to read the customer database', short: 'Read the customer database', due: 'Today', dueNote: 'by 5 PM', why: 'I am on call until July 31 and cannot see why refunds are failing.', note: 'It turns off by itself on July 31.', isWarning: false, proof: {type: 'access', has: ['Omar Haddad', 'Ines Reyes'], sees: [['Names and emails', true], ['Orders and refunds', true], ['Card numbers', false], ['Can change anything', false]]}},
  {id: 'grace', kind: 'hire', who: 'Grace Okafor', role: 'Head of support', title: 'Grace wants to hire a support lead', short: 'Support lead, $118,000', due: 'Today', dueNote: 'by 5 PM', why: 'Two people cover nights alone. A lead would take the hard tickets and train the rest.', note: 'It fits the budget with $10,000 to spare.', isWarning: false, proof: {type: 'hire', budget: 940, spent: 812, cost: 118, load: [38, 41, 44, 50, 57, 61], goal: 45}},
  {id: 'ines', kind: 'off', who: 'Ines Reyes', role: 'Platform engineer', title: 'Ines wants July 24 off', short: 'July 24 off', due: 'This week', dueNote: 'by Friday', why: 'Moving house.', note: '6 of 7 people would be in.', isWarning: false, proof: {type: 'off', from: 14, to: 14, left: 4}},
  {id: 'sofia', kind: 'offer', who: 'Sofia Ortiz', role: 'Design lead', title: 'Sofia wants to offer Hana Kim $168,000', short: 'Offer to Hana Kim, $168,000', due: 'This week', dueNote: 'by Friday', why: 'Hana is our first choice and has one other offer.', note: 'It sits in the middle of the band and of the team.', isWarning: false, proof: {type: 'offer', low: 150, high: 190, pay: 168, team: [152, 161, 166, 174, 181]}},
  {id: 'omar', kind: 'spend', who: 'Omar Haddad', role: 'Platform engineer', title: 'Omar spent $86.40 on a keyboard', short: '$86.40 for a keyboard', due: 'This week', dueNote: 'by Friday', why: 'My wrist hurts on the laptop one.', note: 'Under the $150 desk limit, with a receipt.', isWarning: false, proof: {type: 'spend', bills: [{id: 'keys', what: 'Keyboard', place: 'Keywell', day: 'July 6', amount: 86.4, hasReceipt: true, rows: [['Split keyboard', 79], ['Sales tax', 7.4]]}]}},
  {id: 'ken', kind: 'access', who: 'Ken Tanaka', role: 'Platform engineer', title: 'Ken wants to edit in Figma', short: 'Edit in Figma', due: 'This week', dueNote: 'by Friday', why: 'I am drawing the new alert screens with Hana.', note: 'There are 14 spare seats, so it costs nothing.', isWarning: false, proof: {type: 'access', has: ['Tess Young', 'Ava Lindqvist', 'Ines Reyes', 'Mara Osei'], sees: [['Edit design files', true], ['Comment', true], ['Change the brand library', false], ['Invite people', false]]}},
  {id: 'mara', kind: 'off', who: 'Mara Osei', role: 'Platform engineer', title: 'Mara wants August 3 to 5 off', short: 'August 3 to 5 off', due: 'This week', dueNote: 'by Friday', why: 'Hiking with my dad.', note: 'At least 6 of 7 people would be in.', isWarning: false, proof: {type: 'off', from: 20, to: 22, left: 11}},
];
const GROUPS: Ask['due'][] = ['Late', 'Today', 'This week'];

interface Answer {
  id: string;
  isYes: boolean;
  reason: string;
}
const REASONS: Record<Kind, string[]> = {
  off: ['Too few people that week', 'Can you move it by a week?'],
  spend: ['Please add the receipt', 'The hotel is over the limit'],
  access: ['Ask for a shorter time', 'Someone on call can do this'],
  hire: ['Not this quarter', 'Can we promote someone?'],
  offer: ['Too high for the band', 'Let us talk first'],
};

const usd = (n: number) => n.toLocaleString('en-US', {style: 'currency', currency: 'USD'});
const firstOf = (name: string) => name.split(' ')[0];

// ============= STYLES =============

const PHONE = '@media (max-width: 899px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 20, [PHONE]: 14}},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  hint: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--color-text-secondary)'},

  // ---- queue ----
  queue: {padding: 10, paddingBlockEnd: 24},
  group: {margin: 0, paddingInline: 12, paddingBlock: '14px 6px', fontSize: 13, lineHeight: '18px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  groupLate: {color: 'var(--color-text-error)'},
  list: {listStyle: 'none', margin: 0, padding: 0},
  item: {display: 'grid', gridTemplateColumns: '38px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', width: '100%', minHeight: 60, paddingInline: 12, borderWidth: 0, borderRadius: 16, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  itemOn: {backgroundColor: 'var(--ap-tint)'},
  tile: {display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 12, color: '#FFFFFF'},
  itemWho: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  itemWhat: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  warnDot: {width: 7, height: 7, borderRadius: '50%', backgroundColor: 'var(--color-warning)', marginInlineStart: 'auto'},

  // ---- question ----
  page: {boxSizing: 'border-box', maxWidth: 860, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingBlock: {default: '36px 48px', [PHONE]: '18px 32px'}, display: 'flex', flexDirection: 'column', gap: 24, animationName: rise, animationDuration: {default: '.22s', [CALM]: '0s'}, animationTimingFunction: 'ease-out'},
  person: {display: 'flex', alignItems: 'center', gap: 12},
  personName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  due: {marginInlineStart: 'auto', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textAlign: 'end'},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 34, [PHONE]: 27}, lineHeight: 1.18, fontWeight: 600, letterSpacing: '-0.03em', textWrap: 'balance', fontVariantNumeric: 'tabular-nums'},
  why: {margin: 0, marginBlockStart: 10, fontSize: 16, lineHeight: '25px', textWrap: 'pretty', maxWidth: 620},
  note: {display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 15, lineHeight: '22px', fontWeight: 600, color: 'var(--color-text-success)'},
  noteWarn: {color: 'var(--color-text-warning)'},
  noteIcon: {display: 'grid', placeItems: 'center', height: 22},
  card: {backgroundColor: 'var(--color-background-surface)', borderRadius: 18, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', padding: {default: 22, [PHONE]: 16}, boxSizing: 'border-box'},
  h2: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},

  // ---- calendar ----
  cal: {display: 'grid', gridTemplateColumns: {default: '112px repeat(3, minmax(0, 1fr))', [PHONE]: '54px repeat(3, minmax(0, 1fr))'}, columnGap: {default: 12, [PHONE]: 6}, rowGap: 5, alignItems: 'center', fontSize: 14, lineHeight: '20px'},
  week: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: {default: 4, [PHONE]: 2}},
  weekName: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', paddingBlockEnd: 4},
  calName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  calMe: {fontWeight: 600},
  cell: {height: 24, borderRadius: {default: 6, [PHONE]: 4}, backgroundColor: 'var(--ap-in)'},
  cellAsk: {backgroundColor: 'var(--ap-ask)'},
  cellOff: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--ap-off-line)'},
  countRow: {paddingBlockStart: 8, fontWeight: 600},
  count: {textAlign: 'center', fontSize: 13, lineHeight: '24px', height: 24, borderRadius: 6, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', marginBlockStart: 8},
  countLow: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)', fontWeight: 600},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 4, marginBlockStart: 16, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7},
  keyBox: {width: 13, height: 13, borderRadius: 4},

  // ---- receipts ----
  spend: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 236px', [PHONE]: 'minmax(0, 1fr)'}, gap: 24, alignItems: 'start'},
  bill: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', width: 'calc(100% + 24px)', marginInline: -12, paddingInline: 12, minHeight: 58, borderWidth: 0, borderRadius: 12, font: 'inherit', fontSize: 15, lineHeight: '21px', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  billOn: {backgroundColor: 'var(--ap-tint)'},
  billName: {display: 'block', fontWeight: 600},
  billFlag: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-warning)'},
  billNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  money: {fontVariantNumeric: 'tabular-nums', fontWeight: 600},
  total: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 10, paddingBlockStart: 14, borderBlockStartWidth: 1.5, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)', fontSize: 17, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  slipWrap: {filter: 'drop-shadow(0 1px 1px rgba(20, 20, 40, .16)) drop-shadow(0 8px 18px rgba(20, 20, 40, .12))', transform: 'rotate(1.2deg)', maxWidth: 260, marginInline: 'auto', width: '100%'},
  slip: {backgroundColor: '#FFFEFA', color: '#26231C', padding: '20px 18px 28px', fontFamily: 'var(--font-family-code)', fontSize: 12, lineHeight: '19px', maskImage: 'conic-gradient(from -45deg at bottom, transparent, black 1deg 89deg, transparent 90deg)', maskSize: '12px 100%', maskPosition: '50% 0', maskRepeat: 'repeat-x', fontVariantNumeric: 'tabular-nums'},
  slipName: {textAlign: 'center', fontSize: 16, lineHeight: '22px', fontWeight: 700, letterSpacing: '.02em'},
  slipRow: {display: 'flex', justifyContent: 'space-between', gap: 10},
  slipRule: {borderBlockStartWidth: 1.5, borderBlockStartStyle: 'dashed', borderBlockStartColor: '#C9C3B2', marginBlock: 10},
  noSlip: {display: 'grid', placeItems: 'center', alignContent: 'center', gap: 8, minHeight: 210, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: 'var(--ap-off-line)', textAlign: 'center', padding: 20, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', boxSizing: 'border-box'},

  // ---- access ----
  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', '@media (max-width: 559px)': 'minmax(0, 1fr)'}, gap: {default: 32, [PHONE]: 22}},
  team: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: 12, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', rowGap: 14, columnGap: 6},
  mate: {display: 'grid', justifyItems: 'center', gap: 5, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  mateHas: {color: 'var(--color-text-primary)', fontWeight: 600},
  mateFace: {position: 'relative', borderRadius: '50%', opacity: 0.45},
  mateFaceHas: {opacity: 1, boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4.5px var(--color-accent)'},
  sees: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: 8},
  see: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 34, fontSize: 15, lineHeight: '21px'},
  seeNo: {color: 'var(--color-text-secondary)'},

  // ---- hire and offer ----
  big: {fontFamily: 'var(--font-family-heading)', fontSize: 32, lineHeight: '38px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  meter: {display: 'flex', gap: 2, height: 26, marginBlockStart: 14, borderRadius: 8, overflow: 'hidden', backgroundColor: 'var(--ap-in)'},
  meterPart: {height: '100%'},
  meterKeys: {display: 'grid', gap: 2, marginBlockStart: 12},
  pair: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '24px', fontVariantNumeric: 'tabular-nums'},
  bars: {position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8, alignItems: 'end', height: 128, marginBlockStart: 14},
  barFill: {borderRadius: '6px 6px 0 0', backgroundColor: 'var(--ap-soft)', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', paddingBlockEnd: 6, boxSizing: 'border-box', fontSize: 13, lineHeight: '18px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  barHot: {backgroundColor: 'var(--ap-ask)', color: 'var(--ap-on-ask)'},
  goal: {position: 'absolute', insetInline: 0, height: 0, borderBlockStartWidth: 1.5, borderBlockStartStyle: 'dashed', borderBlockStartColor: 'var(--color-text-primary)'},
  barNames: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8, marginBlockStart: 6, textAlign: 'center', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  band: {position: 'relative', height: 104, marginBlockStart: 6, marginInline: 8},
  bandTrack: {position: 'absolute', insetInline: 0, insetBlockStart: 52, height: 14, borderRadius: 7, backgroundColor: 'var(--ap-in)'},
  bandDot: {position: 'absolute', insetBlockStart: 52, width: 14, height: 14, marginInlineStart: -7, borderRadius: '50%', backgroundColor: 'var(--ap-mate)', boxShadow: '0 0 0 2.5px var(--color-background-surface)'},
  bandPin: {position: 'absolute', insetBlockStart: 0, transform: 'translateX(-50%)', display: 'grid', justifyItems: 'center', fontSize: 15, lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  bandStem: {width: 3, height: 48, borderRadius: 2, backgroundColor: 'var(--color-accent)'},
  bandEnd: {position: 'absolute', insetBlockStart: 76, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- answer ----
  foot: {display: 'flex', alignItems: 'center', gap: 10, maxWidth: 860, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 14}, minHeight: 68, boxSizing: 'border-box'},
  cap: {display: 'grid', placeItems: 'center', minWidth: 20, height: 20, borderRadius: 6, fontSize: 12, lineHeight: '20px', fontWeight: 600, color: 'inherit', boxShadow: 'inset 0 0 0 1.25px currentColor', opacity: 0.75},
  footSide: {paddingInlineStart: 349},
  footWide: {flex: {default: 'none', [PHONE]: 1}},
  deny: {maxWidth: 860, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 14}, paddingBlock: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 8},
  chip: {height: 32, paddingInline: 14, borderWidth: 0, borderRadius: 16, font: 'inherit', fontSize: 14, color: 'inherit', cursor: 'pointer', backgroundColor: {default: 'var(--ap-in)', [HOVER]: {default: 'var(--ap-in)', ':hover': 'var(--ap-tint)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  chipOn: {backgroundColor: 'var(--ap-tint)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  answers: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  verdict: {display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, lineHeight: '22px', fontWeight: 600},

  empty: {display: 'grid', placeItems: 'center', alignContent: 'center', gap: 10, height: '100%', minHeight: 420, padding: 24, textAlign: 'center', boxSizing: 'border-box'},
});

const ROOT = {
  '--color-accent': 'light-dark(#2F6B2B, #A0D992)',
  '--ap-tint': 'light-dark(#DDEBD9, #26351F)',
  '--ap-in': 'light-dark(#E6ECF3, #34363C)',
  '--ap-ask': 'light-dark(#2F6B2B, #A0D992)',
  '--ap-on-ask': 'light-dark(#FFFFFF, #15230F)',
  '--ap-soft': 'light-dark(#BBD6B4, #46603D)',
  '--ap-off-line': 'light-dark(#A9B6C5, #5E646E)',
  '--ap-mate': 'light-dark(#8B9BAE, #7D8794)',
} as CSSProperties;

// ============= EVIDENCE =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M7 11.500h14M7 16h6" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" opacity=".55" />
      <path d="m13.500 17.500 3 3 6-7" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DayCell({isAsk, isOff}: {isAsk: boolean; isOff: boolean}) {
  return <span {...stylex.props(s.cell, isOff && s.cellOff, isAsk && s.cellAsk)} />;
}

function Calendar({who, from, to, left}: {who: string; from: number; to: number; left: number}) {
  const week = Math.max(0, Math.min(3, Math.floor(from / 5) - 1));
  const weeks = [week, week + 1, week + 2];
  const team = [who, ...TEAM.filter(n => n !== who)];
  const isOut = (name: string, day: number) => OFF.some(([n, a, b]) => n === name && name !== who && day >= a && day <= b);
  const isAsked = (name: string, day: number) => name === who && day >= from && day <= to;
  const days = to - from + 1;
  return (
    <div {...stylex.props(s.card)}>
      <div {...stylex.props(s.cal)}>
        <span />
        {weeks.map(w => <span key={w} {...stylex.props(s.weekName)}>{DAYS[w * 5].label}</span>)}
        {team.map((name, i) => [
          <span key={name} {...stylex.props(s.calName, i === 0 && s.calMe)}>{firstOf(name)}</span>,
          ...weeks.map(w => (
            <span key={\`\${name}-\${w}\`} {...stylex.props(s.week)}>
              {[0, 1, 2, 3, 4].map(d => <DayCell key={d} isAsk={isAsked(name, w * 5 + d)} isOff={isOut(name, w * 5 + d)} />)}
            </span>
          )),
        ])}
        <span {...stylex.props(s.countRow)}>In</span>
        {weeks.map(w => (
          <span key={w} {...stylex.props(s.week)}>
            {[0, 1, 2, 3, 4].map(d => {
              const day = w * 5 + d;
              const inCount = TEAM.length - team.filter(n => isAsked(n, day) || isOut(n, day)).length;
              return <DayCount key={d} n={inCount} isLow={inCount < NEED} />;
            })}
          </span>
        ))}
      </div>
      <div {...stylex.props(s.keys)}>
        <span {...stylex.props(s.key)}><span {...stylex.props(s.keyBox)} style={{backgroundColor: 'var(--ap-ask)'}} />{firstOf(who)} asks</span>
        <span {...stylex.props(s.key)}><span {...stylex.props(s.keyBox)} style={{boxShadow: 'inset 0 0 0 1.5px var(--ap-off-line)'}} />Already off</span>
        <span style={{marginInlineStart: 'auto'}}>Uses {days} of {left} days left</span>
      </div>
    </div>
  );
}

function DayCount({n, isLow}: {n: number; isLow: boolean}) {
  return <span {...stylex.props(s.count, isLow && s.countLow)}>{n}</span>;
}

function BillRow({bill, isOn, onOpen}: {bill: Bill; isOn: boolean; onOpen: () => void}) {
  return (
    <button type="button" aria-pressed={isOn} onClick={onOpen} {...stylex.props(s.bill, isOn && s.billOn)}>
      <span>
        <span {...stylex.props(s.billName)}>{bill.what}</span>
        {bill.flag ? <span {...stylex.props(s.billFlag)}>{bill.flag}</span> : <span {...stylex.props(s.billNote)}>{bill.place}, {bill.day}</span>}
      </span>
      <span {...stylex.props(s.money)}>{usd(bill.amount)}</span>
    </button>
  );
}

function Receipts({bills}: {bills: Bill[]}) {
  const [id, setId] = useState((bills.find(b => b.flag) ?? bills[0]).id);
  const bill = bills.find(b => b.id === id) ?? bills[0];
  return (
    <div {...stylex.props(s.spend)}>
      <div {...stylex.props(s.card)}>
        {bills.map(b => (
          <BillRow key={b.id} bill={b} isOn={b.id === id && bills.length > 1} onOpen={() => setId(b.id)} />
        ))}
        <div {...stylex.props(s.total)}><span>Total</span><span>{usd(bills.reduce((sum, b) => sum + b.amount, 0))}</span></div>
      </div>
      {bill.hasReceipt ? (
        <div {...stylex.props(s.slipWrap)}>
          <div {...stylex.props(s.slip)}>
            <div {...stylex.props(s.slipName)}>{bill.place}</div>
            <div style={{textAlign: 'center'}}>{bill.day}, 2026</div>
            <div {...stylex.props(s.slipRule)} />
            {bill.rows.map(([name, amount]) => <div key={name} {...stylex.props(s.slipRow)}><span>{name}</span><span>{amount.toFixed(2)}</span></div>)}
            <div {...stylex.props(s.slipRule)} />
            <div {...stylex.props(s.slipRow)} style={{fontWeight: 700, fontSize: 14}}><span>TOTAL</span><span>{usd(bill.amount)}</span></div>
            <div {...stylex.props(s.slipRow)}><span>Kestrel card</span><span>4417</span></div>
            <svg viewBox="0 0 180 30" aria-hidden style={{display: 'block', marginBlockStart: 16, width: '100%'}}>
              {Array.from({length: 44}, (_, i) => <rect key={i} x={i * 4.1} width={1 + ((i * 7 + bill.id.length) % 3)} height="30" fill="#26231C" />)}
            </svg>
          </div>
        </div>
      ) : (
        <div {...stylex.props(s.noSlip)}><Icon icon={ReceiptIcon} size="lg" color="secondary" />No receipt for {usd(bill.amount)}<span>Needed over $25</span></div>
      )}
    </div>
  );
}

function Mate({name, hasIt}: {name: string; hasIt: boolean}) {
  return (
    <li {...stylex.props(s.mate, hasIt && s.mateHas)}>
      <span {...stylex.props(s.mateFace, hasIt && s.mateFaceHas)}><Avatar name={name} size={40} /></span>
      {firstOf(name)}
    </li>
  );
}

function See({name, isOn}: {name: string; isOn: boolean}) {
  return <li {...stylex.props(s.see, !isOn && s.seeNo)}><Icon icon={isOn ? CheckIcon : XIcon} size="sm" color={isOn ? 'success' : 'secondary'} />{name}</li>;
}

function Access({who, has, sees}: {who: string; has: string[]; sees: [string, boolean][]}) {
  const mates = TEAM.filter(n => n !== who);
  return (
    <div {...stylex.props(s.card, s.two)}>
      <div>
        <h2 {...stylex.props(s.h2)}>{has.length} of {mates.length} teammates have it</h2>
        <ul {...stylex.props(s.team)}>{[...mates].sort((a, b) => Number(has.includes(b)) - Number(has.includes(a))).map(n => <Mate key={n} name={n} hasIt={has.includes(n)} />)}</ul>
      </div>
      <div>
        <h2 {...stylex.props(s.h2)}>What {firstOf(who)} gets</h2>
        <ul {...stylex.props(s.sees)}>{sees.map(x => <See key={x[0]} name={x[0]} isOn={x[1]} />)}</ul>
      </div>
    </div>
  );
}

function Bar({value, isHot, height}: {value: number; isHot: boolean; height: number}) {
  return <span {...stylex.props(s.barFill, isHot && s.barHot)} style={{height}}>{value}</span>;
}

function Hire({budget, spent, cost, load, goal}: {budget: number; spent: number; cost: number; load: number[]; goal: number}) {
  const free = budget - spent - cost;
  const top = Math.max(...load);
  return (
    <div {...stylex.props(s.card, s.two)}>
      <div>
        <h2 {...stylex.props(s.h2)}>Support budget</h2>
        <div {...stylex.props(s.big)}>\${free}K left</div>
        <div {...stylex.props(s.meter)} aria-hidden>
          <span {...stylex.props(s.meterPart)} style={{width: \`\${(spent / budget) * 100}%\`, backgroundColor: 'var(--ap-soft)'}} />
          <span {...stylex.props(s.meterPart)} style={{width: \`\${(cost / budget) * 100}%\`, backgroundColor: 'var(--ap-ask)'}} />
        </div>
        <div {...stylex.props(s.meterKeys)}>
          <span {...stylex.props(s.pair)}><span {...stylex.props(s.keyBox)} style={{backgroundColor: 'var(--ap-soft)'}} />Today<span {...stylex.props(s.gap)} />\${spent}K</span>
          <span {...stylex.props(s.pair)}><span {...stylex.props(s.keyBox)} style={{backgroundColor: 'var(--ap-ask)'}} />This role<span {...stylex.props(s.gap)} />\${cost}K</span>
          <span {...stylex.props(s.pair)}><span {...stylex.props(s.keyBox)} style={{backgroundColor: 'var(--ap-in)'}} />Budget<span {...stylex.props(s.gap)} />\${budget}K</span>
        </div>
      </div>
      <div>
        <h2 {...stylex.props(s.h2)}>Tickets a person, each week</h2>
        <div {...stylex.props(s.bars)}>
          {load.map((n, i) => <Bar key={i} value={n} isHot={n > goal} height={(n / top) * 128} />)}
          <span {...stylex.props(s.goal)} style={{insetBlockEnd: (goal / top) * 128}} />
        </div>
        <div {...stylex.props(s.barNames)} aria-hidden>{['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'].map(m => <span key={m}>{m}</span>)}</div>
        <p {...stylex.props(s.quiet)} style={{marginBlockStart: 8, fontSize: 13}}>The dashed line is {goal}, what one person can handle.</p>
      </div>
    </div>
  );
}

function Band({low, high, pay, team}: {low: number; high: number; pay: number; team: number[]}) {
  const at = (n: number) => \`\${((n - low) / (high - low)) * 100}%\`;
  return (
    <div {...stylex.props(s.card)}>
      <h2 {...stylex.props(s.h2)}>Product designers at Kestrel</h2>
      <div {...stylex.props(s.band)}>
        <span {...stylex.props(s.bandTrack)} />
        {team.map(n => <span key={n} {...stylex.props(s.bandDot)} style={{insetInlineStart: at(n)}} />)}
        <span {...stylex.props(s.bandPin)} style={{insetInlineStart: at(pay)}}>\${pay}K<span {...stylex.props(s.bandStem)} /></span>
        <span {...stylex.props(s.bandEnd)} style={{insetInlineStart: 0}}>\${low}K</span>
        <span {...stylex.props(s.bandEnd)} style={{insetInlineEnd: 0}}>\${high}K</span>
      </div>
      <div {...stylex.props(s.keys)} style={{marginBlockStart: 8}}>
        <span {...stylex.props(s.key)}><span {...stylex.props(s.keyBox)} style={{backgroundColor: 'var(--color-accent)', width: 4}} />This offer</span>
        <span {...stylex.props(s.key)}><span {...stylex.props(s.keyBox)} style={{backgroundColor: 'var(--ap-mate)', borderRadius: '50%'}} />The {team.length} designers here now</span>
      </div>
    </div>
  );
}

function Evidence({ask}: {ask: Ask}): ReactNode {
  const p = ask.proof;
  if (p.type === 'off') return <Calendar who={ask.who} from={p.from} to={p.to} left={p.left} />;
  if (p.type === 'spend') return <Receipts bills={p.bills} />;
  if (p.type === 'access') return <Access who={ask.who} has={p.has} sees={p.sees} />;
  if (p.type === 'hire') return <Hire budget={p.budget} spent={p.spent} cost={p.cost} load={p.load} goal={p.goal} />;
  return <Band low={p.low} high={p.high} pay={p.pay} team={p.team} />;
}

function Note({text, isWarning}: {text: string; isWarning: boolean}) {
  return (
    <div {...stylex.props(s.note, isWarning && s.noteWarn)}>
      <span {...stylex.props(s.noteIcon)}><Icon icon={isWarning ? TriangleAlertIcon : CheckIcon} size="sm" color="inherit" /></span>
      {text}
    </div>
  );
}

function Row({ask, isOn, answer, onOpen}: {ask: Ask; isOn: boolean; answer?: Answer; onOpen: () => void}) {
  const kind = KIND[ask.kind];
  const line = answer ? (answer.isYes ? 'Approved' : \`Denied: \${answer.reason}\`) : ask.short;
  return (
    <li>
      <button type="button" aria-current={isOn || undefined} onClick={onOpen} {...stylex.props(s.item, isOn && s.itemOn)}>
        <span {...stylex.props(s.tile)} style={{backgroundColor: kind.color}}><Icon icon={kind.icon} size="sm" color="inherit" /></span>
        <span style={{minWidth: 0}}>
          <span {...stylex.props(s.itemWho)}>{ask.who}{ask.isWarning && !answer && <span role="img" aria-label="Needs a look" {...stylex.props(s.warnDot)} />}</span>
          <span {...stylex.props(s.itemWhat)}>{line}</span>
        </span>
      </button>
    </li>
  );
}

// ============= PAGE =============

export default function WorkforceApprovalsInbox() {
  const isWide = useMediaQuery('(min-width: 900px)');
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [tab, setTab] = useState<'waiting' | 'decided'>('waiting');
  const [openId, setOpenId] = useState<string>('tess');
  const [isReading, setIsReading] = useState(false);
  const [isDenying, setIsDenying] = useState(false);
  const [reason, setReason] = useState('');

  const waiting = ASKS.filter(a => !answers.some(x => x.id === a.id));
  const decided = [...answers].reverse();
  const ask = ASKS.find(a => a.id === openId) ?? ASKS[0];
  const answer = answers.find(a => a.id === ask.id);
  const isDone = waiting.length === 0 && tab === 'waiting';
  const yesCount = answers.filter(a => a.isYes).length;
  const last = answers[answers.length - 1];

  const open = (id: string) => {
    setOpenId(id);
    setIsReading(true);
    setIsDenying(false);
    setReason('');
  };
  const decide = (isYes: boolean, why = '') => {
    if (answer) return;
    const at = waiting.findIndex(a => a.id === ask.id);
    const next = waiting[at + 1] ?? waiting[at - 1];
    setAnswers([...answers, {id: ask.id, isYes, reason: why}]);
    setIsDenying(false);
    setReason('');
    if (next) setOpenId(next.id);
    else setIsReading(false);
  };
  const reopen = (id: string) => {
    setAnswers(answers.filter(a => a.id !== id));
    setTab('waiting');
    setOpenId(id);
  };
  const move = (step: number) => {
    const ids = tab === 'waiting' ? waiting.map(a => a.id) : decided.map(a => a.id);
    const at = ids.indexOf(ask.id);
    const next = ids[Math.max(0, Math.min(ids.length - 1, at + step))];
    if (next) open(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || target.matches('input, textarea, [contenteditable]')) {
        if (e.key === 'Escape') setIsDenying(false);
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'a' && !isDone) decide(true);
      else if (key === 'd' && !isDone && !answer) {
        e.preventDefault();
        setIsDenying(true);
      } else if (key === 'j') move(1);
      else if (key === 'k') move(-1);
      else if (key === 'u' && last) reopen(last.id);
      else if (key === 'escape') setIsDenying(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isShowing = isWide || isReading;

  const queue = (
    <nav aria-label="Requests" {...stylex.props(s.queue)}>
      {tab === 'waiting'
        ? GROUPS.map(group => {
            const mine = waiting.filter(a => a.due === group);
            const isLate = group === 'Late';
            if (mine.length === 0) return null;
            return (
              <section key={group}>
                <h2 {...stylex.props(s.group, isLate && s.groupLate)}>{group}</h2>
                <ul {...stylex.props(s.list)}>{mine.map(a => <Row key={a.id} ask={a} isOn={isWide && a.id === ask.id} onOpen={() => open(a.id)} />)}</ul>
              </section>
            );
          })
        : <ul {...stylex.props(s.list)}>{decided.map(x => <Row key={x.id} ask={ASKS.find(a => a.id === x.id)!} answer={x} isOn={isWide && x.id === ask.id} onOpen={() => open(x.id)} />)}</ul>}
      {tab === 'waiting' && waiting.length === 0 && !isWide && (
        <div {...stylex.props(s.empty)}><h2 {...stylex.props(s.title)}>All done</h2><p {...stylex.props(s.quiet)}>{yesCount} approved, {answers.length - yesCount} denied</p>{last && <Button label="Take back the last one" variant="secondary" onClick={() => reopen(last.id)} />}</div>
      )}
      {tab === 'decided' && decided.length === 0 && <p {...stylex.props(s.quiet)} style={{padding: '18px 12px'}}>Nothing decided yet today.</p>}
    </nav>
  );

  const question = isDone || (tab === 'decided' && decided.length === 0) ? (
    <div {...stylex.props(s.empty)}>
      <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden><circle cx="44" cy="44" r="42" fill="var(--ap-tint)" /><path d="m27 45.500 11.500 11.500L62 32" fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <h1 {...stylex.props(s.title)}>{isDone ? 'Nobody is waiting on you' : 'Nothing decided yet'}</h1>
      <p {...stylex.props(s.quiet)}>{isDone ? \`\${yesCount} approved, \${answers.length - yesCount} denied today\` : 'Your answers show up here.'}</p>
      {last && <Button label="Take back the last one" variant="secondary" icon={<Icon icon={UndoIcon} size="sm" />} onClick={() => reopen(last.id)} />}
    </div>
  ) : (
    <article key={ask.id} {...stylex.props(s.page)}>
      <div {...stylex.props(s.person)}>
        <Avatar name={ask.who} size={40} />
        <span><span {...stylex.props(s.personName)}>{ask.who}</span><p {...stylex.props(s.quiet)}>{ask.role}</p></span>
        <span {...stylex.props(s.due)}>{KIND[ask.kind].name}<br />{ask.due === 'Late' ? \`Late \${ask.dueNote}\` : \`Answer \${ask.dueNote}\`}</span>
      </div>
      <div>
        <h1 {...stylex.props(s.title)}>{ask.title}</h1>
        <p {...stylex.props(s.why)}>{ask.why}</p>
      </div>
      <Note text={ask.note} isWarning={ask.isWarning} />
      <Evidence ask={ask} />
    </article>
  );

  const canAnswer = !isDone && !(tab === 'decided' && decided.length === 0);
  const footer = canAnswer && isShowing ? (
    <LayoutFooter padding={0} hasDivider>
      <div {...stylex.props(isWide && s.footSide)}>
      {answer ? (
        <div {...stylex.props(s.foot)}>
          <span {...stylex.props(s.verdict)}><Icon icon={answer.isYes ? CheckIcon : XIcon} size="sm" color={answer.isYes ? 'success' : 'error'} />{answer.isYes ? 'You approved this' : \`You denied this: \${answer.reason}\`}</span>
          <span {...stylex.props(s.gap)} />
          <Button label="Take it back" variant="secondary" onClick={() => reopen(ask.id)} />
        </div>
      ) : isDenying ? (
        <div {...stylex.props(s.deny)}>
          <div {...stylex.props(s.chips)}>
            {REASONS[ask.kind].map(r => <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)} {...stylex.props(s.chip, reason === r && s.chipOn)}>{r}</button>)}
          </div>
          <TextArea label={\`Tell \${firstOf(ask.who)} why\`} rows={2} width="100%" value={reason} onChange={setReason} hasAutoFocus />
          <div {...stylex.props(s.answers)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsDenying(false)} />
            <Button label={\`Deny and tell \${firstOf(ask.who)}\`} variant="destructive" isDisabled={reason.trim().length === 0} onClick={() => decide(false, reason.trim())} />
          </div>
        </div>
      ) : (
        <div {...stylex.props(s.foot)}>
          {isWide && last && <Button label="Undo last" variant="ghost" endContent={<span {...stylex.props(s.cap)}>U</span>} onClick={() => reopen(last.id)} />}
          {isWide && <span {...stylex.props(s.gap)} />}
          <span {...stylex.props(s.footWide)}><Button label="Deny" size="lg" width={isWide ? undefined : '100%'} variant="secondary" endContent={isWide ? <span {...stylex.props(s.cap)}>D</span> : undefined} onClick={() => setIsDenying(true)} /></span>
          <span {...stylex.props(s.footWide)}><Button label="Approve" size="lg" width={isWide ? undefined : '100%'} variant="primary" endContent={isWide ? <span {...stylex.props(s.cap)}>A</span> : undefined} onClick={() => decide(true)} /></span>
        </div>
      )}
      </div>
    </LayoutFooter>
  ) : undefined;

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              {!isWide && isReading ? (
                <>
                  <IconButton label="Back to the queue" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsReading(false)} />
                  <span {...stylex.props(s.brand)}>{waiting.length} waiting</span>
                </>
              ) : (
                <>
                  <Mark />
                  <Heading level={2} xstyle={s.brand}>Approvals</Heading>
                  <span {...stylex.props(s.gap)} />
                  <span {...stylex.props(s.hint)}><Kbd keys="J" /><Kbd keys="K" />to move</span>
                  <SegmentedControl label="Show" value={tab} onChange={v => { setTab(v as 'waiting' | 'decided'); setIsDenying(false); if (v === 'decided' && decided[0]) setOpenId(decided[0].id); if (v === 'waiting' && waiting[0]) setOpenId(waiting[0].id); }}>
                    <SegmentedControlItem value="waiting" label={\`Waiting \${waiting.length}\`} />
                    <SegmentedControlItem value="decided" label={\`Decided \${answers.length}\`} />
                  </SegmentedControl>
                </>
              )}
            </div>
          </LayoutHeader>
        }
        start={isWide ? <LayoutPanel hasDivider width={348} padding={0} label="Queue">{queue}</LayoutPanel> : undefined}
        content={<LayoutContent padding={0}>{isShowing ? question : queue}</LayoutContent>}
        footer={footer}
      />
    </div>
  );
}
`;export{e as default};