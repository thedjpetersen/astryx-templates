var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Inbox: a split-triage mail client ("Larch").
 *
 * Frame: folder rail 208 | thread list 392 | reader (fill).
 *
 * Responsive contract:
 * - >=1100px: all three columns.
 * - 760-1099px: the folder rail moves into a Drawer behind the menu button and
 *   the list narrows to 340px.
 * - <760px: one pane at a time. Opening a thread replaces the list; the back
 *   button returns to it. Archiving or snoozing from the reader also returns to
 *   the list. Row hover actions are dropped because the reader has the same ones.
 * - The list and the reader scroll on their own. Headers and the reply box stay
 *   pinned.
 *
 * Container policy: rows and hairlines. The reply box and attachments are the
 * only bordered objects.
 *
 * Keyboard: J/K move, E archive, S star, U unread, X select, R reply, / search.
 *
 * Fixture policy: the day is fixed at Thu, Jun 18 2026. "Sent" and every count
 * are derived from the threads, so replying or archiving moves them.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu, type DropdownMenuOption} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArchiveIcon,
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  DownloadIcon,
  InboxIcon,
  MailIcon,
  MailOpenIcon,
  MenuIcon,
  PaperclipIcon,
  ReplyIcon,
  SearchIcon,
  SearchXIcon,
  SendIcon,
  StarIcon,
  TagIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Tone = 'blue' | 'teal' | 'orange' | 'pink' | 'green' | 'purple' | 'cyan' | 'yellow';

const PEOPLE = {
  me: {name: 'Rosa Lindgren', email: 'rosa@tidewater.example', tone: 'green'},
  priya: {name: 'Priya Natarajan', email: 'priya@tidewater.example', tone: 'orange'},
  marcus: {name: 'Marcus Webb', email: 'marcus@tidewater.example', tone: 'blue'},
  ines: {name: 'Inés Calderón', email: 'ines@tidewater.example', tone: 'pink'},
  theo: {name: 'Theo Brandt', email: 'theo@cortica.example', tone: 'purple'},
  yuki: {name: 'Yuki Tan', email: 'yuki@tidewater.example', tone: 'cyan'},
  hana: {name: 'Hana Sato', email: 'hana@meridianfreight.example', tone: 'teal'},
  billing: {name: 'Ledgerline', email: 'receipts@ledgerline.example', tone: 'yellow'},
  forge: {name: 'Forge', email: 'notifications@forge.example', tone: 'blue'},
  omar: {name: 'Omar Haddad', email: 'omar@tidewater.example', tone: 'yellow'},
} satisfies Record<string, {name: string; email: string; tone: Tone}>;
type PersonId = keyof typeof PEOPLE;

const LABELS = {
  customers: {name: 'Customers', tone: 'purple'},
  infra: {name: 'Infrastructure', tone: 'cyan'},
  finance: {name: 'Finance', tone: 'orange'},
  people: {name: 'People', tone: 'pink'},
} satisfies Record<string, {name: string; tone: Tone}>;
type LabelId = keyof typeof LABELS;
const LABEL_IDS = Object.keys(LABELS) as LabelId[];

type Block = string | {list: string[]} | {quote: string; by: string} | {figure: 'spend'; caption: string};
interface FileRef {
  name: string;
  size: string;
  kind: 'pdf' | 'sheet';
}
interface Message {
  id: string;
  from: PersonId;
  to: string;
  time: string;
  blocks: Block[];
  files?: FileRef[];
}
type Home = 'inbox' | 'snoozed' | 'archive';
interface Thread {
  id: string;
  subject: string;
  labels: LabelId[];
  day: 'Today' | 'Yesterday' | 'Last week';
  time: string;
  home: Home;
  isUnread?: boolean;
  isStarred?: boolean;
  /** Someone is waiting on an answer from Rosa. Replying clears it. */
  needsReply?: boolean;
  snoozedUntil?: string;
  replies?: string[];
  messages: Message[];
}

const THREADS: Thread[] = [
  {
    id: 't-spend',
    subject: 'Warehouse spend doubled on Monday. Decision needed by Friday',
    labels: ['finance', 'infra'],
    day: 'Today',
    time: '9:42 AM',
    home: 'inbox',
    needsReply: true,
    replies: ['Pause the hourly rebuild', 'Keep it until Friday', 'Can we talk at 2?'],
    messages: [
      {
        id: 'spend-1',
        from: 'marcus',
        to: 'Priya and Rosa',
        time: 'Yesterday, 4:18 PM',
        blocks: ['Heads up that the warehouse budget alert fired this afternoon. I have not looked at which jobs are behind it yet, so please treat this as a warning and not a diagnosis.'],
      },
      {
        id: 'spend-2',
        from: 'priya',
        to: 'Rosa, Marcus',
        time: '9:42 AM',
        blocks: [
          'Hi Rosa,',
          'I traced the jump. Daily spend went from about $410 to $890 on Monday, the day we moved the shipment table to an hourly rebuild. Nothing else in the schedule changed.',
          {figure: 'spend', caption: 'Warehouse spend per day, Jun 5 to Jun 18'},
          'We have three ways out:',
          {
            list: [
              'Go back to a nightly rebuild. Spend drops the same day, and the dispatch board shows data up to 24 hours old.',
              'Keep hourly, but only rebuild the last three days. About $520 a day, and two days of work for me.',
              'Leave it. We pass the quarterly budget on July 9.',
            ],
          },
          'I would do the second one. If you agree by Friday I can ship it before the finance review. Which do you want?',
        ],
        files: [{name: 'warehouse-jobs-june.xlsx', size: '84 KB', kind: 'sheet'}],
      },
    ],
  },
  {
    id: 't-cortica',
    subject: 'Security questionnaire and renewal timeline',
    labels: ['customers'],
    day: 'Today',
    time: '9:05 AM',
    home: 'inbox',
    isUnread: true,
    needsReply: true,
    replies: ['Sending it tomorrow', 'Looping in Inés'],
    messages: [
      {
        id: 'cortica-1',
        from: 'theo',
        to: 'Rosa',
        time: '9:05 AM',
        blocks: [
          'Hi Rosa,',
          'Good call yesterday. Our security team sent the questionnaire you asked about. It has 64 questions, and most of them match the SOC 2 report you already shared.',
          'We need it back by June 26 to keep the July 1 renewal date. Is that realistic on your side?',
        ],
        files: [{name: 'cortica-security-questionnaire.pdf', size: '312 KB', kind: 'pdf'}],
      },
    ],
  },
  {
    id: 't-oncall',
    subject: 'On-call handoff: two things still open',
    labels: ['infra'],
    day: 'Today',
    time: '8:31 AM',
    home: 'inbox',
    isStarred: true,
    messages: [
      {
        id: 'oncall-1',
        from: 'yuki',
        to: 'Infrastructure',
        time: '8:31 AM',
        blocks: [
          'Quiet week overall. Two items carry over:',
          {
            list: [
              'Carrier webhooks from Meridian retry about 40 times an hour. They return 500 on duplicate delivery ids. I asked them for a fix.',
              'The replica in Frankfurt runs 8 seconds behind at peak. It has not paged, but the threshold is 10.',
            ],
          },
          'Runbooks for both are linked in the handoff doc.',
        ],
      },
    ],
  },
  {
    id: 't-pr',
    subject: '[tidewater/ingest] #482 Backpressure for the batch importer',
    labels: ['infra'],
    day: 'Today',
    time: '7:58 AM',
    home: 'inbox',
    isUnread: true,
    messages: [
      {
        id: 'pr-1',
        from: 'forge',
        to: 'Rosa',
        time: '7:58 AM',
        blocks: [
          'Omar Haddad requested your review on #482.',
          {quote: 'The importer now stops reading when the write queue passes 5,000 rows. In the load test, peak memory fell from 3.1 GB to 640 MB and total import time stayed the same.', by: 'Omar Haddad'},
          '4 files changed, 212 additions, 38 deletions. All checks passed.',
        ],
      },
    ],
  },
  {
    id: 't-hana',
    subject: 'Duplicate delivery webhooks',
    labels: ['customers', 'infra'],
    day: 'Today',
    time: '7:20 AM',
    home: 'inbox',
    needsReply: true,
    replies: ['Tuesday works', 'Can you send a sample payload?'],
    messages: [
      {
        id: 'hana-1',
        from: 'yuki',
        to: 'Hana Sato',
        time: 'Tue, 3:12 PM',
        blocks: ['Hi Hana, we see the same delivery id sent up to 40 times an hour from your side. Your endpoint answers 500 when it receives a duplicate. Could you return 200 instead?'],
      },
      {
        id: 'hana-2',
        from: 'hana',
        to: 'Yuki, Rosa',
        time: '7:20 AM',
        blocks: ['Thank you for the detail. We can reproduce it. The fix goes out with our Tuesday release, June 23. Does that work, or do you need a hotfix sooner?'],
      },
    ],
  },
  {
    id: 't-invoice',
    subject: 'Receipt for invoice TW-2041',
    labels: ['finance'],
    day: 'Yesterday',
    time: '5:46 PM',
    home: 'inbox',
    messages: [
      {
        id: 'invoice-1',
        from: 'billing',
        to: 'Rosa',
        time: 'Yesterday, 5:46 PM',
        blocks: ['Payment received. $4,860.00 from Meridian Freight for invoice TW-2041, paid by bank transfer.', 'The balance on this account is now zero.'],
        files: [{name: 'receipt-TW-2041.pdf', size: '46 KB', kind: 'pdf'}],
      },
    ],
  },
  {
    id: 't-offer',
    subject: 'Platform engineer: debrief at 3 PM',
    labels: ['people'],
    day: 'Yesterday',
    time: '2:14 PM',
    home: 'inbox',
    isUnread: true,
    messages: [
      {
        id: 'offer-1',
        from: 'ines',
        to: 'Hiring panel',
        time: 'Yesterday, 2:14 PM',
        blocks: [
          'All five interviews are in. Four are a clear yes. The fifth, on system design, is a maybe with good notes.',
          'Please write your feedback before the debrief so we are not reading it for the first time in the room.',
        ],
      },
    ],
  },
  {
    id: 't-map',
    subject: 'Dispatch map: new cluster colors',
    labels: [],
    day: 'Yesterday',
    time: '11:02 AM',
    home: 'inbox',
    isStarred: true,
    messages: [
      {
        id: 'map-1',
        from: 'omar',
        to: 'Rosa',
        time: 'Yesterday, 11:02 AM',
        blocks: ['The clusters are readable for color-blind dispatchers now. I checked them with two people on the night shift. It is on staging if you want to look before the release.'],
      },
    ],
  },
  {
    id: 't-board',
    subject: 'June board numbers are final',
    labels: ['finance'],
    day: 'Last week',
    time: 'Fri',
    home: 'inbox',
    messages: [
      {
        id: 'board-1',
        from: 'priya',
        to: 'Leadership',
        time: 'Fri, Jun 12, 4:40 PM',
        blocks: ['The June pack is locked. Revenue is up 6% on the month and gross margin is flat. Warehouse cost is the only line I expect a question about.'],
      },
    ],
  },
  {
    id: 't-maint',
    subject: 'Planned maintenance on July 5',
    labels: ['infra'],
    day: 'Last week',
    time: 'Thu',
    home: 'inbox',
    messages: [
      {
        id: 'maint-1',
        from: 'marcus',
        to: 'Everyone',
        time: 'Thu, Jun 11, 10:00 AM',
        blocks: ['We are upgrading the primary database on Sunday, July 5, from 02:00 to 04:00 UTC. Tracking pages stay up. Label printing pauses for about ten minutes.'],
      },
    ],
  },
  {
    id: 't-reviews',
    subject: 'Mid-year reviews close June 30',
    labels: ['people'],
    day: 'Last week',
    time: 'Wed',
    home: 'snoozed',
    snoozedUntil: 'Mon, Jun 22, 8:00 AM',
    messages: [
      {
        id: 'reviews-1',
        from: 'ines',
        to: 'Managers',
        time: 'Wed, Jun 10, 9:12 AM',
        blocks: ['You have four reviews to write and one to read. The form saves as you type.'],
      },
    ],
  },
  {
    id: 't-dpa',
    subject: 'Countersigned data agreement',
    labels: ['customers'],
    day: 'Last week',
    time: 'Tue',
    home: 'archive',
    messages: [
      {
        id: 'dpa-1',
        from: 'theo',
        to: 'Rosa',
        time: 'Tue, Jun 9, 1:25 PM',
        blocks: ['Here is the agreement with our signature. Nothing else is outstanding for legal.'],
        files: [{name: 'cortica-dpa-signed.pdf', size: '1.2 MB', kind: 'pdf'}],
      },
      {
        id: 'dpa-2',
        from: 'me',
        to: 'Theo Brandt',
        time: 'Tue, Jun 9, 2:02 PM',
        blocks: ['Received, thank you. I have filed it with the contract.'],
      },
    ],
  },
];

const SPEND = [402, 415, 398, 371, 384, 420, 411, 405, 418, 366, 892, 874, 901, 886];

type FolderId = 'inbox' | 'starred' | 'snoozed' | 'sent' | 'archive';
const FOLDERS: {id: FolderId; name: string; icon: IconType; holds: (t: Thread) => boolean}[] = [
  {id: 'inbox', name: 'Inbox', icon: InboxIcon, holds: t => t.home === 'inbox'},
  {id: 'starred', name: 'Starred', icon: StarIcon, holds: t => Boolean(t.isStarred)},
  {id: 'snoozed', name: 'Snoozed', icon: ClockIcon, holds: t => t.home === 'snoozed'},
  {id: 'sent', name: 'Sent', icon: SendIcon, holds: t => t.messages.some(m => m.from === 'me')},
  {id: 'archive', name: 'Archive', icon: ArchiveIcon, holds: t => t.home === 'archive'},
];

type SplitId = 'all' | 'reply' | 'unread';
const SPLITS: {id: SplitId; name: string; holds: (t: Thread) => boolean}[] = [
  {id: 'all', name: 'All', holds: () => true},
  {id: 'reply', name: 'Needs reply', holds: t => Boolean(t.needsReply)},
  {id: 'unread', name: 'Unread', holds: t => Boolean(t.isUnread)},
];

const SNOOZES = [
  {name: 'This afternoon', when: 'Today, 2:00 PM'},
  {name: 'Tomorrow morning', when: 'Fri, Jun 19, 8:00 AM'},
  {name: 'Next week', when: 'Mon, Jun 22, 8:00 AM'},
];

const blockText = (b: Block) => (typeof b === 'string' ? b : 'list' in b ? b.list.join(' ') : 'quote' in b ? b.quote : '');
const snippetOf = (m: Message) =>
  m.blocks
    .map(blockText)
    .filter(t => t && !/^Hi \\w+,$/.test(t))
    .join(' ');
const last = (t: Thread) => t.messages[t.messages.length - 1];
/** The row shows who wrote to you, not your own latest reply. */
const correspondent = (t: Thread) => PEOPLE[[...t.messages].reverse().find(m => m.from !== 'me')?.from ?? 'me'];
const searchText = (t: Thread) => [t.subject, ...t.messages.flatMap(m => [PEOPLE[m.from].name, ...m.blocks.map(blockText)])].join(' ').toLowerCase();

// ============= STYLES =============

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 759px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/** StyleX drops light-dark() inside rules, so Larch's own ink is set on the root. */
const theme = {
  '--color-accent': 'light-dark(#1C6B4A, #86D3AC)',
  '--color-text-accent': 'light-dark(#1C6B4A, #86D3AC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A2418)',
  '--color-accent-muted': 'light-dark(rgba(28, 107, 74, 0.10), rgba(134, 211, 172, 0.14))',
  '--larch-rail': 'light-dark(#F1F5F0, #161917)',
  '--larch-star': 'light-dark(#C27C00, #F2C00B)',
  '--larch-bar': 'light-dark(#A9C6B7, #4B6658)',
  '--larch-bar-hot': 'light-dark(#C4540F, #F2935A)',
  '--larch-pdf': 'light-dark(#C23A2B, #F28B7D)',
  '--larch-sheet': 'light-dark(#1C7A4C, #7ACB9F)',
} as CSSProperties;

const s = stylex.create({
  root: {position: 'relative', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {
    appearance: 'none',
    margin: 0,
    borderWidth: 0,
    padding: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  fixed: {flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tabular: {fontVariantNumeric: 'tabular-nums'},

  // ---- rail ----
  rail: {display: 'flex', flexDirection: 'column', gap: 2, height: '100%', boxSizing: 'border-box', paddingInline: 12, paddingBlock: 12, backgroundColor: 'var(--larch-rail)'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, height: 32, paddingInline: 8, marginBottom: 14, fontFamily: 'var(--font-family-heading)', fontSize: '1rem', fontWeight: 600},
  railItem: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: 34, paddingInline: 10, borderRadius: 'var(--radius-inner)', color: 'var(--color-text-secondary)', fontWeight: 500, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  railOn: {color: 'var(--color-text-accent)', fontWeight: 600, backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  railCount: {fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums'},
  railHeading: {marginBlockStart: 20, marginBlockEnd: 4, paddingInline: 10, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  account: {display: 'flex', alignItems: 'center', gap: 10, marginBlockStart: 'auto', paddingInline: 6},
  accountName: {fontSize: '0.8125rem', fontWeight: 600, lineHeight: '18px'},
  accountMail: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)'},
  dot: (color: string) => ({width: 8, height: 8, flexShrink: 0, borderRadius: 'var(--radius-full)', backgroundColor: color}),
  railDot: {display: 'grid', placeItems: 'center', width: 16},

  // ---- list ----
  list: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  listHead: {display: 'flex', alignItems: 'center', gap: 8, height: 52, flexShrink: 0, paddingInlineStart: {default: 18, [NARROW]: 8, [PHONE]: 8}, paddingInlineEnd: 12},
  title: {margin: 0, flexShrink: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1rem', fontWeight: 600, lineHeight: '24px'},
  search: {marginInlineStart: 'auto', width: {default: 208, [NARROW]: 180}},
  splits: {display: 'flex', alignItems: 'stretch', gap: 18, height: 36, flexShrink: 0, paddingInline: 18, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  split: {position: 'relative', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem', fontWeight: 500, color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}},
  splitOn: {color: 'var(--color-text-primary)', fontWeight: 600, '::after': {content: '""', position: 'absolute', insetInline: 0, bottom: -1, height: 2, borderRadius: 2, backgroundColor: 'var(--color-accent)'}},
  bulk: {display: 'flex', alignItems: 'center', gap: 4, height: 36, flexShrink: 0, paddingInlineStart: 14, paddingInlineEnd: 8, backgroundColor: 'var(--color-accent-muted)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontSize: '0.8125rem', fontWeight: 600},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  day: {display: 'flex', alignItems: 'flex-end', height: 32, paddingInline: 18, paddingBlockEnd: 5, boxSizing: 'border-box', fontSize: '0.75rem', fontWeight: 600, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  /** --on is 1 while the row is hovered or holds keyboard focus; its children read it. */
  row: {'--on': {default: '0', ':hover': '1', ':has(:focus-visible)': '1'}, position: 'relative', display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 8, height: 64, boxSizing: 'border-box', paddingBlock: 10, paddingInlineStart: 8, paddingInlineEnd: 16, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowOpen: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowHit: {position: 'absolute', inset: 0},
  gutter: {display: 'grid', placeItems: 'center', height: 22},
  unread: {width: 7, height: 7, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent)', opacity: {default: 'calc(1 - var(--on))', [PHONE]: 1}},
  check: {gridColumn: 1, gridRow: 1, position: 'relative', zIndex: 1, opacity: 'var(--on)', display: {default: 'inline-flex', [PHONE]: 'none'}},
  checkOn: {opacity: 1},
  stack: {gridColumn: 1, gridRow: 1},
  rowText: {minWidth: 0, pointerEvents: 'none'},
  line: {display: 'flex', alignItems: 'center', gap: 6, height: 22},
  from: {fontWeight: 400},
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  thin: {fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  time: {marginInlineStart: 'auto', paddingInlineStart: 6, flexShrink: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', opacity: {default: 'calc(1 - var(--on))', [PHONE]: 1}},
  snippet: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  after: {marginInlineStart: 7},
  subject: {fontSize: '0.8125rem', color: 'var(--color-text-primary)'},
  rowActions: {position: 'absolute', zIndex: 1, top: 6, insetInlineEnd: 10, display: {default: 'flex', [PHONE]: 'none'}, gap: 2, opacity: 'var(--on)'},
  glyph: {display: 'inline-flex', flexShrink: 0, color: 'var(--color-text-secondary)'},
  star: {color: 'var(--larch-star)'},
  starFill: {fill: 'currentColor'},
  labelDots: {display: 'inline-flex', gap: 4, flexShrink: 0, marginInlineStart: 'auto', paddingInlineStart: 8},

  // ---- reader ----
  reader: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  bar: {display: 'flex', alignItems: 'center', gap: 2, height: 52, flexShrink: 0, boxSizing: 'border-box', paddingInlineStart: {default: 28, [PHONE]: 6}, paddingInlineEnd: {default: 16, [PHONE]: 6}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  rule: {width: 1, height: 18, marginInline: 6, backgroundColor: 'var(--color-border-emphasized)'},
  position: {marginInlineStart: 'auto', marginInlineEnd: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', display: {default: 'inline', [PHONE]: 'none'}},
  pushEnd: {marginInlineStart: {default: 0, [PHONE]: 'auto'}},
  column: {maxWidth: 760, boxSizing: 'border-box', paddingInline: {default: 36, [PHONE]: 16}},
  letterHead: {paddingBlockStart: 26, paddingBlockEnd: 14},
  subjectBig: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '1.375rem', [PHONE]: '1.1875rem'}, lineHeight: {default: '30px', [PHONE]: '26px'}, fontWeight: 600, letterSpacing: '-0.01em', textWrap: 'balance'},
  chips: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6, marginBlockStart: 10},
  chip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 20, fontSize: '0.8125rem', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}, borderRadius: 4},
  waiting: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-accent)'},
  folded: {display: 'grid', gridTemplateColumns: '32px auto minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, width: '100%', height: 48, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  message: {paddingBlockStart: 18, paddingBlockEnd: 26, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  messageHead: {display: 'flex', alignItems: 'center', gap: 12, width: '100%'},
  messageBody: {display: 'flex', flexDirection: 'column', gap: 14, paddingBlockStart: 16, paddingInlineStart: {default: 44, [PHONE]: 0}, fontSize: '0.9375rem', lineHeight: '24px', overflowWrap: 'anywhere'},
  p: {margin: 0, maxWidth: 620, fontSize: 'inherit', lineHeight: 'inherit'},
  ol: {display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, maxWidth: 620, listStyleType: 'none'},
  li: {display: 'grid', gridTemplateColumns: '22px minmax(0, 1fr)'},
  liNo: {color: 'var(--color-text-accent)', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  quote: {margin: 0, maxWidth: 620, paddingInlineStart: 14, color: 'var(--color-text-secondary)', boxShadow: 'inset 2px 0 0 var(--color-border-emphasized)'},
  figure: {margin: 0, maxWidth: 560, paddingBlockStart: 14, paddingBlockEnd: 10, paddingInline: 16, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-element)'},
  caption: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)'},
  axis: {fontSize: 10, fill: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  files: {display: 'flex', flexWrap: 'wrap', gap: 8},
  file: {display: 'flex', alignItems: 'center', gap: 10, maxWidth: '100%', height: 48, boxSizing: 'border-box', paddingInlineStart: 10, paddingInlineEnd: 14, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'}, borderRadius: 'var(--radius-element)', fontSize: '0.8125rem', lineHeight: '18px'},

  // ---- reply ----
  replyDock: {flexShrink: 0, paddingBlockStart: 10, paddingBlockEnd: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  quick: {display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto', scrollbarWidth: 'none'},
  quickChip: {flexShrink: 0, height: 32, paddingInline: 13, borderRadius: 'var(--radius-full)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', fontSize: '0.8125rem', whiteSpace: 'nowrap', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  reply: {borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'}, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-surface)'},
  replyTo: {display: 'flex', alignItems: 'center', gap: 6, height: 36, paddingInlineStart: 14, paddingInlineEnd: 4, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  textarea: {display: 'block', width: '100%', boxSizing: 'border-box', minHeight: 84, paddingBlock: 0, paddingInline: 14, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '22px', '::placeholder': {color: 'var(--color-text-secondary)'}},
  replyFoot: {display: 'flex', alignItems: 'center', gap: 8, padding: 8},
  empty: {display: 'grid', placeItems: 'center', flexGrow: 1, minHeight: 320, padding: 24},
  fade: {animationName: {default: stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}}), [CALM]: 'none'}, animationDuration: '140ms'},
});

const toneVars = (tone: Tone) => ({'--color-neutral': \`var(--color-background-\${tone})\`, '--color-text-secondary': \`var(--color-text-\${tone})\`}) as CSSProperties;
const toneDot = (tone: Tone) => \`var(--color-icon-\${tone})\`;

// ============= PIECES =============

function LarchMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5 18 9h-3l4.5 5.5h-4L21 20H3l5.5-5.5h-4L9 9H6z" fill="var(--color-accent)" />
      <path d="M12 9v14" stroke="var(--color-on-accent)" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

/** Page glyph with a folded corner; the mark inside says what kind of file it is. */
function FileGlyph({kind}: {kind: FileRef['kind']}) {
  const ink = kind === 'pdf' ? 'var(--larch-pdf)' : 'var(--larch-sheet)';
  return (
    <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M3 1h12l7 7v18a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 26V2.5A1.5 1.5 0 0 1 3 1z" fill={ink} opacity="0.16" />
      <path d="M15 1l7 7h-5.5A1.5 1.5 0 0 1 15 6.500z" fill={ink} opacity="0.55" />
      {kind === 'pdf' ? <path d="M7 13h10M7 17h10M7 21h6" stroke={ink} strokeWidth="1.6" strokeLinecap="round" /> : <path d="M6.500 12.500h11v10h-11zM6.500 17.500h11M11 12.500v10" stroke={ink} strokeWidth="1.400" fill="none" />}
    </svg>
  );
}

/** The chart Priya pasted into her mail: one bar per day, hot after the change. */
function SpendFigure({caption}: {caption: string}) {
  const max = 1000;
  const y = (v: number) => 118 - (v / max) * 104;
  return (
    <figure {...stylex.props(s.figure)}>
      <svg viewBox="0 0 528 140" width="100%" role="img" aria-label="Spend holds near $410 a day until June 15, then rises to about $890 a day.">
        {[0, 500, 1000].map(v => (
          <g key={v}>
            <line x1="38" x2="528" y1={y(v)} y2={y(v)} stroke="var(--color-border)" />
            <text x="0" y={y(v) + 3.5} {...stylex.props(s.axis)}>{\`$\${v.toLocaleString('en-US')}\`}</text>
          </g>
        ))}
        {SPEND.map((v, i) => (
          <rect key={i} x={44 + i * 34.6} y={y(v)} width="24" height={118 - y(v)} rx="2" fill={i >= 10 ? 'var(--larch-bar-hot)' : 'var(--larch-bar)'} />
        ))}
        {[0, 5, 10, 13].map(i => (
          <text key={i} x={56 + i * 34.6} y="134" textAnchor="middle" {...stylex.props(s.axis)}>{\`Jun \${5 + i}\`}</text>
        ))}
      </svg>
      <figcaption {...stylex.props(s.caption)}>{caption}</figcaption>
    </figure>
  );
}

function BlockView({block}: {block: Block}): ReactNode {
  if (typeof block === 'string') return <p {...stylex.props(s.p)}>{block}</p>;
  if ('list' in block)
    return (
      <ol {...stylex.props(s.ol)}>
        {block.list.map((item, i) => (
          <li key={item} {...stylex.props(s.li)}>
            <span {...stylex.props(s.liNo)}>{i + 1}</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    );
  if ('quote' in block) return <blockquote {...stylex.props(s.quote)}>{block.quote}</blockquote>;
  return <SpendFigure caption={block.caption} />;
}

function ThreadRow({thread, folder, isOpen, isPicked, isPicking, onOpen, onPick, onArchive, onStar, onToggleRead}: {
  thread: Thread;
  folder: FolderId;
  isOpen: boolean;
  isPicked: boolean;
  isPicking: boolean;
  onOpen: () => void;
  onPick: () => void;
  onArchive: () => void;
  onStar: () => void;
  onToggleRead: () => void;
}) {
  const who = correspondent(thread);
  const tail = last(thread);
  return (
    <div data-thread={thread.id} {...stylex.props(s.row, isOpen && s.rowOpen)}>
      <button type="button" aria-current={isOpen || undefined} aria-label={\`\${thread.isUnread ? 'Unread. ' : ''}\${who.name}: \${thread.subject}\`} onClick={onOpen} {...stylex.props(s.tap, s.rowHit)} />
      <span {...stylex.props(s.gutter)}>
        {thread.isUnread && !isPicking && <span {...stylex.props(s.stack, s.unread)} />}
        <span {...stylex.props(s.check, isPicking && s.checkOn)}>
          <CheckboxInput size="sm" label={\`Select \${thread.subject}\`} isLabelHidden value={isPicked} onChange={onPick} />
        </span>
      </span>
      <div {...stylex.props(s.rowText)}>
        <div {...stylex.props(s.line)}>
          <span {...stylex.props(s.truncate, s.from, thread.isUnread && s.strong)}>{who.name}</span>
          {thread.messages.length > 1 && <span {...stylex.props(s.thin)}>{thread.messages.length}</span>}
          {thread.isStarred && (
            <span {...stylex.props(s.glyph, s.star)}>
              <Icon icon={StarIcon} size="xsm" color="inherit" xstyle={s.starFill} />
            </span>
          )}
          {thread.messages.some(m => m.files) && (
            <span {...stylex.props(s.glyph)}>
              <Icon icon={PaperclipIcon} size="xsm" color="inherit" />
            </span>
          )}
          <span {...stylex.props(s.time)}>{folder === 'snoozed' ? thread.snoozedUntil : thread.time}</span>
        </div>
        <div {...stylex.props(s.line)}>
          <span {...stylex.props(s.truncate, s.snippet)}>
            <span {...stylex.props(s.subject, thread.isUnread && s.strong)}>{thread.subject}</span>
            <span {...stylex.props(s.after)}>{tail.from === 'me' ? \`You: \${snippetOf(tail)}\` : snippetOf(tail)}</span>
          </span>
          {thread.labels.length > 0 && (
            <span {...stylex.props(s.labelDots)}>
              {thread.labels.map(id => (
                <span key={id} title={LABELS[id].name} {...stylex.props(s.dot(toneDot(LABELS[id].tone)))} />
              ))}
            </span>
          )}
        </div>
      </div>
      <div {...stylex.props(s.rowActions)}>
        <IconButton size="sm" variant="ghost" label={thread.isStarred ? 'Remove star' : 'Star'} tooltip={thread.isStarred ? 'Remove star' : 'Star'} icon={<Icon icon={StarIcon} size="sm" />} onClick={onStar} />
        <IconButton size="sm" variant="ghost" label={thread.isUnread ? 'Mark read' : 'Mark unread'} tooltip={thread.isUnread ? 'Mark read' : 'Mark unread'} icon={<Icon icon={thread.isUnread ? MailOpenIcon : MailIcon} size="sm" />} onClick={onToggleRead} />
        <IconButton size="sm" variant="ghost" label={thread.home === 'archive' ? 'Move to inbox' : 'Archive'} tooltip={thread.home === 'archive' ? 'Move to inbox' : 'Archive'} icon={<Icon icon={thread.home === 'archive' ? InboxIcon : ArchiveIcon} size="sm" />} onClick={onArchive} />
      </div>
    </div>
  );
}

function MessageView({message, isExpanded, onToggle, canFold, onDownload}: {message: Message; isExpanded: boolean; onToggle: () => void; canFold: boolean; onDownload: (file: FileRef) => void}) {
  const who = PEOPLE[message.from];
  const face = <Avatar name={who.name} size={32} alt="" style={toneVars(who.tone)} />;
  if (!isExpanded)
    return (
      <button type="button" aria-expanded={false} onClick={onToggle} {...stylex.props(s.tap, s.folded)}>
        {face}
        <span {...stylex.props(s.strong)}>{who.name}</span>
        <span {...stylex.props(s.truncate, s.snippet)}>{snippetOf(message)}</span>
        <span {...stylex.props(s.thin)}>{message.time}</span>
      </button>
    );
  const head = (
    <>
      {face}
      <span {...stylex.props(s.grow)}>
        <div {...stylex.props(s.truncate, s.strong)}>{message.from === 'me' ? 'You' : who.name}</div>
        <div {...stylex.props(s.truncate, s.thin)}>{\`\${who.email} to \${message.to}\`}</div>
      </span>
      <span {...stylex.props(s.thin)}>{message.time}</span>
    </>
  );
  return (
    <article {...stylex.props(s.message)}>
      {canFold ? (
        <button type="button" aria-expanded onClick={onToggle} {...stylex.props(s.tap, s.messageHead)}>
          {head}
        </button>
      ) : (
        <div {...stylex.props(s.messageHead)}>{head}</div>
      )}
      <div {...stylex.props(s.messageBody)}>
        {message.blocks.map((block, i) => (
          <BlockView key={i} block={block} />
        ))}
        {message.files && (
          <div {...stylex.props(s.files)}>
            {message.files.map(file => (
              <button key={file.name} type="button" aria-label={\`Download \${file.name}\`} onClick={() => onDownload(file)} {...stylex.props(s.tap, s.file)}>
                <FileGlyph kind={file.kind} />
                <span {...stylex.props(s.grow)}>
                  <div {...stylex.props(s.truncate)}>{file.name}</div>
                  <div {...stylex.props(s.caption)}>{file.size}</div>
                </span>
                <Icon icon={DownloadIcon} size="sm" color="secondary" />
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function ReplyDock({thread, isOpen, onOpenChange, onSend}: {thread: Thread; isOpen: boolean; onOpenChange: (open: boolean) => void; onSend: (text: string, andArchive: boolean) => void}) {
  const [text, setText] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const who = correspondent(thread);
  useEffect(() => {
    if (isOpen) box.current?.focus();
  }, [isOpen]);
  const send = (andArchive: boolean) => {
    if (!text.trim()) return;
    onSend(text.trim(), andArchive);
    setText('');
  };
  if (!isOpen)
    return (
      <div {...stylex.props(s.column, s.quick)}>
        <Button label={\`Reply to \${who.name.split(' ')[0]}\`} icon={<Icon icon={ReplyIcon} size="sm" color="inherit" />} variant="primary" xstyle={s.fixed} onClick={() => onOpenChange(true)} />
        {thread.needsReply &&
          thread.replies?.map(option => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setText(option + '. ');
                onOpenChange(true);
              }}
              {...stylex.props(s.tap, s.quickChip)}>
              {option}
            </button>
          ))}
      </div>
    );
  return (
    <div {...stylex.props(s.column, s.fade)}>
      <div {...stylex.props(s.reply)}>
        <div {...stylex.props(s.replyTo)}>
          <span>To</span>
          <span {...stylex.props(s.grow, s.truncate, s.strong)}>{who.name}</span>
          <IconButton size="sm" variant="ghost" label="Discard reply" tooltip="Discard" icon={<Icon icon={XIcon} size="sm" />} onClick={() => { setText(''); onOpenChange(false); }} />
        </div>
        <textarea
          ref={box}
          aria-label="Your reply"
          placeholder="Write a reply"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(false);
            if (e.key === 'Escape') onOpenChange(false);
          }}
          {...stylex.props(s.textarea)}
        />
        <div {...stylex.props(s.replyFoot)}>
          <Button size="sm" variant="primary" label="Send" tooltip="⌘ Enter" isDisabled={!text.trim()} onClick={() => send(false)} />
          <Button size="sm" variant="ghost" label="Send and archive" isDisabled={!text.trim()} onClick={() => send(true)} />
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function InboxPage() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const showToast = useToast();

  const [threads, setThreads] = useState(THREADS);
  const [folderId, setFolderId] = useState<FolderId>('inbox');
  const [labelId, setLabelId] = useState<LabelId | null>(null);
  const [splitId, setSplitId] = useState<SplitId>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('t-spend');
  const [isReading, setIsReading] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const [isReplying, setIsReplying] = useState(false);
  const [isRailOpen, setIsRailOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const folder = FOLDERS.find(f => f.id === folderId)!;
  const inFolder = useMemo(() => threads.filter(t => (labelId ? t.labels.includes(labelId) : folder.holds(t))), [threads, folder, labelId]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const split = SPLITS.find(x => x.id === splitId)!;
    // An opened thread keeps its place in "Unread" until you move on.
    return inFolder.filter(t => (split.holds(t) || (splitId === 'unread' && t.id === openId)) && (!q || searchText(t).includes(q)));
  }, [inFolder, splitId, query, openId]);
  const open = threads.find(t => t.id === openId) ?? null;
  const openIndex = visible.findIndex(t => t.id === openId);

  const update = useCallback((ids: string[], patch: (t: Thread) => Partial<Thread>) => setThreads(all => all.map(t => (ids.includes(t.id) ? {...t, ...patch(t)} : t))), []);

  const openThread = useCallback(
    (id: string) => {
      setOpenId(id);
      setIsReading(true);
      setIsReplying(false);
      update([id], () => ({isUnread: false}));
    },
    [update],
  );

  /** Every move goes through here so it can be undone, and so the reader advances. */
  const move = useCallback(
    (ids: string[], patch: Partial<Thread>, body: string) => {
      const before = threads;
      const leaving = openId !== null && ids.includes(openId);
      update(ids, () => patch);
      setPicked([]);
      if (leaving) {
        const rest = visible.filter(t => !ids.includes(t.id));
        const next = rest[Math.min(openIndex, rest.length - 1)];
        setOpenId(next?.id ?? null);
        setIsReading(false);
        setIsReplying(false);
      }
      const dismiss = showToast({
        body,
        uniqueID: 'inbox-move',
        endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { setThreads(before); if (leaving) setOpenId(openId); dismiss(); }} />,
      });
    },
    [threads, openId, openIndex, visible, update, showToast],
  );
  const archive = useCallback(
    (ids: string[]) => {
      const isBack = ids.every(id => threads.find(t => t.id === id)?.home === 'archive');
      const what = ids.length === 1 ? 'Conversation' : \`\${ids.length} conversations\`;
      move(ids, {home: isBack ? 'inbox' : 'archive', snoozedUntil: undefined}, isBack ? \`\${what} moved to inbox\` : \`\${what} archived\`);
    },
    [move, threads],
  );
  const snoozeItems = (ids: string[]): DropdownMenuOption[] =>
    SNOOZES.map(z => ({label: z.name, description: z.when, onClick: () => move(ids, {home: 'snoozed', snoozedUntil: z.when}, \`Snoozed until \${z.when}\`)}));
  const star = useCallback((id: string) => update([id], t => ({isStarred: !t.isStarred})), [update]);

  const send = (text: string, andArchive: boolean) => {
    if (!open) return;
    const reply: Message = {id: \`\${open.id}-r\${open.messages.length}\`, from: 'me', to: correspondent(open).name, time: 'Just now', blocks: text.split(/\\n+/)};
    const patch = {messages: [...open.messages, reply], needsReply: false};
    setIsReplying(false);
    if (andArchive) move([open.id], {...patch, home: 'archive'}, 'Reply sent, conversation archived');
    else {
      update([open.id], () => patch);
      showToast({body: \`Reply sent to \${correspondent(open).name}\`, uniqueID: 'inbox-send'});
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input[type="text"], textarea, [role="menu"], [role="dialog"]') || (el instanceof HTMLInputElement && el.type !== 'checkbox')) return;
      const step = e.key === 'j' ? 1 : e.key === 'k' ? -1 : 0;
      if (step) {
        const next = visible[Math.max(0, Math.min(visible.length - 1, openIndex + step))];
        if (next) {
          openThread(next.id);
          listRef.current?.querySelector(\`[data-thread="\${next.id}"]\`)?.scrollIntoView({block: 'nearest'});
        }
      } else if (e.key === '/') searchRef.current?.focus();
      else if (e.key === 'e' && (picked.length || openId)) archive(picked.length ? picked : [openId!]);
      else if (e.key === 's' && openId) star(openId);
      else if (e.key === 'u' && openId) update([openId], t => ({isUnread: !t.isUnread}));
      else if (e.key === 'x' && openId) setPicked(p => (p.includes(openId) ? p.filter(id => id !== openId) : [...p, openId]));
      else if (e.key === 'r' && openId) setIsReplying(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, openIndex, openId, picked, archive, star, update, openThread]);

  const go = (nextFolder: FolderId, nextLabel: LabelId | null) => {
    setFolderId(nextFolder);
    setLabelId(nextLabel);
    setSplitId('all');
    setPicked([]);
    setIsRailOpen(false);
    setIsReading(false);
  };

  const rail = (
    <nav aria-label="Folders" {...stylex.props(s.rail)}>
      <div {...stylex.props(s.brand)}>
        <LarchMark />
        Larch
      </div>
      {FOLDERS.map(f => {
        const isOn = !labelId && f.id === folderId;
        const count = f.id === 'inbox' ? threads.filter(t => f.holds(t) && t.isUnread).length : f.id === 'snoozed' ? threads.filter(f.holds).length : 0;
        return (
          <button key={f.id} type="button" aria-current={isOn ? 'page' : undefined} onClick={() => go(f.id, null)} {...stylex.props(s.tap, s.railItem, isOn && s.railOn)}>
            <Icon icon={f.icon} size="sm" color="inherit" />
            <span {...stylex.props(s.grow)}>{f.name}</span>
            {count > 0 && <span {...stylex.props(s.railCount)}>{count}</span>}
          </button>
        );
      })}
      <div {...stylex.props(s.railHeading)}>Labels</div>
      {LABEL_IDS.map(id => (
        <button key={id} type="button" aria-current={labelId === id ? 'page' : undefined} onClick={() => go('inbox', id)} {...stylex.props(s.tap, s.railItem, labelId === id && s.railOn)}>
          <span {...stylex.props(s.railDot)}>
            <span {...stylex.props(s.dot(toneDot(LABELS[id].tone)))} />
          </span>
          <span {...stylex.props(s.grow)}>{LABELS[id].name}</span>
        </button>
      ))}
      <div {...stylex.props(s.account)}>
        <Avatar name={PEOPLE.me.name} size={32} alt="" style={toneVars('green')} />
        <span {...stylex.props(s.grow)}>
          <div {...stylex.props(s.truncate, s.accountName)}>{PEOPLE.me.name}</div>
          <div {...stylex.props(s.truncate, s.accountMail)}>Tidewater</div>
        </span>
      </div>
    </nav>
  );

  const list = (
    <section aria-label={labelId ? LABELS[labelId].name : folder.name} {...stylex.props(s.list)}>
      <header {...stylex.props(s.listHead)}>
        {isNarrow && <IconButton variant="ghost" label="Open folders" icon={<Icon icon={MenuIcon} size="sm" />} onClick={() => setIsRailOpen(true)} />}
        <h1 {...stylex.props(s.title)}>{labelId ? LABELS[labelId].name : folder.name}</h1>
        <div {...stylex.props(s.search)}>
          <TextInput ref={searchRef} label="Search mail" isLabelHidden placeholder="Search" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} />
        </div>
      </header>
      {picked.length > 0 ? (
        <div role="toolbar" aria-label="Selected conversations" {...stylex.props(s.bulk)}>
          <span {...stylex.props(s.grow, s.tabular)}>{picked.length} selected</span>
          <IconButton size="sm" variant="ghost" label="Archive selected" tooltip="Archive" icon={<Icon icon={ArchiveIcon} size="sm" />} onClick={() => archive(picked)} />
          <DropdownMenu alignment="end" hasChevron={false} button={{label: 'Snooze selected', tooltip: 'Snooze', size: 'sm', variant: 'ghost', isIconOnly: true, icon: <Icon icon={ClockIcon} size="sm" />}} items={snoozeItems(picked)} />
          <IconButton size="sm" variant="ghost" label="Mark selected read" tooltip="Mark read" icon={<Icon icon={MailOpenIcon} size="sm" />} onClick={() => { update(picked, () => ({isUnread: false})); setPicked([]); }} />
          <IconButton size="sm" variant="ghost" label="Clear selection" tooltip="Clear" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setPicked([])} />
        </div>
      ) : (
        <div role="group" aria-label="Show" {...stylex.props(s.splits)}>
          {SPLITS.map(split => {
            const count = split.id === 'all' ? 0 : inFolder.filter(split.holds).length;
            return (
              <button key={split.id} type="button" aria-pressed={split.id === splitId} onClick={() => setSplitId(split.id)} {...stylex.props(s.tap, s.split, split.id === splitId && s.splitOn)}>
                {split.name}
                {count > 0 && <span {...stylex.props(s.thin)}>{count}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div ref={listRef} {...stylex.props(s.scroll)}>
        {visible.length === 0 ? (
          <div {...stylex.props(s.empty)}>
            {query ? (
              <EmptyState isCompact icon={<Icon icon={SearchXIcon} size="lg" />} title={\`Nothing matches “\${query}”\`} actions={<Button size="sm" label="Clear search" onClick={() => setQuery('')} />} />
            ) : (
              <EmptyState isCompact icon={<LarchMark />} title={splitId === 'reply' ? 'Nobody is waiting on you' : splitId === 'unread' ? 'Everything is read' : 'Nothing here'} />
            )}
          </div>
        ) : (
          (['Today', 'Yesterday', 'Last week'] as const).map(day => {
            const rows = visible.filter(t => t.day === day);
            return (
              rows.length > 0 && (
                <div key={day} role="group" aria-label={day}>
                  <div {...stylex.props(s.day)}>{day}</div>
                  {rows.map(t => (
                    <ThreadRow
                      key={t.id}
                      thread={t}
                      folder={labelId ? 'inbox' : folderId}
                      isOpen={!isPhone && t.id === openId}
                      isPicked={picked.includes(t.id)}
                      isPicking={picked.length > 0}
                      onOpen={() => openThread(t.id)}
                      onPick={() => setPicked(p => (p.includes(t.id) ? p.filter(id => id !== t.id) : [...p, t.id]))}
                      onArchive={() => archive([t.id])}
                      onStar={() => star(t.id)}
                      onToggleRead={() => update([t.id], x => ({isUnread: !x.isUnread}))}
                    />
                  ))}
                </div>
              )
            );
          })
        )}
      </div>
    </section>
  );

  const reader = open ? (
    <section aria-label="Conversation" {...stylex.props(s.reader)}>
      <div role="toolbar" aria-label="Conversation actions" {...stylex.props(s.bar)}>
        {isPhone && <IconButton variant="ghost" label="Back to list" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsReading(false)} />}
        <span {...stylex.props(s.pushEnd)} />
        <IconButton variant="ghost" label={open.home === 'archive' ? 'Move to inbox' : 'Archive'} tooltip={open.home === 'archive' ? 'Move to inbox (E)' : 'Archive (E)'} icon={<Icon icon={open.home === 'archive' ? InboxIcon : ArchiveIcon} size="sm" />} onClick={() => archive([open.id])} />
        <DropdownMenu hasChevron={false} button={{label: 'Snooze', tooltip: 'Snooze', variant: 'ghost', isIconOnly: true, icon: <Icon icon={ClockIcon} size="sm" />}} items={snoozeItems([open.id])} />
        <IconButton variant="ghost" label={open.isUnread ? 'Mark read' : 'Mark unread'} tooltip={open.isUnread ? 'Mark read (U)' : 'Mark unread (U)'} icon={<Icon icon={open.isUnread ? MailOpenIcon : MailIcon} size="sm" />} onClick={() => update([open.id], t => ({isUnread: !t.isUnread}))} />
        {!isPhone && <span {...stylex.props(s.rule)} />}
        <IconButton
          variant="ghost"
          label={open.isStarred ? 'Remove star' : 'Star'}
          tooltip={open.isStarred ? 'Remove star (S)' : 'Star (S)'}
          icon={
            <span {...stylex.props(s.glyph, open.isStarred && s.star)}>
              <Icon icon={StarIcon} size="sm" color={open.isStarred ? 'inherit' : 'primary'} xstyle={open.isStarred && s.starFill} />
            </span>
          }
          onClick={() => star(open.id)}
        />
        <DropdownMenu
          hasChevron={false}
          button={{label: 'Labels', tooltip: 'Labels', variant: 'ghost', isIconOnly: true, icon: <Icon icon={TagIcon} size="sm" />}}
          items={LABEL_IDS.map(id => ({
            label: LABELS[id].name,
            icon: <span {...stylex.props(s.dot(toneDot(LABELS[id].tone)))} />,
            endContent: open.labels.includes(id) ? <Icon icon="check" size="sm" color="accent" /> : undefined,
            hasCloseOnSelect: false,
            onClick: () => update([open.id], t => ({labels: t.labels.includes(id) ? t.labels.filter(x => x !== id) : [...t.labels, id]})),
          }))}
        />
        {openIndex >= 0 && !isPhone && (
          <>
            <span {...stylex.props(s.position)}>{\`\${openIndex + 1} of \${visible.length}\`}</span>
            <IconButton variant="ghost" label="Previous conversation" tooltip="Previous (K)" isDisabled={openIndex === 0} icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => openThread(visible[openIndex - 1].id)} />
            <IconButton variant="ghost" label="Next conversation" tooltip="Next (J)" isDisabled={openIndex === visible.length - 1} icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => openThread(visible[openIndex + 1].id)} />
          </>
        )}
      </div>
      <div key={open.id} {...stylex.props(s.scroll, s.fade)}>
        <div {...stylex.props(s.column)}>
          <header {...stylex.props(s.letterHead)}>
            <h2 {...stylex.props(s.subjectBig)}>{open.subject}</h2>
            {(open.needsReply || open.snoozedUntil || open.labels.length > 0) && (
              <div {...stylex.props(s.chips)}>
                {open.needsReply && <span {...stylex.props(s.waiting)}>{\`\${correspondent(open).name.split(' ')[0]} is waiting for a reply\`}</span>}
                {open.snoozedUntil && <span {...stylex.props(s.waiting)}>{\`Snoozed until \${open.snoozedUntil}\`}</span>}
                {open.labels.map(id => (
                  <button key={id} type="button" aria-label={\`Show everything labeled \${LABELS[id].name}\`} onClick={() => go('inbox', id)} {...stylex.props(s.tap, s.chip)}>
                    <span {...stylex.props(s.dot(toneDot(LABELS[id].tone)))} />
                    {LABELS[id].name}
                  </button>
                ))}
              </div>
            )}
          </header>
          {open.messages.map((m, i) => {
            const isTail = i === open.messages.length - 1;
            return (
              <MessageView
                key={m.id}
                message={m}
                canFold={!isTail}
                isExpanded={isTail || unfolded.includes(m.id)}
                onToggle={() => setUnfolded(u => (u.includes(m.id) ? u.filter(x => x !== m.id) : [...u, m.id]))}
                onDownload={file => showToast({body: \`Saved \${file.name} to Downloads\`, uniqueID: 'inbox-file'})}
              />
            );
          })}
        </div>
      </div>
      <footer {...stylex.props(s.replyDock)}>
        <ReplyDock key={open.id} thread={open} isOpen={isReplying} onOpenChange={setIsReplying} onSend={send} />
      </footer>
    </section>
  ) : (
    <div {...stylex.props(s.reader)}>
      <div {...stylex.props(s.empty)}>
        <EmptyState icon={<LarchMark />} title="No conversation open" description="Pick one from the list." />
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        padding={0}
        start={
          isPhone ? undefined : (
            <>
              {!isNarrow && (
                <LayoutPanel width={208} padding={0} hasDivider>
                  {rail}
                </LayoutPanel>
              )}
              <LayoutPanel width={isNarrow ? 340 : 392} padding={0} hasDivider isScrollable={false}>
                {list}
              </LayoutPanel>
            </>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            {isPhone && !(isReading && open) ? list : reader}
          </LayoutContent>
        }
      />
      <Drawer isOpen={isRailOpen && isNarrow} onOpenChange={setIsRailOpen} side="start" width={264} padding={0} label="Folders">
        {rail}
      </Drawer>
    </div>
  );
}
`;export{e as default};