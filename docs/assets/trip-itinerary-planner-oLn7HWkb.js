var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Trip Itinerary Planner — five days in Lisbon as a timed list beside a drawn
 * map. Order, stay length, and start time decide every arrival after them.
 *
 * Frame: LayoutPanel start 496: trip, day picker, the day’s stops with the
 * travel between them, and saved places | LayoutContent: the map, framed on
 * the chosen day, with numbered stops and the route.
 *
 * Travel is worked out from the places themselves: short legs are walked,
 * longer ones take a tram or the metro, and crossing the river takes the
 * ferry. Reordering changes the route, the minutes, and the arrivals, and a
 * stop reached after closing says so. "Shorter order" tries every order that
 * keeps the first and last stops in place.
 *
 * Responsive contract:
 * - >=1000px: plan and map side by side.
 * - 760 to 999px: the plan narrows to 400.
 * - <760px: the map is a band above the plan, and both stay on screen.
 *
 * Container policy: an open list and a full-bleed map. No cards.
 *
 * Fixture policy: fixed dates, places, and prices. The map is drawn from fixed
 * coordinates. No clocks, randomness, tiles, or images.
 */

import {useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BedDoubleIcon,
  FootprintsIcon,
  GripVerticalIcon,
  LandmarkIcon,
  LocateFixedIcon,
  MinusIcon,
  PlusIcon,
  RouteIcon,
  ShipIcon,
  ShoppingBagIcon,
  SunsetIcon,
  Trash2Icon,
  TrainFrontIcon,
  TramFrontIcon,
  UtensilsIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= PLACES =============

type Point = readonly [x: number, y: number];
type Kind = 'stay' | 'food' | 'sight' | 'view' | 'shop';
const KIND_ICON: Record<Kind, LucideIcon> = {
  stay: BedDoubleIcon,
  food: UtensilsIcon,
  sight: LandmarkIcon,
  view: SunsetIcon,
  shop: ShoppingBagIcon,
};
const at = (hour: number, minute = 0) => hour * 60 + minute;

interface Place {
  id: string;
  name: string;
  kind: Kind;
  /** Kilometers east and south of the map’s corner. */
  spot: Point;
  stay: number;
  euros: number;
  hours?: readonly [open: number, close: number];
  isAcross?: boolean;
}
const place = (id: string, name: string, kind: Kind, spot: Point, stay: number, euros = 0, hours?: readonly [number, number], isAcross = false): Place => ({
  id, name, kind, spot, stay, euros, hours, isAcross,
});
const PLACES: Place[] = [
  place('hotel', 'Casa do Jasmim', 'stay', [7.05, 3.0], 30),
  place('alcantara', 'São Pedro viewpoint', 'view', [6.58, 2.72], 45),
  place('timeout', 'Time Out Market', 'food', [6.44, 3.7], 90, 24, [at(10), at(24)]),
  place('castle', 'São Jorge Castle', 'sight', [7.52, 2.88], 90, 15, [at(9), at(21)]),
  place('luzia', 'Santa Luzia viewpoint', 'view', [7.76, 3.16], 30),
  place('sal', 'Taberna Sal Grosso', 'food', [8.32, 2.96], 75, 28, [at(12), at(23)]),
  place('tiles', 'National Tile Museum', 'sight', [9.18, 1.72], 90, 8, [at(10), at(18)]),
  place('ramiro', 'Cervejaria Ramiro', 'food', [7.32, 2.12], 90, 55, [at(12), at(24)]),
  place('pasteis', 'Pastéis de Belém', 'food', [1.62, 4.74], 40, 9, [at(8), at(21)]),
  place('monastery', 'Jerónimos Monastery', 'sight', [1.24, 4.62], 75, 18, [at(9, 30), at(18)]),
  place('tower', 'Belém Tower', 'sight', [0.35, 5.32], 45, 9, [at(9, 30), at(18)]),
  place('maat', 'MAAT museum', 'sight', [2.32, 4.86], 75, 11, [at(10), at(19)]),
  place('lx', 'LX Factory', 'shop', [3.52, 4.12], 90, 25, [at(10), at(23)]),
  place('gulbenkian', 'Gulbenkian Museum', 'sight', [5.73, 0.29], 120, 14, [at(10), at(18)]),
  place('estrela', 'Estrela Garden', 'view', [5.24, 2.78], 45),
  place('ponto', 'Ponto Final', 'food', [5.9, 6.42], 110, 40, [at(12), at(23)], true),
  place('ladra', 'Feira da Ladra market', 'shop', [8.24, 2.64], 60, 20, [at(9), at(18)]),
  place('justa', 'Santa Justa Lift', 'sight', [6.98, 3.2], 25, 6, [at(7, 30), at(23)]),
  place('comercio', 'Praça do Comércio', 'view', [7.24, 3.66], 30),
  place('graca', 'Graça viewpoint', 'view', [7.86, 2.5], 30),
  place('vida', 'A Vida Portuguesa', 'shop', [6.86, 3.4], 40, 30, [at(10), at(20)]),
];
const BY_ID = new Map(PLACES.map(item => [item.id, item]));
const placeOf = (id: string) => BY_ID.get(id) ?? PLACES[0];

interface Stop {
  id: string;
  stay: number;
}
interface Day {
  weekday: string;
  date: number;
  title: string;
  start: number;
  stops: Stop[];
}
const stops = (...ids: string[]): Stop[] => ids.map(id => ({id, stay: placeOf(id).stay}));
const DAYS: Day[] = [
  {weekday: 'Mon', date: 14, title: 'Land and look around', start: at(15), stops: stops('hotel', 'alcantara', 'timeout')},
  {weekday: 'Tue', date: 15, title: 'Alfama and the tile museum', start: at(9, 30), stops: stops('castle', 'tiles', 'luzia', 'sal', 'ramiro')},
  {weekday: 'Wed', date: 16, title: 'Belém by the river', start: at(9), stops: stops('pasteis', 'monastery', 'tower', 'maat', 'lx')},
  {weekday: 'Thu', date: 17, title: 'Gardens, then across the water', start: at(10), stops: stops('gulbenkian', 'estrela', 'ponto')},
  {weekday: 'Fri', date: 18, title: 'Nothing planned', start: at(10), stops: []},
];

// ============= TRAVEL =============

interface Leg {
  mode: 'walk' | 'tram' | 'metro' | 'ferry';
  name: string;
  minutes: number;
  km: number;
}
function legOf(from: Place, to: Place): Leg {
  const km = Math.hypot(from.spot[0] - to.spot[0], from.spot[1] - to.spot[1]) * 1.3;
  if (from.isAcross !== to.isAcross) return {mode: 'ferry', name: 'Ferry from Cais do Sodré', minutes: Math.round(20 + km * 4), km: 0.6};
  const walk = Math.max(3, Math.round((km / 4.7) * 60));
  if (walk <= 22) return {mode: 'walk', name: 'Walk', minutes: walk, km};
  const minutes = Math.round(8 + (km / 15) * 60);
  if (Math.min(from.spot[1], to.spot[1]) < 1) return {mode: 'metro', name: 'Metro, blue line', minutes, km: 0.5};
  if (Math.min(from.spot[0], to.spot[0]) < 5) return {mode: 'tram', name: 'Tram 15', minutes, km: 0.4};
  return {mode: 'tram', name: Math.max(from.spot[0], to.spot[0]) > 8.8 ? 'Bus 794' : 'Tram 28', minutes, km: 0.4};
}
const LEG_ICON: Record<Leg['mode'], LucideIcon> = {walk: FootprintsIcon, tram: TramFrontIcon, metro: TrainFrontIcon, ferry: ShipIcon};

interface Visit {
  stop: Stop;
  place: Place;
  leg: Leg | null;
  arrive: number;
  begin: number;
  leave: number;
  problem: string | null;
}
function schedule(day: Day, list: Stop[] = day.stops): Visit[] {
  let time = day.start;
  return list.map((stop, index) => {
    const here = placeOf(stop.id);
    const leg = index === 0 ? null : legOf(placeOf(list[index - 1].id), here);
    const arrive = time + (leg?.minutes ?? 0);
    const begin = here.hours ? Math.max(arrive, here.hours[0]) : arrive;
    const leave = begin + stop.stay;
    time = leave;
    let problem: string | null = null;
    if (here.hours && arrive >= here.hours[1]) problem = \`Closed. It shuts at \${clock(here.hours[1])}\`;
    else if (here.hours && leave > here.hours[1]) problem = \`Closes at \${clock(here.hours[1])}, before you finish\`;
    else if (begin > arrive) problem = \`Opens at \${clock(begin)}, a \${span(begin - arrive)} wait\`;
    return {stop, place: here, leg, arrive, begin, leave, problem};
  });
}
const travelOf = (list: Stop[]) =>
  list.reduce((sum, stop, index) => (index === 0 ? 0 : sum + legOf(placeOf(list[index - 1].id), placeOf(stop.id)).minutes), 0);

/** Every order that keeps the first and last stops, shortest travel first. */
function shorterOrder(day: Day): {list: Stop[]; saves: number} | null {
  const {stops: list} = day;
  if (list.length < 4) return null;
  const isLate = (order: Stop[]) => schedule(day, order).some(visit => visit.problem !== null && !visit.problem.startsWith('Opens'));
  const wasLate = isLate(list);
  let best = list;
  let bestTime = travelOf(list);
  const visit = (chosen: Stop[], rest: Stop[]) => {
    if (rest.length === 0) {
      const order = [list[0], ...chosen, list[list.length - 1]];
      const time = travelOf(order);
      if (time < bestTime && (wasLate || !isLate(order))) {
        best = order;
        bestTime = time;
      }
      return;
    }
    rest.forEach((stop, index) => visit([...chosen, stop], rest.filter((_, other) => other !== index)));
  };
  visit([], list.slice(1, -1));
  const saves = travelOf(list) - bestTime;
  return saves >= 3 ? {list: best, saves} : null;
}
/** Where a new place adds the least travel, and how much it adds. */
function bestSpot(list: Stop[], id: string): {index: number; adds: number} {
  const stop = {id, stay: placeOf(id).stay};
  if (list.length === 0) return {index: 0, adds: 0};
  const base = travelOf(list);
  let best = {index: list.length, adds: Infinity};
  for (let index = 1; index <= list.length; index += 1) {
    const adds = travelOf([...list.slice(0, index), stop, ...list.slice(index)]) - base;
    if (adds < best.adds) best = {index, adds};
  }
  return best;
}

function clock(time: number): string {
  const hour = Math.floor(time / 60) % 24;
  return \`\${((hour + 11) % 12) + 1}:\${String(time % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}
function span(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} hr\` : \`\${hours} hr \${rest} min\`;
}

// ============= MAP SHAPES =============

const SHORE: Point[] = [
  [-6, 7.2], [-2.5, 6.2], [-0.5, 5.72], [0.35, 5.48], [1.2, 5.2], [2.3, 5.04], [3, 4.8], [3.75, 4.48], [4.7, 4.22], [5.6, 4.02],
  [6.45, 3.92], [6.95, 3.9], [7.3, 3.86], [7.75, 3.62], [8.25, 3.3], [8.75, 2.85], [9.3, 2.3], [9.8, 1.6], [10.3, 0.6], [10.7, -0.8], [10.9, -3], [11, -9],
];
const SOUTH: Point[] = [
  [-6, 9.4], [-2, 8.3], [0.5, 7.6], [2, 7.1], [3.2, 6.78], [3.9, 6.66], [5, 6.58], [5.9, 6.34], [6.4, 6.18], [6.72, 6.34], [6.9, 6.85], [7.3, 7.4], [8, 8], [8.8, 8.7], [9.6, 9.6], [12, 13],
];
const RIVERSIDE: Point[] = SHORE.filter(([x]) => x > -1 && x < 9.5).map(([x, y]) => [x, y - 0.13] as const);

/** A smooth line through fixed points (Catmull-Rom as cubic curves). */
function smooth(points: readonly Point[], isOpen = true): string {
  const get = (index: number) => points[Math.min(points.length - 1, Math.max(0, index))];
  let path = \`M\${points[0][0]} \${points[0][1]}\`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const [a, b, c, d] = [get(index - 1), get(index), get(index + 1), get(index + 2)];
    path += \`C\${b[0] + (c[0] - a[0]) / 6} \${b[1] + (c[1] - a[1]) / 6} \${c[0] - (d[0] - b[0]) / 6} \${c[1] - (d[1] - b[1]) / 6} \${c[0]} \${c[1]}\`;
  }
  return isOpen ? path : \`\${path}Z\`;
}
/** Points along the same curve, used to keep names off the route. */
function sample(points: readonly Point[]): Point[] {
  const get = (index: number) => points[Math.min(points.length - 1, Math.max(0, index))];
  const found: Point[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const [a, b, c, d] = [get(index - 1), get(index), get(index + 1), get(index + 2)];
    for (let step = 0; step < 24; step += 1) {
      const u = step / 24;
      const at = (axis: 0 | 1) => {
        const first = b[axis] + (c[axis] - a[axis]) / 6;
        const second = c[axis] - (d[axis] - b[axis]) / 6;
        return b[axis] * (1 - u) ** 3 + 3 * first * u * (1 - u) ** 2 + 3 * second * u ** 2 * (1 - u) + c[axis] * u ** 3;
      };
      found.push([at(0), at(1)]);
    }
  }
  return found;
}
const poly = (points: readonly Point[]) => \`M\${points.map(point => point.join(' ')).join('L')}Z\`;
const NORTH_LAND = \`\${smooth(SHORE)}L-6 -9Z\`;
const SOUTH_LAND = \`\${smooth(SOUTH)}L-6 13Z\`;

/** Street grids, each turned the way its neighborhood runs. */
const GRIDS: Array<{id: string; shape: Point[]; size: number; turn: number}> = [
  {id: 'belem', shape: [[-0.2, 5.4], [0, 4], [2.6, 3.7], [2.8, 4.75], [1.2, 5]], size: 0.17, turn: -7},
  {id: 'alcantara', shape: [[2.9, 4.65], [2.7, 3.2], [4.55, 2.9], [4.75, 4.1]], size: 0.18, turn: 14},
  {id: 'lapa', shape: [[4.8, 4.08], [4.62, 2.3], [6, 2.1], [6.28, 3.82]], size: 0.15, turn: -11},
  {id: 'alto', shape: [[6.32, 3.8], [6.05, 2.3], [6.72, 2.3], [6.86, 3.78]], size: 0.085, turn: 5},
  {id: 'baixa', shape: [[6.92, 3.76], [6.86, 2.6], [7.26, 2.56], [7.42, 3.72]], size: 0.075, turn: -9},
  {id: 'alfama', shape: [[7.5, 3.66], [7.34, 2.5], [8.7, 2.1], [8.95, 2.45], [8.1, 3.3]], size: 0.11, turn: 29},
  {id: 'avenidas', shape: [[5.5, 1.5], [5.3, -3], [7.3, -3], [7.32, 2.4], [6.2, 1.95]], size: 0.16, turn: 4},
  {id: 'east', shape: [[7.46, 2.3], [7.5, -3], [10.6, -3], [10.2, 0.4], [9.6, 1.6], [8.9, 2.1]], size: 0.2, turn: -17},
  {id: 'north', shape: [[1.5, 0.8], [0, -3], [5.2, -3], [5.4, 1.5], [3.6, 1.4]], size: 0.24, turn: 9},
  {id: 'almada', shape: [[4.4, 7], [5.9, 6.6], [6.6, 6.7], [7.6, 8.2], [5, 9]], size: 0.17, turn: -14},
];
const AVENUES: Point[][] = [
  RIVERSIDE,
  [[6.95, 2.8], [6.12, 1.63], [5.62, 0.8], [5.72, -0.5], [5.9, -3]],
  [[7.02, 2.72], [7.36, 2], [7.42, 0.6], [7.15, -1], [7.2, -3]],
  [[4.95, 4], [5.1, 2.98], [5.5, 2.05], [6.12, 1.63]],
  [[6.12, 1.63], [4.6, 1.9], [3.4, 1.85], [1, 2.4], [-3, 2.7]],
  [[1.32, 4.96], [1.5, 3.9], [2.3, 3.1], [3.4, 1.85]],
  [[7.62, 2.95], [8, 2.2], [8.8, 1], [9.3, -0.6], [9.2, -3]],
  [[6.62, 3.72], [6.6, 3.1], [6.45, 2.5], [6.12, 1.63]],
  [[3.9, 8.6], [5, 7.6], [6.4, 7], [8, 9.4]],
];
const BRIDGE: Point[] = [[3.55, 2.6], [3.72, 4.3], [3.72, 6.9], [3.9, 8.6]];
const TRAM_28: Point[] = [[5.2, 2.95], [5.7, 3.12], [6.3, 3.34], [6.75, 3.5], [7.2, 3.42], [7.55, 3.24], [7.82, 3.05], [8.02, 2.7], [7.86, 2.36], [7.45, 2.2]];
const PARKS: string[] = [
  smooth([[-0.6, 2], [0.4, 1.1], [1.8, 1], [3, 1.5], [3.3, 2.6], [2.4, 3.2], [1, 3.4], [-0.3, 3], [-0.6, 2]], false),
  poly([[5.72, 0.86], [6.02, 0.74], [6.34, 1.44], [5.98, 1.56]]),
  poly([[5.1, 2.62], [5.36, 2.58], [5.42, 2.88], [5.14, 2.92]]),
  smooth([[7.4, 2.82], [7.56, 2.7], [7.68, 2.84], [7.62, 3], [7.46, 3], [7.4, 2.82]], false),
  poly([[5.58, 0.12], [5.92, 0.1], [5.92, 0.44], [5.62, 0.48]]),
  poly([[1.02, 4.82], [1.46, 4.78], [1.5, 5.02], [1.04, 5.08]]),
];
const DISTRICTS: Array<{name: string; spot: Point; from: number}> = [
  {name: 'Belém', spot: [1.0, 4.25], from: 60},
  {name: 'Alcântara', spot: [3.7, 3.6], from: 60},
  {name: 'Lapa', spot: [5.35, 3.45], from: 90},
  {name: 'Bairro Alto', spot: [6.5, 3.1], from: 150},
  {name: 'Baixa', spot: [7.13, 3.42], from: 150},
  {name: 'Alfama', spot: [7.95, 2.88], from: 90},
  {name: 'Graça', spot: [8.15, 2.32], from: 120},
  {name: 'Monsanto', spot: [1.4, 2.2], from: 50},
  {name: 'Avenidas Novas', spot: [6.5, 0.5], from: 60},
  {name: 'Beato', spot: [9.0, 0.7], from: 60},
  {name: 'Almada', spot: [5.8, 7.2], from: 50},
];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1F4FA3, #A3C3FF)',
  '--color-text-accent': 'light-dark(#1F4FA3, #A3C3FF)',
  '--color-icon-accent': 'light-dark(#1F4FA3, #A3C3FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B2149)',
  '--color-accent-muted': 'light-dark(rgba(31, 79, 163, 0.08), rgba(163, 195, 255, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #14171C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #14171C)',
  '--color-background-card': 'light-dark(#FFFFFF, #14171C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #22272F)',
  '--color-text-secondary': 'light-dark(#5A6270, #A7B0BE)',
  '--color-border': 'light-dark(#E4E7EC, #2C323B)',
  '--color-border-emphasized': 'light-dark(#C6CCD6, #4A5361)',
  '--color-neutral': 'light-dark(rgba(25, 45, 85, 0.065), rgba(225, 235, 255, 0.1))',
  '--color-overlay-hover': 'light-dark(rgba(25, 45, 85, 0.04), rgba(255, 255, 255, 0.045))',
  '--tp-tram': 'light-dark(#FFC526, #FFCB3D)',
  '--tp-on-tram': 'light-dark(#241B00, #241B00)',
  '--tp-warn': 'light-dark(#A8430A, #FFB287)',
  '--tp-water': 'light-dark(#B9D7EE, #17304A)',
  '--tp-water-text': 'light-dark(#3D6D94, #7FA9CE)',
  '--tp-shore': 'light-dark(#8FB9DA, #28486A)',
  '--tp-land': 'light-dark(#F1EEE7, #22262C)',
  '--tp-street': 'light-dark(#FFFFFF, #333941)',
  '--tp-avenue': 'light-dark(#FFFFFF, #48505A)',
  '--tp-avenue-edge': 'light-dark(#DAD5C9, #1A1D22)',
  '--tp-park': 'light-dark(#CFE3C2, #233B2D)',
  '--tp-place': 'light-dark(#6B665B, #A9AFB8)',
  '--tp-halo': 'light-dark(#F7F5F0, #1B1F24)',
  '--tp-ink': 'light-dark(#1B1F27, #F1F3F7)',
  '--tp-route-edge': 'light-dark(#1B1F27, #0D0F12)',
  '--tp-rail-28': 'light-dark(#E0A100, #C79A2B)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  stacked: {display: 'grid', gridTemplateRows: '34dvh minmax(0, 1fr)', height: '100%'},
  sub: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- plan ----
  plan: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin'},
  planTop: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 4,
    backgroundColor: 'var(--color-background-surface)',
    paddingInline: {default: 28, [PHONE]: 16},
    paddingBlockStart: {default: 24, [PHONE]: 14},
    paddingBlockEnd: 14,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  trip: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 14, marginBlockEnd: 20},
  mark: {width: 44, height: 44, flexShrink: 0},
  days: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6},
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 1,
    paddingBlock: 8,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  dayOn: {backgroundColor: 'var(--tp-tram)', color: 'var(--tp-on-tram)'},
  dayNum: {fontSize: 21, lineHeight: '26px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  dayDots: {display: 'flex', gap: 3, height: 5, marginBlockStart: 2},
  dayDot: {width: 5, height: 5, borderRadius: 3, backgroundColor: 'currentColor', opacity: 0.75},
  body: {paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: 20, paddingBlockEnd: 36},
  dayHead: {display: 'flex', flexDirection: 'column', gap: 4, marginBlockEnd: 16},
  dayTitle: {margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.015em', textWrap: 'balance'},
  startRow: {display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, marginBlockStart: 6, marginInlineStart: -8},
  startTime: {minWidth: 84, textAlign: 'center', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  offer: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    marginBlockEnd: 16,
    paddingInlineStart: 16,
    paddingInlineEnd: 10,
    paddingBlock: 10,
    borderRadius: 14,
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontSize: 14,
    lineHeight: '20px',
  },
  offerText: {color: 'var(--color-text-primary)', fontWeight: 550},

  // ---- stops ----
  list: {listStyle: 'none', margin: 0, padding: 0},
  item: {position: 'relative'},
  itemLifted: {opacity: 0.35},
  drop: {
    position: 'absolute',
    insetInlineStart: 76,
    insetInlineEnd: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'var(--color-accent)',
    zIndex: 2,
  },
  stop: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: '68px 32px minmax(0, 1fr) 24px', [PHONE]: '64px 30px minmax(0, 1fr)'},
    columnGap: 12,
    alignItems: 'start',
    paddingBlock: 9,
    borderRadius: 14,
  },
  group: {borderRadius: 14, marginInline: -10, paddingInline: 10},
  groupOn: {backgroundColor: 'var(--color-neutral)'},
  time: {fontSize: 14, lineHeight: '30px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', textAlign: 'end', whiteSpace: 'nowrap'},
  badge: {
    display: 'grid',
    placeItems: 'center',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'var(--tp-tram)',
    color: 'var(--tp-on-tram)',
    fontSize: 15,
    fontWeight: 750,
    fontVariantNumeric: 'tabular-nums',
  },
  stopMain: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    '::before': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 12,
      outlineStyle: 'solid',
      outlineColor: 'var(--color-accent)',
      outlineWidth: {default: 0, ':focus-visible': 2},
    },
  },
  stopName: {display: 'block', fontSize: 16, lineHeight: '24px', fontWeight: 600, marginBlockStart: 3},
  warn: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--tp-warn)'},
  grip: {display: {default: 'grid', [PHONE]: 'none'}, placeItems: 'center', height: 30, color: 'var(--color-text-disabled)', cursor: 'grab', position: 'relative'},
  tools: {
    position: 'relative',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 2,
    marginInlineStart: {default: 116, [PHONE]: 108},
    paddingBlockEnd: 8,
    fontSize: 14,
  },
  stay: {minWidth: 88, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  gapTool: {width: 8},
  leg: {
    display: 'grid',
    gridTemplateColumns: {default: '68px 32px minmax(0, 1fr)', [PHONE]: '64px 30px minmax(0, 1fr)'},
    columnGap: 12,
    alignItems: 'center',
    minHeight: 38,
    fontSize: 14,
    color: 'var(--color-text-secondary)',
  },
  legLine: {justifySelf: 'center', width: 6, height: '100%', borderRadius: 3},
  legWalk: {backgroundImage: 'radial-gradient(circle, var(--color-text-secondary) 1.6px, transparent 2px)', backgroundSize: '6px 8px', backgroundPosition: 'center'},
  legRide: {backgroundColor: 'var(--tp-tram)'},
  legFerry: {backgroundColor: 'var(--tp-shore)'},
  legText: {display: 'flex', alignItems: 'center', gap: 8},

  // ---- saved ----
  saved: {marginBlockStart: 28, paddingBlockStart: 22, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  h2: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 650, marginBlockEnd: 6},
  save: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center', minHeight: 60},
  saveTile: {display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 20, backgroundColor: 'var(--color-neutral)', color: 'var(--color-text-secondary)'},
  saveName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 600},

  // ---- map ----
  mapWrap: {position: 'relative', height: '100%', overflow: 'hidden', backgroundColor: 'var(--tp-water)'},
  map: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  moving: {transitionProperty: 'transform', transitionDuration: {default: '620ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0.7, 0.2, 1)', transformOrigin: '0 0'},
  fading: {transitionProperty: 'opacity', transitionDuration: '240ms'},
  district: {fontSize: 13, fontWeight: 600, fill: 'var(--tp-place)', paintOrder: 'stroke', stroke: 'var(--tp-halo)', strokeWidth: 3.5, strokeLinejoin: 'round', textAnchor: 'middle'},
  water: {fontSize: 17, fontStyle: 'italic', fontWeight: 500, fill: 'var(--tp-water-text)', textAnchor: 'middle', letterSpacing: '0.04em'},
  lineText: {fontSize: 13, fontWeight: 750, fill: 'var(--tp-on-tram)', textAnchor: 'middle'},
  pin: {cursor: 'pointer', outline: 'none'},
  pinRing: {stroke: 'var(--color-accent)', strokeWidth: 3, fill: 'none', opacity: {default: 0, ':is(g:focus-visible > *)': 1}},
  pinText: {fontSize: 15, fontWeight: 750, fill: 'var(--tp-on-tram)', textAnchor: 'middle', fontVariantNumeric: 'tabular-nums'},
  label: {fontSize: 14, fontWeight: 650, fill: 'var(--tp-ink)', paintOrder: 'stroke', stroke: 'var(--tp-halo)', strokeWidth: 4.5, strokeLinejoin: 'round', pointerEvents: 'none'},
  labelSaved: {fontWeight: 500, fontSize: 13},
  controls: {
    position: 'absolute',
    insetInlineEnd: {default: 20, [PHONE]: 10},
    insetBlockEnd: {default: 20, [PHONE]: 10},
    display: 'flex',
    flexDirection: {default: 'column', [PHONE]: 'row'},
    gap: 2,
    padding: 4,
    borderRadius: 24,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
  },
});

// ============= MAP =============

function Mark() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="44" height="44" rx="12" fill="var(--color-accent)" />
      <path d="M19 9h6M22 9v4" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 17a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v14H12Z" fill="var(--tp-tram)" />
      <path d="M15 18h6v6h-6ZM23 18h6v6h-6Z" fill="var(--color-accent)" />
      <path d="M12 27h20v5a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2Z" fill="var(--color-on-accent)" />
      <circle cx="22" cy="30.4" r="2" fill="var(--color-accent)" />
      <path d="m15 34-2 3M29 34l2 3" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Rides west follow the riverside line instead of cutting across the water. */
function legPoints(from: Place, to: Place, mode: Leg['mode']): Point[] {
  const [a, b] = [from.spot, to.spot];
  if (mode === 'ferry') {
    const pier: Point = [6.45, 3.86];
    const landing: Point = [6.38, 6.22];
    return from.isAcross ? [a, landing, pier, b] : [a, pier, landing, b];
  }
  if (mode === 'tram' && Math.min(a[0], b[0]) < 5) {
    const low = Math.min(a[0], b[0]);
    const high = Math.max(a[0], b[0]);
    const along = RIVERSIDE.filter(([x]) => x > low + 0.15 && x < high - 0.15);
    return [a, ...(a[0] < b[0] ? along : [...along].reverse()), b];
  }
  const bend = Math.min(0.16, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.12);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [a, [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / length) * bend, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / length) * bend], b];
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const hits = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function CityMap({
  visits,
  saved,
  selectedId,
  onSelect,
  onAdd,
}: {
  visits: Visit[];
  saved: Place[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: (id: string) => void;
}) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({w: 0, h: 0});
  const [zoom, setZoom] = useState(1);
  const frame = visits.map(visit => visit.place.id).join();
  useEffect(() => setZoom(1), [frame]);
  // Measured before the first paint, so the map never slides in from a guess.
  useLayoutEffect(() => {
    const element = wrap.current;
    if (!element) return undefined;
    setSize({w: element.clientWidth, h: element.clientHeight});
    const observer = new ResizeObserver(([entry]) => {
      setSize({w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height)});
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const spots = visits.length > 0 ? visits.map(visit => visit.place.spot) : saved.map(item => item.spot);
  const xs = spots.map(spot => spot[0]);
  const ys = spots.map(spot => spot[1]);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const isSmall = size.w < 500;
  const room = isSmall ? {x: 110, y: 90} : {x: 260, y: 220};
  const fit = Math.min((size.w - room.x) / Math.max(0.7, right - left), (size.h - room.y) / Math.max(0.7, bottom - top), 330);
  const k = Math.max(40, fit * zoom);
  const offset = {x: size.w / 2 - ((left + right) / 2) * k, y: size.h / 2 - ((top + bottom) / 2) * k};
  const toScreen = (spot: Point) => ({x: spot[0] * k + offset.x, y: spot[1] * k + offset.y});

  // Names take the first free side of their pin, and give way when none is free.
  const taken: Box[] = [...visits.map(visit => visit.place), ...saved].map(item => {
    const point = toScreen(item.spot);
    return {left: point.x - 17, right: point.x + 17, top: point.y - 17, bottom: point.y + 17};
  });
  if (isSmall) taken.push({left: size.w - 160, right: size.w, top: size.h - 62, bottom: size.h});
  else taken.push({left: size.w - 78, right: size.w, top: size.h - 160, bottom: size.h});
  const route = visits
    .flatMap((visit, index) => (visit.leg ? sample(legPoints(visits[index - 1].place, visit.place, visit.leg.mode)) : []))
    .map(toScreen);
  const nameSpot = (item: Place, letter: number, isShown: boolean): {x: number; y: number; anchor: 'start' | 'end' | 'middle'} | null => {
    const point = toScreen(item.spot);
    const wide = item.name.length * letter;
    const options = [
      {x: point.x + 24, y: point.y + 5, anchor: 'start' as const, left: point.x + 21},
      {x: point.x - 24, y: point.y + 5, anchor: 'end' as const, left: point.x - 24 - wide},
      {x: point.x, y: point.y + 37, anchor: 'middle' as const, left: point.x - wide / 2},
      {x: point.x, y: point.y - 26, anchor: 'middle' as const, left: point.x - wide / 2},
    ];
    const free = options
      .map(option => ({option, box: {left: option.left, right: option.left + wide + 4, top: option.y - 14, bottom: option.y + 5}}))
      .filter(({box}) => box.left >= 6 && box.right <= size.w - 6 && box.top >= 4 && box.bottom <= size.h - 4)
      .filter(({box}) => !taken.some(other => hits(box, other)))
      .map(item => ({
        ...item,
        crossed: route.filter(({x, y}) => x > item.box.left - 5 && x < item.box.right + 5 && y > item.box.top - 4 && y < item.box.bottom + 4).length,
      }))
      .sort((a, b) => a.crossed - b.crossed);
    if (free.length === 0) return isShown ? options[0] : null;
    taken.push(free[0].box);
    return free[0].option;
  };
  const names = visits.map(visit => ({visit, spot: nameSpot(visit.place, 8, visit.place.id === selectedId)}));
  const savedNames = saved.map(item => ({item, spot: isSmall ? null : nameSpot(item, 7.2, false)}));

  if (size.w === 0) return <div ref={wrap} {...stylex.props(s.mapWrap)} />;

  const press = (event: KeyboardEvent, action: () => void) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    action();
  };

  return (
    <div ref={wrap} {...stylex.props(s.mapWrap)}>
      <svg viewBox={\`0 0 \${size.w} \${size.h}\`} role="group" aria-label="Map of Lisbon" {...stylex.props(s.map)}>
        <defs>
          {GRIDS.map(grid => (
            <pattern key={grid.id} id={\`tp-\${grid.id}\`} width={grid.size} height={grid.size * 0.72} patternUnits="userSpaceOnUse" patternTransform={\`rotate(\${grid.turn})\`}>
              <path d={\`M0 0H\${grid.size}M0 0V\${grid.size * 0.72}\`} stroke="var(--tp-street)" strokeWidth="0.018" fill="none" />
            </pattern>
          ))}
          <pattern id="tp-base" width="0.34" height="0.26" patternUnits="userSpaceOnUse" patternTransform="rotate(11)">
            <path d="M0 0H0.34M0 0V0.26" stroke="var(--tp-street)" strokeWidth="0.018" fill="none" />
          </pattern>
        </defs>
        <g style={{transform: \`translate(\${offset.x}px, \${offset.y}px) scale(\${k})\`}} {...stylex.props(s.moving)}>
          <path d={NORTH_LAND} fill="var(--tp-land)" />
          <path d={SOUTH_LAND} fill="var(--tp-land)" />
          <path d={NORTH_LAND} fill="url(#tp-base)" />
          <path d={SOUTH_LAND} fill="url(#tp-base)" />
          {GRIDS.map(grid => (
            <g key={grid.id}>
              <path d={poly(grid.shape)} fill="var(--tp-land)" />
              <path d={poly(grid.shape)} fill={\`url(#tp-\${grid.id})\`} />
            </g>
          ))}
          <path d={smooth(SHORE)} fill="none" stroke="var(--tp-shore)" strokeWidth="0.04" />
          <path d={smooth(SOUTH)} fill="none" stroke="var(--tp-shore)" strokeWidth="0.04" />
          {PARKS.map(park => <path key={park} d={park} fill="var(--tp-park)" />)}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {AVENUES.map((avenue, index) => <path key={\`edge-\${index}\`} d={smooth(avenue)} stroke="var(--tp-avenue-edge)" strokeWidth="0.062" />)}
            {AVENUES.map((avenue, index) => <path key={\`road-\${index}\`} d={smooth(avenue)} stroke="var(--tp-avenue)" strokeWidth="0.042" />)}
            <path d={smooth(BRIDGE)} stroke="#B5402B" strokeWidth="0.06" />
            <path d={smooth(BRIDGE)} stroke="var(--tp-avenue)" strokeWidth="0.022" />
            <path d={smooth(TRAM_28)} stroke="var(--tp-rail-28)" strokeWidth="0.014" />
          </g>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {visits.map((visit, index) => {
              if (!visit.leg) return null;
              const path = smooth(legPoints(visits[index - 1].place, visit.place, visit.leg.mode));
              const key = \`\${visits[index - 1].place.id}-\${visit.place.id}\`;
              if (visit.leg.mode === 'walk') {
                return (
                  <g key={key}>
                    <path d={path} stroke="var(--tp-halo)" strokeWidth={8 / k} />
                    <path d={path} stroke="var(--tp-ink)" strokeWidth={4.5 / k} strokeDasharray={\`\${0.1 / k} \${9 / k}\`} />
                  </g>
                );
              }
              return (
                <g key={key}>
                  <path d={path} stroke="var(--tp-route-edge)" strokeWidth={8.5 / k} strokeDasharray={visit.leg.mode === 'ferry' ? \`\${10 / k} \${12 / k}\` : undefined} />
                  <path d={path} stroke="var(--tp-tram)" strokeWidth={5 / k} strokeDasharray={visit.leg.mode === 'ferry' ? \`\${10 / k} \${12 / k}\` : undefined} />
                </g>
              );
            })}
          </g>
        </g>

        <g aria-hidden="true">
          {DISTRICTS.map(district => {
            const point = toScreen(district.spot);
            const box = {left: point.x - district.name.length * 4, right: point.x + district.name.length * 4, top: point.y - 12, bottom: point.y + 4};
            const isCrossed = route.some(({x, y}) => x > box.left - 4 && x < box.right + 4 && y > box.top - 4 && y < box.bottom + 4);
            const isShown = k >= district.from && !isCrossed && !taken.some(other => hits(box, other));
            return (
              <g key={district.name} style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}} {...stylex.props(s.moving)}>
                <text opacity={isShown ? 0.85 : 0} {...stylex.props(s.district, s.fading)}>{district.name}</text>
              </g>
            );
          })}
          {k > 90 &&
            [TRAM_28[1], TRAM_28[4], TRAM_28[8]].map(spot => {
              const point = toScreen(spot);
              const box = {left: point.x - 14, right: point.x + 14, top: point.y - 10, bottom: point.y + 10};
              if (taken.some(other => hits(box, other))) return null;
              return (
                <g key={spot[0]} style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}} {...stylex.props(s.moving)}>
                  <rect x="-14" y="-10" width="28" height="20" rx="6" fill="var(--tp-rail-28)" />
                  <text y="4.8" {...stylex.props(s.lineText)}>28</text>
                </g>
              );
            })}
          {[[4.9, 5.3], [8.6, 4.4], [1.2, 6.3]].map(([x, y]) => {
            const point = toScreen([x, y]);
            return (
              <g key={x} style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}} {...stylex.props(s.moving)}>
                <text {...stylex.props(s.water)}>Tagus</text>
              </g>
            );
          })}
        </g>

        {savedNames.map(({item, spot}) => {
          const point = toScreen(item.spot);
          return (
            <g key={item.id}>
              <g
                role="button"
                tabIndex={0}
                aria-label={\`Add \${item.name}\`}
                onClick={() => onAdd(item.id)}
                onKeyDown={event => press(event, () => onAdd(item.id))}
                style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}}
                {...stylex.props(s.pin, s.moving)}>
                <circle r="18" fill="transparent" />
                <circle r="10" fill="var(--color-background-surface)" stroke="var(--tp-ink)" strokeWidth="1.5" />
                <path d="M-4 0H4M0 -4V4" stroke="var(--tp-ink)" strokeWidth="1.8" strokeLinecap="round" />
                <circle r="15" {...stylex.props(s.pinRing)} />
              </g>
              {spot && (
                <g style={{transform: \`translate(\${spot.x}px, \${spot.y}px)\`}} {...stylex.props(s.moving)}>
                  <text textAnchor={spot.anchor} {...stylex.props(s.label, s.labelSaved)}>
                    {item.name}
                  </text>
                </g>
              )}
            </g>
          );
        })}
        {names.map(({visit, spot}, index) => {
          const point = toScreen(visit.place.spot);
          const isOn = visit.place.id === selectedId;
          return (
            <g key={visit.place.id}>
              <g
                role="button"
                tabIndex={0}
                aria-pressed={isOn}
                aria-label={\`Stop \${index + 1}, \${visit.place.name}\`}
                onClick={() => onSelect(visit.place.id)}
                onKeyDown={event => press(event, () => onSelect(visit.place.id))}
                style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}}
                {...stylex.props(s.pin, s.moving)}>
                <circle r="22" fill="transparent" />
                {isOn && <circle r="22" fill="var(--tp-tram)" opacity="0.35" />}
                <circle r="16" fill="var(--tp-tram)" stroke="var(--tp-route-edge)" strokeWidth="2.5" />
                <text y="5.4" {...stylex.props(s.pinText)}>{index + 1}</text>
                <circle r="21" {...stylex.props(s.pinRing)} />
              </g>
              {spot && (
                <g style={{transform: \`translate(\${spot.x}px, \${spot.y}px)\`}} {...stylex.props(s.moving)}>
                  <text textAnchor={spot.anchor} {...stylex.props(s.label)}>
                    {visit.place.name}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div {...stylex.props(s.controls)}>
        <IconButton label="Zoom in" variant="ghost" size="lg" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setZoom(value => Math.min(3, value * 1.35))} />
        <IconButton label="Zoom out" variant="ghost" size="lg" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => setZoom(value => Math.max(0.3, value / 1.35))} />
        <IconButton label="Fit the day" variant="ghost" size="lg" isDisabled={zoom === 1} icon={<Icon icon={LocateFixedIcon} size="sm" />} onClick={() => setZoom(1)} />
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function TripItineraryPlanner() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isWide = useMediaQuery('(min-width: 1000px)');
  const [days, setDays] = useState(DAYS);
  const [dayIndex, setDayIndex] = useState(1);
  const [savedIds, setSavedIds] = useState(['ladra', 'justa', 'comercio', 'graca', 'vida']);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lifted, setLifted] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);

  const day = days[dayIndex];
  const visits = useMemo(() => schedule(day), [day]);
  const offer = useMemo(() => shorterOrder(day), [day]);
  const saved = savedIds.map(placeOf);
  const euros = day.stops.reduce((sum, stop) => sum + placeOf(stop.id).euros, 0);
  const tripEuros = days.reduce((sum, item) => sum + item.stops.reduce((part, stop) => part + placeOf(stop.id).euros, 0), 0);
  const walked = visits.reduce((sum, visit) => sum + (visit.leg?.km ?? 0), 0);

  const change = (part: (old: Day) => Partial<Day>) =>
    setDays(list => list.map((item, index) => (index === dayIndex ? {...item, ...part(item)} : item)));
  function move(from: number, to: number) {
    if (to < 0 || to >= day.stops.length || from === to) return;
    change(old => {
      const list = [...old.stops];
      const [stop] = list.splice(from, 1);
      list.splice(to, 0, stop);
      return {stops: list};
    });
  }
  function add(id: string) {
    change(old => {
      const {index} = bestSpot(old.stops, id);
      const list = [...old.stops];
      list.splice(index, 0, {id, stay: placeOf(id).stay});
      return {stops: list, title: old.title === 'Nothing planned' ? 'Last day in the city' : old.title};
    });
    setSavedIds(list => list.filter(item => item !== id));
    setSelectedId(id);
  }
  function remove(id: string) {
    change(old => ({stops: old.stops.filter(stop => stop.id !== id)}));
    setSavedIds(list => [id, ...list]);
    setSelectedId(null);
  }
  const stayFor = (id: string, by: number) =>
    change(old => ({
      stops: old.stops.map(stop => (stop.id === id ? {...stop, stay: Math.min(360, Math.max(15, stop.stay + by))} : stop)),
    }));

  function onDragOver(event: DragEvent<HTMLElement>, index: number) {
    if (lifted === null) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    setDropAt(event.clientY < box.top + box.height / 2 ? index : index + 1);
  }
  function onDrop() {
    if (lifted !== null && dropAt !== null) move(lifted, dropAt > lifted ? dropAt - 1 : dropAt);
    setLifted(null);
    setDropAt(null);
  }

  const plan = (
    <div {...stylex.props(s.plan)}>
      <div {...stylex.props(s.planTop)}>
        <div {...stylex.props(s.trip)}>
          <Mark />
          <div>
            <Heading level={3} accessibilityLevel={1}>Five days in Lisbon</Heading>
            <span {...stylex.props(s.sub, s.num)}>September 14 to 18, about €{tripEuros} each</span>
          </div>
        </div>
        <div role="tablist" aria-label="Day" {...stylex.props(s.days)}>
          {days.map((item, index) => (
            <button
              key={item.date}
              type="button"
              role="tab"
              aria-selected={index === dayIndex}
              aria-label={\`\${item.weekday}, September \${item.date}, \${item.stops.length} stops\`}
              onClick={() => {
                setDayIndex(index);
                setSelectedId(null);
              }}
              {...stylex.props(s.day, index === dayIndex && s.dayOn)}>
              {item.weekday}
              <span {...stylex.props(s.dayNum)}>{item.date}</span>
              <span {...stylex.props(s.dayDots)}>
                {item.stops.slice(0, 7).map(stop => <span key={stop.id} {...stylex.props(s.dayDot)} />)}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div {...stylex.props(s.body)}>
        <div {...stylex.props(s.dayHead)}>
          <h2 aria-level={isPhone ? 1 : 2} {...stylex.props(s.dayTitle)}>{day.title}</h2>
          {visits.length > 0 && (
            <span aria-live="polite" {...stylex.props(s.sub, s.num)}>
              Until {clock(visits[visits.length - 1].leave)}, {walked.toFixed(1)} km on foot, €{euros}
            </span>
          )}
          {visits.length > 0 && (
            <div {...stylex.props(s.startRow)}>
              <IconButton label="Start 15 minutes earlier" variant="ghost" size={isPhone ? 'lg' : 'sm'} icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => change(old => ({start: Math.max(at(6), old.start - 15)}))} />
              <span {...stylex.props(s.startTime)}>{clock(day.start)}</span>
              <IconButton label="Start 15 minutes later" variant="ghost" size={isPhone ? 'lg' : 'sm'} icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => change(old => ({start: Math.min(at(20), old.start + 15)}))} />
              <span {...stylex.props(s.sub)}>start</span>
            </div>
          )}
        </div>
        {offer && (
          <div {...stylex.props(s.offer)}>
            <Icon icon={RouteIcon} size="md" color="inherit" />
            <span {...stylex.props(s.offerText)}>A shorter order saves {offer.saves} minutes of travel</span>
            <Button label="Use it" variant="primary" size="sm" onClick={() => change(() => ({stops: offer.list}))} />
          </div>
        )}
        {visits.length === 0 && (
          <div style={{paddingBlock: 12}}>
            <EmptyState headingLevel={3} title="An open day" description="Add a saved place here, or tap one on the map." />
          </div>
        )}
        <ol {...stylex.props(s.list)}>
          {visits.map((visit, index) => {
            const isOn = visit.place.id === selectedId;
            return (
              <li
                key={visit.place.id}
                draggable={!isPhone}
                onDragStart={event => {
                  event.dataTransfer.effectAllowed = 'move';
                  setLifted(index);
                }}
                onDragOver={event => onDragOver(event, index)}
                onDrop={onDrop}
                onDragEnd={() => {
                  setLifted(null);
                  setDropAt(null);
                }}
                {...stylex.props(s.item, lifted === index && s.itemLifted)}>
                {dropAt === index && lifted !== null && <span style={{insetBlockStart: -1}} {...stylex.props(s.drop)} />}
                {dropAt === visits.length && index === visits.length - 1 && lifted !== null && <span style={{insetBlockEnd: -1}} {...stylex.props(s.drop)} />}
                {visit.leg && (
                  <div {...stylex.props(s.leg)}>
                    <span />
                    <span
                      {...stylex.props(
                        s.legLine,
                        visit.leg.mode === 'walk' && s.legWalk,
                        (visit.leg.mode === 'tram' || visit.leg.mode === 'metro') && s.legRide,
                        visit.leg.mode === 'ferry' && s.legFerry,
                      )}
                    />
                    <span {...stylex.props(s.legText, s.num)}>
                      <Icon icon={LEG_ICON[visit.leg.mode]} size="sm" color="inherit" />
                      {visit.leg.name}, {visit.leg.minutes} min
                    </span>
                  </div>
                )}
                <div {...stylex.props(s.group, isOn && s.groupOn)}>
                  <div {...stylex.props(s.stop)}>
                    <span {...stylex.props(s.time)}>{clock(visit.begin)}</span>
                    <span aria-hidden="true" {...stylex.props(s.badge)}>{index + 1}</span>
                    <button type="button" aria-expanded={isOn} onClick={() => setSelectedId(isOn ? null : visit.place.id)} {...stylex.props(s.stopMain)}>
                      <span {...stylex.props(s.stopName)}>{visit.place.name}</span>
                      <span {...stylex.props(s.sub, s.num)}>
                        {span(visit.stop.stay)}, {visit.place.euros === 0 ? 'free' : \`€\${visit.place.euros}\`}
                      </span>
                      {visit.problem && <span {...stylex.props(visit.problem.startsWith('Opens') ? s.sub : s.warn)}>{visit.problem}</span>}
                    </button>
                    <span aria-hidden="true" {...stylex.props(s.grip)}>
                      <Icon icon={GripVerticalIcon} size="sm" color="inherit" />
                    </span>
                  </div>
                  {isOn && (
                    <div {...stylex.props(s.tools)}>
                      <IconButton label="Stay 15 minutes less" variant="ghost" size={isPhone ? 'lg' : 'sm'} icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => stayFor(visit.place.id, -15)} />
                      <span {...stylex.props(s.stay)}>{span(visit.stop.stay)}</span>
                      <IconButton label="Stay 15 minutes more" variant="ghost" size={isPhone ? 'lg' : 'sm'} icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => stayFor(visit.place.id, 15)} />
                      <span {...stylex.props(s.gapTool)} />
                      <IconButton label="Move earlier" tooltip="Move earlier" variant="ghost" size={isPhone ? 'lg' : 'sm'} isDisabled={index === 0} icon={<Icon icon={ArrowUpIcon} size="sm" />} onClick={() => move(index, index - 1)} />
                      <IconButton label="Move later" tooltip="Move later" variant="ghost" size={isPhone ? 'lg' : 'sm'} isDisabled={index === visits.length - 1} icon={<Icon icon={ArrowDownIcon} size="sm" />} onClick={() => move(index, index + 1)} />
                      <IconButton label={\`Take \${visit.place.name} off this day\`} tooltip="Take off this day" variant="ghost" size={isPhone ? 'lg' : 'sm'} icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => remove(visit.place.id)} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {saved.length > 0 && (
          <section {...stylex.props(s.saved)}>
            <h2 {...stylex.props(s.h2)}>Saved for later</h2>
            {saved.map(item => {
              const {adds} = bestSpot(day.stops, item.id);
              return (
                <div key={item.id} {...stylex.props(s.save)}>
                  <span {...stylex.props(s.saveTile)}>
                    <Icon icon={KIND_ICON[item.kind]} size="sm" color="inherit" />
                  </span>
                  <span>
                    <span {...stylex.props(s.saveName)}>{item.name}</span>
                    <span {...stylex.props(s.sub, s.num)}>
                      {day.stops.length === 0 ? \`\${span(item.stay)}, \${item.euros === 0 ? 'free' : \`€\${item.euros}\`}\` : adds <= 0 ? 'On your way' : \`\${adds} min more travel\`}
                    </span>
                  </span>
                  <Button label="Add" variant="secondary" size={isPhone ? 'lg' : 'md'} onClick={() => add(item.id)} />
                </div>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
  const map = <CityMap visits={visits} saved={saved} selectedId={selectedId} onSelect={setSelectedId} onAdd={add} />;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      {isPhone ? (
        <main {...stylex.props(s.stacked)}>
          {map}
          {plan}
        </main>
      ) : (
        <Layout
          height="fill"
          start={
            <LayoutPanel hasDivider width={isWide ? 496 : 400} padding={0} isScrollable={false} label="Plan">
              {plan}
            </LayoutPanel>
          }
          content={
            <LayoutContent padding={0} role="main" label="Map" isScrollable={false}>
              {map}
            </LayoutContent>
          }
        />
      )}
    </div>
  );
}
`;export{e as default};