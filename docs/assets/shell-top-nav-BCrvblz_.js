var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ledgerline — top-navigation application shell for a billing product.
 *
 * Frame: AppShell with a single TopNav bar (mark, five sections with a sliding
 * underline, command search, bell, avatar) over a centered 1160px page. There
 * is no sidebar: the bar is the only durable chrome.
 *
 * Every section is a working view over one invoice store. Marking an invoice
 * paid on Overview moves the aging bar, the Customers balance and the Invoices
 * tab counts together.
 *
 * Responsive contract:
 *   >=1024px  overview is chart | close checklist; tables show every column
 *   768-1023  the two overview columns stack
 *   <768px    TopNav collapses to mark + search + menu drawer; table rows drop
 *             to two lines (name + amount, meta + action)
 *
 * Fixture policy: "today" is June 26, 2026. No clocks, no network assets.
 */

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AppShell} from '@astryxdesign/core/AppShell';
import {Avatar, type AvatarProps} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {CommandPalette} from '@astryxdesign/core/CommandPalette';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {createStaticSource} from '@astryxdesign/core/Typeahead';
import {CheckIcon, PlusIcon, SearchIcon} from 'lucide-react';

// ============= DATA =============

type SectionId = 'overview' | 'customers' | 'invoices' | 'reports' | 'settings';

const SECTIONS: Array<{id: SectionId; label: string}> = [
  {id: 'overview', label: 'Overview'},
  {id: 'customers', label: 'Customers'},
  {id: 'invoices', label: 'Invoices'},
  {id: 'reports', label: 'Reports'},
  {id: 'settings', label: 'Settings'},
];

interface Customer {
  id: string;
  name: string;
  contact: string;
  plan: 'Growth' | 'Scale' | 'Enterprise';
  mrr: number;
  trend: number[];
}

const CUSTOMERS: Customer[] = [
  {id: 'c1', name: 'Northwind Freight', contact: 'Priya Nair', plan: 'Enterprise', mrr: 18400, trend: [11, 12, 12, 14, 16, 18]},
  {id: 'c2', name: 'Cobalt Energy', contact: 'Amara Diallo', plan: 'Enterprise', mrr: 24600, trend: [22, 22, 23, 23, 24, 25]},
  {id: 'c3', name: 'Brightline Clinics', contact: 'Tomás Okafor', plan: 'Scale', mrr: 7200, trend: [9, 9, 8, 8, 7, 7]},
  {id: 'c4', name: 'Meridian Labs', contact: 'Rafael Duarte', plan: 'Scale', mrr: 9150, trend: [5, 6, 6, 7, 8, 9]},
  {id: 'c5', name: 'Tidepool Games', contact: 'June Holloway', plan: 'Growth', mrr: 2480, trend: [2, 2, 3, 2, 2, 2]},
  {id: 'c6', name: 'Orchard Logistics', contact: 'Viktor Antonov', plan: 'Scale', mrr: 8300, trend: [6, 7, 7, 8, 8, 8]},
  {id: 'c7', name: 'Fern & Field', contact: 'Hana Yusuf', plan: 'Growth', mrr: 1890, trend: [1, 1, 1, 2, 2, 2]},
  {id: 'c8', name: 'Parkside Studio', contact: 'Owen Park', plan: 'Growth', mrr: 1440, trend: [2, 2, 2, 1, 1, 1]},
];

type InvoiceStatus = 'draft' | 'open' | 'paid';

interface Invoice {
  id: string;
  customerId: string;
  amount: number;
  due: string;
  /** Days past due on June 26; zero or negative is not late. */
  daysLate: number;
  status: InvoiceStatus;
  wasReminded?: boolean;
}

const INITIAL_INVOICES: Invoice[] = [
  {id: 'INV-3081', customerId: 'c3', amount: 14400, due: 'Apr 18', daysLate: 69, status: 'open'},
  {id: 'INV-3094', customerId: 'c5', amount: 4960, due: 'May 12', daysLate: 45, status: 'open'},
  {id: 'INV-3102', customerId: 'c1', amount: 36800, due: 'Jun 4', daysLate: 22, status: 'open'},
  {id: 'INV-3107', customerId: 'c8', amount: 2880, due: 'Jun 11', daysLate: 15, status: 'open', wasReminded: true},
  {id: 'INV-3115', customerId: 'c6', amount: 16600, due: 'Jun 21', daysLate: 5, status: 'open'},
  {id: 'INV-3120', customerId: 'c2', amount: 49200, due: 'Jul 1', daysLate: -5, status: 'open'},
  {id: 'INV-3121', customerId: 'c4', amount: 9150, due: 'Jul 8', daysLate: -12, status: 'open'},
  {id: 'INV-3123', customerId: 'c7', amount: 1890, due: 'Jul 14', daysLate: -18, status: 'draft'},
  {id: 'INV-3124', customerId: 'c1', amount: 18400, due: 'Jul 15', daysLate: -19, status: 'draft'},
  {id: 'INV-3098', customerId: 'c4', amount: 9150, due: 'Jun 8', daysLate: 0, status: 'paid'},
  {id: 'INV-3099', customerId: 'c2', amount: 24600, due: 'Jun 9', daysLate: 0, status: 'paid'},
  {id: 'INV-3101', customerId: 'c7', amount: 1890, due: 'Jun 14', daysLate: 0, status: 'paid'},
];

type RangeId = 'month' | 'quarter' | 'year';

interface Range {
  label: string;
  caption: string;
  previousLabel: string;
  points: Array<{label: string; value: number; previous: number}>;
}

const DAILY = [9, 14, 22, 11, 6, 5, 18, 24, 31, 16, 12, 4, 6, 27, 22, 19, 15, 11, 5, 7, 29, 24, 26, 18, 21, 17];
const DAILY_MAY = [12, 11, 15, 18, 7, 6, 14, 19, 24, 21, 10, 6, 5, 20, 23, 16, 14, 13, 6, 5, 22, 21, 19, 17, 15, 14];

const running = (values: number[]) => {
  let total = 0;
  return values.map(value => (total += value * 1040));
};

const RANGES: Record<RangeId, Range> = {
  month: {
    label: 'Month',
    caption: 'Collected in June',
    previousLabel: 'May',
    points: (() => {
      const june = running(DAILY);
      const may = running(DAILY_MAY);
      return june.map((value, i) => ({label: \`Jun \${i + 1}\`, value, previous: may[i]}));
    })(),
  },
  quarter: {
    label: 'Quarter',
    caption: 'Collected in Q2',
    previousLabel: 'Q1',
    points: running([92, 88, 101, 96, 118, 104, 109, 122, 97, 131, 126, 112, 98]).map((value, i) => ({
      label: \`Week \${i + 14}\`,
      value,
      previous: Math.round(value * (0.93 - i * 0.004)),
    })),
  },
  year: {
    label: 'Year',
    caption: 'Collected in the last 12 months',
    previousLabel: 'Prior year',
    points: running([298, 311, 324, 318, 342, 356, 361, 378, 392, 401, 415, 419]).map((value, i) => ({
      label: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'][i],
      value,
      previous: Math.round(value * (0.79 + i * 0.003)),
    })),
  },
};

const INITIAL_CHECKLIST = [
  {id: 'bank', label: 'Match bank deposits', owner: 'Dana Whitfield', isDone: true},
  {id: 'usage', label: 'Import metered usage', owner: 'Marcus Reyes', isDone: true},
  {id: 'credits', label: 'Approve 3 credit notes', owner: 'Dana Whitfield', isDone: false},
  {id: 'tax', label: 'Review EU VAT totals', owner: 'Lena Fischer', isDone: false},
  {id: 'lock', label: 'Lock the June ledger', owner: 'Dana Whitfield', isDone: false},
];

interface Report {
  id: string;
  name: string;
  summary: string;
  unit: 'usd' | 'pct' | 'days';
  bars: Array<{label: string; value: number}>;
  isScheduled: boolean;
}

const INITIAL_REPORTS: Report[] = [
  {
    id: 'plan', name: 'Revenue by plan', unit: 'usd', isScheduled: true,
    summary: 'Enterprise is 59% of recurring revenue and grew fastest this quarter.',
    bars: [{label: 'Enterprise', value: 43000}, {label: 'Scale', value: 24650}, {label: 'Growth', value: 5810}],
  },
  {
    id: 'dso', name: 'Days to get paid', unit: 'days', isScheduled: true,
    summary: 'Card customers pay on the day. Wire transfers are where the wait is.',
    bars: [{label: 'Card', value: 1}, {label: 'ACH', value: 9}, {label: 'Wire', value: 31}, {label: 'Check', value: 38}],
  },
  {
    id: 'churn', name: 'Lost revenue by reason', unit: 'usd', isScheduled: false,
    summary: 'Failed cards cost more than cancellations in May.',
    bars: [{label: 'Failed card', value: 3920}, {label: 'Downgrade', value: 2210}, {label: 'Cancelled', value: 1840}],
  },
  {
    id: 'region', name: 'Tax collected by region', unit: 'usd', isScheduled: false,
    summary: 'All five filings are ready. The first is due July 20.',
    bars: [{label: 'California', value: 9120}, {label: 'Germany', value: 7440}, {label: 'New York', value: 6210}, {label: 'France', value: 3380}, {label: 'Texas', value: 2950}],
  },
];

const DUNNING = [
  {day: -3, label: '3 days before', detail: 'A friendly heads-up'},
  {day: 0, label: 'Due date', detail: 'Payment link'},
  {day: 7, label: '7 days late', detail: 'Reminder, copies the account owner'},
  {day: 21, label: '21 days late', detail: 'Final notice before pausing service'},
];

const usd = (value: number) => \`$\${Math.round(value).toLocaleString('en-US')}\`;
const customerOf = (id: string) => CUSTOMERS.find(c => c.id === id) ?? CUSTOMERS[0];
const isLate = (i: Invoice) => i.status === 'open' && i.daysLate > 0;

const AGING = [
  {id: 'current', label: 'Not due', match: (i: Invoice) => i.daysLate <= 0},
  {id: '1-30', label: '1–30 days', match: (i: Invoice) => i.daysLate > 0 && i.daysLate <= 30},
  {id: '31-60', label: '31–60 days', match: (i: Invoice) => i.daysLate > 30 && i.daysLate <= 60},
  {id: '60+', label: 'Over 60 days', match: (i: Invoice) => i.daysLate > 60},
];

// ============= STYLES =============

/** Scheme-aware brand values; see the note in stylex.create below. */
const BRAND_VARS = {
  '--ledger-brand': 'light-dark(#4B45D6, #9C97FF)',
  '--ledger-brand-soft': 'light-dark(rgba(75, 69, 214, 0.09), rgba(156, 151, 255, 0.16))',
  '--ledger-on-brand': 'light-dark(#FFFFFF, #14123A)',
  '--ledger-age-0': 'light-dark(#C9C7F5, #3E3B78)',
  '--ledger-age-1': 'light-dark(#8D88EA, #6A65C4)',
  '--ledger-age-2': 'light-dark(#E8A33D, #D79A3E)',
  '--ledger-age-3': 'light-dark(#CF3B3B, #EF6A6A)',
} as CSSProperties;

const BRAND = 'var(--ledger-brand)';
const PHONE = '@media (max-width: 767px)';
const STACK = '@media (max-width: 1023px)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

// light-dark() literals inside stylex.create are downleveled into an undefined
// polyfill by the build, so brand colors arrive through BRAND_VARS instead.
const s = stylex.create({
  root: {display: 'contents', fontSize: '0.875rem', lineHeight: '20px'},
  mark: {width: 26, height: 26, display: 'block'},
  navItems: {
    position: 'relative',
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: {default: 'center', [PHONE]: 'stretch'},
    gap: 2,
    marginInlineStart: {default: 12, [PHONE]: 0},
  },
  navItem: {
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  underline: {
    display: {default: 'block', [PHONE]: 'none'},
    position: 'absolute',
    bottom: -11,
    height: 2,
    borderRadius: 'var(--radius-full)',
    backgroundColor: BRAND,
    transitionProperty: 'transform, width',
    transitionTimingFunction: 'var(--ease-standard)',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    insetInlineStart: 0,
  },
  underlineAt: (x: number, width: number) => ({transform: \`translateX(\${x}px)\`, width}),
  navSearch: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 8,
    width: {default: 240, [STACK]: 150},
    height: 32,
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    cursor: 'pointer',
    outline: FOCUS,
  },
  phoneOnly: {display: {default: 'none', [PHONE]: 'inline-flex'}},
  grow: {flexGrow: 1, minWidth: 0, textAlign: 'start'},

  page: {
    maxWidth: 1160,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingTop: {default: 32, [PHONE]: 20},
    paddingBottom: 64,
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 32, [PHONE]: 24},
  },
  head: {display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap'},
  title: {fontSize: '1.5rem', lineHeight: '30px', letterSpacing: '-0.015em'},

  hero: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 320px', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 56,
    rowGap: 32,
  },
  figure: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: '2.5rem', [PHONE]: '2rem'},
    lineHeight: 1.1,
    fontWeight: 600,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  up: {color: 'var(--color-text-success)', fontWeight: 500},
  chart: {
    position: 'relative',
    height: 224,
    marginTop: 20,
    touchAction: 'pan-y',
    outline: FOCUS,
    outlineOffset: 4,
    borderRadius: 'var(--radius-inner)',
  },
  chartSvg: {width: '100%', height: '100%', display: 'block', overflow: 'visible'},
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: 10,
    fontSize: '0.75rem',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  chartDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    marginInlineStart: -5,
    marginTop: -5,
    borderRadius: 'var(--radius-full)',
    backgroundColor: BRAND,
    boxShadow: '0 0 0 3px var(--color-background-surface)',
    pointerEvents: 'none',
  },
  at: (x: string, y: string) => ({insetInlineStart: x, top: y}),
  crosshair: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
    pointerEvents: 'none',
  },
  legend: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  legendLine: {width: 14, height: 2, borderRadius: 2, backgroundColor: BRAND},
  legendPrevious: {backgroundColor: 'var(--color-text-disabled)'},

  close: {display: 'flex', flexDirection: 'column', gap: 12},
  closeSteps: {display: 'flex', gap: 4},
  closeStep: {
    flexGrow: 1,
    height: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-overlay-pressed)',
    transitionProperty: 'background-color',
    transitionDuration: '180ms',
  },
  closeStepDone: {backgroundColor: BRAND},
  checklist: {listStyle: 'none', margin: 0, padding: 0},
  checkItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderBottomWidth: {default: 1, ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },

  aging: {display: 'flex', gap: 3, height: 36},
  agingSeg: {
    minWidth: 28,
    borderWidth: 0,
    padding: 0,
    borderRadius: 'var(--radius-inner)',
    cursor: 'pointer',
    opacity: {default: 1, ':hover': 0.85},
    outline: FOCUS,
    outlineOffset: 2,
    transitionProperty: 'flex-grow, opacity',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  agingGrow: (value: number, color: string) => ({flexGrow: value, flexBasis: 0, backgroundColor: color}),
  dimmed: {opacity: {default: 0.3, ':hover': 0.6}},
  agingKeys: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    gap: 12,
  },
  agingKey: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    padding: 8,
    marginInlineStart: -8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'var(--font-family-body)',
    cursor: 'pointer',
    outline: FOCUS,
  },
  agingKeyOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  agingLabel: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  swatch: {width: 8, height: 8, borderRadius: 2},
  fill: (color: string) => ({backgroundColor: color}),
  agingValue: {fontSize: '1rem', lineHeight: '22px', fontWeight: 600, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', paddingInlineStart: 14},

  // ---- ledger rows ----
  tableHead: {
    display: {default: 'grid', [PHONE]: 'none'},
    alignItems: 'center',
    columnGap: 16,
    height: 32,
    fontSize: '0.75rem',
    color: 'var(--color-text-secondary)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rows: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    display: 'grid',
    alignItems: 'center',
    columnGap: 16,
    rowGap: 4,
    minHeight: 56,
    paddingBlock: {default: 6, [PHONE]: 12},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  invoiceCols: {
    gridTemplateColumns: {
      default: 'minmax(0, 1.6fr) 96px minmax(0, 1fr) 104px 208px',
      [PHONE]: 'minmax(0, 1fr) auto',
    },
  },
  customerCols: {
    gridTemplateColumns: {
      default: 'minmax(0, 1.6fr) 104px 96px 104px 104px',
      [PHONE]: 'minmax(0, 1fr) auto',
    },
  },
  customerRow: {
    width: '100%',
    borderWidth: 0,
    borderBottomWidth: 1,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'var(--font-family-body)',
    color: 'var(--color-text-primary)',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  who: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  name: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontWeight: 500,
    fontSize: '0.875rem',
    color: 'var(--color-text-primary)',
  },
  cell: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  wide: {display: {default: 'block', [PHONE]: 'none'}},
  narrow: {display: {default: 'none', [PHONE]: 'block'}},
  amount: {
    textAlign: 'end',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  end: {display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4},
  endHead: {textAlign: 'end'},
  spanPhone: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, justifyContent: {default: 'flex-end', [PHONE]: 'flex-start'}},
  state: {display: 'inline-flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap'},
  stateLate: {color: 'var(--color-text-error)'},
  statePaid: {color: 'var(--color-text-success)'},
  sent: {display: 'inline-flex', alignItems: 'center', gap: 5, paddingInline: 8, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  spark: {display: 'block', width: 80, height: 24},
  empty: {paddingBlock: 48},

  // ---- reports ----
  reports: {
    display: 'grid',
    gridTemplateColumns: {default: '300px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 48,
    rowGap: 24,
  },
  reportPick: {
    display: 'block',
    width: '100%',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
  },
  reportOn: {backgroundColor: 'var(--ledger-brand-soft)', fontWeight: 600},
  bars: {display: 'grid', gridTemplateColumns: {default: '112px minmax(0, 1fr) 72px', [PHONE]: '84px minmax(0, 1fr) 60px'}, columnGap: 12, rowGap: 14, alignItems: 'center', fontSize: '0.8125rem'},
  barTrack: {height: 24, borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  bar: {display: 'block', height: '100%', borderRadius: 'var(--radius-inner)', backgroundColor: BRAND},
  barWidth: (pct: number) => ({width: \`\${pct}%\`}),

  // ---- settings ----
  settings: {
    display: 'grid',
    gridTemplateColumns: {default: '260px minmax(0, 520px)', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 64,
    rowGap: 16,
    paddingBottom: 32,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  steps: {listStyle: 'none', margin: 0, padding: 0},
  step: {position: 'relative', display: 'flex', alignItems: 'center', gap: 16, minHeight: 60, paddingInlineStart: 28},
  stepRail: {
    position: 'absolute',
    insetInlineStart: 6,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'var(--color-border)',
  },
  stepRailFirst: {top: '50%'},
  stepRailLast: {bottom: '50%'},
  stepDot: {
    position: 'absolute',
    insetInlineStart: 0,
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-surface)',
  },
  stepDotOn: {borderColor: BRAND, backgroundColor: BRAND},
  form: {display: 'flex', flexDirection: 'column', gap: 16},
  formFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  drawerBody: {paddingBlock: 4, display: 'flex', flexDirection: 'column', gap: 24},
});

const AGE_COLORS = ['var(--ledger-age-0)', 'var(--ledger-age-1)', 'var(--ledger-age-2)', 'var(--ledger-age-3)'];

// ============= PIECES =============

/** Three ledger rules, the last one carried forward. */
function LedgerMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" style={{fill: BRAND}} />
      <path d="M7 8.5h7M7 13h9.5M7 17.5h12" strokeWidth="2.4" strokeLinecap="round" style={{stroke: 'var(--ledger-on-brand)'}} />
    </svg>
  );
}

const TONES = ['blue', 'teal', 'purple', 'orange', 'pink', 'green'] as const;

/** Avatar with a stable tint per name, drawn from the categorical tokens. */
function Tinted({name, ...props}: AvatarProps & {name: string}) {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  const tone = TONES[sum % TONES.length];
  return (
    <Avatar
      name={name}
      {...props}
      style={
        {
          '--color-neutral': \`var(--color-background-\${tone})\`,
          '--color-text-secondary': \`var(--color-text-\${tone})\`,
        } as CSSProperties
      }
    />
  );
}

function NavItems({active, onOpen}: {active: SectionId; onOpen: (id: SectionId) => void}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({x: 0, width: 0});

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const item = list.querySelector<HTMLElement>('[aria-current="page"]');
      if (item) setBox({x: item.offsetLeft + 10, width: Math.max(0, item.offsetWidth - 20)});
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [active]);

  return (
    <div ref={listRef} {...stylex.props(s.navItems)}>
      {SECTIONS.map(section => (
        <TopNavItem
          key={section.id}
          label={section.label}
          href={\`#\${section.id}\`}
          isSelected={section.id === active}
          xstyle={s.navItem}
          onClick={event => {
            event.preventDefault();
            onOpen(section.id);
          }}
        />
      ))}
      <span aria-hidden="true" {...stylex.props(s.underline, s.underlineAt(box.x, box.width))} />
    </div>
  );
}

function RevenueChart({range}: {range: Range}) {
  const [hover, setHover] = useState<number | null>(null);
  const {points} = range;
  const last = points.length - 1;
  const index = Math.min(hover ?? last, last);
  const max = Math.max(...points.map(p => Math.max(p.value, p.previous))) * 1.05;
  const x = (i: number) => (i / last) * 100;
  const y = (v: number) => 100 - (v / max) * 100;
  const path = (key: 'value' | 'previous') =>
    points.map((p, i) => \`\${i ? 'L' : 'M'}\${x(i).toFixed(2)} \${y(p[key]).toFixed(2)}\`).join('');
  const point = points[index];
  const change = (point.value / point.previous - 1) * 100;

  return (
    <div>
      <VStack gap={1}>
        <Text color="secondary">{range.caption}</Text>
        <span {...stylex.props(s.figure)}>{usd(point.value)}</span>
        <HStack gap={4} wrap="wrap">
          <span {...stylex.props(s.legend)}>
            <span {...stylex.props(s.legendLine)} />
            {point.label}
            <span {...stylex.props(s.up)}>{change >= 0 ? '+' : '−'}{Math.abs(change).toFixed(1)}%</span>
          </span>
          <span {...stylex.props(s.legend)}>
            <span {...stylex.props(s.legendLine, s.legendPrevious)} />
            {range.previousLabel} {usd(point.previous)}
          </span>
        </HStack>
      </VStack>
      <div
        role="slider"
        tabIndex={0}
        aria-label={\`\${range.caption}, by date\`}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={\`\${point.label}: \${usd(point.value)}, \${range.previousLabel} \${usd(point.previous)}\`}
        onPointerMove={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - rect.left) / rect.width;
          setHover(Math.min(last, Math.max(0, Math.round(ratio * last))));
        }}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={event => {
          const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
          if (!step) return;
          event.preventDefault();
          setHover(Math.min(last, Math.max(0, index + step)));
        }}
        {...stylex.props(s.chart)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.chartSvg)}>
          <defs>
            <linearGradient id="ledger-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{stopColor: BRAND}} stopOpacity="0.2" />
              <stop offset="1" style={{stopColor: BRAND}} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 33.3, 66.6, 100].map(line => (
            <line key={line} x1="0" x2="100" y1={line} y2={line} style={{stroke: 'var(--color-border)'}} strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={\`\${path('value')}L100 100L0 100Z\`} fill="url(#ledger-area)" />
          <path d={path('previous')} fill="none" style={{stroke: 'var(--color-text-disabled)'}} strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <path d={path('value')} fill="none" style={{stroke: BRAND}} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {hover !== null && <span {...stylex.props(s.crosshair, s.at(\`\${x(index)}%\`, '0'))} />}
        <span {...stylex.props(s.chartDot, s.at(\`\${x(index)}%\`, \`\${y(point.value)}%\`))} />
      </div>
      <div {...stylex.props(s.axis)}>
        {[0, Math.round(last / 3), Math.round((last * 2) / 3), last].map(i => (
          <span key={i}>{points[i].label}</span>
        ))}
      </div>
    </div>
  );
}

/** A receipt-corner glyph whose fill says how settled the invoice is. */
function InvoiceState({invoice}: {invoice: Invoice}) {
  const late = isLate(invoice);
  const label =
    invoice.status === 'paid'
      ? 'Paid'
      : invoice.status === 'draft'
        ? 'Draft'
        : late
          ? \`\${invoice.daysLate} days late\`
          : \`Due \${invoice.due}\`;
  return (
    <span {...stylex.props(s.cell, s.state, late && s.stateLate, invoice.status === 'paid' && s.statePaid)}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <circle
          cx="6"
          cy="6"
          r="4.75"
          fill={invoice.status === 'paid' ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray={invoice.status === 'draft' ? '2 2' : undefined}
        />
        {invoice.status === 'open' && <path d="M6 3.4V6l1.8 1" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}
      </svg>
      {label}
    </span>
  );
}

function InvoiceRows({
  invoices,
  onPaid,
  onRemind,
  onIssue,
  empty,
}: {
  invoices: Invoice[];
  onPaid: (id: string) => void;
  onRemind: (id: string) => void;
  onIssue: (id: string) => void;
  empty: ReactNode;
}) {
  if (invoices.length === 0) return <div {...stylex.props(s.empty)}>{empty}</div>;
  return (
    <div>
      <div aria-hidden="true" {...stylex.props(s.tableHead, s.invoiceCols)}>
        <span>Customer</span>
        <span>Invoice</span>
        <span>Status</span>
        <span {...stylex.props(s.endHead)}>Amount</span>
        <span />
      </div>
      <ul {...stylex.props(s.rows)}>
        {invoices.map(invoice => {
          const customer = customerOf(invoice.customerId);
          return (
            <li key={invoice.id} {...stylex.props(s.row, s.invoiceCols)}>
              <span {...stylex.props(s.who)}>
                <Tinted name={customer.name} size="md" shape="rounded" alt="" />
                <span {...stylex.props(s.name)}>{customer.name}</span>
              </span>
              <span {...stylex.props(s.cell, s.wide)}>{invoice.id}</span>
              <span {...stylex.props(s.wide)}><InvoiceState invoice={invoice} /></span>
              <span {...stylex.props(s.amount)}>{usd(invoice.amount)}</span>
              <span {...stylex.props(s.end, s.spanPhone)}>
                <span {...stylex.props(s.narrow, s.grow)}><InvoiceState invoice={invoice} /></span>
                {isLate(invoice) &&
                  (invoice.wasReminded ? (
                    <span {...stylex.props(s.sent)}>
                      <Icon icon={CheckIcon} size="xsm" color="inherit" />
                      Reminded
                    </span>
                  ) : (
                    <Button label="Remind" size="sm" variant="ghost" onClick={() => onRemind(invoice.id)} />
                  ))}
                {invoice.status === 'open' && (
                  <Button label="Mark paid" size="sm" variant="secondary" onClick={() => onPaid(invoice.id)} />
                )}
                {invoice.status === 'draft' && (
                  <Button label="Send invoice" size="sm" variant="secondary" onClick={() => onIssue(invoice.id)} />
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Spark({values}: {values: number[]}) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const d = values
    .map((v, i) => \`\${i ? 'L' : 'M'}\${(i / (values.length - 1)) * 76 + 2} \${21 - ((v - min) / span) * 18}\`)
    .join('');
  const isDown = values[values.length - 1] < values[0];
  return (
    <svg viewBox="0 0 80 24" aria-hidden="true" {...stylex.props(s.spark)}>
      <path d={d} fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{stroke: isDown ? 'var(--ledger-age-3)' : BRAND}} />
    </svg>
  );
}

function PageHead({title, detail, children}: {title: string; detail: string; children?: ReactNode}) {
  return (
    <header {...stylex.props(s.head)}>
      <div {...stylex.props(s.grow)}>
        <Heading level={1} xstyle={s.title}>{title}</Heading>
        <Text color="secondary">{detail}</Text>
      </div>
      {children}
    </header>
  );
}

function NewInvoiceDialog({isOpen, onClose, onCreate}: {isOpen: boolean; onClose: () => void; onCreate: (customerId: string, amount: number) => void}) {
  const [customerId, setCustomerId] = useState('c1');
  const [amount, setAmount] = useState('');
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const parsed = Number(amount.replace(/[$,\\s]/g, ''));
  const isValid = Number.isFinite(parsed) && parsed > 0;
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={420} purpose="form">
      <Layout
        header={<DialogHeader title="New invoice" onOpenChange={open => !open && onClose()} />}
        content={
          <LayoutContent>
      <div {...stylex.props(s.form)}>
        <Selector label="Customer" value={customerId} onChange={setCustomerId} options={CUSTOMERS.map(c => ({value: c.id, label: c.name}))} />
        <TextInput
          label="Amount (USD)"
          placeholder="2,400"
          value={amount}
          onChange={setAmount}
          status={wasSubmitted && !isValid ? {type: 'error', message: 'Enter an amount above zero'} : undefined}
        />
        <div {...stylex.props(s.formFoot)}>
          <Button label="Cancel" variant="ghost" onClick={onClose} />
          <Button
            label="Save draft"
            variant="primary"
            onClick={() => {
              setWasSubmitted(true);
              if (!isValid) return;
              onCreate(customerId, parsed);
              setAmount('');
              setWasSubmitted(false);
            }}
          />
        </div>
      </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}

function CustomerDrawer({customer, invoices, onClose}: {customer: Customer | null; invoices: Invoice[]; onClose: () => void}) {
  const own = customer ? invoices.filter(i => i.customerId === customer.id) : [];
  return (
    <Drawer isOpen={customer !== null} onOpenChange={open => !open && onClose()} label={customer?.name ?? 'Customer'} width={400}>
      {customer && (
        <Layout
          header={<DrawerHeader title={customer.name} subtitle={\`\${customer.plan} · \${usd(customer.mrr)} a month\`} onOpenChange={open => !open && onClose()} hasDivider />}
          content={
            <LayoutContent>
          <div {...stylex.props(s.drawerBody)}>
            <span {...stylex.props(s.who)}>
              <Tinted name={customer.contact} size="md" />
              <span>
                <Text weight="medium" display="block">{customer.contact}</Text>
                <Text type="supporting">Billing contact</Text>
              </span>
            </span>
            <div>
              <Heading level={3}>Invoices</Heading>
              <ul {...stylex.props(s.rows)}>
                {own.map(invoice => (
                  <li key={invoice.id} {...stylex.props(s.row)} style={{gridTemplateColumns: '80px 1fr auto'}}>
                    <span {...stylex.props(s.cell)}>{invoice.id}</span>
                    <InvoiceState invoice={invoice} />
                    <span {...stylex.props(s.amount)}>{usd(invoice.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
            </LayoutContent>
          }
        />
      )}
    </Drawer>
  );
}

function SettingsView() {
  const [saved, setSaved] = useState({name: 'Acme Corp', email: 'billing@acme.example', steps: [-3, 0, 7]});
  const [form, setForm] = useState(saved);
  const isDirty = JSON.stringify(form) !== JSON.stringify(saved);
  const emailError = !/^\\S+@\\S+\\.\\S+$/.test(form.email);
  return (
    <>
      <PageHead title="Settings" detail="Shown on every invoice you send">
        <HStack gap={2}>
          {isDirty && <Button label="Discard" variant="ghost" onClick={() => setForm(saved)} />}
          <Button label={isDirty ? 'Save changes' : 'Saved'} variant="primary" isDisabled={!isDirty || emailError || !form.name.trim()} onClick={() => setSaved(form)} />
        </HStack>
      </PageHead>
      <section {...stylex.props(s.settings)}>
        <div>
          <Heading level={2}>Business profile</Heading>
          <Text color="secondary">The name and reply address customers see.</Text>
        </div>
        <div {...stylex.props(s.form)}>
          <TextInput label="Business name" value={form.name} onChange={name => setForm(f => ({...f, name}))} />
          <TextInput
            label="Reply-to email"
            type="email"
            value={form.email}
            onChange={email => setForm(f => ({...f, email}))}
            status={emailError ? {type: 'error', message: 'Enter a full email address'} : undefined}
          />
        </div>
      </section>
      <section {...stylex.props(s.settings)}>
        <div>
          <Heading level={2}>Payment reminders</Heading>
          <Text color="secondary">Sent automatically until the invoice is paid.</Text>
        </div>
        <ol {...stylex.props(s.steps)}>
          {DUNNING.map((step, i) => {
            const isOn = form.steps.includes(step.day);
            return (
              <li key={step.day} {...stylex.props(s.step)}>
                <span {...stylex.props(s.stepRail, i === 0 && s.stepRailFirst, i === DUNNING.length - 1 && s.stepRailLast)} />
                <span {...stylex.props(s.stepDot, isOn && s.stepDotOn)} />
                <span {...stylex.props(s.grow)}>
                  <Text weight="medium" display="block">{step.label}</Text>
                  <Text type="supporting" display="block">{step.detail}</Text>
                </span>
                <Switch
                  label={\`Send the \${step.label.toLowerCase()} reminder\`}
                  isLabelHidden
                  value={isOn}
                  onChange={on =>
                    setForm(f => ({
                      ...f,
                      steps: DUNNING.map(d => d.day).filter(d => (d === step.day ? on : f.steps.includes(d))),
                    }))
                  }
                />
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

function ReportsView() {
  const [reports, setReports] = useState(INITIAL_REPORTS);
  const [activeId, setActiveId] = useState('plan');
  const report = reports.find(r => r.id === activeId) ?? reports[0];
  const max = Math.max(...report.bars.map(b => b.value));
  const format = (v: number) => (report.unit === 'usd' ? usd(v) : report.unit === 'days' ? \`\${v} days\` : \`\${v}%\`);
  return (
    <>
      <PageHead title="Reports" detail={\`\${reports.filter(r => r.isScheduled).length} of \${reports.length} are emailed on the 1st\`} />
      <div {...stylex.props(s.reports)}>
        <nav aria-label="Saved reports">
          {reports.map(r => (
            <button key={r.id} type="button" aria-current={r.id === activeId ? 'true' : undefined} onClick={() => setActiveId(r.id)} {...stylex.props(s.reportPick, r.id === activeId && s.reportOn)}>
              {r.name}
            </button>
          ))}
        </nav>
        <VStack gap={6}>
          <VStack gap={1}>
            <Heading level={2}>{report.name}</Heading>
            <Text color="secondary">{report.summary}</Text>
          </VStack>
          <div {...stylex.props(s.bars)}>
            {report.bars.map(bar => (
              <div key={bar.label} style={{display: 'contents'}}>
                <span>{bar.label}</span>
                <span {...stylex.props(s.barTrack)}>
                  <span {...stylex.props(s.bar, s.barWidth((bar.value / max) * 100))} />
                </span>
                <span {...stylex.props(s.amount)}>{format(bar.value)}</span>
              </div>
            ))}
          </div>
          <Switch
            label="Email this report on the 1st of each month"
            value={report.isScheduled}
            onChange={isScheduled => setReports(prev => prev.map(r => (r.id === report.id ? {...r, isScheduled} : r)))}
          />
        </VStack>
      </div>
    </>
  );
}

// ============= PAGE =============

export default function ShellTopNavTemplate() {
  const [section, setSection] = useState<SectionId>('overview');
  const [invoices, setInvoices] = useState(INITIAL_INVOICES);
  const [checklist, setChecklist] = useState(INITIAL_CHECKLIST);
  const [rangeId, setRangeId] = useState<RangeId>('month');
  const [bucket, setBucket] = useState<string | null>(null);
  const [invoiceTab, setInvoiceTab] = useState('open');
  const [customerQuery, setCustomerQuery] = useState('');
  const [openCustomer, setOpenCustomer] = useState<Customer | null>(null);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsPaletteOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const patch = (id: string, change: Partial<Invoice>) =>
    setInvoices(prev => prev.map(i => (i.id === id ? {...i, ...change} : i)));
  const rowActions = {
    onPaid: (id: string) => patch(id, {status: 'paid', daysLate: 0}),
    onRemind: (id: string) => patch(id, {wasReminded: true}),
    onIssue: (id: string) => patch(id, {status: 'open'}),
  };

  const open = invoices.filter(i => i.status === 'open');
  const outstanding = open.reduce((sum, i) => sum + i.amount, 0);
  const activeBucket = AGING.find(b => b.id === bucket);
  const attention = open
    .filter(i => (activeBucket ? activeBucket.match(i) : i.daysLate > 0))
    .sort((a, b) => b.daysLate - a.daysLate);
  const owedBy = (id: string) => open.filter(i => i.customerId === id).reduce((sum, i) => sum + i.amount, 0);
  const doneCount = checklist.filter(item => item.isDone).length;

  const tabs = [
    {id: 'open', label: 'Open', match: (i: Invoice) => i.status === 'open'},
    {id: 'late', label: 'Late', match: isLate},
    {id: 'draft', label: 'Drafts', match: (i: Invoice) => i.status === 'draft'},
    {id: 'paid', label: 'Paid', match: (i: Invoice) => i.status === 'paid'},
  ];
  const tab = tabs.find(t => t.id === invoiceTab) ?? tabs[0];

  const customers = CUSTOMERS.filter(c =>
    \`\${c.name} \${c.contact} \${c.plan}\`.toLowerCase().includes(customerQuery.trim().toLowerCase()),
  );

  const searchSource = useMemo(
    () =>
      createStaticSource([
        ...SECTIONS.map(item => ({id: \`go:\${item.id}\`, label: \`Go to \${item.label}\`})),
        ...CUSTOMERS.map(c => ({id: \`customer:\${c.id}\`, label: c.name})),
        ...invoices.map(i => ({id: \`invoice:\${i.id}\`, label: \`\${i.id} · \${customerOf(i.customerId).name}\`})),
      ]),
    [invoices],
  );

  const runCommand = (value: string) => {
    const [kind, id] = value.split(':');
    if (kind === 'go') setSection(id as SectionId);
    if (kind === 'customer') {
      setSection('customers');
      setOpenCustomer(customerOf(id));
    }
    if (kind === 'invoice') {
      const invoice = invoices.find(i => i.id === id);
      setSection('invoices');
      if (invoice) setInvoiceTab(invoice.status);
    }
    setIsPaletteOpen(false);
  };

  const newInvoice = (
    <Button label="New invoice" variant="primary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setIsCreating(true)} />
  );

  const topNav = (
    <TopNav
      label="Ledgerline"
      heading={<TopNavHeading logo={<LedgerMark />} heading="Ledgerline" />}
      startContent={<NavItems active={section} onOpen={setSection} />}
      endContent={
        <>
          <button type="button" onClick={() => setIsPaletteOpen(true)} {...stylex.props(s.navSearch)}>
            <Icon icon={SearchIcon} size="sm" color="inherit" />
            <span {...stylex.props(s.grow)}>Search</span>
            <Kbd keys="mod+k" />
          </button>
          <span {...stylex.props(s.phoneOnly)}>
            <IconButton label="Search" variant="ghost" icon={<Icon icon={SearchIcon} size="sm" />} onClick={() => setIsPaletteOpen(true)} />
          </span>
          <Tinted name="Dana Whitfield" size={32} tooltip />
        </>
      }
    />
  );

  return (
    <div {...stylex.props(s.root)} style={BRAND_VARS}>
      <AppShell variant="section" topNav={topNav} contentPadding={0}>
        <div {...stylex.props(s.page)}>
          {section === 'overview' && (
            <>
              <PageHead title="June 2026" detail="Books close Tuesday, June 30">
                <HStack gap={2} wrap="wrap">
                  <SegmentedControl label="Time range" value={rangeId} onChange={v => setRangeId(v as RangeId)}>
                    {(Object.keys(RANGES) as RangeId[]).map(id => (
                      <SegmentedControlItem key={id} value={id} label={RANGES[id].label} />
                    ))}
                  </SegmentedControl>
                  {newInvoice}
                </HStack>
              </PageHead>
              <div {...stylex.props(s.hero)}>
                <RevenueChart range={RANGES[rangeId]} />
                <section aria-label="Month-end close" {...stylex.props(s.close)}>
                  <HStack gap={2} style={{justifyContent: 'space-between', alignItems: 'baseline'}}>
                    <Heading level={2}>June close</Heading>
                    <Text type="supporting" hasTabularNumbers>
                      {doneCount === checklist.length ? 'Ready to lock' : \`\${doneCount} of \${checklist.length} done\`}
                    </Text>
                  </HStack>
                  <div aria-hidden="true" {...stylex.props(s.closeSteps)}>
                    {checklist.map((item, i) => (
                      <span key={item.id} {...stylex.props(s.closeStep, i < doneCount && s.closeStepDone)} />
                    ))}
                  </div>
                  <ul {...stylex.props(s.checklist)}>
                    {checklist.map(item => (
                      <li key={item.id} {...stylex.props(s.checkItem)}>
                        <span {...stylex.props(s.grow)}>
                          <CheckboxInput
                            label={item.label}
                            value={item.isDone}
                            onChange={isDone => setChecklist(prev => prev.map(c => (c.id === item.id ? {...c, isDone} : c)))}
                          />
                        </span>
                        <Tinted name={item.owner} size="sm" tooltip />
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
              <VStack gap={4}>
                <HStack gap={2} style={{justifyContent: 'space-between', alignItems: 'baseline'}}>
                  <Heading level={2}>Outstanding</Heading>
                  <Text weight="semibold" hasTabularNumbers>{usd(outstanding)}</Text>
                </HStack>
                <div {...stylex.props(s.aging)}>
                  {AGING.map((b, i) => {
                    const total = open.filter(b.match).reduce((sum, inv) => sum + inv.amount, 0);
                    if (total === 0) return null;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        aria-label={\`\${b.label}: \${usd(total)}\`}
                        aria-pressed={bucket === b.id}
                        onClick={() => setBucket(bucket === b.id ? null : b.id)}
                        {...stylex.props(s.agingSeg, s.agingGrow(total, AGE_COLORS[i]), bucket !== null && bucket !== b.id && s.dimmed)}
                      />
                    );
                  })}
                </div>
                <div {...stylex.props(s.agingKeys)}>
                  {AGING.map((b, i) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-pressed={bucket === b.id}
                      onClick={() => setBucket(bucket === b.id ? null : b.id)}
                      {...stylex.props(s.agingKey, bucket === b.id && s.agingKeyOn)}>
                      <span {...stylex.props(s.agingLabel)}>
                        <span {...stylex.props(s.swatch, s.fill(AGE_COLORS[i]))} />
                        {b.label}
                      </span>
                      <span {...stylex.props(s.agingValue)}>
                        {usd(open.filter(b.match).reduce((sum, inv) => sum + inv.amount, 0))}
                      </span>
                    </button>
                  ))}
                </div>
              </VStack>
              <section>
                <Heading level={2}>{activeBucket ? activeBucket.label : 'Needs chasing'}</Heading>
                <InvoiceRows
                  invoices={attention}
                  {...rowActions}
                  empty={<EmptyState isCompact title="Nothing to chase" description="Every invoice in this group is settled." />}
                />
              </section>
            </>
          )}

          {section === 'customers' && (
            <>
              <PageHead title="Customers" detail={\`\${CUSTOMERS.length} active · \${usd(CUSTOMERS.reduce((sum, c) => sum + c.mrr, 0))} a month\`}>
                <TextInput label="Find a customer" isLabelHidden hasClear startIcon={SearchIcon} placeholder="Name, contact or plan" value={customerQuery} onChange={setCustomerQuery} width={260} />
              </PageHead>
              {customers.length === 0 ? (
                <div {...stylex.props(s.empty)}>
                  <EmptyState title="No customer matches" description={\`Nothing found for “\${customerQuery.trim()}”.\`} actions={<Button label="Clear search" variant="secondary" onClick={() => setCustomerQuery('')} />} />
                </div>
              ) : (
                <div>
                  <div aria-hidden="true" {...stylex.props(s.tableHead, s.customerCols)}>
                    <span>Customer</span>
                    <span>Plan</span>
                    <span>6 months</span>
                    <span {...stylex.props(s.endHead)}>Monthly</span>
                    <span {...stylex.props(s.endHead)}>Owes</span>
                  </div>
                  {customers.map(c => {
                    const owed = owedBy(c.id);
                    return (
                      <button key={c.id} type="button" onClick={() => setOpenCustomer(c)} {...stylex.props(s.row, s.customerRow, s.customerCols)}>
                        <span {...stylex.props(s.who)}>
                          <Tinted name={c.name} size="md" shape="rounded" alt="" />
                          <span {...stylex.props(s.grow)}>
                            <span {...stylex.props(s.name)} style={{display: 'block'}}>{c.name}</span>
                            <span {...stylex.props(s.cell)}>{c.contact}</span>
                          </span>
                        </span>
                        <span {...stylex.props(s.cell, s.wide)}>{c.plan}</span>
                        <span {...stylex.props(s.wide)}><Spark values={c.trend} /></span>
                        <span {...stylex.props(s.amount)}>{usd(c.mrr)}</span>
                        <span {...stylex.props(s.cell, s.wide, s.endHead)}>{owed ? usd(owed) : 'Nothing'}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {section === 'invoices' && (
            <>
              <PageHead title="Invoices" detail={\`\${usd(outstanding)} outstanding across \${open.length} invoices\`}>{newInvoice}</PageHead>
              <div>
                <TabList value={invoiceTab} onChange={setInvoiceTab} hasDivider aria-label="Invoice status">
                  {tabs.map(t => (
                    <Tab key={t.id} value={t.id} label={\`\${t.label} \${invoices.filter(t.match).length}\`} />
                  ))}
                </TabList>
                <InvoiceRows
                  invoices={invoices.filter(tab.match)}
                  {...rowActions}
                  empty={<EmptyState title={\`No \${tab.label.toLowerCase()} invoices\`} description="They appear here as soon as there are any." />}
                />
              </div>
            </>
          )}

          {section === 'reports' && <ReportsView />}
          {section === 'settings' && <SettingsView />}
        </div>
      </AppShell>

      <CommandPalette
        isOpen={isPaletteOpen}
        onOpenChange={setIsPaletteOpen}
        searchSource={searchSource}
        onValueChange={runCommand}
        label="Search Ledgerline"
      />
      <CustomerDrawer customer={openCustomer} invoices={invoices} onClose={() => setOpenCustomer(null)} />
      <NewInvoiceDialog
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        onCreate={(customerId, amount) => {
          setInvoices(prev => [
            {id: \`INV-\${3125 + prev.length - INITIAL_INVOICES.length}\`, customerId, amount, due: 'Jul 26', daysLate: -30, status: 'draft'},
            ...prev,
          ]);
          setIsCreating(false);
          setSection('invoices');
          setInvoiceTab('draft');
        }}
      />
    </div>
  );
}
`;export{e as default};