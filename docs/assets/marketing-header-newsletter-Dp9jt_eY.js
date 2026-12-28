var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Page Headers & Newsletter — the top and the bottom of a page for Contour, a
 * weekly letter about one place on the map. Four headers, three sign-ups.
 *
 * Frame: LayoutHeader (title, jump control) | LayoutContent, one scroll. Each
 * specimen runs the full width under a short caption.
 *
 * The art is computed. Every issue describes its terrain as a few hills, and
 * \`traceTerrain\` walks the height field into closed contour lines. The same
 * terrain draws the wide header, the cover and the letter.
 *
 * Responsive contract:
 * - >=960px: the map header sets text beside terrain; the letter sits beside
 *   its form.
 * - 641-959px: covers go to four across, forms stack above the letter.
 * - <=640px: the map moves below the text, covers scroll sideways inside their
 *   own row, sign-up buttons go full width.
 *
 * Container policy: specimens are full-width bands. Only the letter is a sheet,
 * because it stands for one.
 *
 * Fixture policy: fixed issues, dates and terrain. No clocks, randomness or
 * network assets.
 */

import {useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, CheckIcon} from 'lucide-react';

// ============= FIXTURES =============

type Tint = 'sun' | 'moss' | 'rose' | 'ice';
type Topic = 'Water' | 'Islands' | 'Mountains' | 'Borders';

/** A hill (or, with a negative height, a hollow) in a unit square. */
interface Hill {
  x: number;
  y: number;
  rx: number;
  ry: number;
  height: number;
  turn?: number;
}
interface Issue {
  number: number;
  title: string;
  place: string;
  day: string;
  writer: string;
  topics: Topic[];
  tint: Tint;
  summit: {x: number; y: number; label: string};
  hills: Hill[];
  water: Hill[];
  story: [string, string];
}

const ISSUES: Issue[] = [
  {
    number: 142,
    title: 'The lake that looks higher than the sea',
    place: 'Sørvágsvatn, Faroe Islands',
    day: '14 January',
    writer: 'Rasmus Vik',
    topics: ['Water', 'Islands'],
    tint: 'sun',
    summit: {x: 0.68, y: 0.3, label: '478 m'},
    hills: [
      {x: 0.68, y: 0.3, rx: 0.2, ry: 0.15, height: 1, turn: 0.5},
      {x: 0.36, y: 0.72, rx: 0.2, ry: 0.13, height: 0.72, turn: -0.4},
      {x: 0.9, y: 0.74, rx: 0.16, ry: 0.18, height: 0.55},
    ],
    water: [{x: 0.6, y: 0.62, rx: 0.2, ry: 0.036, height: 1, turn: -0.62}],
    story: [
      'Stand on the cliff at Trælanípa and the lake seems to hang hundreds of metres above the Atlantic. It sits about forty metres up. The cliff in front of you does the rest.',
      'We walked the path with a surveyor, who took a level reading at three points and then sat down to enjoy being fooled anyway.',
    ],
  },
  {
    number: 141,
    title: 'Your front door decides your country',
    place: 'Baarle, Belgium and the Netherlands',
    day: '7 January',
    writer: 'Ada Nwosu',
    topics: ['Borders'],
    tint: 'rose',
    summit: {x: 0.5, y: 0.48, label: '29 m'},
    hills: [
      {x: 0.32, y: 0.3, rx: 0.13, ry: 0.11, height: 0.62},
      {x: 0.68, y: 0.26, rx: 0.12, ry: 0.13, height: 0.54},
      {x: 0.5, y: 0.52, rx: 0.12, ry: 0.12, height: 0.8},
      {x: 0.26, y: 0.76, rx: 0.12, ry: 0.1, height: 0.5},
      {x: 0.78, y: 0.72, rx: 0.13, ry: 0.13, height: 0.66},
    ],
    water: [],
    story: [
      'The border in Baarle runs through shops, a street of houses and at least one bed. For years the rule was simple: you live in the country your front door opens onto.',
      'So when a family wanted the other country’s taxes, they moved the door.',
    ],
  },
  {
    number: 140,
    title: 'A cliff shaped like a bowl',
    place: 'Creux du Van, Switzerland',
    day: '31 December',
    writer: 'Rasmus Vik',
    topics: ['Mountains'],
    tint: 'moss',
    summit: {x: 0.3, y: 0.34, label: '1,463 m'},
    hills: [
      {x: 0.5, y: 0.5, rx: 0.32, ry: 0.3, height: 1.25},
      {x: 0.62, y: 0.58, rx: 0.17, ry: 0.15, height: -1.05, turn: 0.4},
    ],
    water: [],
    story: [
      'The rock wall is about 160 metres high and curves more than a kilometre from end to end. Ice did the first part. Frost has been tidying up since.',
      'Say something at one end on a still morning and a friend at the other will hear it.',
    ],
  },
  {
    number: 139,
    title: 'Walk the rim of a crater in an hour',
    place: 'Hverfjall, Iceland',
    day: '24 December',
    writer: 'Ada Nwosu',
    topics: ['Mountains'],
    tint: 'ice',
    summit: {x: 0.32, y: 0.4, label: '420 m'},
    hills: [
      {x: 0.5, y: 0.5, rx: 0.25, ry: 0.25, height: 1.5},
      {x: 0.5, y: 0.5, rx: 0.14, ry: 0.14, height: -1.45},
      {x: 0.86, y: 0.84, rx: 0.14, ry: 0.1, height: 0.4},
    ],
    water: [],
    story: [
      'Hverfjall was built in one eruption, about 2,500 years ago, and it kept the shape it landed in: a ring of loose black gravel around a hollow a kilometre wide.',
      'The path goes all the way round. Take the steep side up, so the wind is behind you for the view.',
    ],
  },
  {
    number: 138,
    title: 'Two islands, four kilometres and a day apart',
    place: 'The Diomedes, Bering Strait',
    day: '17 December',
    writer: 'Ines Duarte',
    topics: ['Islands', 'Borders'],
    tint: 'ice',
    summit: {x: 0.3, y: 0.42, label: '477 m'},
    hills: [
      {x: 0.3, y: 0.42, rx: 0.15, ry: 0.23, height: 1, turn: 0.2},
      {x: 0.76, y: 0.6, rx: 0.09, ry: 0.13, height: 0.75, turn: -0.2},
    ],
    water: [],
    story: [
      'From Little Diomede you can see tomorrow. The date line runs down the middle of the strait, and Big Diomede is most of a day ahead.',
      'In winter the ice joins them, and nobody is allowed to walk across it.',
    ],
  },
  {
    number: 137,
    title: 'The river that never finds the sea',
    place: 'Okavango Delta, Botswana',
    day: '10 December',
    writer: 'Ada Nwosu',
    topics: ['Water'],
    tint: 'moss',
    summit: {x: 0.2, y: 0.2, label: '1,000 m'},
    hills: [
      {x: 0.2, y: 0.2, rx: 0.22, ry: 0.18, height: 0.9, turn: 0.7},
      {x: 0.82, y: 0.24, rx: 0.15, ry: 0.2, height: 0.5},
      {x: 0.24, y: 0.84, rx: 0.18, ry: 0.12, height: 0.5},
    ],
    water: [
      {x: 0.52, y: 0.48, rx: 0.16, ry: 0.024, height: 1, turn: 0.85},
      {x: 0.68, y: 0.7, rx: 0.13, ry: 0.024, height: 1, turn: 0.35},
      {x: 0.58, y: 0.76, rx: 0.13, ry: 0.024, height: 1, turn: 1.35},
      {x: 0.76, y: 0.58, rx: 0.12, ry: 0.02, height: 1, turn: 0.05},
    ],
    story: [
      'Rain falls in Angola, runs south for months, and spreads out over the Kalahari until the sun and the reeds have drunk all of it.',
      'The flood arrives in the dry season, which is why everything with legs is waiting.',
    ],
  },
  {
    number: 136,
    title: 'The road the sea covers twice a day',
    place: 'Passage du Gois, France',
    day: '3 December',
    writer: 'Ines Duarte',
    topics: ['Water', 'Islands'],
    tint: 'rose',
    summit: {x: 0.76, y: 0.34, label: '22 m'},
    hills: [
      {x: 0.78, y: 0.32, rx: 0.17, ry: 0.22, height: 0.85, turn: -0.4},
      {x: 0.18, y: 0.78, rx: 0.2, ry: 0.15, height: 0.75, turn: 0.4},
    ],
    water: [{x: 0.46, y: 0.54, rx: 0.3, ry: 0.07, height: 1, turn: 0.9}],
    story: [
      'You can drive to Noirmoutier for a few hours around low tide. Then the road goes under, and stays under until the evening.',
      'There are poles to climb along the way. They are there because people keep needing them.',
    ],
  },
  {
    number: 135,
    title: 'The mountain that grew in a cornfield',
    place: 'Parícutin, Mexico',
    day: '26 November',
    writer: 'Rasmus Vik',
    topics: ['Mountains'],
    tint: 'sun',
    summit: {x: 0.52, y: 0.42, label: '2,800 m'},
    hills: [
      {x: 0.52, y: 0.46, rx: 0.2, ry: 0.19, height: 1.4},
      {x: 0.52, y: 0.42, rx: 0.045, ry: 0.045, height: -0.5},
      {x: 0.24, y: 0.82, rx: 0.16, ry: 0.1, height: 0.42, turn: -0.3},
    ],
    water: [],
    story: [
      'In February 1943 a farmer watched a crack open in his field. By the next morning there was a cone on it taller than his house.',
      'It was as high as a skyscraper within a year, and finished nine years later.',
    ],
  },
];

const TOPICS: {name: Topic; note: string}[] = [
  {name: 'Water', note: 'Lakes, tides and rivers that do not behave.'},
  {name: 'Islands', note: 'Small places with a lot of coast.'},
  {name: 'Mountains', note: 'Things that went up, and what is wearing them down.'},
  {name: 'Borders', note: 'Lines somebody drew, and the people living on them.'},
];

const SECTIONS = [
  {id: 'headers', label: 'Page headers'},
  {id: 'signups', label: 'Sign-ups'},
] as const;

type Pace = 'weekly' | 'monthly';
const PACE: Record<Pace, {label: string; note: string; next: string; count: number}> = {
  weekly: {label: 'Every Thursday', note: 'One place, about six minutes', next: 'Thursday 21 January', count: 1},
  monthly: {label: 'Once a month', note: 'Up to four, in one letter', next: 'Thursday 4 February', count: 4},
};

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/;
const TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'yaho.com': 'yahoo.com',
};

// ============= TERRAIN =============

type Point = [number, number];
interface Terrain {
  bands: string[];
  water: string;
}

const BANDS = 9;
const CELL = 2.5;
const cache = new Map<string, Terrain>();

function heightAt(hills: Hill[], x: number, y: number): number {
  const wx = x + 0.018 * Math.sin(y * 11 + 1.3) + 0.01 * Math.sin(y * 23);
  const wy = y + 0.018 * Math.sin(x * 10 + 0.6) + 0.01 * Math.sin(x * 19 + 2);
  return hills.reduce((sum, hill) => {
    const turn = hill.turn ?? 0;
    const dx = wx - hill.x;
    const dy = wy - hill.y;
    const u = (dx * Math.cos(turn) + dy * Math.sin(turn)) / hill.rx;
    const v = (dy * Math.cos(turn) - dx * Math.sin(turn)) / hill.ry;
    return sum + hill.height * Math.exp(-(u * u + v * v) / 2);
  }, 0);
}

/** Marching squares: every loop closes because the outer ring is held at zero. */
function traceLevel(grid: number[][], level: number): string {
  const links = new Map<string, {at: Point; next: string[]}>();
  const join = (a: [string, Point], b: [string, Point]) => {
    for (const [from, to] of [[a, b], [b, a]]) {
      const node = links.get(from[0]) ?? {at: from[1], next: []};
      node.next.push(to[0]);
      links.set(from[0], node);
    }
  };
  for (let row = 0; row < grid.length - 1; row++) {
    for (let col = 0; col < grid[0].length - 1; col++) {
      const nw = grid[row][col];
      const ne = grid[row][col + 1];
      const sw = grid[row + 1][col];
      const se = grid[row + 1][col + 1];
      const share = (a: number, b: number) => (level - a) / (b - a);
      const edges: [string, Point][] = [];
      if (nw > level !== ne > level) edges.push([\`h\${row}.\${col}\`, [col + share(nw, ne), row]]);
      if (ne > level !== se > level) edges.push([\`v\${row}.\${col + 1}\`, [col + 1, row + share(ne, se)]]);
      if (sw > level !== se > level) edges.push([\`h\${row + 1}.\${col}\`, [col + share(sw, se), row + 1]]);
      if (nw > level !== sw > level) edges.push([\`v\${row}.\${col}\`, [col, row + share(nw, sw)]]);
      if (edges.length === 2) join(edges[0], edges[1]);
      if (edges.length === 4) {
        join(edges[0], edges[nw > level ? 3 : 1]);
        join(edges[2], edges[nw > level ? 1 : 3]);
      }
    }
  }
  const seen = new Set<string>();
  let path = '';
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const loop: Point[] = [];
    let key: string | undefined = start;
    while (key !== undefined && !seen.has(key)) {
      seen.add(key);
      const node: {at: Point; next: string[]} | undefined = links.get(key);
      if (node === undefined) break;
      loop.push([(node.at[0] - 1) * CELL, (node.at[1] - 1) * CELL]);
      key = node.next.find(next => !seen.has(next));
    }
    if (loop.length < 4) continue;
    const middle = (a: Point, b: Point) => \`\${((a[0] + b[0]) / 2).toFixed(1)} \${((a[1] + b[1]) / 2).toFixed(1)}\`;
    path += \`M\${middle(loop[loop.length - 1], loop[0])}\`;
    loop.forEach((point, index) => {
      path += \`Q\${point[0].toFixed(1)} \${point[1].toFixed(1)} \${middle(point, loop[(index + 1) % loop.length])}\`;
    });
    path += 'Z';
  }
  return path;
}

interface Frame {
  width: number;
  height: number;
  /** Where the issue's unit square lands inside the frame. */
  x: number;
  y: number;
  size: number;
}

function traceTerrain(issue: Issue, frame: Frame): Terrain {
  const id = \`\${issue.number}/\${Object.values(frame).join('/')}\`;
  const known = cache.get(id);
  if (known) return known;
  const cols = Math.ceil(frame.width / CELL) + 3;
  const rows = Math.ceil(frame.height / CELL) + 3;
  const sample = (hills: Hill[]) =>
    Array.from({length: rows}, (_, row) =>
      Array.from({length: cols}, (_, col) =>
        row === 0 || col === 0 || row === rows - 1 || col === cols - 1
          ? 0
          : heightAt(hills, ((col - 1) * CELL - frame.x) / frame.size, ((row - 1) * CELL - frame.y) / frame.size),
      ),
    );
  const land = sample(issue.hills);
  const top = Math.max(...land.flat());
  const terrain = {
    bands: Array.from({length: BANDS}, (_, band) => traceLevel(land, 0.05 + (band / BANDS) * (top - 0.05))),
    water: issue.water.length > 0 ? traceLevel(sample(issue.water), 0.55) : '',
  };
  cache.set(id, terrain);
  return terrain;
}

const COVER: Frame = {width: 160, height: 200, x: -8, y: 12, size: 176};
const WIDE: Frame = {width: 420, height: 160, x: 196, y: -34, size: 228};
const SQUARE: Frame = {width: 200, height: 150, x: 6, y: -20, size: 188};
const LETTER: Frame = {width: 240, height: 100, x: 40, y: -12, size: 150};
const BANNER: Frame = {width: 420, height: 92, x: 40, y: -110, size: 330};

function Terrain({issue, frame, hasSummit = false, isSlice = true}: {issue: Issue; frame: Frame; hasSummit?: boolean; isSlice?: boolean}) {
  const terrain = traceTerrain(issue, frame);
  const summit: Point = [frame.x + issue.summit.x * frame.size, frame.y + issue.summit.y * frame.size];
  return (
    <svg viewBox={\`0 0 \${frame.width} \${frame.height}\`} preserveAspectRatio={isSlice ? 'xMidYMid slice' : 'none'} aria-hidden="true" {...stylex.props(s.terrain)}>
      <rect width={frame.width} height={frame.height} fill={\`var(--ct-\${issue.tint}-low)\`} />
      {terrain.bands.map((path, band) => (
        <path
          key={band}
          d={path}
          fillRule="evenodd"
          stroke="var(--ct-line)"
          strokeWidth={band % 4 === 0 ? 0.9 : 0.4}
          style={{fill: \`color-mix(in oklab, var(--ct-\${issue.tint}-low), var(--ct-\${issue.tint}-high) \${Math.round(((band + 1) / BANDS) * 100)}%)\`}}
        />
      ))}
      {terrain.water && <path d={terrain.water} fill="var(--ct-water)" stroke="var(--ct-line)" strokeWidth="0.500" />}
      {hasSummit && (
        <g transform={\`translate(\${summit[0]} \${summit[1]})\`}>
          <path d="m0-7 3 5.200h-6z" fill="#FFFFFF" />
          <text y="5" textAnchor="middle" fontSize="6.500" fontWeight="700" fill="#FFFFFF">{issue.summit.label}</text>
        </g>
      )}
    </svg>
  );
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#201D14, #FFCB45)',
  '--color-on-accent': 'light-dark(#FFFFFF, #201D14)',
  '--color-text-accent': 'light-dark(#201D14, #FFCB45)',
  '--color-background-body': 'light-dark(#FFFFFF, #141513)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141513)',
  '--ct-sun-low': 'light-dark(#FFCE47, #EBB62F)',
  '--ct-sun-high': 'light-dark(#DE4A12, #B93A0B)',
  '--ct-moss-low': 'light-dark(#CBE29B, #A9C478)',
  '--ct-moss-high': 'light-dark(#1E7449, #155C39)',
  '--ct-rose-low': 'light-dark(#FFC6BD, #E8A59B)',
  '--ct-rose-high': 'light-dark(#BE2B49, #97203A)',
  '--ct-ice-low': 'light-dark(#C9E1F3, #A3C2D9)',
  '--ct-ice-high': 'light-dark(#2C62A4, #214D85)',
  '--ct-water': 'light-dark(#2B7DE0, #2467BD)',
  '--ct-line': 'rgba(52, 20, 4, 0.42)',
  '--ct-ink': '#201D14',
  '--ct-sheet': 'light-dark(#FFFFFF, #1F201E)',
  '--ct-desk': 'light-dark(#F1F2EE, #0C0D0B)',
} as CSSProperties;

/** Tokens for controls that sit on a map tint, which stays light in both schemes. */
const onMap = {
  '--color-accent': '#201D14',
  '--color-on-accent': '#FFFFFF',
  '--color-text-accent': '#201D14',
  '--color-text-primary': '#201D14',
  '--color-text-secondary': '#4A3B14',
  '--color-background-surface': '#FFFFFF',
  '--color-border-emphasized': 'rgba(32, 29, 20, 0.45)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  bar: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 40, width: '100%', maxWidth: 1328, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 0}},
  title: {margin: 0, marginInlineEnd: 'auto', color: 'inherit', fontSize: 18, lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.02em'},
  wrap: {width: '100%', maxWidth: 1360, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}},
  caption: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 16, rowGap: 2, paddingBlockStart: {default: 88, [PHONE]: 64}, paddingBlockEnd: 16},
  captionFirst: {paddingBlockStart: 24},
  captionName: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  small: {fontSize: 14, lineHeight: '20px'},
  terrain: {display: 'block', width: '100%', height: '100%'},
  end: {height: 96},
  row: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},

  // ---- map header ----
  map: {position: 'relative', height: {default: 584, [STACK]: 520, [PHONE]: 'auto'}, overflow: 'hidden', color: 'var(--ct-ink)'},
  mapArt: {position: {default: 'absolute', [PHONE]: 'relative'}, inset: 0, height: {default: 'auto', [PHONE]: 260}},
  mapWide: {display: {default: 'block', [PHONE]: 'none'}, height: '100%'},
  mapSmall: {display: {default: 'none', [PHONE]: 'block'}, height: '100%'},
  mapTint: (tint: string) => ({backgroundColor: tint}),
  mapText: {position: 'relative', colorScheme: 'light', display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box', paddingBlockStart: {default: 56, [PHONE]: 28}, paddingBlockEnd: {default: 48, [PHONE]: 20}},
  mapTitle: {margin: 0, color: 'inherit', fontSize: {default: 68, [STACK]: 48, [PHONE]: 40}, lineHeight: {default: '68px', [STACK]: '50px', [PHONE]: '42px'}, fontWeight: 800, letterSpacing: '-0.045em', textWrap: 'balance', maxWidth: {default: 620, [STACK]: 400}},
  mapPlace: {margin: 0, marginBlockStart: 20, fontSize: 18, lineHeight: '26px', fontWeight: 600},
  mapWriter: {margin: 0, fontSize: 16, lineHeight: '24px'},
  mapActions: {marginBlockStart: {default: 'auto', [PHONE]: 24}},
  step: {fontVariantNumeric: 'tabular-nums', marginInline: 8},

  // ---- masthead ----
  mast: {paddingBlockStart: 8},
  mastRow: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 4, paddingBlock: 12, borderBlockWidth: 1, borderInlineWidth: 0, borderStyle: 'solid', borderColor: 'var(--color-text-primary)'},
  mastWord: {display: 'block', width: '100%', marginBlock: {default: 20, [PHONE]: 12}},
  mastLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 24},
  mastLink: {
    paddingBlock: 2,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontWeight: 600,
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: 5,
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: 3,
  },

  // ---- split ----
  split: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 20, alignItems: 'end', paddingBlockStart: {default: 24, [PHONE]: 8}},
  splitTitle: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '58px', [PHONE]: '41px'}, fontWeight: 800, letterSpacing: '-0.042em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockEnd: 20, fontSize: 18, lineHeight: '27px', color: 'var(--color-text-secondary)', textWrap: 'balance'},
  shelf: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'none'}, gridAutoFlow: {default: 'row', [PHONE]: 'column'}, gridAutoColumns: {default: 'auto', [PHONE]: '62%'}, gap: {default: 24, [PHONE]: 16}, marginBlockStart: 40, overflowX: {default: 'visible', [PHONE]: 'auto'}, scrollSnapType: {default: 'none', [PHONE]: 'x mandatory'}, scrollbarWidth: 'none', marginInline: {default: 0, [PHONE]: -16}, paddingInline: {default: 0, [PHONE]: 16}, scrollPaddingInline: 16},
  shelfLast: {display: {default: 'block', [STACK]: 'none', [PHONE]: 'block'}},
  cover: {
    display: 'block',
    alignSelf: 'start',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    scrollSnapAlign: 'start',
    borderRadius: 8,
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: 4,
  },
  coverArt: {display: 'block', aspectRatio: '4 / 5', borderRadius: 6, overflow: 'hidden', transitionProperty: 'transform', transitionDuration: {default: '180ms', [REDUCED]: '0ms'}, transform: {default: 'none', ':hover': 'translateY(-4px)'}},
  coverTitle: {display: 'block', marginBlockStart: 12, fontWeight: 650, lineHeight: '21px', textWrap: 'balance'},

  // ---- topics ----
  topicsHead: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, alignItems: 'end', columnGap: 40, rowGap: 24, paddingBlockEnd: 24},
  topicTitle: {margin: 0, color: 'inherit', fontSize: {default: 84, [PHONE]: 54}, lineHeight: {default: '84px', [PHONE]: '56px'}, fontWeight: 800, letterSpacing: '-0.05em'},
  topicNote: {margin: 0, marginBlockStart: 10, fontSize: 18, lineHeight: '26px', color: 'var(--color-text-secondary)'},
  pills: {display: 'flex', flexWrap: 'wrap', gap: 6},
  pill: {
    height: 40,
    paddingInline: 16,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    fontWeight: 550,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  pillOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  pillCount: {marginInlineStart: 8, opacity: 0.72},
  stories: {margin: 0, padding: 0, listStyle: 'none', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)'},
  story: {
    display: 'grid',
    gridTemplateColumns: {default: '88px minmax(0, 1fr) minmax(0, 320px) 104px', [STACK]: '88px minmax(0, 1fr) auto', [PHONE]: '64px minmax(0, 1fr)'},
    columnGap: {default: 24, [PHONE]: 14},
    alignItems: 'center',
    width: '100%',
    paddingBlock: 12,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  thumb: {display: 'block', height: {default: 56, [PHONE]: 48}, borderRadius: 4, overflow: 'hidden'},
  storyTitle: {fontSize: {default: 19, [PHONE]: 17}, lineHeight: '24px', fontWeight: 650, letterSpacing: '-0.015em', textWrap: 'pretty'},
  storyPlace: {display: {default: 'block', [STACK]: 'none'}, color: 'var(--color-text-secondary)'},
  storyDay: {display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)', textAlign: 'end', whiteSpace: 'nowrap'},

  // ---- sign-ups ----
  strip: {borderBlockWidth: 1, borderInlineWidth: 0, borderStyle: 'solid', borderColor: 'var(--color-border)', paddingBlock: 24},
  stripGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 460px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 14, alignItems: 'center'},
  stripTitle: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em', textWrap: 'balance'},
  form: {display: 'flex', flexDirection: {default: 'row', [PHONE]: 'column'}, alignItems: {default: 'flex-start', [PHONE]: 'stretch'}, gap: 8},
  send: {flexShrink: 0},
  hint: {minHeight: 20, marginBlockStart: 8, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  hintButton: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-primary)', font: 'inherit', fontWeight: 650, textDecorationLine: 'underline', textUnderlineOffset: 3, cursor: 'pointer', borderRadius: 3, outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2},
  done: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, fontWeight: 600, overflowWrap: 'anywhere'},

  desk: {backgroundColor: 'var(--ct-desk)', overflow: 'hidden'},
  deskGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 440px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 40, paddingBlockStart: {default: 64, [PHONE]: 40}},
  deskForm: {display: 'flex', flexDirection: 'column', gap: 24, paddingBlockEnd: {default: 64, [STACK]: 0}},
  bigTitle: {margin: 0, color: 'inherit', fontSize: {default: 44, [PHONE]: 34}, lineHeight: {default: '46px', [PHONE]: '37px'}, fontWeight: 800, letterSpacing: '-0.04em', textWrap: 'balance'},
  legend: {margin: 0, padding: 0, marginBlockEnd: 8, fontSize: 15, lineHeight: '20px', fontWeight: 600},
  fieldset: {margin: 0, padding: 0, borderWidth: 0, minWidth: 0},

  sheetClip: {alignSelf: 'end', height: {default: 560, [PHONE]: 480}, overflow: 'hidden', paddingInline: {default: 24, [PHONE]: 0}, paddingBlockStart: 24, marginBlockStart: -24},
  sheet: {backgroundColor: 'var(--ct-sheet)', borderRadius: '10px 10px 0 0', boxShadow: 'var(--shadow-high)', overflow: 'hidden', maxWidth: 620, marginInline: 'auto', minHeight: 620},
  sheetHead: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 12, paddingBlock: 14, paddingInline: 24, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 14, lineHeight: '21px'},
  sheetValue: {margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 550},
  sheetArt: {height: {default: 248, [PHONE]: 190}},
  sheetBody: {paddingBlock: 24, paddingInline: {default: 32, [PHONE]: 20}},
  letterTitle: {margin: 0, color: 'inherit', fontSize: 28, lineHeight: '32px', fontWeight: 750, letterSpacing: '-0.03em', textWrap: 'balance'},
  letterText: {margin: 0, marginBlockStart: 12, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},
  digest: {display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr)', columnGap: 16, alignItems: 'center', paddingBlock: 14, borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},

  field: {position: 'relative', overflow: 'hidden', color: 'var(--ct-ink)', backgroundColor: 'var(--ct-sun-low)'},
  fieldArt: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, width: '100%', display: {default: 'block', [STACK]: 'none'}},
  fieldText: {position: 'relative', colorScheme: 'light', paddingBlock: {default: 72, [PHONE]: 44}},
  fieldInner: {maxWidth: 500, display: 'flex', flexDirection: 'column', gap: 20},
  fieldTitle: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 42}, lineHeight: {default: '60px', [PHONE]: '44px'}, fontWeight: 800, letterSpacing: '-0.045em', textWrap: 'balance'},

  dialogHead: {paddingBlock: 18, paddingInlineStart: 24, paddingInlineEnd: 18},
  dialogArt: {aspectRatio: '12 / 5'},
  dialogBody: {padding: 24, fontSize: 17, lineHeight: '27px'},
  dialogText: {margin: 0, fontSize: 17, lineHeight: '27px', textWrap: 'pretty'},
  dialogNext: {marginBlockStart: 14},
});

// ============= SIGN-UP LOGIC =============

function suggestion(email: string): string | null {
  const [name, host] = email.trim().split('@');
  const fixed = host === undefined ? undefined : TYPOS[host.toLowerCase()];
  return fixed === undefined ? null : \`\${name}@\${fixed}\`;
}

function useSignUp() {
  const [email, setEmail] = useState('');
  const [isTried, setIsTried] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const value = email.trim();
  const isValid = EMAIL.test(value);
  const fix = suggestion(email);
  const error = !isTried || isValid ? null : value === '' ? 'Type your email address first' : value.includes('@') ? 'Check the part after @' : 'An email address needs an @';
  return {
    email,
    sent,
    isValid,
    fix,
    error,
    type: (next: string) => setEmail(next),
    submit: () => {
      setIsTried(true);
      if (isValid) setSent(value);
    },
    undo: () => {
      setSent(null);
      setIsTried(false);
    },
  };
}
type SignUpState = ReturnType<typeof useSignUp>;

/** One field, checked as you type: green when it can work, a one-tap fix for common slips. */
function SignUpForm({state, label = 'Subscribe', idle}: {state: SignUpState; label?: string; idle: string}) {
  const status = state.error !== null ? {type: 'error' as const, message: state.error} : state.isValid && state.fix === null ? {type: 'success' as const} : undefined;
  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        state.submit();
      }}>
      <div {...stylex.props(s.form)}>
        <div {...stylex.props(s.grow)}>
          <TextInput label="Email address" isLabelHidden type="email" autoComplete="email" size="lg" width="100%" placeholder="you@example.com" value={state.email} status={status} onChange={state.type} />
        </div>
        <Button type="submit" label={label} variant="primary" size="lg" xstyle={s.send} />
      </div>
      <div aria-live="polite" {...stylex.props(s.hint)}>
        {state.fix === null ? (
          idle
        ) : (
          <>
            Did you mean{' '}
            <button type="button" onClick={() => state.type(state.fix ?? '')} {...stylex.props(s.hintButton)}>{state.fix}</button>?
          </>
        )}
      </div>
    </form>
  );
}

function Sent({state, children}: {state: SignUpState; children: ReactNode}) {
  return (
    <div role="status" {...stylex.props(s.done)}>
      <Icon icon={CheckIcon} size="sm" color="inherit" />
      <span {...stylex.props(s.grow)}>{children}</span>
      <Button label="Undo" variant="ghost" size="sm" onClick={state.undo} />
    </div>
  );
}

// ============= HEADERS =============

interface OpenProps {
  open: (issue: Issue) => void;
}

function MapHeader({open}: OpenProps) {
  const [at, setAt] = useState(0);
  const issue = ISSUES[at];
  const tint = \`var(--ct-\${issue.tint}-low)\`;
  return (
    <header {...stylex.props(s.map, s.mapTint(tint))} style={{...onMap, backgroundColor: tint}}>
      <div {...stylex.props(s.mapArt, s.mapWide)}><Terrain issue={issue} frame={WIDE} hasSummit /></div>
      <div {...stylex.props(s.wrap, s.mapText)}>
        <div aria-live="polite">
          <h3 {...stylex.props(s.mapTitle)}>{issue.title}</h3>
          <p {...stylex.props(s.mapPlace)}>{issue.place}</p>
          <p {...stylex.props(s.mapWriter)}>{issue.writer}, {issue.day}</p>
        </div>
        <div {...stylex.props(s.row, s.mapActions)}>
          <Button label="Read the letter" variant="primary" size="lg" onClick={() => open(issue)} />
          <span {...stylex.props(s.step)}>{at + 1} of {ISSUES.length}</span>
          <IconButton label="Newer letter" variant="ghost" size="lg" icon={<Icon icon={ArrowLeftIcon} size="sm" />} isDisabled={at === 0} onClick={() => setAt(at - 1)} />
          <IconButton label="Older letter" variant="ghost" size="lg" icon={<Icon icon={ArrowRightIcon} size="sm" />} isDisabled={at === ISSUES.length - 1} onClick={() => setAt(at + 1)} />
        </div>
      </div>
      <div {...stylex.props(s.mapArt, s.mapSmall)}><Terrain issue={issue} frame={SQUARE} hasSummit /></div>
    </header>
  );
}

/** The nameplate is a window onto this week's terrain. */
function MastheadHeader({open}: OpenProps) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const issue = ISSUES.find(item => topic === null || item.topics.includes(topic)) ?? ISSUES[0];
  const terrain = traceTerrain(issue, BANNER);
  return (
    <header {...stylex.props(s.wrap, s.mast)}>
      <div {...stylex.props(s.mastRow)}>
        <span>One place, every Thursday</span>
        <span>{issue.day}, letter {issue.number}</span>
      </div>
      <svg viewBox="0 0 420 92" role="img" aria-label="Contour" {...stylex.props(s.mastWord)}>
        <defs>
          <clipPath id="ct-word">
            <text x="-3" y="88" textLength="424" lengthAdjust="spacingAndGlyphs" fontSize="116" fontWeight="800" letterSpacing="-5">Contour</text>
          </clipPath>
        </defs>
        <g clipPath="url(#ct-word)">
          <rect width="420" height="92" style={{fill: \`color-mix(in oklab, var(--ct-\${issue.tint}-low), var(--ct-\${issue.tint}-high) 22%)\`}} />
          {terrain.bands.map((path, band) => (
            <path key={band} d={path} fillRule="evenodd" stroke="var(--ct-line)" strokeWidth="0.500" style={{fill: \`color-mix(in oklab, var(--ct-\${issue.tint}-low), var(--ct-\${issue.tint}-high) \${22 + Math.round(((band + 1) / BANDS) * 78)}%)\`}} />
          ))}
          {terrain.water && <path d={terrain.water} fill="var(--ct-water)" />}
        </g>
      </svg>
      <div {...stylex.props(s.mastRow)}>
        <nav aria-label="Topics" {...stylex.props(s.mastLinks)}>
          {TOPICS.map(item => (
            <button key={item.name} type="button" aria-pressed={topic === item.name} onClick={() => setTopic(topic === item.name ? null : item.name)} {...stylex.props(s.mastLink)} style={topic === item.name ? {textDecorationLine: 'underline', textDecorationThickness: 2} : undefined}>
              {item.name}
            </button>
          ))}
        </nav>
        <button type="button" onClick={() => open(issue)} {...stylex.props(s.mastLink)}>{issue.title}</button>
      </div>
    </header>
  );
}

function SplitHeader({open}: OpenProps) {
  return (
    <header {...stylex.props(s.wrap)}>
      <div {...stylex.props(s.split)}>
        <h3 {...stylex.props(s.splitTitle)}>Every Thursday, one place and why it looks like that</h3>
        <div>
          <p {...stylex.props(s.lede)}>Contour is a letter by three people who read maps for fun. It takes six minutes and usually ends with somewhere to go.</p>
          <Button label={\`Start with letter \${ISSUES[0].number}\`} variant="primary" size="lg" onClick={() => open(ISSUES[0])} />
        </div>
      </div>
      <div {...stylex.props(s.shelf)}>
        {ISSUES.slice(1, 6).map((issue, index) => (
          <button key={issue.number} type="button" onClick={() => open(issue)} {...stylex.props(s.cover, index === 4 && s.shelfLast)}>
            <span {...stylex.props(s.coverArt)}><Terrain issue={issue} frame={COVER} /></span>
            <span {...stylex.props(s.coverTitle)}>{issue.title}</span>
            <span {...stylex.props(s.quiet, s.small)}>{issue.day}</span>
          </button>
        ))}
      </div>
    </header>
  );
}

function TopicHeader({open}: OpenProps) {
  const [topic, setTopic] = useState<Topic | null>('Islands');
  const current = TOPICS.find(item => item.name === topic);
  const shown = ISSUES.filter(issue => topic === null || issue.topics.includes(topic));
  return (
    <header {...stylex.props(s.wrap)}>
      <div {...stylex.props(s.topicsHead)}>
        <div aria-live="polite">
          <h3 {...stylex.props(s.topicTitle)}>{current?.name ?? 'Everything'}</h3>
          <p {...stylex.props(s.topicNote)}>{current?.note ?? 'All the letters we still like.'}</p>
        </div>
        <div role="group" aria-label="Filter by topic" {...stylex.props(s.pills)}>
          <button type="button" aria-pressed={topic === null} onClick={() => setTopic(null)} {...stylex.props(s.pill, topic === null && s.pillOn)}>
            All<span {...stylex.props(s.pillCount)}>{ISSUES.length}</span>
          </button>
          {TOPICS.map(item => (
            <button key={item.name} type="button" aria-pressed={topic === item.name} onClick={() => setTopic(item.name)} {...stylex.props(s.pill, topic === item.name && s.pillOn)}>
              {item.name}<span {...stylex.props(s.pillCount)}>{ISSUES.filter(issue => issue.topics.includes(item.name)).length}</span>
            </button>
          ))}
        </div>
      </div>
      <ul {...stylex.props(s.stories)}>
        {shown.map(issue => (
          <li key={issue.number}>
            <button type="button" onClick={() => open(issue)} {...stylex.props(s.story)}>
              <span {...stylex.props(s.thumb)}><Terrain issue={issue} frame={SQUARE} /></span>
              <span {...stylex.props(s.storyTitle)}>{issue.title}</span>
              <span {...stylex.props(s.storyPlace)}>{issue.place}</span>
              <span {...stylex.props(s.storyDay)}>{issue.day}</span>
            </button>
          </li>
        ))}
      </ul>
    </header>
  );
}

// ============= SIGN-UPS =============

function StripSignUp() {
  const state = useSignUp();
  return (
    <section aria-label="Strip sign-up" {...stylex.props(s.strip)}>
      <div {...stylex.props(s.wrap, s.stripGrid)}>
        <h3 {...stylex.props(s.stripTitle)}>Get the next one on Thursday</h3>
        {state.sent === null ? <SignUpForm state={state} idle="Free. Leave from any letter." /> : <Sent state={state}>The next letter goes to {state.sent}</Sent>}
      </div>
    </section>
  );
}

/** What you pick on the left is what arrives on the right. */
function LetterSignUp() {
  const state = useSignUp();
  const [pace, setPace] = useState<Pace>('weekly');
  const [picked, setPicked] = useState<Topic[]>([]);
  const matching = ISSUES.filter(issue => picked.length === 0 || issue.topics.some(topic => picked.includes(topic)));
  const letter = matching.slice(0, PACE[pace].count);
  const lead = letter[0];
  const toggle = (topic: Topic) => setPicked(picked.includes(topic) ? picked.filter(item => item !== topic) : [...picked, topic]);

  return (
    <section aria-label="Letter sign-up" {...stylex.props(s.desk)}>
      <div {...stylex.props(s.wrap, s.deskGrid)}>
        <div {...stylex.props(s.deskForm)}>
          <h3 {...stylex.props(s.bigTitle)}>See the letter before you sign up</h3>
          <RadioList label="How often" value={pace} onChange={value => setPace(value as Pace)}>
            <RadioListItem value="weekly" label={PACE.weekly.label} description={PACE.weekly.note} />
            <RadioListItem value="monthly" label={PACE.monthly.label} description={PACE.monthly.note} />
          </RadioList>
          <fieldset {...stylex.props(s.fieldset)}>
            <legend {...stylex.props(s.legend)}>Only about</legend>
            <div {...stylex.props(s.pills)}>
              {TOPICS.map(item => (
                <button key={item.name} type="button" aria-pressed={picked.includes(item.name)} onClick={() => toggle(item.name)} {...stylex.props(s.pill, picked.includes(item.name) && s.pillOn)}>{item.name}</button>
              ))}
            </div>
          </fieldset>
          {state.sent === null ? (
            <SignUpForm state={state} idle={\`First one arrives \${PACE[pace].next}.\`} />
          ) : (
            <Sent state={state}>First one arrives {PACE[pace].next}</Sent>
          )}
        </div>
        <div {...stylex.props(s.sheetClip)}>
          <article aria-label="Letter preview" aria-live="polite" {...stylex.props(s.sheet)}>
            <div {...stylex.props(s.sheetHead)}>
              <span {...stylex.props(s.quiet)}>To</span>
              <p {...stylex.props(s.sheetValue)}>{state.email.trim() || 'you'}</p>
              <span {...stylex.props(s.quiet)}>Subject</span>
              <p {...stylex.props(s.sheetValue)}>{pace === 'weekly' ? lead.title : \`\${letter.length} \${letter.length === 1 ? 'place' : 'places'} worth a look\`}</p>
            </div>
            {pace === 'weekly' ? (
              <>
                <div {...stylex.props(s.sheetArt)}><Terrain issue={lead} frame={LETTER} hasSummit /></div>
                <div {...stylex.props(s.sheetBody)}>
                  <h4 {...stylex.props(s.letterTitle)}>{lead.title}</h4>
                  {lead.story.map(text => <p key={text} {...stylex.props(s.letterText)}>{text}</p>)}
                </div>
              </>
            ) : (
              <div {...stylex.props(s.sheetBody)}>
                {letter.map(issue => (
                  <div key={issue.number} {...stylex.props(s.digest)}>
                    <span {...stylex.props(s.thumb)} style={{height: 84}}><Terrain issue={issue} frame={SQUARE} /></span>
                    <div>
                      <h4 {...stylex.props(s.storyTitle)} style={{margin: 0, color: 'inherit'}}>{issue.title}</h4>
                      <p {...stylex.props(s.quiet, s.small)}>{issue.place}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}

function FieldSignUp() {
  const state = useSignUp();
  return (
    <section aria-label="Field sign-up" {...stylex.props(s.field)} style={onMap}>
      <div {...stylex.props(s.fieldArt)}><Terrain issue={ISSUES[7]} frame={WIDE} hasSummit /></div>
      <div {...stylex.props(s.wrap, s.fieldText)}>
        <div {...stylex.props(s.fieldInner)}>
          <h3 {...stylex.props(s.fieldTitle)}>Go somewhere on Thursday</h3>
          <p {...stylex.props(s.mapWriter)}>One place, one map, about six minutes.</p>
          {state.sent === null ? <SignUpForm state={state} label="Take me there" idle="We only use your address for the letter." /> : <Sent state={state}>See you Thursday, {state.sent}</Sent>}
        </div>
      </div>
    </section>
  );
}

// ============= PAGE =============

function Specimen({name, note, isFirst = false, children}: {name: string; note: string; isFirst?: boolean; children: ReactNode}) {
  return (
    <section aria-label={name}>
      <div {...stylex.props(s.wrap, s.caption, isFirst && s.captionFirst)}>
        <h2 {...stylex.props(s.captionName)}>{name}</h2>
        <p {...stylex.props(s.quiet)}>{note}</p>
      </div>
      {children}
    </section>
  );
}

export default function MarketingHeaderNewsletter() {
  const scroller = useRef<HTMLDivElement>(null);
  const signUps = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<string>('headers');
  const [reading, setReading] = useState<Issue | null>(null);
  const [isReading, setIsReading] = useState(false);

  const open = (issue: Issue) => {
    setReading(issue);
    setIsReading(true);
  };

  const jump = (id: string) => {
    const box = scroller.current;
    if (box === null || signUps.current === null) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = id === 'headers' ? 0 : box.scrollTop + signUps.current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTo({top, behavior: calm ? 'auto' : 'smooth'});
  };

  const spy = () => {
    const box = scroller.current;
    if (box === null || signUps.current === null) return;
    const offset = signUps.current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    setPart(offset < box.clientHeight * 0.4 ? 'signups' : 'headers');
  };

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.bar)}>
              <h1 {...stylex.props(s.title)}>Contour</h1>
              <SegmentedControl label="Go to" value={part} onChange={jump}>
                {SECTIONS.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.label} />)}
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} ref={scroller} onScroll={spy}>
            <Specimen isFirst name="Map" note="The latest letter takes the whole width."><MapHeader open={open} /></Specimen>
            <Specimen name="Masthead" note="The name is the picture. Topics change what you see through it."><MastheadHeader open={open} /></Specimen>
            <Specimen name="Shelf" note="Says what it is, then shows five."><SplitHeader open={open} /></Specimen>
            <Specimen name="Topic" note="For category pages. The filters and the title are the same thing."><TopicHeader open={open} /></Specimen>
            <div ref={signUps}>
              <Specimen name="Strip" note="Between two sections, or above a footer."><StripSignUp /></Specimen>
              <Specimen name="Letter" note="Pick what you want and read it first."><LetterSignUp /></Specimen>
              <Specimen name="Field" note="The last thing on the page."><FieldSignUp /></Specimen>
            </div>
            <div {...stylex.props(s.end)} />
          </LayoutContent>
        }
      />
      <Dialog isOpen={isReading} onOpenChange={setIsReading} width={600} padding={0} style={theme}>
        {reading && (
          <>
            <div {...stylex.props(s.dialogHead)}><DialogHeader title={reading.title} subtitle={\`\${reading.place}, \${reading.day}\`} onOpenChange={setIsReading} /></div>
            <div {...stylex.props(s.dialogArt)}><Terrain issue={reading} frame={LETTER} hasSummit /></div>
            <div {...stylex.props(s.dialogBody)}>
              {reading.story.map((text, index) => <p key={text} {...stylex.props(s.dialogText, index > 0 && s.dialogNext)}>{text}</p>)}
              <p {...stylex.props(s.quiet, s.dialogNext)}>{reading.writer}</p>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};