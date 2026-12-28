var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * I-9 & Work Authorization — where People Ops checks a new hire's documents
 * before the federal deadline. Shown for Kestrel Labs, 140 people.
 *
 * Frame: LayoutHeader (mark, what is due, find a person) | LayoutPanel start
 * 328: people who need something, then people who are finished | LayoutContent:
 * the deadline track, the document next to the fields it has to match, the
 * E-Verify result, and a pinned bar with the one next step.
 *
 * The document and the form are tied together. Focus a field and its place on
 * the document lights up, and a value that differs from the document says so.
 *
 * Responsive contract:
 * - >=1000px: list and record together, document beside its fields.
 * - 760 to 999px: list narrows to 280 and the fields drop below the document.
 * - <760px: the list fills the screen and a record opens over it with a back
 *   button. The track becomes a vertical list.
 *
 * Container policy: rows and one column. The document is the only object
 * drawn as a card, because it is one.
 *
 * Fixture policy: a fixed Wednesday, July 29, 2026. No clocks or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, CheckIcon, CircleAlertIcon, SearchIcon} from 'lucide-react';

// ============= DOCUMENTS =============

type ListId = 'A' | 'B' | 'C';
type DocId = 'passport' | 'resident' | 'permit' | 'license' | 'school' | 'ssn' | 'birth';
type FieldId = 'authority' | 'number' | 'expires';

interface DocKind {
  list: ListId;
  name: string;
  numberLabel: string;
  hasExpiry: boolean;
}
const DOCS: Record<DocId, DocKind> = {
  passport: {list: 'A', name: 'U.S. passport', numberLabel: 'Passport number', hasExpiry: true},
  resident: {list: 'A', name: 'Permanent resident card', numberLabel: 'Card number', hasExpiry: true},
  permit: {list: 'A', name: 'Work permit with photo', numberLabel: 'Card number', hasExpiry: true},
  license: {list: 'B', name: 'Driver’s license', numberLabel: 'License number', hasExpiry: true},
  school: {list: 'B', name: 'School ID with photo', numberLabel: 'ID number', hasExpiry: true},
  ssn: {list: 'C', name: 'Social Security card', numberLabel: 'Card number', hasExpiry: false},
  birth: {list: 'C', name: 'Birth certificate', numberLabel: 'File number', hasExpiry: false},
};
const optionsFor = (list: ListId) =>
  (Object.keys(DOCS) as DocId[])
    .filter(id => DOCS[id].list === list)
    .map(id => ({value: id, label: DOCS[id].name}));

/** What is printed on each document. */
interface Printed {
  authority: string;
  number: string;
  expires: string;
}
const PRINTED: Record<DocId, Printed> = {
  passport: {authority: 'U.S. Department of State', number: 'X48201937', expires: '03/14/2031'},
  resident: {authority: 'USCIS', number: 'SRC2190441820', expires: '11/02/2032'},
  permit: {authority: 'USCIS', number: 'IOE0917736254', expires: '09/29/2028'},
  license: {authority: 'California DMV', number: 'D4471029', expires: '08/21/2029'},
  school: {authority: 'City College', number: '88214406', expires: '06/30/2027'},
  ssn: {authority: 'Social Security Administration', number: '900-14-7721', expires: ''},
  birth: {authority: 'County of Alameda', number: '107-94-22018', expires: ''},
};

type Entry = Partial<Record<FieldId, string>>;

const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
type Match = 'empty' | 'same' | 'different';
const printedFor = (person: Person, doc: DocId): Printed => person.printed?.[doc] ?? PRINTED[doc];
function compare(person: Person, doc: DocId, field: FieldId): Match {
  const value = person.entries[doc]?.[field] ?? '';
  if (value.trim() === '') return 'empty';
  return clean(value) === clean(printedFor(person, doc)[field]) ? 'same' : 'different';
}
const fieldsOf = (doc: DocId): FieldId[] =>
  DOCS[doc].hasExpiry ? ['authority', 'number', 'expires'] : ['authority', 'number'];

// ============= PEOPLE =============

type Kind = 'section2' | 'reverify' | 'correction' | 'mismatch' | 'finished';
type Everify = 'none' | 'checking' | 'authorized' | 'mismatch' | 'contested' | 'skipped';

interface Stop {
  day: string;
  note: string;
  state: 'past' | 'now' | 'due' | 'ahead';
}
/** Hair, skin, and hair length for the photo on a document. */
type Look = [hair: string, skin: string, isLong: boolean];
interface Person {
  id: string;
  name: string;
  job: string;
  look: Look;
  /** Documents that differ from the usual ones. */
  printed?: Partial<Record<DocId, Printed>>;
  kind: Kind;
  /** Shown in the list and beside the name. */
  due: string;
  isSoon: boolean;
  need: string;
  intro: string;
  track: Stop[];
  docs: DocId[];
  entries: Partial<Record<DocId, Entry>>;
  isRemote: boolean;
  everify: Everify;
  caseNumber: string;
  signedOn?: string;
}

const PEOPLE: Person[] = [
  {
    id: 'ava',
    name: 'Ava Lindqvist',
    job: 'Product engineer, San Francisco',
    look: ['#B98A4E', '#EBC6A8', true],
    kind: 'section2',
    due: 'Due tomorrow',
    isSoon: true,
    need: 'Check her passport',
    intro: 'Ava chose to show a passport. She picks the documents, so you can’t ask for others.',
    track: [
      {day: 'Mon, Jul 27', note: 'First day. Ava signed her part.', state: 'past'},
      {day: 'Tue, Jul 28', note: 'Business day 1', state: 'past'},
      {day: 'Today', note: 'Business day 2', state: 'now'},
      {day: 'Thu, Jul 30', note: 'Business day 3. Your part is due.', state: 'due'},
    ],
    docs: ['passport'],
    entries: {passport: {authority: 'U.S. Department of State', number: 'X48201937'}},
    isRemote: false,
    everify: 'none',
    caseNumber: '2026-210-0914-7KD',
  },
  {
    id: 'luis',
    name: 'Luis Ortega',
    job: 'Field technician, Oakland',
    look: ['#2B211D', '#C08A66', false],
    kind: 'mismatch',
    due: 'Due Aug 6',
    isSoon: true,
    need: 'E-Verify found a mismatch',
    intro: 'Social Security has a different last name on file for Luis.',
    track: [
      {day: 'Mon, Jul 20', note: 'First day. Luis signed his part.', state: 'past'},
      {day: 'Thu, Jul 23', note: 'Documents checked and case opened', state: 'past'},
      {day: 'Today', note: 'Mismatch came back this morning', state: 'now'},
      {day: 'Thu, Aug 6', note: 'Last day for Luis to decide', state: 'due'},
    ],
    docs: ['license', 'ssn'],
    entries: {license: PRINTED.license, ssn: PRINTED.ssn},
    isRemote: false,
    everify: 'mismatch',
    caseNumber: '2026-204-3310-2FA',
    signedOn: 'Jul 23',
  },
  {
    id: 'ken',
    name: 'Ken Tanaka',
    job: 'Data analyst, remote in Denver',
    look: ['#1C1B1F', '#E0B48F', false],
    printed: {
      license: {authority: 'Colorado DMV', number: '17-204-8831', expires: '08/21/2029'},
      ssn: {authority: 'Social Security Administration', number: '900-62-3185', expires: ''},
    },
    kind: 'section2',
    due: 'Due Aug 6',
    isSoon: false,
    need: 'Check two documents on video',
    intro: 'Ken works remotely, so you compare the originals with his copies on a live video call.',
    track: [
      {day: 'Today', note: 'Ken sent copies of both documents', state: 'now'},
      {day: 'Mon, Aug 3', note: 'First day', state: 'ahead'},
      {day: 'Tue, Aug 4', note: 'Video call at 10:00 AM', state: 'ahead'},
      {day: 'Thu, Aug 6', note: 'Business day 3. Your part is due.', state: 'due'},
    ],
    docs: ['license', 'ssn'],
    entries: {license: {authority: 'Colorado DMV', number: '17-204-8813', expires: '08/21/2029'}},
    isRemote: true,
    everify: 'none',
    caseNumber: '2026-216-1187-9MQ',
  },
  {
    id: 'diego',
    name: 'Diego Fuentes',
    job: 'Sales engineer, New York',
    look: ['#4A2E1E', '#D29F78', false],
    printed: {
      license: {authority: 'New York DMV', number: '482 916 073', expires: '05/11/2028'},
    },
    kind: 'correction',
    due: 'Due Aug 7',
    isSoon: false,
    need: 'Add who issued his license',
    intro: 'The July audit found one blank on Diego’s form. Fill it in and sign with today’s date.',
    track: [
      {day: 'Mar 4, 2024', note: 'Form signed with a blank', state: 'past'},
      {day: 'Tue, Jul 21', note: 'Found in the July audit', state: 'past'},
      {day: 'Today', note: 'Not corrected yet', state: 'now'},
      {day: 'Fri, Aug 7', note: 'Correction due', state: 'due'},
    ],
    docs: ['license', 'birth'],
    entries: {license: {number: '482 916 073', expires: '05/11/2028'}, birth: PRINTED.birth},
    isRemote: false,
    everify: 'skipped',
    caseNumber: '2024-064-5520-1BX',
  },
  {
    id: 'priya',
    name: 'Priya Raman',
    job: 'Research scientist, San Francisco',
    look: ['#1E1A1C', '#A9744F', true],
    kind: 'reverify',
    due: 'Due Sep 30',
    isSoon: false,
    need: 'Check her new work permit',
    intro: 'Priya’s current permit ends on September 30. Record the new one before then.',
    track: [
      {day: 'Thu, Jul 2', note: 'Priya got a 90-day reminder', state: 'past'},
      {day: 'Today', note: 'New permit arrived', state: 'now'},
      {day: 'Mon, Aug 31', note: 'Second reminder', state: 'ahead'},
      {day: 'Wed, Sep 30', note: 'Current permit ends', state: 'due'},
    ],
    docs: ['permit'],
    entries: {permit: {authority: 'USCIS'}},
    isRemote: false,
    everify: 'skipped',
    caseNumber: '2023-158-7702-4TR',
  },
  ...(
    [
      ['mina', 'Mina Park', 'Designer, San Francisco', 'resident', 'Jul 16', '2026-197-2240-8LC', ['#241C1E', '#EBC4A2', true]],
      ['theo', 'Theo Grant', 'Account manager, Chicago', 'passport', 'Jul 9', '2026-190-6631-3NV', ['#1F1A18', '#7E5238', false]],
      ['omar', 'Omar Haddad', 'Operations lead, Oakland', 'passport', 'Jun 25', '2026-176-0458-6HW', ['#2A201B', '#C99A74', false]],
    ] as Array<[string, string, string, DocId, string, string, Look]>
  ).map(([id, name, job, doc, signedOn, caseNumber, look]): Person => ({
    look,
    id,
    name,
    job,
    kind: 'finished',
    due: signedOn,
    isSoon: false,
    need: 'Allowed to work',
    intro: \`Checked on \${signedOn} by Dana Whitfield. Keep this form for three years after the hire date.\`,
    track: [],
    docs: [doc],
    entries: {[doc]: PRINTED[doc]},
    isRemote: false,
    everify: 'authorized',
    caseNumber,
    signedOn,
  })),
];

const ACTION: Record<Kind, string> = {
  section2: 'Sign and check with E-Verify',
  reverify: 'Sign the new permit',
  correction: 'Sign the correction',
  mismatch: '',
  finished: '',
};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const NARROW = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1F3F8C, #A9BFFA)',
  '--color-text-accent': 'light-dark(#1F3F8C, #A9BFFA)',
  '--color-icon-accent': 'light-dark(#1F3F8C, #A9BFFA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1938)',
  '--color-accent-muted': 'light-dark(rgba(31, 63, 140, 0.09), rgba(169, 191, 250, 0.15))',
  '--color-background-body': 'light-dark(#F3F5F8, #0F1115)',
  '--color-background-surface': 'light-dark(#FFFFFF, #171A20)',
  '--color-background-card': 'light-dark(#FFFFFF, #171A20)',
  '--color-text-secondary': 'light-dark(#596172, #A3ABBB)',
  '--color-border': 'light-dark(#E0E4EB, #2B303A)',
  '--color-border-emphasized': 'light-dark(#C6CCD8, #474E5C)',
  '--color-neutral': 'light-dark(rgba(30, 45, 85, 0.075), rgba(220, 230, 255, 0.12))',
  '--color-overlay-hover': 'light-dark(rgba(30, 45, 85, 0.045), rgba(255, 255, 255, 0.05))',
  '--color-track': 'light-dark(#D3D9E4, #3D4452)',
  '--i9-soon': 'light-dark(#A33A12, #FFB08F)',
  '--i9-soon-wash': 'light-dark(#FCE9E1, #3E2219)',
  '--i9-ok': 'light-dark(#1D6B45, #86D7AC)',
  '--i9-ok-wash': 'light-dark(#E2F3E9, #173226)',
  '--i9-desk': 'light-dark(#E6EAF2, #0F1115)',
  '--i9-paper-dim': 'light-dark(1, 0.9)',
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
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 32, height: 32, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  soon: {color: 'var(--i9-soon)', fontWeight: 600},
  ok: {color: 'var(--i9-ok)', fontWeight: 600},
  search: {width: 240, flexShrink: 0},
  searchPhone: {paddingInline: 16, paddingBlockStart: 14},

  // ---- list ----
  list: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin', paddingBlockEnd: 24},
  groupTitle: {
    margin: 0,
    paddingInline: 18,
    paddingBlockStart: 20,
    paddingBlockEnd: 6,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  rows: {listStyle: 'none', margin: 0, paddingBlock: 0, paddingInline: 8},
  row: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 11,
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
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  rowTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
  },
  rowDue: {
    flexShrink: 0,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },

  // ---- record ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--color-background-surface)',
  },
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  column: {
    maxWidth: 920,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 40, [PHONE]: 16},
    paddingBlock: {default: 30, [PHONE]: 14},
  },
  titleRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [PHONE]: 23},
    lineHeight: {default: '35px', [PHONE]: '30px'},
    fontWeight: 650,
    letterSpacing: '-0.018em',
  },
  dueBig: {
    flexShrink: 0,
    paddingBlockStart: 6,
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
  },
  job: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  // ---- track ----
  track: {
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 24,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    gap: {default: 6, [PHONE]: 0},
  },
  stop: {
    position: 'relative',
    paddingBlockStart: {default: 16, [PHONE]: 0},
    paddingBlockEnd: {default: 0, [PHONE]: 12},
    paddingInlineStart: {default: 0, [PHONE]: 18},
    paddingInlineEnd: 8,
  },
  bar: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: {default: 0, [PHONE]: 3},
    insetBlockEnd: {default: 'auto', [PHONE]: 0},
    width: {default: '100%', [PHONE]: 6},
    height: {default: 6, [PHONE]: 'auto'},
    borderRadius: 3,
    backgroundColor: 'var(--color-track)',
  },
  barPast: {backgroundColor: 'var(--color-accent)'},
  barDue: {
    backgroundColor: 'transparent',
    backgroundImage:
      'repeating-linear-gradient(115deg, var(--i9-soon) 0 5px, transparent 5px 9px)',
  },
  half: {
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: 0,
    width: {default: '55%', [PHONE]: '100%'},
    height: {default: '100%', [PHONE]: '55%'},
    borderRadius: 3,
    backgroundColor: 'var(--color-accent)',
  },
  stopDay: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  stopNote: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },

  // ---- documents ----
  section: {marginBlockStart: 32},
  sectionTitle: {
    margin: 0,
    fontSize: 18,
    lineHeight: '25px',
    fontWeight: 650,
    letterSpacing: '-0.005em',
  },
  intro: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  chooser: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginBlockStart: 14,
  },
  pair: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1.18fr) minmax(0, 1fr)',
      [NARROW]: 'minmax(0, 1fr)',
    },
    marginBlockStart: 14,
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    overflow: 'hidden',
  },
  desk: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: {default: 26, [PHONE]: 16},
    backgroundColor: 'var(--i9-desk)',
  },
  art: {
    display: 'block',
    width: '100%',
    maxWidth: 420,
    height: 'auto',
    borderRadius: 12,
    opacity: 'var(--i9-paper-dim)',
    filter: 'drop-shadow(0 1px 1px rgba(15, 25, 50, 0.16)) drop-shadow(0 8px 18px rgba(15, 25, 50, 0.14))',
  },
  zone: {
    fill: 'rgba(255, 196, 0, 0.3)',
    stroke: '#C98A00',
    strokeWidth: 1.5,
    transitionProperty: 'x, y, width, height',
    transitionDuration: {default: '180ms', [REDUCED]: '0ms'},
  },
  fields: {display: 'grid', alignContent: 'center', gap: 14, padding: {default: 24, [PHONE]: 16}},
  field: {display: 'grid', gap: 4},
  match: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  checks: {display: 'grid', gap: 10, marginBlockStart: 18},

  // ---- read-only record ----
  record: {margin: 0, display: 'grid', alignContent: 'center', padding: {default: 24, [PHONE]: 16}},
  recordRow: {
    paddingBlock: 10,
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  recordValue: {
    margin: 0,
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- e-verify ----
  verdict: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr)',
    columnGap: 12,
    alignItems: 'start',
    marginBlockStart: 12,
    paddingBlock: 16,
    paddingInline: 18,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-neutral)',
    fontSize: 15,
    lineHeight: '22px',
  },
  verdictOk: {backgroundColor: 'var(--i9-ok-wash)'},
  verdictSoon: {backgroundColor: 'var(--i9-soon-wash)'},
  verdictIcon: {display: 'flex', height: 22, alignItems: 'center', color: 'var(--color-text-secondary)'},
  verdictTitle: {display: 'block', fontWeight: 600},
  caseNumber: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  names: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 12,
    marginBlockStart: 14,
  },
  nameBox: {
    paddingBlock: 14,
    paddingInline: 18,
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  nameText: {display: 'block', marginBlockStart: 2, fontSize: 20, lineHeight: '28px', fontWeight: 600},
  diff: {
    borderBlockEndWidth: 2,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--i9-soon)',
  },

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
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    maxWidth: 920,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 40, [PHONE]: 16},
    paddingBlock: 12,
  },
  footNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  footActions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginInlineStart: 'auto'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="4" y="1" width="24" height="30" rx="6" fill="var(--color-accent)" />
      <circle
        cx="16"
        cy="13"
        r="5.6"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.8"
      />
      <path
        d="M10.4 13h11.2M16 7.4c-3.4 3.6-3.4 7.6 0 11.2M16 7.4c3.4 3.6 3.4 7.6 0 11.2M11 24.4h10"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Where each field is printed, on a 420 by 264 document. */
type Box = [x: number, y: number, width: number, height: number];
interface Art {
  tint: string;
  band: string;
  ink: string;
  heading: string;
  hasPhoto: boolean;
  zones: Partial<Record<FieldId, Box>>;
}
const ART: Record<DocId, Art> = {
  passport: {
    tint: '#F4EDE4',
    band: '#22386E',
    ink: '#2A3350',
    heading: 'Passport',
    hasPhoto: true,
    zones: {authority: [146, 150, 218, 34], number: [272, 58, 128, 34], expires: [272, 104, 128, 34]},
  },
  resident: {
    tint: '#E4F0E6',
    band: '#2C6E4F',
    ink: '#24443A',
    heading: 'Permanent resident',
    hasPhoto: true,
    zones: {authority: [146, 196, 218, 34], number: [146, 104, 150, 34], expires: [146, 150, 150, 34]},
  },
  permit: {
    tint: '#F6E9E4',
    band: '#8A3D4E',
    ink: '#4A2A33',
    heading: 'Employment authorization',
    hasPhoto: true,
    zones: {authority: [146, 196, 218, 34], number: [146, 104, 150, 34], expires: [146, 150, 150, 34]},
  },
  license: {
    tint: '#E6EFF8',
    band: '#2B65A8',
    ink: '#21364F',
    heading: 'Driver license',
    hasPhoto: true,
    zones: {authority: [146, 196, 218, 34], number: [146, 58, 128, 34], expires: [282, 58, 118, 34]},
  },
  school: {
    tint: '#F3F0E2',
    band: '#8B6A1E',
    ink: '#453A1E',
    heading: 'Student ID',
    hasPhoto: true,
    zones: {authority: [146, 196, 218, 34], number: [146, 104, 150, 34], expires: [146, 150, 150, 34]},
  },
  ssn: {
    tint: '#E3EDF3',
    band: '#4C7894',
    ink: '#23404F',
    heading: 'Social Security',
    hasPhoto: false,
    zones: {authority: [86, 208, 248, 34], number: [110, 92, 200, 42]},
  },
  birth: {
    tint: '#F2EDF4',
    band: '#6E5583',
    ink: '#3B2F47',
    heading: 'Certificate of live birth',
    hasPhoto: false,
    zones: {authority: [86, 208, 248, 34], number: [110, 92, 200, 42]},
  },
};
const FIELD_LABEL: Record<FieldId, string> = {
  authority: 'Issued by',
  number: 'Number',
  expires: 'Expires',
};

/** A drawn stand-in for the scan, with the focused field marked. */
function DocumentArt({doc, person, active}: {doc: DocId; person: Person; active: FieldId | null}) {
  const {name} = person;
  const [hair, skin, isLong] = person.look;
  const printed = printedFor(person, doc);
  const art = ART[doc];
  const box = active ? art.zones[active] : undefined;
  return (
    <svg
      viewBox="0 0 420 264"
      role="img"
      aria-label={\`\${DOCS[doc].name} for \${name}\`}
      fontFamily="var(--font-family-body)"
      {...stylex.props(s.art)}>
      <rect width="420" height="264" rx="14" fill={art.tint} />
      <g fill="none" stroke={art.band} strokeOpacity="0.13">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => (
          <path
            key={i}
            d={\`M0 \${66 + i * 22}C90 \${36 + i * 22} 150 \${98 + i * 22} 236 \${64 + i * 22}S360 \${40 + i * 22} 420 \${74 + i * 22}\`}
          />
        ))}
      </g>
      <path d="M0 14A14 14 0 0 1 14 0H406A14 14 0 0 1 420 14V42H0Z" fill={art.band} />
      <text x="20" y="27" fontSize="15" fontWeight="650" fill="#FFFFFF">
        {art.heading}
      </text>
      <circle cx="394" cy="21" r="9" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.5" />
      <path d="M389 21h10M394 16v10" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.5" />

      {art.hasPhoto ? (
        <>
          <clipPath id={\`photo-\${doc}\`}>
            <rect x="20" y="58" width="108" height="136" rx="6" />
          </clipPath>
          <g clipPath={\`url(#photo-\${doc})\`}>
            <rect x="20" y="58" width="108" height="136" fill="#FFFFFF" fillOpacity="0.75" />
            {isLong && <path d="M46 122c-5-36 10-50 28-50s33 14 28 50l5 34H41Z" fill={hair} />}
            <rect x="64" y="130" width="20" height="28" fill={skin} />
            <rect x="64" y="132" width="20" height="10" fill="#000000" fillOpacity="0.12" />
            <ellipse cx="74" cy="114" rx="20" ry="25" fill={skin} />
            {isLong ? (
              <path d="M53 112c0-22 11-31 21-31s21 9 21 31c-8-3-15-9-19-16-4 8-12 14-23 16Z" fill={hair} />
            ) : (
              <path d="M52 112c-3-26 9-36 23-36s24 10 21 36c-2-9-5-14-9-17-9 3-20 3-27-1-4 4-6 9-8 18Z" fill={hair} />
            )}
            <path d="M28 194c0-28 20-42 46-42s46 14 46 42Z" fill={art.band} />
          </g>
          {doc !== 'passport' && (
            <path
              d="M24 226c10-16 16-14 14-2s10 4 16-6 10-6 8 2 12 2 20-4 14 2 24-2"
              fill="none"
              stroke={art.ink}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          )}
          <text x="150" y={doc === 'license' ? 117 : 71} fontSize="11" fill={art.ink} fillOpacity="0.72">
            Name
          </text>
          <text x="150" y={doc === 'license' ? 134 : 88} fontSize="15" fontWeight="600" fill={art.ink}>
            {name}
          </text>
          {doc === 'license' && (
            <>
              <text x="150" y="162" fontSize="11" fill={art.ink} fillOpacity="0.72">
                Address
              </text>
              <text x="150" y="179" fontSize="14" fill={art.ink}>
                418 Alder Street
              </text>
            </>
          )}
        </>
      ) : (
        <>
          <rect x="20" y="58" width="380" height="190" rx="8" fill="none" stroke={art.band} strokeOpacity="0.45" />
          <text x="210" y="78" fontSize="12" textAnchor="middle" fill={art.ink} fillOpacity="0.72">
            This is the record for
          </text>
          <text x="210" y="172" fontSize="20" fontWeight="600" textAnchor="middle" fill={art.ink}>
            {name}
          </text>
          <path d="M100 184h220" stroke={art.ink} strokeOpacity="0.4" />
        </>
      )}

      {(Object.keys(art.zones) as FieldId[]).map(field => {
        const [x, y, width] = art.zones[field] as Box;
        const isBig = !art.hasPhoto && field === 'number';
        const isCentered = !art.hasPhoto;
        const at = isCentered ? x + width / 2 : x + 4;
        const anchor = isCentered ? 'middle' : 'start';
        return isBig ? (
          <text key={field} x={at} y={y + 30} fontSize="26" fontWeight="650" letterSpacing="1" textAnchor="middle" fill={art.ink}>
            {printed.number}
          </text>
        ) : (
          <g key={field} textAnchor={anchor} fill={art.ink}>
            <text x={at} y={y + 13} fontSize="11" fillOpacity="0.72">
              {FIELD_LABEL[field]}
            </text>
            <text x={at} y={y + 30} fontSize="15" fontWeight="600">
              {printed[field]}
            </text>
          </g>
        );
      })}
      {doc === 'passport' && (
        <g fontFamily="var(--font-family-code)" fontSize="11.5" fill={art.ink}>
          <path d="M0 206H420V250A14 14 0 0 1 406 264H14A14 14 0 0 1 0 250Z" fill="#FFFFFF" fillOpacity="0.72" />
          <text x="20" y="228" textLength="380">
            {\`P<USA\${name.split(' ')[1].toUpperCase()}<<\${name.split(' ')[0].toUpperCase()}\`.padEnd(44, '<')}
          </text>
          <text x="20" y="247" textLength="380">
            {'X482019374USA9208146F3103142'.padEnd(43, '<')}8
          </text>
        </g>
      )}
      {box && (
        <rect x={box[0] - 4} y={box[1] - 2} width={box[2]} height={box[3] + 3} rx="6" {...stylex.props(s.zone)} />
      )}
    </svg>
  );
}

function Track({stops}: {stops: Stop[]}) {
  return (
    <ol aria-label="Deadline" {...stylex.props(s.track)}>
      {stops.map(stop => (
        <li key={stop.day} aria-current={stop.state === 'now' ? 'date' : undefined} {...stylex.props(s.stop)}>
          <span
            aria-hidden="true"
            {...stylex.props(s.bar, stop.state === 'past' && s.barPast, stop.state === 'due' && s.barDue)}>
            {stop.state === 'now' && <span {...stylex.props(s.half)} />}
          </span>
          <span {...stylex.props(s.stopDay)}>{stop.day}</span>
          <span {...stylex.props(s.stopNote)}>{stop.note}</span>
        </li>
      ))}
    </ol>
  );
}

function FieldMatch({match}: {match: Match}) {
  if (match === 'same') {
    return (
      <span {...stylex.props(s.match, s.ok)}>
        <Icon icon={CheckIcon} size="xsm" color="inherit" />
        Matches the document
      </span>
    );
  }
  if (match === 'different') {
    return (
      <span role="alert" {...stylex.props(s.match, s.soon)}>
        <Icon icon={CircleAlertIcon} size="xsm" color="inherit" />
        The document says something else
      </span>
    );
  }
  return <span {...stylex.props(s.match)}>Copy this from the document</span>;
}

function DocumentPair({
  doc,
  person,
  isLocked,
  onEntry,
}: {
  doc: DocId;
  person: Person;
  isLocked: boolean;
  onEntry: (doc: DocId, field: FieldId, value: string) => void;
}) {
  const [active, setActive] = useState<FieldId | null>(null);
  const entry = person.entries[doc] ?? {};
  const labelOf = (field: FieldId) =>
    field === 'number' ? DOCS[doc].numberLabel : field === 'authority' ? 'Issued by' : 'Expires';
  return (
    <div {...stylex.props(s.pair)}>
      <div {...stylex.props(s.desk)}>
        <DocumentArt doc={doc} person={person} active={isLocked ? null : active} />
      </div>
      {isLocked ? (
        <dl {...stylex.props(s.record)}>
          {fieldsOf(doc).map(field => (
            <div key={field} {...stylex.props(s.recordRow)}>
              <dt {...stylex.props(s.sub)}>{labelOf(field)}</dt>
              <dd {...stylex.props(s.recordValue)}>{entry[field]}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div {...stylex.props(s.fields)}>
          {fieldsOf(doc).map(field => (
            <div
              key={field}
              onFocus={() => setActive(field)}
              onBlur={() => setActive(null)}
              {...stylex.props(s.field)}>
              <TextInput
                label={labelOf(field)}
                width="100%"
                value={entry[field] ?? ''}
                placeholder={field === 'expires' ? 'MM/DD/YYYY' : undefined}
                onChange={value => onEntry(doc, field, value)}
              />
              <FieldMatch match={compare(person, doc, field)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Verdict({person}: {person: Person}) {
  const first = person.name.split(' ')[0];
  if (person.everify === 'authorized') {
    return (
      <div role="status" {...stylex.props(s.verdict, s.verdictOk)}>
        <span {...stylex.props(s.verdictIcon, s.ok)}>
          <Icon icon={CheckIcon} size="sm" color="inherit" />
        </span>
        <div>
          <span {...stylex.props(s.verdictTitle)}>{first} is allowed to work</span>
          Case <span {...stylex.props(s.caseNumber)}>{person.caseNumber}</span> is closed.
        </div>
      </div>
    );
  }
  if (person.everify === 'checking') {
    return (
      <div role="status" {...stylex.props(s.verdict)}>
        <span {...stylex.props(s.verdictIcon)}>
          <Spinner size="sm" aria-label="Checking" />
        </span>
        <div>
          <span {...stylex.props(s.verdictTitle)}>Checking with Social Security</span>
          Most answers come back in a few seconds.
        </div>
      </div>
    );
  }
  if (person.everify === 'contested') {
    return (
      <div role="status" {...stylex.props(s.verdict)}>
        <span {...stylex.props(s.verdictIcon)}>
          <Icon icon={CheckIcon} size="sm" color="inherit" />
        </span>
        <div>
          <span {...stylex.props(s.verdictTitle)}>{first} has until August 18 to visit Social Security</span>
          He keeps working and gets paid as usual until the case closes.
        </div>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.verdict)}>
      <span {...stylex.props(s.verdictIcon)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.6 2.5" />
        </svg>
      </span>
      <div>
        <span {...stylex.props(s.verdictTitle)}>Not checked yet</span>
        The case opens when you sign. It has to be open by {person.track[3]?.day ?? 'the deadline'}.
      </div>
    </div>
  );
}

// ============= RECORD =============

interface RecordProps {
  person: Person;
  onChange: (patch: Partial<Person>) => void;
  onSign: () => void;
  onBack?: () => void;
}

function RecordView({person, onChange, onSign, onBack}: RecordProps) {
  const [hasSeen, setHasSeen] = useState(false);
  const [isGenuine, setIsGenuine] = useState(false);
  const first = person.name.split(' ')[0];
  const isLocked = person.signedOn !== undefined;
  const isMismatch = person.kind === 'mismatch' && person.everify === 'mismatch';
  const usesListA = DOCS[person.docs[0]].list === 'A';

  const fields = person.docs.flatMap(doc =>
    fieldsOf(doc).map(field => compare(person, doc, field)),
  );
  const blank = fields.filter(match => match === 'empty').length;
  const wrong = fields.filter(match => match === 'different').length;
  const needsChecks = person.kind !== 'correction';
  let hint = 'Everything matches. Ready to sign.';
  if (wrong > 0) hint = \`\${wrong} \${wrong === 1 ? 'field differs' : 'fields differ'} from the document\`;
  else if (blank > 0) hint = \`\${blank} \${blank === 1 ? 'field' : 'fields'} left to fill in\`;
  else if (needsChecks && !(hasSeen && isGenuine)) hint = 'Confirm both statements to sign';
  const isReady = wrong === 0 && blank === 0 && (!needsChecks || (hasSeen && isGenuine));

  const setEntry = (doc: DocId, field: FieldId, value: string) =>
    onChange({entries: {...person.entries, [doc]: {...person.entries[doc], [field]: value}}});

  const documents: ReactNode = (
    <>
      {person.kind === 'section2' && !isLocked && (
        <div {...stylex.props(s.chooser)}>
          <SegmentedControl
            label="Which documents"
            value={usesListA ? 'A' : 'BC'}
            onChange={value => onChange({docs: value === 'A' ? ['passport'] : ['license', 'ssn']})}>
            <SegmentedControlItem value="A" label="One from List A" />
            <SegmentedControlItem value="BC" label="One each from B and C" />
          </SegmentedControl>
          {person.docs.map((doc, index) => (
            <Selector
              key={DOCS[doc].list}
              label={\`List \${DOCS[doc].list} document\`}
              isLabelHidden
              width={208}
              value={doc}
              options={optionsFor(DOCS[doc].list)}
              onChange={value =>
                onChange({docs: person.docs.map((d, i) => (i === index ? (value as DocId) : d))})
              }
            />
          ))}
        </div>
      )}
      {person.docs.map(doc => (
        <DocumentPair key={doc} doc={doc} person={person} isLocked={isLocked} onEntry={setEntry} />
      ))}
      {needsChecks && !isLocked && (
        <div {...stylex.props(s.checks)}>
          <CheckboxInput
            label={
              person.isRemote
                ? \`I compared the originals with the copies on a live video call\`
                : \`I held the original\${person.docs.length > 1 ? 's' : ''}, not a copy\`
            }
            value={hasSeen}
            onChange={setHasSeen}
          />
          <CheckboxInput
            label={\`\${person.docs.length > 1 ? 'They look' : 'It looks'} genuine and \${person.docs.length > 1 ? 'belong' : 'belongs'} to \${first}\`}
            value={isGenuine}
            onChange={setIsGenuine}
          />
        </div>
      )}
    </>
  );

  return (
    <div {...stylex.props(s.main)}>
      <div {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.column)}>
          {onBack && (
            <div style={{marginBlockEnd: 8, marginInlineStart: -10}}>
              <Button
                label="Everyone"
                variant="ghost"
                size="sm"
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={onBack}
              />
            </div>
          )}
          <div {...stylex.props(s.titleRow)}>
            <div>
              <h2 {...stylex.props(s.title)}>{person.name}</h2>
              <span {...stylex.props(s.job)}>{person.job}</span>
            </div>
            {!isLocked || isMismatch ? (
              <span {...stylex.props(s.dueBig, person.isSoon && s.soon)}>{person.due}</span>
            ) : null}
          </div>
          {person.track.length > 0 && (!isLocked || isMismatch) && <Track stops={person.track} />}

          {isMismatch && (
            <section {...stylex.props(s.section)}>
              <h3 {...stylex.props(s.sectionTitle)}>The names don’t match</h3>
              <p {...stylex.props(s.intro)}>{person.intro} He may have changed it, or it may be a typo.</p>
              <div {...stylex.props(s.names)}>
                <div {...stylex.props(s.nameBox)}>
                  <span {...stylex.props(s.sub)}>On his form</span>
                  <span {...stylex.props(s.nameText)}>
                    Luis <span {...stylex.props(s.diff)}>Ortega</span>
                  </span>
                </div>
                <div {...stylex.props(s.nameBox)}>
                  <span {...stylex.props(s.sub)}>At Social Security</span>
                  <span {...stylex.props(s.nameText)}>
                    Luis <span {...stylex.props(s.diff)}>Ortega Ruiz</span>
                  </span>
                </div>
              </div>
              <div {...stylex.props(s.verdict, s.verdictSoon)}>
                <span {...stylex.props(s.verdictIcon, s.soon)}>
                  <Icon icon={CircleAlertIcon} size="sm" color="inherit" />
                </span>
                <div>
                  <span {...stylex.props(s.verdictTitle)}>Luis decides what happens next</span>
                  Talk to him in private and give him the notice. You can’t change his pay, hours, or
                  training while the case is open.
                </div>
              </div>
            </section>
          )}

          {(person.kind === 'section2' || (person.kind !== 'correction' && isLocked)) && !isMismatch && isLocked && (
            <section {...stylex.props(s.section)}>
              <h3 {...stylex.props(s.sectionTitle)}>E-Verify</h3>
              <Verdict person={person} />
            </section>
          )}

          <section {...stylex.props(s.section)}>
            <h3 {...stylex.props(s.sectionTitle)}>
              {isLocked
                ? \`Signed \${person.signedOn}\`
                : person.kind === 'correction'
                  ? 'Fill in the blank'
                  : person.kind === 'reverify'
                    ? 'The new permit'
                    : person.docs.length > 1
                      ? 'Check the documents'
                      : 'Check the document'}
            </h3>
            {!isMismatch && (
              <p {...stylex.props(s.intro)}>
                {isLocked && person.kind !== 'finished'
                  ? \`You checked these details against \${person.docs.length > 1 ? 'the originals' : 'the original'}.\`
                  : person.intro}
              </p>
            )}
            {documents}
          </section>

          {person.kind === 'section2' && !isLocked && (
            <section {...stylex.props(s.section)}>
              <h3 {...stylex.props(s.sectionTitle)}>E-Verify</h3>
              <Verdict person={person} />
            </section>
          )}
        </div>
      </div>
      {isMismatch && (
        <div {...stylex.props(s.foot)}>
          <div {...stylex.props(s.footInner)}>
            <span {...stylex.props(s.footNote)}>What did Luis decide?</span>
            <div {...stylex.props(s.footActions)}>
              <Button label="He won’t contest" onClick={() => onChange({kind: 'finished', need: 'Case closed, not contested', due: 'Today', isSoon: false, everify: 'skipped'})} />
              <Button
                label="He’ll contest it"
                variant="primary"
                onClick={() => onChange({everify: 'contested', need: 'Visiting Social Security', due: 'By Aug 18', isSoon: false})}
              />
            </div>
          </div>
        </div>
      )}
      {!isLocked && (
        <div {...stylex.props(s.foot)}>
          <div {...stylex.props(s.footInner)}>
            <span aria-live="polite" {...stylex.props(s.footNote, wrong > 0 && s.soon)}>
              {hint}
            </span>
            <div {...stylex.props(s.footActions)}>
              <Button
                label={ACTION[person.kind]}
                variant="primary"
                size="lg"
                isDisabled={!isReady}
                onClick={onSign}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

const isDone = (person: Person) =>
  person.signedOn !== undefined && person.everify !== 'mismatch' && person.everify !== 'contested';

export default function HrI9Compliance() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isMid = useMediaQuery('(max-width: 999px)');
  const [people, setPeople] = useState(PEOPLE);
  const [selectedId, setSelectedId] = useState('ava');
  const [isReading, setIsReading] = useState(false);
  const [query, setQuery] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const words = query.trim().toLowerCase();
  const found = people.filter(person => \`\${person.name} \${person.job}\`.toLowerCase().includes(words));
  const waiting = found.filter(person => !isDone(person));
  const finished = found.filter(isDone);
  const openCount = people.filter(person => !isDone(person)).length;
  const soonCount = people.filter(person => !isDone(person) && person.due === 'Due tomorrow').length;
  const selected = people.find(person => person.id === selectedId) ?? people[0];

  const update = (id: string, patch: Partial<Person>) =>
    setPeople(list => list.map(person => (person.id === id ? {...person, ...patch} : person)));

  const sign = (person: Person) => {
    const done = {signedOn: 'today', due: 'Today', isSoon: false};
    if (person.kind !== 'section2') {
      update(person.id, {
        ...done,
        need: person.kind === 'correction' ? 'Corrected' : 'Permit good until Sep 2028',
      });
      return;
    }
    update(person.id, {...done, everify: 'checking', need: 'Checking with E-Verify'});
    timer.current = setTimeout(
      () => update(person.id, {everify: 'authorized', need: 'Allowed to work'}),
      1400,
    );
  };

  const group = (title: string, list: Person[]) =>
    list.length > 0 && (
      <section>
        <h2 {...stylex.props(s.groupTitle)}>{title}</h2>
        <ul {...stylex.props(s.rows)}>
          {list.map(person => {
            const isOn = !isPhone && person.id === selectedId;
            return (
              <li key={person.id}>
                <button
                  type="button"
                  aria-current={isOn ? 'true' : undefined}
                  onClick={() => {
                    setSelectedId(person.id);
                    setIsReading(true);
                  }}
                  {...stylex.props(s.row, isOn && s.rowOn)}>
                  <Avatar name={person.name} size={36} />
                  <span style={{minWidth: 0}}>
                    <span {...stylex.props(s.rowTop)}>
                      {person.name}
                      <span {...stylex.props(s.rowDue, person.isSoon && s.soon)}>{person.due}</span>
                    </span>
                    <span {...stylex.props(s.sub)}>{person.need}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );

  const search = (
    <TextInput
      label="Find a person"
      isLabelHidden
      width="100%"
      placeholder="Find a person"
      startIcon={SearchIcon}
      hasClear
      value={query}
      onChange={setQuery}
    />
  );

  const list = (
    <div {...stylex.props(s.list)}>
      {isPhone && <div {...stylex.props(s.searchPhone)}>{search}</div>}
      {found.length === 0 && (
        <EmptyState
          isCompact
          title={\`No one named “\${query.trim()}”\`}
          description="Try a last name or an office."
          actions={<Button label="Show everyone" onClick={() => setQuery('')} />}
        />
      )}
      {group('Needs you', waiting)}
      {group('Finished lately', finished)}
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
                  Work authorization
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {openCount} {openCount === 1 ? 'person needs' : 'people need'} you
                  {soonCount > 0 && <span {...stylex.props(s.soon)}>, {soonCount} by tomorrow</span>}
                </span>
              </div>
              {!isPhone && <div {...stylex.props(s.search)}>{search}</div>}
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel
              hasDivider
              width={isMid ? 280 : 328}
              padding={0}
              isScrollable={false}
              role="navigation"
              label="People">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Record" isScrollable={false}>
            {isPhone && !isReading ? (
              list
            ) : (
              <RecordView
                key={selected.id}
                person={selected}
                onChange={patch => update(selected.id, patch)}
                onSign={() => sign(selected)}
                onBack={isPhone ? () => setIsReading(false) : undefined}
              />
            )}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};