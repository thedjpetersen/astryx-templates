var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Design Collaboration Home: a design team's files, with whoever is inside them
 * right now drawn on top.
 *
 * Frame: LayoutPanel start 232 (mark, places, projects) | LayoutContent: the
 * file people are working in now, then every file as a picture of its canvas |
 * LayoutPanel end 332: the chosen file, or what the team has been doing.
 *
 * Joining puts your own cursor on the live canvas. Choosing a file opens its
 * people, its branch, and its open comments. Merging a branch, resolving a
 * comment, and taking a library update each change the counts everywhere and
 * add a line to the activity list.
 *
 * Responsive contract:
 * - >=1200px: projects, files, and details side by side.
 * - 860-1199px: details open in a drawer.
 * - <860px: projects become a Selector above the files; two files per row, then
 *   one below 480px.
 *
 * Color: chrome is ink on paper so the canvases and cursors carry the color.
 * Canvas art is drawn in fixed colors because it is the team's work.
 *
 * Fixture policy: one Tuesday in July 2026. No clocks, randomness, or network
 * images.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  ClockIcon,
  GitBranchIcon,
  LayoutGridIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type PersonId = 'ines' | 'theo' | 'mara' | 'jun' | 'priya' | 'sam';
const PEOPLE: Record<PersonId, {name: string; first: string; color: string}> = {
  ines: {name: 'Ines Duarte', first: 'Ines', color: '#0B74D1'},
  theo: {name: 'Theo Park', first: 'Theo', color: '#CE2F36'},
  mara: {name: 'Mara Voss', first: 'Mara', color: '#8E4EC6'},
  jun: {name: 'Jun Abe', first: 'Jun', color: '#0E8A5F'},
  priya: {name: 'Priya Nair', first: 'Priya', color: '#B4560F'},
  sam: {name: 'Sam Okoro', first: 'Sam', color: '#C2298A'},
};
const ME: PersonId = 'ines';

type ProjectId = 'app' | 'brand' | 'site' | 'drafts';
const PROJECTS: Array<{id: ProjectId; name: string; color: string}> = [
  {id: 'app', name: 'Ferry app', color: '#0D99FF'},
  {id: 'brand', name: 'Brand refresh', color: '#E5484D'},
  {id: 'site', name: 'Website', color: '#0E8A5F'},
  {id: 'drafts', name: 'My drafts', color: '#8A8F98'},
];
const projectOf = (id: ProjectId) => PROJECTS.find(project => project.id === id)!;

type ArtId =
  | 'phones'
  | 'icons'
  | 'poster'
  | 'charts'
  | 'colors'
  | 'landing'
  | 'type'
  | 'harbor'
  | 'flow'
  | 'tickets'
  | 'blank';

interface Comment {
  id: string;
  by: PersonId;
  text: string;
  when: string;
}
interface FileItem {
  id: string;
  name: string;
  project: ProjectId;
  art: ArtId;
  /** Minutes since the last edit, for sorting. */
  age: number;
  edited: string;
  by: PersonId;
  here: PersonId[];
  isStarred?: boolean;
  branch?: {name: string; by: PersonId; note: string};
  comments: Comment[];
}

const FILES: FileItem[] = [
  {
    id: 'boarding',
    name: 'Boarding screens',
    project: 'app',
    art: 'phones',
    age: 0,
    edited: 'now',
    by: 'theo',
    here: ['theo', 'mara', 'priya'],
    isStarred: true,
    comments: [
      {
        id: 'c1',
        by: 'priya',
        text: 'The gate number is the first thing people look for. Can it be the biggest thing here?',
        when: '12 min',
      },
      {id: 'c2', by: 'theo', text: 'Trying the code on a white card so it scans at night.', when: '26 min'},
    ],
  },
  {
    id: 'tickets',
    name: 'Ticket types',
    project: 'app',
    art: 'tickets',
    age: 18,
    edited: '18 min ago',
    by: 'jun',
    here: ['jun'],
    branch: {
      name: 'Bikes and dogs',
      by: 'jun',
      note: 'Adds two add-on tickets and moves the price to the stub.',
    },
    comments: [
      {id: 'c3', by: 'mara', text: 'Love the dog. Is it a separate fare or free?', when: '40 min'},
    ],
  },
  {
    id: 'icons',
    name: 'Icon set',
    project: 'brand',
    art: 'icons',
    age: 55,
    edited: '1 hour ago',
    by: 'mara',
    here: [],
    isStarred: true,
    comments: [],
  },
  {
    id: 'poster',
    name: 'Summer timetable poster',
    project: 'brand',
    art: 'poster',
    age: 130,
    edited: '2 hours ago',
    by: 'sam',
    here: ['sam'],
    comments: [
      {id: 'c4', by: 'ines', text: 'Print needs 3 mm of bleed on the sun.', when: '1 hour'},
    ],
  },
  {
    id: 'landing',
    name: 'Home page',
    project: 'site',
    art: 'landing',
    age: 210,
    edited: '3 hours ago',
    by: 'priya',
    here: [],
    branch: {
      name: 'Shorter headline',
      by: 'priya',
      note: 'One line instead of two, and the search moves above the fold.',
    },
    comments: [],
  },
  {
    id: 'flow',
    name: 'Missed boat flow',
    project: 'app',
    art: 'flow',
    age: 1500,
    edited: 'yesterday',
    by: 'ines',
    here: [],
    comments: [
      {
        id: 'c5',
        by: 'theo',
        text: 'What happens if the next boat is full too? We need that path.',
        when: '1 day',
      },
    ],
  },
  {
    id: 'colors',
    name: 'Color ramps',
    project: 'brand',
    art: 'colors',
    age: 1600,
    edited: 'yesterday',
    by: 'mara',
    here: [],
    comments: [],
  },
  {
    id: 'type',
    name: 'Type scale',
    project: 'brand',
    art: 'type',
    age: 2900,
    edited: 'Sunday',
    by: 'mara',
    here: [],
    comments: [],
  },
  {
    id: 'charts',
    name: 'Crew tide board',
    project: 'app',
    art: 'charts',
    age: 4300,
    edited: 'Saturday',
    by: 'jun',
    here: [],
    comments: [],
  },
  {
    id: 'harbor',
    name: 'Harbor illustrations',
    project: 'site',
    art: 'harbor',
    age: 5800,
    edited: 'Friday',
    by: 'sam',
    here: [],
    comments: [],
  },
  {
    id: 'draft',
    name: 'Widget ideas',
    project: 'drafts',
    art: 'flow',
    age: 7200,
    edited: 'Thursday',
    by: 'ines',
    here: [],
    comments: [],
  },
];

interface Library {
  id: string;
  name: string;
  parts: number;
  /** What a waiting update contains. */
  update?: {summary: string; files: number};
  chips: string[];
}
const LIBRARIES: Library[] = [
  {
    id: 'deck',
    name: 'Deck, for apps',
    parts: 142,
    update: {summary: '3 new buttons, softer corners', files: 4},
    chips: ['#0B5FCC', '#0D99FF', '#9BD3FF', '#0E1B2C'],
  },
  {
    id: 'signage',
    name: 'Signage',
    parts: 58,
    chips: ['#E5484D', '#FFB224', '#FFF1D6', '#3B1219'],
  },
  {id: 'site', name: 'Web parts', parts: 87, chips: ['#0E8A5F', '#9FE3C5', '#EAF7F1', '#10261D']},
];

interface Activity {
  id: string;
  by: PersonId;
  text: string;
  file?: string;
  when: string;
}
const ACTIVITY: Activity[] = [
  {id: 'a1', by: 'priya', text: 'commented on', file: 'boarding', when: '12 min'},
  {id: 'a2', by: 'jun', text: 'wants a review of a branch in', file: 'tickets', when: '18 min'},
  {id: 'a3', by: 'mara', text: 'added 6 icons to', file: 'icons', when: '1 hour'},
  {id: 'a4', by: 'priya', text: 'started a branch in', file: 'landing', when: '3 hours'},
  {id: 'a5', by: 'theo', text: 'asked you a question in', file: 'flow', when: '1 day'},
];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 859px)';
const PHONE = '@media (max-width: 479px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1C1C22, #F1F0F4)',
  '--color-text-accent': 'light-dark(#1C1C22, #F1F0F4)',
  '--color-icon-accent': 'light-dark(#1C1C22, #F1F0F4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17171B)',
  '--color-accent-muted': 'light-dark(rgba(20, 20, 30, 0.08), rgba(255, 255, 255, 0.12))',
  '--color-background-body': 'light-dark(#F7F7F8, #17171A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1F1F23)',
  '--color-text-secondary': 'light-dark(#62626B, #A9A9B3)',
  '--color-border': 'light-dark(#E6E6EA, #323238)',
  '--color-border-emphasized': 'light-dark(#CDCDD4, #4C4C55)',
  '--color-neutral': 'light-dark(#EDEDF0, #2C2C32)',
  '--fh-star': 'light-dark(#B97400, #FFC453)',
  '--fh-branch': 'light-dark(#7A3BB0, #D0A6F5)',
} as CSSProperties;

const driftA = stylex.keyframes({
  '0%': {transform: 'translate(0, 0)'},
  '30%': {transform: 'translate(46px, 18px)'},
  '62%': {transform: 'translate(20px, 40px)'},
  '100%': {transform: 'translate(0, 0)'},
});
const driftB = stylex.keyframes({
  '0%': {transform: 'translate(0, 0)'},
  '40%': {transform: 'translate(-34px, 26px)'},
  '70%': {transform: 'translate(18px, 12px)'},
  '100%': {transform: 'translate(0, 0)'},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- rail ----
  rail: {
    display: 'flex',
    flexDirection: 'column',
    gap: 22,
    minHeight: '100%',
    boxSizing: 'border-box',
    padding: 12,
    backgroundColor: 'var(--color-background-body)',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingInline: 8,
    paddingBlock: 6,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 650,
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  nav: {listStyle: 'none', margin: 0, padding: 0, display: 'grid', rowGap: 2},
  navTitle: {
    margin: 0,
    marginBlockEnd: 4,
    paddingInline: 10,
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 36,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  navOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 650},
  navCount: {
    marginInlineStart: 'auto',
    fontSize: 14,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  folder: {width: 18, height: 15, flexShrink: 0},
  libraries: {marginBlockStart: 'auto'},
  library: {paddingInline: 10, paddingBlock: 7},
  libraryTop: {display: 'flex', alignItems: 'center', gap: 10},
  chips: {
    display: 'grid',
    gridTemplateColumns: '9px 9px',
    gap: 2,
    flexShrink: 0,
  },
  chip: {width: 9, height: 9, borderRadius: 2},
  libraryName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  libraryAct: {marginBlockStart: 6, marginInlineStart: 30},

  // ---- main ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    gap: 28,
    paddingBlock: {default: 20, [NARROW]: 14},
    paddingInline: {default: 28, [NARROW]: 16},
    paddingBlockEnd: 48,
  },
  top: {display: 'flex', alignItems: 'center', gap: 10},
  search: {flexGrow: 1, minWidth: 0, maxWidth: {default: 360, [NARROW]: 'none'}},
  topEnd: {marginInlineStart: 'auto'},

  // ---- live canvas ----
  live: {
    position: 'relative',
    height: {default: 252, [PHONE]: 220},
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#DCEBFB',
  },
  liveSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  liveBar: {
    position: 'absolute',
    insetInline: 12,
    insetBlockEnd: 12,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    paddingBlock: 10,
    paddingInlineStart: 16,
    paddingInlineEnd: 10,
    borderRadius: 14,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 6px 20px rgba(12, 30, 60, 0.16)',
  },
  liveName: {
    display: 'block',
    margin: 0,
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
  },
  grow: {flexGrow: 1, minWidth: 0},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  cursor: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'flex-start',
    animationDuration: '11s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
    pointerEvents: 'none',
  },
  driftA: {animationName: {default: driftA, [REDUCED]: 'none'}},
  driftB: {animationName: {default: driftB, [REDUCED]: 'none'}, animationDuration: '14s'},
  cursorTag: {
    marginBlockStart: 14,
    marginInlineStart: -4,
    paddingInline: 8,
    borderRadius: 7,
    fontSize: 13,
    lineHeight: '22px',
    fontWeight: 600,
    color: '#FFFFFF',
  },

  // ---- files ----
  filesHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBlockEnd: 14,
  },
  h1: {
    margin: 0,
    marginInlineEnd: 'auto',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 24,
    lineHeight: '32px',
    fontWeight: 680,
    letterSpacing: '-0.018em',
  },
  grid: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(auto-fill, minmax(232px, 1fr))',
      [NARROW]: 'repeat(2, minmax(0, 1fr))',
      [PHONE]: 'minmax(0, 1fr)',
    },
    columnGap: 18,
    rowGap: 24,
  },
  file: {position: 'relative', minWidth: 0},
  fileOpen: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
  },
  thumb: {
    position: 'relative',
    display: 'block',
    aspectRatio: '16 / 10',
    borderRadius: 14,
    overflow: 'hidden',
    outlineStyle: 'solid',
    outlineWidth: {default: 1, ':is(button:focus-visible *)': 3},
    outlineColor: {
      default: 'var(--color-border)',
      ':is(button:focus-visible *)': 'var(--color-accent)',
    },
    outlineOffset: {default: -1, ':is(button:focus-visible *)': 2},
  },
  thumbOn: {outlineWidth: 3, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  art: {
    display: 'block',
    width: '100%',
    height: '100%',
    transform: {
      default: 'none',
      ':is(button:hover *)': {default: 'none', [HOVER]: 'scale(1.03)'},
    },
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  inside: {position: 'absolute', insetInlineStart: 8, insetBlockEnd: 8, display: 'flex'},
  face: {
    borderRadius: 'var(--radius-full)',
    boxShadow: '0 0 0 2px #FFFFFF',
    backgroundColor: '#FFFFFF',
    marginInlineEnd: 4,
  },
  faceDot: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: 'var(--radius-full)',
    fontSize: 12,
    lineHeight: '24px',
    fontWeight: 650,
    color: '#FFFFFF',
  },
  fileText: {display: 'block', paddingBlockStart: 9, paddingInlineEnd: 34},
  fileName: {
    display: 'block',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  fileMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  branchMeta: {display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--fh-branch)'},
  star: {position: 'absolute', insetInlineEnd: -4, insetBlockEnd: 8},
  starOn: {color: 'var(--fh-star)', fill: 'currentColor'},

  // ---- list view ----
  rows: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '72px minmax(0, 1.6fr) minmax(0, 1fr) 110px 36px',
      [NARROW]: '64px minmax(0, 1fr) 36px',
    },
    alignItems: 'center',
    columnGap: 14,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 8,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  rowOpen: {display: 'contents'},
  rowThumb: {display: 'block', borderRadius: 7, overflow: 'hidden', aspectRatio: '16 / 10'},
  rowName: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  wide: {display: {default: 'block', [NARROW]: 'none'}, fontSize: 14, color: 'var(--color-text-secondary)'},

  // ---- details ----
  panel: {display: 'flex', flexDirection: 'column', gap: 26, padding: 18},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 650},
  panelHead: {display: 'flex', alignItems: 'flex-start', gap: 8},
  panelName: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 20,
    lineHeight: '27px',
    fontWeight: 680,
    letterSpacing: '-0.012em',
    textWrap: 'balance',
  },
  panelArt: {
    display: 'block',
    marginBlockStart: 12,
    borderRadius: 14,
    overflow: 'hidden',
    aspectRatio: '16 / 10',
  },
  events: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: 10},
  event: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: 10,
    paddingBlock: 9,
    fontSize: 15,
    lineHeight: '21px',
  },
  link: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 3,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  branch: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'var(--color-neutral)',
    fontSize: 15,
    lineHeight: '21px',
  },
  branchName: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    fontWeight: 650,
    color: 'var(--fh-branch)',
  },
  text: {margin: 0, marginBlockStart: 4, textWrap: 'pretty'},
  acts: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 12},
  comment: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    columnGap: 10,
    paddingBlock: 10,
    fontSize: 15,
    lineHeight: '21px',
  },
  composer: {marginBlockStart: 8},
  done: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '21px', color: 'var(--color-text-secondary)'},
});

// ============= CANVAS ART =============

function Phone({x, y, children, h = 128}: {x: number; y: number; h?: number; children: ReactNode}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <rect width="66" height={h} rx="10" fill="#FFFFFF" />
      {children}
    </g>
  );
}

/** One small drawing per file. Fixed colors: this is the team's own work. */
function Art({id}: {id: ArtId}) {
  const drawings: Record<ArtId, ReactNode> = {
    phones: (
      <>
        <rect width="320" height="200" fill="#CFE4FA" />
        <Phone x={42} y={36}>
          <rect x="8" y="12" width="50" height="34" rx="5" fill="#0B5FCC" />
          <circle cx="44" cy="26" r="7" fill="#FFD28A" />
          <path d="M8 40c14-9 30-6 50-2v3a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5Z" fill="#0A4BA3" />
          <rect x="8" y="54" width="36" height="6" rx="3" fill="#0E1B2C" />
          <rect x="8" y="65" width="50" height="4" rx="2" fill="#C3CEDB" />
          <rect x="8" y="73" width="42" height="4" rx="2" fill="#C3CEDB" />
          <rect x="8" y="104" width="50" height="14" rx="7" fill="#0D99FF" />
        </Phone>
        <Phone x={127} y={24} h={152}>
          <rect width="66" height="70" rx="10" fill="#0D99FF" />
          <text x="33" y="42" fontSize="27" fontWeight="700" fill="#FFFFFF" textAnchor="middle" fontFamily="var(--font-family-heading)">
            C4
          </text>
          <rect x="19" y="52" width="28" height="4" rx="2" fill="#BFE2FF" />
          <rect x="15" y="80" width="36" height="36" rx="3" fill="#0E1B2C" />
          <path d="M19 84h8v8h-8zM39 84h8v8h-8zM19 104h8v8h-8zM31 92h4v4h-4zM36 100h6v4h-6zM30 104h4v8h-4zM42 106h5v6h-5z" fill="#FFFFFF" />
          <rect x="14" y="126" width="38" height="5" rx="2.5" fill="#C3CEDB" />
        </Phone>
        <Phone x={212} y={36}>
          <rect x="8" y="12" width="30" height="6" rx="3" fill="#0E1B2C" />
          {[0, 1, 2, 3].map(i => (
            <g key={i} transform={\`translate(8 \${28 + i * 22})\`}>
              <rect width="50" height="17" rx="5" fill={i === 1 ? '#D6ECFF' : '#EFF4F9'} />
              <circle cx="9" cy="8.5" r="4" fill={i === 1 ? '#0D99FF' : '#B8C5D3'} />
              <rect x="18" y="6.500" width={26 - i * 3} height="4" rx="2" fill="#8596A9" />
            </g>
          ))}
        </Phone>
      </>
    ),
    tickets: (
      <>
        <rect width="320" height="200" fill="#FFE7C2" />
        {[
          {y: 22, fill: '#E5484D', label: 'Adult', x: 40},
          {y: 78, fill: '#0B5FCC', label: 'Bike', x: 66},
          {y: 134, fill: '#0E8A5F', label: 'Dog', x: 92},
        ].map(ticket => (
          <g key={ticket.label} transform={\`translate(\${ticket.x} \${ticket.y})\`}>
            <path
              d="M8 0h132a6 6 0 0 0 12 0h28a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8h-28a6 6 0 0 0-12 0H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z"
              fill={ticket.fill}
            />
            <path d="M146 9v26" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.500" strokeDasharray="3 3" />
            <text x="16" y="28" fontSize="17" fontWeight="700" fill="#FFFFFF" fontFamily="var(--font-family-heading)">
              {ticket.label}
            </text>
            <circle cx="167" cy="22" r="8" fill="#FFFFFF" fillOpacity="0.92" />
          </g>
        ))}
      </>
    ),
    icons: (
      <>
        <rect width="320" height="200" fill="#F5F1EA" />
        <g fill="none" stroke="#221A14" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round">
          <g transform="translate(46 34)"><path d="M4 26h32l-5 10H9Z M20 4v22 M20 8l12 14H20" /></g>
          <g transform="translate(110 34)"><circle cx="20" cy="9" r="5" /><path d="M20 14v22M6 24c0 8 6 12 14 12s14-4 14-12M12 20h16" /></g>
          <g transform="translate(174 34)"><circle cx="20" cy="20" r="16" /><path d="M20 10v10l7 5" /></g>
          <g transform="translate(238 34)"><path d="M20 4c8 0 13 6 13 13 0 9-13 19-13 19S7 26 7 17C7 10 12 4 20 4Z" /><circle cx="20" cy="17" r="4" /></g>
          <g transform="translate(46 120)"><path d="M4 14c5-5 10-5 16 0s11 5 16 0M4 26c5-5 10-5 16 0s11 5 16 0" stroke="#E5484D" /></g>
          <g transform="translate(110 120)"><circle cx="10" cy="26" r="8" /><circle cx="31" cy="26" r="8" /><path d="M10 26l7-14h10l4 14M17 12h-4" /></g>
          <g transform="translate(174 120)"><path d="M6 14h28v20H6zM13 14V8a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v6" /></g>
          <g transform="translate(238 120)"><path d="M8 34V18l12-12 12 12v16Z M16 34V24h8v10" /></g>
        </g>
      </>
    ),
    poster: (
      <>
        <rect width="320" height="200" fill="#26323D" />
        <g transform="translate(98 14)">
          <rect width="124" height="172" fill="#FFB224" />
          <circle cx="62" cy="74" r="36" fill="#E5484D" />
          <path d="M0 104c22-9 40-9 62 0s40 9 62 0v68H0Z" fill="#12355B" />
          <path d="M0 122c22-9 40-9 62 0s40 9 62 0v50H0Z" fill="#0D2745" />
          <path d="M36 100h52l-8 13H45Z M58 80h9v20h-9Z" fill="#FFF4DC" />
          <text x="10" y="24" fontSize="17" fontWeight="800" fill="#3B1219" fontFamily="var(--font-family-heading)">SUMMER</text>
          <rect x="10" y="142" width="58" height="4" rx="2" fill="#FFF4DC" />
          <rect x="10" y="151" width="40" height="4" rx="2" fill="#FFF4DC" opacity="0.65" />
        </g>
      </>
    ),
    landing: (
      <>
        <rect width="320" height="200" fill="#D5EDE2" />
        <g transform="translate(34 22)">
          <rect width="252" height="190" rx="10" fill="#FFFFFF" />
          <rect x="16" y="13" width="30" height="7" rx="3.500" fill="#0E8A5F" />
          <rect x="172" y="14" width="20" height="5" rx="2.500" fill="#C9D3CE" />
          <rect x="200" y="14" width="36" height="5" rx="2.500" fill="#C9D3CE" />
          <text x="16" y="56" fontSize="21" fontWeight="750" fill="#10261D" fontFamily="var(--font-family-heading)">Island by noon</text>
          <rect x="16" y="68" width="120" height="5" rx="2.500" fill="#B4C4BC" />
          <rect x="16" y="84" width="150" height="22" rx="11" fill="#EAF7F1" />
          <rect x="116" y="87" width="47" height="16" rx="8" fill="#0E8A5F" />
          <path d="M0 146c40-20 78-20 126-6s86 10 126-6v56H0Z" fill="#9FE3C5" />
          <path d="M0 164c44-16 84-12 126 0s84 10 126-4v30H0Z" fill="#0E8A5F" />
        </g>
      </>
    ),
    flow: (
      <>
        <rect width="320" height="200" fill="#ECE6F6" />
        <g fill="none" stroke="#6E56A8" strokeWidth="2">
          <path d="M92 100h36M196 82c22 0 14-32 36-32M196 118c22 0 14 32 36 32" />
          <path d="M123 95l5 5-5 5M227 45l5 5-5 5M227 145l5 5-5 5" />
        </g>
        <rect x="28" y="80" width="64" height="40" rx="8" fill="#FFFFFF" />
        <rect x="40" y="91" width="40" height="5" rx="2.500" fill="#4B3A7A" />
        <rect x="40" y="102" width="28" height="5" rx="2.500" fill="#C9BDE2" />
        <path d="M162 62l38 38-38 38-38-38Z" fill="#6E56A8" />
        <text x="162" y="105" fontSize="14" fontWeight="700" fill="#FFFFFF" textAnchor="middle" fontFamily="var(--font-family-heading)">Full?</text>
        <rect x="232" y="30" width="62" height="40" rx="8" fill="#FFD6D8" />
        <rect x="243" y="47" width="40" height="5" rx="2.500" fill="#B1353A" />
        <rect x="232" y="130" width="62" height="40" rx="8" fill="#CDEFDF" />
        <rect x="243" y="147" width="40" height="5" rx="2.500" fill="#0B6D4B" />
      </>
    ),
    colors: (
      <>
        <rect width="320" height="200" fill="#FFFFFF" />
        {[
          ['#0E1B2C', '#0A3D85', '#0B5FCC', '#0D99FF', '#6CC0FF', '#B5DEFF', '#E3F3FF'],
          ['#3B1219', '#7E1D27', '#C2333A', '#E5484D', '#F28C8F', '#F9C5C6', '#FFECEC'],
          ['#3A2300', '#7A4B00', '#C77D00', '#FFB224', '#FFCE70', '#FFE4AE', '#FFF6E2'],
          ['#10261D', '#0A4F37', '#0B6D4B', '#0E8A5F', '#4FC596', '#9FE3C5', '#E2F6EC'],
        ].map((ramp, y) =>
          ramp.map((color, x) => (
            <rect key={color} x={26 + x * 38.500} y={24 + y * 39} width="36" height="36" rx="6" fill={color} />
          )),
        )}
      </>
    ),
    type: (
      <>
        <rect width="320" height="200" fill="#F2D8DC" />
        <text x="28" y="140" fontSize="132" fontWeight="700" fill="#3B1219" letterSpacing="-6" fontFamily="var(--font-family-heading)">Aa</text>
        {[24, 18, 14, 11].map((size, i) => (
          <text key={size} x="206" y={66 + i * 30} fontSize={size} fontWeight="600" fill="#A82A33" fontFamily="var(--font-family-heading)">
            Ferry
          </text>
        ))}
      </>
    ),
    charts: (
      <>
        <rect width="320" height="200" fill="#10222E" />
        <path d="M0 122c26-44 54-44 80 0s54 44 80 0 54-44 80 0 54 44 80 0v78H0Z" fill="#1A4A5E" />
        <path d="M0 122c26-44 54-44 80 0s54 44 80 0 54-44 80 0 54 44 80 0" fill="none" stroke="#5FD3E8" strokeWidth="3" />
        <path d="M200 28v150" stroke="#FFD28A" strokeWidth="2" strokeDasharray="4 5" />
        <circle cx="200" cy="89" r="7" fill="#FFD28A" />
        <text x="24" y="46" fontSize="24" fontWeight="700" fill="#EAF7FA" fontFamily="var(--font-family-heading)">High 2:40</text>
      </>
    ),
    harbor: (
      <>
        <rect width="320" height="200" fill="#FBD9B5" />
        <circle cx="232" cy="66" r="26" fill="#F0805A" />
        <path d="M0 104l46-34 40 26 46-42 62 50Z" fill="#C98F96" />
        <rect y="104" width="320" height="96" fill="#3E7C8C" />
        <path d="M30 128h60M210 138h72M120 172h86M20 176h40" stroke="#8FC1CB" strokeWidth="4" strokeLinecap="round" />
        <path d="M110 132h104l-14 22h-76Z" fill="#23303B" />
        <rect x="132" y="112" width="54" height="20" fill="#FFF7EA" />
        <rect x="150" y="96" width="14" height="16" fill="#E5484D" />
        <path d="M138 119h8v6h-8zM152 119h8v6h-8zM166 119h8v6h-8z" fill="#3E7C8C" />
      </>
    ),
    blank: (
      <>
        <rect width="320" height="200" fill="#ECECEF" />
        <rect x="112" y="52" width="96" height="96" rx="8" fill="#FFFFFF" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.art)}>
      {drawings[id]}
    </svg>
  );
}

/** The live canvas: a row of boarding screens, wide enough to crop anywhere. */
function LiveCanvas() {
  return (
    <svg viewBox="0 0 860 252" preserveAspectRatio="xMidYMin slice" aria-hidden="true" {...stylex.props(s.liveSvg)}>
      <rect width="860" height="252" fill="#CFE4FA" />
      {Array.from({length: 22}, (_, i) =>
        Array.from({length: 7}, (_, j) => (
          <circle key={\`\${i}-\${j}\`} cx={i * 40 + 10} cy={j * 40 + 10} r="1.200" fill="#9DBEDD" />
        )),
      )}
      <g transform="translate(96 30)">
        <rect width="128" height="260" rx="18" fill="#FFFFFF" />
        <rect x="12" y="14" width="104" height="70" rx="10" fill="#0B5FCC" />
        <circle cx="88" cy="42" r="14" fill="#FFD28A" />
        <path d="M12 70c30-16 66-10 104-2v6a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10Z" fill="#0A4BA3" />
        <text x="14" y="112" fontSize="16" fontWeight="700" fill="#0E1B2C" fontFamily="var(--font-family-heading)">Vashon</text>
        <rect x="14" y="122" width="78" height="6" rx="3" fill="#C3CEDB" />
      </g>
      <g transform="translate(262 16)">
        <rect width="128" height="260" rx="18" fill="#FFFFFF" />
        <rect width="128" height="112" rx="18" fill="#0D99FF" />
        <text x="64" y="66" fontSize="48" fontWeight="750" fill="#FFFFFF" textAnchor="middle" letterSpacing="-1.500" fontFamily="var(--font-family-heading)">C4</text>
        <text x="64" y="90" fontSize="13" fontWeight="600" fill="#D9EEFF" textAnchor="middle" fontFamily="var(--font-family-body)">9 min walk</text>
        <rect x="34" y="126" width="60" height="60" rx="5" fill="#0E1B2C" />
        <path d="M40 132h13v13H40zM75 132h13v13H75zM40 167h13v13H40zM60 146h7v7h-7zM69 158h10v7H69zM59 166h7v13h-7zM80 170h8v10h-8z" fill="#FFFFFF" />
      </g>
      <g transform="translate(428 30)">
        <rect width="128" height="260" rx="18" fill="#0E1B2C" />
        <text x="64" y="54" fontSize="38" fontWeight="750" fill="#FFFFFF" textAnchor="middle" fontFamily="var(--font-family-heading)">C4</text>
        <rect x="24" y="72" width="80" height="80" rx="10" fill="#FFFFFF" />
        <path d="M32 80h18v18H32zM78 80h18v18H78zM32 126h18v18H32zM58 98h10v10H58zM70 112h14v10H70zM56 124h10v18H56zM84 130h12v14H84z" fill="#0E1B2C" />
      </g>
      <g transform="translate(594 16)">
        <rect width="128" height="260" rx="18" fill="#FFFFFF" />
        <text x="14" y="38" fontSize="16" fontWeight="700" fill="#0E1B2C" fontFamily="var(--font-family-heading)">Next boats</text>
        {[0, 1, 2, 3].map(i => (
          <g key={i} transform={\`translate(12 \${52 + i * 36})\`}>
            <rect width="104" height="29" rx="8" fill={i === 1 ? '#D6ECFF' : '#EFF4F9'} />
            <circle cx="16" cy="14.500" r="6" fill={i === 1 ? '#0D99FF' : '#B8C5D3'} />
            <rect x="30" y="11" width={58 - i * 8} height="7" rx="3.500" fill="#8596A9" />
          </g>
        ))}
      </g>
      <rect x="258" y="12" width="136" height="268" rx="21" fill="none" stroke="#E5484D" strokeWidth="2.500" />
    </svg>
  );
}

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M4 14 14 5l10 9v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="var(--color-accent)" />
      <path d="M10 24v-7h8v7" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200" />
      <circle cx="22" cy="6" r="4" fill="#E5484D" />
    </svg>
  );
}

function Folder({color}: {color: string}) {
  return (
    <svg viewBox="0 0 18 15" aria-hidden="true" {...stylex.props(s.folder)}>
      <path
        d="M0 3a2.500 2.500 0 0 1 2.500-2.500h3.300l1.800 2h7.900A2.500 2.500 0 0 1 18 5v7a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 0 12Z"
        fill={color}
      />
    </svg>
  );
}

/** The same color a person's cursor has on the canvas. */
function PersonDot({id}: {id: PersonId}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.faceDot)} style={{backgroundColor: PEOPLE[id].color}}>
      {PEOPLE[id].first[0]}
    </span>
  );
}

function Face({id}: {id: PersonId}) {
  return (
    <span {...stylex.props(s.face)}>
      <span {...stylex.props(s.faceDot)} style={{backgroundColor: PEOPLE[id].color}}>
        {PEOPLE[id].first[0]}
      </span>
    </span>
  );
}

function Cursor({id, x, y, isSlow}: {id: PersonId; x: string; y: string; isSlow?: boolean}) {
  return (
    <span
      {...stylex.props(s.cursor, isSlow ? s.driftB : s.driftA)}
      style={{insetInlineStart: x, insetBlockStart: y}}>
      <svg viewBox="0 0 18 20" width="18" height="20" aria-hidden="true">
        <path
          d="M2 1.500 16 9.500l-6.500 1.700L6 17.500Z"
          fill={PEOPLE[id].color}
          stroke="#FFFFFF"
          strokeWidth="1.500"
          strokeLinejoin="round"
        />
      </svg>
      <span {...stylex.props(s.cursorTag)} style={{backgroundColor: PEOPLE[id].color}}>
        {id === ME ? 'You' : PEOPLE[id].first}
      </span>
    </span>
  );
}

function names(ids: PersonId[]): string {
  const list = ids.map(id => (id === ME ? 'you' : PEOPLE[id].first));
  if (list.length <= 1) return list[0] ?? '';
  return \`\${list.slice(0, -1).join(', ')} and \${list[list.length - 1]}\`;
}
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface DetailProps {
  file: FileItem;
  onClose: () => void;
  onMerge: () => void;
  onResolve: (id: string) => void;
  onComment: (text: string) => void;
}

function FileDetail({file, onClose, onMerge, onResolve, onComment}: DetailProps) {
  const [text, setText] = useState('');
  const send = () => {
    if (text.trim() === '') return;
    onComment(text.trim());
    setText('');
  };
  return (
    <div {...stylex.props(s.panel)}>
      <section aria-label="File">
        <div {...stylex.props(s.panelHead)}>
          <div {...stylex.props(s.grow)}>
            <h2 {...stylex.props(s.panelName)}>{file.name}</h2>
            <span {...stylex.props(s.small)}>
              {projectOf(file.project).name}, edited {file.edited} by{' '}
              {file.by === ME ? 'you' : PEOPLE[file.by].first}
            </span>
          </div>
          <IconButton
            label="Close file details"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={onClose}
          />
        </div>
        <span {...stylex.props(s.panelArt)}>
          <Art id={file.art} />
        </span>
        {file.here.length > 0 && (
          <p {...stylex.props(s.done)}>
            {capital(names(file.here))} {file.here.length === 1 && file.here[0] !== ME ? 'is' : 'are'}{' '}
            in this file now.
          </p>
        )}
      </section>
      {file.branch && (
        <section aria-label="Branch" {...stylex.props(s.branch)}>
          <span {...stylex.props(s.branchName)}>
            <Icon icon={GitBranchIcon} size="sm" color="inherit" />
            {file.branch.name}
          </span>
          <p {...stylex.props(s.text)}>
            {file.branch.note} {PEOPLE[file.branch.by].first} would like you to look.
          </p>
          <div {...stylex.props(s.acts)}>
            <Button label="Approve and merge" variant="primary" onClick={onMerge} />
          </div>
        </section>
      )}
      <section aria-label="Comments">
        <h3 {...stylex.props(s.h2)}>
          {file.comments.length === 0 ? 'No open comments' : \`Open comments, \${file.comments.length}\`}
        </h3>
        <ul {...stylex.props(s.events)} style={{marginBlockStart: 2}}>
          {file.comments.map(comment => (
            <li key={comment.id} {...stylex.props(s.comment)}>
              <PersonDot id={comment.by} />
              <span>
                <strong style={{fontWeight: 650}}>
                  {comment.by === ME ? 'You' : PEOPLE[comment.by].first}
                </strong>{' '}
                <span {...stylex.props(s.small)}>{comment.when}</span>
                <p {...stylex.props(s.text)} style={{marginBlockStart: 0}}>
                  {comment.text}
                </p>
              </span>
              <IconButton
                label={\`Resolve comment from \${PEOPLE[comment.by].first}\`}
                tooltip="Resolve"
                size="sm"
                variant="ghost"
                icon={<Icon icon={CheckIcon} size="sm" />}
                onClick={() => onResolve(comment.id)}
              />
            </li>
          ))}
        </ul>
        <div {...stylex.props(s.composer)}>
          <TextInput
            label="Add a comment"
            isLabelHidden
            width="100%"
            size="lg"
            placeholder="Add a comment"
            value={text}
            onChange={setText}
            onEnter={send}
          />
        </div>
      </section>
    </div>
  );
}

// ============= PAGE =============

type Place = 'recent' | 'starred' | ProjectId;

export default function DesignCollabDashboardTemplate() {
  const isWide = useMediaQuery('(min-width: 1200px)');
  const hasRail = useMediaQuery('(min-width: 860px)');
  const [files, setFiles] = useState(FILES);
  const [place, setPlace] = useState<Place>('recent');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('edited');
  const [view, setView] = useState('grid');
  const [chosen, setChosen] = useState<string | null>(null);
  const [libraries, setLibraries] = useState(LIBRARIES);
  const [activity, setActivity] = useState(ACTIVITY);
  const [count, setCount] = useState(1);

  const live = files.find(file => file.id === 'boarding')!;
  const hasJoined = live.here.includes(ME);
  const file = files.find(item => item.id === chosen);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return files
      .filter(item =>
        place === 'recent' ? true : place === 'starred' ? item.isStarred : item.project === place,
      )
      .filter(item =>
        [item.name, projectOf(item.project).name, PEOPLE[item.by].name]
          .join(' ')
          .toLowerCase()
          .includes(words),
      )
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : a.age - b.age));
  }, [files, place, query, sort]);

  const change = (id: string, patch: Partial<FileItem>) =>
    setFiles(prev => prev.map(item => (item.id === id ? {...item, ...patch} : item)));
  const log = (text: string, fileId?: string) => {
    setActivity(prev => [
      {id: \`n\${prev.length}\`, by: ME, text, file: fileId, when: 'Now'},
      ...prev,
    ]);
  };
  const countOf = (id: Place) =>
    id === 'recent'
      ? files.length
      : id === 'starred'
        ? files.filter(item => item.isStarred).length
        : files.filter(item => item.project === id).length;
  const placeName =
    place === 'recent' ? 'All files' : place === 'starred' ? 'Starred' : projectOf(place).name;

  const addFile = () => {
    const id = \`new\${count}\`;
    setFiles(prev => [
      {
        id,
        name: count === 1 ? 'Untitled' : \`Untitled \${count}\`,
        project: place === 'recent' || place === 'starred' ? 'drafts' : place,
        art: 'blank',
        age: -count,
        edited: 'now',
        by: ME,
        here: [ME],
        comments: [],
      },
      ...prev,
    ]);
    setCount(count + 1);
    setQuery('');
    setChosen(id);
  };
  const join = () => {
    change('boarding', {
      here: hasJoined ? live.here.filter(id => id !== ME) : [...live.here, ME],
    });
    if (!hasJoined) log('joined', 'boarding');
  };
  const takeUpdate = (library: Library) => {
    setLibraries(prev =>
      prev.map(item => (item.id === library.id ? {...item, update: undefined} : item)),
    );
    log(\`updated \${library.name} in \${library.update?.files ?? 0} files\`);
  };

  const places: Array<{id: Place; name: string; icon: ReactNode}> = [
    {id: 'recent', name: 'All files', icon: <Icon icon={ClockIcon} size="sm" />},
    {id: 'starred', name: 'Starred', icon: <Icon icon={StarIcon} size="sm" />},
  ];

  const starButton = (item: FileItem) => (
    <IconButton
      label={item.isStarred ? \`Unstar \${item.name}\` : \`Star \${item.name}\`}
      size="sm"
      variant="ghost"
      aria-pressed={Boolean(item.isStarred)}
      icon={
        <Icon icon={StarIcon} size="sm" color="inherit" xstyle={item.isStarred ? s.starOn : undefined} />
      }
      onClick={() => change(item.id, {isStarred: !item.isStarred})}
    />
  );

  const libraryList = (
    <section aria-label="Libraries">
      <h2 {...stylex.props(s.navTitle)}>Libraries</h2>
      {libraries.map(library => (
        <div key={library.id} {...stylex.props(s.library)}>
          <div {...stylex.props(s.libraryTop)}>
            <span aria-hidden="true" {...stylex.props(s.chips)}>
              {library.chips.map(color => (
                <span key={color} {...stylex.props(s.chip)} style={{backgroundColor: color}} />
              ))}
            </span>
            <span {...stylex.props(s.grow)}>
              <span {...stylex.props(s.libraryName)}>{library.name}</span>
              <span {...stylex.props(s.small)} style={{display: 'block'}}>
                {library.update ? library.update.summary : \`\${library.parts} parts\`}
              </span>
            </span>
          </div>
          {library.update && (
            <div {...stylex.props(s.libraryAct)}>
              <Button
                label={\`Update \${library.update.files} files\`}
                size="sm"
                onClick={() => takeUpdate(library)}
              />
            </div>
          )}
        </div>
      ))}
    </section>
  );

  const activityPanel = (
    <div {...stylex.props(s.panel)}>
      <section aria-label="Activity">
        <h2 {...stylex.props(s.h2)}>What the team is doing</h2>
        <ul {...stylex.props(s.events)}>
          {activity.map(item => {
            const target = files.find(other => other.id === item.file);
            return (
              <li key={item.id} {...stylex.props(s.event)}>
                <PersonDot id={item.by} />
                <span>
                  <strong style={{fontWeight: 650}}>
                    {item.by === ME ? 'You' : PEOPLE[item.by].first}
                  </strong>{' '}
                  {item.text}{' '}
                  {target && (
                    <button
                      type="button"
                      {...stylex.props(s.link)}
                      onClick={() => setChosen(target.id)}>
                      {target.name}
                    </button>
                  )}
                  <br />
                  <span {...stylex.props(s.small)}>
                    {item.when === 'Now' ? 'Now' : \`\${item.when} ago\`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      {!hasRail && libraryList}
    </div>
  );

  const detail = file && (
    <FileDetail
      key={file.id}
      file={file}
      onClose={() => setChosen(null)}
      onMerge={() => {
        change(file.id, {branch: undefined, edited: 'now', by: ME, age: 0});
        log(\`merged “\${file.branch?.name}” into\`, file.id);
      }}
      onResolve={id => {
        change(file.id, {comments: file.comments.filter(comment => comment.id !== id)});
        log('resolved a comment in', file.id);
      }}
      onComment={text => {
        change(file.id, {
          comments: [
            ...file.comments,
            {id: \`m\${file.comments.length}-\${text.length}\`, by: ME, text, when: 'now'},
          ],
        });
        log('commented on', file.id);
      }}
    />
  );

  const metaOf = (item: FileItem) => (
    <span {...stylex.props(s.fileMeta)}>
      <span {...stylex.props(s.clip)}>
        {item.edited === 'now' ? 'Edited now' : \`Edited \${item.edited}\`}
      </span>
      {item.branch && (
        <span {...stylex.props(s.branchMeta)}>
          <Icon icon={GitBranchIcon} size="xsm" color="inherit" />1
        </span>
      )}
    </span>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={236} padding={0} role="navigation" label="Files">
              <div {...stylex.props(s.rail)}>
                <span {...stylex.props(s.brand)}>
                  <Mark />
                  Framehouse
                </span>
                <ul {...stylex.props(s.nav)}>
                  {places.map(item => (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-current={place === item.id ? 'page' : undefined}
                        {...stylex.props(s.navItem, place === item.id && s.navOn)}
                        onClick={() => setPlace(item.id)}>
                        {item.icon}
                        {item.name}
                        <span {...stylex.props(s.navCount)}>{countOf(item.id)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div>
                  <h2 {...stylex.props(s.navTitle)}>Projects</h2>
                  <ul {...stylex.props(s.nav)}>
                    {PROJECTS.map(project => (
                      <li key={project.id}>
                        <button
                          type="button"
                          aria-current={place === project.id ? 'page' : undefined}
                          {...stylex.props(s.navItem, place === project.id && s.navOn)}
                          onClick={() => setPlace(project.id)}>
                          <Folder color={project.color} />
                          {project.name}
                          <span {...stylex.props(s.navCount)}>{countOf(project.id)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div {...stylex.props(s.libraries)}>{libraryList}</div>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Files">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.top)}>
                {!hasRail && <Mark />}
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Search files"
                    isLabelHidden
                    width="100%"
                    size="lg"
                    placeholder="Search files"
                    startIcon={SearchIcon}
                    hasClear
                    value={query}
                    onChange={setQuery}
                  />
                </div>
                <div {...stylex.props(s.topEnd)}>
                  {hasRail ? (
                    <Button
                      label="New file"
                      variant="primary"
                      size="lg"
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      onClick={addFile}
                    />
                  ) : (
                    <IconButton
                      label="New file"
                      variant="primary"
                      size="lg"
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      onClick={addFile}
                    />
                  )}
                </div>
              </div>

              {place === 'recent' && query === '' && (
                <section aria-label="Happening now" {...stylex.props(s.live)}>
                  <LiveCanvas />
                  <Cursor id="theo" x={hasRail ? '43%' : '37%'} y="30%" />
                  <Cursor id="mara" x={hasRail ? '61%' : '70%'} y="28%" isSlow />
                  {hasRail && <Cursor id="priya" x="82%" y="34%" />}
                  {hasJoined && <Cursor id={ME} x="16%" y="36%" isSlow />}
                  <div {...stylex.props(s.liveBar)}>
                    <div {...stylex.props(s.grow)}>
                      <h2 {...stylex.props(s.liveName, s.clip)}>{live.name}</h2>
                      <span
                        {...stylex.props(s.small, s.clip)}
                        style={{display: 'block', fontSize: 14, lineHeight: '20px'}}>
                        {capital(names(live.here))}
                        {hasRail && ' are in here now'}
                      </span>
                    </div>
                    <Button
                      label={hasJoined ? 'Leave' : 'Join'}
                      variant={hasJoined ? 'secondary' : 'primary'}
                      onClick={join}
                    />
                  </div>
                </section>
              )}

              <section aria-label={placeName}>
                <div {...stylex.props(s.filesHead)}>
                  {hasRail ? (
                    <h1 {...stylex.props(s.h1)}>{placeName}</h1>
                  ) : (
                    <div {...stylex.props(s.grow)}>
                      <Selector
                        label="Show"
                        isLabelHidden
                        width="100%"
                        value={place}
                        onChange={value => setPlace(value as Place)}
                        options={[
                          {value: 'recent', label: 'All files'},
                          {value: 'starred', label: 'Starred'},
                          ...PROJECTS.map(project => ({value: project.id, label: project.name})),
                        ]}
                      />
                    </div>
                  )}
                  {hasRail && (
                    <Selector
                      label="Sort by"
                      isLabelHidden
                      variant="ghost"
                      value={sort}
                      onChange={setSort}
                      options={[
                        {value: 'edited', label: 'Last edited'},
                        {value: 'name', label: 'Name'},
                      ]}
                    />
                  )}
                  <SegmentedControl label="View" value={view} onChange={setView}>
                    <SegmentedControlItem
                      value="grid"
                      label="Pictures"
                      isLabelHidden
                      icon={<Icon icon={LayoutGridIcon} size="sm" />}
                    />
                    <SegmentedControlItem
                      value="list"
                      label="List"
                      isLabelHidden
                      icon={<Icon icon={ListIcon} size="sm" />}
                    />
                  </SegmentedControl>
                </div>
                {shown.length === 0 && (
                  <EmptyState
                    title={query ? 'No files match' : 'Nothing here yet'}
                    description={
                      query ? \`Nothing in \${placeName} is called “\${query}”.\` : 'Star a file to keep it here.'
                    }
                    actions={
                      <Button
                        label="Show all files"
                        onClick={() => {
                          setQuery('');
                          setPlace('recent');
                        }}
                      />
                    }
                  />
                )}
                {view === 'grid' ? (
                  <ul {...stylex.props(s.grid)}>
                    {shown.map(item => (
                      <li key={item.id} {...stylex.props(s.file)}>
                        <button
                          type="button"
                          {...stylex.props(s.fileOpen)}
                          onClick={() => setChosen(item.id)}>
                          <span {...stylex.props(s.thumb, chosen === item.id && s.thumbOn)}>
                            <Art id={item.art} />
                            {item.here.length > 0 && (
                              <span {...stylex.props(s.inside)}>
                                {item.here.map(id => (
                                  <Face key={id} id={id} />
                                ))}
                              </span>
                            )}
                          </span>
                          <span {...stylex.props(s.fileText)}>
                            <span {...stylex.props(s.fileName)}>{item.name}</span>
                            {metaOf(item)}
                          </span>
                        </button>
                        <span {...stylex.props(s.star)}>{starButton(item)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ul {...stylex.props(s.rows)}>
                    {shown.map(item => (
                      <li key={item.id} {...stylex.props(s.row)}>
                        <span {...stylex.props(s.rowThumb)}>
                          <Art id={item.art} />
                        </span>
                        <span {...stylex.props(s.grow)}>
                          <button
                            type="button"
                            {...stylex.props(s.rowName)}
                            onClick={() => setChosen(item.id)}>
                            {item.name}
                          </button>
                          {metaOf(item)}
                        </span>
                        <span {...stylex.props(s.wide)}>{projectOf(item.project).name}</span>
                        <span {...stylex.props(s.wide)}>
                          {item.by === ME ? 'You' : PEOPLE[item.by].first}
                        </span>
                        {starButton(item)}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {!isWide && <div style={{marginInline: -18}}>{activityPanel}</div>}
            </div>
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={332} padding={0} role="complementary" label="Details">
              {detail ?? activityPanel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isWide && (
        <Drawer
          isOpen={file !== undefined}
          onOpenChange={isOpen => {
            if (!isOpen) setChosen(null);
          }}
          label="File details"
          width={400}
          experimental={{isFullWidthOnMobile: true}}
          padding={0}>
          {detail}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};