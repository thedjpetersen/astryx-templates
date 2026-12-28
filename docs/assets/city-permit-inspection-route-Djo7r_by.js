var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * City Permit Inspection Route: one building inspector's day on a parcel map.
 *
 * Frame: LayoutHeader (mark, inspector, day) | LayoutPanel start 352: stops in
 * driving order with the drive between them | LayoutContent: the parcel map,
 * edge to edge | LayoutPanel end 384: the stop, its site plan and checklist.
 *
 * Arrival times come from the order, the streets and the time on site. Moving a
 * stop redraws the route and every later time. Marking a check as failed swaps
 * the pass button for booking the next visit.
 *
 * Responsive contract:
 * - >=1100px: list, map and stop side by side.
 * - <1100px: map over list; opening a stop takes the whole page, with Back.
 *
 * Container policy: rows and one full-bleed map. Only map pins float.
 *
 * Color policy: tokens plus survey blue for the route. Red means failed or
 * late, green means passed, and both always come with a word or glyph.
 *
 * Fixture policy: fixed stops and a computed street grid; no clock, no tiles.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, CheckIcon, PhoneIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= STREETS =============

const AVENUE_GAP = 134;
const STREET_GAP = 112;
const ROAD = 20;
const AVENUES = ['Ash', 'Birch', 'Cedar', 'Dogwood', 'Elm', 'Fir'];
const LOTS = 4;

/** Everything the inspector visits sits in this square; the map grows past it. */
const FOCUS = {x: -62, y: -96, size: 742};

interface Place {
  column: number;
  row: number;
  /** 0 to 3 face the street above, 4 to 7 the street below. */
  lot: number;
}

interface Point {
  x: number;
  y: number;
}

function lotBox({column, row, lot}: Place) {
  const width = (AVENUE_GAP - ROAD) / LOTS;
  const height = (STREET_GAP - ROAD) / 2;
  return {
    x: column * AVENUE_GAP + ROAD / 2 + (lot % LOTS) * width,
    y: row * STREET_GAP + ROAD / 2 + (lot >= LOTS ? height : 0),
    width,
    height,
  };
}

/** The spot on the road in front of a lot. */
function curb(place: Place): Point {
  const box = lotBox(place);
  return {x: box.x + box.width / 2, y: (place.row + (place.lot >= LOTS ? 1 : 0)) * STREET_GAP};
}

/** Drive along the street, one avenue, then the next street. */
function drive(from: Point, to: Point): {points: Point[]; minutes: number} {
  let points = [from, to];
  if (from.y !== to.y) {
    const middle = (from.x + to.x) / 2;
    const between = Math.round(middle / AVENUE_GAP) * AVENUE_GAP;
    points = [from, {x: between, y: from.y}, {x: between, y: to.y}, to];
  }
  const far = points.slice(1).reduce((sum, point, i) => sum + Math.abs(point.x - points[i].x) + Math.abs(point.y - points[i].y), 0);
  return {points, minutes: Math.max(3, Math.round(far / 42) + 2)};
}

/** Parcels and rooftops for the whole visible city, as two paths. */
function drawCity(): {lots: string; roofs: string} {
  const lots: string[] = [];
  const roofs: string[] = [];
  for (let column = -7; column < 13; column++) {
    for (let row = -4; row < 11; row++) {
      if (column === 2 && row === 2) continue;
      for (let lot = 0; lot < LOTS * 2; lot++) {
        const box = lotBox({column, row, lot});
        const mix = Math.abs((column * 31 + row * 17 + lot * 13 + column * row * 7) % 11);
        lots.push(\`M\${box.x} \${box.y}h\${box.width}v\${box.height}h\${-box.width}z\`);
        if (mix === 0) continue;
        const wide = box.width - 8 - (mix % 3) * 2;
        const deep = 17 + (mix % 5) * 2.5;
        const x = box.x + 4;
        const y = lot >= LOTS ? box.y + box.height - deep - 7 : box.y + 7;
        const notch = mix % 2 === 0 ? wide * 0.4 : 0;
        roofs.push(notch ? \`M\${x} \${y}h\${wide}v\${deep}h\${-notch}v\${-6}h\${notch - wide}z\` : \`M\${x} \${y}h\${wide}v\${deep}h\${-wide}z\`);
      }
    }
  }
  return {lots: lots.join(''), roofs: roofs.join('')};
}

const CITY = drawCity();

// ============= STOPS =============

interface Check {
  id: string;
  label: string;
  /** What usually goes wrong, offered as one-tap notes. */
  faults: [string, string];
}

interface SitePlan {
  lot: [number, number];
  house: [number, number, number, number];
  work: [number, number, number, number];
  note: string;
}

interface Stop {
  id: string;
  address: string;
  job: string;
  permit: string;
  builder: string;
  place: Place;
  onSite: number;
  /** Minutes after midnight the owner agreed to. */
  slot: [number, number];
  plan: SitePlan;
  checks: Check[];
}

const STOPS: Stop[] = [
  {
    id: 'alder',
    address: '118 2nd Street',
    job: 'Kitchen wiring',
    permit: 'E-4418',
    builder: 'Lena Fischer Electric',
    place: {column: 0, row: 1, lot: 2},
    onSite: 35,
    slot: [480, 540],
    plan: {lot: [50, 110], house: [8, 34, 34, 46], work: [24, 60, 18, 20], note: 'Kitchen'},
    checks: [
      {id: 'gfci', label: 'Shock-protected outlets near water', faults: ['Outlet by the sink isn’t protected', 'Test button doesn’t trip']},
      {id: 'staple', label: 'Cables stapled every 4 feet', faults: ['Loose run over the pantry', 'Staples too far apart']},
      {id: 'panel', label: 'Panel circuits labeled', faults: ['Labels missing', 'Labels don’t match']},
    ],
  },
  {
    id: 'quince',
    address: '240 1st Street',
    job: 'Backyard deck footings',
    permit: 'B-2207',
    builder: 'Pine & Post Decks',
    place: {column: 1, row: 0, lot: 2},
    onSite: 30,
    slot: [510, 600],
    plan: {lot: [50, 110], house: [7, 44, 36, 40], work: [10, 18, 30, 24], note: 'Deck'},
    checks: [
      {id: 'depth', label: 'Holes at least 36 inches deep', faults: ['Two holes stop at 28 inches', 'Water in the holes']},
      {id: 'width', label: 'Holes 12 inches across', faults: ['Corner hole is too narrow', 'Sides have caved in']},
      {id: 'setback', label: 'Deck 5 feet from the lot line', faults: ['3 feet on the east side', 'Lot line isn’t marked']},
    ],
  },
  {
    id: 'harbor',
    address: '431 2nd Street',
    job: 'Two-bath addition, pipes',
    permit: 'P-1934',
    builder: 'Okafor Plumbing',
    place: {column: 3, row: 1, lot: 1},
    onSite: 45,
    slot: [570, 630],
    plan: {lot: [60, 120], house: [8, 48, 30, 48], work: [38, 58, 16, 32], note: 'Addition'},
    checks: [
      {id: 'test', label: 'Pipes hold pressure for 15 minutes', faults: ['Lost 4 pounds in 10 minutes', 'Gauge wasn’t attached']},
      {id: 'slope', label: 'Drains slope a quarter inch per foot', faults: ['Shower drain runs flat', 'Tub drain slopes back']},
      {id: 'vent', label: 'Every fixture is vented', faults: ['Second sink has no vent', 'Vent ends inside the attic']},
      {id: 'plate', label: 'Steel plates where pipes cross studs', faults: ['Plates missing on the north wall', 'Plates too short']},
      {id: 'pan', label: 'Shower pan holds water', faults: ['Pan leaks at the corner', 'Pan wasn’t filled']},
    ],
  },
  {
    id: 'linden',
    address: '184 5th Street',
    job: 'Garage foundation',
    permit: 'B-2215',
    builder: 'Moreau Concrete',
    place: {column: 0, row: 4, lot: 1},
    onSite: 30,
    slot: [690, 750],
    plan: {lot: [50, 110], house: [7, 50, 36, 42], work: [20, 14, 24, 24], note: 'Garage'},
    checks: [
      {id: 'steel', label: 'Steel bars tied and off the ground', faults: ['Bars resting on dirt', 'Corners not tied']},
      {id: 'forms', label: 'Forms braced and level', faults: ['West form is bowed', 'Out of level by an inch']},
      {id: 'line', label: 'Garage 3 feet from the lot line', faults: ['Only 2 feet at the rear', 'Survey pins missing']},
    ],
  },
  {
    id: 'cafe',
    address: '512 3rd Street',
    job: 'Café kitchen hood, final',
    permit: 'M-0771',
    builder: 'Bright Air Mechanical',
    place: {column: 4, row: 2, lot: 2},
    onSite: 40,
    slot: [660, 720],
    plan: {lot: [60, 100], house: [4, 14, 52, 78], work: [36, 20, 18, 18], note: 'Hood'},
    checks: [
      {id: 'pull', label: 'Hood pulls smoke at full speed', faults: ['Smoke drifts past the front edge', 'Fan won’t reach high']},
      {id: 'gas', label: 'Gas shuts off when the alarm trips', faults: ['Valve stayed open', 'Alarm isn’t wired']},
      {id: 'clear', label: '18 inches clear of anything that burns', faults: ['Wood shelf is 9 inches away', 'Ceiling tile too close']},
    ],
  },
  {
    id: 'solar',
    address: '395 6th Street',
    job: 'Rooftop solar',
    permit: 'E-4431',
    builder: 'Hillside Solar',
    place: {column: 2, row: 5, lot: 3},
    onSite: 25,
    slot: [780, 960],
    plan: {lot: [50, 110], house: [6, 34, 38, 46], work: [10, 38, 30, 18], note: 'Panels'},
    checks: [
      {id: 'path', label: '3-foot path along the roof edge', faults: ['Panels run to the ridge', 'Path is 2 feet wide']},
      {id: 'off', label: 'Shutoff switch by the meter', faults: ['Switch is behind the gate', 'No label on the switch']},
      {id: 'ground', label: 'Frames are grounded', faults: ['Last row isn’t connected', 'Clamp is loose']},
    ],
  },
  {
    id: 'heater',
    address: '477 4th Street',
    job: 'Water heater swap',
    permit: 'P-1940',
    builder: 'Owner doing the work',
    place: {column: 3, row: 3, lot: 0},
    onSite: 20,
    slot: [720, 780],
    plan: {lot: [50, 110], house: [7, 34, 36, 44], work: [8, 62, 12, 14], note: 'Heater'},
    checks: [
      {id: 'strap', label: 'Tank strapped top and bottom', faults: ['Only one strap', 'Straps into drywall only']},
      {id: 'relief', label: 'Relief pipe ends near the floor', faults: ['Pipe stops at 3 feet', 'Pipe is capped']},
      {id: 'flue', label: 'Flue rises all the way out', faults: ['Flue sags in the middle', 'Joint isn’t screwed']},
    ],
  },
];

const VISITS = [
  {id: 'fri', day: 'Friday', date: 'Jul 17', time: '8:30 AM'},
  {id: 'mon', day: 'Monday', date: 'Jul 20', time: '10:00 AM'},
  {id: 'tue', day: 'Tuesday', date: 'Jul 21', time: '1:30 PM'},
];

const STATION: Point = {x: 0, y: 224};
const DAY_START = 480;

type Mark = 'pass' | 'fail';

interface Result {
  marks: Record<string, Mark>;
  notes: Record<string, string>;
  /** Null while the stop is still open. */
  end: 'passed' | 'failed' | null;
  visit: string;
}

const BLANK: Result = {marks: {}, notes: {}, end: null, visit: 'mon'};

const FIRST_RESULTS: Record<string, Result> = {
  alder: {marks: {gfci: 'pass', staple: 'pass', panel: 'pass'}, notes: {}, end: 'passed', visit: 'mon'},
  quince: {marks: {depth: 'fail', width: 'pass', setback: 'pass'}, notes: {depth: 'Two holes stop at 28 inches'}, end: 'failed', visit: 'mon'},
  harbor: {marks: {test: 'pass', slope: 'pass', vent: 'fail'}, notes: {vent: 'Second sink has no vent'}, end: null, visit: 'mon'},
};

interface Leg {
  stop: Stop;
  arrive: number;
  minutes: number;
  points: Point[];
  late: number;
}

/** An early inspector waits for the owner; a late one starts at once. */
function planDay(order: string[]): Leg[] {
  let at = STATION;
  let time = DAY_START;
  return order.map(id => {
    const stop = STOPS.find(one => one.id === id)!;
    const to = curb(stop.place);
    const {points, minutes} = drive(at, to);
    const arrive = Math.max(time + minutes, stop.slot[0]);
    time = arrive + stop.onSite;
    at = to;
    return {stop, arrive, minutes, points, late: Math.max(0, arrive - stop.slot[1])};
  });
}

function dayCost(legs: Leg[]): number {
  const last = legs[legs.length - 1];
  return legs.reduce((sum, leg) => sum + leg.minutes + leg.late * 20, 0) + (last.arrive + last.stop.onSite) * 0.5;
}

function shuffles(ids: string[]): string[][] {
  if (ids.length < 2) return [ids];
  return ids.flatMap(id => shuffles(ids.filter(one => one !== id)).map(rest => [id, ...rest]));
}

function bestOrder(fixed: string[], open: string[]): string[] {
  let best = [...fixed, ...open];
  let cost = dayCost(planDay(best));
  for (const rest of shuffles(open)) {
    const next = [...fixed, ...rest];
    const price = dayCost(planDay(next));
    if (price < cost - 0.01) [best, cost] = [next, price];
  }
  return best;
}

function clock(minutes: number, isShort = false): string {
  const hour = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const words = \`\${hour > 12 ? hour - 12 : hour}\${rest || !isShort ? \`:\${String(rest).padStart(2, '0')}\` : ''}\`;
  return isShort ? words : \`\${words} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function slotWords([from, to]: [number, number]): string {
  return \`\${clock(from, true)} to \${clock(to, true)}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1B4FA8, #8DB8FF)',
  '--color-text-accent': 'light-dark(#1B4FA8, #8DB8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1D3D)',
  '--color-accent-muted': 'light-dark(#EAF1FC, #1A2740)',
  '--color-background-body': 'light-dark(#FFFFFF, #111417)',
  '--color-background-surface': 'light-dark(#FFFFFF, #111417)',
  '--color-text-secondary': 'light-dark(#57606A, #A3ACB6)',
  '--map-road': 'light-dark(#FFFFFF, #2B3138)',
  '--map-lot': 'light-dark(#EDEFEA, #181C1F)',
  '--map-lot-line': 'light-dark(#D9DDD3, #262C31)',
  '--map-roof': 'light-dark(#D3D8CE, #2A3136)',
  '--map-park': 'light-dark(#CFE5C8, #1C3324)',
  '--map-tree': 'light-dark(#9CC593, #2F5A3B)',
  '--map-water': 'light-dark(#BFDDEE, #16303F)',
  '--map-label': 'light-dark(#68717A, #98A2AC)',
  '--pin': 'light-dark(#FFFFFF, #1A2027)',
  '--good': 'light-dark(#1A7345, #6FD49B)',
  '--bad': 'light-dark(#B3261E, #FF9C92)',
  '--good-wash': 'light-dark(#E6F4EB, #17301F)',
  '--bad-wash': 'light-dark(#FDECEA, #3A1B1A)',
} as CSSProperties;

const STACKED = '@media (max-width: 1099px)';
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

  // ---- list ----
  listHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32, paddingInline: {default: 20, [PHONE]: 16}, paddingBlockStart: 16, paddingBlockEnd: 8},
  listTitle: {fontSize: 16, lineHeight: '22px'},
  list: {margin: 0, padding: 0, paddingInline: 8, paddingBlockEnd: 24, listStyle: 'none'},
  drive: {position: 'relative', display: 'flex', alignItems: 'center', height: 26, paddingInlineStart: {default: 54, [PHONE]: 50}, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  road: {position: 'absolute', insetInlineStart: {default: 25, [PHONE]: 21}, insetBlock: -6, width: 2, backgroundColor: 'var(--color-border-emphasized)'},
  roadAhead: {backgroundColor: 'var(--color-accent)'},
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    columnGap: 14,
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: {default: 12, [PHONE]: 8},
    paddingBlock: 9,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  badge: {
    position: 'relative',
    zIndex: 1,
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    boxSizing: 'border-box',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    borderRadius: '50%',
    backgroundColor: 'var(--pin)',
    color: 'var(--color-text-accent)',
    fontSize: 14,
    fontWeight: 700,
    lineHeight: 1,
  },
  badgeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  badgeGood: {borderColor: 'var(--good)', color: 'var(--good)'},
  badgeBad: {borderColor: 'var(--bad)', color: 'var(--bad)'},
  rowWords: {minWidth: 0},
  address: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  small: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  time: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600, textAlign: 'end', whiteSpace: 'nowrap'},
  timeNote: {display: 'block', fontSize: 13, lineHeight: '20px', textAlign: 'end', whiteSpace: 'nowrap', color: 'var(--color-text-secondary)'},
  good: {color: 'var(--good)'},
  bad: {color: 'var(--bad)'},
  order: {display: 'flex', gap: 4, paddingInlineStart: {default: 50, [PHONE]: 46}, paddingBlock: 4},

  // ---- map ----
  center: {display: 'flex', flexDirection: 'column', height: {default: '100%', [STACKED]: 'auto'}, minHeight: 0},
  map: {position: 'relative', overflow: 'hidden', flexShrink: 0, height: {default: '100%', [STACKED]: 380, [PHONE]: 290}, backgroundColor: 'var(--map-road)'},
  svg: {position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit'},
  pin: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    width: 30,
    height: 30,
    boxSizing: 'border-box',
    padding: 0,
    transform: 'translate(-50%, -50%)',
    borderWidth: 2.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    borderRadius: '50%',
    backgroundColor: 'var(--pin)',
    color: 'var(--color-text-accent)',
    boxShadow: 'var(--shadow-med)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 700,
    lineHeight: 1,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  pinOn: {width: 40, height: 40, zIndex: 2, fontSize: 17},
  station: {borderRadius: 8, borderColor: 'var(--map-label)', color: 'var(--color-text-secondary)', cursor: 'default'},
  pinAt: (left: number, top: number) => ({left, top}),
  tag: {
    position: 'absolute',
    zIndex: 3,
    transform: 'translate(-50%, 27px)',
    paddingInline: 10,
    paddingBlock: 4,
    borderRadius: 8,
    backgroundColor: 'var(--pin)',
    boxShadow: 'var(--shadow-med)',
    fontSize: 13,
    fontWeight: 600,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },

  // ---- stop ----
  stop: {display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box'},
  stopBody: {flexGrow: 1, width: '100%', maxWidth: 640, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 20},
  back: {marginBlockStart: -8, marginBlockEnd: 8, marginInlineStart: -8},
  stopTitle: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  builder: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 4},
  site: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 14, borderRadius: 10, backgroundColor: 'var(--map-lot)'},
  sectionTitle: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBlockStart: 22, marginBlockEnd: 4},
  h3: {fontSize: 16, lineHeight: '22px'},
  checks: {margin: 0, padding: 0, listStyle: 'none'},
  check: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingBlock: 9},
  checkFirst: {borderTopWidth: 0},
  checkLine: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12},
  checkLabel: {fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  marks: {display: 'flex', gap: 6},
  mark: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 36,
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  markGood: {borderColor: 'var(--good)', backgroundColor: {default: 'var(--good-wash)', ':hover': 'var(--good-wash)'}, color: 'var(--good)'},
  markBad: {borderColor: 'var(--bad)', backgroundColor: {default: 'var(--bad-wash)', ':hover': 'var(--bad-wash)'}, color: 'var(--bad)'},
  faults: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 8},
  chip: {
    paddingInline: 10,
    paddingBlock: 6,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  chipBad: {borderColor: 'var(--bad)', color: 'var(--bad)', fontWeight: 600},
  faultNote: {display: 'block', marginBlockStart: 2, fontSize: 14, lineHeight: '20px', color: 'var(--bad)'},

  // ---- finish ----
  foot: {
    position: 'sticky',
    insetBlockEnd: 0,
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 16,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
  },
  footInner: {maxWidth: {default: 'none', [STACKED]: 592}, marginInline: 'auto'},
  visitTitle: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  visits: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBlock: 8, marginBlockEnd: 12},
  visit: {
    paddingInline: 10,
    paddingBlock: 7,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  visitOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent-muted)', boxShadow: 'inset 0 0 0 1px var(--color-accent)'},
  visitDay: {display: 'block', fontSize: 14, lineHeight: '19px', fontWeight: 600},
  visitTime: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  ended: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px', fontWeight: 600},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M5.500 17.500h17M7.500 17.500V16a6.500 6.500 0 0 1 13 0v1.500M12 10V7.500h4V10" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 21.500h10" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" />
    </svg>
  );
}

function StopGlyph({number, end}: {number: number; end: Result['end']}) {
  if (end === 'passed') return <CheckIcon size={15} strokeWidth={3} aria-label="Passed" />;
  if (end === 'failed') return <XIcon size={15} strokeWidth={3} aria-label="Failed" />;
  return <>{number}</>;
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

function pathOf(points: Point[]): string {
  return points.map((point, i) => \`\${i ? 'L' : 'M'}\${point.x} \${point.y}\`).join('');
}

const TREES = Array.from({length: 16}, (_, i) => ({x: 290 + (i % 8) * 13.4 + (i % 3), y: (i < 8 ? 248 : 312) + ((i * 5) % 9), r: 5 + ((i * 7) % 4)}));

interface CityMapProps {
  legs: Leg[];
  results: Record<string, Result>;
  selectedId: string;
  onSelect: (id: string) => void;
}

function CityMap({legs, results, selectedId, onSelect}: CityMapProps) {
  const [attach, width, height] = useSize();
  const scale = Math.min(width, height) / FOCUS.size || 1;
  const left = FOCUS.x - (width / scale - FOCUS.size) / 2;
  const top = FOCUS.y - (height / scale - FOCUS.size) / 2;
  const px = (point: Point) => [(point.x - left) * scale, (point.y - top) * scale] as const;
  const isSmall = scale < 0.7;
  const words = isSmall ? 12 / scale : 13 / scale;
  const selected = legs.find(leg => leg.stop.id === selectedId)!;
  const open = legs.filter(leg => (results[leg.stop.id] ?? BLANK).end === null);
  const [stationX, stationY] = px(STATION);
  const [tagX, tagY] = px(curb(selected.stop.place));

  return (
    <div ref={attach} {...stylex.props(s.map)} role="group" aria-label="Map of today’s stops">
      {width > 0 && (
        <>
          <svg width={width} height={height} viewBox={\`\${left} \${top} \${width / scale} \${height / scale}\`} {...stylex.props(s.svg)} aria-hidden="true">
            <path d={CITY.lots} fill="var(--map-lot)" stroke="var(--map-lot-line)" strokeWidth="1" />
            <path d={CITY.roofs} fill="var(--map-roof)" />
            <rect x={2 * AVENUE_GAP + ROAD / 2} y={2 * STREET_GAP + ROAD / 2} width={AVENUE_GAP - ROAD} height={STREET_GAP - ROAD} rx="4" fill="var(--map-park)" />
            {TREES.map(tree => (
              <circle key={\`\${tree.x} \${tree.y}\`} cx={tree.x} cy={tree.y} r={tree.r} fill="var(--map-tree)" />
            ))}
            <path d="M760 -320C740 -120 812 20 742 190S690 420 770 560 800 900 740 1100" fill="none" stroke="var(--map-road)" strokeWidth="86" />
            <path d="M760 -320C740 -120 812 20 742 190S690 420 770 560 800 900 740 1100" fill="none" stroke="var(--map-water)" strokeWidth="66" />
            {[-1, 1, 3, 5, 7].map(row => (
              <path key={row} d={\`M630 \${row * STREET_GAP}H860\`} stroke="var(--map-road)" strokeWidth="14" />
            ))}

            <rect {...lotBox(selected.stop.place)} fill="var(--color-accent-muted)" stroke="var(--color-accent)" strokeWidth={2 / scale} />

            <g fontSize={words} fill="var(--map-label)" fontWeight="500" stroke="var(--map-road)" strokeWidth={4 / scale} paintOrder="stroke" strokeLinejoin="round">
              {(isSmall ? [] : AVENUES).map((name, i) => (
                <text key={name} transform={\`translate(\${i * AVENUE_GAP + words * 0.35} \${Math.max(top, -300) + 12 / scale}) rotate(-90)\`} textAnchor="end">
                  {name}
                </text>
              ))}
              {['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'].map((name, i) => (
                <text key={name} x={left + 10 / scale} y={i * STREET_GAP + words * 0.35}>
                  {name}
                </text>
              ))}
              <text x={3 * AVENUE_GAP - AVENUE_GAP / 2} y={2.5 * STREET_GAP + 5} textAnchor="middle" stroke="none" fill="var(--color-text-primary)">
                {isSmall ? 'Park' : 'Orchard Park'}
              </text>
            </g>

            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {legs.map((leg, i) => {
                const isDone = !open.includes(leg) || leg === open[0];
                return <path key={leg.stop.id} d={pathOf(leg.points)} stroke={isDone ? 'var(--map-label)' : 'var(--color-accent)'} strokeWidth={(isDone ? 3 : 5) / Math.min(1.1, scale + 0.2)} strokeDasharray={isDone ? \`1 \${8}\` : undefined} opacity={isDone ? 0.8 : 1 - i * 0.02} />;
              })}
            </g>
          </svg>
          <span {...stylex.props(s.pin, s.pinAt(stationX, stationY), s.station)} role="img" aria-label="City hall, where the day starts">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 6.500 8 2.500l6 4M3 13.500h10M4.500 8v4M8 8v4M11.500 8v4" />
            </svg>
          </span>
          {legs.map((leg, i) => {
            const [x, y] = px(curb(leg.stop.place));
            const end = (results[leg.stop.id] ?? BLANK).end;
            const isOn = leg.stop.id === selectedId;
            return (
              <button
                key={leg.stop.id}
                type="button"
                aria-label={\`Stop \${i + 1}, \${leg.stop.address}\`}
                aria-pressed={isOn}
                onClick={() => onSelect(leg.stop.id)}
                {...stylex.props(s.pin, s.pinAt(x, y), end === 'passed' && s.badgeGood, end === 'failed' && s.badgeBad, isOn && s.pinOn, isOn && end === null && s.badgeOn)}>
                <StopGlyph number={i + 1} end={end} />
              </button>
            );
          })}
          {!isSmall && <span {...stylex.props(s.tag, s.pinAt(tagX, tagY))}>{selected.stop.address}</span>}
        </>
      )}
    </div>
  );
}

/** The lot from above, street at the bottom, with the permitted work marked. */
function Site({stop}: {stop: Stop}) {
  const {lot, house, work, note} = stop.plan;
  const k = 1.42;
  const width = 336;
  const height = 196;
  const x0 = (width - lot[1] * k) / 2;
  const y0 = (height - lot[0] * k) / 2 - 2;
  // The lot is drawn lying down: its depth runs left to right, street at right.
  const box = ([x, y, w, h]: [number, number, number, number]) => ({x: x0 + y * k, y: y0 + x * k, width: h * k, height: w * k});
  const worked = box(work);
  const middle = worked.x + worked.width / 2;
  return (
    <svg viewBox={\`0 0 \${width} \${height}\`} {...stylex.props(s.site)} role="img" aria-label={\`Lot \${lot[0]} by \${lot[1]} feet, work at the \${note.toLowerCase()}\`}>
      <defs>
        <pattern id="permit-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V6" stroke="var(--color-accent)" strokeWidth="2.200" />
        </pattern>
      </defs>
      <rect x={width - 40} y="0" width="40" height={height} fill="var(--map-road)" />
      <path d={\`M\${width - 20} 0V\${height}\`} stroke="var(--map-lot-line)" strokeWidth="1.500" strokeDasharray="9 8" />
      <path d={\`M0 \${y0}H\${width - 40}M0 \${y0 + lot[0] * k}H\${width - 40}\`} stroke="var(--map-lot-line)" strokeWidth="1.500" />
      <rect x={x0} y={y0} width={lot[1] * k} height={lot[0] * k} fill="var(--pin)" stroke="var(--map-label)" strokeWidth="1.500" strokeDasharray="7 3 2 3" />
      <rect {...box(house)} fill="var(--map-roof)" />
      <rect {...worked} fill="url(#permit-hatch)" stroke="var(--color-accent)" strokeWidth="2" />
      <g fontSize="13" fill="var(--color-text-primary)" fontWeight="600">
        <path d={\`M\${middle} \${worked.y}V\${y0 - 9}\`} stroke="var(--color-accent)" strokeWidth="1.500" />
        <text x={middle} y={y0 - 14} textAnchor="middle">
          {note}
        </text>
      </g>
      <g fontSize="12" fill="var(--map-label)">
        <text x={x0 + (lot[1] * k) / 2} y={y0 + lot[0] * k + 17} textAnchor="middle">
          {lot[1]} ft
        </text>
        <text x={x0 - 8} y={y0 + (lot[0] * k) / 2 + 4} textAnchor="end">
          {lot[0]} ft
        </text>
      </g>
    </svg>
  );
}

interface StopViewProps {
  leg: Leg;
  number: number;
  result: Result;
  isNext: boolean;
  onBack?: () => void;
  onChange: (patch: Partial<Result>) => void;
  onFinish: (end: Result['end']) => void;
}

function StopView({leg, number, result, isNext, onBack, onChange, onFinish}: StopViewProps) {
  const {stop} = leg;
  const failed = stop.checks.filter(check => result.marks[check.id] === 'fail');
  const left = stop.checks.filter(check => !result.marks[check.id]).length;
  const visit = VISITS.find(one => one.id === result.visit)!;
  const isOpen = result.end === null;
  const setMark = (id: string, mark: Mark) => {
    const marks = {...result.marks};
    if (marks[id] === mark) delete marks[id];
    else marks[id] = mark;
    const faults = stop.checks.find(check => check.id === id)!.faults;
    onChange({marks, notes: mark === 'fail' && !result.notes[id] ? {...result.notes, [id]: faults[0]} : result.notes});
  };

  return (
    <div {...stylex.props(s.stop)}>
      <div {...stylex.props(s.stopBody)}>
        {onBack && (
          <div {...stylex.props(s.back)}>
            <Button label="All stops" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} />
          </div>
        )}
        <Heading level={2} xstyle={s.stopTitle}>
          {stop.address}
        </Heading>
        <span {...stylex.props(s.small)}>
          {stop.job}, permit {stop.permit}
        </span>
        <div {...stylex.props(s.builder)}>
          <span {...stylex.props(s.small)}>{stop.builder}</span>
          <Button label={\`Call \${stop.builder}\`} variant="secondary" size="sm" href="tel:5550100" icon={<Icon icon={PhoneIcon} size="xsm" />}>
            Call
          </Button>
        </div>
        <Site stop={stop} />
        <div {...stylex.props(s.sectionTitle)}>
          <Heading level={3} xstyle={s.h3}>
            Checks
          </Heading>
          <span {...stylex.props(s.note)} aria-live="polite">
            {left === 0 ? 'All checked' : \`\${left} left\`}
          </span>
        </div>
        <ul {...stylex.props(s.checks)}>
          {stop.checks.map((check, i) => {
            const mark = result.marks[check.id];
            return (
              <li key={check.id} {...stylex.props(s.check, i === 0 && s.checkFirst)}>
                <div {...stylex.props(s.checkLine)}>
                  <span {...stylex.props(s.checkLabel)}>
                    {check.label}
                    {!isOpen && mark === 'fail' && <span {...stylex.props(s.faultNote)}>{result.notes[check.id]}</span>}
                  </span>
                  <span {...stylex.props(s.marks)}>
                    {(isOpen || mark === 'pass') && (
                      <button type="button" disabled={!isOpen} aria-label={\`Pass: \${check.label}\`} aria-pressed={mark === 'pass'} onClick={() => setMark(check.id, 'pass')} {...stylex.props(s.mark, mark === 'pass' && s.markGood)}>
                        <CheckIcon size={18} strokeWidth={2.4} />
                      </button>
                    )}
                    {(isOpen || mark === 'fail') && (
                      <button type="button" disabled={!isOpen} aria-label={\`Fail: \${check.label}\`} aria-pressed={mark === 'fail'} onClick={() => setMark(check.id, 'fail')} {...stylex.props(s.mark, mark === 'fail' && s.markBad)}>
                        <XIcon size={18} strokeWidth={2.4} />
                      </button>
                    )}
                  </span>
                </div>
                {isOpen && mark === 'fail' && (
                  <div {...stylex.props(s.faults)} role="group" aria-label="What’s wrong">
                    {check.faults.map(fault => (
                      <button key={fault} type="button" aria-pressed={result.notes[check.id] === fault} onClick={() => onChange({notes: {...result.notes, [check.id]: fault}})} {...stylex.props(s.chip, result.notes[check.id] === fault && s.chipBad)}>
                        {fault}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div {...stylex.props(s.foot)}>
        <div {...stylex.props(s.footInner)}>
          {!isOpen && (
            <div {...stylex.props(s.ended)}>
              <span {...stylex.props(result.end === 'passed' ? s.good : s.bad)}>{result.end === 'passed' ? 'Passed' : \`Going back \${visit.day}, \${visit.time}\`}</span>
              <Button label="Reopen" variant="secondary" onClick={() => onFinish(null)} />
            </div>
          )}
          {isOpen && !isNext && <span {...stylex.props(s.note)}>Stop {number}, arriving about {clock(leg.arrive)}.</span>}
          {isOpen && isNext && failed.length > 0 && (
            <>
              <span id="visit-title" {...stylex.props(s.visitTitle)}>
                Come back
              </span>
              <div {...stylex.props(s.visits)} role="group" aria-labelledby="visit-title">
                {VISITS.map(one => (
                  <button key={one.id} type="button" aria-pressed={one.id === visit.id} onClick={() => onChange({visit: one.id})} {...stylex.props(s.visit, one.id === visit.id && s.visitOn)}>
                    <span {...stylex.props(s.visitDay)}>{one.day}</span>
                    <span {...stylex.props(s.visitTime)}>{one.date}</span>
                    <span {...stylex.props(s.visitTime)}>{one.time}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {isOpen && isNext && (
            <Button
              label={left > 0 ? \`\${left} \${left === 1 ? 'check' : 'checks'} to go\` : failed.length > 0 ? \`Fail and book \${visit.day}\` : 'Pass inspection'}
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={left > 0}
              onClick={() => onFinish(failed.length > 0 ? 'failed' : 'passed')}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface RouteProps {
  legs: Leg[];
  results: Record<string, Result>;
  selectedId: string | null;
  saving: number;
  onSelect: (id: string) => void;
  onMove: (id: string, by: number) => void;
  onBest: () => void;
}

function RouteList({legs, results, selectedId, saving, onSelect, onMove, onBest}: RouteProps) {
  const openIds = legs.filter(leg => (results[leg.stop.id] ?? BLANK).end === null).map(leg => leg.stop.id);
  return (
    <div>
      <div {...stylex.props(s.listHead)}>
        <Heading level={2} xstyle={s.listTitle}>
          {openIds.length === 0 ? 'All done' : \`\${openIds.length} \${openIds.length === 1 ? 'stop' : 'stops'} left\`}
        </Heading>
        {saving > 0 && <Button label="Fix the order" variant="secondary" size="sm" onClick={onBest} />}
      </div>
      <ol {...stylex.props(s.list)}>
        {legs.map((leg, i) => {
          const {stop} = leg;
          const result = results[stop.id] ?? BLANK;
          const place = openIds.indexOf(stop.id);
          const isOn = stop.id === selectedId;
          const isHere = place === 0;
          const canMove = place > 0 && isOn;
          return (
            <li key={stop.id}>
              {i > 0 && (
                <span {...stylex.props(s.drive)}>
                  <span {...stylex.props(s.road, place > 0 && s.roadAhead)} />
                  {leg.minutes} min drive
                </span>
              )}
              <button type="button" aria-current={isOn} onClick={() => onSelect(stop.id)} {...stylex.props(s.row, isOn && s.rowOn)}>
                <span {...stylex.props(s.badge, result.end === 'passed' && s.badgeGood, result.end === 'failed' && s.badgeBad, isHere && s.badgeOn)}>
                  <StopGlyph number={i + 1} end={result.end} />
                </span>
                <span {...stylex.props(s.rowWords)}>
                  <span {...stylex.props(s.address)}>{stop.address}</span>
                  <span {...stylex.props(s.small)}>{stop.job}</span>
                </span>
                <span>
                  <span {...stylex.props(s.time)}>{clock(leg.arrive)}</span>
                  {result.end === 'passed' && <span {...stylex.props(s.timeNote, s.good)}>Passed</span>}
                  {result.end === 'failed' && <span {...stylex.props(s.timeNote, s.bad)}>Failed</span>}
                  {result.end === null && isHere && <span {...stylex.props(s.timeNote)}>Here now</span>}
                  {result.end === null && !isHere && <span {...stylex.props(s.timeNote, leg.late > 0 && s.bad)}>{leg.late > 0 ? \`\${leg.late} min late\` : \`Due \${slotWords(stop.slot)}\`}</span>}
                </span>
              </button>
              {canMove && (
                <div {...stylex.props(s.order)}>
                  <Button label="Sooner" variant="ghost" size="sm" icon={<Icon icon={ArrowUpIcon} size="xsm" />} isDisabled={place === 1} onClick={() => onMove(stop.id, -1)} />
                  <Button label="Later" variant="ghost" size="sm" icon={<Icon icon={ArrowDownIcon} size="xsm" />} isDisabled={place === openIds.length - 1} onClick={() => onMove(stop.id, 1)} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ============= PAGE =============

interface Snapshot {
  order: string[];
  results: Record<string, Result>;
}

export default function CityPermitInspectionRoute() {
  const isWide = !useMediaQuery(STACKED.replace('@media ', ''));
  const [order, setOrder] = useState(() => STOPS.map(stop => stop.id));
  const [results, setResults] = useState(FIRST_RESULTS);
  const [selectedId, setSelectedId] = useState('harbor');
  const [isOpen, setIsOpen] = useState(false);
  const [past, setPast] = useState<Snapshot[]>([]);

  const legs = useMemo(() => planDay(order), [order]);
  const endOf = (id: string) => (results[id] ?? BLANK).end;
  const openIds = order.filter(id => endOf(id) === null);
  const nextId = openIds[0];
  const fixedCount = order.length - openIds.length + (openIds.length > 0 ? 1 : 0);
  const best = useMemo(() => bestOrder(order.slice(0, fixedCount), order.slice(fixedCount)), [order, fixedCount]);
  const saving = dayCost(legs) - dayCost(planDay(best));
  const late = legs.filter(leg => leg.late > 0 && endOf(leg.stop.id) === null).length;
  const leg = legs.find(one => one.stop.id === selectedId)!;
  const last = legs[legs.length - 1];

  const remember = () => setPast(list => [...list.slice(-19), {order, results}]);
  const undo = () => {
    const before = past[past.length - 1];
    setOrder(before.order);
    setResults(before.results);
    setPast(past.slice(0, -1));
  };
  const select = (id: string) => {
    setSelectedId(id);
    if (!isWide) setIsOpen(true);
  };
  const move = (id: string, by: number) => {
    remember();
    const next = order.filter(one => one !== id);
    next.splice(order.indexOf(id) + by, 0, id);
    setOrder(next);
  };
  const finish = (end: Result['end']) => {
    remember();
    setResults({...results, [selectedId]: {...(results[selectedId] ?? BLANK), end}});
    if (end === null) {
      // A reopened stop becomes the one being worked on.
      const done = order.filter(id => id !== selectedId && endOf(id) !== null);
      const open = order.filter(id => id !== selectedId && endOf(id) === null);
      setOrder([...done, selectedId, ...open]);
      return;
    }
    const following = order.find(id => id !== selectedId && endOf(id) === null);
    if (following && isWide) setSelectedId(following);
    if (!isWide) setIsOpen(false);
  };

  const stopView = (
    <StopView
      key={selectedId}
      leg={leg}
      number={legs.indexOf(leg) + 1}
      result={results[selectedId] ?? BLANK}
      isNext={selectedId === nextId}
      onBack={isWide ? undefined : () => setIsOpen(false)}
      onChange={patch => setResults({...results, [selectedId]: {...(results[selectedId] ?? BLANK), ...patch}})}
      onFinish={finish}
    />
  );
  const list = (
    <RouteList
      legs={legs}
      results={results}
      selectedId={selectedId}
      saving={saving}
      onSelect={select}
      onMove={move}
      onBest={() => {
        remember();
        setOrder(best);
      }}
    />
  );
  const hasPage = !isWide && isOpen;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Logo />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  Marisol’s route
                </Heading>
                <span {...stylex.props(s.note, late > 0 && s.bad)} aria-live="polite">
                  {late > 0 ? \`\${late} \${late === 1 ? 'stop' : 'stops'} running late\` : \`Thursday, home by \${clock(last.arrive + last.stop.onSite + drive(curb(last.stop.place), STATION).minutes)}\`}
                </span>
              </div>
              <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={352} padding={0} label="Stops">
              {list}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Route">
            {hasPage ? (
              stopView
            ) : (
              <div {...stylex.props(s.center)}>
                <CityMap legs={legs} results={results} selectedId={selectedId} onSelect={isWide ? setSelectedId : select} />
                {!isWide && list}
              </div>
            )}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={384} padding={0} label="Stop">
              {stopView}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};