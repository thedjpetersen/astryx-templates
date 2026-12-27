var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Contract Review & Risk Analysis — eight vendor contracts read against one
 * playbook. Every contract is a row, every negotiated term is a column, and
 * the color of a cell says how far that contract sits from the firm's position.
 *
 * Frame: LayoutHeader (mark, set name, redline count, export) | toolbar with
 * filter and search | LayoutContent: the matrix | LayoutPanel end 408: the
 * selected term, its clause, and the wording that would fix it.
 *
 * The clause, the redline, and the exported list are built from the same cell.
 * Using the playbook wording turns the cell green, lowers the column count, and
 * adds a line to the redline list. Arrow keys move around the matrix.
 *
 * Responsive contract:
 * - >=1200px: matrix and term panel side by side.
 * - 760 to 1199px: the matrix scrolls sideways under a fixed contract column,
 *   and the term opens in a drawer.
 * - <760px: one row per contract with a six-square heat strip. A row opens to
 *   its terms, and a term opens in a full-width drawer.
 *
 * Container policy: the matrix is flush to the page. No cards.
 *
 * Fixture policy: 48 fixed cells, fictional vendors. No clocks or randomness.
 */

import {useMemo, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowDownIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  DownloadIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type TermId = 'cap' | 'indemnity' | 'exit' | 'breach' | 'law' | 'assign';
type Risk = 'ok' | 'minor' | 'major';

interface Term {
  id: TermId;
  name: string;
  /** The firm's position, as it reads in a cell and in a clause. */
  ours: string;
  oursPhrase: string;
  /** The sentence around the negotiated phrase. */
  sentence: [string, string];
  heading: string;
}

const TERMS: Term[] = [
  {
    id: 'cap',
    name: 'Liability cap',
    ours: '2× yearly fees',
    oursPhrase: 'two times the fees paid in the twelve months before the claim',
    sentence: ['Each party’s total liability under this agreement will not exceed ', '.'],
    heading: 'Limit on liability',
  },
  {
    id: 'indemnity',
    name: 'Indemnity',
    ours: 'Mutual',
    oursPhrase: 'Each party',
    sentence: [
      '',
      ' will defend and indemnify the other party against third-party claims arising from this agreement.',
    ],
    heading: 'Indemnification',
  },
  {
    id: 'exit',
    name: 'Exit notice',
    ours: '90 days',
    oursPhrase: 'ninety days’',
    sentence: ['Either party may end this agreement for convenience on ', ' written notice.'],
    heading: 'Termination',
  },
  {
    id: 'breach',
    name: 'Breach notice',
    ours: '48 hours',
    oursPhrase: 'forty-eight hours',
    sentence: ['Vendor will notify Customer of a confirmed security incident within ', '.'],
    heading: 'Security incidents',
  },
  {
    id: 'law',
    name: 'Governing law',
    ours: 'Delaware',
    oursPhrase: 'the State of Delaware',
    sentence: [
      'This agreement is governed by the laws of ',
      ', without regard to its conflict of laws rules.',
    ],
    heading: 'Governing law',
  },
  {
    id: 'assign',
    name: 'If we are sold',
    ours: 'No consent',
    oursPhrase: 'no consent is needed for a sale of substantially all of a party’s business',
    sentence: [
      'Neither party may assign this agreement without the other’s consent, except that ',
      '.',
    ],
    heading: 'Assignment',
  },
];
const termOf = (id: TermId) => TERMS.find(term => term.id === id) as Term;

interface Cell {
  value: string;
  risk: Risk;
  section: string;
  page: number;
  phrase: string;
  why?: string;
  /** Casewright was not certain it read the clause correctly. */
  unsure?: string;
}
interface Contract {
  id: string;
  vendor: string;
  kind: string;
  yearly: string;
  cells: Record<TermId, Cell>;
}

/** A term that already matches the playbook. */
const fine = (id: TermId, section: string, page: number): Cell => ({
  value: termOf(id).ours,
  risk: 'ok',
  section,
  page,
  phrase: termOf(id).oursPhrase,
});

const CONTRACTS: Contract[] = [
  {
    id: 'larchpay',
    vendor: 'Larchpay',
    kind: 'Payments',
    yearly: '$190,000',
    cells: {
      cap: {
        value: '1× yearly fees',
        risk: 'major',
        section: '§ 9.1',
        page: 14,
        phrase: 'the fees paid in the twelve months before the claim',
        why: 'That is about $190,000. A single card data breach would cost more, and data claims are not carved out.',
      },
      indemnity: {
        value: 'Only we pay',
        risk: 'major',
        section: '§ 8.4',
        page: 11,
        phrase: 'Customer',
        why: 'Kestrel covers Larchpay for everything, even Larchpay’s own negligence. Nothing runs the other way.',
      },
      exit: {
        value: '30 days',
        risk: 'minor',
        section: '§ 12.3',
        page: 17,
        phrase: 'thirty days’',
        why: 'Larchpay could leave in the middle of the Atlas launch. The 90-day wind-down in § 12.5 softens this.',
      },
      breach: {
        value: '72 hours',
        risk: 'minor',
        section: '§ 14.3',
        page: 20,
        phrase: 'seventy-two hours',
        why: 'The playbook accepts 72 hours when the vendor holds a current PCI Level 1 report. Larchpay does.',
      },
      law: fine('law', '§ 17.1', 22),
      assign: fine('assign', '§ 17.4', 22),
    },
  },
  {
    id: 'skylark',
    vendor: 'Skylark Cloud',
    kind: 'Hosting',
    yearly: '$412,000',
    cells: {
      cap: {
        value: '1×, or 3× for data',
        risk: 'minor',
        section: '§ 9.2',
        page: 18,
        phrase:
          'the fees paid in the twelve months before the claim, or three times those fees for data protection claims',
        why: 'The data limit is fair. The general limit is half of what we ask for.',
      },
      indemnity: fine('indemnity', '§ 11.1', 21),
      exit: fine('exit', '§ 13.2', 24),
      breach: fine('breach', '§ 10.4', 20),
      law: fine('law', '§ 16.1', 29),
      assign: {
        value: 'Needs consent',
        risk: 'major',
        section: '§ 16.5',
        page: 30,
        phrase: 'an affiliate of Vendor may take over this agreement on notice',
        why: 'Skylark could block or delay a sale of Kestrel. Buyers will ask about this in diligence.',
      },
    },
  },
  {
    id: 'fernbrook',
    vendor: 'Fernbrook Analytics',
    kind: 'Product data',
    yearly: '$48,000',
    cells: {
      cap: {
        value: 'No cap for us',
        risk: 'major',
        section: '§ 7',
        page: 5,
        phrase: 'the fees paid, although this limit does not apply to Customer',
        why: 'Only Fernbrook is protected. Kestrel’s own liability has no limit at all.',
      },
      indemnity: fine('indemnity', '§ 8', 6),
      exit: {
        value: '60 days',
        risk: 'minor',
        section: '§ 3.2',
        page: 2,
        phrase: 'sixty days’',
        why: 'The order renews for a year unless Kestrel gives notice in time.',
        unsure: 'The order form says 60 days and the data addendum says 30.',
      },
      breach: fine('breach', 'DPA § 6', 11),
      law: {
        value: 'England',
        risk: 'minor',
        section: '§ 12',
        page: 8,
        phrase: 'England and Wales',
        why: 'Acceptable under the playbook for contracts below $100,000 a year.',
      },
      assign: fine('assign', '§ 11', 8),
    },
  },
  {
    id: 'corvid',
    vendor: 'Corvid Metrics',
    kind: 'Monitoring',
    yearly: '$36,000',
    cells: {
      cap: fine('cap', '§ 10.1', 9),
      indemnity: fine('indemnity', '§ 9.1', 8),
      exit: fine('exit', '§ 11.2', 10),
      breach: {
        value: '“Promptly”',
        risk: 'major',
        section: '§ 6.3',
        page: 5,
        phrase: 'a commercially reasonable time',
        why: 'There is no deadline. Kestrel has 72 hours to tell European regulators once it knows.',
      },
      law: fine('law', '§ 14', 12),
      assign: fine('assign', '§ 15', 12),
    },
  },
  {
    id: 'northgate',
    vendor: 'Northgate Systems',
    kind: 'Integration',
    yearly: '$74,000',
    cells: {
      cap: fine('cap', '§ 8.2', 7),
      indemnity: {
        value: 'IP claims only',
        risk: 'minor',
        section: '§ 8.1',
        page: 7,
        phrase: 'Vendor, for intellectual property claims only,',
        why: 'IP is the main exposure in an integration. Data claims are left to the general cap.',
      },
      exit: fine('exit', '§ 12.1', 10),
      breach: fine('breach', '§ 7.4', 6),
      law: {
        value: 'New York',
        risk: 'minor',
        section: '§ 15.2',
        page: 12,
        phrase: 'the State of New York',
        why: 'A neutral choice that the playbook allows without approval.',
      },
      assign: fine('assign', '§ 15.4', 12),
    },
  },
  {
    id: 'vantor',
    vendor: 'Vantor Security',
    kind: 'Penetration tests',
    yearly: '$62,000',
    cells: {
      cap: {
        value: '2× yearly fees',
        risk: 'ok',
        section: '§ 6.1',
        page: 4,
        phrase: 'two times the fees paid in the twelve months before the claim',
        unsure: 'The limit is repeated in Exhibit C with a different number.',
      },
      indemnity: fine('indemnity', '§ 6.4', 5),
      exit: fine('exit', '§ 9', 7),
      breach: fine('breach', '§ 5.2', 4),
      law: fine('law', '§ 11', 8),
      assign: fine('assign', '§ 12', 8),
    },
  },
  {
    id: 'halbrook',
    vendor: 'Halbrook Media',
    kind: 'Launch campaign',
    yearly: '$120,000',
    cells: {
      cap: fine('cap', '§ 7.1', 6),
      indemnity: fine('indemnity', '§ 7.3', 6),
      exit: {
        value: '15 days',
        risk: 'minor',
        section: '§ 10.1',
        page: 9,
        phrase: 'fifteen days’',
        why: 'Short for a campaign vendor, though it lets Kestrel leave quickly too.',
      },
      breach: fine('breach', '§ 9.2', 8),
      law: fine('law', '§ 13', 11),
      assign: fine('assign', '§ 13.4', 11),
    },
  },
  {
    id: 'mapstack',
    vendor: 'Mapstack',
    kind: 'Maps',
    yearly: '$29,000',
    cells: {
      cap: fine('cap', '§ 11.2', 8),
      indemnity: fine('indemnity', '§ 11.5', 9),
      exit: fine('exit', '§ 4.1', 3),
      breach: {
        value: '48 hours',
        risk: 'ok',
        section: '§ 8.3',
        page: 6,
        phrase: 'forty-eight hours',
        unsure: 'The page is a scan and the number is hard to read.',
      },
      law: fine('law', '§ 14.1', 11),
      assign: fine('assign', '§ 14.6', 11),
    },
  },
];

const keyOf = (contract: string, term: TermId) => \`\${contract}.\${term}\`;
type Decision = 'fixed' | 'accepted' | 'confirmed';
type Decisions = Record<string, Decision>;
type Look = 'ok' | 'minor' | 'major' | 'fixed' | 'accepted';

function lookOf(cell: Cell, decision: Decision | undefined): Look {
  if (decision === 'fixed') return 'fixed';
  if (decision === 'accepted') return 'accepted';
  return cell.risk;
}
const isOff = (cell: Cell, decision: Decision | undefined) =>
  cell.risk !== 'ok' && decision !== 'fixed' && decision !== 'accepted';
const isUnsure = (cell: Cell, decision: Decision | undefined) =>
  cell.unsure !== undefined && decision === undefined;

const WEIGHT: Record<Look, number> = {major: 10, minor: 1, ok: 0, fixed: 0, accepted: 0};
const LOOK_WORD: Record<Look, string> = {
  major: 'far from our position',
  minor: 'close to our position',
  ok: 'matches our position',
  fixed: 'changed to our wording',
  accepted: 'accepted as written',
};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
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
  '--cr-major': 'light-dark(#F7C9C2, #6B2A25)',
  '--cr-major-text': 'light-dark(#6E1610, #FFD5CF)',
  '--cr-major-ink': 'light-dark(#AE2A22, #FF9F95)',
  '--cr-minor': 'light-dark(#FCEBC8, #453412)',
  '--cr-minor-text': 'light-dark(#5E3B00, #F6D9A4)',
  '--cr-minor-ink': 'light-dark(#B87A0E, #D79F43)',
  '--cr-fixed': 'light-dark(#D3ECDC, #1D402B)',
  '--cr-fixed-text': 'light-dark(#14512E, #B4E8C7)',
  '--cr-ok-ink': 'light-dark(#22683F, #88D5A5)',
  '--cr-none': 'light-dark(#E9E5E0, #38353C)',
  '--cr-mark': 'light-dark(#FBE7A1, #5B4A14)',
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
  main: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--color-background-surface)',
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    flexShrink: 0,
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  search: {
    marginInlineStart: {default: 'auto', [PHONE]: 0},
    width: {default: 216, [PHONE]: '100%'},
  },

  // ---- matrix ----
  scroller: {flexGrow: 1, minHeight: 0, overflow: 'auto', scrollbarWidth: 'thin'},
  table: {
    width: '100%',
    minWidth: 900,
    borderCollapse: 'separate',
    borderSpacing: 0,
    tableLayout: 'fixed',
  },
  corner: {
    position: 'sticky',
    insetBlockStart: 0,
    insetInlineStart: 0,
    zIndex: 3,
    width: 192,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  th: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    padding: 0,
    textAlign: 'start',
    fontWeight: 400,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  thButton: {
    display: 'block',
    width: '100%',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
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
  thName: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  thOurs: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  strip: {display: 'flex', gap: 2, marginBlockStart: 8},
  stripTick: {flexGrow: 1, height: 5, borderRadius: 2, backgroundColor: 'var(--cr-none)'},
  tickMajor: {backgroundColor: 'var(--cr-major-ink)'},
  tickMinor: {backgroundColor: 'var(--cr-minor-ink)'},
  tickFixed: {backgroundColor: 'var(--cr-ok-ink)'},
  rowHead: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 1,
    paddingBlock: 8,
    paddingInlineStart: 'var(--spacing-5)',
    paddingInlineEnd: 8,
    textAlign: 'start',
    fontWeight: 400,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  vendor: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  td: {
    height: 78,
    paddingBlock: 2,
    paddingInlineStart: 2,
    paddingInlineEnd: {default: 2, ':last-child': 14},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  cell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    boxSizing: 'border-box',
    width: '100%',
    height: 73,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  cellMajor: {backgroundColor: 'var(--cr-major)', color: 'var(--cr-major-text)', fontWeight: 600},
  cellMinor: {backgroundColor: 'var(--cr-minor)', color: 'var(--cr-minor-text)', fontWeight: 500},
  cellFixed: {backgroundColor: 'var(--cr-fixed)', color: 'var(--cr-fixed-text)', fontWeight: 500},
  cellAccepted: {color: 'var(--color-text-primary)'},
  cellOn: {
    boxShadow:
      'inset 0 0 0 2.5px var(--color-accent), inset 0 0 0 4px var(--color-background-surface)',
  },
  cellFaded: {opacity: 0.32},
  unsure: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 20,
    height: 20,
    borderRadius: 'var(--radius-full)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'currentColor',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 700,
  },
  unsureInk: {color: 'var(--color-text-primary)'},

  // ---- term panel ----
  panel: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    boxSizing: 'border-box',
    padding: 'var(--spacing-5)',
  },
  panelTop: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-2)'},
  panelTitle: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 21,
    lineHeight: '28px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
  },
  versus: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    gap: 2,
    marginBlockStart: 'var(--spacing-4)',
  },
  side: {paddingBlock: 12, paddingInline: 14, backgroundColor: 'var(--color-neutral)'},
  sideStart: {
    borderStartStartRadius: 'var(--radius-element)',
    borderEndStartRadius: 'var(--radius-element)',
  },
  sideEnd: {
    borderStartEndRadius: 'var(--radius-element)',
    borderEndEndRadius: 'var(--radius-element)',
  },
  sideLabel: {display: 'block', fontSize: 13, lineHeight: '18px', fontWeight: 400},
  sideValue: {display: 'block', fontSize: 17, lineHeight: '24px', fontWeight: 650},
  why: {
    margin: 0,
    marginBlockStart: 'var(--spacing-4)',
    fontSize: 15,
    lineHeight: '23px',
    textWrap: 'pretty',
  },
  clause: {marginBlockStart: 'var(--spacing-5)'},
  clauseHead: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  clauseWhere: {
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  clauseText: {
    margin: 0,
    marginBlockStart: 'var(--spacing-2)',
    paddingBlock: 16,
    paddingInline: 18,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 4,
    backgroundColor: 'var(--color-background-surface)',
    fontFamily: SERIF,
    fontSize: 16,
    lineHeight: '26px',
    textWrap: 'pretty',
  },
  marked: {
    backgroundColor: 'var(--cr-mark)',
    color: 'inherit',
    paddingBlock: 2,
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  },
  del: {color: 'var(--cr-major-ink)', textDecoration: 'line-through', textDecorationThickness: 1.5},
  ins: {
    color: 'var(--cr-ok-ink)',
    textDecoration: 'underline',
    textDecorationThickness: 1.5,
    textUnderlineOffset: 3,
  },
  actions: {
    position: 'sticky',
    insetBlockEnd: 0,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    marginBlockStart: 'auto',
    marginInline: 'calc(var(--spacing-5) * -1)',
    marginBlockEnd: 'calc(var(--spacing-5) * -1)',
    paddingInline: 'var(--spacing-5)',
    paddingBlock: 'var(--spacing-4)',
    backgroundColor: 'var(--color-background-body)',
  },
  actionsGap: {height: 'var(--spacing-5)', flexShrink: 0},
  done: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--cr-ok-ink)',
  },

  // ---- phone ----
  plain: {listStyle: 'none', margin: 0, padding: 0},
  contractRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 96px 16px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 64,
    paddingInline: 'var(--spacing-4)',
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  heat: {display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 2},
  heatSquare: {height: 14, borderRadius: 3, backgroundColor: 'var(--cr-none)'},
  chevron: {display: 'inline-flex', color: 'var(--color-text-secondary)'},
  chevronOpen: {transform: 'rotate(180deg)'},
  termRows: {
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-3)',
    display: 'grid',
    gap: 4,
  },
  termRow: {
    display: 'grid',
    gridTemplateColumns: '116px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    fontSize: 14,
    color: 'var(--color-text-secondary)',
  },
  cellPhone: {height: 44},

  // ---- redlines ----
  redline: {
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  redlineText: {
    margin: 0,
    marginBlockStart: 4,
    fontFamily: SERIF,
    fontSize: 15.5,
    lineHeight: '24px',
  },
  dialogBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
    maxHeight: 460,
    overflowY: 'auto',
    paddingBlockStart: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
  },
  dialogFoot: {
    display: 'flex',
    justifyContent: 'flex-end',
    paddingBlock: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-4)',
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

interface MatrixCellProps {
  contract: Contract;
  term: Term;
  decision: Decision | undefined;
  isSelected: boolean;
  isFaded: boolean;
  isPhone?: boolean;
  onSelect: () => void;
  onMove?: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function MatrixCell({
  contract,
  term,
  decision,
  isSelected,
  isFaded,
  isPhone = false,
  onSelect,
  onMove,
}: MatrixCellProps) {
  const cell = contract.cells[term.id];
  const look = lookOf(cell, decision);
  const hasDoubt = isUnsure(cell, decision);
  const isDone = decision === 'fixed' || decision === 'accepted' || decision === 'confirmed';
  return (
    <button
      type="button"
      id={\`cell-\${keyOf(contract.id, term.id)}\`}
      aria-pressed={isSelected}
      aria-label={\`\${contract.vendor}, \${term.name}: \${look === 'fixed' ? term.ours : cell.value}, \${LOOK_WORD[look]}\${hasDoubt ? ', needs a check' : ''}\`}
      onClick={onSelect}
      onKeyDown={onMove}
      {...stylex.props(
        s.cell,
        look === 'major' && s.cellMajor,
        look === 'minor' && s.cellMinor,
        look === 'fixed' && s.cellFixed,
        look === 'accepted' && s.cellAccepted,
        isPhone && s.cellPhone,
        isFaded && s.cellFaded,
        isSelected && s.cellOn,
      )}>
      <span>{look === 'fixed' ? term.ours : cell.value}</span>
      {hasDoubt && (
        <span aria-hidden="true" {...stylex.props(s.unsure, cell.risk === 'ok' && s.unsureInk)}>
          ?
        </span>
      )}
      {isDone && <Icon icon={CheckIcon} size="sm" />}
    </button>
  );
}

function Redline({term, cell}: {term: Term; cell: Cell}) {
  return (
    <>
      {term.sentence[0]}
      <del {...stylex.props(s.del)}>{cell.phrase}</del>{' '}
      <ins {...stylex.props(s.ins)}>{term.oursPhrase}</ins>
      {term.sentence[1]}
    </>
  );
}

interface TermPanelProps {
  contract: Contract;
  term: Term;
  decision: Decision | undefined;
  onDecide: (decision: Decision | null) => void;
  onClose?: () => void;
}

function TermPanel({contract, term, decision, onDecide, onClose}: TermPanelProps) {
  const cell = contract.cells[term.id];
  const look = lookOf(cell, decision);
  const off = isOff(cell, decision);
  const doubt = isUnsure(cell, decision);
  return (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelTop)}>
        <div {...stylex.props(s.grow)}>
          <h2 {...stylex.props(s.panelTitle)}>{term.name}</h2>
          <span {...stylex.props(s.sub)}>
            {contract.vendor}, {contract.yearly} a year
          </span>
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
      <div {...stylex.props(s.versus)}>
        <div
          {...stylex.props(
            s.side,
            s.sideStart,
            cell.risk === 'major' && s.cellMajor,
            cell.risk === 'minor' && s.cellMinor,
          )}>
          <span {...stylex.props(s.sideLabel)}>They wrote</span>
          <span {...stylex.props(s.sideValue)}>{cell.value}</span>
        </div>
        <div {...stylex.props(s.side, s.sideEnd, look === 'fixed' && s.cellFixed)}>
          <span {...stylex.props(s.sideLabel)}>We ask for</span>
          <span {...stylex.props(s.sideValue)}>{term.ours}</span>
        </div>
      </div>
      {cell.unsure && <p {...stylex.props(s.why)}>{cell.unsure}</p>}
      <p {...stylex.props(s.why)}>
        {cell.why ?? 'This matches the playbook, so there is nothing to change.'}
      </p>
      <section aria-label="Clause" {...stylex.props(s.clause)}>
        <h3 {...stylex.props(s.clauseHead)}>
          {term.heading}
          <span {...stylex.props(s.clauseWhere)}>
            {cell.section}, page {cell.page}
          </span>
        </h3>
        <p {...stylex.props(s.clauseText)}>
          {term.sentence[0]}
          <mark {...stylex.props(s.marked)}>{cell.phrase}</mark>
          {term.sentence[1]}
        </p>
      </section>
      {cell.risk !== 'ok' && (
        <section aria-label="Our wording" {...stylex.props(s.clause)}>
          <h3 {...stylex.props(s.clauseHead)}>Our wording</h3>
          <p {...stylex.props(s.clauseText)}>
            <Redline term={term} cell={cell} />
          </p>
        </section>
      )}
      <div {...stylex.props(s.actionsGap)} />
      {(off || doubt || decision !== undefined) && (
        <div {...stylex.props(s.actions)}>
          {decision === undefined && off && (
            <>
              <Button label="Use our wording" variant="primary" onClick={() => onDecide('fixed')} />
              <Button label="Accept as written" onClick={() => onDecide('accepted')} />
            </>
          )}
          {decision === undefined && !off && doubt && (
            <Button
              label={\`Confirm \${cell.value}\`}
              variant="primary"
              onClick={() => onDecide('confirmed')}
            />
          )}
          {decision !== undefined && (
            <>
              <span role="status" {...stylex.props(s.done, s.grow)}>
                <Icon icon={CheckIcon} size="sm" />
                {decision === 'fixed'
                  ? 'Added to redlines'
                  : decision === 'accepted'
                    ? 'Accepted as written'
                    : 'You confirmed this'}
              </span>
              <Button label="Undo" size="sm" variant="ghost" onClick={() => onDecide(null)} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function LegalDocReviewAnalysis() {
  const isWide = useMediaQuery('(min-width: 1200px)', true);
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [decisions, setDecisions] = useState<Decisions>({
    'corvid.breach': 'fixed',
    'northgate.law': 'accepted',
  });
  const [selected, setSelected] = useState<{contract: string; term: TermId}>({
    contract: 'larchpay',
    term: 'cap',
  });
  const [isTermOpen, setIsTermOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<TermId | null>(null);
  const [openRow, setOpenRow] = useState<string | null>('larchpay');
  const [isListOpen, setIsListOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);

  const matches = (contract: Contract, term: TermId) => {
    const cell = contract.cells[term];
    const decision = decisions[keyOf(contract.id, term)];
    if (filter === 'off') return isOff(cell, decision);
    if (filter === 'check') return isUnsure(cell, decision);
    return true;
  };

  const all = CONTRACTS.flatMap(contract =>
    TERMS.map(term => ({contract, term, decision: decisions[keyOf(contract.id, term.id)]})),
  );
  const offCount = all.filter(item =>
    isOff(item.contract.cells[item.term.id], item.decision),
  ).length;
  const checkCount = all.filter(item =>
    isUnsure(item.contract.cells[item.term.id], item.decision),
  ).length;
  const redlines = all.filter(item => item.decision === 'fixed');

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    const list = CONTRACTS.filter(contract =>
      \`\${contract.vendor} \${contract.kind}\`.toLowerCase().includes(text),
    );
    if (sort === null) return list;
    // Sorting reads the original risk so rows stay put while you work.
    return [...list].sort((a, b) => WEIGHT[b.cells[sort].risk] - WEIGHT[a.cells[sort].risk]);
  }, [query, sort]);
  const visible = rows.filter(contract => TERMS.some(term => matches(contract, term.id)));

  const contract = CONTRACTS.find(item => item.id === selected.contract) as Contract;
  const term = termOf(selected.term);

  const select = (contractId: string, termId: TermId) => {
    setSelected({contract: contractId, term: termId});
    if (!isWide) setIsTermOpen(true);
  };

  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    const row = visible.findIndex(item => item.id === selected.contract) + step[0];
    const column = TERMS.findIndex(item => item.id === selected.term) + step[1];
    const nextRow = visible[row];
    const nextTerm = TERMS[column];
    if (!nextRow || !nextTerm) return;
    setSelected({contract: nextRow.id, term: nextTerm.id});
    document.getElementById(\`cell-\${keyOf(nextRow.id, nextTerm.id)}\`)?.focus();
  };

  const decide = (decision: Decision | null) =>
    setDecisions(map => {
      const next = {...map};
      const key = keyOf(selected.contract, selected.term);
      if (decision === null) delete next[key];
      else next[key] = decision;
      return next;
    });

  const exportCsv = () => {
    const quote = (value: string) => \`"\${value.replace(/"/g, '""')}"\`;
    const lines = [
      ['Contract', ...TERMS.map(item => item.name)].map(quote).join(','),
      ...CONTRACTS.map(item =>
        [
          item.vendor,
          ...TERMS.map(t =>
            decisions[keyOf(item.id, t.id)] === 'fixed' ? t.ours : item.cells[t.id].value,
          ),
        ]
          .map(quote)
          .join(','),
      ),
    ];
    const link = linkRef.current;
    if (!link) return;
    link.href = \`data:text/csv;charset=utf-8,\${encodeURIComponent(lines.join('\\n'))}\`;
    link.click();
  };

  const copyRedlines = () => {
    const text = redlines
      .map(({contract: c, term: t}) => {
        const cell = c.cells[t.id];
        return \`\${c.vendor}, \${cell.section}\\nDelete: \${cell.phrase}\\nInsert: \${t.oursPhrase}\`;
      })
      .join('\\n\\n');
    void navigator.clipboard?.writeText(text);
    setIsCopied(true);
  };

  const panel = (
    <TermPanel
      contract={contract}
      term={term}
      decision={decisions[keyOf(contract.id, term.id)]}
      onDecide={decide}
      onClose={isWide ? undefined : () => setIsTermOpen(false)}
    />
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
                  Atlas vendor contracts
                </Heading>
                <span {...stylex.props(s.sub)}>Kestrel Labs, signing July 20</span>
              </div>
              <a ref={linkRef} href="#export" download="atlas-vendor-contracts.csv" hidden>
                Export
              </a>
              {isPhone ? (
                <IconButton
                  label="Export table"
                  variant="ghost"
                  icon={<Icon icon={DownloadIcon} size="sm" />}
                  onClick={exportCsv}
                />
              ) : (
                <Button
                  label="Export table"
                  icon={<Icon icon={DownloadIcon} size="sm" />}
                  onClick={exportCsv}
                />
              )}
              <Button
                label={redlines.length === 1 ? '1 redline' : \`\${redlines.length} redlines\`}
                variant="primary"
                isDisabled={redlines.length === 0}
                onClick={() => {
                  setIsCopied(false);
                  setIsListOpen(true);
                }}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Contracts" isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.toolbar)}>
                <SegmentedControl label="Show" value={filter} onChange={setFilter}>
                  <SegmentedControlItem value="all" label="All terms" />
                  <SegmentedControlItem value="off" label={\`Off playbook \${offCount}\`} />
                  <SegmentedControlItem value="check" label={\`To check \${checkCount}\`} />
                </SegmentedControl>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Find a contract"
                    isLabelHidden
                    width="100%"
                    placeholder="Find a contract"
                    startIcon={SearchIcon}
                    value={query}
                    onChange={setQuery}
                    hasClear
                  />
                </div>
              </div>
              {visible.length === 0 && (
                <EmptyState
                  title={
                    query.trim() !== ''
                      ? 'No contract matches'
                      : filter === 'off'
                        ? 'Every term is settled'
                        : 'Nothing left to check'
                  }
                  description={
                    query.trim() !== ''
                      ? 'Try a vendor name.'
                      : 'Show all terms to look back over the set.'
                  }
                  actions={
                    <Button
                      label="Show everything"
                      onClick={() => {
                        setQuery('');
                        setFilter('all');
                      }}
                    />
                  }
                />
              )}
              {visible.length > 0 && !isPhone && (
                <div {...stylex.props(s.scroller)}>
                  <table {...stylex.props(s.table)}>
                    <caption
                      style={{
                        position: 'absolute',
                        width: 1,
                        height: 1,
                        overflow: 'hidden',
                        clipPath: 'inset(50%)',
                      }}>
                      Contract terms compared with the playbook
                    </caption>
                    <thead>
                      <tr>
                        <td {...stylex.props(s.corner)} />
                        {TERMS.map(item => (
                          <th
                            key={item.id}
                            scope="col"
                            aria-sort={sort === item.id ? 'descending' : undefined}
                            {...stylex.props(s.th)}>
                            <button
                              type="button"
                              aria-label={\`\${item.name}, we ask for \${item.ours}. Sort by risk\`}
                              onClick={() => setSort(sort === item.id ? null : item.id)}
                              {...stylex.props(s.thButton)}>
                              <span {...stylex.props(s.thName)}>
                                {item.name}
                                {sort === item.id && <Icon icon={ArrowDownIcon} size="xsm" />}
                              </span>
                              <span {...stylex.props(s.thOurs)}>{item.ours}</span>
                              <TermStrip term={item.id} decisions={decisions} />
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map(item => (
                        <tr key={item.id}>
                          <th scope="row" {...stylex.props(s.rowHead)}>
                            <span {...stylex.props(s.vendor)}>{item.vendor}</span>
                            <span {...stylex.props(s.sub)}>{item.kind}</span>
                          </th>
                          {TERMS.map(t => (
                            <td key={t.id} {...stylex.props(s.td)}>
                              <MatrixCell
                                contract={item}
                                term={t}
                                decision={decisions[keyOf(item.id, t.id)]}
                                isSelected={
                                  isWide && selected.contract === item.id && selected.term === t.id
                                }
                                isFaded={!matches(item, t.id)}
                                onSelect={() => select(item.id, t.id)}
                                onMove={move}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {visible.length > 0 && isPhone && (
                <ul {...stylex.props(s.plain, s.scroller)}>
                  {visible.map(item => {
                    const isOpen = openRow === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenRow(isOpen ? null : item.id)}
                          {...stylex.props(s.contractRow)}>
                          <span style={{minWidth: 0}}>
                            <span {...stylex.props(s.vendor)}>{item.vendor}</span>
                            <span {...stylex.props(s.sub)}>{item.kind}</span>
                          </span>
                          <span aria-hidden="true" {...stylex.props(s.heat)}>
                            {TERMS.map(t => {
                              const look = lookOf(
                                item.cells[t.id],
                                decisions[keyOf(item.id, t.id)],
                              );
                              return (
                                <span
                                  key={t.id}
                                  {...stylex.props(
                                    s.heatSquare,
                                    look === 'major' && s.tickMajor,
                                    look === 'minor' && s.tickMinor,
                                    look === 'fixed' && s.tickFixed,
                                  )}
                                />
                              );
                            })}
                          </span>
                          <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                            <Icon icon={ChevronDownIcon} size="sm" />
                          </span>
                        </button>
                        {isOpen && (
                          <div {...stylex.props(s.termRows)}>
                            {TERMS.filter(t => matches(item, t.id)).map(t => (
                              <div key={t.id} {...stylex.props(s.termRow)}>
                                {t.name}
                                <MatrixCell
                                  isPhone
                                  contract={item}
                                  term={t}
                                  decision={decisions[keyOf(item.id, t.id)]}
                                  isSelected={false}
                                  isFaded={false}
                                  onSelect={() => select(item.id, t.id)}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel
              hasDivider
              width={408}
              padding={0}
              role="complementary"
              label="Selected term">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isWide && (
        <Drawer
          isOpen={isTermOpen}
          onOpenChange={setIsTermOpen}
          side="end"
          width={440}
          experimental={{isFullWidthOnMobile: true}}
          label={\`\${contract.vendor}, \${term.name}\`}
          padding={0}>
          {panel}
        </Drawer>
      )}
      <Dialog isOpen={isListOpen} onOpenChange={setIsListOpen} width={600}>
        <DialogHeader
          title="Redlines"
          subtitle="Changes to send back to each vendor"
          onOpenChange={setIsListOpen}
        />
        <div {...stylex.props(s.dialogBody)}>
          {redlines.map(({contract: c, term: t}) => (
            <div key={keyOf(c.id, t.id)} {...stylex.props(s.redline)}>
              <h3 {...stylex.props(s.clauseHead)}>
                {c.vendor}
                <span {...stylex.props(s.clauseWhere)}>
                  {t.name}, {c.cells[t.id].section}
                </span>
              </h3>
              <p {...stylex.props(s.redlineText)}>
                <Redline term={t} cell={c.cells[t.id]} />
              </p>
            </div>
          ))}
        </div>
        <div {...stylex.props(s.dialogFoot)}>
          <Button
            label={isCopied ? 'Copied' : 'Copy all'}
            variant="primary"
            icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
            onClick={copyRedlines}
          />
        </div>
      </Dialog>
    </div>
  );
}

/** One tick per contract, worst first, so a bad column shows from across the room. */
function TermStrip({term, decisions}: {term: TermId; decisions: Decisions}) {
  const order: Look[] = ['major', 'minor', 'fixed', 'accepted', 'ok'];
  const looks = CONTRACTS.map(contract =>
    lookOf(contract.cells[term], decisions[keyOf(contract.id, term)]),
  );
  looks.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return (
    <span aria-hidden="true" {...stylex.props(s.strip)}>
      {looks.map((look, index) => (
        <span
          key={index}
          {...stylex.props(
            s.stripTick,
            look === 'major' && s.tickMajor,
            look === 'minor' && s.tickMinor,
            look === 'fixed' && s.tickFixed,
          )}
        />
      ))}
    </span>
  );
}
`;export{e as default};