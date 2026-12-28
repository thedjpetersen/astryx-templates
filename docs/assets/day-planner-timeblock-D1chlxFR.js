var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Time-Block Day Planner — one editable day. Tasks wait in a backlog, land on
 * a drawn timeline, and run against a focus timer. An energy curve beside the
 * hours decides where demanding work should go.
 *
 * Frame: LayoutHeader (mark, date, progress, plan and wrap-up actions) |
 * LayoutPanel start 324: backlog | LayoutContent: 7 AM to 9 PM timeline with
 * the energy curve in its gutter | LayoutPanel end 328: the selected block,
 * its focus timer, energy check-in, and how the day divides.
 *
 * Interaction contract:
 * - Mouse: drag a task onto the day, drag a block to move it, pull its lower
 *   edge to resize it, drop it on the backlog to take it off the day. All of
 *   it snaps to 15 minutes.
 * - Keyboard: arrows move a focused block, Shift+arrows resize it, Delete
 *   sends it back. Touch: the same moves are steppers in the block panel.
 * - Changing the energy level reshapes the rest of the curve and changes the
 *   slot that Add picks for demanding tasks.
 *
 * Responsive contract:
 * - >=1180px: backlog, day, and block panel together.
 * - 760 to 1179px: the block panel opens as a Drawer from the end.
 * - <760px: Day and Tasks switch in place, and the block panel is a sheet.
 *
 * Container policy: panels and rows. Only blocks on the day are filled shapes.
 *
 * Fixture policy: Thursday, June 18, 2026, fixed at 1:15 PM. The focus timer
 * counts from a fixed value. No clock reads or randomness.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CalendarPlusIcon,
  CheckIcon,
  MinusIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  WandSparklesIcon,
} from 'lucide-react';

// ============= TIME =============

const at = (hour: number, minute = 0) => hour * 60 + minute;
const DAY_START = at(7);
const DAY_END = at(21);
const NOW = at(13, 15);
const SNAP = 15;
const MIN_LENGTH = 30;
const HOURS = Array.from({length: 15}, (_, index) => 7 + index);

function clock(time: number, hasPeriod = true): string {
  const hour = Math.floor(time / 60);
  const text = \`\${((hour + 11) % 12) + 1}:\${String(time % 60).padStart(2, '0')}\`;
  return hasPeriod ? \`\${text} \${hour < 12 ? 'AM' : 'PM'}\` : text;
}
function span(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} hr\` : \`\${hours} hr \${rest} min\`;
}
const countdown = (seconds: number) =>
  \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
const snap = (minutes: number) => Math.round(minutes / SNAP) * SNAP;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

// ============= DATA =============

type AreaId = 'work' | 'writing' | 'health' | 'home';
const AREAS: Record<AreaId, {name: string; vars: CSSProperties}> = {
  work: {name: 'Work', vars: tone('work')},
  writing: {name: 'Writing', vars: tone('writing')},
  health: {name: 'Health', vars: tone('health')},
  home: {name: 'Home', vars: tone('home')},
};
const AREA_IDS: AreaId[] = ['work', 'writing', 'health', 'home'];
function tone(id: string): CSSProperties {
  return {
    '--tone': \`var(--dp-\${id})\`,
    '--wash': \`var(--dp-\${id}-wash)\`,
    '--ink': \`var(--dp-\${id}-ink)\`,
  } as CSSProperties;
}

interface Task {
  id: string;
  title: string;
  area: AreaId;
  minutes: number;
  /** Demanding work goes where energy is highest. */
  isDeep?: boolean;
  /** Calendar events stay where they are. */
  isEvent?: boolean;
}
interface Placement {
  start: number;
  length: number;
}

const TASKS: Task[] = [
  {id: 'run', title: 'Easy run by the river', area: 'health', minutes: 45},
  {id: 'survey', title: 'Read the customer survey', area: 'work', minutes: 75, isDeep: true},
  {id: 'standup', title: 'Team check-in', area: 'work', minutes: 30, isEvent: true},
  {id: 'replies', title: 'Answer Marcus and Lena', area: 'work', minutes: 30},
  {id: 'review', title: 'Design review', area: 'work', minutes: 60, isEvent: true},
  {id: 'lunch', title: 'Lunch with Ines', area: 'home', minutes: 60, isEvent: true},
  {id: 'draft', title: 'Draft the launch post', area: 'writing', minutes: 90, isDeep: true},
  {id: 'prototype', title: 'Priya’s demo', area: 'work', minutes: 60},
  {id: 'landlord', title: 'Call landlord', area: 'home', minutes: 30},
  {id: 'theo', title: 'Pick up Theo', area: 'home', minutes: 30, isEvent: true},
  {id: 'dinner', title: 'Cook dinner', area: 'home', minutes: 60},
  {id: 'offsite', title: 'Outline the team offsite', area: 'work', minutes: 60, isDeep: true},
  {id: 'podcast', title: 'Edit the podcast script', area: 'writing', minutes: 45, isDeep: true},
  {id: 'denver', title: 'Book flights to Denver', area: 'home', minutes: 30},
  {id: 'expenses', title: 'File May expenses', area: 'work', minutes: 30},
  {id: 'gift', title: 'Order a gift for Mom', area: 'home', minutes: 30},
  {id: 'chapter', title: 'Read chapter four', area: 'writing', minutes: 45},
  {id: 'stretch', title: 'Stretch and foam roll', area: 'health', minutes: 30},
];
const PLACES: Record<string, Placement> = {
  run: {start: at(7), length: 45},
  survey: {start: at(8, 15), length: 75},
  standup: {start: at(9, 30), length: 30},
  replies: {start: at(10, 15), length: 30},
  review: {start: at(11), length: 60},
  lunch: {start: at(12), length: 60},
  draft: {start: at(13), length: 90},
  prototype: {start: at(14, 45), length: 60},
  landlord: {start: at(15, 15), length: 30},
  theo: {start: at(17, 30), length: 30},
  dinner: {start: at(18, 30), length: 60},
};
const DONE = ['run', 'survey', 'standup', 'replies', 'review', 'lunch'];

// ============= ENERGY =============

type Energy = 'low' | 'steady' | 'high';
const ENERGY_LIFT: Record<Energy, number> = {low: 0.62, steady: 1, high: 1.28};
const ENERGY_BY_HOUR = [0.34, 0.6, 0.88, 0.96, 0.86, 0.66, 0.44, 0.4, 0.58, 0.72, 0.66, 0.48, 0.36, 0.26, 0.2];

function energyAt(time: number, energy: Energy): number {
  const place = (time - DAY_START) / 60;
  const index = clamp(Math.floor(place), 0, ENERGY_BY_HOUR.length - 1);
  const next = Math.min(index + 1, ENERGY_BY_HOUR.length - 1);
  const part = place - index;
  const ease = part * part * (3 - 2 * part);
  const base = ENERGY_BY_HOUR[index] + (ENERGY_BY_HOUR[next] - ENERGY_BY_HOUR[index]) * ease;
  const lift = 1 + (ENERGY_LIFT[energy] - 1) * clamp((time - NOW) / 60, 0, 1);
  return clamp(base * lift, 0, 1);
}

/** Demanding work takes the best energy left today; the rest takes the first gap. */
function bestStart(task: Task, places: Record<string, Placement>, energy: Energy): number | null {
  const taken = Object.values(places);
  let best: number | null = null;
  let bestLevel = -1;
  for (let start = NOW; start + task.minutes <= DAY_END; start += SNAP) {
    const end = start + task.minutes;
    if (taken.some(item => start < item.start + item.length && item.start < end)) continue;
    if (!task.isDeep) return start;
    const level = (energyAt(start, energy) + energyAt(start + task.minutes / 2, energy) + energyAt(end, energy)) / 3;
    if (level > bestLevel + 0.005) {
      best = start;
      bestLevel = level;
    }
  }
  return best;
}

interface Block extends Placement {
  task: Task;
  col: number;
  cols: number;
}
/** Overlapping blocks share the width instead of hiding each other. */
function arrange(tasks: Task[], places: Record<string, Placement>): Block[] {
  const blocks: Block[] = tasks
    .filter(task => places[task.id])
    .map(task => ({task, ...places[task.id], col: 0, cols: 1}))
    .sort((a, b) => a.start - b.start || b.length - a.length);
  let group: Block[] = [];
  let ends: number[] = [];
  let groupEnd = -1;
  const close = () => group.forEach(block => (block.cols = ends.length));
  for (const block of blocks) {
    if (block.start >= groupEnd) {
      close();
      group = [];
      ends = [];
    }
    let col = ends.findIndex(end => end <= block.start);
    if (col === -1) col = ends.length;
    block.col = col;
    ends[col] = block.start + block.length;
    group.push(block);
    groupEnd = Math.max(groupEnd, block.start + block.length);
  }
  close();
  return blocks;
}

/** "Call Sam 45m" becomes a 45-minute task called "Call Sam". */
function readTask(text: string): {title: string; minutes: number} {
  const match = text.trim().match(/^(.*\\S)\\s+(\\d+(?:\\.\\d+)?)\\s*(m|min|h|hr)$/i);
  if (!match) return {title: text.trim(), minutes: 30};
  const amount = Number(match[2]) * (match[3].toLowerCase().startsWith('h') ? 60 : 1);
  return {title: match[1], minutes: clamp(snap(amount), MIN_LENGTH, 240)};
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FINE = '@media (pointer: fine)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#A8285F, #FF9CC2)',
  '--color-text-accent': 'light-dark(#A8285F, #FF9CC2)',
  '--color-icon-accent': 'light-dark(#A8285F, #FF9CC2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B0A20)',
  '--color-accent-muted': 'light-dark(rgba(168, 40, 95, 0.09), rgba(255, 156, 194, 0.14))',
  '--color-background-body': 'light-dark(#F7F6F8, #131216)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A191E)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A191E)',
  '--color-background-popover': 'light-dark(#FFFFFF, #232228)',
  '--color-text-secondary': 'light-dark(#625E6A, #ADA9B6)',
  '--color-border': 'light-dark(#E8E5EB, #302E36)',
  '--color-border-emphasized': 'light-dark(#CFCAD5, #4B4854)',
  '--color-neutral': 'light-dark(rgba(60, 50, 80, 0.07), rgba(240, 235, 255, 0.1))',
  '--color-overlay-hover': 'light-dark(rgba(60, 50, 80, 0.05), rgba(255, 255, 255, 0.05))',
  '--dp-now': 'light-dark(#D3245F, #FF7FAE)',
  '--dp-work': 'light-dark(#3D63C9, #8FB0FF)',
  '--dp-work-wash': 'light-dark(#E2E9FB, #232D49)',
  '--dp-work-ink': 'light-dark(#22397C, #D3DFFF)',
  '--dp-writing': 'light-dark(#B85A1E, #FFB27D)',
  '--dp-writing-wash': 'light-dark(#FCE8DA, #41291B)',
  '--dp-writing-ink': 'light-dark(#6D310B, #FFDCC4)',
  '--dp-health': 'light-dark(#1E7F5C, #7FD9B4)',
  '--dp-health-wash': 'light-dark(#DBF2E8, #17352A)',
  '--dp-health-ink': 'light-dark(#0E4A34, #C5F2DF)',
  '--dp-home': 'light-dark(#8D7410, #E3CB65)',
  '--dp-home-wash': 'light-dark(#F7F0CF, #383112)',
  '--dp-home-ink': 'light-dark(#534306, #F5E8AE)',
  '--dp-curve-from': 'light-dark(#F7C4D8, #7A3452)',
  '--dp-curve-to': 'light-dark(#EE86AE, #C95A88)',
} as CSSProperties;

const pulse = stylex.keyframes({
  '0%': {opacity: 0, transform: 'translateY(6px)'},
  '100%': {opacity: 1, transform: 'translateY(0)'},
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
  dragging: {cursor: 'grabbing', userSelect: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  mark: {width: 34, height: 34, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- backlog ----
  rail: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, boxSizing: 'border-box'},
  railDrop: {boxShadow: 'inset 0 0 0 2px var(--color-accent)', backgroundColor: 'var(--color-accent-muted)'},
  railTop: {display: 'flex', flexDirection: 'column', gap: 12, paddingInline: 20, paddingBlockStart: 20, paddingBlockEnd: 12},
  railHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  chips: {display: 'flex', flexWrap: 'wrap', gap: {default: 3, [PHONE]: 8}},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: {default: 28, [PHONE]: 36},
    paddingInline: {default: 6, [PHONE]: 12},
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  chipOn: {backgroundColor: 'var(--wash)', color: 'var(--ink)', boxShadow: 'inset 0 0 0 1px var(--tone)'},
  dot: {width: 8, height: 8, borderRadius: 3, flexShrink: 0, backgroundColor: 'var(--tone)'},
  list: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin', paddingInline: 12, paddingBlockEnd: 20},
  task: {
    display: 'grid',
    gridTemplateColumns: '4px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 54,
    paddingInlineStart: 8,
    paddingInlineEnd: 4,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: {default: 'default', [FINE]: 'grab'},
  },
  taskLifted: {opacity: 0.35},
  spine: {width: 4, height: 32, borderRadius: 2, backgroundColor: 'var(--tone)'},
  taskTitle: {display: 'block', fontSize: 14, lineHeight: '19px', fontWeight: 550, overflowWrap: 'anywhere'},

  // ---- timeline ----
  main: {position: 'relative', height: '100%', backgroundColor: 'var(--color-background-surface)'},
  scroll: {height: '100%', overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'thin'},
  day: {
    display: 'grid',
    gridTemplateColumns: {default: '58px 50px minmax(0, 1fr)', [PHONE]: '48px 24px minmax(0, 1fr)'},
    paddingInlineStart: {default: 20, [PHONE]: 12},
    paddingInlineEnd: {default: 28, [PHONE]: 12},
    paddingBlockStart: 38,
    paddingBlockEnd: 28,
    maxWidth: 900,
    marginInline: 'auto',
  },
  gutter: {position: 'relative'},
  hour: {
    position: 'absolute',
    insetInlineEnd: 12,
    transform: 'translateY(-50%)',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  curve: {display: 'block', overflow: 'visible'},
  curveName: {
    position: 'absolute',
    insetBlockStart: -28,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  lane: {position: 'relative'},
  rule: {position: 'absolute', insetInline: 0, height: 1, backgroundColor: 'var(--color-border)'},
  past: {position: 'absolute', insetInline: 0, insetBlockStart: 0, backgroundColor: 'var(--color-overlay-hover)', opacity: 0.55},
  block: {
    position: 'absolute',
    boxSizing: 'border-box',
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr)',
    columnGap: 9,
    alignItems: 'start',
    paddingInlineStart: 10,
    paddingInlineEnd: 10,
    paddingBlock: 7,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: 'var(--wash)',
    color: 'var(--ink)',
    cursor: {default: 'pointer', [FINE]: 'grab'},
    transitionProperty: 'box-shadow, opacity',
    transitionDuration: '140ms',
  },
  blockTiny: {paddingBlock: 3, alignItems: 'center'},
  blockShort: {paddingBlock: 2},
  blockEvent: {
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
  },
  blockOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--tone)', zIndex: 2},
  blockDone: {opacity: 0.76},
  blockGhost: {opacity: 0.35},
  blockTarget: {boxShadow: 'var(--shadow-high)', zIndex: 4, cursor: 'grabbing', pointerEvents: 'none'},
  progress: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    backgroundColor: 'var(--tone)',
    opacity: 0.17,
    pointerEvents: 'none',
    transitionProperty: 'height',
    transitionDuration: {default: '900ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'linear',
  },
  tick: {
    position: 'relative',
    zIndex: 1,
    display: 'grid',
    placeItems: 'center',
    width: 18,
    height: 18,
    marginBlockStart: 1,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    boxShadow: 'inset 0 0 0 1.5px var(--tone)',
    color: 'var(--wash)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    '::before': {content: '""', position: 'absolute', inset: -10},
    transform: {default: 'scale(1)', ':active': 'scale(0.88)'},
  },
  tickOn: {backgroundColor: 'var(--tone)'},
  blockText: {
    position: 'relative',
    display: 'block',
    width: '100%',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'inherit',
    outline: 'none',
    '::before': {content: '""', position: 'absolute', insetBlock: -40, insetInline: -10},
  },
  blockFocus: {
    outline: {default: 'none', ':has(:focus-visible)': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  blockTitle: {
    display: 'block',
    fontSize: {default: 14, [PHONE]: 13},
    lineHeight: '20px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  struck: {textDecorationLine: 'line-through', textDecorationThickness: 1},
  blockTime: {display: 'block', fontSize: 13, lineHeight: '17px', fontVariantNumeric: 'tabular-nums', opacity: 0.86},
  inlineTime: {fontWeight: 400, opacity: 0.86, fontVariantNumeric: 'tabular-nums', marginInlineStart: 8, fontSize: 13},
  grip: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    height: 9,
    display: {default: 'none', [FINE]: 'block'},
    cursor: 'ns-resize',
    zIndex: 1,
  },
  now: {position: 'absolute', insetInlineStart: -6, insetInlineEnd: 0, height: 2, backgroundColor: 'var(--dp-now)', pointerEvents: 'none'},
  nowDot: {position: 'absolute', insetInlineStart: 0, insetBlockStart: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: 'var(--dp-now)'},
  nowText: {
    position: 'absolute',
    insetInlineEnd: 8,
    transform: 'translateY(-50%)',
    zIndex: 3,
    paddingInline: 4,
    backgroundColor: 'var(--color-background-surface)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 700,
    color: 'var(--dp-now)',
    fontVariantNumeric: 'tabular-nums',
  },
  floating: {
    position: 'fixed',
    zIndex: 40,
    pointerEvents: 'none',
    maxWidth: 240,
    paddingInline: 12,
    paddingBlock: 8,
    borderRadius: 9,
    backgroundColor: 'var(--wash)',
    color: 'var(--ink)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    transform: 'translate(-16px, -50%)',
  },
  note: {
    position: 'absolute',
    insetInline: 16,
    insetBlockEnd: 16,
    marginInline: 'auto',
    width: 'fit-content',
    maxWidth: 'calc(100% - 32px)',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    paddingInlineStart: 16,
    paddingInlineEnd: 8,
    minHeight: 44,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 14,
    lineHeight: '19px',
    zIndex: 6,
    animationName: pulse,
    animationDuration: {default: '200ms', [REDUCED]: '0ms'},
  },
  undo: {
    height: 32,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 700,
    textDecorationLine: 'underline',
    textUnderlineOffset: 3,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
  },

  // ---- block panel ----
  side: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin'},
  section: {paddingInline: 24, paddingBlock: 22},
  sectionLine: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  sideTitle: {fontSize: 19, lineHeight: '25px', fontWeight: 650, margin: 0, textWrap: 'balance'},
  dial: {position: 'relative', width: 184, height: 184, marginInline: 'auto', marginBlockStart: 20},
  dialArc: {
    transitionProperty: 'stroke-dashoffset',
    transitionDuration: {default: '900ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'linear',
  },
  dialText: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'},
  dialTime: {fontSize: 40, lineHeight: '46px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  actions: {display: 'flex', gap: 8, marginBlockStart: 18},
  stepRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, fontSize: 14},
  stepper: {display: 'flex', alignItems: 'center', gap: 4},
  stepValue: {minWidth: 92, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  steps: {marginBlockStart: 14},
  warn: {
    marginBlockStart: 14,
    paddingInline: 14,
    paddingBlock: 12,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-warning-muted)',
    color: 'var(--color-text-warning)',
    fontSize: 14,
    lineHeight: '20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 10,
  },
  h2: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  mix: {display: 'flex', gap: 2, height: 12, marginBlock: 14, borderRadius: 4, overflow: 'hidden'},
  mixPart: {
    backgroundColor: 'var(--tone)',
    minWidth: 3,
    transitionProperty: 'flex-grow',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  mixRow: {display: 'grid', gridTemplateColumns: '8px 1fr auto', columnGap: 10, alignItems: 'center', minHeight: 28, fontSize: 14},
  wrapRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44},
  dialogBody: {paddingInline: 16, paddingBlockEnd: 4, display: 'flex', flexDirection: 'column', gap: 12},
  dialogFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8, marginBlockStart: 8},
});

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="34" height="34" rx="10" fill="var(--color-accent)" />
      <path d="M17 7.5a9.5 9.5 0 1 1-9.5 9.5" fill="none" stroke="var(--color-on-accent)" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" />
      <path d="M17 12v5.4l3.8 2.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EnergyCurve({energy, hourHeight, width}: {energy: Energy; hourHeight: number; width: number}) {
  const height = ((DAY_END - DAY_START) / 60) * hourHeight;
  const edge: string[] = [];
  for (let time = DAY_START; time <= DAY_END; time += 5) {
    const y = ((time - DAY_START) / 60) * hourHeight;
    edge.push(\`\${(3 + (energyAt(time, energy) - 0.15) * (width - 3)).toFixed(1)} \${y.toFixed(1)}\`);
  }
  return (
    <svg
      role="img"
      aria-label="Expected energy, highest around 10 in the morning with a second rise near 4"
      width={width}
      height={height}
      {...stylex.props(s.curve)}>
      <defs>
        <linearGradient id="dp-curve" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--dp-curve-from)" />
          <stop offset="1" stopColor="var(--dp-curve-to)" />
        </linearGradient>
      </defs>
      <path d={\`M0 0 L\${edge.join(' L')} L0 \${height} Z\`} fill="url(#dp-curve)" />
    </svg>
  );
}

function Dial({left, total, label}: {left: number; total: number; label: string}) {
  const around = 2 * Math.PI * 84;
  return (
    <div {...stylex.props(s.dial)}>
      <svg viewBox="0 0 184 184" aria-hidden="true">
        <circle cx="92" cy="92" r="84" fill="none" stroke="var(--wash)" strokeWidth="12" />
        <circle
          cx="92"
          cy="92"
          r="84"
          fill="none"
          stroke="var(--tone)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={around}
          strokeDashoffset={around * (1 - left / total)}
          transform="rotate(-90 92 92)"
          {...stylex.props(s.dialArc)}
        />
      </svg>
      <div role="timer" aria-label={\`\${countdown(left)} left\`} {...stylex.props(s.dialText)}>
        <span {...stylex.props(s.dialTime)}>{countdown(left)}</span>
        <span {...stylex.props(s.sub)}>{label}</span>
      </div>
    </div>
  );
}

// ============= PAGE =============

interface Drag {
  id: string;
  mode: 'move' | 'resize' | 'new';
  /** Minutes between the top of the block and the pointer. */
  grab: number;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  hasMoved: boolean;
  /** Where it would land; null when it is off the day. */
  start: number | null;
  length: number;
  isOverRail: boolean;
}
interface Note {
  text: string;
  before: {tasks: Task[]; places: Record<string, Placement>; done: string[]} | null;
}

export default function DayPlannerTimeblock() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isWide = useMediaQuery('(min-width: 1180px)');
  const hourHeight = isPhone ? 64 : 58;

  const [tasks, setTasks] = useState(TASKS);
  const [places, setPlaces] = useState(PLACES);
  const [done, setDone] = useState(DONE);
  const [selectedId, setSelectedId] = useState<string>('draft');
  const [energy, setEnergy] = useState<Energy>('steady');
  const [elapsed, setElapsed] = useState<Record<string, number>>({draft: 15 * 60 + 12});
  const [runningId, setRunningId] = useState<string | null>(null);
  const [area, setArea] = useState<AreaId | null>(null);
  const [text, setText] = useState('');
  const [view, setView] = useState('day');
  const [isSideOpen, setIsSideOpen] = useState(false);
  const [isWrapOpen, setIsWrapOpen] = useState(false);
  const [carry, setCarry] = useState<string[]>([]);
  const [closed, setClosed] = useState<{carried: number; before: NonNullable<Note['before']>} | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [count, setCount] = useState(1);
  const [drag, setDragState] = useState<Drag | null>(null);

  const dragRef = useRef<Drag | null>(null);
  const laneRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const setDrag = useCallback((next: Drag | null) => {
    dragRef.current = next;
    setDragState(next);
  }, []);

  const blocks = useMemo(() => arrange(tasks, places), [tasks, places]);
  const backlog = tasks.filter(task => !places[task.id] && !done.includes(task.id));
  const shown = backlog.filter(task => area === null || task.area === area);
  const selected = tasks.find(task => task.id === selectedId && places[task.id]) ?? null;
  const planned = blocks.reduce((sum, block) => sum + block.length, 0);
  const doneCount = blocks.filter(block => done.includes(block.task.id)).length;
  const unfinished = blocks.filter(block => !done.includes(block.task.id) && !block.task.isEvent);
  let openMinutes = 0;
  for (let time = NOW; time < DAY_END; time += SNAP) {
    if (!blocks.some(block => block.start <= time && time < block.start + block.length)) openMinutes += SNAP;
  }

  // The timer is the only thing on the page that moves with real time.
  useEffect(() => {
    if (runningId === null) return undefined;
    const timer = window.setInterval(
      () => setElapsed(map => ({...map, [runningId]: (map[runningId] ?? 0) + 1})),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [runningId]);

  useEffect(() => {
    if (note === null) return undefined;
    const timer = window.setTimeout(() => setNote(null), 8000);
    return () => window.clearTimeout(timer);
  }, [note]);

  useEffect(() => {
    if (!isPhone || view !== 'day' || !scrollRef.current) return;
    scrollRef.current.scrollTop = ((NOW - DAY_START) / 60) * 64 - 180;
  }, [isPhone, view]);

  function remember(message: string) {
    setNote({text: message, before: {tasks, places, done}});
  }
  function restore(before: NonNullable<Note['before']>) {
    setTasks(before.tasks);
    setPlaces(before.places);
    setDone(before.done);
    setNote(null);
  }
  function place(id: string, start: number, length: number) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    remember(\`\${task.title}, \${clock(start)}\`);
    setPlaces(map => ({...map, [id]: {start, length}}));
    setSelectedId(id);
  }
  function sendBack(id: string) {
    const task = tasks.find(item => item.id === id);
    if (!task || task.isEvent) return;
    remember(\`\${task.title} is back in your tasks\`);
    setPlaces(map => Object.fromEntries(Object.entries(map).filter(([key]) => key !== id)));
    setDone(list => list.filter(key => key !== id));
    if (runningId === id) setRunningId(null);
    setIsSideOpen(false);
  }
  function add(task: Task) {
    const start = bestStart(task, places, energy);
    if (start === null) {
      setNote({text: \`No \${span(task.minutes)} gap left today\`, before: null});
      return;
    }
    place(task.id, start, task.minutes);
  }
  function planRest() {
    const next = {...places};
    let added = 0;
    for (const task of [...backlog].sort((a, b) => Number(b.isDeep ?? false) - Number(a.isDeep ?? false))) {
      const start = bestStart(task, next, energy);
      if (start === null) continue;
      next[task.id] = {start, length: task.minutes};
      added += 1;
    }
    if (added === 0) {
      setNote({text: 'The rest of today is full', before: null});
      return;
    }
    remember(\`Planned \${added} \${added === 1 ? 'task' : 'tasks'} around your energy\`);
    setPlaces(next);
  }
  function toggleDone(id: string) {
    setDone(list => (list.includes(id) ? list.filter(key => key !== id) : [...list, id]));
    if (runningId === id) setRunningId(null);
  }
  function nudge(id: string, by: number, isLength = false) {
    const current = places[id];
    const task = tasks.find(item => item.id === id);
    if (!current || !task || task.isEvent) return;
    const next = isLength
      ? {start: current.start, length: clamp(current.length + by, MIN_LENGTH, DAY_END - current.start)}
      : {start: clamp(current.start + by, DAY_START, DAY_END - current.length), length: current.length};
    setPlaces(map => ({...map, [id]: next}));
  }
  function createTask() {
    const {title, minutes} = readTask(text);
    if (!title) return;
    setTasks(list => [{id: \`new-\${count}\`, title, minutes, area: area ?? 'work'}, ...list]);
    setCount(value => value + 1);
    setText('');
  }

  // ---- drag ----
  function lift(event: ReactPointerEvent, id: string, mode: Drag['mode'], length: number, start: number) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const lane = laneRef.current?.getBoundingClientRect();
    const pointer = lane ? DAY_START + ((event.clientY - lane.top) / hourHeight) * 60 : 0;
    dragRef.current = {
      id,
      mode,
      grab: mode === 'new' ? 15 : pointer - start,
      fromX: event.clientX,
      fromY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      hasMoved: false,
      start: mode === 'new' ? null : start,
      length,
      isOverRail: false,
    };
    setDrag(dragRef.current);
  }
  const dragId = drag?.id ?? null;
  const placeRef = useRef(place);
  const sendBackRef = useRef(sendBack);
  useEffect(() => {
    placeRef.current = place;
    sendBackRef.current = sendBack;
  });
  useEffect(() => {
    if (dragId === null) return undefined;
    const onMove = (event: PointerEvent) => {
      const now = dragRef.current;
      const lane = laneRef.current?.getBoundingClientRect();
      if (!now || !lane) return;
      const hasMoved = now.hasMoved || Math.hypot(event.clientX - now.fromX, event.clientY - now.fromY) > 4;
      if (!hasMoved) return;
      event.preventDefault();
      const pointer = DAY_START + ((event.clientY - lane.top) / hourHeight) * 60;
      const isOnDay = event.clientX > lane.left - 110 && event.clientX < lane.right + 30;
      const rail = railRef.current?.getBoundingClientRect();
      const next: Drag = {
        ...now,
        hasMoved,
        x: event.clientX,
        y: event.clientY,
        isOverRail: now.mode === 'move' && rail !== undefined && event.clientX < rail.right,
      };
      if (now.mode === 'resize' && now.start !== null) {
        next.length = clamp(snap(pointer - now.start), MIN_LENGTH, DAY_END - now.start);
      } else {
        next.start = isOnDay ? clamp(snap(pointer - now.grab), DAY_START, DAY_END - now.length) : null;
      }
      setDrag(next);
    };
    const onUp = () => {
      const now = dragRef.current;
      setDrag(null);
      if (!now || !now.hasMoved) return;
      if (now.isOverRail) sendBackRef.current(now.id);
      else if (now.start !== null) placeRef.current(now.id, now.start, now.length);
    };
    const onCancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrag(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onCancel);
    };
  }, [dragId, hourHeight, setDrag]);

  function onBlockKey(event: ReactKeyboardEvent, id: string) {
    const by = event.key === 'ArrowUp' ? -SNAP : event.key === 'ArrowDown' ? SNAP : 0;
    if (by !== 0) {
      event.preventDefault();
      nudge(id, by, event.shiftKey);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      sendBack(id);
    }
  }

  const topOf = (time: number) => ((time - DAY_START) / 60) * hourHeight;
  const live = drag?.hasMoved ? drag : null;
  const liveTask = live ? tasks.find(task => task.id === live.id) : undefined;

  // ---- backlog ----
  const rail = (
    <div ref={railRef} {...stylex.props(s.rail, live?.isOverRail && s.railDrop)}>
      <div {...stylex.props(s.railTop)}>
        <div {...stylex.props(s.railHead)}>
          <Heading level={4} accessibilityLevel={2}>Tasks</Heading>
          <span {...stylex.props(s.sub, s.num)}>
            {backlog.length === 0 ? 'None waiting' : span(backlog.reduce((sum, task) => sum + task.minutes, 0))}
          </span>
        </div>
        <TextInput
          label="Add a task"
          isLabelHidden
          placeholder="Call Sam 45m"
          startIcon={PlusIcon}
          size={isPhone ? 'lg' : 'md'}
          value={text}
          onChange={setText}
          onEnter={createTask}
        />
        <div role="group" aria-label="Show one area" {...stylex.props(s.chips)}>
          {AREA_IDS.map(id => (
            <button
              key={id}
              type="button"
              aria-pressed={area === id}
              onClick={() => setArea(area === id ? null : id)}
              style={AREAS[id].vars}
              {...stylex.props(s.chip, area === id && s.chipOn)}>
              <span {...stylex.props(s.dot)} />
              {AREAS[id].name}
            </button>
          ))}
        </div>
      </div>
      <div {...stylex.props(s.list)}>
        {shown.map(task => (
          <div
            key={task.id}
            style={AREAS[task.area].vars}
            onPointerDown={event => {
              if ((event.target as HTMLElement).closest('button')) return;
              event.preventDefault();
              lift(event, task.id, 'new', task.minutes, 0);
            }}
            {...stylex.props(s.task, live?.id === task.id && s.taskLifted)}>
            <span {...stylex.props(s.spine)} />
            <span>
              <span {...stylex.props(s.taskTitle)}>{task.title}</span>
              <span {...stylex.props(s.sub, s.num)}>
                {span(task.minutes)}
                {task.isDeep && ', needs focus'}
              </span>
            </span>
            <IconButton
              label={\`Add \${task.title} to today\`}
              tooltip="Add to today"
              variant="ghost"
              size={isPhone ? 'lg' : 'md'}
              icon={<Icon icon={CalendarPlusIcon} size="sm" />}
              onClick={() => add(task)}
            />
          </div>
        ))}
        {shown.length === 0 && (
          <EmptyState
            isCompact
            headingLevel={3}
            title={backlog.length === 0 ? 'Everything has a time' : \`No \${area ? AREAS[area].name.toLowerCase() : ''} tasks\`}
            description={backlog.length === 0 ? 'New tasks you add will wait here.' : 'Pick another area to see the rest.'}
          />
        )}
        {isPhone && backlog.length > 0 && (
          <div style={{padding: '16px 8px 8px'}}>
            <Button
              label="Plan the rest of today"
              variant="primary"
              size="lg"
              width="100%"
              icon={<Icon icon={WandSparklesIcon} size="sm" color="inherit" />}
              onClick={() => {
                planRest();
                setView('day');
              }}
            />
          </div>
        )}
      </div>
    </div>
  );

  // ---- timeline ----
  function drawBlock(block: Block, kind: 'real' | 'target') {
    const {task} = block;
    const isDone = done.includes(task.id);
    const isTiny = block.length <= 30;
    const isShort = block.length === 45;
    const isLifted = kind === 'real' && live?.id === task.id;
    const isOn = kind === 'real' && selectedId === task.id && (isWide || isSideOpen);
    const spent = Math.min(1, (elapsed[task.id] ?? 0) / (block.length * 60));
    const share = 100 / block.cols;
    return (
      <div
        key={\`\${task.id}-\${kind}\`}
        onPointerDown={event => {
          if (task.isEvent || (event.target as HTMLElement).closest('[data-tick]')) return;
          lift(event, task.id, 'move', block.length, block.start);
        }}
        style={{
          ...AREAS[task.area].vars,
          top: topOf(block.start) + 1,
          height: (block.length / 60) * hourHeight - 3,
          left: \`calc(\${block.col * share}% + \${block.col === 0 ? 8 : 4}px)\`,
          width: \`calc(\${share}% - \${block.cols === 1 ? 8 : 6}px)\`,
        }}
        {...stylex.props(
          s.block,
          isTiny && s.blockTiny,
          isShort && s.blockShort,
          task.isEvent && s.blockEvent,
          isDone && s.blockDone,
          isLifted && s.blockGhost,
          s.blockFocus,
          isOn && s.blockOn,
          kind === 'target' && s.blockTarget,
        )}>
        {spent > 0 && !isDone && <span style={{height: \`\${spent * 100}%\`}} {...stylex.props(s.progress)} />}
        <button
          type="button"
          data-tick=""
          role="checkbox"
          aria-checked={isDone}
          aria-label={\`\${task.title} done\`}
          onClick={() => toggleDone(task.id)}
          {...stylex.props(s.tick, isDone && s.tickOn)}>
          {isDone && <Icon icon={CheckIcon} size="xsm" color="inherit" strokeWidth={3} />}
        </button>
        <button
          type="button"
          aria-pressed={isOn}
          aria-label={\`\${task.title}, \${clock(block.start)} to \${clock(block.start + block.length)}\`}
          aria-keyshortcuts="ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown Delete"
          onClick={() => {
            setSelectedId(task.id);
            if (!isWide) setIsSideOpen(true);
          }}
          onKeyDown={event => onBlockKey(event, task.id)}
          {...stylex.props(s.blockText)}>
          <span {...stylex.props(s.blockTitle)}>
            <span {...stylex.props(isDone && s.struck)}>{task.title}</span>
            {isTiny && block.cols === 1 && <span {...stylex.props(s.inlineTime)}>{clock(block.start)}</span>}
          </span>
          {!isTiny && (
            <span {...stylex.props(s.blockTime)}>
              {clock(block.start, false)} to {clock(block.start + block.length)}
            </span>
          )}
        </button>
        {!task.isEvent && kind === 'real' && (
          <span
            onPointerDown={event => {
              event.stopPropagation();
              event.preventDefault();
              lift(event, task.id, 'resize', block.length, block.start);
            }}
            {...stylex.props(s.grip)}
          />
        )}
      </div>
    );
  }

  const height = topOf(DAY_END);
  const day = (
    <div {...stylex.props(s.main)}>
      <div ref={scrollRef} {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.day)}>
          <div aria-hidden="true" style={{height}} {...stylex.props(s.gutter)}>
            {HOURS.filter(hour => hour !== 13).map(hour => (
              <span key={hour} style={{top: topOf(at(hour))}} {...stylex.props(s.hour)}>
                {((hour + 11) % 12) + 1} {hour < 12 ? 'AM' : 'PM'}
              </span>
            ))}
            <span style={{top: topOf(NOW)}} {...stylex.props(s.nowText)}>
              {clock(NOW, false)}
            </span>
          </div>
          <div style={{position: 'relative'}}>
            <span aria-hidden="true" {...stylex.props(s.curveName)}>Energy</span>
            <EnergyCurve energy={energy} hourHeight={hourHeight} width={isPhone ? 18 : 40} />
          </div>
          <div ref={laneRef} style={{height}} {...stylex.props(s.lane)}>
            {HOURS.map(hour => (
              <span key={hour} style={{top: topOf(at(hour))}} {...stylex.props(s.rule)} />
            ))}
            <span style={{height: topOf(NOW)}} {...stylex.props(s.past)} />
            <span style={{top: topOf(NOW) - 1}} {...stylex.props(s.now)}>
              <span {...stylex.props(s.nowDot)} />
            </span>
            {blocks.map(block => drawBlock(block, 'real'))}
            {live && liveTask && live.start !== null && !live.isOverRail &&
              drawBlock({task: liveTask, start: live.start, length: live.length, col: 0, cols: 1}, 'target')}
          </div>
        </div>
      </div>
      {note && (
        <div role="status" {...stylex.props(s.note)} style={{paddingInlineEnd: note.before ? 8 : 16}}>
          <span>{note.text}</span>
          {note.before && (
            <button type="button" onClick={() => note.before && restore(note.before)} {...stylex.props(s.undo)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );

  // ---- block panel ----
  const spot = selected ? places[selected.id] : null;
  const clash =
    selected && spot
      ? blocks.find(
          block =>
            block.task.id !== selected.id &&
            block.start < spot.start + spot.length &&
            spot.start < block.start + block.length,
        )
      : undefined;
  const clashEnd = clash ? clash.start + clash.length : 0;
  const isRunning = selected !== null && runningId === selected.id;
  const total = spot ? spot.length * 60 : 1;
  const left = selected ? Math.max(0, total - (elapsed[selected.id] ?? 0)) : 0;
  const isSelectedDone = selected !== null && done.includes(selected.id);

  const side = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.section)}>
        {selected && spot ? (
          <div style={AREAS[selected.area].vars}>
            <h2 {...stylex.props(s.sideTitle)}>{selected.title}</h2>
            <span {...stylex.props(s.sub, s.num)} style={{marginBlockStart: 4}}>
              {clock(spot.start, false)} to {clock(spot.start + spot.length)}, {AREAS[selected.area].name.toLowerCase()}
            </span>
            {selected.isEvent ? (
              <p {...stylex.props(s.sub)} style={{marginBlock: '14px 0'}}>
                This is on your calendar, so its time stays put.
              </p>
            ) : (
              <>
                {!isSelectedDone && (
                  <>
                    <Dial left={left} total={total} label={left === 0 ? 'Time is up' : isRunning ? 'left' : left === total ? 'to focus' : 'left, paused'} />
                    <div {...stylex.props(s.actions)}>
                      <Button
                        label={isRunning ? 'Pause' : (elapsed[selected.id] ?? 0) > 0 ? 'Resume' : 'Start focus'}
                        variant="primary"
                        size="lg"
                        width="100%"
                        isDisabled={left === 0}
                        icon={<Icon icon={isRunning ? PauseIcon : PlayIcon} size="sm" color="inherit" />}
                        onClick={() => setRunningId(isRunning ? null : selected.id)}
                      />
                      <Button label="Done" variant="secondary" size="lg" width="100%" onClick={() => toggleDone(selected.id)} />
                    </div>
                  </>
                )}
                {isSelectedDone && (
                  <div {...stylex.props(s.actions)}>
                    <Button label="Not done yet" variant="secondary" onClick={() => toggleDone(selected.id)} />
                  </div>
                )}
                <div {...stylex.props(s.steps)}>
                  {(
                    [
                      ['Starts', clock(spot.start), false],
                      ['Lasts', span(spot.length), true],
                    ] as const
                  ).map(([name, value, isLength]) => (
                    <div key={name} {...stylex.props(s.stepRow)}>
                      <span>{name}</span>
                      <span {...stylex.props(s.stepper)}>
                        <IconButton
                          label={isLength ? '15 minutes shorter' : '15 minutes earlier'}
                          variant="ghost"
                          size={isPhone ? 'lg' : 'sm'}
                          icon={<Icon icon={MinusIcon} size="sm" />}
                          onClick={() => nudge(selected.id, -SNAP, isLength)}
                        />
                        <span aria-live="polite" {...stylex.props(s.stepValue)}>{value}</span>
                        <IconButton
                          label={isLength ? '15 minutes longer' : '15 minutes later'}
                          variant="ghost"
                          size={isPhone ? 'lg' : 'sm'}
                          icon={<Icon icon={PlusIcon} size="sm" />}
                          onClick={() => nudge(selected.id, SNAP, isLength)}
                        />
                      </span>
                    </div>
                  ))}
                </div>
                {clash && !isSelectedDone && (
                  <div {...stylex.props(s.warn)}>
                    <span>This overlaps {clash.task.title}, which ends at {clock(clashEnd)}.</span>
                    {clashEnd + spot.length <= DAY_END && (
                      <Button
                        label={\`Start at \${clock(clashEnd)}\`}
                        variant="secondary"
                        size="sm"
                        onClick={() => place(selected.id, clashEnd, spot.length)}
                      />
                    )}
                  </div>
                )}
                <div style={{marginBlockStart: 8, marginInlineStart: -12}}>
                  <Button label="Take off today" variant="ghost" size="sm" onClick={() => sendBack(selected.id)} />
                </div>
              </>
            )}
          </div>
        ) : (
          <EmptyState isCompact headingLevel={2} title="No block selected" description="Pick a block on the day to time it or move it." />
        )}
      </div>
      <div {...stylex.props(s.section, s.sectionLine)}>
        <h2 {...stylex.props(s.h2)}>Energy right now</h2>
        <div style={{marginBlockStart: 12}}>
          <SegmentedControl
            label="Energy right now"
            layout="fill"
            size={isPhone ? 'lg' : 'md'}
            value={energy}
            onChange={value => setEnergy(value as Energy)}>
            <SegmentedControlItem value="low" label="Low" />
            <SegmentedControlItem value="steady" label="Steady" />
            <SegmentedControlItem value="high" label="High" />
          </SegmentedControl>
        </div>
        <p aria-live="polite" {...stylex.props(s.sub)} style={{marginBlock: '10px 0'}}>
          {energy === 'low'
            ? 'Your afternoon peak is smaller. Keep it for one hard thing.'
            : energy === 'high'
              ? 'A strong afternoon. Hard tasks land around 4 PM.'
              : 'Hard tasks land near 4 PM, your second peak.'}
        </p>
      </div>
      <div {...stylex.props(s.section, s.sectionLine)}>
        <div {...stylex.props(s.railHead)}>
          <h2 {...stylex.props(s.h2)}>{span(planned)} planned</h2>
          <span {...stylex.props(s.sub, s.num)}>{span(openMinutes)} open</span>
        </div>
        <div aria-hidden="true" {...stylex.props(s.mix)}>
          {AREA_IDS.map(id => {
            const minutes = blocks.filter(block => block.task.area === id).reduce((sum, block) => sum + block.length, 0);
            return minutes > 0 ? <span key={id} style={{...AREAS[id].vars, flexGrow: minutes}} {...stylex.props(s.mixPart)} /> : null;
          })}
        </div>
        {AREA_IDS.map(id => {
          const minutes = blocks.filter(block => block.task.area === id).reduce((sum, block) => sum + block.length, 0);
          return (
            <div key={id} style={AREAS[id].vars} {...stylex.props(s.mixRow)}>
              <span {...stylex.props(s.dot)} />
              <span>{AREAS[id].name}</span>
              <span {...stylex.props(s.num)}>{minutes === 0 ? 'None' : span(minutes)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page, live && s.dragging)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  {isPhone ? 'Thu, June 18' : 'Thursday, June 18'}
                </Heading>
                <span aria-live="polite" {...stylex.props(s.sub, s.num)}>
                  {closed
                    ? \`Day closed\${closed.carried > 0 ? \`, \${closed.carried} moved to Friday\` : ''}\`
                    : \`\${doneCount} of \${blocks.length} done\`}
                </span>
              </div>
              {!isWide && (
                <IconButton
                  label="Block, energy, and totals"
                  variant="ghost"
                  size={isPhone ? 'lg' : 'md'}
                  icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
                  onClick={() => setIsSideOpen(true)}
                />
              )}
              {closed ? (
                <Button
                  label="Reopen day"
                  variant="secondary"
                  onClick={() => {
                    restore(closed.before);
                    setClosed(null);
                  }}
                />
              ) : isPhone ? (
                <IconButton
                  label="Wrap up the day"
                  variant="ghost"
                  size="lg"
                  icon={<Icon icon={MoonIcon} size="sm" />}
                  onClick={() => {
                    setCarry(unfinished.map(block => block.task.id));
                    setIsWrapOpen(true);
                  }}
                />
              ) : (
                <>
                  <Button
                    label="Wrap up"
                    variant="ghost"
                    icon={<Icon icon={MoonIcon} size="sm" />}
                    onClick={() => {
                      setCarry(unfinished.map(block => block.task.id));
                      setIsWrapOpen(true);
                    }}
                  />
                  <Button
                    label="Plan the rest"
                    variant="primary"
                    isDisabled={backlog.length === 0}
                    icon={<Icon icon={WandSparklesIcon} size="sm" color="inherit" />}
                    onClick={planRest}
                  />
                </>
              )}
            </div>
            {isPhone && (
              <div style={{marginBlockStart: 12}}>
                <SegmentedControl label="View" layout="fill" size="lg" value={view} onChange={setView}>
                  <SegmentedControlItem value="day" label="Day" />
                  <SegmentedControlItem value="tasks" label={backlog.length > 0 ? \`Tasks (\${backlog.length})\` : 'Tasks'} />
                </SegmentedControl>
              </div>
            )}
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={324} padding={0} isScrollable={false} label="Tasks">
              {rail}
            </LayoutPanel>
          )
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={328} padding={0} isScrollable={false} role="complementary" label="Selected block">
              {side}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Today" isScrollable={false}>
            {isPhone && view === 'tasks' ? rail : day}
          </LayoutContent>
        }
      />
      {live && liveTask && (live.start === null || live.isOverRail) && (
        <div style={{...AREAS[liveTask.area].vars, left: live.x, top: live.y}} {...stylex.props(s.floating)}>
          {liveTask.title}
        </div>
      )}
      {!isWide && !isPhone && (
        <Drawer isOpen={isSideOpen} onOpenChange={setIsSideOpen} side="end" width={360} padding={0} label="Selected block">
          {side}
        </Drawer>
      )}
      {isPhone && (
        <BottomSheet isOpen={isSideOpen} onOpenChange={setIsSideOpen} padding={0} label="Selected block">
          {side}
        </BottomSheet>
      )}
      <Dialog isOpen={isWrapOpen} onOpenChange={setIsWrapOpen} width={440} purpose="form">
        <DialogHeader
          title="Wrap up Thursday"
          subtitle={\`\${doneCount} of \${blocks.length} done\`}
          onOpenChange={setIsWrapOpen}
        />
        <div {...stylex.props(s.dialogBody)}>
          {unfinished.length === 0 ? (
            <span {...stylex.props(s.sub)}>Everything you planned is finished.</span>
          ) : (
            <div>
              <span {...stylex.props(s.sub)}>Move these to Friday</span>
              {unfinished.map(block => (
                <div key={block.task.id} {...stylex.props(s.wrapRow)}>
                  <CheckboxInput
                    label={block.task.title}
                    value={carry.includes(block.task.id)}
                    onChange={isOn =>
                      setCarry(list => (isOn ? [...list, block.task.id] : list.filter(id => id !== block.task.id)))
                    }
                  />
                  <span {...stylex.props(s.sub, s.num)}>{span(block.length)}</span>
                </div>
              ))}
            </div>
          )}
          <div {...stylex.props(s.dialogFoot)}>
            <Button label="Keep going" variant="ghost" onClick={() => setIsWrapOpen(false)} />
            <Button
              label="Close the day"
              variant="primary"
              onClick={() => {
                setClosed({carried: carry.length, before: {tasks, places, done}});
                setTasks(list => list.filter(task => !carry.includes(task.id)));
                setRunningId(null);
                setNote(null);
                setIsWrapOpen(false);
              }}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};