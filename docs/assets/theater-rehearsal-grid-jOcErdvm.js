var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Rehearsal Grid: one week of rooms, scenes and people for a new play.
 *
 * Frame: LayoutHeader 52 (play, week, undo, Send calls) | LayoutPanel start
 * 232 (scenes, to place and placed) | LayoutContent: the week, then a 224px
 * foot with clashes on the left and one day's calls on the right.
 *
 * Every row of the week is one three hour session, and every cell in it uses
 * the same time scale. Rooms sit on the left of the row and people on the
 * right, so a clash lines up with the scene that caused it. Shaded time in a
 * person's cell is when they cannot come.
 *
 * Pick a scene and each room shows where it would go and who it would clash
 * with. A clash offers the move that leaves the fewest clashes in the week.
 *
 * Responsive contract:
 * - >=1180px: scene list, week and foot.
 * - 760 to 1179px: the scene list becomes a row of chips, the week scrolls
 *   sideways under a fixed day column.
 * - <760px: one day at a time, room by room, then that day's calls.
 *
 * Color policy: Astryx tokens for chrome. The two acts and clashes use paired
 * light and dark values on the root.
 *
 * Fixture policy: fixed July 2026 week, cast and room bookings. No clocks, no
 * network.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent as ReactDragEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {useToast} from '@astryxdesign/core/Toast';
import {CheckIcon, SendIcon, TriangleAlertIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= THE COMPANY =============
// Clock values are minutes after midnight.

const at = (h: number, m = 0) => h * 60 + m;
const LONG = 180;

type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
type SlotId = \`\${DayId}-\${'aft' | 'eve'}\`;
type RoomId = 'a' | 'b' | 'box';
type ActorId = 'am' | 'jt' | 'pk' | 'mo' | 'lb' | 'rt' | 'sw' | 'gh';

interface Day {
  id: DayId;
  name: string;
  date: string;
}
const DAYS: Day[] = [
  {id: 'mon', name: 'Monday', date: 'July 13'},
  {id: 'tue', name: 'Tuesday', date: 'July 14'},
  {id: 'wed', name: 'Wednesday', date: 'July 15'},
  {id: 'thu', name: 'Thursday', date: 'July 16'},
  {id: 'fri', name: 'Friday', date: 'July 17'},
  {id: 'sat', name: 'Saturday', date: 'July 18'},
];
const SESSIONS = [
  {id: 'aft' as const, start: at(14), label: '2 to 5 PM'},
  {id: 'eve' as const, start: at(18, 30), label: '6:30 to 9:30'},
];
const SLOTS = DAYS.flatMap(day => SESSIONS.map(session => ({id: \`\${day.id}-\${session.id}\` as SlotId, day, session})));
const slotOf = (id: SlotId) => SLOTS.find(sl => sl.id === id) as (typeof SLOTS)[number];

interface Room {
  id: RoomId;
  name: string;
  about: string;
  held: SlotId[];
}
const ROOMS: Room[] = [
  {id: 'a', name: 'Studio A', about: 'Sprung floor, piano', held: ['mon-aft', 'tue-aft', 'wed-aft', 'wed-eve', 'thu-eve', 'fri-aft', 'sat-aft']},
  {id: 'b', name: 'Studio B', about: 'Mirrors, taped floor', held: ['mon-aft', 'mon-eve', 'tue-eve', 'thu-aft', 'fri-aft', 'fri-eve']},
  {id: 'box', name: 'Black box', about: 'Real set, props', held: ['tue-aft', 'wed-eve', 'thu-eve', 'fri-eve', 'sat-aft', 'sat-eve']},
];

interface Away {
  slot: SlotId;
  from: number;
  to: number;
  why: string;
}
interface Actor {
  id: ActorId;
  name: string;
  part: string;
  away: Away[];
}
const all = (slot: SlotId, why: string): Away => {
  const {start} = slotOf(slot).session;
  return {slot, from: start, to: start + LONG, why};
};
const CAST: Actor[] = [
  {id: 'am', name: 'Amara Ellison', part: 'Maren', away: [all('sat-eve', 'a family dinner')]},
  {id: 'jt', name: 'Jonah Trask', part: 'Theo', away: [all('mon-eve', 'a ferry shift'), all('tue-eve', 'a ferry shift')]},
  {id: 'pk', name: 'Priya Kellner', part: 'Ida', away: [{slot: 'fri-aft', from: at(14), to: at(16), why: 'a clinic visit'}]},
  {id: 'mo', name: 'Marcus Okafor', part: 'Dez', away: [all('wed-aft', 'a class to teach')]},
  {id: 'lb', name: 'Lena Brook', part: 'Ash', away: [all('thu-eve', 'a seminar'), all('fri-eve', 'a seminar')]},
  {id: 'rt', name: 'Ruben Tal', part: 'Callum', away: [all('sat-aft', 'a wedding gig')]},
  {id: 'sw', name: 'Sofia Whitehall', part: 'June', away: [{slot: 'thu-aft', from: at(14), to: at(15), why: 'a voice class'}]},
  {id: 'gh', name: 'Gideon Hale', part: 'Fisherman', away: [all('mon-aft', 'a boat charter')]},
];
const actorOf = (id: ActorId) => CAST.find(a => a.id === id) as Actor;
const first = (name: string) => name.split(' ')[0];

interface Scene {
  id: string;
  act: 1 | 2;
  title: string;
  minutes: number;
  cast: ActorId[];
}
const SCENES: Scene[] = [
  {id: '1.1', act: 1, title: 'Arrival', minutes: 75, cast: ['am', 'jt', 'lb']},
  {id: '1.2', act: 1, title: 'The nets', minutes: 60, cast: ['jt', 'mo', 'gh']},
  {id: '1.3', act: 1, title: 'The deal', minutes: 60, cast: ['pk', 'am', 'rt']},
  {id: '1.4', act: 1, title: 'The letter', minutes: 60, cast: ['am', 'lb', 'sw', 'gh']},
  {id: '1.5', act: 1, title: 'Supper', minutes: 105, cast: ['am', 'jt', 'pk', 'mo', 'lb', 'rt']},
  {id: '1.6', act: 1, title: 'The pier', minutes: 60, cast: ['rt', 'gh']},
  {id: '2.1', act: 2, title: 'Morning after', minutes: 75, cast: ['am', 'jt', 'pk']},
  {id: '2.2', act: 2, title: 'The boats', minutes: 60, cast: ['mo', 'gh', 'sw']},
  {id: '2.3', act: 2, title: 'Ash speaks', minutes: 60, cast: ['lb', 'am']},
  {id: '2.4', act: 2, title: 'The auction', minutes: 90, cast: ['jt', 'mo', 'pk', 'rt', 'gh']},
  {id: '2.5', act: 2, title: 'June tells', minutes: 60, cast: ['sw', 'am', 'rt']},
  {id: '2.6', act: 2, title: 'Cedar smoke', minutes: 120, cast: ['am', 'jt', 'pk', 'mo', 'lb', 'rt', 'sw', 'gh']},
];
const sceneOf = (id: string) => SCENES.find(sc => sc.id === id) as Scene;

// ============= THE WEEK =============

type CellId = \`\${RoomId}:\${SlotId}\`;
/** Scenes in each booked room session, in running order. */
type Week = Partial<Record<CellId, string[]>>;

const FIRST_WEEK: Week = {
  'a:mon-aft': ['1.1'],
  'b:mon-eve': ['1.2'],
  'a:tue-aft': ['1.3', '2.5'],
  'box:wed-eve': ['1.5'],
  'a:wed-eve': ['1.6'],
  'b:thu-aft': ['1.4', '2.3'],
};

interface Placed {
  scene: Scene;
  cell: CellId;
  room: Room;
  slot: SlotId;
  start: number;
  end: number;
}
const CELLS = ROOMS.flatMap(room => room.held.map(slot => ({cell: \`\${room.id}:\${slot}\` as CellId, room, slot})));

function placeAll(week: Week): Placed[] {
  return CELLS.flatMap(({cell, room, slot}) => {
    let clock = slotOf(slot).session.start;
    return (week[cell] ?? []).map(id => {
      const scene = sceneOf(id);
      const start = clock;
      clock += scene.minutes;
      return {scene, cell, room, slot, start, end: clock};
    });
  });
}

interface Clash {
  key: string;
  actor: Actor;
  scene: Scene;
  /** The other scene, when someone is wanted in two rooms at once. */
  other?: Scene;
  away?: Away;
}

function findClashes(placed: Placed[]): Clash[] {
  const out: Clash[] = [];
  placed.forEach((p, i) => {
    for (const id of p.scene.cast) {
      const actor = actorOf(id);
      const away = actor.away.find(a => a.slot === p.slot && a.from < p.end && a.to > p.start);
      if (away != null) out.push({key: \`\${id}-\${p.scene.id}\`, actor, scene: p.scene, away});
      for (const q of placed.slice(i + 1))
        if (q.slot === p.slot && q.cell !== p.cell && q.scene.cast.includes(id) && q.start < p.end && q.end > p.start) {
          // Name the shorter scene, since that is the easier one to move.
          const [small, big] = p.scene.minutes <= q.scene.minutes ? [p.scene, q.scene] : [q.scene, p.scene];
          out.push({key: \`\${id}-\${small.id}-\${big.id}\`, actor, scene: small, other: big});
        }
    }
  });
  return out;
}

const minutesIn = (week: Week, cell: CellId) => (week[cell] ?? []).reduce((t, id) => t + sceneOf(id).minutes, 0);

function put(week: Week, id: string, cell: CellId | null, index?: number): Week {
  const next: Week = {};
  for (const c of CELLS) next[c.cell] = (week[c.cell] ?? []).filter(x => x !== id);
  if (cell != null) {
    const list = next[cell] ?? [];
    const i = index ?? list.length;
    next[cell] = [...list.slice(0, i), id, ...list.slice(i)];
  }
  return next;
}

interface Option {
  cell: CellId;
  index: number;
  start: number;
  /** Clashes left in the whole week after this move. */
  left: number;
}

/** Every place a scene fits, best first. */
function optionsFor(week: Week, id: string): Option[] {
  const without = put(week, id, null);
  const out: Option[] = [];
  for (const {cell, slot} of CELLS) {
    if (minutesIn(without, cell) + sceneOf(id).minutes > LONG) continue;
    const size = (without[cell] ?? []).length;
    for (let index = 0; index <= size; index++) {
      const next = put(without, id, cell, index);
      const placed = placeAll(next);
      const start = placed.find(p => p.scene.id === id)?.start ?? slotOf(slot).session.start;
      out.push({cell, index, start, left: findClashes(placed).length});
    }
  }
  const here = CELLS.findIndex(c => (week[c.cell] ?? []).includes(id));
  const far = (o: Option) => (here === -1 ? 0 : Math.abs(slotIndex(o.cell) - slotIndex(CELLS[here].cell)));
  return out.sort((a, b) => a.left - b.left || far(a) - far(b));
}
const slotIndex = (cell: CellId) => SLOTS.findIndex(sl => cell.endsWith(sl.id));

function clock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 12;
  return \`\${h === 0 ? 12 : h}:\${String(minutes % 60).padStart(2, '0')} \${minutes < 720 ? 'AM' : 'PM'}\`;
}
function span(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? \`\${m} min\` : m === 0 ? \`\${h} h\` : \`\${h} h \${m}\`;
}
const where = (cell: CellId, start: number) => {
  const c = CELLS.find(x => x.cell === cell) as (typeof CELLS)[number];
  return \`\${slotOf(c.slot).day.name.slice(0, 3)} \${clock(start)}, \${c.room.name}\`;
};

interface Call {
  actor: Actor;
  start: number;
  end: number;
  scenes: Placed[];
}
/** When each person is wanted on one day, earliest first. */
function callsFor(placed: Placed[], day: DayId): Call[] {
  return CAST.flatMap(actor => {
    const mine = placed.filter(p => slotOf(p.slot).day.id === day && p.scene.cast.includes(actor.id)).sort((a, b) => a.start - b.start);
    return mine.length === 0 ? [] : [{actor, start: mine[0].start, end: Math.max(...mine.map(p => p.end)), scenes: mine}];
  }).sort((a, b) => a.start - b.start);
}

// ============= STYLES =============

const COLORS = {
  '--rg-one': 'light-dark(#f3d9e6, #5a2742)',
  '--rg-one-ink': 'light-dark(#6d1740, #ffd9ea)',
  '--rg-one-bar': 'light-dark(#b23a72, #ea7fb0)',
  '--rg-two': 'light-dark(#d5e6ea, #1f4650)',
  '--rg-two-ink': 'light-dark(#12424d, #cdeef5)',
  '--rg-two-bar': 'light-dark(#2f7f92, #6cc0d2)',
  '--rg-bad': 'light-dark(#c0281b, #ff8a7a)',
  '--rg-bad-fill': 'light-dark(#fbe4e0, #45201b)',
  '--rg-good': 'light-dark(#17703a, #74d497)',
  '--rg-lane': 'light-dark(#eef2f7, #17191c)',
  '--rg-away': 'light-dark(rgba(60,78,98,.3), rgba(190,204,220,.3))',
  '--rg-shut': 'light-dark(rgba(60,78,98,.1), rgba(190,204,220,.09))',
} as CSSProperties;

const SMALL = '@media (max-width: 1179px)';
/** An hour is too short here for a name and a second line, so the name wraps instead. */
const CLOSE = '@media (min-width: 760px) and (max-width: 1399px)';
const TIGHT = '@media (max-width: 959px)';
const NARROW = '@media (max-width: 759px)';
const FOCUS = '2px solid var(--color-accent)';
const COLUMNS = '98px repeat(3, minmax(196px, 1fr)) repeat(8, 41px)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 16},
  mark: {width: 26, height: 26, flexShrink: 0},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  nowrap: {whiteSpace: 'nowrap'},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},
  gap: {flex: 1},
  bad: {color: 'var(--rg-bad)'},
  good: {color: 'var(--rg-good)'},
  strong: {fontWeight: 600},
  block: {display: 'block'},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  // ---- scenes ----
  scenes: {display: 'flex', flexDirection: 'column', gap: 2, padding: 8},
  groupName: {margin: 0, paddingInline: 8, paddingBlock: '10px 4px', fontSize: 14, lineHeight: '20px', fontWeight: 600, fontFamily: 'var(--font-family-heading)'},
  scene: {
    display: 'grid',
    gridTemplateColumns: '38px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 10,
    width: '100%',
    boxSizing: 'border-box',
    padding: '7px 8px',
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'grab',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  sceneOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  code: {display: 'grid', placeItems: 'center', height: 32, borderRadius: 8, fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  sceneMore: {display: 'flex', flexWrap: 'wrap', gap: 6, paddingInline: 8, paddingBlock: '2px 10px'},
  chips: {display: 'flex', gap: 8, overflowX: 'auto', paddingInline: 16, paddingBlock: 10, scrollbarWidth: 'none', flexShrink: 0},
  chip: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    padding: '4px 12px 4px 4px',
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  chipOn: {boxShadow: '0 0 0 2px var(--color-text-primary)'},
  chipCode: {width: 36},

  one: {backgroundColor: 'var(--rg-one)', color: 'var(--rg-one-ink)'},
  two: {backgroundColor: 'var(--rg-two)', color: 'var(--rg-two-ink)'},

  // ---- the week ----
  main: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: {default: 'minmax(0, 1fr) 224px', [SMALL]: 'auto minmax(0, 1fr) 224px'}, height: '100%', minHeight: 0},
  scroll: {overflow: 'auto', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  grid: {display: 'grid', gridTemplateRows: 'auto', minWidth: 1022, minHeight: '100%', alignContent: 'start'},
  row: {display: 'grid', gridTemplateColumns: COLUMNS, minHeight: 44, paddingInlineEnd: 8},
  top: {position: 'sticky', insetBlockStart: 0, zIndex: 3, minHeight: 56, backgroundColor: 'var(--color-background-surface)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border-emphasized)'},
  newDay: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border-emphasized)'},
  roomHead: {display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingInline: 8, fontSize: 14, lineHeight: '19px'},
  person: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, fontSize: 11, lineHeight: '14px', color: 'var(--color-text-secondary)'},
  dayCell: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 2,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'flex-start',
    boxSizing: 'border-box',
    paddingInlineStart: 14,
    paddingInlineEnd: 4,
    backgroundColor: 'var(--color-background-surface)',
    fontSize: 13,
    lineHeight: '17px',
  },
  dayButton: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    fontWeight: 600,
    cursor: 'pointer',
    borderRadius: 4,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  session: {fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  lane: {position: 'relative', marginInline: 3, marginBlock: 3, borderRadius: 8, backgroundColor: 'var(--rg-lane)', minHeight: 38},
  shut: {backgroundColor: 'transparent', backgroundImage: 'repeating-linear-gradient(135deg, var(--rg-shut) 0 1.5px, transparent 1.5px 7px)'},
  slab: {
    position: 'absolute',
    insetBlock: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    boxSizing: 'border-box',
    // The end stays tight so an hour long scene keeps its whole name.
    paddingInlineStart: 7,
    paddingInlineEnd: 1,
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 8,
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    letterSpacing: '-0.01em',
    textAlign: 'start',
    cursor: 'grab',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
    filter: {default: 'none', ':hover': 'brightness(0.97)'},
    transitionProperty: 'left, width',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  slabBad: {boxShadow: 'inset 0 0 0 2px var(--rg-bad)'},
  slabOn: {boxShadow: '0 0 0 2px var(--color-text-primary)', zIndex: 1},
  slabName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: {default: 'nowrap', [CLOSE]: 'normal'}},
  slabSmall: {display: {default: 'block', [CLOSE]: 'none'}, fontSize: 12, lineHeight: '15px', opacity: 0.86, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontVariantNumeric: 'tabular-nums'},
  target: {
    position: 'absolute',
    insetBlock: 0,
    boxSizing: 'border-box',
    paddingInline: 8,
    paddingBlock: 0,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'currentColor',
    borderRadius: 8,
    backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '15px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    overflow: 'hidden',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },

  time: {position: 'relative', marginInline: 4, marginBlock: 3},
  timeEdge: {borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  awayBar: {position: 'absolute', insetBlock: 0, borderRadius: 4, backgroundImage: 'repeating-linear-gradient(135deg, var(--rg-away) 0 1.5px, transparent 1.5px 5px)'},
  callBar: {position: 'absolute', insetBlock: 9, borderRadius: 4},
  callBad: {backgroundColor: 'var(--rg-bad)', insetBlock: 5, zIndex: 1},
  callOne: {backgroundColor: 'var(--rg-one-bar)'},
  callTwo: {backgroundColor: 'var(--rg-two-bar)'},
  foot: {
    position: 'sticky',
    insetBlockEnd: 0,
    zIndex: 3,
    minHeight: 32,
    alignItems: 'center',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-surface)',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
  },
  footRoom: {paddingInline: 10, color: 'var(--color-text-secondary)'},
  footPerson: {textAlign: 'center', whiteSpace: 'nowrap', fontSize: 11, letterSpacing: '-0.02em', wordSpacing: '-0.08em'},

  // ---- below the week ----
  dock: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    minHeight: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
  },
  half: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, overflowY: 'auto', paddingInline: 16, paddingBlockEnd: 12},
  halfEnd: {borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  halfHead: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: {default: 'nowrap', [TIGHT]: 'wrap'},
    minHeight: 46,
    paddingBlock: {default: 0, [TIGHT]: 8},
    flexShrink: 0,
    backgroundColor: 'var(--color-background-body)',
  },
  h2: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: 15, lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap'},
  clash: {
    display: 'grid',
    gridTemplateColumns: {default: '32px minmax(0, 1fr) auto', [TIGHT]: '32px minmax(0, 1fr)'},
    alignItems: 'center',
    flexShrink: 0,
    columnGap: 10,
    rowGap: 8,
    paddingBlock: 6,
    minHeight: 40,
    fontSize: 14,
    lineHeight: '19px',
  },
  fix: {gridColumn: {default: 'auto', [TIGHT]: '2'}, justifySelf: 'start'},
  calls: {display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(166px, 1fr))', columnGap: 12, rowGap: 10},
  call: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', alignItems: 'center', columnGap: 10, fontSize: 14, lineHeight: '19px'},
  callTime: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  allClear: {display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 14, lineHeight: '20px'},

  // ---- phone ----
  phone: {display: 'flex', flexDirection: 'column', gap: 24, paddingBlock: '14px 36px'},
  phonePad: {paddingInline: 16},
  phoneRooms: {display: 'flex', flexDirection: 'column', gap: 16},
  phoneRoom: {display: 'grid', gridTemplateColumns: '78px minmax(0, 1fr)', alignItems: 'center', columnGap: 8, fontSize: 13, lineHeight: '18px'},
  phoneLane: {minHeight: 50, marginInline: 0, backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},

  sheet: {display: 'flex', flexDirection: 'column', gap: 14, paddingInline: 16, paddingBlock: '12px 6px'},
  letter: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', alignItems: 'center', columnGap: 10, fontSize: 14, lineHeight: '19px'},
  sheetEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const ACT = {1: s.one, 2: s.two};
const ACT_BAR = {1: s.callOne, 2: s.callTwo};

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#7c1d4c" />
      <path d="M13 2.500l7.500 18.500h-15z" fill="#ffd98a" opacity="0.92" />
      <ellipse cx="13" cy="20.800" rx="8.200" ry="2.500" fill="#fff3cf" />
      <path d="M0 7a7 7 0 0 1 7-7h2.200C8.600 6.500 5.600 10.800 0 13.200zM26 7a7 7 0 0 0-7-7h-2.200c.6 6.500 3.600 10.800 9.200 13.200z" fill="#c43b7b" />
    </svg>
  );
}

// ============= PARTS =============

/** A session is three hours wide everywhere, so all cells share this scale. */
const pct = (minutes: number) => \`\${(minutes / LONG) * 100}%\`;

interface Board {
  week: Week;
  placed: Placed[];
  clashes: Clash[];
  picked: string | null;
  onPick: (id: string | null) => void;
  onPlace: (id: string, cell: CellId, index?: number) => void;
}

/** One room for one session: what runs in it, and where a picked scene would go. */
function RoomLane({room, slot, board, isTall = false}: {room: Room; slot: SlotId; board: Board; isTall?: boolean}) {
  const {week, placed, clashes, picked, onPick, onPlace} = board;
  if (!room.held.includes(slot)) return <div title="Not booked" {...stylex.props(s.lane, s.shut)} />;
  const cell: CellId = \`\${room.id}:\${slot}\`;
  const {start} = slotOf(slot).session;
  const inside = placed.filter(p => p.cell === cell);
  const isHere = picked != null && (week[cell] ?? []).includes(picked);
  const used = minutesIn(week, cell);
  const scene = picked == null ? null : sceneOf(picked);
  const isOpen = scene != null && !isHere && used + scene.minutes <= LONG;
  let who: string[] = [];
  if (isOpen && scene != null) {
    const next = findClashes(placeAll(put(week, scene.id, cell)));
    who = [...new Set(next.filter(c => c.scene.id === scene.id || c.other?.id === scene.id).map(c => first(c.actor.name)))];
  }
  const drop = (e: ReactDragEvent) => {
    e.preventDefault();
    if (picked != null && isOpen) onPlace(picked, cell);
  };
  return (
    <div onDragOver={e => isOpen && e.preventDefault()} onDrop={drop} {...stylex.props(s.lane, isTall && s.phoneLane)}>
      {inside.map(p => {
        const isBad = clashes.some(c => c.scene.id === p.scene.id || c.other?.id === p.scene.id);
        const isOn = picked === p.scene.id;
        return (
          <button
            key={p.scene.id}
            type="button"
            draggable
            aria-pressed={isOn}
            title={\`\${p.scene.id} \${p.scene.title}, \${clock(p.start)} to \${clock(p.end)}\`}
            onDragStart={e => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', p.scene.id);
              onPick(p.scene.id);
            }}
            onClick={() => onPick(isOn ? null : p.scene.id)}
            {...stylex.props(s.slab, ACT[p.scene.act], isBad && s.slabBad, isOn && s.slabOn)}
            style={{left: pct(p.start - start), width: \`calc(\${pct(p.scene.minutes)} - 2px)\`}}>
            <span {...stylex.props(s.strong, s.slabName)}>{p.scene.title}</span>
            <span {...stylex.props(s.slabSmall)}>{p.scene.id}, {span(p.scene.minutes)}</span>
          </button>
        );
      })}
      {isOpen && scene != null && (
        <button
          type="button"
          aria-label={\`Place \${scene.title} in \${room.name}, \${slotOf(slot).day.name} at \${clock(start + used)}\${who.length > 0 ? \`, clashes with \${who.join(' and ')}\` : ', no clashes'}\`}
          onClick={() => onPlace(scene.id, cell)}
          {...stylex.props(s.target, who.length > 0 ? s.bad : s.good)}
          style={{left: pct(used), width: pct(scene.minutes)}}>
          {who.length === 0 ? 'All free' : who.length === 1 ? \`\${who[0]} can\\u2019t\` : \`\${who.length} can\\u2019t\`}
        </button>
      )}
    </div>
  );
}

/** One person for one session: shaded when away, solid when called. */
function PersonLane({actor, slot, placed, clashes}: {actor: Actor; slot: SlotId; placed: Placed[]; clashes: Clash[]}) {
  const {start} = slotOf(slot).session;
  const away = actor.away.filter(a => a.slot === slot);
  const mine = placed.filter(p => p.slot === slot && p.scene.cast.includes(actor.id));
  const isBad = (p: Placed) => clashes.some(c => c.actor.id === actor.id && (c.scene.id === p.scene.id || c.other?.id === p.scene.id));
  const words = [...mine.map(p => \`\${p.scene.title} at \${clock(p.start)}\`), ...away.map(a => \`away for \${a.why}\`)].join(', ');
  return (
    <div role="img" aria-label={\`\${actor.name}: \${words === '' ? 'free' : words}\`} title={words === '' ? undefined : \`\${first(actor.name)}: \${words}\`} {...stylex.props(s.time)}>
      {away.map(a => (
        <span key={a.from} {...stylex.props(s.awayBar)} style={{left: pct(a.from - start), width: pct(a.to - a.from)}} />
      ))}
      {mine.map(p => (
        <span key={p.scene.id} {...stylex.props(s.callBar, ACT_BAR[p.scene.act], isBad(p) && s.callBad)} style={{left: pct(p.start - start), width: \`calc(\${pct(p.scene.minutes)} - 1px)\`}} />
      ))}
    </div>
  );
}

function WeekGrid({board, day, onDay}: {board: Board; day: DayId; onDay: (day: DayId) => void}) {
  const {placed, clashes} = board;
  return (
    <div {...stylex.props(s.grid)}>
      <div {...stylex.props(s.row, s.top)}>
        <div {...stylex.props(s.dayCell)} />
        {ROOMS.map(r => (
          <div key={r.id} {...stylex.props(s.roomHead)}>
            <span {...stylex.props(s.strong)}>{r.name}</span>
            <span {...stylex.props(s.quiet, s.ellipsis)}>{r.about}</span>
          </div>
        ))}
        {CAST.map(a => (
          <div key={a.id} title={\`\${a.name}, plays \${a.part}\`} {...stylex.props(s.person)}>
            <Avatar name={a.name} size={24} />
            {first(a.name)}
          </div>
        ))}
      </div>
      {SLOTS.map(({id, day: d, session}) => {
        const isFirst = session.id === 'aft';
        return (
          <div key={id} role="group" aria-label={\`\${d.name}, \${session.label}\`} {...stylex.props(s.row, isFirst && d.id !== 'mon' && s.newDay)}>
            <div {...stylex.props(s.dayCell)}>
              {isFirst && (
                <button type="button" aria-pressed={day === d.id} title={\`Show \${d.name}\\u2019s calls\`} onClick={() => onDay(d.id)} {...stylex.props(s.dayButton)}>
                  {d.name}
                </button>
              )}
              <span {...stylex.props(s.session)}>{session.label}</span>
            </div>
            {ROOMS.map(r => (
              <RoomLane key={r.id} room={r} slot={id} board={board} />
            ))}
            {CAST.map(a => (
              <PersonLane key={a.id} actor={a} slot={id} placed={placed} clashes={clashes} />
            ))}
          </div>
        );
      })}
      <div {...stylex.props(s.row, s.foot)}>
        <div {...stylex.props(s.dayCell)} style={{fontSize: 12}}>This week</div>
        {ROOMS.map(r => (
          <span key={r.id} {...stylex.props(s.footRoom)}>
            {span(placed.filter(p => p.room.id === r.id).reduce((t, p) => t + p.scene.minutes, 0))} of {span(r.held.length * LONG)} used
          </span>
        ))}
        {CAST.map(a => (
          <span key={a.id} {...stylex.props(s.footPerson)}>{span(placed.filter(p => p.scene.cast.includes(a.id)).reduce((t, p) => t + p.scene.minutes, 0))}</span>
        ))}
      </div>
    </div>
  );
}

function ClashList({board}: {board: Board}) {
  const {week, clashes, onPlace} = board;
  return clashes.length === 0 ? (
    <p {...stylex.props(s.allClear)}>
      <span {...stylex.props(s.good)}><Icon icon={CheckIcon} size="sm" color="inherit" /></span>
      Everyone can make every scene they are called for.
    </p>
  ) : (
    clashes.map(c => {
      const best = optionsFor(week, c.scene.id)[0];
      const helps = best != null && best.left < clashes.length;
      return (
        <div key={c.key} {...stylex.props(s.clash)}>
          <Avatar name={c.actor.name} size={32} />
          <span>
            {c.other != null ? (
              <>
                <span {...stylex.props(s.strong)}>{first(c.actor.name)}</span> is in {c.scene.title} and {c.other.title} at the same time.
              </>
            ) : (
              <>
                <span {...stylex.props(s.strong)}>{first(c.actor.name)}</span> has {c.away?.why} during {c.scene.title}.
              </>
            )}
          </span>
          <span {...stylex.props(s.fix)}>
            {helps ? (
              <Button label={\`Move to \${where(best.cell, best.start)}\`} size="sm" variant="secondary" onClick={() => onPlace(c.scene.id, best.cell, best.index)} />
            ) : (
              <span {...stylex.props(s.quiet)}>No free slot helps</span>
            )}
          </span>
        </div>
      );
    })
  );
}

function CallList({placed, clashes, day}: {placed: Placed[]; clashes: Clash[]; day: DayId}) {
  const calls = callsFor(placed, day);
  if (calls.length === 0) return <p {...stylex.props(s.quiet)} style={{margin: 0}}>Nobody is called.</p>;
  return (
    <div {...stylex.props(s.calls)}>
      {calls.map(c => {
        const isBad = clashes.some(x => x.actor.id === c.actor.id && c.scenes.some(p => p.scene.id === x.scene.id));
        return (
          <div key={c.actor.id} {...stylex.props(s.call)}>
            <Avatar name={c.actor.name} size={32} />
            <span style={{minWidth: 0}}>
              <span {...stylex.props(s.block, s.strong, s.ellipsis)}>{first(c.actor.name)}</span>
              <span {...stylex.props(s.block, s.quiet, s.callTime, isBad && s.bad)}>{clock(c.start).replace(/ .M/, '')} to {clock(c.end)}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

export default function TheaterRehearsalGridPage() {
  const [week, setWeek] = useState<Week>(FIRST_WEEK);
  const [past, setPast] = useState<Week[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState<DayId>('wed');
  const [isSending, setIsSending] = useState(false);
  /** The week as people last received it. */
  const [sent, setSent] = useState<Week | null>(null);
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isSmall = useMediaQuery('(max-width: 1179px)');
  const toast = useToast();
  /** Closes the last "moved" toast, so it does not sit over the send dialog. */
  const closeToast = useRef<(() => void) | null>(null);

  const placed = useMemo(() => placeAll(week), [week]);
  const clashes = useMemo(() => findClashes(placed), [placed]);
  const loose = SCENES.filter(sc => !placed.some(p => p.scene.id === sc.id));
  const today = DAYS.find(d => d.id === day) as Day;

  const change = (next: Week) => {
    setPast([...past.slice(-60), week]);
    setWeek(next);
  };
  const place = (id: string, cell: CellId, index?: number) => {
    const next = put(week, id, cell, index);
    change(next);
    setPicked(null);
    const now = placeAll(next).find(p => p.scene.id === id);
    if (now != null) {
      setDay(slotOf(now.slot).day.id);
      closeToast.current = toast({body: \`\${now.scene.title} is on \${where(now.cell, now.start)}\`, uniqueID: 'place'});
    }
  };
  const board: Board = {week, placed, clashes, picked, onPick: setPicked, onPlace: place};

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPicked(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const takeOff = (id: string) => {
    change(put(week, id, null));
    setPicked(null);
  };
  const sceneRow = (sc: Scene) => {
    const p = placed.find(x => x.scene.id === sc.id);
    const isOn = picked === sc.id;
    const isBad = clashes.some(c => c.scene.id === sc.id);
    return (
      <div key={sc.id}>
        <button
          type="button"
          draggable
          aria-pressed={isOn}
          onDragStart={e => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', sc.id);
            setPicked(sc.id);
          }}
          onClick={() => setPicked(isOn ? null : sc.id)}
          {...stylex.props(s.scene, isOn && s.sceneOn)}>
          <span {...stylex.props(s.code, ACT[sc.act])}>{sc.id}</span>
          <span style={{minWidth: 0}}>
            <span {...stylex.props(s.block, s.strong, s.ellipsis)}>{sc.title}</span>
            <span {...stylex.props(s.block, s.quiet, s.ellipsis)}>
              {p == null ? \`\${sc.cast.length === CAST.length ? 'Full company' : \`\${sc.cast.length} people\`}, \${span(sc.minutes)}\` : \`\${slotOf(p.slot).day.name.slice(0, 3)} \${clock(p.start)}\`}
            </span>
          </span>
          {isBad && <span {...stylex.props(s.bad)}><Icon icon={TriangleAlertIcon} size="sm" color="inherit" /></span>}
        </button>
        {isOn && (
          <div {...stylex.props(s.sceneMore)}>
            <span {...stylex.props(s.quiet)} style={{flexBasis: '100%'}}>{sc.cast.length === CAST.length ? 'Needs everyone' : \`Needs \${sc.cast.map(id => first(actorOf(id).name)).join(', ')}\`}</span>
            {p != null && <Button label="Take off the week" size="sm" variant="secondary" onClick={() => takeOff(sc.id)} />}
          </div>
        )}
      </div>
    );
  };

  const chips = (loose.length > 0 || picked != null) && (
    <div role="group" aria-label="Scenes to place" {...stylex.props(s.chips)}>
      {(picked != null && !loose.some(sc => sc.id === picked) ? [sceneOf(picked), ...loose] : loose).map(sc => (
        <button key={sc.id} type="button" aria-pressed={picked === sc.id} onClick={() => setPicked(picked === sc.id ? null : sc.id)} {...stylex.props(s.chip, picked === sc.id && s.chipOn)}>
          <span {...stylex.props(s.code, s.chipCode, ACT[sc.act])}>{sc.id}</span>
          <span>
            <span {...stylex.props(s.block, s.strong)}>{sc.title}</span>
            <span {...stylex.props(s.block, s.quiet)}>{span(sc.minutes)}</span>
          </span>
        </button>
      ))}
      {picked != null && !loose.some(sc => sc.id === picked) && <Button label="Take off the week" variant="secondary" onClick={() => takeOff(picked)} style={{alignSelf: 'center', flexShrink: 0}} />}
    </div>
  );
  const clashTitle = clashes.length === 0 ? 'No clashes' : clashes.length === 1 ? '1 clash' : \`\${clashes.length} clashes\`;
  const dayTabs = (
    <SegmentedControl label="Day" size="sm" value={day} onChange={v => setDay(v as DayId)} layout={isPhone ? 'fill' : 'hug'}>
      {DAYS.map(d => (
        <SegmentedControlItem key={d.id} value={d.id} label={d.name.slice(0, 3)} />
      ))}
    </SegmentedControl>
  );
  const isUnsent = sent !== week;

  const phone = (
    <div {...stylex.props(s.phone)}>
      <section aria-label="Clashes" {...stylex.props(s.phonePad)}>
        <h2 {...stylex.props(s.h2)} style={{marginBlockEnd: 4}}>{clashTitle}</h2>
        <ClashList board={board} />
      </section>
      <section aria-label="Rooms">
        <div {...stylex.props(s.phonePad)}>{dayTabs}</div>
        {chips !== false ? <div style={{marginBlockStart: 14}}><h2 {...stylex.props(s.h2, s.phonePad)}>{picked == null ? 'Pick a scene to place' : 'Now pick a room'}</h2>{chips}</div> : null}
        <div {...stylex.props(s.phoneRooms, s.phonePad)} style={{marginBlockStart: 10}}>
          {SLOTS.filter(sl => sl.day.id === day).map(sl => {
            const rooms = ROOMS.filter(r => r.held.includes(sl.id));
            return (
              <div key={sl.id}>
                <div {...stylex.props(s.strong)} style={{fontSize: 14, lineHeight: '20px', marginBlockEnd: 4}}>{sl.session.label}{sl.session.id === 'eve' ? ' PM' : ''}</div>
                {rooms.length === 0 && <div {...stylex.props(s.quiet)}>No rooms booked</div>}
                {rooms.map(r => (
                  <div key={r.id} {...stylex.props(s.phoneRoom)}>
                    <span {...stylex.props(s.quiet)}>{r.name}</span>
                    <RoomLane room={r} slot={sl.id} board={board} isTall />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>
      <section aria-label="Calls" {...stylex.props(s.phonePad)}>
        <h2 {...stylex.props(s.h2)} style={{marginBlockEnd: 10}}>{today.name}’s calls</h2>
        <CallList placed={placed} clashes={clashes} day={day} />
      </section>
    </div>
  );

  return (
    <Layout
      height="fill"
      style={{...COLORS, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>Salt and Cedar</Heading>
            <span {...stylex.props(s.quiet, s.wide, s.nowrap)}>Rehearsals, July 13 to 18</span>
            <span {...stylex.props(s.gap)} />
            {picked != null && !isPhone && (
              <Button label={\`Placing \${sceneOf(picked).title}\`} variant="secondary" endContent={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={() => setPicked(null)} />
            )}
            <IconButton label="Undo" tooltip="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={() => { setWeek(past[past.length - 1]); setPast(past.slice(0, -1)); }} />
            <Button label={isUnsent ? 'Send calls' : 'Calls sent'} variant={isUnsent ? 'primary' : 'secondary'} isDisabled={!isUnsent} icon={<Icon icon={isUnsent ? SendIcon : CheckIcon} size="sm" color="inherit" />} onClick={() => { closeToast.current?.(); setIsSending(true); }} />
          </div>
        </LayoutHeader>
      }
      start={isSmall ? undefined : (
        <LayoutPanel width={232} padding={0} hasDivider label="Scenes">
          <div {...stylex.props(s.scenes)}>
            <h2 {...stylex.props(s.groupName)}>{loose.length === 0 ? 'Every scene is placed' : 'To place'}</h2>
            {loose.map(sceneRow)}
            {placed.length > 0 && <h2 {...stylex.props(s.groupName)}>On the week</h2>}
            {[...placed].sort((a, b) => slotIndex(a.cell) - slotIndex(b.cell) || a.start - b.start).map(p => sceneRow(p.scene))}
          </div>
        </LayoutPanel>
      )}
      content={
        <LayoutContent padding={0} isScrollable={isPhone}>
          {isPhone ? phone : (
            <div {...stylex.props(s.main)}>
              {isSmall && (chips !== false ? chips : <span />)}
              <div {...stylex.props(s.scroll)}>
                <WeekGrid board={board} day={day} onDay={setDay} />
              </div>
              <div {...stylex.props(s.dock)}>
                <section aria-label="Clashes" {...stylex.props(s.half)}>
                  <div {...stylex.props(s.halfHead)}>
                    <h2 {...stylex.props(s.h2)}>{clashTitle}</h2>
                  </div>
                  <ClashList board={board} />
                </section>
                <section aria-label="Calls" {...stylex.props(s.half, s.halfEnd)}>
                  <div {...stylex.props(s.halfHead)}>
                    <h2 {...stylex.props(s.h2)}>{today.name}’s calls</h2>
                    {dayTabs}
                  </div>
                  <CallList placed={placed} clashes={clashes} day={day} />
                </section>
              </div>
            </div>
          )}
          <Dialog isOpen={isSending} onOpenChange={setIsSending} width={480}>
            <DialogHeader title={\`Send calls to \${CAST.length} people\`} subtitle={clashes.length > 0 ? \`\${clashTitle} still open\` : 'Everyone can make it'} onOpenChange={setIsSending} />
            <div {...stylex.props(s.sheet)}>
              {CAST.map(a => {
                const days = DAYS.flatMap(d => callsFor(placed, d.id).filter(c => c.actor.id === a.id).map(c => \`\${d.name.slice(0, 3)} \${clock(c.start)}\`));
                return (
                  <div key={a.id} {...stylex.props(s.letter)}>
                    <Avatar name={a.name} size={32} />
                    <span>
                      <span {...stylex.props(s.block, s.strong)}>{a.name}</span>
                      <span {...stylex.props(s.block, s.quiet)}>{days.length === 0 ? 'Not called this week' : days.join(', ')}</span>
                    </span>
                  </div>
                );
              })}
              <div {...stylex.props(s.sheetEnd)}>
                <Button label="Cancel" variant="secondary" onClick={() => setIsSending(false)} />
                <Button label={clashes.length > 0 ? 'Send anyway' : 'Send'} variant="primary" onClick={() => { setSent(week); setIsSending(false); toast({body: \`Calls sent to \${CAST.length} people\`, uniqueID: 'send'}); }} />
              </div>
            </div>
          </Dialog>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};