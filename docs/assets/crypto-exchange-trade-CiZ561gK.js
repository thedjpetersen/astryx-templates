var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Exchange Trading Terminal: one market, its order book, and the ticket that
 * trades it, all reading from the same live price.
 *
 * Frame: LayoutHeader (mark, pair, price, day stats, live switch) | chart over
 * orders and fills | order book 272 | order ticket 312. Panes are divided by
 * hairlines and fill the height; only the lists scroll.
 *
 * Typing an amount shades the book levels a market order would eat, and the
 * average price and fee come from walking those levels. A limit price is a line
 * on the chart: drag it, type it, or click a price in the book. Open orders are
 * lines too, and they fill when the price reaches them.
 *
 * Responsive contract:
 * - >=1180px: chart, book, and ticket side by side.
 * - 760-1179px: chart and ticket side by side, book under the ticket.
 * - <760px: one scrolling column of chart, ticket, book, orders.
 *
 * Container policy: divided panes. No cards.
 *
 * Fixture policy: SOL-USD on July 14, 2026. Candles come from a seeded walk and
 * the live price loops a fixed list of moves. No clocks or randomness.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {XIcon} from 'lucide-react';

// ============= MARKET FIXTURE =============

/** All prices are whole cents so the book, chart, and ticket never drift. */
const BASE = 16842;
const MOVES = [0, 3, 5, 2, -2, -5, -8, -6, -10, -13, -9, -4, 1, 6, 10, 14, 12, 17, 13, 8, 4, 1];
const NOW = Date.UTC(2026, 6, 14, 14, 0);
const BOOK_STEP = 5;
const SHOWN_LEVELS = 13;
const TAKER = 0.0016;
const MAKER = 0.0008;

type IntervalId = '15m' | '1h' | '4h' | '1d';
const INTERVALS: Array<{id: IntervalId; label: string; minutes: number; seed: number; swing: number}> =
  [
    {id: '15m', label: '15m', minutes: 15, seed: 11, swing: 34},
    {id: '1h', label: '1h', minutes: 60, seed: 29, swing: 74},
    {id: '4h', label: '4h', minutes: 240, seed: 5, swing: 170},
    {id: '1d', label: '1d', minutes: 1440, seed: 47, swing: 430},
  ];
const COUNT = 72;

interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function seeded(seed: number) {
  let state = seed * 7919;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/** Walks backward from the live price so every interval ends in the same place. */
function makeSeries(seed: number, swing: number): Candle[] {
  const next = seeded(seed);
  const out: Candle[] = [];
  let close = BASE;
  for (let i = 0; i < COUNT; i++) {
    const wave = Math.sin((i + seed) / 7.5) * 0.55 + 0.12;
    const move = Math.round((next() - 0.5 + wave * 0.42) * swing * 1.5);
    const open = close - move;
    const top = Math.max(open, close);
    const bottom = Math.min(open, close);
    out.push({
      open,
      close,
      high: top + Math.round(next() * swing * 0.5),
      low: bottom - Math.round(next() * swing * 0.5),
      volume: Math.round(900 + (next() * 0.7 + Math.abs(move) / swing) * 2600),
    });
    close = open;
  }
  return out.reverse();
}
const SERIES = Object.fromEntries(
  INTERVALS.map(({id, seed, swing}) => [id, makeSeries(seed, swing)]),
) as Record<IntervalId, Candle[]>;

const DAY = SERIES['1h'].slice(-24);
const DAY_OPEN = DAY[0].open;
const DAY_VOLUME = DAY.reduce((sum, candle) => sum + candle.volume, 0) * 38;

interface Level {
  price: number;
  size: number;
  total: number;
}
/** Resting size at a price. Thin near the middle, heavier further out. */
function sizeAt(price: number, depth: number): number {
  const noise = Math.abs(Math.sin(price * 12.9898) * 43758.5453) % 1;
  return Math.round((3 + noise * 16 + depth * (1.4 + noise * 3.4)) * 100) / 100;
}
function makeBook(last: number, side: 'ask' | 'bid', count: number): Level[] {
  const first =
    side === 'ask'
      ? Math.ceil((last + 1) / BOOK_STEP) * BOOK_STEP
      : Math.floor((last - 1) / BOOK_STEP) * BOOK_STEP;
  const out: Level[] = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const price = first + (side === 'ask' ? i : -i) * BOOK_STEP;
    const size = sizeAt(price, i);
    total += size;
    out.push({price, size, total});
  }
  return out;
}

// ============= DESK STATE =============

type Side = 'buy' | 'sell';
interface Order {
  id: number;
  side: Side;
  price: number;
  size: number;
  filled: number;
}
interface Fill {
  id: number;
  side: Side;
  price: number;
  size: number;
  at: string;
}
interface Desk {
  step: number;
  cash: number;
  coins: number;
  /** Average cost of the coins held, in cents. */
  cost: number;
  orders: Order[];
  fills: Fill[];
  nextId: number;
}
const START: Desk = {
  step: 0,
  cash: 12480,
  coins: 42.1,
  cost: 15280,
  orders: [
    {id: 1, side: 'buy', price: 16595, size: 12, filled: 0},
    {id: 2, side: 'sell', price: 17080, size: 18, filled: 7.7},
  ],
  fills: [
    {id: 3, side: 'sell', price: 17080, size: 7.7, at: 'Yesterday'},
    {id: 4, side: 'buy', price: 16210, size: 25, at: 'Jul 11'},
    {id: 5, side: 'buy', price: 15940, size: 14.5, at: 'Jul 9'},
  ],
  nextId: 6,
};

const priceAt = (step: number) => BASE + MOVES[step % MOVES.length];
const opened = (order: Order) => order.size - order.filled;
const freeCash = (desk: Desk) =>
  desk.cash -
  desk.orders
    .filter(order => order.side === 'buy')
    .reduce((sum, order) => sum + (opened(order) * order.price) / 100, 0);
const freeCoins = (desk: Desk) =>
  desk.coins -
  desk.orders
    .filter(order => order.side === 'sell')
    .reduce((sum, order) => sum + opened(order), 0);

/** Moves cash and coins for one trade, fee included. */
function settle(desk: Desk, side: Side, price: number, size: number, rate: number): Desk {
  const value = (price * size) / 100;
  const fee = value * rate;
  return {
    ...desk,
    cash: desk.cash + (side === 'buy' ? -value - fee : value - fee),
    coins: desk.coins + (side === 'buy' ? size : -size),
    cost:
      side === 'buy'
        ? (desk.cost * desk.coins + price * size) / (desk.coins + size)
        : desk.cost,
    fills: [{id: desk.nextId, side, price, size, at: 'Now'}, ...desk.fills],
    nextId: desk.nextId + 1,
  };
}
/** Fills every order the price has reached. */
function match(desk: Desk): Desk {
  const last = priceAt(desk.step);
  let next = desk;
  for (const order of desk.orders) {
    const isReached = order.side === 'buy' ? last <= order.price : last >= order.price;
    if (!isReached) continue;
    next = settle(next, order.side, order.price, opened(order), MAKER);
    next = {...next, orders: next.orders.filter(other => other.id !== order.id)};
  }
  return next;
}

// ============= HELPERS =============

const usd = (cents: number) =>
  (cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const dollars = (value: number) =>
  \`$\${value.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`;
const coins = (value: number) =>
  value.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const signed = (value: number) => \`\${value < 0 ? '−' : '+'}\${Math.abs(value).toFixed(2)}%\`;
const parse = (text: string) => {
  const value = Number(text.replace(/[,$\\s]/g, ''));
  return Number.isFinite(value) && value > 0 ? value : 0;
};

function timeLabel(interval: IntervalId, minutesAgo: number): string {
  const date = new Date(NOW - minutesAgo * 60000);
  if (interval === '15m')
    return date.toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit', timeZone: 'UTC'});
  if (interval === '1h')
    return date.toLocaleString('en-US', {weekday: 'short', hour: 'numeric', timeZone: 'UTC'});
  return date.toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
}

function gridPrices(low: number, high: number): number[] {
  const steps = [20, 50, 100, 200, 500, 1000, 2000, 5000];
  const step = steps.find(size => (high - low) / size <= 7) ?? 5000;
  const out: number[] = [];
  for (let at = Math.ceil(low / step) * step; at <= high; at += step) out.push(at);
  return out;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const MID = '@media (min-width: 760px) and (max-width: 1179px)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0B6B86, #6FD6EE)',
  '--color-text-accent': 'light-dark(#0B6B86, #6FD6EE)',
  '--color-icon-accent': 'light-dark(#0B6B86, #6FD6EE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04242E)',
  '--color-accent-muted': 'light-dark(rgba(11, 107, 134, 0.1), rgba(111, 214, 238, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #0C0F12)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0C0F12)',
  '--color-text-secondary': 'light-dark(#5A656E, #9BA7B1)',
  '--color-border': 'light-dark(#E2E7EA, #22282E)',
  '--color-border-emphasized': 'light-dark(#C4CDD3, #3D464F)',
  '--color-neutral': 'light-dark(#EFF2F4, #1B2126)',
  '--mm-up': 'light-dark(#0B7F5A, #35C78F)',
  '--mm-up-soft': 'light-dark(#DDF1E9, #11332A)',
  '--mm-up-eat': 'light-dark(#A5DBC7, #1D5C48)',
  '--mm-down': 'light-dark(#C5303E, #FF7A80)',
  '--mm-down-soft': 'light-dark(#FBE3E4, #3B1C21)',
  '--mm-down-eat': 'light-dark(#F2B1B4, #6F2E36)',
  '--mm-on-up': 'light-dark(#FFFFFF, #04251A)',
  '--mm-on-down': 'light-dark(#FFFFFF, #380A0E)',
  '--mm-grid': 'light-dark(#EDF0F2, #1A1F24)',
  '--mm-tag': 'light-dark(#20282E, #E3E9ED)',
  '--mm-on-tag': 'light-dark(#FFFFFF, #0C0F12)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontVariantNumeric: 'tabular-nums',
  },
  up: {color: 'var(--mm-up)'},
  down: {color: 'var(--mm-down)'},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- header ----
  header: {
    display: 'flex',
    alignItems: 'center',
    columnGap: {default: 24, [PHONE]: 14},
    rowGap: 8,
    flexWrap: 'wrap',
    minHeight: 40,
  },
  pair: {display: 'flex', alignItems: 'center', gap: 10},
  mark: {width: 30, height: 30, flexShrink: 0},
  last: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 28,
    lineHeight: '34px',
    fontWeight: 680,
    letterSpacing: '-0.02em',
    minWidth: 92,
  },
  delta: {marginInlineStart: 10, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  stats: {display: {default: 'flex', [PHONE]: 'none'}, gap: 26, margin: 0},
  statName: {fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)'},
  statValue: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  headEnd: {marginInlineStart: 'auto'},

  // ---- desk ----
  desk: {
    display: 'grid',
    height: {default: '100%', [PHONE]: 'auto'},
    minHeight: 0,
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 272px 312px',
      [MID]: 'minmax(0, 1fr) 312px',
      [PHONE]: 'minmax(0, 1fr)',
    },
    gridTemplateRows: {
      default: 'minmax(0, 1fr) 188px',
      [MID]: 'minmax(0, 1fr) 330px',
      [PHONE]: 'auto',
    },
    gridTemplateAreas: {
      default: '"chart book ticket" "orders book ticket"',
      [MID]: '"chart ticket" "orders book"',
      [PHONE]: '"chart" "ticket" "book" "orders"',
    },
  },
  pane: {minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden'},
  edge: {
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  edgeTop: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  edgeTopPhone: {
    borderBlockStartWidth: {default: 0, [PHONE]: 1},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  areaChart: {gridArea: 'chart'},
  areaBook: {gridArea: 'book'},
  areaTicket: {gridArea: 'ticket', overflowY: 'auto'},
  areaOrders: {gridArea: 'orders'},

  // ---- chart ----
  chartHead: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 16,
    rowGap: 6,
    paddingInline: 16,
    paddingBlock: 10,
    fontSize: 13,
    lineHeight: '20px',
  },
  readout: {display: 'flex', flexWrap: 'wrap', columnGap: 12, color: 'var(--color-text-secondary)'},
  readValue: {marginInlineStart: 4, color: 'var(--color-text-primary)', fontWeight: 600},
  chart: {
    position: 'relative',
    flexGrow: 1,
    minHeight: {default: 0, [PHONE]: 330},
    marginInlineStart: 16,
    marginBlockEnd: 28,
    marginInlineEnd: 66,
    cursor: 'crosshair',
    touchAction: 'pan-y',
  },
  svg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'hidden'},
  grid: {stroke: 'var(--mm-grid)', strokeWidth: 1, vectorEffect: 'non-scaling-stroke'},
  wick: {strokeWidth: 1.25, vectorEffect: 'non-scaling-stroke'},
  axisY: {
    position: 'absolute',
    insetInlineStart: '100%',
    paddingInlineStart: 9,
    transform: 'translateY(-50%)',
    fontSize: 12,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  axisX: {
    position: 'absolute',
    insetBlockStart: '100%',
    transform: 'translateX(-50%)',
    paddingBlockStart: 6,
    fontSize: 12,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  tag: {
    position: 'absolute',
    insetInlineStart: '100%',
    marginInlineStart: 3,
    paddingInline: 6,
    borderRadius: 4,
    transform: 'translateY(-50%)',
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    zIndex: 2,
  },
  tagLast: {backgroundColor: 'var(--mm-tag)', color: 'var(--mm-on-tag)'},
  tagCross: {
    backgroundColor: 'var(--color-neutral)',
    color: 'var(--color-text-primary)',
    fontWeight: 500,
  },
  lastLine: {
    position: 'absolute',
    insetInline: 0,
    height: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'dotted',
    borderBlockStartColor: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  crossX: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
    pointerEvents: 'none',
  },
  crossY: {
    position: 'absolute',
    insetInline: 0,
    height: 1,
    backgroundColor: 'var(--color-border-emphasized)',
    pointerEvents: 'none',
  },
  orderLine: {
    position: 'absolute',
    insetInline: 0,
    height: 24,
    marginBlockStart: -12,
    display: 'flex',
    alignItems: 'center',
    cursor: 'ns-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    zIndex: 1,
  },
  orderRule: {flexGrow: 1, height: 0, borderBlockStartWidth: 1.5, borderBlockStartStyle: 'solid'},
  orderRuleDraft: {borderBlockStartStyle: 'dashed'},
  orderTag: {
    paddingInline: 7,
    borderRadius: 4,
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
  },
  buyLine: {borderBlockStartColor: 'var(--mm-up)'},
  sellLine: {borderBlockStartColor: 'var(--mm-down)'},
  buyTag: {backgroundColor: 'var(--mm-up)', color: 'var(--mm-on-up)'},
  sellTag: {backgroundColor: 'var(--mm-down)', color: 'var(--mm-on-down)'},

  // ---- book ----
  paneHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 48,
    paddingInline: 16,
    flexShrink: 0,
  },
  h2: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 650},
  bookRow: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    alignItems: 'center',
    width: '100%',
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: {default: 0, [PHONE]: 26},
    minHeight: 22,
    maxHeight: 28,
    paddingInline: 16,
    borderWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  bookNames: {
    minHeight: 22,
    flexGrow: 0,
    flexBasis: 22,
    flexShrink: 0,
    color: 'var(--color-text-secondary)',
    cursor: 'default',
  },
  // When the pane is short, the levels farthest from the price are the ones cut.
  bookSide: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: {default: 1, [PHONE]: 0},
    flexBasis: {default: 0, [PHONE]: 'auto'},
    minHeight: 0,
    overflow: 'hidden',
  },
  bookAsks: {justifyContent: 'flex-end'},
  depth: {
    position: 'absolute',
    insetBlock: 1,
    insetInlineEnd: 0,
    transitionProperty: 'width',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  cell: {position: 'relative'},
  cellPrice: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    textAlign: 'start',
    fontWeight: 600,
  },
  mine: {width: 6, height: 6, borderRadius: 'var(--radius-full)', backgroundColor: 'currentColor'},
  middle: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexShrink: 0,
    paddingInline: 16,
    paddingBlock: 9,
  },
  middlePrice: {fontSize: 20, lineHeight: '26px', fontWeight: 680, letterSpacing: '-0.01em'},

  // ---- ticket ----
  ticket: {display: 'flex', flexDirection: 'column', gap: 16, padding: 16},
  sides: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 4,
    padding: 4,
    borderRadius: 14,
    backgroundColor: 'var(--color-neutral)',
  },
  sideTab: {
    height: 38,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  sideBuy: {backgroundColor: 'var(--mm-up)', color: 'var(--mm-on-up)'},
  sideSell: {backgroundColor: 'var(--mm-down)', color: 'var(--mm-on-down)'},
  amountRow: {display: 'flex', alignItems: 'flex-end', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  units: {flexShrink: 0, width: 136},
  shares: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6},
  share: {
    height: 32,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'var(--color-neutral)',
      ':hover': {default: 'var(--color-neutral)', [HOVER]: 'var(--color-accent-muted)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  shareOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)', fontWeight: 650},
  sums: {display: 'grid', rowGap: 7, margin: 0},
  sum: {display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px'},
  sumValue: {margin: 0, fontWeight: 600},
  sumBig: {
    paddingBlockStart: 9,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 16,
    lineHeight: '24px',
  },
  place: {
    minHeight: 48,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 680,
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.45},
    transform: {default: 'none', ':active:not(:disabled)': 'scale(0.985)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  position: {
    gap: 10,
    marginBlockStart: 'auto',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  worth: {fontSize: 22, lineHeight: '28px', fontWeight: 680, letterSpacing: '-0.015em'},
  note: {
    margin: 0,
    minHeight: 40,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },

  // ---- orders ----
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  orderRow: {
    display: 'grid',
    gridTemplateColumns: {
      default: '52px 1fr 1fr 1.3fr 36px',
      [PHONE]: '44px 1fr 1fr 36px',
    },
    alignItems: 'center',
    columnGap: 12,
    minHeight: 40,
    paddingInlineStart: 16,
    paddingInlineEnd: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  strong: {fontWeight: 650},
  wide: {display: {default: 'inline', [PHONE]: 'none'}},
  plain: {listStyle: 'none', margin: 0, padding: 0},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <circle cx="15" cy="15" r="15" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2">
        <path d="M15 5v20" />
        <path d="M15 5c-8 6-8 14 0 20" />
        <path d="M15 5c8 6 8 14 0 20" opacity="0.55" />
      </g>
    </svg>
  );
}

interface OrderLineProps {
  side: Side;
  price: number;
  label: string;
  top: number;
  isDraft?: boolean;
  onMove: (price: number) => void;
  priceFrom: (clientY: number) => number;
}

/** A price you can hold. Drag it, or nudge it with the arrow keys. */
function OrderLine({side, price, label, top, isDraft, onMove, priceFrom}: OrderLineProps) {
  const isHeld = useRef(false);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={\`\${label}, price\`}
      aria-valuenow={price / 100}
      aria-valuetext={\`$\${usd(price)}\`}
      {...stylex.props(s.orderLine)}
      style={{insetBlockStart: \`\${top}%\`}}
      onPointerDown={event => {
        event.stopPropagation();
        isHeld.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        if (isHeld.current) onMove(priceFrom(event.clientY));
      }}
      onPointerUp={() => {
        isHeld.current = false;
      }}
      onKeyDown={event => {
        const by = event.key === 'ArrowUp' ? BOOK_STEP : event.key === 'ArrowDown' ? -BOOK_STEP : 0;
        if (by === 0) return;
        event.preventDefault();
        onMove(price + by);
      }}>
      <span {...stylex.props(s.orderTag, side === 'buy' ? s.buyTag : s.sellTag)}>{label}</span>
      <span
        {...stylex.props(
          s.orderRule,
          isDraft && s.orderRuleDraft,
          side === 'buy' ? s.buyLine : s.sellLine,
        )}
      />
    </div>
  );
}

interface ChartProps {
  isPhone: boolean;
  interval: IntervalId;
  last: number;
  orders: Order[];
  draft: {side: Side; price: number} | null;
  onDraft: (price: number) => void;
  onMoveOrder: (id: number, price: number) => void;
  onHover: (index: number | null) => void;
}

const VIEW_H = 1000;
const VOLUME_H = 150;

function Chart({isPhone, interval, last, orders, draft, onDraft, onMoveOrder, onHover}: ChartProps) {
  const box = useRef<HTMLDivElement>(null);
  const [cross, setCross] = useState<{x: number; y: number} | null>(null);
  const minutes = INTERVALS.find(item => item.id === interval)?.minutes ?? 60;
  const candles = SERIES[interval].map((candle, i) =>
    i === COUNT - 1
      ? {
          ...candle,
          close: last,
          high: Math.max(candle.high, last),
          low: Math.min(candle.low, last),
        }
      : candle,
  );
  const rawLow = Math.min(...SERIES[interval].map(candle => candle.low));
  const rawHigh = Math.max(...SERIES[interval].map(candle => candle.high));
  const spread = rawHigh - rawLow;
  const high = rawHigh + spread * 0.05;
  const low = rawLow - spread * 0.2;
  const mostVolume = Math.max(...candles.map(candle => candle.volume));

  const yOf = (price: number) => ((high - price) / (high - low)) * VIEW_H;
  const topOf = (price: number) => ((high - price) / (high - low)) * 100;
  const isIn = (price: number) => price <= high && price >= low;
  const priceFrom = (clientY: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return last;
    const share = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    return Math.round((high - share * (high - low)) / BOOK_STEP) * BOOK_STEP;
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - rect.left) / rect.width;
    const index = Math.min(COUNT - 1, Math.max(0, Math.floor(share * COUNT)));
    setCross({
      x: ((index + 0.5) / COUNT) * 100,
      y: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
    });
    onHover(index);
  };
  const marks = (isPhone ? [12, 36, 60] : [9, 24, 39, 54, 69]).map(index => ({
    index,
    label: timeLabel(interval, (COUNT - 1 - index) * minutes),
  }));

  // A price label steps aside when the live price sits on top of it.
  const labeled = gridPrices(low, high).filter(
    price => Math.abs(topOf(price) - topOf(last)) > 4.5,
  );

  return (
    <div
      ref={box}
      {...stylex.props(s.chart)}
      onPointerMove={onPointerMove}
      onPointerLeave={() => {
        setCross(null);
        onHover(null);
      }}>
      <svg
        viewBox={\`0 0 \${COUNT * 10} \${VIEW_H}\`}
        preserveAspectRatio="none"
        role="img"
        aria-label={\`SOL-USD candles, last price \${usd(last)}\`}
        {...stylex.props(s.svg)}>
        {gridPrices(low, high).map(price => (
          <line
            key={price}
            x1={0}
            x2={COUNT * 10}
            y1={yOf(price)}
            y2={yOf(price)}
            {...stylex.props(s.grid)}
          />
        ))}
        {candles.map((candle, i) => {
          const isUp = candle.close >= candle.open;
          const paint = isUp ? 'var(--mm-up)' : 'var(--mm-down)';
          const top = yOf(Math.max(candle.open, candle.close));
          const bottom = yOf(Math.min(candle.open, candle.close));
          const volume = (candle.volume / mostVolume) * VOLUME_H;
          return (
            <g key={i}>
              <rect
                x={i * 10 + 1.5}
                width={7}
                y={VIEW_H - volume}
                height={volume}
                style={{fill: isUp ? 'var(--mm-up-soft)' : 'var(--mm-down-soft)'}}
              />
              <line
                x1={i * 10 + 5}
                x2={i * 10 + 5}
                y1={yOf(candle.high)}
                y2={yOf(candle.low)}
                {...stylex.props(s.wick)}
                style={{stroke: paint}}
              />
              <rect
                x={i * 10 + 1.5}
                width={7}
                y={top}
                height={Math.max(bottom - top, 2.5)}
                style={{fill: paint}}
              />
            </g>
          );
        })}
      </svg>
      {labeled.map(price => (
        <span key={price} {...stylex.props(s.axisY)} style={{insetBlockStart: \`\${topOf(price)}%\`}}>
          {usd(price)}
        </span>
      ))}
      {marks.map(mark => (
        <span
          key={mark.index}
          {...stylex.props(s.axisX)}
          style={{insetInlineStart: \`\${((mark.index + 0.5) / COUNT) * 100}%\`}}>
          {mark.label}
        </span>
      ))}
      {cross && (
        <>
          <span {...stylex.props(s.crossX)} style={{insetInlineStart: \`\${cross.x}%\`}} />
          <span {...stylex.props(s.crossY)} style={{insetBlockStart: \`\${cross.y}%\`}} />
          <span {...stylex.props(s.tag, s.tagCross)} style={{insetBlockStart: \`\${cross.y}%\`}}>
            {usd(high - (cross.y / 100) * (high - low))}
          </span>
        </>
      )}
      <span {...stylex.props(s.lastLine)} style={{insetBlockStart: \`\${topOf(last)}%\`}} />
      <span {...stylex.props(s.tag, s.tagLast)} style={{insetBlockStart: \`\${topOf(last)}%\`}}>
        {usd(last)}
      </span>
      {orders
        .filter(order => isIn(order.price))
        .map(order => (
          <OrderLine
            key={order.id}
            side={order.side}
            price={order.price}
            label={\`\${order.side === 'buy' ? 'Buy' : 'Sell'} \${coins(opened(order))} at \${usd(order.price)}\`}
            top={topOf(order.price)}
            onMove={price => onMoveOrder(order.id, price)}
            priceFrom={priceFrom}
          />
        ))}
      {draft && isIn(draft.price) && (
        <OrderLine
          isDraft
          side={draft.side}
          price={draft.price}
          label={\`New \${draft.side} at \${usd(draft.price)}\`}
          top={topOf(draft.price)}
          onMove={onDraft}
          priceFrom={priceFrom}
        />
      )}
    </div>
  );
}

interface BookSideProps {
  side: 'ask' | 'bid';
  levels: Level[];
  most: number;
  /** Size a market order would take from this side. */
  eats: number;
  mine: ReadonlySet<number>;
  onPick: (price: number) => void;
}

function BookSide({side, levels, most, eats, mine, onPick}: BookSideProps) {
  const rows = side === 'ask' ? [...levels].reverse() : levels;
  const isAsk = side === 'ask';
  return (
    <div {...stylex.props(s.bookSide, isAsk && s.bookAsks)}>
      {rows.map(level => {
        const before = level.total - level.size;
        const eaten = Math.min(Math.max(eats - before, 0), level.size) / level.size;
        const width = (level.total / most) * 100;
        return (
          <button
            key={level.price}
            type="button"
            aria-label={\`\${isAsk ? 'Sellers' : 'Buyers'} at \${usd(level.price)}, \${coins(level.size)} SOL. Use this price.\`}
            {...stylex.props(s.bookRow)}
            onClick={() => onPick(level.price)}>
            <span
              {...stylex.props(s.depth)}
              style={{
                width: \`\${width}%\`,
                backgroundColor: isAsk ? 'var(--mm-down-soft)' : 'var(--mm-up-soft)',
              }}
            />
            {eaten > 0 && (
              <span
                {...stylex.props(s.depth)}
                style={{
                  width: \`\${eaten * 100}%\`,
                  backgroundColor: isAsk ? 'var(--mm-down-eat)' : 'var(--mm-up-eat)',
                }}
              />
            )}
            <span
              {...stylex.props(s.cell, s.cellPrice, eaten < 0.8 && (isAsk ? s.down : s.up))}>
              {usd(level.price)}
              {mine.has(level.price) && <span {...stylex.props(s.mine)} />}
            </span>
            <span {...stylex.props(s.cell)}>{coins(level.size)}</span>
            <span {...stylex.props(s.cell, eaten === 0 && s.quiet)}>{coins(level.total)}</span>
          </button>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

export default function CryptoExchangeTradeTemplate() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [desk, setDesk] = useState<Desk>(START);
  const [isLive, setIsLive] = useState(true);
  const [interval, setInterval] = useState<IntervalId>('1h');
  const [hovered, setHovered] = useState<number | null>(null);
  const [side, setSide] = useState<Side>('buy');
  const [kind, setKind] = useState<'market' | 'limit'>('market');
  const [unit, setUnit] = useState<'usd' | 'sol'>('usd');
  const [amount, setAmount] = useState('6,000');
  const [limit, setLimit] = useState('167.20');
  const [tab, setTab] = useState('orders');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isLive) return;
    const timer = window.setInterval(
      () => setDesk(prev => match({...prev, step: prev.step + 1})),
      2200,
    );
    return () => window.clearInterval(timer);
  }, [isLive]);

  const last = priceAt(desk.step);
  const previous = priceAt(Math.max(desk.step - 1, 0));
  const change = ((last - DAY_OPEN) / DAY_OPEN) * 100;
  const isDown = last < previous;
  const asks = useMemo(() => makeBook(last, 'ask', 80), [last]);
  const bids = useMemo(() => makeBook(last, 'bid', 80), [last]);
  const shownAsks = asks.slice(0, SHOWN_LEVELS);
  const shownBids = bids.slice(0, SHOWN_LEVELS);
  const most = Math.max(shownAsks[SHOWN_LEVELS - 1].total, shownBids[SHOWN_LEVELS - 1].total);
  const mine = new Set(desk.orders.map(order => order.price));

  // ---- the ticket's arithmetic ----
  const limitCents = Math.round(parse(limit) * 100);
  const typed = parse(amount);
  const levels = side === 'buy' ? asks : bids;
  let size = 0;
  let average = 0;
  if (kind === 'limit') {
    average = limitCents;
    size = unit === 'sol' ? typed : limitCents > 0 ? (typed * 100) / limitCents : 0;
  } else {
    // Take from the best price outward until the amount is used up.
    let value = 0;
    for (const level of levels) {
      const room =
        unit === 'sol' ? typed - size : Math.max(0, (typed * 100 - value) / level.price);
      const take = Math.min(level.size, room);
      if (take <= 0.000001) break;
      size += take;
      value += take * level.price;
    }
    average = size > 0 ? value / size : last;
  }
  const value = (size * average) / 100;
  const rate = kind === 'market' ? TAKER : MAKER;
  const fee = value * rate;
  const slip = kind === 'market' ? Math.abs(average - levels[0].price) : 0;
  const cash = freeCash(desk);
  const held = freeCoins(desk);
  const isShort = side === 'buy' ? value + fee > cash + 0.005 : size > held + 0.005;
  const canPlace = size >= 0.01 && !isShort && (kind === 'market' || limitCents > 0);

  const gain = ((last - desk.cost) / desk.cost) * 100;

  const setShare = (share: number) => {
    if (side === 'sell') {
      setUnit('sol');
      setAmount((Math.floor(held * share * 100) / 100).toFixed(2));
    } else {
      setUnit('usd');
      setAmount(dollars(Math.floor((cash * share * 100) / (1 + rate)) / 100).slice(1));
    }
  };
  const isShare = (share: number) =>
    side === 'sell'
      ? unit === 'sol' && Math.abs(typed - Math.floor(held * share * 100) / 100) < 0.006
      : unit === 'usd' && Math.abs(typed - (cash * share) / (1 + rate)) < 0.02;

  const place = () => {
    const rounded = Math.round(size * 100) / 100;
    if (kind === 'market') {
      setDesk(prev => settle(prev, side, Math.round(average), rounded, TAKER));
      setNote(
        \`\${side === 'buy' ? 'Bought' : 'Sold'} \${coins(rounded)} SOL at an average of $\${usd(average)}.\`,
      );
      setTab('fills');
    } else {
      setDesk(prev =>
        match({
          ...prev,
          orders: [
            {id: prev.nextId, side, price: limitCents, size: rounded, filled: 0},
            ...prev.orders,
          ],
          nextId: prev.nextId + 1,
        }),
      );
      setNote(\`Order placed. It fills when the price reaches $\${usd(limitCents)}.\`);
      setTab('orders');
    }
    setAmount('');
  };
  const pickPrice = (price: number) => {
    setKind('limit');
    setLimit((price / 100).toFixed(2));
    setNote('');
  };
  const cancel = (id: number) =>
    setDesk(prev => ({...prev, orders: prev.orders.filter(order => order.id !== id)}));

  const seen = SERIES[interval][hovered ?? COUNT - 1];
  const seenClose = hovered === null || hovered === COUNT - 1 ? last : seen.close;
  const readout: Array<[string, string]> = [
    ['Open', usd(seen.open)],
    ['High', usd(Math.max(seen.high, seenClose))],
    ['Low', usd(Math.min(seen.low, seenClose))],
    ['Close', usd(seenClose)],
  ];

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.pair)}>
                <Mark />
                <Heading level={4} accessibilityLevel={1}>
                  SOL-USD
                </Heading>
              </div>
              <div>
                <span {...stylex.props(s.last)}>{usd(last)}</span>
                <span {...stylex.props(s.delta, change < 0 ? s.down : s.up)}>{signed(change)}</span>
              </div>
              <dl {...stylex.props(s.stats)}>
                <div>
                  <dt {...stylex.props(s.statName)}>Day high</dt>
                  <dd {...stylex.props(s.statValue)}>
                    {usd(Math.max(...DAY.map(candle => candle.high)))}
                  </dd>
                </div>
                <div>
                  <dt {...stylex.props(s.statName)}>Day low</dt>
                  <dd {...stylex.props(s.statValue)}>
                    {usd(Math.min(...DAY.map(candle => candle.low)))}
                  </dd>
                </div>
                <div>
                  <dt {...stylex.props(s.statName)}>Traded today</dt>
                  <dd {...stylex.props(s.statValue)}>
                    {(DAY_VOLUME / 1000000).toFixed(2)}M SOL
                  </dd>
                </div>
              </dl>
              <div {...stylex.props(s.headEnd)}>
                <Switch label="Live" isLabelHidden={isPhone} value={isLive} onChange={setIsLive} />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Trading desk">
            <div {...stylex.props(s.desk)}>
              <section aria-label="Chart" {...stylex.props(s.pane, s.areaChart)}>
                <div {...stylex.props(s.chartHead)}>
                  <SegmentedControl
                    label="Candle length"
                    size="sm"
                    value={interval}
                    onChange={next => setInterval(next as IntervalId)}>
                    {INTERVALS.map(item => (
                      <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                    ))}
                  </SegmentedControl>
                  <span {...stylex.props(s.readout)}>
                    {readout.map(([name, text]) => (
                      <span key={name}>
                        {name}
                        <span {...stylex.props(s.readValue)}>{text}</span>
                      </span>
                    ))}
                  </span>
                </div>
                <Chart
                  isPhone={isPhone}
                  interval={interval}
                  last={last}
                  orders={desk.orders}
                  draft={kind === 'limit' && limitCents > 0 ? {side, price: limitCents} : null}
                  onDraft={price => setLimit((price / 100).toFixed(2))}
                  onMoveOrder={(id, price) =>
                    setDesk(prev =>
                      match({
                        ...prev,
                        orders: prev.orders.map(order =>
                          order.id === id ? {...order, price} : order,
                        ),
                      }),
                    )
                  }
                  onHover={setHovered}
                />
              </section>

              <section aria-label="Order book" {...stylex.props(s.pane, s.areaBook, s.edge, s.edgeTopPhone)}>
                <div {...stylex.props(s.paneHead)}>
                  <h2 {...stylex.props(s.h2)}>Order book</h2>
                </div>
                <div aria-hidden="true" {...stylex.props(s.bookRow, s.bookNames)}>
                  <span style={{textAlign: 'start'}}>Price</span>
                  <span>SOL</span>
                  <span>Total</span>
                </div>
                <BookSide
                  side="ask"
                  levels={shownAsks}
                  most={most}
                  eats={kind === 'market' && side === 'buy' ? size : 0}
                  mine={mine}
                  onPick={pickPrice}
                />
                <div {...stylex.props(s.middle)}>
                  <span {...stylex.props(s.middlePrice, isDown ? s.down : s.up)}>{usd(last)}</span>
                  <span {...stylex.props(s.quiet)} style={{fontSize: 13}}>
                    Gap {usd(asks[0].price - bids[0].price)}
                  </span>
                </div>
                <BookSide
                  side="bid"
                  levels={shownBids}
                  most={most}
                  eats={kind === 'market' && side === 'sell' ? size : 0}
                  mine={mine}
                  onPick={pickPrice}
                />
              </section>

              <section
                aria-label="Place an order"
                {...stylex.props(s.pane, s.areaTicket, s.edge, s.edgeTopPhone)}>
                <form
                  {...stylex.props(s.ticket)}
                  onSubmit={event => {
                    event.preventDefault();
                    if (canPlace) place();
                  }}>
                  <div role="group" aria-label="Side" {...stylex.props(s.sides)}>
                    <button
                      type="button"
                      aria-pressed={side === 'buy'}
                      {...stylex.props(s.sideTab, side === 'buy' && s.sideBuy)}
                      onClick={() => setSide('buy')}>
                      Buy
                    </button>
                    <button
                      type="button"
                      aria-pressed={side === 'sell'}
                      {...stylex.props(s.sideTab, side === 'sell' && s.sideSell)}
                      onClick={() => setSide('sell')}>
                      Sell
                    </button>
                  </div>
                  <SegmentedControl
                    label="Order type"
                    layout="fill"
                    value={kind}
                    onChange={next => setKind(next as 'market' | 'limit')}>
                    <SegmentedControlItem value="market" label="At market" />
                    <SegmentedControlItem value="limit" label="At my price" />
                  </SegmentedControl>
                  {kind === 'limit' && (
                    <TextInput
                      label="Price"
                      size="lg"
                      width="100%"
                      value={limit}
                      onChange={setLimit}
                    />
                  )}
                  <div {...stylex.props(s.amountRow)}>
                    <div {...stylex.props(s.grow)}>
                      <TextInput
                        label="Amount"
                        size="lg"
                        width="100%"
                        placeholder="0.00"
                        value={amount}
                        onChange={next => {
                          setAmount(next);
                          setNote('');
                        }}
                      />
                    </div>
                    <SegmentedControl
                      label="Amount in"
                      size="lg"
                      xstyle={s.units}
                      value={unit}
                      onChange={next => {
                        setUnit(next as 'usd' | 'sol');
                        setAmount(next === 'sol' ? size.toFixed(2) : value.toFixed(2));
                      }}>
                      <SegmentedControlItem value="usd" label="USD" />
                      <SegmentedControlItem value="sol" label="SOL" />
                    </SegmentedControl>
                  </div>
                  <div role="group" aria-label="Share of balance" {...stylex.props(s.shares)}>
                    {[0.25, 0.5, 0.75, 1].map(share => (
                      <button
                        key={share}
                        type="button"
                        aria-pressed={isShare(share)}
                        {...stylex.props(s.share, isShare(share) && s.shareOn)}
                        onClick={() => setShare(share)}>
                        {share === 1 ? 'Max' : \`\${share * 100}%\`}
                      </button>
                    ))}
                  </div>
                  <dl {...stylex.props(s.sums)}>
                    <div {...stylex.props(s.sum)}>
                      <dt {...stylex.props(s.quiet)}>You have</dt>
                      <dd {...stylex.props(s.sumValue)}>
                        {side === 'buy' ? dollars(cash) : \`\${coins(held)} SOL\`}
                      </dd>
                    </div>
                    <div {...stylex.props(s.sum)}>
                      <dt {...stylex.props(s.quiet)}>
                        {kind === 'market' ? 'Average price' : 'Your price'}
                      </dt>
                      <dd {...stylex.props(s.sumValue)}>\${usd(average || last)}</dd>
                    </div>
                    {kind === 'market' && (
                      <div {...stylex.props(s.sum)}>
                        <dt {...stylex.props(s.quiet)}>Worse than best price by</dt>
                        <dd {...stylex.props(s.sumValue)}>\${usd(slip)}</dd>
                      </div>
                    )}
                    <div {...stylex.props(s.sum)}>
                      <dt {...stylex.props(s.quiet)}>Fee, {(rate * 100).toFixed(2)}%</dt>
                      <dd {...stylex.props(s.sumValue)}>{dollars(fee)}</dd>
                    </div>
                    <div {...stylex.props(s.sum, s.sumBig)}>
                      <dt>{side === 'buy' ? 'You pay' : 'You get'}</dt>
                      <dd {...stylex.props(s.sumValue)}>
                        {dollars(side === 'buy' ? value + fee : value - fee)}
                      </dd>
                    </div>
                  </dl>
                  <button
                    type="submit"
                    disabled={!canPlace}
                    {...stylex.props(s.place, side === 'buy' ? s.sideBuy : s.sideSell)}>
                    {isShort
                      ? side === 'buy'
                        ? 'Not enough cash'
                        : 'Not enough SOL'
                      : size < 0.01
                        ? 'Enter an amount'
                        : \`\${side === 'buy' ? 'Buy' : 'Sell'} \${coins(size)} SOL\`}
                  </button>
                  <p aria-live="polite" {...stylex.props(s.note)}>
                    {note}
                  </p>
                </form>
                <div {...stylex.props(s.ticket, s.position)}>
                  <h2 {...stylex.props(s.h2)}>Your SOL</h2>
                  <div>
                    <span {...stylex.props(s.worth)}>{dollars((desk.coins * last) / 100)}</span>
                    <span {...stylex.props(s.delta, gain < 0 ? s.down : s.up)}>{signed(gain)}</span>
                  </div>
                  <dl {...stylex.props(s.sums)}>
                    <div {...stylex.props(s.sum)}>
                      <dt {...stylex.props(s.quiet)}>You own</dt>
                      <dd {...stylex.props(s.sumValue)}>{coins(desk.coins)} SOL</dd>
                    </div>
                    <div {...stylex.props(s.sum)}>
                      <dt {...stylex.props(s.quiet)}>You paid on average</dt>
                      <dd {...stylex.props(s.sumValue)}>\${usd(desk.cost)}</dd>
                    </div>
                    <div {...stylex.props(s.sum)}>
                      <dt {...stylex.props(s.quiet)}>Cash</dt>
                      <dd {...stylex.props(s.sumValue)}>{dollars(desk.cash)}</dd>
                    </div>
                  </dl>
                </div>
              </section>

              <section aria-label="Your orders" {...stylex.props(s.pane, s.areaOrders, s.edgeTop)}>
                <div style={{paddingInline: 10}}>
                  <TabList value={tab} onChange={setTab} aria-label="Your activity">
                    <Tab value="orders" label={\`Open orders \${desk.orders.length}\`} />
                    <Tab value="fills" label={\`Your trades \${desk.fills.length}\`} />
                  </TabList>
                </div>
                <div {...stylex.props(s.scroll)}>
                  {tab === 'orders' && desk.orders.length === 0 && (
                    <EmptyState
                      isCompact
                      title="No open orders"
                      description="Click a price in the book to start one."
                    />
                  )}
                  <ul {...stylex.props(s.plain)}>
                    {tab === 'orders'
                      ? desk.orders.map(order => (
                          <li key={order.id} {...stylex.props(s.orderRow)}>
                            <span {...stylex.props(s.strong, order.side === 'buy' ? s.up : s.down)}>
                              {order.side === 'buy' ? 'Buy' : 'Sell'}
                            </span>
                            <span>{coins(order.size)} SOL</span>
                            <span>at {usd(order.price)}</span>
                            <span {...stylex.props(s.quiet, s.wide)}>
                              {order.filled > 0
                                ? \`\${coins(order.filled)} filled so far\`
                                : \`\${usd(Math.abs(last - order.price))} away\`}
                            </span>
                            <IconButton
                              label={\`Cancel \${order.side} at \${usd(order.price)}\`}
                              tooltip="Cancel"
                              size="sm"
                              variant="ghost"
                              icon={<Icon icon={XIcon} size="sm" />}
                              onClick={() => cancel(order.id)}
                            />
                          </li>
                        ))
                      : desk.fills.map(fill => (
                          <li key={fill.id} {...stylex.props(s.orderRow)}>
                            <span {...stylex.props(s.strong, fill.side === 'buy' ? s.up : s.down)}>
                              {fill.side === 'buy' ? 'Bought' : 'Sold'}
                            </span>
                            <span>{coins(fill.size)} SOL</span>
                            <span>at {usd(fill.price)}</span>
                            <span {...stylex.props(s.quiet, s.wide)}>{fill.at}</span>
                          </li>
                        ))}
                  </ul>
                </div>
              </section>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};