var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Scheduled Jobs Manager: assistant jobs that run on a clock.
 *
 * Frame: LayoutHeader (mark, title, counts, owner scope, New job) | main
 * column (state filter, then a shared 36 hour timeline with one lane per job)
 * | job inspector (LayoutPanel end, 400px).
 *
 * The list and the timeline are the same thing. Every row carries a lane with
 * its past runs left of the "now" line and its upcoming runs to the right, so
 * collisions, gaps, and failures line up across jobs. Upcoming runs come from
 * a small cron evaluator: edit an expression and the lane, the plain-English
 * schedule, and the next runs all move with it.
 *
 * Responsive contract:
 * - >=1160px: inspector docked at the end edge.
 * - <1160px: inspector opens in a Drawer when a job is picked.
 * - <=720px: each lane drops under its job name at full width, next-run text
 *   joins the schedule line, and header controls take a second row.
 *
 * Container policy: one bordered panel for the timeline; the inspector is
 * plain sections with no nested cards.
 *
 * Fixture policy: the clock is frozen at Wed Dec 16 2026, 7:04 AM. Past runs
 * are derived from each schedule plus an integer hash. No live clocks,
 * randomness, or network assets.
 */

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CalendarOffIcon, CheckIcon, PlayIcon, PlusIcon, Trash2Icon, XIcon} from 'lucide-react';

// ============= CLOCK AND CRON =============

/** Wall-clock time is kept as UTC minutes so no real time zone is involved. */
const NOW = Date.UTC(2026, 11, 16, 7, 4) / 60000;
const HOUR = 60;
const DAY = 1440;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const FIELDS: {label: string; min: number; max: number}[] = [
  {label: 'Minute', min: 0, max: 59},
  {label: 'Hour', min: 0, max: 23},
  {label: 'Day', min: 1, max: 31},
  {label: 'Month', min: 1, max: 12},
  {label: 'Weekday', min: 0, max: 6},
];

interface Cron {
  minutes: number[];
  hours: number[];
  days: number[];
  months: number[];
  weekdays: number[];
  isAnyDay: boolean;
  isAnyWeekday: boolean;
}

function parseField(text: string, min: number, max: number): number[] | null {
  const found = new Set<number>();
  for (const part of text.split(',')) {
    const match = /^(\\*|(\\d+)(?:-(\\d+))?)(?:\\/(\\d+))?$/.exec(part);
    if (match == null) return null;
    const [, base, from, to, every] = match;
    const step = every == null ? 1 : Number(every);
    const start = base === '*' ? min : Number(from);
    const end = base === '*' ? max : to != null ? Number(to) : every != null ? max : start;
    if (step < 1 || start < min || end > max || start > end) return null;
    for (let value = start; value <= end; value += step) found.add(value);
  }
  return [...found].sort((a, b) => a - b);
}

function parseCron(text: string): Cron | null {
  const parts = text.trim().split(/\\s+/);
  if (parts.length !== 5) return null;
  const sets = parts.map((part, i) => parseField(part, FIELDS[i].min, FIELDS[i].max));
  if (sets.some(set => set == null)) return null;
  const [minutes, hours, days, months, weekdays] = sets as number[][];
  return {
    minutes,
    hours,
    days,
    months,
    weekdays,
    isAnyDay: parts[2] === '*',
    isAnyWeekday: parts[4] === '*',
  };
}

function isRunDay(cron: Cron, day: number): boolean {
  const date = new Date(day * 60000);
  if (!cron.months.includes(date.getUTCMonth() + 1)) return false;
  const onDay = cron.days.includes(date.getUTCDate());
  const onWeekday = cron.weekdays.includes(date.getUTCDay());
  // Cron treats two restricted day fields as "either", not "both".
  if (!cron.isAnyDay && !cron.isAnyWeekday) return onDay || onWeekday;
  return onDay && onWeekday;
}

/** Run times strictly after \`from\` (direction 1) or at or before it (-1). */
function walk(cron: Cron, from: number, direction: 1 | -1, limit: number, until: number): number[] {
  const runs: number[] = [];
  let day = Math.floor(from / DAY) * DAY;
  for (let i = 0; i < 800 && runs.length < limit; i++, day += direction * DAY) {
    if (direction === 1 ? day > until : day + DAY < until) break;
    if (!isRunDay(cron, day)) continue;
    const times = cron.hours.flatMap(hour => cron.minutes.map(m => day + hour * HOUR + m));
    if (direction === -1) times.reverse();
    for (const time of times) {
      if (runs.length >= limit) break;
      if (direction === 1 ? time <= from || time > until : time > from || time < until) continue;
      runs.push(time);
    }
  }
  return runs;
}

function clock(time: number): string {
  const date = new Date(time * 60000);
  const hour = date.getUTCHours();
  const minute = date.getUTCMinutes();
  const suffix = hour < 12 ? 'AM' : 'PM';
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minute).padStart(2, '0')} \${suffix}\`;
}

function dayName(time: number): string {
  const offset = Math.floor(time / DAY) - Math.floor(NOW / DAY);
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  if (offset === -1) return 'Yesterday';
  const date = new Date(time * 60000);
  return \`\${WEEKDAYS[date.getUTCDay()].slice(0, 3)}, \${MONTHS[date.getUTCMonth()]} \${date.getUTCDate()}\`;
}

function until(time: number): string {
  const minutes = time - NOW;
  if (minutes < HOUR) return \`in \${minutes}m\`;
  if (minutes < DAY) return \`in \${Math.floor(minutes / HOUR)}h \${minutes % HOUR}m\`;
  return \`in \${Math.round(minutes / DAY)} \${minutes < 1.5 * DAY ? 'day' : 'days'}\`;
}

/** Plain English for the shapes people actually write. */
function describe(text: string, cron: Cron): string {
  const [minute, hour, day, , weekday] = text.trim().split(/\\s+/);
  const isEveryDay = cron.isAnyDay && cron.isAnyWeekday;
  const every = /^\\*\\/(\\d+)$/.exec(minute);
  const window = hour === '*' ? '' : \`, hours \${hour}\`;
  if (every != null) return \`Every \${every[1]} minutes\${window}\`;
  if (minute === '*') return \`Every minute\${window}\`;
  if (hour === '*' && isEveryDay)
    return minute === '0' ? 'Every hour' : \`Every hour at \${minute} past\`;
  const everyHours = /^\\*\\/(\\d+)$/.exec(hour);
  if (everyHours != null && isEveryDay) return \`Every \${everyHours[1]} hours\`;
  if (cron.hours.length > 2 || cron.minutes.length > 1) return 'Custom schedule';
  const at = cron.hours.map(value => clock(value * HOUR + cron.minutes[0])).join(' and ');
  if (isEveryDay) return \`Every day at \${at}\`;
  if (weekday === '1-5' && cron.isAnyDay) return \`Weekdays at \${at}\`;
  if (cron.isAnyDay)
    return \`\${cron.weekdays.map(value => \`\${WEEKDAYS[value]}s\`).join(' and ')} at \${at}\`;
  if (cron.isAnyWeekday && cron.months.length === 12) return \`Day \${day} of each month at \${at}\`;
  return \`Custom, at \${at}\`;
}

// ============= FIXTURES =============

type RunStatus = 'ok' | 'error' | 'skipped' | 'running';

interface Run {
  time: number;
  status: RunStatus;
  seconds: number;
  isManual?: boolean;
}

interface Version {
  id: string;
  who: string;
  when: string;
  text: string;
}

interface Job {
  id: string;
  name: string;
  cron: string;
  /** Runs a single time and then turns itself off. */
  isOnce?: boolean;
  isOn: boolean;
  owner: string;
  posts: string;
  seed: number;
  typicalSeconds: number;
  /** Every run since this time has failed. */
  brokenSince?: number;
  /** The cause was repaired, so runs after the frozen instant succeed. */
  isFixed?: boolean;
  error?: {title: string; detail: string; fix: string};
  manual: Run[];
  versions: Version[];
}

const version = (id: string, who: string, when: string, text: string): Version => ({
  id,
  who,
  when,
  text,
});

const INITIAL_JOBS: Job[] = [
  {
    id: 'inbox',
    name: 'Morning inbox triage',
    cron: '0 9 * * 1-5',
    isOn: true,
    owner: 'You',
    posts: 'Posts to your chat',
    seed: 13,
    typicalSeconds: 42,
    manual: [],
    versions: [
      version(
        'v3',
        'You',
        'Dec 9',
        'Summarize unread email from the last day. Put anything that needs a reply before noon at the top, and draft a short answer for each. Leave newsletters out.',
      ),
      version(
        'v2',
        'You',
        'Nov 24',
        'Summarize unread email from the last day. Put anything urgent at the top. Leave newsletters out.',
      ),
      version('v1', 'You', 'Nov 3', 'Summarize unread email and flag anything urgent.'),
    ],
  },
  {
    id: 'release',
    name: 'Release watch',
    cron: '*/30 * * * *',
    isOn: true,
    owner: 'Marcus Okafor',
    posts: 'Posts to #releases',
    seed: 23,
    typicalSeconds: 9,
    brokenSince: NOW - 7 * HOUR,
    error: {
      title: 'Failing since 12:30 AM',
      detail: 'The build service rejected an expired access token.',
      fix: 'Renew token',
    },
    manual: [],
    versions: [
      version(
        'v2',
        'Marcus Okafor',
        'Dec 2',
        'Check the release pipeline. Post only when a build has been red for two runs in a row, and name the first commit that broke it.',
      ),
      version(
        'v1',
        'Marcus Okafor',
        'Nov 18',
        'Check the release pipeline and post when a build is red.',
      ),
    ],
  },
  {
    id: 'freshness',
    name: 'Warehouse freshness',
    cron: '5 * * * *',
    isOn: true,
    owner: 'Priya Raman',
    posts: 'Silent unless a table is late',
    seed: 37,
    typicalSeconds: 21,
    manual: [],
    versions: [
      version(
        'v1',
        'Priya Raman',
        'Oct 30',
        'Compare the newest row in each core table with its expected load time. Say nothing unless one is more than 90 minutes late.',
      ),
    ],
  },
  {
    id: 'standup',
    name: 'Standup summary',
    cron: '45 9 * * 1-5',
    isOn: true,
    owner: 'Hana Watanabe',
    posts: 'Posts to #platform',
    seed: 41,
    typicalSeconds: 58,
    manual: [],
    versions: [
      version(
        'v2',
        'Hana Watanabe',
        'Dec 11',
        'Collect what everyone shipped yesterday from merged pull requests. Group it by project, one line each, and end with open blockers.',
      ),
      version(
        'v1',
        'Hana Watanabe',
        'Nov 12',
        'Collect what everyone shipped yesterday. Group it by person, one line each.',
      ),
    ],
  },
  {
    id: 'launch',
    name: 'Launch checklist',
    cron: '30 17 16 12 *',
    isOnce: true,
    isOn: true,
    owner: 'You',
    posts: 'Posts to #launch',
    seed: 53,
    typicalSeconds: 34,
    manual: [],
    versions: [
      version(
        'v1',
        'You',
        'Yesterday',
        'Read the launch document and list every unchecked item with its owner. Mention owners directly.',
      ),
    ],
  },
  {
    id: 'dependencies',
    name: 'Dependency check',
    cron: '15 2 * * *',
    isOn: true,
    owner: 'Elias Berg',
    posts: 'Opens a pull request',
    seed: 68,
    typicalSeconds: 184,
    manual: [],
    versions: [
      version(
        'v1',
        'Elias Berg',
        'Nov 27',
        'Update patch releases only. Run the tests, and open one pull request if they pass.',
      ),
    ],
  },
  {
    id: 'digest',
    name: 'Customer digest',
    cron: '0 16 * * 5',
    isOn: true,
    owner: 'Sofia Lindqvist',
    posts: 'Emails 14 people',
    seed: 71,
    typicalSeconds: 126,
    manual: [],
    versions: [
      version(
        'v1',
        'Sofia Lindqvist',
        'Oct 9',
        'Summarize what customers asked for this week, with one quote per theme.',
      ),
    ],
  },
  {
    id: 'invoices',
    name: 'Invoice reminders',
    cron: '0 10 1 * *',
    isOn: false,
    owner: 'You',
    posts: 'Emails account owners',
    seed: 83,
    typicalSeconds: 77,
    manual: [],
    versions: [
      version(
        'v1',
        'You',
        'Sep 28',
        'Find invoices more than 14 days late and remind the account owner once.',
      ),
    ],
  },
];

const PRESETS = [
  {value: '0 9 * * 1-5', label: 'Weekdays at 9:00 AM'},
  {value: '0 * * * *', label: 'Every hour'},
  {value: '0 8 * * 1', label: 'Mondays at 8:00 AM'},
  {value: '0 18 * * *', label: 'Every day at 6:00 PM'},
];

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function runAt(job: Job, time: number): Run {
  const roll = hash(job.seed * 101 + time);
  const status: RunStatus =
    job.brokenSince != null && time >= job.brokenSince
      ? 'error'
      : roll < 0.03
        ? 'error'
        : roll < 0.09
          ? 'skipped'
          : 'ok';
  const spread = 0.65 + hash(job.seed * 7 + time * 3) * 0.8;
  return {
    time,
    status,
    seconds:
      status === 'skipped' ? 0 : Math.round(status === 'error' ? 3 : job.typicalSeconds * spread),
  };
}

// ============= STYLES =============

const PALETTE = {
  '--sj-brand': 'light-dark(#2F55D4, #8FA8FF)',
  '--sj-brand-soft': 'light-dark(#E1E8FD, #232C4D)',
  '--sj-brand-ink': 'light-dark(#1F3A9A, #B9C8FF)',
  '--sj-ok': 'light-dark(#4FAF73, #3B9A5E)',
  '--sj-error': 'light-dark(#D91E3C, #FF5A70)',
  '--sj-skip': 'light-dark(#B4BFCB, #5B626A)',
  '--sj-past': 'light-dark(rgba(5, 54, 89, 0.035), rgba(242, 244, 246, 0.035))',
} as CSSProperties;

/** The input reads the body font token, so the token is what gets swapped. */
const CODE_FONT = {'--font-family-body': 'var(--font-family-code)'} as CSSProperties;

const COMPACT = '@media (max-width: 720px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const COLUMNS = 'minmax(0, 236px) minmax(0, 1fr) 88px 44px';

const pulse = stylex.keyframes({
  '0%': {opacity: 1},
  '50%': {opacity: 0.35},
  '100%': {opacity: 1},
});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minWidth: 0,
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  titleBlock: {display: 'flex', flexDirection: 'column', minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px'},
  caption: {
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1180,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-2)',
  },
  chips: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-1)', marginInline: -4},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: {default: 30, [COMPACT]: 36},
    paddingBlock: 0,
    paddingInline: 11,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  chipOn: {
    backgroundColor: {default: 'var(--sj-brand-soft)', ':hover': 'var(--sj-brand-soft)'},
    color: 'var(--sj-brand-ink)',
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  legendTick: {width: 4, height: 12, borderRadius: 1.5},

  // ---- timeline ----
  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  axisRow: {
    display: 'grid',
    gridTemplateColumns: {default: COLUMNS, [COMPACT]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-4)',
    alignItems: 'center',
    height: 36,
    paddingInline: 'var(--spacing-4)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  axisLabel: {display: {default: 'block', [COMPACT]: 'none'}},
  axis: {position: 'relative', height: '100%', fontVariantNumeric: 'tabular-nums'},
  axisTick: {
    position: 'absolute',
    insetBlockStart: 10,
    transform: 'translateX(-50%)',
    whiteSpace: 'nowrap',
    lineHeight: '16px',
  },
  axisNow: {
    zIndex: 1,
    insetBlockStart: 8,
    paddingInline: 7,
    lineHeight: '20px',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--sj-brand)',
    color: 'var(--color-background-surface)',
    fontWeight: 600,
  },
  axisCursor: {
    zIndex: 2,
    insetBlockStart: 8,
    paddingInline: 7,
    lineHeight: '20px',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    fontWeight: 500,
  },
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: COLUMNS, [COMPACT]: 'minmax(0, 1fr) auto'},
    columnGap: 'var(--spacing-4)',
    alignItems: 'center',
    minHeight: 64,
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: {default: 0, [COMPACT]: 'var(--spacing-3)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  picked: {
    backgroundColor: {
      default: 'var(--color-overlay-pressed)',
      ':hover': 'var(--color-overlay-pressed)',
    },
  },
  jobCell: {minWidth: 0, paddingBlock: 'var(--spacing-3)'},
  hit: {
    maxWidth: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 2,
      borderRadius: 10,
      outlineWidth: 2,
      outlineStyle: 'solid',
      outlineColor: 'transparent',
    },
    ':focus-visible::after': {outlineColor: 'var(--color-accent)'},
  },
  schedule: {
    fontSize: 12,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  isPaused: {color: 'var(--color-text-secondary)'},
  failing: {color: 'var(--color-text-error)', fontWeight: 600},
  lane: {
    position: 'relative',
    alignSelf: 'stretch',
    minHeight: {default: 64, [COMPACT]: 36},
    gridColumn: {default: 'auto', [COMPACT]: '1 / -1'},
    gridRow: {default: 'auto', [COMPACT]: 2},
  },
  lanePast: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    backgroundColor: 'var(--sj-past)',
  },
  laneRule: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: '50%',
    height: 1,
    backgroundColor: 'var(--color-border)',
  },
  laneNow: {
    position: 'absolute',
    insetBlock: 0,
    width: 1.5,
    transform: 'translateX(-50%)',
    backgroundColor: 'var(--sj-brand)',
  },
  laneCursor: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-text-secondary)',
    opacity: 0.5,
    pointerEvents: 'none',
  },
  tick: {
    position: 'absolute',
    insetBlockStart: '50%',
    width: 5,
    height: 20,
    borderRadius: 2,
    transform: 'translate(-50%, -50%)',
  },
  tickDense: {width: 3, borderRadius: 1.5},
  tickSkipped: {height: 8},
  tickNext: {
    backgroundColor: 'var(--color-background-card)',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--sj-brand)',
  },
  tickNextDense: {borderWidth: 0, backgroundColor: 'var(--sj-brand)', opacity: 0.45},
  running: {
    animationName: {default: pulse, [REDUCED]: 'none'},
    animationDuration: '1s',
    animationIterationCount: 'infinite',
  },
  beyond: {
    position: 'absolute',
    insetInlineEnd: 0,
    insetBlockStart: '50%',
    transform: 'translateY(-50%)',
    paddingInlineStart: 8,
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-card)',
    borderRadius: 4,
    paddingInlineEnd: 4,
  },
  next: {
    display: {default: 'block', [COMPACT]: 'none'},
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'end',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  nextIn: {fontSize: 12, color: 'var(--color-text-secondary)'},
  compactOnly: {display: {default: 'none', [COMPACT]: 'inline'}},
  toggle: {position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'flex-end'},
  empty: {
    padding: 'var(--spacing-8)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },

  // ---- inspector ----
  inspector: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  inspectorHead: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-2)'},
  inspectorName: {fontSize: 18, lineHeight: '24px', textWrap: 'balance'},
  owner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 6,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  actions: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  end: {marginInlineStart: 'auto', display: 'inline-flex'},
  section: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  sectionHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 20,
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  sectionTitle: {fontSize: 13, lineHeight: '18px'},
  cronFields: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    gap: 4,
  },
  cronField: {
    paddingBlock: 6,
    paddingInline: 4,
    borderRadius: 6,
    backgroundColor: 'var(--color-background-muted)',
    textAlign: 'center',
    minWidth: 0,
  },
  cronFieldSet: {backgroundColor: 'var(--sj-brand-soft)'},
  cronValue: {
    display: 'block',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  cronName: {
    fontSize: 11,
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
  },
  upcoming: {listStyle: 'none', margin: 0, padding: 0},
  upcomingRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 13,
    lineHeight: '24px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  dim: {color: 'var(--color-text-secondary)'},
  beats: {
    display: 'flex',
    alignItems: 'flex-end',
    height: 48,
    marginInline: -1.5,
  },
  beat: {
    display: 'flex',
    alignItems: 'flex-end',
    flexGrow: 1,
    flexBasis: 0,
    height: '100%',
    paddingBlock: 0,
    paddingInline: 1.5,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  beatBar: {
    display: 'block',
    width: '100%',
    borderRadius: 2,
    transitionProperty: 'opacity',
    transitionDuration: 'var(--duration-fast)',
  },
  beatDim: {opacity: 0.45},
  readout: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  saved: {display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 18},
  savedOk: {color: 'var(--color-text-success)'},
  versions: {display: 'flex', flexWrap: 'wrap', gap: 6},
  versionButton: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 28,
    paddingBlock: 0,
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  versionOn: {
    borderColor: 'var(--sj-brand)',
    backgroundColor: {default: 'var(--sj-brand-soft)', ':hover': 'var(--sj-brand-soft)'},
    color: 'var(--sj-brand-ink)',
    fontWeight: 600,
  },
  diff: {
    padding: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-muted)',
    fontSize: 13,
    lineHeight: '21px',
    color: 'var(--color-text-primary)',
  },
  inserted: {
    textDecoration: 'none',
    paddingInline: 3,
    borderRadius: 3,
    backgroundColor: 'var(--color-success-muted)',
    color: 'var(--color-text-success)',
  },
  removed: {
    paddingInline: 3,
    borderRadius: 3,
    backgroundColor: 'var(--color-error-muted)',
    color: 'var(--color-text-error)',
  },
  drawerBody: {padding: 'var(--spacing-5)', height: '100%', overflowY: 'auto'},
  form: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)'},
  dialogActions: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
});

const RUN_COLOR: Record<RunStatus, string> = {
  ok: 'var(--sj-ok)',
  error: 'var(--sj-error)',
  skipped: 'var(--sj-skip)',
  running: 'var(--sj-brand)',
};
const RUN_LABEL: Record<RunStatus, string> = {
  ok: 'Finished',
  error: 'Failed',
  skipped: 'Skipped',
  running: 'Running',
};

// ============= TIMELINE =============

const SPAN_PAST = 12 * HOUR;
const SPAN = 36 * HOUR;
const START = NOW - SPAN_PAST;
const END = START + SPAN;
const place = (time: number) => \`\${((time - START) / SPAN) * 100}%\`;
/** Six-hour marks, minus any that would sit under the "now" pill. */
const AXIS = Array.from({length: 7}, (_, i) => (Math.ceil(START / 360) + i) * 360).filter(
  time => time < END - 40 && time > START + 30 && Math.abs(time - NOW) > 100,
);

function axisLabel(time: number): string {
  const hour = (time % DAY) / HOUR;
  return hour === 0
    ? WEEKDAYS[new Date(time * 60000).getUTCDay()].slice(0, 3)
    : \`\${hour % 12 === 0 ? 12 : hour % 12} \${hour < 12 ? 'AM' : 'PM'}\`;
}

/** A dial with the minute hand at five past: one job, one moment. */
function JobsMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--sj-brand)" />
      <g stroke="var(--color-background-surface)" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M20.6 9.8A7.8 7.8 0 1 1 14 6.2" />
        <path d="M14 10v4.2l2.8 1.8" />
      </g>
      <circle cx="18.2" cy="7.5" r="1.6" fill="var(--color-background-surface)" />
    </svg>
  );
}

function Lane({
  runs,
  upcoming,
  beyond,
  cursor,
  label,
}: {
  runs: Run[];
  upcoming: number[];
  beyond?: number;
  cursor: number | null;
  label: string;
}) {
  const isDense = runs.length + upcoming.length > 44;
  return (
    <div role="img" aria-label={label} data-lane="" {...stylex.props(s.lane)}>
      <span {...stylex.props(s.lanePast)} style={{width: place(NOW)}} />
      <span {...stylex.props(s.laneRule)} />
      {runs.map(run => (
        <span
          key={\`\${run.time}-\${run.isManual === true}\`}
          {...stylex.props(
            s.tick,
            isDense && s.tickDense,
            run.status === 'skipped' && s.tickSkipped,
            run.status === 'running' && s.running,
          )}
          style={{insetInlineStart: place(run.time), backgroundColor: RUN_COLOR[run.status]}}
        />
      ))}
      <span {...stylex.props(s.laneNow)} style={{insetInlineStart: place(NOW)}} />
      {upcoming.map(time => (
        <span
          key={time}
          {...stylex.props(s.tick, s.tickNext, isDense && s.tickDense, isDense && s.tickNextDense)}
          style={{insetInlineStart: place(time)}}
        />
      ))}
      {beyond != null && <span {...stylex.props(s.beyond)}>{dayName(beyond)}</span>}
      {cursor != null && (
        <span {...stylex.props(s.laneCursor)} style={{insetInlineStart: \`\${cursor * 100}%\`}} />
      )}
    </div>
  );
}

// ============= VERSION DIFF =============

type Piece = {kind: 'same' | 'added' | 'removed'; text: string};

/** Word-level longest common subsequence, merged into readable runs. */
function compare(before: string, after: string): Piece[] {
  const a = before.trim().split(/\\s+/);
  const b = after.trim().split(/\\s+/);
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i][j] =
        a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const pieces: Piece[] = [];
  const push = (kind: Piece['kind'], text: string) => {
    const last = pieces[pieces.length - 1];
    if (last?.kind === kind) last.text += \` \${text}\`;
    else pieces.push({kind, text});
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push('same', a[i++]);
      j++;
    } else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) {
      push('removed', a[i++]);
    } else {
      push('added', b[j++]);
    }
  }
  return pieces;
}

// ============= INSPECTOR =============

function Heartbeat({runs}: {runs: Run[]}) {
  const [picked, setPicked] = useState<number | null>(null);
  const longest = Math.max(1, ...runs.map(run => run.seconds));
  const current = runs[picked ?? runs.length - 1];
  if (current == null) return <span {...stylex.props(s.caption)}>Nothing to show yet.</span>;
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const next =
      event.key === 'ArrowLeft'
        ? document.activeElement?.previousElementSibling
        : event.key === 'ArrowRight'
          ? document.activeElement?.nextElementSibling
          : null;
    if (next instanceof HTMLElement) {
      event.preventDefault();
      next.focus();
    }
  };
  return (
    <div onPointerLeave={() => setPicked(null)}>
      <div
        role="group"
        aria-label="Recent runs, oldest first. Use arrow keys to step through them."
        onKeyDown={step}
        {...stylex.props(s.beats)}>
        {runs.map((run, i) => (
          <button
            key={\`\${run.time}-\${i}\`}
            type="button"
            tabIndex={run === current ? 0 : -1}
            aria-label={\`\${dayName(run.time)} \${clock(run.time)}, \${RUN_LABEL[run.status]}\`}
            onPointerEnter={() => setPicked(i)}
            onFocus={() => setPicked(i)}
            onBlur={() => setPicked(null)}
            {...stylex.props(s.beat)}>
            <span
              {...stylex.props(
                s.beatBar,
                picked != null && picked !== i && s.beatDim,
                run.status === 'running' && s.running,
              )}
              style={{
                height:
                  run.status === 'error'
                    ? '100%'
                    : run.status === 'skipped'
                      ? 6
                      : \`\${20 + (run.seconds / longest) * 80}%\`,
                backgroundColor: RUN_COLOR[run.status],
              }}
            />
          </button>
        ))}
      </div>
      <div role="status" {...stylex.props(s.readout)}>
        <span>
          {dayName(current.time)}, {clock(current.time)}
          {current.isManual === true && ', started by you'}
        </span>
        <span {...stylex.props(s.strong)}>
          {current.status === 'ok'
            ? \`Finished in \${current.seconds}s\`
            : current.status === 'error'
              ? \`Failed after \${current.seconds}s\`
              : RUN_LABEL[current.status]}
        </span>
      </div>
    </div>
  );
}

function Inspector({
  job,
  runs,
  onChange,
  onRun,
  onFix,
  onDelete,
  onClose,
}: {
  job: Job;
  runs: Run[];
  onChange: (change: Partial<Job>) => void;
  onRun: () => void;
  onFix: () => void;
  onDelete: () => void;
  onClose?: () => void;
}) {
  const [cronText, setCronText] = useState(job.cron);
  const [draft, setDraft] = useState(job.versions[0].text);
  const [save, setSave] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [comparing, setComparing] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const cron = parseCron(cronText);
  const shownCron = cron ?? parseCron(job.cron);
  const upcoming =
    job.isOn && shownCron != null
      ? walk(shownCron, NOW, 1, job.isOnce === true ? 1 : 4, NOW + 800 * DAY)
      : [];
  const isRunning = runs.some(run => run.status === 'running');
  const isBroken = job.brokenSince != null && job.isFixed !== true && job.error != null;
  const good = runs.filter(run => run.status === 'ok').length;
  const older = job.versions.find(item => item.id === comparing);
  const parts = cronText.trim().split(/\\s+/);

  const commit = (text: string) => {
    const [latest, ...rest] = job.versions;
    if (text.trim() === '' || text === latest.text) {
      setSave('idle');
      return;
    }
    const isSameSitting = latest.when === 'Just now';
    onChange({
      versions: [
        version(isSameSitting ? latest.id : \`v\${job.versions.length + 1}\`, 'You', 'Just now', text),
        ...(isSameSitting ? rest : job.versions),
      ],
    });
    setSave('saved');
  };
  const edit = (text: string) => {
    setDraft(text);
    setSave('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(text), 800);
  };

  return (
    <div {...stylex.props(s.inspector)}>
      <div>
        <div {...stylex.props(s.inspectorHead)}>
          <Heading level={2} xstyle={s.inspectorName}>
            {job.name}
          </Heading>
          {onClose != null && (
            <span {...stylex.props(s.end)}>
              <IconButton
                label="Close"
                size="sm"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={onClose}
              />
            </span>
          )}
        </div>
        <div {...stylex.props(s.owner)}>
          <Avatar name={job.owner === 'You' ? 'Jia Chen' : job.owner} size={20} />
          {job.owner}, {job.posts.charAt(0).toLowerCase() + job.posts.slice(1)}
        </div>
      </div>

      {isBroken && (
        <Banner
          status="error"
          title={job.error?.title}
          description={job.error?.detail}
          endContent={<Button label={job.error?.fix ?? 'Fix'} size="sm" onClick={onFix} />}
        />
      )}

      <div {...stylex.props(s.actions)}>
        <Button
          label="Run now"
          variant="primary"
          isLoading={isRunning}
          icon={<Icon icon={PlayIcon} size="sm" />}
          onClick={onRun}
        />
        <Button label={job.isOn ? 'Pause' : 'Resume'} onClick={() => onChange({isOn: !job.isOn})} />
        <span {...stylex.props(s.end)}>
          <IconButton
            label={\`Delete \${job.name}\`}
            tooltip="Delete"
            variant="ghost"
            icon={<Icon icon={Trash2Icon} size="sm" />}
            onClick={onDelete}
          />
        </span>
      </div>

      <section aria-label="Schedule" {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Schedule
          </Heading>
          <span>
            {job.isOnce === true
              ? 'Runs once'
              : shownCron != null
                ? describe(cron == null ? job.cron : cronText, shownCron)
                : ''}
          </span>
        </div>
        <TextInput
          label="Cron expression"
          isLabelHidden
          width="100%"
          controlStyle={CODE_FONT}
          autoComplete="off"
          value={cronText}
          onChange={text => {
            setCronText(text);
            if (parseCron(text) != null) onChange({cron: text, isOnce: false});
          }}
          status={
            cron == null
              ? {type: 'error', message: 'Needs five valid fields. Still using the last good one.'}
              : undefined
          }
        />
        <div aria-hidden="true" {...stylex.props(s.cronFields)}>
          {FIELDS.map((field, i) => (
            <span
              key={field.label}
              {...stylex.props(
                s.cronField,
                parts[i] != null && parts[i] !== '*' && s.cronFieldSet,
              )}>
              <span {...stylex.props(s.cronValue)}>{parts[i] ?? '–'}</span>
              <span {...stylex.props(s.cronName)}>{field.label}</span>
            </span>
          ))}
        </div>
        <ol aria-label="Next runs" {...stylex.props(s.upcoming)}>
          {upcoming.map(time => (
            <li key={time} {...stylex.props(s.upcomingRow)}>
              <span>
                {dayName(time)}, {clock(time)}
              </span>
              <span {...stylex.props(s.dim)}>{until(time)}</span>
            </li>
          ))}
          {!job.isOn && (
            <li {...stylex.props(s.upcomingRow, s.dim)}>Paused. Resume to schedule runs.</li>
          )}
        </ol>
      </section>

      <section aria-label="Recent runs" {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            {runs.length === 0 ? 'Recent runs' : \`Last \${runs.length} runs\`}
          </Heading>
          <span>
            {runs.length > 0 ? \`\${Math.round((good / runs.length) * 100)}% finished\` : ''}
          </span>
        </div>
        <Heartbeat runs={runs} />
      </section>

      <section aria-label="Instructions" {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Instructions
          </Heading>
          <span role="status" {...stylex.props(s.saved, save === 'saved' && s.savedOk)}>
            {save === 'saving' && (
              <>
                <Spinner size="sm" aria-label="Saving" /> Saving
              </>
            )}
            {save === 'saved' && (
              <>
                <CheckIcon size={14} aria-hidden="true" /> Saved
              </>
            )}
          </span>
        </div>
        <TextArea
          label="Instructions"
          isLabelHidden
          width="100%"
          rows={5}
          value={draft}
          onChange={edit}
        />
        {job.versions.length > 1 && (
          <>
            <div role="group" aria-label="Compare with" {...stylex.props(s.versions)}>
              {job.versions.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={i === 0 ? comparing == null : comparing === item.id}
                  onClick={() => setComparing(i === 0 || comparing === item.id ? null : item.id)}
                  {...stylex.props(
                    s.versionButton,
                    (i === 0 ? comparing == null : comparing === item.id) && s.versionOn,
                  )}>
                  {i === 0
                    ? \`Current, \${item.when.toLowerCase() === 'just now' ? 'just now' : item.when}\`
                    : item.when}
                </button>
              ))}
            </div>
            {older != null && (
              <>
                <div {...stylex.props(s.diff)}>
                  {compare(older.text, draft).map((piece, i) =>
                    piece.kind === 'same' ? (
                      <span key={i}>{piece.text} </span>
                    ) : piece.kind === 'added' ? (
                      <Fragment key={i}>
                        <ins {...stylex.props(s.inserted)}>{piece.text}</ins>{' '}
                      </Fragment>
                    ) : (
                      <Fragment key={i}>
                        <del {...stylex.props(s.removed)}>{piece.text}</del>{' '}
                      </Fragment>
                    ),
                  )}
                </div>
                <div {...stylex.props(s.actions)}>
                  <span {...stylex.props(s.caption)}>
                    Changes since {older.when}, by {older.who === 'You' ? 'you' : older.who}
                  </span>
                  <span {...stylex.props(s.end)}>
                    <Button
                      label="Restore"
                      size="sm"
                      onClick={() => {
                        clearTimeout(timer.current);
                        setDraft(older.text);
                        commit(older.text);
                        setComparing(null);
                      }}
                    />
                  </span>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}

// ============= PAGE =============

type Filter = 'all' | 'active' | 'failing' | 'paused';
const FILTERS: {id: Filter; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'active', label: 'Active'},
  {id: 'failing', label: 'Failing'},
  {id: 'paused', label: 'Paused'},
];
const isFailing = (job: Job) => job.isOn && job.brokenSince != null && job.isFixed !== true;
const isIn = (job: Job, filter: Filter) =>
  filter === 'all' ||
  (filter === 'active' && job.isOn) ||
  (filter === 'paused' && !job.isOn) ||
  (filter === 'failing' && isFailing(job));

export default function ScheduledJobsManager() {
  const isDocked = useMediaQuery('(min-width: 1160px)', true);
  const isCompact = useMediaQuery('(max-width: 720px)');

  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [scope, setScope] = useState('everyone');
  const [filter, setFilter] = useState<Filter>('all');
  const [pickedId, setPickedId] = useState('release');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCron, setNewCron] = useState(PRESETS[0].value);
  const [newText, setNewText] = useState('');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const rows = useMemo(
    () =>
      jobs
        .map(job => {
          const cron = parseCron(job.cron);
          const isNew = job.versions[0].when === 'Just now' && job.versions.length === 1;
          const past =
            cron == null || job.isOnce === true || isNew
              ? []
              : walk(cron, NOW, -1, 30, NOW - 1000 * DAY);
          const history = [...past.reverse().map(time => runAt(job, time)), ...job.manual];
          const future =
            cron == null || !job.isOn ? [] : walk(cron, NOW, 1, job.isOnce === true ? 1 : 80, END);
          const next =
            future[0] ??
            (cron != null && job.isOn ? walk(cron, NOW, 1, 1, NOW + 800 * DAY)[0] : undefined);
          return {job, history, future, next};
        })
        .sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity)),
    [jobs],
  );

  const scoped = rows.filter(row => scope === 'everyone' || row.job.owner === 'You');
  const visible = scoped.filter(row => isIn(row.job, filter));
  const picked = rows.find(row => row.job.id === pickedId) ?? rows[0];
  const activeCount = jobs.filter(job => job.isOn).length;
  const failingCount = jobs.filter(job => isIn(job, 'failing')).length;

  const patch = (id: string, change: Partial<Job>) =>
    setJobs(current => current.map(job => (job.id === id ? {...job, ...change} : job)));

  const run = (job: Job) => {
    const started: Run = {time: NOW, status: 'running', seconds: 0, isManual: true};
    patch(job.id, {manual: [...job.manual, started]});
    timers.current.push(
      setTimeout(() => {
        setJobs(current =>
          current.map(item =>
            item.id === job.id
              ? {
                  ...item,
                  manual: item.manual.map(entry =>
                    entry.status === 'running'
                      ? {
                          ...entry,
                          status: isFailing(item) ? 'error' : 'ok',
                          seconds: isFailing(item) ? 3 : item.typicalSeconds,
                        }
                      : entry,
                  ),
                }
              : item,
          ),
        );
      }, 1800),
    );
  };

  const create = () => {
    const id = \`job-\${jobs.length}-\${newName.trim().toLowerCase().replace(/\\W+/g, '-')}\`;
    setJobs(current => [
      ...current,
      {
        id,
        name: newName.trim(),
        cron: newCron,
        isOn: true,
        owner: 'You',
        posts: 'Posts to your chat',
        seed: 97 + current.length,
        typicalSeconds: 30,
        manual: [],
        versions: [version('v1', 'You', 'Just now', newText.trim())],
      },
    ]);
    setPickedId(id);
    setFilter('all');
    setIsCreating(false);
    setNewName('');
    setNewText('');
  };

  const trackCursor = (event: PointerEvent<HTMLDivElement>) => {
    const lane = event.currentTarget.querySelector('[data-lane]');
    if (lane == null || event.pointerType !== 'mouse') return;
    const rect = lane.getBoundingClientRect();
    const at = (event.clientX - rect.left) / rect.width;
    setCursor(at < 0 || at > 1 ? null : at);
  };

  const deleting = jobs.find(job => job.id === deletingId);
  const inspector = (onClose?: () => void) =>
    picked == null ? (
      <EmptyState
        isCompact
        icon={<Icon icon={CalendarOffIcon} size="lg" />}
        title="No job selected"
        description="Create one to see its schedule here."
      />
    ) : (
      <Inspector
        key={picked.job.id}
        job={picked.job}
        runs={picked.history.slice(-30)}
        onChange={change => patch(picked.job.id, change)}
        onRun={() => run(picked.job)}
        onFix={() => patch(picked.job.id, {isFixed: true})}
        onDelete={() => setDeletingId(picked.job.id)}
        onClose={onClose}
      />
    );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <JobsMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} xstyle={s.title}>
                  Scheduled jobs
                </Heading>
                <span {...stylex.props(s.caption)}>
                  {activeCount} active
                  {failingCount > 0 && (
                    <>
                      , <span {...stylex.props(s.failing)}>{failingCount} failing</span>
                    </>
                  )}
                </span>
              </div>
              <SegmentedControl label="Owner" value={scope} onChange={setScope}>
                <SegmentedControlItem value="everyone" label={isCompact ? 'All' : 'Everyone'} />
                <SegmentedControlItem value="mine" label="Mine" />
              </SegmentedControl>
              <Button
                label="New job"
                variant="primary"
                isIconOnly={isCompact}
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setIsCreating(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.toolbar)}>
                <div role="group" aria-label="Filter by state" {...stylex.props(s.chips)}>
                  {FILTERS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={filter === item.id}
                      onClick={() => setFilter(item.id)}
                      {...stylex.props(s.chip, filter === item.id && s.chipOn)}>
                      {item.label}
                      <span>{scoped.filter(row => isIn(row.job, item.id)).length}</span>
                    </button>
                  ))}
                </div>
                <div {...stylex.props(s.legend)}>
                  {(['ok', 'error', 'skipped'] as const).map(status => (
                    <span key={status} {...stylex.props(s.legendItem)}>
                      <span
                        {...stylex.props(s.legendTick)}
                        style={{backgroundColor: RUN_COLOR[status]}}
                      />
                      {RUN_LABEL[status]}
                    </span>
                  ))}
                  <span {...stylex.props(s.legendItem)}>
                    <span
                      {...stylex.props(s.legendTick)}
                      style={{width: 5, boxShadow: 'inset 0 0 0 1.5px var(--sj-brand)'}}
                    />
                    Upcoming
                  </span>
                </div>
              </div>

              <div
                {...stylex.props(s.panel)}
                onPointerMove={trackCursor}
                onPointerLeave={() => setCursor(null)}>
                <div {...stylex.props(s.axisRow)}>
                  <span {...stylex.props(s.axisLabel)}>Job</span>
                  <div aria-hidden="true" {...stylex.props(s.axis)}>
                    {AXIS.filter(time => !isCompact || Math.abs(time - NOW) > 340).map(time => (
                      <span
                        key={time}
                        {...stylex.props(s.axisTick)}
                        style={{insetInlineStart: place(time)}}>
                        {axisLabel(time)}
                      </span>
                    ))}
                    <span
                      {...stylex.props(s.axisTick, s.axisNow)}
                      style={{insetInlineStart: place(NOW)}}>
                      {clock(NOW)}
                    </span>
                    {cursor != null && (
                      <span
                        {...stylex.props(s.axisTick, s.axisCursor)}
                        style={{insetInlineStart: \`\${cursor * 100}%\`}}>
                        {clock(Math.round(START + cursor * SPAN))}
                      </span>
                    )}
                  </div>
                  <span {...stylex.props(s.axisLabel)} style={{textAlign: 'end'}}>
                    Next run
                  </span>
                  <span {...stylex.props(s.axisLabel)} style={{textAlign: 'end'}}>
                    On
                  </span>
                </div>
                {visible.map(({job, history, future, next}) => {
                  const cron = parseCron(job.cron);
                  const recent = history.filter(entry => entry.time >= START);
                  const isBroken = isFailing(job);
                  const failures = isBroken
                    ? [...history].reverse().findIndex(entry => entry.status !== 'error')
                    : 0;
                  return (
                    <div
                      key={job.id}
                      {...stylex.props(s.row, isDocked && job.id === picked?.job.id && s.picked)}>
                      <div {...stylex.props(s.jobCell)}>
                        <button
                          type="button"
                          onClick={() => {
                            setPickedId(job.id);
                            setIsDrawerOpen(true);
                          }}
                          {...stylex.props(s.hit, !job.isOn && s.isPaused)}>
                          {job.name}
                        </button>
                        <div {...stylex.props(s.schedule)}>
                          {isBroken ? (
                            <span {...stylex.props(s.failing)}>
                              Failed {failures === -1 ? history.length : failures} times in a row
                            </span>
                          ) : job.isOnce === true && next != null ? (
                            \`Once, \${dayName(next).toLowerCase()} at \${clock(next)}\`
                          ) : (
                            cron != null && describe(job.cron, cron)
                          )}
                          <span {...stylex.props(s.compactOnly)}>
                            {!job.isOn ? ', paused' : next != null ? \`, next \${until(next)}\` : ''}
                          </span>
                        </div>
                      </div>
                      <Lane
                        runs={recent}
                        upcoming={future}
                        beyond={future.length === 0 ? next : undefined}
                        cursor={cursor}
                        label={\`\${recent.length} runs in the last 12 hours, \${future.length} in the next 24\`}
                      />
                      <div {...stylex.props(s.next)}>
                        {next == null ? (
                          <span {...stylex.props(s.dim)}>Paused</span>
                        ) : (
                          <>
                            {clock(next)}
                            <div {...stylex.props(s.nextIn)}>{until(next)}</div>
                          </>
                        )}
                      </div>
                      <div {...stylex.props(s.toggle)}>
                        <Switch
                          label={\`\${job.name} on\`}
                          isLabelHidden
                          size="sm"
                          value={job.isOn}
                          onChange={isOn => patch(job.id, {isOn})}
                        />
                      </div>
                    </div>
                  );
                })}
                {visible.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      icon={<Icon icon={CalendarOffIcon} size="lg" />}
                      title={filter === 'failing' ? 'Nothing is failing' : 'No jobs here'}
                      description={
                        filter === 'failing'
                          ? 'No active job needs attention.'
                          : 'Try another filter, or create a job.'
                      }
                      actions={
                        <Button
                          label="Show all jobs"
                          onClick={() => {
                            setFilter('all');
                            setScope('everyone');
                          }}
                        />
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={400}
              padding={5}
              role="complementary"
              label="Job details"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {inspector()}
            </LayoutPanel>
          ) : undefined
        }
      />

      <Drawer
        isOpen={isDrawerOpen && !isDocked}
        onOpenChange={setIsDrawerOpen}
        width={400}
        padding={0}
        label="Job details">
        <div {...stylex.props(s.drawerBody)}>{inspector(() => setIsDrawerOpen(false))}</div>
      </Drawer>

      <AlertDialog
        isOpen={deleting != null}
        onOpenChange={isOpen => {
          if (!isOpen) setDeletingId(null);
        }}
        title={\`Delete \${deleting?.name ?? ''}?\`}
        description="Its schedule, instructions, and run history are removed. This cannot be undone."
        actionLabel="Delete job"
        actionVariant="destructive"
        onAction={() => {
          setJobs(current => current.filter(job => job.id !== deletingId));
          setDeletingId(null);
          setIsDrawerOpen(false);
        }}
      />

      <Dialog isOpen={isCreating} onOpenChange={setIsCreating} width="min(480px, 92vw)">
        <Layout
          height="auto"
          header={<DialogHeader title="New job" onOpenChange={setIsCreating} />}
          content={
            <LayoutContent>
              <div {...stylex.props(s.form)}>
                <TextInput
                  label="Name"
                  width="100%"
                  hasAutoFocus
                  placeholder="Friday wrap-up"
                  value={newName}
                  onChange={setNewName}
                />
                <Selector
                  label="Runs"
                  width="100%"
                  options={PRESETS}
                  value={newCron}
                  onChange={setNewCron}
                  description="You can edit the exact expression afterwards."
                />
                <TextArea
                  label="Instructions"
                  width="100%"
                  rows={4}
                  placeholder="Say what to look at, and when to stay quiet."
                  value={newText}
                  onChange={setNewText}
                />
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter>
              <div {...stylex.props(s.dialogActions)}>
                <Button label="Cancel" variant="ghost" onClick={() => setIsCreating(false)} />
                <Button
                  label="Create job"
                  variant="primary"
                  isDisabled={newName.trim() === '' || newText.trim() === ''}
                  onClick={create}
                />
              </div>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
`;export{e as default};