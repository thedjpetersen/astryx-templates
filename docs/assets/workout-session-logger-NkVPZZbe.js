var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Live Workout Session Logger — a push day in progress. Log a set, rest on a
 * countdown, and watch the muscles you trained fill in.
 *
 * Frame: LayoutHeader (session, elapsed time, finish) | LayoutContent: volume
 * against last time, one open exercise with its set table and the others as
 * one-line summaries, and a rest timer pinned below | LayoutPanel end 432: a
 * front and back muscle map with working sets for each muscle.
 *
 * Every figure comes from the logged sets. Checking a set takes last time’s
 * numbers when the fields are empty, starts that exercise’s rest, and marks a
 * best when the estimated one-rep max (Epley) passes the old one. A barbell
 * exercise draws the plates for the next set.
 *
 * Responsive contract:
 * - >=1100px: log and muscle map together.
 * - <1100px: Log and Muscles switch in place. The rest timer stays below both.
 * - <760px: set fields grow to 48px and the header shortens.
 *
 * Container policy: one list on one surface; only the open exercise is raised.
 *
 * Fixture policy: fixed sets, history, and starting times. Both timers count
 * from fixed values. No clock reads or randomness.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, PlusIcon, TrophyIcon} from 'lucide-react';

// ============= MUSCLES =============

type MuscleId =
  | 'chest' | 'shoulders' | 'triceps' | 'biceps' | 'forearms' | 'abs' | 'quads' | 'calves'
  | 'traps' | 'lats' | 'lowerBack' | 'glutes' | 'hamstrings';
const MUSCLE_NAMES: Record<MuscleId, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  triceps: 'Triceps',
  biceps: 'Biceps',
  forearms: 'Forearms',
  abs: 'Abs',
  quads: 'Quads',
  calves: 'Calves',
  traps: 'Traps',
  lats: 'Lats',
  lowerBack: 'Lower back',
  glutes: 'Glutes',
  hamstrings: 'Hamstrings',
};
const MUSCLE_IDS = Object.keys(MUSCLE_NAMES) as MuscleId[];
type MuscleMap = Partial<Record<MuscleId, number>>;

/** Working sets already done this week, before today. */
const EARLIER_THIS_WEEK: MuscleMap = {
  lats: 11, traps: 8, biceps: 8, forearms: 3, quads: 10, hamstrings: 7, glutes: 9, calves: 4, abs: 5, lowerBack: 4, shoulders: 2,
};

// ============= EXERCISES =============

interface Lift {
  id: string;
  name: string;
  gear: 'barbell' | 'dumbbells' | 'cable' | 'machine' | 'body';
  rest: number;
  /** 1 for the muscle doing the work, a half for the ones helping. */
  works: MuscleMap;
  /** Pounds and reps from the last session. */
  last: Array<[pounds: number, reps: number]>;
  /** Best estimated one-rep max so far. */
  best: number;
}
const LIFTS: Lift[] = [
  {id: 'bench', name: 'Bench press', gear: 'barbell', rest: 150, works: {chest: 1, triceps: 0.5, shoulders: 0.5}, last: [[185, 8], [185, 8], [185, 7], [185, 6]], best: 236},
  {id: 'press', name: 'Overhead press', gear: 'barbell', rest: 120, works: {shoulders: 1, triceps: 0.5, traps: 0.5}, last: [[110, 8], [110, 8], [110, 7]], best: 142},
  {id: 'incline', name: 'Incline dumbbell press', gear: 'dumbbells', rest: 90, works: {chest: 1, shoulders: 0.5}, last: [[65, 10], [65, 10], [65, 9]], best: 89},
  {id: 'pushdown', name: 'Cable pushdown', gear: 'cable', rest: 60, works: {triceps: 1}, last: [[55, 12], [55, 12], [55, 11]], best: 79},
  {id: 'raise', name: 'Lateral raise', gear: 'dumbbells', rest: 60, works: {shoulders: 1}, last: [[20, 15], [20, 14], [20, 13]], best: 31},
  {id: 'dips', name: 'Dips', gear: 'body', rest: 90, works: {chest: 1, triceps: 1}, last: [[0, 12], [0, 10], [0, 9]], best: 0},
  {id: 'machine', name: 'Chest press machine', gear: 'machine', rest: 90, works: {chest: 1, triceps: 0.5}, last: [[150, 10], [150, 10]], best: 202},
  {id: 'close', name: 'Close-grip bench', gear: 'barbell', rest: 120, works: {triceps: 1, chest: 0.5}, last: [[145, 8], [145, 8]], best: 186},
  {id: 'skull', name: 'Skull crusher', gear: 'barbell', rest: 75, works: {triceps: 1}, last: [[75, 10], [75, 10]], best: 102},
  {id: 'plank', name: 'Hanging knee raise', gear: 'body', rest: 60, works: {abs: 1, forearms: 0.5}, last: [[0, 15], [0, 12]], best: 0},
];
const liftOf = (id: string) => LIFTS.find(lift => lift.id === id) ?? LIFTS[0];

interface SetEntry {
  /** Kept as text so a half-typed "102." is not rewritten. */
  pounds: string;
  reps: string;
  isDone: boolean;
}
interface Exercise {
  id: string;
  sets: SetEntry[];
}
const done = (pounds: number, reps: number): SetEntry => ({pounds: String(pounds), reps: String(reps), isDone: true});
const open = (pounds = '', reps = ''): SetEntry => ({pounds, reps, isDone: false});
const planned = (id: string): Exercise => ({id, sets: liftOf(id).last.map(() => open())});
const SESSION: Exercise[] = [
  {id: 'bench', sets: [done(190, 8), done(190, 8), done(190, 7), done(185, 7)]},
  {id: 'press', sets: [done(115, 8), done(115, 7), open('115')]},
  planned('incline'),
  planned('pushdown'),
  planned('raise'),
];
const LAST_VOLUME = SESSION.reduce(
  (sum, item) => sum + liftOf(item.id).last.reduce((part, [pounds, reps]) => part + pounds * reps, 0),
  0,
);

// ============= FIGURES =============

const oneRepMax = (pounds: number, reps: number) => (reps <= 0 ? 0 : reps === 1 ? pounds : pounds * (1 + reps / 30));
const volumeOf = (sets: SetEntry[]) =>
  sets.reduce((sum, set) => (set.isDone ? sum + Number(set.pounds || 0) * Number(set.reps || 0) : sum), 0);
/** The set that beat the old best by the most, if any did. */
function bestSet(exercise: Exercise): number | null {
  const {best} = liftOf(exercise.id);
  if (best === 0) return null;
  let index: number | null = null;
  let top = best;
  exercise.sets.forEach((set, place) => {
    const value = set.isDone ? oneRepMax(Number(set.pounds), Number(set.reps)) : 0;
    if (value > top + 0.01) {
      top = value;
      index = place;
    }
  });
  return index;
}
function setsByMuscle(exercises: Exercise[], start: MuscleMap = {}): Record<MuscleId, number> {
  const totals = Object.fromEntries(MUSCLE_IDS.map(id => [id, start[id] ?? 0])) as Record<MuscleId, number>;
  for (const exercise of exercises) {
    const count = exercise.sets.filter(set => set.isDone).length;
    for (const [id, share] of Object.entries(liftOf(exercise.id).works) as Array<[MuscleId, number]>) totals[id] += count * share;
  }
  return totals;
}
const amount = (value: number) => (Number.isInteger(value) ? String(value) : \`\${Math.floor(value) || ''}½\`);
const thousands = (value: number) => Math.round(value).toLocaleString('en-US');
const clock = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;

/** "190 lb for 8, 8, 7, then 185 lb for 7". */
function describe(sets: Array<[number, number]>): string {
  const groups: Array<{pounds: number; reps: number[]}> = [];
  for (const [pounds, reps] of sets) {
    const last = groups[groups.length - 1];
    if (last && last.pounds === pounds) last.reps.push(reps);
    else groups.push({pounds, reps: [reps]});
  }
  return groups.map(group => (group.pounds === 0 ? \`\${group.reps.join(', ')} reps\` : \`\${group.pounds} lb for \${group.reps.join(', ')}\`)).join(', then ');
}
const logged = (exercise: Exercise) =>
  exercise.sets.filter(set => set.isDone).map(set => [Number(set.pounds || 0), Number(set.reps || 0)] as [number, number]);

const PLATES: Array<{pounds: number; height: number; width: number; color: string}> = [
  {pounds: 45, height: 84, width: 13, color: '#2E63C4'},
  {pounds: 35, height: 74, width: 12, color: '#E0B020'},
  {pounds: 25, height: 62, width: 11, color: '#2F9455'},
  {pounds: 10, height: 46, width: 9, color: '#8C949E'},
  {pounds: 5, height: 36, width: 8, color: '#C5473A'},
  {pounds: 2.5, height: 28, width: 6, color: '#5D6670'},
];
function platesFor(pounds: number): {side: typeof PLATES; isExact: boolean} {
  let left = Math.max(0, (pounds - 45) / 2);
  const side: typeof PLATES = [];
  for (const plate of PLATES) {
    while (left >= plate.pounds - 0.001 && side.length < 8) {
      side.push(plate);
      left -= plate.pounds;
    }
  }
  return {side, isExact: pounds >= 45 && left < 0.01};
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#17181B, #F4F4F5)',
  '--color-text-accent': 'light-dark(#17181B, #F4F4F5)',
  '--color-icon-accent': 'light-dark(#17181B, #F4F4F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17181B)',
  '--color-accent-muted': 'light-dark(rgba(20, 22, 26, 0.07), rgba(244, 244, 245, 0.11))',
  '--color-background-body': 'light-dark(#F3F3F4, #0C0D0E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #17181A)',
  '--color-background-card': 'light-dark(#FFFFFF, #17181A)',
  '--color-background-popover': 'light-dark(#FFFFFF, #212326)',
  '--color-text-secondary': 'light-dark(#5E6167, #A6A9B0)',
  '--color-border': 'light-dark(#E2E3E5, #2C2E32)',
  '--color-border-emphasized': 'light-dark(#C6C8CC, #4A4D53)',
  '--color-neutral': 'light-dark(rgba(20, 22, 26, 0.065), rgba(244, 244, 245, 0.1))',
  '--color-overlay-hover': 'light-dark(rgba(20, 22, 26, 0.04), rgba(255, 255, 255, 0.045))',
  '--wl-heat': 'light-dark(#E03A1C, #FF6A47)',
  '--wl-heat-text': 'light-dark(#B22A10, #FF9A80)',
  '--wl-body': 'light-dark(#DCDEE1, #2A2C30)',
  '--wl-muscle': 'light-dark(#C5C8CD, #3D4046)',
  '--wl-seam': 'light-dark(#F3F3F4, #0C0D0E)',
  '--wl-gold': 'light-dark(#8A5B00, #FFD36B)',
  '--wl-gold-wash': 'light-dark(#FFEFC2, #40320F)',
  '--wl-done': 'light-dark(#E7F4EA, #173023)',
  '--wl-done-mark': 'light-dark(#1F7F43, #6FD596)',
  '--wl-on-done': 'light-dark(#FFFFFF, #0B2415)',
  '--wl-steel': 'light-dark(#A3A8AF, #868B93)',
} as CSSProperties;

const rise = stylex.keyframes({
  '0%': {transform: 'translateY(16px)', opacity: 0},
  '100%': {transform: 'translateY(0)', opacity: 1},
});
const stamp = stylex.keyframes({
  '0%': {transform: 'scale(1.35)', opacity: 0},
  '100%': {transform: 'scale(1)', opacity: 1},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 40},
  mark: {width: 38, height: 38, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  elapsed: {fontSize: 22, lineHeight: '28px', fontWeight: 650, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', marginInlineEnd: 6},

  // ---- log ----
  main: {display: 'flex', flexDirection: 'column', height: '100%'},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  inner: {
    maxWidth: 760,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 28, [PHONE]: 12},
    paddingBlockStart: {default: 26, [PHONE]: 16},
    paddingBlockEnd: 32,
  },
  race: {paddingInline: {default: 20, [PHONE]: 6}, marginBlockEnd: 20},
  raceTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  lifted: {fontSize: {default: 36, [PHONE]: 31}, lineHeight: {default: '42px', [PHONE]: '37px'}, fontWeight: 720, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  unit: {fontSize: 18, fontWeight: 600, letterSpacing: 0, marginInlineStart: 6},
  track: {position: 'relative', height: 10, borderRadius: 5, marginBlockStart: 12, backgroundColor: 'var(--color-neutral)', overflow: 'hidden'},
  fill: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: 'var(--wl-heat)',
    transitionProperty: 'width',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  card: {
    borderRadius: 20,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
    padding: {default: 20, [PHONE]: 14},
    marginBlock: 8,
  },
  cardTop: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12},
  name: {margin: 0, fontSize: 21, lineHeight: '27px', fontWeight: 680, letterSpacing: '-0.012em'},
  bar: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 14},
  barNote: {display: 'block', textAlign: 'center', marginBlockStart: 6, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  sets: {marginBlockStart: 14},
  setHead: {
    display: 'grid',
    gridTemplateColumns: {default: '36px minmax(0, 1fr) 104px 104px 52px', [PHONE]: '26px minmax(0, 1fr) 78px 70px 48px'},
    columnGap: {default: 12, [PHONE]: 8},
    paddingInline: {default: 10, [PHONE]: 6},
    paddingBlockEnd: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  centered: {textAlign: 'center'},
  set: {
    display: 'grid',
    gridTemplateColumns: {default: '36px minmax(0, 1fr) 104px 104px 52px', [PHONE]: '26px minmax(0, 1fr) 78px 70px 48px'},
    columnGap: {default: 12, [PHONE]: 8},
    alignItems: 'center',
    minHeight: 60,
    paddingInline: {default: 10, [PHONE]: 6},
    borderRadius: 14,
    marginBlockEnd: 4,
    transitionProperty: 'background-color',
    transitionDuration: '180ms',
  },
  setDone: {backgroundColor: 'var(--wl-done)'},
  setNow: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  setNum: {fontSize: 16, fontWeight: 650, fontVariantNumeric: 'tabular-nums', textAlign: 'center'},
  prev: {
    justifySelf: 'start',
    minHeight: 40,
    paddingInline: 8,
    marginInlineStart: -8,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover:not(:disabled)': {default: 'transparent', [HOVER]: 'var(--color-neutral)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  field: {
    width: '100%',
    boxSizing: 'border-box',
    height: {default: 44, [PHONE]: 48},
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'var(--color-neutral)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 19,
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'center',
    outline: {default: 'none', ':focus': '2px solid var(--color-accent)'},
    '::placeholder': {color: 'var(--color-text-secondary)', opacity: 0.65, fontWeight: 500},
  },
  fieldDone: {backgroundColor: 'transparent'},
  check: {
    display: 'grid',
    placeItems: 'center',
    width: 48,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'var(--color-neutral)', ':hover': {default: 'var(--color-neutral)', [HOVER]: 'var(--color-overlay-pressed)'}},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transform: {default: 'scale(1)', ':active': 'scale(0.92)'},
    transitionProperty: 'transform, background-color',
    transitionDuration: {default: '120ms', [REDUCED]: '0ms'},
  },
  checkNow: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  checkOn: {backgroundColor: 'var(--wl-done-mark)', color: 'var(--wl-on-done)'},
  best: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 24,
    paddingInline: 9,
    borderRadius: 12,
    backgroundColor: 'var(--wl-gold-wash)',
    color: 'var(--wl-gold)',
    fontSize: 13,
    fontWeight: 650,
    whiteSpace: 'nowrap',
    animationName: stamp,
    animationDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  middle: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, minWidth: 0},
  cardFoot: {display: 'flex', justifyContent: 'space-between', gap: 8, marginBlockStart: 8},
  row: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
    columnGap: 14,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 72,
    paddingInline: {default: 20, [PHONE]: 8},
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowName: {display: 'block', fontSize: 16, lineHeight: '22px', fontWeight: 620},
  ringText: {fontSize: 14, fontWeight: 700, fill: 'var(--color-text-primary)', textAnchor: 'middle', fontVariantNumeric: 'tabular-nums'},

  // ---- rest ----
  dock: {paddingInline: {default: 28, [PHONE]: 10}, paddingBlockEnd: {default: 20, [PHONE]: 10}, paddingBlockStart: 6},
  rest: {
    display: 'grid',
    gridTemplateColumns: {default: '56px minmax(0, 1fr) auto', [PHONE]: '52px minmax(0, 1fr) auto'},
    columnGap: 14,
    alignItems: 'center',
    maxWidth: 704,
    marginInline: 'auto',
    boxSizing: 'border-box',
    minHeight: 76,
    paddingInlineStart: 12,
    paddingInlineEnd: {default: 14, [PHONE]: 8},
    borderRadius: 24,
    backgroundColor: '#17181B',
    color: '#FFFFFF',
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.13), var(--shadow-high)',
    animationName: rise,
    animationDuration: {default: '240ms', [REDUCED]: '0ms'},
    animationTimingFunction: 'ease-out',
  },
  restTime: {display: 'block', fontSize: 28, lineHeight: '32px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  restSub: {display: 'block', fontSize: 14, lineHeight: '19px', color: '#B4B7BD', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  restActions: {display: 'flex', alignItems: 'center', gap: 6},
  restButton: {
    minWidth: 44,
    height: 44,
    paddingInline: {default: 14, [PHONE]: 10},
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: {default: 'rgba(255, 255, 255, 0.13)', ':hover': {default: 'rgba(255, 255, 255, 0.13)', [HOVER]: 'rgba(255, 255, 255, 0.22)'}},
    color: '#FFFFFF',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 620,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
    outlineOffset: 2,
  },
  restSkip: {backgroundColor: {default: '#FFFFFF', ':hover': {default: '#FFFFFF', [HOVER]: '#E4E5E7'}}, color: '#17181B'},
  arc: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '900ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'linear'},

  // ---- muscles ----
  side: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin', boxSizing: 'border-box', paddingInline: {default: 28, [PHONE]: 18}, paddingBlock: 24},
  sideTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  h2: {margin: 0, fontSize: 19, lineHeight: '26px', fontWeight: 680},
  bodies: {display: 'block', width: '100%', maxWidth: 380, height: 'auto', marginInline: 'auto', marginBlockStart: 14},
  muscle: {
    cursor: 'pointer',
    stroke: 'var(--wl-seam)',
    strokeWidth: 1.1,
    transitionProperty: 'fill',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  muscleOn: {stroke: 'var(--color-text-primary)', strokeWidth: 1.6},
  bodyText: {fontSize: 7.4, fill: 'var(--color-text-secondary)', textAnchor: 'middle'},
  muscles: {marginBlockStart: 14},
  muscleRow: {
    display: 'grid',
    gridTemplateColumns: '92px minmax(0, 1fr) 56px',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: {default: 36, [PHONE]: 44},
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  muscleRowOn: {backgroundColor: 'var(--color-accent-muted)'},
  muscleTrack: {position: 'relative', height: 8, borderRadius: 4, backgroundColor: 'var(--color-neutral)', overflow: 'hidden'},
  muscleNum: {textAlign: 'end', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  from: {marginInline: 10, marginBlockStart: 2, marginBlockEnd: 8, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- summary ----
  report: {display: 'flex', flexDirection: 'column', gap: 24, paddingBlock: 12},
  reportTitle: {margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 720, letterSpacing: '-0.025em', textWrap: 'balance'},
  figures: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12},
  figure: {display: 'block', fontSize: {default: 30, [PHONE]: 23}, lineHeight: '36px', fontWeight: 700, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},
  reportRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12, alignItems: 'center', minHeight: 60, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  reportFoot: {display: 'flex', flexWrap: 'wrap', gap: 8},

  // ---- picker ----
  options: {display: 'flex', flexDirection: 'column', paddingInline: 4, paddingBlockEnd: 4},
  option: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: 58,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
});

// ============= BODY =============

/** The right half of each figure; the left half is the same shapes mirrored. */
const HALF_BODY =
  'M60 32H66C66 39 69 42.500 77 45.500 87 47 94 52 96 62 98 72 99 81 100 90 104 100 107 112 109 125 110.500 132 111 138 109 142 106 146 102.500 142 101.500 136 98 122 93.500 111 91 101 89 93 88 85 87 78 86 90 83 100 81 109 80.500 117 82 124 84.500 132 88 148 87 166 83.500 183 85 195 85.500 207 81.500 222 79.500 232 78.500 238 79.500 243 83 248 82 252 76 252H69.500C68 246 70.500 240 70 232 68 216 67.500 200 68.500 188 67.500 172 64 157 60 147Z';
const FRONT: Array<[MuscleId, string]> = [
  ['traps', 'M61.500 36.500C64 40.500 68 43.500 74.500 45.600 69 47 65 47.500 61.500 49.500Z'],
  ['shoulders', 'M78 47C88 48 94 54 95.200 65 91.500 67 88 65 86 59.500 84.500 54.500 82 50.500 78 47Z'],
  ['chest', 'M61.200 52C68 48.500 77 48.500 83.500 55.500 86.500 63 83 72.500 74.500 74.500 68 75.500 62.500 73.500 61.200 70.500Z'],
  ['biceps', 'M88 68.500C93.500 67.500 96.500 72 97.600 81 98.400 90 97.400 96 94.400 98.600 90 94 88.200 83 88 68.500Z'],
  ['forearms', 'M94.500 101.500C99.500 98.500 102.500 102.500 104.500 112 106.500 122 107 129 105 133.500 99.500 126 95.500 112 94.500 101.500Z'],
  ['abs', 'M61.200 77.500H70C71.500 84 71.800 90 71.500 95.500H61.200ZM61.200 97.500H71.300C71 104 70.300 109 69.200 114H61.200ZM61.200 116H68.700C67 124 64 131 61.200 136Z'],
  ['abs', 'M72.500 78C77.500 78 82 76.500 84.500 74 84 88 80.500 99 79 109 78.300 116 78.800 121 77 126.500 71 122 74 100 72.500 78Z'],
  ['quads', 'M78.500 131C83.500 134 86 145 85.500 158 85 169 83.500 177 81.500 183 77 180 76.500 168 76.800 156 77 146 77.500 138 78.500 131Z'],
  ['quads', 'M74.500 133C76 141 75.300 151 75.300 160 75.200 170 76.500 178 79.500 184.500 74 186.500 70.500 181 69.500 171 68.200 159 64.500 151 63.500 144.500 67 141 71 137 74.500 133Z'],
  ['calves', 'M73 192C78.500 190 82.500 194 82.800 206 82 218 79.500 228 77 234 72.500 224 70.500 204 73 192Z'],
];
const BACK: Array<[MuscleId, string]> = [
  ['traps', 'M61.200 34C65 40.500 70 44 78.500 47 73 57 67 66 61.200 78Z'],
  ['shoulders', 'M80 47.500C89 48.500 94.500 54.500 95.200 65 91 66.500 87.500 63.500 84.500 58.500 82.500 54.500 80.500 52 80 47.500Z'],
  ['triceps', 'M88 67.500C94 67 97.300 74 98 84 98.400 92 97.400 96.500 94.400 98.600 90 93 88.200 81 88 67.500Z'],
  ['forearms', 'M94.500 101.500C99.500 98.500 102.500 102.500 104.500 112 106.500 122 107 129 105 133.500 99.500 126 95.500 112 94.500 101.500Z'],
  ['lats', 'M64.500 74C69.500 65 75 57.500 80.500 57 86.500 62 87 74 84.500 86 82.500 94 80.500 99 79 104 72 98 65.500 87 64.500 74Z'],
  ['lowerBack', 'M61.200 82C65.500 92 71.500 100.500 78 107 77.800 114 75.500 119 71 121.500L61.200 124.500Z'],
  ['glutes', 'M61.200 127C70 122.500 80.500 122.500 84.500 134 87 146 80.500 154.500 71.500 155 65.500 155 61.200 151 61.200 145Z'],
  ['hamstrings', 'M77 157.500C81 156.500 84.500 154.500 86 151.500 86.500 166 84.800 176 82 186 78 184 76.500 170 77 157.500Z'],
  ['hamstrings', 'M65.500 157C69 158 72.500 158.200 75.300 157.800 74.800 168 76 178 79.500 186.500 74.500 186.500 71 184 69.500 179.500 68.500 171 66.500 165 65.500 157Z'],
  ['calves', 'M71 190.500C77 187 83.500 190 84 204 83 216 79.500 224 76.800 226 72.500 218 68.800 204 71 190.500Z'],
];

function heatColor(sets: number, full: number): string {
  if (sets <= 0) return 'var(--wl-muscle)';
  const share = Math.round(30 + Math.min(1, sets / full) * 70);
  return \`color-mix(in oklab, var(--wl-heat) \${share}%, var(--wl-muscle))\`;
}

function BodyMap({
  totals,
  full,
  picked,
  onPick,
}: {
  totals: Record<MuscleId, number>;
  full: number;
  picked: MuscleId | null;
  onPick: (id: MuscleId) => void;
}) {
  const figure = (shapes: Array<[MuscleId, string]>, offset: number, label: string) => (
    <g transform={\`translate(\${offset} 0)\`}>
      {[false, true].map(isMirrored => (
        <g key={String(isMirrored)} transform={isMirrored ? 'translate(120 0) scale(-1 1)' : undefined}>
          <path d={HALF_BODY} fill="var(--wl-body)" />
        </g>
      ))}
      <ellipse cx="60" cy="19" rx="10.500" ry="13.500" fill="var(--wl-body)" />
      {[false, true].map(isMirrored => (
        <g key={String(isMirrored)} transform={isMirrored ? 'translate(120 0) scale(-1 1)' : undefined}>
          {shapes.map(([id, path]) => (
            <path key={path} d={path} fill={heatColor(totals[id], full)} onClick={() => onPick(id)} {...stylex.props(s.muscle, picked === id && s.muscleOn)}>
              <title>{MUSCLE_NAMES[id]}</title>
            </path>
          ))}
        </g>
      ))}
      <text x="60" y="264" {...stylex.props(s.bodyText)}>{label}</text>
    </g>
  );
  const worked = MUSCLE_IDS.filter(id => totals[id] > 0).map(id => \`\${MUSCLE_NAMES[id]} \${amount(totals[id])} sets\`);
  return (
    <svg viewBox="0 0 240 268" role="img" aria-label={worked.length === 0 ? 'No muscles trained yet' : worked.join(', ')} {...stylex.props(s.bodies)}>
      {figure(FRONT, 0, 'Front')}
      {figure(BACK, 120, 'Back')}
    </svg>
  );
}

function Barbell({pounds}: {pounds: number}) {
  const {side, isExact} = platesFor(pounds);
  let reach = 0;
  const drawn = side.map(plate => {
    const x = 190 + reach;
    reach += plate.width + 2;
    return {...plate, x};
  });
  const half = (isMirrored: boolean) => (
    <g transform={isMirrored ? 'translate(640 0) scale(-1 1)' : undefined}>
      <rect x="320" y="46" width="136" height="8" fill="var(--wl-steel)" />
      <rect x="456" y="36" width="9" height="28" rx="3" fill="var(--wl-steel)" />
      <rect x="465" y="43" width="150" height="14" rx="4" fill="var(--wl-steel)" />
      {drawn.map((plate, index) => (
        <g key={index}>
          <rect x={plate.x + 278} y={50 - plate.height / 2} width={plate.width} height={plate.height} rx="3.500" fill={plate.color} />
          <rect x={plate.x + 279.500} y={50 - plate.height / 2 + 5} width="2" height={plate.height - 10} rx="1" fill="#FFFFFF" opacity="0.35" />
        </g>
      ))}
    </g>
  );
  const counts = PLATES.map(plate => ({plate, count: side.filter(item => item === plate).length})).filter(item => item.count > 0);
  return (
    <div>
      <svg viewBox="0 0 640 100" aria-hidden="true" {...stylex.props(s.bar)}>
        {half(false)}
        {half(true)}
      </svg>
      <span aria-live="polite" {...stylex.props(s.barNote)}>
        {counts.length === 0
          ? pounds < 45 ? 'Lighter than the bar' : 'Just the bar'
          : \`\${counts.map(item => (item.count === 1 ? item.plate.pounds : \`\${item.count} × \${item.plate.pounds}\`)).join(' + ')} on each side\${isExact ? '' : ', as close as plates allow'}\`}
      </span>
    </div>
  );
}

function CountRing({count, of}: {count: number; of: number}) {
  const around = 2 * Math.PI * 19;
  const isFull = of > 0 && count === of;
  return (
    <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
      <circle cx="22" cy="22" r="19" fill={isFull ? 'var(--wl-done-mark)' : 'none'} stroke="var(--color-neutral)" strokeWidth="3.500" />
      {count > 0 && !isFull && (
        <circle cx="22" cy="22" r="19" fill="none" stroke="var(--wl-done-mark)" strokeWidth="3.500" strokeLinecap="round" strokeDasharray={around} strokeDashoffset={around * (1 - count / of)} transform="rotate(-90 22 22)" />
      )}
      {isFull ? (
        <path d="m14.500 22.500 5 5 10-11" fill="none" stroke="var(--wl-on-done)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <text x="22" y="27" {...stylex.props(s.ringText)}>{of}</text>
      )}
    </svg>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 38 38" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="38" height="38" rx="11" fill="var(--color-accent)" />
      <path d="M8 15v8M12.500 11.500v15M25.500 11.500v15M30 15v8" stroke="var(--wl-heat)" strokeWidth="3.400" strokeLinecap="round" />
      <path d="M14 19h10" stroke="var(--color-on-accent)" strokeWidth="3" />
    </svg>
  );
}

// ============= PAGE =============

export default function WorkoutSessionLogger() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isWide = useMediaQuery('(min-width: 1100px)');
  const [exercises, setExercises] = useState(SESSION);
  const [openId, setOpenId] = useState('press');
  const [elapsed, setElapsed] = useState(34 * 60 + 12);
  const [rest, setRest] = useState<{left: number; total: number} | null>({left: 72, total: 120});
  const [range, setRange] = useState('today');
  const [muscle, setMuscle] = useState<MuscleId | null>(null);
  const [view, setView] = useState('log');
  const [isFinished, setIsFinished] = useState(false);
  const [picker, setPicker] = useState<{swap: string | null} | null>(null);

  useEffect(() => {
    if (isFinished) return undefined;
    const timer = window.setInterval(() => {
      setElapsed(value => value + 1);
      setRest(old => (old && old.left > 0 ? {...old, left: old.left - 1} : old));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isFinished]);

  const volume = exercises.reduce((sum, exercise) => sum + volumeOf(exercise.sets), 0);
  const doneSets = exercises.reduce((sum, exercise) => sum + exercise.sets.filter(set => set.isDone).length, 0);
  const allSets = exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  const totals = setsByMuscle(exercises, range === 'week' ? EARLIER_THIS_WEEK : {});
  const full = range === 'week' ? 12 : 6;
  const bests = exercises.map(exercise => ({exercise, index: bestSet(exercise)})).filter(item => item.index !== null);
  const upNext = exercises.find(exercise => exercise.id === openId && exercise.sets.some(set => !set.isDone)) ?? exercises.find(exercise => exercise.sets.some(set => !set.isDone));
  const nextIndex = upNext ? upNext.sets.findIndex(set => !set.isDone) : -1;

  const edit = (id: string, change: (sets: SetEntry[]) => SetEntry[]) =>
    setExercises(list => list.map(exercise => (exercise.id === id ? {...exercise, sets: change(exercise.sets)} : exercise)));
  const lastSet = (id: string, index: number): [number, number] | null => {
    const {last} = liftOf(id);
    return last.length === 0 ? null : last[Math.min(index, last.length - 1)];
  };
  function type(id: string, index: number, field: 'pounds' | 'reps', value: string) {
    const clean = field === 'pounds' ? value.replace(/[^\\d.]/g, '').slice(0, 5) : value.replace(/\\D/g, '').slice(0, 3);
    edit(id, sets => sets.map((set, place) => (place === index ? {...set, [field]: clean} : set)));
  }
  function toggle(exercise: Exercise, index: number) {
    const set = exercise.sets[index];
    if (set.isDone) {
      edit(exercise.id, sets => sets.map((item, place) => (place === index ? {...item, isDone: false} : item)));
      return;
    }
    const last = lastSet(exercise.id, index);
    const pounds = set.pounds || String(last?.[0] ?? 0);
    const reps = Number(set.reps) > 0 ? set.reps : String(last?.[1] ?? 1);
    // The next set starts from the weight just used.
    const sets = exercise.sets.map((item, place) => {
      if (place === index) return {pounds, reps, isDone: true};
      return place === index + 1 && !item.isDone && item.pounds === '' ? {...item, pounds} : item;
    });
    edit(exercise.id, () => sets);
    const seconds = liftOf(exercise.id).rest;
    setRest({left: seconds, total: seconds});
    if (sets.every(item => item.isDone)) {
      const after = exercises.find(item => item.id !== exercise.id && item.sets.some(entry => !entry.isDone));
      if (after) setOpenId(after.id);
    }
  }
  function choose(id: string) {
    const swap = picker?.swap ?? null;
    setExercises(list =>
      swap === null
        ? [...list, planned(id)]
        : list.flatMap(exercise => {
            if (exercise.id !== swap) return [exercise];
            // Sets already lifted stay in the log; only the rest are swapped.
            const lifted = exercise.sets.filter(set => set.isDone);
            const left = Math.max(1, exercise.sets.length - lifted.length);
            const added = {id, sets: Array.from({length: left}, () => open())};
            return lifted.length > 0 ? [{...exercise, sets: lifted}, added] : [added];
          }),
    );
    setOpenId(id);
    setPicker(null);
  }

  // ---- open exercise ----
  function openCard(exercise: Exercise) {
    const lift = liftOf(exercise.id);
    const best = bestSet(exercise);
    const current = exercise.sets.findIndex(set => !set.isDone);
    const shownSet = exercise.sets[current === -1 ? exercise.sets.length - 1 : current];
    const weight = Number(shownSet?.pounds || lastSet(exercise.id, Math.max(0, current))?.[0] || 45);
    return (
      <section key={exercise.id} aria-label={lift.name} {...stylex.props(s.card)}>
        <div {...stylex.props(s.cardTop)}>
          <div>
            <h2 {...stylex.props(s.name)}>{lift.name}</h2>
            <span {...stylex.props(s.sub, s.num)}>Last time {describe(lift.last)}</span>
          </div>
          <MoreMenu
            label={\`\${lift.name} options\`}
            alignment="end"
            size={isPhone ? 'lg' : 'md'}
            items={[
              {label: 'Swap exercise', onClick: () => setPicker({swap: exercise.id})},
              {
                label: 'Remove last set',
                onClick: () => edit(exercise.id, sets => (sets.length > 1 ? sets.slice(0, -1) : sets)),
              },
              {
                label: 'Remove exercise',
                onClick: () => {
                  const others = exercises.filter(item => item.id !== exercise.id);
                  if (others.length === 0) return;
                  setExercises(others);
                  setOpenId(others[0].id);
                },
              },
            ]}
          />
        </div>
        {lift.gear === 'barbell' && <Barbell pounds={weight} />}
        <div {...stylex.props(s.sets)}>
          <div aria-hidden="true" {...stylex.props(s.setHead)}>
            <span {...stylex.props(s.centered)}>Set</span>
            <span>Last time</span>
            <span {...stylex.props(s.centered)}>{lift.gear === 'body' ? 'Added lb' : 'Pounds'}</span>
            <span {...stylex.props(s.centered)}>Reps</span>
            <span />
          </div>
          {exercise.sets.map((set, index) => {
            const last = lastSet(exercise.id, index);
            const isNow = index === current;
            return (
              <div key={index} {...stylex.props(s.set, set.isDone && s.setDone, isNow && s.setNow)}>
                <span {...stylex.props(s.setNum)}>{index + 1}</span>
                <span {...stylex.props(s.middle)}>
                  {best === index ? (
                    <span {...stylex.props(s.best)}>
                      <Icon icon={TrophyIcon} size="xsm" color="inherit" />
                      Best yet
                    </span>
                  ) : (
                    last && (
                      <button
                        type="button"
                        disabled={set.isDone}
                        aria-label={\`Use last time, \${last[0]} pounds for \${last[1]}\`}
                        onClick={() =>
                          edit(exercise.id, sets =>
                            sets.map((item, place) => (place === index ? {...item, pounds: String(last[0]), reps: String(last[1])} : item)),
                          )
                        }
                        {...stylex.props(s.prev)}>
                        {last[0] === 0 ? \`\${last[1]} reps\` : \`\${last[0]} × \${last[1]}\`}
                      </button>
                    )
                  )}
                </span>
                <input
                  aria-label={\`Set \${index + 1} pounds\`}
                  inputMode="decimal"
                  value={set.pounds}
                  placeholder={last ? String(last[0]) : '0'}
                  readOnly={set.isDone}
                  onFocus={event => event.currentTarget.select()}
                  onChange={event => type(exercise.id, index, 'pounds', event.target.value)}
                  onKeyDown={event => event.key === 'Enter' && !set.isDone && toggle(exercise, index)}
                  {...stylex.props(s.field, set.isDone && s.fieldDone)}
                />
                <input
                  aria-label={\`Set \${index + 1} reps\`}
                  inputMode="numeric"
                  value={set.reps}
                  placeholder={last ? String(last[1]) : '0'}
                  readOnly={set.isDone}
                  onFocus={event => event.currentTarget.select()}
                  onChange={event => type(exercise.id, index, 'reps', event.target.value)}
                  onKeyDown={event => event.key === 'Enter' && !set.isDone && toggle(exercise, index)}
                  {...stylex.props(s.field, set.isDone && s.fieldDone)}
                />
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={set.isDone}
                  aria-label={\`Set \${index + 1} done\`}
                  onClick={() => toggle(exercise, index)}
                  {...stylex.props(s.check, isNow && s.checkNow, set.isDone && s.checkOn)}>
                  <Icon icon={CheckIcon} size="md" color="inherit" strokeWidth={3} />
                </button>
              </div>
            );
          })}
        </div>
        <div {...stylex.props(s.cardFoot)}>
          <Button
            label="Add set"
            variant="ghost"
            size="lg"
            icon={<Icon icon={PlusIcon} size="sm" />}
            onClick={() => edit(exercise.id, sets => [...sets, open(sets[sets.length - 1]?.pounds ?? '')])}
          />
        </div>
      </section>
    );
  }

  const log = (
    <div {...stylex.props(s.inner)}>
      <div {...stylex.props(s.race)}>
        <div {...stylex.props(s.raceTop)}>
          <span aria-live="polite" {...stylex.props(s.lifted)}>
            {thousands(volume)}
            <span {...stylex.props(s.unit)}>lb lifted</span>
          </span>
          <span {...stylex.props(s.sub, s.num)}>
            {volume >= LAST_VOLUME ? \`\${thousands(volume - LAST_VOLUME)} more than last time\` : \`Last time \${thousands(LAST_VOLUME)}\`}
          </span>
        </div>
        <div aria-hidden="true" {...stylex.props(s.track)}>
          <div style={{width: \`\${Math.min(100, (volume / LAST_VOLUME) * 100)}%\`}} {...stylex.props(s.fill)} />
        </div>
      </div>
      {exercises.map(exercise => {
        if (exercise.id === openId) return openCard(exercise);
        const lift = liftOf(exercise.id);
        const count = exercise.sets.filter(set => set.isDone).length;
        return (
          <button key={exercise.id} type="button" aria-expanded={false} onClick={() => setOpenId(exercise.id)} {...stylex.props(s.row)}>
            <CountRing count={count} of={exercise.sets.length} />
            <span>
              <span {...stylex.props(s.rowName)}>{lift.name}</span>
              <span {...stylex.props(s.sub, s.num)}>{count > 0 ? describe(logged(exercise)) : \`Last time \${describe(lift.last)}\`}</span>
            </span>
            {bestSet(exercise) !== null && (
              <span {...stylex.props(s.best)}>
                <Icon icon={TrophyIcon} size="xsm" color="inherit" />
                Best yet
              </span>
            )}
          </button>
        );
      })}
      <div style={{padding: '8px 8px 0'}}>
        <Button label="Add exercise" variant="secondary" size="lg" width="100%" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setPicker({swap: null})} />
      </div>
    </div>
  );

  const report = (
    <div {...stylex.props(s.inner)}>
      <div {...stylex.props(s.report)}>
        <h2 {...stylex.props(s.reportTitle)}>
          {bests.length === 0 ? 'Push day, done' : \`Push day, done, with \${bests.length === 1 ? 'a new best' : \`\${bests.length} new bests\`}\`}
        </h2>
        <div {...stylex.props(s.figures)}>
          {[
            [clock(elapsed), 'time'],
            [thousands(volume), 'pounds lifted'],
            [String(doneSets), doneSets === 1 ? 'set' : 'sets'],
          ].map(([value, name]) => (
            <div key={name}>
              <span {...stylex.props(s.figure)}>{value}</span>
              <span {...stylex.props(s.sub)}>{name}</span>
            </div>
          ))}
        </div>
        <div>
          {exercises
            .filter(exercise => exercise.sets.some(set => set.isDone))
            .map(exercise => (
              <div key={exercise.id} {...stylex.props(s.reportRow)}>
                <span>
                  <span {...stylex.props(s.rowName)}>{liftOf(exercise.id).name}</span>
                  <span {...stylex.props(s.sub, s.num)}>{describe(logged(exercise))}</span>
                </span>
                {bestSet(exercise) !== null && (
                  <span {...stylex.props(s.best)}>
                    <Icon icon={TrophyIcon} size="xsm" color="inherit" />
                    Best yet
                  </span>
                )}
              </div>
            ))}
        </div>
        {doneSets < allSets && <span {...stylex.props(s.sub)}>{allSets - doneSets} planned sets weren’t logged, so they are not counted.</span>}
        <div {...stylex.props(s.reportFoot)}>
          <Button label="Keep training" variant="secondary" size="lg" onClick={() => setIsFinished(false)} />
        </div>
      </div>
    </div>
  );

  // ---- muscles ----
  const ranked = MUSCLE_IDS.filter(id => totals[id] > 0 || id === muscle).sort((a, b) => totals[b] - totals[a]);
  const side = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideTop)}>
        <h2 {...stylex.props(s.h2)}>Muscles</h2>
        <SegmentedControl label="Range" size={isPhone ? 'lg' : 'md'} value={range} onChange={setRange}>
          <SegmentedControlItem value="today" label="Today" />
          <SegmentedControlItem value="week" label="This week" />
        </SegmentedControl>
      </div>
      <BodyMap totals={totals} full={full} picked={muscle} onPick={id => setMuscle(old => (old === id ? null : id))} />
      <div {...stylex.props(s.muscles)}>
        {ranked.map(id => {
          const from = exercises.filter(exercise => liftOf(exercise.id).works[id] && exercise.sets.some(set => set.isDone)).map(exercise => liftOf(exercise.id).name);
          return (
            <div key={id}>
              <button type="button" aria-expanded={muscle === id} onClick={() => setMuscle(muscle === id ? null : id)} {...stylex.props(s.muscleRow, muscle === id && s.muscleRowOn)}>
                {MUSCLE_NAMES[id]}
                <span {...stylex.props(s.muscleTrack)}>
                  <span style={{display: 'block', width: \`\${Math.min(100, (totals[id] / full) * 100)}%\`}} {...stylex.props(s.fill)} />
                </span>
                <span {...stylex.props(s.muscleNum)}>
                  {totals[id] === 0 ? '0' : amount(totals[id])} {totals[id] === 1 ? 'set' : 'sets'}
                </span>
              </button>
              {muscle === id && (
                <p {...stylex.props(s.from)}>
                  {from.length > 0 ? \`From \${from.join(' and ').toLowerCase()}\` : range === 'week' ? 'From earlier this week' : 'Not trained today'}
                  {range === 'week' && totals[id] < 10 ? \`. \${amount(10 - totals[id])} more reaches ten for the week.\` : '.'}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const restAround = 2 * Math.PI * 24;
  const dock = rest && !isFinished && (
    <div {...stylex.props(s.dock)}>
      <div {...stylex.props(s.rest)}>
        <svg viewBox="0 0 56 56" aria-hidden="true">
          <circle cx="28" cy="28" r="24" fill="none" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="6" />
          <circle cx="28" cy="28" r="24" fill="none" stroke={rest.left === 0 ? '#6FD596' : '#FF6A47'} strokeWidth="6" strokeLinecap="round" strokeDasharray={restAround} strokeDashoffset={rest.left === 0 ? 0 : restAround * (1 - rest.left / rest.total)} transform="rotate(-90 28 28)" {...stylex.props(s.arc)} />
        </svg>
        <div style={{minWidth: 0}}>
          <span role="timer" {...stylex.props(s.restTime)}>{rest.left === 0 ? 'Go' : clock(rest.left)}</span>
          <span {...stylex.props(s.restSub)}>
            {upNext ? \`Next: \${isPhone ? '' : \`\${liftOf(upNext.id).name.toLowerCase()}, \`}set \${nextIndex + 1}\` : 'Every set is done'}
          </span>
        </div>
        <div {...stylex.props(s.restActions)}>
          {rest.left > 0 && !isPhone && (
            <button type="button" aria-label="15 seconds less" onClick={() => setRest(old => (old ? {...old, left: Math.max(0, old.left - 15)} : old))} {...stylex.props(s.restButton)}>
              −15
            </button>
          )}
          {rest.left > 0 && (
            <button type="button" aria-label="15 seconds more" onClick={() => setRest(old => (old ? {left: old.left + 15, total: Math.max(old.total, old.left + 15)} : old))} {...stylex.props(s.restButton)}>
              +15
            </button>
          )}
          <button type="button" onClick={() => setRest(null)} {...stylex.props(s.restButton, s.restSkip)}>
            {rest.left === 0 ? 'Close' : 'Skip'}
          </button>
        </div>
      </div>
    </div>
  );

  const used = exercises.map(exercise => exercise.id);
  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>Push day</Heading>
                <span {...stylex.props(s.sub, s.num)}>{doneSets} of {allSets} sets</span>
              </div>
              <span role="timer" aria-label={\`\${clock(elapsed)} elapsed\`} {...stylex.props(s.elapsed)}>{clock(elapsed)}</span>
              {!isFinished && (
                <Button label="Finish" variant="primary" size="lg" isDisabled={doneSets === 0} onClick={() => { setIsFinished(true); setView('log'); setRest(null); }} />
              )}
            </div>
            {!isWide && (
              <div style={{marginBlockStart: 12}}>
                <SegmentedControl label="View" layout="fill" size="lg" value={view} onChange={setView}>
                  <SegmentedControlItem value="log" label={isFinished ? 'Summary' : 'Log'} />
                  <SegmentedControlItem value="muscles" label="Muscles" />
                </SegmentedControl>
              </div>
            )}
          </LayoutHeader>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={432} padding={0} isScrollable={false} role="complementary" label="Muscles">
              {side}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Workout" isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.scroll)}>{!isWide && view === 'muscles' ? side : isFinished ? report : log}</div>
              {dock}
            </div>
          </LayoutContent>
        }
      />
      <Dialog isOpen={picker !== null} onOpenChange={isOpen => !isOpen && setPicker(null)} width={460} purpose="info">
        <DialogHeader title={picker?.swap ? \`Swap \${liftOf(picker.swap).name.toLowerCase()}\` : 'Add an exercise'} onOpenChange={() => setPicker(null)} />
        <div {...stylex.props(s.options)}>
          {LIFTS.filter(lift => !used.includes(lift.id)).map(lift => (
            <button key={lift.id} type="button" onClick={() => choose(lift.id)} {...stylex.props(s.option)}>
              <span>
                <span {...stylex.props(s.rowName)}>{lift.name}</span>
                <span {...stylex.props(s.sub)}>
                  {(Object.keys(lift.works) as MuscleId[]).map(id => MUSCLE_NAMES[id]).join(', ')}
                </span>
              </span>
              <span {...stylex.props(s.sub, s.num)}>
                {lift.last[0][0] === 0 ? \`\${lift.last[0][1]} reps\` : \`\${lift.last[0][0]} lb\`}
              </span>
            </button>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};