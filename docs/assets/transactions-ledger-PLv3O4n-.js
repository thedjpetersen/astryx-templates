var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Transactions Ledger — a small company's operating account for June: sort the
 * payments, match them to the bank statement, and close the month.
 *
 * Frame: LayoutHeader (mark, account, search) | LayoutContent: balance, daily
 * cash flow, ledger | LayoutFooter: the running match against the statement.
 *
 * One transaction list drives everything. Categories and memos are edited in
 * the row. Ticking a row matches it to the statement and moves the difference
 * in the footer toward zero, which is when June can be closed. Choosing a day
 * in the cash flow bars filters the ledger to it.
 *
 * Responsive contract:
 * - >=1024px: all columns.
 * - <1024px: the balance column goes; it stays in the detail drawer.
 * - <=640px: rows show name, date, category, and amount; category and memo are
 *   edited in the drawer. The footer stacks. Nothing pans sideways.
 *
 * Container policy: one bordered panel for cash flow, one for the ledger.
 *
 * Fixture policy: fixed June 2026 transactions in cents. No clocks or
 * randomness.
 */

import {useMemo, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, FileTextIcon, PaperclipIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= DATA =============

type CategoryId =
  | 'sales' | 'payroll' | 'inventory' | 'shipping' | 'marketing' | 'software'
  | 'rent' | 'taxes' | 'insurance' | 'transfer' | 'fees' | 'none';

const CATEGORIES: {id: CategoryId; label: string; tone: string}[] = [
  {id: 'sales', label: 'Sales', tone: 'green'},
  {id: 'payroll', label: 'Payroll', tone: 'purple'},
  {id: 'inventory', label: 'Inventory', tone: 'orange'},
  {id: 'shipping', label: 'Shipping', tone: 'cyan'},
  {id: 'marketing', label: 'Marketing', tone: 'pink'},
  {id: 'software', label: 'Software', tone: 'blue'},
  {id: 'rent', label: 'Rent', tone: 'teal'},
  {id: 'taxes', label: 'Taxes', tone: 'red'},
  {id: 'insurance', label: 'Insurance', tone: 'yellow'},
  {id: 'transfer', label: 'Transfer', tone: 'gray'},
  {id: 'fees', label: 'Bank fees', tone: 'gray'},
];
const UNSORTED = {id: 'none' as CategoryId, label: 'Add category', tone: 'gray'};

interface Transaction {
  id: string;
  /** Day of June. 31 stands for July 1, which has not posted yet. */
  day: number;
  name: string;
  memo: string;
  category: CategoryId;
  cents: number;
  method: string;
  hasReceipt: boolean;
  isMatched: boolean;
  isPending?: boolean;
}

const OPENING = 61248015;
const DAYS = 30;

type Seed = [number, string, string, CategoryId, number, string, boolean, boolean];

// Day, name, memo, category, cents, method, receipt, matched. Oldest first.
const SEEDS: Seed[] = [
  [1, 'Halden Properties', 'June rent, Unit 4', 'rent', -1420000, 'ACH', true, true],
  [1, 'Paylane', 'Card sales, May 29 to 31', 'sales', 3821460, 'ACH', false, true],
  [2, 'Cloudline Hosting', 'May servers', 'software', -641822, 'Card 0291', true, true],
  [2, 'Loomwork', 'Design seats', 'software', -54000, 'Card 0291', true, true],
  [3, 'Paylane', 'Card sales, June 1 to 2', 'sales', 2290415, 'ACH', false, true],
  [3, 'Parcelway', 'Weekly shipping', 'shipping', -128436, 'Card 0318', true, true],
  [4, 'Orchard Textiles', 'Canvas, order 2207', 'inventory', -4865000, 'Wire', true, true],
  [5, 'Paylane', 'Card sales, June 3 to 4', 'sales', 3112048, 'ACH', false, true],
  [5, 'Adreach', 'Summer launch', 'marketing', -980000, 'Card 0291', true, true],
  [8, 'Paylane', 'Card sales, June 5 to 7', 'sales', 4187302, 'ACH', false, true],
  [9, 'Parcelway', 'Weekly shipping', 'shipping', -214077, 'Card 0318', true, true],
  [10, 'Northfield Market', 'Wholesale, invoice 1184', 'sales', 6450000, 'Wire', true, true],
  [11, 'Paylane', 'Card sales, June 8 to 10', 'sales', 2841190, 'ACH', false, true],
  [12, 'Payroll', 'June 1 to 12, 31 people', 'payroll', -8421640, 'ACH', true, true],
  [12, 'Payroll taxes', 'June 1 to 12', 'taxes', -2187012, 'ACH', true, true],
  [15, 'Paylane', 'Card sales, June 11 to 14', 'sales', 4420833, 'ACH', false, true],
  [15, 'Harbor Freight Lines', 'Container 88-214', 'shipping', -792500, 'Wire', true, true],
  [16, 'Adreach', 'Summer launch', 'marketing', -1125000, 'Card 0291', true, true],
  [17, 'State income tax', 'Second quarter', 'taxes', -1840000, 'ACH', true, true],
  [17, 'Paylane', 'Card sales, June 15 to 16', 'sales', 1987741, 'ACH', false, true],
  [18, 'Orchard Textiles', 'Lining, order 2231', 'inventory', -3630000, 'Wire', true, true],
  [18, 'Check 1048', '', 'none', -325000, 'Check', false, false],
  [19, 'Paylane', 'Card sales, June 17 to 18', 'sales', 3369027, 'ACH', false, true],
  [22, 'Cedar & Co', 'Refund, invoice 1171', 'sales', -118650, 'ACH', true, true],
  [23, 'Paylane', 'Card sales, June 19 to 22', 'sales', 4705066, 'ACH', false, true],
  [24, 'Meridian Insurance', 'Warehouse policy', 'insurance', -486000, 'ACH', true, true],
  [25, 'Bluefin Grocers', 'Wholesale, invoice 1190', 'sales', 5230000, 'Wire', true, false],
  [26, 'Payroll', 'June 13 to 26, 31 people', 'payroll', -8510495, 'ACH', true, false],
  [26, 'Payroll taxes', 'June 13 to 26', 'taxes', -2201348, 'ACH', true, false],
  [26, 'Paylane', 'Card sales, June 23 to 25', 'sales', 3055612, 'ACH', false, false],
  [29, 'Parcelway', 'Weekly shipping', 'shipping', -196208, 'Card 0318', false, false],
  [29, 'Reserve account', '', 'none', 2500000, 'Transfer', false, false],
  [30, 'Paylane', 'Card sales, June 26 to 29', 'sales', 3611874, 'ACH', false, false],
  [30, 'Wire fees', '', 'none', -6000, 'Bank', false, false],
];

const POSTED: Transaction[] = SEEDS.map(([day, name, memo, category, cents, method, hasReceipt, isMatched], i) => ({
  id: \`t\${i + 1}\`, day, name, memo, category, cents, method, hasReceipt, isMatched,
}));
const PENDING: Transaction[] = [
  {id: 'p1', day: 31, name: 'Paylane', memo: 'Card sales, June 30', category: 'sales', cents: 2487000, method: 'ACH', hasReceipt: false, isMatched: false, isPending: true},
  {id: 'p2', day: 31, name: 'Cloudline Hosting', memo: 'June servers', category: 'software', cents: -650291, method: 'Card 0291', hasReceipt: false, isMatched: false, isPending: true},
];
const FIRST_LIST = [...POSTED, ...PENDING];

/** Balance after each posted transaction. */
const BALANCES: Record<string, number> = {};
const CLOSING = POSTED.reduce((balance, item) => {
  BALANCES[item.id] = balance + item.cents;
  return balance + item.cents;
}, OPENING);

const FLOW = Array.from({length: DAYS}, (_, i) => {
  const items = POSTED.filter(item => item.day === i + 1);
  return {
    day: i + 1,
    moneyIn: items.reduce((sum, item) => sum + Math.max(0, item.cents), 0),
    moneyOut: items.reduce((sum, item) => sum + Math.max(0, -item.cents), 0),
  };
});
/** One scale for both directions, so a dollar in is as tall as a dollar out. */
const PX_PER_CENT = Math.min(
  42 / Math.max(...FLOW.map(day => day.moneyIn)),
  68 / Math.max(...FLOW.map(day => day.moneyOut)),
);

function plain(cents: number): string {
  return (Math.abs(cents) / 100).toLocaleString('en-US', {style: 'currency', currency: 'USD'});
}
function signedMoney(cents: number): string {
  return \`\${cents < 0 ? '−' : '+'}\${plain(cents)}\`;
}
function rounded(cents: number): string {
  return \`$\${Math.round(cents / 100).toLocaleString('en-US')}\`;
}
function dayName(day: number): string {
  return day > DAYS ? 'Jul 1' : \`Jun \${day}\`;
}
function categoryOf(id: CategoryId) {
  return CATEGORIES.find(item => item.id === id) ?? UNSORTED;
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const NARROW = '@media (max-width: 1023px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';

const brandVars = {
  '--tl-brand': 'light-dark(#2F5D50, #8CCBB8)',
  '--tl-on-brand': 'light-dark(#FFFFFF, #0D211B)',
  '--tl-in': 'light-dark(#12803C, #5CD68A)',
  '--tl-in-bar': 'light-dark(#3BA974, #46B67F)',
  '--tl-out-bar': 'light-dark(#8D9BAC, #7A808A)',
  '--tl-unsorted': 'light-dark(#8A4B00, #F5B83D)',
  '--tl-track': 'light-dark(#DDE4EC, #3F4045)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  search: {width: {default: 260, [COMPACT]: 150}},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1280,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  number: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', textAlign: 'end'},

  // ---- balance and flow ----
  top: {
    display: 'grid',
    gridTemplateColumns: {default: '300px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-8)',
    rowGap: 'var(--spacing-4)',
    alignItems: 'end',
  },
  balance: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 36, [COMPACT]: 32},
    lineHeight: '44px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  cents: {color: 'var(--color-text-secondary)', fontSize: '0.62em', letterSpacing: 0},
  totals: {display: 'flex', gap: 'var(--spacing-6)', marginBlockStart: 'var(--spacing-4)'},
  totalLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  key: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  keyIn: {backgroundColor: 'var(--tl-in-bar)'},
  keyOut: {backgroundColor: 'var(--tl-out-bar)'},
  totalValue: {fontSize: 17, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  flowReadout: {
    fontSize: 13,
    lineHeight: '20px',
    minHeight: 20,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    textAlign: {default: 'end', [NARROW]: 'start'},
  },
  flow: {display: 'grid', gridTemplateColumns: 'repeat(30, minmax(0, 1fr))'},
  flowDay: {
    appearance: 'none',
    position: 'relative',
    display: 'grid',
    gridTemplateRows: '44px 70px',
    justifyItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  flowOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  flowIn: {
    alignSelf: 'end',
    width: '62%',
    maxWidth: 16,
    borderStartStartRadius: 4,
    borderStartEndRadius: 4,
    backgroundColor: 'var(--tl-in-bar)',
    transitionProperty: 'opacity',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  flowOut: {
    alignSelf: 'start',
    width: '62%',
    maxWidth: 16,
    borderEndStartRadius: 4,
    borderEndEndRadius: 4,
    backgroundColor: 'var(--tl-out-bar)',
    transitionProperty: 'opacity',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  flowDim: {opacity: 0.3},
  flowBase: {
    position: 'absolute',
    insetInline: 0,
    top: 44,
    height: 1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  flowAxis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(30, minmax(0, 1fr))',
    marginBlockStart: 4,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  flowTick: {whiteSpace: 'nowrap', width: 0, justifySelf: 'center', display: 'flex', justifyContent: 'center'},

  // ---- ledger ----
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingInline: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    paddingBlock: 'var(--spacing-3)',
  },
  toolbarEnd: {marginInlineStart: {default: 'auto', [COMPACT]: -8}, display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '20px 52px minmax(0, 1.1fr) minmax(0, 1.2fr) 148px 16px 124px 124px',
      [NARROW]: '20px 52px minmax(0, 1.1fr) minmax(0, 1fr) 148px 16px 116px',
      [COMPACT]: '20px minmax(0, 1fr) auto',
    },
    columnGap: {default: 'var(--spacing-3)', [COMPACT]: 'var(--spacing-3)'},
    alignItems: 'center',
    minHeight: {default: 44, [COMPACT]: 56},
    paddingInline: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
  },
  headRow: {
    minHeight: 36,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    backgroundColor: 'transparent',
  },
  wide: {display: {default: 'block', [COMPACT]: 'none'}},
  widest: {display: {default: 'block', [NARROW]: 'none'}},
  date: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  party: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minWidth: 0,
    minHeight: {default: 32, [COMPACT]: 48},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    flexShrink: 0,
    borderRadius: 'var(--radius-inner)',
    fontSize: 13,
    fontWeight: 600,
  },
  partyText: {minWidth: 0},
  partyName: {
    display: 'block',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textDecorationLine: {default: 'none', [HOVER]: {':is(button:hover *)': 'underline'}},
    textUnderlineOffset: 3,
  },
  partySub: {
    display: {default: 'none', [COMPACT]: 'block'},
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  unsortedText: {color: 'var(--tl-unsorted)'},
  memoButton: {
    appearance: 'none',
    display: 'block',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    height: 30,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    cursor: 'text',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  memoEmpty: {color: 'var(--color-text-disabled)'},
  memoInput: {
    width: 'calc(100% + 16px)',
    marginInline: -8,
    height: 30,
    paddingInline: 8,
    paddingBlock: 0,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    boxShadow: 'inset 0 0 0 2px var(--tl-brand)',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    outline: 'none',
  },
  category: {
    appearance: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    height: 28,
    marginInlineStart: -8,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    whiteSpace: 'nowrap',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  categoryNone: {color: 'var(--tl-unsorted)', fontWeight: 500},
  dot: {width: 8, height: 8, borderRadius: 'var(--radius-full)', flexShrink: 0},
  dotNone: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px currentColor'},
  receipt: {color: 'var(--color-text-secondary)', display: {default: 'grid', [COMPACT]: 'none'}, placeItems: 'center'},
  amount: {fontWeight: 500},
  amountIn: {color: 'var(--tl-in)'},
  dim: {color: 'var(--color-text-secondary)'},
  pendingDot: {
    width: 10,
    height: 10,
    margin: 5,
    borderRadius: 'var(--radius-full)',
    boxShadow: 'inset 0 0 0 1.5px var(--color-data-neutral)',
  },
  chip: {display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 13, fontWeight: 500, paddingInlineStart: 4},
  empty: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    paddingBlock: 'var(--spacing-6)',
  },

  // ---- match bar ----
  match: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto auto auto auto', [COMPACT]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-3)'},
    rowGap: 'var(--spacing-2)',
    maxWidth: 1248,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 'var(--spacing-2)', [COMPACT]: 0},
  },
  matchText: {fontSize: 14, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  matchTrack: {
    height: 6,
    marginBlockStart: 6,
    maxWidth: 360,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--tl-track)',
    overflow: 'hidden',
  },
  matchFill: {
    height: '100%',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--tl-brand)',
    transitionProperty: 'width',
    transitionDuration: {default: '280ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  figure: {display: {default: 'block', [COMPACT]: 'none'}, textAlign: 'end'},
  figureAlways: {display: 'block'},
  figureLabel: {display: 'block', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  figureValue: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  balanced: {color: 'var(--tl-in)'},
  matchAction: {gridColumn: {default: 'auto', [COMPACT]: '1 / -1'}, display: 'grid'},

  // ---- detail drawer ----
  detail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', padding: 'var(--spacing-5)'},
  detailHead: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  detailName: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600, marginInlineEnd: 'auto', minWidth: 0},
  detailAmount: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 32,
    lineHeight: '40px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  facts: {margin: 0},
  fact: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-4)',
    paddingBlock: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, fontVariantNumeric: 'tabular-nums'},
  receiptCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 56,
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    fontSize: 14,
    lineHeight: '20px',
  },
  receiptHas: {backgroundColor: 'var(--color-background-muted)'},
  receiptNone: {borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)'},
  receiptText: {marginInlineEnd: 'auto', color: 'var(--color-text-secondary)'},
  receiptName: {color: 'var(--color-text-primary)'},
});

function toneTile(tone: string): CSSProperties {
  return {backgroundColor: \`var(--color-background-\${tone})\`, color: \`var(--color-text-\${tone})\`};
}

// ============= PIECES =============

interface CashFlowProps {
  selected: number | null;
  onSelect: (day: number) => void;
}

function CashFlowBars({selected, onSelect}: CashFlowProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered ?? selected;
  const active = shown === null ? null : FLOW[shown - 1];
  return (
    <div>
      <div aria-live="polite" {...stylex.props(s.flowReadout)}>
        {active
          ? \`June \${active.day}: \${rounded(active.moneyIn)} in, \${rounded(active.moneyOut)} out\`
          : 'June, by day'}
      </div>
      <div role="group" aria-label="Cash flow by day" onPointerLeave={() => setHovered(null)} {...stylex.props(s.flow)}>
        {FLOW.map(day => {
          const isQuiet = day.moneyIn + day.moneyOut === 0;
          const isDim = selected !== null && selected !== day.day;
          return (
            <button
              key={day.day}
              type="button"
              disabled={isQuiet}
              aria-pressed={selected === day.day}
              aria-label={\`June \${day.day}, \${rounded(day.moneyIn)} in, \${rounded(day.moneyOut)} out\`}
              onPointerEnter={() => setHovered(isQuiet ? null : day.day)}
              onClick={() => onSelect(day.day)}
              {...stylex.props(s.flowDay, selected === day.day && s.flowOn)}>
              <span
                style={{height: \`\${day.moneyIn * PX_PER_CENT}px\`}}
                {...stylex.props(s.flowIn, isDim && s.flowDim)}
              />
              <span
                style={{height: \`\${day.moneyOut * PX_PER_CENT}px\`}}
                {...stylex.props(s.flowOut, isDim && s.flowDim)}
              />
              <span {...stylex.props(s.flowBase)} />
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" {...stylex.props(s.flowAxis)}>
        {FLOW.map(day => (
          <span key={day.day} {...stylex.props(s.flowTick)}>
            {(day.day - 1) % 7 === 0 ? day.day : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

function MemoCell({value, name, isLocked, onSave}: {value: string; name: string; isLocked: boolean; onSave: (value: string) => void}) {
  const [draft, setDraft] = useState<string | null>(null);
  const isCancelled = useRef(false);
  if (draft === null) {
    return (
      <button
        type="button"
        disabled={isLocked}
        aria-label={value ? \`Edit memo for \${name}: \${value}\` : \`Add memo for \${name}\`}
        onClick={() => {
          isCancelled.current = false;
          setDraft(value);
        }}
        {...stylex.props(s.memoButton, value === '' && s.memoEmpty)}>
        {value || 'Add memo'}
      </button>
    );
  }
  return (
    <input
      autoFocus
      aria-label={\`Memo for \${name}\`}
      value={draft}
      onFocus={event => event.currentTarget.select()}
      onChange={event => setDraft(event.target.value)}
      onKeyDown={event => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          isCancelled.current = true;
          event.currentTarget.blur();
        }
      }}
      onBlur={() => {
        if (!isCancelled.current) onSave(draft.trim());
        setDraft(null);
      }}
      {...stylex.props(s.memoInput)}
    />
  );
}

function CategoryDot({id}: {id: CategoryId}) {
  const tone = categoryOf(id).tone;
  return (
    <span
      style={id === 'none' ? undefined : {backgroundColor: \`var(--color-border-\${tone})\`}}
      {...stylex.props(s.dot, id === 'none' && s.dotNone)}
    />
  );
}

function CategoryCell({item, isLocked, onChange}: {item: Transaction; isLocked: boolean; onChange: (id: CategoryId) => void}) {
  const category = categoryOf(item.category);
  return (
    <DropdownMenu
      menuWidth={200}
      menuMaxHeight={320}
      items={CATEGORIES.map(option => ({
        id: option.id,
        label: option.label,
        icon: <CategoryDot id={option.id} />,
        endContent: option.id === item.category ? <Icon icon={CheckIcon} size="sm" label="Current" /> : undefined,
        onClick: () => onChange(option.id),
      }))}
      renderTrigger={trigger => (
        <button
          type="button"
          {...trigger}
          disabled={isLocked}
          aria-label={\`Category for \${item.name}: \${item.category === 'none' ? 'none' : category.label}\`}
          {...stylex.props(s.category, item.category === 'none' && s.categoryNone)}>
          <CategoryDot id={item.category} />
          {category.label}
        </button>
      )}
    />
  );
}

interface DetailProps {
  item: Transaction;
  isLocked: boolean;
  onChange: (patch: Partial<Transaction>) => void;
  onClose: () => void;
}

function TransactionDetail({item, isLocked, onChange, onClose}: DetailProps) {
  const category = categoryOf(item.category);
  return (
    <div {...stylex.props(s.detail)}>
      <div {...stylex.props(s.detailHead)}>
        <span aria-hidden="true" style={toneTile(category.tone)} {...stylex.props(s.tile)}>
          {item.name[0]}
        </span>
        <h2 {...stylex.props(s.detailName)}>{item.name}</h2>
        <IconButton label="Close" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <div>
        <div {...stylex.props(s.detailAmount, item.cents > 0 && s.amountIn)}>{signedMoney(item.cents)}</div>
        <p {...stylex.props(s.note)}>
          {dayName(item.day)}, {item.isPending ? 'pending' : 'posted'}
        </p>
      </div>
      <Selector
        label="Category"
        width="100%"
        placeholder="Add category"
        isDisabled={isLocked}
        value={item.category === 'none' ? undefined : item.category}
        onChange={value => onChange({category: value as CategoryId})}
        options={CATEGORIES.map(option => ({
          value: option.id,
          label: option.label,
          icon: <CategoryDot id={option.id} />,
        }))}
      />
      <TextInput
        label="Memo"
        width="100%"
        isDisabled={isLocked}
        value={item.memo}
        placeholder="What was this for?"
        onChange={memo => onChange({memo})}
      />
      {item.hasReceipt ? (
        <div {...stylex.props(s.receiptCard, s.receiptHas)}>
          <Icon icon={FileTextIcon} size="md" color="secondary" />
          <span {...stylex.props(s.receiptText, s.receiptName)}>
            {item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf
          </span>
          <Button label="Remove" size="sm" variant="ghost" onClick={() => onChange({hasReceipt: false})} />
        </div>
      ) : (
        <div {...stylex.props(s.receiptCard, s.receiptNone)}>
          <span {...stylex.props(s.receiptText)}>No receipt</span>
          <Button
            label="Attach"
            size="sm"
            icon={<Icon icon={PaperclipIcon} size="xsm" color="inherit" />}
            onClick={() => onChange({hasReceipt: true})}
          />
        </div>
      )}
      <dl {...stylex.props(s.facts)}>
        <div {...stylex.props(s.fact)}>
          <dt {...stylex.props(s.factName)}>Paid by</dt>
          <dd {...stylex.props(s.factValue)}>{item.method}</dd>
        </div>
        {!item.isPending && (
          <div {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factName)}>Balance after</dt>
            <dd {...stylex.props(s.factValue)}>{plain(BALANCES[item.id])}</dd>
          </div>
        )}
        <div {...stylex.props(s.fact)}>
          <dt {...stylex.props(s.factName)}>Statement</dt>
          <dd {...stylex.props(s.factValue)}>{item.isPending ? 'July' : item.isMatched ? 'Matched' : 'Not matched'}</dd>
        </div>
      </dl>
      {!item.isPending && !isLocked && (
        <Button
          label={item.isMatched ? 'Remove match' : 'Match to statement'}
          variant={item.isMatched ? 'secondary' : 'primary'}
          size="lg"
          width="100%"
          onClick={() => onChange({isMatched: !item.isMatched})}
        />
      )}
    </div>
  );
}

// ============= PAGE =============

type Show = 'all' | 'open' | 'unsorted';

export default function TransactionsLedger() {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [items, setItems] = useState(FIRST_LIST);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<Show>('all');
  const [category, setCategory] = useState('all');
  const [day, setDay] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [isClosed, setIsClosed] = useState(false);

  const posted = items.filter(item => !item.isPending);
  const matched = posted.filter(item => item.isMatched);
  const unsorted = items.filter(item => item.category === 'none').length;
  const difference = posted.reduce((sum, item) => sum + (item.isMatched ? 0 : item.cents), 0);
  const isBalanced = matched.length === posted.length;
  const canClose = isBalanced && unsorted === 0;
  const moneyIn = FLOW.reduce((sum, item) => sum + item.moneyIn, 0);
  const moneyOut = FLOW.reduce((sum, item) => sum + item.moneyOut, 0);
  const detail = items.find(item => item.id === detailId);

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return items
      .filter(item => day === null || item.day === day)
      .filter(item => show !== 'unsorted' || item.category === 'none')
      .filter(item => show !== 'open' || (!item.isMatched && !item.isPending))
      .filter(item => category === 'all' || item.category === category)
      .filter(item => \`\${item.name} \${item.memo} \${plain(item.cents)}\`.toLowerCase().includes(text))
      .reverse();
  }, [items, query, show, category, day]);
  const shownPosted = rows.filter(item => !item.isPending);
  const shownMatched = shownPosted.filter(item => item.isMatched).length;

  const change = (id: string, patch: Partial<Transaction>) =>
    setItems(current => current.map(item => (item.id === id ? {...item, ...patch} : item)));
  const matchShown = (isMatched: boolean) => {
    const ids = new Set(shownPosted.map(item => item.id));
    setItems(current => current.map(item => (ids.has(item.id) ? {...item, isMatched} : item)));
  };
  const reset = () => {
    setQuery('');
    setShow('all');
    setCategory('all');
    setDay(null);
  };

  const closeMonth = () => {
    reset();
    setIsClosed(true);
  };

  const [dollars, cents] = plain(CLOSING).split('.');

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--tl-brand)" />
                <path d="M14 21.5c0-5 0-8 0-9.5M14 14.5c-3.8 0-5.8-2.2-5.8-6 3.8 0 5.8 2.2 5.8 6ZM14 17.5c3.5 0 5.4-2 5.4-5.5-3.5 0-5.4 2-5.4 5.5Z" fill="none" stroke="var(--tl-on-brand)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  {isCompact ? 'Operating' : 'Juniper Supply operating account'}
                </Heading>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput
                  label="Search transactions"
                  isLabelHidden
                  placeholder={isCompact ? 'Search' : 'Name, memo, or amount'}
                  startIcon={SearchIcon}
                  value={query}
                  onChange={setQuery}
                  hasClear
                  width="100%"
                />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label="Balance and cash flow" {...stylex.props(s.top)}>
                <div>
                  <p {...stylex.props(s.note)}>Balance on June 30</p>
                  <h2 {...stylex.props(s.balance)}>
                    {dollars}
                    <span {...stylex.props(s.cents)}>.{cents}</span>
                  </h2>
                  <div {...stylex.props(s.totals)}>
                    <div>
                      <span {...stylex.props(s.totalLabel)}>
                        <span {...stylex.props(s.key, s.keyIn)} />
                        In
                      </span>
                      <span {...stylex.props(s.totalValue)}>{rounded(moneyIn)}</span>
                    </div>
                    <div>
                      <span {...stylex.props(s.totalLabel)}>
                        <span {...stylex.props(s.key, s.keyOut)} />
                        Out
                      </span>
                      <span {...stylex.props(s.totalValue)}>{rounded(moneyOut)}</span>
                    </div>
                  </div>
                </div>
                <CashFlowBars selected={day} onSelect={next => setDay(day === next ? null : next)} />
              </section>

              <section aria-label="Transactions" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.toolbar)}>
                  <SegmentedControl value={show} onChange={value => setShow(value as Show)} label="Which to show" size="sm">
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="open" label={\`To match \${posted.length - matched.length}\`} />
                    <SegmentedControlItem value="unsorted" label={\`To sort \${unsorted}\`} />
                  </SegmentedControl>
                  <div {...stylex.props(s.toolbarEnd)}>
                    {day !== null && (
                      <span {...stylex.props(s.chip)}>
                        {dayName(day)}
                        <IconButton
                          label={\`Stop filtering by \${dayName(day)}\`}
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={XIcon} size="sm" />}
                          onClick={() => setDay(null)}
                        />
                      </span>
                    )}
                    <Selector
                      label="Category"
                      isLabelHidden
                      size="sm"
                      variant="ghost"
                      value={category}
                      onChange={setCategory}
                      options={[
                        {value: 'all', label: 'All categories'},
                        ...CATEGORIES.map(item => ({value: item.id, label: item.label})),
                      ]}
                    />
                  </div>
                </div>

                {rows.length > 0 && !isCompact && (
                  <div {...stylex.props(s.row, s.headRow)}>
                    <CheckboxInput
                      label="Match every transaction shown"
                      isLabelHidden
                      size="sm"
                      isDisabled={isClosed || shownPosted.length === 0}
                      value={
                        shownMatched === 0 ? false : shownMatched === shownPosted.length ? true : 'indeterminate'
                      }
                      onChange={() => matchShown(shownMatched !== shownPosted.length)}
                    />
                    <span>Date</span>
                    <span>Name</span>
                    <span>Memo</span>
                    <span>Category</span>
                    <span />
                    <span {...stylex.props(s.number)}>Amount</span>
                    <span {...stylex.props(s.widest, s.number)}>Balance</span>
                  </div>
                )}

                {rows.map(item => {
                  const tone = categoryOf(item.category).tone;
                  const isUnsorted = item.category === 'none';
                  return (
                    <div key={item.id} {...stylex.props(s.row)}>
                      {item.isPending ? (
                        <span role="img" aria-label="Pending" title="Pending" {...stylex.props(s.pendingDot)} />
                      ) : (
                        <CheckboxInput
                          label={\`Match \${item.name}, \${signedMoney(item.cents)}\`}
                          isLabelHidden
                          size="sm"
                          isReadOnly={isClosed}
                          value={item.isMatched}
                          onChange={isMatched => change(item.id, {isMatched})}
                        />
                      )}
                      <span {...stylex.props(s.wide, s.date)}>{dayName(item.day)}</span>
                      <button type="button" onClick={() => setDetailId(item.id)} {...stylex.props(s.party)}>
                        <span aria-hidden="true" style={toneTile(tone)} {...stylex.props(s.tile)}>
                          {item.name[0]}
                        </span>
                        <span {...stylex.props(s.partyText)}>
                          <span {...stylex.props(s.partyName)}>{item.name}</span>
                          <span {...stylex.props(s.partySub)}>
                            {item.isPending ? 'Pending' : dayName(item.day)},{' '}
                            <span {...stylex.props(isUnsorted && s.unsortedText)}>
                              {isUnsorted ? 'no category' : categoryOf(item.category).label}
                            </span>
                          </span>
                        </span>
                      </button>
                      {!isCompact && (
                        <>
                          <MemoCell
                            value={item.memo}
                            name={item.name}
                            isLocked={isClosed}
                            onSave={memo => change(item.id, {memo})}
                          />
                          <span>
                            <CategoryCell
                              item={item}
                              isLocked={isClosed}
                              onChange={next => change(item.id, {category: next})}
                            />
                          </span>
                          <span {...stylex.props(s.receipt)}>
                            {item.hasReceipt && <Icon icon={PaperclipIcon} size="sm" color="inherit" label="Has a receipt" />}
                          </span>
                        </>
                      )}
                      <span {...stylex.props(s.number, s.amount, item.cents > 0 && s.amountIn, item.isPending && s.dim)}>
                        {signedMoney(item.cents)}
                      </span>
                      <span {...stylex.props(s.widest, s.number, s.dim)}>
                        {item.isPending ? 'Pending' : plain(BALANCES[item.id])}
                      </span>
                    </div>
                  );
                })}

                {rows.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      title={show === 'all' ? 'No transactions match' : 'Nothing left here'}
                      description={show === 'all' ? 'Try another name, day, or category.' : 'Every transaction in view is done.'}
                      actions={<Button label="Show all transactions" onClick={reset} />}
                    />
                  </div>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider label="Match to statement">
            <div {...stylex.props(s.match)}>
              <div>
                <div role="status" {...stylex.props(s.matchText)}>
                  {isClosed
                    ? 'June is closed'
                    : isBalanced && unsorted > 0
                      ? \`All matched, \${unsorted} still to sort\`
                      : \`\${matched.length} of \${posted.length} matched\`}
                </div>
                <div {...stylex.props(s.matchTrack)}>
                  <div style={{width: \`\${(matched.length / posted.length) * 100}%\`}} {...stylex.props(s.matchFill)} />
                </div>
              </div>
              <div {...stylex.props(s.figure)}>
                <span {...stylex.props(s.figureLabel)}>Statement</span>
                <span {...stylex.props(s.figureValue)}>{plain(CLOSING)}</span>
              </div>
              <div {...stylex.props(s.figure)}>
                <span {...stylex.props(s.figureLabel)}>Matched</span>
                <span {...stylex.props(s.figureValue)}>{plain(CLOSING - difference)}</span>
              </div>
              <div {...stylex.props(s.figure, s.figureAlways)}>
                <span {...stylex.props(s.figureLabel)}>Difference</span>
                <span {...stylex.props(s.figureValue, difference === 0 && s.balanced)}>
                  {difference === 0 ? '$0.00' : signedMoney(difference)}
                </span>
              </div>
              <div {...stylex.props(s.matchAction)}>
                {isClosed ? (
                  <Button label="Reopen June" variant="secondary" onClick={() => setIsClosed(false)} />
                ) : isBalanced && unsorted > 0 ? (
                  <Button
                    label="Sort them"
                    variant="primary"
                    onClick={() => {
                      reset();
                      setShow('unsorted');
                    }}
                  />
                ) : (
                  <Button label="Close June" variant="primary" isDisabled={!canClose} onClick={closeMonth} />
                )}
              </div>
            </div>
          </LayoutFooter>
        }
      />
      <Drawer
        isOpen={detail !== undefined}
        onOpenChange={() => setDetailId(null)}
        label={detail ? \`\${detail.name} details\` : 'Transaction details'}
        width={400}
        padding={0}>
        {detail && (
          <TransactionDetail
            item={detail}
            isLocked={isClosed}
            onChange={patch => change(detail.id, patch)}
            onClose={() => setDetailId(null)}
          />
        )}
      </Drawer>
    </div>
  );
}
`;export{e as default};