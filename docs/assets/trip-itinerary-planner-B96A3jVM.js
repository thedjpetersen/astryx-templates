var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Trip Itinerary Planner — five days in Kyoto as a timed list beside a drawn
 * map. Order, stay length, and start time decide every arrival after them.
 *
 * Frame: LayoutPanel start 496: a photograph of the city with the trip on it,
 * day picker, the day’s stops with the travel between them, and saved places |
 * LayoutContent: the map, framed on the chosen day, with numbered stops and
 * the route.
 *
 * Travel is worked out from the places themselves: short legs are walked,
 * longer ones take a bus, and the far west and south take the train.
 * Reordering changes the route, the minutes, and the arrivals, and a stop
 * reached after closing says so. "Shorter order" tries every order that keeps
 * the first and last stops in place.
 *
 * Responsive contract:
 * - >=1000px: plan and map side by side.
 * - 760 to 999px: the plan narrows to 400.
 * - <760px: the map is a band above the plan, and both stay on screen.
 *
 * Container policy: an open list and a full-bleed map. No cards. The photograph
 * scrolls away under the day picker, and its words sit on a dark scrim in both
 * color schemes.
 *
 * Fixture policy: fixed dates, places, and prices. The map is drawn from fixed
 * coordinates. No clocks, randomness, or tiles; one local photograph.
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
  BusFrontIcon,
  FootprintsIcon,
  GripVerticalIcon,
  LandmarkIcon,
  LocateFixedIcon,
  MinusIcon,
  PlusIcon,
  RouteIcon,
  ShoppingBagIcon,
  SunsetIcon,
  Trash2Icon,
  TrainFrontIcon,
  UtensilsIcon,
  type LucideIcon,
} from 'lucide-react';

/** A lantern-lit lane under the cherry trees, below the Yasaka Pagoda. */
const CITY_PHOTO = \`\${import.meta.env.BASE_URL}images/catalog/life-kyoto-travel.webp\`;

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
  yen: number;
  hours?: readonly [open: number, close: number];
}
const place = (id: string, name: string, kind: Kind, spot: Point, stay: number, yen = 0, hours?: readonly [number, number]): Place => ({
  id, name, kind, spot, stay, yen, hours,
});
const PLACES: Place[] = [
  place('ryokan', 'Ryokan Shirakawa', 'stay', [10.52, 5.82], 30),
  place('yasaka', 'Yasaka Shrine', 'view', [10.94, 6.12], 40),
  place('pontocho', 'Pontochō alley', 'food', [10.04, 6.02], 90, 4800, [at(11, 30), at(23)]),
  place('kiyomizu', 'Kiyomizu-dera', 'sight', [11.4, 7.22], 90, 500, [at(6), at(18)]),
  place('nanzen', 'Nanzen-ji', 'sight', [12.16, 5.4], 60, 600, [at(8, 40), at(17)]),
  place('pagoda', 'Yasaka Pagoda lane', 'view', [10.86, 6.78], 45),
  place('nishiki', 'Nishiki Market', 'food', [9.52, 6.0], 75, 2500, [at(10), at(18)]),
  place('bamboo', 'Bamboo grove', 'view', [1.02, 4.7], 40),
  place('tenryu', 'Tenryū-ji garden', 'sight', [1.36, 4.94], 60, 500, [at(8, 30), at(17)]),
  place('monkey', 'Iwatayama Monkey Park', 'sight', [1.36, 5.74], 75, 800, [at(9), at(16)]),
  place('bridge', 'Togetsukyō Bridge', 'view', [1.7, 5.24], 30),
  place('ryoan', 'Ryōan-ji rock garden', 'sight', [5.31, 2.83], 50, 600, [at(8), at(17)]),
  place('kinkaku', 'Kinkaku-ji', 'sight', [6.3, 2.36], 60, 500, [at(9), at(17)]),
  place('nijo', 'Nijō Castle', 'sight', [8.0, 5.08], 90, 1300, [at(8, 45), at(17)]),
  place('soba', 'Soba near Oike', 'food', [9.08, 5.2], 60, 1800, [at(11), at(15, 30)]),
  place('inari', 'Fushimi Inari', 'sight', [10.3, 10.3], 150),
  place('path', 'Philosopher’s Path', 'view', [12.28, 4.5], 45),
  place('ginkaku', 'Ginkaku-ji', 'sight', [12.58, 3.68], 60, 500, [at(8, 30), at(17)]),
  place('heian', 'Heian Shrine', 'sight', [11.15, 4.86], 50, 600, [at(8, 30), at(17)]),
  place('garden', 'Imperial Palace garden', 'view', [9.2, 3.84], 45),
  place('teramachi', 'Teramachi arcade', 'shop', [9.76, 5.52], 60, 3000, [at(11), at(20)]),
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
  {weekday: 'Mon', date: 5, title: 'Settle into Gion', start: at(15), stops: stops('ryokan', 'yasaka', 'pontocho')},
  {weekday: 'Tue', date: 6, title: 'Higashiyama under the blossom', start: at(9), stops: stops('kiyomizu', 'nanzen', 'nishiki', 'pagoda', 'pontocho')},
  {weekday: 'Wed', date: 7, title: 'Arashiyama by the river', start: at(8, 30), stops: stops('bamboo', 'tenryu', 'monkey', 'bridge', 'ryoan')},
  {weekday: 'Thu', date: 8, title: 'Gold, a castle, then the gates', start: at(9), stops: stops('kinkaku', 'nijo', 'soba', 'inari')},
  {weekday: 'Fri', date: 9, title: 'Nothing planned', start: at(10), stops: []},
];

// ============= TRAVEL =============

interface Leg {
  mode: 'walk' | 'bus' | 'train';
  name: string;
  minutes: number;
  km: number;
}
/** West of here, Arashiyama is a train ride away. */
const WEST = 3.5;
function legOf(from: Place, to: Place): Leg {
  const km = Math.hypot(from.spot[0] - to.spot[0], from.spot[1] - to.spot[1]) * 1.3;
  const walk = Math.max(3, Math.round((km / 4.7) * 60));
  if (walk <= 22) return {mode: 'walk', name: 'Walk', minutes: walk, km};
  const minutes = Math.round(8 + (km / 15) * 60);
  if (Math.min(from.spot[0], to.spot[0]) < WEST) return {mode: 'train', name: 'JR Sagano Line', minutes, km: 0.7};
  if (Math.max(from.spot[1], to.spot[1]) > 8.5) return {mode: 'train', name: 'Keihan Line', minutes, km: 0.6};
  if (Math.min(from.spot[1], to.spot[1]) < 3.4) return {mode: 'bus', name: 'Bus 12', minutes, km: 0.4};
  return {mode: 'bus', name: Math.max(from.spot[0], to.spot[0]) > 11.5 ? 'Bus 5' : 'Bus 100', minutes, km: 0.4};
}
const LEG_ICON: Record<Leg['mode'], LucideIcon> = {walk: FootprintsIcon, bus: BusFrontIcon, train: TrainFrontIcon};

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

const KAMO: Point[] = [[7.9, -3], [8.2, -1], [8.45, 0], [9.1, 1.67], [9.85, 2.9], [10.2, 3.5], [10.22, 4.6], [10.2, 5.6], [9.98, 6.6], [9.8, 7.4], [9.68, 8.4], [9.1, 9.8], [8.2, 11.4], [7.2, 13]];
const TAKANO: Point[] = [[12.6, -1.5], [12, 0.6], [11.1, 1.9], [10.5, 2.9], [10.2, 3.5]];
const KATSURA: Point[] = [[-6, 3], [-2.4, 4.7], [-0.4, 4.5], [0.7, 5.12], [1.7, 5.24], [2.5, 5.7], [3.5, 7], [4.3, 8.2], [5, 9.5], [6, 11.2], [7, 13]];
/** The JR line west, which train legs to Arashiyama follow. */
const RAIL: Point[] = [[1.9, 4.62], [2.8, 4.45], [4.2, 4.5], [5.4, 4.9], [6.3, 5.15], [7.1, 5.5], [7.5, 6.2], [7.75, 7.2], [8.1, 8], [9, 8.26], [10.1, 8.3]];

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
const GROUND = 'M-30 -30H45V45H-30Z';

/** Street grids, each turned the way its neighborhood runs. */
const GRIDS: Array<{id: string; shape: Point[]; size: number; turn: number}> = [
  {id: 'saga', shape: [[1.05, 4.95], [0.95, 3.6], [3.7, 3.5], [3.8, 5.8], [2.5, 5.6], [1.8, 5.12]], size: 0.17, turn: -14},
  {id: 'ukyo', shape: [[3.8, 3.6], [5.6, 3], [6.3, 3.1], [6.4, 8.8], [4.7, 8.6], [3.9, 7.1]], size: 0.2, turn: 2},
  {id: 'nishijin', shape: [[6.5, 2.5], [8.3, 1.4], [9, 1.9], [9.7, 3], [9.7, 3.3], [6.5, 3.4]], size: 0.13, turn: 0},
  {id: 'nakagyo', shape: [[6.5, 3.5], [10, 3.5], [10.05, 5.6], [9.85, 6.4], [6.5, 6.4]], size: 0.115, turn: 0},
  {id: 'shimogyo', shape: [[6.5, 6.45], [9.84, 6.45], [9.55, 8.1], [6.5, 8.1]], size: 0.13, turn: 0},
  {id: 'sakyo', shape: [[10.4, 3.5], [11.3, 2], [12.6, 1.9], [12.7, 4.2], [12.3, 5.2], [11.7, 5.8], [10.4, 5.6]], size: 0.15, turn: 2},
  {id: 'gion', shape: [[10.38, 5.65], [11.55, 5.9], [11.5, 6.9], [11.4, 7.6], [9.98, 7.9], [10.15, 6.7]], size: 0.1, turn: 7},
  {id: 'minami', shape: [[5.6, 8.5], [9.4, 8.5], [8.7, 10.2], [7.6, 12], [6.3, 11.2]], size: 0.19, turn: 0},
  {id: 'fushimi', shape: [[9.75, 8.7], [11, 8.5], [10.5, 10], [10.6, 13], [7.8, 13], [9.2, 10]], size: 0.15, turn: 11},
];
const AVENUES: Point[][] = [
  [[3.9, 6.12], [8, 6.12], [10, 6.08], [10.85, 6.12]],
  [[9.02, 0.9], [9.1, 4], [9.08, 8.1]],
  [[8.25, -1], [8.28, 5], [8.24, 10.4]],
  [[9.72, 2.9], [9.82, 5.5], [9.6, 7.9]],
  [[5.3, 3.4], [9.2, 3.4], [12.5, 3.5]],
  [[2.4, 4.75], [6, 4.62], [9.1, 4.6], [12, 4.7]],
  [[6.45, 2.5], [6.5, 5], [6.5, 9.1]],
  [[3.7, 7.2], [9, 7.14], [11, 7.36], [14, 8.4]],
  [[11.02, 1.4], [11.02, 4.6], [10.82, 6.1], [10.7, 8.2], [10.2, 9.2]],
  [[5.2, 9.12], [10.2, 9.08]],
];
const KARASUMA: Point[] = [[9.6, -1], [9.02, 0.9], [9.1, 4], [9.08, 8.1], [9, 9.6], [8.6, 13]];
const PARKS: string[] = [
  // The hills that hold the city on three sides.
  poly([[13.4, -20], [13.1, 0.6], [12.95, 3], [12.78, 4.3], [12.55, 5.3], [11.95, 6], [11.66, 6.7], [11.72, 7.6], [11.4, 8.6], [11, 9.6], [10.6, 10.2], [11, 11.4], [11.4, 45], [45, 45], [45, -20]]),
  poly([[-30, -20], [2.7, -20], [2.5, -0.5], [1.7, 2], [0.95, 3.4], [0.82, 4.4], [0.55, 4.86], [-0.4, 4.3], [-2.4, 4.5], [-30, 2.6]]),
  poly([[-30, 4], [-2.4, 4.95], [-0.4, 4.75], [0.6, 5.3], [1.45, 5.42], [1.8, 5.9], [1.9, 6.8], [1.5, 8], [1, 10], [0.8, 45], [-30, 45]]),
  poly([[2.9, -20], [3, 0.3], [4.4, 2], [5.3, 2.5], [6.1, 1.9], [6.8, 0.7], [7.5, -0.6], [7.6, -20]]),
  poly([[8.86, 3.46], [9.56, 3.46], [9.56, 4.54], [8.86, 4.54]]),
  poly([[7.74, 4.86], [8.2, 4.86], [8.2, 5.3], [7.74, 5.3]]),
  poly([[9.2, 0.9], [9.6, 0.96], [9.7, 1.7], [9.35, 1.66]]),
  poly([[10.98, 5.94], [11.44, 5.96], [11.4, 6.36], [10.98, 6.34]]),
];
const DISTRICTS: Array<{name: string; spot: Point; from: number}> = [
  {name: 'Arashiyama', spot: [2.5, 4.1], from: 60},
  {name: 'Ukyō', spot: [4.9, 5.5], from: 50},
  {name: 'Kita', spot: [7.6, 1.9], from: 50},
  {name: 'Nishijin', spot: [7.4, 3.1], from: 90},
  {name: 'Nakagyō', spot: [8.7, 5.75], from: 90},
  {name: 'Shimogyō', spot: [8.65, 7.5], from: 60},
  {name: 'Gion', spot: [10.55, 6.35], from: 150},
  {name: 'Okazaki', spot: [11.4, 5.2], from: 120},
  {name: 'Higashiyama', spot: [12.3, 7], from: 60},
  {name: 'Sakyō', spot: [11.6, 2.9], from: 60},
  {name: 'Minami', spot: [7.6, 9.7], from: 50},
  {name: 'Fushimi', spot: [9.6, 11], from: 50},
];
const RIVERS: Array<{name: string; spot: Point}> = [
  {name: 'Kamo River', spot: [10.18, 5.02]},
  {name: 'Kamo River', spot: [9.72, 7.95]},
  {name: 'Katsura River', spot: [3.4, 6.55]},
];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#8E2A4C, #F7B3C6)',
  '--color-text-accent': 'light-dark(#8E2A4C, #F7B3C6)',
  '--color-icon-accent': 'light-dark(#8E2A4C, #F7B3C6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0E1C)',
  '--color-accent-muted': 'light-dark(rgba(142, 42, 76, 0.08), rgba(247, 179, 198, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #14171C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #14171C)',
  '--color-background-card': 'light-dark(#FFFFFF, #14171C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #22272F)',
  '--color-text-secondary': 'light-dark(#5A6270, #A7B0BE)',
  '--color-border': 'light-dark(#E4E7EC, #2C323B)',
  '--color-border-emphasized': 'light-dark(#C6CCD6, #4A5361)',
  '--color-neutral': 'light-dark(rgba(25, 45, 85, 0.065), rgba(225, 235, 255, 0.1))',
  '--color-overlay-hover': 'light-dark(rgba(25, 45, 85, 0.04), rgba(255, 255, 255, 0.045))',
  '--tp-petal': 'light-dark(#F6B8C6, #F3A9BB)',
  '--tp-on-petal': 'light-dark(#3A0E1C, #3A0E1C)',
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
  '--tp-route-edge': 'light-dark(#5C1830, #2A0A15)',
  '--tp-subway': 'light-dark(#2F8F5B, #57B583)',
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
    paddingBlockStart: 14,
    paddingBlockEnd: 14,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  hero: {position: 'relative', height: {default: 196, [PHONE]: 132}, overflow: 'hidden', backgroundColor: '#1D1512'},
  heroPhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 42%'},
  // The photograph is dusk in both schemes, so its scrim and words are too.
  heroScrim: {position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(to top, rgba(18, 10, 8, 0.9) 0%, rgba(18, 10, 8, 0.78) 34%, rgba(18, 10, 8, 0.1) 72%, rgba(18, 10, 8, 0) 100%)'},
  trip: {position: 'absolute', insetInline: {default: 28, [PHONE]: 16}, insetBlockEnd: {default: 18, [PHONE]: 12}, display: 'flex', alignItems: 'center', gap: 14, color: '#FFFFFF'},
  tripSub: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'rgba(255, 255, 255, 0.92)'},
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
  dayOn: {backgroundColor: 'var(--tp-petal)', color: 'var(--tp-on-petal)'},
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
    backgroundColor: 'var(--tp-petal)',
    color: 'var(--tp-on-petal)',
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
  legRide: {backgroundColor: 'var(--tp-petal)'},
  legTrain: {backgroundColor: 'var(--color-accent)'},
  legText: {display: 'flex', alignItems: 'center', gap: 8},

  // ---- saved ----
  saved: {marginBlockStart: 28, paddingBlockStart: 22, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  h2: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 650, marginBlockEnd: 6},
  save: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center', minHeight: 60},
  saveTile: {display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 20, backgroundColor: 'var(--color-neutral)', color: 'var(--color-text-secondary)'},
  saveName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 600},

  // ---- map ----
  mapWrap: {position: 'relative', height: '100%', overflow: 'hidden', backgroundColor: 'var(--tp-land)'},
  map: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  moving: {transitionProperty: 'transform', transitionDuration: {default: '620ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0.7, 0.2, 1)', transformOrigin: '0 0'},
  fading: {transitionProperty: 'opacity', transitionDuration: '240ms'},
  district: {fontSize: 13, fontWeight: 600, fill: 'var(--tp-place)', paintOrder: 'stroke', stroke: 'var(--tp-halo)', strokeWidth: 3.5, strokeLinejoin: 'round', textAnchor: 'middle'},
  water: {fontSize: 14, fontStyle: 'italic', fontWeight: 600, fill: 'var(--tp-water-text)', textAnchor: 'middle', letterSpacing: '0.02em', paintOrder: 'stroke', stroke: 'var(--tp-halo)', strokeWidth: 4, strokeLinejoin: 'round'},
  lineText: {fontSize: 13, fontWeight: 750, fill: 'var(--tp-halo)', textAnchor: 'middle'},
  pin: {cursor: 'pointer', outline: 'none'},
  pinRing: {stroke: 'var(--color-accent)', strokeWidth: 3, fill: 'none', opacity: {default: 0, ':is(g:focus-visible > *)': 1}},
  pinText: {fontSize: 15, fontWeight: 750, fill: 'var(--tp-on-petal)', textAnchor: 'middle', fontVariantNumeric: 'tabular-nums'},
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
      <path d="M12 17a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v14H12Z" fill="var(--tp-petal)" />
      <path d="M15 18h6v6h-6ZM23 18h6v6h-6Z" fill="var(--color-accent)" />
      <path d="M12 27h20v5a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2Z" fill="var(--color-on-accent)" />
      <circle cx="22" cy="30.4" r="2" fill="var(--color-accent)" />
      <path d="m15 34-2 3M29 34l2 3" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Trains west follow the railway instead of cutting across the hills. */
function legPoints(from: Place, to: Place, mode: Leg['mode']): Point[] {
  const [a, b] = [from.spot, to.spot];
  if (mode === 'train' && Math.min(a[0], b[0]) < WEST) {
    const low = Math.min(a[0], b[0]);
    const high = Math.max(a[0], b[0]);
    const along = RAIL.filter(([x]) => x > low + 0.15 && x < high - 0.15);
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
  const room = isSmall ? {x: 110, y: 118} : {x: 260, y: 220};
  const fit = Math.min((size.w - room.x) / Math.max(0.7, right - left), (size.h - room.y) / Math.max(0.7, bottom - top), 330);
  const k = Math.max(40, fit * zoom);
  const offset = {x: size.w / 2 - ((left + right) / 2) * k, y: size.h / 2 - ((top + bottom) / 2) * k - (isSmall ? 22 : 0)};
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
      <svg viewBox={\`0 0 \${size.w} \${size.h}\`} role="group" aria-label="Map of Kyoto" {...stylex.props(s.map)}>
        <defs>
          {GRIDS.map(grid => (
            <pattern key={grid.id} id={\`tp-\${grid.id}\`} width={grid.size} height={grid.size * 0.72} patternUnits="userSpaceOnUse" patternTransform={\`rotate(\${grid.turn})\`}>
              <path d={\`M0 0H\${grid.size}M0 0V\${grid.size * 0.72}\`} stroke="var(--tp-street)" strokeWidth="0.018" fill="none" />
            </pattern>
          ))}
          <pattern id="tp-base" width="0.34" height="0.26" patternUnits="userSpaceOnUse" patternTransform="rotate(1)">
            <path d="M0 0H0.34M0 0V0.26" stroke="var(--tp-street)" strokeWidth="0.018" fill="none" />
          </pattern>
        </defs>
        <g style={{transform: \`translate(\${offset.x}px, \${offset.y}px) scale(\${k})\`}} {...stylex.props(s.moving)}>
          <path d={GROUND} fill="var(--tp-land)" />
          <path d={GROUND} fill="url(#tp-base)" />
          {GRIDS.map(grid => (
            <g key={grid.id}>
              <path d={poly(grid.shape)} fill="var(--tp-land)" />
              <path d={poly(grid.shape)} fill={\`url(#tp-\${grid.id})\`} />
            </g>
          ))}
          {PARKS.map(park => <path key={park} d={park} fill="var(--tp-park)" />)}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {[KATSURA, TAKANO, KAMO].map((river, index) => <path key={\`bank-\${index}\`} d={smooth(river)} stroke="var(--tp-shore)" strokeWidth={index === 1 ? 0.13 : 0.22} />)}
            {[KATSURA, TAKANO, KAMO].map((river, index) => <path key={\`river-\${index}\`} d={smooth(river)} stroke="var(--tp-water)" strokeWidth={index === 1 ? 0.09 : 0.17} />)}
            {AVENUES.map((avenue, index) => <path key={\`edge-\${index}\`} d={smooth(avenue)} stroke="var(--tp-avenue-edge)" strokeWidth="0.062" />)}
            {AVENUES.map((avenue, index) => <path key={\`road-\${index}\`} d={smooth(avenue)} stroke="var(--tp-avenue)" strokeWidth="0.042" />)}
            <path d={smooth(RAIL)} stroke="var(--tp-place)" strokeWidth="0.05" />
            <path d={smooth(RAIL)} stroke="var(--tp-halo)" strokeWidth="0.022" strokeDasharray="0.12 0.12" strokeLinecap="butt" />
            <path d={smooth(KARASUMA)} stroke="var(--tp-subway)" strokeWidth="0.022" />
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
                  <path d={path} stroke="var(--tp-route-edge)" strokeWidth={8.5 / k} />
                  <path d={path} stroke="var(--tp-petal)" strokeWidth={5 / k} />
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
            const isShown = box.left > 4 && box.right < size.w - 4 && box.top > 4 && k >= district.from && !isCrossed && !taken.some(other => hits(box, other));
            return (
              <g key={district.name} style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}} {...stylex.props(s.moving)}>
                <text opacity={isShown ? 0.85 : 0} {...stylex.props(s.district, s.fading)}>{district.name}</text>
              </g>
            );
          })}
          {k > 90 &&
            [[9.1, 2.4], [9.1, 4.86], [9.08, 7.3]].map(([x, y]) => {
              const point = toScreen([x, y]);
              const box = {left: point.x - 14, right: point.x + 14, top: point.y - 10, bottom: point.y + 10};
              if (taken.some(other => hits(box, other))) return null;
              return (
                <g key={y} style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}} {...stylex.props(s.moving)}>
                  <rect x="-12" y="-10" width="24" height="20" rx="6" fill="var(--tp-subway)" />
                  <text y="4.8" {...stylex.props(s.lineText)}>K</text>
                </g>
              );
            })}
          {RIVERS.map(river => {
            const point = toScreen(river.spot);
            const box = {left: point.x - 48, right: point.x + 48, top: point.y - 14, bottom: point.y + 5};
            const isShown = box.left > 4 && box.right < size.w - 4 && box.top > 4 && k > 50 && !taken.some(other => hits(box, other)) && !route.some(({x, y}) => x > box.left && x < box.right && y > box.top && y < box.bottom);
            return (
              <g key={river.spot[1]} style={{transform: \`translate(\${point.x}px, \${point.y}px)\`}} {...stylex.props(s.moving)}>
                <text opacity={isShown ? 1 : 0} {...stylex.props(s.water, s.fading)}>{river.name}</text>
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
                {isOn && <circle r="22" fill="var(--tp-petal)" opacity="0.35" />}
                <circle r="16" fill="var(--tp-petal)" stroke="var(--tp-route-edge)" strokeWidth="2.5" />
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
  const [savedIds, setSavedIds] = useState(['path', 'ginkaku', 'heian', 'garden', 'teramachi']);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lifted, setLifted] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);

  const day = days[dayIndex];
  const visits = useMemo(() => schedule(day), [day]);
  const offer = useMemo(() => shorterOrder(day), [day]);
  const saved = savedIds.map(placeOf);
  const yen = day.stops.reduce((sum, stop) => sum + placeOf(stop.id).yen, 0);
  const tripYen = days.reduce((sum, item) => sum + item.stops.reduce((part, stop) => part + placeOf(stop.id).yen, 0), 0);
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
      <div {...stylex.props(s.hero)}>
        <img src={CITY_PHOTO} alt="A stone lane of wooden townhouses in Kyoto at dusk, lanterns lit, under cherry blossom" {...stylex.props(s.heroPhoto)} />
        <div {...stylex.props(s.heroScrim)} />
        <div style={{'--color-text-primary': '#FFFFFF'} as CSSProperties} {...stylex.props(s.trip)}>
          <Mark />
          <div>
            <Heading level={3} accessibilityLevel={1}>Five days in Kyoto</Heading>
            <span {...stylex.props(s.tripSub, s.num)}>April 5 to 9, about ¥{tripYen.toLocaleString('en-US')} each</span>
          </div>
        </div>
      </div>
      <div {...stylex.props(s.planTop)}>
        <div role="tablist" aria-label="Day" {...stylex.props(s.days)}>
          {days.map((item, index) => (
            <button
              key={item.date}
              type="button"
              role="tab"
              aria-selected={index === dayIndex}
              aria-label={\`\${item.weekday}, April \${item.date}, \${item.stops.length} stops\`}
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
          <h2 {...stylex.props(s.dayTitle)}>{day.title}</h2>
          {visits.length > 0 && (
            <span aria-live="polite" {...stylex.props(s.sub, s.num)}>
              Until {clock(visits[visits.length - 1].leave)}, {walked.toFixed(1)} km on foot, ¥{yen.toLocaleString('en-US')}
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
                        visit.leg.mode === 'bus' && s.legRide,
                        visit.leg.mode === 'train' && s.legTrain,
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
                        {span(visit.stop.stay)}, {visit.place.yen === 0 ? 'free' : \`¥\${visit.place.yen.toLocaleString('en-US')}\`}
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
                      {day.stops.length === 0 ? \`\${span(item.stay)}, \${item.yen === 0 ? 'free' : \`¥\${item.yen.toLocaleString('en-US')}\`}\` : adds <= 0 ? 'On your way' : \`\${adds} min more travel\`}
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