var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Grant Reporting Calendar: what five funders are owed, and when.
 *
 * Frame: LayoutHeader (mark, what's late, funder filter reset) | LayoutContent:
 * one row per grant with money used against time gone and its deadlines to
 * December, then the month with each report drawn from first draft to due day |
 * LayoutPanel end 368: the chosen report and its checklist.
 *
 * Sending a report needs every item checked. It marks the calendar bar and the
 * deadline as sent, and a claim adds its dollars to the grant's bar as money on
 * the way, all in one step.
 *
 * Responsive contract:
 * - >=1100px: calendar and report side by side.
 * - <1100px: a report opens as its own page, with Back.
 * - <720px: deadlines to December drop out and the month becomes a list.
 *
 * Container policy: rows and one calendar grid. No cards.
 *
 * Color policy: ink chrome; each funder owns one color everywhere. Red is only
 * for late, always with the words.
 *
 * Fixture policy: day numbers count from July 1, 2026; today is July 9.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, SendIcon} from 'lucide-react';

// ============= DAYS =============

const MONTHS = ['July', 'August', 'September', 'October', 'November', 'December'];
const STARTS = [0, 31, 62, 92, 123, 153, 184];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TODAY = 8;

/** Days since July 1; months are 7 to 12. June comes out negative. */
function on(month: number, day: number): number {
  return month === 6 ? day - 31 : STARTS[month - 7] + day - 1;
}

const weekday = (day: number) => (((day + 3) % 7) + 7) % 7;

function monthOf(day: number): number {
  return Math.max(0, STARTS.findIndex((start, i) => day >= start && day < STARTS[i + 1]));
}

function dateNumber(day: number): number {
  if (day < 0) return day + 31;
  if (day >= STARTS[6]) return day - STARTS[6] + 1;
  return day - STARTS[monthOf(day)] + 1;
}

function dateWords(day: number): string {
  return \`\${MONTHS[monthOf(day)].slice(0, 3)} \${dateNumber(day)}\`;
}

function gapWords(day: number): string {
  const gap = day - TODAY;
  if (gap === 0) return 'due today';
  if (gap === 1) return 'due tomorrow';
  if (gap < 0) return \`\${-gap} \${gap === -1 ? 'day' : 'days'} late\`;
  return gap < 60 ? \`\${gap} days left\` : \`\${Math.round(gap / 30)} months left\`;
}

// ============= GRANTS =============

type GrantId = 'ed' | 'arts' | 'bright' | 'city' | 'moreno';

interface Grant {
  id: GrantId;
  name: string;
  pays: string;
  total: number;
  used: number;
  /** Share of the grant period already gone. */
  gone: number;
  ends: string;
}

const GRANTS: Grant[] = [
  {id: 'ed', name: 'Dept. of Education', pays: 'After-school reading', total: 420000, used: 268400, gone: 0.77, ends: 'Sep 30'},
  {id: 'arts', name: 'State Arts Council', pays: 'Story theater', total: 60000, used: 34200, gone: 0.52, ends: 'Dec 31'},
  {id: 'bright', name: 'Brightwater Fund', pays: 'Reading coaches', total: 125000, used: 61900, gone: 0.51, ends: 'Jun 2027'},
  {id: 'city', name: 'City Youth Fund', pays: 'Summer bus rides', total: 85000, used: 3100, gone: 0.02, ends: 'Jun 2027'},
  {id: 'moreno', name: 'Moreno Family', pays: 'Books to keep', total: 40000, used: 21500, gone: 0.36, ends: 'Feb 2027'},
];

interface Item {
  label: string;
  who: string;
  isDone: boolean;
}

interface Report {
  id: string;
  grant: GrantId;
  title: string;
  start: number;
  due: number;
  /** Dollars a claim asks for. */
  claim?: number;
  about: string;
  items: Item[];
  sentOn: number | null;
}

function report(id: string, grant: GrantId, title: string, start: number, due: number, about: string, items: string[], claim?: number, sentOn: number | null = null): Report {
  return {
    id,
    grant,
    title,
    start,
    due,
    about,
    claim,
    sentOn,
    // "+Label | Who" is already done.
    items: items.map(word => {
      const [label, who] = word.replace(/^\\+/, '').split(' | ');
      return {label, who, isDone: word.startsWith('+') || sentOn !== null};
    }),
  };
}

const REPORTS: Report[] = [
  report('arts-mid', 'arts', 'Midyear report', on(6, 25), on(7, 6), 'How story theater is going, in two pages with numbers.', ['+Shows and audience counts | Dee', '+Three photos with permission slips | Lena', 'Budget so far, signed | Arjun']),
  report('ed-june', 'ed', 'June claim', on(7, 6), on(7, 10), 'Asks for June pay and supplies back.', ['+Timesheets for 9 staff | Dee', '+Receipts over $50 | Arjun', '+Signed cover sheet | Rosa'], 38912),
  report('ed-quarter', 'ed', 'Spring attendance', on(7, 8), on(7, 15), 'Who came, how often, and how their reading changed.', ['+Attendance from 6 schools | Dee', 'Reading scores, before and after | Marcus', 'Principal signatures | Rosa', 'Two student stories | Lena']),
  report('moreno-photo', 'moreno', 'Summer photos', on(7, 14), on(7, 17), 'A thank-you album the family shows their board.', ['Ten photos with permission slips | Lena', 'Captions | Lena']),
  report('city-plan', 'city', 'Bus route plan', on(7, 13), on(7, 24), 'Routes, stops and rider counts before the first payment.', ['Route map for 4 schools | Marcus', 'Insurance letter from the bus company | Rosa', 'Rider sign-ups | Dee']),
  report('bright-year', 'bright', 'Year one story', on(7, 20), on(7, 31), 'What the coaches changed this year, and what comes next.', ['Coach interviews | Lena', 'Year one budget | Arjun', 'Year two goals | Rosa', 'Board chair letter | Rosa']),
  report('ed-july', 'ed', 'July claim', on(8, 5), on(8, 10), 'Asks for July pay and supplies back.', ['Timesheets | Dee', 'Receipts over $50 | Arjun', 'Signed cover sheet | Rosa'], 41200),
  report('arts-claim', 'arts', 'Theater claim', on(8, 14), on(8, 21), 'Costumes, sets and guest actors from May to July.', ['Receipts | Arjun', 'Actor contracts | Dee'], 9850),
  report('bright-visit', 'bright', 'Site visit', on(8, 24), on(8, 27), 'Brightwater sits in on two coaching sessions.', ['Pick two schools | Marcus', 'Visitor badges | Dee']),
  report('ed-aug', 'ed', 'August claim', on(9, 7), on(9, 10), 'Asks for August pay and supplies back.', ['Timesheets | Dee', 'Receipts over $50 | Arjun', 'Signed cover sheet | Rosa'], 44600),
  report('moreno-books', 'moreno', 'Book count', on(9, 14), on(9, 18), 'How many books went home, by school.', ['Count from 6 schools | Dee', 'Photo of the book wall | Lena']),
  report('ed-close', 'ed', 'Final claim', on(10, 5), on(10, 15), 'Last chance to use this year’s money.', ['Timesheets | Dee', 'Receipts over $50 | Arjun', 'Equipment list | Marcus'], 26888),
  report('city-first', 'city', 'First rider report', on(10, 12), on(10, 20), 'Riders and miles for the first three months.', ['Rider counts | Marcus', 'Fuel receipts | Arjun'], 19400),
  report('ed-final', 'ed', 'Yearly results', on(10, 19), on(10, 30), 'The full year: attendance, scores and spending.', ['Full-year scores | Marcus', 'Spending summary | Arjun', 'Superintendent letter | Rosa']),
  report('bright-half', 'bright', 'Coach update', on(11, 9), on(11, 13), 'Half a page on how coaches are doing.', ['Coach survey | Lena']),
  report('moreno-letter', 'moreno', 'Holiday letter', on(11, 30), on(12, 4), 'Drawings and thank-you notes from students.', ['Student drawings | Lena', 'Card design | Lena']),
  report('arts-final', 'arts', 'Final report', on(12, 7), on(12, 18), 'The whole season, with audience counts and budget.', ['Season numbers | Dee', 'Final budget | Arjun', 'Video of the winter show | Lena']),
];

const grantOf = (id: GrantId) => GRANTS.find(grant => grant.id === id)!;
const dollars = (value: number) => \`$\${value.toLocaleString('en-US')}\`;
const thousands = (value: number) => \`$\${Math.round(value / 1000)}k\`;

const isLate = (one: Report) => one.sentOn === null && one.due < TODAY;

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#22262B, #F1F3F5)',
  '--color-text-accent': 'light-dark(#22262B, #F1F3F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #15181B)',
  '--color-background-body': 'light-dark(#FFFFFF, #131517)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131517)',
  '--color-text-secondary': 'light-dark(#5A626B, #A5ADB6)',
  '--grant-off': 'light-dark(#F6F7F8, #191C1F)',
  '--grant-track': 'light-dark(#E9ECEF, #2A2F34)',
  '--grant-late': 'light-dark(#B3261E, #FF9A90)',
  '--ed': 'light-dark(#1F5FBF, #84B4FF)',
  '--ed-wash': 'light-dark(#E3EDFB, #1B2C47)',
  '--arts': 'light-dark(#8A2D8F, #E29BE6)',
  '--arts-wash': 'light-dark(#F7E7F8, #3A1F3C)',
  '--bright': 'light-dark(#19704A, #6FD3A3)',
  '--bright-wash': 'light-dark(#E0F3EA, #17332A)',
  '--city': 'light-dark(#96540A, #F5B65F)',
  '--city-wash': 'light-dark(#FCEEDB, #3A2A14)',
  '--moreno': 'light-dark(#B3345C, #FF9DBB)',
  '--moreno-wash': 'light-dark(#FCE7EE, #40202C)',
} as CSSProperties;

const STACKED = '@media (max-width: 1099px)';
const NARROW = '@media (max-width: 719px)';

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
  key: {display: 'flex', alignItems: 'center', gap: 6, paddingBlockStart: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', gridColumn: 2},
  late: {color: 'var(--grant-late)'},
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%'},

  // ---- grants ----
  grants: {paddingInline: {default: 24, [NARROW]: 16}, paddingBlockStart: 6, paddingBlockEnd: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  line: {display: 'grid', gridTemplateColumns: {default: '184px 208px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr) 150px'}, columnGap: {default: 20, [NARROW]: 12}, alignItems: 'center'},
  months: {position: 'relative', display: {default: 'grid', [NARROW]: 'none'}, gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', height: 34, alignItems: 'end'},
  month: {
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderStartStartRadius: 8,
    borderStartEndRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  monthOn: {backgroundColor: {default: 'var(--grant-off)', ':hover': 'var(--grant-off)'}, color: 'var(--color-text-primary)', fontWeight: 600},
  grant: {
    display: 'grid',
    gridTemplateColumns: '12px minmax(0, 1fr)',
    columnGap: 8,
    alignItems: 'baseline',
    marginInlineStart: -8,
    paddingInline: 8,
    paddingBlock: 4,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  grantOn: {backgroundColor: {default: 'var(--grant-track)', ':hover': 'var(--grant-track)'}},
  dim: {opacity: 0.35},
  dot: {width: 11, height: 11, borderRadius: 3},
  fill: (color: string) => ({backgroundColor: color}),
  grantName: {display: 'block', fontSize: 14, lineHeight: '19px', fontWeight: 600, whiteSpace: 'nowrap'},
  grantPays: {display: 'block', fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  gauge: {display: 'block', width: '100%', height: 14, overflow: 'visible'},
  gaugeWords: {display: 'flex', justifyContent: 'space-between', fontSize: 13, lineHeight: '17px', whiteSpace: 'nowrap'},
  gaugeEnd: {display: {default: 'inline', [NARROW]: 'none'}, color: 'var(--color-text-secondary)'},
  lane: {position: 'relative', display: {default: 'block', [NARROW]: 'none'}, height: 46},
  laneLine: {position: 'absolute', insetInline: 0, insetBlockStart: 22.5, height: 1, backgroundColor: 'var(--color-border)'},
  laneMonth: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--grant-off)'},
  laneNow: {position: 'absolute', insetBlock: 0, width: 1.5, backgroundColor: 'var(--color-text-primary)'},
  laneAt: (left: string) => ({insetInlineStart: left}),
  laneWide: (width: string) => ({width}),
  stop: {
    position: 'absolute',
    insetBlockStart: 9,
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    marginInlineStart: -14,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },

  // ---- calendar ----
  calHead: {display: 'flex', alignItems: 'center', gap: 4, paddingInline: {default: 24, [NARROW]: 16}, paddingBlockStart: 12, paddingBlockEnd: 6},
  calTitle: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em', marginInlineEnd: 8},
  cal: {display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0, paddingInline: 24, paddingBlockEnd: 16},
  names: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', paddingBlockEnd: 6},
  nameCell: {paddingInlineStart: 8},
  week: {position: 'relative', flexGrow: 1, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  weekTall: (height: number) => ({minHeight: height}),
  days: {position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))'},
  day: {paddingInlineStart: 8, paddingBlockStart: 5, fontSize: 13, lineHeight: '20px', borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  dayFirst: {borderInlineStartWidth: 0},
  dayOff: {backgroundColor: 'var(--grant-off)'},
  dayOut: {color: 'var(--color-text-disabled)'},
  dayToday: {display: 'inline-block', minWidth: 20, marginInlineStart: -5, paddingInline: 5, boxSizing: 'border-box', borderRadius: 10, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontWeight: 700, textAlign: 'center'},
  bars: {position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gridAutoRows: 26, rowGap: 3, paddingBlockStart: 30, paddingBlockEnd: 6, pointerEvents: 'none'},
  bar: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
    height: 26,
    marginInline: 3,
    paddingInlineStart: 8,
    paddingInlineEnd: 3,
    paddingBlock: 0,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 7,
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    boxShadow: {default: 'none', ':hover': 'var(--shadow-med)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  barAt: (column: string, row: number) => ({gridColumn: column, gridRow: row}),
  barColor: (color: string, wash: string) => ({color, backgroundColor: wash}),
  barFrom: {borderStartStartRadius: 0, borderEndStartRadius: 0, marginInlineStart: 0},
  barOnward: {borderStartEndRadius: 0, borderEndEndRadius: 0, marginInlineEnd: 0},
  barOn: {boxShadow: {default: 'inset 0 0 0 2px currentColor', ':hover': 'inset 0 0 0 2px currentColor'}},
  barSent: {opacity: 0.62},
  barTitle: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  // ---- list on phones ----
  agenda: {margin: 0, padding: 0, paddingInline: 8, paddingBlockEnd: 24, listStyle: 'none'},
  agendaRow: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    paddingInline: 8,
    paddingBlock: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  none: {paddingInline: 8, paddingBlock: 10},
  agendaDay: {display: 'grid', justifyItems: 'center', paddingBlock: 5, borderRadius: 10, fontSize: 13, lineHeight: '16px', fontWeight: 500},
  agendaNumber: {fontSize: 18, lineHeight: '21px', fontWeight: 700},
  strong: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},

  // ---- report ----
  side: {display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box'},
  sideBody: {flexGrow: 1, width: '100%', maxWidth: 640, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [NARROW]: 16}, paddingBlock: 20},
  back: {marginBlockStart: -8, marginBlockEnd: 8, marginInlineStart: -8},
  funder: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  sideTitle: {marginBlockStart: 6, fontSize: 24, lineHeight: '30px', letterSpacing: '-0.02em'},
  due: {display: 'block', marginBlockStart: 2, fontSize: 15, lineHeight: '22px'},
  about: {margin: 0, marginBlockStart: 12, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  claim: {marginBlockStart: 18},
  claimBig: {display: 'block', fontSize: 28, lineHeight: '34px', fontWeight: 700, letterSpacing: '-0.02em'},
  sectionTitle: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBlockStart: 24, marginBlockEnd: 2},
  h3: {fontSize: 16, lineHeight: '22px'},
  items: {margin: 0, padding: 0, listStyle: 'none'},
  item: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 48, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  itemFirst: {borderTopWidth: 0},
  foot: {position: 'sticky', insetBlockEnd: 0, paddingInline: {default: 24, [NARROW]: 16}, paddingBlock: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  footInner: {maxWidth: {default: 'none', [STACKED]: 592}, marginInline: 'auto'},
  sent: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px', fontWeight: 600},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <rect x="6" y="7" width="11" height="3.600" rx="1.800" fill="light-dark(#84B4FF, #1F5FBF)" />
      <rect x="9" y="12.200" width="13" height="3.600" rx="1.800" fill="light-dark(#6FD3A3, #19704A)" />
      <rect x="6" y="17.400" width="8" height="3.600" rx="1.800" fill="light-dark(#F5B65F, #96540A)" />
    </svg>
  );
}

/** Money used, money on the way, and a tick for how much time is gone. */
function Gauge({grant, asked}: {grant: Grant; asked: number}) {
  const used = (grant.used / grant.total) * 200;
  const coming = (asked / grant.total) * 200;
  const tick = grant.gone * 200;
  return (
    <span>
      <span {...stylex.props(s.gaugeWords)}>
        <span>
          {thousands(grant.used + asked)} of {thousands(grant.total)}
        </span>
        <span {...stylex.props(s.gaugeEnd)}>to {grant.ends}</span>
      </span>
      <svg viewBox="0 0 200 14" preserveAspectRatio="none" {...stylex.props(s.gauge)} role="img" aria-label={\`\${Math.round(((grant.used + asked) / grant.total) * 100)}% of the money used, \${Math.round(grant.gone * 100)}% of the time gone\`}>
        <defs>
          <pattern id={\`coming-\${grant.id}\`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0V5" stroke={\`var(--\${grant.id})\`} strokeWidth="2.600" />
          </pattern>
        </defs>
        <rect y="4" width="200" height="7" rx="3.500" fill="var(--grant-track)" />
        <rect y="4" width={Math.max(used, 4)} height="7" rx="3.500" fill={\`var(--\${grant.id})\`} />
        {coming > 0 && <rect x={used} y="4" width={coming} height="7" fill={\`url(#coming-\${grant.id})\`} />}
        <rect x={tick - 2} y="0.500" width="4" height="14" fill="var(--color-background-body)" />
        <rect x={tick - 1} y="0.500" width="2" height="14" fill="var(--color-text-primary)" />
      </svg>
    </span>
  );
}

/** A flag for a deadline: open, sent with a check, or late with a mark. */
function Flag({one, size, isOn}: {one: Report; size: number; isOn?: boolean}) {
  const color = isLate(one) ? 'var(--grant-late)' : \`var(--\${one.grant})\`;
  const isSent = one.sentOn !== null;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" style={{flexShrink: 0}}>
      {isOn && <circle cx="10" cy="10" r="9" fill="none" stroke={color} strokeWidth="1.600" />}
      <circle cx="10" cy="10" r={isOn ? 5.6 : 6.5} fill={isSent || isLate(one) ? color : 'var(--color-background-body)'} stroke={color} strokeWidth="2" />
      {isSent && <path d="M7.300 10.200l1.900 1.900 3.500-3.900" fill="none" stroke="var(--color-background-body)" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />}
      {isLate(one) && <path d="M10 7v3.300M10 12.700v.100" stroke="var(--color-background-body)" strokeWidth="1.800" strokeLinecap="round" />}
    </svg>
  );
}

const across = (day: number) => \`\${(day / STARTS[6]) * 100}%\`;

interface GrantRowsProps {
  reports: Report[];
  month: number;
  selectedId: string;
  only: GrantId | null;
  onOnly: (id: GrantId | null) => void;
  onMonth: (month: number) => void;
  onSelect: (id: string) => void;
}

function GrantRows({reports, month, selectedId, only, onOnly, onMonth, onSelect}: GrantRowsProps) {
  return (
    <section {...stylex.props(s.grants)} aria-label="Grants">
      <div {...stylex.props(s.line)}>
        <span {...stylex.props(s.key)}>
          <svg width="8" height="12" viewBox="0 0 8 12" aria-hidden="true">
            <path d="M4 0v12" stroke="var(--color-text-primary)" strokeWidth="2" />
          </svg>
          time gone
        </span>
        <div {...stylex.props(s.months)}>
          {MONTHS.map((name, i) => (
            <button key={name} type="button" aria-label={name} aria-pressed={i === month} onClick={() => onMonth(i)} {...stylex.props(s.month, i === month && s.monthOn)}>
              {name.slice(0, 3)}
            </button>
          ))}
        </div>
      </div>
      {GRANTS.map(grant => {
        const mine = reports.filter(one => one.grant === grant.id);
        const asked = mine.reduce((sum, one) => sum + (one.sentOn !== null && one.claim ? one.claim : 0), 0);
        const isOnly = only === grant.id;
        const isDim = only !== null && !isOnly;
        return (
          <div key={grant.id} {...stylex.props(s.line, isDim && s.dim)}>
            <button type="button" aria-pressed={isOnly} aria-label={\`Only \${grant.name}\`} onClick={() => onOnly(isOnly ? null : grant.id)} {...stylex.props(s.grant, isOnly && s.grantOn)}>
              <span {...stylex.props(s.dot, s.fill(\`var(--\${grant.id})\`))} />
              <span>
                <span {...stylex.props(s.grantName)}>{grant.name}</span>
                <span {...stylex.props(s.grantPays)}>{grant.pays}</span>
              </span>
            </button>
            <Gauge grant={grant} asked={asked} />
            <div {...stylex.props(s.lane)}>
              <span {...stylex.props(s.laneMonth, s.laneAt(across(STARTS[month])), s.laneWide(across(STARTS[month + 1] - STARTS[month])))} />
              <span {...stylex.props(s.laneLine)} />
              <span {...stylex.props(s.laneNow, s.laneAt(across(TODAY + 0.5)))} />
              {mine.map(one => (
                <button key={one.id} type="button" aria-label={\`\${one.title}, \${dateWords(one.due)}\`} aria-pressed={one.id === selectedId} onClick={() => onSelect(one.id)} {...stylex.props(s.stop, s.laneAt(across(one.due + 0.5)))}>
                  <Flag one={one} size={20} isOn={one.id === selectedId} />
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

interface CalendarProps {
  reports: Report[];
  month: number;
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Puts each report on the first free line of a week. */
function packWeek(reports: Report[], from: number): {one: Report; start: number; end: number; row: number}[] {
  const ends: number[] = [];
  return reports
    .filter(one => one.start <= from + 6 && one.due >= from)
    .sort((a, b) => a.start - b.start || b.due - a.due)
    .map(one => {
      const start = Math.max(one.start, from) - from;
      const end = Math.min(one.due, from + 6) - from;
      let row = ends.findIndex(last => last < start);
      if (row < 0) row = ends.length;
      ends[row] = end;
      return {one, start, end, row};
    });
}

function MonthGrid({reports, month, selectedId, onSelect}: CalendarProps) {
  const first = STARTS[month] - weekday(STARTS[month]);
  const count = Math.ceil((STARTS[month + 1] - first) / 7);
  return (
    <div {...stylex.props(s.cal)}>
      <div {...stylex.props(s.names)} aria-hidden="true">
        {WEEKDAYS.map(name => (
          <span key={name} {...stylex.props(s.nameCell)}>
            {name}
          </span>
        ))}
      </div>
      {Array.from({length: count}, (_, w) => {
        const from = first + w * 7;
        const placed = packWeek(reports, from);
        const rows = placed.reduce((most, bar) => Math.max(most, bar.row + 1), 0);
        return (
          <div key={from} {...stylex.props(s.week, s.weekTall(Math.max(78, 36 + rows * 29)))}>
            <div {...stylex.props(s.days)}>
              {WEEKDAYS.map((name, i) => {
                const day = from + i;
                const isOut = day < STARTS[month] || day >= STARTS[month + 1];
                return (
                  <span key={name} {...stylex.props(s.day, i === 0 && s.dayFirst, (i === 0 || i === 6) && s.dayOff, isOut && s.dayOut)}>
                    <span {...stylex.props(day === TODAY && s.dayToday)}>{dateNumber(day)}</span>
                  </span>
                );
              })}
            </div>
            <div {...stylex.props(s.bars)}>
              {placed.map(({one, start, end, row}) => {
                const isStart = one.start >= from;
                const isEnd = one.due <= from + 6;
                const color = isLate(one) ? 'var(--grant-late)' : \`var(--\${one.grant})\`;
                return (
                  <button
                    key={one.id}
                    type="button"
                    aria-pressed={one.id === selectedId}
                    aria-label={\`\${one.title} for \${grantOf(one.grant).name}, due \${dateWords(one.due)}\`}
                    onClick={() => onSelect(one.id)}
                    {...stylex.props(s.bar, s.barAt(\`\${start + 1} / \${end + 2}\`, row + 1), s.barColor(color, \`var(--\${one.grant}-wash)\`), !isStart && s.barFrom, !isEnd && s.barOnward, one.sentOn !== null && s.barSent, one.id === selectedId && s.barOn)}>
                    <span {...stylex.props(s.barTitle)}>{one.title}</span>
                    {isEnd && <Flag one={one} size={20} />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Agenda({reports, month, onSelect}: Omit<CalendarProps, 'selectedId'>) {
  const mine = reports.filter(one => one.due >= STARTS[month] && one.due < STARTS[month + 1]).sort((a, b) => a.due - b.due);
  return (
    <ul {...stylex.props(s.agenda)}>
      {mine.length === 0 && <li {...stylex.props(s.note, s.none)}>Nothing due.</li>}
      {mine.map(one => {
        const done = one.items.filter(item => item.isDone).length;
        return (
          <li key={one.id}>
            <button type="button" onClick={() => onSelect(one.id)} {...stylex.props(s.agendaRow)}>
              <span {...stylex.props(s.agendaDay, s.barColor(\`var(--\${one.grant})\`, \`var(--\${one.grant}-wash)\`))}>
                {WEEKDAYS[weekday(one.due)]}
                <span {...stylex.props(s.agendaNumber)}>{dateNumber(one.due)}</span>
              </span>
              <span>
                <span {...stylex.props(s.strong)}>{one.title}</span>
                <span {...stylex.props(s.note)}>{grantOf(one.grant).name}</span>
              </span>
              <span {...stylex.props(s.note, isLate(one) && s.late)}>{one.sentOn !== null ? 'Sent' : isLate(one) ? gapWords(one.due) : \`\${done} of \${one.items.length}\`}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface ReportViewProps {
  one: Report;
  onBack?: () => void;
  onItem: (index: number, isDone: boolean) => void;
  onSend: (sentOn: number | null) => void;
}

function ReportView({one, onBack, onItem, onSend}: ReportViewProps) {
  const grant = grantOf(one.grant);
  const left = one.items.filter(item => !item.isDone).length;
  const isSent = one.sentOn !== null;
  return (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideBody)}>
        {onBack && (
          <div {...stylex.props(s.back)}>
            <Button label="Calendar" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} />
          </div>
        )}
        <span {...stylex.props(s.funder)}>
          <span {...stylex.props(s.dot, s.fill(\`var(--\${grant.id})\`))} />
          {grant.name}
        </span>
        <Heading level={2} xstyle={s.sideTitle}>
          {one.title}
        </Heading>
        <span {...stylex.props(s.due, isLate(one) && s.late)}>
          {LONG_DAYS[weekday(one.due)]}, {dateWords(one.due)}
          {isSent ? '' : \`, \${gapWords(one.due)}\`}
        </span>
        <p {...stylex.props(s.about)}>{one.about}</p>
        {one.claim && (
          <div {...stylex.props(s.claim)}>
            <span {...stylex.props(s.claimBig)}>{dollars(one.claim)}</span>
            <span {...stylex.props(s.note)}>{isSent ? 'on its way back to us' : \`brings the grant to \${Math.round(((grant.used + one.claim) / grant.total) * 100)}% used\`}</span>
          </div>
        )}
        <div {...stylex.props(s.sectionTitle)}>
          <Heading level={3} xstyle={s.h3}>
            What to include
          </Heading>
          <span {...stylex.props(s.note)} aria-live="polite">
            {left === 0 ? 'All ready' : \`\${left} to go\`}
          </span>
        </div>
        <ul {...stylex.props(s.items)}>
          {one.items.map((item, i) => (
            <li key={item.label} {...stylex.props(s.item, i === 0 && s.itemFirst)}>
              <CheckboxInput label={item.label} value={item.isDone} isDisabled={isSent} onChange={isDone => onItem(i, isDone)} />
              <span {...stylex.props(s.note)}>{item.who}</span>
            </li>
          ))}
        </ul>
      </div>
      <div {...stylex.props(s.foot)}>
        <div {...stylex.props(s.footInner)}>
          {isSent ? (
            <div {...stylex.props(s.sent)}>
              Sent {dateWords(one.sentOn!)}
              <Button label="Take back" variant="secondary" onClick={() => onSend(null)} />
            </div>
          ) : (
            <Button label={left > 0 ? \`\${left} \${left === 1 ? 'thing' : 'things'} missing\` : 'Send to funder'} variant="primary" size="lg" width="100%" isDisabled={left > 0} icon={left > 0 ? undefined : <Icon icon={SendIcon} size="sm" />} onClick={() => onSend(TODAY)} />
          )}
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function GrantReportingCalendar() {
  const isWide = !useMediaQuery(STACKED.replace('@media ', ''));
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const [reports, setReports] = useState(REPORTS);
  const [selectedId, setSelectedId] = useState('ed-june');
  const [month, setMonth] = useState(0);
  const [only, setOnly] = useState<GrantId | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const one = reports.find(two => two.id === selectedId)!;
  const shown = only ? reports.filter(two => two.grant === only) : reports;
  const late = reports.filter(isLate).length;
  const soon = reports.filter(two => two.sentOn === null && two.due >= TODAY && two.due <= TODAY + 7).length;

  const edit = (patch: (two: Report) => Partial<Report>) => setReports(list => list.map(two => (two.id === selectedId ? {...two, ...patch(two)} : two)));
  const select = (id: string) => {
    setSelectedId(id);
    setIsOpen(true);
    const {start, due} = reports.find(two => two.id === id)!;
    const isShown = start < STARTS[month + 1] && due >= STARTS[month];
    if (!isShown) setMonth(monthOf(due));
  };

  const view = (
    <ReportView
      key={selectedId}
      one={one}
      onBack={isWide ? undefined : () => setIsOpen(false)}
      onItem={(index, isDone) => edit(two => ({items: two.items.map((item, i) => (i === index ? {...item, isDone} : item))}))}
      onSend={sentOn => edit(() => ({sentOn}))}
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
                  Grant reports
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {late > 0 && <span {...stylex.props(s.late)}>{late} late, </span>}
                  {soon} due in the next week
                </span>
              </div>
              {only && <Button label="Show every grant" variant="secondary" onClick={() => setOnly(null)} children={isNarrow ? 'Show all' : 'Show every grant'} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Calendar">
            {!isWide && isOpen ? (
              view
            ) : (
              <div {...stylex.props(s.center)}>
                <GrantRows reports={reports} month={month} selectedId={selectedId} only={only} onOnly={setOnly} onMonth={setMonth} onSelect={select} />
                <div {...stylex.props(s.calHead)}>
                  <Heading level={2} xstyle={s.calTitle}>
                    {MONTHS[month]}
                  </Heading>
                  <IconButton label="Month before" variant="ghost" size="sm" icon={<Icon icon={ChevronLeftIcon} size="sm" />} isDisabled={month === 0} onClick={() => setMonth(month - 1)} />
                  <IconButton label="Month after" variant="ghost" size="sm" icon={<Icon icon={ChevronRightIcon} size="sm" />} isDisabled={month === 5} onClick={() => setMonth(month + 1)} />
                </div>
                {isNarrow ? <Agenda reports={shown} month={month} onSelect={select} /> : <MonthGrid reports={shown} month={month} selectedId={selectedId} onSelect={select} />}
              </div>
            )}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={368} padding={0} label="Report">
              {view}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};