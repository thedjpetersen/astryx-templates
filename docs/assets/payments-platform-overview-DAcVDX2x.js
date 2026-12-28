var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Payments Platform Overview: the home screen of Ledgerline, which answers two
 * questions for a business: how much came in, and where did it go.
 *
 * Frame: 64px bar; the volume with a chart you can read day by day; the flow, a
 * river from what customers paid to what reached the bank, with fees, refunds,
 * and disputes splitting off on the way; then the latest payments beside the
 * disputes that need an answer.
 *
 * One ledger drives all of it. Take a payment and today's point rises and the
 * river widens; refund one and that branch grows. Refunds and disputes in the
 * river filter the table. Test mode swaps the whole ledger.
 *
 * Responsive contract:
 * - >1080px: payments and disputes side by side.
 * - <=1080px: disputes move above payments.
 * - <=720px: the river becomes a list of bars; rows keep name, amount, status.
 *
 * Fixture policy: fixed ledger ending Thursday, July 9, 2026. No clocks,
 * randomness, or network.
 */

import {useState, type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {PlusIcon} from 'lucide-react';

// ============= LEDGER =============

type State = 'paid' | 'refunded' | 'disputed';
type Range = '7' | '14' | '28';

interface Payment {
  id: string;
  who: string;
  what: string;
  cents: number;
  card: string;
  tone: string;
  when: string;
  state: State;
}
interface Dispute {
  id: string;
  payment: string;
  claim: string;
  days: number;
  isSent?: boolean;
}
interface Ledger {
  days: number[];
  payments: Payment[];
  disputes: Dispute[];
  /** Refunded since the page opened, on top of the period's own refunds. */
  extra: number;
}

const HISTORY = 56;
const WOBBLE = [0, 38, -21, 54, -33, 12, 61, -46, 27, 9, -14, 48, -28, 35, -52, 20, 44, -9, 31, -37, 16];
/** Sunday first. A furniture shop sells on weekdays. */
const WEEK = [0.54, 0.94, 1, 1.02, 1.08, 1.12, 0.62];

/** 56 daily totals in cents, oldest first; the last one is today, still open. */
function history(scale: number): number[] {
  return Array.from({length: HISTORY}, (_, i) => {
    const base = 742_000 + i * 5_200 + WOBBLE[i % WOBBLE.length] * 1_650;
    const day = base * WEEK[(i + 5) % 7] * (i === HISTORY - 1 ? 0.71 : 1);
    return Math.round((day * scale) / 100) * 100 + ((i * 37) % 100);
  });
}

const CARDS = {blue: '#3D6BE0', red: '#D8553F', green: '#2F8F6B', ink: '#4B4F68'};

const LIVE: Ledger = {
  days: history(1),
  extra: 0,
  payments: [
    {
      id: 'p1',
      who: 'Oak & Ember',
      what: 'Table and six chairs',
      cents: 284_000,
      card: '4242',
      tone: CARDS.blue,
      when: '11:42 AM',
      state: 'paid',
    },
    {
      id: 'p2',
      who: 'Rosa Delgado',
      what: 'Walnut desk',
      cents: 96_000,
      card: '1881',
      tone: CARDS.red,
      when: '11:18 AM',
      state: 'paid',
    },
    {
      id: 'p3',
      who: 'Halden Hotel',
      what: 'Lobby bench, deposit',
      cents: 150_000,
      card: '0005',
      tone: CARDS.ink,
      when: '10:55 AM',
      state: 'paid',
    },
    {
      id: 'p4',
      who: 'Jun Watanabe',
      what: 'Reading lamp',
      cents: 18_400,
      card: '9424',
      tone: CARDS.green,
      when: '10:31 AM',
      state: 'refunded',
    },
    {
      id: 'p5',
      who: 'Priya Raman',
      what: 'Bookshelf, oak',
      cents: 72_500,
      card: '4444',
      tone: CARDS.red,
      when: '9:47 AM',
      state: 'paid',
    },
    {
      id: 'p6',
      who: 'Tom Achterberg',
      what: 'Bed frame',
      cents: 129_900,
      card: '3220',
      tone: CARDS.blue,
      when: '9:12 AM',
      state: 'disputed',
    },
    {
      id: 'p7',
      who: 'Marlow Studio',
      what: 'Four stools',
      cents: 64_800,
      card: '7717',
      tone: CARDS.ink,
      when: 'Yesterday',
      state: 'paid',
    },
    {
      id: 'p8',
      who: 'Elif Kaya',
      what: 'Side table',
      cents: 32_000,
      card: '5100',
      tone: CARDS.green,
      when: 'Yesterday',
      state: 'refunded',
    },
    {
      id: 'p9',
      who: 'Ben Osei',
      what: 'Coat rack',
      cents: 14_900,
      card: '6011',
      tone: CARDS.blue,
      when: 'Yesterday',
      state: 'paid',
    },
    {
      id: 'p10',
      who: 'Clara Voss',
      what: 'Dining table',
      cents: 218_000,
      card: '2223',
      tone: CARDS.red,
      when: 'Jul 6',
      state: 'disputed',
    },
  ],
  disputes: [
    {id: 'd1', payment: 'p6', claim: 'Says it never arrived', days: 3},
    {id: 'd2', payment: 'p10', claim: 'Says it isn’t what they ordered', days: 9},
  ],
};
const TEST: Ledger = {
  days: history(0.04),
  extra: 0,
  payments: [
    {
      id: 't1',
      who: 'Test customer 3',
      what: 'Card that works',
      cents: 2_000,
      card: '4242',
      tone: CARDS.blue,
      when: '11:40 AM',
      state: 'paid',
    },
    {
      id: 't2',
      who: 'Test customer 2',
      what: 'Card that gets refunded',
      cents: 1_500,
      card: '5556',
      tone: CARDS.green,
      when: '11:02 AM',
      state: 'refunded',
    },
    {
      id: 't3',
      who: 'Test customer 1',
      what: 'Card that works',
      cents: 4_900,
      card: '4242',
      tone: CARDS.blue,
      when: '10:20 AM',
      state: 'paid',
    },
  ],
  disputes: [],
};

const RANGES: Range[] = ['7', '14', '28'];
/** Share of what is yours that has already reached the bank, and that is on its way. */
const SETTLED: Record<Range, [number, number]> = {'7': [0.46, 0.31], '14': [0.72, 0.17], '28': [0.85, 0.09]};
const PROOFS = ['Delivery photo and signature', 'Emails with the customer', 'The order they agreed to'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function dayAt(back: number) {
  const day = new Date(Date.UTC(2026, 6, 9 - back));
  return {short: \`\${MONTHS[day.getUTCMonth()]} \${day.getUTCDate()}\`, name: DAYS[day.getUTCDay()]};
}
const group = (whole: number) => String(whole).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
const dollars = (cents: number) => \`$\${group(Math.round(cents / 100))}\`;
const exact = (cents: number) => \`$\${group(Math.floor(cents / 100))}.\${String(cents % 100).padStart(2, '0')}\`;
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 1080px)';
const PHONE = '@media (max-width: 720px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#4338CA, #A5A0FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16114A)',
  '--color-text-accent': 'light-dark(#4338CA, #B5B1FF)',
  '--color-background-body': 'light-dark(#FFFFFF, #121219)',
  '--color-background-surface': 'light-dark(#FFFFFF, #2D2D3B)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1F1F2A)',
  '--color-text-primary': 'light-dark(#17162B, #F1F0FA)',
  '--color-text-secondary': 'light-dark(#62607A, #A9A7BE)',
  '--color-border': 'light-dark(#E9E8F1, #2C2C3A)',
  '--color-neutral': 'light-dark(#F1F0F8, #20202B)',
  '--color-background-gray': 'light-dark(#C6C4D4, #4A4962)',
  '--color-background-muted': 'light-dark(#F1F0F8, #20202B)',
  '--lg-line': 'light-dark(#4F46E5, #8B85FF)',
  '--lg-area-1': 'light-dark(rgba(79, 70, 229, 0.26), rgba(139, 133, 255, 0.34))',
  '--lg-area-2': 'light-dark(rgba(79, 70, 229, 0), rgba(139, 133, 255, 0))',
  '--lg-before': 'light-dark(#A6A4BC, #64627A)',
  '--lg-grid': 'light-dark(#ECEBF3, #252532)',
  '--lg-river': 'light-dark(#D9D6FA, #322F66)',
  '--lg-bank': 'light-dark(#C3BEF6, #423D8A)',
  '--lg-way': 'light-dark(#D3E2FB, #25406E)',
  '--lg-soon': 'light-dark(#E4E6F1, #2B2D40)',
  '--lg-node': 'light-dark(#4F46E5, #8B85FF)',
  '--lg-node-way': 'light-dark(#3D7BE0, #72A7F5)',
  '--lg-node-soon': 'light-dark(#8E8CA8, #8A88A3)',
  '--lg-fee': 'light-dark(#8E8CA8, #8A88A3)',
  '--lg-refund': 'light-dark(#D28A12, #EDB04C)',
  '--lg-dispute': 'light-dark(#D13F4C, #FF7D87)',
  '--lg-fee-soft': 'light-dark(#DAD9E4, #35354A)',
  '--lg-refund-soft': 'light-dark(#F8E2B4, #55421C)',
  '--lg-dispute-soft': 'light-dark(#F7CDD0, #5A2A33)',
  '--lg-refund-ink': 'light-dark(#8A5700, #F2C063)',
  '--lg-dispute-ink': 'light-dark(#B02A38, #FF9BA3)',
  '--lg-test': 'light-dark(#FFEFC9, #42341A)',
  '--lg-test-ink': 'light-dark(#6B4500, #F7D489)',
} as CSSProperties;

/** Drawers and dialogs sit on the popover color, not the lighter control color. */
const layerVars = {
  ...brandVars,
  '--color-background-surface': 'light-dark(#FFFFFF, #1F1F2A)',
} as CSSProperties;

const s = stylex.create({
  page: {
    minHeight: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontVariantNumeric: 'tabular-nums',
  },
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 20, [PHONE]: 12},
    boxSizing: 'border-box',
    maxWidth: 1296,
    height: 68,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    fontSize: 19,
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  brandWord: {display: {default: 'inline', [PHONE]: 'none'}},
  test: {
    paddingBlock: 9,
    paddingInline: 16,
    textAlign: 'center',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    backgroundColor: 'var(--lg-test)',
    color: 'var(--lg-test-ink)',
  },
  body: {
    boxSizing: 'border-box',
    maxWidth: 1296,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: 12,
    paddingBlockEnd: 64,
  },

  // ---- volume ----
  top: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16},
  amount: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 60, [PHONE]: 44},
    lineHeight: {default: '66px', [PHONE]: '50px'},
    fontWeight: 700,
    letterSpacing: '-0.045em',
  },
  about: {marginBlockStart: 4, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)'},
  dash: {
    display: 'inline-block',
    width: 18,
    marginInlineEnd: 6,
    borderBlockStartWidth: 2,
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: 'var(--lg-before)',
    verticalAlign: 'middle',
  },
  chart: {
    position: 'relative',
    height: {default: 236, [PHONE]: 190},
    marginBlockStart: 20,
    marginInlineStart: 44,
    borderRadius: 8,
    touchAction: 'pan-y',
    cursor: 'crosshair',
    outlineOffset: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  plot: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    width: '100%',
    height: 'calc(100% - 28px)',
    overflow: 'visible',
  },
  yTick: {
    position: 'absolute',
    insetInlineStart: -44,
    transform: 'translateY(-50%)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  xTick: {
    position: 'absolute',
    insetBlockEnd: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  rule: {
    position: 'absolute',
    insetBlockStart: 0,
    insetBlockEnd: 28,
    width: 1.5,
    marginInlineStart: -0.75,
    backgroundColor: 'var(--lg-line)',
    opacity: 0.4,
    pointerEvents: 'none',
  },
  dot: {
    position: 'absolute',
    boxSizing: 'border-box',
    width: 14,
    height: 14,
    marginInlineStart: -7,
    marginBlockStart: -7,
    borderRadius: 7,
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-body)',
    backgroundColor: 'var(--lg-line)',
    pointerEvents: 'none',
  },

  // ---- river ----
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  section: {marginBlockStart: 32},
  river: {
    position: 'relative',
    display: {default: 'block', [PHONE]: 'none'},
    height: 260,
    marginBlockStart: 14,
  },
  water: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  bank: {transitionProperty: 'd', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}},
  mark: {
    position: 'absolute',
    display: 'block',
    textAlign: 'start',
    fontSize: 15,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    color: 'var(--color-text-primary)',
  },
  sum: {display: 'block', fontSize: 21, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.02em'},
  branch: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 26,
    marginBlockStart: -13,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 13,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
  },
  branchTap: {
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  branchOn: {backgroundColor: 'var(--color-neutral)', fontWeight: 600},
  branchSum: {fontWeight: 600},
  bars: {display: {default: 'none', [PHONE]: 'grid'}, gap: 4, marginBlockStart: 10, marginInline: -10},
  barRow: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    rowGap: 6,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    textAlign: 'start',
  },
  barSum: {fontWeight: 600},
  barTrack: {
    gridColumn: '1 / -1',
    height: 10,
    borderRadius: 5,
    backgroundColor: 'var(--color-neutral)',
    overflow: 'hidden',
  },
  barFill: {display: 'block', height: '100%', minWidth: 4, borderRadius: 5},

  // ---- payments ----
  lower: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 360px', [STACK]: 'minmax(0, 1fr)'},
    gap: {default: 56, [STACK]: 32},
    marginBlockStart: 36,
  },
  needsTitle: {lineHeight: '36px'},
  needs: {order: {default: 0, [STACK]: -1}},
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    marginBlockEnd: 8,
  },
  rows: {listStyle: 'none', margin: 0, padding: 0, marginInline: -12},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 96px 92px 110px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 16,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 62,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  who: {
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  soft: {
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  wide: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 8,
    color: 'var(--color-text-secondary)',
  },
  money: {textAlign: 'end'},
  cents: {fontSize: 16, lineHeight: '22px', fontWeight: 600},
  gone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  refunded: {color: 'var(--lg-refund-ink)'},
  disputed: {color: 'var(--lg-dispute-ink)'},
  empty: {
    paddingBlock: 24,
    margin: 0,
    fontSize: 16,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
  },

  case: {
    paddingBlock: 16,
    ':first-of-type': {paddingBlockStart: 12},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  caseTop: {display: 'flex', justifyContent: 'space-between', gap: 12},
  caseLine: {marginBlockStart: 2, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  caseFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBlockStart: 12,
    fontSize: 15,
    lineHeight: '20px',
  },
  soon: {fontWeight: 600, color: 'var(--lg-dispute-ink)'},

  // ---- layers ----
  form: {display: 'grid', gap: 16, paddingBlockStart: 12, paddingBlockEnd: 16, paddingInline: 16},
  acts: {display: 'flex', justifyContent: 'flex-end', gap: 8, marginBlockStart: 8},
  detail: {paddingBlockStart: 16, paddingInline: 16},
  detailSum: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 44,
    lineHeight: '50px',
    fontWeight: 700,
    letterSpacing: '-0.04em',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    rowGap: 14,
    margin: 0,
    marginBlock: 24,
    fontSize: 16,
    lineHeight: '22px',
  },
  fact: {margin: 0, textAlign: 'end', fontWeight: 600},
  factName: {color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="var(--color-accent)" />
      <path
        d="M7 8.5h6c7 0 5 7 12 7M7 14h6c7 0 5 9.5 12 9.5"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CardGlyph({tone}: {tone: string}) {
  return (
    <svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="24" height="16" rx="3.5" fill={tone} />
      <path d="M0 4h24v3H0z" fill="#fff" opacity="0.35" />
      <rect x="3" y="10" width="7" height="2.5" rx="1.2" fill="#fff" opacity="0.8" />
    </svg>
  );
}

const STATE: Record<State, string> = {paid: 'Paid', refunded: 'Refunded', disputed: 'Disputed'};

/** A smooth line through every point, never overshooting between two days. */
function curve(points: [number, number][]): string {
  return points
    .map(([x, y], i) => {
      if (i === 0) return \`M\${x} \${y}\`;
      const [px, py] = points[i - 1];
      const mid = (px + x) / 2;
      return \`C\${mid} \${py} \${mid} \${y} \${x} \${y}\`;
    })
    .join('');
}

interface ChartProps {
  now: number[];
  before: number[];
  at: number | null;
  onAt: (at: number | null) => void;
}
function Chart({now, before, at, onAt}: ChartProps) {
  const top = Math.max(...now, ...before) * 1.12;
  const step = top > 1_000_000 ? 500_000 : top > 40_000 ? 20_000 : 10_000;
  const ticks = [1, 2, 3].map(n => n * step).filter(value => value < top);
  const x = (i: number) => (i / (now.length - 1)) * 1000;
  const y = (value: number) => 200 - (value / top) * 200;
  const line = curve(now.map((value, i) => [x(i), y(value)]));
  const shown = at ?? now.length - 1;
  const labels =
    now.length === 7 ? [0, 1, 2, 3, 4, 5, 6] : now.length === 14 ? [0, 3, 6, 9, 13] : [0, 7, 14, 21, 27];

  const read = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left) / box.width;
    onAt(Math.max(0, Math.min(now.length - 1, Math.round(share * (now.length - 1)))));
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onAt(null);
    const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!by) return;
    event.preventDefault();
    onAt(Math.max(0, Math.min(now.length - 1, shown + by)));
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Volume by day"
      aria-valuemin={0}
      aria-valuemax={now.length - 1}
      aria-valuenow={shown}
      aria-valuetext={\`\${dayAt(now.length - 1 - shown).short}, \${dollars(now[shown])}\`}
      onPointerMove={read}
      onPointerDown={read}
      onPointerLeave={() => onAt(null)}
      onKeyDown={onKey}
      onBlur={() => onAt(null)}
      {...stylex.props(s.chart)}>
      <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.plot)}>
        <defs>
          <linearGradient id="lg-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--lg-area-1)" />
            <stop offset="1" stopColor="var(--lg-area-2)" />
          </linearGradient>
        </defs>
        {[0, ...ticks].map(value => (
          <path
            key={value}
            d={\`M0 \${y(value)}H1000\`}
            stroke="var(--lg-grid)"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={\`\${line}V200H0z\`} fill="url(#lg-area)" />
        <path
          d={curve(before.map((value, i) => [x(i), y(value)]))}
          fill="none"
          stroke="var(--lg-before)"
          strokeWidth="1.75"
          strokeDasharray="4 5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={line}
          fill="none"
          stroke="var(--lg-line)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {[0, ...ticks].map(value => (
        <span key={value} style={{top: \`calc((100% - 28px) * \${y(value) / 200})\`}} {...stylex.props(s.yTick)}>
          {value >= 100_000 ? \`$\${value / 100_000}k\` : \`$\${value / 100}\`}
        </span>
      ))}
      {at !== null && (
        <span style={{left: \`\${(shown / (now.length - 1)) * 100}%\`}} {...stylex.props(s.rule)} />
      )}
      <span
        style={{
          left: \`\${(shown / (now.length - 1)) * 100}%\`,
          top: \`calc((100% - 28px) * \${y(now[shown]) / 200})\`,
        }}
        {...stylex.props(s.dot)}
      />
      {labels.map((i, n) => (
        <span
          key={i}
          style={{
            left: \`\${(i / (now.length - 1)) * 100}%\`,
            transform: \`translateX(\${n === 0 ? 0 : n === labels.length - 1 ? -100 : -50}%)\`,
          }}
          {...stylex.props(s.xTick)}>
          {i === now.length - 1 ? 'Today' : dayAt(now.length - 1 - i).short}
        </span>
      ))}
    </div>
  );
}

interface Flow {
  gross: number;
  fees: number;
  refunds: number;
  disputes: number;
  yours: number;
  bank: number;
  way: number;
  soon: number;
}
interface Branch {
  key: string;
  label: string;
  cents: number;
  state?: State;
  soft: string;
  color: string;
}
interface RiverProps {
  flow: Flow;
  filter: State | 'all';
  onFilter: (state: State) => void;
}

/** One ribbon between two columns; x is in percent of the width, y in pixels. */
function ribbon(x0: number, y0: number, h0: number, x1: number, y1: number, h1: number): string {
  const mid = (x0 + x1) / 2;
  return \`M\${x0} \${y0}C\${mid} \${y0} \${mid} \${y1} \${x1} \${y1}V\${y1 + h1}C\${mid} \${y1 + h1} \${mid} \${y0 + h0} \${x0} \${y0 + h0}z\`;
}

function River({flow, filter, onFilter}: RiverProps) {
  const H = 168;
  const thick = (cents: number) => Math.max(3, (cents / flow.gross) * H);
  const yours = thick(flow.yours);
  const branches = [
    {
      key: 'refunds',
      label: 'Refunds',
      cents: flow.refunds,
      state: 'refunded',
      soft: 'var(--lg-refund-soft)',
      color: 'var(--lg-refund)',
    },
    {key: 'fees', label: 'Fees', cents: flow.fees, soft: 'var(--lg-fee-soft)', color: 'var(--lg-fee)'},
    {
      key: 'disputes',
      label: 'Held for disputes',
      cents: flow.disputes,
      state: 'disputed',
      soft: 'var(--lg-dispute-soft)',
      color: 'var(--lg-dispute)',
    },
  ].filter(branch => branch.cents > 0) as Branch[];
  // Three branches leave the bottom of the first column, 27px apart so each has room for its name.
  let from = 4 + yours;
  const placed = branches.map((branch, i) => {
    const h = thick(branch.cents);
    const y0 = from;
    from += h;
    return {...branch, h, y0, y1: 4 + yours + 22 + i * 27 - h / 2};
  });
  const ends = [
    {key: 'bank', label: 'In your bank', cents: flow.bank, soft: 'var(--lg-bank)', color: 'var(--lg-node)'},
    {
      key: 'way',
      label: 'Arrives Friday',
      cents: flow.way,
      soft: 'var(--lg-way)',
      color: 'var(--lg-node-way)',
    },
    {key: 'soon', label: 'Settling', cents: flow.soon, soft: 'var(--lg-soon)', color: 'var(--lg-node-soon)'},
  ];
  // The far column is spread out so that even the smallest payout has a 46px label.
  let leave = 4;
  let arrive = 4;
  const far = ends.map(end => {
    const h = (end.cents / flow.yours) * yours;
    const y0 = leave;
    const y1 = arrive;
    leave += h;
    arrive += Math.max(h, 46) + 16;
    return {...end, h, y0, y1};
  });

  const share = (cents: number) => \`\${Math.max(1, (cents / flow.gross) * 100)}%\`;
  const list = [
    {key: 'bank', label: 'In your bank', cents: flow.bank, color: 'var(--lg-node)'},
    {key: 'way', label: 'Arrives Friday', cents: flow.way, color: 'var(--lg-node-way)'},
    {key: 'soon', label: 'Settling', cents: flow.soon, color: 'var(--lg-node-soon)'},
    ...branches,
  ];

  return (
    <>
      <div {...stylex.props(s.river)}>
        <svg viewBox="0 0 100 260" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.water)}>
          <path d={ribbon(0, 4, yours, 42, 4, yours)} fill="var(--lg-river)" {...stylex.props(s.bank)} />
          {placed.map(branch => (
            <path
              key={branch.key}
              d={ribbon(0, branch.y0, branch.h, 42, branch.y1, branch.h)}
              fill={branch.soft}
              {...stylex.props(s.bank)}
            />
          ))}
          {far.map(end => (
            <path
              key={end.key}
              d={ribbon(42, end.y0, end.h, 83, end.y1, end.h)}
              fill={end.soft}
              {...stylex.props(s.bank)}
            />
          ))}
          <rect x="0" y="4" width="0.5" height={from - 4} fill="var(--lg-node)" />
          <rect x="41.75" y="4" width="0.5" height={yours} fill="var(--lg-node)" />
          {placed.map(branch => (
            <rect
              key={branch.key}
              x="41.75"
              y={branch.y1}
              width="0.5"
              height={branch.h}
              fill={branch.color}
            />
          ))}
          {far.map(end => (
            <rect key={end.key} x="82.75" y={end.y1} width="0.5" height={end.h} fill={end.color} />
          ))}
        </svg>
        <span style={{left: 24, top: 4 + yours / 2 - 24}} {...stylex.props(s.mark)}>
          <span {...stylex.props(s.sum)}>{dollars(flow.gross)}</span>
          Customers paid
        </span>
        <span style={{left: 'calc(42% + 20px)', top: 4 + far[0].h / 2 - 24}} {...stylex.props(s.mark)}>
          <span {...stylex.props(s.sum)}>{dollars(flow.yours)}</span>
          Yours
        </span>
        {far.map(end => (
          <span
            key={end.key}
            style={{left: 'calc(83% + 16px)', top: end.y1 + Math.max(0, end.h / 2 - 23)}}
            {...stylex.props(s.mark)}>
            <span {...stylex.props(s.sum)}>{dollars(end.cents)}</span>
            {end.label}
          </span>
        ))}
        {placed.map(branch => {
          const place = {left: 'calc(42% + 8px)', top: branch.y1 + branch.h / 2};
          const words = (
            <>
              {branch.label}
              <span {...stylex.props(s.branchSum)}>{dollars(branch.cents)}</span>
            </>
          );
          const state = branch.state;
          return state ? (
            <button
              key={branch.key}
              type="button"
              aria-pressed={filter === state}
              onClick={() => onFilter(state)}
              style={place}
              {...stylex.props(s.branch, s.branchTap, filter === state && s.branchOn)}>
              {words}
            </button>
          ) : (
            <span key={branch.key} style={place} {...stylex.props(s.branch)}>
              {words}
            </span>
          );
        })}
      </div>
      <div {...stylex.props(s.bars)}>
        {list.map(item => (
          <div key={item.key} {...stylex.props(s.barRow)}>
            {item.label}
            <span {...stylex.props(s.barSum)}>{dollars(item.cents)}</span>
            <span {...stylex.props(s.barTrack)}>
              <span
                style={{width: share(item.cents), backgroundColor: item.color}}
                {...stylex.props(s.barFill)}
              />
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

// ============= PAGE =============

export default function PaymentsPlatformOverview() {
  const [live, setLive] = useState<Ledger>(LIVE);
  const [test, setTest] = useState<Ledger>(TEST);
  const [isTest, setIsTest] = useState(false);
  const [range, setRange] = useState<Range>('14');
  const [at, setAt] = useState<number | null>(null);
  const [filter, setFilter] = useState<State | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [isRefunding, setIsRefunding] = useState(false);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [proofs, setProofs] = useState<string[]>([]);
  const [isTaking, setIsTaking] = useState(false);
  const [draft, setDraft] = useState({who: '', what: '', amount: ''});
  const [isTried, setIsTried] = useState(false);

  const ledger = isTest ? test : live;
  const setLedger = isTest ? setTest : setLive;
  const span = Number(range);
  const now = ledger.days.slice(-span);
  const before = ledger.days.slice(-span * 2, -span);
  const gross = total(now);
  const change = Math.round((gross / total(before) - 1) * 100);

  const held = total(
    ledger.disputes.map(item => ledger.payments.find(payment => payment.id === item.payment)?.cents ?? 0),
  );
  const fees = Math.round(gross * 0.029);
  const refunds = Math.round(gross * 0.034) + ledger.extra;
  const yours = gross - fees - refunds - held;
  const bank = Math.round(yours * SETTLED[range][0]);
  const way = Math.round(yours * SETTLED[range][1]);
  const flow: Flow = {gross, fees, refunds, disputes: held, yours, bank, way, soon: yours - bank - way};

  const rows = ledger.payments.filter(payment => filter === 'all' || payment.state === filter);
  const open = ledger.payments.find(payment => payment.id === openId);
  const dispute = ledger.disputes.find(item => item.id === caseId);
  const disputed = ledger.payments.find(payment => payment.id === dispute?.payment);
  const waiting = ledger.disputes.filter(item => !item.isSent);
  const pointed = at === null ? null : dayAt(span - 1 - at);

  const cents = Math.round(Number(draft.amount.replace(/[$,\\s]/g, '')) * 100);
  const isAmountGood = Number.isFinite(cents) && cents >= 50 && cents <= 99_999_999;

  const take = (event: FormEvent) => {
    event.preventDefault();
    setIsTried(true);
    if (!draft.who.trim() || !isAmountGood) return;
    setLedger(was => ({
      ...was,
      days: was.days.map((value, i) => (i === was.days.length - 1 ? value + cents : value)),
      payments: [
        {
          id: \`n\${was.payments.length}\`,
          who: draft.who.trim(),
          what: draft.what.trim() || 'Payment',
          cents,
          card: '4242',
          tone: CARDS.blue,
          when: 'Just now',
          state: 'paid',
        },
        ...was.payments,
      ],
    }));
    setIsTaking(false);
    setIsTried(false);
    setDraft({who: '', what: '', amount: ''});
    setFilter('all');
  };
  const refund = (payment: Payment) => {
    setLedger(was => ({
      ...was,
      extra: was.extra + payment.cents,
      payments: was.payments.map(item => (item.id === payment.id ? {...item, state: 'refunded'} : item)),
    }));
    setIsRefunding(false);
  };
  const sendProof = () => {
    setLedger(was => ({
      ...was,
      disputes: was.disputes.map(item => (item.id === caseId ? {...item, isSent: true} : item)),
    }));
    setCaseId(null);
  };

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      {isTest && (
        <div role="status" {...stylex.props(s.test)}>
          Test mode. No real money moves.
        </div>
      )}
      <header {...stylex.props(s.bar)}>
        <div {...stylex.props(s.brand)}>
          <Logo />
          <span {...stylex.props(s.brandWord)}>Ledgerline</span>
        </div>
        <Switch
          label="Test mode"
          labelPosition="start"
          value={isTest}
          onChange={value => {
            setIsTest(value);
            setFilter('all');
            setAt(null);
          }}
        />
        <Button
          label="Take a payment"
          size="lg"
          variant="primary"
          icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
          onClick={() => setIsTaking(true)}
        />
      </header>

      <main {...stylex.props(s.body)}>
        <div {...stylex.props(s.top)}>
          <div>
            <h1 {...stylex.props(s.amount)}>{dollars(at === null ? gross : now[at])}</h1>
            <div {...stylex.props(s.about)}>
              {pointed && at !== null ? (
                <>
                  {pointed.name}, {pointed.short}
                  {at === span - 1 ? ', so far' : ''}
                </>
              ) : (
                <>
                  in {range} days, {change >= 0 ? 'up' : 'down'} {Math.abs(change)}% from{' '}
                  <span {...stylex.props(s.dash)} />
                  the {range} before
                </>
              )}
            </div>
          </div>
          <SegmentedControl
            label="Period"
            value={range}
            onChange={value => {
              setRange(value as Range);
              setAt(null);
            }}>
            {RANGES.map(item => (
              <SegmentedControlItem key={item} value={item} label={\`\${item} days\`} />
            ))}
          </SegmentedControl>
        </div>
        <Chart now={now} before={before} at={at} onAt={setAt} />

        <section {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.title)}>Where it went</h2>
          <River
            flow={flow}
            filter={filter}
            onFilter={state => setFilter(was => (was === state ? 'all' : state))}
          />
        </section>

        <div {...stylex.props(s.lower)}>
          <section>
            <div {...stylex.props(s.head)}>
              <h2 {...stylex.props(s.title)}>Latest payments</h2>
              <SegmentedControl
                label="Show"
                value={filter}
                onChange={value => setFilter(value as State | 'all')}>
                <SegmentedControlItem value="all" label="All" />
                <SegmentedControlItem value="refunded" label="Refunded" />
                <SegmentedControlItem value="disputed" label="Disputed" />
              </SegmentedControl>
            </div>
            {rows.length === 0 ? (
              <p {...stylex.props(s.empty)}>No {filter} payments here.</p>
            ) : (
              <ul {...stylex.props(s.rows)}>
                {rows.map(payment => (
                  <li key={payment.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenId(payment.id);
                        setIsRefunding(false);
                      }}
                      {...stylex.props(s.row)}>
                      <span style={{minWidth: 0}}>
                        <div {...stylex.props(s.who)}>{payment.who}</div>
                        <div {...stylex.props(s.soft)}>{payment.what}</div>
                      </span>
                      <span {...stylex.props(s.wide)}>
                        <CardGlyph tone={payment.tone} />
                        {payment.card}
                      </span>
                      <span {...stylex.props(s.wide)}>{payment.when}</span>
                      <span {...stylex.props(s.money)}>
                        <div {...stylex.props(s.cents, payment.state === 'refunded' && s.gone)}>
                          {exact(payment.cents)}
                        </div>
                        {payment.state !== 'paid' && (
                          <div {...stylex.props(payment.state === 'refunded' ? s.refunded : s.disputed)}>
                            {STATE[payment.state]}
                          </div>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section {...stylex.props(s.needs)}>
            <h2 {...stylex.props(s.title, s.needsTitle)}>
              {waiting.length === 0
                ? 'Nothing needs you'
                : waiting.length === 1
                  ? '1 dispute to answer'
                  : \`\${waiting.length} disputes to answer\`}
            </h2>
            {ledger.disputes.length === 0 && (
              <p {...stylex.props(s.empty)}>
                When a customer questions a charge, it shows up here with a date to answer by.
              </p>
            )}
            {ledger.disputes.map(item => {
              const payment = ledger.payments.find(entry => entry.id === item.payment);
              if (!payment) return null;
              return (
                <div key={item.id} {...stylex.props(s.case)}>
                  <div {...stylex.props(s.caseTop)}>
                    <span {...stylex.props(s.who)}>{payment.who}</span>
                    <span {...stylex.props(s.cents)}>{exact(payment.cents)}</span>
                  </div>
                  <div {...stylex.props(s.caseLine)}>{item.claim}</div>
                  <div {...stylex.props(s.caseFoot)}>
                    {item.isSent ? (
                      <span>Answer sent. The bank decides by {dayAt(-24).short}.</span>
                    ) : (
                      <>
                        <span {...stylex.props(item.days < 5 && s.soon)}>{item.days} days left</span>
                        <Button
                          label="Answer"
                          aria-label={\`Answer \${payment.who}\`}
                          variant={item.days < 5 ? 'primary' : 'secondary'}
                          onClick={() => {
                            setCaseId(item.id);
                            setProofs([]);
                          }}
                        />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </main>

      <Drawer
        label="Payment"
        isOpen={Boolean(open)}
        onOpenChange={isOpen => {
          if (!isOpen) setOpenId(null);
        }}
        width={420}
        style={layerVars}>
        {open && (
          <>
            <DrawerHeader title={open.who} onOpenChange={() => setOpenId(null)} />
            <div {...stylex.props(s.detail)}>
              <div {...stylex.props(s.detailSum, open.state === 'refunded' && s.gone)}>
                {exact(open.cents)}
              </div>
              <div {...stylex.props(s.about)}>
                {open.what}
                {open.state !== 'paid' && (
                  <>
                    ,{' '}
                    <span {...stylex.props(open.state === 'refunded' ? s.refunded : s.disputed)}>
                      {STATE[open.state].toLowerCase()}
                    </span>
                  </>
                )}
              </div>
              <dl {...stylex.props(s.facts)}>
                <dt {...stylex.props(s.factName)}>When</dt>
                <dd {...stylex.props(s.fact)}>{open.when}</dd>
                <dt {...stylex.props(s.factName)}>Card</dt>
                <dd {...stylex.props(s.fact)}>Ending {open.card}</dd>
                <dt {...stylex.props(s.factName)}>Fee</dt>
                <dd {...stylex.props(s.fact)}>{exact(Math.round(open.cents * 0.029))}</dd>
                <dt {...stylex.props(s.factName)}>Yours</dt>
                <dd {...stylex.props(s.fact)}>
                  {open.state === 'refunded'
                    ? \`\\u2212\${exact(Math.round(open.cents * 0.029))}\`
                    : exact(open.cents - Math.round(open.cents * 0.029))}
                </dd>
              </dl>
              {open.state === 'paid' &&
                (isRefunding ? (
                  <>
                    <p {...stylex.props(s.about)}>
                      Send {exact(open.cents)} back to {open.who}? It can’t be undone, and the fee isn’t
                      returned.
                    </p>
                    <div {...stylex.props(s.acts)} style={{justifyContent: 'flex-start'}}>
                      <Button
                        label="Refund it"
                        size="lg"
                        variant="destructive"
                        onClick={() => refund(open)}
                      />
                      <Button
                        label="Keep it"
                        size="lg"
                        variant="secondary"
                        onClick={() => setIsRefunding(false)}
                      />
                    </div>
                  </>
                ) : (
                  <Button label="Refund" size="lg" variant="secondary" onClick={() => setIsRefunding(true)} />
                ))}
            </div>
          </>
        )}
      </Drawer>

      <Dialog isOpen={isTaking} onOpenChange={setIsTaking} width={440} purpose="form" style={layerVars}>
        <DialogHeader title="Take a payment" onOpenChange={setIsTaking} />
        <form noValidate onSubmit={take} {...stylex.props(s.form)}>
          <TextInput
            label="Amount in dollars"
            size="lg"
            width="100%"
            hasAutoFocus
            placeholder="250.00"
            value={draft.amount}
            onChange={amount => setDraft({...draft, amount})}
            status={
              isTried && !isAmountGood
                ? {type: 'error', message: 'Enter an amount of 50 cents or more'}
                : undefined
            }
          />
          <TextInput
            label="Customer"
            size="lg"
            width="100%"
            value={draft.who}
            onChange={who => setDraft({...draft, who})}
            status={isTried && !draft.who.trim() ? {type: 'error', message: 'Who is paying?'} : undefined}
          />
          <TextInput
            label="What it’s for"
            isOptional
            size="lg"
            width="100%"
            value={draft.what}
            onChange={what => setDraft({...draft, what})}
          />
          <div {...stylex.props(s.acts)}>
            <Button label="Cancel" size="lg" variant="ghost" onClick={() => setIsTaking(false)} />
            <Button
              type="submit"
              label={isAmountGood ? \`Charge \${exact(cents)}\` : 'Charge'}
              size="lg"
              variant="primary"
            />
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={Boolean(dispute)}
        onOpenChange={isOpen => {
          if (!isOpen) setCaseId(null);
        }}
        width={460}
        purpose="form"
        style={layerVars}>
        <DialogHeader
          title={\`\${disputed?.who ?? ''}, \${exact(disputed?.cents ?? 0)}\`}
          subtitle={dispute?.claim}
          onOpenChange={() => setCaseId(null)}
        />
        <div {...stylex.props(s.form)}>
          <div style={{fontSize: 16, lineHeight: '24px'}}>What can you show the bank?</div>
          {PROOFS.map(proof => (
            <CheckboxInput
              key={proof}
              label={proof}
              value={proofs.includes(proof)}
              onChange={isOn =>
                setProofs(was => (isOn ? [...was, proof] : was.filter(item => item !== proof)))
              }
            />
          ))}
          <div {...stylex.props(s.acts)}>
            <Button label="Later" size="lg" variant="ghost" onClick={() => setCaseId(null)} />
            <Button
              label={proofs.length > 1 ? \`Send \${proofs.length} files\` : 'Send'}
              size="lg"
              variant="primary"
              isDisabled={proofs.length === 0}
              onClick={sendProof}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};