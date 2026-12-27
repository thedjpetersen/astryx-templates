var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Waste Route Exception Board — a collection day on the neighborhood map. Every
 * house fills in as its truck passes, and the ones that went wrong stand out
 * until somebody sorts them.
 *
 * Frame: LayoutHeader (mark, title, homes done) |
 * LayoutContent: the route map over one finish time per truck |
 * LayoutPanel end 408: problems to sort, with the choices for the open one.
 *
 * Interaction: opening a problem works out the shortest detour for each truck
 * and what it does to that truck's finish against the 4:30 cutoff. Pick a truck
 * to see the detour on the map, then send it; or move the stop to tomorrow, or
 * leave the resident a notice. Every choice can be undone.
 *
 * Responsive contract:
 * - >=1100px: map and panel side by side.
 * - <1100px: one scrolling column of map, trucks, and problems. Pins grow to
 *   stay tappable and street names drop away on phones.
 *
 * Fixture policy: fixed streets, trucks, and problems at 1:05 PM. Houses are
 * laid out from block positions; no clocks, randomness, or map tiles.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

// ============= STREETS =============

const MAP_W = 1000;
const MAP_H = 808;
/** Left and right edge of each column of blocks, top and bottom of each row. */
const BLOCK_X: [number, number][] = [[40, 190], [222, 392], [424, 574], [606, 786], [818, 960]];
const BLOCK_Y: [number, number][] = [[40, 160], [192, 312], [344, 464], [496, 616], [648, 768]];
const AVENUES = [24, 206, 408, 590, 802, 976];
const STREETS = [24, 176, 328, 480, 632, 784];
const ALLEYS = BLOCK_Y.map(edges => (edges[0] + edges[1]) / 2);
const AVENUE_NAMES = ['', 'Elm', 'Birch', 'Cedar', 'Walnut', ''];
const STREET_NAMES = ['', '1st Street', '2nd Street', '3rd Street', '4th Street', ''];

type Point = [number, number];

/** Blocks that are not homes. */
const LANDMARKS: Record<string, string> = {'0-4': 'Lowell School', '2-2': 'Ashby Park', '4-0': 'Depot'};

// ============= TRUCKS =============

interface Truck {
  id: number;
  driver: string;
  path: Point[];
  /** Blocks in the order they are collected, as row and column. */
  blocks: [number, number][];
  /** Distance driven along the path by 1:05 PM. */
  driven: number;
  isFull: boolean;
}

const NOW = 785;
const CUTOFF = 990;
/** Map units a minute: slow while collecting, quick when only driving. */
const COLLECT_PACE = 3.2;
const DRIVE_PACE = 90;

const TRUCKS: Truck[] = [
  {
    id: 12,
    driver: 'Duarte',
    path: [[24, 100], [802, 100], [802, 252], [408, 252]],
    blocks: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [1, 2]],
    driven: 988,
    isFull: false,
  },
  {
    id: 27,
    driver: 'Fontaine',
    path: [[408, 252], [24, 252], [24, 404], [408, 404], [408, 556], [24, 556]],
    blocks: [[1, 1], [1, 0], [2, 0], [2, 1], [3, 1], [3, 0]],
    driven: 960,
    isFull: true,
  },
  {
    id: 41,
    driver: 'Okonkwo',
    path: [[802, 252], [976, 252], [976, 404], [590, 404], [590, 556], [976, 556]],
    blocks: [[1, 4], [2, 4], [2, 3], [3, 3], [3, 4]],
    driven: 674,
    isFull: false,
  },
  {
    id: 58,
    driver: 'Whitcomb',
    path: [[590, 556], [408, 556], [408, 632], [206, 632], [206, 708], [976, 708]],
    blocks: [[3, 2], [4, 1], [4, 2], [4, 3], [4, 4]],
    driven: 676,
    isFull: false,
  },
];

const legLength = (a: Point, b: Point) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
function pathLength(path: Point[]): number {
  return path.slice(1).reduce((total, point, i) => total + legLength(path[i], point), 0);
}
/** Splits a path at a distance along it. */
function splitPath(path: Point[], distance: number): {done: Point[]; here: Point; ahead: Point[]} {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const length = legLength(a, b);
    if (left <= length) {
      const t = length === 0 ? 0 : left / length;
      const here: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return {done: [...path.slice(0, i), here], here, ahead: path.slice(i)};
    }
    left -= length;
  }
  return {done: path, here: path[path.length - 1], ahead: []};
}
/** How far along its path a truck is when it passes this alley spot. */
function distanceTo(path: Point[], x: number, y: number): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (a[1] === b[1] && a[1] === y && x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0])) {
      return total + Math.abs(x - a[0]);
    }
    total += legLength(a, b);
  }
  return total;
}
const FINISH = new Map(
  TRUCKS.map(truck => [
    truck.id,
    NOW + Math.round((pathLength(truck.path) - truck.driven) / COLLECT_PACE),
  ]),
);
const TRUCK = new Map(TRUCKS.map(truck => [truck.id, truck]));

// ============= HOUSES =============

interface House {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  isServed: boolean;
}

function buildHouses(): House[] {
  const list: House[] = [];
  for (const truck of TRUCKS) {
    for (const [row, col] of truck.blocks) {
      const [left, right] = BLOCK_X[col];
      const [top, bottom] = BLOCK_Y[row];
      const count = Math.round((right - left) / 17);
      const lot = (right - left) / count;
      for (let i = 0; i < count; i++) {
        for (const side of [0, 1]) {
          // A little variety, worked out from the position so it never moves.
          const vary = (i * 7 + row * 5 + col * 3 + side * 4) % 6;
          const w = lot - 5 - (vary % 3);
          const h = 20 + vary;
          const x = left + i * lot + (lot - w) / 2;
          const y = side === 0 ? top + 7 : bottom - 7 - h;
          list.push({
            id: \`\${row}-\${col}-\${side}-\${i}\`,
            x,
            y,
            w,
            h,
            isServed: distanceTo(truck.path, x + w / 2, ALLEYS[row]) <= truck.driven,
          });
        }
      }
    }
  }
  return list;
}
const HOUSES = buildHouses();

// ============= PROBLEMS =============

type ProblemKind = 'blocked' | 'missed' | 'notOut' | 'overfull' | 'wrong' | 'broken';

interface Problem {
  id: string;
  kind: ProblemKind;
  title: string;
  place: string;
  time: string;
  note: string;
  truckId: number;
  houses: string[];
  /** Alley spot a truck has to reach. */
  at: Point;
  /** Avenue it must come in from, when the alley is shut at the other end. */
  entry?: number;
  /** What the notice says, when the resident has to do something. */
  notice?: string;
}

const row = (r: number, c: number, side: number, from: number, to: number) =>
  Array.from({length: to - from + 1}, (_, i) => \`\${r}-\${c}-\${side}-\${from + i}\`);

const PROBLEMS: Problem[] = [
  {
    id: 'alley',
    kind: 'blocked',
    title: 'Moving van blocks the alley',
    place: 'Behind 2nd Street',
    time: '11:48',
    note: 'Eight homes were skipped. The movers say the van leaves at 2:00.',
    truckId: 41,
    houses: [...row(2, 4, 0, 0, 3), ...row(2, 4, 1, 0, 3)],
    at: [872, 404],
    entry: 802,
  },
  {
    id: 'fence',
    kind: 'missed',
    title: 'Carts behind a work fence',
    place: '512 to 520 Birch',
    time: '10:20',
    note: 'The crew has opened the fence. Three carts are at the alley now.',
    truckId: 58,
    houses: row(3, 2, 1, 4, 6),
    at: [517, 556],
  },
  {
    id: 'missed',
    kind: 'missed',
    title: 'Missed pickup',
    place: '118 Elm',
    time: '9:12',
    note: 'The resident sent a photo of the cart at the alley at 6:30.',
    truckId: 12,
    houses: row(0, 1, 0, 6, 6),
    at: [332, 100],
  },
  {
    id: 'overfull',
    kind: 'overfull',
    title: 'Too full to close',
    place: '161 Cedar',
    time: '10:05',
    note: 'Three bags are stacked beside the cart. This is the third time.',
    truckId: 12,
    houses: row(0, 3, 1, 7, 7),
    at: [735, 100],
    notice: 'extra bags cost $6 each',
  },
  {
    id: 'wrong',
    kind: 'wrong',
    title: 'Garden hose in recycling',
    place: '30 3rd Street',
    time: '11:31',
    note: 'The hose would jam the sorting line. The rest of the cart is fine.',
    truckId: 27,
    houses: row(2, 0, 0, 5, 5),
    at: [132, 404],
    notice: 'what goes in recycling',
  },
  {
    id: 'notOut',
    kind: 'notOut',
    title: 'Cart was not out',
    place: '9 1st Street',
    time: '10:52',
    note: 'The alley was empty when the truck passed.',
    truckId: 27,
    houses: row(1, 0, 1, 2, 2),
    at: [82, 252],
    notice: 'carts go out by 6 AM',
  },
  {
    id: 'broken',
    kind: 'broken',
    title: 'Cart has lost a wheel',
    place: '240 Walnut',
    time: '11:16',
    note: 'It tips over on the lift. A new cart can go out with the pickup.',
    truckId: 41,
    houses: row(1, 4, 0, 4, 4),
    at: [898, 252],
  },
];
const PROBLEM = new Map(PROBLEMS.map(problem => [problem.id, problem]));

// ============= DETOURS =============

interface Detour {
  truckId: number;
  minutes: number;
  path: Point[];
}

/** Shortest way off the rest of the route to the problem, along the streets. */
function detourOf(truck: Truck, problem: Problem): Detour {
  const {ahead} = splitPath(truck.path, truck.driven);
  const [px, py] = problem.at;
  const alleyRow = ALLEYS.indexOf(py);
  const entries =
    problem.entry != null
      ? [problem.entry]
      : [Math.max(...AVENUES.filter(x => x < px)), Math.min(...AVENUES.filter(x => x > px))];
  let best: Point[] = [];
  let bestLength = Infinity;
  for (const start of ahead) {
    for (const entry of entries) {
      const street =
        start[1] === py ? py : start[1] > py ? STREETS[alleyRow + 1] : STREETS[alleyRow];
      const path: Point[] = [start, [start[0], street], [entry, street], [entry, py], [px, py]];
      const length = pathLength(path);
      if (length < bestLength) {
        bestLength = length;
        best = path;
      }
    }
  }
  const minutes = Math.round((bestLength * 2) / DRIVE_PACE + problem.houses.length * 0.75 + 1);
  return {truckId: truck.id, minutes, path: best};
}

type Outcome = {kind: 'truck'; detour: Detour} | {kind: 'tomorrow'} | {kind: 'notice'};

function outcomeText(outcome: Outcome): string {
  if (outcome.kind === 'truck') return \`Truck \${outcome.detour.truckId} goes back\`;
  return outcome.kind === 'tomorrow' ? 'Pickup tomorrow' : 'Notice left';
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour > 12 ? hour - 12 : hour}:\${String(minutes % 60).padStart(2, '0')}\`;
}
const toPath = (points: Point[]) => points.map((point, i) => \`\${i === 0 ? 'M' : 'L'}\${point[0]} \${point[1]}\`).join('');

// ============= STYLES =============

const PALETTE = {
  '--wr-brand': 'light-dark(#4C6B1F, #B5D268)',
  '--wr-on-brand': 'light-dark(#FFFFFF, #1C2906)',
  '--wr-select': 'light-dark(#EEF3E2, #2A331A)',
  '--wr-bad': 'light-dark(#C4311F, #FF8D7B)',
  '--wr-bad-soft': 'light-dark(#FBE3DE, #4A251F)',
  '--wr-on-bad': 'light-dark(#FFFFFF, #3A0B04)',
  '--wr-later': 'light-dark(#B27A08, #EDBE55)',
  '--wr-ground': 'light-dark(#E3E8DC, #15180F)',
  '--wr-block': 'light-dark(#F1F4EC, #1E2217)',
  '--wr-street': 'light-dark(#FFFFFF, #2B3023)',
  '--wr-alley': 'light-dark(#DDE3D4, #2B3023)',
  '--wr-todo': 'light-dark(#C6CDBC, #4A5140)',
  '--wr-done': 'light-dark(#8FB05B, #7C9A45)',
  '--wr-park': 'light-dark(#C5DDB8, #243A20)',
  '--wr-tree': 'light-dark(#9EC48D, #35552D)',
  '--wr-name': 'light-dark(#66705A, #99A28C)',
  '--wr-ink': 'light-dark(#1D2316, #F3F6EC)',
  '--wr-on-ink': 'light-dark(#FFFFFF, #171B10)',
  '--wr-detour': 'light-dark(#1F5FD0, #86B4FF)',
} as CSSProperties;

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', color: 'var(--color-text-primary)'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  spring: {flex: 1},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  bad: {color: 'var(--wr-bad)', fontWeight: 600},
  progress: {display: {default: 'block', [PHONE]: 'none'}, width: 160, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--color-track)'},
  progressFill: {height: '100%', backgroundColor: 'var(--wr-brand)', transitionProperty: 'width', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},

  // ---- map ----
  main: {display: 'flex', flexDirection: 'column', height: {default: '100%', [NARROW]: 'auto'}, minHeight: 0},
  map: {
    flex: {default: 1, [NARROW]: 'none'},
    minHeight: 0,
    backgroundColor: 'var(--wr-ground)',
    display: 'flex',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  svg: {display: 'block', overflow: 'visible', width: '100%', height: {default: '100%', [NARROW]: 'auto'}, maxHeight: {default: 'none', [NARROW]: 620}},
  mapText: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    fontWeight: 600,
    fill: 'var(--wr-name)',
    display: {default: 'inline', [PHONE]: 'none'},
  },
  house: {transitionProperty: 'fill', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  routeDone: {fill: 'none', stroke: 'var(--wr-brand)', strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round'},
  routeAhead: {fill: 'none', stroke: 'var(--wr-brand)', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round', strokeDasharray: '1 8'},
  detourCase: {fill: 'none', stroke: 'var(--wr-street)', strokeWidth: 11, strokeLinejoin: 'round', strokeLinecap: 'round'},
  detour: {fill: 'none', stroke: 'var(--wr-detour)', strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round'},
  pin: {cursor: 'pointer', outline: 'none'},
  pinRing: {
    fill: 'none',
    strokeWidth: 3,
    stroke: {default: 'transparent', ':is(g:focus-visible > *)': 'var(--color-accent)'},
  },
  truckText: {fontFamily: 'var(--font-family-body)', fontSize: 13, fontWeight: 600, fill: 'var(--wr-on-ink)'},

  // ---- trucks ----
  trucks: {
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
    paddingInline: 'var(--spacing-2)',
  },
  truck: {padding: 'var(--spacing-3)', minWidth: 0},
  truckTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  lane: {position: 'relative', height: 8, borderRadius: 4, marginBlock: '8px 6px', backgroundColor: 'var(--color-track)'},
  laneFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 4, backgroundColor: 'var(--wr-brand)', transitionProperty: 'width', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  laneExtra: {position: 'absolute', insetBlock: 0, borderRadius: 4, backgroundColor: 'var(--wr-detour)'},
  laneExtraLate: {backgroundColor: 'var(--wr-bad)'},
  laneCutoff: {position: 'absolute', insetBlock: -4, width: 2, backgroundColor: 'var(--color-text-primary)'},

  laneKey: {position: 'relative'},
  laneCutoffText: {position: 'absolute', transform: 'translateX(-50%)', fontVariantNumeric: 'tabular-nums'},

  // ---- panel ----
  side: {display: 'flex', flexDirection: 'column', height: {default: '100%', [NARROW]: 'auto'}, minHeight: 0},
  sideTop: {padding: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-3)', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', flexShrink: 0},
  verdict: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em'},
  list: {flex: 1, minHeight: 0, overflowY: {default: 'auto', [NARROW]: 'visible'}},
  item: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  itemOn: {backgroundColor: 'var(--color-background-surface)'},
  row: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    width: '100%',
    minHeight: 68,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 10,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowPlain: {cursor: 'default', backgroundColor: 'transparent'},
  tile: {display: 'inline-flex', width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: 'var(--wr-bad-soft)', color: 'var(--wr-bad)'},
  tileOn: {backgroundColor: 'var(--wr-bad)', color: 'var(--wr-on-bad)'},
  tileDone: {backgroundColor: 'var(--wr-select)', color: 'var(--wr-brand)'},
  rowTitle: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  rowMeta: {display: 'block', fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  open: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', paddingInline: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-4)'},
  prose: {margin: 0, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  choices: {display: 'flex', flexDirection: 'column', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: 'var(--radius-element)', overflow: 'hidden'},
  choice: {
    display: 'grid',
    gridTemplateColumns: '18px 76px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 44,
    paddingInline: 12,
    paddingBlock: 0,
    borderWidth: 0,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  choiceOn: {backgroundColor: 'var(--wr-select)'},
  choiceOff: {cursor: 'not-allowed', color: 'var(--color-text-secondary)', backgroundColor: 'transparent'},
  radio: {width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-text-secondary)'},
  radioOn: {borderWidth: 6, borderColor: 'var(--wr-brand)'},
  radioOff: {borderColor: 'var(--color-border-emphasized)'},
  actions: {display: 'flex', gap: 'var(--spacing-2)'},
  grow: {flex: 1, minWidth: 0},
});

// ============= GLYPHS =============

/** One cart, drawn the way each problem leaves it. 24 by 24. */
function CartGlyph({kind}: {kind: ProblemKind}) {
  if (kind === 'blocked') {
    return (
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.5 7.5h17v6h-17ZM7 13.5V20M17 13.5V20M7 7.5V5M17 7.5V5" />
        <path d="M6 13.5l4-6M11.5 13.5l4-6M17 13.5l3.2-4.8" />
      </g>
    );
  }
  return (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={kind === 'broken' ? 'rotate(-14 12 14)' : undefined}>
      <path d="M6 8.5h12l-1.2 11H7.2Z" strokeDasharray={kind === 'notOut' ? '2.4 3' : undefined} />
      {kind === 'overfull' ? (
        <>
          <path d="M4.5 8.5L15.5 2.5" />
          <path d="M9 8.2c.4-2 5.6-3 7.4.1" />
        </>
      ) : (
        <path d="M4.5 8.5h15M9.5 8V6h5v2" strokeDasharray={kind === 'notOut' ? '2.4 3' : undefined} />
      )}
      {kind !== 'broken' && kind !== 'notOut' && <circle cx="15.5" cy="20.3" r="1.7" fill="currentColor" stroke="none" />}
      {kind === 'wrong' && <path d="M10 12l4 4M14 12l-4 4" />}
      {kind === 'broken' && <path d="M13 9l-2 3.2 2.6 1.6-2 3.4" />}
      {kind === 'missed' && <path d="M12 11.5v3M12 17v.1" />}
    </g>
  );
}

function Glyph({kind}: {kind: ProblemKind}) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <CartGlyph kind={kind} />
    </svg>
  );
}

// ============= MAP =============

const TREES: Point[] = [
  [446, 366], [470, 380], [452, 398], [478, 420], [448, 440], [512, 362], [548, 372], [556, 400], [540, 436], [512, 444], [494, 398],
];

function Ground() {
  return (
    <g>
      {/* Streets run past the drawing so the map fills any pane. */}
      <path
        d={AVENUES.map(x => \`M\${x} -600V1400\`).join('') + STREETS.map(y => \`M-900 \${y}H1900\`).join('')}
        stroke="var(--wr-street)"
        strokeWidth="22"
      />
      {BLOCK_Y.map((rowEdges, r) =>
        BLOCK_X.map((colEdges, c) => {
          const name = LANDMARKS[\`\${r}-\${c}\`];
          const width = colEdges[1] - colEdges[0];
          const isPark = r === 2 && c === 2;
          return (
            <g key={\`\${r}-\${c}\`}>
              <rect
                x={colEdges[0]}
                y={rowEdges[0]}
                width={width}
                height={120}
                rx="8"
                fill={isPark ? 'var(--wr-park)' : 'var(--wr-block)'}
              />
              {name == null && (
                <rect x={colEdges[0] - 6} y={ALLEYS[r] - 7} width={width + 12} height="14" fill="var(--wr-alley)" />
              )}
            </g>
          );
        }),
      )}
      {TREES.map(tree => (
        <circle key={tree.join()} cx={tree[0]} cy={tree[1]} r="9" fill="var(--wr-tree)" />
      ))}
      {/* School and depot footprints. */}
      <g fill="var(--wr-todo)">
        <path d="M838 58h60v28h40v42h-40v16h-60Z" />
        <path d="M58 668h74v26H58ZM58 706h74v26H58Z" />
      </g>
      {AVENUES.map((x, i) =>
        AVENUE_NAMES[i] === '' ? null : (
          <text key={x} transform={\`translate(\${x + 5} 64) rotate(-90)\`} textAnchor="middle" {...stylex.props(s.mapText)}>
            {AVENUE_NAMES[i]}
          </text>
        ),
      )}
      {STREETS.map((y, i) =>
        STREET_NAMES[i] === '' ? null : (
          <text key={y} x="694" y={y + 5} textAnchor="middle" {...stylex.props(s.mapText)}>
            {STREET_NAMES[i]}
          </text>
        ),
      )}
      <text x="499" y="410" textAnchor="middle" {...stylex.props(s.mapText)}>Ashby Park</text>
      <text x="889" y="118" textAnchor="middle" {...stylex.props(s.mapText)}>School</text>
      <text x="115" y="756" textAnchor="middle" {...stylex.props(s.mapText)}>Depot</text>
    </g>
  );
}

function RouteMap({outcomes, openId, preview, isPhone, onOpen}: {
  outcomes: Record<string, Outcome>;
  openId: string | null;
  preview: Detour | null;
  isPhone: boolean;
  onOpen: (id: string) => void;
}) {
  const troubled = new Map(PROBLEMS.flatMap(problem => problem.houses.map((id): [string, Problem] => [id, problem])));
  const sent = Object.values(outcomes).flatMap(outcome => (outcome.kind === 'truck' ? [outcome.detour] : []));
  const lines = preview == null ? sent : [...sent, preview];
  const scale = isPhone ? 1.9 : 1;
  const openFirst = [...PROBLEMS].sort((a, b) => Number(a.id === openId) - Number(b.id === openId));

  const fillOf = (house: House): string => {
    const problem = troubled.get(house.id);
    if (problem == null) return house.isServed ? 'var(--wr-done)' : 'var(--wr-todo)';
    const outcome = outcomes[problem.id];
    if (outcome == null) return 'var(--wr-bad)';
    return outcome.kind === 'truck' ? 'var(--wr-detour)' : 'var(--wr-later)';
  };

  return (
    <div {...stylex.props(s.map)}>
      <svg viewBox={\`0 0 \${MAP_W} \${MAP_H}\`} role="group" aria-label="Neighborhood route map" {...stylex.props(s.svg)}>
        <Ground />
        {TRUCKS.map(truck => {
          const {done, here, ahead} = splitPath(truck.path, truck.driven);
          return (
            <g key={truck.id}>
              <path d={toPath([here, ...ahead])} {...stylex.props(s.routeAhead)} />
              <path d={toPath(done)} {...stylex.props(s.routeDone)} />
            </g>
          );
        })}
        {HOUSES.map(house => (
          <rect
            key={house.id}
            x={house.x}
            y={house.y}
            width={house.w}
            height={house.h}
            rx="2"
            fill={fillOf(house)}
            {...stylex.props(s.house)}
          />
        ))}
        {lines.map(line => (
          <g key={\`\${line.truckId}-\${line.path[line.path.length - 1].join()}\`}>
            <path d={toPath(line.path)} {...stylex.props(s.detourCase)} />
            <path d={toPath(line.path)} {...stylex.props(s.detour)} />
          </g>
        ))}
        {TRUCKS.map(truck => {
          const {here} = splitPath(truck.path, truck.driven);
          return (
            <g key={truck.id} transform={\`translate(\${here[0]} \${here[1]}) scale(\${isPhone ? 1.6 : 1})\`}>
              <title>{\`Truck \${truck.id}, \${truck.driver}\`}</title>
              <rect x="-27" y="-13" width="54" height="26" rx="8" fill="var(--wr-ink)" stroke="var(--wr-street)" strokeWidth="2.5" />
              <path
                d="M-20 -5h10V5h-10ZM-9 -2h3.6L-3 1.4V5H-9Z"
                fill="var(--wr-on-ink)"
              />
              <text x="12" y="4.8" textAnchor="middle" {...stylex.props(s.truckText)}>{truck.id}</text>
            </g>
          );
        })}
        {openFirst.map(problem => {
          if (outcomes[problem.id] != null) return null;
          const isOpen = problem.id === openId;
          return (
            <g
              key={problem.id}
              role="button"
              tabIndex={0}
              aria-label={\`\${problem.title}, \${problem.place}\`}
              aria-pressed={isOpen}
              transform={\`translate(\${problem.at[0]} \${problem.at[1]}) scale(\${scale})\`}
              onClick={() => onOpen(problem.id)}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onOpen(problem.id);
                }
              }}
              {...stylex.props(s.pin)}>
              <rect x="-22" y="-22" width="44" height="44" rx="14" {...stylex.props(s.pinRing)} />
              <rect
                x="-17"
                y="-17"
                width="34"
                height="34"
                rx="11"
                fill={isOpen ? 'var(--wr-bad)' : 'var(--color-background-popover)'}
                stroke={isOpen ? 'var(--color-background-popover)' : 'var(--wr-bad)'}
                strokeWidth={isOpen ? 3 : 2}
              />
              <g transform="translate(-12 -12)" color={isOpen ? 'var(--wr-on-bad)' : 'var(--wr-bad)'}>
                <CartGlyph kind={problem.kind} />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ============= TRUCKS =============

const LANE_END = 1020;
const laneAt = (minutes: number) => ((Math.min(LANE_END, minutes) - NOW) / (LANE_END - NOW)) * 100;

function TruckStrip({finishOf, preview}: {finishOf: (id: number) => number; preview: Detour | null}) {
  return (
    <section aria-label="Trucks" {...stylex.props(s.trucks)}>
      {TRUCKS.map(truck => {
        const finish = finishOf(truck.id);
        const extra = preview?.truckId === truck.id ? preview.minutes : 0;
        const isLate = finish + extra > CUTOFF;
        return (
          <div key={truck.id} {...stylex.props(s.truck)}>
            <div {...stylex.props(s.truckTop)}>
              Truck {truck.id}
              <span {...stylex.props(s.num, isLate && s.bad)}>{clock(finish + extra)}</span>
            </div>
            <div aria-hidden="true" {...stylex.props(s.lane)}>
              <span style={{width: \`\${laneAt(finish)}%\`}} {...stylex.props(s.laneFill)} />
              {extra > 0 && (
                <span
                  style={{left: \`\${laneAt(finish)}%\`, width: \`\${laneAt(finish + extra) - laneAt(finish)}%\`}}
                  {...stylex.props(s.laneExtra, isLate && s.laneExtraLate)}
                />
              )}
              <span style={{left: \`\${laneAt(CUTOFF)}%\`}} {...stylex.props(s.laneCutoff)} />
            </div>
            <p {...stylex.props(s.note, s.laneKey, isLate && s.bad)}>
              {isLate ? \`\${finish + extra - CUTOFF} min past 4:30\` : truck.isFull ? 'Full, then depot' : truck.driver}
              {!isLate && (
                <span style={{left: \`\${laneAt(CUTOFF)}%\`}} {...stylex.props(s.laneCutoffText)}>
                  {clock(CUTOFF)}
                </span>
              )}
            </p>
          </div>
        );
      })}
    </section>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--wr-brand)" />
      <g fill="none" stroke="var(--wr-on-brand)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 11h12l-1.2 10.5H9.2ZM6.5 11h15M11.5 10.5V8h5v2.5" />
        <path d="M11.6 16.2l1.9 1.9 3.2-3.6" />
      </g>
    </svg>
  );
}

export default function WasteRouteExceptionBoard() {
  const isStacked = useMediaQuery('(max-width: 1099px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [openId, setOpenId] = useState<string | null>('alley');
  const [pickedTruck, setPickedTruck] = useState<number | null>(null);
  const [tab, setTab] = useState('open');

  const openProblems = PROBLEMS.filter(problem => outcomes[problem.id] == null);
  const sorted = PROBLEMS.filter(problem => outcomes[problem.id] != null);
  const current = openId == null || outcomes[openId] != null ? undefined : PROBLEM.get(openId);

  const finishOf = (id: number): number =>
    Object.values(outcomes).reduce(
      (total, outcome) =>
        outcome.kind === 'truck' && outcome.detour.truckId === id ? total + outcome.detour.minutes : total,
      FINISH.get(id) ?? NOW,
    );

  const detours = useMemo(
    () => (current == null ? [] : TRUCKS.map(truck => detourOf(truck, current))),
    [current],
  );
  const able = detours
    .filter(detour => TRUCK.get(detour.truckId)?.isFull !== true)
    .sort((a, b) => a.minutes - b.minutes);
  const fits = able.filter(detour => finishOf(detour.truckId) + detour.minutes <= CUTOFF);
  const chosen = able.find(detour => detour.truckId === pickedTruck) ?? fits[0] ?? able[0] ?? null;

  const homes = HOUSES.length;
  // A truck that is on its way back has not collected anything yet.
  const skipped = PROBLEMS.reduce((total, problem) => total + problem.houses.length, 0);
  const done = HOUSES.filter(house => house.isServed).length - skipped;

  const openProblem = (id: string) => {
    setOpenId(id === openId ? null : id);
    setPickedTruck(null);
    setTab('open');
  };
  const settle = (problem: Problem, outcome: Outcome) => {
    setOutcomes(list => ({...list, [problem.id]: outcome}));
    const next = openProblems.find(item => item !== problem);
    setOpenId(next?.id ?? null);
    setPickedTruck(null);
  };
  const undo = (id: string) => {
    setOutcomes(list => Object.fromEntries(Object.entries(list).filter(entry => entry[0] !== id)));
    setOpenId(id);
    setPickedTruck(null);
    setTab('open');
  };

  const choices = (problem: Problem) => (
    <div {...stylex.props(s.open)}>
      <p {...stylex.props(s.prose)}>{problem.note}</p>
      <div role="radiogroup" aria-label="Truck to send" {...stylex.props(s.choices)}>
        {detours.map(detour => {
          const truck = TRUCK.get(detour.truckId);
          const isFull = truck?.isFull === true;
          const finish = finishOf(detour.truckId) + detour.minutes;
          const isOn = chosen === detour;
          const isLate = finish > CUTOFF;
          return (
            <button
              key={detour.truckId}
              type="button"
              role="radio"
              aria-checked={isOn}
              disabled={isFull}
              onClick={() => setPickedTruck(detour.truckId)}
              {...stylex.props(s.choice, isOn && s.choiceOn, isFull && s.choiceOff)}>
              <span {...stylex.props(s.radio, isOn && s.radioOn, isFull && s.radioOff)} />
              <span style={{fontWeight: 600}}>Truck {detour.truckId}</span>
              <span {...stylex.props(s.note, s.num)}>{isFull ? 'Full' : \`\${detour.minutes} min more\`}</span>
              {!isFull && (
                <span {...stylex.props(s.num, isLate && s.bad)}>
                  {isLate ? \`\${finish - CUTOFF} min late\` : \`Done \${clock(finish)}\`}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {chosen != null && (
        <Button
          variant="primary"
          size="lg"
          width="100%"
          label={\`Send truck \${chosen.truckId} back\`}
          onClick={() => settle(problem, {kind: 'truck', detour: chosen})}
        />
      )}
      <div {...stylex.props(s.actions)}>
        <Button
          variant="secondary"
          label="Pick up tomorrow"
          xstyle={s.grow}
          onClick={() => settle(problem, {kind: 'tomorrow'})}
        />
        {problem.notice != null && (
          <Button
            variant="secondary"
            label="Leave a notice"
            tooltip={\`It says \${problem.notice}\`}
            xstyle={s.grow}
            onClick={() => settle(problem, {kind: 'notice'})}
          />
        )}
      </div>
    </div>
  );

  const panel = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideTop)}>
        <h2 aria-live="polite" {...stylex.props(s.verdict)}>
          {openProblems.length === 0
            ? 'Everything is sorted'
            : \`\${openProblems.length} \${openProblems.length === 1 ? 'problem' : 'problems'} to sort\`}
        </h2>
        <SegmentedControl label="Which problems" size="sm" layout="fill" value={tab} onChange={setTab}>
          <SegmentedControlItem value="open" label={\`To sort \${openProblems.length}\`} />
          <SegmentedControlItem value="sorted" label={\`Sorted \${sorted.length}\`} />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.list)}>
        {tab === 'open' &&
          openProblems.map(problem => {
            const isOpen = problem === current;
            return (
              <div key={problem.id} {...stylex.props(s.item, isOpen && s.itemOn)}>
                <button type="button" aria-expanded={isOpen} onClick={() => openProblem(problem.id)} {...stylex.props(s.row)}>
                  <span {...stylex.props(s.tile, isOpen && s.tileOn)}>
                    <Glyph kind={problem.kind} />
                  </span>
                  <span>
                    <span {...stylex.props(s.rowTitle)}>{problem.title}</span>
                    <span {...stylex.props(s.rowMeta)}>
                      {problem.place}, {problem.time}
                    </span>
                  </span>
                  <span {...stylex.props(s.note, s.num)}>
                    {problem.houses.length > 1 ? \`\${problem.houses.length} homes\` : '1 home'}
                  </span>
                </button>
                {isOpen && choices(problem)}
              </div>
            );
          })}
        {tab === 'sorted' &&
          sorted.map(problem => (
            <div key={problem.id} {...stylex.props(s.item)}>
              <div {...stylex.props(s.row, s.rowPlain)}>
                <span {...stylex.props(s.tile, s.tileDone)}>
                  <Glyph kind={problem.kind} />
                </span>
                <span>
                  <span {...stylex.props(s.rowTitle)}>{problem.title}</span>
                  <span {...stylex.props(s.rowMeta)}>{outcomeText(outcomes[problem.id])}</span>
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  label={\`Undo \${problem.title}\`}
                  onClick={() => undo(problem.id)}>
                  Undo
                </Button>
              </div>
            </div>
          ))}
        {(tab === 'open' ? openProblems : sorted).length === 0 && (
          <div style={{padding: '48px 24px'}}>
            <EmptyState
              isCompact
              title={tab === 'open' ? 'No problems left' : 'Nothing sorted yet'}
              description={
                tab === 'open'
                  ? 'Every skipped home has a plan.'
                  : 'Problems you sort move here, where you can undo them.'
              }
            />
          </div>
        )}
      </div>
    </div>
  );

  const main = (
    <>
      <RouteMap
        outcomes={outcomes}
        openId={current?.id ?? null}
        preview={current == null ? null : chosen}
        isPhone={isPhone}
        onOpen={openProblem}
      />
      <TruckStrip finishOf={finishOf} preview={current == null ? null : chosen} />
    </>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <Heading level={4} accessibilityLevel={1} maxLines={1}>
                {isPhone ? 'Thursday' : 'Thursday collection'}
              </Heading>
              <span {...stylex.props(s.spring)} />
              <div aria-hidden="true" {...stylex.props(s.progress)}>
                <div style={{width: \`\${(done / homes) * 100}%\`}} {...stylex.props(s.progressFill)} />
              </div>
              <span {...stylex.props(s.note, s.num)}>
                <span {...stylex.props(s.strong)}>{done}</span> of {homes} homes, 1:05 PM
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={isStacked}>
            <div {...stylex.props(s.main)}>
              {main}
              {isStacked && panel}
            </div>
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel width={408} padding={0} hasDivider isScrollable={false} label="Problems">
              {panel}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};