var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Budget Tracker — a household's month: what is left, whether spending is
 * ahead of the calendar, and where to take money from when something runs over.
 *
 * Frame: LayoutHeader (mark, title, month switch, add expense) | LayoutContent:
 * spending chart, then the budget list | LayoutPanel end 336: where the month's
 * income goes, bills, and moves.
 *
 * Every row in the list shares one horizontal scale (0 to 130% of its own
 * budget), so "today" and "budget" are two straight lines through the list. A
 * fill past the first is ahead of pace; a fill past the second is over.
 *
 * All totals are sums over the purchase list. Adding an expense, moving money,
 * or paying a bill changes the same state the headline, chart, and rows read.
 * While a move is being set up, the two rows it touches preview the result.
 *
 * Responsive contract:
 * - >=1100px: list left, month panel docked right.
 * - <1100px: one column, month panel after the list.
 * - <=640px: rows stack name and amount over the bar, and the inline Cover
 *   button gives way to tapping the row. Nothing pans sideways.
 *
 * Container policy: one bordered panel for the chart, one for the list.
 *
 * Fixture policy: three fixed months in integer cents. No clocks or randomness.
 */

import {
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  BusIcon,
  ChevronDownIcon,
  GiftIcon,
  HammerIcon,
  HeartPulseIcon,
  PawPrintIcon,
  PlusIcon,
  SchoolIcon,
  ShirtIcon,
  ShoppingBasketIcon,
  TicketIcon,
  UtensilsIcon,
} from 'lucide-react';

// ============= FIXTURES =============

interface Envelope {
  id: string;
  name: string;
  icon: IconType;
}

const ENVELOPES: Envelope[] = [
  {id: 'groceries', name: 'Groceries', icon: ShoppingBasketIcon},
  {id: 'dining', name: 'Eating out', icon: UtensilsIcon},
  {id: 'kids', name: 'School and kids', icon: SchoolIcon},
  {id: 'home', name: 'Home', icon: HammerIcon},
  {id: 'transport', name: 'Getting around', icon: BusIcon},
  {id: 'fun', name: 'Days out', icon: TicketIcon},
  {id: 'clothes', name: 'Clothes', icon: ShirtIcon},
  {id: 'pets', name: 'Biscuit the dog', icon: PawPrintIcon},
  {id: 'health', name: 'Health', icon: HeartPulseIcon},
  {id: 'gifts', name: 'Gifts', icon: GiftIcon},
];
const SAVINGS = 'savings';
const nameOf = (id: string) =>
  id === SAVINGS ? 'Savings' : (ENVELOPES.find(envelope => envelope.id === id)?.name ?? id);

interface Purchase {
  id: string;
  envelope: string;
  day: number;
  place: string;
  cents: number;
}

/** "day place amount", one purchase per entry. */
function purchases(prefix: string, rows: Record<string, string[]>): Purchase[] {
  return Object.entries(rows).flatMap(([envelope, lines]) =>
    lines.map((line, index) => {
      const parts = line.split(' ');
      return {
        id: \`\${prefix}-\${envelope}-\${index}\`,
        envelope,
        day: Number(parts[0]),
        place: parts.slice(1, -1).join(' '),
        cents: Math.round(Number(parts[parts.length - 1]) * 100),
      };
    }),
  );
}

interface Bill {
  id: string;
  name: string;
  day: number;
  cents: number;
}

const BILLS: Bill[] = [
  {id: 'rent', name: 'Rent', day: 1, cents: 185000},
  {id: 'power', name: 'Electricity', day: 5, cents: 9400},
  {id: 'internet', name: 'Internet', day: 8, cents: 5500},
  {id: 'phone', name: 'Phones', day: 12, cents: 6200},
  {id: 'insurance', name: 'Car insurance', day: 20, cents: 12800},
  {id: 'loan', name: 'Student loan', day: 25, cents: 31000},
  {id: 'gym', name: 'Gym', day: 27, cents: 4000},
];
const BILLS_TOTAL = BILLS.reduce((total, bill) => total + bill.cents, 0);

interface Month {
  id: string;
  name: string;
  short: string;
  days: number;
  /** Last day with data. Less than \`days\` only in the open month. */
  today: number;
  income: number;
  budgets: Record<string, number>;
  spending: Purchase[];
}

const MONTHS: Month[] = [
  {
    id: 'apr',
    name: 'April',
    short: 'Apr',
    days: 30,
    today: 30,
    income: 540000,
    budgets: {groceries: 60000, dining: 26000, kids: 18000, home: 15000, transport: 15000, fun: 12000, clothes: 10000, pets: 9000, health: 9000, gifts: 6000},
    spending: purchases('apr', {
      groceries: ['1 Fenwick Market 78.20', '4 Corner Greengrocer 24.60', '8 Fenwick Market 91.75', '13 Fenwick Market 84.10', '17 Basel Bakery 16.40', '20 Fenwick Market 96.35', '25 Fenwick Market 88.90', '29 Corner Greengrocer 29.15'],
      dining: ['3 Pico Taqueria 27.40', '9 Noodle House 36.80', '12 Harbor Grill 74.25', '19 Pico Taqueria 31.10', '26 Noodle House 41.60'],
      kids: ['6 Swim club 72.00', '14 Paper & Co 18.75', '22 Football boots 54.00'],
      home: ['5 Hardware Row 44.30', '18 Linen Loft 62.00'],
      transport: ['1 Metro pass 48.00', '11 City Bikes 13.00', '16 Ride home 22.40', '28 Train tickets 38.60'],
      fun: ['7 Rialto Cinema 29.00', '20 Aquarium 68.00'],
      clothes: ['15 Northfold 74.00'],
      pets: ['3 Paws Supply 57.80', '21 Dog groomer 35.00'],
      health: ['10 Elm Pharmacy 18.65', '23 Dentist 45.00'],
      gifts: ['27 Bloom & Vine 38.00'],
    }),
  },
  {
    id: 'may',
    name: 'May',
    short: 'May',
    days: 31,
    today: 31,
    income: 560000,
    budgets: {groceries: 62000, dining: 26000, kids: 20000, home: 18000, transport: 16000, fun: 14000, clothes: 10000, pets: 9500, health: 9000, gifts: 9000},
    spending: purchases('may', {
      groceries: ['2 Fenwick Market 83.55', '6 Corner Greengrocer 28.40', '9 Fenwick Market 94.10', '14 Fenwick Market 102.65', '18 Basel Bakery 17.80', '21 Fenwick Market 97.25', '26 Fenwick Market 90.40', '30 Fenwick Market 121.30'],
      dining: ['1 Noodle House 33.90', '8 Osteria Lume 88.40', '15 Pico Taqueria 29.75', '22 Harbor Grill 81.30', '29 Pico Taqueria 34.20'],
      kids: ['4 Swim club 72.00', '12 Class photo 24.00', '19 Museum trip 38.00', '27 Paper & Co 21.60'],
      home: ['3 Garden center 86.40', '17 Hardware Row 52.10', '24 Hardware Row 47.35'],
      transport: ['1 Metro pass 48.00', '10 Ride home 24.80', '16 Train tickets 52.40'],
      fun: ['11 Climbing wall 46.00', '23 Rialto Cinema 29.00', '31 Boat hire 55.00'],
      clothes: ['20 Northfold 62.50'],
      pets: ['5 Paws Supply 57.80', '25 Vet check 48.00'],
      health: ['13 Elm Pharmacy 31.20'],
      gifts: ['10 Bloom & Vine 45.00', '28 Bookshop 26.50'],
    }),
  },
  {
    id: 'jun',
    name: 'June',
    short: 'Jun',
    days: 30,
    today: 18,
    income: 560000,
    budgets: {groceries: 64000, dining: 28000, kids: 22000, home: 18000, transport: 16000, fun: 14000, clothes: 12000, pets: 9500, health: 9000, gifts: 8000},
    spending: purchases('jun', {
      groceries: ['2 Fenwick Market 86.40', '5 Corner Greengrocer 31.15', '8 Fenwick Market 92.30', '11 Basel Bakery 14.60', '13 Fenwick Market 104.85', '16 Corner Greengrocer 27.45', '18 Fenwick Market 48.10'],
      dining: ['1 Noodle House 34.20', '4 Pico Taqueria 28.60', '6 Osteria Lume 96.50', '10 Pico Taqueria 31.40', '13 Harbor Grill 88.75', '17 Noodle House 42.80'],
      kids: ['3 School trip 65.00', '7 Swim club 72.00', '12 Paper & Co 23.40', '15 Swim goggles 27.90'],
      home: ['4 Hardware Row 38.75', '11 Hardware Row 17.20', '15 Linen Loft 41.00'],
      transport: ['1 Metro pass 48.00', '9 City Bikes 6.50', '14 Ride home 18.90'],
      fun: ['5 Rialto Cinema 29.00', '13 Mini golf 33.50'],
      clothes: ['6 Northfold 89.00', '14 Shoe repair 49.50'],
      pets: ['2 Paws Supply 57.80'],
      health: ['9 Elm Pharmacy 24.10'],
      gifts: ['8 Toy shop 45.00'],
    }),
  },
];
const OPEN_MONTH = 'jun';

interface Move {
  id: number;
  day: number;
  from: string;
  to: string;
  cents: number;
}
/** Already part of June's budgets above. */
const FIRST_MOVES: Move[] = [{id: 1, day: 9, from: 'gifts', to: 'kids', cents: 2000}];

// ============= FORMAT =============

const group = (n: number) => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
/** Exact, for ledgers. */
function exact(cents: number): string {
  const abs = Math.abs(cents);
  return \`$\${group(Math.floor(abs / 100))}.\${String(abs % 100).padStart(2, '0')}\`;
}
/** Whole dollars, for sentences. */
const whole = (cents: number) => \`$\${group(Math.round(Math.abs(cents) / 100))}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#14664A, #7FD3AE)',
  '--color-text-accent': 'light-dark(#115A41, #8FDCBA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06251A)',
  '--color-accent-muted': 'light-dark(rgba(20, 102, 74, 0.09), rgba(127, 211, 174, 0.14))',
  '--color-background-body': 'light-dark(#F4F6F3, #101311)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191D1B)',
  '--color-background-card': 'light-dark(#FFFFFF, #191D1B)',
  '--color-text-secondary': 'light-dark(#55625B, #A5B0AA)',
  '--bt-fill': 'light-dark(#2C8A67, #57B48D)',
  '--bt-fast': 'light-dark(#E0A21B, #E3B14A)',
  '--bt-over': 'light-dark(#D6334A, #F4707F)',
  '--bt-over-text': 'light-dark(#B3203A, #FF97A2)',
  '--bt-fast-text': 'light-dark(#815200, #F0C368)',
  '--bt-track': 'light-dark(#E7ECE8, #2A302D)',
  '--bt-over-zone': 'light-dark(#F4F6F4, #202522)',
  '--bt-bills': 'light-dark(#7C8F86, #80938A)',
  '--bt-savings': 'light-dark(#B9D9CB, #33584A)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
/** The list's shared scale: 0 to 130% of each budget. */
const SCALE = 1.3;
const at = (share: number) => \`\${Math.min(100, (share / SCALE) * 100)}%\`;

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
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  overText: {color: 'var(--bt-over-text)'},
  fastText: {color: 'var(--bt-fast-text)'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1080,
    marginInline: 'auto',
    paddingBlock: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-3)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },

  // ---- headline and chart ----
  lead: {
    paddingBlock: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  leadText: {
    margin: 0,
    fontSize: {default: 28, [PHONE]: 23},
    lineHeight: {default: '36px', [PHONE]: '30px'},
    fontWeight: 600,
    letterSpacing: '-0.018em',
    textWrap: 'balance',
    fontVariantNumeric: 'tabular-nums',
  },
  leadNote: {margin: 0, marginBlockStart: 4, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  chart: {
    position: 'relative',
    height: {default: 184, [PHONE]: 148},
    marginBlockStart: 'var(--spacing-6)',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 6,
    borderRadius: 2,
    touchAction: 'pan-y',
  },
  chartSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  chartDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: '50%',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-card)',
    backgroundColor: 'var(--bt-fill)',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
  },
  chartRule: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
    pointerEvents: 'none',
  },
  chartLabel: {
    position: 'absolute',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    fontVariantNumeric: 'tabular-nums',
  },
  axis: {
    position: 'relative',
    height: 16,
    marginBlockStart: 8,
  },
  tip: {
    position: 'absolute',
    insetBlockStart: 0,
    zIndex: 3,
    width: 220,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 13,
    pointerEvents: 'none',
  },
  tipRow: {display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-3)', minWidth: 0},
  tipHead: {fontWeight: 600},

  // ---- list ----
  scale: {
    display: 'grid',
    gridTemplateColumns: {
      default: '216px minmax(0, 1fr) 128px 88px 20px',
      [PHONE]: 'minmax(0, 1fr)',
    },
    columnGap: 'var(--spacing-3)',
    alignItems: 'end',
    paddingBlockStart: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  scaleTitle: {fontSize: 15, lineHeight: '20px', paddingBlockEnd: 'var(--spacing-3)'},
  scaleMarks: {
    position: 'relative',
    height: 24,
    gridColumn: {default: 2, [PHONE]: 1},
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  scaleMark: {position: 'absolute', insetBlockStart: 0, transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {
      default: '216px minmax(0, 1fr) 128px 88px 20px',
      [PHONE]: 'minmax(0, 1fr) auto 20px',
    },
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    minHeight: {default: 48, [PHONE]: 68},
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowHit: {
    position: 'absolute',
    inset: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  name: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minWidth: 0,
    fontWeight: 500,
    pointerEvents: 'none',
    paddingBlockStart: {default: 0, [PHONE]: 10},
  },
  bar: {
    position: 'relative',
    alignSelf: 'stretch',
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    gridRow: {default: 'auto', [PHONE]: 2},
    height: {default: 'auto', [PHONE]: 28},
    pointerEvents: 'none',
  },
  barTrack: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 5px)',
    insetInlineStart: 0,
    height: 10,
    borderStartStartRadius: 5,
    borderEndStartRadius: 5,
    backgroundColor: 'var(--bt-track)',
  },
  barFill: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 5px)',
    insetInlineStart: 0,
    height: 10,
    borderStartStartRadius: 5,
    borderEndStartRadius: 5,
    borderStartEndRadius: 2,
    borderEndEndRadius: 2,
    backgroundColor: 'var(--bt-fill)',
    transitionProperty: 'width, background-color',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  barFast: {backgroundColor: 'var(--bt-fast)'},
  barOver: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 5px)',
    height: 10,
    borderStartEndRadius: 5,
    borderEndEndRadius: 5,
    backgroundColor: 'var(--bt-over)',
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  line: {position: 'absolute', insetBlock: 0, width: 1, transform: 'translateX(-0.5px)'},
  lineToday: {
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'dashed',
    borderInlineStartColor: 'var(--color-text-secondary)',
    opacity: 0.75,
  },
  lineBudget: {backgroundColor: 'var(--color-text-primary)', opacity: 0.5},
  left: {
    textAlign: 'end',
    pointerEvents: 'none',
    paddingBlockStart: {default: 0, [PHONE]: 10},
  },
  leftAmount: {fontWeight: 600},
  preview: {color: 'var(--color-text-accent)'},
  action: {
    position: 'relative',
    display: {default: 'flex', [PHONE]: 'none'},
    justifyContent: 'flex-end',
  },
  chevron: {
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
    color: 'var(--color-text-secondary)',
    marginBlockStart: {default: 0, [PHONE]: 10},
    transitionProperty: 'transform',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
  },
  chevronOpen: {transform: 'rotate(180deg)'},

  // ---- open row ----
  open: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    gap: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-5)'},
    paddingBlockStart: 'var(--spacing-3)',
    paddingBlockEnd: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    backgroundColor: 'var(--bt-over-zone)',
  },
  openTitle: {fontSize: 13, lineHeight: '20px', marginBlockEnd: 'var(--spacing-2)'},
  purchase: {
    display: 'grid',
    gridTemplateColumns: '52px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-2)',
    minHeight: 28,
    alignItems: 'center',
    fontSize: 13,
  },
  mover: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', minWidth: 0},
  moverResult: {margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', textWrap: 'pretty', minHeight: 40},
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  actions: {display: 'flex', gap: 'var(--spacing-2)', flexWrap: 'wrap'},

  // ---- month panel ----
  side: {display: 'flex', flexDirection: 'column'},
  sideStacked: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  section: {
    paddingBlock: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sectionHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockEnd: 'var(--spacing-3)'},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  split: {display: 'flex', gap: 2, height: 28, marginBlockEnd: 'var(--spacing-3)'},
  splitPart: {
    height: '100%',
    borderRadius: 4,
    minWidth: 2,
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
  },
  legendRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 28},
  swatch: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  legendValue: {marginInlineStart: 'auto', fontWeight: 500},
  bill: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  billName: {flexGrow: 1, minWidth: 0},
  moveRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 48},
  moveText: {flexGrow: 1, minWidth: 0},

  // ---- add expense ----
  form: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlockStart: 'var(--spacing-4)'},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)', paddingBlockStart: 'var(--spacing-2)'},
});

function BudgetMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M7 18.5V10a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2Z" fill="var(--color-on-accent)" opacity="0.35" />
      <path d="M7 10.6 14 15l7-4.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ============= SPENDING CHART =============

interface ChartProps {
  month: Month;
  spending: Purchase[];
  budget: number;
}

/** Running total for the month against an even pace. */
function SpendingChart({month, spending, budget}: ChartProps) {
  const [cursor, setCursor] = useState<number | null>(null);
  const running = useMemo(() => {
    const totals = [0];
    for (let day = 1; day <= month.today; day++) {
      const spent = spending
        .filter(purchase => purchase.day === day)
        .reduce((total, purchase) => total + purchase.cents, 0);
      totals.push(totals[day - 1] + spent);
    }
    return totals;
  }, [month.today, spending]);

  const top = Math.max(budget, running[running.length - 1]) * 1.06;
  const x = (day: number) => (day / month.days) * 100;
  const y = (cents: number) => 100 - (cents / top) * 100;
  const points = running.map((total, day) => \`\${x(day)},\${y(total)}\`).join(' ');
  const isOpen = month.today < month.days;
  const shown = cursor ?? month.today;
  const bought = cursor == null ? [] : spending.filter(purchase => purchase.day === cursor);

  const read = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const day = Math.round(((event.clientX - box.left) / box.width) * month.days);
    setCursor(Math.min(month.today, Math.max(1, day)));
  };
  const step = (event: KeyboardEvent) => {
    const change = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (change === 0) return;
    event.preventDefault();
    setCursor(day => Math.min(month.today, Math.max(1, (day ?? month.today) + change)));
  };
  const ticks = [1, 8, 15, 22, month.days];

  return (
    <>
      <div
        role="group"
        tabIndex={0}
        aria-label={\`Total spent by day in \${month.name}. Use the left and right arrow keys to read each day.\`}
        onPointerMove={read}
        onPointerDown={read}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={step}
        onBlur={() => setCursor(null)}
        {...stylex.props(s.chart)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.chartSvg)}>
          <line x1="0" x2="100" y1="100" y2="100" stroke="var(--color-border-emphasized)" vectorEffect="non-scaling-stroke" />
          <line x1="0" x2="100" y1={y(budget)} y2={y(budget)} stroke="var(--color-text-primary)" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
          <polygon points={\`0,100 \${points} \${x(month.today)},100\`} fill="var(--bt-fill)" opacity="0.12" />
          <line x1="0" y1="100" x2="100" y2={y(budget)} stroke="var(--color-text-secondary)" strokeWidth="1.25" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <polyline points={points} fill="none" stroke="var(--bt-fill)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span {...stylex.props(s.chartLabel)} style={{insetInlineStart: 0, top: \`calc(\${y(budget)}% + 6px)\`}}>
          Budget {whole(budget)}
        </span>
        {isOpen && (
          <span {...stylex.props(s.chartLabel)} style={{insetInlineStart: '80%', top: \`calc(\${y(budget * 0.8)}% + 6px)\`}}>
            Even pace
          </span>
        )}
        <span {...stylex.props(s.chartRule)} style={{insetInlineStart: \`\${x(shown)}%\`}} />
        <span {...stylex.props(s.chartDot)} style={{insetInlineStart: \`\${x(shown)}%\`, top: \`\${y(running[shown])}%\`}} />
        {cursor == null && isOpen && (
          <span {...stylex.props(s.chartLabel)} style={{insetInlineEnd: \`calc(\${100 - x(shown)}% + 10px)\`, top: \`calc(\${y(running[shown])}% - 22px)\`}}>
            {whole(running[shown])} spent
          </span>
        )}
        {cursor != null && (
          <div
            role="status"
            {...stylex.props(s.tip)}
            style={x(cursor) > 50 ? {insetInlineEnd: \`calc(\${100 - x(cursor)}% + 14px)\`} : {insetInlineStart: \`calc(\${x(cursor)}% + 14px)\`}}>
            <div {...stylex.props(s.tipRow, s.tipHead)}>
              <span>
                {month.short} {cursor}
              </span>
              <span {...stylex.props(s.num)}>{exact(running[cursor])}</span>
            </div>
            {bought.length === 0 && <div {...stylex.props(s.quiet)}>Nothing bought</div>}
            {bought.map(purchase => (
              <div key={purchase.id} {...stylex.props(s.tipRow, s.quiet)}>
                <span {...stylex.props(s.clip)}>{purchase.place}</span>
                <span {...stylex.props(s.num)}>{exact(purchase.cents)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div aria-hidden="true" {...stylex.props(s.axis)}>
        {ticks.map((day, index) => (
          <span
            key={day}
            {...stylex.props(s.chartLabel)}
            style={
              index === ticks.length - 1
                ? {insetInlineEnd: 0}
                : {insetInlineStart: \`\${x(day)}%\`, transform: index === 0 ? undefined : 'translateX(-50%)'}
            }>
            {month.short} {day}
          </span>
        ))}
      </div>
    </>
  );
}

// ============= BUDGET ROW =============

interface Standing {
  id: string;
  budget: number;
  spent: number;
}

interface RowProps {
  envelope: Envelope;
  standing: Standing;
  /** Share of the month that has passed. */
  pace: number;
  isOpen: boolean;
  isPreview: boolean;
  canMove: boolean;
  onToggle: () => void;
  children?: ReactNode;
}

function BudgetRow({envelope, standing, pace, isOpen, isPreview, canMove, onToggle, children}: RowProps) {
  const panelId = useId();
  const {budget, spent} = standing;
  const left = budget - spent;
  const share = budget > 0 ? spent / budget : SCALE;
  const isOver = left < 0;
  // Five points of slack, so one shop made this morning is not a warning.
  const isFast = !isOver && pace < 1 && share > pace + 0.05;
  return (
    <>
      <div {...stylex.props(s.row)}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-label={\`\${envelope.name}, \${exact(left)} \${isOver ? 'over' : 'left'} of \${exact(budget)}\${isFast ? ', ahead of pace' : ''}\`}
          onClick={onToggle}
          {...stylex.props(s.rowHit)}
        />
        <span {...stylex.props(s.name)}>
          <Icon icon={envelope.icon} size="sm" color="secondary" />
          <span {...stylex.props(s.clip)}>{envelope.name}</span>
        </span>
        <span aria-hidden="true" {...stylex.props(s.bar)}>
          <span {...stylex.props(s.barTrack)} style={{width: at(1)}} />
          <span {...stylex.props(s.barFill, isFast && s.barFast)} style={{width: at(Math.min(1, share))}} />
          {isOver && (
            <span
              {...stylex.props(s.barOver)}
              style={{insetInlineStart: at(1), width: \`calc(\${at(share)} - \${at(1)})\`}}
            />
          )}
          {pace < 1 && <span {...stylex.props(s.line, s.lineToday)} style={{insetInlineStart: at(pace)}} />}
          <span {...stylex.props(s.line, s.lineBudget)} style={{insetInlineStart: at(1)}} />
        </span>
        <span {...stylex.props(s.left, s.num, isOver && s.overText, isFast && s.fastText, isPreview && s.preview)}>
          <span {...stylex.props(s.leftAmount)}>{exact(left)}</span> {isOver ? 'over' : 'left'}
        </span>
        <span {...stylex.props(s.action)}>
          {isOver && canMove && !isOpen && (
            <Button size="sm" variant="secondary" label={\`Cover \${envelope.name}\`} onClick={onToggle}>
              Cover
            </Button>
          )}
        </span>
        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
          <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
        </span>
      </div>
      {isOpen && (
        <div id={panelId} {...stylex.props(s.open)}>
          {children}
        </div>
      )}
    </>
  );
}

// ============= PAGE =============

interface Draft {
  from: string;
  cents: number;
}

export default function BudgetTracker() {
  const showToast = useToast();
  const isDocked = useMediaQuery('(min-width: 1100px)');
  const isPhone = useMediaQuery('(max-width: 640px)');

  const [monthId, setMonthId] = useState(OPEN_MONTH);
  const [added, setAdded] = useState<Purchase[]>([]);
  const [moves, setMoves] = useState(FIRST_MOVES);
  const [paid, setPaid] = useState(() => BILLS.filter(bill => bill.day <= 18).map(bill => bill.id));
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({from: 'transport', cents: 0});
  const [isAdding, setIsAdding] = useState(false);

  const month = MONTHS.find(item => item.id === monthId) ?? MONTHS[2];
  const isLive = month.id === OPEN_MONTH;
  const spending = useMemo(() => (isLive ? [...month.spending, ...added] : month.spending), [isLive, month, added]);
  const spentOn = (id: string) =>
    spending.filter(item => item.envelope === id).reduce((total, item) => total + item.cents, 0);

  /** Budgets after every move made in this session. */
  const budgetOf = (id: string) => {
    const base = month.budgets[id] ?? 0;
    if (!isLive) return base;
    const shift = (list: Move[]) =>
      list.reduce((total, move) => total + (move.to === id ? move.cents : move.from === id ? -move.cents : 0), 0);
    return base + shift(moves) - shift(FIRST_MOVES);
  };

  const standings = ENVELOPES.map(({id}) => ({id, budget: budgetOf(id), spent: spentOn(id)}));
  const budget = standings.reduce((total, item) => total + item.budget, 0);
  const spent = standings.reduce((total, item) => total + item.spent, 0);
  const savings = month.income - BILLS_TOTAL - budget;
  const spare = (id: string) => {
    if (id === SAVINGS) return Math.max(0, savings);
    const item = standings.find(standing => standing.id === id);
    return item == null ? 0 : Math.max(0, item.budget - item.spent);
  };

  // The move being set up shows in the rows before it is made.
  const isDrafting = isLive && openRow != null && draft.cents > 0;
  const previewed = standings.map(item => {
    if (!isDrafting) return item;
    const change = item.id === openRow ? draft.cents : item.id === draft.from ? -draft.cents : 0;
    return {...item, budget: item.budget + change};
  });

  const toggle = (id: string) => {
    if (openRow === id) {
      setOpenRow(null);
      return;
    }
    const item = standings.find(standing => standing.id === id);
    const short = item == null ? 0 : Math.max(0, item.spent - item.budget);
    // Suggest the budget that would have the most left at its current pace.
    const pace = month.today / month.days;
    const best = standings
      .filter(other => other.id !== id)
      .map(other => ({id: other.id, extra: other.budget - other.spent / pace}))
      .sort((a, b) => b.extra - a.extra)[0];
    setDraft({from: best.id, cents: Math.min(short, spare(best.id))});
    setOpenRow(id);
  };

  const makeMove = (to: string) => {
    const move: Move = {id: Math.max(0, ...moves.map(item => item.id)) + 1, day: month.today, from: draft.from, to, cents: draft.cents};
    setMoves(current => [...current, move]);
    setOpenRow(null);
    const dismiss = showToast({
      body: \`Moved \${exact(move.cents)} from \${nameOf(move.from)} to \${nameOf(to)}\`,
      uniqueID: 'move',
      endContent: (
        <Button
          size="sm"
          variant="ghost"
          label="Undo"
          onClick={() => {
            setMoves(current => current.filter(item => item.id !== move.id));
            dismiss();
          }}
        />
      ),
    });
  };

  const left = budget - spent;
  const daysLeft = month.days - month.today;
  const ahead = spent - (budget * month.today) / month.days;
  const overCount = standings.filter(item => item.spent > item.budget).length;
  const pace = month.today / month.days;

  const side = (
    <MonthPanel
      month={month}
      isLive={isLive}
      budget={budget}
      savings={savings}
      moves={isLive ? moves : []}
      paid={isLive ? paid : BILLS.map(bill => bill.id)}
      isStacked={!isDocked}
      onPay={(id, isPaid) => setPaid(current => (isPaid ? [...current, id] : current.filter(item => item !== id)))}
      onUndo={id => setMoves(current => current.filter(item => item.id !== id))}
    />
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BudgetMark />
              <Heading level={1} xstyle={s.title}>
                Budget
              </Heading>
              <SegmentedControl
                label="Month"
                size="sm"
                value={monthId}
                onChange={value => {
                  setMonthId(value);
                  setOpenRow(null);
                }}>
                {MONTHS.map(item => (
                  <SegmentedControlItem key={item.id} value={item.id} label={isPhone ? item.short : item.name} />
                ))}
              </SegmentedControl>
              <Button
                variant="primary"
                label="Add expense"
                isIconOnly={isPhone}
                icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                onClick={() => setIsAdding(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label={\`\${month.name} spending\`} {...stylex.props(s.panel, s.lead)}>
                <h2 {...stylex.props(s.leadText)}>
                  {isLive
                    ? left >= 0
                      ? \`\${whole(left)} left, about \${whole(left / daysLeft)} a day until \${month.name} \${month.days}\`
                      : \`\${whole(left)} over budget with \${daysLeft} days to go\`
                    : \`\${month.name} finished \${whole(left)} \${left >= 0 ? 'under' : 'over'} budget\`}
                </h2>
                <p {...stylex.props(s.leadNote)}>
                  {isLive
                    ? \`Spending is \${whole(ahead)} \${ahead > 0 ? 'ahead of' : 'behind'} an even pace.\${overCount > 0 ? \` \${overCount === 1 ? 'One budget is' : \`\${overCount} budgets are\`} over.\` : ' Every budget is covered.'}\`
                    : \`You spent \${whole(spent)} of \${whole(budget)}.\`}
                </p>
                <SpendingChart key={month.id} month={month} spending={spending} budget={budget} />
              </section>

              <section aria-label="Budgets" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.scale)}>
                  <Heading level={2} xstyle={s.scaleTitle}>
                    Budgets
                  </Heading>
                  <div aria-hidden="true" {...stylex.props(s.scaleMarks)}>
                    {isLive && (
                      <span {...stylex.props(s.scaleMark)} style={{insetInlineStart: at(pace)}}>
                        Today
                      </span>
                    )}
                    <span {...stylex.props(s.scaleMark)} style={{insetInlineStart: at(1)}}>
                      Budget
                    </span>
                  </div>
                </div>
                {ENVELOPES.map((envelope, index) => {
                  const isOpen = openRow === envelope.id;
                  return (
                    <BudgetRow
                      key={envelope.id}
                      envelope={envelope}
                      standing={previewed[index]}
                      pace={pace}
                      isOpen={isOpen}
                      isPreview={isDrafting && (isOpen || draft.from === envelope.id)}
                      canMove={isLive}
                      onToggle={() => toggle(envelope.id)}>
                      <PurchaseList month={month} items={spending.filter(item => item.envelope === envelope.id)} />
                      {isLive ? (
                        <MoveMoney
                          to={envelope.id}
                          draft={draft}
                          standings={standings}
                          savings={savings}
                          spare={spare}
                          onChange={setDraft}
                          onCancel={() => setOpenRow(null)}
                          onMove={() => makeMove(envelope.id)}
                        />
                      ) : (
                        <p {...stylex.props(s.moverResult)}>
                          {month.name} is closed. You budgeted {exact(standings[index].budget)} and spent {exact(standings[index].spent)}.
                        </p>
                      )}
                    </BudgetRow>
                  );
                })}
              </section>
              {!isDocked && side}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={336} padding={0} hasDivider label="This month">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Dialog isOpen={isAdding} onOpenChange={setIsAdding} purpose="form" width={420} padding={5} aria-label="Add expense">
        <AddExpense
          onClose={() => setIsAdding(false)}
          onAdd={(envelope, place, cents) => {
            setAdded(current => [...current, {id: \`new-\${current.length}\`, envelope, place, cents, day: 18}]);
            setMonthId(OPEN_MONTH);
            setIsAdding(false);
            showToast({body: \`Added \${exact(cents)} at \${place} to \${nameOf(envelope)}\`, uniqueID: 'add'});
          }}
        />
      </Dialog>
    </div>
  );
}

function PurchaseList({month, items}: {month: Month; items: Purchase[]}) {
  const sorted = [...items].sort((a, b) => b.day - a.day);
  return (
    <div>
      <Heading level={3} xstyle={s.openTitle}>
        Purchases
      </Heading>
      {sorted.length === 0 && <p {...stylex.props(s.moverResult)}>Nothing bought yet.</p>}
      {sorted.map(item => (
        <div key={item.id} {...stylex.props(s.purchase)}>
          <span {...stylex.props(s.quiet, s.num)}>
            {month.short} {item.day}
          </span>
          <span {...stylex.props(s.clip)}>{item.place}</span>
          <span {...stylex.props(s.num)}>{exact(item.cents)}</span>
        </div>
      ))}
    </div>
  );
}

// ============= MOVE MONEY =============

interface MoveMoneyProps {
  to: string;
  draft: Draft;
  standings: Standing[];
  savings: number;
  spare: (id: string) => number;
  onChange: (draft: Draft) => void;
  onCancel: () => void;
  onMove: () => void;
}

function MoveMoney({to, draft, standings, savings, spare, onChange, onCancel, onMove}: MoveMoneyProps) {
  const target = standings.find(item => item.id === to);
  const short = target == null ? 0 : target.spent - target.budget;
  const available = spare(draft.from);
  const after = -short + draft.cents;
  const options = [
    ...standings
      .filter(item => item.id !== to && item.budget > item.spent)
      .map(item => ({value: item.id, label: \`\${nameOf(item.id)}, \${exact(item.budget - item.spent)} left\`})),
    {value: SAVINGS, label: \`Savings, \${exact(savings)}\`},
  ];
  return (
    <div {...stylex.props(s.mover)}>
      <Selector
        label="Take money from"
        options={options}
        value={draft.from}
        onChange={from => onChange({from, cents: Math.min(spare(from), draft.cents > 0 ? draft.cents : Math.max(0, short))})}
      />
      <Slider
        label="Amount"
        valueDisplay="text"
        min={0}
        max={available}
        step={25}
        value={draft.cents}
        formatValue={exact}
        onChange={(cents: number) => onChange({...draft, cents})}
      />
      <p role="status" {...stylex.props(s.moverResult)}>
        {draft.cents === 0 ? (
          \`Choose how much to add to \${nameOf(to)}.\`
        ) : (
          <>
            {nameOf(to)} will {after < 0 ? 'still be ' : 'have '}
            <span {...stylex.props(s.strong, s.num)}>
              {exact(after)} {after < 0 ? 'over' : 'left'}
            </span>
            . {nameOf(draft.from)} will have <span {...stylex.props(s.strong, s.num)}>{exact(available - draft.cents)}</span>
            {draft.from === SAVINGS ? '.' : ' left.'}
          </>
        )}
      </p>
      <div {...stylex.props(s.actions)}>
        <Button variant="primary" label={draft.cents === 0 ? 'Move money' : \`Move \${exact(draft.cents)}\`} isDisabled={draft.cents === 0} onClick={onMove} />
        <Button variant="ghost" label="Cancel" onClick={onCancel} />
      </div>
    </div>
  );
}

// ============= MONTH PANEL =============

interface MonthPanelProps {
  month: Month;
  isLive: boolean;
  budget: number;
  savings: number;
  moves: Move[];
  paid: string[];
  isStacked: boolean;
  onPay: (id: string, isPaid: boolean) => void;
  onUndo: (id: number) => void;
}

function MonthPanel({month, isLive, budget, savings, moves, paid, isStacked, onPay, onUndo}: MonthPanelProps) {
  const parts = [
    {label: 'Bills', cents: BILLS_TOTAL, color: 'var(--bt-bills)'},
    {label: 'Budgets', cents: budget, color: 'var(--bt-fill)'},
    {label: 'Savings', cents: savings, color: 'var(--bt-savings)'},
  ];
  const due = BILLS.filter(bill => !paid.includes(bill.id)).reduce((total, bill) => total + bill.cents, 0);
  return (
    <div {...stylex.props(s.side, isStacked && s.sideStacked)}>
      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            {month.name} income
          </Heading>
          <span {...stylex.props(s.num, s.strong)}>{whole(month.income)}</span>
        </div>
        <div aria-hidden="true" {...stylex.props(s.split)}>
          {parts.map(part => (
            <span key={part.label} {...stylex.props(s.splitPart)} style={{width: \`\${(part.cents / month.income) * 100}%\`, backgroundColor: part.color}} />
          ))}
        </div>
        {parts.map(part => (
          <div key={part.label} {...stylex.props(s.legendRow)}>
            <span {...stylex.props(s.swatch)} style={{backgroundColor: part.color}} />
            {part.label}
            <span {...stylex.props(s.legendValue, s.num)}>{exact(part.cents)}</span>
          </div>
        ))}
      </section>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            Bills
          </Heading>
          <span {...stylex.props(s.num, s.quiet)}>{due > 0 ? \`\${whole(due)} to pay\` : 'All paid'}</span>
        </div>
        {BILLS.map(bill => {
          const isPaid = paid.includes(bill.id);
          return (
            <div key={bill.id} {...stylex.props(s.bill)}>
              <CheckboxInput
                size="sm"
                label={\`\${bill.name} paid\`}
                isLabelHidden
                value={isPaid}
                isReadOnly={!isLive}
                onChange={checked => onPay(bill.id, checked)}
              />
              <span {...stylex.props(s.billName, s.clip, isPaid && s.quiet)}>{bill.name}</span>
              <span {...stylex.props(s.quiet, s.num)}>
                {month.short} {bill.day}
              </span>
              <span {...stylex.props(s.num, isPaid && s.quiet)} style={{minWidth: 76, textAlign: 'end'}}>
                {exact(bill.cents)}
              </span>
            </div>
          );
        })}
      </section>

      {moves.length > 0 && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={2} xstyle={s.sectionTitle}>
              Money moved
            </Heading>
          </div>
          {[...moves].reverse().map(move => (
            <div key={move.id} {...stylex.props(s.moveRow)}>
              <div {...stylex.props(s.moveText)}>
                <div {...stylex.props(s.num)}>
                  {exact(move.cents)}{' '}
                  <span {...stylex.props(s.quiet)}>
                    on {month.short} {move.day}
                  </span>
                </div>
                <div {...stylex.props(s.quiet, s.clip)}>
                  {nameOf(move.from)} to {nameOf(move.to)}
                </div>
              </div>
              <Button size="sm" variant="ghost" label={\`Undo move to \${nameOf(move.to)}\`} onClick={() => onUndo(move.id)}>
                Undo
              </Button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

// ============= ADD EXPENSE =============

interface AddExpenseProps {
  onClose: () => void;
  onAdd: (envelope: string, place: string, cents: number) => void;
}

function AddExpense({onClose, onAdd}: AddExpenseProps) {
  const [amount, setAmount] = useState<number | null>(null);
  const [place, setPlace] = useState('');
  const [envelope, setEnvelope] = useState('groceries');
  const [isChecked, setIsChecked] = useState(false);
  const needsAmount = amount == null || amount <= 0;
  const needsPlace = place.trim() === '';
  const submit = () => {
    if (needsAmount || needsPlace) {
      setIsChecked(true);
      return;
    }
    onAdd(envelope, place.trim(), Math.round((amount ?? 0) * 100));
  };
  return (
    <>
      <DialogHeader style={{margin: '-20px -20px 0'}} title="Add expense" onOpenChange={onClose} />
      <div {...stylex.props(s.form)}>
        <NumberInput
          label="Amount"
          units="USD"
          placeholder="0.00"
          hasAutoFocus
          hasClear
          min={0}
          step={0.01}
          value={amount}
          onChange={setAmount}
          onEnter={submit}
          status={isChecked && needsAmount ? {type: 'error', message: 'Enter an amount'} : undefined}
        />
        <TextInput
          label="Place"
          placeholder="Where you bought it"
          value={place}
          onChange={setPlace}
          onEnter={submit}
          status={isChecked && needsPlace ? {type: 'error', message: 'Enter a place'} : undefined}
        />
        <Selector
          label="Budget"
          options={ENVELOPES.map(item => ({value: item.id, label: item.name}))}
          value={envelope}
          onChange={setEnvelope}
        />
        <div {...stylex.props(s.formEnd)}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button variant="primary" label="Add expense" onClick={submit} />
        </div>
      </div>
    </>
  );
}
`;export{e as default};