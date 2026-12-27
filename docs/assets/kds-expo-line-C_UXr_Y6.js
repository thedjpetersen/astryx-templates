var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * KDS Expo Line — the kitchen display an expeditor reads from across the pass.
 *
 * Frame: LayoutHeader (mark, station pills, clock) | LayoutContent: a grid of
 * fire tickets, oldest first | LayoutPanel 288: all-day counts, sold out, and
 * bumped tickets.
 *
 * One list of tickets drives everything. Plating a dish, firing a course,
 * bumping, or recalling changes the station counts, the all-day counts, and the
 * ticket footers together. The service clock runs from a fixed start time.
 *
 * Responsive contract:
 * - >=1100px: ticket grid beside the all-day panel.
 * - <1100px: the panel moves into a Drawer behind the "All day" button.
 * - <=640px: one ticket per row; station pills take their own scrolling row.
 *
 * Container policy: each ticket is a bordered slip; the panel is plain rows.
 *
 * Fixture policy: eight tickets at 7:42 PM, two already bumped. No wall clock
 * or randomness.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {CheckIcon, FlameIcon, ShoppingBagIcon, TriangleAlertIcon} from 'lucide-react';

// ============= MODEL =============
// Times are seconds before or after 7:42:00 PM.

const SERVICE_START = 19 * 3600 + 42 * 60;
const TICKET_TARGET = 15 * 60;

type StationId = 'grill' | 'saute' | 'fry' | 'cold';

const STATIONS: {id: StationId; label: string}[] = [
  {id: 'grill', label: 'Grill'},
  {id: 'saute', label: 'Sauté'},
  {id: 'fry', label: 'Fry'},
  {id: 'cold', label: 'Cold'},
];

interface Dish {
  name: string;
  station: StationId;
  /** Cook time once fired, seconds. */
  cook: number;
}

const MENU = {
  ribeye: {name: 'Ribeye', station: 'grill', cook: 840},
  burger: {name: 'Vine burger', station: 'grill', cook: 540},
  halibut: {name: 'Halibut', station: 'saute', cook: 660},
  gnocchi: {name: 'Gnocchi', station: 'saute', cook: 480},
  mussels: {name: 'Mussels', station: 'saute', cook: 420},
  fries: {name: 'Fries', station: 'fry', cook: 240},
  calamari: {name: 'Calamari', station: 'fry', cook: 270},
  caesar: {name: 'Caesar', station: 'cold', cook: 180},
  oysters: {name: 'Oysters', station: 'cold', cook: 200},
  burrata: {name: 'Burrata', station: 'cold', cook: 150},
  duck: {name: 'Duck confit', station: 'saute', cook: 720},
} satisfies Record<string, Dish>;

type DishId = keyof typeof MENU;

interface Line {
  id: string;
  dish: DishId;
  qty: number;
  note?: string;
  allergy?: string;
  isPlated?: boolean;
}

interface Course {
  id: string;
  name: string;
  /** When the course was fired, or null while it is held. */
  firedAt: number | null;
  lines: Line[];
}

interface Ticket {
  id: string;
  table: string;
  isTakeout?: boolean;
  server: string;
  guests?: number;
  openedAt: number;
  isRush?: boolean;
  bumpedAt?: number;
  courses: Course[];
}

const INITIAL: Ticket[] = [
  {
    id: 't21',
    table: 'Table 21',
    server: 'Ana',
    guests: 4,
    openedAt: -1104,
    isRush: true,
    courses: [
      {
        id: 't21-1',
        name: 'Mains',
        firedAt: -790,
        lines: [
          {id: 'a1', dish: 'ribeye', qty: 2, note: 'Medium rare'},
          {id: 'a2', dish: 'halibut', qty: 1, allergy: 'Dairy', note: 'Oil, no butter'},
          {id: 'a3', dish: 'gnocchi', qty: 1, isPlated: true},
          {id: 'a4', dish: 'fries', qty: 2, isPlated: true},
        ],
      },
    ],
  },
  {
    id: 't8',
    table: 'Table 8',
    server: 'Marcus',
    guests: 2,
    openedAt: -947,
    courses: [
      {
        id: 't8-1',
        name: 'Mains',
        firedAt: -512,
        lines: [
          {id: 'b1', dish: 'burger', qty: 1, note: 'Well done'},
          {id: 'b2', dish: 'gnocchi', qty: 1, isPlated: true},
          {id: 'b3', dish: 'fries', qty: 1},
        ],
      },
    ],
  },
  {
    id: 't14',
    table: 'Table 14',
    server: 'Jo',
    guests: 5,
    openedAt: -738,
    courses: [
      {
        id: 't14-1',
        name: 'Starters',
        firedAt: -640,
        lines: [
          {id: 'c1', dish: 'calamari', qty: 2, isPlated: true},
          {id: 'c2', dish: 'burrata', qty: 1, isPlated: true},
        ],
      },
      {
        id: 't14-2',
        name: 'Mains',
        firedAt: -318,
        lines: [
          {id: 'c3', dish: 'ribeye', qty: 1, note: 'Medium'},
          {id: 'c4', dish: 'burger', qty: 3, allergy: 'Sesame', note: 'No bun'},
          {id: 'c5', dish: 'fries', qty: 3},
        ],
      },
    ],
  },
  {
    id: 'k1',
    table: 'Priya N.',
    isTakeout: true,
    server: 'Pickup 7:50',
    openedAt: -684,
    courses: [
      {
        id: 'k1-1',
        name: 'Bag 1',
        firedAt: -436,
        lines: [
          {id: 'd1', dish: 'burger', qty: 2, note: 'Medium'},
          {id: 'd2', dish: 'fries', qty: 2},
          {id: 'd3', dish: 'caesar', qty: 1, isPlated: true},
        ],
      },
    ],
  },
  {
    id: 't3',
    table: 'Table 3',
    server: 'Ana',
    guests: 3,
    openedAt: -431,
    courses: [
      {
        id: 't3-1',
        name: 'Starters',
        firedAt: -205,
        lines: [
          {id: 'e1', dish: 'mussels', qty: 1},
          {id: 'e2', dish: 'oysters', qty: 1, note: 'Dozen'},
        ],
      },
      {
        id: 't3-2',
        name: 'Mains',
        firedAt: null,
        lines: [
          {id: 'e3', dish: 'halibut', qty: 2},
          {id: 'e4', dish: 'ribeye', qty: 1, note: 'Rare'},
        ],
      },
    ],
  },
  {
    id: 't17',
    table: 'Table 17',
    server: 'Marcus',
    guests: 2,
    openedAt: -296,
    courses: [
      {
        id: 't17-1',
        name: 'Starters',
        firedAt: -176,
        lines: [{id: 'f1', dish: 'burrata', qty: 1, allergy: 'Tree nuts', note: 'No pistachio'}],
      },
      {
        id: 't17-2',
        name: 'Mains',
        firedAt: null,
        lines: [
          {id: 'f2', dish: 'gnocchi', qty: 1},
          {id: 'f3', dish: 'halibut', qty: 1},
        ],
      },
    ],
  },
  {
    id: 't5',
    table: 'Table 5',
    server: 'Jo',
    guests: 4,
    openedAt: -152,
    courses: [
      {
        id: 't5-1',
        name: 'Starters',
        firedAt: -88,
        lines: [
          {id: 'g1', dish: 'calamari', qty: 1},
          {id: 'g2', dish: 'caesar', qty: 2, note: 'No anchovy'},
        ],
      },
      {
        id: 't5-2',
        name: 'Mains',
        firedAt: null,
        lines: [
          {id: 'g3', dish: 'burger', qty: 2, note: 'Medium'},
          {id: 'g4', dish: 'ribeye', qty: 2, note: 'Medium rare'},
        ],
      },
    ],
  },
  {
    id: 't11',
    table: 'Table 11',
    server: 'Ana',
    guests: 2,
    openedAt: -47,
    courses: [
      {
        id: 't11-1',
        name: 'Mains',
        firedAt: -20,
        lines: [
          {id: 'h1', dish: 'mussels', qty: 2, allergy: 'Gluten', note: 'No toast'},
          {id: 'h2', dish: 'fries', qty: 1},
        ],
      },
    ],
  },
  {
    id: 't19',
    table: 'Table 19',
    server: 'Jo',
    guests: 2,
    openedAt: -1290,
    bumpedAt: -210,
    courses: [
      {
        id: 't19-1',
        name: 'Mains',
        firedAt: -900,
        lines: [
          {id: 'i1', dish: 'halibut', qty: 1, isPlated: true},
          {id: 'i2', dish: 'ribeye', qty: 1, note: 'Medium', isPlated: true},
        ],
      },
    ],
  },
  {
    id: 't2',
    table: 'Table 2',
    server: 'Marcus',
    guests: 1,
    openedAt: -820,
    bumpedAt: -95,
    courses: [
      {
        id: 't2-1',
        name: 'Mains',
        firedAt: -600,
        lines: [{id: 'j1', dish: 'burger', qty: 1, note: 'Rare', isPlated: true}],
      },
    ],
  },
];

function clock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return \`\${Math.floor(total / 60)}:\${String(total % 60).padStart(2, '0')}\`;
}
function timeOfDay(seconds: number): string {
  const minutes = Math.floor((SERVICE_START + seconds) / 60);
  return \`\${((Math.floor(minutes / 60) + 11) % 12) + 1}:\${String(minutes % 60).padStart(2, '0')} PM\`;
}
function linesOf(ticket: Ticket): Line[] {
  return ticket.courses.flatMap(course => course.lines);
}
type Age = 'fresh' | 'soon' | 'late';
function ageOf(ticket: Ticket, now: number): Age {
  const age = now - ticket.openedAt;
  if (age > TICKET_TARGET) return 'late';
  return age > TICKET_TARGET * 0.7 ? 'soon' : 'fresh';
}
/** Seconds until the slowest unplated dish in the course is up. */
function courseLeft(course: Course, now: number): number {
  if (course.firedAt === null) return 0;
  const firedAt = course.firedAt;
  return Math.max(0, ...course.lines.filter(line => !line.isPlated).map(line => firedAt + MENU[line.dish].cook - now));
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const brandVars = {
  '--kd-brand': 'light-dark(#D9480F, #FF8A4C)',
  '--kd-on-brand': 'light-dark(#FFFFFF, #2A0F02)',
  '--kd-late': 'light-dark(#C42B1C, #C93A2C)',
  '--kd-on-late': '#FFFFFF',
  '--kd-soon': 'light-dark(#FFC53D, #E9AE2B)',
  '--kd-on-soon': '#2B1D00',
  '--kd-ok': 'light-dark(#12803C, #4CC77C)',
  '--kd-on-ok': 'light-dark(#FFFFFF, #062312)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},

  // ---- header ----
  header: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
    minHeight: 36,
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  stations: {
    display: 'flex',
    gap: 'var(--spacing-2)',
    marginInlineStart: {default: 'var(--spacing-4)', [COMPACT]: 'calc(var(--spacing-4) * -1)'},
    marginInlineEnd: {default: 0, [COMPACT]: 'calc(var(--spacing-4) * -1)'},
    paddingInline: {default: 0, [COMPACT]: 'var(--spacing-4)'},
    order: {default: 0, [COMPACT]: 3},
    flexBasis: {default: 'auto', [COMPACT]: 'calc(100% + 32px)'},
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  station: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 36,
    flexShrink: 0,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-background-card)',
      ':hover': {default: 'var(--color-background-card)', [HOVER]: 'var(--color-background-muted)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  stationOn: {
    backgroundColor: {
      default: 'var(--color-background-inverted)',
      ':hover': 'var(--color-background-inverted)',
    },
    borderColor: 'transparent',
    color: 'var(--color-on-accent)',
  },
  stationCount: {fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  time: {
    marginInlineStart: 'auto',
    fontSize: 18,
    lineHeight: '28px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },

  // ---- tickets ----
  rail: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(auto-fill, minmax(256px, 1fr))', [COMPACT]: 'minmax(0, 1fr)'},
    gap: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
  },
  ticket: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-card)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    overflow: 'hidden',
  },
  ticketRush: {borderColor: 'var(--kd-late)', boxShadow: '0 0 0 1px var(--kd-late)'},
  head: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
  },
  headFresh: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-primary)'},
  headSoon: {backgroundColor: 'var(--kd-soon)', color: 'var(--kd-on-soon)'},
  headLate: {backgroundColor: 'var(--kd-late)', color: 'var(--kd-on-late)'},
  table: {
    margin: 0,
    color: 'inherit',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 20,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  age: {fontSize: 20, lineHeight: '28px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', textAlign: 'end'},
  headMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 500,
    minWidth: 0,
  },
  headEnd: {justifyContent: 'flex-end', fontWeight: 700},

  body: {flexGrow: 1, display: 'flex', flexDirection: 'column'},
  course: {paddingBlockStart: 'var(--spacing-2)', paddingBlockEnd: 'var(--spacing-1)'},
  courseNext: {borderBlockStartWidth: 1, borderBlockStartStyle: 'dashed', borderBlockStartColor: 'var(--color-border-emphasized)'},
  courseHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
    paddingInline: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  courseName: {margin: 0, fontSize: 13, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  courseTimer: {fontVariantNumeric: 'tabular-nums', fontWeight: 500},
  courseUp: {color: 'var(--kd-ok)', fontWeight: 700},
  fuse: {
    height: 4,
    marginInline: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-1)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-muted)',
    overflow: 'hidden',
  },
  fuseFill: {
    height: '100%',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--kd-brand)',
    transitionProperty: 'width',
    transitionDuration: {default: '1000ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'linear',
  },
  fuseUp: {backgroundColor: 'var(--kd-ok)'},

  line: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-2)',
    width: '100%',
    minHeight: 48,
    alignContent: 'center',
    paddingBlock: 6,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
    transitionProperty: 'opacity',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  linePlated: {minHeight: 34, paddingBlock: 4},
  lineHeld: {cursor: 'default', color: 'var(--color-text-secondary)', backgroundColor: 'transparent'},
  lineDim: {opacity: 0.28},
  tick: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    marginBlockStart: 1,
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    color: 'transparent',
  },
  tickUp: {borderColor: 'var(--kd-ok)'},
  tickOn: {borderColor: 'transparent', backgroundColor: 'var(--kd-ok)', color: 'var(--kd-on-ok)'},
  tickHeld: {borderStyle: 'dashed'},
  dish: {fontSize: 16, lineHeight: '22px', fontWeight: 600},
  dishPlated: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', fontWeight: 500},
  left: {
    fontSize: 14,
    lineHeight: '22px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  leftUp: {color: 'var(--kd-ok)', fontWeight: 700},
  tags: {
    gridColumn: '2 / -1',
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 6,
    rowGap: 4,
    marginBlockStart: 2,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  pill: {
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 600,
    paddingInline: 6,
    borderRadius: 5,
    whiteSpace: 'nowrap',
  },
  grill: {backgroundColor: 'var(--color-background-orange)', color: 'var(--color-text-orange)'},
  saute: {backgroundColor: 'var(--color-background-blue)', color: 'var(--color-text-blue)'},
  fry: {backgroundColor: 'var(--color-background-yellow)', color: 'var(--color-text-yellow)'},
  cold: {backgroundColor: 'var(--color-background-teal)', color: 'var(--color-text-teal)'},
  out: {boxShadow: 'inset 0 0 0 1px currentColor', color: 'var(--color-text-error)'},
  allergy: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'var(--kd-late)',
    color: 'var(--kd-on-late)',
  },
  foot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-2)',
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  footNote: {
    marginInlineEnd: 'auto',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  rushOn: {color: 'var(--kd-late)'},

  // ---- all day ----
  panel: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', paddingBlock: 'var(--spacing-4)'},
  panelTitle: {
    margin: 0,
    paddingInline: 'var(--spacing-4)',
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 15,
    lineHeight: '24px',
    fontWeight: 600,
  },
  rows: {listStyle: 'none', margin: 0, padding: 0},
  count: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: '100%',
    minHeight: 36,
    paddingInline: 'var(--spacing-4)',
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  countOn: {backgroundColor: 'var(--color-accent-muted)'},
  countQty: {fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  countAction: {display: 'flex', justifyContent: 'flex-end', paddingInline: 'var(--spacing-4)', paddingBlock: 'var(--spacing-2)', backgroundColor: 'var(--color-accent-muted)'},
  plain: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    minHeight: 40,
    paddingBlock: 'var(--spacing-1)',
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-3)',
    fontSize: 15,
  },
  plainNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  none: {paddingInline: 'var(--spacing-4)', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  empty: {gridColumn: '1 / -1', paddingBlock: 'var(--spacing-8)'},
  drawerHead: {padding: 'var(--spacing-4)', paddingBlockEnd: 0},
});

const HEAD = {fresh: s.headFresh, soon: s.headSoon, late: s.headLate};
const STATION_PILL = {grill: s.grill, saute: s.saute, fry: s.fry, cold: s.cold};

// ============= TICKET =============

interface Focus {
  station: StationId | null;
  dish: DishId | null;
}
function isInFocus(line: Line, focus: Focus): boolean {
  if (focus.dish) return line.dish === focus.dish;
  return focus.station === null || MENU[line.dish].station === focus.station;
}

interface LineRowProps {
  line: Line;
  firedAt: number | null;
  now: number;
  isDim: boolean;
  isSoldOut: boolean;
  onPlate: () => void;
}

function LineRow({line, firedAt, now, isDim, isSoldOut, onPlate}: LineRowProps) {
  const dish = MENU[line.dish];
  const isHeld = firedAt === null;
  const left = isHeld ? dish.cook : firedAt + dish.cook - now;
  const isPlated = Boolean(line.isPlated);
  const isUp = !isHeld && !isPlated && left <= 0;
  return (
    <button
      type="button"
      aria-pressed={isPlated}
      aria-disabled={isHeld}
      onClick={isHeld ? undefined : onPlate}
      {...stylex.props(s.line, isPlated && s.linePlated, isHeld && s.lineHeld, isDim && s.lineDim)}>
      <span aria-hidden="true" {...stylex.props(s.tick, isHeld && s.tickHeld, isUp && s.tickUp, isPlated && s.tickOn)}>
        <CheckIcon size={13} strokeWidth={3.5} />
      </span>
      <span {...stylex.props(s.dish, isPlated && s.dishPlated)}>
        {line.qty > 1 ? \`\${line.qty} \` : ''}
        {dish.name}
      </span>
      <span {...stylex.props(s.left, isUp && s.leftUp)}>{isPlated || isHeld ? '' : isUp ? 'Up' : clock(left)}</span>
      {!isPlated && (
        <span {...stylex.props(s.tags)}>
          {line.allergy && (
            <span {...stylex.props(s.pill, s.allergy)}>
              <TriangleAlertIcon size={12} strokeWidth={2.5} aria-hidden="true" />
              {line.allergy} allergy
            </span>
          )}
          <span {...stylex.props(s.pill, STATION_PILL[dish.station])}>
            {STATIONS.find(item => item.id === dish.station)?.label}
          </span>
          {isSoldOut && isHeld && <span {...stylex.props(s.pill, s.out)}>Sold out</span>}
          {line.note && <span>{line.note}</span>}
        </span>
      )}
    </button>
  );
}

interface TicketSlipProps {
  ticket: Ticket;
  now: number;
  focus: Focus;
  soldOut: DishId[];
  onPlate: (lineId: string) => void;
  onFire: (courseId: string) => void;
  onRush: () => void;
  onBump: () => void;
}

function TicketSlip({ticket, now, focus, soldOut, onPlate, onFire, onRush, onBump}: TicketSlipProps) {
  const age = ageOf(ticket, now);
  const lines = linesOf(ticket);
  const plated = lines.filter(line => line.isPlated).length;
  const isDone = plated === lines.length;
  const firstHeld = ticket.courses.findIndex(course => course.firedAt === null);
  return (
    <article aria-label={ticket.table} {...stylex.props(s.ticket, ticket.isRush && s.ticketRush)}>
      <header {...stylex.props(s.head, HEAD[age])}>
        <h2 {...stylex.props(s.table)}>{ticket.table}</h2>
        <span {...stylex.props(s.age)}>{clock(now - ticket.openedAt)}</span>
        <span {...stylex.props(s.headMeta)}>
          {ticket.isTakeout && <ShoppingBagIcon size={14} strokeWidth={2.25} aria-label="Takeout" />}
          {ticket.server}
          {ticket.guests ? \`, \${ticket.guests} \${ticket.guests === 1 ? 'guest' : 'guests'}\` : ''}
        </span>
        <span {...stylex.props(s.headMeta, s.headEnd)}>{ticket.isRush ? 'Rush' : ''}</span>
      </header>

      <div {...stylex.props(s.body)}>
        {ticket.courses.map((course, index) => {
          const left = courseLeft(course, now);
          const isHeld = course.firedAt === null;
          const isPlated = course.lines.every(line => line.isPlated);
          const total = Math.max(...course.lines.map(line => MENU[line.dish].cook));
          return (
            <section key={course.id} {...stylex.props(s.course, index > 0 && s.courseNext)}>
              <div {...stylex.props(s.courseHead)}>
                <h3 {...stylex.props(s.courseName)}>{course.name}</h3>
                {isHeld ? (
                  <Button
                    label={\`Fire \${course.name.toLowerCase()} for \${ticket.table}\`}
                    size="sm"
                    variant={index === firstHeld ? 'secondary' : 'ghost'}
                    icon={<Icon icon={FlameIcon} size="xsm" color="inherit" />}
                    onClick={() => onFire(course.id)}>
                    Fire
                  </Button>
                ) : (
                  <span {...stylex.props(s.courseTimer, !isPlated && left === 0 && s.courseUp)}>
                    {isPlated ? 'Plated' : left === 0 ? 'All up' : \`All up in \${clock(left)}\`}
                  </span>
                )}
              </div>
              {!isHeld && !isPlated && (
                <div aria-hidden="true" {...stylex.props(s.fuse)}>
                  <div
                    style={{width: \`\${Math.min(100, (1 - left / total) * 100)}%\`}}
                    {...stylex.props(s.fuseFill, left === 0 && s.fuseUp)}
                  />
                </div>
              )}
              {course.lines.map(line => (
                <LineRow
                  key={line.id}
                  line={line}
                  firedAt={course.firedAt}
                  now={now}
                  isDim={!isInFocus(line, focus)}
                  isSoldOut={soldOut.includes(line.dish)}
                  onPlate={() => onPlate(line.id)}
                />
              ))}
            </section>
          );
        })}
      </div>

      <footer {...stylex.props(s.foot)}>
        <span {...stylex.props(s.footNote)}>
          {plated} of {lines.length} plated
        </span>
        <IconButton
          label={ticket.isRush ? \`Stop rushing \${ticket.table}\` : \`Rush \${ticket.table}\`}
          tooltip={ticket.isRush ? 'Stop rushing' : 'Rush'}
          variant="ghost"
          size="md"
          icon={
            <span {...stylex.props(ticket.isRush && s.rushOn)}>
              <Icon icon={FlameIcon} size="sm" color="inherit" />
            </span>
          }
          onClick={onRush}
        />
        <Button label={\`Bump \${ticket.table}\`} variant={isDone ? 'primary' : 'secondary'} onClick={onBump}>
          Bump
        </Button>
      </footer>
    </article>
  );
}

// ============= ALL DAY =============

interface AllDayProps {
  tickets: Ticket[];
  soldOut: DishId[];
  dish: DishId | null;
  onDish: (dish: DishId | null) => void;
  onSoldOut: (dish: DishId, isOut: boolean) => void;
  onRecall: (ticketId: string) => void;
}

function AllDay({tickets, soldOut, dish, onDish, onSoldOut, onRecall}: AllDayProps) {
  const counts = new Map<DishId, number>();
  for (const ticket of tickets) {
    if (ticket.bumpedAt !== undefined) continue;
    for (const line of linesOf(ticket)) {
      if (!line.isPlated) counts.set(line.dish, (counts.get(line.dish) ?? 0) + line.qty);
    }
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1] || MENU[a[0]].name.localeCompare(MENU[b[0]].name));
  const bumped = tickets
    .filter(ticket => ticket.bumpedAt !== undefined)
    .sort((a, b) => (b.bumpedAt ?? 0) - (a.bumpedAt ?? 0));
  return (
    <div {...stylex.props(s.panel)}>
      <section aria-label="All day">
        <h2 {...stylex.props(s.panelTitle)}>All day</h2>
        {rows.length === 0 && <p {...stylex.props(s.none)}>Everything is plated.</p>}
        <ul {...stylex.props(s.rows)}>
          {rows.map(([id, qty]) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={dish === id}
                onClick={() => onDish(dish === id ? null : id)}
                {...stylex.props(s.count, dish === id && s.countOn)}>
                <span {...stylex.props(s.countQty)}>{qty}</span>
                <span>{MENU[id].name}</span>
                <span {...stylex.props(s.pill, STATION_PILL[MENU[id].station])}>
                  {STATIONS.find(item => item.id === MENU[id].station)?.label}
                </span>
              </button>
              {dish === id && !soldOut.includes(id) && (
                <div {...stylex.props(s.countAction)}>
                  <Button label={\`Sold out of \${MENU[id].name}\`} size="sm" onClick={() => onSoldOut(id, true)}>
                    Mark sold out
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Sold out">
        <h2 {...stylex.props(s.panelTitle)}>Sold out</h2>
        {soldOut.length === 0 && <p {...stylex.props(s.none)}>Nothing yet.</p>}
        <ul {...stylex.props(s.rows)}>
          {soldOut.map(id => (
            <li key={id} {...stylex.props(s.plain)}>
              {MENU[id].name}
              <Button label={\`\${MENU[id].name} is back\`} size="sm" variant="ghost" onClick={() => onSoldOut(id, false)}>
                Back on
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Bumped">
        <h2 {...stylex.props(s.panelTitle)}>Bumped</h2>
        {bumped.length === 0 && <p {...stylex.props(s.none)}>Nothing to recall.</p>}
        <ul {...stylex.props(s.rows)}>
          {bumped.map(ticket => (
            <li key={ticket.id} {...stylex.props(s.plain)}>
              <span>
                {ticket.table}
                <span {...stylex.props(s.plainNote)}>{timeOfDay(ticket.bumpedAt ?? 0)}</span>
              </span>
              <Button label={\`Recall \${ticket.table}\`} size="sm" variant="ghost" onClick={() => onRecall(ticket.id)}>
                Recall
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function KdsExpoLine() {
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const [now, setNow] = useState(0);
  const [tickets, setTickets] = useState(INITIAL);
  const [station, setStation] = useState<StationId | null>(null);
  const [dish, setDish] = useState<DishId | null>(null);
  const [soldOut, setSoldOut] = useState<DishId[]>(['duck']);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(current => current + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const update = (id: string, change: (ticket: Ticket) => Ticket) =>
    setTickets(current => current.map(ticket => (ticket.id === id ? change(ticket) : ticket)));

  const open = tickets
    .filter(ticket => ticket.bumpedAt === undefined)
    .sort((a, b) => Number(b.isRush ?? false) - Number(a.isRush ?? false) || a.openedAt - b.openedAt);
  const waiting = open.flatMap(linesOf).filter(line => !line.isPlated);
  const loads = STATIONS.map(item => ({
    ...item,
    count: waiting.filter(line => MENU[line.dish].station === item.id).reduce((sum, line) => sum + line.qty, 0),
  }));
  const focus: Focus = {station, dish};
  const shown = open.filter(ticket => linesOf(ticket).some(line => !line.isPlated && isInFocus(line, focus)));
  const visible = station === null && dish === null ? open : shown;

  const pickStation = (id: StationId | null) => {
    setStation(id);
    setDish(null);
  };
  const pickDish = (id: DishId | null) => {
    setDish(id);
    setStation(null);
  };

  const allDay = (
    <AllDay
      tickets={tickets}
      soldOut={soldOut}
      dish={dish}
      onDish={pickDish}
      onSoldOut={(id, isOut) => setSoldOut(current => (isOut ? [...current, id] : current.filter(item => item !== id)))}
      onRecall={id => update(id, ticket => ({...ticket, bumpedAt: undefined}))}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                  <rect width="28" height="28" rx="8" fill="var(--kd-brand)" />
                  <path d="M6 18.5h16M8 18.5a6 6 0 0 1 12 0" fill="none" stroke="var(--kd-on-brand)" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M14 12.5V9.5M11.8 9h4.4" stroke="var(--kd-on-brand)" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Harbor & Vine
                </Heading>
              </div>
              <div role="group" aria-label="Station" {...stylex.props(s.stations)}>
                <button
                  type="button"
                  aria-pressed={station === null && dish === null}
                  onClick={() => pickStation(null)}
                  {...stylex.props(s.station, station === null && dish === null && s.stationOn)}>
                  All
                </button>
                {loads.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={station === item.id}
                    onClick={() => pickStation(station === item.id ? null : item.id)}
                    {...stylex.props(s.station, station === item.id && s.stationOn)}>
                    {item.label}
                    <span {...stylex.props(s.stationCount)}>{item.count}</span>
                  </button>
                ))}
              </div>
              <span {...stylex.props(s.time)}>{timeOfDay(now)}</span>
              {isNarrow && <Button label="All day" onClick={() => setIsPanelOpen(true)} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Tickets">
            <div {...stylex.props(s.rail)}>
              {visible.map(ticket => (
                <TicketSlip
                  key={ticket.id}
                  ticket={ticket}
                  now={now}
                  focus={focus}
                  soldOut={soldOut}
                  onPlate={lineId =>
                    update(ticket.id, current => ({
                      ...current,
                      courses: current.courses.map(course => ({
                        ...course,
                        lines: course.lines.map(line => (line.id === lineId ? {...line, isPlated: !line.isPlated} : line)),
                      })),
                    }))
                  }
                  onFire={courseId =>
                    update(ticket.id, current => ({
                      ...current,
                      courses: current.courses.map(course => (course.id === courseId ? {...course, firedAt: now} : course)),
                    }))
                  }
                  onRush={() => update(ticket.id, current => ({...current, isRush: !current.isRush}))}
                  onBump={() => update(ticket.id, current => ({...current, bumpedAt: now, isRush: false}))}
                />
              ))}
              {visible.length === 0 && (
                <div {...stylex.props(s.empty)}>
                  <EmptyState
                    title={open.length === 0 ? 'The board is clear' : 'Nothing left here'}
                    description={open.length === 0 ? 'New tickets show up as servers send them.' : 'Every dish in this view is plated.'}
                    actions={open.length > 0 ? <Button label="Show all tickets" onClick={() => pickStation(null)} /> : undefined}
                  />
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={288} padding={0} role="complementary" label="All day counts">
              {allDay}
            </LayoutPanel>
          )
        }
      />
      <Drawer isOpen={isNarrow && isPanelOpen} onOpenChange={setIsPanelOpen} label="All day" width={320} padding={0}>
        <div {...stylex.props(s.drawerHead)}>
          <DrawerHeader title="Kitchen" onOpenChange={setIsPanelOpen} />
        </div>
        {allDay}
      </Drawer>
    </div>
  );
}
`;export{e as default};