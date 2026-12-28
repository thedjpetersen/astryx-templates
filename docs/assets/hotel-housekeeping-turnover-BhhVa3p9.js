var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hotel Housekeeping Turnover: which rooms still need cleaning before their next
 * guest arrives, and who gets to them in what order.
 *
 * Frame: LayoutHeader (mark, hotel, which rooms to show) | LayoutContent: the
 * answer as a sentence, three floors as corridors with rooms on both sides, then
 * every cleaner's afternoon on one time axis | LayoutPanel end 360: the chosen
 * room with its next step, above the arrivals in order.
 *
 * Nobody types a finish time. A cleaner's rooms are added up in order, plus ten
 * minutes to check each one, and compared with when the guest arrives. Moving a
 * room up or to somebody else redraws the axis, the floors and the sentence. A
 * room is ready only once all five checks are ticked, and can be sent back.
 *
 * Responsive contract:
 * - >=1080px: floors, axis and room side by side.
 * - <1080px: one column; a room opens in a BottomSheet.
 * - <=640px: rooms keep six across and drop to number, state and time.
 *
 * Container policy: rooms are the only boxes. Everything else is on the page.
 *
 * Color policy: tokens plus one bottle green for ready. Red means a guest will
 * wait, and the minutes are written next to it.
 *
 * Fixture policy: fixed at 12:40 PM on Friday, July 10. No clock is read.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {ArrowUpIcon, XIcon} from 'lucide-react';

// ============= TIME =============

/** Minutes after midnight. */
const NOW = 760;
const END = 960;
const CHECK = 10;

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour > 12 ? hour - 12 : hour}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function wait(minutes: number): string {
  if (minutes < 60) return \`\${minutes} min\`;
  return minutes % 60 === 0
    ? \`\${minutes / 60} hr\`
    : \`\${Math.floor(minutes / 60)} hr \${minutes % 60} min\`;
}

// ============= ROOMS =============

type State = 'dirty' | 'cleaning' | 'check' | 'ready' | 'guest' | 'broken';
type Kind = 'King' | 'Twin' | 'Suite';
const TAKES: Record<Kind, number> = {King: 30, Twin: 35, Suite: 50};

interface Room {
  number: number;
  kind: Kind;
  state: State;
  /** When the next guest arrives, and who. */
  arrives?: number;
  guest?: string;
  /** Minutes of cleaning still to do. */
  left: number;
  note?: string;
}

function room(
  number: number,
  kind: Kind,
  state: State,
  arrives?: number,
  guest?: string,
  more: Partial<Room> = {},
): Room {
  return {
    number,
    kind,
    state,
    arrives,
    guest,
    left: state === 'dirty' || state === 'guest' || state === 'broken' ? TAKES[kind] : 0,
    ...more,
  };
}

const START: Room[] = [
  room(401, 'King', 'ready', 840, 'Ellis Moreau'),
  room(402, 'King', 'cleaning', 840, 'Jun Watanabe', {left: 15}),
  room(403, 'Twin', 'guest', undefined, undefined, {note: 'Staying until Sunday'}),
  room(404, 'King', 'dirty', 900, 'Rosalind Beck'),
  room(405, 'Twin', 'check', 810, 'The Okafor family'),
  room(406, 'King', 'ready', 960, 'Marco Silva'),
  room(407, 'King', 'guest', undefined, undefined, {note: 'Staying until Monday'}),
  room(408, 'King', 'ready'),
  room(409, 'Suite', 'dirty', 870, 'Ada and Tom Lindholm', {
    note: 'Honeymoon. Flowers are at the front desk.',
  }),
  room(410, 'Twin', 'guest', undefined, undefined, {note: 'Staying until tomorrow'}),
  room(411, 'King', 'ready', 1020, 'Petra Novak'),
  room(412, 'Twin', 'dirty', 930, 'Sam and Lee Carver'),
  room(301, 'King', 'cleaning', 870, 'Noah Fischer', {left: 20}),
  room(302, 'King', 'ready', 780, 'Grace Adeyemi'),
  room(303, 'King', 'guest', undefined, undefined, {note: 'Staying until Sunday'}),
  room(304, 'King', 'dirty', 900, 'Ivan Petrov'),
  room(305, 'Twin', 'broken', undefined, undefined, {
    note: 'The shower leaks. A plumber comes at 9:00 AM tomorrow.',
  }),
  room(306, 'Twin', 'dirty', 900, 'The Hartley family', {note: 'Needs a cot.'}),
  room(307, 'King', 'ready', 900, 'Mina Farrow'),
  room(308, 'King', 'check', 840, 'Dana Whitlock'),
  room(309, 'Twin', 'guest', undefined, undefined, {note: 'Late checkout at 1:00 PM'}),
  room(310, 'King', 'dirty', 930, 'Colin Shaw'),
  room(311, 'King', 'dirty', 840, 'Yara Haddad'),
  room(312, 'King', 'ready'),
  room(201, 'Twin', 'ready', 840, 'The Bianchi family'),
  room(202, 'King', 'ready', 900, 'Oskar Lund'),
  room(203, 'King', 'cleaning', 840, 'Hugo Bernard', {left: 10}),
  room(204, 'King', 'guest', undefined, undefined, {note: 'Staying until Tuesday'}),
  room(205, 'King', 'dirty', 870, 'Leila Aziz'),
  room(206, 'Twin', 'check', 900, 'Kim and Jae Park'),
  room(207, 'King', 'guest', undefined, undefined, {note: 'Staying until tomorrow'}),
  room(208, 'King', 'dirty', 900, 'Ruth Coleman'),
  room(209, 'King', 'ready'),
  room(210, 'Twin', 'dirty', 960, 'The Moretti family'),
  room(211, 'King', 'guest', undefined, undefined, {note: 'Do not disturb until 3:00 PM'}),
  room(212, 'Suite', 'cleaning', 900, 'Bea Sandoval', {left: 25}),
];

const PEOPLE = ['Rosa', 'Milan', 'Thi', 'Adaeze'] as const;
type Person = (typeof PEOPLE)[number];
type Lists = Record<Person, number[]>;

const START_LISTS: Lists = {
  Rosa: [402, 404, 412, 409],
  Milan: [301, 304, 306, 311],
  Thi: [203, 205, 208],
  Adaeze: [212, 210],
};

const CHECKS = [
  'Bed and pillows',
  'Bathroom',
  'Towels and soap',
  'Floor and dust',
  'Lights and TV',
];

const WORDS: Record<State, string> = {
  dirty: 'To clean',
  cleaning: 'Being cleaned',
  check: 'To check',
  ready: 'Ready',
  guest: 'Guest in room',
  broken: 'Out of use',
};

interface Stop {
  number: number;
  from: number;
  to: number;
}

function planOf(list: number[], rooms: Room[]): Stop[] {
  let at = NOW;
  return list.map(number => {
    const from = at;
    at += rooms.find(item => item.number === number)!.left;
    return {number, from, to: at};
  });
}

interface Outlook {
  person: Person | null;
  /** When the room can be given out, or null if nobody has it. */
  ready: number | null;
  /** Minutes the guest waits. */
  late: number;
  isTrouble: boolean;
}

function outlookOf(item: Room, rooms: Room[], lists: Lists): Outlook {
  const person = PEOPLE.find(name => lists[name].includes(item.number)) ?? null;
  if (item.state === 'ready' || item.state === 'guest' || item.state === 'broken')
    return {person, ready: NOW, late: 0, isTrouble: false};
  const stop = person
    ? planOf(lists[person], rooms).find(each => each.number === item.number)
    : undefined;
  const ready = item.state === 'check' ? NOW + CHECK : stop ? stop.to + CHECK : null;
  const late = item.arrives !== undefined && ready !== null ? Math.max(0, ready - item.arrives) : 0;
  return {
    person,
    ready,
    late,
    isTrouble: item.arrives !== undefined && (ready === null || late > 0),
  };
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#14594A, #7FD3B8)',
  '--color-text-accent': 'light-dark(#14594A, #7FD3B8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06281F)',
  '--color-accent-muted': 'light-dark(#E6F2EE, #17302A)',
  '--color-background-body': 'light-dark(#FFFFFF, #111413)',
  '--color-background-surface': 'light-dark(#FFFFFF, #111413)',
  '--color-text-secondary': 'light-dark(#5A645F, #A3ADA8)',
  '--hk-late': 'light-dark(#BF2B2B, #FF9189)',
  '--hk-late-soft': 'light-dark(#FDEEEC, #3E1C1A)',
  '--hk-ready': 'light-dark(#DDEFE8, #1C3C33)',
  '--hk-hall': 'light-dark(#F1EFEA, #1B1E1D)',
  '--hk-quiet': 'light-dark(#F6F6F4, #181B1A)',
  '--hk-line': 'light-dark(#C5CBC7, #48504C)',
  '--hk-block': 'light-dark(#A9D3C5, #2F6455)',
  '--hk-on-block': 'light-dark(#0A3229, #EAF7F2)',
  '--hk-grid': 'light-dark(#E8EAE8, #262B29)',
} as CSSProperties;

const NARROW = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';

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
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  brandNote: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },

  main: {
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: {default: 22, [PHONE]: 16},
    maxWidth: 1180,
    boxSizing: 'border-box',
  },
  title: {
    fontSize: {default: 24, [PHONE]: 21},
    lineHeight: {default: '32px', [PHONE]: '27px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  para: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },

  // ---- floors ----
  floor: {
    display: 'grid',
    gridTemplateColumns: {default: '76px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 12,
    rowGap: 6,
    alignItems: 'center',
    marginBlockStart: 16,
  },
  floorWord: {
    display: {default: 'block', [PHONE]: 'flex'},
    gap: 8,
    alignItems: 'baseline',
    fontSize: 14,
    lineHeight: '20px',
  },
  strong: {fontWeight: 600},
  note: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  late: {color: 'var(--hk-late)'},
  side: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4},
  hall: {height: 8, marginBlock: 4, borderRadius: 2, backgroundColor: 'var(--hk-hall)'},
  room: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    height: {default: 54, [PHONE]: 58},
    boxSizing: 'border-box',
    paddingInline: {default: 9, [PHONE]: 5},
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--hk-line)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'var(--color-background-body)',
      [HOVER]: {default: 'var(--color-background-body)', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'opacity, background-color',
    transitionDuration: {default: '140ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  },
  roomReady: {
    backgroundColor: {
      default: 'var(--hk-ready)',
      [HOVER]: {default: 'var(--hk-ready)', ':hover': 'var(--hk-ready)'},
    },
    borderColor: 'transparent',
  },
  roomQuiet: {
    backgroundColor: {
      default: 'var(--hk-quiet)',
      [HOVER]: {default: 'var(--hk-quiet)', ':hover': 'var(--hk-quiet)'},
    },
    borderColor: 'transparent',
    color: 'var(--color-text-secondary)',
  },
  roomLate: {
    backgroundColor: {
      default: 'var(--hk-late-soft)',
      [HOVER]: {default: 'var(--hk-late-soft)', ':hover': 'var(--hk-late-soft)'},
    },
    borderColor: 'var(--hk-late)',
  },
  roomOn: {boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-accent)'},
  roomDim: {opacity: 0.28},
  roomTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    justifyContent: {default: 'flex-start', [PHONE]: 'space-between'},
  },
  roomTime: {fontSize: 13, whiteSpace: 'nowrap', textAlign: {default: 'end', [PHONE]: 'start'}},
  roomWord: {
    display: {default: 'block', [PHONE]: 'none'},
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    gridColumn: '1 / -1',
  },

  // ---- afternoon ----
  afternoon: {
    marginBlockStart: 24,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    paddingBlockStart: 16,
  },
  sectionTitle: {fontSize: 16, lineHeight: '22px'},
  lane: {
    display: 'grid',
    gridTemplateColumns: {default: '76px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 12,
    rowGap: 2,
    alignItems: 'center',
    minHeight: {default: 44, [PHONE]: 40},
    paddingBlockStart: {default: 0, [PHONE]: 8},
  },
  axis: {
    position: 'relative',
    height: 20,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  tick: (at: number) => ({
    position: 'absolute',
    insetInlineStart: \`\${at}%\`,
    transform: 'translateX(-50%)',
    whiteSpace: 'nowrap',
  }),
  tickFirst: {transform: 'none', color: 'var(--color-text-primary)', fontWeight: 600},
  tickLast: {transform: 'translateX(-100%)'},
  track: {position: 'relative', height: 32},
  gridline: (at: number) => ({
    position: 'absolute',
    insetInlineStart: \`\${at}%\`,
    insetBlock: -4,
    width: 1,
    backgroundColor: 'var(--hk-grid)',
  }),
  stop: (from: number, width: number) => ({
    position: 'absolute',
    insetInlineStart: \`\${from}%\`,
    width: \`calc(\${width}% - 2px)\`,
    insetBlock: 0,
    padding: 0,
    overflow: 'hidden',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--hk-block)',
    color: 'var(--hk-on-block)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  }),
  stopNow: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  stopLate: {
    backgroundColor: 'var(--hk-late-soft)',
    color: 'var(--hk-late)',
    boxShadow: 'inset 0 0 0 1.5px var(--hk-late)',
  },
  stopOn: {
    boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-accent)',
    zIndex: 1,
  },
  free: (at: number) => ({
    position: 'absolute',
    insetInlineStart: \`calc(\${at}% + 8px)\`,
    insetBlockStart: 7,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  }),

  // ---- one room ----
  panel: {paddingInline: {default: 24, [NARROW]: 4}, paddingBlock: {default: 22, [NARROW]: 4}},
  panelTop: {display: 'flex', alignItems: 'flex-start', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  roomTitle: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.02em'},
  facts: {
    margin: 0,
    marginBlockStart: 14,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  fact: {
    display: 'grid',
    gridTemplateColumns: '84px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 9,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  factWord: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, overflowWrap: 'anywhere'},
  steps: {display: 'flex', flexDirection: 'column', gap: 10, marginBlockStart: 16},
  checks: {display: 'flex', flexDirection: 'column', gap: 6, marginBlockStart: 4},
  buttons: {display: 'flex', flexWrap: 'wrap', gap: 8},

  // ---- arrivals ----
  list: {margin: 0, padding: 0, listStyle: 'none'},
  arrivalsTitle: {fontSize: 16, lineHeight: '22px', marginBlockEnd: 2},
  arrivals: {marginBlockStart: {default: 28, ':first-child': 0}},
  arrival: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'baseline',
    width: '100%',
    paddingBlock: 9,
    paddingInline: 0,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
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
    outlineOffset: 2,
  },
  arrivalEnd: {textAlign: 'end', whiteSpace: 'nowrap'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M6 20.500V9M6 17.500h16v3M22 17.500v-2.800a2.500 2.500 0 0 0-2.500-2.500H12v5.300"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.900"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="14" r="1.700" fill="var(--color-on-accent)" />
    </svg>
  );
}

function StateGlyph({state}: {state: State}) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      role="img"
      aria-label={WORDS[state]}
      style={{flexShrink: 0}}>
      {state === 'ready' && (
        <>
          <circle cx="7" cy="7" r="6.500" fill="var(--color-accent)" />
          <path
            d="m4.300 7.200 1.900 1.900 3.500-3.900"
            fill="none"
            stroke="var(--color-on-accent)"
            strokeWidth="1.500"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {state === 'check' && (
        <>
          <circle
            cx="7"
            cy="7"
            r="5.700"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.500"
          />
          <circle cx="7" cy="7" r="2.500" fill="var(--color-accent)" />
        </>
      )}
      {state === 'cleaning' && (
        <>
          <circle
            cx="7"
            cy="7"
            r="5.700"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.500"
          />
          <path d="M7 1.300a5.700 5.700 0 0 1 0 11.400z" fill="var(--color-accent)" />
        </>
      )}
      {state === 'dirty' && (
        <circle cx="7" cy="7" r="5.700" fill="none" stroke="currentColor" strokeWidth="1.500" />
      )}
      {state === 'guest' && (
        <path
          d="M7 6.500a2.400 2.400 0 1 0 0-4.800 2.400 2.400 0 0 0 0 4.800zM2.300 12.500c.400-2.500 2.300-3.800 4.700-3.800s4.300 1.300 4.700 3.800z"
          fill="currentColor"
        />
      )}
      {state === 'broken' && (
        <path
          d="M3 3l8 8M11 3l-8 8"
          stroke="currentColor"
          strokeWidth="1.700"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

interface RoomTileProps {
  item: Room;
  outlook: Outlook;
  isOn: boolean;
  isDim: boolean;
  onOpen: () => void;
}

function RoomTile({item, outlook, isOn, isDim, onOpen}: RoomTileProps) {
  const isQuiet = item.state === 'guest' || item.state === 'broken';
  const word = outlook.isTrouble
    ? outlook.ready === null
      ? 'Nobody yet'
      : \`\${wait(outlook.late)} late\`
    : (item.state === 'cleaning' || item.state === 'dirty') && outlook.person
      ? \`\${outlook.person}\${item.state === 'cleaning' ? ' is there' : ''}\`
      : WORDS[item.state];
  return (
    <button
      type="button"
      aria-pressed={isOn}
      aria-label={\`Room \${item.number}, \${WORDS[item.state].toLowerCase()}\${item.arrives ? \`, guest at \${clock(item.arrives)}\` : ''}\${outlook.isTrouble ? \`, \${word}\` : ''}\`}
      onClick={onOpen}
      {...stylex.props(
        s.room,
        item.state === 'ready' && s.roomReady,
        isQuiet && s.roomQuiet,
        outlook.isTrouble && s.roomLate,
        isOn && s.roomOn,
        isDim && s.roomDim,
      )}>
      <span {...stylex.props(s.roomTop)}>
        <span {...stylex.props(s.strong)}>{item.number}</span>
        <StateGlyph state={item.state} />
      </span>
      <span {...stylex.props(s.roomTime, outlook.isTrouble && s.late)}>
        {item.arrives ? clock(item.arrives) : '\\u00a0'}
      </span>
      <span {...stylex.props(s.roomWord, outlook.isTrouble && s.late)}>{word}</span>
    </button>
  );
}

// ============= PAGE =============

type View = 'all' | 'dirty' | 'check' | 'ready';

const TICKS = [760, 780, 840, 900, 960];
const across = (minutes: number) => ((minutes - NOW) / (END - NOW)) * 100;

export default function HotelHousekeepingTurnover() {
  const isWide = !useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [rooms, setRooms] = useState(START);
  const [lists, setLists] = useState(START_LISTS);
  const [ticked, setTicked] = useState<Record<number, string[]>>({
    405: ['Bed and pillows', 'Bathroom'],
  });
  const [openRoom, setOpenRoom] = useState<number | null>(409);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [view, setView] = useState<View>('all');

  const outlook = Object.fromEntries(
    rooms.map(item => [item.number, outlookOf(item, rooms, lists)]),
  );
  const troubled = rooms.filter(item => outlook[item.number].isTrouble);
  const nobody = troubled.filter(item => outlook[item.number].ready === null);
  const late = troubled.length - nobody.length;
  const inView = (item: Room, id: View) =>
    id === 'all' ||
    (id === 'dirty' ? item.state === 'dirty' || item.state === 'cleaning' : item.state === id);
  const count = (id: View) => rooms.filter(item => inView(item, id)).length;
  const selected = rooms.find(item => item.number === openRoom) ?? null;

  const open = (number: number | null) => {
    setOpenRoom(number);
    setIsSheetOpen(number !== null);
  };
  const change = (number: number, part: Partial<Room>) =>
    setRooms(all => all.map(item => (item.number === number ? {...item, ...part} : item)));
  const without = (all: Lists, number: number): Lists => ({
    Rosa: all.Rosa.filter(each => each !== number),
    Milan: all.Milan.filter(each => each !== number),
    Thi: all.Thi.filter(each => each !== number),
    Adaeze: all.Adaeze.filter(each => each !== number),
  });
  const give = (number: number, person: Person | null) =>
    setLists(all =>
      person === null
        ? without(all, number)
        : {...without(all, number), [person]: [...without(all, number)[person], number]},
    );
  /** The room being cleaned stays first, and this one follows it. */
  const moveUp = (number: number, person: Person) =>
    setLists(all => {
      const rest = all[person].filter(each => each !== number);
      const busy = rest.filter(
        each => rooms.find(item => item.number === each)!.state === 'cleaning',
      );
      return {...all, [person]: [...busy, number, ...rest.filter(each => !busy.includes(each))]};
    });

  const title =
    troubled.length === 0
      ? 'Every guest gets their room on time'
      : [
          late > 0 && \`\${late} \${late === 1 ? 'room' : 'rooms'} will be late\`,
          nobody.length > 0 &&
            \`\${nobody.length} \${nobody.length === 1 ? 'has' : 'have'} no cleaner\`,
        ]
          .filter(Boolean)
          .join(', ');
  const left = rooms.filter(item => ['dirty', 'cleaning', 'check'].includes(item.state));

  const steps = (item: Room) => {
    const view = outlook[item.number];
    const person = view.person;
    const isFirst =
      person !== null &&
      planOf(lists[person], rooms).filter(
        stop => rooms.find(each => each.number === stop.number)!.state === 'dirty',
      )[0]?.number === item.number;
    if (item.state === 'dirty') {
      const isBusy =
        person !== null &&
        lists[person].some(
          number => rooms.find(each => each.number === number)!.state === 'cleaning',
        );
      return (
        <>
          <Selector
            label="Cleaned by"
            value={person ?? 'nobody'}
            onChange={(value: string) =>
              give(item.number, value === 'nobody' ? null : (value as Person))
            }
            options={[
              {value: 'nobody', label: 'Nobody yet'},
              ...PEOPLE.map(name => ({value: name as string, label: name as string})),
            ]}
          />
          {person && (
            <div {...stylex.props(s.buttons)}>
              {!isFirst && (
                <Button
                  label={\`Make it \${person}’s next room\`}
                  variant="primary"
                  icon={<Icon icon={ArrowUpIcon} size="sm" />}
                  onClick={() => moveUp(item.number, person)}
                />
              )}
              {!isBusy && (
                <Button
                  label="Start cleaning"
                  variant={isFirst ? 'primary' : 'secondary'}
                  onClick={() => {
                    moveUp(item.number, person);
                    change(item.number, {state: 'cleaning'});
                  }}
                />
              )}
              {isFirst && isBusy && <span {...stylex.props(s.note)}>{person} goes here next.</span>}
            </div>
          )}
        </>
      );
    }
    if (item.state === 'cleaning') {
      return (
        <div {...stylex.props(s.buttons)}>
          <Button
            label="Cleaning is done"
            variant="primary"
            onClick={() => {
              give(item.number, null);
              change(item.number, {state: 'check', left: 0});
            }}
          />
        </div>
      );
    }
    if (item.state === 'check') {
      const done = ticked[item.number] ?? [];
      return (
        <>
          <span {...stylex.props(s.strong)} style={{fontSize: 14, lineHeight: '20px'}}>
            Check before giving it out
          </span>
          <div {...stylex.props(s.checks)}>
            {CHECKS.map(word => (
              <CheckboxInput
                key={word}
                label={word}
                value={done.includes(word)}
                onChange={isOn =>
                  setTicked(all => ({
                    ...all,
                    [item.number]: isOn ? [...done, word] : done.filter(each => each !== word),
                  }))
                }
              />
            ))}
          </div>
          <div {...stylex.props(s.buttons)}>
            <Button
              label="Room is ready"
              variant="primary"
              isDisabled={done.length < CHECKS.length}
              onClick={() => change(item.number, {state: 'ready'})}
            />
            <Button
              label="Clean again"
              variant="ghost"
              onClick={() => {
                change(item.number, {state: 'dirty', left: 15});
                setTicked(all => ({...all, [item.number]: []}));
              }}
            />
          </div>
        </>
      );
    }
    return (
      <div {...stylex.props(s.buttons)}>
        <Button
          label={
            item.state === 'ready'
              ? 'Not ready after all'
              : item.state === 'guest'
                ? 'Guest has left'
                : 'It’s fixed'
          }
          variant="secondary"
          onClick={() => {
            if (item.state === 'ready') {
              setTicked(all => ({...all, [item.number]: []}));
              change(item.number, {state: 'check'});
            } else change(item.number, {state: 'dirty', left: TAKES[item.kind], note: undefined});
          }}
        />
      </div>
    );
  };

  const roomPanel = selected && (
    <section aria-label={\`Room \${selected.number}\`}>
      <div {...stylex.props(s.panelTop)}>
        <div {...stylex.props(s.grow)}>
          <Heading level={2} xstyle={s.roomTitle}>
            Room {selected.number}
          </Heading>
          <p {...stylex.props(s.para)}>
            {selected.kind}. {WORDS[selected.state]}
            {selected.state === 'cleaning' && outlook[selected.number].person
              ? \` by \${outlook[selected.number].person}\`
              : ''}
            .
          </p>
        </div>
        {isWide && (
          <IconButton
            label="Close room"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={() => open(null)}
          />
        )}
      </div>
      <dl aria-live="polite" {...stylex.props(s.facts)}>
        {selected.arrives !== undefined && (
          <div {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factWord)}>Next guest</dt>
            <dd {...stylex.props(s.factValue)}>
              {selected.guest} at {clock(selected.arrives)}
            </dd>
          </div>
        )}
        {left.includes(selected) && (
          <div {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factWord)}>Ready by</dt>
            <dd {...stylex.props(s.factValue, outlook[selected.number].isTrouble && s.late)}>
              {outlook[selected.number].ready === null
                ? 'Nobody is cleaning it yet'
                : clock(outlook[selected.number].ready!)}
              {outlook[selected.number].late > 0 &&
                \`, guest waits \${wait(outlook[selected.number].late)}\`}
            </dd>
          </div>
        )}
        {selected.note && (
          <div {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factWord)}>Note</dt>
            <dd {...stylex.props(s.factValue)}>{selected.note}</dd>
          </div>
        )}
      </dl>
      <div {...stylex.props(s.steps)}>{steps(selected)}</div>
    </section>
  );

  const arrivals = [...rooms]
    .filter(item => item.arrives !== undefined)
    .sort((a, b) => a.arrives! - b.arrives! || a.number - b.number);
  const arrivalList = (
    <section {...stylex.props(s.arrivals)}>
      <Heading level={2} xstyle={s.arrivalsTitle}>
        Arrivals
      </Heading>
      <ul {...stylex.props(s.list)}>
        {arrivals.map(item => {
          const view = outlook[item.number];
          return (
            <li key={item.number}>
              <button type="button" onClick={() => open(item.number)} {...stylex.props(s.arrival)}>
                <span>{clock(item.arrives!)}</span>
                <span>
                  {item.guest}
                  <span {...stylex.props(s.note)}>Room {item.number}</span>
                </span>
                <span {...stylex.props(s.note, s.arrivalEnd, view.isTrouble && s.late)}>
                  {item.state === 'ready'
                    ? 'Ready'
                    : view.ready === null
                      ? 'Nobody yet'
                      : view.late > 0
                        ? \`\${wait(view.late)} late\`
                        : \`Ready \${clock(view.ready)}\`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );

  const main = (
    <div {...stylex.props(s.main)}>
      <Heading level={2} xstyle={s.title}>
        {title}
      </Heading>
      <p aria-live="polite" {...stylex.props(s.para)}>
        {left.length} rooms to finish. {rooms.filter(item => item.state === 'ready').length} are
        ready for guests.
      </p>
      {[4, 3, 2].map(floor => {
        const here = rooms.filter(item => Math.floor(item.number / 100) === floor);
        const tile = (item: Room) => (
          <RoomTile
            key={item.number}
            item={item}
            outlook={outlook[item.number]}
            isOn={item.number === openRoom && (isWide || isSheetOpen)}
            isDim={!inView(item, view)}
            onOpen={() => open(item.number)}
          />
        );
        const more = here.filter(item =>
          ['dirty', 'cleaning', 'check'].includes(item.state),
        ).length;
        return (
          <section key={floor} aria-label={\`Floor \${floor}\`} {...stylex.props(s.floor)}>
            <div {...stylex.props(s.floorWord)}>
              <span {...stylex.props(s.strong)}>Floor {floor}</span>
              <span {...stylex.props(s.note)}>{more === 0 ? 'Finished' : \`\${more} to do\`}</span>
            </div>
            <div>
              <div {...stylex.props(s.side)}>
                {here.filter(item => item.number % 2 === 1).map(tile)}
              </div>
              <div aria-hidden="true" {...stylex.props(s.hall)} />
              <div {...stylex.props(s.side)}>
                {here.filter(item => item.number % 2 === 0).map(tile)}
              </div>
            </div>
          </section>
        );
      })}

      <section {...stylex.props(s.afternoon)}>
        <div {...stylex.props(s.lane)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            Cleaners
          </Heading>
          <div {...stylex.props(s.axis)}>
            {TICKS.map((minutes, i) => (
              <span
                key={minutes}
                {...stylex.props(
                  s.tick(across(minutes)),
                  i === 0 && s.tickFirst,
                  i === TICKS.length - 1 && s.tickLast,
                )}>
                {i === 1 && isPhone ? '' : i === 0 ? \`Now, \${clock(minutes)}\` : clock(minutes)}
              </span>
            ))}
          </div>
        </div>
        {PEOPLE.map(person => {
          const plan = planOf(lists[person], rooms);
          const free = plan.length === 0 ? NOW : plan[plan.length - 1].to;
          return (
            <div key={person} {...stylex.props(s.lane)}>
              <span {...stylex.props(s.strong)} style={{fontSize: 14, lineHeight: '20px'}}>
                {person}
              </span>
              <div {...stylex.props(s.track)}>
                {TICKS.map(minutes => (
                  <span
                    key={minutes}
                    aria-hidden="true"
                    {...stylex.props(s.gridline(across(minutes)))}
                  />
                ))}
                {plan.map(stop => {
                  const item = rooms.find(each => each.number === stop.number)!;
                  const from = Math.min(across(stop.from), 100);
                  const width = Math.max(0, Math.min(across(stop.to), 100) - from);
                  return (
                    <button
                      key={stop.number}
                      type="button"
                      aria-label={\`\${person}, room \${stop.number}, until \${clock(stop.to)}\`}
                      onClick={() => open(stop.number)}
                      {...stylex.props(
                        s.stop(from, width),
                        item.state === 'cleaning' && s.stopNow,
                        outlook[stop.number].isTrouble && s.stopLate,
                        stop.number === openRoom && (isWide || isSheetOpen) && s.stopOn,
                      )}>
                      {width > (isPhone ? 6.5 : 4) ? stop.number : ''}
                    </button>
                  );
                })}
                {across(free) < 82 && (
                  <span {...stylex.props(s.free(across(free)))}>
                    {free === NOW ? 'Free now' : isPhone ? '' : \`Free at \${clock(free)}\`}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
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
                  Rooms
                </Heading>
                <span {...stylex.props(s.brandNote)}>
                  Harbor House{!isPhone && ', Friday, July 10'}
                </span>
              </div>
              <SegmentedControl
                label="Show"
                value={view}
                onChange={value => setView(value as View)}>
                <SegmentedControlItem value="all" label="All" />
                <SegmentedControlItem
                  value="dirty"
                  label={\`\${isPhone ? 'Clean' : 'To clean'} \${count('dirty')}\`}
                />
                <SegmentedControlItem
                  value="check"
                  label={\`\${isPhone ? 'Check' : 'To check'} \${count('check')}\`}
                />
                <SegmentedControlItem value="ready" label={\`Ready \${count('ready')}\`} />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Rooms">
            {main}
            {!isWide && (
              <div style={{paddingInline: isPhone ? 12 : 28, paddingBlockEnd: 24}}>
                <div {...stylex.props(s.panel)}>{arrivalList}</div>
              </div>
            )}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={360} padding={0} label="Room and arrivals">
              <div {...stylex.props(s.panel)}>
                {roomPanel}
                {arrivalList}
              </div>
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isWide && (
        <BottomSheet
          isOpen={isSheetOpen && selected !== null}
          onOpenChange={setIsSheetOpen}
          label={selected ? \`Room \${selected.number}\` : 'Room'}
          padding={4}>
          {roomPanel}
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};