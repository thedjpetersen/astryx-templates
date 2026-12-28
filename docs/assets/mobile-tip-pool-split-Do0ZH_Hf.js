var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Splitshift: closing time at a restaurant. Tonight's tips go in, six envelopes
 * come out, and not one cent is left over.
 *
 * Frame, splitting: counter with the night's total, cash and cards | the guest
 * check, one line per person | dock.
 * Frame, paying: header | what the drawer needs | an envelope per person, with
 * the actual bills in it | dock.
 *
 * The arithmetic is whole cents and whole quarter hours, never floats. A share is
 * hours times points. Leftover cents go to the largest remainders. Cash is dealt
 * in whole dollars so nobody hunts for pennies; the rest of each share is on the
 * next paycheck. Both columns always add up to what was counted.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, bottle green for the house, bill green, and
 * brown paper for envelopes.
 *
 * Fixture policy: one fixed Friday dinner. No clock is read.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, ChevronLeftIcon, MinusIcon, PlusIcon, ScaleIcon} from 'lucide-react';

// ============= DATA =============

type RoleId = 'server' | 'bar' | 'runner' | 'busser' | 'host';
type Points = Record<RoleId, number>;
type Person = {id: string; name: string; role: RoleId; quarters: number};

const ROLES: {id: RoleId; name: string}[] = [
  {id: 'server', name: 'Server'},
  {id: 'bar', name: 'Bartender'},
  {id: 'runner', name: 'Food runner'},
  {id: 'busser', name: 'Busser'},
  {id: 'host', name: 'Host'},
];

const HOUSE_POINTS: Points = {server: 10, bar: 9, runner: 7, busser: 6, host: 5};

const CREW: Person[] = [
  {id: 'maya', name: 'Maya', role: 'server', quarters: 26},
  {id: 'diego', name: 'Diego', role: 'server', quarters: 24},
  {id: 'priya', name: 'Priya', role: 'bar', quarters: 30},
  {id: 'tom', name: 'Tom', role: 'runner', quarters: 20},
  {id: 'lena', name: 'Lena', role: 'busser', quarters: 22},
  {id: 'sam', name: 'Sam', role: 'host', quarters: 16},
];

const BENCH: Person[] = [
  {id: 'rosa', name: 'Rosa', role: 'busser', quarters: 12},
  {id: 'kenji', name: 'Kenji', role: 'server', quarters: 16},
];

const BILLS = [20, 10, 5, 1] as const;
type Bill = (typeof BILLS)[number];
type Stack = Record<Bill, number>;

const DRAWER: Stack = {20: 6, 10: 6, 5: 5, 1: 9};
const CARD_CENTS = 35303;

// ============= ARITHMETIC =============

/** Splits a whole number by weight. Leftovers go to the largest remainders. */
function deal(total: number, weights: number[]): number[] {
  const sum = weights.reduce((all, each) => all + each, 0);
  if (sum === 0) return weights.map(() => 0);
  const shares = weights.map(weight => Math.floor((total * weight) / sum));
  let left = total - shares.reduce((all, each) => all + each, 0);
  const order = weights
    .map((weight, index) => ({index, rest: (total * weight) % sum}))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const {index} of order) {
    if (left === 0) break;
    shares[index] += 1;
    left -= 1;
  }
  return shares;
}

function stackValue(stack: Stack): number {
  return BILLS.reduce((all, bill) => all + bill * stack[bill], 0);
}

type Share = {person: Person; weight: number; cents: number; cash: number; pay: number; bills: Bill[]};

function split(crew: Person[], points: Points, drawer: Stack, cards: number): {shares: Share[]; short: number} {
  const dollars = stackValue(drawer);
  const weights = crew.map(person => person.quarters * points[person.role]);
  const totals = deal(dollars * 100 + cards, weights);
  const cash = deal(dollars, weights);
  // With hardly any card tips a rounded-up dollar could pass somebody's share.
  let spare = 0;
  cash.forEach((amount, index) => {
    const most = Math.floor(totals[index] / 100);
    if (amount > most) {
      spare += amount - most;
      cash[index] = most;
    }
  });
  totals.forEach((total, index) => {
    const room = Math.min(spare, Math.floor(total / 100) - cash[index]);
    cash[index] += room;
    spare -= room;
  });
  const stock = {...drawer};
  let short = 0;
  const shares = crew.map((person, index) => {
    let need = cash[index];
    const bills: Bill[] = [];
    for (const bill of BILLS) {
      while (need >= bill && stock[bill] > 0) {
        bills.push(bill);
        stock[bill] -= 1;
        need -= bill;
      }
    }
    // Whatever the drawer cannot make has to be changed first.
    short += need;
    for (const bill of BILLS) {
      while (need >= bill) {
        bills.push(bill);
        need -= bill;
      }
    }
    return {
      person,
      weight: weights[index],
      cents: totals[index],
      cash: cash[index],
      pay: totals[index] - cash[index] * 100,
      bills: bills.sort((a, b) => b - a),
    };
  });
  return {shares, short};
}

/** Names what was handed over, so changing the split asks for that envelope again. */
function stub(share: Share): string {
  return \`\${share.person.id} \${share.cash} \${share.pay}\`;
}

function money(cents: number): string {
  const whole = Math.floor(cents / 100).toLocaleString('en-US');
  return \`$\${whole}.\${String(cents % 100).padStart(2, '0')}\`;
}

function hours(quarters: number): string {
  const whole = Math.floor(quarters / 4);
  return \`\${whole}\${['', '¼', '½', '¾'][quarters % 4]}\`.replace(/^0(?=[¼½¾])/, '');
}

function roleName(id: RoleId): string {
  return ROLES.find(role => role.id === id)?.name ?? '';
}

// ============= MONEY PICTURES =============

const BILL_FILL: Record<Bill, string> = {20: '#8FBF8B', 10: '#D9C07A', 5: '#A9A3CC', 1: '#B9CDBB'};
const BILL_INK: Record<Bill, string> = {20: '#1D4A2A', 10: '#594310', 5: '#38305F', 1: '#2F4A38'};

function BillArt({bill, x, y, turn = 0}: {bill: Bill; x: number; y: number; turn?: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) rotate(\${turn} 38 17)\`}>
      <rect width="78" height="36" rx="3" fill={BILL_FILL[bill]} stroke={BILL_INK[bill]} strokeOpacity="0.5" />
      <rect x="4" y="4" width="70" height="28" rx="2" fill="none" stroke={BILL_INK[bill]} strokeOpacity="0.45" />
      <ellipse cx="43" cy="18" rx="10" ry="11.5" fill={BILL_INK[bill]} fillOpacity="0.2" />
      <circle cx="43" cy="14.5" r="3.8" fill={BILL_INK[bill]} fillOpacity="0.55" />
      <path d="M36 26Q43 17 50 26Z" fill={BILL_INK[bill]} fillOpacity="0.55" />
      <text x="6" y="17" fill={BILL_INK[bill]} {...stylex.props(s.billText)}>
        {bill}
      </text>
    </g>
  );
}

/** The two things tips arrive as: a fan of notes and a card slip. */
function CashArt() {
  return (
    <svg width="86" height="50" viewBox="0 0 86 50" aria-hidden="true" {...stylex.props(s.sourceArt)}>
      <BillArt bill={5} x={2} y={11} turn={-12} />
      <BillArt bill={10} x={4} y={9} turn={-4} />
      <BillArt bill={20} x={6} y={8} turn={5} />
    </svg>
  );
}

function CardArt() {
  return (
    <svg width="78" height="50" viewBox="0 0 78 50" aria-hidden="true" {...stylex.props(s.sourceArt)}>
      <path d="M34 2H72V44L67.500 41L63 44L58.500 41L54 44L49.500 41L45 44L40.500 41L34 44Z" fill="#FFFDF5" />
      <path d="M41 10H65M41 16H58M41 22H65" stroke="#A8B0A4" strokeWidth="2" strokeLinecap="round" />
      <rect x="2" y="13" width="50" height="33" rx="5" fill="#E8674A" />
      <rect x="2" y="19" width="50" height="7" fill="#7E2B1C" />
      <rect x="8" y="33" width="16" height="4" rx="2" fill="#FFD9C9" />
    </svg>
  );
}

function Envelope({share, isPaid}: {share: Share; isPaid: boolean}) {
  const count = share.bills.length;
  const step = count > 1 ? Math.min(20, 62 / (count - 1)) : 0;
  const start = (166 - (78 + step * (count - 1))) / 2;
  return (
    <svg viewBox="0 0 166 158" aria-hidden="true" {...stylex.props(s.envelopeArt)}>
      {!isPaid && <path d="M4 60L83 8L162 60Z" fill="var(--kraft-back)" />}
      <g {...stylex.props(s.bills, isPaid && s.billsIn)}>
        {share.bills.map((bill, index) => (
          <BillArt
            key={\`\${bill}-\${index}\`}
            bill={bill}
            x={start + index * step}
            y={26 - (index % 2) * 5}
            turn={count > 1 ? -5 + (10 * index) / (count - 1) : 0}
          />
        ))}
      </g>
      <path d="M4 58Q4 52 10 55L83 88L156 55Q162 52 162 58V148Q162 156 154 156H12Q4 156 4 148Z" fill="var(--kraft)" />
      <path d="M10 55L83 88L156 55" fill="none" stroke="var(--kraft-line)" strokeWidth="1.500" />
      {isPaid && (
        <g>
          <path d="M4 57L83 105L162 57Q160 52 154 52H12Q6 52 4 57Z" fill="var(--kraft-flap)" stroke="var(--kraft-line)" strokeWidth="1.500" />
          <circle cx="83" cy="88" r="13" fill="#1C5B45" />
          <path d="M77 88L81.500 92.500L90 84" fill="none" stroke="#FFF" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#F6F2E9, #14120E)',
  '--color-background-body': 'light-dark(#E8E2D5, #0A0907)',
  '--color-background-muted': 'light-dark(rgba(40,34,20,.08), rgba(255,255,255,.11))',
  '--color-neutral': 'light-dark(rgba(40,34,20,.08), rgba(255,255,255,.11))',
  '--color-text-secondary': 'light-dark(#5C5747, #B4AD9C)',
  '--color-border': 'light-dark(rgba(50,42,20,.16), rgba(255,250,235,.15))',
  '--color-accent': 'light-dark(#1C5B45, #8ED6B2)',
  '--color-text-accent': 'light-dark(#1C5B45, #8ED6B2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06251A)',
  '--color-accent-muted': 'light-dark(#DCEBDD, #1E3A2E)',
  '--counter': 'light-dark(#174D3A, #0E3226)',
  '--check': 'light-dark(#FFFEFA, #211E18)',
  '--rule': 'light-dark(#D7E5D8, #38382F)',
  '--fill': 'light-dark(#2F8A66, #66BD96)',
  '--kraft': 'light-dark(#D8B384, #8C6A43)',
  '--kraft-back': 'light-dark(#B88F5C, #5F452A)',
  '--kraft-flap': 'light-dark(#E2C095, #9B784E)',
  '--kraft-line': 'light-dark(#A87F4C, #5F452A)',
  '--kraft-ink': 'light-dark(#33220E, #FFF3DE)',
} as unknown as CSSProperties;

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '31px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  iconTap: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    opacity: {default: 1, ':disabled': 0.3},
  },
  step: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
    opacity: {default: 1, ':disabled': 0.35},
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  counter: {
    position: 'relative',
    paddingBlockEnd: '52px',
    color: '#FFFFFF',
    backgroundColor: 'var(--counter)',
  },
  points: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    height: '44px',
    paddingInline: '12px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255,255,255,.12)'},
  },
  total: {
    margin: 0,
    paddingInline: '20px',
    color: '#FFFFFF',
    fontSize: '54px',
    lineHeight: '60px',
    fontWeight: 700,
    letterSpacing: '-0.035em',
    fontVariantNumeric: 'tabular-nums',
  },
  sources: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', paddingInline: '20px', marginBlockStart: '14px'},
  source: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '4px',
    minHeight: '70px',
    paddingInlineStart: '14px',
    paddingInlineEnd: '10px',
    borderRadius: '18px',
    backgroundColor: {default: 'rgba(255,255,255,.12)', ':hover': 'rgba(255,255,255,.18)'},
  },
  sourceArt: {flexShrink: 0, display: {default: 'block', '@media (max-width: 359px)': 'none'}},
  sourceName: {display: 'block', fontSize: '15px', lineHeight: '20px'},
  sourceValue: {display: 'block', fontSize: '18px', lineHeight: '24px', fontWeight: 700},
  check: {
    position: 'relative',
    marginInline: '12px',
    marginBlockStart: '-36px',
    marginBlockEnd: '24px',
    paddingBlockStart: '6px',
    backgroundColor: 'var(--check)',
    borderStartStartRadius: '8px',
    borderStartEndRadius: '8px',
    filter: 'drop-shadow(0 6px 10px rgba(30,24,8,.16))',
  },
  line: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 54px 88px',
    alignItems: 'center',
    columnGap: '6px',
    width: '100%',
    minHeight: '64px',
    paddingInline: '16px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  track: {position: 'absolute', insetInline: '16px', insetBlockEnd: '0px', height: '3px', backgroundColor: 'var(--rule)'},
  fill: {
    display: 'block',
    height: '100%',
    backgroundColor: 'var(--fill)',
    transitionProperty: 'width',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  hoursCell: {textAlign: 'end', fontSize: '16px', fontVariantNumeric: 'tabular-nums'},
  amount: {
    textAlign: 'end',
    fontSize: '19px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
    fontVariantNumeric: 'tabular-nums',
  },
  sum: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    minHeight: '56px',
    paddingInline: '16px',
    fontSize: '16px',
    fontWeight: 600,
  },
  add: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    height: '44px',
    marginInlineStart: '-4px',
    paddingInline: '6px',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
  },
  tear: {
    position: 'absolute',
    insetInline: '0px',
    insetBlockStart: 'calc(100% - 1px)',
    display: 'block',
    width: '100%',
    height: '9px',
    fill: 'var(--check)',
  },

  drawer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '8px',
    paddingInline: '20px',
    paddingBlockStart: '10px',
  },
  slot: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    paddingBlockStart: '10px',
    paddingBlockEnd: '8px',
    borderRadius: '14px',
    color: '#FFFFFF',
    backgroundColor: 'var(--counter)',
    fontSize: '16px',
    lineHeight: '22px',
    fontWeight: 600,
  },
  paidCount: {paddingInlineEnd: '10px'},
  drawerNote: {paddingInline: '20px', paddingBlockStart: '10px', paddingBlockEnd: '14px'},
  envelopes: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    columnGap: '14px',
    rowGap: '10px',
    paddingInline: '20px',
    paddingBlockEnd: '28px',
  },
  envelope: {position: 'relative', display: 'block', borderRadius: '14px'},
  envelopeArt: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  envelopeText: {
    position: 'absolute',
    insetInline: '15px',
    insetBlockEnd: '10px',
    color: 'var(--kraft-ink)',
  },
  envelopeName: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', fontSize: '17px', lineHeight: '22px', fontWeight: 700},
  envelopeCash: {fontSize: '22px', letterSpacing: '-0.02em'},
  envelopePay: {display: 'block', fontSize: '14px', lineHeight: '19px'},
  bills: {
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,.7,.2,1)',
  },
  billsIn: {transform: 'translateY(64px)'},
  billText: {fontSize: '12px', fontWeight: 700},

  sheetTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px'},
  stepRow: {display: 'flex', alignItems: 'center', gap: '10px', minHeight: '52px'},
  stepValue: {width: '56px', textAlign: 'center', fontSize: '20px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  jobs: {display: 'flex', flexDirection: 'column', marginBlockStart: '-6px'},
  job: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '48px',
    marginInline: '-10px',
    paddingInline: '10px',
    borderRadius: '14px',
    fontSize: '16px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  jobOn: {fontWeight: 600, color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)'},
  tick: {width: '20px', height: '20px'},
  cardInput: {
    width: '132px',
    height: '48px',
    boxSizing: 'border-box',
    paddingInline: '14px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: '14px',
    fontFamily: 'inherit',
    fontSize: '18px',
    fontWeight: 600,
    textAlign: 'end',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-muted)',
    outlineWidth: {default: '0px', ':focus': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  divide: {
    paddingBlockStart: '14px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
});

// ============= PIECES =============

function StepRow({
  label,
  value,
  onLess,
  onMore,
  bill,
  isLeast,
}: {
  label: string;
  value: string;
  onLess: () => void;
  onMore: () => void;
  bill?: Bill;
  isLeast: boolean;
}) {
  return (
    <div {...stylex.props(s.stepRow)}>
      {bill != null && (
        <svg width="80" height="38" viewBox="-1 -1 80 38" aria-hidden="true">
          <BillArt bill={bill} x={0} y={0} />
        </svg>
      )}
      <span {...stylex.props(shell.body, shell.grow)}>{bill == null ? label : ''}</span>
      <button type="button" aria-label={\`Fewer: \${label}\`} disabled={isLeast} onClick={onLess} {...stylex.props(shell.tap, shell.step)}>
        <Icon icon={MinusIcon} size="sm" />
      </button>
      <output {...stylex.props(s.stepValue)}>{value}</output>
      <button type="button" aria-label={\`More: \${label}\`} onClick={onMore} {...stylex.props(shell.tap, shell.step)}>
        <Icon icon={PlusIcon} size="sm" />
      </button>
    </div>
  );
}

// ============= PAGE =============

type Sheet = 'none' | 'person' | 'tips' | 'points';

export default function MobileTipPoolSplit() {
  const [crew, setCrew] = useState(CREW);
  const [points, setPoints] = useState(HOUSE_POINTS);
  const [drawer, setDrawer] = useState(DRAWER);
  const [cards, setCards] = useState(CARD_CENTS);
  const [cardText, setCardText] = useState((CARD_CENTS / 100).toFixed(2));
  const [isPaying, setIsPaying] = useState(false);
  const [paid, setPaid] = useState<string[]>([]);
  const [sheet, setSheet] = useState<Sheet>('none');
  const [openId, setOpenId] = useState(CREW[0].id);

  const {shares, short} = split(crew, points, drawer, cards);
  const cash = stackValue(drawer);
  const total = cash * 100 + cards;
  const allWeight = shares.reduce((all, share) => all + share.weight, 0);
  const most = Math.max(1, ...shares.map(share => share.cents));
  const next = BENCH.find(person => !crew.some(each => each.id === person.id));
  const open = shares.find(share => share.person.id === openId) ?? shares[0];
  const paidCount = shares.filter(share => paid.includes(stub(share))).length;
  const waiting = shares.find(share => !paid.includes(stub(share)));

  const change = (id: string, patch: Partial<Person>) =>
    setCrew(list => list.map(person => (person.id === id ? {...person, ...patch} : person)));
  const show = (id: string) => {
    setOpenId(id);
    setSheet('person');
  };
  const closeSheet = (isOpen: boolean) => {
    if (!isOpen) setSheet('none');
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        {isPaying ? (
          <>
            <header {...stylex.props(shell.header)} style={{paddingInlineStart: 8}}>
              <button
                type="button"
                aria-label="Back to the split"
                onClick={() => setIsPaying(false)}
                {...stylex.props(shell.tap, shell.iconTap)}>
                <Icon icon={ChevronLeftIcon} size="md" />
              </button>
              <Heading level={1} xstyle={[shell.brand, shell.grow]}>
                \${cash} in cash
              </Heading>
              <span aria-live="polite" {...stylex.props(shell.note, s.paidCount)}>
                {paidCount} of {shares.length} handed over
              </span>
            </header>
            <main key="pay" {...stylex.props(shell.scroll)}>
              <div {...stylex.props(s.drawer)}>
                {BILLS.map(bill => (
                  <div key={bill} {...stylex.props(s.slot)}>
                    <svg width="66" height="31" viewBox="-1 -1 80 38" aria-hidden="true">
                      <BillArt bill={bill} x={0} y={0} />
                    </svg>
                    <span {...stylex.props(shell.num)}>
                      {shares.reduce((all, share) => all + share.bills.filter(each => each === bill).length, 0)} × \${bill}
                    </span>
                  </div>
                ))}
              </div>
              <p {...stylex.props(shell.note, s.drawerNote)}>
                {short === 0
                  ? 'You have the right bills in the drawer. The rest of each share goes on the next paycheck.'
                  : \`Change $\${short} of big bills into small ones first, then you can fill every envelope.\`}
              </p>
              <div {...stylex.props(s.envelopes)}>
                {shares.map(share => {
                  const isPaid = paid.includes(stub(share));
                  return (
                    <button
                      key={share.person.id}
                      type="button"
                      aria-pressed={isPaid}
                      aria-label={\`\${share.person.name}, $\${share.cash} cash, \${money(share.pay)} on paycheck\${isPaid ? ', handed over' : ''}\`}
                      onClick={() =>
                        setPaid(list =>
                          isPaid ? list.filter(each => each !== stub(share)) : [...list, stub(share)],
                        )
                      }
                      {...stylex.props(shell.tap, s.envelope)}>
                      <Envelope share={share} isPaid={isPaid} />
                      <span {...stylex.props(s.envelopeText)}>
                        <span {...stylex.props(s.envelopeName)}>
                          {share.person.name}
                          <span {...stylex.props(s.envelopeCash, shell.num)}>\${share.cash}</span>
                        </span>
                        <span {...stylex.props(s.envelopePay)}>{money(share.pay)} on payday</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </main>
          </>
        ) : (
          <main key="split" {...stylex.props(shell.scroll)}>
            <div {...stylex.props(s.counter)}>
              <header {...stylex.props(shell.header)}>
                <Heading level={1} xstyle={[shell.brand, shell.grow]} style={{color: 'inherit'}}>
                  Friday dinner tips
                </Heading>
                <button type="button" onClick={() => setSheet('points')} {...stylex.props(shell.tap, s.points)}>
                  <Icon icon={ScaleIcon} size="sm" />
                  Points
                </button>
              </header>
              <p {...stylex.props(s.total)}>{money(total)}</p>
              <div {...stylex.props(s.sources)}>
                <button
                  type="button"
                  aria-label={\`Cash, \${money(cash * 100)}. Count again\`}
                  onClick={() => setSheet('tips')}
                  {...stylex.props(shell.tap, s.source)}>
                  <span>
                    <span {...stylex.props(s.sourceName)}>Cash</span>
                    <span {...stylex.props(s.sourceValue, shell.num)}>\${cash}</span>
                  </span>
                  <CashArt />
                </button>
                <button
                  type="button"
                  aria-label={\`Cards, \${money(cards)}. Change\`}
                  onClick={() => setSheet('tips')}
                  {...stylex.props(shell.tap, s.source)}>
                  <span>
                    <span {...stylex.props(s.sourceName)}>Cards</span>
                    <span {...stylex.props(s.sourceValue, shell.num)}>{money(cards)}</span>
                  </span>
                  <CardArt />
                </button>
              </div>
            </div>
            <div {...stylex.props(s.check)}>
              {shares.map(({person, cents}) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => show(person.id)}
                  aria-label={\`\${person.name}, \${roleName(person.role)}, \${hours(person.quarters)} hours, \${money(cents)}. Edit\`}
                  {...stylex.props(shell.tap, s.line)}>
                  <span>
                    <span {...stylex.props(shell.strong)}>{person.name}</span>
                    <br />
                    <span {...stylex.props(shell.note)}>
                      {roleName(person.role)}, {points[person.role]} pts
                    </span>
                  </span>
                  <span {...stylex.props(s.hoursCell)}>{hours(person.quarters)} hr</span>
                  <span {...stylex.props(s.amount)}>{money(cents)}</span>
                  <span aria-hidden="true" {...stylex.props(s.track)}>
                    <span {...stylex.props(s.fill)} style={{width: \`\${(cents / most) * 100}%\`}} />
                  </span>
                </button>
              ))}
              <div {...stylex.props(s.sum)}>
                {next ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCrew(list => [...list, next]);
                      show(next.id);
                    }}
                    {...stylex.props(shell.tap, s.add)}>
                    <Icon icon={PlusIcon} size="sm" />
                    Add {next.name}
                  </button>
                ) : (
                  <span>Everyone is in</span>
                )}
                <span {...stylex.props(shell.num)}>{hours(crew.reduce((all, person) => all + person.quarters, 0))} hours</span>
              </div>
              <svg viewBox="0 0 366 10" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.tear)}>
                <path d={\`M0 0H366V2\${Array.from({length: 24}, (_, i) => \`L\${358.4 - i * 15.25} 10L\${350.75 - i * 15.25} 2\`).join('')}Z\`} />
              </svg>
            </div>
          </main>
        )}

        <footer {...stylex.props(shell.dock)}>
          {isPaying ? (
            <Button
              label={waiting ? \`Hand \${waiting.person.name} $\${waiting.cash}\` : 'Close out the night'}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                if (waiting) setPaid(list => [...list, stub(waiting)]);
                else {
                  setPaid([]);
                  setIsPaying(false);
                }
              }}
            />
          ) : (
            <Button
              label="Fill the envelopes"
              variant="primary"
              width="100%"
              isDisabled={allWeight === 0 || total === 0}
              xstyle={shell.cta}
              onClick={() => setIsPaying(true)}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={sheet === 'person'}
        onOpenChange={closeSheet}
        label={\`\${open.person.name}'s share\`}
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <div {...stylex.props(s.sheetTop)}>
              <Heading level={2} xstyle={shell.title}>
                {open.person.name}
              </Heading>
              <span aria-live="polite" {...stylex.props(shell.title, shell.num)}>
                {money(open.cents)}
              </span>
            </div>
            <p {...stylex.props(shell.note)}>
              {hours(open.person.quarters) || '0'} hours × {points[open.person.role]} points is {open.weight / 4} of{' '}
              {allWeight / 4} tonight
            </p>
          </div>
          <StepRow
            label="Hours worked"
            value={hours(open.person.quarters) || '0'}
            isLeast={open.person.quarters === 0}
            onLess={() => change(open.person.id, {quarters: open.person.quarters - 1})}
            onMore={() => change(open.person.id, {quarters: Math.min(64, open.person.quarters + 1)})}
          />
          <div role="radiogroup" aria-label="Worked as" {...stylex.props(s.jobs)}>
            {ROLES.map(role => {
              const isOn = role.id === open.person.role;
              return (
                <button
                  key={role.id}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  onClick={() => change(open.person.id, {role: role.id})}
                  {...stylex.props(shell.tap, s.job, isOn && s.jobOn)}>
                  <span {...stylex.props(shell.grow)}>{role.name}</span>
                  <span {...stylex.props(shell.num)}>{points[role.id]} points</span>
                  <span {...stylex.props(s.tick)}>{isOn && <Icon icon={CheckIcon} size="sm" />}</span>
                </button>
              );
            })}
          </div>
          <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setSheet('none')} />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'tips'}
        onOpenChange={closeSheet}
        label="Tonight's tips"
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.sheetTop)}>
            <Heading level={2} xstyle={shell.title}>
              Count the cash
            </Heading>
            <span aria-live="polite" {...stylex.props(shell.title, shell.num)}>
              \${cash}
            </span>
          </div>
          <div>
            {BILLS.map(bill => (
              <StepRow
                key={bill}
                bill={bill}
                label={\`$\${bill} bills\`}
                value={String(drawer[bill])}
                isLeast={drawer[bill] === 0}
                onLess={() => setDrawer(stack => ({...stack, [bill]: Math.max(0, stack[bill] - 1)}))}
                onMore={() => setDrawer(stack => ({...stack, [bill]: stack[bill] + 1}))}
              />
            ))}
          </div>
          <label {...stylex.props(s.stepRow, s.divide)}>
            <span {...stylex.props(shell.body, shell.grow)}>Card tips, from the terminal</span>
            <input
              inputMode="decimal"
              value={cardText}
              onChange={event => {
                const text = event.target.value.replace(/[^\\d.]/g, '');
                setCardText(text);
                const [whole = '', part = ''] = text.split('.');
                setCards(Number(whole || '0') * 100 + Number(part.slice(0, 2).padEnd(2, '0')));
              }}
              onBlur={() => setCardText((cards / 100).toFixed(2))}
              {...stylex.props(s.cardInput)}
            />
          </label>
          <Button
            label={\`Split \${money(total)}\`}
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => setSheet('none')}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'points'}
        onOpenChange={closeSheet}
        label="House points"
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              What an hour is worth
            </Heading>
            <p {...stylex.props(shell.note)}>Tonight each point earns {money(Math.round((total * 4) / Math.max(1, allWeight)))} an hour.</p>
          </div>
          <div>
            {ROLES.map(role => (
              <StepRow
                key={role.id}
                label={role.name}
                value={String(points[role.id])}
                isLeast={points[role.id] === 1}
                onLess={() => setPoints(all => ({...all, [role.id]: Math.max(1, all[role.id] - 1)}))}
                onMore={() => setPoints(all => ({...all, [role.id]: Math.min(20, all[role.id] + 1)}))}
              />
            ))}
          </div>
          <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setSheet('none')} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};