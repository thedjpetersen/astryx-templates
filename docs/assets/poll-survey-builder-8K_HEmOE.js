var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Poll & Survey Builder: write a survey while looking at the thing people will
 * actually answer.
 *
 * Frame: LayoutHeader (title, build / results, try it) | LayoutPanel start 316:
 * the path through the survey, with every jump drawn as a line | LayoutContent:
 * the question at full size | LayoutPanel end 324: how it behaves and where each
 * answer leads.
 *
 * The middle is never a mock-up. Building and trying it use the same component,
 * so a wording change, a new choice or a different color shows up at once. In
 * "Try it" the same jumps decide what comes next and the path lights up behind
 * you.
 *
 * Responsive contract:
 * - >=1180px: path | question | settings.
 * - 760-1179px: path | question; settings sit under the question.
 * - <760px: question strip on top, then the question, then its settings.
 *
 * Container policy: the question stage is the only filled surface.
 *
 * Color policy: tokens for chrome. The stage takes one of four survey colors,
 * each with a light and a dark version.
 *
 * Fixture policy: one fixed survey and fixed tallies. No clocks, randomness, or
 * network assets.
 */

import {useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, CheckIcon, PlayIcon, PlusIcon, Trash2Icon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'choice' | 'many' | 'scale' | 'stars' | 'text';

interface Jump {
  id: string;
  /** For choices: the option. For numbers: "0-6", "7-10". */
  when: string;
  to: string;
}

interface Question {
  id: string;
  kind: Kind;
  ask: string;
  hint: string;
  options: string[];
  isRequired: boolean;
  jumps: Jump[];
}

const END = 'end';

const START: Question[] = [
  {
    id: 'q1',
    kind: 'choice',
    ask: 'What brought you to the climbing wall?',
    hint: 'Pick the one that mattered most.',
    options: ['A friend dragged me', 'Wanted to get stronger', 'Rainy Sunday', 'I already climbed'],
    isRequired: true,
    jumps: [{id: 'j1', when: 'I already climbed', to: 'q3'}],
  },
  {
    id: 'q2',
    kind: 'stars',
    ask: 'How was your first class?',
    hint: 'The one with the ropes and the very patient instructor.',
    options: [],
    isRequired: true,
    jumps: [],
  },
  {
    id: 'q3',
    kind: 'scale',
    ask: 'How likely are you to still be climbing in six months?',
    hint: '0 is no chance. 10 is try and stop me.',
    options: [],
    isRequired: true,
    jumps: [{id: 'j2', when: '7-10', to: 'q5'}],
  },
  {
    id: 'q4',
    kind: 'text',
    ask: 'What nearly put you off?',
    hint: 'Be blunt. A person reads every one of these.',
    options: [],
    isRequired: false,
    jumps: [],
  },
  {
    id: 'q5',
    kind: 'many',
    ask: 'Which of these would you come for?',
    hint: 'Pick as many as you like.',
    options: ['Early mornings', 'Coaching for two', 'Kids on Saturday', 'Yoga after climbing', 'A better café'],
    isRequired: false,
    jumps: [],
  },
  {
    id: 'q6',
    kind: 'choice',
    ask: 'Can we write to you about your answers?',
    hint: 'One email from Jonas, who runs the place.',
    options: ['Yes, go ahead', 'No thanks'],
    isRequired: true,
    jumps: [{id: 'j3', when: 'No thanks', to: END}],
  },
  {
    id: 'q7',
    kind: 'text',
    ask: 'Where should Jonas write?',
    hint: 'Only used for this.',
    options: [],
    isRequired: true,
    jumps: [],
  },
];

const KINDS: {id: Kind; name: string}[] = [
  {id: 'choice', name: 'One choice'},
  {id: 'many', name: 'Several choices'},
  {id: 'scale', name: '0 to 10'},
  {id: 'stars', name: 'Stars'},
  {id: 'text', name: 'Written answer'},
];

const FRESH: Record<Kind, Pick<Question, 'ask' | 'options'>> = {
  choice: {ask: 'New question', options: ['First choice', 'Second choice']},
  many: {ask: 'New question', options: ['First choice', 'Second choice', 'Third choice']},
  scale: {ask: 'How likely are you to…', options: []},
  stars: {ask: 'How was it?', options: []},
  text: {ask: 'Tell us more', options: []},
};

const BANDS = ['0-6', '7-10', '0-3', '4-6', '9-10'];
const STAR_BANDS = ['1-2', '1-3', '4-5'];

type Paint = 'clay' | 'moss' | 'plum' | 'slate';
const PAINTS: {id: Paint; name: string; swatch: string}[] = [
  {id: 'clay', name: 'Clay', swatch: '#E0673F'},
  {id: 'moss', name: 'Moss', swatch: '#4E7F52'},
  {id: 'plum', name: 'Plum', swatch: '#84518F'},
  {id: 'slate', name: 'Slate', swatch: '#476A93'},
];

const PAINT_VARS: Record<Paint, CSSProperties> = {
  clay: {'--sv-bg': 'light-dark(#FBE6DA, #3A1F16)', '--sv-ink': 'light-dark(#48190A, #FFE3D6)', '--sv-key': 'light-dark(#B8431D, #FF9A73)', '--sv-on': 'light-dark(#FFFFFF, #35140A)'} as CSSProperties,
  moss: {'--sv-bg': 'light-dark(#E1EDDD, #1A2C1D)', '--sv-ink': 'light-dark(#152F1A, #DFF1DD)', '--sv-key': 'light-dark(#2F6B37, #8FD292)', '--sv-on': 'light-dark(#FFFFFF, #0E2411)'} as CSSProperties,
  plum: {'--sv-bg': 'light-dark(#F0E2F1, #2F1C33)', '--sv-ink': 'light-dark(#361440, #F5E1F7)', '--sv-key': 'light-dark(#7B3C8A, #DDA2EA)', '--sv-on': 'light-dark(#FFFFFF, #2B0F33)'} as CSSProperties,
  slate: {'--sv-bg': 'light-dark(#DFE8F2, #18263A)', '--sv-ink': 'light-dark(#11263F, #DDEAF9)', '--sv-key': 'light-dark(#2D5C94, #93BFF2)', '--sv-on': 'light-dark(#FFFFFF, #0D1F35)'} as CSSProperties,
};

const RESPONSES = 214;
/** Answers so far, by question. Counts line up with options or the number asked. */
const TALLIES: Record<string, {seen: number; counts: number[]; quotes?: string[]}> = {
  q1: {seen: 214, counts: [88, 61, 37, 28]},
  q2: {seen: 186, counts: [3, 8, 24, 67, 84]},
  q3: {seen: 212, counts: [2, 1, 4, 6, 9, 14, 17, 31, 48, 39, 41]},
  q4: {seen: 38, counts: [], quotes: ['The rental shoes. Dear god, the rental shoes.', 'Nobody told me which routes were for beginners.', 'It gets so loud after six that I could not hear my partner.']},
  q5: {seen: 171, counts: [92, 48, 31, 57, 103]},
  q6: {seen: 208, counts: [129, 79]},
  q7: {seen: 126, counts: [], quotes: []},
};

type Answer = string | number | string[];

// ============= LOGIC =============

function matches(when: string, answer: Answer | undefined): boolean {
  if (answer === undefined) return false;
  if (typeof answer === 'number') {
    const [low, high] = when.split('-').map(Number);
    return answer >= low && answer <= high;
  }
  return Array.isArray(answer) ? answer.includes(when) : answer === when;
}

/** Where this answer leads. A jump that points backwards or nowhere is skipped. */
function nextOf(list: Question[], id: string, answer: Answer | undefined): string {
  const at = list.findIndex(q => q.id === id);
  for (const jump of list[at].jumps) {
    if (!matches(jump.when, answer) || !isSound(list, id, jump)) continue;
    return jump.to;
  }
  return list[at + 1]?.id ?? END;
}

function isSound(list: Question[], from: string, jump: Jump): boolean {
  if (jump.to === END) return true;
  return list.findIndex(q => q.id === jump.to) > list.findIndex(q => q.id === from);
}

function whenWords(question: Question, when: string): string {
  if (question.kind === 'scale') return when.replace('-', ' to ');
  if (question.kind === 'stars') return \`\${when.replace('-', ' to ')} stars\`;
  return when;
}

function whenChoices(question: Question): string[] {
  if (question.kind === 'scale') return BANDS;
  if (question.kind === 'stars') return STAR_BANDS;
  return question.options;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1E1B18, #F4F1EC)',
  '--color-text-accent': 'light-dark(#1E1B18, #F4F1EC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1E1B18)',
  '--color-background-body': 'light-dark(#FFFFFF, #141312)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141312)',
  '--color-background-card': 'light-dark(#F5F3F0, #201E1C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #242220)',
  '--color-text-secondary': 'light-dark(#66605A, #ADA69E)',
  '--color-border': 'light-dark(#E5E1DB, #33302D)',
  '--sv-warn': 'light-dark(#A8450A, #FFB071)',
} as CSSProperties;

const MID = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const slide = stylex.keyframes({from: {opacity: 0, transform: 'translateY(18px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, gap: 12, rowGap: 10, minHeight: 34},
  brand: {display: 'flex', alignItems: 'center', gap: 11, minWidth: 0, flexGrow: 1, flexBasis: 0},
  brandName: {fontSize: 16, lineHeight: '21px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  views: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  headEnd: {display: 'flex', justifyContent: 'flex-end', flexGrow: {default: 1, [PHONE]: 0}, flexBasis: {default: 0, [PHONE]: 'auto'}},

  // ---- the path ----
  path: {position: 'relative', height: '100%', overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box', paddingBlockStart: 6, paddingBlockEnd: 20},
  pathIn: {position: 'relative', paddingInlineStart: 12, paddingInlineEnd: 50},
  wires: {position: 'absolute', insetInlineEnd: 0, top: 0, pointerEvents: 'none', overflow: 'visible'},
  row: {position: 'relative', borderRadius: 12, marginBlockEnd: 2},
  rowDrop: {boxShadow: '0 -2px 0 var(--sv-key)'},
  rowBtn: {
    display: 'grid',
    gridTemplateColumns: '26px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    width: '100%',
    minHeight: 56,
    paddingBlock: 8,
    paddingInlineStart: 10,
    paddingInlineEnd: 10,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--sv-bg)', ':hover': 'var(--sv-bg)'}, color: 'var(--sv-ink)'},
  rowSkipped: {opacity: 0.38},
  rowNum: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'var(--color-background-card)',
    fontSize: 13,
    fontWeight: 600,
  },
  rowNumOn: {backgroundColor: 'var(--sv-key)', color: 'var(--sv-on)'},
  rowAsk: {display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', fontSize: 14, lineHeight: '19px'},
  endRow: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, paddingInlineStart: 10, fontSize: 14, color: 'var(--color-text-secondary)'},
  endDot: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border)'},
  endOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  endDotOn: {backgroundColor: 'var(--sv-key)', borderColor: 'var(--sv-key)', color: 'var(--sv-on)'},
  add: {display: 'flex', flexWrap: 'wrap', gap: 6, paddingInlineStart: 14, paddingBlockStart: 10},

  strip: {display: 'flex', gap: 6, flexShrink: 0, overflowX: 'auto', paddingInline: 16, paddingBlock: 10, scrollbarWidth: 'none'},
  stripBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: 'var(--color-background-card)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  stripOn: {backgroundColor: 'var(--sv-key)', color: 'var(--sv-on)'},

  // ---- the question ----
  middle: {display: 'flex', flexDirection: 'column', height: '100%', overflowY: {default: 'hidden', [MID]: 'auto'}},
  stage: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 0,
    minHeight: {default: 0, [MID]: 500, [PHONE]: 470},
    marginBlockStart: {default: 4, [PHONE]: 0},
    marginBlockEnd: {default: 18, [MID]: 0},
    marginInline: {default: 6, [PHONE]: 12},
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'var(--sv-bg)',
    color: 'var(--sv-ink)',
    transitionProperty: 'background-color',
    transitionDuration: '0.25s',
  },
  meter: {height: 5, flexShrink: 0, backgroundColor: 'color-mix(in srgb, var(--sv-key) 18%, transparent)'},
  meterFill: {height: '100%', backgroundColor: 'var(--sv-key)', transitionProperty: 'width', transitionDuration: '0.35s'},
  sheet: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    flexGrow: 1,
    width: '100%',
    maxWidth: 620,
    marginInline: 'auto',
    boxSizing: 'border-box',
    overflowY: 'auto',
    paddingBlock: {default: 28, [PHONE]: 24},
    paddingInline: {default: 40, [PHONE]: 20},
  },
  sheetIn: {animationName: {default: slide, [REDUCED]: 'none'}, animationDuration: '0.32s', animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)', marginBlock: 'auto'},
  ask: {margin: 0, fontSize: {default: 34, [PHONE]: 26}, lineHeight: {default: '41px', [PHONE]: '32px'}, fontWeight: 600, letterSpacing: '-0.025em', textWrap: 'pretty'},
  hint: {margin: 0, marginBlockStart: 10, fontSize: 17, lineHeight: '25px', opacity: 0.78},
  edit: {
    display: 'block',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    paddingInline: 8,
    paddingBlock: 2,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 8,
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: {default: 'transparent', ':hover': 'color-mix(in srgb, var(--sv-key) 9%, transparent)', ':focus': 'color-mix(in srgb, var(--sv-key) 12%, transparent)'},
    color: 'inherit',
    fontFamily: 'inherit',
    outline: 'none',
    fieldSizing: 'content',
    '::placeholder': {color: 'var(--sv-ink)', opacity: 0.5},
  },
  answers: {marginBlockStart: 26},
  options: {display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 440},
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    width: '100%',
    minHeight: 46,
    boxSizing: 'border-box',
    paddingBlock: 9,
    paddingInlineStart: 11,
    paddingInlineEnd: 8,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'color-mix(in srgb, var(--sv-key) 45%, transparent)',
    borderRadius: 10,
    backgroundColor: {default: 'color-mix(in srgb, var(--sv-key) 6%, transparent)', ':hover': 'color-mix(in srgb, var(--sv-key) 15%, transparent)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '23px',
    textAlign: 'start',
    outline: {default: 'none', ':focus-visible': '2px solid var(--sv-key)'},
    outlineOffset: 2,
  },
  optionPress: {cursor: 'pointer'},
  optionOn: {borderColor: 'var(--sv-key)', backgroundColor: {default: 'color-mix(in srgb, var(--sv-key) 22%, transparent)', ':hover': 'color-mix(in srgb, var(--sv-key) 22%, transparent)'}},
  letter: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 25, height: 25, flexShrink: 0, borderRadius: 6, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'color-mix(in srgb, var(--sv-key) 45%, transparent)', fontSize: 13, fontWeight: 700},
  letterMany: {borderRadius: 13},
  letterOn: {backgroundColor: 'var(--sv-key)', borderColor: 'var(--sv-key)', color: 'var(--sv-on)'},
  optionWords: {flexGrow: 1, minWidth: 0},
  optionEdit: {width: 'auto', flexGrow: 1, minWidth: 0, marginInline: 0, fontSize: 17, lineHeight: '23px'},
  optionX: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: {default: 'transparent', ':hover': 'color-mix(in srgb, var(--sv-key) 20%, transparent)'},
    color: 'inherit',
    opacity: 0.7,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--sv-key)'},
  },
  optionAdd: {
    alignSelf: 'flex-start',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    minHeight: 36,
    paddingInline: 11,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover': 'color-mix(in srgb, var(--sv-key) 12%, transparent)'},
    color: 'var(--sv-key)',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--sv-key)'},
  },
  scale: {display: 'grid', gridTemplateColumns: {default: 'repeat(11, minmax(0, 1fr))', [PHONE]: 'repeat(6, minmax(0, 1fr))'}, gap: 6},
  scaleBtn: {justifyContent: 'center', height: 50, paddingInlineStart: 0, paddingInlineEnd: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  scaleOn: {backgroundColor: {default: 'var(--sv-key)', ':hover': 'var(--sv-key)'}, color: 'var(--sv-on)', borderColor: 'var(--sv-key)'},
  band: {display: {default: 'flex', [PHONE]: 'none'}, flexDirection: 'column', alignItems: 'center', gap: 5, marginBlockStart: 4, color: 'var(--sv-key)', fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  bandLine: {width: '100%', height: 8, boxSizing: 'border-box', borderWidth: 0, borderBottomWidth: 2, borderInlineStartWidth: 2, borderInlineEndWidth: 2, borderStyle: 'solid', borderColor: 'currentColor', borderEndStartRadius: 6, borderEndEndRadius: 6},
  leadTag: {display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0, paddingInlineEnd: 4, color: 'var(--sv-key)', fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  stars: {display: 'flex', gap: 6, marginInlineStart: -5},
  star: {
    display: 'inline-flex',
    padding: 5,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: 'var(--sv-key)',
    cursor: 'pointer',
    transform: {default: 'none', ':hover': 'scale(1.08)'},
    transitionProperty: 'transform',
    transitionDuration: '0.1s',
    outline: {default: 'none', ':focus-visible': '2px solid var(--sv-key)'},
  },
  written: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 9,
    paddingInline: 0,
    borderWidth: 0,
    borderBottomWidth: 2,
    borderBottomStyle: 'solid',
    borderBottomColor: {default: 'color-mix(in srgb, var(--sv-key) 45%, transparent)', ':focus': 'var(--sv-key)'},
    borderRadius: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 24, [PHONE]: 20},
    lineHeight: '32px',
    outline: 'none',
    '::placeholder': {color: 'var(--sv-key)', opacity: 0.65},
  },
  go: {display: 'flex', alignItems: 'center', gap: 14, marginBlockStart: 26, minHeight: 44},
  goBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingInline: 20,
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: 'var(--sv-key)',
    color: 'var(--sv-on)',
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 650,
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':hover': 0.9, ':disabled': 0.4},
    outline: {default: 'none', ':focus-visible': '2px solid var(--sv-ink)'},
    outlineOffset: 2,
  },
  leads: {fontSize: 15, lineHeight: '21px', opacity: 0.8},
  stageFoot: {display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, paddingInline: 14, paddingBlockEnd: 14},
  footBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minWidth: 40,
    height: 40,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'color-mix(in srgb, var(--sv-key) 14%, transparent)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.35},
    outline: {default: 'none', ':focus-visible': '2px solid var(--sv-key)'},
  },
  footGap: {marginInlineStart: 'auto'},

  // ---- settings ----
  settings: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [MID]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    alignContent: 'start',
    columnGap: 40,
    rowGap: 26,
    paddingBlockStart: {default: 8, [MID]: 24},
    paddingBlockEnd: 32,
    paddingInline: {default: 20, [PHONE]: 16},
  },
  setHead: {margin: 0, marginBlockEnd: 10, fontSize: 15, lineHeight: '21px', fontWeight: 600},
  setStack: {display: 'flex', flexDirection: 'column', gap: 16},
  jumpList: {display: 'flex', flexDirection: 'column', gap: 14, margin: 0, padding: 0, listStyle: 'none'},
  jump: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 32px', columnGap: 4, rowGap: 6, alignItems: 'center'},
  jumpTo: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', gap: 8, alignItems: 'center', color: 'var(--color-text-secondary)'},
  warn: {gridColumn: '1 / -1', fontSize: 13, lineHeight: '18px', color: 'var(--sv-warn)'},
  quiet: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  addJump: {marginBlockStart: 12, marginInlineStart: -8},
  swatches: {display: 'flex', gap: 10},
  swatch: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 18,
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // ---- results ----
  results: {height: '100%', overflowY: 'auto', gridColumn: '1 / -1'},
  resultsIn: {maxWidth: 760, marginInline: 'auto', boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: {default: 28, [PHONE]: 16}, paddingBlockEnd: 72},
  big: {margin: 0, fontSize: {default: 30, [PHONE]: 24}, lineHeight: {default: '38px', [PHONE]: '31px'}, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  result: {marginBlockStart: 40},
  resultAsk: {display: 'flex', alignItems: 'baseline', gap: 16, margin: 0, marginBlockEnd: 14, fontSize: 18, lineHeight: '25px', fontWeight: 600},
  resultSeen: {marginInlineStart: 'auto', flexShrink: 0, fontSize: 14, fontWeight: 400, color: 'var(--color-text-secondary)'},
  barRow: {display: 'grid', gridTemplateColumns: {default: '200px minmax(0, 1fr) 40px', [PHONE]: 'minmax(0, 1fr) 40px'}, columnGap: 14, rowGap: 4, alignItems: 'center', fontSize: 15, lineHeight: '20px', marginBlockEnd: {default: 8, [PHONE]: 12}},
  barTrack: {height: 22, borderRadius: 6, backgroundColor: 'var(--color-background-card)', overflow: 'hidden', gridRow: {default: 'auto', [PHONE]: 2}, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  barFill: {display: 'block', height: '100%', borderRadius: 6, backgroundColor: 'var(--sv-key)'},
  barFillSoft: {opacity: 0.42},
  barNum: {textAlign: 'end'},
  columns: {display: 'flex', alignItems: 'flex-end', gap: 5, height: 150},
  column: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 6, flexGrow: 1, flexBasis: 0, height: '100%', fontSize: 13, color: 'var(--color-text-secondary)'},
  columnFill: {width: '100%', borderRadius: 5, backgroundColor: 'var(--sv-key)'},
  quotes: {display: 'flex', flexDirection: 'column', gap: 12, margin: 0, padding: 0, listStyle: 'none', fontSize: 17, lineHeight: '25px'},
  quote: {paddingInlineStart: 16, borderInlineStartWidth: 3, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--sv-key)'},
  center: {display: 'flex', alignItems: 'center', justifyContent: 'center', flexGrow: 1},
});

// ============= GLYPHS =============

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="30" height="30" rx="8" fill="var(--sv-key)" />
      <path d="M9 7.5v15M9 11.5c0 5 11 2 11 7.5" fill="none" stroke="var(--sv-on)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="9" cy="8" r="2.5" fill="var(--sv-on)" />
      <circle cx="9" cy="22" r="2.5" fill="var(--sv-on)" />
      <circle cx="20" cy="20" r="2.5" fill="var(--sv-on)" />
    </svg>
  );
}

function StarShape({isOn}: {isOn: boolean}) {
  return (
    <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8Z"
        fill={isOn ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const LETTERS = 'ABCDEFGHIJ';

// ============= THE QUESTION ITSELF =============

interface StageProps {
  question: Question;
  isTrying: boolean;
  answer: Answer | undefined;
  onAnswer: (answer: Answer) => void;
  onEdit: (change: Partial<Question>) => void;
  onRenameOption: (index: number, text: string) => void;
  onNext: () => void;
  leads: string;
  /** Short name of where each sound jump goes: "5" or "the end". */
  jumpNames: Record<string, string>;
}

function StageQuestion({question, isTrying, answer, onAnswer, onEdit, onRenameOption, onNext, leads, jumpNames}: StageProps) {
  const {kind} = question;
  const isMany = kind === 'many';
  const picked = Array.isArray(answer) ? answer : [];
  const hasAnswer = Array.isArray(answer) ? answer.length > 0 : typeof answer === 'string' ? answer.trim() !== '' : answer !== undefined;
  const canGo = !question.isRequired || hasAnswer;

  let body: ReactNode = null;
  if (kind === 'choice' || kind === 'many') {
    body = (
      <div {...stylex.props(s.options)} role="group" aria-label={question.ask}>
        {question.options.map((option, index) => {
          const isOn = isMany ? picked.includes(option) : answer === option;
          const letter = (
            <span {...stylex.props(s.letter, isMany && s.letterMany, isOn && s.letterOn)}>
              {isOn ? <Icon icon={CheckIcon} size="xsm" color="inherit" /> : LETTERS[index]}
            </span>
          );
          return isTrying ? (
            <button
              key={index}
              type="button"
              aria-pressed={isOn}
              onClick={() => onAnswer(isMany ? (isOn ? picked.filter(other => other !== option) : [...picked, option]) : option)}
              {...stylex.props(s.option, s.optionPress, isOn && s.optionOn)}>
              {letter}
              <span {...stylex.props(s.optionWords)}>{option}</span>
            </button>
          ) : (
            <div key={index} {...stylex.props(s.option)}>
              {letter}
              <input value={option} aria-label={\`Choice \${LETTERS[index]}\`} onChange={event => onRenameOption(index, event.target.value)} {...stylex.props(s.edit, s.optionEdit)} />
              {question.jumps.map(jump =>
                jump.when === option && jumpNames[jump.id] ? (
                  <span key={jump.id} {...stylex.props(s.leadTag)}>
                    <Icon icon={ArrowRightIcon} size="xsm" color="inherit" />
                    {jumpNames[jump.id]}
                  </span>
                ) : null,
              )}
              {question.options.length > 2 && (
                <button type="button" aria-label={\`Remove \${option}\`} onClick={() => onEdit({options: question.options.filter((_, at) => at !== index), jumps: question.jumps.filter(jump => jump.when !== option)})} {...stylex.props(s.optionX)}>
                  <Icon icon={XIcon} size="sm" color="inherit" />
                </button>
              )}
            </div>
          );
        })}
        {!isTrying && question.options.length < 8 && (
          <button type="button" onClick={() => onEdit({options: [...question.options, \`Choice \${LETTERS[question.options.length]}\`]})} {...stylex.props(s.optionAdd)}>
            <Icon icon={PlusIcon} size="sm" color="inherit" />
            Add a choice
          </button>
        )}
      </div>
    );
  } else if (kind === 'scale') {
    body = (
      <div {...stylex.props(s.scale)} role="group" aria-label={question.ask}>
        {Array.from({length: 11}, (_, n) => (
          <button key={n} type="button" aria-pressed={answer === n} onClick={() => onAnswer(n)} {...stylex.props(s.option, s.optionPress, s.scaleBtn, answer === n && s.scaleOn)}>
            {n}
          </button>
        ))}
        {!isTrying &&
          question.jumps.map(jump => {
            const [low, high] = jump.when.split('-').map(Number);
            return jumpNames[jump.id] ? (
              <div key={jump.id} {...stylex.props(s.band)} style={{gridColumn: \`\${low + 1} / \${high + 2}\`}}>
                <span {...stylex.props(s.bandLine)} />
                {jumpNames[jump.id] === 'the end' ? 'Ends here' : \`Skips to \${jumpNames[jump.id]}\`}
              </div>
            ) : null;
          })}
      </div>
    );
  } else if (kind === 'stars') {
    body = (
      <div {...stylex.props(s.stars)} role="group" aria-label={question.ask}>
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} type="button" aria-label={\`\${n} of 5 stars\`} aria-pressed={answer === n} onClick={() => onAnswer(n)} {...stylex.props(s.star)}>
            <StarShape isOn={typeof answer === 'number' && n <= answer} />
          </button>
        ))}
      </div>
    );
  } else {
    body = (
      <input
        value={typeof answer === 'string' ? answer : ''}
        aria-label={question.ask}
        placeholder="Type your answer"
        onChange={event => onAnswer(event.target.value)}
        onKeyDown={event => event.key === 'Enter' && isTrying && canGo && onNext()}
        {...stylex.props(s.written)}
      />
    );
  }

  return (
    <div {...stylex.props(s.sheet)}>
      <div key={\`\${question.id}-\${isTrying}\`} {...stylex.props(s.sheetIn)}>
        {isTrying ? (
          <>
            <h2 {...stylex.props(s.ask)}>{question.ask}</h2>
            {question.hint && <p {...stylex.props(s.hint)}>{question.hint}</p>}
          </>
        ) : (
          <>
            <textarea rows={1} value={question.ask} aria-label="Question" placeholder="Your question" onChange={event => onEdit({ask: event.target.value.replace(/\\n/g, ' ')})} {...stylex.props(s.ask, s.edit)} />
            <textarea rows={1} value={question.hint} aria-label="Description" placeholder="Add a description" onChange={event => onEdit({hint: event.target.value.replace(/\\n/g, ' ')})} {...stylex.props(s.hint, s.edit)} />
          </>
        )}
        <div {...stylex.props(s.answers)}>{body}</div>
        {/* Kept while building too, so the question does not jump when you try it. */}
        <div {...stylex.props(s.go)}>
          {isTrying ? (
            <button type="button" disabled={!canGo} onClick={onNext} {...stylex.props(s.goBtn)}>
              {hasAnswer || question.isRequired ? 'OK' : 'Skip'}
            </button>
          ) : null}
          {hasAnswer && isTrying && <span {...stylex.props(s.leads)}>{leads}</span>}
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

interface Wire {
  id: string;
  from: number;
  to: number;
  lane: number;
  isBroken: boolean;
  isOn: boolean;
}

export default function PollSurveyBuilder() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isMid = useMediaQuery('(max-width: 1179px)');
  const [questions, setQuestions] = useState(START);
  const [currentId, setCurrentId] = useState('q3');
  const [paint, setPaint] = useState<Paint>('clay');
  const [view, setView] = useState<'build' | 'results'>('build');
  const [trail, setTrail] = useState<string[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{question: Question; at: number; list: Question[]} | null>(null);
  const [middles, setMiddles] = useState<Record<string, number>>({});
  const serial = useRef(10);
  const rows = useRef(new Map<string, HTMLElement>());

  const isTrying = trail !== null;
  const stageId = trail ? trail[trail.length - 1] : currentId;
  const isDone = stageId === END;
  const current = questions.find(q => q.id === stageId) ?? questions[0];
  const at = questions.findIndex(q => q.id === current?.id);

  const numberOf = (id: string) => questions.findIndex(q => q.id === id) + 1;
  const nameOf = (id: string) => (id === END ? 'the end' : \`question \${numberOf(id)}\`);

  const editQuestion = (id: string, change: Partial<Question>) => setQuestions(list => list.map(q => (q.id === id ? {...q, ...change} : q)));

  const renameOption = (index: number, text: string) => {
    const old = current.options[index];
    editQuestion(current.id, {
      options: current.options.map((option, i) => (i === index ? text : option)),
      jumps: current.jumps.map(jump => (jump.when === old ? {...jump, when: text} : jump)),
    });
  };

  const setAnswer = (answer: Answer) => setAnswers(map => ({...map, [current.id]: answer}));

  const add = (kind: Kind) => {
    serial.current += 1;
    const id = \`q\${serial.current}\`;
    const question: Question = {id, kind, hint: '', isRequired: false, jumps: [], ...FRESH[kind]};
    setQuestions(list => {
      const index = list.findIndex(q => q.id === currentId);
      return [...list.slice(0, index + 1), question, ...list.slice(index + 1)];
    });
    setCurrentId(id);
  };

  const move = (id: string, to: number) => {
    setQuestions(list => {
      const from = list.findIndex(q => q.id === id);
      if (to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      const [picked] = next.splice(from, 1);
      next.splice(to, 0, picked);
      return next;
    });
  };

  const remove = (id: string) => {
    const index = questions.findIndex(q => q.id === id);
    const rest = questions.filter(q => q.id !== id).map(q => ({...q, jumps: q.jumps.filter(jump => jump.to !== id)}));
    setRemoved({question: questions[index], at: index, list: questions});
    setQuestions(rest);
    if (rest.length > 0) setCurrentId(rest[Math.min(index, rest.length - 1)].id);
  };

  const putBack = () => {
    if (!removed) return;
    setQuestions(removed.list);
    setCurrentId(removed.question.id);
    setRemoved(null);
  };

  const addJump = () => {
    serial.current += 1;
    const used = current.jumps.map(jump => jump.when);
    const when = whenChoices(current).find(choice => !used.includes(choice)) ?? whenChoices(current)[0];
    editQuestion(current.id, {jumps: [...current.jumps, {id: \`j\${serial.current}\`, when, to: questions[at + 2]?.id ?? END}]});
  };

  const startTry = () => {
    setView('build');
    setAnswers({});
    setTrail([questions[0].id]);
  };
  const stopTry = () => {
    if (trail) setCurrentId([...trail].reverse().find(id => id !== END) ?? currentId);
    setTrail(null);
  };
  const goNext = () => setTrail(list => (list ? [...list, nextOf(questions, current.id, answers[current.id])] : list));
  const goBack = () => setTrail(list => (list && list.length > 1 ? list.slice(0, -1) : list));

  useEffect(() => {
    if (!isTrying) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stopTry();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The lines need to know where each row ended up.
  useLayoutEffect(() => {
    const lay = () => {
      const next: Record<string, number> = {};
      for (const [id, el] of rows.current) next[id] = el.offsetTop + el.offsetHeight / 2;
      setMiddles(prev => (Object.keys(next).length === Object.keys(prev).length && Object.keys(next).every(id => prev[id] === next[id]) ? prev : next));
    };
    lay();
    const watcher = new ResizeObserver(lay);
    for (const el of rows.current.values()) watcher.observe(el);
    return () => watcher.disconnect();
  }, [questions, isPhone, view]);

  const wires = useMemo<Wire[]>(() => {
    const spans: Wire[] = [];
    for (const question of questions) {
      for (const jump of question.jumps) {
        const from = middles[question.id];
        const to = middles[jump.to];
        if (from === undefined || to === undefined) continue;
        const wire: Wire = {id: jump.id, from, to, lane: 0, isBroken: !isSound(questions, question.id, jump), isOn: question.id === stageId};
        const low = Math.min(from, to);
        const high = Math.max(from, to);
        while (spans.some(other => other.lane === wire.lane && Math.min(other.from, other.to) < high && Math.max(other.from, other.to) > low)) wire.lane += 1;
        spans.push(wire);
      }
    }
    return spans;
  }, [middles, questions, stageId]);

  const answer = current ? answers[current.id] : undefined;
  const target = current ? nextOf(questions, current.id, answer) : END;
  const isJump = current ? target !== (questions[at + 1]?.id ?? END) : false;
  const leads = target === END ? 'then the survey ends' : isJump ? \`then skips to \${numberOf(target)}\` : \`then goes to \${numberOf(target)}\`;
  const jumpNames = Object.fromEntries((current?.jumps ?? []).filter(jump => isSound(questions, current.id, jump)).map(jump => [jump.id, jump.to === END ? 'the end' : String(numberOf(jump.to))]));
  const progress = isDone ? 100 : isTrying ? (at / questions.length) * 100 : ((at + 1) / questions.length) * 100;

  const path = (
    <div {...stylex.props(s.path)}>
      <div {...stylex.props(s.pathIn)}>
        {questions.map((question, index) => {
          const isOn = question.id === stageId;
          const isSkipped = isTrying && !trail.includes(question.id) && (isDone || index < at);
          return (
            <div
              key={question.id}
              ref={el => {
                if (el) rows.current.set(question.id, el);
                else rows.current.delete(question.id);
              }}
              draggable={!isTrying}
              onDragStart={event => {
                event.dataTransfer.effectAllowed = 'move';
                setDragId(question.id);
              }}
              onDragOver={event => {
                event.preventDefault();
                setOverId(question.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
              onDrop={() => {
                if (dragId) move(dragId, index);
                setDragId(null);
                setOverId(null);
              }}
              {...stylex.props(s.row, dragId !== null && overId === question.id && dragId !== question.id && s.rowDrop)}>
              <button
                type="button"
                aria-current={isOn ? 'true' : undefined}
                onClick={() => {
                  setTrail(null);
                  setCurrentId(question.id);
                }}
                {...stylex.props(s.rowBtn, isOn && s.rowOn, isSkipped && s.rowSkipped)}>
                <span {...stylex.props(s.rowNum, isOn && s.rowNumOn)}>{index + 1}</span>
                <span {...stylex.props(s.rowAsk)}>{question.ask || 'Untitled question'}</span>
              </button>
            </div>
          );
        })}
        <div
          ref={el => {
            if (el) rows.current.set(END, el);
            else rows.current.delete(END);
          }}
          {...stylex.props(s.endRow, isDone && s.endOn)}>
          <span {...stylex.props(s.endDot, isDone && s.endDotOn)}>
            <Icon icon={CheckIcon} size="xsm" color="inherit" />
          </span>
          Thank you
        </div>
        <svg width="50" height="100%" aria-hidden="true" {...stylex.props(s.wires)}>
          {wires.map(wire => {
            const x = 14 + wire.lane * 11;
            const dir = wire.to > wire.from ? 1 : -1;
            const start = wire.from + 5 * dir;
            const stop = wire.to - 5 * dir;
            const ink = wire.isBroken ? 'var(--sv-warn)' : wire.isOn ? 'var(--sv-key)' : 'var(--color-text-secondary)';
            return (
              <g key={wire.id} fill="none" stroke={ink} strokeWidth={wire.isOn ? 2.2 : 1.5} strokeLinecap="round" strokeDasharray={wire.isBroken ? '3 4' : undefined} opacity={wire.isOn || wire.isBroken ? 1 : 0.6}>
                <path d={\`M2 \${start} H\${x - 6} Q\${x} \${start} \${x} \${start + 6 * dir} V\${stop - 6 * dir} Q\${x} \${stop} \${x - 6} \${stop} H5\`} />
                <path d={\`M8 \${stop - 4} L3 \${stop} L8 \${stop + 4}\`} strokeDasharray="none" />
              </g>
            );
          })}
        </svg>
      </div>
      {!isTrying && (
        <div {...stylex.props(s.add)}>
          <DropdownMenu button={{label: 'Add a question', variant: 'ghost', icon: <Icon icon={PlusIcon} size="sm" />}} hasChevron={false} items={KINDS.map(kind => ({label: kind.name, onClick: () => add(kind.id)}))} />
          {removed && <Button label="Put it back" variant="secondary" onClick={putBack} />}
        </div>
      )}
    </div>
  );

  const settings = current && (
    <div {...stylex.props(s.settings)}>
      <section>
        <h2 {...stylex.props(s.setHead)}>Question {at + 1}</h2>
        <div {...stylex.props(s.setStack)}>
          <Selector
            label="Kind of answer"
            isLabelHidden
            width="100%"
            value={current.kind}
            options={KINDS.map(kind => ({value: kind.id, label: kind.name}))}
            onChange={value => {
              const kind = value as Kind;
              const keeps = (kind === 'choice' || kind === 'many') && current.options.length > 0;
              editQuestion(current.id, {kind, options: keeps ? current.options : FRESH[kind].options, jumps: keeps ? current.jumps : []});
              setAnswers(({[current.id]: _gone, ...rest}) => rest);
            }}
          />
          <Switch label="Needs an answer" labelPosition="start" labelSpacing="spread" width="100%" value={current.isRequired} onChange={value => editQuestion(current.id, {isRequired: value})} />
        </div>
      </section>

      {current.kind !== 'text' && (
        <section>
          <h2 {...stylex.props(s.setHead)}>Skip ahead</h2>
          {current.jumps.length === 0 ? (
            <p {...stylex.props(s.quiet)}>Every answer goes to {nameOf(questions[at + 1]?.id ?? END)}.</p>
          ) : (
            <ul {...stylex.props(s.jumpList)}>
              {current.jumps.map(jump => {
                const isOk = isSound(questions, current.id, jump);
                const change = (part: Partial<Jump>) => editQuestion(current.id, {jumps: current.jumps.map(other => (other.id === jump.id ? {...other, ...part} : other))});
                return (
                  <li key={jump.id} {...stylex.props(s.jump)}>
                    <Selector label="If the answer is" isLabelHidden width="100%" value={jump.when} options={whenChoices(current).map(choice => ({value: choice, label: whenWords(current, choice)}))} onChange={value => change({when: value})} />
                    <IconButton label="Remove this jump" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => editQuestion(current.id, {jumps: current.jumps.filter(other => other.id !== jump.id)})} />
                    <div {...stylex.props(s.jumpTo)}>
                      <Icon icon={ArrowRightIcon} size="sm" color="inherit" />
                      <Selector
                        label="Go to"
                        isLabelHidden
                        width="100%"
                        value={jump.to}
                        options={[...questions.filter(q => q.id !== current.id).map(q => ({value: q.id, label: \`\${numberOf(q.id)}. \${q.ask}\`})), {value: END, label: 'Thank you'}]}
                        onChange={value => change({to: value})}
                      />
                    </div>
                    {!isOk && <span {...stylex.props(s.warn)}>Points backwards, so it is ignored. Pick a later question.</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <div {...stylex.props(s.addJump)}>
            <Button label="Add a jump" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={addJump} />
          </div>
        </section>
      )}

      <section>
        <h2 {...stylex.props(s.setHead)}>Survey color</h2>
        <div {...stylex.props(s.swatches)}>
          {PAINTS.map(option => (
            <button key={option.id} type="button" aria-label={option.name} aria-pressed={paint === option.id} onClick={() => setPaint(option.id)} {...stylex.props(s.swatch)} style={{backgroundColor: option.swatch}}>
              {paint === option.id && <Icon icon={CheckIcon} size="sm" color="inherit" />}
            </button>
          ))}
        </div>
      </section>
    </div>
  );

  const stage = (
    <section {...stylex.props(s.stage)} aria-label={isTrying ? 'Trying the survey' : 'Question'}>
      <div {...stylex.props(s.meter)}>
        <div {...stylex.props(s.meterFill)} style={{width: \`\${progress}%\`}} />
      </div>
      {isDone ? (
        <div {...stylex.props(s.sheet)}>
          <div {...stylex.props(s.sheetIn)}>
            <h2 {...stylex.props(s.ask)}>Thank you. See you on the wall.</h2>
            <p {...stylex.props(s.hint)}>
              You saw {trail ? trail.length - 1 : 0} of {questions.length} questions.
            </p>
            <div {...stylex.props(s.go)}>
              <button type="button" onClick={startTry} {...stylex.props(s.goBtn)}>
                Try another path
              </button>
            </div>
          </div>
        </div>
      ) : (
        <StageQuestion question={current} isTrying={isTrying} answer={answer} onAnswer={setAnswer} onEdit={change => editQuestion(current.id, change)} onRenameOption={renameOption} onNext={goNext} leads={leads} jumpNames={jumpNames} />
      )}
      <div {...stylex.props(s.stageFoot)}>
        {isTrying ? (
          <button type="button" disabled={trail.length < 2} onClick={goBack} {...stylex.props(s.footBtn)}>
            <Icon icon={ArrowLeftIcon} size="sm" color="inherit" />
            Back
          </button>
        ) : (
          <>
            <button type="button" aria-label="Move earlier" disabled={at === 0} onClick={() => move(current.id, at - 1)} {...stylex.props(s.footBtn)}>
              <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
            </button>
            <button type="button" aria-label="Move later" disabled={at === questions.length - 1} onClick={() => move(current.id, at + 1)} {...stylex.props(s.footBtn)}>
              <Icon icon={ArrowDownIcon} size="sm" color="inherit" />
            </button>
            <button type="button" aria-label="Delete question" onClick={() => remove(current.id)} {...stylex.props(s.footBtn, s.footGap)}>
              <Icon icon={Trash2Icon} size="sm" color="inherit" />
            </button>
          </>
        )}
      </div>
    </section>
  );

  const results = (
    <div {...stylex.props(s.results)}>
      <div {...stylex.props(s.resultsIn)}>
        <h2 {...stylex.props(s.big)}>{RESPONSES} people answered.{questions.some(q => q.id === 'q3') && ' Three in four expect to still be climbing in six months.'}</h2>
        {questions.map(question => {
          const tally = TALLIES[question.id];
          if (!tally) return null;
          const top = Math.max(1, ...tally.counts);
          const isColumns = question.kind === 'scale' || question.kind === 'stars';
          return (
            <section key={question.id} {...stylex.props(s.result)}>
              <h3 {...stylex.props(s.resultAsk)}>
                {question.ask}
                <span {...stylex.props(s.resultSeen)}>{tally.seen} answers</span>
              </h3>
              {tally.quotes && tally.quotes.length > 0 && (
                <ul {...stylex.props(s.quotes)}>
                  {tally.quotes.map(quote => (
                    <li key={quote} {...stylex.props(s.quote)}>
                      {quote}
                    </li>
                  ))}
                </ul>
              )}
              {tally.quotes?.length === 0 && <p {...stylex.props(s.quiet)}>Email addresses are only shown to Jonas.</p>}
              {isColumns ? (
                <div {...stylex.props(s.columns)}>
                  {tally.counts.map((count, index) => (
                    <div key={index} {...stylex.props(s.column)}>
                      {count}
                      <div {...stylex.props(s.columnFill, count < top * 0.5 && s.barFillSoft)} style={{height: \`\${(count / top) * 68}%\`}} />
                      {question.kind === 'stars' ? index + 1 : index}
                    </div>
                  ))}
                </div>
              ) : (
                question.options.slice(0, tally.counts.length).map((option, index) => (
                  <div key={index} {...stylex.props(s.barRow)}>
                    <span>{option}</span>
                    <span {...stylex.props(s.barTrack)}>
                      <span {...stylex.props(s.barFill, tally.counts[index] !== top && s.barFillSoft)} style={{width: \`\${(tally.counts[index] / tally.seen) * 100}%\`}} />
                    </span>
                    <span {...stylex.props(s.barNum)}>{tally.counts[index]}</span>
                  </div>
                ))
              )}
            </section>
          );
        })}
      </div>
    </div>
  );

  const isEmpty = questions.length === 0;

  return (
    <div {...stylex.props(s.page)} style={{...PALETTE, ...PAINT_VARS[paint]}}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  First month at the wall
                </Heading>
              </div>
              {!isTrying && (
                <div {...stylex.props(s.views)}>
                  <SegmentedControl label="View" value={view} onChange={value => setView(value as 'build' | 'results')} layout={isPhone ? 'fill' : 'hug'}>
                    <SegmentedControlItem value="build" label="Build" />
                    <SegmentedControlItem value="results" label="Results" />
                  </SegmentedControl>
                </div>
              )}
              <div {...stylex.props(s.headEnd)}>
                {isTrying ? (
                  <Button label="Back to editing" variant="secondary" onClick={stopTry} />
                ) : (
                  <Button label="Try it" variant="primary" isDisabled={isEmpty} icon={<Icon icon={PlayIcon} size="sm" />} onClick={startTry} />
                )}
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          view === 'build' && !isPhone && !isEmpty ? (
            <LayoutPanel width={316} padding={0} isScrollable={false} label="Questions">
              {path}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            {view === 'results' ? (
              results
            ) : isEmpty ? (
              <div {...stylex.props(s.middle)}>
                <div {...stylex.props(s.center)}>
                  <EmptyState title="Ask something" description="Start with one question. You can change its kind later." actions={
                      <>
                        <DropdownMenu button={{label: 'Add a question', variant: 'primary'}} items={KINDS.map(kind => ({label: kind.name, onClick: () => add(kind.id)}))} />
                        {removed && <Button label="Put it back" variant="secondary" onClick={putBack} />}
                      </>
                    } />
                </div>
              </div>
            ) : (
              <div {...stylex.props(s.middle)}>
                {isPhone && (
                  <div {...stylex.props(s.strip)}>
                    {questions.map((question, index) => (
                      <button
                        key={question.id}
                        type="button"
                        aria-label={\`Question \${index + 1}\`}
                        aria-current={question.id === stageId ? 'true' : undefined}
                        onClick={() => {
                          setTrail(null);
                          setCurrentId(question.id);
                        }}
                        {...stylex.props(s.stripBtn, question.id === stageId && s.stripOn, isTrying && index < at && !trail.includes(question.id) && s.rowSkipped)}>
                        {index + 1}
                      </button>
                    ))}
                    {!isTrying && <MoreMenu label="Add a question" size="lg" icon={<Icon icon={PlusIcon} size="sm" />} items={KINDS.map(kind => ({label: kind.name, onClick: () => add(kind.id)}))} />}
                  </div>
                )}
                {stage}
                {isMid && !isTrying && settings}
              </div>
            )}
          </LayoutContent>
        }
        end={
          view === 'build' && !isMid && !isEmpty && !isTrying ? (
            <LayoutPanel width={324} padding={0} label="Question settings">
              {settings}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};