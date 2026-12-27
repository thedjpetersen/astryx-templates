var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Daybook: a month calendar you edit in place.
 *
 * Frame: header 60 | rail 264 (mini month, calendars, chosen day) | month grid.
 * Events are laid out per week. Each one takes a lane, and an event that lasts
 * several days is one bar across the cells it covers. The number of lanes is
 * measured from the real row height, so "3 more" appears only when a day is
 * truly full.
 *
 * Direct manipulation (mouse): click a day to add an event there, drag across
 * days to add a longer one, drag an event to move it. Every one of these also
 * works from the keyboard or from the New event button.
 *
 * Responsive contract:
 *   >=1024px  rail beside the grid
 *   <1024px   the rail moves into a drawer behind the calendars button
 *   <720px    events shrink to thin colored bars; the chosen day is listed
 *             under the grid and the page scrolls as one document
 *
 * Fixture policy: today is Thursday 9 July 2026. Days are integers counted
 * from 1 July 2026. No clocks, no randomness, no network.
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  ListFilterIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UsersIcon,
} from 'lucide-react';

// ============= DATES =============

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAY_MS = 86_400_000;
const ORIGIN = Date.UTC(2026, 6, 1);
const TODAY = 8;

function civil(day: number) {
  const at = new Date(ORIGIN + day * DAY_MS);
  return {month: at.getUTCMonth(), date: at.getUTCDate(), weekday: at.getUTCDay()};
}
/** First day of a month, as a day number. Month 6 is July 2026. */
function monthStart(month: number): number {
  return Math.round((Date.UTC(2026, month, 1) - ORIGIN) / DAY_MS);
}
const dayName = (day: number) => {
  const c = civil(day);
  return \`\${WEEKDAYS[c.weekday]}, \${MONTHS[c.month]} \${c.date}\`;
};
const shortDay = (day: number) => {
  const c = civil(day);
  return \`\${WEEKDAYS[c.weekday].slice(0, 3)}, \${MONTHS[c.month].slice(0, 3)} \${c.date}\`;
};

function timeLabel(minute: number, isShort = false): string {
  const hour = Math.floor(minute / 60) % 24;
  const rest = minute % 60;
  const h = hour % 12 === 0 ? 12 : hour % 12;
  if (isShort) return \`\${h}\${rest ? \`:\${String(rest).padStart(2, '0')}\` : ''}\${hour < 12 ? 'a' : 'p'}\`;
  return \`\${h}:\${String(rest).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

/** "10:00 to 10:45 AM": the half of the day is named once when it is shared. */
function timeRange(from: number, length: number): string {
  const to = from + length;
  const start = timeLabel(from);
  return \`\${Math.floor(from / 720) === Math.floor(to / 720) ? start.slice(0, -3) : start} to \${timeLabel(to)}\`;
}

// ============= EVENTS =============

type CalendarId = 'work' | 'launch' | 'home' | 'away' | 'holiday';

const CALENDARS: Array<{id: CalendarId; name: string}> = [
  {id: 'work', name: 'Work'},
  {id: 'launch', name: 'Atlas launch'},
  {id: 'home', name: 'Home'},
  {id: 'away', name: 'Team away'},
  {id: 'holiday', name: 'Holidays'},
];

interface CalEvent {
  id: string;
  title: string;
  calendar: CalendarId;
  start: number;
  end: number;
  /** Minutes from midnight. Absent for all-day events. */
  at?: number;
  length?: number;
  place?: string;
  guests?: string[];
}

const allDay = (
  id: string,
  calendar: CalendarId,
  title: string,
  start: number,
  end = start,
  extra: Partial<CalEvent> = {},
): CalEvent => ({id, calendar, title, start, end, ...extra});

const timed = (
  id: string,
  calendar: CalendarId,
  title: string,
  day: number,
  at: number,
  length: number,
  extra: Partial<CalEvent> = {},
): CalEvent => ({id, calendar, title, start: day, end: day, at, length, ...extra});

const INITIAL_EVENTS: CalEvent[] = [
  // June
  allDay('j1', 'launch', 'Atlas design freeze', -9, -7),
  timed('j2', 'work', 'Quarterly planning', -8, 600, 90, {place: 'Room Birch', guests: ['Priya Raman', 'Jonas Weber', 'Mei Tan']}),
  timed('j3', 'home', 'Piano recital', -4, 1050, 90, {place: 'St Mark’s Hall'}),
  allDay('j4', 'away', 'Jonas in Lisbon', -13, -10),
  timed('j5', 'work', 'Budget sign-off', -2, 840, 45),
  timed('j6', 'home', 'Vet, Olive', -15, 990, 30, {place: 'Harbor Animal Clinic'}),
  timed('j7', 'launch', 'Beta feedback review', -1, 780, 60, {guests: ['Mei Tan', 'Sam Ortiz']}),
  // July
  timed('a1', 'work', 'Team planning', 0, 570, 60, {place: 'Room Birch', guests: ['Priya Raman', 'Jonas Weber', 'Mei Tan', 'Sam Ortiz']}),
  timed('a2', 'home', 'Pick up the grill', 1, 1080, 30, {place: 'Corner Hardware'}),
  allDay('a3', 'holiday', 'Independence Day, office closed', 2),
  allDay('a4', 'home', 'Lake house with the Okafors', 2, 4, {place: 'Lake Winnisquam'}),
  allDay('a5', 'launch', 'Beta opens to 500 teams', 5, 9, {guests: ['Mei Tan', 'Sam Ortiz']}),
  timed('a6', 'work', 'Standup', 5, 600, 15),
  timed('a7', 'work', 'Interview, product designer', 6, 660, 60, {place: 'Video call', guests: ['Priya Raman']}),
  timed('a8', 'work', 'One-on-one with Priya', 7, 900, 30, {guests: ['Priya Raman']}),
  timed('a9', 'work', 'Pricing review', 8, 600, 45, {place: 'Room Birch', guests: ['Jonas Weber', 'Mei Tan', 'Lena Koch']}),
  timed('a10', 'launch', 'Launch film rough cut', 8, 780, 30, {place: 'Screening room', guests: ['Sam Ortiz']}),
  timed('a11', 'home', 'Dinner at Ferro', 8, 1170, 120, {place: '18 Dock Street', guests: ['Ana Duarte']}),
  timed('a12', 'work', 'Design critique', 9, 840, 60, {guests: ['Priya Raman', 'Mei Tan']}),
  timed('a13', 'home', 'Farmers market', 10, 540, 60),
  allDay('a14', 'away', 'Priya in Kyoto', 12, 21),
  timed('a15', 'work', 'Standup', 12, 600, 15),
  timed('a16', 'launch', 'Press briefing dry run', 13, 660, 60, {place: 'Video call', guests: ['Sam Ortiz', 'Lena Koch']}),
  timed('a17', 'home', 'Physio', 13, 1020, 45, {place: 'Pine Street Clinic'}),
  allDay('a18', 'work', 'Offsite in Denver', 14, 16, {place: 'The Maven, Denver', guests: ['Jonas Weber', 'Mei Tan', 'Lena Koch', 'Sam Ortiz']}),
  timed('a19', 'work', 'Flight to Denver', 14, 435, 150, {place: 'Gate B12'}),
  timed('a20', 'work', 'Offsite dinner', 15, 1140, 120, {place: 'Tavernetta'}),
  timed('a21', 'home', 'Ana’s birthday', 17, 1080, 180),
  allDay('a22', 'launch', 'Atlas launch week', 19, 23, {guests: ['Mei Tan', 'Sam Ortiz', 'Lena Koch']}),
  timed('a23', 'launch', 'Go or no-go', 19, 540, 30, {guests: ['Mei Tan', 'Lena Koch']}),
  timed('a24', 'launch', 'Doors open', 20, 540, 60),
  timed('a25', 'work', 'Support handoff', 20, 660, 30),
  timed('a26', 'launch', 'Customer livestream', 20, 720, 45, {place: 'Studio A'}),
  timed('a27', 'work', 'Metrics check', 20, 840, 15),
  timed('a28', 'launch', 'Press calls', 20, 900, 90),
  timed('a29', 'home', 'Swim class', 20, 1050, 45),
  timed('a30', 'work', 'Launch drinks', 20, 1110, 120, {place: 'Roof'}),
  timed('a31', 'work', 'Interview debrief', 21, 660, 30),
  allDay('a32', 'away', 'Mei on leave', 26, 32),
  timed('a33', 'work', 'Launch retro', 27, 600, 60, {place: 'Room Birch', guests: ['Jonas Weber', 'Sam Ortiz']}),
  timed('a34', 'home', 'Car inspection', 28, 510, 30),
  timed('a35', 'work', 'Roadmap for autumn', 29, 780, 90, {guests: ['Jonas Weber', 'Lena Koch']}),
  allDay('a36', 'home', 'Camping, Pine Notch', 30, 32),
  // August
  timed('u1', 'work', 'Standup', 33, 600, 15),
  allDay('u2', 'home', 'Summer break in Maine', 40, 47),
  timed('u3', 'work', 'Budget midpoint', 36, 840, 60),
  allDay('u4', 'launch', 'Atlas mobile beta', 54, 58),
  timed('u5', 'home', 'Dentist', 55, 540, 45),
  allDay('u6', 'holiday', 'Labor Day', 68),
];

const isAllDay = (event: CalEvent) => event.at == null;

function whenText(event: CalEvent): string {
  if (event.start !== event.end) return \`\${shortDay(event.start)} to \${shortDay(event.end)}\`;
  if (event.at == null) return \`\${dayName(event.start)}, all day\`;
  return \`\${shortDay(event.start)}, \${timeRange(event.at, event.length ?? 30)}\`;
}

const byLane = (a: CalEvent, b: CalEvent) =>
  a.start - b.start ||
  b.end - b.start - (a.end - a.start) ||
  Number(b.at == null) - Number(a.at == null) ||
  (a.at ?? 0) - (b.at ?? 0) ||
  a.id.localeCompare(b.id);

const byTime = (a: CalEvent, b: CalEvent) =>
  Number(b.at == null) - Number(a.at == null) || (a.at ?? 0) - (b.at ?? 0) || byLane(a, b);

interface Segment {
  event: CalEvent;
  lane: number;
  column: number;
  span: number;
  startsHere: boolean;
  endsHere: boolean;
}

interface WeekPlan {
  segments: Segment[];
  /** Hidden events per weekday column. */
  hidden: number[];
}

/** Gives every event in a week a lane, then hides what does not fit. */
function planWeek(events: CalEvent[], first: number, capacity: number): WeekPlan {
  const last = first + 6;
  const lanes: boolean[][] = [];
  const all: Segment[] = events
    .filter(event => event.start <= last && event.end >= first)
    .sort(byLane)
    .map(event => {
      const column = Math.max(0, event.start - first);
      const span = Math.min(6, event.end - first) - column + 1;
      let lane = 0;
      for (; ; lane++) {
        lanes[lane] ??= Array<boolean>(7).fill(false);
        if (!lanes[lane].slice(column, column + span).some(Boolean)) break;
      }
      lanes[lane].fill(true, column, column + span);
      return {event, lane, column, span, startsHere: event.start >= first, endsHere: event.end <= last};
    });

  const isFull = Array.from({length: 7}, (_, column) => lanes.slice(capacity).some(lane => lane[column]));
  const hidden = Array<number>(7).fill(0);
  const segments = all.filter(segment => {
    const columns = Array.from({length: segment.span}, (_, i) => segment.column + i);
    const fits =
      segment.lane < capacity - 1 || (segment.lane === capacity - 1 && !columns.some(column => isFull[column]));
    if (!fits) columns.forEach(column => (hidden[column] += 1));
    return fits;
  });
  return {segments, hidden};
}

/** Reads "Lunch with Ines 12:30pm" as a title and a time. */
function readTitle(text: string): {title: string; at?: number} {
  const match = text.match(/\\b(?:at\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)\\b/i);
  if (!match) return {title: text.trim()};
  const hour = Number(match[1]) % 12;
  const minute = Number(match[2] ?? 0);
  if (Number(match[1]) > 12 || minute > 59) return {title: text.trim()};
  const at = (hour + (match[3].toLowerCase() === 'pm' ? 12 : 0)) * 60 + minute;
  return {title: text.replace(match[0], '').replace(/\\s+/g, ' ').trim(), at};
}

// ============= STYLES =============

const PALETTE = {
  '--db-brand': 'light-dark(#D23C2A, #FF8370)',
  '--db-on-brand': 'light-dark(#FFFFFF, #2F0A04)',
  '--db-weekend': 'light-dark(rgba(5, 54, 89, 0.028), rgba(255, 255, 255, 0.022))',
  '--db-pick': 'light-dark(rgba(210, 60, 42, 0.08), rgba(255, 131, 112, 0.12))',
  '--db-work-fill': 'light-dark(#DCE7FF, #263A66)',
  '--db-work-ink': 'light-dark(#1B3F94, #CADAFF)',
  '--db-work-dot': 'light-dark(#3B6FE0, #82A6FF)',
  '--db-launch-fill': 'light-dark(#EADFFD, #3D2C63)',
  '--db-launch-ink': 'light-dark(#5326A8, #DFCFFF)',
  '--db-launch-dot': 'light-dark(#8750E6, #B392FF)',
  '--db-home-fill': 'light-dark(#D8F0DD, #1F4532)',
  '--db-home-ink': 'light-dark(#1A5A31, #BDEDCB)',
  '--db-home-dot': 'light-dark(#2E9E57, #62CD8A)',
  '--db-away-fill': 'light-dark(#FBE8C6, #4C3916)',
  '--db-away-ink': 'light-dark(#744604, #FFE0A6)',
  '--db-away-dot': 'light-dark(#D98A12, #F0B048)',
  '--db-holiday-fill': 'light-dark(#FBDDE2, #542A36)',
  '--db-holiday-ink': 'light-dark(#8E1F3A, #FFCAD5)',
  '--db-holiday-dot': 'light-dark(#D9476A, #FF8DA4)',
} as CSSProperties;

const TINT: Record<CalendarId, CSSProperties> = {
  work: {'--fill': 'var(--db-work-fill)', '--ink': 'var(--db-work-ink)', '--dot': 'var(--db-work-dot)'},
  launch: {'--fill': 'var(--db-launch-fill)', '--ink': 'var(--db-launch-ink)', '--dot': 'var(--db-launch-dot)'},
  home: {'--fill': 'var(--db-home-fill)', '--ink': 'var(--db-home-ink)', '--dot': 'var(--db-home-dot)'},
  away: {'--fill': 'var(--db-away-fill)', '--ink': 'var(--db-away-ink)', '--dot': 'var(--db-away-dot)'},
  holiday: {'--fill': 'var(--db-holiday-fill)', '--ink': 'var(--db-holiday-ink)', '--dot': 'var(--db-holiday-dot)'},
} as Record<CalendarId, CSSProperties>;

const DOCK = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const TOP = 34;
const LANE = 23;
const THIN_TOP = 34;
const THIN_LANE = 6;

const s = stylex.create({
  frame: {
    height: '100dvh',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    backgroundColor: 'var(--color-background-surface)',
  },
  header: {display: 'flex', alignItems: 'center', gap: {default: 8, [PHONE]: 4}, minWidth: 0},
  mark: {width: 28, height: 28, flexShrink: 0, marginInlineEnd: 4},
  monthTitle: {
    fontSize: {default: 22, [PHONE]: 19},
    lineHeight: '28px',
    letterSpacing: '-0.015em',
    minWidth: {default: 176, [PHONE]: 0},
    whiteSpace: 'nowrap',
  },
  titleSoft: {color: 'var(--color-text-secondary)', fontWeight: 400},
  push: {marginInlineStart: 'auto'},
  search: {width: 220},

  rail: {display: 'flex', flexDirection: 'column', gap: 28, padding: 16},
  block: {display: 'flex', flexDirection: 'column', gap: 8},
  blockHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 24},
  blockTitle: {fontSize: 14, lineHeight: '20px'},
  mini: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', justifyItems: 'center', rowGap: 2},
  miniHead: {
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  miniDay: {
    appearance: 'none',
    position: 'relative',
    width: 30,
    height: 30,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  miniOut: {color: 'var(--color-text-disabled)'},
  miniPicked: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
  miniToday: {backgroundColor: 'var(--db-brand)', color: 'var(--db-on-brand)', fontWeight: 600},
  miniDot: {
    position: 'absolute',
    insetBlockEnd: 3,
    insetInlineStart: '50%',
    marginInlineStart: -1.5,
    width: 3,
    height: 3,
    borderRadius: '50%',
    backgroundColor: 'currentColor',
    opacity: 0.55,
  },

  toggles: {display: 'flex', flexDirection: 'column', marginInline: -8},
  toggle: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: {default: 32, [PHONE]: 44},
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  toggleOff: {color: 'var(--color-text-secondary)'},
  box: {
    display: 'grid',
    placeItems: 'center',
    width: 16,
    height: 16,
    flexShrink: 0,
    boxSizing: 'border-box',
    borderRadius: 5,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--dot)',
    color: 'var(--color-background-surface)',
  },
  boxOn: {backgroundColor: 'var(--dot)'},
  toggleName: {flexGrow: 1, minWidth: 0},
  count: {fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  agenda: {display: 'flex', flexDirection: 'column', gap: 2, marginInline: -8},
  agendaRow: {
    appearance: 'none',
    display: 'grid',
    gridTemplateColumns: '3px minmax(0, 1fr)',
    columnGap: 10,
    width: '100%',
    paddingBlock: 6,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  spine: {gridRow: '1 / 3', borderRadius: 2, backgroundColor: 'var(--dot)'},
  agendaTitle: {fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  agendaWhen: {
    gridColumn: 2,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  quiet: {color: 'var(--color-text-secondary)', margin: 0},

  month: {
    display: 'flex',
    flexDirection: 'column',
    height: {default: '100%', [PHONE]: 'auto'},
    minWidth: 0,
  },
  heads: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  head: {
    paddingBlock: 8,
    paddingInline: 10,
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
    textAlign: {default: 'start', [PHONE]: 'center'},
  },
  headToday: {color: 'var(--db-brand)'},
  weeks: {
    flexGrow: 1,
    minHeight: 0,
    display: 'grid',
    gridAutoRows: {default: 'minmax(104px, 1fr)', [PHONE]: '68px'},
    overflowY: {default: 'auto', [PHONE]: 'visible'},
    userSelect: 'none',
  },
  weekRow: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    minHeight: 0,
  },
  weekRowLast: {borderBlockEndWidth: {default: 0, [PHONE]: 1}},
  cell: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: {default: 'flex-start', [PHONE]: 'center'},
    minWidth: 0,
    padding: 5,
    borderWidth: 0,
    borderInlineEndWidth: {default: 1, [PHONE]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    borderRadius: 0,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  cellLast: {borderInlineEndWidth: 0},
  cellWeekend: {backgroundColor: 'var(--db-weekend)'},
  cellPicked: {backgroundColor: 'var(--db-pick)'},
  number: {
    display: 'inline-grid',
    alignItems: 'center',
    justifyItems: {default: 'start', [PHONE]: 'center'},
    minWidth: 24,
    height: 24,
    boxSizing: 'border-box',
    paddingInline: 5,
    borderRadius: 'var(--radius-full)',
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
  },
  numberOut: {color: 'var(--color-text-disabled)'},
  numberToday: {justifyItems: 'center', backgroundColor: 'var(--db-brand)', color: 'var(--db-on-brand)', fontWeight: 600},

  segment: {
    appearance: 'none',
    position: 'absolute',
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    height: 20,
    boxSizing: 'border-box',
    paddingBlock: 0,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 1,
    zIndex: 1,
  },
  bar: {
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
    fontWeight: 500,
    filter: {default: 'none', [HOVER]: {default: 'none', ':hover': 'brightness(0.96)'}},
  },
  flatStart: {borderStartStartRadius: 0, borderEndStartRadius: 0},
  flatEnd: {borderStartEndRadius: 0, borderEndEndRadius: 0},
  segmentOut: {opacity: 0.5},
  segmentOpen: {boxShadow: '0 0 0 2px var(--dot)'},
  segmentHeld: {cursor: 'grabbing', boxShadow: 'var(--shadow-med)', backgroundColor: 'var(--fill)', color: 'var(--ink)', zIndex: 3},
  segmentDraft: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--dot)',
    color: 'var(--ink)',
    fontWeight: 500,
    pointerEvents: 'none',
  },
  thin: {height: 4, padding: 0, borderRadius: 2, backgroundColor: 'var(--dot)', pointerEvents: 'none'},
  dot: {width: 7, height: 7, flexShrink: 0, borderRadius: '50%', backgroundColor: 'var(--dot)'},
  segmentTitle: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  segmentTime: {
    marginInlineStart: 'auto',
    flexShrink: 0,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  more: {color: 'var(--color-text-secondary)', fontWeight: 500},

  phoneDay: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    paddingBlock: 20,
    paddingInline: 16,
  },

  card: {display: 'flex', flexDirection: 'column', gap: 14},
  cardHead: {display: 'flex', alignItems: 'flex-start', gap: 10},
  cardDot: {width: 10, height: 10, borderRadius: 3, marginBlockStart: 6, flexShrink: 0, backgroundColor: 'var(--dot)'},
  cardTitle: {fontSize: 17, lineHeight: '22px', overflowWrap: 'anywhere'},
  cardWords: {flexGrow: 1, minWidth: 0},
  facts: {display: 'flex', flexDirection: 'column', gap: 10},
  fact: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, color: 'var(--color-text-secondary)'},
  factText: {color: 'var(--color-text-primary)', minWidth: 0},
  cardEnd: {display: 'flex', alignItems: 'flex-end', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  swatches: {display: 'flex', gap: 6},
  swatch: {
    appearance: 'none',
    width: 28,
    height: 28,
    padding: 0,
    display: 'grid',
    placeItems: 'center',
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  swatchDot: {width: 10, height: 10, borderRadius: '50%', backgroundColor: 'var(--dot)'},
});

/** Places a bar over its columns. A side that continues runs to the edge. */
const at = (column: number, span: number, top: number, start: number, end = start): CSSProperties => ({
  insetInlineStart: \`calc(\${(column / 7) * 100}% + \${start}px)\`,
  width: \`calc(\${(span / 7) * 100}% - \${start + end + (end ? 1 : 0)}px)\`,
  top,
});

// ============= PIECES =============

function DaybookMark() {
  const {date} = civil(TODAY);
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--db-brand)" />
      <path d="M7 9.5h14" stroke="var(--db-on-brand)" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
      <text
        x="14"
        y="21.5"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="700"
        fill="var(--db-on-brand)"
        fontFamily="var(--font-family-body)">
        {date}
      </text>
    </svg>
  );
}

function MiniMonth({
  month,
  selected,
  busy,
  onPick,
}: {
  month: number;
  selected: number;
  busy: Set<number>;
  onPick: (day: number) => void;
}) {
  const first = monthStart(month);
  const lead = first - civil(first).weekday;
  return (
    <div {...stylex.props(s.mini)}>
      {WEEKDAYS.map(name => (
        <span key={name} aria-hidden="true" {...stylex.props(s.miniHead)}>
          {name.slice(0, 2)}
        </span>
      ))}
      {Array.from({length: 42}, (_, i) => {
        const day = lead + i;
        const c = civil(day);
        const isToday = day === TODAY;
        return (
          <button
            key={day}
            type="button"
            aria-label={dayName(day)}
            aria-current={isToday ? 'date' : undefined}
            onClick={() => onPick(day)}
            {...stylex.props(
              s.miniDay,
              c.month !== month && s.miniOut,
              day === selected && s.miniPicked,
              isToday && s.miniToday,
            )}>
            {c.date}
            {busy.has(day) && !isToday && <span {...stylex.props(s.miniDot)} />}
          </button>
        );
      })}
    </div>
  );
}

function DayList({events, onOpen}: {events: CalEvent[]; onOpen: (event: CalEvent, el: HTMLElement) => void}) {
  return (
    <div {...stylex.props(s.agenda)}>
      {events.map(event => (
        <button
          key={event.id}
          type="button"
          style={TINT[event.calendar]}
          onClick={e => onOpen(event, e.currentTarget)}
          {...stylex.props(s.agendaRow)}>
          <span {...stylex.props(s.spine)} />
          <span {...stylex.props(s.agendaTitle)}>{event.title}</span>
          <span {...stylex.props(s.agendaWhen)}>
            {event.at != null
              ? timeRange(event.at, event.length ?? 30)
              : event.start === event.end
                ? 'All day'
                : \`Until \${shortDay(event.end)}\`}
            {event.place ? \`, \${event.place}\` : ''}
          </span>
        </button>
      ))}
    </div>
  );
}

function EventCard({
  event,
  onDelete,
  onRecolor,
}: {
  event: CalEvent;
  onDelete: () => void;
  onRecolor: (calendar: CalendarId) => void;
}) {
  return (
    <div style={TINT[event.calendar]} {...stylex.props(s.card)}>
      <div {...stylex.props(s.cardHead)}>
        <span {...stylex.props(s.cardDot)} />
        <Heading level={3} xstyle={[s.cardTitle, s.cardWords]}>
          {event.title}
        </Heading>
      </div>
      <div {...stylex.props(s.facts)}>
        <div {...stylex.props(s.fact)}>
          <Icon icon={ClockIcon} size="sm" color="inherit" />
          <span {...stylex.props(s.factText)}>{whenText(event)}</span>
        </div>
        {event.place && (
          <div {...stylex.props(s.fact)}>
            <Icon icon={MapPinIcon} size="sm" color="inherit" />
            <span {...stylex.props(s.factText)}>{event.place}</span>
          </div>
        )}
        {event.guests && (
          <div {...stylex.props(s.fact)}>
            <Icon icon={UsersIcon} size="sm" color="inherit" />
            <AvatarGroup size={24} aria-label={event.guests.join(', ')}>
              {event.guests.map(name => (
                <Avatar key={name} name={name} tooltip />
              ))}
            </AvatarGroup>
          </div>
        )}
      </div>
      <div {...stylex.props(s.cardEnd)}>
        <div {...stylex.props(s.grow)}>
          <Selector
            label="Calendar"
            size="sm"
            value={event.calendar}
            onChange={value => onRecolor(value as CalendarId)}
            options={CALENDARS.map(c => ({value: c.id, label: c.name}))}
          />
        </div>
        <IconButton
          label="Delete event"
          variant="ghost"
          size="sm"
          icon={<Icon icon={Trash2Icon} size="sm" />}
          onClick={onDelete}
        />
      </div>
    </div>
  );
}

const START_TIMES = Array.from({length: 27}, (_, i) => 420 + i * 30);

interface Draft {
  from: number;
  to: number;
  calendar: CalendarId;
  title: string;
}

function QuickCreate({
  draft,
  onChange,
  onCreate,
}: {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  onCreate: (event: Omit<CalEvent, 'id'>) => void;
}) {
  const [time, setTime] = useState('all');
  const read = readTitle(draft.title);
  const isRange = draft.from !== draft.to;
  const start = isRange ? undefined : (read.at ?? (time === 'all' ? undefined : Number(time)));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onCreate({
      title: read.title || 'Untitled event',
      calendar: draft.calendar,
      start: draft.from,
      end: draft.to,
      ...(start == null ? {} : {at: start, length: 60}),
    });
  };

  return (
    <form onSubmit={submit} {...stylex.props(s.card)}>
      <TextInput
        label="New event"
        placeholder="Lunch with Ines 12:30pm"
        value={draft.title}
        onChange={title => onChange({title})}
        hasAutoFocus
      />
      <div {...stylex.props(s.facts)}>
        <div {...stylex.props(s.fact)}>
          <Icon icon={ClockIcon} size="sm" color="inherit" />
          <span {...stylex.props(s.factText)}>
            {isRange ? \`\${shortDay(draft.from)} to \${shortDay(draft.to)}\` : dayName(draft.from)}
            {start != null && \`, \${timeLabel(start)}\`}
          </span>
        </div>
      </div>
      {!isRange && read.at == null && (
        <Selector
          label="Starts"
          isLabelHidden
          size="sm"
          value={time}
          onChange={setTime}
          options={[
            {value: 'all', label: 'All day'},
            ...START_TIMES.map(minute => ({value: String(minute), label: timeLabel(minute)})),
          ]}
        />
      )}
      <div {...stylex.props(s.cardEnd)}>
        <div role="group" aria-label="Calendar" {...stylex.props(s.swatches, s.grow)}>
          {CALENDARS.filter(c => c.id !== 'holiday').map(c => (
            <button
              key={c.id}
              type="button"
              aria-label={c.name}
              aria-pressed={draft.calendar === c.id}
              title={c.name}
              style={TINT[c.id]}
              onClick={() => onChange({calendar: c.id})}
              {...stylex.props(s.swatch)}>
              {draft.calendar === c.id ? (
                <Icon icon={CheckIcon} size="sm" color="inherit" />
              ) : (
                <span {...stylex.props(s.swatchDot)} />
              )}
            </button>
          ))}
        </div>
        <Button label="Add" type="submit" variant="primary" size="sm" />
      </div>
    </form>
  );
}

// ============= PAGE =============

type Layer = {kind: 'create'} | {kind: 'event'; id: string} | {kind: 'more'; day: number};

type Drag = {kind: 'range'; from: number; to: number} | {kind: 'move'; id: string; delta: number};

function dayUnder(x: number, y: number): number | null {
  const el = document
    .elementsFromPoint(x, y)
    .find((node): node is HTMLElement => node instanceof HTMLElement && node.dataset.day != null);
  return el ? Number(el.dataset.day) : null;
}

function MonthPage() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isDocked = useMediaQuery('(min-width: 1024px)', true);

  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [month, setMonth] = useState(6);
  const [selected, setSelected] = useState(TODAY);
  const [off, setOff] = useState<Set<CalendarId>>(() => new Set());
  const [query, setQuery] = useState('');
  const [isRailOpen, setIsRailOpen] = useState(false);
  const [layer, setLayer] = useState<Layer | null>(null);
  const [draft, setDraft] = useState<Draft>({from: TODAY, to: TODAY, calendar: 'work', title: ''});
  const [drag, setDrag] = useState<Drag | null>(null);
  const [capacity, setCapacity] = useState(5);

  const anchor = useRef<HTMLElement | null>(null);
  const weeksRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const didDrag = useRef(false);

  const first = monthStart(month) - civil(monthStart(month)).weekday;
  const weekCount = Math.ceil((monthStart(month + 1) - first) / 7);

  useLayoutEffect(() => {
    const node = weeksRef.current;
    if (!node) return;
    const measure = () => {
      const row = node.firstElementChild;
      if (row) setCapacity(Math.max(2, Math.floor((row.clientHeight - TOP - 3) / LANE)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [weekCount]);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return events
      .filter(
        event =>
          !off.has(event.calendar) &&
          (words === '' ||
            event.title.toLowerCase().includes(words) ||
            (event.place ?? '').toLowerCase().includes(words) ||
            (event.guests ?? []).some(name => name.toLowerCase().includes(words))),
      )
      .map(event =>
        drag?.kind === 'move' && drag.id === event.id
          ? {...event, start: event.start + drag.delta, end: event.end + drag.delta}
          : event,
      );
  }, [events, off, query, drag]);

  const busy = useMemo(() => {
    const days = new Set<number>();
    for (const event of shown) for (let d = event.start; d <= event.end; d++) days.add(d);
    return days;
  }, [shown]);

  const eventsOn = (day: number) => shown.filter(e => e.start <= day && e.end >= day).sort(byTime);
  const inMonth = shown.filter(e => e.start < monthStart(month + 1) && e.end >= monthStart(month));

  const goTo = useCallback((next: number) => {
    setMonth(next);
    setLayer(null);
  }, []);

  const pick = (day: number) => {
    setSelected(day);
    setMonth(civil(day).month);
  };

  const openAt = (el: HTMLElement | null, next: Layer) => {
    anchor.current = el;
    setLayer(next);
  };

  const startCreate = (from: number, to: number, el: HTMLElement | null) => {
    setSelected(from);
    setDraft(current => ({...current, from, to, title: ''}));
    openAt(el, {kind: 'create'});
  };

  const openEvent = (event: CalEvent, el: HTMLElement) => openAt(el, {kind: 'event', id: event.id});

  /** One pointer gesture: sweep days to make an event, or carry one elsewhere. */
  const beginDrag = (e: ReactPointerEvent, origin: {kind: 'range'; from: number} | {kind: 'move'; id: string}) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const grabbed = dayUnder(startX, startY);
    didDrag.current = false;
    let last: Drag | null = null;

    const move = (ev: PointerEvent) => {
      if (!didDrag.current && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
      const over = dayUnder(ev.clientX, ev.clientY);
      if (over == null || grabbed == null) return;
      didDrag.current = true;
      last =
        origin.kind === 'range'
          ? {kind: 'range', from: Math.min(origin.from, over), to: Math.max(origin.from, over)}
          : {kind: 'move', id: origin.id, delta: over - grabbed};
      setLayer(null);
      setDrag(last);
    };
    const finish = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      const result = last;
      setDrag(null);
      if (result?.kind === 'move' && result.delta !== 0) {
        const {id, delta} = result;
        setEvents(all => all.map(ev => (ev.id === id ? {...ev, start: ev.start + delta, end: ev.end + delta} : ev)));
        toast({
          body: 'Event moved',
          endContent: (
            <Button
              label="Undo"
              variant="ghost"
              size="sm"
              onClick={() =>
                setEvents(all =>
                  all.map(ev => (ev.id === id ? {...ev, start: ev.start - delta, end: ev.end - delta} : ev)),
                )
              }
            />
          ),
        });
      }
      // The release must finish first, or it dismisses the popover it opens.
      window.setTimeout(() => {
        if (result?.kind === 'range') {
          startCreate(result.from, result.to, document.querySelector<HTMLElement>(\`[data-day="\${result.to}"]\`));
        }
        didDrag.current = false;
      }, 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  const create = (input: Omit<CalEvent, 'id'>) => {
    const id = \`new-\${nextId.current++}\`;
    setEvents(all => [...all, {...input, id}]);
    setOff(current => {
      const next = new Set(current);
      next.delete(input.calendar);
      return next;
    });
    setQuery('');
    setLayer(null);
    toast({body: \`Added \${input.title} on \${shortDay(input.start)}\`});
  };

  const remove = (event: CalEvent) => {
    setLayer(null);
    setEvents(all => all.filter(e => e.id !== event.id));
    toast({
      body: \`Deleted \${event.title}\`,
      endContent: (
        <Button label="Undo" variant="ghost" size="sm" onClick={() => setEvents(all => [...all, event])} />
      ),
    });
  };

  const toggleCalendar = (id: CalendarId) =>
    setOff(current => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, dialog, [popover]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') goTo(month - 1);
      if (e.key === 'ArrowRight') goTo(month + 1);
      if (e.key === 't') {
        goTo(6);
        setSelected(TODAY);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo, month]);

  const openedEvent = layer?.kind === 'event' ? events.find(e => e.id === layer.id) : undefined;
  const selectedEvents = eventsOn(selected);
  const range = drag?.kind === 'range' ? drag : layer?.kind === 'create' && !isPhone ? draft : null;
  const title = civil(monthStart(month));

  const calendarList = (
    <div {...stylex.props(s.block)}>
      <div {...stylex.props(s.blockHead)}>
        <Heading level={2} xstyle={s.blockTitle}>
          Calendars
        </Heading>
        {off.size > 0 && <Button label="Show all" variant="ghost" size="sm" onClick={() => setOff(new Set())} />}
      </div>
      <div {...stylex.props(s.toggles)}>
        {CALENDARS.map(calendar => {
          const isOn = !off.has(calendar.id);
          const total = events.filter(
            e => e.calendar === calendar.id && e.start < monthStart(month + 1) && e.end >= monthStart(month),
          ).length;
          return (
            <button
              key={calendar.id}
              type="button"
              role="checkbox"
              aria-checked={isOn}
              style={TINT[calendar.id]}
              onClick={() => toggleCalendar(calendar.id)}
              {...stylex.props(s.toggle, !isOn && s.toggleOff)}>
              <span {...stylex.props(s.box, isOn && s.boxOn)}>
                {isOn && (
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M2 5.3l2 2L8 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span {...stylex.props(s.toggleName)}>{calendar.name}</span>
              <span {...stylex.props(s.count)}>{total}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const dayBlock = (
    <div {...stylex.props(s.block)}>
      <div {...stylex.props(s.blockHead)}>
        <Heading level={2} xstyle={s.blockTitle}>
          {selected === TODAY ? \`Today, \${MONTHS[civil(TODAY).month]} \${civil(TODAY).date}\` : dayName(selected)}
        </Heading>
      </div>
      {selectedEvents.length === 0 ? (
        <p {...stylex.props(s.quiet)}>Nothing planned.</p>
      ) : (
        <DayList events={selectedEvents} onOpen={openEvent} />
      )}
    </div>
  );

  const search = (
    <TextInput
      label="Search events"
      isLabelHidden
      startIcon={SearchIcon}
      placeholder="Search events"
      value={query}
      onChange={setQuery}
      hasClear
    />
  );

  const rail = (
    <div {...stylex.props(s.rail)}>
      {!isDocked && search}
      <MiniMonth month={month} selected={selected} busy={busy} onPick={pick} />
      {calendarList}
      {!isPhone && dayBlock}
    </div>
  );

  const pager = (
    <>
      <IconButton
        label="Previous month"
        variant="ghost"
        icon={<Icon icon={ChevronLeftIcon} size="sm" />}
        onClick={() => goTo(month - 1)}
        isDisabled={month <= 0}
      />
      <IconButton
        label="Next month"
        variant="ghost"
        icon={<Icon icon={ChevronRightIcon} size="sm" />}
        onClick={() => goTo(month + 1)}
        isDisabled={month >= 11}
      />
    </>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.frame)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              {!isPhone && <DaybookMark />}
              <Heading level={1} xstyle={s.monthTitle}>
                {MONTHS[title.month]} <span {...stylex.props(s.titleSoft)}>2026</span>
              </Heading>
              {pager}
              {!isPhone && (
                <Button
                  label="Today"
                  variant="secondary"
                  onClick={() => {
                    goTo(6);
                    setSelected(TODAY);
                  }}
                />
              )}
              <span {...stylex.props(s.push)} />
              {isDocked && (
                <div {...stylex.props(s.search)}>{search}</div>
              )}
              {!isDocked && (
                <IconButton
                  label="Calendars"
                  variant="ghost"
                  icon={<Icon icon={ListFilterIcon} size="sm" />}
                  onClick={() => setIsRailOpen(true)}
                />
              )}
              {isPhone ? (
                <IconButton
                  label="New event"
                  variant="primary"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  onClick={e => startCreate(selected, selected, e.currentTarget)}
                />
              ) : (
                <Button
                  label="New event"
                  variant="primary"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  onClick={e => startCreate(selected, selected, e.currentTarget)}
                />
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isDocked ? (
            <LayoutPanel width={264} padding={0} hasDivider isScrollable label="Calendars and chosen day">
              {rail}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={isPhone} label="Month">
            <div {...stylex.props(s.month)}>
              <div {...stylex.props(s.heads)}>
                {WEEKDAYS.map((name, i) => (
                  <span
                    key={name}
                    {...stylex.props(s.head, month === civil(TODAY).month && civil(TODAY).weekday === i && s.headToday)}>
                    {isPhone ? name[0] : name.slice(0, 3)}
                  </span>
                ))}
              </div>
              <div ref={weeksRef} {...stylex.props(s.weeks)}>
                {Array.from({length: weekCount}, (_, w) => {
                  const weekFirst = first + w * 7;
                  const plan = planWeek(shown, weekFirst, isPhone ? 5 : capacity);
                  const lane = isPhone ? THIN_LANE : LANE;
                  const top = isPhone ? THIN_TOP : TOP;
                  const draftLane = range
                    ? Math.min(
                        capacity - 1,
                        plan.segments
                          .filter(
                            seg =>
                              weekFirst + seg.column <= range.to && weekFirst + seg.column + seg.span - 1 >= range.from,
                          )
                          .reduce((max, seg) => Math.max(max, seg.lane + 1), 0),
                      )
                    : 0;
                  const draftFrom = range ? Math.max(range.from, weekFirst) : 0;
                  const draftTo = range ? Math.min(range.to, weekFirst + 6) : -1;
                  return (
                    <div key={weekFirst} {...stylex.props(s.weekRow, w === weekCount - 1 && s.weekRowLast)}>
                      {Array.from({length: 7}, (_, i) => {
                        const day = weekFirst + i;
                        const c = civil(day);
                        const isOut = c.month !== title.month;
                        const isInRange = range != null && day >= range.from && day <= range.to;
                        const count = busy.has(day) ? eventsOn(day).length : 0;
                        return (
                          <button
                            key={day}
                            type="button"
                            data-day={day}
                            aria-label={\`\${dayName(day)}, \${count === 0 ? 'nothing planned' : \`\${count} \${count === 1 ? 'event' : 'events'}\`}\`}
                            aria-current={day === TODAY ? 'date' : undefined}
                            aria-pressed={day === selected}
                            onPointerDown={e => !isPhone && beginDrag(e, {kind: 'range', from: day})}
                            onClick={e => {
                              if (didDrag.current) return;
                              if (isPhone) pick(day);
                              else startCreate(day, day, e.currentTarget);
                            }}
                            {...stylex.props(
                              s.cell,
                              i === 6 && s.cellLast,
                              (i === 0 || i === 6) && s.cellWeekend,
                              (isInRange || (isPhone && day === selected)) && s.cellPicked,
                            )}>
                            <span
                              {...stylex.props(s.number, isOut && s.numberOut, day === TODAY && s.numberToday)}>
                              {c.date === 1 && !isPhone ? \`\${MONTHS[c.month].slice(0, 3)} 1\` : c.date}
                            </span>
                          </button>
                        );
                      })}

                      {plan.segments.map(segment => {
                        const {event} = segment;
                        const isBar = isAllDay(event);
                        const isOut =
                          civil(event.end).month !== title.month && civil(event.start).month !== title.month;
                        const isHeld = drag?.kind === 'move' && drag.id === event.id;
                        const position = at(
                          segment.column,
                          segment.span,
                          top + segment.lane * lane,
                          segment.startsHere ? (isPhone ? 5 : 4) : 0,
                          segment.endsHere ? (isPhone ? 5 : 4) : 0,
                        );
                        if (isPhone) {
                          return (
                            <span
                              key={event.id}
                              style={{...TINT[event.calendar], ...position}}
                              {...stylex.props(
                                s.segment,
                                s.thin,
                                !segment.startsHere && s.flatStart,
                                !segment.endsHere && s.flatEnd,
                                isOut && s.segmentOut,
                              )}
                            />
                          );
                        }
                        return (
                          <button
                            key={event.id}
                            type="button"
                            aria-label={\`\${event.title}, \${whenText(event)}\`}
                            style={{...TINT[event.calendar], ...position}}
                            onPointerDown={e => beginDrag(e, {kind: 'move', id: event.id})}
                            onClick={e => {
                              if (!didDrag.current) openEvent(event, e.currentTarget);
                            }}
                            {...stylex.props(
                              s.segment,
                              isBar && s.bar,
                              isBar && !segment.startsHere && s.flatStart,
                              isBar && !segment.endsHere && s.flatEnd,
                              isOut && s.segmentOut,
                              openedEvent?.id === event.id && s.segmentOpen,
                              isHeld && s.segmentHeld,
                            )}>
                            {!isBar && <span {...stylex.props(s.dot)} />}
                            <span {...stylex.props(s.segmentTitle)}>{event.title}</span>
                            {event.at != null && (
                              <span {...stylex.props(s.segmentTime)}>{timeLabel(event.at, true)}</span>
                            )}
                          </button>
                        );
                      })}

                      {!isPhone &&
                        plan.hidden.map((count, column) =>
                          count === 0 ? null : (
                            <button
                              key={\`more-\${column}\`}
                              type="button"
                              aria-label={\`\${count} more on \${dayName(weekFirst + column)}\`}
                              style={at(column, 1, TOP + (capacity - 1) * LANE, 4)}
                              onClick={e => openAt(e.currentTarget, {kind: 'more', day: weekFirst + column})}
                              {...stylex.props(s.segment, s.more)}>
                              {count} more
                            </button>
                          ),
                        )}

                      {range != null && draftFrom <= draftTo && (
                        <span
                          style={{
                            ...TINT[draft.calendar],
                            ...at(draftFrom - weekFirst, draftTo - draftFrom + 1, TOP + draftLane * LANE, 4),
                          }}
                          {...stylex.props(s.segment, s.segmentDraft)}>
                          <span {...stylex.props(s.segmentTitle)}>
                            {(drag == null && readTitle(draft.title).title) || 'New event'}
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              {isPhone && <div {...stylex.props(s.phoneDay)}>{dayBlock}</div>}
            </div>
          </LayoutContent>
        }
      />

      {!isDocked && (
        <Drawer isOpen={isRailOpen} onOpenChange={setIsRailOpen} side="start" width={300} padding={0} label="Calendars">
          {rail}
        </Drawer>
      )}

      {layer != null && (
        <Popover
          key={layer.kind === 'event' ? layer.id : layer.kind === 'more' ? \`more-\${layer.day}\` : \`create-\${draft.from}-\${draft.to}\`}
          anchorRef={anchor as RefObject<HTMLElement>}
          isOpen
          onOpenChange={isOpen => !isOpen && setLayer(null)}
          placement="below"
          alignment="start"
          width={300}
          padding={4}
          label={layer.kind === 'create' ? 'New event' : layer.kind === 'more' ? dayName(layer.day) : 'Event'}
          content={
            <div style={PALETTE}>
              {layer.kind === 'create' && (
                <QuickCreate
                  draft={draft}
                  onChange={patch => setDraft(current => ({...current, ...patch}))}
                  onCreate={create}
                />
              )}
              {layer.kind === 'more' && (
                <div {...stylex.props(s.block)}>
                  <Heading level={3} xstyle={s.blockTitle}>
                    {dayName(layer.day)}
                  </Heading>
                  <DayList events={eventsOn(layer.day)} onOpen={event => setLayer({kind: 'event', id: event.id})} />
                </div>
              )}
              {openedEvent && (
                <EventCard
                  event={openedEvent}
                  onDelete={() => remove(openedEvent)}
                  onRecolor={calendar =>
                    setEvents(all => all.map(e => (e.id === openedEvent.id ? {...e, calendar} : e)))
                  }
                />
              )}
            </div>
          }
        />
      )}

      <VisuallyHidden>
        <span aria-live="polite">
          {MONTHS[title.month]} 2026, {inMonth.length} events
        </span>
      </VisuallyHidden>
    </div>
  );
}

export default function CalendarMonthGrid() {
  return (
    <ToastViewport position="bottomEnd">
      <MonthPage />
    </ToastViewport>
  );
}
`;export{e as default};