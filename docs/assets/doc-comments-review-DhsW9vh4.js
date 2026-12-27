var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * A document in review, with its conversation in the margin.
 *
 * Frame: Layout height="fill". A 60px header holds the title, the filter, the
 * previous and next control and the sign-off. Below it: 232px outline and
 * sign-off rail | one scroller that carries the text and its margin together.
 *
 * Margin contract: each card sits level with the words it is about. Cards are
 * measured, then pushed apart from the active one, so nothing overlaps and the
 * thread you are reading always lines up with its line. A hairline ties the
 * two together.
 *
 * Interaction contract:
 *   highlight   opens its card, and a card scrolls to its highlight
 *   selection   selecting words offers Comment and Suggest
 *   suggestion  typing a replacement writes it into the text as you go
 *   accept      changes the text; every decision can be undone
 *   j / k       next and previous open item
 *
 * Responsive contract:
 *   >=1240px  rail | text | margin
 *   >=980px   text | margin
 *   <980px    text only; the current item docks to the bottom edge and its
 *             thread opens in a sheet. The rollout table becomes a list.
 *
 * Container policy: the text sits directly on the surface, only margin cards
 * have a border. Fixture policy: fixed text and dates, "today" is
 * Thursday 2 July 2026.
 */

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleCheckIcon,
  MessageSquarePlusIcon,
  PencilLineIcon,
  RotateCcwIcon,
  SmilePlusIcon,
  XIcon,
} from 'lucide-react';

// ============= PEOPLE =============

type Tone = 'blue' | 'purple' | 'green' | 'orange' | 'teal' | 'pink';

const PEOPLE = {
  priya: {name: 'Priya Raman', role: 'Product, owner', tone: 'purple'},
  marcus: {name: 'Marcus Webb', role: 'Engineering', tone: 'teal'},
  sofia: {name: 'Sofia Ortiz', role: 'Customer success', tone: 'pink'},
  jonah: {name: 'Jonah Fields', role: 'Operations', tone: 'orange'},
  you: {name: 'Nadia Haas', role: 'Support, you', tone: 'blue'},
} satisfies Record<string, {name: string; role: string; tone: Tone}>;

type PersonId = keyof typeof PEOPLE;
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

// ============= THE TEXT =============

/** A stretch of text. \`notes\` are comment anchors, \`edit\` a suggested change. */
interface Run {
  text: string;
  notes?: string[];
  edit?: string;
  op?: 'ins' | 'del';
}

/** \`{c1|words}\` anchors a comment, \`{+s1|words}\` adds, \`{-s1|words}\` removes. */
function parse(source: string): Run[] {
  return source
    .split(/(\\{[^}]*\\})/)
    .filter(Boolean)
    .map(part => {
      if (!part.startsWith('{')) return {text: part};
      const [mark, text] = part.slice(1, -1).split('|');
      if (mark[0] === '+') return {text, edit: mark.slice(1), op: 'ins' as const};
      if (mark[0] === '-') return {text, edit: mark.slice(1), op: 'del' as const};
      return {text, notes: [mark]};
    });
}

const TEXT: Record<string, string> = {
  intro:
    'Atlas lets field crews open, edit and share survey maps where there is no signal. This plan covers the three rollout stages, {r1|what has to be true before each one}, and who can stop the launch.',
  ship1:
    'Offline maps is the headline. A crew downloads a work area once, keeps working underground or off grid, and Atlas merges the edits when the tablet reconnects. {-s1|We believe this will be a game changer for crews.}{+s1|In the spring pilot, crews lost no edits across 412 offline shifts.}',
  ship2:
    'Two things are out of scope: {c1|importing drone imagery} and the contractor portal. Both return in the plan for the fourth quarter.',
  roll1: 'Each stage starts only when the one before it has met its condition.',
  'a-stage': 'Pilot',
  'a-start': '13 July',
  'a-who': '40 crews in Oslo and Bergen',
  'a-when': 'No lost edits for 7 days',
  'b-stage': 'Nordics',
  'b-start': '10 August',
  'b-who': '{c2|600 crews}',
  'b-when': 'Maps sync in under 20 seconds',
  'c-stage': 'Everyone',
  'c-start': '8 September',
  'c-who': 'All 4,100 crews',
  'c-when': 'Fewer than 30 tickets a day',
  roll2:
    'A stage runs for {-s2|two weeks}{+s2|four weeks} so that at least one full pay cycle falls inside it.',
  risk1:
    'The largest risk is {c3|storage on older tablets}. A full work area takes 1.8 GB, and one in nine tablets in the fleet has less than 4 GB free.',
  risk2:
    'If two crews edit the same boundary while offline, {c4|the later edit wins}. {+s3|The earlier one stays in the map history for 90 days.}',
  stop1:
    '{r2|Any of the three leads} can pause a stage without a meeting. The pause takes effect within ten minutes and is posted to the launch channel.',
  stop2:
    'We pause at once if a crew loses an edit, if sync fails for more than 1% of tablets in an hour, or if {c5|a safety report} names Atlas.',
};

const TABLE_ROWS = ['a', 'b', 'c'];
const SECTIONS = [
  {id: 'intro', title: 'Summary', blocks: ['intro']},
  {id: 'ship', title: 'What we are shipping', blocks: ['ship1', 'ship2']},
  {
    id: 'roll',
    title: 'Rollout',
    blocks: [
      'roll1',
      ...TABLE_ROWS.flatMap(row => [\`\${row}-stage\`, \`\${row}-start\`, \`\${row}-who\`, \`\${row}-when\`]),
      'roll2',
    ],
  },
  {id: 'risk', title: 'Risks', blocks: ['risk1', 'risk2']},
  {id: 'stop', title: 'Who can stop the launch', blocks: ['stop1', 'stop2']},
];
const BLOCK_ORDER = SECTIONS.flatMap(section => section.blocks);

type Blocks = Record<string, Run[]>;
const BLOCKS: Blocks = Object.fromEntries(
  Object.entries(TEXT).map(([id, source]) => [id, parse(source)]),
);

// ============= THE CONVERSATION =============

interface Comment {
  id: string;
  who: PersonId;
  when: string;
  text: string;
}

interface Thread {
  id: string;
  comments: Comment[];
  reactions: Record<string, PersonId[]>;
  isResolved: boolean;
}

interface Edit {
  id: string;
  who: PersonId;
  when: string;
  reason?: string;
}

const REACTIONS = ['👍', '🎉', '👀', '💯'];

const THREADS: Thread[] = [
  {
    id: 'c1',
    isResolved: false,
    reactions: {'👀': ['marcus', 'jonah']},
    comments: [
      {
        id: 'c1a',
        who: 'sofia',
        when: '1 July, 15:20',
        text: 'Two pilot customers asked for this by name. Can we say which month?',
      },
      {
        id: 'c1b',
        who: 'priya',
        when: '09:12',
        text: 'Not yet. @Marcus Webb is sizing it this week, so I would keep “fourth quarter” until then.',
      },
    ],
  },
  {
    id: 'c2',
    isResolved: false,
    reactions: {},
    comments: [
      {id: 'c2a', who: 'jonah', when: '10:05', text: 'The licence count says 640. Which one is right?'},
    ],
  },
  {
    id: 'c3',
    isResolved: false,
    reactions: {'👍': ['priya', 'sofia', 'jonah']},
    comments: [
      {
        id: 'c3a',
        who: 'jonah',
        when: '10:31',
        text: 'Could these get a smaller download, with the contour lines left out?',
      },
      {
        id: 'c3b',
        who: 'marcus',
        when: '11:02',
        text: 'Yes. That brings it to 600 MB, and the tile packer already supports it. About two days of work.',
      },
    ],
  },
  {
    id: 'c4',
    isResolved: false,
    reactions: {'👍': ['jonah']},
    comments: [
      {
        id: 'c4a',
        who: 'sofia',
        when: '11:47',
        text: 'Crews will not expect this. Can we show both edits and let them pick?',
      },
    ],
  },
  {
    id: 'c5',
    isResolved: false,
    reactions: {},
    comments: [
      {
        id: 'c5a',
        who: 'marcus',
        when: '13:15',
        text: '@Nadia Haas who files these today, support or the crew lead?',
      },
    ],
  },
  {
    id: 'r1',
    isResolved: true,
    reactions: {},
    comments: [
      {id: 'r1a', who: 'marcus', when: '30 June, 16:40', text: 'Can we name one condition per stage?'},
      {id: 'r1b', who: 'priya', when: '1 July, 09:05', text: 'Done, they are in the table now.'},
    ],
  },
  {
    id: 'r2',
    isResolved: true,
    reactions: {},
    comments: [
      {id: 'r2a', who: 'jonah', when: '30 June, 17:12', text: 'Should legal be on this list?'},
      {id: 'r2b', who: 'priya', when: '1 July, 09:08', text: 'They advise, but they do not need to be able to pause.'},
    ],
  },
];

const EDITS: Edit[] = [
  {id: 's1', who: 'marcus', when: '09:48', reason: 'We have the number, so let us use it.'},
  {id: 's2', who: 'jonah', when: '10:12', reason: 'Matches the dates in the table.'},
  {id: 's3', who: 'priya', when: '12:20'},
];

const SIGN_OFF: Record<PersonId, 'approved' | 'reading' | 'waiting'> = {
  priya: 'approved',
  marcus: 'approved',
  sofia: 'reading',
  jonah: 'reading',
  you: 'waiting',
};
const SIGN_OFF_LABEL = {approved: 'Approved', reading: 'Reading', waiting: 'Not started'};

type Filter = 'open' | 'comments' | 'edits' | 'resolved';

interface Item {
  id: string;
  type: 'thread' | 'edit';
  isResolved: boolean;
}

interface Doc {
  blocks: Blocks;
  threads: Thread[];
  edits: Edit[];
}

/** Items in the order their words appear. An item whose words are gone goes last. */
function itemsInOrder(doc: Doc): Item[] {
  const seen: string[] = [];
  for (const block of BLOCK_ORDER) {
    for (const run of doc.blocks[block]) {
      for (const id of [...(run.notes ?? []), ...(run.edit ? [run.edit] : [])]) {
        if (!seen.includes(id)) seen.push(id);
      }
    }
  }
  const all: Item[] = [
    ...doc.threads.map(t => ({id: t.id, type: 'thread' as const, isResolved: t.isResolved})),
    ...doc.edits.map(e => ({id: e.id, type: 'edit' as const, isResolved: false})),
  ];
  const rank = (id: string) => (seen.includes(id) ? seen.indexOf(id) : 999);
  return all.sort((a, b) => rank(a.id) - rank(b.id));
}

function isShown(item: Item, filter: Filter) {
  if (filter === 'resolved') return item.isResolved;
  if (item.isResolved) return false;
  return filter === 'open' || (filter === 'comments' ? item.type === 'thread' : item.type === 'edit');
}

/** Rewrites the runs between two character offsets. */
function markRange(runs: Run[], start: number, end: number, mark: (run: Run) => Run): Run[] {
  const out: Run[] = [];
  let at = 0;
  for (const run of runs) {
    const from = Math.max(0, Math.min(run.text.length, start - at));
    const to = Math.max(0, Math.min(run.text.length, end - at));
    if (from > 0) out.push({...run, text: run.text.slice(0, from)});
    if (to > from) out.push(mark({...run, text: run.text.slice(from, to)}));
    if (to < run.text.length) out.push({...run, text: run.text.slice(Math.max(from, to))});
    at += run.text.length;
  }
  return out;
}

function settle(blocks: Blocks, edit: string, isAccepted: boolean): Blocks {
  const drop = isAccepted ? 'del' : 'ins';
  return Object.fromEntries(
    Object.entries(blocks).map(([id, runs]) => [
      id,
      runs
        .filter(run => run.edit !== edit || run.op !== drop)
        .map(run => (run.edit === edit ? {text: run.text, notes: run.notes} : run)),
    ]),
  );
}

function wordsOf(blocks: Blocks, test: (run: Run) => boolean) {
  return BLOCK_ORDER.flatMap(id => blocks[id].filter(test).map(run => run.text)).join('');
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#1F4FA3, #9CC1FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1B36)',
  '--color-text-accent': 'light-dark(#1F4FA3, #9CC1FF)',
  '--color-icon-accent': 'light-dark(#1F4FA3, #9CC1FF)',
  '--dr-soft': 'light-dark(rgba(31, 79, 163, 0.08), rgba(156, 193, 255, 0.13))',
  '--dr-note': 'light-dark(#FFF0BD, #4A3C12)',
  '--dr-note-on': 'light-dark(#FFD75E, #8B6A0E)',
  '--dr-note-line': 'light-dark(#D9A400, #C59A2A)',
  '--dr-ins': 'light-dark(#0B6B3A, #83DEA8)',
  '--dr-ins-bg': 'light-dark(#DDF5E6, #173826)',
  '--dr-del': 'light-dark(#A3243B, #FFA3B0)',
  '--dr-del-bg': 'light-dark(#FCE4E8, #45202A)',
  '--dr-card': 'light-dark(#FFFFFF, #28292C)',
  '--dr-tie': 'light-dark(#9FB3D6, #5E77A3)',
} as CSSProperties;

const NARROW = '@media (max-width: 979px)';
const MIDDLE = '@media (max-width: 1239px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';
const GAP = 12;

const s = stylex.create({
  page: {
    position: 'relative',
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  // ---- header ----
  header: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto auto auto', [NARROW]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
  },
  title: {display: 'grid', gridTemplateColumns: '30px minmax(0, 1fr)', alignItems: 'center', columnGap: 'var(--spacing-3)'},
  titleText: {minWidth: 0},
  titleSub: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  filterRow: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, minWidth: 0},
  stepper: {display: 'flex', alignItems: 'center', gap: 2},
  stepperCount: {minWidth: 52, textAlign: 'center', fontSize: 13, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  // ---- rail ----
  rail: {display: 'grid', gap: 'var(--spacing-7)'},
  railTitle: {margin: 0, marginBlockEnd: 'var(--spacing-1)', paddingInline: 'var(--spacing-2)', fontSize: 13, lineHeight: '24px', fontWeight: 600, display: 'flex', justifyContent: 'space-between'},
  railNote: {fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  outlineRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    width: '100%',
    paddingBlock: 6,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  outlineRowOn: {color: 'var(--color-text-primary)', fontWeight: 600, backgroundColor: 'var(--dr-soft)'},
  outlineCount: {
    minWidth: 20,
    paddingInline: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--dr-note)',
    color: 'var(--color-text-primary)',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 500,
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
  },
  signRow: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) 18px', alignItems: 'center', columnGap: 'var(--spacing-2)', paddingBlock: 6, paddingInline: 'var(--spacing-2)'},
  signName: {fontWeight: 500, lineHeight: '18px'},
  signState: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  signDone: {color: 'var(--dr-ins)', display: 'grid'},
  // ---- canvas ----
  scroller: {
    position: 'relative',
    height: '100%',
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
  },
  sheet: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 656px) 320px', [NARROW]: 'minmax(0, 640px)'},
    justifyContent: 'center',
    columnGap: 48,
    paddingInline: {default: 'var(--spacing-8)', [NARROW]: 20},
    paddingBlockStart: {default: 52, [NARROW]: 28},
    paddingBlockEnd: {default: 160, [NARROW]: 200},
  },
  doc: {position: 'relative', minWidth: 0},
  docTitle: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: {default: 38, [NARROW]: 31},
    lineHeight: {default: '46px', [NARROW]: '38px'},
    fontWeight: 700,
    letterSpacing: '-0.015em',
    textWrap: 'balance',
  },
  docMeta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockStart: 14, marginBlockEnd: 28, color: 'var(--color-text-secondary)'},
  section: {scrollMarginTop: 24},
  h2: {margin: 0, marginBlockStart: 36, marginBlockEnd: 8, fontFamily: SERIF, fontSize: 23, lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.008em'},
  p: {margin: 0, marginBlockEnd: 16, fontFamily: SERIF, fontSize: {default: 18, [NARROW]: 17.5}, lineHeight: {default: '30px', [NARROW]: '29px'}, textWrap: 'pretty'},
  selectable: {'::selection': {backgroundColor: 'var(--dr-soft)'}},
  // ---- table ----
  table: {width: '100%', marginBlockStart: 6, marginBlockEnd: 24, borderCollapse: 'collapse', display: {default: 'table', [NARROW]: 'block'}},
  thead: {display: {default: 'table-header-group', [NARROW]: 'none'}},
  tbody: {display: {default: 'table-row-group', [NARROW]: 'block'}},
  tr: {
    display: {default: 'table-row', [NARROW]: 'grid'},
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    rowGap: 2,
    paddingBlock: {default: 0, [NARROW]: 12},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  th: {paddingBlock: 8, paddingInlineEnd: 16, fontSize: 13, fontWeight: 500, textAlign: 'start', color: 'var(--color-text-secondary)'},
  td: {paddingBlock: {default: 12, [NARROW]: 0}, paddingInlineEnd: {default: 16, [NARROW]: 0}, fontSize: 15, lineHeight: '22px', verticalAlign: 'top'},
  tdStage: {fontWeight: 600},
  tdWide: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, color: {default: 'inherit', [NARROW]: 'var(--color-text-secondary)'}},
  // ---- marks ----
  mark: {
    backgroundColor: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
    borderRadius: 3,
    paddingBlock: 2,
    boxDecorationBreak: 'clone',
    outline: RING,
    outlineOffset: 1,
    transitionProperty: 'background-color',
    transitionDuration: {default: '140ms', [CALM]: '0ms'},
  },
  note: {backgroundColor: 'var(--dr-note)', boxShadow: 'inset 0 -2px 0 var(--dr-note-line)'},
  noteOn: {backgroundColor: 'var(--dr-note-on)'},
  noteDone: {boxShadow: 'inset 0 -2px 0 var(--color-border-emphasized)'},
  ins: {color: 'var(--dr-ins)', textDecorationLine: 'underline', textDecorationThickness: 1.5, textUnderlineOffset: 4},
  insOn: {backgroundColor: 'var(--dr-ins-bg)'},
  del: {color: 'var(--dr-del)', textDecorationLine: 'line-through', textDecorationThickness: 1.5},
  /** Holds old and new words apart; at a line end it takes no visible room. */
  delBeforeIns: {marginInlineEnd: 4},
  delOn: {backgroundColor: 'var(--dr-del-bg)'},
  // ---- selection tools ----
  tools: {
    position: 'absolute',
    zIndex: 5,
    display: 'flex',
    gap: 2,
    padding: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-inverted)',
    boxShadow: 'var(--shadow-high)',
    transform: 'translate(-50%, calc(-100% - 8px))',
  },
  tool: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(128, 128, 128, 0.35)'},
    color: 'var(--color-background-surface)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    outline: RING,
  },
  // ---- margin ----
  margin: {position: 'relative'},
  slot: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', [CALM]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  slotOn: {zIndex: 2},
  slotStill: {transitionDuration: '0ms'},
  tie: {position: 'absolute', top: 0, insetInlineEnd: '100%', width: 48, overflow: 'visible', pointerEvents: 'none', color: 'var(--dr-tie)'},
  card: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', [HOVER]: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'}},
    borderRadius: 14,
    backgroundColor: 'var(--dr-card)',
    overflow: 'hidden',
  },
  cardOn: {borderColor: 'var(--dr-tie)', boxShadow: 'var(--shadow-med)'},
  cardBare: {borderWidth: 0, borderRadius: 0, boxShadow: 'none', backgroundColor: 'transparent', marginInline: -8},
  cardOpen: {
    display: 'block',
    width: '100%',
    padding: 14,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -3,
    borderRadius: 14,
  },
  cardBody: {padding: 14, display: 'grid', gap: 14},
  cardHead: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center'},
  who: {fontWeight: 600, lineHeight: '18px'},
  when: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  body: {margin: 0, marginBlockStart: 8, overflowWrap: 'anywhere', textWrap: 'pretty'},
  mention: {fontWeight: 600, color: 'var(--color-text-accent)'},
  replies: {display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 10, fontSize: 13, color: 'var(--color-text-secondary)'},
  tiny: {display: 'flex', gap: 2},
  change: {margin: 0, marginBlockStart: 8, fontFamily: SERIF, fontSize: 15.5, lineHeight: '23px', overflowWrap: 'anywhere'},
  changeLabel: {fontFamily: 'var(--font-family-body)', fontSize: 14, color: 'var(--color-text-secondary)'},
  reactions: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 10},
  reaction: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: {default: 26, [NARROW]: 34},
    paddingInline: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'},
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
  },
  reactionOn: {borderColor: 'var(--dr-tie)', backgroundColor: 'var(--dr-soft)', color: 'var(--color-text-accent)', fontWeight: 600},
  picker: {display: 'flex', gap: 2},
  pick: {
    width: 38,
    height: 38,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontSize: 19,
    cursor: 'pointer',
    outline: RING,
  },
  composer: {display: 'grid', gap: 8},
  composerFoot: {display: 'flex', justifyContent: 'flex-end', gap: 6},
  people: {display: 'grid', padding: 4, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-element)'},
  personPick: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: RING,
  },
  decide: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8},
  face: {display: 'inline-grid', placeItems: 'center', flexShrink: 0, borderRadius: '50%', fontWeight: 600, letterSpacing: '-0.01em'},
  emptyMargin: {position: 'sticky', top: 60},
  // ---- undo ----
  snack: {
    position: 'absolute',
    zIndex: 10,
    insetInlineStart: '50%',
    bottom: {default: 24, [NARROW]: 136},
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 44,
    paddingInlineStart: 18,
    paddingInlineEnd: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    whiteSpace: 'nowrap',
  },
  snackUndo: {
    height: 32,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(128, 128, 128, 0.35)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
  },
  // ---- phone dock ----
  dock: {
    position: 'absolute',
    zIndex: 6,
    insetInline: 0,
    bottom: 0,
    padding: 12,
    paddingBlockEnd: 'max(12px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--dr-card)',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 8,
  },
  dockOpen: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 64,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    borderRadius: 8,
  },
  dockText: {display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: 'var(--color-text-secondary)'},
  dockSteps: {display: 'grid', justifyItems: 'center', gap: 2},
  dockCount: {fontSize: 12, lineHeight: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  sheetPad: {paddingInline: 6, paddingBlockEnd: 16},
});

// ============= SMALL PIECES =============

function Face({id, size = 28}: {id: PersonId; size?: number}) {
  const {name, tone} = PEOPLE[id];
  const [first, last] = name.split(' ');
  return (
    <span
      aria-hidden
      {...stylex.props(s.face)}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        backgroundColor: \`var(--color-background-\${tone})\`,
        color: \`var(--color-text-\${tone})\`,
      }}>
      {first[0] + last[0]}
    </span>
  );
}

function DocMark() {
  return (
    <svg viewBox="0 0 30 34" width="26" height="30" aria-hidden>
      <path d="M4 1h15l8 8v20a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z" transform="translate(1.5)" fill="var(--color-accent)" />
      <path d="M20.5 1l8 8h-5a3 3 0 0 1-3-3z" fill="var(--color-on-accent)" opacity="0.45" />
      <path d="M7.5 15h9M7.5 26h7" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M7.5 20.5h14" stroke="var(--dr-note-on)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

const MENTIONS = new RegExp(\`(@(?:\${PERSON_IDS.map(id => PEOPLE[id].name).join('|')}))\`);

function Said({text}: {text: string}) {
  return text.split(MENTIONS).map((part, i) =>
    part.startsWith('@') && part.length > 1 ? (
      <span key={i} {...stylex.props(s.mention)}>
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

function Composer({
  label,
  action,
  hasFocus,
  onSend,
  onCancel,
}: {
  label: string;
  action: string;
  hasFocus?: boolean;
  onSend: (text: string) => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState('');
  const [isOpen, setIsOpen] = useState(Boolean(hasFocus));
  const mention = /@([\\w ]*)$/.exec(text);
  const matches = mention
    ? PERSON_IDS.filter(id => id !== 'you' && PEOPLE[id].name.toLowerCase().startsWith(mention[1].toLowerCase()))
    : [];
  const send = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
    setIsOpen(false);
  };
  return (
    <div {...stylex.props(s.composer)}>
      <TextArea
        label={label}
        isLabelHidden
        placeholder={\`\${label}, @ to mention\`}
        rows={isOpen ? 2 : 1}
        value={text}
        hasAutoFocus={hasFocus}
        onFocus={() => setIsOpen(true)}
        onChange={setText}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) send();
        }}
      />
      {matches.length > 0 && (
        <div {...stylex.props(s.people)}>
          {matches.map(id => (
            <button
              key={id}
              type="button"
              onClick={() => setText(text.replace(/@[\\w ]*$/, \`@\${PEOPLE[id].name} \`))}
              {...stylex.props(s.personPick)}>
              <Face id={id} size={24} />
              {PEOPLE[id].name}
            </button>
          ))}
        </div>
      )}
      {isOpen && (
        <div {...stylex.props(s.composerFoot)}>
          <Button
            label="Cancel"
            variant="ghost"
            size="sm"
            onClick={() => {
              setText('');
              setIsOpen(false);
              onCancel?.();
            }}
          />
          <Button label={action} variant="primary" size="sm" isDisabled={!text.trim()} onClick={send} />
        </div>
      )}
    </div>
  );
}

function ReactionBar({thread, onReact}: {thread: Thread; onReact: (emoji: string) => void}) {
  const [isPicking, setIsPicking] = useState(false);
  const used = Object.entries(thread.reactions).filter(([, who]) => who.length > 0);
  return (
    <div {...stylex.props(s.reactions)}>
      {used.map(([emoji, who]) => {
        const isMine = who.includes('you');
        return (
          <button
            key={emoji}
            type="button"
            aria-pressed={isMine}
            aria-label={\`\${emoji} \${who.map(id => PEOPLE[id].name).join(', ')}\`}
            onClick={() => onReact(emoji)}
            {...stylex.props(s.reaction, isMine && s.reactionOn)}>
            <span aria-hidden>{emoji}</span>
            {who.length}
          </button>
        );
      })}
      <Popover
        isOpen={isPicking}
        onOpenChange={setIsPicking}
        placement="above"
        padding={1}
        label="Add a reaction"
        content={
          <div {...stylex.props(s.picker)}>
            {REACTIONS.map(emoji => (
              <button
                key={emoji}
                type="button"
                aria-label={\`React with \${emoji}\`}
                onClick={() => {
                  onReact(emoji);
                  setIsPicking(false);
                }}
                {...stylex.props(s.pick)}>
                {emoji}
              </button>
            ))}
          </div>
        }>
        <button type="button" aria-label="Add a reaction" {...stylex.props(s.reaction)}>
          <Icon icon={SmilePlusIcon} size="xsm" color="inherit" />
        </button>
      </Popover>
    </div>
  );
}

function ThreadCard({
  thread,
  isActive,
  isDraft,
  isBare,
  onOpen,
  onReply,
  onReact,
  onResolve,
  onDiscard,
}: {
  thread: Thread;
  isActive: boolean;
  isDraft: boolean;
  /** Inside the sheet the card gives up its border. */
  isBare: boolean;
  onOpen: () => void;
  onReply: (text: string) => void;
  onReact: (emoji: string) => void;
  onResolve: () => void;
  onDiscard: () => void;
}) {
  if (isDraft) {
    return (
      <div {...stylex.props(s.card, s.cardOn, isBare && s.cardBare)}>
        <div {...stylex.props(s.cardBody)}>
          <div {...stylex.props(s.cardHead)}>
            <Face id="you" />
            <span {...stylex.props(s.who)}>{PEOPLE.you.name}</span>
          </div>
          <Composer label="Comment" action="Comment" hasFocus onSend={onReply} onCancel={onDiscard} />
        </div>
      </div>
    );
  }

  const [first, ...rest] = thread.comments;
  const firstHead = (
    <>
      <Face id={first.who} />
      <span>
        <span {...stylex.props(s.who)}>{PEOPLE[first.who].name}</span>
        <br />
        <span {...stylex.props(s.when)}>{first.when}</span>
      </span>
    </>
  );

  if (!isActive) {
    const count = Object.values(thread.reactions).flat().length;
    return (
      <div {...stylex.props(s.card)}>
        <button type="button" onClick={onOpen} {...stylex.props(s.cardOpen)}>
          <span {...stylex.props(s.cardHead)}>{firstHead}</span>
          <p {...stylex.props(s.body)}>
            <Said text={first.text} />
          </p>
          {(rest.length > 0 || count > 0) && (
            <span {...stylex.props(s.replies)}>
              {rest.length > 0 && (
                <>
                  <Face id={rest[rest.length - 1].who} size={20} />
                  {rest.length === 1 ? '1 reply' : \`\${rest.length} replies\`}
                </>
              )}
              {count > 0 && (
                <span>
                  {Object.entries(thread.reactions)
                    .filter(([, who]) => who.length > 0)
                    .map(([emoji, who]) => \`\${emoji} \${who.length}\`)
                    .join('  ')}
                </span>
              )}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div {...stylex.props(s.card, s.cardOn, isBare && s.cardBare)}>
      <div {...stylex.props(s.cardBody)}>
        <div>
          <div {...stylex.props(s.cardHead)}>
            {firstHead}
            <IconButton
              size="sm"
              variant="ghost"
              label={thread.isResolved ? 'Reopen' : 'Resolve'}
              tooltip={thread.isResolved ? 'Reopen' : 'Resolve'}
              icon={<Icon icon={thread.isResolved ? RotateCcwIcon : CheckIcon} size="sm" color="accent" />}
              onClick={onResolve}
            />
          </div>
          <p {...stylex.props(s.body)}>
            <Said text={first.text} />
          </p>
          <ReactionBar thread={thread} onReact={onReact} />
        </div>
        {rest.map(comment => (
          <div key={comment.id}>
            <div {...stylex.props(s.cardHead)}>
              <Face id={comment.who} />
              <span>
                <span {...stylex.props(s.who)}>{PEOPLE[comment.who].name}</span>
                <br />
                <span {...stylex.props(s.when)}>{comment.when}</span>
              </span>
            </div>
            <p {...stylex.props(s.body)}>
              <Said text={comment.text} />
            </p>
          </div>
        ))}
        {!thread.isResolved && <Composer label="Reply" action="Reply" onSend={onReply} />}
      </div>
    </div>
  );
}

function EditCard({
  edit,
  blocks,
  isActive,
  isDraft,
  isBare,
  onOpen,
  onType,
  onKeep,
  onDecide,
}: {
  edit: Edit;
  blocks: Blocks;
  isActive: boolean;
  isDraft: boolean;
  /** Inside the sheet the card gives up its border. */
  isBare: boolean;
  onOpen: () => void;
  onType: (text: string) => void;
  onKeep: () => void;
  onDecide: (isAccepted: boolean) => void;
}) {
  const added = wordsOf(blocks, run => run.edit === edit.id && run.op === 'ins').trim();
  const removed = wordsOf(blocks, run => run.edit === edit.id && run.op === 'del').trim();
  const verb = added && removed ? 'Replace' : added ? 'Add' : 'Delete';
  const summary = (
    <p {...stylex.props(s.change)}>
      <span {...stylex.props(s.changeLabel)}>{verb} </span>
      {removed && <span {...stylex.props(s.del)}>{removed}</span>}
      {added && removed && <span {...stylex.props(s.changeLabel)}> with </span>}
      {added && <span {...stylex.props(s.ins)}>{added}</span>}
    </p>
  );
  const head = (
    <>
      <Face id={edit.who} />
      <span>
        <span {...stylex.props(s.who)}>{PEOPLE[edit.who].name}</span>
        <br />
        <span {...stylex.props(s.when)}>{edit.when}</span>
      </span>
    </>
  );

  if (isDraft) {
    return (
      <div {...stylex.props(s.card, s.cardOn, isBare && s.cardBare)}>
        <div {...stylex.props(s.cardBody)}>
          <div>
            <div {...stylex.props(s.cardHead)}>{head}</div>
            {summary}
          </div>
          <TextArea
            label="Replace with"
            rows={2}
            hasAutoFocus
            value={wordsOf(blocks, run => run.edit === edit.id && run.op === 'ins')}
            onChange={onType}
            placeholder="Leave empty to suggest deleting it"
          />
          <div {...stylex.props(s.composerFoot)}>
            <Button label="Cancel" variant="ghost" size="sm" onClick={() => onDecide(false)} />
            <Button label="Suggest" variant="primary" size="sm" onClick={onKeep} />
          </div>
        </div>
      </div>
    );
  }

  if (!isActive) {
    return (
      <div {...stylex.props(s.card)}>
        <button type="button" onClick={onOpen} {...stylex.props(s.cardOpen)}>
          <span {...stylex.props(s.cardHead)}>{head}</span>
          {summary}
        </button>
      </div>
    );
  }

  return (
    <div {...stylex.props(s.card, s.cardOn, isBare && s.cardBare)}>
      <div {...stylex.props(s.cardBody)}>
        <div>
          <div {...stylex.props(s.cardHead)}>{head}</div>
          {summary}
          {edit.reason && <p {...stylex.props(s.body)}>{edit.reason}</p>}
        </div>
        <div {...stylex.props(s.decide)}>
          <Button
            label="Accept"
            variant="primary"
            icon={<Icon icon={CheckIcon} size="sm" color="inherit" />}
            onClick={() => onDecide(true)}
          />
          <Button
            label="Reject"
            variant="secondary"
            icon={<Icon icon={XIcon} size="sm" color="inherit" />}
            onClick={() => onDecide(false)}
          />
        </div>
      </div>
    </div>
  );
}

// ============= MARGIN LAYOUT =============

interface Spot {
  top: number;
  anchor: number;
}

/** Cards sit at their anchor, then spread away from the active one. */
function spread(ids: string[], anchors: number[], heights: number[], active: number): Record<string, Spot> {
  const tops = [...anchors];
  const pivot = active >= 0 ? active : 0;
  for (let i = pivot - 1; i >= 0; i--) tops[i] = Math.min(tops[i], tops[i + 1] - GAP - heights[i]);
  if (tops[0] < 0) tops[0] = 0;
  for (let i = 1; i < ids.length; i++) tops[i] = Math.max(tops[i], tops[i - 1] + heights[i - 1] + GAP);
  return Object.fromEntries(ids.map((id, i) => [id, {top: Math.round(tops[i]), anchor: Math.round(anchors[i])}]));
}

function MarginCard({
  spot,
  isActive,
  isStill,
  itemId,
  children,
}: {
  spot: Spot | undefined;
  isActive: boolean;
  isStill: boolean;
  itemId: string;
  children: ReactNode;
}) {
  const drop = spot ? spot.anchor - spot.top : 0;
  return (
    <div
      data-card={itemId}
      {...stylex.props(s.slot, isActive && s.slotOn, isStill && s.slotStill)}
      style={{transform: \`translateY(\${spot?.top ?? 0}px)\`, visibility: spot ? 'visible' : 'hidden'}}>
      {isActive && spot && (
        <svg height="1" aria-hidden {...stylex.props(s.tie)}>
          <path
            d={drop === 0 ? 'M0 24H48' : \`M0 \${drop + 24}H16C28 \${drop + 24} 24 24 36 24H48\`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      )}
      {children}
    </div>
  );
}

// ============= PAGE =============

interface Selected {
  block: string;
  start: number;
  end: number;
  x: number;
  y: number;
}

export default function DocCommentsReview() {
  const hasRail = useMediaQuery('(min-width: 1240px)');
  const hasMargin = useMediaQuery('(min-width: 980px)');

  const [doc, setDoc] = useState<Doc>({blocks: BLOCKS, threads: THREADS, edits: EDITS});
  const [filter, setFilter] = useState<Filter>('open');
  const [active, setActive] = useState<string | null>('c1');
  const [hovered, setHovered] = useState<string | null>(null);
  const [draft, setDraft] = useState<{id: string; before: Doc} | null>(null);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [snack, setSnack] = useState<{text: string; before: Doc} | null>(null);
  const [signOff, setSignOff] = useState(SIGN_OFF);
  const [section, setSection] = useState('intro');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const [isStill, setIsStill] = useState(true);
  const nextId = useRef(1);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const marginRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => itemsInOrder(doc), [doc]);
  const shown = useMemo(() => items.filter(item => isShown(item, filter)), [items, filter]);
  const activeIndex = shown.findIndex(item => item.id === active);
  const current = shown[activeIndex] ?? shown[0];
  const count = (which: Filter) => items.filter(item => isShown(item, which)).length;
  const approvals = PERSON_IDS.filter(id => signOff[id] === 'approved').length;

  // ---- margin positions ----
  const measure = useCallback(() => {
    const docEl = docRef.current;
    const marginEl = marginRef.current;
    if (!docEl || !marginEl) return;
    const base = marginEl.getBoundingClientRect().top;
    const ids: string[] = [];
    const anchors: number[] = [];
    const heights: number[] = [];
    for (const item of shown) {
      const card = marginEl.querySelector<HTMLElement>(\`[data-card="\${item.id}"]\`);
      if (!card) continue;
      const anchor = docEl.querySelector<HTMLElement>(\`[data-ids~="\${item.id}"]\`);
      ids.push(item.id);
      anchors.push(anchor ? anchor.getClientRects()[0].top - base - 10 : (anchors[anchors.length - 1] ?? 0));
      heights.push(card.offsetHeight);
    }
    const next = ids.length ? spread(ids, anchors, heights, activeIndex) : {};
    setSpots(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, [shown, activeIndex]);

  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    if (docRef.current) observer.observe(docRef.current);
    marginRef.current?.querySelectorAll('[data-card]').forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, [measure, doc, hasMargin, draft]);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsStill(false), 400);
    return () => window.clearTimeout(timer);
  }, []);

  // ---- moving around ----
  const reveal = (id: string) => {
    const scroller = scrollerRef.current;
    const anchor = docRef.current?.querySelector<HTMLElement>(\`[data-ids~="\${id}"]\`);
    if (!scroller || !anchor) return;
    const box = scroller.getBoundingClientRect();
    const top = anchor.getClientRects()[0].top - box.top;
    if (top > 60 && top < box.height * 0.55) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollTo({top: scroller.scrollTop + top - box.height * 0.28, behavior: calm ? 'auto' : 'smooth'});
  };
  const open = (id: string) => {
    if (draft && draft.id !== id) return;
    setActive(id);
    reveal(id);
  };
  const step = (by: number) => {
    if (!shown.length || draft) return;
    const from = activeIndex < 0 ? (by > 0 ? -1 : 0) : activeIndex;
    open(shown[(from + by + shown.length) % shown.length].id);
  };
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea') || event.metaKey || event.ctrlKey) return;
      if (event.key === 'j') stepRef.current(1);
      if (event.key === 'k') stepRef.current(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pickFilter = (next: Filter) => {
    setFilter(next);
    const first = items.find(item => isShown(item, next));
    setActive(first?.id ?? null);
    if (first) window.requestAnimationFrame(() => reveal(first.id));
  };

  // ---- decisions ----
  const afterSettling = (id: string, next: Doc, text: string) => {
    const at = shown.findIndex(item => item.id === id);
    const following = shown[at + 1] ?? shown[at - 1];
    setSnack({text, before: doc});
    setDoc(next);
    setActive(following?.id ?? null);
  };
  const decide = (id: string, isAccepted: boolean) =>
    afterSettling(
      id,
      {...doc, blocks: settle(doc.blocks, id, isAccepted), edits: doc.edits.filter(edit => edit.id !== id)},
      isAccepted ? 'Suggestion accepted' : 'Suggestion rejected',
    );
  const acceptAll = () => {
    const blocks = doc.edits.reduce((all, edit) => settle(all, edit.id, true), doc.blocks);
    setSnack({text: \`\${doc.edits.length} suggestions accepted\`, before: doc});
    setDoc({...doc, blocks, edits: []});
    setActive(null);
  };
  const resolve = (id: string) => {
    const isResolved = !doc.threads.find(thread => thread.id === id)?.isResolved;
    afterSettling(
      id,
      {...doc, threads: doc.threads.map(thread => (thread.id === id ? {...thread, isResolved} : thread))},
      isResolved ? 'Comment resolved' : 'Comment reopened',
    );
  };
  const reply = (id: string, text: string) => {
    const comment: Comment = {id: \`n\${nextId.current++}\`, who: 'you', when: 'Just now', text};
    setDoc({
      ...doc,
      threads: doc.threads.map(thread =>
        thread.id === id ? {...thread, comments: [...thread.comments, comment]} : thread,
      ),
    });
    if (draft?.id === id) setDraft(null);
  };
  const react = (id: string, emoji: string) =>
    setDoc({
      ...doc,
      threads: doc.threads.map(thread => {
        if (thread.id !== id) return thread;
        const who = thread.reactions[emoji] ?? [];
        return {
          ...thread,
          reactions: {
            ...thread.reactions,
            [emoji]: who.includes('you') ? who.filter(person => person !== 'you') : [...who, 'you'],
          },
        };
      }),
    });

  // ---- writing on a selection ----
  const readSelection = () => {
    const selection = window.getSelection();
    const docEl = docRef.current;
    if (!selection || selection.isCollapsed || !docEl || draft) return setSelected(null);
    const range = selection.getRangeAt(0);
    const from = range.startContainer.parentElement?.closest<HTMLElement>('[data-block]');
    if (!from || !docEl.contains(from) || !from.contains(range.endContainer)) return setSelected(null);
    const lead = range.cloneRange();
    lead.selectNodeContents(from);
    lead.setEnd(range.startContainer, range.startOffset);
    const start = lead.toString().length;
    const words = range.toString();
    if (!words.trim()) return setSelected(null);
    const box = range.getBoundingClientRect();
    const base = docEl.getBoundingClientRect();
    setSelected({
      block: from.dataset.block as string,
      start,
      end: start + words.length,
      x: Math.min(base.width - 105, Math.max(105, box.left + box.width / 2 - base.left)),
      y: box.top - base.top,
    });
  };
  const begin = (type: 'thread' | 'edit') => {
    if (!selected) return;
    const id = \`u\${nextId.current++}\`;
    const {block, start, end} = selected;
    const runs = doc.blocks[block];
    let marked: Run[];
    if (type === 'thread') {
      marked = markRange(runs, start, end, run => ({...run, notes: [...(run.notes ?? []), id]}));
    } else {
      marked = markRange(runs, start, end, run => (run.edit ? run : {...run, edit: id, op: 'del'}));
      let last = -1;
      marked.forEach((run, i) => {
        if (run.edit === id) last = i;
      });
      if (last < 0) return setSelected(null);
      marked = [...marked.slice(0, last + 1), {text: '', edit: id, op: 'ins'}, ...marked.slice(last + 1)];
    }
    setDraft({id, before: doc});
    setDoc({
      blocks: {...doc.blocks, [block]: marked},
      threads: type === 'thread' ? [...doc.threads, {id, comments: [], reactions: {}, isResolved: false}] : doc.threads,
      edits: type === 'edit' ? [...doc.edits, {id, who: 'you', when: 'Just now'}] : doc.edits,
    });
    setFilter('open');
    setActive(id);
    setSelected(null);
    setSnack(null);
    window.getSelection()?.removeAllRanges();
    if (!hasMargin) setIsSheetOpen(true);
  };
  const discard = () => {
    if (!draft) return;
    setDoc(draft.before);
    setDraft(null);
    setActive(null);
    setIsSheetOpen(false);
  };
  const typeReplacement = (id: string, text: string) =>
    setDoc({
      ...doc,
      blocks: Object.fromEntries(
        Object.entries(doc.blocks).map(([block, runs]) => [
          block,
          runs.map(run => (run.edit === id && run.op === 'ins' ? {...run, text} : run)),
        ]),
      ),
    });

  // ---- text ----
  const words = (block: string) =>
    doc.blocks[block].map((run, i) => {
      const notes = (run.notes ?? []).filter(id => shown.some(item => item.id === id));
      const edit = run.edit && shown.some(item => item.id === run.edit) ? run.edit : undefined;
      if (run.edit && !edit && run.op === 'ins') return null;
      const ids = [...notes, ...(edit ? [edit] : [])];
      if (!ids.length) return <Fragment key={i}>{run.text}</Fragment>;
      const isOn = ids.some(id => id === active || id === hovered);
      const isDone = filter === 'resolved';
      const target = ids[ids.length - 1];
      const openIt = () => {
        open(target);
        if (!hasMargin) setIsSheetOpen(true);
      };
      const isReplaced = run.op === 'del' && doc.blocks[block][i + 1]?.op === 'ins';
      return (
        <mark
          key={i}
          data-ids={ids.join(' ')}
          role="button"
          tabIndex={0}
          aria-label={\`\${run.text}. \${edit ? 'Suggestion' : 'Comment'}\`}
          onClick={() => {
            if (window.getSelection()?.isCollapsed !== false) openIt();
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') openIt();
          }}
          {...stylex.props(
            s.mark,
            notes.length > 0 && (isDone ? s.noteDone : s.note),
            notes.length > 0 && isOn && s.noteOn,
            edit !== undefined && run.op === 'ins' && s.ins,
            edit !== undefined && run.op === 'ins' && isOn && s.insOn,
            edit !== undefined && run.op === 'del' && s.del,
            edit !== undefined && run.op === 'del' && isOn && s.delOn,
            isReplaced && s.delBeforeIns,
          )}>
          {run.text}
        </mark>
      );
    });
  const paragraph = (block: string) => (
    <p key={block} data-block={block} {...stylex.props(s.p, s.selectable)}>
      {words(block)}
    </p>
  );
  const table = (
    <table key="table" {...stylex.props(s.table)}>
      <thead {...stylex.props(s.thead)}>
        <tr {...stylex.props(s.tr)}>
          {['Stage', 'Starts', 'Who gets it', 'We move on when'].map(head => (
            <th key={head} scope="col" {...stylex.props(s.th)}>
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody {...stylex.props(s.tbody)}>
        {TABLE_ROWS.map(row => (
          <tr key={row} {...stylex.props(s.tr)}>
            <td data-block={\`\${row}-stage\`} {...stylex.props(s.td, s.tdStage)}>
              {words(\`\${row}-stage\`)}
            </td>
            <td data-block={\`\${row}-start\`} {...stylex.props(s.td)}>
              {words(\`\${row}-start\`)}
            </td>
            <td data-block={\`\${row}-who\`} {...stylex.props(s.td, s.tdWide)}>
              {words(\`\${row}-who\`)}
            </td>
            <td data-block={\`\${row}-when\`} {...stylex.props(s.td, s.tdWide)}>
              {words(\`\${row}-when\`)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const cardFor = (item: Item, isOpen: boolean, isInSheet = false) => {
    if (item.type === 'thread') {
      const thread = doc.threads.find(t => t.id === item.id) as Thread;
      return (
        <ThreadCard
          thread={thread}
          isActive={isOpen}
          isDraft={draft?.id === item.id}
          isBare={isInSheet}
          onOpen={() => open(item.id)}
          onReply={text => reply(item.id, text)}
          onReact={emoji => react(item.id, emoji)}
          onResolve={() => {
            resolve(item.id);
            setIsSheetOpen(false);
          }}
          onDiscard={discard}
        />
      );
    }
    const edit = doc.edits.find(e => e.id === item.id) as Edit;
    return (
      <EditCard
        edit={edit}
        blocks={doc.blocks}
        isActive={isOpen}
        isDraft={draft?.id === item.id}
        isBare={isInSheet}
        onOpen={() => open(item.id)}
        onType={text => typeReplacement(item.id, text)}
        onKeep={() => {
          setDraft(null);
          setIsSheetOpen(false);
        }}
        onDecide={isAccepted => {
          if (draft?.id === item.id) return discard();
          decide(item.id, isAccepted);
          setIsSheetOpen(false);
        }}
      />
    );
  };

  const nothing = (
    <EmptyState
      isCompact
      icon={<Icon icon={CircleCheckIcon} size="lg" color="secondary" />}
      title={filter === 'resolved' ? 'Nothing resolved yet' : 'All settled'}
      description={
        filter === 'resolved'
          ? 'Comments you resolve are kept here.'
          : 'Select any words in the text to start a comment.'
      }
    />
  );

  const currentThread = current && doc.threads.find(thread => thread.id === current.id);
  const currentEdit = current && doc.edits.find(edit => edit.id === current.id);
  const currentWho = currentThread?.comments[0]?.who ?? currentEdit?.who ?? 'you';
  const currentText = currentThread
    ? (currentThread.comments[0]?.text ?? 'New comment')
    : currentEdit
      ? [
          wordsOf(doc.blocks, run => run.edit === currentEdit.id && run.op === 'del') &&
            \`Replace “\${wordsOf(doc.blocks, run => run.edit === currentEdit.id && run.op === 'del')}”\`,
          \`Add “\${wordsOf(doc.blocks, run => run.edit === currentEdit.id && run.op === 'ins')}”\`,
        ].filter(Boolean)[0]
      : '';

  const steps = (
    <>
      <IconButton
        size="sm"
        variant="ghost"
        label="Previous (k)"
        isDisabled={shown.length < 2}
        icon={<Icon icon={ChevronUpIcon} size="sm" />}
        onClick={() => step(-1)}
      />
      <IconButton
        size="sm"
        variant="ghost"
        label="Next (j)"
        isDisabled={shown.length < 2}
        icon={<Icon icon={ChevronDownIcon} size="sm" />}
        onClick={() => step(1)}
      />
    </>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <DocMark />
                <div {...stylex.props(s.titleText)}>
                  <Heading level={1} maxLines={1} style={{fontSize: 16, lineHeight: '22px'}}>
                    Atlas Q3 launch plan
                  </Heading>
                  <div {...stylex.props(s.titleSub)}>In review until Friday 3 July</div>
                </div>
              </div>
              <div {...stylex.props(s.filterRow)} style={{order: hasMargin ? 0 : 3}}>
                <SegmentedControl
                  label="Show"
                  value={filter}
                  layout={hasMargin ? 'hug' : 'fill'}
                  onChange={value => pickFilter(value as Filter)}>
                  <SegmentedControlItem value="open" label={\`All \${count('open')}\`} />
                  <SegmentedControlItem value="comments" label={\`\${hasMargin ? 'Comments' : 'Notes'} \${count('comments')}\`} />
                  <SegmentedControlItem value="edits" label={\`\${hasMargin ? 'Suggestions' : 'Edits'} \${count('edits')}\`} />
                  <SegmentedControlItem value="resolved" label={\`\${hasMargin ? 'Resolved' : 'Done'} \${count('resolved')}\`} />
                </SegmentedControl>
              </div>
              {hasMargin && (
                <div {...stylex.props(s.stepper)}>
                  {steps}
                  <span {...stylex.props(s.stepperCount)}>
                    {activeIndex >= 0 ? \`\${activeIndex + 1} of \${shown.length}\` : shown.length}
                  </span>
                </div>
              )}
              <Button
                label={signOff.you === 'approved' ? 'Approved' : 'Approve'}
                variant={signOff.you === 'approved' ? 'secondary' : 'primary'}
                icon={signOff.you === 'approved' ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
                aria-pressed={signOff.you === 'approved'}
                onClick={() => setSignOff({...signOff, you: signOff.you === 'approved' ? 'reading' : 'approved'})}
              />
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={236} padding={3} label="Outline and sign-off">
              <div {...stylex.props(s.rail)}>
                <nav aria-label="Outline">
                  <h2 {...stylex.props(s.railTitle)}>Outline</h2>
                  {SECTIONS.map(entry => {
                    const open_ = items.filter(
                      item =>
                        !item.isResolved &&
                        entry.blocks.some(block =>
                          doc.blocks[block].some(run => run.edit === item.id || run.notes?.includes(item.id)),
                        ),
                    ).length;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        aria-current={section === entry.id ? 'true' : undefined}
                        onClick={() => {
                          setSection(entry.id);
                          docRef.current?.querySelector(\`[data-section="\${entry.id}"]\`)?.scrollIntoView({block: 'start'});
                        }}
                        {...stylex.props(s.outlineRow, section === entry.id && s.outlineRowOn)}>
                        {entry.title}
                        {open_ > 0 && (
                          <span aria-label={\`\${open_} open\`} {...stylex.props(s.outlineCount)}>
                            {open_}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
                <section aria-label="Sign-off">
                  <h2 {...stylex.props(s.railTitle)}>
                    Sign-off
                    <span {...stylex.props(s.railNote)}>
                      {approvals} of {PERSON_IDS.length}
                    </span>
                  </h2>
                  {PERSON_IDS.map(id => (
                    <div key={id} {...stylex.props(s.signRow)}>
                      <Face id={id} />
                      <div>
                        <div {...stylex.props(s.signName)}>{PEOPLE[id].name}</div>
                        <div {...stylex.props(s.signState)}>
                          {id === 'you' ? \`You, \${SIGN_OFF_LABEL[signOff[id]].toLowerCase()}\` : SIGN_OFF_LABEL[signOff[id]]}
                        </div>
                      </div>
                      {signOff[id] === 'approved' && (
                        <span {...stylex.props(s.signDone)}>
                          <Icon icon={CircleCheckIcon} size="sm" color="inherit" />
                        </span>
                      )}
                    </div>
                  ))}
                </section>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div
              ref={scrollerRef}
              {...stylex.props(s.scroller)}
              onScroll={event => {
                const top = event.currentTarget.getBoundingClientRect().top + 140;
                const passed = SECTIONS.filter(entry => {
                  const el = docRef.current?.querySelector(\`[data-section="\${entry.id}"]\`);
                  return el && el.getBoundingClientRect().top <= top;
                });
                setSection(passed.length ? passed[passed.length - 1].id : 'intro');
              }}>
              <div {...stylex.props(s.sheet)}>
                <div ref={docRef} onMouseUp={readSelection} onKeyUp={readSelection} {...stylex.props(s.doc)}>
                  {selected && (
                    <div
                      role="toolbar"
                      aria-label="Selected text"
                      onMouseDown={event => event.preventDefault()}
                      onMouseUp={event => event.stopPropagation()}
                      {...stylex.props(s.tools)}
                      style={{left: selected.x, top: selected.y}}>
                      <button type="button" onClick={() => begin('thread')} {...stylex.props(s.tool)}>
                        <Icon icon={MessageSquarePlusIcon} size="sm" color="inherit" />
                        Comment
                      </button>
                      <button type="button" onClick={() => begin('edit')} {...stylex.props(s.tool)}>
                        <Icon icon={PencilLineIcon} size="sm" color="inherit" />
                        Suggest
                      </button>
                    </div>
                  )}
                  {SECTIONS.map(entry => (
                    <section key={entry.id} data-section={entry.id} {...stylex.props(s.section)}>
                      {entry.id === 'intro' ? (
                        <>
                          <h2 {...stylex.props(s.docTitle)}>Launching Atlas to every field crew by September</h2>
                          <div {...stylex.props(s.docMeta)}>
                            <Face id="priya" size={24} />
                            <span>Priya Raman, last edited today at 12:20</span>
                          </div>
                          {paragraph('intro')}
                        </>
                      ) : (
                        <>
                          <h2 {...stylex.props(s.h2)}>{entry.title}</h2>
                          {entry.id === 'roll' ? (
                            <>
                              {paragraph('roll1')}
                              {table}
                              {paragraph('roll2')}
                            </>
                          ) : (
                            entry.blocks.map(paragraph)
                          )}
                        </>
                      )}
                    </section>
                  ))}
                </div>
                {hasMargin && (
                  <aside ref={marginRef} aria-label="Comments and suggestions" {...stylex.props(s.margin)}>
                    {shown.length === 0 && <div {...stylex.props(s.emptyMargin)}>{nothing}</div>}
                    {shown.map(item => (
                      <div
                        key={item.id}
                        onMouseEnter={() => setHovered(item.id)}
                        onMouseLeave={() => setHovered(null)}>
                        <MarginCard
                          itemId={item.id}
                          spot={spots[item.id]}
                          isActive={item.id === active}
                          isStill={isStill}>
                          {cardFor(item, item.id === active)}
                        </MarginCard>
                      </div>
                    ))}
                  </aside>
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />

      {filter === 'edits' && doc.edits.length > 1 && !snack && !draft && hasMargin && (
        <div {...stylex.props(s.snack)}>
          {doc.edits.length} suggestions
          <button type="button" onClick={acceptAll} {...stylex.props(s.snackUndo)}>
            Accept all
          </button>
        </div>
      )}
      {snack && (
        <div role="status" {...stylex.props(s.snack)}>
          {snack.text}
          <button
            type="button"
            onClick={() => {
              setDoc(snack.before);
              setSnack(null);
            }}
            {...stylex.props(s.snackUndo)}>
            Undo
          </button>
        </div>
      )}

      {!hasMargin && (
        <div {...stylex.props(s.dock)}>
          {current ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setActive(current.id);
                  setIsSheetOpen(true);
                }}
                {...stylex.props(s.dockOpen)}>
                <Face id={currentWho} size={32} />
                <span>
                  <span {...stylex.props(s.who)}>{PEOPLE[currentWho].name}</span>
                  <span {...stylex.props(s.dockText)}>{currentText}</span>
                </span>
              </button>
              <div {...stylex.props(s.dockSteps)}>
                <div {...stylex.props(s.stepper)}>{steps}</div>
                <span {...stylex.props(s.dockCount)}>
                  {Math.max(activeIndex, 0) + 1} of {shown.length}
                </span>
              </div>
            </>
          ) : (
            <span>{filter === 'resolved' ? 'Nothing resolved yet.' : 'All settled. Select words to comment.'}</span>
          )}
        </div>
      )}
      {!hasMargin && current && (
        <BottomSheet
          isOpen={isSheetOpen}
          onOpenChange={next => {
            setIsSheetOpen(next);
            if (!next && draft) discard();
          }}
          label="Comment thread"
          height="hug"
          padding={3}>
          <div style={PALETTE} {...stylex.props(s.sheetPad)}>
            {cardFor(current, true, true)}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};