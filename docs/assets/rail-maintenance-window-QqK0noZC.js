var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Rail Maintenance Window Planner: fit a night of track work between trains.
 *
 * Frame: LayoutHeader (mark, night, send) | LayoutContent: the line drawn top to
 * bottom beside a train graph, stations down and hours across, with each job as a
 * window on it | LayoutPanel end 364: tonight's jobs, then the chosen one.
 *
 * Trains are straight strokes on the graph, so a job that blocks one is a visible
 * crossing. Windows drag in 15 minute steps. Each blocked train can cross to the
 * other track, wait, or be replaced by a bus, and its stroke redraws at once.
 *
 * Responsive contract:
 * - >=1100px: graph and jobs side by side.
 * - <1100px: jobs move under the graph.
 * - <640px: the track drawing narrows and the graph labels every other hour.
 *
 * Container policy: one full-bleed graph; only work windows are boxes.
 *
 * Color policy: railway green for actions, hi-vis orange for work, crimson for a
 * blocked train. Rerouted trains change stroke as well as color.
 *
 * Fixture policy: one fixed night in July; paths are computed from speeds.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {CheckIcon, ChevronLeftIcon, ChevronRightIcon, Undo2Icon} from 'lucide-react';

// ============= LINE =============

type Track = 'south' | 'north';

const LENGTH = 62;
/** Minutes shown, from Saturday 10 PM to Sunday 6 AM. */
const NIGHT = 480;

interface Station {
  name: string;
  km: number;
}

const STATIONS: Station[] = [
  {name: 'Kelford', km: 0},
  {name: 'Ashby', km: 9},
  {name: 'Marl Hill', km: 22},
  {name: 'Penn Cross', km: 34},
  {name: 'Loxley', km: 45},
  {name: 'Netherfield', km: 62},
];

/** Places where a train can change to the other track. */
const CROSSOVERS = [1.5, 20.5, 35.5, 44, 60.5];
const TUNNEL: [number, number] = [13, 18];

type Kind = 'passenger' | 'freight' | 'empty';

interface Train {
  id: string;
  kind: Kind;
  track: Track;
  leaves: number;
  /** Kilometers an hour. */
  speed: number;
}

const TRAINS: Train[] = [
  {id: '1K86', kind: 'passenger', track: 'south', leaves: -14, speed: 105},
  {id: '2C49', kind: 'passenger', track: 'south', leaves: 34, speed: 88},
  {id: '1K88', kind: 'passenger', track: 'south', leaves: 84, speed: 105},
  {id: '6V38', kind: 'freight', track: 'south', leaves: 134, speed: 64},
  {id: '6M02', kind: 'freight', track: 'south', leaves: 236, speed: 64},
  {id: '2C01', kind: 'passenger', track: 'south', leaves: 398, speed: 88},
  {id: '1K02', kind: 'passenger', track: 'south', leaves: 440, speed: 105},
  {id: '2C52', kind: 'passenger', track: 'north', leaves: 8, speed: 88},
  {id: '1K91', kind: 'passenger', track: 'north', leaves: 56, speed: 105},
  {id: '2C56', kind: 'passenger', track: 'north', leaves: 104, speed: 88},
  {id: '6E11', kind: 'freight', track: 'north', leaves: 172, speed: 64},
  {id: '6X40', kind: 'freight', track: 'north', leaves: 288, speed: 64},
  {id: '5T02', kind: 'empty', track: 'north', leaves: 366, speed: 96},
  {id: '1K01', kind: 'passenger', track: 'north', leaves: 412, speed: 105},
];

const TRAIN_BY_ID = new Map(TRAINS.map(train => [train.id, train]));

interface Job {
  id: string;
  what: string;
  /** Fits a window on a phone. */
  short: string;
  from: number;
  to: number;
  tracks: Track[];
  start: number;
  length: number;
  lead: string;
  machine: string;
  about: string;
}

const JOBS: Job[] = [
  {id: 'rails', what: 'Replace rails', short: 'Rails', from: 23, to: 33, tracks: ['south'], start: 150, length: 240, lead: 'Dana Whitlock', machine: 'Rail train', about: 'Lift out 1.2 km of worn rail and weld in new lengths.'},
  {id: 'tunnel', what: 'Reline tunnel wall', short: 'Tunnel', from: 13, to: 18, tracks: ['south', 'north'], start: 195, length: 150, lead: 'Ruben Achterberg', machine: 'Spray rig', about: 'Spray concrete on the wet stretch near the north portal. Needs both tracks.'},
  {id: 'points', what: 'Swap the points', short: 'Points', from: 56, to: 60, tracks: ['north'], start: 180, length: 100, lead: 'Imani Osei', machine: 'Crane', about: 'Lift out the worn points at Netherfield and drop in a new set.'},
  {id: 'tamp', what: 'Tamp the ballast', short: 'Tamp', from: 46, to: 55, tracks: ['north'], start: 315, length: 90, lead: 'Imani Osei', machine: 'Tamper', about: 'Pack the stone under the sleepers so the track sits level again.'},
  {id: 'trees', what: 'Cut back trees', short: 'Trees', from: 2, to: 8, tracks: ['south'], start: 260, length: 105, lead: 'Lewis Farr', machine: 'Hand tools', about: 'Clear branches that touch passing trains between Kelford and Ashby.'},
];

// ============= PATHS =============

type Mode = 'run' | 'cross' | 'bus';

/** A point on a train's stroke. \`mode\` describes the way to the next point. */
interface Point {
  t: number;
  km: number;
  mode: Mode;
}

type Fix = 'cross' | 'wait' | 'bus';
type Fixes = Record<string, Fix>;

function plannedPath(train: Train): Point[] {
  const stops = train.track === 'south' ? STATIONS : [...STATIONS].reverse();
  const points: Point[] = [];
  let t = train.leaves;
  stops.forEach((stop, i) => {
    if (i > 0) t += (Math.abs(stop.km - stops[i - 1].km) / train.speed) * 60;
    points.push({t, km: stop.km, mode: 'run'});
    if (i > 0 && i < stops.length - 1 && train.kind === 'passenger') {
      t += 1.5;
      points.push({t, km: stop.km, mode: 'run'});
    }
  });
  return points;
}

function timeAt(path: Point[], km: number, isLast = false): number {
  let found = path[0].t;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    if ((km - a.km) * (km - b.km) > 0) continue;
    found = a.km === b.km ? b.t : a.t + ((km - a.km) / (b.km - a.km)) * (b.t - a.t);
    if (!isLast) return found;
  }
  return found;
}

interface Hit {
  t: number;
  km: number;
}

/** The first moment a path would enter a job's stretch while it is closed. */
function meets(path: Point[], train: Train, job: Job): Hit | null {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    if (a.mode === 'bus' || a.km === b.km) continue;
    const track = a.mode === 'cross' ? (train.track === 'south' ? 'north' : 'south') : train.track;
    if (!job.tracks.includes(track)) continue;
    const low = Math.max(job.from, Math.min(a.km, b.km));
    const high = Math.min(job.to, Math.max(a.km, b.km));
    if (low >= high) continue;
    const at = (km: number) => a.t + ((km - a.km) / (b.km - a.km)) * (b.t - a.t);
    const [enter, leave] = [at(low), at(high)].sort((x, y) => x - y);
    const t = Math.max(enter, job.start);
    if (t < Math.min(leave, job.start + job.length)) return {t, km: a.km + ((t - a.t) / (b.t - a.t)) * (b.km - a.km)};
  }
  return null;
}

function near(job: Job, train: Train): number {
  return train.track === 'south' ? job.from : job.to;
}

function far(job: Job, train: Train): number {
  return train.track === 'south' ? job.to : job.from;
}

/** Closest place at or before \`km\` in the direction of travel. */
function before(places: number[], km: number, train: Train): number | null {
  const sign = train.track === 'south' ? 1 : -1;
  const options = places.filter(place => (km - place) * sign >= 0).sort((a, b) => (b - a) * sign);
  return options[0] ?? null;
}

function after(places: number[], km: number, train: Train): number | null {
  const sign = train.track === 'south' ? 1 : -1;
  const options = places.filter(place => (place - km) * sign >= 0).sort((a, b) => (a - b) * sign);
  return options[0] ?? null;
}

function shift(points: Point[], by: number): Point[] {
  return points.map(point => ({...point, t: point.t + by}));
}

/** Split a path at a place, giving the points before it and from it on. */
function split(path: Point[], km: number, train: Train): [Point[], Point[]] {
  const sign = train.track === 'south' ? 1 : -1;
  const t = timeAt(path, km);
  const head = path.filter(point => (km - point.km) * sign > 0);
  const tail = path.filter(point => (point.km - km) * sign > 0);
  const mode = head[head.length - 1]?.mode ?? 'run';
  return [head, [{t, km, mode}, ...tail]];
}

const STATION_KMS = STATIONS.map(station => station.km);

interface Way {
  path: Point[];
  /** Why it can't be done, or null. */
  why: string | null;
  delay: number;
}

function tryFix(fix: Fix, path: Point[], train: Train, job: Job, jobs: Job[]): Way {
  const enter = timeAt(path, near(job, train));
  if (fix === 'wait') {
    const stop = before(STATION_KMS, near(job, train), train) ?? near(job, train);
    const delay = Math.max(0, job.start + job.length + 2 - enter);
    const [head, tail] = split(path, stop, train);
    return {path: [...head, tail[0], ...shift(tail, delay)], why: null, delay};
  }
  if (fix === 'bus') {
    if (train.kind !== 'passenger') return {path, why: 'it carries no passengers', delay: 0};
    const off = before(STATION_KMS, near(job, train), train)!;
    const on = after(STATION_KMS, far(job, train), train)!;
    const [head, rest] = split(path, off, train);
    const [, tail] = split(rest, on, train);
    return {path: [...head, {...rest[0], mode: 'bus'}, ...tail], why: null, delay: 0};
  }
  const out = before(CROSSOVERS, near(job, train), train);
  const back = after(CROSSOVERS, far(job, train), train);
  if (out === null || back === null) return {path, why: 'no crossover is close enough', delay: 0};
  const other: Track = train.track === 'south' ? 'north' : 'south';
  const [head, rest] = split(path, out, train);
  const [middle, tail] = split(rest, back, train);
  const over = shift(middle, 3).map(point => ({...point, mode: 'cross' as Mode}));
  const next = [...head, rest[0], ...over, ...shift(tail, 6)];
  const [from, to] = [timeAt(path, out), timeAt(path, back) + 6];
  if (job.tracks.includes(other)) return {path, why: 'both tracks are closed', delay: 0};
  const blocker = jobs.find(one => one.id !== job.id && one.tracks.includes(other) && meets([...over, tail[0]], train, one));
  if (blocker) return {path, why: \`“\${blocker.what}” closes the other track\`, delay: 0};
  const oncoming = TRAINS.find(one => {
    if (one.track !== other) return false;
    const theirs = plannedPath(one);
    const times = [timeAt(theirs, out), timeAt(theirs, back)].sort((a, b) => a - b);
    return times[0] < to && times[1] > from;
  });
  if (oncoming) return {path, why: \`\${oncoming.id} is coming the other way\`, delay: 0};
  return {path: next, why: null, delay: 6};
}

interface Crossing {
  train: Train;
  job: Job;
  hit: Hit;
  fix: Fix | null;
  ways: Record<Fix, Way>;
}

interface Route {
  train: Train;
  path: Point[];
  crossings: Crossing[];
}

function routeOf(train: Train, jobs: Job[], fixes: Fixes): Route {
  let path = plannedPath(train);
  const crossings: Crossing[] = [];
  const seen = new Set<string>();
  for (let round = 0; round < jobs.length; round++) {
    const met = jobs
      .filter(job => !seen.has(job.id))
      .map(job => ({job, hit: meets(path, train, job)}))
      .filter((one): one is {job: Job; hit: Hit} => one.hit !== null)
      .sort((a, b) => a.hit.t - b.hit.t)[0];
    if (!met) break;
    seen.add(met.job.id);
    const ways = {cross: tryFix('cross', path, train, met.job, jobs), wait: tryFix('wait', path, train, met.job, jobs), bus: tryFix('bus', path, train, met.job, jobs)};
    const wanted = fixes[\`\${train.id}:\${met.job.id}\`];
    const fix = wanted && ways[wanted].why === null ? wanted : null;
    crossings.push({train, job: met.job, hit: met.hit, fix, ways});
    if (fix) path = ways[fix].path;
  }
  return {train, path, crossings};
}

/** Two jobs that need the same person at the same time. */
function crewClash(job: Job, jobs: Job[]): string | null {
  const other = jobs.find(one => one.id !== job.id && one.lead === job.lead && one.start < job.start + job.length && job.start < one.start + one.length);
  return other ? \`\${job.lead} also leads “\${other.what}” until \${clock(other.start + other.length)}.\` : null;
}

// ============= WORDS =============

/** Minute zero is Saturday 10 PM. */
function clock(minute: number): string {
  const total = (((Math.round(minute) + 22 * 60) % 1440) + 1440) % 1440;
  const hour = Math.floor(total / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(total % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function took(value: number): string {
  const whole = Math.round(value);
  const [hours, rest] = [Math.floor(whole / 60), whole % 60];
  return hours === 0 ? \`\${rest} min\` : rest === 0 ? \`\${hours} h\` : \`\${hours} h \${rest} min\`;
}

function trackWord(job: Job): string {
  return job.tracks.length === 2 ? 'Both tracks' : job.tracks[0] === 'south' ? 'Southbound track' : 'Northbound track';
}

const KIND_WORD: Record<Kind, string> = {passenger: 'passenger train', freight: 'freight train', empty: 'empty train'};

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#14543A, #84D6AE)',
  '--color-text-accent': 'light-dark(#14543A, #84D6AE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06291A)',
  '--color-accent-muted': 'light-dark(#E8F2ED, #173025)',
  '--color-background-body': 'light-dark(#FFFFFF, #111412)',
  '--color-background-surface': 'light-dark(#FFFFFF, #111412)',
  '--color-text-secondary': 'light-dark(#58625D, #A5AFAA)',
  '--rail-grid': 'light-dark(#E7EBE8, #232925)',
  '--rail-steel': 'light-dark(#6B7770, #8B968F)',
  '--rail-train': 'light-dark(#5C6B8A, #93A3C4)',
  '--rail-freight': 'light-dark(#8A6E3E, #C9A768)',
  '--rail-work': 'light-dark(#F08A24, #E8842A)',
  '--rail-work-wash': 'light-dark(rgba(240, 138, 36, 0.16), rgba(232, 132, 42, 0.2))',
  '--rail-work-ink': 'light-dark(#8A4300, #FFB876)',
  '--rail-bad': 'light-dark(#BE123C, #FF8FA6)',
  '--rail-earth': 'light-dark(#DDD8CE, #35332D)',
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
  fixed: {flexShrink: 0},

  // ---- graph ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  graph: {position: 'relative', flexGrow: 1, minHeight: {default: 600, [PHONE]: 540}},
  svg: {position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit', userSelect: 'none'},
  above: {zIndex: 3, pointerEvents: 'none'},
  job: {
    position: 'absolute',
    boxSizing: 'border-box',
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--rail-work)',
    borderRadius: 5,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: {default: 'grab', ':active': 'grabbing'},
    touchAction: 'pan-y',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  jobAt: (left: number, top: number, width: number, height: number) => ({left, top, width, height}),
  jobOn: {borderColor: 'var(--color-text-primary)', borderWidth: 2, zIndex: 2},
  jobTag: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: 0,
    maxWidth: '100%',
    boxSizing: 'border-box',
    paddingInline: 7,
    paddingBlock: 2,
    borderEndEndRadius: 5,
    backgroundColor: 'var(--rail-work)',
    color: '#1F1000',
    fontSize: {default: 13, [PHONE]: 12},
    lineHeight: '18px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  // ---- jobs ----
  side: {paddingBlock: 18, borderTopWidth: {default: 0, [NO_END]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sideHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingInline: {default: 24, [PHONE]: 16}, paddingBlockEnd: 6},
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  list: {margin: 0, padding: 0, paddingInline: {default: 12, [PHONE]: 4}, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: 40,
    boxSizing: 'border-box',
    paddingInline: 12,
    paddingBlock: 6,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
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
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowName: {fontWeight: 600},
  bad: {color: 'var(--rail-bad)', fontWeight: 600},
  detail: {marginBlockStart: 14, paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 18, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  detailInner: {maxWidth: {default: 'none', [NO_END]: 560}},
  name: {fontSize: 20, lineHeight: '27px', letterSpacing: '-0.01em'},
  about: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  window: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', alignItems: 'center', gap: 8, marginBlockStart: 14, paddingBlock: 6, paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--rail-work-wash)'},
  windowWords: {textAlign: 'center'},
  windowTime: {display: 'block', fontSize: 16, lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap'},
  windowNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--rail-work-ink)'},
  best: {marginBlockStart: 10},
  facts: {margin: 0, marginBlockStart: 14},
  fact: {display: 'flex', justifyContent: 'space-between', gap: 12, paddingBlock: 7, fontSize: 14, lineHeight: '20px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  factValue: {margin: 0, fontWeight: 600, textAlign: 'end'},
  section: {marginBlockStart: 16},
  crossing: {paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  crossings: {margin: 0, marginBlockStart: 8, padding: 0, listStyle: 'none'},
  crossingHead: {display: 'flex', alignItems: 'center', gap: 7, fontSize: 14, lineHeight: '20px'},
  crossingNote: {margin: 0, marginBlockStart: 1, paddingInlineStart: 21, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  ways: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 8, paddingInlineStart: 21},
  way: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 11,
    borderWidth: 0,
    borderRadius: 8,
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  wayOn: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', backgroundColor: 'var(--color-accent-muted)'},
  wayCost: {fontWeight: 400, color: 'var(--color-text-secondary)'},
  calm: {display: 'flex', gap: 8, alignItems: 'center', margin: 0, marginBlockStart: 8, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M10 5.500 6.500 22.500M18 5.500l3.500 17M9.300 9h9.400M8.500 13.500h11M7.500 18.500h13" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" />
    </svg>
  );
}

function StopGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Blocked" style={{flexShrink: 0}}>
      <circle cx="7" cy="7" r="6.500" fill="var(--rail-bad)" />
      <path d="M3.800 7h6.400" stroke="var(--color-background-body)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function DoneGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Sorted" style={{flexShrink: 0}}>
      <circle cx="7" cy="7" r="6.500" fill="var(--color-accent)" />
      <path d="m4.200 7.200 1.900 1.900 3.600-4" fill="none" stroke="var(--color-background-body)" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" />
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

interface GraphProps {
  jobs: Job[];
  routes: Route[];
  selected: Job;
  onSelect: (id: string) => void;
  onMove: (id: string, start: number, isFirst: boolean) => void;
}

function Graph({jobs, routes, selected, onSelect, onMove}: GraphProps) {
  const [attach, width, height] = useSize();
  const drag = useRef<{id: string; x: number; start: number; hasMoved: boolean} | null>(null);
  const isTight = width < 620;
  const nameWidth = isTight ? 78 : 118;
  const spread = isTight ? 11 : 20;
  const trackLeft = nameWidth + (isTight ? 8 : 26);
  const left = trackLeft + spread + (isTight ? 12 : 34);
  const right = width - (isTight ? 12 : 28);
  const top = 48;
  const bottom = height - 26;
  const x = (minute: number) => left + (minute / NIGHT) * (right - left);
  const y = (km: number) => top + (km / LENGTH) * (bottom - top);
  const lane = (track: Track) => trackLeft + (track === 'south' ? 0 : spread);
  const every = isTight ? 120 : 60;
  const hours = Array.from({length: NIGHT / every + 1}, (_, i) => i * every);

  const begin = (event: PointerEvent<HTMLButtonElement>, job: Job) => {
    onSelect(job.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {id: job.id, x: event.clientX, start: job.start, hasMoved: false};
  };
  const move = (event: PointerEvent<HTMLButtonElement>, job: Job) => {
    const from = drag.current;
    if (!from || from.id !== job.id) return;
    const start = Math.round((from.start + ((event.clientX - from.x) / (right - left)) * NIGHT) / 15) * 15;
    if (start === job.start) return;
    onMove(job.id, start, !from.hasMoved);
    from.hasMoved = true;
  };
  const nudge = (event: KeyboardEvent<HTMLButtonElement>, job: Job) => {
    const by = event.key === 'ArrowRight' ? 15 : event.key === 'ArrowLeft' ? -15 : 0;
    if (!by) return;
    event.preventDefault();
    onMove(job.id, job.start + by, true);
  };

  return (
    <div ref={attach} {...stylex.props(s.graph)} role="group" aria-label="Train graph, stations down and hours across">
      {width > 0 && (
        <>
          <svg width={width} height={height} {...stylex.props(s.svg)} aria-hidden="true">
            <defs>
              <pattern id="rail-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                <path d="M0 0V8" stroke="var(--rail-work-wash)" strokeWidth="8" />
              </pattern>
              <clipPath id="rail-clip">
                <rect x={left} y={top - 6} width={right - left} height={bottom - top + 12} />
              </clipPath>
            </defs>

            {hours.map(minute => (
              <g key={minute}>
                <path d={\`M\${x(minute)} \${top - 8}V\${bottom}\`} stroke={minute === 120 ? 'var(--color-border-emphasized)' : 'var(--rail-grid)'} />
                <text x={x(minute)} y={top - 21} fontSize="12" textAnchor={minute === NIGHT ? 'end' : minute === 0 ? 'start' : 'middle'} fill="var(--color-text-secondary)">
                  {minute === 120 ? 'Midnight' : clock(minute).replace(':00', '')}
                </text>
              </g>
            ))}
            {STATIONS.map(station => (
              <g key={station.name}>
                <path d={\`M\${trackLeft + spread + 12} \${y(station.km)}H\${right}\`} stroke="var(--rail-grid)" strokeWidth="1.500" />
                <text x={nameWidth} y={y(station.km) + 4} fontSize={isTight ? 12 : 14} fontWeight="600" textAnchor="end" fill="var(--color-text-primary)">
                  {station.name}
                </text>
              </g>
            ))}

            <rect x={trackLeft - 9} y={y(TUNNEL[0])} width={spread + 18} height={y(TUNNEL[1]) - y(TUNNEL[0])} rx="6" fill="var(--rail-earth)" />
            {!isTight && (
              <text x={nameWidth} y={y((TUNNEL[0] + TUNNEL[1]) / 2) + 4} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)">
                Tunnel
              </text>
            )}
            {(['south', 'north'] as Track[]).map(track => (
              <path key={track} d={\`M\${lane(track)} \${top}V\${bottom}\`} stroke="var(--rail-steel)" strokeWidth="2.500" strokeLinecap="round" />
            ))}
            {CROSSOVERS.map(km => (
              <path key={km} d={\`M\${lane('south')} \${y(km) - 7}L\${lane('north')} \${y(km) + 7}M\${lane('north')} \${y(km) - 7}L\${lane('south')} \${y(km) + 7}\`} stroke="var(--rail-steel)" strokeWidth="1.750" />
            ))}
            {STATIONS.map(station => (
              <rect key={station.name} x={lane('south') - 4} y={y(station.km) - 4} width={spread + 8} height="8" rx="4" fill="var(--color-background-body)" stroke="var(--color-text-primary)" strokeWidth="2" />
            ))}
            {jobs.map(job =>
              job.tracks.map(track => <path key={\`\${job.id}-\${track}\`} d={\`M\${lane(track)} \${y(job.from) + 3}V\${y(job.to) - 3}\`} stroke="var(--rail-work)" strokeWidth={job.id === selected.id ? 8 : 6} strokeLinecap="round" />),
            )}
            {!isTight && (
              <g fontSize="12" fill="var(--color-text-secondary)">
                <path d={\`M\${lane('south')} \${top - 22}v8m-3-3 3 3 3-3M\${lane('north')} \${top - 14}v-8m-3 3 3-3 3 3\`} fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" strokeLinecap="round" />
              </g>
            )}

            {jobs.map(job => (
              <rect key={job.id} x={x(job.start)} y={y(job.from)} width={x(job.start + job.length) - x(job.start)} height={y(job.to) - y(job.from)} rx="5" fill={job.tracks.length === 2 ? 'var(--rail-work-wash)' : 'url(#rail-hatch)'} />
            ))}

            <g clipPath="url(#rail-clip)">
              {routes.map(({train, path, crossings}) => {
                const isBad = crossings.some(one => one.fix === null);
                const isMoved = crossings.some(one => one.fix !== null);
                const ink = isBad ? 'var(--rail-bad)' : isMoved ? 'var(--color-accent)' : train.kind === 'passenger' ? 'var(--rail-train)' : 'var(--rail-freight)';
                return (
                  <g key={train.id}>
                    {isMoved && <path d={plannedPath(train).map((point, i) => \`\${i ? 'L' : 'M'}\${x(point.t)} \${y(point.km)}\`).join('')} fill="none" stroke="var(--rail-steel)" strokeWidth="1" strokeDasharray="1 4" />}
                    {path.slice(1).map((point, i) => (
                      <path
                        key={i}
                        d={\`M\${x(path[i].t)} \${y(path[i].km)}L\${x(point.t)} \${y(point.km)}\`}
                        stroke={ink}
                        strokeWidth={isBad || isMoved ? 2.5 : 1.75}
                        strokeLinecap="round"
                        strokeDasharray={path[i].mode === 'bus' ? '1 6' : path[i].mode === 'cross' ? '7 4' : undefined}
                      />
                    ))}
                  </g>
                );
              })}
            </g>
            {!isTight &&
              routes.map(({train, path, crossings}) => {
                const start = path.find(point => point.t >= 0) ?? path[0];
                const isSouth = train.track === 'south';
                if (start.km !== (isSouth ? 0 : LENGTH)) return null;
                return (
                  <text key={train.id} x={x(start.t) + 5} y={isSouth ? top - 5 : bottom + 14} fontSize="12" fontWeight={crossings.length ? 700 : 400} fill={crossings.some(one => one.fix === null) ? 'var(--rail-bad)' : 'var(--color-text-secondary)'}>
                    {train.id}
                  </text>
                );
              })}
          </svg>

          {jobs.map(job => (
            <button
              key={job.id}
              type="button"
              aria-pressed={job.id === selected.id}
              aria-label={\`\${job.what}, \${clock(job.start)} to \${clock(job.start + job.length)}. Left and right arrows move it.\`}
              onPointerDown={event => begin(event, job)}
              onPointerMove={event => move(event, job)}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onFocus={() => onSelect(job.id)}
              onKeyDown={event => nudge(event, job)}
              {...stylex.props(s.job, s.jobAt(x(job.start), y(job.from), x(job.start + job.length) - x(job.start), y(job.to) - y(job.from)), job.id === selected.id && s.jobOn)}
            >
              <span {...stylex.props(s.jobTag)}>{isTight ? job.short : job.what}</span>
            </button>
          ))}
          <svg width={width} height={height} {...stylex.props(s.svg, s.above)} aria-hidden="true">
            {routes.flatMap(({train, crossings}) =>
              crossings
                .filter(one => one.fix === null)
                .map(one => (
                  <g key={\`\${train.id}-\${one.job.id}\`} transform={\`translate(\${x(one.hit.t)} \${y(one.hit.km) + (train.track === 'south' ? -10 : 10)})\`}>
                    <circle r="9" fill="var(--rail-bad)" stroke="var(--color-background-body)" strokeWidth="2" />
                    <path d="M-4 0h8" stroke="var(--color-background-body)" strokeWidth="2.500" strokeLinecap="round" />
                  </g>
                )),
            )}
          </svg>
        </>
      )}
    </div>
  );
}

const FIX_WORD: Record<Fix, string> = {cross: 'Cross over', wait: 'Wait', bus: 'Bus instead'};

function CrossingRow({crossing, onFix}: {crossing: Crossing; onFix: (fix: Fix | null) => void}) {
  const {train, job, hit, fix, ways} = crossing;
  const stop = before(STATION_KMS, near(job, train), train);
  const station = STATIONS.find(one => one.km === stop);
  const outcome =
    fix === 'cross' ? 'Uses the other track past the work, 6 min late.' : fix === 'wait' ? \`Waits at \${station?.name} until \${clock(job.start + job.length)}.\` : fix === 'bus' ? 'Passengers change to a bus past the work.' : \`Would reach the work at \${clock(hit.t)}.\`;
  return (
    <li {...stylex.props(s.crossing)}>
      <div {...stylex.props(s.crossingHead)}>
        {fix ? <DoneGlyph /> : <StopGlyph />}
        <span>
          <strong>{train.id}</strong> {train.track === 'south' ? 'southbound' : 'northbound'} {KIND_WORD[train.kind]}
        </span>
      </div>
      <p {...stylex.props(s.crossingNote)}>
        {outcome}
        {!fix && ways.cross.why && \` It can’t cross over because \${ways.cross.why}.\`}
      </p>
      <div {...stylex.props(s.ways)}>
        {(['cross', 'wait', 'bus'] as Fix[])
          .filter(one => ways[one].why === null)
          .map(one => (
            <button key={one} type="button" aria-pressed={fix === one} onClick={() => onFix(fix === one ? null : one)} {...stylex.props(s.way, fix === one && s.wayOn)}>
              {FIX_WORD[one]}
              {ways[one].delay > 0 && <span {...stylex.props(s.wayCost)}>+{took(ways[one].delay)}</span>}
            </button>
          ))}
      </div>
    </li>
  );
}

// ============= PAGE =============

interface Plan {
  jobs: Job[];
  fixes: Fixes;
}

function openCount(jobs: Job[], fixes: Fixes): number {
  return TRAINS.reduce((sum, train) => sum + routeOf(train, jobs, fixes).crossings.filter(one => one.fix === null).length, 0);
}

export default function RailMaintenanceWindow() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const [plan, setPlan] = useState<Plan>({jobs: JOBS, fixes: {}});
  const [past, setPast] = useState<Plan[]>([]);
  const [selectedId, setSelectedId] = useState('rails');
  const [sent, setSent] = useState<Plan | null>(null);

  const {jobs, fixes} = plan;
  const routes = useMemo(() => TRAINS.map(train => routeOf(train, jobs, fixes)), [jobs, fixes]);
  const crossings = routes.flatMap(route => route.crossings);
  const job = jobs.find(one => one.id === selectedId)!;
  const mine = crossings.filter(one => one.job.id === job.id);
  const blocked = crossings.filter(one => one.fix === null).length;
  const clash = crewClash(job, jobs);
  const clashes = jobs.filter(one => crewClash(one, jobs) !== null).length;
  const isSent = sent === plan;

  const commit = (next: Plan, isFirst = true) => {
    if (isFirst) setPast(list => [...list.slice(-19), plan]);
    setPlan(next);
  };
  const move = (id: string, start: number, isFirst: boolean) => {
    const moving = jobs.find(one => one.id === id)!;
    const safe = Math.max(0, Math.min(NIGHT - moving.length, start));
    commit({jobs: jobs.map(one => (one.id === id ? {...one, start: safe} : one)), fixes}, isFirst);
  };

  /** The start with fewest blocked trains, closest to where the job is now. */
  const quietest = useMemo(() => {
    let best = {start: job.start, count: openCount(jobs, {}), far: 0};
    for (let start = 0; start + job.length <= NIGHT; start += 15) {
      const next = jobs.map(one => (one.id === job.id ? {...one, start} : one));
      const count = openCount(next, {}) + (crewClash({...job, start}, next) ? 10 : 0);
      const distance = Math.abs(start - job.start);
      if (count < best.count || (count === best.count && distance < best.far)) best = {start, count, far: distance};
    }
    return best.start;
  }, [job, jobs]);

  const panel = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideHead)}>
        <Heading level={2} xstyle={s.sideTitle}>
          Tonight’s work
        </Heading>
        <span {...stylex.props(s.small)}>{jobs.length} jobs</span>
      </div>
      <ul {...stylex.props(s.list)}>
        {[...jobs]
          .sort((a, b) => a.start - b.start)
          .map(one => {
            const open = crossings.filter(crossing => crossing.job.id === one.id && crossing.fix === null).length;
            return (
              <li key={one.id}>
                <button type="button" aria-current={one.id === job.id || undefined} onClick={() => setSelectedId(one.id)} {...stylex.props(s.row, one.id === job.id && s.rowOn)}>
                  <span {...stylex.props(s.rowName)}>{one.what}</span>
                  <span {...stylex.props(s.small, open > 0 && s.bad)}>{open > 0 ? \`Blocks \${open} \${open === 1 ? 'train' : 'trains'}\` : \`\${clock(one.start)}\`}</span>
                </button>
              </li>
            );
          })}
      </ul>
      <article {...stylex.props(s.detail)}>
        <div {...stylex.props(s.detailInner)}>
          <Heading level={2} xstyle={s.name}>
            {job.what}
          </Heading>
          <p {...stylex.props(s.about)}>{job.about}</p>
          <div {...stylex.props(s.window)}>
            <IconButton label="15 minutes earlier" variant="ghost" icon={<Icon icon={ChevronLeftIcon} size="sm" />} isDisabled={job.start <= 0} onClick={() => move(job.id, job.start - 15, true)} />
            <span {...stylex.props(s.windowWords)} aria-live="polite">
              <span {...stylex.props(s.windowTime)}>
                {clock(job.start)} to {clock(job.start + job.length)}
              </span>
              <span {...stylex.props(s.windowNote)}>{took(job.length)} on site</span>
            </span>
            <IconButton label="15 minutes later" variant="ghost" icon={<Icon icon={ChevronRightIcon} size="sm" />} isDisabled={job.start + job.length >= NIGHT} onClick={() => move(job.id, job.start + 15, true)} />
          </div>
          {quietest !== job.start && (
            <div {...stylex.props(s.best)}>
              <Button label={\`Start at \${clock(quietest)} instead\`} tooltip="Blocks the fewest trains" variant="secondary" onClick={() => move(job.id, quietest, true)} />
            </div>
          )}

          <section {...stylex.props(s.section)} aria-label="Trains in the way">
            <Heading level={3} xstyle={s.sideTitle}>
              Trains in the way
            </Heading>
            {clash && (
              <p {...stylex.props(s.calm)}>
                <StopGlyph />
                {clash}
              </p>
            )}
            {mine.length === 0 ? (
              <p {...stylex.props(s.calm)}>
                <Icon icon={CheckIcon} size="sm" />
                No train needs this track then.
              </p>
            ) : (
              <ul {...stylex.props(s.crossings)}>
                {mine.map(one => (
                  <CrossingRow
                    key={one.train.id}
                    crossing={one}
                    onFix={fix => {
                      const next = {...fixes};
                      if (fix) next[\`\${one.train.id}:\${job.id}\`] = fix;
                      else delete next[\`\${one.train.id}:\${job.id}\`];
                      commit({jobs, fixes: next});
                    }}
                  />
                ))}
              </ul>
            )}
          </section>

          <dl {...stylex.props(s.facts)}>
            {[
              ['Closed', trackWord(job)],
              ['Where', \`Kilometer \${job.from} to \${job.to}\`],
              ['In charge', job.lead],
              ['Bringing', job.machine],
            ].map(([name, value]) => (
              <div key={name} {...stylex.props(s.fact)}>
                <dt>{name}</dt>
                <dd {...stylex.props(s.factValue)}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>
    </div>
  );

  const late = crossings.reduce((sum, one) => sum + (one.fix ? one.ways[one.fix].delay : 0), 0);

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
                  Night of Sat, Jul 18
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {isSent ? 'Sent to the signalers' : blocked > 0 ? \`\${blocked} \${blocked === 1 ? 'train' : 'trains'} blocked\` : clashes > 0 ? 'Two jobs need the same crew' : late > 0 ? \`All sorted, \${took(late)} of delay\` : 'Nothing in the way'}
                </span>
              </div>
              <span {...stylex.props(s.fixed)}>
                <IconButton
                  label="Undo"
                  variant="ghost"
                  icon={<Icon icon={Undo2Icon} size="sm" />}
                  isDisabled={past.length === 0}
                  onClick={() => {
                    setPlan(past[past.length - 1]);
                    setPast(past.slice(0, -1));
                  }}
                />
              </span>
              <span {...stylex.props(s.fixed)}>
                <Button label={isSent ? 'Sent' : 'Send plan'} variant="primary" isDisabled={blocked > 0 || clashes > 0 || isSent} onClick={() => setSent(plan)} />
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Train graph">
            <div {...stylex.props(s.center)}>
              <Graph jobs={jobs} routes={routes} selected={job} onSelect={setSelectedId} onMove={move} />
              {!hasEnd && panel}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={364} padding={0} label="Jobs">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};