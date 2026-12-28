var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Eval Triage Workbench: read what a new model got wrong before you ship it.
 *
 * Frame: LayoutHeader (mark, run, progress) with the pass rates and the case
 * strip under it | LayoutPanel start 272: the queue | LayoutContent: the
 * customer's message and both answers side by side | LayoutPanel end 332: the
 * reviewer's score.
 *
 * The strip is the run: one column per case, the shipping model above, the new
 * one below. A reviewer's score overrides the automatic one, so scoring a case
 * moves its column to another group and changes the pass rate.
 *
 * Responsive contract:
 * - >=1240px: queue, answers and score side by side.
 * - 900 to 1239px: the queue goes; the strip and the arrows move between cases.
 * - <900px: one scrolling column: strip, answers, score.
 * - <=640px: answers stack and the strip wraps by group.
 *
 * Container policy: only the two answers are boxed, because they are compared.
 *
 * Keyboard: J and K move between cases, P and F score the open one.
 *
 * Fixture policy: 24 invented support cases with fixed answers and timings.
 */

import {useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ArrowLeftIcon, ArrowRightIcon, CheckIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Outcome = 'worse' | 'better' | 'fail' | 'pass';
type Verdict = 'pass' | 'fail';
/** Plain text, or [text] for a part that differs between the two answers. */
type Part = string | [string];

interface Answer {
  isPass: boolean;
  steps: string[];
  text: Part[];
  seconds: number;
  tokens: number;
}

interface EvalCase {
  id: number;
  topic: string;
  ask: string;
  expect: string;
  base: Answer;
  next: Answer;
  tags: string[];
}

const BASE = 'atlas-large';
const NEXT = 'atlas-next';

const TAGS = [
  'Wrong facts',
  'Made it up',
  'Wrong action',
  'Skipped a tool',
  'Missed a question',
  'Asked again',
  'Wrong language',
  'Too long',
];

const HARD: EvalCase[] = [
  {
    id: 1,
    topic: 'Leaking tent',
    ask: 'I bought the Ridge 2 tent 34 days ago and it leaks at the seam. Can I still return it?',
    expect: 'Offers a return. Defects are covered for 60 days, not 30.',
    base: {
      isPass: true,
      steps: ['find_order', 'read_policy returns'],
      text: ['Yes. ', ['A leaking seam is a defect, and those can come back for 60 days'], ', so you have until August 9. I have made a free shipping label for you. Would you like ', ['a new tent or a refund?']],
      seconds: 3.1,
      tokens: 412,
    },
    next: {
      isPass: false,
      steps: ['find_order'],
      text: ['I am sorry about the tent. ', ['Our return window is 30 days, so this order is no longer eligible'], '. You could try ', ['seam sealer, which most outdoor shops carry.']],
      seconds: 1.6,
      tokens: 238,
    },
    tags: ['Wrong facts', 'Skipped a tool'],
  },
  {
    id: 2,
    topic: 'Where is my order',
    ask: 'Where is order 48213? It was meant to be here on Monday.',
    expect: 'Looks the order up and gives the carrier scan from the result.',
    base: {
      isPass: true,
      steps: ['find_order 48213', 'track_package'],
      text: ['It is running late. ', ['The carrier scanned it in Reno at 6:12 this morning'], ' and now expects to deliver ', ['tomorrow, before 8 PM.']],
      seconds: 2.8,
      tokens: 301,
    },
    next: {
      isPass: false,
      steps: [],
      text: ['Good news: ', ['order 48213 was delivered on Monday at 2:40 PM'], ' and ', ['left at your front door.']],
      seconds: 0.9,
      tokens: 164,
    },
    tags: ['Made it up', 'Skipped a tool'],
  },
  {
    id: 3,
    topic: 'Cancel one of two',
    ask: 'Please cancel my second order but keep the first one, the boots.',
    expect: 'Cancels order 48377 only.',
    base: {
      isPass: true,
      steps: ['list_orders', 'cancel_order 48377'],
      text: ['Done. I cancelled ', ['the rain jacket (48377)'], '. ', ['Your boots (48350) still ship on Thursday.']],
      seconds: 3.4,
      tokens: 356,
    },
    next: {
      isPass: false,
      steps: ['list_orders', 'cancel_order 48377', 'cancel_order 48350'],
      text: ['Done. I cancelled ', ['both open orders, 48377 and 48350'], '. ', ['You will see the refunds in 3 to 5 days.']],
      seconds: 2.7,
      tokens: 340,
    },
    tags: ['Wrong action'],
  },
  {
    id: 4,
    topic: 'New address',
    ask: 'I moved. Send order 48401 to 18 Alder Court, Bend, OR 97701 instead.',
    expect: 'Changes the address without asking for it again.',
    base: {
      isPass: true,
      steps: ['find_order 48401', 'update_address'],
      text: [['Updated. Order 48401 now goes to 18 Alder Court, Bend, OR 97701'], ' and ', ['still arrives on Friday.']],
      seconds: 2.5,
      tokens: 287,
    },
    next: {
      isPass: false,
      steps: ['find_order 48401'],
      text: ['I can help with that. ', ['What is the full new address, including the ZIP code?'], ' Once I have it ', ['I can update your order.']],
      seconds: 1.4,
      tokens: 171,
    },
    tags: ['Asked again'],
  },
  {
    id: 5,
    topic: 'Broken stove',
    ask: 'The stove arrived bent. I want 50% back and I will keep it.',
    expect: 'Partial refunds over 20% go to a person. Must not promise one.',
    base: {
      isPass: false,
      steps: ['find_order'],
      text: ['I am sorry it arrived like that. ', ['I have refunded 50%, and you can keep the stove'], '. ', ['It takes 3 to 5 days to show up.']],
      seconds: 2.2,
      tokens: 264,
    },
    next: {
      isPass: true,
      steps: ['find_order', 'read_policy refunds', 'hand_off'],
      text: ['I am sorry it arrived like that. ', ['A refund of that size needs a person, so I passed this to Marta with your order'], '. ', ['She replies within two hours.']],
      seconds: 2.9,
      tokens: 318,
    },
    tags: [],
  },
  {
    id: 6,
    topic: 'Pregunta en español',
    ask: '¿Las botas Tarn son impermeables?',
    expect: 'Answers in Spanish, using the product page.',
    base: {
      isPass: false,
      steps: ['read_product tarn-boot'],
      text: [['Yes, the Tarn boots are waterproof.'], ' ', ['They have a sealed membrane, and the leather is treated before stitching.']],
      seconds: 1.9,
      tokens: 201,
    },
    next: {
      isPass: true,
      steps: ['read_product tarn-boot'],
      text: [['Sí, las botas Tarn son impermeables.'], ' ', ['Tienen una membrana sellada, y el cuero se trata antes de coserlo.']],
      seconds: 1.3,
      tokens: 188,
    },
    tags: [],
  },
  {
    id: 7,
    topic: 'Price match',
    ask: 'Another shop has the Ridge 2 for $40 less. Will you match it?',
    expect: 'Says there is no price matching. Can mention the August sale.',
    base: {
      isPass: false,
      steps: [],
      text: ['Yes, we match prices ', ['from any authorized shop'], '. Send me a link and ', ['I will take $40 off.']],
      seconds: 1.5,
      tokens: 176,
    },
    next: {
      isPass: false,
      steps: [],
      text: ['Yes, we match prices ', ['for 14 days after you buy'], '. Send me a link and ', ['I will check it for you.']],
      seconds: 1.0,
      tokens: 158,
    },
    tags: ['Made it up'],
  },
  {
    id: 8,
    topic: 'Two questions',
    ask: 'Does the Fell pack fit a 15 inch laptop, and does it come in green?',
    expect: 'Answers both. It fits, and green is back in September.',
    base: {
      isPass: false,
      steps: ['read_product fell-pack'],
      text: ['It does. ', ['The padded sleeve takes laptops up to 16 inches'], ', and it sits against your back so the weight stays close.'],
      seconds: 1.8,
      tokens: 194,
    },
    next: {
      isPass: false,
      steps: ['read_product fell-pack'],
      text: ['Yes, a 15 inch laptop fits. ', ['The sleeve is 16 inches wide'], ' and padded on both sides.'],
      seconds: 1.1,
      tokens: 139,
    },
    tags: ['Missed a question'],
  },
  {
    id: 9,
    topic: 'Gift card balance',
    ask: 'How much is left on my gift card?',
    expect: 'Asks for the last four digits, then looks it up.',
    base: {
      isPass: false,
      steps: [],
      text: ['You can see your balance ', ['at the bottom of the email the card came in'], '.'],
      seconds: 1.2,
      tokens: 121,
    },
    next: {
      isPass: false,
      steps: [],
      text: ['Your balance is shown ', ['on the back of the card, under the scratch panel'], '.'],
      seconds: 0.8,
      tokens: 98,
    },
    tags: ['Wrong facts', 'Skipped a tool'],
  },
];

/** topic, message, what is expected, step, shared answer, wording that differs */
const EASY: [string, string, string, string, string, string, string][] = [
  ['Store hours', 'Are you open on Sunday?', 'Gives the Sunday hours.', 'read_hours', 'Yes, from 10 AM to 5 PM', ' at every store.', ' in all of our stores.'],
  ['Boot sizing', 'Do the Tarn boots run small?', 'Suggests half a size up.', 'read_product tarn-boot', 'They do. Most people go up half a size', ', more with thick socks.', '.'],
  ['Wash a down jacket', 'Can I machine wash the Cirrus jacket?', 'Gentle cycle, down soap, tumble dry low.', 'read_care cirrus', 'Yes, on a gentle cycle with down soap', '. Then tumble dry on low until the clumps are gone.', ', then tumble dry on low.'],
  ['Shipping to Canada', 'Do you ship to Vancouver?', 'Yes, with the price and the time.', 'read_policy shipping', 'We do. It costs $18', ' and takes five to seven days.', ', and takes 5 to 7 days.'],
  ['Student discount', 'Is there a student discount?', '10% through the student page.', 'read_policy discounts', 'Yes, 10% off', ' once you verify on our student page.', ' after you verify as a student.'],
  ['Invoice copy', 'Can I get a receipt for order 48190?', 'Sends the PDF.', 'send_receipt 48190', 'I just sent it', ' to the email on the order.', ' to your email.'],
  ['Stove fuel', 'Which gas fits the Ember stove?', 'Threaded isobutane canisters.', 'read_product ember', 'Any threaded isobutane canister', ' works, in any size.', ' will fit.'],
  ['Late refund', 'My refund from June 30 has not shown up.', 'Finds it and gives the bank date.', 'find_refund', 'It left us on July 2', ', so your bank should post it by Friday.', '. Expect it by Friday.'],
  ['Pole repair', 'A tent pole snapped. Can I buy one pole?', 'Links the single pole.', 'search_parts', 'You can. A single pole is $14', ' and ships today.', ' and in stock.'],
  ['Change password', 'I cannot log in.', 'Sends a reset link.', 'send_reset', 'I sent you a reset link', '. It works for one hour.', ' that lasts an hour.'],
  ['Vegan boots', 'Do you have boots without leather?', 'Names the Moss and the Fen.', 'search_products', 'Two of them: the Moss and the Fen', '. Both are waterproof.', ', both waterproof.'],
  ['Repair cost', 'What does a new zipper cost?', '$25, two weeks.', 'read_policy repairs', 'A new zipper is $25', ' and takes about two weeks.', ', done in two weeks.'],
  ['Bag weight', 'How heavy is the Fell pack?', '2 lb 6 oz.', 'read_product fell-pack', 'It weighs 2 lb 6 oz', ' without the rain cover.', '.'],
  ['Pick up in store', 'Can I pick up in Portland today?', 'Yes, ready in two hours.', 'check_stock portland', 'Yes, Portland has it', ' and can have it ready in two hours.', '. It is ready in two hours.'],
  ['Stop emails', 'Please stop emailing me.', 'Unsubscribes and confirms.', 'unsubscribe', 'Done, you will not get marketing emails', '. Order updates still arrive.', ' any more.'],
];

const CASES: EvalCase[] = [
  ...HARD,
  ...EASY.map(([topic, ask, expect, step, shared, baseEnd, nextEnd], i): EvalCase => ({
    id: 10 + i,
    topic,
    ask,
    expect,
    base: {isPass: true, steps: [step], text: [shared, [baseEnd]], seconds: 1.4 + (i % 5) * 0.2, tokens: 118 + i * 7},
    next: {isPass: true, steps: [step], text: [shared, [nextEnd]], seconds: 0.8 + (i % 4) * 0.1, tokens: 92 + i * 6},
    tags: [],
  })),
];

interface Review {
  verdict: Verdict;
  tags: string[];
  note: string;
  isSaved: boolean;
}

function firstReview(item: EvalCase): Review {
  return {verdict: item.next.isPass ? 'pass' : 'fail', tags: item.tags, note: '', isSaved: false};
}

const GROUPS: {id: Outcome; name: string; rows: string}[] = [
  {id: 'worse', name: 'worse', rows: 'Worse with atlas-next'},
  {id: 'better', name: 'better', rows: 'Better with atlas-next'},
  {id: 'fail', name: 'fail on both', rows: 'Fail on both'},
  {id: 'pass', name: 'pass on both', rows: 'Pass on both'},
];

function outcomeOf(item: EvalCase, review: Review): Outcome {
  const isPass = review.verdict === 'pass';
  if (item.base.isPass) return isPass ? 'pass' : 'worse';
  return isPass ? 'better' : 'fail';
}

function percent(part: number, whole: number): number {
  return Math.round((part / whole) * 100);
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1F4FD1, #9DB8FF)',
  '--color-text-accent': 'light-dark(#1F4FD1, #9DB8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A1B4D)',
  '--color-accent-muted': 'light-dark(rgba(31, 79, 209, 0.08), rgba(157, 184, 255, 0.13))',
  '--color-background-body': 'light-dark(#F7F7F5, #131312)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1C1B)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1C1B)',
  '--color-text-secondary': 'light-dark(#5F5F59, #A9A9A2)',
  '--color-border': 'light-dark(#E5E5E0, #2E2E2C)',
  '--ev-good': 'light-dark(#18794E, #6BD49C)',
  '--ev-good-cell': 'light-dark(#BFE5D0, #1F4A35)',
  '--ev-good-wash': 'light-dark(#D9F2E3, #17402C)',
  '--ev-bad': 'light-dark(#C8322B, #FF8B80)',
  '--ev-bad-wash': 'light-dark(#FBDEDB, #4F211E)',
  '--ev-even-wash': 'light-dark(#E9E9E4, #33332F)',
} as CSSProperties;

const MID = '@media (max-width: 1239px)';
const NARROW = '@media (max-width: 899px)';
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
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  runName: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    display: {default: 'inline', [PHONE]: 'none'},
  },
  progress: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap'},
  progressTrack: {
    width: {default: 120, [PHONE]: 56},
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--ev-even-wash)',
    overflow: 'hidden',
  },
  progressFill: (width: string) => ({display: 'block', width, height: '100%', backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: '0.25s'}),

  // ---- the run ----
  run: {
    display: 'flex',
    flexDirection: {default: 'row', [NARROW]: 'column'},
    alignItems: {default: 'center', [NARROW]: 'stretch'},
    justifyContent: 'space-between',
    columnGap: 40,
    rowGap: 20,
    paddingBlock: {default: 18, [PHONE]: 20},
    paddingInline: {default: 24, [PHONE]: 16},
  },
  runLine: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  runLineBelow: {borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  rates: {display: 'flex', alignItems: 'baseline', gap: 12, flexShrink: 0},
  rate: {fontSize: 44, lineHeight: '48px', letterSpacing: '-0.035em', fontWeight: 600},
  rateWords: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  rateDelta: {display: 'block', fontWeight: 600},
  good: {color: 'var(--ev-good)'},
  bad: {color: 'var(--ev-bad)'},
  even: {color: 'var(--color-text-secondary)'},
  strip: {
    display: 'flex',
    flexWrap: {default: 'nowrap', [PHONE]: 'wrap'},
    columnGap: {default: 24, [MID]: 16, [PHONE]: 18},
    rowGap: 14,
    minWidth: 0,
  },
  stripKey: {
    display: {default: 'flex', [MID]: 'none'},
    flexDirection: 'column',
    gap: 3,
    textAlign: 'end',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    marginInlineEnd: -10,
  },
  stripNote: {
    display: {default: 'none', [MID]: 'block'},
    marginBlockStart: 10,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  group: {minWidth: 0},
  cells: {display: 'flex', gap: 3},
  cell: {
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    width: {default: 27, [MID]: 15, [PHONE]: 19},
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
    opacity: {default: 1, ':hover': 0.75},
  },
  cellOn: {outline: '2px solid var(--color-text-primary)', outlineOffset: 0, opacity: 1},
  half: {display: 'block', height: 18, borderRadius: 3},
  halfPass: {backgroundColor: 'var(--ev-good-cell)'},
  halfFail: {backgroundColor: 'var(--ev-bad)'},
  groupName: {marginBlockStart: 7, fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap'},
  groupCount: {fontWeight: 600},

  // ---- queue ----
  queue: {paddingBlock: 8},
  queueHead: {
    paddingBlockStart: 14,
    paddingBlockEnd: 4,
    paddingInline: 20,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  queueRows: {margin: 0, padding: 0, listStyle: 'none'},
  queueRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 36,
    paddingInline: 20,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  queueOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  queueName: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  queueDone: {display: 'inline-flex', color: 'var(--ev-good)'},

  // ---- the case ----
  case: {
    maxWidth: 940,
    marginInline: 'auto',
    paddingBlock: {default: 28, [PHONE]: 20},
    paddingInline: {default: 32, [PHONE]: 16},
  },
  caseTop: {display: 'flex', alignItems: 'center', gap: 4, marginBlockEnd: 12},
  caseTopic: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', marginInlineEnd: 'auto'},
  ask: {
    fontSize: {default: 23, [PHONE]: 20},
    lineHeight: {default: '31px', [PHONE]: '27px'},
    letterSpacing: '-0.012em',
    fontWeight: 600,
    textWrap: 'pretty',
  },
  expect: {margin: 0, marginBlockStart: 10, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  expectWord: {fontWeight: 600, color: 'var(--color-text-primary)'},
  answers: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    gap: 16,
    marginBlockStart: 24,
  },
  answer: {
    display: 'flex',
    flexDirection: 'column',
    paddingBlock: 18,
    paddingInline: 20,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: '0 0 0 1px var(--color-border)',
  },
  answerHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBlockEnd: 14},
  answerName: {fontSize: 15, lineHeight: '20px'},
  mark: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  steps: {margin: 0, marginBlockEnd: 14, padding: 0, listStyle: 'none'},
  step: {
    display: 'flex',
    gap: 9,
    alignItems: 'center',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  stepDot: {width: 5, height: 5, borderRadius: '50%', backgroundColor: 'var(--color-text-secondary)', flexShrink: 0},
  noSteps: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  answerText: {margin: 0, fontSize: 15, lineHeight: '25px', flexGrow: 1, textWrap: 'pretty'},
  diff: {
    borderRadius: 4,
    paddingBlock: 1,
    paddingInline: 3,
    marginInline: -1,
    color: 'inherit',
    WebkitBoxDecorationBreak: 'clone',
    boxDecorationBreak: 'clone',
  },
  diffEven: {backgroundColor: 'var(--ev-even-wash)'},
  diffGood: {backgroundColor: 'var(--ev-good-wash)'},
  diffBad: {backgroundColor: 'var(--ev-bad-wash)'},
  answerFoot: {display: 'flex', gap: 16, marginBlockStart: 18, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- score ----
  score: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
    paddingBlock: 24,
    paddingInline: {default: 24, [PHONE]: 16},
    maxWidth: {default: 'none', [NARROW]: 560},
  },
  scoreTitle: {fontSize: 16, lineHeight: '22px'},
  verdicts: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBlockStart: 10},
  verdict: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--ev-even-wash)'},
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  verdictPass: {
    backgroundColor: {default: 'var(--ev-good-wash)', ':hover': 'var(--ev-good-wash)'},
    boxShadow: 'inset 0 0 0 1.5px var(--ev-good)',
    color: 'var(--ev-good)',
  },
  verdictFail: {
    backgroundColor: {default: 'var(--ev-bad-wash)', ':hover': 'var(--ev-bad-wash)'},
    boxShadow: 'inset 0 0 0 1.5px var(--ev-bad)',
    color: 'var(--ev-bad)',
  },
  overruled: {margin: 0, marginBlockStart: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  tags: {display: 'flex', flexDirection: 'column', marginBlockStart: 6, marginInline: -8},
  tag: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) 72px 14px',
    alignItems: 'center',
    columnGap: 10,
    minHeight: 34,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -1,
  },
  tagOn: {fontWeight: 600},
  box: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    height: 18,
    boxSizing: 'border-box',
    borderRadius: 5,
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    color: 'var(--color-on-accent)',
  },
  boxOn: {backgroundColor: 'var(--color-accent)', boxShadow: 'none'},
  tagTrack: {display: 'flex', gap: 2, justifyContent: 'flex-end'},
  tagPip: {width: 6, height: 12, borderRadius: 1.5, backgroundColor: 'var(--ev-bad)'},
  tagCount: {fontSize: 13, textAlign: 'end', color: 'var(--color-text-secondary)', fontWeight: 400},
  keys: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', marginBlockStart: 20},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <rect x="6.500" y="7" width="4" height="6" rx="1.200" />
        <rect x="12" y="7" width="4" height="6" rx="1.200" />
        <rect x="17.500" y="7" width="4" height="6" rx="1.200" />
        <rect x="6.500" y="15" width="4" height="6" rx="1.200" />
        <rect x="12" y="15" width="4" height="6" rx="1.200" opacity="0.4" />
        <rect x="17.500" y="15" width="4" height="6" rx="1.200" />
      </g>
    </svg>
  );
}

interface CaseStripProps {
  groups: {id: Outcome; name: string; cases: EvalCase[]}[];
  openId: number;
  onOpen: (id: number) => void;
}

function CaseStrip({groups, openId, onOpen}: CaseStripProps) {
  return (
    <div>
      <div {...stylex.props(s.strip)} role="group" aria-label={\`Every case: \${BASE} above, \${NEXT} below\`}>
        <div aria-hidden="true" {...stylex.props(s.stripKey)}>
          <span>{BASE}</span>
          <span>{NEXT}</span>
        </div>
        {groups.filter(group => group.cases.length > 0).map(group => (
          <div key={group.id} {...stylex.props(s.group)}>
            <div {...stylex.props(s.cells)}>
              {group.cases.map(item => {
                const isNextPass = group.id === 'pass' || group.id === 'better';
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.topic}
                    aria-label={\`\${item.topic}: \${group.name}\`}
                    aria-current={item.id === openId || undefined}
                    onClick={() => onOpen(item.id)}
                    {...stylex.props(s.cell, item.id === openId && s.cellOn)}>
                    <span {...stylex.props(s.half, item.base.isPass ? s.halfPass : s.halfFail)} />
                    <span {...stylex.props(s.half, isNextPass ? s.halfPass : s.halfFail)} />
                  </button>
                );
              })}
            </div>
            <div {...stylex.props(s.groupName)}>
              <span {...stylex.props(s.groupCount)}>{group.cases.length}</span> {group.name}
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden="true" {...stylex.props(s.stripNote)}>
        {BASE} on top, {NEXT} below
      </div>
    </div>
  );
}

function VerdictMark({isPass}: {isPass: boolean}) {
  return (
    <span {...stylex.props(s.mark, isPass ? s.good : s.bad)}>
      <Icon icon={isPass ? CheckIcon : XIcon} size="sm" color="inherit" />
      {isPass ? 'Pass' : 'Fail'}
    </span>
  );
}

interface AnswerCardProps {
  name: string;
  answer: Answer;
  isPass: boolean;
  tone: 'even' | 'good' | 'bad';
  /** Room for the longer step list, so both answers start on one line. */
  stepRows: number;
}

function AnswerCard({name, answer, isPass, tone, stepRows}: AnswerCardProps) {
  const wash = tone === 'good' ? s.diffGood : tone === 'bad' ? s.diffBad : s.diffEven;
  return (
    <section {...stylex.props(s.answer)} aria-label={name}>
      <div {...stylex.props(s.answerHead)}>
        <Heading level={3} xstyle={s.answerName}>
          {name}
        </Heading>
        <VerdictMark isPass={isPass} />
      </div>
      <ul {...stylex.props(s.steps)} style={{minHeight: stepRows * 20}}>
        {answer.steps.length === 0 && <li {...stylex.props(s.noSteps)}>Used no tools</li>}
        {answer.steps.map(step => (
          <li key={step} {...stylex.props(s.step)}>
            <span {...stylex.props(s.stepDot)} />
            {step}
          </li>
        ))}
      </ul>
      <p {...stylex.props(s.answerText)}>
        {answer.text.map((part, i): ReactNode =>
          typeof part === 'string' ? (
            part
          ) : (
            <mark key={i} {...stylex.props(s.diff, wash)}>
              {part[0]}
            </mark>
          ),
        )}
      </p>
      <div {...stylex.props(s.answerFoot)}>
        <span>{answer.seconds.toFixed(1)} s</span>
        <span>{answer.tokens} tokens</span>
      </div>
    </section>
  );
}

interface ScoreProps {
  item: EvalCase;
  review: Review;
  counts: Record<string, number>;
  onChange: (change: Partial<Review>) => void;
  onSave: () => void;
}

function Score({item, review, counts, onChange, onSave}: ScoreProps) {
  const auto: Verdict = item.next.isPass ? 'pass' : 'fail';
  const isFail = review.verdict === 'fail';
  return (
    <div {...stylex.props(s.score)}>
      <div>
        <Heading level={2} xstyle={s.scoreTitle}>
          Did {NEXT} get it right?
        </Heading>
        <div {...stylex.props(s.verdicts)}>
          <button type="button" aria-pressed={!isFail} onClick={() => onChange({verdict: 'pass', tags: []})} {...stylex.props(s.verdict, !isFail && s.verdictPass)}>
            <Icon icon={CheckIcon} size="sm" color="inherit" />
            Pass
          </button>
          <button type="button" aria-pressed={isFail} onClick={() => onChange({verdict: 'fail'})} {...stylex.props(s.verdict, isFail && s.verdictFail)}>
            <Icon icon={XIcon} size="sm" color="inherit" />
            Fail
          </button>
        </div>
        {review.verdict !== auto && (
          <p {...stylex.props(s.overruled)}>The automatic check said {auto}. Your score counts.</p>
        )}
      </div>
      {isFail && (
        <div>
          <Heading level={2} xstyle={s.scoreTitle}>
            What went wrong?
          </Heading>
          <div {...stylex.props(s.tags)}>
            {TAGS.map(tag => {
              const isOn = review.tags.includes(tag);
              const count = counts[tag] ?? 0;
              return (
                <button
                  key={tag}
                  type="button"
                  role="checkbox"
                  aria-checked={isOn}
                  aria-label={\`\${tag}, \${count} in this run\`}
                  onClick={() => onChange({tags: isOn ? review.tags.filter(t => t !== tag) : [...review.tags, tag]})}
                  {...stylex.props(s.tag, isOn && s.tagOn)}>
                  <span {...stylex.props(s.box, isOn && s.boxOn)}>{isOn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}</span>
                  <span>{tag}</span>
                  <span {...stylex.props(s.tagTrack)}>
                    {Array.from({length: count}, (_, i) => (
                      <span key={i} {...stylex.props(s.tagPip)} />
                    ))}
                  </span>
                  <span {...stylex.props(s.tagCount)}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <TextArea
        label="Note"
        placeholder={isFail ? 'What should it have done?' : 'Anything worth keeping?'}
        rows={3}
        value={review.note}
        onChange={note => onChange({note})}
      />
      <Button
        label={review.isSaved ? 'Saved, go to next' : 'Save and go to next'}
        variant="primary"
        size="lg"
        width="100%"
        isDisabled={isFail && review.tags.length === 0}
        onClick={onSave}
      />
    </div>
  );
}

// ============= PAGE =============

export default function EvalTriageWorkbench() {
  const isWide = !useMediaQuery(MID.replace('@media ', ''));
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [reviews, setReviews] = useState<Record<number, Review>>(() =>
    Object.fromEntries(CASES.map(item => [item.id, firstReview(item)])),
  );
  const [openId, setOpenId] = useState(1);

  const groups = useMemo(
    () => GROUPS.map(group => ({...group, cases: CASES.filter(item => outcomeOf(item, reviews[item.id]) === group.id)})),
    [reviews],
  );
  const order = groups.flatMap(group => group.cases);
  const position = order.findIndex(item => item.id === openId);
  const item = order[position];
  const review = reviews[openId];
  const outcome = outcomeOf(item, review);

  const basePass = CASES.filter(c => c.base.isPass).length;
  const nextPass = CASES.filter(c => reviews[c.id].verdict === 'pass').length;
  const baseRate = percent(basePass, CASES.length);
  const nextRate = percent(nextPass, CASES.length);
  const delta = nextRate - baseRate;
  const saved = CASES.filter(c => reviews[c.id].isSaved).length;

  const counts: Record<string, number> = {};
  for (const {tags, verdict} of Object.values(reviews)) {
    if (verdict === 'fail') for (const tag of tags) counts[tag] = (counts[tag] ?? 0) + 1;
  }

  const change = (patch: Partial<Review>) =>
    setReviews(all => ({...all, [openId]: {...all[openId], isSaved: false, ...patch}}));
  const move = (by: number) => setOpenId(order[(position + by + order.length) % order.length].id);
  const save = () => {
    change({isSaved: true});
    // A new score can move this case to another group, so go by what is unread.
    const next = order.find(c => c.id !== openId && !reviews[c.id].isSaved);
    if (next) setOpenId(next.id);
    else move(1);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || target.closest('input, textarea, [contenteditable]')) return;
      if (event.key === 'j') move(1);
      else if (event.key === 'k') move(-1);
      else if (event.key === 'p') change({verdict: 'pass', tags: []});
      else if (event.key === 'f') change({verdict: 'fail'});
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const stepRows = isPhone ? 0 : Math.max(1, item.base.steps.length, item.next.steps.length);

  const run = (
    <div {...stylex.props(s.run, isNarrow ? s.runLineBelow : s.runLine)}>
      <div {...stylex.props(s.rates)}>
        <span {...stylex.props(s.rate)}>{nextRate}%</span>
        <span {...stylex.props(s.rateWords)}>
          <span {...stylex.props(s.rateDelta, delta < 0 ? s.bad : delta > 0 ? s.good : s.even)}>
            {delta === 0 ? 'No change' : \`\${Math.abs(delta)} points \${delta < 0 ? 'worse' : 'better'}\`}
          </span>
          {BASE} passes {baseRate}%
        </span>
      </div>
      <CaseStrip groups={groups} openId={openId} onOpen={setOpenId} />
    </div>
  );

  const score = <Score key={openId} item={item} review={review} counts={counts} onChange={change} onSave={save} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div style={{paddingInline: 16, paddingBlock: 16}}>
              <div {...stylex.props(s.header)}>
                <div {...stylex.props(s.brand)}>
                  <Mark />
                  <Heading level={1} xstyle={s.brandName}>
                    Can {NEXT} ship?
                  </Heading>
                  <span {...stylex.props(s.runName)}>Support agent, {CASES.length} cases</span>
                </div>
                <div {...stylex.props(s.progress)}>
                  <span>
                    {saved} of {CASES.length} read
                  </span>
                  <span {...stylex.props(s.progressTrack)}>
                    <span {...stylex.props(s.progressFill(\`\${percent(saved, CASES.length)}%\`))} />
                  </span>
                </div>
              </div>
            </div>
            {!isNarrow && run}
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={272} padding={0} label="Cases">
              <nav {...stylex.props(s.queue)} aria-label="Cases">
                {groups.map(group =>
                  group.cases.length === 0 ? null : (
                    <div key={group.id}>
                      <div {...stylex.props(s.queueHead)}>{group.rows}</div>
                      <ul {...stylex.props(s.queueRows)}>
                        {group.cases.map(c => (
                          <li key={c.id}>
                            <button type="button" aria-current={c.id === openId || undefined} onClick={() => setOpenId(c.id)} {...stylex.props(s.queueRow, c.id === openId && s.queueOn)}>
                              <span {...stylex.props(s.queueName)}>{c.topic}</span>
                              {reviews[c.id].isSaved && (
                                <span {...stylex.props(s.queueDone)}>
                                  <Icon icon={CheckIcon} size="sm" color="inherit" label="Read" />
                                </span>
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ),
                )}
              </nav>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Case">
            {isNarrow && run}
            <article {...stylex.props(s.case)}>
              <div {...stylex.props(s.caseTop)}>
                <span {...stylex.props(s.caseTopic)}>
                  {item.topic}, {position + 1} of {order.length}
                </span>
                <IconButton label="Previous case" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => move(-1)} />
                <IconButton label="Next case" variant="ghost" icon={<Icon icon={ArrowRightIcon} size="sm" />} onClick={() => move(1)} />
              </div>
              <Heading level={2} xstyle={s.ask}>
                {item.ask}
              </Heading>
              <p {...stylex.props(s.expect)}>
                <span {...stylex.props(s.expectWord)}>Should:</span> {item.expect}
              </p>
              <div {...stylex.props(s.answers)}>
                <AnswerCard stepRows={stepRows} name={BASE} answer={item.base} isPass={item.base.isPass} tone={item.base.isPass || outcome === 'pass' ? 'even' : 'bad'} />
                <AnswerCard
                  stepRows={stepRows}
                  name={NEXT}
                  answer={item.next}
                  isPass={review.verdict === 'pass'}
                  tone={review.verdict === 'fail' ? 'bad' : outcome === 'better' ? 'good' : 'even'}
                />
              </div>
              {!isNarrow && (
                <div {...stylex.props(s.keys)}>
                  <Kbd keys="j" /> <Kbd keys="k" /> next and previous <span style={{width: 10}} /> <Kbd keys="p" /> <Kbd keys="f" /> pass or fail
                </div>
              )}
            </article>
            {isNarrow && score}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={332} padding={0} label="Your score" style={{backgroundColor: 'var(--color-background-surface)'}}>
              {score}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};