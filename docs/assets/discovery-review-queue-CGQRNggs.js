var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Discovery Review Queue. A reviewer reads each document in a lawsuit and
 * decides three things: does it answer the request, is it privileged, and
 * which lines must be blacked out. The page says what will happen to the
 * document as those answers change.
 *
 * Frame: LayoutHeader (mark, matter, one bar per document) | LayoutPanel start
 * 296: the queue | LayoutContent: the document | LayoutPanel end 328: coding.
 *
 * Every key works without a mouse: R responsive, N not responsive, P
 * attorney-client, W work product, X redact, J and K to move, Enter for the
 * next document that needs an answer. Ticking rows codes them together.
 * "As sent" shows the page the other side gets. Redacted words are taken out of
 * it, not only covered.
 *
 * Responsive contract:
 * - >=1180px: queue, document and coding side by side.
 * - 820-1179px: the queue moves into a drawer.
 * - <820px: coding moves to a bar at the bottom edge and a sheet.
 *
 * Fixture policy: ten invented documents. No clocks, randomness or network.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, ChevronDownIcon, ChevronUpIcon, ListIcon, SquareIcon} from 'lucide-react';

// ============= FIXTURES =============

type Privilege = 'none' | 'client' | 'work';

interface Line {
  id: string;
  text: string;
  /** Why the line stands out, when it does. */
  mark?: {kind: 'relevant' | 'privileged'; why: string};
}

interface Message {
  from: string;
  to: string;
  date: string;
  paragraphs: Line[][];
}

interface Doc {
  id: string;
  /** The number stamped on the page. */
  stamp: string;
  title: string;
  kind: string;
  messages: Message[];
  suggested: {responsive: boolean; privilege: Privilege; sure: number};
  /** Documents that share most of their text. */
  family?: string;
}

const ISSUES = ['Surcharge', 'Data export', 'Notice', 'Damages'];

const WEEKLY = 'Weekly update';

const DOCS: Doc[] = [
  {
    id: 'surcharge',
    stamp: 'KL0147230',
    title: 'Re: Migration surcharge',
    kind: 'Email',
    suggested: {responsive: true, privilege: 'none', sure: 97},
    messages: [
      {
        from: 'Elena Voss',
        to: 'Tom Okonkwo',
        date: '3 February 2026, 9:14',
        paragraphs: [
          [
            {id: 'a1', text: 'I never approved a $48,000 surcharge for moving our own data.', mark: {kind: 'relevant', why: 'Denies agreeing to the charge'}},
            {id: 'a2', text: 'The contract says export is included.', mark: {kind: 'relevant', why: 'Cites the contract on export'}},
          ],
          [{id: 'a3', text: 'Can you find out who at Corvid sent the invoice?'}],
        ],
      },
    ],
  },
  {
    id: 'forward',
    stamp: 'KL0147231',
    title: 'Fwd: Migration surcharge',
    kind: 'Email',
    suggested: {responsive: true, privilege: 'client', sure: 95},
    messages: [
      {
        from: 'Tom Okonkwo',
        to: 'Priya Khanna, Marlow & Voss',
        date: '3 February 2026, 11:02',
        paragraphs: [
          [
            {id: 'a1', text: 'Priya, can they hold our export until we pay this?', mark: {kind: 'privileged', why: 'Asks a lawyer for advice'}},
            {id: 'a2', text: 'We need an answer before the board call at two.', mark: {kind: 'privileged', why: 'Same request for advice'}},
          ],
        ],
      },
    ],
  },
  {
    id: 'chat',
    stamp: 'KL0147232',
    title: 'Atlas launch channel',
    kind: 'Chat',
    suggested: {responsive: true, privilege: 'none', sure: 91},
    messages: [
      {
        from: 'Sam Reyes',
        to: 'Atlas launch',
        date: '5 February 2026, 16:40',
        paragraphs: [
          [
            {id: 'a1', text: 'Corvid has switched off the export button.', mark: {kind: 'relevant', why: 'First report of the blocked export'}},
            {id: 'a2', text: 'It was there this morning.'},
          ],
        ],
      },
      {
        from: 'Dana Whitlock',
        to: 'Atlas launch',
        date: '5 February 2026, 16:47',
        paragraphs: [[{id: 'b1', text: 'Take a screenshot and send it to Tom.'}]],
      },
    ],
  },
  {
    id: 'week1',
    stamp: 'KL0147233',
    title: 'Weekly update, 9 February',
    kind: 'Email',
    family: WEEKLY,
    suggested: {responsive: true, privilege: 'none', sure: 88},
    messages: [
      {
        from: 'Dana Whitlock',
        to: 'Leadership team',
        date: '9 February 2026, 17:30',
        paragraphs: [
          [
            {id: 'a1', text: 'Atlas is two weeks behind.'},
            {id: 'a2', text: 'The main reason is that Corvid will not release our customer history until we pay their surcharge.', mark: {kind: 'relevant', why: 'Ties the delay to the blocked export'}},
            {id: 'a3', text: 'Sales has told the first forty customers to expect a March start.', mark: {kind: 'relevant', why: 'Shows the harm caused by the delay'}},
          ],
          [
            {id: 'b1', text: 'Priya at Marlow & Voss thinks we have a strong claim under section 8 and advises us not to pay while we ask for the data in writing.', mark: {kind: 'privileged', why: 'Repeats a lawyer’s advice'}},
            {id: 'b2', text: 'Please do not discuss this with anyone at Corvid.'},
          ],
          [
            {id: 'c1', text: 'Hiring is on track.'},
            {id: 'c2', text: 'Two engineers start on Monday, and we have one offer out for support.'},
          ],
        ],
      },
      {
        from: 'Tom Okonkwo',
        to: 'Dana Whitlock',
        date: '9 February 2026, 18:05',
        paragraphs: [
          [
            {id: 'd1', text: 'I will send the written request to Corvid tonight.', mark: {kind: 'relevant', why: 'Shows when notice was given'}},
          ],
        ],
      },
    ],
  },
  {
    id: 'lunch',
    stamp: 'KL0147235',
    title: 'Team lunch on Friday',
    kind: 'Email',
    suggested: {responsive: false, privilege: 'none', sure: 99},
    messages: [
      {
        from: 'Sam Reyes',
        to: 'Everyone in Austin',
        date: '10 February 2026, 10:12',
        paragraphs: [[{id: 'a1', text: 'Tacos on the roof at noon.'}, {id: 'a2', text: 'Tell me by Thursday if you do not eat meat.'}]],
      },
    ],
  },
  {
    id: 'timeline',
    stamp: 'KL0147236',
    title: 'Timeline for our lawyers',
    kind: 'Memo',
    suggested: {responsive: true, privilege: 'work', sure: 93},
    messages: [
      {
        from: 'Tom Okonkwo',
        to: 'File',
        date: '12 February 2026',
        paragraphs: [
          [
            {id: 'a1', text: 'Priya asked me to write down what happened, in order, for the complaint.', mark: {kind: 'privileged', why: 'Written for a lawsuit at a lawyer’s request'}},
          ],
          [
            {id: 'b1', text: 'On 2 February Corvid sent the invoice.'},
            {id: 'b2', text: 'On 5 February export stopped working.'},
            {id: 'b3', text: 'On 9 February I asked for the data in writing.'},
          ],
        ],
      },
    ],
  },
  {
    id: 'quote',
    stamp: 'KL0147237',
    title: 'Corvid renewal quote',
    kind: 'Email',
    suggested: {responsive: true, privilege: 'none', sure: 84},
    messages: [
      {
        from: 'Marcus Hale, Corvid Metrics',
        to: 'Elena Voss',
        date: '13 February 2026, 8:55',
        paragraphs: [
          [
            {id: 'a1', text: 'Happy to drop the migration fee if you sign for another three years.', mark: {kind: 'relevant', why: 'Offers to trade the fee for a renewal'}},
            {id: 'a2', text: 'The quote is good until the end of the month.'},
          ],
        ],
      },
    ],
  },
  {
    id: 'week2',
    stamp: 'KL0147238',
    title: 'Weekly update, 16 February',
    kind: 'Email',
    family: WEEKLY,
    suggested: {responsive: true, privilege: 'none', sure: 86},
    messages: [
      {
        from: 'Dana Whitlock',
        to: 'Leadership team',
        date: '16 February 2026, 17:22',
        paragraphs: [
          [
            {id: 'a1', text: 'Atlas is now three weeks behind, and Corvid still has our data.', mark: {kind: 'relevant', why: 'Shows the delay growing'}},
            {id: 'a2', text: 'Four of the first forty customers have cancelled.', mark: {kind: 'relevant', why: 'Counts lost customers'}},
          ],
          [{id: 'b1', text: 'Priya expects to file within two weeks if nothing changes.', mark: {kind: 'privileged', why: 'Repeats a lawyer’s plan'}}],
        ],
      },
    ],
  },
  {
    id: 'news',
    stamp: 'KL0147239',
    title: 'What’s new at Corvid Metrics',
    kind: 'Email',
    suggested: {responsive: false, privilege: 'none', sure: 72},
    messages: [
      {
        from: 'Corvid Metrics',
        to: 'Elena Voss',
        date: '18 February 2026, 7:00',
        paragraphs: [[{id: 'a1', text: 'Dashboards now load twice as fast.'}, {id: 'a2', text: 'Export has a new home under Billing.', mark: {kind: 'relevant', why: 'Mentions where export went'}}]],
      },
    ],
  },
  {
    id: 'week3',
    stamp: 'KL0147240',
    title: 'Weekly update, 23 February',
    kind: 'Email',
    family: WEEKLY,
    suggested: {responsive: true, privilege: 'none', sure: 87},
    messages: [
      {
        from: 'Dana Whitlock',
        to: 'Leadership team',
        date: '23 February 2026, 17:41',
        paragraphs: [
          [
            {id: 'a1', text: 'Corvid gave us the data back on Friday, nine columns short.', mark: {kind: 'relevant', why: 'Says the returned data is incomplete'}},
            {id: 'a2', text: 'We are rebuilding the rest by hand.'},
          ],
          [{id: 'b1', text: 'Rent on the new floor starts in April.'}],
        ],
      },
    ],
  },
];

// ============= MODEL =============

interface Coding {
  responsive: boolean | null;
  privilege: Privilege;
  issues: string[];
  redacted: string[];
}
const BLANK: Coding = {responsive: null, privilege: 'none', issues: [], redacted: []};

type Fate = 'open' | 'whole' | 'redacted' | 'withheld' | 'left';

function fateOf(coding: Coding): Fate {
  if (coding.responsive === null) return 'open';
  if (!coding.responsive) return 'left';
  if (coding.redacted.length > 0) return 'redacted';
  return coding.privilege === 'none' ? 'whole' : 'withheld';
}
const FATE_NAME: Record<Fate, string> = {
  open: 'Not coded',
  whole: 'Sent whole',
  redacted: 'Sent with redactions',
  withheld: 'Withheld',
  left: 'Not responsive',
};
function fateSentence(coding: Coding): string {
  const count = coding.redacted.length;
  switch (fateOf(coding)) {
    case 'open':
      return 'Say whether it is responsive.';
    case 'left':
      return 'It stays with us. Corvid never sees it.';
    case 'withheld':
      return 'It is withheld and goes on the privilege log.';
    case 'redacted':
      return \`Corvid gets it with \${count} \${count === 1 ? 'line' : 'lines'} blacked out\${coding.privilege === 'none' ? '' : ', and it goes on the privilege log'}.\`;
    case 'whole':
      return 'Corvid gets the whole document.';
  }
}
function docOf(id: string): Doc {
  return DOCS.find(item => item.id === id) ?? DOCS[0];
}
const linesOf = (doc: Doc) => doc.messages.flatMap(message => message.paragraphs.flat());

const START: Record<string, Coding> = {
  surcharge: {responsive: true, privilege: 'none', issues: ['Surcharge'], redacted: []},
  forward: {responsive: true, privilege: 'client', issues: ['Surcharge'], redacted: []},
  chat: {responsive: true, privilege: 'none', issues: ['Data export'], redacted: []},
  week1: {responsive: null, privilege: 'none', issues: [], redacted: ['b1']},
};

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282C)',
  '--color-text-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-icon-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--cw-soft': 'light-dark(#DFECEF, #1D3235)',
  '--cw-hot': 'light-dark(#FFEDB5, #4D3F16)',
  '--cw-hot-line': 'light-dark(#C98A00, #D6A73C)',
  '--cw-priv': 'light-dark(#EADFFB, #3B2D57)',
  '--cw-priv-line': 'light-dark(#7A47C9, #B79AF0)',
  '--cw-ink': 'light-dark(#17191B, #000000)',
  '--cw-on-ink': 'light-dark(#E9ECEE, #C9CDD1)',
  '--cw-whole': 'light-dark(#2B8F98, #6CC4CB)',
  '--cw-left': 'light-dark(#97A3AE, #6A727B)',
} as CSSProperties;

const PHONE = '@media (max-width: 819px)';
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
  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 30, height: 30, flexShrink: 0},
  title: {flex: 1, minWidth: 0},
  titleName: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  bars: {display: 'flex', alignItems: 'center', width: {default: 320, [PHONE]: 'auto'}, marginBlockStart: {default: 0, [PHONE]: 'var(--spacing-3)'}},
  bar: {
    flex: 1,
    height: 28,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: RING,
  },
  barFill: {display: 'block', height: 8, borderRadius: 4, boxSizing: 'border-box', transitionProperty: 'background-color', transitionDuration: {default: '200ms', [CALM]: '0ms'}},
  barOn: {height: 16, boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-accent)'},
  open: {borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', backgroundColor: 'transparent'},
  whole: {backgroundColor: 'var(--cw-whole)'},
  redacted: {backgroundImage: 'linear-gradient(90deg, var(--cw-whole) 60%, var(--color-text-primary) 60%)'},
  withheld: {backgroundColor: 'var(--cw-priv-line)'},
  left: {backgroundColor: 'var(--cw-left)'},
  // ---- queue ----
  queue: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  drawer: {display: 'flex', flexDirection: 'column', height: '100dvh'},
  drawerTop: {paddingBlockStart: 'var(--spacing-4)', paddingInline: 'var(--spacing-5) var(--spacing-3)'},
  drawerBody: {flex: 1, minHeight: 0},
  queueList: {flex: 1, minHeight: 0, overflowY: 'auto', padding: 'var(--spacing-3)'},
  row: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', alignItems: 'center', borderRadius: 'var(--radius-element)', paddingInlineStart: 'var(--spacing-2)', backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  rowOn: {backgroundColor: 'var(--cw-soft)'},
  rowMain: {
    display: 'grid',
    alignContent: 'center',
    minHeight: 58,
    minWidth: 0,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  rowTitle: {fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  rowFate: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 10, height: 10, borderRadius: 3, boxSizing: 'border-box', flexShrink: 0},
  batch: {
    display: 'grid',
    gap: 'var(--spacing-2)',
    padding: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  batchTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInlineStart: 'var(--spacing-1)', fontWeight: 600},
  batchButtons: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)'},
  // ---- document ----
  scroller: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', backgroundColor: 'var(--color-background-surface)'},
  column: {
    maxWidth: 760,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: 'var(--spacing-5)',
    paddingBlockEnd: {default: 'var(--spacing-8)', [PHONE]: 120},
  },
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)', marginBlockEnd: 'var(--spacing-6)'},
  spring: {flex: 1},
  docTitle: {margin: 0, fontFamily: SERIF, fontSize: {default: 28, [PHONE]: 24}, lineHeight: {default: '36px', [PHONE]: '31px'}, fontWeight: 700, textWrap: 'balance'},
  message: {marginBlockStart: 'var(--spacing-5)', paddingBlockStart: 'var(--spacing-4)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  messageHead: {display: 'flex', flexWrap: 'wrap', columnGap: 'var(--spacing-2)', alignItems: 'baseline'},
  from: {fontWeight: 600, fontSize: 15, lineHeight: '22px'},
  paragraph: {margin: 0, marginBlockStart: 'var(--spacing-3)', fontFamily: SERIF, fontSize: 18, lineHeight: '32px'},
  line: {borderRadius: 4, paddingBlock: 3, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transitionProperty: 'background-color', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  hot: {backgroundColor: 'var(--cw-hot)'},
  priv: {backgroundColor: 'var(--cw-priv)'},
  pickable: {
    cursor: 'pointer',
    outline: RING,
    backgroundColor: {default: null, ':hover': 'var(--color-overlay-pressed)'},
  },
  black: {backgroundColor: 'var(--cw-ink)', color: 'var(--cw-on-ink)', paddingInline: 4},
  solid: {color: 'var(--cw-ink)', userSelect: 'none', boxShadow: '0 0 0 1px var(--color-border-emphasized)'},
  found: {boxShadow: '0 0 0 2px var(--color-accent)'},
  stamp: {marginBlockStart: 'var(--spacing-8)', textAlign: 'end', fontFamily: 'var(--font-family-code)', fontSize: 13, color: 'var(--color-text-secondary)'},
  slip: {
    display: 'grid',
    placeItems: 'center',
    alignContent: 'center',
    gap: 'var(--spacing-1)',
    minHeight: 420,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-container)',
    textAlign: 'center',
    padding: 'var(--spacing-5)',
  },
  slipTitle: {fontFamily: SERIF, fontSize: 22, lineHeight: '30px', fontWeight: 700},
  // ---- coding ----
  coding: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  codingBody: {flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', padding: 'var(--spacing-5)'},
  codingSheet: {paddingBlockStart: 'var(--spacing-2)', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', paddingBlockEnd: 'var(--spacing-5)'},
  codingFoot: {
    display: 'grid',
    gap: 'var(--spacing-3)',
    padding: 'var(--spacing-5)',
    paddingBlock: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  fate: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 500, minHeight: 44, display: 'flex', alignItems: 'center'},
  sectionTitle: {margin: 0, marginBlockEnd: 'var(--spacing-2)', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  options: {display: 'grid', gap: 6},
  option: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    minHeight: 40,
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'var(--color-background-card)', '@media (hover: hover)': {default: 'var(--color-background-card)', ':hover': 'var(--cw-soft)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  optionOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontWeight: 600},
  hint: {fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 400},
  hintOn: {color: 'inherit', opacity: 0.85},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 6},
  chip: {
    height: 34,
    paddingInline: 13,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  chipOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--cw-soft)', fontWeight: 600},
  reason: {
    display: 'grid',
    gridTemplateColumns: '4px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    alignItems: 'stretch',
    width: 'calc(100% + 2 * var(--spacing-2))',
    marginInline: 'calc(-1 * var(--spacing-2))',
    paddingBlock: 6,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
  },
  tick: {borderRadius: 2},
  tickHot: {backgroundColor: 'var(--cw-hot-line)'},
  tickPriv: {backgroundColor: 'var(--cw-priv-line)'},
  alike: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-2)'},
  // ---- dock ----
  dock: {
    position: 'fixed',
    insetInline: 0,
    insetBlockEnd: 0,
    display: 'grid',
    gap: 'var(--spacing-2)',
    padding: 'var(--spacing-3)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
  },
  dockRow: {display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 'var(--spacing-2)'},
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

/** The color of a document's outcome, small in the queue and long in the header. */
function FateMark({fate, isBar = false, isOn = false}: {fate: Fate; isBar?: boolean; isOn?: boolean}) {
  return (
    <span
      {...stylex.props(
        isBar ? s.barFill : s.swatch,
        fate === 'open' && s.open,
        fate === 'whole' && s.whole,
        fate === 'redacted' && s.redacted,
        fate === 'withheld' && s.withheld,
        fate === 'left' && s.left,
        isOn && s.barOn,
      )}
    />
  );
}

function Option({label, hint, letter, hasKey, isOn, onPick}: {label: string; hint?: string; letter: string; hasKey: boolean; isOn: boolean; onPick: () => void}) {
  return (
    <button type="button" data-code aria-pressed={isOn} onClick={onPick} {...stylex.props(s.option, isOn && s.optionOn)}>
      <span>{label}{hint ? <span {...stylex.props(s.hint, isOn && s.hintOn)}> {hint}</span> : null}</span>
      {isOn ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : hasKey ? <Kbd keys={letter} /> : null}
    </button>
  );
}

interface PageProps {
  doc: Doc;
  coding: Coding;
  isSent: boolean;
  isRedacting: boolean;
  found: string;
  onRedact: (id: string) => void;
}

/** The document itself, as the reviewer sees it or as the other side will. */
function DocumentPage({doc, coding, isSent, isRedacting, found, onRedact}: PageProps) {
  const fate = fateOf(coding);
  if (isSent && (fate === 'withheld' || fate === 'left' || fate === 'open')) {
    return (
      <div {...stylex.props(s.slip)}>
        <span {...stylex.props(s.slipTitle)}>{fate === 'withheld' ? 'Withheld as privileged' : fate === 'left' ? 'Nothing is sent' : 'Not coded yet'}</span>
        <span {...stylex.props(s.quiet)}>
          {fate === 'withheld' ? \`Corvid gets this sheet, stamped \${doc.stamp}.\` : fate === 'left' ? 'Corvid is not told that it exists.' : 'Say whether it is responsive to see what is sent.'}
        </span>
      </div>
    );
  }
  return (
    <article>
      <h2 {...stylex.props(s.docTitle)}>{doc.title}</h2>
      {doc.messages.map(message => (
        <section key={message.date} {...stylex.props(s.message)}>
          <div {...stylex.props(s.messageHead)}>
            <span {...stylex.props(s.from)}>{message.from}</span>
            <span {...stylex.props(s.quiet)}>to {message.to}</span>
          </div>
          <div {...stylex.props(s.quiet)}>{message.date}</div>
          {message.paragraphs.map(lines => (
            <p key={lines[0].id} {...stylex.props(s.paragraph)}>
              {lines.map((line, index) => {
                const isBlack = coding.redacted.includes(line.id);
                const isHot = !isSent && !isBlack && line.mark?.kind === 'relevant';
                const isPriv = !isSent && !isBlack && line.mark?.kind === 'privileged';
                const isFound = !isSent && line.id === found;
                const picks = isRedacting && !isSent
                  ? {
                      role: 'button',
                      tabIndex: 0,
                      'aria-pressed': isBlack,
                      onClick: () => onRedact(line.id),
                      onKeyDown: (event: React.KeyboardEvent) => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        event.stopPropagation();
                        onRedact(line.id);
                      },
                    }
                  : {};
                return (
                  <span key={line.id}>
                    {index > 0 ? ' ' : ''}
                    <span
                      data-line={line.id}
                      aria-label={isSent && isBlack ? 'Redacted' : undefined}
                      {...picks}
                      {...stylex.props(s.line, isRedacting && !isSent && s.pickable, isHot && s.hot, isPriv && s.priv, isBlack && s.black, isBlack && isSent && s.solid, isFound && s.found)}>
                      {isSent && isBlack ? line.text.replace(/\\S/g, 'x') : line.text}
                    </span>
                  </span>
                );
              })}
            </p>
          ))}
        </section>
      ))}
      <div {...stylex.props(s.stamp)}>{doc.stamp}</div>
    </article>
  );
}

// ============= PAGE =============

export default function DiscoveryReviewQueue() {
  const isMedium = useMediaQuery('(max-width: 1179px)');
  const isPhone = useMediaQuery('(max-width: 819px)');
  const [codings, setCodings] = useState(START);
  const [current, setCurrent] = useState('week1');
  const [ticked, setTicked] = useState<string[]>([]);
  const [isRedacting, setIsRedacting] = useState(false);
  const [view, setView] = useState('review');
  const [found, setFound] = useState('');
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const doc = docOf(current);
  const codingOf = (id: string) => codings[id] ?? BLANK;
  const coding = codingOf(doc.id);
  const place = DOCS.indexOf(doc);
  const left = DOCS.filter(item => fateOf(codingOf(item.id)) === 'open').length;
  const relatives = doc.family ? DOCS.filter(item => item.family === doc.family && item.id !== doc.id) : [];
  const isSent = view === 'sent';

  function change(ids: string[], patch: Partial<Coding>) {
    setCodings(all => ({...all, ...Object.fromEntries(ids.map(id => [id, {...(all[id] ?? BLANK), ...patch}]))}));
  }
  function show(id: string) {
    setCurrent(id);
    setFound('');
    setIsRedacting(false);
    setIsQueueOpen(false);
    scrollRef.current?.scrollTo({top: 0});
  }
  function step(by: number) {
    const next = DOCS[place + by];
    if (next) show(next.id);
  }
  function nextOpen() {
    const following = [...DOCS.slice(place + 1), ...DOCS.slice(0, place)].find(item => fateOf(codingOf(item.id)) === 'open');
    if (following) show(following.id);
    setIsSheetOpen(false);
  }
  const setPrivilege = (privilege: Privilege) =>
    change([doc.id], {privilege: coding.privilege === privilege ? 'none' : privilege, responsive: coding.responsive ?? true});
  function toggleRedaction(id: string) {
    change([doc.id], {redacted: coding.redacted.includes(id) ? coding.redacted.filter(item => item !== id) : [...coding.redacted, id]});
  }
  function find(id: string) {
    setFound(id);
    setView('review');
    setIsSheetOpen(false);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollRef.current?.querySelector(\`[data-line="\${id}"]\`)?.scrollIntoView({block: 'center', behavior: calm ? 'auto' : 'smooth'});
  }

  function onKey(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || !(event.target instanceof HTMLElement)) return;
    if (event.target.closest('input:not([type="checkbox"]), textarea, [role="menu"], [role="listbox"]')) return;
    const key = event.key.toLowerCase();
    if (key === 'enter') {
      if (event.target.closest('button, input') && !event.target.closest('[data-code]')) return;
      event.preventDefault();
      nextOpen();
      return;
    }
    const actions: Record<string, () => void> = {
      r: () => change([doc.id], {responsive: true}),
      n: () => change([doc.id], {responsive: false}),
      p: () => setPrivilege('client'),
      w: () => setPrivilege('work'),
      x: () => {
        setView('review');
        setIsRedacting(value => !value);
      },
      j: () => step(1),
      k: () => step(-1),
    };
    const action = actions[key];
    if (action) action();
  }
  const keyRef = useRef(onKey);
  useEffect(() => {
    keyRef.current = onKey;
  });
  useEffect(() => {
    const handle = (event: KeyboardEvent) => keyRef.current(event);
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);

  const queue: ReactNode = (
    <div {...stylex.props(s.queue)}>
      <div {...stylex.props(s.queueList)}>
        {DOCS.map(item => {
          const fate = fateOf(codingOf(item.id));
          const isOn = item.id === doc.id;
          return (
            <div key={item.id} {...stylex.props(s.row, isOn && s.rowOn)}>
              <CheckboxInput
                size="sm"
                isLabelHidden
                label={\`Select \${item.title}\`}
                value={ticked.includes(item.id)}
                onChange={checked => setTicked(all => (checked ? [...all, item.id] : all.filter(id => id !== item.id)))}
              />
              <button type="button" aria-pressed={isOn} onClick={() => show(item.id)} {...stylex.props(s.rowMain)}>
                <span {...stylex.props(s.rowTitle)}>{item.title}</span>
                <span {...stylex.props(s.quiet, s.rowFate)}><FateMark fate={fate} />{FATE_NAME[fate]}</span>
              </button>
            </div>
          );
        })}
      </div>
      {ticked.length > 0 ? (
        <div {...stylex.props(s.batch)}>
          <div {...stylex.props(s.batchTop)}>
            {ticked.length} selected
            <Button size="sm" variant="ghost" label="Clear" onClick={() => setTicked([])} />
          </div>
          <div {...stylex.props(s.batchButtons)}>
            <Button size="sm" variant="secondary" label="Responsive" onClick={() => { change(ticked, {responsive: true}); setTicked([]); }} />
            <Button size="sm" variant="secondary" label="Not responsive" onClick={() => { change(ticked, {responsive: false}); setTicked([]); }} />
            <Button size="sm" variant="secondary" label="Privileged" onClick={() => { change(ticked, {responsive: true, privilege: 'client'}); setTicked([]); }} />
          </div>
        </div>
      ) : null}
    </div>
  );

  const codingBody = (
    <>
      <section>
        <h3 {...stylex.props(s.sectionTitle)}>Does it answer the request?</h3>
        <div {...stylex.props(s.options)}>
          <Option label="Responsive" hint={doc.suggested.responsive ? \`\${doc.suggested.sure}% likely\` : undefined} letter="R" hasKey={!isPhone} isOn={coding.responsive === true} onPick={() => change([doc.id], {responsive: true})} />
          <Option label="Not responsive" hint={doc.suggested.responsive ? undefined : \`\${doc.suggested.sure}% likely\`} letter="N" hasKey={!isPhone} isOn={coding.responsive === false} onPick={() => change([doc.id], {responsive: false})} />
        </div>
      </section>
      <section>
        <h3 {...stylex.props(s.sectionTitle)}>Is it privileged?</h3>
        <div {...stylex.props(s.options)}>
          <Option label="Attorney and client" hint={doc.suggested.privilege === 'client' ? 'likely' : undefined} letter="P" hasKey={!isPhone} isOn={coding.privilege === 'client'} onPick={() => setPrivilege('client')} />
          <Option label="Work product" hint={doc.suggested.privilege === 'work' ? 'likely' : undefined} letter="W" hasKey={!isPhone} isOn={coding.privilege === 'work'} onPick={() => setPrivilege('work')} />
        </div>
      </section>
      <section>
        <h3 {...stylex.props(s.sectionTitle)}>What is it about?</h3>
        <div {...stylex.props(s.chips)}>
          {ISSUES.map(issue => {
            const isOn = coding.issues.includes(issue);
            return (
              <button
                key={issue}
                type="button"
                data-code
                aria-pressed={isOn}
                onClick={() => change([doc.id], {issues: isOn ? coding.issues.filter(item => item !== issue) : [...coding.issues, issue]})}
                {...stylex.props(s.chip, isOn && s.chipOn)}>
                {issue}
              </button>
            );
          })}
        </div>
      </section>
      {linesOf(doc).some(line => line.mark) ? (
        <section>
          <h3 {...stylex.props(s.sectionTitle)}>Why it stands out</h3>
          {linesOf(doc).map(line => line.mark ? (
            <button key={line.id} type="button" onClick={() => find(line.id)} {...stylex.props(s.reason)}>
              <span {...stylex.props(s.tick, line.mark.kind === 'relevant' ? s.tickHot : s.tickPriv)} />
              {line.mark.why}
            </button>
          ) : null)}
        </section>
      ) : null}
      {relatives.length > 0 && !isPhone ? (
        <section {...stylex.props(s.alike)}>
          <span>{relatives.length} more like this</span>
          <Button
            size="sm"
            variant="secondary"
            label="Select them"
            onClick={() => {
              setTicked([doc.id, ...relatives.map(item => item.id)]);
              if (isMedium) setIsQueueOpen(true);
            }}
          />
        </section>
      ) : null}
    </>
  );

  const nextButton = (
    <Button variant="primary" size="lg" width="100%" label={left === 0 ? 'Every document is coded' : 'Next to code'} isDisabled={left === 0 || (left === 1 && fateOf(coding) === 'open')} onClick={nextOpen} />
  );

  const bars = (
    <div role="group" aria-label="Documents in this batch" {...stylex.props(s.bars)}>
      {DOCS.map(item => {
        const fate = fateOf(codingOf(item.id));
        return (
          <button key={item.id} type="button" aria-label={\`\${item.title}, \${FATE_NAME[fate]}\`} onClick={() => show(item.id)} {...stylex.props(s.bar)}>
            <FateMark fate={fate} isBar isOn={item.id === doc.id} />
          </button>
        );
      })}
    </div>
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
                <h1 {...stylex.props(s.titleName)}>Kestrel v. Corvid</h1>
                <div {...stylex.props(s.quiet)}>{left === 0 ? 'Batch 12 is done' : \`Batch 12, \${left} left to code\`}</div>
              </div>
              {isPhone ? null : bars}
              {isMedium ? <IconButton variant="secondary" label="Open the queue" icon={<Icon icon={ListIcon} size="sm" />} onClick={() => setIsQueueOpen(true)} /> : null}
            </div>
            {isPhone ? bars : null}
          </LayoutHeader>
        }
        start={isMedium ? undefined : <LayoutPanel hasDivider padding={0} width={296} isScrollable={false} label="Queue">{queue}</LayoutPanel>}
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div ref={scrollRef} {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.column)}>
                <div {...stylex.props(s.tools)}>
                  <SegmentedControl label="View" size="sm" value={view} onChange={value => { setView(value); setIsRedacting(false); }}>
                    <SegmentedControlItem value="review" label="Review" />
                    <SegmentedControlItem value="sent" label="As sent" />
                  </SegmentedControl>
                  {isSent ? null : (
                    <Button
                      size="sm"
                      variant={isRedacting ? 'primary' : 'ghost'}
                      aria-pressed={isRedacting}
                      label={isRedacting ? 'Done redacting' : 'Redact lines'}
                      icon={<Icon icon={SquareIcon} size="sm" />}
                      endContent={isPhone || isRedacting ? undefined : <Kbd keys="X" />}
                      onClick={() => setIsRedacting(!isRedacting)}
                    />
                  )}
                  <span {...stylex.props(s.spring)} />
                  <IconButton size="sm" variant="ghost" label="Previous document" icon={<Icon icon={ChevronUpIcon} size="sm" />} isDisabled={place === 0} onClick={() => step(-1)} />
                  <IconButton size="sm" variant="ghost" label="Next document" icon={<Icon icon={ChevronDownIcon} size="sm" />} isDisabled={place === DOCS.length - 1} onClick={() => step(1)} />
                </div>
                <DocumentPage doc={doc} coding={coding} isSent={isSent} isRedacting={isRedacting} found={found} onRedact={toggleRedaction} />
              </div>
            </div>
            {isPhone ? (
              <div {...stylex.props(s.dock)}>
                <span {...stylex.props(s.quiet)}>{fateSentence(coding)}</span>
                <div {...stylex.props(s.dockRow)}>
                  <Button size="lg" variant={coding.responsive === true ? 'primary' : 'secondary'} aria-pressed={coding.responsive === true} label="Responsive" onClick={() => change([doc.id], {responsive: true})} />
                  <Button size="lg" variant={coding.responsive === false ? 'primary' : 'secondary'} aria-pressed={coding.responsive === false} label="Not responsive" onClick={() => change([doc.id], {responsive: false})} />
                  <Button size="lg" variant="secondary" label="More" onClick={() => setIsSheetOpen(true)} />
                </div>
              </div>
            ) : null}
          </LayoutContent>
        }
        end={
          isPhone ? undefined : (
            <LayoutPanel hasDivider padding={0} width={328} isScrollable={false} label="Coding">
              <div {...stylex.props(s.coding)}>
                <div {...stylex.props(s.codingBody)}>{codingBody}</div>
                <div {...stylex.props(s.codingFoot)}>
                  <p role="status" {...stylex.props(s.fate)}>{fateSentence(coding)}</p>
                  {nextButton}
                </div>
              </div>
            </LayoutPanel>
          )
        }
      />
      {isMedium ? (
        <Drawer isOpen={isQueueOpen} onOpenChange={setIsQueueOpen} side="start" width={320} padding={0} label="Queue">
          <div {...stylex.props(s.drawer)}>
            <div {...stylex.props(s.drawerTop)}><DrawerHeader title="Batch 12" onOpenChange={setIsQueueOpen} /></div>
            <div {...stylex.props(s.drawerBody)}>{queue}</div>
          </div>
        </Drawer>
      ) : null}
      {isPhone ? (
        <BottomSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} label="Coding">
          <div {...stylex.props(s.codingSheet)}>{codingBody}{nextButton}</div>
        </BottomSheet>
      ) : null}
    </div>
  );
}
`;export{e as default};