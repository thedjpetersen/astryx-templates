var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Comparison Landing — the page Northbeam sends people who use Gridware.
 *
 * Frame: LayoutHeader (mark, links, trial) | LayoutContent, one scrolling
 * page: the race, twelve things side by side, the cost of both, one weekend of
 * moving, when to stay, questions, trial.
 *
 * The hero is a race. Both products get the same question at the same moment,
 * each on its own ground with its own clock, and you wait for the slow one the
 * way its customers do. The rest of the page argues with your numbers: tick
 * what matters and only that is counted, enter what you pay and the page will
 * tell you to stay if staying is cheaper.
 *
 * Responsive contract:
 * - >=1040px: the two lanes run side by side, the table has four columns.
 * - 800-1039px: lanes stay side by side, cost controls sit above the chart.
 * - <=799px: lanes stack.
 * - <=640px: each table row becomes a small block, links move to
 *   a menu.
 *
 * Container policy: the two product windows and the terminal are the only
 * boxes. The comparison is ruled rows.
 *
 * Fixture policy: three questions, twelve rows, fixed prices. The race clock
 * runs on animation frames after a press. No network, dates, or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type FormEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, CopyIcon, MenuIcon, RotateCcwIcon} from 'lucide-react';

// ============= FIXTURES =============

type QuestionId = 'week' | 'late' | 'out';

interface Question {
  id: QuestionId;
  short: string;
  answer: string;
  detail: string;
  /** Seconds to an answer, middle of five runs. */
  fast: number;
  slow: number;
  unit: string;
  columns: [string, string, string];
  rows: {label: string; value: number; change: string}[];
}
const QUESTIONS: Question[] = [
  {
    id: 'week',
    short: 'Which week sold the most?',
    answer: 'The week of November 23',
    detail: '4,180 orders, a third more than the week before.',
    fast: 0.4,
    slow: 2.9,
    unit: '',
    columns: ['WK_START', 'ORD_CT', 'CHG_PCT'],
    rows: [
      {label: 'Oct 5', value: 2210, change: '+1.2'},
      {label: 'Oct 12', value: 2340, change: '+5.9'},
      {label: 'Oct 19', value: 2290, change: '-2.1'},
      {label: 'Oct 26', value: 2480, change: '+8.3'},
      {label: 'Nov 2', value: 2610, change: '+5.2'},
      {label: 'Nov 9', value: 2790, change: '+6.9'},
      {label: 'Nov 16', value: 3140, change: '+12.5'},
      {label: 'Nov 23', value: 4180, change: '+33.1'},
      {label: 'Nov 30', value: 3720, change: '-11.0'},
    ],
  },
  {
    id: 'late',
    short: 'Who ships late?',
    answer: 'Reno',
    detail: '9.4% of its orders left after the promised day.',
    fast: 0.3,
    slow: 3.4,
    unit: '%',
    columns: ['WHSE_CD', 'LATE_PCT', 'CHG_PTS'],
    rows: [
      {label: 'Boise', value: 2.1, change: '-0.2'},
      {label: 'Dallas', value: 3.8, change: '+0.4'},
      {label: 'Reno', value: 9.4, change: '+3.7'},
      {label: 'Akron', value: 4.6, change: '-0.9'},
      {label: 'Tampa', value: 5.2, change: '+0.1'},
      {label: 'Salem', value: 1.7, change: '-0.3'},
    ],
  },
  {
    id: 'out',
    short: 'What runs out first?',
    answer: 'Enamel mugs',
    detail: '1,960 went out last week and 840 are left.',
    fast: 0.6,
    slow: 4.1,
    unit: '',
    columns: ['ITEM_DESC', 'QTY_OUT_7D', 'CHG_PCT'],
    rows: [
      {label: 'Socks', value: 1240, change: '+4.0'},
      {label: 'Mugs', value: 1960, change: '+61.2'},
      {label: 'Caps', value: 710, change: '-3.8'},
      {label: 'Totes', value: 980, change: '+9.1'},
      {label: 'Soap', value: 560, change: '+0.7'},
      {label: 'Lamps', value: 320, change: '-6.6'},
      {label: 'Tees', value: 1410, change: '+12.4'},
    ],
  },
];
const questionOf = (id: QuestionId) => QUESTIONS.find(item => item.id === id) ?? QUESTIONS[0];

type Winner = 'us' | 'same' | 'them';
interface Point {
  id: string;
  what: string;
  us: string;
  them: string;
  winner: Winner;
}
const POINTS: Point[] = [
  {id: 'seat', what: 'What a person costs', us: '$29 a month, everything in it', them: '$19 to $89, and most pay $54', winner: 'us'},
  {id: 'renewal', what: 'What renewal does to the price', us: 'Nothing, for three years', them: 'Raises it about 11%', winner: 'us'},
  {id: 'open', what: 'Opening a dashboard', us: '0.4 seconds', them: '2.9 seconds', winner: 'us'},
  {id: 'fresh', what: 'How old the data is', us: 'Under a second', them: 'Up to five minutes', winner: 'us'},
  {id: 'load', what: 'Loading a million rows', us: '4 minutes', them: '52 minutes, overnight', winner: 'us'},
  {id: 'reply', what: 'When support writes back', us: 'Within an hour, on every plan', them: 'Within a day, on the top plan', winner: 'us'},
  {id: 'move', what: 'Help moving in', us: 'Free above 20 people', them: 'Through a partner, at their price', winner: 'us'},
  {id: 'plugs', what: 'Warehouses it connects to', us: '14', them: '6, and files for the rest', winner: 'us'},
  {id: 'api', what: 'Using the API', us: 'On every plan', them: 'On the top plan', winner: 'us'},
  {id: 'test', what: 'Somewhere safe to try things', us: 'As many copies as you like', them: 'One copy, on two plans', winner: 'us'},
  {id: 'audit', what: 'An outside security audit', us: 'Every year', them: 'Every year', winner: 'same'},
  {id: 'own', what: 'Running it on your own servers', us: 'No', them: 'Yes, since 2014', winner: 'them'},
];
const WINNERS: {id: Winner; label: string}[] = [
  {id: 'us', label: 'Northbeam is better'},
  {id: 'same', label: 'Same'},
  {id: 'them', label: 'Gridware is better'},
];

const OUR_PRICE = 29;
const RAISE = 1.11;

const STEPS = [
  {
    id: 'export',
    name: 'Export',
    minutes: 20,
    from: '4:00',
    says: 'One command copies your dashboards, saved questions, and permissions out of Gridware. You do not need to ask them.',
    log: ['Connected to gridware as you', 'Found 38 dashboards, 214 questions, 40 people', 'Copied everything in 19 min 42 s'],
  },
  {
    id: 'match',
    name: 'Match',
    minutes: 60,
    from: '4:20',
    says: 'We match 92% of your fields without help and list the rest. This is the hour that needs a person who knows the data.',
    log: ['Matched 1,164 of 1,265 fields', '101 fields need you, sorted by how often they are used', 'Nothing moves until you say so'],
  },
  {
    id: 'import',
    name: 'Import',
    minutes: 35,
    from: '5:20',
    says: 'Your history, owners, and schedules come across as they were. Go and get something to eat.',
    log: ['Loading 2,100,000 records', 'Kept seven years of history and who changed what', 'Loaded in 34 min 08 s'],
  },
  {
    id: 'check',
    name: 'Check',
    minutes: 30,
    from: '5:55',
    says: 'We open every dashboard in both products and compare the numbers. Anything that differs is shown to you side by side.',
    log: ['Comparing 38 dashboards', '38 of 38 show the same numbers', 'Ready. Gridware is still running'],
  },
];
const COMMAND = 'npx northbeam move --from gridware';
const WORK_MINUTES = STEPS.reduce((sum, step) => sum + step.minutes, 0);
/** Friday 4 pm to Monday 9 am. */
const DAYS = [
  {name: 'Friday', short: 'Fri', hours: 8},
  {name: 'Saturday', short: 'Sat', hours: 24},
  {name: 'Sunday', short: 'Sun', hours: 24},
  {name: 'Monday', short: 'Mon', hours: 9},
];
const WEEKEND_HOURS = DAYS.reduce((sum, day) => sum + day.hours, 0);
const WORK_SHARE = (WORK_MINUTES / 60 / WEEKEND_HOURS) * 100;

const STAY = [
  {lead: 'You run it on your own servers', text: 'We only run in the cloud, and that is not changing in 2027. Gridware has done this well since 2014.'},
  {lead: 'You need Synfax or Coreline 9', text: 'Gridware has certified connections to both. We would have you passing files around, and you would hate it.'},
  {lead: 'You pay less than $26 a person', text: 'Some old contracts do. Even with their raises, staying is cheaper than us for the next three years.'},
];

const ASKED = [
  {q: 'Does everyone really finish in a weekend?', a: 'Nine in ten did, across the last 412 moves. The largest had 3,000 people and eleven years of history, and took nine days. If yours looks like that one, we tell you before you start.'},
  {q: 'We are in the middle of a contract. Is it still worth it?', a: 'Often. We take up to three months of what you still owe Gridware off your first year. Send us the contract and we will do the sums with you, including when the answer is to wait.'},
  {q: 'Can we run both for a while?', a: 'Yes, for 30 days, free. Northbeam reads from the same sources and changes nothing, so you can keep both open and compare.'},
  {q: 'Who did the timing?', a: 'We did, in May 2026, on one workspace of 40 people and 2.1 million records. Both products had the same sources and had been opened once already. Each time is the middle of five runs, and the test is public so you can run it yourself.'},
];

const usd = (value: number) => \`$\${Math.round(value).toLocaleString('en-US')}\`;
/** For the narrow bars. */
const shortUsd = (value: number) => (value >= 100000 ? \`$\${Math.round(value / 1000)}k\` : usd(value));

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#2438DB, #9DA9FF)',
  '--color-text-accent': 'light-dark(#2438DB, #AAB4FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1040)',
  '--color-accent-muted': 'light-dark(rgba(36, 56, 219, 0.1), rgba(157, 169, 255, 0.26))',
  '--color-background-body': 'light-dark(#FFFFFF, #0F1016)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1D28)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1D28)',
  '--color-text-secondary': 'light-dark(#565A68, #A9ADBC)',
  '--nb-blue': 'light-dark(#2438DB, #18206B)',
  '--nb-lane': 'light-dark(#FFD23F, #191C33)',
  '--nb-lane-ink': 'light-dark(#15183F, #FFD23F)',
  '--nb-lane-text': 'light-dark(#15183F, #E9EAF5)',
  '--nb-grid': 'light-dark(#D3D0C7, #25252A)',
  '--nb-grid-ink': 'light-dark(#33322E, #A5A39B)',
  '--nb-grid-text': 'light-dark(#33322E, #D8D6CF)',
  '--nb-grid-money': 'light-dark(#D3D0C7, #4B4A45)',
  '--nb-soft': 'light-dark(#EDEFF5, #242632)',
  '--nb-grid-bar': 'light-dark(#A5A196, #64625B)',
} as CSSProperties;

/** The one field on the blue ground stays white paper in both schemes. */
const onPaper = {colorScheme: 'light', '--color-text-primary': '#15183F', '--color-text-secondary': '#565A68', '--color-accent': '#2438DB', '--color-background-surface': '#FFFFFF', '--color-background-card': '#FFFFFF', '--color-error-muted': '#FFE4E1', '--color-text-error': '#A11B12'} as CSSProperties;

/** Controls that sit on the blue ground. */
const onBlue = {colorScheme: 'dark', '--color-text-primary': '#FFFFFF', '--color-accent': '#FFD23F', '--color-on-accent': '#15183F', '--color-text-secondary': 'rgba(255, 255, 255, 0.84)'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const TIGHT = '@media (max-width: 799px)';
const LAPTOP = '@media (max-width: 1279px)';
const STACK = '@media (max-width: 1039px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const grow = stylex.keyframes({'0%': {transform: 'scaleY(0)'}, '100%': {transform: 'scaleY(1)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--nb-blue)', color: '#FFFFFF'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, minHeight: 36, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 720, letterSpacing: '-0.04em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- the race ----
  ask: {backgroundColor: 'var(--nb-blue)', color: '#FFFFFF'},
  askIn: {display: 'grid', gap: {default: 22, [PHONE]: 16}, paddingBlockStart: {default: 20, [PHONE]: 8}, paddingBlockEnd: {default: 30, [PHONE]: 22}},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 92, [STACK]: 60, [PHONE]: 47}, lineHeight: {default: '92px', [STACK]: '62px', [PHONE]: '47px'}, fontWeight: 740, letterSpacing: '-0.062em', textWrap: 'balance'},
  askRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 14},
  asks: {display: 'flex', flexWrap: 'wrap', gap: 8},
  askPill: {
    minHeight: 44,
    paddingInline: {default: 18, [PHONE]: 14},
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 22,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', '@media (hover: hover)': 'rgba(255, 255, 255, 0.14)'}},
    color: '#FFFFFF',
    fontFamily: 'inherit',
    fontSize: 16,
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: '#FFD23F',
    outlineOffset: 2,
  },
  askPillOn: {backgroundColor: {default: '#FFFFFF', ':hover': '#FFFFFF'}, borderColor: '#FFFFFF', color: '#15183F', fontWeight: 600},
  cta: {height: 44, paddingInline: 20, fontSize: 16, flexShrink: 0},
  lanes: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [TIGHT]: 'minmax(0, 1fr)'}},
  lane: {display: 'flex', paddingBlockStart: {default: 18, [PHONE]: 12}, paddingBlockEnd: {default: 40, [PHONE]: 28}},
  laneUs: {justifyContent: 'flex-end', backgroundColor: 'var(--nb-lane)', color: 'var(--nb-lane-text)'},
  laneThem: {backgroundColor: 'var(--nb-grid)', color: 'var(--nb-grid-text)'},
  laneIn: {width: '100%', maxWidth: {default: 656, [TIGHT]: 'none'}, boxSizing: 'border-box'},
  laneInUs: {paddingInlineStart: {default: 32, [PHONE]: 16}, paddingInlineEnd: {default: 32, [PHONE]: 16}},
  laneInThem: {paddingInlineStart: {default: 32, [PHONE]: 16}, paddingInlineEnd: {default: 32, [PHONE]: 16}},
  laneTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, marginBlockEnd: {default: 8, [PHONE]: 4}},
  laneName: {margin: 0, color: 'inherit', fontSize: {default: 27, [PHONE]: 22}, lineHeight: '32px', fontWeight: 680, letterSpacing: '-0.035em'},
  clock: {display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap'},
  clockNum: {fontSize: {default: 124, [LAPTOP]: 104, [STACK]: 72, [PHONE]: 70}, lineHeight: 1, fontWeight: 740, letterSpacing: '-0.07em', fontVariantNumeric: 'tabular-nums'},
  clockUs: {color: 'var(--nb-lane-ink)'},
  clockThem: {color: 'var(--nb-grid-ink)'},

  // ---- our window ----
  ours: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'auto minmax(0, 1fr)', gap: 14, height: {default: 344, [PHONE]: 270}, boxSizing: 'border-box', padding: {default: 24, [PHONE]: 16}, borderRadius: 14, backgroundColor: 'var(--color-background-card)', color: 'var(--color-text-primary)', boxShadow: 'var(--shadow-med)'},
  answer: {fontSize: {default: 27, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '27px'}, fontWeight: 700, letterSpacing: '-0.038em'},
  answerMore: {color: 'var(--color-text-secondary)'},
  bars: {display: 'flex', alignItems: 'stretch', gap: {default: 10, [PHONE]: 5}, minHeight: 0},
  barCol: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr) auto', flexGrow: 1, flexBasis: 0, minWidth: 0, gap: 6, textAlign: 'center'},
  barWell: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', minHeight: 0},
  barFill: {width: '100%', borderRadius: 5, backgroundColor: 'var(--color-accent-muted)', transformOrigin: '50% 100%', animationName: {default: grow, [STILL]: 'none'}, animationDuration: '320ms', animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)'},
  barTop: {backgroundColor: 'var(--color-accent)'},
  barValue: {fontSize: {default: 16, [PHONE]: 14}, lineHeight: '24px', fontWeight: 680, fontVariantNumeric: 'tabular-nums'},
  barLabel: {display: 'flex', justifyContent: 'center', fontSize: {default: 14, [PHONE]: 12}, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', letterSpacing: '-0.01em'},
  barLabelTop: {color: 'var(--color-text-primary)', fontWeight: 660},
  barLabelSkip: {visibility: {default: 'visible', [LAPTOP]: 'hidden'}},

  // ---- their window: a picture of old software, so its colors are literal ----
  theirs: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'auto auto minmax(0, 1fr) auto', height: {default: 344, [PHONE]: 312}, boxSizing: 'border-box', padding: 3, backgroundColor: '#D6D2C8', color: '#111111', colorScheme: 'light', fontFamily: 'Tahoma, Verdana, sans-serif', fontSize: 13, lineHeight: '18px', boxShadow: 'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #55534D, inset 2px 2px 0 #ECE9E1, inset -2px -2px 0 #97948A, var(--shadow-med)', cursor: 'default'},
  title: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: 6, height: 24, backgroundColor: '#4A5A7A', color: '#FFFFFF', fontWeight: 700},
  titleKeys: {display: 'flex', gap: 2},
  titleKey: {width: 16, height: 14, backgroundColor: '#D6D2C8', boxShadow: 'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #55534D'},
  menu: {display: 'flex', gap: 14, paddingInline: 8, paddingBlock: 3, overflow: 'hidden', whiteSpace: 'nowrap'},
  sheet: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.3fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, gap: 4, padding: 4, minHeight: 0},
  well: {overflow: 'hidden', minHeight: 0, backgroundColor: '#FFFFFF', boxShadow: 'inset 1px 1px 0 #7C7970, inset -1px -1px 0 #ECE9E1', padding: 1},
  cells: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1.2fr) minmax(0, 1.1fr) minmax(0, 1fr)', fontVariantNumeric: 'tabular-nums'},
  cell: {paddingInline: 5, height: 22, lineHeight: '22px', borderInlineEndWidth: 1, borderInlineEndStyle: 'solid', borderInlineEndColor: '#C4C1B8', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: '#C4C1B8', whiteSpace: 'nowrap', overflow: 'hidden'},
  cellHead: {backgroundColor: '#E2DFD6', fontWeight: 700, fontSize: 12},
  cellEnd: {textAlign: 'end'},
  plot: {display: {default: 'flex', [STACK]: 'none'}, alignItems: 'flex-end', gap: 3, paddingInline: 12, paddingBlockStart: 30, paddingBlockEnd: 14},
  plotBar: {flexGrow: 1, backgroundColor: '#7A8AA8', boxShadow: 'inset -3px 0 0 #56647F, inset 0 2px 0 #A9B6CE'},
  status: {display: 'flex', justifyContent: 'space-between', gap: 8, paddingInline: 8, paddingBlock: 2, whiteSpace: 'nowrap', overflow: 'hidden'},
  waiting: {position: 'absolute', insetInlineStart: '50%', insetBlockStart: '46%', width: 'min(300px, 84%)', boxSizing: 'border-box', transform: 'translate(-50%, -50%)', padding: 14, backgroundColor: '#D6D2C8', boxShadow: 'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #55534D, 3px 3px 0 rgba(0, 0, 0, 0.24)'},
  blocks: {display: 'flex', gap: 2, height: 18, marginBlockStart: 8, padding: 3, backgroundColor: '#FFFFFF', boxShadow: 'inset 1px 1px 0 #7C7970, inset -1px -1px 0 #ECE9E1'},
  block: {flexGrow: 1, flexBasis: 0, backgroundColor: 'transparent'},
  blockOn: {backgroundColor: '#4A5A7A'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '40px'}, fontWeight: 730, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 940},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 640, textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- twelve things ----
  tally: {display: 'flex', gap: 4, marginBlockStart: 32, marginBlockEnd: 20},
  score: {
    display: 'grid',
    alignContent: 'space-between',
    justifyItems: 'start',
    minWidth: {default: 128, [PHONE]: 84},
    height: {default: 116, [PHONE]: 104},
    boxSizing: 'border-box',
    padding: {default: 14, [PHONE]: 10},
    borderWidth: 0,
    borderRadius: 8,
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    transitionProperty: 'flex-grow, opacity',
    transitionDuration: {default: '260ms', [STILL]: '0ms'},
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
    outlineOffset: 2,
  },
  scoreUs: {backgroundColor: 'var(--nb-blue)', color: '#FFFFFF'},
  scoreSame: {backgroundColor: 'var(--nb-soft)', color: 'var(--color-text-primary)'},
  scoreThem: {backgroundColor: 'var(--nb-grid-money)', color: 'var(--nb-grid-text)'},
  scoreOff: {opacity: 0.4},
  scoreNum: {marginInlineStart: -2, fontSize: {default: 50, [PHONE]: 38}, lineHeight: 1, fontWeight: 740, letterSpacing: '-0.055em'},
  scoreName: {fontSize: {default: 15, [PHONE]: 14}, lineHeight: '18px', fontWeight: 580},
  tallyNote: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, minHeight: 36, marginBlockEnd: 12, fontSize: 17},
  table: {margin: 0, padding: 0, listStyle: 'none'},
  point: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 32,
    rowGap: 4,
    minHeight: 64,
    paddingBlock: {default: 8, [PHONE]: 14},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: {default: 18, [PHONE]: 16},
  },
  pointHead: {display: {default: 'grid', [PHONE]: 'none'}, minHeight: 44, borderBlockStartWidth: 0, fontWeight: 660},
  pointWhat: {display: 'flex', alignItems: 'center', gap: 10},
  pointText: {flexGrow: 1, paddingBlock: 4, fontSize: {default: 20, [PHONE]: 18}, fontWeight: 640, letterSpacing: '-0.024em', cursor: 'pointer'},
  side: {display: 'flex', alignItems: 'baseline', gap: 10, paddingInlineStart: {default: 0, [PHONE]: 34}, color: 'var(--color-text-secondary)'},
  sideWin: {color: 'var(--color-text-primary)', fontWeight: 620},
  sideMark: {flexShrink: 0, marginBlockStart: 7, alignSelf: 'flex-start', width: 10, height: 10, borderRadius: 3},
  markUs: {backgroundColor: 'var(--color-accent)'},
  markThem: {backgroundColor: 'var(--nb-grid-bar)'},
  markNone: {backgroundColor: 'transparent'},
  sideWho: {display: {default: 'none', [PHONE]: 'inline'}, flexShrink: 0, width: 84},

  // ---- cost ----
  cost: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 400px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 40, marginBlockStart: 40, alignItems: 'stretch'},
  costSide: {display: 'grid', alignContent: 'space-between', gap: 28},
  dials: {display: 'grid', gap: 24},
  dialHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBlockEnd: 6},
  dialValue: {fontSize: 21, fontWeight: 690, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  keep: {fontSize: {default: 76, [PHONE]: 58}, lineHeight: 1, fontWeight: 740, letterSpacing: '-0.062em', fontVariantNumeric: 'tabular-nums'},
  keepLead: {fontSize: 21, lineHeight: '28px', fontWeight: 660, letterSpacing: '-0.025em', marginBlockEnd: 6},
  keepNote: {marginBlockStart: 12, minHeight: 72, maxWidth: 380, textWrap: 'pretty', color: 'var(--color-text-secondary)', fontSize: 17, lineHeight: '25px'},
  years: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: {default: 32, [PHONE]: 12}},
  year: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr) auto', gap: 10},
  pair: {display: 'flex', alignItems: 'flex-end', gap: 4, height: {default: 360, [PHONE]: 240}, borderBlockEndWidth: 2, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-text-primary)'},
  money: {display: 'grid', alignContent: 'start', flexGrow: 1, flexBasis: 0, minWidth: 0, minHeight: 34, boxSizing: 'border-box', paddingBlockStart: 8, paddingInline: {default: 10, [LAPTOP]: 2}, textAlign: {default: 'start', [LAPTOP]: 'center'}, borderStartStartRadius: 6, borderStartEndRadius: 6, fontSize: {default: 18, [LAPTOP]: 16, [PHONE]: 13}, lineHeight: '20px', fontWeight: 680, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', transitionProperty: 'height', transitionDuration: {default: '160ms', [STILL]: '0ms'}},
  moneyUs: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  moneyThem: {backgroundColor: 'var(--nb-grid-money)', color: 'var(--nb-grid-text)'},
  yearName: {fontWeight: 620},
  key: {display: 'flex', flexWrap: 'wrap', gap: 20, marginBlockStart: 18},
  keyItem: {display: 'flex', alignItems: 'center', gap: 8},
  swatch: {width: 14, height: 14, borderRadius: 4},

  // ---- the weekend ----
  week: {marginBlockStart: 40},
  days: {position: 'relative', display: 'flex', gap: 3, height: {default: 64, [PHONE]: 52}},
  day: {display: 'flex', alignItems: 'center', minWidth: 0, paddingInline: {default: 14, [PHONE]: 6}, borderRadius: 6, backgroundColor: 'var(--nb-soft)', color: 'var(--color-text-secondary)', fontSize: {default: 17, [PHONE]: 15}, fontWeight: 600},
  dayFirst: {justifyContent: 'flex-end'},
  sliver: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 4, backgroundColor: 'var(--color-accent)'},
  flare: {display: 'block', width: '100%', height: {default: 56, [PHONE]: 36}, fill: 'var(--color-accent-muted)'},
  steps: {display: 'flex', gap: 3},
  step: {
    display: 'grid',
    alignContent: 'space-between',
    justifyItems: 'start',
    flexBasis: 0,
    minWidth: {default: 128, [PHONE]: 74},
    height: {default: 124, [PHONE]: 92},
    boxSizing: 'border-box',
    padding: {default: 16, [PHONE]: 9},
    borderWidth: 0,
    borderEndStartRadius: 8,
    borderEndEndRadius: 8,
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': {default: 'var(--color-accent-muted)', '@media (hover: hover)': 'var(--color-overlay-pressed)'}},
    color: 'var(--color-text-primary)',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
    outlineOffset: 2,
  },
  stepOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  stepName: {fontSize: {default: 28, [PHONE]: 19}, lineHeight: 1.1, fontWeight: 710, letterSpacing: '-0.042em'},
  stepTime: {fontSize: {default: 16, [PHONE]: 14}, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  how: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1.25fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 24, marginBlockStart: 32, alignItems: 'start'},
  howText: {margin: 0, color: 'inherit', fontSize: {default: 21, [PHONE]: 18}, lineHeight: {default: '31px', [PHONE]: '27px'}, letterSpacing: '-0.012em', textWrap: 'pretty', minHeight: {default: 124, [STACK]: 0}},
  term: {borderRadius: 10, backgroundColor: '#12142B', color: '#E8EAFA', colorScheme: 'dark', fontFamily: 'var(--font-family-code)', fontSize: {default: 15, [PHONE]: 13}, lineHeight: '26px', padding: {default: 20, [PHONE]: 14}, boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.08)'},
  termTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 8},
  termCommand: {color: '#FFD23F', overflowWrap: 'anywhere'},
  termLine: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', gap: 6},
  termMark: {color: '#97A2FF'},
  quote: {margin: 0, marginBlockStart: {default: 88, [PHONE]: 56}, display: 'grid', gap: 18, maxWidth: 980},
  quoteText: {margin: 0, color: 'inherit', fontSize: {default: 40, [PHONE]: 27}, lineHeight: {default: '48px', [PHONE]: '34px'}, fontWeight: 640, letterSpacing: '-0.038em', textWrap: 'balance'},

  // ---- when to stay ----
  stay: {marginBlockStart: {default: 120, [PHONE]: 76}, backgroundColor: 'var(--nb-grid)', color: 'var(--nb-grid-text)', paddingBlock: {default: 88, [PHONE]: 56}},
  reasons: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 28, marginBlockStart: 40},
  reason: {borderBlockStartWidth: 3, borderBlockStartStyle: 'solid', borderBlockStartColor: 'currentColor', paddingBlockStart: 16},
  reasonLead: {margin: 0, color: 'inherit', fontSize: {default: 26, [PHONE]: 23}, lineHeight: 1.18, fontWeight: 690, letterSpacing: '-0.036em', textWrap: 'balance'},
  reasonText: {margin: 0, marginBlockStart: 10, color: 'inherit', fontSize: 17, lineHeight: '26px', textWrap: 'pretty', maxWidth: 560},

  // ---- questions ----
  asked: {display: 'grid', gridTemplateColumns: {default: '392px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 28},
  question: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', paddingBlock: 12},
  q: {fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '32px', [PHONE]: '26px'}, fontWeight: 620, letterSpacing: '-0.02em', textAlign: 'start'},
  a: {margin: 0, paddingBlockStart: 4, paddingBlockEnd: 12, maxWidth: 680, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- trial ----
  foot: {marginBlockStart: {default: 120, [PHONE]: 76}, backgroundColor: 'var(--nb-blue)', color: '#FFFFFF', paddingBlockStart: {default: 80, [PHONE]: 52}, paddingBlockEnd: {default: 36, [PHONE]: 28}},
  footLead: {margin: 0, color: 'inherit', fontSize: {default: 84, [STACK]: 60, [PHONE]: 44}, lineHeight: 0.98, fontWeight: 740, letterSpacing: '-0.06em', textWrap: 'balance', maxWidth: 1000},
  form: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12, marginBlockStart: 32},
  field: {width: {default: 360, [PHONE]: '100%'}, color: 'var(--color-text-primary)'},
  formNote: {marginBlockStart: 14, fontSize: 17, minHeight: 26, color: 'rgba(255, 255, 255, 0.86)'},
  done: {marginBlockStart: 32, fontSize: {default: 24, [PHONE]: 20}, lineHeight: 1.35, fontWeight: 620, letterSpacing: '-0.025em', maxWidth: 640},
  footEnd: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 8, marginBlockStart: {default: 72, [PHONE]: 44}},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= THE RACE =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <path d="M9 1 C10 7.5 11.5 9 18 10 C11.5 11 10 12.5 9 19 C8 12.5 6.5 11 0 10 C6.5 9 8 7.5 9 1 Z" fill="#FFD23F" />
      <path d="M14 14.5 L28 22 L22 28 Z" fill="#FFD23F" />
    </svg>
  );
}

const showValue = (question: Question, value: number) => \`\${value.toLocaleString('en-US')}\${question.unit}\`;

function OurWindow({question, isDone}: {question: Question; isDone: boolean}) {
  const most = Math.max(...question.rows.map(row => row.value));
  const topAt = question.rows.findIndex(row => row.value === most);
  return (
    <div {...stylex.props(s.ours)}>
      <div>
        <div {...stylex.props(s.answer)}>{isDone ? question.answer : question.short}</div>
        <div {...stylex.props(s.answerMore)}>{isDone ? question.detail : 'Asking'}</div>
      </div>
      <div aria-hidden {...stylex.props(s.bars)}>
        {question.rows.map((row, i) => {
          const isTop = i === topAt;
          // In a narrow lane nine dates do not fit, so every other one steps aside.
          const isSkipped = question.rows.length > 7 && (i % 2 === 0) !== (topAt % 2 === 0);
          return (
            <div key={row.label} {...stylex.props(s.barCol)}>
              <div {...stylex.props(s.barWell)}>
                {isDone && isTop && <span {...stylex.props(s.barValue)}>{showValue(question, row.value)}</span>}
                {isDone && <div style={{height: \`\${(row.value / most) * 84}%\`}} {...stylex.props(s.barFill, isTop && s.barTop)} />}
              </div>
              <span {...stylex.props(s.barLabel, isTop && s.barLabelTop, isSkipped && s.barLabelSkip)}>{row.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const WAITS = ['Connecting to server...', 'Opening workspace...', 'Checking license...', 'Retrieving 2,100,000 rows...', 'Building report...'];
const BLOCKS = 20;

function TheirWindow({question, progress}: {question: Question; progress: number}) {
  const isDone = progress >= 1;
  const most = Math.max(...question.rows.map(row => row.value));
  return (
    <div {...stylex.props(s.theirs)}>
      <div aria-hidden {...stylex.props(s.title)}>
        <span>Gridware Report Center 11</span>
        <span {...stylex.props(s.titleKeys)}>
          <span {...stylex.props(s.titleKey)} />
          <span {...stylex.props(s.titleKey)} />
          <span {...stylex.props(s.titleKey)} />
        </span>
      </div>
      <div aria-hidden {...stylex.props(s.menu)}>
        {['File', 'Edit', 'View', 'Report', 'Data', 'Window', 'Help'].map(item => (
          <span key={item}>{item}</span>
        ))}
      </div>
      <div {...stylex.props(s.sheet)}>
        <div {...stylex.props(s.well)}>
          <div {...stylex.props(s.cells)}>
            <span {...stylex.props(s.cell, s.cellHead)} />
            {question.columns.map((column, i) => (
              <span key={column} {...stylex.props(s.cell, s.cellHead, i > 0 && s.cellEnd)}>
                {column}
              </span>
            ))}
            {question.rows.map((row, i) => (
              <Row key={row.label} at={i + 1} row={row} isShown={isDone} />
            ))}
          </div>
        </div>
        <div aria-hidden {...stylex.props(s.well, s.plot)}>{isDone && question.rows.map(row => <div key={row.label} style={{height: \`\${(row.value / most) * 100}%\`}} {...stylex.props(s.plotBar)} />)}</div>
        {!isDone && (
          <div {...stylex.props(s.waiting)}>
            {WAITS[Math.min(WAITS.length - 1, Math.floor(progress * WAITS.length))]}
            <div aria-hidden {...stylex.props(s.blocks)}>
              {Array.from({length: BLOCKS}, (_, i) => (
                <span key={i} {...stylex.props(s.block, i < progress * BLOCKS && s.blockOn)} />
              ))}
            </div>
          </div>
        )}
      </div>
      <div aria-hidden {...stylex.props(s.status)}>
        <span>{isDone ? 'Ready' : 'Please wait'}</span>
        <span>{isDone ? \`\${question.rows.length} record(s)\` : ''}</span>
      </div>
    </div>
  );
}

function Row({at, row, isShown}: {at: number; row: Question['rows'][number]; isShown: boolean}) {
  return (
    <>
      <span {...stylex.props(s.cell, s.cellHead, s.cellEnd)}>{at}</span>
      <span {...stylex.props(s.cell)}>{isShown ? row.label : ''}</span>
      <span {...stylex.props(s.cell, s.cellEnd)}>{isShown ? row.value : ''}</span>
      <span {...stylex.props(s.cell, s.cellEnd)}>{isShown ? row.change : ''}</span>
    </>
  );
}

/** Seconds since the last press. Starts finished, so the page opens with both answers on it. */
function useRace(length: number): [number, () => void] {
  const [round, setRound] = useState(0);
  const [spent, setSpent] = useState(Infinity);
  useEffect(() => {
    if (!round) return;
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const now = (performance.now() - start) / 1000;
      setSpent(now >= length ? Infinity : now);
      if (now < length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [round, length]);
  return [
    spent,
    () => {
      setSpent(0);
      setRound(value => value + 1);
    },
  ];
}

function Race({askRef}: {askRef: RefObject<HTMLElement | null>}) {
  const [id, setId] = useState<QuestionId>('week');
  const question = questionOf(id);
  const [spent, start] = useRace(question.slow);
  const isRunning = spent < question.slow;
  const pick = (next: QuestionId) => {
    setId(next);
    start();
  };
  return (
    <section ref={askRef}>
      <div {...stylex.props(s.ask)}>
        <div style={onBlue} {...stylex.props(s.wrap, s.askIn)}>
          <h1 {...stylex.props(s.h1)}>Ask both the same question</h1>
          <div {...stylex.props(s.askRow)}>
            <div role="group" aria-label="Question" {...stylex.props(s.asks)}>
              {QUESTIONS.map(item => (
                <button key={item.id} type="button" aria-pressed={item.id === id} onClick={() => pick(item.id)} {...stylex.props(s.askPill, item.id === id && s.askPillOn)}>
                  {item.short}
                </button>
              ))}
            </div>
            <Button variant="primary" label="Ask again" icon={<Icon icon={RotateCcwIcon} size="sm" color="inherit" />} onClick={start} xstyle={s.cta} />
          </div>
        </div>
      </div>
      <div {...stylex.props(s.lanes)}>
        <div {...stylex.props(s.lane, s.laneUs)}>
          <div {...stylex.props(s.laneIn, s.laneInUs)}>
            <div {...stylex.props(s.laneTop)}>
              <h2 {...stylex.props(s.laneName)}>Northbeam</h2>
              <div {...stylex.props(s.clock)}>
                <span {...stylex.props(s.clockNum, s.clockUs)}>{Math.min(spent, question.fast).toFixed(1)}</span>
                <span>seconds</span>
              </div>
            </div>
            <OurWindow key={\`\${id}-\${spent >= question.fast}\`} question={question} isDone={spent >= question.fast} />
          </div>
        </div>
        <div {...stylex.props(s.lane, s.laneThem)}>
          <div {...stylex.props(s.laneIn, s.laneInThem)}>
            <div {...stylex.props(s.laneTop)}>
              <h2 {...stylex.props(s.laneName)}>Gridware</h2>
              <div {...stylex.props(s.clock)}>
                <span {...stylex.props(s.clockNum, s.clockThem)}>{Math.min(spent, question.slow).toFixed(1)}</span>
                <span>seconds</span>
              </div>
            </div>
            <TheirWindow question={question} progress={isRunning ? spent / question.slow : 1} />
          </div>
        </div>
      </div>
      <span hidden role="status">
        {isRunning ? '' : \`Northbeam took \${question.fast} seconds. Gridware took \${question.slow}.\`}
      </span>
    </section>
  );
}

// ============= TWELVE THINGS =============

function SideBySide() {
  const [picked, setPicked] = useState<string[]>([]);
  const [only, setOnly] = useState<Winner | null>(null);
  const counted = picked.length ? POINTS.filter(point => picked.includes(point.id)) : POINTS;
  const shown = only ? POINTS.filter(point => point.winner === only) : POINTS;
  const toggle = (id: string) => setPicked(now => (now.includes(id) ? now.filter(item => item !== id) : [...now, id]));
  return (
    <>
      <h2 {...stylex.props(s.h2)}>Twelve things people ask us about</h2>
      <p {...stylex.props(s.sub)}>Tick what matters to you and we will only count those.</p>
      <div role="group" aria-label="Show rows by who is better" {...stylex.props(s.tally)}>
        {WINNERS.map(({id, label}) => {
          const count = counted.filter(point => point.winner === id).length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={only === id}
              onClick={() => setOnly(only === id ? null : id)}
              style={{flexGrow: count, flexBasis: 0}}
              {...stylex.props(s.score, id === 'us' && s.scoreUs, id === 'same' && s.scoreSame, id === 'them' && s.scoreThem, only !== null && only !== id && s.scoreOff)}>
              <span {...stylex.props(s.scoreNum)}>{count}</span>
              <span {...stylex.props(s.scoreName)}>{label}</span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.tallyNote)}>
        <span role="status" {...stylex.props(s.quiet)}>
          {picked.length ? \`Counting the \${picked.length} you ticked.\` : 'Counting all twelve.'}
          {only ? \` Showing \${shown.length} of 12 rows.\` : ''}
        </span>
        {(picked.length > 0 || only !== null) && (
          <Button
            variant="ghost"
            label="Start over"
            onClick={() => {
              setPicked([]);
              setOnly(null);
            }}
          />
        )}
      </div>
      <div aria-hidden {...stylex.props(s.point, s.pointHead)}>
        <span />
        <span {...stylex.props(s.side, s.sideWin)}>
          <span {...stylex.props(s.sideMark, s.markNone)} />
          Northbeam
        </span>
        <span {...stylex.props(s.side, s.sideWin)}>
          <span {...stylex.props(s.sideMark, s.markNone)} />
          Gridware
        </span>
      </div>
      <ul {...stylex.props(s.table)}>
        {shown.map(point => {
          const isUs = point.winner === 'us';
          const isThem = point.winner === 'them';
          return (
            <li key={point.id} {...stylex.props(s.point)}>
              <div {...stylex.props(s.pointWhat)}>
                <CheckboxInput label={\`\${point.what} matters to me\`} isLabelHidden value={picked.includes(point.id)} onChange={() => toggle(point.id)} />
                <span aria-hidden onClick={() => toggle(point.id)} {...stylex.props(s.pointText)}>
                  {point.what}
                </span>
              </div>
              <div {...stylex.props(s.side, isUs && s.sideWin)}>
                <span aria-hidden {...stylex.props(s.sideMark, isUs ? s.markUs : s.markNone)} />
                <span {...stylex.props(s.sideWho)}>Northbeam</span>
                <span>{point.us}</span>
              </div>
              <div {...stylex.props(s.side, isThem && s.sideWin)}>
                <span aria-hidden {...stylex.props(s.sideMark, isThem ? s.markThem : s.markNone)} />
                <span {...stylex.props(s.sideWho)}>Gridware</span>
                <span>{point.them}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

// ============= COST =============

function Cost() {
  const [people, setPeople] = useState(40);
  const [price, setPrice] = useState(54);
  const ours = people * OUR_PRICE * 12;
  const years = [0, 1, 2].map(i => people * price * 12 * RAISE ** i);
  const kept = years.reduce((sum, value) => sum + value, 0) - ours * 3;
  const most = Math.max(ours, years[2]);
  const isCheaper = kept > 0;
  return (
    <div {...stylex.props(s.cost)}>
      <div {...stylex.props(s.costSide)}>
        <div {...stylex.props(s.dials)}>
          <div>
            <div {...stylex.props(s.dialHead)}>
              <span>People</span>
              <span {...stylex.props(s.dialValue)}>{people}</span>
            </div>
            <Slider label="People" isLabelHidden valueDisplay="none" min={5} max={400} step={5} value={people} onChange={(value: number) => setPeople(value)} formatValue={value => \`\${value} people\`} width="100%" />
          </div>
          <div>
            <div {...stylex.props(s.dialHead)}>
              <span>What Gridware charges you for each, a month</span>
              <span {...stylex.props(s.dialValue)}>\${price}</span>
            </div>
            <Slider label="What Gridware charges you" isLabelHidden valueDisplay="none" min={19} max={89} step={1} value={price} onChange={(value: number) => setPrice(value)} formatValue={value => \`$\${value}\`} width="100%" />
          </div>
        </div>
        <div role="status">
          <div {...stylex.props(s.keepLead)}>{isCheaper ? 'Over three years you keep' : 'Stay. Over three years Gridware saves you'}</div>
          <div {...stylex.props(s.keep)}>{usd(Math.abs(kept))}</div>
          <div {...stylex.props(s.keepNote)}>{isCheaper ? (people > 20 ? 'One of our engineers does the move with you, for free.' : 'Moving is on your own at this size. It is one command and an evening.') : 'We mean it. Come back if they change your contract, and they usually do.'}</div>
        </div>
      </div>
      <div>
        <div {...stylex.props(s.years)}>
          {years.map((theirs, i) => (
            <div key={i} {...stylex.props(s.year)}>
              <div {...stylex.props(s.pair)}>
                <div style={{height: \`\${(ours / most) * 100}%\`}} {...stylex.props(s.money, s.moneyUs)}>
                  {shortUsd(ours)}
                </div>
                <div style={{height: \`\${(theirs / most) * 100}%\`}} {...stylex.props(s.money, s.moneyThem)}>
                  {shortUsd(theirs)}
                </div>
              </div>
              <span {...stylex.props(s.yearName)}>Year {i + 1}</span>
            </div>
          ))}
        </div>
        <div {...stylex.props(s.key)}>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.swatch, s.moneyUs)} />
            Northbeam, $29 for each person
          </span>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.swatch, s.moneyThem)} />
            Gridware, up 11% a year
          </span>
        </div>
      </div>
    </div>
  );
}

// ============= THE WEEKEND =============

function Weekend({isPhone}: {isPhone: boolean}) {
  const [open, setOpen] = useState('export');
  const [isCopied, setIsCopied] = useState(false);
  const step = STEPS.find(item => item.id === open) ?? STEPS[0];
  useEffect(() => {
    if (!isCopied) return;
    const timer = window.setTimeout(() => setIsCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [isCopied]);
  return (
    <div {...stylex.props(s.week)}>
      <div aria-hidden {...stylex.props(s.days)}>
        {DAYS.map((day, i) => (
          <div key={day.name} style={{flexGrow: day.hours, flexBasis: 0}} {...stylex.props(s.day, i === 0 && s.dayFirst)}>
            {isPhone ? day.short : day.name}
          </div>
        ))}
        <div style={{width: \`\${WORK_SHARE}%\`}} {...stylex.props(s.sliver)} />
      </div>
      <svg aria-hidden viewBox="0 0 100 10" preserveAspectRatio="none" {...stylex.props(s.flare)}>
        <path d={\`M0 0 H\${WORK_SHARE} C\${WORK_SHARE + 4} 7 60 6 100 10 H0 Z\`} />
      </svg>
      <div role="group" aria-label="Steps" {...stylex.props(s.steps)}>
        {STEPS.map(item => (
          <button key={item.id} type="button" aria-pressed={item.id === open} onClick={() => setOpen(item.id)} style={{flexGrow: item.minutes}} {...stylex.props(s.step, item.id === open && s.stepOn)}>
            <span {...stylex.props(s.stepName)}>{item.name}</span>
            <span {...stylex.props(s.stepTime)}>
              {isPhone ? '' : \`\${item.from}, \`}
              {item.minutes} min
            </span>
          </button>
        ))}
      </div>
      <div {...stylex.props(s.how)}>
        <p aria-live="polite" {...stylex.props(s.howText)}>
          {step.says}
        </p>
        <div {...stylex.props(s.term)}>
          <div {...stylex.props(s.termTop)}>
            <span {...stylex.props(s.termCommand)}>{COMMAND}</span>
            <Button
              variant="ghost"
              size="sm"
              label={isCopied ? 'Copied' : 'Copy the command'}
              isIconOnly
              tooltip={isCopied ? 'Copied' : 'Copy'}
              icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />}
              onClick={() => {
                void navigator.clipboard?.writeText(COMMAND).catch(() => {});
                setIsCopied(true);
              }}
            />
          </div>
          {step.log.map((line, i) => (
            <div key={line} {...stylex.props(s.termLine)}>
              <span aria-hidden {...stylex.props(s.termMark)}>
                {i === step.log.length - 1 ? '✓' : '›'}
              </span>
              <span>{line}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============= TRIAL =============

function Trial() {
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');
  const [sentTo, setSentTo] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!/^\\S+@\\S+\\.\\S+$/.test(email.trim())) {
      setProblem(email.trim() ? 'That does not look like an email address.' : 'We need an email address to send it to.');
      return;
    }
    setSentTo(email.trim());
  };
  if (sentTo) {
    return (
      <div role="status" {...stylex.props(s.done)}>
        Sent to {sentTo}. Open it on the computer where you use Gridware.
        <div {...stylex.props(s.formNote)}>
          <Button variant="ghost" label="Use a different address" onClick={() => setSentTo('')} />
        </div>
      </div>
    );
  }
  return (
    <>
      <form noValidate onSubmit={submit} {...stylex.props(s.form)}>
        <div style={onPaper} {...stylex.props(s.field)}>
          <TextInput label="Work email" isLabelHidden type="email" placeholder="you@company.com" value={email} onChange={value => (setEmail(value), setProblem(''))} status={problem ? {type: 'error', message: problem} : undefined} autoComplete="email" size="lg" width="100%" controlStyle={{height: 44, fontSize: 16}} />
        </div>
        <Button type="submit" variant="primary" label="Send me the link" xstyle={s.cta} />
      </form>
      <div {...stylex.props(s.formNote)}>No card. Gridware keeps running the whole time.</div>
    </>
  );
}

// ============= PAGE =============

export default function ProductComparisonLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const askRef = useRef<HTMLElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  const costRef = useRef<HTMLElement>(null);
  const moveRef = useRef<HTMLElement>(null);
  const trialRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Side by side', onClick: () => go(sideRef)},
    {label: 'Cost', onClick: () => go(costRef)},
    {label: 'Moving', onClick: () => go(moveRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div style={onBlue} {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                Northbeam
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Try both" onClick={() => go(trialRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <Race askRef={askRef} />

              <section ref={sideRef} {...stylex.props(s.wrap, s.section)}>
                <SideBySide />
              </section>

              <section ref={costRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>What each will cost you</h2>
                <Cost />
              </section>

              <section ref={moveRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Start Friday at four, done by 6:25</h2>
                <p {...stylex.props(s.sub)}>The rest of the weekend is yours. On Monday morning you turn Gridware off, or you do not.</p>
                <Weekend isPhone={isPhone} />
                <figure {...stylex.props(s.quote)}>
                  <blockquote {...stylex.props(s.quoteText)}>“We exported on a Friday afternoon. On Monday nobody outside the data team noticed.”</blockquote>
                  <figcaption {...stylex.props(s.quiet)}>Priya Raman runs data at Tallgrass Health, 109 people</figcaption>
                </figure>
              </section>

              <section {...stylex.props(s.stay)}>
                <div {...stylex.props(s.wrap)}>
                  <h2 {...stylex.props(s.h2)}>Stay with Gridware if</h2>
                  <div {...stylex.props(s.reasons)}>
                    {STAY.map(reason => (
                      <div key={reason.lead} {...stylex.props(s.reason)}>
                        <h3 {...stylex.props(s.reasonLead)}>{reason.lead}</h3>
                        <p {...stylex.props(s.reasonText)}>{reason.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section {...stylex.props(s.wrap, s.section, s.asked)}>
                <h2 {...stylex.props(s.h2)}>Before you move</h2>
                <div>
                  {ASKED.map((item, i) => (
                    <div key={item.q} {...stylex.props(s.question)}>
                      <Collapsible defaultIsOpen={i === 0} trigger={<span {...stylex.props(s.q)}>{item.q}</span>}>
                        <p {...stylex.props(s.a)}>{item.a}</p>
                      </Collapsible>
                    </div>
                  ))}
                </div>
              </section>
            </main>

            <footer ref={trialRef} {...stylex.props(s.foot)}>
              <div style={onBlue} {...stylex.props(s.wrap)}>
                <p {...stylex.props(s.footLead)}>Run both for 30 days, free</p>
                <Trial />
                <div {...stylex.props(s.footEnd)}>
                  <span>Gridware is a trademark of Gridware. They did not help with this page.</span>
                  <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                    {['The speed test', 'Security', 'Status', 'Privacy'].map(link => (
                      <a key={link} href="#product-comparison-landing" {...stylex.props(s.footLink)}>
                        {link}
                      </a>
                    ))}
                  </nav>
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};