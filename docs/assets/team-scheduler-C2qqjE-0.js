var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Overlap: find one hour that works for people in seven cities.
 *
 * Frame: header 60 | day strip and timeline (fill) | side panel 344.
 * Every row is a person, and every row shows that person's own clock. The
 * columns are the same moments for everybody, so a vertical band is a meeting.
 * Tinted columns are the moments when every required person can make it.
 *
 * Time model: a moment is a minute counted from Monday 6 July 2026, 00:00 UTC.
 * Each person has fixed summer offsets, so half-hour zones and "next day"
 * labels fall out of the arithmetic.
 *
 * Interaction: press or drag anywhere on the timeline to place the meeting;
 * the band is a slider for the keyboard (arrows move it by 15 minutes). Marking
 * someone optional, changing the length or the reference city recomputes the
 * shared windows, the day strip and the ranking.
 *
 * Responsive contract:
 *   >=1100px  timeline with the panel docked; 24 hours fit without scrolling
 *   <1100px   the panel moves under the timeline
 *   <720px    names sit above their row and the timeline pans sideways
 *
 * Fixture policy: fixed people, seeded calendars. No clocks, no network.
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
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {CheckIcon, ChevronLeftIcon, ChevronRightIcon, GlobeIcon, SendIcon, StarIcon} from 'lucide-react';

// ============= TIME =============

const DAY = 1440;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const weekday = (day: number) => ((day % 7) + 7) % 7;
/** Day 0 is Monday 6 July. The week shown never leaves July. */
const dateOf = (day: number) => 6 + day;
const dayName = (day: number) => \`\${DAYS[weekday(day)]}, July \${dateOf(day)}\`;
const shortDay = (day: number) => \`\${DAYS[weekday(day)].slice(0, 3)}, Jul \${dateOf(day)}\`;
const mod = (value: number, size: number) => ((value % size) + size) % size;

function timeLabel(minute: number): string {
  const m = mod(minute, DAY);
  const hour = Math.floor(m / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(m % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}
function timeRange(from: number, length: number): string {
  const start = timeLabel(from);
  const isShared = Math.floor(mod(from, DAY) / 720) === Math.floor(mod(from + length, DAY) / 720);
  return \`\${isShared ? start.slice(0, -3) : start} to \${timeLabel(from + length)}\`;
}
const lengthLabel = (minutes: number) =>
  minutes < 60 ? \`\${minutes} min\` : minutes === 60 ? '1 hr' : \`\${Math.floor(minutes / 60)} hr \${minutes % 60} min\`;

// ============= PEOPLE =============

interface Person {
  id: string;
  name: string;
  city: string;
  offset: number;
  seed: number;
  isRequired: boolean;
}

const PEOPLE: Person[] = [
  {id: 'maya', name: 'Maya Chen', city: 'New York', offset: -240, seed: 4, isRequired: true},
  {id: 'sofia', name: 'Sofia Ramos', city: 'São Paulo', offset: -180, seed: 11, isRequired: true},
  {id: 'ada', name: 'Ada Osei', city: 'London', offset: 60, seed: 23, isRequired: true},
  {id: 'jonas', name: 'Jonas Weber', city: 'Berlin', offset: 120, seed: 37, isRequired: true},
  {id: 'priya', name: 'Priya Sharma', city: 'Mumbai', offset: 330, seed: 52, isRequired: false},
  {id: 'marcus', name: 'Marcus Bell', city: 'San Francisco', offset: -420, seed: 68, isRequired: false},
  {id: 'ken', name: 'Ken Tanaka', city: 'Tokyo', offset: 540, seed: 79, isRequired: false},
];
const YOU = 'maya';

const WORK_START = 9 * 60;
const WORK_END = 18 * 60;
const EARLY = 7 * 60;
const LATE = 21 * 60;

function noise(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

interface Block {
  /** Minutes from midnight on the owner's own clock. */
  from: number;
  to: number;
  isTentative: boolean;
}

/** A person's meetings on one of their local days. */
function blocksOn(person: Person, day: number): Block[] {
  if (weekday(day) > 4) return [];
  const count = 1 + Math.floor(noise(person.seed + day * 3) * 3);
  const blocks: Block[] = [];
  for (let i = 0; i < count; i++) {
    const from = WORK_START + Math.floor(noise(person.seed * 7 + day * 19 + i * 5) * 16) * 30;
    const to = Math.min(WORK_END, from + [30, 60, 60, 90][Math.floor(noise(person.seed + day + i * 9) * 4)]);
    if (blocks.some(b => b.from < to + 15 && b.to > from - 15)) continue;
    blocks.push({from, to, isTentative: noise(person.seed * 3 + day * 5 + i) > 0.78});
  }
  return blocks.sort((a, b) => a.from - b.from);
}

type Fit = 'free' | 'tentative' | 'early' | 'late' | 'busy' | 'off';
const FIT_LABEL: Record<Fit, string> = {
  free: 'Free',
  tentative: 'Has a maybe',
  early: 'Early',
  late: 'Late',
  busy: 'Busy',
  off: 'Off',
};
const WEIGHT: Record<Fit, number> = {free: 4, tentative: 2.5, early: 1.5, late: 1.5, busy: 0, off: 0};
const canMake = (fit: Fit) => WEIGHT[fit] > 0;

interface Booking {
  start: number;
  length: number;
}

/** How a meeting at \`start\` (UTC) lands in one person's day. */
function fitFor(person: Person, start: number, length: number, booking: Booking | null): Fit {
  const local = start + person.offset;
  const day = Math.floor(local / DAY);
  const from = local - day * DAY;
  const to = from + length;
  if (weekday(day) > 4 || from < EARLY || to > LATE) return 'off';
  if (booking && start < booking.start + booking.length && start + length > booking.start) return 'busy';
  let hasMaybe = false;
  for (const block of blocksOn(person, day)) {
    if (block.from < to && block.to > from) {
      if (!block.isTentative) return 'busy';
      hasMaybe = true;
    }
  }
  if (from < WORK_START) return 'early';
  if (to > WORK_END) return 'late';
  return hasMaybe ? 'tentative' : 'free';
}

interface Slot {
  start: number;
  score: number;
  missing: Person[];
  stretched: Person[];
  isOpen: boolean;
}

function rate(people: Person[], start: number, length: number, booking: Booking | null): Slot {
  let score = 0;
  let isOpen = true;
  const missing: Person[] = [];
  const stretched: Person[] = [];
  for (const person of people) {
    const fit = fitFor(person, start, length, booking);
    score += WEIGHT[fit] * (person.isRequired ? 1.4 : 1);
    if (!canMake(fit)) {
      missing.push(person);
      if (person.isRequired) {
        isOpen = false;
        score -= 8;
      }
    } else if (fit === 'early' || fit === 'late') {
      stretched.push(person);
    }
  }
  return {start, score, missing, stretched, isOpen};
}

function joinNames(people: Person[]): string {
  const names = people.map(person => person.name.split(' ')[0]);
  return names.length < 2 ? (names[0] ?? '') : \`\${names.slice(0, -1).join(', ')} and \${names[names.length - 1]}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--ov-brand': 'light-dark(#0B6B8A, #6FD0F0)',
  '--ov-on-brand': 'light-dark(#FFFFFF, #03222D)',
  '--ov-soft': 'light-dark(#DDF0F6, #173844)',
  '--ov-ink': 'light-dark(#084C63, #B9E9F8)',
  '--ov-window': 'light-dark(rgba(20, 150, 190, 0.16), rgba(111, 208, 240, 0.15))',
  '--ov-work': 'light-dark(#FFFFFF, #2B2C30)',
  '--ov-edge': 'light-dark(#F3F6F9, #232428)',
  '--ov-night': 'light-dark(#E6EBF1, #18181A)',
  '--ov-tick': 'light-dark(rgba(5, 54, 89, 0.08), rgba(242, 244, 246, 0.07))',
  '--ov-busy': 'light-dark(#AEBBC8, #5D636B)',
  '--ov-good': 'light-dark(#1F8A5B, #55C894)',
  '--ov-stretch': 'light-dark(#B86E00, #F1B749)',
  '--ov-bad': 'light-dark(#C22F45, #FF8593)',
} as CSSProperties;

const PHONE = '@media (max-width: 719px)';
const DOCK = '@media (max-width: 1099px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const NAMES = 240;
const PHONE_WIDTH = 24 * 46;

const s = stylex.create({
  frame: {
    height: '100dvh',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    backgroundColor: 'var(--color-background-surface)',
  },
  header: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, minWidth: 0},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {marginInlineEnd: 'auto', minWidth: 0},
  title: {fontSize: 17, lineHeight: '22px', letterSpacing: '-0.01em'},
  muted: {color: 'var(--color-text-secondary)', margin: 0},
  small: {fontSize: 12, lineHeight: '16px'},
  numbers: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  main: {display: 'flex', flexDirection: 'column', gap: 20, padding: {default: 20, [PHONE]: 16}, minWidth: 0},
  strip: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [PHONE]: 'repeat(5, 116px)'},
    gap: 8,
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    marginInline: {default: 0, [PHONE]: -16},
    paddingInline: {default: 0, [PHONE]: 16},
    paddingBlock: 2,
    scrollbarWidth: 'none',
  },
  day: {
    appearance: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    minWidth: 0,
    padding: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-container)',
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
    outlineOffset: 2,
  },
  dayOn: {borderColor: 'var(--ov-brand)', backgroundColor: 'var(--ov-soft)', color: 'var(--ov-ink)'},
  dayTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8},
  heat: {display: 'flex', alignItems: 'flex-end', gap: 1, height: 22},
  heatBar: {flexGrow: 1, minWidth: 0, borderRadius: 1, backgroundColor: 'var(--ov-busy)', opacity: 0.55},
  heatOpen: {backgroundColor: 'var(--ov-brand)', opacity: 1},
  inheritMuted: {color: 'inherit', opacity: 0.8},

  pan: {
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    marginInline: {default: 0, [PHONE]: -16},
    paddingInline: {default: 0, [PHONE]: 16},
    overscrollBehaviorX: 'contain',
  },
  board: {
    position: 'relative',
    width: {default: '100%', [PHONE]: PHONE_WIDTH},
    userSelect: 'none',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: {default: \`\${NAMES}px minmax(0, 1fr)\`, [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    minHeight: {default: 66, [PHONE]: 98},
  },
  who: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
    paddingInlineEnd: 12,
    position: {default: 'static', [PHONE]: 'sticky'},
    insetInlineStart: 0,
    width: {default: 'auto', [PHONE]: 'calc(100vw - 32px)'},
    height: {default: 'auto', [PHONE]: 48},
    boxSizing: 'border-box',
    backgroundColor: {default: 'transparent', [PHONE]: 'var(--color-background-surface)'},
    zIndex: 6,
  },
  whoWords: {flexGrow: 1, minWidth: 0},
  need: {
    appearance: 'none',
    display: 'grid',
    placeItems: 'center',
    width: {default: 28, [PHONE]: 40},
    height: {default: 28, [PHONE]: 40},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  needOn: {color: 'var(--ov-brand)'},
  needMark: {fill: 'currentColor'},

  track: {
    position: 'relative',
    height: 46,
    overflow: 'hidden',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ov-night)',
    cursor: 'pointer',
    touchAction: 'pan-x pan-y',
  },
  span: {position: 'absolute', insetBlock: 0},
  spanEdge: {backgroundColor: 'var(--ov-edge)'},
  spanWork: {backgroundColor: 'var(--ov-work)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', borderRadius: 6},
  hour: {
    position: 'absolute',
    insetBlock: 0,
    paddingInlineStart: 4,
    paddingBlockStart: 3,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--ov-tick)',
    fontSize: 10,
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  hourNight: {opacity: 0.6},
  hourDay: {fontWeight: 600, color: 'var(--color-text-primary)', opacity: 1},
  block: {
    position: 'absolute',
    insetBlockStart: 20,
    height: 18,
    borderRadius: 4,
    backgroundColor: 'var(--ov-busy)',
    pointerEvents: 'none',
  },
  blockMaybe: {
    backgroundColor: 'transparent',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--ov-busy) 0, var(--ov-busy) 2px, transparent 2px, transparent 5px)',
    boxShadow: 'inset 0 0 0 1px var(--ov-busy)',
  },
  blockBooked: {backgroundColor: 'var(--ov-brand)'},

  layer: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineEnd: 0,
    insetInlineStart: {default: NAMES, [PHONE]: 0},
    pointerEvents: 'none',
  },
  window: {
    position: 'absolute',
    insetBlockStart: 74,
    insetBlockEnd: 0,
    backgroundColor: 'var(--ov-window)',
    borderRadius: 8,
    zIndex: 2,
  },
  band: {
    position: 'absolute',
    insetBlockStart: 62,
    insetBlockEnd: -4,
    boxSizing: 'border-box',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--ov-brand)',
    borderRadius: 10,
    backgroundColor: 'var(--ov-window)',
    zIndex: 4,
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: '160ms', [CALM]: '0s'},
    outline: RING,
    outlineOffset: 3,
  },
  bandLive: {transitionDuration: '0s'},
  bandBad: {borderColor: 'var(--ov-bad)', backgroundColor: 'transparent'},
  bandTag: {
    position: 'absolute',
    insetBlockEnd: '100%',
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    marginBlockEnd: 3,
    paddingInline: 9,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--ov-brand)',
    color: 'var(--ov-on-brand)',
    fontSize: 12,
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  bandTagBad: {backgroundColor: 'var(--ov-bad)', color: 'var(--color-background-surface)'},

  count: {
    display: 'grid',
    gridTemplateColumns: {default: \`\${NAMES}px minmax(0, 1fr)\`, [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'end',
    marginBlockEnd: 8,
  },
  countLabel: {
    paddingBlockEnd: 26,
    display: {default: 'block', [PHONE]: 'none'},
  },
  histogram: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 1,
    height: 40,
    marginBlockEnd: 28,
    cursor: 'pointer',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },

  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 6,
    paddingInlineStart: {default: NAMES, [PHONE]: 0},
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  key: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 16, height: 12, borderRadius: 3, boxSizing: 'border-box'},
  swatchWindow: {backgroundColor: 'var(--ov-window)', boxShadow: 'inset 0 0 0 1px var(--ov-brand)'},
  swatchWork: {backgroundColor: 'var(--ov-work)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)'},
  swatchEdge: {backgroundColor: 'var(--ov-edge)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  swatchNight: {backgroundColor: 'var(--ov-night)'},
  swatchBusy: {backgroundColor: 'var(--ov-busy)'},

  panel: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  panelBody: {display: 'flex', flexDirection: 'column', gap: 24, padding: {default: 16, [DOCK]: 20, [PHONE]: 16}, flexGrow: 1},
  section: {display: 'flex', flexDirection: 'column', gap: 10},
  sectionTitle: {fontSize: 14, lineHeight: '20px'},
  picks: {display: 'flex', flexDirection: 'column', gap: 6},
  pick: {
    appearance: 'none',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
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
    outlineOffset: 2,
  },
  pickOn: {borderColor: 'var(--ov-brand)', backgroundColor: 'var(--ov-soft)', color: 'var(--ov-ink)'},
  pickNote: {gridColumn: '1 / -1'},
  dots: {display: 'flex', gap: 3},
  dot: {width: 8, height: 8, borderRadius: '50%', boxSizing: 'border-box'},

  chosen: {display: 'flex', alignItems: 'center', gap: 4},
  chosenWords: {flexGrow: 1, minWidth: 0},
  chosenTime: {fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},
  list: {display: 'flex', flexDirection: 'column'},
  line: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr) auto 84px',
    alignItems: 'center',
    columnGap: 10,
    minHeight: 38,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontVariantNumeric: 'tabular-nums',
  },
  fit: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, whiteSpace: 'nowrap'},
  send: {
    position: {default: 'sticky', [DOCK]: 'static'},
    insetBlockEnd: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: {default: 16, [DOCK]: 20, [PHONE]: 16},
    paddingBlockStart: 12,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  sent: {display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--ov-good)'},
  stacked: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
});

const FIT_COLOR: Record<Fit, string> = {
  free: 'var(--ov-good)',
  tentative: 'var(--ov-good)',
  early: 'var(--ov-stretch)',
  late: 'var(--ov-stretch)',
  busy: 'var(--ov-bad)',
  off: 'var(--ov-bad)',
};

const pct = (minutes: number) => \`\${(minutes / DAY) * 100}%\`;

// ============= PIECES =============

function OverlapMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--ov-brand)" />
      <circle cx="11" cy="14" r="6" fill="none" stroke="var(--ov-on-brand)" strokeWidth="2" />
      <circle cx="17" cy="14" r="6" fill="none" stroke="var(--ov-on-brand)" strokeWidth="2" />
      <path d="M14 8.8a6 6 0 0 1 0 10.4 6 6 0 0 1 0-10.4z" fill="var(--ov-on-brand)" />
    </svg>
  );
}

function FitMark({fit}: {fit: Fit}) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle
        cx="7"
        cy="7"
        r="6"
        fill={fit === 'tentative' ? 'none' : FIT_COLOR[fit]}
        stroke={FIT_COLOR[fit]}
        strokeWidth="1.6"
      />
      <path
        d={
          fit === 'free' || fit === 'tentative'
            ? 'M4.3 7.2l1.9 1.9 3.6-4'
            : fit === 'early' || fit === 'late'
              ? 'M7 4v3.2l2 1.2'
              : 'M4.8 4.8l4.4 4.4M9.2 4.8L4.8 9.2'
        }
        fill="none"
        stroke={fit === 'tentative' ? FIT_COLOR[fit] : 'var(--color-background-surface)'}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface TrackProps {
  person: Person;
  /** UTC minute at the left edge. */
  origin: number;
  booking: Booking | null;
}

/** One person's day on their own clock, cut to the 24 hours on screen. */
function PersonTrack({person, origin, booking}: TrackProps) {
  const localStart = origin + person.offset;
  const firstDay = Math.floor(localStart / DAY);
  const localDays = [firstDay, firstDay + 1];
  const place = (day: number, from: number, to: number) => {
    const a = Math.max(0, day * DAY + from - localStart);
    const b = Math.min(DAY, day * DAY + to - localStart);
    return b > a ? {insetInlineStart: pct(a), width: pct(b - a)} : null;
  };
  const firstHour = Math.ceil(localStart / 60);
  const booked =
    booking && booking.start < origin + DAY && booking.start + booking.length > origin
      ? {insetInlineStart: pct(booking.start - origin), width: pct(booking.length)}
      : null;

  return (
    <>
      {localDays.map(day => {
        if (weekday(day) > 4) return null;
        const edge = place(day, EARLY, LATE);
        const work = place(day, WORK_START, WORK_END);
        return (
          <span key={day}>
            {edge && <span style={edge} {...stylex.props(s.span, s.spanEdge)} />}
            {work && <span style={work} {...stylex.props(s.span, s.spanWork)} />}
          </span>
        );
      })}
      {Array.from({length: 24}, (_, i) => {
        const hour = firstHour + i;
        const ofDay = mod(hour, 24);
        const day = Math.floor(hour / 24);
        const isNight = ofDay < 7 || ofDay >= 21;
        const label = ofDay === 0 ? DAYS[weekday(day)].slice(0, 3) : ofDay % 12 === 0 ? '12' : String(ofDay % 12);
        return (
          <span
            key={hour}
            style={{insetInlineStart: pct(hour * 60 - localStart)}}
            {...stylex.props(s.hour, isNight && s.hourNight, ofDay === 0 && s.hourDay)}>
            {label}
          </span>
        );
      })}
      {localDays.flatMap(day =>
        blocksOn(person, day).map(block => {
          const box = place(day, block.from, block.to);
          return box ? (
            <span
              key={\`\${day}-\${block.from}\`}
              style={box}
              {...stylex.props(s.block, block.isTentative && s.blockMaybe)}
            />
          ) : null;
        }),
      )}
      {booked && <span style={booked} {...stylex.props(s.block, s.blockBooked)} />}
    </>
  );
}

// ============= PAGE =============

const STEP = 15;

function SchedulerPage() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isDocked = useMediaQuery('(min-width: 1100px)', true);

  const [people, setPeople] = useState(PEOPLE);
  const [length, setLength] = useState(60);
  const [zoneId, setZoneId] = useState(YOU);
  const [day, setDay] = useState(2);
  const [start, setStart] = useState(2 * DAY + 15 * 60);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const board = useRef<HTMLDivElement>(null);
  const pan = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  const zone = people.find(person => person.id === zoneId) ?? people[0];
  const origin = day * DAY - zone.offset;

  // One rating every 15 minutes, for each of the five days on screen.
  const week = useMemo(
    () =>
      [0, 1, 2, 3, 4].map(d => {
        const from = d * DAY - zone.offset;
        return Array.from({length: DAY / STEP}, (_, i) => rate(people, from + i * STEP, length, booking));
      }),
    [people, length, booking, zone.offset],
  );
  const slots = week[day];

  /** Moments covered by at least one meeting that suits every required person. */
  const windowsFor = (list: Slot[]) => {
    const spans: Array<{from: number; to: number; count: number}> = [];
    list.forEach((slot, i) => {
      if (!slot.isOpen) return;
      const from = i * STEP;
      const to = Math.min(DAY, from + length);
      const last = spans[spans.length - 1];
      if (last && from <= last.to) {
        last.to = to;
        last.count += 1;
      } else {
        spans.push({from, to, count: 1});
      }
    });
    return spans;
  };
  const windows = windowsFor(slots);

  const best = useMemo(() => {
    const ranked = week
      .flat()
      .filter(slot => slot.isOpen && slot.start % 30 === 0)
      .sort((a, b) => b.score - a.score || a.start - b.start);
    const picked: Slot[] = [];
    for (const slot of ranked) {
      if (picked.every(other => Math.abs(other.start - slot.start) >= 180)) picked.push(slot);
      if (picked.length === 3) break;
    }
    return picked;
  }, [week]);

  const current = rate(people, start, length, booking);
  const localStart = start + zone.offset;
  const isSent = booking != null && booking.start === start && booking.length === length;
  const left = start - origin;
  const isOnScreen = left > -length && left < DAY;

  const goTo = (next: number) => {
    const low = -zone.offset;
    const high = 5 * DAY - zone.offset - length;
    const clamped = Math.min(high, Math.max(low, next));
    setStart(clamped);
    setDay(Math.floor((clamped + zone.offset) / DAY));
  };

  const chooseDay = (next: number) => {
    setDay(next);
    const open = week[next].filter(slot => slot.isOpen).sort((a, b) => b.score - a.score)[0];
    const sameHour = start + (next - Math.floor(localStart / DAY)) * DAY;
    setStart(open ? open.start : sameHour);
  };

  const changeZone = (id: string) => {
    const next = people.find(person => person.id === id);
    if (!next) return;
    setZoneId(id);
    setDay(Math.min(4, Math.max(0, Math.floor((start + next.offset) / DAY))));
  };

  const minuteAt = (x: number) => {
    const box = board.current?.getBoundingClientRect();
    if (!box) return 0;
    const inset = isPhone ? 0 : NAMES;
    const share = (x - box.left - inset) / (box.width - inset);
    const raw = Math.round((share * DAY - length / 2) / STEP) * STEP;
    return Math.min(DAY - STEP, Math.max(0, raw));
  };

  const place = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    goTo(origin + minuteAt(e.clientX));
    if (e.pointerType === 'touch') return;
    setIsDragging(true);
    const move = (p: PointerEvent) => goTo(origin + minuteAt(p.clientX));
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setIsDragging(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const onBandKey = (e: ReactKeyboardEvent) => {
    const by = e.key === 'ArrowLeft' ? -STEP : e.key === 'ArrowRight' ? STEP : e.key === 'PageUp' ? 60 : e.key === 'PageDown' ? -60 : 0;
    if (by === 0) return;
    e.preventDefault();
    goTo(start + by);
  };

  // On a phone, bring the band to the middle of the panned area.
  const bandLeft = left;
  useLayoutEffect(() => {
    if (isPhone && pan.current) {
      pan.current.scrollLeft = (bandLeft / DAY) * PHONE_WIDTH - pan.current.clientWidth / 2 + 40;
      if (strip.current) strip.current.scrollLeft = day * 124 - 124;
    }
    // Only when the day or the mode changes: panning belongs to the person.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPhone, day]);

  useEffect(() => {
    if (booking && booking.length !== length) setBooking(null);
  }, [booking, length]);

  const send = () => {
    const previous = booking;
    setBooking({start, length});
    toast({
      body: \`Invited \${people.length} people\`,
      endContent: <Button label="Undo" variant="ghost" size="sm" onClick={() => setBooking(previous)} />,
    });
  };

  const toggleNeed = (id: string) =>
    setPeople(all => all.map(p => (p.id === id ? {...p, isRequired: !p.isRequired} : p)));

  const fits = people.map(person => ({
    person,
    fit: isSent ? fitFor(person, start, length, null) : fitFor(person, start, length, booking),
  }));
  const coming = fits.filter(item => canMake(item.fit)).length;
  const required = people.filter(person => person.isRequired);
  const requiredOut = fits.filter(item => item.person.isRequired && !canMake(item.fit)).map(item => item.person);
  const verdict =
    requiredOut.length > 0
      ? \`\${joinNames(requiredOut)} can’t make this\`
      : coming === people.length
        ? 'Everyone can make it'
        : \`Works for all \${required.length} required, without \${joinNames(fits.filter(i => !canMake(i.fit)).map(i => i.person))}\`;

  const panel = (
    <div {...stylex.props(s.panel, !isDocked && s.stacked)}>
      <div {...stylex.props(s.panelBody)}>
        <section {...stylex.props(s.section)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            Best this week
          </Heading>
          {best.length === 0 ? (
            <EmptyState
              isCompact
              headingLevel={3}
              title="No shared time"
              description="Make someone optional, or try a shorter meeting."
            />
          ) : (
            <div {...stylex.props(s.picks)}>
              {best.map(slot => {
                const at = slot.start + zone.offset;
                const isOn = slot.start === start;
                const count = people.length - slot.missing.length;
                return (
                  <button
                    key={slot.start}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => goTo(slot.start)}
                    {...stylex.props(s.pick, isOn && s.pickOn)}>
                    <span {...stylex.props(s.strong, s.numbers)}>
                      {DAYS[weekday(Math.floor(at / DAY))].slice(0, 3)}, {timeRange(at, length)}
                    </span>
                    <span role="img" aria-label={\`\${count} of \${people.length} can make it\`} {...stylex.props(s.dots)}>
                      {people.map(person => {
                        const fit = fitFor(person, slot.start, length, booking);
                        return (
                          <span
                            key={person.id}
                            style={
                              canMake(fit)
                                ? {background: FIT_COLOR[fit]}
                                : {boxShadow: 'inset 0 0 0 1.5px var(--ov-busy)'}
                            }
                            {...stylex.props(s.dot)}
                          />
                        );
                      })}
                    </span>
                    <span {...stylex.props(s.small, s.pickNote, isOn ? s.inheritMuted : s.muted)}>
                      {slot.stretched.length > 0
                        ? \`Outside hours for \${joinNames(slot.stretched)}\`
                        : 'In working hours for all who join'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.chosen)}>
            <div {...stylex.props(s.chosenWords)}>
              <div {...stylex.props(s.muted)}>{dayName(Math.floor(localStart / DAY))}</div>
              <div {...stylex.props(s.chosenTime)}>{timeRange(localStart, length)}</div>
            </div>
            <IconButton
              label="15 minutes earlier"
              variant="secondary"
              size="sm"
              icon={<Icon icon={ChevronLeftIcon} size="sm" />}
              onClick={() => goTo(start - STEP)}
            />
            <IconButton
              label="15 minutes later"
              variant="secondary"
              size="sm"
              icon={<Icon icon={ChevronRightIcon} size="sm" />}
              onClick={() => goTo(start + STEP)}
            />
          </div>
          <div {...stylex.props(s.list)}>
            {fits.map(({person, fit}) => {
              const local = start + person.offset;
              const shift = Math.floor(local / DAY) - Math.floor(localStart / DAY);
              return (
                <div key={person.id} {...stylex.props(s.line)}>
                  <Avatar name={person.name} size={24} />
                  <span {...stylex.props(s.clip)}>{person.name}</span>
                  <span>
                    {shift !== 0 && (
                      <span {...stylex.props(s.muted, s.small)}>
                        {DAYS[weekday(Math.floor(local / DAY))].slice(0, 3)}{' '}
                      </span>
                    )}
                    {timeLabel(local)}
                  </span>
                  <span style={{color: FIT_COLOR[fit]}} {...stylex.props(s.fit)}>
                    <FitMark fit={fit} />
                    {fit === 'tentative' ? 'Maybe' : FIT_LABEL[fit]}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <div {...stylex.props(s.send)}>
        {isSent ? (
          <>
            <span {...stylex.props(s.sent)}>
              <Icon icon={CheckIcon} size="sm" color="inherit" />
              Invitation sent
            </span>
            <span {...stylex.props(s.muted, s.small)}>
              It is on all {people.length} calendars. Move the band to propose another time.
            </span>
          </>
        ) : (
          <>
            <span aria-live="polite" {...stylex.props(s.muted, s.small)}>
              {verdict}
            </span>
            <Button
              label={booking ? 'Move the invitation' : 'Send invitation'}
              variant="primary"
              size="lg"
              width="100%"
              icon={<Icon icon={SendIcon} size="sm" />}
              isDisabled={requiredOut.length > 0}
              onClick={send}
            />
          </>
        )}
      </div>
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.frame)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <OverlapMark />
              <div {...stylex.props(s.titles)}>
                <Heading level={1} xstyle={s.title}>
                  Design system sync
                </Heading>
                <div {...stylex.props(s.muted, s.small)}>
                  {people.length} people, {required.length} required
                </div>
              </div>
              <SegmentedControl label="Length" value={String(length)} onChange={value => setLength(Number(value))}>
                {[30, 60, 90].map(minutes => (
                  <SegmentedControlItem key={minutes} value={String(minutes)} label={lengthLabel(minutes)} />
                ))}
              </SegmentedControl>
              <Selector
                label="Show times in"
                isLabelHidden
                variant="secondary"
                startIcon={GlobeIcon}
                value={zoneId}
                onChange={changeZone}
                options={people.map(person => ({value: person.id, label: person.city}))}
              />
            </div>
          </LayoutHeader>
        }
        end={
          isDocked ? (
            <LayoutPanel width={344} padding={0} hasDivider isScrollable label="Best times and chosen time">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable label="Timeline">
            <div {...stylex.props(s.main)}>
              <div ref={strip} role="group" aria-label="Day" {...stylex.props(s.strip)}>
                {week.map((list, d) => {
                  const count = windowsFor(list).length;
                  const hours = Array.from({length: 24}, (_, h) => list[h * 4]);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={d === day}
                      onClick={() => chooseDay(d)}
                      {...stylex.props(s.day, d === day && s.dayOn)}>
                      <span {...stylex.props(s.dayTop)}>
                        <span {...stylex.props(s.strong)}>{shortDay(d).split(',')[0]}</span>
                        <span {...stylex.props(s.numbers)}>{dateOf(d)}</span>
                      </span>
                      <span aria-hidden="true" {...stylex.props(s.heat)}>
                        {hours.map((slot, h) => (
                          <span
                            key={h}
                            style={{height: 2 + ((people.length - slot.missing.length) / people.length) * 20}}
                            {...stylex.props(
                              s.heatBar,
                              list.slice(h * 4, h * 4 + 4).some(q => q.isOpen) && s.heatOpen,
                            )}
                          />
                        ))}
                      </span>
                      <span {...stylex.props(s.small, d === day ? s.inheritMuted : s.muted)}>
                        {count === 0 ? 'No shared time' : count === 1 ? '1 window' : \`\${count} windows\`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div ref={pan} {...stylex.props(s.pan)}>
                <div ref={board} {...stylex.props(s.board)}>
                  <div {...stylex.props(s.count)}>
                    <div {...stylex.props(s.countLabel)}>
                      <div {...stylex.props(s.strong)}>Who can make it</div>
                      <div {...stylex.props(s.muted, s.small)}>{shortDay(day)}, by start time</div>
                    </div>
                    <div aria-hidden="true" onPointerDown={place} {...stylex.props(s.histogram)}>
                      {slots.map((slot, i) => (
                        <span
                          key={i}
                          style={{height: \`\${((people.length - slot.missing.length) / people.length) * 100}%\`}}
                          {...stylex.props(s.heatBar, slot.isOpen && s.heatOpen)}
                        />
                      ))}
                    </div>
                  </div>

                  {people.map(person => (
                    <div key={person.id} {...stylex.props(s.row)}>
                      <div {...stylex.props(s.who)}>
                        <Avatar name={person.name} size={32} />
                        <div {...stylex.props(s.whoWords)}>
                          <div {...stylex.props(s.strong, s.clip)}>{person.name}</div>
                          <div {...stylex.props(s.muted, s.small, s.numbers, s.clip)}>
                            {person.city}, {timeLabel(start + person.offset)}
                          </div>
                        </div>
                        <Tooltip content={person.isRequired ? 'Required' : 'Optional'}>
                          <button
                            type="button"
                            aria-pressed={person.isRequired}
                            aria-label={\`\${person.name} is required\`}
                            onClick={() => toggleNeed(person.id)}
                            {...stylex.props(s.need, person.isRequired && s.needOn)}>
                            <Icon
                              icon={StarIcon}
                              size="sm"
                              color="inherit"
                              xstyle={person.isRequired ? s.needMark : undefined}
                            />
                          </button>
                        </Tooltip>
                      </div>
                      <div onPointerDown={place} {...stylex.props(s.track)}>
                        <PersonTrack person={person} origin={origin} booking={booking} />
                      </div>
                    </div>
                  ))}

                  <div {...stylex.props(s.layer)}>
                    {windows.map(span => (
                      <span
                        key={span.from}
                        style={{insetInlineStart: pct(span.from), width: pct(span.to - span.from)}}
                        {...stylex.props(s.window)}
                      />
                    ))}
                    {isOnScreen && (
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label="Meeting time"
                        aria-valuemin={0}
                        aria-valuemax={DAY}
                        aria-valuenow={left}
                        aria-valuetext={\`\${dayName(day)}, \${timeRange(localStart, length)}\`}
                        onKeyDown={onBandKey}
                        style={{insetInlineStart: pct(left), width: pct(Math.min(length, DAY - left))}}
                        {...stylex.props(
                          s.band,
                          isDragging && s.bandLive,
                          !current.isOpen && !isSent && s.bandBad,
                        )}>
                        <span {...stylex.props(s.bandTag, !current.isOpen && !isSent && s.bandTagBad)}>
                          {timeLabel(localStart)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div {...stylex.props(s.legend)}>
                <span {...stylex.props(s.key)}>
                  <span {...stylex.props(s.swatch, s.swatchWindow)} />
                  Works for all required
                </span>
                <span {...stylex.props(s.key)}>
                  <span {...stylex.props(s.swatch, s.swatchWork)} />
                  Working hours
                </span>
                <span {...stylex.props(s.key)}>
                  <span {...stylex.props(s.swatch, s.swatchEdge)} />
                  Early or late
                </span>
                <span {...stylex.props(s.key)}>
                  <span {...stylex.props(s.swatch, s.swatchNight)} />
                  Night
                </span>
                <span {...stylex.props(s.key)}>
                  <span {...stylex.props(s.swatch, s.swatchBusy)} />
                  Busy
                </span>
                <span {...stylex.props(s.key)}>
                  <span {...stylex.props(s.swatch, s.blockMaybe)} />
                  Maybe busy
                </span>
              </div>
            </div>
            {!isDocked && panel}
          </LayoutContent>
        }
      />
      <VisuallyHidden>
        <span aria-live="polite">
          {windows.length} shared windows on {dayName(day)}
        </span>
      </VisuallyHidden>
    </div>
  );
}

export default function TeamScheduler() {
  return (
    <ToastViewport position="bottomStart">
      <SchedulerPage />
    </ToastViewport>
  );
}
`;export{e as default};