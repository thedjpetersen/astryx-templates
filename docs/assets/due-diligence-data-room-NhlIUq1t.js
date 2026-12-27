var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Due Diligence Data Room. A buyer's lawyers read every document a company has
 * shared before a deal closes, flag what could hurt it, and ask the company
 * about the rest.
 *
 * Frame: LayoutHeader (mark, deal, documents or questions, total) |
 * LayoutPanel start 256: folders with a progress ring each | LayoutContent:
 * documents, or questions | LayoutPanel end 440: the page, or the thread.
 *
 * Rings, counts and the total are all worked out from the documents, so
 * marking one moves every number that depends on it. A question asked from a
 * page lands in the question list with a link back. Pages carry the reader's
 * name as a watermark, as real data rooms do.
 *
 * Responsive contract:
 * - >=1240px: folders, list and preview side by side.
 * - 860-1239px: the folders become a selector above the list.
 * - <860px: one at a time. A document or question opens over the list with a
 *   way back.
 *
 * Fixture policy: invented company and documents, fixed text only.
 */

import {useEffect, useId, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, FlagIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

const YOU = 'Priya Khanna';
const COMPANY = 'Kestrel Labs';

type State = 'new' | 'read' | 'flagged';
type Kind = 'contract' | 'minutes' | 'filing' | 'report' | 'claim' | 'tax';

interface Finding {
  title: string;
  /** The words on the page that caused it. */
  quote: string;
  page: number;
}

interface Doc {
  id: string;
  name: string;
  folder: string;
  kind: Kind;
  pages: number;
  reader?: string;
  state: State;
  finding?: Finding;
}

const FOLDERS = ['Corporate', 'Intellectual property', 'Contracts', 'People', 'Disputes', 'Tax'];
const RUTH = 'Ruth Vega';
const DAVID = 'David Chen';

const DOCS: Doc[] = [
  {id: '1.1', name: 'Certificate of incorporation', folder: 'Corporate', kind: 'filing', pages: 18, reader: RUTH, state: 'read'},
  {id: '1.2', name: 'Bylaws', folder: 'Corporate', kind: 'filing', pages: 26, reader: RUTH, state: 'read'},
  {id: '1.3', name: 'Board minutes, 2025', folder: 'Corporate', kind: 'minutes', pages: 41, reader: RUTH, state: 'read'},
  {id: '1.4', name: 'Stockholder list', folder: 'Corporate', kind: 'report', pages: 6, reader: YOU, state: 'read'},
  {id: '1.5', name: 'Series B voting agreement', folder: 'Corporate', kind: 'contract', pages: 32, reader: YOU, state: 'read'},
  {id: '2.1', name: 'Patent list', folder: 'Intellectual property', kind: 'report', pages: 4, reader: DAVID, state: 'read'},
  {
    id: '2.2',
    name: 'Kraus consulting agreement',
    folder: 'Intellectual property',
    kind: 'contract',
    pages: 11,
    reader: DAVID,
    state: 'flagged',
    finding: {
      title: 'Kraus still owns the ranking code he wrote',
      quote: 'Consultant grants the Company a license to use the Work. Title to the Work stays with Consultant until a separate assignment is signed.',
      page: 4,
    },
  },
  {id: '2.3', name: 'Employee invention assignments', folder: 'Intellectual property', kind: 'contract', pages: 58, reader: DAVID, state: 'read'},
  {id: '2.4', name: 'Open source report', folder: 'Intellectual property', kind: 'report', pages: 22, state: 'new'},
  {id: '2.5', name: 'Trademark filings', folder: 'Intellectual property', kind: 'report', pages: 9, state: 'new'},
  {
    id: '3.1',
    name: 'Skylark Cloud agreement',
    folder: 'Contracts',
    kind: 'contract',
    pages: 34,
    reader: YOU,
    state: 'new',
    finding: {
      title: 'Skylark can leave if Kestrel is sold',
      quote: 'Provider may end this Agreement on ten days’ notice if more than half of Customer’s voting shares change hands.',
      page: 14,
    },
  },
  {id: '3.2', name: 'Larchpay agreement', folder: 'Contracts', kind: 'contract', pages: 27, reader: YOU, state: 'read'},
  {
    id: '3.3',
    name: 'Corvid Metrics agreement',
    folder: 'Contracts',
    kind: 'contract',
    pages: 19,
    reader: YOU,
    state: 'flagged',
    finding: {
      title: 'Kestrel cannot use another analytics company',
      quote: 'During the Term Customer will not buy a similar service from any other company.',
      page: 7,
    },
  },
  {id: '3.4', name: 'Austin office lease', folder: 'Contracts', kind: 'contract', pages: 46, reader: RUTH, state: 'read'},
  {id: '3.5', name: 'Northline Retail order form', folder: 'Contracts', kind: 'contract', pages: 5, state: 'new'},
  {id: '3.6', name: 'Harbor Foods order form', folder: 'Contracts', kind: 'contract', pages: 5, state: 'new'},
  {id: '3.7', name: 'Silver Street Bank loan', folder: 'Contracts', kind: 'contract', pages: 38, reader: YOU, state: 'new'},
  {id: '4.1', name: 'Employee list', folder: 'People', kind: 'report', pages: 7, reader: DAVID, state: 'read'},
  {id: '4.2', name: 'Offer letter, Dana Whitlock', folder: 'People', kind: 'contract', pages: 6, reader: DAVID, state: 'read'},
  {
    id: '4.3',
    name: 'Stock option plan',
    folder: 'People',
    kind: 'contract',
    pages: 29,
    reader: DAVID,
    state: 'flagged',
    finding: {
      title: 'All options vest at once on a sale',
      quote: 'If the Company is sold, every unvested Option becomes exercisable in full on the day of the sale.',
      page: 12,
    },
  },
  {id: '4.4', name: 'Benefits summary', folder: 'People', kind: 'report', pages: 12, state: 'new'},
  {id: '5.1', name: 'Corvid complaint, draft', folder: 'Disputes', kind: 'claim', pages: 24, reader: RUTH, state: 'read'},
  {id: '5.2', name: 'Letter from a former engineer', folder: 'Disputes', kind: 'claim', pages: 2, reader: RUTH, state: 'read'},
  {id: '6.1', name: 'Federal return, 2024', folder: 'Tax', kind: 'tax', pages: 64, state: 'new'},
  {id: '6.2', name: 'Sales tax review', folder: 'Tax', kind: 'tax', pages: 15, state: 'new'},
  {id: '6.3', name: 'R&D credit study', folder: 'Tax', kind: 'tax', pages: 31, reader: RUTH, state: 'read'},
];

type Stage = 'waiting' | 'answered' | 'closed';

interface Message {
  from: string;
  date: string;
  text: string;
}
interface Question {
  id: string;
  doc: string;
  stage: Stage;
  /** Set when the company has gone past the agreed date. */
  late?: string;
  messages: Message[];
}

const QUESTIONS: Question[] = [
  {
    id: 'q1',
    doc: '2.2',
    stage: 'waiting',
    late: '2 days late',
    messages: [{from: DAVID, date: '8 July', text: 'Has Mr. Kraus signed the separate assignment that section 4 mentions?'}],
  },
  {
    id: 'q2',
    doc: '4.3',
    stage: 'answered',
    messages: [
      {from: DAVID, date: '9 July', text: 'How many options are still unvested?'},
      {from: 'Dana Whitlock', date: '14 July', text: '412,000 across 38 people. The board can change this before the sale with a simple vote.'},
    ],
  },
  {
    id: 'q3',
    doc: '1.4',
    stage: 'answered',
    messages: [
      {from: YOU, date: '10 July', text: 'The list shows 9,840,000 shares, and the charter allows 9,500,000. Which is right?'},
      {from: 'Tom Okonkwo', date: '13 July', text: 'The charter was amended in May. The new filing is now in the Corporate folder.'},
    ],
  },
  {
    id: 'q4',
    doc: '6.2',
    stage: 'waiting',
    messages: [{from: RUTH, date: '14 July', text: 'Which states is Kestrel registered in for sales tax?'}],
  },
  {
    id: 'q5',
    doc: '3.4',
    stage: 'closed',
    messages: [
      {from: RUTH, date: '2 July', text: 'Does the landlord have to agree to a change of owner?'},
      {from: 'Tom Okonkwo', date: '6 July', text: 'No. Section 21 only covers a move to a new tenant.'},
    ],
  },
];

/** Stand-in page text by kind of document. Pages take turns through these. */
const TEXT: Record<Kind, [string, string][]> = {
  contract: [
    ['Payment', 'Invoices are due thirty days after they arrive. Late amounts earn interest of one percent a month until they are paid.'],
    ['Term', 'This Agreement begins on the date both parties sign and continues for the period on the cover page.'],
    ['Confidentiality', 'Each party will protect the other’s information with the care it uses for its own and will share it only with people who need it.'],
    ['Notices', 'Notices must be in writing and sent to the address on the cover page. They count from the day they arrive.'],
    ['Insurance', 'Each party will keep the insurance that a careful company of its size would carry.'],
    ['Whole agreement', 'This document replaces every earlier promise between the parties about the same subject.'],
    ['Changes', 'A change to this Agreement counts only if both parties sign it.'],
  ],
  minutes: [
    ['Attendance', 'All five directors joined by video. The secretary confirmed that enough of them were present to vote.'],
    ['Budget', 'The directors approved the budget for the next quarter without changes.'],
    ['Hiring', 'Ms. Whitlock reported nine new hires and two open roles in support.'],
    ['Next meeting', 'The directors will meet again on the second Tuesday of the month.'],
    ['Product', 'Mr. Okonkwo showed the Atlas release and answered questions about timing.'],
  ],
  filing: [
    ['Name', 'The name of the corporation is Kestrel Labs, Inc.'],
    ['Purpose', 'The corporation may carry on any lawful business.'],
    ['Office', 'Its registered office is in the city of Wilmington, in the county of New Castle.'],
    ['Shares', 'The corporation may issue common stock and preferred stock with a par value of $0.0001 a share.'],
    ['Directors', 'The board has five seats. A director serves until the next yearly meeting.'],
  ],
  claim: [
    ['Who we are', 'The writer worked with Kestrel Labs and has kept copies of the messages described here.'],
    ['What happened', 'In February the two sides disagreed about work that had been done and money that was owed for it.'],
    ['What was promised', 'Both sides had agreed in writing on what would be delivered and when.'],
    ['What is asked', 'The writer asks for the amount owed, with interest, and for an answer within thirty days.'],
    ['Records', 'Emails and invoices from January to March are attached in date order.'],
  ],
  tax: [
    ['Period', 'These figures cover the year from 1 January to 31 December 2024.'],
    ['Income', 'Income is reported when a customer is billed, less any refunds made in the same year.'],
    ['Credits', 'Credits claimed for research are listed by project, with the hours each engineer worked.'],
    ['Payments', 'Four payments were made during the year. The last one was sent on 15 December.'],
    ['Prepared by', 'An outside accountant prepared this document from the company’s records.'],
  ],
  report: [
    ['Summary', 'This report covers the year that ended on 31 December 2025 and was prepared by the finance team.'],
    ['Method', 'Figures come from the company’s own records and were checked against bank statements.'],
    ['Results', 'We found no differences large enough to change the totals on the first page.'],
    ['Open items', 'Two entries from November are still being confirmed with the supplier.'],
    ['Contact', 'Questions about this report go to finance at Kestrel Labs.'],
  ],
};

// ============= MODEL =============

function docOf(docs: Doc[], id: string): Doc {
  return docs.find(doc => doc.id === id) ?? docs[0];
}
function readCount(docs: Doc[]): number {
  return docs.filter(doc => doc.state !== 'new').length;
}
/** Three numbered sections for a page, different on each one. */
function pageText(doc: Doc, page: number): {number: number; title: string; text: string}[] {
  const pool = TEXT[doc.kind];
  return [0, 1, 2].map(index => {
    const place = ((page - 1) * 3 + index) % pool.length;
    return {number: (page - 1) * 3 + index + 1, title: pool[place][0], text: pool[place][1]};
  });
}
const STAGE_NAME: Record<Stage, string> = {waiting: \`Waiting for \${COMPANY}\`, answered: 'Answered, needs your check', closed: 'Closed'};
const STAGES: Stage[] = ['answered', 'waiting', 'closed'];

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282C)',
  '--color-text-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-icon-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--cw-soft': 'light-dark(#DFECEF, #1D3235)',
  '--cw-done': 'light-dark(#0B6B3A, #83DEA8)',
  '--cw-flag': 'light-dark(#B4500F, #FFB07A)',
  '--cw-flag-bg': 'light-dark(#FDE9D9, #452C1A)',
  '--cw-sheet': 'light-dark(#FFFFFF, #26272A)',
} as CSSProperties;

const PHONE = '@media (max-width: 859px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-body)',
  },
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  // ---- header ----
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 30, height: 30, flexShrink: 0},
  title: {flex: 1, minWidth: 0},
  titleName: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600},
  tabs: {width: {default: 'auto', [PHONE]: '100%'}, order: {default: 0, [PHONE]: 1}},
  total: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minWidth: {default: 196, [PHONE]: 0}, justifyContent: 'flex-end'},
  // ---- folders ----
  folders: {display: 'grid', gap: 2, paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-3)'},
  folder: {
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 56,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  on: {backgroundColor: 'var(--cw-soft)'},
  folderText: {display: 'grid', minWidth: 0},
  strong: {fontWeight: 600},
  ring: {width: 34, height: 34, display: 'block'},
  ringSmall: {width: 22, height: 22},
  arc: {transitionProperty: 'stroke-dasharray', transitionDuration: {default: '320ms', [CALM]: '0ms'}},
  // ---- list ----
  middle: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)', paddingBlock: 'var(--spacing-4)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  search: {flex: 1, minWidth: 160},
  rows: {flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingInline: 'var(--spacing-2)', paddingBlockEnd: 'var(--spacing-5)'},
  group: {margin: 0, paddingInline: 'var(--spacing-3)', paddingBlockStart: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-1)', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  groupFirst: {paddingBlockStart: 0},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '32px minmax(0, 1fr) 72px 28px 20px', [PHONE]: '32px minmax(0, 1fr) 20px'},
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 48,
    paddingBlock: 6,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '21px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
    scrollMarginBlock: 12,
  },
  rowText: {display: 'grid', minWidth: 0},
  flagText: {fontSize: 13, lineHeight: '18px', color: 'var(--cw-flag)'},
  wideOnly: {display: {default: 'block', [PHONE]: 'none'}},
  end: {textAlign: 'end'},
  done: {display: 'grid', color: 'var(--cw-done)'},
  flag: {display: 'grid', color: 'var(--cw-flag)'},
  // ---- questions ----
  ask: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 60,
  },
  late: {color: 'var(--cw-flag)', fontWeight: 500},
  // ---- preview ----
  side: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  sideBody: {flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  sideTop: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-3)'},
  sideName: {margin: 0, flex: 1, minWidth: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  pager: {display: 'flex', alignItems: 'center', flexShrink: 0},
  pageCount: {minWidth: 60, textAlign: 'center'},
  finding: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    minHeight: 48,
    paddingBlock: 'var(--spacing-2)',
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--cw-flag-bg)',
    fontWeight: 600,
    lineHeight: '20px',
  },
  sheet: {
    position: 'relative',
    minHeight: 480,
    paddingBlock: 36,
    paddingInline: 34,
    borderRadius: 4,
    backgroundColor: 'var(--cw-sheet)',
    boxShadow: 'var(--shadow-med)',
    overflow: 'hidden',
    fontFamily: SERIF,
  },
  water: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'},
  waterText: {fill: 'var(--color-text-primary)', opacity: 0.09, fontFamily: 'var(--font-family-body)', fontSize: 15, fontWeight: 600},
  sheetTitle: {fontFamily: SERIF, margin: 0, marginBlockEnd: 'var(--spacing-4)', fontSize: 19, lineHeight: '26px', fontWeight: 700, textAlign: 'center', textWrap: 'balance'},
  sheetPart: {fontFamily: SERIF, margin: 0, marginBlockEnd: 'var(--spacing-3)', fontSize: 15, lineHeight: '24px'},
  sheetMark: {backgroundColor: 'var(--cw-flag-bg)', boxShadow: '-3px 0 0 var(--cw-flag)', paddingBlock: 'var(--spacing-1)', paddingInline: 'var(--spacing-2)', marginInline: 'calc(-1 * var(--spacing-2))'},
  sheetFoot: {position: 'absolute', insetInline: 0, insetBlockEnd: 14, textAlign: 'center', fontSize: 13, color: 'var(--color-text-secondary)'},
  foot: {
    display: 'grid',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  buttons: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)'},
  spring: {flex: 1},
  // ---- thread ----
  message: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 'var(--spacing-3)'},
  messageText: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '23px'},
  docLink: {
    justifySelf: 'start',
    paddingBlock: 2,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'var(--color-accent)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 500,
    textAlign: 'start',
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: RING,
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="8" fill="var(--color-accent)" />
      <path d="M20.5 10.6A7 7 0 1 0 20.5 19.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="15.6" cy="15" r="2.3" fill="var(--color-on-accent)" />
    </svg>
  );
}

/** A folder's progress. The flagged share is drawn at the end of the arc. */
function Ring({docs, isSmall = false}: {docs: Doc[]; isSmall?: boolean}) {
  const around = 2 * Math.PI * 14;
  const read = docs.filter(doc => doc.state === 'read').length / docs.length;
  const flagged = docs.filter(doc => doc.state === 'flagged').length / docs.length;
  const isWhole = read === 1;
  return (
    <svg viewBox="0 0 34 34" aria-hidden {...stylex.props(s.ring, isSmall && s.ringSmall)}>
      <g fill="none" strokeWidth="4.5" transform="rotate(-90 17 17)">
        <circle cx="17" cy="17" r="14" stroke="var(--color-border-emphasized)" opacity="0.55" />
        <circle cx="17" cy="17" r="14" stroke="var(--color-accent)" strokeDasharray={\`\${around * read} \${around}\`} {...stylex.props(s.arc)} />
        <circle cx="17" cy="17" r="14" stroke="var(--cw-flag)" strokeDasharray={\`\${around * flagged} \${around}\`} strokeDashoffset={-around * read} {...stylex.props(s.arc)} />
      </g>
      {isWhole && !isSmall ? <path d="m11.8 17.3 3.6 3.5 6.8-7.2" fill="none" stroke="var(--color-accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /> : null}
    </svg>
  );
}

/** The reader's name across the page, so a leaked copy can be traced. */
function Watermark() {
  const id = useId();
  return (
    <svg aria-hidden {...stylex.props(s.water)}>
      <defs>
        <pattern id={id} width="230" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          <text x="0" y="24" {...stylex.props(s.waterText)}>{YOU}, 15 July</text>
          <text x="-115" y="84" {...stylex.props(s.waterText)}>{YOU}, 15 July</text>
          <text x="115" y="84" {...stylex.props(s.waterText)}>{YOU}, 15 July</text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={\`url(#\${id})\`} />
    </svg>
  );
}

function PageSheet({doc, page}: {doc: Doc; page: number}) {
  const isFindingPage = doc.finding?.page === page;
  return (
    <div {...stylex.props(s.sheet)}>
      {page === 1 ? <h3 {...stylex.props(s.sheetTitle)}>{doc.name}</h3> : null}
      {pageText(doc, page).map((part, index) => (
        <div key={part.number}>
          <p {...stylex.props(s.sheetPart)}><strong>{part.number}. {part.title}.</strong> {part.text}</p>
          {isFindingPage && index === 0 && doc.finding ? <p {...stylex.props(s.sheetPart, s.sheetMark)}>{doc.finding.quote}</p> : null}
        </div>
      ))}
      <div {...stylex.props(s.sheetFoot)}>{page}</div>
      <Watermark />
    </div>
  );
}

// ============= PAGE =============

const ALL = 'All documents';

export default function DueDiligenceDataRoom() {
  const isMedium = useMediaQuery('(max-width: 1239px)');
  const isPhone = useMediaQuery('(max-width: 859px)');
  const [tab, setTab] = useState('documents');
  const [docs, setDocs] = useState(DOCS);
  const [questions, setQuestions] = useState(QUESTIONS);
  const [folder, setFolder] = useState('Contracts');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [docId, setDocId] = useState('3.1');
  const [page, setPage] = useState(14);
  const [questionId, setQuestionId] = useState('q2');
  const [draft, setDraft] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const rowsRef = useRef<HTMLDivElement>(null);

  const doc = docOf(docs, docId);
  const question = questions.find(item => item.id === questionId) ?? questions[0];
  const needle = search.trim().toLowerCase();
  const isIn = (item: Doc) => folder === ALL || item.folder === folder;
  const shown = docs.filter(item =>
    (needle === '' ? isIn(item) : \`\${item.id} \${item.name}\`.toLowerCase().includes(needle)) &&
    (filter === 'all' || (filter === 'new' ? item.state === 'new' : item.state === 'flagged')),
  );
  const toCheck = questions.filter(item => item.stage === 'answered').length;

  useEffect(() => {
    rowsRef.current?.querySelector(\`[data-doc="\${docId}"]\`)?.scrollIntoView({block: 'nearest'});
  }, [docId, folder]);

  function openDoc(id: string) {
    const next = docOf(docs, id);
    setDocId(id);
    setPage(next.finding?.page ?? 1);
    setDraft(null);
    setIsOpen(true);
  }
  function mark(state: State) {
    setDocs(all => all.map(item => (item.id === doc.id ? {...item, state, reader: item.reader ?? YOU} : item)));
  }
  function nextToRead() {
    const from = docs.indexOf(doc);
    const next = [...docs.slice(from + 1), ...docs.slice(0, from)].find(item => item.state === 'new');
    if (!next) return;
    if (folder !== ALL) setFolder(next.folder);
    openDoc(next.id);
  }
  function sendQuestion() {
    const text = draft?.trim();
    if (!text) return;
    const id = \`q\${questions.length + 1}\`;
    setQuestions(all => [{id, doc: doc.id, stage: 'waiting', messages: [{from: YOU, date: 'Today', text}]}, ...all]);
    setQuestionId(id);
    setDraft(null);
    setTab('questions');
  }
  function reply(stage: Stage, text?: string) {
    setQuestions(all => all.map(item => (item.id === question.id ? {...item, stage, late: undefined, messages: text ? [...item.messages, {from: YOU, date: 'Today', text}] : item.messages} : item)));
    setDraft(null);
  }
  function switchTab(next: string) {
    setTab(next);
    setDraft(null);
    setIsOpen(false);
  }

  const back = isPhone ? (
    <div><Button variant="ghost" label={tab === 'documents' ? 'All documents' : 'All questions'} icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsOpen(false)} /></div>
  ) : null;

  const documentList = (
    <div {...stylex.props(s.middle)}>
      <div {...stylex.props(s.tools)}>
        {isMedium ? (
          <Selector label="Folder" isLabelHidden width={isPhone ? '100%' : 220} value={folder} onChange={setFolder} options={[ALL, ...FOLDERS].map(name => ({value: name, label: name}))} />
        ) : null}
        <div {...stylex.props(s.search)}>
          <TextInput label="Find a document" isLabelHidden placeholder="Find a document" startIcon={SearchIcon} value={search} onChange={setSearch} hasClear />
        </div>
        <SegmentedControl label="Show" value={filter} onChange={setFilter}>
          <SegmentedControlItem value="all" label="All" />
          <SegmentedControlItem value="new" label="Unread" />
          <SegmentedControlItem value="flagged" label="Flagged" />
        </SegmentedControl>
      </div>
      <div ref={rowsRef} {...stylex.props(s.rows)}>
        {shown.length === 0 ? (
          <EmptyState
            title={needle ? 'No document matches' : filter === 'new' ? 'Everything here is read' : 'Nothing is flagged here'}
            description={needle ? \`Nothing in the data room is called “\${search.trim()}”.\` : 'Pick another folder to go on.'}
            actions={<Button variant="secondary" label="Show all documents" onClick={() => { setSearch(''); setFilter('all'); setFolder(ALL); }} />}
          />
        ) : null}
        {FOLDERS.map(name => {
          const rows = shown.filter(item => item.folder === name);
          if (rows.length === 0) return null;
          return (
            <section key={name}>
              {folder === ALL || needle ? <h2 {...stylex.props(s.group)}>{name}</h2> : null}
              {rows.map(item => {
                const isOn = item.id === docId && !isPhone;
                return (
                  <button key={item.id} type="button" data-doc={item.id} aria-pressed={isOn} onClick={() => openDoc(item.id)} {...stylex.props(s.row, isOn && s.on)}>
                    <span {...stylex.props(s.quiet, s.num)}>{item.id}</span>
                    <span {...stylex.props(s.rowText)}>
                      <span {...stylex.props(s.cut, item.state === 'new' && s.strong)}>{item.name}</span>
                      {item.finding ? <span {...stylex.props(s.flagText, s.cut)}>{item.finding.title}</span> : null}
                    </span>
                    <span {...stylex.props(s.quiet, s.num, s.wideOnly, s.end)}>{item.pages} pages</span>
                    <span {...stylex.props(s.wideOnly)}>{item.reader ? <Avatar name={item.reader} size={24} tooltip={item.reader} /> : null}</span>
                    {item.state === 'new' ? <span /> : (
                      <span {...stylex.props(item.state === 'read' ? s.done : s.flag)}>
                        <Icon icon={item.state === 'read' ? CheckIcon : FlagIcon} size="sm" color="inherit" label={item.state === 'read' ? 'Read' : 'Flagged'} />
                      </span>
                    )}
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );

  const preview: ReactNode = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideBody)}>
        {back}
        <div {...stylex.props(s.sideTop)}>
          <h2 {...stylex.props(s.sideName)}>{doc.name}</h2>
          <div {...stylex.props(s.pager)}>
            <IconButton size="sm" variant="ghost" label="Previous page" icon={<Icon icon={ChevronLeftIcon} size="sm" />} isDisabled={page === 1} onClick={() => setPage(page - 1)} />
            <span {...stylex.props(s.quiet, s.num, s.pageCount)}>{page} of {doc.pages}</span>
            <IconButton size="sm" variant="ghost" label="Next page" icon={<Icon icon={ChevronRightIcon} size="sm" />} isDisabled={page === doc.pages} onClick={() => setPage(page + 1)} />
          </div>
        </div>
        {doc.finding ? (
          <div {...stylex.props(s.finding)}>
            <span {...stylex.props(s.flag)}><Icon icon={FlagIcon} size="sm" color="inherit" /></span>
            {doc.finding.title}
            {page === doc.finding.page ? <span /> : <Button size="sm" variant="ghost" label={\`Page \${doc.finding.page}\`} onClick={() => setPage(doc.finding?.page ?? 1)} />}
          </div>
        ) : null}
        <PageSheet doc={doc} page={page} />
      </div>
      <div {...stylex.props(s.foot)}>
        {draft === null ? (
          <div {...stylex.props(s.buttons)}>
            <Button variant={doc.state === 'read' ? 'secondary' : 'primary'} label={doc.state === 'read' ? 'Mark unread' : 'Mark read'} onClick={() => mark(doc.state === 'read' ? 'new' : 'read')} />
            <Button variant="secondary" label={doc.state === 'flagged' ? 'Remove flag' : 'Flag'} onClick={() => mark(doc.state === 'flagged' ? 'read' : 'flagged')} />
            <Button variant="secondary" label="Ask" onClick={() => setDraft('')} />
            <span {...stylex.props(s.spring)} />
            <Button variant="ghost" label="Next unread" isDisabled={!docs.some(item => item.state === 'new' && item.id !== doc.id)} onClick={nextToRead} />
          </div>
        ) : (
          <>
            <TextArea label={\`Ask \${COMPANY} about this document\`} rows={3} value={draft} onChange={setDraft} hasAutoFocus />
            <div {...stylex.props(s.buttons)}>
              <Button variant="primary" label="Send question" isDisabled={draft.trim() === ''} onClick={sendQuestion} />
              <Button variant="ghost" label="Cancel" onClick={() => setDraft(null)} />
            </div>
          </>
        )}
      </div>
    </div>
  );

  const questionList = (
    <div {...stylex.props(s.middle)}>
      <div {...stylex.props(s.rows)}>
        {STAGES.map(stage => {
          const rows = questions.filter(item => item.stage === stage);
          if (rows.length === 0) return null;
          return (
            <section key={stage}>
              <h2 {...stylex.props(s.group)}>{STAGE_NAME[stage]}</h2>
              {rows.map(item => {
                const isOn = item.id === question.id && !isPhone;
                const first = item.messages[0];
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => {
                      setQuestionId(item.id);
                      setDraft(null);
                      setIsOpen(true);
                    }}
                    {...stylex.props(s.row, s.ask, isOn && s.on)}>
                    <Avatar name={first.from} size={24} />
                    <span {...stylex.props(s.rowText)}>
                      <span {...stylex.props(s.cut)}>{first.text}</span>
                      <span {...stylex.props(s.quiet, s.cut)}>{docOf(docs, item.doc).name}</span>
                    </span>
                    <span {...stylex.props(s.quiet, s.num, item.late !== undefined && s.late)}>{item.late ?? first.date}</span>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );

  const thread: ReactNode = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideBody)}>
        {back}
        <button
          type="button"
          onClick={() => {
            setTab('documents');
            setFolder(docOf(docs, question.doc).folder);
            openDoc(question.doc);
          }}
          {...stylex.props(s.docLink)}>
          {question.doc} {docOf(docs, question.doc).name}
        </button>
        {question.messages.map(message => (
          <div key={\`\${message.from}\${message.date}\${message.text}\`} {...stylex.props(s.message)}>
            <Avatar name={message.from} size={32} />
            <div>
              <span {...stylex.props(s.strong)}>{message.from === YOU ? 'You' : message.from}</span> <span {...stylex.props(s.quiet)}>{message.date}</span>
              <p {...stylex.props(s.messageText)}>{message.text}</p>
            </div>
          </div>
        ))}
      </div>
      <div {...stylex.props(s.foot)}>
        {draft === null ? (
          <div {...stylex.props(s.buttons)}>
            {question.stage === 'answered' ? <Button variant="primary" label="Accept answer" onClick={() => reply('closed')} /> : null}
            {question.stage === 'closed' ? <Button variant="secondary" label="Reopen" onClick={() => reply('answered')} /> : (
              <Button variant="secondary" label={question.stage === 'answered' ? 'Ask more' : 'Send a reminder'} onClick={() => setDraft('')} />
            )}
          </div>
        ) : (
          <>
            <TextArea label={\`Message to \${COMPANY}\`} rows={3} value={draft} onChange={setDraft} hasAutoFocus />
            <div {...stylex.props(s.buttons)}>
              <Button variant="primary" label="Send" isDisabled={draft.trim() === ''} onClick={() => reply('waiting', draft.trim())} />
              <Button variant="ghost" label="Cancel" onClick={() => setDraft(null)} />
            </div>
          </>
        )}
      </div>
    </div>
  );

  const isDocuments = tab === 'documents';
  const main = isDocuments ? documentList : questionList;
  const side = isDocuments ? preview : thread;

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.title)}>
                <h1 {...stylex.props(s.titleName)}>Kestrel Labs data room</h1>
                <div {...stylex.props(s.quiet)}>Series C, closes 31 July</div>
              </div>
              <div {...stylex.props(s.tabs)}>
                <SegmentedControl label="Section" layout={isPhone ? 'fill' : 'hug'} value={tab} onChange={switchTab}>
                  <SegmentedControlItem value="documents" label="Documents" />
                  <SegmentedControlItem value="questions" label={toCheck > 0 ? \`Questions, \${toCheck} new\` : 'Questions'} />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.total)}>
                <Ring docs={docs} isSmall />
                <span {...stylex.props(s.num)}>{readCount(docs)} of {docs.length} read</span>
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          isMedium || !isDocuments ? undefined : (
            <LayoutPanel hasDivider padding={0} width={256} label="Folders">
              <nav aria-label="Folders" {...stylex.props(s.folders)}>
                {[ALL, ...FOLDERS].map(name => {
                  const inside = name === ALL ? docs : docs.filter(item => item.folder === name);
                  const isOn = name === folder && needle === '';
                  return (
                    <button key={name} type="button" aria-pressed={isOn} onClick={() => { setFolder(name); setSearch(''); }} {...stylex.props(s.folder, isOn && s.on)}>
                      <Ring docs={inside} />
                      <span {...stylex.props(s.folderText)}>
                        <span {...stylex.props(s.strong, s.cut)}>{name}</span>
                        <span {...stylex.props(s.quiet, s.num)}>{readCount(inside)} of {inside.length} read</span>
                      </span>
                    </button>
                  );
                })}
              </nav>
            </LayoutPanel>
          )
        }
        content={<LayoutContent padding={0} isScrollable={false}>{isPhone && isOpen ? side : main}</LayoutContent>}
        end={isPhone ? undefined : <LayoutPanel hasDivider padding={0} width={isMedium ? 400 : 456} isScrollable={false} label={isDocuments ? 'Preview' : 'Thread'}>{side}</LayoutPanel>}
      />
    </div>
  );
}
`;export{e as default};