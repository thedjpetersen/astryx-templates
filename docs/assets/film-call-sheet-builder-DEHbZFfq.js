var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Call Sheet Builder: the page every crew member reads the night before.
 *
 * Frame: LayoutHeader 52 (film, shoot day, undo, Send) | LayoutContent, one
 * scrolling sheet (crew call, sun and weather strip, scenes, cast calls, crew
 * notes) | LayoutPanel end 324 (what still needs fixing, totals, who gets it).
 *
 * Nothing on the sheet is typed twice. Scene order and lengths set the clock;
 * company moves and lunch are placed from them; pickups, makeup, wrap, rest
 * and daylight all follow. The strip and the scene table share that one clock.
 * Notes tied to a scene go wherever the scene goes.
 *
 * When something breaks a rule, the panel tries every scene on every other
 * open day and offers the single move that fixes the most.
 *
 * Responsive contract:
 * - >=1100px: sheet with the side panel.
 * - 700 to 1099px: the panel's contents sit under the crew call.
 * - <700px: table rows become two-line rows, the strip keeps the full day.
 *
 * Color policy: the sky is picture and stays as painted. Scene colors follow
 * the strip board convention (white day interior, yellow day exterior, blue
 * night interior) as paired light and dark values on the root.
 *
 * Fixture policy: fixed July 2026 dates, forecast and sun times. No clocks,
 * no randomness, no network.
 */

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  GripVerticalIcon,
  MinusIcon,
  PlusIcon,
  SendIcon,
  TriangleAlertIcon,
  TruckIcon,
  Undo2Icon,
  UtensilsIcon,
} from 'lucide-react';

// ============= THE SHOOT =============
// Clock values are minutes after midnight.

const at = (h: number, m = 0) => h * 60 + m;

type SceneLook = 'dayIn' | 'dayOut' | 'nightIn';
const LOOKS: Record<SceneLook, string> = {
  dayIn: 'Day, interior',
  dayOut: 'Day, exterior',
  nightIn: 'Night, interior',
};

interface Scene {
  id: string;
  look: SceneLook;
  set: string;
  story: string;
  place: string;
  cast: number[];
  /** Script pages are counted in eighths. */
  eighths: number;
  minutes: number;
}

const SCENES: Scene[] = [
  {id: '42', look: 'dayIn', set: 'Harrow kitchen', story: 'Ray burns the letter. June catches him at the sink.', place: 'Stage 3', cast: [1, 2], eighths: 10, minutes: 90},
  {id: '43', look: 'dayIn', set: 'Harrow kitchen', story: 'Tess brings the county paperwork. Breakfast goes cold.', place: 'Stage 3', cast: [1, 2, 6], eighths: 4, minutes: 60},
  {id: '24', look: 'dayOut', set: 'Farmyard', story: 'Cole walks the fence line with Ray. The dog finds the culvert.', place: 'Millbrook Farm', cast: [1, 5], eighths: 12, minutes: 180},
  {id: '47', look: 'nightIn', set: 'Upstairs hall', story: 'June listens at the study door. The floorboard gives her away.', place: 'Stage 3', cast: [2], eighths: 6, minutes: 90},
  {id: '51', look: 'nightIn', set: 'Study', story: 'Vernon names his price. June sees the ledger.', place: 'Stage 3', cast: [1, 2, 7], eighths: 9, minutes: 105},
  {id: '52', look: 'nightIn', set: 'Study', story: 'Ray signs. Vernon leaves the pen behind.', place: 'Stage 3', cast: [1, 7], eighths: 5, minutes: 60},
  {id: '25', look: 'dayOut', set: 'Orchard fence', story: 'Cole photographs the cut wire.', place: 'Millbrook Farm', cast: [1, 5], eighths: 17, minutes: 165},
  {id: '26', look: 'dayOut', set: 'Barn, outside', story: 'Tess shows them the empty stalls. Cole finds the second padlock.', place: 'Millbrook Farm', cast: [1, 5, 6], eighths: 11, minutes: 150},
  {id: '28', look: 'dayIn', set: 'Tack room', story: 'Cole and Tess compare dates. The feed receipts do not add up.', place: 'Millbrook Farm', cast: [5, 6], eighths: 8, minutes: 90},
  {id: '31', look: 'dayOut', set: 'Ridge overlook', story: 'Ray and June watch the fog lift off the valley.', place: 'Ridge Road', cast: [1, 2], eighths: 10, minutes: 105},
  {id: '33', look: 'dayOut', set: 'Ray\\u2019s truck, driving', story: 'The argument. June makes him pull over.', place: 'Ridge Road', cast: [1, 2], eighths: 16, minutes: 150},
  {id: '34', look: 'dayOut', set: 'Roadside', story: 'June walks. Ray lets her.', place: 'Ridge Road', cast: [1, 2], eighths: 9, minutes: 90},
];

interface Performer {
  number: number;
  role: string;
  name: string;
  makeup: number;
  drive: number;
}
const CAST: Performer[] = [
  {number: 1, role: 'Ray Harrow', name: 'Owen Tarrant', makeup: 45, drive: 30},
  {number: 2, role: 'June Harrow', name: 'Mirela Costin', makeup: 75, drive: 25},
  {number: 5, role: 'Deputy Cole', name: 'Dev Okafor', makeup: 30, drive: 40},
  {number: 6, role: 'Tess', name: 'Hana Whitlock', makeup: 60, drive: 30},
  {number: 7, role: 'Vernon Pike', name: 'Paul Renner', makeup: 45, drive: 35},
];

interface Day {
  number: number;
  weekday: string;
  date: string;
  sunrise: number;
  sunset: number;
  hardOut: number;
  park: string;
  hospital: string;
  sky: string;
  /** Every two hours from 5 AM. */
  temps: number[];
  /** Rain windows as start, end and chance. */
  rain: Array<[number, number, number]>;
}
const DAYS: Day[] = [
  {
    number: 14, weekday: 'Wednesday', date: 'July 15', sunrise: at(5, 36), sunset: at(20, 29), hardOut: at(19),
    park: 'Halden Studios, gate C', hospital: 'St. Brannock, 12 min', sky: 'Storm at midday, then clearing',
    temps: [59, 64, 71, 76, 70, 72, 74, 69, 63], rain: [[at(12), at(15), 80]],
  },
  {
    number: 15, weekday: 'Thursday', date: 'July 16', sunrise: at(5, 37), sunset: at(20, 28), hardOut: at(19),
    park: 'Lower field, Millbrook Farm', hospital: 'Millbrook Clinic, 9 min', sky: 'Clear and dry',
    temps: [56, 62, 70, 77, 81, 82, 80, 74, 66], rain: [],
  },
  {
    number: 16, weekday: 'Friday', date: 'July 17', sunrise: at(5, 38), sunset: at(20, 28), hardOut: at(18),
    park: 'Ridge Road turnout', hospital: 'St. Brannock, 26 min', sky: 'Fog early, light rain at night',
    temps: [55, 60, 68, 74, 78, 78, 75, 70, 64], rain: [[at(19), at(21), 40]],
  },
];

type Dept = 'Camera' | 'Grip and electric' | 'Props' | 'Wardrobe' | 'Transport' | 'Animals' | 'Everyone';
const DEPTS: Dept[] = ['Everyone', 'Animals', 'Camera', 'Grip and electric', 'Props', 'Transport', 'Wardrobe'];

interface Note {
  id: string;
  dept: Dept;
  text: string;
  isSafety: boolean;
  isSigned: boolean;
  scene?: string;
  day?: number;
}

const NOTES: Note[] = [
  {id: 'n1', dept: 'Everyone', text: 'Lightning within 8 miles stops work for 30 minutes. Shelter in the stone barn, not the trucks.', isSafety: true, isSigned: false, scene: '24'},
  {id: 'n2', dept: 'Animals', text: 'Two horses and a working dog in the yard. No running, no radios on speaker. Cass Ivey is handling.', isSafety: true, isSigned: true, scene: '24'},
  {id: 'n3', dept: 'Props', text: 'Real flame at the sink. Fire watch stands by the door with an extinguisher.', isSafety: true, isSigned: true, scene: '42'},
  {id: 'n4', dept: 'Grip and electric', text: 'Haze in the study. Masks at camera, doors open between setups.', isSafety: true, isSigned: true, scene: '51'},
  {id: 'n5', dept: 'Wardrobe', text: 'June\\u2019s left cuff is wet from scene 42. Match it.', isSafety: false, isSigned: false, scene: '43'},
  {id: 'n6', dept: 'Transport', text: 'The farm track is one lane. Radio before you drive in.', isSafety: false, isSigned: false, day: 15},
  {id: 'n7', dept: 'Camera', text: 'Long lens day. Batteries on the truck by 6:30 AM.', isSafety: false, isSigned: false, scene: '25'},
  {id: 'n8', dept: 'Transport', text: 'Truck rides on a trailer with the road closed at both ends. Harness on for anyone on the bed.', isSafety: true, isSigned: true, scene: '33'},
];

/** The order colors change in as a sent sheet is revised. */
const REVISIONS = ['White', 'Blue', 'Pink', 'Yellow', 'Green'];

interface Board {
  /** Scene ids by day, in shooting order. */
  order: Record<number, string[]>;
  calls: Record<number, number>;
  minutes: Record<string, number>;
  notes: Note[];
}
const FIRST_BOARD: Board = {
  order: {14: ['42', '43', '24', '47', '51', '52'], 15: ['25', '26', '28'], 16: ['31', '33', '34']},
  calls: {14: at(7), 15: at(7), 16: at(6, 30)},
  minutes: Object.fromEntries(SCENES.map(s => [s.id, s.minutes])),
  notes: NOTES,
};
const sceneOf = (id: string) => SCENES.find(s => s.id === id) as Scene;
const dayOf = (n: number) => DAYS.find(d => d.number === n) as Day;

// ============= WORKING OUT THE DAY =============

const SETUP = 30;
const MOVE = 45;
const LUNCH = 60;
/** Lunch has to start within six hours of crew call. */
const LUNCH_BY = 360;
const LUNCH_FROM = 240;
const REST = 720;

type Row =
  | {kind: 'scene'; key: string; start: number; end: number; scene: Scene}
  | {kind: 'move'; key: string; start: number; end: number; to: string}
  | {kind: 'lunch'; key: string; start: number; end: number; late: number};

interface Plan {
  call: number;
  rows: Row[];
  wrap: number;
  eighths: number;
  places: string[];
}

function planDay(board: Board, n: number): Plan {
  const call = board.calls[n];
  const scenes = board.order[n].map(sceneOf);
  // Lunch goes in the last break inside the six hour limit, or the first
  // break after it when no break falls inside.
  let clock = call + SETUP;
  let lunchAfter = -1;
  scenes.forEach((sc, i) => {
    if (i > 0 && scenes[i - 1].place !== sc.place) clock += MOVE;
    clock += board.minutes[sc.id];
    const since = clock - call;
    const isLast = i === scenes.length - 1;
    if (isLast || since < LUNCH_FROM) return;
    if (since <= LUNCH_BY || lunchAfter === -1) lunchAfter = i;
  });
  const rows: Row[] = [];
  clock = call + SETUP;
  scenes.forEach((sc, i) => {
    if (i > 0 && scenes[i - 1].place !== sc.place) {
      rows.push({kind: 'move', key: \`move-\${sc.id}\`, start: clock, end: clock + MOVE, to: sc.place});
      clock += MOVE;
    }
    const end = clock + board.minutes[sc.id];
    rows.push({kind: 'scene', key: sc.id, start: clock, end, scene: sc});
    clock = end;
    if (i === lunchAfter) {
      rows.push({kind: 'lunch', key: 'lunch', start: clock, end: clock + LUNCH, late: Math.max(0, clock - call - LUNCH_BY)});
      clock += LUNCH;
    }
  });
  return {
    call,
    rows,
    wrap: clock,
    eighths: scenes.reduce((t, sc) => t + sc.eighths, 0),
    places: [...new Set(scenes.map(sc => sc.place))],
  };
}

const notesFor = (board: Board, n: number) =>
  board.notes.filter(note => note.day === n || (note.scene != null && board.order[n].includes(note.scene)));

interface Check {
  id: string;
  isOk: boolean;
  text: string;
}

function clock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return \`\${h % 12 === 0 ? 12 : h % 12}:\${String(m % 60).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
}
function span(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return \`\${m} min\`;
  return m === 0 ? \`\${h} h\` : \`\${h} h \${m} min\`;
}
function pages(eighths: number): string {
  const whole = Math.floor(eighths / 8);
  const rest = eighths % 8;
  if (rest === 0) return String(whole);
  return whole === 0 ? \`\${rest}/8\` : \`\${whole} \${rest}/8\`;
}

function checkDay(board: Board, n: number): Check[] {
  const day = dayOf(n);
  const plan = planDay(board, n);
  if (plan.rows.length === 0) return [];
  const checks: Check[] = [];
  const over = plan.wrap - day.hardOut;
  checks.push({
    id: 'wrap',
    isOk: over <= 0,
    text: over > 0 ? \`Wraps \${span(over)} past the \${clock(day.hardOut)} hard out\` : \`Wraps \${clock(plan.wrap)}, before the hard out\`,
  });
  const lunch = plan.rows.find(r => r.kind === 'lunch');
  checks.push({
    id: 'lunch',
    isOk: lunch == null || lunch.late === 0,
    text: lunch == null ? 'Short day, no lunch break needed' : lunch.late > 0 ? \`Lunch starts \${span(lunch.late)} too late\` : \`Lunch at \${clock(lunch.start)}, inside six hours\`,
  });
  const nextCall = board.calls[n + 1];
  if (nextCall != null) {
    const rest = nextCall + 1440 - plan.wrap;
    checks.push({
      id: 'rest',
      isOk: rest >= REST,
      text: rest >= REST ? \`\${span(rest)} of rest before \${dayOf(n + 1).weekday}\` : \`Only \${span(rest)} of rest before \${dayOf(n + 1).weekday}\\u2019s call\`,
    });
  }
  const wet: string[] = [];
  const dark: string[] = [];
  for (const r of plan.rows) {
    if (r.kind !== 'scene' || r.scene.look !== 'dayOut') continue;
    if (day.rain.some(([a, b, chance]) => chance >= 50 && r.start < b && r.end > a)) wet.push(r.scene.id);
    if (r.end > day.sunset || r.start < day.sunrise) dark.push(r.scene.id);
  }
  checks.push({
    id: 'sky',
    isOk: wet.length + dark.length === 0,
    text:
      wet.length > 0
        ? \`Rain falls on scene \${wet.join(' and ')}\`
        : dark.length > 0
          ? \`Scene \${dark.join(' and ')} runs out of daylight\`
          : 'Exteriors are dry and in daylight',
  });
  const open = notesFor(board, n).filter(note => note.isSafety && !note.isSigned).length;
  checks.push({
    id: 'safety',
    isOk: open === 0,
    text: open === 0 ? 'Every safety note is signed off' : \`\${open} safety \${open === 1 ? 'note needs' : 'notes need'} sign-off\`,
  });
  return checks;
}

function moveScene(board: Board, id: string, to: number, index?: number): Board {
  const order = Object.fromEntries(Object.entries(board.order).map(([n, ids]) => [n, ids.filter(x => x !== id)])) as Board['order'];
  const list = order[to];
  const i = index ?? list.length;
  order[to] = [...list.slice(0, i), id, ...list.slice(i)];
  return {...board, order};
}

interface Suggestion {
  scene: string;
  to: number;
  fixes: number;
}

/** Tries every scene on every other open day and keeps the best single move. */
function bestMove(board: Board, n: number, locked: number[]): Suggestion | null {
  const bad = (b: Board, d: number) => checkDay(b, d).filter(c => !c.isOk && c.id !== 'safety').length;
  const before = bad(board, n);
  let best: Suggestion | null = null;
  if (before === 0) return null;
  for (const id of board.order[n]) {
    for (const d of DAYS) {
      if (d.number === n || locked.includes(d.number)) continue;
      const next = moveScene(board, id, d.number);
      const harm = bad(next, d.number) - bad(board, d.number);
      const isSamePlace = board.order[d.number].some(x => sceneOf(x).place === sceneOf(id).place);
      if (harm > 0 || !isSamePlace) continue;
      const fixes = before - bad(next, n);
      if (fixes > (best?.fixes ?? 0)) best = {scene: id, to: d.number, fixes};
    }
  }
  return best;
}

interface CastCall {
  who: Performer;
  pickup: number;
  makeup: number;
  onSet: number;
  done: number;
  scenes: string[];
}
function castCalls(plan: Plan): CastCall[] {
  return CAST.flatMap(who => {
    const mine = plan.rows.filter(r => r.kind === 'scene' && r.scene.cast.includes(who.number));
    if (mine.length === 0) return [];
    const onSet = mine[0].start;
    const makeup = onSet - who.makeup;
    return [{who, onSet, makeup, pickup: makeup - who.drive, done: mine[mine.length - 1].end, scenes: mine.map(r => r.key)}];
  }).sort((a, b) => a.pickup - b.pickup);
}

// ============= STYLES =============

const COLORS = {
  '--cs-brand': 'light-dark(#0f6b66, #6fd6c8)',
  '--cs-dayin': 'light-dark(#ffffff, #d9d4c7)',
  '--cs-dayin-ink': 'light-dark(#2b2618, #211d12)',
  '--cs-dayout': 'light-dark(#ffd84d, #e2b92f)',
  '--cs-dayout-ink': 'light-dark(#3a2c00, #231a00)',
  '--cs-nightin': 'light-dark(#2f62c9, #86aef5)',
  '--cs-nightin-ink': 'light-dark(#ffffff, #0b1a3a)',
  '--cs-lane': 'light-dark(#e6ebf1, #14171a)',
  '--cs-bad': 'light-dark(#c02a1c, #ff8d7d)',
  '--cs-hatch': 'light-dark(rgba(192,42,28,.2), rgba(255,141,125,.24))',
  '--cs-warn': 'light-dark(#8a5300, #f5c05a)',
  '--cs-warn-fill': 'light-dark(#fff3d6, #33270f)',
  '--cs-good': 'light-dark(#17703a, #6fd193)',
} as CSSProperties;

const NARROW = '@media (max-width: 699px)';
const MID = '@media (max-width: 1099px)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 16},
  mark: {width: 26, height: 26, flexShrink: 0},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  nowrap: {whiteSpace: 'nowrap'},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},
  gap: {flex: 1},
  num: {fontVariantNumeric: 'tabular-nums'},
  bad: {color: 'var(--cs-bad)'},

  sheet: {
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 30, [NARROW]: 26},
    maxWidth: 1120,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16},
    paddingBlock: {default: '22px 48px', [NARROW]: '18px 40px'},
  },

  // ---- top of the sheet ----
  top: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    alignItems: 'end',
    columnGap: 40,
    rowGap: 16,
  },
  callLabel: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  callRow: {display: 'flex', alignItems: 'center', gap: 6},
  callTime: {
    margin: 0,
    marginInlineEnd: 8,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 60, [NARROW]: 52},
    lineHeight: 1.08,
    fontWeight: 700,
    letterSpacing: '-0.035em',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  callHalf: {fontSize: '0.45em', letterSpacing: '-0.01em', fontWeight: 600, marginInlineStart: 6},
  facts: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))'},
    columnGap: 24,
    rowGap: 12,
    margin: 0,
    paddingBlockEnd: 6,
    fontSize: 14,
    lineHeight: '20px',
  },
  factValue: {margin: 0},

  // ---- strip ----
  strip: {position: 'relative', borderRadius: 12, overflow: 'hidden', touchAction: 'pan-y', boxShadow: '0 0 0 1px var(--color-border)'},
  sky: {display: 'block', width: '100%', height: 124},
  skyText: {position: 'absolute', color: '#ffffff', fontSize: 12, lineHeight: '16px', fontWeight: 500, whiteSpace: 'nowrap', textShadow: '0 1px 5px rgba(12,22,48,.6)', pointerEvents: 'none'},
  readout: {insetBlockStart: 8, transform: 'translateX(-50%)', paddingInline: 9, paddingBlock: 2, borderRadius: 10, backgroundColor: 'rgba(16,28,54,.62)', textShadow: 'none', fontVariantNumeric: 'tabular-nums'},
  temps: {position: 'relative', height: 28, backgroundColor: 'var(--color-background-surface)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  temp: {position: 'absolute', insetBlockStart: 5, transform: 'translateX(-50%)', fontSize: 12, lineHeight: '18px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  hour: {color: 'var(--color-text-secondary)', marginInlineEnd: 4},
  lane: {position: 'relative', isolation: 'isolate', height: 58, backgroundColor: 'var(--cs-lane)'},
  block: {
    position: 'absolute',
    insetBlock: 7,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingInlineStart: 7,
    paddingInlineEnd: 2,
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 6,
    overflow: 'hidden',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    textAlign: 'start',
    cursor: 'pointer',
    boxShadow: 'inset 0 0 0 1px rgba(20,24,40,.16)',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
    transitionProperty: 'left, width',
    transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  blockOn: {zIndex: 1, boxShadow: '0 0 0 2px var(--color-text-primary), inset 0 0 0 1.5px var(--cs-lane)'},
  blockId: {fontWeight: 700, fontSize: 13, fontVariantNumeric: 'tabular-nums'},
  blockSet: {maxWidth: '100%', letterSpacing: '-0.015em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  between: {position: 'absolute', insetBlock: 7, display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)', overflow: 'hidden', borderRadius: 6},
  betweenBad: {color: 'var(--cs-bad)', backgroundColor: 'var(--cs-hatch)'},
  over: {
    position: 'absolute',
    insetBlock: 0,
    backgroundImage: 'repeating-linear-gradient(135deg, var(--cs-hatch) 0 5px, transparent 5px 10px)',
    pointerEvents: 'none',
  },
  overCalm: {backgroundImage: 'repeating-linear-gradient(135deg, var(--color-border) 0 5px, transparent 5px 10px)'},
  limit: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-secondary)', pointerEvents: 'none'},
  limitOver: {backgroundColor: 'var(--cs-bad)'},
  now: {position: 'absolute', insetBlock: 0, width: 1.5, backgroundColor: '#ffffff', opacity: 0.85, pointerEvents: 'none'},

  dayin: {backgroundColor: 'var(--cs-dayin)', color: 'var(--cs-dayin-ink)'},
  dayout: {backgroundColor: 'var(--cs-dayout)', color: 'var(--cs-dayout-ink)'},
  nightin: {backgroundColor: 'var(--cs-nightin)', color: 'var(--cs-nightin-ink)'},

  // ---- tables ----
  sectionHead: {display: 'flex', alignItems: 'baseline', gap: 10, marginBlockEnd: 8},
  h2: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  table: {
    borderRadius: 12,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border)',
    overflow: 'hidden',
  },
  row: {
    display: 'grid',
    alignItems: 'center',
    columnGap: 14,
    boxSizing: 'border-box',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  first: {borderBlockStartWidth: 0},
  sceneRow: {
    gridTemplateColumns: {default: '20px 74px 44px minmax(0, 1fr) 92px 52px 118px 32px', [NARROW]: '44px minmax(0, 1fr) 32px'},
    minHeight: 64,
    paddingInline: {default: '8px 10px', [NARROW]: 12},
    paddingBlock: {default: 8, [NARROW]: 12},
    rowGap: {default: 0, [NARROW]: 4},
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
  },
  rowOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  dragging: {opacity: 0.45},
  grip: {display: {default: 'grid', [NARROW]: 'none'}, placeItems: 'center', color: 'var(--color-text-secondary)', cursor: 'grab'},
  start: {fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', gridColumn: {default: 'auto', [NARROW]: '2'}, gridRow: {default: 'auto', [NARROW]: '1'}},
  what: {minWidth: 0, gridColumn: {default: 'auto', [NARROW]: '2 / 4'}, gridRow: {default: 'auto', [NARROW]: '2'}},
  tab: {gridColumn: {default: 'auto', [NARROW]: '1'}, gridRow: {default: 'auto', [NARROW]: '1 / 3'}, alignSelf: {default: 'center', [NARROW]: 'start'}, display: 'grid', placeItems: 'center', height: 30, borderRadius: 6, fontWeight: 700, fontVariantNumeric: 'tabular-nums', boxShadow: 'inset 0 0 0 1px rgba(20,24,40,.18)'},
  set: {fontWeight: 600},
  story: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  look: {marginInlineStart: 8},
  people: {display: 'flex', gap: 3, gridColumn: {default: 'auto', [NARROW]: '2'}, gridRow: {default: 'auto', [NARROW]: '3'}, marginBlockStart: {default: 0, [NARROW]: 4}},
  person: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    borderRadius: '50%',
    fontSize: 12,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'var(--color-background-muted)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  pages: {fontVariantNumeric: 'tabular-nums', textAlign: {default: 'end', [NARROW]: 'start'}, whiteSpace: 'nowrap', display: {default: 'block', [NARROW]: 'none'}},
  length: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gridColumn: {default: 'auto', [NARROW]: '2 / 4'}, gridRow: {default: 'auto', [NARROW]: '3'}, justifySelf: 'end', marginBlockStart: {default: 0, [NARROW]: 4}},
  lengthValue: {minWidth: 58, textAlign: 'center', fontSize: 13, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  break: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    minHeight: 36,
    paddingBlock: 7,
    boxSizing: 'border-box',
    paddingInlineStart: {default: 42, [NARROW]: 12},
    paddingInlineEnd: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-muted)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  breakTime: {width: 74, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  breakIcon: {order: {default: 0, [NARROW]: -1}, display: 'grid', placeItems: 'center', width: 44},

  castRow: {
    gridTemplateColumns: {default: '30px minmax(0, 1.5fr) repeat(4, minmax(76px, .72fr)) minmax(0, 1fr)', [NARROW]: '30px repeat(3, minmax(0, 1fr))'},
    minHeight: 54,
    paddingInline: {default: 14, [NARROW]: 12},
    paddingBlock: {default: 7, [NARROW]: 11},
    rowGap: {default: 0, [NARROW]: 6},
  },
  castHead: {minHeight: 34, paddingBlock: 0, color: 'var(--color-text-secondary)', fontSize: 13, display: {default: 'grid', [NARROW]: 'none'}},
  castName: {minWidth: 0, gridColumn: {default: 'auto', [NARROW]: '2 / 5'}},
  castTime: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', gridRow: {default: 'auto', [NARROW]: '2'}},
  third: {gridColumn: {default: 'auto', [NARROW]: '3'}},
  fourth: {gridColumn: {default: 'auto', [NARROW]: '4'}},
  castOnSet: {fontWeight: 600},
  hidePhone: {display: {default: 'block', [NARROW]: 'none'}},
  phoneLabel: {display: {default: 'none', [NARROW]: 'block'}, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', fontWeight: 400},
  castPad: {gridColumn: {default: 'auto', [NARROW]: '2'}},

  noteRow: {
    gridTemplateColumns: {default: '34px 142px minmax(0, 1fr) auto', [NARROW]: '34px minmax(0, 1fr)'},
    minHeight: 54,
    paddingInline: {default: 14, [NARROW]: 12},
    paddingBlock: 10,
    rowGap: 4,
  },
  noteText: {gridColumn: {default: 'auto', [NARROW]: '2'}, textWrap: 'pretty'},
  noteSign: {gridColumn: {default: 'auto', [NARROW]: '2'}},
  noteForm: {
    display: 'grid',
    gridTemplateColumns: {default: '176px minmax(0, 1fr) auto auto', [NARROW]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-muted)',
  },
  formWide: {gridColumn: {default: 'auto', [NARROW]: '1 / 3'}},

  // ---- panel ----
  side: {display: 'flex', flexDirection: 'column', gap: 22, padding: {default: 18, [MID]: 0}},
  offer: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 12, backgroundColor: 'var(--cs-warn-fill)', fontSize: 14, lineHeight: '20px'},
  offerTitle: {fontWeight: 600, margin: 0, textWrap: 'balance'},
  checks: {display: 'flex', flexDirection: 'column', gap: 10, margin: 0, padding: 0, listStyle: 'none', fontSize: 14, lineHeight: '20px'},
  check: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', columnGap: 8},
  checkIcon: {display: 'grid', placeItems: 'center', height: 20},
  checkText: {textWrap: 'balance'},
  good: {color: 'var(--cs-good)'},
  warn: {color: 'var(--cs-warn)'},
  totals: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [MID]: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))'}, gap: 14, margin: 0},
  total: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  small: {fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  others: {display: 'flex', flexDirection: 'column', gap: 2, marginInline: -8},
  other: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    paddingInline: 8,
    paddingBlock: 7,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },

  // ---- send ----
  send: {display: 'flex', flexDirection: 'column', gap: 16, paddingInline: 16, paddingBlock: '14px 6px'},
  message: {padding: 14, borderRadius: '14px 14px 14px 4px', backgroundColor: 'var(--color-background-muted)', fontSize: 14, lineHeight: '21px', textWrap: 'pretty'},
  sendEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const LOOK_STYLE = {dayIn: s.dayin, dayOut: s.dayout, nightIn: s.nightin};

// ============= SUN, WEATHER AND THE DAY =============

const FROM = at(5);
const TO = at(21);
const SKY = 124;

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#12383d" />
      <path d="M4 15.5c2.5-6 4.6-8 6.4-5.4s3.4 3.8 5.4-.6S20 5 22 8.5v3c-2-2.4-3.8-1.6-5.6 2.2s-4.6 4.4-6.6 1.4-3.5-1.4-5.8 3.2z" fill="#6fe0c6" />
      <path d="M4 20.5l5-3.6 4 2 4.4-3.4 4.6 5z" fill="#f4e9d2" />
    </svg>
  );
}

/** Height of the sun above the hills at a time of day, 0 to 1. */
const sunHeight = (day: Day, t: number) => Math.sin(((t - day.sunrise) / (day.sunset - day.sunrise)) * Math.PI);
const sunY = (day: Day, t: number) => 98 - sunHeight(day, t) * 66;

function Sky({day, width, time}: {day: Day; width: number; time: number}) {
  const x = (t: number) => ((t - FROM) / (TO - FROM)) * width;
  const stop = (t: number) => \`\${((t - FROM) / (TO - FROM)) * 100}%\`;
  const hill = (base: number, tall: number, seed: number) => {
    let d = \`M0 \${SKY}\`;
    for (let i = 0; i <= width + 12; i += 12) d += \`L\${i} \${(base - tall * (0.5 + 0.5 * Math.sin(i / 97 + seed) * Math.sin(i / 41 + seed * 2.3))).toFixed(1)}\`;
    return \`\${d}L\${width + 12} \${SKY}Z\`;
  };
  let arc = '';
  for (let t = day.sunrise; t <= day.sunset; t += 15) arc += \`\${arc === '' ? 'M' : 'L'}\${x(t).toFixed(1)} \${sunY(day, t).toFixed(1)}\`;
  const isUp = time > day.sunrise && time < day.sunset;
  const isWet = day.rain.some(([a, b]) => time >= a && time < b);
  return (
    <svg width={width} height={SKY} viewBox={\`0 0 \${width} \${SKY}\`} aria-hidden="true" {...stylex.props(s.sky)}>
      <defs>
        <linearGradient id="cs-day">
          <stop offset="0" stopColor="#243358" />
          <stop offset={stop(day.sunrise)} stopColor="#c0788a" />
          <stop offset={stop(day.sunrise + 60)} stopColor="#efb48a" />
          <stop offset={stop(day.sunrise + 160)} stopColor="#7db6dc" />
          <stop offset={stop(day.sunset - 190)} stopColor="#7cb1d8" />
          <stop offset={stop(day.sunset - 70)} stopColor="#efb37c" />
          <stop offset={stop(day.sunset)} stopColor="#b9667f" />
          <stop offset="1" stopColor="#2a3866" />
        </linearGradient>
        <linearGradient id="cs-depth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c3f78" stopOpacity="0.42" />
          <stop offset="0.75" stopColor="#ffffff" stopOpacity="0.16" />
        </linearGradient>
        <radialGradient id="cs-glow">
          <stop offset="0" stopColor="#fff6d8" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#ffe9a8" stopOpacity="0.4" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cs-storm">
          <stop offset="0" stopColor="#33445f" stopOpacity="0" />
          <stop offset="0.16" stopColor="#33445f" stopOpacity="0.2" />
          <stop offset="0.36" stopColor="#33445f" stopOpacity="0.72" />
          <stop offset="0.64" stopColor="#33445f" stopOpacity="0.72" />
          <stop offset="0.84" stopColor="#33445f" stopOpacity="0.2" />
          <stop offset="1" stopColor="#33445f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={width} height={SKY} fill="url(#cs-day)" />
      <rect width={width} height={SKY} fill="url(#cs-depth)" />
      <path d={arc} fill="none" stroke="#fff" strokeOpacity="0.62" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />
      {isUp && (
        <g transform={\`translate(\${x(time)} \${sunY(day, time)})\`} opacity={isWet ? 0.5 : 1}>
          <circle r="40" fill="url(#cs-glow)" />
          <circle r="10" fill="#fffaf0" />
        </g>
      )}
      <path d={hill(104, 20, 1.2)} fill="#48688f" opacity="0.7" />
      <path d={hill(114, 18, 4.1)} fill="#28425f" />
      {day.rain.map(([a, b, chance]) => {
        const left = x(a);
        const wide = x(b) - x(a);
        const count = Math.max(3, Math.round(wide / 24));
        const soft = Math.min(70, wide * 0.4);
        const drops = Math.floor(wide / 9);
        return (
          <g key={a} opacity={chance >= 50 ? 1 : 0.55}>
            <rect x={left - soft} width={wide + soft * 2} height={SKY} fill="url(#cs-storm)" />
            <path
              d={Array.from({length: drops}, (_, i) => \`M\${(left + 12 + (i * (wide - 16)) / drops).toFixed(1)} \${66 + ((i * 37) % 24)}l-4 13\`).join('')}
              stroke="#cfe2f4"
              strokeOpacity="0.72"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <g fill="#dbe4ee">
              {Array.from({length: count}, (_, i) => (
                <circle key={i} cx={left + 14 + (i * (wide - 28)) / (count - 1)} cy={56 - (i % 2) * 6} r={11 + ((i * 7) % 5)} />
              ))}
              <rect x={left + 4} y="52" width={Math.max(0, wide - 8)} height="15" rx="7.5" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function DayStrip({day, plan, picked, onPick}: {day: Day; plan: Plan; picked: string | null; onPick: (id: string) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (el == null) return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    setWidth(el.clientWidth);
    return () => watch.disconnect();
  }, []);
  const x = (t: number) => ((t - FROM) / (TO - FROM)) * width;
  const chosen = plan.rows.find(r => r.key === picked);
  const time = hover ?? (chosen != null ? Math.round((chosen.start + chosen.end) / 10) * 5 : at(12));
  const step = width < 560 ? 4 : 2;
  const over = plan.wrap > day.hardOut;
  const near = Math.min(day.temps.length - 1, Math.max(0, Math.round((time - FROM) / 120)));
  const rain = day.rain.find(([a, b]) => time >= a && time < b);
  const track = (e: ReactPointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(FROM + Math.round((((e.clientX - r.left) / r.width) * (TO - FROM)) / 5) * 5);
  };
  return (
    <div ref={box} {...stylex.props(s.strip)}>
      <div role="img" aria-label={\`\${day.sky}. Sunrise \${clock(day.sunrise)}, sunset \${clock(day.sunset)}.\`} onPointerMove={track} onPointerDown={track} onPointerLeave={() => setHover(null)} style={{position: 'relative'}}>
        <Sky day={day} width={width} time={time} />
        <span {...stylex.props(s.skyText)} style={{left: 12, bottom: 8}}>Sunrise {clock(day.sunrise)}</span>
        <span {...stylex.props(s.skyText)} style={{right: 12, bottom: 8}}>Sunset {clock(day.sunset)}</span>
        {hover != null && <span {...stylex.props(s.now)} style={{left: x(time)}} />}
        <span {...stylex.props(s.skyText, s.readout)} style={{left: Math.min(Math.max(x(time), 86), width - 86)}}>
          {clock(time)}, {day.temps[near]}°{rain != null && \`, \${rain[2]}% rain\`}
        </span>
      </div>
      <div {...stylex.props(s.temps)}>
        {day.temps.map((deg, i) => {
          const t = FROM + i * 120;
          if (i === 0 || i === day.temps.length - 1 || (i % (step / 2) !== 0 && step > 2)) return null;
          const h = (t / 60) % 12;
          return (
            <span key={t} {...stylex.props(s.temp)} style={{left: x(t)}}>
              <span {...stylex.props(s.hour)}>{h === 0 ? 12 : h} {t < 720 ? 'AM' : 'PM'}</span>
              {deg}°
            </span>
          );
        })}
      </div>
      <div {...stylex.props(s.lane)}>
        <span {...stylex.props(s.over, !over && s.overCalm)} style={{left: x(day.hardOut), right: 0}} />
        {plan.rows.map(r => {
          const place = {left: x(r.start) + 1, width: Math.max(2, x(r.end) - x(r.start) - 2)};
          if (r.kind === 'scene') {
            // Text steps past the hard out line instead of sitting under it.
            const line = x(day.hardOut) - place.left;
            const inset = line > 0 && line < 40 && place.width - line > 24 ? line + 6 : 7;
            return (
              <button
                key={r.key}
                type="button"
                aria-pressed={r.key === picked}
                aria-label={\`Scene \${r.scene.id}, \${r.scene.set}, \${clock(r.start)} to \${clock(r.end)}\`}
                onClick={() => onPick(r.key)}
                {...stylex.props(s.block, LOOK_STYLE[r.scene.look], r.key === picked && s.blockOn)}
                style={{...place, paddingInlineStart: inset > 7 ? inset : Math.min(7, Math.max(2, (place.width - 17) / 2))}}>
                {place.width > 18 && <span {...stylex.props(s.blockId)}>{r.scene.id}</span>}
                {place.width - inset > 76 && <span {...stylex.props(s.blockSet)}>{r.scene.set}</span>}
              </button>
            );
          }
          const isLate = r.kind === 'lunch' && r.late > 0;
          return (
            <span key={r.key} title={r.kind === 'lunch' ? 'Lunch' : \`Move to \${r.to}\`} {...stylex.props(s.between, isLate && s.betweenBad)} style={place}>
              {place.width > 18 && <Icon icon={r.kind === 'lunch' ? UtensilsIcon : TruckIcon} size="sm" color="inherit" />}
            </span>
          );
        })}
        <span {...stylex.props(s.limit, over && s.limitOver)} style={{left: x(day.hardOut), zIndex: width < 560 ? -1 : undefined}} />
      </div>
    </div>
  );
}

// ============= PARTS =============

function SafetyMark({isOn}: {isOn: boolean}) {
  if (!isOn) return <span />;
  return (
    <svg width="26" height="24" viewBox="0 0 26 24" role="img" aria-label="Safety note">
      <path d="M13 2.2c.9 0 1.6.4 2 1.2l8.7 15.4c.9 1.6-.2 3.4-2 3.4H4.300c-1.800 0-2.900-1.800-2-3.400L11 3.400c.4-.8 1.100-1.200 2-1.200z" fill="#ffc21a" stroke="#3a2c00" strokeOpacity="0.35" />
      <path d="M13 8.600v6" stroke="#2b2000" strokeWidth="2.400" strokeLinecap="round" />
      <circle cx="13" cy="18.300" r="1.450" fill="#2b2000" />
    </svg>
  );
}

function SceneTable({plan, day, board, picked, isLocked, onPick, onChange}: {
  plan: Plan;
  day: Day;
  board: Board;
  picked: string | null;
  isLocked: (n: number) => boolean;
  onPick: (id: string) => void;
  onChange: (next: Board, key?: string) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const order = board.order[day.number];
  const put = (id: string, index: number, key?: string) => onChange(moveScene(board, id, day.number, index), key);
  const over = (e: ReactDragEvent, id: string) => {
    if (dragging == null) return;
    e.preventDefault();
    if (dragging !== id) put(dragging, order.indexOf(id), \`drag-\${dragging}\`);
  };
  if (plan.rows.length === 0)
    return (
      <div {...stylex.props(s.table)}>
        <EmptyState title="No scenes on this day" description="Move a scene here from another day." isCompact />
      </div>
    );
  return (
    <div role="table" aria-label="Scenes" {...stylex.props(s.table)}>
      {plan.rows.map((r, i) => {
        if (r.kind !== 'scene') {
          const isLate = r.kind === 'lunch' && r.late > 0;
          return (
            <div key={r.key} role="row" {...stylex.props(s.break, isLate && s.bad)}>
              <span role="cell" {...stylex.props(s.breakTime)}>{clock(r.start)}</span>
              <span role="cell" {...stylex.props(s.breakIcon)}>
                <Icon icon={r.kind === 'lunch' ? UtensilsIcon : TruckIcon} size="sm" color="inherit" />
              </span>
              <span role="cell">
                {r.kind === 'move' ? \`Everyone moves to \${r.to}\` : isLate ? \`Lunch, \${span(r.late)} past the six hour limit\` : 'Lunch'}
              </span>
            </div>
          );
        }
        const {scene} = r;
        const index = order.indexOf(scene.id);
        const minutes = board.minutes[scene.id];
        const setMinutes = (m: number) => onChange({...board, minutes: {...board.minutes, [scene.id]: m}}, \`minutes-\${scene.id}\`);
        return (
          <div
            key={r.key}
            role="row"
            aria-selected={picked === scene.id}
            onClick={() => onPick(scene.id)}
            onDragOver={e => over(e, scene.id)}
            onDrop={e => e.preventDefault()}
            {...stylex.props(s.row, s.sceneRow, i === 0 && s.first, picked === scene.id && s.rowOn, dragging === scene.id && s.dragging)}>
            <span
              role="cell"
              draggable
              title="Drag to reorder"
              onDragStart={e => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', scene.id);
                setDragging(scene.id);
              }}
              onDragEnd={() => setDragging(null)}
              {...stylex.props(s.grip)}>
              <Icon icon={GripVerticalIcon} size="sm" color="inherit" />
            </span>
            <span role="cell" {...stylex.props(s.start)}>{clock(r.start)}</span>
            <span role="cell" title={LOOKS[scene.look]} {...stylex.props(s.tab, LOOK_STYLE[scene.look])}>{scene.id}</span>
            <span role="cell" {...stylex.props(s.what)}>
              <span style={{display: 'block'}}>
                <span {...stylex.props(s.set)}>{scene.set}</span>
                <span {...stylex.props(s.story, s.look)}>{LOOKS[scene.look]}</span>
              </span>
              <span {...stylex.props(s.story)} style={{display: 'block'}}>{scene.story}</span>
            </span>
            <span role="cell" {...stylex.props(s.people)}>
              {scene.cast.map(n => {
                const who = CAST.find(c => c.number === n);
                return (
                  <span key={n} title={who == null ? undefined : \`\${who.role}, \${who.name}\`} {...stylex.props(s.person)}>{n}</span>
                );
              })}
            </span>
            <span role="cell" title="Script pages" {...stylex.props(s.pages)}>{pages(scene.eighths)}</span>
            <span role="cell" onClick={e => e.stopPropagation()} {...stylex.props(s.length)}>
              <IconButton label={\`Shorten scene \${scene.id}\`} size="sm" variant="ghost" icon={<Icon icon={MinusIcon} size="xsm" />} isDisabled={minutes <= 15} onClick={() => setMinutes(minutes - 15)} />
              <span {...stylex.props(s.lengthValue)}>{span(minutes)}</span>
              <IconButton label={\`Lengthen scene \${scene.id}\`} size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="xsm" />} isDisabled={minutes >= 300} onClick={() => setMinutes(minutes + 15)} />
            </span>
            <span role="cell" onClick={e => e.stopPropagation()} style={{justifySelf: 'end', gridRow: 1, gridColumn: '-2 / -1'}}>
              <MoreMenu
                label={\`Move scene \${scene.id}\`}
                size="sm"
                alignment="end"
                items={[
                  {label: 'Earlier', isDisabled: index === 0, onClick: () => put(scene.id, index - 1)},
                  {label: 'Later', isDisabled: index === order.length - 1, onClick: () => put(scene.id, index + 1)},
                  {type: 'divider'},
                  ...DAYS.filter(d => d.number !== day.number).map(d => ({
                    label: \`Send to day \${d.number}\`,
                    description: isLocked(d.number) ? 'Sent to the crew' : d.weekday,
                    onClick: () => onChange(moveScene(board, scene.id, d.number)),
                  })),
                ]}
              />
            </span>
          </div>
        );
      })}
    </div>
  );
}

function CastTable({calls}: {calls: CastCall[]}) {
  return (
    <div role="table" aria-label="Cast calls" {...stylex.props(s.table)}>
      <div role="row" {...stylex.props(s.row, s.castRow, s.first, s.castHead)}>
        <span role="columnheader" />
        <span role="columnheader">Actor</span>
        <span role="columnheader">Pickup</span>
        <span role="columnheader">Makeup</span>
        <span role="columnheader">On set</span>
        <span role="columnheader">Finished</span>
        <span role="columnheader">Scenes</span>
      </div>
      {calls.map(c => (
        <div key={c.who.number} role="row" {...stylex.props(s.row, s.castRow)}>
          <span role="cell"><span {...stylex.props(s.person)}>{c.who.number}</span></span>
          <span role="cell" {...stylex.props(s.castName)}>
            <span {...stylex.props(s.set)} style={{display: 'block'}}>{c.who.name}</span>
            <span {...stylex.props(s.story)} style={{display: 'block'}}>{c.who.role}</span>
          </span>
          <span role="cell" {...stylex.props(s.castTime, s.castPad)}><span {...stylex.props(s.phoneLabel)}>Pickup</span>{clock(c.pickup)}</span>
          <span role="cell" {...stylex.props(s.castTime, s.third)}><span {...stylex.props(s.phoneLabel)}>Makeup</span>{clock(c.makeup)}</span>
          <span role="cell" {...stylex.props(s.castTime, s.castOnSet, s.fourth)}><span {...stylex.props(s.phoneLabel)}>On set</span>{clock(c.onSet)}</span>
          <span role="cell" {...stylex.props(s.castTime, s.hidePhone)}>{clock(c.done)}</span>
          <span role="cell" {...stylex.props(s.hidePhone, s.num)}>{c.scenes.join(', ')}</span>
        </div>
      ))}
    </div>
  );
}

function CrewNotes({notes, onSign, onAdd}: {notes: Note[]; onSign: (id: string, isSigned: boolean) => void; onAdd: (dept: Dept, text: string, isSafety: boolean) => void}) {
  const [dept, setDept] = useState<Dept>('Everyone');
  const [text, setText] = useState('');
  const [isSafety, setIsSafety] = useState(false);
  const add = () => {
    if (text.trim() === '') return;
    onAdd(dept, text.trim(), isSafety);
    setText('');
    setIsSafety(false);
  };
  const sorted = [...notes].sort((a, b) => Number(b.isSafety) - Number(a.isSafety));
  return (
    <div {...stylex.props(s.table)}>
      {sorted.length === 0 && <p {...stylex.props(s.quiet)} style={{margin: 0, padding: 14}}>No notes for this day yet.</p>}
      {sorted.map((note, i) => (
        <div key={note.id} {...stylex.props(s.row, s.noteRow, i === 0 && s.first)}>
          <SafetyMark isOn={note.isSafety} />
          <span>
            <span {...stylex.props(s.set)} style={{display: 'block'}}>{note.dept}</span>
            {note.scene != null && <span {...stylex.props(s.story)} style={{display: 'block'}}>Scene {note.scene}</span>}
          </span>
          <span {...stylex.props(s.noteText)}>{note.text}</span>
          <span {...stylex.props(s.noteSign)}>
            {note.isSafety && <CheckboxInput label="Signed off" size="sm" value={note.isSigned} onChange={v => onSign(note.id, v)} />}
          </span>
        </div>
      ))}
      <div {...stylex.props(s.noteForm)}>
        <span {...stylex.props(s.formWide)}>
          <Selector label="Department" isLabelHidden options={DEPTS} value={dept} onChange={v => setDept(v as Dept)} />
        </span>
        <span {...stylex.props(s.formWide)}>
          <TextInput label="Note" isLabelHidden placeholder="Add a note for the crew" value={text} onChange={v => setText(v)} onEnter={add} />
        </span>
        <CheckboxInput label="Safety" size="sm" value={isSafety} onChange={v => setIsSafety(v)} />
        <Button label="Add" variant="secondary" isDisabled={text.trim() === ''} onClick={add} />
      </div>
    </div>
  );
}

// ============= PAGE =============

interface History {
  past: Board[];
  now: Board;
  key: string | null;
}

export default function FilmCallSheetBuilderPage() {
  const [history, setHistory] = useState<History>({past: [], now: FIRST_BOARD, key: null});
  const [number, setNumber] = useState(14);
  const [picked, setPicked] = useState<string | null>('24');
  /** What the crew has: how many times each day went out, and what it said. */
  const [sent, setSent] = useState<Record<number, {times: number; sheet: string}>>({});
  const [isSending, setIsSending] = useState(false);
  const nextId = useRef(1);
  const isSmall = useMediaQuery('(max-width: 1099px)');
  const isPhone = useMediaQuery('(max-width: 699px)');
  const toast = useToast();
  /** Closes the last "moved" toast, so it does not sit over the send dialog. */
  const closeToast = useRef<(() => void) | null>(null);

  const board = history.now;
  const day = dayOf(number);
  const plan = useMemo(() => planDay(board, number), [board, number]);
  const calls = useMemo(() => castCalls(plan), [plan]);
  const notes = notesFor(board, number);
  const checks = checkDay(board, number);
  const open = checks.filter(c => !c.isOk);
  const isLocked = (n: number) => sent[n] != null;
  const offer = useMemo(() => bestMove(board, number, Object.keys(sent).map(Number)), [board, number, sent]);

  const change = (next: Board, key?: string) =>
    setHistory(h => ({past: key != null && key === h.key ? h.past : [...h.past.slice(-60), h.now], now: next, key: key ?? null}));
  const undo = () => setHistory(h => (h.past.length === 0 ? h : {past: h.past.slice(0, -1), now: h.past[h.past.length - 1], key: null}));

  const sheetText = JSON.stringify([board.calls[number], board.order[number], board.order[number].map(id => board.minutes[id]), notes]);
  const out = sent[number];
  const isChanged = out != null && out.sheet !== sheetText;
  const nextColor = REVISIONS[Math.min(out?.times ?? 0, REVISIONS.length - 1)];
  const people = 63 + calls.length;
  const lead = calls[0];

  const takeOffer = () => {
    if (offer == null) return;
    change(moveScene(board, offer.scene, offer.to));
    setPicked(board.order[number].find(id => id !== offer.scene) ?? null);
    closeToast.current = toast({body: \`Scene \${offer.scene} is now on day \${offer.to}. Its notes went with it.\`, uniqueID: 'move'});
  };
  const send = () => {
    setSent({...sent, [number]: {times: (out?.times ?? 0) + 1, sheet: sheetText}});
    setIsSending(false);
    toast({body: \`Day \${number} sent to \${people} people\`, uniqueID: 'send'});
  };

  const side = (
    <div {...stylex.props(s.side)}>
      <section aria-label="Before you send">
        <div {...stylex.props(s.sectionHead)}>
          <h2 {...stylex.props(s.h2)} style={{fontSize: 16}}>{open.length === 0 ? 'Ready to send' : 'Before you send'}</h2>
        </div>
        {offer != null && (
          <div {...stylex.props(s.offer)} style={{marginBlockEnd: 14}}>
            <p {...stylex.props(s.offerTitle)}>
              Shoot scene {offer.scene} on {dayOf(offer.to).weekday} instead. That fixes {offer.fixes === 1 ? 'one problem' : \`\${offer.fixes} problems\`}.
            </p>
            <Button label={\`Move scene \${offer.scene} to day \${offer.to}\`} variant="primary" onClick={takeOffer} />
          </div>
        )}
        <ul {...stylex.props(s.checks)}>
          {[...open, ...checks.filter(c => c.isOk)].map(c => (
            <li key={c.id} {...stylex.props(s.check)}>
              <span {...stylex.props(s.checkIcon, c.isOk ? s.good : s.warn)}>
                <Icon icon={c.isOk ? CheckIcon : TriangleAlertIcon} size="sm" color="inherit" />
              </span>
              <span {...stylex.props(s.checkText)}>{c.text}</span>
            </li>
          ))}
        </ul>
      </section>
      <dl {...stylex.props(s.totals)}>
        <div>
          <dt {...stylex.props(s.small)}>Wrap</dt>
          <dd {...stylex.props(s.total, plan.wrap > day.hardOut && s.bad)}>{clock(plan.wrap)}</dd>
        </div>
        <div>
          <dt {...stylex.props(s.small)}>Working day</dt>
          <dd {...stylex.props(s.total)}>{span(plan.wrap - plan.call)}</dd>
        </div>
        <div>
          <dt {...stylex.props(s.small)}>Scenes</dt>
          <dd {...stylex.props(s.total)}>{board.order[number].length}</dd>
        </div>
        <div>
          <dt {...stylex.props(s.small)}>Pages</dt>
          <dd {...stylex.props(s.total)}>{pages(plan.eighths)}</dd>
        </div>
      </dl>
      {!isSmall && (
        <section aria-label="This block">
          <h2 {...stylex.props(s.h2)} style={{fontSize: 16, marginBlockEnd: 4}}>Rest of the block</h2>
          <div {...stylex.props(s.others)}>
            {DAYS.filter(d => d.number !== number).map(d => {
              const other = planDay(board, d.number);
              const bad = checkDay(board, d.number).filter(c => !c.isOk).length;
              return (
                <button key={d.number} type="button" onClick={() => setNumber(d.number)} {...stylex.props(s.other)}>
                  <span>
                    <span {...stylex.props(s.set)} style={{display: 'block'}}>Day {d.number}, {d.weekday}</span>
                    <span {...stylex.props(s.story)} style={{display: 'block'}}>{clock(other.call)} to {clock(other.wrap)}</span>
                  </span>
                  <span {...stylex.props(s.quiet, bad > 0 && s.warn)}>{sent[d.number] != null ? 'Sent' : bad > 0 ? \`\${bad} to fix\` : 'Ready'}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );

  const [clockText, half] = clock(plan.call).split(' ');
  return (
    <Layout
      height="fill"
      style={{...COLORS, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>Northlight</Heading>
            <span {...stylex.props(s.quiet, s.wide, s.nowrap)}>Call sheets</span>
            <span {...stylex.props(s.gap)} />
            <IconButton label="Undo" tooltip="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={history.past.length === 0} onClick={undo} />
            <Button
              label={out == null ? 'Send call sheet' : isChanged ? \`Send \${nextColor.toLowerCase()} revision\` : 'Sent'}
              variant={out != null && !isChanged ? 'secondary' : 'primary'}
              isDisabled={plan.rows.length === 0 || (out != null && !isChanged)}
              icon={<Icon icon={out != null && !isChanged ? CheckIcon : SendIcon} size="sm" color="inherit" />}
              onClick={() => { closeToast.current?.(); setIsSending(true); }}>
              {isPhone && out == null ? 'Send' : undefined}
            </Button>
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0}>
          <div {...stylex.props(s.sheet)}>
            <section aria-label="Crew call" {...stylex.props(s.top)}>
              <div>
                <SegmentedControl label="Shoot day" value={String(number)} onChange={v => { setNumber(Number(v)); setPicked(board.order[Number(v)][0] ?? null); }} style={{marginBlockEnd: 16}}>
                  {DAYS.map(d => (
                    <SegmentedControlItem key={d.number} value={String(d.number)} label={\`Day \${d.number}\`} />
                  ))}
                </SegmentedControl>
                <div {...stylex.props(s.callLabel)}>Crew call, {day.weekday}, {day.date}</div>
                <div {...stylex.props(s.callRow)}>
                  <p {...stylex.props(s.callTime)}>
                    {clockText}
                    <span {...stylex.props(s.callHalf)}>{half}</span>
                  </p>
                  <IconButton label="Call 15 minutes earlier" tooltip="15 minutes earlier" variant="secondary" icon={<Icon icon={MinusIcon} size="sm" />} isDisabled={plan.call <= at(5)} onClick={() => change({...board, calls: {...board.calls, [number]: plan.call - 15}}, 'call')} />
                  <IconButton label="Call 15 minutes later" tooltip="15 minutes later" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} isDisabled={plan.call >= at(12)} onClick={() => change({...board, calls: {...board.calls, [number]: plan.call + 15}}, 'call')} />
                </div>
              </div>
              <dl {...stylex.props(s.facts)}>
                <div>
                  <dt {...stylex.props(s.callLabel)}>{plan.places.length > 1 ? 'Locations' : 'Location'}</dt>
                  <dd {...stylex.props(s.factValue)}>{plan.places.length === 0 ? 'None yet' : plan.places.join(', then ')}</dd>
                </div>
                <div>
                  <dt {...stylex.props(s.callLabel)}>Crew parking</dt>
                  <dd {...stylex.props(s.factValue)}>{day.park}</dd>
                </div>
                <div>
                  <dt {...stylex.props(s.callLabel)}>Nearest hospital</dt>
                  <dd {...stylex.props(s.factValue)}>{day.hospital}</dd>
                </div>
              </dl>
            </section>
            {isSmall && side}
            <section aria-label="Sun and weather">
              <div {...stylex.props(s.sectionHead)}>
                <h2 {...stylex.props(s.h2)}>Sun and weather</h2>
                <span {...stylex.props(s.quiet)}>{day.sky}</span>
              </div>
              <DayStrip day={day} plan={plan} picked={picked} onPick={setPicked} />
            </section>
            <section aria-label="Scenes">
              <div {...stylex.props(s.sectionHead)}>
                <h2 {...stylex.props(s.h2)}>Scenes</h2>
                <span {...stylex.props(s.quiet)}>First shot at {clock(plan.call + SETUP)}</span>
              </div>
              <SceneTable plan={plan} day={day} board={board} picked={picked} isLocked={isLocked} onPick={setPicked} onChange={change} />
            </section>
            {calls.length > 0 && (
              <section aria-label="Cast calls">
                <div {...stylex.props(s.sectionHead)}>
                  <h2 {...stylex.props(s.h2)}>Cast calls</h2>
                </div>
                <CastTable calls={calls} />
              </section>
            )}
            <section aria-label="Crew notes">
              <div {...stylex.props(s.sectionHead)}>
                <h2 {...stylex.props(s.h2)}>Safety and crew notes</h2>
              </div>
              <CrewNotes
                notes={notes}
                onSign={(id, isSigned) => change({...board, notes: board.notes.map(n => (n.id === id ? {...n, isSigned} : n))})}
                onAdd={(dept, text, isSafety) => change({...board, notes: [...board.notes, {id: \`added-\${nextId.current++}\`, dept, text, isSafety, isSigned: false, day: number}]})}
              />
            </section>
          </div>
          <Dialog isOpen={isSending} onOpenChange={setIsSending} width={440}>
            <DialogHeader title={\`Send day \${number} to \${people} people\`} subtitle={\`\${nextColor} pages, \${day.weekday}, \${day.date}\`} onOpenChange={setIsSending} />
            <div {...stylex.props(s.send)}>
              {open.length > 0 && (
                <ul {...stylex.props(s.checks)}>
                  {open.map(c => (
                    <li key={c.id} {...stylex.props(s.check)}>
                      <span {...stylex.props(s.checkIcon, s.warn)}><Icon icon={TriangleAlertIcon} size="sm" color="inherit" /></span>
                      <span>{c.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              {lead != null && (
                <div>
                  <div {...stylex.props(s.callLabel)} style={{marginBlockEnd: 6}}>What {lead.who.name} will get</div>
                  <div {...stylex.props(s.message)}>
                    Your car comes at {clock(lead.pickup)} on {day.weekday}. Makeup at {clock(lead.makeup)}, on set at {clock(lead.onSet)} for {lead.scenes.length === 1 ? 'scene' : 'scenes'} {lead.scenes.join(', ')}. You should be done by {clock(lead.done)}.
                  </div>
                </div>
              )}
              <div {...stylex.props(s.sendEnd)}>
                <Button label="Cancel" variant="secondary" onClick={() => setIsSending(false)} />
                <Button label={open.length > 0 ? 'Send anyway' : 'Send'} variant="primary" onClick={send} />
              </div>
            </div>
          </Dialog>
        </LayoutContent>
      }
      end={isSmall ? undefined : (
        <LayoutPanel width={324} padding={0} hasDivider label="Checks">
          {side}
        </LayoutPanel>
      )}
    />
  );
}
`;export{e as default};