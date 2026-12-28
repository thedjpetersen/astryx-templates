var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Group Trip Expense Splitter — five friends, one trip, and the fewest
 * payments that leave everyone even.
 *
 * Frame: LayoutHeader (trip, add expense) | LayoutContent: the ledger, grouped
 * by day and read as one person, with the expense editor opening in place |
 * LayoutPanel end 464: who pays whom, drawn as arrows and listed as payments.
 *
 * The editor is inside the ledger so the settle-up panel stays in view and
 * recalculates on every keystroke. Money is integer cents. Any split is a set
 * of weights, and leftover cents go to the largest remainders, so shares add
 * up to the bill. Settle-up searches every way to clear the balances and keeps
 * one with the fewest payments; "As spent" shows the debts it replaced.
 *
 * Responsive contract:
 * - >=1100px: ledger and settle-up together.
 * - <1100px: Expenses and Settle up switch in place, and the editor ends with
 *   the current payment count.
 * - <760px: the add button shortens and editor fields stack.
 *
 * Container policy: rows on one surface. Only the open editor is raised.
 *
 * Fixture policy: a fixed trip, September 3 to 7, 2026, at a fixed exchange
 * rate. No clocks, randomness, or images.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  BedDoubleIcon,
  CarFrontIcon,
  CheckIcon,
  MinusIcon,
  MountainIcon,
  PlusIcon,
  UtensilsIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= PEOPLE =============

type PersonId = 'maya' | 'josh' | 'priya' | 'devon' | 'ines';
const YOU: PersonId = 'maya';
const PEOPLE: Array<{id: PersonId; name: string; x: number; y: number}> = [
  {id: 'maya', name: 'Maya', x: 212, y: 70},
  {id: 'josh', name: 'Josh', x: 362, y: 142},
  {id: 'priya', name: 'Priya', x: 306, y: 272},
  {id: 'devon', name: 'Devon', x: 118, y: 272},
  {id: 'ines', name: 'Ines', x: 62, y: 142},
];
const IDS = PEOPLE.map(person => person.id);
const personOf = (id: PersonId) => PEOPLE.find(person => person.id === id) ?? PEOPLE[0];
const nameOf = (id: PersonId, isStart = true) => (id === YOU ? (isStart ? 'You' : 'you') : personOf(id).name);
const tone = (id: PersonId) =>
  ({'--tone': \`var(--ts-\${id})\`, '--tone-wash': \`var(--ts-\${id}-wash)\`, '--on-tone': 'var(--ts-on)'}) as CSSProperties;

// ============= EXPENSES =============

type CategoryId = 'beds' | 'food' | 'travel' | 'mountain';
const CATEGORIES: Record<CategoryId, {name: string; icon: LucideIcon}> = {
  beds: {name: 'Beds', icon: BedDoubleIcon},
  food: {name: 'Food', icon: UtensilsIcon},
  travel: {name: 'Travel', icon: CarFrontIcon},
  mountain: {name: 'Mountain', icon: MountainIcon},
};
const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];
const DAYS = ['Thursday, Sep 3', 'Friday, Sep 4', 'Saturday, Sep 5', 'Sunday, Sep 6', 'Monday, Sep 7'];
const EURO_RATE = 1.08;

type Currency = 'EUR' | 'USD';
type SplitMode = 'equal' | 'shares' | 'exact';
type Weights = Record<PersonId, number>;
interface Expense {
  id: string;
  title: string;
  cents: number;
  currency: Currency;
  payer: PersonId;
  category: CategoryId;
  day: number;
  mode: SplitMode;
  /** 1 or 0 for equal, a count for shares, cents for exact. */
  weights: Weights;
}
const all = (maya = 1, josh = 1, priya = 1, devon = 1, ines = 1): Weights => ({maya, josh, priya, devon, ines});
const bill = (
  id: string,
  title: string,
  cents: number,
  payer: PersonId,
  category: CategoryId,
  day: number,
  weights = all(),
  mode: SplitMode = 'equal',
  currency: Currency = 'EUR',
): Expense => ({id, title, cents, currency, payer, category, day, mode, weights});

const EXPENSES: Expense[] = [
  bill('fuel', 'Fuel and tolls', 14800, 'ines', 'travel', 4),
  bill('guide', 'Via ferrata guide', 48000, 'priya', 'mountain', 3, all(0, 2, 1, 1, 1), 'shares'),
  bill('pizza', 'Pizza in Cortina', 11250, 'josh', 'food', 3),
  bill('nuvolau', 'Rifugio Nuvolau, five beds', 34000, 'maya', 'beds', 2),
  bill('kit', 'Trail map and blister kit', 3800, 'josh', 'mountain', 2, all(0, 1, 0, 1, 0), 'equal', 'USD'),
  bill('beers', 'Beers at sunset', 4100, 'devon', 'food', 2, all(1, 1, 0, 1, 1)),
  bill('lagazuoi', 'Rifugio Lagazuoi, five beds', 37500, 'maya', 'beds', 1),
  bill('cable', 'Cable car up', 9200, 'devon', 'mountain', 1, all(1, 1, 1, 1, 0)),
  bill('dinner', 'Dinner at the hut', 14850, 'ines', 'food', 1, all(3100, 3650, 2410, 3290, 2400), 'exact'),
  bill('van', 'Van for five days', 41200, 'josh', 'travel', 0),
  bill('groceries', 'Groceries for the first hut', 8640, 'priya', 'food', 0),
];

interface Payment {
  from: PersonId;
  to: PersonId;
  cents: number;
}

// ============= MONEY =============

const inDollars = (expense: Expense) =>
  expense.currency === 'EUR' ? Math.round(expense.cents * EURO_RATE) : expense.cents;
const money = (cents: number, currency: Currency = 'USD') =>
  (cents / 100).toLocaleString('en-US', {style: 'currency', currency});
/** Whole amounts drop their cents in the drawing, where space is short. */
const shortMoney = (cents: number) => \`$\${Math.round(cents / 100).toLocaleString('en-US')}\`;

/** Shares always add up to the bill: spare cents go to the largest remainders. */
function sharesOf(expense: Expense): Weights {
  const total = inDollars(expense);
  const weight = IDS.reduce((sum, id) => sum + expense.weights[id], 0);
  const shares = all(0, 0, 0, 0, 0);
  if (weight <= 0) return shares;
  const parts = IDS.map(id => {
    const exact = (total * expense.weights[id]) / weight;
    shares[id] = Math.floor(exact);
    return {id, rest: exact - Math.floor(exact)};
  }).sort((a, b) => b.rest - a.rest);
  let spare = total - IDS.reduce((sum, id) => sum + shares[id], 0);
  for (const part of parts) {
    if (spare <= 0) break;
    shares[part.id] += 1;
    spare -= 1;
  }
  return shares;
}

function netsOf(expenses: Expense[], payments: Payment[]): Weights {
  const nets = all(0, 0, 0, 0, 0);
  for (const expense of expenses) {
    nets[expense.payer] += inDollars(expense);
    const shares = sharesOf(expense);
    for (const id of IDS) nets[id] -= shares[id];
  }
  for (const payment of payments) {
    nets[payment.from] += payment.cents;
    nets[payment.to] -= payment.cents;
  }
  return nets;
}

/** Tries every way to clear the balances and keeps one with the fewest payments. */
function fewestPayments(nets: Weights): Payment[] {
  const ids = IDS.filter(id => nets[id] !== 0).sort((a, b) => nets[a] - nets[b]);
  const left = ids.map(id => nets[id]);
  let best: Payment[] | null = null;
  const path: Payment[] = [];
  const search = (from: number) => {
    let start = from;
    while (start < left.length && left[start] === 0) start += 1;
    if (start >= left.length) {
      if (best === null || path.length < best.length) best = [...path];
      return;
    }
    if (best !== null && path.length + 1 >= best.length) return;
    for (let other = start + 1; other < left.length; other += 1) {
      const moved = left[start];
      if (moved * left[other] >= 0) continue;
      left[other] += moved;
      path.push(
        moved < 0
          ? {from: ids[start], to: ids[other], cents: -moved}
          : {from: ids[other], to: ids[start], cents: moved},
      );
      search(start + 1);
      path.pop();
      left[other] -= moved;
    }
  };
  search(0);
  return (best ?? ([] as Payment[])).sort((a: Payment, b: Payment) => b.cents - a.cents);
}

/** What people owe each other before anything is simplified. */
function directDebts(expenses: Expense[], payments: Payment[]): Payment[] {
  const owed = new Map<string, number>();
  const add = (from: PersonId, to: PersonId, cents: number) => {
    const isForward = IDS.indexOf(from) < IDS.indexOf(to);
    const key = isForward ? \`\${from}>\${to}\` : \`\${to}>\${from}\`;
    owed.set(key, (owed.get(key) ?? 0) + (isForward ? cents : -cents));
  };
  for (const expense of expenses) {
    const shares = sharesOf(expense);
    for (const id of IDS) if (id !== expense.payer) add(id, expense.payer, shares[id]);
  }
  for (const payment of payments) add(payment.from, payment.to, -payment.cents);
  return [...owed]
    .filter(([, cents]) => cents !== 0)
    .map(([key, cents]) => {
      const [a, b] = key.split('>') as [PersonId, PersonId];
      return cents > 0 ? {from: a, to: b, cents} : {from: b, to: a, cents: -cents};
    })
    .sort((a, b) => b.cents - a.cents);
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0B6A66, #7FD6CD)',
  '--color-text-accent': 'light-dark(#0B6A66, #7FD6CD)',
  '--color-icon-accent': 'light-dark(#0B6A66, #7FD6CD)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06302D)',
  '--color-accent-muted': 'light-dark(rgba(11, 106, 102, 0.09), rgba(127, 214, 205, 0.12))',
  '--color-background-body': 'light-dark(#F2F6F6, #0F1414)',
  '--color-background-surface': 'light-dark(#FFFFFF, #161C1C)',
  '--color-background-card': 'light-dark(#FFFFFF, #161C1C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1F2727)',
  '--color-text-secondary': 'light-dark(#56656A, #A2B1B3)',
  '--color-border': 'light-dark(#DFE7E8, #2A3334)',
  '--color-border-emphasized': 'light-dark(#BECBCD, #465355)',
  '--color-neutral': 'light-dark(rgba(20, 60, 65, 0.07), rgba(225, 245, 245, 0.1))',
  '--color-overlay-hover': 'light-dark(rgba(20, 60, 65, 0.045), rgba(255, 255, 255, 0.045))',
  '--ts-plus': 'light-dark(#0B6A4A, #7FDDB2)',
  '--ts-minus': 'light-dark(#B0480F, #FFB285)',
  '--ts-on': 'light-dark(#FFFFFF, #101516)',
  '--ts-maya': 'light-dark(#0F7C77, #6FD3C9)',
  '--ts-maya-wash': 'light-dark(#D8F0ED, #17393A)',
  '--ts-josh': 'light-dark(#C2541B, #FFAB7D)',
  '--ts-josh-wash': 'light-dark(#FCE7DB, #45291B)',
  '--ts-priya': 'light-dark(#A23478, #F3A0CF)',
  '--ts-priya-wash': 'light-dark(#F9E1EF, #45213A)',
  '--ts-devon': 'light-dark(#2F62B8, #9CC0FF)',
  '--ts-devon-wash': 'light-dark(#E0EAFB, #20304D)',
  '--ts-ines': 'light-dark(#7F6A0B, #E2CB63)',
  '--ts-ines-wash': 'light-dark(#F5EFCB, #383113)',
} as CSSProperties;

const appear = stylex.keyframes({
  '0%': {opacity: 0},
  '100%': {opacity: 1},
});
const flow = stylex.keyframes({
  '0%': {strokeDashoffset: 22},
  '100%': {strokeDashoffset: 0},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 40},
  mark: {width: 38, height: 38, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  plus: {color: 'var(--ts-plus)'},
  minus: {color: 'var(--ts-minus)'},
  face: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'var(--tone)',
    color: 'var(--on-tone)',
    fontSize: 14,
    fontWeight: 700,
  },

  // ---- ledger ----
  main: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin', backgroundColor: 'var(--color-background-surface)'},
  inner: {
    maxWidth: 780,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 12},
    paddingBlockStart: {default: 26, [PHONE]: 18},
    paddingBlockEnd: 48,
  },
  summary: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: 24,
    rowGap: 16,
    paddingInline: {default: 12, [PHONE]: 8},
  },
  total: {display: 'block', fontSize: 34, lineHeight: '40px', fontWeight: 700, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},
  totalWord: {fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em'},
  faces: {display: 'flex', gap: 6},
  faceButton: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    opacity: {default: 0.5, ':hover': {default: 0.5, [HOVER]: 0.85}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    transitionProperty: 'opacity',
    transitionDuration: '140ms',
  },
  faceOn: {opacity: 1, boxShadow: 'inset 0 0 0 2.5px var(--tone)'},
  kinds: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    gap: 8,
    marginBlockStart: 20,
    paddingInline: {default: 12, [PHONE]: 8},
  },
  kind: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 52,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: {default: 'var(--color-background-body)', ':hover': {default: 'var(--color-background-body)', [HOVER]: 'var(--color-neutral)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  kindOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  kindMoney: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 650, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  dayName: {margin: 0, paddingInline: {default: 12, [PHONE]: 8}, paddingBlockStart: 26, paddingBlockEnd: 4, fontSize: 14, lineHeight: '20px', fontWeight: 650},
  row: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 14,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 64,
    paddingInline: {default: 12, [PHONE]: 8},
    paddingBlock: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '21px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowStill: {cursor: 'default', backgroundColor: 'transparent'},
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'var(--tone-wash)',
    color: 'var(--tone)',
  },
  rowTitle: {display: 'block', fontWeight: 600},
  rowEnd: {textAlign: 'end', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  rowMoney: {display: 'block', fontSize: 16, fontWeight: 650},

  // ---- editor ----
  editor: {
    marginBlock: 10,
    marginInline: {default: 0, [PHONE]: 0},
    padding: {default: 20, [PHONE]: 14},
    borderRadius: 18,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high), inset 0 0 0 1px var(--color-border)',
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
  },
  editTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 128px 116px', [PHONE]: 'minmax(0, 1fr) 116px'}, gap: 12, alignItems: 'end'},
  editTitle: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  editMid: {display: 'grid', gridTemplateColumns: {default: 'auto auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 16, alignItems: 'start'},
  label: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 500, marginBlockEnd: 8},
  picks: {display: 'flex', gap: 4},
  pick: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 40, [PHONE]: 44},
    height: {default: 40, [PHONE]: 44},
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'var(--color-neutral)', ':hover': {default: 'var(--color-neutral)', [HOVER]: 'var(--color-overlay-pressed)'}},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  pickOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  splitTop: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBlockEnd: 6},
  who: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto 84px',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 48,
    fontSize: 15,
  },
  whoOut: {opacity: 0.55},
  whoMoney: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: 'transparent',
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    color: 'var(--color-on-accent)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  tickOn: {backgroundColor: 'var(--color-accent)', boxShadow: 'none'},
  stepper: {display: 'flex', alignItems: 'center', gap: 2},
  stepNum: {minWidth: 24, textAlign: 'center', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  editFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  footActions: {display: 'flex', gap: 8, marginInlineStart: 'auto'},
  problem: {fontSize: 14, lineHeight: '20px', color: 'var(--ts-minus)', fontWeight: 550},

  // ---- settle up ----
  settle: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin', boxSizing: 'border-box', paddingInline: {default: 26, [PHONE]: 18}, paddingBlock: 26},
  settleTitle: {margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.015em', textWrap: 'balance'},
  settleTop: {display: 'flex', flexDirection: 'column', gap: 4, marginBlockEnd: 16},
  drawing: {display: 'block', width: '100%', maxWidth: 440, height: 'auto', marginInline: 'auto', marginBlockStart: 8, overflow: 'visible'},
  arrow: {animationName: appear, animationDuration: {default: '320ms', [REDUCED]: '0ms'}},
  stream: {
    animationName: flow,
    animationDuration: '1100ms',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear',
    animationPlayState: {default: 'running', [REDUCED]: 'paused'},
  },
  nodeName: {fontSize: 14, fontWeight: 650, fill: 'var(--color-text-primary)', paintOrder: 'stroke', stroke: 'var(--color-background-body)', strokeWidth: 5, strokeLinejoin: 'round'},
  nodeNet: {fontSize: 13, fontWeight: 600, paintOrder: 'stroke', stroke: 'var(--color-background-body)', strokeWidth: 5, strokeLinejoin: 'round', fontVariantNumeric: 'tabular-nums'},
  nodeText: {fontSize: 15, fontWeight: 700, fill: 'var(--on-tone)'},
  amountText: {fontSize: 14, fontWeight: 700, fill: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  pays: {marginBlockStart: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  pay: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    columnGap: 14,
    alignItems: 'center',
    minHeight: 68,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: 15,
    lineHeight: '21px',
  },
  pair: {display: 'flex', alignItems: 'center'},
  pairLap: {marginInlineStart: -8, boxShadow: '0 0 0 2.5px var(--color-background-body)'},
  even: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', paddingBlock: 28},
});

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 38 38" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="38" height="38" rx="11" fill="var(--color-accent)" />
      <path d="M6 28 15 12l4.6 7.6L23 14l9 14Z" fill="var(--color-on-accent)" fillOpacity=".5" />
      <path d="M6 28 15 12l9 16Z" fill="var(--color-on-accent)" />
      <path d="m15 12 3.4 6-2.1 1.4-1.6-1.6-2 1.5-1-1.2Z" fill="var(--color-accent)" fillOpacity=".45" />
    </svg>
  );
}

function Face({id, isLapped}: {id: PersonId; isLapped?: boolean}) {
  return (
    <span aria-hidden="true" style={tone(id)} {...stylex.props(s.face, isLapped && s.pairLap)}>
      {personOf(id).name[0]}
    </span>
  );
}

const RADIUS = 25;
const CENTER = {x: 212, y: 180};
/** An arrow that bows toward the middle, trimmed to the edge of each face. */
function arrowOf(payment: Payment, thickest: number) {
  const from = personOf(payment.from);
  const to = personOf(payment.to);
  const middle = {x: (from.x + to.x) / 2, y: (from.y + to.y) / 2};
  const bend = {x: middle.x + (CENTER.x - middle.x) * 0.42, y: middle.y + (CENTER.y - middle.y) * 0.42};
  const trim = (point: {x: number; y: number}, gap: number) => {
    const length = Math.hypot(bend.x - point.x, bend.y - point.y) || 1;
    return {x: point.x + ((bend.x - point.x) / length) * gap, y: point.y + ((bend.y - point.y) / length) * gap};
  };
  const width = 2.5 + (payment.cents / Math.max(1, thickest)) * 6.5;
  const head = 8 + width * 1.1;
  const start = trim(from, RADIUS + 3);
  const tip = trim(to, RADIUS + 5);
  const end = trim(to, RADIUS + 5 + head * 0.8);
  const angle = (Math.atan2(tip.y - bend.y, tip.x - bend.x) * 180) / Math.PI;
  const along = (t: number) => ({
    x: start.x * (1 - t) ** 2 + bend.x * 2 * t * (1 - t) + end.x * t ** 2,
    y: start.y * (1 - t) ** 2 + bend.y * 2 * t * (1 - t) + end.y * t ** 2,
  });
  return {path: \`M\${start.x} \${start.y}Q\${bend.x} \${bend.y} \${end.x} \${end.y}\`, width, head, tip, angle, along};
}
/** Slides each amount along its arrow until it is clear of the others. */
function placeLabels(arrows: Array<{along: (t: number) => {x: number; y: number}}>) {
  const placed: Array<{x: number; y: number}> = [];
  for (const arrow of arrows) {
    let best = arrow.along(0.5);
    let bestRoom = -1;
    for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26]) {
      const point = arrow.along(t);
      const room = Math.min(60, ...placed.map(other => Math.hypot((point.x - other.x) * 0.62, (point.y - other.y) * 1.3)));
      if (room > bestRoom + 0.5) {
        best = point;
        bestRoom = room;
      }
    }
    placed.push(best);
  }
  return placed;
}

function DebtDrawing({debts, nets, hasAmounts, viewer}: {debts: Payment[]; nets: Weights; hasAmounts: boolean; viewer: PersonId}) {
  const thickest = debts.reduce((most, debt) => Math.max(most, debt.cents), 0);
  const arrows = debts.map(debt => ({debt, ...arrowOf(debt, thickest)}));
  const labels = placeLabels(arrows);
  const summary = debts.map(debt => \`\${nameOf(debt.from)} to \${nameOf(debt.to, false)} \${money(debt.cents)}\`).join(', ');
  return (
    <svg viewBox="0 0 424 338" role="img" aria-label={debts.length === 0 ? 'Everyone is even' : summary} {...stylex.props(s.drawing)}>
      {arrows.map(({debt, path, width, head, tip, angle}) => (
        <g key={\`\${debt.from}-\${debt.to}\`} style={tone(debt.from)} {...stylex.props(s.arrow)}>
          <path d={path} fill="none" stroke="var(--tone)" strokeWidth={width} strokeLinecap="round" />
          {hasAmounts && (
            <path d={path} fill="none" stroke="var(--on-tone)" strokeOpacity=".6" strokeWidth={Math.max(1.5, width * 0.3)} strokeDasharray="4 18" strokeLinecap="round" {...stylex.props(s.stream)} />
          )}
          <path
            d={\`M0 0L\${-head} \${head * 0.62}Q\${-head * 0.72} 0 \${-head} \${-head * 0.62}Z\`}
            transform={\`translate(\${tip.x} \${tip.y}) rotate(\${angle})\`}
            fill="var(--tone)"
            stroke="var(--tone)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      ))}
      {PEOPLE.map(person => {
        const net = nets[person.id];
        const isTop = person.y < 100;
        return (
          <g key={person.id} style={tone(person.id)} textAnchor="middle">
            {person.id === viewer && <circle cx={person.x} cy={person.y} r={RADIUS + 4.5} fill="none" stroke="var(--tone)" strokeWidth="2" />}
            <circle cx={person.x} cy={person.y} r={RADIUS} fill="var(--tone)" />
            <text x={person.x} y={person.y + 5.5} {...stylex.props(s.nodeText)}>
              {person.name[0]}
            </text>
            <text x={person.x} y={isTop ? person.y - 52 : person.y + 47} {...stylex.props(s.nodeName)}>
              {nameOf(person.id)}
            </text>
            <text
              x={person.x}
              y={isTop ? person.y - 35 : person.y + 64}
              fill={net === 0 ? 'var(--color-text-secondary)' : net > 0 ? 'var(--ts-plus)' : 'var(--ts-minus)'}
              {...stylex.props(s.nodeNet)}>
              {net === 0 ? 'even' : net > 0 ? \`gets \${shortMoney(net)}\` : \`owes \${shortMoney(-net)}\`}
            </text>
          </g>
        );
      })}
      {hasAmounts &&
        arrows.map(({debt}, index) => {
          const label = labels[index];
          const text = shortMoney(debt.cents);
          const wide = text.length * 8.6 + 16;
          return (
            <g key={\`\${debt.from}-\${debt.to}-amount\`} transform={\`translate(\${label.x} \${label.y})\`} style={tone(debt.from)}>
              <rect x={-wide / 2} y={-13} width={wide} height={26} rx={13} fill="var(--color-background-surface)" stroke="var(--tone)" strokeWidth="1.5" />
              <text textAnchor="middle" y={5} {...stylex.props(s.amountText)}>
                {text}
              </text>
            </g>
          );
        })}
    </svg>
  );
}

// ============= PAGE =============

const CATEGORY_TONE: Record<CategoryId, PersonId> = {beds: 'devon', food: 'josh', travel: 'ines', mountain: 'maya'};
const newExpense = (id: string): Expense => ({...bill(id, '', 0, YOU, 'food', 4), title: ''});

export default function TripExpenseSplitter() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isWide = useMediaQuery('(min-width: 1100px)');
  const [expenses, setExpenses] = useState(EXPENSES);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [draft, setDraft] = useState<Expense | null>(null);
  const [viewer, setViewer] = useState<PersonId>(YOU);
  const [kind, setKind] = useState<CategoryId | null>(null);
  const [view, setView] = useState('ledger');
  const [shape, setShape] = useState('simple');
  const [count, setCount] = useState(1);

  const isNew = draft !== null && !expenses.some(expense => expense.id === draft.id);
  const weightSum = draft ? IDS.reduce((sum, id) => sum + draft.weights[id], 0) : 0;
  const gap = draft?.mode === 'exact' ? draft.cents - weightSum : 0;
  const problem =
    draft === null
      ? null
      : draft.cents <= 0
        ? 'Add an amount'
        : weightSum === 0
          ? 'Pick at least one person'
          : gap !== 0
            ? \`\${money(Math.abs(gap), draft.currency)} \${gap > 0 ? 'left to assign' : 'too much assigned'}\`
            : draft.title.trim() === ''
              ? 'Name this expense'
              : null;
  const isDraftCounted = draft !== null && draft.cents > 0 && weightSum > 0 && gap === 0;

  /** The ledger as it would be if the open expense were saved right now. */
  const live = useMemo(() => {
    if (!draft || !isDraftCounted) return expenses;
    return expenses.some(expense => expense.id === draft.id)
      ? expenses.map(expense => (expense.id === draft.id ? draft : expense))
      : [draft, ...expenses];
  }, [draft, expenses, isDraftCounted]);
  const nets = useMemo(() => netsOf(live, payments), [live, payments]);
  const simple = useMemo(() => fewestPayments(nets), [nets]);
  const direct = useMemo(() => directDebts(live, payments), [live, payments]);
  const total = live.reduce((sum, expense) => sum + inDollars(expense), 0);
  const viewerShare = live.reduce((sum, expense) => sum + sharesOf(expense)[viewer], 0);
  const shown = expenses.filter(expense => kind === null || expense.category === kind);

  const change = (part: Partial<Expense>) => setDraft(old => (old ? {...old, ...part} : old));
  const weigh = (id: PersonId, value: number) =>
    setDraft(old => (old ? {...old, weights: {...old.weights, [id]: Math.max(0, value)}} : old));
  function setMode(mode: SplitMode) {
    setDraft(old => {
      if (!old || old.mode === mode) return old;
      const isIn = (id: PersonId) => old.weights[id] > 0;
      if (mode !== 'exact') {
        return {...old, mode, weights: all(...(IDS.map(id => (isIn(id) ? 1 : 0)) as [number, number, number, number, number]))};
      }
      // Start exact amounts from the current split so they already add up.
      const parts = sharesOf({...old, currency: 'USD'});
      return {...old, mode, weights: parts};
    });
  }
  function save() {
    if (!draft || problem) return;
    const saved = {...draft, title: draft.title.trim()};
    setExpenses(list =>
      list.some(expense => expense.id === saved.id)
        ? list.map(expense => (expense.id === saved.id ? saved : expense))
        : [saved, ...list],
    );
    setKind(null);
    setDraft(null);
  }
  function addNew() {
    setDraft(newExpense(\`new-\${count}\`));
    setCount(value => value + 1);
    setView('ledger');
  }

  // ---- editor ----
  function editor(item: Expense) {
    const shares = sharesOf(item);
    return (
      <form
        key={\`edit-\${item.id}\`}
        aria-label={isNew ? 'New expense' : \`Edit \${item.title}\`}
        onSubmit={event => {
          event.preventDefault();
          save();
        }}
        {...stylex.props(s.editor)}>
        <div {...stylex.props(s.editTop)}>
          <div {...stylex.props(s.editTitle)}>
            <TextInput
              label="What was it for?"
              placeholder="Coffee at the pass"
              size="lg"
              hasAutoFocus
              value={item.title}
              onChange={title => change({title})}
            />
          </div>
          <NumberInput
            label="Amount"
            size="lg"
            min={0}
            step={0.01}
            placeholder="0.00"
            value={item.cents === 0 ? null : item.cents / 100}
            onChange={(value: number | null) => change({cents: Math.round((value ?? 0) * 100)})}
            hasClear
          />
          <SegmentedControl
            label="Currency"
            size="lg"
            layout="fill"
            value={item.currency}
            onChange={value => change({currency: value as Currency})}>
            <SegmentedControlItem value="EUR" label="€" />
            <SegmentedControlItem value="USD" label="$" />
          </SegmentedControl>
        </div>
        <div {...stylex.props(s.editMid)}>
          <div>
            <span {...stylex.props(s.label)}>Who paid?</span>
            <div role="radiogroup" aria-label="Who paid?" {...stylex.props(s.picks)}>
              {IDS.map(id => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={item.payer === id}
                  aria-label={nameOf(id)}
                  onClick={() => change({payer: id})}
                  style={tone(id)}
                  {...stylex.props(s.faceButton, item.payer === id && s.faceOn)}>
                  <Face id={id} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <span {...stylex.props(s.label)}>Kind</span>
            <div role="radiogroup" aria-label="Kind" {...stylex.props(s.picks)}>
              {CATEGORY_IDS.map(id => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={item.category === id}
                  aria-label={CATEGORIES[id].name}
                  onClick={() => change({category: id})}
                  {...stylex.props(s.pick, item.category === id && s.pickOn)}>
                  <Icon icon={CATEGORIES[id].icon} size="md" color="inherit" />
                </button>
              ))}
            </div>
          </div>
          <Selector
            label="Day"
            size="lg"
            options={DAYS.map((label, index) => ({value: String(index), label}))}
            value={String(item.day)}
            onChange={value => change({day: Number(value)})}
          />
        </div>
        <div>
          <div {...stylex.props(s.splitTop)}>
            <span {...stylex.props(s.label)} style={{marginBlockEnd: 0}}>Split</span>
            <SegmentedControl label="Split" size={isPhone ? 'lg' : 'md'} value={item.mode} onChange={value => setMode(value as SplitMode)}>
              <SegmentedControlItem value="equal" label="Equally" />
              <SegmentedControlItem value="shares" label="By shares" />
              <SegmentedControlItem value="exact" label="Exact" />
            </SegmentedControl>
          </div>
          {IDS.map(id => {
            const weight = item.weights[id];
            return (
              <div key={id} {...stylex.props(s.who)}>
                <Face id={id} />
                <span {...stylex.props(weight === 0 && s.whoOut)}>{nameOf(id)}</span>
                {item.mode === 'equal' && (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={weight > 0}
                    aria-label={\`Include \${nameOf(id, false)}\`}
                    onClick={() => weigh(id, weight > 0 ? 0 : 1)}
                    {...stylex.props(s.tick, weight > 0 && s.tickOn)}>
                    {weight > 0 && <Icon icon={CheckIcon} size="sm" color="inherit" strokeWidth={3} />}
                  </button>
                )}
                {item.mode === 'shares' && (
                  <span {...stylex.props(s.stepper)}>
                    <IconButton
                      label={\`Fewer shares for \${nameOf(id, false)}\`}
                      variant="ghost"
                      size={isPhone ? 'lg' : 'sm'}
                      isDisabled={weight === 0}
                      icon={<Icon icon={MinusIcon} size="sm" />}
                      onClick={() => weigh(id, weight - 1)}
                    />
                    <span {...stylex.props(s.stepNum)}>{weight}</span>
                    <IconButton
                      label={\`More shares for \${nameOf(id, false)}\`}
                      variant="ghost"
                      size={isPhone ? 'lg' : 'sm'}
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      onClick={() => weigh(id, weight + 1)}
                    />
                  </span>
                )}
                {item.mode === 'exact' && (
                  <NumberInput
                    label={\`\${nameOf(id)} in \${item.currency === 'EUR' ? 'euros' : 'dollars'}\`}
                    isLabelHidden
                    width={104}
                    size={isPhone ? 'lg' : 'md'}
                    min={0}
                    step={0.01}
                    value={weight / 100}
                    onChange={(value: number) => weigh(id, Math.round(value * 100))}
                  />
                )}
                <span {...stylex.props(s.whoMoney, weight === 0 && s.whoOut)}>{money(shares[id])}</span>
              </div>
            );
          })}
        </div>
        <div {...stylex.props(s.editFoot)}>
          <span aria-live="polite" {...stylex.props(problem ? s.problem : s.sub)}>
            {problem ?? (item.currency === 'EUR' ? \`\${money(inDollars(item))} at \${EURO_RATE}\` : \`Settles in \${simple.length} \${simple.length === 1 ? 'payment' : 'payments'}\`)}
          </span>
          <span {...stylex.props(s.footActions)}>
            {!isNew && (
              <Button
                label="Delete"
                variant="ghost"
                size="lg"
                onClick={() => {
                  setExpenses(list => list.filter(expense => expense.id !== item.id));
                  setDraft(null);
                }}
              />
            )}
            <Button label="Cancel" variant="ghost" size="lg" onClick={() => setDraft(null)} />
            <Button label={isNew ? 'Add' : 'Save'} type="submit" variant="primary" size="lg" isDisabled={problem !== null} />
          </span>
        </div>
      </form>
    );
  }

  // ---- ledger ----
  function expenseRow(expense: Expense) {
    if (draft?.id === expense.id) return editor(draft);
    const share = sharesOf(expense)[viewer];
    const isPayer = expense.payer === viewer;
    const effect = isPayer ? inDollars(expense) - share : -share;
    const word = effect > 0 ? (viewer === YOU ? 'you lent' : 'lent') : effect < 0 ? (viewer === YOU ? 'you owe' : 'owes') : 'not included';
    return (
      <button key={expense.id} type="button" onClick={() => setDraft(expense)} {...stylex.props(s.row)}>
        <span style={tone(CATEGORY_TONE[expense.category])} {...stylex.props(s.tile)}>
          <Icon icon={CATEGORIES[expense.category].icon} size="md" color="inherit" />
        </span>
        <span>
          <span {...stylex.props(s.rowTitle)}>{expense.title}</span>
          <span {...stylex.props(s.sub, s.num)}>
            {nameOf(expense.payer)} paid {money(expense.cents, expense.currency)}
          </span>
        </span>
        <span {...stylex.props(s.rowEnd)}>
          {effect !== 0 && <span {...stylex.props(s.rowMoney, effect > 0 ? s.plus : s.minus)}>{money(Math.abs(effect))}</span>}
          <span {...stylex.props(s.sub)}>{word}</span>
        </span>
      </button>
    );
  }

  const ledger = (
    <div {...stylex.props(s.main)}>
      <div {...stylex.props(s.inner)}>
        <div {...stylex.props(s.summary)}>
          <div>
            <span {...stylex.props(s.total)}>
              {money(total)}
              <span {...stylex.props(s.totalWord)}> spent</span>
            </span>
            <span aria-live="polite" {...stylex.props(s.sub, s.num)}>
              {viewer === YOU ? 'Your' : \`\${personOf(viewer).name}’s\`} share is {money(viewerShare)}
            </span>
          </div>
          <div role="radiogroup" aria-label="Read the ledger as" {...stylex.props(s.faces)}>
            {IDS.map(id => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={viewer === id}
                aria-label={nameOf(id)}
                title={nameOf(id)}
                onClick={() => setViewer(id)}
                style={tone(id)}
                {...stylex.props(s.faceButton, viewer === id && s.faceOn)}>
                <Face id={id} />
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Show one kind" {...stylex.props(s.kinds)}>
          {CATEGORY_IDS.map(id => {
            const spent = live.filter(expense => expense.category === id).reduce((sum, expense) => sum + inDollars(expense), 0);
            return (
              <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(kind === id ? null : id)} {...stylex.props(s.kind, kind === id && s.kindOn)}>
                <Icon icon={CATEGORIES[id].icon} size="md" color="inherit" />
                <span>
                  <span {...stylex.props(s.kindMoney)}>{money(spent)}</span>
                  {CATEGORIES[id].name}
                </span>
              </button>
            );
          })}
        </div>
        {isNew && draft && <div style={{marginBlockStart: 18}}>{editor(draft)}</div>}
        {payments.length > 0 && kind === null && (
          <section>
            <h2 {...stylex.props(s.dayName)}>Paid back</h2>
            {payments.map((payment, index) => (
              <div key={\`\${payment.from}-\${payment.to}-\${index}\`} {...stylex.props(s.row, s.rowStill)}>
                <span {...stylex.props(s.tile)} style={tone('maya')}>
                  <Icon icon={CheckIcon} size="md" color="inherit" />
                </span>
                <span>
                  <span {...stylex.props(s.rowTitle)}>
                    {nameOf(payment.from)} paid {nameOf(payment.to, false)}
                  </span>
                  <span {...stylex.props(s.sub, s.num)}>{money(payment.cents)}</span>
                </span>
                <Button label="Undo" variant="ghost" size="sm" onClick={() => setPayments(list => list.filter((_, place) => place !== index))} />
              </div>
            ))}
          </section>
        )}
        {[4, 3, 2, 1, 0].map(day => {
          const rows = shown.filter(expense => expense.day === day);
          if (rows.length === 0) return null;
          return (
            <section key={day}>
              <h2 {...stylex.props(s.dayName)}>{DAYS[day]}</h2>
              {rows.map(expenseRow)}
            </section>
          );
        })}
        {shown.length === 0 && (
          <div style={{paddingBlock: 32}}>
            <EmptyState
              title={kind ? \`Nothing spent on \${CATEGORIES[kind].name.toLowerCase()}\` : 'No expenses yet'}
              description="Add the first one and the split appears beside it."
              actions={<Button label="Add expense" variant="secondary" onClick={addNew} />}
            />
          </div>
        )}
      </div>
    </div>
  );

  // ---- settle up ----
  const isSimple = shape === 'simple';
  const settle = (
    <div {...stylex.props(s.settle)}>
      <div aria-live="polite" {...stylex.props(s.settleTop)}>
        <h2 {...stylex.props(s.settleTitle)}>
          {simple.length === 0
            ? 'Everyone is even'
            : \`\${simple.length === 1 ? 'One payment settles' : \`\${['', '', 'Two', 'Three', 'Four'][simple.length]} payments settle\`} the trip\`}
        </h2>
        <span {...stylex.props(s.sub)}>
          {isDraftCounted
            ? 'Counting the expense you have open'
            : simple.length === 0
              ? 'Nobody owes anything.'
              : direct.length > simple.length
                ? \`Instead of \${direct.length} separate debts\`
                : 'That is already the fewest possible'}
        </span>
      </div>
      <SegmentedControl label="Debts" layout="fill" size={isPhone ? 'lg' : 'md'} value={shape} onChange={setShape}>
        <SegmentedControlItem value="simple" label="Fewest payments" />
        <SegmentedControlItem value="spent" label="As spent" />
      </SegmentedControl>
      <DebtDrawing debts={isSimple ? simple : direct} nets={nets} hasAmounts={isSimple} viewer={viewer} />
      {(isSimple ? simple : direct).length > 0 && (
        <div {...stylex.props(s.pays)}>
          {(isSimple ? simple : direct).map(debt => (
            <div key={\`\${debt.from}-\${debt.to}\`} {...stylex.props(s.pay)}>
              <span {...stylex.props(s.pair)}>
                <Face id={debt.from} />
                <Face id={debt.to} isLapped />
              </span>
              <span>
                <span {...stylex.props(s.rowTitle, s.num)}>{money(debt.cents)}</span>
                <span {...stylex.props(s.sub)}>
                  {nameOf(debt.from)} {debt.from === YOU ? (isSimple ? 'pay' : 'owe') : isSimple ? 'pays' : 'owes'} {nameOf(debt.to, false)}
                </span>
              </span>
              {isSimple && (
                <Button
                  label="Mark paid"
                  variant="secondary"
                  size={isPhone ? 'lg' : 'md'}
                  isDisabled={isDraftCounted}
                  tooltip={isDraftCounted ? 'Save the open expense first' : undefined}
                  onClick={() => setPayments(list => [...list, debt])}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>Dolomites, hut to hut</Heading>
                <span {...stylex.props(s.sub)}>September 3 to 7, five friends</span>
              </div>
              <Button
                label={isPhone ? 'Add' : 'Add expense'}
                variant="primary"
                size="lg"
                isDisabled={isNew}
                icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                onClick={addNew}
              />
            </div>
            {!isWide && (
              <div style={{marginBlockStart: 12}}>
                <SegmentedControl label="View" layout="fill" size="lg" value={view} onChange={setView}>
                  <SegmentedControlItem value="ledger" label="Expenses" />
                  <SegmentedControlItem value="settle" label={simple.length > 0 ? \`Settle up (\${simple.length})\` : 'Settle up'} />
                </SegmentedControl>
              </div>
            )}
          </LayoutHeader>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={464} padding={0} isScrollable={false} role="complementary" label="Settle up">
              {settle}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Expenses" isScrollable={false}>
            {!isWide && view === 'settle' ? settle : ledger}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};