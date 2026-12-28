var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Chalkline, writing up a day of tutoring before you've left the street.
 *
 * Frame: a blackboard with one chalk line per topic, last few lessons to now | the
 * note home, which writes itself from the board | homework, the next lesson and the
 * bill pinned to it | one button that sends all four.
 *
 * Drag the end of a line up or down and the note changes its mind. The bill knows
 * who prepaid, who is behind, and how long you really stayed. The calendar shows
 * who else has the slot. Send three and the day is done.
 *
 * Responsive contract: one 430px column at every width, full height. The board
 * scales with the column; the note scrolls under it.
 *
 * Color policy: the board is slate in both modes with chalk on it. Everything else
 * uses tokens and one chalk blue.
 *
 * Fixture policy: three fixed students on one Thursday. No clock is read.
 */

import {useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CalendarIcon, CheckIcon, PencilIcon, PlusIcon, ReceiptTextIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';

const PALETTE = {
  '--stage': 'light-dark(#F3F5F7, #121619)',
  '--paper': 'light-dark(#FFFFFF, #1E2428)',
  '--color-accent': 'light-dark(#1F5FA8, #9CCBFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A2440)',
  '--color-accent-muted': 'light-dark(#DDEAF8, #1D3650)',
  '--owed': 'light-dark(#B4400F, #FF9D70)',
  '--good': 'light-dark(#22744A, #7BD6A4)',
} as CSSProperties;

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  brand: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
  },
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= STUDENTS =============

const RATE = 85;

interface Topic {
  name: string;
  lines: string[];
  /** The three lessons before this one, 1 to 4. */
  before: number[];
  today: number;
  homework: string;
}

interface Student {
  id: string;
  name: string;
  subject: string;
  time: string;
  home: string;
  skin: string;
  hair: string;
  look: 0 | 1 | 2;
  topics: Topic[];
  minutes: number;
  /** Lessons already paid for. */
  prepaid: number;
  owed?: {amount: number; from: string};
  slot: string;
  set: string[];
}

const STUDENTS: Student[] = [
  {
    id: 'maya',
    name: 'Maya',
    subject: 'Algebra II',
    time: '4 to 5 PM',
    home: 'Amara',
    skin: '#8A5A3B',
    hair: '#2A1B16',
    look: 0,
    topics: [
      {name: 'factoring', lines: ['Factoring'], before: [1, 2, 2], today: 3, homework: 'Factoring, page 42, odd numbers'},
      {name: 'the quadratic formula', lines: ['Quadratic', 'formula'], before: [2, 3, 3], today: 4, homework: 'Say the formula from memory, twice'},
      {name: 'graphing', lines: ['Graphing'], before: [1, 1, 2], today: 2, homework: 'Sketch four parabolas by hand'},
      {name: 'word problems', lines: ['Word', 'problems'], before: [1, 1, 1], today: 1, homework: 'Two word problems, any length'},
    ],
    minutes: 60,
    prepaid: 0,
    slot: 'Tue 4',
    set: ['Factoring, page 42, odd numbers', 'Two word problems, any length'],
  },
  {
    id: 'theo',
    name: 'Theo',
    subject: 'Chemistry',
    time: '5:15 to 6:30 PM',
    home: 'Jonas',
    skin: '#F0C3A0',
    hair: '#C98B3E',
    look: 1,
    topics: [
      {name: 'balancing', lines: ['Balancing', 'equations'], before: [2, 2, 3], today: 4, homework: 'Ten equations to balance, timed'},
      {name: 'moles', lines: ['Moles'], before: [1, 2, 3], today: 2, homework: 'Mole conversions, worksheet 7'},
      {name: 'bonding', lines: ['Bonding'], before: [2, 3, 3], today: 3, homework: 'Draw six Lewis structures'},
      {name: 'lab write-ups', lines: ['Lab', 'write-ups'], before: [1, 1, 2], today: 3, homework: 'Finish the titration write-up'},
    ],
    minutes: 75,
    prepaid: 0,
    owed: {amount: 170, from: 'two lessons in June'},
    slot: 'Thu 5',
    set: ['Mole conversions, worksheet 7'],
  },
  {
    id: 'ines',
    name: 'Ines',
    subject: 'SAT prep',
    time: '7 to 8 PM',
    home: 'Rosa',
    skin: '#D79C72',
    hair: '#4A2A1C',
    look: 2,
    topics: [
      {name: 'reading', lines: ['Reading'], before: [2, 3, 3], today: 3, homework: 'One long passage, no notes'},
      {name: 'grammar', lines: ['Grammar'], before: [2, 2, 3], today: 4, homework: 'Comma drill, twenty questions'},
      {name: 'mental math', lines: ['Mental', 'math'], before: [2, 2, 2], today: 3, homework: 'Section 3 without a calculator'},
      {name: 'timing', lines: ['Timing'], before: [1, 1, 1], today: 2, homework: 'One full section against the clock'},
    ],
    minutes: 60,
    prepaid: 3,
    slot: 'Mon 7',
    set: ['One full section against the clock', 'Section 3 without a calculator'],
  },
];

const LEVELS = ['New', 'Shaky', 'Getting it', 'Got it'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const DAY_NAMES: Record<string, string> = {Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday'};
const TIMES = ['4', '5', '6', '7'];
/** Other people’s standing lessons. */
const BUSY: Record<string, string> = {'Mon 4': 'Eli', 'Mon 5': 'Eli', 'Tue 6': 'Noor', 'Wed 4': 'Sam', 'Wed 5': 'June', 'Thu 7': 'Noor', 'Fri 4': 'Sam', 'Fri 6': 'Dev', 'Fri 7': 'Dev'};

function join(names: string[]): string {
  if (names.length < 2) return names.join('');
  return \`\${names.slice(0, -1).join(', ')} and \${names[names.length - 1]}\`;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const money = (amount: number) => \`$\${amount.toFixed(2)}\`;

/** The note home, one idea per sentence. */
function writeNote(student: Student, levels: number[]): string[] {
  const now = student.topics.map((topic, i) => ({...topic, level: levels[i], change: levels[i] - topic.before[2]}));
  const up = now.filter(topic => topic.change > 0);
  const down = now.filter(topic => topic.change < 0);
  const solid = now.filter(topic => topic.level === 4);
  const weakest = [...now].sort((a, b) => a.level - b.level)[0];
  const out: string[] = [];
  if (up.length === now.length) out.push(\`\${student.name} moved up on everything today.\`);
  else if (up.length > 0) out.push(\`\${student.name} moved up on \${join(up.map(topic => topic.name))} today.\`);
  else out.push(\`\${student.name} held steady today.\`);
  if (solid.length > 0) out.push(\`\${capital(join(solid.map(topic => topic.name)))} \${solid.length > 1 || solid[0].name.endsWith('s') ? 'are' : 'is'} solid now, so we’ll stop drilling \${solid.length > 1 ? 'them' : 'it'}.\`);
  if (down.length > 0) out.push(\`\${capital(join(down.map(topic => topic.name)))} slipped a little and we’ll go back over \${down.length > 1 || down[0].name.endsWith('s') ? 'them' : 'it'} first next time.\`);
  if (weakest.level < 3 && weakest.change >= 0) out.push(\`Next up is \${weakest.name}.\`);
  return out;
}

// ============= BOARD =============

const W = 390;
const H = 292;
const colX = (i: number) => 117 + i * 75;
const rungY = (level: number) => 226 - (level - 1) * 58;
const STEP_X = [-27, -12, 3, 22];

const b = stylex.create({
  board: {position: 'relative', flexShrink: 0, backgroundColor: '#25313A', backgroundImage: 'radial-gradient(90% 80% at 60% 20%, #31414C, transparent), radial-gradient(60% 50% at 10% 90%, #2C3A44, transparent)'},
  svg: {display: 'block', width: '100%', height: 'auto'},
  column: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: \`\${(74 / W) * 100}%\`,
    borderRadius: '14px',
    touchAction: 'pan-x',
    cursor: 'ns-resize',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    outlineOffset: '-3px',
  },
  glide: {transitionProperty: 'transform', transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
});

const CHALK_UP = '#FFE38A';
const CHALK_SAME = '#EAF1F5';
const CHALK_DOWN = '#FF9FA8';

function Board({student, levels, onLevel}: {student: Student; levels: number[]; onLevel: (topic: number, level: number) => void}) {
  const box = useRef<HTMLDivElement | null>(null);
  const fromPointer = (event: PointerEvent, topic: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    onLevel(topic, Math.max(1, Math.min(4, Math.round((226 - y) / 58) + 1)));
  };
  const onKey = (event: KeyboardEvent, topic: number) => {
    const by: Record<string, number> = {ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1};
    if (!by[event.key]) return;
    event.preventDefault();
    onLevel(topic, Math.max(1, Math.min(4, levels[topic] + by[event.key])));
  };
  return (
    <section ref={box} aria-label={\`\${student.name}’s progress\`} {...stylex.props(b.board)}>
      <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(b.svg)}>
        <defs>
          <filter id="cl-chalk" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="grain" />
            <feDisplacementMap in="SourceGraphic" in2="grain" scale="2.4" result="rough" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.2 2.25" result="holes" />
            <feComposite in="rough" in2="holes" operator="in" />
          </filter>
        </defs>
        {LEVELS.map((level, i) => (
          <g key={level}>
            <path d={\`M86 \${rungY(i + 1)}H378\`} stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
            <text x="16" y={rungY(i + 1) + 5} fontSize="14" fill="#FFFFFF" fillOpacity="0.82">
              {level}
            </text>
          </g>
        ))}
        {student.topics.map((topic, i) => {
          const change = levels[i] - topic.before[2];
          const chalk = change > 0 ? CHALK_UP : change < 0 ? CHALK_DOWN : CHALK_SAME;
          const x = colX(i);
          const end = rungY(levels[i]);
          return (
            <g key={topic.name}>
              <g filter="url(#cl-chalk)" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d={\`M\${topic.before.map((level, n) => \`\${x + STEP_X[n]} \${rungY(level)}\`).join('L')}\`} stroke="#EAF1F5" strokeOpacity="0.75" strokeWidth="3" />
                <path d={\`M\${x + STEP_X[2]} \${rungY(topic.before[2])}L\${x + STEP_X[3]} \${end}\`} stroke={chalk} strokeWidth="4.500" />
                <circle cx={x + STEP_X[3]} cy={end} r="11" fill={chalk} stroke={chalk} strokeWidth="2" />
              </g>
              <circle cx={x + STEP_X[3]} cy={end} r="17" fill="none" stroke={chalk} strokeOpacity="0.4" strokeWidth="1.500" />
              {topic.lines.map((line, n) => (
                <text key={line} x={x} y={259 + n * 16} textAnchor="middle" fontSize="13.500" fontWeight="600" fill="#FFFFFF">
                  {line}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
      {student.topics.map((topic, i) => (
        <div
          key={topic.name}
          role="slider"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={capital(topic.name)}
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={levels[i]}
          aria-valuetext={LEVELS[levels[i] - 1]}
          {...stylex.props(b.column)}
          style={{left: \`\${((colX(i) - 37) / W) * 100}%\`}}
          onKeyDown={event => onKey(event, i)}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            fromPointer(event, i);
          }}
          onPointerMove={event => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event, i);
          }}
        />
      ))}
    </section>
  );
}

// ============= FACES =============

function Face({student, size}: {student: Student; size: number}) {
  const {skin, hair, look} = student;
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" style={{display: 'block', borderRadius: '50%'}}>
      <rect width="40" height="40" fill={['#F7C948', '#8FC6E8', '#F0A3B5'][look]} />
      {look === 0 && <path d="M7 24C4 6 36 6 33 24c4 6 0 11-3 11H10c-3 0-7-5-3-11Z" fill={hair} />}
      {look === 2 && <path d="M9 40V18C9 5 31 5 31 18V40Z" fill={hair} />}
      <path d="M6 42c0-9 7-11 14-11s14 2 14 11Z" fill={['#3C6E9F', '#D9603B', '#5B4B9A'][look]} />
      <path d="M16 26h8v6c-2 2-6 2-8 0Z" fill={skin} />
      <ellipse cx="20" cy="21" rx="8" ry="9.500" fill={skin} />
      {look === 0 && <path d="M11.500 19c0-10 17-10 17 0-3-1-5-3-6-5-2 3-7 5-11 5Z" fill={hair} />}
      {look === 1 && <path d="M11 20C9 8 17 7 21 8c7-1 10 5 8 12-1-3-2-5-3-6-4 1-9 1-12 0-2 1-2 3-3 6Z" fill={hair} />}
      {look === 2 && <path d="M12 21c-1-11 15-13 16-1-5-1-9-4-10-7-1 4-3 7-6 8Z" fill={hair} />}
      <circle cx="17" cy="21.500" r="1.100" fill="#20160F" />
      <circle cx="23.500" cy="21.500" r="1.100" fill="#20160F" />
      <path d="M17.500 25.500c1.500 1.400 4 1.400 5.500 0" fill="none" stroke="#20160F" strokeWidth="1.200" strokeLinecap="round" />
    </svg>
  );
}

// ============= STYLES =============

const s = stylex.create({
  header: {backgroundColor: '#25313A', color: '#FFFFFF', paddingBlockEnd: '4px', gap: '6px', paddingInlineStart: '16px'},
  sub: {margin: 0, fontSize: '14px', lineHeight: '19px', color: '#C5D2DA', fontVariantNumeric: 'tabular-nums'},
  who: {position: 'relative', width: '44px', height: '44px', borderRadius: '22px', display: 'grid', placeItems: 'center', outlineColor: '#FFFFFF', opacity: {default: 0.7, ':hover': 1}},
  whoOn: {opacity: 1, boxShadow: 'inset 0 0 0 2.5px #FFFFFF'},
  sent: {
    position: 'absolute',
    insetInlineEnd: '-1px',
    bottom: '-1px',
    display: 'grid',
    placeItems: 'center',
    width: '18px',
    height: '18px',
    borderRadius: '9px',
    backgroundColor: '#7BD6A4',
    color: '#0E2A1C',
    boxShadow: '0 0 0 2px #25313A',
  },
  desk: {padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px'},
  letter: {
    backgroundColor: 'var(--paper)',
    borderRadius: '18px',
    paddingInline: '18px',
    paddingBlock: '16px',
    boxShadow: 'var(--shadow-low)',
    minHeight: '150px',
  },
  hello: {margin: 0, fontSize: '17px', lineHeight: '26px', color: 'var(--color-text-primary)', textWrap: 'pretty'},
  stubs: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px'},
  stub: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minHeight: '104px',
    padding: '14px 12px 12px',
    borderRadius: '18px',
    backgroundColor: {default: 'var(--paper)', ':active': 'var(--color-overlay-hover)'},
    boxShadow: 'var(--shadow-low)',
  },
  stubIcon: {color: 'var(--color-accent)', marginBlockEnd: 'auto'},
  stubBig: {fontSize: '17px', lineHeight: '22px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em'},
  stubNote: {fontSize: '13px', lineHeight: '17px', color: 'var(--color-text-secondary)'},
  owed: {color: 'var(--owed)', fontWeight: 600},
  done: {margin: 0, display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--good)', fontSize: '16px', lineHeight: '22px', fontWeight: 650, paddingInline: '4px'},
  pair: {display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px'},
  rows: {margin: 0, marginInline: '-8px', padding: 0, listStyleType: 'none'},
  row: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '54px', paddingInline: '8px', borderRadius: '14px', fontSize: '17px', lineHeight: '22px', backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  tick: {display: 'grid', placeItems: 'center', width: '26px', height: '26px', flexShrink: 0, borderRadius: '9px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'var(--color-on-accent)'},
  tickOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  add: {display: 'grid', gridTemplateColumns: '1fr 44px', gap: '8px', alignItems: 'center'},
  addButton: {width: '44px', height: '44px', borderRadius: '14px', display: 'grid', placeItems: 'center', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-accent)'},
  week: {display: 'grid', gridTemplateColumns: '44px repeat(5, minmax(0, 1fr))', gap: '6px', alignItems: 'center'},
  day: {textAlign: 'center', fontSize: '14px', lineHeight: '20px', fontWeight: 600},
  hour: {fontSize: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  slot: {height: '48px', borderRadius: '12px', textAlign: 'center', fontSize: '14px', fontWeight: 600, color: 'var(--color-accent)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  slotOn: {color: 'var(--color-on-accent)', backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}},
  slotBusy: {display: 'grid', placeItems: 'center', height: '48px', borderRadius: '12px', fontSize: '13px', color: 'var(--color-text-secondary)', backgroundImage: 'repeating-linear-gradient(135deg, var(--color-overlay-hover) 0 5px, transparent 5px 10px)'},
  bill: {display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '17px', lineHeight: '24px', fontVariantNumeric: 'tabular-nums'},
  line: {display: 'flex', justifyContent: 'space-between', gap: '12px'},
  total: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingBlockStart: '14px', borderBlockStartWidth: '2px', borderBlockStartStyle: 'dashed', borderBlockStartColor: 'var(--color-border-emphasized)', fontSize: '17px'},
  sum: {fontSize: '32px', lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.03em'},
  faint: {color: 'var(--color-text-secondary)'},
  day2: {display: 'flex', flexDirection: 'column', gap: '14px'},
  account: {display: 'grid', gridTemplateColumns: '44px 1fr auto', alignItems: 'center', gap: '12px', minHeight: '56px', fontSize: '17px', fontVariantNumeric: 'tabular-nums'},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M3 23L10 15L15 18.500L23 7" fill="none" stroke="#FFE38A" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20.500 3.500L26 7.500L24 10.500L18.500 6.500Z" fill="#FFFFFF" />
    </svg>
  );
}

// ============= PAGE =============

interface Draft {
  levels: number[];
  set: string[];
  extra: string[];
  slot: string;
  minutes: number;
  addOwed: boolean;
  isSent: boolean;
}

const DRAFTS: Record<string, Draft> = Object.fromEntries(
  STUDENTS.map(student => [
    student.id,
    {levels: student.topics.map(topic => topic.today), set: student.set, extra: [], slot: student.slot, minutes: student.minutes, addOwed: false, isSent: false},
  ]),
);

function totalOf(student: Student, draft: Draft): number {
  const lesson = student.prepaid > 0 ? Math.max(0, draft.minutes - 60) * (RATE / 60) : draft.minutes * (RATE / 60);
  return lesson + (draft.addOwed ? (student.owed?.amount ?? 0) : 0);
}

type Panel = 'homework' | 'next' | 'bill' | 'day';

export default function MobileTutorSessionNotes() {
  const [who, setWho] = useState('maya');
  const [drafts, setDrafts] = useState(DRAFTS);
  const [panel, setPanel] = useState<Panel>('homework');
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState('');

  const student = STUDENTS.find(each => each.id === who) ?? STUDENTS[0];
  const draft = drafts[student.id];
  const total = totalOf(student, draft);
  const [day, hour] = draft.slot.split(' ');
  const waiting = STUDENTS.filter(each => !drafts[each.id].isSent);
  const nextUp = waiting.find(each => each.id !== who);

  const change = (patch: Partial<Draft>) => setDrafts(all => ({...all, [student.id]: {...all[student.id], ...patch, isSent: patch.isSent ?? false}}));
  const open = (next: Panel) => {
    setPanel(next);
    setIsOpen(true);
  };
  const addTask = () => {
    const task = typed.trim();
    if (!task) return;
    change({extra: [...draft.extra, task], set: [...draft.set, task]});
    setTyped('');
  };
  const takenBy = (slot: string): string | undefined => {
    if (BUSY[slot]) return BUSY[slot];
    const other = STUDENTS.find(each => each.id !== student.id && drafts[each.id].slot === slot);
    return other?.name;
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header, s.header)}>
          <Mark />
          <div {...stylex.props(shell.grow)}>
            <Heading level={1} xstyle={shell.brand} style={{color: '#FFFFFF'}}>
              {student.name}, {student.subject}
            </Heading>
            <p {...stylex.props(s.sub)}>Today, {student.time}</p>
          </div>
          {STUDENTS.map(each => (
            <button
              key={each.id}
              type="button"
              aria-pressed={each.id === who}
              aria-label={\`\${each.name}\${drafts[each.id].isSent ? ', sent' : ''}\`}
              {...stylex.props(shell.tap, s.who, each.id === who && s.whoOn)}
              onClick={() => setWho(each.id)}>
              <Face student={each} size={36} />
              {drafts[each.id].isSent && (
                <span {...stylex.props(s.sent)}>
                  <Icon icon={CheckIcon} size="xsm" strokeWidth={3.5} />
                </span>
              )}
            </button>
          ))}
        </header>
        <Board
          student={student}
          levels={draft.levels}
          onLevel={(topic, level) => {
            if (draft.levels[topic] !== level) change({levels: draft.levels.map((old, i) => (i === topic ? level : old))});
          }}
        />

        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.desk)}>
            {draft.isSent && (
              <p {...stylex.props(s.done)}>
                <Icon icon={CheckIcon} size="sm" strokeWidth={3} />
                Sent to {student.home}
              </p>
            )}
            <article aria-label={\`Note to \${student.home}\`} aria-live="polite" {...stylex.props(s.letter)}>
              <p {...stylex.props(s.hello)}>Hi {student.home},</p>
              <p {...stylex.props(s.hello)}>{writeNote(student, draft.levels).join(' ')}</p>
            </article>
            <div {...stylex.props(s.stubs)}>
              <button type="button" {...stylex.props(shell.tap, s.stub)} onClick={() => open('homework')}>
                <span {...stylex.props(s.stubIcon)}>
                  <Icon icon={PencilIcon} size="md" />
                </span>
                <span {...stylex.props(s.stubBig)}>{draft.set.length === 0 ? 'None' : draft.set.length === 1 ? '1 thing' : \`\${draft.set.length} things\`}</span>
                <span {...stylex.props(s.stubNote)}>for homework</span>
              </button>
              <button type="button" {...stylex.props(shell.tap, s.stub)} onClick={() => open('next')}>
                <span {...stylex.props(s.stubIcon)}>
                  <Icon icon={CalendarIcon} size="md" />
                </span>
                <span {...stylex.props(s.stubBig)}>{day} {hour} PM</span>
                <span {...stylex.props(s.stubNote)}>next lesson</span>
              </button>
              <button type="button" {...stylex.props(shell.tap, s.stub)} onClick={() => open('bill')}>
                <span {...stylex.props(s.stubIcon)}>
                  <Icon icon={ReceiptTextIcon} size="md" />
                </span>
                <span {...stylex.props(s.stubBig)}>{money(total)}</span>
                {student.owed && !draft.addOwed ? (
                  <span {...stylex.props(s.stubNote, s.owed)}>{\`$\${student.owed.amount} behind\`}</span>
                ) : (
                  <span {...stylex.props(s.stubNote)}>{student.prepaid > 0 ? 'prepaid' : \`\${draft.minutes} minutes\`}</span>
                )}
              </button>
            </div>
          </div>
        </main>

        <footer {...stylex.props(shell.dock)}>
          {draft.isSent ? (
            <div {...stylex.props(s.pair)}>
              <Button label="Take it back" variant="secondary" xstyle={shell.cta} onClick={() => change({isSent: false})} />
              {nextUp ? (
                <Button label={\`Write up \${nextUp.name}\`} variant="primary" xstyle={shell.cta} onClick={() => setWho(nextUp.id)} />
              ) : (
                <Button label="See the day" variant="primary" xstyle={shell.cta} onClick={() => open('day')} />
              )}
            </div>
          ) : (
            <Button label={\`Send it all to \${student.home}\`} variant="primary" width="100%" xstyle={shell.cta} onClick={() => change({isSent: true})} />
          )}
        </footer>
      </div>

      <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label={{homework: 'Homework', next: 'Next lesson', bill: 'Bill', day: 'Today'}[panel]} height="hug" padding={5} style={SHEET}>
        {panel === 'homework' && (
          <div {...stylex.props(shell.sheetBody)}>
            <Heading level={2} xstyle={shell.title}>
              What should {student.name} do?
            </Heading>
            <ul {...stylex.props(s.rows)}>
              {[...student.topics.map(topic => topic.homework), ...draft.extra].map(task => {
                const isOn = draft.set.includes(task);
                return (
                  <li key={task}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isOn}
                      {...stylex.props(shell.tap, s.row)}
                      onClick={() => change({set: isOn ? draft.set.filter(each => each !== task) : [...draft.set, task]})}>
                      <span {...stylex.props(s.tick, isOn && s.tickOn)}>{isOn && <Icon icon={CheckIcon} size="sm" strokeWidth={3} />}</span>
                      {task}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div {...stylex.props(s.add)}>
              <TextInput label="Something else" isLabelHidden placeholder="Something else" value={typed} onChange={setTyped} onEnter={addTask} size="lg" controlStyle={{height: 44, fontSize: 16, borderRadius: 14}} />
              <button type="button" aria-label="Add homework" {...stylex.props(shell.tap, s.addButton)} onClick={addTask}>
                <Icon icon={PlusIcon} size="md" />
              </button>
            </div>
          </div>
        )}

        {panel === 'next' && (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.title}>
                {DAY_NAMES[day]} at {hour}
              </Heading>
              <p {...stylex.props(shell.note)}>{student.home} gets it as a calendar invite.</p>
            </div>
            <div {...stylex.props(s.week)}>
              <span />
              {DAYS.map(each => (
                <span key={each} {...stylex.props(s.day)}>
                  {each}
                </span>
              ))}
              {TIMES.map(time => [
                <span key={time} {...stylex.props(s.hour)}>
                  {time} PM
                </span>,
                ...DAYS.map(each => {
                  const slot = \`\${each} \${time}\`;
                  const other = takenBy(slot);
                  const isOn = draft.slot === slot;
                  return other ? (
                    <span key={slot} {...stylex.props(s.slotBusy)}>
                      {other}
                    </span>
                  ) : (
                    <button
                      key={slot}
                      type="button"
                      aria-pressed={isOn}
                      aria-label={\`\${DAY_NAMES[each]} at \${time} PM\`}
                      {...stylex.props(shell.tap, s.slot, isOn && s.slotOn)}
                      onClick={() => change({slot})}>
                      {isOn ? student.name : 'Free'}
                    </button>
                  );
                }),
              ])}
            </div>
            <Button label="Book it" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsOpen(false)} />
          </div>
        )}

        {panel === 'bill' && (
          <div {...stylex.props(shell.sheetBody)}>
            <Heading level={2} xstyle={shell.title}>
              How long did you stay?
            </Heading>
            <SegmentedControl label="Minutes" layout="fill" size="lg" value={String(draft.minutes)} onChange={value => change({minutes: Number(value)})}>
              {[45, 60, 75, 90].map(minutes => (
                <SegmentedControlItem key={minutes} value={String(minutes)} label={\`\${minutes} min\`} style={{minHeight: 44}} />
              ))}
            </SegmentedControl>
            <div {...stylex.props(s.bill)}>
              <div {...stylex.props(s.line)}>
                <span>
                  {draft.minutes} minutes <span {...stylex.props(s.faint)}>at \${RATE} an hour</span>
                </span>
                <span>{money(draft.minutes * (RATE / 60))}</span>
              </div>
              {student.prepaid > 0 && (
                <div {...stylex.props(s.line)}>
                  <span>
                    One prepaid lesson <span {...stylex.props(s.faint)}>{student.prepaid - 1} left</span>
                  </span>
                  <span>−{money(Math.min(60, draft.minutes) * (RATE / 60))}</span>
                </div>
              )}
              {student.owed && (
                <Switch
                  label={\`Add the $\${student.owed.amount} from \${student.owed.from}\`}
                  value={draft.addOwed}
                  onChange={addOwed => change({addOwed})}
                  labelPosition="start"
                  labelSpacing="spread"
                  width="100%"
                  style={{minHeight: 44}}
                />
              )}
              <div {...stylex.props(s.total)}>
                <span>{total === 0 ? 'Nothing to pay' : 'Due in 7 days'}</span>
                <span {...stylex.props(s.sum)}>{money(total)}</span>
              </div>
            </div>
            <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsOpen(false)} />
          </div>
        )}

        {panel === 'day' && (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.title}>
                {money(STUDENTS.reduce((sum, each) => sum + totalOf(each, drafts[each.id]), 0))} billed today
              </Heading>
              <p {...stylex.props(shell.note)}>All three went out, and next week is booked.</p>
            </div>
            <div>
              {STUDENTS.map(each => {
                const [d, h] = drafts[each.id].slot.split(' ');
                return (
                  <div key={each.id} {...stylex.props(s.account)}>
                    <Face student={each} size={40} />
                    <span>
                      <span {...stylex.props(shell.section)}>{each.name}</span>
                      <p {...stylex.props(shell.note)}>
                        Back {DAY_NAMES[d]} at {h}
                      </p>
                    </span>
                    <span>{totalOf(each, drafts[each.id]) === 0 ? 'Prepaid' : money(totalOf(each, drafts[each.id]))}</span>
                  </div>
                );
              })}
            </div>
            <Button label="Done for today" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsOpen(false)} />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};