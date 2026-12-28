var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Warehouse Slotting Optimizer: put what sells near the packing table.
 *
 * Frame: LayoutHeader (mark, building, undo, send) | LayoutContent: a plan of six
 * aisles and 120 slots, shaded by how often each is picked, with the walk to the
 * chosen slot drawn on it | LayoutPanel end 364: miles walked a day, the chosen
 * slot, and the swaps that save the most.
 *
 * Swaps change one map of slot to product. Shading, miles per aisle, the total
 * and the list of best swaps are all worked out from that map after every swap.
 *
 * Responsive contract:
 * - >=1100px: plan and swaps side by side.
 * - <1100px: swaps move under the plan.
 * - <640px: slots drop their pick counts and keep the shading; no sideways scroll.
 *
 * Container policy: one full-bleed plan; only slots are boxes.
 *
 * Color policy: one ember ramp for heat, indigo for the walk and for actions.
 * Slot labels and counts carry the same facts as the shading.
 *
 * Fixture policy: products and pick counts come from fixed lists, no randomness.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftRightIcon, SearchIcon, Undo2Icon} from 'lucide-react';

// ============= BUILDING =============

const AISLES = ['A', 'B', 'C', 'D', 'E', 'F'];
const BAYS = 10;
/** The packing table sits at the front of this aisle. */
const TABLE_AISLE = 1;
const AISLE_FEET = 16;
const BAY_FEET = 9;
const FRONT_FEET = 14;

interface Slot {
  id: string;
  aisle: number;
  /** 0 is the bay nearest the front. */
  bay: number;
  side: 0 | 1;
  /** Aisles E and F have racking that holds heavy goods. */
  isStrong: boolean;
  /** Feet there and back from the packing table. */
  walk: number;
}

const SLOTS: Slot[] = AISLES.flatMap((name, aisle) =>
  Array.from({length: BAYS * 2}, (_, i) => {
    const bay = Math.floor(i / 2);
    return {
      id: \`\${name}\${String(i + 1).padStart(2, '0')}\`,
      aisle,
      bay,
      side: (i % 2) as 0 | 1,
      isStrong: aisle >= 4,
      walk: 2 * (FRONT_FEET + Math.abs(aisle - TABLE_AISLE) * AISLE_FEET + bay * BAY_FEET),
    };
  }),
);

const SLOT_BY_ID = new Map(SLOTS.map(slot => [slot.id, slot]));

// ============= PRODUCTS =============

interface Product {
  id: number;
  name: string;
  picks: number;
  isHeavy: boolean;
}

const LINES: [string, string[], boolean?][] = [
  ['Cotton socks', ['black', 'gray', 'white', 'navy']],
  ['Phone case', ['clear', 'black', 'sage', 'rose']],
  ['USB-C cable', ['3 ft', '6 ft', '10 ft']],
  ['Dish soap', ['lemon', 'unscented', 'lavender'], true],
  ['Coffee beans', ['dark', 'medium', 'decaf']],
  ['Yoga mat', ['teal', 'black', 'sand']],
  ['Water bottle', ['20 oz', '32 oz', '40 oz']],
  ['Desk lamp', ['white', 'brass', 'black']],
  ['Dog treats', ['chicken', 'salmon', 'peanut']],
  ['AA batteries', ['8 pack', '24 pack', '48 pack']],
  ['Notebook', ['ruled', 'dotted', 'blank']],
  ['Hand cream', ['almond', 'rose', 'plain']],
  ['Kettlebell', ['15 lb', '25 lb', '35 lb', '50 lb'], true],
  ['Cat litter', ['20 lb', '40 lb'], true],
  ['Running belt', ['small', 'medium', 'large']],
  ['Travel mug', ['navy', 'white', 'steel']],
  ['Bath towel', ['white', 'gray', 'sage']],
  ['Cutting board', ['small', 'large']],
  ['Night light', ['moon', 'star', 'plain']],
  ['Laundry pods', ['30 pack', '80 pack'], true],
  ['Shower head', ['chrome', 'black']],
  ['Tea sampler', ['green', 'herbal', 'black']],
  ['Baby wipes', ['3 pack', '9 pack']],
  ['Beanie', ['black', 'rust', 'cream', 'olive']],
  ['Printer paper', ['1 ream', '5 reams'], true],
  ['Sunscreen', ['SPF 30', 'SPF 50']],
  ['Garden gloves', ['small', 'large']],
  ['Extension cord', ['6 ft', '15 ft', '25 ft']],
  ['Lunch box', ['blue', 'green', 'pink']],
  ['Picture frame', ['5 by 7', '8 by 10', '11 by 14']],
  ['Measuring cups', ['steel', 'plastic']],
  ['Bike light', ['front', 'rear', 'set']],
  ['Protein bars', ['cocoa', 'peanut', 'berry']],
  ['Face mask', ['clay', 'sheet']],
  ['Tool bag', ['small', 'large'], true],
  ['Tent pegs', ['8 pack', '16 pack']],
  ['Puzzle', ['500 pieces', '1,000 pieces']],
  ['Lint roller', ['1 pack', '4 pack']],
  ['Candle', ['cedar', 'fig', 'linen']],
];

/** Demand falls off quickly: a few products are most of the picking. */
const PRODUCTS: Product[] = LINES.flatMap(([line, kinds, isHeavy], i) => kinds.map((kind, j) => ({name: \`\${line}, \${kind}\`, isHeavy: Boolean(isHeavy), seed: (i * 47 + j * 29 + 11) % 113}))).map((one, id) => ({
  id,
  name: one.name,
  isHeavy: one.isHeavy,
  picks: Math.max(1, Math.round(168 / (1 + one.seed * 0.17) - 4 + ((id * 7) % 5))),
}));

/** Slot to product, as the building stands this morning. */
type Floor = Record<string, number | undefined>;

const TODAY: Floor = (() => {
  const floor: Floor = {};
  const strong = SLOTS.filter(slot => slot.isStrong);
  const light = SLOTS.filter(slot => !slot.isStrong);
  // Heavy goods first, then the rest wherever there was room when they arrived.
  const heavy = PRODUCTS.filter(product => product.isHeavy);
  heavy.forEach((product, i) => (floor[strong[(i * 11 + 5) % strong.length].id] = product.id));
  const open = [...light, ...strong].filter(slot => floor[slot.id] === undefined);
  const rest = PRODUCTS.filter(product => !product.isHeavy);
  rest.forEach((product, i) => (floor[open[(i * 37 + 9) % open.length].id] = product.id));
  return floor;
})();

function productAt(floor: Floor, id: string): Product | null {
  const found = floor[id];
  return found === undefined ? null : PRODUCTS[found];
}

function feetFor(floor: Floor, slot: Slot): number {
  return (productAt(floor, slot.id)?.picks ?? 0) * slot.walk;
}

function totalFeet(floor: Floor): number {
  return SLOTS.reduce((sum, slot) => sum + feetFor(floor, slot), 0);
}

interface Swap {
  a: string;
  b: string;
  /** Feet a day saved; negative when the swap adds walking. */
  saves: number;
}

function savings(floor: Floor, a: Slot, b: Slot): number {
  const [pa, pb] = [productAt(floor, a.id)?.picks ?? 0, productAt(floor, b.id)?.picks ?? 0];
  return (pa - pb) * (a.walk - b.walk);
}

function refusal(floor: Floor, a: Slot, b: Slot): string | null {
  const [pa, pb] = [productAt(floor, a.id), productAt(floor, b.id)];
  if (pa?.isHeavy && !b.isStrong) return \`\${pa.name} is too heavy for aisle \${AISLES[b.aisle]}.\`;
  if (pb?.isHeavy && !a.isStrong) return \`\${pb.name} is too heavy for aisle \${AISLES[a.aisle]}.\`;
  return null;
}

/** The swaps that save the most, with no slot used twice. */
function bestSwaps(floor: Floor, count: number): Swap[] {
  const all: Swap[] = [];
  for (let i = 0; i < SLOTS.length; i++) {
    for (let j = i + 1; j < SLOTS.length; j++) {
      const saves = savings(floor, SLOTS[i], SLOTS[j]);
      if (saves < 900 || refusal(floor, SLOTS[i], SLOTS[j])) continue;
      const isFirstFar = SLOTS[i].walk > SLOTS[j].walk;
      all.push(isFirstFar ? {a: SLOTS[i].id, b: SLOTS[j].id, saves} : {a: SLOTS[j].id, b: SLOTS[i].id, saves});
    }
  }
  all.sort((x, y) => y.saves - x.saves);
  const used = new Set<string>();
  const found: Swap[] = [];
  for (const swap of all) {
    if (used.has(swap.a) || used.has(swap.b)) continue;
    used.add(swap.a).add(swap.b);
    found.push(swap);
    if (found.length === count) break;
  }
  return found;
}

function bestFor(floor: Floor, slot: Slot): Swap | null {
  let best: Swap | null = null;
  for (const other of SLOTS) {
    if (other.id === slot.id || refusal(floor, slot, other)) continue;
    const saves = savings(floor, slot, other);
    if (saves > (best?.saves ?? 0)) best = {a: slot.id, b: other.id, saves};
  }
  return best;
}

function applySwap(floor: Floor, swap: Swap): Floor {
  return {...floor, [swap.a]: floor[swap.b], [swap.b]: floor[swap.a]};
}

// ============= WORDS =============

function miles(feet: number): string {
  return (feet / 5280).toFixed(1);
}

function distance(feet: number): string {
  const size = Math.abs(feet);
  return size >= 5280 ? \`\${miles(size)} mi\` : \`\${Math.round(size).toLocaleString('en-US')} ft\`;
}

/** Walking time at three miles an hour. */
function hours(feet: number): string {
  const total = Math.round((Math.abs(feet) / 5280 / 3) * 60);
  const [h, m] = [Math.floor(total / 60), total % 60];
  return h === 0 ? \`\${m} min\` : m === 0 ? \`\${h} h\` : \`\${h} h \${m} min\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#3C3AB0, #B4B3FF)',
  '--color-text-accent': 'light-dark(#3C3AB0, #B4B3FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16154F)',
  '--color-accent-muted': 'light-dark(#EDEDFB, #25244A)',
  '--color-background-body': 'light-dark(#FFFFFF, #131214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131214)',
  '--color-text-secondary': 'light-dark(#5E5A63, #ABA6B0)',
  '--ware-floor': 'light-dark(#F5F3F0, #0D0C0E)',
  '--ware-walk': 'light-dark(#FFFFFF, #1A181C)',
  '--ware-edge': 'light-dark(#D8D3CC, #38343C)',
  '--ware-0': 'light-dark(#ECE8E2, #221F24)',
  '--ware-1': 'light-dark(#FBE3BE, #3F2A1C)',
  '--ware-2': 'light-dark(#F8BF74, #6F3E1B)',
  '--ware-3': 'light-dark(#EE8B3E, #AF5A1D)',
  '--ware-4': 'light-dark(#C2461A, #EC7F33)',
  '--ware-5': 'light-dark(#8E2411, #FFC56B)',
  '--ware-ink-low': 'light-dark(#4A3B2A, #D9CFC4)',
  '--ware-ink-high': 'light-dark(#FFFFFF, #2A1200)',
  '--ware-good': 'light-dark(#1B7A4B, #6AD29B)',
  '--ware-bad': 'light-dark(#B42318, #FF9A8F)',
} as CSSProperties;

const NO_END = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 639px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  headerWords: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  fixed: {flexShrink: 0},

  // ---- plan ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 12},
  find: {width: {default: 240, [PHONE]: '100%'}},
  ramp: {display: 'flex', alignItems: 'center', gap: 6, marginInlineStart: 'auto', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  rampStep: (ink: string) => ({width: 18, height: 12, borderRadius: 2, backgroundColor: ink}),
  plan: {
    position: 'relative',
    flexGrow: 1,
    minHeight: {default: 600, [PHONE]: 520},
    backgroundColor: 'var(--ware-floor)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  svg: {position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit', userSelect: 'none', pointerEvents: 'none'},
  above: {zIndex: 2},
  slot: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 0,
    borderRadius: 3,
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1.5px var(--color-text-primary)'},
    transitionProperty: 'background-color, opacity',
    transitionDuration: '0.25s',
  },
  slotAt: (left: number, top: number, width: number, height: number) => ({left, top, width, height}),
  slotHeat: (fill: string, ink: string) => ({backgroundColor: fill, color: ink}),
  slotEmpty: {boxShadow: {default: 'inset 0 0 0 1px var(--ware-edge)', ':hover': 'inset 0 0 0 1.5px var(--color-text-primary)'}},
  slotFaint: {opacity: 0.25},
  slotOn: {zIndex: 1, boxShadow: {default: '0 0 0 2px var(--ware-floor), 0 0 0 4px var(--color-accent)', ':hover': '0 0 0 2px var(--ware-floor), 0 0 0 4px var(--color-accent)'}},
  slotId: {fontSize: 12, lineHeight: '14px'},
  slotPicks: {fontSize: 14, lineHeight: '17px', fontWeight: 700},

  // ---- panel ----
  side: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 18, borderTopWidth: {default: 0, [NO_END]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sideInner: {maxWidth: {default: 'none', [NO_END]: 560}},
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  big: {display: 'flex', alignItems: 'baseline', gap: 8, marginBlockStart: 6},
  bigNumber: {fontSize: 36, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.03em'},
  saved: {margin: 0, marginBlockStart: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  good: {color: 'var(--ware-good)', fontWeight: 600},
  bad: {color: 'var(--ware-bad)', fontWeight: 600},
  meter: {position: 'relative', height: 10, marginBlockStart: 12, borderRadius: 5, backgroundColor: 'var(--ware-0)', overflow: 'hidden'},
  meterFill: (width: string, ink: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, backgroundColor: ink}),
  chosen: {marginBlockStart: 20, paddingBlock: 18, borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: 'var(--color-border)'},
  chosenHead: {display: 'flex', alignItems: 'center', gap: 12},
  chosenSlot: {display: 'grid', placeItems: 'center', width: 48, height: 40, flexShrink: 0, borderRadius: 6, fontSize: 15, fontWeight: 700},
  name: {fontSize: 17, lineHeight: '23px', letterSpacing: '-0.01em'},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(3, auto)', justifyContent: 'space-between', gap: 12, margin: 0, marginBlockStart: 14},
  fact: {display: 'flex', flexDirection: 'column-reverse'},
  factValue: {margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 600, whiteSpace: 'nowrap'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 14},
  offer: {margin: 0, marginBlockStart: 14, fontSize: 14, lineHeight: '21px', textWrap: 'pretty'},
  listHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 18, minHeight: 32},
  list: {margin: 0, marginBlockStart: 4, padding: 0, listStyle: 'none'},
  swap: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', paddingBlock: 9, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  swapWords: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  swapName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  swapNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  quiet: {margin: 0, marginBlockStart: 8, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6.500 22V6.500M21.500 22V6.500M6.500 12.500h15M6.500 19.500h15" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" />
      <path d="M9 8.300h4v3H9zM15.500 15.300h4v3h-4zM9 14.500h5v3.800H9z" fill="var(--color-on-accent)" />
    </svg>
  );
}

function useSize(): [(element: HTMLElement | null) => void, number, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const box = entries[0].contentRect;
      setSize([Math.floor(box.width), Math.floor(box.height)]);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, size[0], size[1]];
}

type View = 'picks' | 'walking';

const PICK_STEPS = [1, 9, 20, 40, 75];
const WALK_STEPS = [1, 1000, 2500, 4500, 7500];

function heatOf(value: number, view: View): number {
  const steps = view === 'picks' ? PICK_STEPS : WALK_STEPS;
  return steps.filter(step => value >= step).length;
}

function heatInk(heat: number): string {
  return heat >= 4 ? 'var(--ware-ink-high)' : 'var(--ware-ink-low)';
}

interface PlanProps {
  floor: Floor;
  view: View;
  needle: string;
  chosen: Slot;
  target: Slot | null;
  isPicking: boolean;
  onPick: (id: string) => void;
}

function Plan({floor, view, needle, chosen, target, isPicking, onPick}: PlanProps) {
  const [attach, width, height] = useSize();
  const isTight = width < 620;
  const edge = isTight ? 12 : 28;
  const top = isTight ? 60 : 62;
  const front = isTight ? 74 : 92;
  const pitch = (width - edge * 2) / AISLES.length;
  const gap = isTight ? 5 : 14;
  const walkway = isTight ? 11 : Math.min(40, pitch * 0.24);
  const rack = (pitch - gap - walkway) / 2;
  const rowGap = isTight ? 2 : 3;
  const row = (height - top - front) / BAYS;
  const aisleX = (aisle: number) => edge + aisle * pitch + gap / 2 + rack + walkway / 2;
  const bayY = (bay: number) => top + (BAYS - 1 - bay) * row;
  const frontY = top + BAYS * row + (isTight ? 16 : 20);
  const tableX = aisleX(TABLE_AISLE);

  const route = (slot: Slot) => {
    const y = bayY(slot.bay) + row / 2;
    const x = aisleX(slot.aisle);
    const end = x + (slot.side === 0 ? -1 : 1) * (walkway / 2);
    return \`M\${tableX} \${frontY + 14}V\${frontY}H\${x}V\${y}H\${end}\`;
  };
  const perAisle = AISLES.map((_, aisle) => SLOTS.filter(slot => slot.aisle === aisle).reduce((sum, slot) => sum + feetFor(floor, slot), 0));
  const wasPerAisle = AISLES.map((_, aisle) => SLOTS.filter(slot => slot.aisle === aisle).reduce((sum, slot) => sum + feetFor(TODAY, slot), 0));
  const longest = Math.max(...wasPerAisle, ...perAisle);

  return (
    <div ref={attach} {...stylex.props(s.plan)} role="group" aria-label={isPicking ? 'Building plan. Choose the slot to swap with.' : 'Building plan'}>
      {width > 0 && (
        <>
          <svg width={width} height={height} {...stylex.props(s.svg)} aria-hidden="true">
            {AISLES.map((name, aisle) => {
              const x = aisleX(aisle);
              const full = pitch - gap;
              return (
                <g key={name}>
                  <rect x={x - walkway / 2} y={top - 4} width={walkway} height={frontY - top + 4} fill="var(--ware-walk)" />
                  <text x={x - full / 2} y={isTight ? 22 : 26} fontSize="15" fontWeight="700" fill="var(--color-text-primary)">
                    {name}
                  </text>
                  <text x={isTight ? x - full / 2 : x + full / 2} y={isTight ? 49 : 26} fontSize={isTight ? 12 : 13} textAnchor={isTight ? 'start' : 'end'} fill="var(--color-text-secondary)">
                    {miles(perAisle[aisle])} mi
                  </text>
                  <rect x={x - full / 2} y={isTight ? 28 : 36} width={full} height="6" rx="3" fill="var(--ware-0)" />
                  <rect x={x - full / 2} y={isTight ? 28 : 36} width={full * (wasPerAisle[aisle] / longest)} height="6" rx="3" fill="var(--ware-edge)" />
                  <rect x={x - full / 2} y={isTight ? 28 : 36} width={full * (perAisle[aisle] / longest)} height="6" rx="3" fill="var(--color-accent)" />
                </g>
              );
            })}
            <rect x={edge} y={frontY - 14} width={width - edge * 2} height="28" fill="var(--ware-walk)" />
            <rect x={tableX - (isTight ? 44 : 64)} y={frontY + 14} width={isTight ? 88 : 128} height="32" rx="6" fill="var(--color-accent)" />
            <text x={tableX} y={frontY + 34.500} fontSize={isTight ? 12 : 13} fontWeight="600" textAnchor="middle" fill="var(--color-on-accent)">
              Packing table
            </text>
            {!isTight && (
              <text x={aisleX(4) - (pitch - gap) / 2} y={frontY + 34} fontSize="13" fill="var(--color-text-secondary)">
                E and F hold heavy goods
              </text>
            )}
          </svg>

          {SLOTS.map(slot => {
            const product = productAt(floor, slot.id);
            const value = view === 'picks' ? (product?.picks ?? 0) : feetFor(floor, slot);
            const heat = heatOf(value, view);
            const isOn = slot.id === chosen.id || slot.id === target?.id;
            const isMiss = needle !== '' && !\`\${product?.name ?? ''} \${slot.id}\`.toLowerCase().includes(needle);
            const isShut = isPicking && slot.id !== chosen.id && refusal(floor, chosen, slot) !== null;
            const left = aisleX(slot.aisle) + (slot.side === 0 ? -walkway / 2 - rack : walkway / 2);
            return (
              <button
                key={slot.id}
                type="button"
                aria-pressed={isOn}
                aria-label={\`\${slot.id}, \${product ? \`\${product.name}, \${product.picks} picks a day\` : 'empty'}\`}
                title={product ? \`\${product.name}, \${product.picks} picks a day\` : 'Empty'}
                onClick={() => onPick(slot.id)}
                {...stylex.props(
                  s.slot,
                  s.slotAt(left, bayY(slot.bay) + rowGap / 2, rack, row - rowGap),
                  s.slotHeat(product ? \`var(--ware-\${heat})\` : 'transparent', heatInk(heat)),
                  !product && s.slotEmpty,
                  (isMiss || isShut) && s.slotFaint,
                  isOn && s.slotOn,
                )}
              >
                {!isTight && row > 34 && (
                  <>
                    <span {...stylex.props(s.slotPicks)}>{product ? (view === 'picks' ? product.picks : \`\${(value / 1000).toFixed(1)}k\`) : ''}</span>
                    <span {...stylex.props(s.slotId)}>{slot.id}</span>
                  </>
                )}
              </button>
            );
          })}

          <svg width={width} height={height} {...stylex.props(s.svg, s.above)} aria-hidden="true">
            {target && <path d={route(target)} fill="none" stroke="var(--color-accent)" strokeWidth="2.500" strokeDasharray="2 6" strokeLinecap="round" strokeLinejoin="round" />}
            <path d={route(chosen)} fill="none" stroke="var(--ware-walk)" strokeWidth="6" strokeLinejoin="round" />
            <path d={route(chosen)} fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function WarehouseSlottingOptimizer() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const [done, setDone] = useState<Swap[]>([]);
  const [sentCount, setSentCount] = useState(0);
  const [view, setView] = useState<View>('picks');
  const [query, setQuery] = useState('');
  const [isPicking, setIsPicking] = useState(false);

  const floor = useMemo(() => done.reduce(applySwap, TODAY), [done]);
  const swaps = useMemo(() => bestSwaps(floor, 5), [floor]);
  const [chosenId, setChosenId] = useState(() => bestSwaps(TODAY, 1)[0].a);
  const [targetId, setTargetId] = useState<string | null>(() => bestSwaps(TODAY, 1)[0].b);

  const before = totalFeet(TODAY);
  const now = totalFeet(floor);
  const saved = before - now;
  const chosen = SLOT_BY_ID.get(chosenId)!;
  const product = productAt(floor, chosenId);
  const target = targetId ? SLOT_BY_ID.get(targetId)! : null;
  const targetProduct = target ? productAt(floor, target.id) : null;
  const problem = target ? refusal(floor, chosen, target) : null;
  const gain = target ? savings(floor, chosen, target) : 0;
  const needle = query.trim().toLowerCase();
  const matches = needle ? SLOTS.filter(slot => \`\${productAt(floor, slot.id)?.name ?? ''} \${slot.id}\`.toLowerCase().includes(needle)).length : 0;
  const waiting = done.length - sentCount;
  const heat = heatOf(product?.picks ?? 0, 'picks');

  const pick = (id: string) => {
    if (isPicking && id !== chosenId) {
      setTargetId(id);
      setIsPicking(false);
      return;
    }
    setChosenId(id);
    setTargetId(bestFor(floor, SLOT_BY_ID.get(id)!)?.b ?? null);
    setIsPicking(false);
  };
  const apply = (list: Swap[]) => {
    const next = list.reduce(applySwap, floor);
    setDone([...done, ...list]);
    const [following] = bestSwaps(next, 1);
    if (following) {
      setChosenId(following.a);
      setTargetId(following.b);
    } else setTargetId(null);
  };
  const undo = () => {
    const last = done[done.length - 1];
    setDone(done.slice(0, -1));
    setChosenId(last.a);
    setTargetId(last.b);
  };

  const panel = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideInner)}>
        <section aria-label="Walking" aria-live="polite">
          <Heading level={2} xstyle={s.sideTitle}>
            Walked every day
          </Heading>
          <div {...stylex.props(s.big)}>
            <span {...stylex.props(s.bigNumber)}>{miles(now)}</span>
            <span {...stylex.props(s.note)}>miles</span>
          </div>
          <p {...stylex.props(s.saved)}>
            {saved > 0 ? (
              <>
                <span {...stylex.props(s.good)}>{miles(saved)} miles less</span>, about {hours(saved)} of walking
              </>
            ) : (
              \`Across \${PRODUCTS.reduce((sum, one) => sum + one.picks, 0).toLocaleString('en-US')} picks\`
            )}
          </p>
          <div {...stylex.props(s.meter)}>
            <span {...stylex.props(s.meterFill('100%', 'var(--ware-edge)'))} />
            <span {...stylex.props(s.meterFill(\`\${(now / before) * 100}%\`, 'var(--color-accent)'))} />
          </div>
        </section>

        <section {...stylex.props(s.chosen)} aria-label="Chosen slot">
          <div {...stylex.props(s.chosenHead)}>
            <span {...stylex.props(s.chosenSlot, s.slotHeat(\`var(--ware-\${heat})\`, heatInk(heat)))}>{chosen.id}</span>
            <div>
              <Heading level={2} xstyle={s.name}>
                {product?.name ?? 'Empty slot'}
              </Heading>
              {product?.isHeavy && <span {...stylex.props(s.small)}>Heavy, stays in E or F</span>}
            </div>
          </div>
          {product && (
            <dl {...stylex.props(s.facts)}>
              {[
                ['Picks a day', String(product.picks)],
                ['There and back', \`\${chosen.walk} ft\`],
                ['Walked a day', distance(product.picks * chosen.walk)],
              ].map(([name, value]) => (
                <div key={name} {...stylex.props(s.fact)}>
                  <dt {...stylex.props(s.small)}>{name}</dt>
                  <dd {...stylex.props(s.factValue)}>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p {...stylex.props(s.offer)}>
            {isPicking ? (
              'Now choose the other slot on the plan.'
            ) : problem ? (
              <span {...stylex.props(s.bad)}>{problem}</span>
            ) : target ? (
              <>
                {targetProduct ? 'Swap with ' : 'Move to '}
                <strong>{target.id}</strong>
                {targetProduct ? \`, \${targetProduct.name.toLowerCase()} (\${targetProduct.picks} a day). \` : ', which is empty. '}
                <span {...stylex.props(gain >= 0 ? s.good : s.bad)}>{gain >= 0 ? \`Saves \${distance(gain)} a day.\` : \`Adds \${distance(gain)} a day.\`}</span>
              </>
            ) : (
              'This is already the best place for it.'
            )}
          </p>
          <div {...stylex.props(s.actions)}>
            <Button label={targetProduct || !target ? 'Swap them' : 'Move it'} variant="primary" icon={<Icon icon={ArrowLeftRightIcon} size="sm" />} isDisabled={!target || problem !== null || isPicking} onClick={() => target && apply([{a: chosen.id, b: target.id, saves: gain}])} />
            <Button label={isPicking ? 'Cancel' : 'Pick another slot'} variant="secondary" onClick={() => setIsPicking(!isPicking)} />
          </div>
        </section>

        <section aria-label="Best swaps">
          <div {...stylex.props(s.listHead)}>
            <Heading level={2} xstyle={s.sideTitle}>
              Biggest savings left
            </Heading>
            {swaps.length > 1 && <Button label={\`Do all \${swaps.length}\`} variant="ghost" size="sm" onClick={() => apply(swaps)} />}
          </div>
          {swaps.length === 0 ? (
            <p {...stylex.props(s.quiet)}>No swap left would save more than 900 feet a day. The building is in good shape.</p>
          ) : (
            <ul {...stylex.props(s.list)}>
              {swaps.map(swap => (
                <li key={\`\${swap.a}-\${swap.b}\`} {...stylex.props(s.swap)}>
                  <button
                    type="button"
                    onClick={() => {
                      setChosenId(swap.a);
                      setTargetId(swap.b);
                      setIsPicking(false);
                    }}
                    {...stylex.props(s.swapWords)}
                  >
                    <span {...stylex.props(s.swapName)}>{productAt(floor, swap.a)?.name}</span>
                    <span {...stylex.props(s.swapNote)}>
                      {swap.a} to {swap.b}, saves {distance(swap.saves)}
                    </span>
                  </button>
                  <Button label={\`Swap \${swap.a} and \${swap.b}\`} variant="secondary" size="sm" onClick={() => apply([swap])}>
                    Swap
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  Reno warehouse
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {waiting > 0 ? \`\${waiting} \${waiting === 1 ? 'swap' : 'swaps'} planned\` : done.length > 0 ? 'Swaps sent to the night crew' : 'Nothing planned yet'}
                </span>
              </div>
              <span {...stylex.props(s.fixed)}>
                <IconButton label="Undo last swap" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={waiting === 0} onClick={undo} />
              </span>
              <span {...stylex.props(s.fixed)}>
                <Button label="Send to crew" variant="primary" isDisabled={waiting === 0} onClick={() => setSentCount(done.length)} />
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Building plan">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.tools)}>
                <SegmentedControl label="Shade by" value={view} onChange={value => setView(value as View)}>
                  <SegmentedControlItem value="picks" label="Picks" />
                  <SegmentedControlItem value="walking" label="Walking" />
                </SegmentedControl>
                <div {...stylex.props(s.find)}>
                  <TextInput label="Find a product" isLabelHidden placeholder="Find a product" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear width="100%" />
                </div>
                {needle && <span {...stylex.props(s.small)}>{matches === 0 ? 'No match' : \`\${matches} \${matches === 1 ? 'slot' : 'slots'}\`}</span>}
                <span {...stylex.props(s.ramp)}>
                  {view === 'picks' ? 'Few picks' : 'Little'}
                  {[1, 2, 3, 4, 5].map(step => (
                    <span key={step} {...stylex.props(s.rampStep(\`var(--ware-\${step})\`))} />
                  ))}
                  {view === 'picks' ? 'Many' : 'A lot'}
                </span>
              </div>
              <Plan floor={floor} view={view} needle={needle} chosen={chosen} target={isPicking ? null : target} isPicking={isPicking} onPick={pick} />
              {!hasEnd && panel}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={364} padding={0} label="Swaps">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};