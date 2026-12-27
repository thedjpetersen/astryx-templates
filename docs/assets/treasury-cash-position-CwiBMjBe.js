var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Treasury Cash Position — a treasurer sees cash across five banks, finds what
 * sits idle, and moves it somewhere that pays before it is needed again.
 *
 * Frame: LayoutHeader (mark, title) | LayoutContent: headline, allocation bar,
 * maturity ladder, accounts | LayoutPanel end 360: the sweep planner.
 *
 * One set of accounts and holdings drives everything. Planning a sweep draws it
 * as a dashed block on the ladder in the week the money comes back. Making the
 * sweep drops the account to what is left, grows the holding, and moves the
 * allocation, the idle total, and the return.
 *
 * Responsive contract:
 * - >=1120px: planner docked right.
 * - <1120px: the planner is a Drawer opened from the header or a row.
 * - <=640px: rows show name, amount, and rate; the ladder labels months only.
 *   Nothing pans sideways.
 *
 * Container policy: bordered panels for allocation, ladder, and accounts.
 *
 * Fixture policy: balances for July 8, 2026 with fixed exchange rates. No
 * clocks or randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {CheckIcon, TriangleAlertIcon, XIcon} from 'lucide-react';

// ============= DATA =============
// All amounts are millions. \`amount\` and \`floor\` are in the account's currency.

type Currency = 'USD' | 'EUR' | 'GBP' | 'JPY';

const FX: Record<Currency, {rate: number; symbol: string; name: string}> = {
  USD: {rate: 1, symbol: '$', name: 'US dollar'},
  EUR: {rate: 1.1, symbol: '€', name: 'Euro'},
  GBP: {rate: 1.3, symbol: '£', name: 'Pound'},
  JPY: {rate: 0.007, symbol: '¥', name: 'Yen'},
};

interface Position {
  id: string;
  name: string;
  bank: string;
  currency: Currency;
  amount: number;
  /** Annual return, percent. */
  rate: number;
  /** The least this account may hold. Accounts only. */
  floor?: number;
  /** Ladder week the money comes back, for holdings with a term. */
  week?: number;
  back?: string;
}

const FUND_ID = 'fund';

const POSITIONS: Position[] = [
  {id: 'operating', name: 'Operating', bank: 'Harbor National', currency: 'USD', amount: 24.6, rate: 0.25, floor: 12},
  {id: 'reserve', name: 'Reserve', bank: 'First Meridian', currency: 'USD', amount: 31.4, rate: 2.1, floor: 8},
  {id: 'europe', name: 'Europe', bank: 'Banque Lutèce', currency: 'EUR', amount: 14.8, rate: 1.4, floor: 6},
  {id: 'uk', name: 'United Kingdom', bank: 'Kestrel Bank', currency: 'GBP', amount: 8.3, rate: 2.6, floor: 4},
  {id: 'japan', name: 'Japan', bank: 'Sakura Trust', currency: 'JPY', amount: 1240, rate: 0.1, floor: 560},
  {id: 'payroll', name: 'Payroll', bank: 'Harbor National', currency: 'USD', amount: 6.2, rate: 0, floor: 6.2},
  {id: FUND_ID, name: 'Money market fund', bank: 'Alder Government Fund', currency: 'USD', amount: 38, rate: 4.92},
  {id: 'bill-jul', name: 'Treasury bill', bank: 'US Treasury', currency: 'USD', amount: 8, rate: 5.01, week: 2, back: 'Jul 23'},
  {id: 'bill-aug', name: 'Treasury bill', bank: 'US Treasury', currency: 'USD', amount: 10, rate: 5.04, week: 4, back: 'Aug 6'},
  {id: 'deposit', name: 'Time deposit', bank: 'Banque Lutèce', currency: 'EUR', amount: 5, rate: 3.4, week: 6, back: 'Aug 20'},
  {id: 'bill-sep', name: 'Treasury bill', bank: 'US Treasury', currency: 'USD', amount: 12, rate: 5.06, week: 8, back: 'Sep 3'},
];

const WEEKS = [
  'Jul 6', 'Jul 13', 'Jul 20', 'Jul 27', 'Aug 3', 'Aug 10', 'Aug 17', 'Aug 24', 'Aug 31',
  'Sep 7', 'Sep 14', 'Sep 21', 'Sep 28', 'Oct 5',
];
/** Cash going out, by ladder week. */
const NEEDS: Record<number, {label: string; amount: number}[]> = {
  1: [{label: 'payroll', amount: 4.1}],
  3: [{label: 'payroll', amount: 4.1}, {label: 'bond interest', amount: 3.8}],
  5: [{label: 'payroll', amount: 4.1}, {label: 'suppliers', amount: 6.5}],
  7: [{label: 'payroll', amount: 4.1}],
  9: [{label: 'payroll', amount: 4.1}],
  10: [{label: 'tax', amount: 9}],
  11: [{label: 'payroll', amount: 4.1}],
  12: [{label: 'dividend', amount: 7.2}],
};

interface Target {
  id: string;
  name: string;
  detail: string;
  rate: number;
  week?: number;
  back?: string;
}

const TARGETS: Target[] = [
  {id: FUND_ID, name: 'Money market fund', detail: 'Back any day', rate: 4.92},
  {id: 'w4', name: '4-week Treasury bill', detail: 'Back August 5', rate: 5.02, week: 4, back: 'Aug 5'},
  {id: 'w8', name: '8-week Treasury bill', detail: 'Back September 2', rate: 5.08, week: 8, back: 'Sep 2'},
  {id: 'w13', name: '13-week Treasury bill', detail: 'Back October 7', rate: 5.11, week: 13, back: 'Oct 7'},
];
/** Most of total cash that may sit in one fund. */
const FUND_LIMIT = 0.35;

type Lens = 'currency' | 'bank' | 'return';

const CURRENCY_ORDER: Currency[] = ['USD', 'EUR', 'GBP', 'JPY'];
const RETURN_BANDS = ['Over 4%', '1% to 4%', 'Under 1%'];

function groupOf(position: Position, lens: Lens): string {
  if (lens === 'currency') return FX[position.currency].name;
  if (lens === 'bank') return position.bank;
  if (position.rate > 4) return RETURN_BANDS[0];
  return position.rate >= 1 ? RETURN_BANDS[1] : RETURN_BANDS[2];
}

function usd(position: Position): number {
  return position.amount * FX[position.currency].rate;
}
function aboveFloor(position: Position): number {
  if (position.floor === undefined) return 0;
  return Math.max(0, (position.amount - position.floor) * FX[position.currency].rate);
}
function sumUsd(positions: Position[]): number {
  return positions.reduce((sum, position) => sum + usd(position), 0);
}
function yearly(positions: Position[]): number {
  return positions.reduce((sum, position) => sum + (usd(position) * position.rate) / 100, 0);
}
function millions(value: number): string {
  // The nudge keeps halves like 171.45 from rounding down.
  return \`$\${(value + 1e-9).toFixed(1)}M\`;
}
function native(currency: Currency, amount: number): string {
  const digits = currency === 'JPY' ? 0 : 1;
  return \`\${FX[currency].symbol}\${amount.toLocaleString('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits})}M\`;
}
function perYear(value: number): string {
  return value >= 1 ? \`$\${value.toFixed(2)}M\` : \`$\${Math.round(value * 1000)}K\`;
}
function needsIn(week: number): number {
  return (NEEDS[week] ?? []).reduce((sum, need) => sum + need.amount, 0);
}

/** Money leaves the account and lands in the fund or in a new bill. */
function applySweep(positions: Position[], fromId: string, target: Target, amount: number, id: string): Position[] {
  const next = positions.map(position => {
    if (position.id === fromId) return {...position, amount: position.amount - amount / FX[position.currency].rate};
    if (position.id === FUND_ID && target.id === FUND_ID) return {...position, amount: position.amount + amount};
    return position;
  });
  if (target.week === undefined) return next;
  return [
    ...next,
    {id, name: 'Treasury bill', bank: 'US Treasury', currency: 'USD', amount, rate: target.rate, week: target.week, back: target.back},
  ];
}

/** Lowest cash on hand in any week, counting accounts and the fund. */
function lowestCash(positions: Position[]): {amount: number; week: number} {
  let cash = sumUsd(positions.filter(position => position.week === undefined));
  let low = {amount: cash, week: 0};
  WEEKS.forEach((_, week) => {
    cash += sumUsd(positions.filter(position => position.week === week)) - needsIn(week);
    if (cash < low.amount) low = {amount: cash, week};
  });
  return low;
}

function largestIdle(positions: Position[]): Position | undefined {
  return positions
    .filter(position => aboveFloor(position) >= 0.1)
    .sort((a, b) => aboveFloor(b) * (5 - b.rate) - aboveFloor(a) * (5 - a.rate))[0];
}
/** Whole tenths, rounded down so the floor always holds. */
function maxSweep(position: Position | undefined): number {
  return position ? Math.floor(aboveFloor(position) * 10 + 0.0001) / 10 : 0;
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';

const brandVars = {
  '--tc-brand': 'light-dark(#A8430F, #F4A574)',
  '--tc-on-brand': 'light-dark(#FFFFFF, #2B1206)',
  '--tc-soft': 'light-dark(#FBEDE4, #3B2A20)',
  '--tc-p1': 'light-dark(#A8430F, #F4A574)',
  '--tc-p2': 'light-dark(#2C5F8A, #7FB4DE)',
  '--tc-p3': 'light-dark(#D39A1B, #E5BC58)',
  '--tc-p4': 'light-dark(#4F8A6B, #86C2A2)',
  '--tc-p5': 'light-dark(#7B5A94, #BC9AD6)',
  '--tc-p6': 'light-dark(#7F8C9B, #8E959F)',
  '--tc-p7': 'light-dark(#C4627A, #E79BAE)',
  '--tc-need': 'light-dark(#8D9BAC, #7A808A)',
  '--tc-good': 'light-dark(#12803C, #5CD68A)',
  '--tc-late': 'light-dark(#B4231F, #FF9A92)',
  '--tc-track': 'light-dark(#DDE4EC, #3F4045)',
} as CSSProperties;

const PALETTE = ['var(--tc-p1)', 'var(--tc-p2)', 'var(--tc-p3)', 'var(--tc-p4)', 'var(--tc-p5)', 'var(--tc-p6)', 'var(--tc-p7)'];

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1120,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    minWidth: 0,
    overflow: 'hidden',
  },
  pad: {padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'}},
  headline: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [COMPACT]: 24},
    lineHeight: {default: '36px', [COMPACT]: '32px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
    textWrap: 'balance',
  },
  brandText: {color: 'var(--tc-brand)'},
  note: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    margin: 0,
    fontVariantNumeric: 'tabular-nums',
  },
  sectionHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-2)',
  },
  sectionTitle: {fontSize: 15, lineHeight: '24px', fontWeight: 600, margin: 0},
  number: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', textAlign: 'end'},

  // ---- allocation ----
  allocation: {display: 'flex', gap: 2, height: 40, marginBlockStart: 'var(--spacing-4)'},
  segment: {
    appearance: 'none',
    minWidth: 6,
    height: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'flex-grow, opacity',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  segmentFirst: {borderStartStartRadius: 'var(--radius-inner)', borderEndStartRadius: 'var(--radius-inner)'},
  segmentLast: {borderStartEndRadius: 'var(--radius-inner)', borderEndEndRadius: 'var(--radius-inner)'},
  dim: {opacity: 0.28},
  keys: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-3)'},
    rowGap: 'var(--spacing-1)',
    marginBlockStart: 'var(--spacing-3)',
  },
  key: {
    appearance: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  keyValue: {color: 'var(--color-text-primary)', fontWeight: 600},
  swatch: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},

  // ---- ladder ----
  ladder: {
    display: 'grid',
    gridTemplateColumns: 'repeat(14, minmax(0, 1fr))',
    marginBlockStart: 'var(--spacing-3)',
  },
  week: {
    appearance: 'none',
    position: 'relative',
    display: 'grid',
    gridTemplateRows: '120px 24px 52px',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  weekOn: {backgroundColor: 'var(--color-background-muted)'},
  weekUp: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 2,
    minWidth: 0,
    paddingInline: '14%',
  },
  weekDown: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    minWidth: 0,
    paddingInline: '14%',
  },
  weekBase: {
    position: 'absolute',
    insetInline: 0,
    top: 120,
    height: 1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  weekValue: {fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap'},
  weekLabel: {
    alignSelf: 'center',
    whiteSpace: 'nowrap',
    display: 'flex',
    justifyContent: 'center',
  },
  block: {
    width: '100%',
    boxSizing: 'border-box',
    borderRadius: 4,
    backgroundColor: 'var(--tc-brand)',
    transitionProperty: 'height',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  blockPlanned: {
    backgroundColor: 'var(--tc-soft)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--tc-brand)',
  },
  blockNeed: {backgroundColor: 'var(--tc-need)'},
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},

  // ---- accounts ----
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '28px minmax(0, 1.1fr) minmax(0, 1fr) 96px 64px 84px 76px',
      [COMPACT]: '28px minmax(0, 1fr) auto',
    },
    columnGap: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    alignItems: 'center',
    minHeight: 56,
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  rowOn: {backgroundColor: 'var(--color-background-muted)'},
  headRow: {
    minHeight: 32,
    borderBlockStartWidth: 0,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  accountsHead: {
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    paddingBlockStart: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-2)',
    minHeight: 28,
  },
  coin: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-primary)',
    fontSize: 14,
    fontWeight: 600,
  },
  name: {display: 'block', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  sub: {
    display: 'block',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  clip: {minWidth: 0},
  wide: {display: {default: 'block', [COMPACT]: 'none'}},
  strong: {fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)'},
  onlyCompact: {display: {default: 'none', [COMPACT]: 'block'}},
  floorBar: {
    position: 'relative',
    display: 'flex',
    gap: 2,
    height: 8,
    marginBlockEnd: 4,
  },
  floorKept: {borderRadius: 3, backgroundColor: 'var(--tc-track)'},
  floorIdle: {borderRadius: 3, backgroundColor: 'var(--tc-brand)'},
  rowAction: {display: {default: 'flex', [COMPACT]: 'none'}, justifyContent: 'flex-end'},

  // ---- planner ----
  planner: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    minHeight: '100%',
    boxSizing: 'border-box',
    padding: 'var(--spacing-5)',
    backgroundColor: 'var(--color-background-surface)',
  },
  plannerHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28},
  gain: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 32,
    lineHeight: '40px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  gainUnit: {fontSize: 15, fontWeight: 400, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  targets: {display: 'flex', flexDirection: 'column', gap: 2, margin: 0, padding: 0, borderWidth: 0, minWidth: 0},
  targetsLabel: {
    padding: 0,
    marginBlockEnd: 4,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  target: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 48,
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-within:has(:focus-visible)': '2px solid var(--color-accent)'},
  },
  targetOn: {backgroundColor: 'var(--tc-soft)'},
  radioInput: {position: 'absolute', opacity: 0, width: 1, height: 1, margin: 0},
  radio: {
    width: 18,
    height: 18,
    borderRadius: 'var(--radius-full)',
    boxShadow: 'inset 0 0 0 1.5px var(--color-data-neutral)',
  },
  radioOn: {boxShadow: 'inset 0 0 0 5.5px var(--tc-brand)'},
  amountHead: {display: 'flex', justifyContent: 'space-between', fontSize: 14, lineHeight: '20px', marginBlockEnd: 6},
  checks: {listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  check: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr)',
    columnGap: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  checkIcon: {display: 'inline-flex', alignItems: 'center', height: 20, color: 'var(--tc-good)'},
  checkBad: {color: 'var(--tc-late)'},
  log: {
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 'auto',
    padding: 0,
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  logItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    minHeight: 40,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
});

// ============= ALLOCATION =============

interface AllocationProps {
  positions: Position[];
  lens: Lens;
  selected: string | null;
  onLens: (lens: Lens) => void;
  onSelect: (group: string) => void;
}

function AllocationBar({positions, lens, selected, onLens, onSelect}: AllocationProps) {
  const total = sumUsd(positions);
  const names =
    lens === 'currency'
      ? CURRENCY_ORDER.map(currency => FX[currency].name)
      : lens === 'return'
        ? RETURN_BANDS
        : [...new Set(POSITIONS.map(position => position.bank))];
  const groups = names
    .map(name => ({name, amount: sumUsd(positions.filter(position => groupOf(position, lens) === name))}))
    .filter(group => group.amount > 0);
  if (lens !== 'return') groups.sort((a, b) => b.amount - a.amount);
  const colorOf = (name: string) => PALETTE[names.indexOf(name) % PALETTE.length];
  return (
    <section aria-label="Allocation" {...stylex.props(s.panel, s.pad)}>
      <div {...stylex.props(s.sectionHead)}>
        <h2 {...stylex.props(s.sectionTitle)}>Where it sits</h2>
        <SegmentedControl value={lens} onChange={value => onLens(value as Lens)} label="Group cash by" size="sm">
          <SegmentedControlItem value="return" label="Return" />
          <SegmentedControlItem value="currency" label="Currency" />
          <SegmentedControlItem value="bank" label="Bank" />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.allocation)}>
        {groups.map((group, i) => (
          <button
            key={group.name}
            type="button"
            aria-pressed={selected === group.name}
            aria-label={\`\${group.name}, \${millions(group.amount)}\`}
            onClick={() => onSelect(group.name)}
            style={{flexGrow: group.amount, flexBasis: 0, backgroundColor: colorOf(group.name)}}
            {...stylex.props(
              s.segment,
              i === 0 && s.segmentFirst,
              i === groups.length - 1 && s.segmentLast,
              selected !== null && selected !== group.name && s.dim,
            )}
          />
        ))}
      </div>
      <div {...stylex.props(s.keys)}>
        {groups.map(group => (
          <button key={group.name} type="button" onClick={() => onSelect(group.name)} {...stylex.props(s.key)}>
            <span style={{backgroundColor: colorOf(group.name)}} {...stylex.props(s.swatch)} />
            {group.name}
            <span {...stylex.props(s.keyValue)}>{Math.round((group.amount / total) * 100)}%</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ============= LADDER =============

interface LadderProps {
  positions: Position[];
  planned: {week: number; amount: number} | null;
  isCompact: boolean;
}

/** Money coming back above the weeks, money due below, on one scale. */
function MaturityLadder({positions, planned, isCompact}: LadderProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const weeks = WEEKS.map((label, week) => {
    const blocks = positions.filter(position => position.week === week);
    const plan = planned && planned.week === week ? planned.amount : 0;
    return {label, blocks, plan, up: sumUsd(blocks) + plan, down: needsIn(week)};
  });
  const peakUp = Math.max(1, ...weeks.map(week => week.up));
  const peakDown = Math.max(...weeks.map(week => week.down));
  const scale = Math.min(94 / peakUp, 50 / peakDown);
  const active = hovered ?? picked;
  const shown = active === null ? null : weeks[active];
  const due = active === null ? [] : (NEEDS[active] ?? []);
  return (
    <section aria-label="Maturity ladder" {...stylex.props(s.panel, s.pad)}>
      <div {...stylex.props(s.sectionHead)}>
        <h2 {...stylex.props(s.sectionTitle)}>When it comes back</h2>
        <div {...stylex.props(s.legend)}>
          {shown ? (
            <span role="status">
              Week of {shown.label}: {shown.up > 0 ? \`\${millions(shown.up)} back\` : 'nothing back'}
              {', '}
              {due.length === 0
                ? 'nothing due'
                : due.map(need => \`\${millions(need.amount)} \${need.label}\`).join(', ')}
            </span>
          ) : (
            <>
              <span {...stylex.props(s.legendItem)}>
                <span {...stylex.props(s.swatch, s.block)} style={{width: 10}} />
                Coming back
              </span>
              {planned && (
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch, s.block, s.blockPlanned)} style={{width: 10}} />
                  This plan
                </span>
              )}
              <span {...stylex.props(s.legendItem)}>
                <span {...stylex.props(s.swatch, s.block, s.blockNeed)} style={{width: 10}} />
                Due
              </span>
            </>
          )}
        </div>
      </div>
      <div onPointerLeave={() => setHovered(null)} {...stylex.props(s.ladder)}>
        {weeks.map((week, i) => {
          const month = week.label.slice(0, 3);
          const isNewMonth = i === 0 || WEEKS[i - 1].slice(0, 3) !== month;
          return (
            <button
              key={week.label}
              type="button"
              aria-pressed={picked === i}
              aria-label={\`Week of \${week.label}, \${millions(week.up)} back, \${millions(week.down)} due\`}
              onPointerEnter={event => {
                if (event.pointerType === 'mouse') setHovered(i);
              }}
              onClick={() => setPicked(picked === i ? null : i)}
              {...stylex.props(s.week, picked === i && s.weekOn)}>
              <span {...stylex.props(s.weekUp)}>
                {week.up > 0 && <span {...stylex.props(s.weekValue)}>{isCompact ? Number(week.up.toFixed(1)) : millions(week.up)}</span>}
                {week.plan > 0 && (
                  <span style={{height: week.plan * scale}} {...stylex.props(s.block, s.blockPlanned)} />
                )}
                {week.blocks.map(block => (
                  <span key={block.id} style={{height: usd(block) * scale}} {...stylex.props(s.block)} />
                ))}
              </span>
              <span {...stylex.props(s.weekBase)} />
              <span {...stylex.props(s.weekLabel)}>{isCompact ? (isNewMonth ? month : '') : week.label}</span>
              <span {...stylex.props(s.weekDown)}>
                {(NEEDS[i] ?? []).map(need => (
                  <span key={need.label} style={{height: need.amount * scale}} {...stylex.props(s.block, s.blockNeed)} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ============= PLANNER =============

interface Plan {
  fromId: string | undefined;
  targetId: string;
  amount: number;
}

interface PlannerProps {
  positions: Position[];
  plan: Plan;
  log: {id: string; text: string}[];
  onPlan: (patch: Partial<Plan>) => void;
  onFrom: (id: string) => void;
  onSweep: () => void;
  onUndo: () => void;
  onClose?: () => void;
}

function SweepPlanner({positions, plan, log, onPlan, onFrom, onSweep, onUndo, onClose}: PlannerProps) {
  const sources = positions.filter(position => aboveFloor(position) >= 0.1);
  const from = positions.find(position => position.id === plan.fromId);
  const target = TARGETS.find(item => item.id === plan.targetId) ?? TARGETS[0];
  const max = maxSweep(from);
  const total = sumUsd(positions);
  const header = (
    <div {...stylex.props(s.plannerHead)}>
      <h2 {...stylex.props(s.sectionTitle)}>Plan a sweep</h2>
      {onClose && (
        <IconButton label="Close" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      )}
    </div>
  );
  const history = log.length > 0 && (
    <ul aria-label="Sweeps made today" {...stylex.props(s.log)}>
      {log.map((entry, i) => (
        <li key={entry.id} {...stylex.props(s.logItem)}>
          {entry.text}
          {i === 0 && <Button label="Undo" size="sm" variant="ghost" onClick={onUndo} />}
        </li>
      ))}
    </ul>
  );

  if (!from || max <= 0) {
    return (
      <div {...stylex.props(s.planner)}>
        {header}
        <EmptyState
          isCompact
          headingLevel={3}
          title="Nothing sits idle"
          description="Every account is at its floor."
          icon={<Icon icon={CheckIcon} size="lg" color="success" />}
        />
        {history}
      </div>
    );
  }

  const next = applySweep(positions, from.id, target, plan.amount, 'plan');
  const gain = yearly(next) - yearly(positions);
  const low = lowestCash(next);
  const left = from.amount - plan.amount / FX[from.currency].rate;
  const fundShare = sumUsd(next.filter(position => position.id === FUND_ID)) / total;
  const isShort = low.amount < 0;
  const isOverLimit = target.id === FUND_ID && fundShare > FUND_LIMIT;
  const before = (yearly(positions) / total) * 100;
  const after = (yearly(next) / total) * 100;

  return (
    <div {...stylex.props(s.planner)}>
      {header}
      <div aria-live="polite">
        <div {...stylex.props(s.gain)}>
          +{perYear(gain)} <span {...stylex.props(s.gainUnit)}>a year</span>
        </div>
        <p {...stylex.props(s.note)}>
          Your return goes from {before.toFixed(2)}% to {after.toFixed(2)}%.
        </p>
      </div>
      <Selector
        label="From"
        width="100%"
        value={from.id}
        onChange={onFrom}
        options={sources.map(position => ({
          value: position.id,
          label: \`\${position.name}, \${millions(maxSweep(position))} idle\`,
        }))}
      />
      <div>
        <div aria-hidden="true" {...stylex.props(s.amountHead)}>
          <span {...stylex.props(s.soft)}>Amount</span>
          <span {...stylex.props(s.strong, s.number)}>{millions(plan.amount)}</span>
        </div>
        <Slider
          label="Amount"
          isLabelHidden
          valueDisplay="none"
          width="100%"
          min={0}
          max={max}
          step={0.1}
          value={plan.amount}
          formatValue={value => millions(value)}
          onChange={(value: number) => onPlan({amount: Math.round(value * 10) / 10})}
        />
      </div>
      <fieldset {...stylex.props(s.targets)}>
        <legend {...stylex.props(s.targetsLabel)}>Into</legend>
        {TARGETS.map(item => {
          const isOn = item.id === target.id;
          return (
            <label key={item.id} {...stylex.props(s.target, isOn && s.targetOn)}>
              <input
                type="radio"
                name="sweep-target"
                checked={isOn}
                onChange={() => onPlan({targetId: item.id})}
                {...stylex.props(s.radioInput)}
              />
              <span {...stylex.props(s.radio, isOn && s.radioOn)} />
              <span>
                <span {...stylex.props(s.name)}>{item.name}</span>
                <span {...stylex.props(s.sub)}>{item.detail}</span>
              </span>
              <span {...stylex.props(s.strong, s.number)}>{item.rate.toFixed(2)}%</span>
            </label>
          );
        })}
      </fieldset>
      <ul {...stylex.props(s.checks)}>
        <li {...stylex.props(s.check)}>
          <span {...stylex.props(s.checkIcon)}>
            <Icon icon={CheckIcon} size="sm" color="inherit" />
          </span>
          {from.name} keeps {native(from.currency, left)}, floor {native(from.currency, from.floor ?? 0)}
        </li>
        <li {...stylex.props(s.check, isShort && s.checkBad)}>
          <span {...stylex.props(s.checkIcon, isShort && s.checkBad)}>
            <Icon icon={isShort ? TriangleAlertIcon : CheckIcon} size="sm" color="inherit" />
          </span>
          {isShort
            ? \`Cash runs out the week of \${WEEKS[low.week]}\`
            : \`Every payment is covered. Cash is lowest the week of \${WEEKS[low.week]}, at \${millions(low.amount)}\`}
        </li>
        {isOverLimit && (
          <li {...stylex.props(s.check, s.checkBad)}>
            <span {...stylex.props(s.checkIcon, s.checkBad)}>
              <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
            </span>
            The fund would hold {Math.round(fundShare * 100)}% of cash. The limit is {FUND_LIMIT * 100}%
          </li>
        )}
      </ul>
      <Button
        label={\`Sweep \${millions(plan.amount)}\`}
        variant="primary"
        size="lg"
        width="100%"
        isDisabled={plan.amount <= 0 || isOverLimit || isShort}
        onClick={onSweep}
      />
      {history}
    </div>
  );
}

// ============= PAGE =============

function planFor(position: Position | undefined, targetId: string): Plan {
  return {fromId: position?.id, targetId, amount: maxSweep(position)};
}

interface LogEntry {
  id: string;
  text: string;
  before: Position[];
}

export default function TreasuryCashPosition() {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const isDocked = useMediaQuery('(min-width: 1120px)');
  const [positions, setPositions] = useState(POSITIONS);
  const [lens, setLens] = useState<Lens>('return');
  const [group, setGroup] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan>(planFor(POSITIONS[0], 'w8'));
  const [log, setLog] = useState<LogEntry[]>([]);
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);

  const total = sumUsd(positions);
  const idle = positions.reduce((sum, position) => sum + maxSweep(position), 0);
  const earned = yearly(positions);
  const target = TARGETS.find(item => item.id === plan.targetId) ?? TARGETS[0];
  const isPlanning = (isDocked || isPlannerOpen) && plan.fromId !== undefined && plan.amount > 0;
  const planned = isPlanning && target.week !== undefined ? {week: target.week, amount: plan.amount} : null;
  // Accounts first, then the fund, then holdings in the order they come back.
  const rows = positions
    .filter(position => group === null || groupOf(position, lens) === group)
    .sort((a, b) => (a.week ?? -1) - (b.week ?? -1));

  const choose = (id: string) => {
    setPlan(planFor(positions.find(position => position.id === id), plan.targetId));
    setIsPlannerOpen(true);
  };
  const sweep = () => {
    const from = positions.find(position => position.id === plan.fromId);
    if (!from) return;
    const id = \`sweep-\${log.length + 1}\`;
    const next = applySweep(positions, from.id, target, plan.amount, id);
    setLog([
      {id, text: \`\${millions(plan.amount)} from \${from.name} at \${target.rate.toFixed(2)}%\`, before: positions},
      ...log,
    ]);
    setPositions(next);
    setPlan(planFor(largestIdle(next), plan.targetId));
  };
  const undo = () => {
    const [last, ...rest] = log;
    if (!last) return;
    setPositions(last.before);
    setLog(rest);
    setPlan(planFor(largestIdle(last.before), plan.targetId));
  };

  const planner = (
    <SweepPlanner
      positions={positions}
      plan={plan}
      log={log}
      onPlan={patch => setPlan(current => ({...current, ...patch}))}
      onFrom={choose}
      onSweep={sweep}
      onUndo={undo}
      onClose={isDocked ? undefined : () => setIsPlannerOpen(false)}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--tc-brand)" />
                <g fill="var(--tc-on-brand)">
                  <path d="M14 6l8 4.5H6z" />
                  <rect x="7.5" y="12" width="2.6" height="6.5" rx="0.6" />
                  <rect x="12.7" y="12" width="2.6" height="6.5" rx="0.6" />
                  <rect x="17.9" y="12" width="2.6" height="6.5" rx="0.6" />
                  <rect x="6" y="20" width="16" height="2.2" rx="0.8" />
                </g>
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  {isCompact ? 'Cash' : 'Cash position'}
                </Heading>
              </div>
              {isDocked ? (
                <span {...stylex.props(s.note)}>July 8, 2026</span>
              ) : (
                <Button label="Plan a sweep" variant="primary" size="sm" onClick={() => setIsPlannerOpen(true)} />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <div>
                <h2 {...stylex.props(s.headline)}>
                  {millions(total)} in cash
                  {idle >= 0.1 && (
                    <>
                      , <span {...stylex.props(s.brandText)}>{millions(idle)} of it idle</span>
                    </>
                  )}
                </h2>
                <p {...stylex.props(s.note)}>
                  It earns {perYear(earned)} a year, a {((earned / total) * 100).toFixed(2)}% return.
                </p>
              </div>

              <AllocationBar
                positions={positions}
                lens={lens}
                selected={group}
                onLens={next => {
                  setLens(next);
                  setGroup(null);
                }}
                onSelect={next => setGroup(group === next ? null : next)}
              />

              <MaturityLadder positions={positions} planned={planned} isCompact={isCompact} />

              <section aria-label="Accounts" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.sectionHead, s.accountsHead)}>
                  <h2 {...stylex.props(s.sectionTitle)}>{group ?? 'Accounts and holdings'}</h2>
                  {group && <Button label="Show all" size="sm" variant="ghost" onClick={() => setGroup(null)} />}
                </div>
                {!isCompact && (
                  <div aria-hidden="true" {...stylex.props(s.row, s.headRow)}>
                    <span />
                    <span>Name</span>
                    <span>Free to move</span>
                    <span {...stylex.props(s.number)}>Balance</span>
                    <span {...stylex.props(s.number)}>Return</span>
                    <span {...stylex.props(s.number)}>In dollars</span>
                    <span />
                  </div>
                )}
                {rows.map(position => {
                  const above = maxSweep(position);
                  const isSource = isDocked && position.id === plan.fromId;
                  const kept = usd(position) - above;
                  return (
                    <div key={position.id} {...stylex.props(s.row, isSource && s.rowOn)}>
                      <span aria-hidden="true" {...stylex.props(s.coin)}>
                        {FX[position.currency].symbol}
                      </span>
                      <span {...stylex.props(s.clip)}>
                        <span {...stylex.props(s.name)}>{position.name}</span>
                        <span {...stylex.props(s.sub)}>
                          {isCompact && above >= 0.1 ? \`\${millions(above)} idle\` : position.bank}
                        </span>
                      </span>
                      <span {...stylex.props(s.wide)}>
                        {position.floor === undefined ? (
                          <span {...stylex.props(s.soft)}>{position.back ? \`Back \${position.back}\` : 'Back any day'}</span>
                        ) : (
                          <>
                            <span {...stylex.props(s.floorBar)}>
                              <span style={{flexGrow: kept, flexBasis: 0}} {...stylex.props(s.floorKept)} />
                              {above >= 0.1 && (
                                <span style={{flexGrow: above, flexBasis: 0}} {...stylex.props(s.floorIdle)} />
                              )}
                            </span>
                            <span {...stylex.props(s.sub)}>
                              {above >= 0.1 ? \`\${millions(above)} idle\` : 'At its floor'}
                            </span>
                          </>
                        )}
                      </span>
                      <span {...stylex.props(s.wide, s.number, s.soft)}>{native(position.currency, position.amount)}</span>
                      <span {...stylex.props(s.wide, s.number)}>{position.rate.toFixed(2)}%</span>
                      <span {...stylex.props(s.number)}>
                        <span {...stylex.props(s.strong)}>{millions(usd(position))}</span>
                        <span {...stylex.props(s.sub, s.onlyCompact)}>{position.rate.toFixed(2)}%</span>
                      </span>
                      <span {...stylex.props(s.rowAction)}>
                        {above >= 0.1 && !isSource && (
                          <Button
                            label={\`Sweep from \${position.name}\`}
                            size="sm"
                            variant="secondary"
                            onClick={() => choose(position.id)}>
                            Sweep
                          </Button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={360} padding={0} hasDivider label="Plan a sweep">
              {planner}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isPlannerOpen} onOpenChange={setIsPlannerOpen} label="Plan a sweep" width={400} padding={0}>
          {planner}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};