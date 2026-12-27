var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Clause Library & Playbook. For each kind of clause: what the firm asks for,
 * the two steps it may give away, and the point where it leaves. The other
 * side's draft is pinned to the same ladder, so it is clear how far apart the
 * two are, and any step goes into the draft with one click.
 *
 * Frame: LayoutHeader (mark, agreement, send) | LayoutPanel start 264: the
 * library | LayoutContent: the ladder for one clause | LayoutPanel end 408:
 * the draft, with every insertion shown as a redline.
 *
 * Each step marks the words that changed from the step above it, so what is
 * being given away is always visible. A step that needs a partner goes into
 * the draft, but the draft cannot be sent while one is waiting.
 *
 * Responsive contract:
 * - >=1240px: library, ladder and draft side by side.
 * - 880-1239px: the draft of the open clause moves under its ladder.
 * - <880px: the library becomes a selector at the top.
 *
 * Fixture policy: fictional agreement and deal counts, fixed text only.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ClockIcon, SearchIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

const OTHER_SIDE = 'Larchpay';
const PARTNER = 'Eleanor Marlow';

interface Step {
  gist: string;
  text: string;
  /** When to offer it. */
  when: string;
  deals: number;
}

interface Clause {
  id: string;
  name: string;
  /** Asked for, first step down, second step down. The last needs a partner. */
  steps: [Step, Step, Step];
  leave: {gist: string; deals: number};
  /** What the other side wrote, and where that sits: 1.5 is between two steps, 3 is where we leave. */
  theirs?: {text: string; place: number; gist: string};
}

const STEP_NAMES = ['Ask for', 'Fallback 1', 'Fallback 2'];
const PARTNER_STEP = 2;

const CLAUSES: Clause[] = [
  {
    id: 'cap',
    name: 'Liability cap',
    steps: [
      {
        gist: '24 months of fees, at least $2M',
        text: 'Each party’s total liability is limited to the greater of $2,000,000 and the fees payable in the twenty-four months before the claim.',
        when: 'Always open here. Kestrel’s yearly fees are small next to the money that moves through Larchpay.',
        deals: 118,
      },
      {
        gist: '24 months of fees',
        text: 'Each party’s total liability is limited to the fees payable in the twenty-four months before the claim.',
        when: 'Give up the dollar floor once they accept twenty-four months.',
        deals: 34,
      },
      {
        gist: '12 months of fees',
        text: 'Each party’s total liability is limited to the fees payable in the twelve months before the claim.',
        when: 'Only if card data stays outside the cap.',
        deals: 12,
      },
    ],
    leave: {gist: 'Less than 12 months of fees', deals: 4},
    theirs: {
      gist: '3 months of fees',
      place: 3,
      text: 'Each party’s total liability is limited to the fees paid in the three months before the claim.',
    },
  },
  {
    id: 'breach',
    name: 'Data breach',
    steps: [
      {
        gist: '24 hours, they pay all costs',
        text: 'Larchpay will tell Kestrel of a breach within twenty-four hours and will pay for notices, credit monitoring and the investigation.',
        when: 'Always open here when card data is involved.',
        deals: 71,
      },
      {
        gist: '48 hours, no credit monitoring',
        text: 'Larchpay will tell Kestrel of a breach within forty-eight hours and will pay for notices and the investigation.',
        when: 'Fine when no social security numbers are stored.',
        deals: 40,
      },
      {
        gist: '72 hours, notices only',
        text: 'Larchpay will tell Kestrel of a breach within seventy-two hours and will pay for notices.',
        when: 'Seventy-two hours is the limit in European law. Never go past it.',
        deals: 19,
      },
    ],
    leave: {gist: 'No deadline, or Kestrel pays', deals: 2},
    theirs: {
      gist: '72 hours, notices and investigation',
      place: 1.5,
      text: 'Larchpay will tell Kestrel of a breach within seventy-two hours and will pay for notices and the investigation.',
    },
  },
  {
    id: 'ip',
    name: 'IP indemnity',
    steps: [
      {
        gist: 'All IP claims, no cap',
        text: 'Larchpay will defend Kestrel against any claim that the service infringes intellectual property and will pay every resulting cost.',
        when: 'Always open here. Most vendors accept it.',
        deals: 96,
      },
      {
        gist: 'All IP claims, own cap',
        text: 'Larchpay will defend Kestrel against any claim that the service infringes intellectual property and will pay the resulting costs up to $5,000,000.',
        when: 'Offer a separate cap when they will not go uncapped.',
        deals: 27,
      },
      {
        gist: 'US patents and copyright only',
        text: 'Larchpay will defend Kestrel against any claim that the service infringes a US patent or copyright and will pay the resulting costs up to $5,000,000.',
        when: 'Only if Kestrel sells in the US alone.',
        deals: 8,
      },
    ],
    leave: {gist: 'No defense at all', deals: 1},
    theirs: {
      gist: 'All IP claims, damages only',
      place: 0.5,
      text: 'Larchpay will defend Kestrel against any claim that the service infringes intellectual property and will pay any damages awarded.',
    },
  },
  {
    id: 'exit',
    name: 'Ending early',
    steps: [
      {
        gist: 'Any time, 30 days, refund',
        text: 'Kestrel may end this Agreement at any time with thirty days’ notice and gets back any fees paid in advance.',
        when: 'Open here when fees are paid a year ahead.',
        deals: 52,
      },
      {
        gist: 'Any time, 60 days, refund',
        text: 'Kestrel may end this Agreement at any time with sixty days’ notice and gets back any fees paid in advance.',
        when: 'Costs Kestrel little. Trade it for the refund.',
        deals: 44,
      },
      {
        gist: 'After year one, 90 days',
        text: 'Kestrel may end this Agreement after the first year with ninety days’ notice.',
        when: 'Only when the price was cut for a longer term.',
        deals: 23,
      },
    ],
    leave: {gist: 'Locked in for the whole term', deals: 9},
    theirs: {
      gist: 'Only for a serious breach',
      place: 3,
      text: 'Neither party may end this Agreement before the three-year term is over, except for a serious breach.',
    },
  },
  {
    id: 'price',
    name: 'Price increases',
    steps: [
      {
        gist: 'Fixed for the term',
        text: 'Fees stay the same for the full term.',
        when: 'Open here on terms of three years or less.',
        deals: 63,
      },
      {
        gist: '3% a year',
        text: 'Fees may rise once a year by no more than three percent.',
        when: 'Close to inflation, and easy to budget for.',
        deals: 58,
      },
      {
        gist: '5% a year with notice',
        text: 'Fees may rise once a year by no more than five percent, with sixty days’ notice.',
        when: 'Only together with a right to end early.',
        deals: 21,
      },
    ],
    leave: {gist: 'No limit on increases', deals: 3},
    theirs: {
      gist: '4% a year',
      place: 1.5,
      text: 'Fees may rise once a year by no more than four percent.',
    },
  },
  {
    id: 'audit',
    name: 'Security audits',
    steps: [
      {
        gist: 'Twice a year, they pay',
        text: 'Kestrel may audit Larchpay’s security twice a year at Larchpay’s cost.',
        when: 'Open here for anyone who handles card data.',
        deals: 31,
      },
      {
        gist: 'Once a year, they pay',
        text: 'Kestrel may audit Larchpay’s security once a year at Larchpay’s cost.',
        when: 'What most payment companies already do.',
        deals: 49,
      },
      {
        gist: 'Once a year, Kestrel pays',
        text: 'Kestrel may audit Larchpay’s security once a year at its own cost.',
        when: 'Fine if they also share their yearly report.',
        deals: 37,
      },
    ],
    leave: {gist: 'A report instead of an audit', deals: 6},
    theirs: {
      gist: 'A report on request',
      place: 3,
      text: 'Kestrel may read Larchpay’s yearly security report on request.',
    },
  },
  {
    id: 'law',
    name: 'Governing law',
    steps: [
      {
        gist: 'Delaware',
        text: 'This Agreement is governed by the law of Delaware.',
        when: 'Both companies are formed there.',
        deals: 102,
      },
      {
        gist: 'New York',
        text: 'This Agreement is governed by the law of New York.',
        when: 'Costs nothing. Give it away early.',
        deals: 45,
      },
      {
        gist: 'Home state of whoever is sued',
        text: 'This Agreement is governed by the law of the state where the party being sued is based.',
        when: 'Only to close the last open point.',
        deals: 7,
      },
    ],
    leave: {gist: 'Any law outside the US', deals: 2},
    theirs: {gist: 'New York', place: 1, text: 'This Agreement is governed by the law of New York.'},
  },
  {
    id: 'uptime',
    name: 'Uptime credits',
    steps: [
      {
        gist: '99.95%, credits to 50%',
        text: 'The service will be up 99.95 percent of each month. Below that, Kestrel gets credits of up to fifty percent of the monthly fee.',
        when: 'Open here when checkout depends on the service.',
        deals: 28,
      },
      {
        gist: '99.9%, credits to 25%',
        text: 'The service will be up 99.9 percent of each month. Below that, Kestrel gets credits of up to twenty-five percent of the monthly fee.',
        when: 'Where most payment deals end.',
        deals: 66,
      },
      {
        gist: '99.5%, credits to 10%',
        text: 'The service will be up 99.5 percent of each month. Below that, Kestrel gets credits of up to ten percent of the monthly fee.',
        when: 'Only for services that customers never see.',
        deals: 14,
      },
    ],
    leave: {gist: 'A target without credits', deals: 5},
  },
  {
    id: 'insurance',
    name: 'Insurance',
    steps: [
      {
        gist: '$10M cyber cover',
        text: 'Larchpay will carry at least $10,000,000 of cyber insurance and will name Kestrel on the policy.',
        when: 'Open here when the liability cap is low.',
        deals: 24,
      },
      {
        gist: '$5M cyber cover',
        text: 'Larchpay will carry at least $5,000,000 of cyber insurance and will name Kestrel on the policy.',
        when: 'The usual cover for a company of this size.',
        deals: 47,
      },
      {
        gist: '$5M, proof on request',
        text: 'Larchpay will carry at least $5,000,000 of cyber insurance and will send proof of it on request.',
        when: 'Fine if naming Kestrel holds up the deal.',
        deals: 18,
      },
    ],
    leave: {gist: 'No cyber cover', deals: 3},
  },
];

// ============= MODEL =============

/** What the firm did with a clause: put a step in, or keep their words. */
type Choice = number | 'theirs';
type Choices = Record<string, Choice>;

interface Run {
  kind: 'same' | 'del' | 'ins';
  text: string;
}

/** Word-level redline. Short islands between two changes join the change. */
function redline(before: string, after: string): Run[] {
  const a = before === '' ? [] : before.split(' ');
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
    const isIsland = chunk.same.length <= 1 && chunk.del.length + chunk.ins.length > 0;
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

function clauseOf(id: string): Clause {
  return CLAUSES.find(item => item.id === id) ?? CLAUSES[0];
}
function isAtLeave(clause: Clause): boolean {
  return clause.theirs !== undefined && clause.theirs.place > 2;
}

function standingOf(clause: Clause): string {
  if (!clause.theirs) return \`\${OTHER_SIDE} left this out\`;
  const {place} = clause.theirs;
  if (place > 2) return \`\${OTHER_SIDE} is at the point where we leave\`;
  if (Number.isInteger(place)) return \`\${OTHER_SIDE} matches \${STEP_NAMES[place]}\`;
  return \`\${OTHER_SIDE} sits just below “\${STEP_NAMES[Math.floor(place)]}”\`;
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282C)',
  '--color-text-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-icon-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--cw-soft': 'light-dark(#DFECEF, #1D3235)',
  '--cw-bar': 'light-dark(#A9CDD2, #35666B)',
  '--cw-ins': 'light-dark(#0B6B3A, #83DEA8)',
  '--cw-del': 'light-dark(#A3243B, #FFA3B0)',
  '--cw-their': 'light-dark(#8A3D12, #FFB98A)',
  '--cw-their-bg': 'light-dark(#FCEBDF, #3B2718)',
  '--cw-give': 'light-dark(#FFE9A8, #57461A)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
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
  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 30, height: 30, flexShrink: 0},
  title: {flex: 1, minWidth: 0},
  titleName: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  headNote: {display: {default: 'block', [PHONE]: 'none'}},
  sent: {display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--cw-ins)'},
  // ---- library ----
  library: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-3)'},
  search: {paddingInline: 'var(--spacing-1)'},
  groupTitle: {margin: 0, marginBlockEnd: 'var(--spacing-1)', paddingInline: 'var(--spacing-3)', fontSize: 14, lineHeight: '24px', fontWeight: 600},
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: '100%',
    minHeight: 40,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--cw-soft)', fontWeight: 600},
  done: {display: 'grid', color: 'var(--cw-ins)'},
  waiting: {display: 'grid', color: 'var(--cw-their)'},
  gauge: {width: 40, height: 14, display: 'block'},
  // ---- ladder ----
  scroller: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', backgroundColor: 'var(--color-background-surface)'},
  column: {
    maxWidth: 800,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: {default: 'var(--spacing-7)', [PHONE]: 'var(--spacing-4)'},
  },
  picker: {marginBlockEnd: 'var(--spacing-5)'},
  clauseName: {margin: 0, fontSize: {default: 28, [PHONE]: 24}, lineHeight: {default: '36px', [PHONE]: '30px'}, fontWeight: 600, letterSpacing: '-0.02em'},
  clauseNote: {margin: 0, marginBlockStart: 2, marginBlockEnd: 'var(--spacing-5)', fontSize: 15, lineHeight: '23px', color: 'var(--color-text-secondary)'},
  ladder: {position: 'relative', margin: 0, padding: 0, listStyleType: 'none'},
  rung: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', position: 'relative', paddingInlineStart: {default: 40, [PHONE]: 30}},
  rail: {position: 'absolute', insetInlineStart: 11, insetBlock: 0, width: 2, backgroundColor: 'var(--color-border-emphasized)'},
  railFirst: {top: 28},
  railLast: {bottom: 'auto', height: 28},
  knob: {
    position: 'absolute',
    insetInlineStart: 4,
    top: 20,
    boxSizing: 'border-box',
    width: 16,
    height: 16,
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-surface)',
  },
  knobOn: {borderColor: 'var(--color-accent)', borderWidth: 5},
  knobEnd: {borderRadius: 3, borderColor: 'var(--cw-del)', backgroundColor: 'var(--cw-del)', width: 14, height: 14, insetInlineStart: 5, top: 21},
  knobTheir: {borderColor: 'var(--cw-their)', backgroundColor: 'var(--cw-their)', transform: 'rotate(45deg)', borderRadius: 3, width: 14, height: 14, insetInlineStart: 5, top: 21},
  rungHead: {
    display: 'grid',
    gridTemplateColumns: {default: '92px minmax(0, 1fr) 148px', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    alignContent: 'center',
    minHeight: {default: 56, [PHONE]: 64},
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
  },
  rungStill: {cursor: 'default', backgroundColor: 'transparent'},
  rungName: {fontWeight: 600, whiteSpace: 'nowrap'},
  rungGist: {gridRow: {default: 'auto', [PHONE]: 2}, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, color: 'var(--color-text-secondary)'},
  deals: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 60px', [PHONE]: '60px'}, alignItems: 'center', gap: 'var(--spacing-2)'},
  dealTrack: {display: {default: 'flex', [PHONE]: 'none'}, justifyContent: 'flex-end'},
  dealCount: {textAlign: 'end'},
  dealBar: (width: string) => ({width}),
  dealFill: {height: 10, minWidth: 3, borderRadius: 3, backgroundColor: 'var(--cw-bar)', transitionProperty: 'width', transitionDuration: {default: '240ms', [CALM]: '0ms'}},
  rungBody: {
    display: 'grid',
    gap: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },
  rungText: {margin: 0, fontFamily: SERIF, fontSize: 18, lineHeight: '30px', textWrap: 'pretty'},
  gives: {backgroundColor: 'var(--cw-give)', color: 'inherit', borderRadius: 3, paddingInline: 2, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'},
  gone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  when: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  actions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)'},
  inDraft: {display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 32, fontWeight: 600, color: 'var(--cw-ins)'},
  their: {
    display: 'grid',
    gridTemplateColumns: {default: '92px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 48,
    marginBlock: 'var(--spacing-1)',
    paddingBlock: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--cw-their-bg)',
    fontSize: 15,
    lineHeight: '21px',
  },
  theirName: {fontWeight: 600, color: 'var(--cw-their)'},
  // ---- draft ----
  draft: {paddingBlock: 'var(--spacing-5)', paddingInline: 'var(--spacing-3)'},
  draftInline: {marginBlockStart: 'var(--spacing-6)', paddingBlockStart: 'var(--spacing-5)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  draftTitle: {margin: 0, marginBlockEnd: 'var(--spacing-2)', paddingInline: 'var(--spacing-3)', fontSize: 16, lineHeight: '24px', fontWeight: 600},
  draftClause: {
    display: 'block',
    width: '100%',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: SERIF,
    fontSize: 15,
    lineHeight: '25px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
    scrollMarginBlock: 12,
  },
  draftOn: {backgroundColor: 'var(--cw-soft)'},
  draftName: {fontWeight: 700},
  ins: {color: 'var(--cw-ins)', textDecorationLine: 'underline', textDecorationThickness: 1.5, textUnderlineOffset: 3},
  del: {color: 'var(--cw-del)', textDecorationLine: 'line-through', textDecorationThickness: 1.5},
  tag: {display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 4, fontFamily: 'var(--font-family-body)', fontSize: 13, lineHeight: '20px', fontWeight: 500},
  tagDone: {color: 'var(--cw-ins)'},
  tagWait: {color: 'var(--cw-their)'},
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

/** Four stops from "ask for" to "leave", with their draft pinned to the line. */
function MiniLadder({clause}: {clause: Clause}) {
  if (!clause.theirs) return <span />;
  const x = 4 + (clause.theirs.place / 3) * 32;
  return (
    <svg viewBox="0 0 40 14" role="img" aria-label={standingOf(clause)} {...stylex.props(s.gauge)}>
      <path d="M4 7h32" stroke="var(--color-border-emphasized)" strokeWidth="2" />
      {[0, 1, 2, 3].map(stop => <circle key={stop} cx={4 + (stop / 3) * 32} cy="7" r="2" fill="var(--color-border-emphasized)" />)}
      <rect x={x - 3.4} y="3.6" width="6.8" height="6.8" rx="1.4" transform={\`rotate(45 \${x} 7)\`} fill="var(--cw-their)" stroke="var(--color-background-body)" strokeWidth="1.5" />
    </svg>
  );
}

function Redline({before, after}: {before: string; after: string}) {
  const runs = redline(before, after);
  return runs.map((run, index) => {
    const gap = index < runs.length - 1 ? ' ' : '';
    if (run.kind === 'del') return <span key={index}><del {...stylex.props(s.del)}>{run.text}</del>{gap}</span>;
    if (run.kind === 'ins') return <span key={index}><ins {...stylex.props(s.ins)}>{run.text}</ins>{gap}</span>;
    return <span key={index}>{run.text}{gap}</span>;
  });
}

/** The step's own words, with what it gives away from the step above marked. */
function StepText({above, text}: {above?: string; text: string}) {
  if (above === undefined) return text;
  const runs = redline(above, text);
  return runs.map((run, index) => (
    <span key={index}>
      {run.kind === 'ins' ? <mark {...stylex.props(s.gives)}>{run.text}</mark> : run.kind === 'del' ? <del {...stylex.props(s.gone)}>{run.text}</del> : run.text}
      {index < runs.length - 1 ? ' ' : ''}
    </span>
  ));
}

function Deals({count, most}: {count: number; most: number}) {
  const width = \`\${(count / most) * 100}%\`;
  return (
    <span {...stylex.props(s.deals)}>
      <span {...stylex.props(s.dealTrack)}><span {...stylex.props(s.dealFill, s.dealBar(width))} /></span>
      <span {...stylex.props(s.quiet, s.num, s.dealCount)}>{count} deals</span>
    </span>
  );
}

// ============= PAGE =============

export default function ClauseLibraryPlaybook() {
  const isMedium = useMediaQuery('(max-width: 1239px)');
  const isNarrow = useMediaQuery('(max-width: 879px)');
  const [selected, setSelected] = useState('cap');
  const [openStep, setOpenStep] = useState(1);
  const [choices, setChoices] = useState<Choices>({price: 1, law: 'theirs'});
  const [search, setSearch] = useState('');
  const [isSent, setIsSent] = useState(false);
  const draftRef = useRef<HTMLDivElement>(null);

  const clause = clauseOf(selected);
  const choice = choices[clause.id];
  const most = Math.max(...clause.steps.map(step => step.deals), clause.leave.deals);
  const found = CLAUSES.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase()));
  const inDraft = CLAUSES.filter(item => item.theirs !== undefined || choices[item.id] !== undefined);
  const open = inDraft.filter(item => choices[item.id] === undefined).length;
  const waiting = inDraft.filter(item => choices[item.id] === PARTNER_STEP).length;

  useEffect(() => {
    const row = draftRef.current?.querySelector(\`[data-clause="\${selected}"]\`);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row?.scrollIntoView({block: 'nearest', behavior: calm ? 'auto' : 'smooth'});
  }, [selected, choices]);

  function show(id: string) {
    const next = CLAUSES.find(item => item.id === id);
    if (!next) return;
    const taken = choices[id];
    setSelected(id);
    setOpenStep(typeof taken === 'number' ? taken : Math.min(2, Math.floor(next.theirs?.place ?? 0)));
  }
  function decide(value: Choice | undefined) {
    setIsSent(false);
    setChoices(({[clause.id]: _gone, ...rest}) => (value === undefined ? rest : {...rest, [clause.id]: value}));
  }

  function draftClause(item: Clause) {
    const taken = choices[item.id];
    const before = item.theirs?.text ?? '';
    const after = typeof taken === 'number' ? item.steps[taken].text : before;
    const isOn = item.id === clause.id;
    return (
      <button key={item.id} type="button" data-clause={item.id} aria-pressed={isOn} onClick={() => show(item.id)} {...stylex.props(s.draftClause, isOn && !isMedium && s.draftOn)}>
        <span {...stylex.props(s.draftName)}>{item.name}. </span>
        <Redline before={before} after={after} />
        {taken === undefined ? null : (
          <span {...stylex.props(s.tag, taken === PARTNER_STEP ? s.tagWait : s.tagDone)}>
            <Icon icon={taken === PARTNER_STEP ? ClockIcon : CheckIcon} size="xsm" color="inherit" />
            {taken === PARTNER_STEP ? \`Waiting for \${PARTNER}\` : taken === 'theirs' ? 'Kept as they wrote it' : STEP_NAMES[taken]}
          </span>
        )}
      </button>
    );
  }

  const isPastLeave = isAtLeave(clause);
  const theirRow = clause.theirs ? (
    <li {...stylex.props(s.rung)}>
      <span {...stylex.props(s.rail, isPastLeave && s.railLast)} />
      <span {...stylex.props(s.knob, s.knobTheir)} />
      <div {...stylex.props(s.their)}>
        <span {...stylex.props(s.theirName)}>{OTHER_SIDE}</span>
        <span {...stylex.props(s.rungGist)}>{clause.theirs.gist}</span>
        {choice === 'theirs' ? (
          <Button size="sm" variant="ghost" label="Undo" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => decide(undefined)} />
        ) : clause.theirs.place > 2 ? <span /> : (
          <Button size="sm" variant="ghost" label="Keep theirs" onClick={() => decide('theirs')} />
        )}
      </div>
    </li>
  ) : null;

  const ladder = (
    <div {...stylex.props(s.scroller)}>
      <div {...stylex.props(s.column)}>
        {isNarrow ? (
          <div {...stylex.props(s.picker)}>
            <Selector
              label="Clause"
              isLabelHidden
              size="lg"
              width="100%"
              value={clause.id}
              onChange={show}
              options={CLAUSES.map(item => ({value: item.id, label: item.name}))}
            />
          </div>
        ) : null}
        <h2 {...stylex.props(s.clauseName)}>{clause.name}</h2>
        <p {...stylex.props(s.clauseNote)}>{standingOf(clause)}.</p>

        <ol {...stylex.props(s.ladder)}>
          {clause.steps.flatMap((step, index) => {
            const isOpen = index === openStep;
            const isIn = choice === index;
            const needsPartner = index === PARTNER_STEP;
            const rung = (
              <li key={STEP_NAMES[index]} {...stylex.props(s.rung)}>
                <span {...stylex.props(s.rail, index === 0 && s.railFirst)} />
                <span {...stylex.props(s.knob, isOpen && s.knobOn)} />
                <button type="button" aria-expanded={isOpen} onClick={() => setOpenStep(index)} {...stylex.props(s.rungHead, isOpen && s.rungStill)}>
                  <span {...stylex.props(s.rungName)}>{STEP_NAMES[index]}</span>
                  <span {...stylex.props(s.rungGist)}>{step.gist}</span>
                  <Deals count={step.deals} most={most} />
                </button>
                {isOpen ? (
                  <div {...stylex.props(s.rungBody)}>
                    <p {...stylex.props(s.rungText)}><StepText above={index > 0 ? clause.steps[index - 1].text : undefined} text={step.text} /></p>
                    <p {...stylex.props(s.when)}>{step.when}</p>
                    <div {...stylex.props(s.actions)}>
                      {isIn ? (
                        <>
                          <span {...stylex.props(s.inDraft, needsPartner && s.tagWait)}>
                            <Icon icon={needsPartner ? ClockIcon : CheckIcon} size="sm" color="inherit" />
                            {needsPartner ? \`In the draft, waiting for \${PARTNER}\` : 'In the draft'}
                          </span>
                          <Button variant="ghost" label="Undo" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => decide(undefined)} />
                        </>
                      ) : (
                        <Button variant="primary" label={needsPartner ? \`Insert and ask \${PARTNER.split(' ')[0]}\` : 'Insert'} onClick={() => decide(index)} />
                      )}
                    </div>
                  </div>
                ) : null}
              </li>
            );
            const isTheirsNext = clause.theirs !== undefined && Math.floor(clause.theirs.place) === index;
            return isTheirsNext ? [rung, <div key="theirs" style={{display: 'contents'}}>{theirRow}</div>] : [rung];
          })}
          <li {...stylex.props(s.rung)}>
            <span {...stylex.props(s.rail, !isPastLeave && s.railLast)} />
            <span {...stylex.props(s.knob, s.knobEnd)} />
            <div {...stylex.props(s.rungHead, s.rungStill)}>
              <span {...stylex.props(s.rungName)}>Leave</span>
              <span {...stylex.props(s.rungGist)}>{clause.leave.gist}</span>
              <Deals count={clause.leave.deals} most={most} />
            </div>
          </li>
          {isPastLeave ? theirRow : null}
        </ol>

        {isMedium && (clause.theirs || choice !== undefined) ? (
          <section {...stylex.props(s.draftInline)}>
            <h3 {...stylex.props(s.draftTitle)}>In the draft</h3>
            {draftClause(clause)}
          </section>
        ) : null}
      </div>
    </div>
  );

  function libraryGroup(title: string, items: Clause[]) {
    if (items.length === 0) return null;
    return (
      <section>
        <h2 {...stylex.props(s.groupTitle)}>{title}</h2>
        {items.map(item => {
          const isOn = item.id === clause.id;
          const taken = choices[item.id];
          return (
            <button key={item.id} type="button" aria-pressed={isOn} onClick={() => show(item.id)} {...stylex.props(s.row, isOn && s.rowOn)}>
              {item.name}
              {taken === undefined ? <MiniLadder clause={item} /> : (
                <span {...stylex.props(taken === PARTNER_STEP ? s.waiting : s.done)}><Icon icon={taken === PARTNER_STEP ? ClockIcon : CheckIcon} size="sm" color="inherit" /></span>
              )}
            </button>
          );
        })}
      </section>
    );
  }

  const status = [open > 0 ? \`\${open} open\` : '', waiting > 0 ? \`\${waiting} waiting for \${PARTNER.split(' ')[0]}\` : ''].filter(Boolean).join(', ');

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.title)}>
                <h1 {...stylex.props(s.titleName)}>Larchpay agreement</h1>
                <div {...stylex.props(s.quiet)}>For Kestrel Labs, draft 3</div>
              </div>
              {isSent ? (
                <span {...stylex.props(s.sent)}><Icon icon={CheckIcon} size="sm" color="inherit" />Sent as draft 4</span>
              ) : (
                <>
                  <span {...stylex.props(s.quiet, s.headNote)}>{status}</span>
                  <Button variant="primary" label="Send draft" isDisabled={open + waiting > 0} onClick={() => setIsSent(true)} />
                </>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider padding={0} width={264} label="Clause library">
              <div {...stylex.props(s.library)}>
                <div {...stylex.props(s.search)}>
                  <TextInput label="Find a clause" isLabelHidden placeholder="Find a clause" startIcon={SearchIcon} value={search} onChange={setSearch} hasClear />
                </div>
                {found.length === 0 ? <EmptyState isCompact title="No clause matches" description="Try a shorter word." /> : null}
                {libraryGroup('In this draft', found.filter(item => inDraft.includes(item)))}
                {libraryGroup('Could be added', found.filter(item => !inDraft.includes(item)))}
              </div>
            </LayoutPanel>
          )
        }
        content={<LayoutContent padding={0} isScrollable={false}>{ladder}</LayoutContent>}
        end={
          isMedium ? undefined : (
            <LayoutPanel hasDivider padding={0} width={408} label="Draft">
              <div ref={draftRef} {...stylex.props(s.draft)}>
                <h2 {...stylex.props(s.draftTitle)}>The draft</h2>
                {inDraft.map(draftClause)}
              </div>
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};