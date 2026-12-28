var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Restaurant Shift Swap Console: staff asking to give away a shift, and whether
 * the person taking it is allowed to work it.
 *
 * Frame: LayoutHeader (mark, week, waiting and decided) | LayoutPanel start 300:
 * requests | LayoutContent: one request as a sentence with its decision, then a
 * week grid shared by three things, so a day is always the same column: how many
 * people each station has against how many it needs, and the week of both people
 * with the shift moving between them. Rules and other takers sit below.
 *
 * Four rules are worked out from the schedule: same time, rest of 10 hours
 * between days, the card a station needs, and 40 hours. The first three block
 * approval. Overtime only warns and says what it costs. Picking somebody else
 * reruns all four. Approving moves the shift for good, and can be undone.
 *
 * Responsive contract:
 * - >=1040px: requests and request side by side.
 * - <1040px: requests fill the page and one opens in an end Drawer.
 * - <=640px: names sit above their week and shifts drop their hours.
 *
 * Container policy: hairline rows and one grid, no cards. Shifts are the boxes.
 *
 * Color policy: tokens plus one olive for work. Red means not allowed or nobody
 * there, amber means it costs more, both in words too.
 *
 * Fixture policy: the week of July 6, fixed. Hours are always added up.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {XIcon} from 'lucide-react';

// ============= THE WEEK =============

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TODAY = 1;
const LIMIT = 40;
const REST = 10;

type Station = 'host' | 'floor' | 'bar' | 'kitchen';
const STATIONS: {id: Station; name: string; needs: number[]}[] = [
  {id: 'host', name: 'Door', needs: [1, 1, 1, 1, 1, 1, 1]},
  {id: 'floor', name: 'Floor', needs: [3, 3, 3, 3, 4, 4, 3]},
  {id: 'bar', name: 'Bar', needs: [1, 1, 1, 1, 2, 2, 1]},
  {id: 'kitchen', name: 'Kitchen', needs: [2, 2, 2, 2, 3, 3, 2]},
];

type Slot = 'L' | 'D' | 'C';
const SLOTS: Record<Slot, {name: string; from: number; to: number; words: string}> = {
  L: {name: 'Lunch', from: 10.5, to: 16, words: '10:30–4'},
  D: {name: 'Dinner', from: 16, to: 23, words: '4–11'},
  C: {name: 'Late', from: 17, to: 25.5, words: '5–1:30'},
};

interface Person {
  id: string;
  name: string;
  /** Dollars an hour. */
  pay: number;
  /** Stations they know. */
  knows: Station[];
  station: Station;
  /** One letter a day, Monday first. */
  week: string;
  /** Why they can't pour drinks. */
  noCard?: string;
}

const PEOPLE: Person[] = [
  {id: 'priya', name: 'Priya', pay: 19, station: 'floor', knows: ['floor'], week: 'DD-DDD-'},
  {
    id: 'tess',
    name: 'Tess',
    pay: 18,
    station: 'floor',
    knows: ['floor', 'host', 'bar'],
    week: 'LLL-L-L',
    noCard: 'Tess’s alcohol card ran out on June 30',
  },
  {id: 'marcus', name: 'Marcus', pay: 18, station: 'floor', knows: ['floor'], week: 'D-D-DDD'},
  {id: 'june', name: 'June', pay: 17, station: 'floor', knows: ['floor', 'host'], week: '-DDL-L-'},
  {id: 'dana', name: 'Dana', pay: 21, station: 'floor', knows: ['floor', 'bar'], week: '---DDDD'},
  {id: 'cole', name: 'Cole', pay: 24, station: 'bar', knows: ['bar', 'floor'], week: 'C-CCCC-'},
  {id: 'ren', name: 'Ren', pay: 23, station: 'bar', knows: ['bar'], week: '-C--CCC'},
  {id: 'nia', name: 'Nia', pay: 17, station: 'host', knows: ['host'], week: 'DD--DD-'},
  {
    id: 'jordan',
    name: 'Jordan',
    pay: 17,
    station: 'host',
    knows: ['host', 'floor'],
    week: '--DD--D',
  },
  {id: 'gabe', name: 'Gabe', pay: 22, station: 'kitchen', knows: ['kitchen'], week: 'LLLLL--'},
  {id: 'sofia', name: 'Sofia', pay: 25, station: 'kitchen', knows: ['kitchen'], week: 'DD--DDD'},
  {id: 'alvaro', name: 'Alvaro', pay: 23, station: 'kitchen', knows: ['kitchen'], week: '--DDDDL'},
];

interface Shift {
  id: string;
  day: number;
  slot: Slot;
  station: Station;
  who: string | null;
}

const OPEN_SHIFT = 'open-5';

const START: Shift[] = [
  ...PEOPLE.flatMap(person =>
    [...person.week].flatMap((letter, day) =>
      letter === '-'
        ? []
        : [
            {
              id: \`\${person.id}-\${day}\`,
              day,
              slot: letter as Slot,
              station: person.station,
              who: person.id,
            },
          ],
    ),
  ),
  {id: OPEN_SHIFT, day: 5, slot: 'L', station: 'kitchen', who: null},
];

/** “Friday dinner” or “Friday’s late shift”. */
const callIt = (shift: Shift) =>
  shift.slot === 'C'
    ? \`\${DAY_NAMES[shift.day]}’s late shift\`
    : \`\${DAY_NAMES[shift.day]} \${SLOTS[shift.slot].name.toLowerCase()}\`;
const personOf = (id: string) => PEOPLE.find(person => person.id === id)!;
const lengthOf = (shift: Shift) => SLOTS[shift.slot].to - SLOTS[shift.slot].from;
const hoursOf = (id: string, shifts: Shift[]) =>
  shifts.filter(shift => shift.who === id).reduce((sum, shift) => sum + lengthOf(shift), 0);

// ============= REQUESTS =============

interface Request {
  id: string;
  shift: string;
  from: string | null;
  to: string | null;
  why: string;
  asked: string;
}

const REQUESTS: Request[] = [
  {
    id: 'cole',
    shift: 'cole-2',
    from: 'cole',
    to: 'dana',
    why: 'My daughter’s school play got moved to that evening.',
    asked: 'Sunday',
  },
  {
    id: 'marcus',
    shift: 'marcus-5',
    from: 'marcus',
    to: null,
    why: 'My brother is getting married. Sorry, I should have said sooner.',
    asked: 'Today',
  },
  {
    id: 'ren',
    shift: 'ren-6',
    from: 'ren',
    to: 'tess',
    why: 'Early flight on Monday.',
    asked: 'Yesterday',
  },
  {
    id: 'open',
    shift: OPEN_SHIFT,
    from: null,
    to: null,
    why: 'Nobody has been on this shift since the schedule went out.',
    asked: 'Friday',
  },
  {
    id: 'sofia',
    shift: 'sofia-6',
    from: 'sofia',
    to: 'alvaro',
    why: 'Alvaro wants the hours and I’d like the evening off.',
    asked: 'Yesterday',
  },
  {
    id: 'priya',
    shift: 'priya-4',
    from: 'priya',
    to: 'june',
    why: 'Dentist in the afternoon, I won’t be good company after that.',
    asked: 'Sunday',
  },
];

// ============= RULES =============

interface Rule {
  id: string;
  tone: 'good' | 'cost' | 'bad';
  words: string;
}

const hourWords = (hours: number) => \`\${Number(hours.toFixed(1))} hr\`;

/** Checks one person against one shift, given everybody's week. */
function rulesFor(id: string, shift: Shift, shifts: Shift[]): Rule[] {
  const person = personOf(id);
  const mine = shifts.filter(each => each.who === id && each.id !== shift.id);
  const {from, to} = SLOTS[shift.slot];
  const start = shift.day * 24 + from;
  const end = shift.day * 24 + to;
  const clash = mine.find(
    each => each.day === shift.day && SLOTS[each.slot].from < to && SLOTS[each.slot].to > from,
  );
  const rests = mine
    .filter(each => Math.abs(each.day - shift.day) === 1)
    .map(each => ({
      each,
      gap:
        each.day > shift.day
          ? each.day * 24 + SLOTS[each.slot].from - end
          : start - (each.day * 24 + SLOTS[each.slot].to),
    }))
    .sort((a, b) => a.gap - b.gap);
  const tight = rests[0];
  const hours =
    hoursOf(
      id,
      shifts.filter(each => each.id !== shift.id),
    ) + lengthOf(shift);
  const over = hours - LIMIT;
  const rules: Rule[] = [
    clash
      ? {
          id: 'clash',
          tone: 'bad',
          words: \`\${person.name} already works \${SLOTS[clash.slot].name.toLowerCase()} on \${DAY_NAMES[clash.day]}\`,
        }
      : {id: 'clash', tone: 'good', words: \`\${person.name} is free at that time\`},
    tight && tight.gap < REST
      ? {
          id: 'rest',
          tone: 'bad',
          words: \`Only \${hourWords(tight.gap)} of rest \${tight.each.day > shift.day ? 'before' : 'after'} \${DAY_NAMES[tight.each.day]}, needs \${REST}\`,
        }
      : {
          id: 'rest',
          tone: 'good',
          words: tight
            ? \`\${hourWords(tight.gap)} of rest around the shift\`
            : 'Day off before and after',
        },
  ];
  if (shift.station === 'bar')
    rules.push(
      person.noCard
        ? {id: 'card', tone: 'bad', words: person.noCard}
        : {id: 'card', tone: 'good', words: \`\${person.name}’s alcohol card is valid\`},
    );
  rules.push(
    over > 0
      ? {
          id: 'hours',
          tone: 'cost',
          words: \`\${hourWords(over)} over \${LIMIT}, costs $\${Math.round(over * person.pay * 0.5)} extra\`,
        }
      : {id: 'hours', tone: 'good', words: \`\${hourWords(hours)} this week, under \${LIMIT}\`},
  );
  return rules;
}

const worst = (rules: Rule[]): Rule =>
  rules.find(rule => rule.tone === 'bad') ??
  rules.find(rule => rule.tone === 'cost') ??
  rules[rules.length - 1];

type Decision = {result: 'approved' | 'declined'; to: string | null};

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#4F5E14, #C3D37A)',
  '--color-text-accent': 'light-dark(#4F5E14, #C3D37A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1E2503)',
  '--color-accent-muted': 'light-dark(#F1F4E2, #292E17)',
  '--color-background-body': 'light-dark(#FFFFFF, #131410)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131410)',
  '--color-text-secondary': 'light-dark(#5F6256, #AAAD9F)',
  '--ss-bad': 'light-dark(#BB2D22, #FF978B)',
  '--ss-bad-soft': 'light-dark(#FCEDEA, #3D1D19)',
  '--ss-cost': 'light-dark(#945300, #EDB366)',
  '--ss-shift': 'light-dark(#E3E9C6, #3A4220)',
  '--ss-on-shift': 'light-dark(#2D360A, #E6EEC4)',
  '--ss-line': 'light-dark(#E8E9E3, #2A2C25)',
  '--ss-pip': 'light-dark(#8C9A4E, #97A65A)',
  '--ss-today': 'light-dark(#F8F9F3, #191B15)',
} as CSSProperties;

const NARROW = '@media (max-width: 1039px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const WEEK = '104px repeat(7, minmax(0, 1fr)) 128px';
const WEEK_PHONE = 'repeat(7, minmax(0, 1fr))';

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
    display: {default: 'inline', [PHONE]: 'none'},
  },

  // ---- requests ----
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr)',
    columnGap: 14,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 13,
    paddingInline: {default: 20, [PHONE]: 16},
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
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      [HOVER]: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    },
  },
  date: {
    display: 'grid',
    justifyItems: 'center',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    fontSize: 18,
    lineHeight: '25px',
    fontWeight: 600,
  },
  dateDay: {
    justifySelf: 'stretch',
    textAlign: 'center',
    backgroundColor: 'var(--ss-shift)',
    color: 'var(--ss-on-shift)',
    fontSize: 12,
    lineHeight: '18px',
  },
  strong: {fontWeight: 600},
  note: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  bad: {color: 'var(--ss-bad)'},
  cost: {color: 'var(--ss-cost)'},
  empty: {paddingBlock: 56, paddingInline: 24},

  // ---- one request ----
  detail: {
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: {default: 24, [PHONE]: 16},
    maxWidth: 1160,
    boxSizing: 'border-box',
  },
  top: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 24, rowGap: 14},
  topWords: {flexGrow: 1, flexBasis: {default: 360, [PHONE]: 240}, minWidth: 0},
  title: {
    fontSize: {default: 26, [PHONE]: 21},
    lineHeight: {default: '34px', [PHONE]: '27px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  para: {
    margin: 0,
    marginBlockStart: 3,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  buttons: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    lineHeight: '20px',
  },
  buttonsRow: {marginBlockStart: 14},

  // ---- week grid ----
  week: {marginBlockStart: 22},
  line: {
    display: 'grid',
    gridTemplateColumns: {default: WEEK, [PHONE]: WEEK_PHONE},
    alignItems: 'stretch',
  },
  lineRule: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  head: {
    textAlign: 'center',
    paddingBlock: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  today: {backgroundColor: 'var(--ss-today)'},
  todayWord: {color: 'var(--color-text-primary)', fontWeight: 600},
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    lineHeight: '20px',
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    justifyContent: 'space-between',
    paddingBlockStart: {default: 0, [PHONE]: 6},
  },
  role: {
    display: {default: 'block', [PHONE]: 'inline'},
    marginInlineStart: {default: 0, [PHONE]: 6},
  },
  wideOnly: {display: {default: 'block', [PHONE]: 'none'}},
  phoneOnly: {display: {default: 'none', [PHONE]: 'block'}},
  cell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: {default: 4, [PHONE]: 3},
    height: 32,
    boxSizing: 'border-box',
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--ss-line)',
  },
  cellOn: {backgroundColor: 'var(--color-accent-muted)'},
  pip: {
    width: {default: 10, [PHONE]: 8},
    height: {default: 10, [PHONE]: 8},
    borderRadius: 3,
    boxSizing: 'border-box',
    backgroundColor: 'var(--ss-pip)',
  },
  pipGone: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--ss-bad)',
  },
  stationEnd: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    justifyContent: 'flex-end',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  day: {
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    padding: {default: 4, [PHONE]: 2},
    minHeight: 62,
    boxSizing: 'border-box',
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--ss-line)',
  },
  shift: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    flexGrow: 1,
    minHeight: 40,
    paddingInline: {default: 7, [PHONE]: 3},
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--ss-shift)',
    color: 'var(--ss-on-shift)',
    fontSize: {default: 13, [PHONE]: 12},
    lineHeight: '17px',
    fontWeight: 600,
    overflow: 'hidden',
    textAlign: {default: 'start', [PHONE]: 'center'},
  },
  shiftHours: {
    display: {default: 'block', [PHONE]: 'none'},
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 400,
    whiteSpace: 'nowrap',
  },
  shiftLeaving: {
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    textDecorationLine: 'line-through',
  },
  shiftComing: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  shiftBad: {
    backgroundColor: 'var(--ss-bad-soft)',
    color: 'var(--ss-bad)',
    boxShadow: 'inset 0 0 0 1.5px var(--ss-bad)',
  },
  hours: {
    display: {default: 'flex', [PHONE]: 'none'},
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 5,
    paddingInlineStart: 14,
    textAlign: 'end',
    fontSize: 14,
    lineHeight: '18px',
  },
  hoursBar: {position: 'relative', height: 6, borderRadius: 3, backgroundColor: 'var(--ss-line)'},
  hoursFill: (width: number) => ({
    position: 'absolute',
    insetInlineStart: 0,
    insetBlock: 0,
    width: \`\${width}%\`,
    borderRadius: 3,
    backgroundColor: 'var(--ss-pip)',
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  }),
  hoursOver: {backgroundColor: 'var(--ss-cost)'},
  hoursLimit: {
    position: 'absolute',
    insetInlineStart: '80%',
    insetBlock: -3,
    width: 2,
    backgroundColor: 'var(--color-text-primary)',
  },

  // ---- rules and people ----
  below: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 48,
    rowGap: 24,
    marginBlockStart: 26,
  },
  sectionTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 4},
  rule: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 40,
    paddingBlock: 6,
    boxSizing: 'border-box',
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  other: {
    display: 'grid',
    gridTemplateColumns: '18px 64px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    width: 'calc(100% + 10px)',
    minHeight: 40,
    paddingBlock: 6,
    paddingInline: 10,
    marginInlineStart: -10,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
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
  },
  otherOn: {
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      [HOVER]: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    },
  },
  quiet: {color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M7 11h12.500M16 7l4 4-4 4"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 18.500H8.500M12 14.500l-4 4 4 4"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.6"
      />
    </svg>
  );
}

function ToneGlyph({tone}: {tone: Rule['tone']}) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      role="img"
      aria-label={tone === 'good' ? 'Allowed' : tone === 'cost' ? 'Costs more' : 'Not allowed'}>
      {tone === 'good' && (
        <>
          <circle cx="9" cy="9" r="8" fill="var(--color-accent)" />
          <path
            d="m5.600 9.200 2.400 2.400 4.500-5"
            fill="none"
            stroke="var(--color-on-accent)"
            strokeWidth="1.800"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {tone === 'cost' && (
        <>
          <path
            d="M9 1.800 17 16H1z"
            fill="none"
            stroke="var(--ss-cost)"
            strokeWidth="1.600"
            strokeLinejoin="round"
          />
          <path
            d="M9 7v3.800M9 13.200v.1"
            stroke="var(--ss-cost)"
            strokeWidth="1.700"
            strokeLinecap="round"
          />
        </>
      )}
      {tone === 'bad' && (
        <>
          <circle cx="9" cy="9" r="8" fill="var(--ss-bad)" />
          <path
            d="m6 6 6 6M12 6l-6 6"
            stroke="var(--color-background-body)"
            strokeWidth="1.900"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

function PersonWeek({
  id,
  shifts,
  target,
  role,
  isBlocked,
}: {
  id: string;
  shifts: Shift[];
  target: Shift;
  role: 'giver' | 'taker';
  isBlocked: boolean;
}) {
  const person = personOf(id);
  const others = shifts.filter(shift => shift.who === id && shift.id !== target.id);
  const base = others.reduce((sum, shift) => sum + lengthOf(shift), 0);
  const after = role === 'taker' ? base + lengthOf(target) : base;
  const before = role === 'taker' ? base : base + lengthOf(target);
  const words = (
    <>
      <span {...stylex.props(s.strong, after > LIMIT && s.cost)}>{hourWords(after)}</span>
      <span style={{color: 'var(--color-text-secondary)'}}>, was {Number(before.toFixed(1))}</span>
    </>
  );
  return (
    <div {...stylex.props(s.line, s.lineRule)}>
      <div {...stylex.props(s.label)}>
        <span>
          <span {...stylex.props(s.strong)}>{person.name}</span>
          <span {...stylex.props(s.note, s.role)}>{role === 'giver' ? 'gives' : 'takes'}</span>
        </span>
        <span {...stylex.props(s.phoneOnly)}>{words}</span>
      </div>
      {DAYS.map((name, day) => {
        const mine = others.filter(shift => shift.day === day);
        const isTarget = target.day === day;
        const all = isTarget
          ? [...mine, target].sort((a, b) => SLOTS[a.slot].from - SLOTS[b.slot].from)
          : mine;
        return (
          <div key={name} {...stylex.props(s.day, day === TODAY && s.today)}>
            {all.map(shift => {
              const isMoving = shift.id === target.id;
              const slot = SLOTS[shift.slot];
              return (
                <span
                  key={shift.id}
                  {...stylex.props(
                    s.shift,
                    isMoving && role === 'giver' && s.shiftLeaving,
                    isMoving && role === 'taker' && s.shiftComing,
                    isMoving && role === 'taker' && isBlocked && s.shiftBad,
                  )}>
                  {slot.name}
                  <span {...stylex.props(s.shiftHours)}>{slot.words}</span>
                </span>
              );
            })}
          </div>
        );
      })}
      <div {...stylex.props(s.hours)}>
        <span>{words}</span>
        <span {...stylex.props(s.hoursBar)}>
          <span
            {...stylex.props(
              s.hoursFill(Math.min(100, (after / 50) * 100)),
              after > LIMIT && s.hoursOver,
            )}
          />
          <span {...stylex.props(s.hoursLimit)} />
        </span>
      </div>
    </div>
  );
}

interface RequestPanelProps {
  request: Request;
  shifts: Shift[];
  to: string | null;
  decision?: Decision;
  onPick: (id: string) => void;
  onDecide: (result: Decision['result']) => void;
  onUndo: () => void;
  onClose?: () => void;
}

function headline(request: Request, shift: Shift): string {
  const what = callIt(shift);
  if (request.from === null) return \`Nobody works \${what} in the kitchen\`;
  if (request.to === null) return \`\${personOf(request.from).name} can’t work \${what}\`;
  return \`\${personOf(request.from).name} wants \${personOf(request.to).name} to take \${what}\`;
}

function RequestPanel({
  request,
  shifts,
  to,
  decision,
  onPick,
  onDecide,
  onUndo,
  onClose,
}: RequestPanelProps) {
  const live = shifts.find(shift => shift.id === request.shift)!;
  // Rules read the week as it was before this shift moved.
  const target = {...live, who: request.from};
  const rules = to ? rulesFor(to, target, shifts) : [];
  const isBlocked = rules.some(rule => rule.tone === 'bad');
  const isCostly = rules.some(rule => rule.tone === 'cost');
  const others = PEOPLE.filter(
    person => person.knows.includes(target.station) && person.id !== request.from,
  )
    .map(person => ({person, rule: worst(rulesFor(person.id, target, shifts))}))
    .sort(
      (a, b) =>
        ['good', 'cost', 'bad'].indexOf(a.rule.tone) - ['good', 'cost', 'bad'].indexOf(b.rule.tone),
    );
  // Coverage shows the week as it would be if this were approved now.
  const planned =
    decision || isBlocked
      ? shifts
      : shifts.map(shift => (shift.id === target.id ? {...shift, who: to} : shift));
  const isSwapped = to !== request.to;
  const name = to ? personOf(to).name : '';

  return (
    <article {...stylex.props(s.detail)}>
      <div {...stylex.props(s.top)} style={{flexWrap: 'nowrap'}}>
        <div {...stylex.props(s.topWords)}>
          <Heading level={2} xstyle={s.title}>
            {headline(request, target)}
          </Heading>
          <p {...stylex.props(s.para)}>
            {request.from ? \`“\${request.why}”\` : request.why}{' '}
            {request.from
              ? \`Asked \${request.asked.toLowerCase().replace(/^(sunday|friday)$/, day => \`on \${day[0].toUpperCase()}\${day.slice(1)}\`)}.\`
              : ''}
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

      <div aria-live="polite" {...stylex.props(s.buttons, s.buttonsRow)}>
        {decision ? (
          <>
            <span {...stylex.props(s.strong)}>
              {decision.result === 'declined'
                ? request.from
                  ? \`Declined. \${personOf(request.from).name} keeps the shift.\`
                  : 'Left open.'
                : \`\${personOf(decision.to!).name} works it now.\`}
            </span>
            <Button label="Undo" variant="ghost" onClick={onUndo} />
          </>
        ) : (
          <>
            <Button
              label={
                !to
                  ? 'Pick someone first'
                  : isSwapped || !request.from
                    ? \`Give it to \${name}\`
                    : isCostly
                      ? 'Approve with overtime'
                      : 'Approve'
              }
              variant="primary"
              isDisabled={!to || isBlocked}
              onClick={() => onDecide('approved')}
            />
            <Button
              label={request.from ? 'Decline' : 'Leave it open'}
              variant="secondary"
              onClick={() => onDecide('declined')}
            />
            {isBlocked && <span {...stylex.props(s.bad)}>{name} can’t take it.</span>}
          </>
        )}
      </div>

      <div {...stylex.props(s.week)}>
        <div {...stylex.props(s.line)}>
          <span {...stylex.props(s.wideOnly)} />
          {DAYS.map((day, i) => (
            <span
              key={day}
              {...stylex.props(s.head, i === TODAY && s.today, i === TODAY && s.todayWord)}>
              {day} {6 + i}
            </span>
          ))}
        </div>
        {STATIONS.map(station => {
          const short = station.needs.reduce(
            (sum, need, day) =>
              sum +
              Math.max(
                0,
                need -
                  planned.filter(
                    shift =>
                      shift.station === station.id && shift.day === day && shift.who !== null,
                  ).length,
              ),
            0,
          );
          return (
            <div key={station.id} {...stylex.props(s.line, s.lineRule)}>
              <div {...stylex.props(s.label)}>{station.name}</div>
              {station.needs.map((need, day) => {
                const here = planned.filter(
                  shift => shift.station === station.id && shift.day === day && shift.who !== null,
                ).length;
                const isOn = target.station === station.id && target.day === day;
                return (
                  <div
                    key={DAYS[day]}
                    role="img"
                    aria-label={\`\${station.name}, \${DAY_NAMES[day]}: \${here} of \${need}\`}
                    {...stylex.props(s.cell, day === TODAY && s.today, isOn && s.cellOn)}>
                    {Array.from({length: need}, (_, i) => (
                      <span key={i} {...stylex.props(s.pip, i >= here && s.pipGone)} />
                    ))}
                  </div>
                );
              })}
              <div {...stylex.props(s.stationEnd, short > 0 && s.bad)}>
                {short === 0 ? 'Full' : \`\${short} missing\`}
              </div>
            </div>
          );
        })}
        {request.from && (
          <PersonWeek
            id={request.from}
            shifts={shifts}
            target={target}
            role="giver"
            isBlocked={false}
          />
        )}
        {to && (
          <PersonWeek id={to} shifts={shifts} target={target} role="taker" isBlocked={isBlocked} />
        )}
      </div>

      <div {...stylex.props(s.below)}>
        <section>
          <Heading level={3} xstyle={s.sectionTitle}>
            {to ? \`Can \${name} work it?\` : 'Can someone work it?'}
          </Heading>
          {to ? (
            <ul aria-live="polite" {...stylex.props(s.list)}>
              {rules.map(rule => (
                <li key={rule.id} {...stylex.props(s.rule)}>
                  <ToneGlyph tone={rule.tone} />
                  <span
                    {...stylex.props(rule.tone === 'bad' && s.bad, rule.tone === 'cost' && s.cost)}>
                    {rule.words}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p {...stylex.props(s.para)}>Pick someone to check their week.</p>
          )}
        </section>
        <section>
          <Heading level={3} xstyle={s.sectionTitle}>
            Who can take it
          </Heading>
          {others.map(({person, rule}) => (
            <button
              key={person.id}
              type="button"
              disabled={decision !== undefined}
              aria-pressed={person.id === to}
              onClick={() => onPick(person.id)}
              {...stylex.props(s.other, person.id === to && s.otherOn)}>
              <ToneGlyph tone={rule.tone} />
              <span {...stylex.props(s.strong)}>{person.name}</span>
              <span
                {...stylex.props(
                  rule.tone === 'good' && s.quiet,
                  rule.tone === 'cost' && s.cost,
                  rule.tone === 'bad' && s.bad,
                )}>
                {rule.words}
              </span>
            </button>
          ))}
        </section>
      </div>
    </article>
  );
}

// ============= PAGE =============

export default function RestaurantShiftSwapConsole() {
  const isWide = !useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [shifts, setShifts] = useState(START);
  const [picks, setPicks] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(REQUESTS.map(request => [request.id, request.to])),
  );
  const [decisions, setDecisions] = useState<Record<string, Decision | undefined>>({});
  const [selectedId, setSelectedId] = useState('cole');
  const [view, setView] = useState<'waiting' | 'decided'>('waiting');
  const [isOpen, setIsOpen] = useState(false);

  const waiting = REQUESTS.filter(request => !decisions[request.id]);
  const decided = REQUESTS.filter(request => decisions[request.id]);
  const visible = view === 'waiting' ? waiting : decided;
  const selected = REQUESTS.find(request => request.id === selectedId)!;
  const shiftOf = (request: Request) => shifts.find(shift => shift.id === request.shift)!;
  const move = (id: string, who: string | null) =>
    setShifts(all => all.map(shift => (shift.id === id ? {...shift, who} : shift)));

  const statusOf = (request: Request): {words: string; tone: Rule['tone'] | 'quiet'} => {
    const decision = decisions[request.id];
    if (decision)
      return {
        words:
          decision.result === 'declined'
            ? request.from
              ? 'Declined'
              : 'Left open'
            : \`\${personOf(decision.to!).name} works it\`,
        tone: 'quiet',
      };
    const to = picks[request.id];
    if (!to) return {words: 'Needs someone', tone: 'bad'};
    const rule = worst(rulesFor(to, {...shiftOf(request), who: request.from}, shifts));
    return rule.tone === 'good'
      ? {words: 'Allowed', tone: 'quiet'}
      : {words: rule.tone === 'bad' ? 'Not allowed' : 'Overtime', tone: rule.tone};
  };

  const panel = (
    <RequestPanel
      request={selected}
      shifts={shifts}
      to={picks[selected.id]}
      decision={decisions[selected.id]}
      onPick={id => setPicks(all => ({...all, [selected.id]: id}))}
      onDecide={result => {
        const to = picks[selected.id];
        setDecisions(all => ({...all, [selected.id]: {result, to}}));
        if (result === 'approved') move(selected.shift, to);
      }}
      onUndo={() => {
        setDecisions(all => ({...all, [selected.id]: undefined}));
        move(selected.shift, selected.from);
        setView('waiting');
      }}
      onClose={isWide ? undefined : () => setIsOpen(false)}
    />
  );

  const list =
    visible.length === 0 ? (
      <div {...stylex.props(s.empty)}>
        <EmptyState
          title={view === 'waiting' ? 'No one is waiting' : 'Nothing decided yet'}
          description={
            view === 'waiting'
              ? 'New requests show up here.'
              : 'Approved and declined requests move here.'
          }
        />
      </div>
    ) : (
      <ul {...stylex.props(s.list)}>
        {visible.map(request => {
          const shift = shiftOf(request);
          const status = statusOf(request);
          const isOn = isWide && request.id === selectedId;
          return (
            <li key={request.id}>
              <button
                type="button"
                aria-current={isOn || undefined}
                onClick={() => {
                  setSelectedId(request.id);
                  setIsOpen(true);
                }}
                {...stylex.props(s.row, isOn && s.rowOn)}>
                <span {...stylex.props(s.date)}>
                  <span {...stylex.props(s.dateDay)}>{DAYS[shift.day]}</span>
                  {6 + shift.day}
                </span>
                <span>
                  <span {...stylex.props(s.strong)}>
                    {request.from
                      ? \`\${personOf(request.from).name}\${request.to ? \` to \${personOf(request.to).name}\` : ' can’t work'}\`
                      : 'Open shift'}
                  </span>
                  <span {...stylex.props(s.note)}>
                    {SLOTS[shift.slot].name},{' '}
                    {STATIONS.find(station => station.id === shift.station)!.name.toLowerCase()}
                  </span>
                  <span
                    {...stylex.props(
                      s.note,
                      status.tone === 'bad' && s.bad,
                      status.tone === 'cost' && s.cost,
                    )}>
                    {status.words}
                  </span>
                </span>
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
                  {isPhone ? 'Swaps' : 'Shift swaps'}
                </Heading>
                <span {...stylex.props(s.brandNote)}>Juniper & Vine, July 6 to 12</span>
              </div>
              <SegmentedControl
                label="Show"
                value={view}
                onChange={value => {
                  const next = value as 'waiting' | 'decided';
                  const first = (next === 'waiting' ? waiting : decided)[0];
                  setView(next);
                  if (first) setSelectedId(first.id);
                }}>
                <SegmentedControlItem value="waiting" label={\`Waiting \${waiting.length}\`} />
                <SegmentedControlItem value="decided" label={\`Decided \${decided.length}\`} />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={300} padding={0} label="Requests">
              {list}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={isWide ? 'Request' : 'Requests'}>
            {isWide ? panel : list}
          </LayoutContent>
        }
      />
      {!isWide && (
        <Drawer
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          side="end"
          width={isPhone ? '100%' : 760}
          experimental={{isFullWidthOnMobile: true}}
          padding={0}
          label="Request">
          {panel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};