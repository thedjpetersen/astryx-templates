var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Habit Streak Tracker — check in on today, then see a whole year of one habit
 * as a field of dots with its flame, its best runs, and its strongest days.
 *
 * Frame: LayoutPanel start 404: today’s date, progress, and one row for each
 * habit with a large check-in button and this week | LayoutContent: the
 * selected habit’s flame, year of dots, best runs, and weekdays.
 *
 * Streak rules: a daily habit counts days; a habit with a weekly target counts
 * weeks that met it. A rest day keeps a streak alive without adding to it.
 * Today never breaks a streak until it is over. Every figure is derived from
 * one status list per habit, so filling in a past day changes all of them.
 *
 * Responsive contract:
 * - >=1180px: list and habit together, 53 weeks of dots.
 * - 760 to 1179px: the list narrows to 340 and the field shows 30 weeks.
 * - <760px: the list is the page. A habit opens in its place with a back
 *   button and shows 18 weeks.
 *
 * Container policy: one panel and one open page. No cards.
 *
 * Fixture policy: a fixed Wednesday, June 24, 2026. Histories come from a
 * fixed formula. No clock reads or randomness.
 */

import {useMemo, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CheckIcon,
  FootprintsIcon,
  Music2Icon,
  PenLineIcon,
  PlusIcon,
  SmartphoneIcon,
  SparkleIcon,
  WindIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DAYS =============

const DAY_MS = 86_400_000;
/** Day 0 is Sunday, June 22, 2025; the field is 53 whole weeks. */
const FIRST = Date.UTC(2025, 5, 22);
const WEEKS = 53;
const TODAY = 52 * 7 + 3;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dateOf = (day: number) => new Date(FIRST + day * DAY_MS);
const shortDate = (day: number) => {
  const date = dateOf(day);
  return \`\${MONTHS[date.getUTCMonth()]} \${date.getUTCDate()}\`;
};
const longDate = (day: number) => \`\${WEEKDAY_NAMES[day % 7]}, \${shortDate(day)}\`;

// ============= HABITS =============

/** 0 missed, 1 done, 2 rest day. */
type Status = 0 | 1 | 2;
interface Habit {
  id: string;
  name: string;
  cue: string;
  icon: LucideIcon;
  tone: string;
  /** Times a week. 7 means every day. */
  target: number;
  since: number;
  days: Status[];
}

/** A fixed scatter, so every reload draws the same year. */
const scatter = (day: number, seed: number) => {
  const value = Math.sin(day * 12.9898 + seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
function history(seed: number, since: number, from: number, to: number, run: number, isTodayDone: boolean, rest: number[] = []): Status[] {
  const last = isTodayDone ? TODAY : TODAY - 1;
  const first = last - run - rest.length + 1;
  return Array.from({length: WEEKS * 7}, (_, day): Status => {
    if (day < since || day > last) return 0;
    if (rest.includes(TODAY - day)) return 2;
    if (day >= first) return 1;
    if (day === first - 1) return 0;
    const chance = from + ((to - from) * (day - since)) / (first - since);
    const weekend = day % 7 === 0 || day % 7 === 6 ? 0.16 : 0;
    return scatter(day, seed) < chance - weekend ? 1 : 0;
  });
}
/** Three runs a week: most weeks Monday, Wednesday, Saturday. */
function runs(): Status[] {
  return Array.from({length: WEEKS * 7}, (_, day): Status => {
    const week = Math.floor(day / 7);
    const weekday = day % 7;
    if (day >= TODAY) return 0;
    if (week === 52) return weekday === 1 ? 1 : 0;
    if (week === 41 || week === 27 || week === 26 || (week < 14 && week % 3 === 0)) return weekday === 6 ? 1 : 0;
    const isLate = scatter(week, 9) > 0.62;
    const isRunDay = isLate ? weekday === 2 || weekday === 4 || weekday === 6 : weekday === 1 || weekday === 3 || weekday === 6;
    return isRunDay || (scatter(day, 4) > 0.94 && weekday === 5) ? 1 : 0;
  });
}

const HABITS: Habit[] = [
  {id: 'meditate', name: 'Meditate', cue: 'Ten minutes, before coffee', icon: WindIcon, tone: 'sky', target: 7, since: 0, days: history(3, 0, 0.42, 0.93, 99, false, [38, 61])},
  {id: 'read', name: 'Read 20 pages', cue: 'After dinner', icon: BookOpenIcon, tone: 'clay', target: 7, since: 24, days: history(11, 24, 0.5, 0.86, 46, true)},
  {id: 'run', name: 'Run', cue: 'Three times a week', icon: FootprintsIcon, tone: 'fern', target: 3, since: 0, days: runs()},
  {id: 'cello', name: 'Practice cello', cue: 'As soon as I get home', icon: Music2Icon, tone: 'plum', target: 7, since: 96, days: history(23, 96, 0.6, 0.74, 8, false)},
  {id: 'phone', name: 'Phone out of the bedroom', cue: 'At ten o’clock', icon: SmartphoneIcon, tone: 'slate', target: 7, since: 190, days: history(31, 190, 0.55, 0.8, 19, true)},
  {id: 'journal', name: 'Write three lines', cue: 'In bed, on paper', icon: PenLineIcon, tone: 'gold', target: 7, since: 250, days: history(41, 250, 0.45, 0.6, 3, true)},
];
const TONES = ['sky', 'clay', 'fern', 'plum', 'slate', 'gold'];
const TONE_NAMES: Record<string, string> = {sky: 'Blue', clay: 'Clay', fern: 'Green', plum: 'Plum', slate: 'Slate', gold: 'Gold'};
const toneVars = (tone: string) =>
  ({
    '--tone': \`var(--hs-\${tone})\`,
    '--tone-text': \`var(--hs-\${tone}-text)\`,
    '--on-tone': 'var(--hs-on-tone)',
  }) as CSSProperties;

// ============= STREAKS =============

interface Run {
  start: number;
  end: number;
  length: number;
}
interface HabitRecord {
  runs: Run[];
  current: number;
  longest: number;
  total: number;
  rate: number;
  weekdays: number[];
  unit: 'day' | 'week';
}
const countWeek = (days: Status[], week: number) =>
  days.slice(week * 7, week * 7 + 7).filter(status => status === 1).length;

function recordOf(habit: Habit): HabitRecord {
  const {days, target, since} = habit;
  const isDaily = target === 7;
  const found: Run[] = [];
  let open = null as Run | null;
  let current = 0;
  if (isDaily) {
    for (let day = since; day <= TODAY; day += 1) {
      if (days[day] === 1) {
        if (open) open = {...open, end: day, length: open.length + 1};
        else open = {start: day, end: day, length: 1};
      } else if (days[day] === 0 && day !== TODAY) {
        if (open) found.push(open);
        open = null;
      }
    }
  } else {
    const thisWeek = Math.floor(TODAY / 7);
    for (let week = Math.ceil(since / 7); week <= thisWeek; week += 1) {
      if (countWeek(days, week) >= target) {
        if (open) open = {...open, end: Math.min(TODAY, week * 7 + 6), length: open.length + 1};
        else open = {start: week * 7, end: Math.min(TODAY, week * 7 + 6), length: 1};
      } else if (week !== thisWeek) {
        if (open) found.push(open);
        open = null;
      }
    }
  }
  if (open) {
    found.push(open);
    current = open.length;
  }
  const from = Math.max(since, TODAY - 89);
  const recent = days.slice(from, TODAY + 1);
  const possible = (recent.length - recent.filter(status => status === 2).length) * (target / 7);
  const weekdays = WEEKDAYS.map((_, weekday) => {
    let seen = 0;
    let kept = 0;
    for (let day = since; day <= TODAY; day += 1) {
      if (day % 7 !== weekday || (day === TODAY && days[day] === 0)) continue;
      seen += 1;
      if (days[day] === 1) kept += 1;
    }
    return seen === 0 ? 0 : kept / seen;
  });
  return {
    runs: [...found].sort((a, b) => b.length - a.length || b.end - a.end).slice(0, 4),
    current,
    longest: found.reduce((best, run) => Math.max(best, run.length), 0),
    total: days.slice(0, TODAY + 1).filter(status => status === 1).length,
    rate: possible <= 0 ? 0 : Math.min(1, recent.filter(status => status === 1).length / possible),
    weekdays,
    unit: isDaily ? 'day' : 'week',
  };
}

const MILESTONES = [3, 7, 14, 30, 50, 75, 100, 150, 200, 300, 365, 500];
const units = (count: number, unit: string) => \`\${count} \${unit}\${count === 1 ? '' : 's'}\`;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const MID = '@media (max-width: 1179px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#B4430C, #FFA36B)',
  '--color-text-accent': 'light-dark(#B4430C, #FFA36B)',
  '--color-icon-accent': 'light-dark(#B4430C, #FFA36B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A1300)',
  '--color-accent-muted': 'light-dark(rgba(180, 67, 12, 0.09), rgba(255, 163, 107, 0.13))',
  '--color-background-body': 'light-dark(#F4F5F6, #101214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #171A1D)',
  '--color-background-card': 'light-dark(#FFFFFF, #171A1D)',
  '--color-background-popover': 'light-dark(#FFFFFF, #22262A)',
  '--color-text-secondary': 'light-dark(#59626B, #A5AEB7)',
  '--color-border': 'light-dark(#E2E5E8, #2C3136)',
  '--color-border-emphasized': 'light-dark(#C5CBD1, #475058)',
  '--color-neutral': 'light-dark(rgba(30, 45, 60, 0.07), rgba(230, 240, 250, 0.1))',
  '--color-overlay-hover': 'light-dark(rgba(30, 45, 60, 0.045), rgba(255, 255, 255, 0.045))',
  '--hs-empty': 'light-dark(#E5E8EB, #2A2F34)',
  '--hs-on-tone': 'light-dark(#FFFFFF, #101214)',
  '--hs-sky': 'light-dark(#2579C7, #74B8F5)',
  '--hs-sky-text': 'light-dark(#175A98, #9CCDF9)',
  '--hs-clay': 'light-dark(#C25A3A, #F2997C)',
  '--hs-clay-text': 'light-dark(#96401F, #F7B7A1)',
  '--hs-fern': 'light-dark(#2F8A4C, #76CF92)',
  '--hs-fern-text': 'light-dark(#1F6636, #9FE0B4)',
  '--hs-plum': 'light-dark(#9A3F8F, #E49BDB)',
  '--hs-plum-text': 'light-dark(#7B2E72, #EDB9E6)',
  '--hs-slate': 'light-dark(#4F6B80, #A6BFD1)',
  '--hs-slate-text': 'light-dark(#3C5365, #C0D3E1)',
  '--hs-gold': 'light-dark(#A97B06, #EBC453)',
  '--hs-gold-text': 'light-dark(#7C5900, #F2D584)',
  '--hs-flame-1': 'light-dark(#F0541E, #FF7A3D)',
  '--hs-flame-2': 'light-dark(#FF9A2E, #FFB04F)',
  '--hs-flame-3': 'light-dark(#FFE08A, #FFEBAE)',
  '--hs-cold': 'light-dark(#D5D9DD, #3A4148)',
  '--hs-cold-2': 'light-dark(#E9EBED, #2A3036)',
} as CSSProperties;

const flicker = stylex.keyframes({
  '0%': {transform: 'scale(1, 1) rotate(0deg)'},
  '35%': {transform: 'scale(1.015, 0.975) rotate(-0.8deg)'},
  '70%': {transform: 'scale(0.99, 1.025) rotate(0.8deg)'},
  '100%': {transform: 'scale(1, 1) rotate(0deg)'},
});
const press = stylex.keyframes({
  '0%': {transform: 'scale(0.8)'},
  '55%': {transform: 'scale(1.1)'},
  '100%': {transform: 'scale(1)'},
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
  sub: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- list ----
  rail: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  railTop: {paddingInline: {default: 28, [PHONE]: 20}, paddingBlockStart: 28, paddingBlockEnd: 16},
  railTitle: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  beads: {display: 'flex', gap: 5, marginBlockStart: 18},
  bead: {
    flexGrow: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'var(--hs-empty)',
    transitionProperty: 'background-color',
    transitionDuration: '200ms',
  },
  beadOn: {backgroundColor: 'var(--tone)'},
  list: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin', paddingInline: {default: 14, [PHONE]: 8}},
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '56px minmax(0, 1fr) auto',
    columnGap: 14,
    alignItems: 'center',
    minHeight: 92,
    paddingInline: 14,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
  },
  rowOn: {backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-low)'},
  check: {
    position: 'relative',
    zIndex: 1,
    display: 'grid',
    placeItems: 'center',
    width: 56,
    height: 56,
    padding: 0,
    borderWidth: 0,
    borderRadius: 28,
    backgroundColor: {default: 'var(--color-background-surface)', ':hover': {default: 'var(--color-background-surface)', [HOVER]: 'color-mix(in srgb, var(--tone) 12%, var(--color-background-surface))'}},
    boxShadow: 'inset 0 0 0 2.5px var(--tone), 0 3px 0 0 color-mix(in srgb, var(--tone) 45%, transparent)',
    color: 'var(--tone-text)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
    transform: {default: 'translateY(0)', ':active': 'translateY(3px)'},
    transitionProperty: 'transform, background-color, box-shadow',
    transitionDuration: {default: '110ms', [REDUCED]: '0ms'},
  },
  checkOn: {
    backgroundColor: 'var(--tone)',
    boxShadow: 'inset 0 2px 5px rgba(0, 0, 0, 0.22)',
    color: 'var(--on-tone)',
    transform: 'translateY(2px)',
  },
  pop: {
    display: 'grid',
    animationName: press,
    animationDuration: {default: '260ms', [REDUCED]: '0ms'},
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  },
  open: {
    display: 'block',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    '::before': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 16,
      outlineStyle: 'solid',
      outlineColor: 'var(--color-accent)',
      outlineWidth: {default: 0, ':focus-visible': 2},
    },
  },
  name: {display: 'block', fontSize: 16, lineHeight: '21px', fontWeight: 600, textWrap: 'balance'},
  week: {display: 'flex', gap: 5, marginBlockStart: 8},
  pip: {width: 12, height: 12, borderRadius: 6, boxSizing: 'border-box', backgroundColor: 'var(--hs-empty)'},
  pipOn: {backgroundColor: 'var(--tone)'},
  pipRest: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 2px var(--tone)'},
  pipToday: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)'},
  pipNext: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  streak: {display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 48},
  streakNum: {fontSize: 17, lineHeight: '21px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  railFoot: {paddingInline: {default: 22, [PHONE]: 16}, paddingBlock: 16},
  archived: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingInlineStart: 14,
    minHeight: 48,
    color: 'var(--color-text-secondary)',
    fontSize: 14,
  },

  // ---- habit ----
  main: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin', backgroundColor: 'var(--color-background-surface)'},
  inner: {
    maxWidth: 1000,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 48, [MID]: 32, [PHONE]: 20},
    paddingBlockStart: {default: 32, [PHONE]: 14},
    paddingBlockEnd: 40,
  },
  top: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12},
  hero: {
    display: 'grid',
    gridTemplateColumns: {default: '128px minmax(0, 1fr) auto', [PHONE]: '104px minmax(0, 1fr)'},
    columnGap: {default: 28, [PHONE]: 18},
    rowGap: 20,
    alignItems: 'center',
    marginBlockStart: {default: 20, [PHONE]: 16},
  },
  flame: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  flameLive: {
    transformOrigin: '50% 95%',
    animationName: flicker,
    animationDuration: '2400ms',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
    animationPlayState: {default: 'running', [REDUCED]: 'paused'},
  },
  bigNum: {
    fontSize: {default: 88, [PHONE]: 64},
    lineHeight: 0.95,
    fontWeight: 700,
    letterSpacing: '-0.045em',
    fontVariantNumeric: 'tabular-nums',
  },
  bigUnit: {marginInlineStart: 10, fontSize: {default: 24, [PHONE]: 19}, fontWeight: 600},
  goal: {marginBlockStart: 14, maxWidth: 360},
  goalTrack: {height: 8, borderRadius: 4, backgroundColor: 'var(--hs-empty)', overflow: 'hidden', marginBlockEnd: 8},
  goalFill: {
    height: '100%',
    borderRadius: 4,
    backgroundImage: 'linear-gradient(90deg, var(--hs-flame-2), var(--hs-flame-1))',
    transitionProperty: 'width',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  checkIn: {
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 60,
    paddingInline: 28,
    borderWidth: 0,
    borderRadius: 30,
    backgroundColor: 'var(--tone)',
    color: 'var(--on-tone)',
    boxShadow: '0 4px 0 0 color-mix(in srgb, var(--tone) 60%, #000)',
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 650,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 5,
    transform: {default: 'translateY(0)', ':active': 'translateY(4px)'},
    filter: {default: 'none', ':hover': {default: 'none', [HOVER]: 'brightness(1.06)'}},
    transitionProperty: 'transform, box-shadow',
    transitionDuration: {default: '110ms', [REDUCED]: '0ms'},
  },
  checkInDone: {
    transform: 'translateY(4px)',
    boxShadow: 'inset 0 0 0 2px var(--tone)',
    backgroundColor: 'color-mix(in srgb, var(--tone) 12%, var(--color-background-surface))',
    color: 'var(--tone-text)',
  },
  section: {marginBlockStart: {default: 34, [PHONE]: 30}},
  sectionTop: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 14},
  h2: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 650},

  // ---- year ----
  year: {display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr)'},
  months: {position: 'relative', height: 20, gridColumn: 2, fontSize: 13, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  month: {position: 'absolute', whiteSpace: 'nowrap'},
  weekdays: {display: 'grid', gridTemplateRows: 'repeat(7, 1fr)', fontSize: 13, lineHeight: 1, alignItems: 'center', color: 'var(--color-text-secondary)'},
  field: {display: 'grid', gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, auto)', gridAutoColumns: 'minmax(0, 1fr)'},
  cell: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    aspectRatio: '1',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: 'none',
    '::before': {
      content: '""',
      width: '78%',
      height: '78%',
      borderRadius: '50%',
      boxSizing: 'border-box',
      backgroundColor: 'var(--dot, var(--hs-empty))',
      boxShadow: 'var(--dot-ring, none)',
      outlineStyle: 'solid',
      outlineColor: 'var(--color-text-primary)',
      outlineOffset: 1,
      outlineWidth: {default: 0, ':focus-visible': 2},
      transitionProperty: 'background-color, transform',
      transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
      transform: {default: 'scale(1)', ':hover': {default: 'scale(1)', [HOVER]: 'scale(1.2)'}},
    },
  },
  cellPicked: {'::before': {outlineWidth: 2}},
  cellInert: {cursor: 'default', '::before': {transform: 'scale(0.35)', opacity: 0.8}},
  dayBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 40,
    marginBlockStart: 14,
    paddingInlineStart: {default: 34, [PHONE]: 0},
    fontSize: 15,
  },
  daySegments: {width: {default: 290, [PHONE]: '100%'}},
  scale: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: 'var(--color-text-secondary)'},
  scaleDot: {width: 12, height: 12, borderRadius: 6},

  // ---- runs and weekdays ----
  pair: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.35fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 56,
    rowGap: 30,
  },
  run: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center', minHeight: 36, fontSize: 14},
  runTrack: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  runBar: {
    height: 20,
    minWidth: 6,
    borderRadius: 6,
    flexShrink: 0,
    backgroundColor: 'color-mix(in srgb, var(--tone) 38%, var(--color-background-surface))',
    transitionProperty: 'width',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  runNow: {backgroundImage: 'linear-gradient(90deg, var(--hs-flame-2), var(--hs-flame-1))'},
  runNum: {fontWeight: 650, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  bars: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', columnGap: 8},
  barCol: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  barTrack: {position: 'relative', width: '100%', height: 92, borderRadius: 7, overflow: 'hidden', backgroundColor: 'var(--color-neutral)'},
  barFill: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    borderRadius: 7,
    backgroundColor: 'color-mix(in srgb, var(--tone) 45%, var(--color-background-surface))',
    transitionProperty: 'height',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  barBest: {backgroundColor: 'var(--tone)'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 650},

  // ---- form ----
  form: {display: 'flex', flexDirection: 'column', gap: 18, paddingInline: 16, paddingBlockStart: 4, paddingBlockEnd: 4},
  label: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 500, marginBlockEnd: 8},
  swatches: {display: 'flex', gap: 10},
  swatch: {
    width: 36,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 18,
    display: 'grid',
    placeItems: 'center',
    backgroundColor: 'var(--tone)',
    color: 'var(--on-tone)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  formFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PARTS =============

const FLAME = 'M52 3C57 27 87 41 87 76c0 25-16 41-37 41S13 101 13 76c0-17 9-28 18-38 2 11 6 17 13 19-4-19-2-38 8-54Z';
const FLAME_MID = 'M51 46c4 15 20 20 20 41 0 16-9 26-21 26S29 103 29 88c0-12 7-18 11-25 2 5 4 7 7 8-1-10 0-18 4-25Z';
const FLAME_CORE = 'M50 78c3 8 10 11 10 21 0 9-4 14-10 14s-10-5-10-13c0-9 7-13 10-22Z';

function Flame({isLit, isAlive, size}: {isLit: boolean; isAlive?: boolean; size?: number}) {
  return (
    <svg viewBox="0 0 100 120" width={size} aria-hidden="true" {...stylex.props(!size && s.flame)}>
      <g {...stylex.props(isLit && isAlive && s.flameLive)}>
        <path d={FLAME} fill={isLit ? 'var(--hs-flame-1)' : 'var(--hs-cold)'} />
        <path d={FLAME_MID} fill={isLit ? 'var(--hs-flame-2)' : 'var(--hs-cold-2)'} />
        {isLit && <path d={FLAME_CORE} fill="var(--hs-flame-3)" />}
      </g>
    </svg>
  );
}

function dotStyle(status: Status, isToday: boolean): CSSProperties | undefined {
  if (status === 1) return {'--dot': 'var(--tone)'} as CSSProperties;
  if (status === 2) return {'--dot': 'transparent', '--dot-ring': 'inset 0 0 0 2px var(--tone)'} as CSSProperties;
  if (isToday) return {'--dot': 'transparent', '--dot-ring': 'inset 0 0 0 1.5px var(--color-text-secondary)'} as CSSProperties;
  return undefined;
}
const SHARES = [0, 25, 45, 70, 100];
function shareStyle(kept: number, active: number): CSSProperties | undefined {
  if (active === 0 || kept === 0) return undefined;
  const level = SHARES[Math.max(1, Math.ceil((kept / active) * 4))];
  return {'--dot': \`color-mix(in srgb, var(--hs-flame-1) \${level}%, var(--hs-empty))\`} as CSSProperties;
}

/** A year of days. Arrow keys walk it; only one dot is in the tab order. */
function YearField({
  habits,
  weeks,
  picked,
  onPick,
}: {
  habits: Habit[];
  weeks: number;
  picked: number;
  onPick: (day: number) => void;
}) {
  const from = (WEEKS - weeks) * 7;
  const isOne = habits.length === 1;
  const months: Array<{name: string; week: number}> = [];
  for (let week = 0; week < weeks; week += 1) {
    const date = dateOf(from + week * 7 + 6);
    if (date.getUTCDate() <= 7) months.push({name: MONTHS[date.getUTCMonth()], week});
  }
  function onKeyDown(event: KeyboardEvent) {
    const step = {ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1}[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = Math.min(TODAY, Math.max(from, picked + step));
    onPick(next);
    event.currentTarget.querySelector<HTMLButtonElement>(\`[data-day="\${next}"]\`)?.focus();
  }
  return (
    <div {...stylex.props(s.year)}>
      <div aria-hidden="true" {...stylex.props(s.months)}>
        {months.map(month => (
          <span key={month.name + month.week} style={{left: \`\${(month.week / weeks) * 100}%\`}} {...stylex.props(s.month)}>
            {month.name}
          </span>
        ))}
      </div>
      <div aria-hidden="true" {...stylex.props(s.weekdays)}>
        {WEEKDAYS.map((name, index) => (
          <span key={name}>{index % 2 === 1 ? name : ''}</span>
        ))}
      </div>
      <div role="group" aria-label="Every day this year" onKeyDown={onKeyDown} {...stylex.props(s.field)}>
        {Array.from({length: weeks * 7}, (_, index) => {
          const day = from + index;
          const active = habits.filter(habit => day >= habit.since);
          const kept = active.filter(habit => habit.days[day] === 1).length;
          if (day > TODAY || active.length === 0) {
            return <span key={day} {...stylex.props(s.cell, s.cellInert)} />;
          }
          const status = habits[0].days[day];
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              tabIndex={day === picked ? 0 : -1}
              aria-pressed={day === picked}
              aria-label={
                isOne
                  ? \`\${longDate(day)}, \${status === 1 ? 'done' : status === 2 ? 'rest day' : 'not done'}\`
                  : \`\${longDate(day)}, \${kept} of \${active.length} done\`
              }
              onClick={() => onPick(day)}
              style={isOne ? dotStyle(status, day === TODAY) : shareStyle(kept, active.length)}
              {...stylex.props(s.cell, day === picked && s.cellPicked)}
            />
          );
        })}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function HabitStreakTracker() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isWide = useMediaQuery('(min-width: 1180px)');
  const [habits, setHabits] = useState(HABITS);
  const [archived, setArchived] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState('meditate');
  const [isOpen, setIsOpen] = useState(false);
  const [scope, setScope] = useState('one');
  const [picked, setPicked] = useState(TODAY);
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState({name: '', cue: '', target: '7', tone: 'fern'});
  const [count, setCount] = useState(1);

  const active = habits.filter(habit => !archived.includes(habit.id));
  const selected = active.find(habit => habit.id === selectedId) ?? active[0];
  const records = useMemo(() => new Map(habits.map(habit => [habit.id, recordOf(habit)])), [habits]);
  const doneToday = active.filter(habit => habit.days[TODAY] === 1).length;
  const weeks = isPhone ? 18 : isWide ? 53 : 30;

  function setStatus(id: string, day: number, status: Status) {
    setHabits(list =>
      list.map(habit =>
        habit.id === id
          ? {...habit, since: Math.min(habit.since, day), days: habit.days.map((old, index) => (index === day ? status : old))}
          : habit,
      ),
    );
  }
  const toggleToday = (habit: Habit) => setStatus(habit.id, TODAY, habit.days[TODAY] === 1 ? 0 : 1);

  function addHabit() {
    const id = \`habit-\${count}\`;
    setCount(value => value + 1);
    setHabits(list => [
      ...list,
      {
        id,
        name: draft.name.trim(),
        cue: draft.cue.trim() || (draft.target === '7' ? 'Every day' : \`\${draft.target} times a week\`),
        icon: SparkleIcon,
        tone: draft.tone,
        target: Number(draft.target),
        since: TODAY,
        days: Array.from({length: WEEKS * 7}, (): Status => 0),
      },
    ]);
    setDraft({name: '', cue: '', target: '7', tone: 'fern'});
    setIsAdding(false);
    setSelectedId(id);
    setPicked(TODAY);
    setScope('one');
  }

  // ---- list ----
  const rail = (
    <div {...stylex.props(s.rail)}>
      <div {...stylex.props(s.railTop)}>
        <div {...stylex.props(s.railTitle)}>
          <div>
            <Heading level={2} accessibilityLevel={1}>Wednesday</Heading>
            <span aria-live="polite" {...stylex.props(s.sub, s.num)}>
              June 24, {doneToday === active.length ? 'everything done' : \`\${doneToday} of \${active.length} done\`}
            </span>
          </div>
          <span style={{width: 40}}>
            <Flame isLit={doneToday > 0} />
          </span>
        </div>
        <div aria-hidden="true" {...stylex.props(s.beads)}>
          {active.map(habit => (
            <span key={habit.id} style={toneVars(habit.tone)} {...stylex.props(s.bead, habit.days[TODAY] === 1 && s.beadOn)} />
          ))}
        </div>
      </div>
      <div {...stylex.props(s.list)}>
        {active.map(habit => {
          const isDone = habit.days[TODAY] === 1;
          const record = records.get(habit.id);
          const isOn = !isPhone && habit.id === selected?.id;
          return (
            <div key={habit.id} style={toneVars(habit.tone)} {...stylex.props(s.row, isOn && s.rowOn)}>
              <button
                type="button"
                role="checkbox"
                aria-checked={isDone}
                aria-label={\`\${habit.name} today\`}
                onClick={() => toggleToday(habit)}
                {...stylex.props(s.check, isDone && s.checkOn)}>
                {isDone ? (
                  <span {...stylex.props(s.pop)}>
                    <Icon icon={CheckIcon} size="lg" color="inherit" strokeWidth={3} />
                  </span>
                ) : (
                  <Icon icon={habit.icon} size="lg" color="inherit" />
                )}
              </button>
              <button
                type="button"
                aria-current={isOn ? 'true' : undefined}
                onClick={() => {
                  setSelectedId(habit.id);
                  setPicked(TODAY);
                  setIsOpen(true);
                }}
                {...stylex.props(s.open)}>
                <span {...stylex.props(s.name)}>{habit.name}</span>
                <span aria-hidden="true" {...stylex.props(s.week)}>
                  {WEEKDAYS.map((name, index) => {
                    const day = 52 * 7 + index;
                    const status = habit.days[day];
                    return (
                      <span
                        key={name}
                        {...stylex.props(
                          s.pip,
                          day === TODAY && s.pipToday,
                          day > TODAY && s.pipNext,
                          status === 1 && s.pipOn,
                          status === 1 && day === TODAY && s.pipOn,
                          status === 2 && s.pipRest,
                        )}
                        style={status === 1 ? {boxShadow: 'none'} : undefined}
                      />
                    );
                  })}
                </span>
              </button>
              <span {...stylex.props(s.streak)}>
                <Flame isLit={isDone || (habit.target < 7 && (record?.current ?? 0) > 0)} size={22} />
                <span {...stylex.props(s.streakNum)}>{record?.current ?? 0}</span>
                <span {...stylex.props(s.sub)} style={{fontSize: 13, lineHeight: '16px'}}>
                  {record?.unit === 'week' ? 'weeks' : 'days'}
                </span>
              </span>
            </div>
          );
        })}
        {habits
          .filter(habit => archived.includes(habit.id))
          .map(habit => (
            <div key={habit.id} {...stylex.props(s.archived)}>
              <span>{habit.name}, archived</span>
              <Button
                label="Restore"
                variant="ghost"
                size="sm"
                onClick={() => setArchived(list => list.filter(id => id !== habit.id))}
              />
            </div>
          ))}
      </div>
      <div {...stylex.props(s.railFoot)}>
        <Button
          label="New habit"
          variant="secondary"
          size="lg"
          width="100%"
          icon={<Icon icon={PlusIcon} size="sm" />}
          onClick={() => setIsAdding(true)}
        />
      </div>
    </div>
  );

  // ---- habit ----
  function detail(habit: Habit) {
    const record = records.get(habit.id) ?? recordOf(habit);
    const isDone = habit.days[TODAY] === 1;
    const isDaily = habit.target === 7;
    const isLit = isDone || (!isDaily && record.current > 0);
    const next = MILESTONES.find(step => step > record.current) ?? record.current + 100;
    const last = [...MILESTONES].reverse().find(step => step <= record.current) ?? 0;
    const weekCount = countWeek(habit.days, 52);
    const best = record.weekdays.indexOf(Math.max(...record.weekdays));
    const isOne = scope === 'one';
    const day = Math.max(picked, (WEEKS - weeks) * 7);
    const status = habit.days[day];
    const kept = active.filter(item => item.days[day] === 1);
    const left = next - record.current;
    const goalText = !isDaily
      ? weekCount >= habit.target
        ? \`This week’s \${habit.target} are done. \${units(left, 'week')} to \${next}.\`
        : \`\${units(habit.target - weekCount, 'time')} left this week.\`
      : record.current === 0
        ? 'Check in today to start a streak.'
        : left === 1 && !isDone
        ? \`Check in today to reach \${next}.\`
        : \`\${units(left, 'day')} to \${next}.\`;
    return (
      <div {...stylex.props(s.main)} style={toneVars(habit.tone)}>
        <div {...stylex.props(s.inner)}>
          {isPhone && (
            <div style={{marginInlineStart: -12, marginBlockEnd: 6}}>
              <Button label="Today" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsOpen(false)} />
            </div>
          )}
          <div {...stylex.props(s.top)}>
            <div>
              <Heading level={2}>{habit.name}</Heading>
              <span {...stylex.props(s.sub)}>{habit.cue}</span>
            </div>
            <MoreMenu
              label={\`\${habit.name} options\`}
              alignment="end"
              items={[
                {
                  label: 'Move up the list',
                  onClick: () =>
                    setHabits(list => {
                      const index = list.findIndex(item => item.id === habit.id);
                      if (index <= 0) return list;
                      const copy = [...list];
                      [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
                      return copy;
                    }),
                },
                {
                  label: 'Archive',
                  onClick: () => {
                    if (active.length <= 1) return;
                    setArchived(list => [...list, habit.id]);
                    setIsOpen(false);
                  },
                },
              ]}
            />
          </div>

          <div {...stylex.props(s.hero)}>
            <Flame isLit={isLit} isAlive />
            <div>
              <div aria-live="polite">
                <span {...stylex.props(s.bigNum)}>{record.current}</span>
                <span {...stylex.props(s.bigUnit)}>{record.current === 1 ? record.unit : \`\${record.unit}s\`}</span>
              </div>
              <div {...stylex.props(s.goal)}>
                <div aria-hidden="true" {...stylex.props(s.goalTrack)}>
                  <div
                    style={{width: \`\${isDaily ? ((record.current - last) / (next - last)) * 100 : Math.min(1, weekCount / habit.target) * 100}%\`}}
                    {...stylex.props(s.goalFill)}
                  />
                </div>
                <span {...stylex.props(s.sub)}>{goalText}</span>
              </div>
            </div>
            <button
              type="button"
              aria-pressed={isDone}
              onClick={() => toggleToday(habit)}
              {...stylex.props(s.checkIn, isDone && s.checkInDone)}>
              <Icon icon={CheckIcon} size="md" color="inherit" strokeWidth={3} />
              {isDone ? 'Done today' : 'Check in today'}
            </button>
          </div>

          <section {...stylex.props(s.section)}>
            <div {...stylex.props(s.sectionTop)}>
              <h2 {...stylex.props(s.h2, s.num)}>
                {isOne
                  ? \`\${record.total} \${record.total === 1 ? 'day' : 'days'} \${isPhone ? 'in a year' : 'in the last year'}\`
                  : 'Every habit, day by day'}
              </h2>
              <SegmentedControl label="Show" size={isPhone ? 'lg' : 'sm'} value={scope} onChange={setScope}>
                <SegmentedControlItem value="one" label="This habit" />
                <SegmentedControlItem value="all" label="All habits" />
              </SegmentedControl>
            </div>
            <YearField habits={isOne ? [habit] : active} weeks={weeks} picked={day} onPick={setPicked} />
            <div {...stylex.props(s.dayBar)}>
              <span aria-live="polite">
                <strong>{day === TODAY ? 'Today' : longDate(day)}</strong>
                {!isOne && (
                  <span {...stylex.props(s.sub)}>
                    {kept.length === 0 ? 'Nothing done' : kept.map(item => item.name).join(', ')}
                  </span>
                )}
              </span>
              {isOne ? (
                <div {...stylex.props(s.daySegments)}>
                  <SegmentedControl
                    label={\`\${longDate(day)} status\`}
                    layout="fill"
                    size={isPhone ? 'lg' : 'md'}
                    value={String(status)}
                    onChange={value => setStatus(habit.id, day, Number(value) as Status)}>
                    <SegmentedControlItem value="1" label="Done" />
                    <SegmentedControlItem value="2" label="Rest day" />
                    <SegmentedControlItem value="0" label={day === TODAY ? 'Not yet' : 'Missed'} />
                  </SegmentedControl>
                </div>
              ) : (
                <span aria-hidden="true" {...stylex.props(s.scale)}>
                  None
                  {SHARES.map(level => (
                    <span
                      key={level}
                      style={{backgroundColor: \`color-mix(in srgb, var(--hs-flame-1) \${level}%, var(--hs-empty))\`}}
                      {...stylex.props(s.scaleDot)}
                    />
                  ))}
                  All
                </span>
              )}
            </div>
          </section>

          <div {...stylex.props(s.section, s.pair)}>
            <section>
              <h2 {...stylex.props(s.h2)} style={{marginBlockEnd: 10}}>Best runs</h2>
              {record.runs.length === 0 && <span {...stylex.props(s.sub)}>Your first check-in starts a run.</span>}
              {record.runs.map(run => {
                const isNow = run.length === record.current && run.end >= TODAY - 7 && run === record.runs.find(item => item.end >= TODAY - 7);
                return (
                  <div key={run.start} {...stylex.props(s.run)}>
                    <span {...stylex.props(s.runTrack)}>
                      <span style={{width: \`\${(run.length / record.longest) * 58}%\`}} {...stylex.props(s.runBar, isNow && s.runNow)} />
                      <span {...stylex.props(s.sub)} style={{whiteSpace: 'nowrap'}}>
                        {isNow ? \`Since \${shortDate(run.start)}\` : \`\${shortDate(run.start)} to \${shortDate(run.end)}\`}
                      </span>
                    </span>
                    <span {...stylex.props(s.runNum)}>{units(run.length, record.unit)}</span>
                  </div>
                );
              })}
            </section>
            <section>
              <h2 {...stylex.props(s.h2)} style={{marginBlockEnd: 14}}>
                {record.rate === 0 ? 'By weekday' : \`\${WEEKDAY_NAMES[best]} is your best day\`}
              </h2>
              <div {...stylex.props(s.bars)}>
                {record.weekdays.map((rate, index) => (
                  <span key={WEEKDAYS[index]} {...stylex.props(s.barCol, index === best && rate > 0 && s.strong)}>
                    <span {...stylex.props(s.barTrack)}>
                      <span style={{height: \`\${rate * 100}%\`}} {...stylex.props(s.barFill, index === best && s.barBest)} />
                    </span>
                    {WEEKDAYS[index]}
                    <span {...stylex.props(s.num)}>{Math.round(rate * 100)}%</span>
                  </span>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={isWide ? 404 : 348} padding={0} isScrollable={false} label="Today">
              {rail}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label={selected?.name ?? 'Habits'} isScrollable={false}>
            {isPhone && !isOpen ? rail : detail(selected)}
          </LayoutContent>
        }
      />
      <Dialog isOpen={isAdding} onOpenChange={setIsAdding} width={440} purpose="form">
        <DialogHeader title="New habit" onOpenChange={setIsAdding} />
        <form
          onSubmit={event => {
            event.preventDefault();
            if (draft.name.trim()) addHabit();
          }}
          {...stylex.props(s.form)}>
          <TextInput
            label="What will you do?"
            placeholder="Stretch for five minutes"
            size="lg"
            hasAutoFocus
            value={draft.name}
            onChange={name => setDraft(old => ({...old, name}))}
          />
          <TextInput
            label="When?"
            isOptional
            placeholder="After I brush my teeth"
            size="lg"
            value={draft.cue}
            onChange={cue => setDraft(old => ({...old, cue}))}
          />
          <div>
            <span {...stylex.props(s.label)}>How often?</span>
            <SegmentedControl
              label="How often?"
              layout="fill"
              value={draft.target}
              onChange={target => setDraft(old => ({...old, target}))}>
              <SegmentedControlItem value="7" label="Every day" />
              <SegmentedControlItem value="5" label="5 a week" />
              <SegmentedControlItem value="3" label="3 a week" />
              <SegmentedControlItem value="1" label="Weekly" />
            </SegmentedControl>
          </div>
          <div>
            <span {...stylex.props(s.label)}>Color</span>
            <div role="radiogroup" aria-label="Color" {...stylex.props(s.swatches)}>
              {TONES.map(tone => (
                <button
                  key={tone}
                  type="button"
                  role="radio"
                  aria-checked={draft.tone === tone}
                  aria-label={TONE_NAMES[tone]}
                  onClick={() => setDraft(old => ({...old, tone}))}
                  style={toneVars(tone)}
                  {...stylex.props(s.swatch)}>
                  {draft.tone === tone && <Icon icon={CheckIcon} size="sm" color="inherit" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
          <div {...stylex.props(s.formFoot)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsAdding(false)} />
            <Button label="Add habit" type="submit" variant="primary" isDisabled={!draft.name.trim()} />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
`;export{e as default};