var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Conversation Thread Reader — one email conversation, read closely ("Folio").
 *
 * Frame: action bar (LayoutHeader) | thread spine (188px) | message stack
 * (max 720px) | negotiation panel (264px: terms, files, people). The whole
 * page belongs to one conversation, so there is no folder rail or list.
 *
 * Responsive contract:
 * - >=1240px: spine, stack and panel sit side by side; spine and panel are
 *   sticky while the stack scrolls.
 * - 980-1239px: the spine drops out.
 * - <980px: the panel moves into a Drawer behind the "Details" button.
 * - <640px: collapsed messages become two lines, the stack runs edge to edge,
 *   and a reply bar stays pinned to the bottom.
 *
 * Container policy: every message shares one surface, separated by hairlines.
 * The redlined clause and the attachment tiles are the only insets.
 *
 * Fixture policy: fixed dates between Jun 24 and Jul 2 2026. No clocks,
 * randomness, or network assets.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CheckIcon,
  ChevronDownIcon,
  Clock3Icon,
  EllipsisIcon,
  ForwardIcon,
  PanelRightOpenIcon,
  ReplyAllIcon,
  ReplyIcon,
  SmilePlusIcon,
  StarIcon,
  TagIcon,
  Trash2Icon,
} from 'lucide-react';

// ============= FIXTURES =============

type PersonId = 'dana' | 'alex' | 'marcus' | 'procurement';
type Tone = 'orange' | 'blue' | 'purple' | 'teal';

const PEOPLE: Record<PersonId, {name: string; email: string; role: string; tone: Tone}> = {
  dana: {name: 'Dana Whitfield', email: 'dana.whitfield@meridianhealth.example', role: 'VP Vendor Management, Meridian', tone: 'orange'},
  alex: {name: 'Alex Chen', email: 'alex.chen@coreline.example', role: 'Account lead, Coreline', tone: 'blue'},
  marcus: {name: 'Marcus Webb', email: 'marcus.webb@coreline.example', role: 'Commercial counsel, Coreline', tone: 'purple'},
  procurement: {name: 'Meridian Procurement', email: 'procurement@meridianhealth.example', role: 'Shared mailbox, Meridian', tone: 'teal'},
};
const ME: PersonId = 'alex';
const nameOf = (id: PersonId) => (id === ME ? 'You' : PEOPLE[id].name);

interface Doc {
  id: string;
  name: string;
  kind: 'pdf' | 'docx';
  detail: string;
  title: string;
  lines: string[];
}

const DOCS: Record<string, Doc> = {
  redline: {
    id: 'redline',
    name: 'msa-section-7-redline.docx',
    kind: 'docx',
    detail: 'Word, 3 pages, 86 KB',
    title: 'Master services agreement, section 7',
    lines: [
      '7.1 Term. This agreement begins on July 15, 2026 and continues for twenty-four (24) months.',
      '7.2 Termination for convenience. Either party may end this agreement for convenience on sixty (60) days’ written notice. Coreline will refund prepaid fees for the unused term within thirty (30) days.',
      '7.3 Termination for cause. Either party may end this agreement if the other does not cure a material breach within thirty (30) days of notice.',
    ],
  },
  order: {
    id: 'order',
    name: 'order-form-2026.pdf',
    kind: 'pdf',
    detail: 'PDF, 2 pages, 214 KB',
    title: 'Order form, Meridian Health',
    lines: ['Plan: Coreline Clinical, 640 seats', 'Term: 24 months from July 15, 2026', 'Annual fee: $412,000, rising 4% in year two', 'Billing: annual, in advance, net 45'],
  },
  dpa: {
    id: 'dpa',
    name: 'data-processing-addendum.pdf',
    kind: 'pdf',
    detail: 'PDF, 9 pages, 1.2 MB',
    title: 'Data processing addendum',
    lines: ['1. Coreline processes patient scheduling data only on written instruction from Meridian.', '2. Storage and backups stay in the United States.', '3. Coreline reports a confirmed incident within 48 hours.'],
  },
};

type Clause = {text: string; mark?: 'cut' | 'add'};
const CLAUSE: Clause[] = [
  {text: 'Either party may end this agreement for convenience on '},
  {text: 'ninety (90)', mark: 'cut'},
  {text: 'sixty (60)', mark: 'add'},
  {text: ' days’ written notice. '},
  {text: 'Fees already paid are not refundable.', mark: 'cut'},
  {text: 'Coreline will refund prepaid fees for the unused term within thirty (30) days.', mark: 'add'},
];

interface Message {
  id: string;
  from: PersonId;
  to: string[];
  cc: string[];
  day: string;
  time: string;
  /** Whole days since the previous message; sets the spacing of the spine. */
  gap: number;
  body: string[];
  clause?: Clause[];
  after?: string[];
  quote?: {from: string; lines: string[]};
  files?: string[];
  reactions?: {emoji: string; by: PersonId[]}[];
}

const MESSAGES: Message[] = [
  {
    id: 'm1',
    from: 'dana',
    to: ['alex'],
    cc: ['procurement'],
    day: 'Wed, Jun 24',
    time: '9:12 AM',
    gap: 0,
    body: [
      'Thanks, Alex. I am adding procurement so they can track the paperwork from here. They own signature routing on our side once terms are settled.',
      'We are still aiming for a July 15 start, so anything that keeps legal review moving this month helps.',
      'Dana',
    ],
  },
  {
    id: 'm2',
    from: 'alex',
    to: ['dana'],
    cc: ['procurement'],
    day: 'Wed, Jun 24',
    time: '2:30 PM',
    gap: 0,
    body: [
      'July 15 works for us. To recap what we agreed on the call: 24 months, 640 seats, and a 4% increase in year two that stays fixed for the rest of the term.',
      'I will bring in Marcus from our legal team for the termination language.',
      'Alex',
    ],
    reactions: [{emoji: '👍', by: ['dana']}],
  },
  {
    id: 'm3',
    from: 'dana',
    to: ['alex'],
    cc: ['procurement'],
    day: 'Fri, Jun 26',
    time: '11:05 AM',
    gap: 2,
    body: [
      'One sticking point: section 7.2 still has a 90-day notice period. Our board approved this renewal on the basis of 60 days.',
      'If Coreline can meet us at 60, procurement can route everything else this cycle.',
      'Dana',
    ],
  },
  {
    id: 'm4',
    from: 'marcus',
    to: ['dana', 'alex'],
    cc: ['procurement'],
    day: 'Tue, Jun 30',
    time: '4:48 PM',
    gap: 4,
    body: ['Hi Dana, I run commercial legal at Coreline. We can do 60 days. Since the notice period is shorter, I also replaced the refund sentence so it is clear what happens to prepaid fees.'],
    clause: CLAUSE,
    after: ['The full section is attached with tracked changes. Nothing else in section 7 moved.', 'Marcus'],
    quote: {
      from: 'Dana Whitfield, Fri, Jun 26 at 11:05 AM',
      lines: ['One sticking point: section 7.2 still has a 90-day notice period. Our board approved this renewal on the basis of 60 days.', 'If Coreline can meet us at 60, procurement can route everything else this cycle.'],
    },
    files: ['redline'],
    reactions: [{emoji: '🎉', by: ['dana', 'alex']}],
  },
  {
    id: 'm5',
    from: 'dana',
    to: ['marcus', 'alex'],
    cc: ['procurement'],
    day: 'Thu, Jul 2',
    time: '8:20 AM',
    gap: 2,
    body: [
      'Marcus, 60 days with the refund language works for us. Thank you for turning that around.',
      'One item left before we sign. The addendum says storage stays in the United States, but it does not mention support access from other countries. Can you add a sentence that covers it?',
      'The order form is signed and attached. If the wording arrives by Monday, we can countersign on Tuesday.',
      'Dana',
    ],
    files: ['order', 'dpa'],
  },
];

interface Term {
  id: string;
  name: string;
  value: string;
  isAgreed: boolean;
  source: string;
}
const TERMS: Term[] = [
  {id: 'length', name: 'Length', value: '24 months from July 15', isAgreed: true, source: 'm2'},
  {id: 'price', name: 'Price', value: '$412,000, 4% rise in year two', isAgreed: true, source: 'm2'},
  {id: 'notice', name: 'Notice period', value: '60 days, prepaid fees refunded', isAgreed: true, source: 'm5'},
  {id: 'residency', name: 'Support access', value: 'Wording needed for the addendum', isAgreed: false, source: 'm5'},
];

const QUICK_REPLIES = [
  {label: 'Wording by Monday', text: 'Hi Dana,\\n\\nYou will have the support access wording by end of day Monday, so Tuesday still works for countersigning.\\n\\nAlex'},
  {label: 'Ask Marcus to draft it', text: 'Marcus, could you draft one sentence on support access from outside the United States and send it to Dana by Monday?\\n\\nAlex'},
  {label: 'Suggest a call', text: 'Hi Dana,\\n\\nIt may be quicker to agree the wording together. Are you free for 15 minutes on Monday morning?\\n\\nAlex'},
];

const LABELS = [
  {id: 'legal', name: 'Legal', tone: 'purple'},
  {id: 'renewals', name: 'Renewals', tone: 'teal'},
  {id: 'q3', name: 'Q3 close', tone: 'orange'},
];
const EMOJI = ['👍', '🎉', '🙏', '👀', '✅'];
const NOW = {day: 'Thu, Jul 2', time: '9:30 AM'};

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/**
 * Folio's green, scoped to this page. Both schemes live here as custom
 * properties because the StyleX build step does not keep light-dark() in rules.
 */
const theme = {
  '--color-accent': 'light-dark(#0E6A4F, #7AD9B5)',
  '--color-text-accent': 'light-dark(#0E6A4F, #7AD9B5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06281D)',
  '--color-accent-muted': 'light-dark(rgba(14, 106, 79, 0.09), rgba(122, 217, 181, 0.14))',
  '--folio-page': 'light-dark(#F1F5F3, #121514)',
  '--folio-sheet': 'light-dark(#FFFFFF, #1C201F)',
  '--folio-inset': 'light-dark(#F6F9F7, #151918)',
  '--folio-cut': 'light-dark(rgba(211, 17, 48, 0.10), rgba(251, 125, 135, 0.16))',
  '--folio-cut-ink': 'light-dark(#A30D27, #FFB2B8)',
  '--folio-add': 'light-dark(rgba(13, 134, 38, 0.14), rgba(36, 187, 94, 0.20))',
  '--folio-add-ink': 'light-dark(#07501B, #A5F690)',
  '--folio-star': 'light-dark(#C98500, #F2C00B)',
} as CSSProperties;

const flash = stylex.keyframes({from: {backgroundColor: 'var(--color-accent-muted)'}, to: {backgroundColor: 'transparent'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--folio-page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  medium: {fontWeight: 600},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},

  // ---- action bar ----
  bar: {display: 'flex', alignItems: 'center', gap: {default: 6, [PHONE]: 0}, height: 56, boxSizing: 'border-box', paddingInlineStart: {default: 20, [PHONE]: 12}, paddingInlineEnd: {default: 14, [PHONE]: 4}, backgroundColor: 'var(--folio-sheet)'},
  mark: {width: 24, height: 24, flexShrink: 0},
  brand: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, fontWeight: 600, fontSize: '1rem'},
  where: {display: 'inline-flex', alignItems: 'center', height: 24, marginInlineStart: 6, paddingInline: 10, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-accent)', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap'},
  spacer: {flexGrow: 1},

  // ---- frame ----
  scroll: {height: '100%', overflowY: 'auto', scrollPaddingTop: 24},
  frame: {
    display: 'grid',
    gridTemplateColumns: {default: '188px minmax(0, 720px) 264px', '@media (max-width: 1239px)': 'minmax(0, 720px) 264px', '@media (max-width: 979px)': 'minmax(0, 720px)'},
    justifyContent: 'center',
    columnGap: 48,
    paddingInline: {default: 24, [PHONE]: 0},
    paddingTop: {default: 32, [PHONE]: 20},
    paddingBottom: {default: 80, [PHONE]: 24},
  },
  subject: {marginBottom: {default: 20, [PHONE]: 14}, paddingInline: {default: 0, [PHONE]: 16}},
  subjectText: {fontSize: {default: '1.625rem', [PHONE]: '1.375rem'}, lineHeight: {default: '34px', [PHONE]: '28px'}, letterSpacing: '-0.012em'},
  tags: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10},
  tag: {display: 'inline-flex', alignItems: 'center', height: 22, paddingInline: 9, borderRadius: 'var(--radius-full)', fontSize: '0.75rem', fontWeight: 500},
  toned: (background: string, color: string) => ({backgroundColor: background, color}),

  // ---- spine ----
  sticky: {position: 'sticky', top: 0, alignSelf: 'start'},
  spine: {display: 'flex', flexDirection: 'column', listStyle: 'none', margin: 0, padding: 0},
  silence: {position: 'relative', display: 'flex', alignItems: 'center', paddingInlineStart: 44, fontSize: '0.75rem', color: 'var(--color-text-secondary)', '::before': {content: '""', position: 'absolute', insetInlineStart: 19, top: 2, bottom: 2, width: 0, borderInlineStartWidth: 1.5, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border-emphasized)'}},
  silent: {'::before': {borderInlineStartStyle: 'dashed'}},
  high: (height: number) => ({height}),
  stop: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', height: 44, paddingInline: 8, boxSizing: 'border-box', borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  stopOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},

  // ---- messages ----
  stack: {backgroundColor: 'var(--folio-sheet)', borderRadius: {default: 'var(--radius-container)', [PHONE]: 0}, boxShadow: '0 0 0 1px var(--color-border), 0 1px 2px var(--color-shadow)', overflow: 'hidden'},
  message: {borderTopWidth: {default: 1, ':first-child': 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', scrollMarginTop: 24},
  lit: {animationName: {default: flash, [CALM]: 'none'}, animationDuration: '1600ms', animationTimingFunction: 'ease-out'},
  shut: {display: 'grid', gridTemplateColumns: {default: '32px 132px minmax(0, 1fr) auto', [PHONE]: '32px minmax(0, 1fr) auto'}, alignItems: 'center', columnGap: 12, rowGap: 0, width: '100%', minHeight: 56, boxSizing: 'border-box', paddingInline: {default: 20, [PHONE]: 16}, paddingBlock: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  shutText: {gridColumn: {default: 'auto', [PHONE]: '2 / -1'}, gridRow: {default: 'auto', [PHONE]: 2}, color: 'var(--color-text-secondary)'},
  shutFace: {gridRow: {default: 'auto', [PHONE]: '1 / 3'}, display: 'inline-flex'},
  head: {display: 'flex', alignItems: 'flex-start', gap: 12, paddingInline: {default: 20, [PHONE]: 16}, paddingTop: 16},
  headName: {fontWeight: 600, fontSize: '0.9375rem'},
  detail: {display: 'inline-flex', alignItems: 'center', gap: 4, maxWidth: '100%', fontSize: '0.8125rem', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}, borderRadius: 4, outlineOffset: 2},
  body: {paddingInlineStart: {default: 64, [PHONE]: 16}, paddingInlineEnd: {default: 28, [PHONE]: 16}, paddingTop: 12, paddingBottom: 18},
  para: {margin: 0, marginBottom: 12, fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: {default: '24px', [PHONE]: '25px'}, whiteSpace: 'pre-line', textWrap: 'pretty'},

  // ---- redline ----
  clause: {marginBlock: 4, marginBottom: 16, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--folio-inset)', boxShadow: 'inset 0 0 0 1px var(--color-border)', overflow: 'hidden'},
  clauseHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingInline: 16, paddingTop: 12},
  clauseText: {margin: 0, paddingInline: 16, paddingTop: 10, paddingBottom: 16, fontSize: '0.9375rem', lineHeight: '26px'},
  cut: {paddingInline: 3, paddingBlock: 2, borderRadius: 4, backgroundColor: 'var(--folio-cut)', color: 'var(--folio-cut-ink)', textDecoration: 'line-through', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'},
  add: {marginInlineStart: 3, paddingInline: 3, paddingBlock: 2, borderRadius: 4, backgroundColor: 'var(--folio-add)', color: 'var(--folio-add-ink)', textDecoration: 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'},

  // ---- quote, files, reactions ----
  quotePill: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 18, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-overlay-pressed)'}, color: 'var(--color-text-secondary)', outlineOffset: 2},
  quotePillOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  quote: {margin: 0, marginTop: 12, paddingInlineStart: 16, color: 'var(--color-text-secondary)', boxShadow: 'inset 1.5px 0 0 var(--color-border-emphasized)'},
  files: {display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14},
  file: {display: 'flex', alignItems: 'center', gap: 12, width: {default: 'calc(50% - 4px)', [PHONE]: '100%'}, minWidth: {default: 260, [PHONE]: 0}, height: 58, boxSizing: 'border-box', paddingInline: 12, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'var(--folio-inset)', ':hover': 'var(--color-accent-muted)'}, boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  fileRow: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', paddingBlock: 6, paddingInline: 8, boxSizing: 'border-box', borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  foot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 14},
  react: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, paddingInline: 10, borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  reactOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-accent)', boxShadow: 'inset 0 0 0 1px var(--color-accent)'},
  emoji: {fontSize: '0.875rem', lineHeight: 1},
  emojiRow: {display: 'flex', gap: 2, padding: 6},
  emojiPick: {display: 'grid', placeItems: 'center', width: 36, height: 36, fontSize: '1.125rem', borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},

  // ---- reply ----
  reply: {marginTop: 16, scrollMarginBottom: 24, paddingInline: {default: 0, [PHONE]: 16}},
  suggest: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12},
  suggestion: {height: {default: 32, [PHONE]: 40}, paddingInline: 14, borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', backgroundColor: {default: 'var(--folio-sheet)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-accent)', fontWeight: 500, fontSize: '0.8125rem'},
  replyBar: {display: 'flex', gap: 8},
  composer: {borderRadius: 'var(--radius-container)', backgroundColor: 'var(--folio-sheet)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 16px var(--color-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 16px var(--color-shadow)'}, overflow: 'hidden'},
  composerHead: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 48, paddingInline: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  field: {display: 'block', width: '100%', minHeight: 132, boxSizing: 'border-box', padding: 18, paddingBottom: 6, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '24px', '::placeholder': {color: 'var(--color-text-secondary)'}},
  composerFoot: {display: 'flex', alignItems: 'center', gap: 8, paddingInlineStart: 14, paddingInlineEnd: 10, paddingBottom: 12, paddingTop: 6},
  dock: {display: {default: 'none', [PHONE]: 'flex'}, gap: 8, paddingInline: 12, paddingTop: 10, paddingBottom: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--folio-sheet)'},
  hideOnPhone: {display: {default: 'flex', [PHONE]: 'none'}},

  // ---- negotiation panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 28},
  panelHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, fontWeight: 600},
  meter: {display: 'flex', gap: 3, marginBottom: 8},
  meterStep: {flexGrow: 1, height: 5, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-border-emphasized)'},
  meterStepOn: {backgroundColor: 'var(--color-accent)'},
  term: {display: 'flex', alignItems: 'flex-start', gap: 10, marginInline: -8, paddingInline: 8, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  termText: {flexGrow: 1, minWidth: 0, paddingBlock: 8},
  tick: {display: 'grid', placeItems: 'center', width: 18, height: 18, marginTop: 9, flexShrink: 0, borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary)', color: 'transparent', outlineOffset: 2},
  tickOn: {backgroundColor: 'var(--color-accent)', boxShadow: 'none', color: 'var(--color-on-accent)'},
  person: {display: 'flex', alignItems: 'center', gap: 10, paddingBlock: 6},
  drawerBody: {paddingTop: 4},

  // ---- document preview ----
  page: {margin: 20, padding: {default: 40, [PHONE]: 24}, minHeight: 360, boxSizing: 'border-box', borderRadius: 4, backgroundColor: '#FFFFFF', color: '#15191A', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2), 0 10px 30px rgba(0, 0, 0, 0.12)'},
  pageTitle: {margin: 0, marginBottom: 18, fontSize: '1.125rem', lineHeight: '26px', fontWeight: 600, color: '#15191A'},
  pageLine: {margin: 0, marginBottom: 12, fontSize: '0.875rem', lineHeight: '23px', color: '#2B3335'},
  viewerHead: {paddingBlock: 14, paddingInlineStart: 20, paddingInlineEnd: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  viewer: {backgroundColor: 'var(--folio-page)', overflowY: 'auto', maxHeight: '70dvh'},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function Face({who, size = 32}: {who: PersonId; size?: 24 | 32}) {
  const {name, tone} = PEOPLE[who];
  return <Avatar name={name} size={size} alt="" style={{'--color-neutral': \`var(--color-background-\${tone})\`, '--color-text-secondary': \`var(--color-text-\${tone})\`} as CSSProperties} />;
}

function FolioMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H12v18H5.5A2.5 2.5 0 0 1 3 18.5z" style={{fill: 'var(--color-accent)'}} opacity="0.45" />
      <path d="M12 3h6.5A2.5 2.5 0 0 1 21 5.5v9L14.5 21H12z" style={{fill: 'var(--color-accent)'}} />
      <path d="M21 14.5h-4a2.5 2.5 0 0 0-2.5 2.5v4z" style={{fill: 'var(--folio-sheet)'}} opacity="0.55" />
    </svg>
  );
}

function DocGlyph({kind}: {kind: Doc['kind']}) {
  const tint = kind === 'pdf' ? 'light-dark(#C2412D, #FF9C8A)' : 'light-dark(#2B62C9, #9DBDFF)';
  return (
    <svg viewBox="0 0 28 34" width="28" height="34" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M4 1h13l10 10v19a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" style={{fill: tint}} opacity="0.16" />
      <path d="M17 1v7a3 3 0 0 0 3 3h7z" style={{fill: tint}} opacity="0.6" />
      <path d="M7 17.5h14M7 22h14M7 26.5h8" strokeWidth="1.8" strokeLinecap="round" style={{stroke: tint}} />
    </svg>
  );
}

function Redline({clause}: {clause: Clause[]}) {
  const [view, setView] = useState('changes');
  return (
    <figure {...stylex.props(s.clause)} style={{marginInline: 0}}>
      <figcaption {...stylex.props(s.clauseHead)}>
        <span {...stylex.props(s.medium)}>7.2 Termination for convenience</span>
        <SegmentedControl label="Clause view" size="sm" value={view} onChange={setView}>
          <SegmentedControlItem value="changes" label="Changes" />
          <SegmentedControlItem value="before" label="Before" />
          <SegmentedControlItem value="after" label="After" />
        </SegmentedControl>
      </figcaption>
      <p {...stylex.props(s.clauseText)}>
        {clause.map((part, i) => {
          if (!part.mark) return part.text;
          if (view === 'changes') return part.mark === 'cut' ? <del key={i} {...stylex.props(s.cut)}>{part.text}</del> : <ins key={i} {...stylex.props(s.add)}>{part.text}</ins>;
          return (view === 'before') === (part.mark === 'cut') ? <span key={i}>{part.text}</span> : null;
        })}
      </p>
    </figure>
  );
}

function Reactions({message, onReact}: {message: Message; onReact: (emoji: string) => void}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      {(message.reactions ?? []).filter(r => r.by.length > 0).map(r => {
        const isMine = r.by.includes(ME);
        return (
          <Tap key={r.emoji} xstyle={[s.react, isMine && s.reactOn]} aria-pressed={isMine} aria-label={\`\${r.emoji} \${r.by.length}\`} title={r.by.map(nameOf).join(', ')} onClick={() => onReact(r.emoji)}>
            <span {...stylex.props(s.emoji)}>{r.emoji}</span>
            {r.by.length}
          </Tap>
        );
      })}
      <Popover
        label="Add a reaction"
        placement="above"
        padding={0}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        content={
          <div {...stylex.props(s.emojiRow)}>
            {EMOJI.map(emoji => (
              <Tap
                key={emoji}
                xstyle={s.emojiPick}
                aria-label={\`React with \${emoji}\`}
                onClick={() => {
                  onReact(emoji);
                  setIsOpen(false);
                }}>
                {emoji}
              </Tap>
            ))}
          </div>
        }>
        <Tap xstyle={s.react} aria-label="Add a reaction">
          <Icon icon={SmilePlusIcon} size="sm" color="inherit" />
        </Tap>
      </Popover>
    </>
  );
}

const contactName = (id: string) => (id in PEOPLE ? nameOf(id as PersonId) : id);
const contactLine = (id: string) => (id in PEOPLE ? \`\${PEOPLE[id as PersonId].name} <\${PEOPLE[id as PersonId].email}>\` : id);

function MessageView({
  message: m,
  isOpen,
  isLit,
  onToggle,
  onReact,
  onOpenDoc,
  onReply,
}: {
  message: Message;
  isOpen: boolean;
  isLit: boolean;
  onToggle: () => void;
  onReact: (emoji: string) => void;
  onOpenDoc: (id: string) => void;
  onReply: () => void;
}) {
  const [isQuoteOpen, setIsQuoteOpen] = useState(false);
  const shortDay = m.day.split(', ')[1];
  if (!isOpen) {
    return (
      <article id={\`message-\${m.id}\`} {...stylex.props(s.message, isLit && s.lit)}>
        <Tap xstyle={s.shut} aria-expanded={false} onClick={onToggle}>
          <span {...stylex.props(s.shutFace)}><Face who={m.from} /></span>
          <span {...stylex.props(s.medium, s.truncate)}>{nameOf(m.from)}</span>
          <span {...stylex.props(s.truncate, s.shutText)}>{m.body[0]}</span>
          <time {...stylex.props(s.small)}>{shortDay}</time>
        </Tap>
      </article>
    );
  }
  return (
    <article id={\`message-\${m.id}\`} aria-label={\`\${nameOf(m.from)}, \${m.day}, \${m.time}\`} {...stylex.props(s.message, isLit && s.lit)}>
      <header {...stylex.props(s.head)}>
        <Face who={m.from} />
        <div {...stylex.props(s.grow)}>
          <Tap onClick={onToggle} aria-expanded aria-label={\`Collapse message from \${nameOf(m.from)}\`} xstyle={s.headName}>{nameOf(m.from)}</Tap>
          <div>
            <Popover
              label="Message details"
              width={360}
              content={
                <MetadataList label={{position: 'start', width: 48}}>
                  <MetadataListItem label="From">{contactLine(m.from)}</MetadataListItem>
                  <MetadataListItem label="To">{m.to.map(contactLine).join(', ')}</MetadataListItem>
                  {m.cc.length > 0 && <MetadataListItem label="Cc">{m.cc.map(contactLine).join(', ')}</MetadataListItem>}
                  <MetadataListItem label="Sent">{\`\${m.day} 2026, \${m.time}\`}</MetadataListItem>
                </MetadataList>
              }>
              <Tap xstyle={s.detail}>
                <span {...stylex.props(s.truncate)}>to {[...m.to, ...m.cc].map(id => contactName(id).split(' ')[0].replace('You', 'you')).join(', ')}</span>
                <Icon icon={ChevronDownIcon} size="xsm" color="inherit" />
              </Tap>
            </Popover>
          </div>
        </div>
        <time {...stylex.props(s.small)} style={{paddingTop: 2, whiteSpace: 'nowrap'}}>{shortDay}, {m.time}</time>
      </header>
      <div {...stylex.props(s.body)}>
        {m.body.map((line, i) => <p key={i} {...stylex.props(s.para)}>{line}</p>)}
        {m.clause && <Redline clause={m.clause} />}
        {m.after?.map((line, i) => <p key={i} {...stylex.props(s.para)}>{line}</p>)}
        {m.quote && (
          <>
            <Tap xstyle={[s.quotePill, isQuoteOpen && s.quotePillOn]} aria-expanded={isQuoteOpen} aria-label={isQuoteOpen ? 'Hide earlier message' : 'Show earlier message'} onClick={() => setIsQuoteOpen(!isQuoteOpen)}>
              <Icon icon={EllipsisIcon} size="sm" color="inherit" />
            </Tap>
            {isQuoteOpen && (
              <blockquote {...stylex.props(s.quote)}>
                <p {...stylex.props(s.small)} style={{margin: 0, marginBottom: 6}}>{m.quote.from}</p>
                {m.quote.lines.map((line, i) => <p key={i} {...stylex.props(s.para)}>{line}</p>)}
              </blockquote>
            )}
          </>
        )}
        {m.files && (
          <div {...stylex.props(s.files)}>
            {m.files.map(id => (
              <Tap key={id} xstyle={s.file} onClick={() => onOpenDoc(id)} aria-label={\`Open \${DOCS[id].name}\`}>
                <DocGlyph kind={DOCS[id].kind} />
                <span {...stylex.props(s.grow)}>
                  <div {...stylex.props(s.truncate)} style={{fontWeight: 500}}>{DOCS[id].name}</div>
                  <div {...stylex.props(s.small)}>{DOCS[id].detail}</div>
                </span>
              </Tap>
            ))}
          </div>
        )}
        <div {...stylex.props(s.foot)}>
          <Reactions message={m} onReact={onReact} />
          <Tap xstyle={s.react} onClick={onReply} aria-label={\`Reply to \${nameOf(m.from)}\`}>
            <Icon icon={ReplyIcon} size="sm" color="inherit" />
            Reply
          </Tap>
        </div>
      </div>
    </article>
  );
}

function Spine({messages, active, onJump}: {messages: Message[]; active: string; onJump: (id: string) => void}) {
  return (
    <ol aria-label="Messages in this conversation" {...stylex.props(s.spine)}>
      {messages.map((m, i) => (
        <li key={m.id}>
          {i > 0 && (
            <div {...stylex.props(s.silence, m.gap > 0 && s.silent, s.high(8 + m.gap * 12))}>
              {m.gap > 1 && \`\${m.gap} days\`}
            </div>
          )}
          <Tap xstyle={[s.stop, m.id === active && s.stopOn]} aria-current={m.id === active ? 'location' : undefined} onClick={() => onJump(m.id)}>
            <Face who={m.from} size={24} />
            <span {...stylex.props(s.grow)}>
              <div {...stylex.props(s.truncate)} style={{fontWeight: 500, fontSize: '0.8125rem', lineHeight: '17px'}}>{nameOf(m.from)}</div>
              <div {...stylex.props(s.small)}>{m.day.split(', ')[1]}, {m.time}</div>
            </span>
          </Tap>
        </li>
      ))}
    </ol>
  );
}

function PanelSection({title, detail, children}: {title: string; detail?: string; children: ReactNode}) {
  return (
    <section aria-label={title}>
      <div {...stylex.props(s.panelHead)}>
        {title}
        {detail && <span {...stylex.props(s.small)}>{detail}</span>}
      </div>
      {children}
    </section>
  );
}

// ============= PAGE =============

type ReplyMode = 'reply' | 'all' | 'forward';
const MODES: Record<ReplyMode, {label: string; icon: typeof ReplyIcon}> = {
  reply: {label: 'Reply', icon: ReplyIcon},
  all: {label: 'Reply all', icon: ReplyAllIcon},
  forward: {label: 'Forward', icon: ForwardIcon},
};

export default function MailThreadReader() {
  const isPanelHidden = useMediaQuery('(max-width: 979px)');
  const isSpineHidden = useMediaQuery('(max-width: 1239px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const showToast = useToast();

  const [messages, setMessages] = useState(MESSAGES);
  const [open, setOpen] = useState<string[]>(['m4', 'm5']);
  const [active, setActive] = useState('m1');
  const [lit, setLit] = useState<string | null>(null);
  const [terms, setTerms] = useState(TERMS);
  const [labels, setLabels] = useState(['legal', 'renewals']);
  const [isStarred, setIsStarred] = useState(true);
  const [place, setPlace] = useState('Inbox');
  const [doc, setDoc] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [hasShortcuts, setHasShortcuts] = useState(true);

  const [mode, setMode] = useState<ReplyMode | null>(null);
  const [target, setTarget] = useState<PersonId>('dana');
  const [text, setText] = useState('');
  const [forwardTo, setForwardTo] = useState('');

  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const reply = useRef<HTMLDivElement>(null);

  const jump = (id: string) => {
    setOpen(list => (list.includes(id) ? list : [...list, id]));
    setActive(id);
    setLit(null);
    setIsPanelOpen(false);
    requestAnimationFrame(() => {
      setLit(id);
      const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById(\`message-\${id}\`)?.scrollIntoView({behavior: isCalm ? 'auto' : 'smooth', block: 'start'});
    });
  };
  const track = () => {
    const box = scroller.current;
    if (!box) return;
    const top = box.getBoundingClientRect().top;
    const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 4 && box.scrollTop > 0;
    const passed = messages.filter(m => (document.getElementById(\`message-\${m.id}\`)?.getBoundingClientRect().top ?? 1e6) - top < 160);
    setActive(atEnd ? messages[messages.length - 1].id : (passed[passed.length - 1] ?? messages[0]).id);
  };

  const startReply = (next: ReplyMode, seed?: string, who?: PersonId) => {
    const last = [...messages].reverse().find(m => m.from !== ME);
    setTarget(who && who !== ME ? who : last?.from ?? 'dana');
    setMode(next);
    if (seed !== undefined) setText(seed);
    requestAnimationFrame(() => {
      reply.current?.scrollIntoView({block: 'end'});
      field.current?.focus();
    });
  };
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = \`\${Math.max(132, el.scrollHeight)}px\`;
  }, [text, mode]);

  const everyoneElse = useMemo(() => (Object.keys(PEOPLE) as PersonId[]).filter(id => id !== ME && id !== target), [target]);
  const isForwardValid = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(forwardTo.trim());
  const canSend = text.trim() !== '' && (mode !== 'forward' || isForwardValid);

  const send = () => {
    if (!mode || !canSend) return;
    const id = \`sent-\${messages.length + 1}\`;
    const kept = {mode, text, forwardTo, target};
    setMessages(list => [
      ...list,
      {id, from: ME, to: mode === 'forward' ? [forwardTo.trim()] : [target], cc: mode === 'all' ? everyoneElse : [], ...NOW, gap: 0, body: text.trim().split('\\n\\n')},
    ]);
    setOpen(list => [...list, id]);
    setMode(null);
    setText('');
    setForwardTo('');
    jump(id);
    const dismiss = showToast({
      body: kept.mode === 'forward' ? \`Forwarded to \${kept.forwardTo.trim()}\` : \`Sent to \${PEOPLE[kept.target].name}\${kept.mode === 'all' ? \` and \${everyoneElse.length} more\` : ''}\`,
      autoHideDuration: 8000,
      uniqueID: 'folio-send',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          onClick={() => {
            setMessages(list => list.filter(m => m.id !== id));
            setForwardTo(kept.forwardTo);
            startReply(kept.mode, kept.text, kept.target);
            dismiss();
          }}
        />
      ),
    });
  };

  const move = (next: string, note: string) => {
    const previous = place;
    setPlace(next);
    const dismiss = showToast({
      body: note,
      uniqueID: 'folio-move',
      endContent: <Button label="Undo" size="sm" onClick={() => { setPlace(previous); dismiss(); }} />,
    });
  };
  const isArchived = place === 'Archive';
  const toggleArchive = () => (isArchived ? move('Inbox', 'Moved to Inbox') : move('Archive', 'Archived'));
  const step = (by: number) => {
    const next = messages[messages.findIndex(m => m.id === active) + by];
    if (next) jump(next.id);
  };
  useHotkeys(
    [
      {keys: 'r', onPress: () => startReply('reply')},
      {keys: 'a', onPress: () => startReply('all')},
      {keys: 'f', onPress: () => startReply('forward')},
      {keys: 'e', onPress: toggleArchive},
      {keys: 's', onPress: () => setIsStarred(v => !v)},
      {keys: 'j', onPress: () => step(1)},
      {keys: 'k', onPress: () => step(-1)},
    ].map(key => ({...key, isDisabled: !hasShortcuts || doc !== null})),
  );

  const react = (id: string, emoji: string) =>
    setMessages(list =>
      list.map(m => {
        if (m.id !== id) return m;
        const current = m.reactions ?? [];
        const found = current.find(r => r.emoji === emoji);
        if (!found) return {...m, reactions: [...current, {emoji, by: [ME]}]};
        return {...m, reactions: current.map(r => (r.emoji === emoji ? {...r, by: r.by.includes(ME) ? r.by.filter(x => x !== ME) : [...r.by, ME]} : r))};
      }),
    );

  const agreed = terms.filter(t => t.isAgreed).length;
  const files = messages.flatMap(m => m.files ?? []);
  const isAllOpen = messages.every(m => open.includes(m.id));

  const panel = (
    <div {...stylex.props(s.panel)}>
      <PanelSection title="Terms" detail={\`\${agreed} of \${terms.length} agreed\`}>
        <div aria-hidden="true" {...stylex.props(s.meter)}>
          {terms.map((t, i) => <span key={t.id} {...stylex.props(s.meterStep, i < agreed && s.meterStepOn)} />)}
        </div>
        {terms.map(t => (
          <div key={t.id} {...stylex.props(s.term)}>
            <Tap
              xstyle={[s.tick, t.isAgreed && s.tickOn]}
              role="checkbox"
              aria-checked={t.isAgreed}
              aria-label={\`\${t.name} agreed\`}
              onClick={() => setTerms(list => list.map(x => (x.id === t.id ? {...x, isAgreed: !x.isAgreed} : x)))}>
              <Icon icon={CheckIcon} size="xsm" color="inherit" strokeWidth={3} />
            </Tap>
            <Tap xstyle={s.termText} onClick={() => jump(t.source)} title="Show the message">
              <div style={{fontWeight: 500}}>{t.name}</div>
              <div {...stylex.props(s.small)}>{t.value}</div>
            </Tap>
          </div>
        ))}
      </PanelSection>
      <PanelSection title="Files" detail={\`\${files.length}\`}>
        <div style={{marginInline: -8}}>
          {files.map(id => (
            <Tap key={id} xstyle={s.fileRow} onClick={() => setDoc(id)}>
              <DocGlyph kind={DOCS[id].kind} />
              <span {...stylex.props(s.grow)}>
                <div {...stylex.props(s.truncate)} style={{fontWeight: 500, fontSize: '0.8125rem'}}>{DOCS[id].name}</div>
                <div {...stylex.props(s.small)}>{DOCS[id].detail.split(', ').slice(1).join(', ')}</div>
              </span>
            </Tap>
          ))}
        </div>
      </PanelSection>
      <PanelSection title="People" detail={\`\${Object.keys(PEOPLE).length}\`}>
        {(Object.keys(PEOPLE) as PersonId[]).map(id => (
          <div key={id} {...stylex.props(s.person)}>
            <Face who={id} />
            <span {...stylex.props(s.grow)}>
              <div {...stylex.props(s.truncate)} style={{fontWeight: 500, fontSize: '0.8125rem', lineHeight: '18px'}}>{nameOf(id)}</div>
              <div {...stylex.props(s.truncate, s.small)}>{PEOPLE[id].role}</div>
            </span>
          </div>
        ))}
      </PanelSection>
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        padding={0}
        style={{backgroundColor: 'transparent'}}
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <div {...stylex.props(s.brand)}>
                <FolioMark />
                {!isPhone && 'Folio'}
              </div>
              <span aria-live="polite" {...stylex.props(s.where)}>{place}</span>
              <span {...stylex.props(s.spacer)} />
              <IconButton label={isArchived ? 'Move to Inbox' : 'Archive'} tooltip={isArchived ? 'Move to Inbox' : 'Archive (E)'} variant="ghost" icon={<Icon icon={isArchived ? ArchiveRestoreIcon : ArchiveIcon} size="sm" />} onClick={toggleArchive} />
              <DropdownMenu
                button={{label: 'Snooze', isIconOnly: true, variant: 'ghost', icon: <Icon icon={Clock3Icon} size="sm" />}}
                hasChevron={false}
                alignment="end"
                items={[
                  {label: 'This afternoon', description: 'Today, 1:00 PM', onClick: () => move('Until 1:00 PM', 'Snoozed until 1:00 PM')},
                  {label: 'Tomorrow', description: 'Fri, Jul 3, 8:00 AM', onClick: () => move('Until Friday', 'Snoozed until Friday, 8:00 AM')},
                  {label: 'Next week', description: 'Mon, Jul 6, 8:00 AM', onClick: () => move('Until Monday', 'Snoozed until Monday, 8:00 AM')},
                ]}
              />
              <DropdownMenu
                button={{label: 'Labels', isIconOnly: true, variant: 'ghost', icon: <Icon icon={TagIcon} size="sm" />}}
                hasChevron={false}
                alignment="end"
                items={LABELS.map(l => ({
                  id: l.id,
                  label: l.name,
                  hasCloseOnSelect: false,
                  endContent: labels.includes(l.id) ? <Icon icon={CheckIcon} size="sm" color="accent" /> : undefined,
                  onClick: () => setLabels(list => (list.includes(l.id) ? list.filter(x => x !== l.id) : [...list, l.id])),
                }))}
              />
              <IconButton label={isStarred ? 'Remove star' : 'Star'} aria-pressed={isStarred} tooltip={isStarred ? 'Remove star (S)' : 'Star (S)'} variant="ghost" icon={<Icon icon={StarIcon} size="sm" color="inherit" fill={isStarred ? 'currentColor' : 'none'} style={isStarred ? {color: 'var(--folio-star)'} : undefined} />} onClick={() => setIsStarred(!isStarred)} />
              {isPanelHidden && <IconButton label="Details" tooltip="Terms, files and people" variant="ghost" icon={<Icon icon={PanelRightOpenIcon} size="sm" />} onClick={() => setIsPanelOpen(true)} />}
              <MoreMenu
                label="More"
                alignment="end"
                items={[
                  {label: isAllOpen ? 'Collapse earlier messages' : 'Expand all messages', onClick: () => setOpen(isAllOpen ? [messages[messages.length - 1].id] : messages.map(m => m.id))},
                  {label: hasShortcuts ? 'Turn off keyboard shortcuts' : 'Turn on keyboard shortcuts', onClick: () => setHasShortcuts(!hasShortcuts)},
                ]}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} style={{overflow: 'hidden'}}>
            <div ref={scroller} onScroll={track} {...stylex.props(s.scroll)}>
              <div {...stylex.props(s.frame)}>
                {!isSpineHidden && (
                  <nav aria-label="Timeline" {...stylex.props(s.sticky)} style={{top: 32, paddingTop: 88}}>
                    <Spine messages={messages} active={active} onJump={jump} />
                  </nav>
                )}
                <main>
                  <div {...stylex.props(s.subject)}>
                    <Heading level={1} xstyle={s.subjectText}>Contract renewal: Meridian Health</Heading>
                    <div {...stylex.props(s.tags)}>
                      {LABELS.filter(l => labels.includes(l.id)).map(l => (
                        <span key={l.id} {...stylex.props(s.tag, s.toned(\`var(--color-background-\${l.tone})\`, \`var(--color-text-\${l.tone})\`))}>{l.name}</span>
                      ))}
                      <span {...stylex.props(s.small)} style={{paddingInlineStart: 4}}>{messages.length} messages over 8 days</span>
                    </div>
                  </div>
                  <div {...stylex.props(s.stack)}>
                    {messages.map(m => (
                      <MessageView
                        key={m.id}
                        message={m}
                        isOpen={open.includes(m.id)}
                        isLit={lit === m.id}
                        onToggle={() => setOpen(list => (list.includes(m.id) ? list.filter(x => x !== m.id) : [...list, m.id]))}
                        onReact={emoji => react(m.id, emoji)}
                        onOpenDoc={setDoc}
                        onReply={() => startReply('reply', undefined, m.from)}
                      />
                    ))}
                  </div>
                  <div ref={reply} {...stylex.props(s.reply)}>
                    {mode === null ? (
                      <>
                        <div {...stylex.props(s.suggest)}>
                          {QUICK_REPLIES.map(q => <Tap key={q.label} xstyle={s.suggestion} onClick={() => startReply('all', q.text)}>{q.label}</Tap>)}
                        </div>
                        <div {...stylex.props(s.replyBar, s.hideOnPhone)}>
                          {(Object.keys(MODES) as ReplyMode[]).map(id => (
                            <Button key={id} label={MODES[id].label} variant={id === 'reply' ? 'primary' : 'secondary'} icon={<Icon icon={MODES[id].icon} size="sm" color="inherit" />} onClick={() => startReply(id)} />
                          ))}
                        </div>
                      </>
                    ) : (
                      <form
                        aria-label={MODES[mode].label}
                        onSubmit={event => {
                          event.preventDefault();
                          send();
                        }}
                        onKeyDown={event => {
                          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                            event.preventDefault();
                            send();
                          }
                        }}
                        {...stylex.props(s.composer)}>
                        <div {...stylex.props(s.composerHead)}>
                          <DropdownMenu
                            button={{label: MODES[mode].label, variant: 'ghost', size: 'sm', style: {flexShrink: 0}, icon: <Icon icon={MODES[mode].icon} size="sm" />}}
                            items={(Object.keys(MODES) as ReplyMode[]).map(id => ({label: MODES[id].label, icon: MODES[id].icon, onClick: () => setMode(id)}))}
                          />
                          <div {...stylex.props(s.grow)}>
                            {mode === 'forward' ? (
                              <TextInput label="Forward to" isLabelHidden size="sm" type="email" placeholder="name@company.com" value={forwardTo} onChange={setForwardTo} hasAutoFocus />
                            ) : (
                              <div {...stylex.props(s.truncate, s.secondary)}>
                                to {[target, ...(mode === 'all' ? everyoneElse : [])].map(id => PEOPLE[id].name).join(', ')}
                              </div>
                            )}
                          </div>
                        </div>
                        <textarea ref={field} aria-label="Message" placeholder={mode === 'forward' ? 'Add a note' : 'Write a reply'} value={text} onChange={event => setText(event.target.value)} {...stylex.props(s.field)} />
                        <div {...stylex.props(s.composerFoot)}>
                          <Button label={mode === 'forward' ? 'Forward' : 'Send'} type="submit" variant="primary" isDisabled={!canSend} tooltip="⌘ Enter" />
                          <span {...stylex.props(s.spacer)} />
                          <IconButton label="Discard reply" tooltip="Discard" variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => { setMode(null); setText(''); }} />
                        </div>
                      </form>
                    )}
                  </div>
                </main>
                {!isPanelHidden && <aside aria-label="Conversation details" {...stylex.props(s.sticky)} style={{top: 32, paddingTop: 4}}>{panel}</aside>}
              </div>
            </div>
          </LayoutContent>
        }
        footer={
          mode === null && isPhone ? (
            <div {...stylex.props(s.dock)}>
              <Button label="Reply" size="lg" variant="primary" width="100%" icon={<Icon icon={ReplyIcon} size="sm" color="inherit" />} onClick={() => startReply('reply')} />
              <Button label="Reply all" size="lg" width="100%" icon={<Icon icon={ReplyAllIcon} size="sm" />} onClick={() => startReply('all')} />
              <IconButton label="Forward" size="lg" variant="secondary" icon={<Icon icon={ForwardIcon} size="sm" />} onClick={() => startReply('forward')} />
            </div>
          ) : undefined
        }
      />

      <Drawer isOpen={isPanelHidden && isPanelOpen} onOpenChange={setIsPanelOpen} side="end" width={320} label="Conversation details" padding={5}>
        <DrawerHeader style={{margin: '-20px -20px 0'}} title="Details" onOpenChange={setIsPanelOpen} />
        <div {...stylex.props(s.drawerBody)}>{panel}</div>
      </Drawer>

      <Dialog isOpen={doc !== null} onOpenChange={isOpen => !isOpen && setDoc(null)} width={680} padding={0} purpose="info">
        {doc && (
          <>
            <div {...stylex.props(s.viewerHead)}>
              <DialogHeader title={DOCS[doc].name} subtitle={DOCS[doc].detail} onOpenChange={() => setDoc(null)} />
            </div>
            <div {...stylex.props(s.viewer)}>
              <div {...stylex.props(s.page)}>
                <p {...stylex.props(s.pageTitle)}>{DOCS[doc].title}</p>
                {DOCS[doc].lines.map(line => <p key={line} {...stylex.props(s.pageLine)}>{line}</p>)}
              </div>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};