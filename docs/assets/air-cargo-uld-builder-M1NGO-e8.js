var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Air Cargo ULD Builder: load planners build pallets for one freighter flight.
 *
 * Frame: LayoutHeader (mark, flight, close out) | LayoutPanel start 316:
 * shipments still on the floor | LayoutContent: a cross-section of the aircraft
 * at the chosen row, over a deck plan of all 24 positions | LayoutPanel end
 * 332: center of gravity, side balance, and what is on the chosen pallet.
 *
 * Every region reads one map of position to shipments. Pieces are packed under
 * the real cabin curve, so a shipment is refused when it doesn't physically fit,
 * is too heavy for the row, or can't travel beside what is already there.
 *
 * Responsive contract:
 * - >=1200px: floor, stage and balance side by side.
 * - <1200px: balance moves under the deck plan.
 * - <860px: the floor list also moves under the stage; one page scroll.
 * - Stage and deck plan measure their own width, so all 24 positions fit a phone.
 *
 * Container policy: hairlines between regions; only pallets and pieces are boxes.
 *
 * Color policy: ink for actions, cargo-tag yellow for the chosen position, and
 * one muted tint per kind of freight. Warnings always carry words.
 *
 * Fixture policy: fixed weights and sizes; arms and limits are illustrative.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {LockIcon, SearchIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= FREIGHT =============

type Kind = 'carton' | 'crate' | 'drum' | 'cool' | 'machine';
type Hazard = 'Flammable' | 'Oxidizer' | 'Lithium';

interface Shipment {
  id: string;
  what: string;
  from: string;
  kg: number;
  kind: Kind;
  /** Pieces seen from behind, in centimeters: count, width, height. */
  pieces: [number, number, number];
  hazard?: Hazard;
}

const SHIPMENTS: Shipment[] = [
  {id: '4471', what: 'Snowmobile engines', from: 'Tundra Motorsport', kg: 2640, kind: 'crate', pieces: [2, 112, 92]},
  {id: '4478', what: 'Fresh vegetables', from: 'Lakeshore Produce', kg: 1980, kind: 'cool', pieces: [5, 72, 64]},
  {id: '4482', what: 'Power tool batteries', from: 'Norrland Tools', kg: 1420, kind: 'carton', pieces: [4, 72, 48], hazard: 'Lithium'},
  {id: '4490', what: 'Drill rig gearbox', from: 'Boreal Mining', kg: 5850, kind: 'machine', pieces: [1, 208, 124]},
  {id: '4493', what: 'Marine paint', from: 'Harborline Coatings', kg: 1180, kind: 'drum', pieces: [4, 56, 84], hazard: 'Flammable'},
  {id: '4501', what: 'Pool chlorine', from: 'Clearwater Supply', kg: 940, kind: 'carton', pieces: [3, 72, 56], hazard: 'Oxidizer'},
  {id: '4507', what: 'Flu vaccine', from: 'Halden Pharma', kg: 310, kind: 'cool', pieces: [1, 72, 80]},
  // Already built when the page opens.
  {id: '4402', what: 'Paper towels', from: 'Fox River Paper', kg: 1240, kind: 'carton', pieces: [6, 72, 72]},
  {id: '4405', what: 'Truck tires', from: 'Midway Tire', kg: 2310, kind: 'drum', pieces: [6, 72, 68]},
  {id: '4409', what: 'Canned food', from: 'Prairie Pantry', kg: 4120, kind: 'carton', pieces: [6, 72, 56]},
  {id: '4411', what: 'Bottled water', from: 'Prairie Pantry', kg: 4380, kind: 'carton', pieces: [4, 112, 56]},
  {id: '4416', what: 'Diesel generator', from: 'Kestrel Power', kg: 3960, kind: 'machine', pieces: [1, 200, 140]},
  {id: '4420', what: 'Frozen pizza', from: 'Oak Street Foods', kg: 2050, kind: 'cool', pieces: [5, 72, 68]},
  {id: '4423', what: 'Hospital beds', from: 'Calder Medical', kg: 1870, kind: 'crate', pieces: [2, 112, 100]},
  {id: '4427', what: 'Ceiling tiles', from: 'Ridgeway Build', kg: 2760, kind: 'crate', pieces: [4, 112, 48]},
  {id: '4430', what: 'Motor oil', from: 'Midway Tire', kg: 3180, kind: 'drum', pieces: [7, 56, 84]},
  {id: '4434', what: 'Milk and eggs', from: 'Lakeshore Produce', kg: 2420, kind: 'cool', pieces: [6, 72, 60]},
  {id: '4438', what: 'School laptops', from: 'Alder Systems', kg: 960, kind: 'carton', pieces: [3, 72, 72]},
  {id: '4441', what: 'Spray adhesive', from: 'Ridgeway Build', kg: 720, kind: 'carton', pieces: [3, 72, 48], hazard: 'Flammable'},
  {id: '4445', what: 'Boat motors', from: 'Harborline Coatings', kg: 2890, kind: 'crate', pieces: [3, 72, 116]},
  {id: '4449', what: 'Winter jackets', from: 'Alpenrose', kg: 880, kind: 'carton', pieces: [7, 72, 64]},
  {id: '4452', what: 'Welding steel', from: 'Boreal Mining', kg: 4740, kind: 'machine', pieces: [2, 216, 40]},
];

const SHIPMENT_BY_ID = new Map(SHIPMENTS.map(one => [one.id, one]));

const START: Record<string, string[]> = {
  '1L': ['4438'],
  '1R': ['4449'],
  '2L': ['4402'],
  '3L': ['4405'],
  '3R': ['4420'],
  '4L': ['4416'],
  '4R': ['4427'],
  '5L': ['4409'],
  '6R': ['4411'],
  '8R': ['4452'],
  '9L': ['4434'],
  '9R': ['4441'],
  '10L': ['4445'],
  '10R': ['4430'],
  '11R': ['4423'],
};

// ============= AIRCRAFT =============

const ROWS = Array.from({length: 12}, (_, i) => i + 1);
type Side = 'L' | 'R';

const PALLET_WIDTH = 224;
const PALLET_GAP = 4;
const CEILING = 244;
const CABIN_CENTER = 70;
const EMPTY_WEIGHT = 86000;
const EMPTY_ARM = 24.2;
const MAX_CARGO = 54000;
const SIDE_LIMIT = 4500;

function rowOf(position: string): number {
  return Number(position.slice(0, -1));
}

function sideOf(position: string): Side {
  return position.endsWith('L') ? 'L' : 'R';
}

/** The narrow ends of the deck carry less. */
function limitOf(position: string): number {
  const row = rowOf(position);
  return row <= 2 || row >= 11 ? 4500 : 6800;
}

function armOf(position: string): number {
  return 7 + (rowOf(position) - 1) * 3.3;
}

/** How high freight can go at a distance from the aisle side of the pallet. */
function roofAt(fromAisle: number): number {
  const x = PALLET_GAP + fromAisle;
  return Math.min(CEILING, CABIN_CENTER + Math.sqrt(242 * 242 - x * x));
}

interface Piece {
  shipment: string;
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
}

const GRID = 4;
const COLUMNS = PALLET_WIDTH / GRID;

/** Drop pieces one by one into the lowest spot that stays under the roof. */
function pack(ids: string[]): {pieces: Piece[]; misfit: string | null} {
  const sky = new Array<number>(COLUMNS).fill(0);
  const pieces: Piece[] = [];
  for (const id of ids) {
    const shipment = SHIPMENT_BY_ID.get(id)!;
    const [count, w, h] = shipment.pieces;
    const span = w / GRID;
    for (let n = 0; n < count; n++) {
      let best: {column: number; base: number} | null = null;
      for (let column = 0; column + span <= COLUMNS; column++) {
        const under = sky.slice(column, column + span);
        const base = Math.max(...under);
        const held = under.filter(top => top === base).length / span;
        if (held < 0.6 || base + h > roofAt((column + span) * GRID)) continue;
        if (!best || base < best.base) best = {column, base};
      }
      if (!best) return {pieces, misfit: id};
      for (let i = 0; i < span; i++) sky[best.column + i] = best.base + h;
      pieces.push({shipment: id, kind: shipment.kind, x: best.column * GRID, y: best.base, w, h});
    }
  }
  return {pieces, misfit: null};
}

type Loads = Record<string, string[]>;

function weightOf(ids: string[] | undefined): number {
  return (ids ?? []).reduce((sum, id) => sum + SHIPMENT_BY_ID.get(id)!.kg, 0);
}

interface Balance {
  cargo: number;
  zeroFuel: number;
  cg: number;
  left: number;
  right: number;
  forward: number;
  aft: number;
}

function lerp(x: number, points: [number, number][]): number {
  const next = points.findIndex(([at]) => at >= x);
  if (next <= 0) return points[next === 0 ? 0 : points.length - 1][1];
  const [x1, y1] = points[next - 1];
  const [x2, y2] = points[next];
  return y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
}

/** Limits in percent of the wing's mean chord, by weight in tonnes. */
const FORWARD_LIMIT: [number, number][] = [[80, 11], [115, 11], [142, 15]];
const AFT_LIMIT: [number, number][] = [[80, 33], [120, 33], [142, 28]];

function balanceOf(loads: Loads): Balance {
  let cargo = 0;
  let moment = EMPTY_WEIGHT * EMPTY_ARM;
  let left = 0;
  let right = 0;
  for (const [position, ids] of Object.entries(loads)) {
    const kg = weightOf(ids);
    cargo += kg;
    moment += kg * armOf(position);
    if (sideOf(position) === 'L') left += kg;
    else right += kg;
  }
  const zeroFuel = EMPTY_WEIGHT + cargo;
  const cg = ((moment / zeroFuel - 23) / 6) * 100;
  return {cargo, zeroFuel, cg, left, right, forward: lerp(zeroFuel / 1000, FORWARD_LIMIT), aft: lerp(zeroFuel / 1000, AFT_LIMIT)};
}

/** Why a shipment can't go on a position, or null when it can. */
function refusal(shipment: Shipment, position: string, loads: Loads): string | null {
  const there = loads[position] ?? [];
  const limit = limitOf(position);
  const total = weightOf(there) + shipment.kg;
  if (total > limit) return \`Row \${rowOf(position)} holds \${kg(limit)}. This would make \${kg(total)}.\`;
  if (shipment.hazard) {
    const row = [...(loads[\`\${rowOf(position)}L\`] ?? []), ...(loads[\`\${rowOf(position)}R\`] ?? [])];
    const clash = row.map(id => SHIPMENT_BY_ID.get(id)!).find(other => other.hazard && other.hazard !== shipment.hazard);
    if (clash) return \`\${shipment.hazard} goods can’t ride beside the \${clash.what.toLowerCase()} in this row.\`;
  }
  if (pack([...there, shipment.id]).misfit) return there.length > 0 ? 'Not enough room left under the ceiling here.' : 'Too tall for this position.';
  return null;
}

/** The open position that brings balance closest to the middle of the limits. */
function bestSpot(shipment: Shipment, loads: Loads): string | null {
  let best: {position: string; score: number} | null = null;
  for (const row of ROWS) {
    for (const side of ['L', 'R'] as Side[]) {
      const position = \`\${row}\${side}\`;
      if (refusal(shipment, position, loads)) continue;
      const after = balanceOf({...loads, [position]: [...(loads[position] ?? []), shipment.id]});
      const score = Math.abs(after.cg - 22) + Math.abs(after.left - after.right) / 1500;
      if (!best || score < best.score) best = {position, score};
    }
  }
  return best?.position ?? null;
}

// ============= WORDS =============

function kg(value: number): string {
  return \`\${Math.round(value).toLocaleString('en-US')} kg\`;
}

function tonnes(value: number): string {
  return (value / 1000).toFixed(1);
}

const KIND_WORD: Record<Kind, [string, string]> = {
  carton: ['carton stack', 'carton stacks'],
  crate: ['crate', 'crates'],
  drum: ['drum row', 'drum rows'],
  cool: ['cool box', 'cool boxes'],
  machine: ['skid', 'skids'],
};

function countOf(shipment: Shipment): string {
  const [count] = shipment.pieces;
  return \`\${count} \${KIND_WORD[shipment.kind][count === 1 ? 0 : 1]}\`;
}

function positionName(position: string): string {
  return \`Row \${rowOf(position)} \${sideOf(position) === 'L' ? 'left' : 'right'}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#20242C, #F1F3F6)',
  '--color-text-accent': 'light-dark(#20242C, #F1F3F6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14171C)',
  '--color-accent-muted': 'light-dark(#FFF4CC, #3A3212)',
  '--color-background-body': 'light-dark(#FFFFFF, #14171C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #14171C)',
  '--color-text-secondary': 'light-dark(#5A616D, #A5ACB8)',
  '--air-sky': 'light-dark(#E9EEF3, #0D1014)',
  '--air-cabin': 'light-dark(#FFFFFF, #1A1E25)',
  '--air-skin': 'light-dark(#AAB4C0, #4B5563)',
  '--air-frame': 'light-dark(#D5DCE4, #2B323C)',
  '--air-deck': 'light-dark(#6B7684, #8592A3)',
  '--air-tag': '#F5BE17',
  '--air-tag-soft': 'light-dark(#FBD75A, #6E570E)',
  '--air-tag-ink': '#1C1A10',
  '--air-line': 'light-dark(#7A8594, #7F8B9B)',
  '--air-carton': 'light-dark(#E3C49A, #8A6A42)',
  '--air-crate': 'light-dark(#CFA36B, #74522A)',
  '--air-drum': 'light-dark(#9DB6D3, #46617F)',
  '--air-cool': 'light-dark(#A9D8D4, #2F6E6A)',
  '--air-machine': 'light-dark(#B9BFC8, #59616D)',
  '--air-grain': 'light-dark(rgba(40, 30, 12, 0.28), rgba(255, 255, 255, 0.24))',
  '--air-bad': 'light-dark(#B42318, #FF9A8F)',
  '--air-good': 'light-dark(#1B7A4B, #6AD29B)',
} as CSSProperties;

const KIND_INK: Record<Kind, string> = {
  carton: 'var(--air-carton)',
  crate: 'var(--air-crate)',
  drum: 'var(--air-drum)',
  cool: 'var(--air-cool)',
  machine: 'var(--air-machine)',
};

const NO_END = '@media (max-width: 1199px)';
const NO_START = '@media (max-width: 859px)';
const PHONE = '@media (max-width: 560px)';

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
  flight: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  cutoff: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', display: {default: 'inline', [PHONE]: 'none'}},

  // ---- floor ----
  floorHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingInline: {default: 20, [NO_START]: 24, [PHONE]: 16}, paddingBlockStart: 18, paddingBlockEnd: 10},
  panelTitle: {fontSize: 15, lineHeight: '20px'},
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  search: {paddingInline: {default: 20, [NO_START]: 24, [PHONE]: 16}, paddingBlockEnd: 10},
  list: {margin: 0, padding: 0, paddingInline: {default: 8, [NO_START]: 12, [PHONE]: 4}, paddingBlockEnd: 16, listStyle: 'none'},
  ship: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 64px',
    columnGap: 12,
    alignItems: 'end',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  shipOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  shipName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  shipNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  hazard: {display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--color-text-primary)'},
  place: {paddingInline: 12, paddingBlockStart: 8, paddingBlockEnd: 14},
  placeRow: {display: 'flex', flexWrap: 'wrap', gap: 8},
  why: {margin: 0, marginBlockEnd: 8, fontSize: 13, lineHeight: '18px', color: 'var(--air-bad)', textWrap: 'pretty'},
  quiet: {margin: 0, paddingInline: {default: 20, [NO_START]: 24, [PHONE]: 16}, paddingBlock: 12, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- stage ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  stageHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 14, minHeight: 48, boxSizing: 'content-box'},
  stageWords: {flexGrow: 1, flexBasis: 240, minWidth: 0},
  stageTitle: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  stageNote: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  stage: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    flexGrow: {default: 1, [NO_START]: 0},
    backgroundColor: 'var(--air-sky)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    overflow: 'hidden',
  },
  stageBox: {flexGrow: 1, flexBasis: {default: 440, [NO_START]: 'auto'}, minHeight: {default: 400, [PHONE]: 330}, height: {default: 'auto', [NO_START]: 440, [PHONE]: 330}, overflow: 'hidden'},
  svg: {display: 'block', fontFamily: 'inherit', userSelect: 'none'},
  hit: {cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  legend: {position: 'absolute', insetInlineStart: 24, insetBlockStart: 16, display: {default: 'grid', [NO_START]: 'none'}, gap: 5, margin: 0, padding: 0, listStyle: 'none', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  legendItem: {display: 'flex', alignItems: 'center', gap: 7},
  swatch: (ink: string) => ({width: 12, height: 12, flexShrink: 0, borderRadius: 3, backgroundColor: ink}),

  // ---- deck plan ----
  deck: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 12, paddingBlockEnd: 14},
  deckBox: {position: 'relative', height: 132},
  deckArt: {position: 'absolute', inset: 0},
  cell: {
    position: 'absolute',
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--air-skin)',
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'var(--air-cabin)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    boxShadow: {default: 'none', ':hover': 'var(--shadow-low)'},
  },
  cellAt: (left: number, top: number, width: number, height: number) => ({left, top, width, height}),
  cellEmpty: {borderStyle: 'dashed', color: 'var(--color-text-secondary)', fontWeight: 400},
  cellShut: {opacity: 0.45},
  cellOn: {borderColor: 'var(--color-accent)', borderStyle: 'solid', boxShadow: {default: '0 0 0 1.5px var(--color-accent)', ':hover': '0 0 0 1.5px var(--color-accent)'}, opacity: 1},
  fill: (height: string) => ({position: 'absolute', insetInline: 0, insetBlockEnd: 0, height, backgroundColor: 'var(--air-frame)'}),
  fillOn: {backgroundColor: 'var(--air-tag-soft)'},
  cellWord: {position: 'relative'},
  rowWord: (left: number, width: number) => ({position: 'absolute', left, width, top: 114}),
  rowWordBase: {fontSize: 12, lineHeight: '16px', textAlign: 'center', color: 'var(--color-text-secondary)'},

  // ---- balance ----
  side: {paddingInline: {default: 20, [NO_END]: 24, [PHONE]: 16}, paddingBlock: 18},
  sideSplit: {display: {default: 'block', [NO_END]: 'grid', [NO_START]: 'block'}, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: 32},
  big: {display: 'flex', alignItems: 'baseline', gap: 8, marginBlockStart: 8},
  bigNumber: {fontSize: 32, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.025em'},
  bigUnit: {fontSize: 14, color: 'var(--color-text-secondary)'},
  verdict: {margin: 0, marginBlockStart: 2, marginBlockEnd: 10, fontSize: 14, lineHeight: '20px'},
  good: {color: 'var(--air-good)'},
  bad: {color: 'var(--air-bad)'},
  section: {marginBlockStart: 20},
  meterHead: {display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, lineHeight: '20px'},
  meterValue: {fontWeight: 600},
  meter: {position: 'relative', height: 8, marginBlockStart: 6, borderRadius: 4, backgroundColor: 'var(--air-frame)', overflow: 'hidden'},
  meterFill: (left: string, width: string, ink: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width, backgroundColor: ink}),
  meterEnds: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 4, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  held: {margin: 0, marginBlockStart: 8, padding: 0, listStyle: 'none'},
  heldRow: {
    display: 'grid',
    gridTemplateColumns: '12px minmax(0, 1fr) auto 28px',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 48,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  heldKg: {fontSize: 14, whiteSpace: 'nowrap'},

  // ---- close out ----
  checks: {margin: 0, padding: 0, listStyle: 'none', paddingInline: 16, paddingBlockStart: 4},
  check: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12, paddingBlock: 9, fontSize: 14, lineHeight: '20px', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  dialogHead: {paddingInline: 16, paddingBlockStart: 16, paddingBlockEnd: 4},
  dialogActions: {display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 16},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--air-tag)" />
      <path d="M6 20V13.500C6 9 9.500 6.500 14 6.500S22 9 22 13.500V20" fill="none" stroke="var(--air-tag-ink)" strokeWidth="2" strokeLinecap="round" />
      <path d="M5 21h18" stroke="var(--air-tag-ink)" strokeWidth="2" strokeLinecap="round" />
      <path d="M9.500 13h4v5.500h-4zM14.800 14.800h3.700v3.700h-3.700z" fill="var(--air-tag-ink)" />
    </svg>
  );
}

function HazardGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">
      <path d="M6.500.800 12.200 6.500 6.500 12.200.800 6.500z" fill="var(--air-tag)" stroke="var(--color-text-primary)" strokeWidth="1" />
    </svg>
  );
}

interface FreightProps {
  piece: Piece;
  x: number;
  y: number;
  scale: number;
  isDim?: boolean;
}

/** One piece of freight, drawn the way it looks from behind. */
function Freight({piece, x, y, scale, isDim}: FreightProps) {
  const w = piece.w * scale - 1;
  const h = piece.h * scale - 1;
  const grain = 'var(--air-grain)';
  const isSmall = scale < 0.6;
  const lines: string[] = [];
  if (!isSmall) {
    if (piece.kind === 'carton') lines.push(\`M\${x} \${y + h * 0.5}h\${w}\`, \`M\${x + w / 3} \${y}v\${h}\`, \`M\${x + (w * 2) / 3} \${y}v\${h}\`);
    if (piece.kind === 'crate') lines.push(\`M\${x + 5} \${y}v\${h}\`, \`M\${x + w - 5} \${y}v\${h}\`, \`M\${x + 5} \${y + h}L\${x + w - 5} \${y}\`, \`M\${x} \${y + 6}h\${w}\`, \`M\${x} \${y + h - 6}h\${w}\`);
    if (piece.kind === 'cool') lines.push(\`M\${x} \${y + 9}h\${w}\`, \`M\${x + w / 2 - 7} \${y + h / 2 + 5}h14\`, \`M\${x + w / 2} \${y + h / 2 - 2}v14\`);
    if (piece.kind === 'machine') lines.push(\`M\${x} \${y + h - 10}h\${w}\`, \`M\${x + w * 0.62} \${y}v\${h - 10}\`, \`M\${x + 12} \${y + 14}h\${w * 0.36}\`, \`M\${x + 12} \${y + 22}h\${w * 0.36}\`, \`M\${x + 12} \${y + 30}h\${w * 0.36}\`);
  }
  const drums = piece.kind === 'drum' && !isSmall ? Math.max(2, Math.round(piece.w / 28)) : 0;
  return (
    <g opacity={isDim ? 0.5 : 1}>
      {drums === 0 && <rect x={x} y={y} width={w} height={h} rx={isSmall ? 1 : 2.5} fill={KIND_INK[piece.kind]} />}
      {Array.from({length: drums}, (_, i) => (
        <g key={i}>
          <rect x={x + (w / drums) * i} y={y} width={w / drums - 1} height={h} rx={5} fill={KIND_INK.drum} />
          <path d={\`M\${x + (w / drums) * i} \${y + h * 0.33}h\${w / drums - 1}M\${x + (w / drums) * i} \${y + h * 0.67}h\${w / drums - 1}\`} stroke={grain} />
        </g>
      ))}
      {piece.kind === 'machine' && !isSmall && <circle cx={x + w * 0.81} cy={y + (h - 10) / 2} r={Math.min(w * 0.13, (h - 10) * 0.3)} fill="none" stroke={grain} strokeWidth="2.500" />}
      {lines.length > 0 && <path d={lines.join('')} fill="none" stroke={grain} />}
    </g>
  );
}

function Silhouette({shipment}: {shipment: Shipment}) {
  const {pieces} = pack([shipment.id]);
  const scale = 60 / PALLET_WIDTH;
  const top = Math.max(...pieces.map(piece => piece.y + piece.h));
  const height = Math.max(30, top * scale + 4);
  return (
    <svg width="64" height={height} aria-hidden="true">
      {pieces.map((piece, i) => (
        <Freight key={i} piece={piece} scale={scale} x={2 + piece.x * scale} y={height - 3 - (piece.y + piece.h) * scale} />
      ))}
      <path d={\`M1 \${height - 1.500}h62\`} stroke="var(--air-deck)" strokeWidth="2" />
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number, number] {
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

interface CabinProps {
  loads: Loads;
  position: string;
  pending: Shipment | null;
  onSelect: (position: string) => void;
}

/** The main deck cut open at one row, seen from the tail looking forward. */
function Cabin({loads, position, pending, onSelect}: CabinProps) {
  const [attach, width, height] = useWidth();
  const row = rowOf(position);
  const below = 84;
  const scale = Math.max(0.2, Math.min((height - 14) / (CABIN_CENTER + 262 + below), (width - 24) / 532));
  const cx = width / 2;
  const floor = height - below * scale;
  const y = (up: number) => floor - up * scale;
  const px = (side: Side, fromAisle: number) => cx + (side === 'L' ? -1 : 1) * (PALLET_GAP + fromAisle) * scale;
  const reach = Math.sqrt(250 * 250 - CABIN_CENTER * CABIN_CENTER);
  const isRoomy = width > 640;

  return (
    <div ref={attach} {...stylex.props(s.stageBox)}>
      {width > 0 && (
        <svg width={width} height={height} {...stylex.props(s.svg)} role="group" aria-label={\`Row \${row}, seen from the tail\`}>
          <circle cx={cx} cy={y(CABIN_CENTER)} r={262 * scale} fill="var(--air-skin)" />
          <circle cx={cx} cy={y(CABIN_CENTER)} r={255 * scale} fill="var(--air-frame)" />
          <circle cx={cx} cy={y(CABIN_CENTER)} r={249 * scale} fill="var(--air-cabin)" />
          {Array.from({length: 23}, (_, i) => {
            const angle = (Math.PI * (i - 3)) / 16;
            const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
            return <path key={i} d={\`M\${cx - dx * 250 * scale} \${y(CABIN_CENTER) - dy * 250 * scale}L\${cx - dx * 260 * scale} \${y(CABIN_CENTER) - dy * 260 * scale}\`} stroke="var(--air-skin)" strokeWidth="1.500" />;
          })}
          {[100, 200].map(up => (
            <g key={up}>
              <path d={\`M\${cx - 240 * scale} \${y(up)}H\${cx + 240 * scale}\`} stroke="var(--air-frame)" strokeDasharray="2 5" />
              {isRoomy && (
                <text x={Math.min(cx + 272 * scale, width - 30)} y={y(up) + 4} fontSize="12" fill="var(--color-text-secondary)">
                  {up / 100} m
                </text>
              )}
            </g>
          ))}

          {(['L', 'R'] as Side[]).map(side => {
            const id = \`\${row}\${side}\`;
            const isOn = id === position;
            const ids = loads[id] ?? [];
            const {pieces} = pack(ids);
            const ghost = isOn && pending && !refusal(pending, id, loads) ? pack([...ids, pending.id]).pieces.slice(pieces.length) : [];
            const outline = Array.from({length: COLUMNS + 1}, (_, i) => \`\${i ? 'L' : 'M'}\${px(side, i * GRID)} \${y(roofAt(i * GRID))}\`).join('');
            const contour = \`\${outline}L\${px(side, PALLET_WIDTH)} \${y(0)}L\${px(side, 0)} \${y(0)}Z\`;
            const left = (piece: Piece) => (side === 'L' ? px(side, piece.x + piece.w) : px(side, piece.x)) + 0.5;
            const middle = px(side, PALLET_WIDTH / 2);
            const total = weightOf(ids);
            return (
              <g key={side} role="button" tabIndex={0} aria-pressed={isOn} aria-label={\`\${positionName(id)}, \${total ? kg(total) : 'empty'}\`} onClick={() => onSelect(id)} onKeyDown={event => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onSelect(id))} {...stylex.props(s.hit)}>
                <path d={contour} fill={isOn ? 'var(--color-accent-muted)' : 'transparent'} stroke={isOn ? 'var(--color-accent)' : 'var(--air-line)'} strokeWidth={isOn ? 1.75 : 1} strokeDasharray={isOn ? undefined : '3 4'} strokeLinejoin="round" />
                {pieces.map((piece, i) => (
                  <Freight key={i} piece={piece} scale={scale} x={left(piece)} y={y(piece.y + piece.h)} isDim={!isOn} />
                ))}
                {ghost.map((piece, i) => (
                  <g key={i}>
                    <Freight piece={piece} scale={scale} x={left(piece)} y={y(piece.y + piece.h)} isDim />
                    <rect x={left(piece) + 1} y={y(piece.y + piece.h) + 1} width={piece.w * scale - 3} height={piece.h * scale - 3} rx="2" fill="none" stroke="var(--color-accent)" strokeWidth="1.500" strokeDasharray="5 4" />
                  </g>
                ))}
                <rect x={Math.min(px(side, 0), px(side, PALLET_WIDTH))} y={y(0)} width={PALLET_WIDTH * scale} height={5} rx="1.500" fill={isOn ? 'var(--air-tag)' : 'var(--air-deck)'} />
                <text x={middle} y={y(-30) + 6} textAnchor="middle" fontSize={isRoomy ? 15 : 13} fill="var(--color-text-primary)">
                  <tspan fontWeight="700">{id}</tspan>
                  <tspan dx="7" fill="var(--color-text-secondary)">
                    {total ? kg(total) : 'Empty'}
                  </tspan>
                </text>
              </g>
            );
          })}
          <path d={\`M\${cx - reach * scale} \${y(-9)}H\${cx + reach * scale}\`} stroke="var(--air-deck)" strokeWidth={Math.max(3, 7 * scale)} />
        </svg>
      )}
    </div>
  );
}

interface DeckProps {
  loads: Loads;
  position: string;
  pending: Shipment | null;
  onSelect: (position: string) => void;
}

function Deck({loads, position, pending, onSelect}: DeckProps) {
  const [attach, width] = useWidth();
  const isTight = width < 560;
  const nose = isTight ? 26 : 74;
  const tail = isTight ? 24 : 84;
  const gap = isTight ? 2 : 4;
  const pitch = (width - nose - tail) / 12;
  const cellWidth = pitch - gap;
  const wing = nose + pitch * 5.3;

  return (
    <div {...stylex.props(s.deck)}>
      <div ref={attach} {...stylex.props(s.deckBox)} role="group" aria-label="Main deck positions, nose on the left">
        {width > 0 && (
          <>
            <svg width={width} height="132" {...stylex.props(s.deckArt)} aria-hidden="true">
              <path d={\`M\${wing - pitch * 0.9} 10L\${wing + pitch * 0.5} 0h\${pitch * 0.8}L\${wing + pitch * 1.6} 10zM\${wing - pitch * 0.9} 104L\${wing + pitch * 0.5} 114h\${pitch * 0.8}L\${wing + pitch * 1.6} 104z\`} fill="var(--air-skin)" opacity="0.55" />
              <path
                d={\`M\${nose + 2} 9H\${width - tail}C\${width - tail * 0.5} 9 \${width - 2} 38 \${width - 2} 57S\${width - tail * 0.5} 105 \${width - tail} 105H\${nose + 2}C\${nose * 0.45} 105 1 82 1 57S\${nose * 0.45} 9 \${nose + 2} 9Z\`}
                fill="var(--air-sky)"
                stroke="var(--air-skin)"
                strokeWidth="1.500"
              />
              {!isTight && <path d={\`M24 38C17 46 17 68 24 76M30 34C22 44 22 70 30 80\`} fill="none" stroke="var(--air-skin)" strokeWidth="1.500" strokeLinecap="round" />}
            </svg>
            {ROWS.map(row => (
              <div key={row}>
                {(['R', 'L'] as Side[]).map((side, i) => {
                  const id = \`\${row}\${side}\`;
                  const total = weightOf(loads[id]);
                  const isOn = id === position;
                  const isShut = pending !== null && refusal(pending, id, loads) !== null;
                  const share = Math.max(0.1, total / limitOf(id));
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={isOn}
                      aria-label={\`\${positionName(id)}, \${total ? kg(total) : 'empty'}\${isShut ? ', no fit' : ''}\`}
                      onClick={() => onSelect(id)}
                      {...stylex.props(s.cell, s.cellAt(nose + (row - 1) * pitch + gap / 2, 15 + i * 43, cellWidth, 41), total === 0 && s.cellEmpty, isShut && s.cellShut, isOn && s.cellOn)}
                    >
                      {total > 0 && <span {...stylex.props(s.fill(\`\${share * 100}%\`), isOn && s.fillOn)} />}
                      {!isTight && <span {...stylex.props(s.cellWord)}>{total > 0 ? tonnes(total) : ''}</span>}
                    </button>
                  );
                })}
                <span {...stylex.props(s.rowWordBase, s.rowWord(nose + (row - 1) * pitch, pitch))} aria-hidden="true">
                  {row}
                </span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function Envelope({balance, before}: {balance: Balance; before: Balance | null}) {
  const [attach, width] = useWidth();
  const height = 196;
  const x = (percent: number) => 34 + ((percent - 8) / 29) * (width - 44);
  const y = (kilos: number) => 8 + ((142000 - kilos) / 62000) * (height - 34);
  const edge = [...FORWARD_LIMIT.map(([t, p]) => [p, t]), ...[...AFT_LIMIT].reverse().map(([t, p]) => [p, t])];
  return (
    <div ref={attach} style={{height}}>
      {width > 0 && (
        <svg width={width} height={height} {...stylex.props(s.svg)} role="img" aria-label={\`Center of gravity \${balance.cg.toFixed(1)} percent at \${tonnes(balance.zeroFuel)} tonnes. Limits \${balance.forward.toFixed(1)} to \${balance.aft.toFixed(1)}.\`}>
          <path d={\`M\${edge.map(([p, t]) => \`\${x(p)} \${y(t * 1000)}\`).join('L')}Z\`} fill="var(--air-sky)" stroke="var(--air-line)" strokeWidth="1.250" strokeLinejoin="round" />
          {[80, 100, 120, 140].map(t => (
            <g key={t}>
              <path d={\`M34 \${y(t * 1000)}H\${width - 10}\`} stroke="var(--color-border)" />
              <text x="26" y={y(t * 1000) + 4} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)">
                {t}
              </text>
            </g>
          ))}
          {[10, 15, 20, 25, 30, 35].map(p => (
            <text key={p} x={x(p)} y={height - 6} fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
              {p}%
            </text>
          ))}
          <path d={\`M\${x(((EMPTY_ARM - 23) / 6) * 100)} \${y(EMPTY_WEIGHT)}L\${x(balance.cg)} \${y(balance.zeroFuel)}\`} stroke="var(--air-line)" strokeDasharray="3 3" />
          <circle cx={x(((EMPTY_ARM - 23) / 6) * 100)} cy={y(EMPTY_WEIGHT)} r="3" fill="var(--color-background-body)" stroke="var(--air-line)" strokeWidth="1.500" />
          <text x={x(((EMPTY_ARM - 23) / 6) * 100) + 9} y={y(EMPTY_WEIGHT) + 4} fontSize="12" fill="var(--color-text-secondary)">
            Empty
          </text>
          {before && <circle cx={x(before.cg)} cy={y(before.zeroFuel)} r="4" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" />}
          <circle cx={x(balance.cg)} cy={y(balance.zeroFuel)} r="7" fill="var(--air-tag)" stroke="var(--color-text-primary)" strokeWidth="2" />
        </svg>
      )}
    </div>
  );
}

// ============= PAGE =============

interface Move {
  text: string;
  position: string;
  loads: Loads;
}

export default function AirCargoUldBuilder() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const hasStart = !useMediaQuery(NO_START.replace('@media ', ''));
  const [loads, setLoads] = useState<Loads>(START);
  const [position, setPosition] = useState('8L');
  const [pendingId, setPendingId] = useState<string | null>('4471');
  const [query, setQuery] = useState('');
  const [last, setLast] = useState<Move | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [isClosed, setIsClosed] = useState(false);

  const balance = useMemo(() => balanceOf(loads), [loads]);
  const aboard = new Set(Object.values(loads).flat());
  const floor = SHIPMENTS.filter(one => !aboard.has(one.id));
  const pending = !isClosed && pendingId && !aboard.has(pendingId) ? SHIPMENT_BY_ID.get(pendingId)! : null;
  const needle = query.trim().toLowerCase();
  const shown = floor.filter(one => \`\${one.what} \${one.from} \${one.id} \${one.hazard ?? ''}\`.toLowerCase().includes(needle));
  const spot = pending ? bestSpot(pending, loads) : null;
  const problem = pending ? refusal(pending, position, loads) : null;
  const held = loads[position] ?? [];
  const isInside = balance.cg >= balance.forward && balance.cg <= balance.aft;
  const lean = balance.left - balance.right;
  const isLevel = Math.abs(lean) <= SIDE_LIMIT;
  const room = isInside ? Math.min(balance.cg - balance.forward, balance.aft - balance.cg) : 0;
  const isNearNose = balance.cg - balance.forward < balance.aft - balance.cg;

  const load = (shipment: Shipment) => {
    const next = {...loads, [position]: [...held, shipment.id]};
    setLast({text: \`\${shipment.what} loaded on \${position}.\`, position, loads});
    setLoads(next);
    const rest = floor.filter(one => one.id !== shipment.id);
    setPendingId(rest[0]?.id ?? null);
  };
  const unload = (id: string) => {
    setLast({text: \`\${SHIPMENT_BY_ID.get(id)!.what} taken off \${position}.\`, position, loads});
    setLoads({...loads, [position]: held.filter(one => one !== id)});
    setPendingId(id);
  };
  const undo = () => {
    if (!last) return;
    setLoads(last.loads);
    setLast(null);
  };

  const floorList = (
    <section aria-label="Shipments on the floor">
      <div {...stylex.props(s.floorHead)}>
        <Heading level={2} xstyle={s.panelTitle}>
          On the floor
        </Heading>
        <span {...stylex.props(s.note)}>{floor.length === 0 ? 'All aboard' : kg(floor.reduce((sum, one) => sum + one.kg, 0))}</span>
      </div>
      {floor.length > 0 && (
        <div {...stylex.props(s.search)}>
          <TextInput label="Find a shipment" isLabelHidden placeholder="Find a shipment" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear width="100%" />
        </div>
      )}
      {floor.length === 0 && <p {...stylex.props(s.quiet)}>Every shipment has a position. Check the balance, then close out the flight.</p>}
      {floor.length > 0 && shown.length === 0 && <p {...stylex.props(s.quiet)}>No shipment matches “{query.trim()}”.</p>}
      <ul {...stylex.props(s.list)}>
        {shown.map(one => {
          const isOn = one.id === pending?.id;
          return (
            <li key={one.id}>
              <button type="button" aria-expanded={isOn} onClick={() => setPendingId(isOn ? null : one.id)} {...stylex.props(s.ship, isOn && s.shipOn)}>
                <span>
                  <span {...stylex.props(s.shipName)}>{one.what}</span>
                  <span {...stylex.props(s.shipNote)}>
                    {countOf(one)}, {kg(one.kg)}
                  </span>
                  {one.hazard ? (
                    <span {...stylex.props(s.shipNote, s.hazard)}>
                      <HazardGlyph />
                      {one.hazard}
                    </span>
                  ) : (
                    <span {...stylex.props(s.shipNote)}>{one.from}</span>
                  )}
                </span>
                <Silhouette shipment={one} />
              </button>
              {isOn && (
                <div {...stylex.props(s.place)}>
                  {problem && <p {...stylex.props(s.why)}>{problem}</p>}
                  <div {...stylex.props(s.placeRow)}>
                    <Button label={\`Load on \${position}\`} variant="primary" size="sm" isDisabled={problem !== null} onClick={() => load(one)} />
                    {spot && spot !== position && <Button label={\`Try \${spot}\`} tooltip="Best open position for balance" variant="secondary" size="sm" onClick={() => setPosition(spot)} />}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );

  const balancePanel = (
    <div {...stylex.props(s.side, s.sideSplit)}>
      <section aria-label="Balance">
        <Heading level={2} xstyle={s.panelTitle}>
          Center of gravity
        </Heading>
        <div {...stylex.props(s.big)}>
          <span {...stylex.props(s.bigNumber)}>{balance.cg.toFixed(1)}%</span>
          <span {...stylex.props(s.bigUnit)}>of wing chord</span>
        </div>
        <p {...stylex.props(s.verdict, isInside ? s.good : s.bad)} aria-live="polite">
          {isInside ? \`Inside limits, \${room.toFixed(1)} points from the \${isNearNose ? 'nose' : 'tail'} edge\` : \`Outside limits. Move weight toward the \${balance.cg > balance.aft ? 'nose' : 'tail'}.\`}
        </p>
        <Envelope balance={balance} before={last ? balanceOf(last.loads) : null} />
      </section>
      <div>
        <section {...stylex.props(s.section)} aria-label="Weight">
          <div {...stylex.props(s.meterHead)}>
            <span>Cargo aboard</span>
            <span {...stylex.props(s.meterValue)}>
              {tonnes(balance.cargo)} of {MAX_CARGO / 1000} t
            </span>
          </div>
          <div {...stylex.props(s.meter)}>
            <span {...stylex.props(s.meterFill('0%', \`\${(balance.cargo / MAX_CARGO) * 100}%\`, 'var(--color-accent)'))} />
          </div>
        </section>
        <section {...stylex.props(s.section)} aria-label="Side to side">
          <div {...stylex.props(s.meterHead)}>
            <span>Side to side</span>
            <span {...stylex.props(s.meterValue, !isLevel && s.bad)}>{lean === 0 ? 'Even' : \`\${kg(Math.abs(lean))} heavier \${lean > 0 ? 'left' : 'right'}\`}</span>
          </div>
          <div {...stylex.props(s.meter)}>
            <span {...stylex.props(s.meterFill(\`\${lean > 0 ? 50 - Math.min(50, (lean / SIDE_LIMIT) * 50) : 50}%\`, \`\${Math.min(50, (Math.abs(lean) / SIDE_LIMIT) * 50)}%\`, isLevel ? 'var(--color-accent)' : 'var(--air-bad)'))} />
            <span {...stylex.props(s.meterFill('calc(50% - 1px)', '2px', 'var(--color-text-secondary)'))} />
          </div>
          <div {...stylex.props(s.meterEnds)}>
            <span>Left {tonnes(balance.left)} t</span>
            <span>Right {tonnes(balance.right)} t</span>
          </div>
        </section>
        <section {...stylex.props(s.section)} aria-label={\`On \${position}\`}>
          <div {...stylex.props(s.meterHead)}>
            <Heading level={2} xstyle={s.panelTitle}>
              On {position}
            </Heading>
            <span {...stylex.props(s.note)}>
              {kg(weightOf(held))} of {kg(limitOf(position))}
            </span>
          </div>
          {held.length === 0 ? (
            <p {...stylex.props(s.stageNote)}>Nothing yet. Pick a shipment to load here.</p>
          ) : (
            <ul {...stylex.props(s.held)}>
              {held.map(id => {
                const one = SHIPMENT_BY_ID.get(id)!;
                return (
                  <li key={id} {...stylex.props(s.heldRow)}>
                    <span {...stylex.props(s.swatch(KIND_INK[one.kind]))} />
                    <span>
                      <span {...stylex.props(s.shipName)}>{one.what}</span>
                      <span {...stylex.props(s.shipNote)}>{one.hazard ?? one.from}</span>
                    </span>
                    <span {...stylex.props(s.heldKg)}>{kg(one.kg)}</span>
                    <IconButton label={\`Take \${one.what} off\`} variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} isDisabled={isClosed} onClick={() => unload(id)} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );

  const share = weightOf(held) / limitOf(position);
  const stageNote = last?.position === position ? last.text : pending && !problem ? \`\${pending.what} would go here.\` : held.length === 0 ? \`Empty. Holds \${kg(limitOf(position))}.\` : \`\${Math.round(share * 100)}% of its weight limit.\`;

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
                  Flight MC 482
                </Heading>
                <span {...stylex.props(s.flight)}>Chicago to Anchorage</span>
                <span {...stylex.props(s.cutoff)}>{isClosed ? 'Closed out at 2:31 PM' : 'Doors close at 2:45 PM'}</span>
              </div>
              {isClosed ? <Button label="Reopen" variant="secondary" style={{flexShrink: 0}} onClick={() => setIsClosed(false)} /> : <Button label="Close out" variant="primary" style={{flexShrink: 0}} icon={<Icon icon={LockIcon} size="sm" />} onClick={() => setIsClosing(true)} />}
            </div>
          </LayoutHeader>
        }
        start={
          hasStart ? (
            <LayoutPanel hasDivider width={316} padding={0} label="Shipments">
              {floorList}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Aircraft">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.stageHead)}>
                <div {...stylex.props(s.stageWords)} aria-live="polite">
                  <Heading level={2} xstyle={s.stageTitle}>
                    {positionName(position)}
                  </Heading>
                  <p {...stylex.props(s.stageNote)}>{stageNote}</p>
                </div>
                {last && !isClosed && <Button label="Undo" variant="secondary" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={undo} />}
              </div>
              <div {...stylex.props(s.stage)}>
                <ul {...stylex.props(s.legend)} aria-label="Freight colors">
                  {(['carton', 'crate', 'drum', 'cool', 'machine'] as Kind[]).map(kind => (
                    <li key={kind} {...stylex.props(s.legendItem)}>
                      <span {...stylex.props(s.swatch(KIND_INK[kind]))} />
                      {{carton: 'Cartons', crate: 'Crates', drum: 'Drums, tires', cool: 'Kept cold', machine: 'Machinery'}[kind]}
                    </li>
                  ))}
                </ul>
                <Cabin loads={loads} position={position} pending={pending} onSelect={setPosition} />
              </div>
              <Deck loads={loads} position={position} pending={pending} onSelect={setPosition} />
              {!hasStart && floorList}
              {!hasEnd && balancePanel}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={332} padding={0} label="Balance">
              {balancePanel}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Dialog isOpen={isClosing} onOpenChange={setIsClosing} width={440} padding={0} purpose="form">
        <div {...stylex.props(s.dialogHead)}>
          <DialogHeader title="Close out MC 482" subtitle="The crew gets the final load sheet and the doors can close." onOpenChange={setIsClosing} />
        </div>
        <ul {...stylex.props(s.checks)}>
          <li {...stylex.props(s.check)}>
            <span>Cargo aboard</span>
            <strong>{kg(balance.cargo)}</strong>
          </li>
          <li {...stylex.props(s.check)}>
            <span>Center of gravity</span>
            <strong {...stylex.props(!isInside && s.bad)}>{isInside ? \`\${balance.cg.toFixed(1)}%, inside limits\` : 'Outside limits'}</strong>
          </li>
          <li {...stylex.props(s.check)}>
            <span>Side to side</span>
            <strong {...stylex.props(!isLevel && s.bad)}>{isLevel ? 'Level' : \`\${kg(Math.abs(lean))} apart, limit \${kg(SIDE_LIMIT)}\`}</strong>
          </li>
          <li {...stylex.props(s.check)}>
            <span>Staying in Chicago</span>
            <strong>{floor.length === 0 ? 'Nothing' : \`\${floor.length} \${floor.length === 1 ? 'shipment' : 'shipments'}\`}</strong>
          </li>
        </ul>
        <div {...stylex.props(s.dialogActions)}>
          <Button label="Keep building" variant="ghost" onClick={() => setIsClosing(false)} />
          <Button
            label={floor.length > 0 ? \`Close and leave \${floor.length} behind\` : 'Close out flight'}
            variant="primary"
            isDisabled={!isInside || !isLevel}
            onClick={() => {
              setIsClosed(true);
              setIsClosing(false);
              setLast(null);
            }}
          />
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};