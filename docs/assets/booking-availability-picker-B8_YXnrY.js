var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tidewater: a public booking page. One host, one meeting, one decision.
 *
 * Frame: a single booking sheet centered on the page.
 *   pick     host rail 300 | month calendar (fill) | times 268
 *   details  host rail 300 | short form
 *   booked   a 560px confirmation with a calendar leaf
 *
 * Time model: every slot is an absolute minute counted from 1 July 2026 UTC.
 * The host works in New York hours; the chosen timezone only changes how a
 * slot is labelled and which calendar day it falls on, never which slot it is.
 *
 * Responsive contract:
 *   >=1024px  three columns; times scroll beside the calendar
 *   <1024px   the rail sits on top, calendar and times share the row below
 *   <720px    one column: host, calendar, then a two-up grid of times
 *
 * Fixture policy: "now" is 2 July 2026, 14:02 UTC. Fixed offsets, seeded
 * host calendar, no clocks, no network.
 */

import {useMemo, useRef, useState, type CSSProperties, type FormEvent} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {
  ArrowLeftIcon,
  CalendarIcon,
  CalendarPlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  GlobeIcon,
  PhoneIcon,
  VideoIcon,
} from 'lucide-react';

// ============= TIME =============

const DAY = 1440;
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

/** Day 0 is Wednesday 1 July 2026. */
const JULY_FIRST = Date.UTC(2026, 6, 1);

interface CivilDay {
  month: number;
  date: number;
  weekday: number;
}

function civil(day: number): CivilDay {
  const at = new Date(JULY_FIRST + day * 86_400_000);
  return {month: at.getUTCMonth(), date: at.getUTCDate(), weekday: at.getUTCDay()};
}

/** The visitor opens the page on 2 July. Maya asks for two days of notice. */
const NOW = DAY + 14 * 60 + 2;
const EARLIEST = NOW + 2 * DAY;
const LAST_DAY = 47;

interface Zone {
  id: string;
  city: string;
  region: string;
  offset: number;
}

const ZONES: Zone[] = [
  {id: 'la', city: 'Los Angeles', region: 'Americas', offset: -420},
  {id: 'denver', city: 'Denver', region: 'Americas', offset: -360},
  {id: 'chicago', city: 'Chicago', region: 'Americas', offset: -300},
  {id: 'ny', city: 'New York', region: 'Americas', offset: -240},
  {id: 'sp', city: 'São Paulo', region: 'Americas', offset: -180},
  {id: 'london', city: 'London', region: 'Europe and Africa', offset: 60},
  {id: 'berlin', city: 'Berlin', region: 'Europe and Africa', offset: 120},
  {id: 'nairobi', city: 'Nairobi', region: 'Europe and Africa', offset: 180},
  {id: 'mumbai', city: 'Mumbai', region: 'Asia and Pacific', offset: 330},
  {id: 'singapore', city: 'Singapore', region: 'Asia and Pacific', offset: 480},
  {id: 'tokyo', city: 'Tokyo', region: 'Asia and Pacific', offset: 540},
  {id: 'sydney', city: 'Sydney', region: 'Asia and Pacific', offset: 600},
];

const HOST_OFFSET = -240;
type Clock = '12' | '24';

function gmt(offset: number): string {
  const size = Math.abs(offset);
  const minutes = size % 60;
  return \`GMT\${offset < 0 ? '-' : '+'}\${Math.floor(size / 60)}\${minutes ? \`:\${String(minutes).padStart(2, '0')}\` : ''}\`;
}

function clockLabel(minuteOfDay: number, clock: Clock): string {
  const total = ((minuteOfDay % DAY) + DAY) % DAY;
  const hour = Math.floor(total / 60);
  const minute = String(total % 60).padStart(2, '0');
  if (clock === '24') return \`\${String(hour).padStart(2, '0')}:\${minute}\`;
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${minute} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function longDay(day: number): string {
  const c = civil(day);
  return \`\${WEEKDAYS[c.weekday]}, \${MONTHS[c.month]} \${c.date}\`;
}

// ============= AVAILABILITY =============

const DURATIONS = [15, 30, 45, 60];

function noise(n: number): number {
  const x = Math.sin(n * 78.233 + 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Meetings already in the host calendar, as [start, end] in New York time. */
function hostBusy(day: number): Array<[number, number]> {
  const blocks: Array<[number, number]> = [[720, 780]];
  const count = 2 + Math.floor(noise(day + 3) * 4);
  for (let i = 0; i < count; i++) {
    const start = 540 + Math.floor(noise(day * 7 + i * 13) * 15) * 30;
    blocks.push([start, start + (noise(day * 5 + i) > 0.5 ? 90 : 60)]);
  }
  return blocks;
}

const AWAY = new Set([2, 12, 13, 14, 29, 30]);

function buildSlots(duration: number, taken: number | null): number[] {
  const slots: number[] = [];
  const step = duration === 15 ? 15 : 30;
  for (let day = 1; day <= LAST_DAY; day++) {
    const {weekday} = civil(day);
    if (weekday === 0 || weekday === 6 || AWAY.has(day)) continue;
    const close = weekday === 5 ? 780 : 1050;
    const busy = hostBusy(day);
    for (let start = 540; start + duration <= close; start += step) {
      const end = start + duration;
      if (busy.some(([from, to]) => start < to && end > from)) continue;
      const at = day * DAY + start - HOST_OFFSET;
      if (at < EARLIEST) continue;
      if (taken != null && at < taken + 60 && at + duration > taken) continue;
      slots.push(at);
    }
  }
  return slots;
}

/** The visitor's own calendar, used only when they ask to compare. */
const MY_EVENTS: Array<{title: string; at: number; length: number}> = [
  {title: 'Team standup', at: 5 * DAY + 14 * 60, length: 30},
  {title: 'Budget review', at: 5 * DAY + 19 * 60, length: 60},
  {title: 'Team standup', at: 6 * DAY + 14 * 60, length: 30},
  {title: 'Lunch with Ines', at: 6 * DAY + 17 * 60, length: 60},
  {title: 'Hiring panel', at: 6 * DAY + 19 * 60, length: 90},
  {title: 'Team standup', at: 7 * DAY + 14 * 60, length: 30},
  {title: 'Dentist', at: 7 * DAY + 18 * 60, length: 60},
  {title: 'Team standup', at: 8 * DAY + 14 * 60, length: 30},
  {title: 'Roadmap draft', at: 8 * DAY + 15 * 60, length: 120},
];

function clashFor(at: number, duration: number): string | null {
  const hit = MY_EVENTS.find(event => at < event.at + event.length && at + duration > event.at);
  return hit ? hit.title : null;
}

// ============= STYLES =============

const PALETTE = {
  '--tw-brand': 'light-dark(#0B6E58, #5ED6B0)',
  '--tw-on-brand': 'light-dark(#FFFFFF, #06231B)',
  '--tw-soft': 'light-dark(#E3F3EE, #1D3A33)',
  '--tw-softer': 'light-dark(#CFEAE1, #265046)',
  '--tw-ink': 'light-dark(#084C3D, #A5EBD3)',
  '--tw-clash': 'light-dark(#A85B00, #F2B25C)',
} as CSSProperties;

const MID = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(6px)'},
  to: {opacity: 1, transform: 'none'},
});

const draw = stylex.keyframes({
  from: {strokeDashoffset: 30},
  to: {strokeDashoffset: 0},
});

const s = stylex.create({
  page: {
    minHeight: '100dvh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: {default: 'center', [PHONE]: 'flex-start'},
    gap: 24,
    boxSizing: 'border-box',
    paddingBlock: {default: 40, [PHONE]: 0},
    paddingInline: {default: 24, [PHONE]: 0},
    backgroundColor: {
      default: 'var(--color-background-body)',
      [PHONE]: 'var(--color-background-surface)',
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  sheet: {
    width: '100%',
    maxWidth: 1160,
    display: 'grid',
    gridTemplateColumns: {
      default: '300px minmax(0, 1fr) 268px',
      [MID]: 'minmax(0, 1fr) 240px',
      [PHONE]: 'minmax(0, 1fr)',
    },
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
    borderRadius: {default: 'var(--radius-page)', [PHONE]: 0},
    borderWidth: {default: 1, [PHONE]: 0},
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    boxShadow: {default: 'var(--shadow-low)', [PHONE]: 'none'},
    overflow: 'hidden',
  },
  sheetDetails: {
    maxWidth: 820,
    gridTemplateColumns: {default: '300px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
  },

  rail: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    padding: {default: 28, [PHONE]: 16},
    paddingBlockStart: {default: 28, [PHONE]: 24},
    gridColumn: {default: 'auto', [MID]: '1 / -1', [PHONE]: 'auto'},
    borderInlineEndWidth: {default: 1, [MID]: 0},
    borderBlockEndWidth: {default: 0, [MID]: 1},
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    minWidth: 0,
  },
  railDetails: {
    gridColumn: 'auto',
    borderInlineEndWidth: {default: 1, [PHONE]: 0},
    borderBlockEndWidth: {default: 0, [PHONE]: 1},
  },
  host: {display: 'flex', alignItems: 'center', gap: 12},
  hostName: {fontWeight: 600},
  muted: {color: 'var(--color-text-secondary)'},
  title: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.015em', margin: 0},
  about: {
    margin: 0,
    color: 'var(--color-text-secondary)',
    display: {default: 'block', [PHONE]: 'none'},
  },
  facts: {display: 'flex', flexDirection: 'column', gap: 16},
  fact: {display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0},
  factIcon: {
    display: 'flex',
    alignItems: 'center',
    height: 20,
    flexShrink: 0,
    color: 'var(--color-text-secondary)',
  },
  group: {display: 'flex', flexDirection: 'column', gap: 8},
  groupLabel: {color: 'var(--color-text-secondary)'},
  chosen: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    padding: 12,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--tw-soft)',
    color: 'var(--tw-ink)',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {fontWeight: 600},

  pills: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6},
  pill: {
    appearance: 'none',
    height: {default: 34, [PHONE]: 44},
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  pillOn: {
    borderColor: 'var(--tw-brand)',
    backgroundColor: 'var(--tw-brand)',
    color: 'var(--tw-on-brand)',
    fontWeight: 600,
  },

  month: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    padding: {default: 28, [PHONE]: 16},
    minWidth: 0,
  },
  monthHead: {display: 'flex', alignItems: 'center', gap: 4, minHeight: 32},
  monthName: {fontSize: 18, lineHeight: '24px', marginInlineEnd: 'auto'},
  week: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    gap: {default: 6, [PHONE]: 4},
  },
  weekday: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
  },
  day: {
    appearance: 'none',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: {default: 74, [MID]: 62, [PHONE]: 46},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-disabled)',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    outline: RING,
    outlineOffset: 2,
    transitionProperty: 'background-color',
    transitionDuration: {default: '120ms', [CALM]: '0s'},
  },
  dayOpen: {
    backgroundColor: {
      default: 'var(--tw-soft)',
      [HOVER]: {default: 'var(--tw-soft)', ':hover': 'var(--tw-softer)'},
    },
    color: 'var(--tw-ink)',
    fontWeight: 600,
    cursor: 'pointer',
  },
  dayOn: {backgroundColor: 'var(--tw-brand)', color: 'var(--tw-on-brand)'},
  dayToday: {color: 'var(--color-text-primary)'},
  meter: {display: 'flex', gap: 2, height: 3},
  tick: {width: 8, height: 3, borderRadius: 2, backgroundColor: 'currentColor', opacity: 0.22},
  tickOn: {opacity: 0.85},
  todayWord: {fontSize: 10, lineHeight: '10px', fontWeight: 500},
  monthFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    marginBlockStart: 'auto',
    paddingBlockStart: 6,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  legend: {display: 'flex', alignItems: 'center', gap: 8, color: 'var(--tw-ink)'},
  legendText: {color: 'var(--color-text-secondary)'},

  times: {
    position: 'relative',
    minWidth: 0,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderBlockStartWidth: {default: 0, [PHONE]: 1},
    scrollMarginBlockStart: 8,
  },
  timesInner: {
    position: {default: 'absolute', [PHONE]: 'static'},
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  timesHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBlockStart: {default: 28, [PHONE]: 20},
    paddingBlockEnd: 12,
    paddingInline: {default: 20, [PHONE]: 16},
    boxSizing: 'content-box',
    minHeight: 32,
  },
  timesDay: {fontSize: 16, lineHeight: '24px', whiteSpace: 'nowrap'},
  scroller: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: {default: 'auto', [PHONE]: 'visible'},
    paddingInline: {default: 20, [PHONE]: 16},
    paddingBlockEnd: 32,
    maskImage: {
      default: 'linear-gradient(to bottom, black calc(100% - 32px), transparent)',
      [PHONE]: 'none',
    },
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  part: {display: 'flex', flexDirection: 'column', gap: 8},
  partHead: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  slots: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    gap: 8,
  },
  slotPair: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    gap: {default: 8, [PHONE]: 4},
  },
  slot: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minWidth: 0,
    height: 44,
    paddingBlock: 0,
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      [HOVER]: {default: 'var(--color-border-emphasized)', ':hover': 'var(--tw-brand)'},
    },
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  slotClash: {justifyContent: 'space-between', fontWeight: 500},
  slotPicked: {
    paddingInline: 4,
    whiteSpace: 'nowrap',
    borderColor: 'transparent',
    backgroundColor: 'var(--tw-soft)',
    color: 'var(--tw-ink)',
  },
  slotNext: {
    borderColor: 'transparent',
    backgroundColor: {
      default: 'var(--tw-brand)',
      [HOVER]: {default: 'var(--tw-brand)', ':hover': 'var(--tw-ink)'},
    },
    color: 'var(--tw-on-brand)',
    animationName: rise,
    animationDuration: {default: '160ms', [CALM]: '0s'},
  },
  clash: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--tw-clash)',
  },

  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    padding: {default: 28, [PHONE]: 16},
    minWidth: 0,
    animationName: rise,
    animationDuration: {default: '200ms', [CALM]: '0s'},
  },
  formHead: {display: 'flex', alignItems: 'center', gap: 8},
  formTitle: {fontSize: 18, lineHeight: '24px'},
  formEnd: {
    display: 'flex',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    marginBlockStart: 4,
  },

  done: {
    width: '100%',
    maxWidth: 560,
    boxSizing: 'border-box',
    padding: {default: 36, [PHONE]: 20},
    paddingBlockStart: {default: 36, [PHONE]: 40},
    display: 'flex',
    flexDirection: 'column',
    gap: 28,
    backgroundColor: 'var(--color-background-surface)',
    borderRadius: {default: 'var(--radius-page)', [PHONE]: 0},
    borderWidth: {default: 1, [PHONE]: 0},
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    boxShadow: {default: 'var(--shadow-low)', [PHONE]: 'none'},
    animationName: rise,
    animationDuration: {default: '240ms', [CALM]: '0s'},
  },
  doneTop: {display: 'flex', alignItems: 'center', gap: 20},
  leaf: {
    width: 76,
    flexShrink: 0,
    overflow: 'hidden',
    textAlign: 'center',
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    fontVariantNumeric: 'tabular-nums',
  },
  leafMonth: {
    display: 'block',
    paddingBlock: 4,
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    backgroundColor: 'var(--tw-brand)',
    color: 'var(--tw-on-brand)',
  },
  leafDate: {display: 'block', paddingBlockStart: 8, fontSize: 32, lineHeight: '32px', fontWeight: 600},
  leafDay: {
    display: 'block',
    paddingBlockStart: 2,
    paddingBlockEnd: 8,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  doneWords: {display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0},
  doneTitle: {display: 'flex', alignItems: 'center', gap: 10},
  seal: {width: 24, height: 24, flexShrink: 0},
  sealMark: {
    strokeDasharray: 30,
    animationName: draw,
    animationDuration: {default: '420ms', [CALM]: '0s'},
    animationTimingFunction: 'ease-out',
  },
  ledger: {
    margin: 0,
    display: 'grid',
    gridTemplateColumns: '84px minmax(0, 1fr)',
    columnGap: 16,
    rowGap: 14,
    paddingBlock: 24,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderInlineWidth: 0,
    borderBlockWidth: 1,
    fontVariantNumeric: 'tabular-nums',
  },
  term: {color: 'var(--color-text-secondary)'},
  detail: {margin: 0, minWidth: 0, overflowWrap: 'anywhere'},
  link: {color: 'var(--tw-brand)', fontWeight: 500},
  doneEnd: {display: 'flex', flexWrap: 'wrap', gap: 8},
  push: {marginInlineEnd: 'auto'},

  foot: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    paddingBlockEnd: {default: 0, [PHONE]: 28},
  },
  mark: {width: 18, height: 18, color: 'var(--tw-brand)'},
});

// ============= PIECES =============

function TidewaterMark() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" {...stylex.props(s.mark)}>
      <circle cx="10" cy="10" r="10" fill="currentColor" />
      <path
        d="M3 9.2c1.8-1.7 3.4-1.7 5.2 0s3.4 1.7 5.2 0c1.2-1.1 2.3-1.5 3.5-1.1M4 13.4c1.6-1.5 3-1.5 4.6 0s3 1.5 4.6 0c.9-.8 1.7-1.2 2.6-1.1"
        fill="none"
        stroke="var(--tw-on-brand)"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Openness({count, max}: {count: number; max: number}) {
  const level = count / max > 0.6 ? 3 : count / max > 0.3 ? 2 : 1;
  return (
    <span aria-hidden="true" {...stylex.props(s.meter)}>
      <span {...stylex.props(s.tick, s.tickOn)} />
      <span {...stylex.props(s.tick, level > 1 && s.tickOn)} />
      <span {...stylex.props(s.tick, level > 2 && s.tickOn)} />
    </span>
  );
}

interface MonthProps {
  month: number;
  slotsByDay: Map<number, number[]>;
  busiest: number;
  selected: number | null;
  today: number;
  onSelect: (day: number) => void;
}

function MonthGrid({month, slotsByDay, busiest, selected, today, onSelect}: MonthProps) {
  const first = month === 6 ? 0 : 31;
  const length = 31;
  const lead = civil(first).weekday;
  return (
    <div {...stylex.props(s.week)}>
      {WEEKDAYS.map(name => (
        <span key={name} {...stylex.props(s.weekday)}>
          {name.slice(0, 3)}
        </span>
      ))}
      {Array.from({length: lead}, (_, i) => (
        <span key={\`lead-\${i}\`} />
      ))}
      {Array.from({length}, (_, i) => {
        const day = first + i;
        const open = slotsByDay.get(day)?.length ?? 0;
        const isOn = selected === day;
        const isToday = today === day;
        return (
          <button
            key={day}
            type="button"
            disabled={open === 0}
            aria-pressed={isOn}
            aria-label={\`\${longDay(day)}, \${open === 0 ? 'no times' : \`\${open} times\`}\`}
            onClick={() => onSelect(day)}
            {...stylex.props(s.day, isToday && s.dayToday, open > 0 && s.dayOpen, isOn && s.dayOn)}>
            {i + 1}
            {open > 0 && <Openness count={open} max={busiest} />}
            {isToday && open === 0 && <span {...stylex.props(s.todayWord)}>Today</span>}
          </button>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

type Stage = 'pick' | 'details' | 'booked';
type Place = 'video' | 'phone';

const PLACES: Record<Place, {label: string; detail: string}> = {
  video: {label: 'Video call', detail: 'meet.tidewater.test/maya-okafor'},
  phone: {label: 'Phone call', detail: 'Maya calls the number you leave in the notes'},
};

function BookingPage() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 719px)');
  const timesRef = useRef<HTMLDivElement>(null);

  const [stage, setStage] = useState<Stage>('pick');
  const [duration, setDuration] = useState(30);
  const [place, setPlace] = useState<Place>('video');
  const [zoneId, setZoneId] = useState('ny');
  const [clock, setClock] = useState<Clock>('12');
  const [month, setMonth] = useState(6);
  const [day, setDay] = useState(6);
  const [slot, setSlot] = useState<number | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [previous, setPrevious] = useState<number | null>(null);
  const [isCancelOpen, setIsCancelOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [hasTried, setHasTried] = useState(false);

  const zone = ZONES.find(z => z.id === zoneId) ?? ZONES[3];

  const slotsByDay = useMemo(() => {
    const map = new Map<number, number[]>();
    for (const at of buildSlots(duration, previous)) {
      const local = Math.floor((at + zone.offset) / DAY);
      const list = map.get(local);
      if (list) list.push(at);
      else map.set(local, [at]);
    }
    return map;
  }, [duration, previous, zone.offset]);

  const busiest = useMemo(
    () => Math.max(1, ...Array.from(slotsByDay.values(), list => list.length)),
    [slotsByDay],
  );

  const daySlots = slotsByDay.get(day) ?? [];
  const localMinute = (at: number) => (((at + zone.offset) % DAY) + DAY) % DAY;
  const parts = [
    {label: 'Overnight', slots: daySlots.filter(at => localMinute(at) < 360)},
    {label: 'Morning', slots: daySlots.filter(at => localMinute(at) >= 360 && localMinute(at) < 720)},
    {label: 'Afternoon', slots: daySlots.filter(at => localMinute(at) >= 720 && localMinute(at) < 1020)},
    {label: 'Evening', slots: daySlots.filter(at => localMinute(at) >= 1020)},
  ].filter(part => part.slots.length > 0);

  const nextOpen = () => {
    const days = Array.from(slotsByDay.keys()).sort((a, b) => a - b);
    return days.find(d => d >= day) ?? days[0];
  };

  const goToDay = (next: number) => {
    setDay(next);
    setSlot(null);
    setMonth(civil(next).month);
  };

  const pickDay = (next: number) => {
    goToDay(next);
    if (isPhone) {
      requestAnimationFrame(() => timesRef.current?.scrollIntoView({block: 'start', behavior: 'smooth'}));
    }
  };

  const changeZone = (id: string) => {
    const next = ZONES.find(z => z.id === id);
    if (!next) return;
    // Keep the same moment on screen when its calendar day changes.
    const anchor = slot ?? daySlots[0];
    setZoneId(id);
    if (anchor != null) {
      const local = Math.floor((anchor + next.offset) / DAY);
      setDay(local);
      setMonth(civil(local).month);
    }
  };

  const changeDuration = (next: number) => {
    setDuration(next);
    if (slot != null && !buildSlots(next, previous).includes(slot)) setSlot(null);
  };

  const range = (at: number) =>
    \`\${clockLabel(localMinute(at), clock)} to \${clockLabel(localMinute(at) + duration, clock)}\`;
  const slotDay = slot == null ? day : Math.floor((slot + zone.offset) / DAY);

  const nameError = name.trim() === '' ? 'Add your name' : null;
  const emailError = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim()) ? null : 'Add an email address, like ana@studio.com';

  const confirm = (event: FormEvent) => {
    event.preventDefault();
    setHasTried(true);
    if (nameError || emailError) return;
    setPrevious(null);
    setStage('booked');
  };

  const reschedule = () => {
    setPrevious(slot);
    setSlot(null);
    setStage('pick');
  };

  const cancel = () => {
    setIsCancelOpen(false);
    setSlot(null);
    setPrevious(null);
    setStage('pick');
    toast({body: 'Your call is cancelled. Maya has been told.'});
  };

  const zoneOptions = ['Americas', 'Europe and Africa', 'Asia and Pacific'].map(region => ({
    type: 'section' as const,
    title: region,
    options: ZONES.filter(z => z.region === region).map(z => ({
      value: z.id,
      label: z.city,
      description: \`\${gmt(z.offset)}, now \${clockLabel(NOW + z.offset, clock)}\`,
    })),
  }));

  // ---- booked ----
  if (stage === 'booked' && slot != null) {
    const leaf = civil(slotDay);
    return (
      <main style={PALETTE} {...stylex.props(s.page)}>
        <section aria-label="Booking confirmed" {...stylex.props(s.done)}>
          <div {...stylex.props(s.doneTop)}>
            <div aria-hidden="true" {...stylex.props(s.leaf)}>
              <span {...stylex.props(s.leafMonth)}>{MONTHS[leaf.month]}</span>
              <span {...stylex.props(s.leafDate)}>{leaf.date}</span>
              <span {...stylex.props(s.leafDay)}>{WEEKDAYS[leaf.weekday].slice(0, 3)}</span>
            </div>
            <div {...stylex.props(s.doneWords)}>
              <div {...stylex.props(s.doneTitle)}>
                <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.seal)}>
                  <circle cx="12" cy="12" r="12" fill="var(--tw-brand)" />
                  <path
                    d="M7 12.4l3.4 3.3L17 8.8"
                    fill="none"
                    stroke="var(--tw-on-brand)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    {...stylex.props(s.sealMark)}
                  />
                </svg>
                <Heading level={1} xstyle={s.title}>
                  You’re booked
                </Heading>
              </div>
              <span {...stylex.props(s.muted)}>We sent an invitation to {email.trim()}.</span>
            </div>
          </div>

          <dl {...stylex.props(s.ledger)}>
            <dt {...stylex.props(s.term)}>What</dt>
            <dd {...stylex.props(s.detail)}>
              Product strategy call, {duration} minutes
            </dd>
            <dt {...stylex.props(s.term)}>When</dt>
            <dd {...stylex.props(s.detail)}>
              {longDay(slotDay)}
              <br />
              {range(slot)}, {zone.city} time
            </dd>
            <dt {...stylex.props(s.term)}>Who</dt>
            <dd {...stylex.props(s.detail)}>Maya Okafor and {name.trim()}</dd>
            <dt {...stylex.props(s.term)}>Where</dt>
            <dd {...stylex.props(s.detail, place === 'video' && s.link)}>{PLACES[place].detail}</dd>
            {notes.trim() !== '' && (
              <>
                <dt {...stylex.props(s.term)}>Notes</dt>
                <dd {...stylex.props(s.detail)}>{notes.trim()}</dd>
              </>
            )}
          </dl>

          <div {...stylex.props(s.doneEnd)}>
            <div {...stylex.props(s.push)}>
              <DropdownMenu
                button={{
                  label: 'Add to calendar',
                  variant: 'primary',
                  icon: <Icon icon={CalendarPlusIcon} size="sm" />,
                }}
                items={['Google Calendar', 'Outlook', 'Apple Calendar'].map(label => ({
                  label,
                  onClick: () => toast({body: \`Added to \${label}\`}),
                }))}
              />
            </div>
            <Button label="Reschedule" variant="secondary" onClick={reschedule} />
            <Button label="Cancel" variant="ghost" onClick={() => setIsCancelOpen(true)} />
          </div>
        </section>
        <Foot />
        <AlertDialog
          isOpen={isCancelOpen}
          onOpenChange={setIsCancelOpen}
          title="Cancel this call?"
          description={\`Maya will get a note, and \${longDay(slotDay)} at \${clockLabel(localMinute(slot), clock)} opens up again.\`}
          cancelLabel="Keep it"
          actionLabel="Cancel call"
          onAction={cancel}
        />
      </main>
    );
  }

  const isDetails = stage === 'details' && slot != null;

  return (
    <main style={PALETTE} {...stylex.props(s.page)}>
      <div {...stylex.props(s.sheet, isDetails && s.sheetDetails)}>
        {/* ---- host rail ---- */}
        <section aria-label="About this call" {...stylex.props(s.rail, isDetails && s.railDetails)}>
          <div {...stylex.props(s.host)}>
            <Avatar name="Maya Okafor" size={40} />
            <div>
              <div {...stylex.props(s.hostName)}>Maya Okafor</div>
              <div {...stylex.props(s.muted)}>Product strategist, New York</div>
            </div>
          </div>
          <div {...stylex.props(s.group)}>
            <Heading level={1} xstyle={s.title}>
              Product strategy call
            </Heading>
            <p {...stylex.props(s.about)}>
              Bring one product decision you are stuck on. We work through it together, and you leave with a next step
              written down.
            </p>
          </div>

          {isDetails && slot != null ? (
            <div {...stylex.props(s.facts)}>
              <div {...stylex.props(s.chosen)}>
                <span {...stylex.props(s.strong)}>{longDay(slotDay)}</span>
                <span>{range(slot)}</span>
              </div>
              <div {...stylex.props(s.fact)}>
                <span {...stylex.props(s.factIcon)}>
                  <Icon icon={GlobeIcon} size="sm" color="inherit" />
                </span>
                <span>
                  {zone.city} time, {gmt(zone.offset)}
                </span>
              </div>
              <div {...stylex.props(s.fact)}>
                <span {...stylex.props(s.factIcon)}>
                  <Icon icon={ClockIcon} size="sm" color="inherit" />
                </span>
                <span>{duration} minutes</span>
              </div>
              <div {...stylex.props(s.fact)}>
                <span {...stylex.props(s.factIcon)}>
                  <Icon icon={place === 'video' ? VideoIcon : PhoneIcon} size="sm" color="inherit" />
                </span>
                <span>{PLACES[place].label}</span>
              </div>
            </div>
          ) : (
            <div {...stylex.props(s.facts)}>
              {previous != null && (
                <div {...stylex.props(s.chosen)}>
                  <span {...stylex.props(s.strong)}>Moving your call</span>
                  <span>
                    It was {longDay(Math.floor((previous + zone.offset) / DAY))} at{' '}
                    {clockLabel(localMinute(previous), clock)}.
                  </span>
                </div>
              )}
              <div {...stylex.props(s.group)}>
                <span id="length-label" {...stylex.props(s.groupLabel)}>
                  Length in minutes
                </span>
                <div role="group" aria-labelledby="length-label" {...stylex.props(s.pills)}>
                  {DURATIONS.map(minutes => (
                    <button
                      key={minutes}
                      type="button"
                      aria-pressed={minutes === duration}
                      aria-label={\`\${minutes} minutes\`}
                      onClick={() => changeDuration(minutes)}
                      {...stylex.props(s.pill, minutes === duration && s.pillOn)}>
                      {minutes}
                    </button>
                  ))}
                </div>
              </div>
              <Selector
                label="Where"
                size={isPhone ? 'lg' : 'md'}
                startIcon={place === 'video' ? VideoIcon : PhoneIcon}
                value={place}
                onChange={value => setPlace(value as Place)}
                options={[
                  {value: 'video', label: 'Video call', icon: VideoIcon},
                  {value: 'phone', label: 'Phone call', icon: PhoneIcon},
                ]}
              />
              <Selector
                label="Your timezone"
                size={isPhone ? 'lg' : 'md'}
                startIcon={GlobeIcon}
                hasSearch
                searchPlaceholder="Find a city"
                value={zoneId}
                onChange={changeZone}
                options={zoneOptions}
                renderValue={() => \`\${zone.city} (\${gmt(zone.offset)})\`}
              />
            </div>
          )}
        </section>

        {isDetails && slot != null ? (
          <form noValidate onSubmit={confirm} aria-label="Your details" {...stylex.props(s.form)}>
            <div {...stylex.props(s.formHead)}>
              <IconButton
                label="Back to times"
                variant="ghost"
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={() => setStage('pick')}
              />
              <Heading level={2} xstyle={s.formTitle}>
                Who is joining?
              </Heading>
            </div>
            <TextInput
              label="Your name"
              isRequired
              size="lg"
              value={name}
              onChange={setName}
              autoComplete="name"
              hasAutoFocus
              status={hasTried && nameError ? {type: 'error', message: nameError} : undefined}
            />
            <TextInput
              label="Email"
              isRequired
              size="lg"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
              description="The invitation goes here."
              status={hasTried && emailError ? {type: 'error', message: emailError} : undefined}
            />
            <TextArea
              label={place === 'phone' ? 'Phone number, and what you want to cover' : 'What do you want to cover?'}
              isOptional={place === 'video'}
              rows={4}
              value={notes}
              onChange={setNotes}
              placeholder="We have two pricing models and cannot pick one."
            />
            <div {...stylex.props(s.formEnd)}>
              <Button label="Back" variant="ghost" size="lg" onClick={() => setStage('pick')} />
              <Button
                label={previous == null ? 'Book the call' : 'Move the call'}
                type="submit"
                variant="primary"
                size="lg"
              />
            </div>
          </form>
        ) : (
          <>
            {/* ---- calendar ---- */}
            <section aria-label="Choose a day" {...stylex.props(s.month)}>
              <div {...stylex.props(s.monthHead)}>
                <Heading level={2} xstyle={s.monthName}>
                  {MONTHS[month]} 2026
                </Heading>
                <IconButton
                  label="Previous month"
                  variant="ghost"
                  isDisabled={month === 6}
                  icon={<Icon icon={ChevronLeftIcon} size="sm" />}
                  onClick={() => setMonth(6)}
                />
                <IconButton
                  label="Next month"
                  variant="ghost"
                  isDisabled={month === 7}
                  icon={<Icon icon={ChevronRightIcon} size="sm" />}
                  onClick={() => setMonth(7)}
                />
              </div>
              <MonthGrid
                month={month}
                slotsByDay={slotsByDay}
                busiest={busiest}
                selected={day}
                today={Math.floor((NOW + zone.offset) / DAY)}
                onSelect={pickDay}
              />
              <div {...stylex.props(s.monthFoot)}>
                <span {...stylex.props(s.legend)}>
                  <Openness count={1} max={1} />
                  <span {...stylex.props(s.legendText)}>Most open days</span>
                </span>
                <Switch
                  label="Compare with my calendar"
                  size="sm"
                  value={isComparing}
                  onChange={setIsComparing}
                />
              </div>
            </section>

            {/* ---- times ---- */}
            <section ref={timesRef} aria-label="Choose a time" {...stylex.props(s.times)}>
              <div {...stylex.props(s.timesInner)}>
                <div {...stylex.props(s.timesHead)}>
                  <Heading level={2} xstyle={s.timesDay}>
                    {WEEKDAYS[civil(day).weekday].slice(0, 3)}, {MONTHS[civil(day).month].slice(0, 3)}{' '}
                    {civil(day).date}
                  </Heading>
                  <SegmentedControl
                    label="Clock"
                    size="sm"
                    value={clock}
                    onChange={value => setClock(value as Clock)}>
                    <SegmentedControlItem value="12" label="12h" />
                    <SegmentedControlItem value="24" label="24h" />
                  </SegmentedControl>
                </div>
                <div {...stylex.props(s.scroller)}>
                  {parts.length === 0 && (
                    <EmptyState
                      isCompact
                      headingLevel={3}
                      icon={<Icon icon={CalendarIcon} size="lg" color="secondary" />}
                      title="No times this day"
                      description="Try a shorter call, or jump ahead."
                      actions={
                        <Button label="Next open day" variant="secondary" onClick={() => goToDay(nextOpen())} />
                      }
                    />
                  )}
                  {parts.map(part => (
                    <div key={part.label} {...stylex.props(s.part)}>
                      <div {...stylex.props(s.partHead)}>
                        <span>{part.label}</span>
                        <span>{part.slots.length} open</span>
                      </div>
                      <div {...stylex.props(s.slots)}>
                        {part.slots.map(at => {
                          const label = clockLabel(localMinute(at), clock);
                          const clash = isComparing ? clashFor(at, duration) : null;
                          if (at === slot) {
                            return (
                              <div key={at} {...stylex.props(s.slotPair)}>
                                <button
                                  type="button"
                                  aria-pressed="true"
                                  onClick={() => setSlot(null)}
                                  {...stylex.props(s.slot, s.slotPicked)}>
                                  {label}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHasTried(false);
                                    setStage('details');
                                  }}
                                  {...stylex.props(s.slot, s.slotNext)}>
                                  Next
                                </button>
                              </div>
                            );
                          }
                          return (
                            <button
                              key={at}
                              type="button"
                              aria-pressed="false"
                              aria-label={clash ? \`\${label}, overlaps \${clash}\` : label}
                              onClick={() => setSlot(at)}
                              {...stylex.props(s.slot, clash != null && s.slotClash)}>
                              {label}
                              {clash != null && <span {...stylex.props(s.clash)}>{clash}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
      <Foot />
      <VisuallyHidden>
        <span aria-live="polite">
          {slot != null ? \`\${longDay(slotDay)}, \${range(slot)} selected\` : \`\${daySlots.length} times on \${longDay(day)}\`}
        </span>
      </VisuallyHidden>
    </main>
  );
}

function Foot() {
  return (
    <div {...stylex.props(s.foot)}>
      <TidewaterMark />
      Scheduling by Tidewater
    </div>
  );
}

export default function BookingAvailabilityPicker() {
  return (
    <ToastViewport position="bottomEnd">
      <BookingPage />
    </ToastViewport>
  );
}
`;export{e as default};