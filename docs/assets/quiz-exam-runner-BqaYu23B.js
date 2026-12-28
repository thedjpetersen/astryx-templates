var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Quiz & Exam Runner: a 20-question practice test for the private pilot
 * written exam, on a clock, with the questions drawn where a drawing helps.
 *
 * Frame: LayoutHeader (test, clock, finish) | LayoutContent: the question in a
 * reading column and a 304 column with the question grid and, once there is
 * something to score, the result for each subject.
 *
 * One map of answers drives the grid, the counts, the score and the review.
 * Finishing does not open a new page: the same questions stay in place and gain
 * the right answer and the reason. "Check as I go" does the same thing one
 * question at a time.
 *
 * Responsive contract:
 * - >=1000px: question | grid.
 * - <1000px: the grid becomes a strip of numbers above the question.
 * - <=640px: Back and Next dock at the bottom of the screen.
 *
 * Container policy: answers are the only boxes. Drawings have their own ground.
 *
 * Color policy: tokens for chrome, green and red for right and wrong. Chart
 * magenta marks the test and the question you are on.
 *
 * Fixture policy: fixed questions, and a test already nine answers in. The
 * clock counts down from a fixed time. No randomness or network assets.
 */

import {useCallback, useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {ArrowLeftIcon, ArrowRightIcon, CheckIcon, FlagIcon, XIcon} from 'lucide-react';

// ============= QUESTIONS =============

type Subject = 'Airport' | 'Rules' | 'Airspace' | 'Weather' | 'The airplane' | 'Planning';
type FigureId = 'papi' | 'tower' | 'converge' | 'runway' | 'bank' | 'wing' | 'compass' | 'report';

interface Question {
  subject: Subject;
  ask: string;
  figure?: FigureId;
  why: string;
  /** Choices, and which of them are right. Left out when the answer is a number. */
  choices?: string[];
  right?: number[];
  number?: {value: number; unit: string};
}

const QUESTIONS: Question[] = [
  {
    subject: 'Airport',
    ask: 'You see these four lights beside the runway. Where are you?',
    figure: 'papi',
    choices: ['Too high', 'A little high', 'On the right path', 'Too low'],
    right: [2],
    why: 'Two white and two red means you are on the path. More white is too high. More red is too low.',
  },
  {
    subject: 'Airport',
    ask: 'Your radio is dead and the tower shines a steady green light at you. What does it mean?',
    figure: 'tower',
    choices: ['You are cleared to land', 'Come back for landing', 'Give way and keep circling', 'The airport is unsafe'],
    right: [0],
    why: 'In the air, steady green clears you to land. Flashing green means come back for landing, and steady red means give way and keep circling.',
  },
  {
    subject: 'Rules',
    ask: 'You are plane A. You and plane B are at the same height and getting closer. Who gives way?',
    figure: 'converge',
    choices: ['You do', 'Plane B does', 'The slower plane', 'Both turn left'],
    right: [0],
    why: 'When two planes of the same kind converge, the one on the right has the right of way. B is on your right.',
  },
  {
    subject: 'Airport',
    ask: 'You line up on this runway. What heading should your compass show?',
    figure: 'runway',
    number: {value: 270, unit: 'degrees'},
    why: 'A runway number is its magnetic heading with the last zero left off, so 27 is 270 degrees.',
  },
  {
    subject: 'Weather',
    ask: 'Which of these make the density altitude higher?',
    choices: ['Hotter air', 'More humid air', 'Lower air pressure', 'A stronger headwind'],
    right: [0, 1, 2],
    why: 'Hot, humid, low-pressure air is thin, and the plane performs as if it were higher. Wind changes your takeoff roll but not the density of the air.',
  },
  {
    subject: 'The airplane',
    ask: 'You hold your height in a turn with 60 degrees of bank. How much load do the wings carry?',
    figure: 'bank',
    choices: ['The same as in level flight', 'One and a half times as much', 'Twice as much', 'Three times as much'],
    right: [2],
    why: 'Only part of the lift points up when you bank. At 60 degrees that part is half, so the wings must make twice the lift.',
  },
  {
    subject: 'The airplane',
    ask: 'When does a wing stall?',
    figure: 'wing',
    choices: ['Whenever you go slower than the stall speed', 'When it meets the air at too steep an angle', 'When the engine stops', 'Only in a climb'],
    right: [1],
    why: 'Past the critical angle of attack the air no longer follows the top of the wing. That can happen at any speed.',
  },
  {
    subject: 'Planning',
    ask: 'You have 36 gallons you can use and burn 8 gallons an hour. How long can you fly and still land with 30 minutes of fuel left?',
    number: {value: 4, unit: 'hours'},
    why: '36 divided by 8 is 4.5 hours. Take off the half hour you want to keep, and 4 hours are left.',
  },
  {
    subject: 'Planning',
    ask: 'How much spare fuel must you plan for on a daytime flight under visual rules?',
    choices: ['20 minutes', '30 minutes', '45 minutes', '1 hour'],
    right: [1],
    why: 'By day it is enough to reach your first landing and fly for 30 more minutes. At night it is 45.',
  },
  {
    subject: 'Airspace',
    ask: 'You follow this magnetic course, more than 3,000 feet above the ground. Which height is right?',
    figure: 'compass',
    choices: ['4,000 feet', '4,500 feet', '5,000 feet', '5,500 feet'],
    right: [3],
    why: 'From 0 to 179 degrees, fly at odd thousands plus 500. From 180 to 359, use even thousands plus 500.',
  },
  {
    subject: 'Weather',
    ask: 'How high above the ground is the bottom of the cloud?',
    figure: 'report',
    number: {value: 800, unit: 'feet'},
    why: 'OVC008 is a solid layer at 008, counted in hundreds of feet. That is 800 feet.',
  },
  {
    subject: 'Weather',
    ask: 'On which night is fog most likely by morning?',
    choices: ['Clear, calm and damp', 'Cloudy and windy', 'Clear, dry and windy', 'Warm with thunderstorms'],
    right: [0],
    why: 'With no cloud the ground loses its heat, and with no wind the damp air above it sits still and cools until it turns to fog.',
  },
  {
    subject: 'Rules',
    ask: 'Which papers must be in the plane when you fly?',
    choices: ['Airworthiness certificate', 'Registration', 'Operating limits', 'Maintenance logbooks'],
    right: [0, 1, 2],
    why: 'The first three must be on board. The logbooks can stay on the ground, but you must be able to show them.',
  },
  {
    subject: 'Airspace',
    ask: 'Both your radios fail. Which code do you set on the transponder?',
    choices: ['1200', '7500', '7600', '7700'],
    right: [2],
    why: '7600 is for lost radios. 7700 is any emergency, 7500 is a hijacking, and 1200 is normal visual flight.',
  },
  {
    subject: 'Rules',
    ask: 'How long must you wait between a drink and flying?',
    choices: ['4 hours', '8 hours', '12 hours', '24 hours'],
    right: [1],
    why: 'At least 8 hours. You must also be under 0.04% and not feel any effect, so it is often longer.',
  },
  {
    subject: 'Planning',
    ask: 'Your next checkpoint is 45 nautical miles away and you cover 90 knots over the ground. How long will it take?',
    number: {value: 30, unit: 'minutes'},
    why: '90 knots is 90 nautical miles in an hour, so 45 takes half an hour.',
  },
  {
    subject: 'Weather',
    ask: 'Your propeller has a fixed pitch. What is the first sign of ice in the carburetor?',
    choices: ['The engine runs rough and stops', 'The engine slows down', 'The oil gets hot', 'The airspeed goes up'],
    right: [1],
    why: 'Ice narrows the way in for air, so the engine turns slower. Roughness comes later.',
  },
  {
    subject: 'Airspace',
    ask: 'How far must you be able to see to fly under visual rules in Class C airspace?',
    choices: ['1 mile', '3 miles', '5 miles', '10 miles'],
    right: [1],
    why: 'It is 3 statute miles, the same as in Class B and Class D.',
  },
  {
    subject: 'Airspace',
    ask: 'How far must you stay from clouds in Class C airspace?',
    choices: ['500 feet below them', '1,000 feet above them', '2,000 feet to the side', 'Just clear of them'],
    right: [0, 1, 2],
    why: 'All three distances apply together. "Clear of clouds" is the rule in Class B.',
  },
  {
    subject: 'Rules',
    ask: 'Three friends want to split the cost of a flight with you. How much must you pay yourself?',
    choices: ['Nothing, if they agree', 'At least a quarter', 'At least half', 'All of it'],
    right: [1],
    why: 'A private pilot must pay at least an equal share of fuel, oil, airport fees and rental. With four on board that is a quarter.',
  },
];

const SUBJECTS: Subject[] = ['Airport', 'Rules', 'Airspace', 'Weather', 'The airplane', 'Planning'];
const TOTAL = QUESTIONS.length;
const PASS = 14;
const TIME = 25 * 60;

type Answer = {picks: number[]} | {typed: string};
type Answers = Record<number, Answer>;

const START_ANSWERS: Answers = {0: {picks: [2]}, 1: {picks: [1]}, 2: {picks: [0]}, 3: {typed: '270'}, 4: {picks: [0, 2]}, 6: {picks: [1]}, 7: {typed: '4'}, 8: {picks: [1]}, 9: {picks: [3]}};
const START_FLAGS = [1, 4];
const START_AT = 5;
const START_LEFT = 14 * 60 + 32;

const picksOf = (answer: Answer | undefined) => (answer && 'picks' in answer ? answer.picks : []);
const typedOf = (answer: Answer | undefined) => (answer && 'typed' in answer ? answer.typed : '');

function isAnswered(answer: Answer | undefined): boolean {
  return picksOf(answer).length > 0 || typedOf(answer).trim() !== '';
}

function isRight(index: number, answer: Answer | undefined): boolean {
  const question = QUESTIONS[index];
  if (question.number) return Number(typedOf(answer).replace(/,/g, '')) === question.number.value && typedOf(answer).trim() !== '';
  const picks = [...picksOf(answer)].sort((a, b) => a - b);
  return picks.join() === (question.right ?? []).join();
}

function clock(seconds: number): string {
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--qx-chart': 'light-dark(#A5267C, #F08CCB)',
  '--qx-chart-soft': 'light-dark(#F8E4F1, #44203A)',
  '--qx-good': 'light-dark(#167345, #69D79C)',
  '--qx-good-soft': 'light-dark(#DEF3E6, #173A29)',
  '--qx-bad': 'light-dark(#C02B22, #FF9489)',
  '--qx-bad-soft': 'light-dark(#FCE5E2, #47211D)',
  '--qx-flag': 'light-dark(#D97A00, #FFB04D)',
  '--qx-ground': 'light-dark(#E6EDF5, #1B232D)',
  '--qx-ink': 'light-dark(#1D3557, #C7D9EE)',
  '--qx-fill': 'light-dark(#C9D7E7, #34445A)',
  '--color-background-body': 'light-dark(#FFFFFF, #0E1116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0E1116)',
  // The stock dark value is darker than this page, which hides empty tracks.
  '--color-background-muted': 'light-dark(#0536590C, rgba(255, 255, 255, 0.1))',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const STACKED = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 14, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11, flexGrow: 1, minWidth: 0},
  titleText: {fontSize: 16, lineHeight: '22px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  clock: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  clockLow: {color: 'var(--qx-bad)'},

  frame: {
    display: 'grid',
    boxSizing: 'border-box',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 304px', [STACKED]: 'minmax(0, 1fr)'},
    columnGap: 72,
    rowGap: 20,
    maxWidth: 1180,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: {default: 40, [PHONE]: 14},
    paddingBlockEnd: {default: 48, [PHONE]: 96},
    alignItems: 'start',
  },

  // ---- question ----
  question: {minWidth: 0, maxWidth: 760},
  top: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32},
  where: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  ask: {margin: 0, marginBlockStart: 8, fontSize: {default: 28, [PHONE]: 22}, lineHeight: {default: '37px', [PHONE]: '30px'}, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'pretty'},
  many: {marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  figure: {marginBlockStart: 22, borderRadius: 18, overflow: 'hidden', backgroundColor: 'var(--qx-ground)'},
  drawing: {display: 'block', width: '100%', height: {default: 236, [PHONE]: 176}},
  report: {paddingBlock: 34, paddingInline: {default: 28, [PHONE]: 18}, fontFamily: 'var(--font-family-code)', fontSize: {default: 21, [PHONE]: 16}, lineHeight: 1.7, fontWeight: 600, color: 'var(--qx-ink)', overflowWrap: 'anywhere'},

  options: {display: 'grid', gap: 9, marginBlockStart: 22},
  option: {
    display: 'grid',
    gridTemplateColumns: '30px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    minHeight: 56,
    paddingBlock: 10,
    paddingInlineStart: 13,
    paddingInlineEnd: 16,
    borderWidth: 0,
    borderRadius: 15,
    backgroundColor: {default: 'transparent', ':hover:not(:disabled)': 'var(--color-overlay-hover)'},
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '25px',
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  optionOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)', backgroundColor: 'var(--color-overlay-hover)'},
  optionRight: {boxShadow: 'inset 0 0 0 2px var(--qx-good)', backgroundColor: 'var(--qx-good-soft)'},
  optionWrong: {boxShadow: 'inset 0 0 0 2px var(--qx-bad)', backgroundColor: 'var(--qx-bad-soft)'},
  letter: {display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 15, boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', fontSize: 14, fontWeight: 600, color: 'var(--color-text-secondary)'},
  letterMany: {borderRadius: 8},
  letterOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  letterRight: {backgroundColor: 'var(--qx-good)', color: 'var(--color-background-body)', boxShadow: 'none'},
  letterWrong: {backgroundColor: 'var(--qx-bad)', color: 'var(--color-background-body)', boxShadow: 'none'},
  tag: {fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap'},
  good: {color: 'var(--qx-good)'},
  bad: {color: 'var(--qx-bad)'},
  numberRow: {display: 'flex', alignItems: 'center', gap: 12, marginBlockStart: 22, fontSize: 17, lineHeight: '25px'},
  numberBox: {width: 150},

  why: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 12, marginBlockStart: 22},
  whyTitle: {fontSize: 17, lineHeight: '25px', fontWeight: 600},
  whyText: {margin: 0, marginBlockStart: 2, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},

  walk: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBlockStart: {default: 28, [PHONE]: 0},
    position: {default: 'static', [PHONE]: 'fixed'},
    insetInline: 0,
    insetBlockEnd: 0,
    paddingBlock: {default: 0, [PHONE]: 12},
    paddingInline: {default: 0, [PHONE]: 16},
    backgroundColor: {default: 'transparent', [PHONE]: 'var(--color-background-body)'},
    borderBlockStartWidth: {default: '0px', [PHONE]: '1px'},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    zIndex: 1,
  },
  hints: {display: {default: 'flex', [STACKED]: 'none'}, alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--color-text-secondary)'},
  hintGap: {marginInlineStart: 12},

  // ---- grid ----
  side: {display: 'grid', rowGap: {default: 24, [STACKED]: 12}, order: {default: 0, [STACKED]: -1}, minWidth: 0, position: {default: 'sticky', [STACKED]: 'static'}, top: 40},
  cells: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACKED]: 'repeat(20, 38px)'}, gap: {default: 8, [STACKED]: 6}, overflowX: {default: 'visible', [STACKED]: 'auto'}, paddingBlock: 3, paddingInline: {default: 0, [STACKED]: 3}, marginInline: {default: 0, [STACKED]: -3}},
  cell: {
    width: '100%',
    position: 'relative',
    height: {default: 46, [STACKED]: 38},
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 16,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  cellDone: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}, boxShadow: 'none', color: 'var(--color-text-primary)', fontWeight: 600},
  cellRight: {backgroundColor: {default: 'var(--qx-good-soft)', ':hover': 'var(--qx-good-soft)'}, boxShadow: 'none', color: 'var(--qx-good)', fontWeight: 600},
  cellWrong: {backgroundColor: {default: 'var(--qx-bad-soft)', ':hover': 'var(--qx-bad-soft)'}, boxShadow: 'none', color: 'var(--qx-bad)', fontWeight: 600},
  cellNow: {boxShadow: 'inset 0 0 0 2.5px var(--qx-chart)', color: 'var(--color-text-primary)'},
  cellQuiet: {opacity: 0.35},
  flag: {position: 'absolute', insetBlockStart: -3, insetInlineEnd: 5, width: 11, height: 15, color: 'var(--qx-flag)'},
  tally: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 4, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  tallyStrong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- subjects ----
  subjects: {display: 'grid', rowGap: 11},
  subject: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, rowGap: 5, fontSize: 15, lineHeight: '21px'},
  subjectCount: {fontSize: 14, color: 'var(--color-text-secondary)'},
  pips: {gridColumn: '1 / -1', display: 'flex', gap: 3},
  pip: {flexGrow: 1, height: 7, borderRadius: 4, backgroundColor: 'var(--color-border-emphasized)', opacity: 0.6},
  pipRight: {backgroundColor: 'var(--qx-good)', opacity: 1},
  pipWrong: {backgroundColor: 'var(--qx-bad)', opacity: 1},

  // ---- score ----
  score: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 18, alignItems: 'center', marginBlockEnd: 36, paddingBlockEnd: 32, borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  scoreWords: {minWidth: 0},
  scoreSubjects: {gridColumn: '1 / -1'},
  scoreTitle: {margin: 0, fontSize: {default: 34, [PHONE]: 28}, lineHeight: {default: '42px', [PHONE]: '36px'}, fontWeight: 600, letterSpacing: '-0.025em'},
  scoreText: {margin: 0, marginBlockStart: 4, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  scoreActions: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 18, marginBlockStart: 16},
  dialValue: {fill: 'var(--color-text-primary)', fontSize: 34, fontWeight: 600, letterSpacing: '-0.03em', fontFamily: 'var(--font-family-body)'},

  // ---- finish dialog ----
  dialog: {display: 'grid', rowGap: 16, paddingBlockStart: 4},
  dialogText: {margin: 0, fontSize: 16, lineHeight: '24px'},
  dialogCells: {display: 'flex', flexWrap: 'wrap', gap: 8},
  dialogCell: {width: 42, height: 38},
  dialogEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= DRAWINGS =============

/** A small plane from above, nose up. */
function Plane({fill}: {fill: string}) {
  return <path d="M0-34c5 0 6 9 6 16l36 12v9L6-3 4.5 19l12 7v6L0 28l-16.5 4v-6l12-7L-6-3l-36 6v-9l36-12c0-7 1-16 6-16Z" fill={fill} />;
}

const FIGURES: Record<Exclude<FigureId, 'report'>, {label: string; art: ReactNode}> = {
  papi: {
    label: 'A runway at dusk with four lights to its left: white, white, red, red',
    art: (
      <>
        <rect width="760" height="236" fill="#22324C" />
        <path d="M0 96C160 84 300 92 420 88s240 6 340-2v160H0Z" fill="#2E4632" />
        <path d="M0 92h760v8H0Z" fill="#E59A63" opacity="0.4" />
        <path d="M362 98h36l130 150H232Z" fill="#3B3F47" />
        <path d="M379.5 104h2l3 16h-8ZM377 130h6l4 24h-14ZM373 166h14l6 40h-26Z" fill="#F4F4F0" />
        <g fill="#FFE9A8">
          {[0, 1, 2, 3, 4].map(i => (
            <g key={i}>
              <circle cx={358 - i * i * 6 - i * 4} cy={102 + i * i * 6 + i * 6} r={1.4 + i * 0.7} />
              <circle cx={402 + i * i * 6 + i * 4} cy={102 + i * i * 6 + i * 6} r={1.4 + i * 0.7} />
            </g>
          ))}
        </g>
        {[
          {x: 128, c: '#FFFFFF'},
          {x: 160, c: '#FFFFFF'},
          {x: 192, c: '#FF3B30'},
          {x: 224, c: '#FF3B30'},
        ].map(light => (
          <g key={light.x}>
            <circle cx={light.x} cy="152" r="17" fill={light.c} opacity="0.22" />
            <circle cx={light.x} cy="152" r="8.5" fill={light.c} />
            <path d={\`M\${light.x} 161v9\`} stroke="#11182A" strokeWidth="3" />
          </g>
        ))}
      </>
    ),
  },
  tower: {
    label: 'A control tower shining a steady green light toward a plane',
    art: (
      <>
        <path d="M0 206h760v30H0Z" fill="var(--qx-fill)" />
        <path d="M212 84 590 40v44L212 92Z" fill="#2FCB74" opacity="0.42" />
        <path d="M156 206l10-94h48l10 94Z" fill="var(--qx-ink)" />
        <path d="M140 74h100l-12 40h-76Z" fill="var(--qx-ink)" />
        <path d="M150 82h80l-6 22h-68Z" fill="#9FD2F2" />
        <path d="M170 82l3 22M190 82v22M210 82l-3 22" stroke="var(--qx-ink)" strokeWidth="3" />
        <path d="M146 66h88v8h-88Z" fill="var(--qx-ink)" />
        <path d="M190 66V40" stroke="var(--qx-ink)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="214" cy="88" r="8" fill="#2FCB74" />
        <g transform="translate(610 62)">
          <path d="M-40 4c4-12 26-15 44-15l22-14h12l-8 17c18 1 26 5 26 9s-10 7-26 7h-52c-10 0-18 0-18-4Z" fill="var(--qx-ink)" />
          <path d="M-30-8c4-5 12-7 20-7v8Z" fill="#9FD2F2" />
          <path d="M-8 6h30l12 8H4Z" fill="var(--qx-ink)" stroke="var(--qx-ground)" strokeWidth="1.5" />
          <path d="M-44-10v24" stroke="var(--qx-ink)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </>
    ),
  },
  converge: {
    label: 'Seen from above, plane A flies up the page and plane B comes in from its right',
    art: (
      <>
        <g stroke="var(--qx-ink)" strokeWidth="2" strokeDasharray="7 8" opacity="0.55">
          <path d="M330 130V40" />
          <path d="M500 62H352" />
        </g>
        <circle cx="330" cy="62" r="10" fill="none" stroke="var(--qx-bad)" strokeWidth="3" />
        <g transform="translate(330 168)">
          <Plane fill="var(--qx-chart)" />
        </g>
        <g transform="translate(540 62) rotate(-90)">
          <Plane fill="var(--qx-ink)" />
        </g>
        <g fontFamily="var(--font-family-body)" fontSize="20" fontWeight="600">
          <text x="262" y="178" fill="var(--qx-chart)">
            A
          </text>
          <text x="592" y="69" fill="var(--qx-ink)">
            B
          </text>
        </g>
      </>
    ),
  },
  runway: {
    label: 'A runway from above with the number 27 painted at the near end',
    art: (
      <>
        <rect width="760" height="236" fill="var(--qx-fill)" />
        <path d="M300-10h160v260H300Z" fill="#454A54" />
        <g fill="#F4F4F0">
          {[312, 328, 344, 360, 391, 407, 423, 439].map(x => (
            <rect key={x} x={x} y="196" width="9" height="34" />
          ))}
          <path d="M377 0h6v26h-6ZM377 46h6v32h-6Z" />
        </g>
        <text x="380" y="176" textAnchor="middle" fill="#F4F4F0" fontFamily="var(--font-family-body)" fontSize="72" fontWeight="700" letterSpacing="4">
          27
        </text>
      </>
    ),
  },
  bank: {
    label: 'A plane from behind, banked 60 degrees, with lift tilted away from straight up',
    art: (
      <>
        <path d="M150 128h460" stroke="var(--qx-fill)" strokeWidth="3" />
        <path d="M452 128a72 72 0 0 0-36-62.4" fill="none" stroke="var(--qx-chart)" strokeWidth="3" />
        <text x="462" y="94" fill="var(--qx-chart)" fontFamily="var(--font-family-body)" fontSize="20" fontWeight="600">
          60°
        </text>
        <g transform="translate(380 128) rotate(-60)">
          <path d="M-112-3 0-7l112 4v5L0 8l-112-6Z" fill="var(--qx-ink)" />
          <path d="M-3-44h6l3 34h-12Z" fill="var(--qx-ink)" />
          <path d="M-34-24h68v5h-68Z" fill="var(--qx-ink)" />
          <circle r="16" fill="var(--qx-ink)" />
          <circle r="7" fill="var(--qx-ground)" />
          <path d="M-9 14-16 28M9 14l7 14" stroke="var(--qx-ink)" strokeWidth="4" strokeLinecap="round" />
        </g>
        <g strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M380 128 276 68M280 82l-4-14 15-3" stroke="var(--qx-good)" />
          <path d="M380 128v78M371 196l9 11 9-11" stroke="var(--qx-bad)" />
        </g>
        <g fontFamily="var(--font-family-body)" fontSize="17" fontWeight="600">
          <text x="262" y="56" textAnchor="end" fill="var(--qx-good)">
            Lift
          </text>
          <text x="400" y="212" fill="var(--qx-bad)">
            Weight
          </text>
        </g>
      </>
    ),
  },
  wing: {
    label: 'A steeply tilted wing with the air breaking away from its top',
    art: (
      <>
        <g fill="none" stroke="var(--qx-ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6">
          <path d="M60 78c90 0 150 2 200-18s110-30 200-30h230" />
          <path d="M60 108c90 0 140 2 190-24s90-34 150-26 30 34 60 34 14-26 44-24 24 30 54 28 24-22 52-20h80" />
          <path d="M60 138c80 0 130 4 176-20" />
          <path d="M440 100c26 0 26 26 4 26s-18-14-4-14M520 126c24 0 24 24 4 24s-16-13-4-13M590 106c22 0 22 22 4 22s-14-12-4-12" />
          <path d="M60 172c110 0 190 10 290 30s210 14 340 14" />
        </g>
        <g transform="translate(238 100) rotate(19)">
          <path d="M0 6C2-20 40-32 96-30c70 2 150 22 224 42C230 20 120 26 50 24 18 23-1 18 0 6Z" fill="var(--qx-chart)" />
        </g>
      </>
    ),
  },
  compass: {
    label: 'A compass with an arrow pointing to 90 degrees, due east',
    art: (
      <>
        <circle cx="380" cy="118" r="96" fill="var(--color-background-body)" stroke="var(--qx-ink)" strokeWidth="2.5" />
        <g stroke="var(--qx-ink)" strokeLinecap="round">
          {Array.from({length: 36}, (_, i) => (
            <path key={i} d={i % 3 === 0 ? 'M0-92v12' : 'M0-92v6'} strokeWidth={i % 9 === 0 ? 3.5 : 1.6} transform={\`translate(380 118) rotate(\${i * 10})\`} />
          ))}
        </g>
        <g fill="var(--qx-ink)" fontFamily="var(--font-family-body)" fontSize="18" fontWeight="600" textAnchor="middle">
          <text x="380" y="58">
            N
          </text>
          <text x="380" y="192">
            S
          </text>
          <text x="314" y="125">
            W
          </text>
        </g>
        <path d="M344 118h92M424 105l15 13-15 13" fill="none" stroke="var(--qx-chart)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="344" cy="118" r="6" fill="var(--qx-chart)" />
        <text x="492" y="125" fill="var(--qx-chart)" fontFamily="var(--font-family-body)" fontSize="22" fontWeight="600">
          090°
        </text>
      </>
    ),
  },
};

function Figure({id}: {id: FigureId}) {
  if (id === 'report') {
    return (
      <div {...stylex.props(s.figure)}>
        <div {...stylex.props(s.report)}>KMOD 121853Z 24015G25KT 3SM BR OVC008 18/16 A2992</div>
      </div>
    );
  }
  const figure = FIGURES[id];
  return (
    <div {...stylex.props(s.figure)}>
      <svg viewBox="0 0 760 236" preserveAspectRatio="xMidYMid slice" role="img" aria-label={figure.label} {...stylex.props(s.drawing)}>
        {figure.art}
      </svg>
    </div>
  );
}

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="34" height="34" rx="9" fill="var(--qx-chart)" />
      <g transform="translate(17 17.5) rotate(45) scale(0.34)">
        <Plane fill="var(--color-background-body)" />
      </g>
    </svg>
  );
}

function ClockFace({left}: {left: number}) {
  const angle = (left / TIME) * Math.PI * 2;
  const x = 11 + 8 * Math.sin(angle);
  const y = 11 - 8 * Math.cos(angle);
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="9.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {left > 0 && <path d={\`M11 11V3A8 8 0 \${angle > Math.PI ? 1 : 0} 1 \${x.toFixed(2)} \${y.toFixed(2)}Z\`} fill="currentColor" />}
    </svg>
  );
}

// ============= ANSWERS =============

type Mood = 'plain' | 'on' | 'right' | 'wrong';

interface OptionProps {
  letter: string;
  text: string;
  mood: Mood;
  isMany: boolean;
  isPicked: boolean;
  isLocked: boolean;
  note?: string;
  onPick: () => void;
}

function Option({letter, text, mood, isMany, isPicked, isLocked, note, onPick}: OptionProps) {
  return (
    <button type="button" role={isMany ? 'checkbox' : 'radio'} aria-checked={isPicked} disabled={isLocked} onClick={onPick} {...stylex.props(s.option, mood === 'on' && s.optionOn, mood === 'right' && s.optionRight, mood === 'wrong' && s.optionWrong)}>
      <span {...stylex.props(s.letter, isMany && s.letterMany, mood === 'on' && s.letterOn, mood === 'right' && s.letterRight, mood === 'wrong' && s.letterWrong)}>
        {mood === 'right' ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : mood === 'wrong' ? <Icon icon={XIcon} size="sm" color="inherit" /> : letter}
      </span>
      <span>{text}</span>
      {note && <span {...stylex.props(s.tag, mood === 'right' && s.good, mood === 'wrong' && s.bad)}>{note}</span>}
    </button>
  );
}

function moodOf(isPicked: boolean, isAnswer: boolean, isShown: boolean): Mood {
  if (!isShown) return isPicked ? 'on' : 'plain';
  if (isAnswer) return 'right';
  return isPicked ? 'wrong' : 'plain';
}

interface AnswerAreaProps {
  index: number;
  answer: Answer | undefined;
  isShown: boolean;
  onAnswer: (answer: Answer) => void;
}

function AnswerArea({index, answer, isShown, onAnswer}: AnswerAreaProps) {
  const question = QUESTIONS[index];
  if (question.number) {
    const {value, unit} = question.number;
    const ok = isRight(index, answer);
    return (
      <div {...stylex.props(s.numberRow)}>
        <div {...stylex.props(s.numberBox)}>
          <TextInput
            label="Your answer"
            isLabelHidden
            size="lg"
            width="100%"
            value={typedOf(answer)}
            isReadOnly={isShown}
            status={isShown ? {type: ok ? 'success' : 'error'} : undefined}
            onChange={typed => onAnswer({typed: typed.replace(/[^\\d.,]/g, '')})}
          />
        </div>
        <span>{unit}</span>
        {isShown && !ok && (
          <span {...stylex.props(s.good)}>
            The answer is {value.toLocaleString('en-US')}
          </span>
        )}
      </div>
    );
  }
  const right = question.right ?? [];
  const picks = picksOf(answer);
  const isMany = right.length > 1;
  return (
    <div role={isMany ? 'group' : 'radiogroup'} aria-label="Answers" {...stylex.props(s.options)}>
      {(question.choices ?? []).map((text, choice) => {
        const isPicked = picks.includes(choice);
        const isAnswer = right.includes(choice);
        const note = !isShown ? undefined : isAnswer && !isPicked ? (isAnswered(answer) ? 'You missed this' : 'Right answer') : isPicked ? 'Your answer' : undefined;
        return (
          <Option
            key={text}
            letter={'ABCD'[choice]}
            text={text}
            mood={moodOf(isPicked, isAnswer, isShown)}
            isMany={isMany}
            isPicked={isPicked}
            isLocked={isShown}
            note={note}
            onPick={() => onAnswer({picks: isMany ? (isPicked ? picks.filter(entry => entry !== choice) : [...picks, choice]) : [choice]})}
          />
        );
      })}
    </div>
  );
}

// ============= GRID OF QUESTIONS =============

type CellState = 'open' | 'answered' | 'right' | 'wrong';

function Cell({id, index, state, isNow, isFlagged, isQuiet, onGo}: {id?: string; index: number; state: CellState; isNow: boolean; isFlagged: boolean; isQuiet?: boolean; onGo: () => void}) {
  const words = {open: 'no answer', answered: 'answered', right: 'right', wrong: 'wrong'}[state];
  return (
    <button
      type="button"
      id={id}
      aria-label={\`Question \${index + 1}, \${words}\${isFlagged ? ', flagged' : ''}\`}
      aria-current={isNow ? 'step' : undefined}
      onClick={onGo}
      {...stylex.props(s.cell, state === 'answered' && s.cellDone, state === 'right' && s.cellRight, state === 'wrong' && s.cellWrong, isNow && s.cellNow, isQuiet && s.cellQuiet)}>
      {index + 1}
      {isFlagged && (
        <svg viewBox="0 0 11 15" aria-hidden="true" {...stylex.props(s.flag)}>
          <path d="M0 0h11v15l-5.5-4L0 15Z" fill="currentColor" />
        </svg>
      )}
    </button>
  );
}

function Pip({state}: {state: CellState}) {
  return <span {...stylex.props(s.pip, state === 'right' && s.pipRight, state === 'wrong' && s.pipWrong)} />;
}

function Subjects({stateOf}: {stateOf: (index: number) => CellState}) {
  return (
    <div {...stylex.props(s.subjects)}>
      {SUBJECTS.map(subject => {
        const mine = QUESTIONS.map((question, index) => ({question, index})).filter(entry => entry.question.subject === subject);
        const right = mine.filter(entry => stateOf(entry.index) === 'right').length;
        return (
          <div key={subject} {...stylex.props(s.subject)}>
            <span>{subject}</span>
            <span {...stylex.props(s.subjectCount)}>
              {right} of {mine.length}
            </span>
            <span aria-hidden="true" {...stylex.props(s.pips)}>
              {mine.map(entry => (
                <Pip key={entry.index} state={stateOf(entry.index)} />
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ============= SCORE =============

const ARC = 2 * Math.PI * 58;

function ScoreDial({score}: {score: number}) {
  const isPass = score >= PASS;
  const mark = (PASS / TOTAL) * 360;
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={\`\${Math.round((score / TOTAL) * 100)} percent\`}>
      <circle cx="70" cy="70" r="58" fill="none" stroke="var(--color-border)" strokeWidth="13" />
      <circle cx="70" cy="70" r="58" fill="none" stroke={isPass ? 'var(--qx-good)' : 'var(--qx-bad)'} strokeWidth="13" strokeLinecap="round" strokeDasharray={ARC} strokeDashoffset={ARC * (1 - score / TOTAL)} transform="rotate(-90 70 70)" />
      <path d="M70 2v20" stroke="var(--color-text-primary)" strokeWidth="3" strokeLinecap="round" transform={\`rotate(\${mark} 70 70)\`} />
      <text x="70" y="82" textAnchor="middle" {...stylex.props(s.dialValue)}>
        {Math.round((score / TOTAL) * 100)}%
      </text>
    </svg>
  );
}

// ============= PAGE =============

export default function QuizExamRunner() {
  const [at, setAt] = useState(START_AT);
  const [answers, setAnswers] = useState<Answers>(START_ANSWERS);
  const [flags, setFlags] = useState<number[]>(START_FLAGS);
  const [left, setLeft] = useState(START_LEFT);
  const [isOver, setIsOver] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isLearning, setIsLearning] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const [onlyMissed, setOnlyMissed] = useState(false);
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStacked = useMediaQuery('(max-width: 999px)');

  const question = QUESTIONS[at];
  const answer = answers[at];
  const isShown = isOver || checked.includes(at);
  const score = QUESTIONS.filter((_, index) => isRight(index, answers[index])).length;
  const open = QUESTIONS.map((_, index) => index).filter(index => !isAnswered(answers[index]));
  const missed = QUESTIONS.map((_, index) => index).filter(index => !isRight(index, answers[index]));
  const isMany = (question.right?.length ?? 0) > 1;

  const walk = isOver && onlyMissed ? missed : QUESTIONS.map((_, index) => index);
  const before = [...walk].reverse().find(index => index < at);
  const after = walk.find(index => index > at);

  const stateOf = (index: number): CellState => {
    if (isOver || checked.includes(index)) return isRight(index, answers[index]) ? 'right' : isAnswered(answers[index]) ? 'wrong' : 'open';
    return isAnswered(answers[index]) ? 'answered' : 'open';
  };

  useEffect(() => {
    if (isOver) return;
    const timer = setInterval(() => setLeft(value => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [isOver]);

  // On small screens the grid is a strip, so bring the current number into view.
  useEffect(() => {
    if (isStacked) document.getElementById(\`qx-cell-\${at}\`)?.scrollIntoView({block: 'nearest', inline: 'center'});
  }, [at, isStacked]);

  const finish = useCallback(() => {
    setIsAsking(false);
    setIsOver(true);
    document.getElementById('qx-top')?.scrollIntoView({block: 'end'});
  }, []);

  useEffect(() => {
    if (left === 0 && !isOver) finish();
  }, [left, isOver, finish]);

  const give = (next: Answer) => {
    if (isShown) return;
    setAnswers({...answers, [at]: next});
  };
  const flip = () => setFlags(current => (current.includes(at) ? current.filter(index => index !== at) : [...current, at]));
  const restart = () => {
    setAnswers({});
    setFlags([]);
    setChecked([]);
    setLeft(TIME);
    setIsOver(false);
    setOnlyMissed(false);
    setAt(0);
  };

  const canCheck = isLearning && !isShown && isAnswered(answer);
  const forward = () => {
    if (canCheck) setChecked([...checked, at]);
    else if (after !== undefined) setAt(after);
    else if (!isOver) setIsAsking(true);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isAsking) return;
      if ((event.target as HTMLElement | null)?.closest('input')) return;
      if (event.key === 'ArrowLeft' && before !== undefined) setAt(before);
      if (event.key === 'ArrowRight') forward();
      if (event.key.toLowerCase() === 'f' && !isOver) flip();
      const choice = 'abcd'.indexOf(event.key.toLowerCase());
      if (choice >= 0 && event.key.length === 1 && question.choices) {
        const picks = picksOf(answer);
        give({picks: isMany ? (picks.includes(choice) ? picks.filter(entry => entry !== choice) : [...picks, choice]) : [choice]});
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const ok = isRight(at, answer);
  const isFlagged = flags.includes(at);

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <Mark />
                <Heading level={1} xstyle={s.titleText}>
                  {isPhone ? 'Practice test' : 'Private pilot practice test'}
                </Heading>
              </div>
              <span role="timer" aria-label={\`\${clock(left)} left\`} {...stylex.props(s.clock, left < 120 && !isOver && s.clockLow)}>
                <ClockFace left={left} />
                {clock(left)}
              </span>
              {isOver ? <Button label="Try again" onClick={restart} /> : <Button label="Finish" variant="primary" onClick={() => setIsAsking(true)} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <span id="qx-top" />
            <div {...stylex.props(s.frame)}>
              <main {...stylex.props(s.question)}>
                {isOver && (
                  <section aria-label="Result" {...stylex.props(s.score)}>
                    <ScoreDial score={score} />
                    <div {...stylex.props(s.scoreWords)}>
                      <Heading level={2} xstyle={s.scoreTitle}>
                        {score >= PASS ? 'You would have passed' : 'Not yet'}
                      </Heading>
                      <p {...stylex.props(s.scoreText)}>
                        {score} of {TOTAL} right, in {clock(TIME - left)}. {score >= PASS ? 'The real test needs 70%.' : \`\${PASS - score} more would have been a pass.\`}
                      </p>
                      {missed.length > 0 && (
                        <div {...stylex.props(s.scoreActions)}>
                          <Button
                            label={\`Go through the \${missed.length} you missed\`}
                            variant="primary"
                            onClick={() => {
                              setOnlyMissed(true);
                              setAt(missed[0]);
                            }}
                          />
                          <Switch label="Only missed" value={onlyMissed} onChange={setOnlyMissed} />
                        </div>
                      )}
                    </div>
                    {isStacked && (
                      <div {...stylex.props(s.scoreSubjects)}>
                        <Subjects stateOf={stateOf} />
                      </div>
                    )}
                  </section>
                )}
                <div {...stylex.props(s.top)}>
                  <span {...stylex.props(s.where)}>
                    Question {at + 1}, {question.subject.toLowerCase()}
                  </span>
                  {!isOver && <ToggleButton label={isFlagged ? 'Flagged' : 'Flag'} icon={<Icon icon={FlagIcon} size="sm" color="inherit" />} isPressed={isFlagged} onPressedChange={flip} />}
                </div>
                <Heading level={2} xstyle={s.ask}>
                  {question.ask}
                </Heading>
                {isMany && <div {...stylex.props(s.many)}>Choose all that apply.</div>}
                {question.figure && <Figure id={question.figure} />}
                <AnswerArea index={at} answer={answer} isShown={isShown} onAnswer={give} />
                {isShown && (
                  <div {...stylex.props(s.why)}>
                    <span {...stylex.props(ok ? s.good : s.bad)}>
                      <Icon icon={ok ? CheckIcon : XIcon} color="inherit" />
                    </span>
                    <div>
                      <div {...stylex.props(s.whyTitle)}>{ok ? 'Right' : isAnswered(answer) ? 'Not quite' : 'You left this one'}</div>
                      <p {...stylex.props(s.whyText)}>{question.why}</p>
                    </div>
                  </div>
                )}
                <div {...stylex.props(s.walk)}>
                  <Button label="Back" size="lg" icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} isDisabled={before === undefined} onClick={() => before !== undefined && setAt(before)} />
                  {!isOver && (
                    <span {...stylex.props(s.hints)}>
                      {question.choices && (
                        <>
                          <Kbd keys="a" /> to <Kbd keys="d" /> answer
                          <span {...stylex.props(s.hintGap)} />
                        </>
                      )}
                      <Kbd keys="f" /> flag
                    </span>
                  )}
                  <Button
                    label={canCheck ? 'Check' : after === undefined && !isOver ? 'Finish' : 'Next'}
                    size="lg"
                    variant="primary"
                    endContent={canCheck ? undefined : <Icon icon={ArrowRightIcon} size="sm" color="inherit" />}
                    isDisabled={isOver && after === undefined}
                    onClick={forward}
                  />
                </div>
              </main>

              <aside aria-label="Questions" {...stylex.props(s.side)}>
                <div {...stylex.props(s.cells)}>
                  {QUESTIONS.map((_, index) => (
                    <Cell key={index} id={\`qx-cell-\${index}\`} index={index} state={stateOf(index)} isNow={index === at} isFlagged={flags.includes(index)} isQuiet={isOver && onlyMissed && !missed.includes(index)} onGo={() => setAt(index)} />
                  ))}
                </div>
                {!isOver && (
                  <>
                    <div {...stylex.props(s.tally)}>
                      <span>
                        <span {...stylex.props(s.tallyStrong)}>{TOTAL - open.length}</span> answered
                      </span>
                      <span>
                        <span {...stylex.props(s.tallyStrong)}>{open.length}</span> to go
                      </span>
                      <span>
                        <span {...stylex.props(s.tallyStrong)}>{flags.length}</span> flagged
                      </span>
                    </div>
                    <Switch label="Check as I go" value={isLearning} onChange={setIsLearning} />
                  </>
                )}
                {(isOver || checked.length > 0) && !isStacked && <Subjects stateOf={stateOf} />}
              </aside>
            </div>

            <Dialog isOpen={isAsking} onOpenChange={setIsAsking} width={440} purpose="form">
              <DialogHeader title="Finish the test?" onOpenChange={setIsAsking} />
              <div {...stylex.props(s.dialog)}>
                <p {...stylex.props(s.dialogText)}>
                  {open.length === 0 ? \`You answered all \${TOTAL}.\` : open.length === 1 ? 'One question has no answer yet.' : \`\${open.length} questions have no answer yet.\`} You have {clock(left)} left.
                </p>
                {open.length > 0 && (
                  <div {...stylex.props(s.dialogCells)}>
                    {open.map(index => (
                      <span key={index} {...stylex.props(s.dialogCell)}>
                        <Cell
                          index={index}
                          state="open"
                          isNow={false}
                          isFlagged={flags.includes(index)}
                          onGo={() => {
                            setAt(index);
                            setIsAsking(false);
                          }}
                        />
                      </span>
                    ))}
                  </div>
                )}
                <div {...stylex.props(s.dialogEnd)}>
                  <Button label="Keep going" variant="ghost" onClick={() => setIsAsking(false)} />
                  <Button label="Finish" variant="primary" onClick={finish} />
                </div>
              </div>
            </Dialog>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};