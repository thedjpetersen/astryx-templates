var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fitness Activity Feed: what the club did this week, as routes you can trace.
 *
 * Frame: LayoutHeader (mark, filter, add) over one scrolling page of three
 * columns: your week 264 | the feed 600 | the club climb and people 288.
 *
 * Every route is sampled once and everything reads from those samples: the line
 * on the map, the climb, the pace of each mile, and the totals. Running a
 * finger along the chart moves a dot along the map; choosing a mile thickens
 * that stretch of road. Adding an activity changes your week and the club climb.
 *
 * Responsive contract:
 * - >=1180px: three columns; the side columns stay put while the feed scrolls.
 * - 820-1179px: your week and the club climb share one side column.
 * - <820px: your week, the feed, then the club climb in one column.
 *
 * Container policy: an activity is the one kind of card. Side columns are plain.
 *
 * Fixture policy: the week of July 6, 2026, in miles and feet. Maps are drawn
 * in SVG from fixed points; photos are local files. No clocks or randomness.
 */

import {
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MapPinIcon, MessageCircleIcon, PlusIcon, ThumbsUpIcon, TrophyIcon} from 'lucide-react';

// ============= ROUTES =============

const MAP_W = 640;
const MAP_H = 300;
const SAMPLES = 200;

type Point = [number, number];
type SceneId = 'headlands' | 'bay' | 'city' | 'hills';
interface Route {
  scene: SceneId;
  points: Point[];
  isLoop: boolean;
  /** Share of the way around, and the height there in feet. */
  heights: Point[];
}

const ROUTES: Record<SceneId, Route> = {
  headlands: {
    scene: 'headlands',
    isLoop: true,
    points: [
      [508, 250], [470, 232], [430, 242], [388, 214], [344, 222], [300, 190], [258, 204],
      [214, 172], [188, 128], [222, 92], [270, 104], [306, 70], [356, 88], [402, 60],
      [446, 92], [482, 130], [462, 172], [496, 208],
    ],
    heights: [
      [0, 60], [0.12, 210], [0.2, 180], [0.36, 560], [0.44, 480], [0.58, 830], [0.7, 520],
      [0.78, 610], [0.92, 190], [1, 60],
    ],
  },
  bay: {
    scene: 'bay',
    isLoop: true,
    points: [
      [104, 214], [112, 150], [160, 98], [228, 72], [306, 46], [394, 56], [468, 82], [536, 122],
      [552, 186], [506, 238], [424, 252], [338, 244], [262, 262], [174, 256],
    ],
    heights: [
      [0, 20], [0.14, 60], [0.26, 320], [0.35, 140], [0.5, 410], [0.62, 90], [0.8, 180],
      [0.9, 30], [1, 20],
    ],
  },
  city: {
    scene: 'city',
    isLoop: false,
    points: [
      [84, 92], [142, 118], [208, 112], [272, 140], [342, 156], [404, 150], [476, 186],
      [548, 214], [540, 224], [468, 197], [402, 161], [340, 167], [268, 151], [206, 123],
      [140, 129], [92, 106],
    ],
    heights: [[0, 12], [0.2, 26], [0.36, 14], [0.5, 48], [0.66, 12], [0.84, 30], [1, 12]],
  },
  hills: {
    scene: 'hills',
    isLoop: false,
    points: [
      [86, 246], [150, 252], [214, 232], [250, 196], [206, 168], [262, 142], [330, 164],
      [384, 142], [346, 104], [410, 82], [478, 108], [534, 72],
    ],
    heights: [
      [0, 110], [0.16, 150], [0.34, 480], [0.42, 420], [0.6, 760], [0.68, 700], [0.86, 1080],
      [1, 1010],
    ],
  },
};

interface Sample {
  x: number;
  y: number;
  /** Miles from the start. */
  at: number;
  feet: number;
  /** Seconds from the start. */
  time: number;
}

/** One smooth curve through every point. */
function curve(points: Point[], isLoop: boolean, t: number): Point {
  const spans = isLoop ? points.length : points.length - 1;
  const place = Math.min(t, 0.99999) * spans;
  const i = Math.floor(place);
  const f = place - i;
  const get = (index: number): Point =>
    isLoop
      ? points[(index + points.length) % points.length]
      : points[Math.min(points.length - 1, Math.max(0, index))];
  const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
  const mix = (k: 0 | 1) =>
    0.5 *
    (2 * b[k] +
      (c[k] - a[k]) * f +
      (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f +
      (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
  return [mix(0), mix(1)];
}

function heightAt(heights: Point[], t: number): number {
  const next = heights.findIndex(([at]) => at >= t);
  if (next <= 0) return heights[0][1];
  const [fromAt, from] = heights[next - 1];
  const [toAt, to] = heights[next];
  const f = (t - fromAt) / (toAt - fromAt);
  const eased = (1 - Math.cos(f * Math.PI)) / 2;
  return from + (to - from) * eased + Math.sin(t * 70) * 3;
}

/** Distance, height, and time at 201 even steps, scaled to the real totals. */
function sampleRoute(route: Route, miles: number, seconds: number, drag: number): Sample[] {
  const raw = Array.from({length: SAMPLES + 1}, (_, i) => curve(route.points, route.isLoop, i / SAMPLES));
  const steps = raw.map((point, i) =>
    i === 0 ? 0 : Math.hypot(point[0] - raw[i - 1][0], point[1] - raw[i - 1][1]),
  );
  const length = steps.reduce((sum, step) => sum + step, 0);
  let gone = 0;
  let effort = 0;
  const out = raw.map((point, i): Sample => {
    gone += steps[i];
    const at = (gone / length) * miles;
    return {x: point[0], y: point[1], at, feet: heightAt(route.heights, gone / length), time: 0};
  });
  // Uphill costs time and downhill gives a little back.
  const efforts = out.map((sample, i) => {
    if (i === 0) return 0;
    const run = sample.at - out[i - 1].at;
    const grade = (sample.feet - out[i - 1].feet) / Math.max(run * 5280, 1);
    effort += run * Math.max(0.55, 1 + grade * (grade > 0 ? drag : drag * 0.45));
    return effort;
  });
  return out.map((sample, i) => ({...sample, time: (efforts[i] / effort) * seconds}));
}

const climbOf = (samples: Sample[]) =>
  Math.round(
    samples.reduce(
      (sum, sample, i) => (i === 0 ? 0 : sum + Math.max(0, sample.feet - samples[i - 1].feet)),
      0,
    ) / 10,
  ) * 10;

interface Split {
  from: number;
  to: number;
  /** Seconds per mile. */
  pace: number;
}
function timeAt(samples: Sample[], mile: number): number {
  const next = samples.findIndex(sample => sample.at >= mile);
  if (next <= 0) return next === 0 ? 0 : samples[samples.length - 1].time;
  const a = samples[next - 1];
  const b = samples[next];
  return a.time + ((mile - a.at) / (b.at - a.at)) * (b.time - a.time);
}
function splitsOf(samples: Sample[], step: number): Split[] {
  const total = samples[samples.length - 1].at;
  const out: Split[] = [];
  for (let from = 0; from < total - 0.01; from += step) {
    const to = Math.min(from + step, total);
    out.push({from, to, pace: (timeAt(samples, to) - timeAt(samples, from)) / (to - from)});
  }
  return out;
}

const linePath = (samples: Sample[]) =>
  samples.map((sample, i) => \`\${i === 0 ? 'M' : 'L'}\${sample.x.toFixed(1)} \${sample.y.toFixed(1)}\`).join('');

// ============= PEOPLE AND ACTIVITIES =============

type PersonId = 'wren' | 'maya' | 'tom' | 'priya' | 'ade' | 'lucia' | 'sol';
const PEOPLE: Record<PersonId, string> = {
  wren: 'Wren Calloway',
  maya: 'Maya Lindqvist',
  tom: 'Tom Ferreira',
  priya: 'Priya Raman',
  ade: 'Ade Balogun',
  lucia: 'Lucia Marsh',
  sol: 'Sol Whitaker',
};
const ME: PersonId = 'wren';

type Hair = 'long' | 'short' | 'bun' | 'curly';
/** Background, skin, hair color, shirt, and how they wear their hair. */
const LOOKS: Record<PersonId, [string, string, string, string, Hair]> = {
  wren: ['#FFD9B8', '#E9B48E', '#8A3B1E', '#C73E0A', 'bun'],
  maya: ['#CFE3F2', '#F2CBAA', '#D9A441', '#2B5F8A', 'long'],
  tom: ['#D5E6CC', '#D9A078', '#3B2A20', '#3F6B4C', 'short'],
  priya: ['#F6D3DC', '#B4774E', '#231A1C', '#8C2F55', 'long'],
  ade: ['#FBE3A1', '#7A4A2E', '#1D1614', '#1F5E63', 'curly'],
  lucia: ['#DCD6F2', '#E3AF86', '#4A2C22', '#5A4699', 'curly'],
  sol: ['#CDE8E3', '#F0C6A2', '#9C9A96', '#24504A', 'short'],
};
const HAIR: Record<Hair, string> = {
  long: '<path d="M10 19c0-15 20-15 20 0v13H10Z"/>',
  short: '<path d="M11.500 19c-1-14 18-14 17 0-1-4-3-6-6-6-4 1-9 1-11 6Z"/>',
  bun: '<circle cx="20" cy="6.500" r="4"/><path d="M11 20c-1-14 19-14 18 0Z"/>',
  curly: '<circle cx="13" cy="15" r="5"/><circle cx="20" cy="11" r="6"/><circle cx="27" cy="15" r="5"/><circle cx="12" cy="20" r="3.500"/><circle cx="28" cy="20" r="3.500"/>',
};
/** A small drawn portrait, as an image Avatar can show. */
function portrait(id: PersonId): string {
  const [back, skin, hair, shirt, style] = LOOKS[id];
  const fringe =
    style === 'short'
      ? ''
      : \`<path fill="\${hair}" d="M13 18c0-9 14-9 14 0-3-1-5-2-6-4-2 2-4 3-8 4Z"/>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(
    \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="\${back}"/><g fill="\${hair}">\${HAIR[style]}</g><path fill="\${shirt}" d="M6 42c0-9 6-12 14-12s14 3 14 12Z"/><path fill="\${skin}" d="M16.500 25h7v5.500a3.500 3.500 0 0 1-7 0Z"/><ellipse cx="20" cy="20" rx="7" ry="8" fill="\${skin}"/>\${fringe}</svg>\`,
  )}\`;
}
const FACES = Object.fromEntries(
  (Object.keys(LOOKS) as PersonId[]).map(id => [id, portrait(id)]),
) as Record<PersonId, string>;

const first = (id: PersonId) => PEOPLE[id].split(' ')[0];

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

type Sport = 'run' | 'ride';
interface Snap {
  src: string;
  alt: string;
  /** Where and when it was taken, written on the photo. */
  place: string;
  /** What to keep in view when the photo is cropped. */
  focus: string;
}
interface Activity {
  id: string;
  by: PersonId;
  sport: Sport;
  title: string;
  note?: string;
  when: string;
  /** 0 is Monday. */
  day: number;
  miles: number;
  seconds: number;
  route?: SceneId;
  best?: string;
  snap?: Snap;
  kudos: PersonId[];
  comments: Array<{by: PersonId; text: string}>;
}

const FEED: Activity[] = [
  {
    id: 'headlands',
    by: 'maya',
    sport: 'run',
    title: 'Headlands before work',
    note: 'Fog the whole way up, then this. Lucia took the photo.',
    when: 'Today at 6:12 AM',
    day: 4,
    miles: 8.2,
    seconds: 4386,
    route: 'headlands',
    best: 'Her fastest climb up Hawk Hill, by 22 seconds',
    snap: {
      src: photo('catalog/media-trail-runner.webp'),
      alt: 'Maya running a ridge trail above a valley full of fog at sunrise',
      place: 'Hawk Hill, 6:48 AM',
      focus: '50% 60%',
    },
    kudos: ['tom', 'ade', 'lucia', 'priya'],
    comments: [
      {by: 'tom', text: 'That second climb is no joke. Save me a spot Tuesday?'},
      {by: 'maya', text: 'Yes! Meeting at the bridge, 6 sharp.'},
    ],
  },
  {
    id: 'bay',
    by: 'tom',
    sport: 'ride',
    title: 'Around the bay with the Thursday group',
    when: 'Yesterday at 5:40 PM',
    day: 3,
    miles: 26.4,
    seconds: 5642,
    route: 'bay',
    kudos: ['maya', 'sol'],
    comments: [{by: 'sol', text: 'Never let me pull into that headwind again.'}],
  },
  {
    id: 'city',
    by: 'wren',
    sport: 'run',
    title: 'Easy along the water',
    when: 'Wednesday at 7:05 AM',
    day: 2,
    miles: 5.1,
    seconds: 2754,
    route: 'city',
    snap: {
      src: photo('catalog/scene-ocean-surf.webp'),
      alt: 'A green wave curling in low sun, with a surfer paddling out beyond it',
      place: 'Ocean Beach, 7:31 AM',
      focus: '50% 55%',
    },
    kudos: ['maya', 'priya', 'ade'],
    comments: [],
  },
  {
    id: 'hills',
    by: 'priya',
    sport: 'run',
    title: 'Up Mount Tam, slowly',
    note: 'Stopped at the falls for longer than I ran. Took the bus back down.',
    when: 'Tuesday at 8:30 AM',
    day: 1,
    miles: 6.4,
    seconds: 4224,
    route: 'hills',
    snap: {
      src: photo('catalog/scene-waterfall-hike.webp'),
      alt: 'A waterfall dropping into a green pool among ferns and tall firs',
      place: 'Cataract Falls, 9:12 AM',
      focus: '50% 52%',
    },
    kudos: ['maya', 'tom', 'lucia', 'sol', 'ade'],
    comments: [],
  },
];

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TODAY = 4;
const GOAL = 25;
/** Your miles this week that are not in the feed. */
const OTHER_MILES = [4.6, 0, 0, 6.2, 0, 0, 0];

const CLIMB_GOAL = 60000;
/** Feet climbed in July before this week. */
const EARLIER: Partial<Record<PersonId, number>> = {
  maya: 9420,
  priya: 8260,
  tom: 7930,
  ade: 7480,
  wren: 3110,
};

const mapped = (activity: Activity): Sample[] | null =>
  activity.route
    ? sampleRoute(
        ROUTES[activity.route],
        activity.miles,
        activity.seconds,
        activity.sport === 'run' ? 3.4 : 9,
      )
    : null;

// ============= HELPERS =============

function clock(seconds: number): string {
  const all = Math.round(seconds);
  const hours = Math.floor(all / 3600);
  const minutes = Math.floor((all % 3600) / 60);
  const rest = String(all % 60).padStart(2, '0');
  return hours > 0 ? \`\${hours}:\${String(minutes).padStart(2, '0')}:\${rest}\` : \`\${minutes}:\${rest}\`;
}
const speed = (sport: Sport, pace: number) =>
  sport === 'run' ? \`\${clock(pace)} a mile\` : \`\${(3600 / pace).toFixed(1)} mph\`;
const feet = (value: number) => Math.round(value).toLocaleString('en-US');

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 819px)';
const MID = '@media (min-width: 820px) and (max-width: 1179px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#C73E0A, #FF8D54)',
  '--color-text-accent': 'light-dark(#B83807, #FF9C69)',
  '--color-icon-accent': 'light-dark(#B83807, #FF9C69)',
  '--color-on-accent': 'light-dark(#FFFFFF, #321002)',
  '--color-accent-muted': 'light-dark(#FDE8DE, #45251A)',
  '--color-background-body': 'light-dark(#F0F2F1, #0F1212)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191D1D)',
  '--color-background-card': 'light-dark(#FFFFFF, #191D1D)',
  '--color-text-secondary': 'light-dark(#5B6664, #A4AFAD)',
  '--color-border': 'light-dark(#DFE4E2, #2C3332)',
  '--color-border-emphasized': 'light-dark(#C2CBC8, #46504E)',
  '--color-neutral': 'light-dark(#DFE5E2, #2A3130)',
  '--cc-land': 'light-dark(#E9EEE2, #232B27)',
  '--cc-park': 'light-dark(#CFE0C2, #2B3A2F)',
  '--cc-water': 'light-dark(#B9DCEA, #17323D)',
  '--cc-road': 'light-dark(#FFFFFF, #37413C)',
  '--cc-line': 'light-dark(#C4D3B5, #38473B)',
  '--cc-case': 'light-dark(#FFFFFF, #0F1212)',
  '--cc-ink': 'light-dark(#1B2422, #F0F5F3)',
  '--cc-on-ink': 'light-dark(#FFFFFF, #14201D)',
  '--cc-climb': 'light-dark(#D7DEDB, #35403D)',
  '--cc-gold': 'light-dark(#8A5A00, #FFCF66)',
  '--cc-gold-soft': 'light-dark(#FFF2CF, #3C3116)',
  '--cc-snow': 'light-dark(#FFFFFF, #DCE8E4)',
  '--cc-hill-1': 'light-dark(#C9D8D3, #2A3936)',
  '--cc-hill-2': 'light-dark(#8FB0A6, #3E5A52)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 1232,
    marginInline: 'auto',
    minHeight: 36,
  },
  headerSurface: {backgroundColor: 'var(--color-background-surface)'},
  mark: {width: 30, height: 30, flexShrink: 0},
  brand: {
    flexGrow: 1,
    margin: 0,
    fontSize: 18,
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.015em',
  },

  layout: {
    display: 'grid',
    gridTemplateColumns: {
      default: '264px minmax(0, 600px) 288px',
      [MID]: '248px minmax(0, 1fr)',
      [PHONE]: 'minmax(0, 1fr)',
    },
    columnGap: {default: 40, [MID]: 28},
    rowGap: 20,
    justifyContent: 'center',
    alignItems: 'start',
    maxWidth: 1280,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingBlock: {default: 24, [PHONE]: 16},
    paddingInline: {default: 24, [PHONE]: 12},
  },
  side: {
    position: {default: 'sticky', [PHONE]: 'static'},
    insetBlockStart: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 36,
    paddingInline: {default: 0, [PHONE]: 6},
  },
  feed: {display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 650},
  small: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  grow: {flexGrow: 1, minWidth: 0},

  // ---- your week ----
  big: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 40,
    lineHeight: '46px',
    fontWeight: 720,
    letterSpacing: '-0.03em',
  },
  bigUnit: {marginInlineStart: 7, fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em'},
  goal: {
    position: 'relative',
    height: 10,
    marginBlockStart: 14,
    marginBlockEnd: 6,
    borderRadius: 5,
    backgroundColor: 'var(--cc-climb)',
    overflow: 'hidden',
  },
  goalFill: {
    display: 'block',
    height: '100%',
    borderRadius: 5,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  days: {display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, marginBlockStart: 18},
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: {default: 122, [PHONE]: 92},
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  dayBar: {
    width: '100%',
    marginBlockStart: 3,
    marginBlockEnd: 6,
    borderRadius: 6,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'height',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  dayRest: {height: 4, borderRadius: 2, backgroundColor: 'var(--cc-climb)'},
  dayNow: {color: 'var(--color-text-primary)', fontWeight: 700},

  // ---- activity ----
  card: {
    borderRadius: 22,
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
    boxShadow: 'var(--shadow-low)',
  },
  pad: {paddingInline: {default: 20, [PHONE]: 16}},
  who: {display: 'flex', alignItems: 'center', gap: 10, paddingBlockStart: 16},
  whoName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 650},
  title: {
    margin: 0,
    marginBlockStart: 12,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 23,
    lineHeight: '30px',
    fontWeight: 700,
    letterSpacing: '-0.018em',
    textWrap: 'balance',
  },
  note: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  stats: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: {default: 34, [PHONE]: 22},
    rowGap: 8,
    margin: 0,
    marginBlockStart: 12,
    marginBlockEnd: 16,
  },
  statName: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  statValue: {
    margin: 0,
    fontSize: {default: 21, [PHONE]: 19},
    lineHeight: '27px',
    fontWeight: 650,
    letterSpacing: '-0.012em',
  },
  unit: {fontSize: 14, fontWeight: 500, letterSpacing: 0},
  best: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    paddingBlock: 9,
    backgroundColor: 'var(--cc-gold-soft)',
    color: 'var(--cc-gold)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 650,
  },

  // ---- map ----
  snap: {position: 'relative', margin: 0, aspectRatio: {default: '2 / 1', [PHONE]: '16 / 10'}, overflow: 'hidden'},
  snapPhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  snapPlace: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    paddingInline: {default: 20, [PHONE]: 16},
    paddingBlockStart: 44,
    paddingBlockEnd: 12,
    backgroundImage: 'linear-gradient(rgba(8, 14, 13, 0), rgba(8, 14, 13, 0.72) 62%)',
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 650,
  },
  map: {position: 'relative', aspectRatio: '640 / 300', backgroundColor: 'var(--cc-land)'},
  mapSvg: {display: 'block', width: '100%', height: '100%'},
  contour: {fill: 'none', stroke: 'var(--cc-line)', strokeWidth: 1.2},
  road: {fill: 'none', stroke: 'var(--cc-road)', strokeWidth: 5, strokeLinecap: 'round'},
  roadSmall: {fill: 'none', stroke: 'var(--cc-road)', strokeWidth: 2.5},
  routeCase: {
    fill: 'none',
    stroke: 'var(--cc-case)',
    strokeWidth: 8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  route: {
    fill: 'none',
    stroke: 'var(--color-accent)',
    strokeWidth: 4.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  stretch: {
    fill: 'none',
    stroke: 'var(--cc-ink)',
    strokeWidth: 6.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },

  // ---- chart ----
  chartHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBlockStart: 14,
    minHeight: 32,
  },
  readout: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  readStrong: {color: 'var(--color-text-primary)', fontWeight: 650},
  chart: {
    position: 'relative',
    height: 92,
    marginBlockStart: 10,
    cursor: 'crosshair',
    touchAction: 'pan-y',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
  },
  chartSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  climbArea: {fill: 'var(--cc-climb)'},
  climbDone: {fill: 'var(--color-accent-muted)'},
  climbLine: {
    fill: 'none',
    stroke: 'var(--color-accent)',
    strokeWidth: 2,
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  },
  needle: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    borderRadius: 1,
    backgroundColor: 'var(--cc-ink)',
    pointerEvents: 'none',
  },
  splits: {display: 'flex', alignItems: 'flex-end', gap: 4, height: 92, marginBlockStart: 10},
  split: {
    minWidth: 0,
    padding: 0,
    height: '100%',
    display: 'flex',
    alignItems: 'flex-end',
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  splitBar: {
    display: 'flex',
    justifyContent: 'center',
    width: '100%',
    borderRadius: 6,
    paddingBlockStart: 5,
    boxSizing: 'border-box',
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      ':is(button:hover *)': {
        default: 'var(--color-accent-muted)',
        [HOVER]: 'var(--color-border-emphasized)',
      },
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    overflow: 'hidden',
  },
  splitBest: {
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontWeight: 650,
  },
  splitOn: {backgroundColor: 'var(--cc-ink)', color: 'var(--cc-on-ink)', fontWeight: 650},
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 5,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },

  // ---- kudos ----
  social: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 14,
    paddingBlock: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  kudos: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    minHeight: 36,
    paddingInline: 13,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-neutral)',
      ':hover': {default: 'var(--color-neutral)', [HOVER]: 'var(--color-accent-muted)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    transform: {default: 'none', ':active:not(:disabled)': 'scale(0.95)'},
    transitionProperty: 'transform, background-color',
    transitionDuration: {default: '130ms', [REDUCED]: '0ms'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  kudosOn: {
    backgroundColor: {
      default: 'var(--color-accent)',
      ':hover': 'var(--color-accent)',
    },
    color: 'var(--color-on-accent)',
  },
  faces: {marginInlineStart: 'auto'},
  talk: {listStyle: 'none', margin: 0, padding: 0, paddingBlockEnd: 6},
  said: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: 10,
    paddingBlock: 6,
    fontSize: 15,
    lineHeight: '21px',
  },
  composer: {paddingBlockEnd: 16},

  // ---- club ----
  peak: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 12},
  ranks: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: 8},
  rank: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 10,
    minHeight: 40,
    fontSize: 15,
    lineHeight: '21px',
  },
  rankMe: {fontWeight: 700},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  // ---- form ----
  form: {display: 'grid', gap: 16, padding: 16},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= MAPS =============

/** Rings of equal height around a hilltop. */
function Hill({x, y, size, rings, seed}: {x: number; y: number; size: number; rings: number; seed: number}) {
  return (
    <>
      {Array.from({length: rings}, (_, ring) => {
        const radius = (size * (ring + 1)) / rings;
        const path = Array.from({length: 41}, (_, i) => {
          const angle = (i / 40) * Math.PI * 2;
          const wobble =
            1 + 0.16 * Math.sin(angle * 2 + seed) + 0.1 * Math.sin(angle * 3 + seed * 2.3 + ring * 0.12);
          const px = x + Math.cos(angle) * radius * wobble * 1.35;
          const py = y + Math.sin(angle) * radius * wobble;
          return \`\${i === 0 ? 'M' : 'L'}\${px.toFixed(1)} \${py.toFixed(1)}\`;
        }).join('');
        return <path key={ring} d={\`\${path}Z\`} {...stylex.props(s.contour)} />;
      })}
    </>
  );
}

function Scene({id}: {id: SceneId}) {
  const water = {fill: 'var(--cc-water)'};
  const park = {fill: 'var(--cc-park)'};
  const scenes: Record<SceneId, ReactNode> = {
    headlands: (
      <>
        <path d="M150 0h330l60 90-40 130-150 40-160-30-80-110Z" style={park} />
        <Hill x={300} y={140} size={118} rings={7} seed={1.2} />
        <Hill x={430} y={110} size={74} rings={5} seed={3.1} />
        <path d="M0 0h116c-6 40 34 66 18 112-14 42 20 74 64 104 52 34 128 36 176 84H0Z" style={water} />
        <path d="M640 40c-40 30-74 60-84 110s-30 90-20 150" {...stylex.props(s.road)} />
        <path d="M556 150c-50-4-86 30-130 20M500 300c10-40 0-60 8-90" {...stylex.props(s.roadSmall)} />
      </>
    ),
    bay: (
      <>
        <path d="M0 0h180l-40 90-80 60-60 10ZM470 0h170v110l-90-20Z" style={park} />
        <Hill x={100} y={56} size={64} rings={4} seed={0.4} />
        <Hill x={560} y={52} size={62} rings={4} seed={2.2} />
        <path d="M168 176c10-54 74-82 142-90s138 2 176 50 6 78-52 82-104-4-150 10-126 6-116-52Z" style={water} />
        <path d="M0 236c70-20 90 30 170 40s150-20 240-4 160-10 230 0" {...stylex.props(s.road)} />
        <path d="M60 0c10 60 40 110 20 180s-20 80-10 120M590 300c-10-60 10-110-10-160s0-100 10-140" {...stylex.props(s.roadSmall)} />
      </>
    ),
    city: (
      <>
        <g>
          {Array.from({length: 13}, (_, i) => (
            <path key={\`a\${i}\`} d={\`M\${i * 54 - 40} 80 L\${i * 54 - 120} 320\`} {...stylex.props(s.roadSmall)} />
          ))}
          {Array.from({length: 5}, (_, i) => (
            <path key={\`b\${i}\`} d={\`M-10 \${150 + i * 40} L650 \${268 + i * 40}\`} {...stylex.props(s.roadSmall)} />
          ))}
        </g>
        <path d="M236 212l96 17-24 62-94-18ZM470 268l84 16-10 30h-90Z" style={park} />
        <path d="M0 0h640v196c-50-12-90-46-150-56-60-12-90 8-150-4s-90-40-150-36S70 96 0 66Z" style={water} />
        <path d="M168 104l6-34h12l-4 36ZM366 138l8-40h12l-6 42ZM448 132l12-36h12l-10 42Z" style={{fill: 'var(--cc-land)'}} />
      </>
    ),
    hills: (
      <>
        <path d="M120 0h520v220l-140 40-220-20-150-90Z" style={park} />
        <Hill x={480} y={92} size={130} rings={8} seed={0.7} />
        <Hill x={250} y={168} size={86} rings={6} seed={2.6} />
        <path d="M0 270c60-14 110 0 160 8s110 10 160 22H0Z" style={water} />
        <path d="M0 210c60 6 100 34 170 40s120 10 200 50M640 250c-60 0-90 20-130 50" {...stylex.props(s.road)} />
        <path d="M60 0c-10 70 20 130 60 170s30 60 50 80" {...stylex.props(s.roadSmall)} />
      </>
    ),
  };
  return <>{scenes[id]}</>;
}

interface RouteMapProps {
  scene: SceneId;
  samples: Sample[];
  marker: number | null;
  stretch: Split | null;
  markEvery: number;
}

function RouteMap({scene, samples, marker, stretch, markEvery}: RouteMapProps) {
  const start = samples[0];
  const end = samples[samples.length - 1];
  const spot = marker === null ? null : samples[marker];
  const picked = stretch
    ? samples.filter(sample => sample.at >= stretch.from - 0.02 && sample.at <= stretch.to + 0.02)
    : [];
  const signs: Sample[] = [];
  for (let mile = markEvery; mile < end.at - markEvery * 0.35; mile += markEvery) {
    const sign = samples.find(sample => sample.at >= mile);
    if (sign) signs.push(sign);
  }
  return (
    <div {...stylex.props(s.map)}>
      <svg
        viewBox={\`0 0 \${MAP_W} \${MAP_H}\`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Map of the route"
        {...stylex.props(s.mapSvg)}>
        <Scene id={scene} />
        <path d={linePath(samples)} {...stylex.props(s.routeCase)} />
        <path d={linePath(samples)} {...stylex.props(s.route)} />
        {picked.length > 1 && <path d={linePath(picked)} {...stylex.props(s.stretch)} />}
        {signs.map((sign, i) => (
          <g key={i} transform={\`translate(\${sign.x} \${sign.y})\`}>
            <circle r="8.500" style={{fill: 'var(--cc-case)'}} />
            <text
              y="4"
              fontSize="11"
              fontWeight="700"
              textAnchor="middle"
              fontFamily="var(--font-family-body)"
              style={{fill: 'var(--cc-ink)'}}>
              {(i + 1) * markEvery}
            </text>
          </g>
        ))}
        <circle cx={end.x} cy={end.y} r="7" style={{fill: 'var(--cc-ink)', stroke: 'var(--cc-case)'}} strokeWidth="2.500" />
        <circle cx={start.x} cy={start.y} r="7" style={{fill: '#23A05C', stroke: 'var(--cc-case)'}} strokeWidth="2.500" />
        {spot && (
          <circle
            cx={spot.x}
            cy={spot.y}
            r="9"
            style={{fill: 'var(--color-accent)', stroke: 'var(--cc-ink)'}}
            strokeWidth="3.500"
          />
        )}
      </svg>
    </div>
  );
}

// ============= CHARTS =============

interface ClimbChartProps {
  samples: Sample[];
  marker: number | null;
  onMark: (index: number | null) => void;
}

function ClimbChart({samples, marker, onMark}: ClimbChartProps) {
  const total = samples[samples.length - 1].at;
  const high = Math.max(...samples.map(sample => sample.feet));
  const low = Math.min(...samples.map(sample => sample.feet));
  // A flat route should look flat, so the scale never zooms past 200 feet.
  const room = Math.max(high - low, 200);
  const xOf = (sample: Sample) => (sample.at / total) * 1000;
  const yOf = (sample: Sample) => 96 - ((sample.feet - low) / room) * 88;
  const line = samples
    .map((sample, i) => \`\${i === 0 ? 'M' : 'L'}\${xOf(sample).toFixed(1)} \${yOf(sample).toFixed(1)}\`)
    .join('');
  const done = marker === null ? [] : samples.slice(0, marker + 1);
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const mile = ((event.clientX - box.left) / box.width) * total;
    const index = samples.findIndex(sample => sample.at >= mile);
    onMark(index === -1 ? SAMPLES : Math.max(0, index));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = event.key === 'ArrowRight' ? 4 : event.key === 'ArrowLeft' ? -4 : 0;
    if (by === 0) return;
    event.preventDefault();
    onMark(Math.min(SAMPLES, Math.max(0, (marker ?? 0) + by)));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Place on the route"
      aria-valuemin={0}
      aria-valuemax={Math.round(total * 10) / 10}
      aria-valuenow={marker === null ? 0 : Math.round(samples[marker].at * 10) / 10}
      aria-valuetext={
        marker === null
          ? 'Not on the route'
          : \`Mile \${samples[marker].at.toFixed(1)}, \${feet(samples[marker].feet)} feet\`
      }
      {...stylex.props(s.chart)}
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={() => onMark(null)}
      onKeyDown={onKeyDown}
      onBlur={() => onMark(null)}>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.chartSvg)}>
        <path d={\`\${line}L1000 100L0 100Z\`} {...stylex.props(s.climbArea)} />
        {done.length > 1 && (
          <path
            d={\`\${done
              .map((sample, i) => \`\${i === 0 ? 'M' : 'L'}\${xOf(sample).toFixed(1)} \${yOf(sample).toFixed(1)}\`)
              .join('')}L\${xOf(done[done.length - 1])} 100L0 100Z\`}
            {...stylex.props(s.climbDone)}
          />
        )}
        <path d={line} {...stylex.props(s.climbLine)} />
      </svg>
      {marker !== null && (
        <span
          {...stylex.props(s.needle)}
          style={{insetInlineStart: \`\${(samples[marker].at / total) * 100}%\`}}
        />
      )}
    </div>
  );
}

interface PaceBarsProps {
  sport: Sport;
  splits: Split[];
  picked: number | null;
  onPick: (index: number | null) => void;
}

/** One bar per mile, taller when faster. The last bar is only as wide as it is long. */
function PaceBars({sport, splits, picked, onPick}: PaceBarsProps) {
  const fastest = Math.min(...splits.map(split => split.pace));
  const slowest = Math.max(...splits.map(split => split.pace));
  return (
    <div {...stylex.props(s.splits)}>
      {splits.map((split, i) => {
        const quick = (slowest - split.pace) / Math.max(slowest - fastest, 1);
        const wide = split.to - split.from;
        const isShort = wide < splits[0].to * 0.6;
        const label = sport === 'run' ? clock(split.pace) : (3600 / split.pace).toFixed(0);
        return (
          <button
            key={split.from}
            type="button"
            aria-pressed={picked === i}
            aria-label={\`Mile \${split.from.toFixed(0)} to \${split.to.toFixed(1)}, \${speed(sport, split.pace)}\`}
            {...stylex.props(s.split)}
            style={{flexGrow: wide, flexBasis: 0}}
            onMouseEnter={() => onPick(i)}
            onMouseLeave={() => onPick(null)}
            onFocus={() => onPick(i)}
            onBlur={() => onPick(null)}
            onClick={() => onPick(i)}>
            <span
              {...stylex.props(
                s.splitBar,
                split.pace === fastest && s.splitBest,
                picked === i && s.splitOn,
              )}
              style={{height: \`\${40 + quick * 60}%\`}}>
              {isShort ? '' : label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============= ACTIVITY =============

interface ActivityCardProps {
  activity: Activity;
  onKudos: () => void;
  onComment: (text: string) => void;
}

function ActivityCard({activity, onKudos, onComment}: ActivityCardProps) {
  const samples = useMemo(() => mapped(activity), [activity]);
  const step = activity.sport === 'run' ? 1 : 2;
  const splits = useMemo(() => (samples ? splitsOf(samples, step) : []), [samples, step]);
  const [chart, setChart] = useState('climb');
  const [marker, setMarker] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [isTalking, setIsTalking] = useState(activity.comments.length > 1);
  const [text, setText] = useState('');
  const isMine = activity.by === ME;
  const hasKudos = activity.kudos.includes(ME);
  const pace = activity.seconds / activity.miles;
  const spot = samples && marker !== null ? samples[marker] : null;
  const split = picked === null ? null : splits[picked];

  let readout: ReactNode = null;
  if (samples && chart === 'climb') {
    readout = spot ? (
      <>
        Mile <span {...stylex.props(s.readStrong)}>{spot.at.toFixed(1)}</span> at{' '}
        <span {...stylex.props(s.readStrong)}>{feet(spot.feet)} ft</span>
      </>
    ) : (
      \`Top of the climb at \${feet(Math.max(...samples.map(sample => sample.feet)))} ft\`
    );
  } else if (samples) {
    const best = splits.reduce((a, b) => (b.pace < a.pace ? b : a), splits[0]);
    const shown = split ?? best;
    readout = (
      <>
        {split ? (step === 1 ? 'Mile' : 'Miles') : step === 1 ? 'Fastest, mile' : 'Fastest, miles'}{' '}
        <span {...stylex.props(s.readStrong)}>
          {step === 1 ? Math.floor(shown.from) + 1 : \`\${shown.from} to \${Math.round(shown.to)}\`}
        </span>{' '}
        at <span {...stylex.props(s.readStrong)}>{speed(activity.sport, shown.pace)}</span>
      </>
    );
  }

  const send = () => {
    if (text.trim() === '') return;
    onComment(text.trim());
    setText('');
  };

  return (
    <article aria-label={activity.title} {...stylex.props(s.card)}>
      <div {...stylex.props(s.pad)}>
        <div {...stylex.props(s.who)}>
          <Avatar name={PEOPLE[activity.by]} src={FACES[activity.by]} size={40} />
          <span {...stylex.props(s.grow)}>
            <span {...stylex.props(s.whoName)}>{isMine ? 'You' : PEOPLE[activity.by]}</span>
            <span {...stylex.props(s.small)}>{activity.when}</span>
          </span>
        </div>
        <h2 {...stylex.props(s.title)}>{activity.title}</h2>
        {activity.note && <p {...stylex.props(s.note)}>{activity.note}</p>}
        <dl {...stylex.props(s.stats)}>
          <div>
            <dt {...stylex.props(s.statName)}>{activity.sport === 'run' ? 'Ran' : 'Rode'}</dt>
            <dd {...stylex.props(s.statValue)}>
              {activity.miles.toFixed(1)} <span {...stylex.props(s.unit)}>mi</span>
            </dd>
          </div>
          <div>
            <dt {...stylex.props(s.statName)}>{activity.sport === 'run' ? 'Pace' : 'Speed'}</dt>
            <dd {...stylex.props(s.statValue)}>
              {activity.sport === 'run' ? clock(pace) : (3600 / pace).toFixed(1)}{' '}
              <span {...stylex.props(s.unit)}>{activity.sport === 'run' ? '/mi' : 'mph'}</span>
            </dd>
          </div>
          <div>
            <dt {...stylex.props(s.statName)}>Time</dt>
            <dd {...stylex.props(s.statValue)}>{clock(activity.seconds)}</dd>
          </div>
          {samples && (
            <div>
              <dt {...stylex.props(s.statName)}>Climbed</dt>
              <dd {...stylex.props(s.statValue)}>
                {feet(climbOf(samples))} <span {...stylex.props(s.unit)}>ft</span>
              </dd>
            </div>
          )}
        </dl>
      </div>
      {activity.best && (
        <div {...stylex.props(s.best, s.pad)}>
          <Icon icon={TrophyIcon} size="sm" color="inherit" />
          {activity.best}
        </div>
      )}
      {activity.snap && (
        <figure {...stylex.props(s.snap)}>
          <img
            src={activity.snap.src}
            alt={activity.snap.alt}
            style={{objectPosition: activity.snap.focus}}
            {...stylex.props(s.snapPhoto)}
          />
          <figcaption {...stylex.props(s.snapPlace)}>
            <Icon icon={MapPinIcon} size="sm" color="inherit" />
            {activity.snap.place}
          </figcaption>
        </figure>
      )}
      {samples && activity.route && (
        <>
          <RouteMap
            scene={activity.route}
            samples={samples}
            marker={chart === 'climb' ? marker : null}
            stretch={chart === 'pace' ? split : null}
            markEvery={activity.sport === 'run' ? 1 : 5}
          />
          <div {...stylex.props(s.pad)}>
            <div {...stylex.props(s.chartHead)}>
              <span {...stylex.props(s.readout)}>{readout}</span>
              <SegmentedControl
                label="Chart"
                size="sm"
                value={chart}
                onChange={value => {
                  setChart(value);
                  setMarker(null);
                  setPicked(null);
                }}>
                <SegmentedControlItem value="climb" label="Climb" />
                <SegmentedControlItem
                  value="pace"
                  label={activity.sport === 'run' ? 'Pace' : 'Speed'}
                />
              </SegmentedControl>
            </div>
            {chart === 'climb' ? (
              <ClimbChart samples={samples} marker={marker} onMark={setMarker} />
            ) : (
              <PaceBars sport={activity.sport} splits={splits} picked={picked} onPick={setPicked} />
            )}
            <div aria-hidden="true" {...stylex.props(s.axis)}>
              <span>Start</span>
              <span>{activity.miles.toFixed(1)} mi</span>
            </div>
          </div>
        </>
      )}
      <div {...stylex.props(s.pad)}>
        <div {...stylex.props(s.social)}>
          <button
            type="button"
            disabled={isMine}
            aria-pressed={hasKudos}
            aria-label={\`\${hasKudos ? 'Take back kudos' : 'Give kudos'}, \${activity.kudos.length} so far\`}
            {...stylex.props(s.kudos, hasKudos && s.kudosOn)}
            onClick={onKudos}>
            <Icon icon={ThumbsUpIcon} size="sm" color="inherit" />
            {activity.kudos.length}
          </button>
          <button
            type="button"
            aria-expanded={isTalking}
            aria-label={\`Comments, \${activity.comments.length}\`}
            {...stylex.props(s.kudos)}
            onClick={() => setIsTalking(!isTalking)}>
            <Icon icon={MessageCircleIcon} size="sm" color="inherit" />
            {activity.comments.length}
          </button>
          {activity.kudos.length > 0 && (
            <span {...stylex.props(s.faces)}>
              <AvatarGroup size={24} aria-label={\`Kudos from \${activity.kudos.map(first).join(', ')}\`}>
                {activity.kudos.slice(-5).map(id => (
                  <Avatar key={id} name={PEOPLE[id]} src={FACES[id]} />
                ))}
              </AvatarGroup>
            </span>
          )}
        </div>
        {isTalking && (
          <>
            <ul {...stylex.props(s.talk)}>
              {activity.comments.map((comment, i) => (
                <li key={i} {...stylex.props(s.said)}>
                  <Avatar name={PEOPLE[comment.by]} src={FACES[comment.by]} size={24} />
                  <span>
                    <strong style={{fontWeight: 650}}>
                      {comment.by === ME ? 'You' : first(comment.by)}
                    </strong>{' '}
                    {comment.text}
                  </span>
                </li>
              ))}
            </ul>
            <div {...stylex.props(s.composer)}>
              <TextInput
                label="Say something"
                isLabelHidden
                width="100%"
                placeholder={isMine ? 'Say something' : \`Say something to \${first(activity.by)}\`}
                value={text}
                onChange={setText}
                onEnter={send}
              />
            </div>
          </>
        )}
      </div>
    </article>
  );
}

// ============= SIDES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="9" fill="var(--color-accent)" />
      <path
        d="M5 20.500 11 10l4.500 7.500L19 12l6 8.500"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const RIDGE: Point[] = [
  [8, 132], [44, 112], [72, 116], [104, 84], [130, 90], [168, 48], [192, 56], [232, 14],
];

/** The club's climb drawn as one mountain, with a flag at how far they are. */
function Peak({share}: {share: number}) {
  const lengths = RIDGE.map((point, i) =>
    i === 0 ? 0 : Math.hypot(point[0] - RIDGE[i - 1][0], point[1] - RIDGE[i - 1][1]),
  );
  let left = lengths.reduce((sum, length) => sum + length, 0) * Math.min(share, 1);
  const trail: Point[] = [RIDGE[0]];
  for (let i = 1; i < RIDGE.length && left > 0; i++) {
    const f = Math.min(1, left / lengths[i]);
    trail.push([
      RIDGE[i - 1][0] + (RIDGE[i][0] - RIDGE[i - 1][0]) * f,
      RIDGE[i - 1][1] + (RIDGE[i][1] - RIDGE[i - 1][1]) * f,
    ]);
    left -= lengths[i];
  }
  const [x, y] = trail[trail.length - 1];
  const path = (points: Point[]) =>
    points.map((point, i) => \`\${i === 0 ? 'M' : 'L'}\${point[0]} \${point[1]}\`).join('');
  return (
    <svg viewBox="0 0 288 140" aria-hidden="true" {...stylex.props(s.peak)}>
      <path d="M0 140V92l34-34 30 24 40-46 44 60 60 44Z" style={{fill: 'var(--cc-hill-1)'}} />
      <path d={\`\${path(RIDGE)}L288 78V140H8Z\`} style={{fill: 'var(--cc-hill-2)'}} />
      <path d="M232 14l-19 21 11 7 8-6 11 9 9-9Z" style={{fill: 'var(--cc-snow)'}} />
      <path
        d={path(trail)}
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{stroke: 'var(--color-accent)'}}
      />
      <path d={\`M\${x} \${y}v-28\`} strokeWidth="2.500" strokeLinecap="round" style={{stroke: 'var(--cc-ink)'}} />
      <path d={\`M\${x} \${y - 28}l17 6-17 6Z\`} style={{fill: 'var(--color-accent)'}} />
      <circle cx={x} cy={y} r="5" strokeWidth="2.500" style={{fill: 'var(--cc-ink)', stroke: 'var(--cc-case)'}} />
    </svg>
  );
}

// ============= PAGE =============

export default function FitnessActivityFeedTemplate() {
  const isWide = useMediaQuery('(min-width: 1180px)');
  const isPhone = useMediaQuery('(max-width: 819px)');
  const [feed, setFeed] = useState(FEED);
  const [filter, setFilter] = useState('all');
  const [followed, setFollowed] = useState<PersonId[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [sport, setSport] = useState<Sport>('run');
  const [miles, setMiles] = useState('');
  const [minutes, setMinutes] = useState('');
  const [wasSent, setWasSent] = useState(false);

  const shown = feed.filter(activity =>
    filter === 'all' ? true : filter === 'me' ? activity.by === ME : activity.sport === filter,
  );

  const week = OTHER_MILES.map(
    (other, day) =>
      other +
      feed
        .filter(activity => activity.by === ME && activity.day === day)
        .reduce((sum, activity) => sum + activity.miles, 0),
  );
  const total = week.reduce((sum, value) => sum + value, 0);
  const longest = Math.max(...week, 6);

  const climbs = (Object.keys(EARLIER) as PersonId[])
    .map(id => ({
      id,
      feet: feed
        .filter(activity => activity.by === id)
        .reduce((sum, activity) => {
          const samples = mapped(activity);
          return sum + (samples ? climbOf(samples) : 0);
        }, EARLIER[id] ?? 0),
    }))
    .sort((a, b) => b.feet - a.feet);
  const clubClimb = climbs.reduce((sum, climb) => sum + climb.feet, 0);

  const change = (id: string, patch: (activity: Activity) => Partial<Activity>) =>
    setFeed(prev =>
      prev.map(activity => (activity.id === id ? {...activity, ...patch(activity)} : activity)),
    );

  const milesValue = Number(miles);
  const minutesValue = Number(minutes);
  const isMilesOk = milesValue > 0 && milesValue < 300;
  const isMinutesOk = minutesValue > 0 && minutesValue < 1440;
  const add = () => {
    setWasSent(true);
    if (!isMilesOk || !isMinutesOk) return;
    setFeed(prev => [
      {
        id: \`mine-\${prev.length}\`,
        by: ME,
        sport,
        title: title.trim() || (sport === 'run' ? 'Run' : 'Ride'),
        when: 'Just now',
        day: TODAY,
        miles: milesValue,
        seconds: minutesValue * 60,
        kudos: [],
        comments: [],
      },
      ...prev,
    ]);
    setIsAdding(false);
    setWasSent(false);
    setTitle('');
    setMiles('');
    setMinutes('');
    if (filter !== 'all' && filter !== 'me' && filter !== sport) setFilter('all');
  };

  const yourWeek = (
    <section aria-label="Your week">
      <h2 {...stylex.props(s.h2)}>Your week</h2>
      <p {...stylex.props(s.big)}>
        {total.toFixed(1)}
        <span {...stylex.props(s.bigUnit)}>miles</span>
      </p>
      <div aria-hidden="true" {...stylex.props(s.goal)}>
        <span
          {...stylex.props(s.goalFill)}
          style={{width: \`\${Math.min(100, (total / GOAL) * 100)}%\`}}
        />
      </div>
      <span {...stylex.props(s.small)}>
        {total >= GOAL
          ? \`You passed your \${GOAL} mile goal\`
          : \`\${(GOAL - total).toFixed(1)} to go to reach \${GOAL}\`}
      </span>
      <div {...stylex.props(s.days)}>
        {week.map((value, day) => (
          <div
            key={DAY_NAMES[day]}
            aria-label={\`\${DAY_NAMES[day]}, \${value.toFixed(1)} miles\`}
            {...stylex.props(s.day, day === TODAY && s.dayNow)}>
            {value > 0 && <span>{value.toFixed(1)}</span>}
            <span
              {...stylex.props(s.dayBar, value === 0 && s.dayRest)}
              style={value > 0 ? {height: \`\${(value / longest) * 62}%\`} : undefined}
            />
            <span>{DAY_NAMES[day][0]}</span>
          </div>
        ))}
      </div>
    </section>
  );

  const club = (
    <>
      <section aria-label="July climb">
        <h2 {...stylex.props(s.h2)}>The club is climbing Denali, twice</h2>
        <span {...stylex.props(s.small)}>
          {feet(clubClimb)} of {feet(CLIMB_GOAL)} ft by July 31
        </span>
        <Peak share={clubClimb / CLIMB_GOAL} />
        <ol {...stylex.props(s.ranks)}>
          {climbs.map(climb => (
            <li key={climb.id} {...stylex.props(s.rank, climb.id === ME && s.rankMe)}>
              <Avatar name={PEOPLE[climb.id]} src={FACES[climb.id]} size={24} />
              <span {...stylex.props(s.clip)}>{climb.id === ME ? 'You' : PEOPLE[climb.id]}</span>
              <span>{feet(climb.feet)} ft</span>
            </li>
          ))}
        </ol>
      </section>
      <section aria-label="People near you">
        <h2 {...stylex.props(s.h2)}>They run where you run</h2>
        <ul {...stylex.props(s.ranks)}>
          {(['lucia', 'sol'] as PersonId[]).map(id => {
            const isOn = followed.includes(id);
            return (
              <li key={id} {...stylex.props(s.rank)} style={{minHeight: 48}}>
                <Avatar name={PEOPLE[id]} src={FACES[id]} size={24} />
                <span {...stylex.props(s.clip)}>{PEOPLE[id]}</span>
                <Button
                  label={isOn ? 'Following' : 'Follow'}
                  aria-label={\`\${isOn ? 'Unfollow' : 'Follow'} \${PEOPLE[id]}\`}
                  size="sm"
                  variant={isOn ? 'ghost' : 'secondary'}
                  onClick={() =>
                    setFollowed(isOn ? followed.filter(other => other !== id) : [...followed, id])
                  }
                />
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider xstyle={s.headerSurface}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <h1 {...stylex.props(s.brand)}>Cadence Club</h1>
              <Button
                label="Add activity"
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setIsAdding(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Feed">
            <div {...stylex.props(s.layout)}>
              <div {...stylex.props(s.side)}>
                {yourWeek}
                {!isWide && !isPhone && club}
              </div>
              <div {...stylex.props(s.feed)}>
                <SegmentedControl label="Show" layout="fill" value={filter} onChange={setFilter}>
                  <SegmentedControlItem value="all" label="All" />
                  <SegmentedControlItem value="me" label="You" />
                  <SegmentedControlItem value="run" label="Runs" />
                  <SegmentedControlItem value="ride" label="Rides" />
                </SegmentedControl>
                {shown.length === 0 && (
                  <EmptyState
                    title="Nothing here yet"
                    description="Activities show up as soon as someone adds one."
                  />
                )}
                {shown.map(activity => (
                  <ActivityCard
                    key={activity.id}
                    activity={activity}
                    onKudos={() =>
                      change(activity.id, prev => ({
                        kudos: prev.kudos.includes(ME)
                          ? prev.kudos.filter(id => id !== ME)
                          : [...prev.kudos, ME],
                      }))
                    }
                    onComment={text =>
                      change(activity.id, prev => ({comments: [...prev.comments, {by: ME, text}]}))
                    }
                  />
                ))}
              </div>
              {(isWide || isPhone) && <div {...stylex.props(s.side)}>{club}</div>}
            </div>
          </LayoutContent>
        }
      />
      <Dialog isOpen={isAdding} onOpenChange={setIsAdding} width={440} purpose="form">
        <DialogHeader title="Add activity" onOpenChange={setIsAdding} />
        <form
          {...stylex.props(s.form)}
          onSubmit={event => {
            event.preventDefault();
            add();
          }}>
          <Selector
            label="What did you do?"
            width="100%"
            value={sport}
            onChange={value => setSport(value as Sport)}
            options={[
              {value: 'run', label: 'Run'},
              {value: 'ride', label: 'Ride'},
            ]}
          />
          <TextInput
            label="Name"
            width="100%"
            placeholder={sport === 'run' ? 'Lunch run' : 'Lunch ride'}
            value={title}
            onChange={setTitle}
          />
          <div {...stylex.props(s.pair)}>
            <TextInput
              label="Miles"
              width="100%"
              placeholder="3.1"
              value={miles}
              onChange={setMiles}
              status={
                wasSent && !isMilesOk ? {type: 'error', message: 'Enter the distance.'} : undefined
              }
            />
            <TextInput
              label="Minutes"
              width="100%"
              placeholder="28"
              value={minutes}
              onChange={setMinutes}
              status={
                wasSent && !isMinutesOk ? {type: 'error', message: 'Enter the time.'} : undefined
              }
            />
          </div>
          <div {...stylex.props(s.formEnd)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsAdding(false)} />
            <Button label="Add" variant="primary" type="submit" />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
`;export{e as default};