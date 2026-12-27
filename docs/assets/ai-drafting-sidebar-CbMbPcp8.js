var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Drafting Sidebar. A contract on the left, a drafting assistant on the
 * right. Pick a section, compare the firm's positions as a redline, and put
 * one into the contract with a single click.
 *
 * Frame: LayoutHeader (mark, title, redline switch, change list) |
 * LayoutContent: the contract | LayoutPanel end 416: the drafting sidebar.
 *
 * Every redline is computed from the two texts, so an inserted draft, a typed
 * instruction and an undo all show exactly what changed. Typed instructions
 * understand "replace x with y", "remove x" and "add x". A section that holds
 * an open edit from the other side cannot be redrafted until that is settled.
 *
 * Responsive contract:
 * - >=1080px: contract and sidebar side by side, each scrolling on its own.
 * - <1080px: the contract fills the page. The chosen section docks to the
 *   bottom edge and its draft opens in a sheet.
 *
 * Fixture policy: one fictional contract. No clocks, randomness or network.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowUpIcon,
  BookOpenIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  Undo2Icon,
} from 'lucide-react';

// ============= FIXTURES =============

interface Source {
  kind: 'playbook' | 'deal';
  title: string;
  quote: string;
}

interface Draft {
  id: string;
  label: string;
  text: string;
  why: string;
  sources: Source[];
}

interface Section {
  id: string;
  title: string;
  text: string;
  drafts: Draft[];
  /** An edit the other side has proposed and nobody has settled yet. */
  theirs?: string;
}

interface Part {
  number: string;
  title: string;
  sections: Section[];
}

const PARTS: Part[] = [
  {
    number: '8',
    title: 'Indemnification',
    sections: [
      {
        id: '8.1',
        title: 'Skylark’s indemnity',
        text: 'Skylark will defend Kestrel against any third-party claim that the Services infringe a patent, copyright or trademark, and will pay the damages finally awarded.',
        drafts: [
          {
            id: 'preferred',
            label: 'Preferred',
            text: 'Skylark will defend, indemnify and hold harmless Kestrel against any third-party claim that the Services infringe or misappropriate a patent, copyright, trademark or trade secret, and will pay all damages, settlements and reasonable legal fees.',
            why: 'Adds trade secrets, settlements and legal fees, which the current text leaves with Kestrel.',
            sources: [
              {kind: 'playbook', title: 'Playbook, IP indemnity', quote: 'Cover all four kinds of IP. Fees and settlements must be named.'},
              {kind: 'deal', title: 'Larchpay agreement, 8.1', quote: 'Vendor shall pay all damages, settlements and reasonable legal fees arising from the claim.'},
            ],
          },
          {
            id: 'fallback',
            label: 'Fallback',
            text: 'Skylark will defend Kestrel against any third-party claim that the Services infringe or misappropriate a patent, copyright, trademark or trade secret, and will pay the damages finally awarded and any settlement Skylark approves.',
            why: 'Gives up legal fees but keeps trade secrets, which matter most for Atlas.',
            sources: [{kind: 'playbook', title: 'Playbook, IP indemnity', quote: 'Fees may be dropped if trade secrets stay in.'}],
          },
        ],
      },
      {
        id: '8.2',
        title: 'Kestrel’s indemnity',
        text: 'Kestrel will defend Skylark against any third-party claim arising from Customer Data or from any use of the Services.',
        drafts: [
          {
            id: 'preferred',
            label: 'Preferred',
            text: 'Kestrel will defend Skylark against any third-party claim that Customer Data infringes a copyright or trademark.',
            why: 'Limits Kestrel to what it controls. “Any use of the Services” would cover Skylark’s own faults.',
            sources: [{kind: 'playbook', title: 'Playbook, customer indemnity', quote: 'Never accept “any use”. Tie it to data the customer supplied.'}],
          },
          {
            id: 'fallback',
            label: 'Fallback',
            text: 'Kestrel will defend Skylark against any third-party claim arising from Customer Data or from Kestrel’s use of the Services in breach of this Agreement.',
            why: 'Accepts use of the Services, but only where Kestrel broke the agreement.',
            sources: [{kind: 'playbook', title: 'Playbook, customer indemnity', quote: 'Use in breach of the agreement is an acceptable middle ground.'}],
          },
        ],
      },
    ],
  },
  {
    number: '9',
    title: 'Limitation of liability',
    sections: [
      {
        id: '9.1',
        title: 'Cap',
        text: 'Neither party’s total liability under this Agreement will exceed the fees paid in the six months before the claim.',
        drafts: [
          {
            id: 'preferred',
            label: 'Preferred',
            text: 'Neither party’s total liability under this Agreement will exceed the greater of $2,000,000 and the fees paid or payable in the twenty-four months before the claim.',
            why: 'Six months of fees is $310,000. An Atlas outage would cost Kestrel more than that in a week.',
            sources: [
              {kind: 'playbook', title: 'Playbook, liability cap', quote: 'Open at 24 months with a dollar floor. Settle no lower than 12.'},
              {kind: 'deal', title: 'Larchpay agreement, 9.1', quote: 'The greater of $1,500,000 and the fees payable in the prior eighteen months.'},
            ],
          },
          {
            id: 'fallback',
            label: 'Fallback',
            text: 'Neither party’s total liability under this Agreement will exceed the fees paid or payable in the twelve months before the claim.',
            why: 'Twelve months is where most of the firm’s cloud deals end. It doubles the cover Kestrel has now.',
            sources: [{kind: 'playbook', title: 'Playbook, liability cap', quote: 'Settle no lower than 12 months.'}],
          },
        ],
      },
      {
        id: '9.2',
        title: 'Exceptions to the cap',
        text: 'The cap in Section 9.1 does not apply to Customer’s payment obligations, to a breach of confidentiality, or to any claim under Section 8.',
        drafts: [
          {
            id: 'preferred',
            label: 'Preferred',
            text: 'The cap in Section 9.1 does not apply to a breach of confidentiality, to a breach of data security, or to Skylark’s obligations under Section 8.1.',
            why: 'The current text leaves Kestrel’s own indemnity uncapped. This keeps only Skylark’s uncapped, and adds data security.',
            sources: [
              {kind: 'playbook', title: 'Playbook, exceptions to the cap', quote: 'Only the vendor’s indemnity sits outside the cap. Ask for data security every time.'},
              {kind: 'deal', title: 'Larchpay agreement, 9.2', quote: 'The limitation shall not apply to breach of Section 7 or Vendor’s obligations under Section 8.1.'},
            ],
          },
          {
            id: 'fallback',
            label: 'Fallback',
            text: 'The cap in Section 9.1 does not apply to Customer’s payment obligations or to a breach of confidentiality. Skylark’s obligations under Section 8.1 are subject to a separate cap of twice the fees paid in the twelve months before the claim.',
            why: 'If Skylark will not go uncapped, a second cap at twice the fees still protects Kestrel. It was accepted in 34 of the last 50 deals.',
            sources: [{kind: 'playbook', title: 'Playbook, exceptions to the cap', quote: 'A super-cap of two times fees is acceptable for IP claims.'}],
          },
        ],
      },
      {
        id: '9.3',
        title: 'Excluded losses',
        text: 'Neither party is liable for indirect or consequential loss, including lost profits, even if it was told the loss was possible.',
        drafts: [
          {
            id: 'preferred',
            label: 'Preferred',
            text: 'Neither party is liable for indirect or consequential loss, even if it was told the loss was possible. The cost of notifying users, restoring data and buying replacement services counts as direct loss.',
            why: 'Names the costs a breach would really cause, so nobody can argue later that they were indirect.',
            sources: [{kind: 'playbook', title: 'Playbook, excluded losses', quote: 'List notification, restoration and cover as direct loss.'}],
          },
        ],
      },
    ],
  },
  {
    number: '11',
    title: 'Term and renewal',
    sections: [
      {
        id: '11.1',
        title: 'Term',
        text: 'This Agreement starts on the Effective Date and runs for three years.',
        drafts: [],
      },
      {
        id: '11.2',
        title: 'Renewal',
        text: 'It renews for one year at a time unless either party gives thirty days’ notice before the term ends.',
        theirs: 'It renews for two years at a time unless either party gives one hundred and twenty days’ notice before the term ends.',
        drafts: [
          {
            id: 'preferred',
            label: 'Preferred',
            text: 'It renews for one year at a time only if Kestrel confirms in writing before the term ends. Fees on renewal may rise by no more than three percent.',
            why: 'Kestrel chooses to renew instead of having to remember to leave, and the price is held.',
            sources: [{kind: 'playbook', title: 'Playbook, renewal', quote: 'Prefer opt-in. Always pair renewal with a price limit.'}],
          },
          {
            id: 'fallback',
            label: 'Fallback',
            text: 'It renews for one year at a time unless either party gives thirty days’ notice before the term ends. Fees on renewal may rise by no more than five percent.',
            why: 'Keeps automatic renewal but adds a price limit.',
            sources: [{kind: 'playbook', title: 'Playbook, renewal', quote: 'Automatic renewal is fine with thirty days and a limit of five percent.'}],
          },
        ],
      },
    ],
  },
];

const SECTIONS = PARTS.flatMap(part => part.sections);
const sectionOf = (id: string) => SECTIONS.find(section => section.id === id) ?? SECTIONS[0];

// ============= MODEL =============

interface Run {
  kind: 'same' | 'del' | 'ins';
  text: string;
}

/** Word-level redline. Short islands between two changes join the change. */
function redline(before: string, after: string): Run[] {
  const a = before.split(' ');
  const b = after.split(' ');
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const chunks: {same: string[]; del: string[]; ins: string[]}[] = [{same: [], del: [], ins: []}];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const last = chunks[chunks.length - 1];
    if (i < a.length && j < b.length && a[i] === b[j]) {
      if (last.del.length + last.ins.length > 0) chunks.push({same: [a[i]], del: [], ins: []});
      else last.same.push(a[i]);
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) last.del.push(a[i++]);
    else last.ins.push(b[j++]);
  }
  const joined: typeof chunks = [];
  for (const chunk of chunks) {
    const previous = joined[joined.length - 1];
    const isIsland = chunk.same.length <= 2 && chunk.del.length + chunk.ins.length > 0;
    if (previous && isIsland && previous.del.length + previous.ins.length > 0) {
      previous.del.push(...chunk.same, ...chunk.del);
      previous.ins.push(...chunk.same, ...chunk.ins);
    } else joined.push({same: [...chunk.same], del: [...chunk.del], ins: [...chunk.ins]});
  }
  return joined.flatMap(chunk => [
    {kind: 'same' as const, text: chunk.same.join(' ')},
    {kind: 'del' as const, text: chunk.del.join(' ')},
    {kind: 'ins' as const, text: chunk.ins.join(' ')},
  ]).filter(run => run.text !== '');
}

const sentence = (text: string) => {
  const trimmed = text.trim().replace(/[.\\s]+$/, '');
  return \`\${trimmed.charAt(0).toUpperCase()}\${trimmed.slice(1)}.\`;
};

/** Applies "replace x with y", "remove x" or "add x". Null when it cannot. */
function applyInstruction(text: string, instruction: string): {text: string} | {missing: string} | null {
  const bare = (value: string) => value.trim().replace(/^["“‘']|["”’'.]$/g, '').trim();
  const swap = /^(?:replace|change)\\s+(.+?)\\s+(?:with|to)\\s+(.+)$/i.exec(instruction.trim());
  const cut = /^(?:remove|delete)\\s+(.+)$/i.exec(instruction.trim());
  const add = /^add\\s+(.+)$/i.exec(instruction.trim());
  if (add) return {text: \`\${text} \${sentence(bare(add[1]))}\`};
  const find = swap ? bare(swap[1]) : cut ? bare(cut[1]) : '';
  if (find === '') return null;
  const at = text.toLowerCase().indexOf(find.toLowerCase());
  if (at < 0) return {missing: find};
  const next = \`\${text.slice(0, at)}\${swap ? bare(swap[2]) : ''}\${text.slice(at + find.length)}\`;
  return {text: next.replace(/\\s+/g, ' ').replace(/\\s+([,.])/g, '$1').trim()};
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282C)',
  '--color-text-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-icon-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--cw-soft': 'light-dark(#E3F0F1, #1D3235)',
  '--cw-ins': 'light-dark(#0B6B3A, #83DEA8)',
  '--cw-ins-bg': 'light-dark(#DDF5E6, #173826)',
  '--cw-del': 'light-dark(#A3243B, #FFA3B0)',
  '--cw-their': 'light-dark(#7A3696, #DDA9EE)',
  '--cw-their-bg': 'light-dark(#F5E8FA, #2D2433)',
} as CSSProperties;

const NARROW = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

const settle = stylex.keyframes({
  from: {backgroundColor: 'var(--cw-ins-bg)'},
  to: {backgroundColor: 'transparent'},
});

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
  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 30, height: 30, flexShrink: 0},
  title: {flex: 1, minWidth: 0},
  titleName: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  // ---- contract ----
  scroller: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', backgroundColor: 'var(--color-background-surface)'},
  paper: {
    maxWidth: 736,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-3)'},
    paddingBlockStart: {default: 40, [PHONE]: 'var(--spacing-5)'},
    paddingBlockEnd: {default: 96, [NARROW]: 140},
  },
  part: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    fontFamily: SERIF,
    fontSize: 21,
    lineHeight: '28px',
    fontWeight: 700,
  },
  partNext: {marginBlockStart: 'var(--spacing-7)'},
  section: {
    display: 'grid',
    gridTemplateColumns: {default: '40px minmax(0, 1fr)', [PHONE]: '34px minmax(0, 1fr)'},
    columnGap: 'var(--spacing-2)',
    width: '100%',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: SERIF,
    fontSize: {default: 17, [PHONE]: 16},
    lineHeight: {default: '30px', [PHONE]: '27px'},
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
    scrollMarginBlock: 80,
  },
  sectionOn: {backgroundColor: 'var(--cw-soft)'},
  sectionNumber: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  sectionTitle: {fontWeight: 700},
  ins: {
    color: 'var(--cw-ins)',
    textDecorationLine: 'underline',
    textDecorationThickness: 1.5,
    textUnderlineOffset: 4,
    borderRadius: 3,
  },
  insFresh: {
    animationName: settle,
    animationDuration: {default: '1800ms', [CALM]: '1ms'},
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  del: {color: 'var(--cw-del)', textDecorationLine: 'line-through', textDecorationThickness: 1.5},
  their: {color: 'var(--cw-their)'},
  theirBox: {
    display: 'block',
    marginBlockStart: 'var(--spacing-1)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--cw-their)',
  },
  // ---- sidebar ----
  side: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  sideBody: {flex: 1, minHeight: 0, overflowY: 'auto', padding: 'var(--spacing-5)', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)'},
  sheetBody: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-4)'},
  sideTop: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-1)'},
  sideTitle: {margin: 0, flex: 1, minWidth: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  sideNumber: {color: 'var(--color-text-secondary)', fontWeight: 400, marginInlineEnd: 8, fontVariantNumeric: 'tabular-nums'},
  draft: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  draftIn: {borderColor: 'var(--cw-ins)'},
  draftText: {margin: 0, padding: 'var(--spacing-4)', fontFamily: SERIF, fontSize: 16, lineHeight: '27px'},
  draftBar: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 52, paddingInline: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-3)'},
  done: {display: 'inline-flex', alignItems: 'center', gap: 6, flex: 1, fontWeight: 600, color: 'var(--cw-ins)'},
  why: {margin: 0, fontSize: 14, lineHeight: '22px'},
  sources: {display: 'grid', marginInline: 'calc(-1 * var(--spacing-2))'},
  source: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) 16px',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: '100%',
    minHeight: 36,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
  },
  chevron: {display: 'grid', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  chevronOpen: {transform: 'rotate(180deg)'},
  quote: {
    margin: 0,
    marginInline: '36px var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-2)',
    fontFamily: SERIF,
    fontSize: 15,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
  },
  held: {display: 'grid', gap: 'var(--spacing-3)', padding: 'var(--spacing-4)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--cw-their-bg)'},
  heldTitle: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  heldText: {margin: 0, fontFamily: SERIF, fontSize: 16, lineHeight: '27px'},
  settled: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  settledText: {flex: 1, color: 'var(--color-text-secondary)'},
  buttons: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)'},
  ask: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'start',
    gap: 'var(--spacing-2)',
    padding: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
  },
  askSheet: {paddingInline: 0, backgroundColor: 'transparent'},
  empty: {paddingBlock: 'var(--spacing-2)', color: 'var(--color-text-secondary)', lineHeight: '22px', margin: 0},
  // ---- change list ----
  changes: {display: 'grid', gap: 2},
  changeNumber: {display: 'inline-block', width: 40, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  change: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 40},
  changeName: {
    minHeight: 32,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: RING,
  },
  // ---- dock ----
  dock: {
    position: 'fixed',
    insetInline: 'var(--spacing-3)',
    insetBlockEnd: 'var(--spacing-3)',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  dockText: {flex: 1, minWidth: 0},
  dockName: {fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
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

function Redline({before, after, isFresh = false}: {before: string; after: string; isFresh?: boolean}) {
  const runs = redline(before, after);
  return runs.map((run, index) => {
    const gap = index < runs.length - 1 ? ' ' : '';
    if (run.kind === 'del') return <span key={index}><del {...stylex.props(s.del)}>{run.text}</del>{gap}</span>;
    if (run.kind === 'ins') return <span key={index}><ins {...stylex.props(s.ins, isFresh && s.insFresh)}>{run.text}</ins>{gap}</span>;
    return <span key={index}>{run.text}{gap}</span>;
  });
}

function SourceRow({source}: {source: Source}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} {...stylex.props(s.source)}>
        <Icon icon={source.kind === 'playbook' ? BookOpenIcon : FileTextIcon} size="sm" color="secondary" />
        {source.title}
        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}><Icon icon={ChevronDownIcon} size="sm" color="secondary" /></span>
      </button>
      {isOpen ? <blockquote {...stylex.props(s.quote)}>“{source.quote}”</blockquote> : null}
    </div>
  );
}

// ============= PAGE =============

type Texts = Record<string, string>;

const START: Texts = {'8.2': sectionOf('8.2').drafts[0].text};

export default function AiDraftingSidebar() {
  const isNarrow = useMediaQuery('(max-width: 1079px)');
  /** Sections whose text differs from the version Skylark last sent. */
  const [edited, setEdited] = useState<Texts>(START);
  const [settled, setSettled] = useState<Record<string, 'kept' | 'refused'>>({});
  const [target, setTarget] = useState('9.2');
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<Texts>({});
  const [ask, setAsk] = useState('');
  const [askError, setAskError] = useState('');
  const [view, setView] = useState('redline');
  const [fresh, setFresh] = useState('');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);

  const section = sectionOf(target);
  const original = settled[section.id] === 'kept' && section.theirs ? section.theirs : section.text;
  const current = edited[section.id] ?? original;
  const isHeld = Boolean(section.theirs) && settled[section.id] === undefined;
  const picked = choice[section.id] ?? (custom[section.id] ? 'custom' : section.drafts[0]?.id ?? '');
  const draft = section.drafts.find(item => item.id === picked);
  const proposal = picked === 'custom' ? custom[section.id] : draft?.text;
  const isInserted = proposal !== undefined && edited[section.id] === proposal;
  const changed = SECTIONS.filter(item => edited[item.id] !== undefined);
  const place = SECTIONS.indexOf(section);

  useEffect(() => {
    const row = paperRef.current?.querySelector(\`[data-section="\${target}"]\`);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row?.scrollIntoView({block: 'nearest', behavior: calm ? 'auto' : 'smooth'});
  }, [target]);

  function choose(id: string) {
    setTarget(id);
    setAsk('');
    setAskError('');
  }
  function insert(id: string, text: string) {
    setEdited(all => ({...all, [id]: text}));
    setFresh(id);
    setIsSheetOpen(false);
  }
  function undo(id: string) {
    setEdited(({[id]: _gone, ...rest}) => rest);
  }
  function submitAsk() {
    if (ask.trim() === '') return;
    const result = applyInstruction(proposal ?? current, ask);
    if (result === null) setAskError('Start with replace, remove or add.');
    else if ('missing' in result) setAskError(\`“\${result.missing}” is not in this draft.\`);
    else {
      setCustom(all => ({...all, [section.id]: result.text}));
      setChoice(all => ({...all, [section.id]: 'custom'}));
      setAsk('');
      setAskError('');
    }
  }

  const composer = isHeld ? null : (
    <form
      {...stylex.props(s.ask, isNarrow && s.askSheet)}
      onSubmit={event => {
        event.preventDefault();
        submitAsk();
      }}>
      <TextInput
        label="Change this draft"
        isLabelHidden
        size="lg"
        placeholder="Replace, remove or add words"
        value={ask}
        onChange={value => {
          setAsk(value);
          setAskError('');
        }}
        status={askError ? {type: 'error', message: askError} : undefined}
      />
      <IconButton type="submit" size="lg" variant="primary" label="Change draft" icon={<Icon icon={ArrowUpIcon} size="sm" />} isDisabled={ask.trim() === ''} />
    </form>
  );

  const sidebar = (
    <>
      <div {...stylex.props(s.sideTop)}>
        <h2 {...stylex.props(s.sideTitle)}><span {...stylex.props(s.sideNumber)}>{section.id}</span>{section.title}</h2>
        <IconButton label="Previous section" variant="ghost" icon={<Icon icon={ChevronLeftIcon} size="sm" />} isDisabled={place === 0} onClick={() => choose(SECTIONS[place - 1].id)} />
        <IconButton label="Next section" variant="ghost" icon={<Icon icon={ChevronRightIcon} size="sm" />} isDisabled={place === SECTIONS.length - 1} onClick={() => choose(SECTIONS[place + 1].id)} />
      </div>

      {isHeld && section.theirs ? (
        <div {...stylex.props(s.held)}>
          <h3 {...stylex.props(s.heldTitle)}>Skylark has an open edit here</h3>
          <p {...stylex.props(s.heldText)}><Redline before={section.text} after={section.theirs} /></p>
          <p {...stylex.props(s.why)}>Settle it first, so your draft does not write over it.</p>
          <div {...stylex.props(s.buttons)}>
            <Button variant="primary" label="Refuse their edit" onClick={() => setSettled(all => ({...all, [section.id]: 'refused'}))} />
            <Button variant="secondary" label="Accept their edit" onClick={() => setSettled(all => ({...all, [section.id]: 'kept'}))} />
          </div>
        </div>
      ) : null}

      {!isHeld && section.drafts.length + (custom[section.id] ? 1 : 0) > 1 ? (
        <SegmentedControl
          label="Draft"
          layout="fill"
          value={picked}
          onChange={value => setChoice(all => ({...all, [section.id]: value}))}>
          {section.drafts.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.label} />)}
          {custom[section.id] ? <SegmentedControlItem value="custom" label="Yours" /> : null}
        </SegmentedControl>
      ) : null}

      {!isHeld && proposal !== undefined ? (
        <div {...stylex.props(s.draft, isInserted && s.draftIn)}>
          <p {...stylex.props(s.draftText)}><Redline before={original} after={proposal} /></p>
          <div {...stylex.props(s.draftBar)}>
            {isInserted ? (
              <>
                <span {...stylex.props(s.done)}><Icon icon={CheckIcon} size="sm" color="inherit" />In the contract</span>
                <Button variant="ghost" label="Undo" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => undo(section.id)} />
              </>
            ) : (
              <Button variant="primary" label={edited[section.id] ? 'Replace your edit' : 'Insert'} onClick={() => insert(section.id, proposal)} />
            )}
          </div>
        </div>
      ) : null}

      {!isHeld && draft ? (
        <>
          <p {...stylex.props(s.why)}>{draft.why}</p>
          <div {...stylex.props(s.sources)}>
            {draft.sources.map(source => <SourceRow key={\`\${section.id}\${draft.id}\${source.title}\`} source={source} />)}
          </div>
        </>
      ) : null}

      {!isHeld && section.theirs ? (
        <div {...stylex.props(s.settled)}>
          <span {...stylex.props(s.settledText)}>You {settled[section.id] === 'kept' ? 'accepted' : 'refused'} Skylark’s edit.</span>
          <Button
            size="sm"
            variant="ghost"
            label="Reopen it"
            onClick={() => {
              setSettled(({[section.id]: _gone, ...rest}) => rest);
              undo(section.id);
            }}
          />
        </div>
      ) : null}

      {!isHeld && proposal === undefined ? (
        <p {...stylex.props(s.empty)}>The playbook has no position on this section. Say what to change below.</p>
      ) : null}
    </>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.title)}>
                <h1 {...stylex.props(s.titleName)}>Skylark Cloud agreement</h1>
                {isNarrow ? null : <div {...stylex.props(s.quiet)}>For Kestrel Labs, draft 5</div>}
              </div>
              {isNarrow ? null : (
                <SegmentedControl label="View" size="sm" value={view} onChange={setView}>
                  <SegmentedControlItem value="redline" label="Redline" />
                  <SegmentedControlItem value="clean" label="Clean" />
                </SegmentedControl>
              )}
              <Popover
                label="Changes"
                isOpen={isListOpen}
                onOpenChange={setIsListOpen}
                alignment="end"
                width={300}
                content={
                  changed.length === 0 ? (
                    <p {...stylex.props(s.empty)}>No changes yet.</p>
                  ) : (
                    <div {...stylex.props(s.changes)}>
                      {changed.map(item => (
                        <div key={item.id} {...stylex.props(s.change)}>
                          <button
                            type="button"
                            {...stylex.props(s.changeName)}
                            onClick={() => {
                              choose(item.id);
                              setIsListOpen(false);
                            }}>
                            <span {...stylex.props(s.changeNumber)}>{item.id}</span>{item.title}
                          </button>
                          <Button size="sm" variant="ghost" label={\`Undo \${item.id}\`} onClick={() => undo(item.id)}>Undo</Button>
                        </div>
                      ))}
                    </div>
                  )
                }>
                <Button variant="secondary" label={changed.length === 1 ? '1 change' : \`\${changed.length} changes\`} />
              </Popover>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.scroller)}>
              <div ref={paperRef} {...stylex.props(s.paper)}>
                {PARTS.map((part, index) => (
                  <section key={part.number}>
                    <h2 {...stylex.props(s.part, index > 0 && s.partNext)}>{part.number}. {part.title}</h2>
                    {part.sections.map(item => {
                      const isOn = item.id === target;
                      const base = settled[item.id] === 'kept' && item.theirs ? item.theirs : item.text;
                      const now = edited[item.id] ?? base;
                      const isOpenEdit = item.theirs !== undefined && settled[item.id] === undefined;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-section={item.id}
                          aria-pressed={isOn}
                          onClick={() => choose(item.id)}
                          {...stylex.props(s.section, isOn && s.sectionOn)}>
                          <span {...stylex.props(s.sectionNumber)}>{item.id}</span>
                          <span>
                            <span {...stylex.props(s.sectionTitle)}>{item.title}. </span>
                            {view === 'clean' ? now : <Redline key={now} before={base} after={now} isFresh={fresh === item.id} />}
                            {isOpenEdit ? <span {...stylex.props(s.theirBox)}>Skylark wants to change this</span> : null}
                          </span>
                        </button>
                      );
                    })}
                  </section>
                ))}
              </div>
            </div>
            {isNarrow ? (
              <div {...stylex.props(s.dock)}>
                <div {...stylex.props(s.dockText)}>
                  <div {...stylex.props(s.dockName)}>{section.id} {section.title}</div>
                  <div {...stylex.props(s.quiet)}>
                    {isHeld ? 'Skylark has an open edit' : isInserted ? 'In the contract' : section.drafts.length === 0 ? 'No playbook position' : section.drafts.length === 1 ? '1 draft ready' : \`\${section.drafts.length} drafts ready\`}
                  </div>
                </div>
                <Button variant="primary" size="lg" label={isHeld ? 'Settle' : isInserted ? 'Review' : 'See draft'} onClick={() => setIsSheetOpen(true)} />
              </div>
            ) : null}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider padding={0} width={416} isScrollable={false} label="Drafting">
              <div {...stylex.props(s.side)}>
                <div {...stylex.props(s.sideBody)}>{sidebar}</div>
                {composer}
              </div>
            </LayoutPanel>
          )
        }
      />
      {isNarrow ? (
        <BottomSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} label={\`Draft for \${section.id}\`}>
          <div {...stylex.props(s.sheetBody)}>{sidebar}{composer}</div>
        </BottomSheet>
      ) : null}
    </div>
  );
}
`;export{e as default};