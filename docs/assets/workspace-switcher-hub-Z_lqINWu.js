var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Workspace Switcher: every place you work with the assistant, and what is going
 * on in each, without opening any of them.
 *
 * Frame: a 440px list of workspaces, and a room beside it that takes on the
 * color of the workspace you are looking at. The room shows what is running
 * there, what people said while you were away, and one way in.
 *
 * Keys: Up and Down look around, 1-9 jump, Enter opens, / searches, N makes a
 * new one, Alt with Up or Down moves the one you are on. The numbers follow the
 * order you give the list.
 *
 * Opening a workspace makes it the current one and marks it read. Workspaces can
 * be muted, chosen as the one you start in, archived and brought back. The
 * dialog for a new one draws its icon as you type and catches a taken name.
 *
 * Responsive contract:
 * - >900px: list and room side by side.
 * - <=900px: the list fills the screen; a tap slides the room over it, with a
 *   back button.
 *
 * Fixture policy: six fixed workspaces. No clocks, randomness or network.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArrowLeftIcon,
  BellOffIcon,
  ChevronDownIcon,
  PlusIcon,
  SearchIcon,
  SunriseIcon,
  XIcon,
} from 'lucide-react';

// ============= COLOR AND ICONS =============

type ColorId = 'blue' | 'brass' | 'rose' | 'green' | 'orange' | 'violet' | 'teal';
type GlyphId = 'house' | 'book' | 'curtain' | 'rook' | 'pan' | 'moon' | 'leaf' | 'boat';

const COLORS: Record<
  ColorId,
  {tile: string; ink: string; onInk: string; room: string; pick: string}
> = {
  blue: {
    tile: '#4456C7',
    ink: 'light-dark(#3D4DB8, #B3BDFF)',
    onInk: 'light-dark(#FFFFFF, #131A45)',
    room: 'light-dark(#E8EBFA, #1A1E33)',
    pick: 'light-dark(#DDE2F8, #272D4B)',
  },
  brass: {
    tile: '#A86E12',
    ink: 'light-dark(#855408, #F0C274)',
    onInk: 'light-dark(#FFFFFF, #3A2500)',
    room: 'light-dark(#FAEFD9, #2A2113)',
    pick: 'light-dark(#F5E4C2, #3D301A)',
  },
  rose: {
    tile: '#B32C4A',
    ink: 'light-dark(#A2233F, #FFA6B6)',
    onInk: 'light-dark(#FFFFFF, #45101D)',
    room: 'light-dark(#FAE7EB, #2F1A20)',
    pick: 'light-dark(#F6D8DE, #45262E)',
  },
  green: {
    tile: '#2F7857',
    ink: 'light-dark(#27664A, #93D9B7)',
    onInk: 'light-dark(#FFFFFF, #0B2D1D)',
    room: 'light-dark(#E2F1E9, #15271E)',
    pick: 'light-dark(#D0E8DB, #21392D)',
  },
  orange: {
    tile: '#C2571E',
    ink: 'light-dark(#A84613, #FFB88F)',
    onInk: 'light-dark(#FFFFFF, #421A04)',
    room: 'light-dark(#FBE9DE, #2D1E14)',
    pick: 'light-dark(#F7D9C7, #432D1F)',
  },
  violet: {
    tile: '#7547AD',
    ink: 'light-dark(#653A9B, #D2B8F7)',
    onInk: 'light-dark(#FFFFFF, #29104B)',
    room: 'light-dark(#EFE8F8, #241A31)',
    pick: 'light-dark(#E3D7F2, #362849)',
  },
  teal: {
    tile: '#14748A',
    ink: 'light-dark(#0E6274, #8AD6E3)',
    onInk: 'light-dark(#FFFFFF, #03303A)',
    room: 'light-dark(#DEF0F3, #13262B)',
    pick: 'light-dark(#CBE6EB, #1E393F)',
  },
};

/** Standard Astryx tokens, repainted for one workspace. */
function paint(color: ColorId): CSSProperties {
  const {ink, onInk, room, pick} = COLORS[color];
  return {
    '--color-accent': ink,
    '--color-text-accent': ink,
    '--color-icon-accent': ink,
    '--color-on-accent': onInk,
    '--ws-room': room,
    '--ws-pick': pick,
  } as CSSProperties;
}

const GLYPHS: Record<GlyphId, {name: string; art: ReactNode}> = {
  house: {
    name: 'House',
    art: (
      <path
        d="M3.6 11.3L12 4l8.4 7.3V19a1.5 1.5 0 0 1-1.5 1.5H14.5V14.5h-5v6H5.1A1.5 1.5 0 0 1 3.6 19z"
        fill="#fff"
      />
    ),
  },
  book: {
    name: 'Book',
    art: (
      <path
        d="M11.2 6.5C9.2 5 6.3 4.6 3.2 5v12.5c3.1-.4 6 0 8 1.5zM12.8 6.5c2-1.5 4.9-1.9 8-1.5v12.5c-3.1-.4-6 0-8 1.5z"
        fill="#fff"
      />
    ),
  },
  curtain: {
    name: 'Curtain',
    art: (
      <path
        d="M3 4h18v2.6H3zM4 7.8h6.6C10.3 12 8 15 4 16.2zM20 7.8h-6.6c.3 4.2 2.6 7.2 6.6 8.4zM4 17.5c1.2-.3 2.2-.7 3-1.2V20H4zM20 17.5c-1.2-.3-2.2-.7-3-1.2V20h3z"
        fill="#fff"
      />
    ),
  },
  rook: {
    name: 'Rook',
    art: (
      <path
        d="M6 3.5h3v2.2h1.7V3.5h2.6v2.2H15V3.5h3v5L16 10.2l.7 6.3H7.3L8 10.2 6 8.5zM5.8 18h12.4v2.7H5.8z"
        fill="#fff"
      />
    ),
  },
  pan: {
    name: 'Pan',
    art: (
      <>
        <circle cx="9.5" cy="14" r="6.5" fill="#fff" />
        <path d="M14.2 9.3L20.8 2.9" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="9.5" cy="14" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </>
    ),
  },
  moon: {
    name: 'Moon',
    art: (
      <>
        <path d="M19.5 15A8.5 8.5 0 0 1 9 4.5 8.5 8.5 0 1 0 19.5 15z" fill="#fff" />
        <path d="M17 3.5l.9 2.3 2.3.9-2.3.9L17 9.9l-.9-2.3-2.3-.9 2.3-.9z" fill="#fff" />
      </>
    ),
  },
  leaf: {
    name: 'Leaf',
    art: (
      <>
        <path
          d="M20.5 3.5C11 3 4.5 6.8 4.5 13.4c0 4 2.8 6.3 6.8 6.3 7.2 0 10.2-7 9.2-16.2z"
          fill="#fff"
        />
        <path
          d="M3.8 21C6.7 15.7 10 12 15.3 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </>
    ),
  },
  boat: {
    name: 'Boat',
    art: (
      <path
        d="M11.2 3v11.5H4.2zM12.8 6.5l6.3 8h-6.3zM3 16h18c-.6 2.9-2.6 4.5-5.5 4.5h-7C5.6 20.5 3.6 18.9 3 16z"
        fill="#fff"
      />
    ),
  },
};

function Tile({glyph, color, px}: {glyph: GlyphId; color: ColorId; px: number}) {
  const {tile} = COLORS[color];
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 40 40"
      color={tile}
      aria-hidden="true"
      {...stylex.props(s.noShrink)}>
      <rect width="40" height="40" rx="12" fill={tile} />
      <g transform="translate(8 8)">{GLYPHS[glyph].art}</g>
    </svg>
  );
}

// ============= FIXTURES =============

interface Job {
  id: string;
  title: string;
  step: string;
  time: string;
}

interface Message {
  id: string;
  from: string;
  text: string;
  when: string;
}

interface Workspace {
  id: string;
  name: string;
  tag: string;
  glyph: GlyphId;
  color: ColorId;
  people: string[];
  jobs: Job[];
  messages: Message[];
  /** What it says when nothing is going on. */
  quiet: string;
  isMuted?: boolean;
}

const START: Workspace[] = [
  {
    id: 'personal',
    name: 'Personal',
    tag: 'me',
    glyph: 'house',
    color: 'blue',
    people: ['You'],
    jobs: [
      {
        id: 'j1',
        title: 'Compare train times to Lisbon',
        step: 'Checking the night train',
        time: '3 min',
      },
    ],
    messages: [],
    quiet: 'Only you are here.',
  },
  {
    id: 'theatre',
    name: 'North Pier Theatre',
    tag: 'north-pier',
    glyph: 'curtain',
    color: 'rose',
    people: ['Lou', 'Amara', 'Dev', 'Pia', 'You'],
    jobs: [
      {
        id: 'j2',
        title: 'Seat plan for the school show',
        step: 'Placing 140 children and 12 teachers',
        time: '8 min',
      },
      {
        id: 'j3',
        title: 'Program, second draft',
        step: 'Checking names against the cast list',
        time: '2 min',
      },
    ],
    messages: [
      {
        id: 'm1',
        from: 'Lou',
        text: 'Can we print 40 more programs? The school is bringing parents too.',
        when: '10:42 AM',
      },
      {
        id: 'm2',
        from: 'Assistant',
        text: 'The printer needs the file by 4 PM today for Friday delivery.',
        when: '10:38 AM',
      },
      {
        id: 'm3',
        from: 'Dev',
        text: 'The left spotlight is fixed. It was the cable.',
        when: '9:15 AM',
      },
    ],
    quiet: '',
  },
  {
    id: 'books',
    name: 'Juniper Books',
    tag: 'juniper',
    glyph: 'book',
    color: 'brass',
    people: ['Hal', 'Rosa', 'You'],
    jobs: [],
    messages: [
      {
        id: 'm4',
        from: 'Rosa',
        text: 'The poetry order arrived with two boxes missing. I kept the list.',
        when: '9:50 AM',
      },
      {
        id: 'm5',
        from: 'Assistant',
        text: 'Friday’s reading has 31 sign-ups, and the room holds 30.',
        when: 'Yesterday',
      },
    ],
    quiet: '',
  },
  {
    id: 'chess',
    name: 'Harbor Chess Club',
    tag: 'chess',
    glyph: 'rook',
    color: 'green',
    people: ['Goran', 'Mei', 'Tilda', 'Sam', 'Ola', 'You'],
    jobs: [],
    messages: [
      {
        id: 'm6',
        from: 'Goran',
        text: 'Pairings for Thursday are up. You have white against Mei.',
        when: 'Yesterday',
      },
    ],
    quiet: '',
  },
  {
    id: 'kitchen',
    name: 'Kitchen build',
    tag: 'kitchen',
    glyph: 'pan',
    color: 'orange',
    people: ['Noor', 'You'],
    jobs: [
      {
        id: 'j4',
        title: 'Find tiles that match the floor',
        step: 'Asking three shops for samples',
        time: '26 min',
      },
    ],
    messages: [],
    quiet: 'You last looked in on Sunday.',
  },
  {
    id: 'school',
    name: 'Night school',
    tag: 'night-school',
    glyph: 'moon',
    color: 'violet',
    people: ['Ines', 'Karl', 'Bo', 'You'],
    jobs: [],
    messages: [],
    quiet: 'Classes start again on September 7.',
    isMuted: true,
  },
];

const GONE: Workspace[] = [
  {
    id: 'move',
    name: 'The big move',
    tag: 'move',
    glyph: 'boat',
    color: 'teal',
    people: ['Noor', 'You'],
    jobs: [],
    messages: [],
    quiet: 'Finished in March.',
  },
];

const FACE_COLORS = ['#8C4A2F', '#2F6B8C', '#6B4A8C', '#3F7A4E', '#94405E', '#5C6470'];

function faceColor(name: string): string {
  const sum = [...name].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return name === 'You' ? '#4456C7' : FACE_COLORS[sum % FACE_COLORS.length];
}

const toTag = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function lineFor(space: Workspace): string {
  if (space.messages[0]) return \`\${space.messages[0].from}: \${space.messages[0].text}\`;
  if (space.jobs[0]) return space.jobs[0].title;
  return space.quiet;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 900px)';
const CALM = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const baseVars = {
  '--color-background-body': 'light-dark(#FFFFFF, #131416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1F22)',
  '--color-text-primary': 'light-dark(#191B1F, #EEEFF1)',
  '--color-text-secondary': 'light-dark(#565B65, #A9AEB8)',
  '--color-border': 'light-dark(#191B1F1A, #FFFFFF1C)',
  '--color-border-emphasized': 'light-dark(#191B1F3D, #FFFFFF3D)',
  '--ws-sheet': 'light-dark(#FFFFFFB8, #FFFFFF0D)',
} as CSSProperties;

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const arrive = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(8px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  noShrink: {flexShrink: 0, display: 'block'},
  page: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: '440px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  quiet: {color: 'var(--color-text-secondary)'},
  cut: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  strong: {fontWeight: 600},

  // ---- list ----
  side: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0},
  sideHead: {padding: {default: '20px 20px 12px', [PHONE]: '16px 16px 10px'}},
  titleRow: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36, marginBottom: 14},
  h1: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 680, letterSpacing: '-0.018em'},
  list: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: {default: 12, [PHONE]: 8},
    paddingBottom: 16,
  },
  spaces: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  space: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    width: '100%',
    minHeight: 72,
    boxSizing: 'border-box',
    paddingInline: 10,
    paddingBlock: 10,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  spaceOn: {backgroundColor: {default: 'var(--ws-pick)', [PHONE]: 'transparent'}},
  nameRow: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  name: {fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  line: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  marks: {display: 'flex', alignItems: 'center', gap: 10},
  key: {display: {default: 'inline-flex', [PHONE]: 'none'}, width: 26, justifyContent: 'flex-end'},
  count: {
    display: 'grid',
    placeItems: 'center',
    minWidth: 22,
    height: 22,
    boxSizing: 'border-box',
    paddingInline: 7,
    borderRadius: 11,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 13,
    lineHeight: '22px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
  },
  countMuted: {
    backgroundColor: 'var(--color-overlay-pressed)',
    color: 'var(--color-text-secondary)',
  },
  run: {position: 'relative', display: 'grid', placeItems: 'center', width: 24, height: 24},
  runRing: {
    position: 'absolute',
    inset: 0,
    color: 'var(--color-accent)',
    animationName: {default: spin, [CALM]: 'none'},
    animationDuration: '1.4s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  runText: {fontSize: 13, lineHeight: '24px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},

  archive: {marginTop: 16, paddingInline: 10},
  archiveToggle: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 550,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  flip: {display: 'inline-flex', transitionProperty: 'transform', transitionDuration: '160ms'},
  flipped: {transform: 'rotate(180deg)'},
  gone: {display: 'flex', alignItems: 'center', gap: 14, minHeight: 56},
  faded: {opacity: 0.55},
  none: {margin: 0, padding: '14px 10px', color: 'var(--color-text-secondary)'},
  keys: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px 16px',
    padding: '12px 22px 16px',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
    fontSize: 14,
  },
  keyPair: {display: 'inline-flex', alignItems: 'center', gap: 6},

  // ---- room ----
  room: {
    position: {default: 'relative', [PHONE]: 'absolute'},
    inset: {default: 'auto', [PHONE]: 0},
    zIndex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
    margin: {default: '12px 12px 12px 0', [PHONE]: 0},
    borderRadius: {default: 24, [PHONE]: 0},
    overflow: 'hidden',
    backgroundColor: 'var(--ws-room)',
    transitionProperty: 'background-color, transform, visibility',
    transitionDuration: {default: '260ms', [CALM]: '1ms'},
  },
  roomAway: {
    transform: {default: 'none', [PHONE]: 'translateX(100%)'},
    visibility: {default: 'visible', [PHONE]: 'hidden'},
  },
  back: {display: {default: 'none', [PHONE]: 'block'}, padding: '8px 8px 0'},
  roomScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  roomIn: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 760,
    marginInline: 'auto',
    padding: {default: '56px 48px 48px', [PHONE]: '8px 16px 32px'},
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'ease-out',
  },
  hero: {display: 'flex', alignItems: 'center', gap: {default: 20, [PHONE]: 14}},
  h2: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 32, [PHONE]: 24},
    lineHeight: 1.18,
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  tag: {fontFamily: 'var(--font-family-code)', fontSize: 14, color: 'var(--color-text-accent)'},
  bar: {display: 'flex', alignItems: 'center', gap: 8, marginTop: 24},
  faces: {display: 'flex', marginInlineStart: 'auto', paddingInlineStart: 6},
  face: (color: string) => ({
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 32,
    height: 32,
    borderRadius: 99,
    backgroundColor: color,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 650,
  }),
  faceStacked: {marginInlineStart: -6, boxShadow: '0 0 0 2px var(--ws-room)'},
  part: {marginTop: 36},
  partHead: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32, marginBottom: 8},
  h3: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 650},
  sheet: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    borderRadius: 18,
    backgroundColor: 'var(--ws-sheet)',
    overflow: 'hidden',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    boxSizing: 'border-box',
    paddingInline: {default: 18, [PHONE]: 14},
    paddingBlock: 12,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  itemTop: {alignItems: 'flex-start'},
  when: {
    flexShrink: 0,
    fontSize: 14,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  said: {textWrap: 'pretty'},
  still: {
    margin: 0,
    marginTop: 36,
    fontSize: 17,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
  },

  // ---- dialog ----
  form: {display: 'flex', flexDirection: 'column', gap: 20},
  formHead: {display: 'flex', alignItems: 'center', gap: 16},
  h2Small: {
    margin: 0,
    fontSize: 20,
    lineHeight: '26px',
    fontWeight: 680,
    letterSpacing: '-0.015em',
  },
  picks: {
    display: 'grid',
    gridTemplateColumns: 'repeat(8, minmax(0, 44px))',
    gap: {default: 8, [PHONE]: 2},
  },
  label: {marginBottom: 8, fontWeight: 600, fontSize: 14, padding: 0},
  set: {margin: 0, padding: 0, borderWidth: 0, minWidth: 0},
  dot: {
    display: 'grid',
    placeItems: 'center',
    width: '100%',
    aspectRatio: '1',
    padding: 0,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  dotOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  blob: (color: string) => ({width: 28, height: 28, borderRadius: 9, backgroundColor: color}),
  formFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PIECES =============

function Running({count}: {count: number}) {
  return (
    <span
      role="img"
      aria-label={\`\${count} running\`}
      title={\`\${count} running\`}
      {...stylex.props(s.run)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.runRing)}>
        <circle
          cx="12"
          cy="12"
          r="10.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          opacity=".22"
        />
        <path
          d="M12 1.2A10.8 10.8 0 0 1 22.8 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span aria-hidden="true" {...stylex.props(s.runText)}>
        {count}
      </span>
    </span>
  );
}

function Face({name, isStacked = false}: {name: string; isStacked?: boolean}) {
  const color = faceColor(name);
  return (
    <span title={name} {...stylex.props(s.face(color), isStacked && s.faceStacked)}>
      {name[0]}
    </span>
  );
}

function SpaceRow({
  space,
  place,
  isOn,
  isHere,
  isStart,
  onPick,
}: {
  space: Workspace;
  place: number;
  isOn: boolean;
  isHere: boolean;
  isStart: boolean;
  onPick: () => void;
}) {
  const unread = space.messages.length;
  return (
    <li style={paint(space.color)}>
      <button
        type="button"
        data-space={space.id}
        aria-current={isOn || undefined}
        onClick={onPick}
        {...stylex.props(s.space, isOn && s.spaceOn)}>
        <Tile glyph={space.glyph} color={space.color} px={44} />
        <span {...stylex.props(s.grow)}>
          <span {...stylex.props(s.nameRow)}>
            <span {...stylex.props(s.name)}>{space.name}</span>
            {isStart && (
              <Icon icon={SunriseIcon} size="sm" color="secondary" label="You start here" />
            )}
            {space.isMuted && <Icon icon={BellOffIcon} size="sm" color="secondary" label="Muted" />}
          </span>
          <span {...stylex.props(s.cut, s.line)}>
            {isHere && unread === 0 ? 'You are here' : lineFor(space)}
          </span>
        </span>
        <span {...stylex.props(s.marks)}>
          {space.jobs.length > 0 && <Running count={space.jobs.length} />}
          {unread > 0 && (
            <span
              aria-label={\`\${unread} unread\`}
              {...stylex.props(s.count, space.isMuted && s.countMuted)}>
              {unread}
            </span>
          )}
          <span {...stylex.props(s.key)}>{place < 9 && <Kbd keys={String(place + 1)} />}</span>
        </span>
      </button>
    </li>
  );
}

function NewWorkspace({
  spaces,
  onCreate,
  onClose,
}: {
  spaces: Workspace[];
  onCreate: (space: Workspace) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [glyph, setGlyph] = useState<GlyphId>('leaf');
  const [color, setColor] = useState<ColorId>('teal');
  const [source, setSource] = useState('none');
  const tag = toTag(name);
  const taken = spaces.find(space => space.tag === tag);
  const from = spaces.find(space => space.id === source);

  function create() {
    if (tag === '' || taken) return;
    onCreate({
      id: \`new-\${tag}\`,
      name: name.trim(),
      tag,
      glyph,
      color,
      people: from ? from.people : ['You'],
      jobs: [],
      messages: [],
      quiet:
        from && from.people.length > 1
          ? \`Same people as \${from.name}. Nothing said yet.\`
          : 'Only you are here so far.',
    });
  }

  return (
    <form
      style={paint(color)}
      {...stylex.props(s.form)}
      onSubmit={event => {
        event.preventDefault();
        create();
      }}>
      <div {...stylex.props(s.formHead)}>
        <Tile glyph={glyph} color={color} px={56} />
        <div {...stylex.props(s.grow)}>
          <h2 {...stylex.props(s.h2Small, s.cut)}>{name.trim() || 'New workspace'}</h2>
          <span {...stylex.props(s.tag, s.cut)}>#{tag || 'name'}</span>
        </div>
        <IconButton
          label="Close"
          variant="ghost"
          icon={<Icon icon={XIcon} size="sm" />}
          onClick={onClose}
        />
      </div>
      <TextInput
        label="Name"
        size="lg"
        width="100%"
        hasAutoFocus
        placeholder="Garden, choir, taxes"
        value={name}
        onChange={text => setName(text.slice(0, 40))}
        status={taken ? {type: 'error', message: \`\${taken.name} already uses #\${tag}\`} : undefined}
      />
      <fieldset {...stylex.props(s.set)}>
        <legend {...stylex.props(s.label)}>Icon</legend>
        <div {...stylex.props(s.picks)}>
          {(Object.keys(GLYPHS) as GlyphId[]).map(id => (
            <button
              key={id}
              type="button"
              aria-label={GLYPHS[id].name}
              aria-pressed={id === glyph}
              onClick={() => setGlyph(id)}
              {...stylex.props(s.dot, id === glyph && s.dotOn)}>
              <Tile glyph={id} color={color} px={30} />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset {...stylex.props(s.set)}>
        <legend {...stylex.props(s.label)}>Color</legend>
        <div {...stylex.props(s.picks)}>
          {(Object.keys(COLORS) as ColorId[]).map(id => (
            <button
              key={id}
              type="button"
              aria-label={id}
              aria-pressed={id === color}
              onClick={() => setColor(id)}
              {...stylex.props(s.dot, id === color && s.dotOn)}>
              <span {...stylex.props(s.blob(COLORS[id].tile))} />
            </button>
          ))}
        </div>
      </fieldset>
      <Selector
        label="Bring people from"
        width="100%"
        value={source}
        onChange={setSource}
        options={[
          {value: 'none', label: 'Nobody yet'},
          ...spaces
            .filter(space => space.people.length > 1)
            .map(space => ({
              value: space.id,
              label: \`\${space.name}, \${space.people.length} people\`,
            })),
        ]}
      />
      <div {...stylex.props(s.formFoot)}>
        <Button label="Cancel" variant="ghost" size="lg" onClick={onClose} />
        <Button
          label="Create"
          type="submit"
          variant="primary"
          size="lg"
          isDisabled={tag === '' || taken !== undefined}
        />
      </div>
    </form>
  );
}

// ============= PAGE =============

export default function WorkspaceSwitcherHub() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 900px)');
  const [spaces, setSpaces] = useState(START);
  const [gone, setGone] = useState(GONE);
  const [picked, setPicked] = useState('theatre');
  const [here, setHere] = useState('personal');
  const [startId, setStartId] = useState('personal');
  const [query, setQuery] = useState('');
  const [isRoomOpen, setIsRoomOpen] = useState(false);
  const [isMaking, setIsMaking] = useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const want = query.trim().toLowerCase();
  const shown = spaces.filter(space =>
    \`\${space.name} \${space.tag} \${space.people.join(' ')} \${space.jobs.map(job => job.title).join(' ')} \${space.messages.map(message => message.text).join(' ')}\`
      .toLowerCase()
      .includes(want),
  );
  const space =
    shown.find(item => item.id === picked) ?? shown[0] ?? spaces.find(item => item.id === picked);
  const running = spaces.reduce((sum, item) => sum + item.jobs.length, 0);
  const unread = spaces.reduce((sum, item) => sum + (item.isMuted ? 0 : item.messages.length), 0);

  const change = (id: string, next: Partial<Workspace>) =>
    setSpaces(all => all.map(item => (item.id === id ? {...item, ...next} : item)));

  function look(id: string) {
    setPicked(id);
    list.current?.querySelector(\`[data-space="\${id}"]\`)?.scrollIntoView({block: 'nearest'});
  }

  function enter(target: Workspace) {
    setHere(target.id);
    change(target.id, {messages: []});
    if (target.id !== here) toast({body: \`You are in \${target.name} now\`});
  }

  function move(id: string, by: number) {
    const from = spaces.findIndex(item => item.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= spaces.length) return;
    const next = [...spaces];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setSpaces(next);
  }

  function archive(target: Workspace) {
    const at = spaces.indexOf(target);
    const rest = spaces.filter(item => item !== target);
    setSpaces(rest);
    setGone(all => [{...target, jobs: []}, ...all]);
    setPicked(rest[Math.min(at, rest.length - 1)].id);
    setIsRoomOpen(false);
    const dismiss = toast({
      body: \`Archived \${target.name}\`,
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setGone(all => all.filter(item => item.id !== target.id));
            setSpaces(all => [...all.slice(0, at), target, ...all.slice(at)]);
            setPicked(target.id);
            dismiss();
          }}
        />
      ),
    });
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isMaking || event.metaKey || event.ctrlKey) return;
      const target = event.target as HTMLElement;
      const isTyping = target === search.current;
      if (!isTyping && target.closest('input, textarea, [role="menu"], dialog')) return;
      const at = shown.findIndex(item => item.id === space?.id);
      const isArrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
      const by = event.key === 'ArrowDown' ? 1 : -1;
      if (isArrow && event.altKey && space && want === '') move(space.id, by);
      else if (isArrow && !event.altKey) {
        const next = shown[at + by];
        if (next) look(next.id);
      } else if (
        event.key === 'Enter' &&
        space &&
        (isTyping || !target.closest('button') || target.dataset.space)
      ) {
        enter(space);
        setIsRoomOpen(true);
      } else if (event.key === 'Escape' && isTyping) {
        setQuery('');
        search.current?.blur();
      } else if (isTyping || event.altKey) return;
      else if (event.key === '/') search.current?.focus();
      else if (event.key.toLowerCase() === 'n') setIsMaking(true);
      else if (/^[1-9]$/.test(event.key) && shown[Number(event.key) - 1])
        look(shown[Number(event.key) - 1].id);
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const at = space ? spaces.indexOf(space) : -1;
  const totals = [running > 0 && \`\${running} running\`, unread > 0 && \`\${unread} unread\`]
    .filter(Boolean)
    .join(', ');

  return (
    <main style={{...baseVars, ...paint(space?.color ?? 'blue')}} {...stylex.props(s.page)}>
      <section aria-label="Workspaces" inert={isPhone && isRoomOpen} {...stylex.props(s.side)}>
        <div {...stylex.props(s.sideHead)}>
          <div {...stylex.props(s.titleRow)}>
            <div {...stylex.props(s.grow)}>
              <h1 {...stylex.props(s.h1)}>Workspaces</h1>
              <span aria-live="polite" {...stylex.props(s.line)}>
                {totals || 'All quiet'}
              </span>
            </div>
            <Button
              label="New"
              size="lg"
              variant="primary"
              icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
              onClick={() => setIsMaking(true)}
            />
          </div>
          <TextInput
            ref={search}
            label="Search workspaces"
            isLabelHidden
            size="lg"
            width="100%"
            placeholder="Search names, people and messages"
            startIcon={SearchIcon}
            hasClear
            value={query}
            onChange={setQuery}
          />
        </div>
        <div ref={list} {...stylex.props(s.list)}>
          {shown.length === 0 && (
            <p {...stylex.props(s.none)}>No workspace mentions “{query.trim()}”.</p>
          )}
          <ul {...stylex.props(s.spaces)}>
            {shown.map((item, index) => (
              <SpaceRow
                key={item.id}
                space={item}
                place={index}
                isOn={item.id === space?.id}
                isHere={item.id === here}
                isStart={item.id === startId}
                onPick={() => {
                  setPicked(item.id);
                  setIsRoomOpen(true);
                }}
              />
            ))}
          </ul>
          {want === '' && gone.length > 0 && (
            <div {...stylex.props(s.archive)}>
              <button
                type="button"
                aria-expanded={isArchiveOpen}
                onClick={() => setIsArchiveOpen(!isArchiveOpen)}
                {...stylex.props(s.archiveToggle)}>
                {gone.length} archived
                <span {...stylex.props(s.flip, isArchiveOpen && s.flipped)}>
                  <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
                </span>
              </button>
              {isArchiveOpen &&
                gone.map(item => (
                  <div key={item.id} {...stylex.props(s.gone)}>
                    <span {...stylex.props(s.faded)}>
                      <Tile glyph={item.glyph} color={item.color} px={36} />
                    </span>
                    <span {...stylex.props(s.grow, s.cut, s.quiet)}>{item.name}</span>
                    <Button
                      label="Bring back"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setGone(all => all.filter(other => other.id !== item.id));
                        setSpaces(all => [...all, item]);
                        setPicked(item.id);
                      }}
                    />
                  </div>
                ))}
            </div>
          )}
        </div>
        <div aria-hidden="true" {...stylex.props(s.keys)}>
          <span {...stylex.props(s.keyPair)}>
            <Kbd keys="up" />
            <Kbd keys="down" /> look
          </span>
          <span {...stylex.props(s.keyPair)}>
            <Kbd keys="enter" /> open
          </span>
          <span {...stylex.props(s.keyPair)}>
            <Kbd keys="/" /> search
          </span>
          <span {...stylex.props(s.keyPair)}>
            <Kbd keys="n" /> new
          </span>
        </div>
      </section>

      {space && (
        <section aria-label={space.name} {...stylex.props(s.room, !isRoomOpen && s.roomAway)}>
          <div {...stylex.props(s.back)}>
            <IconButton
              label="All workspaces"
              size="lg"
              variant="ghost"
              icon={<Icon icon={ArrowLeftIcon} size="sm" />}
              onClick={() => setIsRoomOpen(false)}
            />
          </div>
          <div {...stylex.props(s.roomScroll)}>
            <div key={space.id} {...stylex.props(s.roomIn)}>
              <div {...stylex.props(s.hero)}>
                <Tile glyph={space.glyph} color={space.color} px={isPhone ? 56 : 72} />
                <div {...stylex.props(s.grow)}>
                  <h2 {...stylex.props(s.h2)}>{space.name}</h2>
                  <span {...stylex.props(s.tag)}>#{space.tag}</span>
                </div>
              </div>
              <div {...stylex.props(s.bar)}>
                {space.id === here ? (
                  <Button label="You are here" size="lg" variant="secondary" isDisabled />
                ) : (
                  <Button label="Open" size="lg" variant="primary" onClick={() => enter(space)} />
                )}
                <MoreMenu
                  label="More"
                  size="lg"
                  variant="ghost"
                  items={[
                    {
                      label: startId === space.id ? 'You start here' : 'Start here',
                      isDisabled: startId === space.id,
                      onClick: () => setStartId(space.id),
                    },
                    {
                      label: space.isMuted ? 'Unmute' : 'Mute',
                      onClick: () => change(space.id, {isMuted: !space.isMuted}),
                    },
                    {label: 'Move up', isDisabled: at === 0, onClick: () => move(space.id, -1)},
                    {
                      label: 'Move down',
                      isDisabled: at === spaces.length - 1,
                      onClick: () => move(space.id, 1),
                    },
                    {type: 'divider'},
                    {
                      label: 'Archive',
                      isDisabled: space.id === here || space.id === startId,
                      onClick: () => archive(space),
                    },
                  ]}
                />
                <div role="img" aria-label={space.people.join(', ')} {...stylex.props(s.faces)}>
                  {space.people.map(person => (
                    <Face key={person} name={person} isStacked />
                  ))}
                </div>
              </div>

              {space.jobs.length > 0 && (
                <div {...stylex.props(s.part)}>
                  <div {...stylex.props(s.partHead)}>
                    <h3 {...stylex.props(s.h3)}>Running</h3>
                  </div>
                  <ul {...stylex.props(s.sheet)}>
                    {space.jobs.map(job => (
                      <li key={job.id} {...stylex.props(s.item)}>
                        <div {...stylex.props(s.grow)}>
                          <div {...stylex.props(s.strong)}>{job.title}</div>
                          <div {...stylex.props(s.line)}>{job.step}</div>
                        </div>
                        <span {...stylex.props(s.when)}>{job.time}</span>
                        <span {...stylex.props(s.noShrink)}>
                          <Button
                            label={\`Stop \${job.title}\`}
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const before = space.jobs;
                              change(space.id, {jobs: before.filter(item => item !== job)});
                              const dismiss = toast({
                                body: \`Stopped \${job.title}\`,
                                endContent: (
                                  <Button
                                    label="Keep going"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      change(space.id, {jobs: before});
                                      dismiss();
                                    }}
                                  />
                                ),
                              });
                            }}>
                            Stop
                          </Button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {space.messages.length > 0 && (
                <div {...stylex.props(s.part)}>
                  <div {...stylex.props(s.partHead)}>
                    <h3 {...stylex.props(s.h3, s.grow)}>New for you</h3>
                    <Button
                      label="Mark as read"
                      size="sm"
                      variant="ghost"
                      onClick={() => change(space.id, {messages: []})}
                    />
                  </div>
                  <ul {...stylex.props(s.sheet)}>
                    {space.messages.map(message => (
                      <li key={message.id} {...stylex.props(s.item, s.itemTop)}>
                        {message.from === 'Assistant' ? (
                          <Tile glyph={space.glyph} color={space.color} px={32} />
                        ) : (
                          <Face name={message.from} />
                        )}
                        <div {...stylex.props(s.grow)}>
                          <div {...stylex.props(s.strong)}>{message.from}</div>
                          <div {...stylex.props(s.said)}>{message.text}</div>
                        </div>
                        <span {...stylex.props(s.when)}>{message.when}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {space.messages.length === 0 && (
                <p {...stylex.props(s.still)}>{space.quiet || 'You have read everything here.'}</p>
              )}
            </div>
          </div>
        </section>
      )}

      <Dialog
        isOpen={isMaking}
        onOpenChange={setIsMaking}
        width={480}
        padding={6}
        aria-label="New workspace">
        {isMaking && (
          <NewWorkspace
            spaces={[...spaces, ...gone]}
            onClose={() => setIsMaking(false)}
            onCreate={made => {
              setSpaces(all => [...all, made]);
              setPicked(made.id);
              setQuery('');
              setIsMaking(false);
              setIsRoomOpen(true);
            }}
          />
        )}
      </Dialog>
    </main>
  );
}
`;export{e as default};