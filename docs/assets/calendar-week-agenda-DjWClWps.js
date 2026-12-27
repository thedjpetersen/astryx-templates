var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tempo: a week calendar with a to-do list that knows when you are free.
 *
 * Frame: header 60 | hour grid (fill) | side panel 328.
 * The hour grid is one scroller. Day names and all-day bars stick to its top
 * and the hour labels sit in a 56px gutter, so columns can never drift apart.
 * The panel shows what is on now and what is left to plan; choosing an event
 * replaces it with that event.
 *
 * Overlaps: events that touch form a group and take columns. In the week,
 * columns cascade: a later event sits on top of an earlier one and leaves its
 * title in view. A single day has room, so there they sit side by side.
 *
 * Direct manipulation (mouse): press an empty hour to add, drag to set the
 * length, drag an event to move it, pull its lower edge to resize. Keyboard:
 * with an event focused, arrows move it by 15 minutes or by a day.
 *
 * Responsive contract:
 *   >=1100px  week grid with the panel docked
 *   <1100px   the panel opens as a drawer, on the side away from the event
 *   <720px    one day at a time under a week strip; details open in a sheet
 *
 * Fixture policy: it is Thursday 9 July 2026, 10:24 AM. The clock advances by
 * counting ticks from there. No Date.now, no randomness, no network.
 */

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ListTodoIcon,
  MapPinIcon,
  PlusIcon,
  Trash2Icon,
  VideoIcon,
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
const ORIGIN = Date.UTC(2026, 6, 1);
/** Days are counted from 1 July 2026. Day 8 is Thursday 9 July. */
const TODAY = 8;
const OPENING_MINUTE = 10 * 60 + 24;

function civil(day: number) {
  const at = new Date(ORIGIN + day * 86_400_000);
  return {month: at.getUTCMonth(), date: at.getUTCDate(), weekday: at.getUTCDay()};
}
const weekStart = (day: number) => day - civil(day).weekday;
const dayName = (day: number) => {
  const c = civil(day);
  return \`\${WEEKDAYS[c.weekday]}, \${MONTHS[c.month]} \${c.date}\`;
};
const shortDay = (day: number) => {
  const c = civil(day);
  return \`\${WEEKDAYS[c.weekday].slice(0, 3)}, \${MONTHS[c.month].slice(0, 3)} \${c.date}\`;
};

function timeLabel(minute: number): string {
  const hour = Math.floor(minute / 60) % 24;
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minute % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}
function timeRange(from: number, to: number): string {
  const start = timeLabel(from);
  return \`\${Math.floor(from / 720) === Math.floor(to / 720) ? start.slice(0, -3) : start} to \${timeLabel(to)}\`;
}
function lengthLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} hr\` : \`\${hours} hr \${rest} min\`;
}

// ============= EVENTS =============

type CalendarId = 'team' | 'focus' | 'customer' | 'life' | 'company';

const CALENDARS: Array<{id: CalendarId; name: string}> = [
  {id: 'team', name: 'Team'},
  {id: 'focus', name: 'Focus'},
  {id: 'customer', name: 'Customers'},
  {id: 'life', name: 'Life'},
  {id: 'company', name: 'Company'},
];

type Reply = 'yes' | 'maybe' | 'no' | 'waiting';
const REPLIES: Record<Reply, string> = {yes: 'Going', maybe: 'Maybe', no: 'Can’t go', waiting: 'No reply yet'};

interface WeekEvent {
  id: string;
  title: string;
  calendar: CalendarId;
  day: number;
  start: number;
  end: number;
  place?: string;
  isVideo?: boolean;
  isTentative?: boolean;
  guests?: Array<[string, Reply]>;
  note?: string;
}

interface AllDayEvent {
  id: string;
  title: string;
  calendar: CalendarId;
  from: number;
  to: number;
}

const ALL_DAY: AllDayEvent[] = [
  {id: 'd1', title: 'Beta opens to 500 teams', calendar: 'company', from: 5, to: 9},
  {id: 'd2', title: 'Ana visiting', calendar: 'life', from: 8, to: 11},
  {id: 'd3', title: 'Priya in Kyoto', calendar: 'team', from: 12, to: 21},
  {id: 'd4', title: 'Offsite in Denver', calendar: 'company', from: 14, to: 16},
  {id: 'd5', title: 'Office closed', calendar: 'company', from: 2, to: 2},
];

const hm = (hour: number, minute = 0) => hour * 60 + minute;

function ev(
  id: string,
  calendar: CalendarId,
  title: string,
  day: number,
  start: number,
  end: number,
  extra: Partial<WeekEvent> = {},
): WeekEvent {
  return {id, calendar, title, day, start, end, ...extra};
}

const INITIAL_EVENTS: WeekEvent[] = [
  // The week before
  ev('p1', 'team', 'Team planning', -1, hm(9, 30), hm(10, 30), {place: 'Room Birch'}),
  ev('p2', 'focus', 'Beta release notes', 0, hm(13), hm(15)),
  ev('p3', 'customer', 'Call with Northwind', 1, hm(11), hm(11, 45), {isVideo: true}),
  ev('p4', 'life', 'Pick up the grill', 1, hm(18), hm(18, 30), {place: 'Corner Hardware'}),
  // This week
  ev('w1', 'life', 'Farmers market', 4, hm(9), hm(10, 30), {place: 'Pier Plaza'}),
  ev('w2', 'life', 'Call Mom', 4, hm(17), hm(17, 45)),
  ev('w3', 'team', 'Monday kickoff', 5, hm(9, 30), hm(10), {
    place: 'Room Birch',
    guests: [['Priya Raman', 'yes'], ['Jonas Weber', 'yes'], ['Mei Tan', 'yes']],
  }),
  ev('w4', 'focus', 'Write onboarding emails', 5, hm(10, 30), hm(12, 30)),
  ev('w5', 'customer', 'Harbor Labs setup', 5, hm(14), hm(15), {
    isVideo: true,
    guests: [['Lena Koch', 'yes'], ['Tom Adeyemi', 'yes']],
    note: 'They want single sign-on working before their team logs in on Tuesday.',
  }),
  ev('w6', 'team', 'Bug triage', 5, hm(15), hm(15, 30)),
  ev('w7', 'team', 'Interview, product designer', 6, hm(11), hm(12), {
    isVideo: true,
    guests: [['Priya Raman', 'yes'], ['Sam Ortiz', 'maybe']],
  }),
  ev('w8', 'focus', 'Pricing page draft', 6, hm(9), hm(11)),
  ev('w9', 'customer', 'Northwind renewal', 6, hm(13), hm(14, 30), {place: 'Room Cedar'}),
  ev('w10', 'team', 'Data review', 6, hm(13, 30), hm(14, 30), {guests: [['Jonas Weber', 'yes']]}),
  ev('w11', 'team', 'Pair with Mei', 6, hm(14), hm(15, 30)),
  ev('w12', 'life', 'Climbing', 6, hm(18), hm(19, 30), {place: 'Granite Hall'}),
  ev('w13', 'team', 'Standup', 7, hm(9, 30), hm(9, 45)),
  ev('w14', 'focus', 'Usage report', 7, hm(10), hm(12)),
  ev('w15', 'team', 'One-on-one with Priya', 7, hm(13), hm(13, 30), {guests: [['Priya Raman', 'yes']]}),
  ev('w16', 'customer', 'Office hours', 7, hm(15), hm(16, 30), {isVideo: true, isTentative: true}),
  ev('w17', 'team', 'Standup', 8, hm(9, 30), hm(9, 45)),
  ev('w18', 'team', 'Pricing review', 8, hm(10), hm(10, 45), {
    place: 'Room Birch',
    isVideo: true,
    guests: [
      ['Jonas Weber', 'yes'],
      ['Mei Tan', 'yes'],
      ['Lena Koch', 'maybe'],
      ['Sam Ortiz', 'waiting'],
    ],
    note: 'Decide between seats and usage. Jonas brings the numbers from the last three pilots.',
  }),
  ev('w19', 'customer', 'Harbor Labs check-in', 8, hm(11, 30), hm(12), {
    isVideo: true,
    guests: [['Tom Adeyemi', 'yes'], ['Lena Koch', 'yes']],
    note: 'Ask how the first morning went, and whether anyone got stuck signing in.',
  }),
  ev('w20', 'focus', 'Launch film notes', 8, hm(13, 30), hm(15)),
  ev('w21', 'team', 'Hiring sync', 8, hm(14), hm(14, 45), {guests: [['Priya Raman', 'yes']]}),
  ev('w22', 'team', 'Audit prep', 8, hm(14, 30), hm(15, 15), {isTentative: true, guests: [['Jonas Weber', 'maybe']]}),
  ev('w23', 'life', 'Dinner at Ferro', 8, hm(19, 30), hm(21, 30), {place: '18 Dock Street', guests: [['Ana Duarte', 'yes']]}),
  ev('w24', 'team', 'Design critique', 9, hm(14), hm(15), {place: 'Room Cedar', guests: [['Priya Raman', 'yes'], ['Mei Tan', 'no']]}),
  ev('w25', 'focus', 'No meetings', 9, hm(9), hm(12)),
  ev('w26', 'company', 'Beta toast', 9, hm(16, 30), hm(17, 30), {place: 'Roof'}),
  ev('w27', 'life', 'Bike to the lighthouse', 10, hm(10), hm(13)),
  // The week after
  ev('n1', 'team', 'Monday kickoff', 12, hm(9, 30), hm(10), {place: 'Room Birch'}),
  ev('n2', 'customer', 'Press briefing dry run', 13, hm(11), hm(12), {isVideo: true}),
  ev('n3', 'life', 'Physio', 13, hm(17), hm(17, 45), {place: 'Pine Street Clinic'}),
  ev('n4', 'company', 'Flight to Denver', 14, hm(7, 15), hm(9, 45), {place: 'Gate B12'}),
  ev('n5', 'company', 'Offsite sessions', 15, hm(9), hm(16)),
  ev('n6', 'company', 'Offsite dinner', 15, hm(19), hm(21), {place: 'Tavernetta'}),
];

interface Task {
  id: string;
  title: string;
  length: number;
  calendar: CalendarId;
}

const INITIAL_TASKS: Task[] = [
  {id: 't1', title: 'Reply to Northwind’s contract edits', length: 30, calendar: 'customer'},
  {id: 't2', title: 'Outline the July update', length: 60, calendar: 'focus'},
  {id: 't3', title: 'Book flights for the offsite', length: 15, calendar: 'life'},
  {id: 't4', title: 'Review Mei’s migration plan', length: 45, calendar: 'team'},
];

// ============= LAYOUT MATH =============

interface Placed {
  event: WeekEvent;
  column: number;
  /** Edges as a share of the day column. */
  left: number;
  right: number;
  /** Minutes that stay in view before a later event covers this one. */
  clear: number;
}

/** A later event may cover an earlier one once this much of it has been seen. */
const TITLE_MINUTES = 30;

function layoutDay(events: WeekEvent[], isCascading: boolean): Placed[] {
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end || a.id.localeCompare(b.id));
  const placed: Placed[] = [];
  let group: Placed[] = [];
  let groupEnd = -1;
  const settle = () => {
    const columns = Math.max(0, ...group.map(item => item.column)) + 1;
    const step = isCascading && columns > 1 ? (columns === 2 ? 0.4 : 0.8 / columns) : 1 / columns;
    for (const item of group) {
      const beside = group.filter(
        other =>
          other.column > item.column && other.event.start < item.event.end && other.event.end > item.event.start,
      );
      const blockers = isCascading
        ? beside.filter(other => other.event.start - item.event.start < TITLE_MINUTES)
        : beside;
      item.left = item.column * step;
      item.right = blockers.length === 0 ? 1 : Math.min(...blockers.map(other => other.column)) * step;
      item.clear = Math.min(
        item.event.end - item.event.start,
        ...beside.filter(other => !blockers.includes(other)).map(other => other.event.start - item.event.start),
      );
    }
    placed.push(...group);
    group = [];
  };
  for (const event of sorted) {
    if (event.start >= groupEnd && group.length > 0) settle();
    if (group.length === 0) groupEnd = -1;
    let column = 0;
    while (group.some(item => item.column === column && item.event.end > event.start)) column++;
    group.push({event, column, left: 0, right: 1, clear: 0});
    groupEnd = Math.max(groupEnd, event.end);
  }
  settle();
  return placed;
}

/** First gap that fits, looking at working hours from now on. */
function firstGap(events: WeekEvent[], length: number, now: number): {day: number; start: number} | null {
  for (let day = TODAY; day < TODAY + 12; day++) {
    const {weekday} = civil(day);
    if (weekday === 0 || weekday === 6) continue;
    const open = day === TODAY ? Math.ceil((now + 5) / 15) * 15 : hm(9);
    for (let start = Math.max(open, hm(9)); start + length <= hm(18); start += 15) {
      if (!events.some(e => e.day === day && e.start < start + length && e.end > start)) return {day, start};
    }
  }
  return null;
}

const snap = (minute: number) => Math.round(minute / 15) * 15;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

// ============= STYLES =============

const HOUR = 56;
const GUTTER = 56;

const PALETTE = {
  '--tp-brand': 'light-dark(#5B4BD6, #A79BFF)',
  '--tp-on-brand': 'light-dark(#FFFFFF, #130C3D)',
  '--tp-now': 'light-dark(#E5382A, #FF6F61)',
  '--tp-on-now': 'light-dark(#FFFFFF, #2F0703)',
  '--tp-today': 'light-dark(rgba(91, 75, 214, 0.035), rgba(167, 155, 255, 0.05))',
  '--tp-off': 'light-dark(rgba(5, 54, 89, 0.028), rgba(0, 0, 0, 0.16))',
  '--tp-line': 'light-dark(rgba(5, 54, 89, 0.09), rgba(242, 244, 246, 0.08))',
  '--tp-team-fill': 'light-dark(#DDE8FF, #24365F)',
  '--tp-team-ink': 'light-dark(#173B8F, #CDDCFF)',
  '--tp-team-dot': 'light-dark(#3A6EE4, #7FA5FF)',
  '--tp-focus-fill': 'light-dark(#E8E3FD, #352C61)',
  '--tp-focus-ink': 'light-dark(#40309F, #DAD3FF)',
  '--tp-focus-dot': 'light-dark(#7461E8, #A79BFF)',
  '--tp-customer-fill': 'light-dark(#FDE6D3, #55341B)',
  '--tp-customer-ink': 'light-dark(#833B05, #FFD9BA)',
  '--tp-customer-dot': 'light-dark(#E07A1F, #FFA65C)',
  '--tp-life-fill': 'light-dark(#D8F1E1, #1D4634)',
  '--tp-life-ink': 'light-dark(#135A34, #BFF0D3)',
  '--tp-life-dot': 'light-dark(#26A162, #5CD095)',
  '--tp-company-fill': 'light-dark(#FBDFE8, #54293A)',
  '--tp-company-ink': 'light-dark(#8A1C46, #FFCDDD)',
  '--tp-company-dot': 'light-dark(#DB4A7E, #FF8DB3)',
} as CSSProperties;

function tint(id: CalendarId): CSSProperties {
  return {
    '--fill': \`var(--tp-\${id}-fill)\`,
    '--ink': \`var(--tp-\${id}-ink)\`,
    '--dot': \`var(--tp-\${id}-dot)\`,
  } as CSSProperties;
}

const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const enter = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(4px)'},
  to: {opacity: 1, transform: 'none'},
});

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
  title: {
    fontSize: {default: 22, [PHONE]: 19},
    lineHeight: '28px',
    letterSpacing: '-0.015em',
    whiteSpace: 'nowrap',
    minWidth: {default: 164, [PHONE]: 0},
  },
  soft: {color: 'var(--color-text-secondary)', fontWeight: 400},
  push: {marginInlineStart: 'auto'},

  scroller: {height: '100%', overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sticky: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 10,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  heads: {display: 'grid'},
  head: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    paddingBlock: 10,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '28px',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  headDate: {
    fontSize: 20,
    fontWeight: 600,
    letterSpacing: '-0.01em',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  headPast: {color: 'var(--color-text-secondary)', fontWeight: 500},
  headToday: {
    minWidth: 28,
    boxSizing: 'border-box',
    paddingInline: 6,
    textAlign: 'center',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--tp-brand)',
    color: 'var(--tp-on-brand)',
    fontSize: 17,
  },
  headLoad: {marginInlineStart: 'auto', fontSize: 12, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},

  allDay: {display: 'grid', position: 'relative', rowGap: 3, paddingBlockEnd: 5, alignItems: 'center'},
  allDayLabel: {
    gridColumn: 1,
    gridRow: 1,
    paddingInlineEnd: 8,
    textAlign: 'end',
    fontSize: 11,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  allDayBar: {
    height: 20,
    boxSizing: 'border-box',
    marginInline: 3,
    paddingInline: 7,
    borderRadius: 6,
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  fromBefore: {borderStartStartRadius: 0, borderEndStartRadius: 0, marginInlineStart: 0},
  toAfter: {borderStartEndRadius: 0, borderEndEndRadius: 0, marginInlineEnd: 0},

  grid: {display: 'grid', position: 'relative', height: 24 * HOUR},
  gutter: {position: 'relative'},
  hourLabel: {
    position: 'absolute',
    insetInlineEnd: 8,
    fontSize: 11,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  nowLabel: {
    position: 'absolute',
    insetInlineEnd: 4,
    zIndex: 4,
    paddingInline: 5,
    borderRadius: 'var(--radius-full)',
    fontSize: 11,
    lineHeight: '18px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    backgroundColor: 'var(--tp-now)',
    color: 'var(--tp-on-now)',
  },
  column: {
    position: 'relative',
    minWidth: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--tp-line)',
    backgroundImage: \`repeating-linear-gradient(to bottom, var(--tp-line) 0, var(--tp-line) 1px, transparent 1px, transparent \${HOUR}px)\`,
    cursor: 'cell',
    userSelect: 'none',
  },
  columnToday: {backgroundColor: 'var(--tp-today)'},
  columnWeekend: {backgroundColor: 'var(--tp-off)'},
  nowLine: {
    position: 'absolute',
    insetInline: 0,
    height: 0,
    zIndex: 6,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--tp-now)',
    opacity: 0.35,
    pointerEvents: 'none',
  },
  nowLineToday: {borderBlockStartWidth: 2, marginBlockStart: -1, opacity: 1},
  nowDot: {
    position: 'absolute',
    insetInlineStart: -5,
    insetBlockStart: -6,
    width: 10,
    height: 10,
    borderRadius: '50%',
    backgroundColor: 'var(--tp-now)',
  },

  block: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    minWidth: 0,
    overflow: 'hidden',
    paddingBlock: 3,
    paddingInlineStart: 10,
    paddingInlineEnd: 6,
    borderRadius: 7,
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
    fontSize: 12,
    lineHeight: '16px',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 1,
    boxShadow: '0 0 0 1.5px var(--color-background-surface)',
    touchAction: 'pan-y',
  },
  blockTight: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingBlock: 0},
  blockPast: {
    backgroundColor: 'color-mix(in srgb, var(--fill) 62%, var(--color-background-surface))',
    color: 'color-mix(in srgb, var(--ink) 72%, var(--color-background-surface))',
  },
  blockTentative: {
    backgroundImage:
      'repeating-linear-gradient(135deg, transparent 0, transparent 5px, var(--color-background-surface) 5px, var(--color-background-surface) 7px)',
  },
  blockOn: {backgroundColor: 'var(--dot)', color: 'var(--color-background-surface)', backgroundImage: 'none'},
  blockHeld: {cursor: 'grabbing', boxShadow: 'var(--shadow-high)'},
  stripe: {position: 'absolute', insetBlock: 4, insetInlineStart: 4, width: 3, borderRadius: 2, backgroundColor: 'var(--dot)'},
  stripeOn: {backgroundColor: 'currentColor', opacity: 0.6},
  blockTitle: {
    fontWeight: 600,
    minWidth: 0,
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
    flexShrink: 0,
  },
  blockTitleOne: {display: 'block', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 1},
  blockTime: {
    fontVariantNumeric: 'tabular-nums',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  resize: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: 7, cursor: 'ns-resize'},

  strip: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    paddingInline: 8,
    paddingBlock: 6,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  stripDay: {
    appearance: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    padding: 0,
    paddingBlock: 4,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
    borderRadius: 'var(--radius-element)',
  },
  stripDate: {
    display: 'grid',
    placeItems: 'center',
    width: 34,
    height: 34,
    borderRadius: '50%',
    fontSize: 16,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  stripToday: {color: 'var(--tp-brand)'},
  stripOn: {backgroundColor: 'var(--tp-brand)', color: 'var(--tp-on-brand)'},
  stripDots: {display: 'flex', gap: 2, height: 4},
  stripDot: {width: 4, height: 4, borderRadius: '50%', backgroundColor: 'var(--dot)'},
  phoneBody: {display: 'flex', flexDirection: 'column', height: '100%'},
  grow: {flexGrow: 1, minHeight: 0, minWidth: 0},

  panel: {display: 'flex', flexDirection: 'column', gap: 28, padding: 16},
  panelEvent: {
    gap: 20,
    animationName: enter,
    animationDuration: {default: '160ms', [CALM]: '0s'},
  },
  section: {display: 'flex', flexDirection: 'column', gap: 10},
  sectionHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  sectionTitle: {fontSize: 14, lineHeight: '20px'},
  muted: {color: 'var(--color-text-secondary)', margin: 0},
  small: {fontSize: 12, lineHeight: '16px'},
  numbers: {fontVariantNumeric: 'tabular-nums'},

  nowCard: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: 14,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
  },
  nowTop: {display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, fontVariantNumeric: 'tabular-nums'},
  nowTitle: {
    appearance: 'none',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 19,
    lineHeight: '24px',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    borderRadius: 4,
  },
  track: {height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'var(--color-background-surface)'},
  trackFill: {height: '100%', borderRadius: 2, backgroundColor: 'var(--dot)', transitionProperty: 'width', transitionDuration: '300ms'},
  nowEnd: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  join: {
    appearance: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingBlock: 0,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--dot)',
    color: 'var(--color-background-surface)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    filter: {default: 'none', [HOVER]: {default: 'none', ':hover': 'brightness(0.94)'}},
    outline: RING,
    outlineOffset: 2,
  },

  tasks: {display: 'flex', flexDirection: 'column'},
  task: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    paddingBlock: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  check: {
    appearance: 'none',
    width: 18,
    height: 18,
    padding: 0,
    boxSizing: 'border-box',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--dot)',
    borderRadius: '50%',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--fill)'},
    },
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  taskWords: {display: 'flex', flexDirection: 'column', minWidth: 0},
  legend: {display: 'flex', flexWrap: 'wrap', gap: 6},
  chip: {
    appearance: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: {default: 28, [PHONE]: 40},
    paddingBlock: 0,
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  chipOff: {
    backgroundColor: 'transparent',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
  },
  dot: {width: 8, height: 8, flexShrink: 0, borderRadius: '50%', backgroundColor: 'var(--dot)'},
  dotOff: {backgroundColor: 'var(--color-border-emphasized)'},

  back: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginInline: -4, marginBlock: -4},
  nameInput: {
    appearance: 'none',
    width: '100%',
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    lineHeight: '28px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
    outline: 'none',
    borderBlockEndWidth: 2,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: {default: 'transparent', ':focus': 'var(--dot)', [HOVER]: {default: 'transparent', ':hover': 'var(--color-border-emphasized)', ':focus': 'var(--dot)'}},
    fieldSizing: 'content',
    resize: 'none',
  },
  when: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto auto',
    alignItems: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
    fontVariantNumeric: 'tabular-nums',
  },
  whenDay: {fontWeight: 600},
  step: {
    appearance: 'none',
    display: 'grid',
    placeItems: 'center',
    width: {default: 30, [PHONE]: 44},
    height: {default: 30, [PHONE]: 44},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-background-surface)',
      [HOVER]: {default: 'var(--color-background-surface)', ':hover': 'var(--dot)'},
    },
    color: {
      default: 'inherit',
      [HOVER]: {default: 'inherit', ':hover': 'var(--color-background-surface)'},
    },
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  fact: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  factIcon: {display: 'flex', color: 'var(--color-text-secondary)', flexShrink: 0},
  guest: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 32},
  guestName: {flexGrow: 1, minWidth: 0},
  clash: {
    display: 'flex',
    gap: 8,
    margin: 0,
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-warning-muted)',
    color: 'var(--color-text-warning)',
    fontSize: 13,
    lineHeight: '18px',
  },
});

// ============= PIECES =============

function TempoMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--tp-brand)" />
      <g stroke="var(--tp-on-brand)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M8 12v7" opacity="0.55" />
        <path d="M14 8v9" />
        <path d="M20 13v6" opacity="0.55" />
      </g>
    </svg>
  );
}

function ReplyMark({reply}: {reply: Reply}) {
  const color =
    reply === 'yes'
      ? 'var(--tp-life-dot)'
      : reply === 'no'
        ? 'var(--tp-company-dot)'
        : reply === 'maybe'
          ? 'var(--tp-customer-dot)'
          : 'var(--color-border-emphasized)';
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      {reply === 'waiting' ? (
        <circle cx="7" cy="7" r="5.8" fill="none" stroke={color} strokeWidth="1.6" strokeDasharray="2.4 2.2" />
      ) : (
        <circle cx="7" cy="7" r="7" fill={color} />
      )}
      {reply !== 'waiting' && (
        <path
          d={reply === 'yes' ? 'M4 7.3l2 2 4-4.4' : reply === 'no' ? 'M4.8 4.8l4.4 4.4M9.2 4.8L4.8 9.2' : 'M4.2 7h5.6'}
          fill="none"
          stroke="var(--color-background-surface)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

interface EventPanelProps {
  event: WeekEvent;
  clashes: WeekEvent[];
  onChange: (patch: Partial<WeekEvent>) => void;
  onMove: (minutes: number) => void;
  onJoin: () => void;
  onDelete: () => void;
  onClose: () => void;
  isBare: boolean;
}

function EventPanel({event, clashes, onChange, onMove, onJoin, onDelete, onClose, isBare}: EventPanelProps) {
  const isNew = event.title === '';
  const going = event.guests?.filter(([, reply]) => reply === 'yes').length ?? 0;
  return (
    <div style={tint(event.calendar)} {...stylex.props(s.panel, s.panelEvent)}>
      <div {...stylex.props(s.back)}>
        {isBare ? (
          <span />
        ) : (
          <Button
            label="Back"
            variant="ghost"
            size="sm"
            icon={<Icon icon={ArrowLeftIcon} size="sm" />}
            onClick={onClose}
          />
        )}
        <IconButton
          label="Delete event"
          variant="ghost"
          size="sm"
          icon={<Icon icon={Trash2Icon} size="sm" />}
          onClick={onDelete}
        />
      </div>
      <textarea
        key={event.id}
        rows={1}
        aria-label="Event name"
        placeholder="Name this event"
        value={event.title}
        autoFocus={isNew}
        onChange={e => onChange({title: e.target.value.replace(/\\n/g, '')})}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        {...stylex.props(s.nameInput)}
      />
      <div {...stylex.props(s.when)}>
        <div>
          <div {...stylex.props(s.whenDay)}>{shortDay(event.day)}</div>
          <div>{timeRange(event.start, event.end)}</div>
        </div>
        <button type="button" aria-label="15 minutes earlier" onClick={() => onMove(-15)} {...stylex.props(s.step)}>
          <Icon icon={ChevronUpIcon} size="sm" color="inherit" />
        </button>
        <button type="button" aria-label="15 minutes later" onClick={() => onMove(15)} {...stylex.props(s.step)}>
          <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
        </button>
      </div>
      {clashes.length > 0 && (
        <p {...stylex.props(s.clash)}>
          Overlaps {clashes.map(other => other.title || 'an unnamed event').join(' and ')}.
        </p>
      )}
      {(event.isVideo || event.place) && (
        <div {...stylex.props(s.section)}>
          {event.isVideo && (
            <button type="button" onClick={onJoin} {...stylex.props(s.join)} style={{alignSelf: 'flex-start'}}>
              <Icon icon={VideoIcon} size="sm" color="inherit" />
              Join call
            </button>
          )}
          {event.place && (
            <div {...stylex.props(s.fact)}>
              <span {...stylex.props(s.factIcon)}>
                <Icon icon={MapPinIcon} size="sm" color="inherit" />
              </span>
              {event.place}
            </div>
          )}
        </div>
      )}
      {event.guests && (
        <div {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={3} xstyle={s.sectionTitle}>
              Guests
            </Heading>
            <span {...stylex.props(s.muted, s.small)}>
              {going} of {event.guests.length} going
            </span>
          </div>
          <div>
            {event.guests.map(([name, reply]) => (
              <div key={name} {...stylex.props(s.guest)}>
                <Avatar name={name} size={24} />
                <span {...stylex.props(s.guestName)}>{name}</span>
                <ReplyMark reply={reply} />
                <span {...stylex.props(s.muted, s.small)}>{REPLIES[reply]}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <TextArea
        label="Notes"
        rows={3}
        placeholder="Add an agenda or a link"
        value={event.note ?? ''}
        onChange={note => onChange({note})}
      />
      <Selector
        label="Calendar"
        value={event.calendar}
        onChange={value => onChange({calendar: value as CalendarId})}
        options={CALENDARS.map(c => ({value: c.id, label: c.name}))}
      />
    </div>
  );
}

// ============= PAGE =============

type View = 'week' | 'work' | 'day';
type Gesture = {id: string; day: number; start: number; end: number};

function WeekPage() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isDocked = useMediaQuery('(min-width: 1100px)', true);

  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [cursor, setCursor] = useState(TODAY);
  const [chosenView, setChosenView] = useState<View>('week');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [off, setOff] = useState<Set<CalendarId>>(() => new Set());
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [ticks, setTicks] = useState(0);

  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const didDrag = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => setTicks(t => t + 1), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const now = Math.min(1439, OPENING_MINUTE + Math.floor(ticks / 4));

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = (hm(8) / 60) * HOUR - 14;
  }, [isPhone]);

  const view: View = isPhone ? 'day' : chosenView;
  const sunday = weekStart(cursor);
  const days =
    view === 'day'
      ? [cursor]
      : view === 'work'
        ? [1, 2, 3, 4, 5].map(i => sunday + i)
        : [0, 1, 2, 3, 4, 5, 6].map(i => sunday + i);

  const visible = useMemo(
    () =>
      events
        .filter(event => !off.has(event.calendar))
        .map(event => (gesture?.id === event.id ? {...event, ...gesture} : event)),
    [events, off, gesture],
  );

  const selected = events.find(event => event.id === selectedId) ?? null;
  const clashes = selected
    ? events.filter(
        e => e.id !== selected.id && e.day === selected.day && e.start < selected.end && e.end > selected.start,
      )
    : [];

  const todays = events.filter(e => e.day === TODAY).sort((a, b) => a.start - b.start);
  const current = todays.find(e => e.start <= now && e.end > now);
  const next = todays.find(e => e.start > now);
  const lead = current ?? next;

  const patch = (id: string, change: Partial<WeekEvent>) =>
    setEvents(all => all.map(e => (e.id === id ? {...e, ...change} : e)));

  const shift = (event: WeekEvent, minutes: number, daysBy = 0) => {
    const length = event.end - event.start;
    const start = clamp(event.start + minutes, 0, 1440 - length);
    patch(event.id, {start, end: start + length, day: event.day + daysBy});
  };

  const select = (id: string) => {
    setSelectedId(id);
    setIsPanelOpen(true);
  };
  const close = () => {
    if (selected?.title === '') patch(selected.id, {title: 'Untitled'});
    setSelectedId(null);
    setIsPanelOpen(false);
  };

  const add = (day: number, start: number, end: number) => {
    const id = \`new-\${nextId.current++}\`;
    setEvents(all => [...all, {id, title: '', calendar: 'team', day, start, end}]);
    select(id);
    return id;
  };

  const remove = (event: WeekEvent) => {
    setEvents(all => all.filter(e => e.id !== event.id));
    setSelectedId(null);
    setIsPanelOpen(false);
    toast({
      body: \`Deleted \${event.title || 'the new event'}\`,
      endContent: (
        <Button label="Undo" variant="ghost" size="sm" onClick={() => setEvents(all => [...all, event])} />
      ),
    });
  };

  /** Pointer position as a day and a minute. */
  const locate = (x: number, y: number) => {
    const box = grid.current?.getBoundingClientRect();
    if (!box) return null;
    const width = (box.width - GUTTER) / days.length;
    const index = clamp(Math.floor((x - box.left - GUTTER) / width), 0, days.length - 1);
    return {day: days[index], minute: clamp(((y - box.top) / HOUR) * 60, 0, 1440)};
  };

  const track = (e: ReactPointerEvent, onMove: (x: number, y: number) => void, onEnd: (moved: boolean) => void) => {
    const startX = e.clientX;
    const startY = e.clientY;
    didDrag.current = false;
    const move = (p: PointerEvent) => {
      if (!didDrag.current && Math.hypot(p.clientX - startX, p.clientY - startY) < 4) return;
      didDrag.current = true;
      onMove(p.clientX, p.clientY);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      onEnd(didDrag.current);
      window.setTimeout(() => (didDrag.current = false), 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const beginEvent = (e: ReactPointerEvent, event: WeekEvent, mode: 'move' | 'resize') => {
    e.stopPropagation();
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const origin = locate(e.clientX, e.clientY);
    if (!origin) return;
    const length = event.end - event.start;
    let last: Gesture | null = null;
    track(
      e,
      (x, y) => {
        const at = locate(x, y);
        if (!at) return;
        const delta = snap(at.minute - origin.minute);
        if (mode === 'resize') {
          last = {id: event.id, day: event.day, start: event.start, end: clamp(event.end + delta, event.start + 15, 1440)};
        } else {
          const start = clamp(event.start + delta, 0, 1440 - length);
          last = {id: event.id, day: event.day + at.day - origin.day, start, end: start + length};
        }
        setGesture(last);
      },
      moved => {
        if (moved && last) {
          const {day, start, end} = last;
          patch(event.id, {day, start, end});
        }
        setGesture(null);
      },
    );
  };

  const beginCreate = (e: ReactPointerEvent, day: number) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const at = locate(e.clientX, e.clientY);
    if (!at) return;
    if (selected?.title === '') patch(selected.id, {title: 'Untitled'});
    const from = Math.floor(at.minute / 15) * 15;
    let id: string | null = null;
    track(
      e,
      (x, y) => {
        const over = locate(x, y);
        if (!over) return;
        const edge = snap(over.minute);
        const start = Math.min(from, edge);
        const end = Math.max(from + 15, edge);
        if (id == null) id = add(day, start, end);
        else patch(id, {start, end});
      },
      moved => {
        if (!moved) add(day, Math.floor(at.minute / 30) * 30, Math.min(1440, Math.floor(at.minute / 30) * 30 + 60));
      },
    );
  };

  const onEventKey = (e: ReactKeyboardEvent, event: WeekEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(event.id);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      shift(event, e.key === 'ArrowUp' ? -15 : 15);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      shift(event, 0, e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove(event);
    }
  };

  const plan = (task: Task) => {
    const gap = firstGap(events, task.length, now);
    if (!gap) return;
    const id = \`task-\${task.id}\`;
    setEvents(all => [
      ...all,
      {id, title: task.title, calendar: task.calendar, day: gap.day, start: gap.start, end: gap.start + task.length},
    ]);
    setTasks(all => all.filter(t => t.id !== task.id));
    setCursor(gap.day);
    toast({
      body: \`Planned for \${gap.day === TODAY ? 'today' : shortDay(gap.day)}, \${timeRange(gap.start, gap.start + task.length)}\`,
      endContent: (
        <Button
          label="Undo"
          variant="ghost"
          size="sm"
          onClick={() => {
            setEvents(all => all.filter(e => e.id !== id));
            setTasks(all => [...all, task]);
          }}
        />
      ),
    });
  };

  const finishTask = (task: Task) => {
    setTasks(all => all.filter(t => t.id !== task.id));
    toast({
      body: 'Done',
      endContent: <Button label="Undo" variant="ghost" size="sm" onClick={() => setTasks(all => [...all, task])} />,
    });
  };

  const join = (event: WeekEvent) => toast({body: \`Joining \${event.title}\`});

  const step = view === 'day' ? 1 : 7;
  const first = civil(days[0]);
  const last = civil(days[days.length - 1]);
  const title =
    first.month === last.month
      ? \`\${MONTHS[first.month]}\`
      : \`\${MONTHS[first.month].slice(0, 3)} to \${MONTHS[last.month].slice(0, 3)}\`;

  // ---- all-day lanes ----
  const barDays = days;
  const bars = ALL_DAY.filter(
    bar => !off.has(bar.calendar) && bar.from <= barDays[barDays.length - 1] && bar.to >= barDays[0],
  );
  const laneEnds: number[] = [];
  const placedBars = bars.map(bar => {
    const from = Math.max(0, bar.from - barDays[0]);
    const to = Math.min(barDays.length - 1, bar.to - barDays[0]);
    let lane = 0;
    while (laneEnds[lane] != null && laneEnds[lane] >= from) lane++;
    laneEnds[lane] = to;
    return {bar, from, to, lane};
  });

  const template = \`\${GUTTER}px repeat(\${days.length}, minmax(0, 1fr))\`;
  const hasToday = days.includes(TODAY);
  const nowTop = (now / 60) * HOUR;

  // ---- panel ----
  const overview = (
    <div {...stylex.props(s.panel)}>
      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            {current ? 'Now' : 'Next'}
          </Heading>
          <span {...stylex.props(s.muted, s.small, s.numbers)}>{timeLabel(now)}</span>
        </div>
        {lead ? (
          <div style={tint(lead.calendar)} {...stylex.props(s.nowCard)}>
            <div>
              <button type="button" onClick={() => select(lead.id)} {...stylex.props(s.nowTitle)}>
                {lead.title || 'Untitled'}
              </button>
              <div {...stylex.props(s.nowTop)}>
                <span>{timeRange(lead.start, lead.end)}</span>
                <span>
                  {current ? \`\${lengthLabel(lead.end - now)} left\` : \`in \${lengthLabel(lead.start - now)}\`}
                </span>
              </div>
            </div>
            {current && (
              <div
                role="progressbar"
                aria-label="Time used"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(((now - lead.start) / (lead.end - lead.start)) * 100)}
                {...stylex.props(s.track)}>
                <div
                  {...stylex.props(s.trackFill)}
                  style={{width: \`\${((now - lead.start) / (lead.end - lead.start)) * 100}%\`}}
                />
              </div>
            )}
            <div {...stylex.props(s.nowEnd)}>
              <span>{lead.place ?? (lead.isVideo ? 'Video call' : 'No place set')}</span>
              {lead.isVideo && (
                <button type="button" onClick={() => join(lead)} {...stylex.props(s.join)}>
                  <Icon icon={VideoIcon} size="sm" color="inherit" />
                  Join
                </button>
              )}
            </div>
          </div>
        ) : (
          <p {...stylex.props(s.muted)}>Nothing else today.</p>
        )}
        {current && next && (
          <p {...stylex.props(s.muted, s.small, s.numbers)}>
            Then {next.title || 'Untitled'} at {timeLabel(next.start)}
          </p>
        )}
      </section>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            To plan
          </Heading>
          <span {...stylex.props(s.muted, s.small)}>
            {tasks.length === 0 ? '' : lengthLabel(tasks.reduce((sum, t) => sum + t.length, 0))}
          </span>
        </div>
        {tasks.length === 0 ? (
          <p {...stylex.props(s.muted)}>Everything has a time.</p>
        ) : (
          <div {...stylex.props(s.tasks)}>
            {tasks.map(task => {
              const gap = firstGap(events, task.length, now);
              return (
                <div key={task.id} style={tint(task.calendar)} {...stylex.props(s.task)}>
                  <button
                    type="button"
                    aria-label={\`Mark \${task.title} done\`}
                    onClick={() => finishTask(task)}
                    {...stylex.props(s.check)}
                  />
                  <span {...stylex.props(s.taskWords)}>
                    <span>{task.title}</span>
                    <span {...stylex.props(s.muted, s.small, s.numbers)}>
                      {lengthLabel(task.length)}
                      {gap &&
                        \`, fits \${gap.day === TODAY ? 'today' : WEEKDAYS[civil(gap.day).weekday].slice(0, 3)} at \${timeLabel(gap.start)}\`}
                    </span>
                  </span>
                  <Button
                    label={\`Plan \${task.title}\`}
                    variant="secondary"
                    size="sm"
                    isDisabled={!gap}
                    onClick={() => plan(task)}>
                    Plan
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section {...stylex.props(s.section)}>
        <Heading level={2} xstyle={s.sectionTitle}>
          Calendars
        </Heading>
        <div {...stylex.props(s.legend)}>
          {CALENDARS.map(calendar => {
            const isOn = !off.has(calendar.id);
            return (
              <button
                key={calendar.id}
                type="button"
                aria-pressed={isOn}
                style={tint(calendar.id)}
                onClick={() =>
                  setOff(all => {
                    const copy = new Set(all);
                    if (!copy.delete(calendar.id)) copy.add(calendar.id);
                    return copy;
                  })
                }
                {...stylex.props(s.chip, !isOn && s.chipOff)}>
                <span {...stylex.props(s.dot, !isOn && s.dotOff)} />
                {calendar.name}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );

  const panel = selected ? (
    <EventPanel
      event={selected}
      clashes={clashes}
      onChange={change => patch(selected.id, change)}
      onMove={minutes => shift(selected, minutes)}
      onJoin={() => join(selected)}
      onDelete={() => remove(selected)}
      onClose={close}
      isBare={!isDocked}
    />
  ) : (
    overview
  );

  const hourGrid = (
    <div ref={scroller} {...stylex.props(s.scroller)}>
      <div {...stylex.props(s.sticky)}>
        {!isPhone && (
          <div style={{gridTemplateColumns: template}} {...stylex.props(s.heads)}>
            <span />
            {days.map(day => {
              const c = civil(day);
              const booked = visible.filter(e => e.day === day).reduce((sum, e) => sum + e.end - e.start, 0);
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={\`\${dayName(day)}, open day\`}
                  aria-current={day === TODAY ? 'date' : undefined}
                  onClick={() => {
                    setCursor(day);
                    setChosenView(view === 'day' ? 'week' : 'day');
                  }}
                  {...stylex.props(s.head)}>
                  <span
                    {...stylex.props(s.headDate, day < TODAY && s.headPast, day === TODAY && s.headToday)}>
                    {c.date}
                  </span>
                  {WEEKDAYS[c.weekday].slice(0, 3)}
                  {booked > 0 && (
                    <span {...stylex.props(s.headLoad)}>
                      {booked % 60 === 0 ? booked / 60 : (booked / 60).toFixed(1)}h
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        {placedBars.length > 0 && (
          <div
            style={{gridTemplateColumns: template, paddingBlockStart: isPhone ? 5 : 0}}
            {...stylex.props(s.allDay)}>
            <span {...stylex.props(s.allDayLabel)}>All day</span>
            {placedBars.map(({bar, from, to, lane}) => (
              <span
                key={bar.id}
                title={bar.title}
                style={{...tint(bar.calendar), gridColumn: \`\${from + 2} / \${to + 3}\`, gridRow: lane + 1}}
                {...stylex.props(
                  s.allDayBar,
                  bar.from < days[0] && s.fromBefore,
                  bar.to > days[days.length - 1] && s.toAfter,
                )}>
                {bar.title}
              </span>
            ))}
          </div>
        )}
      </div>

      <div ref={grid} style={{gridTemplateColumns: template}} {...stylex.props(s.grid)}>
        <div aria-hidden="true" {...stylex.props(s.gutter)}>
          {Array.from({length: 23}, (_, i) => {
            const hour = i + 1;
            if (hasToday && Math.abs(hour * 60 - now) < 14) return null;
            return (
              <span key={hour} style={{top: hour * HOUR - 8}} {...stylex.props(s.hourLabel)}>
                {hour % 12 === 0 ? 12 : hour % 12} {hour < 12 ? 'AM' : 'PM'}
              </span>
            );
          })}
          {hasToday && (
            <span style={{top: nowTop - 9}} {...stylex.props(s.nowLabel)}>
              {timeLabel(now).slice(0, -3)}
            </span>
          )}
        </div>
        {days.map(day => {
          const {weekday} = civil(day);
          return (
            <div
              key={day}
              onPointerDown={e => beginCreate(e, day)}
              {...stylex.props(
                s.column,
                (weekday === 0 || weekday === 6) && s.columnWeekend,
                day === TODAY && days.length > 1 && s.columnToday,
              )}>
              {hasToday && (
                <div style={{top: nowTop}} {...stylex.props(s.nowLine, day === TODAY && s.nowLineToday)}>
                  {day === TODAY && <span {...stylex.props(s.nowDot)} />}
                </div>
              )}
              {layoutDay(visible.filter(e => e.day === day), days.length > 1).map(({event, column, left, right, clear}) => {
                const height = ((event.end - event.start) / 60) * HOUR;
                const seen = (clear / 60) * HOUR;
                const isTight = height < 36;
                const isOn = event.id === selectedId;
                const isPast = day < TODAY || (day === TODAY && event.end <= now);
                return (
                  <div
                    key={event.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isOn}
                    aria-label={\`\${event.title || 'New event'}, \${dayName(day)}, \${timeRange(event.start, event.end)}\`}
                    style={{
                      ...tint(event.calendar),
                      top: (event.start / 60) * HOUR + 1,
                      height: Math.max(13, height - 2),
                      insetInlineStart: \`calc(\${left * 100}% + 2px)\`,
                      width: \`calc(\${(right - left) * 100}% - \${right === 1 ? 6 : 3}px)\`,
                      zIndex: gesture?.id === event.id ? 8 : 1 + column,
                    }}
                    onPointerDown={e => beginEvent(e, event, 'move')}
                    onClick={() => {
                      if (!didDrag.current) select(event.id);
                    }}
                    onKeyDown={e => onEventKey(e, event)}
                    {...stylex.props(
                      s.block,
                      isTight && s.blockTight,
                      isPast && s.blockPast,
                      event.isTentative && s.blockTentative,
                      isOn && s.blockOn,
                      gesture?.id === event.id && s.blockHeld,
                    )}>
                    <span {...stylex.props(s.stripe, isOn && s.stripeOn)} />
                    <span
                      style={height < 20 ? {fontSize: 11, lineHeight: '12px'} : undefined}
                      {...stylex.props(s.blockTitle, (isTight || seen < 52) && s.blockTitleOne)}>
                      {event.title || 'New event'}
                    </span>
                    {!isTight && seen >= 36 && (
                      <span {...stylex.props(s.blockTime)}>
                        {right - left < 0.5 && !isPhone ? timeLabel(event.start) : timeRange(event.start, event.end)}
                      </span>
                    )}
                    {seen >= 76 && event.place && (
                      <span {...stylex.props(s.blockTime)}>{event.place}</span>
                    )}
                    {!isPhone && (
                      <span onPointerDown={e => beginEvent(e, event, 'resize')} {...stylex.props(s.resize)} />
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.frame)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider={!isPhone} padding={3}>
            <div {...stylex.props(s.header)}>
              {!isPhone && <TempoMark />}
              <Heading level={1} xstyle={s.title}>
                {title} <span {...stylex.props(s.soft)}>2026</span>
              </Heading>
              <IconButton
                label={view === 'day' ? 'Previous day' : 'Previous week'}
                variant="ghost"
                icon={<Icon icon={ChevronLeftIcon} size="sm" />}
                onClick={() => setCursor(cursor - step)}
              />
              <IconButton
                label={view === 'day' ? 'Next day' : 'Next week'}
                variant="ghost"
                icon={<Icon icon={ChevronRightIcon} size="sm" />}
                onClick={() => setCursor(cursor + step)}
              />
              {!isPhone && <Button label="Today" variant="secondary" onClick={() => setCursor(TODAY)} />}
              <span {...stylex.props(s.push)} />
              {!isPhone && (
                <SegmentedControl label="View" value={chosenView} onChange={value => setChosenView(value as View)}>
                  <SegmentedControlItem value="day" label="Day" />
                  <SegmentedControlItem value="work" label="Weekdays" />
                  <SegmentedControlItem value="week" label="Week" />
                </SegmentedControl>
              )}
              {!isDocked && (
                <IconButton
                  label="Now and to plan"
                  variant="ghost"
                  icon={<Icon icon={ListTodoIcon} size="sm" />}
                  onClick={() => {
                    setSelectedId(null);
                    setIsPanelOpen(true);
                  }}
                />
              )}
              <IconButton
                label="New event"
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => {
                  const day = days.includes(TODAY) ? TODAY : days[0];
                  const start = day === TODAY ? Math.ceil(now / 30) * 30 : hm(9);
                  add(day, Math.min(start, 1380), Math.min(start, 1380) + 60);
                }}
              />
            </div>
          </LayoutHeader>
        }
        end={
          isDocked ? (
            <LayoutPanel
              width={328}
              padding={0}
              hasDivider
              isScrollable
              label={selected ? 'Event details' : 'Now and to plan'}>
              {panel}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} label="Calendar">
            {isPhone ? (
              <div {...stylex.props(s.phoneBody)}>
                <div {...stylex.props(s.strip)}>
                  {[0, 1, 2, 3, 4, 5, 6].map(i => {
                    const day = sunday + i;
                    const kinds = Array.from(new Set(visible.filter(e => e.day === day).map(e => e.calendar)));
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-label={dayName(day)}
                        aria-pressed={day === cursor}
                        onClick={() => setCursor(day)}
                        {...stylex.props(s.stripDay)}>
                        {WEEKDAYS[i][0]}
                        <span
                          {...stylex.props(s.stripDate, day === TODAY && s.stripToday, day === cursor && s.stripOn)}>
                          {civil(day).date}
                        </span>
                        <span {...stylex.props(s.stripDots)}>
                          {kinds.slice(0, 4).map(kind => (
                            <span key={kind} style={tint(kind)} {...stylex.props(s.stripDot)} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div {...stylex.props(s.grow)}>{hourGrid}</div>
              </div>
            ) : (
              hourGrid
            )}
          </LayoutContent>
        }
      />

      {isPhone && (
        <BottomSheet
          isOpen={isPanelOpen}
          onOpenChange={isOpen => !isOpen && close()}
          label={selected ? 'Event details' : 'Now and to plan'}
          padding={0}>
          <div style={PALETTE}>{panel}</div>
        </BottomSheet>
      )}
      {!isPhone && !isDocked && (
        <Drawer
          isOpen={isPanelOpen}
          onOpenChange={isOpen => !isOpen && close()}
          side={selected && days.indexOf(selected.day) >= days.length / 2 ? 'start' : 'end'}
          width={344}
          padding={0}
          hasScrim={false}
          label={selected ? 'Event details' : 'Now and to plan'}>
          <div style={PALETTE}>{panel}</div>
        </Drawer>
      )}
    </div>
  );
}

export default function CalendarWeekAgenda() {
  return (
    <ToastViewport position="bottomStart" inset={{start: 72}}>
      <WeekPage />
    </ToastViewport>
  );
}
`;export{e as default};