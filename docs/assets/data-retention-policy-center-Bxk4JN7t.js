var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Retention Policy Center: how long each kind of record is kept, and what the
 * next deletion will remove.
 *
 * Frame: LayoutHeader (mark, view, next deletion) | LayoutContent: every kind
 * of record as a bar on one time axis, from 30 days to 10 years | LayoutPanel
 * end 480: the chosen record by age, with the limit as a line through it.
 *
 * Moving the limit shows its price before it is saved: records past the line
 * turn red and are counted, records under a legal hold stay hatched and are
 * counted apart. The bar on the axis follows. Tax and labor law set a shortest
 * time that can't be saved below. Holds are released from their own view, and
 * the dialog says how many records that sets free.
 *
 * Responsive contract:
 * - >=1100px: axis and record side by side.
 * - <1100px: the axis fills the page, a record opens in an end Drawer.
 * - <=640px: names sit above their bars and only three ticks are named.
 *
 * Container policy: rows with hairlines, no cards.
 *
 * Color policy: tokens plus one plum for "kept". Red means it will be deleted,
 * and hatching always means held.
 *
 * Fixture policy: fixed on October 14, 2026. Counts are summed from the ages.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {LockIcon, PauseIcon, PlayIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= RECORDS =============

type RecordId =
  | 'recordings'
  | 'chats'
  | 'accounts'
  | 'invoices'
  | 'payroll'
  | 'applicants'
  | 'email'
  | 'logins'
  | 'video'
  | 'crashes';

interface RecordKind {
  id: RecordId;
  name: string;
  group: 'Customers' | 'Staff' | 'Systems';
  where: string;
  why: string;
  /** Limits that can be chosen, in days. A month is 30 days. */
  stops: number[];
  limit: number;
  law?: {days: number; reason: string};
  /** Days covered by one bar of the age chart. */
  step: number;
  bars: number;
  /** Records in the newest bar. */
  newest: number;
  /** Kilobytes per record. */
  size: number;
}

const RECORDS: RecordKind[] = [
  {
    id: 'recordings',
    name: 'Call recordings',
    group: 'Customers',
    where: 'Phone system',
    why: 'Coaching and disputes. Most disputes arrive within six weeks.',
    stops: [30, 60, 90, 120, 180],
    limit: 90,
    step: 5,
    bars: 48,
    newest: 5900,
    size: 4100,
  },
  {
    id: 'chats',
    name: 'Support chats',
    group: 'Customers',
    where: 'Help desk',
    why: 'Agents look back about a year when a customer returns.',
    stops: [180, 360, 540, 720, 1080, 1440],
    limit: 720,
    step: 30,
    bars: 54,
    newest: 21400,
    size: 46,
  },
  {
    id: 'accounts',
    name: 'Closed accounts',
    group: 'Customers',
    where: 'Customer database',
    why: 'Time for someone to change their mind and come back.',
    stops: [30, 60, 90],
    limit: 30,
    step: 3,
    bars: 36,
    newest: 310,
    size: 180,
  },
  {
    id: 'invoices',
    name: 'Invoices',
    group: 'Customers',
    where: 'Billing',
    why: 'Needed for tax audits.',
    stops: [1800, 2520, 3600],
    limit: 2520,
    law: {days: 2520, reason: 'Tax law asks for at least 7 years.'},
    step: 90,
    bars: 42,
    newest: 38200,
    size: 85,
  },
  {
    id: 'payroll',
    name: 'Payroll',
    group: 'Staff',
    where: 'Payroll provider',
    why: 'Kept one year longer than labor law asks for.',
    stops: [1800, 2160, 2520, 3600],
    limit: 2520,
    law: {days: 2160, reason: 'Labor law asks for at least 6 years.'},
    step: 90,
    bars: 42,
    newest: 2900,
    size: 60,
  },
  {
    id: 'applicants',
    name: 'Job applicants',
    group: 'Staff',
    where: 'Hiring tool',
    why: 'So recruiters can get back to people from last year.',
    stops: [180, 360, 540, 720],
    limit: 360,
    step: 30,
    bars: 30,
    newest: 640,
    size: 720,
  },
  {
    id: 'email',
    name: 'Staff email',
    group: 'Staff',
    where: 'Mail archive',
    why: 'Covers most contract questions.',
    stops: [360, 720, 1080, 1800, 2520],
    limit: 1080,
    step: 60,
    bars: 48,
    newest: 184000,
    size: 92,
  },
  {
    id: 'logins',
    name: 'Login history',
    group: 'Systems',
    where: 'Identity logs',
    why: 'Security looks back one year after an incident.',
    stops: [90, 180, 360, 720],
    limit: 360,
    step: 15,
    bars: 48,
    newest: 96000,
    size: 1.4,
  },
  {
    id: 'video',
    name: 'Door camera video',
    group: 'Systems',
    where: 'Building cameras',
    why: 'Reviewed only after an incident.',
    stops: [30, 60, 90],
    limit: 30,
    step: 3,
    bars: 36,
    newest: 720,
    size: 64000,
  },
  {
    id: 'crashes',
    name: 'Crash reports',
    group: 'Systems',
    where: 'App telemetry',
    why: 'Two releases back is enough to find a bug.',
    stops: [30, 60, 90, 180],
    limit: 90,
    step: 5,
    bars: 48,
    newest: 7200,
    size: 310,
  },
];

const GROUPS = ['Customers', 'Staff', 'Systems'] as const;

interface Hold {
  id: string;
  name: string;
  note: string;
  since: string;
  /** Share of each kind of record the hold covers. */
  covers: Partial<Record<RecordId, number>>;
}

const HOLDS: Hold[] = [
  {
    id: 'northwind',
    name: 'Northwind contract dispute',
    note: 'Every message with a Northwind address.',
    since: 'March 3, 2025',
    covers: {chats: 0.12, email: 0.17},
  },
  {
    id: 'regulator',
    name: 'Payment regulator inquiry',
    note: 'Calls and invoices about refunds.',
    since: 'May 19, 2026',
    covers: {recordings: 0.21, invoices: 0.09},
  },
  {
    id: 'wages',
    name: 'Overtime claim',
    note: 'Warehouse staff in Tacoma.',
    since: 'August 7, 2026',
    covers: {payroll: 0.14},
  },
];

interface Policy {
  limit: number;
  holds: string[];
}
type Policies = Record<RecordId, Policy>;

const START = Object.fromEntries(
  RECORDS.map(record => [
    record.id,
    {limit: record.limit, holds: HOLDS.filter(hold => hold.covers[record.id]).map(hold => hold.id)},
  ]),
) as Policies;

function heldShare(record: RecordKind, holds: string[]): number {
  return Math.min(
    0.9,
    holds.reduce(
      (sum, id) => sum + (HOLDS.find(hold => hold.id === id)?.covers[record.id] ?? 0.08),
      0,
    ),
  );
}

interface AgeBar {
  age: number;
  free: number;
  held: number;
}

/**
 * Records by age. Past the limit in force, only what a hold ever covered is
 * left, plus the one bar that has just crossed the line.
 */
function agesOf(record: RecordKind, holds: string[]): AgeBar[] {
  const everHeld = heldShare(
    record,
    HOLDS.filter(hold => hold.covers[record.id]).map(hold => hold.id),
  );
  const nowHeld = heldShare(record, holds);
  return Array.from({length: record.bars}, (_, i) => {
    const age = i * record.step;
    const wave = Math.sin(i * 12.9 + record.name.length * 7.7) * 43758.5;
    const bump = wave - Math.floor(wave);
    const all = record.newest * (1 - (0.45 * i) / record.bars) * (0.84 + bump * 0.28);
    const isPast = age > record.limit;
    const left = isPast ? all * Math.max(everHeld, nowHeld) : all;
    const held = all * nowHeld;
    return {age, held, free: Math.max(0, left - held)};
  });
}

function outcome(record: RecordKind, policy: Policy, limit = policy.limit) {
  const bars = agesOf(record, policy.holds);
  const past = bars.filter(bar => bar.age >= limit);
  const sum = (list: AgeBar[], key: 'free' | 'held') =>
    Math.round(list.reduce((total, bar) => total + bar[key], 0) / 10) * 10;
  return {
    bars,
    deleted: sum(past, 'free'),
    held: sum(past, 'held'),
    total: sum(bars, 'free') + sum(bars, 'held'),
  };
}

// ============= WORDS =============

function span(days: number): string {
  if (days < 180) return \`\${days} days\`;
  if (days < 360) return \`\${days / 30} months\`;
  if (days === 540) return '18 months';
  return days === 360 ? '1 year' : \`\${days / 360} years\`;
}

function count(value: number): string {
  if (value >= 1e6) return \`\${(value / 1e6).toFixed(value >= 1e7 ? 0 : 1)} million\`;
  return value.toLocaleString('en-US');
}

function size(records: number, record: RecordKind): string {
  const gigabytes = (records * record.size) / 1e6;
  if (gigabytes >= 1000) return \`\${(gigabytes / 1000).toFixed(1)} TB\`;
  return gigabytes >= 10
    ? \`\${Math.round(gigabytes)} GB\`
    : gigabytes >= 0.1
      ? \`\${gigabytes.toFixed(1)} GB\`
      : \`\${Math.max(1, Math.round(gigabytes * 1000))} MB\`;
}

/** Share of the axis, which runs from 30 days to 10 years by ratio. */
function along(days: number): number {
  return 7 + (Math.log(Math.min(3600, days) / 30) / Math.log(120)) * 93;
}

const TICKS: {days: number; label: string; isMain?: boolean}[] = [
  {days: 30, label: '30 days', isMain: true},
  {days: 90, label: '90 days'},
  {days: 360, label: '1 year', isMain: true},
  {days: 1080, label: '3 years'},
  {days: 3600, label: '10 years', isMain: true},
];

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#7A2E62, #E8A3CF)',
  '--color-text-accent': 'light-dark(#7A2E62, #E8A3CF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35092A)',
  '--color-accent-muted': 'light-dark(#F9EEF5, #33202D)',
  '--color-background-body': 'light-dark(#FFFFFF, #151215)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151215)',
  '--color-text-secondary': 'light-dark(#645A62, #B2A7B0)',
  '--color-error': 'light-dark(#BE2433, #FF8D91)',
  '--rp-kept': 'light-dark(#C98AB6, #8E4F7A)',
  '--rp-kept-on': 'light-dark(#7A2E62, #D68CBC)',
  '--rp-on-bar': 'light-dark(#2C0823, #FFFFFF)',
  '--rp-on-kept': 'light-dark(#FFFFFF, #2C0823)',
  '--rp-held': 'light-dark(#7A2E62, #D68CBC)',
  '--rp-held-paper': 'light-dark(#F5E6F0, #3A2334)',
  '--rp-delete': 'light-dark(#D2374A, #F0737E)',
  '--rp-delete-word': 'light-dark(#BE2433, #FF9A9D)',
  '--rp-grid': 'light-dark(#ECE7EB, #2B262A)',
} as CSSProperties;

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const COLUMNS = '220px minmax(0, 1fr) 128px';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 20,
    rowGap: 10,
    minHeight: 32,
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  next: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    fontSize: 14,
    lineHeight: '20px',
    order: {default: 0, [PHONE]: 1},
    width: {default: 'auto', [PHONE]: '100%'},
    justifyContent: {default: 'flex-start', [PHONE]: 'space-between'},
  },
  strong: {fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)'},
  danger: {color: 'var(--rp-delete-word)'},

  // ---- axis ----
  axis: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    display: 'grid',
    gridTemplateColumns: {default: COLUMNS, [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 20,
    alignItems: 'end',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: 18,
    paddingBlockEnd: 8,
    backgroundColor: 'var(--color-background-body)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  wide: {display: {default: 'block', [PHONE]: 'none'}},
  ticks: {position: 'relative', height: 18},
  tick: (at: number) => ({position: 'absolute', insetInlineStart: \`\${at}%\`, whiteSpace: 'nowrap'}),
  tickMiddle: {transform: 'translateX(-50%)'},
  tickEnd: {transform: 'translateX(-100%)'},
  tickMinor: {display: {default: 'block', [PHONE]: 'none'}},
  end: {textAlign: 'end'},
  group: {
    fontSize: 15,
    lineHeight: '20px',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: 24,
    paddingBlockEnd: 6,
  },
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: COLUMNS, [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 20,
    rowGap: 8,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: {default: 8, [PHONE]: 12},
    paddingInline: {default: 32, [PHONE]: 16},
    borderWidth: 0,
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
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      [HOVER]: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    },
  },
  name: {display: 'block', fontWeight: 600},
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  lane: {
    position: 'relative',
    height: 30,
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    gridRow: {default: 'auto', [PHONE]: '2'},
  },
  gridline: (at: number) => ({
    position: 'absolute',
    insetInlineStart: \`\${at}%\`,
    insetBlockStart: -9,
    insetBlockEnd: -9,
    width: 1,
    backgroundColor: 'var(--rp-grid)',
  }),
  bar: (width: number) => ({
    position: 'absolute',
    insetInlineStart: 0,
    insetBlock: 0,
    width: \`\${width}%\`,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--rp-kept)',
    transitionProperty: 'width, background-color',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  }),
  barOn: {backgroundColor: 'var(--rp-kept-on)'},
  held: (from: number, to: number) => ({
    position: 'absolute',
    insetInlineStart: \`calc(\${from}% + 2px)\`,
    width: \`calc(\${to - from}% - 2px)\`,
    insetBlock: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--rp-held-paper)',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--rp-held) 0 1.5px, transparent 1.5px 6px)',
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  }),
  barWord: (at: number) => ({
    position: 'absolute',
    insetBlockStart: 4,
    insetInlineStart: \`\${at}%\`,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 22,
    marginInlineStart: 10,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  }),
  barWordInside: {transform: 'translateX(calc(-100% - 20px))', color: 'var(--rp-on-bar)'},
  barWordOn: {color: 'var(--rp-on-kept)'},
  key: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 24,
    rowGap: 6,
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: 22,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  keyItem: {display: 'inline-flex', alignItems: 'center', gap: 8},

  // ---- one record ----
  detail: {paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: {default: 24, [PHONE]: 16}},
  top: {display: 'flex', alignItems: 'flex-start', gap: 12},
  topWords: {flexGrow: 1, minWidth: 0},
  title: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  para: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  chartBox: {position: 'relative', marginBlockStart: 22},
  chart: {display: 'block', width: '100%', height: 176, overflow: 'visible'},
  chartWord: (at: number) => ({
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: \`\${at}%\`,
    marginInlineStart: 8,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  }),
  chartWordBefore: {transform: 'translateX(calc(-100% - 16px))'},
  chartEnds: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  keep: {
    marginBlockStart: 20,
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 600,
    marginBlockEnd: 6,
  },
  law: {
    margin: 0,
    marginBlockStart: 8,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  results: {
    margin: 0,
    marginBlockStart: 18,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  result: {
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    paddingBlock: 10,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  resultValue: {margin: 0, textAlign: 'end', fontWeight: 600},
  resultSize: {
    display: 'inline-block',
    minWidth: 64,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },
  swatch: {width: 12, height: 12, borderRadius: 3, flexShrink: 0},
  swatchKept: {backgroundColor: 'var(--rp-kept)'},
  swatchDelete: {backgroundColor: 'var(--rp-delete)'},
  swatchHeld: {
    backgroundColor: 'var(--rp-held-paper)',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--rp-held) 0 1.5px, transparent 1.5px 4.5px)',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 16,
    minHeight: 32,
    fontSize: 14,
    lineHeight: '20px',
  },
  sectionTitle: {fontSize: 15, lineHeight: '20px', marginBlockStart: 28, marginBlockEnd: 4},
  holdRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingBlock: 8,
    minHeight: 36,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  grow: {flexGrow: 1, minWidth: 0},

  // ---- holds ----
  holds: {paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: 24, maxWidth: 1000},
  hold: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 24,
    rowGap: 12,
    alignItems: 'start',
    paddingBlock: 20,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  holdName: {fontSize: 17, lineHeight: '24px'},
  covers: {
    display: 'grid',
    gridTemplateColumns: 'max-content max-content',
    columnGap: 24,
    rowGap: 4,
    margin: 0,
    marginBlockStart: 12,
    fontSize: 14,
    lineHeight: '20px',
  },
  linkish: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    textAlign: 'start',
    textDecorationLine: {default: 'none', [HOVER]: {default: 'none', ':hover': 'underline'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    borderRadius: 2,
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M6.500 9h15M6.500 14h10.500M6.500 19h6"
        stroke="var(--color-on-accent)"
        strokeWidth="2.600"
        strokeLinecap="round"
      />
      <path
        d="M20.500 13.500v8.500"
        stroke="var(--color-on-accent)"
        strokeWidth="1.600"
        strokeDasharray="1.500 2.200"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface LaneProps {
  record: RecordKind;
  limit: number;
  isHeld: boolean;
  isOn: boolean;
}

function Lane({record, limit, isHeld, isOn}: LaneProps) {
  const at = along(limit);
  const oldest = along(Math.max(record.bars * record.step, limit));
  // A bar too short for its own words has them after its end.
  const isInside = at > 25;
  const wordAt = isInside ? at : isHeld ? oldest : at;
  return (
    <span {...stylex.props(s.lane)}>
      {TICKS.map(tick => (
        <span key={tick.days} aria-hidden="true" {...stylex.props(s.gridline(along(tick.days)))} />
      ))}
      <span {...stylex.props(s.bar(at), isOn && s.barOn)} />
      {isHeld && oldest > at && <span {...stylex.props(s.held(at, oldest))} />}
      <span
        {...stylex.props(
          s.barWord(wordAt),
          isInside && s.barWordInside,
          isInside && isOn && s.barWordOn,
        )}>
        {span(limit)}
        {isHeld && <Icon icon={LockIcon} size="xsm" label="Has a legal hold" />}
      </span>
    </span>
  );
}

function AgeChart({record, bars, limit}: {record: RecordKind; bars: AgeBar[]; limit: number}) {
  const width = 424;
  const height = 176;
  const each = width / bars.length;
  const top = Math.max(...bars.map(bar => bar.free + bar.held));
  const tall = (value: number) => (value / top) * (height - 30);
  const lineX = Math.min(width, (limit / record.step) * each);
  const isLate = lineX > width * 0.72;
  const place = (limit / record.step / bars.length) * 100;
  return (
    <div {...stylex.props(s.chartBox)}>
      <span {...stylex.props(s.chartWord(place), isLate && s.chartWordBefore)}>{span(limit)}</span>
      <svg
        viewBox={\`0 0 \${width} \${height}\`}
        preserveAspectRatio="none"
        role="img"
        aria-label={\`\${record.name} by age, with the limit at \${span(limit)}\`}
        {...stylex.props(s.chart)}>
        <defs>
          <pattern
            id="rp-hatch"
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)">
            <rect width="5" height="5" fill="var(--rp-held-paper)" />
            <rect width="1.600" height="5" fill="var(--rp-held)" />
          </pattern>
        </defs>
        {bars.map((bar, i) => {
          const isPast = bar.age >= limit;
          const held = tall(bar.held);
          const free = tall(bar.free);
          return (
            <g key={bar.age}>
              {held > 0 && (
                <rect
                  x={i * each + 0.6}
                  y={height - held}
                  width={each - 1.2}
                  height={held}
                  fill="url(#rp-hatch)"
                />
              )}
              {free > 0 && (
                <rect
                  x={i * each + 0.6}
                  y={height - held - free}
                  width={each - 1.2}
                  height={free}
                  fill={isPast ? 'var(--rp-delete)' : 'var(--rp-kept)'}
                />
              )}
            </g>
          );
        })}
        <line x1="0" x2={width} y1={height} y2={height} stroke="var(--color-border-emphasized)" />
        <line
          x1={lineX}
          x2={lineX}
          y1="4"
          y2={height}
          stroke="var(--color-text-primary)"
          strokeWidth="1.750"
        />
      </svg>
    </div>
  );
}

interface RecordPanelProps {
  record: RecordKind;
  policy: Policy;
  draft: number;
  isPaused: boolean;
  saved: number | null;
  onDraft: (limit: number) => void;
  onSave: () => void;
  onUndo: () => void;
  onHold: (holdId: string) => void;
  onRelease: (holdId: string) => void;
  onClose?: () => void;
}

function RecordPanel({
  record,
  policy,
  draft,
  isPaused,
  saved,
  onDraft,
  onSave,
  onUndo,
  onHold,
  onRelease,
  onClose,
}: RecordPanelProps) {
  const result = outcome(record, policy, draft);
  const isDirty = draft !== policy.limit;
  const isTooShort = record.law !== undefined && draft < record.law.days;
  const others = HOLDS.filter(hold => !policy.holds.includes(hold.id));
  return (
    <article {...stylex.props(s.detail)}>
      <div {...stylex.props(s.top)}>
        <div {...stylex.props(s.topWords)}>
          <Heading level={2} xstyle={s.title}>
            {record.name}
          </Heading>
          <p {...stylex.props(s.para)}>
            {record.where}. {count(result.total)} records, {size(result.total, record)}.
          </p>
        </div>
        {onClose && (
          <IconButton
            label="Close"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={onClose}
          />
        )}
      </div>

      <AgeChart record={record} bars={result.bars} limit={draft} />
      <div {...stylex.props(s.chartEnds)}>
        <span>New today</span>
        <span>{span(record.bars * record.step)} old</span>
      </div>

      <div {...stylex.props(s.keep)}>Keep for {span(draft)}</div>
      <Slider
        label="Keep for"
        isLabelHidden
        min={0}
        max={record.stops.length - 1}
        step={1}
        value={record.stops.indexOf(draft)}
        valueDisplay="none"
        formatValue={(value: number) => span(record.stops[value])}
        onChange={(value: number) => onDraft(record.stops[value])}
      />
      <p {...stylex.props(s.law, isTooShort && s.danger)}>
        {record.law ? record.law.reason : record.why}
      </p>

      <dl aria-live="polite" {...stylex.props(s.results)}>
        <div {...stylex.props(s.result)}>
          <span {...stylex.props(s.swatch, s.swatchDelete)} />
          <dt>{isPaused ? 'Past the limit, deletion paused' : 'Deleted on November 1'}</dt>
          <dd {...stylex.props(s.resultValue)}>
            {count(result.deleted)}{' '}
            <span {...stylex.props(s.resultSize)}>
              {result.deleted === 0 ? '' : size(result.deleted, record)}
            </span>
          </dd>
        </div>
        <div {...stylex.props(s.result)}>
          <span {...stylex.props(s.swatch, s.swatchHeld)} />
          <dt>Past the limit, kept by a hold</dt>
          <dd {...stylex.props(s.resultValue)}>
            {count(result.held)}{' '}
            <span {...stylex.props(s.resultSize)}>
              {result.held === 0 ? '' : size(result.held, record)}
            </span>
          </dd>
        </div>
      </dl>

      <div {...stylex.props(s.actions)}>
        {isDirty ? (
          <>
            <Button label="Save" variant="primary" isDisabled={isTooShort} onClick={onSave} />
            <Button label="Reset" variant="ghost" onClick={() => onDraft(policy.limit)} />
            {isTooShort && <span {...stylex.props(s.danger)}>Too short to save.</span>}
          </>
        ) : saved !== null ? (
          <>
            <span {...stylex.props(s.grow)}>Saved. It was {span(saved)} before.</span>
            <Button label="Undo" variant="ghost" onClick={onUndo} />
          </>
        ) : (
          <span {...stylex.props(s.soft)}>
            Move the slider to see what another limit would delete.
          </span>
        )}
      </div>

      <Heading level={3} xstyle={s.sectionTitle}>
        Legal holds
      </Heading>
      {policy.holds.length === 0 && (
        <p {...stylex.props(s.para)}>None. Everything past the limit is deleted.</p>
      )}
      {policy.holds.map(id => {
        const hold = HOLDS.find(item => item.id === id)!;
        return (
          <div key={id} {...stylex.props(s.holdRow)}>
            <Icon icon={LockIcon} size="sm" color="accent" />
            <span {...stylex.props(s.grow)}>{hold.name}</span>
            <Button label="Release" size="sm" variant="ghost" onClick={() => onRelease(id)} />
          </div>
        );
      })}
      {others.length > 0 && (
        <div {...stylex.props(s.actions)}>
          <DropdownMenu
            button={{
              label: 'Add to a hold',
              variant: 'secondary',
              size: 'sm',
              icon: <Icon icon={PlusIcon} size="sm" />,
            }}
            items={others.map(hold => ({label: hold.name, onClick: () => onHold(hold.id)}))}
          />
        </div>
      )}
    </article>
  );
}

// ============= PAGE =============

export default function DataRetentionPolicyCenter() {
  const isWide = !useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [policies, setPolicies] = useState<Policies>(START);
  const [selectedId, setSelectedId] = useState<RecordId>('chats');
  const [draft, setDraft] = useState(policies.chats.limit);
  const [saved, setSaved] = useState<number | null>(null);
  const [view, setView] = useState<'records' | 'holds'>('records');
  const [isOpen, setIsOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [releasing, setReleasing] = useState<{holdId: string; recordIds: RecordId[]} | null>(null);

  const selected = RECORDS.find(record => record.id === selectedId)!;
  const total = RECORDS.reduce(
    (sum, record) => sum + outcome(record, policies[record.id]).deleted,
    0,
  );
  const coveredBy = (holdId: string) =>
    RECORDS.filter(record => policies[record.id].holds.includes(holdId));
  const activeHolds = HOLDS.filter(hold => coveredBy(hold.id).length > 0);
  const change = (id: RecordId, part: Partial<Policy>) =>
    setPolicies(all => ({...all, [id]: {...all[id], ...part}}));

  const open = (id: RecordId) => {
    setSelectedId(id);
    setDraft(policies[id].limit);
    setSaved(null);
    setIsOpen(true);
  };

  /** Records a release would set free for the next deletion. */
  const freed = releasing
    ? releasing.recordIds.reduce((sum, id) => {
        const record = RECORDS.find(item => item.id === id)!;
        const policy = policies[id];
        const after = {...policy, holds: policy.holds.filter(hold => hold !== releasing.holdId)};
        return sum + outcome(record, after).deleted - outcome(record, policy).deleted;
      }, 0)
    : 0;

  const panel = (
    <RecordPanel
      record={selected}
      policy={policies[selectedId]}
      draft={draft}
      isPaused={isPaused}
      saved={saved}
      onDraft={limit => {
        setDraft(limit);
        setSaved(null);
      }}
      onSave={() => {
        setSaved(policies[selectedId].limit);
        change(selectedId, {limit: draft});
      }}
      onUndo={() => {
        if (saved === null) return;
        change(selectedId, {limit: saved});
        setDraft(saved);
        setSaved(null);
      }}
      onHold={holdId => change(selectedId, {holds: [...policies[selectedId].holds, holdId]})}
      onRelease={holdId => setReleasing({holdId, recordIds: [selectedId]})}
      onClose={isWide ? undefined : () => setIsOpen(false)}
    />
  );

  const records = (
    <>
      <div {...stylex.props(s.axis)}>
        <span {...stylex.props(s.wide)}>Kept for</span>
        <span {...stylex.props(s.ticks)}>
          {TICKS.map((tick, i) => (
            <span
              key={tick.days}
              {...stylex.props(
                s.tick(along(tick.days)),
                s.tickMiddle,
                i === TICKS.length - 1 && s.tickEnd,
                !tick.isMain && s.tickMinor,
              )}>
              {tick.label}
            </span>
          ))}
        </span>
        <span {...stylex.props(s.wide, s.end)}>
          {isPaused ? 'Past the limit' : 'Deleted Nov 1'}
        </span>
      </div>
      {GROUPS.map(group => (
        <section key={group} aria-label={group}>
          <Heading level={2} xstyle={s.group}>
            {group}
          </Heading>
          <ul {...stylex.props(s.list)}>
            {RECORDS.filter(record => record.group === group).map(record => {
              const policy = policies[record.id];
              const isOn = isWide && record.id === selectedId;
              return (
                <li key={record.id}>
                  <button
                    type="button"
                    aria-current={isOn || undefined}
                    onClick={() => open(record.id)}
                    {...stylex.props(s.row, isOn && s.rowOn)}>
                    <span>
                      <span {...stylex.props(s.name)}>{record.name}</span>
                      <span {...stylex.props(s.sub)}>{record.where}</span>
                    </span>
                    <Lane
                      record={record}
                      limit={isOn ? draft : policy.limit}
                      isHeld={policy.holds.length > 0}
                      isOn={isOn}
                    />
                    <span {...stylex.props(s.end)}>
                      {count(outcome(record, policy, isOn ? draft : policy.limit).deleted)}
                      {isPhone && <span {...stylex.props(s.sub)}>deleted Nov 1</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <div {...stylex.props(s.key)}>
        <span {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.swatch, s.swatchKept)} />
          Kept
        </span>
        <span {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.swatch, s.swatchHeld)} />
          Past the limit, but on a legal hold
        </span>
      </div>
    </>
  );

  const holds = (
    <div {...stylex.props(s.holds)}>
      {activeHolds.length === 0 ? (
        <EmptyState
          title="No legal holds"
          description="Open a record to add it to a hold."
          actions={
            <Button label="See records" variant="secondary" onClick={() => setView('records')} />
          }
        />
      ) : (
        activeHolds.map(hold => {
          const covered = coveredBy(hold.id);
          return (
            <section key={hold.id} aria-label={hold.name} {...stylex.props(s.hold)}>
              <div>
                <Heading level={2} xstyle={s.holdName}>
                  {hold.name}
                </Heading>
                <p {...stylex.props(s.para)}>
                  {hold.note} Since {hold.since}.
                </p>
                <dl {...stylex.props(s.covers)}>
                  {covered.map(record => (
                    <div key={record.id} style={{display: 'contents'}}>
                      <dt>
                        <button
                          type="button"
                          onClick={() => {
                            open(record.id);
                            setView('records');
                          }}
                          {...stylex.props(s.linkish)}>
                          {record.name}
                        </button>
                      </dt>
                      <dd style={{margin: 0}}>
                        {count(
                          Math.round(
                            (outcome(record, policies[record.id], 0).held *
                              (hold.covers[record.id] ?? 0.08)) /
                              heldShare(record, policies[record.id].holds) /
                              10,
                          ) * 10,
                        )}{' '}
                        records
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <Button
                  label="Release hold"
                  variant="secondary"
                  onClick={() =>
                    setReleasing({holdId: hold.id, recordIds: covered.map(record => record.id)})
                  }
                />
              </div>
            </section>
          );
        })
      )}
    </div>
  );

  const releasingHold = HOLDS.find(hold => hold.id === releasing?.holdId);

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Data retention
                </Heading>
              </div>
              <div {...stylex.props(s.next)}>
                <span>
                  {isPaused ? (
                    <span {...stylex.props(s.strong)}>Deletion is paused</span>
                  ) : (
                    <>
                      <span {...stylex.props(s.strong)}>{count(total)}</span> records will be
                      deleted Nov 1
                    </>
                  )}
                </span>
                <Button
                  label={isPaused ? 'Resume' : 'Pause'}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={isPaused ? PlayIcon : PauseIcon} size="sm" />}
                  onClick={() => setIsPaused(!isPaused)}
                />
              </div>
              <SegmentedControl
                label="Show"
                value={view}
                onChange={value => setView(value as 'records' | 'holds')}>
                <SegmentedControlItem value="records" label="Records" />
                <SegmentedControlItem value="holds" label={\`Holds \${activeHolds.length}\`} />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent
            padding={0}
            role="main"
            label={view === 'records' ? 'Records' : 'Legal holds'}>
            {view === 'records' ? records : holds}
          </LayoutContent>
        }
        end={
          isWide && view === 'records' ? (
            <LayoutPanel hasDivider width={480} padding={0} label={selected.name}>
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isWide && (
        <Drawer
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          side="end"
          width={isPhone ? '100%' : 520}
          experimental={{isFullWidthOnMobile: true}}
          padding={0}
          label={selected.name}>
          {panel}
        </Drawer>
      )}
      <AlertDialog
        isOpen={releasing !== null}
        onOpenChange={isShown => !isShown && setReleasing(null)}
        title={\`Release \${releasing?.recordIds.length === 1 ? \`\${RECORDS.find(record => record.id === releasing.recordIds[0])?.name.toLowerCase()} from this hold\` : 'this hold'}?\`}
        description={
          freed > 0
            ? \`\${count(freed)} records under “\${releasingHold?.name}” are past their limit. They will be deleted on November 1 and can’t be brought back.\`
            : \`Nothing under “\${releasingHold?.name}” is past its limit yet, so nothing is deleted now.\`
        }
        actionLabel="Release"
        onAction={() => {
          if (!releasing) return;
          setPolicies(all => ({
            ...all,
            ...Object.fromEntries(
              releasing.recordIds.map(id => [
                id,
                {...all[id], holds: all[id].holds.filter(hold => hold !== releasing.holdId)},
              ]),
            ),
          }));
          setReleasing(null);
        }}
      />
    </div>
  );
}
`;export{e as default};