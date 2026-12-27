var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Field Service Dispatch Radar — a dispatcher's afternoon: jobs still to place,
 * the five vans on the map, and everybody's route against the clock.
 *
 * Frame: LayoutHeader (mark, title, board time, undo) |
 * LayoutPanel start 332: jobs to place over the selected job |
 * LayoutContent: the territory map over one lane per technician, 1 to 7 PM.
 *
 * Interaction: selecting a job works out what would happen on every route.
 * Each lane answers with an arrival time, who it would make late, or the
 * licence that is missing; pointing at a lane previews the new route on the
 * lane and the map. Assign with the button or by dragging a job onto a lane.
 * Jobs already on a route can be dragged to someone else or taken off.
 *
 * All times are derived: each stop starts when the van gets there or when its
 * window opens, and a new job goes wherever on the route it does least harm.
 *
 * Responsive contract:
 * - >=1100px: panel, map, and lanes on one screen.
 * - <1100px: one scrolling column of map, jobs, selected job, and lanes. Lanes
 *   stack the name over the track, and assigning is by button.
 *
 * Fixture policy: fixed jobs, positions, and board time (1:05 PM). No clocks,
 * randomness, or map tiles; the territory is SVG drawn in miles.
 */

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {
  CheckIcon,
  DropletIcon,
  FlameIcon,
  SnowflakeIcon,
  Undo2Icon,
  ZapIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Skill = 'heating' | 'cooling' | 'power' | 'water';
const SKILLS: Record<Skill, {icon: LucideIcon; needs: string; missing: string}> = {
  heating: {icon: FlameIcon, needs: 'Gas licence', missing: 'No gas licence'},
  cooling: {icon: SnowflakeIcon, needs: 'Refrigerant card', missing: 'No refrigerant card'},
  power: {icon: ZapIcon, needs: 'Electrician', missing: 'Not an electrician'},
  water: {icon: DropletIcon, needs: 'Plumber', missing: 'Not a plumber'},
};

interface Tech {
  id: string;
  name: string;
  skills: Skill[];
  /** Miles from the north-west corner of the territory. */
  x: number;
  y: number;
  /** Minutes after midnight when the job in hand is done. */
  freeAt: number;
}

const NOW = 785;
const SHIFT_END = 1080;
const AXIS_START = 780;
const AXIS_END = 1140;

const TECHS: Tech[] = [
  {id: 'priya', name: 'Priya', skills: ['heating', 'water'], x: 2, y: 2, freeAt: 800},
  {id: 'marcus', name: 'Marcus', skills: ['power', 'cooling'], x: 10.5, y: 1.5, freeAt: 785},
  {id: 'elena', name: 'Elena', skills: ['cooling', 'power'], x: 6.5, y: 4.5, freeAt: 815},
  {id: 'tom', name: 'Tom', skills: ['water', 'heating'], x: 12, y: 4.5, freeAt: 795},
  {id: 'aisha', name: 'Aisha', skills: ['heating', 'cooling', 'water'], x: 4, y: 5, freeAt: 830},
];

interface Job {
  id: string;
  customer: string;
  short: string;
  street: string;
  problem: string;
  note: string;
  skill: Skill;
  minutes: number;
  /** Promised arrival window. */
  from: number;
  to: number;
  x: number;
  y: number;
}

const JOBS: Job[] = [
  {id: 'burst', customer: 'Sam Whitlock', short: 'Whitlock', street: '18 Quay Street', problem: 'Burst pipe in the basement', note: 'He shut the main valve. The water is 2 inches deep.', skill: 'water', minutes: 75, from: 780, to: 900, x: 8, y: 5},
  {id: 'freezer', customer: 'Millbrook Clinic', short: 'Clinic', street: '204 Orchard Ave', problem: 'Vaccine freezer is warming up', note: 'It reads 41°F. They can hold the vaccines until 3:30.', skill: 'cooling', minutes: 45, from: 780, to: 930, x: 3, y: 3.5},
  {id: 'power', customer: 'Dana Fields', short: 'Fields', street: '77 Harbor Road', problem: 'Half the house has no power', note: 'It started after a storm. The kitchen and stairs are dark.', skill: 'power', minutes: 60, from: 840, to: 1020, x: 11, y: 5},
  {id: 'baby', customer: 'Luis Prado', short: 'Prado', street: '9 Mill Lane', problem: 'No heating, newborn at home', note: 'The pilot light goes out after a minute.', skill: 'heating', minutes: 60, from: 900, to: 1020, x: 1, y: 3},
  {id: 'boiler', customer: 'Grace Olsen', short: 'Olsen', street: '41 Northgate', problem: 'Boiler keeps cutting out', note: 'It runs for 10 minutes, then stops.', skill: 'heating', minutes: 45, from: 780, to: 900, x: 3.5, y: 1},
  {id: 'sink', customer: 'Noah Reyes', short: 'Reyes', street: '130 Park Row', problem: 'Leak under the sink', note: 'A bucket is holding it for now.', skill: 'water', minutes: 60, from: 840, to: 960, x: 5, y: 2},
  {id: 'panel', customer: 'Ivy Chen', short: 'Chen', street: '6 Foundry Street', problem: 'Breaker trips every night', note: 'It is always the same circuit, around 9 PM.', skill: 'power', minutes: 60, from: 780, to: 900, x: 9, y: 1},
  {id: 'deli', customer: 'Dock Street Deli', short: 'Deli', street: '52 Dock Street', problem: 'Walk-in cooler is warm', note: 'They close at 6. Use the side door.', skill: 'cooling', minutes: 60, from: 900, to: 1020, x: 12.5, y: 1.5},
  {id: 'ac', customer: 'Ruth Adeyemi', short: 'Adeyemi', street: '88 Alder Street', problem: 'AC blows warm air', note: 'The unit is on the roof. Bring the long ladder.', skill: 'cooling', minutes: 75, from: 780, to: 900, x: 7.5, y: 3},
  {id: 'outlet', customer: 'Ben Costa', short: 'Costa', street: '15 Vine Street', problem: 'Outlet sparks in the kitchen', note: 'He switched that circuit off.', skill: 'power', minutes: 45, from: 840, to: 900, x: 5.5, y: 3.5},
  {id: 'heater', customer: 'Joan Mercer', short: 'Mercer', street: '310 Eastfield', problem: 'Water heater is leaking', note: 'The tank is 14 years old and may need replacing.', skill: 'water', minutes: 60, from: 780, to: 900, x: 13, y: 3},
  {id: 'yearly', customer: 'Paul Novak', short: 'Novak', street: '27 Weir Road', problem: 'Yearly boiler check', note: 'No problem reported. The dog is friendly.', skill: 'heating', minutes: 45, from: 840, to: 960, x: 2.5, y: 4.5},
];
const JOB = new Map(JOBS.map(job => [job.id, job]));

type Routes = Record<string, string[]>;
const INITIAL_ROUTES: Routes = {
  priya: ['boiler', 'sink'],
  marcus: ['panel', 'deli'],
  elena: ['ac', 'outlet'],
  tom: ['heater'],
  aisha: ['yearly'],
};

// ============= MODEL =============

interface Stop {
  job: Job;
  leave: number;
  arrive: number;
  end: number;
  late: number;
}

/** Three minutes a mile along the streets, and two to park. */
function driveMinutes(ax: number, ay: number, bx: number, by: number): number {
  return Math.round((Math.abs(ax - bx) + Math.abs(ay - by)) * 3 + 2);
}

function scheduleOf(tech: Tech, ids: string[]): Stop[] {
  let at = tech.freeAt;
  let x = tech.x;
  let y = tech.y;
  const stops: Stop[] = [];
  for (const id of ids) {
    const job = JOB.get(id);
    if (job == null) continue;
    const reach = at + driveMinutes(x, y, job.x, job.y);
    const arrive = Math.max(reach, job.from);
    stops.push({job, leave: at, arrive, end: arrive + job.minutes, late: Math.max(0, arrive - job.to)});
    at = arrive + job.minutes;
    x = job.x;
    y = job.y;
  }
  return stops;
}

const lateSum = (stops: Stop[]) => stops.reduce((total, stop) => total + stop.late, 0);
const endOf = (tech: Tech, stops: Stop[]) => stops[stops.length - 1]?.end ?? tech.freeAt;

interface Offer {
  techId: string;
  ids: string[];
  stops: Stop[];
  arrive: number;
  /** The stop this would push past its window, if any. */
  hurts: Stop | undefined;
  overtime: number;
  cost: number;
}

/** Tries the job at every position on the route and keeps the least harmful. */
function offerOf(tech: Tech, current: string[], job: Job): Offer | null {
  if (!tech.skills.includes(job.skill)) return null;
  const others = current.filter(id => id !== job.id);
  const before = scheduleOf(tech, others);
  let best: Offer | null = null;
  for (let at = 0; at <= others.length; at++) {
    const ids = [...others.slice(0, at), job.id, ...others.slice(at)];
    const stops = scheduleOf(tech, ids);
    const end = endOf(tech, stops);
    const overtime = Math.max(0, end - SHIFT_END);
    const own = stops.find(stop => stop.job === job);
    // Lateness first, then overtime, then extra driving and how long the customer waits.
    const cost =
      (lateSum(stops) - lateSum(before)) * 100 +
      overtime * 5 +
      (end - endOf(tech, before)) + ((own?.arrive ?? 0) - job.from) / 2;
    if (best == null || cost < best.cost) {
      const worse = stops.filter(stop => {
        const was = before.find(item => item.job === stop.job);
        return stop.late > (was?.late ?? 0);
      });
      best = {
        techId: tech.id,
        ids,
        stops,
        arrive: own?.arrive ?? 0,
        hurts: worse.sort((a, b) => b.late - a.late)[0],
        overtime,
        cost,
      };
    }
  }
  return best;
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour > 12 ? hour - 12 : hour}:\${String(minutes % 60).padStart(2, '0')}\`;
}
function windowText(job: Job): string {
  if (job.from <= NOW) return \`Before \${clock(job.to)}\`;
  return \`\${clock(job.from)} to \${clock(job.to)}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--fd-brand': 'light-dark(#0E6B43, #5FD79B)',
  '--fd-on-brand': 'light-dark(#FFFFFF, #04291A)',
  '--fd-late': 'light-dark(#C5281C, #FF8A7A)',
  '--fd-select': 'light-dark(#E2EFE8, #1E3A2C)',
  '--fd-ink': 'light-dark(#1B2024, #F1F3F5)',
  '--fd-on-ink': 'light-dark(#FFFFFF, #14171A)',
  '--fd-land': 'light-dark(#E6EBE9, #15191C)',
  '--fd-street': 'light-dark(#F6F8F7, #22282D)',
  '--fd-avenue': 'light-dark(#FFFFFF, #2C343A)',
  '--fd-highway': 'light-dark(#F7DFA6, #4A4128)',
  '--fd-highway-edge': 'light-dark(#E4C274, #5E5230)',
  '--fd-water': 'light-dark(#BCDDEE, #173447)',
  '--fd-park': 'light-dark(#CDE5CC, #1D3425)',
  '--fd-place': 'light-dark(#5C6B70, #8D9AA1)',
  '--fd-on-tech': 'light-dark(#FFFFFF, #111417)',
  '--fd-priya': 'light-dark(#1F62C9, #82B4FF)',
  '--fd-marcus': 'light-dark(#7B3FC8, #C09BFF)',
  '--fd-elena': 'light-dark(#0B7A75, #4FD3C9)',
  '--fd-tom': 'light-dark(#A65A00, #FFB462)',
  '--fd-aisha': 'light-dark(#B52F7B, #FF93C6)',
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
  late: {color: 'var(--fd-late)', fontWeight: 600},

  // ---- jobs panel ----
  side: {display: 'flex', flexDirection: 'column', height: {default: '100%', [NARROW]: 'auto'}, minHeight: 0},
  verdict: {
    margin: 0,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-4) var(--spacing-3)',
    fontSize: 22,
    lineHeight: '28px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
  },
  queue: {flex: 1, minHeight: 0, overflowY: {default: 'auto', [NARROW]: 'visible'}},
  item: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    width: '100%',
    minHeight: 72,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 10,
    borderWidth: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: {default: 'grab', [NARROW]: 'pointer'},
    userSelect: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  itemOn: {backgroundColor: 'var(--fd-select)'},
  itemLifted: {opacity: 0.4},
  itemTitle: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  itemMeta: {display: 'block', fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  glyph: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'var(--fd-ink)',
    color: 'var(--fd-on-ink)',
  },
  detail: {
    flexShrink: 0,
    padding: 'var(--spacing-4)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
  },
  detailTitle: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600, textWrap: 'balance'},
  facts: {display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', rowGap: 4, margin: 0, fontSize: 13, lineHeight: '20px'},
  term: {color: 'var(--color-text-secondary)'},
  value: {margin: 0, fontVariantNumeric: 'tabular-nums'},
  prose: {margin: 0, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},

  // ---- map ----
  main: {display: 'flex', flexDirection: 'column', height: {default: '100%', [NARROW]: 'auto'}, minHeight: 0},
  map: {
    position: 'relative',
    flex: {default: 1, [NARROW]: 'none'},
    height: {default: 'auto', [NARROW]: 400, [PHONE]: 268},
    minHeight: 0,
    overflow: 'hidden',
    backgroundColor: 'var(--fd-land)',
  },
  svg: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  place: {
    fontFamily: 'var(--font-family-body)',
    fontSize: {default: 13, [PHONE]: 10},
    fontWeight: 600,
    fill: 'var(--fd-place)',
    stroke: 'var(--fd-land)',
    strokeWidth: 4,
    paintOrder: 'stroke',
    strokeLinejoin: 'round',
  },
  route: {fill: 'none', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round'},
  routeCase: {fill: 'none', stroke: 'var(--fd-avenue)', strokeWidth: 8, strokeLinecap: 'round', strokeLinejoin: 'round'},
  routeFaded: {opacity: 0.28},
  routeNew: {strokeDasharray: '2 8'},
  pin: {
    position: 'absolute',
    insetInlineStart: 0,
    top: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: {default: 26, [PHONE]: 22},
    height: {default: 26, [PHONE]: 22},
    marginInlineStart: {default: -13, [PHONE]: -11},
    marginBlockStart: {default: -13, [PHONE]: -11},
    padding: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--fd-avenue)',
    borderRadius: 13,
    backgroundColor: 'var(--t)',
    color: 'var(--fd-on-tech)',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    boxShadow: 'var(--shadow-low)',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  pinOpen: {
    width: {default: 32, [PHONE]: 26},
    height: {default: 32, [PHONE]: 26},
    marginInlineStart: {default: -16, [PHONE]: -13},
    marginBlockStart: {default: -16, [PHONE]: -13},
    borderRadius: 10,
    backgroundColor: 'var(--fd-ink)',
    color: 'var(--fd-on-ink)',
  },
  pinLate: {borderColor: 'var(--fd-late)'},
  pinFaded: {opacity: 0.45},
  pinOn: {zIndex: 3, boxShadow: '0 0 0 4px var(--fd-brand)'},
  tag: {
    position: 'absolute',
    zIndex: 4,
    insetInlineStart: 0,
    top: 0,
    pointerEvents: 'none',
    borderRadius: 8,
    paddingInline: 8,
    fontSize: 13,
    lineHeight: '24px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
    display: {default: 'block', [PHONE]: 'none'},
  },
  vanName: {display: {default: 'inline', [PHONE]: 'none'}},
  van: {
    position: 'absolute',
    zIndex: 2,
    insetInlineStart: 0,
    top: 0,
    pointerEvents: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingInline: {default: '4px 8px', [PHONE]: 3},
    borderRadius: 12,
    backgroundColor: 'var(--color-background-popover)',
    color: 'var(--color-text-primary)',
    fontSize: {default: 13, [PHONE]: 11},
    fontWeight: 600,
    boxShadow: 'var(--shadow-med)',
    marginBlockStart: -12,
    marginInlineStart: -14,
  },
  vanDot: {display: 'inline-flex', width: 18, height: 18, borderRadius: 9, backgroundColor: 'var(--t)', color: 'var(--fd-on-tech)', alignItems: 'center', justifyContent: 'center'},

  // ---- lanes ----
  board: {
    flexShrink: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  axis: {
    display: {default: 'grid', [NARROW]: 'none'},
    gridTemplateColumns: '108px minmax(0, 1fr) 236px',
    columnGap: 'var(--spacing-3)',
    height: 32,
    paddingInline: 'var(--spacing-4)',
    alignItems: 'center',
  },
  hours: {position: 'relative', height: 20},
  hour: {
    position: 'absolute',
    transform: 'translateX(-50%)',
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  lane: {
    display: 'grid',
    gridTemplateColumns: {default: '108px minmax(0, 1fr) 236px', [NARROW]: 'minmax(0, 1fr) auto'},
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    minHeight: 58,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: {default: 0, [NARROW]: 10},
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  laneOn: {backgroundColor: 'var(--fd-select)'},
  who: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, minWidth: 0},
  face: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'var(--t)',
    color: 'var(--fd-on-tech)',
    fontSize: 13,
    fontWeight: 600,
  },
  dim: {opacity: 0.45},
  track: {
    position: 'relative',
    height: {default: 58, [NARROW]: 40},
    order: {default: 0, [NARROW]: 3},
    gridColumn: {default: 'auto', [NARROW]: '1 / -1'},
    marginBlockStart: {default: 0, [NARROW]: 6},
  },
  gridline: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border)'},
  nowLine: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: 'var(--fd-brand)', zIndex: 2},
  after: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, backgroundColor: 'var(--color-background-muted)'},
  drive: {
    position: 'absolute',
    top: 'calc(50% - 1px)',
    height: 2,
    backgroundColor: 'var(--t)',
    opacity: 0.55,
    transitionProperty: 'left, width',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
  },
  block: {
    position: 'absolute',
    top: {default: 11, [NARROW]: 2},
    height: 36,
    padding: 0,
    paddingInline: {default: 8, [PHONE]: 4},
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'color-mix(in srgb, var(--t) 24%, var(--color-background-surface))',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: {default: 13, [PHONE]: 11},
    fontWeight: 600,
    textAlign: 'start',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    cursor: {default: 'grab', [NARROW]: 'pointer'},
    userSelect: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
    transitionProperty: 'left, width, opacity',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
  },
  blockNow: {
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-secondary)',
    fontWeight: 400,
    cursor: 'default',
    lineHeight: '36px',
  },
  blockLate: {
    backgroundColor: 'color-mix(in srgb, var(--fd-late) 18%, var(--color-background-surface))',
    color: 'var(--fd-late)',
  },
  blockNew: {backgroundColor: 'var(--t)', color: 'var(--fd-on-tech)'},
  blockOn: {outline: '2px solid var(--color-text-primary)', outlineOffset: 1},
  verdictCell: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 'var(--spacing-3)', minHeight: 36, fontSize: 13, lineHeight: '18px', textAlign: 'end'},
  ghost: {
    position: 'fixed',
    zIndex: 50,
    top: 0,
    insetInlineStart: 0,
    pointerEvents: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingInline: 12,
    borderRadius: 10,
    backgroundColor: 'var(--fd-ink)',
    color: 'var(--fd-on-ink)',
    fontSize: 13,
    fontWeight: 600,
    boxShadow: 'var(--shadow-high)',
  },
});

const toneOf = (id: string) => ({'--t': \`var(--fd-\${id})\`}) as CSSProperties;
const across = (minutes: number) =>
  ((Math.min(AXIS_END, Math.max(AXIS_START, minutes)) - AXIS_START) / (AXIS_END - AXIS_START)) * 100;

// ============= MAP =============

const MILES_X = 14;
const MILES_Y = 6.2;

function useSize(): [(node: HTMLDivElement | null) => void, {width: number; height: number}] {
  const [size, setSize] = useState({width: 0, height: 0});
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (node == null) return;
    const observer = new ResizeObserver(entries => {
      const box = entries[0].contentRect;
      setSize({width: box.width, height: box.height});
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

type Point = [number, number];

/** Follows the streets: along, then up or down, with rounded turns. */
function streetPath(points: Point[], radius: number): string {
  const corners: Point[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const last = points[i - 1];
    const next = points[i];
    if (last[0] !== next[0] && last[1] !== next[1]) corners.push([next[0], last[1]]);
    corners.push(next);
  }
  let path = \`M\${corners[0][0]} \${corners[0][1]}\`;
  for (let i = 1; i < corners.length - 1; i++) {
    const [px, py] = corners[i - 1];
    const [x, y] = corners[i];
    const [nx, ny] = corners[i + 1];
    const inLength = Math.hypot(x - px, y - py) || 1;
    const outLength = Math.hypot(nx - x, ny - y) || 1;
    const r = Math.min(radius, inLength / 2, outLength / 2);
    path += \`L\${x - ((x - px) / inLength) * r} \${y - ((y - py) / inLength) * r}\`;
    path += \`Q\${x} \${y} \${x + ((nx - x) / outLength) * r} \${y + ((ny - y) / outLength) * r}\`;
  }
  const end = corners[corners.length - 1];
  return \`\${path}L\${end[0]} \${end[1]}\`;
}

const PLACES: {name: string; x: number; y: number}[] = [
  {name: 'Northgate', x: 4.25, y: 0.25},
  {name: 'Millbrook', x: 1.75, y: 3.75},
  {name: 'Old Town', x: 7.25, y: 2.25},
  {name: 'Foundry', x: 10.75, y: 0.75},
  {name: 'Eastfield', x: 11.25, y: 4.05},
];

function Territory({w, h}: {w: number; h: number}) {
  const X = (miles: number) => ((miles + 0.3) / (MILES_X + 0.6)) * w;
  const Y = (miles: number) => ((miles + 0.3) / (MILES_Y + 0.3)) * h;
  const at = (x: number, y: number) => \`\${X(x)} \${Y(y)}\`;
  const lanes: string[] = [];
  const avenues: string[] = [];
  for (let i = 0; i <= 28; i++) {
    const x = i / 2;
    if (i % 4 === 0) avenues.push(\`M\${at(x, -1)}V\${Y(5.6)}\`);
    else lanes.push(\`M\${at(x, (i * 7) % 3 === 0 ? 0.5 : -1)}V\${Y((i * 5) % 4 === 1 ? 4.5 : 5.6)}\`);
  }
  for (let i = 0; i <= 11; i++) {
    const y = i / 2;
    if (i % 4 === 2) avenues.push(\`M\${at(-1, y)}H\${X(15)}\`);
    else lanes.push(\`M\${at((i * 3) % 4 === 1 ? 1 : -1, y)}H\${X((i * 5) % 3 === 0 ? 13 : 15)}\`);
  }
  return (
    <g>
      <g fill="var(--fd-park)">
        <path d={\`M\${at(0.5, 0.5)}H\${X(2)}V\${Y(1.5)}H\${X(0.5)}Z\`} />
        <path d={\`M\${at(10.5, 2.5)}H\${X(12)}V\${Y(3.5)}H\${X(10.5)}Z\`} />
        <path d={\`M\${at(4.5, 4)}H\${X(5.5)}V\${Y(5)}H\${X(4.5)}Z\`} />
      </g>
      <path d={lanes.join('')} stroke="var(--fd-street)" strokeWidth="2" fill="none" />
      <path
        d={\`M\${at(6.3, -1)}C\${at(6.3, 1.4)} \${at(8.6, 1.6)} \${at(9.4, 3)}S\${at(9.4, 4.6)} \${at(9.7, 6)}\`}
        stroke="var(--fd-water)"
        strokeWidth={Math.max(10, w * 0.02)}
        fill="none"
      />
      <path
        d={\`M\${at(-1, 5.75)}C\${at(2, 5.35)} \${at(4, 5.95)} \${at(6.4, 5.6)}S\${at(10, 5.45)} \${at(12, 5.6)}S\${at(14, 5.2)} \${at(15, 5.25)}V\${Y(8)}H\${X(-1)}Z\`}
        fill="var(--fd-water)"
      />
      {/* Avenues come after the river, so they bridge it. */}
      <path d={avenues.join('')} stroke="var(--fd-avenue)" strokeWidth="6" fill="none" />
      {(['--fd-highway-edge', '--fd-highway'] as const).map((color, i) => (
        <path
          key={color}
          d={\`M\${at(-1, 4.35)}C\${at(3, 4.1)} \${at(4.2, 2.8)} \${at(7, 2.7)}S\${at(11, 2.3)} \${at(15, 0.35)}\`}
          stroke={\`var(\${color})\`}
          strokeWidth={i === 0 ? 10 : 7}
          fill="none"
        />
      ))}
      {PLACES.map(place => (
        <text key={place.name} x={X(place.x)} y={Y(place.y) + 4} textAnchor="middle" {...stylex.props(s.place)}>
          {place.name}
        </text>
      ))}
    </g>
  );
}

function TerritoryMap({routes, selected, preview, onPick}: {
  routes: Routes;
  selected: Job | undefined;
  preview: Offer | null;
  onPick: (job: Job) => void;
}) {
  const [ref, size] = useSize();
  const {width: w, height: h} = size;
  const X = (miles: number) => ((miles + 0.3) / (MILES_X + 0.6)) * w;
  const Y = (miles: number) => ((miles + 0.3) / (MILES_Y + 0.3)) * h;
  const owner = TECHS.find(tech => selected != null && routes[tech.id].includes(selected.id));
  const focusId = preview?.techId ?? owner?.id;
  const lines = TECHS.map((tech, i) => {
    const ids = preview?.techId === tech.id ? preview.ids : routes[tech.id];
    const shift = (i - 2) * 2;
    const points = [tech, ...ids.map(id => JOB.get(id)).filter(job => job != null)].map(
      (spot): Point => [X(spot.x) + shift, Y(spot.y) + shift],
    );
    return {tech, ids, points, path: points.length > 1 ? streetPath(points, 14) : ''};
  });
  const placed = new Map(lines.flatMap(line => line.ids.map((id, i): [string, [string, number]] => [id, [line.tech.id, i + 1]])));

  return (
    <div ref={ref} {...stylex.props(s.map)}>
      {w > 0 && (
        <>
          <svg role="img" aria-label="Territory map with each technician's route" {...stylex.props(s.svg)}>
            <Territory w={w} h={h} />
            {[...lines]
              .sort((a, b) => Number(a.tech.id === focusId) - Number(b.tech.id === focusId))
              .map(line => {
                const isFaded = focusId != null && line.tech.id !== focusId;
                return (
                  <g key={line.tech.id} style={toneOf(line.tech.id)} {...stylex.props(isFaded && s.routeFaded)}>
                    <path d={line.path} {...stylex.props(s.routeCase)} />
                    <path d={line.path} stroke="var(--t)" {...stylex.props(s.route)} />
                  </g>
                );
              })}
          </svg>
          {TECHS.map(tech => {
            const isFaded = focusId != null && tech.id !== focusId;
            return (
              <span
                key={tech.id}
                style={{...toneOf(tech.id), transform: \`translate(\${X(tech.x)}px, \${Y(tech.y)}px)\`}}
                {...stylex.props(s.van, isFaded && s.pinFaded)}>
                <span {...stylex.props(s.vanDot)}>
                  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                    <path d="M1 3.5h6v5H1ZM7 5h2.4L11 6.8v1.7H7Z" fill="currentColor" />
                    <circle cx="3.4" cy="9" r="1.3" fill="currentColor" />
                    <circle cx="8.8" cy="9" r="1.3" fill="currentColor" />
                  </svg>
                </span>
                <span {...stylex.props(s.vanName)}>{tech.name}</span>
              </span>
            );
          })}
          {JOBS.map(job => {
            const spot = placed.get(job.id);
            const isOpen = spot == null;
            const isOn = job === selected;
            const isFaded = !isOn && !isOpen && focusId != null && spot[0] !== focusId;
            return (
              <button
                key={job.id}
                type="button"
                aria-label={\`\${job.problem}, \${job.customer}\`}
                aria-pressed={isOn}
                onClick={() => onPick(job)}
                style={{
                  ...toneOf(isOpen ? 'priya' : spot[0]),
                  transform: \`translate(\${X(job.x)}px, \${Y(job.y)}px)\`,
                }}
                {...stylex.props(s.pin, isOpen && s.pinOpen, isFaded && s.pinFaded, isOn && s.pinOn)}>
                {isOpen ? <Icon icon={SKILLS[job.skill].icon} size="xsm" color="inherit" /> : spot[1]}
              </button>
            );
          })}
          {selected != null && (
            <span
              style={{
                transform: \`translate(\${X(selected.x)}px, \${Y(selected.y)}px) translate(\${selected.x > 11 ? 'calc(-100% - 24px)' : '24px'}, -50%)\`,
              }}
              {...stylex.props(s.tag)}>
              {selected.short}
            </span>
          )}
        </>
      )}
    </div>
  );
}

// ============= LANES =============

const HOURS = [780, 840, 900, 960, 1020, 1080, 1140];

function hurtText(offer: Offer, job: Job): string {
  if (offer.hurts != null) {
    return offer.hurts.job === job
      ? \`\${offer.hurts.late} min late\`
      : \`Makes \${offer.hurts.job.short} \${offer.hurts.late} min late\`;
  }
  return offer.overtime > 0 ? \`\${offer.overtime} min overtime\` : 'On time';
}

interface DragHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>, job: Job) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
}

function Lane({tech, stops, offer, selected, isOwner, isPreview, drag, onHover, onAssign, onPick}: {
  tech: Tech;
  stops: Stop[];
  offer: Offer | null;
  selected: Job | undefined;
  isOwner: boolean;
  isPreview: boolean;
  drag: DragHandlers;
  onHover: (id: string | null) => void;
  onAssign: (offer: Offer) => void;
  onPick: (job: Job) => void;
}) {
  const cannot = selected != null && offer == null;
  const end = endOf(tech, stops);
  return (
    <div
      data-lane={tech.id}
      role="group"
      aria-label={tech.name}
      style={toneOf(tech.id)}
      onPointerEnter={() => onHover(tech.id)}
      onPointerLeave={() => onHover(null)}
      {...stylex.props(s.lane, isPreview && s.laneOn)}>
      <span {...stylex.props(s.who, cannot && s.dim)}>
        <span aria-hidden="true" {...stylex.props(s.face)}>{tech.name[0]}</span>
        {tech.name}
      </span>
      <div {...stylex.props(s.track, cannot && s.dim)}>
        <span style={{left: \`\${across(SHIFT_END)}%\`}} {...stylex.props(s.after)} />
        {HOURS.map(hour => (
          <span key={hour} style={{left: \`\${across(hour)}%\`}} {...stylex.props(s.gridline)} />
        ))}
        {tech.freeAt - AXIS_START > 8 && (
          <span
            title={\`Busy until \${clock(tech.freeAt)}\`}
            style={{left: 0, width: \`\${across(tech.freeAt)}%\`}}
            {...stylex.props(s.block, s.blockNow)}
          />
        )}
        {stops.map(stop => (
          <span
            key={\`\${stop.job.id}-drive\`}
            style={{left: \`\${across(stop.leave)}%\`, width: \`\${across(stop.arrive) - across(stop.leave)}%\`}}
            {...stylex.props(s.drive)}
          />
        ))}
        {stops.map(stop => {
          const isNew = isPreview && stop.job === selected && !isOwner;
          const isLate = stop.late > 0;
          const isOn = stop.job === selected && !isNew;
          return (
            <button
              key={stop.job.id}
              type="button"
              aria-label={\`\${stop.job.customer}, \${clock(stop.arrive)} to \${clock(stop.end)}\${isLate ? \`, \${stop.late} minutes late\` : ''}\`}
              onClick={() => onPick(stop.job)}
              onPointerDown={event => drag.onPointerDown(event, stop.job)}
              onPointerMove={drag.onPointerMove}
              onPointerUp={drag.onPointerUp}
              style={{left: \`\${across(stop.arrive)}%\`, width: \`calc(\${across(stop.end) - across(stop.arrive)}% - 2px)\`}}
              {...stylex.props(s.block, isLate && s.blockLate, isNew && s.blockNew, isOn && s.blockOn)}>
              {stop.job.short}
            </button>
          );
        })}
        <span style={{left: \`\${across(NOW)}%\`}} {...stylex.props(s.nowLine)} />
      </div>
      <div {...stylex.props(s.verdictCell)}>
        {selected == null && <span {...stylex.props(s.note, s.num)}>Done at {clock(end)}</span>}
        {cannot && <span {...stylex.props(s.note)}>{SKILLS[selected.skill].missing}</span>}
        {selected != null && offer != null && (
          <>
            <span>
              <span {...stylex.props(s.num)} style={{fontWeight: 600}}>
                {isOwner ? 'Arrives' : 'Could arrive'} {clock(offer.arrive)}
              </span>
              <br />
              <span {...stylex.props(offer.hurts != null || offer.overtime > 0 ? s.late : s.note)}>
                {hurtText(offer, selected)}
              </span>
            </span>
            {isOwner ? (
              <span style={{width: 74, display: 'inline-flex', justifyContent: 'center'}}>
                <Icon icon={CheckIcon} size="sm" color="secondary" label="On this route" />
              </span>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                label={\`Assign to \${tech.name}\`}
                width={74}
                onClick={() => onAssign(offer)}>
                Assign
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--fd-brand)" />
      <g fill="none" stroke="var(--fd-on-brand)" strokeWidth="1.8" strokeLinecap="round">
        <path d="M14 14L20.2 7.8M21.4 11.2A8 8 0 1 1 16.8 6.6M17.6 15.6A4 4 0 1 1 12.4 10.4" />
      </g>
      <circle cx="14" cy="14" r="1.8" fill="var(--fd-on-brand)" />
    </svg>
  );
}

interface Lifted {
  job: Job;
  x: number;
  y: number;
}

export default function FieldServiceDispatchRadar() {
  const isStacked = useMediaQuery('(max-width: 1099px)');
  const [routes, setRoutes] = useState(INITIAL_ROUTES);
  const [history, setHistory] = useState<Routes[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('burst');
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [lifted, setLifted] = useState<Lifted | null>(null);
  const press = useRef<{job: Job; x: number; y: number} | null>(null);
  const didDrag = useRef(false);

  const selected = lifted?.job ?? (selectedId == null ? undefined : JOB.get(selectedId));
  const queue = JOBS.filter(job => !TECHS.some(tech => routes[tech.id].includes(job.id)));
  const owner = TECHS.find(tech => selected != null && routes[tech.id].includes(selected.id));
  const schedules = useMemo(
    () => new Map(TECHS.map(tech => [tech.id, scheduleOf(tech, routes[tech.id])])),
    [routes],
  );
  const offers = useMemo(() => {
    const list = new Map<string, Offer | null>();
    if (selected != null) {
      for (const tech of TECHS) list.set(tech.id, offerOf(tech, routes[tech.id], selected));
    }
    return list;
  }, [routes, selected]);

  const others = [...offers.values()].filter(
    (offer): offer is Offer => offer != null && offer.techId !== owner?.id,
  );
  const best = [...others].sort((a, b) => a.cost - b.cost)[0];
  const bestTech = TECHS.find(tech => tech.id === best?.techId);
  const hovered = hoverId == null ? undefined : others.find(offer => offer.techId === hoverId);
  const preview = hovered ?? (owner == null && lifted == null && hoverId == null ? best : undefined) ?? null;

  const lateStops = [...schedules.values()].flat().filter(stop => stop.late > 0);
  const ownStop = selected == null ? undefined : [...schedules.values()].flat().find(stop => stop.job === selected);

  const commit = (next: Routes) => {
    setHistory(list => [...list, routes]);
    setRoutes(next);
  };
  const assign = (offer: Offer, job: Job) => {
    const next: Routes = {};
    for (const tech of TECHS) {
      next[tech.id] = tech.id === offer.techId ? offer.ids : routes[tech.id].filter(id => id !== job.id);
    }
    commit(next);
    setHoverId(null);
    const left = queue.filter(item => item !== job);
    setSelectedId(left[0]?.id ?? null);
  };
  const takeOff = (job: Job) => {
    const next: Routes = {};
    for (const tech of TECHS) next[tech.id] = routes[tech.id].filter(id => id !== job.id);
    commit(next);
    setSelectedId(job.id);
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (last == null) return;
    setHistory(history.slice(0, -1));
    setRoutes(last);
  };
  const pick = (job: Job) => {
    // The click that ends a drag is not a selection.
    if (didDrag.current) {
      didDrag.current = false;
      return;
    }
    setSelectedId(job.id === selectedId ? null : job.id);
  };

  const laneAt = (event: ReactPointerEvent<HTMLElement>) =>
    document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-lane]')?.getAttribute('data-lane') ?? null;
  const drag: DragHandlers = {
    onPointerDown: (event, job) => {
      didDrag.current = false;
      if (event.pointerType === 'touch' || event.button !== 0 || isStacked) return;
      press.current = {job, x: event.clientX, y: event.clientY};
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: event => {
      const start = press.current;
      if (start == null) return;
      if (lifted == null && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
      setLifted({job: start.job, x: event.clientX, y: event.clientY});
      setHoverId(laneAt(event));
    },
    onPointerUp: event => {
      press.current = null;
      if (lifted == null) return;
      didDrag.current = true;
      const lane = laneAt(event);
      const offer = lane == null ? null : offers.get(lane);
      const job = lifted.job;
      setLifted(null);
      setHoverId(null);
      if (offer != null && offer.techId !== owner?.id) assign(offer, job);
      else setSelectedId(job.id);
    },
  };

  const jobsList = (
    <>
      <h2 aria-live="polite" {...stylex.props(s.verdict)}>
        {queue.length === 0 ? 'All jobs placed' : \`\${queue.length} to place\`}
        {lateStops.length > 0 && (
          <>
            , <span {...stylex.props(s.late)}>{lateStops.length} running late</span>
          </>
        )}
      </h2>
      <div {...stylex.props(s.queue)}>
        {queue.map(job => {
          const isOn = job.id === selectedId;
          const isLifted = lifted?.job === job;
          return (
            <button
              key={job.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => pick(job)}
              onPointerDown={event => drag.onPointerDown(event, job)}
              onPointerMove={drag.onPointerMove}
              onPointerUp={drag.onPointerUp}
              {...stylex.props(s.item, isOn && s.itemOn, isLifted && s.itemLifted)}>
              <span {...stylex.props(s.glyph)}>
                <Icon icon={SKILLS[job.skill].icon} size="sm" color="inherit" />
              </span>
              <span>
                <span {...stylex.props(s.itemTitle)}>{job.problem}</span>
                <span {...stylex.props(s.itemMeta)}>
                  {job.short}, {windowText(job).replace('Before', 'before')}
                </span>
              </span>
            </button>
          );
        })}
        {queue.length === 0 && (
          <div style={{padding: '40px 24px'}}>
            <EmptyState
              isCompact
              title="Nothing left to place"
              description={
                lateStops.length > 0
                  ? \`\${lateStops[0].job.short} is still \${lateStops[0].late} min late. Try another van.\`
                  : 'Every job is on a route and on time.'
              }
            />
          </div>
        )}
      </div>
    </>
  );

  const detail = selected != null && (
    <section aria-label="Selected job" {...stylex.props(s.detail)}>
      <div>
        <h3 {...stylex.props(s.detailTitle)}>{selected.problem}</h3>
        <p {...stylex.props(s.note)}>
          {selected.customer}, {selected.street}
        </p>
      </div>
      <p {...stylex.props(s.prose)}>{selected.note}</p>
      <dl {...stylex.props(s.facts)}>
        <dt {...stylex.props(s.term)}>Promised</dt>
        <dd {...stylex.props(s.value)}>{windowText(selected)}</dd>
        <dt {...stylex.props(s.term)}>Takes</dt>
        <dd {...stylex.props(s.value)}>{selected.minutes} min</dd>
        <dt {...stylex.props(s.term)}>Needs</dt>
        <dd {...stylex.props(s.value)}>{SKILLS[selected.skill].needs}</dd>
        {owner != null && ownStop != null && (
          <>
            <dt {...stylex.props(s.term)}>With</dt>
            <dd {...stylex.props(s.value)}>
              {owner.name}, arrives {clock(ownStop.arrive)}
              {ownStop.late > 0 && <span {...stylex.props(s.late)}>, {ownStop.late} min late</span>}
            </dd>
          </>
        )}
      </dl>
      {owner == null ? (
        best != null && (
          <Button
            variant="primary"
            size="lg"
            width="100%"
            label={\`Give it to \${bestTech?.name}\`}
            onClick={() => assign(best, selected)}
          />
        )
      ) : (
        <Button
          variant="secondary"
          size="lg"
          width="100%"
          label={\`Take it off \${owner.name}'s route\`}
          onClick={() => takeOff(selected)}
        />
      )}
    </section>
  );

  const map = (
    <TerritoryMap routes={routes} selected={selected} preview={preview} onPick={pick} />
  );
  const lanes = (
    <section aria-label="Routes" {...stylex.props(s.board)}>
      <div aria-hidden="true" {...stylex.props(s.axis)}>
        <span />
        <div {...stylex.props(s.hours)}>
          {HOURS.map(hour => (
            <span key={hour} style={{left: \`\${across(hour)}%\`}} {...stylex.props(s.hour)}>
              {hour / 60 - 12} PM
            </span>
          ))}
        </div>
      </div>
      {TECHS.map(tech => {
        const isPreview = preview?.techId === tech.id;
        const isOwner = owner?.id === tech.id;
        const planned = schedules.get(tech.id) ?? [];
        return (
          <Lane
            key={tech.id}
            tech={tech}
            stops={isPreview && preview != null ? preview.stops : planned}
            offer={isOwner && ownStop != null
              ? {
                  techId: tech.id,
                  ids: routes[tech.id],
                  stops: planned,
                  arrive: ownStop.arrive,
                  hurts: ownStop.late > 0 ? ownStop : undefined,
                  overtime: 0,
                  cost: 0,
                }
              : (offers.get(tech.id) ?? null)}
            selected={selected}
            isOwner={isOwner}
            isPreview={isPreview}
            drag={drag}
            onHover={id => {
              if (lifted == null && !isStacked) setHoverId(id);
            }}
            onAssign={offer => {
              if (selected != null) assign(offer, selected);
            }}
            onPick={pick}
          />
        );
      })}
    </section>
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
                Dispatch
              </Heading>
              <span {...stylex.props(s.spring)} />
              <span {...stylex.props(s.note, s.num)}>Thursday, 1:05 PM</span>
              <Button
                variant="secondary"
                size="sm"
                label="Undo"
                icon={<Icon icon={Undo2Icon} size="sm" />}
                isDisabled={history.length === 0}
                onClick={undo}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isStacked ? undefined : (
            <LayoutPanel width={332} padding={0} hasDivider isScrollable={false} label="Jobs">
              <div {...stylex.props(s.side)}>
                {jobsList}
                {detail}
              </div>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={isStacked}>
            {isStacked ? (
              <div {...stylex.props(s.main)}>
                {map}
                <div {...stylex.props(s.side)}>{jobsList}</div>
                {detail}
                {lanes}
              </div>
            ) : (
              <div {...stylex.props(s.main)}>
                {map}
                {lanes}
              </div>
            )}
          </LayoutContent>
        }
      />
      {lifted != null && (
        <div
          style={{transform: \`translate(\${lifted.x + 12}px, \${lifted.y - 18}px)\`}}
          {...stylex.props(s.ghost)}>
          <Icon icon={SKILLS[lifted.job.skill].icon} size="sm" color="inherit" />
          {lifted.job.short}
        </div>
      )}
    </div>
  );
}
`;export{e as default};