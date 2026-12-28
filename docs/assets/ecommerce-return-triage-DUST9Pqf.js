var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Returns Triage — the bench where a warehouse inspects each return and decides
 * two things: what the customer gets back, and where the item goes next.
 *
 * Frame: LayoutHeader (mark, day totals) | LayoutPanel start 328: the queue |
 * LayoutContent: inspection | LayoutPanel end 384: the decision and what it
 * costs.
 *
 * Marking a flaw on the photo changes the grade, the grade limits where the
 * item can go, and the cost of the return follows. Risk is the sum of its
 * signals, including one worked out from the weight on the scale. Deciding a
 * case moves it to Done, opens the next one, and can be undone.
 *
 * Responsive contract:
 * - >=1180px: three columns.
 * - 820-1179px: the decision sits under the inspection.
 * - <820px: queue first; a case opens over it with a back button.
 *
 * Container policy: rows for the queue, bordered panels for each inspection
 * check, plain sections in the decision column.
 *
 * Fixture policy: ten cases in integer cents and grams, with local photos.
 * No clocks or randomness.
 */

import {useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowLeftIcon, CameraIcon, SearchIcon, TruckIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'overshirt' | 'boots' | 'jacket' | 'lamp' | 'headphones' | 'watch' | 'pourover';

/** 1 is cosmetic, 2 needs repair, 3 cannot be sold. */
interface Flaw {
  id: string;
  label: string;
  level: 1 | 2 | 3;
  x: number;
  y: number;
}

interface Signal {
  label: string;
  weight: number;
}

interface Case {
  id: string;
  item: string;
  kind: Kind;
  customer: string;
  cents: number;
  repair: number;
  reason: string;
  note: string;
  days: number;
  sent: number;
  /** Null until the box is scanned at the dock. */
  arrived: number | null;
  flaws: Flaw[];
  found: string[];
  signals: Signal[];
  /** Past orders, oldest first: K kept, R returned. */
  orders: string;
}

const CASES: Case[] = [
  {
    id: 'R-4417', item: 'Loden wool overshirt', kind: 'overshirt', customer: 'Maya Okafor', cents: 17800, repair: 1800, reason: 'Changed mind', note: 'Beautiful wool, but warmer than I need. Wore it on one trip.', days: 12, sent: 1120, arrived: 1112, orders: 'KKKRKKKKKRKKK', found: ['pocket'], signals: [],
    flaws: [{id: 'pocket', label: 'Pilling on the pocket', level: 1, x: 28, y: 71}, {id: 'collar', label: 'Collar has lost its shape', level: 1, x: 32, y: 27}, {id: 'button', label: 'Second button is loose', level: 2, x: 44, y: 65}],
  },
  {
    id: 'R-4402', item: 'Halyard field watch', kind: 'watch', customer: 'Devin Cole', cents: 89900, repair: 16000, reason: 'Not as described', note: 'Not what the photos showed. Sending it straight back.', days: 6, sent: 640, arrived: 210, orders: 'KRRKRRR', found: ['serial'],
    signals: [{label: 'Serial number is from another unit', weight: 30}, {label: 'Five returns in seven orders', weight: 15}],
    flaws: [{id: 'serial', label: 'Serial does not match the order', level: 3, x: 28, y: 26}, {id: 'glass', label: 'Scratch on the glass', level: 2, x: 47, y: 58}, {id: 'strap', label: 'Strap is worn', level: 1, x: 80, y: 34}],
  },
  {
    id: 'R-4398', item: 'Harlan leather boots', kind: 'boots', customer: 'Nora Ruiz', cents: 24800, repair: 3500, reason: 'Too small', note: 'Half a size up would be perfect.', days: 4, sent: 1980, arrived: 1976, orders: 'KKKKRKKK', found: [], signals: [],
    flaws: [{id: 'sole', label: 'Grit in the tread', level: 1, x: 47, y: 77}, {id: 'toe', label: 'Crease across the toe', level: 1, x: 56, y: 66}, {id: 'welt', label: 'Sole is coming away', level: 3, x: 79, y: 65}],
  },
  {
    id: 'R-4395', item: 'Stoneware pour-over', kind: 'pourover', customer: 'Sam Whitfield', cents: 7800, repair: 2200, reason: 'Arrived damaged', note: 'There is a chip in the rim. It was like that in the box.', days: 3, sent: 1480, arrived: 1476, orders: 'KKKKKKRKKKKK', found: ['rim'], signals: [],
    flaws: [{id: 'rim', label: 'Chip in the rim', level: 2, x: 65, y: 40}, {id: 'glass', label: 'Crack in the carafe', level: 3, x: 50, y: 80}, {id: 'stain', label: 'Coffee stains', level: 1, x: 57, y: 54}],
  },
  {
    id: 'R-4391', item: 'Aria headphones', kind: 'headphones', customer: 'Alex Moreau', cents: 32900, repair: 6400, reason: 'Changed mind', note: 'Decided I do not need them.', days: 27, sent: 620, arrived: 616, orders: 'KRKRKRR', found: ['pad'],
    signals: [{label: 'Paired and used for 26 days', weight: 20}, {label: 'Three returns in the last 90 days', weight: 20}],
    flaws: [{id: 'pad', label: 'Ear pad is scuffed', level: 1, x: 31, y: 40}, {id: 'band', label: 'Crease in the headband', level: 1, x: 65, y: 20}, {id: 'crackle', label: 'Right side crackles', level: 2, x: 60, y: 68}],
  },
  {
    id: 'R-4388', item: 'Cove table lamp', kind: 'lamp', customer: 'Priya Desai', cents: 16000, repair: 5200, reason: 'Arrived damaged', note: 'The base has a crack in the glaze. Photo attached.', days: 2, sent: 2350, arrived: 2344, orders: 'KKKKK', found: ['base'], signals: [],
    flaws: [{id: 'base', label: 'Crack in the glaze', level: 3, x: 66, y: 74}, {id: 'pleat', label: 'Pleats are bent', level: 1, x: 58, y: 34}, {id: 'socket', label: 'Shade sits loose', level: 2, x: 65, y: 51}],
  },
  {
    id: 'R-4386', item: 'Harlan leather boots', kind: 'boots', customer: 'Theo Lindqvist', cents: 24800, repair: 3500, reason: 'Too big', note: 'Only tried them on inside.', days: 29, sent: 1980, arrived: 2004, orders: 'KKRKRKR', found: ['sole', 'toe'],
    signals: [{label: 'Worn outside, but says they were not', weight: 30}, {label: 'Sent back on the last day allowed', weight: 5}],
    flaws: [{id: 'sole', label: 'Grit in the tread', level: 1, x: 47, y: 77}, {id: 'toe', label: 'Crease across the toe', level: 1, x: 56, y: 66}, {id: 'welt', label: 'Sole is coming away', level: 3, x: 79, y: 65}],
  },
  {
    id: 'R-4383', item: 'Aria headphones', kind: 'headphones', customer: 'Jonah Pike', cents: 32900, repair: 6400, reason: 'Stopped working', note: 'Right side cuts out after about ten minutes.', days: 19, sent: 620, arrived: null, orders: 'KKKK', found: [], signals: [],
    flaws: [{id: 'pad', label: 'Ear pad is scuffed', level: 1, x: 31, y: 40}, {id: 'band', label: 'Crease in the headband', level: 1, x: 65, y: 20}, {id: 'crackle', label: 'Right side crackles', level: 2, x: 60, y: 68}],
  },
  {
    id: 'R-4379', item: 'Cove table lamp', kind: 'lamp', customer: 'Iris Chen', cents: 16000, repair: 5200, reason: 'Changed mind', note: 'Lovely, but too tall for the shelf.', days: 8, sent: 2350, arrived: 2351, orders: 'KKKKKKKRKK', found: [], signals: [],
    flaws: [{id: 'base', label: 'Crack in the glaze', level: 3, x: 66, y: 74}, {id: 'pleat', label: 'Pleats are bent', level: 1, x: 58, y: 34}, {id: 'socket', label: 'Shade sits loose', level: 2, x: 65, y: 51}],
  },
  {
    id: 'R-4371', item: 'Cotton chore jacket', kind: 'jacket', customer: 'Grace Holloway', cents: 16500, repair: 2200, reason: 'Wrong item', note: 'I ordered the navy one.', days: 5, sent: 860, arrived: 861, orders: 'KKKKRKK', found: [], signals: [],
    flaws: [{id: 'cuff', label: 'Ink on the cuff', level: 2, x: 15, y: 85}, {id: 'collar', label: 'Makeup on the collar', level: 1, x: 30, y: 21}, {id: 'pocket', label: 'Pocket seam is open', level: 2, x: 39, y: 76}],
  },
];

// ============= RULES AND MATH =============

type Grade = 'A' | 'B' | 'C' | 'D';
type Refund = 'full' | 'partial' | 'exchange' | 'deny';
type Route = 'restock' | 'openbox' | 'repair' | 'bulk' | 'recycle';

const GRADES: Record<Grade, string> = {A: 'Like new', B: 'Small flaws', C: 'Needs repair', D: 'Cannot be sold'};
const ROUTES: {id: Route; name: string; share: number; handling: number; grades: Grade[]}[] = [
  {id: 'restock', name: 'Back on the shelf', share: 1, handling: 400, grades: ['A']},
  {id: 'openbox', name: 'Sell as open box', share: 0.7, handling: 900, grades: ['A', 'B']},
  {id: 'repair', name: 'Repair, then sell', share: 0.8, handling: 900, grades: ['B', 'C']},
  {id: 'bulk', name: 'Sell in bulk', share: 0.18, handling: 200, grades: ['A', 'B', 'C']},
  {id: 'recycle', name: 'Recycle', share: 0, handling: 200, grades: ['A', 'B', 'C', 'D']},
];
const REFUNDS: {id: Refund; label: string}[] = [
  {id: 'full', label: 'Full'},
  {id: 'partial', label: 'Partial'},
  {id: 'exchange', label: 'Swap'},
  {id: 'deny', label: 'Deny'},
];
const LABEL_COST = 850;
const SEND_BACK = 1200;
const NEW_UNIT = 0.55;
const HIGH_RISK = 60;
const SOME_RISK = 30;

const money = (cents: number) => \`\${cents < 0 ? '−' : ''}$\${String(Math.floor(Math.abs(cents) / 100)).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',')}.\${String(Math.abs(cents) % 100).padStart(2, '0')}\`;
const grams = (n: number) => \`\${String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',')} g\`;

function gradeOf(item: Case, found: string[]): Grade {
  const worst = Math.max(0, ...item.flaws.filter(flaw => found.includes(flaw.id)).map(flaw => flaw.level));
  return (['A', 'B', 'C', 'D'] as Grade[])[worst];
}

function signalsOf(item: Case): Signal[] {
  const missing = item.arrived == null ? 0 : item.sent - item.arrived;
  return missing > item.sent * 0.15 ? [{label: \`Box is \${grams(missing)} lighter than we sent\`, weight: 45}, ...item.signals] : item.signals;
}
const riskOf = (item: Case) => Math.min(100, signalsOf(item).reduce((sum, signal) => sum + signal.weight, 0));

const valueOf = (item: Case, route: Route) => Math.round(item.cents * (ROUTES.find(entry => entry.id === route)?.share ?? 0));
const handlingOf = (item: Case, route: Route) => (ROUTES.find(entry => entry.id === route)?.handling ?? 0) + (route === 'repair' ? item.repair : 0);

interface Draft {
  refund: Refund;
  /** Percent held back on a partial refund. */
  held: number;
  route: Route;
}

function bestRoute(item: Case, grade: Grade): Route {
  return ROUTES.filter(route => route.grades.includes(grade)).reduce((best, route) => (valueOf(item, route.id) - handlingOf(item, route.id) > valueOf(item, best.id) - handlingOf(item, best.id) ? route : best)).id;
}

function suggest(item: Case, found: string[]): Draft & {why: string} {
  const grade = gradeOf(item, found);
  const risk = riskOf(item);
  const route = bestRoute(item, grade);
  if (risk >= HIGH_RISK) return {refund: 'deny', held: 20, route, why: 'The box and serial do not match what we sent.'};
  if (item.reason === 'Too small' || item.reason === 'Too big') {
    if (risk >= SOME_RISK) return {refund: 'partial', held: 30, route, why: 'They were worn outside, so hold back part of the price.'};
    return {refund: 'exchange', held: 20, route, why: 'They want another size and the item is clean.'};
  }
  if (risk >= SOME_RISK) return {refund: 'partial', held: 25, route, why: 'It was used for weeks and shows it.'};
  if (item.reason === 'Arrived damaged' || item.reason === 'Wrong item') return {refund: 'full', held: 20, route, why: 'This was our mistake.'};
  return {refund: 'full', held: 20, route, why: 'Good history and the right item came back.'};
}

interface CostLine {
  label: string;
  cents: number;
}
function costOf(item: Case, {refund, held, route}: Draft): {lines: CostLine[]; total: number; given: number} {
  const given = refund === 'full' ? item.cents : refund === 'partial' ? Math.round(item.cents * (1 - held / 100)) : 0;
  const lines: CostLine[] = [];
  if (given > 0) lines.push({label: 'Refund', cents: -given});
  if (refund === 'exchange') lines.push({label: 'New item to customer', cents: -Math.round(item.cents * NEW_UNIT)});
  lines.push({label: 'Return shipping', cents: -LABEL_COST});
  if (refund === 'deny') lines.push({label: 'Send the item back', cents: -SEND_BACK});
  else {
    const value = valueOf(item, route);
    if (value > 0) lines.push({label: 'Resale value', cents: value});
    lines.push({label: route === 'repair' ? 'Repair and handling' : 'Handling', cents: -handlingOf(item, route)});
  }
  return {lines, total: lines.reduce((sum, line) => sum + line.cents, 0), given};
}

function verdictOf(item: Case, draft: Draft): string {
  const {given} = costOf(item, draft);
  if (draft.refund === 'deny') return 'Deny and send back';
  if (draft.refund === 'exchange') return 'Send the exchange';
  return \`Refund \${money(given)}\`;
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#0B6B70, #6FD6D0)',
  '--color-text-accent': 'light-dark(#0A6165, #7ADBD5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04282A)',
  '--color-accent-muted': 'light-dark(rgba(11, 107, 112, 0.09), rgba(111, 214, 208, 0.13))',
  '--color-background-body': 'light-dark(#F5F7F7, #111414)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1E1E)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1E1E)',
  '--color-text-secondary': 'light-dark(#586363, #A4AFAF)',
  '--rt-tile': 'light-dark(#EDF1F1, #262C2C)',
  '--rt-low': 'light-dark(#2B7F55, #7CCB9F)',
  '--rt-mid': 'light-dark(#A66008, #EDB45C)',
  '--rt-high': 'light-dark(#BB2F3C, #FF8F96)',
  '--rt-line': 'light-dark(#33474A, #B9CACB)',
  '--rt-body': 'light-dark(#C9D6D7, #55686A)',
  '--rt-body-2': 'light-dark(#A9BCBE, #3F5052)',
} as CSSProperties;

const NARROW = '@media (max-width: 819px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  low: {color: 'var(--rt-low)'},
  mid: {color: 'var(--rt-mid)'},
  high: {color: 'var(--rt-high)'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {margin: 0, fontSize: 16, lineHeight: '20px', fontWeight: 650, marginInlineEnd: 'auto', whiteSpace: 'nowrap'},

  // ---- queue ----
  queue: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  queueTop: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', padding: 'var(--spacing-3)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  queueList: {flexGrow: 1, minHeight: 0, overflowY: 'auto', listStyle: 'none', margin: 0, padding: 'var(--spacing-2)'},
  row: {
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    height: 64,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  thumb: {position: 'relative', display: 'block', width: 48, height: 48, overflow: 'hidden', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rt-tile)'},
  rowEnd: {display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2},
  dial: {display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, fontVariantNumeric: 'tabular-nums'},

  // ---- inspection ----
  bench: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 820,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
  },
  caseHead: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-3)'},
  caseTitle: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 650, letterSpacing: '-0.015em'},
  quote: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', maxWidth: 560, textWrap: 'pretty'},
  panel: {borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-card)', minWidth: 0, overflow: 'hidden'},
  pad: {padding: 'var(--spacing-4)'},
  panelTitle: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  look: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.35fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  stage: {display: 'flex', flexDirection: 'column', backgroundColor: 'var(--rt-tile)'},
  stageBox: {position: 'relative', width: '100%', aspectRatio: '4 / 3', flexShrink: 0},
  stagePhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  caption: {display: 'flex', alignItems: 'center', gap: 8, flexGrow: 1, paddingInline: 'var(--spacing-4)', paddingBlock: 10, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  spot: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 30,
    height: 30,
    marginInlineStart: -15,
    marginBlockStart: -15,
    padding: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: '#FFFFFF',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'rgba(18, 26, 27, 0.72)', ':hover': '#0B6B70'},
    color: '#FFFFFF',
    boxShadow: '0 1px 6px rgba(0, 0, 0, 0.4)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    transitionProperty: 'background-color',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  spotOn: {backgroundColor: {default: '#BB2F3C', ':hover': '#BB2F3C'}},
  spotMinor: {backgroundColor: {default: '#A66008', ':hover': '#A66008'}},
  checks: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', padding: 'var(--spacing-4)'},
  gradeRow: {display: 'flex', alignItems: 'center', gap: 12, marginBlockEnd: 'var(--spacing-1)'},
  gradeTile: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--rt-low)',
    color: 'var(--color-background-card)',
    fontSize: 22,
    fontWeight: 700,
  },
  gradeMid: {backgroundColor: 'var(--rt-mid)'},
  gradeHigh: {backgroundColor: 'var(--rt-high)'},
  gradeText: {fontSize: 16, lineHeight: '22px', fontWeight: 650},
  check: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 20px', alignItems: 'center', columnGap: 8, minHeight: 28},
  checkNo: {textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  pair: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 'var(--spacing-4)'},
  svg: {display: 'block', width: '100%', overflow: 'visible'},
  svgText: {fontSize: 12, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  orders: {display: 'flex', flexWrap: 'wrap', gap: 5, marginBlockStart: 'var(--spacing-4)'},
  order: {width: 18, height: 30, borderRadius: 4, backgroundColor: 'var(--rt-body)'},
  orderBack: {backgroundColor: 'var(--rt-mid)'},
  legend: {display: 'flex', gap: 'var(--spacing-4)', marginBlockStart: 'var(--spacing-3)'},
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 10, height: 10, borderRadius: 3, backgroundColor: 'var(--rt-body)'},

  riskHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 'var(--spacing-3)'},
  riskTrack: {position: 'relative', display: 'flex', gap: 2, height: 14, marginBlockStart: 'var(--spacing-3)', borderRadius: 4, backgroundColor: 'var(--rt-tile)', overflow: 'hidden'},
  riskPart: {height: '100%', backgroundColor: 'var(--rt-low)', opacity: {default: 1}},
  riskMid: {backgroundColor: 'var(--rt-mid)'},
  riskHigh: {backgroundColor: 'var(--rt-high)'},
  riskScale: {position: 'relative', height: 20, marginBlockStart: 4},
  riskMark: {position: 'absolute', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  signal: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 'var(--spacing-3)', paddingBlock: 8, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  signals: {marginBlockStart: 'var(--spacing-3)', marginBlockEnd: -8},

  // ---- decision ----
  decide: {display: 'flex', flexDirection: 'column'},
  part: {padding: 'var(--spacing-4)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  partLast: {borderBlockEndWidth: 0},
  hint: {margin: 0, marginBlockStart: 4, marginBlockEnd: 'var(--spacing-3)', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  heldRow: {marginBlockStart: 'var(--spacing-4)'},
  heldHead: {display: 'flex', justifyContent: 'space-between', marginBlockEnd: 4},
  routes: {display: 'flex', flexDirection: 'column', gap: 2, marginBlockStart: 'var(--spacing-2)', marginInline: -8},
  route: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, height: 38, paddingInline: 8, borderRadius: 'var(--radius-element)', cursor: 'pointer', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  routeOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  routeOff: {color: 'var(--color-text-disabled)', cursor: 'not-allowed', backgroundColor: {default: 'transparent', ':hover': 'transparent'}},
  radio: {width: 16, height: 16, margin: 0, accentColor: 'var(--color-accent)', borderRadius: 'var(--radius-full)', outline: {default: 'none', ':focus-visible': FOCUS}, outlineOffset: 2},
  bill: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 6, margin: 0, fontVariantNumeric: 'tabular-nums'},
  dd: {margin: 0, textAlign: 'end'},
  billTotal: {fontSize: 17, lineHeight: '24px', fontWeight: 650, paddingBlockStart: 8},
  split: {display: 'flex', gap: 2, height: 10, marginBlockStart: 'var(--spacing-3)', borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--rt-tile)'},
  splitBack: {backgroundColor: 'var(--rt-low)', transitionProperty: 'width', transitionDuration: {default: '220ms', [REDUCED]: '0ms'}},
  splitText: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 6},
  act: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-4)'},
  waiting: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', columnGap: 'var(--spacing-3)', alignItems: 'center'},
  waitingIcon: {display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--rt-tile)', color: 'var(--color-text-accent)'},
});

// ============= PHOTOS =============

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

/**
 * Places a 4:3 photo inside a square frame: \`cx\` and \`cy\` say what to center on,
 * \`zoom\` how close to stand. It never shows past the edge of the photo.
 */
function crop(cx: number, cy: number, zoom: number): CSSProperties {
  const width = (zoom * 4) / 3;
  const left = Math.min(0, Math.max(1 - width, 0.5 - cx * width));
  const top = Math.min(0, Math.max(1 - zoom, 0.5 - cy * zoom));
  return {position: 'absolute', left: \`\${left * 100}%\`, top: \`\${top * 100}%\`, width: \`\${width * 100}%\`, height: \`\${zoom * 100}%\`, maxWidth: 'none', objectFit: 'cover'};
}

const SHOTS: Record<Kind, {src: string; frame: CSSProperties}> = {
  overshirt: {src: photo('catalog/shop-wool-overshirt.webp'), frame: crop(0.45, 0.49, 1.08)},
  boots: {src: photo('catalog/shop-leather-boots.webp'), frame: crop(0.52, 0.53, 1.18)},
  jacket: {src: photo('catalog/ecom-jacket.webp'), frame: crop(0.28, 0.51, 1.34)},
  lamp: {src: photo('catalog/ecom-lamp-ceramic.webp'), frame: crop(0.65, 0.47, 1.2)},
  headphones: {src: photo('catalog/shop-headphones.webp'), frame: crop(0.5, 0.5, 1.05)},
  watch: {src: photo('catalog/ecom-fieldwatch.webp'), frame: crop(0.46, 0.48, 1.12)},
  pourover: {src: photo('catalog/ecom-pourover.webp'), frame: crop(0.55, 0.62, 1.12)},
};

/** An arrow turning back on itself. */
function TriageMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8.500 11h7.500a4.250 4.250 0 0 1 0 8.500h-4.500M12 7.300 8.300 11l3.700 3.700" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.300" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const riskColor = (risk: number) => (risk >= HIGH_RISK ? 'var(--rt-high)' : risk >= SOME_RISK ? 'var(--rt-mid)' : 'var(--rt-low)');

/** A ring filled to the risk score. */
function RiskDial({risk}: {risk: number}) {
  const length = 2 * Math.PI * 6;
  return (
    <span {...stylex.props(s.dial, risk >= HIGH_RISK ? s.high : risk >= SOME_RISK ? s.mid : s.quiet)} aria-label={\`Risk \${risk} of 100\`}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6" fill="none" stroke="var(--rt-body)" strokeWidth="2.600" />
        {risk > 0 && <circle cx="8" cy="8" r="6" fill="none" stroke={riskColor(risk)} strokeWidth="2.600" strokeDasharray={\`\${(risk / 100) * length} \${length}\`} transform="rotate(-90 8 8)" />}
      </svg>
      {risk}
    </span>
  );
}

/** What we sent against what the dock scale read. */
function WeightScale({sent, arrived}: {sent: number; arrived: number}) {
  const max = Math.max(sent, arrived) * 1.12;
  const at = (n: number) => (n / max) * 300;
  const isLight = sent - arrived > sent * 0.15;
  const color = isLight ? 'var(--rt-high)' : 'var(--rt-low)';
  return (
    <svg viewBox="0 0 300 92" role="img" aria-label={\`Sent \${grams(sent)}, arrived \${grams(arrived)}\`} {...stylex.props(s.svg)}>
      <text x="0" y="12" fill="var(--color-text-secondary)" {...stylex.props(s.svgText)}>
        Sent <tspan fill="var(--color-text-primary)">{grams(sent)}</tspan>
      </text>
      <rect x="0" y="19" width="300" height="12" rx="3" fill="var(--rt-tile)" />
      <rect x="0" y="19" width={at(sent)} height="12" rx="3" fill="var(--rt-body-2)" />
      <text x="0" y="57" fill="var(--color-text-secondary)" {...stylex.props(s.svgText)}>
        Arrived{' '}
        <tspan fill={isLight ? color : 'var(--color-text-primary)'} fontWeight={isLight ? 650 : 400}>
          {grams(arrived)}
        </tspan>
      </text>
      <rect x="0" y="64" width="300" height="12" rx="3" fill="var(--rt-tile)" />
      <rect x="0" y="64" width={at(arrived)} height="12" rx="3" fill={color} />
      {isLight && <rect x={at(arrived) + 2} y="65" width={at(sent) - at(arrived) - 3} height="10" rx="2" fill="none" stroke={color} strokeDasharray="3 3" />}
      <path d={\`M\${at(sent)} 16v64\`} stroke="var(--rt-line)" strokeWidth="1.500" />
    </svg>
  );
}

// ============= INSPECTION =============

interface BenchProps {
  item: Case;
  found: string[];
  isLocked: boolean;
  onToggle: (flaw: string) => void;
  onBack?: () => void;
  decision?: ReactNode;
}

function Bench({item, found, isLocked, onToggle, onBack, decision}: BenchProps) {
  const grade = gradeOf(item, found);
  const signals = signalsOf(item);
  const risk = riskOf(item);
  const returned = item.orders.split('R').length - 1;
  return (
    <div {...stylex.props(s.bench)}>
      <header {...stylex.props(s.caseHead)}>
        {onBack != null && <IconButton variant="ghost" label="Back to the queue" icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={onBack} />}
        <div>
          <h2 {...stylex.props(s.caseTitle)}>{item.item}</h2>
          <div {...stylex.props(s.quiet, s.num)}>
            {item.id}, {money(item.cents)}, delivered {item.days} days ago
          </div>
          <p {...stylex.props(s.quote)}>
            {item.customer} wrote: “{item.note}”
          </p>
        </div>
      </header>

      {item.arrived == null ? (
        <section {...stylex.props(s.panel, s.pad)}>
          <div {...stylex.props(s.waiting)}>
            <span {...stylex.props(s.waitingIcon)}>
              <Icon icon={TruckIcon} size="md" color="inherit" />
            </span>
            <div>
              <div {...stylex.props(s.strong)}>Not here yet</div>
              <div {...stylex.props(s.quiet)}>Last scanned in Columbus this morning. Due at the dock tomorrow, July 10.</div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section aria-label="Condition" {...stylex.props(s.panel, s.look)}>
            <div {...stylex.props(s.stage)}>
              <div {...stylex.props(s.stageBox)}>
                <img src={SHOTS[item.kind].src} alt={\`\${item.item}, photographed by \${item.customer}\`} {...stylex.props(s.stagePhoto)} />
                {item.flaws.map((flaw, index) => {
                  const isOn = found.includes(flaw.id);
                  return (
                    <button key={flaw.id} type="button" aria-pressed={isOn} aria-label={flaw.label} disabled={isLocked} onClick={() => onToggle(flaw.id)} style={{insetInlineStart: \`\${flaw.x}%\`, insetBlockStart: \`\${flaw.y}%\`}} {...stylex.props(s.spot, isOn && s.spotOn, isOn && flaw.level === 1 && s.spotMinor)}>
                      {index + 1}
                    </button>
                  );
                })}
              </div>
              <div {...stylex.props(s.caption)}>
                <Icon icon={CameraIcon} size="sm" color="inherit" />
                <span>
                  {item.customer.split(' ')[0]}’s photo. Tap a spot to mark it.
                </span>
              </div>
            </div>
            <div {...stylex.props(s.checks)}>
              <div aria-live="polite" {...stylex.props(s.gradeRow)}>
                <span {...stylex.props(s.gradeTile, (grade === 'B' || grade === 'C') && s.gradeMid, grade === 'D' && s.gradeHigh)}>{grade}</span>
                <div>
                  <div {...stylex.props(s.gradeText)}>{GRADES[grade]}</div>
                  <div {...stylex.props(s.quiet, s.small)}>Mark what you find</div>
                </div>
              </div>
              {item.flaws.map((flaw, index) => (
                <div key={flaw.id} {...stylex.props(s.check)}>
                  <CheckboxInput label={flaw.label} value={found.includes(flaw.id)} isDisabled={isLocked} onChange={() => onToggle(flaw.id)} />
                  <span {...stylex.props(s.checkNo)}>{index + 1}</span>
                </div>
              ))}
            </div>
          </section>

          <div {...stylex.props(s.pair)}>
            <section aria-label="Weight" {...stylex.props(s.panel, s.pad)}>
              <h3 {...stylex.props(s.panelTitle)}>{item.sent - item.arrived > item.sent * 0.15 ? 'Something is missing' : 'Weight matches'}</h3>
              <div style={{marginBlockStart: 14}}>
                <WeightScale sent={item.sent} arrived={item.arrived} />
              </div>
            </section>
            <section aria-label="Order history" {...stylex.props(s.panel, s.pad)}>
              <h3 {...stylex.props(s.panelTitle)}>
                {returned === 0 ? 'First return' : \`Sent back \${returned} of \${item.orders.length} orders\`}
              </h3>
              <div role="img" aria-label={\`\${returned} returned, \${item.orders.length - returned} kept\`} {...stylex.props(s.orders)}>
                {Array.from(item.orders, (order, index) => (
                  <span key={index} {...stylex.props(s.order, order === 'R' && s.orderBack)} />
                ))}
              </div>
              <div {...stylex.props(s.legend, s.quiet, s.small)}>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch)} />
                  Kept
                </span>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch, s.orderBack)} />
                  Sent back
                </span>
              </div>
            </section>
          </div>
        </>
      )}

      <section aria-label="Risk" {...stylex.props(s.panel, s.pad)}>
        <div {...stylex.props(s.riskHead)}>
          <h3 {...stylex.props(s.panelTitle)}>{risk >= HIGH_RISK ? 'High risk' : risk >= SOME_RISK ? 'Some risk' : 'Low risk'}</h3>
          <span {...stylex.props(s.strong, s.num, risk >= HIGH_RISK ? s.high : risk >= SOME_RISK ? s.mid : s.low)}>{risk} of 100</span>
        </div>
        <div aria-hidden="true" {...stylex.props(s.riskTrack)}>
          {signals.map(signal => (
            <span key={signal.label} {...stylex.props(s.riskPart, risk >= SOME_RISK && s.riskMid, risk >= HIGH_RISK && s.riskHigh)} style={{width: \`\${signal.weight}%\`}} />
          ))}
        </div>
        <div aria-hidden="true" {...stylex.props(s.riskScale, s.small, s.quiet)}>
          <span {...stylex.props(s.riskMark)} style={{insetInlineStart: \`\${SOME_RISK}%\`}}>
            Look closer
          </span>
          <span {...stylex.props(s.riskMark)} style={{insetInlineStart: \`\${HIGH_RISK}%\`}}>
            Likely fraud
          </span>
        </div>
        {signals.length > 0 && (
          <div {...stylex.props(s.signals)}>
            {signals.map(signal => (
              <div key={signal.label} {...stylex.props(s.signal)}>
                <span>{signal.label}</span>
                <span {...stylex.props(s.num)}>+{signal.weight}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      {decision != null && <section {...stylex.props(s.panel)}>{decision}</section>}
    </div>
  );
}

// ============= DECISION =============

interface DecisionProps {
  item: Case;
  found: string[];
  draft: Draft;
  why: string;
  isTouched: boolean;
  done?: Draft;
  onDraft: (change: Partial<Draft>) => void;
  onReset: () => void;
  onDecide: () => void;
  onReopen: () => void;
}

function Decision({item, found, draft, why, isTouched, done, onDraft, onReset, onDecide, onReopen}: DecisionProps) {
  const grade = gradeOf(item, found);
  const shown = done ?? draft;
  const {lines, total} = costOf(item, shown);
  const isWaiting = item.arrived == null;
  const kept = Math.max(0, Math.min(1, (item.cents + total) / item.cents));
  if (isWaiting) {
    return (
      <div {...stylex.props(s.part, s.partLast)}>
        <h3 {...stylex.props(s.panelTitle)}>Decide when it arrives</h3>
        <p {...stylex.props(s.hint)}>Nothing can be refunded or restocked until the box is scanned at the dock.</p>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.decide)}>
      <div {...stylex.props(s.part)}>
        <h3 {...stylex.props(s.panelTitle)}>{done == null ? 'What the customer gets' : 'Decided'}</h3>
        <p {...stylex.props(s.hint)}>
          {done == null ? (isTouched ? 'You changed the suggestion.' : \`Suggested. \${why}\`) : verdictOf(item, done)}
        </p>
        <SegmentedControl label="Refund" layout="fill" isDisabled={done != null} value={shown.refund} onChange={value => onDraft({refund: value as Refund})}>
          {REFUNDS.map(option => (
            <SegmentedControlItem key={option.id} value={option.id} label={option.label} />
          ))}
        </SegmentedControl>
        {shown.refund === 'partial' && (
          <div {...stylex.props(s.heldRow)}>
            <div {...stylex.props(s.heldHead)}>
              <span>Hold back</span>
              <span {...stylex.props(s.strong, s.num)}>
                {shown.held}%, {money(Math.round((item.cents * shown.held) / 100))}
              </span>
            </div>
            <Slider label="Percent to hold back" isLabelHidden valueDisplay="none" min={5} max={75} step={5} isDisabled={done != null} value={shown.held} onChange={(held: number) => onDraft({held})} formatValue={value => \`\${value}%\`} />
          </div>
        )}
      </div>

      <div {...stylex.props(s.part)}>
        <h3 {...stylex.props(s.panelTitle)}>Where the item goes</h3>
        {shown.refund === 'deny' ? (
          <p {...stylex.props(s.hint)} style={{marginBlockEnd: 0}}>
            Back to {item.customer}, with a note about what we found.
          </p>
        ) : (
          <div role="radiogroup" aria-label="Where the item goes" {...stylex.props(s.routes)}>
            {ROUTES.map(route => {
              const isOff = !route.grades.includes(grade) || (done != null && done.route !== route.id);
              const isOn = shown.route === route.id;
              const worth = valueOf(item, route.id) - handlingOf(item, route.id);
              return (
                <label key={route.id} {...stylex.props(s.route, isOn && s.routeOn, isOff && s.routeOff)}>
                  <input type="radio" name="route" checked={isOn} disabled={isOff} onChange={() => onDraft({route: route.id})} {...stylex.props(s.radio)} />
                  <span>{route.name}</span>
                  <span {...stylex.props(s.num, !isOn && !isOff && s.quiet)}>{route.grades.includes(grade) ? money(worth) : \`Not for \${grade}\`}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div {...stylex.props(s.part, s.partLast)}>
        <dl {...stylex.props(s.bill)}>
          {lines.map(line => (
            <FragmentLine key={line.label} line={line} />
          ))}
          <dt {...stylex.props(s.billTotal)}>{total < 0 ? 'This return costs us' : 'We come out ahead'}</dt>
          <dd {...stylex.props(s.dd, s.billTotal)}>{money(Math.abs(total))}</dd>
        </dl>
        <div aria-hidden="true" {...stylex.props(s.split)}>
          <span {...stylex.props(s.splitBack)} style={{width: \`\${kept * 100}%\`}} />
        </div>
        <div {...stylex.props(s.splitText, s.small, s.quiet)}>
          <span {...stylex.props(s.num)}>{Math.round(kept * 100)}% of {money(item.cents)} kept</span>
        </div>
        <div {...stylex.props(s.act)}>
          {done == null ? (
            <>
              <Button variant="primary" size="lg" width="100%" label={verdictOf(item, draft)} onClick={onDecide} />
              {isTouched && <Button variant="ghost" width="100%" label="Use the suggestion" onClick={onReset} />}
            </>
          ) : (
            <Button size="lg" width="100%" label="Reopen" onClick={onReopen} />
          )}
        </div>
      </div>
    </div>
  );
}

function FragmentLine({line}: {line: CostLine}) {
  return (
    <>
      <dt {...stylex.props(s.quiet)}>{line.label}</dt>
      <dd {...stylex.props(s.dd, line.cents > 0 && s.low)}>{line.cents > 0 ? \`+\${money(line.cents)}\` : money(line.cents)}</dd>
    </>
  );
}

// ============= PAGE =============

export default function EcommerceReturnTriage() {
  const showToast = useToast();
  const isWide = useMediaQuery('(min-width: 1180px)');
  const isNarrow = useMediaQuery('(max-width: 819px)');
  const scrollRef = useRef<HTMLDivElement>(null);
  const [found, setFound] = useState<Record<string, string[]>>(() => Object.fromEntries(CASES.map(item => [item.id, item.found])));
  const [drafts, setDrafts] = useState<Record<string, Partial<Draft>>>({});
  const [done, setDone] = useState<Record<string, Draft>>({});
  const [selectedId, setSelectedId] = useState(CASES[0].id);
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [query, setQuery] = useState('');

  const selected = CASES.find(item => item.id === selectedId) ?? CASES[0];
  const marks = found[selected.id];
  const grade = gradeOf(selected, marks);
  const suggestion = suggest(selected, marks);
  const edits = drafts[selected.id] ?? {};
  const wanted = edits.route ?? suggestion.route;
  const isAllowed = ROUTES.some(route => route.id === wanted && route.grades.includes(grade));
  const draft: Draft = {refund: edits.refund ?? suggestion.refund, held: edits.held ?? suggestion.held, route: isAllowed ? wanted : suggestion.route};
  const isTouched = draft.refund !== suggestion.refund || draft.route !== suggestion.route || (draft.refund === 'partial' && draft.held !== suggestion.held);

  const todo = CASES.filter(item => done[item.id] == null);
  const finished = CASES.filter(item => done[item.id] != null);
  const words = query.trim().toLowerCase();
  const rows = useMemo(
    () => CASES.filter(item => (tab === 'done') === (done[item.id] != null)).filter(item => \`\${item.id} \${item.item} \${item.customer} \${item.reason}\`.toLowerCase().includes(words)),
    [tab, done, words],
  );
  const refunded = finished.reduce((sum, item) => sum + costOf(item, done[item.id]).given, 0);
  const saved = finished.reduce((sum, item) => sum + (done[item.id].refund === 'deny' ? 0 : valueOf(item, done[item.id].route)), 0);

  const open = (id: string) => {
    setSelectedId(id);
    setIsOpen(true);
    scrollRef.current?.scrollTo({top: 0});
  };
  const decide = () => {
    const id = selected.id;
    const verdict = verdictOf(selected, draft);
    setDone(current => ({...current, [id]: draft}));
    const at = todo.findIndex(item => item.id === id);
    const next = todo[at + 1] ?? todo[at - 1];
    if (next != null) {
      setSelectedId(next.id);
      scrollRef.current?.scrollTo({top: 0});
    }
    const dismiss = showToast({
      body: \`\${id}: \${verdict}\`,
      uniqueID: 'decide',
      endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { reopen(id); dismiss(); }} />,
    });
  };
  const reopen = (id: string) => {
    setDone(current => {
      const next = {...current};
      delete next[id];
      return next;
    });
    setTab('todo');
    setSelectedId(id);
  };

  const decision = (
    <Decision
      item={selected}
      found={marks}
      draft={draft}
      why={suggestion.why}
      isTouched={isTouched}
      done={done[selected.id]}
      onDraft={change => setDrafts(current => ({...current, [selected.id]: {...current[selected.id], ...change}}))}
      onReset={() => setDrafts(current => ({...current, [selected.id]: {}}))}
      onDecide={decide}
      onReopen={() => reopen(selected.id)}
    />
  );

  const queue = (
    <div {...stylex.props(s.queue)}>
      <div {...stylex.props(s.queueTop)}>
        <SegmentedControl label="Show" layout="fill" value={tab} onChange={value => setTab(value as 'todo' | 'done')}>
          <SegmentedControlItem value="todo" label={\`To decide, \${todo.length}\`} />
          <SegmentedControlItem value="done" label={\`Done, \${finished.length}\`} />
        </SegmentedControl>
        <TextInput label="Search returns" isLabelHidden startIcon={SearchIcon} placeholder="Item, customer, or number" hasClear value={query} onChange={setQuery} />
      </div>
      {rows.length === 0 ? (
        <EmptyState isCompact title={words !== '' ? 'No returns match' : tab === 'done' ? 'Nothing decided yet' : 'All caught up'} description={words !== '' ? 'Try a customer name or a return number.' : tab === 'done' ? 'Returns move here once you decide.' : 'Every return on the dock has a decision.'} />
      ) : (
        <ul {...stylex.props(s.queueList)}>
          {rows.map(item => {
            const verdict = done[item.id];
            return (
              <li key={item.id}>
                <button type="button" aria-current={item.id === selected.id ? 'true' : undefined} onClick={() => open(item.id)} {...stylex.props(s.row, !isNarrow && item.id === selected.id && s.rowOn)}>
                  <span {...stylex.props(s.thumb)}>
                    <img src={SHOTS[item.kind].src} alt="" style={SHOTS[item.kind].frame} />
                  </span>
                  <span {...stylex.props(s.clip)}>
                    <span {...stylex.props(s.strong)}>{item.item}</span>
                    <br />
                    <span {...stylex.props(s.quiet)}>{verdict != null ? verdictOf(item, verdict) : item.arrived == null ? 'Arrives tomorrow' : \`\${item.reason}, \${item.customer.split(' ')[0]}\`}</span>
                  </span>
                  <span {...stylex.props(s.rowEnd)}>
                    <span {...stylex.props(s.num)}>{money(item.cents)}</span>
                    <RiskDial risk={riskOf(item)} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const bench = (
    <Bench
      item={selected}
      found={marks}
      isLocked={done[selected.id] != null}
      onToggle={flaw => setFound(current => ({...current, [selected.id]: marks.includes(flaw) ? marks.filter(id => id !== flaw) : [...marks, flaw]}))}
      onBack={isNarrow ? () => setIsOpen(false) : undefined}
      decision={isWide ? undefined : decision}
    />
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <TriageMark />
              <h1 {...stylex.props(s.title)}>Returns</h1>
              <span aria-live="polite" {...stylex.props(s.quiet, s.num, s.clip)}>
                {finished.length === 0 ? 'Thursday, July 9' : refunded === 0 ? \`\${finished.length} decided today\` : isNarrow ? \`\${money(refunded)} refunded\` : \`\${money(refunded)} refunded and \${money(saved)} back in stock value today\`}
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel width={328} padding={0} hasDivider isScrollable={false} label="Queue">
              {queue}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent ref={scrollRef} padding={0}>
            {isNarrow && !isOpen ? queue : bench}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel width={384} padding={0} hasDivider label="Decision">
              {decision}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};