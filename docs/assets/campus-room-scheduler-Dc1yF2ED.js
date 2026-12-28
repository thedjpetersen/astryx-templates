var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Campus Room Scheduler: put classes in rooms, one weekday at a time.
 *
 * Frame: LayoutHeader (mark, term, what's left, undo) | LayoutPanel start 328:
 * classes that need a room, or the booked class being looked at |
 * LayoutContent: filters, then buildings and rooms down and the day across.
 *
 * Choosing a class puts an offer in every room at its hour: how many seats are
 * spare, or the reason it can't go there. Offers check every day the class
 * meets. Placing, taking out and moving the hour recheck clashes at once.
 *
 * Responsive contract:
 * - >=760px: classes beside the day; the day scrolls sideways under 1100px with
 *   room names held in place.
 * - <760px: classes, then a page of rooms for the chosen class. The day grid is
 *   a second tab that scrolls sideways.
 *
 * Container policy: one grid; only booked classes are boxes.
 *
 * Color policy: tokens plus college purple. Gold marks the best room. A clash
 * is red with a word.
 *
 * Fixture policy: a fixed week of the fall term; no clock.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {AccessibilityIcon, ArrowLeftIcon, FlaskConicalIcon, MinusIcon, MonitorIcon, PlusIcon, Undo2Icon, VideoIcon} from 'lucide-react';

// ============= ROOMS =============

type Feature = 'screen' | 'camera' | 'benches' | 'ramp';

const FEATURES: {id: Feature; name: string; missing: string; icon: typeof MonitorIcon}[] = [
  {id: 'screen', name: 'Screen', missing: 'No screen', icon: MonitorIcon},
  {id: 'camera', name: 'Camera', missing: 'No camera', icon: VideoIcon},
  {id: 'benches', name: 'Lab benches', missing: 'No benches', icon: FlaskConicalIcon},
  {id: 'ramp', name: 'Step-free', missing: 'Stairs', icon: AccessibilityIcon},
];

interface Room {
  id: string;
  name: string;
  seats: number;
  has: Feature[];
}

interface Building {
  id: string;
  name: string;
  rooms: Room[];
}

const BUILDINGS: Building[] = [
  {
    id: 'harlan',
    name: 'Harlan Hall',
    rooms: [
      {id: 'h-aud', name: 'Auditorium', seats: 180, has: ['screen', 'camera', 'ramp']},
      {id: 'h-101', name: 'Room 101', seats: 48, has: ['screen', 'ramp']},
      {id: 'h-114', name: 'Room 114', seats: 32, has: ['screen', 'ramp']},
      {id: 'h-210', name: 'Room 210', seats: 24, has: ['screen']},
    ],
  },
  {
    id: 'science',
    name: 'Science Center',
    rooms: [
      {id: 's-311', name: 'Theater', seats: 64, has: ['screen', 'camera', 'ramp']},
      {id: 's-120', name: 'Wet lab', seats: 28, has: ['screen', 'benches', 'ramp']},
      {id: 's-204', name: 'Dry lab', seats: 22, has: ['benches', 'ramp']},
    ],
  },
  {
    id: 'library',
    name: 'Old Library',
    rooms: [
      {id: 'l-read', name: 'Reading room', seats: 40, has: ['screen']},
      {id: 'l-a', name: 'Seminar A', seats: 16, has: ['ramp']},
      {id: 'l-b', name: 'Seminar B', seats: 14, has: ['screen']},
    ],
  },
];

const ROOMS = BUILDINGS.flatMap(building => building.rooms.map(room => ({...room, building: building.name})));
const roomOf = (id: string) => ROOMS.find(room => room.id === id)!;

// ============= CLASSES =============

type Day = 'M' | 'T' | 'W' | 'R' | 'F';

const DAYS: {id: Day; name: string}[] = [
  {id: 'M', name: 'Monday'},
  {id: 'T', name: 'Tuesday'},
  {id: 'W', name: 'Wednesday'},
  {id: 'R', name: 'Thursday'},
  {id: 'F', name: 'Friday'},
];

interface Course {
  id: string;
  code: string;
  name: string;
  teacher: string;
  students: number;
  days: Day[];
  /** Hour of the day it starts, in quarters. */
  start: number;
  /** Minutes. */
  length: number;
  needs: Feature[];
  room: string | null;
}

function course(code: string, name: string, teacher: string, students: number, days: string, start: number, length: number, room: string | null, needs: Feature[] = []): Course {
  return {id: code.toLowerCase().replace(' ', '-'), code, name, teacher, students, days: [...days] as Day[], start, length, needs, room};
}

const COURSES: Course[] = [
  course('HIST 240', 'Rivers and Cities', 'Prof. Adeyemi', 38, 'MWF', 10, 50, null, ['screen']),
  course('CS 230', 'Algorithms', 'Prof. Lindqvist', 58, 'MWF', 13, 50, null, ['screen', 'camera']),
  course('ART 105', 'Drawing from Life', 'Prof. Bellini', 15, 'TR', 11, 75, null, ['ramp']),
  course('CHEM 121', 'Chemistry Lab', 'Dr. Osei', 26, 'T', 13, 170, null, ['benches']),
  course('ECON 101', 'How Markets Work', 'Prof. Haddad', 152, 'TR', 9.5, 75, null, ['screen']),

  course('BIO 110', 'Living Things', 'Dr. Nakamura', 164, 'MWF', 9, 50, 'h-aud', ['screen']),
  course('PSY 100', 'Mind and Brain', 'Prof. Quinn', 171, 'MWF', 11, 50, 'h-aud', ['screen']),
  course('MUS 130', 'Listening', 'Prof. Duarte', 120, 'MW', 14, 75, 'h-aud', ['screen']),
  course('FILM 220', 'Slow Cinema', 'Prof. Moe', 88, 'F', 13, 170, 'h-aud', ['screen']),
  course('ASTR 101', 'The Night Sky', 'Dr. Farouk', 140, 'TR', 14, 75, 'h-aud', ['screen']),
  course('ENG 102', 'Essays', 'Dr. Campbell', 28, 'MWF', 8, 50, 'h-101'),
  course('SPAN 201', 'Spanish Three', 'Prof. Reyes', 30, 'MWF', 10, 50, 'h-101'),
  course('PHIL 110', 'Right and Wrong', 'Prof. Weiss', 44, 'MW', 13, 75, 'h-101'),
  course('STAT 200', 'Statistics', 'Dr. Park', 46, 'TR', 9.5, 75, 'h-101', ['screen']),
  course('SOC 150', 'Small Towns', 'Prof. Kowalski', 40, 'TR', 13, 75, 'h-101'),
  course('MATH 141', 'Calculus', 'Dr. Romano', 31, 'MWF', 9, 50, 'h-114', ['screen']),
  course('FREN 101', 'French One', 'Prof. Moreau', 26, 'MTWRF', 11, 50, 'h-114'),
  course('MATH 142', 'More Calculus', 'Dr. Romano', 29, 'MWF', 14, 50, 'h-114', ['screen']),
  course('ANTH 210', 'Food and People', 'Prof. Singh', 30, 'TR', 15, 75, 'h-114'),
  course('ENG 240', 'Short Stories', 'Dr. Campbell', 22, 'MW', 10, 75, 'h-210'),
  course('HIST 101', 'The Old World', 'Prof. Adeyemi', 21, 'TR', 9.5, 75, 'h-210'),
  course('REL 120', 'Five Faiths', 'Prof. Zahra', 23, 'MWF', 13, 50, 'h-210'),
  course('PHYS 201', 'Motion', 'Dr. Chaudhary', 61, 'MWF', 9, 50, 's-311', ['screen']),
  course('GEOL 101', 'Rocks', 'Dr. Eriksen', 52, 'MWF', 11, 50, 's-311', ['screen']),
  course('PHYS 202', 'Light', 'Dr. Chaudhary', 55, 'TR', 11, 75, 's-311', ['screen']),
  course('BIO 111', 'Biology Lab', 'Dr. Nakamura', 26, 'MW', 13, 170, 's-120', ['benches']),
  course('BIO 112', 'Field Biology', 'Dr. Fuentes', 24, 'TR', 9, 110, 's-120', ['benches']),
  course('GEOL 102', 'Rock Lab', 'Dr. Eriksen', 20, 'M', 14, 170, 's-204', ['benches']),
  course('PHYS 210', 'Circuits', 'Dr. Braun', 21, 'MW', 9, 110, 's-204', ['benches']),
  course('PHYS 211', 'Optics Lab', 'Dr. Braun', 18, 'W', 10.5, 110, 's-204', ['benches']),
  course('ENG 310', 'Poetry', 'Prof. Tanaka', 18, 'MW', 11, 75, 'l-read'),
  course('CLAS 200', 'Myths', 'Prof. Conti', 33, 'TR', 13, 75, 'l-read'),
  course('PHIL 400', 'Time', 'Prof. Weiss', 12, 'MW', 14, 110, 'l-a'),
  course('HIST 480', 'Archives', 'Prof. Marsh', 9, 'TR', 14, 110, 'l-b'),
  course('LING 300', 'How Kids Talk', 'Prof. Liu', 13, 'MWF', 10, 50, 'l-b'),
];

const FROM = 8;
const TO = 18;

const endOf = (one: Course) => one.start + one.length / 60;

function overlaps(a: Course, b: Course): Day[] {
  if (a.id === b.id || a.start >= endOf(b) || b.start >= endOf(a)) return [];
  return a.days.filter(day => b.days.includes(day));
}

interface Offer {
  room: string;
  /** Null when the class can go here. */
  no: string | null;
  spare: number;
  /** Something already sits here on the day being shown. */
  isCovered: boolean;
}

function offerFor(one: Course, room: Room, courses: Course[], day: Day): Offer {
  const spare = room.seats - one.students;
  const others = courses.filter(other => other.room === room.id && overlaps(one, other).length > 0);
  const isCovered = others.some(other => other.days.includes(day));
  const missing = FEATURES.find(feature => one.needs.includes(feature.id) && !room.has.includes(feature.id));
  let no: string | null = null;
  if (spare < 0) no = \`\${-spare} short\`;
  else if (missing) no = missing.missing;
  else if (others.length > 0) no = \`Taken \${DAYS.find(each => each.id === overlaps(one, others[0])[0])!.name.slice(0, 3)}\`;
  return {room: room.id, no, spare, isCovered};
}

function clashesOf(courses: Course[]): Set<string> {
  const found = new Set<string>();
  const placed = courses.filter(one => one.room);
  for (const one of placed) {
    if (placed.some(other => other.room === one.room && overlaps(one, other).length > 0)) found.add(one.id);
  }
  return found;
}

function clock(hour: number): string {
  const total = Math.round(hour * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return \`\${h > 12 ? h - 12 : h}\${m ? \`:\${String(m).padStart(2, '0')}\` : ''}\`;
}

const half = (hour: number) => (hour < 12 ? 'AM' : 'PM');

function timeWords(one: Course): string {
  return \`\${clock(one.start)} to \${clock(endOf(one))} \${half(endOf(one))}\`;
}

function dayWords(days: Day[]): string {
  if (days.length === 5) return 'Every day';
  return days.map(day => DAYS.find(each => each.id === day)!.name.slice(0, days.length > 1 ? 3 : 9)).join(', ');
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#4B2E83, #BFA6F2)',
  '--color-text-accent': 'light-dark(#4B2E83, #C6B0F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1E1038)',
  '--color-accent-muted': 'light-dark(#F0ECF8, #2A2238)',
  '--color-background-body': 'light-dark(#FFFFFF, #141218)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141218)',
  '--color-text-secondary': 'light-dark(#625C6D, #ACA5B8)',
  '--room-grid': 'light-dark(#ECE9F0, #24202B)',
  '--room-band': 'light-dark(#F7F5FA, #1A1721)',
  '--room-block': 'light-dark(#E9E3F5, #322846)',
  '--room-level': 'light-dark(#8F78BF, #9A82D0)',
  '--room-track': 'light-dark(#D5CBEA, #463962)',
  '--room-gold': 'light-dark(#FFE9A8, #4A3B12)',
  '--room-gold-line': 'light-dark(#B58A10, #E8C257)',
  '--room-bad': 'light-dark(#B3261E, #FF9A90)',
  '--room-bad-wash': 'light-dark(#FDEBE9, #3C1D1E)',
} as CSSProperties;

const PHONE = '@media (max-width: 759px)';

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
  bad: {color: 'var(--room-bad)'},

  // ---- classes ----
  side: {paddingBlock: 16},
  sideTitle: {fontSize: 16, lineHeight: '22px', paddingInline: {default: 20, [PHONE]: 16}, marginBlockEnd: 6},
  list: {margin: 0, padding: 0, paddingInline: 8, listStyle: 'none'},
  row: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: {default: 12, [PHONE]: 8},
    paddingBlock: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  open: {borderRadius: 10, backgroundColor: 'var(--color-accent-muted)'},
  rowTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  middle: {alignItems: 'center'},
  strong: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  rowNote: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  needs: {display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 2, marginBlockStart: 4, fontSize: 13, lineHeight: '20px'},
  need: {display: 'inline-flex', alignItems: 'center', gap: 5},
  tune: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: 12, paddingBlockEnd: 10},
  stepper: {display: 'flex', alignItems: 'center', gap: 4},
  stepValue: {minWidth: 72, textAlign: 'center', fontSize: 14, fontWeight: 600},
  hint: {margin: 0, paddingInline: 12, paddingBlockEnd: 12, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  detail: {paddingInline: {default: 20, [PHONE]: 16}, paddingBlockEnd: 18, marginBlockEnd: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  detailTitle: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em'},
  facts: {margin: 0, marginBlockStart: 10},
  fact: {display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', fontSize: 14, lineHeight: '20px', paddingBlock: 4},
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, fontWeight: 600},
  acts: {display: 'flex', gap: 8, marginBlockStart: 14},

  // ---- day ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 12},
  days: {flexShrink: 0, marginInlineEnd: 'auto', width: {default: 'auto', [PHONE]: '100%'}},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  chipOn: {borderColor: 'var(--color-accent)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-text-accent)', fontWeight: 600},
  seatPick: {width: 148},
  scroll: {flexGrow: 1, display: 'flex', overflowX: 'auto'},
  grid: {display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 1100, paddingBlockEnd: 16},
  line: {display: 'grid', gridTemplateColumns: {default: '188px minmax(0, 1fr)', [PHONE]: '116px minmax(0, 1fr)'}, paddingInlineEnd: 24},
  hours: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  hourTrack: {position: 'relative', height: 32},
  hour: {position: 'absolute', insetBlockStart: 7, transform: 'translateX(-50%)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  hourFirst: {transform: 'none'},
  hourLast: {transform: 'translateX(-100%)'},
  at: (left: string) => ({insetInlineStart: left}),
  wide: (width: string) => ({width}),
  held: {position: 'sticky', insetInlineStart: 0, zIndex: 3, backgroundColor: 'var(--color-background-body)', paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: 8},
  building: {alignItems: 'center', backgroundColor: 'var(--room-band)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  buildingName: {position: 'sticky', insetInlineStart: 0, display: 'flex', alignItems: 'center', gap: 8, height: 38, paddingInlineStart: {default: 24, [PHONE]: 16}, fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap'},
  room: {flexGrow: 1, alignItems: 'stretch', minHeight: 54, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  roomWords: {display: 'flex', flexDirection: 'column', justifyContent: 'center'},
  roomName: {fontSize: 14, lineHeight: '19px', fontWeight: 600, whiteSpace: 'nowrap'},
  roomNote: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  roomIcons: {display: {default: 'inline-flex', [PHONE]: 'none'}, gap: 4},
  track: {position: 'relative', backgroundImage: 'repeating-linear-gradient(to right, var(--room-grid) 0 1px, transparent 1px 10%)', borderInlineEndWidth: 1, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--room-grid)'},
  block: {
    position: 'absolute',
    insetBlock: 5,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    boxSizing: 'border-box',
    paddingInline: 6,
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: 'var(--room-block)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    boxShadow: {default: 'none', ':hover': 'var(--shadow-med)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  blockQuiet: {opacity: 0.55},
  blockOn: {boxShadow: {default: 'inset 0 0 0 2px var(--color-accent)', ':hover': 'inset 0 0 0 2px var(--color-accent)'}},
  blockBad: {backgroundColor: 'var(--room-bad-wash)', color: 'var(--room-bad)', boxShadow: {default: 'inset 0 0 0 1.5px var(--room-bad)', ':hover': 'inset 0 0 0 1.5px var(--room-bad)'}},
  blockBadOn: {boxShadow: {default: 'inset 0 0 0 3px var(--room-bad)', ':hover': 'inset 0 0 0 3px var(--room-bad)'}},
  blockHalf: (top: string, bottom: string) => ({top, bottom}),
  code: {fontSize: 13, lineHeight: '17px', fontWeight: 600, whiteSpace: 'nowrap'},
  codeNote: {fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', opacity: 0.8},
  level: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: 4, backgroundColor: 'var(--room-track)'},
  levelFill: {display: 'block', height: 4, backgroundColor: 'var(--room-level)'},
  offer: {
    position: 'absolute',
    insetBlock: 5,
    zIndex: 1,
    display: 'grid',
    placeItems: 'center',
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    borderRadius: 7,
    backgroundColor: {default: 'var(--color-background-body)', ':hover': 'var(--color-accent-muted)'},
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    fontSize: 13,
    lineHeight: '17px',
    fontWeight: 600,
    textAlign: 'center',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  offerBest: {borderColor: 'var(--room-gold-line)', backgroundColor: {default: 'var(--room-gold)', ':hover': 'var(--room-gold)'}, color: 'var(--color-text-primary)'},
  offerNo: {borderWidth: 1, borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontWeight: 400, cursor: 'default'},

  // ---- phone ----
  back: {paddingInline: 8, marginBlockEnd: 4},
  tabs: {paddingInline: 16, paddingBlockStart: 12},
  place: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 60, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingBlock: 6},
  places: {margin: 0, padding: 0, paddingInline: 16, listStyle: 'none'},
  bestWord: {marginInlineStart: 8, paddingInline: 6, paddingBlock: 1, borderRadius: 4, backgroundColor: 'var(--room-gold)', fontSize: 13, fontWeight: 600},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="#4B2E83" />
      <path d="M14 5l3.500 4.500h-7zM11 9.500h6v13h-6zM5.500 14.500H11v8H5.500zM17 14.500h5.500v8H17z" fill="#FFFFFF" />
      <path d="M12.800 22.500v-3.300a1.200 1.200 0 0 1 2.400 0v3.300zM7.500 17h1.500v2H7.500zM19 17h1.500v2H19z" fill="#4B2E83" />
      <circle cx="14" cy="13" r="1.700" fill="#E8C257" />
    </svg>
  );
}

const FACADES: Record<string, ReactNode> = {
  harlan: <path d="M12 2.500 15 6.500H9zM9.500 6.500h5V20h-5zM3 11h6.500v9H3zM14.500 11H21v9h-6.500zM12 9.500v2l1 .700M5.200 14v2M7.200 14v2M16.800 14v2M18.800 14v2M12 20v-4" />,
  science: <path d="M4 20V6l9-2.500V20M13 9l7 2v9M2.500 20h19M7 9.500l3-.700M7 13l3-.500M7 16.500h3M16 14h1.500M16 17h1.500" />,
  library: <path d="M3 9.500 12 4l9 5.500zM4.500 9.500V18M8.300 9.500V18M12 9.500V18M15.700 9.500V18M19.500 9.500V18M3 18h18M2.500 20.500h19" />,
};

function Facade({id}: {id: string}) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--color-text-accent)" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round">
      {FACADES[id]}
    </svg>
  );
}

const across = (hour: number) => \`\${((hour - FROM) / (TO - FROM)) * 100}%\`;
const span = (length: number) => \`calc(\${(length / 60 / (TO - FROM)) * 100}% - 3px)\`;

interface GridProps {
  buildings: Building[];
  courses: Course[];
  day: Day;
  clashes: Set<string>;
  /** The class being placed, if any. */
  moving: Course | null;
  bestId: string | null;
  selectedId: string | null;
  onBlock: (id: string) => void;
  onPlace: (room: string) => void;
}

function DayGrid({buildings, courses, day, clashes, moving, bestId, selectedId, onBlock, onPlace}: GridProps) {
  const hours = Array.from({length: TO - FROM + 1}, (_, i) => FROM + i);
  const isMoving = moving !== null && moving.days.includes(day);
  return (
    <div {...stylex.props(s.scroll)}>
      <div {...stylex.props(s.grid)}>
        <div {...stylex.props(s.line, s.hours)} aria-hidden="true">
          <span {...stylex.props(s.held)} />
          <div {...stylex.props(s.hourTrack)}>
            {hours.map((hour, i) => (
              <span key={hour} {...stylex.props(s.hour, s.at(across(hour)), i === 0 && s.hourFirst, i === hours.length - 1 && s.hourLast)}>
                {clock(hour)} {i === 0 || hour === 12 ? half(hour) : ''}
              </span>
            ))}
          </div>
        </div>
        {buildings.map(building => (
          <div key={building.id} role="group" aria-label={building.name} style={{display: 'contents'}}>
            <div {...stylex.props(s.building)}>
              <span {...stylex.props(s.buildingName)}>
                <Facade id={building.id} />
                {building.name}
              </span>
            </div>
            {building.rooms.map(room => {
              const here = courses.filter(one => one.room === room.id && one.days.includes(day)).sort((a, b) => a.start - b.start);
              const offer = isMoving ? offerFor(moving, room, courses, day) : null;
              return (
                <div key={room.id} {...stylex.props(s.line, s.room)}>
                  <span {...stylex.props(s.held, s.roomWords)}>
                    <span {...stylex.props(s.roomName)}>{room.name}</span>
                    <span {...stylex.props(s.roomNote)}>
                      {room.seats} seats
                      <span {...stylex.props(s.roomIcons)}>
                        {FEATURES.filter(feature => room.has.includes(feature.id)).map(feature => (
                          <feature.icon key={feature.id} size={13} strokeWidth={1.8} aria-label={feature.name} />
                        ))}
                      </span>
                    </span>
                  </span>
                  <div {...stylex.props(s.track)}>
                    {here.map(one => {
                      const isBad = clashes.has(one.id) && here.some(other => overlaps(one, other).includes(day));
                      const isLower = isBad && here.some(other => overlaps(one, other).includes(day) && (other.start < one.start || (other.start === one.start && other.id < one.id)));
                      const isOn = one.id === selectedId;
                      return (
                        <button
                          key={one.id}
                          type="button"
                          aria-pressed={isOn}
                          aria-label={\`\${one.code} \${one.name}, \${timeWords(one)}, \${one.students} of \${room.seats} seats\${isBad ? ', clash' : ''}\`}
                          onClick={() => onBlock(one.id)}
                          {...stylex.props(s.block, s.at(across(one.start)), s.wide(span(one.length)), isBad && s.blockHalf(isLower ? 'calc(50% + 1px)' : '3px', isLower ? '3px' : 'calc(50% + 1px)'), isMoving && s.blockQuiet, isOn && s.blockOn, isBad && s.blockBad, isBad && isOn && s.blockBadOn)}>
                          <span {...stylex.props(s.code)}>{isBad && one.length > 75 ? \`\${one.code}, clash\` : one.code}</span>
                          {!isBad && (
                            <>
                              <span {...stylex.props(s.codeNote)}>
                                {one.students}
                                {one.length > 50 ? ' students' : ''}
                              </span>
                              <span {...stylex.props(s.level)}>
                                <span {...stylex.props(s.levelFill, s.wide(\`\${(one.students / room.seats) * 100}%\`))} />
                              </span>
                            </>
                          )}
                        </button>
                      );
                    })}
                    {offer && !offer.isCovered && offer.no === null && (
                      <button type="button" aria-label={\`Put \${moving!.code} in \${room.name}, \${offer.spare} seats spare\`} onClick={() => onPlace(room.id)} {...stylex.props(s.offer, s.at(across(moving!.start)), s.wide(span(moving!.length)), room.id === bestId && s.offerBest)}>
                        <span>
                          {room.id === bestId && moving!.length > 100 ? 'Best, ' : ''}
                          {offer.spare} spare
                        </span>
                      </button>
                    )}
                    {offer && !offer.isCovered && offer.no !== null && <span {...stylex.props(s.offer, s.offerNo, s.at(across(moving!.start)), s.wide(span(moving!.length)))}>{offer.no}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function Needs({one}: {one: Course}) {
  return (
    <span {...stylex.props(s.needs)}>
      {FEATURES.filter(feature => one.needs.includes(feature.id)).map(feature => (
        <span key={feature.id} {...stylex.props(s.need)}>
          <feature.icon size={14} strokeWidth={1.8} aria-hidden="true" />
          {feature.name}
        </span>
      ))}
    </span>
  );
}

function StartStepper({one, onStart}: {one: Course; onStart: (start: number) => void}) {
  return (
    <span {...stylex.props(s.stepper)}>
      <IconButton label="Start 30 minutes sooner" variant="ghost" size="sm" icon={<Icon icon={MinusIcon} size="sm" />} isDisabled={one.start <= FROM} onClick={() => onStart(one.start - 0.5)} />
      <span {...stylex.props(s.stepValue)} aria-live="polite">
        {clock(one.start)} {half(one.start)}
      </span>
      <IconButton label="Start 30 minutes later" variant="ghost" size="sm" icon={<Icon icon={PlusIcon} size="sm" />} isDisabled={endOf(one) + 0.5 > TO} onClick={() => onStart(one.start + 0.5)} />
    </span>
  );
}

interface ClassesProps {
  waiting: Course[];
  selected: Course | null;
  fits: number;
  isPhone: boolean;
  onSelect: (id: string | null) => void;
  onStart: (start: number) => void;
}

function Classes({waiting, selected, fits, isPhone, onSelect, onStart}: ClassesProps) {
  return (
    <>
      <Heading level={2} xstyle={s.sideTitle}>
        Needs a room
      </Heading>
      {waiting.length === 0 && <EmptyState isCompact title="Every class has a room" />}
      <ul {...stylex.props(s.list)}>
        {waiting.map(one => {
          const isOn = !isPhone && one.id === selected?.id;
          return (
            <li key={one.id} {...stylex.props(isOn && s.open)}>
              <button type="button" aria-expanded={isPhone ? undefined : isOn} onClick={() => onSelect(isOn ? null : one.id)} {...stylex.props(s.row)}>
                <span {...stylex.props(s.rowTop)}>
                  <span {...stylex.props(s.strong)}>{one.name}</span>
                  <span {...stylex.props(s.strong)}>{one.students}</span>
                </span>
                <span {...stylex.props(s.rowTop)}>
                  <span {...stylex.props(s.rowNote)}>{one.code}</span>
                  <span {...stylex.props(s.rowNote)}>students</span>
                </span>
                <span {...stylex.props(s.rowNote)}>
                  {dayWords(one.days)}, {timeWords(one)}
                </span>
                <Needs one={one} />
              </button>
              {isOn && (
                <>
                  <div {...stylex.props(s.tune)}>
                    <span {...stylex.props(s.note)}>Starts</span>
                    <StartStepper one={one} onStart={onStart} />
                  </div>
                  <p {...stylex.props(s.hint, fits === 0 && s.bad)}>{fits === 0 ? 'No room fits at this hour. Try another start.' : \`\${fits} \${fits === 1 ? 'room fits' : 'rooms fit'}. Click one to book it.\`}</p>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Booked({one, clash, onOut, onClose}: {one: Course; clash: Course | null; onOut: () => void; onClose: () => void}) {
  const room = roomOf(one.room!);
  return (
    <section {...stylex.props(s.detail)}>
      <Heading level={2} xstyle={s.detailTitle}>
        {one.name}
      </Heading>
      <span {...stylex.props(s.rowNote)}>
        {one.code}, {one.teacher}
      </span>
      {clash && <span {...stylex.props(s.rowNote, s.bad)}>Same room and time as {clash.name}.</span>}
      <dl {...stylex.props(s.facts)}>
        {[
          ['Room', \`\${room.name}, \${room.building}\`],
          ['When', \`\${dayWords(one.days)}, \${timeWords(one)}\`],
          ['Seats', \`\${one.students} of \${room.seats}\`],
        ].map(([name, value]) => (
          <div key={name} {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factName)}>{name}</dt>
            <dd {...stylex.props(s.factValue)}>{value}</dd>
          </div>
        ))}
      </dl>
      <div {...stylex.props(s.acts)}>
        <Button label="Find another room" variant={clash ? 'primary' : 'secondary'} onClick={onOut} />
        <Button label="Close" variant="ghost" onClick={onClose} />
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function CampusRoomScheduler() {
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [courses, setCourses] = useState(COURSES);
  const [past, setPast] = useState<Course[][]>([]);
  const [day, setDay] = useState<Day>('M');
  const [selectedId, setSelectedId] = useState<string | null>('hist-240');
  const [seats, setSeats] = useState('0');
  const [wanted, setWanted] = useState<Feature[]>([]);
  const [tab, setTab] = useState('classes');
  /** On a phone, whether the chosen class has its own page open. */
  const [isOpen, setIsOpen] = useState(false);

  const selected = courses.find(one => one.id === selectedId) ?? null;
  const moving = selected && !selected.room ? selected : null;
  const waiting = courses.filter(one => !one.room);
  const clashes = useMemo(() => clashesOf(courses), [courses]);
  const offers = moving ? ROOMS.map(room => offerFor(moving, room, courses, moving.days[0])) : [];
  const fitting = offers.filter(offer => offer.no === null).sort((a, b) => a.spare - b.spare);
  const bestId = fitting[0]?.room ?? null;
  const buildings = BUILDINGS.map(building => ({...building, rooms: building.rooms.filter(room => room.seats >= Number(seats) && wanted.every(feature => room.has.includes(feature)))})).filter(building => building.rooms.length > 0);

  const change = (next: Course[]) => {
    setPast(list => [...list.slice(-19), courses]);
    setCourses(next);
  };
  const edit = (id: string, patch: Partial<Course>) => change(courses.map(one => (one.id === id ? {...one, ...patch} : one)));
  const select = (id: string | null) => {
    setSelectedId(id);
    setIsOpen(id !== null);
    const one = courses.find(two => two.id === id);
    if (one && !one.days.includes(day)) setDay(one.days[0]);
  };
  const place = (room: string) => {
    if (!moving) return;
    edit(moving.id, {room});
    setSelectedId(isPhone ? null : moving.id);
  };
  const undo = () => {
    setCourses(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };
  const toggle = (feature: Feature) => setWanted(list => (list.includes(feature) ? list.filter(one => one !== feature) : [...list, feature]));

  const showClash = () => {
    const one = courses.find(two => clashes.has(two.id))!;
    const other = courses.find(two => two.room === one.room && overlaps(one, two).length > 0)!;
    setSelectedId(other.id);
    setDay(overlaps(one, other)[0]);
    setTab('rooms');
  };

  const clashPairs = Math.ceil(clashes.size / 2);
  const words = waiting.length > 0 ? \`\${waiting.length} to place\` : '';
  const rival = selected?.room ? (courses.find(one => one.room === selected.room && overlaps(one, selected).length > 0) ?? null) : null;

  const booked = selected?.room ? <Booked one={selected} clash={rival} onOut={() => {
        edit(selected.id, {room: null});
        setIsOpen(true);
      }} onClose={() => setSelectedId(null)} /> : null;
  const classes = <Classes waiting={waiting} selected={moving} fits={fitting.length} isPhone={isPhone} onSelect={select} onStart={start => moving && edit(moving.id, {start})} />;
  const board = (
    <div {...stylex.props(s.center)}>
      <div {...stylex.props(s.tools)}>
        <span {...stylex.props(s.days)}>
          <SegmentedControl label="Day" value={day} onChange={next => setDay(next as Day)} layout={isPhone ? 'fill' : 'hug'}>
            {DAYS.map(one => (
              <SegmentedControlItem key={one.id} value={one.id} label={one.name.slice(0, 3)} />
            ))}
          </SegmentedControl>
        </span>
        <span {...stylex.props(s.seatPick)}>
          <Selector
            label="Seats"
            isLabelHidden
            value={seats}
            onChange={setSeats}
            options={[
              {value: '0', label: 'Any size'},
              {value: '20', label: '20 seats or more'},
              {value: '40', label: '40 seats or more'},
              {value: '100', label: '100 seats or more'},
            ]}
          />
        </span>
        {FEATURES.map(feature => (
          <button key={feature.id} type="button" aria-pressed={wanted.includes(feature.id)} onClick={() => toggle(feature.id)} {...stylex.props(s.chip, wanted.includes(feature.id) && s.chipOn)}>
            <feature.icon size={15} strokeWidth={1.8} aria-hidden="true" />
            {feature.name}
          </button>
        ))}
      </div>
      {buildings.length === 0 ? (
        <EmptyState
          title="No room has all of that"
          actions={
            <Button
              label="Show every room"
              variant="secondary"
              onClick={() => {
                setSeats('0');
                setWanted([]);
              }}
            />
          }
        />
      ) : (
        <DayGrid buildings={buildings} courses={courses} day={day} clashes={clashes} moving={moving} bestId={bestId} selectedId={selectedId} onBlock={id => setSelectedId(id === selectedId ? null : id)} onPlace={place} />
      )}
    </div>
  );

  const phone = moving && isOpen ? (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.back)}>
        <Button label="Classes" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setSelectedId(null)} />
      </div>
      <section {...stylex.props(s.detail)}>
        <Heading level={2} xstyle={s.detailTitle}>
          {moving.name}
        </Heading>
        <span {...stylex.props(s.rowNote)}>
          {moving.students} students, {dayWords(moving.days)}
        </span>
        <Needs one={moving} />
        <div {...stylex.props(s.rowTop, s.acts, s.middle)}>
          <span {...stylex.props(s.note)}>Starts</span>
          <StartStepper one={moving} onStart={start => edit(moving.id, {start})} />
        </div>
      </section>
      <Heading level={3} xstyle={s.sideTitle}>
        {fitting.length === 0 ? 'No room fits at this hour' : \`\${fitting.length} \${fitting.length === 1 ? 'room fits' : 'rooms fit'}\`}
      </Heading>
      <ul {...stylex.props(s.places)}>
        {[...fitting, ...offers.filter(offer => offer.no !== null)].map(offer => {
          const room = roomOf(offer.room);
          return (
            <li key={offer.room} {...stylex.props(s.place)}>
              <span>
                <span {...stylex.props(s.strong)}>{room.name}</span>
                {offer.room === bestId && <span {...stylex.props(s.bestWord)}>Best</span>}
                <span {...stylex.props(s.rowNote)}>
                  {room.building}, {room.seats} seats
                </span>
              </span>
              {offer.no === null ? <Button label={\`Put it in \${room.name}\`} variant={offer.room === bestId ? 'primary' : 'secondary'} onClick={() => place(offer.room)} children="Book" /> : <span {...stylex.props(s.note)}>{offer.no}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  ) : (
    <>
      <div {...stylex.props(s.tabs)}>
        <SegmentedControl label="View" value={tab} onChange={setTab} layout="fill">
          <SegmentedControlItem value="classes" label="Classes" />
          <SegmentedControlItem value="rooms" label="Rooms" />
        </SegmentedControl>
      </div>
      {booked && <div {...stylex.props(s.side)}>{booked}</div>}
      {tab === 'classes' ? <div {...stylex.props(s.side)}>{classes}</div> : board}
    </>
  );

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
                  Fall rooms
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {words}
                  {clashPairs > 0 && (
                    <span {...stylex.props(s.bad)}>
                      {words ? ', ' : ''}
                      {clashPairs} {clashPairs === 1 ? 'clash' : 'clashes'}
                    </span>
                  )}
                  {!words && clashPairs === 0 && 'Every class is set'}
                </span>
              </div>
              {clashPairs > 0 && (
                <span {...stylex.props(s.fixed)}>
                  <Button label="Show clash" variant="secondary" onClick={showClash} />
                </span>
              )}
              <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={328} padding={0} label="Classes">
              <div {...stylex.props(s.side)}>
                {booked}
                {classes}
              </div>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Rooms">
            {isPhone ? phone : board}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};