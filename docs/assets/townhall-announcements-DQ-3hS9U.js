var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Company news and the question queue for the next townhall.
 *
 * Frame: Layout with a 60px bar, one 680px reading column of posts, and a
 * 392px panel where questions for Friday are asked, voted on, and answered.
 * Posts carry their evidence with them: a film, a before and after you can
 * drag, a day drawn to scale. There are no thumbnails standing in for things.
 *
 * Interaction contract:
 *   film         plays with captions; the bar is split by chapter, and the sun
 *                in the picture rises with the position, so seeking is visible
 *   read count   opens who has read it, by team; the author can remind the rest
 *   vote         moves the question; the queue reorders and the line that marks
 *                how many fit in 45 minutes stays where the time runs out
 *   answer       the host can answer in writing, which frees a place on stage
 *   ask          posts to the queue, with or without a name
 *
 * Responsive contract:
 *   >=1040px  posts beside questions
 *   <1040px   one at a time, switched in the bar
 *   <600px    media runs edge to edge and reactions wrap
 *
 * Color policy: the film and the map comparison are pictures, so their colors
 * are literal in both schemes. Everything else is tokens.
 *
 * Fixture policy: you are Priya, on Wednesday 8 July. Fixed counts, no clock.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CaptionsIcon, CaptionsOffIcon, CheckIcon, MoveHorizontalIcon, PauseIcon, PlayIcon, RotateCcwIcon, SmilePlusIcon} from 'lucide-react';

// ============= PEOPLE AND TEAMS =============

const PEOPLE = {
  priya: {name: 'Priya Raman', role: 'Program lead', fill: 'light-dark(#FAD7E5, #6A2C48)', ink: 'light-dark(#7A1745, #FFD0E2)'},
  marcus: {name: 'Marcus Webb', role: 'Platform lead', fill: 'light-dark(#CDECE7, #1D4F4B)', ink: 'light-dark(#0B4A45, #B5EFE6)'},
  sofia: {name: 'Sofia Ortiz', role: 'Design lead', fill: 'light-dark(#E4DAFB, #4B3B7C)', ink: 'light-dark(#46218C, #E2D7FF)'},
  jonah: {name: 'Jonah Fields', role: 'Launch manager', fill: 'light-dark(#FBE3B5, #5C4313)', ink: 'light-dark(#6B4400, #FFE0A3)'},
  nadia: {name: 'Nadia Haas', role: 'Field research', fill: 'light-dark(#D3E5FB, #234A78)', ink: 'light-dark(#0D3E78, #CDE3FF)'},
  dana: {name: 'Dana Whitfield', role: 'People partner', fill: 'light-dark(#DCEBC8, #3C5320)', ink: 'light-dark(#35520E, #D9F0B5)'},
  ken: {name: 'Ken Tanaka', role: 'Partnerships', fill: 'light-dark(#D6EDF7, #1F4C5F)', ink: 'light-dark(#0C4559, #C2EBFA)'},
};
type PersonId = keyof typeof PEOPLE;
const YOU: PersonId = 'priya';

const TEAMS = [
  {name: 'Platform', size: 34},
  {name: 'Design', size: 12},
  {name: 'Field', size: 41},
  {name: 'Launch', size: 21},
  {name: 'Support', size: 18},
  {name: 'People and finance', size: 14},
];
const COMPANY = TEAMS.reduce((sum, team) => sum + team.size, 0);

// ============= POSTS =============

type EmbedId = 'film' | 'compare' | 'hours' | null;

interface Post {
  id: string;
  by: PersonId;
  at: string;
  title: string;
  body: string[];
  embed: EmbedId;
  isRead: boolean;
  /** Readers per team, in the order of TEAMS. */
  readers: number[];
  reactions: {emoji: string; count: number; isMine: boolean}[];
}

const POSTS: Post[] = [
  {
    id: 'launch',
    by: 'priya',
    at: 'Today, 09:00',
    title: 'Atlas opens in Bergen and Oslo on Monday',
    body: [
      'Forty crews get offline maps on 13 July. They kept every edit for three weeks in the pilot, including underground, and that was the bar we set in March.',
      'Two and a half minutes on what opens, what the crews taught us, and where we go in August.',
    ],
    embed: 'film',
    isRead: true,
    readers: [31, 12, 28, 19, 14, 14],
    reactions: [
      {emoji: '🎉', count: 48, isMine: false},
      {emoji: '🥾', count: 31, isMine: true},
      {emoji: '❤️', count: 17, isMine: false},
    ],
  },
  {
    id: 'hazards',
    by: 'sofia',
    at: 'Yesterday, 16:20',
    title: 'Hazards are now always on the map',
    body: ['Two of five pilot crews had switched hazards off without noticing. The switch is gone. Where a site has hundreds, nearby ones share an icon and open as you zoom in.'],
    embed: 'compare',
    isRead: false,
    readers: [26, 12, 33, 11, 9, 5],
    reactions: [
      {emoji: '👏', count: 22, isMine: false},
      {emoji: '💡', count: 9, isMine: false},
    ],
  },
  {
    id: 'support',
    by: 'jonah',
    at: 'Monday, 11:05',
    title: 'Support starts when the crews do',
    body: ['Crews are on site from 06:00 and our phones opened at 08:00. From Monday the first shift starts at 06:00. Theo has the rota, and swaps are open until Friday.'],
    embed: 'hours',
    isRead: false,
    readers: [18, 7, 30, 20, 18, 8],
    reactions: [{emoji: '🙌', count: 35, isMine: true}],
  },
  {
    id: 'welcome',
    by: 'dana',
    at: '3 July, 10:15',
    title: 'Welcome Ava and Ken',
    body: ['Ava Lindqvist joins Platform to work on sync, and Ken Tanaka joins Launch to run partnerships in Japan. Ken is on the Oslo floor this week, so say hello.'],
    embed: null,
    isRead: true,
    readers: [30, 11, 35, 21, 16, 14],
    reactions: [
      {emoji: '👋', count: 64, isMine: true},
      {emoji: '🎉', count: 12, isMine: false},
    ],
  },
];

const EMOJI = ['👍', '🎉', '👏', '❤️', '💡', '🙌', '🥾', '👋'];

// ============= FILM =============

const FILM = 156;
const CHAPTERS = [
  {at: 0, name: 'What opens on Monday'},
  {at: 48, name: 'What Bergen taught us'},
  {at: 112, name: 'Where we go in August'},
];
const CAPTIONS = [
  {at: 0, text: 'On Monday, forty crews in Bergen and Oslo go to work with Atlas.'},
  {at: 9, text: 'They pick an area, download it once, and it works without a signal.'},
  {at: 20, text: 'Edits wait on the tablet and send themselves when it reconnects.'},
  {at: 34, text: 'In three weeks of pilot, not one of them was lost.'},
  {at: 48, text: 'The crews also showed us what was wrong.'},
  {at: 58, text: 'The download ring said 64 percent, so they put the tablet away.'},
  {at: 72, text: 'It now follows the slowest part, so done means done.'},
  {at: 88, text: 'And hazards are always on, because two crews had lost them.'},
  {at: 112, text: 'In August we open the rest of Norway, six hundred crews.'},
  {at: 126, text: 'We only go if these forty get through a month without losing an edit.'},
  {at: 141, text: 'Bring your questions on Friday. Thank you for getting us here.'},
];

function mmss(seconds: number) {
  const s = Math.floor(seconds);
  return \`\${Math.floor(s / 60)}:\${String(s % 60).padStart(2, '0')}\`;
}

// ============= QUESTIONS =============

interface Question {
  id: string;
  text: string;
  /** null means asked without a name. */
  by: PersonId | null;
  order: number;
  votes: number;
  isMine: boolean;
  answer: string | null;
}

const QUESTIONS: Question[] = [
  {id: 'q1', text: 'What would make us stop after Bergen and Oslo?', by: null, order: 1, votes: 41, isMine: false, answer: null},
  {id: 'q2', text: 'Do we hire for the 06:00 support shift, or does the current team cover it?', by: null, order: 2, votes: 33, isMine: false, answer: null},
  {id: 'q3', text: 'Is Android sync at the same level as iPad, or a step behind?', by: 'ken', order: 3, votes: 27, isMine: true, answer: null},
  {id: 'q4', text: 'When do contractors get their own accounts?', by: 'nadia', order: 4, votes: 24, isMine: false, answer: null},
  {id: 'q5', text: 'How will we price the offline limit for large sites?', by: null, order: 5, votes: 19, isMine: false, answer: null},
  {id: 'q6', text: 'Could the field team show a real shift at the next townhall?', by: 'marcus', order: 6, votes: 15, isMine: false, answer: null},
  {
    id: 'q7',
    text: 'Will the townhall be recorded?',
    by: 'dana',
    order: 7,
    votes: 12,
    isMine: false,
    answer: 'Yes. The recording and a transcript are posted here an hour after we finish.',
  },
];
const FIT = 4;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const PHONE = '@media (max-width: 599px)';

const styles = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  quiet: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  bar: {display: 'flex', alignItems: 'center', gap: 12, height: 60, paddingInline: {default: 24, [PHONE]: 16}},
  barEnd: {marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 8},

  // Feed ----------------------------------------------------------------------
  feed: {maxWidth: 680, marginInline: 'auto', padding: {default: '12px 24px 64px', [PHONE]: '4px 0 48px'}},
  post: {
    paddingBlock: {default: 32, [PHONE]: 24},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  inset: {paddingInline: {default: 0, [PHONE]: 16}},
  byline: {display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14},
  bylineText: {flexGrow: 1, minWidth: 0},
  role: {display: {default: 'inline', [PHONE]: 'none'}, '::after': {content: '"  ·  "', whiteSpace: 'pre'}},
  shrinkless: {flexShrink: 0},
  unread: {
    display: 'inline-block',
    width: 9,
    height: 9,
    marginInlineStart: 8,
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
  },
  title: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, textWrap: 'balance'},
  titleLead: {fontSize: {default: 32, [PHONE]: 27}, lineHeight: {default: '38px', [PHONE]: '33px'}, letterSpacing: '-0.01em'},
  body: {margin: '10px 0 0', fontSize: 16, lineHeight: '25px', textWrap: 'pretty'},
  embed: {marginTop: 20},
  foot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 18},
  reaction: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 999,
    fontFamily: 'inherit',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  reactionMine: {borderColor: 'var(--color-accent)', color: 'var(--brand-text)', backgroundColor: 'var(--brand-wash)'},
  reactionAdd: {width: 36, paddingInline: 0, justifyContent: 'center', borderColor: 'transparent'},
  emojiGrid: {display: 'grid', gridTemplateColumns: 'repeat(4, 40px)', gap: 2},
  emoji: {
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    fontSize: 20,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  receiptSlot: {marginInlineStart: {default: 'auto', [PHONE]: -10}, marginInlineEnd: -10},
  receipt: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 32,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 999,
    fontFamily: 'inherit',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  readers: {display: 'flex', flexDirection: 'column', gap: 10, width: 268, fontSize: 14, lineHeight: '20px'},
  readerRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 72px 52px', alignItems: 'center', gap: 10},
  readerCount: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  meter: {height: 6, borderRadius: 999, backgroundColor: 'var(--color-overlay-pressed)', overflow: 'hidden'},
  meterFill: {
    display: 'block',
    height: '100%',
    borderRadius: 999,
    transformOrigin: '0 50%',
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'transform',
    transitionDuration: {default: '300ms', [CALM]: '0ms'},
  },

  // Film ----------------------------------------------------------------------
  film: {
    position: 'relative',
    borderRadius: {default: 'var(--radius-container)', [PHONE]: 0},
    overflow: 'hidden',
    backgroundColor: '#101B2E',
    color: '#FFFFFF',
  },
  filmArt: {display: 'block', width: '100%', height: 'auto', cursor: 'pointer'},
  filmShade: {
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    height: 150,
    backgroundImage: 'linear-gradient(to top, rgba(8,12,22,0.82), rgba(8,12,22,0))',
    pointerEvents: 'none',
  },
  filmPlay: {
    position: 'absolute',
    top: '42%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    display: 'grid',
    placeItems: 'center',
    width: 72,
    height: 72,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    color: '#15171C',
    backgroundColor: 'rgba(255,255,255,0.94)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid #FFFFFF'},
    outlineOffset: 3,
  },
  caption: {
    position: 'absolute',
    insetInline: 24,
    bottom: 62,
    textAlign: 'center',
    pointerEvents: 'none',
  },
  captionText: {
    display: 'inline',
    padding: '3px 8px',
    borderRadius: 6,
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    fontSize: {default: 17, [PHONE]: 14},
    lineHeight: {default: '28px', [PHONE]: '23px'},
    backgroundColor: 'rgba(8,12,22,0.72)',
  },
  controls: {position: 'absolute', insetInline: 12, bottom: 6, display: 'flex', alignItems: 'center', gap: 4},
  control: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    color: '#FFFFFF',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255,255,255,0.16)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
  },
  seek: {
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    gap: 3,
    height: 40,
    marginInline: 6,
    cursor: 'pointer',
    touchAction: 'none',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
  },
  segment: {position: 'relative', height: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.34)', overflow: 'hidden', pointerEvents: 'none'},
  segmentFill: {position: 'absolute', inset: 0, transformOrigin: '0 50%', backgroundColor: '#FFFFFF'},
  filmTime: {fontSize: 13, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', paddingInline: 4},
  chapters: {display: 'flex', flexWrap: 'wrap', gap: {default: 8, [PHONE]: 2}, marginTop: 10, marginInlineStart: -10},
  chapter: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 32,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 999,
    fontFamily: 'inherit',
    fontSize: 14,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  chapterOn: {backgroundColor: 'var(--brand-wash)', color: 'var(--brand-text)', fontWeight: 500},

  // Compare -------------------------------------------------------------------
  compare: {
    position: 'relative',
    borderRadius: {default: 'var(--radius-container)', [PHONE]: 0},
    overflow: 'hidden',
    userSelect: 'none',
    touchAction: 'pan-y',
    cursor: 'ew-resize',
  },
  compareTop: {position: 'absolute', inset: 0},
  compareLine: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: '#FFFFFF', pointerEvents: 'none'},
  compareKnob: {
    position: 'absolute',
    top: '50%',
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    marginInlineStart: -22,
    marginTop: -22,
    borderRadius: 999,
    color: '#1D2B26',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 10px rgba(0,0,0,0.28)',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 2,
    cursor: 'ew-resize',
  },
  compareTag: {
    position: 'absolute',
    top: 14,
    paddingInline: 10,
    borderRadius: 999,
    fontSize: 13,
    lineHeight: '26px',
    fontWeight: 600,
    color: '#1D2B26',
    backgroundColor: 'rgba(255,255,255,0.92)',
    pointerEvents: 'none',
  },

  // Hours ---------------------------------------------------------------------
  hours: {display: 'grid', gridTemplateColumns: {default: '132px minmax(0, 1fr)', [PHONE]: '104px minmax(0, 1fr)'}, alignItems: 'center', columnGap: 12, rowGap: 10, fontSize: 14, lineHeight: '18px'},
  hoursTrack: {position: 'relative', height: 28, borderRadius: 8, backgroundColor: 'var(--rail)'},
  hoursBar: {
    position: 'absolute',
    insetBlock: 0,
    display: 'flex',
    alignItems: 'center',
    paddingInlineStart: 10,
    boxSizing: 'border-box',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  hoursCrew: {backgroundColor: 'var(--color-text-secondary)', color: 'var(--color-background-surface)'},
  hoursOld: {backgroundColor: 'var(--brand-soft)', color: 'var(--brand-text)'},
  hoursNew: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  hoursAxis: {gridColumn: 2, display: 'flex', justifyContent: 'space-between', fontVariantNumeric: 'tabular-nums'},

  // Questions -----------------------------------------------------------------
  desk: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  deskHead: {display: 'flex', flexDirection: 'column', gap: 14, padding: {default: '20px 24px 12px', [PHONE]: '16px 16px 10px'}},
  deskTitle: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12},
  queue: {flexGrow: 1, minHeight: 0, overflowY: 'auto', margin: 0, padding: {default: '0 24px 20px', [PHONE]: '0 16px 20px'}, listStyle: 'none'},
  question: {display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr)', columnGap: 14, paddingBlock: 12},
  vote: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    width: 48,
    height: 52,
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  voteMine: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  questionText: {margin: 0, textWrap: 'pretty', overflowWrap: 'anywhere'},
  questionMeta: {display: 'flex', alignItems: 'center', gap: 6, minHeight: 28},
  textButton: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 500,
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--brand-text)'},
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    cursor: 'pointer',
    borderRadius: 4,
    marginInlineStart: 'auto',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  answer: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr)',
    gap: 10,
    marginTop: 6,
    padding: 12,
    borderRadius: 'var(--radius-element)',
    fontSize: 14,
    lineHeight: '20px',
    backgroundColor: 'var(--rail)',
  },
  cut: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingBlock: 4,
    color: 'var(--brand-text)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 500,
    whiteSpace: 'nowrap',
  },
  cutRule: {flexGrow: 1, height: 0, borderTopWidth: 1.5, borderTopStyle: 'dashed', borderTopColor: 'var(--color-accent)', opacity: 0.6},
  section: {padding: '16px 0 4px', fontWeight: 600},
  field: {
    boxSizing: 'border-box',
    display: 'block',
    width: '100%',
    minHeight: 44,
    maxHeight: 140,
    padding: '10px 14px',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus': 'var(--color-accent)'},
    borderRadius: 'var(--radius-element)',
    outline: 'none',
    resize: 'none',
    fieldSizing: 'content',
    backgroundColor: 'var(--color-background-surface)',
    fontFamily: 'inherit',
    fontSize: {default: 15, '@media (max-width: 1039px)': 16},
    lineHeight: '22px',
    color: 'inherit',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  writeRow: {display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8},
  ask: {
    flexShrink: 0,
    padding: {default: '14px 24px 18px', [PHONE]: '12px 16px 16px'},
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  askRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 10},
});

const rootVars = {
  '--color-accent': 'light-dark(#B3263E, #FF8C9C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3D0610)',
  '--brand-text': 'light-dark(#9A1B32, #FFB3BE)',
  '--brand-wash': 'light-dark(rgba(179,38,62,0.08), rgba(255,140,156,0.14))',
  '--brand-soft': 'light-dark(#F6D5DA, #5B2932)',
  '--rail': 'light-dark(#F3F4F6, #29292C)',
} as CSSProperties;

// ============= SMALL PIECES =============

function Face({id, size = 24}: {id: PersonId; size?: 24 | 40}) {
  const {name, fill, ink} = PEOPLE[id];
  const tint = {'--color-neutral': fill, '--color-text-secondary': ink} as CSSProperties;
  return <Avatar name={name} size={size} style={tint} tooltip={false} />;
}

function Ring({share}: {share: number}) {
  const around = 2 * Math.PI * 7;
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <circle cx="9" cy="9" r="7" fill="none" stroke="var(--color-overlay-pressed)" strokeWidth="3" />
      <circle cx="9" cy="9" r="7" fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeDasharray={\`\${around * share} \${around}\`} transform="rotate(-90 9 9)" />
    </svg>
  );
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function Receipts({post, onRemind}: {post: Post; onRemind: () => void}) {
  const read = sum(post.readers);
  const rest = COMPANY - read;
  return (
    <Popover
      alignment="end"
      padding={4}
      label="Who has read this"
      content={
        <div {...stylex.props(styles.readers)}>
          <span {...stylex.props(styles.strong)}>Read by {read} of {COMPANY}</span>
          {TEAMS.map((team, i) => (
            <div key={team.name} {...stylex.props(styles.readerRow)}>
              <span>{team.name}</span>
              <span {...stylex.props(styles.meter)}>
                <span {...stylex.props(styles.meterFill)} style={{transform: \`scaleX(\${post.readers[i] / team.size})\`}} />
              </span>
              <span {...stylex.props(styles.quiet, styles.readerCount)}>{post.readers[i] === team.size ? 'All' : \`\${post.readers[i]} of \${team.size}\`}</span>
            </div>
          ))}
          {post.by === YOU && (
            <Button label={rest > 0 ? \`Remind the other \${rest}\` : 'Everyone has read it'} variant="secondary" width="100%" isDisabled={rest === 0} onClick={onRemind} />
          )}
        </div>
      }
    >
      <button type="button" {...stylex.props(styles.receipt)}>
        <Ring share={read / COMPANY} />
        {read} of {COMPANY} read
      </button>
    </Popover>
  );
}

function ReactionPicker({onPick}: {onPick: (emoji: string) => void}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      padding={2}
      alignment="start"
      label="Add a reaction"
      content={
        <div {...stylex.props(styles.emojiGrid)}>
          {EMOJI.map(emoji => (
            <button
              key={emoji}
              type="button"
              aria-label={\`React with \${emoji}\`}
              {...stylex.props(styles.emoji)}
              onClick={() => {
                onPick(emoji);
                setIsOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      }
    >
      <button type="button" aria-label="Add a reaction" {...stylex.props(styles.reaction, styles.reactionAdd)}>
        <Icon icon={SmilePlusIcon} size="sm" color="inherit" />
      </button>
    </Popover>
  );
}

// ============= FILM EMBED =============

/** A fjord at dawn. \`p\` runs 0 to 1 with the film and lifts the sun. */
function FilmArt({p}: {p: number}) {
  const sunY = 184 - p * 104;
  return (
    <>
      <defs>
        <linearGradient id="tha-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1D2B52" />
          <stop offset="0.55" stopColor="#7C5478" />
          <stop offset="1" stopColor="#F0926A" />
        </linearGradient>
        <linearGradient id="tha-day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6FA7D3" />
          <stop offset="1" stopColor="#F8DDB4" />
        </linearGradient>
        <radialGradient id="tha-glow">
          <stop offset="0" stopColor="#FFE9B8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFD08A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tha-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E39A7A" />
          <stop offset="1" stopColor="#2B3D63" />
        </linearGradient>
      </defs>
      <rect width="680" height="382" fill="url(#tha-night)" />
      <rect width="680" height="382" fill="url(#tha-day)" opacity={p * 0.9} />
      <circle cx="402" cy={sunY} r="120" fill="url(#tha-glow)" />
      <circle cx="402" cy={sunY} r="27" fill="#FFF0CB" />
      <path d="M0 206 L70 150 L128 190 L206 118 L278 196 L330 172 L372 214 L444 160 L520 206 L596 132 L680 196 V262 H0z" fill="#64577D" />
      <path d="M0 238 L58 186 L120 226 L170 170 L262 250 L330 262 H0z" fill="#3F4368" />
      <path d="M680 150 L620 122 L566 186 L520 176 L456 244 L404 262 H680z" fill="#353A5D" />
      <path d="M620 122 L640 132 L626 152 L612 146 L600 156 L596 150z M170 170 L186 184 L172 192 L160 184z" fill="#E9D9DF" opacity="0.8" />
      <rect y="258" width="680" height="124" fill="url(#tha-water)" />
      <g fill="#FFE2B0" opacity={0.35 + p * 0.35}>
        {[0, 1, 2, 3, 4, 5].map(i => (
          <rect key={i} x={402 - 34 + i * 4 - (i % 2) * 14} y={264 + i * 11} width={68 - i * 5} height="2.6" rx="1.3" />
        ))}
      </g>
      <path d="M0 330 C90 306 190 306 268 326 S430 372 520 382 H0z" fill="#1B2238" />
      <g transform="translate(118 212)">
        <path d="M30 60 q-7 22 -8 50 h13 l6 -34 l7 34 h13 q-2 -32 -9 -50z" fill="#101626" />
        <path d="M20 24 q16 -9 32 0 l3 40 q-19 6 -38 0z" fill="#F0762B" />
        <path d="M19 42 h34 l0.6 6 h-35z" fill="#FBE7B8" />
        <path d="M24 28 q-14 16 2 32 l16 -4 -2 -7 -10 1 q-5 -8 2 -18z M50 27 q14 14 0 30 l-10 0 1 -7 5 -1 q4 -7 -3 -17z" fill="#D9611B" />
        <rect x="25" y="47" width="24" height="17" rx="2.5" transform="rotate(-6 37 55)" fill="#DDF0EA" />
        <path d="M29 58 q5 -8 9 -3 t8 -3" fill="none" stroke="#2F8F77" strokeWidth="1.8" />
        <circle cx="36" cy="12" r="10" fill="#C98C6B" />
        <path d="M24 10 a12 12 0 0 1 24 0 l3 1.6 h-30z" fill="#F7F3E8" />
      </g>
      <g transform="translate(214 226) scale(0.92)">
        <path d="M30 60 q-7 22 -8 50 h13 l6 -34 l7 34 h13 q-2 -32 -9 -50z" fill="#0D1322" />
        <path d="M20 24 q16 -9 32 0 l3 40 q-19 6 -38 0z" fill="#E9B42F" />
        <path d="M19 42 h34 l0.6 6 h-35z" fill="#FFF6D8" />
        <path d="M22 28 q-26 -2 -34 12 l5 5 q12 -9 28 -4z M50 28 q9 18 5 36 l-7 -1 q1 -18 -4 -28z" fill="#CF9A1E" />
        <circle cx="36" cy="12" r="10" fill="#8A5A42" />
        <path d="M24 10 a12 12 0 0 1 24 0 l3 1.6 h-30z" fill="#D8463F" />
      </g>
    </>
  );
}

function Film(): ReactNode {
  const [time, setTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasCaptions, setHasCaptions] = useState(true);
  const bar = useRef<HTMLDivElement>(null);
  const isDone = time >= FILM;
  const hasStarted = time > 0;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => setTime(value => Math.min(FILM, value + 0.1)), 100);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    if (isDone) setIsPlaying(false);
  }, [isDone]);

  const toggle = () => {
    if (isDone) setTime(0);
    setIsPlaying(value => !value);
  };

  const seekTo = (clientX: number) => {
    const box = bar.current?.getBoundingClientRect();
    if (box) setTime(Math.min(FILM, Math.max(0, ((clientX - box.left) / box.width) * FILM)));
  };

  const onKey = (event: KeyboardEvent) => {
    const delta = event.key === 'ArrowRight' ? 5 : event.key === 'ArrowLeft' ? -5 : 0;
    if (!delta) return;
    event.preventDefault();
    setTime(value => Math.min(FILM, Math.max(0, value + delta)));
  };

  const caption = [...CAPTIONS].reverse().find(line => line.at <= time);
  const chapterIndex = CHAPTERS.filter(chapter => chapter.at <= time).length - 1;

  return (
    <div {...stylex.props(styles.embed)}>
      <div {...stylex.props(styles.film)}>
        <svg viewBox="0 0 680 382" role="img" aria-label="Two field workers with a tablet above a fjord at sunrise" {...stylex.props(styles.filmArt)} onClick={toggle}>
          <FilmArt p={time / FILM} />
        </svg>
        <div {...stylex.props(styles.filmShade)} />
        {!isPlaying && (
          <button type="button" aria-label={isDone ? 'Play again' : 'Play the film'} {...stylex.props(styles.filmPlay)} onClick={toggle}>
            <Icon icon={isDone ? RotateCcwIcon : PlayIcon} size="lg" color="inherit" style={isDone ? undefined : {fill: 'currentColor', marginInlineStart: 3}} />
          </button>
        )}
        {hasCaptions && hasStarted && !isDone && caption && (
          <div {...stylex.props(styles.caption)}><span {...stylex.props(styles.captionText)}>{caption.text}</span></div>
        )}
        <div {...stylex.props(styles.controls)}>
          <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} {...stylex.props(styles.control)} onClick={toggle}>
            <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" color="inherit" style={{fill: 'currentColor'}} />
          </button>
          <span {...stylex.props(styles.filmTime)}>{mmss(time)} / {mmss(FILM)}</span>
          <div
            ref={bar}
            role="slider"
            tabIndex={0}
            aria-label="Film position"
            aria-valuemin={0}
            aria-valuemax={FILM}
            aria-valuenow={Math.round(time)}
            aria-valuetext={\`\${mmss(time)}, \${CHAPTERS[chapterIndex].name}\`}
            {...stylex.props(styles.seek)}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              seekTo(event.clientX);
            }}
            onPointerMove={event => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) seekTo(event.clientX);
            }}
            onKeyDown={onKey}
          >
            {CHAPTERS.map((chapter, i) => {
              const end = CHAPTERS[i + 1]?.at ?? FILM;
              const share = Math.min(1, Math.max(0, (time - chapter.at) / (end - chapter.at)));
              return (
                <span key={chapter.at} {...stylex.props(styles.segment)} style={{flexGrow: end - chapter.at}}>
                  <span {...stylex.props(styles.segmentFill)} style={{transform: \`scaleX(\${share})\`}} />
                </span>
              );
            })}
          </div>
          <button type="button" aria-label="Captions" aria-pressed={hasCaptions} {...stylex.props(styles.control)} onClick={() => setHasCaptions(value => !value)}>
            <Icon icon={hasCaptions ? CaptionsIcon : CaptionsOffIcon} size="sm" color="inherit" />
          </button>
        </div>
      </div>
      <div {...stylex.props(styles.chapters, styles.inset)}>
        {CHAPTERS.map((chapter, i) => (
          <button
            key={chapter.at}
            type="button"
            aria-current={hasStarted && i === chapterIndex}
            {...stylex.props(styles.chapter, hasStarted && i === chapterIndex && styles.chapterOn)}
            onClick={() => {
              setTime(Math.max(0.1, chapter.at));
              setIsPlaying(true);
            }}
          >
            <span {...stylex.props(styles.quiet)} style={{fontVariantNumeric: 'tabular-nums'}}>{mmss(chapter.at)}</span>
            {chapter.name}
          </button>
        ))}
      </div>
    </div>
  );
}

// ============= COMPARE EMBED =============

const SITES = [
  {x: 168, y: 118, count: 24, spread: 66},
  {x: 420, y: 196, count: 38, spread: 84},
  {x: 566, y: 92, count: 9, spread: 40},
  {x: 262, y: 246, count: 6, spread: 32},
];

const HAZARDS = SITES.flatMap((site, s) =>
  Array.from({length: site.count}, (_, i) => {
    const angle = i * 2.399 + s;
    const reach = site.spread * Math.sqrt((i + 0.5) / site.count);
    return {x: site.x + Math.cos(angle) * reach, y: site.y + Math.sin(angle) * reach * 0.8};
  }),
);

function MapBase() {
  return (
    <>
      <rect width="680" height="320" fill="#E6EBDD" />
      <path d="M0 226 C120 190 210 258 330 226 S560 168 680 214 V320 H0z" fill="#D7E1CA" />
      <path d="M306 -10 C286 60 372 96 350 170 S250 232 300 330" fill="none" stroke="#A3C8D8" strokeWidth="22" strokeLinecap="round" />
      <path d="M-10 172 C110 150 190 206 300 184 S520 116 690 150" fill="none" stroke="#FFFFFF" strokeWidth="9" />
      <path d="M430 -10 C452 80 396 130 440 200 S540 262 528 330" fill="none" stroke="#FFFFFF" strokeWidth="6" />
      <g fill="#F7F8F3" stroke="#C6CDB6" strokeWidth="1.2">
        <path d="M112 76 l64 -12 l12 48 l-66 14z M390 160 l74 6 l-4 58 l-76 -4z M540 66 l48 8 l-6 42 l-48 -6z" />
      </g>
    </>
  );
}

function HazardMark({x, y, size}: {x: number; y: number; size: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${size})\`}>
      <path d="M0 -9 L9.5 7.5 H-9.5z" fill="#F2B21B" stroke="#6B3F00" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M0 -3.4 V2.2 M0 4.8 v0.1" stroke="#4A2B00" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function Compare() {
  const [split, setSplit] = useState(50);
  const frame = useRef<HTMLDivElement>(null);
  const setFrom = (clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (box) setSplit(Math.min(96, Math.max(4, ((clientX - box.left) / box.width) * 100)));
  };
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setFrom(event.clientX);
  };
  const onKey = (event: KeyboardEvent) => {
    const delta = event.key === 'ArrowRight' ? 4 : event.key === 'ArrowLeft' ? -4 : 0;
    if (!delta) return;
    event.preventDefault();
    setSplit(value => Math.min(96, Math.max(4, value + delta)));
  };
  return (
    <div
      ref={frame}
      {...stylex.props(styles.compare, styles.embed)}
      onPointerDown={onDown}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) setFrom(event.clientX);
      }}
    >
      <svg viewBox="0 0 680 320" role="img" aria-label="After: hazards close together share one icon with a count" style={{display: 'block', width: '100%'}}>
        <MapBase />
        {SITES.map(site => (
          <g key={site.x}>
            <circle cx={site.x} cy={site.y} r={site.spread} fill="#F2B21B" opacity="0.16" />
            <rect x={site.x - 34} y={site.y - 17} width="68" height="34" rx="17" fill="#FFFFFF" stroke="#6B3F00" strokeWidth="1.8" />
            <HazardMark x={site.x - 13} y={site.y + 1} size={0.95} />
            <text x={site.x + 13} y={site.y + 6} textAnchor="middle" fontSize="17" fontWeight="600" fill="#3A2200">{site.count}</text>
          </g>
        ))}
      </svg>
      <div {...stylex.props(styles.compareTop)} style={{clipPath: \`inset(0 \${100 - split}% 0 0)\`}}>
        <svg viewBox="0 0 680 320" role="img" aria-label="Before: every hazard has its own icon and they cover each other" style={{display: 'block', width: '100%'}}>
          <MapBase />
          {HAZARDS.map((mark, i) => <HazardMark key={i} x={mark.x} y={mark.y} size={1} />)}
        </svg>
      </div>
      <span {...stylex.props(styles.compareTag)} style={{left: 14, opacity: split > 16 ? 1 : 0}}>Before</span>
      <span {...stylex.props(styles.compareTag)} style={{right: 14, opacity: split < 86 ? 1 : 0}}>After</span>
      <span {...stylex.props(styles.compareLine)} style={{left: \`\${split}%\`}} />
      <span
        role="slider"
        tabIndex={0}
        aria-label="Compare before and after"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        {...stylex.props(styles.compareKnob)}
        style={{left: \`\${split}%\`}}
        onKeyDown={onKey}
      >
        <Icon icon={MoveHorizontalIcon} size="sm" color="inherit" />
      </span>
    </div>
  );
}

// ============= HOURS EMBED =============

function Hours() {
  const at = (from: number, to: number) => ({left: \`\${((from - 4) / 16) * 100}%\`, width: \`\${((to - from) / 16) * 100}%\`});
  return (
    <div {...stylex.props(styles.embed, styles.inset)}>
      <div {...stylex.props(styles.hours)}>
        <span>Crews on site</span>
        <span {...stylex.props(styles.hoursTrack)}><span {...stylex.props(styles.hoursBar, styles.hoursCrew)} style={at(6, 16)}>06:00 to 16:00</span></span>
        <span>Support today</span>
        <span {...stylex.props(styles.hoursTrack)}><span {...stylex.props(styles.hoursBar, styles.hoursOld)} style={at(8, 17)}>08:00 to 17:00</span></span>
        <span {...stylex.props(styles.strong)}>From Monday</span>
        <span {...stylex.props(styles.hoursTrack)}><span {...stylex.props(styles.hoursBar, styles.hoursNew)} style={at(6, 18)}>06:00 to 18:00</span></span>
        <span aria-hidden {...stylex.props(styles.hoursAxis, styles.quiet)}>
          {['04', '08', '12', '16', '20'].map(hour => <span key={hour}>{hour}</span>)}
        </span>
      </div>
    </div>
  );
}

// ============= QUESTIONS =============

interface QuestionRowProps {
  question: Question;
  onVote: () => void;
  onAnswer: (text: string) => void;
}

function QuestionRow({question, onVote, onAnswer}: QuestionRowProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const isAnswered = question.answer !== null;
  return (
    <li data-id={question.id} {...stylex.props(styles.question)}>
      <button
        type="button"
        aria-pressed={question.isMine}
        aria-label={\`\${question.votes} votes. \${question.isMine ? 'Take your vote back' : 'Vote'}\`}
        disabled={isAnswered}
        {...stylex.props(styles.vote, question.isMine && styles.voteMine)}
        onClick={onVote}
      >
        <svg width="14" height="9" viewBox="0 0 14 9" aria-hidden>
          <path d="M1.5 7.5 7 2l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {question.votes}
      </button>
      <div>
        <p {...stylex.props(styles.questionText)}>{question.text}</p>
        <div {...stylex.props(styles.questionMeta, styles.quiet)}>
          {question.by ? (question.by === YOU ? 'You' : PEOPLE[question.by].name) : 'Asked without a name'}
          {!isAnswered && draft === null && (
            <button type="button" {...stylex.props(styles.textButton)} onClick={() => setDraft('')}>Answer now</button>
          )}
        </div>
        {isAnswered && (
          <div {...stylex.props(styles.answer)}>
            <Face id="priya" />
            <span>{question.answer}</span>
          </div>
        )}
        {draft !== null && !isAnswered && (
          <div>
            <textarea
              // eslint-disable-next-line jsx-a11y/no-autofocus -- opened by the button just pressed
              autoFocus
              rows={2}
              value={draft}
              aria-label="Your answer"
              placeholder="Answer in writing"
              {...stylex.props(styles.field)}
              onChange={event => setDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Escape') setDraft(null);
              }}
            />
            <div {...stylex.props(styles.writeRow)}>
              <Button label="Cancel" size="sm" variant="ghost" onClick={() => setDraft(null)} />
              <Button label="Post answer" size="sm" variant="primary" isDisabled={!draft.trim()} onClick={() => onAnswer(draft.trim())} />
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function byVotes(a: Question, b: Question) {
  return b.votes - a.votes || a.order - b.order;
}

function byNewest(a: Question, b: Question) {
  return b.order - a.order;
}

function QuestionDesk() {
  const toast = useToast();
  const [questions, setQuestions] = useState(QUESTIONS);
  const [sort, setSort] = useState<'top' | 'new'>('top');
  const [draft, setDraft] = useState('');
  const [isNameless, setIsNameless] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const tops = useRef(new Map<string, number>());
  const nextOrder = useRef(QUESTIONS.length + 1);

  const open = questions.filter(question => question.answer === null).sort(sort === 'top' ? byVotes : byNewest);
  const done = questions.filter(question => question.answer !== null).sort(byVotes);
  const orderKey = [...open, ...done].map(question => question.id).join();

  // Rows slide from where they were to where the vote put them.
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const row of el.querySelectorAll<HTMLElement>('[data-id]')) {
      const id = row.dataset.id ?? '';
      const before = tops.current.get(id);
      const after = row.offsetTop;
      if (before !== undefined && before !== after && !isCalm) {
        row.animate([{transform: \`translateY(\${before - after}px)\`}, {transform: 'none'}], {duration: 320, easing: 'cubic-bezier(0.24, 1, 0.4, 1)'});
      }
      tops.current.set(id, after);
    }
  }, [orderKey]);

  const patch = (id: string, change: Partial<Question>) =>
    setQuestions(all => all.map(question => (question.id === id ? {...question, ...change} : question)));

  const ask = () => {
    const text = draft.trim();
    if (!text) return;
    const order = nextOrder.current;
    nextOrder.current += 1;
    setQuestions(all => [...all, {id: \`q\${order}\`, text, by: isNameless ? null : YOU, order, votes: 1, isMine: true, answer: null}]);
    setDraft('');
    toast({body: isNameless ? 'Asked without your name' : 'Your question is in the queue'});
  };

  return (
    <div {...stylex.props(styles.desk)}>
      <div {...stylex.props(styles.deskHead)}>
        <div {...stylex.props(styles.deskTitle)}>
          <div>
            <Heading level={3} accessibilityLevel={2}>Questions for Friday</Heading>
            <span {...stylex.props(styles.quiet)}>Townhall, 10 July, 10:00 to 10:45</span>
          </div>
          <SegmentedControl label="Order" value={sort} onChange={value => setSort(value as 'top' | 'new')} size="sm">
            <SegmentedControlItem value="top" label="Top" />
            <SegmentedControlItem value="new" label="New" />
          </SegmentedControl>
        </div>
      </div>
      <ul ref={list} {...stylex.props(styles.queue)} style={{position: 'relative'}}>
        {open.flatMap((question, i) => {
          const row = (
            <QuestionRow
              key={question.id}
              question={question}
              onVote={() => patch(question.id, {isMine: !question.isMine, votes: question.votes + (question.isMine ? -1 : 1)})}
              onAnswer={text => {
                patch(question.id, {answer: text});
                toast({body: 'Answer posted. One more question fits on Friday.'});
              }}
            />
          );
          if (sort !== 'top' || i !== FIT || open.length <= FIT) return [row];
          return [
            <li key="cut" {...stylex.props(styles.cut)}>
              45 minutes ends about here
              <span {...stylex.props(styles.cutRule)} />
            </li>,
            row,
          ];
        })}
        {done.length > 0 && <li key="done" {...stylex.props(styles.section)}>Answered</li>}
        {done.map(question => (
          <QuestionRow key={question.id} question={question} onVote={() => undefined} onAnswer={() => undefined} />
        ))}
      </ul>
      <div {...stylex.props(styles.ask)}>
        <textarea
          rows={1}
          value={draft}
          maxLength={240}
          aria-label="Ask a question"
          placeholder="Ask a question"
          {...stylex.props(styles.field)}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              ask();
            }
          }}
        />
        <div {...stylex.props(styles.askRow)}>
          <Switch label="Leave my name out" value={isNameless} onChange={setIsNameless} size="sm" />
          <Button label="Ask" variant="primary" isDisabled={!draft.trim()} onClick={ask} />
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

function News() {
  const toast = useToast();
  const isNarrow = useMediaQuery('(max-width: 1039px)');
  const [posts, setPosts] = useState(POSTS);
  const [show, setShow] = useState<'all' | 'unread'>('all');
  const [pane, setPane] = useState<'news' | 'questions'>('news');
  /** Reads still to come in after a reminder. */
  const [due, setDue] = useState(0);

  useEffect(() => {
    if (due === 0) return;
    const timer = window.setTimeout(() => {
      setDue(value => value - 1);
      setPosts(all =>
        all.map(post => {
          if (post.by !== YOU) return post;
          // The team with the most people left catches up first.
          const left = post.readers.map((count, i) => TEAMS[i].size - count);
          const most = left.indexOf(Math.max(...left));
          return left[most] > 0 ? {...post, readers: post.readers.map((count, i) => (i === most ? count + 1 : count))} : post;
        }),
      );
    }, 700);
    return () => window.clearTimeout(timer);
  }, [due]);

  const patch = (id: string, change: (post: Post) => Post) => setPosts(all => all.map(post => (post.id === id ? change(post) : post)));

  const markRead = (id: string) =>
    patch(id, post => (post.isRead ? post : {...post, isRead: true, readers: post.readers.map((count, i) => (i === 3 ? Math.min(TEAMS[3].size, count + 1) : count))}));

  const react = (id: string, emoji: string) =>
    patch(id, post => {
      const found = post.reactions.find(item => item.emoji === emoji);
      if (!found) return {...post, reactions: [...post.reactions, {emoji, count: 1, isMine: true}]};
      return {
        ...post,
        reactions: post.reactions
          .map(item => (item.emoji === emoji ? {...item, isMine: !item.isMine, count: item.count + (item.isMine ? -1 : 1)} : item))
          .filter(item => item.count > 0),
      };
    });

  const unread = posts.filter(post => !post.isRead).length;
  const shown = posts.filter(post => show === 'all' || !post.isRead);

  const feed = (
    <div {...stylex.props(styles.feed)}>
      {shown.length === 0 && (
        <EmptyState headingLevel={2} title="You have read everything" description="New posts show up here first." actions={<Button label="Show all posts" variant="secondary" onClick={() => setShow('all')} />} />
      )}
      {shown.map(post => (
        <article key={post.id} {...stylex.props(styles.post)}>
          <div {...stylex.props(styles.inset)}>
            <div {...stylex.props(styles.byline)}>
              <Face id={post.by} size={40} />
              <div {...stylex.props(styles.bylineText)}>
                <div {...stylex.props(styles.strong)}>
                  {post.by === YOU ? 'You' : PEOPLE[post.by].name}
                  {!post.isRead && <span role="img" aria-label="Unread" {...stylex.props(styles.unread)} />}
                </div>
                <div {...stylex.props(styles.quiet)}><span {...stylex.props(styles.role)}>{PEOPLE[post.by].role}</span>{post.at}</div>
              </div>
              {!post.isRead && (
                <span {...stylex.props(styles.shrinkless)}>
                  <Button label="Mark as read" size="sm" variant="secondary" icon={<Icon icon={CheckIcon} size="sm" />} onClick={() => markRead(post.id)} />
                </span>
              )}
            </div>
            <h2 {...stylex.props(styles.title, post.id === 'launch' && styles.titleLead)}>{post.title}</h2>
            {post.body.map(text => <p key={text} {...stylex.props(styles.body)}>{text}</p>)}
          </div>
          {post.embed === 'film' && <Film />}
          {post.embed === 'compare' && <Compare />}
          {post.embed === 'hours' && <Hours />}
          <div {...stylex.props(styles.foot, styles.inset)}>
            {post.reactions.map(item => (
              <button
                key={item.emoji}
                type="button"
                aria-pressed={item.isMine}
                aria-label={\`\${item.emoji} \${item.count}\`}
                {...stylex.props(styles.reaction, item.isMine && styles.reactionMine)}
                onClick={() => react(post.id, item.emoji)}
              >
                <span aria-hidden>{item.emoji}</span>
                {item.count}
              </button>
            ))}
            <ReactionPicker onPick={emoji => react(post.id, emoji)} />
            <span {...stylex.props(styles.receiptSlot)}>
              <Receipts
                post={post}
                onRemind={() => {
                  setDue(6);
                  toast({body: \`Reminder sent to \${COMPANY - sum(post.readers)} people\`});
                }}
              />
            </span>
          </div>
        </article>
      ))}
    </div>
  );

  return (
    <div {...stylex.props(styles.root)} style={rootVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(styles.bar)}>
              <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
                <rect width="30" height="30" rx="9" fill="var(--color-accent)" />
                <path d="M7 19.5 C10.5 12 15 9.5 23.5 9 C20 11.5 19 14 17.8 16.6 L22 21 L15.5 19 C12.5 21 10 21.2 7 19.5z" fill="var(--color-on-accent)" />
              </svg>
              <Heading level={3} accessibilityLevel={1}>{isNarrow ? 'Kestrel' : 'Kestrel news'}</Heading>
              <span {...stylex.props(styles.barEnd)}>
                {isNarrow ? (
                  <SegmentedControl label="What to show" value={pane} onChange={value => setPane(value as 'news' | 'questions')} size="sm">
                    <SegmentedControlItem value="news" label="News" />
                    <SegmentedControlItem value="questions" label="Questions" />
                  </SegmentedControl>
                ) : (
                  <SegmentedControl label="Which posts to show" value={show} onChange={value => setShow(value as 'all' | 'unread')} size="sm">
                    <SegmentedControlItem value="all" label="All posts" />
                    <SegmentedControlItem value="unread" label={unread > 0 ? \`Unread \${unread}\` : 'Unread'} />
                  </SegmentedControl>
                )}
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={!(isNarrow && pane === 'questions')}>
            {isNarrow && pane === 'questions' ? <QuestionDesk /> : feed}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={392} padding={0} hasDivider isScrollable={false} label="Questions for the townhall">
              <QuestionDesk />
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}

export default function TownhallAnnouncements() {
  return (
    <ToastViewport position="bottomStart">
      <News />
    </ToastViewport>
  );
}
`;export{e as default};