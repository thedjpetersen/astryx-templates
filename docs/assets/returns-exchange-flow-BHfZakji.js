var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Returns & Exchange — a shopper sends clothes back to Marlow, swaps a size or
 * color, or takes the money, and leaves with a label that scans.
 *
 * Frame: LayoutHeader (mark, order) | LayoutContent, one 680px column: stepper,
 * the current step, back and continue | LayoutPanel end 360: what is going
 * back, what is coming, and the money.
 *
 * Four steps: items and reasons, exchange or refund per item, how to send it,
 * label. Swapping a color redraws the garment, sold out sizes say so, and a
 * "too small" reason suggests the next size up. Damage or a wrong item makes
 * shipping free. The code on the label is a real QR code of the return number.
 *
 * Responsive contract:
 * - >=1040px: summary docked right.
 * - <1040px: summary becomes one line in a bottom bar with the main button, and
 *   opens as a bottom sheet style Drawer.
 * - <=640px: garment art shrinks, size and color rows wrap. Nothing pans.
 * - Print: only the label.
 *
 * Container policy: one bordered panel per garment, plain rows elsewhere.
 *
 * Fixture policy: one order in integer cents, today fixed at September 22,
 * 2026. No clocks or randomness.
 */

import {useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Step, Stepper} from '@astryxdesign/core/Stepper';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowRightIcon, MailIcon, MinusIcon, PlusIcon, PrinterIcon} from 'lucide-react';

// ============= FIXTURES =============

type Garment = 'sweater' | 'chino' | 'shirt' | 'boxers';

interface Color {
  name: string;
  main: string;
  shade: string;
}

interface Line {
  id: string;
  name: string;
  garment: Garment;
  color: string;
  size: string;
  qty: number;
  cents: number;
  colors: Color[];
  sizes: string[];
  /** "Color/size" pairs we have run out of. */
  gone: string[];
  blocked?: string;
}

const LINES: Line[] = [
  {
    id: 'sweater', name: 'Merino crew sweater', garment: 'sweater', color: 'Moss', size: 'M', qty: 1, cents: 12800, sizes: ['XS', 'S', 'M', 'L', 'XL'], gone: ['Moss/XL', 'Oat/L', 'Rust/S', 'Rust/M'],
    colors: [{name: 'Moss', main: '#6F7F55', shade: '#55633F'}, {name: 'Oat', main: '#DCCDB1', shade: '#BFAD8C'}, {name: 'Ink', main: '#3B4C74', shade: '#2A3856'}, {name: 'Rust', main: '#B4593A', shade: '#8C4229'}],
  },
  {
    id: 'shirt', name: 'Oxford shirt', garment: 'shirt', color: 'Sky', size: 'M', qty: 2, cents: 8400, sizes: ['S', 'M', 'L', 'XL'], gone: ['White/S'],
    colors: [{name: 'Sky', main: '#A9C6E3', shade: '#7FA3C6'}, {name: 'White', main: '#F2F1EC', shade: '#CFCDC4'}, {name: 'Rose', main: '#E3B1AC', shade: '#C78B85'}],
  },
  {
    id: 'chino', name: 'Everyday chino', garment: 'chino', color: 'Sand', size: '32', qty: 1, cents: 9800, sizes: ['30', '31', '32', '33', '34', '36'], gone: ['Navy/33', 'Olive/32'],
    colors: [{name: 'Sand', main: '#CBB38B', shade: '#A98F64'}, {name: 'Navy', main: '#3B4A6B', shade: '#29344D'}, {name: 'Olive', main: '#76754A', shade: '#585733'}],
  },
  {
    id: 'boxers', name: 'Boxer briefs, 3 pack', garment: 'boxers', color: 'Slate', size: 'M', qty: 1, cents: 3600, sizes: ['M'], gone: [], blocked: 'Underwear cannot come back',
    colors: [{name: 'Slate', main: '#7C8794', shade: '#5C6672'}],
  },
];
const lineOf = (id: string) => LINES.find(line => line.id === id) ?? LINES[0];
const colorOf = (line: Line, name: string) => line.colors.find(color => color.name === name) ?? line.colors[0];

type ReasonId = 'small' | 'big' | 'color' | 'mind' | 'damaged' | 'wrong';
const REASONS: {id: ReasonId; label: string; isOurFault?: boolean}[] = [
  {id: 'small', label: 'Too small'},
  {id: 'big', label: 'Too big'},
  {id: 'color', label: 'Color looks different'},
  {id: 'mind', label: 'Changed my mind'},
  {id: 'damaged', label: 'Arrived damaged', isOurFault: true},
  {id: 'wrong', label: 'Wrong item', isOurFault: true},
];

type MethodId = 'drop' | 'mail' | 'pickup';
const METHODS: {id: MethodId; name: string; note: string; cents: number}[] = [
  {id: 'drop', name: 'Drop it off', note: 'Bennett Pharmacy, 0.4 miles away. No box or label needed.', cents: 0},
  {id: 'mail', name: 'Mail it', note: 'Print a label and leave the box with any post office.', cents: 600},
  {id: 'pickup', name: 'Have it picked up', note: 'A driver brings the label and takes the box.', cents: 900},
];
const DAYS = ['Thursday, Sept 24', 'Friday, Sept 25', 'Saturday, Sept 26'];

const RETURN_CODE = 'MW-20418-R7';
const DEADLINE = 'October 14';
const STEP_NAMES = ['Items', 'Swap or refund', 'Send it back', 'Label'];

// ============= STATE AND MATH =============

interface Pick {
  qty: number;
  reason: ReasonId | null;
  note: string;
  want: 'exchange' | 'refund';
  color: string;
  size: string;
}
type Picks = Record<string, Pick>;

const money = (cents: number) => \`$\${(cents / 100).toFixed(2)}\`;
const isGone = (line: Line, color: string, size: string) => line.gone.includes(\`\${color}/\${size}\`);
const isSame = (line: Line, pick: Pick) => pick.color === line.color && pick.size === line.size;
const isFaulty = (pick: Pick) => REASONS.some(reason => reason.id === pick.reason && reason.isOurFault === true);

/** The size to offer first, from the reason. */
function suggestSize(line: Line, reason: ReasonId | null): string | null {
  const at = line.sizes.indexOf(line.size);
  const next = reason === 'small' ? line.sizes[at + 1] : reason === 'big' ? line.sizes[at - 1] : undefined;
  return next != null && !isGone(line, line.color, next) ? next : null;
}

/** An exchange needs a real change unless we sent something broken or wrong. */
const isSettled = (line: Line, pick: Pick) => pick.want === 'refund' || (!isGone(line, pick.color, pick.size) && (!isSame(line, pick) || isFaulty(pick)));

interface Totals {
  refund: number;
  bonus: number;
  fee: number;
  isWaived: boolean;
  back: number;
}

function totalsOf(picks: Picks, payTo: 'card' | 'credit', method: MethodId): Totals {
  const entries = Object.entries(picks);
  const refund = entries.filter(([, pick]) => pick.want === 'refund').reduce((sum, [id, pick]) => sum + lineOf(id).cents * pick.qty, 0);
  const bonus = payTo === 'credit' ? Math.round(refund * 0.1) : 0;
  const isWaived = entries.some(([, pick]) => isFaulty(pick));
  const price = METHODS.find(item => item.id === method)?.cents ?? 0;
  const fee = isWaived ? 0 : price;
  return {refund, bonus, fee, isWaived: isWaived && price > 0, back: refund + bonus - fee};
}

// ============= QR CODE =============

/** Encodes up to 32 characters as a version 2, level L code (25 by 25). */
function qrOf(text: string): boolean[][] {
  const size = 25;
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let index = length - 1; index >= 0; index -= 1) bits.push((value >> index) & 1);
  };
  const bytes = Array.from(text, char => char.charCodeAt(0));
  push(4, 4);
  push(bytes.length, 8);
  bytes.forEach(byte => push(byte, 8));
  push(0, Math.min(4, 272 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const data: number[] = [];
  for (let index = 0; index < bits.length; index += 8) data.push(Number.parseInt(bits.slice(index, index + 8).join(''), 2));
  for (let pad = 0; data.length < 34; pad += 1) data.push(pad % 2 === 0 ? 0xec : 0x11);

  // Reed-Solomon over GF(256): ten check bytes.
  const exp: number[] = [];
  const log: number[] = [];
  for (let index = 0, value = 1; index < 255; index += 1) {
    exp[index] = value;
    log[value] = index;
    value <<= 1;
    if (value > 255) value ^= 0x11d;
  }
  const times = (a: number, b: number) => (a === 0 || b === 0 ? 0 : exp[(log[a] + log[b]) % 255]);
  let generator = [1];
  for (let degree = 0; degree < 10; degree += 1) {
    const next = new Array<number>(generator.length + 1).fill(0);
    generator.forEach((value, index) => {
      next[index] ^= value;
      next[index + 1] ^= times(value, exp[degree]);
    });
    generator = next;
  }
  const rest = [...data, ...new Array<number>(10).fill(0)];
  for (let index = 0; index < 34; index += 1) {
    const lead = rest[index];
    generator.forEach((value, offset) => {
      rest[index + offset] ^= times(value, lead);
    });
  }
  const stream = [...data, ...rest.slice(34)].flatMap(byte => Array.from({length: 8}, (_, index) => (byte >> (7 - index)) & 1));

  const grid: (boolean | null)[][] = Array.from({length: size}, () => new Array<boolean | null>(size).fill(null));
  const square = (row: number, column: number, radius: number, isOn: (ring: number) => boolean) => {
    for (let y = -radius; y <= radius; y += 1) {
      for (let x = -radius; x <= radius; x += 1) {
        if (grid[row + y]?.[column + x] !== undefined) grid[row + y][column + x] = isOn(Math.max(Math.abs(x), Math.abs(y)));
      }
    }
  };
  [[3, 3], [3, size - 4], [size - 4, 3]].forEach(([row, column]) => square(row, column, 4, ring => ring !== 2 && ring !== 4));
  square(18, 18, 2, ring => ring !== 1);
  for (let index = 8; index < size - 8; index += 1) {
    grid[6][index] = index % 2 === 0;
    grid[index][6] = index % 2 === 0;
  }
  Array.from('111011111000100', Number).forEach((bit, index) => {
    const isOn = bit === 1;
    if (index < 6) grid[8][index] = isOn;
    else if (index === 6) grid[8][7] = isOn;
    else if (index === 7) grid[8][8] = isOn;
    else if (index === 8) grid[7][8] = isOn;
    else grid[14 - index][8] = isOn;
    if (index < 7) grid[size - 1 - index][8] = isOn;
    else grid[8][size - 15 + index] = isOn;
  });
  grid[size - 8][8] = true;

  let at = 0;
  let isUp = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < size; step += 1) {
      const row = isUp ? size - 1 - step : step;
      for (const column of [right, right - 1]) {
        if (grid[row][column] != null) continue;
        grid[row][column] = ((stream[at] ?? 0) === 1) !== ((row + column) % 2 === 0);
        at += 1;
      }
    }
    isUp = !isUp;
  }
  return grid.map(row => row.map(cell => cell === true));
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#2D4A78, #A9C5F4)',
  '--color-text-accent': 'light-dark(#2D4A78, #B4CDF7)',
  '--color-on-accent': 'light-dark(#FFFFFF, #101E36)',
  '--color-accent-muted': 'light-dark(rgba(45, 74, 120, 0.08), rgba(169, 197, 244, 0.12))',
  '--color-background-body': 'light-dark(#F7F7F8, #121315)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1D20)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1D20)',
  '--color-text-secondary': 'light-dark(#5C6068, #A8ACB4)',
  '--rx-tile': 'light-dark(#EFEFF1, #43474F)',
  '--rx-good': 'light-dark(#22694A, #86D1AC)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const PRINT = '@media print';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  root: {
    height: {default: '100dvh', [PRINT]: 'auto'},
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  noPrint: {display: {default: null, [PRINT]: 'none'}},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  good: {color: 'var(--rx-good)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  plain: {
    borderWidth: 0,
    margin: 0,
    padding: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em', marginInlineEnd: 'auto'},

  column: {
    maxWidth: 680,
    marginInline: 'auto',
    paddingBlockStart: {default: 36, [PHONE]: 'var(--spacing-5)'},
    paddingBlockEnd: {default: 64, [PHONE]: 'var(--spacing-8)'},
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  title: {margin: 0, marginBlockStart: {default: 36, [PHONE]: 24}, fontSize: {default: 28, [PHONE]: 24}, lineHeight: {default: '34px', [PHONE]: '30px'}, fontWeight: 650, letterSpacing: '-0.022em', textWrap: 'balance'},
  lead: {margin: 0, marginBlockStart: 6, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  stack: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-5)'},
  actions: {display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-6)'},

  panel: {borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-card)', overflow: 'hidden'},
  panelOn: {borderColor: 'var(--color-accent)'},

  // ---- item rows ----
  item: {display: 'grid', gridTemplateColumns: {default: 'auto 84px minmax(0, 1fr) auto', [PHONE]: 'auto 64px minmax(0, 1fr)'}, alignItems: 'center', columnGap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}, padding: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}},
  itemHit: {cursor: 'pointer'},
  itemOff: {opacity: 0.62},
  art: {display: 'block', width: '100%', aspectRatio: '1', padding: 6, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rx-tile)'},
  price: {fontVariantNumeric: 'tabular-nums', gridColumn: {default: 'auto', [PHONE]: '3'}},
  why: {paddingInline: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}, paddingBlockEnd: 'var(--spacing-5)', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)'},
  whyLabel: {marginBlockEnd: 8, fontWeight: 600},
  qty: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  qtyValue: {minWidth: 48, textAlign: 'center', fontVariantNumeric: 'tabular-nums'},

  chips: {display: 'flex', flexWrap: 'wrap', gap: 8},
  chip: {
    minHeight: 36,
    paddingInline: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  chipOn: {borderColor: 'var(--color-accent)', backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)', fontWeight: 600},

  // ---- swap ----
  swap: {display: 'grid', gridTemplateColumns: {default: '216px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 'var(--spacing-5)', rowGap: 'var(--spacing-4)', padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  stage: {display: 'flex', alignItems: 'center', justifyContent: 'center', height: {default: 216, [PHONE]: 168}, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rx-tile)'},
  stageArt: {width: {default: 176, [PHONE]: 144}, height: {default: 176, [PHONE]: 144}},
  swapBody: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', minWidth: 0},
  swatches: {display: 'flex', gap: 10},
  swatch: {width: 34, height: 34, padding: 3, borderRadius: 'var(--radius-full)', borderWidth: 2, borderStyle: 'solid', borderColor: 'transparent'},
  swatchOn: {borderColor: 'var(--color-accent)'},
  swatchFill: {display: 'block', width: '100%', height: '100%', borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.14)'},
  size: {minWidth: 46, justifyContent: 'center', textAlign: 'center', paddingInline: 10, borderRadius: 'var(--radius-element)'},
  sizeGone: {
    color: 'var(--color-text-disabled)',
    borderColor: 'var(--color-border)',
    cursor: 'not-allowed',
    backgroundColor: {default: 'transparent', ':hover': 'transparent'},
    backgroundImage: 'linear-gradient(to top right, transparent calc(50% - 0.7px), var(--color-border-emphasized) calc(50% - 0.7px), var(--color-border-emphasized) calc(50% + 0.7px), transparent calc(50% + 0.7px))',
  },
  fieldName: {marginBlockEnd: 6},

  section: {marginBlockStart: 'var(--spacing-3)'},
  early: {paddingBlock: 'var(--spacing-4)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},

  // ---- choices ----
  choices: {margin: 0, padding: 0, borderWidth: 0, marginBlockStart: 'var(--spacing-5)', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  legend: {padding: 0, marginBlockEnd: 'var(--spacing-3)', fontSize: 17, fontWeight: 650},
  choice: {
    display: 'grid',
    gridTemplateColumns: '20px 48px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    padding: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    cursor: 'pointer',
  },
  radio: {width: 18, height: 18, margin: 0, accentColor: 'var(--color-accent)', borderRadius: 'var(--radius-full)', outline: {default: 'none', ':focus-visible': FOCUS}, outlineOffset: 3, cursor: 'pointer'},
  glyph: {display: 'block', width: 48, height: 48, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rx-tile)', color: 'var(--color-text-accent)'},
  days: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 'var(--spacing-4)'},

  // ---- label ----
  paper: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 208px', [PHONE]: 'minmax(0, 1fr)'},
    marginBlockStart: 'var(--spacing-5)',
    borderRadius: 'var(--radius-container)',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    color: '#16181C',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', [PRINT]: '#16181C'},
  },
  paperText: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', padding: 'var(--spacing-5)'},
  paperTo: {fontSize: 20, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.01em'},
  paperMeta: {color: '#5A5E66', fontSize: 13, lineHeight: '18px'},
  paperRow: {display: 'flex', gap: 'var(--spacing-6)', paddingBlockStart: 'var(--spacing-3)', marginBlockStart: 'auto', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: '#D9DBDF'},
  paperCode: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 'var(--spacing-5)',
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderInlineStartStyle: 'dashed',
    borderInlineStartColor: '#B9BCC3',
    borderBlockStartWidth: {default: 0, [PHONE]: 1},
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: '#B9BCC3',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
  },
  qr: {display: 'block', width: 160, height: 160},
  buttons: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-4)'},
  next: {listStyle: 'none', margin: 0, marginBlockStart: 'var(--spacing-6)', padding: 0},
  nextRow: {position: 'relative', display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr)', columnGap: 14, paddingBlockEnd: 'var(--spacing-5)'},
  nextDot: {width: 10, height: 10, marginBlockStart: 6, marginInlineStart: 2, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent)'},
  nextDotLater: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 2px var(--color-border-emphasized)'},
  nextLine: {position: 'absolute', insetInlineStart: 6, insetBlockStart: 20, insetBlockEnd: -4, width: 2, backgroundColor: 'var(--color-border)'},

  // ---- summary ----
  summary: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', padding: 'var(--spacing-5)'},
  summaryFlush: {paddingInline: 0, paddingBlockEnd: 0},
  summaryTitle: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 650},
  going: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr)', columnGap: 12, alignItems: 'center'},
  change: {display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap'},
  arrow: {display: 'inline-flex', color: 'var(--color-text-secondary)'},
  totals: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 8, margin: 0, paddingBlockStart: 'var(--spacing-4)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  dd: {margin: 0, textAlign: 'end'},
  big: {fontSize: 20, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.01em'},
  bottom: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)'},
  bottomLink: {textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: 'var(--color-border-emphasized)'},
  settle: {animationName: {default: stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}}), [REDUCED]: 'none'}, animationDuration: '200ms'},
});

// ============= ILLUSTRATIONS =============

const RIB = {fill: 'none', strokeWidth: 2, strokeLinecap: 'round'} as const;

const DRAWINGS: Record<Garment, (main: string, shade: string) => ReactNode> = {
  sweater: (main, shade) => (
    <>
      <path d="M43 20 27 27 11 82c-1 4 1 6 4 7l9 2c4 1 6-1 7-4l7-26v36c0 3 2 5 5 5h34c3 0 5-2 5-5V61l7 26c1 3 3 5 7 4l9-2c3-1 5-3 4-7L93 27 77 20c-5 9-29 9-34 0z" fill={main} />
      <path d="M43 20c5 9 29 9 34 0l-5-3c-4 6-20 6-24 0z" fill={shade} />
      <path d="M38 92h44v5c0 3-2 5-5 5H43c-3 0-5-2-5-5zM12 79l19 5-2 5c-1 2-3 3-5 2l-9-2c-3-1-5-3-4-7zM108 79l-19 5 2 5c1 2 3 3 5 2l9-2c3-1 5-3 4-7z" fill={shade} />
      <path d="M38 61V44M82 61V44" stroke={shade} {...RIB} />
      <path d="M46 97h.1M53 97h.1M60 97h.1M67 97h.1M74 97h.1" stroke={main} strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  shirt: (main, shade) => (
    <>
      <path d="M44 18 27 26 12 80c-1 4 0 6 4 7l9 2c3 1 5 0 6-4l7-24v41c14 4 30 4 44 0V61l7 24c1 4 3 5 6 4l9-2c4-1 5-3 4-7L93 26 76 18z" fill={main} />
      <path d="m44 18 16 14-10 9-10-20zM76 18 60 32l10 9 10-20z" fill={shade} />
      <path d="M60 32v72" stroke={shade} strokeWidth="2.5" />
      {[48, 62, 76, 90].map(y => (
        <circle key={y} cx="60" cy={y} r="1.900" fill="#FFFFFF" stroke={shade} />
      ))}
      <path d="M66 52h11v10c0 3-11 3-11 0z" fill={shade} opacity="0.55" />
      <path d="m12 78 19 5M108 78l-19 5" stroke={shade} {...RIB} />
    </>
  ),
  chino: (main, shade) => (
    <>
      <path d="M38 12h44l10 90c0 3-2 5-5 5H72c-3 0-4-1-5-4l-7-56-7 56c-1 3-2 4-5 4H33c-3 0-5-2-5-5z" fill={main} />
      <path d="M38 12h44l1 9H37z" fill={shade} />
      <path d="M60 21v26M41 24c1 8-3 12-6 14M79 24c-1 8 3 12 6 14M29 97l24 1M91 97l-24 1" stroke={shade} {...RIB} />
      <circle cx="60" cy="16.500" r="2.200" fill={main} />
    </>
  ),
  boxers: (main, shade) => (
    <>
      <path d="M26 34h68l8 46c1 4-1 6-5 6H70l-10-18-10 18H23c-4 0-6-2-5-6z" fill={main} />
      <path d="M26 30c0-3 1-4 4-4h60c3 0 4 1 4 4v10H26z" fill={shade} />
      <path d="M52 40c0 14 3 22 8 28 5-6 8-14 8-28" stroke={shade} {...RIB} />
    </>
  ),
};

function GarmentArt({garment, color, xstyle}: {garment: Garment; color: Color; xstyle?: stylex.StyleXStyles}) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" {...stylex.props(xstyle)}>
      {DRAWINGS[garment](color.main, color.shade)}
    </svg>
  );
}

/** A needle and one stitch. */
function MarlowMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="15" fill="var(--color-accent)" />
      <path d="M8.500 20.500V11l6.500 6.500 6.500-6.500v9.500" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QrCode({text}: {text: string}) {
  const cells = useMemo(() => qrOf(text), [text]);
  const path = cells.map((row, y) => row.map((isOn, x) => (isOn ? \`M\${x} \${y}h1v1h-1z\` : '')).join('')).join('');
  return (
    <svg viewBox="-1 -1 27 27" role="img" aria-label={\`QR code for return \${text}\`} shapeRendering="crispEdges" {...stylex.props(s.qr)}>
      <path d={path} fill="#16181C" />
    </svg>
  );
}

type GlyphId = MethodId | 'card' | 'credit';
const GLYPHS: Record<GlyphId, ReactNode> = {
  drop: <path d="M12 21v14h24V21M10 21l3-8h22l3 8c0 3.600-5.600 3.600-7 0-1.400 3.600-5.600 3.600-7 0-1.400 3.600-5.600 3.600-7 0-1.400 3.600-7 3.600-7 0zM20 35v-8h8v8" />,
  mail: <path d="M11 17h26v18H11zM11 17l5-5h16l5 5M24 12v11M20 23h8" />,
  pickup: <path d="M8 15h19v17H8zM27 21h7l6 6v5H27zM14 35a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM33 35a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />,
  card: <path d="M10 15h28v19H10zM10 21h28M15 29h6" />,
  credit: <path d="M10 18h28v5c-3 0-3 5 0 5v6H10v-6c3 0 3-5 0-5zM24 22v8M20 26h8" />,
};

interface ChoiceOption {
  id: GlyphId;
  name: string;
  note: string;
  end: string;
}

/** Native radios inside full-width rows, so arrow keys work as people expect. */
function Choices({name, legend, options, value, onChange}: {name: string; legend?: string; options: ChoiceOption[]; value: string; onChange: (id: string) => void}) {
  return (
    <fieldset aria-label={legend == null ? name : undefined} {...stylex.props(s.choices)}>
      {legend != null && <legend {...stylex.props(s.legend)}>{legend}</legend>}
      {options.map(option => (
        <label key={option.id} {...stylex.props(s.panel, s.choice, option.id === value && s.panelOn)}>
          <input type="radio" name={name} value={option.id} checked={option.id === value} onChange={() => onChange(option.id)} {...stylex.props(s.radio)} />
          <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" {...stylex.props(s.glyph)}>
            {GLYPHS[option.id]}
          </svg>
          <span>
            <span {...stylex.props(s.strong)}>{option.name}</span>
            <br />
            <span {...stylex.props(s.quiet)}>{option.note}</span>
          </span>
          <span {...stylex.props(s.num)}>{option.end}</span>
        </label>
      ))}
    </fieldset>
  );
}

// ============= STEP ONE, ITEMS =============

interface ItemRowProps {
  line: Line;
  pick: Pick | undefined;
  onToggle: () => void;
  onChange: (change: Partial<Pick>) => void;
}

function ItemRow({line, pick, onToggle, onChange}: ItemRowProps) {
  const isBlocked = line.blocked != null;
  return (
    <div {...stylex.props(s.panel, pick != null && s.panelOn)}>
      <div onClick={isBlocked ? undefined : onToggle} {...stylex.props(s.item, isBlocked ? s.itemOff : s.itemHit)}>
        <span onClick={event => event.stopPropagation()}>
          <CheckboxInput label={\`Return \${line.name}\`} isLabelHidden value={pick != null} isDisabled={isBlocked} onChange={onToggle} />
        </span>
        <GarmentArt garment={line.garment} color={colorOf(line, line.color)} xstyle={s.art} />
        <div>
          <div {...stylex.props(s.strong)}>{line.name}</div>
          <div {...stylex.props(s.quiet)}>
            {line.color}, {line.size}
            {line.qty > 1 ? \`, \${line.qty} of them\` : ''}
          </div>
          {isBlocked && <div {...stylex.props(s.small)}>{line.blocked}</div>}
        </div>
        <span {...stylex.props(s.price)}>
          {money(line.cents)}
          {line.qty > 1 ? ' each' : ''}
        </span>
      </div>
      {pick != null && (
        <div {...stylex.props(s.why, s.settle)}>
          {line.qty > 1 && (
            <div {...stylex.props(s.qty)}>
              <span {...stylex.props(s.strong)}>How many?</span>
              <IconButton size="sm" label="One less" isDisabled={pick.qty === 1} icon={<Icon icon={MinusIcon} size="sm" color="inherit" />} onClick={() => onChange({qty: pick.qty - 1})} />
              <span aria-live="polite" {...stylex.props(s.qtyValue)}>
                {pick.qty} of {line.qty}
              </span>
              <IconButton size="sm" label="One more" isDisabled={pick.qty === line.qty} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onChange({qty: pick.qty + 1})} />
            </div>
          )}
          <div role="group" aria-label={\`Why are you returning the \${line.name}?\`}>
            <div {...stylex.props(s.whyLabel)}>What went wrong?</div>
            <div {...stylex.props(s.chips)}>
              {REASONS.map(reason => {
                const isOn = pick.reason === reason.id;
                return (
                  <button key={reason.id} type="button" aria-pressed={isOn} onClick={() => onChange({reason: reason.id, size: suggestSize(line, reason.id) ?? line.size, color: line.color})} {...stylex.props(s.plain, s.chip, isOn && s.chipOn)}>
                    {reason.label}
                  </button>
                );
              })}
            </div>
          </div>
          {isFaulty(pick) && <TextArea label="Tell us what happened" isOptional rows={2} value={pick.note} onChange={note => onChange({note})} placeholder={pick.reason === 'damaged' ? 'A seam came apart at the left cuff' : 'I got a navy one'} />}
        </div>
      )}
    </div>
  );
}

// ============= STEP TWO, EXCHANGE OR REFUND =============

function SwapCard({line, pick, onChange}: {line: Line; pick: Pick; onChange: (change: Partial<Pick>) => void}) {
  const isSwap = pick.want === 'exchange';
  const hint = suggestSize(line, pick.reason);
  const color = colorOf(line, isSwap ? pick.color : line.color);
  const isMissing = isGone(line, pick.color, pick.size);
  const isUnchanged = isSame(line, pick) && !isFaulty(pick);
  return (
    <div {...stylex.props(s.panel, s.swap)}>
      <div {...stylex.props(s.stage)}>
        <GarmentArt garment={line.garment} color={color} xstyle={s.stageArt} />
      </div>
      <div {...stylex.props(s.swapBody)}>
        <div>
          <div {...stylex.props(s.strong)}>{line.name}</div>
          <div {...stylex.props(s.quiet)}>
            You have {line.color}, {line.size}
            {pick.qty > 1 ? \`, sending \${pick.qty}\` : ''}
          </div>
        </div>
        <SegmentedControl label={\`What to do with the \${line.name}\`} layout="fill" value={pick.want} onChange={value => onChange({want: value as Pick['want']})}>
          <SegmentedControlItem value="exchange" label="Exchange" />
          <SegmentedControlItem value="refund" label={\`Refund \${money(line.cents * pick.qty)}\`} />
        </SegmentedControl>
        {isSwap ? (
          <>
            <div role="group" aria-label="Color">
              <div {...stylex.props(s.fieldName)}>
                <span {...stylex.props(s.quiet)}>Color</span> {pick.color}
              </div>
              <div {...stylex.props(s.swatches)}>
                {line.colors.map(item => (
                  <button key={item.name} type="button" aria-label={item.name} aria-pressed={item.name === pick.color} onClick={() => onChange({color: item.name})} {...stylex.props(s.plain, s.swatch, item.name === pick.color && s.swatchOn)}>
                    <span {...stylex.props(s.swatchFill)} style={{backgroundColor: item.main}} />
                  </button>
                ))}
              </div>
            </div>
            <div role="group" aria-label="Size">
              <div {...stylex.props(s.fieldName)}>
                <span {...stylex.props(s.quiet)}>Size</span> {pick.size}
              </div>
              <div {...stylex.props(s.chips)}>
                {line.sizes.map(size => {
                  const isOut = isGone(line, pick.color, size);
                  const isOn = size === pick.size && !isOut;
                  return (
                    <button key={size} type="button" aria-pressed={isOn} aria-disabled={isOut} aria-label={isOut ? \`\${size}, sold out in \${pick.color}\` : size} onClick={() => { if (!isOut) onChange({size}); }} {...stylex.props(s.plain, s.chip, s.size, isOn && s.chipOn, isOut && s.sizeGone)}>
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
            <div aria-live="polite" {...stylex.props(s.small, s.quiet)}>
              {isMissing ? \`\${pick.size} is sold out in \${pick.color}. Pick another size or color.\` : isUnchanged ? 'Pick a different size or color.' : hint != null && pick.size === hint ? \`Most people who found \${line.size} \${pick.reason === 'small' ? 'too small' : 'too big'} kept the \${hint}.\` : 'In stock and ready to ship.'}
            </div>
          </>
        ) : (
          <div {...stylex.props(s.quiet)}>We send the money when the item reaches us, usually three days after you drop it off.</div>
        )}
      </div>
    </div>
  );
}

// ============= SUMMARY =============

interface SummaryProps {
  picks: Picks;
  totals: Totals;
  payTo: 'card' | 'credit';
  method: MethodId;
  step: number;
  isInDrawer?: boolean;
}

function Summary({picks, totals, payTo, method, step, isInDrawer = false}: SummaryProps) {
  const entries = Object.entries(picks);
  const isMethodSet = step >= 2;
  const owed = isMethodSet ? totals.back : totals.back + totals.fee;
  return (
    <div {...stylex.props(s.summary, isInDrawer && s.summaryFlush)}>
      {!isInDrawer && <h2 {...stylex.props(s.summaryTitle)}>Your return</h2>}
      {entries.length === 0 ? (
        <div {...stylex.props(s.quiet)}>Pick what you want to send back and it will show up here.</div>
      ) : (
        <>
          {entries.map(([id, pick]) => {
            const line = lineOf(id);
            const isSwap = pick.want === 'exchange' && step >= 1;
            return (
              <div key={id} {...stylex.props(s.going)}>
                <GarmentArt garment={line.garment} color={colorOf(line, isSwap ? pick.color : line.color)} xstyle={s.art} />
                <div>
                  <div {...stylex.props(s.strong)}>
                    {line.name}
                    {pick.qty > 1 ? \`, \${pick.qty}\` : ''}
                  </div>
                  <div {...stylex.props(s.change, s.quiet)}>
                    {line.color}, {line.size}
                    {isSwap && !isSame(line, pick) && (
                      <>
                        <span {...stylex.props(s.arrow)}>
                          <Icon icon={ArrowRightIcon} size="xsm" color="inherit" />
                        </span>
                        <span>
                          {pick.color}, {pick.size}
                        </span>
                      </>
                    )}
                    {isSwap && isSame(line, pick) && isFaulty(pick) && 'New one'}
                  </div>
                </div>
              </div>
            );
          })}
          {step >= 1 && (
            <dl {...stylex.props(s.totals)}>
              {entries.some(([, pick]) => pick.want === 'exchange') && (
                <>
                  <dt {...stylex.props(s.quiet)}>Exchanges</dt>
                  <dd {...stylex.props(s.dd)}>No charge</dd>
                </>
              )}
              {totals.refund > 0 && (
                <>
                  <dt {...stylex.props(s.quiet)}>Refund</dt>
                  <dd {...stylex.props(s.dd)}>{money(totals.refund)}</dd>
                </>
              )}
              {totals.bonus > 0 && (
                <>
                  <dt {...stylex.props(s.quiet)}>Store credit bonus, 10%</dt>
                  <dd {...stylex.props(s.dd, s.good)}>+{money(totals.bonus)}</dd>
                </>
              )}
              {isMethodSet && (
                <>
                  <dt {...stylex.props(s.quiet)}>{METHODS.find(item => item.id === method)?.name}</dt>
                  <dd {...stylex.props(s.dd)}>{totals.isWaived ? 'Free, our mistake' : totals.fee === 0 ? 'Free' : \`−\${money(totals.fee)}\`}</dd>
                </>
              )}
              <dt {...stylex.props(s.big)}>{owed < 0 ? 'You pay' : 'You get back'}</dt>
              <dd {...stylex.props(s.dd, s.big)}>{money(Math.abs(owed))}</dd>
              {owed !== 0 && (
                <>
                  <dt {...stylex.props(s.quiet, s.small)}>{owed > 0 && payTo === 'credit' ? 'As Marlow credit' : 'Visa ending 4417'}</dt>
                  <dd {...stylex.props(s.dd)} />
                </>
              )}
            </dl>
          )}
        </>
      )}
    </div>
  );
}

// ============= PAGE =============

const freshPick = (line: Line, reason: ReasonId | null = null): Pick => ({qty: 1, reason, note: '', want: 'exchange', color: line.color, size: suggestSize(line, reason) ?? line.size});

export default function ReturnsExchangeFlow() {
  const showToast = useToast();
  const isDocked = useMediaQuery('(min-width: 1040px)');
  const topRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<Picks>({sweater: freshPick(LINES[0], 'small')});
  const [payTo, setPayTo] = useState<'card' | 'credit'>('card');
  const [method, setMethod] = useState<MethodId>('drop');
  const [day, setDay] = useState(DAYS[0]);
  const [isEarly, setIsEarly] = useState(true);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);

  const entries = Object.entries(picks);
  const totals = totalsOf(picks, payTo, method);
  const hasSwap = entries.some(([, pick]) => pick.want === 'exchange');
  const hasRefund = entries.some(([, pick]) => pick.want === 'refund');
  const count = entries.reduce((sum, [, pick]) => sum + pick.qty, 0);

  const blocker =
    step === 0
      ? entries.length === 0
        ? 'Pick at least one item'
        : entries.some(([, pick]) => pick.reason == null)
          ? 'Tell us what went wrong with each item'
          : null
      : step === 1 && entries.some(([id, pick]) => !isSettled(lineOf(id), pick))
        ? 'Pick a size and color that is in stock'
        : null;

  const go = (next: number) => {
    setStep(next);
    setIsSummaryOpen(false);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({block: 'start'}));
  };
  const toggle = (line: Line) =>
    setPicks(current => {
      const next = {...current};
      if (next[line.id] == null) next[line.id] = freshPick(line);
      else delete next[line.id];
      return next;
    });
  const change = (id: string, patch: Partial<Pick>) => setPicks(current => ({...current, [id]: {...current[id], ...patch}}));

  const nextLabel = ['Continue', 'Continue', 'Get my label'][step];
  const continueButton = (
    <Button variant="primary" size="lg" label={nextLabel ?? 'Continue'} isDisabled={blocker != null} tooltip={blocker ?? undefined} onClick={() => go(step + 1)} />
  );

  const after: {text: string; note: string}[] = [
    {text: method === 'pickup' ? \`The driver comes \${day}\` : \`\${method === 'drop' ? 'Drop it off' : 'Mail it'} by \${DEADLINE}\`, note: method === 'drop' ? 'They scan the code and pack it for you.' : method === 'mail' ? 'Tape the label flat so the code can be scanned.' : 'Between 9 AM and 1 PM. You do not have to be home.'},
    ...(hasSwap ? [{text: isEarly ? 'Your exchange ships today' : 'Your exchange ships when yours is scanned', note: isEarly ? 'It should arrive on Friday, September 25.' : 'It should arrive three days after that.'}] : []),
    ...(totals.refund > 0 ? [{text: \`\${money(Math.max(0, totals.back))} goes \${payTo === 'credit' ? 'to your Marlow credit' : 'to your Visa'}\`, note: 'We send it the day the box reaches us.'}] : []),
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider xstyle={s.noPrint}>
            <div {...stylex.props(s.header)}>
              <span {...stylex.props(s.brand)}>
                <MarlowMark />
                Marlow
              </span>
              <span {...stylex.props(s.quiet, s.num)}>Order MW-20418</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div ref={topRef} {...stylex.props(s.column)}>
              <div {...stylex.props(s.noPrint)}>
                <Stepper activeStep={step} label="Return steps" density="compact" onStepClick={index => { if (index < step) go(index); }} horizontalOptions={{minimumStepWidth: 128, collapsedVariant: 'withLabel'}}>
                  {STEP_NAMES.map((name, index) => (
                    <Step key={name} step={index} label={name} isDisabled={index > step} />
                  ))}
                </Stepper>
              </div>

              {step === 0 && (
                <section aria-labelledby="step-title" {...stylex.props(s.settle)}>
                  <h1 id="step-title" {...stylex.props(s.title)}>
                    What are you sending back?
                  </h1>
                  <p {...stylex.props(s.lead)}>Your order arrived September 14. You have until {DEADLINE}.</p>
                  <div {...stylex.props(s.stack)}>
                    {LINES.map(line => (
                      <ItemRow key={line.id} line={line} pick={picks[line.id]} onToggle={() => toggle(line)} onChange={patch => change(line.id, patch)} />
                    ))}
                  </div>
                </section>
              )}

              {step === 1 && (
                <section aria-labelledby="step-title" {...stylex.props(s.settle)}>
                  <h1 id="step-title" {...stylex.props(s.title)}>
                    {count === 1 ? 'Swap it or get your money back?' : 'Swap them or get your money back?'}
                  </h1>
                  <div {...stylex.props(s.stack)}>
                    {entries.map(([id, pick]) => (
                      <SwapCard key={id} line={lineOf(id)} pick={pick} onChange={patch => change(id, patch)} />
                    ))}
                  </div>
                  {hasSwap && (
                    <div {...stylex.props(s.panel, s.section, s.early)}>
                      <Switch label="Send the new one now" description={\`We ship today. Your Visa is only charged if the old one is not back by \${DEADLINE}.\`} labelPosition="start" labelSpacing="spread" value={isEarly} onChange={setIsEarly} />
                    </div>
                  )}
                  {hasRefund && (
                    <Choices
                      name="pay-to"
                      legend="Where should the money go?"
                      value={payTo}
                      onChange={value => setPayTo(value === 'credit' ? 'credit' : 'card')}
                      options={[
                        {id: 'card', name: 'Visa ending 4417', note: 'Three to five days after we get the item', end: money(totals.refund)},
                        {id: 'credit', name: 'Marlow credit', note: '10% extra, ready the day we get the item', end: money(Math.round(totals.refund * 1.1))},
                      ]}
                    />
                  )}
                </section>
              )}

              {step === 2 && (
                <section aria-labelledby="step-title" {...stylex.props(s.settle)}>
                  <h1 id="step-title" {...stylex.props(s.title)}>
                    How do you want to send it?
                  </h1>
                  <p {...stylex.props(s.lead)}>{totals.isWaived || entries.some(([, pick]) => isFaulty(pick)) ? 'This one is on us, so every option is free.' : 'Any fee comes out of your refund.'}</p>
                  <Choices
                    name="How to send it"
                    value={method}
                    onChange={value => setMethod(value as MethodId)}
                    options={METHODS.map(({id, name, note, cents}) => ({id, name, note, end: cents === 0 || entries.some(([, pick]) => isFaulty(pick)) ? 'Free' : money(cents)}))}
                  />
                  {method === 'pickup' && (
                    <div role="group" aria-label="Pickup day" {...stylex.props(s.days, s.settle)}>
                      {DAYS.map(item => (
                        <button key={item} type="button" aria-pressed={item === day} onClick={() => setDay(item)} {...stylex.props(s.plain, s.chip, item === day && s.chipOn)}>
                          {item}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {step === 3 && (
                <section aria-labelledby="step-title" {...stylex.props(s.settle)}>
                  <h1 id="step-title" {...stylex.props(s.title, s.noPrint)}>
                    {method === 'drop' ? 'Show this code when you drop it off' : 'Your label is ready'}
                  </h1>
                  <p {...stylex.props(s.lead, s.noPrint)}>We also sent it to nora@fairmount.example.</p>
                  <div {...stylex.props(s.paper)}>
                    <div {...stylex.props(s.paperText)}>
                      <div>
                        <div {...stylex.props(s.paperMeta)}>{method === 'drop' ? 'Drop off at' : 'Ship to'}</div>
                        <div {...stylex.props(s.paperTo)}>{method === 'drop' ? 'Bennett Pharmacy' : 'Marlow Returns'}</div>
                        <div>{method === 'drop' ? '1180 Alder Street' : '4400 Commerce Way, Dock 6'}</div>
                        <div>{method === 'drop' ? 'Portland, OR 97205' : 'Reno, NV 89502'}</div>
                      </div>
                      <div>
                        <div {...stylex.props(s.paperMeta)}>From</div>
                        <div>Nora Fairmount, 212 Birch Lane, Portland, OR 97214</div>
                      </div>
                      <div {...stylex.props(s.paperRow)}>
                        <div>
                          <div {...stylex.props(s.paperMeta)}>Items</div>
                          <div {...stylex.props(s.num)}>{count}</div>
                        </div>
                        <div>
                          <div {...stylex.props(s.paperMeta)}>{method === 'pickup' ? 'Pickup' : 'Send by'}</div>
                          <div {...stylex.props(s.num)}>{method === 'pickup' ? day : DEADLINE}</div>
                        </div>
                      </div>
                    </div>
                    <div {...stylex.props(s.paperCode)}>
                      <QrCode text={RETURN_CODE} />
                      {RETURN_CODE}
                    </div>
                  </div>
                  <div {...stylex.props(s.buttons, s.noPrint)}>
                    <Button variant="primary" label="Print" icon={<Icon icon={PrinterIcon} size="sm" color="inherit" />} onClick={() => window.print()} />
                    <Button label="Email it again" icon={<Icon icon={MailIcon} size="sm" color="inherit" />} onClick={() => showToast({body: 'Sent to nora@fairmount.example', uniqueID: 'mail'})} />
                    <Button variant="ghost" label="Change something" onClick={() => go(1)} />
                  </div>
                  <ol aria-label="What happens next" {...stylex.props(s.next, s.noPrint)}>
                    {after.map((item, index) => (
                      <li key={item.text} {...stylex.props(s.nextRow)}>
                        {index < after.length - 1 && <span aria-hidden="true" {...stylex.props(s.nextLine)} />}
                        <span aria-hidden="true" {...stylex.props(s.nextDot, index > 0 && s.nextDotLater)} />
                        <div>
                          <div {...stylex.props(s.strong)}>{item.text}</div>
                          <div {...stylex.props(s.quiet)}>{item.note}</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {isDocked && step < 3 && (
                <div {...stylex.props(s.actions)}>
                  {step > 0 ? <Button size="lg" variant="ghost" label="Back" onClick={() => go(step - 1)} /> : <span />}
                  {continueButton}
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={360} padding={0} hasDivider label="Return summary" xstyle={s.noPrint}>
              <Summary picks={picks} totals={totals} payTo={payTo} method={method} step={step} />
            </LayoutPanel>
          ) : undefined
        }
        footer={
          !isDocked && step < 3 ? (
            <LayoutFooter hasDivider>
              <div {...stylex.props(s.bottom)}>
                {step > 0 && <Button size="lg" variant="ghost" label="Back" onClick={() => go(step - 1)} />}
                <button type="button" onClick={() => setIsSummaryOpen(true)} {...stylex.props(s.plain, s.bottomLink, s.num)}>
                  {step === 0 ? (count === 0 ? 'Nothing picked' : count === 1 ? '1 item' : \`\${count} items\`) : totals.refund > 0 ? \`\${money(Math.max(0, totals.back))} back\` : 'Even swap'}
                </button>
                {continueButton}
              </div>
            </LayoutFooter>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isSummaryOpen} onOpenChange={setIsSummaryOpen} width={380} experimental={{isFullWidthOnMobile: true}} padding={5} label="Your return">
          <DrawerHeader title="Your return" onOpenChange={setIsSummaryOpen} style={{margin: '-20px -20px 0'}} />
          <Summary picks={picks} totals={totals} payTo={payTo} method={method} step={step} isInDrawer />
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};