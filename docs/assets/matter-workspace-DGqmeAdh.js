var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Matter Workspace — the home page of one legal matter: what has to happen
 * before closing, whose move each document is, and what the work has cost.
 *
 * Frame: LayoutHeader (mark, matter, log time) | LayoutContent: the road to
 * closing as five bars on one calendar, then documents grouped by whose move it
 * is | LayoutPanel end 368: fees against the estimate, and hours by person.
 *
 * Moving a document forward fills its bar and changes its group. Choosing a bar
 * narrows the documents to that work. Logged time is priced at that person’s
 * rate and moves the fee line and its forecast.
 *
 * Responsive contract:
 * - >=1140px: work and money side by side.
 * - <1140px: fees and hours follow the documents in one column.
 * - <=680px: each bar sits under its own label, and document rows drop the
 *   holder column.
 *
 * Container policy: rows and one calendar on the page. No cards.
 *
 * Fixture policy: Wednesday, July 15, 2026. Whole dollars. No clocks or
 * randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ChevronDownIcon, ClockIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type PersonId = 'marlow' | 'voss' | 'khanna' | 'chen' | 'vega';
const PEOPLE: Record<PersonId, {name: string; role: string; rate: number; hours: number}> = {
  khanna: {name: 'Priya Khanna', role: 'Senior associate', rate: 690, hours: 42},
  chen: {name: 'Dana Chen', role: 'Associate', rate: 520, hours: 36},
  vega: {name: 'Ruth Vega', role: 'Paralegal', rate: 260, hours: 19},
  marlow: {name: 'Eleanor Marlow', role: 'Lead partner', rate: 1150, hours: 14},
  voss: {name: 'Julian Voss', role: 'Partner', rate: 980, hours: 11},
};
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

/** July dates. The calendar runs from Monday the 13th to Friday the 31st. */
const FIRST = 13;
const LAST = 31;
const TODAY = 15;
const SPAN = LAST - FIRST + 1;
const WEEKENDS = [18, 25];

type StreamId = 'board' | 'schedules' | 'purchase' | 'charter' | 'closing';
interface Stream {
  id: StreamId;
  name: string;
  owner: PersonId;
  from: number;
  due: number;
  goal: string;
  risk?: string;
}
const STREAMS: Stream[] = [
  {id: 'board', name: 'Board approval', owner: 'voss', from: 13, due: 17, goal: 'Board approves'},
  {
    id: 'schedules',
    name: 'Disclosure schedules',
    owner: 'chen',
    from: 13,
    due: 20,
    goal: 'Schedules final',
    risk: '8 of 11 sections are still with the client',
  },
  {
    id: 'purchase',
    name: 'Purchase agreement',
    owner: 'khanna',
    from: 13,
    due: 24,
    goal: 'Both sides sign',
  },
  {
    id: 'charter',
    name: 'Charter filing',
    owner: 'voss',
    from: 20,
    due: 30,
    goal: 'Filed in Delaware',
  },
  {id: 'closing', name: 'Closing', owner: 'marlow', from: 24, due: 31, goal: 'Money moves'},
];
const streamOf = (id: StreamId) => STREAMS.find(stream => stream.id === id) as Stream;

type Court = 'us' | 'them' | 'done';
interface Step {
  court: Court;
  /** Who holds it while it is at this step. */
  holder: PersonId | string;
  note: string;
  action?: string;
}
interface Doc {
  id: string;
  name: string;
  stream: StreamId;
  steps: Step[];
  at: number;
  latest: string;
}

const DOCS: Doc[] = [
  {
    id: 'spa',
    name: 'Stock purchase agreement, version 3',
    stream: 'purchase',
    at: 2,
    latest:
      'Meridian added a pay-to-play clause in section 2.3 and lowered the indemnity basket to 0.75% of the round. Everything else is wording.',
    steps: [
      {court: 'us', holder: 'khanna', note: 'Being drafted', action: 'Send to Meridian'},
      {court: 'them', holder: 'Meridian', note: 'Being read', action: 'Mark as returned'},
      {
        court: 'us',
        holder: 'khanna',
        note: '9 comments came back Tuesday',
        action: 'Send version 4',
      },
      {
        court: 'them',
        holder: 'Meridian',
        note: 'Final read before signing',
        action: 'Mark as signed',
      },
      {court: 'done', holder: 'Meridian', note: 'Signed'},
    ],
  },
  {
    id: 'schedules',
    name: 'Disclosure schedules',
    stream: 'schedules',
    at: 1,
    latest:
      'Corporate, employees, and leases are in. Contracts, IP, and litigation are the ones Meridian asked about.',
    steps: [
      {court: 'us', holder: 'chen', note: 'Request being drafted', action: 'Send to Kestrel'},
      {
        court: 'them',
        holder: 'Kestrel Labs',
        note: '3 of 11 sections in',
        action: 'Mark the rest in',
      },
      {court: 'us', holder: 'chen', note: 'All 11 sections in', action: 'Send to Meridian'},
      {court: 'them', holder: 'Meridian', note: 'Being read', action: 'Mark as final'},
      {court: 'done', holder: 'Meridian', note: 'Final'},
    ],
  },
  {
    id: 'opinion',
    name: 'Legal opinion',
    stream: 'closing',
    at: 0,
    latest: 'Starts from the opinion we gave for the Series B. Eleanor signs it for the firm.',
    steps: [
      {court: 'us', holder: 'marlow', note: 'Not started', action: 'Start draft'},
      {court: 'us', holder: 'marlow', note: 'Being drafted', action: 'Send to Meridian'},
      {court: 'them', holder: 'Meridian', note: 'Form being agreed', action: 'Mark as agreed'},
      {court: 'done', holder: 'marlow', note: 'Agreed'},
    ],
  },
  {
    id: 'consent',
    name: 'Board consent',
    stream: 'board',
    at: 1,
    latest:
      'Approves the financing, the new charter, and a larger option pool. Two directors have not signed.',
    steps: [
      {court: 'us', holder: 'voss', note: 'Being drafted', action: 'Send for signature'},
      {
        court: 'them',
        holder: 'Kestrel Labs',
        note: '3 of 5 directors signed',
        action: 'Mark as signed',
      },
      {court: 'done', holder: 'Kestrel Labs', note: 'Signed by all directors'},
    ],
  },
  {
    id: 'rights',
    name: 'Investor rights agreement, version 2',
    stream: 'purchase',
    at: 1,
    latest:
      'Registration rights now follow Meridian’s form. Information rights start at 25% of the Series C.',
    steps: [
      {court: 'us', holder: 'khanna', note: 'Being drafted', action: 'Send to Meridian'},
      {court: 'them', holder: 'Meridian', note: 'Sent Monday', action: 'Mark as signed'},
      {court: 'done', holder: 'Meridian', note: 'Signed'},
    ],
  },
  {
    id: 'charter',
    name: 'Restated charter',
    stream: 'charter',
    at: 1,
    latest:
      'Sent to Delaware early to catch problems with the form. A cleared draft can be filed the same day.',
    steps: [
      {court: 'us', holder: 'vega', note: 'Being drafted', action: 'Send to Delaware'},
      {court: 'them', holder: 'Delaware', note: 'In early review', action: 'Mark as cleared'},
      {court: 'us', holder: 'vega', note: 'Cleared, ready to file', action: 'Mark as filed'},
      {court: 'done', holder: 'Delaware', note: 'Filed'},
    ],
  },
  {
    id: 'terms',
    name: 'Term sheet',
    stream: 'purchase',
    at: 1,
    latest: '$85 million at $520 million before the money. One times preference, no participation.',
    steps: [
      {court: 'them', holder: 'Meridian', note: 'Out for signature', action: 'Mark as signed'},
      {court: 'done', holder: 'Meridian', note: 'Signed June 22'},
    ],
  },
];

const GROUPS: Array<{court: Court; title: string; empty: string}> = [
  {court: 'us', title: 'Our move', empty: 'Nothing is waiting on us'},
  {court: 'them', title: 'Their move', empty: 'Nothing is out with anyone'},
  {court: 'done', title: 'Done', empty: 'Nothing finished yet'},
];

/** Fees at the end of each week since June 1, in dollars. July is added live. */
const PAST: Array<{day: number; total: number}> = [
  {day: 0, total: 0},
  {day: 5, total: 17400},
  {day: 12, total: 40900},
  {day: 19, total: 66200},
  {day: 26, total: 98700},
  {day: 30, total: 131280},
];
const JUNE_FEES = 131280;
const ESTIMATE = 340000;
const DAYS_TOTAL = 61;

interface Entry {
  id: number;
  person: PersonId;
  hours: number;
  stream: StreamId;
}
const ENTRIES: Entry[] = [
  {id: 1, person: 'khanna', hours: 3.5, stream: 'purchase'},
  {id: 2, person: 'chen', hours: 2, stream: 'schedules'},
  {id: 3, person: 'vega', hours: 1.5, stream: 'charter'},
];

const money = (value: number) => \`$\${Math.round(value).toLocaleString('en-US')}\`;
const roundMoney = (value: number) =>
  \`$\${(Math.round(value / 1000) * 1000).toLocaleString('en-US')}\`;
const isPerson = (holder: string): holder is PersonId => holder in PEOPLE;
const holderName = (holder: string) => (isPerson(holder) ? PEOPLE[holder].name : holder);

function daysLeft(due: number): string {
  const days = due - TODAY;
  if (days === 0) return 'Today';
  return days === 1 ? '1 day' : \`\${days} days\`;
}
function weekday(date: number): string {
  return \`\${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][(date + 2) % 7]}, Jul \${date}\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 960px)';
const PHONE = '@media (max-width: 680px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-text-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-icon-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B1027)',
  '--color-accent-muted': 'light-dark(rgba(90, 42, 84, 0.09), rgba(221, 179, 214, 0.14))',
  '--color-background-body': 'light-dark(#F6F4F1, #131214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A191C)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A191C)',
  '--color-text-secondary': 'light-dark(#625C61, #ADA7AE)',
  '--color-border': 'light-dark(#E5E1DC, #343138)',
  '--color-border-emphasized': 'light-dark(#CFC9C2, #4C4851)',
  '--color-neutral': 'light-dark(rgba(66, 48, 34, 0.085), rgba(238, 228, 238, 0.13))',
  '--color-overlay-hover': 'light-dark(rgba(66, 48, 34, 0.05), rgba(255, 255, 255, 0.055))',
  '--color-overlay-pressed': 'light-dark(rgba(66, 48, 34, 0.1), rgba(255, 255, 255, 0.1))',
  '--color-track': 'light-dark(#DBD5CE, #48444D)',
  '--mw-bar': 'light-dark(#DCCBD9, #4A3547)',
  '--mw-weekend': 'light-dark(#F4F1ED, #211F24)',
  '--mw-risk': 'light-dark(#AE2A22, #FF9F95)',
  '--mw-risk-bar': 'light-dark(#F5CEC8, #5E2A26)',
  '--mw-risk-fill': 'light-dark(#C2453B, #E9796E)',
  '--mw-ok': 'light-dark(#22683F, #88D5A5)',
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
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 30, height: 30, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  main: {backgroundColor: 'var(--color-background-surface)', minHeight: '100%'},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 40,
    maxWidth: 1000,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingBlock: {default: 28, [PHONE]: 20},
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
  },
  h2: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 26, [PHONE]: 22},
    lineHeight: {default: '34px', [PHONE]: '28px'},
    fontWeight: 650,
    letterSpacing: '-0.015em',
  },
  lead: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  risk: {color: 'var(--mw-risk)', fontWeight: 600},

  // ---- calendar ----
  calendar: {position: 'relative', marginBlockStart: 'var(--spacing-5)'},
  gridRow: {
    display: 'grid',
    gridTemplateColumns: {default: '204px minmax(0, 1fr) 64px', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
  },
  dates: {
    position: 'relative',
    height: 24,
    gridColumn: {default: '2', [PHONE]: '1 / -1'},
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  date: {position: 'absolute', insetBlockStart: 0, whiteSpace: 'nowrap'},
  dateToday: {color: 'var(--color-text-accent)', fontWeight: 650},
  stream: {
    width: 'calc(100% + 16px)',
    marginInline: -8,
    paddingInline: 8,
    paddingBlock: {default: 0, [PHONE]: 5},
    minHeight: 46,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  streamOn: {backgroundColor: 'var(--color-accent-muted)'},
  streamFaded: {opacity: 0.45},
  streamName: {display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, minWidth: 0},
  track: {
    position: 'relative',
    height: {default: 46, [PHONE]: 26},
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    gridRow: {default: 'auto', [PHONE]: '2'},
  },
  weekend: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--mw-weekend)'},
  today: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--color-accent)',
    opacity: 0.55,
  },
  bar: {
    position: 'absolute',
    insetBlockStart: {default: 13, [PHONE]: 3},
    height: 20,
    borderRadius: 6,
    backgroundColor: 'var(--mw-bar)',
    overflow: 'hidden',
  },
  barRisk: {backgroundColor: 'var(--mw-risk-bar)'},
  fill: {
    display: 'block',
    height: '100%',
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  fillRisk: {backgroundColor: 'var(--mw-risk-fill)'},
  goal: {
    position: 'absolute',
    insetBlockStart: 14,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    paddingInline: 8,
    display: {default: 'block', [NARROW]: 'none'},
  },
  left: {textAlign: 'end', fontSize: 14, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  done: {display: 'inline-flex', color: 'var(--mw-ok)'},

  // ---- documents ----
  docsHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    minHeight: 34,
  },
  group: {marginBlockStart: 'var(--spacing-5)'},
  groupHead: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    margin: 0,
    paddingBlockEnd: 'var(--spacing-2)',
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 650,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  groupCount: {
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  plain: {listStyle: 'none', margin: 0, padding: 0},
  doc: {
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  docRow: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 168px 176px', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    minHeight: 60,
  },
  docOpen: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    paddingBlock: 8,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 'var(--radius-inner)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  chevron: {
    display: 'inline-flex',
    color: 'var(--color-text-secondary)',
    transform: 'rotate(-90deg)',
    transitionProperty: 'transform',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  chevronOpen: {transform: 'rotate(0deg)'},
  docName: {
    display: 'block',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
    textWrap: 'pretty',
  },
  docNote: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  holder: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    fontSize: 14,
    lineHeight: '20px',
  },
  holderText: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  outsideMark: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: 'var(--color-neutral)',
    fontSize: 12,
    fontWeight: 650,
  },
  docAct: {display: 'flex', justifyContent: 'flex-end'},
  docBody: {paddingInlineStart: 26, paddingBlockEnd: 18, maxWidth: 620},
  docText: {margin: 0, fontSize: 15, lineHeight: '23px', textWrap: 'pretty'},
  path: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 6,
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  pathStep: {display: 'inline-flex', alignItems: 'center', gap: 6},
  pathDot: {
    width: 9,
    height: 9,
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-full)',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  pathPast: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)'},
  pathNow: {color: 'var(--color-text-primary)', fontWeight: 600},
  pathLine: {
    width: 18,
    height: 1.5,
    marginInline: 8,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  docTools: {marginBlockStart: 'var(--spacing-2)', marginInlineStart: -10},

  // ---- money ----
  panel: {display: 'flex', flexDirection: 'column', gap: 36, padding: 'var(--spacing-5)'},
  panelInline: {padding: 0},
  h3: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 650},
  total: {
    margin: 0,
    marginBlockStart: 2,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 34,
    lineHeight: '42px',
    fontWeight: 650,
    letterSpacing: '-0.022em',
    fontVariantNumeric: 'tabular-nums',
  },
  small: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  chart: {position: 'relative', marginBlockStart: 'var(--spacing-4)'},
  chartSvg: {display: 'block', width: '100%', height: 148, overflow: 'visible'},
  area: {fill: 'var(--color-accent)', fillOpacity: 0.12},
  spend: {
    fill: 'none',
    stroke: 'var(--color-accent)',
    strokeWidth: 2.5,
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  },
  forecast: {
    fill: 'none',
    stroke: 'var(--color-accent)',
    strokeWidth: 2,
    strokeDasharray: '2 5',
    strokeLinecap: 'round',
    vectorEffect: 'non-scaling-stroke',
  },
  limit: {
    stroke: 'var(--color-text-secondary)',
    strokeWidth: 1,
    vectorEffect: 'non-scaling-stroke',
  },
  floor: {
    stroke: 'var(--color-border-emphasized)',
    strokeWidth: 1,
    vectorEffect: 'non-scaling-stroke',
  },
  chartDot: {
    position: 'absolute',
    width: 11,
    height: 11,
    boxSizing: 'border-box',
    marginInlineStart: -5.5,
    marginBlockStart: -5.5,
    borderRadius: 'var(--radius-full)',
    borderWidth: 2.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    backgroundColor: 'var(--color-background-body)',
  },
  chartLabel: {
    position: 'absolute',
    insetInlineStart: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  chartAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  person: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    paddingBlock: 9,
  },
  personName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  personHours: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  hoursBar: {
    gridColumn: '2 / -1',
    height: 5,
    marginBlockStart: 5,
    borderRadius: 3,
    backgroundColor: 'var(--color-track)',
    overflow: 'hidden',
  },
  hoursFill: {
    display: 'block',
    height: '100%',
    borderRadius: 3,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
  },
  rowHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBlockEnd: 'var(--spacing-1)',
  },
  entry: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    paddingBlock: 7,
    fontSize: 14,
    lineHeight: '20px',
  },
  entryWhat: {color: 'var(--color-text-secondary)'},

  // ---- form ----
  form: {display: 'grid', gap: 'var(--spacing-4)', padding: 'var(--spacing-4)'},
  formEnd: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 'var(--spacing-2)',
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="9" fill="var(--color-accent)" />
      <path
        d="M20.6 10.4A7.3 7.3 0 1 0 20.6 19.6"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="15.2" cy="15" r="2" fill="var(--color-on-accent)" />
    </svg>
  );
}

/** Left edge of a July date on the calendar, as a percentage. */
const dayAt = (date: number) => ((date - FIRST) / SPAN) * 100;

/** Share of the steps already behind the documents in one stream. */
function progressOf(stream: StreamId, docs: Doc[]): number {
  const own = docs.filter(doc => doc.stream === stream);
  if (own.length === 0) return 0;
  return own.reduce((sum, doc) => sum + doc.at / (doc.steps.length - 1), 0) / own.length;
}

interface CalendarProps {
  docs: Doc[];
  selected: StreamId | null;
  onSelect: (id: StreamId | null) => void;
}

function Calendar({docs, selected, onSelect}: CalendarProps) {
  return (
    <div {...stylex.props(s.calendar)}>
      <div {...stylex.props(s.gridRow)}>
        <div aria-hidden="true" {...stylex.props(s.dates)}>
          <span
            {...stylex.props(s.date, s.dateToday)}
            style={{insetInlineStart: \`\${dayAt(TODAY + 0.5)}%\`, transform: 'translateX(-50%)'}}>
            Today
          </span>
          {[20, 27].map(date => (
            <span
              key={date}
              {...stylex.props(s.date)}
              style={{insetInlineStart: \`\${dayAt(date)}%\`}}>
              Jul {date}
            </span>
          ))}
          <span {...stylex.props(s.date)} style={{insetInlineEnd: 0}}>
            Jul 31
          </span>
        </div>
      </div>
      {STREAMS.map(stream => {
        const progress = progressOf(stream.id, docs);
        const isDone = progress === 1;
        const isAtRisk = stream.risk !== undefined && progress < 0.5;
        const isOn = selected === stream.id;
        // The goal sits after the bar, or before it when the bar ends the month.
        const goesBefore = stream.due > 25;
        return (
          <button
            key={stream.id}
            type="button"
            aria-pressed={isOn}
            aria-label={\`\${stream.name}, due \${weekday(stream.due)}, \${Math.round(progress * 100)}% done\${isAtRisk ? ', at risk' : ''}. Show its documents\`}
            onClick={() => onSelect(isOn ? null : stream.id)}
            {...stylex.props(
              s.gridRow,
              s.stream,
              isOn && s.streamOn,
              selected !== null && !isOn && s.streamFaded,
            )}>
            <span {...stylex.props(s.streamName)}>
              <Avatar name={PEOPLE[stream.owner].name} size={24} />
              {stream.name}
            </span>
            <span {...stylex.props(s.track)}>
              {WEEKENDS.map(date => (
                <span
                  key={date}
                  {...stylex.props(s.weekend)}
                  style={{insetInlineStart: \`\${dayAt(date)}%\`, width: \`\${(2 / SPAN) * 100}%\`}}
                />
              ))}
              <span
                {...stylex.props(s.today)}
                style={{insetInlineStart: \`\${dayAt(TODAY + 0.5)}%\`}}
              />
              <span
                {...stylex.props(s.bar, isAtRisk && s.barRisk)}
                style={{
                  insetInlineStart: \`\${dayAt(stream.from)}%\`,
                  width: \`\${((stream.due - stream.from + 1) / SPAN) * 100}%\`,
                }}>
                <span
                  {...stylex.props(s.fill, isAtRisk && s.fillRisk)}
                  style={{width: \`\${progress * 100}%\`}}
                />
              </span>
              <span
                {...stylex.props(s.goal)}
                style={
                  goesBefore
                    ? {insetInlineEnd: \`\${100 - dayAt(stream.from)}%\`}
                    : {insetInlineStart: \`\${dayAt(stream.due + 1)}%\`}
                }>
                {stream.goal}
              </span>
            </span>
            <span {...stylex.props(s.left, isAtRisk && s.risk)}>
              {isDone ? (
                <span {...stylex.props(s.done)}>
                  <Icon icon={CheckIcon} size="sm" label="Done" />
                </span>
              ) : (
                daysLeft(stream.due)
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Holder({holder}: {holder: string}) {
  return (
    <span {...stylex.props(s.holder)}>
      {isPerson(holder) ? (
        <Avatar name={PEOPLE[holder].name} size={24} />
      ) : (
        <span aria-hidden="true" {...stylex.props(s.outsideMark)}>
          {holder[0]}
        </span>
      )}
      <span {...stylex.props(s.holderText)}>{holderName(holder)}</span>
    </span>
  );
}

interface DocRowProps {
  doc: Doc;
  isOpen: boolean;
  isPhone: boolean;
  onToggle: () => void;
  onMove: (by: 1 | -1) => void;
}

function DocRow({doc, isOpen, isPhone, onToggle, onMove}: DocRowProps) {
  const step = doc.steps[doc.at];
  const action = step.action && (
    <Button
      label={\`\${step.action}: \${doc.name}\`}
      size="sm"
      variant={step.court === 'us' ? 'secondary' : 'ghost'}
      onClick={() => onMove(1)}>
      {step.action}
    </Button>
  );
  return (
    <li {...stylex.props(s.doc)}>
      <div {...stylex.props(s.docRow)}>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          {...stylex.props(s.docOpen)}>
          <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
            <Icon icon={ChevronDownIcon} size="sm" />
          </span>
          <span style={{minWidth: 0}}>
            <span {...stylex.props(s.docName)}>{doc.name}</span>
            <span {...stylex.props(s.docNote)}>
              {isPhone
                ? \`\${holderName(step.holder)}: \${step.note[0].toLowerCase()}\${step.note.slice(1)}\`
                : step.note}
            </span>
          </span>
        </button>
        <Holder holder={step.holder} />
        {!isPhone && <span {...stylex.props(s.docAct)}>{action}</span>}
      </div>
      {isOpen && (
        <div {...stylex.props(s.docBody)}>
          <p {...stylex.props(s.docText)}>{doc.latest}</p>
          <div {...stylex.props(s.path)}>
            {doc.steps.map((item, index) => (
              <span key={index} {...stylex.props(s.pathStep, index === doc.at && s.pathNow)}>
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    {...stylex.props(s.pathLine)}
                    style={{marginInline: 2}}
                  />
                )}
                <span
                  aria-hidden="true"
                  {...stylex.props(s.pathDot, index <= doc.at && s.pathPast)}
                />
                {item.court === 'done' ? item.note : item.court === 'us' ? 'Us' : item.holder}
                {index < doc.steps.length - 1 && <span style={{width: 4}} />}
              </span>
            ))}
          </div>
          <div {...stylex.props(s.docTools)}>
            {isPhone && action}
            {doc.at > 0 && (
              <Button
                label="Move back a step"
                size="sm"
                variant="ghost"
                onClick={() => onMove(-1)}
              />
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function FeeChart({spent, forecast}: {spent: number; forecast: number}) {
  const top = Math.max(ESTIMATE, forecast) * 1.08;
  const x = (day: number) => (day / (DAYS_TOTAL - 1)) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const today = 30 + TODAY - 1;
  const points = [...PAST, {day: today, total: spent}];
  const line = points
    .map(
      (point, index) =>
        \`\${index === 0 ? 'M' : 'L'}\${x(point.day).toFixed(2)} \${y(point.total).toFixed(2)}\`,
    )
    .join('');
  const isOver = forecast > ESTIMATE;
  return (
    <div {...stylex.props(s.chart)}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={\`Fees reached \${money(spent)} by July 15 and are heading for \${roundMoney(forecast)} by July 31, against an estimate of \${money(ESTIMATE)}\`}
        {...stylex.props(s.chartSvg)}>
        <path d={\`M0 \${y(ESTIMATE)}H100\`} {...stylex.props(s.limit)} />
        <path d="M0 100H100" {...stylex.props(s.floor)} />
        <path d={\`\${line}V100H0Z\`} {...stylex.props(s.area)} />
        <path d={line} {...stylex.props(s.spend)} />
        <path d={\`M\${x(today)} \${y(spent)}L100 \${y(forecast)}\`} {...stylex.props(s.forecast)} />
      </svg>
      <span
        aria-hidden="true"
        {...stylex.props(s.chartDot)}
        style={{insetInlineStart: \`\${x(today)}%\`, insetBlockStart: \`\${(y(spent) / 100) * 148}px\`}}
      />
      <span
        {...stylex.props(s.chartLabel, isOver && s.risk)}
        style={{insetBlockStart: \`\${(y(ESTIMATE) / 100) * 148 + 4}px\`}}>
        Estimate {money(ESTIMATE)}
      </span>
      <div aria-hidden="true" {...stylex.props(s.chartAxis)}>
        <span>Jun 1</span>
        <span>Jul 1</span>
        <span>Jul 31</span>
      </div>
    </div>
  );
}

function Fees({spent, forecast}: {spent: number; forecast: number}) {
  const isOver = forecast > ESTIMATE;
  return (
    <section aria-label="Fees">
      <h2 {...stylex.props(s.h3)}>Fees so far</h2>
      <p {...stylex.props(s.total)}>{money(spent)}</p>
      <p {...stylex.props(s.small, isOver && s.risk)}>
        {isOver
          ? \`Heading \${roundMoney(forecast - ESTIMATE)} over the estimate\`
          : \`Heading for \${roundMoney(forecast)} by closing\`}
      </p>
      <FeeChart spent={spent} forecast={forecast} />
    </section>
  );
}

// ============= PAGE =============

export default function MatterWorkspace() {
  const isWide = useMediaQuery('(min-width: 1140px)', true);
  const isPhone = useMediaQuery('(max-width: 680px)');
  const [docs, setDocs] = useState(DOCS);
  const [openDoc, setOpenDoc] = useState<string | null>('spa');
  const [stream, setStream] = useState<StreamId | null>(null);
  const [entries, setEntries] = useState(ENTRIES);
  const [extra, setExtra] = useState<Record<PersonId, number>>({
    marlow: 0,
    voss: 0,
    khanna: 0,
    chen: 0,
    vega: 0,
  });
  const [isLogging, setIsLogging] = useState(false);
  const [person, setPerson] = useState<PersonId>('chen');
  const [hours, setHours] = useState('');
  const [work, setWork] = useState<StreamId>('schedules');
  const [wasSent, setWasSent] = useState(false);

  const hoursOf = (id: PersonId) => PEOPLE[id].hours + extra[id];
  const totalHours = PERSON_IDS.reduce((sum, id) => sum + hoursOf(id), 0);
  const julyFees = PERSON_IDS.reduce((sum, id) => sum + hoursOf(id) * PEOPLE[id].rate, 0);
  const spent = JUNE_FEES + julyFees;
  // The rest of the month runs at July’s daily pace so far.
  const forecast = spent + (julyFees / TODAY) * (LAST - TODAY);
  const mostHours = Math.max(...PERSON_IDS.map(hoursOf));

  const shown = stream === null ? docs : docs.filter(doc => doc.stream === stream);
  const atRisk = STREAMS.find(item => item.risk !== undefined && progressOf(item.id, docs) < 0.5);

  const move = (id: string, by: 1 | -1) =>
    setDocs(list =>
      list.map(doc =>
        doc.id === id
          ? {...doc, at: Math.min(Math.max(doc.at + by, 0), doc.steps.length - 1)}
          : doc,
      ),
    );

  const amount = Number(hours);
  const isAmountOk = hours.trim() !== '' && Number.isFinite(amount) && amount > 0 && amount <= 24;
  const log = () => {
    setWasSent(true);
    if (!isAmountOk) return;
    setExtra(map => ({...map, [person]: map[person] + amount}));
    setEntries(list =>
      [{id: list.length + 1, person, hours: amount, stream: work}, ...list].slice(0, 4),
    );
    setIsLogging(false);
    setHours('');
    setWasSent(false);
  };

  const panel = (
    <div {...stylex.props(s.panel, !isWide && s.panelInline)}>
      <Fees spent={spent} forecast={forecast} />
      <section aria-label="Hours in July">
        <div {...stylex.props(s.rowHead)}>
          <h2 {...stylex.props(s.h3)}>Hours in July</h2>
          <span {...stylex.props(s.small)}>{totalHours} total</span>
        </div>
        <ul {...stylex.props(s.plain)}>
          {PERSON_IDS.map(id => (
            <li key={id} {...stylex.props(s.person)}>
              <Avatar name={PEOPLE[id].name} size={32} />
              <span style={{minWidth: 0}}>
                <span {...stylex.props(s.personName)}>{PEOPLE[id].name}</span>
                <span {...stylex.props(s.sub)}>{PEOPLE[id].role}</span>
              </span>
              <span {...stylex.props(s.personHours)}>{hoursOf(id)}</span>
              <span aria-hidden="true" {...stylex.props(s.hoursBar)}>
                <span
                  {...stylex.props(s.hoursFill)}
                  style={{width: \`\${(hoursOf(id) / mostHours) * 100}%\`}}
                />
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Logged today">
        <h2 {...stylex.props(s.h3)}>Logged today</h2>
        <ul {...stylex.props(s.plain)}>
          {entries.map(entry => (
            <li key={entry.id} {...stylex.props(s.entry)}>
              <span>
                {PEOPLE[entry.person].name}
                <span {...stylex.props(s.entryWhat)}>
                  , {streamOf(entry.stream).name.toLowerCase()}
                </span>
              </span>
              <span {...stylex.props(s.personHours)}>{entry.hours}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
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
                  Kestrel Labs, Series C
                </Heading>
                <span {...stylex.props(s.sub)}>Matter 2417, privileged</span>
              </div>
              <Button
                label="Log time"
                variant="primary"
                icon={<Icon icon={ClockIcon} size="sm" />}
                onClick={() => setIsLogging(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Matter">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.column)}>
                <section aria-label="Road to closing">
                  <h2 {...stylex.props(s.h2)}>16 days to closing</h2>
                  <p {...stylex.props(s.lead)}>
                    {atRisk ? (
                      <>
                        <span {...stylex.props(s.risk)}>{atRisk.name} may slip.</span> {atRisk.risk}
                        .
                      </>
                    ) : (
                      'Everything is on track for Friday, July 31.'
                    )}
                  </p>
                  <Calendar docs={docs} selected={stream} onSelect={setStream} />
                </section>
                <section aria-label="Documents">
                  <div {...stylex.props(s.docsHead)}>
                    <h2 {...stylex.props(s.h2)}>
                      {stream === null ? 'Documents' : streamOf(stream).name}
                    </h2>
                    {stream !== null && (
                      <Button
                        label="Show all documents"
                        size="sm"
                        icon={<Icon icon={XIcon} size="sm" />}
                        onClick={() => setStream(null)}
                      />
                    )}
                  </div>
                  {shown.length === 0 && (
                    <EmptyState
                      isCompact
                      title="No documents yet"
                      description="Documents for this work will appear here."
                    />
                  )}
                  {GROUPS.map(group => {
                    const own = shown.filter(doc => doc.steps[doc.at].court === group.court);
                    if (own.length === 0 && stream !== null) return null;
                    return (
                      <section
                        key={group.court}
                        aria-label={group.title}
                        {...stylex.props(s.group)}>
                        <h3 {...stylex.props(s.groupHead)}>
                          {group.title}
                          <span {...stylex.props(s.groupCount)}>
                            {own.length === 0 ? group.empty : own.length}
                          </span>
                        </h3>
                        <ul {...stylex.props(s.plain)}>
                          {own.map(doc => (
                            <DocRow
                              key={doc.id}
                              doc={doc}
                              isPhone={isPhone}
                              isOpen={openDoc === doc.id}
                              onToggle={() => setOpenDoc(openDoc === doc.id ? null : doc.id)}
                              onMove={by => move(doc.id, by)}
                            />
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </section>
                {!isWide && panel}
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel
              hasDivider
              width={368}
              padding={0}
              role="complementary"
              label="Fees and hours">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Dialog isOpen={isLogging} onOpenChange={setIsLogging} width={440} purpose="form">
        <DialogHeader title="Log time" onOpenChange={setIsLogging} />
        <form
          {...stylex.props(s.form)}
          onSubmit={event => {
            event.preventDefault();
            log();
          }}>
          <Selector
            label="Who"
            width="100%"
            value={person}
            onChange={value => setPerson(value as PersonId)}
            options={PERSON_IDS.map(id => ({value: id, label: PEOPLE[id].name}))}
          />
          <Selector
            label="Work"
            width="100%"
            value={work}
            onChange={value => setWork(value as StreamId)}
            options={STREAMS.map(item => ({value: item.id, label: item.name}))}
          />
          <TextInput
            label="Hours"
            width="100%"
            placeholder="1.5"
            value={hours}
            onChange={setHours}
            status={
              wasSent && !isAmountOk
                ? {type: 'error', message: 'Enter a number of hours up to 24.'}
                : undefined
            }
          />
          <div {...stylex.props(s.formEnd)}>
            <span {...stylex.props(s.small, s.grow)}>
              {isAmountOk
                ? \`\${money(amount * PEOPLE[person].rate)} at \${money(PEOPLE[person].rate)} an hour\`
                : \`\${money(PEOPLE[person].rate)} an hour\`}
            </span>
            <Button label="Cancel" variant="ghost" onClick={() => setIsLogging(false)} />
            <Button label="Log time" variant="primary" type="submit" />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
`;export{e as default};