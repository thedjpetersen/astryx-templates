var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Live Event Chat: an observatory points its telescope at a comet and a few
 * thousand people watch, talk and vote together. You are one of the moderators.
 *
 * Frame: LayoutHeader (mark, event, share) | LayoutContent: the sky, then the
 * event line, the question being answered and the poll | LayoutPanel end 380:
 * chat with its pin, slow mode, reactions and composer.
 *
 * A timer walks a fixed script: people talk, react and vote, and every number on
 * the page comes from what has happened so far. Reactions float up from the
 * corner of the picture. Slow mode holds your next message behind a ring that
 * drains on the send button.
 *
 * Responsive contract:
 * - >=1080px: picture and event on the left, chat 380 on the right.
 * - <1080px: the picture stays on top; Chat, Questions and Poll share the rest
 *   of the screen through tabs. Nothing is lost, only stacked.
 *
 * Container policy: rows, not cards. The poll is the only box.
 *
 * Color policy: the picture is a scheme-locked dark media surface. Everything
 * around it is tokens plus one comet teal; red only ever means live.
 *
 * Fixture policy: fixed script, no clocks, randomness, or network assets. The
 * sky is drawn from a fixed star table.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, CaptionsIcon, CheckIcon, ChevronUpIcon, PauseIcon, PinIcon, PlayIcon, TimerIcon, Volume2Icon, VolumeXIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Role = 'host' | 'mod' | 'guest';

interface Person {
  name: string;
  role: Role;
  tint: number;
}

const PEOPLE: Record<string, Person> = {
  ana: {name: 'Dr. Ana Quiroga', role: 'host', tint: 0},
  sol: {name: 'Sol', role: 'mod', tint: 1},
  you: {name: 'You', role: 'mod', tint: 2},
  bea: {name: 'Bea in Porto', role: 'guest', tint: 3},
  ravi: {name: 'Ravi K', role: 'guest', tint: 4},
  juno: {name: 'juno', role: 'guest', tint: 5},
  milo: {name: 'Milo and Dad', role: 'guest', tint: 6},
  hana: {name: 'Hana', role: 'guest', tint: 7},
  piet: {name: 'Piet', role: 'guest', tint: 3},
  lucia: {name: 'Lucía', role: 'guest', tint: 5},
  owen: {name: 'Owen T', role: 'guest', tint: 4},
  noor: {name: 'Noor', role: 'guest', tint: 6},
  deal: {name: 'telescope_deals', role: 'guest', tint: 7},
};

interface Line {
  id: string;
  who: string;
  text: string;
  isOff?: boolean;
}

const SEED: [string, string][] = [
  ['bea', 'It has a tail! I did not expect to see the tail'],
  ['ravi', 'Clouds here in Pune so this is my only view tonight'],
  ['sol', 'Welcome everyone. Questions go in the Questions list so Ana can find them.'],
  ['juno', 'is that green real or is it the camera'],
  ['ana', 'Real! Carbon in the coma glows green in sunlight.'],
  ['milo', 'My son wants to know if it is loud'],
  ['hana', 'Milo is asking the important one'],
  ['piet', 'Found it with binoculars, just left of the bright star'],
  ['lucia', 'same, from a balcony in Granada'],
  ['deal', 'CHEAP TELESCOPES 80% OFF only today link in my profile'],
  ['owen', 'How fast is it going right now?'],
  ['ana', 'About 51 kilometres a second.'],
  ['noor', 'and it looks like it is just hanging there'],
];

const SCRIPT: [string, string][] = [
  ['bea', '51 km a SECOND'],
  ['ravi', 'Pune to Mumbai in three seconds'],
  ['milo', 'He says that is faster than his bike'],
  ['juno', 'the second tail is so faint, is it always there?'],
  ['ana', 'Good eye. That one is gas, and it always points straight away from the sun.'],
  ['hana', 'I have goosebumps'],
  ['piet', 'Clouds coming in here. Keep the stream up please'],
  ['sol', 'We are on until 11. The recording goes up tomorrow.'],
  ['lucia', 'can you zoom in on the head for a minute'],
  ['owen', 'Second this'],
  ['ana', 'Give me one minute to swap the filter.'],
  ['noor', 'Waking up my sister for this'],
  ['bea', 'Do it, she will thank you'],
  ['ravi', 'Next one this bright is when?'],
  ['ana', 'We do not know. That is the fun part.'],
  ['milo', 'We are going outside to look. Thank you Ana!'],
  ['hana', 'bye Milo!'],
  ['juno', 'okay I voted, balcony gang'],
  ['piet', 'It is gone behind clouds but I saw it'],
  ['lucia', 'crying at a snowball, normal evening'],
];

interface Question {
  id: string;
  who: string;
  text: string;
  votes: number;
  isDone: boolean;
}

const QUESTIONS: Question[] = [
  {id: 'q1', who: 'milo', text: 'Does a comet make any sound?', votes: 312, isDone: false},
  {id: 'q2', who: 'juno', text: 'Will it come back in our lifetime?', votes: 287, isDone: false},
  {id: 'q3', who: 'owen', text: 'What would happen if we flew through the tail?', votes: 204, isDone: false},
  {id: 'q4', who: 'noor', text: 'Who gets to name one?', votes: 119, isDone: false},
  {id: 'q5', who: 'piet', text: 'Best place in Europe to see it on Saturday?', votes: 86, isDone: false},
];

const POLL = {
  ask: 'Can you see it from where you are?',
  options: [
    {id: 'eye', text: 'Yes, just by looking up', votes: 418},
    {id: 'glass', text: 'Yes, with binoculars', votes: 663},
    {id: 'cloud', text: 'No, clouds', votes: 1204},
    {id: 'city', text: 'No, too much light', votes: 587},
  ],
};

type Mood = 'wow' | 'heart' | 'clap' | 'comet';
const MOODS: {id: Mood; name: string; count: number}[] = [
  {id: 'wow', name: 'Wow', count: 2840},
  {id: 'heart', name: 'Love', count: 4127},
  {id: 'clap', name: 'Clap', count: 1366},
  {id: 'comet', name: 'Comet', count: 958},
];
/** Which reaction the crowd sends on each beat, and how far across it drifts. */
const CROWD: Mood[] = ['heart', 'wow', 'comet', 'heart', 'clap', 'wow', 'heart', 'comet', 'clap'];
const DRIFT = [8, 46, 24, 66, 34, 80, 16, 56, 72, 40];

const CAPTIONS = [
  'So what you are looking at is a piece of ice about four kilometres across.',
  'The bright part is not the ice. It is the cloud of gas around it.',
  'That light left the comet a little over four minutes ago.',
  'Tonight is the closest it has been to us in eleven thousand years.',
];

const SLOW_OPTIONS = [0, 10, 30];
const START_SECONDS = 41 * 60 + 18;
const TINTS = ['#0B7C74', '#8A4FC9', '#B4532A', '#2E6FC2', '#A03D6B', '#5C7A1E', '#A3660B', '#4C5FB8'];

/** x, y, radius, brightness. A fixed patch of sky. */
const STARS: [number, number, number, number][] = [
  [42, 60, 1.1, 0.7], [96, 188, 0.8, 0.5], [130, 34, 1.4, 0.9], [168, 122, 0.7, 0.45], [205, 246, 1, 0.6], [238, 70, 0.8, 0.5],
  [262, 172, 1.7, 0.95], [301, 28, 0.9, 0.55], [322, 214, 0.7, 0.4], [351, 118, 1.1, 0.65], [389, 60, 0.7, 0.5], [404, 262, 1.2, 0.7],
  [441, 156, 0.8, 0.5], [468, 36, 1.6, 0.9], [512, 232, 0.7, 0.4], [538, 98, 0.9, 0.55], [566, 22, 0.8, 0.5], [604, 294, 1, 0.55],
  [648, 48, 1.2, 0.7], [676, 268, 0.8, 0.45], [702, 24, 0.7, 0.5], [735, 312, 1.3, 0.75], [764, 66, 0.9, 0.6], [792, 240, 0.8, 0.5],
  [826, 36, 1.8, 0.95], [848, 168, 0.8, 0.5], [879, 92, 1, 0.65], [903, 280, 0.7, 0.45], [932, 44, 0.9, 0.55], [951, 204, 1.4, 0.8],
  [72, 290, 0.9, 0.5], [150, 330, 0.8, 0.45], [248, 318, 1.1, 0.6], [356, 342, 0.7, 0.4], [20, 140, 0.8, 0.5], [984, 128, 0.8, 0.5],
  [114, 92, 0.6, 0.4], [186, 40, 0.6, 0.4], [282, 110, 0.6, 0.4], [418, 96, 0.6, 0.4], [496, 130, 0.6, 0.35], [584, 180, 0.6, 0.4],
  [860, 330, 1, 0.55], [968, 320, 0.8, 0.5], [780, 140, 0.6, 0.4], [690, 170, 0.6, 0.4], [60, 226, 0.6, 0.4], [470, 306, 0.8, 0.45],
];

function clock(total: number): string {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, '0');
  return h > 0 ? \`\${h}:\${String(m).padStart(2, '0')}:\${sec}\` : \`\${m}:\${sec}\`;
}

function grouped(n: number): string {
  return String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0B6E67, #6FE0D2)',
  '--color-text-accent': 'light-dark(#0B6E67, #6FE0D2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06201E)',
  '--color-background-body': 'light-dark(#FFFFFF, #0E1316)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0E1316)',
  '--color-background-card': 'light-dark(#EFF4F4, #1A2125)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1D252A)',
  '--color-text-secondary': 'light-dark(#55646A, #9DACB2)',
  '--color-border': 'light-dark(#DDE5E6, #283237)',
  '--lv-live': '#E5383B',
  '--lv-fill': 'light-dark(#CBE5E2, #1D4844)',
  '--lv-host': 'light-dark(#E8F5F3, #11302D)',
  '--lv-fill-off': 'light-dark(#E1E8E9, #273136)',
} as CSSProperties;

const STACKED = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const rise = stylex.keyframes({
  '0%': {transform: 'translate(0, 0) scale(0.4)', opacity: 0},
  '12%': {transform: 'translate(2px, -22px) scale(1.12)', opacity: 1},
  '50%': {transform: 'translate(-12px, -110px) scale(1)', opacity: 0.95},
  '100%': {transform: 'translate(8px, -230px) scale(0.9)', opacity: 0},
});
const drift = stylex.keyframes({from: {transform: 'translate(0, 0)'}, to: {transform: 'translate(-26px, 9px)'}});
const twinkle = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.35}, '100%': {opacity: 1}});
const land = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 11, minHeight: 32},
  brand: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap', marginInlineEnd: 'auto'},

  main: {display: 'flex', flexDirection: 'column', height: '100%', overflowY: {default: 'auto', [STACKED]: 'hidden'}},

  // ---- the picture ----
  stage: {
    position: 'relative',
    flexShrink: 0,
    overflow: 'hidden',
    colorScheme: 'dark',
    marginBlockStart: {default: 4, [STACKED]: 0},
    marginInline: {default: 20, [STACKED]: 0},
    borderRadius: {default: 16, [STACKED]: 0},
    aspectRatio: {default: '1000 / 540', [PHONE]: '16 / 10'},
    maxHeight: {default: '62vh', [STACKED]: '44vh'},
    backgroundColor: '#05090F',
    color: '#FFFFFF',
  },
  sky: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  stars: {
    animationName: {default: drift, [REDUCED]: 'none'},
    animationDuration: '90s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationDirection: 'alternate',
  },
  twinkle: {animationName: {default: twinkle, [REDUCED]: 'none'}, animationDuration: '4.2s', animationIterationCount: 'infinite'},
  held: {animationPlayState: 'paused'},
  stageTop: {position: 'absolute', insetInline: 0, top: 0, display: 'flex', alignItems: 'center', gap: 10, padding: {default: 18, [PHONE]: 12}, fontSize: 14, lineHeight: '20px'},
  live: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, paddingInline: 10, borderRadius: 13, backgroundColor: 'var(--lv-live)', fontSize: 13, fontWeight: 700},
  liveOff: {backgroundColor: 'rgba(255, 255, 255, 0.24)'},
  liveDot: {width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF'},
  onSky: {textShadow: '0 1px 4px rgba(0, 0, 0, 0.7)', fontWeight: 500},
  stageEnd: {position: 'absolute', insetInline: 0, bottom: 0, display: 'flex', flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, alignItems: 'flex-end', gap: 4, padding: {default: 14, [PHONE]: 8}},
  stageBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 20,
    color: '#FFFFFF',
    backgroundColor: {default: 'rgba(6, 14, 20, 0.5)', ':hover': 'rgba(40, 56, 66, 0.8)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
    outlineOffset: 2,
  },
  stageBtnLast: {marginInlineStart: 'auto'},
  stageBtnOn: {backgroundColor: {default: '#FFFFFF', ':hover': '#E6EEEF'}, color: '#0A1418'},
  caption: {
    flexGrow: 1,
    minWidth: 0,
    display: 'flex',
    justifyContent: 'center',
    paddingInline: {default: 20, [PHONE]: 0},
    order: {default: 0, [PHONE]: -1},
    flexBasis: {default: 0, [PHONE]: '100%'},
    paddingBlockEnd: {default: 0, [PHONE]: 6},
  },
  captionText: {
    borderRadius: 8,
    paddingBlock: {default: 7, [PHONE]: 5},
    paddingInline: {default: 14, [PHONE]: 10},
    backgroundColor: 'rgba(4, 9, 14, 0.78)',
    fontSize: {default: 17, [PHONE]: 14},
    lineHeight: {default: '24px', [PHONE]: '19px'},
    textAlign: 'center',
    textWrap: 'balance',
  },
  floats: {position: 'absolute', insetInlineEnd: 18, bottom: 62, width: 130, height: 250, pointerEvents: 'none'},
  float: {
    position: 'absolute',
    bottom: 0,
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '3.2s',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
    opacity: {default: 1, [REDUCED]: 0},
  },

  // ---- under the picture ----
  under: {display: {default: 'grid', [STACKED]: 'none'}, gridTemplateColumns: 'minmax(0, 1fr) 340px', columnGap: 32, paddingInline: 20, paddingBlockStart: 20, paddingBlockEnd: 28},
  eventLine: {gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 14, marginBlockEnd: 20},
  eventName: {margin: 0, fontSize: {default: 24, [STACKED]: 17}, lineHeight: {default: '30px', [STACKED]: '22px'}, fontWeight: 650, letterSpacing: '-0.02em', textWrap: 'balance'},
  eventBy: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  eventWords: {minWidth: 0, flexGrow: 1},
  blockHead: {margin: 0, marginBlockEnd: 6, fontSize: 16, lineHeight: '22px', fontWeight: 600},

  // ---- stacked ----
  stackedLine: {display: {default: 'none', [STACKED]: 'block'}, flexShrink: 0, paddingInline: 16, paddingBlockStart: 12, paddingBlockEnd: 6},
  stackedTabs: {display: {default: 'none', [STACKED]: 'block'}, flexShrink: 0, paddingInline: 6, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  stackedBody: {display: {default: 'none', [STACKED]: 'flex'}, flexDirection: 'column', flexGrow: 1, minHeight: 0},
  stackedPane: {overflowY: 'auto', padding: 16, flexGrow: 1, minHeight: 0},

  // ---- questions ----
  qList: {margin: 0, padding: 0, listStyle: 'none'},
  q: {display: 'flex', alignItems: 'center', gap: 14, paddingBlock: 7},
  qNow: {paddingBlock: 12, paddingInline: 14, marginBlockEnd: 6, borderRadius: 12, backgroundColor: 'var(--color-background-card)'},
  vote: {
    display: 'inline-flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: 50,
    height: 46,
    flexShrink: 0,
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  voteOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  qNext: {flexShrink: 0},
  qWords: {minWidth: 0, flexGrow: 1},
  qText: {fontSize: 15, lineHeight: '21px', textWrap: 'pretty'},
  qTextNow: {fontSize: 17, lineHeight: '24px', fontWeight: 600},
  qBy: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- poll ----
  poll: {alignSelf: 'start'},
  pollOpts: {display: 'flex', flexDirection: 'column', gap: 6, marginBlockStart: 10},
  opt: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 42,
    paddingBlock: 8,
    paddingInline: 13,
    overflow: 'hidden',
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'var(--color-background-card)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  optFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, backgroundColor: 'var(--lv-fill-off)', transitionProperty: 'width', transitionDuration: '0.5s'},
  optFillOn: {backgroundColor: 'var(--lv-fill)'},
  optText: {position: 'relative', flexGrow: 1},
  optShare: {position: 'relative', fontWeight: 600},
  optTick: {position: 'relative', display: 'inline-flex'},
  pollFoot: {marginBlockStart: 9, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- chat ----
  chat: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  chatHead: {display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, minHeight: 32, paddingBlockStart: 6, paddingBlockEnd: 10, paddingInlineStart: 18, paddingInlineEnd: 10},
  chatTitle: {margin: 0, marginInlineEnd: 'auto', fontSize: 16, lineHeight: '22px', fontWeight: 600},
  pin: {marginBlockStart: {default: 0, [STACKED]: 8}, display: 'flex', alignItems: 'flex-start', gap: 10, flexShrink: 0, marginInline: 10, marginBlockEnd: 6, paddingBlock: 10, paddingInlineStart: 12, paddingInlineEnd: 4, borderRadius: 12, backgroundColor: 'var(--color-background-card)', fontSize: 14, lineHeight: '20px'},
  pinIcon: {display: 'inline-flex', paddingBlockStart: 3, color: 'var(--color-accent)'},
  pinText: {minWidth: 0, flexGrow: 1},
  stream: {position: 'relative', flexGrow: 1, minHeight: 0},
  scroll: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', paddingBlock: 6, boxSizing: 'border-box'},
  line: {
    position: 'relative',
    paddingBlock: 5,
    paddingInlineStart: 18,
    paddingInlineEnd: 44,
    fontSize: 15,
    lineHeight: '21px',
    overflowWrap: 'anywhere',
    '--menu': {default: '0', ':hover': '1', ':focus-within': '1'},
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    animationName: {default: land, [REDUCED]: 'none'},
    animationDuration: '0.22s',
  },
  lineHost: {backgroundColor: {default: 'var(--lv-host)', ':hover': 'var(--lv-host)'}, marginBlock: 3, paddingBlock: 8},
  lineOff: {color: 'var(--color-text-secondary)'},
  lineMenu: {position: 'absolute', insetInlineEnd: 8, top: 1, opacity: {default: 'var(--menu)', '@media (hover: none)': 1}},
  name: {display: 'inline-flex', alignItems: 'center', gap: 4, marginInlineEnd: 7, fontWeight: 650, verticalAlign: 'bottom'},
  undo: {
    marginInlineStart: 8,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    fontWeight: 600,
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
    cursor: 'pointer',
  },
  catchUp: {position: 'absolute', insetInline: 0, bottom: 10, display: 'flex', justifyContent: 'center', pointerEvents: 'none'},
  catchBtn: {pointerEvents: 'auto', boxShadow: 'var(--shadow-med)'},
  moods: {display: 'flex', gap: 4, flexShrink: 0, paddingInline: 12, paddingBlockStart: 8},
  mood: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexGrow: 1,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 20,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.92)'},
    transitionProperty: 'transform, background-color',
    transitionDuration: '0.1s',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  composer: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, paddingBlockStart: 6, paddingBlockEnd: 14, paddingInline: 14},
  composerInput: {flexGrow: 1, minWidth: 0},
  wait: {position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, flexShrink: 0, fontSize: 13, fontWeight: 600},
  waitRing: {position: 'absolute', inset: 0, transform: 'rotate(-90deg)'},
  waitArc: {transitionProperty: 'stroke-dashoffset', transitionDuration: '1s', transitionTimingFunction: 'linear'},
});

// ============= ART =============

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="30" height="30" rx="8" fill="#0A2A33" />
      <path d="M19.5 12.8 5.5 22.5M17 9.5 7.5 14.5M22 16 12.5 24" stroke="#6FE0D2" strokeWidth="1.7" strokeLinecap="round" opacity="0.65" />
      <circle cx="20.5" cy="10.8" r="4.2" fill="#E9FFFB" />
    </svg>
  );
}

function MoodArt({id, size}: {id: Mood; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{display: 'block', overflow: 'visible'}}>
      {id === 'heart' && <path d="M12 20.5C5 15.6 2.5 12.3 2.5 8.7A4.9 4.9 0 0 1 12 6.8a4.9 4.9 0 0 1 9.5 1.9c0 3.6-2.5 6.9-9.5 11.8Z" fill="#F2545B" />}
      {id === 'wow' && (
        <>
          <circle cx="12" cy="12" r="10" fill="#FFC83D" />
          <ellipse cx="8.4" cy="9.6" rx="1.4" ry="1.9" fill="#5C3B08" />
          <ellipse cx="15.6" cy="9.6" rx="1.4" ry="1.9" fill="#5C3B08" />
          <ellipse cx="12" cy="16.2" rx="2.5" ry="3.1" fill="#5C3B08" />
        </>
      )}
      {id === 'clap' && (
        <>
          <path d="M8.3 20.7c-3.3-1.7-5.4-5.2-4.6-7.8l2.2-5.1c.4-1 1.7-1 2 .1l.3 2.4 4.9-5.4c.8-.9 2.2.2 1.5 1.2l-3 4.3 4.7-4c.9-.8 2.1.5 1.3 1.4l-4 4.6 4.2-2.5c1-.6 1.9.8 1 1.5l-6.3 8.3c-1.2 1.5-2.7 1.8-4.2 1Z" fill="#FFB27A" />
          <path d="M17.2 3.2l.5-2M20.5 5.3l1.7-1.2M21.6 8.7l2 .1" stroke="#FFC83D" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {id === 'comet' && (
        <>
          <path d="M15.8 6.2 1.8 17.8l3.4 1.5L3.9 22.5 19 9.4Z" fill="#54CDBE" opacity="0.75" />
          <circle cx="17.6" cy="7.2" r="4.7" fill="#D8FFF8" stroke="#2FA899" strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
}

function Sky({isHeld}: {isHeld: boolean}) {
  return (
    <svg viewBox="0 0 1000 540" preserveAspectRatio="xMidYMax slice" aria-hidden="true" {...stylex.props(s.sky)}>
      <defs>
        <linearGradient id="lv-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050A16" />
          <stop offset="0.55" stopColor="#0D2438" />
          <stop offset="0.82" stopColor="#1F4C58" />
          <stop offset="1" stopColor="#5E7A6A" />
        </linearGradient>
        <linearGradient id="lv-dust" gradientUnits="userSpaceOnUse" x1="640" y1="150" x2="318" y2="318">
          <stop offset="0" stopColor="#F3FFE9" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#CFF5DE" stopOpacity="0.5" />
          <stop offset="1" stopColor="#9CD9D0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lv-gas" gradientUnits="userSpaceOnUse" x1="640" y1="150" x2="268" y2="156">
          <stop offset="0" stopColor="#9FE4FF" stopOpacity="0.75" />
          <stop offset="1" stopColor="#6FB6FF" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="lv-coma">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.16" stopColor="#E8FFF3" />
          <stop offset="0.42" stopColor="#7DF0C4" stopOpacity="0.5" />
          <stop offset="1" stopColor="#3FCBA4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lv-milky" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#5C7FA8" stopOpacity="0.3" />
          <stop offset="1" stopColor="#5C7FA8" stopOpacity="0" />
        </radialGradient>
        <filter id="lv-soft" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <rect width="1000" height="540" fill="url(#lv-night)" />
      <ellipse cx="250" cy="130" rx="460" ry="110" transform="rotate(-24 250 130)" fill="url(#lv-milky)" />
      <g {...stylex.props(s.stars, isHeld && s.held)}>
        {STARS.map(([x, y, r, o], index) => (
          <circle key={index} cx={x} cy={y} r={r} fill="#EAF4FF" opacity={o} />
        ))}
        <g {...stylex.props(s.twinkle, isHeld && s.held)}>
          <circle cx="826" cy="36" r="2.3" fill="#FFFFFF" />
          <circle cx="468" cy="36" r="2" fill="#FFE9C9" />
          <circle cx="720" cy="196" r="2.6" fill="#FFF4DC" />
        </g>
      </g>
      <g>
        <path d="M642 146 C510 140 350 138 190 132 L186 190 C350 178 510 168 642 157Z" fill="url(#lv-gas)" filter="url(#lv-soft)" />
        <path d="M646 146 C560 188 400 246 196 286 C206 336 236 384 276 414 C440 344 580 254 654 160Z" fill="url(#lv-dust)" filter="url(#lv-soft)" />
        <circle cx="646" cy="151" r="58" fill="url(#lv-coma)" />
        <circle cx="646" cy="151" r="6.5" fill="#FFFFFF" />
      </g>
      <path d="M0 446 L70 424 L128 436 L214 392 L282 420 L352 402 L430 438 L520 418 L604 444 L690 412 L760 432 L850 398 L922 428 L1000 408 V540 H0Z" fill="#14303A" />
      <path d="M0 492 L110 466 L230 484 L360 458 L500 486 L640 462 L742 478 L880 466 L1000 482 V540 H0Z" fill="#0A1B22" />
      <g>
        <path d="M790 470 V436 H878 V470Z" fill="#0E242C" />
        <path d="M784 437 a50 48 0 0 1 100 0Z" fill="#17353F" />
        <path d="M822 390 L798 437 H818 L838 389.5Z" fill="#FFCF87" opacity="0.9" />
        <path d="M784 437 a50 48 0 0 1 100 0" fill="none" stroke="#3D6A74" strokeWidth="1.5" />
        <path d="M784 437 H884" stroke="#3D6A74" strokeWidth="2.5" />
        <rect x="846" y="448" width="11" height="22" rx="1" fill="#FFCF87" opacity="0.8" />
        <path d="M722 470 V452 H768 V470Z" fill="#0E242C" />
        <rect x="730" y="457" width="7" height="6" fill="#FFCF87" opacity="0.6" />
        <rect x="744" y="457" width="7" height="6" fill="#FFCF87" opacity="0.6" />
      </g>
      <g fill="#050E12">
        <circle cx="152" cy="462" r="5" />
        <path d="M146 484c0-10 2-15 6-15s6 5 6 15Z" />
        <circle cx="170" cy="468" r="4" />
        <path d="M165 486c0-8 2-12 5-12s5 4 5 12Z" />
        <circle cx="320" cy="455" r="5" />
        <path d="M314 477c0-10 2-15 6-15s6 5 6 15Z" />
        <path d="M325 460 L338 449" stroke="#050E12" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function RoleGlyph({role}: {role: Role}) {
  if (role === 'guest') return null;
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" role="img" aria-label={role === 'host' ? 'Host' : 'Moderator'}>
      {role === 'host' ? (
        <path d="M8 1.5 9.9 5.6 14.3 6.1 11 9.1 11.9 13.5 8 11.3 4.1 13.5 5 9.1 1.7 6.1 6.1 5.6Z" fill="currentColor" />
      ) : (
        <path d="M8 1.3 13.5 3.2V7.6c0 3.3-2.2 5.7-5.5 7.1C4.7 13.3 2.5 10.9 2.5 7.6V3.2Z" fill="currentColor" />
      )}
    </svg>
  );
}

function tintOf(who: string): CSSProperties {
  const hex = TINTS[PEOPLE[who].tint];
  return {color: \`light-dark(\${hex}, color-mix(in oklab, \${hex} 48%, white))\`};
}

// ============= PAGE =============

interface Float {
  id: number;
  mood: Mood;
  x: number;
}

type Pane = 'chat' | 'questions' | 'poll';

export default function LiveEventChat() {
  const isStacked = useMediaQuery('(max-width: 1079px)');
  const [beat, setBeat] = useState(0);
  const [seconds, setSeconds] = useState(START_SECONDS);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [hasCaptions, setHasCaptions] = useState(true);
  const [lines, setLines] = useState<Line[]>(() => SEED.map(([who, text], index) => ({id: \`s\${index}\`, who, text})));
  const [pinned, setPinned] = useState<{who: string; text: string} | null>({who: 'ana', text: 'Closest pass is at 10:14 tonight. Look low in the west, left of the bright star.'});
  const [questions, setQuestions] = useState(QUESTIONS);
  const [upvoted, setUpvoted] = useState<string[]>([]);
  const [choice, setChoice] = useState<string | null>(null);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [moods, setMoods] = useState<Record<Mood, number>>({wow: 2840, heart: 4127, clap: 1366, comet: 958});
  const [floats, setFloats] = useState<Float[]>([]);
  const [slow, setSlow] = useState(10);
  const [wait, setWait] = useState(0);
  const [draft, setDraft] = useState('');
  const [pane, setPane] = useState<Pane>('chat');
  const [missed, setMissed] = useState(0);
  const [isShared, setIsShared] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const isAtEnd = useRef(true);
  const serial = useRef(0);

  const watching = 8412 + beat * 7;

  const toss = useCallback((mood: Mood, x: number) => {
    serial.current += 1;
    const id = serial.current;
    setFloats(list => [...list.slice(-14), {id, mood, x}]);
    setMoods(counts => ({...counts, [mood]: counts[mood] + 1}));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (isPlaying) setSeconds(n => n + 1);
      setWait(n => Math.max(0, n - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => setBeat(n => n + 1), 900);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    if (beat === 0) return;
    toss(CROWD[beat % CROWD.length], DRIFT[beat % DRIFT.length]);
    const option = POLL.options[[2, 1, 2, 0, 3, 2, 1][beat % 7]].id;
    setExtra(map => ({...map, [option]: (map[option] ?? 0) + 1 + (beat % 3)}));
    if (beat % 3 === 0) {
      const [who, text] = SCRIPT[(beat / 3 - 1) % SCRIPT.length];
      setLines(list => [...list.slice(-80), {id: \`b\${beat}\`, who, text}]);
      if (!isAtEnd.current) setMissed(n => n + 1);
    }
  }, [beat, toss]);

  useEffect(() => {
    const box = scrollRef.current;
    if (box && isAtEnd.current) box.scrollTop = box.scrollHeight;
  }, [lines, pane, isStacked]);

  const onScroll = () => {
    const box = scrollRef.current;
    if (!box) return;
    isAtEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 32;
    if (isAtEnd.current) setMissed(0);
  };

  const catchUp = () => {
    isAtEnd.current = true;
    setMissed(0);
    // Jump, not glide: a glide reports 'not at the end' on the way and drops the next message.
    scrollRef.current?.scrollTo({top: scrollRef.current.scrollHeight});
  };

  const send = () => {
    const text = draft.trim();
    if (!text || wait > 0) return;
    serial.current += 1;
    isAtEnd.current = true;
    setLines(list => [...list, {id: \`me\${serial.current}\`, who: 'you', text}]);
    setDraft('');
    setWait(slow);
  };

  const upvote = (id: string) => {
    const has = upvoted.includes(id);
    setUpvoted(has ? upvoted.filter(other => other !== id) : [...upvoted, id]);
    setQuestions(list => list.map(q => (q.id === id ? {...q, votes: q.votes + (has ? -1 : 1)} : q)));
  };

  const open = useMemo(() => questions.filter(q => !q.isDone), [questions]);
  const [answering, ...queue] = useMemo(() => {
    const [first, ...rest] = open;
    return first ? [first, ...[...rest].sort((a, b) => b.votes - a.votes)] : [];
  }, [open]);

  const finish = (id: string) => {
    setQuestions(list => {
      const rest = list.filter(q => q.id !== id && !q.isDone).sort((a, b) => b.votes - a.votes);
      return [...rest, ...list.filter(q => q.isDone), ...list.filter(q => q.id === id).map(q => ({...q, isDone: true}))];
    });
  };

  const tally = POLL.options.map(option => ({...option, votes: option.votes + (extra[option.id] ?? 0) + (choice === option.id ? 1 : 0)}));
  const total = tally.reduce((sum, option) => sum + option.votes, 0);
  const caption = CAPTIONS[Math.floor(beat / 5) % CAPTIONS.length];

  const eventWords = (
    <div {...stylex.props(s.eventWords)}>
      <h2 {...stylex.props(s.eventName)}>Comet Halvorsen, the closest pass</h2>
      <div {...stylex.props(s.eventBy)}>with Dr. Ana Quiroga at Cerro Alto Observatory</div>
    </div>
  );

  const questionList = answering ? (
    <ul {...stylex.props(s.qList)}>
      <li {...stylex.props(s.q, s.qNow)}>
        <div {...stylex.props(s.qWords)}>
          <div {...stylex.props(s.qBy)}>Ana is answering {PEOPLE[answering.who].name}</div>
          <div {...stylex.props(s.qText, s.qTextNow)}>{answering.text}</div>
        </div>
        <Button label="Next" variant="secondary" xstyle={s.qNext} onClick={() => finish(answering.id)} />
      </li>
      {queue.map(q => {
        const isOn = upvoted.includes(q.id);
        return (
          <li key={q.id} {...stylex.props(s.q)}>
            <button type="button" aria-pressed={isOn} aria-label={\`Upvote, \${q.votes} votes\`} onClick={() => upvote(q.id)} {...stylex.props(s.vote, isOn && s.voteOn)}>
              <Icon icon={ChevronUpIcon} size="sm" color="inherit" />
              {q.votes}
            </button>
            <div {...stylex.props(s.qWords)}>
              <div {...stylex.props(s.qText)}>{q.text}</div>
              <div {...stylex.props(s.qBy)}>{PEOPLE[q.who].name}</div>
            </div>
          </li>
        );
      })}
    </ul>
  ) : (
    <p {...stylex.props(s.eventBy)}>
      Every question has been answered.
      <button type="button" {...stylex.props(s.undo)} onClick={() => setQuestions(QUESTIONS)}>
        Bring them back
      </button>
    </p>
  );

  const poll = (
    <section {...stylex.props(s.poll)} aria-label="Poll">
      <h3 {...stylex.props(s.blockHead)}>{POLL.ask}</h3>
      <div {...stylex.props(s.pollOpts)}>
        {tally.map(option => {
          const isMine = choice === option.id;
          const share = Math.round((option.votes / total) * 100);
          return (
            <button key={option.id} type="button" aria-pressed={isMine} onClick={() => setChoice(isMine ? null : option.id)} {...stylex.props(s.opt)}>
              <span {...stylex.props(s.optFill, isMine && s.optFillOn)} style={{width: \`\${share}%\`}} />
              <span {...stylex.props(s.optText)}>{option.text}</span>
              {isMine && (
                <span {...stylex.props(s.optTick)}>
                  <Icon icon={CheckIcon} size="sm" color="accent" label="Your vote" />
                </span>
              )}
              <span {...stylex.props(s.optShare)}>{share}%</span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.pollFoot)}>{grouped(total)} votes</div>
    </section>
  );

  const menuFor = (line: Line) => [
    {label: 'Pin', onClick: () => setPinned({who: line.who, text: line.text})},
    {label: 'Reply', onClick: () => setDraft(\`@\${PEOPLE[line.who].name} \`)},
    {label: 'Remove', onClick: () => setLines(list => list.map(other => (other.id === line.id ? {...other, isOff: true} : other)))},
  ];

  const slowLabel = slow === 0 ? 'Slow mode off' : \`Slow mode \${slow}s\`;
  const slowItems = SLOW_OPTIONS.map(value => ({
    label: value === 0 ? 'Slow mode off' : \`One message every \${value} seconds\`,
    icon: value === slow ? <Icon icon={CheckIcon} size="sm" /> : <span style={{width: 16}} />,
    onClick: () => {
      setSlow(value);
      setWait(n => Math.min(n, value));
    },
  }));

  const chat: ReactNode = (
    <div {...stylex.props(s.chat)}>
      {!isStacked && (
        <div {...stylex.props(s.chatHead)}>
          <h2 {...stylex.props(s.chatTitle)}>Chat</h2>
          <DropdownMenu button={{label: slowLabel, variant: 'ghost'}} hasChevron alignment="end" items={slowItems} />
        </div>
      )}
      {pinned && (
        <div {...stylex.props(s.pin)}>
          <span {...stylex.props(s.pinIcon)}>
            <Icon icon={PinIcon} size="sm" color="inherit" label="Pinned" />
          </span>
          <div {...stylex.props(s.pinText)}>
            <span {...stylex.props(s.name)} style={tintOf(pinned.who)}>
              {PEOPLE[pinned.who].name}
              <RoleGlyph role={PEOPLE[pinned.who].role} />
            </span>
            {pinned.text}
          </div>
          <IconButton label="Unpin" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setPinned(null)} />
        </div>
      )}
      <div {...stylex.props(s.stream)}>
        <div ref={scrollRef} onScroll={onScroll} role="log" aria-label="Chat messages" tabIndex={0} {...stylex.props(s.scroll)}>
          {lines.map(line => {
            const person = PEOPLE[line.who];
            if (line.isOff) {
              return (
                <div key={line.id} {...stylex.props(s.line, s.lineOff)}>
                  Message removed
                  <button type="button" {...stylex.props(s.undo)} onClick={() => setLines(list => list.map(other => (other.id === line.id ? {...other, isOff: false} : other)))}>
                    Undo
                  </button>
                </div>
              );
            }
            return (
              <div key={line.id} {...stylex.props(s.line, person.role === 'host' && s.lineHost)}>
                <span {...stylex.props(s.name)} style={tintOf(line.who)}>
                  {person.name}
                  <RoleGlyph role={person.role} />
                </span>
                {line.text}
                <span {...stylex.props(s.lineMenu)}>
                  <MoreMenu label={\`Message from \${person.name}\`} size="sm" variant="ghost" alignment="end" items={menuFor(line)} />
                </span>
              </div>
            );
          })}
        </div>
        {missed > 0 && (
          <div {...stylex.props(s.catchUp)}>
            <Button label={\`\${missed} new\`} variant="primary" xstyle={s.catchBtn} onClick={catchUp} />
          </div>
        )}
      </div>
      <div {...stylex.props(s.moods)}>
        {MOODS.map((mood, index) => (
          <button key={mood.id} type="button" aria-label={mood.name} onClick={() => toss(mood.id, 14 + index * 20)} {...stylex.props(s.mood)}>
            <MoodArt id={mood.id} size={22} />
            {grouped(moods[mood.id])}
          </button>
        ))}
      </div>
      <div {...stylex.props(s.composer)}>
        {isStacked && <DropdownMenu button={{label: slowLabel, variant: 'ghost', size: 'lg', isIconOnly: true, icon: <Icon icon={TimerIcon} size="sm" />}} hasChevron={false} placement="above" alignment="start" items={slowItems} />}
        <div {...stylex.props(s.composerInput)}>
          <TextInput label="Message" isLabelHidden size="lg" width="100%" placeholder={wait > 0 ? \`You can post again in \${wait}s\` : 'Say something'} value={draft} onChange={setDraft} onEnter={send} />
        </div>
        {wait > 0 ? (
          <span {...stylex.props(s.wait)} role="timer" aria-label={\`\${wait} seconds until you can post\`}>
            <svg viewBox="0 0 36 36" aria-hidden="true" {...stylex.props(s.waitRing)}>
              <circle cx="18" cy="18" r="16" fill="none" stroke="var(--color-border)" strokeWidth="3" />
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="100.5"
                strokeDashoffset={100.5 * (1 - (wait - 1) / Math.max(slow - 1, 1))}
                {...stylex.props(s.waitArc)}
              />
            </svg>
            {wait}
          </span>
        ) : (
          <IconButton label="Send" size="lg" variant="primary" isDisabled={!draft.trim()} icon={<Icon icon={ArrowUpIcon} size="sm" />} onClick={send} />
        )}
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.brand}>
                Skywatch
              </Heading>
              <Button label={isShared ? 'Link copied' : 'Share'} variant="secondary" onClick={() => setIsShared(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <section {...stylex.props(s.stage)} aria-label="Live picture">
                <Sky isHeld={!isPlaying} />
                <div {...stylex.props(s.stageTop)}>
                  <span {...stylex.props(s.live, !isPlaying && s.liveOff)}>
                    {isPlaying && <span {...stylex.props(s.liveDot)} />}
                    {isPlaying ? 'Live' : 'Paused'}
                  </span>
                  <span {...stylex.props(s.onSky)}>{grouped(watching)} watching</span>
                  <span {...stylex.props(s.onSky)} style={{marginInlineStart: 'auto'}}>
                    {clock(seconds)}
                  </span>
                </div>
                <div {...stylex.props(s.floats)} aria-hidden="true">
                  {floats.map(float => (
                    <span key={float.id} {...stylex.props(s.float)} style={{insetInlineStart: \`\${float.x}%\`}}>
                      <MoodArt id={float.mood} size={30} />
                    </span>
                  ))}
                </div>
                <div {...stylex.props(s.stageEnd)}>
                  <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={() => setIsPlaying(on => !on)} {...stylex.props(s.stageBtn)}>
                    <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" color="inherit" />
                  </button>
                  <button type="button" aria-label={isMuted ? 'Turn sound on' : 'Mute'} onClick={() => setIsMuted(on => !on)} {...stylex.props(s.stageBtn)}>
                    <Icon icon={isMuted ? VolumeXIcon : Volume2Icon} size="sm" color="inherit" />
                  </button>
                  <div {...stylex.props(s.caption)} aria-live="off">
                    {hasCaptions && <span {...stylex.props(s.captionText)}>{caption}</span>}
                  </div>
                  <button type="button" aria-label="Captions" aria-pressed={hasCaptions} onClick={() => setHasCaptions(on => !on)} {...stylex.props(s.stageBtn, s.stageBtnLast, hasCaptions && s.stageBtnOn)}>
                    <Icon icon={CaptionsIcon} size="sm" color="inherit" />
                  </button>
                </div>
              </section>

              {!isStacked && (
                <div {...stylex.props(s.under)}>
                  <div {...stylex.props(s.eventLine)}>{eventWords}</div>
                  <section aria-label="Questions">{questionList}</section>
                  {poll}
                </div>
              )}

              {isStacked && (
                <>
                  <div {...stylex.props(s.stackedLine)}>{eventWords}</div>
                  <div {...stylex.props(s.stackedTabs)}>
                    <TabList value={pane} onChange={value => setPane(value as Pane)} layout="fill" aria-label="Event">
                      <Tab value="chat" label="Chat" />
                      <Tab value="questions" label={\`Questions \${open.length}\`} />
                      <Tab value="poll" label="Poll" />
                    </TabList>
                  </div>
                  <div {...stylex.props(s.stackedBody)}>
                    {pane === 'chat' && chat}
                    {pane === 'questions' && <div {...stylex.props(s.stackedPane)}>{questionList}</div>}
                    {pane === 'poll' && <div {...stylex.props(s.stackedPane)}>{poll}</div>}
                  </div>
                </>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel width={380} padding={0} isScrollable={false} label="Chat">
              {chat}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};