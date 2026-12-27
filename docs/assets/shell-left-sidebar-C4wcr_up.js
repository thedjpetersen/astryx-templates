var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Halcyon Support — left-sidebar application shell for a support desk.
 *
 * Frame: AppShell (elevated) owns the page. The collapsible SideNav carries
 * search, inbox views, channels, teams and this week's response rate; the
 * content slot is a working inbox: queue list 368px | conversation (fill) |
 * customer context 272px.
 *
 * Every sidebar entry is a real filter over one conversation store, so the
 * counts in the nav, the list header and the reading pane always agree.
 *
 * Responsive contract:
 *   >=1280px  sidebar | list | conversation | customer context
 *   768-1279  customer context folds into the conversation header line
 *   <768px    sidebar becomes AppShell's drawer; list and conversation are
 *             one-at-a-time panes with a back button
 *
 * Fixture policy: fixed relative-time strings, no clocks, no network assets.
 */

import {useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AppShell} from '@astryxdesign/core/AppShell';
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import {Avatar, type AvatarProps} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowLeftIcon,
  AtSignIcon,
  CheckIcon,
  CircleDashedIcon,
  ClockIcon,
  CreditCardIcon,
  FlameIcon,
  InboxIcon,
  LifeBuoyIcon,
  MailIcon,
  MessageCircleIcon,
  MessagesSquareIcon,
  RocketIcon,
  SearchIcon,
  SendHorizontalIcon,
  SquarePenIcon,
  StickyNoteIcon,
  UserPlusIcon,
  UsersIcon,
  ZapIcon,
} from 'lucide-react';

// ============= DATA =============

const ME = 'Dana Whitfield';

type Channel = 'email' | 'chat' | 'community';
type Team = 'billing' | 'onboarding' | 'escalations';
type Status = 'open' | 'snoozed' | 'closed';

interface Message {
  id: string;
  kind: 'customer' | 'agent' | 'note' | 'event';
  author: string;
  at: string;
  body: string;
}

interface Conversation {
  id: string;
  customer: string;
  company: string;
  plan: string;
  seats: number;
  since: string;
  channel: Channel;
  team: Team;
  status: Status;
  assignee: string | null;
  subject: string;
  /** Minutes left on the first-response target; negative is overdue. */
  sla: number | null;
  updated: string;
  isUnread: boolean;
  mentionsMe?: boolean;
  messages: Message[];
}

const m = (
  id: string,
  kind: Message['kind'],
  author: string,
  at: string,
  body: string,
): Message => ({id, kind, author, at, body});

const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'HAL-2291', customer: 'Priya Nair', company: 'Northwind Freight', plan: 'Scale', seats: 140, since: 'Mar 2024',
    channel: 'email', team: 'escalations', status: 'open', assignee: ME, sla: 9, updated: '3m', isUnread: true, mentionsMe: true,
    subject: 'Webhook retries are duplicating shipments',
    messages: [
      m('a1', 'customer', 'Priya Nair', '9:41 AM', 'Since the 6 AM deploy we are receiving the shipment.updated webhook two or three times for the same event. Our warehouse system has already booked 38 duplicate pickups.\\n\\nCan you stop the retries, or tell us which header we should be deduplicating on?'),
      m('a2', 'event', 'Halcyon', '9:42 AM', 'Routed to Escalations — Scale plan, keyword “duplicate”'),
      m('a3', 'note', 'Marcus Reyes', '9:48 AM', '@Dana this matches the delivery-worker incident. Engineering is rolling back now, ETA 15 min. Halcyon-Event-Id is stable across retries.'),
      m('a4', 'customer', 'Priya Nair', '9:52 AM', 'Update: we have paused the integration on our side. We need a safe way to replay whatever we miss while it is off.'),
    ],
  },
  {
    id: 'HAL-2288', customer: 'Tomás Okafor', company: 'Brightline Clinics', plan: 'Growth', seats: 42, since: 'Nov 2025',
    channel: 'chat', team: 'billing', status: 'open', assignee: ME, sla: 24, updated: '11m', isUnread: true,
    subject: 'Charged twice after moving to annual',
    messages: [
      m('b1', 'customer', 'Tomás Okafor', '9:30 AM', 'Hi — I switched us to annual yesterday and there are two charges on the card, $4,032 and $336. I only expected the first one.'),
      m('b2', 'agent', ME, '9:36 AM', 'Thanks Tomás, I can see both. The $336 is the last monthly invoice, which closed about an hour before you switched. Let me check whether it should have been credited.'),
      m('b3', 'customer', 'Tomás Okafor', '9:44 AM', 'Appreciate it. Finance closes the month tomorrow so today would be ideal.'),
    ],
  },
  {
    id: 'HAL-2285', customer: 'Lena Fischer', company: 'Kite & Loom', plan: 'Starter', seats: 6, since: 'Jun 2026',
    channel: 'email', team: 'onboarding', status: 'open', assignee: null, sla: 51, updated: '18m', isUnread: true,
    subject: 'Importing 4,200 contacts from a spreadsheet',
    messages: [
      m('c1', 'customer', 'Lena Fischer', '9:37 AM', 'The importer stops at row 1,000 and says “limit reached”. Is there a bigger limit on Starter, or should I split the file into five?'),
    ],
  },
  {
    id: 'HAL-2279', customer: 'Owen Park', company: 'Parkside Studio', plan: 'Growth', seats: 18, since: 'Jan 2025',
    channel: 'community', team: 'onboarding', status: 'open', assignee: null, sla: 88, updated: '34m', isUnread: false,
    subject: 'Can macros set a custom field?',
    messages: [
      m('d1', 'customer', 'Owen Park', '9:21 AM', 'I would like one macro that replies, tags the ticket and sets “Region” to EMEA. I can do the first two, but the field picker is empty.'),
      m('d2', 'customer', 'Owen Park', '9:23 AM', 'Region is a single-select, if that matters.'),
    ],
  },
  {
    id: 'HAL-2274', customer: 'Amara Diallo', company: 'Cobalt Energy', plan: 'Enterprise', seats: 610, since: 'Aug 2023',
    channel: 'email', team: 'escalations', status: 'open', assignee: 'Marcus Reyes', sla: -6, updated: '41m', isUnread: false, mentionsMe: true,
    subject: 'SSO loop for users with two workspaces',
    messages: [
      m('e1', 'customer', 'Amara Diallo', '8:58 AM', 'About 30 people who belong to both our workspaces are bounced between Okta and Halcyon forever. Everyone else signs in normally.'),
      m('e2', 'note', 'Marcus Reyes', '9:10 AM', 'Reproduced. @Dana you handled their SAML setup in 2024 — was the second workspace ever given its own entity ID?'),
    ],
  },
  {
    id: 'HAL-2270', customer: 'Hana Yusuf', company: 'Fern & Field', plan: 'Growth', seats: 23, since: 'Feb 2026',
    channel: 'chat', team: 'onboarding', status: 'open', assignee: ME, sla: 120, updated: '1h', isUnread: false,
    subject: 'Moving our help centre to a custom domain',
    messages: [
      m('f1', 'customer', 'Hana Yusuf', '8:49 AM', 'We added the CNAME last night, but help.fernandfield.com still shows a certificate warning. How long should that take?'),
      m('f2', 'agent', ME, '8:57 AM', 'Usually under an hour. Your DNS is correct, so I have re-queued the certificate on our side — I will confirm here as soon as it issues.'),
    ],
  },
  {
    id: 'HAL-2266', customer: 'Rafael Duarte', company: 'Meridian Labs', plan: 'Scale', seats: 88, since: 'Sep 2024',
    channel: 'email', team: 'billing', status: 'open', assignee: null, sla: 145, updated: '1h', isUnread: false,
    subject: 'Add a PO number to every invoice',
    messages: [
      m('g1', 'customer', 'Rafael Duarte', '8:40 AM', 'Our AP team rejects invoices without PO 77-4410. Can it be printed on all future invoices, and can you reissue June?'),
    ],
  },
  {
    id: 'HAL-2259', customer: 'June Holloway', company: 'Tidepool Games', plan: 'Growth', seats: 31, since: 'Apr 2025',
    channel: 'community', team: 'escalations', status: 'open', assignee: null, sla: 190, updated: '2h', isUnread: false,
    subject: 'Rate limit is lower than documented',
    messages: [
      m('h1', 'customer', 'June Holloway', '7:55 AM', 'Docs say 600 requests a minute. We get 429s at roughly 400. Headers attached in the forum thread.'),
    ],
  },
  {
    id: 'HAL-2248', customer: 'Viktor Antonov', company: 'Orchard Logistics', plan: 'Scale', seats: 97, since: 'May 2024',
    channel: 'email', team: 'billing', status: 'snoozed', assignee: ME, sla: null, updated: 'Tue', isUnread: false,
    subject: 'Refund confirmation for closed seats',
    messages: [
      m('i1', 'customer', 'Viktor Antonov', 'Mon 4:12 PM', 'We removed 14 seats on the 1st. When should the refund land?'),
      m('i2', 'agent', ME, 'Mon 4:30 PM', 'It was issued today and takes 3–5 business days. I will check back with you on Thursday.'),
    ],
  },
  {
    id: 'HAL-2240', customer: 'Mei-Ling Zhou', company: 'Paper Lantern', plan: 'Starter', seats: 4, since: 'Dec 2025',
    channel: 'chat', team: 'onboarding', status: 'closed', assignee: ME, sla: null, updated: 'Mon', isUnread: false,
    subject: 'Inviting a teammate with view-only access',
    messages: [
      m('j1', 'customer', 'Mei-Ling Zhou', 'Mon 10:02 AM', 'Is there a role that can read tickets but not reply?'),
      m('j2', 'agent', ME, 'Mon 10:05 AM', 'Yes — choose “Observer” when you send the invite. Observers are free on every plan.'),
      m('j3', 'customer', 'Mei-Ling Zhou', 'Mon 10:07 AM', 'Perfect, thank you!'),
    ],
  },
];

const SAVED_REPLIES = [
  {
    label: 'Acknowledge an incident',
    body: 'Thanks for flagging this. We have confirmed the issue and a fix is rolling out now. I will update you here as soon as it is complete.',
  },
  {
    label: 'Ask for a workspace ID',
    body: 'Happy to look into it. Could you send me your workspace ID? You will find it under Settings → General.',
  },
  {
    label: 'Close with next steps',
    body: 'That is all set on our side. If anything looks off in the next day or two, reply here and it will come straight back to me.',
  },
];

interface NavView {
  id: string;
  label: string;
  hint: string;
  icon: typeof InboxIcon;
  match: (c: Conversation) => boolean;
}

const PRIMARY_VIEWS: NavView[] = [
  {id: 'mine', label: 'My inbox', hint: 'Assigned to you', icon: InboxIcon, match: c => c.assignee === ME},
  {id: 'mentions', label: 'Mentions', hint: 'Notes that name you', icon: AtSignIcon, match: c => Boolean(c.mentionsMe)},
  {id: 'unassigned', label: 'Unassigned', hint: 'Waiting for an owner', icon: CircleDashedIcon, match: c => c.assignee === null},
  {id: 'all', label: 'All conversations', hint: 'Every channel and team', icon: MessagesSquareIcon, match: () => true},
];

const CHANNEL_VIEWS: NavView[] = [
  {id: 'email', label: 'Email', hint: 'support@halcyon.example', icon: MailIcon, match: c => c.channel === 'email'},
  {id: 'chat', label: 'Live chat', hint: 'In-app messenger', icon: MessageCircleIcon, match: c => c.channel === 'chat'},
  {id: 'community', label: 'Community', hint: 'Escalated forum threads', icon: UsersIcon, match: c => c.channel === 'community'},
];

const TEAM_VIEWS: NavView[] = [
  {id: 'billing', label: 'Billing', hint: 'Invoices, refunds and plans', icon: CreditCardIcon, match: c => c.team === 'billing'},
  {id: 'onboarding', label: 'Onboarding', hint: 'Setup and first steps', icon: RocketIcon, match: c => c.team === 'onboarding'},
  {id: 'escalations', label: 'Escalations', hint: 'Needs engineering', icon: FlameIcon, match: c => c.team === 'escalations'},
];

const ALL_VIEWS = [...PRIMARY_VIEWS, ...CHANNEL_VIEWS, ...TEAM_VIEWS];

const CHANNEL_META: Record<Channel, {label: string; icon: typeof MailIcon}> = {
  email: {label: 'Email', icon: MailIcon},
  chat: {label: 'Live chat', icon: MessageCircleIcon},
  community: {label: 'Community', icon: UsersIcon},
};

const TEAM_LABEL: Record<Team, string> = {
  billing: 'Billing',
  onboarding: 'Onboarding',
  escalations: 'Escalations',
};

const FIRST_RESPONSE_WEEK = [
  {day: 'M', value: 88},
  {day: 'T', value: 91},
  {day: 'W', value: 84},
  {day: 'T', value: 93},
  {day: 'F', value: 96},
];

// ============= STYLES =============

/**
 * Brand teal, set as inline custom properties on the page root. The StyleX
 * pipeline downlevels light-dark() literals into an undefined polyfill, so
 * scheme-aware values live here and stylex.create reads them through var().
 */
const BRAND_VARS = {
  '--halcyon-brand': 'light-dark(#0B7467, #45D3BD)',
  '--halcyon-brand-soft': 'light-dark(rgba(11, 116, 103, 0.10), rgba(69, 211, 189, 0.14))',
  '--halcyon-on-brand': 'light-dark(#FFFFFF, #06201C)',
} as CSSProperties;

const BRAND = 'var(--halcyon-brand)';
const BRAND_SOFT = 'var(--halcyon-brand-soft)';
const NARROW = '@media (max-width: 767px)';
const NO_CONTEXT = '@media (max-width: 1279px)';

const s = stylex.create({
  page: {display: 'contents', fontSize: '0.875rem', lineHeight: '20px'},
  mark: {width: 28, height: 28, display: 'block', flexShrink: 0},
  navSlot: {
    position: 'relative',
    '::before': {
      content: '""',
      position: 'absolute',
      insetInlineStart: -2,
      top: '50%',
      width: 3,
      height: 0,
      borderRadius: 'var(--radius-full)',
      backgroundColor: BRAND,
      transform: 'translateY(-50%)',
      transitionProperty: 'height',
      transitionDuration: {
        default: '180ms',
        '@media (prefers-reduced-motion: reduce)': '0ms',
      },
      zIndex: 1,
    },
  },
  navSlotActive: {'::before': {height: 16}},
  navCount: {
    fontSize: '0.75rem',
    lineHeight: 1,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  navCountActive: {color: BRAND, fontWeight: 600},
  searchTrigger: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: 32,
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': 'var(--color-background-muted)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  grow: {flexGrow: 1, minWidth: 0},
  start: {textAlign: 'start'},
  shift: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    padding: 12,
    borderRadius: 'var(--radius-element)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  shiftBars: {display: 'flex', alignItems: 'flex-end', gap: 6, height: 40},
  shiftCol: {
    flexGrow: 1,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 4,
    fontSize: '0.625rem',
    lineHeight: 1,
    color: 'var(--color-text-secondary)',
  },
  shiftBar: {width: '100%', borderRadius: 3, backgroundColor: BRAND_SOFT},
  shiftBarToday: {backgroundColor: BRAND},
  barHeight: (h: number) => ({height: h}),

  // ---- content ----
  body: {display: 'flex', height: '100%', minHeight: 0, minWidth: 0},
  listPane: {
    width: {default: 368, '@media (max-width: 1023px)': 312, [NARROW]: '100%'},
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderInlineEndWidth: {default: 1, [NARROW]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  hidden: {display: 'none'},
  listHead: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    paddingInline: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rowBetween: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  segmentWrap: {display: 'grid'},
  rows: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: 8,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 12,
    width: '100%',
    flexShrink: 0,
    paddingBlock: 10,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'var(--color-overlay-hover)',
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowSelected: {backgroundColor: {default: BRAND_SOFT, ':hover': BRAND_SOFT}},
  rowText: {display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0},
  rowName: {fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 500},
  rowSubject: {
    fontSize: '0.8125rem',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: '0.75rem',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    minWidth: 0,
  },
  time: {
    flexShrink: 0,
    fontSize: '0.75rem',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  unread: {
    width: 7,
    height: 7,
    borderRadius: 'var(--radius-full)',
    backgroundColor: BRAND,
    flexShrink: 0,
  },
  sla: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  slaSoon: {color: 'var(--color-text-warning)'},
  slaLate: {color: 'var(--color-text-error)', fontWeight: 600},
  listFoot: {
    display: {default: 'flex', [NARROW]: 'none'},
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    height: 36,
    flexShrink: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: '0.75rem',
    color: 'var(--color-text-secondary)',
  },
  hint: {display: 'inline-flex', alignItems: 'center', gap: 5},

  // ---- conversation ----
  convo: {
    flexGrow: 1,
    minWidth: 0,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  convoHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    paddingInline: {default: 24, [NARROW]: 12},
    paddingBlock: 12,
    minHeight: 64,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  thread: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingBlock: 24,
    paddingInline: {default: 24, [NARROW]: 16},
  },
  threadInner: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    maxWidth: 640,
    marginInline: 'auto',
  },
  message: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 12,
  },
  body14: {
    margin: 0,
    fontSize: '0.875rem',
    lineHeight: '21px',
    color: 'var(--color-text-primary)',
    whiteSpace: 'pre-line',
    overflowWrap: 'anywhere',
  },
  note: {
    marginTop: 6,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--color-warning-muted)',
  },
  noteTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: '0.75rem',
    color: 'var(--color-text-warning)',
    fontWeight: 500,
  },
  event: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInlineStart: 10,
    fontSize: '0.75rem',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  composerWrap: {
    paddingInline: {default: 24, [NARROW]: 12},
    paddingBottom: {default: 20, [NARROW]: 12},
  },
  composer: {
    maxWidth: 640,
    marginInline: 'auto',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      ':focus-within': BRAND,
    },
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
    overflow: 'hidden',
  },
  composerNote: {backgroundColor: 'var(--color-warning-muted)'},
  composerTabs: {display: 'flex', gap: 2, paddingTop: 8, paddingInline: 8},
  composerTab: {
    height: 26,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'var(--color-overlay-hover)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  composerTabOn: {
    backgroundColor: 'var(--color-overlay-pressed)',
    color: 'var(--color-text-primary)',
  },
  composerField: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 68,
    paddingBlock: 8,
    paddingInline: 16,
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: {default: '0.875rem', [NARROW]: '1rem'},
    lineHeight: '21px',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  composerFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInline: 8,
    paddingBottom: 8,
  },

  // ---- customer context ----
  context: {
    display: {default: 'flex', [NO_CONTEXT]: 'none'},
    width: 272,
    flexShrink: 0,
    flexDirection: 'column',
    gap: 24,
    overflowY: 'auto',
    padding: 20,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '88px minmax(0, 1fr)',
    rowGap: 10,
    margin: 0,
    fontSize: '0.8125rem',
    lineHeight: '18px',
  },
  factKey: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, color: 'var(--color-text-primary)'},
  health: {display: 'flex', gap: 3},
  healthTick: {
    flexGrow: 1,
    height: 20,
    borderRadius: 2,
    backgroundColor: BRAND,
    opacity: 0.85,
  },
  healthWarn: {backgroundColor: 'var(--color-warning)'},
  healthBad: {backgroundColor: 'var(--color-error)'},
  centered: {margin: 'auto', padding: 24},
  dialogForm: {display: 'flex', flexDirection: 'column', gap: 16},
  dialogFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4},
});

// ============= PIECES =============

/** Two overlapping speech arcs forming an H — the Halcyon mark. */
function HalcyonMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" style={{fill: BRAND}} />
      <path
        d="M8.5 7.5v13M19.5 7.5v13M8.5 14.8c3.2-3.4 7.8-3.4 11 0"
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        style={{stroke: 'var(--halcyon-on-brand)'}}
      />
    </svg>
  );
}

const TONES = ['blue', 'teal', 'purple', 'orange', 'pink', 'green'] as const;

/** Avatar with a stable tint per person, drawn from the categorical tokens. */
function Person({name, ...props}: AvatarProps & {name: string}) {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  const tone = TONES[sum % TONES.length];
  return (
    <Avatar
      name={name}
      {...props}
      style={
        {
          '--color-neutral': \`var(--color-background-\${tone})\`,
          '--color-text-secondary': \`var(--color-text-\${tone})\`,
        } as CSSProperties
      }
    />
  );
}

/** Drains clockwise as the first-response window runs out. */
function SlaClock({minutes}: {minutes: number}) {
  const isLate = minutes < 0;
  const isSoon = !isLate && minutes <= 30;
  const left = isLate ? 1 : Math.min(1, minutes / 120);
  const c = 2 * Math.PI * 5;
  const label = isLate
    ? \`\${-minutes}m overdue\`
    : minutes >= 60
      ? \`\${Math.floor(minutes / 60)}h \${minutes % 60 ? \`\${minutes % 60}m\` : ''}\`.trim() + ' left'
      : \`\${minutes}m left\`;
  return (
    <span {...stylex.props(s.sla, isSoon && s.slaSoon, isLate && s.slaLate)}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
        <circle
          cx="7"
          cy="7"
          r="5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={\`\${c * left} \${c}\`}
          transform="rotate(-90 7 7)"
        />
      </svg>
      {label}
    </span>
  );
}

function ConversationRow({
  conversation: c,
  isSelected,
  onSelect,
}: {
  conversation: Conversation;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const ChannelIcon = CHANNEL_META[c.channel].icon;
  return (
    <button
      type="button"
      aria-current={isSelected ? 'true' : undefined}
      onClick={onSelect}
      {...stylex.props(s.row, isSelected && s.rowSelected)}>
      <Person name={c.customer} size="md" />
      <span {...stylex.props(s.rowText)}>
        <span {...stylex.props(s.rowBetween)}>
          <span {...stylex.props(s.rowName, s.truncate, s.grow, c.isUnread && s.strong)}>
            {c.customer}
          </span>
          <span {...stylex.props(s.time)}>{c.updated}</span>
        </span>
        <span {...stylex.props(s.rowBetween)}>
          <span {...stylex.props(s.rowSubject, s.truncate, s.grow, c.isUnread && s.strong)}>
            {c.subject}
          </span>
          {c.isUnread && <span role="img" aria-label="Unread" {...stylex.props(s.unread)} />}
        </span>
        <span {...stylex.props(s.meta)}>
          <Icon icon={ChannelIcon} size="xsm" color="inherit" label={CHANNEL_META[c.channel].label} />
          <span {...stylex.props(s.truncate, s.grow)}>{c.company}</span>
          {c.status === 'open' && c.sla !== null && <SlaClock minutes={c.sla} />}
        </span>
      </span>
    </button>
  );
}

function MessageBlock({message}: {message: Message}) {
  if (message.kind === 'event') {
    return (
      <div {...stylex.props(s.event)}>
        <Icon icon={ZapIcon} size="xsm" color="inherit" />
        <span>{message.body}</span>
      </div>
    );
  }
  return (
    <article {...stylex.props(s.message)}>
      <Person name={message.author} size="md" />
      <div>
        <div {...stylex.props(s.rowBetween)}>
          <Text weight="semibold">{message.author}</Text>
          {message.kind === 'note' && (
            <span {...stylex.props(s.noteTag)}>
              <Icon icon={StickyNoteIcon} size="xsm" color="inherit" />
              Internal note
            </span>
          )}
          <span {...stylex.props(s.time)}>{message.at}</span>
        </div>
        <p {...stylex.props(s.body14, message.kind === 'note' && s.note)}>{message.body}</p>
      </div>
    </article>
  );
}

function CustomerContext({conversation: c, others}: {conversation: Conversation; others: number}) {
  const seed = c.id.charCodeAt(7) + c.seats;
  return (
    <aside aria-label="Customer" {...stylex.props(s.context)}>
      <VStack gap={3}>
        <Person name={c.customer} size={48} />
        <VStack gap={0}>
          <Heading level={3}>{c.customer}</Heading>
          <Text color="secondary">{c.company}</Text>
        </VStack>
      </VStack>
      <dl {...stylex.props(s.facts)}>
        <dt {...stylex.props(s.factKey)}>Plan</dt>
        <dd {...stylex.props(s.factValue)}>{c.plan}</dd>
        <dt {...stylex.props(s.factKey)}>Seats</dt>
        <dd {...stylex.props(s.factValue)}>{c.seats}</dd>
        <dt {...stylex.props(s.factKey)}>Since</dt>
        <dd {...stylex.props(s.factValue)}>{c.since}</dd>
        <dt {...stylex.props(s.factKey)}>Team</dt>
        <dd {...stylex.props(s.factValue)}>{TEAM_LABEL[c.team]}</dd>
        <dt {...stylex.props(s.factKey)}>Owner</dt>
        <dd {...stylex.props(s.factValue)}>{c.assignee === ME ? 'You' : (c.assignee ?? 'Nobody yet')}</dd>
        <dt {...stylex.props(s.factKey)}>Also open</dt>
        <dd {...stylex.props(s.factValue)}>{others === 0 ? 'Nothing else' : \`\${others} in \${TEAM_LABEL[c.team]}\`}</dd>
      </dl>
      <VStack gap={2}>
        <HStack gap={2} style={{justifyContent: 'space-between'}}>
          <Text type="supporting" weight="medium" color="primary">API health</Text>
          <Text type="supporting">Last 24 hours</Text>
        </HStack>
        <div role="img" aria-label="Hourly API health for this customer" {...stylex.props(s.health)}>
          {Array.from({length: 24}, (_, i) => {
            const isEscalation = c.team === 'escalations' && i > 19;
            const isWarn = (i * 7 + seed) % 17 === 0;
            return (
              <span
                key={i}
                {...stylex.props(s.healthTick, isWarn && s.healthWarn, isEscalation && s.healthBad)}
              />
            );
          })}
        </div>
      </VStack>
    </aside>
  );
}

function NewConversationDialog({
  isOpen,
  onClose,
  onCreate,
}: {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (draft: {customer: string; subject: string; body: string}) => void;
}) {
  const [customer, setCustomer] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const missing = (value: string, message: string) =>
    wasSubmitted && value.trim() === '' ? ({type: 'error', message} as const) : undefined;

  const submit = () => {
    setWasSubmitted(true);
    if (!customer.trim() || !subject.trim() || !body.trim()) return;
    onCreate({customer: customer.trim(), subject: subject.trim(), body: body.trim()});
    setCustomer('');
    setSubject('');
    setBody('');
    setWasSubmitted(false);
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={480} purpose="form">
      <Layout
        header={<DialogHeader title="New conversation" onOpenChange={open => !open && onClose()} />}
        content={
          <LayoutContent>
      <div {...stylex.props(s.dialogForm)}>
        <TextInput label="Customer" placeholder="Full name" value={customer} onChange={setCustomer} status={missing(customer, 'Add who this is for')} />
        <TextInput label="Subject" value={subject} onChange={setSubject} status={missing(subject, 'Add a subject')} />
        <TextArea label="Message" rows={4} value={body} onChange={setBody} status={missing(body, 'Write a first message')} />
        <div {...stylex.props(s.dialogFoot)}>
          <Button label="Cancel" variant="ghost" onClick={onClose} />
          <Button label="Start conversation" variant="primary" onClick={submit} />
        </div>
      </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}

// ============= PAGE =============

export default function ShellLeftSidebarTemplate() {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [viewId, setViewId] = useState('all');
  const [status, setStatus] = useState<Status>('open');
  const [selectedId, setSelectedId] = useState('HAL-2291');
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [composerMode, setComposerMode] = useState<'reply' | 'note'>('reply');
  const [draft, setDraft] = useState('');
  const isPhone = useMediaQuery('(max-width: 767px)');

  const view = ALL_VIEWS.find(v => v.id === viewId) ?? PRIMARY_VIEWS[0];
  const inView = conversations.filter(view.match);
  const needle = query.trim().toLowerCase();
  const rows = inView.filter(
    c =>
      c.status === status &&
      (needle === '' ||
        \`\${c.customer} \${c.company} \${c.subject} \${c.id}\`.toLowerCase().includes(needle)),
  );
  const selected = rows.find(c => c.id === selectedId) ?? rows[0];
  const openCount = (v: NavView) => conversations.filter(c => c.status === 'open' && v.match(c)).length;

  const patch = (id: string, change: Partial<Conversation>) =>
    setConversations(prev => prev.map(c => (c.id === id ? {...c, ...change} : c)));

  const select = (id: string) => {
    setSelectedId(id);
    setIsReading(true);
    setDraft('');
    patch(id, {isUnread: false});
  };

  const openView = (id: string) => {
    setViewId(id);
    setStatus('open');
    setIsReading(false);
    setQuery('');
    setIsSearching(false);
  };

  /** Move a conversation out of the current list and land on its neighbour. */
  const settle = (id: string, next: Status) => {
    const index = rows.findIndex(c => c.id === id);
    const neighbour = rows[index + 1] ?? rows[index - 1];
    patch(id, {status: next, isUnread: false});
    if (neighbour) setSelectedId(neighbour.id);
    setIsReading(false);
  };

  const send = () => {
    if (!selected || draft.trim() === '') return;
    const message = m(
      \`\${selected.id}-\${selected.messages.length + 1}\`,
      composerMode === 'note' ? 'note' : 'agent',
      ME,
      'Just now',
      draft.trim(),
    );
    patch(selected.id, {
      messages: [...selected.messages, message],
      updated: 'now',
      ...(composerMode === 'reply'
        ? {sla: null, assignee: selected.assignee ?? ME}
        : null),
    });
    setDraft('');
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsReading(false);
        setIsSearching(true);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (target?.closest('input, textarea, [role="dialog"], [role="menu"], dialog')) return;
      const index = rows.findIndex(c => c.id === selected?.id);
      if (event.key === 'j' && rows[index + 1]) select(rows[index + 1].id);
      if (event.key === 'k' && rows[index - 1]) select(rows[index - 1].id);
      if (event.key === 'e' && selected?.status === 'open') settle(selected.id, 'closed');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const siblings = useMemo(
    () =>
      selected
        ? conversations.filter(
            c => c.team === selected.team && c.status === 'open' && c.id !== selected.id,
          ).length
        : 0,
    [conversations, selected],
  );

  const navItem = (v: NavView): ReactNode => {
    const count = openCount(v);
    const isActive = v.id === viewId;
    return (
      <div key={v.id} {...stylex.props(s.navSlot, isActive && s.navSlotActive)}>
        <SideNavItem
          label={v.label}
          icon={v.icon}
          isSelected={isActive}
          onClick={() => openView(v.id)}
          endContent={
            count > 0 ? (
              <span {...stylex.props(s.navCount, isActive && s.navCountActive)}>{count}</span>
            ) : undefined
          }
        />
      </div>
    );
  };

  const sideNav = (
    <SideNav
      collapsible={{isCollapsed, onCollapsedChange: setIsCollapsed}}
      header={
        <SideNavHeading
          icon={<HalcyonMark />}
          heading="Halcyon"
          subheading="Acme Cloud support"
        />
      }
      topContent={
        isCollapsed ? (
          <IconButton
            label="Search conversations"
            variant="ghost"
            icon={<Icon icon={SearchIcon} size="sm" />}
            onClick={() => setIsSearching(true)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setIsSearching(true)}
            {...stylex.props(s.searchTrigger)}>
            <Icon icon={SearchIcon} size="sm" color="inherit" />
            <span {...stylex.props(s.grow, s.start)}>Search</span>
            <Kbd keys="mod+k" />
          </button>
        )
      }
      footer={
        isCollapsed ? undefined : (
          <div {...stylex.props(s.shift)}>
            <HStack gap={2} style={{justifyContent: 'space-between', alignItems: 'baseline'}}>
              <Text type="supporting" weight="medium" color="primary">First response on time</Text>
              <Text type="supporting" weight="semibold" color="primary" hasTabularNumbers>96%</Text>
            </HStack>
            <div role="img" aria-label="On-time first responses this week: 88, 91, 84, 93 and 96 percent" {...stylex.props(s.shiftBars)}>
              {FIRST_RESPONSE_WEEK.map((d, i) => (
                <span key={i} {...stylex.props(s.shiftCol)}>
                  <span
                    {...stylex.props(
                      s.shiftBar,
                      i === FIRST_RESPONSE_WEEK.length - 1 && s.shiftBarToday,
                      s.barHeight(Math.round((d.value - 70) * 0.95)),
                    )}
                  />
                  {d.day}
                </span>
              ))}
            </div>
          </div>
        )
      }
      footerIcons={<Person name={ME} size="sm" tooltip />}>
      <SideNavSection title="Inbox" isHeaderHidden>
        {PRIMARY_VIEWS.map(navItem)}
      </SideNavSection>
      <SideNavSection title="Channels">{CHANNEL_VIEWS.map(navItem)}</SideNavSection>
      <SideNavSection title="Teams">{TEAM_VIEWS.map(navItem)}</SideNavSection>
    </SideNav>
  );

  const showList = !isPhone || !isReading;
  const showConversation = !isPhone || isReading;

  return (
    <div {...stylex.props(s.page)} style={BRAND_VARS}>
      <AppShell sideNav={sideNav} contentPadding={0}>
        <div {...stylex.props(s.body)}>
          <section aria-label={view.label} {...stylex.props(s.listPane, !showList && s.hidden)}>
            <div {...stylex.props(s.listHead)}>
              <div {...stylex.props(s.rowBetween)}>
                <VStack gap={0} style={{flexGrow: 1, minWidth: 0}}>
                  <Heading level={1} type="display-3" style={{fontSize: '1.125rem', lineHeight: '24px'}}>
                    {view.label}
                  </Heading>
                  <Text type="supporting" maxLines={1}>{view.hint}</Text>
                </VStack>
                <IconButton
                  label="Search this view"
                  variant="ghost"
                  icon={<Icon icon={SearchIcon} size="sm" />}
                  onClick={() => {
                    setIsSearching(on => !on);
                    setQuery('');
                  }}
                />
                <IconButton
                  label="New conversation"
                  tooltip="New conversation"
                  variant="secondary"
                  icon={<Icon icon={SquarePenIcon} size="sm" />}
                  onClick={() => setIsCreating(true)}
                />
              </div>
              {isSearching && (
                <TextInput
                  label="Search conversations"
                  isLabelHidden
                  hasAutoFocus
                  hasClear
                  startIcon={SearchIcon}
                  placeholder={\`Search \${view.label.toLowerCase()}\`}
                  value={query}
                  onChange={setQuery}
                  onKeyDown={e => {
                    if (e.key === 'Escape') {
                      setIsSearching(false);
                      setQuery('');
                    }
                  }}
                />
              )}
              <div {...stylex.props(s.segmentWrap)}>
                <SegmentedControl
                  label="Conversation status"
                  layout="fill"
                  size="sm"
                  value={status}
                  onChange={v => {
                    setStatus(v as Status);
                    setIsReading(false);
                  }}>
                  {(['open', 'snoozed', 'closed'] as const).map(value => (
                    <SegmentedControlItem
                      key={value}
                      value={value}
                      label={\`\${value[0].toUpperCase()}\${value.slice(1)} \${inView.filter(c => c.status === value).length}\`}
                    />
                  ))}
                </SegmentedControl>
              </div>
            </div>
            <div {...stylex.props(s.rows)}>
              {rows.map(c => (
                <ConversationRow
                  key={c.id}
                  conversation={c}
                  isSelected={!isPhone && c.id === selected?.id}
                  onSelect={() => select(c.id)}
                />
              ))}
              {rows.length === 0 && (
                <div {...stylex.props(s.centered)}>
                  <EmptyState
                    isCompact
                    icon={<Icon icon={needle ? SearchIcon : CheckIcon} size="lg" color="secondary" />}
                    title={needle ? 'No matches' : \`Nothing \${status}\`}
                    description={
                      needle
                        ? \`No \${status} conversation in \${view.label} mentions “\${query.trim()}”.\`
                        : status === 'open'
                          ? 'This view is clear.'
                          : \`Conversations you \${status === 'closed' ? 'resolve' : 'snooze'} appear here.\`
                    }
                    actions={
                      needle ? (
                        <Button label="Clear search" size="sm" variant="secondary" onClick={() => setQuery('')} />
                      ) : undefined
                    }
                  />
                </div>
              )}
            </div>
            <div {...stylex.props(s.listFoot)}>
              <span {...stylex.props(s.hint)}><Kbd keys="j" /><Kbd keys="k" /> Move</span>
              <span {...stylex.props(s.hint)}><Kbd keys="e" /> Resolve</span>
            </div>
          </section>

          {selected ? (
            <>
              <section aria-label="Conversation" {...stylex.props(s.convo, !showConversation && s.hidden)}>
                <header {...stylex.props(s.convoHead)}>
                  {isPhone && (
                    <IconButton
                      label="Back to list"
                      variant="ghost"
                      icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                      onClick={() => setIsReading(false)}
                    />
                  )}
                  <VStack gap={0} style={{flexGrow: 1, minWidth: 0}}>
                    <Heading level={2} maxLines={1} style={{fontSize: '0.9375rem', lineHeight: '22px'}}>
                      {selected.subject}
                    </Heading>
                    <span {...stylex.props(s.meta)}>
                      <span {...stylex.props(s.truncate)}>
                        {selected.id} · {selected.assignee === ME ? 'Yours' : (selected.assignee ?? 'Unassigned')}
                      </span>
                      {selected.status === 'open' && selected.sla !== null && <SlaClock minutes={selected.sla} />}
                    </span>
                  </VStack>
                  <HStack gap={1}>
                    {selected.assignee !== ME && (
                      <IconButton
                        label="Assign to me"
                        tooltip="Assign to me"
                        variant="ghost"
                        icon={<Icon icon={UserPlusIcon} size="sm" />}
                        onClick={() => patch(selected.id, {assignee: ME})}
                      />
                    )}
                    {selected.status === 'open' ? (
                      <>
                        <IconButton
                          label="Snooze"
                          tooltip="Snooze until tomorrow"
                          variant="ghost"
                          icon={<Icon icon={ClockIcon} size="sm" />}
                          onClick={() => settle(selected.id, 'snoozed')}
                        />
                        <Button
                          label="Resolve"
                          variant="secondary"
                          icon={<Icon icon={CheckIcon} size="sm" />}
                          onClick={() => settle(selected.id, 'closed')}
                        />
                      </>
                    ) : (
                      <Button label="Reopen" variant="secondary" onClick={() => settle(selected.id, 'open')} />
                    )}
                  </HStack>
                </header>
                <div {...stylex.props(s.thread)}>
                  <div {...stylex.props(s.threadInner)}>
                    {selected.messages.map(message => (
                      <MessageBlock key={message.id} message={message} />
                    ))}
                  </div>
                </div>
                <div {...stylex.props(s.composerWrap)}>
                  <div {...stylex.props(s.composer, composerMode === 'note' && s.composerNote)}>
                    <div role="group" aria-label="Message type" {...stylex.props(s.composerTabs)}>
                      {(['reply', 'note'] as const).map(mode => (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={composerMode === mode}
                          onClick={() => setComposerMode(mode)}
                          {...stylex.props(s.composerTab, composerMode === mode && s.composerTabOn)}>
                          {mode === 'reply' ? 'Reply' : 'Internal note'}
                        </button>
                      ))}
                    </div>
                    <textarea
                      aria-label={composerMode === 'reply' ? \`Reply to \${selected.customer}\` : 'Internal note'}
                      placeholder={
                        composerMode === 'reply'
                          ? \`Reply to \${selected.customer.split(' ')[0]}\`
                          : 'Only your team can see this'
                      }
                      value={draft}
                      onChange={e => setDraft(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault();
                          send();
                        }
                      }}
                      {...stylex.props(s.composerField)}
                    />
                    <div {...stylex.props(s.composerFoot)}>
                      <DropdownMenu
                        button={{
                          label: 'Saved replies',
                          variant: 'ghost',
                          size: 'sm',
                          icon: <Icon icon={LifeBuoyIcon} size="sm" />,
                        }}
                        menuWidth={240}
                        items={SAVED_REPLIES.map(reply => ({
                          label: reply.label,
                          onClick: () => setDraft(reply.body),
                        }))}
                      />
                      <span {...stylex.props(s.grow)} />
                      <Button
                        label={composerMode === 'reply' ? 'Send' : 'Add note'}
                        variant="primary"
                        size="sm"
                        isDisabled={draft.trim() === ''}
                        icon={<Icon icon={SendHorizontalIcon} size="sm" color="inherit" />}
                        onClick={send}
                      />
                    </div>
                  </div>
                </div>
              </section>
              <CustomerContext conversation={selected} others={siblings} />
            </>
          ) : (
            !isPhone && (
              <div {...stylex.props(s.centered)}>
                <EmptyState
                  title="Nothing selected"
                  description="Pick another view, or start a conversation."
                  actions={<Button label="New conversation" variant="secondary" onClick={() => setIsCreating(true)} />}
                />
              </div>
            )
          )}
        </div>
      </AppShell>
      <NewConversationDialog
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        onCreate={({customer, subject, body}) => {
          const id = \`HAL-\${2292 + conversations.length - INITIAL_CONVERSATIONS.length}\`;
          setConversations(prev => [
            {
              id, customer, subject, company: 'New customer', plan: 'Trial', seats: 1, since: 'Today',
              channel: 'email', team: 'onboarding', status: 'open', assignee: ME, sla: null,
              updated: 'now', isUnread: false, messages: [m(\`\${id}-1\`, 'agent', ME, 'Just now', body)],
            },
            ...prev,
          ]);
          setIsCreating(false);
          openView('mine');
          setSelectedId(id);
          setIsReading(true);
        }}
      />
    </div>
  );
}
`;export{e as default};