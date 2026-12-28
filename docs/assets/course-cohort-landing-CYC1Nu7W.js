var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Course Cohort Landing — the page for Load-Bearing, a six-week live course
 * about systems that stay up.
 *
 * Frame: LayoutHeader (mark, links, apply) | LayoutContent, one scrolling
 * page: the bridge, the week and load controls joined to it, a week by the
 * clock, what past students' work could hold, the teacher, the hats and the
 * form, questions, footer.
 *
 * The course is a bridge you can load. Each week adds one real piece to it and
 * the slider sends more trucks across. Ask for more than the week can hold and
 * the deck breaks. In week six you cut a cable and it stays up.
 *
 * Responsive contract:
 * - >=1000px: the bridge spans the page, week and load sit side by side.
 * - 641-999px: a shorter bridge, week above load.
 * - <=640px: a close view of the same bridge, the clock keeps its 24 hours,
 *   links move to a menu.
 *
 * Container policy: no cards. The bridge, the clock, the load chart, and the
 * hats are drawings on the page.
 *
 * Fixture policy: six fixed weeks, five students, forty hats, summer time
 * offsets. No clocks, randomness, or photos. Trucks move on a CSS path and
 * stand still when motion is reduced.
 */

import {useMemo, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronDownIcon, MenuIcon, ScissorsIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Week {
  piece: string;
  title: string;
  text: string;
  make: string;
  /** Requests a second before it falls down. */
  holds: number;
}
const WEEKS: Week[] = [
  {piece: 'A plank', title: 'Find out what it holds', text: 'One server and one road. You work out on paper when it breaks, then you break it and see how wrong you were.', make: 'A load model for something you run', holds: 900},
  {piece: 'Two legs', title: 'Stop asking the same thing twice', text: 'Most requests want an answer you already gave. Put it somewhere close and learn when it goes stale.', make: 'A cache plan with an honest expiry', holds: 6_000},
  {piece: 'A truss', title: 'Share the weight', text: 'Many small copies hold more than one big one, as long as they agree. This is the week people argue.', make: 'A storage memo, defended live', holds: 40_000},
  {piece: 'An arch', title: 'Let things wait', text: 'A queue turns a spike into a slope. You learn what may wait, what may not, and who to tell.', make: 'A map of what fails, in order', holds: 200_000},
  {piece: 'Two towers', title: 'Split it without stopping', text: 'You cut the data in two while people are using it. We rehearse it four times and you do it once.', make: 'A runbook for a move with no downtime', holds: 900_000},
  {piece: 'Spare cables', title: 'Cut one on purpose', text: 'Something always snaps. In the last week you pick what, cut it in front of everyone, and explain why it held.', make: 'Your own design, tested by Nadia', holds: 2_000_000},
];
/** What week six still holds after the main cable is cut. */
const AFTER_CUT = 1_100_000;

interface City {
  id: string;
  name: string;
  /** Hours from London in September. */
  offset: number;
}
const CITIES: City[] = [
  {id: 'sf', name: 'San Francisco', offset: -8},
  {id: 'ny', name: 'New York', offset: -5},
  {id: 'sp', name: 'São Paulo', offset: -4},
  {id: 'ln', name: 'London', offset: 0},
  {id: 'bn', name: 'Berlin', offset: 1},
  {id: 'blr', name: 'Bengaluru', offset: 4.5},
  {id: 'syd', name: 'Sydney', offset: 9},
];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
interface Slot {
  name: string;
  day: number;
  /** London time for live slots, anyone's time for the rest. */
  start: number;
  hours: number;
  isLive: boolean;
}
const SLOTS: Slot[] = [
  {name: 'Read, 40 minutes', day: 0, start: 19, hours: 0.7, isLive: false},
  {name: 'Live lesson', day: 1, start: 17, hours: 1.5, isLive: true},
  {name: 'Build yours, 2 hours', day: 2, start: 18, hours: 2, isLive: false},
  {name: 'Live lesson', day: 3, start: 17, hours: 1.5, isLive: true},
  {name: 'Review', day: 4, start: 16, hours: 1, isLive: true},
];

interface Student {
  id: string;
  name: string;
  thing: string;
  before: number;
  after: number;
  said: string;
}
const STUDENTS: Student[] = [
  {id: 'noor', name: 'Noor Saleh', thing: 'Ticket sales for a football club', before: 1_200, after: 210_000, said: 'Derby day used to be the day I hid my phone. This year I went to the match.'},
  {id: 'jonas', name: 'Jonas Beck', thing: 'A lunch app for schools', before: 400, after: 38_000, said: 'Every child in the city orders at 11:55. We let the kitchen wait and the children not. That was the whole trick.'},
  {id: 'mirela', name: 'Mirela Pop', thing: 'Payments for a taxi company', before: 7_500, after: 640_000, said: 'I split our database on a Tuesday afternoon. Nobody noticed, which is a strange thing to be proud of.'},
  {id: 'tunde', name: 'Tunde Alabi', thing: 'Weather alerts for farms', before: 2_000, after: 95_000, said: 'Storms do not arrive evenly. In week four I stopped pretending that they did.'},
  {id: 'grace', name: 'Grace Lim', thing: 'A game with one very famous player', before: 9_000, after: 1_300_000, said: 'One person had forty million followers and they all lived on one server. They do not any more.'},
];

const TAKEN = 22;
const HATS = 40;
type Plan = 'once' | 'three' | 'alone';
const PLANS: Record<Plan, {label: string; short: string; price: string; note: string; cta: string}> = {
  once: {label: 'Pay once', short: 'Once', price: '$1,200', note: 'Until 1 August, then $1,400. A seat in every live lesson, and your work read by Nadia each week.', cta: 'Take a hat'},
  three: {label: 'Pay in three', short: 'In three', price: '3 × $420', note: 'That is $1,260, so $60 more than paying once. The rest is the same.', cta: 'Take a hat'},
  alone: {label: 'Go alone', short: 'Alone', price: '$340', note: 'The recordings and exercises, for good. Nobody reads your work, and most people stop at week three.', cta: 'Get the recordings'},
};
const QUESTIONS = [
  {q: 'Am I ready for this?', a: 'If you have run something in production and been woken by it, yes. If you are still learning your first language, come next year.'},
  {q: 'What if I miss a lesson?', a: 'The recording is up within two hours and your group will fill you in. Miss more than three and we move you to the next cohort for free.'},
  {q: 'Will my company pay?', a: 'About two in three do. We send you a one-page letter for your manager that says what you will bring back.'},
  {q: 'Can I get my money back?', a: 'All of it until the end of week two. You do not have to say why.'},
];

/** 412,300 becomes 410,000, so the number reads like one a person would say. */
function tidy(value: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1);
  return Math.round(value / unit) * unit;
}
const say = (value: number) => (value >= 1_000_000 ? \`\${(value / 1_000_000).toFixed(1).replace('.0', '')} million\` : value.toLocaleString('en-US'));
const clock = (value: number) => {
  const minutes = Math.round((((value % 24) + 24) % 24) * 60);
  return \`\${Math.floor(minutes / 60)}:\${String(minutes % 60).padStart(2, '0')}\`;
};

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#C93A0A, #FF7D4D)',
  '--color-text-accent': 'light-dark(#C93A0A, #FF8E63)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B0B00)',
  '--color-accent-muted': 'light-dark(rgba(201, 58, 10, 0.1), rgba(255, 125, 77, 0.16))',
  '--color-neutral': 'light-dark(rgba(13, 34, 48, 0.08), rgba(223, 236, 242, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #0A141B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #14222C)',
  '--color-background-card': 'light-dark(#FFFFFF, #14222C)',
  '--color-text-primary': 'light-dark(#0D2230, #E6F0F4)',
  '--color-text-secondary': 'light-dark(#4C6170, #98ACB8)',
  '--color-border': 'light-dark(rgba(13, 34, 48, 0.16), rgba(230, 240, 244, 0.17))',
  '--color-track': 'light-dark(rgba(13, 34, 48, 0.2), rgba(230, 240, 244, 0.25))',
  '--text-label-size': '15px',
  '--lb-sky': 'light-dark(#CFE4EC, #10222E)',
  '--lb-far': 'light-dark(#B4D2DD, #183140)',
  '--lb-near': 'light-dark(#93BDCC, #21404F)',
  '--lb-rock': 'light-dark(#1D3B4C, #060D12)',
  '--lb-rock-lit': 'light-dark(#2C5063, #0D1A22)',
  '--lb-water': 'light-dark(#3F8AA6, #15455A)',
  '--lb-wave': 'light-dark(#8FC3D6, #2C6C86)',
  '--lb-steel': 'light-dark(#F0490F, #FF7D4D)',
  '--lb-steel-old': 'light-dark(#B5340A, #C9511F)',
  '--lb-on-steel': '#2B0B00',
  '--lb-road': 'light-dark(#0D2230, #E6F0F4)',
  '--lb-stone': 'light-dark(#F3EBDD, #8FA0A8)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const cross = stylex.keyframes({from: {offsetDistance: '0%'}, to: {offsetDistance: '100%'}});
const fall = stylex.keyframes({from: {transform: 'rotate(0deg)'}});
const grow = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-14px)'}});
const bob = stylex.keyframes({from: {transform: 'translateY(-2px)'}, to: {transform: 'translateY(4px)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--lb-sky)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontSize: 20, fontWeight: 690, letterSpacing: '-0.035em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- the bridge ----
  hero: {backgroundColor: 'var(--lb-sky)', overflow: 'hidden', paddingBlockStart: {default: 24, [PHONE]: 14}},
  h1: {margin: 0, marginInlineStart: {default: -6, [PHONE]: -2}, color: 'inherit', fontSize: {default: 'clamp(84px, 8.500vw, 128px)', [STACK]: 'clamp(58px, 10.800vw, 96px)'}, lineHeight: 0.94, fontWeight: 650, letterSpacing: '-0.068em', textWrap: 'balance'},
  under: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: {default: 40, [PHONE]: 16}, flexWrap: 'wrap', marginBlockStart: {default: 18, [PHONE]: 14}},
  lede: {margin: 0, color: 'inherit', fontSize: 18, lineHeight: '28px', maxWidth: 560, textWrap: 'pretty'},
  dates: {display: 'flex', alignItems: 'center', gap: 18},
  cta: {height: 48, paddingInline: 24, fontSize: 17},
  scene: {display: 'block', width: '100%', height: 'auto', overflow: 'visible', marginBlockStart: {default: -8, [PHONE]: 0}},
  piece: {animationName: {default: grow, [REDUCED]: 'none'}, animationDuration: '420ms', animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)'},
  truck: {offsetRotate: 'auto', animationName: {default: cross, [REDUCED]: 'none'}, animationDuration: '46s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  half: {animationName: {default: fall, [REDUCED]: 'none'}, animationDuration: '620ms', animationTimingFunction: 'cubic-bezier(0.6, 0, 0.7, 1.300)'},
  float: {animationName: {default: bob, [REDUCED]: 'none'}, animationDuration: '1.800s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite', animationDirection: 'alternate'},

  // ---- week and load ----
  desk: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 28, paddingBlockStart: {default: 26, [PHONE]: 22}},
  weeks: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', columnGap: 4},
  week: {
    display: 'block',
    padding: 0,
    paddingBlockStart: 9,
    borderWidth: 0,
    borderBlockStartWidth: 5,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-track)',
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    font: 'inherit',
    fontSize: 16,
    lineHeight: '20px',
    minHeight: 44,
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 3,
  },
  weekDone: {borderBlockStartColor: 'var(--lb-steel-old)'},
  weekOn: {borderBlockStartColor: 'var(--lb-steel)', color: 'var(--color-text-primary)', fontWeight: 650},
  weekTitle: {margin: 0, marginBlockStart: 14, color: 'inherit', fontSize: {default: 30, [PHONE]: 26}, lineHeight: 1.12, fontWeight: 620, letterSpacing: '-0.042em'},
  weekText: {margin: 0, marginBlockStart: 6, fontSize: 17, lineHeight: '26px', color: 'inherit', minHeight: {default: 78, [PHONE]: 130}, textWrap: 'pretty', maxWidth: 690},
  loadHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  loadBig: {fontSize: {default: 46, [PHONE]: 38}, lineHeight: 1, fontWeight: 630, letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums'},
  slide: {marginBlock: '8px 4px'},
  verdict: {margin: 0, flexGrow: 1, flexBasis: 200, minHeight: 52, fontSize: 17, lineHeight: '26px', color: 'inherit', textWrap: 'pretty'},
  verdictRow: {display: 'flex', alignItems: 'flex-start', gap: 16, marginBlockStart: 8},
  fell: {color: 'var(--color-text-accent)', fontWeight: 650},

  // ---- shared ----
  section: {paddingBlockStart: {default: 124, [PHONE]: 82}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 62, [PHONE]: 41}, lineHeight: 1, fontWeight: 630, letterSpacing: '-0.058em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', maxWidth: 540, textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  head: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 24, marginBlockEnd: {default: 36, [PHONE]: 24}},

  // ---- the clock ----
  city: {width: {default: 240, [PHONE]: '100%'}},
  hours: {position: 'relative', height: 28, marginInlineStart: {default: 64, [PHONE]: 44}, color: 'var(--color-text-secondary)', fontSize: 15, fontVariantNumeric: 'tabular-nums'},
  hour: {position: 'absolute', transform: 'translateX(-50%)'},
  day: {display: 'grid', gridTemplateColumns: {default: '64px minmax(0, 1fr)', [PHONE]: '44px minmax(0, 1fr)'}, alignItems: 'center'},
  lane: {position: 'relative', height: {default: 58, [PHONE]: 54}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  night: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--lb-sky)', opacity: 0.72},
  slot: {position: 'absolute', insetBlock: 9, borderRadius: 5, minWidth: 9, transitionProperty: 'inset-inline-start', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.2, 1)'},
  live: {backgroundColor: 'var(--lb-steel)'},
  loose: {borderWidth: 2, borderStyle: 'dashed', borderColor: 'var(--color-text-secondary)'},
  slotName: {position: 'absolute', insetBlock: 0, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', gap: 8, fontSize: {default: 17, [PHONE]: 16}, transitionProperty: 'inset-inline-start, inset-inline-end', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}},
  hourNote: {minHeight: 26, marginBlockStart: 18, textWrap: 'pretty'},

  // ---- what they hold ----
  axis: {position: 'relative', height: 26, marginInlineStart: {default: 364, [STACK]: 0}, marginInlineEnd: {default: 48, [STACK]: 0}, color: 'var(--color-text-secondary)', fontSize: 15},
  axisMark: {position: 'absolute', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  axisOdd: {display: {default: 'block', [PHONE]: 'none'}},
  axisFirst: {transform: 'none'},
  axisLast: {transform: 'translateX(-100%)'},
  student: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  studentHead: {
    display: 'grid',
    gridTemplateColumns: {default: '340px minmax(0, 1fr) 24px', [STACK]: 'minmax(0, 1fr) 24px'},
    gridTemplateAreas: {default: '"who bar arrow"', [STACK]: '"who arrow" "bar bar"'},
    columnGap: 24,
    rowGap: 4,
    alignItems: 'center',
    width: '100%',
    minHeight: 84,
    padding: 0,
    paddingBlock: {default: 0, [STACK]: 14},
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  who: {gridArea: 'who'},
  whoName: {display: 'block', fontSize: 22, lineHeight: '27px', fontWeight: 600, letterSpacing: '-0.03em', color: {default: 'inherit', ':is(button:hover *)': 'var(--color-text-accent)'}},
  bar: {gridArea: 'bar', position: 'relative', height: 44},
  beam: {position: 'absolute', insetBlockStart: 30, height: 8, borderRadius: 4, backgroundColor: 'var(--lb-steel)'},
  dot: {position: 'absolute', insetBlockStart: 25, width: 18, height: 18, borderRadius: 9, transform: 'translateX(-50%)', borderWidth: 4, borderStyle: 'solid', borderColor: 'var(--lb-steel)', backgroundColor: 'var(--color-background-body)'},
  dotFull: {backgroundColor: 'var(--lb-steel)'},
  dotLabel: {position: 'absolute', insetBlockStart: 0, transform: 'translateX(-50%)', fontSize: 16, lineHeight: '22px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  dotLabelEnd: {transform: {default: 'translateX(-50%)', [PHONE]: 'translateX(calc(-100% + 9px))'}},
  arrow: {gridArea: 'arrow', display: 'grid', justifyItems: 'center', transitionProperty: 'transform', transitionDuration: {default: '200ms', [REDUCED]: '0ms'}},
  arrowOn: {transform: 'rotate(180deg)'},
  said: {margin: 0, color: 'inherit', paddingInlineStart: {default: 364, [STACK]: 0}, paddingBlock: '4px 30px', fontSize: {default: 25, [PHONE]: 21}, lineHeight: 1.36, letterSpacing: '-0.025em', maxWidth: 1040, textWrap: 'pretty'},
  last: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- teacher ----
  teacher: {marginBlockStart: {default: 124, [PHONE]: 82}, backgroundColor: 'var(--lb-steel)', color: 'var(--lb-on-steel)', overflow: 'hidden'},
  teacherIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 420px) minmax(0, 1fr)', [STACK]: '260px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: {default: 72, [STACK]: 32}, alignItems: 'end'},
  portrait: {display: 'block', width: {default: '100%', [PHONE]: 260}, height: 'auto', overflow: 'visible', marginBlockStart: {default: 48, [PHONE]: 28}, marginInline: 'auto', order: {default: 0, [PHONE]: 1}},
  teacherText: {paddingBlock: {default: 72, [PHONE]: 48}, paddingBlockEnd: {default: 72, [PHONE]: 0}, alignSelf: 'center'},
  teacherLede: {margin: 0, color: 'inherit', marginBlockStart: 20, fontSize: {default: 25, [STACK]: 21}, lineHeight: 1.42, letterSpacing: '-0.02em', maxWidth: 620, textWrap: 'pretty'},

  // ---- hats ----
  join: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 460px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 36, alignItems: 'start'},
  hats: {display: 'grid', gridTemplateColumns: {default: 'repeat(8, minmax(0, 1fr))'}, columnGap: {default: 14, [PHONE]: 7}, rowGap: {default: 16, [PHONE]: 10}, marginBlockStart: 32},
  hat: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  form: {display: 'grid', gap: 18},
  price: {fontSize: {default: 72, [PHONE]: 56}, lineHeight: 1, fontWeight: 630, letterSpacing: '-0.062em', fontVariantNumeric: 'tabular-nums', marginBlockStart: 8},
  planNote: {margin: 0, fontSize: 17, lineHeight: '26px', color: 'inherit', minHeight: 78, textWrap: 'pretty'},

  // ---- questions ----
  questions: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: {default: 40, [PHONE]: 28}},
  q: {margin: 0, marginBlockEnd: 6, color: 'inherit', fontSize: 25, lineHeight: '30px', fontWeight: 610, letterSpacing: '-0.036em'},
  a: {margin: 0, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty', maxWidth: 540},
  footer: {marginBlockStart: {default: 112, [PHONE]: 76}, paddingBlock: 40, backgroundColor: 'var(--lb-rock)', color: '#D5E3EA', fontSize: 16},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 20},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= THE BRIDGE =============

interface Span {
  w: number;
  left: number;
  right: number;
}
const DECK = 214;
const FLOOR = 352;
const TOP = 40;
const TALL = 412;
const line = (points: [number, number][]) => \`M\${points.map(([x, y]) => \`\${x.toFixed(1)} \${y.toFixed(1)}\`).join('L')}\`;
/** A point on the curve that hangs from a to b with its middle at \`low\`. */
const hang = (u: number, ya: number, yb: number, low: number) => {
  const c = 2 * low - (ya + yb) / 2;
  return (1 - u) ** 2 * ya + 2 * u * (1 - u) * c + u ** 2 * yb;
};
const hangPath = (xa: number, ya: number, xb: number, yb: number, low: number) => \`M\${xa} \${ya}Q\${(xa + xb) / 2} \${2 * low - (ya + yb) / 2} \${xb} \${yb}\`;

function Truck({paint}: {paint: string}) {
  return (
    <g transform="translate(-21 -6)">
      <path d="M0-22h27v20H0Z" fill={paint} />
      <path d="M28-16h8l6 8v6H28Z" fill="var(--lb-steel-old)" />
      <path d="M31-13h4l4 5h-8Z" fill="#DCEFF5" />
      <circle cx="8" cy="-1" r="4.500" fill="#0D2230" stroke="#FFFFFF" strokeWidth="1.500" />
      <circle cx="33" cy="-1" r="4.500" fill="#0D2230" stroke="#FFFFFF" strokeWidth="1.500" />
    </g>
  );
}
const CARGO = ['#FFFFFF', '#FFC94A', '#FFFFFF', '#7FD1BE', '#FFFFFF'];

interface BridgeProps {
  week: number;
  load: number;
  holds: number;
  isCut: boolean;
}

function Bridge({week, load, holds, isCut}: BridgeProps) {
  const isStacked = useMediaQuery('(max-width: 999px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const {w, left, right}: Span = isPhone ? {w: 480, left: 46, right: 434} : isStacked ? {w: 900, left: 116, right: 784} : {w: 1440, left: 250, right: 1190};
  const ratio = load / holds;
  const isDown = ratio > 1;
  const count = week >= 2 ? 3 : 1;
  const size = (right - left) / count;
  const p1 = count === 3 ? left + size : left;
  const p2 = count === 3 ? right - size : right;
  const mid = (left + right) / 2;
  const sag = isDown ? 5 : Math.min(1, ratio) ** 0.8 * (count === 1 ? 62 : 17) * (isPhone ? 0.7 : 1);
  const deckAt = (x: number) => (x <= left || x >= right ? DECK : DECK + sag * Math.sin(Math.PI * (((x - left) / size) % 1)));
  const steps = (from: number, to: number, gap: number) => {
    const n = Math.max(1, Math.round(Math.abs(to - from) / gap));
    return Array.from({length: n + 1}, (_, i) => from + ((to - from) * i) / n);
  };
  const road = (from: number, to: number) => line(steps(from, to, 10).map(x => [x, deckAt(x)]));
  const spans = count === 3 ? [[left, p1], [p1, p2], [p2, right]] : [[left, right]];
  const whole = spans.filter(([from]) => !isDown || from !== p1);
  const steel = (at: number) => (week === at ? 'var(--lb-steel)' : 'var(--lb-steel-old)');
  // The broken halves swing from the legs until they touch the water.
  const half = mid - p1;
  const swing = (Math.asin(Math.min(0.82, (FLOOR - DECK - 6) / half)) * 180) / Math.PI;
  const share = (Math.log10(load) - 2) / 4.300;
  const trucks = Math.max(1, Math.round((isPhone ? 1 : 2) + share * (w / (isPhone ? 80 : 96))));
  const path = \`path("\${road(-60, w + 60)}")\`;

  return (
    <svg viewBox={\`0 0 \${w} \${TALL}\`} role="img" aria-label={isDown ? \`The bridge has fallen. Week \${week} holds \${say(holds)} a second\` : \`The week \${week} bridge, carrying \${say(load)} a second\`} {...stylex.props(s.scene)}>
      <path d={\`M-900 \${FLOOR}V250c200-60 380-40 520-90s260-20 420 40 240-70 420-60 260 90 460 50 260-110 440-60 420 60 900 40V\${FLOOR}Z\`} fill="var(--lb-far)" />
      <path d={\`M-900 \${FLOOR}V300c260-30 420 20 640-20s300-10 480 20 320-50 520-30 300 40 520 0 480 10 1000 0V\${FLOOR}Z\`} fill="var(--lb-near)" />
      <rect x="-900" y={FLOOR - 14} width={w + 1800} height="400" fill="var(--lb-water)" />
      <g stroke="var(--lb-wave)" strokeWidth="3" strokeLinecap="round">
        {[[0.24, 14, 46], [0.37, 34, 30], [0.52, 8, 38], [0.61, 38, 54], [0.74, 18, 34], [0.45, 48, 24]].map(([x, y, long]) => (
          <path key={x} d={\`M\${left + x * (right - left)} \${FLOOR + y}h\${long}\`} />
        ))}
      </g>

      {/* two legs, week two */}
      {week >= 2 && (
        <g {...stylex.props(s.piece)}>
          {[p1, p2].map(x => (
            <path key={x} d={\`M\${x - 13} \${DECK}h26l5 \${TALL - DECK - 16}h-36Z\`} fill="var(--lb-stone)" />
          ))}
        </g>
      )}
      {/* an arch, week four */}
      {week >= 4 && (
        <g fill="none" stroke={steel(4)} strokeLinecap="round" {...stylex.props(s.piece)}>
          {whole.map(([from, to]) => (
            <g key={from}>
              <path d={hangPath(from + 8, FLOOR - 8, to - 8, FLOOR - 8, DECK + 50)} strokeWidth="9" />
              {steps(from + 8, to - 8, 34)
                .slice(1, -1)
                .map(x => (
                  <path key={x} d={\`M\${x} \${deckAt(x)}V\${hang((x - from - 8) / (to - from - 16), FLOOR - 8, FLOOR - 8, DECK + 50)}\`} strokeWidth="3" />
                ))}
            </g>
          ))}
        </g>
      )}
      {/* a truss, week three */}
      {week >= 3 && (
        <g fill="none" stroke={steel(3)} strokeWidth="4" strokeLinejoin="round" {...stylex.props(s.piece)}>
          {whole.map(([from, to]) => {
            const xs = steps(from + 4, to - 4, 17);
            return (
              <g key={from}>
                <path d={line(xs.map((x, i) => [x, deckAt(x) + (i % 2 === 0 ? 4 : 32)]))} />
                <path d={line(xs.slice(1, -1).map(x => [x, deckAt(x) + 32]))} strokeWidth="6" />
              </g>
            );
          })}
        </g>
      )}
      {/* two towers and the main cable, week five */}
      {week >= 5 && (
        <g fill="none" stroke={steel(5)} {...stylex.props(s.piece)}>
          {[[left - size * 0.42, p1], [right + size * 0.42, p2]].map(([from, to]) => (
            <g key={from}>
              <path d={hangPath(from, DECK, to, TOP, DECK - 66)} strokeWidth="6" />
              {steps(from, to, 22)
                .slice(3, -1)
                .map(x => (
                  <path key={x} d={\`M\${x} \${deckAt(x)}V\${hang((x - from) / (to - from), DECK, TOP, DECK - 66)}\`} strokeWidth="2.200" />
                ))}
            </g>
          ))}
          {isCut || isDown ? (
            <path d={\`M\${p1} \${TOP}c14 30 2 70 16 104s-4 34 6 50M\${p2} \${TOP}c-14 30 0 62-14 98s6 36-6 58\`} strokeWidth="6" strokeLinecap="round" />
          ) : (
            <>
              <path d={hangPath(p1, TOP, p2, TOP, DECK - 30 + sag * 0.6)} strokeWidth="6" />
              {steps(p1, p2, 22)
                .slice(1, -1)
                .map(x => (
                  <path key={x} d={\`M\${x} \${deckAt(x)}V\${hang((x - p1) / (p2 - p1), TOP, TOP, DECK - 30 + sag * 0.6)}\`} strokeWidth="2.200" />
                ))}
            </>
          )}
          {[p1, p2].map(x => (
            <path key={x} d={\`M\${x - 10} \${DECK + 6}V\${TOP - 8}M\${x + 10} \${DECK + 6}V\${TOP - 8}M\${x - 14} \${TOP - 6}h28M\${x - 10} \${TOP + 40}h20M\${x - 10} \${TOP + 92}h20M\${x - 10} \${TOP + 138}h20\`} strokeWidth="8" />
          ))}
        </g>
      )}
      {/* spare cables, week six */}
      {week >= 6 && !isDown && (
        <g fill="none" stroke="var(--lb-steel)" strokeWidth="3" {...stylex.props(s.piece)}>
          {[p1, p2].flatMap(x =>
            [-1, 1].flatMap(way =>
              [0.24, 0.45, 0.66, 0.87].map((reach, i) => {
                const to = x + way * reach * (size / 2) * (way * (x - mid) > 0 ? 1.300 : 1);
                return <path key={\`\${x}\${way}\${i}\`} d={\`M\${x + way * 8} \${TOP + 8 + (3 - i) * 15}L\${to} \${deckAt(to)}\`} />;
              }),
            ),
          )}
        </g>
      )}

      {/* the banks */}
      <path d={\`M-900 \${TALL + 300}V\${DECK + 4}H\${left}l-6 40 14 34-10 40 16 60V\${TALL + 300}Z\`} fill="var(--lb-rock)" />
      <path d={\`M\${w + 900} \${TALL + 300}V\${DECK + 4}H\${right}l8 36-16 40 10 34-14 64V\${TALL + 300}Z\`} fill="var(--lb-rock)" />
      <path d={\`M\${left - 74} \${DECK + 40}l46 10-20 46-40-6ZM\${left - 190} \${DECK + 90}l60-8 14 40-50 14ZM\${right + 40} \${DECK + 52}l54-10 20 44-56 12ZM\${right + 150} \${DECK + 104}l40-12 26 30-40 20Z\`} fill="var(--lb-rock-lit)" />

      {/* the road */}
      <g fill="none" stroke="var(--lb-road)" strokeWidth="9" strokeLinejoin="round">
        {isDown ? (
          <>
            <path d={road(-900, p1)} />
            <path d={road(p2, w + 900)} />
            <g style={{transform: \`rotate(\${swing}deg)\`, transformOrigin: \`\${p1}px \${DECK}px\`}} {...stylex.props(s.half)}>
              <path d={\`M\${p1} \${DECK}H\${mid - 12}l8 5-14 4\`} />
            </g>
            <g style={{transform: \`rotate(\${-swing}deg)\`, transformOrigin: \`\${p2}px \${DECK}px\`}} {...stylex.props(s.half)}>
              <path d={\`M\${p2} \${DECK}H\${mid + 14}l-10 4 12 5\`} />
            </g>
          </>
        ) : (
          <path d={road(-900, w + 900)} />
        )}
      </g>
      {isDown ? (
        <g>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <g key={i}>
              <g transform={\`translate(\${p1 - 40 - i * 58} \${DECK})\`}>
                <Truck paint={CARGO[i % 5]} />
              </g>
              <g transform={\`translate(\${p2 + 70 + i * 74} \${DECK})\`}>
                <Truck paint={CARGO[(i + 2) % 5]} />
              </g>
            </g>
          ))}
          <g transform={\`translate(\${mid - 6} \${FLOOR + 10}) rotate(-24)\`}>
            <g {...stylex.props(s.float)}>
              <Truck paint="#FFC94A" />
            </g>
          </g>
          <path d={\`M\${mid - 44} \${FLOOR + 8}h84\`} stroke="var(--lb-wave)" strokeWidth="5" strokeLinecap="round" />
        </g>
      ) : (
        Array.from({length: trucks}, (_, i) => (
          <g key={\`\${trucks}-\${i}\`} style={{offsetPath: path, offsetDistance: \`\${((i + 0.5) / trucks) * 100}%\`, animationDelay: \`\${(-46 * (i + 0.5)) / trucks}s\`}} {...stylex.props(s.truck)}>
            <Truck paint={CARGO[i % 5]} />
          </g>
        ))
      )}
    </svg>
  );
}

function Hero({onApply}: {onApply: () => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [week, setWeek] = useState(6);
  const [power, setPower] = useState(5.6);
  const [isCut, setCut] = useState(false);
  const load = tidy(10 ** power);
  const now = WEEKS[week - 1];
  const holds = week === 6 && isCut ? AFTER_CUT : now.holds;
  const isDown = load > holds;
  const enough = WEEKS.findIndex(item => item.holds >= load) + 1;
  return (
    <>
      <section {...stylex.props(s.hero)}>
        <div {...stylex.props(s.wrap)}>
          <h1 {...stylex.props(s.h1)}>Build one that holds</h1>
          <div {...stylex.props(s.under)}>
            <p {...stylex.props(s.lede)}>Load-Bearing is a live course about systems that stay up. Six weeks, forty people, and one bridge you keep adding to until it carries two million.</p>
            <div {...stylex.props(s.dates)}>
              <Button variant="primary" label="Take a hat" onClick={onApply} xstyle={s.cta} />
              <span>
                14 September to
                <br />
                23 October 2026
              </span>
            </div>
          </div>
        </div>
        <Bridge week={week} load={load} holds={holds} isCut={isCut && week === 6} />
      </section>
      <section aria-label="Six weeks" {...stylex.props(s.wrap, s.desk)}>
        <div>
          <div role="group" aria-label="Week" {...stylex.props(s.weeks)}>
            {WEEKS.map((item, i) => {
              const isOn = i + 1 === week;
              const isDone = i + 1 < week;
              return (
                <button
                  key={item.piece}
                  type="button"
                  aria-pressed={isOn}
                  aria-label={\`Week \${i + 1}, \${item.piece}\`}
                  onClick={() => {
                    setWeek(i + 1);
                    setCut(false);
                  }}
                  {...stylex.props(s.week, isDone && s.weekDone, isOn && s.weekOn)}
                >
                  {isPhone ? i + 1 : item.piece}
                </button>
              );
            })}
          </div>
          <div aria-live="polite">
            <h2 {...stylex.props(s.weekTitle)}>
              Week {week}. {now.title}
            </h2>
            <p {...stylex.props(s.weekText)}>
              {now.text} <span {...stylex.props(s.strong)}>You make: {now.make.charAt(0).toLowerCase() + now.make.slice(1)}.</span>
            </p>
          </div>
        </div>
        <div>
          <div {...stylex.props(s.loadHead)}>
            <span {...stylex.props(s.loadBig)}>{say(load)}</span>
            <span {...stylex.props(s.quiet)}>{isPhone ? 'a second' : 'requests a second'}</span>
          </div>
          <div {...stylex.props(s.slide)}>
            <Slider label="Requests a second" isLabelHidden valueDisplay="none" min={2} max={6.3} step={0.05} value={power} onChange={setPower} formatValue={value => say(tidy(10 ** value))} />
          </div>
          <div {...stylex.props(s.verdictRow)}>
            <p aria-live="polite" {...stylex.props(s.verdict)}>
            {isDown ? (
              <>
                <span {...stylex.props(s.fell)}>It fell down at {say(holds)}.</span> {isCut ? 'Mend the cable, or send less.' : \`Week \${enough} would carry this.\`}
              </>
            ) : isCut ? (
              <>The main cable is gone and it is still up. It now holds {say(holds)}.</>
            ) : (
              <>
                This one holds {say(holds)}. {load / holds > 0.7 ? 'Look at the road, it is close.' : 'Push it until it breaks.'}
              </>
            )}
          </p>
          {week === 6 && <Button variant="secondary" size="lg" label={isCut ? 'Mend the cable' : 'Cut a cable'} icon={<Icon icon={ScissorsIcon} size="sm" color="inherit" />} onClick={() => setCut(!isCut)} style={{flexShrink: 0}} />}
          </div>
        </div>
      </section>
    </>
  );
}

// ============= A WEEK BY THE CLOCK =============

function Clock() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [cityId, setCityId] = useState('ny');
  const city = CITIES.find(item => item.id === cityId) ?? CITIES[0];
  const placed = useMemo(
    () =>
      SLOTS.map(slot => {
        const at = slot.isLive ? slot.start + city.offset : slot.start;
        return {...slot, day: slot.day + Math.floor(at / 24), start: ((at % 24) + 24) % 24};
      }),
    [city],
  );
  const lesson = placed[1];
  const isAsleep = lesson.start < 6 || lesson.start >= 23;
  const marks = isPhone ? [0, 6, 12, 18] : [0, 3, 6, 9, 12, 15, 18, 21];
  return (
    <>
      <div {...stylex.props(s.head)}>
        <div>
          <h2 {...stylex.props(s.h2)}>Under seven hours a week</h2>
          <p {...stylex.props(s.sub)}>Orange is live and happens once. The dashed parts are yours, so put them wherever you like.</p>
        </div>
        <div {...stylex.props(s.city)}>
          <Selector label="You are in" size="lg" value={cityId} onChange={value => setCityId(value)} options={CITIES.map(item => ({value: item.id, label: item.name}))} width="100%" />
        </div>
      </div>
      <div aria-hidden {...stylex.props(s.hours)}>
        {marks.map(hour => (
          <span key={hour} style={{insetInlineStart: \`\${(hour / 24) * 100}%\`}} {...stylex.props(s.hour)}>
            {hour}:00
          </span>
        ))}
      </div>
      {DAYS.map((day, at) => (
        <div key={day} {...stylex.props(s.day)}>
          <span {...stylex.props(s.strong)}>{day}</span>
          <div {...stylex.props(s.lane)}>
            <span style={{insetInlineStart: 0, width: \`\${(7 / 24) * 100}%\`}} {...stylex.props(s.night)} />
            <span style={{insetInlineStart: \`\${(22 / 24) * 100}%\`, insetInlineEnd: 0}} {...stylex.props(s.night)} />
            {placed
              .filter(slot => slot.day === at)
              .map(slot => {
                const from = (slot.start / 24) * 100;
                const to = ((slot.start + slot.hours) / 24) * 100;
                const isLate = slot.start + slot.hours / 2 > (isPhone ? 11.7 : 16);
                const label = slot.isLive ? \`\${slot.name}, \${clock(slot.start)}\` : slot.name;
                return (
                  <span key={slot.name}>
                    <span style={{insetInlineStart: \`\${from}%\`, width: \`\${to - from}%\`}} {...stylex.props(s.slot, slot.isLive ? s.live : s.loose)} />
                    <span style={isLate ? {insetInlineEnd: \`calc(\${100 - from}% + 10px)\`} : {insetInlineStart: \`calc(\${to}% + 10px)\`}} {...stylex.props(s.slotName, slot.isLive && s.strong, s.num)}>
                      {label}
                    </span>
                  </span>
                );
              })}
          </div>
        </div>
      ))}
      <div {...stylex.props(s.last)} />
      <div aria-live="polite" {...stylex.props(s.hourNote)}>
        {isAsleep ? \`The live lessons are at \${clock(lesson.start)} in \${city.name}. Please sleep. Watch the recording and send us your work, which about five people do each time.\` : \`The live lessons start at \${clock(lesson.start)} in \${city.name}. Recordings are up two hours later.\`}
      </div>
    </>
  );
}

// ============= WHAT THEY HOLD =============

/** Along the chart, from 100 a second to two million. */
const along = (value: number) => ((Math.log10(value) - 2) / (Math.log10(2_000_000) - 2)) * 100;

function Held() {
  const [openId, setOpenId] = useState<string | null>('mirela');
  return (
    <>
      <div {...stylex.props(s.head)}>
        <div>
          <h2 {...stylex.props(s.h2)}>What theirs could hold</h2>
          <p {...stylex.props(s.sub)}>Five real systems from the last cohort. We loaded each one until it fell, in week one and again in week six.</p>
        </div>
      </div>
      <div aria-hidden {...stylex.props(s.axis)}>
        {[100, 1_000, 10_000, 100_000, 1_000_000].map((value, i) => (
          <span key={value} style={{insetInlineStart: \`\${along(value)}%\`}} {...stylex.props(s.axisMark, i % 2 === 1 && s.axisOdd, i === 0 && s.axisFirst, i === 4 && s.axisLast)}>
            {['100 a second', '1,000', '10,000', '100,000', '1 million'][i]}
          </span>
        ))}
      </div>
      {STUDENTS.map(student => {
        const isOpen = openId === student.id;
        const from = along(student.before);
        const to = along(student.after);
        const isFar = to > 90;
        return (
          <div key={student.id} {...stylex.props(s.student)}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : student.id)} {...stylex.props(s.studentHead)}>
              <span {...stylex.props(s.who)}>
                <span {...stylex.props(s.whoName)}>{student.name}</span>
                <span {...stylex.props(s.quiet)}>{student.thing}</span>
              </span>
              <span {...stylex.props(s.bar)}>
                <span style={{insetInlineStart: \`\${from}%\`, width: \`\${to - from}%\`}} {...stylex.props(s.beam)} />
                <span style={{insetInlineStart: \`\${from}%\`}} {...stylex.props(s.dot)} />
                <span style={{insetInlineStart: \`\${to}%\`}} {...stylex.props(s.dot, s.dotFull)} />
                <span style={{insetInlineStart: \`\${from}%\`}} {...stylex.props(s.dotLabel, s.quiet)}>
                  {say(student.before)}
                </span>
                <span style={{insetInlineStart: \`\${to}%\`}} {...stylex.props(s.dotLabel, s.strong, isFar && s.dotLabelEnd)}>
                  {say(student.after)}
                </span>
              </span>
              <span {...stylex.props(s.arrow, isOpen && s.arrowOn)}>
                <Icon icon={ChevronDownIcon} size="md" color="inherit" />
              </span>
            </button>
            {isOpen && <p {...stylex.props(s.said)}>“{student.said}”</p>}
          </div>
        );
      })}
      <div {...stylex.props(s.last)} />
    </>
  );
}

// ============= THE TEACHER =============

function Nadia() {
  return (
    <svg viewBox="0 0 420 430" aria-hidden {...stylex.props(s.portrait)}>
      <path d="M118 210c-34 60-30 140-14 190h212c16-50 20-130-14-190Z" fill="#1A1216" />
      <path d="M182 262h56v80h-56Z" fill="#7C4A30" />
      <path d="M182 288c16 16 40 16 56 0v20c-16 16-40 16-56 0Z" fill="#000000" opacity="0.18" />
      <path d="M20 440c0-92 44-126 146-136 20 26 68 26 88 0 102 10 146 44 146 136Z" fill="#0D2230" />
      <path d="M92 326l34-14 28 128h-46ZM328 326l-34-14-28 128h46Z" fill="#FFC94A" />
      <ellipse cx="210" cy="206" rx="64" ry="78" fill="#8A5437" />
      <path d="M142 170c0-60 30-84 68-84s68 24 68 84c-22-14-44-20-68-20s-46 6-68 20Z" fill="#1A1216" />
      {/* the hat */}
      <path d="M126 148c0-62 34-98 84-98s84 36 84 98Z" fill="#FFFFFF" />
      <path d="M196 46c0-8 4-12 14-12s14 4 14 12v66h-28Z" fill="#E4EDF1" />
      <path d="M104 148c0-8 6-12 14-12h184c8 0 14 4 14 12s-6 12-14 12H118c-8 0-14-4-14-12Z" fill="#FFFFFF" />
      <path d="M118 160h184c-20 8-52 12-92 12s-72-4-92-12Z" fill="#000000" opacity="0.16" />
      <circle cx="186" cy="208" r="6.500" fill="#160E0C" />
      <circle cx="234" cy="208" r="6.500" fill="#160E0C" />
      <path d="M172 192c8-6 18-6 26-2M222 190c8-4 18-4 26 2" stroke="#160E0C" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M211 212c-4 12-9 17-3 22h9" stroke="#160E0C" strokeWidth="3.500" strokeLinecap="round" fill="none" opacity="0.5" />
      <path d="M186 254q24 20 48 0Z" fill="#FFFFFF" stroke="#160E0C" strokeWidth="4" strokeLinejoin="round" />
      {/* a rolled-up drawing under her arm */}
      <g transform="rotate(-24 330 380)">
        <rect x="236" y="360" width="190" height="40" rx="6" fill="#FFFFFF" />
        <ellipse cx="426" cy="380" rx="9" ry="20" fill="#CFE4EC" />
        <path d="M296 360h16v40h-16Z" fill="#7FD1BE" />
      </g>
    </svg>
  );
}

// ============= HATS AND FORM =============

function Hat({paint, isWorn}: {paint: string; isWorn: boolean}) {
  return (
    <svg viewBox="0 0 60 40" aria-hidden {...stylex.props(s.hat)}>
      {isWorn ? (
        <path d="M10 28C10 13 19 5 30 5s20 8 20 23M4 32h52" stroke="var(--color-track)" strokeWidth="2.500" strokeLinecap="round" fill="none" />
      ) : (
        <g>
          <path d="M9 30C9 13 18 4 30 4s21 9 21 26Z" fill={paint} />
          <path d="M26 3h8v18h-8Z" fill="#000000" opacity="0.14" />
          <rect x="2" y="27" width="56" height="8" rx="4" fill={paint} />
          <path d="M9 34h42c-8 3-34 3-42 0Z" fill="#000000" opacity="0.2" />
        </g>
      )}
    </svg>
  );
}

function Join() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [plan, setPlan] = useState<Plan>('once');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{name?: string; email?: string}>({});
  const [joined, setJoined] = useState<Plan | null>(null);
  const picked = PLANS[plan];
  const hasHat = joined !== null && joined !== 'alone';
  const left = HATS - TAKEN - (hasHat ? 1 : 0);
  const submit = () => {
    const next = {
      name: name.trim() === '' ? 'Enter your name' : undefined,
      email: /^\\S+@\\S+\\.\\S+$/.test(email.trim()) ? undefined : email.trim() === '' ? 'Enter your email' : 'That address is missing something',
    };
    setErrors(next);
    if (!next.name && !next.email) setJoined(plan);
  };
  const first = name.trim().split(/\\s+/)[0];
  return (
    <div {...stylex.props(s.join)}>
      <div>
        <h2 {...stylex.props(s.h2)}>{left} hats on the wall</h2>
        <p {...stylex.props(s.sub)}>Forty people is as many as Nadia can read each week. When the hats are gone, the next cohort is in January.</p>
        <div role="img" aria-label={\`\${left} of \${HATS} places left\`} {...stylex.props(s.hats)}>
          {Array.from({length: HATS}, (_, i) => {
            const isYours = hasHat && i === TAKEN;
            return <Hat key={i} isWorn={i < TAKEN} paint={isYours ? '#FFC94A' : 'var(--lb-steel)'} />;
          })}
        </div>
        {hasHat && (
          <p style={{marginBlockStart: 18}} {...stylex.props(s.planNote, s.strong)}>
            The yellow one is yours, {first}.
          </p>
        )}
      </div>
      {joined ? (
        <div role="status" {...stylex.props(s.form)}>
          <h3 {...stylex.props(s.weekTitle)}>{joined === 'alone' ? \`It is all yours, \${first}\` : \`See you on 14 September, \${first}\`}</h3>
          <span>
            {joined === 'alone' ? \`The recordings are on their way to \${email.trim()}. If you get stuck at week three, you can move into a live cohort and we take the $340 off.\` : \`Nadia will write to \${email.trim()} this week and ask what you run and what scares you about it. Nothing is charged until you answer.\`}
          </span>
          <div>
            <Button size="lg" variant="secondary" label="Change my mind" onClick={() => setJoined(null)} />
          </div>
        </div>
      ) : (
        <div {...stylex.props(s.form)}>
          <SegmentedControl label="How to pay" size="lg" layout="fill" value={plan} onChange={value => setPlan(value as Plan)}>
            {(Object.keys(PLANS) as Plan[]).map(id => (
              <SegmentedControlItem key={id} value={id} label={isPhone ? PLANS[id].short : PLANS[id].label} />
            ))}
          </SegmentedControl>
          <div {...stylex.props(s.price)}>{picked.price}</div>
          <p {...stylex.props(s.planNote)}>{picked.note}</p>
          <TextInput
            size="lg"
            label="Your name"
            value={name}
            onChange={value => {
              setName(value);
              setErrors({});
            }}
            status={errors.name ? {type: 'error', message: errors.name} : undefined}
            width="100%"
          />
          <TextInput
            size="lg"
            type="email"
            label="Your email"
            value={email}
            onChange={value => {
              setEmail(value);
              setErrors({});
            }}
            onEnter={submit}
            status={errors.email ? {type: 'error', message: errors.email} : undefined}
            width="100%"
          />
          <div>
            <Button variant="primary" label={picked.cta} onClick={submit} xstyle={s.cta} />
          </div>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

function BridgeMark() {
  return (
    <svg width="32" height="22" viewBox="0 0 32 22" fill="none" stroke="var(--lb-steel)" strokeWidth="2.600" aria-hidden>
      <path d="M9 21V2M23 21V2M1 14C5 13 8 8 9 3c2 8 12 8 14 0 1 5 4 10 8 11" />
      <path d="M0 16h32" stroke="var(--lb-road)" strokeWidth="3.200" />
    </svg>
  );
}

export default function CourseCohortLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const clockRef = useRef<HTMLElement>(null);
  const heldRef = useRef<HTMLElement>(null);
  const joinRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Your week', onClick: () => go(clockRef)},
    {label: 'Results', onClick: () => go(heldRef)},
  ];
  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <BridgeMark />
                Load-Bearing
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Join" onClick={() => go(joinRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <Hero onApply={() => go(joinRef)} />

              <section ref={clockRef} {...stylex.props(s.wrap, s.section)}>
                <Clock />
              </section>

              <section ref={heldRef} {...stylex.props(s.wrap, s.section)}>
                <Held />
              </section>

              <section {...stylex.props(s.teacher)}>
                <div {...stylex.props(s.wrap, s.teacherIn)}>
                  <Nadia />
                  <div {...stylex.props(s.teacherText)}>
                    <h2 {...stylex.props(s.h2)}>Nadia has dropped a few</h2>
                    <p {...stylex.props(s.teacherLede)}>Nadia Osei ran payments at a company that went from 900 to 40,000 requests a second in two years. It fell over eleven times. She teaches from those eleven, with the graphs, the messages, and the names taken out.</p>
                    <p {...stylex.props(s.teacherLede)}>This is her ninth cohort. 1,214 people have a hat.</p>
                  </div>
                </div>
              </section>

              <section ref={joinRef} {...stylex.props(s.wrap, s.section)}>
                <Join />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.questions)}>
                  {QUESTIONS.map(item => (
                    <div key={item.q}>
                      <h3 {...stylex.props(s.q)}>{item.q}</h3>
                      <p {...stylex.props(s.a)}>{item.a}</p>
                    </div>
                  ))}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>No real bridges were harmed. Several servers were.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Letter for your manager', 'Past cohorts', 'Refunds', 'nadia@loadbearing.example'].map(link => (
                    <a key={link} href="#course-cohort-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};