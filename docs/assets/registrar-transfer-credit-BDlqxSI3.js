var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Registrar Transfer Credit: what one student's old courses count for here.
 *
 * Frame: LayoutHeader (mark, what's left, post) | LayoutContent: the student
 * with a credit ring, then courses taken on the left, the degree on the right
 * and a line between each match | LayoutPanel end 420: the two courses compared
 * topic by topic, and the decision.
 *
 * Choosing a course and then an open requirement redraws its line and compares
 * the pair again. Counting a course fills the requirement, its group and the
 * ring together. Posting needs a decision on every course.
 *
 * Responsive contract:
 * - >=1180px: matches and comparison side by side.
 * - <1180px: a course opens as its own page, with Back.
 * - <760px: lines and the degree column drop out; each course names its match.
 *
 * Container policy: rows joined by lines. Only requirements are boxes.
 *
 * Color policy: tokens plus registrar navy. Gold means waiting for a decision;
 * red means it can't count, always with the reason.
 *
 * Fixture policy: one fixed transcript. Three quarter units are two credits.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {ArrowLeftIcon, ArrowRightIcon, CheckIcon} from 'lucide-react';

// ============= DEGREE =============

interface Slot {
  id: string;
  name: string;
  code: string;
  credits: number;
  hours: number;
  /** Empty when any course of the kind will do. */
  topics: string[];
}

interface Group {
  id: string;
  name: string;
  credits: number;
  slots: Slot[];
}

function slot(id: string, name: string, code: string, credits: number, hours: number, topics = ''): Slot {
  return {id, name, code, credits, hours, topics: topics ? topics.split(', ') : []};
}

const DEGREE: Group[] = [
  {
    id: 'math',
    name: 'Math',
    credits: 12,
    slots: [
      slot('calc1', 'Calculus I', 'MATH 101', 4, 56, 'Limits, Derivatives, Chain rule, Related rates, Optimization, Curve sketching, Integrals'),
      slot('calc2', 'Calculus II', 'MATH 102', 4, 56, 'Integration by parts, Improper integrals, Sequences, Power series, Taylor series, Polar curves'),
      slot('stats', 'Statistics', 'STAT 110', 4, 56, 'Probability, Sampling, Confidence intervals, Regression'),
    ],
  },
  {
    id: 'cs',
    name: 'Computer science',
    credits: 45,
    slots: [
      slot('cs1', 'Programming I', 'CS 110', 3, 42, 'Variables, Loops, Functions, Lists, Files, Testing'),
      slot('cs2', 'Data Structures', 'CS 210', 4, 56, 'Linked lists, Stacks and queues, Recursion, Trees, Sorting, Hash tables, Graphs, Running time'),
      slot('cs3', 'Computer Systems', 'CS 240', 4, 56, 'Memory, Assembly, Caches, Processes'),
    ],
  },
  {
    id: 'writing',
    name: 'Writing',
    credits: 6,
    slots: [slot('writ1', 'College Writing', 'WRIT 101', 3, 42, 'Essays, Research, Citations, Revision'), slot('writ2', 'Technical Writing', 'WRIT 220', 3, 42, 'Reports, Proposals, Instructions')],
  },
  {
    id: 'science',
    name: 'Science',
    credits: 8,
    slots: [slot('phys1', 'Mechanics', 'PHYS 201', 4, 70, 'Motion, Forces, Energy, Momentum, Rotation, Lab work'), slot('phys2', 'Electricity', 'PHYS 202', 4, 70, 'Fields, Circuits, Magnetism, Lab work')],
  },
  {
    id: 'society',
    name: 'Society and arts',
    credits: 12,
    slots: [slot('social', 'Any social science', 'Two courses', 6, 0), slot('arts', 'Any art course', 'One course', 3, 0)],
  },
];

const SLOTS = DEGREE.flatMap(group => group.slots);
const TOTAL = 120;
const slotOf = (id: string) => SLOTS.find(one => one.id === id)!;

// ============= TRANSCRIPT =============

type Answer = 'yes' | 'no' | null;

interface Taken {
  id: string;
  code: string;
  name: string;
  units: number;
  hours: number;
  grade: string;
  term: string;
  topics: string[];
  /** Times the registrar said yes, and times asked. */
  before: [number, number];
  match: string | null;
  answer: Answer;
}

function taken(code: string, name: string, units: number, hours: number, grade: string, term: string, topics: string, before: [number, number], match: string | null, answer: Answer = null): Taken {
  return {id: code.toLowerCase().replace(' ', '-'), code, name, units, hours, grade, term, topics: topics.split(', '), before, match, answer};
}

const TRANSCRIPT: Taken[] = [
  taken('MATH 1A', 'Calculus', 5, 60, 'A−', 'Fall 2024', 'Limits, Derivatives, Chain rule, Related rates, Optimization, Curve sketching, Integrals', [31, 31], 'calc1'),
  taken('MATH 1B', 'Calculus, Continued', 5, 60, 'B+', 'Winter 2025', 'Integration by parts, Improper integrals, Sequences, Power series, Taylor series', [22, 24], 'calc2'),
  taken('CS 12A', 'Python Programming', 4.5, 54, 'A', 'Fall 2024', 'Variables, Loops, Functions, Lists, Files, Testing', [18, 18], 'cs1', 'yes'),
  taken('CS 14', 'Data and Algorithms', 4.5, 54, 'B', 'Spring 2025', 'Linked lists, Stacks and queues, Recursion, Sorting, Running time', [3, 9], 'cs2'),
  taken('ENGL 1A', 'Composition', 5, 60, 'A', 'Fall 2024', 'Essays, Research, Citations, Revision', [40, 40], 'writ1', 'yes'),
  taken('PHYS 4A', 'Physics: Motion', 6, 90, 'C−', 'Winter 2026', 'Motion, Forces, Energy, Momentum, Rotation, Lab work', [12, 13], 'phys1'),
  taken('PSYC 1', 'How the Mind Works', 4.5, 54, 'A', 'Spring 2025', 'Memory, Learning, Emotion', [27, 27], 'social'),
  taken('ART 9', 'Ceramics', 4.5, 81, 'B+', 'Spring 2026', 'Wheel, Glazing, Firing', [6, 6], 'arts'),
  taken('KIN 22', 'Weight Training', 1.5, 36, 'Pass', 'Fall 2025', 'Form, Recovery', [0, 5], null, 'no'),
];

const POINTS: Record<string, number> = {A: 4, 'A−': 3.7, 'B+': 3.3, B: 3, 'B−': 2.7, 'C+': 2.3, C: 2, 'C−': 1.7};

const creditsOf = (one: Taken) => Math.round((one.units * 2 * 10) / 3) / 10;
const isTooLow = (one: Taken) => one.grade in POINTS && POINTS[one.grade] < 2;
const plain = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
const sum = (list: Taken[]) => Math.round(list.reduce((total, one) => total + creditsOf(one), 0) * 10) / 10;

function shared(one: Taken, target: Slot): number {
  return target.topics.filter(topic => one.topics.includes(topic)).length;
}

function gradeAverage(list: Taken[]): string {
  const graded = list.filter(one => one.grade in POINTS);
  const units = graded.reduce((total, one) => total + one.units, 0);
  return (graded.reduce((total, one) => total + POINTS[one.grade] * one.units, 0) / units).toFixed(2);
}

function yearWords(credits: number): string {
  return credits >= 30 ? 'sophomore' : 'first-year';
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1D3461, #A9C2F5)',
  '--color-text-accent': 'light-dark(#1D3461, #A9C2F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C1A36)',
  '--color-accent-muted': 'light-dark(#E9EEF8, #1E293F)',
  '--color-background-body': 'light-dark(#FFFFFF, #111418)',
  '--color-background-surface': 'light-dark(#FFFFFF, #111418)',
  '--color-text-secondary': 'light-dark(#5A6270, #A3ACBA)',
  '--gold': 'light-dark(#C4901A, #E9BC52)',
  '--gold-text': 'light-dark(#7E5A08, #EDC667)',
  '--gold-wash': 'light-dark(#FFF7E1, #2D2614)',
  '--track': 'light-dark(#E6E9EF, #2A3039)',
  '--no': 'light-dark(#B3261E, #FF9A90)',
  '--yes': 'light-dark(#1A7345, #6FD49B)',
} as CSSProperties;

const NO_END = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 759px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const ROW = 74;
const GROUP = 36;
const SLOT = 46;
const SLOT_GAP = 6;
const GROUP_GAP = 12;
const LINK = 132;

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
  headerWords: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  fixed: {flexShrink: 0},
  gold: {color: 'var(--gold-text)'},
  no: {color: 'var(--no)'},
  yes: {color: 'var(--yes)'},

  // ---- student ----
  center: {maxWidth: 1040, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: 20, paddingBlockEnd: 32},
  student: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20},
  name: {fontSize: 26, lineHeight: '32px', letterSpacing: '-0.02em'},
  path: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  sums: {display: 'flex', alignItems: 'center', gap: 18, flexShrink: 0},
  sumWords: {display: {default: 'grid', [PHONE]: 'none'}, gap: 2, justifyItems: 'end'},
  sumLine: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  ring: {display: 'block', flexShrink: 0},
  arc: {transitionProperty: 'stroke-dasharray, stroke-dashoffset', transitionDuration: {default: '420ms', [STILL]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)'},

  // ---- matches ----
  heads: {display: 'grid', gridTemplateColumns: {default: \`minmax(0, 1fr) \${LINK}px minmax(0, 1fr)\`, [PHONE]: 'minmax(0, 1fr)'}, marginBlockStart: 22, marginBlockEnd: 6},
  h2: {fontSize: 16, lineHeight: '22px'},
  degreeHead: {gridColumnStart: {default: 3, [PHONE]: 1}, display: {default: 'block', [PHONE]: 'none'}},
  map: {display: 'grid', gridTemplateColumns: {default: \`minmax(0, 1fr) \${LINK}px minmax(0, 1fr)\`, [PHONE]: 'minmax(0, 1fr)'}, alignItems: 'start'},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    alignContent: 'center',
    width: {default: '100%', [PHONE]: 'calc(100% + 24px)'},
    height: {default: ROW - 6, [PHONE]: 'auto'},
    marginBlockEnd: 6,
    marginInlineStart: {default: 0, [PHONE]: -12},
    boxSizing: 'border-box',
    paddingInline: 14,
    paddingBlock: {default: 0, [PHONE]: 11},
    borderWidth: {default: 1, [PHONE]: 0},
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  rowOn: {borderColor: 'var(--color-accent)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, boxShadow: 'inset 0 0 0 1px var(--color-accent)'},
  strong: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  faded: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  end: {textAlign: 'end'},
  matchLine: {display: {default: 'none', [PHONE]: 'flex'}, gridColumn: '1 / -1', alignItems: 'center', gap: 6, marginBlockStart: 4, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  links: {display: {default: 'block', [PHONE]: 'none'}, overflow: 'visible'},
  degree: {display: {default: 'block', [PHONE]: 'none'}},
  group: {display: 'flow-root', marginBlockEnd: GROUP_GAP},
  groupHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: GROUP, fontSize: 14, fontWeight: 600},
  slot: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    height: SLOT,
    marginBlockEnd: SLOT_GAP,
    boxSizing: 'border-box',
    paddingInline: 14,
    paddingBlock: 0,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    overflow: 'hidden',
    cursor: 'default',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  slotFree: {cursor: 'pointer', backgroundColor: {default: 'transparent', ':hover': 'var(--color-accent-muted)'}},
  slotWait: {borderStyle: 'solid', borderColor: 'var(--gold)', backgroundColor: 'var(--gold-wash)', color: 'var(--color-text-primary)'},
  slotYes: {borderStyle: 'solid', borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-primary)'},
  slotOn: {boxShadow: 'inset 0 0 0 1px currentColor', borderColor: 'var(--color-accent)'},
  slotName: {fontSize: 14, lineHeight: '19px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  slotCredits: {fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap'},

  // ---- comparison ----
  side: {display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box'},
  sideBody: {flexGrow: 1, width: '100%', maxWidth: 640, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 26, [PHONE]: 16}, paddingBlock: 22},
  back: {marginBlockStart: -10, marginBlockEnd: 8, marginInlineStart: -8},
  question: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', textWrap: 'balance'},
  verdict: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  change: {marginBlockStart: 14},
  table: {width: '100%', marginBlockStart: 18, borderCollapse: 'collapse', fontSize: 14, lineHeight: '20px'},
  th: {paddingBlock: 8, paddingInline: 0, fontWeight: 400, textAlign: 'start', verticalAlign: 'top', color: 'var(--color-text-secondary)'},
  thTop: {fontWeight: 600, color: 'var(--color-text-primary)'},
  tr: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  td: {paddingBlock: 8, paddingInlineStart: 12, paddingInlineEnd: 0, fontWeight: 600, textAlign: 'start', verticalAlign: 'top', width: '34%'},
  sectionHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockStart: 24, marginBlockEnd: 8},
  h3: {fontSize: 16, lineHeight: '22px'},
  meter: {display: 'flex', gap: 3, marginBlockEnd: 8},
  meterPart: {flexGrow: 1, height: 7, borderRadius: 4, backgroundColor: 'var(--track)'},
  meterFull: {backgroundColor: 'var(--color-accent)'},
  topic: {display: 'grid', gridTemplateColumns: '22px minmax(0, 1fr) auto', alignItems: 'center', minHeight: 32, fontSize: 14, lineHeight: '20px'},
  past: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  foot: {position: 'sticky', insetBlockEnd: 0, paddingInline: {default: 26, [PHONE]: 16}, paddingBlock: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  footInner: {maxWidth: {default: 'none', [NO_END]: 588}, marginInline: 'auto'},
  decide: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 10},
  decided: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px', fontWeight: 600},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="#1D3461" />
      <path d="M4.500 11.500 14 7.500l9.500 4-9.500 4z" fill="#FFFFFF" />
      <path d="M8.500 13.800v4.400c1.600 1.500 3.400 2.200 5.500 2.200s3.900-.700 5.500-2.200v-4.400" fill="none" stroke="#FFFFFF" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22.700 12v5.500" stroke="#F0BE4A" strokeWidth="1.700" strokeLinecap="round" />
      <circle cx="22.700" cy="19" r="1.500" fill="#F0BE4A" />
    </svg>
  );
}

/** Credits that count, then credits still waiting, out of the whole degree. */
function Ring({counted, waiting}: {counted: number; waiting: number}) {
  const r = 42;
  const around = 2 * Math.PI * r;
  const full = (counted / TOTAL) * around;
  const maybe = (waiting / TOTAL) * around;
  return (
    <svg width="104" height="104" viewBox="0 0 104 104" {...stylex.props(s.ring)} role="img" aria-label={\`\${plain(counted)} of \${TOTAL} credits count, \${plain(waiting)} waiting\`}>
      <g fill="none" strokeWidth="10" transform="rotate(-90 52 52)">
        <circle cx="52" cy="52" r={r} stroke="var(--track)" />
        <circle cx="52" cy="52" r={r} stroke="var(--gold)" strokeDasharray={\`\${maybe} \${around}\`} strokeDashoffset={-full} {...stylex.props(s.arc)} />
        <circle cx="52" cy="52" r={r} stroke="var(--color-accent)" strokeDasharray={\`\${full} \${around}\`} {...stylex.props(s.arc)} />
      </g>
      <text x="52" y="54" textAnchor="middle" fontSize="24" fontWeight="700" letterSpacing="-0.500" fill="var(--color-text-primary)">
        {plain(counted)}
      </text>
      <text x="52" y="69" textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">
        of {TOTAL}
      </text>
    </svg>
  );
}

/** Middle of each requirement box, from the top of the degree column. */
const SLOT_Y = (() => {
  const found: Record<string, number> = {};
  let y = 0;
  for (const group of DEGREE) {
    y += GROUP;
    for (const one of group.slots) {
      found[one.id] = y + SLOT / 2;
      y += SLOT + SLOT_GAP;
    }
    y += GROUP_GAP;
  }
  return {at: found, height: y};
})();

function Links({courses, selectedId}: {courses: Taken[]; selectedId: string}) {
  const height = Math.max(SLOT_Y.height, courses.length * ROW);
  const drawn = courses.map((one, i) => ({one, from: i * ROW + (ROW - 6) / 2})).filter(({one}) => one.match);
  // The chosen line goes last so it sits on top.
  drawn.sort((a, b) => Number(a.one.id === selectedId) - Number(b.one.id === selectedId));
  return (
    <svg width={LINK} height={height} viewBox={\`0 0 \${LINK} \${height}\`} {...stylex.props(s.links)} aria-hidden="true">
      {drawn.map(({one, from}) => {
        const to = SLOT_Y.at[one.match!];
        const isOn = one.id === selectedId;
        const color = one.answer === 'yes' ? 'var(--color-accent)' : isTooLow(one) ? 'var(--no)' : 'var(--gold)';
        return (
          <g key={one.id} opacity={isOn ? 1 : 0.75}>
            <path d={\`M5 \${from}C\${LINK * 0.5} \${from} \${LINK * 0.5} \${to} \${LINK - 5} \${to}\`} fill="none" stroke={color} strokeWidth={isOn ? 3.5 : 2} strokeDasharray={one.answer === 'yes' ? undefined : '7 5'} />
            <circle cx="3" cy={from} r={isOn ? 5 : 4} fill={color} />
            <circle cx={LINK - 3} cy={to} r={isOn ? 5 : 4} fill={color} />
          </g>
        );
      })}
    </svg>
  );
}

interface CompareProps {
  one: Taken;
  open: Slot[];
  isPosted: boolean;
  onBack?: () => void;
  onMatch: (id: string) => void;
  onAnswer: (answer: Answer) => void;
}

function Compare({one, open, isPosted, onBack, onMatch, onAnswer}: CompareProps) {
  const target = one.match ? slotOf(one.match) : null;
  const both = target ? shared(one, target) : 0;
  const isAny = target !== null && target.topics.length === 0;
  const isLow = isTooLow(one);
  const share = target && !isAny ? both / target.topics.length : 1;
  const missing = target ? target.topics.length - both : 0;
  const verdict = !target
    ? 'Nothing in this degree fits it.'
    : isLow
      ? \`The grade is too low. \${one.grade} is under the C this needs.\`
      : isAny
        ? \`\${target.name} counts here.\`
        : share === 1
          ? 'Covers everything this course does.'
          : share >= 0.8
            ? \`Close. \${missing} \${missing === 1 ? 'topic is' : 'topics are'} missing.\`
            : \`\${missing} of \${target.topics.length} topics are missing.\`;
  const isWeak = isLow || !target || share < 0.8;

  return (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideBody)}>
        {onBack && (
          <div {...stylex.props(s.back)}>
            <Button label="All courses" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} />
          </div>
        )}
        <Heading level={2} xstyle={s.question}>
          {target ? (isAny ? \`Does \${one.name} count as \${target.name.replace('Any ', 'a ').replace('a art', 'an art')}?\` : \`Is \${one.name} the same as \${target.name}?\`) : \`\${one.name} has no match\`}
        </Heading>
        <p {...stylex.props(s.verdict, isWeak ? s.no : s.yes)}>{verdict}</p>

        {one.answer === null && !isPosted && (
          <div {...stylex.props(s.change)}>
            <Selector label="Counts toward" placeholder="Pick a requirement" value={one.match ?? undefined} onChange={onMatch} options={open.map(each => ({value: each.id, label: each.name}))} />
          </div>
        )}

        <table {...stylex.props(s.table)}>
          <thead>
            <tr>
              <th {...stylex.props(s.th)} aria-label="What is compared" />
              <th {...stylex.props(s.td)} scope="col">
                {one.code}
              </th>
              <th {...stylex.props(s.td)} scope="col">
                {target && !isAny ? target.code : 'Needs'}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr {...stylex.props(s.tr)}>
              <th {...stylex.props(s.th)} scope="row">
                Credits
              </th>
              <td {...stylex.props(s.td)}>
                {plain(creditsOf(one))}
                <span {...stylex.props(s.note)}> from {plain(one.units)} units</span>
              </td>
              <td {...stylex.props(s.td)}>{target ? target.credits : 'None'}</td>
            </tr>
            {target && !isAny && (
              <tr {...stylex.props(s.tr)}>
                <th {...stylex.props(s.th)} scope="row">
                  Class hours
                </th>
                <td {...stylex.props(s.td)}>{one.hours}</td>
                <td {...stylex.props(s.td)}>{target.hours}</td>
              </tr>
            )}
            <tr {...stylex.props(s.tr)}>
              <th {...stylex.props(s.th)} scope="row">
                Grade
              </th>
              <td {...stylex.props(s.td, isLow && s.no)}>{one.grade}</td>
              <td {...stylex.props(s.td)}>{target ? 'C or better' : 'None'}</td>
            </tr>
          </tbody>
        </table>

        {target && !isAny && (
          <section>
            <div {...stylex.props(s.sectionHead)}>
              <Heading level={3} xstyle={s.h3}>
                Topics
              </Heading>
              <span {...stylex.props(s.note)}>
                {both} of {target.topics.length}
              </span>
            </div>
            <div {...stylex.props(s.meter)} aria-hidden="true">
              {target.topics.map((topic, i) => (
                <span key={topic} {...stylex.props(s.meterPart, i < both && s.meterFull)} />
              ))}
            </div>
            <ul {...stylex.props(s.list)}>
              {[...target.topics].sort((a, b) => Number(one.topics.includes(a)) - Number(one.topics.includes(b))).map(topic => {
                const isIn = one.topics.includes(topic);
                return (
                  <li key={topic} {...stylex.props(s.topic)}>
                    {isIn ? (
                      <CheckIcon size={15} strokeWidth={2.4} color="var(--yes)" aria-hidden="true" />
                    ) : (
                      <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true">
                        <circle cx="7.500" cy="7.500" r="5.500" fill="none" stroke="var(--no)" strokeWidth="1.600" strokeDasharray="3 2.300" />
                      </svg>
                    )}
                    {topic}
                    {!isIn && <span {...stylex.props(s.no)}>Not taught</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.h3}>
            Last time
          </Heading>
        </div>
        <p {...stylex.props(s.past)}>
          {one.before[0] === 0 ? \`We have turned \${one.code} down \${one.before[1]} times since 2022.\` : one.before[0] === one.before[1] ? \`We have counted \${one.code} all \${one.before[1]} times since 2022.\` : \`We have counted \${one.code} \${one.before[0]} of \${one.before[1]} times since 2022.\`}
        </p>
      </div>

      <div {...stylex.props(s.foot)}>
        <div {...stylex.props(s.footInner)}>
          {one.answer !== null ? (
            <div {...stylex.props(s.decided)}>
              {one.answer === 'yes' ? \`Counts as \${target!.name}\` : 'Doesn’t count'}
              {!isPosted && <Button label="Change" variant="secondary" onClick={() => onAnswer(null)} />}
            </div>
          ) : (
            <div {...stylex.props(s.decide)}>
              <Button label="Doesn’t count" variant={isWeak ? 'primary' : 'secondary'} size="lg" onClick={() => onAnswer('no')} />
              <Button label={target ? \`Count \${plain(creditsOf(one))} credits\` : 'Pick a match first'} variant={isWeak ? 'secondary' : 'primary'} size="lg" width="100%" isDisabled={!target || isLow} onClick={() => onAnswer('yes')} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function RegistrarTransferCredit() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [courses, setCourses] = useState(TRANSCRIPT);
  const [selectedId, setSelectedId] = useState('cs-14');
  const [isOpen, setIsOpen] = useState(false);
  const [isPosted, setIsPosted] = useState(false);

  const one = courses.find(two => two.id === selectedId)!;
  const left = courses.filter(two => two.answer === null);
  const yes = courses.filter(two => two.answer === 'yes');
  const counted = sum(yes);
  const waiting = sum(left.filter(two => !isTooLow(two)));
  /** The course already sitting in a requirement, ignoring ones turned down. */
  const holderOf = (id: string) => courses.find(two => two.match === id && two.answer !== 'no');
  const canMove = one.answer === null && !isPosted;

  const edit = (patch: Partial<Taken>) => setCourses(list => list.map(two => (two.id === selectedId ? {...two, ...patch} : two)));
  const answer = (next: Answer) => {
    if (next === null) {
      // Its old place may be gone by now.
      const isGone = one.match !== null && courses.some(two => two.id !== one.id && two.match === one.match && two.answer !== 'no');
      edit({answer: null, match: isGone ? null : one.match});
      return;
    }
    edit({answer: next});
    const at = left.findIndex(two => two.id === selectedId);
    const following = left[at + 1] ?? left.find(two => two.id !== selectedId);
    if (hasEnd && following) setSelectedId(following.id);
    if (!hasEnd) setIsOpen(false);
  };
  const select = (id: string) => {
    setSelectedId(id);
    setIsOpen(true);
  };

  const compare = (
    <Compare
      key={selectedId}
      one={one}
      open={SLOTS.filter(each => {
        const holder = holderOf(each.id);
        return !holder || holder.id === selectedId;
      })}
      isPosted={isPosted}
      onBack={hasEnd ? undefined : () => setIsOpen(false)}
      onMatch={match => edit({match})}
      onAnswer={answer}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Logo />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  Transfer credit
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {isPosted ? 'On the transcript' : left.length === 0 ? 'Ready to post' : \`\${left.length} left to decide\`}
                </span>
              </div>
              <span {...stylex.props(s.fixed)}>
                <Button label={isPosted ? 'Take back' : 'Post credits'} variant={isPosted ? 'secondary' : 'primary'} isDisabled={left.length > 0} onClick={() => setIsPosted(!isPosted)} />
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Matches">
            {!hasEnd && isOpen ? (
              compare
            ) : (
              <div {...stylex.props(s.center)}>
                <div {...stylex.props(s.student)}>
                  <div>
                    <Heading level={2} xstyle={s.name}>
                      Maya Torres
                    </Heading>
                    <p {...stylex.props(s.path)}>From Foothill Ridge College into Computer Science this fall</p>
                  </div>
                  <div {...stylex.props(s.sums)}>
                    <div {...stylex.props(s.sumWords)}>
                      <span {...stylex.props(s.strong)}>{plain(counted)} credits count</span>
                      <span {...stylex.props(s.sumLine, waiting > 0 && s.gold)}>{plain(waiting)} waiting</span>
                      <span {...stylex.props(s.sumLine)}>
                        {gradeAverage(courses)} grade average, {yearWords(counted)}
                      </span>
                    </div>
                    <Ring counted={counted} waiting={waiting} />
                  </div>
                </div>

                <div {...stylex.props(s.heads)}>
                  <Heading level={3} xstyle={s.h2}>
                    Courses taken
                  </Heading>
                  <div {...stylex.props(s.degreeHead)}>
                    <Heading level={3} xstyle={s.h2}>
                      What the degree needs
                    </Heading>
                  </div>
                </div>
                <div {...stylex.props(s.map)}>
                  <ul {...stylex.props(s.list)}>
                    {courses.map(two => {
                      const isOn = hasEnd && two.id === selectedId;
                      const isNo = two.answer === 'no';
                      return (
                        <li key={two.id}>
                          <button type="button" aria-current={isOn} onClick={() => select(two.id)} {...stylex.props(s.row, isOn && s.rowOn)}>
                            <span {...stylex.props(s.strong, isNo && s.faded)}>{two.name}</span>
                            <span {...stylex.props(s.strong, s.end)}>{two.grade}</span>
                            <span {...stylex.props(s.note)}>
                              {two.code}, {two.term}
                            </span>
                            <span {...stylex.props(s.note, s.end)}>{isNo ? 'Doesn’t count' : \`\${plain(creditsOf(two))} credits\`}</span>
                            {two.match && !isNo && (
                              <span {...stylex.props(s.matchLine, two.answer === 'yes' ? s.yes : isTooLow(two) ? s.no : s.gold)}>
                                {two.answer === 'yes' ? <CheckIcon size={15} strokeWidth={2.4} aria-hidden="true" /> : <ArrowRightIcon size={15} strokeWidth={2.2} aria-hidden="true" />}
                                {slotOf(two.match).name}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <Links courses={courses.map(two => (two.answer === 'no' ? {...two, match: null} : two))} selectedId={hasEnd ? selectedId : ''} />
                  {!isPhone && (
                    <div {...stylex.props(s.degree)}>
                      {DEGREE.map(group => {
                        const inGroup = sum(yes.filter(two => group.slots.some(each => each.id === two.match)));
                        return (
                          <section key={group.id} {...stylex.props(s.group)} aria-label={group.name}>
                            <div {...stylex.props(s.groupHead)}>
                              {group.name}
                              <span {...stylex.props(s.note)}>
                                {plain(inGroup)} of {group.credits}
                              </span>
                            </div>
                            {group.slots.map(each => {
                              const holder = holderOf(each.id);
                              const isMine = holder?.id === selectedId;
                              const isFree = !holder && canMove && hasEnd;
                              return (
                                <button
                                  key={each.id}
                                  type="button"
                                  aria-label={holder ? \`\${each.name}, \${holder.name}\` : \`Match \${one.name} to \${each.name}\`}
                                  disabled={!holder && !isFree}
                                  onClick={() => (holder ? select(holder.id) : edit({match: each.id}))}
                                  {...stylex.props(s.slot, (isFree || holder !== undefined) && s.slotFree, holder?.answer === null && s.slotWait, holder?.answer === 'yes' && s.slotYes, isMine && hasEnd && s.slotOn)}>
                                  <span {...stylex.props(s.slotName)}>{each.name}</span>
                                  <span {...stylex.props(s.slotCredits)}>{holder?.answer === 'yes' ? \`\${plain(creditsOf(holder))} of \${each.credits}\` : each.credits} credits</span>
                                </button>
                              );
                            })}
                          </section>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={420} padding={0} label="Comparison">
              {compare}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};