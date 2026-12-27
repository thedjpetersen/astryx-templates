var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file table-split-pane.tsx
 * @input Deterministic fixtures only (support tickets with full threads; the
 *   queue clock is fixed at 9:10 AM on Jul 2)
 * @output Mail-client split pane: a resizable ticket queue ordered by reply
 *   deadline, the open conversation with a pinned composer, and a customer rail
 * @position Page template; emitted by \`astryx template table-split-pane\`
 *
 * Frame: ticket queue 372, resizable 300-480 (start) | conversation (fill) |
 * customer rail 288 (end). There is no page header: each pane owns a 52px bar,
 * and the bars line up. Panes scroll independently.
 *
 * State contract: status, assignee, and priority live on the ticket, so an
 * edit in the conversation changes the queue row, the tab counts, and which
 * tab the ticket sits in. Every edit adds a line to the thread. Drafts are kept
 * per ticket. Sending a reply clears the deadline; a note does not.
 *
 * Keyboard: J/K move through the queue, R replies, N writes a note, E solves
 * or reopens, Cmd/Ctrl+Enter sends.
 *
 * Responsive contract:
 * - > 1240px: three panes.
 * - 761-1240px: the customer rail drops; company and plan stay in the header.
 * - <= 760px: one pane at a time, queue first, with a back button.
 *
 * Container policy: rows and rules; only notes and attachments get a fill.
 * Fixture policy: fixed data, no clocks, no network assets.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {ResizeHandle, useResizable} from '@astryxdesign/core/Resizable';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowLeftIcon,
  CheckIcon,
  FileTextIcon,
  InboxIcon,
  LockIcon,
  MessageSquareTextIcon,
  RotateCcwIcon,
  SearchIcon,
} from 'lucide-react';

// ============= DATA =============

type Status = 'open' | 'pending' | 'solved';
type Priority = 'Urgent' | 'High' | 'Normal';

interface Entry {
  id: string;
  kind: 'customer' | 'agent' | 'note' | 'event';
  author: string;
  at: string;
  body: string;
  file?: {name: string; lines: string[]};
}

interface Customer {
  company: string;
  email: string;
  plan: string;
  spend: string;
  seats: string;
  since: string;
  /** Failed requests per day for the last 14 days. */
  failures: number[];
}

interface Ticket {
  id: string;
  subject: string;
  requester: string;
  customer: Customer;
  status: Status;
  priority: Priority;
  assignee: string;
  updated: string;
  /** Minutes until the next reply is due; negative is late. */
  dueIn: number | null;
  isUnread: boolean;
  thread: Entry[];
}

const ME = 'Maya Chen';
const UNASSIGNED = 'Unassigned';
const AGENTS = [ME, 'Tomas Verde', 'Rosa Delgado', UNASSIGNED];
const PRIORITIES: Priority[] = ['Urgent', 'High', 'Normal'];
const NOW = '9:10 AM';
const STATUS_LABEL: Record<Status, string> = {
  open: 'Open',
  pending: 'Pending',
  solved: 'Solved',
};

const SEED: Ticket[] = [
  {
    id: '4821',
    subject: 'Webhook signatures fail after key rotation',
    requester: 'Dana Whitfield',
    customer: {
      company: 'Northwind Retail',
      email: 'dana@northwind.example',
      plan: 'Enterprise',
      spend: '$8,400 / month',
      seats: '64 of 80',
      since: 'March 2023',
      failures: [3, 2, 4, 3, 2, 5, 3, 2, 3, 4, 2, 3, 61, 88],
    },
    status: 'open',
    priority: 'Urgent',
    assignee: ME,
    updated: '9:04 AM',
    dueIn: 14,
    isUnread: true,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Dana Whitfield',
        at: 'Yesterday, 2:22 PM',
        body: 'We rotated our signing secret this morning, and every webhook since then fails verification. Order sync to our warehouse is down, so nothing is shipping.',
        file: {
          name: 'webhook-delivery.log',
          lines: [
            'POST /hooks/orders  401  SIGNATURE_MISMATCH',
            'key_id   whsec_7f2a (retired 06:14 UTC)',
            'expected whsec_c91e',
          ],
        },
      },
      {
        id: 'b',
        kind: 'agent',
        author: ME,
        at: 'Yesterday, 2:41 PM',
        body: 'Sorry about this, Dana. A rotated secret should reach every region within ten minutes, and yours is well past that. Did you delete the old secret, or keep both during the overlap window?',
      },
      {
        id: 'c',
        kind: 'event',
        author: ME,
        at: 'Yesterday, 2:42 PM',
        body: 'set priority to Urgent',
      },
      {
        id: 'd',
        kind: 'note',
        author: 'Tomas Verde',
        at: '8:05 AM',
        body: 'The propagation job for their region stalled at 14:30 UTC. Infra is replaying it now. Keep this thread open until the replay finishes.',
      },
      {
        id: 'e',
        kind: 'customer',
        author: 'Dana Whitfield',
        at: '9:04 AM',
        body: 'We kept both secrets. Deliveries are still failing for us. Can you tell me when this will be fixed? I have a warehouse team standing by.',
      },
    ],
  },
  {
    id: '4815',
    subject: 'SSO login loops back to sign-in',
    requester: 'Priya Nair',
    customer: {
      company: 'Helix Biotech',
      email: 'priya@helix.example',
      plan: 'Enterprise',
      spend: '$12,100 / month',
      seats: '212 of 250',
      since: 'January 2022',
      failures: [1, 0, 2, 1, 1, 0, 1, 2, 1, 0, 1, 24, 41, 38],
    },
    status: 'open',
    priority: 'High',
    assignee: UNASSIGNED,
    updated: '8:31 AM',
    dueIn: -21,
    isUnread: true,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Priya Nair',
        at: 'Yesterday, 6:12 PM',
        body: 'Anyone signing in through Okta gets sent back to the sign-in page with no error. Password logins still work.',
      },
      {
        id: 'b',
        kind: 'customer',
        author: 'Priya Nair',
        at: '8:31 AM',
        body: 'About 200 people are locked out this morning. Is there a workaround while you look into it?',
      },
    ],
  },
  {
    id: '4818',
    subject: 'CSV export stops at 10,000 rows',
    requester: 'Luis Barrera',
    customer: {
      company: 'Cascade Outfitters',
      email: 'luis@cascade.example',
      plan: 'Growth',
      spend: '$1,150 / month',
      seats: '18 of 25',
      since: 'August 2024',
      failures: [0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 0, 0, 3, 1],
    },
    status: 'open',
    priority: 'High',
    assignee: 'Tomas Verde',
    updated: '7:48 AM',
    dueIn: 96,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Luis Barrera',
        at: 'Yesterday, 9:48 AM',
        body: 'Our monthly export stops at exactly 10,000 rows, but the dashboard shows 14,286 orders for June. Finance closes the books on Friday.',
      },
      {
        id: 'b',
        kind: 'agent',
        author: 'Tomas Verde',
        at: 'Yesterday, 4:30 PM',
        body: 'Confirmed. The quick export has a 10,000-row limit. I started a full export that will arrive by email with all 14,286 rows.',
      },
      {
        id: 'c',
        kind: 'customer',
        author: 'Luis Barrera',
        at: '7:48 AM',
        body: 'Got the file, thank you. Can this run on a schedule so I do not have to ask every month?',
      },
    ],
  },
  {
    id: '4823',
    subject: 'Can we move our renewal date to October?',
    requester: 'Imani Brooks',
    customer: {
      company: 'Fable & Thread',
      email: 'imani@fable.example',
      plan: 'Growth',
      spend: '$940 / month',
      seats: '11 of 15',
      since: 'August 2025',
      failures: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
    },
    status: 'open',
    priority: 'Normal',
    assignee: 'Rosa Delgado',
    updated: '8:52 AM',
    dueIn: 225,
    isUnread: true,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Imani Brooks',
        at: '8:52 AM',
        body: 'Our plan renews on August 14, but our fiscal year starts in October. Could we line the two up and pay the difference pro rata?',
      },
    ],
  },
  {
    id: '4820',
    subject: 'Refund shows as sent but never arrived',
    requester: 'Marcus Tan',
    customer: {
      company: 'Quill & Co.',
      email: 'marcus@quill.example',
      plan: 'Growth',
      spend: '$610 / month',
      seats: '8 of 10',
      since: 'June 2024',
      failures: [0, 1, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 1, 0],
    },
    status: 'open',
    priority: 'High',
    assignee: ME,
    updated: '8:20 AM',
    dueIn: 47,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Marcus Tan',
        at: 'Yesterday, 11:16 AM',
        body: 'A refund of $212.40 has said Sent since June 24, but our customer has not received it. Their bank has no record of it.',
      },
      {
        id: 'b',
        kind: 'agent',
        author: ME,
        at: 'Yesterday, 1:05 PM',
        body: 'I asked our banking partner to trace it. Could you send me the refund ID?',
      },
      {
        id: 'c',
        kind: 'customer',
        author: 'Marcus Tan',
        at: '8:20 AM',
        body: 'Sure, it is re_5521. The customer is asking for an update today.',
      },
    ],
  },
  {
    id: '4822',
    subject: 'Two people need access to the audit log',
    requester: 'Grace Obi',
    customer: {
      company: 'Halcyon Health',
      email: 'grace@halcyon.example',
      plan: 'Enterprise',
      spend: '$6,900 / month',
      seats: '140 of 150',
      since: 'October 2022',
      failures: [1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0],
    },
    status: 'open',
    priority: 'Normal',
    assignee: ME,
    updated: '8:44 AM',
    dueIn: 168,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Grace Obi',
        at: '8:44 AM',
        body: 'Our compliance team needs to read the audit log for a review next week. Can you add two people without making them admins?',
      },
    ],
  },
  {
    id: '4824',
    subject: 'Orders import twice after a retry',
    requester: 'Jonas Berg',
    customer: {
      company: 'Stackpine',
      email: 'jonas@stackpine.example',
      plan: 'Growth',
      spend: '$1,480 / month',
      seats: '19 of 20',
      since: 'March 2025',
      failures: [4, 3, 5, 4, 2, 3, 4, 5, 3, 4, 3, 4, 19, 27],
    },
    status: 'open',
    priority: 'High',
    assignee: 'Rosa Delgado',
    updated: '8:58 AM',
    dueIn: 191,
    isUnread: true,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Jonas Berg',
        at: '8:58 AM',
        body: 'When our importer times out and retries, the order is created twice. We send the same idempotency key both times. This started on Tuesday.',
      },
    ],
  },
  {
    id: '4825',
    subject: 'Which IP ranges should we allow?',
    requester: 'Elliot Marsh',
    customer: {
      company: 'Northwind Freight',
      email: 'elliot@freight.example',
      plan: 'Starter',
      spend: '$49 / month',
      seats: '4 of 5',
      since: 'June 2026',
      failures: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 0, 1],
    },
    status: 'open',
    priority: 'Normal',
    assignee: UNASSIGNED,
    updated: '9:01 AM',
    dueIn: 232,
    isUnread: true,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Elliot Marsh',
        at: '9:01 AM',
        body: 'Our firewall blocks your webhooks. Is there a fixed list of addresses we can allow?',
      },
    ],
  },
  {
    id: '4816',
    subject: 'Tax column missing from the June report',
    requester: 'Callie Brooks',
    customer: {
      company: 'Fernhill Studio',
      email: 'callie@fernhill.example',
      plan: 'Growth',
      spend: '$720 / month',
      seats: '7 of 10',
      since: 'July 2025',
      failures: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    },
    status: 'open',
    priority: 'Normal',
    assignee: 'Tomas Verde',
    updated: '7:30 AM',
    dueIn: 128,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Callie Brooks',
        at: 'Yesterday, 3:12 PM',
        body: 'The June report has no tax column. May had one, and I did not change any settings.',
      },
      {
        id: 'b',
        kind: 'agent',
        author: 'Tomas Verde',
        at: 'Yesterday, 4:50 PM',
        body: 'I can see the same thing here. I will find out what changed in the report template.',
      },
      {
        id: 'c',
        kind: 'customer',
        author: 'Callie Brooks',
        at: '7:30 AM',
        body: 'Thanks. I need it by the end of the day if you can.',
      },
    ],
  },
  {
    id: '4809',
    subject: 'Sandbox rate limit is lower than the docs say',
    requester: 'Jordan Blake',
    customer: {
      company: 'Fernwood Software',
      email: 'jordan@fernwood.example',
      plan: 'Starter',
      spend: '$49 / month',
      seats: '3 of 5',
      since: 'May 2026',
      failures: [8, 12, 9, 14, 11, 7, 15, 12, 10, 13, 9, 11, 6, 4],
    },
    status: 'pending',
    priority: 'Normal',
    assignee: ME,
    updated: 'Jun 30',
    dueIn: null,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Jordan Blake',
        at: 'Jun 29, 9:35 PM',
        body: 'The docs say sandbox allows 120 requests a minute, but we start getting 429 responses at around 60.',
      },
      {
        id: 'b',
        kind: 'agent',
        author: ME,
        at: 'Jun 30, 10:02 AM',
        body: 'Starter sandbox keys are limited to 60 a minute. The page you found lists the Growth limit, and I have asked the docs team to fix it. Which limit do you need?',
      },
    ],
  },
  {
    id: '4806',
    subject: 'Invoice PDF shows our old billing address',
    requester: 'Amelie Fournier',
    customer: {
      company: 'Atelier Lumen',
      email: 'amelie@lumen.example',
      plan: 'Growth',
      spend: '$780 / month',
      seats: '9 of 10',
      since: 'November 2024',
      failures: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    },
    status: 'pending',
    priority: 'Normal',
    assignee: 'Tomas Verde',
    updated: 'Jun 29',
    dueIn: null,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Amelie Fournier',
        at: 'Jun 29, 1:20 PM',
        body: 'We changed our billing address three weeks ago, but the June invoice still shows the old one. Our accounts team rejects invoices that do not match.',
      },
      {
        id: 'b',
        kind: 'agent',
        author: 'Tomas Verde',
        at: 'Jun 29, 3:44 PM',
        body: 'June was issued on the 1st, before the change. I can reissue it. Is the address on file now the final one?',
      },
    ],
  },
  {
    id: '4797',
    subject: 'Dashboard charts are blank in Safari 18',
    requester: 'Keiko Tanaka',
    customer: {
      company: 'Harbor Analytics',
      email: 'keiko@harbor.example',
      plan: 'Growth',
      spend: '$1,320 / month',
      seats: '22 of 25',
      since: 'February 2024',
      failures: [2, 1, 2, 3, 1, 2, 2, 1, 14, 3, 2, 1, 2, 1],
    },
    status: 'solved',
    priority: 'High',
    assignee: 'Rosa Delgado',
    updated: 'Jun 27',
    dueIn: null,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Keiko Tanaka',
        at: 'Jun 27, 8:40 AM',
        body: 'Every chart is an empty white box in Safari 18. Chrome is fine.',
      },
      {
        id: 'b',
        kind: 'agent',
        author: 'Rosa Delgado',
        at: 'Jun 27, 5:15 PM',
        body: 'A fix went out at 4:50 PM. Please reload the page and tell me if any chart is still blank.',
      },
      {
        id: 'c',
        kind: 'event',
        author: 'Rosa Delgado',
        at: 'Jun 27, 5:16 PM',
        body: 'marked this solved',
      },
    ],
  },
  {
    id: '4801',
    subject: 'Add two seats without changing plan',
    requester: 'Owen Gallagher',
    customer: {
      company: 'Brightside Media',
      email: 'owen@brightside.example',
      plan: 'Starter',
      spend: '$73 / month',
      seats: '7 of 7',
      since: 'April 2025',
      failures: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    status: 'solved',
    priority: 'Normal',
    assignee: 'Rosa Delgado',
    updated: 'Jun 28',
    dueIn: null,
    isUnread: false,
    thread: [
      {
        id: 'a',
        kind: 'customer',
        author: 'Owen Gallagher',
        at: 'Jun 28, 11:05 AM',
        body: 'We need two more seats for contractors this quarter. Do we have to move to Growth?',
      },
      {
        id: 'b',
        kind: 'agent',
        author: 'Rosa Delgado',
        at: 'Jun 28, 11:52 AM',
        body: 'No. Starter supports extra seats at $12 each a month. I added two today, and the invite links are in Settings, Team.',
      },
    ],
  },
];

const MACROS = [
  {
    label: 'Fix in progress',
    text: 'we found the cause and a fix is rolling out now. I will write again within the hour to confirm it is working for you.',
  },
  {
    label: 'Ask for request IDs',
    text: 'could you send two or three request IDs from the last hour? They let us trace exactly where this fails.',
  },
  {
    label: 'Confirm it is solved',
    text: 'this should be working now. Could you check on your side and tell me if anything is still off?',
  },
];

const firstName = (name: string) => name.split(' ')[0];

function dueLabel(minutes: number) {
  const size = Math.abs(minutes);
  const text = size < 60 ? \`\${size}m\` : \`\${Math.round(size / 60)}h\`;
  return minutes < 0 ? \`\${text} late\` : text;
}

// ============= STYLES =============

const PHONE = '@media (max-width: 760px)';
const HOVER = '@media (hover: hover)';
const STILL = '@media (prefers-reduced-motion: reduce)';

// Product hues live in inline custom properties on the root: the StyleX CSS
// pass rewrites a light-dark() literal into a fallback that ignores the
// page's own color-scheme, while an inline var keeps the native function.
const HUES = {
  '--tsp-brand': 'light-dark(#0B7568, #3FCFB8)',
  '--tsp-brand-soft': 'light-dark(#E3F3F0, #18332F)',
  '--tsp-note': 'light-dark(#FFF6DC, #332B16)',
  '--tsp-note-line': 'light-dark(#EFDDA6, #55481F)',
  '--tsp-queue': 'light-dark(#FAFBFC, #1A1A1D)',
} as CSSProperties;
const BRAND = 'var(--tsp-brand)';
const SOFT = 'var(--tsp-brand-soft)';

const enter = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(6px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  root: {
    position: 'relative',
    overflow: 'hidden',
    height: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '14px',
    lineHeight: '20px',
  },
  column: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  spacer: {flexGrow: 1},
  clip: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  subtle: {
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  small: {
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  paneBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexShrink: 0,
    height: '52px',
    paddingInline: '16px',
  },

  // Queue
  queue: {backgroundColor: 'var(--tsp-queue)'},
  mark: {width: '26px', height: '26px', flexShrink: 0, color: BRAND},
  title: {fontSize: '17px', lineHeight: '24px', letterSpacing: '-0.01em'},
  filters: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    flexShrink: 0,
    paddingInline: '12px',
    paddingBlockEnd: '12px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  ticket: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: '12px',
    width: '100%',
    paddingBlock: '12px',
    paddingInline: '16px',
    borderWidth: 0,
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    font: 'inherit',
    textAlign: 'start',
    color: 'inherit',
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
    outlineWidth: '2px',
    outlineOffset: '-2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  ticketOn: {backgroundColor: {default: SOFT, ':hover': SOFT}},
  line: {display: 'flex', alignItems: 'center', gap: '8px'},
  who: {fontSize: '13px', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  subject: {fontSize: '14px', lineHeight: '20px', fontWeight: 500},
  unread: {fontWeight: 700},
  unreadDot: {
    position: 'absolute',
    insetInlineStart: '5px',
    top: '24px',
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: BRAND,
  },
  snippet: {
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  due: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    flexShrink: 0,
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  dueSoon: {color: 'var(--color-text-warning)'},
  dueLate: {color: 'var(--color-text-error)'},
  dueRing: {width: '14px', height: '14px', flexShrink: 0},
  queueFoot: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: '6px',
    flexShrink: 0,
    height: '40px',
    paddingInline: '16px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  empty: {paddingBlock: '56px', paddingInline: '16px'},

  // Conversation
  threadBar: {
    paddingInline: {default: '24px', [PHONE]: '8px 12px'},
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  ticketId: {
    fontFamily: 'var(--font-family-code)',
    fontSize: '12px',
    color: 'var(--color-text-secondary)',
  },
  state: {
    display: 'inline-flex',
    alignItems: 'center',
    height: '22px',
    paddingInline: '8px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 500,
  },
  open: {color: BRAND, backgroundColor: SOFT},
  pending: {
    color: 'var(--color-text-warning)',
    backgroundColor: 'var(--color-warning-muted)',
  },
  solved: {
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  measure: {
    width: '100%',
    maxWidth: '808px',
    marginInline: 'auto',
    paddingInline: {default: '24px', [PHONE]: '16px'},
  },
  intro: {paddingBlockStart: {default: '24px', [PHONE]: '16px'}},
  subjectTitle: {
    fontSize: {default: '22px', [PHONE]: '19px'},
    lineHeight: {default: '28px', [PHONE]: '25px'},
    letterSpacing: '-0.015em',
    textWrap: 'balance',
  },
  props: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px',
    marginBlockStart: '12px',
  },
  thread: {
    margin: 0,
    padding: 0,
    paddingBlock: '20px 28px',
    listStyleType: 'none',
  },
  entry: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: '12px',
    paddingBlockEnd: '24px',
  },
  entryNew: {
    animationName: {default: enter, [STILL]: 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
  // The rail that ties one conversation together, broken around each avatar.
  rail: {
    position: 'absolute',
    insetInlineStart: '15.5px',
    top: '38px',
    bottom: '6px',
    width: '1px',
    backgroundColor: 'var(--color-border)',
  },
  railShort: {top: '22px', bottom: '4px'},
  entryHead: {display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap'},
  author: {fontSize: '14px', lineHeight: '20px', fontWeight: 600},
  role: {fontSize: '12px', lineHeight: '16px', color: BRAND, fontWeight: 500},
  prose: {
    margin: 0,
    marginBlockStart: '4px',
    maxWidth: '64ch',
    fontSize: '14px',
    lineHeight: '22px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    textWrap: 'pretty',
  },
  noteBox: {
    paddingBlock: '10px 12px',
    paddingInline: '14px',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--tsp-note)',
    boxShadow: 'inset 0 0 0 1px var(--tsp-note-line)',
  },
  noteTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-warning)',
  },
  event: {paddingBlockEnd: '20px', alignItems: 'center'},
  eventTime: {marginInlineStart: '8px'},
  eventDot: {
    width: '9px',
    height: '9px',
    marginInlineStart: '11.5px',
    borderRadius: '50%',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  file: {
    maxWidth: '520px',
    marginBlockStart: '12px',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  fileHead: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '34px',
    paddingInline: '12px',
    fontSize: '12px',
    fontWeight: 500,
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  fileBody: {
    margin: 0,
    paddingBlock: '10px',
    paddingInline: '12px',
    overflowX: 'auto',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: '12px', [PHONE]: '10.5px'},
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  fileError: {color: 'var(--color-text-error)'},

  composerWrap: {flexShrink: 0, paddingBlockEnd: {default: '20px', [PHONE]: '12px'}},
  composer: {
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border-emphasized), var(--shadow-low)',
      ':focus-within': 'inset 0 0 0 1.5px var(--tsp-brand), var(--shadow-low)',
    },
    paddingBlock: '10px',
    paddingInline: '12px',
  },
  composerNote: {backgroundColor: 'var(--tsp-note)'},
  composerTop: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBlockEnd: '6px',
  },
  composerBottom: {display: 'flex', alignItems: 'center', gap: '8px'},

  // Customer rail
  railBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '28px',
    paddingBlock: '20px',
    paddingInline: '20px',
  },
  railBar: {
    paddingInline: '20px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  h3: {fontSize: '13px', lineHeight: '20px', fontWeight: 600},
  person: {display: 'flex', alignItems: 'center', gap: '12px'},
  facts: {
    display: 'grid',
    gridTemplateColumns: '76px minmax(0, 1fr)',
    margin: 0,
    fontSize: '13px',
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  dt: {paddingBlock: '4px', color: 'var(--color-text-secondary)'},
  dd: {margin: 0, paddingBlock: '4px'},
  bars: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '3px',
    height: '56px',
    marginBlock: '10px 6px',
  },
  dayBar: {
    flexGrow: 1,
    minHeight: '2px',
    borderRadius: '2px',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  dayBarHot: {backgroundColor: 'var(--color-error)'},
  axis: {display: 'flex', justifyContent: 'space-between'},
  linkRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    width: 'calc(100% + 16px)',
    height: '36px',
    marginInline: '-8px',
    paddingInline: '8px',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    font: 'inherit',
    fontSize: '13px',
    textAlign: 'start',
    color: 'inherit',
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
    outlineWidth: '2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

// ============= PIECES =============

/** Support mark: two overlapping speech tails. */
function DeskMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <path
        d="M10.5 2.5h8A5.5 5.5 0 0 1 24 8v4.5a5.5 5.5 0 0 1-3 4.9V21l-3.4-3h-7.1A5.5 5.5 0 0 1 5 12.5V8a5.5 5.5 0 0 1 5.5-5.5z"
        fill="currentColor"
        opacity="0.35"
      />
      <path
        d="M7.5 8h8a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H9.2L5 22.8v-4.4a5.5 5.5 0 0 1-3-4.9A5.5 5.5 0 0 1 7.5 8z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Reply deadline as a ring that empties over a four-hour target. */
function DueBadge({minutes}: {minutes: number}) {
  const left = Math.max(0, Math.min(1, minutes / 240));
  const isLate = minutes < 0;
  return (
    <span
      title={isLate ? 'Reply is overdue' : 'Time left to reply'}
      {...stylex.props(s.due, minutes <= 30 && s.dueSoon, isLate && s.dueLate)}>
      <svg viewBox="0 0 14 14" aria-hidden="true" {...stylex.props(s.dueRing)}>
        <circle
          cx="7"
          cy="7"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          opacity={isLate ? 1 : 0.25}
        />
        {!isLate && (
          <circle
            cx="7"
            cy="7"
            r="5.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            pathLength="1"
            strokeDasharray={\`\${Math.max(0.06, left)} 1\`}
            transform="rotate(-90 7 7)"
          />
        )}
      </svg>
      {dueLabel(minutes)}
    </span>
  );
}

function QueueRow({
  ticket,
  isOn,
  onSelect,
  rowRef,
}: {
  ticket: Ticket;
  isOn: boolean;
  onSelect: () => void;
  rowRef: (node: HTMLButtonElement | null) => void;
}) {
  const last = ticket.thread.filter(e => e.kind === 'customer' || e.kind === 'agent').at(-1);
  return (
    <li>
      <button
        ref={rowRef}
        type="button"
        aria-current={isOn ? 'true' : undefined}
        onClick={onSelect}
        {...stylex.props(s.ticket, isOn && s.ticketOn)}>
        {ticket.isUnread && <span {...stylex.props(s.unreadDot)} />}
        <Avatar name={ticket.requester} size={24} alt="" />
        <span {...stylex.props(s.clip)}>
          <span {...stylex.props(s.line)}>
            <span {...stylex.props(s.who, s.clip)}>
              {ticket.requester}, {ticket.customer.company}
            </span>
            <span {...stylex.props(s.spacer)} />
            {ticket.dueIn != null && ticket.status === 'open' ? (
              <DueBadge minutes={ticket.dueIn} />
            ) : (
              <span {...stylex.props(s.small)}>{ticket.updated}</span>
            )}
          </span>
          <span {...stylex.props(s.line)}>
            <span {...stylex.props(s.subject, s.clip, ticket.isUnread && s.unread)}>
              {ticket.subject}
            </span>
          </span>
          <span {...stylex.props(s.line)}>
            <span {...stylex.props(s.snippet, s.clip)}>
              {last?.kind === 'agent' ? \`\${firstName(last.author)}: \` : ''}
              {last?.body}
            </span>
          </span>
        </span>
      </button>
    </li>
  );
}

function ThreadEntry({
  entry,
  isLast,
  isNew,
}: {
  entry: Entry;
  isLast: boolean;
  isNew: boolean;
}) {
  if (entry.kind === 'event') {
    return (
      <li {...stylex.props(s.entry, s.event, isNew && s.entryNew)}>
        {!isLast && <span {...stylex.props(s.rail, s.railShort)} />}
        <span {...stylex.props(s.eventDot)} />
        <span {...stylex.props(s.subtle)}>
          {entry.author} {entry.body}
          <span {...stylex.props(s.small, s.eventTime)}>{entry.at}</span>
        </span>
      </li>
    );
  }
  const isNote = entry.kind === 'note';
  const content = (
    <>
      <div {...stylex.props(s.entryHead)}>
        <span {...stylex.props(s.author)}>{entry.author}</span>
        {entry.kind === 'agent' && <span {...stylex.props(s.role)}>Support</span>}
        {isNote && (
          <span {...stylex.props(s.noteTag)}>
            <Icon icon={LockIcon} size="xsm" color="inherit" />
            Internal
          </span>
        )}
        <span {...stylex.props(s.small)}>{entry.at}</span>
      </div>
      <p {...stylex.props(s.prose)}>{entry.body}</p>
      {entry.file && (
        <figure {...stylex.props(s.file)} style={{marginInline: 0, marginBlockEnd: 0}}>
          <figcaption {...stylex.props(s.fileHead)}>
            <Icon icon={FileTextIcon} size="sm" color="secondary" />
            {entry.file.name}
          </figcaption>
          <pre {...stylex.props(s.fileBody)}>
            {entry.file.lines.map((line, i) => (
              <span key={line} {...stylex.props(i === 0 && s.fileError)}>
                {line}
                {'\\n'}
              </span>
            ))}
          </pre>
        </figure>
      )}
    </>
  );
  return (
    <li {...stylex.props(s.entry, isNew && s.entryNew)}>
      {!isLast && <span {...stylex.props(s.rail)} />}
      <Avatar name={entry.author} size={32} alt="" />
      {isNote ? <div {...stylex.props(s.noteBox)}>{content}</div> : <div>{content}</div>}
    </li>
  );
}

type Mode = 'reply' | 'note';

function Composer({
  ticket,
  mode,
  draft,
  isPhone,
  inputRef,
  onMode,
  onDraft,
  onSend,
}: {
  ticket: Ticket;
  mode: Mode;
  draft: string;
  isPhone: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onMode: (mode: Mode) => void;
  onDraft: (text: string) => void;
  onSend: (isSolving: boolean) => void;
}) {
  const isNote = mode === 'note';
  const isEmpty = draft.trim() === '';
  return (
    <div {...stylex.props(s.composerWrap, s.measure)}>
      <div {...stylex.props(s.composer, isNote && s.composerNote)}>
        <div {...stylex.props(s.composerTop)}>
          <SegmentedControl
            label="Message type"
            size="sm"
            value={mode}
            onChange={value => onMode(value as Mode)}>
            <SegmentedControlItem value="reply" label="Reply" />
            <SegmentedControlItem value="note" label="Note" />
          </SegmentedControl>
          <span {...stylex.props(s.subtle, s.clip)}>
            {isNote ? 'Only your team sees this' : \`To \${ticket.customer.email}\`}
          </span>
        </div>
        <TextArea
          ref={inputRef}
          label={isNote ? 'Internal note' : 'Reply'}
          isLabelHidden
          width="100%"
          rows={isPhone ? 2 : 3}
          placeholder={
            isNote ? 'Add context for your team' : \`Reply to \${firstName(ticket.requester)}\`
          }
          value={draft}
          onChange={onDraft}
          controlStyle={{
            border: 'none',
            boxShadow: 'none',
            outline: 'none',
            background: 'transparent',
            paddingInline: 0,
          }}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              onSend(false);
            }
          }}
        />
        <div {...stylex.props(s.composerBottom)}>
          {!isNote && (
            <DropdownMenu
              button={{
                label: 'Saved replies',
                size: 'sm',
                variant: 'ghost',
                isIconOnly: isPhone,
                icon: <Icon icon={MessageSquareTextIcon} size="sm" />,
              }}
              hasChevron={!isPhone}
              placement="above"
              menuWidth={220}
              items={MACROS.map(macro => ({
                id: macro.label,
                label: macro.label,
                onClick: () =>
                  onDraft(
                    \`\${draft.trim() ? \`\${draft.trim()}\\n\\n\` : ''}Hi \${firstName(ticket.requester)}, \${macro.text}\`,
                  ),
              }))}
            />
          )}
          <span {...stylex.props(s.spacer)} />
          {!isNote && ticket.status !== 'solved' && (
            <Button
              label="Send and solve"
              size="sm"
              variant="secondary"
              isDisabled={isEmpty}
              onClick={() => onSend(true)}
            />
          )}
          <Button
            label={isNote ? 'Add note' : 'Send'}
            size="sm"
            variant="primary"
            isDisabled={isEmpty}
            onClick={() => onSend(false)}
          />
        </div>
      </div>
    </div>
  );
}

function CustomerRail({
  ticket,
  others,
  onSelect,
}: {
  ticket: Ticket;
  others: Ticket[];
  onSelect: (id: string) => void;
}) {
  const {customer} = ticket;
  const max = Math.max(...customer.failures, 10);
  const today = customer.failures[customer.failures.length - 1];
  const typical = [...customer.failures].sort((a, b) => a - b)[7];
  const isSpiking = today > typical * 4 && today > 10;
  const facts: Array<[string, ReactNode]> = [
    ['Plan', customer.plan],
    ['Spend', customer.spend],
    ['Seats', customer.seats],
    ['Since', customer.since],
  ];
  return (
    <div {...stylex.props(s.column)}>
      <div {...stylex.props(s.paneBar, s.railBar)}>
        <Heading level={2} xstyle={s.h3}>
          Customer
        </Heading>
      </div>
      <div {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.railBody)}>
          <div {...stylex.props(s.person)}>
            <Avatar name={ticket.requester} size={40} alt="" />
            <div {...stylex.props(s.clip)}>
              <div {...stylex.props(s.author, s.clip)}>{ticket.requester}</div>
              <div {...stylex.props(s.subtle, s.clip)}>{customer.company}</div>
            </div>
          </div>
          <dl {...stylex.props(s.facts)}>
            {facts.map(([label, value]) => (
              <div key={label} style={{display: 'contents'}}>
                <dt {...stylex.props(s.dt)}>{label}</dt>
                <dd {...stylex.props(s.dd)}>{value}</dd>
              </div>
            ))}
          </dl>
          <section>
            <Heading level={3} xstyle={s.h3}>
              Failed requests
            </Heading>
            <div {...stylex.props(s.subtle)}>
              {today} today, usually {typical}
            </div>
            <div
              role="img"
              aria-label={\`Failed requests over 14 days, \${today} today\`}
              {...stylex.props(s.bars)}>
              {customer.failures.map((value, i) => (
                <span
                  key={i}
                  {...stylex.props(
                    s.dayBar,
                    isSpiking && value > typical * 4 && value > 10 && s.dayBarHot,
                  )}
                  style={{height: \`\${(value / max) * 100}%\`}}
                />
              ))}
            </div>
            <div aria-hidden="true" {...stylex.props(s.axis, s.small)}>
              <span>Jun 19</span>
              <span>Today</span>
            </div>
          </section>
          <section>
            <Heading level={3} xstyle={s.h3}>
              Also waiting on {firstName(ticket.assignee)}
            </Heading>
            {others.length === 0 ? (
              <div {...stylex.props(s.subtle)}>Nothing else open.</div>
            ) : (
              others.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  {...stylex.props(s.linkRow)}>
                  <span {...stylex.props(s.clip, s.spacer)}>{item.subject}</span>
                  {item.dueIn != null && <DueBadge minutes={item.dueIn} />}
                </button>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function TableSplitPaneTemplate() {
  const [tickets, setTickets] = useState(() =>
    SEED.map(t => (t.id === SEED[0].id ? {...t, isUnread: false} : t)),
  );
  const [selectedId, setSelectedId] = useState(SEED[0].id);
  const [tab, setTab] = useState<Status>('open');
  const [query, setQuery] = useState('');
  const [isReading, setIsReading] = useState(false);
  const [mode, setMode] = useState<Mode>('reply');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newEntryId, setNewEntryId] = useState<string | null>(null);

  const isPhone = useMediaQuery('(max-width: 760px)');
  const hasRail = useMediaQuery('(min-width: 1241px)', true);
  const queuePane = useResizable({defaultSize: 372, minSize: 300, maxSize: 480});

  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const counts = useMemo(() => {
    const result: Record<Status, number> = {open: 0, pending: 0, solved: 0};
    for (const t of tickets) result[t.status] += 1;
    return result;
  }, [tickets]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tickets
      .filter(
        t =>
          t.status === tab &&
          \`\${t.id} \${t.subject} \${t.requester} \${t.customer.company}\`
            .toLowerCase()
            .includes(needle),
      )
      .sort((a, b) => (a.dueIn ?? 1e6) - (b.dueIn ?? 1e6));
  }, [query, tab, tickets]);

  const ticket = tickets.find(t => t.id === selectedId) ?? tickets[0];
  const draftKey = \`\${ticket.id}-\${mode}\`;
  const draft = drafts[draftKey] ?? '';

  const select = (id: string) => {
    setSelectedId(id);
    setIsReading(true);
    setMode('reply');
    setNewEntryId(null);
    setTickets(prev => prev.map(t => (t.id === id ? {...t, isUnread: false} : t)));
    threadRef.current?.scrollTo({top: 0});
  };

  /** Applies a change and logs it, so the thread explains the ticket's state. */
  const change = (patch: Partial<Ticket>, entries: Array<Omit<Entry, 'id' | 'at' | 'author'>>) => {
    const stamped = entries.map((entry, i) => ({
      ...entry,
      id: \`\${ticket.thread.length + i}-new\`,
      author: ME,
      at: NOW,
    }));
    setTickets(prev =>
      prev.map(t =>
        t.id === ticket.id
          ? {...t, ...patch, updated: NOW, thread: [...t.thread, ...stamped]}
          : t,
      ),
    );
    setNewEntryId(stamped[0]?.id ?? null);
    requestAnimationFrame(() =>
      threadRef.current?.scrollTo({top: threadRef.current.scrollHeight, behavior: 'smooth'}),
    );
  };

  const toggleSolved = () =>
    ticket.status === 'solved'
      ? change({status: 'open', dueIn: 240}, [{kind: 'event', body: 'reopened this'}])
      : change({status: 'solved', dueIn: null}, [{kind: 'event', body: 'marked this solved'}]);

  const send = (isSolving: boolean) => {
    const body = draft.trim();
    if (!body) return;
    setDrafts(prev => ({...prev, [draftKey]: ''}));
    if (mode === 'note') {
      change({}, [{kind: 'note', body}]);
      return;
    }
    change(
      {
        status: isSolving ? 'solved' : 'pending',
        dueIn: null,
        assignee: ticket.assignee === UNASSIGNED ? ME : ticket.assignee,
      },
      [
        {kind: 'agent', body},
        {
          kind: 'event',
          body: isSolving ? 'marked this solved' : 'set this to Pending',
        },
      ],
    );
  };

  const startWriting = (next: Mode) => {
    setMode(next);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const step = (delta: number) => {
    const at = visible.findIndex(t => t.id === selectedId);
    const next = at < 0 ? visible[0] : visible[at + delta];
    if (!next) return;
    select(next.id);
    rowRefs.current.get(next.id)?.scrollIntoView({block: 'nearest'});
  };

  const keysRef = useRef<Record<string, () => void>>({});
  keysRef.current = {
    j: () => step(1),
    k: () => step(-1),
    e: toggleSolved,
    r: () => startWriting('reply'),
    n: () => startWriting('note'),
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (target?.closest('input, textarea, select, dialog, [role="menu"], [role="listbox"], [role="combobox"]')) return;
      const run = keysRef.current[event.key];
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const queue = (
    <div {...stylex.props(s.column, s.queue)}>
      <div {...stylex.props(s.paneBar)}>
        <DeskMark />
        <Heading level={1} xstyle={s.title}>
          Support
        </Heading>
      </div>
      <div {...stylex.props(s.filters)}>
        <SegmentedControl
          label="Ticket status"
          size="sm"
          layout="fill"
          value={tab}
          onChange={value => setTab(value as Status)}>
          {(Object.keys(STATUS_LABEL) as Status[]).map(key => (
            <SegmentedControlItem
              key={key}
              value={key}
              label={\`\${STATUS_LABEL[key]} \${counts[key]}\`}
            />
          ))}
        </SegmentedControl>
        <TextInput
          label="Search tickets"
          isLabelHidden
          size="sm"
          width="100%"
          placeholder="Search subject, person, or company"
          startIcon={SearchIcon}
          hasClear
          value={query}
          onChange={setQuery}
        />
      </div>
      <div {...stylex.props(s.scroll)}>
        {visible.length === 0 ? (
          <div {...stylex.props(s.empty)}>
            <EmptyState
              isCompact
              title={query ? 'No tickets match' : \`Nothing \${STATUS_LABEL[tab].toLowerCase()}\`}
              description={
                query ? 'Try another word or status.' : 'Tickets show up here as they change.'
              }
              icon={<Icon icon={InboxIcon} size="lg" />}
              actions={
                query ? (
                  <Button
                    label="Clear search"
                    size="sm"
                    variant="secondary"
                    onClick={() => setQuery('')}
                  />
                ) : undefined
              }
            />
          </div>
        ) : (
          <ul aria-label="Tickets" {...stylex.props(s.list)}>
            {visible.map(t => (
              <QueueRow
                key={t.id}
                ticket={t}
                isOn={!isPhone && t.id === ticket.id}
                onSelect={() => select(t.id)}
                rowRef={node => {
                  if (node) rowRefs.current.set(t.id, node);
                  else rowRefs.current.delete(t.id);
                }}
              />
            ))}
          </ul>
        )}
      </div>
      <div {...stylex.props(s.queueFoot, s.small)}>
        <Kbd keys="j" />
        <Kbd keys="k" />
        move
        <span {...stylex.props(s.spacer)} />
        <Kbd keys="r" /> reply
        <span {...stylex.props(s.spacer)} />
        <Kbd keys="n" /> note
        <span {...stylex.props(s.spacer)} />
        <Kbd keys="e" /> solve
      </div>
    </div>
  );

  const isSolved = ticket.status === 'solved';
  const conversation = (
    <div {...stylex.props(s.column)}>
      <div {...stylex.props(s.paneBar, s.threadBar)}>
        {isPhone && (
          <IconButton
            label="Back to tickets"
            variant="ghost"
            size="sm"
            icon={<Icon icon={ArrowLeftIcon} size="sm" />}
            onClick={() => setIsReading(false)}
          />
        )}
        <span {...stylex.props(s.state, s[ticket.status])}>{STATUS_LABEL[ticket.status]}</span>
        <span {...stylex.props(s.ticketId)}>#{ticket.id}</span>
        {ticket.dueIn != null && ticket.status === 'open' && (
          <DueBadge minutes={ticket.dueIn} />
        )}
        <span {...stylex.props(s.spacer)} />
        <Button
          label={isSolved ? 'Reopen' : 'Solve'}
          size="sm"
          variant="secondary"
          icon={<Icon icon={isSolved ? RotateCcwIcon : CheckIcon} size="sm" />}
          onClick={toggleSolved}
        />
      </div>
      <div ref={threadRef} {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.measure)}>
          <div {...stylex.props(s.intro)}>
            <Heading level={2} xstyle={s.subjectTitle}>
              {ticket.subject}
            </Heading>
            <div {...stylex.props(s.props)}>
              <Selector
                label="Assignee"
                isLabelHidden
                size="sm"
                width={156}
                options={AGENTS}
                value={ticket.assignee}
                onChange={assignee =>
                  change({assignee}, [
                    {
                      kind: 'event',
                      body:
                        assignee === UNASSIGNED
                          ? 'removed the assignee'
                          : \`assigned this to \${assignee}\`,
                    },
                  ])
                }
              />
              <Selector
                label="Priority"
                isLabelHidden
                size="sm"
                width={112}
                options={PRIORITIES}
                value={ticket.priority}
                onChange={value =>
                  change({priority: value as Priority}, [
                    {kind: 'event', body: \`set priority to \${value}\`},
                  ])
                }
              />
              {!hasRail && (
                <span {...stylex.props(s.subtle)}>
                  {ticket.customer.company}, {ticket.customer.plan}
                </span>
              )}
            </div>
          </div>
          <ol aria-label="Conversation" {...stylex.props(s.thread)}>
            {ticket.thread.map((entry, i) => (
              <ThreadEntry
                key={entry.id}
                entry={entry}
                isLast={i === ticket.thread.length - 1}
                isNew={newEntryId != null && entry.id.endsWith('-new') && entry.id >= newEntryId}
              />
            ))}
          </ol>
        </div>
      </div>
      <Composer
        ticket={ticket}
        mode={mode}
        draft={draft}
        isPhone={isPhone}
        inputRef={inputRef}
        onMode={setMode}
        onDraft={text => setDrafts(prev => ({...prev, [draftKey]: text}))}
        onSend={send}
      />
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={HUES}>
      <Layout
        height="fill"
        start={
          isPhone ? undefined : (
            <>
              <LayoutPanel
                padding={0}
                isScrollable={false}
                resizable={queuePane.props}
                label="Ticket queue">
                {queue}
              </LayoutPanel>
              <ResizeHandle
                direction="horizontal"
                hasDivider
                resizable={queuePane.props}
                label="Resize ticket queue"
              />
            </>
          )
        }
        end={
          !isPhone && hasRail ? (
            <LayoutPanel
              padding={0}
              hasDivider
              isScrollable={false}
              width={288}
              label="Customer">
              <CustomerRail
                ticket={ticket}
                others={tickets.filter(
                  t =>
                    t.id !== ticket.id && t.status === 'open' && t.assignee === ticket.assignee,
                )}
                onSelect={id => {
                  setTab('open');
                  setQuery('');
                  select(id);
                }}
              />
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} label="Conversation">
            {isPhone && !isReading ? queue : conversation}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};