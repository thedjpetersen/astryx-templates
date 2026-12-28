var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Radiology Prior Auth Workbench: prove to an insurer that a scan is needed.
 *
 * Frame: LayoutHeader (mark, how many are left) | LayoutPanel start 272: requests,
 * soonest answer first | LayoutContent: the scan and how well it suits the problem,
 * then the doctor's note beside the insurer's questions, joined by lines from the
 * words to the question they answer | footer: the pages going out, the odds, Send.
 *
 * One map of question to proof drives everything: the ticks, the lines, the pages
 * in the packet, the odds and the marks in the queue. Proof that doesn't answer a
 * question is kept but flagged, so a wrong pick is visible and never silent.
 *
 * Responsive contract:
 * - >=1180px: queue, note and questions side by side, with the joining lines.
 * - <1180px: questions sit above the note and the lines are dropped.
 * - <820px: the queue becomes a picker; the packet pages fold into a count.
 *
 * Container policy: the note is the one sheet of paper; everything else is rows.
 *
 * Color policy: deep cyan for the brand and for proof. Amber marks a question with
 * no proof yet, red marks proof that doesn't fit. Each also has a sign and words.
 *
 * Fixture policy: invented patients, notes and insurers; scans are drawn, not loaded.
 */

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {SendIcon, XIcon} from 'lucide-react';

// ============= REQUESTS =============

type Part = 'spine' | 'knee' | 'head' | 'chest' | 'shoulder';

/** Words in the note or a page in the chart that could be proof. */
interface Proof {
  id: string;
  text: string;
  /** The question it answers, if any. */
  answers?: string;
}

interface Paper extends Proof {
  date: string;
  pages: number;
}

interface Question {
  id: string;
  text: string;
  /** Points towards approval. */
  weight: number;
}

interface Request {
  id: string;
  patient: string;
  age: number;
  scan: string;
  part: Part;
  insurer: string;
  due: string;
  doctor: string;
  noteDate: string;
  /** 1 to 9: how well this scan suits the problem. */
  fit: number;
  fitWhy: string;
  /** Paragraphs of plain words and possible proof. */
  note: (string | Proof)[][];
  papers: Paper[];
  questions: Question[];
  /** Proof already joined when the request arrives. */
  joined: Record<string, string>;
}

const REQUESTS: Request[] = [
  {
    id: 'r1',
    patient: 'Marcus Tull',
    age: 47,
    scan: 'Lower back MRI',
    part: 'spine',
    insurer: 'Northfield Health',
    due: 'Today',
    doctor: 'Dr. Ferrante',
    noteDate: 'Mar 4',
    fit: 8,
    fitWhy: 'Leg pain with weakness that hasn’t settled in six weeks.',
    note: [
      ['Mr. Tull is a roofer. He has had ', {id: 'a1', text: 'low back pain going down the left leg for nine weeks', answers: 'q1'}, '. It wakes him at night and he has stopped climbing ladders.'],
      ['He went to ', {id: 'a2', text: 'eight physical therapy visits between January 6 and February 24', answers: 'q2'}, ' and kept up the exercises at home. He also took ', {id: 'a3', text: 'naproxen twice a day for a month without relief', answers: 'q3'}, '.'],
      ['On exam, ', {id: 'a4', text: 'the left ankle reflex is missing and the big toe is weak', answers: 'q4'}, '. ', {id: 'a5', text: 'No fever, no weight loss'}, ', and no trouble with bladder or bowel.'],
      ['Plan: MRI of the lower back without contrast. If a disc is pressing on the nerve, refer for an injection.'],
    ],
    papers: [
      {id: 'd1', text: 'X-ray report', date: 'Feb 26', pages: 1, answers: 'q5'},
      {id: 'd2', text: 'Blood tests', date: 'Jan 12', pages: 2},
    ],
    questions: [
      {id: 'q1', text: 'Has the pain lasted six weeks or more?', weight: 16},
      {id: 'q2', text: 'Did they do six weeks of physical therapy?', weight: 24},
      {id: 'q3', text: 'Did they try pain medicine?', weight: 10},
      {id: 'q4', text: 'Does the exam point to a pinched nerve?', weight: 18},
      {id: 'q5', text: 'Is there an X-ray from the last 60 days?', weight: 12},
    ],
    joined: {q1: 'a1', q3: 'a3', q4: 'a4'},
  },
  {
    id: 'r2',
    patient: 'Priya Anand',
    age: 29,
    scan: 'Knee MRI',
    part: 'knee',
    insurer: 'Harbor Mutual',
    due: 'Tomorrow',
    doctor: 'Dr. Osei',
    noteDate: 'Mar 3',
    fit: 9,
    fitWhy: 'A twisting injury and a knee that locks.',
    note: [
      ['Ms. Anand ', {id: 'b1', text: 'twisted her right knee at soccer on February 2 and heard a pop', answers: 'q1'}, '. It swelled within the hour.'],
      ['Since then ', {id: 'b2', text: 'the knee locks two or three times a week', answers: 'q2'}, ' and gives way on stairs. She has used ', {id: 'b3', text: 'a brace and ice, and rested it for four weeks', answers: 'q4'}, '.'],
      ['On exam there is a small amount of fluid. ', {id: 'b4', text: 'The twist test for a torn cartilage is positive', answers: 'q3'}, '. She walks with a slight limp.'],
    ],
    papers: [{id: 'd3', text: 'X-ray report', date: 'Feb 3', pages: 1}],
    questions: [
      {id: 'q1', text: 'Was there an injury?', weight: 18},
      {id: 'q2', text: 'Does the knee lock or give way?', weight: 22},
      {id: 'q3', text: 'Does the exam point to a tear?', weight: 24},
      {id: 'q4', text: 'Did they rest it for four weeks?', weight: 14},
    ],
    joined: {q1: 'b1', q2: 'b2', q3: 'b4'},
  },
  {
    id: 'r3',
    patient: 'Greta Holm',
    age: 61,
    scan: 'Head MRI',
    part: 'head',
    insurer: 'Northfield Health',
    due: 'Thu, Mar 7',
    doctor: 'Dr. Lindqvist',
    noteDate: 'Mar 1',
    fit: 7,
    fitWhy: 'A new kind of headache after 50.',
    note: [
      ['Mrs. Holm has ', {id: 'c1', text: 'a new daily headache that began five weeks ago', answers: 'q1'}, '. She has never had headaches before.'],
      ['It is worse lying down. ', {id: 'c2', text: 'Her sight blurs for a few seconds when she bends over', answers: 'q2'}, '. ', {id: 'c3', text: 'Her blood pressure is 128 over 76'}, '.'],
      ['The eye exam was put off because the clinic was full. I would like the scan before she travels on March 20.'],
    ],
    papers: [{id: 'd4', text: 'Blood tests', date: 'Feb 28', pages: 1, answers: 'q4'}],
    questions: [
      {id: 'q1', text: 'Is this a new headache after age 50?', weight: 26},
      {id: 'q2', text: 'Is there a warning sign, such as blurred sight?', weight: 24},
      {id: 'q3', text: 'Has someone looked at the back of the eye?', weight: 18},
      {id: 'q4', text: 'Are the inflammation blood tests done?', weight: 12},
    ],
    joined: {q1: 'c1'},
  },
  {
    id: 'r4',
    patient: 'Walter Brandt',
    age: 68,
    scan: 'Chest CT',
    part: 'chest',
    insurer: 'Summit Care',
    due: 'Fri, Mar 8',
    doctor: 'Dr. Adeyemi',
    noteDate: 'Feb 29',
    fit: 9,
    fitWhy: 'A yearly check that is due, for someone who smoked for years.',
    note: [
      ['Mr. Brandt is here for his yearly visit. He ', {id: 'e1', text: 'smoked a pack a day for 34 years and quit in 2018', answers: 'q2'}, '. ', {id: 'e2', text: 'He has no cough and has not lost weight', answers: 'q3'}, '.'],
      ['We ', {id: 'e3', text: 'talked through the good and the harm of a yearly scan and he wants it', answers: 'q4'}, '. His last one was fourteen months ago.'],
    ],
    papers: [{id: 'd5', text: 'Last CT report', date: 'Jan 4, 2023', pages: 2}, {id: 'd6', text: 'Registration form', date: 'Feb 29', pages: 1, answers: 'q1'}],
    questions: [
      {id: 'q1', text: 'Is the patient between 50 and 80?', weight: 20},
      {id: 'q2', text: 'Did they smoke enough, and quit under 15 years ago?', weight: 26},
      {id: 'q3', text: 'Are they free of symptoms?', weight: 16},
      {id: 'q4', text: 'Did the doctor talk it through with them?', weight: 18},
    ],
    joined: {q1: 'd6', q2: 'e1', q3: 'e2', q4: 'e3'},
  },
  {
    id: 'r5',
    patient: 'Rosa Dias',
    age: 55,
    scan: 'Shoulder MRI',
    part: 'shoulder',
    insurer: 'Harbor Mutual',
    due: 'Mon, Mar 11',
    doctor: 'Dr. Osei',
    noteDate: 'Mar 5',
    fit: 5,
    fitWhy: 'Often settles without a scan. An ultrasound may do.',
    note: [
      ['Mrs. Dias has ', {id: 'f1', text: 'right shoulder pain since the middle of February', answers: 'q1'}, ', worse when she reaches overhead. She paints houses.'],
      ['She has tried ', {id: 'f2', text: 'ibuprofen most days', answers: 'q3'}, '. We have not started therapy yet. ', {id: 'f3', text: 'She can lift the arm fully but it hurts'}, '.'],
    ],
    papers: [{id: 'd7', text: 'X-ray report', date: 'Mar 5', pages: 1, answers: 'q4'}],
    questions: [
      {id: 'q1', text: 'How long has it hurt?', weight: 10},
      {id: 'q2', text: 'Did they do six weeks of physical therapy?', weight: 28},
      {id: 'q3', text: 'Did they try pain medicine?', weight: 14},
      {id: 'q4', text: 'Is there an X-ray from the last 60 days?', weight: 16},
    ],
    joined: {q1: 'f1'},
  },
];

// ============= RULES =============

interface Work {
  /** Question id to proof id. */
  joined: Record<string, string>;
  asked: string[];
  isSent: boolean;
}

const START: Record<string, Work> = Object.fromEntries(REQUESTS.map(one => [one.id, {joined: one.joined, asked: [], isSent: false}]));

function proofsOf(request: Request): Proof[] {
  const words = request.note.flat().filter((bit): bit is Proof => typeof bit !== 'string');
  return [...words, ...request.papers];
}

type Standing = 'proven' | 'wrong' | 'asked' | 'open';

function standing(request: Request, work: Work, questionId: string): Standing {
  const proofId = work.joined[questionId];
  if (!proofId) return work.asked.includes(questionId) ? 'asked' : 'open';
  return proofsOf(request).find(one => one.id === proofId)?.answers === questionId ? 'proven' : 'wrong';
}

function oddsOf(request: Request, work: Work): number {
  const total = request.questions.reduce((sum, one) => sum + one.weight, 0);
  const won = request.questions.reduce((sum, one) => sum + (standing(request, work, one.id) === 'proven' ? one.weight : 0), 0);
  const wrong = request.questions.filter(one => standing(request, work, one.id) === 'wrong').length;
  return Math.max(4, Math.round(8 + (won / total) * 72 + request.fit * 2 - wrong * 8));
}

function fitWord(fit: number): string {
  if (fit >= 7) return 'The right scan';
  return fit >= 4 ? 'Maybe the right scan' : 'Likely the wrong scan';
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0B6B80, #72CFE2)',
  '--color-text-accent': 'light-dark(#0B6B80, #72CFE2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04252D)',
  '--color-accent-muted': 'light-dark(#E4F3F6, #12303A)',
  '--color-background-body': 'light-dark(#FFFFFF, #0F1315)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0F1315)',
  '--color-text-secondary': 'light-dark(#58666B, #A0ACB1)',
  '--auth-desk': 'light-dark(#F4F6F6, #0A0D0F)',
  '--auth-paper': 'light-dark(#FFFFFF, #181D20)',
  '--auth-mark': 'light-dark(#CDEBF1, #174552)',
  '--auth-loose': 'light-dark(#EDF1F2, #252C30)',
  '--auth-amber': 'light-dark(#8A5200, #F2BA66)',
  '--auth-amber-soft': 'light-dark(#FDF0D9, #38290F)',
  '--auth-red': 'light-dark(#B3322A, #FF9A90)',
  '--auth-red-mark': 'light-dark(#FADCD8, #4E2421)',
  '--auth-off': 'light-dark(#DCE2E4, #2A3236)',
} as CSSProperties;

const NO_LINES = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 819px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap', marginInlineEnd: 'auto'},
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  ink: (color: string) => ({color}),
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- queue ----
  list: {margin: 0, padding: 0, listStyle: 'none'},
  queue: {paddingInline: 8, paddingBlock: 12},
  row: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 11,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8},
  rowName: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  rowNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  pips: {display: 'flex', columnGap: 4, marginBlockStart: 8},
  pip: {flexGrow: 1, height: 4, borderRadius: 2, backgroundColor: 'var(--auth-off)'},
  pipOn: {backgroundColor: 'var(--color-accent)'},
  pipWrong: {backgroundColor: 'var(--auth-red)'},
  picker: {paddingInline: 16, paddingBlockStart: 14, backgroundColor: 'var(--color-background-body)'},

  // ---- order ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  order: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 14, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  scan: {flexShrink: 0, borderRadius: 10, overflow: 'hidden'},
  orderWords: {flexGrow: 1, flexBasis: 220, minWidth: 0},
  orderName: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  about: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  fit: {width: {default: 340, [PHONE]: '100%'}},
  fitTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  fitScale: {display: 'grid', gridTemplateColumns: 'repeat(9, minmax(0, 1fr))', gap: 3, marginBlock: 6},
  fitStep: {height: 8, borderRadius: 2, backgroundColor: 'var(--auth-off)'},
  fitOn: {backgroundColor: 'var(--color-accent)'},
  fitMaybe: {backgroundColor: 'var(--auth-amber)'},

  // ---- desk ----
  desk: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.12fr) minmax(0, 1fr)', [NO_LINES]: 'minmax(0, 1fr)'},
    columnGap: 84,
    rowGap: 20,
    alignItems: 'start',
    flexGrow: 1,
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 20,
    backgroundColor: 'var(--auth-desk)',
  },
  paper: {
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 20},
    paddingBlock: {default: 26, [PHONE]: 20},
    borderRadius: 4,
    backgroundColor: 'var(--auth-paper)',
    boxShadow: '0 1px 2px rgba(10, 30, 36, 0.10), 0 6px 20px rgba(10, 30, 36, 0.07)',
    order: {default: 0, [NO_LINES]: 1},
  },
  paperHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBlockEnd: 10},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  words: {margin: 0, marginBlockEnd: 14, fontSize: 16, lineHeight: '27px', textWrap: 'pretty'},
  proof: {
    paddingBlock: 2,
    paddingInline: 2,
    marginInline: -1,
    borderRadius: 4,
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    transitionProperty: 'background-color',
    transitionDuration: {default: '140ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  proofOn: {backgroundColor: 'var(--auth-mark)'},
  proofWrong: {backgroundColor: 'var(--auth-red-mark)'},
  proofReady: {backgroundColor: {default: 'var(--auth-loose)', ':hover': 'var(--auth-mark)'}, cursor: 'pointer', textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: 'var(--color-accent)', textUnderlineOffset: 4},
  sheetReady: {backgroundColor: {default: 'var(--auth-loose)', ':hover': 'var(--auth-mark)'}, cursor: 'pointer'},
  papers: {display: 'flex', flexWrap: 'wrap', gap: 10, marginBlockStart: 22, paddingBlockStart: 18, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sheet: {display: 'flex', alignItems: 'center', columnGap: 10, minHeight: 52, paddingInlineStart: 8, paddingInlineEnd: 14, borderWidth: 0, borderRadius: 8, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', textAlign: 'start', cursor: 'default', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},

  // ---- questions ----
  asks: {minWidth: 0, order: 0, paddingBlockStart: 6},
  asksHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBlockEnd: 4},
  ask: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 76,
    paddingBlock: 10,
    boxSizing: 'border-box',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  askOn: {backgroundColor: 'var(--color-accent-muted)', marginInline: -12, paddingInline: 12, borderRadius: 10, borderBottomColor: 'transparent'},
  askText: {fontSize: 15, lineHeight: '21px', fontWeight: 600, textWrap: 'pretty'},
  askNote: {display: 'block', marginBlockStart: 1, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  askActs: {display: 'flex', columnGap: 4},
  lines: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'},
  tip: {position: 'sticky', insetBlockStart: 8, zIndex: 3, display: 'flex', alignItems: 'center', columnGap: 8, marginBlockEnd: 14, paddingBlock: 6, paddingInlineStart: 14, paddingInlineEnd: 6, borderRadius: 10, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: 14, lineHeight: '20px'},
  tipClose: {display: 'grid', placeItems: 'center', width: 28, height: 28, padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: 14, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, color: 'inherit', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-on-accent)'}},
  tipWords: {flexGrow: 1},

  // ---- packet ----
  packet: {display: 'flex', alignItems: 'center', columnGap: 20, minHeight: 72, boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  pages: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', columnGap: 18, flexGrow: 1, minWidth: 0},
  pageItem: {display: 'flex', alignItems: 'center', columnGap: 8, fontSize: 13, lineHeight: '17px', whiteSpace: 'nowrap'},
  odds: {marginInlineStart: {default: 'auto', [PHONE]: 0}, marginInlineEnd: {default: 0, [PHONE]: 'auto'}, textAlign: {default: 'end', [PHONE]: 'start'}},
  oddsBig: {display: 'block', fontSize: 22, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.015em'},
});

// ============= DRAWINGS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round">
        <circle cx="14" cy="14" r="7" />
        <path d="M14 7a10 10 0 0 1 0 14M7.500 11.500h13M7.500 16.500h13" strokeWidth="1.400" />
      </g>
    </svg>
  );
}

/** A drawn slice for each body part, light on black like a real one. */
function Scan({part}: {part: Part}) {
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true" {...stylex.props(s.scan)}>
      <rect width="72" height="72" fill="#07090A" />
      {part === 'spine' && (
        <>
          <path d="M44 -2C54 16 56 34 48 52S46 70 48 74H74V-2Z" fill="#2B3134" />
          <path d="M42 -2C50 16 51 34 44 52S42 68 43 74" fill="none" stroke="#7C878B" strokeWidth="5" />
          {[
            [24, 4, 6],
            [27, 17, 4],
            [28, 30, 1],
            [26, 43, -7],
            [22, 56, -16],
          ].map(([x, y, turn]) => (
            <rect key={y} x={x - 9} y={y} width="19" height="10" rx="2.500" fill="#B9C2C5" transform={\`rotate(\${turn} \${x} \${y + 5})\`} />
          ))}
          <path d="M20 53.500 39 50.500q4-1 4.500 2-1 3-5 2.500L21 57Z" fill="#E8EEF0" />
          <circle cx="42" cy="52.500" r="8" fill="none" stroke="#72CFE2" strokeWidth="1.500" />
        </>
      )}
      {part === 'knee' && (
        <>
          <path d="M14 -2h26c-1 14 1 20 6 26 4 6 0 14-8 13-6-1-8-3-13-2-9 2-17-3-15-13 2-8 4-14 4-24Z" fill="#AEB8BB" />
          <path d="M12 44c10-4 24-3 34 1 2 9-5 12-5 29H18c0-15-8-20-6-30Z" fill="#9BA6AA" />
          <path d="M54 16q8 6 4 18-7-2-7-9t3-9Z" fill="#C8D0D2" />
          <path d="M13 40q8-4 14 0M34 39q7-3 13 2" stroke="#E8EEF0" strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="39" cy="40" r="8" fill="none" stroke="#72CFE2" strokeWidth="1.500" />
        </>
      )}
      {part === 'head' && (
        <>
          <ellipse cx="36" cy="36" rx="26" ry="31" fill="#D8DFE1" />
          <ellipse cx="36" cy="36" rx="22.500" ry="27.500" fill="#14181A" />
          <ellipse cx="36" cy="36" rx="20.500" ry="25.500" fill="#7F8B8F" />
          <path d="M36 11v50M20 24q6 3 10-2M18 36q7-3 11 1M20 48q6-4 11 0M52 24q-6 3-10-2M54 36q-7-3-11 1M52 48q-6-4-11 0" stroke="#4A5357" strokeWidth="1.700" fill="none" strokeLinecap="round" />
          <path d="M33 28q-6 6-1 16 2-7 1-16ZM39 28q6 6 1 16-2-7-1-16Z" fill="#14181A" />
        </>
      )}
      {part === 'chest' && (
        <>
          <ellipse cx="36" cy="38" rx="33" ry="25" fill="#79858A" />
          <path d="M31 19c-12-2-23 7-23 20 0 11 8 17 17 15 6-2 7-8 6-17ZM42 19c11-2 22 7 22 20 0 11-8 17-16 15-6-2-8-8-7-17Z" fill="#101415" />
          <path d="M31 30q8-9 12 1 5 10-3 14-8 2-9-6Z" fill="#B9C2C5" />
          <circle cx="36" cy="56" r="5" fill="#E8EEF0" />
          <path d="M14 34q6 1 10 6M18 46q4-3 8-2M58 34q-6 1-9 6M54 46q-4-3-7-2" stroke="#59646A" strokeWidth="1.200" fill="none" />
        </>
      )}
      {part === 'shoulder' && (
        <>
          <path d="M-2 40Q14 20 40 14q22 0 26 18l8 42H40Q34 56 -2 60Z" fill="#33393C" />
          <circle cx="45" cy="33" r="13.500" fill="#B9C2C5" />
          <path d="M40 44h14l6 30H46Z" fill="#A3AEB2" />
          <path d="M8 34q14-4 23-1 3 6 0 13-12 1-20 14Z" fill="#96A2A6" />
          <path d="M22 20q14-7 28-4" stroke="#D8DFE1" strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="50" cy="21" r="8" fill="none" stroke="#72CFE2" strokeWidth="1.500" />
        </>
      )}
    </svg>
  );
}

function Sheet({isOn}: {isOn: boolean}) {
  return (
    <svg width="26" height="34" viewBox="0 0 26 34" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M1 3a2 2 0 0 1 2-2h14l8 8v22a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2Z" fill={isOn ? 'var(--auth-mark)' : 'var(--auth-paper)'} stroke={isOn ? 'var(--color-accent)' : 'var(--color-border-emphasized)'} />
      <path d="M17 1v6a2 2 0 0 0 2 2h6M6 15h13M6 20h13M6 25h8" fill="none" stroke={isOn ? 'var(--color-accent)' : 'var(--color-border-emphasized)'} strokeWidth="1.300" strokeLinecap="round" />
    </svg>
  );
}

function Sign({state}: {state: Standing}) {
  const label = {proven: 'Proven', wrong: 'Doesn’t fit', asked: 'Asked', open: 'No proof yet'}[state];
  const ink = {proven: 'var(--color-accent)', wrong: 'var(--auth-red)', asked: 'var(--auth-amber)', open: 'var(--auth-amber)'}[state];
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" role="img" aria-label={label}>
      {state === 'proven' || state === 'wrong' ? <circle cx="10" cy="10" r="9" fill={ink} /> : <circle cx="10" cy="10" r="8" fill="none" stroke={ink} strokeWidth="1.750" strokeDasharray={state === 'open' ? '3.200 2.600' : undefined} />}
      {state === 'proven' && <path d="m6 10.300 2.700 2.700 5.300-5.700" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      {state === 'wrong' && <path d="m7 7 6 6m0-6-6 6" stroke="var(--color-background-body)" strokeWidth="2" strokeLinecap="round" />}
      {state === 'asked' && <path d="M10 6v4.300l2.600 1.700" fill="none" stroke={ink} strokeWidth="1.750" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

// ============= DESK =============

interface Line {
  id: string;
  d: string;
  bracket: string;
  isWrong: boolean;
}

interface DeskProps {
  request: Request;
  work: Work;
  hasLines: boolean;
  onJoin: (questionId: string, proofId: string | null) => void;
  onAsk: (questionId: string) => void;
}

function Desk({request, work, hasLines, onJoin, onAsk}: DeskProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const desk = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLElement>(null);
  const spots = useRef(new Map<string, HTMLElement>());
  const active = request.questions.find(one => one.id === activeId);
  const usedBy = (proofId: string) => request.questions.find(one => work.joined[one.id] === proofId);

  const measure = useCallback(() => {
    const box = desk.current?.getBoundingClientRect();
    const sheet = paper.current?.getBoundingClientRect();
    if (!box || !sheet || !hasLines) {
      setLines([]);
      return;
    }
    const edge = sheet.right - box.left;
    const found = request.questions.flatMap((question, i) => {
      const proofId = work.joined[question.id];
      const from = proofId ? spots.current.get(proofId)?.getBoundingClientRect() : undefined;
      const to = spots.current.get(question.id)?.getBoundingClientRect();
      if (!from || !to) return [];
      const top = from.top - box.top + 2;
      const bottom = from.bottom - box.top - 2;
      const y1 = (top + bottom) / 2;
      const y2 = to.top - box.top + to.height / 2;
      const x2 = to.left - box.left - 14;
      const x1 = edge - 12;
      const lean = 36 + i * 2;
      return [{id: question.id, d: \`M\${x1} \${y1}C\${x1 + lean} \${y1} \${x2 - lean} \${y2} \${x2} \${y2}\`, bracket: \`M\${x1 - 5} \${top}h5V\${bottom}h-5\`, isWrong: standing(request, work, question.id) === 'wrong'}];
    });
    setLines(found);
  }, [hasLines, request, work]);

  // Lines are drawn between measured words, so they follow every reflow.
  useLayoutEffect(measure, [measure, activeId]);
  useEffect(() => {
    if (!desk.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(desk.current);
    return () => observer.disconnect();
  }, [measure]);

  const keep = (id: string) => (element: HTMLElement | null) => {
    if (element) spots.current.set(id, element);
    else spots.current.delete(id);
  };
  const choose = (proofId: string) => {
    if (!activeId) return;
    onJoin(activeId, proofId);
    setActiveId(null);
  };
  const look = (questionId: string) => {
    setActiveId(questionId);
    if (!hasLines) paper.current?.scrollIntoView({block: 'start'});
  };

  const drawProof = (proof: Proof) => {
    const owner = usedBy(proof.id);
    const isWrong = owner !== undefined && standing(request, work, owner.id) === 'wrong';
    return (
      // A real button can't wrap across lines like the words around it, so this is a span with button behavior.
      <span
        key={proof.id}
        ref={keep(proof.id)}
        role={active ? 'button' : undefined}
        tabIndex={active ? 0 : undefined}
        onClick={() => choose(proof.id)}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          choose(proof.id);
        }}
        {...stylex.props(s.proof, owner !== undefined && s.proofOn, isWrong && s.proofWrong, active !== undefined && owner === undefined && s.proofReady)}
      >
        {proof.text}
      </span>
    );
  };

  const noteFor = (question: Question, state: Standing): string => {
    const proof = proofsOf(request).find(one => one.id === work.joined[question.id]);
    if (state === 'proven') return request.papers.some(one => one.id === proof?.id) ? \`\${proof?.text} attached\` : 'Marked in the note';
    if (state === 'wrong') return 'That doesn’t answer this question';
    if (state === 'asked') return \`Waiting for \${request.doctor} to add it\`;
    return 'No proof yet';
  };

  return (
    <div ref={desk} {...stylex.props(s.desk)}>
      <article ref={paper} aria-label="Doctor’s note" {...stylex.props(s.paper)}>
        {active && (
          <div role="status" {...stylex.props(s.tip)}>
            <span {...stylex.props(s.tipWords)}>Pick the words or page that answer “{active.text}”</span>
            <button type="button" aria-label="Stop looking" onClick={() => setActiveId(null)} {...stylex.props(s.tipClose)}>
              <Icon icon={XIcon} size="sm" color="inherit" />
            </button>
          </div>
        )}
        <div {...stylex.props(s.paperHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            {request.doctor}’s note
          </Heading>
          <span {...stylex.props(s.note)}>{request.noteDate}</span>
        </div>
        {request.note.map((bits, i) => (
          <p key={i} {...stylex.props(s.words)}>
            {bits.map(bit => (typeof bit === 'string' ? bit : drawProof(bit)))}
          </p>
        ))}
        <div {...stylex.props(s.papers)}>
          {request.papers.map(one => {
            const owner = usedBy(one.id);
            return (
              <button
                key={one.id}
                ref={keep(one.id)}
                type="button"
                tabIndex={active ? 0 : -1}
                onClick={() => choose(one.id)}
                {...stylex.props(s.sheet, active !== undefined && owner === undefined && s.sheetReady)}
              >
                <Sheet isOn={owner !== undefined} />
                <span>
                  <span {...stylex.props(s.rowName)}>{one.text}</span>
                  <span {...stylex.props(s.rowNote)}>{one.date}</span>
                </span>
              </button>
            );
          })}
        </div>
      </article>

      <section aria-label="Insurer’s questions" {...stylex.props(s.asks)}>
        <div {...stylex.props(s.asksHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            {request.insurer} asks
          </Heading>
        </div>
        <ul {...stylex.props(s.list)}>
          {request.questions.map(question => {
            const state = standing(request, work, question.id);
            const hasAnswer = proofsOf(request).some(one => one.answers === question.id);
            const isActive = question.id === activeId;
            return (
              <li key={question.id} ref={keep(question.id)} {...stylex.props(s.ask, isActive && s.askOn)}>
                <Sign state={state} />
                <span>
                  <span {...stylex.props(s.askText)}>{question.text}</span>
                  <span {...stylex.props(s.askNote, state === 'wrong' && s.ink('var(--auth-red)'), (state === 'open' || state === 'asked') && s.ink('var(--auth-amber)'))}>{noteFor(question, state)}</span>
                </span>
                {!work.isSent && (
                  <span {...stylex.props(s.askActs)}>
                    {(state === 'proven' || state === 'wrong') && <IconButton label={\`Remove proof for: \${question.text}\`} variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onJoin(question.id, null)} />}
                    {state === 'open' && !hasAnswer && <Button label="Ask doctor" variant="secondary" size="sm" onClick={() => onAsk(question.id)} />}
                    {(state === 'open' || state === 'asked') && !isActive && <Button label="Find" variant={hasAnswer ? 'primary' : 'secondary'} size="sm" onClick={() => look(question.id)} />}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {lines.length > 0 && (
        <svg aria-hidden="true" {...stylex.props(s.lines)}>
          {lines.map(line => (
            <g key={line.id} fill="none" stroke={line.isWrong ? 'var(--auth-red)' : 'var(--color-accent)'} strokeWidth="1.500" strokeDasharray={line.isWrong ? '4 4' : undefined}>
              <path d={line.bracket} strokeLinejoin="round" />
              <path d={line.d} />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function RadiologyPriorAuthWorkbench() {
  const hasLines = !useMediaQuery(NO_LINES.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [work, setWork] = useState(START);
  const [selectedId, setSelectedId] = useState('r1');

  const request = REQUESTS.find(one => one.id === selectedId)!;
  const mine = work[selectedId];
  const left = REQUESTS.filter(one => !work[one.id].isSent);
  const odds = oddsOf(request, mine);
  const gaps = request.questions.filter(one => standing(request, mine, one.id) !== 'proven').length;
  const attached = request.papers.filter(one => Object.values(mine.joined).includes(one.id));
  const pageCount = 2 + attached.reduce((sum, one) => sum + one.pages, 0);

  const change = (patch: Partial<Work>) => setWork(all => ({...all, [selectedId]: {...all[selectedId], ...patch}}));
  const join = (questionId: string, proofId: string | null) => {
    const joined = {...mine.joined};
    if (proofId === null) delete joined[questionId];
    else joined[questionId] = proofId;
    change({joined});
  };
  const send = () => {
    change({isSent: true});
  };
  const next = left.find(one => one.id !== selectedId);

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Scan approvals
              </Heading>
              <span {...stylex.props(s.headerNote)} aria-live="polite">
                {left.length === 0 ? 'All sent' : \`\${left.length} to send\`}
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={272} padding={0} label="Requests">
              <ul {...stylex.props(s.list, s.queue)}>
                {REQUESTS.map(one => {
                  const its = work[one.id];
                  return (
                    <li key={one.id}>
                      <button type="button" aria-current={one.id === selectedId || undefined} onClick={() => setSelectedId(one.id)} {...stylex.props(s.row, one.id === selectedId && s.rowOn)}>
                        <span {...stylex.props(s.rowTop)}>
                          <span {...stylex.props(s.rowName)}>{one.patient}</span>
                          <span {...stylex.props(s.note, its.isSent && s.ink('var(--color-text-accent)'), !its.isSent && one.due === 'Today' && s.ink('var(--auth-amber)'))}>{its.isSent ? 'Sent' : one.due}</span>
                        </span>
                        <span {...stylex.props(s.rowNote)}>{one.scan}</span>
                        <span role="img" aria-label={\`\${one.questions.filter(q => standing(one, its, q.id) === 'proven').length} of \${one.questions.length} proven\`} {...stylex.props(s.pips)}>
                          {one.questions.map(q => {
                            const state = standing(one, its, q.id);
                            return <span key={q.id} {...stylex.props(s.pip, state === 'proven' && s.pipOn, state === 'wrong' && s.pipWrong)} />;
                          })}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Request">
            <div {...stylex.props(s.center)}>
              {isPhone && (
                <div {...stylex.props(s.picker)}>
                  <Selector label="Request" isLabelHidden width="100%" value={selectedId} onChange={setSelectedId} options={REQUESTS.map(one => ({value: one.id, label: \`\${one.patient}, \${work[one.id].isSent ? 'sent' : one.due.toLowerCase()}\`}))} />
                </div>
              )}
              <div {...stylex.props(s.order)}>
                <Scan part={request.part} />
                <div {...stylex.props(s.orderWords)}>
                  <Heading level={2} xstyle={s.orderName}>
                    {request.scan}
                  </Heading>
                  <p {...stylex.props(s.about)}>
                    {request.patient}, {request.age}
                  </p>
                </div>
                <div {...stylex.props(s.fit)}>
                  <div {...stylex.props(s.fitTop)}>
                    <span>{fitWord(request.fit)}</span>
                    <span>{request.fit} of 9</span>
                  </div>
                  <div aria-hidden="true" {...stylex.props(s.fitScale)}>
                    {Array.from({length: 9}, (_, i) => (
                      <span key={i} {...stylex.props(s.fitStep, i < request.fit && s.fitOn, i < request.fit && request.fit < 7 && s.fitMaybe)} />
                    ))}
                  </div>
                  <span {...stylex.props(s.note)}>{request.fitWhy}</span>
                </div>
              </div>
              <Desk key={selectedId} request={request} work={mine} hasLines={hasLines} onJoin={join} onAsk={id => change({asked: [...mine.asked, id]})} />
            </div>
          </LayoutContent>
        }
        footer={
          <div {...stylex.props(s.packet)}>
            <div {...stylex.props(s.pages)}>
              <span {...stylex.props(s.pageItem)}>
                <Sheet isOn />
                <span>
                  Order form
                  <br />
                  <span {...stylex.props(s.note)}>1 page</span>
                </span>
              </span>
              <span {...stylex.props(s.pageItem)}>
                <Sheet isOn />
                <span>
                  Marked-up note
                  <br />
                  <span {...stylex.props(s.note)}>1 page</span>
                </span>
              </span>
              {attached.map(one => (
                <span key={one.id} {...stylex.props(s.pageItem)}>
                  <Sheet isOn />
                  <span>
                    {one.text}
                    <br />
                    <span {...stylex.props(s.note)}>
                      {one.pages} {one.pages === 1 ? 'page' : 'pages'}
                    </span>
                  </span>
                </span>
              ))}
            </div>
            {mine.isSent ? (
              <>
                <div {...stylex.props(s.odds)} aria-live="polite">
                  <span {...stylex.props(s.rowName)}>Sent to {request.insurer}</span>
                  <span {...stylex.props(s.rowNote)}>{pageCount} pages, answer in 3 days</span>
                </div>
                {next ? <Button label="Next request" variant="primary" size="lg" onClick={() => setSelectedId(next.id)} /> : <Button label="Take it back" variant="secondary" size="lg" onClick={() => change({isSent: false})} />}
              </>
            ) : (
              <>
                <div {...stylex.props(s.odds)} aria-live="polite">
                  <span {...stylex.props(s.oddsBig, odds < 50 && s.ink('var(--auth-amber)'))}>{odds}%</span>
                  <span {...stylex.props(s.note)}>likely to be approved</span>
                </div>
                <Button label={gaps === 0 ? 'Send' : \`Send with \${gaps} \${gaps === 1 ? 'gap' : 'gaps'}\`} variant={gaps === 0 ? 'primary' : 'secondary'} size="lg" icon={<Icon icon={SendIcon} size="sm" color="inherit" />} onClick={send} />
              </>
            )}
          </div>
        }
      />
    </div>
  );
}
`;export{e as default};