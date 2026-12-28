var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Notes Workspace Home: the shared home page of a small design studio in
 * Foldnote, a workspace where every page is folded from one sheet of paper.
 *
 * Frame: a 260px page tree; a 52px bar with the path; and one 760px column of
 * blocks under a paper cover. A project is a page too, so a row in the projects
 * table opens into its own page with the same status, owner, and due date.
 *
 * It is a working editor. Enter starts a new block and splits the line,
 * Backspace on an empty block removes it, "/" opens the block menu, and "# ",
 * "[] ", and "> " turn into a heading, a to-do, and a toggle.
 *
 * Responsive contract:
 * - >900px: tree and page side by side.
 * - <=900px: the tree moves into a Drawer behind the menu button.
 * - <=600px: the table keeps name, status, and owner; the board scrolls sideways.
 *
 * Fixture policy: fixed pages and dates; every icon and the cover are drawn here.
 */

import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  ChevronRightIcon,
  Heading2Icon,
  ListChecksIcon,
  MegaphoneIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  SquareKanbanIcon,
  StarIcon,
  TextIcon,
  Trash2Icon,
  type LucideIcon,
} from 'lucide-react';

// ============= WORKSPACE =============

type Fold = 'house' | 'boat' | 'plane' | 'crane' | 'fish' | 'heart' | 'wheel' | 'fox';
type Tone = 'clay' | 'sage' | 'ink' | 'ochre' | 'plum';
type Kind = 'text' | 'heading' | 'todo' | 'callout' | 'toggle' | 'projects';
type Status = 'planned' | 'doing' | 'review' | 'done';

interface Block {
  id: string;
  kind: Kind;
  text: string;
  isDone?: boolean;
  isOpen?: boolean;
  inside?: string;
}
interface Page {
  id: string;
  title: string;
  fold: Fold;
  tone: Tone;
  parent?: string;
  isPrivate?: boolean;
  isStarred?: boolean;
  project?: {status: Status; owner: string; due: string};
  blocks: Block[];
}

const b = (id: string, kind: Kind, text = '', rest: Partial<Block> = {}): Block => ({
  id,
  kind,
  text,
  ...rest,
});

const PAGES: Page[] = [
  {
    id: 'home',
    title: 'Studio home',
    fold: 'house',
    tone: 'clay',
    isStarred: true,
    blocks: [
      b(
        'h1',
        'callout',
        'Alder & Vine see the rebrand on Friday at 2. Dry run is Thursday, right after lunch.',
      ),
      b('h2', 'projects', 'Projects'),
      b('h3', 'heading', 'This week'),
      b('h4', 'todo', 'Print the Alder & Vine boards at full size', {isDone: true}),
      b('h5', 'todo', 'Send Harborlight the revised quote'),
      b('h6', 'todo', 'Pick the three case studies for the new site'),
      b('h7', 'todo', 'Book the train for the Pell workshop'),
      b('h8', 'toggle', 'How we decide what to take on', {
        isOpen: false,
        inside:
          'Would we do it for half the fee? Can one person own it? Will we learn something? Two yeses and we take the call.',
      }),
    ],
  },
  {
    id: 'crits',
    title: 'How we run crits',
    fold: 'fox',
    tone: 'ochre',
    parent: 'home',
    blocks: [
      b(
        'c1',
        'text',
        'Thursdays at 3, forty minutes, one project. Whoever is showing picks what they want to hear about.',
      ),
      b('c2', 'heading', 'The order'),
      b(
        'c3',
        'text',
        'Look in silence for two minutes. Say what you see before you say what you think. Then ask.',
      ),
      b('c4', 'callout', 'Never fix it in the room. Write it down and go fix it after.'),
    ],
  },
  {
    id: 'keys',
    title: 'Keys and guests',
    fold: 'fish',
    tone: 'sage',
    parent: 'home',
    blocks: [
      b('k1', 'text', 'The side door sticks. Lift, then push.'),
      b('k2', 'todo', 'Add Sam to the building list'),
      b('k3', 'todo', 'New key for the print room', {isDone: true}),
    ],
  },
  {
    id: 'meetings',
    title: 'Meeting notes',
    fold: 'boat',
    tone: 'ink',
    blocks: [b('m1', 'text', 'One page per meeting. Decisions at the top, everything else below.')],
  },
  {
    id: 'monday',
    title: 'Monday, July 6',
    fold: 'plane',
    tone: 'ink',
    parent: 'meetings',
    blocks: [
      b('n1', 'callout', 'We are moving the website launch to the 14th so the case studies are ready.'),
      b('n2', 'todo', 'Theo writes to the photographer'),
      b('n3', 'todo', 'Ana shares the onboarding prototype'),
    ],
  },
  {
    id: 'critjul',
    title: 'Crit, July 2',
    fold: 'plane',
    tone: 'plum',
    parent: 'meetings',
    blocks: [
      b(
        'j1',
        'text',
        'Maya showed three wordmarks. The second one reads best on the bottle, so that is the one we draw properly.',
      ),
    ],
  },
  {
    id: 'hiring',
    title: 'Hiring a brand designer',
    fold: 'heart',
    tone: 'plum',
    blocks: [
      b('r1', 'text', 'Someone who draws letters for fun and can explain why a page works.'),
      b('r2', 'todo', 'Post the role', {isDone: true}),
      b('r3', 'todo', 'First calls with Nina and Jo'),
    ],
  },
  {
    id: 'reading',
    title: 'Reading list',
    fold: 'crane',
    tone: 'sage',
    isPrivate: true,
    blocks: [
      b('l1', 'todo', 'The Shape of Design', {isDone: true}),
      b('l2', 'todo', 'In Praise of Shadows'),
      b('l3', 'todo', 'A Pattern Language, the kitchen chapters'),
    ],
  },
  {
    id: 'pricing',
    title: 'Pricing, rough draft',
    fold: 'wheel',
    tone: 'ochre',
    isPrivate: true,
    blocks: [
      b(
        'p1',
        'text',
        'Two prices, not five. A small one for a mark and a system, a large one for everything after.',
      ),
    ],
  },
  {
    id: 'alder',
    title: 'Alder & Vine rebrand',
    fold: 'crane',
    tone: 'sage',
    parent: 'home',
    project: {status: 'doing', owner: 'Maya Chen', due: 'Jul 10'},
    blocks: [
      b('a1', 'text', 'A wine bar that wants to feel like a neighbor, not a cellar.'),
      b('a2', 'todo', 'Redraw the second wordmark', {isDone: true}),
      b('a3', 'todo', 'Labels for the four house wines'),
      b('a4', 'todo', 'Boards printed and trimmed'),
    ],
  },
  {
    id: 'site',
    title: 'Studio website',
    fold: 'plane',
    tone: 'clay',
    parent: 'home',
    project: {status: 'review', owner: 'Theo Park', due: 'Jul 14'},
    blocks: [b('s1', 'text', 'Three case studies, one page about us, and a phone number that works.')],
  },
  {
    id: 'harbor',
    title: 'Harborlight onboarding',
    fold: 'boat',
    tone: 'ink',
    parent: 'home',
    project: {status: 'doing', owner: 'Ana Ruiz', due: 'Jul 22'},
    blocks: [b('o1', 'text', 'Get a new skipper from download to first tide chart in under a minute.')],
  },
  {
    id: 'pell',
    title: 'Icons for Pell',
    fold: 'fish',
    tone: 'ochre',
    parent: 'home',
    project: {status: 'planned', owner: 'Sam Osei', due: 'Aug 4'},
    blocks: [b('i1', 'text', 'Forty icons, one line weight, all readable at 16 pixels.')],
  },
  {
    id: 'retro',
    title: 'Spring look back',
    fold: 'heart',
    tone: 'plum',
    parent: 'home',
    project: {status: 'done', owner: 'Maya Chen', due: 'Jun 26'},
    blocks: [b('t1', 'text', 'What we would do again: smaller teams, earlier printing, longer lunches.')],
  },
];

const STATUSES: Record<Status, string> = {
  planned: 'Planned',
  doing: 'In progress',
  review: 'In review',
  done: 'Done',
};
const STATUS_ORDER: Status[] = ['planned', 'doing', 'review', 'done'];
const FOLDS: Fold[] = ['house', 'boat', 'plane', 'crane', 'fish', 'heart', 'wheel', 'fox'];
const TONE_ORDER: Tone[] = ['clay', 'sage', 'ink', 'ochre', 'plum'];

const MENU: {kind: Kind; label: string; icon: LucideIcon}[] = [
  {kind: 'text', label: 'Text', icon: TextIcon},
  {kind: 'heading', label: 'Heading', icon: Heading2Icon},
  {kind: 'todo', label: 'To-do', icon: ListChecksIcon},
  {kind: 'toggle', label: 'Toggle', icon: ChevronRightIcon},
  {kind: 'callout', label: 'Callout', icon: MegaphoneIcon},
  {kind: 'projects', label: 'Projects', icon: SquareKanbanIcon},
];

/** Light, middle, and shadow side of the same sheet of paper. */
const TONES: Record<Tone, [string, string, string]> = {
  clay: ['#F0A47E', '#D97A50', '#B0573A'],
  sage: ['#B4CBA0', '#87A878', '#5D8159'],
  ink: ['#A5B9DC', '#7590C2', '#4F69A0'],
  ochre: ['#F5CF7E', '#DFAE4C', '#B5842E'],
  plum: ['#D9ACCB', '#B77DA6', '#8C567E'],
};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 900px)';
const PHONE = '@media (max-width: 600px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#8F4A24, #EBAA7F)',
  '--color-on-accent': 'light-dark(#FFFFFF, #351704)',
  '--color-text-accent': 'light-dark(#8F4A24, #EBAA7F)',
  '--color-icon-accent': 'light-dark(#8F4A24, #EBAA7F)',
  '--color-background-body': 'light-dark(#FFFFFF, #191715)',
  '--color-background-surface': 'light-dark(#FFFFFF, #3B3530)',
  '--color-background-popover': 'light-dark(#FFFFFF, #2A2623)',
  '--color-text-primary': 'light-dark(#26211D, #F1ECE7)',
  '--color-text-secondary': 'light-dark(#70675F, #ADA299)',
  '--color-border': 'light-dark(#ECE6DF, #35302C)',
  '--color-neutral': 'light-dark(#F0EAE3, #2B2724)',
  '--color-background-muted': 'light-dark(#F0EAE3, #2B2724)',
  '--fn-side': 'light-dark(#F8F5F1, #211E1C)',
  '--fn-on': 'light-dark(#EDE5DB, #35302B)',
  '--fn-note': 'light-dark(#FBF0E4, #33281F)',
  '--fn-lane': 'light-dark(#F8F5F1, #211E1C)',
  '--fn-ghost': 'light-dark(#A89D93, #7A7068)',
  '--fn-planned': 'light-dark(#7C736B, #A69C93)',
  '--fn-doing': 'light-dark(#B4591F, #F0A06A)',
  '--fn-review': 'light-dark(#8C567E, #D9A0C8)',
  '--fn-done': 'light-dark(#47733F, #9CC68E)',
  '--fn-sky': 'light-dark(#FBE3CE, #2C2430)',
  '--fn-sun': 'light-dark(#F2A65A, #F0D3A2)',
  '--fn-a1': 'light-dark(#EBB79A, #54405A)',
  '--fn-a2': 'light-dark(#D99574, #443349)',
  '--fn-b1': 'light-dark(#C97A5B, #6B4048)',
  '--fn-b2': 'light-dark(#A95C44, #50303A)',
  '--fn-c1': 'light-dark(#8FA583, #46543F)',
  '--fn-c2': 'light-dark(#6D8767, #364331)',
  '--fn-d1': 'light-dark(#5C7464, #2B3A33)',
  '--fn-d2': 'light-dark(#466054, #212E29)',
} as CSSProperties;

const drop = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-4px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateColumns: {default: '260px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    height: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- tree ----
  rail: {display: {default: 'block', [NARROW]: 'none'}, minHeight: 0},
  tree: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    boxSizing: 'border-box',
    backgroundColor: 'var(--fn-side)',
    paddingInline: 10,
    paddingBlockStart: 12,
    paddingBlockEnd: 12,
  },
  space: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 40,
    paddingInline: 8,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  find: {paddingBlockStart: 8, paddingBlockEnd: 4},
  treeScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  section: {
    marginBlockStart: 16,
    marginBlockEnd: 4,
    paddingInline: 8,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  item: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    height: 34,
    borderRadius: 9,
    paddingInlineEnd: 2,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  itemOn: {backgroundColor: 'var(--fn-on)', fontWeight: 600},
  itemIn: {paddingInlineStart: 20},
  itemMain: {
    flexGrow: 1,
    minWidth: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    height: '100%',
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  cut: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  twist: {
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  turn: {
    display: 'grid',
    transitionProperty: 'transform',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  turned: {transform: 'rotate(90deg)'},
  nothing: {
    paddingInline: 8,
    paddingBlock: 12,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },

  // ---- bar ----
  main: {display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0},
  bar: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    height: 52,
    paddingInlineStart: {default: 20, [NARROW]: 8},
    paddingInlineEnd: 12,
  },
  menu: {display: {default: 'none', [NARROW]: 'block'}},
  path: {
    flexGrow: 1,
    minWidth: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    fontSize: 15,
    lineHeight: '20px',
  },
  crumb: {
    minWidth: 0,
    paddingInline: 8,
    height: 32,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 15,
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  crumbNow: {paddingInline: 8, color: 'var(--color-text-primary)'},
  slash: {color: 'var(--fn-ghost)'},

  // ---- paper ----
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden'},
  cover: {display: 'block', width: '100%', height: {default: 208, [PHONE]: 148}},
  column: {
    boxSizing: 'border-box',
    maxWidth: 808,
    marginInline: 'auto',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlockEnd: 40,
  },
  columnPlain: {paddingBlockStart: 48},
  badge: {
    display: 'grid',
    placeItems: 'center',
    width: 84,
    height: 84,
    padding: 0,
    borderWidth: 0,
    borderRadius: 24,
    backgroundColor: 'var(--color-background-body)',
    cursor: 'pointer',
    outlineOffset: 2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  badgeLift: {marginBlockStart: -44, marginInlineStart: -10, position: 'relative'},
  badgePlain: {marginInlineStart: -10},
  folds: {display: 'grid', gridTemplateColumns: 'repeat(4, 52px)', gap: 4},
  foldPick: {
    display: 'grid',
    placeItems: 'center',
    height: 52,
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  foldOn: {backgroundColor: 'var(--fn-on)'},
  sheet: (size: number) => ({display: 'block', width: size, height: size, flexShrink: 0}),

  write: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '28px',
    '::placeholder': {color: 'var(--fn-ghost)', opacity: 1},
  },
  title: {
    marginBlockStart: 8,
    marginBlockEnd: 16,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 42, [PHONE]: 34},
    lineHeight: {default: '50px', [PHONE]: '42px'},
    fontWeight: 750,
    letterSpacing: '-0.03em',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '96px 1fr',
    alignItems: 'center',
    rowGap: 4,
    marginBlockEnd: 20,
    fontSize: 16,
    lineHeight: '22px',
  },
  factName: {color: 'var(--color-text-secondary)'},
  fact: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 36},

  // ---- blocks ----
  block: {position: 'relative', paddingBlock: 4},
  heading: {
    paddingBlockStart: 24,
    fontFamily: 'var(--font-family-heading)',
  },
  headingText: {fontSize: 23, lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em'},
  callout: {
    display: 'flex',
    gap: 14,
    marginBlock: 6,
    paddingBlock: 16,
    paddingInline: 18,
    borderRadius: 16,
    backgroundColor: 'var(--fn-note)',
  },
  calloutMark: {flexShrink: 0, paddingBlockStart: 2},
  line: {display: 'flex', gap: 10},
  tick: {
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    marginInlineStart: -4,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  box: {
    display: 'grid',
    placeItems: 'center',
    width: 20,
    height: 20,
    boxSizing: 'border-box',
    borderRadius: 6,
    borderWidth: 1.75,
    borderStyle: 'solid',
    borderColor: 'var(--fn-ghost)',
    color: 'var(--color-on-accent)',
  },
  boxOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)'},
  struck: {
    color: 'var(--color-text-secondary)',
    textDecorationLine: 'line-through',
    textDecorationThickness: 1,
  },
  inside: {paddingInlineStart: 34, color: 'var(--color-text-secondary)', paddingBlockStart: 2},
  rest: {
    display: 'block',
    width: '100%',
    minHeight: 120,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'text',
    textAlign: 'start',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '28px',
    color: 'var(--fn-ghost)',
    outline: 'none',
  },
  restText: {
    display: 'block',
    height: 120,
    paddingBlockStart: 4,
    opacity: {
      default: 0,
      ':is(button:focus-visible *)': 1,
      [HOVER]: {default: 0, ':is(button:hover *)': 1, ':is(button:focus-visible *)': 1},
    },
  },
  restNew: {opacity: 1},
  slashMenu: {
    position: 'absolute',
    zIndex: 5,
    insetBlockStart: '100%',
    insetInlineStart: 0,
    width: 232,
    padding: 6,
    borderRadius: 16,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: drop, [REDUCED]: 'none'},
    animationDuration: '140ms',
  },
  choice: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    height: 40,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    textAlign: 'start',
    cursor: 'pointer',
  },
  choiceOn: {backgroundColor: 'var(--fn-on)'},

  // ---- projects ----
  projects: {paddingBlockStart: 20, paddingBlockEnd: 4},
  projectsTop: {display: 'flex', alignItems: 'center', gap: 8, marginBlockEnd: 8, marginInlineEnd: -8},
  projectsTitle: {flexGrow: 1, margin: 0, fontFamily: 'var(--font-family-heading)'},
  rows: {listStyle: 'none', margin: 0, padding: 0, marginInline: -10},
  record: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 150px 150px 60px', [PHONE]: 'minmax(0, 1fr) 40px 28px'},
    alignItems: 'center',
    minHeight: 48,
    paddingInline: 10,
    borderRadius: 12,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  open: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
    minHeight: 48,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 8,
    outlineOffset: 2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  state: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    marginInlineStart: -8,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  stateWord: {display: {default: 'inline', [PHONE]: 'none'}},
  owner: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, fontSize: 15, lineHeight: '20px'},
  ownerWord: {display: {default: 'inline', [PHONE]: 'none'}},
  due: {
    display: {default: 'block', [PHONE]: 'none'},
    textAlign: 'end',
    fontSize: 15,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  board: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(4, 210px)'},
    gap: 10,
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    marginInline: {default: 0, [PHONE]: -16},
    paddingInline: {default: 0, [PHONE]: 16},
    scrollbarWidth: 'none',
  },
  lane: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    minHeight: 250,
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'var(--fn-lane)',
  },
  laneOver: {backgroundColor: 'var(--fn-on)'},
  laneTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 32,
    paddingInline: 6,
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
  },
  laneCount: {
    marginInlineStart: 'auto',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  card: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
    cursor: 'grab',
  },
  cardOpen: {
    display: 'grid',
    gap: 8,
    width: '100%',
    alignItems: 'start',
    justifyItems: 'start',
    fontSize: 15,
    lineHeight: '20px',
  },
  cardFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBlockStart: 10,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  gone: {
    position: 'fixed',
    zIndex: 10,
    insetBlockEnd: 20,
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInlineStart: 18,
    paddingInlineEnd: 8,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 15,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
  },
});

// ============= PAPER =============

const FACETS: Record<Fold, [string, 0 | 1 | 2][]> = {
  house: [
    ['24,5 45,25 24,25', 1],
    ['24,5 24,25 3,25', 0],
    ['9,25 24,25 24,43 9,43', 1],
    ['24,25 39,25 39,43 24,43', 2],
  ],
  boat: [
    ['23,5 23,27 8,27', 0],
    ['23,5 37,27 23,27', 1],
    ['3,30 24,30 24,43 13,43', 1],
    ['24,30 45,30 35,43 24,43', 2],
  ],
  plane: [
    ['3,23 45,5 20,30', 0],
    ['20,30 45,5 31,43', 1],
    ['20,30 20,43 26,36', 2],
  ],
  crane: [
    ['2,17 18,29 13,34', 2],
    ['13,29 22,4 33,30', 0],
    ['13,30 35,30 24,43', 1],
    ['32,31 40,9 37,33', 2],
    ['40,9 47,16 39,14', 1],
  ],
  fish: [
    ['3,24 20,10 20,24', 0],
    ['3,24 20,24 20,38', 1],
    ['20,10 35,24 20,24', 1],
    ['20,24 35,24 20,38', 2],
    ['32,24 45,13 41,24 45,35', 0],
  ],
  heart: [
    ['4,20 13,8 24,17', 0],
    ['4,20 24,17 24,43', 1],
    ['24,17 35,8 44,20', 1],
    ['24,17 44,20 24,43', 2],
  ],
  wheel: [
    ['24,24 24,3 38,9', 0],
    ['24,24 45,24 39,38', 2],
    ['24,24 24,45 10,39', 1],
    ['24,24 3,24 9,10', 2],
    ['24,24 38,9 38,24', 1],
    ['24,24 39,38 24,38', 0],
    ['24,24 10,39 10,24', 2],
    ['24,24 9,10 24,10', 1],
  ],
  fox: [
    ['5,5 20,19 7,27', 0],
    ['43,5 28,19 41,27', 1],
    ['7,27 20,19 28,19 41,27 24,33', 0],
    ['7,27 24,33 24,44', 1],
    ['41,27 24,33 24,44', 2],
  ],
};

function Paper({fold, tone, size}: {fold: Fold; tone: Tone; size: number}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...stylex.props(s.sheet(size))}>
      {FACETS[fold].map(([points, side]) => (
        <polygon
          key={points}
          points={points}
          fill={TONES[tone][side]}
          stroke={TONES[tone][side]}
          strokeWidth="0.6"
        />
      ))}
    </svg>
  );
}

function Cover() {
  return (
    <svg
      viewBox="0 0 1200 208"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      {...stylex.props(s.cover)}>
      <rect x="-400" width="2000" height="208" fill="var(--fn-sky)" />
      <path d="M744 34h52l26 26v52l-26 26h-52l-26-26V60z" fill="var(--fn-sun)" />
      <path
        d="M770 86 796 34l26 26zM770 86l52 26-26 26zM770 86l-26 52-26-26zM770 86l-52-26 26-26z"
        fill="#fff"
        opacity="0.16"
      />
      <path
        d="M-400 208V120l160-60 130 80 170-96 120 100 150-84 130 70 180-110 150 120 160-80 160 90 170-100 320 130v28z"
        fill="var(--fn-a1)"
      />
      <path
        d="m60 44 120 100-60 64H20zM330 60l130 70-40 78H300zM640 20l150 120-60 68H600zM950 60l160 90-50 58H920z"
        fill="var(--fn-a2)"
      />
      <path
        d="M-400 208v-40l220-70 180 70 210-86 190 92 220-100 180 104 210-90 240 96 350-70v94z"
        fill="var(--fn-b1)"
      />
      <path
        d="m210 82 190 92-70 34H190zM620 74l180 104-90 30H590zM1010 88l240 96-90 24H980zM-180 98 0 168l-60 40h-140z"
        fill="var(--fn-b2)"
      />
      <path d="M-400 208v-20l330-50 260 52 300-62 280 62 300-52 530 50v20z" fill="var(--fn-c1)" />
      <path
        d="m490 128 280 62-150 18H450zM1070 138l400 40-160 30h-280zM-70 138l260 52-110 18h-190z"
        fill="var(--fn-c2)"
      />
      <g transform="translate(420 26)">
        <path d="m0 26 34 18-10 10z" fill="#E9D9C6" />
        <path d="m26 44 18-44 26 44z" fill="#FFFAF2" />
        <path d="M26 44h46L48 66z" fill="#F0E2D0" />
        <path d="m66 46 22-30-10 34z" fill="#DCC7AF" />
        <path d="m88 16 14 9-15-2z" fill="#C98A62" />
      </g>
      <g transform="translate(530 74) scale(0.42)">
        <path d="m0 26 34 18-10 10z" fill="#E9D9C6" />
        <path d="m26 44 18-44 26 44z" fill="#FFFAF2" />
        <path d="M26 44h46L48 66z" fill="#F0E2D0" />
        <path d="m66 46 22-30-10 34z" fill="#DCC7AF" />
        <path d="m88 16 14 9-15-2z" fill="#C98A62" />
      </g>
    </svg>
  );
}

function StatusMark({status}: {status: Status}) {
  const color = \`var(--fn-\${status})\`;
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" style={{flexShrink: 0}}>
      <circle
        cx="9"
        cy="9"
        r="7"
        fill={status === 'done' ? color : 'none'}
        stroke={color}
        strokeWidth="2"
        strokeDasharray={status === 'planned' ? '2.6 2.9' : undefined}
      />
      {status === 'doing' && <path d="M9 5a4 4 0 0 1 0 8z" fill={color} />}
      {status === 'review' && <path d="M9 5a4 4 0 1 1-4 4h4z" fill={color} />}
      {status === 'done' && (
        <path
          d="m5.8 9.2 2.3 2.3 4.2-4.6"
          fill="none"
          stroke="var(--color-background-body)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

// ============= EDITOR PARTS =============

interface WriteProps {
  value: string;
  label: string;
  placeholder?: string;
  xstyle?: stylex.StyleXStyles;
  isFocused?: boolean;
  onChange: (value: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}
/** A textarea that is always exactly as tall as its words. */
function Write({
  value,
  label,
  placeholder,
  xstyle,
  isFocused,
  onChange,
  onKeyDown,
  onFocus,
  onBlur,
}: WriteProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const fit = () => {
      node.style.height = '0px';
      node.style.height = \`\${node.scrollHeight}px\`;
    };
    fit();
    window.addEventListener('resize', fit);
    void document.fonts?.ready.then(fit);
    return () => window.removeEventListener('resize', fit);
  }, [value]);
  useEffect(() => {
    if (isFocused && document.activeElement !== ref.current) ref.current?.focus();
  }, [isFocused]);
  return (
    <textarea
      ref={ref}
      rows={1}
      spellCheck={false}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={event => onChange(event.target.value.replace(/\\n/g, ' '))}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      {...stylex.props(s.write, xstyle)}
    />
  );
}

function StatusMenu({
  status,
  onPick,
  children,
}: {
  status: Status;
  onPick: (status: Status) => void;
  children?: ReactNode;
}) {
  return (
    <DropdownMenu
      menuWidth={190}
      items={STATUS_ORDER.map(item => ({
        id: item,
        label: STATUSES[item],
        icon: <StatusMark status={item} />,
        endContent: item === status ? <Icon icon={CheckIcon} size="sm" /> : undefined,
        onClick: () => onPick(item),
      }))}
      renderTrigger={props => (
        <button
          type="button"
          aria-label={\`Status: \${STATUSES[status]}\`}
          {...props}
          {...stylex.props(s.state)}>
          <StatusMark status={status} />
          {children}
        </button>
      )}
    />
  );
}

interface ProjectsProps {
  projects: Page[];
  onOpen: (id: string) => void;
  onStatus: (id: string, status: Status) => void;
  onAdd: () => void;
}
function Projects({projects, onOpen, onStatus, onAdd}: ProjectsProps) {
  const [view, setView] = useState('table');
  const [over, setOver] = useState<Status | null>(null);
  return (
    <section aria-label="Projects" {...stylex.props(s.projects)}>
      <div {...stylex.props(s.projectsTop)}>
        <h2 {...stylex.props(s.projectsTitle, s.headingText)}>Projects</h2>
        <SegmentedControl label="Projects view" value={view} onChange={setView}>
          <SegmentedControlItem value="table" label="Table" />
          <SegmentedControlItem value="board" label="Board" />
        </SegmentedControl>
        <IconButton
          label="New project"
          variant="ghost"
          icon={<Icon icon={PlusIcon} size="sm" />}
          onClick={onAdd}
        />
      </div>
      {view === 'table' ? (
        <ul {...stylex.props(s.rows)}>
          {projects.map(page => {
            const project = page.project;
            if (!project) return null;
            return (
              <li key={page.id} {...stylex.props(s.record)}>
                <button type="button" onClick={() => onOpen(page.id)} {...stylex.props(s.open)}>
                  <Paper fold={page.fold} tone={page.tone} size={24} />
                  <span {...stylex.props(s.cut)}>{page.title || 'Untitled'}</span>
                </button>
                <span>
                  <StatusMenu status={project.status} onPick={status => onStatus(page.id, status)}>
                    <span {...stylex.props(s.stateWord)}>{STATUSES[project.status]}</span>
                  </StatusMenu>
                </span>
                <span {...stylex.props(s.owner)}>
                  <Avatar name={project.owner} size={24} />
                  <span {...stylex.props(s.cut, s.ownerWord)}>{project.owner}</span>
                </span>
                <span {...stylex.props(s.due)}>{project.due}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div {...stylex.props(s.board)}>
          {STATUS_ORDER.map(status => {
            const cards = projects.filter(page => page.project?.status === status);
            return (
              <div
                key={status}
                onDragOver={event => {
                  event.preventDefault();
                  setOver(status);
                }}
                onDragLeave={() => setOver(null)}
                onDrop={event => {
                  event.preventDefault();
                  setOver(null);
                  onStatus(event.dataTransfer.getData('text/plain'), status);
                }}
                {...stylex.props(s.lane, over === status && s.laneOver)}>
                <div {...stylex.props(s.laneTop)}>
                  <StatusMark status={status} />
                  {STATUSES[status]}
                  <span {...stylex.props(s.laneCount)}>{cards.length}</span>
                </div>
                {cards.map(page => (
                  <div
                    key={page.id}
                    draggable
                    onDragStart={event => event.dataTransfer.setData('text/plain', page.id)}
                    {...stylex.props(s.card)}>
                    <button
                      type="button"
                      onClick={() => onOpen(page.id)}
                      {...stylex.props(s.open, s.cardOpen)}>
                      <Paper fold={page.fold} tone={page.tone} size={28} />
                      {page.title || 'Untitled'}
                    </button>
                    <div {...stylex.props(s.cardFoot)}>
                      {page.project?.due}
                      <Avatar name={page.project?.owner} size={24} />
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ============= PAGE =============

export default function NotesWorkspaceHome() {
  const [pages, setPages] = useState<Page[]>(PAGES);
  const [currentId, setCurrentId] = useState('home');
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(['home', 'meetings']));
  const [query, setQuery] = useState('');
  const [isTreeOpen, setIsTreeOpen] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [choice, setChoice] = useState(0);
  const [trash, setTrash] = useState<{was: Page[]; title: string} | null>(null);
  const [isFolding, setIsFolding] = useState(false);
  const nextRef = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);

  const page = pages.find(item => item.id === currentId) ?? pages[0];
  const projects = pages.filter(item => item.project);
  const isHome = page.id === 'home';

  useEffect(() => {
    if (!trash) return;
    const id = window.setTimeout(() => setTrash(null), 6000);
    return () => window.clearTimeout(id);
  }, [trash]);

  const patchPage = (id: string, patch: Partial<Page>) =>
    setPages(was => was.map(item => (item.id === id ? {...item, ...patch} : item)));
  const setBlocks = (next: (blocks: Block[]) => Block[]) =>
    setPages(was => was.map(item => (item.id === page.id ? {...item, blocks: next(item.blocks)} : item)));
  const patchBlock = (id: string, patch: Partial<Block>) =>
    setBlocks(blocks => blocks.map(item => (item.id === id ? {...item, ...patch} : item)));

  const go = (id: string) => {
    setCurrentId(id);
    setIsTreeOpen(false);
    setFocusId(null);
    scrollRef.current?.scrollTo({top: 0});
    const parent = pages.find(item => item.id === id)?.parent;
    if (parent) setOpenIds(was => new Set(was).add(parent));
  };
  const addPage = (rest: Partial<Page>) => {
    const n = nextRef.current++;
    const id = \`new-\${n}\`;
    setPages(was => [
      ...was,
      {
        id,
        title: '',
        fold: FOLDS[(n + 2) % FOLDS.length],
        tone: TONE_ORDER[n % TONE_ORDER.length],
        blocks: [],
        ...rest,
      },
    ]);
    if (rest.parent) setOpenIds(was => new Set(was).add(rest.parent as string));
    setCurrentId(id);
    setIsTreeOpen(false);
    setFocusId('title');
    scrollRef.current?.scrollTo({top: 0});
  };
  const addBlock = (after: string | null, kind: Kind, text = '') => {
    const id = \`b\${nextRef.current++}\`;
    setBlocks(blocks => {
      const at = after === null ? blocks.length : blocks.findIndex(item => item.id === after) + 1;
      return [...blocks.slice(0, at), {id, kind, text}, ...blocks.slice(at)];
    });
    setFocusId(id);
  };
  const convert = (block: Block, kind: Kind) => {
    patchBlock(block.id, {kind, text: kind === 'projects' ? 'Projects' : '', isOpen: kind === 'toggle'});
    setChoice(0);
    if (kind === 'projects') addBlock(block.id, 'text');
    else setFocusId(block.id);
  };
  const remove = () => {
    setTrash({was: pages, title: page.title || 'Untitled'});
    setPages(was => was.filter(item => item.id !== page.id && item.parent !== page.id));
    go(page.parent ?? 'home');
  };

  const choicesFor = (block: Block) =>
    block.text.startsWith('/')
      ? MENU.filter(item => item.label.toLowerCase().includes(block.text.slice(1).toLowerCase()))
      : [];

  const onType = (block: Block, value: string) => {
    if (block.kind === 'text') {
      if (value.startsWith('# ')) return patchBlock(block.id, {kind: 'heading', text: value.slice(2)});
      if (value.startsWith('[] ')) return patchBlock(block.id, {kind: 'todo', text: value.slice(3)});
      if (value.startsWith('> '))
        return patchBlock(block.id, {kind: 'toggle', text: value.slice(2), isOpen: true});
    }
    setChoice(0);
    patchBlock(block.id, {text: value});
  };
  const onKeys = (event: KeyboardEvent<HTMLTextAreaElement>, block: Block) => {
    const node = event.currentTarget;
    const choices = choicesFor(block);
    if (choices.length > 0) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const by = event.key === 'ArrowDown' ? 1 : -1;
        setChoice(was => (was + by + choices.length) % choices.length);
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        convert(block, choices[Math.min(choice, choices.length - 1)].kind);
        return;
      }
      if (event.key === 'Escape') {
        patchBlock(block.id, {text: ''});
        return;
      }
    }
    const written = page.blocks.filter(item => item.kind !== 'projects');
    const at = written.findIndex(item => item.id === block.id);
    if (event.key === 'Enter') {
      event.preventDefault();
      if (block.kind === 'todo' && !block.text) {
        patchBlock(block.id, {kind: 'text'});
        return;
      }
      const caret = node.selectionStart;
      patchBlock(block.id, {text: block.text.slice(0, caret)});
      addBlock(block.id, block.kind === 'todo' ? 'todo' : 'text', block.text.slice(caret));
    } else if (event.key === 'Backspace' && node.selectionEnd === 0 && !block.text) {
      event.preventDefault();
      if (block.kind !== 'text') patchBlock(block.id, {kind: 'text'});
      else {
        setBlocks(blocks => blocks.filter(item => item.id !== block.id));
        setFocusId(written[at - 1]?.id ?? 'title');
      }
    } else if (event.key === 'ArrowUp' && node.selectionStart === 0) {
      setFocusId(written[at - 1]?.id ?? 'title');
    } else if (event.key === 'ArrowDown' && node.selectionStart === block.text.length && written[at + 1]) {
      setFocusId(written[at + 1].id);
    }
  };

  // ---- tree ----
  const term = query.trim().toLowerCase();
  const matches = term
    ? pages.filter(item =>
        \`\${item.title} \${item.blocks.map(block => block.text).join(' ')}\`.toLowerCase().includes(term),
      )
    : [];
  const treeItem = (item: Page, isIn = false) => {
    const kids = term ? [] : pages.filter(kid => kid.parent === item.id && !kid.project);
    const isOpen = openIds.has(item.id);
    return (
      <li key={item.id}>
        <div {...stylex.props(s.item, isIn && s.itemIn, item.id === page.id && s.itemOn)}>
          <button
            type="button"
            aria-current={item.id === page.id ? 'page' : undefined}
            onClick={() => go(item.id)}
            {...stylex.props(s.itemMain)}>
            <Paper fold={item.fold} tone={item.tone} size={20} />
            <span {...stylex.props(s.cut)}>{item.title || 'Untitled'}</span>
          </button>
          {kids.length > 0 && (
            <button
              type="button"
              aria-expanded={isOpen}
              aria-label={\`Pages in \${item.title}\`}
              onClick={() =>
                setOpenIds(was => {
                  const next = new Set(was);
                  if (!next.delete(item.id)) next.add(item.id);
                  return next;
                })
              }
              {...stylex.props(s.twist)}>
              <span {...stylex.props(s.turn, isOpen && s.turned)}>
                <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
              </span>
            </button>
          )}
        </div>
        {isOpen && kids.length > 0 && (
          <ul {...stylex.props(s.rows)} style={{marginInline: 0}}>
            {kids.map(kid => treeItem(kid, true))}
          </ul>
        )}
      </li>
    );
  };
  const roots = pages.filter(item => !item.parent);
  const starred = pages.filter(item => item.isStarred);
  const group = (name: string, items: Page[]) =>
    items.length > 0 && (
      <section aria-label={name}>
        <div {...stylex.props(s.section)}>{name}</div>
        <ul {...stylex.props(s.rows)} style={{marginInline: 0}}>
          {items.map(item => treeItem(item))}
        </ul>
      </section>
    );
  const tree = (
    <nav aria-label="Pages" {...stylex.props(s.tree)}>
      <div {...stylex.props(s.space)}>
        <Paper fold="wheel" tone="clay" size={26} />
        Foldnote
      </div>
      <div {...stylex.props(s.find)}>
        <TextInput
          label="Search pages"
          isLabelHidden
          startIcon={SearchIcon}
          hasClear
          width="100%"
          placeholder="Search"
          value={query}
          onChange={setQuery}
        />
      </div>
      <div {...stylex.props(s.treeScroll)}>
        {term ? (
          matches.length > 0 ? (
            group(matches.length === 1 ? '1 page' : \`\${matches.length} pages\`, matches)
          ) : (
            <p {...stylex.props(s.nothing)}>No page mentions “{query.trim()}”.</p>
          )
        ) : (
          <>
            {starred.length > 1 &&
              group(
                'Starred',
                starred.filter(item => item.id !== 'home'),
              )}
            {group(
              'Studio',
              roots.filter(item => !item.isPrivate),
            )}
            {group(
              'Only you',
              roots.filter(item => item.isPrivate),
            )}
          </>
        )}
      </div>
      <Button
        label="New page"
        size="lg"
        variant="secondary"
        width="100%"
        icon={<Icon icon={PlusIcon} size="sm" />}
        onClick={() => addPage({isPrivate: page.isPrivate})}
      />
    </nav>
  );

  const parent = page.parent ? pages.find(item => item.id === page.parent) : undefined;

  const renderBlock = (block: Block) => {
    if (block.kind === 'projects') {
      return (
        <Projects
          key={block.id}
          projects={projects}
          onOpen={go}
          onStatus={(id, status) => {
            const project = pages.find(item => item.id === id)?.project;
            if (project) patchPage(id, {project: {...project, status}});
          }}
          onAdd={() =>
            addPage({parent: 'home', project: {status: 'planned', owner: 'Maya Chen', due: 'Aug 14'}})
          }
        />
      );
    }
    const choices = focusId === block.id ? choicesFor(block) : [];
    const write = (
      <Write
        label={block.kind === 'todo' ? 'To-do' : block.kind === 'heading' ? 'Heading' : 'Text'}
        value={block.text}
        placeholder={
          block.kind === 'heading'
            ? 'Heading'
            : block.kind === 'todo'
              ? 'To-do'
              : block.kind === 'toggle'
                ? 'Toggle'
                : block.kind === 'callout'
                  ? 'Say it once, up here'
                  : focusId === block.id
                    ? 'Write, or press / for blocks'
                    : ''
        }
        isFocused={focusId === block.id}
        onFocus={() => setFocusId(block.id)}
        onChange={value => onType(block, value)}
        onKeyDown={event => onKeys(event, block)}
        xstyle={[
          block.kind === 'heading' && s.headingText,
          block.kind === 'todo' && block.isDone && s.struck,
        ]}
      />
    );
    return (
      <div key={block.id} {...stylex.props(s.block, block.kind === 'heading' && s.heading)}>
        {block.kind === 'callout' ? (
          <div {...stylex.props(s.callout)}>
            <span {...stylex.props(s.calloutMark)}>
              <Paper fold="crane" tone="clay" size={26} />
            </span>
            {write}
          </div>
        ) : block.kind === 'todo' ? (
          <div {...stylex.props(s.line)}>
            <button
              type="button"
              role="checkbox"
              aria-checked={Boolean(block.isDone)}
              aria-label={block.text || 'To-do'}
              onClick={() => patchBlock(block.id, {isDone: !block.isDone})}
              {...stylex.props(s.tick)}>
              <span {...stylex.props(s.box, block.isDone && s.boxOn)}>
                {block.isDone && <Icon icon={CheckIcon} size="xsm" color="inherit" />}
              </span>
            </button>
            {write}
          </div>
        ) : block.kind === 'toggle' ? (
          <>
            <div {...stylex.props(s.line)}>
              <button
                type="button"
                aria-expanded={Boolean(block.isOpen)}
                aria-label={\`Show what is inside \${block.text}\`}
                onClick={() => patchBlock(block.id, {isOpen: !block.isOpen})}
                {...stylex.props(s.tick)}>
                <span {...stylex.props(s.turn, block.isOpen && s.turned)}>
                  <Icon icon={ChevronRightIcon} size="sm" />
                </span>
              </button>
              {write}
            </div>
            {block.isOpen && (
              <div {...stylex.props(s.inside)}>
                <Write
                  label="Inside the toggle"
                  placeholder="Tucked in here"
                  value={block.inside ?? ''}
                  onChange={inside => patchBlock(block.id, {inside})}
                />
              </div>
            )}
          </>
        ) : (
          write
        )}
        {choices.length > 0 && (
          <div role="listbox" aria-label="Blocks" {...stylex.props(s.slashMenu)}>
            {choices.map((item, i) => (
              <button
                key={item.kind}
                type="button"
                role="option"
                aria-selected={i === choice}
                tabIndex={-1}
                onMouseDown={event => event.preventDefault()}
                onMouseEnter={() => setChoice(i)}
                onClick={() => convert(block, item.kind)}
                {...stylex.props(s.choice, i === choice && s.choiceOn)}>
                <Icon icon={item.icon} size="sm" color="secondary" />
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <aside {...stylex.props(s.rail)}>{tree}</aside>
      <Drawer
        label="Pages"
        isOpen={isTreeOpen}
        onOpenChange={setIsTreeOpen}
        side="start"
        width={300}
        padding={0}
        style={brandVars}>
        {tree}
      </Drawer>

      <main {...stylex.props(s.main)}>
        <div {...stylex.props(s.bar)}>
          <span {...stylex.props(s.menu)}>
            <IconButton
              label="Pages"
              variant="ghost"
              size="lg"
              icon={<Icon icon={MenuIcon} size="sm" />}
              onClick={() => setIsTreeOpen(true)}
            />
          </span>
          <nav aria-label="Path" {...stylex.props(s.path)}>
            {parent && (
              <>
                <button type="button" onClick={() => go(parent.id)} {...stylex.props(s.crumb, s.cut)}>
                  {parent.title}
                </button>
                <span aria-hidden="true" {...stylex.props(s.slash)}>
                  /
                </span>
              </>
            )}
            <span aria-current="page" {...stylex.props(s.crumbNow, s.cut)}>
              {page.title || 'Untitled'}
            </span>
          </nav>
          {!isHome && (
            <>
              <IconButton
                label={page.isStarred ? 'Remove star' : 'Star this page'}
                variant="ghost"
                aria-pressed={Boolean(page.isStarred)}
                icon={<Icon icon={StarIcon} size="sm" color={page.isStarred ? 'accent' : 'primary'} />}
                onClick={() => patchPage(page.id, {isStarred: !page.isStarred})}
              />
              <IconButton
                label="Move to trash"
                variant="ghost"
                icon={<Icon icon={Trash2Icon} size="sm" />}
                onClick={remove}
              />
            </>
          )}
        </div>

        <div ref={scrollRef} {...stylex.props(s.scroll)}>
          {isHome && <Cover />}
          <div {...stylex.props(s.column, !isHome && s.columnPlain)}>
            <Popover
              label="Pick a fold"
              isOpen={isFolding}
              onOpenChange={setIsFolding}
              alignment="start"
              style={brandVars}
              content={
                <div {...stylex.props(s.folds)}>
                  {FOLDS.map(fold => (
                    <button
                      key={fold}
                      type="button"
                      aria-label={fold}
                      aria-pressed={fold === page.fold}
                      onClick={() => {
                        patchPage(page.id, {fold});
                        setIsFolding(false);
                      }}
                      {...stylex.props(s.foldPick, fold === page.fold && s.foldOn)}>
                      <Paper fold={fold} tone={page.tone} size={34} />
                    </button>
                  ))}
                </div>
              }>
              {trigger => (
                <button
                  type="button"
                  aria-label="Change the page icon"
                  {...trigger}
                  {...stylex.props(s.badge, isHome ? s.badgeLift : s.badgePlain)}>
                  <Paper fold={page.fold} tone={page.tone} size={64} />
                </button>
              )}
            </Popover>
            <Write
              key={page.id}
              label="Page title"
              placeholder="Untitled"
              value={page.title}
              isFocused={focusId === 'title'}
              onFocus={() => setFocusId('title')}
              onChange={title => patchPage(page.id, {title})}
              onKeyDown={event => {
                if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
                event.preventDefault();
                const first = page.blocks.find(item => item.kind !== 'projects');
                if (event.key === 'ArrowDown' && first) setFocusId(first.id);
                else if (first && !first.text) setFocusId(first.id);
                else {
                  const id = \`b\${nextRef.current++}\`;
                  setBlocks(blocks => [{id, kind: 'text', text: ''}, ...blocks]);
                  setFocusId(id);
                }
              }}
              xstyle={s.title}
            />
            {page.project && (
              <div {...stylex.props(s.facts)}>
                <span {...stylex.props(s.factName)}>Status</span>
                <span {...stylex.props(s.fact)}>
                  <StatusMenu
                    status={page.project.status}
                    onPick={status =>
                      page.project && patchPage(page.id, {project: {...page.project, status}})
                    }>
                    {STATUSES[page.project.status]}
                  </StatusMenu>
                </span>
                <span {...stylex.props(s.factName)}>Owner</span>
                <span {...stylex.props(s.fact)}>
                  <Avatar name={page.project.owner} size={24} />
                  {page.project.owner}
                </span>
                <span {...stylex.props(s.factName)}>Due</span>
                <span {...stylex.props(s.fact)}>{page.project.due}</span>
              </div>
            )}
            {page.blocks.map(renderBlock)}
            <button
              type="button"
              aria-label="Add a block at the end"
              onClick={() => {
                const last = page.blocks[page.blocks.length - 1];
                if (last && last.kind === 'text' && !last.text) setFocusId(last.id);
                else addBlock(null, 'text');
              }}
              {...stylex.props(s.rest)}>
              <span {...stylex.props(s.restText, page.blocks.length === 0 && s.restNew)}>
                Write, or press / for blocks
              </span>
            </button>
          </div>
        </div>
      </main>

      {trash && (
        <div role="status" {...stylex.props(s.gone)}>
          {trash.title} is in the trash
          <Button
            label="Undo"
            variant="ghost"
            onClick={() => {
              setPages(trash.was);
              setTrash(null);
            }}
          />
        </div>
      )}
    </div>
  );
}
`;export{e as default};