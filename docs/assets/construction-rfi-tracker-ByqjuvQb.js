var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Construction RFI Tracker — an architect's desk for the questions a builder
 * sends back about the drawings. Every question is pinned to the sheet it is
 * about, and the page always says who has the ball and how late they are.
 *
 * Frame: LayoutHeader (mark, project, money still open, search) |
 * LayoutPanel start 372: whose court the open RFIs are in, then the RFIs |
 * LayoutContent: the drawing, zoomed to the pin of the selected RFI |
 * LayoutPanel end 384: the question, the response, and the sign-off.
 *
 * Interaction: picking a court filters the list. Picking an RFI (or its pin)
 * opens its sheet at the revision cloud. Signing sends the answer, stamps it,
 * and moves the ball off the desk; sending back or taking over moves it too.
 * Every count, late day, and dollar comes from the same list of RFIs.
 *
 * Responsive contract:
 * - >=1200px: three columns.
 * - 820-1199px: the list, then the drawing above the answer.
 * - <820px: the list alone; an RFI opens over it with a back button.
 *
 * Fixture policy: fixed RFIs and day counts, no clocks or randomness. The
 * drawings are SVG on one shared column grid, so pins line up on all sheets.
 */

import {useCallback, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type CourtId = 'you' | 'structural' | 'mep' | 'builder';

const COURTS: {id: CourtId; name: string; short: string}[] = [
  {id: 'you', name: 'You', short: 'You'},
  {id: 'structural', name: 'Meridian Structural', short: 'Meridian'},
  {id: 'mep', name: 'Halvorsen MEP', short: 'Halvorsen'},
  {id: 'builder', name: 'Cordova Builders', short: 'Cordova'},
];
const COURT = new Map(COURTS.map(court => [court.id, court]));

/** The contract gives the design team ten days to answer. */
const ALLOWED_DAYS = 10;
const TODAY = 'Jul 9';

type SheetId = 'S-301' | 'A-301' | 'M-301' | 'E-301';
const SHEETS: {id: SheetId; title: string}[] = [
  {id: 'S-301', title: 'Level 3 framing'},
  {id: 'A-301', title: 'Level 3 plan'},
  {id: 'M-301', title: 'Level 3 ducts'},
  {id: 'E-301', title: 'Level 3 lighting'},
];

interface Rfi {
  number: number;
  title: string;
  sheet: SheetId;
  grid: string;
  /** Revision cloud on the sheet: x, y, width, height. */
  cloud: [number, number, number, number];
  question: string;
  asker: string;
  /** Who held it, in order, and for how many days. The last one has it now. */
  holds: [CourtId, number][];
  response: string;
  cost: number;
  scheduleDays: number;
  isClosed: boolean;
  signedOn: string;
  isCostAllowed: boolean;
  isReminded: boolean;
}

const open = {isClosed: false, signedOn: '', isCostAllowed: true, isReminded: false};
const closed = {isClosed: true, isReminded: false};

const INITIAL: Rfi[] = [
  {
    ...open,
    number: 214,
    title: 'Rebar clash at transfer beam',
    sheet: 'S-301',
    grid: 'B4 to B5',
    cloud: [486, 226, 88, 48],
    question:
      'The bottom bars in TB-3 run into the column verticals at grid B4. Can we bundle them, or does the beam need a redesign?',
    asker: 'Lena Ortiz',
    holds: [['structural', 13], ['you', 4]],
    response:
      'Bundle the bottom #11 bars in pairs. Keep 2 inches clear to the column verticals. A revised section follows on S-501.',
    cost: 84500,
    scheduleDays: 6,
  },
  {
    ...open,
    number: 217,
    title: 'Curtain wall anchors hit tendons',
    sheet: 'S-301',
    grid: 'A2 to A3',
    cloud: [242, 94, 96, 30],
    question:
      'The anchor plates along the north slab edge land on the high points of the tendons. Do we move the plates or lower the tendons?',
    asker: 'Marcus Vale',
    holds: [['structural', 15]],
    response: '',
    cost: 62000,
    scheduleDays: 4,
  },
  {
    ...open,
    number: 221,
    title: 'Duct will not clear the beam',
    sheet: 'M-301',
    grid: 'B4 to C5',
    cloud: [498, 292, 72, 46],
    question:
      'The 30×16 main is 3 inches too deep to pass under the W21 beam in the corridor. Can we split it into two 16×16 runs?',
    asker: 'Lena Ortiz',
    holds: [['mep', 9], ['you', 2]],
    response:
      'Yes, split it into two 16×16 runs through the reinforced web openings on detail 3/S-210. Wrap both runs.',
    cost: 18400,
    scheduleDays: 2,
  },
  {
    ...open,
    number: 223,
    title: 'Too little room at the switchgear',
    sheet: 'E-301',
    grid: 'D1',
    cloud: [116, 428, 78, 66],
    question:
      'There are 40 inches in front of the switchgear and code asks for 42. Do we turn the gear or widen the room?',
    asker: 'Theo Brandt',
    holds: [['mep', 9]],
    response: '',
    cost: 9750,
    scheduleDays: 0,
  },
  {
    ...open,
    number: 226,
    title: 'Handrail blocks the stair 2 door',
    sheet: 'A-301',
    grid: 'C1',
    cloud: [112, 382, 62, 44],
    question:
      'The 12 inch handrail extension at the landing sits in the path of the door. Can it return to the wall sooner?',
    asker: 'Marcus Vale',
    holds: [['you', 6]],
    response: 'Return the rail to the wall at 8 inches. The door swing stays as drawn.',
    cost: 4200,
    scheduleDays: 0,
  },
  {
    ...open,
    number: 228,
    title: 'Floor drain sits under a wall',
    sheet: 'M-301',
    grid: 'C3 to C4',
    cloud: [378, 344, 60, 34],
    question: 'The washroom drain is under the partition on the plan. Which one should move?',
    asker: 'Theo Brandt',
    holds: [['mep', 5]],
    response: '',
    cost: 7600,
    scheduleDays: 1,
  },
  {
    ...open,
    number: 229,
    title: 'Which side do the lifts open?',
    sheet: 'A-301',
    grid: 'B4',
    cloud: [418, 252, 66, 58],
    question: 'The plan shows the lift doors facing east and the section shows west. Which is right?',
    asker: 'Lena Ortiz',
    holds: [['you', 3]],
    response: '',
    cost: 0,
    scheduleDays: 0,
  },
  {
    ...open,
    number: 231,
    title: 'Beam size missing at grid D2',
    sheet: 'S-301',
    grid: 'D2 to D3',
    cloud: [252, 494, 76, 32],
    question: 'There is no size on the edge beam between D2 and D3. Is it the same as its neighbour?',
    asker: 'Marcus Vale',
    holds: [['structural', 2]],
    response: '',
    cost: 3100,
    scheduleDays: 0,
  },
  {
    ...open,
    number: 232,
    title: 'Boardroom wall misses the column',
    sheet: 'A-301',
    grid: 'A5',
    cloud: [566, 178, 60, 54],
    question: 'The wall is 6 inches west of the column on site. Should we fur out the column?',
    asker: 'Lena Ortiz',
    holds: [['you', 1], ['builder', 1]],
    response: '',
    cost: 12900,
    scheduleDays: 0,
  },
  {
    ...closed,
    number: 219,
    title: 'Paint colour in the lift lobby',
    sheet: 'A-301',
    grid: 'C4',
    cloud: [474, 322, 50, 40],
    question: 'The finish schedule and the plan name different colours. Which one do we order?',
    asker: 'Marcus Vale',
    holds: [['you', 2]],
    response: 'Follow the finish schedule. The note on the plan is out of date.',
    cost: 0,
    scheduleDays: 0,
    signedOn: 'Jul 6',
    isCostAllowed: false,
  },
  {
    ...closed,
    number: 211,
    title: 'Extra outlet in meeting room 3.2',
    sheet: 'E-301',
    grid: 'A2',
    cloud: [204, 136, 56, 42],
    question: 'The client asked for a floor outlet under the table. May we add one?',
    asker: 'Theo Brandt',
    holds: [['mep', 4], ['you', 2]],
    response: 'Yes. Feed it from circuit 14 and core the slab at least 4 inches from the tendon.',
    cost: 5400,
    scheduleDays: 0,
    signedOn: 'Jul 2',
    isCostAllowed: true,
  },
  {
    ...closed,
    number: 209,
    title: 'Diffuser and light in one spot',
    sheet: 'M-301',
    grid: 'A5 to A6',
    cloud: [630, 148, 44, 40],
    question: 'M-301 and E-301 place a diffuser and a light in the same ceiling tile.',
    asker: 'Theo Brandt',
    holds: [['mep', 7], ['you', 1]],
    response: 'Move the diffuser one tile north.',
    cost: 0,
    scheduleDays: 0,
    signedOn: 'Jun 30',
    isCostAllowed: false,
  },
  {
    ...closed,
    number: 206,
    title: 'Slab opening moved for the riser',
    sheet: 'S-301',
    grid: 'C3',
    cloud: [322, 402, 58, 44],
    question: 'The riser needs the opening 18 inches further south. Is that clear of the joists?',
    asker: 'Marcus Vale',
    holds: [['structural', 5], ['you', 1]],
    response: 'It is clear. Add two #5 trim bars on each side.',
    cost: 0,
    scheduleDays: 0,
    signedOn: 'Jun 26',
    isCostAllowed: false,
  },
];

// ============= MODEL =============

function ageOf(rfi: Rfi): number {
  return rfi.holds.reduce((total, hold) => total + hold[1], 0);
}
function courtOf(rfi: Rfi): CourtId {
  return rfi.holds[rfi.holds.length - 1][0];
}
function lateBy(rfi: Rfi): number {
  return rfi.isClosed ? 0 : Math.max(0, ageOf(rfi) - ALLOWED_DAYS);
}
const plural = (count: number, word: string) => \`\${count} \${word}\${count === 1 ? '' : 's'}\`;
const money = (amount: number) => \`$\${String(amount).replace(/(\\d)(?=(\\d{3})+$)/g, '$1,')}\`;
function dueText(rfi: Rfi): string {
  if (rfi.isClosed) return \`Signed \${rfi.signedOn}\`;
  const left = ALLOWED_DAYS - ageOf(rfi);
  if (left < 0) return \`\${plural(-left, 'day')} late\`;
  if (left === 0) return 'Due today';
  return \`\${plural(left, 'day')} left\`;
}
function byUrgency(a: Rfi, b: Rfi): number {
  return ageOf(b) - ageOf(a);
}

// ============= STYLES =============

const PALETTE = {
  '--rfi-brand': 'light-dark(#1F57B5, #8FB8FF)',
  '--rfi-brand-soft': 'light-dark(#DCE8FA, #23395C)',
  '--rfi-on-brand': 'light-dark(#FFFFFF, #0B2145)',
  '--rfi-late': 'light-dark(#C22B1F, #FF8C7D)',
  '--rfi-late-soft': 'light-dark(#FBE1DE, #4E2420)',
  '--rfi-on-late': 'light-dark(#FFFFFF, #3A0B06)',
  '--rfi-done': 'light-dark(#0D6E3A, #6FD69A)',
  '--rfi-desk': 'light-dark(#DDE4EE, #0A1526)',
  '--rfi-paper': 'light-dark(#FCFDFF, #12305C)',
  '--rfi-ink': 'light-dark(#2A5AA6, #BFD7FB)',
  '--rfi-ink-soft': 'light-dark(#A5BDE0, #4E73A9)',
  '--rfi-wash': 'light-dark(#EDF3FC, #1A3C6E)',
} as CSSProperties;

const PHONE = '@media (max-width: 819px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const GLIDE = '420ms cubic-bezier(0.3, 0.7, 0.2, 1)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', color: 'var(--color-text-primary)'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  spring: {flex: 1},
  exposure: {
    display: {default: 'block', [PHONE]: 'none'},
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  search: {width: {default: 220, [PHONE]: 150}},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  late: {color: 'var(--rfi-late)', fontWeight: 600},
  done: {color: 'var(--rfi-done)'},

  // ---- courts and list ----
  side: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  courts: {padding: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-3)', flexShrink: 0},
  verdict: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-3)',
    fontSize: 22,
    lineHeight: '28px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
  },
  court: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto 52px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    paddingInline: 8,
    paddingBlock: 0,
    minHeight: {default: 34, [PHONE]: 40},
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  courtOn: {backgroundColor: 'var(--rfi-brand-soft)', fontWeight: 600},
  balls: {display: 'flex', gap: 5},
  ball: {width: 12, height: 12, borderRadius: 6, backgroundColor: 'var(--rfi-brand)'},
  ballLate: {backgroundColor: 'var(--rfi-late)'},
  courtLate: {textAlign: 'end', fontSize: 13},
  listTop: {
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-3)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    flexShrink: 0,
  },
  list: {flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 84px',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    width: '100%',
    minHeight: 64,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 10,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--rfi-brand-soft)'},
  rowTitle: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  rowMeta: {
    display: 'block',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  rowEnd: {display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, lineHeight: '18px', textAlign: 'end'},
  age: {position: 'relative', display: 'block', height: 5, borderRadius: 3, backgroundColor: 'var(--color-track)'},
  ageOk: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 3, backgroundColor: 'var(--rfi-brand)'},
  ageLate: {position: 'absolute', insetBlock: 0, insetInlineStart: '50%', borderStartEndRadius: 3, borderEndEndRadius: 3, backgroundColor: 'var(--rfi-late)'},
  ageDue: {position: 'absolute', insetBlock: -3, insetInlineStart: 'calc(50% - 1px)', width: 2, backgroundColor: 'var(--color-text-primary)'},

  // ---- drawing ----
  viewer: {position: 'relative', height: '100%', minHeight: 0, overflow: 'hidden', backgroundColor: 'var(--rfi-desk)'},
  viewerShort: {height: {default: 380, [PHONE]: 270}},
  sheet: {
    position: 'absolute',
    insetInlineStart: 0,
    top: 0,
    width: 900,
    height: 640,
    transformOrigin: '0 0',
    transition: {default: \`transform \${GLIDE}\`, [REDUCED]: 'none'},
    boxShadow: 'var(--shadow-med)',
  },
  viewerBar: {
    position: 'absolute',
    top: 12,
    insetInline: 12,
    display: 'flex',
    justifyContent: 'space-between',
    gap: 8,
    pointerEvents: 'none',
  },
  float: {
    pointerEvents: 'auto',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
  },
  tabs: {display: 'flex', padding: 3, gap: 2},
  tab: {
    height: 30,
    paddingInline: {default: 12, [PHONE]: 9},
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  tabOn: {backgroundColor: 'var(--rfi-brand)', color: 'var(--rfi-on-brand)'},
  zoom: {
    height: 36,
    paddingInline: 14,
    borderWidth: 0,
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  pin: {
    position: 'absolute',
    insetInlineStart: 0,
    top: 0,
    height: 26,
    minWidth: 40,
    marginInlineStart: -20,
    marginBlockStart: -34,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'var(--rfi-brand)',
    color: 'var(--rfi-on-brand)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '26px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    boxShadow: 'var(--shadow-med)',
    transition: {default: \`transform \${GLIDE}\`, [REDUCED]: 'none'},
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    '::after': {
      content: '""',
      position: 'absolute',
      insetInlineStart: 14,
      bottom: -5,
      width: 12,
      height: 12,
      borderRadius: 2,
      backgroundColor: 'inherit',
      transform: 'rotate(45deg)',
      zIndex: -1,
    },
  },
  pinLate: {backgroundColor: 'var(--rfi-late)', color: 'var(--rfi-on-late)'},
  pinClosed: {backgroundColor: 'var(--color-background-popover)', color: 'var(--color-text-secondary)'},
  pinOn: {zIndex: 2, outline: '3px solid var(--color-background-popover)', outlineOffset: 0},

  // ---- answer ----
  answer: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  answerFlow: {flex: 1, height: 'auto'},
  answerBody: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
  },
  title: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-0.01em', textWrap: 'balance'},
  section: {margin: 0, marginBlockEnd: 4, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  prose: {margin: 0, fontSize: 14, lineHeight: '22px', textWrap: 'pretty'},
  holds: {display: 'flex', gap: 2, height: 10, marginBlockStart: 'var(--spacing-3)'},
  holdsWrap: {position: 'relative'},
  hold: {height: 10, borderRadius: 3, backgroundColor: 'var(--rfi-brand)'},
  holdPast: {opacity: 0.4},
  holdRest: {backgroundColor: 'var(--color-track)'},
  holdLate: {backgroundColor: 'var(--rfi-late)'},
  holdKey: {display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-3)', marginBlockStart: 8, fontSize: 13, lineHeight: '20px'},
  impact: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-4)', marginBlockEnd: 'var(--spacing-3)'},
  impactBig: {fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em', fontVariantNumeric: 'tabular-nums'},
  foot: {
    flexShrink: 0,
    display: 'flex',
    gap: 'var(--spacing-2)',
    padding: 'var(--spacing-4)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  footSticky: {position: 'sticky', bottom: 0, zIndex: 3},
  grow: {flex: 1, minWidth: 0},
  stamp: {width: 208, height: 102, alignSelf: 'flex-end', marginBlockStart: 4, transform: 'rotate(-3deg)', color: 'var(--rfi-done)'},
  stack: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  back: {display: 'flex', alignItems: 'center', gap: 4, minWidth: 0},
  svgText: {
    fontFamily: 'var(--font-family-body)',
    fill: 'var(--rfi-ink)',
    stroke: 'var(--rfi-paper)',
    strokeWidth: 3,
    strokeLinejoin: 'round',
    paintOrder: 'stroke',
  },
});

// ============= DRAWINGS =============

const COLS = [110, 230, 350, 470, 590, 710];
const ROWS = [120, 250, 380, 510];
const ROW_NAMES = ['A', 'B', 'C', 'D'];
const OUTLINE = 'M110 120H710V420A90 90 0 0 1 620 510H110Z';
const SLAB = 'M98 108H722V422A100 100 0 0 1 622 522H98Z';
const INK = 'var(--rfi-ink)';
const SOFT = 'var(--rfi-ink-soft)';
const PAPER = 'var(--rfi-paper)';
const WASH = 'var(--rfi-wash)';

function columnPoints(): [number, number][] {
  return COLS.flatMap(x => ROWS.map((y): [number, number] => [x, y])).filter(
    point => !(point[0] === 710 && point[1] === 510),
  );
}
const COLUMN_POINTS = columnPoints();

function Label({x, y, size = 8, children, middle = true}: {
  x: number;
  y: number;
  size?: number;
  children: ReactNode;
  middle?: boolean;
}) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={middle ? 'middle' : 'start'} {...stylex.props(s.svgText)}>
      {children}
    </text>
  );
}

/** Stair, two lifts, and washrooms, shared by every sheet. */
function Core({bold = false}: {bold?: boolean}) {
  return (
    <g fill="none" stroke={bold ? INK : SOFT} strokeWidth={bold ? 1.6 : 1.1}>
      <path d="M350 250H470V380H350ZM402 250V380M402 318H470M436 250V318M350 330H402" fill={WASH} />
      <path d="M402 250L436 318M436 250L402 318M436 250L470 318M470 250L436 318" strokeWidth="0.7" />
      <path
        d={Array.from({length: 8}, (_, i) => \`M350 \${258 + i * 9}H402\`).join('')}
        strokeWidth="0.7"
      />
      {bold && (
        <g strokeWidth="0.9">
          <circle cx="418" cy="334" r="4" />
          <circle cx="434" cy="334" r="4" />
          <circle cx="450" cy="334" r="4" />
          <path d="M412 368V356H424V368M430 368V356H442V368M448 368V356H460V368" />
        </g>
      )}
    </g>
  );
}

function FramingSheet() {
  const joists: string[] = [];
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 3; r++) {
      if (c === 2 && r === 1) continue;
      for (const step of [30, 60, 90]) {
        const x = COLS[c] + step;
        const curve = c === 4 && r === 2 && x > 620 ? 420 + Math.sqrt(8100 - (x - 620) ** 2) : ROWS[r + 1];
        joists.push(\`M\${x} \${ROWS[r] + 6}V\${curve - 6}\`);
      }
    }
  }
  return (
    <>
      <path d={SLAB} fill={WASH} stroke={INK} strokeWidth="1.2" />
      <path d={joists.join('')} stroke={SOFT} strokeWidth="1" />
      <path
        d={'M110 120H710M110 250H350M470 250H710M110 380H350M470 380H710M110 510H620' +
          'M110 120V510M230 120V510M350 120V510M470 120V510M590 120V510M710 120V420'}
        stroke={INK}
        strokeWidth="2.4"
        fill="none"
      />
      <path d="M710 420A90 90 0 0 1 620 510" stroke={INK} strokeWidth="2.4" fill="none" />
      <Core bold />
      <rect x="478" y="244" width="104" height="12" fill={PAPER} stroke={INK} strokeWidth="1.4" />
      <path d="M482 250H578" stroke={INK} strokeWidth="1" strokeDasharray="6 3" />
      {COLUMN_POINTS.map(point => (
        <g key={point.join()} transform={\`translate(\${point[0]} \${point[1]})\`}>
          <rect x="-8" y="-8" width="16" height="16" fill={PAPER} />
          <path d="M-6 -6H6M-6 6H6M0 -6V6" stroke={INK} strokeWidth="3" />
        </g>
      ))}
      <Label x={530} y={239}>TB-3</Label>
      <Label x={170} y={134}>W18×40</Label>
      <Label x={410} y={134}>W18×40</Label>
      <Label x={650} y={134}>W18×40</Label>
      <Label x={170} y={245}>W21×44</Label>
      <Label x={290} y={375}>W21×44</Label>
      <Label x={650} y={375}>W21×44</Label>
      <Label x={170} y={505}>W18×40</Label>
      <Label x={410} y={505}>W18×40</Label>
      <Label x={530} y={505}>W18×40</Label>
      <path d="M340 408H366V440H340Z" fill={PAPER} stroke={INK} strokeWidth="1" />
      <path d="M340 408L366 440M366 408L340 440" stroke={INK} strokeWidth="0.7" />
    </>
  );
}

const DESKS: [number, number][] = [
  [196, 292], [252, 292], [196, 344], [252, 344], [252, 410], [252, 462], [196, 410], [196, 462],
  [404, 420], [404, 470], [460, 420], [460, 470], [516, 420], [516, 470], [572, 420], [572, 470],
  [544, 292], [600, 292], [656, 292], [544, 344], [600, 344], [656, 344], [636, 420],
];

function PlanSheet() {
  return (
    <>
      <path d={SLAB} fill={PAPER} stroke={INK} strokeWidth="2.6" />
      <path d={OUTLINE} fill={WASH} stroke={INK} strokeWidth="1.2" />
      <path
        d={
          Array.from({length: 30}, (_, i) => \`M\${120 + i * 20} 108V120\`).join('') +
          Array.from({length: 25}, (_, i) => \`M\${120 + i * 20} 510V522\`).join('') +
          Array.from({length: 19}, (_, i) => \`M98 \${130 + i * 20}H110\`).join('') +
          Array.from({length: 15}, (_, i) => \`M710 \${130 + i * 20}H722\`).join('')
        }
        stroke={INK}
        strokeWidth="0.8"
      />
      <Core bold />
      {/* Meeting rooms, boardroom, and stair 2, each with a door. */}
      <g fill={PAPER} stroke={INK} strokeWidth="2">
        <path d="M110 120H190V198H110ZM190 120H270V198H190ZM270 120H350V198H270Z" />
        <path d="M586 120H710V218H586Z" />
        <path d="M110 380H166V510H110Z" />
      </g>
      <g stroke={PAPER} strokeWidth="4">
        <path d="M164 198H184M244 198H264M324 198H344M586 186V208M166 392V414" />
      </g>
      <g fill="none" stroke={INK} strokeWidth="0.9">
        <path d="M164 198V218A20 20 0 0 0 184 198M244 198V218A20 20 0 0 0 264 198M324 198V218A20 20 0 0 0 344 198" />
        <path d="M586 186H564A22 22 0 0 0 586 208M166 392H144A22 22 0 0 0 166 414" />
        <path d={Array.from({length: 8}, (_, i) => \`M110 \${426 + i * 10}H166\`).join('')} />
        <path d="M138 426V506M112 420H122V506" />
        <rect x="132" y="146" width="36" height="22" rx="4" />
        <rect x="212" y="146" width="36" height="22" rx="4" />
        <rect x="292" y="146" width="36" height="22" rx="4" />
        <rect x="612" y="152" width="72" height="30" rx="15" />
      </g>
      <g fill={PAPER} stroke={INK} strokeWidth="0.9">
        {DESKS.map(desk => (
          <g key={desk.join()}>
            <rect x={desk[0] - 21} y={desk[1] - 9} width="42" height="18" rx="1" />
            <path d={\`M\${desk[0]} \${desk[1] - 9}V\${desk[1] + 9}\`} />
            <circle cx={desk[0] - 10} cy={desk[1] - 14} r="3.4" />
            <circle cx={desk[0] + 10} cy={desk[1] - 14} r="3.4" />
            <circle cx={desk[0] - 10} cy={desk[1] + 14} r="3.4" />
            <circle cx={desk[0] + 10} cy={desk[1] + 14} r="3.4" />
          </g>
        ))}
      </g>
      {COLUMN_POINTS.map(point => (
        <rect key={point.join()} x={point[0] - 5} y={point[1] - 5} width="10" height="10" fill={INK} />
      ))}
      <Label x={150} y={138}>Meeting 3.1</Label>
      <Label x={230} y={138}>Meeting 3.2</Label>
      <Label x={310} y={138}>Meeting 3.3</Label>
      <Label x={648} y={142}>Boardroom</Label>
      <Label x={496} y={352}>Lobby</Label>
      <Label x={410} y={226}>Kitchen</Label>
      <path d="M370 204H450M370 196H450V204H370Z" fill={PAPER} stroke={INK} strokeWidth="0.9" />
    </>
  );
}

const DUCTS: [string, number][] = [
  ['M136 290H350', 18],
  ['M470 315H690', 18],
  ['M170 290V160', 11],
  ['M290 290V160', 11],
  ['M200 290V468', 11],
  ['M310 290V468H420', 11],
  ['M530 315V160', 11],
  ['M650 315V168', 11],
  ['M560 315V468H480', 11],
  ['M670 315V440', 11],
];
const DIFFUSERS: [number, number][] = [
  [170, 156], [170, 214], [290, 156], [290, 214], [200, 400], [200, 470], [310, 410], [424, 468],
  [530, 156], [530, 214], [650, 168], [650, 228], [560, 400], [478, 468], [670, 440],
];

function DuctSheet() {
  return (
    <>
      <path d={SLAB} fill={PAPER} stroke={SOFT} strokeWidth="1.6" />
      <path d="M110 198H350M190 120V198M270 120V198M586 120V218H710M166 380V510M110 380H166" stroke={SOFT} strokeWidth="1.1" fill="none" />
      <Core />
      {DUCTS.map(duct => (
        <path key={duct[0]} d={duct[0]} fill="none" stroke={INK} strokeWidth={duct[1] + 2.4} />
      ))}
      {DUCTS.map(duct => (
        <path key={duct[0]} d={duct[0]} fill="none" stroke={WASH} strokeWidth={duct[1]} />
      ))}
      {DUCTS.map(duct => (
        <path key={duct[0]} d={duct[0]} fill="none" stroke={SOFT} strokeWidth="0.8" strokeDasharray="7 3 2 3" />
      ))}
      {DIFFUSERS.map(spot => (
        <g key={spot.join()} transform={\`translate(\${spot[0]} \${spot[1]})\`}>
          <rect x="-11" y="-11" width="22" height="22" fill={PAPER} stroke={INK} strokeWidth="1.3" />
          <path d="M-11 -11L11 11M11 -11L-11 11" stroke={INK} strokeWidth="0.8" />
          <rect x="-4" y="-4" width="8" height="8" fill={PAPER} stroke={INK} strokeWidth="0.8" />
        </g>
      ))}
      <circle cx="408" cy="362" r="5" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <path d="M404 362H412M408 358V366" stroke={INK} strokeWidth="0.8" />
      <Label x={242} y={278}>24×14</Label>
      <Label x={612} y={303}>30×16</Label>
      <Label x={152} y={248} size={7}>12×10</Label>
      <Label x={512} y={262} size={7}>12×10</Label>
      <Label x={366} y={484} size={7}>10×8</Label>
      {COLUMN_POINTS.map(point => (
        <rect key={point.join()} x={point[0] - 4} y={point[1] - 4} width="8" height="8" fill={SOFT} />
      ))}
    </>
  );
}

const LIGHT_ROWS: [number, number[]][] = [
  [158, [150, 190, 230, 270, 310]],
  [230, [140, 190, 240, 290, 340]],
  [310, [140, 190, 240, 290]],
  [345, [500, 550, 600, 650, 690]],
  [285, [500, 550, 600, 650, 690]],
  [165, [410, 460, 510, 620, 672]],
  [440, [230, 290, 350, 410, 470, 530, 590, 650]],
  [480, [230, 290, 350, 410, 470, 530, 590]],
];

function LightingSheet() {
  return (
    <>
      <path d={SLAB} fill={PAPER} stroke={SOFT} strokeWidth="1.6" />
      <path d="M110 198H350M190 120V198M270 120V198M586 120V218H710" stroke={SOFT} strokeWidth="1.1" fill="none" />
      <Core />
      {LIGHT_ROWS.map(row => (
        <g key={row[0]}>
          <path
            d={row[1]
              .slice(1)
              .map((x, i) => \`M\${row[1][i]} \${row[0]}Q\${(x + row[1][i]) / 2} \${row[0] - 18} \${x} \${row[0]}\`)
              .join('')}
            fill="none"
            stroke={INK}
            strokeWidth="0.9"
          />
          {row[1].map(x => (
            <g key={x} transform={\`translate(\${x} \${row[0]})\`}>
              <circle r="6.5" fill={WASH} stroke={INK} strokeWidth="1.3" />
              <path d="M-4.6 -4.6L4.6 4.6M4.6 -4.6L-4.6 4.6" stroke={INK} strokeWidth="0.9" />
            </g>
          ))}
        </g>
      ))}
      {/* Home runs back to the panel beside the lifts. */}
      <path
        d="M340 230Q346 270 352 300M500 285Q486 296 472 300M230 440Q300 400 356 372M500 345Q488 340 472 334"
        fill="none"
        stroke={INK}
        strokeWidth="0.9"
        strokeDasharray="5 3"
      />
      <rect x="346" y="296" width="8" height="30" fill={INK} />
      <rect x="466" y="296" width="8" height="42" fill={INK} />
      <path d="M110 414H200V510H110Z" fill={PAPER} stroke={INK} strokeWidth="2" />
      <g fill={WASH} stroke={INK} strokeWidth="1.2">
        <path d="M120 480H146V504H120ZM146 480H172V504H146ZM172 480H194V504H172Z" />
        <path d="M120 440H190V480H120Z" fill="none" strokeDasharray="4 3" strokeWidth="0.8" />
      </g>
      <Label x={155} y={463}>40 in</Label>
      <Label x={155} y={430}>Switchgear</Label>
      {COLUMN_POINTS.map(point => (
        <rect key={point.join()} x={point[0] - 4} y={point[1] - 4} width="8" height="8" fill={SOFT} />
      ))}
    </>
  );
}

/** Scalloped outline drawn clockwise around a box, the way a redline is. */
function cloudPath(box: [number, number, number, number]): string {
  const [x, y, w, h] = box;
  const across = Math.max(2, Math.round(w / 13));
  const down = Math.max(2, Math.round(h / 13));
  const dx = w / across;
  const dy = h / down;
  const arc = (r: number, mx: number, my: number) => \`a\${r} \${r} 0 0 1 \${mx} \${my}\`;
  return (
    \`M\${x} \${y}\` +
    arc(dx * 0.56, dx, 0).repeat(across) +
    arc(dy * 0.56, 0, dy).repeat(down) +
    arc(dx * 0.56, -dx, 0).repeat(across) +
    arc(dy * 0.56, 0, -dy).repeat(down) +
    'Z'
  );
}

function Drawing({sheet, clouds}: {sheet: SheetId; clouds: Rfi[]}) {
  const title = SHEETS.find(item => item.id === sheet)?.title ?? '';
  return (
    <svg viewBox="0 0 900 640" width="900" height="640" role="img" aria-label={\`Sheet \${sheet}, \${title}\`}>
      <rect width="900" height="640" fill={PAPER} />
      <rect x="14" y="14" width="872" height="612" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M768 14V626M768 110H886M768 470H886M768 550H886" stroke={INK} strokeWidth="1.2" />

      <g stroke={SOFT} strokeWidth="0.9" strokeDasharray="14 4 3 4">
        {COLS.map(x => <path key={x} d={\`M\${x} 70V552\`} />)}
        {ROWS.map(y => <path key={y} d={\`M64 \${y}H752\`} />)}
      </g>
      {COLS.map((x, i) => (
        <g key={x}>
          <circle cx={x} cy="56" r="13" fill={PAPER} stroke={INK} strokeWidth="1.3" />
          <Label x={x} y={60.5} size={13}>{i + 1}</Label>
        </g>
      ))}
      {ROWS.map((y, i) => (
        <g key={y}>
          <circle cx="50" cy={y} r="13" fill={PAPER} stroke={INK} strokeWidth="1.3" />
          <Label x={50} y={y + 4.5} size={13}>{ROW_NAMES[i]}</Label>
        </g>
      ))}

      {sheet === 'S-301' && <FramingSheet />}
      {sheet === 'A-301' && <PlanSheet />}
      {sheet === 'M-301' && <DuctSheet />}
      {sheet === 'E-301' && <LightingSheet />}

      {/* Dimension string */}
      <path d="M110 580H710" stroke={INK} strokeWidth="0.9" />
      <path d={COLS.map(x => \`M\${x - 4} 584L\${x + 4} 576M\${x} 572V590\`).join('')} stroke={INK} strokeWidth="1.1" />
      {COLS.slice(1).map((x, i) => (
        <Label key={x} x={(x + COLS[i]) / 2} y={574} size={10}>30 ft</Label>
      ))}

      {/* Title block */}
      <g transform="translate(827 62)">
        <circle r="30" fill="none" stroke={INK} strokeWidth="1.2" />
        <path d="M0 -38L12 20L0 11L-12 20Z" fill={INK} />
      </g>
      <Label x={780} y={140} size={16} middle={false}>Alder &amp; 9th</Label>
      <Label x={780} y={160} size={12} middle={false}>Atelier KDA</Label>
      <Label x={780} y={496} size={12} middle={false}>{title}</Label>
      <Label x={780} y={516} size={12} middle={false}>1/8 in = 1 ft</Label>
      <Label x={780} y={600} size={32} middle={false}>{sheet}</Label>

      {clouds.map(rfi => (
        <path
          key={rfi.number}
          d={cloudPath(rfi.cloud)}
          fill={rfi.isClosed ? 'none' : 'var(--rfi-late)'}
          fillOpacity="0.07"
          stroke={rfi.isClosed ? SOFT : 'var(--rfi-late)'}
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

// ============= VIEWER =============

function useSize(): [(node: HTMLDivElement | null) => void, {width: number; height: number}] {
  const [size, setSize] = useState({width: 0, height: 0});
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (node == null) return;
    const observer = new ResizeObserver(entries => {
      const box = entries[0].contentRect;
      setSize({width: box.width, height: box.height});
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/** Keeps the paper covering the pane where it can, with a margin of desk. */
function clampPan(offset: number, pane: number, paper: number): number {
  const margin = 24;
  if (paper + margin * 2 <= pane) return (pane - paper) / 2;
  return Math.min(margin, Math.max(pane - paper - margin, offset));
}

function SheetViewer({rfis, selected, sheet, isWhole, isShort, onSheet, onPick, onWhole}: {
  rfis: Rfi[];
  selected: Rfi | undefined;
  sheet: SheetId;
  isWhole: boolean;
  isShort: boolean;
  onSheet: (sheet: SheetId) => void;
  onPick: (rfi: Rfi) => void;
  onWhole: (isWhole: boolean) => void;
}) {
  const [ref, size] = useSize();
  // A fitted sheet on a small pane has no room for pins that need nothing.
  const here = rfis.filter(
    rfi => rfi.sheet === sheet && (!rfi.isClosed || rfi === selected || !(isShort && isWhole)),
  );
  const focus = selected != null && selected.sheet === sheet && !isWhole ? selected : undefined;
  const fit = Math.min((size.width - 32) / 900, (size.height - 90) / 640);
  const scale = focus == null ? Math.max(0.2, fit) : isShort ? Math.max(1.05, fit) : 1.55;
  const centerX = focus == null ? 450 : focus.cloud[0] + focus.cloud[2] / 2;
  const centerY = focus == null ? 320 : focus.cloud[1] + focus.cloud[3] / 2;
  const x = clampPan(size.width / 2 - centerX * scale, size.width, 900 * scale);
  const y =
    focus == null
      ? clampPan(size.height / 2 - centerY * scale, size.height, 640 * scale)
      : size.height / 2 - centerY * scale + (isShort ? 26 : 0);

  return (
    <div ref={ref} {...stylex.props(s.viewer, isShort && s.viewerShort)}>
      {size.width > 0 && (
        <>
          <div style={{transform: \`translate(\${x}px, \${y}px) scale(\${scale})\`}} {...stylex.props(s.sheet)}>
            <Drawing sheet={sheet} clouds={here.filter(rfi => !rfi.isClosed || rfi === selected)} />
          </div>
          {here.map(rfi => {
            const isOn = rfi === selected;
            const isLate = lateBy(rfi) > 0;
            const pinX = x + (rfi.cloud[0] + rfi.cloud[2] / 2) * scale;
            const pinY = y + (rfi.cloud[1] - 4) * scale;
            return (
              <button
                key={rfi.number}
                type="button"
                aria-label={\`RFI \${rfi.number}, \${rfi.title}\`}
                aria-pressed={isOn}
                onClick={() => onPick(rfi)}
                style={{transform: \`translate(\${pinX}px, \${pinY}px)\`}}
                {...stylex.props(s.pin, isLate && s.pinLate, rfi.isClosed && s.pinClosed, isOn && s.pinOn)}>
                {rfi.number}
              </button>
            );
          })}
        </>
      )}
      <div {...stylex.props(s.viewerBar)}>
        <div role="group" aria-label="Sheets" {...stylex.props(s.float, s.tabs)}>
          {SHEETS.map(item => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === sheet}
              title={item.title}
              onClick={() => onSheet(item.id)}
              {...stylex.props(s.tab, item.id === sheet && s.tabOn)}>
              {item.id}
            </button>
          ))}
        </div>
        {selected != null && selected.sheet === sheet && (
          <button type="button" onClick={() => onWhole(!isWhole)} {...stylex.props(s.float, s.zoom)}>
            {isWhole ? 'Zoom in' : isShort ? 'Fit' : 'Whole sheet'}
          </button>
        )}
      </div>
    </div>
  );
}

// ============= LIST =============

/** Twice the allowed time across, so the due day is always the midpoint. */
function AgeBar({rfi}: {rfi: Rfi}) {
  const age = Math.min(20, ageOf(rfi));
  return (
    <span aria-hidden="true" {...stylex.props(s.age)}>
      <span style={{width: \`\${Math.min(10, age) * 5}%\`}} {...stylex.props(s.ageOk)} />
      {age > 10 && <span style={{width: \`\${(age - 10) * 5}%\`}} {...stylex.props(s.ageLate)} />}
      <span {...stylex.props(s.ageDue)} />
    </span>
  );
}

function RfiRow({rfi, isOn, onPick}: {rfi: Rfi; isOn: boolean; onPick: (rfi: Rfi) => void}) {
  const isLate = lateBy(rfi) > 0;
  return (
    <button
      type="button"
      aria-current={isOn ? 'true' : undefined}
      onClick={() => onPick(rfi)}
      {...stylex.props(s.row, isOn && s.rowOn)}>
      <span style={{minWidth: 0}}>
        <span {...stylex.props(s.rowTitle)}>{rfi.title}</span>
        <span {...stylex.props(s.rowMeta)}>
          {rfi.number}, {rfi.isClosed ? rfi.sheet : COURT.get(courtOf(rfi))?.short}
        </span>
      </span>
      <span {...stylex.props(s.rowEnd)}>
        <span {...stylex.props(s.num, isLate && s.late, rfi.isClosed && s.done)}>{dueText(rfi)}</span>
        {!rfi.isClosed && <AgeBar rfi={rfi} />}
      </span>
    </button>
  );
}

// ============= ANSWER =============

function Stamp({date}: {date: string}) {
  return (
    <svg viewBox="0 0 208 102" role="img" aria-label={\`Signed by Dana Ruiz, \${date}\`} {...stylex.props(s.stamp)}>
      <g fill="none" stroke="currentColor">
        <rect x="3" y="3" width="202" height="96" rx="8" strokeWidth="2.4" />
        <rect x="8" y="8" width="192" height="86" rx="5" strokeWidth="1" />
        <path
          d="M30 62C28 48 36 30 44 32C54 35 46 60 32 62C44 66 56 56 62 50C60 58 66 60 70 52C70 58 74 60 78 54C80 48 84 48 83 54C82 60 88 58 92 52C96 46 100 48 96 54C94 60 102 58 106 52M116 62C120 46 124 36 128 34C140 34 134 48 122 50C130 52 134 62 144 56C148 52 150 52 150 56C152 60 156 54 158 52C160 58 166 60 182 50"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <text x="18" y="26" fontSize="12" fontWeight="600" fill="currentColor">Answered</text>
      <text x="190" y="26" fontSize="12" textAnchor="end" fill="currentColor">{date}</text>
      <text x="18" y="87" fontSize="11" fill="currentColor">Dana Ruiz, architect</text>
    </svg>
  );
}

function HoldBar({rfi}: {rfi: Rfi}) {
  const age = ageOf(rfi);
  const span = Math.max(ALLOWED_DAYS, age);
  const cells = Array.from({length: span}, (_, day) => day);
  let start = 0;
  const spans = rfi.holds.map(hold => {
    start += hold[1];
    return {id: hold[0], days: hold[1], end: start};
  });
  const lastStart = age - rfi.holds[rfi.holds.length - 1][1];
  return (
    <div>
      <div aria-hidden="true" {...stylex.props(s.holds)}>
        {cells.map(day => (
          <span
            key={day}
            {...stylex.props(
              s.hold,
              s.grow,
              day >= ALLOWED_DAYS && s.holdLate,
              day >= age && s.holdRest,
              day < lastStart && s.holdPast,
            )}
          />
        ))}
      </div>
      <div {...stylex.props(s.holdKey)}>
        <span {...stylex.props(s.note)}>
          {spans
            .map(item => {
              const name = item.id === 'you' ? 'you' : COURT.get(item.id)?.short;
              return \`\${name} \${item.days === 0 ? 'from today' : plural(item.days, 'day')}\`;
            })
            .join(', ')
            .replace(/^you/, 'You')}
        </span>
        <span {...stylex.props(s.num, lateBy(rfi) > 0 && s.late, rfi.isClosed && s.done)}>{dueText(rfi)}</span>
      </div>
    </div>
  );
}

function Answer({rfi, next, isFlow, onChange, onNext}: {
  rfi: Rfi;
  next: Rfi | undefined;
  isFlow: boolean;
  onChange: (number: number, patch: Partial<Rfi>) => void;
  onNext: (rfi: Rfi) => void;
}) {
  const [isMissing, setIsMissing] = useState(false);
  const court = courtOf(rfi);
  const holder = COURT.get(court);
  const isYours = court === 'you' && !rfi.isClosed;
  const previous = rfi.holds.length > 1 ? rfi.holds[rfi.holds.length - 2][0] : 'builder';

  const sign = () => {
    if (rfi.response.trim() === '') {
      setIsMissing(true);
      return;
    }
    onChange(rfi.number, {isClosed: true, signedOn: TODAY});
  };
  const passTo = (id: CourtId) => {
    // A pass undone on the same day leaves no trace in the history.
    const kept = rfi.holds.filter(hold => hold[1] > 0);
    const isBack = kept.length > 0 && kept[kept.length - 1][0] === id;
    onChange(rfi.number, {holds: isBack ? kept : [...kept, [id, 0]], isReminded: false});
  };

  return (
    <div {...stylex.props(s.answer, isFlow && s.answerFlow)}>
      <div {...stylex.props(s.answerBody)}>
        <div>
          <h2 {...stylex.props(s.title)}>{rfi.title}</h2>
          <p {...stylex.props(s.note, s.num)}>
            RFI {rfi.number} on {rfi.sheet}, grid {rfi.grid}
          </p>
          <HoldBar rfi={rfi} />
        </div>

        <div>
          <h3 {...stylex.props(s.section)}>{rfi.asker} asks</h3>
          <p {...stylex.props(s.prose)}>{rfi.question}</p>
        </div>

        {(rfi.cost > 0 || rfi.scheduleDays > 0) && (
          <div>
            <h3 {...stylex.props(s.section)}>What it changes</h3>
            <div {...stylex.props(s.impact)}>
              <span {...stylex.props(s.impactBig)}>{money(rfi.cost)}</span>
              <span {...stylex.props(s.note)}>
                {rfi.scheduleDays > 0 ? \`and \${plural(rfi.scheduleDays, 'day')} on the schedule\` : 'and no extra days'}
              </span>
            </div>
            {rfi.isClosed ? (
              <p {...stylex.props(s.note)}>{rfi.isCostAllowed ? 'You allowed this cost.' : 'You did not allow this cost.'}</p>
            ) : (
              isYours && (
                <SegmentedControl
                  label="Cost decision"
                  size="sm"
                  layout="fill"
                  value={rfi.isCostAllowed ? 'allow' : 'refuse'}
                  onChange={value => onChange(rfi.number, {isCostAllowed: value === 'allow'})}>
                  <SegmentedControlItem value="allow" label="Allow the cost" />
                  <SegmentedControlItem value="refuse" label="No extra cost" />
                </SegmentedControl>
              )
            )}
          </div>
        )}

        {isYours && (
          <TextArea
            label="Response"
            description={previous === 'builder' ? undefined : \`Drafted by \${COURT.get(previous)?.name}\`}
            placeholder="Tell the site what to do"
            rows={5}
            value={rfi.response}
            status={isMissing && rfi.response.trim() === '' ? {type: 'error', message: 'Write a response to sign it'} : undefined}
            onChange={value => onChange(rfi.number, {response: value})}
          />
        )}
        {rfi.isClosed && (
          <div style={{display: 'flex', flexDirection: 'column'}}>
            <h3 {...stylex.props(s.section)}>Response</h3>
            <p {...stylex.props(s.prose)} style={{marginBottom: 16}}>{rfi.response}</p>
            <Stamp date={rfi.signedOn} />
          </div>
        )}
        {!rfi.isClosed && !isYours && (
          <div>
            <h3 {...stylex.props(s.section)}>Waiting for {holder?.name}</h3>
            <p {...stylex.props(s.note)}>
              {rfi.isReminded
                ? \`You reminded them on \${TODAY}.\`
                : court === 'builder'
                  ? 'They still owe you a photo of the column.'
                  : 'Their response comes to you to sign.'}
            </p>
          </div>
        )}
      </div>

      <div {...stylex.props(s.foot, isFlow && s.footSticky)}>
        {isYours && (
          <>
            <Button
              variant="secondary"
              size="lg"
              label={\`Back to \${COURT.get(previous)?.short}\`}
              xstyle={s.grow}
              onClick={() => passTo(previous)}
            />
            <Button variant="primary" size="lg" label="Sign and send" xstyle={s.grow} onClick={sign} />
          </>
        )}
        {!rfi.isClosed && !isYours && (
          <>
            <Button variant="secondary" size="lg" label="Answer it myself" xstyle={s.grow} onClick={() => passTo('you')} />
            <Button
              variant="primary"
              size="lg"
              label={rfi.isReminded ? 'Reminded' : 'Send reminder'}
              isDisabled={rfi.isReminded}
              xstyle={s.grow}
              onClick={() => onChange(rfi.number, {isReminded: true})}
            />
          </>
        )}
        {rfi.isClosed && (
          <>
            <Button
              variant="secondary"
              size="lg"
              label="Reopen"
              xstyle={s.grow}
              onClick={() => onChange(rfi.number, {isClosed: false, signedOn: ''})}
            />
            {next != null && (
              <Button variant="primary" size="lg" label={\`Next: \${next.number}\`} xstyle={s.grow} onClick={() => onNext(next)} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--rfi-brand)" />
      <g fill="none" stroke="var(--rfi-on-brand)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M8 21.5V7h8l4.5 4.5v10Z" />
        <path d="M12.4 13.2a2 2 0 1 1 2.9 1.8c-.8.4-1 .8-1 1.5M14.3 18.6v.1" />
      </g>
    </svg>
  );
}

export default function ConstructionRfiTracker() {
  const isWide = useMediaQuery('(min-width: 1200px)');
  const isPhone = useMediaQuery('(max-width: 819px)');
  const [rfis, setRfis] = useState(INITIAL);
  const [pickedNumber, setPickedNumber] = useState(214);
  const [isOpenOnPhone, setIsOpenOnPhone] = useState(false);
  const [sheet, setSheet] = useState<SheetId>('S-301');
  const [isWhole, setIsWhole] = useState(false);
  const [court, setCourt] = useState<CourtId | null>(null);
  const [tab, setTab] = useState('open');
  const [query, setQuery] = useState('');

  const openRfis = useMemo(() => rfis.filter(rfi => !rfi.isClosed).sort(byUrgency), [rfis]);
  const closedRfis = rfis.filter(rfi => rfi.isClosed);
  const lateCount = openRfis.filter(rfi => lateBy(rfi) > 0).length;
  const exposure = openRfis.reduce((total, rfi) => total + rfi.cost, 0);
  const selected = rfis.find(rfi => rfi.number === pickedNumber);
  const nextForYou = openRfis.find(rfi => courtOf(rfi) === 'you' && rfi.number !== pickedNumber);

  const needle = query.trim().toLowerCase();
  const visible = (tab === 'open' ? openRfis : closedRfis).filter(rfi => {
    if (tab === 'open' && court != null && courtOf(rfi) !== court) return false;
    return \`\${rfi.number} \${rfi.title} \${rfi.sheet} \${rfi.asker}\`.toLowerCase().includes(needle);
  });

  const pick = (rfi: Rfi) => {
    setPickedNumber(rfi.number);
    setSheet(rfi.sheet);
    setIsWhole(false);
    setIsOpenOnPhone(true);
  };
  const change = (number: number, patch: Partial<Rfi>) =>
    setRfis(list => list.map(rfi => (rfi.number === number ? {...rfi, ...patch} : rfi)));

  const list = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.courts)}>
        <h2 aria-live="polite" {...stylex.props(s.verdict)}>
          {openRfis.length} open, <span {...stylex.props(lateCount > 0 && s.late)}>{lateCount} late</span>
        </h2>
        {COURTS.map(item => {
          const held = openRfis.filter(rfi => courtOf(rfi) === item.id);
          const late = held.filter(rfi => lateBy(rfi) > 0).length;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={court === item.id}
              aria-label={\`\${item.name}, \${held.length} open, \${late} late\`}
              onClick={() => {
                setCourt(court === item.id ? null : item.id);
                setTab('open');
              }}
              {...stylex.props(s.court, court === item.id && s.courtOn)}>
              <span>{item.name}</span>
              <span {...stylex.props(s.balls)}>
                {held.map(rfi => (
                  <span key={rfi.number} {...stylex.props(s.ball, lateBy(rfi) > 0 && s.ballLate)} />
                ))}
              </span>
              <span {...stylex.props(s.num, s.courtLate, late > 0 && s.late)}>{late > 0 ? \`\${late} late\` : ''}</span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.listTop)}>
        <SegmentedControl label="Which RFIs" size="sm" layout="fill" value={tab} onChange={setTab}>
          <SegmentedControlItem value="open" label={\`Open \${openRfis.length}\`} />
          <SegmentedControlItem value="closed" label={\`Answered \${closedRfis.length}\`} />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.list)}>
        {visible.map(rfi => (
          <RfiRow key={rfi.number} rfi={rfi} isOn={!isPhone && rfi.number === pickedNumber} onPick={pick} />
        ))}
        {visible.length === 0 && (
          <div style={{padding: '48px 24px'}}>
            <EmptyState
              isCompact
              title={needle !== '' ? 'No RFIs match' : 'Nothing here'}
              description={needle !== '' ? 'Try a number, a sheet, or a name.' : 'Nobody is waiting on this team.'}
              actions={
                <Button
                  variant="secondary"
                  size="sm"
                  label="Show all"
                  onClick={() => {
                    setQuery('');
                    setCourt(null);
                  }}
                />
              }
            />
          </div>
        )}
      </div>
    </div>
  );

  const viewer = (
    <SheetViewer
      rfis={rfis}
      selected={selected}
      sheet={sheet}
      isWhole={isWhole}
      isShort={!isWide}
      onSheet={setSheet}
      onPick={pick}
      onWhole={setIsWhole}
    />
  );
  const answer = selected != null && (
    <Answer key={selected.number} rfi={selected} next={nextForYou} isFlow={!isWide} onChange={change} onNext={pick} />
  );
  const isDetailPage = isPhone && isOpenOnPhone;

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              {isDetailPage ? (
                <div {...stylex.props(s.back)}>
                  <IconButton
                    variant="ghost"
                    label="Back to the list"
                    icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                    onClick={() => setIsOpenOnPhone(false)}
                  />
                  <Heading level={4} accessibilityLevel={1} maxLines={1}>
                    RFI {pickedNumber}
                  </Heading>
                </div>
              ) : (
                <>
                  <BrandMark />
                  <Heading level={4} accessibilityLevel={1} maxLines={1}>
                    Alder &amp; 9th RFIs
                  </Heading>
                  <span {...stylex.props(s.spring)} />
                  <span {...stylex.props(s.exposure)}>
                    <span {...stylex.props(s.strong)}>{money(exposure)}</span> not decided yet
                  </span>
                  <div {...stylex.props(s.search)}>
                    <TextInput
                      label="Search RFIs"
                      isLabelHidden
                      placeholder="Search"
                      startIcon={SearchIcon}
                      hasClear
                      value={query}
                      onChange={setQuery}
                    />
                  </div>
                </>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel width={372} padding={0} hasDivider isScrollable={false} label="RFIs">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={!isWide && !(isPhone && !isOpenOnPhone)}>
            {isWide ? (
              viewer
            ) : isPhone && !isOpenOnPhone ? (
              list
            ) : (
              <div {...stylex.props(s.stack)}>
                {viewer}
                {answer}
              </div>
            )}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel width={384} padding={0} hasDivider isScrollable={false} label="Answer">
              {answer}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};