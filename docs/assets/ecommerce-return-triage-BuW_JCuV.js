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
 * Marking a flaw on the drawing changes the grade, the grade limits where the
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
 * Fixture policy: ten cases in integer cents and grams, drawn as inline SVG.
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
import {ArrowLeftIcon, SearchIcon, TruckIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'headphones' | 'camera' | 'sneaker' | 'kettle' | 'lamp' | 'watch';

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
    id: 'R-4417', item: 'Aria headphones', kind: 'headphones', customer: 'Maya Okafor', cents: 24900, repair: 2800, reason: 'Changed mind', note: 'Comfortable, but I wanted more bass. Used them for one trip.', days: 12, sent: 620, arrived: 612, orders: 'KKKRKKKKKRKKK', found: ['cup'], signals: [],
    flaws: [{id: 'cup', label: 'Scuff on the left cup', level: 1, x: 23, y: 70}, {id: 'band', label: 'Crease in the headband', level: 1, x: 50, y: 13}, {id: 'crackle', label: 'Right side crackles', level: 2, x: 78, y: 62}],
  },
  {
    id: 'R-4402', item: 'Halide mirrorless camera', kind: 'camera', customer: 'Devin Cole', cents: 89900, repair: 16000, reason: 'Not as described', note: 'Not what the photos showed. Sending it straight back.', days: 6, sent: 1240, arrived: 380, orders: 'KRRKRRR', found: ['serial'],
    signals: [{label: 'Serial number is from another unit', weight: 30}, {label: 'Five returns in seven orders', weight: 15}],
    flaws: [{id: 'serial', label: 'Serial does not match the order', level: 3, x: 80, y: 40}, {id: 'lens', label: 'Marks on the lens', level: 2, x: 50, y: 62}, {id: 'grip', label: 'Grip is worn', level: 1, x: 18, y: 66}],
  },
  {
    id: 'R-4398', item: 'Fell trail shoe', kind: 'sneaker', customer: 'Nora Ruiz', cents: 14000, repair: 1500, reason: 'Too small', note: 'Half a size up would be perfect.', days: 4, sent: 780, arrived: 776, orders: 'KKKKRKKK', found: [], signals: [],
    flaws: [{id: 'sole', label: 'Dirt on the sole', level: 1, x: 44, y: 84}, {id: 'toe', label: 'Scuff on the toe', level: 1, x: 84, y: 68}, {id: 'upper', label: 'Tear in the upper', level: 3, x: 54, y: 52}],
  },
  {
    id: 'R-4395', item: 'Pour kettle', kind: 'kettle', customer: 'Sam Whitfield', cents: 9500, repair: 2200, reason: 'Arrived damaged', note: 'Big dent on the side when I opened the box.', days: 3, sent: 1480, arrived: 1476, orders: 'KKKKKKRKKKKK', found: ['dent'], signals: [],
    flaws: [{id: 'dent', label: 'Dent in the body', level: 2, x: 58, y: 66}, {id: 'lid', label: 'Lid does not close', level: 2, x: 52, y: 26}, {id: 'spout', label: 'Scratch on the spout', level: 1, x: 17, y: 40}],
  },
  {
    id: 'R-4391', item: 'Tide smartwatch', kind: 'watch', customer: 'Alex Moreau', cents: 32900, repair: 6400, reason: 'Changed mind', note: 'Decided I do not need one.', days: 27, sent: 210, arrived: 208, orders: 'KRKRKRR', found: ['glass'],
    signals: [{label: 'Paired and used for 26 days', weight: 20}, {label: 'Three returns in the last 90 days', weight: 20}],
    flaws: [{id: 'glass', label: 'Scratch on the glass', level: 1, x: 42, y: 42}, {id: 'strap', label: 'Strap is stretched', level: 1, x: 50, y: 88}, {id: 'crown', label: 'Crown sticks', level: 2, x: 77, y: 50}],
  },
  {
    id: 'R-4388', item: 'Cove table lamp', kind: 'lamp', customer: 'Priya Desai', cents: 16000, repair: 5200, reason: 'Arrived damaged', note: 'The shade was in pieces. Photos attached.', days: 2, sent: 2350, arrived: 2344, orders: 'KKKKK', found: ['shade'], signals: [],
    flaws: [{id: 'shade', label: 'Shade is broken', level: 3, x: 40, y: 30}, {id: 'stem', label: 'Stem is loose', level: 2, x: 50, y: 62}, {id: 'base', label: 'Chip in the base', level: 1, x: 36, y: 87}],
  },
  {
    id: 'R-4386', item: 'Fell trail shoe', kind: 'sneaker', customer: 'Theo Lindqvist', cents: 14000, repair: 1500, reason: 'Too big', note: 'Only tried them on inside.', days: 29, sent: 780, arrived: 802, orders: 'KKRKRKR', found: ['sole', 'toe'],
    signals: [{label: 'Worn outside, but says it was not', weight: 30}, {label: 'Sent back on the last day allowed', weight: 5}],
    flaws: [{id: 'sole', label: 'Dirt on the sole', level: 1, x: 44, y: 84}, {id: 'toe', label: 'Scuff on the toe', level: 1, x: 84, y: 68}, {id: 'upper', label: 'Tear in the upper', level: 3, x: 54, y: 52}],
  },
  {
    id: 'R-4383', item: 'Aria headphones', kind: 'headphones', customer: 'Jonah Pike', cents: 24900, repair: 2800, reason: 'Stopped working', note: 'Right side cuts out after about ten minutes.', days: 19, sent: 620, arrived: null, orders: 'KKKK', found: [], signals: [],
    flaws: [{id: 'cup', label: 'Scuff on the left cup', level: 1, x: 23, y: 70}, {id: 'band', label: 'Crease in the headband', level: 1, x: 50, y: 13}, {id: 'crackle', label: 'Right side crackles', level: 2, x: 78, y: 62}],
  },
  {
    id: 'R-4379', item: 'Cove table lamp', kind: 'lamp', customer: 'Iris Chen', cents: 16000, repair: 5200, reason: 'Changed mind', note: 'Lovely, but too tall for the shelf.', days: 8, sent: 2350, arrived: 2351, orders: 'KKKKKKKRKK', found: [], signals: [],
    flaws: [{id: 'shade', label: 'Shade is broken', level: 3, x: 40, y: 30}, {id: 'stem', label: 'Stem is loose', level: 2, x: 50, y: 62}, {id: 'base', label: 'Chip in the base', level: 1, x: 36, y: 87}],
  },
  {
    id: 'R-4371', item: 'Pour kettle', kind: 'kettle', customer: 'Grace Holloway', cents: 9500, repair: 2200, reason: 'Wrong item', note: 'I ordered the black one.', days: 5, sent: 1480, arrived: 1481, orders: 'KKKKRKK', found: [], signals: [],
    flaws: [{id: 'dent', label: 'Dent in the body', level: 2, x: 58, y: 66}, {id: 'lid', label: 'Lid does not close', level: 2, x: 52, y: 26}, {id: 'spout', label: 'Scratch on the spout', level: 1, x: 17, y: 40}],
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
    if (risk >= SOME_RISK) return {refund: 'partial', held: 30, route, why: 'It was worn outside, so hold back part of the price.'};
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
  '--rt-body-3': 'light-dark(#6F888B, #869C9E)',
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
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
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
  thumb: {width: 44, height: 44, padding: 4, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rt-tile)'},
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
  look: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.15fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  stage: {position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: {default: 292, [PHONE]: 240}, backgroundColor: 'var(--rt-tile)'},
  stageBox: {position: 'relative', width: {default: 244, [PHONE]: 208}, height: {default: 244, [PHONE]: 208}},
  stageArt: {display: 'block', width: '100%', height: '100%'},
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
    borderColor: 'var(--color-background-card)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--rt-line)', ':hover': 'var(--color-accent)'},
    color: 'var(--color-background-card)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    opacity: {default: 0.62, ':hover': 1, ':focus-visible': 1},
    transitionProperty: 'opacity, background-color',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  spotOn: {opacity: 1, backgroundColor: {default: 'var(--rt-high)', ':hover': 'var(--rt-high)'}},
  spotMinor: {backgroundColor: {default: 'var(--rt-mid)', ':hover': 'var(--rt-mid)'}},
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

// ============= ILLUSTRATIONS =============

const LINE = {fill: 'none', stroke: 'var(--rt-line)', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round'} as const;
const B1 = {fill: 'var(--rt-body)', stroke: 'var(--rt-line)', strokeWidth: 1.5, strokeLinejoin: 'round'} as const;
const B2 = {...B1, fill: 'var(--rt-body-2)'} as const;
const B3 = {...B1, fill: 'var(--rt-body-3)'} as const;

const DRAWINGS: Record<Kind, ReactNode> = {
  headphones: (
    <>
      <path d="M18 62C14 22 36 8 50 8s36 14 32 54h-7C78 28 62 16 50 16S22 28 25 62z" {...B2} />
      <path d="M36 15.500c8-4.500 20-4.500 28 0" {...LINE} />
      <rect x="13" y="52" width="20" height="36" rx="10" {...B1} />
      <rect x="28" y="56" width="9" height="28" rx="4.500" {...B3} />
      <rect x="67" y="52" width="20" height="36" rx="10" {...B1} />
      <rect x="63" y="56" width="9" height="28" rx="4.500" {...B3} />
      <path d="M19 62v14M81 62v14" {...LINE} />
      <circle cx="80" cy="83" r="1.200" fill="var(--rt-line)" />
    </>
  ),
  camera: (
    <>
      <path d="M36 27l5-9h18l5 9z" {...B2} />
      <rect x="8" y="26" width="84" height="54" rx="7" {...B1} />
      <path d="M8 40h84v26H8z" {...B2} />
      <rect x="14" y="20" width="14" height="6" rx="2" {...B3} />
      <circle cx="50" cy="54" r="24" {...B1} />
      <circle cx="50" cy="54" r="17" {...B3} />
      <circle cx="50" cy="54" r="9" {...B2} />
      <path d="M44 48c2-3 5-4 8-4" {...LINE} stroke="var(--color-background-card)" />
      <rect x="75" y="31" width="10" height="5" rx="2" {...B3} />
      <path d="M12 46v14M16 46v14" {...LINE} />
    </>
  ),
  sneaker: (
    <>
      <path d="M8 44c6 3 14 2 19-6l6-9 27 21c8 5 22 5 29 12 3 3 4 7 4 11H8z" {...B1} />
      <path d="M62 52c8 4 20 5 27 10 3 3 4 7 4 11H70c1-9-2-16-8-21z" {...B2} />
      <path d="M8 44c6 3 14 2 19-6l4-5 9 7c-6 14-18 22-32 22z" {...B2} />
      <path d="M6 72h88v6c0 4-3 6-7 6H15c-6 0-9-4-9-8z" {...B3} />
      <path d="M12 84v3h7v-3M27 84v3h7v-3M42 84v3h7v-3M57 84v3h7v-3M72 84v3h7v-3" {...LINE} />
      <path d="m42 42 8-6M48 47l8-6M55 52l7-6" {...LINE} strokeWidth={2.4} />
    </>
  ),
  kettle: (
    <>
      <path d="M72 32c20-4 22 40 2 42" {...LINE} strokeWidth={6} stroke="var(--rt-body-3)" />
      <path d="M33 58C20 56 20 40 10 34l5-4c12 6 12 14 20 18z" {...B2} />
      <path d="M36 34h32l10 46c0 5-3 8-8 8H34c-5 0-8-3-8-8z" {...B1} />
      <path d="M34 34c0-7 8-10 18-10s18 3 18 10z" {...B2} />
      <circle cx="52" cy="19" r="5" {...B3} />
      <path d="M27 76h50v4c0 5-3 8-8 8H34c-5 0-8-3-8-8z" {...B3} />
      <path d="M38 46l-5 22" {...LINE} stroke="var(--color-background-card)" strokeWidth={3} />
    </>
  ),
  lamp: (
    <>
      <path d="M36 10h28l16 40H20z" {...B1} />
      <path d="M36 10h12L36 50H20z" {...B2} />
      <path d="M47 50h6v32h-6z" {...B3} />
      <path d="M28 88c0-5 9-8 22-8s22 3 22 8v3H28z" {...B2} />
      <path d="M62 50v14" {...LINE} />
      <circle cx="62" cy="66" r="2" {...B3} />
    </>
  ),
  watch: (
    <>
      <path d="M36 26 39 5h22l3 21z" {...B3} />
      <path d="M36 74l3 21h22l3-21z" {...B3} />
      <path d="M47 84h.1M50 88h.1M53 84h.1" {...LINE} stroke="var(--color-background-card)" strokeWidth={2.4} />
      <rect x="25" y="23" width="50" height="54" rx="15" {...B1} />
      <rect x="31" y="29" width="38" height="42" rx="10" fill="var(--rt-line)" />
      <path d="M38 55c4 0 4-10 8-10s4 12 8 12 3-6 8-6" fill="none" stroke="var(--rt-body)" strokeWidth="2.400" strokeLinecap="round" />
      <rect x="75" y="44" width="5" height="12" rx="2" {...B2} />
    </>
  ),
};

function ItemArt({kind, xstyle}: {kind: Kind; xstyle?: stylex.StyleXStyles}) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" {...stylex.props(xstyle)}>
      {DRAWINGS[kind]}
    </svg>
  );
}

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
                <ItemArt kind={item.kind} xstyle={s.stageArt} />
                {item.flaws.map((flaw, index) => {
                  const isOn = found.includes(flaw.id);
                  return (
                    <button key={flaw.id} type="button" aria-pressed={isOn} aria-label={flaw.label} disabled={isLocked} onClick={() => onToggle(flaw.id)} style={{insetInlineStart: \`\${flaw.x}%\`, insetBlockStart: \`\${flaw.y}%\`}} {...stylex.props(s.spot, isOn && s.spotOn, isOn && flaw.level === 1 && s.spotMinor)}>
                      {index + 1}
                    </button>
                  );
                })}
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
                  <ItemArt kind={item.kind} xstyle={s.thumb} />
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