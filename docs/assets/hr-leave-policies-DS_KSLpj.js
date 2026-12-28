var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Leave Policy Designer — change how time off works and see what it does to
 * real balances before anyone else does. Shown for Kestrel Labs.
 *
 * Frame: LayoutHeader (mark, published state) | LayoutPanel start 264: the
 * four policies | LayoutContent: days by tenure, a simulated balance across
 * fifteen months, four rules, and a pinned bar with unpublished changes |
 * LayoutPanel end 336: the Design team’s balances on January 1, before and
 * after.
 *
 * Every number comes from one simulation. Changing a rule redraws the curve,
 * recounts lost days, and moves each teammate’s bar. Months under the curve
 * are buttons that take time off.
 *
 * Responsive contract:
 * - >=1200px: policies, designer, and team together.
 * - 760 to 1199px: the team moves below the rules.
 * - <760px: the policies become a selector and tenure steps stack two by two.
 *
 * Container policy: rows and one column. No cards. The curve sits on the page.
 *
 * Fixture policy: a fixed 2026 calendar and nine teammates. No clocks or
 * randomness.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {ArrowRightIcon, CheckIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= POLICIES =============

type PolicyId = 'vacation' | 'sick' | 'parental' | 'sabbatical';
type Arrival = 'monthly' | 'upfront';

interface Rules {
  /** Days a year for each tenure band. */
  bands: [number, number, number, number];
  arrival: Arrival;
  cap: number;
  rollOver: number;
  borrow: number;
}
interface Policy {
  name: string;
  summary: string;
  /** Days in one tap on a month. */
  chunk: number;
  chunkWord: string;
  step: number;
  opening: number;
  away: number[];
  rules: Rules;
}

const BANDS = ['First year', '1 to 4 years', '5 to 8 years', '9 years or more'];
const POLICY_IDS: PolicyId[] = ['vacation', 'sick', 'parental', 'sabbatical'];
const POLICIES: Record<PolicyId, Policy> = {
  vacation: {
    name: 'Vacation',
    summary: 'Rest, travel, and anything else',
    chunk: 5,
    chunkWord: 'a week',
    step: 1,
    opening: 4,
    away: [3, 7],
    rules: {bands: [15, 18, 22, 25], arrival: 'monthly', cap: 25, rollOver: 10, borrow: 0},
  },
  sick: {
    name: 'Sick leave',
    summary: 'Illness, appointments, and care',
    chunk: 1,
    chunkWord: 'a day',
    step: 1,
    opening: 0,
    away: [1, 2, 10],
    rules: {bands: [10, 10, 10, 10], arrival: 'upfront', cap: 15, rollOver: 5, borrow: 2},
  },
  parental: {
    name: 'Parental leave',
    summary: 'Birth, adoption, and foster care',
    chunk: 20,
    chunkWord: 'four weeks',
    step: 5,
    opening: 0,
    away: [4, 5, 9],
    rules: {bands: [60, 80, 80, 80], arrival: 'upfront', cap: 80, rollOver: 0, borrow: 0},
  },
  sabbatical: {
    name: 'Sabbatical',
    summary: 'A long break after five years',
    chunk: 10,
    chunkWord: 'two weeks',
    step: 5,
    opening: 0,
    away: [6, 7],
    rules: {bands: [0, 0, 30, 40], arrival: 'upfront', cap: 40, rollOver: 0, borrow: 0},
  },
};

// ============= SIMULATION =============

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
const SPAN = MONTHS.length;

interface Point {
  at: number;
  days: number;
}
interface Year {
  points: Point[];
  /** Months where someone asked for time they did not have. */
  refused: number[];
  /** Days that never arrived because the balance was full. */
  missed: number;
  /** Days that disappeared on December 31. */
  lost: number;
  before: number;
  kept: number;
  /** The balance on January 1, with any new days that arrive that morning. */
  start: number;
  top: number;
}

function simulate(rules: Rules, band: number, away: number[], chunk: number, opening: number): Year {
  const yearly = rules.bands[band];
  let balance = Math.min(opening, rules.cap);
  const points: Point[] = [{at: 0, days: balance}];
  const refused: number[] = [];
  let missed = 0;
  let lost = 0;
  let before = 0;
  let kept = 0;
  let start = 0;
  let top = balance;
  const add = (days: number) => {
    const room = Math.max(0, rules.cap - balance);
    missed += Math.max(0, days - room);
    balance += Math.min(days, room);
    top = Math.max(top, balance);
  };
  for (let month = 0; month < SPAN; month++) {
    if (rules.arrival === 'upfront' && month % 12 === 0) {
      add(yearly);
      points.push({at: month, days: balance});
    }
    if (month === 12) start = balance;
    if (rules.arrival === 'monthly') add(yearly / 12);
    points.push({at: month + 0.55, days: balance});
    if (away.includes(month)) {
      if (balance - chunk < -rules.borrow - 0.001) refused.push(month);
      else balance -= chunk;
      points.push({at: month + 0.55, days: balance});
    }
    points.push({at: month + 1, days: balance});
    if (month === 11) {
      before = balance;
      kept = balance > 0 ? Math.min(balance, rules.rollOver) : balance;
      lost = Math.max(0, balance - kept);
      balance = kept;
      points.push({at: 12, days: balance});
    }
  }
  return {points, refused, missed, lost, before, kept, start, top};
}

const tidy = (days: number) => {
  const rounded = Math.round(days * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};
const inDays = (days: number) => \`\${tidy(days)} \${tidy(days) === '1' ? 'day' : 'days'}\`;

// ============= TEAM =============

interface Mate {
  name: string;
  band: number;
  opening: Partial<Record<PolicyId, number>>;
  away: Record<PolicyId, number[]>;
}
const TEAM: Mate[] = [
  {name: 'Mina Park', band: 2, opening: {vacation: 9}, away: {vacation: [5, 10], sick: [1], parental: [], sabbatical: []}},
  {name: 'Jonas Weber', band: 3, opening: {vacation: 6}, away: {vacation: [2, 4, 6, 8, 10, 11], sick: [0, 3, 8], parental: [], sabbatical: [5, 6]}},
  {name: 'Ava Lindqvist', band: 0, opening: {vacation: 0}, away: {vacation: [7, 10], sick: [], parental: [], sabbatical: []}},
  {name: 'Tomás Reyes', band: 1, opening: {vacation: 8}, away: {vacation: [1, 4, 7, 11], sick: [1, 2], parental: [], sabbatical: []}},
  {name: 'Noor Haddad', band: 1, opening: {vacation: 2}, away: {vacation: [3, 8, 11], sick: [2, 5, 9, 10], parental: [1, 2, 3], sabbatical: []}},
  {name: 'Sam Whitlock', band: 2, opening: {vacation: 5}, away: {vacation: [3, 6, 9, 11], sick: [4], parental: [], sabbatical: [7]}},
  {name: 'Ines Duarte', band: 1, opening: {vacation: 7}, away: {vacation: [5, 9], sick: [], parental: [], sabbatical: []}},
  {name: 'Leo Marsh', band: 0, opening: {vacation: 3}, away: {vacation: [6, 11], sick: [7], parental: [5, 6], sabbatical: []}},
  {name: 'Priya Raman', band: 1, opening: {vacation: 4}, away: {vacation: [1, 5, 8], sick: [0, 6], parental: [], sabbatical: []}},
];

// ============= CHANGES =============

function changesOf(from: Rules, to: Rules): string[] {
  const list: string[] = [];
  from.bands.forEach((days, band) => {
    if (days !== to.bands[band]) list.push(\`\${BANDS[band]}: \${days} to \${to.bands[band]} days\`);
  });
  if (from.arrival !== to.arrival)
    list.push(to.arrival === 'monthly' ? 'Days arrive each month' : 'Days arrive on January 1');
  if (from.cap !== to.cap) list.push(\`Limit: \${from.cap} to \${to.cap} days\`);
  if (from.rollOver !== to.rollOver) list.push(\`Roll over: \${from.rollOver} to \${to.rollOver} days\`);
  if (from.borrow !== to.borrow) list.push(\`Borrowing: \${from.borrow} to \${to.borrow} days\`);
  return list;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0D6470, #82D2DC)',
  '--color-text-accent': 'light-dark(#0D6470, #82D2DC)',
  '--color-icon-accent': 'light-dark(#0D6470, #82D2DC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04252A)',
  '--color-accent-muted': 'light-dark(rgba(13, 100, 112, 0.1), rgba(130, 210, 220, 0.15))',
  '--color-background-body': 'light-dark(#F4F5F2, #101413)',
  '--color-background-surface': 'light-dark(#FFFFFF, #181C1B)',
  '--color-background-card': 'light-dark(#FFFFFF, #181C1B)',
  '--color-text-secondary': 'light-dark(#59625F, #A4AEAB)',
  '--color-border': 'light-dark(#E2E5DF, #2D3331)',
  '--color-border-emphasized': 'light-dark(#C7CDC6, #49524F)',
  '--color-neutral': 'light-dark(rgba(25, 60, 50, 0.075), rgba(225, 245, 238, 0.11))',
  '--color-overlay-hover': 'light-dark(rgba(25, 60, 50, 0.05), rgba(255, 255, 255, 0.055))',
  '--color-track': 'light-dark(#D7DDD6, #3F4845)',
  '--lp-sea': 'light-dark(#BFE1E3, #1E4A50)',
  '--lp-sun': 'light-dark(#F5B63F, #F0B95A)',
  '--lp-lost': 'light-dark(#B23A1C, #FFA88F)',
  '--lp-lost-fill': 'light-dark(#E9836A, #C9644C)',
  '--lp-lost-wash': 'light-dark(#FBE7E1, #3D211A)',
  '--lp-ok': 'light-dark(#1D6B45, #86D7AC)',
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
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  lost: {color: 'var(--lp-lost)', fontWeight: 600},
  ok: {color: 'var(--lp-ok)', fontWeight: 600},

  // ---- policies ----
  policies: {listStyle: 'none', margin: 0, padding: 8, display: 'grid', gap: 2},
  policy: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  policyOn: {backgroundColor: 'var(--color-accent-muted)'},
  policyName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  scene: {display: 'block', width: 44, height: 44, borderRadius: 12},

  // ---- designer ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--color-background-surface)',
  },
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  column: {
    maxWidth: 800,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: {default: 28, [PHONE]: 16},
  },
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [PHONE]: 24},
    lineHeight: {default: '35px', [PHONE]: '31px'},
    fontWeight: 650,
    letterSpacing: '-0.018em',
  },
  lead: {
    margin: 0,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  section: {marginBlockStart: 30},
  sectionTitle: {margin: 0, fontSize: 18, lineHeight: '25px', fontWeight: 650},

  // ---- tenure steps ----
  steps: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    alignItems: 'end',
    columnGap: 8,
    rowGap: 14,
    marginBlockStart: 22,
  },
  stair: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-neutral)',
    transitionProperty: 'min-height, background-color',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  stairOn: {backgroundColor: 'var(--lp-sea)'},
  stairPick: {
    display: 'flex',
    alignItems: 'flex-start',
    width: '100%',
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    paddingInline: 14,
    paddingBlockStart: 12,
    paddingBlockEnd: 0,
    flexGrow: 1,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  stairLabel: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-primary)'},
  stairFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInlineStart: 14,
    paddingInlineEnd: 8,
    paddingBlockEnd: 8,
  },
  stairDays: {
    fontSize: 26,
    lineHeight: '32px',
    fontWeight: 650,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  dial: {display: 'inline-flex', alignItems: 'center', flexShrink: 0},
  dialButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: {default: 30, [PHONE]: 34},
    height: {default: 30, [PHONE]: 34},
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-neutral)'},
    },
    color: {default: 'var(--color-text-primary)', ':disabled': 'var(--color-text-disabled)'},
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  dialValue: {
    minWidth: 62,
    textAlign: 'center',
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },

  // ---- curve ----
  curve: {position: 'relative', marginBlockStart: 14},
  plot: {display: 'block', width: '100%', height: {default: 220, [PHONE]: 190}, overflow: 'visible'},
  area: {fill: 'var(--lp-sea)'},
  line: {
    fill: 'none',
    stroke: 'var(--color-accent)',
    strokeWidth: 2.5,
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  },
  capLine: {
    stroke: 'var(--color-text-secondary)',
    strokeWidth: 1.25,
    strokeDasharray: '5 5',
    vectorEffect: 'non-scaling-stroke',
  },
  zeroLine: {
    stroke: 'var(--color-border-emphasized)',
    strokeWidth: 1,
    vectorEffect: 'non-scaling-stroke',
  },
  lostBar: {fill: 'url(#lp-hatch)'},
  tag: {
    position: 'absolute',
    fontSize: 13,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  tagQuiet: {color: 'var(--color-text-secondary)'},
  months: {
    display: 'grid',
    gridTemplateColumns: \`repeat(\${15}, minmax(0, 1fr))\`,
    gap: {default: 4, [PHONE]: 2},
    marginBlockStart: 6,
  },
  month: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'var(--color-neutral)',
      ':hover': {default: 'var(--color-neutral)', [HOVER]: 'var(--color-track)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  monthAway: {
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontWeight: 600,
  },
  monthNo: {
    backgroundColor: 'var(--lp-lost-wash)',
    color: 'var(--lp-lost)',
    fontWeight: 600,
    boxShadow: 'inset 0 0 0 1.5px var(--lp-lost)',
  },
  story: {
    margin: 0,
    marginBlockStart: 12,
    fontSize: 15,
    lineHeight: '22px',
    textWrap: 'pretty',
    minHeight: {default: 0, [PHONE]: 66},
  },

  // ---- rules ----
  rule: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 20,
    rowGap: 8,
    paddingBlock: 14,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  ruleText: {flexGrow: 1, flexBasis: 240, minWidth: 0},
  ruleName: {display: 'block', fontSize: 15, lineHeight: '22px', fontWeight: 600},
  ruleSide: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 32},

  // ---- team ----
  team: {paddingInline: 20, paddingBlock: 20},
  teamInline: {marginBlockStart: 30},
  mates: {listStyle: 'none', margin: 0, marginBlockStart: 10, padding: 0},
  mate: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 9,
  },
  mateTop: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  mateDays: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 13,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  mateBar: {
    position: 'relative',
    display: 'flex',
    height: 8,
    marginBlockStart: 6,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'var(--color-neutral)',
  },
  mateKept: {
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  mateLost: {
    backgroundImage:
      'repeating-linear-gradient(115deg, var(--lp-lost-fill) 0 4px, transparent 4px 7px)',
    transitionProperty: 'width',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  mateGain: {backgroundColor: 'var(--lp-ok)'},

  // ---- bottom bar ----
  foot: {
    flexShrink: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  footInner: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    maxWidth: 800,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: 12,
  },
  footText: {flexGrow: 1, flexBasis: 220, fontSize: 14, lineHeight: '20px'},
  footActions: {display: 'flex', gap: 8, marginInlineStart: 'auto'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="32" height="32" rx="9.5" fill="var(--color-accent)" />
      <path d="M8 18a8 8 0 0 1 16 0Z" fill="var(--lp-sun)" />
      <path
        d="M5.500 21.500c2.600 0 2.600 1.800 5.250 1.800s2.600-1.800 5.250-1.800 2.600 1.800 5.250 1.800 2.600-1.800 5.250-1.800"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** One small scene for each kind of leave. */
function Scene({id}: {id: PolicyId}) {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" {...stylex.props(s.scene)}>
      {id === 'vacation' && (
        <>
          <rect width="44" height="44" fill="#BFE1E3" />
          <circle cx="29" cy="17" r="7" fill="#F5B63F" />
          <path d="M0 27c6 0 6 3 11 3s6-3 11-3 6 3 11 3 6-3 11-3v17H0Z" fill="#2E8C99" />
          <path d="M0 34c6 0 6 3 11 3s6-3 11-3 6 3 11 3 6-3 11-3v10H0Z" fill="#0D6470" />
        </>
      )}
      {id === 'sick' && (
        <>
          <rect width="44" height="44" fill="#F6DDD3" />
          <path d="M10 19h20v11a7 7 0 0 1-7 7h-6a7 7 0 0 1-7-7Z" fill="#B8523A" />
          <path d="M30 22h3a4 4 0 0 1 0 8h-3" fill="none" stroke="#B8523A" strokeWidth="2.6" />
          <path d="M16 14c-2-3 2-4 0-7M22 14c-2-3 2-4 0-7" fill="none" stroke="#D98A74" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {id === 'parental' && (
        <>
          <rect width="44" height="44" fill="#E9E0F3" />
          <path d="M9 21h26a13 13 0 0 1-26 0Z" fill="#7A5BA6" />
          <path d="M9 21a13 13 0 0 1 13-13v13Z" fill="#A98BD0" />
          <circle cx="15.500" cy="37.500" r="2.700" fill="#4B3570" />
          <circle cx="28.500" cy="37.500" r="2.700" fill="#4B3570" />
        </>
      )}
      {id === 'sabbatical' && (
        <>
          <rect width="44" height="44" fill="#F5E3BC" />
          <path d="M0 38 15 15l9 13 5-7 15 17v6H0Z" fill="#5E7A4B" />
          <path d="m15 15 5.500 8-4-1.500-3 2.500-2.500-3Z" fill="#FFFFFF" />
          <circle cx="33" cy="12" r="4.500" fill="#E08A3C" />
        </>
      )}
    </svg>
  );
}

function Dial({
  label,
  value,
  step,
  max,
  onChange,
  children,
}: {
  label: string;
  value: number;
  step: number;
  max: number;
  onChange: (value: number) => void;
  children?: ReactNode;
}) {
  return (
    <span role="group" aria-label={label} {...stylex.props(s.dial)}>
      <button
        type="button"
        aria-label={\`\${label}, fewer\`}
        disabled={value <= 0}
        onClick={() => onChange(Math.max(0, value - step))}
        {...stylex.props(s.dialButton)}>
        <Icon icon={MinusIcon} size="sm" color="inherit" />
      </button>
      {children}
      <button
        type="button"
        aria-label={\`\${label}, more\`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        {...stylex.props(s.dialButton)}>
        <Icon icon={PlusIcon} size="sm" color="inherit" />
      </button>
    </span>
  );
}

const W = 900;
const H = 220;

function Curve({rules, year}: {rules: Rules; year: Year}) {
  const floor = Math.min(0, ...year.points.map(point => point.days));
  const ceiling = Math.max(rules.cap, year.top, 1) * 1.16;
  const y = (days: number) => 14 + (1 - (days - floor) / (ceiling - floor)) * (H - 20);
  const x = (at: number) => (at / SPAN) * W;
  const path = year.points
    .map((point, index) => \`\${index === 0 ? 'M' : 'L'}\${x(point.at).toFixed(1)} \${y(point.days).toFixed(1)}\`)
    .join('');
  const share = (value: number) => \`\${(value / H) * 100}%\`;
  return (
    <div {...stylex.props(s.curve)}>
      <svg
        viewBox={\`0 0 \${W} \${H}\`}
        preserveAspectRatio="none"
        role="img"
        aria-label={\`Balance from January 2026 to March 2027. \${inDays(year.before)} left on December 31, \${inDays(year.kept)} kept.\`}
        {...stylex.props(s.plot)}>
        <defs>
          <pattern id="lp-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="4" height="7" fill="var(--lp-lost-fill)" />
          </pattern>
        </defs>
        <path d={\`\${path}L\${W} \${y(0)}L0 \${y(0)}Z\`} {...stylex.props(s.area)} />
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} {...stylex.props(s.zeroLine)} />
        <line x1="0" x2={W} y1={y(rules.cap)} y2={y(rules.cap)} {...stylex.props(s.capLine)} />
        {year.lost > 0 && (
          <rect
            x={x(12) - 11}
            width="11"
            y={y(year.before)}
            height={Math.max(0, y(year.kept) - y(year.before))}
            {...stylex.props(s.lostBar)}
          />
        )}
        <path d={path} {...stylex.props(s.line)} />
      </svg>
      <span
        style={{insetInlineStart: 0, insetBlockEnd: \`calc(\${share(H - y(rules.cap))} + 3px)\`}}
        {...stylex.props(s.tag, s.tagQuiet)}>
        Limit, {inDays(rules.cap)}
      </span>
      {year.lost > 0 && (
        <span
          style={{
            insetInlineStart: \`calc(\${(12 / SPAN) * 100}% + 8px)\`,
            insetBlockStart: \`calc(\${share(y(year.before))} - 2px)\`,
          }}
          {...stylex.props(s.tag, s.lost)}>
          {tidy(year.lost)} lost
        </span>
      )}
    </div>
  );
}

function Rule({name, detail, children}: {name: string; detail: string; children: ReactNode}) {
  return (
    <div {...stylex.props(s.rule)}>
      <div {...stylex.props(s.ruleText)}>
        <span {...stylex.props(s.ruleName)}>{name}</span>
        <span {...stylex.props(s.sub)}>{detail}</span>
      </div>
      <div {...stylex.props(s.ruleSide)}>{children}</div>
    </div>
  );
}

// ============= PAGE =============

type RuleBook = Record<PolicyId, Rules>;
const PUBLISHED = Object.fromEntries(POLICY_IDS.map(id => [id, POLICIES[id].rules])) as RuleBook;

export default function HrLeavePolicies() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const hasTeamPanel = useMediaQuery('(min-width: 1200px)');
  const [policyId, setPolicyId] = useState<PolicyId>('vacation');
  const [published, setPublished] = useState<RuleBook>(PUBLISHED);
  const [draft, setDraft] = useState<RuleBook>({
    ...PUBLISHED,
    vacation: {...PUBLISHED.vacation, rollOver: 5},
  });
  const [band, setBand] = useState(2);
  const [away, setAway] = useState<Record<PolicyId, number[]>>({
    vacation: POLICIES.vacation.away,
    sick: POLICIES.sick.away,
    parental: POLICIES.parental.away,
    sabbatical: POLICIES.sabbatical.away,
  });
  const [justPublished, setJustPublished] = useState(false);

  const policy = POLICIES[policyId];
  const rules = draft[policyId];
  const live = published[policyId];
  const months = away[policyId];
  const year = simulate(rules, band, months, policy.chunk, policy.opening);
  const changes = changesOf(live, rules);
  const waiting = POLICY_IDS.filter(id => changesOf(published[id], draft[id]).length > 0);
  const highest = Math.max(...rules.bands, 1);

  const change = (patch: Partial<Rules>) => {
    setJustPublished(false);
    setDraft(book => ({...book, [policyId]: {...book[policyId], ...patch}}));
  };
  const toggleMonth = (month: number) =>
    setAway(map => ({
      ...map,
      [policyId]: months.includes(month) ? months.filter(m => m !== month) : [...months, month],
    }));
  const pick = (id: PolicyId) => {
    setPolicyId(id);
    setJustPublished(false);
  };

  // Everyone on the team, under the published rules and under the draft.
  const team = TEAM.map(mate => {
    const run = (book: Rules) =>
      simulate(book, mate.band, mate.away[policyId], policy.chunk, mate.opening[policyId] ?? 0);
    const now = run(live).start;
    const next = run(rules).start;
    return {mate, now, next, gap: next - now};
  }).sort((a, b) => a.gap - b.gap || b.next - a.next || a.mate.name.localeCompare(b.mate.name));
  const moved = team.filter(row => Math.abs(row.gap) >= 0.25);
  const losing = moved.filter(row => row.gap < 0).length;
  const longest = Math.max(1, ...team.map(row => Math.max(row.now, row.next)));

  let story: ReactNode;
  if (rules.bands[band] === 0) {
    story = \`People in this group don’t get \${policy.name.toLowerCase()} days yet.\`;
  } else if (year.refused.length > 0) {
    story = (
      <>
        <span {...stylex.props(s.lost)}>
          There aren’t enough days for {year.refused.map(m => MONTHS[m]).join(' or ')}.
        </span>{' '}
        Pick a later month, or let people borrow ahead.
      </>
    );
  } else if (year.lost > 0.25) {
    story = (
      <>
        {inDays(year.before)} left on December 31, {inDays(year.kept)} kept.{' '}
        <span {...stylex.props(s.lost)}>{inDays(year.lost)} disappear.</span>
        {year.missed > 0.25 && \` \${inDays(year.missed)} never arrived because the balance was full.\`}
      </>
    );
  } else {
    story = (
      <>
        {year.before >= 0 ? \`\${inDays(year.before)} left on December 31, and all of it is kept.\` : \`\${inDays(-year.before)} borrowed from next year.\`}
        {year.missed > 0.25 && (
          <span {...stylex.props(s.lost)}> {inDays(year.missed)} never arrived because the balance was full.</span>
        )}
      </>
    );
  }

  const teamList = (
    <>
      <h2 {...stylex.props(s.sectionTitle)}>Design team on January 1</h2>
      <p {...stylex.props(s.lead)}>
        {moved.length === 0
          ? 'Nobody’s balance changes.'
          : losing === moved.length
            ? \`\${losing} of \${TEAM.length} people start the year with less.\`
            : losing === 0
              ? \`\${moved.length} of \${TEAM.length} people start the year with more.\`
              : \`\${losing} lose days and \${moved.length - losing} gain days.\`}
      </p>
      <ul {...stylex.props(s.mates)}>
        {team.map(({mate, now, next, gap}) => {
          const isMoved = Math.abs(gap) >= 0.25;
          return (
            <li key={mate.name} {...stylex.props(s.mate)}>
              <Avatar name={mate.name} size={32} />
              <div>
                <div {...stylex.props(s.mateTop)}>
                  {mate.name}
                  <span {...stylex.props(s.mateDays)}>
                    {isMoved && (
                      <>
                        {tidy(now)}
                        <Icon icon={ArrowRightIcon} size="xsm" color="inherit" />
                      </>
                    )}
                    <span {...stylex.props(isMoved && gap < 0 && s.lost, isMoved && gap > 0 && s.ok)}>
                      {inDays(next)}
                    </span>
                  </span>
                </div>
                <div aria-hidden="true" {...stylex.props(s.mateBar)}>
                  <span
                    style={{width: \`\${(Math.max(0, Math.min(now, next)) / longest) * 100}%\`}}
                    {...stylex.props(s.mateKept)}
                  />
                  <span
                    style={{width: \`\${(Math.abs(gap) / longest) * 100}%\`}}
                    {...stylex.props(gap < 0 ? s.mateLost : s.mateGain)}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Time off policies
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {waiting.length === 0
                    ? 'Everything is published'
                    : \`Not published yet: \${waiting.map(id => POLICIES[id].name.toLowerCase()).join(', ')}\`}
                </span>
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={264} padding={0} role="navigation" label="Policies">
              <ul {...stylex.props(s.policies)}>
                {POLICY_IDS.map(id => {
                  const low = Math.min(...draft[id].bands);
                  const high = Math.max(...draft[id].bands);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-current={id === policyId ? 'true' : undefined}
                        onClick={() => pick(id)}
                        {...stylex.props(s.policy, id === policyId && s.policyOn)}>
                        <Scene id={id} />
                        <span style={{minWidth: 0}}>
                          <span {...stylex.props(s.policyName)}>{POLICIES[id].name}</span>
                          <span {...stylex.props(s.sub)}>
                            {low === high ? \`\${high} days a year\` : \`\${low} to \${high} days a year\`}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </LayoutPanel>
          )
        }
        end={
          hasTeamPanel ? (
            <LayoutPanel hasDivider width={336} padding={0} role="complementary" label="Design team">
              <div {...stylex.props(s.team)}>{teamList}</div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={policy.name} isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.column)}>
                  {isPhone && (
                    <div style={{marginBlockEnd: 16}}>
                      <Selector
                        label="Policy"
                        isLabelHidden
                        width="100%"
                        value={policyId}
                        options={POLICY_IDS.map(id => ({value: id, label: POLICIES[id].name}))}
                        onChange={value => pick(value as PolicyId)}
                      />
                    </div>
                  )}
                  <h2 {...stylex.props(s.title)}>{policy.name}</h2>
                  <p {...stylex.props(s.lead)}>{policy.summary}. Days a year, by time at Kestrel Labs.</p>

                  <div {...stylex.props(s.steps)}>
                    {rules.bands.map((days, index) => {
                      const height = 84 + Math.round((days / highest) * 48);
                      return (
                        <div
                          key={BANDS[index]}
                          style={{minHeight: isPhone ? 92 : height}}
                          {...stylex.props(s.stair, index === band && s.stairOn)}>
                          <button
                            type="button"
                            aria-pressed={index === band}
                            onClick={() => setBand(index)}
                            {...stylex.props(s.stairPick)}>
                            <span {...stylex.props(s.stairLabel)}>{BANDS[index]}</span>
                          </button>
                          <div {...stylex.props(s.stairFoot)}>
                            <span {...stylex.props(s.stairDays)}>{days}</span>
                            <Dial
                              label={\`Days for \${BANDS[index].toLowerCase()}\`}
                              value={days}
                              step={policy.step}
                              max={policyId === 'parental' ? 130 : 60}
                              onChange={value => {
                                const bands = [...rules.bands] as Rules['bands'];
                                bands[index] = value;
                                setBand(index);
                                change({bands});
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <section {...stylex.props(s.section)}>
                    <h3 {...stylex.props(s.sectionTitle)}>
                      {band === 0 ? 'Someone in their first year' : \`Someone here \${BANDS[band].toLowerCase()}\`}
                    </h3>
                    <Curve rules={rules} year={year} />
                    <div role="group" aria-label="Months away" {...stylex.props(s.months)}>
                      {MONTHS.map((name, month) => {
                        const isAway = months.includes(month);
                        const isNo = year.refused.includes(month);
                        const full = \`\${name} \${month > 11 ? 2027 : 2026}\`;
                        return (
                          <button
                            key={full}
                            type="button"
                            aria-pressed={isAway}
                            aria-label={\`\${full}\${isNo ? ', not enough days' : isAway ? \`, \${policy.chunkWord} away\` : ''}\`}
                            onClick={() => toggleMonth(month)}
                            {...stylex.props(s.month, isAway && s.monthAway, isNo && s.monthNo)}>
                            {isPhone ? name[0] : name}
                          </button>
                        );
                      })}
                    </div>
                    <p aria-live="polite" {...stylex.props(s.story)}>
                      {story}{' '}
                      <span {...stylex.props(s.tagQuiet)}>Tap a month to take {policy.chunkWord} off.</span>
                    </p>
                  </section>

                  <section {...stylex.props(s.section)}>
                    <h3 style={{marginBlockEnd: 10}} {...stylex.props(s.sectionTitle)}>
                      Rules
                    </h3>
                    <Rule name="When days arrive" detail="Monthly keeps balances smaller">
                      <SegmentedControl
                        label="When days arrive"
                        value={rules.arrival}
                        onChange={value => change({arrival: value as Arrival})}>
                        <SegmentedControlItem value="monthly" label="Each month" />
                        <SegmentedControlItem value="upfront" label="All on Jan 1" />
                      </SegmentedControl>
                    </Rule>
                    <Rule name="Limit" detail="New days stop once someone holds this many">
                      <Dial label="Limit" value={rules.cap} step={policy.step} max={130} onChange={cap => change({cap})}>
                        <span {...stylex.props(s.dialValue)}>{inDays(rules.cap)}</span>
                      </Dial>
                    </Rule>
                    <Rule name="Roll over" detail="Unused days people keep after December 31">
                      {rules.rollOver > 0 && (
                        <Dial label="Roll over" value={rules.rollOver} step={policy.step} max={60} onChange={rollOver => change({rollOver})}>
                          <span {...stylex.props(s.dialValue)}>{inDays(rules.rollOver)}</span>
                        </Dial>
                      )}
                      <Switch
                        label="Let days roll over"
                        isLabelHidden
                        value={rules.rollOver > 0}
                        onChange={isOn => change({rollOver: isOn ? live.rollOver || policy.step * 5 : 0})}
                      />
                    </Rule>
                    <Rule name="Borrow ahead" detail="Take days before they arrive">
                      {rules.borrow > 0 && (
                        <Dial label="Borrow ahead" value={rules.borrow} step={policy.step} max={20} onChange={borrow => change({borrow})}>
                          <span {...stylex.props(s.dialValue)}>{inDays(rules.borrow)}</span>
                        </Dial>
                      )}
                      <Switch
                        label="Let people borrow days"
                        isLabelHidden
                        value={rules.borrow > 0}
                        onChange={isOn => change({borrow: isOn ? live.borrow || policy.step * 5 : 0})}
                      />
                    </Rule>
                  </section>
                  {!hasTeamPanel && <section {...stylex.props(s.teamInline)}>{teamList}</section>}
                </div>
              </div>
              {(changes.length > 0 || justPublished) && (
                <div {...stylex.props(s.foot)}>
                  <div {...stylex.props(s.footInner)}>
                    {changes.length > 0 ? (
                      <>
                        <span {...stylex.props(s.footText)}>
                          {changes.slice(0, 2).join('. ')}
                          {changes.length > 2 && \`, and \${changes.length - 2} more\`}
                        </span>
                        <span {...stylex.props(s.footActions)}>
                          <Button
                            label="Discard"
                            variant="ghost"
                            onClick={() => setDraft(book => ({...book, [policyId]: live}))}
                          />
                          <Button
                            label="Publish for 2027"
                            variant="primary"
                            onClick={() => {
                              setPublished(book => ({...book, [policyId]: rules}));
                              setJustPublished(true);
                            }}
                          />
                        </span>
                      </>
                    ) : (
                      <span role="status" style={{display: 'inline-flex', alignItems: 'center', gap: 8}} {...stylex.props(s.footText, s.ok)}>
                        <Icon icon={CheckIcon} size="sm" color="inherit" />
                        Published. It starts on January 1, and everyone gets a note.
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};