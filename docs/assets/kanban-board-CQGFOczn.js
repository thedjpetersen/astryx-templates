var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kanban Board: a sprint board with work-in-progress limits ("Switchyard").
 *
 * Frame: header 52 (board, sprint burndown, new issue) | filter bar 48 |
 * columns (fill). Issue details open in an end Drawer.
 *
 * Moving work:
 * - Drag a card to any position in any column. Drag a column by its header.
 * - Keyboard: with a card focused, Shift+Left/Right changes column and
 *   Shift+Up/Down reorders. Focus stays on the card.
 * - Menu: every card and column has one with the same moves, for touch.
 * - Moves are announced in a polite live region.
 *
 * Responsive contract:
 * - >=760px: columns share the width and never go under 264px; the row scrolls
 *   sideways when they do not fit. A column can fold to a 44px strip.
 * - <760px: one column per screen with scroll snapping. A strip of column tabs
 *   shows where you are and jumps. Dragging is off so it cannot fight scrolling.
 *
 * Container policy: cards are the objects being moved, so they are the only
 * raised surfaces. Columns are plain ground.
 *
 * Fixture policy: day 6 of 10 in the sprint. Counts, points, gauges and the last
 * point of the burndown are all computed from the cards. The backlog is outside
 * the sprint.
 */

import {Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent as ReactKeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import type {DropdownMenuOption} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowLeftIcon, ArrowRightIcon, FoldHorizontalIcon, GitPullRequestIcon, MessageSquareIcon, OctagonAlertIcon, PlusIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Tone = 'blue' | 'teal' | 'orange' | 'pink' | 'green' | 'purple' | 'cyan' | 'yellow';
const PEOPLE = {
  lena: {name: 'Lena Fischer', tone: 'pink'},
  tomas: {name: 'Tomás Rey', tone: 'blue'},
  adaeze: {name: 'Adaeze Obi', tone: 'orange'},
  jun: {name: 'Jun Park', tone: 'teal'},
  mira: {name: 'Mira Shah', tone: 'purple'},
} satisfies Record<string, {name: string; tone: Tone}>;
type PersonId = keyof typeof PEOPLE;
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

const LABELS = {
  dispatch: {name: 'Dispatch', tone: 'purple'},
  driver: {name: 'Driver app', tone: 'teal'},
  api: {name: 'API', tone: 'blue'},
  orders: {name: 'Orders', tone: 'orange'},
} satisfies Record<string, {name: string; tone: Tone}>;
type LabelId = keyof typeof LABELS;

type ColumnId = 'backlog' | 'ready' | 'progress' | 'review' | 'shipped';
interface Column {
  id: ColumnId;
  name: string;
  /** The most cards the team agreed to have here at once. */
  limit?: number;
}
const COLUMNS: Column[] = [
  {id: 'backlog', name: 'Backlog'},
  {id: 'ready', name: 'Ready', limit: 5},
  {id: 'progress', name: 'In progress', limit: 4},
  {id: 'review', name: 'In review', limit: 3},
  {id: 'shipped', name: 'Shipped'},
];

type Priority = 'urgent' | 'high' | 'medium' | 'low';
const PRIORITIES: {id: Priority; name: string}[] = [
  {id: 'urgent', name: 'Urgent'},
  {id: 'high', name: 'High'},
  {id: 'medium', name: 'Medium'},
  {id: 'low', name: 'Low'},
];

interface Issue {
  id: string;
  title: string;
  column: ColumnId;
  priority: Priority;
  label: LabelId;
  points: number;
  assignee?: PersonId;
  body: string;
  steps: {text: string; isDone: boolean}[];
  pr?: number;
  comments?: number;
  blockedBy?: string;
  /** Whole days in the current column. */
  days: number;
}
const step = (text: string, isDone = false) => ({text, isDone});

const ISSUES: Issue[] = [
  {id: 'RTE-212', title: 'Show depot capacity by hour', column: 'backlog', priority: 'medium', label: 'dispatch', points: 5, body: 'Dispatchers cannot see when a depot is about to fill up. Show planned arrivals per hour against dock capacity.', steps: [], days: 9},
  {id: 'RTE-219', title: 'Merge duplicate addresses on import', column: 'backlog', priority: 'low', label: 'orders', points: 3, assignee: 'mira', body: 'About 4% of imported orders create a second copy of an address we already have.', steps: [], days: 6, comments: 2},
  {id: 'RTE-224', title: 'Weekly route summary email', column: 'backlog', priority: 'low', label: 'dispatch', points: 2, body: 'One email on Monday with distance, late stops and fuel per route.', steps: [], days: 4},
  {id: 'RTE-221', title: 'Warn before a driver goes over legal hours', column: 'backlog', priority: 'high', label: 'driver', points: 5, assignee: 'jun', body: 'Warn the dispatcher at 9 hours and the driver at 9 and a half.', steps: [], days: 5, comments: 6},
  {id: 'RTE-225', title: 'Export stops as GeoJSON', column: 'backlog', priority: 'low', label: 'api', points: 2, body: 'Two customers want to load finished routes into their own maps.', steps: [], days: 2},
  {id: 'RTE-198', title: 'Limit webhook retries per customer', column: 'ready', priority: 'high', label: 'api', points: 3, assignee: 'tomas', body: 'One customer with a broken endpoint can take the whole retry budget. Give each customer their own limit.', steps: [step('Agree on the default limit', true), step('Add the setting'), step('Document it')], days: 2, comments: 4},
  {id: 'RTE-207', title: 'Let drivers hand over a shift with a note', column: 'ready', priority: 'medium', label: 'driver', points: 5, assignee: 'adaeze', body: 'The next driver should see gate codes and open problems before leaving the depot.', steps: [], days: 1},
  {id: 'RTE-215', title: 'Check CSV orders before importing them', column: 'ready', priority: 'medium', label: 'orders', points: 3, body: 'Show every bad row at once instead of stopping at the first.', steps: [], days: 3, comments: 1},
  {id: 'RTE-218', title: 'Reuse the last vehicle when planning', column: 'ready', priority: 'low', label: 'dispatch', points: 3, assignee: 'lena', body: 'Drivers like to keep the same van. Prefer it when capacity allows.', steps: [], days: 1},
  {id: 'RTE-187', title: 'Recalculate the route when a stop is cancelled', column: 'progress', priority: 'urgent', label: 'dispatch', points: 8, assignee: 'lena', body: 'A cancelled stop leaves a gap and the driver still goes there. Recalculate the remaining stops within 30 seconds and tell the driver what changed.', steps: [step('Trigger on cancellation', true), step('Keep stops already loaded in order', true), step('Tell the driver what changed', true), step('Handle two cancellations at once'), step('Load test with 200 routes')], days: 3, pr: 1204, comments: 7},
  {id: 'RTE-191', title: 'Photo as proof of delivery', column: 'progress', priority: 'high', label: 'driver', points: 5, assignee: 'adaeze', body: 'Drivers take one photo at the door. It uploads when there is signal and shows on the order.', steps: [step('Camera screen', true), step('Upload in the background'), step('Show on the order page')], days: 6, comments: 3},
  {id: 'RTE-203', title: 'Cluster vehicles on the live map', column: 'progress', priority: 'medium', label: 'dispatch', points: 5, assignee: 'jun', body: 'Above 150 vehicles the map drops to 12 frames a second. Group them when zoomed out.', steps: [step('Cluster on the server', true), step('Split on zoom', true), step('Keep late vehicles visible')], days: 2, pr: 1211},
  {id: 'RTE-209', title: 'Version webhook payloads', column: 'progress', priority: 'high', label: 'api', points: 5, assignee: 'tomas', body: 'We need to add fields without breaking customers who parse strictly.', steps: [step('Version header', true), step('Send both for 90 days')], days: 4, blockedBy: 'Waiting for legal on the 90 day notice'},
  {id: 'RTE-180', title: 'Split orders that do not fit one van', column: 'review', priority: 'high', label: 'orders', points: 5, assignee: 'mira', body: 'Orders over 12 cubic meters are rejected today. Split them and keep one tracking page.', steps: [step('Split by volume', true), step('Share one tracking page', true)], days: 2, pr: 1198, comments: 5},
  {id: 'RTE-194', title: 'Let customers pick a delivery window', column: 'review', priority: 'medium', label: 'orders', points: 8, assignee: 'jun', body: 'Two hour windows, shown only when the route has room.', steps: [step('Window picker', true), step('Hide full windows', true), step('Confirmation email', true)], days: 5, pr: 1187, comments: 11},
  {id: 'RTE-201', title: 'Sign on paper when the screen is wet', column: 'review', priority: 'low', label: 'driver', points: 2, assignee: 'adaeze', body: 'Touch signatures fail in rain. Allow a photo of a signed slip.', steps: [], days: 1, pr: 1209},
  {id: 'RTE-176', title: 'Tell the customer when the driver is 10 minutes away', column: 'shipped', priority: 'high', label: 'driver', points: 5, assignee: 'lena', body: 'Calls to support about arrival times fell 18% in the first week.', steps: [], days: 1, pr: 1179},
  {id: 'RTE-183', title: 'Check in at the depot from a shared tablet', column: 'shipped', priority: 'medium', label: 'driver', points: 5, assignee: 'mira', body: 'Runs in kiosk mode and signs out after each driver.', steps: [], days: 3, pr: 1171},
  {id: 'RTE-185', title: 'Edit shipping rules in bulk', column: 'shipped', priority: 'medium', label: 'orders', points: 3, assignee: 'tomas', body: 'Select many rules, change one field, review, save.', steps: [], days: 4, pr: 1166},
  {id: 'RTE-169', title: 'Plan around low emission zones', column: 'shipped', priority: 'high', label: 'dispatch', points: 8, assignee: 'jun', body: 'Routes avoid zones the vehicle is not allowed to enter.', steps: [], days: 5, pr: 1158, comments: 9},
  {id: 'RTE-172', title: 'Return a clear error for unknown depots', column: 'shipped', priority: 'low', label: 'api', points: 5, assignee: 'adaeze', body: 'The API used to answer 500. It now says which depot id is wrong.', steps: [], days: 5, pr: 1160},
];

const SPRINT = {name: 'Sprint 24', day: 6, length: 10, ends: 'Jul 10'};
/** Points left at the end of each past day. Today comes from the board. */
const BURN = [78, 78, 74, 69, 60];
const STALE_DAYS = 5;

const isMine = (i: Issue) => i.assignee === 'lena';
const sum = (list: Issue[]) => list.reduce((n, i) => n + i.points, 0);

// ============= STYLES =============

const PHONE = '@media (max-width: 759px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/** StyleX drops light-dark() inside rules, so Switchyard's own ink is set on the root. */
const theme = {
  '--color-accent': 'light-dark(#7A2A58, #EBA6CB)',
  '--color-text-accent': 'light-dark(#7A2A58, #EBA6CB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35091F)',
  '--color-accent-muted': 'light-dark(rgba(122, 42, 88, 0.09), rgba(235, 166, 203, 0.15))',
  '--yard-ground': 'light-dark(#F3F2F4, #131314)',
  '--yard-card': 'light-dark(#FFFFFF, #212124)',
  '--yard-idle': 'light-dark(#74808C, #969CA4)',
  '--yard-progress': 'light-dark(#BF7A00, #F2BE4A)',
  '--yard-review': 'light-dark(#2B66CC, #7FB0FF)',
  '--yard-shipped': 'light-dark(#1B7F4B, #6FCF9C)',
  '--yard-hot': 'light-dark(#C22A1C, #FF8375)',
  '--yard-lift': 'light-dark(0 1px 2px rgba(30, 20, 40, 0.10), 0 1px 2px rgba(0, 0, 0, 0.5))',
} as CSSProperties;

const COLUMN_INK: Record<ColumnId, string> = {
  backlog: 'var(--yard-idle)',
  ready: 'var(--yard-idle)',
  progress: 'var(--yard-progress)',
  review: 'var(--yard-review)',
  shipped: 'var(--yard-shipped)',
};

const s = stylex.create({
  root: {position: 'relative', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', margin: 0, borderWidth: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  fixed: {flexShrink: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  soft: {color: 'var(--color-text-secondary)'},
  srOnly: {position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap'},

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 20, [PHONE]: 14}},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1rem', lineHeight: '24px', fontWeight: 600, whiteSpace: 'nowrap'},
  sprint: {display: 'flex', alignItems: 'center', gap: 12, marginInlineStart: {default: 18, [PHONE]: 'auto'}, paddingInlineStart: {default: 18, [PHONE]: 0}, borderInlineStartWidth: {default: 1, [PHONE]: 0}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  sprintText: {textAlign: {default: 'start', [PHONE]: 'end'}, display: 'flex', flexDirection: 'column', fontSize: '0.8125rem', lineHeight: '17px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  sprintName: {fontWeight: 600},
  pushEnd: {marginInlineStart: 'auto'},
  desktopOnly: {display: {default: 'flex', [PHONE]: 'none'}},

  // ---- filters ----
  filters: {display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingInline: {default: 20, [PHONE]: 14}, paddingBlock: 8, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  search: {width: {default: 220, [PHONE]: '100%'}},
  faces: {display: 'flex', alignItems: 'center', marginInline: 6},
  faceButton: {display: 'grid', placeItems: 'center', width: 32, height: 32, marginInlineEnd: -4, borderRadius: 'var(--radius-full)', borderWidth: 2, borderStyle: 'solid', borderColor: 'transparent', opacity: 1, transitionProperty: 'opacity', transitionDuration: '120ms'},
  faceOn: {borderColor: 'var(--color-accent)'},
  faceOff: {opacity: {default: 0.45, ':hover': 1}},
  chip: {height: 32, paddingInline: 11, borderRadius: 'var(--radius-element)', fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, whiteSpace: 'nowrap'},
  chipOn: {color: 'var(--color-text-accent)', fontWeight: 600, backgroundColor: 'var(--color-accent-muted)'},
  resultCount: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  tabs: {display: 'flex', justifyContent: 'space-between', paddingInline: 6, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  tab: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexGrow: 1, height: 44, fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', borderBottomWidth: 2, borderBottomStyle: 'solid', borderBottomColor: 'transparent'},
  tabOn: {color: 'var(--color-text-primary)', fontWeight: 600, borderBottomColor: 'var(--color-accent)'},

  // ---- board ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  board: {flexGrow: 1, minHeight: 0, display: 'flex', gap: {default: 4, [PHONE]: 0}, overflowX: 'auto', overflowY: 'hidden', paddingInline: {default: 12, [PHONE]: 0}, backgroundColor: 'var(--yard-ground)', scrollSnapType: {default: 'none', [PHONE]: 'x mandatory'}},
  column: {position: 'relative', display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 0, flexBasis: {default: 264, [PHONE]: '100%'}, maxWidth: {default: 380, [PHONE]: 'none'}, minHeight: 0, scrollSnapAlign: 'start', borderRadius: 'var(--radius-container)', transitionProperty: 'background-color, opacity', transitionDuration: '120ms'},
  columnOver: {backgroundColor: 'var(--color-accent-muted)'},
  columnDragged: {opacity: 0.4},
  columnEdge: {position: 'absolute', insetBlock: 8, insetInlineStart: -3, width: 3, borderRadius: 2, backgroundColor: 'var(--color-accent)'},
  colHead: {display: 'flex', alignItems: 'center', gap: 8, height: 44, flexShrink: 0, paddingInlineStart: {default: 14, [PHONE]: 20}, paddingInlineEnd: {default: 6, [PHONE]: 12}},
  grab: {cursor: {default: 'grab', ':active': 'grabbing'}},
  colName: {margin: 0, fontFamily: 'var(--font-family-body)', fontSize: '0.8125rem', lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  colCount: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  colPoints: {marginInlineStart: 'auto', fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  folded: {flexGrow: 0, flexBasis: 44, alignItems: 'center', paddingBlockStart: 14, gap: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  foldedName: {writingMode: 'vertical-rl', fontSize: '0.8125rem', fontWeight: 600},
  gauge: {display: 'inline-flex', alignItems: 'center', gap: 2},
  pip: (color: string) => ({width: 6, height: 12, borderRadius: 2, backgroundColor: color}),
  gaugeText: {marginInlineStart: 4, fontSize: '0.75rem', fontWeight: 600, color: 'var(--yard-hot)', whiteSpace: 'nowrap'},

  cards: {flexGrow: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingInline: {default: 8, [PHONE]: 14}, paddingBlockStart: 2, paddingBlockEnd: 24},
  slot: {position: 'relative', flexShrink: 0},
  slotLine: {position: 'absolute', zIndex: 2, insetInline: 2, top: -6, height: 3, borderRadius: 2, backgroundColor: 'var(--color-accent)'},
  slotEnd: {position: 'relative', height: 4, flexShrink: 0},
  card: {'--on': {default: '0', ':hover': '1', ':has(:focus-visible)': '1', [PHONE]: '1'}, position: 'relative', display: 'flex', flexDirection: 'column', gap: 8, paddingBlockStart: 10, paddingBlockEnd: 11, paddingInline: 12, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--yard-card)', boxShadow: {default: 'var(--yard-lift)', ':hover': 'var(--yard-lift), 0 0 0 1px var(--color-border-emphasized)'}},
  cardGrab: {cursor: {default: 'pointer', ':active': 'grabbing'}},
  cardDragged: {opacity: 0.35},
  cardHit: {position: 'absolute', inset: 0, borderRadius: 'var(--radius-element)', outlineOffset: 0},
  cardTop: {display: 'flex', alignItems: 'center', gap: 7, height: 22},
  cardId: {fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  cardMenu: {position: 'relative', zIndex: 1, marginInlineStart: 'auto', marginInlineEnd: 2, opacity: 'var(--on)'},
  noFace: {width: 20, height: 20, boxSizing: 'border-box', borderRadius: 'var(--radius-full)', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)'},
  cardTitle: {fontWeight: 500, lineHeight: '20px', textWrap: 'pretty', pointerEvents: 'none'},
  blocked: {display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: '0.75rem', lineHeight: '16px', fontWeight: 500, color: 'var(--yard-hot)', pointerEvents: 'none'},
  cardFoot: {display: 'flex', alignItems: 'center', columnGap: 11, rowGap: 4, flexWrap: 'wrap', fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', pointerEvents: 'none'},
  meta: {display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap'},
  stale: {fontSize: '0.75rem', fontWeight: 600, color: 'var(--yard-progress)', fontVariantNumeric: 'tabular-nums'},
  dot: (color: string) => ({width: 7, height: 7, flexShrink: 0, borderRadius: 'var(--radius-full)', backgroundColor: color}),
  points: {marginInlineStart: 'auto', fontWeight: 600, color: 'var(--color-text-primary)'},
  none: {paddingInline: 6, paddingBlock: 10, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  add: {display: 'flex', alignItems: 'center', gap: 6, height: 32, flexShrink: 0, paddingInline: 8, borderRadius: 'var(--radius-inner)', fontSize: '0.8125rem', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  composer: {padding: 10, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--yard-card)', boxShadow: 'var(--yard-lift), 0 0 0 2px var(--color-accent)'},
  composerInput: {display: 'block', width: '100%', boxSizing: 'border-box', height: 44, padding: 0, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: {default: '0.875rem', [PHONE]: '1rem'}, fontWeight: 500, lineHeight: '20px', '::placeholder': {color: 'var(--color-text-secondary)', fontWeight: 400}},
  composerFoot: {display: 'flex', gap: 6, marginBlockStart: 8},

  // ---- detail ----
  detail: {display: 'flex', flexDirection: 'column', gap: 20, paddingInline: 20, paddingBlockStart: 12, paddingBlockEnd: 32},
  detailHead: {display: 'flex', alignItems: 'center', gap: 8, height: 32},
  detailTitle: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.1875rem', lineHeight: '26px', fontWeight: 600, textWrap: 'balance'},
  detailBody: {margin: 0, marginBlockStart: 6, fontSize: '0.875rem', lineHeight: '21px', color: 'var(--color-text-secondary)'},
  props: {display: 'grid', gridTemplateColumns: '96px minmax(0, 1fr)', alignItems: 'center', rowGap: 6},
  propName: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  h3: {display: 'flex', alignItems: 'center', gap: 8, margin: 0, marginBlockEnd: 8, fontFamily: 'var(--font-family-body)', fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 600},
  check: {paddingBlock: 3},
  addStep: {marginBlockStart: 8},
  slide: {transitionProperty: 'width', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
});

const toneVars = (tone: Tone) => ({'--color-neutral': \`var(--color-background-\${tone})\`, '--color-text-secondary': \`var(--color-text-\${tone})\`}) as CSSProperties;
const Face = ({id}: {id: PersonId}) => <Avatar name={PEOPLE[id].name} size={24} alt="" style={toneVars(PEOPLE[id].tone)} />;

// ============= DOMAIN GLYPHS =============

function YardMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--color-accent)" strokeWidth="2.4" strokeLinecap="round">
      <path d="M3 6h18M3 18h18" />
      <path d="M5.500 18C11 18 13 6 18.500 6" />
    </svg>
  );
}

/** Dashed, open, half, three quarters, check: how far along the work is. */
function ColumnGlyph({id}: {id: ColumnId}) {
  const ink = COLUMN_INK[id];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0}}>
      {id === 'shipped' ? (
        <>
          <circle cx="8" cy="8" r="7" fill={ink} />
          <path d="M5 8.300l2.100 2.100L11.200 6" fill="none" stroke="var(--yard-card)" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <circle cx="8" cy="8" r="6.200" fill="none" stroke={ink} strokeWidth="1.600" strokeDasharray={id === 'backlog' ? '2.200 2.150' : undefined} />
      )}
      {id === 'progress' && <path d="M8 4a4 4 0 0 1 0 8z" fill={ink} />}
      {id === 'review' && <path d="M8 8V4a4 4 0 1 1-4 4z" fill={ink} />}
    </svg>
  );
}

/** Three bars, or a solid block for urgent. */
function PriorityGlyph({priority}: {priority: Priority}) {
  const level = {low: 1, medium: 2, high: 3, urgent: 4}[priority];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label={\`\${PRIORITIES.find(p => p.id === priority)!.name} priority\`} style={{flexShrink: 0}}>
      {level === 4 ? (
        <>
          <rect x="1" y="1" width="14" height="14" rx="3.500" fill="var(--yard-hot)" />
          <path d="M8 4.200v4.600M8 11.400v.4" stroke="var(--yard-card)" strokeWidth="1.900" strokeLinecap="round" />
        </>
      ) : (
        [1, 2, 3].map(n => <rect key={n} x={n * 4.500 - 2.500} y={13 - n * 3.500} width="3" height={n * 3.500} rx="1" fill={n <= level ? 'var(--color-text-primary)' : 'var(--color-border-emphasized)'} />)
      )}
    </svg>
  );
}

function StepRing({done, total}: {done: number; total: number}) {
  const length = 2 * Math.PI * 5;
  const ink = done === total ? 'var(--yard-shipped)' : 'var(--color-accent)';
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r="5" fill="none" stroke="var(--color-border-emphasized)" strokeWidth="2" />
      {done > 0 && <circle cx="7" cy="7" r="5" fill="none" stroke={ink} strokeWidth="2" strokeDasharray={\`\${(done / total) * length} \${length}\`} transform="rotate(-90 7 7)" />}
    </svg>
  );
}

/** One pip per slot. Extra pips past the limit turn red. */
function WipGauge({count, limit}: {count: number; limit: number}) {
  const over = Math.max(0, count - limit);
  return (
    <span role="img" title={\`\${count} of \${limit} allowed\`} aria-label={\`\${count} of \${limit} allowed\`} {...stylex.props(s.gauge)}>
      {Array.from({length: Math.max(limit, count)}, (_, i) => (
        <span key={i} {...stylex.props(s.pip(i >= limit ? 'var(--yard-hot)' : i < count ? (count >= limit ? 'var(--yard-progress)' : 'var(--color-text-secondary)') : 'var(--color-border-emphasized)'))} />
      ))}
      {over > 0 && <span {...stylex.props(s.gaugeText)}>{\`\${over} over\`}</span>}
    </span>
  );
}

/** Points left per day against an even pace. The last dot follows the board. */
function Burndown({left, total}: {left: number; total: number}) {
  const max = Math.max(total, ...BURN);
  const x = (day: number) => 4 + (day / SPRINT.length) * 112;
  const y = (v: number) => 4 + (1 - v / max) * 28;
  const points = [...BURN, left];
  return (
    <svg width="120" height="36" viewBox="0 0 120 36" role="img" aria-label={\`\${left} points left on day \${SPRINT.day} of \${SPRINT.length}\`}>
      <line x1={x(0)} y1={y(max)} x2={x(SPRINT.length)} y2={y(0)} stroke="var(--color-border-emphasized)" strokeWidth="1.500" strokeDasharray="3 3" />
      <path d={points.map((v, i) => \`\${i ? 'L' : 'M'}\${x(i + 1)} \${y(v)}\`).join('')} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(points.length)} cy={y(left)} r="3.500" fill="var(--color-accent)" stroke="var(--color-background-surface)" strokeWidth="1.500" />
    </svg>
  );
}

// ============= CARD =============

function IssueCard({issue, canDrag, isDragged, menu, onOpen, onKeyDown, onDragStart, onDragEnd}: {
  issue: Issue;
  canDrag: boolean;
  isDragged: boolean;
  menu: DropdownMenuOption[];
  onOpen: () => void;
  onKeyDown: (e: ReactKeyboardEvent) => void;
  onDragStart: (e: DragEvent) => void;
  onDragEnd: () => void;
}) {
  const done = issue.steps.filter(x => x.isDone).length;
  const isStale = issue.days >= STALE_DAYS && issue.column !== 'backlog' && issue.column !== 'shipped';
  return (
    <article data-card={issue.id} draggable={canDrag} onDragStart={onDragStart} onDragEnd={onDragEnd} {...stylex.props(s.card, canDrag && s.cardGrab, isDragged && s.cardDragged)}>
      <button type="button" data-open={issue.id} aria-label={\`\${issue.id}: \${issue.title}\`} onClick={onOpen} onKeyDown={onKeyDown} {...stylex.props(s.tap, s.cardHit)} />
      <div {...stylex.props(s.cardTop)}>
        <PriorityGlyph priority={issue.priority} />
        <span {...stylex.props(s.cardId)}>{issue.id}</span>
        {isStale && <span {...stylex.props(s.stale)}>{\`\${issue.days} days\`}</span>}
        <span {...stylex.props(s.cardMenu)}>
          <MoreMenu size="sm" variant="ghost" label={\`Move \${issue.id}\`} alignment="end" items={menu} />
        </span>
        {issue.assignee ? <Face id={issue.assignee} /> : <span role="img" aria-label="Nobody assigned" {...stylex.props(s.noFace)} />}
      </div>
      <div {...stylex.props(s.cardTitle)}>{issue.title}</div>
      {issue.blockedBy && (
        <div {...stylex.props(s.blocked)}>
          <Icon icon={OctagonAlertIcon} size="xsm" color="inherit" />
          {issue.blockedBy}
        </div>
      )}
      <div {...stylex.props(s.cardFoot)}>
        <span {...stylex.props(s.meta)}>
          <span {...stylex.props(s.dot(\`var(--color-icon-\${LABELS[issue.label].tone})\`))} />
          {LABELS[issue.label].name}
        </span>
        {issue.steps.length > 0 && (
          <span {...stylex.props(s.meta)}>
            <StepRing done={done} total={issue.steps.length} />
            {\`\${done}/\${issue.steps.length}\`}
          </span>
        )}
        {issue.pr && (
          <span {...stylex.props(s.meta)}>
            <Icon icon={GitPullRequestIcon} size="xsm" color="inherit" />
            {issue.pr}
          </span>
        )}
        {issue.comments && (
          <span {...stylex.props(s.meta)}>
            <Icon icon={MessageSquareIcon} size="xsm" color="inherit" />
            {issue.comments}
          </span>
        )}
        <span title={\`\${issue.points} points\`} {...stylex.props(s.points)}>
          {issue.points}
        </span>
      </div>
    </article>
  );
}

function CardComposer({onAdd, onCancel}: {onAdd: (title: string) => void; onCancel: () => void}) {
  const [title, setTitle] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.focus(), []);
  // Each added card pushes this box down, so keep it in view.
  useEffect(() => box.current?.parentElement?.scrollIntoView({block: 'nearest'}));
  const add = () => {
    if (!title.trim()) return;
    onAdd(title.trim());
    setTitle('');
    box.current?.focus();
  };
  return (
    <div {...stylex.props(s.composer, s.fixed)}>
      <textarea
        ref={box}
        aria-label="Issue title"
        placeholder="What needs doing?"
        value={title}
        onChange={e => setTitle(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
          if (e.key === 'Escape') onCancel();
        }}
        {...stylex.props(s.composerInput)}
      />
      <div {...stylex.props(s.composerFoot)}>
        <Button size="sm" variant="primary" label="Add" isDisabled={!title.trim()} onClick={add} />
        <Button size="sm" variant="ghost" label="Done" onClick={onCancel} />
      </div>
    </div>
  );
}

// ============= DETAIL =============

function IssueDetail({issue, columns, onChange, onMove, onClose}: {issue: Issue; columns: Column[]; onChange: (patch: Partial<Issue>) => void; onMove: (to: ColumnId) => void; onClose: () => void}) {
  const [text, setText] = useState('');
  const done = issue.steps.filter(x => x.isDone).length;
  return (
    <div {...stylex.props(s.detail)}>
      <div>
        <div {...stylex.props(s.detailHead)}>
          <PriorityGlyph priority={issue.priority} />
          <span {...stylex.props(s.cardId, s.grow)}>{issue.id}</span>
          <IconButton variant="ghost" label="Close" tooltip="Close" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
        </div>
        <h2 {...stylex.props(s.detailTitle)}>{issue.title}</h2>
        {issue.body && <p {...stylex.props(s.detailBody)}>{issue.body}</p>}
      </div>
      {issue.blockedBy && (
        <div {...stylex.props(s.blocked)} style={{alignItems: 'center', pointerEvents: 'auto'}}>
          <Icon icon={OctagonAlertIcon} size="sm" color="inherit" />
          <span {...stylex.props(s.grow)}>{issue.blockedBy}</span>
          <Button size="sm" xstyle={s.fixed} label="Unblock" onClick={() => onChange({blockedBy: undefined})} />
        </div>
      )}
      <div {...stylex.props(s.props)}>
        <span {...stylex.props(s.propName)}>Status</span>
        <Selector label="Status" isLabelHidden variant="ghost" value={issue.column} onChange={v => onMove(v as ColumnId)} options={columns.map(c => ({value: c.id, label: c.name, icon: <ColumnGlyph id={c.id} />}))} />
        <span {...stylex.props(s.propName)}>Assignee</span>
        <Selector label="Assignee" isLabelHidden variant="ghost" value={issue.assignee ?? 'none'} onChange={v => onChange({assignee: v === 'none' ? undefined : (v as PersonId)})} options={[{value: 'none', label: 'Nobody'}, ...PERSON_IDS.map(id => ({value: id, label: PEOPLE[id].name}))]} />
        <span {...stylex.props(s.propName)}>Priority</span>
        <Selector label="Priority" isLabelHidden variant="ghost" value={issue.priority} onChange={v => onChange({priority: v as Priority})} options={PRIORITIES.map(p => ({value: p.id, label: p.name, icon: <PriorityGlyph priority={p.id} />}))} />
        <span {...stylex.props(s.propName)}>Points</span>
        <Selector label="Points" isLabelHidden variant="ghost" value={String(issue.points)} onChange={v => onChange({points: Number(v)})} options={['1', '2', '3', '5', '8']} />
      </div>
      <section>
        <h3 {...stylex.props(s.h3)}>
          Steps
          {issue.steps.length > 0 && <span {...stylex.props(s.colCount)}>{\`\${done} of \${issue.steps.length}\`}</span>}
        </h3>
        {issue.steps.map((x, i) => (
          <div key={x.text} {...stylex.props(s.check)}>
            <CheckboxInput size="sm" label={x.text} value={x.isDone} onChange={isDone => onChange({steps: issue.steps.map((y, j) => (j === i ? {...y, isDone} : y))})} />
          </div>
        ))}
        <div {...stylex.props(s.addStep)}>
          <TextInput
            label="Add a step"
            isLabelHidden
            placeholder="Add a step"
            value={text}
            onChange={setText}
            width="100%"
            onEnter={() => {
              if (!text.trim()) return;
              onChange({steps: [...issue.steps, step(text.trim())]});
              setText('');
            }}
          />
        </div>
      </section>
    </div>
  );
}

// ============= PAGE =============

type Drag = {kind: 'card'; id: string} | {kind: 'column'; id: ColumnId};

export default function KanbanBoardPage() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const canDrag = useMediaQuery('(hover: hover) and (pointer: fine)') && !isPhone;
  const showToast = useToast();

  /** Array order is card order, so one list drives every column. */
  const [issues, setIssues] = useState(ISSUES);
  const [columns, setColumns] = useState(COLUMNS);
  const [folded, setFolded] = useState<ColumnId[]>([]);
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<PersonId[]>([]);
  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyHigh, setOnlyHigh] = useState(false);
  const [adding, setAdding] = useState<ColumnId | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [target, setTarget] = useState<{column: ColumnId; before: string | null} | null>(null);
  const [news, setNews] = useState('');
  const [seen, setSeen] = useState<ColumnId>('backlog');
  const board = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | null>(null);

  const isFiltered = Boolean(query.trim()) || people.length > 0 || onlyMine || onlyHigh;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter(i => (!q || \`\${i.id} \${i.title} \${LABELS[i.label].name}\`.toLowerCase().includes(q)) && (!people.length || (i.assignee && people.includes(i.assignee))) && (!onlyMine || isMine(i)) && (!onlyHigh || i.priority === 'urgent' || i.priority === 'high'));
  }, [issues, query, people, onlyMine, onlyHigh]);

  const total = sum(issues.filter(i => i.column !== 'backlog'));
  const shipped = sum(issues.filter(i => i.column === 'shipped'));
  const open = issues.find(i => i.id === openId) ?? null;
  const columnName = useCallback((id: ColumnId) => columns.find(c => c.id === id)!.name, [columns]);

  const move = useCallback(
    (id: string, to: ColumnId, before: string | null) => {
      const card = issues.find(i => i.id === id)!;
      const rest = issues.filter(i => i.id !== id);
      const moved = {...card, column: to, days: card.column === to ? card.days : 0};
      const at = before ? rest.findIndex(i => i.id === before) : -1;
      setIssues(at < 0 ? [...rest, moved] : [...rest.slice(0, at), moved, ...rest.slice(at)]);
      if (card.column === to) return;
      setNews(\`\${id} moved to \${columnName(to)}\`);
      const limit = columns.find(c => c.id === to)!.limit;
      const count = rest.filter(i => i.column === to).length + 1;
      if (limit && count > limit) {
        const dismiss = showToast({
          body: \`\${columnName(to)} now has \${count} issues. The limit is \${limit}.\`,
          uniqueID: 'wip',
          endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { setIssues(issues); dismiss(); }} />,
        });
      }
    },
    [issues, columns, columnName, showToast],
  );

  const moveColumn = (id: ColumnId, before: ColumnId | null) => {
    if (id === before) return;
    const column = columns.find(c => c.id === id)!;
    const rest = columns.filter(c => c.id !== id);
    const at = before ? rest.findIndex(c => c.id === before) : rest.length;
    setColumns([...rest.slice(0, at), column, ...rest.slice(at)]);
    setNews(\`\${column.name} is now column \${at + 1}\`);
  };
  const nudgeColumn = (id: ColumnId, by: -1 | 1) => {
    const at = columns.findIndex(c => c.id === id);
    moveColumn(id, by < 0 ? columns[at - 1].id : (columns[at + 2]?.id ?? null));
  };

  const onCardKey = (e: ReactKeyboardEvent, issue: Issue) => {
    if (!e.shiftKey || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const at = columns.findIndex(c => c.id === issue.column);
    const mates = visible.filter(i => i.column === issue.column);
    const n = mates.findIndex(i => i.id === issue.id);
    if (e.key === 'ArrowRight' && at < columns.length - 1) move(issue.id, columns[at + 1].id, null);
    if (e.key === 'ArrowLeft' && at > 0) move(issue.id, columns[at - 1].id, null);
    if (e.key === 'ArrowUp' && n > 0) move(issue.id, issue.column, mates[n - 1].id);
    if (e.key === 'ArrowDown' && n < mates.length - 1) move(issue.id, issue.column, mates[n + 2]?.id ?? null);
    refocus.current = issue.id;
  };
  // A moved card is a new element in another column, so focus has to follow it.
  useEffect(() => {
    if (!refocus.current) return;
    const card = board.current?.querySelector<HTMLElement>(\`[data-open="\${refocus.current}"]\`);
    refocus.current = null;
    card?.focus();
    card?.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }, [issues]);

  const overColumn = (e: DragEvent, id: ColumnId) => {
    if (!drag) return;
    e.preventDefault();
    let before: string | null = null;
    if (drag.kind === 'card') {
      const cards = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-card]')];
      const next = cards.find(el => {
        const box = el.getBoundingClientRect();
        return el.dataset.card !== drag.id && e.clientY < box.top + box.height / 2;
      });
      before = next?.dataset.card ?? null;
    }
    if (target?.column !== id || target.before !== before) setTarget({column: id, before});
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    if (drag && target) {
      if (drag.kind === 'card') move(drag.id, target.column, target.before);
      else moveColumn(drag.id, target.column);
    }
    setDrag(null);
    setTarget(null);
  };
  const startDrag = (e: DragEvent, next: Drag) => {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', next.id);
    // Chrome cancels a drag if the source re-renders inside dragstart.
    setTimeout(() => setDrag(next), 0);
  };
  const endDrag = () => {
    setDrag(null);
    setTarget(null);
  };

  const add = (column: ColumnId, title: string) => {
    const id = \`RTE-\${227 + issues.length - ISSUES.length}\`;
    setIssues(all => [...all, {id, title, column, priority: 'medium', label: 'dispatch', points: 1, assignee: 'lena', body: '', steps: [], days: 0}]);
    setNews(\`\${id} added to \${columnName(column)}\`);
    // A new card must not vanish behind a filter it does not match.
    setQuery('');
    setPeople([]);
    setOnlyHigh(false);
  };
  const jump = (id: ColumnId) => board.current?.querySelector(\`[data-column="\${id}"]\`)?.scrollIntoView({behavior: 'smooth', inline: 'start', block: 'nearest'});
  const clear = () => {
    setQuery('');
    setPeople([]);
    setOnlyMine(false);
    setOnlyHigh(false);
  };

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        padding={0}
        header={
          <LayoutHeader padding={0}>
            <div {...stylex.props(s.header)}>
              <YardMark />
              <h1 {...stylex.props(s.title)}>{isPhone ? 'Routes' : 'Route planning'}</h1>
              <div {...stylex.props(s.sprint)}>
                {!isPhone && (
                  <span {...stylex.props(s.sprintText)}>
                    <span {...stylex.props(s.sprintName)}>{SPRINT.name}</span>
                    <span {...stylex.props(s.soft)}>{\`ends \${SPRINT.ends}\`}</span>
                  </span>
                )}
                {!isPhone && <Burndown left={total - shipped} total={total} />}
                <span {...stylex.props(s.sprintText)}>
                  <span {...stylex.props(s.sprintName)}>{\`\${shipped} of \${total} points\`}</span>
                  <span {...stylex.props(s.soft)}>{\`day \${SPRINT.day} of \${SPRINT.length}\`}</span>
                </span>
              </div>
              <span {...stylex.props(s.pushEnd, s.desktopOnly)}>
                <Button variant="primary" label="New issue" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setAdding(columns[0].id)} />
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.filters)}>
                <div {...stylex.props(s.search)}>
                  <TextInput label="Search issues" isLabelHidden placeholder="Search issues" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
                </div>
                <div role="group" aria-label="Assignee" {...stylex.props(s.faces)}>
                  {PERSON_IDS.map(id => {
                    const isOn = people.includes(id);
                    return (
                      <button key={id} type="button" aria-pressed={isOn} aria-label={PEOPLE[id].name} title={PEOPLE[id].name} onClick={() => setPeople(p => (isOn ? p.filter(x => x !== id) : [...p, id]))} {...stylex.props(s.tap, s.faceButton, isOn && s.faceOn, !isOn && people.length > 0 && s.faceOff)}>
                        <Face id={id} />
                      </button>
                    );
                  })}
                </div>
                <button type="button" aria-pressed={onlyMine} onClick={() => setOnlyMine(x => !x)} {...stylex.props(s.tap, s.chip, onlyMine && s.chipOn)}>
                  Mine
                </button>
                <button type="button" aria-pressed={onlyHigh} onClick={() => setOnlyHigh(x => !x)} {...stylex.props(s.tap, s.chip, onlyHigh && s.chipOn)}>
                  High priority
                </button>
                {isFiltered && (
                  <>
                    <span {...stylex.props(s.resultCount)}>{\`\${visible.length} of \${issues.length}\`}</span>
                    <Button size="sm" variant="ghost" label="Clear" onClick={clear} />
                  </>
                )}
              </div>

              {isPhone && (
                <nav aria-label="Columns" {...stylex.props(s.tabs)}>
                  {columns.map(c => (
                    <button key={c.id} type="button" aria-label={c.name} aria-current={seen === c.id || undefined} onClick={() => jump(c.id)} {...stylex.props(s.tap, s.tab, seen === c.id && s.tabOn)}>
                      <ColumnGlyph id={c.id} />
                      {visible.filter(i => i.column === c.id).length}
                    </button>
                  ))}
                </nav>
              )}

              <div
                ref={board}
                onScroll={e => {
                  if (!isPhone) return;
                  const el = e.currentTarget;
                  const at = Math.round(el.scrollLeft / el.clientWidth);
                  if (columns[at] && columns[at].id !== seen) setSeen(columns[at].id);
                }}
                {...stylex.props(s.board)}>
                {columns.map((column, at) => {
                  const all = issues.filter(i => i.column === column.id);
                  const cards = visible.filter(i => i.column === column.id);
                  const isTarget = target?.column === column.id;
                  if (folded.includes(column.id) && !isPhone)
                    return (
                      <button
                        key={column.id}
                        type="button"
                        data-column={column.id}
                        aria-label={\`Unfold \${column.name}, \${all.length} issues\`}
                        onClick={() => setFolded(f => f.filter(x => x !== column.id))}
                        onDragOver={e => overColumn(e, column.id)}
                        onDrop={drop}
                        {...stylex.props(s.tap, s.column, s.folded, isTarget && s.columnOver)}>
                        <ColumnGlyph id={column.id} />
                        <span {...stylex.props(s.colCount)}>{all.length}</span>
                        <span {...stylex.props(s.foldedName)}>{column.name}</span>
                      </button>
                    );
                  return (
                    <section
                      key={column.id}
                      data-column={column.id}
                      aria-label={column.name}
                      onDragOver={e => overColumn(e, column.id)}
                      onDrop={drop}
                      {...stylex.props(s.column, isTarget && drag?.kind === 'card' && s.columnOver, drag?.kind === 'column' && drag.id === column.id && s.columnDragged)}>
                      {isTarget && drag?.kind === 'column' && drag.id !== column.id && <span {...stylex.props(s.columnEdge)} />}
                      <header draggable={canDrag} onDragStart={e => startDrag(e, {kind: 'column', id: column.id})} onDragEnd={endDrag} {...stylex.props(s.colHead, canDrag && s.grab)}>
                        <ColumnGlyph id={column.id} />
                        <h2 {...stylex.props(s.colName)}>{column.name}</h2>
                        {column.limit ? <WipGauge count={all.length} limit={column.limit} /> : <span {...stylex.props(s.colCount)}>{all.length}</span>}
                        <span title={\`\${sum(all)} points\`} {...stylex.props(s.colPoints)}>{\`\${sum(all)} pt\`}</span>
                        <MoreMenu
                          size="sm"
                          variant="ghost"
                          label={\`\${column.name} options\`}
                          alignment="end"
                          items={[
                            {label: 'Move left', icon: ArrowLeftIcon, isDisabled: at === 0, onClick: () => nudgeColumn(column.id, -1)},
                            {label: 'Move right', icon: ArrowRightIcon, isDisabled: at === columns.length - 1, onClick: () => nudgeColumn(column.id, 1)},
                            ...(isPhone ? [] : [{label: 'Fold', icon: FoldHorizontalIcon, onClick: () => setFolded(f => [...f, column.id])}]),
                            ...(column.limit
                              ? [
                                  {type: 'divider' as const},
                                  {label: \`Raise limit to \${column.limit + 1}\`, onClick: () => setColumns(c => c.map(x => (x.id === column.id ? {...x, limit: x.limit! + 1} : x)))},
                                  {label: \`Lower limit to \${column.limit - 1}\`, isDisabled: column.limit === 1, onClick: () => setColumns(c => c.map(x => (x.id === column.id ? {...x, limit: x.limit! - 1} : x)))},
                                ]
                              : []),
                          ]}
                        />
                      </header>
                      <div {...stylex.props(s.cards)}>
                        {cards.map(issue => (
                          <Fragment key={issue.id}>
                            <div {...stylex.props(s.slot)}>
                              {isTarget && drag?.kind === 'card' && target.before === issue.id && <span {...stylex.props(s.slotLine)} />}
                              <IssueCard
                                issue={issue}
                                canDrag={canDrag}
                                isDragged={drag?.kind === 'card' && drag.id === issue.id}
                                onOpen={() => setOpenId(issue.id)}
                                onKeyDown={e => onCardKey(e, issue)}
                                onDragStart={e => startDrag(e, {kind: 'card', id: issue.id})}
                                onDragEnd={endDrag}
                                menu={columns.filter(c => c.id !== issue.column).map(c => ({label: \`Move to \${c.name}\`, icon: <ColumnGlyph id={c.id} />, onClick: () => move(issue.id, c.id, null)}))}
                              />
                            </div>
                          </Fragment>
                        ))}
                        <div {...stylex.props(s.slotEnd)}>{isTarget && drag?.kind === 'card' && target.before === null && <span {...stylex.props(s.slotLine)} />}</div>
                        {cards.length === 0 && adding !== column.id && <div {...stylex.props(s.none)}>{all.length ? 'No match here' : 'Empty'}</div>}
                        {adding === column.id ? (
                          <CardComposer onAdd={title => add(column.id, title)} onCancel={() => setAdding(null)} />
                        ) : (
                          <button type="button" onClick={() => setAdding(column.id)} {...stylex.props(s.tap, s.add)}>
                            <Icon icon={PlusIcon} size="sm" color="inherit" />
                            Add issue
                          </button>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          </LayoutContent>
        }
      />
      <div role="status" {...stylex.props(s.srOnly)}>
        {news}
      </div>
      <Drawer isOpen={open !== null} onOpenChange={isOpen => !isOpen && setOpenId(null)} side="end" width={isPhone ? '100%' : 440} padding={0} label={open ? \`\${open.id} details\` : 'Issue details'}>
        {open && <IssueDetail key={open.id} issue={open} columns={columns} onClose={() => setOpenId(null)} onMove={to => to !== open.column && move(open.id, to, null)} onChange={patch => setIssues(all => all.map(i => (i.id === open.id ? {...i, ...patch} : i)))} />}
      </Drawer>
    </div>
  );
}
`;export{e as default};