var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Northbeam: the page for one event, built around one question.
 *
 * Frame: top bar 56, then a 1080px document in two columns.
 *   side 344   poster, hosts, replies by answer (sticky while reading)
 *   main       title, when, where, "Are you coming?", agenda, link, map,
 *              guest list, questions
 *
 * One reply drives the page. Answering moves you between the counts, seats
 * you in the room drawing, adds you to the guest list, and marks which parts
 * of the day you can follow if you join online.
 *
 * Responsive contract:
 *   >=960px  two columns, side column sticky
 *   <960px   one column; the poster becomes a banner above the title
 *   <600px   agenda times move above the session, reply buttons stay 48px
 *
 * Fixture policy: fixed guest list and copy, generated SVG poster and map.
 * No clocks, no randomness, no network.
 */

import {useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  BookmarkIcon,
  CalendarPlusIcon,
  CheckIcon,
  CopyIcon,
  LinkIcon,
  MinusIcon,
  NavigationIcon,
  PlusIcon,
  SearchIcon,
  ShareIcon,
  VideoIcon,
} from 'lucide-react';

// ============= DATA =============

type Answer = 'yes' | 'maybe' | 'no';
type Reply = Answer | 'waiting';
type Mode = 'room' | 'online';

interface Guest {
  name: string;
  team: string;
  reply: Reply;
  mode?: Mode;
  note?: string;
}

const SEATS = 24;
const LINK = 'meet.northbeam.test/studio-day';
const ADDRESS = '410 Mission Creek Way, San Francisco';

const g = (name: string, team: string, reply: Reply, mode?: Mode, note?: string): Guest => ({
  name,
  team,
  reply,
  mode,
  note,
});

const GUESTS: Guest[] = [
  g('Dana Whitfield', 'Product', 'yes', 'room'),
  g('Jonah Fields', 'Design', 'yes', 'room'),
  g('Priya Nair', 'Pricing', 'yes', 'room', 'Can bring the pilot numbers'),
  g('Sam Okafor', 'Growth', 'yes', 'room'),
  g('Mei Tan', 'Engineering', 'yes', 'room'),
  g('Jordan Ellis', 'Data', 'yes', 'online', 'In Chicago that week'),
  g('Alex Kim', 'Platform', 'yes', 'room'),
  g('Lena Koch', 'Support', 'yes', 'online'),
  g('Tom Adeyemi', 'Sales', 'yes', 'room'),
  g('Ruth Castellanos', 'Research', 'yes', 'room'),
  g('Ivo Marek', 'Engineering', 'yes', 'room'),
  g('Hana Watanabe', 'Design', 'yes', 'online', 'Joining from Osaka'),
  g('Elias Berg', 'Engineering', 'yes', 'room'),
  g('Noor Haddad', 'Marketing', 'yes', 'room'),
  g('Caleb Stone', 'Finance', 'yes', 'room'),
  g('Wren Holloway', 'Research', 'yes', 'room'),
  g('Marcus Bell', 'Platform', 'maybe', undefined, 'Depends on the release'),
  g('Sofia Ramos', 'Marketing', 'maybe'),
  g('Ken Tanaka', 'Engineering', 'maybe'),
  g('Ada Osei', 'Support', 'maybe', undefined, 'Will know on Monday'),
  g('Jonas Weber', 'Data', 'no', undefined, 'On leave'),
  g('Tessa Lund', 'Sales', 'no'),
  g('Omar Farouk', 'Growth', 'waiting'),
  g('Bea Lindholm', 'Design', 'waiting'),
  g('Victor Hale', 'Finance', 'waiting'),
];

const YOU = 'Maya Chen';

interface Session {
  id: string;
  from: string;
  to: string;
  title: string;
  about: string;
  people: string[];
  isStreamed: boolean;
}

const SESSIONS: Session[] = [
  {id: 's1', from: '10:00', to: '10:30', title: 'Coffee and hellos', about: 'Badges are at the door. Pastries go fast.', people: [], isStreamed: false},
  {id: 's2', from: '10:30', to: '11:15', title: 'What Atlas taught us', about: 'Three things we got right and four we would do again differently.', people: ['Dana Whitfield'], isStreamed: true},
  {id: 's3', from: '11:15', to: '12:30', title: 'Fix one rough edge', about: 'Pick a small annoyance from the wall, pair up, and ship it before lunch.', people: ['Jonah Fields', 'Mei Tan'], isStreamed: false},
  {id: 's4', from: '12:30', to: '1:45', title: 'Lunch on the roof', about: 'Tacos. Tell us in the notes if you need something else.', people: [], isStreamed: false},
  {id: 's5', from: '1:45', to: '3:00', title: 'Seven-minute talks', about: 'Pricing pilots, a support story, and why the map tiles were wrong.', people: ['Priya Nair', 'Lena Koch', 'Ivo Marek'], isStreamed: true},
  {id: 's6', from: '3:15', to: '4:00', title: 'The autumn plan', about: 'A draft, on purpose. Bring the hard questions.', people: ['Dana Whitfield', 'Alex Kim'], isStreamed: true},
  {id: 's7', from: '4:00', to: '5:00', title: 'Something cold', about: 'Stay for one, or stay until the lights go off.', people: [], isStreamed: false},
];

interface Question {
  id: string;
  name: string;
  when: string;
  text: string;
}

const QUESTIONS: Question[] = [
  {id: 'q1', name: 'Tom Adeyemi', when: 'Tuesday', text: 'Is there somewhere to lock a bike?'},
  {id: 'q2', name: 'Dana Whitfield', when: 'Tuesday', text: 'Yes, racks in the courtyard. The gate code is in your invitation.'},
  {id: 'q3', name: 'Hana Watanabe', when: 'Yesterday', text: 'Will the talks be recorded? It is 2 AM here for the last one.'},
  {id: 'q4', name: 'Jonah Fields', when: 'Yesterday', text: 'All three streamed sessions are recorded. Links go out the next morning.'},
];

const ANSWERS: Array<{id: Answer; label: string}> = [
  {id: 'yes', label: 'Yes'},
  {id: 'maybe', label: 'Maybe'},
  {id: 'no', label: 'No'},
];

const REPLY_LABEL: Record<Reply, string> = {yes: 'Going', maybe: 'Maybe', no: 'Can’t go', waiting: 'No reply'};
const REPLY_ORDER: Reply[] = ['yes', 'maybe', 'no', 'waiting'];

// ============= STYLES =============

const PALETTE = {
  '--nb-brand': 'light-dark(#B8430F, #FFA36B)',
  '--nb-on-brand': 'light-dark(#FFFFFF, #331202)',
  '--nb-soft': 'light-dark(#FCEBE0, #43281A)',
  '--nb-ink': 'light-dark(#7D2C07, #FFD2B5)',
  '--nb-yes': 'light-dark(#1F8A5B, #55C894)',
  '--nb-maybe': 'light-dark(#DD9416, #F1B749)',
  '--nb-no': 'light-dark(#8A97A5, #7C858F)',
  '--nb-waiting': 'light-dark(#D8DFE6, #43474D)',
  '--nb-land': 'light-dark(#EEF1EC, #24282A)',
  '--nb-block': 'light-dark(#E1E6DF, #2D3234)',
  '--nb-road': 'light-dark(#FFFFFF, #3A4043)',
  '--nb-water': 'light-dark(#C9E1EE, #1B3442)',
  '--nb-park': 'light-dark(#CDE6CB, #23412F)',
  '--nb-map-ink': 'light-dark(#5C6B70, #A5B1B6)',
} as CSSProperties;

const REPLY_COLOR: Record<Reply, string> = {
  yes: 'var(--nb-yes)',
  maybe: 'var(--nb-maybe)',
  no: 'var(--nb-no)',
  waiting: 'var(--nb-waiting)',
};

const STACK = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 599px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const reveal = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-4px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  page: {
    minHeight: '100dvh',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  bar: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 56,
    paddingInline: {default: 20, [PHONE]: 16},
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, marginInlineEnd: 'auto'},
  mark: {width: 26, height: 26},

  doc: {
    display: 'grid',
    gridTemplateColumns: {default: '344px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 56,
    rowGap: 28,
    alignItems: 'start',
    maxWidth: {default: 1080, [STACK]: 680},
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 20, [PHONE]: 16},
    paddingBlockStart: {default: 36, [PHONE]: 16},
    paddingBlockEnd: 96,
  },
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: 28,
    position: {default: 'sticky', [STACK]: 'static'},
    insetBlockStart: 92,
    minWidth: 0,
  },
  poster: {
    display: 'block',
    width: '100%',
    aspectRatio: {default: '1 / 1', [STACK]: '2 / 1'},
    borderRadius: 'var(--radius-page)',
    overflow: 'hidden',
  },
  main: {display: 'flex', flexDirection: 'column', gap: 44, minWidth: 0},

  intro: {display: 'flex', flexDirection: 'column', gap: 20},
  title: {
    margin: 0,
    fontSize: {default: 46, [PHONE]: 34},
    lineHeight: {default: '50px', [PHONE]: '38px'},
    letterSpacing: '-0.03em',
    textWrap: 'balance',
  },
  facts: {display: 'flex', flexDirection: 'column', gap: 14},
  fact: {display: 'flex', alignItems: 'center', gap: 14},
  tile: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: 46,
    height: 46,
    flexShrink: 0,
    overflow: 'hidden',
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-element)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  tileMonth: {
    width: '100%',
    textAlign: 'center',
    fontSize: 11,
    lineHeight: '16px',
    fontWeight: 600,
    backgroundColor: 'var(--nb-soft)',
    color: 'var(--nb-ink)',
  },
  tileDate: {flexGrow: 1, fontSize: 18, lineHeight: '28px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  factMain: {fontWeight: 600},
  muted: {color: 'var(--color-text-secondary)', margin: 0},
  small: {fontSize: 13, lineHeight: '18px'},
  numbers: {fontVariantNumeric: 'tabular-nums'},
  prose: {margin: 0, maxWidth: '62ch', textWrap: 'pretty'},

  reply: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    padding: {default: 24, [PHONE]: 16},
    borderRadius: 'var(--radius-page)',
    backgroundColor: 'var(--color-background-body)',
  },
  replyHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap'},
  h2: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em'},
  answers: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8},
  answer: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-background-surface)',
      [HOVER]: {default: 'var(--color-background-surface)', ':hover': 'var(--nb-soft)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  answerOn: {
    borderColor: 'transparent',
    backgroundColor: {
      default: 'var(--nb-brand)',
      [HOVER]: {default: 'var(--nb-brand)', ':hover': 'var(--nb-brand)'},
    },
    color: 'var(--nb-on-brand)',
  },
  follow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
    animationName: reveal,
    animationDuration: {default: '180ms', [CALM]: '0s'},
  },
  followRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap'},
  stepper: {display: 'flex', alignItems: 'center', gap: 4},
  stepValue: {minWidth: 28, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  room: {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
    paddingBlockStart: 18,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  roomArt: {width: {default: 212, [PHONE]: 150}, flexShrink: 0},

  section: {display: 'flex', flexDirection: 'column', gap: 16},
  sectionHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  sessions: {display: 'flex', flexDirection: 'column'},
  session: {
    display: 'grid',
    gridTemplateColumns: {default: '104px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 16,
    paddingBlock: 16,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  sessionTime: {
    gridColumn: {default: 'auto', [PHONE]: '1'},
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    fontSize: 14,
  },
  sessionBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    minWidth: 0,
    gridColumn: {default: 'auto', [PHONE]: '1'},
  },
  sessionTitle: {fontWeight: 600, fontSize: 16},
  sessionOff: {opacity: 0.55},
  sessionSave: {
    gridColumn: {default: 'auto', [PHONE]: '2'},
    gridRow: {default: 'auto', [PHONE]: '1 / 3'},
  },
  people: {display: 'flex', flexWrap: 'wrap', gap: 14, paddingBlockStart: 6},
  person: {display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14},
  saveMark: {color: 'var(--nb-brand)', fill: 'currentColor'},
  tag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    marginInlineStart: 8,
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--nb-ink)',
    whiteSpace: 'nowrap',
  },
  tagOff: {color: 'var(--color-text-secondary)'},

  linkRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    flexWrap: 'wrap',
    padding: 16,
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  linkBadge: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--nb-soft)',
    color: 'var(--nb-ink)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  linkText: {fontWeight: 600, overflowWrap: 'anywhere'},

  map: {
    display: 'block',
    width: '100%',
    height: 'auto',
    borderRadius: 'var(--radius-container)',
    overflow: 'hidden',
  },
  mapEnd: {display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'},

  spread: {display: 'flex', gap: 2, height: 10, borderRadius: 'var(--radius-full)', overflow: 'hidden'},
  spreadPart: {
    height: '100%',
    minWidth: 3,
    transitionProperty: 'flex-grow',
    transitionDuration: {default: '260ms', [CALM]: '0s'},
  },
  counts: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', marginInline: -8},
  count: {
    appearance: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    minWidth: 0,
    padding: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  countValue: {fontSize: 24, lineHeight: '28px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  countLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
  },
  dot: {width: 8, height: 8, flexShrink: 0, borderRadius: '50%'},

  hosts: {display: 'flex', flexDirection: 'column', gap: 12},
  host: {display: 'flex', alignItems: 'center', gap: 12},

  tools: {display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap'},
  search: {width: {default: 220, [PHONE]: '100%'}},
  guests: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 48,
  },
  guest: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, minWidth: 0},
  guestName: {fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8},
  you: {
    paddingInline: 7,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--nb-soft)',
    color: 'var(--nb-ink)',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 600,
  },
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  thread: {display: 'flex', flexDirection: 'column', gap: 20},
  comment: {display: 'flex', gap: 12},
  commentHead: {display: 'flex', alignItems: 'baseline', gap: 8},
  composer: {display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end'},
  full: {width: '100%'},
});

// ============= ART =============

type TileKind = 'sun' | 'quarter' | 'half' | 'stripes' | 'dots' | 'leaf' | 'steps' | 'ring';

const INKS = {
  coral: '#F0683A',
  sun: '#FFC145',
  cream: '#FFF1DC',
  plum: '#4A1E3A',
  teal: '#1F7A78',
  sky: '#9AD4D6',
};

const POSTER: Array<[TileKind, string, string, number]> = [
  ['quarter', INKS.sun, INKS.coral, 0],
  ['sun', INKS.cream, INKS.coral, 0],
  ['stripes', INKS.teal, INKS.sky, 0],
  ['half', INKS.plum, INKS.sun, 180],
  ['leaf', INKS.sky, INKS.teal, 0],
  ['steps', INKS.coral, INKS.cream, 0],
  ['quarter', INKS.sun, INKS.plum, 180],
  ['dots', INKS.cream, INKS.teal, 0],
  ['half', INKS.cream, INKS.plum, 90],
  ['ring', INKS.sun, INKS.teal, 0],
  ['leaf', INKS.plum, INKS.coral, 90],
  ['quarter', INKS.sky, INKS.cream, 270],
  ['dots', INKS.plum, INKS.sun, 0],
  ['quarter', INKS.teal, INKS.sky, 90],
  ['sun', INKS.coral, INKS.cream, 0],
  ['stripes', INKS.sun, INKS.plum, 90],
];

function TileArt({kind, color}: {kind: TileKind; color: string}) {
  switch (kind) {
    case 'sun':
      return <circle cx="50" cy="50" r="34" fill={color} />;
    case 'ring':
      return <circle cx="50" cy="50" r="27" fill="none" stroke={color} strokeWidth="18" />;
    case 'quarter':
      return <path d="M0 0h100A100 100 0 0 1 0 100z" fill={color} />;
    case 'half':
      return <path d="M0 50a50 50 0 0 1 100 0z M0 100a50 50 0 0 1 100 0z" fill={color} />;
    case 'leaf':
      return <path d="M0 100V50A50 50 0 0 1 50 0h50v50a50 50 0 0 1-50 50z" fill={color} />;
    case 'steps':
      return <path d="M0 100V75h25V50h25V25h25V0h25v100z" fill={color} />;
    case 'stripes':
      return <path d="M0 10h100v15H0zM0 42h100v15H0zM0 74h100v15H0z" fill={color} />;
    case 'dots':
      return (
        <>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <circle key={i} cx={20 + (i % 3) * 30} cy={20 + Math.floor(i / 3) * 30} r="8" fill={color} />
          ))}
        </>
      );
  }
}

function Poster({isBanner}: {isBanner: boolean}) {
  const tiles = isBanner ? POSTER.slice(0, 8) : POSTER;
  return (
    <svg
      viewBox={isBanner ? '0 0 400 200' : '0 0 400 400'}
      role="img"
      aria-label="Poster: a quilt of suns, leaves and stripes"
      {...stylex.props(s.poster)}>
      {tiles.map(([kind, back, front, turn], i) => (
        <g key={i} transform={\`translate(\${(i % 4) * 100} \${Math.floor(i / 4) * 100})\`}>
          <rect width="100.5" height="100.5" fill={back} />
          <g transform={\`rotate(\${turn} 50 50)\`}>
            <TileArt kind={kind} color={front} />
          </g>
        </g>
      ))}
    </svg>
  );
}

function NorthbeamMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="8" fill="var(--nb-brand)" />
      <path d="M13 5l6.5 15.5L13 16.6l-6.5 3.9z" fill="var(--nb-on-brand)" />
    </svg>
  );
}

/** The room from above: long tables, one circle per seat. */
function RoomPlan({taken, yours}: {taken: number; yours: number}) {
  return (
    <svg
      viewBox="0 0 212 84"
      role="img"
      aria-label={\`\${taken + yours} of \${SEATS} seats taken\${yours > 0 ? \`, \${yours} for you\` : ''}\`}
      {...stylex.props(s.roomArt)}>
      {[0, 1].map(table => (
        <rect
          key={table}
          x={table * 110 + 2}
          y="24"
          width="98"
          height="36"
          rx="8"
          fill="var(--color-background-surface)"
          stroke="var(--color-border-emphasized)"
        />
      ))}
      {Array.from({length: SEATS}, (_, i) => {
        const table = Math.floor(i / 12);
        const seat = i % 12;
        const isYours = i >= taken && i < taken + yours;
        const isTaken = i < taken;
        return (
          <circle
            key={i}
            cx={table * 110 + 11 + (seat % 6) * 16}
            cy={seat < 6 ? 13 : 71}
            r={isYours ? 6.5 : 5.5}
            fill={isYours ? 'var(--nb-brand)' : isTaken ? 'var(--nb-no)' : 'none'}
            stroke={isYours ? 'var(--nb-brand)' : isTaken ? 'var(--nb-no)' : 'var(--color-border-emphasized)'}
            strokeWidth="1.4"
          />
        );
      })}
    </svg>
  );
}

function VenueMap({isPhone}: {isPhone: boolean}) {
  return (
    <svg
      viewBox={isPhone ? '130 0 440 260' : '0 0 640 260'}
      role="img"
      aria-label="Map: seven minutes on foot from 4th and King station, along the creek"
      {...stylex.props(s.map)}>
      <rect width="640" height="260" fill="var(--nb-land)" />
      <g fill="var(--nb-block)">
        <path d="M18 14h118v58H18zM154 14h96v58h-96zM268 14h112v58H268zM398 14h94v58h-94zM510 14h112v58H510z" />
        <path d="M18 90h118v52H18zM268 90h112v52H268zM398 90h94v52h-94zM510 90h112v52H510z" />
      </g>
      <rect x="154" y="90" width="96" height="52" rx="6" fill="var(--nb-park)" />
      <path d="M0 214c90-26 170 4 262-10s150-30 230-14 100 6 148-8v78H0z" fill="var(--nb-water)" />
      <path d="M0 166h640" stroke="var(--nb-road)" strokeWidth="14" />
      <path d="M259 0v166M389 0v166M0 81h640M501 0v166M145 0v166" stroke="var(--nb-road)" strokeWidth="10" fill="none" />
      <g fill="var(--nb-map-ink)" fontSize="11" fontFamily="var(--font-family-body)">
        <text x="516" y="170">
          Mission Creek Way
        </text>
        <text x="300" y="234">
          Mission Creek
        </text>
        <text x="172" y="120">
          Courtyard
        </text>
      </g>
      <path
        d="M196 60V81h63v85h176v-16"
        fill="none"
        stroke="var(--nb-brand)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1 8"
      />
      <circle cx="196" cy="48" r="13" fill="var(--color-background-inverted)" />
      <path
        d="M191 43.5h10v7h-10zM192 53.5l-1.5 2M200 53.5l1.5 2"
        stroke="var(--color-background-surface)"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
      <text x="215" y="46" fontSize="12" fontWeight="600" fill="var(--color-text-primary)" fontFamily="var(--font-family-body)">
        4th
      </text>
      <text x="215" y="60" fontSize="12" fontWeight="600" fill="var(--color-text-primary)" fontFamily="var(--font-family-body)">
        and King
      </text>
      <path d="M435 150c-14-18-21-28-21-39a21 21 0 1 1 42 0c0 11-7 21-21 39z" fill="var(--nb-brand)" />
      <circle cx="435" cy="111" r="8" fill="var(--nb-on-brand)" />
    </svg>
  );
}

// ============= PAGE =============

function Section({title, aside, children}: {title: string; aside?: ReactNode; children: ReactNode}) {
  return (
    <section aria-label={title} {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={2} xstyle={s.h2}>
          {title}
        </Heading>
        {aside}
      </div>
      {children}
    </section>
  );
}

function EventPage() {
  const toast = useToast();
  const isStacked = useMediaQuery('(max-width: 959px)');
  const isPhone = useMediaQuery('(max-width: 599px)');
  const guestsRef = useRef<HTMLDivElement>(null);

  const [answer, setAnswer] = useState<Answer | null>(null);
  const [mode, setMode] = useState<Mode>('room');
  const [plus, setPlus] = useState(0);
  const [knowBy, setKnowBy] = useState('monday');
  const [regret, setRegret] = useState('');
  const [saved, setSaved] = useState<Set<string>>(() => new Set(['s2']));
  const [filter, setFilter] = useState<Reply | 'all'>('all');
  const [query, setQuery] = useState('');
  const [isListOpen, setIsListOpen] = useState(false);
  const [questions, setQuestions] = useState(QUESTIONS);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState<'link' | 'address' | null>(null);

  const guests = useMemo<Guest[]>(() => {
    const you: Guest = {
      name: YOU,
      team: 'Design',
      reply: answer ?? 'waiting',
      mode: answer === 'yes' ? mode : undefined,
      note:
        answer === 'yes' && mode === 'room' && plus > 0
          ? \`Bringing \${plus}\`
          : answer === 'maybe'
            ? \`Will know by \${knowBy === 'monday' ? 'Monday' : knowBy === 'wednesday' ? 'Wednesday' : 'the morning'}\`
            : answer === 'no' && regret.trim()
              ? regret.trim()
              : undefined,
    };
    return [you, ...GUESTS];
  }, [answer, mode, plus, knowBy, regret]);

  const yours = answer === 'yes' && mode === 'room' ? 1 + plus : 0;
  const othersInRoom = GUESTS.filter(guest => guest.reply === 'yes' && guest.mode === 'room').length;
  const seatsLeft = SEATS - othersInRoom - yours;
  const extra = answer === 'yes' && mode === 'room' ? plus : 0;
  const total = (reply: Reply) => guests.filter(guest => guest.reply === reply).length + (reply === 'yes' ? extra : 0);

  const words = query.trim().toLowerCase();
  const listed = guests.filter(
    guest =>
      (filter === 'all' || guest.reply === filter) &&
      (words === '' || guest.name.toLowerCase().includes(words) || guest.team.toLowerCase().includes(words)),
  );

  const listLimit = isPhone ? 8 : 12;
  const isListCut = !isListOpen && listed.length > listLimit + 2;
  const isOnline = answer === 'yes' && mode === 'online';
  const savedCount = SESSIONS.filter(session => saved.has(session.id) && (!isOnline || session.isStreamed)).length;

  const status =
    answer === 'yes'
      ? mode === 'online'
        ? 'You’re joining online'
        : plus > 0
          ? \`You’re in, with \${plus} \${plus === 1 ? 'guest' : 'guests'}\`
          : 'You’re in'
      : answer === 'maybe'
        ? 'We’ll hold a seat'
        : answer === 'no'
          ? 'Thanks for telling us'
          : 'Reply by Monday, July 20';

  const copy = (what: 'link' | 'address') => {
    setCopied(what);
    toast({body: what === 'link' ? 'Link copied' : 'Address copied'});
  };

  const showGuests = (reply: Reply) => {
    setFilter(reply);
    setQuery('');
    guestsRef.current?.scrollIntoView({block: 'start', behavior: 'smooth'});
  };

  const post = () => {
    const text = draft.trim();
    if (!text) return;
    setQuestions(all => [...all, {id: \`mine-\${all.length}\`, name: YOU, when: 'Just now', text}]);
    setDraft('');
  };

  const breakdown = (
    <section aria-label="Replies" {...stylex.props(s.section)}>
      <Heading level={2} xstyle={s.h2}>
        Replies
      </Heading>
      <div aria-hidden="true" {...stylex.props(s.spread)}>
        {REPLY_ORDER.map(reply => (
          <span key={reply} style={{flexGrow: total(reply), background: REPLY_COLOR[reply]}} {...stylex.props(s.spreadPart)} />
        ))}
      </div>
      <div {...stylex.props(s.counts)}>
        {REPLY_ORDER.map(reply => (
          <button
            key={reply}
            type="button"
            aria-label={\`\${total(reply)} \${REPLY_LABEL[reply]}, show them\`}
            onClick={() => showGuests(reply)}
            {...stylex.props(s.count)}>
            <span {...stylex.props(s.countValue)}>{total(reply)}</span>
            <span {...stylex.props(s.countLabel)}>
              <span style={{background: REPLY_COLOR[reply]}} {...stylex.props(s.dot)} />
              {REPLY_LABEL[reply]}
            </span>
          </button>
        ))}
      </div>
    </section>
  );

  const hosts = (
    <section aria-label="Hosts" {...stylex.props(s.hosts)}>
      {[
        ['Dana Whitfield', 'Host'],
        ['Jonah Fields', 'Host, runs the workshop'],
      ].map(([name, role]) => (
        <div key={name} {...stylex.props(s.host)}>
          <Avatar name={name} size={36} />
          <div>
            <div {...stylex.props(s.factMain)}>{name}</div>
            <div {...stylex.props(s.muted, s.small)}>{role}</div>
          </div>
        </div>
      ))}
    </section>
  );

  const replyCard = (
    <section aria-label="Your reply" {...stylex.props(s.reply)}>
      <div {...stylex.props(s.replyHead)}>
        <Heading level={2} xstyle={s.h2}>
          Are you coming?
        </Heading>
        <span aria-live="polite" {...stylex.props(s.muted, s.small)}>
          {status}
        </span>
      </div>
      <div role="group" aria-label="Your answer" {...stylex.props(s.answers)}>
        {ANSWERS.map(option => {
          const isOn = answer === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => setAnswer(isOn ? null : option.id)}
              {...stylex.props(s.answer, isOn && s.answerOn)}>
              {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
              {option.label}
            </button>
          );
        })}
      </div>

      {answer === 'yes' && (
        <div key="yes" {...stylex.props(s.follow)}>
          <div {...stylex.props(s.followRow)}>
            <span>How will you join?</span>
            <SegmentedControl label="How will you join?" value={mode} onChange={value => setMode(value as Mode)}>
              <SegmentedControlItem value="room" label="In the room" />
              <SegmentedControlItem value="online" label="Online" />
            </SegmentedControl>
          </div>
          {mode === 'room' ? (
            <div {...stylex.props(s.followRow)}>
              <span>Bringing anyone?</span>
              <div {...stylex.props(s.stepper)}>
                <IconButton
                  label="One guest fewer"
                  variant="secondary"
                  icon={<Icon icon={MinusIcon} size="sm" />}
                  isDisabled={plus === 0}
                  onClick={() => setPlus(plus - 1)}
                />
                <span aria-live="polite" {...stylex.props(s.stepValue)}>
                  {plus}
                </span>
                <IconButton
                  label="One guest more"
                  variant="secondary"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  isDisabled={plus === 3 || seatsLeft === 0}
                  onClick={() => setPlus(plus + 1)}
                />
              </div>
            </div>
          ) : (
            <p {...stylex.props(s.muted)}>Three sessions are streamed. The rest only happen in the room.</p>
          )}
        </div>
      )}
      {answer === 'maybe' && (
        <div key="maybe" {...stylex.props(s.follow)}>
          <Selector
            label="When will you know?"
            size="lg"
            value={knowBy}
            onChange={setKnowBy}
            options={[
              {value: 'monday', label: 'By Monday, July 20'},
              {value: 'wednesday', label: 'By Wednesday, July 22'},
              {value: 'morning', label: 'That morning'},
            ]}
          />
        </div>
      )}
      {answer === 'no' && (
        <div key="no" {...stylex.props(s.follow)}>
          <TextInput
            label="Tell Dana why"
            isOptional
            size="lg"
            placeholder="I’m away that week"
            value={regret}
            onChange={setRegret}
          />
        </div>
      )}

      <div {...stylex.props(s.room)}>
        <RoomPlan taken={othersInRoom} yours={yours} />
        <div {...stylex.props(s.grow)}>
          <div {...stylex.props(s.factMain, s.numbers)}>
            {seatsLeft} {seatsLeft === 1 ? 'seat' : 'seats'} left
          </div>
          <div {...stylex.props(s.muted, s.small)}>
            {yours > 1 ? 'Your seats are filled in' : yours === 1 ? 'Your seat is filled in' : \`The room holds \${SEATS}\`}
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <header {...stylex.props(s.bar)}>
        <span {...stylex.props(s.brand)}>
          <NorthbeamMark />
          Northbeam
        </span>
        {isPhone ? (
          <IconButton
            label="Share"
            variant="ghost"
            icon={<Icon icon={ShareIcon} size="sm" />}
            onClick={() => copy('link')}
          />
        ) : (
          <Button
            label="Share"
            variant="ghost"
            icon={<Icon icon={ShareIcon} size="sm" />}
            onClick={() => copy('link')}
          />
        )}
        <DropdownMenu
          button={{
            label: isPhone ? 'Add' : 'Add to calendar',
            variant: answer === 'yes' ? 'primary' : 'secondary',
            icon: <Icon icon={CalendarPlusIcon} size="sm" />,
          }}
          items={['Google Calendar', 'Outlook', 'Apple Calendar'].map(label => ({
            label,
            onClick: () => toast({body: \`Added to \${label}\`}),
          }))}
        />
        <MoreMenu
          label="More"
          items={[
            {label: 'Message the hosts', onClick: () => toast({body: 'Opening a message to Dana and Jonah'})},
            {label: 'Mute this event', onClick: () => toast({body: 'You won’t get updates about this event'})},
          ]}
        />
      </header>

      <main {...stylex.props(s.doc)}>
        <aside {...stylex.props(s.side)}>
          <Poster isBanner={isStacked} />
          {!isStacked && hosts}
          {!isStacked && breakdown}
        </aside>

        <div {...stylex.props(s.main)}>
          <div {...stylex.props(s.intro)}>
            <Heading level={1} xstyle={s.title}>
              Summer studio day
            </Heading>
            <div {...stylex.props(s.facts)}>
              <div {...stylex.props(s.fact)}>
                <div aria-hidden="true" {...stylex.props(s.tile)}>
                  <span {...stylex.props(s.tileMonth)}>Jul</span>
                  <span {...stylex.props(s.tileDate)}>23</span>
                </div>
                <div>
                  <div {...stylex.props(s.factMain)}>Thursday, July 23</div>
                  <div {...stylex.props(s.muted, s.numbers)}>10:00 AM to 5:00 PM, San Francisco time</div>
                </div>
              </div>
              <div {...stylex.props(s.fact)}>
                <div aria-hidden="true" {...stylex.props(s.tile)}>
                  <svg width="22" height="22" viewBox="0 0 22 22">
                    <path
                      d="M11 20c-4.6-5.2-7-8.6-7-11.6a7 7 0 1 1 14 0c0 3-2.4 6.4-7 11.6z"
                      fill="var(--nb-soft)"
                      stroke="var(--nb-brand)"
                      strokeWidth="1.6"
                    />
                    <circle cx="11" cy="8.6" r="2.4" fill="var(--nb-brand)" />
                  </svg>
                </div>
                <div>
                  <div {...stylex.props(s.factMain)}>The Foundry, second floor</div>
                  <div {...stylex.props(s.muted)}>{ADDRESS}</div>
                </div>
              </div>
            </div>
            <p {...stylex.props(s.prose)}>
              One day away from the backlog. We look back at Atlas while it is fresh, fix something small together, and
              read the autumn plan before it is finished. Come for all of it or for the part you care about.
            </p>
          </div>

          {replyCard}
          {isStacked && breakdown}
          {isStacked && hosts}

          <Section
            title="The day"
            aside={
              <span {...stylex.props(s.muted, s.small, s.numbers)}>
                {savedCount === 0 ? 'Save the parts you want' : \`\${savedCount} saved\`}
              </span>
            }>
            <div {...stylex.props(s.sessions)}>
              {SESSIONS.map(session => {
                const isSaved = saved.has(session.id);
                const isOut = isOnline && !session.isStreamed;
                return (
                  <article key={session.id} {...stylex.props(s.session)}>
                    <span {...stylex.props(s.sessionTime, isOut && s.sessionOff)}>
                      {session.from} to {session.to}
                    </span>
                    <div {...stylex.props(s.sessionBody, isOut && s.sessionOff)}>
                      <div>
                        <span {...stylex.props(s.sessionTitle)}>{session.title}</span>
                        {isOnline && (
                          <span {...stylex.props(s.tag, isOut && s.tagOff)}>
                            {session.isStreamed && <Icon icon={VideoIcon} size="sm" color="inherit" />}
                            {session.isStreamed ? 'Streamed' : 'In the room only'}
                          </span>
                        )}
                      </div>
                      <p {...stylex.props(s.muted)}>{session.about}</p>
                      {session.people.length > 0 && (
                        <div {...stylex.props(s.people)}>
                          {session.people.map(name => (
                            <span key={name} {...stylex.props(s.person)}>
                              <Avatar name={name} size={24} />
                              {name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span {...stylex.props(s.sessionSave)}>
                      <IconButton
                        label={isSaved ? \`Remove \${session.title} from your day\` : \`Save \${session.title}\`}
                        aria-pressed={isSaved}
                        variant="ghost"
                        isDisabled={isOut}
                        icon={
                          <Icon
                            icon={BookmarkIcon}
                            size="sm"
                            color={isSaved && !isOut ? 'inherit' : 'secondary'}
                            xstyle={isSaved && !isOut ? s.saveMark : undefined}
                          />
                        }
                        onClick={() =>
                          setSaved(all => {
                            const next = new Set(all);
                            if (!next.delete(session.id)) next.add(session.id);
                            return next;
                          })
                        }
                      />
                    </span>
                  </article>
                );
              })}
            </div>
          </Section>

          <Section title="Joining online">
            <div {...stylex.props(s.linkRow)}>
              <span {...stylex.props(s.linkBadge)}>
                <Icon icon={VideoIcon} size="md" color="inherit" />
              </span>
              <div {...stylex.props(s.grow)}>
                <div {...stylex.props(s.linkText)}>{LINK}</div>
                <div {...stylex.props(s.muted, s.small)}>Opens at 10:20 AM on the day. Passcode 4417.</div>
              </div>
              <Button
                label={copied === 'link' ? 'Copied' : 'Copy link'}
                variant="secondary"
                icon={<Icon icon={copied === 'link' ? CheckIcon : LinkIcon} size="sm" />}
                onClick={() => copy('link')}
              />
            </div>
          </Section>

          <Section title="Getting there">
            <VenueMap isPhone={isPhone} />
            <div {...stylex.props(s.mapEnd)}>
              <div {...stylex.props(s.grow)}>
                <div {...stylex.props(s.factMain)}>{ADDRESS}</div>
                <div {...stylex.props(s.muted, s.small)}>Seven minutes on foot from 4th and King</div>
              </div>
              <Button
                label={copied === 'address' ? 'Copied' : 'Copy address'}
                variant="ghost"
                icon={<Icon icon={copied === 'address' ? CheckIcon : CopyIcon} size="sm" />}
                onClick={() => copy('address')}
              />
              <Button
                label="Directions"
                variant="secondary"
                icon={<Icon icon={NavigationIcon} size="sm" />}
                onClick={() => toast({body: 'Opening directions'})}
              />
            </div>
          </Section>

          <div ref={guestsRef} style={{scrollMarginTop: 80}}>
            <Section title="Guests">
              <div {...stylex.props(s.tools)}>
                <SegmentedControl
                  label="Show"
                  size={isPhone ? 'sm' : 'md'}
                  value={filter}
                  onChange={value => setFilter(value as Reply | 'all')}>
                  <SegmentedControlItem value="all" label="All" />
                  {REPLY_ORDER.map(reply => (
                    <SegmentedControlItem key={reply} value={reply} label={REPLY_LABEL[reply]} />
                  ))}
                </SegmentedControl>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Find a guest"
                    isLabelHidden
                    placeholder="Name or team"
                    startIcon={SearchIcon}
                    value={query}
                    onChange={setQuery}
                    hasClear
                    width="100%"
                  />
                </div>
              </div>
              {listed.length === 0 ? (
                <EmptyState
                  isCompact
                  headingLevel={3}
                  title="Nobody matches"
                  description="Try another name, or show everyone."
                  actions={
                    <Button
                      label="Show everyone"
                      variant="secondary"
                      onClick={() => {
                        setFilter('all');
                        setQuery('');
                      }}
                    />
                  }
                />
              ) : (
                <div {...stylex.props(s.guests)}>
                  {(isListCut ? listed.slice(0, listLimit) : listed).map(guest => (
                    <div key={guest.name} {...stylex.props(s.guest)}>
                      <Avatar name={guest.name} size={36} />
                      <div {...stylex.props(s.grow)}>
                        <div {...stylex.props(s.guestName)}>
                          {guest.name}
                          {guest.name === YOU && <span {...stylex.props(s.you)}>You</span>}
                        </div>
                        <div {...stylex.props(s.muted, s.small, s.clip)}>{guest.note ?? guest.team}</div>
                      </div>
                      <span {...stylex.props(s.countLabel)}>
                        <span style={{background: REPLY_COLOR[guest.reply]}} {...stylex.props(s.dot)} />
                        {guest.mode === 'online' ? 'Online' : REPLY_LABEL[guest.reply]}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {isListCut && (
                <div>
                  <Button label={\`Show all \${listed.length}\`} variant="secondary" onClick={() => setIsListOpen(true)} />
                </div>
              )}
            </Section>
          </div>

          <Section title="Questions">
            <div {...stylex.props(s.thread)}>
              {questions.map(question => (
                <div key={question.id} {...stylex.props(s.comment)}>
                  <Avatar name={question.name} size={36} />
                  <div>
                    <div {...stylex.props(s.commentHead)}>
                      <span {...stylex.props(s.factMain)}>{question.name}</span>
                      <span {...stylex.props(s.muted, s.small)}>{question.when}</span>
                    </div>
                    <p {...stylex.props(s.prose)}>{question.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div {...stylex.props(s.composer)}>
              <div {...stylex.props(s.full)}>
                <TextArea
                  label="Ask the hosts"
                  rows={2}
                  placeholder="Everyone invited can see this"
                  value={draft}
                  onChange={setDraft}
                />
              </div>
              <Button label="Post" variant="primary" isDisabled={draft.trim() === ''} onClick={post} />
            </div>
          </Section>
        </div>
      </main>
    </div>
  );
}

export default function EventDetailRsvp() {
  return (
    <ToastViewport position="bottomEnd">
      <EventPage />
    </ToastViewport>
  );
}
`;export{e as default};