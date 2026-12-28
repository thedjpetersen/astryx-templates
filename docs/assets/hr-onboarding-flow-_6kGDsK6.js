var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Onboarding — a new hire’s first thirty days, for the People team and the
 * manager who look after them. Shown for Kestrel Labs.
 *
 * Frame: LayoutHeader (mark, one tab for each new hire) | LayoutContent: the
 * hire’s day as a sentence, a thirty-day trail with five stops, then the
 * selected stop’s tasks beside the desk and the buddy.
 *
 * The trail is the navigation. A stop opens its tasks, and finishing them
 * plants a flag. The desk drawing shows what has arrived: solid things are
 * there, dashed ones are not.
 *
 * Responsive contract:
 * - >=960px: tasks beside desk and buddy.
 * - <960px: desk and buddy move below the tasks.
 * - <760px: stop names shorten to the day, and hire tabs show first names.
 *
 * Container policy: one page, two columns. The desk and the buddy are the only
 * filled areas.
 *
 * Fixture policy: a fixed Wednesday, July 29, 2026. No clocks or randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon} from 'lucide-react';

// ============= STOPS =============

interface Stop {
  day: number;
  name: string;
}
const STOPS: Stop[] = [
  {day: 1, name: 'First day'},
  {day: 5, name: 'Settled in'},
  {day: 10, name: 'First project'},
  {day: 20, name: 'Working solo'},
  {day: 30, name: 'Check-in'},
];
/** Stops are evenly spaced, so a day’s place is found between its neighbors. */
const stopAt = (index: number) => (index + 0.5) / STOPS.length;
function placeOfDay(day: number): number {
  if (day < 1) return 0.03;
  const next = STOPS.findIndex(stop => stop.day >= day);
  if (next === -1) return stopAt(STOPS.length - 1);
  if (next === 0) return stopAt(0);
  const from = STOPS[next - 1];
  const share = (day - from.day) / (STOPS[next].day - from.day);
  return stopAt(next - 1) + share * (1 / STOPS.length);
}

// ============= HIRES =============

type HireId = 'ava' | 'noor' | 'ken';
type GearId = 'laptop' | 'monitor' | 'headset' | 'badge';
type GearState = 'here' | 'coming' | 'late';

interface Task {
  id: string;
  stop: number;
  what: string;
  who: string;
  when: string;
  isDone: boolean;
  isLate?: boolean;
}
interface Gear {
  state: GearState;
  note: string;
}
interface Hire {
  name: string;
  job: string;
  day: number;
  manager: string;
  tasks: Task[];
  gear: Record<GearId, Gear>;
  buddy: {name: string; about: string; tip: string; times: string[]};
}

const GEAR_NAME: Record<GearId, string> = {
  laptop: 'Laptop',
  monitor: 'Monitor',
  headset: 'Headset',
  badge: 'Door badge',
};
const GEAR_IDS: GearId[] = ['laptop', 'monitor', 'headset', 'badge'];

/** The same plan for everyone, with the owner filled in and early work done. */
function plan(manager: string, self: string, doneThrough: number, late: string[] = []): Task[] {
  const rows: Array<[number, string, string, string]> = [
    [0, 'Sign the offer letter', self, 'Before day 1'],
    [0, 'Hand over the laptop', 'Sam Whitlock', '9:00 AM'],
    [0, 'Tour the office', 'Dana Whitfield', '9:30 AM'],
    [0, 'Lunch with the team', manager, 'Noon'],
    [1, 'Set up mail, chat, and calendar', self, 'Day 2'],
    [1, 'Pick up a door badge', 'Sam Whitlock', 'Day 2'],
    [1, 'Get access to the code', 'Sam Whitlock', 'Day 3'],
    [1, 'Choose health insurance', self, 'Day 5'],
    [1, 'Walk through the roadmap', manager, 'Day 5'],
    [2, 'Ship one small change', self, 'Day 8'],
    [2, 'Meet three people on other teams', self, 'Day 10'],
    [2, 'Agree on goals for the quarter', manager, 'Day 10'],
    [3, 'Take over the signup form', self, 'Day 14'],
    [3, 'Show the team something at demo day', self, 'Day 18'],
    [3, 'Join one customer call', manager, 'Day 20'],
    [4, 'Talk about the first month', manager, 'Day 30'],
    [4, 'Answer four questions about onboarding', self, 'Day 30'],
  ];
  return rows.map(([stop, what, who, when], index) => ({
    id: \`task-\${index}\`,
    stop,
    what,
    who,
    when,
    isDone: index < doneThrough && !late.includes(what),
    isLate: late.includes(what),
  }));
}

const HIRES: Record<HireId, Hire> = {
  ava: {
    name: 'Ava Lindqvist',
    job: 'Product engineer, San Francisco',
    day: 3,
    manager: 'Joon Bae',
    tasks: plan('Joon Bae', 'Ava Lindqvist', 6, ['Pick up a door badge']),
    gear: {
      laptop: {state: 'here', note: 'Arrived on day 1'},
      monitor: {state: 'here', note: 'Arrived on day 1'},
      headset: {state: 'coming', note: 'Arrives tomorrow'},
      badge: {state: 'late', note: 'Promised for day 2'},
    },
    buddy: {
      name: 'Mina Park',
      about: 'Five years here, works on the design system, bikes in from Oakland.',
      tip: 'Ask me anything, twice if you need to. I still ask where the good stapler lives.',
      times: ['Thu, 10:30 AM', 'Thu, 3:00 PM', 'Fri, 9:00 AM'],
    },
  },
  noor: {
    name: 'Noor Haddad',
    job: 'Communications lead, New York',
    day: 13,
    manager: 'Mateo Cruz',
    tasks: plan('Mateo Cruz', 'Noor Haddad', 12, ['Agree on goals for the quarter']),
    gear: {
      laptop: {state: 'here', note: 'Arrived on day 1'},
      monitor: {state: 'here', note: 'Arrived on day 4'},
      headset: {state: 'here', note: 'Arrived on day 2'},
      badge: {state: 'here', note: 'Picked up on day 1'},
    },
    buddy: {
      name: 'Theo Grant',
      about: 'Three years here, runs the New York office book club, never misses demo day.',
      tip: 'The quiet room on nine is the best place to write. Nobody books it before eleven.',
      times: ['Thu, 9:30 AM', 'Fri, 1:00 PM', 'Mon, 4:00 PM'],
    },
  },
  ken: {
    name: 'Ken Tanaka',
    job: 'Data analyst, remote in Denver',
    day: -2,
    manager: 'Tomás Reyes',
    tasks: plan('Tomás Reyes', 'Ken Tanaka', 1).map(task => {
      if (task.what === 'Hand over the laptop') return {...task, what: 'Check that the laptop arrived'};
      if (task.what === 'Tour the office') return {...task, what: 'Tour the office on video'};
      return task;
    }),
    gear: {
      laptop: {state: 'coming', note: 'Out for delivery on Friday'},
      monitor: {state: 'coming', note: 'Arrives Monday'},
      headset: {state: 'here', note: 'Arrived yesterday'},
      badge: {state: 'coming', note: 'Ready at his first visit'},
    },
    buddy: {
      name: 'Priya Raman',
      about: 'Four years here, all of them remote. Works on forecasting from Boulder.',
      tip: 'Keep your camera off when you need to. I’ll show you how the data team really works.',
      times: ['Mon, 11:00 AM', 'Mon, 2:30 PM', 'Tue, 10:00 AM'],
    },
  },
};
const HIRE_IDS: HireId[] = ['ava', 'noor', 'ken'];

function dayLine(hire: Hire): string {
  const first = hire.name.split(' ')[0];
  return hire.day < 1 ? \`\${first} starts on Monday\` : \`\${first} is on day \${hire.day}\`;
}
const stopFor = (day: number) => {
  const index = STOPS.findIndex(stop => stop.day >= day);
  return index === -1 ? STOPS.length - 1 : index;
};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1C6646, #8EDBB4)',
  '--color-text-accent': 'light-dark(#1C6646, #8EDBB4)',
  '--color-icon-accent': 'light-dark(#1C6646, #8EDBB4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06251A)',
  '--color-accent-muted': 'light-dark(rgba(28, 102, 70, 0.1), rgba(142, 219, 180, 0.14))',
  '--color-background-body': 'light-dark(#FBFAF5, #121512)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1E1A)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1E1A)',
  '--color-text-secondary': 'light-dark(#5E6359, #A8AEA2)',
  '--color-border': 'light-dark(#E6E4DA, #2F342E)',
  '--color-border-emphasized': 'light-dark(#CCCABD, #4B5249)',
  '--color-neutral': 'light-dark(rgba(60, 65, 35, 0.075), rgba(235, 242, 225, 0.11))',
  '--color-overlay-hover': 'light-dark(rgba(60, 65, 35, 0.05), rgba(255, 255, 255, 0.055))',
  '--color-track': 'light-dark(#DAD8CB, #434A41)',
  '--on-hill': 'light-dark(#DDEBD6, #20332A)',
  '--on-walked': 'light-dark(#9DCDAF, #2F6249)',
  '--on-far': 'light-dark(#EDF1E4, #181F1A)',
  '--on-sun': 'light-dark(#F6C35B, #E8B35A)',
  '--on-desk': 'light-dark(#F3EBDC, #25231D)',
  '--on-late': 'light-dark(#A8420F, #FFB285)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  mark: {width: 32, height: 32, flexShrink: 0},
  grow: {
    flexGrow: 1,
    minWidth: 0,
    position: {default: 'static', [PHONE]: 'absolute'},
    width: {default: 'auto', [PHONE]: 1},
    height: {default: 'auto', [PHONE]: 1},
    overflow: {default: 'visible', [PHONE]: 'hidden'},
    clipPath: {default: 'none', [PHONE]: 'inset(50%)'},
  },
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  late: {color: 'var(--on-late)', fontWeight: 600},
  hires: {display: 'flex', gap: 4, marginInlineStart: 'auto'},
  hire: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingBlock: 4,
    paddingInlineStart: 4,
    paddingInlineEnd: 14,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  hireOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},

  scroll: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin'},
  column: {
    maxWidth: 1080,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: {default: 32, [PHONE]: 20},
    paddingBlockEnd: 48,
  },
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [PHONE]: 27},
    lineHeight: {default: '41px', [PHONE]: '34px'},
    fontWeight: 650,
    letterSpacing: '-0.022em',
  },
  lead: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 16,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },

  // ---- trail ----
  trail: {position: 'relative', marginBlockStart: 12},
  land: {display: 'block', width: '100%', height: {default: 172, [PHONE]: 132}, borderRadius: 'var(--radius-container)'},
  flag: {
    position: 'absolute',
    width: 26,
    height: 34,
    marginInlineStart: -4,
    marginBlockStart: -34,
    pointerEvents: 'none',
  },
  walker: {
    position: 'absolute',
    display: 'inline-flex',
    marginInlineStart: -20,
    marginBlockStart: -46,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 3px var(--color-accent), 0 4px 10px rgba(20, 40, 25, 0.18)',
    transitionProperty: 'inset-inline-start, inset-block-start',
    transitionDuration: {default: '480ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  stops: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 4, marginBlockStart: 8},
  stop: {
    display: 'grid',
    alignContent: 'start',
    justifyItems: 'center',
    paddingBlock: 9,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'center',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  stopOn: {backgroundColor: 'var(--color-accent-muted)'},
  stopDay: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  stopName: {
    display: {default: 'block', [PHONE]: 'none'},
    fontSize: 14,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },
  stopCount: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- two columns ----
  halves: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.25fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 48,
    rowGap: 32,
    alignItems: 'start',
    marginBlockStart: 28,
  },
  side: {display: 'grid', gap: 32},
  sectionTitle: {margin: 0, fontSize: 18, lineHeight: '25px', fontWeight: 650},
  tasks: {listStyle: 'none', margin: 0, marginBlockStart: 6, padding: 0},
  task: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 40,
    paddingBlock: 9,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  taskName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 500},
  taskDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', fontWeight: 400},
  taskSide: {display: 'flex', alignItems: 'center', gap: 10},
  sent: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  add: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, marginBlockStart: 14},

  // ---- desk ----
  desk: {
    display: 'block',
    width: '100%',
    height: 'auto',
    marginBlockStart: 10,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--on-desk)',
  },
  ghost: {
    fill: 'none',
    stroke: 'var(--color-text-secondary)',
    strokeWidth: 1.6,
    strokeDasharray: '4 4',
  },
  gears: {
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 8,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: 20,
  },
  gear: {paddingBlock: 7},
  gearName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  link: {
    marginBlockStart: 2,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    cursor: 'pointer',
    borderRadius: 4,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // ---- buddy ----
  buddyTop: {
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr)',
    columnGap: 14,
    alignItems: 'center',
    marginBlockStart: 12,
  },
  quote: {
    position: 'relative',
    margin: 0,
    marginBlockStart: 14,
    paddingBlock: 14,
    paddingInline: 18,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--on-hill)',
    fontSize: 15,
    lineHeight: '23px',
    textWrap: 'pretty',
  },
  quoteTail: {position: 'absolute', insetInlineStart: 16, insetBlockStart: -9, width: 18, height: 10},
  times: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 6},
  booked: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBlockStart: 12,
    minHeight: 32,
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
  },
});

// ============= TRAIL =============

const LAND_W = 1000;
const LAND_H = 170;
/** Height of the ridge at a point between 0 and 1. */
const ridge = (t: number) => 128 - 58 * t + 13 * Math.sin(t * 13.4 + 0.6);
const farRidge = (t: number) => 92 - 26 * t + 16 * Math.sin(t * 8 + 2.4);

function landPath(height: (t: number) => number, until = 1): string {
  const steps = 80;
  let path = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * until;
    path += \`\${i === 0 ? 'M' : 'L'}\${(t * LAND_W).toFixed(1)} \${height(t).toFixed(1)}\`;
  }
  return path;
}

function Trail({
  hire,
  tasks,
  selected,
  onPick,
}: {
  hire: Hire;
  tasks: Task[];
  selected: number;
  onPick: (stop: number) => void;
}) {
  const here = placeOfDay(hire.day);
  const top = (t: number) => \`\${(ridge(t) / LAND_H) * 100}%\`;
  return (
    <>
      <div {...stylex.props(s.trail)}>
        <svg
          viewBox={\`0 0 \${LAND_W} \${LAND_H}\`}
          preserveAspectRatio="none"
          role="img"
          aria-label={\`\${dayLine(hire)} of 30\`}
          {...stylex.props(s.land)}>
          <path d={\`\${landPath(farRidge)}L\${LAND_W} \${LAND_H}L0 \${LAND_H}Z\`} fill="var(--on-far)" />
          <path d={\`\${landPath(ridge)}L\${LAND_W} \${LAND_H}L0 \${LAND_H}Z\`} fill="var(--on-hill)" />
          <path
            d={\`\${landPath(ridge, here)}L\${here * LAND_W} \${LAND_H}L0 \${LAND_H}Z\`}
            fill="var(--on-walked)"
          />
          <path
            d={landPath(ridge)}
            fill="none"
            stroke="var(--color-accent)"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeDasharray="3 6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={landPath(ridge, here)}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {STOPS.map((stop, index) => {
          const t = stopAt(index);
          const mine = tasks.filter(task => task.stop === index);
          const isDone = mine.length > 0 && mine.every(task => task.isDone);
          if (Math.abs(t - here) < 0.03) return null;
          return (
            <svg
              key={stop.day}
              viewBox="0 0 26 34"
              aria-hidden="true"
              style={{insetInlineStart: \`\${t * 100}%\`, insetBlockStart: top(t)}}
              {...stylex.props(s.flag)}>
              <path d="M4 34V4" stroke="var(--color-accent)" strokeWidth="2.200" strokeLinecap="round" />
              <path
                d="M4 4h18l-4.500 6 4.500 6H4Z"
                fill={isDone ? 'var(--on-sun)' : 'var(--color-background-surface)'}
                stroke="var(--color-accent)"
                strokeWidth="1.800"
                strokeLinejoin="round"
              />
            </svg>
          );
        })}
        <span style={{insetInlineStart: \`\${here * 100}%\`, insetBlockStart: top(here)}} {...stylex.props(s.walker)}>
          <Avatar name={hire.name} size={40} />
        </span>
      </div>
      <div role="tablist" aria-label="Stops" {...stylex.props(s.stops)}>
        {STOPS.map((stop, index) => {
          const mine = tasks.filter(task => task.stop === index);
          const done = mine.filter(task => task.isDone).length;
          const isOn = index === selected;
          return (
            <button
              key={stop.day}
              type="button"
              role="tab"
              aria-selected={isOn}
              onClick={() => onPick(index)}
              {...stylex.props(s.stop, isOn && s.stopOn)}>
              <span {...stylex.props(s.stopDay)}>Day {stop.day}</span>
              <span {...stylex.props(s.stopName)}>{stop.name}</span>
              <span {...stylex.props(s.stopCount)}>
                {done === mine.length ? 'All done' : \`\${done} of \${mine.length}\`}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

// ============= DESK =============

function Desk({gear}: {gear: Record<GearId, Gear>}) {
  const has = (id: GearId) => gear[id].state === 'here';
  return (
    <svg
      viewBox="0 0 440 210"
      role="img"
      aria-label={\`On the desk: \${GEAR_IDS.filter(has).map(id => GEAR_NAME[id].toLowerCase()).join(', ') || 'nothing yet'}\`}
      {...stylex.props(s.desk)}>
      <path d="M24 172h392" stroke="#B98A5B" strokeWidth="9" strokeLinecap="round" />
      <path d="M60 177v33M380 177v33" stroke="#9A7047" strokeWidth="8" />
      <g transform="translate(-23 0)">
        <path d="M58 168c-3-14-2-20 0-26h22c2 6 3 12 0 26Z" fill="#D9764F" />
        <path d="M69 142c-3-20-20-24-24-38 14 2 22 12 24 24 0-20 8-32 20-38 2 18-6 32-18 42" fill="#4F9A73" />
      </g>
      {has('monitor') ? (
        <g>
          <rect x="112" y="50" width="146" height="90" rx="7" fill="#33403A" />
          <rect x="118" y="56" width="134" height="78" rx="3" fill="#8EDBB4" />
          <path d="M118 118c26-22 40-8 62-20s46-34 72-24v57a3 3 0 0 1-3 3H121a3 3 0 0 1-3-3Z" fill="#3F9A70" />
          <circle cx="228" cy="74" r="7" fill="#F6C35B" />
          <path d="M178 140h14v18h-14Z" fill="#55645C" />
          <rect x="160" y="157" width="50" height="10" rx="4" fill="#33403A" />
        </g>
      ) : (
        <g {...stylex.props(s.ghost)}>
          <rect x="112" y="50" width="146" height="90" rx="7" />
          <path d="M178 140v17h14v-17" />
          <rect x="160" y="157" width="50" height="10" rx="4" />
        </g>
      )}
      {has('laptop') ? (
        <g>
          <rect x="246" y="102" width="86" height="58" rx="5" fill="#6B7C74" />
          <rect x="251" y="107" width="76" height="48" rx="2" fill="#F7F5EC" />
          <path d="M259 117h34M259 126h50M259 135h42" stroke="#9FB5A8" strokeWidth="4" strokeLinecap="round" />
          <path d="M234 160h110l4 5a3 3 0 0 1-2.500 3H232.500a3 3 0 0 1-2.500-3Z" fill="#A9B8AF" />
        </g>
      ) : (
        <g {...stylex.props(s.ghost)}>
          <rect x="246" y="102" width="86" height="58" rx="5" />
          <path d="M234 160h110l4 7H230Z" />
        </g>
      )}
      {has('headset') ? (
        <g transform="translate(-27 0)">
          <path d="M100 160c-1-17 5-25 15-25s16 8 15 25" fill="none" stroke="#33403A" strokeWidth="5" strokeLinecap="round" />
          <rect x="94" y="149" width="11" height="19" rx="5" fill="#D9764F" />
          <rect x="125" y="149" width="11" height="19" rx="5" fill="#D9764F" />
        </g>
      ) : (
        <g transform="translate(-27 0)" {...stylex.props(s.ghost)}>
          <path d="M100 150c0-10 5-16 15-16s15 6 15 16" />
          <rect x="94" y="149" width="11" height="18" rx="5" />
          <rect x="125" y="149" width="11" height="18" rx="5" />
        </g>
      )}
      <path d="M382 20v28" stroke="#9A7047" strokeWidth="4" strokeLinecap="round" />
      {has('badge') ? (
        <g>
          <path d="M382 46 370 84M382 46l12 38" stroke="#1C6646" strokeWidth="3" />
          <rect x="360" y="82" width="44" height="56" rx="6" fill="#FFFFFF" />
          <rect x="360" y="82" width="44" height="14" rx="6" fill="#1C6646" />
          <circle cx="382" cy="110" r="8" fill="#D9A47E" />
          <path d="M368 130c2-9 26-9 28 0Z" fill="#3F9A70" />
        </g>
      ) : (
        <g {...stylex.props(s.ghost)}>
          <path d="M382 46 370 84M382 46l12 38" />
          <rect x="360" y="84" width="44" height="54" rx="6" />
        </g>
      )}
    </svg>
  );
}

// ============= PAGE =============

export default function HrOnboardingFlow() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [hireId, setHireId] = useState<HireId>('ava');
  const [hires, setHires] = useState(HIRES);
  const [stops, setStops] = useState<Record<HireId, number>>({ava: 1, noor: 3, ken: 0});
  const [reminded, setReminded] = useState<string[]>([]);
  const [booked, setBooked] = useState<Partial<Record<HireId, string>>>({});
  const [text, setText] = useState('');

  const hire = hires[hireId];
  const first = hire.name.split(' ')[0];
  const stop = stops[hireId];
  const tasks = hire.tasks.filter(task => task.stop === stop);
  const nextStop = stopFor(hire.day);
  const left = hire.tasks.filter(task => task.stop === nextStop && !task.isDone).length;
  const lateTasks = hire.tasks.filter(task => task.isLate && !task.isDone);
  const buddyFirst = hire.buddy.name.split(' ')[0];

  const update = (patch: Partial<Hire>) =>
    setHires(map => ({...map, [hireId]: {...map[hireId], ...patch}}));
  const setTask = (id: string, isDone: boolean) => {
    const task = hire.tasks.find(item => item.id === id);
    const isBadge = task?.what === 'Pick up a door badge';
    update({
      tasks: hire.tasks.map(item => (item.id === id ? {...item, isDone} : item)),
      gear:
        isBadge && isDone
          ? {...hire.gear, badge: {state: 'here', note: 'Picked up today'}}
          : hire.gear,
    });
  };
  const arrive = (id: GearId) => {
    update({
      gear: {...hire.gear, [id]: {state: 'here', note: 'Arrived today'}},
      tasks:
        id === 'badge'
          ? hire.tasks.map(item => (item.what === 'Pick up a door badge' ? {...item, isDone: true} : item))
          : hire.tasks,
    });
  };
  const remind = (key: string) => setReminded(list => [...list, key]);
  const add = () => {
    const what = text.trim();
    if (what === '') return;
    update({
      tasks: [
        ...hire.tasks,
        {id: \`added-\${hire.tasks.length}\`, stop, what, who: hire.manager, when: \`Day \${STOPS[stop].day}\`, isDone: false},
      ],
    });
    setText('');
  };

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="32" height="32" rx="9.500" fill="var(--color-accent)" />
                <circle cx="21.500" cy="11" r="3.400" fill="var(--on-sun)" />
                <path
                  d="M6 24c4-1 5-9 9.500-9s5 5 10.500 3.500"
                  fill="none"
                  stroke="var(--color-on-accent)"
                  strokeWidth="2.400"
                  strokeLinecap="round"
                />
              </svg>
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Onboarding
                </Heading>
                <span {...stylex.props(s.sub)}>3 new people at Kestrel Labs</span>
              </div>
              <div role="tablist" aria-label="New hires" {...stylex.props(s.hires)}>
                {HIRE_IDS.map(id => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={id === hireId}
                    onClick={() => setHireId(id)}
                    {...stylex.props(s.hire, id === hireId && s.hireOn)}>
                    <Avatar name={hires[id].name} size={32} />
                    {isPhone ? hires[id].name.split(' ')[0] : hires[id].name}
                  </button>
                ))}
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label={hire.name} isScrollable={false}>
            <div {...stylex.props(s.scroll)}>
              <div {...stylex.props(s.column)}>
                <h2 {...stylex.props(s.title)}>{dayLine(hire)}</h2>
                <p {...stylex.props(s.lead)}>
                  {hire.job}.{' '}
                  {left === 0
                    ? \`Everything for day \${STOPS[nextStop].day} is done.\`
                    : \`\${left} \${left === 1 ? 'thing' : 'things'} left before day \${STOPS[nextStop].day}.\`}
                  {lateTasks.length > 0 && (
                    <span {...stylex.props(s.late)}> {lateTasks.length} late.</span>
                  )}
                </p>
                <Trail
                  hire={hire}
                  tasks={hire.tasks}
                  selected={stop}
                  onPick={index => setStops(map => ({...map, [hireId]: index}))}
                />

                <div {...stylex.props(s.halves)}>
                  <section>
                    <h3 {...stylex.props(s.sectionTitle)}>
                      {stop === 0 ? 'On day 1' : \`By day \${STOPS[stop].day}\`}
                    </h3>
                    <ul {...stylex.props(s.tasks)}>
                      {tasks.map(task => {
                        const isLate = task.isLate === true && !task.isDone;
                        const key = \`\${hireId}-\${task.id}\`;
                        const whoFirst = task.who.split(' ')[0];
                        return (
                          <li key={task.id} {...stylex.props(s.task)}>
                            <CheckboxInput
                              label={task.what}
                              isLabelHidden
                              value={task.isDone}
                              onChange={isDone => setTask(task.id, isDone)}
                            />
                            <span>
                              <span {...stylex.props(s.taskName, task.isDone && s.taskDone)}>{task.what}</span>
                              <span {...stylex.props(s.sub)}>
                                {task.who}
                                {!task.isDone && ', '}
                                {!task.isDone && (
                                  <span {...stylex.props(isLate && s.late)}>
                                    {isLate ? \`late since \${task.when.toLowerCase()}\` : task.when}
                                  </span>
                                )}
                              </span>
                            </span>
                            <span {...stylex.props(s.taskSide)}>
                              {isLate &&
                                (reminded.includes(key) ? (
                                  <span role="status" {...stylex.props(s.sent)}>
                                    <Icon icon={CheckIcon} size="xsm" color="inherit" />
                                    Reminded
                                  </span>
                                ) : (
                                  <Button label={\`Remind \${whoFirst}\`} size="sm" onClick={() => remind(key)} />
                                ))}
                              {!isPhone && <Avatar name={task.who} size={32} />}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    <form
                      onSubmit={event => {
                        event.preventDefault();
                        add();
                      }}
                      {...stylex.props(s.add)}>
                      <TextInput
                        label="Add a task"
                        isLabelHidden
                        width="100%"
                        placeholder={\`Add something for \${first}\`}
                        value={text}
                        onChange={setText}
                      />
                      <Button label="Add" type="submit" isDisabled={text.trim() === ''} />
                    </form>
                  </section>

                  <div {...stylex.props(s.side)}>
                    <section>
                      <h3 {...stylex.props(s.sectionTitle)}>{first}’s desk</h3>
                      <Desk gear={hire.gear} />
                      <ul {...stylex.props(s.gears)}>
                        {GEAR_IDS.map(id => {
                          const item = hire.gear[id];
                          return (
                            <li key={id} {...stylex.props(s.gear)}>
                              <span {...stylex.props(s.gearName)}>{GEAR_NAME[id]}</span>
                              <span {...stylex.props(s.sub, item.state === 'late' && s.late)}>{item.note}</span>
                              {item.state !== 'here' && (
                                <button
                                  type="button"
                                  aria-label={\`Mark as arrived, \${GEAR_NAME[id]}\`}
                                  onClick={() => arrive(id)}
                                  {...stylex.props(s.link)}>
                                  Mark as arrived
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </section>

                    <section>
                      <h3 {...stylex.props(s.sectionTitle)}>{first}’s buddy</h3>
                      <div {...stylex.props(s.buddyTop)}>
                        <Avatar name={hire.buddy.name} size={48} />
                        <div>
                          <span {...stylex.props(s.gearName)}>{hire.buddy.name}</span>
                          <span {...stylex.props(s.sub)}>{hire.buddy.about}</span>
                        </div>
                      </div>
                      <blockquote {...stylex.props(s.quote)}>
                        <svg viewBox="0 0 18 10" aria-hidden="true" {...stylex.props(s.quoteTail)}>
                          <path d="M0 10C5 9 7 5 8 0c2 5 5 9 10 10Z" fill="var(--on-hill)" />
                        </svg>
                        {hire.buddy.tip}
                      </blockquote>
                      {booked[hireId] ? (
                        <div role="status" {...stylex.props(s.booked)}>
                          Coffee with {buddyFirst} on {booked[hireId]}
                          <Button
                            label="Change"
                            size="sm"
                            variant="ghost"
                            onClick={() => setBooked(map => ({...map, [hireId]: undefined}))}
                          />
                        </div>
                      ) : (
                          <>
                          <span style={{marginBlockStart: 14}} {...stylex.props(s.sub)}>Book a first coffee</span>
                          <div role="group" aria-label={\`Book a first coffee with \${buddyFirst}\`} {...stylex.props(s.times)}>
                            {hire.buddy.times.map(time => (
                              <Button
                                key={time}
                                label={time}
                                size="sm"
                                aria-label={\`Book coffee, \${time}\`}
                                onClick={() => setBooked(map => ({...map, [hireId]: time}))}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </section>
                  </div>
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};