var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Legal AI Assistant Workspace — an associate asks about a matter's own
 * documents, reads the passage behind every sentence, and builds a draft from
 * the parts that hold up.
 *
 * Frame: LayoutHeader (mark, matter, privilege) | LayoutPanel start 272:
 * questions and the documents an answer may use | LayoutContent: the question,
 * the answer, a pinned composer | LayoutPanel end 456: the cited page, or the
 * draft.
 *
 * Grounding is real state. Turning a document off removes the points that rest
 * on it from the next answer. Confirming or rejecting a passage changes its
 * marker in the answer, the count under it, and the warning in the draft.
 *
 * Responsive contract:
 * - >=1240px: all three columns.
 * - 900 to 1239px: the start panel moves into a drawer behind the menu button.
 * - <900px: the page and draft panel also becomes a full-width drawer.
 *
 * Container policy: rows and prose on the surface. Only the document page and
 * the composer have an edge, because both are objects.
 *
 * Fixture policy: seven documents, four written answers. All parties are
 * fictional. No clocks or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextArea} from '@astryxdesign/core/TextArea';
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  FileTextIcon,
  LockIcon,
  MenuIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type DocId = 'msa4' | 'msa3' | 'order' | 'playbook' | 'spa' | 'larch' | 'voting';

const DOCS: Array<{id: DocId; name: string; pages: number}> = [
  {id: 'msa4', name: 'Skylark MSA, version 4', pages: 31},
  {id: 'msa3', name: 'Skylark MSA, version 3', pages: 30},
  {id: 'order', name: 'Skylark order form', pages: 6},
  {id: 'playbook', name: 'Indemnity playbook', pages: 12},
  {id: 'spa', name: 'Series C purchase agreement', pages: 64},
  {id: 'larch', name: 'Larchpay payment agreement', pages: 22},
  {id: 'voting', name: 'Voting agreement, 2023', pages: 18},
];
const docOf = (id: DocId) => DOCS.find(doc => doc.id === id) as (typeof DOCS)[number];

interface Passage {
  doc: DocId;
  page: number;
  section: string;
  heading: string;
  before: string;
  quote: string;
  after: string;
}

const PASSAGES: Record<string, Passage> = {
  cap4: {
    doc: 'msa4',
    page: 18,
    section: '§ 9.2',
    heading: '9.2 Limit on liability',
    before:
      'Neither party is liable for lost profits or for indirect or consequential damages, however caused.',
    quote:
      'Except for liability arising under Section 11.2 (IP Indemnification), neither party’s aggregate liability will exceed the fees paid or payable in the twelve months before the claim.',
    after:
      'The limits in this Section 9 apply even if a remedy fails of its essential purpose. The parties agreed to them in setting the fees.',
  },
  combo: {
    doc: 'msa4',
    page: 22,
    section: '§ 11.2(b)',
    heading: '11.2 IP indemnification',
    before:
      '(a) Skylark will defend Customer against any third-party claim that the Services infringe a patent, copyright, or trade secret.',
    quote:
      '(b) Section 11.2(a) does not apply to a claim to the extent it arises from the combination of the Services with software, data, or equipment not supplied by Skylark.',
    after:
      '(c) If the Services become the subject of a claim, Skylark may modify them, replace them, or end the affected Order Form and refund prepaid fees.',
  },
  data3: {
    doc: 'msa3',
    page: 17,
    section: '§ 9.2',
    heading: '9.2 Limit on liability',
    before:
      'Neither party is liable for lost profits or for indirect or consequential damages, however caused.',
    quote:
      'The limit in this Section 9.2 does not apply to a party’s obligations under Section 11.2 (IP Indemnification) or Section 11.4 (Data Protection Indemnification).',
    after: 'The limits in this Section 9 apply even if a remedy fails of its essential purpose.',
  },
  data4: {
    doc: 'msa4',
    page: 19,
    section: '§ 9.3',
    heading: '9.3 Data protection claims',
    before: '',
    quote:
      'Liability arising under Section 11.4 (Data Protection Indemnification) will not exceed three times the fees paid or payable in the twelve months before the claim. Amounts paid under this Section 9.3 also count toward the limit in Section 9.2.',
    after:
      'This Section 9.3 applies to all claims under Section 11.4 in the aggregate, and not to each claim separately.',
  },
  credits: {
    doc: 'order',
    page: 4,
    section: '§ 5',
    heading: '5 Service credits',
    before:
      'If monthly uptime falls below 99.9%, Customer may request a credit of 10% of that month’s fees.',
    quote:
      'Service credits are Customer’s sole and exclusive remedy for any failure of the Services to be available.',
    after:
      'Customer must request a credit within thirty days after the end of the month in which the failure occurred.',
  },
  threshold: {
    doc: 'spa',
    page: 27,
    section: '§ 3.12(a)',
    heading: '3.12 Material contracts',
    before:
      'Section 3.12 of the Disclosure Schedule lists each of the following contracts to which the Company is a party:',
    quote:
      '(a) any contract that requires payments by the Company of more than $250,000 in any twelve-month period;',
    after:
      '(b) any contract that grants an exclusive license to Company intellectual property; and (c) any contract that restricts the Company from competing in any line of business.',
  },
  fees: {
    doc: 'order',
    page: 2,
    section: '§ 2',
    heading: '2 Fees and commitment',
    before: 'The initial term is thirty-six months from the Order Effective Date.',
    quote: 'Customer commits to annual fees of $412,000, invoiced yearly in advance.',
    after: 'Usage above the committed amount is billed monthly at the rates in Exhibit A.',
  },
  indemnRep: {
    doc: 'spa',
    page: 28,
    section: '§ 3.12(d)',
    heading: '3.12 Material contracts',
    before: '(c) any contract that restricts the Company from competing in any line of business;',
    quote:
      '(d) any contract under which the Company has agreed to indemnify another person without a limit on liability.',
    after:
      'The Company has made available to the Purchasers a true and complete copy of each listed contract.',
  },
  charge: {
    doc: 'larch',
    page: 9,
    section: '§ 8.2',
    heading: '8.2 Chargebacks',
    before:
      'Chargeback losses up to $50,000 in any calendar quarter are allocated under the Operating Rules.',
    quote:
      'Customer will bear all chargeback losses above $50,000 in any calendar quarter, regardless of cause or fault.',
    after:
      'Processor will report chargeback losses to Customer within ten business days after the end of each quarter.',
  },
  fraud: {
    doc: 'larch',
    page: 10,
    section: '§ 8.3',
    heading: '8.3 Fraudulent transactions',
    before: '',
    quote:
      'Losses from fraudulent transactions are borne by the party whose act, omission, or system failure caused them.',
    after: 'If Section 8.2 and this Section 8.3 conflict, Section 8.2 controls.',
  },
  drag: {
    doc: 'voting',
    page: 6,
    section: '§ 3.1',
    heading: '3.1 Sale of the company',
    before:
      'This Section 3 applies if the Board and the Requisite Holders approve a Sale of the Company.',
    quote:
      'Each Stockholder will vote all Shares in favor of the Sale of the Company and will not exercise any appraisal or dissenters’ rights.',
    after:
      '“Stockholder” means each person listed on Schedule A and each person who signs a joinder to this Agreement.',
  },
  joinder: {
    doc: 'voting',
    page: 11,
    section: '§ 7.4',
    heading: '7.4 Additional parties',
    before: '',
    quote:
      'The Company will not issue Preferred Stock to any person unless that person first signs a joinder to this Agreement.',
    after:
      'Shares transferred in breach of this Section 7.4 will not be recorded on the books of the Company.',
  },
};

interface Point {
  id: string;
  title: string;
  /** Prose with citation markers written as [[passage]]. */
  body: string;
  draft: string;
}
interface Answer {
  id: string;
  question: string;
  match: RegExp;
  lead: string;
  points: Point[];
  next: string[];
}

const ANSWERS: Answer[] = [
  {
    id: 'indemnity',
    question:
      'Which Skylark indemnities sit outside the liability cap, and did version 4 change that?',
    match: /indemn|liabil|cap\\b|carve/i,
    lead: 'Only the IP indemnity is still uncapped. Version 4 puts a limit on data protection claims that your version 3 left open.',
    points: [
      {
        id: 'ip',
        title: 'IP claims are uncapped, but cover less',
        body: 'The cap leaves out Section 11.2 in version 4.[[cap4]] The duty itself is narrower: Skylark no longer covers claims that come from combining its service with other software.[[combo]]',
        draft:
          'Skylark’s indemnity for third-party IP claims under Section 11.2 is not subject to the liability cap in Section 9.2. It excludes claims arising from combination with items not supplied by Skylark.',
      },
      {
        id: 'data',
        title: 'Data protection claims now stop at three times fees',
        body: 'Your version 3 kept these claims outside the cap.[[data3]] Version 4 limits them to three times the last twelve months of fees, and that amount also counts toward the general cap.[[data4]]',
        draft:
          'Liability for data protection claims under Section 11.4 is limited to three times the fees paid or payable in the twelve months before the claim.',
      },
      {
        id: 'credits',
        title: 'Outage claims may not reach the indemnity at all',
        body: 'The order form makes service credits the only remedy when the service is down.[[credits]]',
        draft:
          'Service credits are the sole remedy for unavailability of the Services under Section 5 of the Order Form.',
      },
    ],
    next: ['material', 'chargeback'],
  },
  {
    id: 'material',
    question: 'Does the Skylark contract belong on the material contracts schedule?',
    match: /material|schedule|disclos|threshold/i,
    lead: 'Yes. It passes the payment test, and the uncapped IP indemnity may be a second reason to list it.',
    points: [
      {
        id: 'pay',
        title: 'The yearly fee is over the threshold',
        body: 'The purchase agreement lists any contract that costs Kestrel more than $250,000 in a year.[[threshold]] Skylark’s committed fee is $412,000.[[fees]]',
        draft:
          'Skylark Cloud Master Services Agreement and Order Form No. 1, with committed annual fees of $412,000, listed under Section 3.12(a).',
      },
      {
        id: 'uncapped',
        title: 'Check whether Kestrel gives an uncapped indemnity back',
        body: 'A contract is also listed if Kestrel indemnifies someone without a limit.[[indemnRep]] The version 4 carve-out runs both ways, so this is worth a second look.[[cap4]]',
        draft:
          'The agreement may also be listed under Section 3.12(d), because the exclusion for IP indemnification in Section 9.2 applies to both parties.',
      },
    ],
    next: ['chargeback', 'indemnity'],
  },
  {
    id: 'chargeback',
    question: 'Who pays for chargebacks under the Larchpay agreement?',
    match: /charge|larch|fraud|payment/i,
    lead: 'Kestrel does, once losses pass $50,000 in a quarter, even when Larchpay’s own screening fails.',
    points: [
      {
        id: 'over',
        title: 'Everything above $50,000 a quarter is Kestrel’s',
        body: 'The clause applies regardless of cause or fault.[[charge]]',
        draft:
          'Kestrel bears all chargeback losses above $50,000 in a calendar quarter, regardless of fault.',
      },
      {
        id: 'conflict',
        title: 'The fraud clause does not help',
        body: 'Section 8.3 puts fraud losses on the party that caused them, but it gives way to Section 8.2 when the two conflict.[[fraud]]',
        draft:
          'The fault-based allocation of fraud losses in Section 8.3 is subordinate to Section 8.2.',
      },
    ],
    next: ['material', 'indemnity'],
  },
  {
    id: 'drag',
    question: 'Can we drag junior preferred holders who never signed the voting agreement?',
    match: /drag|junior|preferred|voting|sign/i,
    lead: 'Not under the contract alone. The drag-along binds holders who signed, or who later joined.',
    points: [
      {
        id: 'who',
        title: 'The promise to vote is made by signatories',
        body: 'Each “Stockholder” agrees to vote for an approved sale, and the term covers only people on Schedule A or a joinder.[[drag]]',
        draft:
          'The drag-along in Section 3.1 binds holders listed on Schedule A and those who have signed a joinder.',
      },
      {
        id: 'join',
        title: 'Kestrel promised to collect joinders',
        body: 'The company may not issue preferred stock without one.[[joinder]] Any junior holder missing a joinder is therefore a breach by Kestrel to fix before closing.',
        draft: 'Section 7.4 requires a signed joinder before any issuance of Preferred Stock.',
      },
    ],
    next: ['material', 'indemnity'],
  },
];
const answerOf = (id: string) => ANSWERS.find(answer => answer.id === id) as Answer;

const citesIn = (body: string) => [...body.matchAll(/\\[\\[(\\w+)\\]\\]/g)].map(match => match[1]);

interface Turn {
  id: string;
  question: string;
  /** Null when nothing in the selected documents answers the question. */
  answer: string | null;
  points: string[];
}
interface Thread {
  id: string;
  title: string;
  when: string;
  turns: Turn[];
}

const wholeTurn = (id: string, answer: string): Turn => ({
  id,
  question: answerOf(answer).question,
  answer,
  points: answerOf(answer).points.map(point => point.id),
});

const THREADS: Thread[] = [
  {
    id: 't1',
    title: 'Skylark indemnity and the cap',
    when: '9:42 AM',
    turns: [wholeTurn('t1a', 'indemnity')],
  },
  {
    id: 't2',
    title: 'Dragging junior preferred',
    when: 'Yesterday',
    turns: [wholeTurn('t2a', 'drag')],
  },
  {
    id: 't3',
    title: 'Larchpay chargebacks',
    when: 'Jul 13',
    turns: [wholeTurn('t3a', 'chargeback')],
  },
];

type Verdict = 'match' | 'wrong';
interface DraftLine {
  id: string;
  text: string;
  cites: string[];
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 640px)';
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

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
  '--cw-stage': 'light-dark(#EEEBE6, #131214)',
  '--cw-paper': 'light-dark(#FFFFFF, #232126)',
  '--cw-mark': 'light-dark(#FBE7A1, #5B4A14)',
  '--cw-mark-edge': 'light-dark(#D9AE1F, #D0A93A)',
  '--cw-ok': 'light-dark(#22683F, #88D5A5)',
  '--cw-ok-wash': 'light-dark(#DDF0E4, #1D3827)',
  '--cw-bad': 'light-dark(#AE2A22, #FF9F95)',
  '--cw-bad-wash': 'light-dark(#FBE5E2, #46211E)',
  '--cw-warn': 'light-dark(#845000, #EFBC6E)',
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
  privileged: {
    display: {default: 'inline-flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },

  // ---- start panel ----
  drawerHead: {padding: 'var(--spacing-4)', paddingBlockEnd: 0},
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-6)',
    padding: 'var(--spacing-4)',
  },
  sideHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  sideNote: {
    fontSize: 13,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  plain: {listStyle: 'none', margin: 0, padding: 0},
  thread: {
    display: 'block',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    paddingBlock: 8,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  threadOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  docRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    minHeight: 36,
    fontSize: 14,
  },

  // ---- conversation ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--color-background-surface)',
  },
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  column: {
    maxWidth: 664,
    marginInline: 'auto',
    boxSizing: 'content-box',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-5)'},
  },
  turn: {paddingBlockStart: {default: 40, [PHONE]: 24}, paddingBlockEnd: 'var(--spacing-6)'},
  turnLater: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  question: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: {default: 28, [PHONE]: 23},
    lineHeight: {default: '36px', [PHONE]: '31px'},
    fontWeight: 600,
    letterSpacing: '-0.012em',
    textWrap: 'balance',
  },
  lead: {
    margin: 0,
    marginBlockStart: 'var(--spacing-4)',
    fontSize: 17,
    lineHeight: '27px',
    fontWeight: 500,
    textWrap: 'pretty',
  },
  point: {marginBlockStart: 28},
  pointTitle: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  pointBody: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 16,
    lineHeight: '26px',
    color: 'var(--color-text-primary)',
    textWrap: 'pretty',
  },
  pointAction: {marginBlockStart: 4, marginInlineStart: -10},
  cite: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minWidth: 21,
    height: 20,
    marginInlineStart: 7,
    marginInlineEnd: 1,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      ':hover': {default: 'var(--color-accent-muted)', [HOVER]: 'var(--color-overlay-pressed)'},
    },
    color: 'var(--color-text-accent)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 12.5,
    lineHeight: '20px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    verticalAlign: '1px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
    '::after': {content: '""', position: 'absolute', inset: -6},
  },
  citeOk: {backgroundColor: 'var(--cw-ok-wash)', color: 'var(--cw-ok)'},
  citeBad: {
    backgroundColor: 'var(--cw-bad-wash)',
    color: 'var(--cw-bad)',
    textDecoration: 'line-through',
  },
  citeOn: {boxShadow: 'inset 0 0 0 1.5px currentColor'},
  glue: {whiteSpace: 'nowrap'},
  rejected: {
    textDecoration: 'line-through',
    textDecorationColor: 'var(--cw-bad)',
    textDecorationThickness: 1.5,
  },
  foot: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 28,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  meter: {display: 'inline-flex', gap: 3},
  tick: {width: 14, height: 5, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)'},
  tickOk: {backgroundColor: 'var(--cw-ok)'},
  tickBad: {backgroundColor: 'var(--cw-bad)'},
  next: {display: 'flex', flexDirection: 'column', marginBlockStart: 'var(--spacing-5)'},
  nextRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    minHeight: 44,
    paddingInline: 0,
    paddingBlock: 8,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: {
      default: 'var(--color-text-primary)',
      ':hover': {default: 'var(--color-text-primary)', [HOVER]: 'var(--color-text-accent)'},
    },
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '22px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  reading: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-5)',
    fontSize: 15,
    color: 'var(--color-text-secondary)',
  },

  // ---- composer ----
  dock: {
    flexShrink: 0,
    paddingBlockEnd: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    paddingBlockStart: 'var(--spacing-2)',
  },
  composer: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      ':focus-within': 'var(--color-accent)',
    },
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
    padding: 10,
  },
  input: {
    display: 'block',
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 44,
    paddingBlock: 6,
    paddingInline: 6,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '24px',
    resize: 'none',
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  composerRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  composerNote: {
    flexGrow: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    textAlign: 'end',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- source ----
  aside: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--cw-stage)',
  },
  asideTabs: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
    paddingInline: 'var(--spacing-4)',
    paddingBlockStart: 6,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  asideBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    scrollbarWidth: 'thin',
    padding: 'var(--spacing-5)',
  },
  sourceBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    marginBlockEnd: 'var(--spacing-3)',
  },
  sourceName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  paper: {
    position: 'relative',
    minHeight: 420,
    boxSizing: 'border-box',
    paddingBlock: 32,
    paddingInline: {default: 36, [PHONE]: 24},
    backgroundColor: 'var(--cw-paper)',
    borderRadius: 3,
    boxShadow: 'var(--shadow-med)',
    fontFamily: SERIF,
    fontSize: 15.5,
    lineHeight: '25px',
  },
  paperRun: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockEnd: 24,
    fontSize: 12.5,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  paperHead: {
    fontFamily: SERIF,
    margin: 0,
    marginBlockEnd: 10,
    fontSize: 16.5,
    lineHeight: '24px',
    fontWeight: 700,
  },
  paperText: {
    fontFamily: SERIF,
    fontSize: 'inherit',
    lineHeight: 'inherit',
    margin: 0,
    marginBlockEnd: 12,
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  marked: {
    backgroundColor: 'var(--cw-mark)',
    color: 'var(--color-text-primary)',
    boxShadow: '0 1.5px 0 var(--cw-mark-edge)',
    paddingBlock: 2,
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  },
  markedPara: {
    fontFamily: SERIF,
    fontSize: 'inherit',
    lineHeight: 'inherit',
    margin: 0,
    marginBlockEnd: 14,
  },
  ghostLine: {
    height: 7,
    marginBlockEnd: 13,
    borderRadius: 4,
    backgroundColor: 'var(--color-border)',
  },
  ghosts: {marginBlockStart: 26, opacity: 0.7},
  check: {marginBlockStart: 'var(--spacing-5)'},
  checkTitle: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  checkClaim: {
    margin: 0,
    marginBlockStart: 2,
    marginBlockEnd: 'var(--spacing-3)',
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
  },
  row: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)'},
  verdict: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    fontWeight: 600,
    lineHeight: '20px',
  },
  ok: {color: 'var(--cw-ok)'},
  bad: {color: 'var(--cw-bad)'},
  warn: {color: 'var(--cw-warn)'},

  // ---- draft ----
  draftTitle: {
    margin: 0,
    marginBlockEnd: 6,
    fontFamily: SERIF,
    fontSize: 21,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.005em',
  },
  draftIntro: {
    fontFamily: SERIF,
    fontSize: 'inherit',
    lineHeight: 'inherit',
    margin: 0,
    marginBlockEnd: 18,
    color: 'var(--color-text-secondary)',
  },
  draftLine: {
    position: 'relative',
    paddingBlock: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  draftText: {
    fontFamily: SERIF,
    fontSize: 'inherit',
    lineHeight: 'inherit',
    margin: 0,
    textWrap: 'pretty',
  },
  draftFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    marginBlockStart: 6,
    fontFamily: 'var(--font-family-body)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  draftActions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-3)',
    fontSize: 14,
    color: 'var(--color-text-secondary)',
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

interface CiteProps {
  number: number;
  id: string;
  isActive: boolean;
  verdict?: Verdict;
  onOpen: () => void;
}

function Cite({number, id, isActive, verdict, onOpen}: CiteProps) {
  const passage = PASSAGES[id];
  const state = verdict === 'match' ? ', confirmed' : verdict === 'wrong' ? ', rejected' : '';
  return (
    <button
      type="button"
      aria-label={\`Source \${number}: \${docOf(passage.doc).name}, \${passage.section}, page \${passage.page}\${state}\`}
      aria-pressed={isActive}
      onClick={onOpen}
      {...stylex.props(
        s.cite,
        verdict === 'match' && s.citeOk,
        verdict === 'wrong' && s.citeBad,
        isActive && s.citeOn,
      )}>
      {number}
    </button>
  );
}

/** Splits prose on citation markers so each sentence keeps its own source. */
function Cited({
  body,
  renderCite,
  verdicts,
}: {
  body: string;
  renderCite: (id: string) => ReactNode;
  verdicts: Record<string, Verdict>;
}) {
  const parts = body.split(/\\[\\[(\\w+)\\]\\]/);
  const out: ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const cite = parts[i + 1];
    const isRejected = cite !== undefined && verdicts[cite] === 'wrong';
    // The last word and its marker stay on one line.
    const cut = cite ? parts[i].trimEnd().lastIndexOf(' ') + 1 : parts[i].length;
    out.push(
      <span key={i} {...stylex.props(isRejected && s.rejected)}>
        {parts[i].slice(0, cut)}
      </span>,
    );
    if (cite) {
      out.push(
        <span key={\`\${i}c\`} {...stylex.props(s.glue)}>
          <span {...stylex.props(isRejected && s.rejected)}>{parts[i].slice(cut)}</span>
          {renderCite(cite)}
        </span>,
      );
    }
  }
  return <>{out}</>;
}

/** The cited page, with the quoted words highlighted where they sit. */
function SourcePage({id}: {id: string}) {
  const passage = PASSAGES[id];
  return (
    <article
      aria-label={\`\${docOf(passage.doc).name}, page \${passage.page}\`}
      {...stylex.props(s.paper)}>
      <div {...stylex.props(s.paperRun)}>
        <span>{docOf(passage.doc).name}</span>
        <span>{passage.page}</span>
      </div>
      <h3 {...stylex.props(s.paperHead)}>{passage.heading}</h3>
      {passage.before && <p {...stylex.props(s.paperText)}>{passage.before}</p>}
      <p {...stylex.props(s.markedPara)}>
        <mark {...stylex.props(s.marked)}>{passage.quote}</mark>
      </p>
      <p {...stylex.props(s.paperText)}>{passage.after}</p>
      <div aria-hidden="true" {...stylex.props(s.ghosts)}>
        {[100, 94, 97, 62].map(width => (
          <div key={width} style={{width: \`\${width}%\`}} {...stylex.props(s.ghostLine)} />
        ))}
      </div>
    </article>
  );
}

interface DraftProps {
  lines: DraftLine[];
  verdicts: Record<string, Verdict>;
  onChange: (id: string, text: string) => void;
  onRemove: (id: string) => void;
}

function Draft({lines, verdicts, onChange, onRemove}: DraftProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  if (lines.length === 0) {
    return (
      <EmptyState
        title="Nothing in the draft yet"
        description="Add a point from the answer. Its sources come with it."
        icon={<Icon icon={FileTextIcon} size="lg" color="secondary" />}
      />
    );
  }
  const copy = () => {
    const text = lines
      .map(
        line =>
          \`\${line.text} [\${line.cites.map(id => \`\${docOf(PASSAGES[id].doc).name} \${PASSAGES[id].section}\`).join('; ')}]\`,
      )
      .join('\\n\\n');
    void navigator.clipboard?.writeText(text);
    setIsCopied(true);
  };
  return (
    <>
      <div {...stylex.props(s.draftActions)}>
        <span>{lines.length === 1 ? '1 paragraph' : \`\${lines.length} paragraphs\`}</span>
        <Button
          label={isCopied ? 'Copied' : 'Copy draft'}
          size="sm"
          icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
          onClick={copy}
        />
      </div>
      <article aria-label="Draft" {...stylex.props(s.paper)}>
        <h3 {...stylex.props(s.draftTitle)}>Schedule 3.12, material contracts</h3>
        <p {...stylex.props(s.draftIntro)}>Skylark Cloud, Inc. and Larchpay, Inc.</p>
        {lines.map(line => {
          const open = line.cites.filter(id => verdicts[id] === undefined).length;
          const wrong = line.cites.filter(id => verdicts[id] === 'wrong').length;
          return (
            <div key={line.id} {...stylex.props(s.draftLine)}>
              {editing === line.id ? (
                <TextArea
                  label="Paragraph"
                  isLabelHidden
                  hasAutoFocus
                  rows={5}
                  value={line.text}
                  onChange={value => onChange(line.id, value)}
                />
              ) : (
                <p {...stylex.props(s.draftText)}>{line.text}</p>
              )}
              <div {...stylex.props(s.draftFoot)}>
                <span
                  {...stylex.props(s.grow, wrong > 0 && s.bad, wrong === 0 && open > 0 && s.warn)}>
                  {wrong > 0
                    ? 'You rejected a source for this'
                    : open > 0
                      ? open === 1
                        ? '1 source to check'
                        : \`\${open} sources to check\`
                      : 'Sources checked'}
                </span>
                <IconButton
                  label={editing === line.id ? 'Finish editing' : 'Edit paragraph'}
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={editing === line.id ? CheckIcon : PencilIcon} size="sm" />}
                  onClick={() => setEditing(editing === line.id ? null : line.id)}
                />
                <IconButton
                  label="Remove paragraph"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={Trash2Icon} size="sm" />}
                  onClick={() => onRemove(line.id)}
                />
              </div>
            </div>
          );
        })}
      </article>
    </>
  );
}

// ============= PAGE =============

export default function LegalAiAssistantWorkspace() {
  const hasSide = useMediaQuery('(min-width: 1240px)', true);
  const hasAside = useMediaQuery('(min-width: 900px)', true);
  const [threads, setThreads] = useState(THREADS);
  const [threadId, setThreadId] = useState<string | null>('t1');
  const [sources, setSources] = useState<DocId[]>(DOCS.map(doc => doc.id));
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({
    cap4: 'match',
    data3: 'match',
  });
  const [cite, setCite] = useState({turn: 't1a', id: 'data4'});
  const [tab, setTab] = useState('source');
  const [draft, setDraft] = useState<DraftLine[]>([
    {id: 'indemnity-ip', text: answerOf('indemnity').points[0].draft, cites: ['cap4', 'combo']},
  ]);
  const [mode, setMode] = useState('answer');
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [isSideOpen, setIsSideOpen] = useState(false);
  const [isAsideOpen, setIsAsideOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const thread = threads.find(item => item.id === threadId) ?? null;
  const turns = thread?.turns ?? [];

  const pointsOf = (turn: Turn): Point[] =>
    turn.answer === null
      ? []
      : answerOf(turn.answer).points.filter(point => turn.points.includes(point.id));
  const orderOf = (turn: Turn): string[] => [
    ...new Set(pointsOf(turn).flatMap(point => citesIn(point.body))),
  ];

  const activeTurn = turns.find(turn => turn.id === cite.turn) ?? turns[0];
  const order = activeTurn ? orderOf(activeTurn) : [];
  const activeCite = order.includes(cite.id) ? cite.id : order[0];
  const activeIndex = order.indexOf(activeCite);

  const openCite = (turn: string, id: string) => {
    setCite({turn, id});
    setTab('source');
    if (!hasAside) setIsAsideOpen(true);
  };

  const addToDraft = (answer: string, point: Point) => {
    const id = \`\${answer}-\${point.id}\`;
    setDraft(list =>
      list.some(line => line.id === id)
        ? list
        : [...list, {id, text: point.draft, cites: citesIn(point.body)}],
    );
  };

  const ask = (question: string) => {
    const trimmed = question.trim();
    if (trimmed === '' || pending !== null) return;
    setText('');
    setPending(trimmed);
    window.setTimeout(() => endRef.current?.scrollIntoView({block: 'end', behavior: 'smooth'}), 30);
    timer.current = window.setTimeout(() => {
      const found =
        ANSWERS.find(answer => answer.question === trimmed) ??
        ANSWERS.find(answer => answer.match.test(trimmed));
      // A point only survives if every document it rests on is switched on.
      const kept = (found?.points ?? []).filter(point =>
        citesIn(point.body).every(id => sources.includes(PASSAGES[id].doc)),
      );
      const turn: Turn = {
        id: \`q\${threads.reduce((sum, item) => sum + item.turns.length, 0) + 1}\`,
        question: trimmed,
        answer: found && kept.length > 0 ? found.id : null,
        points: kept.map(point => point.id),
      };
      const target = threadId ?? \`n\${threads.length + 1}\`;
      setThreads(list =>
        list.some(item => item.id === target)
          ? list.map(item =>
              item.id === target ? {...item, turns: [...item.turns, turn], when: 'Now'} : item,
            )
          : [{id: target, title: trimmed, when: 'Now', turns: [turn]}, ...list],
      );
      setThreadId(target);
      setPending(null);
      if (found && kept.length > 0) {
        setCite({turn: turn.id, id: citesIn(kept[0].body)[0]});
        if (mode === 'draft') {
          kept.forEach(point => addToDraft(found.id, point));
          setTab('draft');
        } else {
          setTab('source');
        }
      }
      window.setTimeout(
        () =>
          document
            .getElementById(\`turn-\${turn.id}\`)
            ?.scrollIntoView({block: 'start', behavior: 'smooth'}),
        30,
      );
    }, 900);
  };

  const pickThread = (id: string | null) => {
    window.clearTimeout(timer.current);
    setPending(null);
    setThreadId(id);
    setIsSideOpen(false);
    const next = threads.find(item => item.id === id)?.turns[0];
    if (next) setCite({turn: next.id, id: orderOf(next)[0] ?? ''});
    if (id === null) window.setTimeout(() => inputRef.current?.focus(), 30);
  };

  const side = (
    <div {...stylex.props(s.side)}>
      <Button
        label="New question"
        width="100%"
        icon={<Icon icon={PlusIcon} size="sm" />}
        onClick={() => pickThread(null)}
      />
      <section aria-label="Questions">
        <h2 {...stylex.props(s.sideHead)}>Questions</h2>
        <ul {...stylex.props(s.plain)}>
          {threads.map(item => (
            <li key={item.id}>
              <button
                type="button"
                aria-current={item.id === threadId ? 'true' : undefined}
                onClick={() => pickThread(item.id)}
                {...stylex.props(s.thread, item.id === threadId && s.threadOn)}>
                {item.title}
                <span {...stylex.props(s.sub)} style={{fontWeight: 400}}>
                  {item.when}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Documents to use">
        <h2 {...stylex.props(s.sideHead)}>
          Answer from
          <span {...stylex.props(s.sideNote)}>
            {sources.length} of {DOCS.length}
          </span>
        </h2>
        <ul {...stylex.props(s.plain)}>
          {DOCS.map(doc => (
            <li key={doc.id} {...stylex.props(s.docRow)}>
              <CheckboxInput
                label={doc.name}
                size="sm"
                value={sources.includes(doc.id)}
                onChange={isOn =>
                  setSources(list =>
                    isOn
                      ? DOCS.map(item => item.id).filter(id => id === doc.id || list.includes(id))
                      : list.filter(id => id !== doc.id),
                  )
                }
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );

  const aside = (
    <div {...stylex.props(s.aside)}>
      <div {...stylex.props(s.asideTabs)}>
        <TabList value={tab} onChange={setTab} aria-label="Source and draft">
          <Tab value="source" label="Source" />
          <Tab value="draft" label={draft.length > 0 ? \`Draft \${draft.length}\` : 'Draft'} />
        </TabList>
        {!hasAside && (
          <IconButton
            label="Close"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={() => setIsAsideOpen(false)}
          />
        )}
      </div>
      <div {...stylex.props(s.asideBody)}>
        {tab === 'draft' && (
          <Draft
            lines={draft}
            verdicts={verdicts}
            onChange={(id, value) =>
              setDraft(list => list.map(line => (line.id === id ? {...line, text: value} : line)))
            }
            onRemove={id => setDraft(list => list.filter(line => line.id !== id))}
          />
        )}
        {tab === 'source' && !activeCite && (
          <EmptyState
            title="No source open"
            description="Ask a question, then choose a number in the answer to see the page behind it."
          />
        )}
        {tab === 'source' && activeCite && activeTurn && (
          <>
            <div {...stylex.props(s.sourceBar)}>
              <span {...stylex.props(s.grow)}>
                <span {...stylex.props(s.sourceName)}>{docOf(PASSAGES[activeCite].doc).name}</span>
                <span {...stylex.props(s.sub)}>
                  {PASSAGES[activeCite].section}, page {PASSAGES[activeCite].page} of{' '}
                  {docOf(PASSAGES[activeCite].doc).pages}
                </span>
              </span>
              <IconButton
                label="Previous source"
                variant="ghost"
                icon={<Icon icon={ChevronLeftIcon} size="sm" />}
                isDisabled={activeIndex <= 0}
                onClick={() => setCite({turn: activeTurn.id, id: order[activeIndex - 1]})}
              />
              <span {...stylex.props(s.sideNote)}>
                {activeIndex + 1} of {order.length}
              </span>
              <IconButton
                label="Next source"
                variant="ghost"
                icon={<Icon icon={ChevronRightIcon} size="sm" />}
                isDisabled={activeIndex >= order.length - 1}
                onClick={() => setCite({turn: activeTurn.id, id: order[activeIndex + 1]})}
              />
            </div>
            <SourcePage id={activeCite} />
            <div aria-live="polite" {...stylex.props(s.check)}>
              {verdicts[activeCite] === undefined ? (
                <>
                  <h3 {...stylex.props(s.checkTitle)}>Does this page support the answer?</h3>
                  <p {...stylex.props(s.checkClaim)}>
                    {claimFor(pointsOf(activeTurn), activeCite)}
                  </p>
                  <div {...stylex.props(s.row)}>
                    <Button
                      label="Yes, it does"
                      variant="primary"
                      icon={<Icon icon={CheckIcon} size="sm" />}
                      onClick={() => setVerdicts(map => ({...map, [activeCite]: 'match'}))}
                    />
                    <Button
                      label="No"
                      onClick={() => setVerdicts(map => ({...map, [activeCite]: 'wrong'}))}
                    />
                  </div>
                </>
              ) : (
                <div {...stylex.props(s.row)}>
                  <span
                    {...stylex.props(
                      s.verdict,
                      s.grow,
                      verdicts[activeCite] === 'match' ? s.ok : s.bad,
                    )}>
                    <Icon icon={verdicts[activeCite] === 'match' ? CheckIcon : XIcon} size="sm" />
                    {verdicts[activeCite] === 'match'
                      ? 'You confirmed this source'
                      : 'You rejected this source'}
                  </span>
                  <Button
                    label="Undo"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setVerdicts(map => {
                        const next = {...map};
                        delete next[activeCite];
                        return next;
                      })
                    }
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              {hasSide ? (
                <Mark />
              ) : (
                <IconButton
                  label="Questions and documents"
                  variant="ghost"
                  icon={<Icon icon={MenuIcon} size="sm" />}
                  onClick={() => setIsSideOpen(true)}
                />
              )}
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Kestrel Labs, Series C
                </Heading>
                <span {...stylex.props(s.sub)}>Matter 2417</span>
              </div>
              <span {...stylex.props(s.privileged)}>
                <Icon icon={LockIcon} size="xsm" />
                Privileged
              </span>
              {!hasAside && (
                <Button
                  label={\`Draft \${draft.length}\`}
                  size="sm"
                  onClick={() => {
                    setTab('draft');
                    setIsAsideOpen(true);
                  }}
                />
              )}
              <Avatar name="Dana Chen" size={32} />
            </div>
          </LayoutHeader>
        }
        start={
          hasSide ? (
            <LayoutPanel
              hasDivider
              width={272}
              padding={0}
              role="navigation"
              label="Questions and documents">
              {side}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Answer" isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.column)}>
                  {turns.length === 0 && pending === null && (
                    <section {...stylex.props(s.turn)}>
                      <h2 {...stylex.props(s.question)}>
                        What do you need to know about this matter?
                      </h2>
                      <div {...stylex.props(s.next)}>
                        {ANSWERS.map(answer => (
                          <button
                            key={answer.id}
                            type="button"
                            onClick={() => ask(answer.question)}
                            {...stylex.props(s.nextRow)}>
                            {answer.question}
                            <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {turns.map((turn, index) => {
                    const cites = orderOf(turn);
                    const checked = cites.filter(id => verdicts[id] !== undefined).length;
                    const answer = turn.answer === null ? null : answerOf(turn.answer);
                    const left = answer === null ? 0 : answer.points.length - turn.points.length;
                    const isLast = index === turns.length - 1 && pending === null;
                    return (
                      <section
                        key={turn.id}
                        id={\`turn-\${turn.id}\`}
                        {...stylex.props(s.turn, index > 0 && s.turnLater)}>
                        <h2 {...stylex.props(s.question)}>{turn.question}</h2>
                        {answer === null && (
                          <p {...stylex.props(s.lead)}>
                            Nothing in the documents you selected answers this. Turn on more
                            documents, or ask about a specific agreement.
                          </p>
                        )}
                        {answer !== null && (
                          <>
                            {left === 0 && <p {...stylex.props(s.lead)}>{answer.lead}</p>}
                            {left > 0 && (
                              <p {...stylex.props(s.lead)}>
                                This is a partial answer.{' '}
                                {left === 1 ? 'One point needs' : \`\${left} points need\`} a document
                                you turned off.
                              </p>
                            )}
                            {pointsOf(turn).map(point => {
                              const isIn = draft.some(
                                line => line.id === \`\${answer.id}-\${point.id}\`,
                              );
                              return (
                                <div key={point.id} {...stylex.props(s.point)}>
                                  <h3 {...stylex.props(s.pointTitle)}>{point.title}</h3>
                                  <p {...stylex.props(s.pointBody)}>
                                    <Cited
                                      body={point.body}
                                      verdicts={verdicts}
                                      renderCite={id => (
                                        <Cite
                                          id={id}
                                          number={cites.indexOf(id) + 1}
                                          verdict={verdicts[id]}
                                          isActive={turn.id === activeTurn?.id && id === activeCite}
                                          onOpen={() => openCite(turn.id, id)}
                                        />
                                      )}
                                    />
                                  </p>
                                  <div {...stylex.props(s.pointAction)}>
                                    <Button
                                      label={
                                        isIn
                                          ? \`\${point.title} is in the draft\`
                                          : \`Add to draft: \${point.title}\`
                                      }
                                      size="sm"
                                      variant="ghost"
                                      icon={<Icon icon={isIn ? CheckIcon : PlusIcon} size="sm" />}
                                      onClick={() => {
                                        addToDraft(answer.id, point);
                                        setTab('draft');
                                        if (isIn && !hasAside) setIsAsideOpen(true);
                                      }}>
                                      {isIn ? 'In draft' : 'Add to draft'}
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                            <div {...stylex.props(s.foot)}>
                              <span aria-hidden="true" {...stylex.props(s.meter)}>
                                {cites.map(id => (
                                  <span
                                    key={id}
                                    {...stylex.props(
                                      s.tick,
                                      verdicts[id] === 'match' && s.tickOk,
                                      verdicts[id] === 'wrong' && s.tickBad,
                                    )}
                                  />
                                ))}
                              </span>
                              {checked === cites.length
                                ? 'You checked every source'
                                : \`You checked \${checked} of \${cites.length} sources\`}
                            </div>
                            {isLast && (
                              <div {...stylex.props(s.next)}>
                                {answer.next
                                  .filter(id => turns.every(item => item.answer !== id))
                                  .map(id => (
                                    <button
                                      key={id}
                                      type="button"
                                      onClick={() => ask(answerOf(id).question)}
                                      {...stylex.props(s.nextRow)}>
                                      {answerOf(id).question}
                                      <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                                    </button>
                                  ))}
                              </div>
                            )}
                          </>
                        )}
                      </section>
                    );
                  })}
                  {pending !== null && (
                    <section {...stylex.props(s.turn, turns.length > 0 && s.turnLater)}>
                      <h2 {...stylex.props(s.question)}>{pending}</h2>
                      <div role="status" {...stylex.props(s.reading)}>
                        <Spinner size="sm" />
                        Reading{' '}
                        {sources.length === 1 ? '1 document' : \`\${sources.length} documents\`}
                      </div>
                    </section>
                  )}
                  <div ref={endRef} />
                </div>
              </div>
              <div {...stylex.props(s.dock)}>
                <div {...stylex.props(s.column)}>
                  <form
                    {...stylex.props(s.composer)}
                    onSubmit={event => {
                      event.preventDefault();
                      ask(text);
                    }}>
                    <textarea
                      ref={inputRef}
                      aria-label="Ask about this matter"
                      placeholder="Ask about this matter"
                      rows={1}
                      value={text}
                      onChange={event => setText(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          ask(text);
                        }
                      }}
                      {...stylex.props(s.input)}
                    />
                    <div {...stylex.props(s.composerRow)}>
                      <SegmentedControl
                        label="What to do"
                        size="sm"
                        value={mode}
                        onChange={setMode}>
                        <SegmentedControlItem value="answer" label="Answer" />
                        <SegmentedControlItem value="draft" label="Draft" />
                      </SegmentedControl>
                      <span {...stylex.props(s.composerNote, sources.length === 0 && s.warn)}>
                        {sources.length === 0
                          ? 'No documents selected'
                          : \`\${sources.length} documents\`}
                      </span>
                      <IconButton
                        type="submit"
                        label="Ask"
                        variant="primary"
                        icon={<Icon icon={ArrowUpIcon} size="sm" />}
                        isDisabled={text.trim() === '' || pending !== null || sources.length === 0}
                      />
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </LayoutContent>
        }
        end={
          hasAside ? (
            <LayoutPanel
              hasDivider
              width={456}
              padding={0}
              isScrollable={false}
              role="complementary"
              label="Source and draft">
              {aside}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!hasSide && (
        <Drawer
          isOpen={isSideOpen}
          onOpenChange={setIsSideOpen}
          side="start"
          width={300}
          label="Questions and documents"
          padding={0}>
          <div {...stylex.props(s.drawerHead)}>
            <DrawerHeader title="Kestrel Labs, Series C" onOpenChange={setIsSideOpen} />
          </div>
          {side}
        </Drawer>
      )}
      {!hasAside && (
        <Drawer
          isOpen={isAsideOpen}
          onOpenChange={setIsAsideOpen}
          side="end"
          width={456}
          experimental={{isFullWidthOnMobile: true}}
          label="Source and draft"
          padding={0}>
          {aside}
        </Drawer>
      )}
    </div>
  );
}

/** The sentence in the answer that leans on this passage. */
function claimFor(points: Point[], id: string): string {
  for (const point of points) {
    const parts = point.body.split(/\\[\\[(\\w+)\\]\\]/);
    const at = parts.indexOf(id);
    if (at > 0) return parts[at - 1].trim();
  }
  return '';
}
`;export{e as default};