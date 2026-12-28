var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vendor Risk Renewal: contracts coming up for renewal, how safe each vendor is
 * with our data, and what they have to fix before we sign again.
 *
 * Frame: LayoutHeader (mark, to decide and decided) | LayoutContent: the next
 * 90 days as a runway with every vendor standing on its renewal date, then the
 * chosen vendor in two columns: security answers as a radar with the eight
 * scores, and documents, conditions and the decision.
 *
 * Problems come from the data: a score under 70, or a document that runs out
 * before the renewal. Each one becomes a condition that can be checked. Approve
 * stays off while a problem has no condition, and its label counts them. A new
 * document moves the bar and clears its own problem.
 *
 * Responsive contract:
 * - >=1000px: runway on top, vendor below in two columns.
 * - <1000px: the runway becomes a list by date, a vendor opens in a Drawer.
 * - <=640px: radar sits above the scores and document dates wrap under.
 *
 * Container policy: hairline rows, no cards. Runway flags are the only boxes.
 *
 * Color policy: tokens plus one blue. Rust means under the line or run out, and
 * is always written out too.
 *
 * Fixture policy: fixed on November 12, 2026. Totals and problems are derived.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {PlusIcon, XIcon} from 'lucide-react';

// ============= WHAT WE ASK =============

const LINE = 70;

interface Area {
  id: string;
  name: string;
  /** What vendors tend to answer, from weak to strong. */
  answers: [string, string, string];
  fix: string;
}

const AREAS: Area[] = [
  {
    id: 'access',
    name: 'Access',
    answers: [
      'Shared logins for two admin tools. No regular review.',
      'Single sign-on for staff. Access is reviewed once a year.',
      'Single sign-on with security keys. Access is reviewed every quarter.',
    ],
    fix: 'Stop shared logins',
  },
  {
    id: 'encryption',
    name: 'Encryption',
    answers: [
      'Data is encrypted while moving, not while stored.',
      'Encrypted while moving and stored. They hold the keys.',
      'Encrypted everywhere, and we can bring our own keys.',
    ],
    fix: 'Encrypt stored data',
  },
  {
    id: 'backups',
    name: 'Backups',
    answers: [
      'Weekly backups. A restore has never been tried.',
      'Daily backups. A restore is tried once a year.',
      'Hourly backups. A restore is tried every month.',
    ],
    fix: 'Test a restore',
  },
  {
    id: 'testing',
    name: 'Testing',
    answers: [
      'Last outside test was two years ago. Four findings are open.',
      'Outside test every year. One finding is open.',
      'Outside test twice a year. Nothing is open.',
    ],
    fix: 'Close the open test findings',
  },
  {
    id: 'privacy',
    name: 'Privacy',
    answers: [
      'Deletes our data within a year of leaving.',
      'Deletes our data 90 days after we leave.',
      'Deletes our data 30 days after we leave and sends proof.',
    ],
    fix: 'Delete our data within 90 days',
  },
  {
    id: 'training',
    name: 'Training',
    answers: [
      'New staff get a document to read.',
      'Everyone takes a course each year.',
      'A yearly course, and a practice phishing email every month.',
    ],
    fix: 'Train all staff each year',
  },
  {
    id: 'partners',
    name: 'Partners',
    answers: [
      'Two partners handle our data. They won’t say which.',
      'Three partners handle our data. All are listed.',
      'No partner handles our data.',
    ],
    fix: 'Name every partner with our data',
  },
  {
    id: 'response',
    name: 'Incidents',
    answers: [
      'Will tell us “as soon as possible” after a break-in.',
      'Will tell us within 72 hours of a break-in.',
      'Will tell us within 24 hours, with a named contact.',
    ],
    fix: 'Promise to tell us within 72 hours',
  },
];

const DOCUMENTS = [
  {id: 'soc', name: 'SOC 2 report', months: 12},
  {id: 'test', name: 'Penetration test', months: 12},
  {id: 'insurance', name: 'Cyber insurance', months: 12},
  {id: 'agreement', name: 'Data agreement', months: 24},
] as const;

type DocumentId = (typeof DOCUMENTS)[number]['id'];

interface Vendor {
  id: string;
  name: string;
  does: string;
  data: string;
  owner: string;
  cost: number;
  /** Days from today until the contract renews. */
  renews: number;
  now: number[];
  before: number[];
  /** Days from today until each document runs out. */
  ends: Record<DocumentId, number>;
}

const VENDORS: Vendor[] = [
  {
    id: 'fleetline',
    name: 'Fleetline',
    does: 'Courier tracking',
    data: 'Delivery addresses',
    owner: 'Omar, Logistics',
    cost: 84000,
    renews: 5,
    now: [82, 88, 76, 74, 80, 78, 72, 85],
    before: [80, 84, 76, 70, 80, 74, 70, 80],
    ends: {soc: 160, test: 95, insurance: 210, agreement: 420},
  },
  {
    id: 'northpeak',
    name: 'Northpeak',
    does: 'Customer analytics',
    data: 'Names and orders of 40,000 customers',
    owner: 'Priya, Marketing',
    cost: 186000,
    renews: 14,
    now: [48, 81, 74, 58, 77, 83, 61, 79],
    before: [76, 80, 74, 78, 77, 80, 75, 78],
    ends: {soc: 6, test: -24, insurance: 201, agreement: 388},
  },
  {
    id: 'papertrail',
    name: 'Papertrail HR',
    does: 'Contracts and signatures',
    data: 'Staff salaries',
    owner: 'Ines, People',
    cost: 42000,
    renews: 23,
    now: [86, 90, 84, 88, 91, 80, 78, 88],
    before: [84, 88, 80, 82, 88, 80, 74, 84],
    ends: {soc: 141, test: 122, insurance: 64, agreement: 505},
  },
  {
    id: 'cloudmoor',
    name: 'Cloudmoor',
    does: 'File storage',
    data: 'Internal documents',
    owner: 'Ravi, IT',
    cost: 228000,
    renews: 31,
    now: [91, 94, 90, 85, 82, 86, 80, 92],
    before: [88, 94, 86, 85, 80, 82, 80, 90],
    ends: {soc: 19, test: 176, insurance: 240, agreement: 610},
  },
  {
    id: 'quill',
    name: 'Quill Support',
    does: 'Help desk outsourcing',
    data: 'Support chats',
    owner: 'Dana, Support',
    cost: 312000,
    renews: 38,
    now: [66, 78, 72, 71, 64, 58, 73, 76],
    before: [70, 78, 70, 72, 68, 70, 72, 74],
    ends: {soc: 88, test: 51, insurance: 130, agreement: 25},
  },
  {
    id: 'heliodesk',
    name: 'Heliodesk',
    does: 'Office door system',
    data: 'Badge records',
    owner: 'Amara, Facilities',
    cost: 36000,
    renews: 52,
    now: [74, 71, 77, 72, 75, 70, 79, 73],
    before: [68, 71, 72, 66, 75, 70, 74, 70],
    ends: {soc: 120, test: 99, insurance: 77, agreement: 300},
  },
  {
    id: 'brightsend',
    name: 'Brightsend',
    does: 'Newsletter emails',
    data: 'Email addresses',
    owner: 'Priya, Marketing',
    cost: 57000,
    renews: 61,
    now: [80, 85, 78, 81, 88, 76, 74, 82],
    before: [80, 82, 78, 80, 84, 76, 74, 80],
    ends: {soc: 190, test: 170, insurance: 155, agreement: 440},
  },
  {
    id: 'loom',
    name: 'Loomworks',
    does: 'Design tool',
    data: 'No customer data',
    owner: 'Mina, Design',
    cost: 29000,
    renews: 73,
    now: [77, 80, 69, 72, 81, 74, 83, 71],
    before: [77, 80, 71, 72, 80, 74, 80, 71],
    ends: {soc: 205, test: 140, insurance: 188, agreement: 520},
  },
];

const RUNWAY = 90;

const short = (days: number) =>
  new Date(Date.UTC(2026, 10, 12) + days * 86400000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
/** Days from today to December 31. */
const LAST_DAY = 49;
const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;
const average = (scores: number[]) =>
  Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);

// ============= DECISIONS =============

interface Review {
  ends: Record<DocumentId, number>;
  asked: DocumentId[];
  /** Condition ids that are checked. */
  checked: string[];
  own: string[];
  decision: 'approved' | 'declined' | null;
}
type Reviews = Record<string, Review>;

interface Problem {
  id: string;
  condition: string;
  by: number;
}

const START: Reviews = Object.fromEntries(
  VENDORS.map(vendor => [
    vendor.id,
    {
      ends: vendor.ends,
      asked: [],
      checked: [],
      own: [],
      decision: vendor.id === 'fleetline' ? 'approved' : null,
    },
  ]),
);

function problemsOf(vendor: Vendor, review: Review): Problem[] {
  const documents = DOCUMENTS.filter(item => review.ends[item.id] < vendor.renews).map(item => ({
    id: item.id,
    condition: \`Send a new \${item.name.replace('Penetration', 'penetration').replace('Cyber', 'cyber').replace('Data', 'data')}\`,
    by: vendor.renews,
  }));
  const scores = AREAS.filter((_, i) => vendor.now[i] < LINE).map(area => ({
    id: area.id,
    condition: area.fix,
    by: vendor.renews + 60,
  }));
  return [...documents, ...scores];
}

function plural(count: number, one: string): string {
  return \`\${count} \${count === 1 ? one : \`\${one}s\`}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#2450B8, #9DB9FF)',
  '--color-text-accent': 'light-dark(#2450B8, #9DB9FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A1E4D)',
  '--color-accent-muted': 'light-dark(#EDF2FD, #1D2740)',
  '--color-background-body': 'light-dark(#FFFFFF, #111318)',
  '--color-background-surface': 'light-dark(#FFFFFF, #111318)',
  '--color-text-secondary': 'light-dark(#5A6170, #A3AAB8)',
  '--color-error': 'light-dark(#B5341A, #FF9C80)',
  '--vr-low': 'light-dark(#B5341A, #FF9C80)',
  '--vr-low-soft': 'light-dark(#FCEFEB, #3B1E17)',
  '--vr-grid': 'light-dark(#DDE1E9, #30343E)',
  '--vr-ground': 'light-dark(#F6F7FA, #181B22)',
  '--vr-bar': 'light-dark(#8FA9E3, #4F6BAE)',
  '--vr-before': 'light-dark(#8A91A0, #7C8494)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const FLAG_HEIGHT = 48;
const FLAG_ROWS = 3;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  brandNote: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    display: {default: 'inline', [NARROW]: 'none'},
  },

  // ---- runway ----
  runway: {
    paddingInline: 32,
    paddingBlockStart: 16,
    backgroundColor: 'var(--vr-ground)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  lanes: {position: 'relative', height: FLAG_ROWS * (FLAG_HEIGHT + 8) + 34, marginInlineEnd: 172},
  tick: (at: number) => ({
    position: 'absolute',
    insetInlineStart: \`\${at}%\`,
    insetBlockStart: 0,
    insetBlockEnd: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--vr-grid)',
    paddingInlineStart: 7,
    display: 'flex',
    alignItems: 'flex-end',
    paddingBlockEnd: 7,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  }),
  tickToday: {
    borderInlineStartColor: 'var(--color-text-primary)',
    borderInlineStartWidth: 2,
    color: 'var(--color-text-primary)',
    fontWeight: 600,
  },
  flag: (at: number, row: number) => ({
    position: 'absolute',
    insetInlineStart: \`\${at}%\`,
    insetBlockStart: row * (FLAG_HEIGHT + 8),
    height: FLAG_HEIGHT,
  }),
  flagBox: {
    display: 'grid',
    gridTemplateColumns: 'auto auto',
    columnGap: 10,
    alignItems: 'center',
    height: '100%',
    boxSizing: 'border-box',
    paddingInlineStart: 8,
    paddingInlineEnd: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderInlineStartWidth: 3,
    borderInlineStartColor: 'var(--color-accent)',
    borderStartStartRadius: 2,
    borderEndStartRadius: 2,
    borderStartEndRadius: 'var(--radius-element)',
    borderEndEndRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'var(--color-background-body)',
      [HOVER]: {default: 'var(--color-background-body)', ':hover': 'var(--color-accent-muted)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    textAlign: 'start',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  flagLow: {borderInlineStartColor: 'var(--vr-low)'},
  flagOn: {
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      [HOVER]: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    },
    borderColor: 'var(--color-accent)',
  },
  flagName: {display: 'block', fontWeight: 600},
  note: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  low: {color: 'var(--vr-low)'},

  // ---- list ----
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 13,
    paddingInline: {default: 24, [PHONE]: 16},
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  end: {textAlign: 'end', whiteSpace: 'nowrap'},
  empty: {paddingBlock: 56, paddingInline: 24},

  // ---- one vendor ----
  detail: {
    paddingInline: {default: 32, [NARROW]: 24, [PHONE]: 16},
    paddingBlock: {default: 24, [PHONE]: 16},
    maxWidth: 1440,
    boxSizing: 'border-box',
  },
  top: {display: 'flex', alignItems: 'flex-start', gap: 12},
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    fontSize: {default: 26, [PHONE]: 21},
    lineHeight: {default: '34px', [PHONE]: '27px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  para: {
    margin: 0,
    marginBlockStart: 3,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.2fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    columnGap: 56,
    rowGap: 32,
    marginBlockStart: 22,
    alignItems: 'start',
  },
  sectionTitle: {fontSize: 16, lineHeight: '22px'},
  answers: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 28,
    rowGap: 12,
    alignItems: 'center',
    marginBlockStart: 8,
  },
  radar: {display: 'block', width: '100%', height: 'auto', maxWidth: 400, marginInline: 'auto'},
  radarWord: {
    fontSize: 13,
    fill: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  radarWordOn: {fill: 'var(--color-text-primary)', fontWeight: 650},
  radarWordLow: {fill: 'var(--vr-low)'},
  area: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 30px 92px',
    columnGap: 8,
    alignItems: 'center',
    width: '100%',
    minHeight: 36,
    paddingBlock: 6,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  areaOn: {
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      [HOVER]: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    },
  },
  score: {fontWeight: 600, textAlign: 'end'},
  answer: {
    margin: 0,
    marginBlockStart: 14,
    paddingBlock: 14,
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
    textWrap: 'pretty',
    minHeight: {default: 68, [PHONE]: 88},
    boxSizing: 'border-box',
  },
  strong: {fontWeight: 600},

  // ---- documents ----
  document: {
    display: 'grid',
    gridTemplateColumns: {default: '128px minmax(0, 1fr) 116px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 14,
    rowGap: 6,
    alignItems: 'center',
    minHeight: 56,
    paddingBlock: 8,
    boxSizing: 'border-box',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  life: {
    position: 'relative',
    height: 14,
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    gridRow: {default: 'auto', [PHONE]: '2'},
    borderRadius: 3,
    backgroundColor: 'var(--vr-ground)',
  },
  lifeBar: (width: number) => ({
    position: 'absolute',
    insetInlineStart: 0,
    insetBlock: 0,
    width: \`\${width}%\`,
    borderRadius: 3,
    backgroundColor: 'var(--vr-bar)',
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  }),
  lifeLow: {backgroundColor: 'var(--vr-low)'},
  lifeLine: (at: number) => ({
    position: 'absolute',
    insetInlineStart: \`\${at}%\`,
    insetBlock: -6,
    width: 2,
    backgroundColor: 'var(--color-text-primary)',
  }),
  key: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 10,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  keyLine: {width: 2, height: 14, backgroundColor: 'var(--color-text-primary)'},

  // ---- conditions ----
  conditions: {marginBlockStart: 28},
  condition: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'space-between',
    minHeight: 40,
    fontSize: 14,
    lineHeight: '20px',
  },
  add: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, marginBlockStart: 6},
  decide: {
    marginBlockStart: 18,
    paddingBlockStart: 16,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  decideWord: {margin: 0, textWrap: 'pretty'},
  buttons: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 12},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M14 5.500l7.400 4.200v8.600L14 22.500l-7.400-4.200V9.700z"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.500"
        strokeLinejoin="round"
        opacity="0.65"
      />
      <path
        d="M14 9l4.600 3-1.200 5.200L14 19.500l-4.800-2.600.600-4.900z"
        fill="var(--color-on-accent)"
      />
    </svg>
  );
}

/** Overall score as a filled hexagon, or a check once decided. */
function ScoreMark({score, decision}: {score: number; decision: Review['decision']}) {
  const isLow = score < LINE;
  return (
    <svg
      width="32"
      height="34"
      viewBox="0 0 32 34"
      role="img"
      aria-label={decision ? decision : \`Score \${score}\`}>
      <path
        d="M16 1.500l13 7.500v16l-13 7.500-13-7.500v-16z"
        fill={decision ? 'none' : isLow ? 'var(--vr-low)' : 'var(--color-accent)'}
        stroke={
          decision === 'declined'
            ? 'var(--vr-low)'
            : isLow && !decision
              ? 'var(--vr-low)'
              : 'var(--color-accent)'
        }
        strokeWidth="1.800"
        strokeLinejoin="round"
      />
      {decision === 'approved' && (
        <path
          d="m10.500 17.300 3.900 3.900 7.300-8.200"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2.200"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {decision === 'declined' && (
        <path
          d="M11.500 12.500l9 9M20.500 12.500l-9 9"
          fill="none"
          stroke="var(--vr-low)"
          strokeWidth="2.200"
          strokeLinecap="round"
        />
      )}
      {!decision && (
        <text
          x="16"
          y="21.500"
          textAnchor="middle"
          fontSize="13"
          fontWeight="650"
          fontFamily="inherit"
          fill={isLow ? 'var(--color-background-body)' : 'var(--color-on-accent)'}>
          {score}
        </text>
      )}
    </svg>
  );
}

function spoke(i: number, share: number, radius: number): [number, number] {
  const angle = (i / AREAS.length) * Math.PI * 2 - Math.PI / 2;
  return [200 + Math.cos(angle) * share * radius, 162 + Math.sin(angle) * share * radius];
}

function outline(scores: number[], radius: number): string {
  return \`\${scores
    .map(
      (score, i) =>
        \`\${i === 0 ? 'M' : 'L'}\${spoke(i, score / 100, radius)
          .map(value => value.toFixed(1))
          .join(' ')}\`,
    )
    .join('')}Z\`;
}

function Radar({
  vendor,
  chosen,
  onChoose,
}: {
  vendor: Vendor;
  chosen: number;
  onChoose: (i: number) => void;
}) {
  const radius = 118;
  return (
    <svg
      viewBox="4 16 392 292"
      role="img"
      aria-label="Scores this year and last year"
      {...stylex.props(s.radar)}>
      {[25, 50, 100].map(ring => (
        <path
          key={ring}
          d={outline(
            AREAS.map(() => ring),
            radius,
          )}
          fill="none"
          stroke="var(--vr-grid)"
        />
      ))}
      {AREAS.map((area, i) => {
        const [x, y] = spoke(i, 1, radius);
        return <line key={area.id} x1="200" y1="162" x2={x} y2={y} stroke="var(--vr-grid)" />;
      })}
      <path
        d={outline(
          AREAS.map(() => LINE),
          radius,
        )}
        fill="none"
        stroke="var(--color-text-primary)"
        strokeWidth="1.500"
        strokeDasharray="1.500 4.500"
        strokeLinecap="round"
      />
      <path
        d={outline(vendor.now, radius)}
        fill="var(--color-accent)"
        fillOpacity="0.16"
        stroke="var(--color-accent)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d={outline(vendor.before, radius)}
        fill="none"
        stroke="var(--vr-before)"
        strokeWidth="1.500"
        strokeDasharray="5 4"
        strokeLinejoin="round"
      />
      {vendor.now.map((score, i) => {
        const [x, y] = spoke(i, score / 100, radius);
        const isLow = score < LINE;
        return (
          <circle
            key={AREAS[i].id}
            cx={x}
            cy={y}
            r={i === chosen ? 6 : 4.5}
            fill={isLow ? 'var(--vr-low)' : 'var(--color-accent)'}
            stroke="var(--color-background-body)"
            strokeWidth="2"
          />
        );
      })}
      {AREAS.map((area, i) => {
        const [x, y] = spoke(i, 1.13, radius);
        const side = Math.round(x - 200);
        return (
          <text
            key={area.id}
            x={x}
            y={y + 4.5}
            textAnchor={Math.abs(side) < 5 ? 'middle' : side > 0 ? 'start' : 'end'}
            onClick={() => onChoose(i)}
            {...stylex.props(
              s.radarWord,
              vendor.now[i] < LINE && s.radarWordLow,
              i === chosen && s.radarWordOn,
              i === chosen && vendor.now[i] < LINE && s.radarWordLow,
            )}>
            {area.name}
          </text>
        );
      })}
    </svg>
  );
}

interface VendorPanelProps {
  vendor: Vendor;
  review: Review;
  onChange: (change: Partial<Review>) => void;
  onClose?: () => void;
}

function VendorPanel({vendor, review, onChange, onClose}: VendorPanelProps) {
  const weakest = vendor.now.indexOf(Math.min(...vendor.now));
  const [chosen, setChosen] = useState(weakest);
  const [draft, setDraft] = useState('');
  const score = average(vendor.now);
  const change = score - average(vendor.before);
  const problems = problemsOf(vendor, review);
  const open = problems.filter(problem => !review.checked.includes(problem.id));
  const count = problems.length - open.length + review.own.length;
  const chosenScore = vendor.now[chosen];
  const chosenBefore = vendor.before[chosen];
  const moved = chosenScore - chosenBefore;
  const answer = AREAS[chosen].answers[chosenScore < LINE ? 0 : chosenScore < 84 ? 1 : 2];
  const isDone = review.decision !== null;

  const addOwn = () => {
    if (draft.trim() === '') return;
    onChange({own: [...review.own, draft.trim()]});
    setDraft('');
  };

  return (
    <article {...stylex.props(s.detail)}>
      <div {...stylex.props(s.top)}>
        <div {...stylex.props(s.grow)}>
          <Heading level={2} xstyle={s.title}>
            {vendor.name} scores {score}
            {change === 0
              ? ', same as last year'
              : \`, \${change > 0 ? 'up' : 'down'} \${Math.abs(change)} from last year\`}
          </Heading>
          <p {...stylex.props(s.para)}>
            {vendor.does}. {vendor.data}. {money(vendor.cost)} a year, renews {short(vendor.renews)}
            . Used by {vendor.owner}.
          </p>
        </div>
        {onClose && (
          <IconButton
            label="Close"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={onClose}
          />
        )}
      </div>

      <div {...stylex.props(s.columns)}>
        <section>
          <Heading level={3} xstyle={s.sectionTitle}>
            Security answers
          </Heading>
          <div {...stylex.props(s.answers)}>
            <Radar vendor={vendor} chosen={chosen} onChoose={setChosen} />
            <div>
              {AREAS.map((area, i) => {
                const value = vendor.now[i];
                const difference = value - vendor.before[i];
                return (
                  <button
                    key={area.id}
                    type="button"
                    aria-pressed={i === chosen}
                    onClick={() => setChosen(i)}
                    {...stylex.props(s.area, i === chosen && s.areaOn)}>
                    <span>{area.name}</span>
                    <span {...stylex.props(s.score, value < LINE && s.low)}>{value}</span>
                    <span {...stylex.props(s.note, s.end)}>
                      {difference === 0
                        ? 'no change'
                        : \`\${difference > 0 ? 'up' : 'down'} \${Math.abs(difference)}\`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <p aria-live="polite" {...stylex.props(s.answer)}>
            <span {...stylex.props(s.strong)}>{AREAS[chosen].name}.</span> {answer}{' '}
            {chosenScore < LINE && (
              <span {...stylex.props(s.low)}>
                We need {LINE}, this is {chosenScore}.
              </span>
            )}
            {chosenScore >= LINE && moved !== 0 && (
              <span {...stylex.props(s.note)}>It was {chosenBefore} last year.</span>
            )}
          </p>
          <div {...stylex.props(s.key)}>
            <svg width="22" height="8" aria-hidden="true">
              <path
                d="M1 4h20"
                stroke="var(--vr-before)"
                strokeWidth="1.500"
                strokeDasharray="5 4"
              />
            </svg>
            Last year
            <svg width="22" height="8" aria-hidden="true" style={{marginInlineStart: 10}}>
              <path
                d="M2 4h20"
                stroke="var(--color-text-primary)"
                strokeWidth="1.500"
                strokeDasharray="1.500 4.500"
                strokeLinecap="round"
              />
            </svg>
            Lowest we accept, {LINE}
          </div>
        </section>

        <div>
          <section>
            <Heading level={3} xstyle={s.sectionTitle}>
              Documents
            </Heading>
            {DOCUMENTS.map(item => {
              const ends = review.ends[item.id];
              const isShort = ends < vendor.renews;
              const isAsked = review.asked.includes(item.id);
              // The track runs from 30 days ago to 14 months ahead.
              const at = (days: number) => Math.max(3, Math.min(100, ((days + 30) / 450) * 100));
              return (
                <div key={item.id} {...stylex.props(s.document)}>
                  <span>
                    <span {...stylex.props(s.strong)}>{item.name}</span>
                    <span {...stylex.props(s.note, isShort && s.low)}>
                      {ends < 0 ? 'Ran out' : 'Until'} {short(ends)}
                      {ends > LAST_DAY && \`, \${ends > LAST_DAY + 365 ? 2028 : 2027}\`}
                    </span>
                  </span>
                  <span {...stylex.props(s.life)}>
                    <span {...stylex.props(s.lifeBar(at(ends)), isShort && s.lifeLow)} />
                    <span {...stylex.props(s.lifeLine(at(vendor.renews)))} />
                  </span>
                  <span {...stylex.props(s.end)}>
                    {isShort && !isDone && !isAsked && (
                      <Button
                        label="Ask for new"
                        size="sm"
                        variant="secondary"
                        onClick={() => onChange({asked: [...review.asked, item.id]})}
                      />
                    )}
                    {isShort && !isDone && isAsked && (
                      <Button
                        label="It arrived"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          onChange({
                            ends: {...review.ends, [item.id]: item.months * 30 - 12},
                            checked: review.checked.filter(id => id !== item.id),
                            asked: review.asked.filter(id => id !== item.id),
                          })
                        }
                      />
                    )}
                    {!isShort && <span {...stylex.props(s.note)}>Good</span>}
                  </span>
                </div>
              );
            })}
            <div {...stylex.props(s.key)}>
              <span {...stylex.props(s.keyLine)} />
              Contract renews {short(vendor.renews)}
            </div>
          </section>

          <section {...stylex.props(s.conditions)}>
            <Heading level={3} xstyle={s.sectionTitle}>
              Conditions
            </Heading>
            {problems.length === 0 && review.own.length === 0 && (
              <p {...stylex.props(s.para)}>No problems found, so none are needed.</p>
            )}
            {problems.map(problem => (
              <div key={problem.id} {...stylex.props(s.condition)}>
                <CheckboxInput
                  label={problem.condition}
                  value={review.checked.includes(problem.id)}
                  isDisabled={isDone}
                  onChange={isOn =>
                    onChange({
                      checked: isOn
                        ? [...review.checked, problem.id]
                        : review.checked.filter(id => id !== problem.id),
                    })
                  }
                />
                <span {...stylex.props(s.note, s.end)}>by {short(problem.by)}</span>
              </div>
            ))}
            {review.own.map(condition => (
              <div key={condition} {...stylex.props(s.condition)}>
                <CheckboxInput
                  label={condition}
                  value
                  isDisabled={isDone}
                  onChange={() => onChange({own: review.own.filter(each => each !== condition)})}
                />
                <span {...stylex.props(s.note, s.end)}>by {short(vendor.renews + 60)}</span>
              </div>
            ))}
            {!isDone && (
              <div {...stylex.props(s.add)}>
                <TextInput
                  label="Add a condition"
                  isLabelHidden
                  placeholder="Add your own"
                  value={draft}
                  onChange={setDraft}
                  onEnter={addOwn}
                />
                <Button
                  label="Add"
                  variant="secondary"
                  isDisabled={draft.trim() === ''}
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  onClick={addOwn}
                />
              </div>
            )}
          </section>

          <div aria-live="polite" {...stylex.props(s.decide)}>
            {isDone ? (
              <>
                <p {...stylex.props(s.decideWord)}>
                  <span {...stylex.props(s.strong)}>
                    {review.decision === 'declined'
                      ? 'Not renewing.'
                      : count > 0
                        ? \`Approved with \${plural(count, 'condition')}.\`
                        : 'Approved.'}
                  </span>{' '}
                  {review.decision === 'declined'
                    ? \`The contract ends \${short(vendor.renews)}.\`
                    : \`Renews \${short(vendor.renews)} for \${money(vendor.cost)}.\`}
                </p>
                <div {...stylex.props(s.buttons)}>
                  <Button
                    label="Change decision"
                    variant="secondary"
                    onClick={() => onChange({decision: null})}
                  />
                </div>
              </>
            ) : (
              <>
                <p {...stylex.props(s.decideWord)}>
                  {open.length > 0
                    ? \`\${open.length === 1 ? 'One problem has' : \`\${open.length} problems have\`} no condition yet. Check a condition for each to approve.\`
                    : count > 0
                      ? \`\${vendor.name} has to meet \${count === 1 ? 'this' : \`these \${count}\`} to keep the contract.\`
                      : 'Ready to approve.'}
                </p>
                <div {...stylex.props(s.buttons)}>
                  <Button
                    label={count > 0 ? \`Approve with \${plural(count, 'condition')}\` : 'Approve'}
                    variant="primary"
                    isDisabled={open.length > 0}
                    onClick={() => onChange({decision: 'approved'})}
                  />
                  <Button
                    label="Don’t renew"
                    variant="ghost"
                    onClick={() => onChange({decision: 'declined'})}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

// ============= PAGE =============

const TICKS = [
  {days: 0, label: 'Today'},
  {days: 19, label: 'December'},
  {days: 50, label: 'January'},
  {days: 81, label: 'February'},
];

export default function VendorRiskRenewal() {
  const isWide = !useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [reviews, setReviews] = useState(START);
  const [selectedId, setSelectedId] = useState('northpeak');
  const [view, setView] = useState<'all' | 'open' | 'decided'>('all');
  const [isOpen, setIsOpen] = useState(false);

  const isDecided = (vendor: Vendor) => reviews[vendor.id].decision !== null;
  const decided = VENDORS.filter(isDecided);
  const visible = VENDORS.filter(
    vendor => view === 'all' || isDecided(vendor) === (view === 'decided'),
  );
  const selected = VENDORS.find(vendor => vendor.id === selectedId)!;
  const total = VENDORS.reduce((sum, vendor) => sum + vendor.cost, 0);

  const statusOf = (vendor: Vendor) => {
    const review = reviews[vendor.id];
    if (review.decision === 'approved') return 'Approved';
    if (review.decision === 'declined') return 'Not renewing';
    const problems = problemsOf(vendor, review).length;
    return problems === 0 ? 'No problems' : plural(problems, 'problem');
  };

  const panel = (
    <VendorPanel
      key={selected.id}
      vendor={selected}
      review={reviews[selected.id]}
      onChange={change =>
        setReviews(all => ({...all, [selected.id]: {...all[selected.id], ...change}}))
      }
      onClose={isWide ? undefined : () => setIsOpen(false)}
    />
  );

  const empty = (
    <div {...stylex.props(s.empty)}>
      <EmptyState
        title={view === 'open' ? 'Every renewal is decided' : 'Nothing decided yet'}
        description={
          view === 'open'
            ? 'You can still change a decision until its renewal date.'
            : 'Approve or decline a vendor to see it here.'
        }
        actions={<Button label="Show all" variant="secondary" onClick={() => setView('all')} />}
      />
    </div>
  );

  const runway = (
    <section aria-label="Renewals in the next 90 days" {...stylex.props(s.runway)}>
      <div {...stylex.props(s.lanes)}>
        {TICKS.map(tick => (
          <span
            key={tick.days}
            {...stylex.props(s.tick((tick.days / RUNWAY) * 100), tick.days === 0 && s.tickToday)}>
            {tick.label}
          </span>
        ))}
        {visible.map(vendor => {
          const review = reviews[vendor.id];
          const isOn = vendor.id === selectedId;
          const problems = problemsOf(vendor, review).length;
          const isLow = problems > 0 && review.decision === null;
          return (
            <div
              key={vendor.id}
              {...stylex.props(
                s.flag((vendor.renews / RUNWAY) * 100, VENDORS.indexOf(vendor) % FLAG_ROWS),
              )}>
              <button
                type="button"
                aria-pressed={isOn}
                onClick={() => setSelectedId(vendor.id)}
                {...stylex.props(s.flagBox, isOn && s.flagOn, isLow && s.flagLow)}>
                <ScoreMark score={average(vendor.now)} decision={review.decision} />
                <span>
                  <span {...stylex.props(s.flagName)}>{vendor.name}</span>
                  <span {...stylex.props(s.note, isLow && s.low)}>
                    {short(vendor.renews)}, {statusOf(vendor).toLowerCase()}
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );

  const list = (
    <ul {...stylex.props(s.list)}>
      {visible.map(vendor => {
        const review = reviews[vendor.id];
        const isLow = problemsOf(vendor, review).length > 0 && review.decision === null;
        return (
          <li key={vendor.id}>
            <button
              type="button"
              onClick={() => {
                setSelectedId(vendor.id);
                setIsOpen(true);
              }}
              {...stylex.props(s.row)}>
              <ScoreMark score={average(vendor.now)} decision={review.decision} />
              <span>
                <span {...stylex.props(s.flagName)}>{vendor.name}</span>
                <span {...stylex.props(s.note)}>{vendor.does}</span>
                <span {...stylex.props(s.note, isLow && s.low)}>{statusOf(vendor)}</span>
              </span>
              <span {...stylex.props(s.end)}>
                {short(vendor.renews)}
                <span {...stylex.props(s.note)}>in {vendor.renews} days</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  {isPhone ? 'Renewals' : 'Vendor renewals'}
                </Heading>
                <span {...stylex.props(s.brandNote)}>
                  {VENDORS.length} in the next 90 days, {money(total)} a year
                </span>
              </div>
              <SegmentedControl
                label="Show"
                value={view}
                onChange={value => {
                  const next = value as 'all' | 'open' | 'decided';
                  const matches = VENDORS.filter(
                    vendor => next === 'all' || isDecided(vendor) === (next === 'decided'),
                  );
                  setView(next);
                  if (matches.length > 0 && !matches.includes(selected))
                    setSelectedId(matches[0].id);
                }}>
                <SegmentedControlItem value="all" label="All" />
                <SegmentedControlItem
                  value="open"
                  label={\`\${isPhone ? 'Open' : 'To decide'} \${VENDORS.length - decided.length}\`}
                />
                <SegmentedControlItem
                  value="decided"
                  label={\`\${isPhone ? 'Done' : 'Decided'} \${decided.length}\`}
                />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Renewals">
            {visible.length === 0 ? (
              empty
            ) : isWide ? (
              <>
                {runway}
                {panel}
              </>
            ) : (
              list
            )}
          </LayoutContent>
        }
      />
      {!isWide && (
        <Drawer
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          side="end"
          width={isPhone ? '100%' : 640}
          experimental={{isFullWidthOnMobile: true}}
          padding={0}
          label={selected.name}>
          {panel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};