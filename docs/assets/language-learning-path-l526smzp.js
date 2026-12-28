var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Language Learning Path: the home screen of a Spanish course, and the lesson
 * you play from it.
 *
 * Frame: top bar with streak, gems, and hearts; a 440px column with the unit
 * banner and a winding path; a 340px rail with the week, the league, and
 * today's quests. Tapping a stop opens a bubble under it. Start opens the lesson
 * in a Dialog.
 *
 * Everything is connected: a wrong answer costs a heart and comes back at the
 * end, finishing moves the road forward, and the points you earn can carry you
 * up the league and finish a quest you can claim.
 *
 * Responsive contract:
 * - >1000px: path and rail side by side; the rail sticks.
 * - <=1000px: the rail follows the path in one column.
 * - The path is 340px wide at every size, so its curves never change.
 *
 * Fixture policy: fixed course data. No clocks, randomness, or network assets.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {
  BookOpenIcon,
  CheckIcon,
  HeadphonesIcon,
  LockIcon,
  MessageCircleIcon,
  StarIcon,
  TrophyIcon,
  Volume2Icon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= COURSE =============

type Picture = 'coffee' | 'tea' | 'water' | 'croissant' | 'toast' | 'orange';

type Exercise =
  | {kind: 'pick'; prompt: string; answer: string; options: {text: string; art: Picture}[]}
  | {kind: 'build'; prompt: string; answer: string[]; bank: string[]}
  | {kind: 'fill'; before: string; after: string; meaning: string; answer: string; options: string[]}
  | {kind: 'match'; pairs: [string, string][]; order: number[]};

const EX: Record<string, Exercise> = {
  latte: {
    kind: 'pick',
    prompt: 'Which one is “coffee with milk”?',
    answer: 'café con leche',
    options: [
      {text: 'té con limón', art: 'tea'},
      {text: 'café con leche', art: 'coffee'},
      {text: 'agua sin gas', art: 'water'},
    ],
  },
  sugar: {
    kind: 'build',
    prompt: 'A coffee without sugar, please',
    answer: ['Un', 'café', 'sin', 'azúcar,', 'por', 'favor'],
    bank: ['sin', 'por', 'Un', 'leche', 'azúcar,', 'favor', 'café', 'con'],
  },
  cafe: {
    kind: 'match',
    pairs: [
      ['la taza', 'the cup'],
      ['la mesa', 'the table'],
      ['la leche', 'the milk'],
      ['la cuenta', 'the bill'],
    ],
    order: [2, 0, 3, 1],
  },
  hot: {
    kind: 'fill',
    before: 'Quisiera la leche muy',
    after: '.',
    meaning: 'I would like the milk very hot.',
    answer: 'caliente',
    options: ['caliente', 'pequeña', 'cuenta'],
  },
  croissant: {
    kind: 'pick',
    prompt: 'Which one is “toast”?',
    answer: 'la tostada',
    options: [
      {text: 'la tostada', art: 'toast'},
      {text: 'el cruasán', art: 'croissant'},
      {text: 'la naranja', art: 'orange'},
    ],
  },
  two: {
    kind: 'build',
    prompt: 'Two croissants and one juice',
    answer: ['Dos', 'cruasanes', 'y', 'un', 'zumo'],
    bank: ['y', 'una', 'cruasanes', 'zumo', 'Dos', 'un', 'tres'],
  },
  bill: {
    kind: 'fill',
    before: '¿Me trae la',
    after: ', por favor?',
    meaning: 'Could you bring me the bill, please?',
    answer: 'cuenta',
    options: ['mesa', 'taza', 'cuenta'],
  },
  card: {
    kind: 'build',
    prompt: 'Can I pay by card?',
    answer: ['¿Puedo', 'pagar', 'con', 'tarjeta?'],
    bank: ['con', 'pedir', '¿Puedo', 'tarjeta?', 'sin', 'pagar'],
  },
};

interface Stop {
  id: string;
  title: string;
  line: string;
  icon: LucideIcon;
  exercises: string[];
}
const STOPS: Stop[] = [
  {id: 'hello', title: 'Say hello', line: 'Buenos días', icon: MessageCircleIcon, exercises: ['cafe', 'latte']},
  {id: 'drinks', title: 'Name the drinks', line: 'el té, el agua', icon: HeadphonesIcon, exercises: ['latte', 'cafe']},
  {id: 'want', title: 'Ask for one', line: 'Quisiera un café', icon: BookOpenIcon, exercises: ['latte', 'hot']},
  {id: 'milk', title: 'Have it your way', line: 'con leche, sin azúcar', icon: StarIcon, exercises: ['latte', 'sugar', 'cafe', 'hot']},
  {id: 'food', title: 'Something to eat', line: 'una tostada', icon: HeadphonesIcon, exercises: ['croissant', 'two', 'cafe']},
  {id: 'pay', title: 'Pay and go', line: 'la cuenta, por favor', icon: MessageCircleIcon, exercises: ['bill', 'card', 'hot']},
  {id: 'review', title: 'Order for the table', line: 'Everything in this unit', icon: TrophyIcon, exercises: ['latte', 'two', 'sugar', 'bill', 'card']},
];

const RIVALS = [
  {name: 'Amara Diallo', xp: 412},
  {name: 'Theo Lindqvist', xp: 368},
  {name: 'Mei Tanaka', xp: 301},
  {name: 'Lucas Prado', xp: 262},
  {name: 'Hana Kovač', xp: 240},
];
const MY_XP = 286;
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const TODAY = 3;

// Path geometry. The column never changes width, so neither does the road.
const PATH_W = 340;
const STEP = 116;
const OFFSETS = [0, 66, 84, 22, -58, -84, 0];
const pointAt = (i: number) => ({x: PATH_W / 2 + OFFSETS[i], y: 56 + i * STEP});
const PATH_H = 56 + (STOPS.length - 1) * STEP + 92;

function road(to: number): string {
  let d = '';
  for (let i = 0; i <= to; i++) {
    const p = pointAt(i);
    if (i === 0) d = \`M\${p.x} \${p.y}\`;
    else {
      const q = pointAt(i - 1);
      d += \` C\${q.x} \${q.y + 62} \${p.x} \${p.y - 62} \${p.x} \${p.y}\`;
    }
  }
  return d;
}

function say(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const line = new SpeechSynthesisUtterance(text);
  line.lang = 'es-ES';
  line.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(line);
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 1000px)';
const PHONE = '@media (max-width: 560px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': '#FFB81C',
  '--color-on-accent': '#3D2600',
  '--color-text-accent': 'light-dark(#855000, #FFC64D)',
  '--color-icon-accent': 'light-dark(#B97400, #FFC64D)',
  '--color-accent-muted': 'light-dark(#FFF0CC, #44351A)',
  '--color-background-body': 'light-dark(#FFFDF8, #18161B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #232026)',
  '--color-background-popover': 'light-dark(#FFFFFF, #232026)',
  '--color-text-primary': 'light-dark(#2A2119, #F0EAE2)',
  '--color-text-secondary': 'light-dark(#6F6355, #B4AA9E)',
  '--color-border': 'light-dark(#EEE5D6, #38333B)',
  '--color-border-emphasized': 'light-dark(#DBCDB6, #514A53)',
  '--color-neutral': 'light-dark(#F6EFE3, #2E2A31)',
  '--color-background-muted': 'light-dark(#F1E9DB, #353039)',
  '--color-track': 'light-dark(#EEE5D6, #3A353D)',
  '--color-overlay': 'light-dark(rgba(56, 38, 12, 0.5), rgba(6, 4, 8, 0.7))',
  '--li-edge': 'light-dark(#D48C00, #C98500)',
  '--li-off': 'light-dark(#E9DFCF, #39343D)',
  '--li-off-edge': 'light-dark(#D2C4AE, #2A262D)',
  '--li-off-ink': 'light-dark(#8D7F6B, #8E8590)',
  '--li-road': 'light-dark(#F3EADA, #26222A)',
  '--li-road-done': 'light-dark(#FFE2A0, #5B4419)',
  '--li-tile-edge': 'light-dark(#DBCDB6, #45404A)',
  '--li-good': 'light-dark(#1F7F4C, #6FDCA0)',
  '--li-good-soft': 'light-dark(#DDF4E6, #1F3B2C)',
  '--li-good-edge': 'light-dark(#14603A, #3FA670)',
  '--li-on-good': 'light-dark(#FFFFFF, #0C2A1A)',
  '--li-bad': 'light-dark(#C22F3D, #FF8E96)',
  '--li-bad-soft': 'light-dark(#FCE4E5, #45262B)',
  '--li-bad-edge': 'light-dark(#951F2C, #C95C66)',
  '--li-on-bad': 'light-dark(#FFFFFF, #38090F)',
  '--li-flame': 'light-dark(#F26B21, #FF8A47)',
  '--li-gem': 'light-dark(#2D8FD5, #63B8F2)',
  '--li-heart': 'light-dark(#E2394B, #FF6B79)',
  '--li-bird': 'light-dark(#2E2A3A, #55506A)',
  '--li-wing': 'light-dark(#443F57, #6C6685)',
  '--li-bib': 'light-dark(#FFF6E3, #FBF0DA)',
  '--li-cup': 'light-dark(#FFFFFF, #F1E8DA)',
  '--li-cup-line': 'light-dark(#D9CBB4, #B9AB95)',
} as CSSProperties;

/** Text on the amber banner stays dark in both schemes. */
const onAmber = {
  '--color-text-primary': 'var(--color-on-accent)',
  '--color-icon-primary': 'var(--color-on-accent)',
} as CSSProperties;

const pop = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-6px) scale(0.96)'},
  to: {opacity: 1, transform: 'translateY(0) scale(1)'},
});
const bob = stylex.keyframes({
  '0%, 100%': {transform: 'translateY(0)'},
  '50%': {transform: 'translateY(-5px)'},
});
const cheer = stylex.keyframes({
  '0%': {transform: 'translateY(18px) scale(0.86)'},
  '45%': {transform: 'translateY(-12px) scale(1.05)'},
  '100%': {transform: 'translateY(0) scale(1)'},
});
const wrong = stylex.keyframes({
  '0%, 100%': {transform: 'translateX(0)'},
  '25%': {transform: 'translateX(-7px)'},
  '75%': {transform: 'translateX(7px)'},
});

const s = stylex.create({
  page: {
    minHeight: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- top bar ----
  bar: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 64,
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    backgroundColor: 'var(--color-background-body)',
  },
  mark: {width: 34, height: 34, flexShrink: 0},
  brand: {
    flexGrow: 1,
    fontSize: 20,
    lineHeight: '28px',
    fontWeight: 750,
    letterSpacing: '-0.02em',
  },
  brandText: {display: {default: 'inline', [PHONE]: 'none'}},
  counters: {display: 'flex', alignItems: 'center', gap: {default: 22, [PHONE]: 16}},
  counter: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  glyph: {display: 'block', width: 22, height: 22, flexShrink: 0},

  // ---- frame ----
  frame: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    flexDirection: {default: 'row', [STACK]: 'column'},
    gap: {default: 72, [STACK]: 24},
    maxWidth: 1040,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlockStart: 8,
    paddingBlockEnd: 64,
  },
  main: {width: '100%', maxWidth: {default: 440, [STACK]: 560}, marginInline: {default: 0, [STACK]: 'auto'}},
  unit: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    paddingBlock: 18,
    paddingInlineStart: 22,
    paddingInlineEnd: 18,
    borderRadius: 20,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
  },
  unitText: {flexGrow: 1, minWidth: 0},
  unitTitle: {
    margin: 0,
    color: 'inherit',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 23,
    lineHeight: '30px',
    fontWeight: 750,
    letterSpacing: '-0.015em',
  },
  unitLine: {margin: 0, color: 'inherit', fontSize: 15, lineHeight: '22px'},

  // ---- path ----
  path: {position: 'relative', marginInline: 'auto', marginBlockStart: 26},
  roadSvg: {position: 'absolute', inset: 0, display: 'block', overflow: 'visible'},
  bird: {
    position: 'absolute',
    display: 'block',
    width: 118,
    height: 118,
    animationName: {default: bob, [REDUCED]: 'none'},
    animationDuration: '3.2s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  stop: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 76,
    height: 68,
    padding: 0,
    borderWidth: 0,
    borderRadius: '50%',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    boxShadow: {default: '0 8px 0 var(--li-edge)', ':active': '0 2px 0 var(--li-edge)'},
    transform: {
      default: 'translate(-50%, -50%)',
      ':active': 'translate(-50%, calc(-50% + 6px))',
    },
    transitionProperty: 'transform, box-shadow',
    transitionDuration: {default: '90ms', [REDUCED]: '0ms'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-text-primary)'},
    outlineOffset: 5,
  },
  stopOff: {
    backgroundColor: 'var(--li-off)',
    color: 'var(--li-off-ink)',
    boxShadow: {default: '0 8px 0 var(--li-off-edge)', ':active': '0 2px 0 var(--li-off-edge)'},
  },
  stopNow: {width: 88, height: 80},
  bubble: {
    position: 'absolute',
    insetInlineStart: 0,
    insetInlineEnd: 0,
    zIndex: 3,
    paddingBlock: 18,
    paddingInline: 20,
    borderRadius: 20,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: pop, [REDUCED]: 'none'},
    animationDuration: '180ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  },
  tip: {
    position: 'absolute',
    insetBlockStart: -7,
    width: 16,
    height: 16,
    borderRadius: 4,
    backgroundColor: 'var(--color-background-surface)',
    transform: 'translateX(-50%) rotate(45deg)',
  },
  bubbleTitle: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 20,
    lineHeight: '27px',
    fontWeight: 720,
  },
  bubbleLine: {
    margin: 0,
    marginBlockStart: 2,
    marginBlockEnd: 16,
    fontSize: 16,
    lineHeight: '23px',
    color: 'var(--color-text-secondary)',
  },

  // ---- chunky button ----
  chunk: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    minHeight: 50,
    paddingInline: 20,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 720,
    boxShadow: {
      default: '0 4px 0 var(--li-edge)',
      ':active': '0 0 0 var(--li-edge)',
      ':disabled': '0 4px 0 var(--li-off-edge)',
    },
    transform: {default: 'none', ':active:not(:disabled)': 'translateY(4px)'},
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-text-primary)'},
    outlineOffset: 3,
  },
  chunkOff: {
    backgroundColor: 'var(--li-off)',
    color: 'var(--li-off-ink)',
    boxShadow: '0 4px 0 var(--li-off-edge)',
  },
  chunkGood: {
    backgroundColor: 'var(--li-good)',
    color: 'var(--li-on-good)',
    boxShadow: {default: '0 4px 0 var(--li-good-edge)', ':active': '0 0 0 var(--li-good-edge)'},
  },
  chunkBad: {
    backgroundColor: 'var(--li-bad)',
    color: 'var(--li-on-bad)',
    boxShadow: {default: '0 4px 0 var(--li-bad-edge)', ':active': '0 0 0 var(--li-bad-edge)'},
  },

  // ---- rail ----
  rail: {
    position: {default: 'sticky', [STACK]: 'static'},
    insetBlockStart: 72,
    display: 'flex',
    flexDirection: 'column',
    gap: 34,
    width: {default: 340, [STACK]: '100%'},
    maxWidth: {default: 340, [STACK]: 560},
    marginInline: {default: 0, [STACK]: 'auto'},
    flexShrink: 0,
  },
  railTitle: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 20,
    lineHeight: '28px',
    fontWeight: 720,
    letterSpacing: '-0.01em',
  },
  railLine: {margin: 0, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  week: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 14},
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  dayToday: {color: 'var(--color-text-primary)', fontWeight: 700},
  dayDot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: '50%',
    backgroundColor: 'var(--li-off)',
  },
  dayNow: {boxShadow: 'inset 0 0 0 3px var(--color-accent)'},
  dayDone: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  board: {margin: 0, marginBlockStart: 10, padding: 0, listStyle: 'none'},
  rank: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 48,
    marginInline: -10,
    paddingInline: 10,
    borderRadius: 14,
    fontSize: 16,
    lineHeight: '22px',
    fontVariantNumeric: 'tabular-nums',
  },
  rankMe: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 700},
  rankNo: {width: 16, textAlign: 'center', fontWeight: 700, color: 'var(--color-text-secondary)'},
  rankName: {
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  quest: {marginBlockStart: 16},
  questHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 32,
    marginBlockEnd: 6,
    fontSize: 16,
    lineHeight: '22px',
  },
  questName: {flexGrow: 1},
  questCount: {
    color: 'var(--color-text-secondary)',
    fontSize: 15,
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- lesson ----
  dialog: {borderRadius: {default: 28, [PHONE]: 0}, maxWidth: '100vw'},
  lesson: {
    display: 'flex',
    flexDirection: 'column',
    height: {default: 'min(720px, 92dvh)', [PHONE]: '100dvh'},
  },
  lessonBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    flexShrink: 0,
    paddingBlockStart: 18,
    paddingInline: {default: 24, [PHONE]: 14},
  },
  grow: {flexGrow: 1},
  lessonBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: {default: 40, [PHONE]: 20},
    paddingBlockStart: 28,
    paddingBlockEnd: 24,
  },
  ask: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [PHONE]: 25},
    lineHeight: {default: '36px', [PHONE]: '32px'},
    fontWeight: 720,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
    outline: 'none',
  },
  shake: {
    animationName: {default: wrong, [REDUCED]: 'none'},
    animationDuration: '180ms',
    animationIterationCount: 2,
  },
  cards: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, 1fr)', [PHONE]: '1fr'},
    gap: 14,
    marginBlockStart: 32,
  },
  tile: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 16,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: '0 4px 0 var(--li-tile-edge)', ':active': '0 0 0 var(--li-tile-edge)'},
    transform: {default: 'none', ':active': 'translateY(4px)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 18,
    lineHeight: '26px',
    fontWeight: 560,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-text-primary)'},
    outlineOffset: 3,
  },
  tileOn: {
    borderColor: 'var(--color-accent)',
    backgroundColor: 'var(--color-accent-muted)',
    boxShadow: '0 4px 0 var(--li-edge)',
  },
  tileGood: {
    borderColor: 'var(--li-good)',
    backgroundColor: 'var(--li-good-soft)',
    boxShadow: '0 4px 0 var(--li-good)',
  },
  tileBad: {
    borderColor: 'var(--li-bad)',
    backgroundColor: 'var(--li-bad-soft)',
    boxShadow: '0 4px 0 var(--li-bad)',
  },
  tileGone: {opacity: 0.32, cursor: 'default'},
  card: {
    flexDirection: {default: 'column', [PHONE]: 'row'},
    justifyContent: {default: 'center', [PHONE]: 'flex-start'},
    gap: {default: 14, [PHONE]: 18},
    paddingBlock: {default: 22, [PHONE]: 12},
    paddingInline: {default: 8, [PHONE]: 18},
  },
  art: {display: 'block', width: {default: 104, [PHONE]: 72}, height: {default: 104, [PHONE]: 72}},
  chip: {minHeight: 46, paddingInline: 16},
  answerLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    gap: 10,
    minHeight: 124,
    marginBlockStart: 28,
    paddingBlock: 14,
    borderBlockWidth: 2,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    borderInlineWidth: 0,
  },
  bank: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginBlockStart: 28,
  },
  hole: {backgroundColor: 'var(--li-off)', borderColor: 'transparent', boxShadow: 'none', color: 'transparent', cursor: 'default'},
  sentence: {marginBlockStart: 34, fontSize: 25, lineHeight: '44px', fontWeight: 560},
  blank: {
    display: 'inline-block',
    minWidth: 104,
    textAlign: 'center',
    borderBlockEndWidth: 3,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-accent)',
    lineHeight: '34px',
  },
  meaning: {margin: 0, marginBlockStart: 4, fontSize: 17, lineHeight: '25px', color: 'var(--color-text-secondary)'},
  match: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 14,
    marginBlockStart: 32,
  },
  matchTile: {minHeight: 58, paddingInline: 10},
  foot: {
    flexShrink: 0,
    paddingBlock: 20,
    paddingInline: {default: 40, [PHONE]: 20},
    paddingBlockEnd: 28,
  },
  footGood: {backgroundColor: 'var(--li-good-soft)'},
  footBad: {backgroundColor: 'var(--li-bad-soft)'},
  verdict: {marginBlockEnd: 14, fontSize: 21, lineHeight: '28px', fontWeight: 720},
  verdictGood: {color: 'var(--li-good)'},
  verdictBad: {color: 'var(--li-bad)'},
  verdictLine: {fontSize: 17, lineHeight: '24px', fontWeight: 500},
  end: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    paddingInline: 32,
    textAlign: 'center',
  },
  endBird: {
    display: 'block',
    width: 190,
    height: 190,
    animationName: {default: cheer, [REDUCED]: 'none'},
    animationDuration: '620ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
  },
  endTitle: {
    margin: 0,
    marginBlockStart: 14,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 34,
    lineHeight: '42px',
    fontWeight: 750,
    letterSpacing: '-0.025em',
    outline: 'none',
  },
  endLine: {
    margin: 0,
    marginBlockStart: 8,
    maxWidth: 380,
    fontSize: 18,
    lineHeight: '27px',
    color: 'var(--color-text-secondary)',
    textWrap: 'balance',
  },
  endActs: {display: 'flex', flexDirection: 'column', gap: 12},
});

// ============= DRAWINGS =============

function Flame() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.glyph)}>
      <path
        d="M12.5 1.500c.6 4-5.5 6.3-7.1 11.200C4 17.5 7.2 22.5 12 22.500s8.3-4.3 7.5-9c-.4-2.3-1.7-3.7-2.9-5-.3 1.5-1 2.3-2 2.8.6-3.3-.4-7.3-2.1-9.800Z"
        fill="var(--li-flame)"
      />
      <path
        d="M12.2 12.300c.2 1.9-2.7 2.9-2.7 5.300a2.6 2.6 0 0 0 5.2 0c0-2.2-1.3-3.3-2.5-5.300Z"
        fill="var(--color-accent)"
      />
    </svg>
  );
}
function Gem() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.glyph)}>
      <path d="m12 1.5 8 7-8 14-8-14z" fill="var(--li-gem)" />
      <path d="m12 1.5 3 7-3 14-3-14z" fill="#FFFFFF" opacity="0.34" />
    </svg>
  );
}
function Heart({isEmpty}: {isEmpty?: boolean}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.glyph)}>
      <path
        d="M12 21C5.5 16.5 2 13 2 8.6 2 5.5 4.3 3.5 7 3.500c2.1 0 3.9 1.1 5 3 1.1-1.9 2.9-3 5-3 2.7 0 5 2 5 5.1 0 4.4-3.5 7.9-10 12.400Z"
        fill={isEmpty ? 'var(--li-off-ink)' : 'var(--li-heart)'}
      />
    </svg>
  );
}

/** Pico, the toucan. Eyes close when happy, droop when out of hearts. */
function Bird({mood, xstyle}: {mood: 'calm' | 'glad' | 'sad'; xstyle: 'path' | 'end'}) {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      {...stylex.props(xstyle === 'path' ? s.bird : s.endBird)}>
      <ellipse cx="50" cy="113" rx="30" ry="4" fill="var(--li-off)" />
      <path d="M24 84 9 108l13 1 14-15z" fill="var(--li-bird)" />
      <path d="M43 100v11M56 100v11" stroke="var(--li-edge)" strokeWidth="5" strokeLinecap="round" />
      <path
        d="M20 72C18 38 32 16 52 16c17 0 27 12 27 29v27c0 20-12 33-29 33S21 93 20 72Z"
        fill="var(--li-bird)"
      />
      <path d="M79 43v24c0 11-9 17-17 15-10-3-14-15-12-27 2-11 9-19 18-20 6 0 11 3 11 8Z" fill="var(--li-bib)" />
      <path
        d={mood === 'glad' ? 'M22 66C8 56 4 44 5 34c13 3 25 13 31 26z' : 'M22 60c10 0 21 9 22 23 0 9-6 14-12 13C23 94 20 78 22 60Z'}
        fill="var(--li-wing)"
      />
      <path d="M66 32c18-9 46-3 50 18 1 6-2 11-5 14-3-9-20-13-45-10-4-6-4-17 0-22Z" fill="var(--color-accent)" />
      <path d="M116 50c1 6-2 11-5 14-2-6-9-10-20-11 5-6 15-8 25-3Z" fill="var(--li-flame)" />
      <path d="M66 54c17-2 31 0 38 5-8 7-29 8-37 2-2-2-2-5-1-7Z" fill="var(--li-edge)" />
      <circle cx="59" cy="38" r="9.5" fill="var(--li-gem)" />
      {mood === 'glad' ? (
        <path d="M54 40c1-5 9-5 10 0" fill="none" stroke="#1D1A26" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="60" cy="38" r="5.5" fill="#1D1A26" />
          <circle cx="62" cy="36" r="1.8" fill="#FFFFFF" />
          {mood === 'sad' && <path d="M49 34c4-6 14-7 20-3l-1 5H50z" fill="var(--li-bird)" />}
        </>
      )}
    </svg>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="34" height="34" rx="11" fill="var(--li-bird)" />
      <path d="M12 9.500c8-3.5 17.5-.5 18.5 7.5.3 2.3-.6 4.2-1.7 5.4-1.5-3.4-7.3-4.9-16.8-3.700z" fill="var(--color-accent)" />
      <circle cx="10.5" cy="14.5" r="4" fill="var(--li-bib)" />
      <circle cx="11" cy="14.5" r="2" fill="#1D1A26" />
    </svg>
  );
}

const STEAM = 'M38 24c-4-5 4-8 0-13M52 24c-4-5 4-8 0-13M66 24c-4-5 4-8 0-13';

function Art({name}: {name: Picture}) {
  const line = 'var(--li-cup-line)';
  return (
    <svg viewBox="0 0 104 104" aria-hidden="true" {...stylex.props(s.art)}>
      {(name === 'coffee' || name === 'tea') && (
        <>
          <path d={STEAM} fill="none" stroke={line} strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="50" cy="90" rx="42" ry="7" fill={line} />
          <path d="M78 44c18-3 20 26-4 24" fill="none" stroke={line} strokeWidth="6" />
          <path d="M18 36h64c0 32-8 50-32 50S18 68 18 36Z" fill="var(--li-cup)" stroke={line} strokeWidth="3" />
          <ellipse cx="50" cy="37" rx="32" ry="8" fill={name === 'coffee' ? '#A9713F' : '#D98A2B'} stroke={line} strokeWidth="3" />
          {name === 'coffee' ? (
            <path d="M50 42c-6-2-9-5-6-7 2-1 5 0 6 2 1-2 4-3 6-2 3 2 0 5-6 7Z" fill="#FFF3E0" />
          ) : (
            <g>
              <circle cx="80" cy="30" r="13" fill="#FFD84D" stroke="#D9A200" strokeWidth="3" />
              <path d="M80 21v18M71 30h18M74 24l12 12M86 24 74 36" stroke="#FFF6CC" strokeWidth="2.5" />
            </g>
          )}
        </>
      )}
      {name === 'water' && (
        <>
          <path d="M28 16h48l-6 74H34z" fill="var(--li-cup)" stroke={line} strokeWidth="3" strokeLinejoin="round" />
          <path d="M31 40c9-5 13 4 21 0s13 3 21 0l-4 47H35z" fill="#7CC4F2" />
          <path d="M44 54h12v12H44z" fill="#FFFFFF" opacity="0.6" transform="rotate(14 50 60)" />
        </>
      )}
      {name === 'toast' && (
        <>
          <path d="M22 30c-8-14 14-20 30-20s38 6 30 20c-3 4-4 6-4 10v44a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6V40c0-4-1-6-4-10Z" fill="#C98037" />
          <path d="M30 32c-6-10 10-14 22-14s28 4 22 14c-3 5-4 6-4 10v38H34V42c0-4-1-5-4-10Z" fill="#F7D9A4" />
          <path d="M42 42h20v18H42z" fill="#FFE874" transform="rotate(9 52 51)" />
        </>
      )}
      {name === 'croissant' && (
        <>
          <path d="M8 72C6 40 28 20 52 20s46 20 44 52c-1 8-12 8-15 0-5-15-14-22-29-22s-24 7-29 22c-3 8-14 8-15 0Z" fill="#E2A049" />
          <path d="m34 25 6 27M52 20v30M70 25l-6 27M18 40l12 19M86 40 74 59" stroke="#B87224" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {name === 'orange' && (
        <>
          <circle cx="50" cy="58" r="34" fill="#F5902A" />
          <path d="M30 48c4-9 11-13 18-14" fill="none" stroke="#FFC47F" strokeWidth="5" strokeLinecap="round" />
          <path d="M50 26c4-14 18-18 32-14-3 13-16 20-32 14Z" fill="#4C9A54" />
        </>
      )}
    </svg>
  );
}

// ============= LESSON =============

interface LessonResult {
  xp: number;
  mistakes: number;
}

function Lesson({
  stop,
  xp,
  hearts,
  gems,
  onHeart,
  onRefill,
  onFinish,
  onClose,
}: {
  stop: Stop;
  xp: number;
  hearts: number;
  gems: number;
  onHeart: () => void;
  onRefill: () => void;
  onFinish: (result: LessonResult) => void;
  onClose: () => void;
}) {
  const [queue, setQueue] = useState(stop.exercises);
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [verdict, setVerdict] = useState<'none' | 'good' | 'bad'>('none');
  const [picked, setPicked] = useState('');
  const [built, setBuilt] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [half, setHalf] = useState<{side: 0 | 1; pair: number} | null>(null);
  const [miss, setMiss] = useState(false);
  const askRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const isEnd = at >= queue.length;
  const isOut = hearts === 0 && verdict !== 'bad';
  const exercise = EX[queue[Math.min(at, queue.length - 1)]];
  const total = stop.exercises.length;

  useEffect(() => {
    askRef.current?.focus();
  }, [at, isOut]);
  useEffect(() => {
    if (verdict !== 'none') nextRef.current?.focus();
  }, [verdict]);

  const reset = () => {
    setVerdict('none');
    setPicked('');
    setBuilt([]);
    setMatched([]);
    setHalf(null);
    setMiss(false);
  };

  const canCheck =
    exercise.kind === 'build'
      ? built.length > 0
      : exercise.kind === 'match'
        ? matched.length === exercise.pairs.length
        : picked !== '';

  const correct =
    exercise.kind === 'build'
      ? exercise.answer.join(' ')
      : exercise.kind === 'match'
        ? ''
        : exercise.kind === 'fill'
          ? \`\${exercise.before} \${exercise.answer}\${exercise.after}\`
          : exercise.answer;

  const check = () => {
    let isRight = true;
    if (exercise.kind === 'build') {
      isRight = built.map(i => exercise.bank[i]).join(' ') === exercise.answer.join(' ');
    } else if (exercise.kind !== 'match') {
      isRight = picked === exercise.answer;
    }
    setVerdict(isRight ? 'good' : 'bad');
    if (isRight) {
      setRight(n => n + 1);
      if (correct) say(correct);
    } else {
      setMistakes(n => n + 1);
      setQueue(prev => [...prev, prev[at]]);
      onHeart();
    }
  };

  const next = () => {
    reset();
    setAt(n => n + 1);
  };

  const tapMatch = (side: 0 | 1, pair: number) => {
    if (exercise.kind !== 'match') return;
    if (side === 0) say(exercise.pairs[pair][0]);
    if (!half || half.side === side) {
      setHalf({side, pair});
      setMiss(false);
      return;
    }
    if (half.pair === pair) {
      setMatched(prev => [...prev, pair]);
      setMiss(false);
    } else {
      setMiss(true);
    }
    setHalf(null);
  };

  if (isEnd) {
    return (
      <div {...stylex.props(s.lesson)}>
        <div {...stylex.props(s.end)}>
          <Bird mood="glad" xstyle="end" />
          <h2 ref={askRef} tabIndex={-1} {...stylex.props(s.endTitle)}>
            {mistakes === 0 ? 'Not one mistake!' : '¡Muy bien!'}
          </h2>
          <p {...stylex.props(s.endLine)}>
            You earned {xp} points.{' '}
            {mistakes > 0 && 'You went back and fixed what you missed, which is how it sticks.'}
          </p>
        </div>
        <div {...stylex.props(s.foot)}>
          <button
            type="button"
            onClick={() => onFinish({xp, mistakes})}
            {...stylex.props(s.chunk)}>
            Continue
          </button>
        </div>
      </div>
    );
  }

  if (isOut) {
    return (
      <div {...stylex.props(s.lesson)}>
        <div {...stylex.props(s.end)}>
          <Bird mood="sad" xstyle="end" />
          <h2 ref={askRef} tabIndex={-1} {...stylex.props(s.endTitle)}>
            You’re out of hearts
          </h2>
          <p {...stylex.props(s.endLine)}>
            Refill for 350 gems and keep going, or stop here. You have {gems.toLocaleString('en-US')}.
          </p>
        </div>
        <div {...stylex.props(s.foot, s.endActs)}>
          <button type="button" onClick={onRefill} {...stylex.props(s.chunk)}>
            Refill for 350
          </button>
          <Button label="Stop for now" size="lg" variant="ghost" onClick={onClose} />
        </div>
      </div>
    );
  }

  const isBad = verdict === 'bad';
  const isGood = verdict === 'good';
  const title =
    exercise.kind === 'match'
      ? 'Tap the pairs'
      : exercise.kind === 'fill'
        ? 'Fill in the blank'
        : exercise.kind === 'build'
          ? \`Say “\${exercise.prompt}”\`
          : exercise.prompt;

  return (
    <div {...stylex.props(s.lesson)}>
      <div {...stylex.props(s.lessonBar)}>
        <IconButton
          label="Leave lesson"
          variant="ghost"
          size="lg"
          icon={<Icon icon={XIcon} size="md" />}
          onClick={onClose}
        />
        <div {...stylex.props(s.grow)}>
          <ProgressBar label="Lesson progress" isLabelHidden value={right} max={total} />
        </div>
        <span aria-label={\`\${hearts} hearts\`} {...stylex.props(s.counter)}>
          <Heart />
          {hearts}
        </span>
      </div>

      <div {...stylex.props(s.lessonBody)}>
        <h2 ref={askRef} tabIndex={-1} {...stylex.props(s.ask)}>
          {title}
        </h2>

        {exercise.kind === 'pick' && (
          <div role="radiogroup" aria-label={title} {...stylex.props(s.cards)}>
            {exercise.options.map(option => {
              const isOn = picked === option.text;
              return (
                <button
                  key={option.text}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  disabled={verdict !== 'none'}
                  onClick={() => {
                    setPicked(option.text);
                    say(option.text);
                  }}
                  {...stylex.props(
                    s.tile,
                    s.card,
                    isOn && s.tileOn,
                    isOn && isGood && s.tileGood,
                    isOn && isBad && s.tileBad,
                  )}>
                  <Art name={option.art} />
                  <span lang="es">{option.text}</span>
                </button>
              );
            })}
          </div>
        )}

        {exercise.kind === 'build' && (
          <>
            <div aria-label="Your answer" role="group" {...stylex.props(s.answerLine, isBad && s.shake)}>
              {built.map((index, i) => (
                <button
                  key={index}
                  type="button"
                  lang="es"
                  disabled={verdict !== 'none'}
                  onClick={() => setBuilt(prev => prev.filter((_, n) => n !== i))}
                  {...stylex.props(s.tile, s.chip)}>
                  {exercise.bank[index]}
                </button>
              ))}
            </div>
            <div aria-label="Words" role="group" {...stylex.props(s.bank)}>
              {exercise.bank.map((word, i) => {
                const isUsed = built.includes(i);
                return (
                  <button
                    key={word}
                    type="button"
                    lang="es"
                    aria-hidden={isUsed}
                    disabled={isUsed || verdict !== 'none'}
                    onClick={() => {
                      setBuilt(prev => [...prev, i]);
                      say(word);
                    }}
                    {...stylex.props(s.tile, s.chip, isUsed && s.hole)}>
                    {word}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {exercise.kind === 'fill' && (
          <>
            <div lang="es" {...stylex.props(s.sentence, isBad && s.shake)}>
              {exercise.before} <span {...stylex.props(s.blank)}>{picked || '\\u00a0'}</span>
              {exercise.after}
            </div>
            <p {...stylex.props(s.meaning)}>{exercise.meaning}</p>
            <div role="radiogroup" aria-label="Words" {...stylex.props(s.bank)}>
              {exercise.options.map(word => {
                const isOn = picked === word;
                return (
                  <button
                    key={word}
                    type="button"
                    role="radio"
                    lang="es"
                    aria-checked={isOn}
                    disabled={verdict !== 'none'}
                    onClick={() => {
                      setPicked(word);
                      say(word);
                    }}
                    {...stylex.props(
                      s.tile,
                      s.chip,
                      isOn && s.tileOn,
                      isOn && isGood && s.tileGood,
                      isOn && isBad && s.tileBad,
                    )}>
                    {word}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {exercise.kind === 'match' && (
          <div {...stylex.props(s.match, miss && s.shake)}>
            {exercise.pairs.map((pair, row) => {
              const other = exercise.order[row];
              const isLeftGone = matched.includes(row);
              const isRightGone = matched.includes(other);
              const isLeftOn = half?.side === 0 && half.pair === row;
              const isRightOn = half?.side === 1 && half.pair === other;
              return [
                <button
                  key={\`l\${pair[0]}\`}
                  type="button"
                  lang="es"
                  disabled={isLeftGone}
                  aria-pressed={isLeftOn}
                  onClick={() => tapMatch(0, row)}
                  {...stylex.props(
                    s.tile,
                    s.matchTile,
                    isLeftOn && s.tileOn,
                    isLeftGone && s.tileGood,
                    isLeftGone && s.tileGone,
                  )}>
                  {pair[0]}
                </button>,
                <button
                  key={\`r\${pair[0]}\`}
                  type="button"
                  disabled={isRightGone}
                  aria-pressed={isRightOn}
                  onClick={() => tapMatch(1, other)}
                  {...stylex.props(
                    s.tile,
                    s.matchTile,
                    isRightOn && s.tileOn,
                    isRightGone && s.tileGood,
                    isRightGone && s.tileGone,
                  )}>
                  {exercise.pairs[other][1]}
                </button>,
              ];
            })}
          </div>
        )}
      </div>

      <div {...stylex.props(s.foot, isGood && s.footGood, isBad && s.footBad)}>
        <div role="status">
          {isGood && <div {...stylex.props(s.verdict, s.verdictGood)}>That’s it</div>}
          {isBad && (
            <div {...stylex.props(s.verdict, s.verdictBad)}>
              Not quite
              <div lang="es" {...stylex.props(s.verdictLine)}>
                {correct}
              </div>
            </div>
          )}
        </div>
        {verdict === 'none' ? (
          <button
            type="button"
            disabled={!canCheck}
            onClick={check}
            {...stylex.props(s.chunk, !canCheck && s.chunkOff)}>
            Check
          </button>
        ) : (
          <button
            ref={nextRef}
            type="button"
            onClick={next}
            {...stylex.props(s.chunk, isGood && s.chunkGood, isBad && s.chunkBad)}>
            {isBad ? 'Got it' : 'Continue'}
          </button>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

function Section({title, line, children}: {title: string; line?: string; children: ReactNode}) {
  return (
    <section>
      <h2 {...stylex.props(s.railTitle)}>{title}</h2>
      {line && <p {...stylex.props(s.railLine)}>{line}</p>}
      {children}
    </section>
  );
}

export default function LanguageLearningPath() {
  const [current, setCurrent] = useState(3);
  const [selected, setSelected] = useState<number | null>(3);
  const [playing, setPlaying] = useState<number | null>(null);
  const [hearts, setHearts] = useState(5);
  const [gems, setGems] = useState(1240);
  const [earned, setEarned] = useState(0);
  const [lessons, setLessons] = useState(0);
  const [perfect, setPerfect] = useState(0);
  const [claimed, setClaimed] = useState<string[]>([]);
  const pathRef = useRef<HTMLDivElement>(null);

  const hasToday = lessons > 0;
  const streak = hasToday ? 48 : 47;

  useEffect(() => {
    if (selected === null) return;
    const close = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('[data-stop]')) setSelected(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [selected]);

  const table = [...RIVALS, {name: 'You', xp: MY_XP + earned}].sort((a, b) => b.xp - a.xp);
  const myRank = table.findIndex(row => row.name === 'You') + 1;
  const above = table[myRank - 2];
  const ordinal = ['1st', '2nd', '3rd'][myRank - 1] ?? \`\${myRank}th\`;

  const quests = [
    {id: 'lesson', name: 'Finish a lesson', value: Math.min(lessons, 1), max: 1, gems: 20},
    {id: 'points', name: 'Earn 40 points', value: Math.min(20 + earned, 40), max: 40, gems: 30},
    {id: 'perfect', name: 'One lesson with no mistakes', value: Math.min(perfect, 1), max: 1, gems: 40},
  ];

  const isPractice = playing !== null && playing < current;
  const birdStop = pointAt(Math.min(current, STOPS.length - 1));
  const isBirdLeft = birdStop.x >= PATH_W / 2;
  const sel = selected === null ? null : {i: selected, stop: STOPS[selected], at: pointAt(selected)};
  const isUnitDone = current >= STOPS.length;

  const finish = ({xp, mistakes}: LessonResult) => {
    setEarned(n => n + xp);
    setLessons(n => n + 1);
    if (mistakes === 0) setPerfect(n => n + 1);
    if (!isPractice) {
      setCurrent(n => n + 1);
      if (current + 1 < STOPS.length) setSelected(current + 1);
    }
    setPlaying(null);
  };

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <header {...stylex.props(s.bar)}>
        <Mark />
        <span {...stylex.props(s.brand)}>
          <span {...stylex.props(s.brandText)}>Lingora</span>
        </span>
        <div {...stylex.props(s.counters)}>
          <span aria-label={\`\${streak} day streak\`} {...stylex.props(s.counter)}>
            <Flame />
            {streak}
          </span>
          <span aria-label={\`\${gems} gems\`} {...stylex.props(s.counter)}>
            <Gem />
            {gems.toLocaleString('en-US')}
          </span>
          <span aria-label={\`\${hearts} hearts\`} {...stylex.props(s.counter)}>
            <Heart isEmpty={hearts === 0} />
            {hearts}
          </span>
        </div>
      </header>

      <div {...stylex.props(s.frame)}>
        <main {...stylex.props(s.main)}>
          <div style={onAmber} {...stylex.props(s.unit)}>
            <div {...stylex.props(s.unitText)}>
              <h1 {...stylex.props(s.unitTitle)}>At the café</h1>
              <p {...stylex.props(s.unitLine)}>
                {isUnitDone ? 'You finished this unit' : \`Spanish, unit 12. \${current} of \${STOPS.length} done\`}
              </p>
            </div>
            <IconButton
              label="Hear a phrase from this unit"
              tooltip="Quisiera un café, por favor"
              variant="ghost"
              size="lg"
              icon={<Icon icon={Volume2Icon} size="md" />}
              onClick={() => say('Quisiera un café, por favor')}
            />
          </div>

          <div
            ref={pathRef}
            {...stylex.props(s.path)}
            style={{width: PATH_W, height: PATH_H}}>
            <svg
              width={PATH_W}
              height={PATH_H}
              viewBox={\`0 0 \${PATH_W} \${PATH_H}\`}
              aria-hidden="true"
              {...stylex.props(s.roadSvg)}>
              <path
                d={road(STOPS.length - 1)}
                fill="none"
                stroke="var(--li-road)"
                strokeWidth="30"
                strokeLinecap="round"
              />
              <path
                d={road(Math.min(current, STOPS.length - 1))}
                fill="none"
                stroke="var(--li-road-done)"
                strokeWidth="30"
                strokeLinecap="round"
              />
            </svg>

            <div
              style={{
                position: 'absolute',
                insetInlineStart: isBirdLeft ? birdStop.x - 186 : birdStop.x + 66,
                insetBlockStart: birdStop.y - 76,
                transform: isBirdLeft ? undefined : 'scaleX(-1)',
              }}>
              <Bird mood={isUnitDone ? 'glad' : 'calm'} xstyle="path" />
            </div>

            {STOPS.map((stop, i) => {
              const p = pointAt(i);
              const isDone = i < current;
              const isNow = i === current;
              const isOff = i > current;
              return (
                <button
                  key={stop.id}
                  type="button"
                  data-stop=""
                  aria-expanded={selected === i}
                  aria-label={\`\${stop.title}, \${isDone ? 'done' : isNow ? 'up next' : 'locked'}\`}
                  onClick={() => setSelected(selected === i ? null : i)}
                  style={{insetInlineStart: p.x, insetBlockStart: p.y}}
                  {...stylex.props(s.stop, isNow && s.stopNow, isOff && s.stopOff)}>
                  <Icon
                    icon={isDone ? CheckIcon : isOff && i !== STOPS.length - 1 ? LockIcon : stop.icon}
                    size="lg"
                    color="inherit"
                  />
                </button>
              );
            })}

            {sel && (
              <div
                data-stop=""
                role="group"
                aria-label={sel.stop.title}
                style={{insetBlockStart: sel.at.y + 58}}
                {...stylex.props(s.bubble)}>
                <span style={{insetInlineStart: sel.at.x}} {...stylex.props(s.tip)} />
                <h3 {...stylex.props(s.bubbleTitle)}>{sel.stop.title}</h3>
                <p {...stylex.props(s.bubbleLine)}>
                  {sel.i > current ? \`Finish “\${STOPS[current].title}” first\` : sel.stop.line}
                </p>
                {sel.i <= current && (
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(sel.i);
                      setSelected(null);
                    }}
                    {...stylex.props(s.chunk)}>
                    {sel.i < current ? 'Practice for 5 points' : 'Start for 20 points'}
                  </button>
                )}
              </div>
            )}
          </div>
        </main>

        <aside aria-label="Your progress" {...stylex.props(s.rail)}>
          <Section
            title={\`\${streak} days in a row\`}
            line={hasToday ? 'See you tomorrow.' : 'One lesson today makes it 48.'}>
            <div {...stylex.props(s.week)}>
              {WEEK.map((letter, i) => {
                const isOn = i < TODAY || (i === TODAY && hasToday);
                const isToday = i === TODAY;
                return (
                  <div key={\`\${letter}\${i}\`} {...stylex.props(s.day, isToday && s.dayToday)}>
                    <span {...stylex.props(s.dayDot, isToday && s.dayNow, isOn && s.dayDone)}>
                      {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                    </span>
                    {letter}
                  </div>
                );
              })}
            </div>
          </Section>

          <Section
            title={\`You’re \${ordinal} in Sapphire\`}
            line={
              above
                ? \`\${above.xp - (MY_XP + earned) + 1} points to pass \${above.name.split(' ')[0]}. Top three move up.\`
                : 'Top three move up on Sunday.'
            }>
            <ol {...stylex.props(s.board)}>
              {table.map((row, i) => {
                const isMe = row.name === 'You';
                return (
                  <li key={row.name} {...stylex.props(s.rank, isMe && s.rankMe)}>
                    <span {...stylex.props(s.rankNo)}>{i + 1}</span>
                    <Avatar name={isMe ? 'Sofia Marsh' : row.name} size={32} />
                    <span {...stylex.props(s.rankName)}>{row.name}</span>
                    <span>{row.xp}</span>
                  </li>
                );
              })}
            </ol>
          </Section>

          <Section title="Today’s quests">
            {quests.map(quest => {
              const isFull = quest.value >= quest.max;
              const isClaimed = claimed.includes(quest.id);
              return (
                <div key={quest.id} {...stylex.props(s.quest)}>
                  <div {...stylex.props(s.questHead)}>
                    <span {...stylex.props(s.questName)}>{quest.name}</span>
                    {isFull && !isClaimed ? (
                      <Button
                        label={\`Claim \${quest.gems} gems\`}
                        variant="primary"
                        onClick={() => {
                          setClaimed(prev => [...prev, quest.id]);
                          setGems(n => n + quest.gems);
                        }}
                      />
                    ) : (
                      <span {...stylex.props(s.questCount)}>
                        {isClaimed ? 'Claimed' : \`\${quest.value} of \${quest.max}\`}
                      </span>
                    )}
                  </div>
                  <ProgressBar label={quest.name} isLabelHidden value={quest.value} max={quest.max} />
                </div>
              );
            })}
          </Section>
        </aside>
      </div>

      <Dialog
        isOpen={playing !== null}
        onOpenChange={isOpen => {
          if (!isOpen) setPlaying(null);
        }}
        purpose="form"
        width={640}
        maxHeight="100dvh"
        padding={0}
        aria-label={playing === null ? 'Lesson' : STOPS[playing].title}
        xstyle={s.dialog}>
        {playing !== null && (
          <Lesson
            key={playing}
            stop={STOPS[playing]}
            xp={isPractice ? 5 : 20}
            hearts={hearts}
            gems={gems}
            onHeart={() => setHearts(n => Math.max(0, n - 1))}
            onRefill={() => {
              setHearts(5);
              setGems(n => n - 350);
            }}
            onFinish={finish}
            onClose={() => setPlaying(null)}
          />
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};