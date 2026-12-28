var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Time & Attendance — a supervisor checks one week of hourly shifts, clears up
 * the odd ones, and approves them before payroll closes. Shown for the
 * Oakland warehouse at Kestrel Labs.
 *
 * Frame: LayoutHeader (mark, week switcher, payroll deadline) | LayoutContent:
 * one row for each person with seven drawn shifts and a total against 40
 * hours, and a pinned approve bar | LayoutPanel end 372: one person’s week,
 * the fix each odd day needs, and their pay.
 *
 * Shifts are drawn to scale from 5 AM to 11 PM, so a late start or a missing
 * clock-out shows before anyone reads a number. Fixing a day redraws the
 * shift, the total, the overtime, and the pay.
 *
 * Responsive contract:
 * - >=1200px: the week and one person together.
 * - 760 to 1199px: the person opens over the week from the end.
 * - <1080px: shifts drop their printed times and keep the drawing.
 * - <760px: shifts sit under each name, and a person fills the
 *   screen with a back button.
 *
 * Container policy: one table and one panel. Only an unresolved day gets a
 * filled area.
 *
 * Fixture policy: a fixed Monday, July 6, 2026, and minutes since midnight.
 * No clocks or randomness.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LockIcon,
  MinusIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';

// ============= TIME =============

const at = (hour: number, minute = 0) => hour * 60 + minute;
const OPEN = at(5);
const CLOSE = at(23);
const placeOf = (time: number) => ((time - OPEN) / (CLOSE - OPEN)) * 100;

function clock(time: number, hasPeriod = true): string {
  const hour = Math.floor(time / 60);
  const text = \`\${((hour + 11) % 12) + 1}:\${String(time % 60).padStart(2, '0')}\`;
  return hasPeriod ? \`\${text} \${hour < 12 ? 'AM' : 'PM'}\` : text;
}
const hoursText = (minutes: number) => (Math.round(minutes / 6) / 10).toFixed(1);
const money = (value: number) => value.toLocaleString('en-US', {style: 'currency', currency: 'USD'});
const FULL_WEEK = 40 * 60;
/** The meter runs to 52 hours, so the 40-hour mark sits at ten thirteenths. */
const SCALE_WEEK = 52 * 60;
const MARK_40 = '76.923%';
const isOver = (extra: number) => extra >= 3;

// ============= SHIFTS =============

interface Shift {
  start: number;
  /** Missing when someone forgot to clock out. */
  end: number | null;
  /** When the half-hour lunch began. */
  lunch: number;
}
type Issue =
  | {kind: 'missing'; day: number; text: string; guess: number}
  | {kind: 'edited'; day: number; text: string; note: string; before: number}
  | {kind: 'place'; day: number; text: string};
interface Worker {
  id: string;
  name: string;
  job: string;
  rate: number;
  week: Array<Shift | null>;
  issues: Issue[];
}

const shift = (start: number, end: number | null, lunch = at(12)): Shift => ({start, end, lunch});
const off = null;
const early = (start = 0, end = 0) => shift(at(6) + start, at(14, 30) + end, at(10));
const day = (start = 0, end = 0) => shift(at(8) + start, at(16, 30) + end);
const late = (start = 0, end = 0) => shift(at(13) + start, at(21, 30) + end, at(17));

const THIS_WEEK: Worker[] = [
  {
    id: 'rosa',
    name: 'Rosa Delgado',
    job: 'Shift lead',
    rate: 29,
    week: [day(-2, 4), day(1, 0), shift(at(7, 58), null), day(0, 6), day(-4, 45), off, off],
    issues: [
      {kind: 'missing', day: 2, text: 'Rosa clocked in at 7:58 AM and never clocked out. Her badge left the building at 4:34 PM.', guess: at(16, 34)},
    ],
  },
  {
    id: 'luis',
    name: 'Luis Ortega',
    job: 'Forklift driver',
    rate: 26.5,
    week: [early(-3, 60), early(0, 75), early(2, 48), early(-1, 110), early(0, 62), early(30, -120), off],
    issues: [
      {kind: 'edited', day: 3, text: 'Luis changed his end time from 2:32 PM to 4:20 PM.', note: 'Truck 14 came in late and I stayed to unload it.', before: at(14, 32)},
    ],
  },
  {
    id: 'mei',
    name: 'Mei Tanaka',
    job: 'Packer',
    rate: 22,
    week: [late(0, 0), late(-5, -3), late(3, 0), off, late(0, -4), late(-2, 0), off],
    issues: [{kind: 'place', day: 1, text: 'Mei clocked in 0.6 miles from the warehouse. She usually clocks in at the door.'}],
  },
  {
    id: 'dev',
    name: 'Dev Malhotra',
    job: 'Receiver',
    rate: 23.5,
    week: [day(0, 2), day(-1, 0), day(2, 32), day(0, 20), day(-3, 25), off, off],
    issues: [],
  },
  {
    id: 'kim',
    name: 'Kim Novak',
    job: 'Packer',
    rate: 22,
    week: [early(0, 0), early(1, 0), early(-2, 0), early(0, 0), early(2, 0), off, off],
    issues: [],
  },
  {
    id: 'andre',
    name: 'Andre Walker',
    job: 'Forklift driver',
    rate: 26.5,
    week: [off, off, late(0, 0), late(-4, 8), late(0, 0), late(0, 0), late(1, -60)],
    issues: [],
  },
  {
    id: 'fatima',
    name: 'Fatima Zahra',
    job: 'Inventory',
    rate: 24,
    week: [day(30, 30), day(28, 30), off, day(30, 34), day(30, 30), off, off],
    issues: [],
  },
  {
    id: 'owen',
    name: 'Owen Gallagher',
    job: 'Packer',
    rate: 22,
    week: [off, late(0, 0), late(2, 0), late(0, 5), off, late(0, 0), late(0, -30)],
    issues: [],
  },
];

/** Last week is closed: same people, no open questions. */
const LAST_WEEK: Worker[] = THIS_WEEK.map((worker, index) => ({
  ...worker,
  week: worker.week.map((item, i) =>
    item ? {...item, start: item.start - ((index + i) % 4), end: (item.end ?? at(16, 30)) - (i === 3 ? 25 : 10)} : null,
  ),
  issues: [],
}));

type WeekId = 'last' | 'this';
const WEEKS: Record<WeekId, {title: string; dates: number[]}> = {
  last: {title: 'June 22 to 28', dates: [22, 23, 24, 25, 26, 27, 28]},
  this: {title: 'June 29 to July 5', dates: [29, 30, 1, 2, 3, 4, 5]},
};
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const lengthOf = (item: Shift | null) => (item === null || item.end === null ? 0 : item.end - item.start - 30);
const totalOf = (worker: Worker) => worker.week.reduce((sum, item) => sum + lengthOf(item), 0);
function payOf(worker: Worker) {
  const total = totalOf(worker);
  const regular = Math.min(total, FULL_WEEK);
  const extra = Math.max(0, total - FULL_WEEK);
  return {
    total,
    extra,
    regularPay: (regular / 60) * worker.rate,
    extraPay: (extra / 60) * worker.rate * 1.5,
  };
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const TIGHT = '@media (max-width: 1079px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#4F5710, #D6DE86)',
  '--color-text-accent': 'light-dark(#4F5710, #D6DE86)',
  '--color-icon-accent': 'light-dark(#4F5710, #D6DE86)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1E2104)',
  '--color-accent-muted': 'light-dark(rgba(79, 87, 16, 0.11), rgba(214, 222, 134, 0.14))',
  '--color-background-body': 'light-dark(#F6F6F0, #121310)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1B17)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1B17)',
  '--color-text-secondary': 'light-dark(#5F6156, #ABAD9F)',
  '--color-border': 'light-dark(#E5E5DB, #30312A)',
  '--color-border-emphasized': 'light-dark(#CBCBBE, #4C4D44)',
  '--color-neutral': 'light-dark(rgba(65, 68, 30, 0.075), rgba(240, 242, 220, 0.11))',
  '--color-overlay-hover': 'light-dark(rgba(65, 68, 30, 0.045), rgba(255, 255, 255, 0.05))',
  '--color-track': 'light-dark(#DCDCD0, #43443B)',
  '--ta-shift': 'light-dark(#B4BD62, #7D8538)',
  '--ta-over': 'light-dark(#E07A2F, #E38A48)',
  '--ta-over-text': 'light-dark(#9A4705, #FFB57A)',
  '--ta-odd': 'light-dark(#B0261F, #FF9E92)',
  '--ta-odd-fill': 'light-dark(#DC6A5E, #C4594D)',
  '--ta-odd-wash': 'light-dark(#FBE8E4, #3B201C)',
  '--ta-ok': 'light-dark(#1D6B45, #86D7AC)',
} as CSSProperties;

const GRID = '188px repeat(7, minmax(0, 1fr)) 176px';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  mark: {width: 32, height: 32, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  odd: {color: 'var(--ta-odd)', fontWeight: 600},
  over: {color: 'var(--ta-over-text)', fontWeight: 600},
  ok: {color: 'var(--ta-ok)', fontWeight: 600},
  week: {display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0},
  weekName: {
    minWidth: {default: 148, [PHONE]: 0},
    textAlign: 'center',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },

  // ---- table ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--color-background-surface)'},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  table: {paddingInline: {default: 14, [PHONE]: 6}, paddingBlockEnd: 16},
  headRow: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 3,
    display: {default: 'grid', [PHONE]: 'none'},
    gridTemplateColumns: GRID,
    columnGap: 8,
    alignItems: 'end',
    paddingInline: 10,
    paddingBlockStart: 14,
    paddingBlockEnd: 8,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  headDate: {
    display: 'block',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: {default: GRID, [PHONE]: 'repeat(7, minmax(0, 1fr))'},
    columnGap: {default: 8, [PHONE]: 4},
    rowGap: {default: 0, [PHONE]: 10},
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 76,
    paddingInline: 10,
    paddingBlock: {default: 8, [PHONE]: 14},
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  who: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    columnGap: 12,
    alignItems: 'center',
    gridColumn: {default: 'auto', [PHONE]: '1 / span 4'},
  },
  name: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},

  // ---- shift ----
  cell: {display: 'block', gridRow: {default: 'auto', [PHONE]: '2'}},
  lane: {
    position: 'relative',
    display: 'block',
    height: 18,
    borderRadius: 5,
    backgroundColor: 'var(--color-neutral)',
    overflow: 'hidden',
  },
  laneOff: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  block: {
    position: 'absolute',
    insetBlock: 0,
    borderRadius: 4,
    backgroundColor: 'var(--ta-shift)',
    transitionProperty: 'width, inset-inline-start',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  blockOdd: {backgroundColor: 'var(--ta-odd-fill)'},
  open: {
    position: 'absolute',
    insetBlock: 0,
    backgroundImage: 'repeating-linear-gradient(115deg, var(--ta-odd-fill) 0 4px, transparent 4px 8px)',
  },
  times: {
    display: {default: 'block', [TIGHT]: 'none'},
    marginBlockStart: 4,
    fontSize: 13,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    letterSpacing: '-0.01em',
  },

  // ---- total ----
  total: {
    display: 'block',
    gridColumn: {default: 'auto', [PHONE]: '5 / -1'},
    gridRow: {default: 'auto', [PHONE]: '1'},
    paddingInlineStart: {default: 14, [PHONE]: 0},
  },
  totalTop: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 6,
    fontSize: 13,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
  },
  totalHours: {fontSize: 17, fontWeight: 650, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  meter: {position: 'relative', display: 'block', height: 8, marginBlockStart: 5},
  meterRail: {position: 'absolute', inset: 0, borderRadius: 4, overflow: 'hidden', backgroundColor: 'var(--color-neutral)'},
  meterFill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    backgroundColor: 'var(--ta-shift)',
    transitionProperty: 'width',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  meterOver: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: MARK_40,
    backgroundColor: 'var(--ta-over)',
    transitionProperty: 'width',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  meterTick: {
    position: 'absolute',
    insetInlineStart: \`calc(\${MARK_40} - 1px)\`,
    insetBlock: -3,
    width: 2,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-primary)',
  },
  sums: {
    display: {default: 'grid', [PHONE]: 'none'},
    gridTemplateColumns: GRID,
    columnGap: 8,
    paddingInline: 10,
    paddingBlock: 12,
    marginBlockStart: 4,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- bars ----
  foot: {
    flexShrink: 0,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    boxSizing: 'border-box',
    minHeight: 61,
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  footNote: {display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- person ----
  side: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  sideBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    scrollbarWidth: 'thin',
    paddingInline: {default: 22, [PHONE]: 16},
    paddingBlock: {default: 22, [PHONE]: 14},
  },
  sideTop: {display: 'flex', alignItems: 'center', gap: 14},
  sideName: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.012em'},
  big: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBlockStart: 18,
    fontSize: 15,
    lineHeight: '22px',
  },
  bigNumber: {fontSize: 30, lineHeight: '36px', fontWeight: 650, letterSpacing: '-0.022em', fontVariantNumeric: 'tabular-nums'},
  marks: {position: 'relative', height: 18, marginBlockStart: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  days: {listStyle: 'none', margin: 0, marginBlockStart: 14, padding: 0},
  dayRow: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'baseline',
    paddingBlock: 7,
    fontSize: 15,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  dayName: {fontWeight: 600},
  quiet: {color: 'var(--color-text-secondary)'},
  fix: {
    marginBlockStart: 2,
    marginBlockEnd: 8,
    paddingBlock: 14,
    paddingInline: 16,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--ta-odd-wash)',
    fontSize: 15,
    lineHeight: '22px',
  },
  fixText: {margin: 0, textWrap: 'pretty'},
  fixNote: {margin: 0, marginBlockStart: 4, fontWeight: 600, textWrap: 'pretty'},
  fixRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockStart: 12},
  picker: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 32,
    borderRadius: 16,
    backgroundColor: 'var(--color-background-surface)',
  },
  pickerButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  pickerTime: {minWidth: 68, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  pay: {
    margin: 0,
    marginBlockStart: 12,
    paddingBlockStart: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  payRow: {display: 'flex', justifyContent: 'space-between', gap: 12, paddingBlock: 5, fontSize: 15, lineHeight: '22px'},
  payValue: {margin: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="32" height="32" rx="9.500" fill="var(--color-accent)" />
      <path d="M6 9.500h20M6 16h20M6 22.500h20" stroke="var(--color-on-accent)" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
      <path d="M9 9.500h9M13 16h9" stroke="var(--color-on-accent)" strokeWidth="4" strokeLinecap="round" />
      <path d="M7 22.500h9" stroke="light-dark(#FFB57A, #B5520A)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function ShiftLane({item, isOdd}: {item: Shift | null; isOdd: boolean}) {
  if (item === null) return <span {...stylex.props(s.lane, s.laneOff)} />;
  const from = placeOf(item.start);
  const lunch = placeOf(item.lunch);
  const back = placeOf(item.lunch + 30);
  return (
    <span {...stylex.props(s.lane)}>
      <span
        style={{insetInlineStart: \`\${from}%\`, width: \`\${lunch - from}%\`}}
        {...stylex.props(s.block, isOdd && s.blockOdd)}
      />
      {item.end === null ? (
        <span style={{insetInlineStart: \`\${back}%\`, insetInlineEnd: 0}} {...stylex.props(s.open)} />
      ) : (
        <span
          style={{insetInlineStart: \`\${back}%\`, width: \`\${Math.max(0, placeOf(item.end) - back)}%\`}}
          {...stylex.props(s.block, isOdd && s.blockOdd)}
        />
      )}
    </span>
  );
}

function Meter({minutes}: {minutes: number}) {
  const extra = Math.max(0, minutes - FULL_WEEK);
  return (
    <span aria-hidden="true" {...stylex.props(s.meter)}>
      <span {...stylex.props(s.meterRail)}>
        <span
          style={{width: \`\${(Math.min(minutes, FULL_WEEK) / SCALE_WEEK) * 100}%\`}}
          {...stylex.props(s.meterFill)}
        />
        <span style={{width: \`\${(extra / SCALE_WEEK) * 100}%\`}} {...stylex.props(s.meterOver)} />
      </span>
      <span {...stylex.props(s.meterTick)} />
    </span>
  );
}

type Status = 'odd' | 'ready' | 'approved' | 'returned';
const ISSUE_WORD: Record<Issue['kind'], string> = {
  missing: 'No clock-out',
  edited: 'Changed time',
  place: 'Odd location',
};

function Fix({
  issue,
  onResolve,
}: {
  issue: Issue;
  onResolve: (end?: number) => void;
}) {
  const [time, setTime] = useState(issue.kind === 'missing' ? issue.guess : 0);
  return (
    <div {...stylex.props(s.fix)}>
      <p {...stylex.props(s.fixText)}>{issue.text}</p>
      {issue.kind === 'edited' && <p {...stylex.props(s.fixNote)}>“{issue.note}”</p>}
      <div {...stylex.props(s.fixRow)}>
        {issue.kind === 'missing' && (
          <>
            <span role="group" aria-label="Clock-out time" {...stylex.props(s.picker)}>
              <button
                type="button"
                aria-label="Five minutes earlier"
                onClick={() => setTime(time - 5)}
                {...stylex.props(s.pickerButton)}>
                <Icon icon={MinusIcon} size="sm" color="inherit" />
              </button>
              <span aria-live="polite" {...stylex.props(s.pickerTime)}>
                {clock(time)}
              </span>
              <button
                type="button"
                aria-label="Five minutes later"
                onClick={() => setTime(Math.min(CLOSE, time + 5))}
                {...stylex.props(s.pickerButton)}>
                <Icon icon={PlusIcon} size="sm" color="inherit" />
              </button>
            </span>
            <Button label="Save time" variant="primary" onClick={() => onResolve(time)} />
          </>
        )}
        {issue.kind === 'edited' && (
          <>
            <Button label="Keep it" variant="primary" onClick={() => onResolve()} />
            <Button label={\`Go back to \${clock(issue.before)}\`} variant="ghost" onClick={() => onResolve(issue.before)} />
          </>
        )}
        {issue.kind === 'place' && <Button label="That’s fine" variant="primary" onClick={() => onResolve()} />}
      </div>
    </div>
  );
}

function PersonWeek({
  worker,
  status,
  isClosed,
  onResolve,
  onStatus,
  lead,
}: {
  worker: Worker;
  status: Status;
  isClosed: boolean;
  onResolve: (issue: Issue, end?: number) => void;
  onStatus: (status: 'approved' | 'returned' | null) => void;
  lead?: ReactNode;
}) {
  const pay = payOf(worker);
  const first = worker.name.split(' ')[0];
  return (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideBody)}>
        {lead}
        <div {...stylex.props(s.sideTop)}>
          <Avatar name={worker.name} size={48} />
          <div>
            <h2 {...stylex.props(s.sideName)}>{worker.name}</h2>
            <span {...stylex.props(s.sub)}>
              {worker.job}, {money(worker.rate)} an hour
            </span>
          </div>
        </div>

        <div aria-live="polite" {...stylex.props(s.big)}>
          <span>
            <span {...stylex.props(s.bigNumber)}>{hoursText(pay.total)}</span> hours
          </span>
          {isOver(pay.extra) ? (
            <span {...stylex.props(s.over)}>{hoursText(pay.extra)} overtime</span>
          ) : (
            <span {...stylex.props(s.quiet)}>No overtime</span>
          )}
        </div>
        <Meter minutes={pay.total} />
        <div aria-hidden="true" {...stylex.props(s.marks)}>
          <span style={{position: 'absolute', insetInlineStart: MARK_40, transform: 'translateX(-50%)'}}>40</span>
        </div>

        <ul {...stylex.props(s.days)}>
          {worker.week.map((item, index) => {
            const issue = worker.issues.find(entry => entry.day === index);
            return (
              <li key={DAY_NAMES[index]}>
                <div {...stylex.props(s.dayRow, item === null && s.quiet)}>
                  <span {...stylex.props(item !== null && s.dayName)}>{DAY_NAMES[index]}</span>
                  {item === null ? (
                    <span>Off</span>
                  ) : (
                    <span>
                      {clock(item.start)} to {item.end === null ? <span {...stylex.props(s.odd)}>?</span> : clock(item.end)}
                    </span>
                  )}
                  <span>{item === null ? '' : item.end === null ? '' : hoursText(lengthOf(item))}</span>
                </div>
                {issue && <Fix issue={issue} onResolve={end => onResolve(issue, end)} />}
              </li>
            );
          })}
        </ul>

        <dl {...stylex.props(s.pay)}>
          <div {...stylex.props(s.payRow)}>
            <dt {...stylex.props(s.quiet)}>Regular</dt>
            <dd {...stylex.props(s.payValue)}>{money(pay.regularPay)}</dd>
          </div>
          {pay.extra > 0 && (
            <div {...stylex.props(s.payRow)}>
              <dt {...stylex.props(s.quiet)}>Overtime, one and a half times</dt>
              <dd {...stylex.props(s.payValue)}>{money(pay.extraPay)}</dd>
            </div>
          )}
          <div {...stylex.props(s.payRow)}>
            <dt>Week, before tax</dt>
            <dd {...stylex.props(s.payValue)}>{money(pay.regularPay + pay.extraPay)}</dd>
          </div>
        </dl>
      </div>
      {!isClosed && (
        <div {...stylex.props(s.foot)}>
          {status === 'approved' || status === 'returned' ? (
            <>
              <span role="status" {...stylex.props(s.footNote, status === 'approved' && s.ok)}>
                <Icon icon={CheckIcon} size="sm" color="inherit" />
                {status === 'approved' ? 'Approved' : \`Sent back to \${first}\`}
              </span>
              <Button label="Undo" onClick={() => onStatus(null)} />
            </>
          ) : (
            <>
              <Button label={\`Ask \${first}\`} variant="ghost" onClick={() => onStatus('returned')} />
              <Button
                label={status === 'odd' ? 'Fix the open day first' : 'Approve this week'}
                variant="primary"
                isDisabled={status === 'odd'}
                onClick={() => onStatus('approved')}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function HrTimeAttendance() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const hasPanel = useMediaQuery('(min-width: 1200px)');
  const [weekId, setWeekId] = useState<WeekId>('this');
  const [current, setCurrent] = useState(THIS_WEEK);
  const [marks, setMarks] = useState<Record<string, 'approved' | 'returned'>>({});
  const [selectedId, setSelectedId] = useState('rosa');
  const [isOpen, setIsOpen] = useState(false);

  const isClosed = weekId === 'last';
  const workers = isClosed ? LAST_WEEK : current;
  const statusOf = (worker: Worker): Status => {
    if (isClosed) return 'approved';
    return marks[worker.id] ?? (worker.issues.length > 0 ? 'odd' : 'ready');
  };
  const selected = workers.find(worker => worker.id === selectedId) ?? workers[0];
  const ready = workers.filter(worker => statusOf(worker) === 'ready');
  const odd = workers.filter(worker => statusOf(worker) === 'odd').length;
  const done = workers.filter(worker => statusOf(worker) === 'approved').length;
  const total = workers.reduce((sum, worker) => sum + totalOf(worker), 0);
  const extra = workers.reduce((sum, worker) => sum + payOf(worker).extra, 0);

  const setStatus = (id: string, status: 'approved' | 'returned' | null) =>
    setMarks(map => {
      const next = {...map};
      if (status === null) delete next[id];
      else next[id] = status;
      return next;
    });
  const resolve = (id: string, issue: Issue, end?: number) =>
    setCurrent(list =>
      list.map(worker =>
        worker.id === id
          ? {
              ...worker,
              issues: worker.issues.filter(item => item !== issue),
              week: worker.week.map((item, index) =>
                item && index === issue.day && end !== undefined ? {...item, end} : item,
              ),
            }
          : worker,
      ),
    );
  const pick = (id: string) => {
    setSelectedId(id);
    setIsOpen(true);
  };

  const person = (lead?: ReactNode) => (
    <PersonWeek
      key={\`\${weekId}-\${selected.id}\`}
      worker={selected}
      status={statusOf(selected)}
      isClosed={isClosed}
      onResolve={(issue, end) => resolve(selected.id, issue, end)}
      onStatus={status => setStatus(selected.id, status)}
      lead={lead}
    />
  );

  const statusText = (worker: Worker) => {
    const status = statusOf(worker);
    if (status === 'odd') return <span {...stylex.props(s.sub, s.odd)}>{ISSUE_WORD[worker.issues[0].kind]}</span>;
    if (status === 'approved') return <span {...stylex.props(s.sub, s.ok)}>Approved</span>;
    if (status === 'returned') return <span {...stylex.props(s.sub)}>Waiting for an answer</span>;
    return <span {...stylex.props(s.sub)}>{worker.job}</span>;
  };

  const table = (
    <div {...stylex.props(s.main)}>
      <div {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.table)}>
          <div aria-hidden="true" {...stylex.props(s.headRow)}>
            <span>5 AM to 11 PM each day</span>
            {DAY_NAMES.map((name, index) => (
              <span key={name}>
                {name}
                <span {...stylex.props(s.headDate)}>{WEEKS[weekId].dates[index]}</span>
              </span>
            ))}
            <span style={{paddingInlineStart: 14}}>Hours, out of 40</span>
          </div>
          {workers.map(worker => {
            const pay = payOf(worker);
            const isOn = hasPanel && worker.id === selected.id;
            return (
              <button
                key={worker.id}
                type="button"
                aria-pressed={isOn}
                aria-label={\`\${worker.name}, \${hoursText(pay.total)} hours\${isOver(pay.extra) ? \`, \${hoursText(pay.extra)} overtime\` : ''}\${statusOf(worker) === 'odd' ? \`, \${ISSUE_WORD[worker.issues[0].kind].toLowerCase()}\` : ''}\`}
                onClick={() => pick(worker.id)}
                {...stylex.props(s.row, isOn && s.rowOn)}>
                <span {...stylex.props(s.who)}>
                  <Avatar name={worker.name} size={36} />
                  <span style={{minWidth: 0}}>
                    <span {...stylex.props(s.name)}>{worker.name}</span>
                    {statusText(worker)}
                  </span>
                </span>
                {worker.week.map((item, index) => {
                  const isOdd = worker.issues.some(issue => issue.day === index) && statusOf(worker) !== 'approved';
                  return (
                    <span key={DAY_NAMES[index]} {...stylex.props(s.cell)}>
                      <ShiftLane item={item} isOdd={isOdd} />
                      <span {...stylex.props(s.times, isOdd && s.odd)}>
                        {item === null
                          ? 'Off'
                          : \`\${clock(item.start, false)}–\${item.end === null ? '?' : clock(item.end, false)}\`}
                      </span>
                    </span>
                  );
                })}
                <span {...stylex.props(s.total)}>
                  <span {...stylex.props(s.totalTop)}>
                    <span {...stylex.props(s.totalHours)}>{hoursText(pay.total)}</span>
                    {isOver(pay.extra) && <span {...stylex.props(s.over)}>+{hoursText(pay.extra)} over</span>}
                  </span>
                  <Meter minutes={pay.total} />
                </span>
              </button>
            );
          })}
          <div {...stylex.props(s.sums)}>
            <span>Everyone</span>
            {DAY_NAMES.map((name, index) => (
              <span key={name}>
                {hoursText(workers.reduce((sum, worker) => sum + lengthOf(worker.week[index]), 0))}
              </span>
            ))}
            <span style={{paddingInlineStart: 14}}>
              <span {...stylex.props(s.totalHours)}>{hoursText(total)}</span>
              {extra > 0 && <span {...stylex.props(s.over)}> {hoursText(extra)} overtime</span>}
            </span>
          </div>
        </div>
      </div>
      <div {...stylex.props(s.foot)}>
        {isClosed ? (
          <span {...stylex.props(s.footNote)}>
            <Icon icon={LockIcon} size="sm" color="inherit" />
            This week is closed. Everyone was paid on July 2.
          </span>
        ) : (
          <>
            <span aria-live="polite" {...stylex.props(s.footNote)}>
              {done === workers.length ? (
                <span {...stylex.props(s.ok)}>All eight weeks are approved and on their way to payroll</span>
              ) : (
                <span>
                  {ready.length} ready
                  {odd > 0 && (
                    <>
                      , <span {...stylex.props(s.odd)}>{odd} to fix</span>
                    </>
                  )}
                  {done > 0 && \`, \${done} approved\`}
                </span>
              )}
            </span>
            <Button
              label={ready.length === 0 ? 'Nothing to approve' : \`Approve \${ready.length} ready\`}
              variant="primary"
              size="lg"
              isDisabled={ready.length === 0}
              onClick={() =>
                setMarks(map => ({...map, ...Object.fromEntries(ready.map(worker => [worker.id, 'approved' as const]))}))
              }
            />
          </>
        )}
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  {isPhone ? 'Timesheets' : 'Warehouse timesheets'}
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {isClosed ? 'Closed' : isPhone ? 'Due today, 5 PM' : 'Payroll closes today at 5:00 PM'}
                </span>
              </div>
              <div {...stylex.props(s.week)}>
                <IconButton
                  label="Week before"
                  variant="ghost"
                  icon={<Icon icon={ChevronLeftIcon} size="sm" />}
                  isDisabled={isClosed}
                  onClick={() => setWeekId('last')}
                />
                <span aria-live="polite" {...stylex.props(s.weekName)}>
                  {WEEKS[weekId].title}
                </span>
                <IconButton
                  label="Week after"
                  variant="ghost"
                  icon={<Icon icon={ChevronRightIcon} size="sm" />}
                  isDisabled={!isClosed}
                  onClick={() => setWeekId('this')}
                />
              </div>
            </div>
          </LayoutHeader>
        }
        end={
          hasPanel ? (
            <LayoutPanel
              hasDivider
              width={372}
              padding={0}
              isScrollable={false}
              role="complementary"
              label={selected.name}>
              {person()}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Timesheets" isScrollable={false}>
            {isPhone && isOpen
              ? person(
                  <div style={{marginBlockEnd: 10, marginInlineStart: -10}}>
                    <Button
                      label="Everyone"
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                      onClick={() => setIsOpen(false)}
                    />
                  </div>,
                )
              : table}
          </LayoutContent>
        }
      />
      {!hasPanel && !isPhone && (
        <Drawer isOpen={isOpen} onOpenChange={setIsOpen} side="end" width={400} padding={0} label={selected.name}>
          {person(
            <div style={{display: 'flex', justifyContent: 'flex-end', marginBlockStart: -8, marginInlineEnd: -10}}>
              <IconButton
                label="Close"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => setIsOpen(false)}
              />
            </div>,
          )}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};