var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Data Quality Monitor Console: which tables look wrong today, and how wrong.
 *
 * Frame: LayoutHeader (mark, view, search) | LayoutPanel start 392: monitors,
 * alerting ones first | LayoutContent: the selected monitor as one sentence,
 * a 30 day chart with its normal range, and the limit that decides an alert.
 *
 * The limit is live. Dragging the edge of the range on the chart, or moving the
 * slider, recounts how many of the last 30 days would have alerted; saving it
 * re-sorts the list and the counts. Acknowledging, snoozing and muting move a
 * monitor between views, and each can be undone from the same place.
 *
 * Responsive contract:
 * - >=1000px: list and monitor side by side.
 * - <1000px: the list fills the page and a monitor opens in an end Drawer.
 * - <=640px: search takes its own row; the chart measures its own width.
 *
 * Container policy: rows with hairlines, no cards. The chart sits on the page.
 *
 * Color policy: tokens plus one teal for the normal range. Red means a day
 * outside it, and those days also carry a dot.
 *
 * Fixture policy: 30 fixed days ending November 12, 2026, shaped by a weekly
 * pattern and a hash. Whether a day alerted is worked out, never stored.
 */

import {useCallback, useEffect, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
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
import {TextInput} from '@astryxdesign/core/TextInput';
import {BellIcon, BellOffIcon, CheckIcon, ClockIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= DAYS =============

const DAYS = 30;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Day 0 is Wednesday, October 14; day 29 is Thursday, November 12. */
function dayName(day: number, withWeekday = true): string {
  const date = 14 + day;
  const short = date <= 31 ? \`Oct \${date}\` : \`Nov \${date - 31}\`;
  return withWeekday ? \`\${WEEKDAYS[(3 + day) % 7]}, \${short}\` : short;
}

function hash(day: number, seed: number): number {
  const wave = Math.sin(day * 12.9898 + seed * 78.233) * 43758.5453;
  return wave - Math.floor(wave) - 0.5;
}

// ============= MONITORS =============

type Unit = 'rows' | 'percent' | 'minutes' | 'dollars';

interface SeriesMonitor {
  kind: 'range' | 'ceiling';
  /** Percent away from normal for a range, or the highest value for a ceiling. */
  limit: number;
  bounds: [number, number, number];
  unit: Unit;
  /** Lowest value on the chart. */
  floor: number;
  usual: number[];
  values: number[];
}

interface ColumnChange {
  name: string;
  before: string | null;
  after: string | null;
}

interface ColumnMonitor {
  kind: 'columns';
  changes: ColumnChange[];
  same: string[];
}

interface MonitorBase {
  id: string;
  table: string;
  what: string;
  schedule: string;
  since: string;
  check: string;
  readers: {name: string; effect: string}[];
}

type Monitor = MonitorBase & (SeriesMonitor | ColumnMonitor);

interface SeriesPlan {
  base: number;
  /** Multiplier for Sunday through Saturday. */
  week?: number[];
  noise: number;
  seed: number;
  /** Days that did not follow the pattern. */
  odd?: Record<number, number>;
}

function series({base, week = [1, 1, 1, 1, 1, 1, 1], noise, seed, odd = {}}: SeriesPlan): {usual: number[]; values: number[]} {
  const usual = Array.from({length: DAYS}, (_, day) => base * week[(3 + day) % 7]);
  return {usual, values: usual.map((value, day) => odd[day] ?? value * (1 + hash(day, seed) * noise))};
}

const SHOP_WEEK = [1.24, 0.86, 0.84, 0.9, 0.98, 1.12, 1.3];

const MONITORS: Monitor[] = [
  {
    id: 'orders-rows',
    table: 'orders',
    what: 'Row count',
    schedule: 'Checked every day at 6:00 AM',
    since: 'this morning',
    kind: 'range',
    limit: 25,
    bounds: [5, 80, 1],
    unit: 'rows',
    floor: 0,
    ...series({base: 187000, week: SHOP_WEEK, noise: 0.13, seed: 3, odd: {12: 118400, 29: 71204}}),
    check: 'select count(*) from orders\\nwhere placed_on = current_date - 1',
    readers: [
      {name: 'Daily revenue', effect: 'Shows about $1.9M too little'},
      {name: 'Courier planning', effect: 'Plans 40 too few shifts for Saturday'},
      {name: 'Store ranking', effect: 'Nine stores have no orders'},
    ],
  },
  {
    id: 'couriers-fresh',
    table: 'couriers',
    what: 'Time since last update',
    schedule: 'Checked every 15 minutes',
    since: '1:15 AM',
    kind: 'ceiling',
    limit: 120,
    bounds: [30, 480, 15],
    unit: 'minutes',
    floor: 0,
    ...series({base: 52, noise: 0.7, seed: 11, odd: {8: 168, 29: 440}}),
    check: 'select now() - max(updated_at)\\nfrom couriers',
    readers: [
      {name: 'Dispatch map', effect: 'Shows last night’s couriers'},
      {name: 'Courier planning', effect: 'Reads yesterday’s list'},
    ],
  },
  {
    id: 'items-sku',
    table: 'order_items',
    what: 'Empty sku',
    schedule: 'Checked every day at 6:00 AM',
    since: 'Tue, Nov 10',
    kind: 'ceiling',
    limit: 1,
    bounds: [0.5, 5, 0.1],
    unit: 'percent',
    floor: 0,
    ...series({base: 0.42, noise: 0.6, seed: 7, odd: {27: 1.9, 28: 3.4, 29: 4.8}}),
    check: 'select 100.0 * avg((sku is null)::int)\\nfrom order_items\\nwhere placed_on = current_date - 1',
    readers: [
      {name: 'Inventory forecast', effect: 'Skips 8,900 items a day'},
      {name: 'Store ranking', effect: 'No visible change yet'},
    ],
  },
  {
    id: 'stores-columns',
    table: 'stores',
    what: 'Columns',
    schedule: 'Checked after every load',
    since: 'Wed, Nov 11',
    kind: 'columns',
    changes: [
      {name: 'region', before: 'text', after: null},
      {name: 'opens_at', before: 'time', after: 'text'},
      {name: 'market_id', before: null, after: 'uuid'},
    ],
    same: ['store_id', 'name', 'address', 'closes_at', 'manager_id'],
    check: "select column_name, data_type\\nfrom information_schema.columns\\nwhere table_name = 'stores'",
    readers: [
      {name: 'Store ranking', effect: 'Groups every store under “unknown”'},
      {name: 'Opening hours sync', effect: 'Stopped at 2:10 AM'},
    ],
  },
  {
    id: 'orders-fresh',
    table: 'orders',
    what: 'Time since last update',
    schedule: 'Checked every 15 minutes',
    since: '',
    kind: 'ceiling',
    limit: 90,
    bounds: [15, 240, 5],
    unit: 'minutes',
    floor: 0,
    ...series({base: 34, noise: 0.6, seed: 5, odd: {19: 104}}),
    check: 'select now() - max(loaded_at)\\nfrom orders',
    readers: [{name: 'Daily revenue', effect: 'Would show old totals'}],
  },
  {
    id: 'inventory-price',
    table: 'inventory',
    what: 'Average price',
    schedule: 'Checked every day at 6:00 AM',
    since: '',
    kind: 'range',
    limit: 10,
    bounds: [2, 40, 1],
    unit: 'dollars',
    floor: 2.4,
    ...series({base: 4.28, noise: 0.07, seed: 13, odd: {15: 3.31, 16: 3.42}}),
    check: 'select avg(price)\\nfrom inventory\\nwhere is_listed',
    readers: [{name: 'Price alerts', effect: 'Would send wrong prices'}],
  },
  {
    id: 'inventory-rows',
    table: 'inventory',
    what: 'Row count',
    schedule: 'Checked every day at 6:00 AM',
    since: '',
    kind: 'range',
    limit: 15,
    bounds: [5, 80, 1],
    unit: 'rows',
    floor: 0,
    ...series({base: 412000, noise: 0.05, seed: 17}),
    check: 'select count(*) from inventory',
    readers: [{name: 'Inventory forecast', effect: 'Would miss products'}],
  },
  {
    id: 'items-rows',
    table: 'order_items',
    what: 'Row count',
    schedule: 'Checked every day at 6:00 AM',
    since: '',
    kind: 'range',
    limit: 30,
    bounds: [5, 80, 1],
    unit: 'rows',
    floor: 0,
    ...series({base: 1180000, week: SHOP_WEEK, noise: 0.14, seed: 23}),
    check: 'select count(*) from order_items\\nwhere placed_on = current_date - 1',
    readers: [{name: 'Inventory forecast', effect: 'Would order too little'}],
  },
  {
    id: 'couriers-phone',
    table: 'couriers',
    what: 'Empty phone',
    schedule: 'Checked every day at 6:00 AM',
    since: '',
    kind: 'ceiling',
    limit: 2,
    bounds: [0.5, 8, 0.1],
    unit: 'percent',
    floor: 0,
    ...series({base: 0.9, noise: 0.5, seed: 29}),
    check: 'select 100.0 * avg((phone is null)::int)\\nfrom couriers',
    readers: [{name: 'Dispatch map', effect: 'Couriers can’t be called'}],
  },
  {
    id: 'refunds-rows',
    table: 'refunds',
    what: 'Row count',
    schedule: 'Checked every day at 6:00 AM',
    since: 'this morning',
    kind: 'range',
    limit: 35,
    bounds: [5, 80, 1],
    unit: 'rows',
    floor: 0,
    ...series({base: 2150, noise: 0.35, seed: 31, odd: {28: 3390, 29: 3610}}),
    check: 'select count(*) from refunds\\nwhere created_on = current_date - 1',
    readers: [{name: 'Daily revenue', effect: 'Counts the extra refunds correctly'}],
  },
];

function isSeries(monitor: Monitor): monitor is MonitorBase & SeriesMonitor {
  return monitor.kind !== 'columns';
}

function isOutside(monitor: SeriesMonitor, day: number, limit: number): boolean {
  if (monitor.kind === 'ceiling') return monitor.values[day] > limit;
  return Math.abs(monitor.values[day] / monitor.usual[day] - 1) * 100 > limit;
}

// ============= WORDS =============

function show(value: number, unit: Unit): string {
  if (unit === 'rows') return Math.round(value).toLocaleString('en-US');
  if (unit === 'percent') return \`\${value.toFixed(1)}%\`;
  if (unit === 'dollars') return \`$\${value.toFixed(2)}\`;
  const minutes = Math.round(value);
  if (minutes < 60) return \`\${minutes} min\`;
  return minutes % 60 === 0 ? \`\${minutes / 60} hr\` : \`\${Math.floor(minutes / 60)} hr \${minutes % 60} min\`;
}

function showTick(value: number, unit: Unit): string {
  if (unit === 'rows') return value >= 1e6 ? \`\${+(value / 1e6).toFixed(1)}M\` : value >= 1000 ? \`\${Math.round(value / 1000)}k\` : String(value);
  if (unit === 'percent') return \`\${value}%\`;
  if (unit === 'dollars') return \`$\${value.toFixed(2)}\`;
  return value === 0 ? '0' : value % 60 === 0 ? \`\${value / 60} hr\` : \`\${value} min\`;
}

function away(monitor: SeriesMonitor, day: number): string {
  if (monitor.kind === 'ceiling') return \`usually \${show(monitor.usual[day], monitor.unit)}\`;
  const share = Math.round((monitor.values[day] / monitor.usual[day] - 1) * 100);
  return share === 0 ? 'as usual' : \`\${Math.abs(share)}% \${share < 0 ? 'below' : 'above'} normal\`;
}

function headline(monitor: Monitor, isAlerting: boolean): string {
  if (!isSeries(monitor)) return isAlerting ? \`\${monitor.changes.length} columns changed in \${monitor.table}\` : \`The columns in \${monitor.table} are as expected\`;
  const today = monitor.values[DAYS - 1];
  if (!isAlerting) return \`\${monitor.table}: \${monitor.what.toLowerCase()} looks normal\`;
  if (monitor.unit === 'minutes') return \`\${monitor.table} hasn’t updated for \${show(today, 'minutes')}\`;
  if (monitor.unit === 'percent') return \`\${show(today, 'percent')} of \${monitor.table} has no \${monitor.what.split(' ')[1]}\`;
  const share = Math.round((today / monitor.usual[DAYS - 1] - 1) * 100);
  return \`\${monitor.table} has \${Math.abs(share)}% \${share < 0 ? 'fewer' : 'more'} rows than usual\`;
}

function rowNote(monitor: Monitor, isAlerting: boolean): string {
  if (!isSeries(monitor)) return isAlerting ? \`\${monitor.changes.length} changed since \${monitor.since}\` : 'As expected';
  const value = show(monitor.values[DAYS - 1], monitor.unit);
  return \`\${value}, \${away(monitor, DAYS - 1)}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0A6675, #6CCBDB)',
  '--color-text-accent': 'light-dark(#0A6675, #6CCBDB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04262D)',
  '--color-accent-muted': 'light-dark(rgba(10, 102, 117, 0.09), rgba(108, 203, 219, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #111416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #111416)',
  '--color-text-secondary': 'light-dark(#57626A, #A2ABB1)',
  '--dq-range': 'light-dark(#DDF0F2, #17343A)',
  '--dq-edge': 'light-dark(#7DB8C1, #3F7681)',
  '--dq-line': 'light-dark(#27333A, #D5DCE0)',
  '--dq-bad': 'light-dark(#C8242F, #FF8A8A)',
  '--dq-good': 'light-dark(#1C7D4D, #64D29A)',
  '--dq-quiet': 'light-dark(#7D8890, #7F8A92)',
  '--dq-code': 'light-dark(#F4F7F8, #0C0F10)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  search: {width: {default: 260, [PHONE]: '100%'}, order: {default: 0, [PHONE]: 1}},

  // ---- list ----
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr) 88px',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 12,
    paddingInlineStart: {default: 20, [PHONE]: 16},
    paddingInlineEnd: {default: 20, [PHONE]: 16},
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowTitle: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  rowTable: {fontWeight: 600},
  rowWhat: {marginInlineStart: 7},
  rowNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  bad: {color: 'var(--dq-bad)'},
  rowWho: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-accent)'},
  spark: {display: 'block', width: 88, height: 30, overflow: 'visible'},
  dropped: {textAlign: 'end', fontSize: 13, color: 'var(--color-text-secondary)'},
  empty: {paddingBlock: 56, paddingInline: 24},

  // ---- monitor ----
  detail: {paddingInline: {default: 36, [NARROW]: 24, [PHONE]: 16}, paddingBlock: {default: 28, [NARROW]: 20}, maxWidth: 1080, boxSizing: 'border-box'},
  top: {display: 'flex', alignItems: 'flex-start', gap: 12},
  topWords: {flexGrow: 1, minWidth: 0},
  headline: {fontSize: {default: 26, [PHONE]: 21}, lineHeight: {default: '34px', [PHONE]: '28px'}, letterSpacing: '-0.02em', textWrap: 'balance', overflowWrap: 'anywhere'},
  subline: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  actions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockStart: 16},
  stateNote: {display: 'flex', alignItems: 'center', gap: 7, fontSize: 14, lineHeight: '20px', marginInlineEnd: 4},

  // ---- chart ----
  chartTop: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, marginBlockStart: 26, minHeight: 28},
  readValue: {fontSize: 20, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em'},
  readNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  chart: (height: number) => ({position: 'relative', height, marginBlockStart: 8, touchAction: 'pan-y'}),
  svg: {display: 'block', width: '100%', height: '100%', overflow: 'visible', cursor: 'crosshair'},
  handle: {cursor: 'ns-resize', touchAction: 'none'},
  axisText: {fontSize: 12, fill: 'var(--color-text-secondary)', fontFamily: 'inherit'},

  // ---- limit ----
  limit: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 300px) minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 28,
    rowGap: 10,
    alignItems: 'center',
    marginBlockStart: 18,
    paddingBlock: 14,
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    minHeight: 60,
    boxSizing: 'border-box',
  },
  limitTitle: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600, marginBlockEnd: 6},
  limitNote: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  limitActions: {display: 'flex', gap: 8, minHeight: {default: 32, [PHONE]: 0}},

  // ---- below ----
  below: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 28, marginBlockStart: 26},
  sectionTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 6},
  item: {
    display: 'grid',
    gridTemplateColumns: '104px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 8,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  reader: {gridTemplateColumns: 'minmax(0, 1fr)'},
  strong: {fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)'},
  code: {
    margin: 0,
    paddingBlock: 12,
    paddingInline: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--dq-code)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  checkSection: {gridColumn: '1 / -1'},

  // ---- columns ----
  change: {
    display: 'grid',
    gridTemplateColumns: {default: '22px minmax(120px, 200px) minmax(0, 1fr)', [PHONE]: '22px minmax(0, 1fr)'},
    columnGap: 10,
    alignItems: 'baseline',
    paddingBlock: 12,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 15,
    lineHeight: '22px',
  },
  changes: {marginBlockStart: 22, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  changeSign: {fontFamily: 'var(--font-family-code)', fontWeight: 700, textAlign: 'center'},
  good: {color: 'var(--dq-good)'},
  accent: {color: 'var(--color-text-accent)'},
  changeWhat: {gridColumn: {default: 'auto', [PHONE]: '2'}},
  sameNote: {margin: 0, marginBlockStart: 12, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6 10.500h16M6 18h16" stroke="var(--color-on-accent)" strokeWidth="1.600" strokeDasharray="1.500 2.700" strokeLinecap="round" opacity="0.7" />
      <path d="M6 14.500c2 0 2.500-2 4.500-2s2.500 3 4.500 3 2-7.500 3.500-7.500S20 14 22 14" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type Status = 'alerting' | 'taken' | 'ok' | 'quiet';
const STATUS_WORD: Record<Status, string> = {alerting: 'Alerting', taken: 'Being looked at', ok: 'Normal', quiet: 'Quiet'};

function StatusGlyph({status}: {status: Status}) {
  const paper = 'var(--color-background-body)';
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label={STATUS_WORD[status]} style={{flexShrink: 0}}>
      {status === 'alerting' && (
        <>
          <path d="M8 1.300 15.200 14H.800z" fill="var(--dq-bad)" stroke="var(--dq-bad)" strokeWidth="1.400" strokeLinejoin="round" />
          <path d="M8 6v3.800M8 12.100v.1" stroke={paper} strokeWidth="1.700" strokeLinecap="round" />
        </>
      )}
      {status === 'taken' && <path d="M8 1.300 15.200 14H.800z" fill="none" stroke="var(--dq-bad)" strokeWidth="1.600" strokeLinejoin="round" />}
      {status === 'ok' && (
        <>
          <circle cx="8" cy="8" r="7" fill="var(--dq-good)" />
          <path d="m5 8.200 2.100 2.100 4-4.400" fill="none" stroke={paper} strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {status === 'quiet' && (
        <>
          <circle cx="8" cy="8" r="6.300" fill="none" stroke="var(--dq-quiet)" strokeWidth="1.500" />
          <path d="M5.200 8h5.600" stroke="var(--dq-quiet)" strokeWidth="1.600" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function Spark({monitor, limit}: {monitor: SeriesMonitor; limit: number}) {
  const values = monitor.values.slice(-16);
  const first = DAYS - values.length;
  const usual = monitor.usual.slice(-16);
  const top = Math.max(...values, ...usual) * 1.05;
  const x = (i: number) => 2 + (i / (values.length - 1)) * 82;
  const y = (value: number) => 28 - ((value - monitor.floor) / (top - monitor.floor)) * 26;
  return (
    <svg viewBox="0 0 88 30" aria-hidden="true" {...stylex.props(s.spark)}>
      <path d={values.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i).toFixed(1)} \${y(value).toFixed(1)}\`).join('')} fill="none" stroke="var(--dq-quiet)" strokeWidth="1.500" strokeLinejoin="round" />
      {values.map((value, i) => (isOutside(monitor, first + i, limit) ? <circle key={i} cx={x(i)} cy={y(value)} r="2.600" fill="var(--dq-bad)" /> : null))}
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

function niceStep(span: number, unit: Unit): number {
  if (unit === 'minutes') return [15, 30, 60, 120, 240].find(step => span / step <= 5) ?? 480;
  const rough = span / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map(n => n * power).find(step => step >= rough) ?? rough;
}

function clamp(value: number, [low, high, step]: [number, number, number]): number {
  const snapped = Math.round(value / step) * step;
  return Number(Math.min(high, Math.max(low, snapped)).toFixed(2));
}

interface SeriesChartProps {
  monitor: MonitorBase & SeriesMonitor;
  limit: number;
  day: number | null;
  onDay: (day: number | null) => void;
  onLimit: (limit: number) => void;
}

function SeriesChart({monitor, limit, day, onDay, onLimit}: SeriesChartProps) {
  const [attach, width] = useWidth();
  const [isDragging, setIsDragging] = useState(false);
  const isTight = width < 560;
  const height = isTight ? 220 : 280;
  const pad = {start: 46, end: 30, top: 10, bottom: 26};
  const {values, usual, unit, floor, kind} = monitor;
  // The scale ignores the limit being dragged, so the chart holds still.
  const top = Math.max(...values, ...usual.map(value => (kind === 'range' ? value * 1.3 : value)), kind === 'ceiling' ? monitor.limit * 1.35 : 0) * 1.04;
  const inner = width - pad.start - pad.end;
  const bottom = height - pad.bottom;
  const x = (i: number) => pad.start + (i / (DAYS - 1)) * inner;
  const y = (value: number) => bottom - ((value - floor) / (top - floor)) * (bottom - pad.top);
  const keep = (value: number) => Math.min(top, Math.max(floor, value));
  const low = usual.map(value => (kind === 'range' ? keep(value * (1 - limit / 100)) : floor));
  const high = usual.map(value => (kind === 'range' ? keep(value * (1 + limit / 100)) : keep(limit)));
  const line = (points: number[]) => points.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i).toFixed(1)} \${y(value).toFixed(1)}\`).join('');
  const area = \`\${line(high)}\${[...low].reverse().map((value, i) => \`L\${x(DAYS - 1 - i).toFixed(1)} \${y(value).toFixed(1)}\`).join('')}Z\`;

  const step = niceStep(top - floor, unit);
  const firstTick = Math.ceil(floor / step) * step;
  const ticks = Array.from({length: Math.floor((top - firstTick) / step) + 1}, (_, i) => Number((firstTick + i * step).toFixed(4)));
  const last = DAYS - 1;
  const isDrop = kind === 'range' && values[last] < usual[last];
  const handleY = y(isDrop ? low[last] : high[last]);

  const track = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (isDragging) {
      const value = floor + ((bottom - (event.clientY - box.top)) / (bottom - pad.top)) * (top - floor);
      onLimit(clamp(kind === 'ceiling' ? value : Math.abs(value / usual[last] - 1) * 100, monitor.bounds));
      return;
    }
    const i = Math.round(((event.clientX - box.left - pad.start) / inner) * (DAYS - 1));
    onDay(i >= 0 && i < DAYS ? i : null);
  };

  return (
    <div ref={attach} {...stylex.props(s.chart(height))}>
      {width > 0 && (
        <svg
          {...stylex.props(s.svg)}
          role="img"
          aria-label={\`\${monitor.what} for \${monitor.table}, last 30 days\`}
          onPointerMove={track}
          onPointerDown={track}
          onPointerUp={() => setIsDragging(false)}
          onPointerCancel={() => setIsDragging(false)}
          onPointerLeave={() => !isDragging && onDay(null)}>
          {ticks.map(tick => (
            <g key={tick}>
              <line x1={pad.start} x2={width - pad.end} y1={y(tick)} y2={y(tick)} stroke="var(--color-border)" />
              <text x={pad.start - 8} y={y(tick) + 4} textAnchor="end" {...stylex.props(s.axisText)}>
                {showTick(tick, unit)}
              </text>
            </g>
          ))}
          <path d={area} fill="var(--dq-range)" />
          <path d={line(high)} fill="none" stroke="var(--dq-edge)" strokeWidth="1.250" />
          {kind === 'range' && <path d={line(low)} fill="none" stroke="var(--dq-edge)" strokeWidth="1.250" />}
          {day !== null && <line x1={x(day)} x2={x(day)} y1={pad.top} y2={bottom} stroke="var(--color-border-emphasized)" />}
          <path d={line(values)} fill="none" stroke="var(--dq-line)" strokeWidth="1.750" strokeLinejoin="round" />
          {values.map((value, i) => {
            const isBad = isOutside(monitor, i, limit);
            if (!isBad && i !== day) return null;
            return <circle key={i} cx={x(i)} cy={y(value)} r={i === day || i === last ? 5.5 : 4.5} fill={isBad ? 'var(--dq-bad)' : 'var(--dq-line)'} stroke="var(--color-background-body)" strokeWidth="2" />;
          })}
          {(isTight ? [0, 14, 29] : [0, 7, 14, 21, 29]).map(i => (
            <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'} {...stylex.props(s.axisText)}>
              {dayName(i, false)}
            </text>
          ))}
          <g
            {...stylex.props(s.handle)}
            onPointerDown={event => {
              event.stopPropagation();
              event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId);
              setIsDragging(true);
              onDay(null);
            }}>
            <title>Drag to change the limit</title>
            <rect x={width - pad.end - 6} y={handleY - 22} width={pad.end + 6} height={44} fill="transparent" />
            <rect x={width - pad.end + 6} y={handleY - 11} width={18} height={22} rx={6} fill="var(--color-accent)" />
            <path d={\`M\${width - pad.end + 12} \${handleY - 3}l3 -3l3 3M\${width - pad.end + 12} \${handleY + 3}l3 3l3 -3\`} fill="none" stroke="var(--color-on-accent)" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      )}
    </div>
  );
}

function ColumnChanges({monitor, isAccepted}: {monitor: MonitorBase & ColumnMonitor; isAccepted: boolean}) {
  return (
    <>
      {!isAccepted && (
        <div {...stylex.props(s.changes)}>
          {monitor.changes.map(change => {
            const isGone = change.after === null;
            const isNew = change.before === null;
            return (
              <div key={change.name} {...stylex.props(s.change)}>
                <span aria-hidden="true" {...stylex.props(s.changeSign, isGone ? s.bad : isNew ? s.good : s.accent)}>
                  {isGone ? '−' : isNew ? '+' : '~'}
                </span>
                <span {...stylex.props(s.strong)}>{change.name}</span>
                <span {...stylex.props(s.changeWhat)}>{isGone ? \`Removed, was \${change.before}\` : isNew ? \`New, \${change.after}\` : \`Was \${change.before}, now \${change.after}\`}</span>
              </div>
            );
          })}
        </div>
      )}
      <p {...stylex.props(s.sameNote)}>
        {isAccepted ? 'Expects' : 'Unchanged:'} {[...monitor.same, ...(isAccepted ? monitor.changes.filter(change => change.after).map(change => change.name) : [])].join(', ')}.
      </p>
    </>
  );
}

interface MonitorState {
  limit: number;
  isTaken: boolean;
  /** When a monitor is quiet, the words that say until when. */
  quiet: string | null;
  isAccepted: boolean;
}

function statusOf(monitor: Monitor, state: MonitorState): Status {
  if (state.quiet) return 'quiet';
  const isAlerting = isSeries(monitor) ? isOutside(monitor, DAYS - 1, state.limit) : !state.isAccepted;
  return isAlerting ? (state.isTaken ? 'taken' : 'alerting') : 'ok';
}

interface MonitorPanelProps {
  monitor: Monitor;
  state: MonitorState;
  onChange: (change: Partial<MonitorState>) => void;
  onClose?: () => void;
}

function MonitorPanel({monitor, state, onChange, onClose}: MonitorPanelProps) {
  const [draft, setDraft] = useState(state.limit);
  const [day, setDay] = useState<number | null>(null);
  const status = statusOf(monitor, state);
  const isWrong = isSeries(monitor) ? isOutside(monitor, DAYS - 1, state.limit) : !state.isAccepted;
  const badDays = isSeries(monitor) ? monitor.values.map((_, i) => i).filter(i => isOutside(monitor, i, draft)) : [];
  const shownDay = day ?? DAYS - 1;
  const isDirty = draft !== state.limit;

  return (
    <article {...stylex.props(s.detail)}>
      <div {...stylex.props(s.top)}>
        <div {...stylex.props(s.topWords)}>
          <Heading level={2} xstyle={s.headline}>
            {headline(monitor, isWrong)}
          </Heading>
          <p {...stylex.props(s.subline)}>
            {monitor.what}. {monitor.schedule}
            {isWrong && \`, wrong since \${monitor.since}\`}.
          </p>
        </div>
        {onClose && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />}
      </div>

      <div {...stylex.props(s.actions)}>
        {state.quiet ? (
          <>
            <span {...stylex.props(s.stateNote)}>
              <StatusGlyph status="quiet" />
              {state.quiet}
            </span>
            <Button label="Turn alerts back on" variant="secondary" icon={<Icon icon={BellIcon} size="sm" />} onClick={() => onChange({quiet: null})} />
          </>
        ) : (
          <>
            {isWrong && !state.isTaken && <Button label="I’ll look into it" variant="primary" icon={<Icon icon={CheckIcon} size="sm" />} onClick={() => onChange({isTaken: true})} />}
            {isWrong && state.isTaken && (
              <>
                <span {...stylex.props(s.stateNote)}>
                  <StatusGlyph status="taken" />
                  You’re looking into it
                </span>
                <Button label="Hand back" variant="ghost" onClick={() => onChange({isTaken: false})} />
              </>
            )}
            {!isSeries(monitor) && isWrong && <Button label="Expect these columns" variant="secondary" onClick={() => onChange({isAccepted: true})} />}
            <DropdownMenu
              button={{label: 'Snooze', variant: 'secondary', icon: <Icon icon={ClockIcon} size="sm" />}}
              items={[
                {label: 'For 4 hours', onClick: () => onChange({quiet: 'Snoozed until 1:10 PM'})},
                {label: 'Until tomorrow', onClick: () => onChange({quiet: 'Snoozed until Fri, Nov 13'})},
                {label: 'For a week', onClick: () => onChange({quiet: 'Snoozed until Thu, Nov 19'})},
              ]}
            />
            <Button label="Mute" variant="ghost" icon={<Icon icon={BellOffIcon} size="sm" />} onClick={() => onChange({quiet: 'Muted, still checking'})} />
          </>
        )}
      </div>

      {isSeries(monitor) ? (
        <>
          <div {...stylex.props(s.chartTop)}>
            <span {...stylex.props(s.readValue, isOutside(monitor, shownDay, draft) && s.bad)}>
              {show(monitor.values[shownDay], monitor.unit)}
              {monitor.unit === 'rows' && ' rows'}
            </span>
            <span {...stylex.props(s.readNote)}>
              {day === null ? 'today' : dayName(shownDay)}, {away(monitor, shownDay)}
            </span>
          </div>
          <SeriesChart monitor={monitor} limit={draft} day={day} onDay={setDay} onLimit={setDraft} />
          <div {...stylex.props(s.limit)}>
            <div>
              <span {...stylex.props(s.limitTitle)}>
                {monitor.kind === 'range' ? \`Alert when it’s more than \${draft}% off\` : \`Alert above \${show(draft, monitor.unit)}\`}
              </span>
              <Slider label="Limit" isLabelHidden min={monitor.bounds[0]} max={monitor.bounds[1]} step={monitor.bounds[2]} value={draft} valueDisplay="none" onChange={(value: number) => setDraft(clamp(value, monitor.bounds))} />
            </div>
            <p {...stylex.props(s.limitNote)} aria-live="polite">
              {badDays.length === 0 ? 'None' : badDays.length} of the last 30 days would have alerted.
            </p>
            <div {...stylex.props(s.limitActions)}>
              {isDirty && (
                <>
                  <Button label="Save limit" variant="primary" onClick={() => onChange({limit: draft})} />
                  <Button label="Reset" variant="ghost" onClick={() => setDraft(state.limit)} />
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <ColumnChanges monitor={monitor} isAccepted={state.isAccepted} />
      )}

      <div {...stylex.props(s.below)}>
        <section>
          <Heading level={3} xstyle={s.sectionTitle}>
            {isWrong ? 'What it affects now' : 'What reads it'}
          </Heading>
          <ul {...stylex.props(s.list)}>
            {monitor.readers.map(reader => (
              <li key={reader.name} {...stylex.props(s.item, s.reader)}>
                <span {...stylex.props(s.strong)}>{reader.name}</span>
                <span {...stylex.props(s.soft)}>{reader.effect}</span>
              </li>
            ))}
          </ul>
        </section>
        {isSeries(monitor) && (
          <section>
            <Heading level={3} xstyle={s.sectionTitle}>
              Days outside the limit
            </Heading>
            {badDays.length === 0 ? (
              <p {...stylex.props(s.limitNote)}>None since {dayName(0)}.</p>
            ) : (
              <ul {...stylex.props(s.list)}>
                {[...badDays]
                  .reverse()
                  .slice(0, 5)
                  .map(i => (
                    <li key={i} {...stylex.props(s.item)} onPointerEnter={() => setDay(i)} onPointerLeave={() => setDay(null)}>
                      <span>{dayName(i)}</span>
                      <span>
                        <span {...stylex.props(s.strong)}>{show(monitor.values[i], monitor.unit)}</span> <span {...stylex.props(s.soft)}>{away(monitor, i)}</span>
                      </span>
                    </li>
                  ))}
                {badDays.length > 5 && <li {...stylex.props(s.item, s.reader, s.soft)}>And {badDays.length - 5} more</li>}
              </ul>
            )}
          </section>
        )}
        <section {...stylex.props(s.checkSection)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            How it’s checked
          </Heading>
          <pre {...stylex.props(s.code)}>{monitor.check}</pre>
        </section>
      </div>
    </article>
  );
}

// ============= PAGE =============

type ViewId = 'all' | 'alerting' | 'quiet';
const ORDER: Record<Status, number> = {alerting: 0, taken: 1, ok: 2, quiet: 3};

function startState(monitor: Monitor): MonitorState {
  return {
    limit: isSeries(monitor) ? monitor.limit : 0,
    isTaken: false,
    quiet: monitor.id === 'refunds-rows' ? 'Snoozed until Mon, Nov 16' : null,
    isAccepted: false,
  };
}

export default function DataQualityMonitors() {
  const isWide = !useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [states, setStates] = useState<Record<string, MonitorState>>(() => Object.fromEntries(MONITORS.map(monitor => [monitor.id, startState(monitor)])));
  const [view, setView] = useState<ViewId>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('orders-rows');
  const [isOpen, setIsOpen] = useState(false);

  const needle = query.trim().toLowerCase();
  const matching = MONITORS.filter(monitor => \`\${monitor.table} \${monitor.what}\`.toLowerCase().includes(needle));
  const inView = (monitor: Monitor, id: ViewId) => {
    const status = statusOf(monitor, states[monitor.id]);
    if (id === 'quiet') return status === 'quiet';
    return id === 'all' ? true : status === 'alerting' || status === 'taken';
  };
  const count = (id: ViewId) => matching.filter(monitor => inView(monitor, id)).length;
  const visible = matching.filter(monitor => inView(monitor, view)).sort((a, b) => ORDER[statusOf(a, states[a.id])] - ORDER[statusOf(b, states[b.id])]);
  const selected = MONITORS.find(monitor => monitor.id === selectedId)!;

  const panel = (
    <MonitorPanel
      key={selected.id}
      monitor={selected}
      state={states[selected.id]}
      onChange={change => setStates(all => ({...all, [selected.id]: {...all[selected.id], ...change}}))}
      onClose={isWide ? undefined : () => setIsOpen(false)}
    />
  );

  const list =
    visible.length === 0 ? (
      <div {...stylex.props(s.empty)}>
        <EmptyState
          title={needle ? \`Nothing matches “\${query.trim()}”\` : view === 'quiet' ? 'Nothing is quiet' : 'Nothing is alerting'}
          description={needle ? 'Search looks at table names and what is checked.' : view === 'quiet' ? 'Snoozed and muted monitors show up here.' : 'Every table looks normal today.'}
          actions={needle ? <Button label="Clear search" variant="secondary" onClick={() => setQuery('')} /> : undefined}
        />
      </div>
    ) : (
      <ul {...stylex.props(s.list)}>
        {visible.map(monitor => {
          const state = states[monitor.id];
          const status = statusOf(monitor, state);
          const isBad = status === 'alerting' || status === 'taken';
          const isWrong = isBad || (state.quiet !== null && !isSeries(monitor) && !state.isAccepted);
          const isOn = isWide && monitor.id === selectedId;
          return (
            <li key={monitor.id}>
              <button
                type="button"
                aria-current={isOn || undefined}
                onClick={() => {
                  setSelectedId(monitor.id);
                  setIsOpen(true);
                }}
                {...stylex.props(s.row, isOn && s.rowOn)}>
                <StatusGlyph status={status} />
                <span style={{minWidth: 0}}>
                  <span {...stylex.props(s.rowTitle)}>
                    <span {...stylex.props(s.rowTable)}>{monitor.table}</span>
                    <span {...stylex.props(s.rowWhat)}>{monitor.what}</span>
                  </span>
                  <span {...stylex.props(s.rowNote, isBad && s.bad)}>{rowNote(monitor, isWrong)}</span>
                  {status === 'taken' && <span {...stylex.props(s.rowWho)}>You’re looking into it</span>}
                  {state.quiet && <span {...stylex.props(s.rowWho)}>{state.quiet}</span>}
                </span>
                {isSeries(monitor) ? <Spark monitor={monitor} limit={state.limit} /> : <span {...stylex.props(s.dropped)}>{monitor.same.length + monitor.changes.filter(change => change.after).length} columns</span>}
              </button>
            </li>
          );
        })}
      </ul>
    );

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
                  {isPhone ? 'Monitors' : 'Data monitors'}
                </Heading>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput label="Search monitors" isLabelHidden placeholder="Search monitors" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear />
              </div>
              <SegmentedControl label="Show" value={view} onChange={value => setView(value as ViewId)}>
                <SegmentedControlItem value="all" label={\`All \${count('all')}\`} />
                <SegmentedControlItem value="alerting" label={isPhone ? \`Alerts \${count('alerting')}\` : \`Alerting \${count('alerting')}\`} />
                <SegmentedControlItem value="quiet" label={\`Quiet \${count('quiet')}\`} />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={392} padding={0} label="Monitors">
              {list}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={isWide ? 'Monitor' : 'Monitors'}>
            {isWide ? panel : list}
          </LayoutContent>
        }
      />
      {!isWide && (
        <Drawer isOpen={isOpen} onOpenChange={setIsOpen} side="end" width={isPhone ? '100%' : 620} experimental={{isFullWidthOnMobile: true}} padding={0} label="Monitor">
          {panel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};