var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Court Docketing Console: a clerk's view of one day across four courtrooms.
 *
 * Frame: LayoutHeader (seal, case search, clock) | LayoutContent: day tabs and
 * a courtroom-by-hour calendar with a line at the present | LayoutPanel end
 * 372: the chosen case, who is here, its filings, and what to do next.
 *
 * A hearing is ready when everyone has checked in and every paper is stamped.
 * The calendar works that out from the case, so stamping the last paper turns
 * the block green. Moving a hearing looks up real gaps in the same judge's
 * week, and the block leaves today and lands on the new day.
 *
 * Responsive contract:
 * - >=1240px: calendar and case side by side.
 * - 720 to 1239px: calendar full width; the case opens as a drawer.
 * - <720px: one courtroom at a time, as a list in time order.
 *
 * Container policy: hearings are blocks on a grid; everything else is rows.
 *
 * Color policy: garnet is the hearing in session. Green is ready, ochre is
 * waiting on something, gray is over. Each block also says so in words.
 *
 * Fixture policy: invented court, people and cases; the clock is fixed.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, SearchIcon, StampIcon} from 'lucide-react';

// ============= COURT =============

type Phase = 'set' | 'session' | 'over';

interface Filing {
  name: string;
  /** When it was stamped, or null while the court still needs it. */
  filed: string | null;
}

interface Party {
  name: string;
  role: string;
  isHere: boolean;
}

interface Hearing {
  id: string;
  name: string;
  what: string;
  day: number;
  room: number;
  /** Minutes after midnight. */
  start: number;
  length: number;
  phase: Phase;
  result?: string;
  moved: number;
  parties: Party[];
  filings: Filing[];
  /** What the judge may decide. */
  outcomes: string[];
}

const ROOMS = [
  {judge: 'Whitfield', hears: 'Traffic'},
  {judge: 'Ibarra', hears: 'Small claims'},
  {judge: 'Askew', hears: 'Housing'},
  {judge: 'Nakamura', hears: 'Criminal'},
];

const DAYS = ['Mon, Jul 6', 'Tue, Jul 7', 'Wed, Jul 8', 'Thu, Jul 9', 'Fri, Jul 10'];
const OPEN = 9 * 60;
const CLOSE = 17 * 60;
const LUNCH: [number, number] = [12 * 60, 13 * 60];
const NOW = 10 * 60 + 25;

const OUTCOMES = [
  ['Fine paid', 'Dismissed'],
  ['Judgment for plaintiff', 'Judgment for defendant'],
  ['Payment plan agreed', 'Order to vacate'],
  ['Trial date set', 'Plea entered'],
];
const PAPERS = [
  ['Citation', 'Driving record'],
  ['Complaint', 'Proof of service', 'Answer'],
  ['Notice to tenant', 'Lease', 'Rent ledger'],
  ['Charging document', 'Release conditions'],
];

/** Day, room, start hour, minutes, number, name, matter. */
type Seed = [number, number, number, number, string, string, string];

const SEEDS: Seed[] = [
  [0, 0, 9, 30, 'TR-3381', 'City v. Marchetti', 'Speeding, 22 over'],
  [0, 0, 9.5, 30, 'TR-3384', 'City v. Oyelaran', 'Red light camera'],
  [0, 0, 10.25, 30, 'TR-3390', 'City v. Pruitt', 'Expired registration'],
  [0, 0, 11, 30, 'TR-3392', 'City v. Lindgren', 'Speeding in a school zone'],
  [0, 0, 13.5, 45, 'TR-3377', 'City v. Castellano', 'Crash without insurance'],
  [0, 0, 14.75, 30, 'TR-3401', 'City v. Yoon', 'Parking, 14 tickets'],
  [0, 1, 9, 60, 'SC-0918', 'Delacroix v. Bright Roofing', 'Unfinished roof, $6,400'],
  [0, 1, 10.25, 45, 'SC-0921', 'Amberline Builders v. Kessler', 'Unpaid invoice, $4,150'],
  [0, 1, 11.25, 30, 'SC-0925', 'Hollis v. Pier Storage', 'Water damage, $1,900'],
  [0, 1, 13, 60, 'SC-0903', 'Tran v. Ridgeway Motors', 'Used car refund, $7,250'],
  [0, 1, 14.5, 45, 'SC-0930', 'Novak v. Bell', 'Security deposit, $2,100'],
  [0, 2, 9.25, 45, 'HS-2207', 'Trestle Ridge HOA v. Boone', 'Unpaid dues'],
  [0, 2, 10.75, 60, 'HS-2211', 'Calloway v. Fenwick Homes', 'Mold and withheld rent'],
  [0, 2, 13.25, 45, 'HS-2198', 'Oakhurst LLC v. Ramírez', 'Late rent, two months'],
  [0, 2, 14.25, 60, 'HS-2215', 'Pike Street LP v. Abara', 'Lease ended early'],
  [0, 3, 9, 45, 'CR-5510', 'People v. Dunleavy', 'First appearance'],
  [0, 3, 10, 30, 'CR-5512', 'People v. Ostrow', 'Bail review'],
  [0, 3, 11, 45, 'CR-5498', 'People v. Achterberg', 'Pretrial conference'],
  [0, 3, 13.5, 90, 'CR-5471', 'People v. Sandoval', 'Motion to exclude evidence'],

  [1, 0, 9, 45, 'TR-3405', 'City v. Beaumont', 'Speeding, 31 over'],
  [1, 0, 10, 30, 'TR-3408', 'City v. Imai', 'Stop sign'],
  [1, 0, 13, 90, 'TR-3366', 'City v. Harcourt', 'Reckless driving'],
  [1, 1, 9, 90, 'SC-0899', 'Vaughn v. Sterling Movers', 'Broken piano, $9,800'],
  [1, 1, 13.5, 60, 'SC-0934', 'Reyes v. Okafor', 'Fence line'],
  [1, 2, 9, 60, 'HS-2219', 'Dunmore Flats v. Leary', 'Noise complaints'],
  [1, 2, 10.5, 60, 'HS-2220', 'Whitcomb v. Garland', 'No heat in January'],
  [1, 3, 9, 180, 'CR-5440', 'People v. Marsh', 'Bench trial'],
  [2, 0, 9.5, 60, 'TR-3411', 'City v. Teague', 'Crash report dispute'],
  [2, 1, 9, 45, 'SC-0940', 'Ferris v. Lumen Solar', 'Panels never fitted'],
  [2, 1, 10, 90, 'SC-0912', 'Obi v. Northgate Dental', 'Billing dispute'],
  [2, 2, 13, 120, 'HS-2190', 'Alder Court v. Simms', 'Eviction trial'],
  [2, 3, 9.5, 60, 'CR-5520', 'People v. Lowry', 'First appearance'],
  [2, 3, 14, 60, 'CR-5503', 'People v. Vance', 'Sentencing'],
  [3, 0, 9, 180, 'TR-3350', 'City v. Express Haulage', 'Overweight trucks, 9 counts'],
  [3, 1, 11, 60, 'SC-0944', 'Quill v. Danner', 'Dog bite costs'],
  [3, 2, 9, 45, 'HS-2224', 'Maple Row v. Ito', 'Late rent'],
  [3, 3, 13, 180, 'CR-5455', 'People v. Rourke', 'Bench trial'],
  [4, 0, 10, 60, 'TR-3416', 'City v. Salgado', 'License reinstatement'],
  [4, 1, 9, 120, 'SC-0888', 'Baird v. Kitchen Works', 'Remodel gone wrong'],
  [4, 2, 9.5, 60, 'HS-2230', 'Harbor View v. Nolan', 'Subletting'],
  [4, 3, 9, 60, 'CR-5531', 'People v. Emery', 'Plea hearing'],
];

/** What the first morning still needs, by case number. */
const GAPS: Record<string, {away?: number[]; missing?: number[]; moved?: number}> = {
  'TR-3392': {away: [1]},
  'TR-3377': {missing: [1], away: [1]},
  'SC-0925': {missing: [1], moved: 1},
  'HS-2211': {away: [0], missing: [2], moved: 2},
  'CR-5498': {},
  'SC-0921': {},
  'HS-2198': {missing: [2], away: [1]},
  'SC-0903': {away: [0, 1]},
};

function seed([day, room, hour, length, id, name, what]: Seed): Hearing {
  const start = hour * 60;
  const isPast = day === 0 && start + length <= NOW;
  const isOn = day === 0 && !isPast && start <= NOW;
  const gap = GAPS[id];
  const isLater = day > 0 || start >= 13 * 60;
  const [first, second] = name.split(' v. ');
  return {
    id,
    name,
    what,
    day,
    room,
    start,
    length,
    phase: isPast ? 'over' : isOn ? 'session' : 'set',
    result: isPast ? OUTCOMES[room][length % 2 === 0 && room !== 3 ? 0 : 1] : undefined,
    moved: gap?.moved ?? 0,
    parties: [
      {
        name: first === 'City' ? 'City attorney' : first === 'People' ? 'District attorney' : first,
        role: first === 'City' || first === 'People' ? 'For the public' : 'Plaintiff',
        isHere: isLater ? false : !gap?.away?.includes(0),
      },
      {name: second, role: 'Defendant', isHere: isLater ? false : !gap?.away?.includes(1)},
    ],
    filings: PAPERS[room].map((paper, i) => ({
      name: paper,
      filed: gap?.missing?.includes(i) ? null : ['Jun 12', 'Jun 19', 'Jun 26'][i],
    })),
    outcomes: OUTCOMES[room],
  };
}

type Look = 'ready' | 'waiting' | 'session' | 'over' | 'later';

/** Nobody is late for a hearing that is still an hour and a half away. */
function isSoon(hearing: Hearing): boolean {
  return hearing.day === 0 && hearing.start <= NOW + 90;
}

function lookOf(hearing: Hearing): Look {
  if (hearing.phase !== 'set') return hearing.phase;
  if (hearing.filings.some(one => !one.filed)) return 'waiting';
  if (!isSoon(hearing) && !hearing.parties.every(one => one.isHere)) return 'later';
  return hearing.parties.every(one => one.isHere) ? 'ready' : 'waiting';
}

function needs(hearing: Hearing): string {
  const papers = hearing.filings.filter(one => !one.filed).map(one => one.name.toLowerCase());
  const people = isSoon(hearing) ? hearing.parties.filter(one => !one.isHere).length : 0;
  const parts = [
    papers.length > 0 && \`Needs \${papers.join(' and ')}\`,
    people > 0 && \`\${people === 1 ? '1 person' : \`\${people} people\`} not here\`,
  ].filter(Boolean);
  return parts.length > 0
    ? (parts as string[]).join(', ').replace(/^./, letter => letter.toUpperCase())
    : 'Ready to call';
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${((hour + 11) % 12) + 1}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function clockFull(minutes: number): string {
  return \`\${clock(minutes)} \${minutes < 720 ? 'AM' : 'PM'}\`;
}

/** First open morning and afternoon times for this judge on a later day. */
function openings(hearings: Hearing[], hearing: Hearing, day: number): number[] {
  const booked = hearings
    .filter(one => one.day === day && one.room === hearing.room && one.id !== hearing.id)
    .map((one): [number, number] => [one.start, one.start + one.length]);
  const taken = [...booked, LUNCH];
  const fits = (start: number) =>
    start + hearing.length <= CLOSE &&
    taken.every(([from, to]) => start >= to || start + hearing.length <= from);
  const every = Array.from({length: (CLOSE - OPEN) / 15}, (_, i) => OPEN + i * 15).filter(fits);
  return [
    every.find(start => start < 720),
    every.find(start => start >= 780 && start < 900),
    every.find(start => start >= 900),
  ].filter((one): one is number => one !== undefined);
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#86293B, #F2A3B0)',
  '--color-text-accent': 'light-dark(#86293B, #F2A3B0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0F19)',
  '--color-accent-muted': 'light-dark(#F9ECEE, #351E24)',
  '--color-background-body': 'light-dark(#FFFFFF, #151415)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151415)',
  '--color-text-secondary': 'light-dark(#645D5E, #AEA7A8)',
  '--crt-session': 'light-dark(#86293B, #A5405A)',
  '--crt-hour': 'light-dark(#ECE8E8, #292627)',
  '--crt-lunch': 'light-dark(#F7F5F5, #1C1A1B)',
  '--crt-ready': 'light-dark(#E2F1E6, #1C3326)',
  '--crt-ready-ink': 'light-dark(#1F6A3B, #8AD6A4)',
  '--crt-wait': 'light-dark(#FBEBCB, #3A2D14)',
  '--crt-wait-ink': 'light-dark(#7F4E00, #F0C374)',
  '--crt-over': 'light-dark(#F1EFEF, #232122)',
  '--crt-later': 'light-dark(#E9ECF3, #242834)',
} as CSSProperties;

const LOOKS: Record<Look, {word: string; ground: string; ink: string}> = {
  session: {word: 'In session', ground: 'var(--crt-session)', ink: '#FFFFFF'},
  ready: {word: 'Ready', ground: 'var(--crt-ready)', ink: 'var(--crt-ready-ink)'},
  waiting: {word: 'Waiting', ground: 'var(--crt-wait)', ink: 'var(--crt-wait-ink)'},
  over: {word: 'Over', ground: 'var(--crt-over)', ink: 'var(--color-text-secondary)'},
  later: {word: 'Scheduled', ground: 'var(--crt-later)', ink: 'var(--color-text-primary)'},
};

const HOUR = 84;
const PHONE = '@media (max-width: 719px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {fontSize: 16, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  search: {marginInlineStart: 'auto', width: 260, minWidth: 0, flexShrink: 1},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- calendar ----
  main: {paddingInline: {default: 20, [PHONE]: 16}, paddingBlockStart: 16, paddingBlockEnd: 24},
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 20,
    rowGap: 12,
    marginBlockEnd: 14,
  },
  title: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', marginInlineEnd: 'auto'},
  days: {maxWidth: '100%', width: {default: 'auto', [PHONE]: '100%'}},
  rooms: {
    display: 'grid',
    gridTemplateColumns: '52px repeat(4, minmax(0, 1fr))',
    columnGap: 8,
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 3,
    backgroundColor: 'var(--color-background-surface)',
    paddingBlock: 8,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border-emphasized)',
  },
  room: {
    gridColumnStart: 'auto',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    paddingInline: 4,
  },
  roomNote: {
    display: 'block',
    fontWeight: 400,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  grid: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '52px repeat(4, minmax(0, 1fr))',
    columnGap: 8,
    height: HOUR * 8,
    marginBlockStart: 10,
  },
  rule: (top: number) => ({top}),
  hour: {position: 'absolute', insetInline: 0, height: 1, backgroundColor: 'var(--crt-hour)'},
  hourWord: {
    position: 'absolute',
    insetInlineStart: 0,
    transform: 'translateY(-50%)',
    paddingInlineEnd: 6,
    backgroundColor: 'var(--color-background-surface)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  lunch: {
    position: 'absolute',
    insetInlineStart: 56,
    insetInlineEnd: 0,
    height: HOUR,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--crt-lunch)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  now: {
    position: 'absolute',
    zIndex: 0,
    insetInline: 0,
    height: 2,
    backgroundColor: 'var(--crt-session)',
    pointerEvents: 'none',
  },
  nowWord: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: -10,
    paddingInline: 7,
    borderRadius: 6,
    backgroundColor: 'var(--crt-session)',
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
  },
  column: {position: 'relative', zIndex: 1, gridRowStart: 1},
  columnAt: (column: number) => ({gridColumnStart: column}),
  block: {
    position: 'absolute',
    insetInline: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    boxSizing: 'border-box',
    paddingInline: 10,
    paddingBlock: 2,
    borderWidth: 0,
    borderRadius: 7,
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '17px',
    textAlign: 'start',
    cursor: 'pointer',
    overflow: 'hidden',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1.5px currentColor'},
    transitionProperty: 'opacity',
    transitionDuration: '140ms',
  },
  blockTall: {paddingBlock: 8},
  blockAt: (top: number, height: number) => ({top, height}),
  tone: (ground: string, ink: string) => ({backgroundColor: ground, color: ink}),
  blockOn: {outline: '2px solid var(--color-text-primary)', outlineOffset: 1, zIndex: 1},
  faded: {opacity: 0.25},
  cut: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  wrapped: {display: 'block', textWrap: 'pretty'},
  blockName: {fontWeight: 600},

  // ---- list, phones ----
  list: {margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6},
  item: {
    position: 'static',
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr)',
    columnGap: 10,
    width: '100%',
    paddingBlock: 10,
    fontSize: 14,
    lineHeight: '20px',
  },
  itemNote: {fontSize: 13, lineHeight: '18px'},

  // ---- case ----
  drawerHead: {paddingBlock: 14, paddingInlineStart: 20, paddingInlineEnd: 12},
  side: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  sideBody: {
    display: 'grid',
    alignContent: 'start',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: 24,
    padding: 24,
    flexGrow: 1,
  },
  caseName: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em', textWrap: 'balance'},
  caseWhat: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  state: {
    display: 'inline-flex',
    alignItems: 'center',
    marginBlockStart: 12,
    paddingInline: 10,
    minHeight: 28,
    borderRadius: 7,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  heading: {fontSize: 15, lineHeight: '20px'},
  rows: {margin: 0, marginBlockStart: 4, padding: 0, listStyle: 'none'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    borderBottomWidth: {default: 1, ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  rowWords: {flexGrow: 1, minWidth: 0, paddingBlock: 5},
  good: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    color: 'var(--crt-ready-ink)',
    whiteSpace: 'nowrap',
  },
  stamp: {
    display: 'inline-flex',
    paddingBlock: 2,
    paddingInline: 8,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'currentColor',
    borderRadius: 5,
    color: 'var(--color-text-accent)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    transform: 'rotate(-3deg)',
    whiteSpace: 'nowrap',
  },
  foot: {
    position: 'sticky',
    insetBlockEnd: 0,
    display: 'grid',
    gap: 8,
    paddingInline: 24,
    paddingBlock: 16,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  slotDay: {
    display: 'grid',
    gridTemplateColumns: '84px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 8,
    minHeight: 44,
    fontSize: 14,
    lineHeight: '20px',
    borderBottomWidth: {default: 1, ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  slots: {display: 'flex', flexWrap: 'wrap', gap: 6, paddingBlock: 6},
  stack: {display: 'grid', gap: 14, marginBlockStart: 12},
});

// ============= PIECES =============

function Seal() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M14 6 6.500 10.500h15L14 6Zm-6 7v6m4-6v6m4-6v6m4-6v6M6.500 21.500h15"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.800"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const REASONS = [
  'Someone is ill',
  'Lawyer has another trial',
  'Papers not served in time',
  'More time to settle',
  'Interpreter needed',
];

interface CaseProps {
  hearing: Hearing;
  hearings: Hearing[];
  onChange: (patch: Partial<Hearing>) => void;
  onMoved: (day: number) => void;
}

function CaseFile({hearing, hearings, onChange, onMoved}: CaseProps) {
  const [isMoving, setIsMoving] = useState(false);
  const [reason, setReason] = useState('');
  const [isSigned, setIsSigned] = useState(false);
  const room = ROOMS[hearing.room];
  const look = lookOf(hearing);
  const tone = LOOKS[look];
  const busy = hearings.find(
    one => one.day === 0 && one.room === hearing.room && one.phase === 'session',
  );
  const needsJudge = hearing.moved >= 2;
  const canMove = reason !== '' && (!needsJudge || isSigned);

  return (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideBody)}>
        <div>
          <Heading level={2} xstyle={s.caseName}>
            {hearing.name}
          </Heading>
          <p {...stylex.props(s.caseWhat)}>
            {hearing.what}. {hearing.id}
          </p>
          <p {...stylex.props(s.caseWhat)}>
            Room {hearing.room + 1}, {DAYS[hearing.day]} at {clockFull(hearing.start)}
          </p>
          <span {...stylex.props(s.state, s.tone(tone.ground, tone.ink))}>
            {look === 'waiting' || look === 'ready'
              ? needs(hearing)
              : look === 'over'
                ? (hearing.result ?? 'Over')
                : tone.word}
          </span>
        </div>

        {isMoving ? (
          <section>
            <Heading level={3} xstyle={s.heading}>
              Move to another day
            </Heading>
            <div {...stylex.props(s.stack)}>
              <Selector
                label="Reason"
                placeholder="Pick a reason"
                options={REASONS}
                value={reason}
                onChange={setReason}
                width="100%"
              />
              {needsJudge && (
                <CheckboxInput
                  label={\`Judge \${room.judge} agrees\`}
                  description="This case has moved twice already"
                  value={isSigned}
                  onChange={setIsSigned}
                />
              )}
              <div>
                <p {...stylex.props(s.small)}>
                  Open times for Judge {room.judge}, {hearing.length} minutes
                </p>
                <ul {...stylex.props(s.rows)}>
                  {DAYS.map((day, i) => {
                    if (i === hearing.day) return null;
                    const times = i === 0 ? [] : openings(hearings, hearing, i);
                    if (i === 0) return null;
                    return (
                      <li key={day} {...stylex.props(s.slotDay)}>
                        <span>{day}</span>
                        <span {...stylex.props(s.slots)}>
                          {times.length === 0 && <span {...stylex.props(s.small)}>Full</span>}
                          {times.map(time => (
                            <Button
                              key={time}
                              label={clock(time)}
                              size="sm"
                              isDisabled={!canMove}
                              onClick={() => {
                                onChange({
                                  day: i,
                                  start: time,
                                  phase: 'set',
                                  moved: hearing.moved + 1,
                                  parties: hearing.parties.map(one => ({...one, isHere: false})),
                                });
                                onMoved(i);
                              }}
                            />
                          ))}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>
        ) : (
          <>
            {hearing.day === 0 && hearing.phase !== 'over' && (
              <section>
                <Heading level={3} xstyle={s.heading}>
                  Who is here
                </Heading>
                <ul {...stylex.props(s.rows)}>
                  {hearing.parties.map((party, i) => (
                    <li key={party.role} {...stylex.props(s.row)}>
                      <span {...stylex.props(s.rowWords)}>
                        {party.name}
                        <span {...stylex.props(s.small)} style={{display: 'block'}}>
                          {party.role}
                        </span>
                      </span>
                      {party.isHere ? (
                        <span {...stylex.props(s.good)}>
                          <Icon icon={CheckIcon} size="sm" color="inherit" /> Here
                        </span>
                      ) : (
                        <Button
                          label="Check in"
                          size="sm"
                          onClick={() =>
                            onChange({
                              parties: hearing.parties.map((one, j) =>
                                j === i ? {...one, isHere: true} : one,
                              ),
                            })
                          }
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <Heading level={3} xstyle={s.heading}>
                Filings
              </Heading>
              <ul {...stylex.props(s.rows)}>
                {hearing.filings.map((filing, i) => (
                  <li key={filing.name} {...stylex.props(s.row)}>
                    <span {...stylex.props(s.rowWords)}>{filing.name}</span>
                    {filing.filed ? (
                      <span {...stylex.props(filing.filed === 'Jul 6' ? s.stamp : s.small)}>
                        Filed {filing.filed}
                      </span>
                    ) : (
                      <Button
                        label="Stamp as filed"
                        size="sm"
                        icon={<Icon icon={StampIcon} size="sm" />}
                        onClick={() =>
                          onChange({
                            filings: hearing.filings.map((one, j) =>
                              j === i ? {...one, filed: 'Jul 6'} : one,
                            ),
                          })
                        }
                      />
                    )}
                  </li>
                ))}
              </ul>
            </section>
            {hearing.moved > 0 && (
              <p {...stylex.props(s.small)}>
                Moved{' '}
                {hearing.moved === 1
                  ? 'once'
                  : hearing.moved === 2
                    ? 'twice'
                    : \`\${hearing.moved} times\`}{' '}
                before.
              </p>
            )}
          </>
        )}
      </div>

      {hearing.phase !== 'over' && (
        <div {...stylex.props(s.foot)}>
          {isMoving ? (
            <>
              <span {...stylex.props(s.small)}>
                {canMove
                  ? 'Pick a time to move it.'
                  : reason === ''
                    ? 'Pick a reason first.'
                    : 'The judge has to agree first.'}
              </span>
              <Button
                label="Keep the current time"
                width="100%"
                size="lg"
                onClick={() => setIsMoving(false)}
              />
            </>
          ) : (
            <>
              {hearing.phase === 'session' &&
                hearing.outcomes.map(outcome => (
                  <Button
                    key={outcome}
                    label={outcome}
                    width="100%"
                    size="lg"
                    onClick={() => onChange({phase: 'over', result: outcome})}
                  />
                ))}
              {hearing.phase === 'set' && hearing.day === 0 && (
                <Button
                  label={
                    look !== 'ready'
                      ? 'Not ready to call'
                      : busy
                        ? \`Room \${hearing.room + 1} is busy\`
                        : 'Call this case'
                  }
                  variant="primary"
                  size="lg"
                  width="100%"
                  isDisabled={look !== 'ready' || Boolean(busy)}
                  onClick={() => onChange({phase: 'session'})}
                />
              )}
              <Button
                label="Move to another day"
                variant="ghost"
                width="100%"
                onClick={() => setIsMoving(true)}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function CourtDocketingConsole() {
  const hasEnd = useMediaQuery('(min-width: 1240px)', true);
  const isPhone = useMediaQuery('(max-width: 719px)', false);
  const [hearings, setHearings] = useState(() => SEEDS.map(seed));
  const [day, setDay] = useState(0);
  const [room, setRoom] = useState(1);
  const [caseId, setCaseId] = useState('SC-0925');
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');

  const hearing = hearings.find(one => one.id === caseId)!;
  const today = hearings.filter(one => one.day === day);
  const wanted = query.trim().toLowerCase();
  const hits = (one: Hearing) =>
    wanted === '' || \`\${one.id} \${one.name} \${one.what}\`.toLowerCase().includes(wanted);
  const elsewhere = wanted === '' ? [] : hearings.filter(one => one.day !== day && hits(one));

  const pick = (one: Hearing) => {
    setCaseId(one.id);
    setDay(one.day);
    setRoom(one.room);
    setIsOpen(true);
  };

  const file = (
    <CaseFile
      key={\`\${hearing.id}-\${hearing.day}\`}
      hearing={hearing}
      hearings={hearings}
      onChange={patch =>
        setHearings(all => all.map(one => (one.id === caseId ? {...one, ...patch} : one)))
      }
      onMoved={to => {
        setDay(to);
        setIsOpen(false);
      }}
    />
  );

  const waiting = today.filter(one => lookOf(one) === 'waiting').length;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Seal />
              <span {...stylex.props(s.brand)}>
                {isPhone ? 'Halden' : 'Halden Municipal Court'}
              </span>
              <div {...stylex.props(s.search)}>
                <TextInput
                  label="Find a case"
                  isLabelHidden
                  placeholder="Name or case number"
                  startIcon={SearchIcon}
                  hasClear
                  value={query}
                  onChange={setQuery}
                  onEnter={() => {
                    const first = today.find(hits) ?? elsewhere[0];
                    if (wanted && first) pick(first);
                  }}
                  width="100%"
                />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Calendar">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.bar)}>
                <div style={{marginInlineEnd: 'auto'}}>
                  <Heading level={1} xstyle={s.title}>
                    {day === 0 ? 'Today' : DAYS[day]}
                  </Heading>
                  <p {...stylex.props(s.small)}>
                    {wanted
                      ? \`\${today.filter(hits).length} here, \${elsewhere.length} on other days\`
                      : \`\${today.length} hearings\${waiting > 0 ? \`, \${waiting} waiting on something\` : ''}\`}
                  </p>
                </div>
                <div {...stylex.props(s.days)}>
                  <SegmentedControl
                    label="Day"
                    layout={isPhone ? 'fill' : 'hug'}
                    value={String(day)}
                    onChange={value => setDay(Number(value))}>
                    {DAYS.map((name, i) => (
                      <SegmentedControlItem
                        key={name}
                        value={String(i)}
                        label={isPhone ? name.slice(0, 3) : \`\${name.slice(0, 3)} \${6 + i}\`}
                      />
                    ))}
                  </SegmentedControl>
                </div>
                {isPhone && (
                  <SegmentedControl
                    label="Courtroom"
                    layout="fill"
                    value={String(room)}
                    onChange={value => setRoom(Number(value))}
                    style={{width: '100%'}}>
                    {ROOMS.map((one, i) => (
                      <SegmentedControlItem
                        key={one.judge}
                        value={String(i)}
                        label={\`Room \${i + 1}\`}
                      />
                    ))}
                  </SegmentedControl>
                )}
              </div>

              {isPhone ? (
                <>
                  <p {...stylex.props(s.small)} style={{marginBlockEnd: 10}}>
                    Judge {ROOMS[room].judge}, {ROOMS[room].hears.toLowerCase()}
                  </p>
                  {today.every(one => one.room !== room || !hits(one)) && (
                    <EmptyState
                      isCompact
                      title="Nothing here"
                      description="No hearing in this room matches."
                    />
                  )}
                  <ul {...stylex.props(s.list)}>
                    {today
                      .filter(one => one.room === room && hits(one))
                      .sort((a, b) => a.start - b.start)
                      .map(one => {
                        const look = lookOf(one);
                        return (
                          <li key={one.id}>
                            <button
                              type="button"
                              onClick={() => pick(one)}
                              {...stylex.props(
                                s.block,
                                s.item,
                                s.tone(LOOKS[look].ground, LOOKS[look].ink),
                              )}>
                              <span>{clock(one.start)}</span>
                              <span>
                                <span {...stylex.props(s.blockName)}>{one.name}</span>
                                <span {...stylex.props(s.itemNote)} style={{display: 'block'}}>
                                  {look === 'waiting'
                                    ? needs(one)
                                    : look === 'over'
                                      ? one.result
                                      : \`\${LOOKS[look].word}. \${one.what}\`}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                </>
              ) : (
                <>
                  <div {...stylex.props(s.rooms)}>
                    <span />
                    {ROOMS.map((one, i) => (
                      <span key={one.judge} {...stylex.props(s.room)}>
                        Room {i + 1}
                        <span {...stylex.props(s.roomNote)}>
                          {one.judge}, {one.hears.toLowerCase()}
                        </span>
                      </span>
                    ))}
                  </div>
                  <div {...stylex.props(s.grid)}>
                    {Array.from({length: 9}, (_, i) => (
                      <div key={i} aria-hidden="true">
                        <span {...stylex.props(s.hour, s.rule(i * HOUR))} />
                        <span {...stylex.props(s.hourWord, s.rule(i * HOUR))}>
                          {((i + 8) % 12) + 1} {i < 3 ? 'AM' : 'PM'}
                        </span>
                      </div>
                    ))}
                    <div {...stylex.props(s.lunch, s.rule(((LUNCH[0] - OPEN) / 60) * HOUR))}>
                      Court closed for lunch
                    </div>
                    {ROOMS.map((one, i) => (
                      <div
                        key={one.judge}
                        role="group"
                        aria-label={\`Room \${i + 1}, Judge \${one.judge}\`}
                        {...stylex.props(s.column, s.columnAt(i + 2))}>
                        {today
                          .filter(item => item.room === i)
                          .map(item => {
                            const look = lookOf(item);
                            const height = (item.length / 60) * HOUR - 3;
                            const note =
                              look === 'waiting'
                                ? needs(item)
                                : look === 'over'
                                  ? item.result
                                  : look === 'session'
                                    ? 'In session'
                                    : item.what;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                aria-pressed={item.id === caseId}
                                aria-label={\`\${clockFull(item.start)}, \${item.name}, \${LOOKS[look].word}\`}
                                onClick={() => pick(item)}
                                {...stylex.props(
                                  s.block,
                                  item.length > 30 && s.blockTall,
                                  s.blockAt(((item.start - OPEN) / 60) * HOUR + 1, height),
                                  s.tone(LOOKS[look].ground, LOOKS[look].ink),
                                  item.id === caseId && s.blockOn,
                                  !hits(item) && s.faded,
                                )}>
                                <span
                                  {...stylex.props(
                                    item.length > 30 ? s.wrapped : s.cut,
                                    s.blockName,
                                  )}>
                                  {item.name}
                                </span>
                                <span {...stylex.props(item.length > 30 ? s.wrapped : s.cut)}>
                                  {note}
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    ))}
                    {day === 0 && (
                      <div {...stylex.props(s.now, s.rule(((NOW - OPEN) / 60) * HOUR))}>
                        <span {...stylex.props(s.nowWord)}>{clock(NOW)}</span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={372} padding={0} label="Case">
              {file}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isOpen && !hasEnd}
        onOpenChange={setIsOpen}
        label="Case"
        width={390}
        padding={0}>
        <DrawerHeader
          xstyle={s.drawerHead}
          title={hearing.id}
          onOpenChange={setIsOpen}
          hasDivider
        />
        {file}
      </Drawer>
    </div>
  );
}
`;export{e as default};