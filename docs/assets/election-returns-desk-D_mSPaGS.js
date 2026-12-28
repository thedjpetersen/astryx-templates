var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Election Returns Desk: who is ahead, who will win, and is it safe to say so?
 *
 * Frame: LayoutHeader (mark, race) | LayoutContent: the count so far over a
 * county map with a time control | LayoutPanel end 356: the forecast needle,
 * the call desk, and every county by votes still to come.
 *
 * The night is a function of the clock. Each county reports in batches, small
 * ones early and cities late, so an early lead can melt. The forecast sees only
 * what has been counted: it takes the swing in counted places, applies it to
 * the rest, and grows surer as fewer votes remain. A race can be called only
 * when the trailing side wins fewer than 1 night in 200.
 *
 * Responsive contract:
 * - >=1100px: map and desk side by side.
 * - <1100px: the desk moves under the map and the page scrolls.
 * - <640px: the time control sits under the map and county names hide.
 *
 * Container policy: map first; only the time control and a county card float.
 *
 * Color policy: violet and gold for the two sides, on purpose no party colors.
 * Darker means a bigger lead; gray means nothing counted yet.
 *
 * Fixture policy: invented state, people and votes, all from fixed formulas.
 */

import {useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {CheckIcon, PauseIcon, PlayIcon, XIcon} from 'lucide-react';

// ============= THE STATE =============

type Spot = [number, number];

const WORLD = {wide: 1000, tall: 690};

const BORDER: Spot[] = [
  [60, 108],
  [300, 92],
  [520, 104],
  [572, 150],
  [690, 140],
  [748, 62],
  [905, 48],
  [936, 190],
  [908, 318],
  [948, 430],
  [898, 540],
  [772, 556],
  [706, 632],
  [566, 662],
  [420, 606],
  [246, 640],
  [112, 598],
  [88, 470],
  [124, 356],
  [72, 240],
];

const NAMES = [
  'Aldous',
  'Birch',
  'Calder',
  'Dorrit',
  'Eastmark',
  'Fallow',
  'Greaves',
  'Hale',
  'Ibsen',
  'Juniper',
  'Kestrel',
  'Larkin',
  'Moss',
  'Norwood',
  'Osprey',
  'Penrose',
  'Quarry',
  'Ransom',
  'Sable',
  'Thorne',
  'Upton',
  'Vesper',
  'Wexley',
  'Yarrow',
  'Ashby',
  'Bramble',
  'Corbin',
  'Dunmore',
  'Elder',
  'Fenwick',
  'Garnet',
  'Hollis',
  'Ivers',
  'Jessup',
  'Kirby',
  'Linden',
  'Marlow',
  'Nettle',
  'Orchard',
  'Pike',
  'Quill',
  'Rook',
];

const CITIES: {name: string; spot: Spot; size: number}[] = [
  {name: 'Carrow City', spot: [560, 390], size: 190000},
  {name: 'Port Ellery', spot: [850, 250], size: 130000},
  {name: 'Saint Orrin', spot: [250, 500], size: 78000},
];

/** A fixed pseudo-random number from 0 to 1. */
function noise(a: number, b: number): number {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function isInside([x, y]: Spot, shape: Spot[]): boolean {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[i];
    const [bx, by] = shape[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** Keeps the part of a shape that is nearer to one seat than to another. */
function cut(shape: Spot[], mine: Spot, other: Spot): Spot[] {
  const mid: Spot = [(mine[0] + other[0]) / 2, (mine[1] + other[1]) / 2];
  const side = ([x, y]: Spot) =>
    (x - mid[0]) * (mine[0] - other[0]) + (y - mid[1]) * (mine[1] - other[1]);
  const kept: Spot[] = [];
  shape.forEach((from, i) => {
    const to = shape[(i + 1) % shape.length];
    const a = side(from);
    const b = side(to);
    if (a >= 0) kept.push(from);
    if (a >= 0 !== b >= 0)
      kept.push([
        from[0] + ((to[0] - from[0]) * a) / (a - b),
        from[1] + ((to[1] - from[1]) * a) / (a - b),
      ]);
  });
  return kept;
}

/** Bends an edge the same way whichever county draws it, so neighbors still meet. */
function bend(from: Spot, to: Spot, depth: number): Spot[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (depth === 0 || length < 14) return [from];
  const isFlipped = from[0] + from[1] * 0.01 > to[0] + to[1] * 0.01;
  const [a, b] = isFlipped ? [to, from] : [from, to];
  const push =
    (noise(Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)) - 0.5) * length * 0.13;
  const mid: Spot = [
    (a[0] + b[0]) / 2 - ((b[1] - a[1]) / length) * push,
    (a[1] + b[1]) / 2 + ((b[0] - a[0]) / length) * push,
  ];
  return [...bend(from, mid, depth - 1), ...bend(mid, to, depth - 1)];
}

interface County {
  id: number;
  name: string;
  path: string;
  center: Spot;
  votes: number;
  urban: number;
  /** Minutes after 8 PM when the first and last batches land. */
  first: number;
  last: number;
}

const COUNTIES: County[] = (() => {
  const seats: Spot[] = [];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 9; column++) {
      const seat: Spot = [
        96 + column * 104 + (row % 2) * 26 + (noise(column, row) - 0.5) * 44,
        128 + row * 116 + (noise(row + 9, column + 3) - 0.5) * 40,
      ];
      if (isInside(seat, BORDER)) seats.push(seat);
    }
  }
  return seats.map((seat, i) => {
    const cell = seats.reduce(
      (shape, other) => (other === seat ? shape : cut(shape, seat, other)),
      BORDER,
    );
    const line = cell.flatMap((spot, j) => bend(spot, cell[(j + 1) % cell.length], 3));
    const center: Spot = [
      line.reduce((sum, spot) => sum + spot[0], 0) / line.length,
      line.reduce((sum, spot) => sum + spot[1], 0) / line.length,
    ];
    const pulls = CITIES.map(city =>
      Math.exp(-Math.pow(Math.hypot(city.spot[0] - seat[0], city.spot[1] - seat[1]) / 82, 2)),
    );
    const urban = Math.max(...pulls);
    const votes = Math.round(
      9000 + noise(i, 5) * 15000 + CITIES.reduce((sum, city, j) => sum + city.size * pulls[j], 0),
    );
    const first = 12 + noise(i, 7) * 40 + urban * 26;
    return {
      id: i,
      name: NAMES[i % NAMES.length],
      path: \`\${line.map(([x, y], j) => \`\${j ? 'L' : 'M'}\${x.toFixed(1)} \${y.toFixed(1)}\`).join('')}Z\`,
      center,
      votes,
      urban,
      first,
      last: first + 70 + noise(i, 11) * 70 + urban * 105,
    };
  });
})();

// ============= THE RACES =============

type RaceId = 'governor' | 'senate' | 'measure';
type Side = 0 | 1;

interface Race {
  id: RaceId;
  tab: string;
  sides: [string, string];
  /** Final statewide margin in points. Above zero, the first side wins. */
  final: number;
  /** How the state moved since the last time. */
  shift: number;
  seed: number;
}

const RACES: Race[] = [
  {id: 'governor', tab: 'Governor', sides: ['Whitcomb', 'Reyes'], final: 1.9, shift: 2.6, seed: 1},
  {id: 'senate', tab: 'Senate', sides: ['Adeyemi', 'Lindqvist'], final: -4.6, shift: -3.1, seed: 2},
  {id: 'measure', tab: 'Measure 12', sides: ['Yes', 'No'], final: 11.5, shift: 4.4, seed: 3},
];

interface Lean {
  final: number;
  before: number;
}

const LEANS: Record<RaceId, Lean[]> = Object.fromEntries(
  RACES.map(race => {
    const raw = COUNTIES.map(
      county => -20 + county.urban * 48 + (noise(county.id, race.seed) - 0.5) * 22,
    );
    const total = COUNTIES.reduce((sum, county) => sum + county.votes, 0);
    const mean = COUNTIES.reduce((sum, county, i) => sum + raw[i] * county.votes, 0) / total;
    return [
      race.id,
      raw.map((value, i) => {
        const final = value - mean + race.final;
        return {final, before: final - race.shift - (noise(i, race.seed + 20) - 0.5) * 9};
      }),
    ];
  }),
) as Record<RaceId, Lean[]>;

const START = 0;
const END = 300;
const BATCHES = 9;

function shareCounted(county: County, minute: number): number {
  const along = Math.max(0, Math.min(1, (minute - county.first) / (county.last - county.first)));
  return Math.floor(along * BATCHES + 0.0001) / BATCHES;
}

interface Tally {
  county: County;
  share: number;
  counted: number;
  left: number;
  /** Points, or null before anything is counted. */
  margin: number | null;
  swing: number | null;
}

interface Night {
  tallies: Tally[];
  votes: [number, number];
  left: number;
  share: number;
  /** Expected final margin and the chance the first side wins. */
  expected: number;
  chance: number;
}

function bell(value: number): number {
  // Logistic stand-in for the normal curve, within a point of it everywhere.
  return 1 / (1 + Math.exp(-1.702 * value));
}

function nightAt(race: Race, minute: number): Night {
  const leans = LEANS[race.id];
  const tallies = COUNTIES.map((county, i): Tally => {
    const share = shareCounted(county, minute);
    // Mailed ballots are counted first and lean toward the first side.
    const margin = share === 0 ? null : leans[i].final + 5 * (1 - share);
    const counted = Math.round(county.votes * share);
    return {
      county,
      share,
      counted,
      left: county.votes - counted,
      margin,
      swing: margin === null ? null : margin - leans[i].before,
    };
  });
  const counted = tallies.reduce((sum, one) => sum + one.counted, 0);
  const total = COUNTIES.reduce((sum, county) => sum + county.votes, 0);
  const lead = tallies.reduce((sum, one) => sum + (one.counted * (one.margin ?? 0)) / 100, 0);
  const swing =
    counted === 0
      ? 0
      : tallies.reduce((sum, one) => sum + one.counted * (one.swing ?? 0), 0) / counted;
  const rest = tallies.reduce(
    (sum, one, i) => sum + (one.left * (leans[i].before + swing * 0.86)) / 100,
    0,
  );
  const expected = ((lead + rest) / total) * 100;
  const left = (total - counted) / total;
  const doubt = 0.12 + 7 * Math.pow(left, 0.72);
  return {
    tallies,
    votes: [Math.round((counted + lead) / 2), Math.round((counted - lead) / 2)],
    left: total - counted,
    share: counted / total,
    expected,
    chance: bell(expected / doubt),
  };
}

function clock(minute: number): string {
  const total = 20 * 60 + minute;
  const hour = Math.floor(total / 60) % 24;
  return \`\${((hour + 11) % 12) + 1}:\${String(total % 60).padStart(2, '0')} \${hour >= 12 ? 'PM' : 'AM'}\`;
}

function count(value: number): string {
  return value.toLocaleString('en-US');
}

function lead(race: Race, margin: number): string {
  return Math.abs(margin) < 0.05
    ? 'Even'
    : \`\${race.sides[margin > 0 ? 0 : 1]} +\${Math.abs(margin).toFixed(1)}\`;
}

/** How sure the forecast is, in words. */
function mood(race: Race, chance: number): string {
  const name = race.sides[chance >= 0.5 ? 0 : 1];
  const sure = Math.max(chance, 1 - chance);
  if (sure < 0.6) return 'A coin toss';
  if (sure < 0.8) return \`Leaning \${name}\`;
  if (sure < 0.95) return \`Likely \${name}\`;
  return \`Very likely \${name}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#22242B, #EDEEF2)',
  '--color-text-accent': 'light-dark(#22242B, #EDEEF2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17181D)',
  '--color-accent-muted': 'light-dark(#F0F1F4, #26282F)',
  '--color-background-body': 'light-dark(#FFFFFF, #131417)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131417)',
  '--color-text-secondary': 'light-dark(#5F626B, #A8ABB4)',
  '--elc-a': 'light-dark(#5A3FB8, #A48CF7)',
  '--elc-b': 'light-dark(#C98500, #F2B632)',
  '--elc-a-ink': 'light-dark(#4D34A3, #BBA8FF)',
  '--elc-b-ink': 'light-dark(#865500, #F5C254)',
  '--elc-land': 'light-dark(#E9EAEE, #2A2C33)',
  '--elc-line': 'light-dark(#FFFFFF, #131417)',
  '--elc-track': 'light-dark(#E6E8EC, #2C2E35)',
  '--elc-halo': 'light-dark(rgba(255, 255, 255, 0.9), rgba(19, 20, 23, 0.85))',
} as CSSProperties;

const INK = ['var(--elc-a)', 'var(--elc-b)'] as const;
const WORD_INK = ['var(--elc-a-ink)', 'var(--elc-b-ink)'] as const;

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
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 10,
    minHeight: 36,
  },
  words: {
    display: 'flex',
    alignItems: 'baseline',
    columnGap: 12,
    flexGrow: 1,
    flexBasis: 200,
    minWidth: 0,
  },
  brand: {fontSize: 16, lineHeight: '20px', fontWeight: 600},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  center: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    minWidth: 0,
  },

  // ---- count ----
  count: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 18},
  title: {
    fontSize: {default: 26, [PHONE]: 23},
    lineHeight: {default: '32px', [PHONE]: '29px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  sides: {display: 'flex', justifyContent: 'space-between', gap: 16, marginBlockStart: 12},
  side: {display: 'grid', gridTemplateColumns: 'auto auto', columnGap: 10, alignItems: 'baseline'},
  sideEnd: {justifyItems: 'end'},
  sideName: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
  },
  percent: {
    fontSize: {default: 30, [PHONE]: 26},
    lineHeight: '34px',
    fontWeight: 600,
    letterSpacing: '-0.03em',
  },
  ink: (color: string) => ({color}),
  last: {order: 1},
  sideVotes: {gridColumn: '1 / -1', order: 2},
  splitBox: {position: 'relative', marginBlockStart: 10},
  split: {
    display: 'flex',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: 'var(--elc-track)',
  },
  splitPart: (width: string, color: string) => ({width, backgroundColor: color}),
  splitMove: {
    transitionProperty: 'width',
    transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  half: {
    position: 'absolute',
    insetBlock: -4,
    insetInlineStart: 'calc(50% - 1px)',
    width: 2,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-primary)',
  },

  // ---- map ----
  mapBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 20,
    rowGap: 8,
    paddingInline: {default: 24, [PHONE]: 16},
    marginBlockStart: 14,
  },
  legend: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  mapBox: {
    position: 'relative',
    flexGrow: {default: 1, [NO_END]: 0},
    minHeight: {default: 380, [NO_END]: 0},
    marginBlockStart: 4,
  },
  map: {
    position: {default: 'absolute', [NO_END]: 'static'},
    inset: 0,
    display: 'block',
    width: '100%',
    height: {default: '100%', [NO_END]: 'auto'},
    fontFamily: 'inherit',
    userSelect: 'none',
  },
  county: {
    cursor: 'pointer',
    outline: 'none',
    stroke: 'var(--elc-line)',
    strokeWidth: {default: 1.6, ':hover': 3, ':focus-visible': 3},
    transitionProperty: 'fill-opacity',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  card: {
    position: {default: 'absolute', [NO_END]: 'static'},
    insetInlineEnd: 24,
    insetBlockEnd: 92,
    width: {default: 236, [NO_END]: 'auto'},
    marginInline: {default: 0, [NO_END]: 24, [PHONE]: 16},
    marginBlockStart: {default: 0, [NO_END]: 8},
    boxSizing: 'border-box',
    padding: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-med)',
    fontSize: 14,
    lineHeight: '20px',
  },
  cardHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 28,
  },
  cardTitle: {fontSize: 15, lineHeight: '20px'},
  facts: {margin: 0, marginBlockStart: 4},
  fact: {display: 'flex', justifyContent: 'space-between', gap: 12, paddingBlock: 3},
  factValue: {margin: 0, fontWeight: 600},
  time: {
    display: 'grid',
    gridTemplateColumns: 'auto 86px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 12,
    marginInline: {default: 24, [PHONE]: 0},
    marginBlockStart: {default: 0, [NO_END]: 12},
    marginBlockEnd: {default: 16, [PHONE]: 0},
    paddingBlock: 10,
    paddingInline: 16,
    borderRadius: {default: 14, [PHONE]: 0},
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'var(--shadow-med)', [PHONE]: 'none'},
  },
  now: {fontSize: 18, lineHeight: '24px', fontWeight: 600, whiteSpace: 'nowrap'},

  // ---- desk ----
  desk: {
    paddingBlock: 18,
    borderTopWidth: {default: 0, [NO_END]: 1},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  pad: {paddingInline: {default: 24, [PHONE]: 16}},
  deskTitle: {fontSize: 15, lineHeight: '20px'},
  needle: {
    display: 'block',
    width: '100%',
    maxWidth: 330,
    marginInline: 'auto',
    marginBlockStart: 4,
    overflow: 'visible',
    fontFamily: 'inherit',
  },
  pointer: {
    transformOrigin: '160px 150px',
    transitionProperty: 'transform',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 1.4, 0.5, 1)',
  },
  pointerAt: (angle: string) => ({transform: \`rotate(\${angle})\`}),
  mood: {
    margin: 0,
    textAlign: 'center',
    fontSize: 20,
    lineHeight: '26px',
    fontWeight: 600,
    letterSpacing: '-0.01em',
  },
  moodNote: {textAlign: 'center', marginBlockStart: 2},
  call: {display: 'grid', gap: 8, marginBlockStart: 16},
  called: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: 'var(--radius-element)',
    color: 'var(--color-background-surface)',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
  },
  calledInk: (color: string) => ({backgroundColor: color}),
  calledTime: {marginInlineStart: 'auto', fontWeight: 400, fontSize: 14},
  listHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBlockStart: 24,
    marginBlockEnd: 6,
  },
  counties: {margin: 0, padding: 0, paddingInline: {default: 12, [PHONE]: 4}, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    rowGap: 4,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  more: {marginBlockStart: 10},
  strong: {fontWeight: 600},
  bar: {
    gridColumn: '1 / -1',
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--elc-track)',
  },
  barFill: (width: string, color: string) => ({
    display: 'block',
    height: '100%',
    borderRadius: 3,
    width,
    backgroundColor: color,
  }),
});

// ============= MAP =============

type View = 'lead' | 'swing' | 'left';

const STEPS = [0.3, 0.48, 0.66, 0.84, 1];

function strength(margin: number): number {
  const size = Math.abs(margin);
  return STEPS[size < 3 ? 0 : size < 8 ? 1 : size < 15 ? 2 : size < 25 ? 3 : 4];
}

interface MapProps {
  race: Race;
  night: Night;
  view: View;
  chosen: number | null;
  hasNames: boolean;
  onChoose: (id: number) => void;
}

function CountyMap({race, night, view, chosen, hasNames, onChoose}: MapProps) {
  const picked = night.tallies.find(one => one.county.id === chosen);
  const biggest = [...night.tallies]
    .sort((a, b) => b.county.votes - a.county.votes)
    .slice(0, 2)
    .map(one => one.county.id);
  return (
    <svg
      viewBox={\`30 34 \${WORLD.wide - 60} \${WORLD.tall - 48}\`}
      preserveAspectRatio="xMidYMid meet"
      {...stylex.props(s.map)}
      role="group"
      aria-label={\`Counties, \${race.tab}\`}>
      {night.tallies.map(({county, margin, share}) => (
        <path
          key={county.id}
          d={county.path}
          role="button"
          tabIndex={0}
          aria-pressed={county.id === chosen}
          aria-label={\`\${county.name} County, \${margin === null ? 'nothing counted' : \`\${lead(race, margin)}, \${Math.round(share * 100)}% counted\`}\`}
          fill={view === 'lead' && margin !== null ? INK[margin > 0 ? 0 : 1] : 'var(--elc-land)'}
          fillOpacity={view === 'lead' && margin !== null ? strength(margin) : 1}
          strokeLinejoin="round"
          onClick={() => onChoose(county.id)}
          onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            onChoose(county.id);
          }}
          {...stylex.props(s.county)}
        />
      ))}
      <g pointerEvents="none">
        {view === 'swing' &&
          night.tallies.map(({county, swing}) => {
            if (swing === null || Math.abs(swing) < 0.4) return null;
            const reach = Math.min(74, 12 + Math.abs(swing) * 6.5);
            const way = swing > 0 ? -1 : 1;
            const [x, y] = county.center;
            const from: Spot = [x - (way * reach) / 2, y + reach * 0.21];
            const to: Spot = [x + (way * reach) / 2, y - reach * 0.21];
            return (
              <g
                key={county.id}
                stroke={INK[swing > 0 ? 0 : 1]}
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none">
                <path d={\`M\${from[0]} \${from[1]}L\${to[0]} \${to[1]}\`} />
                <path
                  d={\`M\${to[0] - way * 12} \${to[1] - 4}L\${to[0]} \${to[1]}L\${to[0] - way * 5} \${to[1] + 11}\`}
                />
              </g>
            );
          })}
        {view === 'left' &&
          night.tallies.map(({county, left}) => {
            if (left === 0) return null;
            const side: Side = LEANS[race.id][county.id].before + race.shift > 0 ? 0 : 1;
            return (
              <circle
                key={county.id}
                cx={county.center[0]}
                cy={county.center[1]}
                r={Math.sqrt(left) * 0.17}
                fill={INK[side]}
                fillOpacity="0.7"
                stroke={INK[side]}
                strokeWidth="1.500"
              />
            );
          })}
        {picked && (
          <path
            d={picked.county.path}
            fill="none"
            stroke="var(--color-text-primary)"
            strokeWidth="3.500"
            strokeLinejoin="round"
          />
        )}
        {hasNames &&
          view === 'lead' &&
          night.tallies
            .filter(one => biggest.includes(one.county.id))
            .map(({county}) => (
              <text
                key={county.id}
                x={county.center[0]}
                y={county.center[1] + 6}
                textAnchor="middle"
                fontSize="17"
                fontWeight="600"
                fill="var(--color-text-primary)"
                stroke="var(--elc-halo)"
                strokeWidth="5"
                paintOrder="stroke">
                {county.name}
              </text>
            ))}
      </g>
    </svg>
  );
}

function Legend({race, view}: {race: Race; view: View}) {
  if (view === 'swing')
    return (
      <span {...stylex.props(s.legend)}>Arrows show movement since 2022. Longer is more.</span>
    );
  if (view === 'left')
    return (
      <span {...stylex.props(s.legend)}>
        Circles are votes still to count, colored by who they favor.
      </span>
    );
  return (
    <span {...stylex.props(s.legend)}>
      <span {...stylex.props(s.strong, s.ink(WORD_INK[0]))}>{race.sides[0]}</span>
      <svg width="164" height="12" viewBox="0 0 164 12" aria-hidden="true">
        {[...STEPS].reverse().map((step, i) => (
          <rect
            key={\`a\${step}\`}
            x={i * 16}
            width="16"
            height="12"
            fill={INK[0]}
            fillOpacity={step}
          />
        ))}
        {STEPS.map((step, i) => (
          <rect
            key={\`b\${step}\`}
            x={84 + i * 16}
            width="16"
            height="12"
            fill={INK[1]}
            fillOpacity={step}
          />
        ))}
      </svg>
      <span {...stylex.props(s.strong, s.ink(WORD_INK[1]))}>{race.sides[1]}</span>
    </span>
  );
}

// ============= NEEDLE =============

function arc(from: number, to: number, outer: number, inner: number): string {
  const at = (turn: number, radius: number) =>
    \`\${(160 + Math.sin(turn) * radius).toFixed(1)} \${(150 - Math.cos(turn) * radius).toFixed(1)}\`;
  return \`M\${at(from, outer)}A\${outer} \${outer} 0 0 1 \${at(to, outer)}L\${at(to, inner)}A\${inner} \${inner} 0 0 0 \${at(from, inner)}Z\`;
}

/** Bands by chance: very likely, likely, leaning, toss-up and back again. */
const BANDS: [number, number, Side | null, number][] = [
  [1, 0.95, 0, 1],
  [0.95, 0.8, 0, 0.68],
  [0.8, 0.6, 0, 0.4],
  [0.6, 0.4, null, 1],
  [0.4, 0.2, 1, 0.4],
  [0.2, 0.05, 1, 0.68],
  [0.05, 0, 1, 1],
];

function turnFor(chance: number): number {
  return (0.5 - chance) * Math.PI * 0.94;
}

function Needle({race, night}: {race: Race; night: Night}) {
  const degrees = (turnFor(night.chance) * 180) / Math.PI;
  return (
    <svg
      viewBox="0 0 320 172"
      {...stylex.props(s.needle)}
      role="img"
      aria-label={\`\${race.sides[0]} has a \${Math.round(night.chance * 100)} percent chance to win\`}>
      {BANDS.map(([from, to, side, opacity]) => (
        <path
          key={from}
          d={arc(turnFor(from) + 0.012, turnFor(to) - 0.012, 134, 98)}
          fill={side === null ? 'var(--elc-track)' : INK[side]}
          fillOpacity={opacity}
        />
      ))}
      <text
        x="24"
        y="170"
        fontSize="13"
        fontWeight="600"
        textAnchor="start"
        fill="var(--elc-a-ink)">
        {race.sides[0]}
      </text>
      <text x="296" y="170" fontSize="13" fontWeight="600" textAnchor="end" fill="var(--elc-b-ink)">
        {race.sides[1]}
      </text>
      <g {...stylex.props(s.pointer, s.pointerAt(\`\${degrees.toFixed(2)}deg\`))}>
        <path d="M156.500 150 160 30l3.500 120Z" fill="var(--color-text-primary)" />
      </g>
      <circle cx="160" cy="150" r="9" fill="var(--color-text-primary)" />
      <circle cx="160" cy="150" r="3" fill="var(--color-background-surface)" />
    </svg>
  );
}

// ============= PAGE =============

interface Call {
  side: Side;
  minute: number;
}

const SAFE = 0.995;

export default function ElectionReturnsDesk() {
  const hasEnd = useMediaQuery('(min-width: 1100px)', true);
  const isPhone = useMediaQuery('(max-width: 639px)', false);
  const [raceId, setRaceId] = useState<RaceId>('governor');
  const [minute, setMinute] = useState(150);
  const [isPlaying, setIsPlaying] = useState(false);
  const [view, setView] = useState<View>('lead');
  const [chosen, setChosen] = useState<number | null>(null);
  const [calls, setCalls] = useState<Partial<Record<RaceId, Call>>>({});
  const [isLong, setIsLong] = useState(false);
  const [order, setOrder] = useState<'left' | 'close'>('left');

  const race = RACES.find(one => one.id === raceId)!;
  const night = useMemo(() => nightAt(race, minute), [race, minute]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setMinute(now => {
        if (now >= END) {
          setIsPlaying(false);
          return now;
        }
        return now + 5;
      });
    }, 420);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const [a, b] = night.votes;
  const counted = a + b;
  const ahead: Side = a >= b ? 0 : 1;
  const favorite: Side = night.chance >= 0.5 ? 0 : 1;
  const sure = Math.max(night.chance, 1 - night.chance);
  const saved = calls[raceId];
  // Turning the clock back before a call hides it again.
  const call = saved && saved.minute <= minute ? saved : null;
  const odds = Math.round((1 - sure) * 200) / 2;
  const picked = night.tallies.find(one => one.county.id === chosen) ?? null;
  const rows = [...night.tallies].sort((one, two) =>
    order === 'left'
      ? two.left - one.left || two.county.votes - one.county.votes
      : Math.abs(one.margin ?? 99) - Math.abs(two.margin ?? 99),
  );

  const headline = call
    ? \`\${race.id === 'measure' ? \`Measure 12 \${call.side === 0 ? 'passes' : 'fails'}\` : \`\${race.sides[call.side]} wins\`}\`
    : counted === 0
      ? 'Polls just closed'
      : \`\${race.sides[ahead]} \${race.id === 'measure' ? 'is ahead' : 'leads'} by \${count(Math.abs(a - b))} votes\`;

  const desk = (
    <div {...stylex.props(s.desk)}>
      <section {...stylex.props(s.pad)}>
        <Heading level={2} xstyle={s.deskTitle}>
          Forecast
        </Heading>
        <Needle race={race} night={night} />
        <p {...stylex.props(s.mood)} style={{marginBlockStart: 8}}>
          {mood(race, night.chance)}
        </p>
        <p {...stylex.props(s.small, s.moodNote)}>
          {race.sides[favorite]} wins {sure > 0.995 ? 'more than 99' : Math.round(sure * 100)} times
          in 100. Expected finish: {lead(race, night.expected)}.
        </p>
        <div {...stylex.props(s.call)}>
          {call ? (
            <>
              <div role="status" {...stylex.props(s.called, s.calledInk(INK[call.side]))}>
                <Icon icon={CheckIcon} size="sm" color="inherit" />
                Called for {race.sides[call.side]}
                <span {...stylex.props(s.calledTime)}>{clock(call.minute)}</span>
              </div>
              <Button
                label="Take the call back"
                variant="ghost"
                width="100%"
                onClick={() => setCalls({...calls, [raceId]: undefined})}
              />
            </>
          ) : (
            <>
              <Button
                label={sure >= SAFE ? \`Call it for \${race.sides[favorite]}\` : 'Too early to call'}
                variant="primary"
                size="lg"
                width="100%"
                isDisabled={sure < SAFE}
                onClick={() => setCalls({...calls, [raceId]: {side: favorite, minute}})}
              />
              <p {...stylex.props(s.small, s.moodNote)}>
                {sure >= SAFE
                  ? 'Safe under the 1 in 200 rule.'
                  : \`\${race.sides[favorite === 0 ? 1 : 0]} still wins \${odds} in 100. The rule is under 0.5.\`}
              </p>
            </>
          )}
        </div>
      </section>

      <div {...stylex.props(s.pad, s.listHead)}>
        <Heading level={2} xstyle={s.deskTitle}>
          Counties
        </Heading>
        <SegmentedControl
          label="Order"
          size="sm"
          value={order}
          onChange={value => setOrder(value as 'left' | 'close')}>
          <SegmentedControlItem value="left" label="Votes left" />
          <SegmentedControlItem value="close" label="Closest" />
        </SegmentedControl>
      </div>
      <ul {...stylex.props(s.counties)}>
        {(hasEnd || isLong ? rows : rows.slice(0, 8)).map(({county, margin, share, left}) => {
          const side = margin !== null && margin < 0 ? 1 : 0;
          const isOn = county.id === chosen;
          return (
            <li key={county.id}>
              <button
                type="button"
                aria-pressed={isOn}
                onClick={() => setChosen(isOn ? null : county.id)}
                {...stylex.props(s.row, isOn && s.rowOn)}>
                <span>
                  <span {...stylex.props(s.strong)}>{county.name}</span>{' '}
                  <span {...stylex.props(s.small)}>
                    {left === 0 ? 'all in' : \`\${count(left)} left\`}
                  </span>
                </span>
                {margin === null ? (
                  <span {...stylex.props(s.small)}>No votes yet</span>
                ) : (
                  <span {...stylex.props(s.strong, s.ink(WORD_INK[side]))}>
                    {lead(race, margin)}
                  </span>
                )}
                <span aria-hidden="true" {...stylex.props(s.bar)}>
                  <span
                    {...stylex.props(
                      s.barFill(\`\${share * 100}%\`, margin === null ? 'transparent' : INK[side]),
                    )}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!hasEnd && (
        <div {...stylex.props(s.pad, s.more)}>
          <Button
            label={isLong ? 'Show fewer' : \`Show all \${rows.length} counties\`}
            width="100%"
            onClick={() => setIsLong(!isLong)}
          />
        </div>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg
                width="28"
                height="28"
                viewBox="0 0 28 28"
                aria-hidden="true"
                style={{flexShrink: 0}}>
                <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
                <path
                  d="M7 14.500h14V21H7zM10 14.500V7h8v7.500"
                  fill="none"
                  stroke="var(--color-on-accent)"
                  strokeWidth="1.800"
                  strokeLinejoin="round"
                />
                <path
                  d="m11.800 10.600 1.700 1.700 3-3.300"
                  fill="none"
                  stroke="var(--color-on-accent)"
                  strokeWidth="1.800"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div {...stylex.props(s.words)}>
                <span {...stylex.props(s.brand)}>Ridgeline votes</span>
                <span {...stylex.props(s.note)}>{Math.round(night.share * 100)}% counted</span>
              </div>
              <SegmentedControl
                label="Race"
                value={raceId}
                onChange={value => setRaceId(value as RaceId)}>
                {RACES.map(one => (
                  <SegmentedControlItem
                    key={one.id}
                    value={one.id}
                    label={one.tab}
                    icon={
                      calls[one.id] && calls[one.id]!.minute <= minute ? (
                        <Icon icon={CheckIcon} size="xsm" color="inherit" />
                      ) : undefined
                    }
                  />
                ))}
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Returns">
            <div {...stylex.props(s.center)}>
              <section {...stylex.props(s.count)}>
                <Heading level={1} xstyle={s.title}>
                  {headline}
                </Heading>
                <div {...stylex.props(s.sides)}>
                  {([0, 1] as Side[]).map(side => (
                    <div key={side} {...stylex.props(s.side, side === 1 && s.sideEnd)}>
                      <span
                        {...stylex.props(s.percent, s.ink(WORD_INK[side]), side === 1 && s.last)}>
                        {counted === 0
                          ? '–'
                          : \`\${((night.votes[side] / counted) * 100).toFixed(1)}%\`}
                      </span>
                      <span {...stylex.props(s.sideName)}>
                        {race.sides[side]}
                        {call?.side === side && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                      </span>
                      <span {...stylex.props(s.small, s.sideVotes)}>
                        {count(night.votes[side])} votes
                      </span>
                    </div>
                  ))}
                </div>
                <div {...stylex.props(s.splitBox)} aria-hidden="true">
                  <div {...stylex.props(s.split)}>
                    {counted > 0 && (
                      <>
                        <span
                          {...stylex.props(
                            s.splitMove,
                            s.splitPart(\`\${(a / counted) * 100}%\`, INK[0]),
                          )}
                        />
                        <span
                          {...stylex.props(
                            s.splitMove,
                            s.splitPart(\`\${(b / counted) * 100}%\`, INK[1]),
                          )}
                        />
                      </>
                    )}
                  </div>
                  <span {...stylex.props(s.half)} />
                </div>
              </section>

              <div {...stylex.props(s.mapBar)}>
                <SegmentedControl
                  label="Map shows"
                  size="sm"
                  value={view}
                  onChange={value => setView(value as View)}>
                  <SegmentedControlItem value="lead" label="Who leads" />
                  <SegmentedControlItem value="swing" label="Swing" />
                  <SegmentedControlItem value="left" label="Votes left" />
                </SegmentedControl>
                <Legend race={race} view={view} />
              </div>

              <div {...stylex.props(s.mapBox)}>
                <CountyMap
                  race={race}
                  night={night}
                  view={view}
                  chosen={chosen}
                  hasNames={!isPhone}
                  onChoose={id => setChosen(id === chosen ? null : id)}
                />
              </div>
              {picked && (
                <section aria-label={\`\${picked.county.name} County\`} {...stylex.props(s.card)}>
                  <div {...stylex.props(s.cardHead)}>
                    <Heading level={2} xstyle={s.cardTitle}>
                      {picked.county.name} County
                    </Heading>
                    <IconButton
                      label="Close"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={XIcon} size="sm" />}
                      onClick={() => setChosen(null)}
                    />
                  </div>
                  <dl {...stylex.props(s.facts)}>
                    <div {...stylex.props(s.fact)}>
                      <dt>Now</dt>
                      <dd {...stylex.props(s.factValue)}>
                        {picked.margin === null ? 'No votes yet' : lead(race, picked.margin)}
                      </dd>
                    </div>
                    <div {...stylex.props(s.fact)}>
                      <dt>In 2022</dt>
                      <dd {...stylex.props(s.factValue)}>
                        {lead(race, LEANS[raceId][picked.county.id].before)}
                      </dd>
                    </div>
                    <div {...stylex.props(s.fact)}>
                      <dt>Counted</dt>
                      <dd {...stylex.props(s.factValue)}>{Math.round(picked.share * 100)}%</dd>
                    </div>
                    <div {...stylex.props(s.fact)}>
                      <dt>Votes left</dt>
                      <dd {...stylex.props(s.factValue)}>{count(picked.left)}</dd>
                    </div>
                  </dl>
                </section>
              )}

              <div {...stylex.props(s.time)}>
                <IconButton
                  label={isPlaying ? 'Pause' : 'Play the night'}
                  variant="secondary"
                  icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                  onClick={() => {
                    if (!isPlaying && minute >= END) setMinute(START);
                    setIsPlaying(!isPlaying);
                  }}
                />
                <span {...stylex.props(s.now)}>{clock(minute)}</span>
                <Slider
                  label="Time of night"
                  isLabelHidden
                  min={START}
                  max={END}
                  step={5}
                  value={minute}
                  valueDisplay="none"
                  formatValue={clock}
                  onChange={(value: number) => {
                    setIsPlaying(false);
                    setMinute(value);
                  }}
                />
              </div>
              {!hasEnd && desk}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={356} padding={0} label="Forecast and calls">
              {desk}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};