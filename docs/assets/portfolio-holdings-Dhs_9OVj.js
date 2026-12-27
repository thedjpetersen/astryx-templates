var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Portfolio Holdings — an investor's workbench: what it is worth, how it got
 * there, what it is made of, and what selling a position would cost in tax.
 *
 * Frame: LayoutHeader (mark, title, account) | LayoutContent: value and
 * performance chart beside the allocation ring, then the holdings table |
 * LayoutPanel end 368: the selected position.
 *
 * One price history drives everything. The portfolio line is the sum of every
 * lot at that day's price, with money not yet invested held as cash, so the
 * chart's gain is market movement and never a deposit. Scrubbing the chart
 * rewrites the headline. Picking a slice of the ring filters the table.
 *
 * Responsive contract:
 * - >=1200px: position docked right.
 * - <1200px: the position opens in a Drawer when a row is picked.
 * - <=900px: the allocation ring moves under the chart.
 * - <=640px: rows keep name, trend, value, and gain; column sorting becomes a
 *   Selector. Nothing pans sideways.
 *
 * Container policy: bordered panels for chart, ring, and table; rows inside.
 *
 * Color policy: green and red only ever mean up and down. The ring uses its
 * own set of hues, and the amber accent marks selection.
 *
 * Fixture policy: prices come from a fixed-seed generator that always ends at
 * the listed price; today is fixed at July 2, 2026. No clocks.
 */

import {useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowDownIcon, ArrowUpIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type AccountId = 'brokerage' | 'retirement';

interface Lot {
  account: AccountId;
  bought: string;
  shares: number;
  /** Price paid per share. */
  cost: number;
}

interface Holding {
  ticker: string;
  name: string;
  type: 'Stocks' | 'Funds' | 'Bonds';
  sector: string;
  price: number;
  /** Today's move, as a share of yesterday's close. */
  day: number;
  /** Price a year ago, and daily swing. */
  yearAgo: number;
  swing: number;
  seed: number;
  lots: Lot[];
}

const HOLDINGS: Holding[] = [
  {
    ticker: 'VWRD', name: 'World Index Fund', type: 'Funds', sector: 'Broad market', price: 118.25, day: 0.0052, yearAgo: 101.4, swing: 0.008, seed: 11,
    lots: [{account: 'retirement', bought: '2022-09-06', shares: 240, cost: 84.6}, {account: 'brokerage', bought: '2023-06-20', shares: 100, cost: 91.15}, {account: 'retirement', bought: '2025-12-09', shares: 90, cost: 110.2}],
  },
  {
    ticker: 'NVTX', name: 'Novatex Systems', type: 'Stocks', sector: 'Technology', price: 186.4, day: 0.0184, yearAgo: 118.9, swing: 0.021, seed: 23,
    lots: [{account: 'brokerage', bought: '2023-03-14', shares: 80, cost: 96.5}, {account: 'brokerage', bought: '2024-08-02', shares: 40, cost: 101.25}],
  },
  {
    ticker: 'ORCH', name: 'Orchard Devices', type: 'Stocks', sector: 'Technology', price: 214.1, day: -0.0041, yearAgo: 188.2, swing: 0.014, seed: 37,
    lots: [{account: 'brokerage', bought: '2022-11-18', shares: 60, cost: 152.3}, {account: 'brokerage', bought: '2026-02-11', shares: 25, cost: 205.6}],
  },
  {
    ticker: 'BNDX', name: 'Core Bond Fund', type: 'Bonds', sector: 'Bonds', price: 72.1, day: -0.0011, yearAgo: 72.9, swing: 0.003, seed: 41,
    lots: [{account: 'retirement', bought: '2023-01-10', shares: 260, cost: 74.3}],
  },
  {
    ticker: 'TBIL', name: 'Short Treasury Fund', type: 'Bonds', sector: 'Bonds', price: 50.12, day: 0.0002, yearAgo: 50.02, swing: 0.0005, seed: 53,
    lots: [{account: 'brokerage', bought: '2024-10-01', shares: 300, cost: 50.02}],
  },
  {
    ticker: 'CSTL', name: 'Castellan Bank', type: 'Stocks', sector: 'Financials', price: 88.9, day: 0.0093, yearAgo: 71.2, swing: 0.012, seed: 67,
    lots: [{account: 'brokerage', bought: '2024-01-23', shares: 120, cost: 64.1}],
  },
  {
    ticker: 'MRDN', name: 'Meridian Health', type: 'Stocks', sector: 'Health care', price: 131.75, day: 0.0061, yearAgo: 120.3, swing: 0.011, seed: 71,
    lots: [{account: 'retirement', bought: '2023-09-05', shares: 70, cost: 108.4}],
  },
  {
    ticker: 'HELI', name: 'Helio Energy', type: 'Stocks', sector: 'Energy', price: 42.65, day: -0.0212, yearAgo: 57.8, swing: 0.02, seed: 83,
    lots: [{account: 'brokerage', bought: '2024-05-16', shares: 210, cost: 61.2}],
  },
  {
    ticker: 'FNCH', name: 'Finch and Co', type: 'Stocks', sector: 'Consumer', price: 57.3, day: -0.0124, yearAgo: 66.1, swing: 0.015, seed: 97,
    lots: [{account: 'brokerage', bought: '2025-10-07', shares: 140, cost: 63.4}],
  },
];
const CASH: Record<AccountId, number> = {brokerage: 5214.36, retirement: 1627.82};

const TODAY = '2026-07-02';
const LONG_TERM_BEFORE = '2025-07-02';
const LONG_RATE = 0.15;
const SHORT_RATE = 0.24;

// ============= PRICES =============

/** Weekdays in the year ending today, both ends included. */
const DAYS = 262;
const LAST = DAYS - 1;
const MINUTES = 79;

/** A small fixed-seed generator, so every render draws the same history. */
function generator(seed: number) {
  let state = seed * 7919;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A wandering path that starts at \`from\` and lands exactly on \`to\`. */
function path(from: number, to: number, count: number, swing: number, seed: number): number[] {
  const next = generator(seed);
  const walk = [0];
  for (let i = 1; i < count; i++) walk.push(walk[i - 1] + (next() + next() + next() - 1.5) * 2 * swing);
  const end = walk[count - 1];
  return walk.map((value, i) => {
    const share = i / (count - 1);
    return Math.exp(Math.log(from) * (1 - share) + Math.log(to) * share + value - end * share);
  });
}

const CLOSES: Record<string, number[]> = {};
const MINUTE_PRICES: Record<string, number[]> = {};
for (const holding of HOLDINGS) {
  const before = holding.price / (1 + holding.day);
  CLOSES[holding.ticker] = [...path(holding.yearAgo, before, DAYS - 1, holding.swing, holding.seed), holding.price];
  MINUTE_PRICES[holding.ticker] = path(before, holding.price, MINUTES, holding.swing / 9, holding.seed + 500);
}
const MARKET = path(100, 111.4, DAYS, 0.0075, 131);
const MARKET_MINUTES = path(MARKET[LAST - 1], MARKET[LAST], MINUTES, 0.0008, 137);

/** Weekdays ending today, as ISO dates. */
const DATES: string[] = (() => {
  const [year, month, day] = TODAY.split('-').map(Number);
  const dates: string[] = [];
  for (let back = 0; dates.length < DAYS; back++) {
    const date = new Date(Date.UTC(year, month - 1, day - back));
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) dates.unshift(date.toISOString().slice(0, 10));
  }
  return dates;
})();

type RangeId = '1D' | '1W' | '1M' | '3M' | '1Y';
const RANGES: {id: RangeId; days: number; text: string}[] = [
  {id: '1D', days: 1, text: 'today'},
  {id: '1W', days: 5, text: 'this week'},
  {id: '1M', days: 21, text: 'in a month'},
  {id: '3M', days: 63, text: 'in 3 months'},
  {id: '1Y', days: LAST, text: 'in a year'},
];

// ============= FORMAT =============

const group = (n: number) => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
function money(value: number): string {
  const cents = Math.round(Math.abs(value) * 100);
  return \`$\${group(Math.floor(cents / 100))}.\${String(cents % 100).padStart(2, '0')}\`;
}
const whole = (value: number) => \`$\${group(Math.round(Math.abs(value)))}\`;
const sign = (value: number) => (value > 0.0049 ? '+' : value < -0.0049 ? '−' : '');
const signed = (value: number) => \`\${sign(value)}\${money(value)}\`;
const percent = (share: number) => \`\${sign(share * 100)}\${Math.abs(share * 100).toFixed(2)}%\`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateText(iso: string, hasYear = false): string {
  const [year, month, day] = iso.split('-').map(Number);
  return \`\${MONTHS[month - 1]} \${day}\${hasYear ? \`, \${year}\` : ''}\`;
}
/** Five-minute steps from the 9:30 open. */
function clockText(step: number): string {
  const minutes = 9 * 60 + 30 + step * 5;
  const hour = Math.floor(minutes / 60);
  return \`\${((hour + 11) % 12) + 1}:\${String(minutes % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#9A5200, #F6B25C)',
  '--color-text-accent': 'light-dark(#8A4A00, #F8BF77)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A1700)',
  '--color-accent-muted': 'light-dark(rgba(214, 128, 20, 0.12), rgba(246, 178, 92, 0.12))',
  '--color-background-body': 'light-dark(#F6F6F4, #0E0F10)',
  '--color-background-surface': 'light-dark(#FFFFFF, #17191A)',
  '--color-background-card': 'light-dark(#FFFFFF, #17191A)',
  '--color-text-secondary': 'light-dark(#5C605F, #A5AAA9)',
  '--ph-up': 'light-dark(#0A7A48, #3FD08F)',
  '--ph-down': 'light-dark(#C22740, #FF7E89)',
  '--ph-market': 'light-dark(#8A8F8E, #7E8483)',
  '--ph-track': 'light-dark(#ECECE8, #282B2C)',
  '--ph-1': 'light-dark(#2F62C9, #7DA2F5)',
  '--ph-2': 'light-dark(#7B4FB5, #B794EA)',
  '--ph-3': 'light-dark(#1C8C95, #56C0C8)',
  '--ph-4': 'light-dark(#C98A1B, #E3B04F)',
  '--ph-5': 'light-dark(#B34D86, #E08DBB)',
  '--ph-6': 'light-dark(#6E7F2E, #AFC268)',
  '--ph-7': 'light-dark(#7A6A58, #B3A28E)',
  '--ph-8': 'light-dark(#A9AEAD, #5E6463)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const NARROW = '@media (max-width: 900px)';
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
  end: {textAlign: 'end'},
  up: {color: 'var(--ph-up)'},
  down: {color: 'var(--ph-down)'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1180,
    marginInline: 'auto',
    paddingBlock: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
  },
  top: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 296px', [NARROW]: 'minmax(0, 1fr)'}, gap: 'var(--spacing-5)'},
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  pad: {paddingBlock: 'var(--spacing-5)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  panelTitle: {fontSize: 15, lineHeight: '20px'},

  // ---- value and chart ----
  performance: {display: 'flex', flexDirection: 'column'},
  value: {
    margin: 0,
    fontSize: {default: 38, [PHONE]: 34},
    lineHeight: {default: '44px', [PHONE]: '40px'},
    fontWeight: 600,
    letterSpacing: '-0.028em',
    fontVariantNumeric: 'tabular-nums',
  },
  change: {fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  chart: {
    position: 'relative',
    // Grows to match the ring beside it when that has more groups.
    flexGrow: 1,
    minHeight: {default: 228, [PHONE]: 190},
    marginBlockStart: 'var(--spacing-5)',
    marginInlineEnd: 52,
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 6,
    borderRadius: 2,
    cursor: 'crosshair',
    touchAction: 'pan-y',
  },
  svg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  yLabel: {position: 'absolute', insetInlineStart: 'calc(100% + 8px)', transform: 'translateY(-50%)', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  dot: {
    position: 'absolute',
    width: 10,
    height: 10,
    boxSizing: 'border-box',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-card)',
    borderRadius: '50%',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
  },
  rule: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border-emphasized)', pointerEvents: 'none'},
  axis: {position: 'relative', height: 16, marginBlockStart: 8, marginInlineEnd: 52, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  axisLabel: {position: 'absolute', whiteSpace: 'nowrap'},
  controls: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-4)'},

  // ---- allocation ----
  ringHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-2)'},
  ringBody: {display: 'flex', flexDirection: {default: 'column', [NARROW]: 'row', [PHONE]: 'column'}, alignItems: 'center', gap: 'var(--spacing-4)', marginBlockStart: 'var(--spacing-4)'},
  ring: {position: 'relative', width: 168, height: 168, flexShrink: 0},
  slice: {
    cursor: 'pointer',
    outline: 'none',
    transitionProperty: 'opacity',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
  },
  faded: {opacity: 0.25},
  ringText: {position: 'absolute', inset: 34, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', pointerEvents: 'none'},
  ringShare: {fontSize: 19, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.015em', fontVariantNumeric: 'tabular-nums'},
  legend: {width: '100%', display: 'flex', flexDirection: 'column'},
  legendRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 28,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-2)',
    marginInline: 'calc(var(--spacing-2) * -1)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  legendOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  swatch: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  legendValue: {marginInlineStart: 'auto'},

  // ---- holdings ----
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)', paddingBlock: 'var(--spacing-3)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  toolsTitle: {marginInlineEnd: 'auto', display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  search: {width: {default: 200, [PHONE]: '100%'}, order: {default: 0, [PHONE]: 1}},
  cols: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(150px, 1fr) 84px 92px 100px 176px', [PHONE]: 'minmax(0, 1fr) 52px 96px'},
    columnGap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    alignItems: 'center',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  headRow: {display: {default: 'grid', [PHONE]: 'none'}, height: 36, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontSize: 12, color: 'var(--color-text-secondary)'},
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: {default: 'inherit', ':hover': 'var(--color-text-primary)'},
    fontFamily: 'inherit',
    fontSize: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  sortStart: {justifyContent: 'flex-start'},
  sortOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  row: {
    width: '100%',
    minHeight: 60,
    paddingBlock: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  still: {cursor: 'default', backgroundColor: {default: 'transparent', ':hover': 'transparent'}},
  asset: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  wide: {display: {default: 'flex', [PHONE]: 'none'}},
  phoneOnly: {display: {default: 'none', [PHONE]: 'block'}},
  spark: {display: 'block', width: '100%', height: 28, overflow: 'visible'},
  gain: {display: {default: 'grid', [PHONE]: 'none'}, gridTemplateColumns: '64px minmax(0, 1fr)', columnGap: 'var(--spacing-3)', alignItems: 'center'},
  gainBar: {position: 'relative', height: 8, borderRadius: 4, backgroundColor: 'var(--ph-track)'},
  gainFill: {position: 'absolute', insetBlock: 0, minWidth: 2},
  gainZero: {position: 'absolute', insetBlock: -4, width: 1, backgroundColor: 'var(--color-text-secondary)'},

  // ---- position ----
  part: {
    paddingBlock: 'var(--spacing-5)',
    paddingInline: 'var(--spacing-5)',
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  partFlush: {paddingInline: 0},
  positionHead: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', marginBlockEnd: 'var(--spacing-4)'},
  price: {fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  mini: {position: 'relative', height: 112, marginBlockStart: 'var(--spacing-5)'},
  miniLegend: {display: 'flex', flexWrap: 'wrap', columnGap: 'var(--spacing-4)', marginBlockStart: 'var(--spacing-3)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  miniKey: {display: 'inline-flex', alignItems: 'center', gap: 6},
  miniDash: {width: 16, borderBlockStartWidth: 1.5, borderBlockStartStyle: 'dashed', borderBlockStartColor: 'var(--color-text-secondary)'},
  miniDot: {width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--color-accent)'},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', rowGap: 'var(--spacing-3)', columnGap: 'var(--spacing-4)', margin: 0},
  fact: {margin: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  lot: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 'var(--spacing-3)', alignItems: 'center', minHeight: 48},
  partHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockEnd: 'var(--spacing-2)'},
  sell: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  sellRow: {display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-3)'},
  sellKeep: {paddingBlockStart: 'var(--spacing-3)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontWeight: 600},
  note: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 13, textWrap: 'pretty'},
});

// ============= SHARED PIECES =============

function PortfolioMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="m6.5 18.5 4.6-5 3.6 3L21.5 9" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="21" cy="9.4" r="2.2" fill="var(--color-on-accent)" />
    </svg>
  );
}

const GROUP_ORDER: Record<Grouping, string[]> = {
  type: ['Funds', 'Stocks', 'Bonds', 'Cash'],
  sector: ['Broad market', 'Technology', 'Bonds', 'Financials', 'Health care', 'Energy', 'Consumer', 'Cash'],
};
/** Same name, same color, however the ring is grouped. */
const GROUP_COLOR: Record<string, string> = {
  Funds: 'var(--ph-1)',
  'Broad market': 'var(--ph-1)',
  Stocks: 'var(--ph-2)',
  Technology: 'var(--ph-2)',
  Bonds: 'var(--ph-3)',
  Financials: 'var(--ph-4)',
  'Health care': 'var(--ph-5)',
  Energy: 'var(--ph-6)',
  Consumer: 'var(--ph-7)',
  Cash: 'var(--ph-8)',
};

function TickerTile({holding, size = 36}: {holding: Holding; size?: number}) {
  const color = GROUP_COLOR[holding.sector];
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="36" height="36" rx="18" fill={color} opacity="0.16" />
      <text x="18" y="22.6" textAnchor="middle" fontSize="13" fontWeight="700" fill={color} fontFamily="var(--font-family-body)">
        {holding.ticker.slice(0, 2)}
      </text>
    </svg>
  );
}

function linePoints(values: number[], low: number, high: number): string {
  const span = high - low || 1;
  return values.map((value, i) => \`\${((i / (values.length - 1)) * 100).toFixed(2)},\${(100 - ((value - low) / span) * 100).toFixed(2)}\`).join(' ');
}

function Sparkline({values}: {values: number[]}) {
  const isUp = values[values.length - 1] >= values[0];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.spark)}>
      <polyline points={linePoints(values, Math.min(...values), Math.max(...values))} fill="none" stroke={isUp ? 'var(--ph-up)' : 'var(--ph-down)'} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Gain since purchase around a zero line, on one scale for every row. */
function GainBar({share}: {share: number}) {
  const LOW = -0.4;
  const HIGH = 1;
  const zero = (-LOW / (HIGH - LOW)) * 100;
  const size = (Math.min(HIGH, Math.max(LOW, share)) / (HIGH - LOW)) * 100;
  return (
    <span aria-hidden="true" {...stylex.props(s.gainBar)}>
      <span
        {...stylex.props(s.gainFill)}
        style={{
          insetInlineStart: \`\${size < 0 ? zero + size : zero}%\`,
          width: \`\${Math.abs(size)}%\`,
          backgroundColor: size < 0 ? 'var(--ph-down)' : 'var(--ph-up)',
          borderRadius: size < 0 ? '4px 0 0 4px' : '0 4px 4px 0',
        }}
      />
      <span {...stylex.props(s.gainZero)} style={{insetInlineStart: \`\${zero}%\`}} />
    </span>
  );
}

// ============= PERFORMANCE CHART =============

interface PerformanceProps {
  values: number[];
  market: number[];
  labels: string[];
}

function PerformancePanel({series}: {series: (range: RangeId) => PerformanceProps}) {
  const [range, setRange] = useState<RangeId>('1Y');
  const [cursor, setCursor] = useState<number | null>(null);
  const [hasMarket, setHasMarket] = useState(false);
  const {values, market, labels} = useMemo(() => series(range), [series, range]);

  const last = values.length - 1;
  const at = Math.min(last, cursor ?? last);
  const change = values[at] - values[0];
  const isUp = values[last] >= values[0];
  const color = isUp ? 'var(--ph-up)' : 'var(--ph-down)';
  const marketChange = market[at] / market[0] - 1;

  const all = hasMarket ? [...values, ...market] : values;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const step = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 20000, 50000].find(size => (max - min) / size <= 4) ?? 100000;
  const low = min - (max - min) * 0.08;
  const high = max + (max - min) * 0.08;
  const ticks: number[] = [];
  for (let tick = Math.ceil(low / step) * step; tick <= high; tick += step) ticks.push(tick);
  const y = (value: number) => 100 - ((value - low) / (high - low)) * 100;
  const x = (index: number) => (index / last) * 100;
  const points = linePoints(values, low, high);

  const read = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setCursor(Math.min(last, Math.max(0, Math.round(((event.clientX - box.left) / box.width) * last))));
  };
  const move = (event: KeyboardEvent) => {
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (by === 0) return;
    event.preventDefault();
    setCursor(Math.min(last, Math.max(0, at + by * Math.max(1, Math.round(last / 60)))));
  };
  const rangeText = RANGES.find(item => item.id === range)?.text ?? '';
  const marks = last < 6 ? values.map((_, i) => i) : [0, 1, 2, 3, 4].map(i => Math.round((i / 4) * last));

  return (
    <section aria-label="Performance" {...stylex.props(s.panel, s.pad, s.performance)}>
      <p {...stylex.props(s.value)}>{money(values[at])}</p>
      <div {...stylex.props(s.num)}>
        <span {...stylex.props(s.change, change >= 0 ? s.up : s.down)}>
          {signed(change)} ({percent(change / values[0])})
        </span>{' '}
        <span {...stylex.props(s.quiet)}>{cursor == null ? rangeText : \`by \${labels[at]}\`}</span>
        {hasMarket && <span {...stylex.props(s.quiet)}>, market {percent(marketChange)}</span>}
      </div>
      <div
        role="group"
        tabIndex={0}
        aria-label={\`Portfolio value \${rangeText}. Use the left and right arrow keys to read it.\`}
        onPointerMove={read}
        onPointerDown={read}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={move}
        onBlur={() => setCursor(null)}
        {...stylex.props(s.chart)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.svg)}>
          <defs>
            <linearGradient id="ph-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.2" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map(tick => (
            <line key={tick} x1="0" x2="100" y1={y(tick)} y2={y(tick)} stroke="var(--color-border)" vectorEffect="non-scaling-stroke" />
          ))}
          <line x1="0" x2="100" y1={y(values[0])} y2={y(values[0])} stroke="var(--color-text-secondary)" strokeOpacity="0.6" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          <polygon points={\`0,100 \${points} 100,100\`} fill="url(#ph-fill)" />
          {hasMarket && <polyline points={linePoints(market, low, high)} fill="none" stroke="var(--ph-market)" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
          <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {ticks.map(tick => (
          <span key={tick} aria-hidden="true" {...stylex.props(s.yLabel, s.num)} style={{top: \`\${y(tick)}%\`}}>
            {step < 1000 ? \`$\${(tick / 1000).toFixed(step < 100 ? 2 : 1)}K\` : \`$\${Math.round(tick / 1000)}K\`}
          </span>
        ))}
        {cursor != null && <span {...stylex.props(s.rule)} style={{insetInlineStart: \`\${x(at)}%\`}} />}
        {cursor != null && hasMarket && <span {...stylex.props(s.dot)} style={{insetInlineStart: \`\${x(at)}%\`, top: \`\${y(market[at])}%\`, backgroundColor: 'var(--ph-market)'}} />}
        <span {...stylex.props(s.dot)} style={{insetInlineStart: \`\${x(at)}%\`, top: \`\${y(values[at])}%\`, backgroundColor: color}} />
      </div>
      <div aria-hidden="true" {...stylex.props(s.axis)}>
        {marks.map((index, i) => (
          <span key={index} {...stylex.props(s.axisLabel)} style={{insetInlineStart: \`\${x(index)}%\`, transform: i === 0 ? undefined : i === marks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)'}}>
            {labels[index]}
          </span>
        ))}
      </div>
      <div {...stylex.props(s.controls)}>
        <SegmentedControl
          label="Range"
          size="sm"
          value={range}
          onChange={value => {
            setRange(value as RangeId);
            setCursor(null);
          }}>
          {RANGES.map(item => (
            <SegmentedControlItem key={item.id} value={item.id} label={item.id} />
          ))}
        </SegmentedControl>
        <Switch label="Compare with the market" value={hasMarket} onChange={setHasMarket} />
      </div>
    </section>
  );
}

// ============= ALLOCATION =============

type Grouping = 'type' | 'sector';

interface AllocationProps {
  grouping: Grouping;
  groups: {name: string; value: number}[];
  total: number;
  picked: string | null;
  onGrouping: (grouping: Grouping) => void;
  onPick: (name: string | null) => void;
}

function AllocationPanel({grouping, groups, total, picked, onGrouping, onPick}: AllocationProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const shown = groups.find(item => item.name === (hovered ?? picked));
  const RADIUS = 68;
  const LENGTH = 2 * Math.PI * RADIUS;
  const GAP = 3;
  let offset = 0;
  return (
    <section aria-label="Allocation" {...stylex.props(s.panel, s.pad)}>
      <div {...stylex.props(s.ringHead)}>
        <Heading level={2} xstyle={s.panelTitle}>
          Allocation
        </Heading>
        <SegmentedControl label="Group by" size="sm" value={grouping} onChange={value => onGrouping(value as Grouping)}>
          <SegmentedControlItem value="type" label="Type" />
          <SegmentedControlItem value="sector" label="Sector" />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.ringBody)}>
        <div {...stylex.props(s.ring)}>
          <svg viewBox="0 0 168 168" width="168" height="168" aria-hidden="true">
            <g transform="rotate(-90 84 84)" fill="none" strokeWidth="22">
              {groups.map(item => {
                const length = (item.value / total) * LENGTH;
                const start = offset;
                offset += length;
                const isFaded = shown != null && shown.name !== item.name;
                return (
                  <circle
                    key={item.name}
                    cx="84"
                    cy="84"
                    r={RADIUS}
                    stroke={GROUP_COLOR[item.name]}
                    strokeDasharray={\`\${Math.max(1, length - GAP)} \${LENGTH}\`}
                    strokeDashoffset={-start}
                    onPointerEnter={() => setHovered(item.name)}
                    onPointerLeave={() => setHovered(null)}
                    onClick={() => onPick(picked === item.name ? null : item.name)}
                    {...stylex.props(s.slice, isFaded && s.faded)}
                  />
                );
              })}
            </g>
          </svg>
          <div {...stylex.props(s.ringText)}>
            <span {...stylex.props(s.ringShare)}>{shown == null ? whole(total) : \`\${((shown.value / total) * 100).toFixed(1)}%\`}</span>
            <span {...stylex.props(s.quiet, s.small)}>{shown == null ? 'Total' : shown.name}</span>
          </div>
        </div>
        <div {...stylex.props(s.legend)}>
          {groups.map(item => (
            <button
              key={item.name}
              type="button"
              aria-pressed={picked === item.name}
              onClick={() => onPick(picked === item.name ? null : item.name)}
              onPointerEnter={() => setHovered(item.name)}
              onPointerLeave={() => setHovered(null)}
              {...stylex.props(s.legendRow, picked === item.name && s.legendOn)}>
              <span {...stylex.props(s.swatch)} style={{backgroundColor: GROUP_COLOR[item.name]}} />
              <span {...stylex.props(s.clip)}>{item.name}</span>
              <span {...stylex.props(s.legendValue, s.num, s.quiet)}>{((item.value / total) * 100).toFixed(1)}%</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============= HOLDINGS =============

interface Position {
  holding: Holding;
  lots: Lot[];
  shares: number;
  cost: number;
  value: number;
  gain: number;
  dayGain: number;
}

function positionOf(holding: Holding, account: AccountId | 'all'): Position | null {
  const lots = holding.lots.filter(lot => account === 'all' || lot.account === account);
  if (lots.length === 0) return null;
  const shares = lots.reduce((total, lot) => total + lot.shares, 0);
  const cost = lots.reduce((total, lot) => total + lot.shares * lot.cost, 0);
  const value = shares * holding.price;
  return {holding, lots, shares, cost, value, gain: value - cost, dayGain: value - value / (1 + holding.day)};
}

type SortKey = 'name' | 'day' | 'value' | 'gain';
const SORTS: {value: SortKey; label: string}[] = [
  {value: 'value', label: 'Value'},
  {value: 'gain', label: 'Gain'},
  {value: 'day', label: 'Today'},
  {value: 'name', label: 'Name'},
];
const sortValue = (position: Position, key: SortKey) => (key === 'day' ? position.holding.day : key === 'gain' ? position.gain / position.cost : position.value);

function SortButton({id, label, sort, onSort}: {id: SortKey; label: string; sort: {key: SortKey; isDown: boolean}; onSort: (key: SortKey) => void}) {
  const isOn = sort.key === id;
  return (
    <button type="button" aria-label={\`Sort by \${label.toLowerCase()}\${isOn ? (sort.isDown ? ', highest first' : ', lowest first') : ''}\`} onClick={() => onSort(id)} {...stylex.props(s.sort, id === 'name' && s.sortStart, isOn && s.sortOn)}>
      {label}
      {isOn && <Icon icon={sort.isDown ? ArrowDownIcon : ArrowUpIcon} size="xsm" color="inherit" />}
    </button>
  );
}

function HoldingRow({position, total, isSelected, onSelect}: {position: Position; total: number; isSelected: boolean; onSelect: () => void}) {
  const {holding, value, gain, cost} = position;
  const tone = gain >= 0 ? s.up : s.down;
  return (
    <button type="button" aria-pressed={isSelected} onClick={onSelect} {...stylex.props(s.row, s.cols, isSelected && s.rowOn)}>
      <span {...stylex.props(s.asset)}>
        <TickerTile holding={holding} />
        <span {...stylex.props(s.stack)}>
          <span {...stylex.props(s.strong)}>{holding.ticker}</span>
          <span {...stylex.props(s.quiet, s.small, s.clip)}>{holding.name}</span>
        </span>
      </span>
      <Sparkline values={CLOSES[holding.ticker].slice(-64)} />
      <span {...stylex.props(s.stack, s.wide, s.end, s.num)}>
        <span>{money(holding.price)}</span>
        <span {...stylex.props(s.small, holding.day >= 0 ? s.up : s.down)}>{percent(holding.day)}</span>
      </span>
      <span {...stylex.props(s.stack, s.end, s.num)}>
        <span {...stylex.props(s.strong)}>{money(value)}</span>
        <span {...stylex.props(s.small, s.quiet, s.wide)} style={{justifyContent: 'flex-end'}}>
          {((value / total) * 100).toFixed(1)}%
        </span>
        <span {...stylex.props(s.small, s.phoneOnly, tone)}>{percent(gain / cost)}</span>
      </span>
      <span {...stylex.props(s.gain)}>
        <GainBar share={gain / cost} />
        <span {...stylex.props(s.stack, s.end, s.num)}>
          <span {...stylex.props(s.strong, tone)}>{signed(gain)}</span>
          <span {...stylex.props(s.small, tone)}>{percent(gain / cost)}</span>
        </span>
      </span>
    </button>
  );
}

// ============= POSITION =============

/** Sells the oldest shares first and splits the gain by holding period. */
function sale(position: Position, shares: number) {
  let left = shares;
  let long = 0;
  let short = 0;
  let shelteredGain = 0;
  for (const lot of [...position.lots].sort((a, b) => a.bought.localeCompare(b.bought))) {
    const sold = Math.min(left, lot.shares);
    left -= sold;
    const gain = sold * (position.holding.price - lot.cost);
    if (lot.account === 'retirement') shelteredGain += gain;
    else if (lot.bought < LONG_TERM_BEFORE) long += gain;
    else short += gain;
  }
  const taxable = long + short;
  // Losses offset gains, so a net loss owes nothing.
  const tax = taxable <= 0 ? 0 : long < 0 ? taxable * SHORT_RATE : short < 0 ? taxable * LONG_RATE : long * LONG_RATE + short * SHORT_RATE;
  return {proceeds: shares * position.holding.price, gain: taxable + shelteredGain, tax, taxable, isSheltered: shelteredGain !== 0};
}

function PositionView({position, isInDrawer}: {position: Position; isInDrawer: boolean}) {
  const {holding, lots, shares, cost, value, gain, dayGain} = position;
  const [selling, setSelling] = useState(() => Math.round(shares / 4));
  const closes = CLOSES[holding.ticker];
  const average = cost / shares;
  const low = Math.min(average, ...closes);
  const high = Math.max(average, ...closes);
  const y = (price: number) => 100 - ((price - low) / (high - low)) * 100;
  const buys = lots.map(lot => ({lot, index: DATES.findIndex(date => date >= lot.bought)})).filter(item => item.index > 0);
  const result = sale(position, selling);
  const isYearUp = closes[LAST] >= closes[0];
  const color = isYearUp ? 'var(--ph-up)' : 'var(--ph-down)';

  return (
    <div>
      <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
        {!isInDrawer && (
          <div {...stylex.props(s.positionHead)}>
            <TickerTile holding={holding} size={40} />
            <div {...stylex.props(s.stack)}>
              <Heading level={2} xstyle={s.panelTitle}>
                {holding.name}
              </Heading>
              <span {...stylex.props(s.quiet, s.small)}>
                {holding.ticker}, {holding.sector}
              </span>
            </div>
          </div>
        )}
        <div {...stylex.props(s.price)}>{money(holding.price)}</div>
        <div {...stylex.props(s.num)}>
          <span {...stylex.props(s.change, isYearUp ? s.up : s.down)}>{percent(closes[LAST] / closes[0] - 1)}</span> <span {...stylex.props(s.quiet)}>in a year</span>
        </div>
        <div role="img" aria-label={\`Price over the past year against an average cost of \${money(average)}\`} {...stylex.props(s.mini)}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.svg)}>
            <polyline points={linePoints(closes, low, high)} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <line x1="0" x2="100" y1={y(average)} y2={y(average)} stroke="var(--color-text-secondary)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
          </svg>
          {buys.map(({lot, index}) => (
            <span key={lot.bought} title={\`Bought \${lot.shares} on \${dateText(lot.bought, true)}\`} {...stylex.props(s.dot)} style={{insetInlineStart: \`\${(index / LAST) * 100}%\`, top: \`\${y(closes[index])}%\`, backgroundColor: 'var(--color-accent)', pointerEvents: 'auto'}} />
          ))}
        </div>
        <div {...stylex.props(s.miniLegend, s.num)}>
          <span {...stylex.props(s.miniKey)}>
            <span {...stylex.props(s.miniDash)} />
            Your average cost, {money(average)}
          </span>
          {buys.length > 0 && (
            <span {...stylex.props(s.miniKey)}>
              <span {...stylex.props(s.miniDot)} />
              Bought
            </span>
          )}
        </div>
      </section>

      <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
        <dl {...stylex.props(s.facts)}>
          <div>
            <dt {...stylex.props(s.quiet, s.small)}>Value</dt>
            <dd {...stylex.props(s.fact)}>{money(value)}</dd>
          </div>
          <div>
            <dt {...stylex.props(s.quiet, s.small)}>Shares</dt>
            <dd {...stylex.props(s.fact)}>{shares}</dd>
          </div>
          <div>
            <dt {...stylex.props(s.quiet, s.small)}>Gain</dt>
            <dd {...stylex.props(s.fact, gain >= 0 ? s.up : s.down)}>{signed(gain)}</dd>
          </div>
          <div>
            <dt {...stylex.props(s.quiet, s.small)}>Today</dt>
            <dd {...stylex.props(s.fact, dayGain >= 0 ? s.up : s.down)}>{signed(dayGain)}</dd>
          </div>
        </dl>
      </section>

      <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
        <div {...stylex.props(s.partHead)}>
          <Heading level={3} xstyle={s.panelTitle}>
            Purchases
          </Heading>
        </div>
        {lots.map(lot => {
          const lotGain = lot.shares * (holding.price - lot.cost);
          return (
            <div key={lot.bought} {...stylex.props(s.lot)}>
              <span {...stylex.props(s.stack)}>
                <span {...stylex.props(s.num)}>
                  {lot.shares} at {money(lot.cost)}
                </span>
                <span {...stylex.props(s.quiet, s.small, s.clip)}>
                  {dateText(lot.bought, true)}
                  {lot.account === 'retirement' ? ', retirement' : lot.bought >= LONG_TERM_BEFORE ? ', under a year' : ''}
                </span>
              </span>
              <span {...stylex.props(s.num, s.strong, lotGain >= 0 ? s.up : s.down)}>{signed(lotGain)}</span>
            </div>
          );
        })}
      </section>

      <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
        <div {...stylex.props(s.partHead)}>
          <Heading level={3} xstyle={s.panelTitle}>
            If you sell
          </Heading>
        </div>
        <div {...stylex.props(s.sell)}>
          <Slider label="Shares to sell" isLabelHidden min={0} max={shares} step={1} value={selling} valueDisplay="text" formatValue={(count: number) => \`\${count} \${count === 1 ? 'share' : 'shares'}\`} onChange={(count: number) => setSelling(count)} />
          <div {...stylex.props(s.sellRow)}>
            <span {...stylex.props(s.quiet)}>Sale</span>
            <span {...stylex.props(s.num)}>{money(result.proceeds)}</span>
          </div>
          <div {...stylex.props(s.sellRow)}>
            <span {...stylex.props(s.quiet)}>{result.gain >= 0 ? 'Gain' : 'Loss'}</span>
            <span {...stylex.props(s.num, result.gain >= 0 ? s.up : s.down)}>{signed(result.gain)}</span>
          </div>
          <div {...stylex.props(s.sellRow)}>
            <span {...stylex.props(s.quiet)}>Estimated tax</span>
            <span {...stylex.props(s.num)}>{result.tax > 0 ? \`−\${money(result.tax)}\` : money(0)}</span>
          </div>
          <div {...stylex.props(s.sellRow, s.sellKeep)}>
            <span>You keep</span>
            <span {...stylex.props(s.num)}>{money(result.proceeds - result.tax)}</span>
          </div>
          <p {...stylex.props(s.note)}>
            {result.taxable < 0
              ? \`A loss of \${money(result.taxable)} can offset other gains this year.\`
              : result.isSheltered
                ? 'Oldest shares go first. Sales inside the retirement account are not taxed.'
                : 'Oldest shares go first. 15% after a year, 24% before.'}
          </p>
        </div>
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function PortfolioHoldings() {
  const isDocked = useMediaQuery('(min-width: 1200px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [account, setAccount] = useState<AccountId | 'all'>('all');
  const [grouping, setGrouping] = useState<Grouping>('type');
  const [picked, setPicked] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{key: SortKey; isDown: boolean}>({key: 'value', isDown: true});
  const [ticker, setTicker] = useState('NVTX');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const positions = useMemo(() => HOLDINGS.map(holding => positionOf(holding, account)).filter((item): item is Position => item != null), [account]);
  const cash = account === 'all' ? CASH.brokerage + CASH.retirement : CASH[account];
  const total = positions.reduce((sum, item) => sum + item.value, 0) + cash;

  /** Portfolio value over a range, with uninvested money counted as cash. */
  const series = useMemo(() => {
    const at = (index: number, price: (ticker: string) => number) =>
      positions.reduce(
        (sum, item) => sum + item.lots.reduce((lotSum, lot) => lotSum + lot.shares * (lot.bought <= DATES[index] ? price(item.holding.ticker) : lot.cost), 0),
        cash,
      );
    return (range: RangeId): PerformanceProps => {
      if (range === '1D') {
        const steps = Array.from({length: MINUTES}, (_, i) => i);
        const values = steps.map(i => at(LAST, id => MINUTE_PRICES[id][i]));
        return {values, market: MARKET_MINUTES.map(price => (price / MARKET_MINUTES[0]) * values[0]), labels: steps.map(clockText)};
      }
      const days = RANGES.find(item => item.id === range)?.days ?? LAST;
      const indexes = Array.from({length: days + 1}, (_, i) => LAST - days + i);
      const values = indexes.map(index => at(index, id => CLOSES[id][index]));
      return {values, market: indexes.map(index => (MARKET[index] / MARKET[indexes[0]]) * values[0]), labels: indexes.map(index => dateText(DATES[index]))};
    };
  }, [positions, cash]);

  const groups = GROUP_ORDER[grouping]
    .map(name => ({name, value: name === 'Cash' ? cash : positions.filter(item => item.holding[grouping] === name).reduce((sum, item) => sum + item.value, 0)}))
    .filter(item => item.value > 0);

  const words = query.trim().toLowerCase();
  const rows = positions
    .filter(item => picked == null || item.holding[grouping] === picked)
    .filter(item => \`\${item.holding.ticker} \${item.holding.name} \${item.holding.sector}\`.toLowerCase().includes(words))
    .sort((a, b) => {
      const order = sort.key === 'name' ? b.holding.ticker.localeCompare(a.holding.ticker) : sortValue(a, sort.key) - sortValue(b, sort.key);
      return sort.isDown ? -order : order;
    });
  const hasCash = (picked == null || picked === 'Cash') && 'cash'.includes(words);
  const selected = positions.find(item => item.holding.ticker === ticker) ?? positions[0];
  const onSort = (key: SortKey) => setSort(current => ({key, isDown: current.key === key ? !current.isDown : true}));

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <PortfolioMark />
              <Heading level={1} xstyle={s.title}>
                Portfolio
              </Heading>
              <Selector
                label="Account"
                isLabelHidden
                width={176}
                options={[
                  {value: 'all', label: 'All accounts'},
                  {value: 'brokerage', label: 'Brokerage'},
                  {value: 'retirement', label: 'Retirement'},
                ]}
                value={account}
                onChange={value => {
                  setAccount(value as AccountId | 'all');
                  setPicked(null);
                }}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.top)}>
                <PerformancePanel series={series} />
                <AllocationPanel
                  grouping={grouping}
                  groups={groups}
                  total={total}
                  picked={picked}
                  onGrouping={value => {
                    setGrouping(value);
                    setPicked(null);
                  }}
                  onPick={setPicked}
                />
              </div>

              <section aria-label="Holdings" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.tools)}>
                  <div {...stylex.props(s.toolsTitle)}>
                    <Heading level={2} xstyle={s.panelTitle}>
                      Holdings
                    </Heading>
                    {picked != null && <Button size="sm" variant="secondary" label={\`Clear \${picked} filter\`} endContent={<Icon icon={XIcon} size="xsm" color="inherit" />} onClick={() => setPicked(null)}>{picked}</Button>}
                  </div>
                  {isPhone && <Selector label="Sort by" isLabelHidden size="sm" width={104} options={SORTS} value={sort.key} onChange={key => setSort({key: key as SortKey, isDown: true})} />}
                  <div {...stylex.props(s.search)}>
                    <TextInput label="Search holdings" isLabelHidden placeholder="Search" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} />
                  </div>
                </div>
                <div {...stylex.props(s.cols, s.headRow)}>
                  <SortButton id="name" label="Name" sort={sort} onSort={onSort} />
                  <span>3 months</span>
                  <SortButton id="day" label="Price" sort={sort} onSort={onSort} />
                  <SortButton id="value" label="Value" sort={sort} onSort={onSort} />
                  <SortButton id="gain" label="Since you bought" sort={sort} onSort={onSort} />
                </div>
                {rows.map(item => (
                  <HoldingRow
                    key={item.holding.ticker}
                    position={item}
                    total={total}
                    isSelected={isDocked && item.holding.ticker === selected.holding.ticker}
                    onSelect={() => {
                      setTicker(item.holding.ticker);
                      setIsDrawerOpen(true);
                    }}
                  />
                ))}
                {hasCash && (
                  <div {...stylex.props(s.row, s.cols, s.still)}>
                    <span {...stylex.props(s.asset)}>
                      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" style={{flexShrink: 0}}>
                        <rect width="36" height="36" rx="18" fill="var(--ph-8)" opacity="0.22" />
                        <text x="18" y="23" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--color-text-secondary)">
                          $
                        </text>
                      </svg>
                      <span {...stylex.props(s.stack)}>
                        <span {...stylex.props(s.strong)}>Cash</span>
                        <span {...stylex.props(s.quiet, s.small)}>Ready to invest</span>
                      </span>
                    </span>
                    <span />
                    <span {...stylex.props(s.wide)} />
                    <span {...stylex.props(s.stack, s.end, s.num)}>
                      <span {...stylex.props(s.strong)}>{money(cash)}</span>
                      <span {...stylex.props(s.small, s.quiet)}>{((cash / total) * 100).toFixed(1)}%</span>
                    </span>
                  </div>
                )}
                {rows.length === 0 && !hasCash && (
                  <div {...stylex.props(s.pad)}>
                    <EmptyState isCompact title="No matches" description="Try a ticker, a name, or a sector." actions={<Button size="sm" label="Clear search" onClick={() => setQuery('')} />} />
                  </div>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={368} padding={0} hasDivider label="Position">
              <PositionView key={\`\${selected.holding.ticker}-\${account}\`} position={selected} isInDrawer={false} />
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} width={400} experimental={{isFullWidthOnMobile: true}} padding={5} label="Position">
          <DrawerHeader style={{margin: '-20px -20px 0'}} title={selected.holding.name} subtitle={\`\${selected.holding.ticker}, \${selected.holding.sector}\`} onOpenChange={setIsDrawerOpen} />
          <PositionView key={\`\${selected.holding.ticker}-\${account}\`} position={selected} isInDrawer />
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};