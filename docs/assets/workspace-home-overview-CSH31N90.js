var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Workspace Home: what a team’s assistant is doing right now, what it needs,
 * and what it left behind. The team runs a city bike share called Magpie.
 *
 * Frame: LayoutHeader (mark, people), then one column up to 1160px: a composer
 * with four quick starts, and below it a wide column (needs you, working now,
 * recent) beside a 340px column of pinned work.
 *
 * Every running session is a road. Its steps are stretches of it, as long as
 * they take, and the bike is where the work is now. Time really passes: roads
 * fill, steps finish, and a finished session drops into Recent. Starting,
 * answering, stopping, pinning and searching all change the page.
 *
 * Responsive contract:
 * - >980px: two columns.
 * - <=980px: one column, with pinned work after what is running.
 * - <=620px: quick starts scroll sideways and rows drop the person’s name.
 *
 * Container policy: no cards. Rows sit on the page; only pinned work has a
 * frame, because it is a picture of a thing.
 *
 * Fixture policy: fixed sessions on Thursday, October 8, 2026. The only motion
 * is a one-second counter that starts from fixed numbers.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArrowUpIcon,
  BikeIcon,
  CheckIcon,
  CloudRainIcon,
  MailIcon,
  PinOffIcon,
  RouteIcon,
  SearchIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Person = 'Ines' | 'Kofi' | 'Marta' | 'You';

interface Step {
  name: string;
  /** How long it takes, in seconds. */
  seconds: number;
  /** What it found, shown once the step is over. */
  found: string;
}

interface Running {
  id: string;
  title: string;
  by: Person;
  /** Seconds already spent when the page opens. */
  spent: number;
  steps: Step[];
  result: string;
}

interface Finished {
  id: string;
  title: string;
  by: Person;
  when: string;
  result: string;
  isStopped?: boolean;
  steps: Step[];
}

const PEOPLE: {name: Person; color: string}[] = [
  {name: 'Ines', color: '#2F6FDE'},
  {name: 'Kofi', color: '#C2452D'},
  {name: 'Marta', color: '#2E7D4F'},
  {name: 'You', color: '#5B4B8A'},
];

const RUNNING: Running[] = [
  {
    id: 'marathon',
    title: 'Move bikes for Saturday’s marathon',
    by: 'Ines',
    spent: 212,
    steps: [
      {
        name: 'Reading last year’s rides',
        seconds: 48,
        found: '41,300 rides on the marathon weekend',
      },
      {
        name: 'Guessing demand at 62 stations',
        seconds: 96,
        found: '9 stations will run dry before noon',
      },
      {name: 'Planning the van routes', seconds: 140, found: '3 vans, 71 km, done by 6:20 AM'},
      {name: 'Writing it up for the drivers', seconds: 40, found: 'One page for each driver'},
    ],
    result: 'Three vans move 118 bikes, finished by 6:20 AM Saturday.',
  },
  {
    id: 'station-14',
    title: 'Why does station 14 keep going offline?',
    by: 'You',
    spent: 65,
    steps: [
      {
        name: 'Reading the station’s log',
        seconds: 30,
        found: 'Offline 11 times this week, always after dark',
      },
      {name: 'Comparing it with its neighbors', seconds: 25, found: 'Stations 13 and 15 are fine'},
      {
        name: 'Checking the solar panel',
        seconds: 55,
        found: 'It charges to 40%, the others reach 95%',
      },
    ],
    result: 'Its solar panel only charges to 40%. Most likely the new tree.',
  },
];

const QUESTION = {
  title: 'Reply to the council about bike parking',
  by: 'Kofi' as Person,
  ask: 'The reply is written. Kofi is out until Monday, and they asked for an answer by tomorrow. Send it?',
  letter: [
    'Dear Ms. Okonjo,',
    'Yes, we can move the racks on Miller Street back by one meter. Our crew is free on October 14, and it takes a morning.',
    'The two racks nearest the crossing would lose four places. We suggest adding them outside the library, where people already leave bikes on the railings.',
    'Kind regards,\\nKofi Mensah, Magpie',
  ],
};

const FINISHED: Finished[] = [
  {
    id: 'brakes',
    title: 'Sort this week’s repair reports',
    by: 'Marta',
    when: '1 hour ago',
    result: '86 reports. 14 are about brakes, and those bikes are locked.',
    steps: [
      {name: 'Reading 86 reports', seconds: 52, found: '14 brakes, 31 tires, 41 small things'},
      {name: 'Locking unsafe bikes', seconds: 12, found: '14 bikes locked'},
    ],
  },
  {
    id: 'price',
    title: 'What if the day pass cost $9?',
    by: 'Ines',
    when: '3 hours ago',
    result: 'About 4% more money and 11% fewer riders.',
    steps: [
      {name: 'Comparing three price changes', seconds: 210, found: 'The drop is mostly visitors'},
    ],
  },
  {
    id: 'spanish',
    title: 'Translate the app store page to Spanish',
    by: 'You',
    when: 'Yesterday',
    result: 'Ready. Two screenshots still show English.',
    steps: [{name: 'Translating', seconds: 44, found: '612 words'}],
  },
  {
    id: 'thefts',
    title: 'Look for a pattern in stolen bikes',
    by: 'Kofi',
    when: 'Yesterday',
    result: 'Stopped by Kofi. The police report comes on Friday.',
    isStopped: true,
    steps: [{name: 'Collecting 23 cases', seconds: 75, found: '17 are near the station'}],
  },
  {
    id: 'helmets',
    title: 'Compare three helmet suppliers',
    by: 'Marta',
    when: 'Tuesday',
    result: 'Brightlid is cheapest and the only one that takes returns.',
    steps: [{name: 'Reading three quotes', seconds: 130, found: 'Brightlid, $11.20 each'}],
  },
];

const STARTS: {id: string; name: string; icon: typeof BikeIcon; steps: Step[]; result: string}[] = [
  {
    id: 'rain',
    name: 'Plan for a rainy day',
    icon: CloudRainIcon,
    steps: [
      {name: 'Reading the forecast', seconds: 6, found: 'Rain from 2 PM on Friday'},
      {name: 'Looking at past rainy days', seconds: 14, found: 'Rides fall by about half'},
      {name: 'Choosing what to change', seconds: 10, found: 'Move Friday’s cleaning to 3 PM'},
    ],
    result: 'Rides will fall by about half on Friday. Clean the bikes at 3 PM.',
  },
  {
    id: 'vans',
    name: 'Plan tonight’s vans',
    icon: RouteIcon,
    steps: [
      {name: 'Counting bikes at 62 stations', seconds: 9, found: '7 full, 4 empty'},
      {name: 'Planning the route', seconds: 16, found: '2 vans, 38 km'},
    ],
    result: 'Two vans, 38 km. The first leaves at 10:15 PM.',
  },
  {
    id: 'repairs',
    name: 'Sort repair reports',
    icon: WrenchIcon,
    steps: [
      {name: 'Reading new reports', seconds: 8, found: '12 since this morning'},
      {name: 'Locking unsafe bikes', seconds: 6, found: '1 bike locked'},
    ],
    result: '12 new reports. One bike had loose handlebars and is locked.',
  },
  {
    id: 'inbox',
    name: 'Answer rider mail',
    icon: MailIcon,
    steps: [
      {name: 'Reading 19 messages', seconds: 10, found: '11 are about refunds'},
      {name: 'Writing replies', seconds: 18, found: '17 replies ready'},
    ],
    result: '17 replies are ready to read. Two need a person.',
  },
];

type ArtId = 'map' | 'hours' | 'shifts';

interface Pin {
  id: ArtId;
  name: string;
  note: string;
}

const PINS: Pin[] = [
  {id: 'map', name: 'Station map', note: 'Bikes at each station, 9:40 AM'},
  {id: 'hours', name: 'Rides by hour', note: 'An average weekday in September'},
  {id: 'shifts', name: 'Van shifts', note: 'Week of October 5. Yellow is nights.'},
];

// ============= LOGIC =============

const lengthOf = (steps: Step[]) => steps.reduce((sum, step) => sum + step.seconds, 0);

/** Which step a session is on, given the seconds spent. */
function stepAt(steps: Step[], spent: number): number {
  let end = 0;
  for (let at = 0; at < steps.length; at++) {
    end += steps[at].seconds;
    if (spent < end) return at;
  }
  return steps.length;
}

function clock(seconds: number): string {
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
}

function left(seconds: number): string {
  if (seconds < 60) return 'less than a minute left';
  const minutes = Math.round(seconds / 60);
  return \`about \${minutes} \${minutes === 1 ? 'minute' : 'minutes'} left\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 980px)';
const PHONE = '@media (max-width: 620px)';
const CALM = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1D1F24, #F7C61C)',
  '--color-text-accent': 'light-dark(#1D1F24, #F7C61C)',
  '--color-icon-accent': 'light-dark(#1D1F24, #F7C61C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D1F24)',
  '--color-background-body': 'light-dark(#FFFFFF, #14161A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D2025)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D2025)',
  '--color-text-primary': 'light-dark(#1D1F24, #ECEEF1)',
  '--color-text-secondary': 'light-dark(#5C626D, #A5ACB8)',
  '--color-border': 'light-dark(#E6E8EC, #2C3038)',
  '--color-border-emphasized': 'light-dark(#C6CAD2, #4A505B)',
  '--mg-yellow': '#F7C61C',
  '--mg-ink': '#1D1F24',
  '--mg-road': 'light-dark(#3A3F49, #333842)',
  '--mg-line': 'light-dark(#FFFFFF66, #FFFFFF40)',
  '--mg-ask': 'light-dark(#FEF3C4, #37300F)',
  '--mg-soft': 'light-dark(#F3F4F6, #1D2025)',
  '--mg-water': 'light-dark(#CFE4F3, #1D3A4E)',
  '--mg-park': 'light-dark(#DCEBD6, #22372A)',
  '--mg-street': 'light-dark(#FFFFFF, #3A404B)',
  '--mg-paper': 'light-dark(#F0F1F3, #23272E)',
  '--mg-bar': 'light-dark(#C9CED6, #4A515D)',
  '--mg-blue': 'light-dark(#2F6FDE, #7EABFA)',
} as CSSProperties;

const roll = stylex.keyframes({
  '0%': {transform: 'translateX(0)'},
  '100%': {transform: 'translateX(-20px)'},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    boxSizing: 'border-box',
    maxWidth: 1160,
    minHeight: 40,
    marginInline: 'auto',
  },
  grow: {flexGrow: 1, minWidth: 0},
  people: {display: 'flex', margin: 0, padding: 0, listStyle: 'none'},
  person: {marginInlineStart: -6},
  face: (color: string) => ({
    display: 'grid',
    placeItems: 'center',
    width: 30,
    height: 30,
    boxSizing: 'border-box',
    borderRadius: 99,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-body)',
    backgroundColor: color,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 650,
  }),

  column: {
    boxSizing: 'border-box',
    maxWidth: 1160,
    marginInline: 'auto',
    paddingTop: {default: 16, [PHONE]: 0},
    paddingBottom: 56,
  },

  // ---- composer ----
  composer: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    boxSizing: 'border-box',
    paddingInlineStart: 22,
    paddingInlineEnd: 12,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      ':focus-within': 'var(--color-accent)',
    },
    borderRadius: 20,
    backgroundColor: 'var(--color-background-surface)',
  },
  ask: {
    flexGrow: 1,
    minWidth: 0,
    height: 44,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 18,
    '::placeholder': {color: 'var(--color-text-secondary)', opacity: 1},
  },
  starts: {
    display: 'flex',
    gap: 8,
    marginTop: 12,
    marginInline: {default: 0, [PHONE]: -16},
    paddingInline: {default: 0, [PHONE]: 16},
    paddingBlock: 2,
    flexWrap: {default: 'wrap', [PHONE]: 'nowrap'},
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    scrollbarWidth: 'none',
  },
  start: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    minHeight: {default: 38, [PHONE]: 44},
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {
      default: 'var(--mg-soft)',
      ':hover': {default: 'var(--mg-soft)', [HOVER]: 'var(--mg-ask)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // ---- body ----
  body: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 340px', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'auto 1fr', [STACK]: 'auto'},
    columnGap: 56,
    rowGap: 44,
    marginTop: 36,
  },
  now: {minWidth: 0},
  pins: {
    gridColumn: {default: 2, [STACK]: 1},
    gridRow: {default: '1 / span 2', [STACK]: 'auto'},
    minWidth: 0,
  },
  past: {minWidth: 0},
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.01em'},
  quiet: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},

  // ---- needs you ----
  need: {
    marginBottom: 36,
    padding: {default: 20, [PHONE]: 16},
    borderRadius: 18,
    backgroundColor: 'var(--mg-ask)',
  },
  needTitle: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 650},
  needText: {margin: 0, marginTop: 4, maxWidth: 700, textWrap: 'pretty'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14},

  // ---- a road ----
  roads: {margin: 0, padding: 0, listStyle: 'none'},
  road: {position: 'relative', paddingTop: 16},
  roadTop: {display: 'flex', alignItems: 'baseline', gap: 12},
  open: {
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    textAlign: 'start',
    textDecorationLine: {default: 'none', ':hover': {default: 'none', [HOVER]: 'underline'}},
    textUnderlineOffset: 3,
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  track: {
    position: 'relative',
    height: 22,
    marginBlock: 10,
    marginInlineEnd: 0,
    borderRadius: 11,
    backgroundColor: 'var(--mg-road)',
  },
  trackClip: {position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 11},
  dashes: {
    position: 'absolute',
    insetBlockStart: 10,
    insetInlineStart: 0,
    height: 2,
    width: 'calc(100% + 20px)',
    backgroundImage: 'linear-gradient(90deg, var(--mg-line) 50%, transparent 50%)',
    backgroundSize: '20px 2px',
    animationName: {default: roll, [CALM]: 'none'},
    animationDuration: '1.6s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  done: (pct: number) => ({
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    width: \`\${pct}%\`,
    backgroundColor: 'var(--mg-yellow)',
    transitionProperty: 'width',
    transitionDuration: '1s',
    transitionTimingFunction: 'linear',
  }),
  joint: (pct: number) => ({
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: \`\${pct}%\`,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--color-background-body)',
  }),
  bike: (pct: number) => ({
    position: 'absolute',
    insetBlockStart: -6,
    insetInlineStart: \`clamp(0px, calc(\${pct}% - 17px), calc(100% - 34px))\`,
    display: 'grid',
    placeItems: 'center',
    width: 34,
    height: 34,
    borderRadius: 99,
    backgroundColor: 'var(--mg-yellow)',
    color: 'var(--mg-ink)',
    boxShadow: '0 0 0 3px var(--color-background-body)',
    transitionProperty: 'inset-inline-start',
    transitionDuration: '1s',
    transitionTimingFunction: 'linear',
  }),
  roadFoot: {display: 'flex', alignItems: 'baseline', gap: 16, fontSize: 14, lineHeight: '20px'},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  noShrink: {flexShrink: 0, whiteSpace: 'nowrap'},
  none: {margin: 0, marginTop: 10, color: 'var(--color-text-secondary)'},

  // ---- recent ----
  pastHead: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 36},
  rows: {margin: 0, marginTop: 6, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '26px minmax(0, 1fr) auto', [PHONE]: '26px minmax(0, 1fr)'},
    columnGap: 14,
    alignItems: 'start',
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 0,
    paddingBlock: 13,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '22px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  rowTitle: {
    display: 'block',
    fontWeight: 550,
    textDecorationLine: {default: 'none', ':hover': {default: 'none', [HOVER]: 'underline'}},
    textUnderlineOffset: 3,
  },
  rowResult: {
    display: 'block',
    color: 'var(--color-text-secondary)',
    fontSize: 14,
    lineHeight: '20px',
    textWrap: 'pretty',
  },
  rowWhen: {
    gridColumn: {default: 'auto', [PHONE]: 2},
    color: 'var(--color-text-secondary)',
    fontSize: 14,
    whiteSpace: 'nowrap',
  },
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: 22,
    height: 22,
    borderRadius: 99,
    backgroundColor: 'var(--mg-soft)',
  },

  // ---- pinned ----
  grid: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [STACK]: 'repeat(2, minmax(0, 1fr))'},
    gap: {default: 22, [PHONE]: '20px 12px'},
    margin: 0,
    marginTop: 14,
    padding: 0,
    listStyle: 'none',
  },
  gridHalf: {gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 14},
  first: {gridColumn: {default: '1 / -1', [PHONE]: '1 / -1'}},
  art: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'var(--mg-paper)',
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border)',
      ':hover': {
        default: 'inset 0 0 0 1px var(--color-border)',
        [HOVER]: '0 0 0 2px var(--color-accent)',
      },
    },
  },
  svg: {display: 'block', width: '100%', height: 'auto'},
  artFoot: {marginTop: 8, fontSize: 14, lineHeight: '20px'},
  artName: {fontWeight: 600},

  // ---- drawer and dialog ----
  sheet: {display: 'flex', flexDirection: 'column', height: '100%'},
  sheetHead: {display: 'flex', alignItems: 'flex-start', gap: 12, padding: '20px 16px 0 24px'},
  sheetBody: {flexGrow: 1, minHeight: 0, overflowY: 'auto', padding: '4px 24px 24px'},
  steps: {margin: 0, marginTop: 20, padding: 0, listStyle: 'none'},
  step: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr) auto',
    columnGap: 12,
    paddingBottom: 18,
  },
  stepLine: {
    position: 'absolute',
    insetInlineStart: 9,
    insetBlockStart: 22,
    insetBlockEnd: 0,
    width: 4,
    backgroundColor: 'var(--mg-bar)',
  },
  stepLineDone: {backgroundColor: 'var(--mg-yellow)'},
  dot: {
    display: 'grid',
    placeItems: 'center',
    width: 22,
    height: 22,
    boxSizing: 'border-box',
    borderRadius: 99,
    backgroundColor: 'var(--mg-bar)',
    color: 'var(--mg-ink)',
  },
  dotDone: {backgroundColor: 'var(--mg-yellow)'},
  dotNow: {
    backgroundColor: 'transparent',
    borderWidth: 5,
    borderStyle: 'solid',
    borderColor: 'var(--mg-yellow)',
  },
  letter: {margin: 0, marginBottom: 14, whiteSpace: 'pre-line', maxWidth: 520},
  popHead: {display: 'flex', alignItems: 'flex-start', gap: 12},
  popClose: {marginBlockStart: -4, marginInlineEnd: -8},
  dialogBody: {paddingTop: 16},
  dialogFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20},
  frame: {borderRadius: 14, overflow: 'hidden', backgroundColor: 'var(--mg-paper)'},
});

// ============= ART =============

const STATIONS: [number, number, number][] = [
  [48, 48, 0.9],
  [92, 84, 0.4],
  [132, 40, 0.7],
  [70, 132, 0.2],
  [148, 112, 1],
  [196, 70, 0.6],
  [236, 118, 0.05],
  [274, 60, 0.8],
  [292, 150, 0.5],
  [212, 168, 0.35],
  [118, 172, 0.75],
  [38, 176, 0.55],
];

function StationMap() {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label="Map of 12 stations" {...stylex.props(s.svg)}>
      <rect width="320" height="200" style={{fill: 'var(--mg-paper)'}} />
      <path d="M186 0h70l22 44-40 30-44-22z" style={{fill: 'var(--mg-park)'}} />
      <path
        d="M-10 108C50 92 84 152 150 142S250 88 330 104"
        fill="none"
        strokeWidth="22"
        style={{stroke: 'var(--mg-water)'}}
      />
      <g fill="none" strokeWidth="5" style={{stroke: 'var(--mg-street)'}}>
        <path d="M-5 48H325M-5 176H325M48-5V205M148-5V205M236-5V205M292-5V205M48 48L148 112L236 118L325 158M92-5V205" />
      </g>
      {STATIONS.map(([x, y, full]) => (
        <g key={\`\${x}-\${y}\`} transform={\`translate(\${x} \${y})\`}>
          <circle r="10" style={{fill: 'var(--mg-ink)'}} />
          <circle r="7" fill="none" stroke="#FFFFFF33" strokeWidth="4" />
          <circle
            r="7"
            fill="none"
            strokeWidth="4"
            strokeDasharray={\`\${full * 44} 44\`}
            transform="rotate(-90)"
            style={{stroke: full < 0.1 ? '#FF7A62' : 'var(--mg-yellow)'}}
          />
        </g>
      ))}
    </svg>
  );
}

const HOURS = [
  2, 1, 1, 2, 6, 14, 38, 72, 88, 54, 40, 44, 52, 50, 46, 55, 78, 96, 80, 52, 34, 22, 14, 7,
];

function RidesByHour({isSmall}: {isSmall: boolean}) {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="Rides peak at 8 AM and 5 PM"
      {...stylex.props(s.svg)}>
      <rect width="320" height="200" style={{fill: 'var(--mg-paper)'}} />
      {HOURS.map((rides, hour) => (
        <rect
          key={hour}
          x={18 + hour * 12}
          y={158 - rides * 1.25}
          width="8"
          height={rides * 1.25}
          rx="2"
          style={{fill: hour === 8 || hour === 17 ? 'var(--mg-yellow)' : 'var(--mg-bar)'}}
        />
      ))}
      {!isSmall && (
        <g fontSize="14" textAnchor="middle" style={{fill: 'var(--color-text-primary)'}}>
          <text x="118" y="182">
            8 AM
          </text>
          <text x="226" y="182">
            5 PM
          </text>
        </g>
      )}
    </svg>
  );
}

const SHIFTS: [string, [number, number][]][] = [
  [
    'Lena',
    [
      [0, 2],
      [3, 5],
    ],
  ],
  [
    'Ravi',
    [
      [1, 4],
      [5, 7],
    ],
  ],
  [
    'Tom',
    [
      [0, 1],
      [2, 6],
    ],
  ],
];

function VanShifts({isSmall}: {isSmall: boolean}) {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="Shifts for three drivers"
      {...stylex.props(s.svg)}>
      <rect width="320" height="200" style={{fill: 'var(--mg-paper)'}} />
      {!isSmall && (
        <g fontSize="14" textAnchor="middle" style={{fill: 'var(--color-text-secondary)'}}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, at) => (
            <text key={at} x={88 + at * 32} y="36">
              {day}
            </text>
          ))}
        </g>
      )}
      {SHIFTS.map(([name, blocks], row) => (
        <g
          key={name}
          transform={isSmall ? \`translate(-26 \${44 + row * 42})\` : \`translate(0 \${54 + row * 42})\`}>
          {!isSmall && (
            <text x="18" y="19" fontSize="14" style={{fill: 'var(--color-text-primary)'}}>
              {name}
            </text>
          )}
          {blocks.map(([from, to], at) => (
            <rect
              key={from}
              x={74 + from * 32}
              width={(to - from) * 32 - 4}
              height="28"
              rx="7"
              style={{fill: at === 0 ? 'var(--mg-blue)' : 'var(--mg-yellow)'}}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Small pictures leave their labels to the caption. */
function Art({id, isSmall = false}: {id: ArtId; isSmall?: boolean}) {
  if (id === 'map') return <StationMap />;
  if (id === 'hours') return <RidesByHour isSmall={isSmall} />;
  return <VanShifts isSmall={isSmall} />;
}

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="#F7C61C" />
      <path
        d="M7 21.5c0-7 4.6-11.5 10.6-11.5 3.300 0 5.600 1.500 6.600 3.700l4.300 1.500-4 1.800C24 22.500 19.600 25 14.500 25H7l4-3.500z"
        fill="#1D1F24"
      />
      <path
        d="M12.500 21.500c3.500 0 6.500-1.800 7.700-4.800-3.700-.5-7 1-7.700 4.800z"
        fill="#FFFFFF"
      />
      <circle cx="20.6" cy="13.6" r="1.2" fill="#F7C61C" />
    </svg>
  );
}

function StopGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="3" width="10" height="10" rx="2.5" fill="currentColor" />
    </svg>
  );
}

function Face({name}: {name: Person}) {
  const color = PEOPLE.find(person => person.name === name)?.color ?? '#5C626D';
  return (
    <span role="img" aria-label={name} title={name} {...stylex.props(s.face(color))}>
      {name[0]}
    </span>
  );
}

// ============= PIECES =============

function Road({
  session,
  onOpen,
  onStop,
}: {
  session: Running;
  onOpen: () => void;
  onStop: () => void;
}) {
  const total = lengthOf(session.steps);
  const pct = Math.min(100, (session.spent / total) * 100);
  const at = stepAt(session.steps, session.spent);
  const joints = session.steps
    .slice(0, -1)
    .map((_, step) => (lengthOf(session.steps.slice(0, step + 1)) / total) * 100);
  return (
    <li {...stylex.props(s.road)}>
      <div {...stylex.props(s.roadTop)}>
        <button type="button" onClick={onOpen} {...stylex.props(s.open)}>
          {session.title}
        </button>
        <span {...stylex.props(s.grow)} />
        <IconButton
          label={\`Stop \${session.title}\`}
          tooltip="Stop"
          size="sm"
          variant="ghost"
          icon={<StopGlyph />}
          onClick={onStop}
        />
      </div>
      <div
        role="progressbar"
        aria-label={session.title}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        {...stylex.props(s.track)}>
        <div {...stylex.props(s.trackClip)}>
          <div {...stylex.props(s.dashes)} />
          <div {...stylex.props(s.done(pct))} />
          {joints.map(joint => (
            <div key={joint} {...stylex.props(s.joint(joint))} />
          ))}
        </div>
        <div {...stylex.props(s.bike(pct))}>
          <Icon icon={BikeIcon} size="sm" color="inherit" />
        </div>
      </div>
      <div {...stylex.props(s.roadFoot)}>
        <span {...stylex.props(s.cut)}>{session.steps[at]?.name ?? 'Finishing'}</span>
        <span {...stylex.props(s.grow)} />
        <span {...stylex.props(s.quiet, s.noShrink)}>{left(total - session.spent)}</span>
      </div>
    </li>
  );
}

function Steps({steps, spent}: {steps: Step[]; spent: number | null}) {
  const at = spent === null ? steps.length : stepAt(steps, spent);
  const before = lengthOf(steps.slice(0, at));
  return (
    <ol {...stylex.props(s.steps)}>
      {steps.map((step, index) => {
        const isDone = index < at;
        const isNow = index === at;
        return (
          <li key={step.name} {...stylex.props(s.step)}>
            {index < steps.length - 1 && (
              <span aria-hidden="true" {...stylex.props(s.stepLine, isDone && s.stepLineDone)} />
            )}
            <span
              aria-hidden="true"
              {...stylex.props(s.dot, isDone && s.dotDone, isNow && s.dotNow)}>
              {isDone && <Icon icon={CheckIcon} size="xsm" color="inherit" />}
            </span>
            <span {...stylex.props(!isDone && !isNow && s.quiet)}>
              {step.name}
              {isDone && <span {...stylex.props(s.rowResult)}>{step.found}</span>}
            </span>
            <span {...stylex.props(s.quiet, s.tabular)}>
              {isDone ? clock(step.seconds) : isNow && spent !== null ? clock(spent - before) : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function PinnedCard({pin, isSmall, onOpen}: {pin: Pin; isSmall: boolean; onOpen: () => void}) {
  return (
    <>
      <button
        type="button"
        aria-label={\`Open \${pin.name}\`}
        onClick={onOpen}
        {...stylex.props(s.art)}>
        <Art id={pin.id} isSmall={isSmall} />
      </button>
      <div {...stylex.props(s.artFoot)}>
        <div {...stylex.props(s.artName)}>{pin.name}</div>
        <div {...stylex.props(s.quiet)}>{pin.note}</div>
      </div>
    </>
  );
}

function PopupHead({title, note, onClose}: {title: string; note?: string; onClose: () => void}) {
  return (
    <div {...stylex.props(s.popHead)}>
      <div {...stylex.props(s.grow)}>
        <h2 {...stylex.props(s.h2)}>{title}</h2>
        {note !== undefined && <div {...stylex.props(s.quiet)}>{note}</div>}
      </div>
      <span {...stylex.props(s.popClose)}>
        <IconButton
          label="Close"
          variant="ghost"
          icon={<Icon icon={XIcon} size="sm" />}
          onClick={onClose}
        />
      </span>
    </div>
  );
}

function Section({title, children}: {title: string; children: ReactNode}) {
  return (
    <section aria-label={title}>
      <h2 {...stylex.props(s.h2)}>{title}</h2>
      {children}
    </section>
  );
}

// ============= PAGE =============

export default function WorkspaceHomeOverview() {
  const toast = useToast();
  const [running, setRunning] = useState(RUNNING);
  const [finished, setFinished] = useState(FINISHED);
  const [isAsking, setIsAsking] = useState(true);
  const [isReading, setIsReading] = useState(false);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [pins, setPins] = useState(PINS);
  const [art, setArt] = useState<Pin | null>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setRunning(all => all.map(session => ({...session, spent: session.spent + 1}))),
      1000,
    );
    return () => clearInterval(timer);
  }, []);

  // A session that reaches the end of its road moves to Recent.
  const arrived = running.find(session => session.spent >= lengthOf(session.steps));
  useEffect(() => {
    if (!arrived) return;
    setRunning(all => all.filter(session => session.id !== arrived.id));
    setFinished(all => [
      {
        id: arrived.id,
        title: arrived.title,
        by: arrived.by,
        when: 'Just now',
        result: arrived.result,
        steps: arrived.steps,
      },
      ...all.filter(session => session.id !== arrived.id),
    ]);
  }, [arrived]);

  function start(title: string, steps: Step[], result: string) {
    setCount(count + 1);
    setRunning(all => [{id: \`run-\${count}\`, title, by: 'You', spent: 0, steps, result}, ...all]);
  }

  function send() {
    const title = text.trim();
    if (title === '') return;
    start(
      title,
      [
        {name: 'Working out what to look at', seconds: 8, found: 'Rides, stations and repairs'},
        {name: 'Looking through this month', seconds: 20, found: 'Enough to answer'},
        {name: 'Writing the answer', seconds: 12, found: 'Ready to read'},
      ],
      'The answer is ready to read.',
    );
    setText('');
  }

  function stop(id: string) {
    const session = running.find(item => item.id === id);
    if (!session) return;
    const done = stepAt(session.steps, session.spent);
    setRunning(all => all.filter(item => item.id !== id));
    setFinished(all => [
      {
        id,
        title: session.title,
        by: session.by,
        when: 'Just now',
        result:
          done === 0
            ? 'Stopped before it found anything.'
            : \`Stopped. \${session.steps[done - 1].found}.\`,
        isStopped: true,
        steps: session.steps.slice(0, done),
      },
      ...all,
    ]);
    setOpenId(null);
    const dismiss = toast({
      body: 'Stopped',
      endContent: (
        <Button
          label="Keep going"
          size="sm"
          variant="ghost"
          onClick={() => {
            setFinished(all => all.filter(item => item.id !== id));
            setRunning(all => [...all, session]);
            dismiss();
          }}
        />
      ),
    });
  }

  function answer(isSent: boolean) {
    setIsAsking(false);
    setIsReading(false);
    setFinished(all => [
      {
        id: 'council',
        title: QUESTION.title,
        by: QUESTION.by,
        when: 'Just now',
        result: isSent
          ? 'Sent to Ms. Okonjo. Kofi gets a copy.'
          : 'Kept for Kofi, who is back on Monday.',
        steps: [
          {
            name: 'Writing the reply',
            seconds: 34,
            found: 'Racks move back one meter on October 14',
          },
        ],
      },
      ...all,
    ]);
  }

  function unpin(pin: Pin) {
    const at = pins.indexOf(pin);
    setPins(all => all.filter(item => item.id !== pin.id));
    setArt(null);
    const dismiss = toast({
      body: \`Unpinned \${pin.name}\`,
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setPins(all => [...all.slice(0, at), pin, ...all.slice(at)]);
            dismiss();
          }}
        />
      ),
    });
  }

  const want = query.trim().toLowerCase();
  const shown = finished.filter(item =>
    \`\${item.title} \${item.result} \${item.by}\`.toLowerCase().includes(want),
  );
  const live = running.find(item => item.id === openId);
  const past = finished.find(item => item.id === openId);
  const opened = live ?? past;

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={4}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} type="display-3" xstyle={s.h2}>
                Magpie
              </Heading>
              <span {...stylex.props(s.grow)} />
              <ul aria-label="People here" {...stylex.props(s.people)}>
                {PEOPLE.map(person => (
                  <li key={person.name} {...stylex.props(s.person)}>
                    <Face name={person.name} />
                  </li>
                ))}
              </ul>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={4}>
            <div {...stylex.props(s.column)}>
              <form
                {...stylex.props(s.composer)}
                onSubmit={event => {
                  event.preventDefault();
                  send();
                }}>
                <input
                  aria-label="Start something"
                  placeholder="What should we get done?"
                  value={text}
                  onChange={event => setText(event.target.value)}
                  {...stylex.props(s.ask)}
                />
                <IconButton
                  label="Start"
                  type="submit"
                  size="lg"
                  variant="primary"
                  isDisabled={text.trim() === ''}
                  icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />}
                />
              </form>
              <div {...stylex.props(s.starts)}>
                {STARTS.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => start(item.name, item.steps, item.result)}
                    {...stylex.props(s.start)}>
                    <Icon icon={item.icon} size="sm" />
                    {item.name}
                  </button>
                ))}
              </div>

              <div {...stylex.props(s.body)}>
                <div {...stylex.props(s.now)}>
                  {isAsking && (
                    <section aria-label="Needs you" {...stylex.props(s.need)}>
                      <h2 {...stylex.props(s.needTitle)}>{QUESTION.title}</h2>
                      <p {...stylex.props(s.needText)}>{QUESTION.ask}</p>
                      <div {...stylex.props(s.actions)}>
                        <Button label="Send it" variant="primary" onClick={() => answer(true)} />
                        <Button
                          label="Read it first"
                          variant="secondary"
                          onClick={() => setIsReading(true)}
                        />
                      </div>
                    </section>
                  )}
                  <Section title="Working now">
                    {running.length === 0 ? (
                      <p {...stylex.props(s.none)}>Nothing is running. Start something above.</p>
                    ) : (
                      <ul {...stylex.props(s.roads)}>
                        {running.map(session => (
                          <Road
                            key={session.id}
                            session={session}
                            onOpen={() => setOpenId(session.id)}
                            onStop={() => stop(session.id)}
                          />
                        ))}
                      </ul>
                    )}
                  </Section>
                </div>

                {pins.length > 0 && (
                  <aside {...stylex.props(s.pins)}>
                    <Section title="Pinned">
                      <ul {...stylex.props(s.grid, s.gridHalf)}>
                        {pins.map((pin, at) => {
                          const isWide = at === 0 || pins.length === 2;
                          return (
                            <li key={pin.id} {...stylex.props(isWide && s.first)}>
                              <PinnedCard pin={pin} isSmall={!isWide} onOpen={() => setArt(pin)} />
                            </li>
                          );
                        })}
                      </ul>
                    </Section>
                  </aside>
                )}

                <section aria-label="Recent" {...stylex.props(s.past)}>
                  <div {...stylex.props(s.pastHead)}>
                    <h2 {...stylex.props(s.h2)}>Recent</h2>
                    <span {...stylex.props(s.grow)} />
                    <TextInput
                      label="Search recent work"
                      isLabelHidden
                      width={200}
                      placeholder="Search"
                      startIcon={SearchIcon}
                      hasClear
                      value={query}
                      onChange={setQuery}
                    />
                  </div>
                  {shown.length === 0 ? (
                    <p {...stylex.props(s.none)}>Nothing recent mentions “{query.trim()}”.</p>
                  ) : (
                    <ul {...stylex.props(s.rows)}>
                      {shown.map(item => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setOpenId(item.id)}
                            {...stylex.props(s.row)}>
                            <span
                              role="img"
                              aria-label={item.isStopped ? 'Stopped' : 'Finished'}
                              {...stylex.props(s.tick)}>
                              <Icon icon={item.isStopped ? XIcon : CheckIcon} size="xsm" />
                            </span>
                            <span>
                              <span {...stylex.props(s.rowTitle)}>{item.title}</span>
                              <span {...stylex.props(s.rowResult)}>{item.result}</span>
                            </span>
                            <span {...stylex.props(s.rowWhen)}>
                              {item.by},{' '}
                              {item.when.replace(/^(Just|Yesterday)/, word => word.toLowerCase())}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </LayoutContent>
        }
      />

      <Drawer
        label="Session"
        isOpen={opened !== undefined}
        onOpenChange={isOpen => !isOpen && setOpenId(null)}
        width={440}
        padding={0}
        experimental={{isFullWidthOnMobile: true}}>
        {opened && (
          <div {...stylex.props(s.sheet)}>
            <div {...stylex.props(s.sheetHead)}>
              <h2 {...stylex.props(s.h2, s.grow)}>{opened.title}</h2>
              <IconButton
                label="Close"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => setOpenId(null)}
              />
            </div>
            <div {...stylex.props(s.sheetBody)}>
              <span {...stylex.props(s.quiet)}>
                {live
                  ? \`Started by \${opened.by === 'You' ? 'you' : opened.by}\`
                  : \`\${opened.by}, \${past?.when.toLowerCase()}\`}
              </span>
              {past && <p {...stylex.props(s.needText)}>{past.result}</p>}
              <Steps steps={opened.steps} spent={live ? live.spent : null} />
              {live && (
                <Button
                  label="Stop"
                  variant="secondary"
                  icon={<StopGlyph />}
                  onClick={() => stop(live.id)}
                />
              )}
            </div>
          </div>
        )}
      </Drawer>

      <Dialog isOpen={isReading} onOpenChange={setIsReading} width={600} padding={6}>
        <PopupHead title="Reply to the council" onClose={() => setIsReading(false)} />
        <div {...stylex.props(s.dialogBody)}>
          {QUESTION.letter.map(part => (
            <p key={part} {...stylex.props(s.letter)}>
              {part}
            </p>
          ))}
          <div {...stylex.props(s.dialogFoot)}>
            <Button label="Keep it for Kofi" variant="secondary" onClick={() => answer(false)} />
            <Button label="Send it" variant="primary" onClick={() => answer(true)} />
          </div>
        </div>
      </Dialog>

      <Dialog isOpen={art !== null} onOpenChange={() => setArt(null)} width={760} padding={6}>
        {art && (
          <>
            <PopupHead title={art.name} note={art.note} onClose={() => setArt(null)} />
            <div {...stylex.props(s.dialogBody)}>
              <div {...stylex.props(s.frame)}>
                <Art id={art.id} />
              </div>
              <div {...stylex.props(s.dialogFoot)}>
                <Button
                  label="Unpin"
                  variant="secondary"
                  icon={<Icon icon={PinOffIcon} size="sm" />}
                  onClick={() => unpin(art)}
                />
              </div>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};