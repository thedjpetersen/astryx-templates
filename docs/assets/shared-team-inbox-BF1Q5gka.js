var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Shared Team Inbox — a support team working one mailbox together ("Harbor").
 *
 * Frame: queue (LayoutPanel start, 324px) | conversation (LayoutContent) |
 * case panel (LayoutPanel end, 292px).
 *
 * Responsive contract:
 * - >=1200px: all three regions are docked.
 * - 800-1199px: the case panel moves into a Drawer behind the details button.
 * - <800px: one region at a time. The queue fills the screen; opening a
 *   conversation replaces it and the back button returns.
 * - The queue, the conversation and the case panel scroll on their own. The
 *   conversation header, the collision strip and the composer stay put.
 *
 * Container policy: rows and hairlines. Only what the customer cannot see
 * (internal notes) and what the team wrote get a tinted surface.
 *
 * Fixture policy: the clock is fixed at Thu, Jul 2 2026, 9:30 AM and every
 * reply deadline is a fixed number of minutes from it.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArrowLeftIcon,
  AtSignIcon,
  CheckIcon,
  ChevronDownIcon,
  InboxIcon,
  LockIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PanelRightOpenIcon,
  PlusIcon,
  ReplyIcon,
  RotateCcwIcon,
  SearchIcon,
  UserPlusIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type AgentId = 'alex' | 'maya' | 'sam' | 'priya';
type Tone = 'blue' | 'pink' | 'orange' | 'purple' | 'teal' | 'green' | 'cyan' | 'yellow';
const AGENTS: Record<AgentId, {name: string; tone: Tone}> = {
  alex: {name: 'Alex Chen', tone: 'blue'},
  maya: {name: 'Maya Torres', tone: 'pink'},
  sam: {name: 'Sam Okafor', tone: 'orange'},
  priya: {name: 'Priya Raman', tone: 'purple'},
};
const AGENT_IDS = Object.keys(AGENTS) as AgentId[];
const ME: AgentId = 'alex';
const agentName = (id: AgentId) => (id === ME ? 'You' : AGENTS[id].name);
const firstName = (name: string) => name.split(' ')[0];

type Status = 'open' | 'waiting' | 'closed';

type Entry =
  | {id: string; kind: 'customer'; when: string; text: string[]}
  | {id: string; kind: 'agent'; by: AgentId; when: string; text: string[]}
  | {id: string; kind: 'note'; by: AgentId; when: string; text: string[]}
  | {id: string; kind: 'event'; by: AgentId | null; when: string; text: string};

interface Conversation {
  id: string;
  subject: string;
  customer: string;
  company: string;
  email: string;
  tone: Tone;
  channel: 'email' | 'chat';
  /** Minutes until a reply is due; negative once overdue; null when replied. */
  due: number | null;
  /** The promise the deadline was set from, in minutes. */
  target: number;
  assignee: AgentId | null;
  status: Status;
  last: string;
  tags: string[];
  followers: AgentId[];
  facts: [string, string][];
  thread: Entry[];
}

const CONVERSATIONS: Conversation[] = [
  {
    id: 'export',
    subject: 'CSV export stops at 10,000 rows',
    customer: 'Nadia Brandt',
    company: 'Fernhill Analytics',
    email: 'nadia@fernhill.example',
    tone: 'teal',
    channel: 'email',
    due: 52,
    target: 240,
    assignee: 'alex',
    status: 'open',
    last: '8:47 AM',
    tags: ['Exports', 'Bug'],
    followers: ['alex', 'priya'],
    facts: [['Plan', 'Business, 48 seats'], ['Customer since', 'March 2024'], ['Conversations', '6 in the last year'], ['Local time', '6:30 PM in Berlin']],
    thread: [
      {id: 'e1', kind: 'customer', when: 'Tue 4:12 PM', text: ['Hi, our monthly export stops at exactly 10,000 rows. The dashboard says there are 23,418. I tried twice, in Chrome and in Safari, with the same result.', 'We send this file to our auditors, so it has to be complete.']},
      {id: 'e2', kind: 'event', by: 'maya', when: 'Tue 4:20 PM', text: 'assigned this to Alex'},
      {id: 'e3', kind: 'agent', by: 'alex', when: 'Tue 4:41 PM', text: ['Hi Nadia, thank you for checking two browsers. I can see both exports in our logs and they stop at the same row, so this is on our side.', 'I am raising it with our data team now. When do your auditors need the file?']},
      {id: 'e4', kind: 'note', by: 'priya', when: 'Wed 11:08 AM', text: ['The new export service caps files at 10,000 rows by mistake. The fix ships Friday. Until then we can run the full export by hand, and it takes about 5 minutes. @Alex send me the workspace ID.']},
      {id: 'e5', kind: 'customer', when: 'Today 8:47 AM', text: ['The auditors need it by the end of today, Berlin time. Is there any way to get the full file before then?']},
    ],
  },
  {
    id: 'refund',
    subject: 'Refund for order 48122 has not arrived',
    customer: 'Riley Moss',
    company: 'Northpine',
    email: 'riley.moss@northpine.example',
    tone: 'yellow',
    channel: 'email',
    due: 18,
    target: 60,
    assignee: null,
    status: 'open',
    last: '8:52 AM',
    tags: ['Billing'],
    followers: ['sam'],
    facts: [['Plan', 'Starter, 3 seats'], ['Order', '48122, $240.00'], ['Refund started', 'June 19'], ['Conversations', '2 in the last year']],
    thread: [
      {id: 'r1', kind: 'customer', when: 'Today 8:52 AM', text: ['It has been nine business days since you confirmed the refund for order 48122 and nothing has reached my card.', 'Could you check whether it was sent, and to which card?']},
    ],
  },
  {
    id: 'sso',
    subject: 'Locked out after the SSO change',
    customer: 'Omar Vance',
    company: 'Kestrel Credit Union',
    email: 'omar.vance@kestrel.example',
    tone: 'orange',
    channel: 'chat',
    due: -12,
    target: 60,
    assignee: 'sam',
    status: 'open',
    last: '8:18 AM',
    tags: ['Sign-in', 'Urgent'],
    followers: ['sam', 'maya'],
    facts: [['Plan', 'Enterprise, 310 seats'], ['Customer since', 'August 2022'], ['Account manager', 'Lena Fischer'], ['Local time', '11:30 AM in Chicago']],
    thread: [
      {id: 's1', kind: 'customer', when: 'Today 8:18 AM', text: ['We moved to a new identity provider last night and now nobody on the branch team can sign in. That is 40 people.']},
      {id: 's2', kind: 'event', by: 'sam', when: 'Today 8:24 AM', text: 'picked this up'},
      {id: 's3', kind: 'note', by: 'sam', when: 'Today 9:02 AM', text: ['Their new certificate was uploaded without the end line. I am asking identity whether we can fix it for them.']},
    ],
  },
  {
    id: 'vat',
    subject: 'VAT number is missing from invoices',
    customer: 'Lucía Ferrer',
    company: 'Taller Norte',
    email: 'lucia@tallernorte.example',
    tone: 'green',
    channel: 'email',
    due: 104,
    target: 240,
    assignee: null,
    status: 'open',
    last: '7:14 AM',
    tags: ['Billing'],
    followers: [],
    facts: [['Plan', 'Business, 12 seats'], ['Customer since', 'January 2026'], ['Conversations', 'First one']],
    thread: [
      {id: 'v1', kind: 'customer', when: 'Today 7:14 AM', text: ['Our VAT number is in the billing settings but does not appear on the May and June invoices. Our accountant cannot accept them without it.', 'Can you reissue both?']},
    ],
  },
  {
    id: 'workspace',
    subject: 'Adding a second workspace for our agency',
    customer: 'Grace Lin',
    company: 'Studio Lin',
    email: 'grace@studiolin.example',
    tone: 'pink',
    channel: 'email',
    due: 171,
    target: 240,
    assignee: 'alex',
    status: 'open',
    last: '8:21 AM',
    tags: ['Plans'],
    followers: ['alex'],
    facts: [['Plan', 'Business, 9 seats'], ['Customer since', 'October 2025'], ['Conversations', '3 in the last year']],
    thread: [
      {id: 'w1', kind: 'customer', when: 'Today 8:21 AM', text: ['We would like to keep client work apart from our own. Can one account hold two workspaces, and do we pay for each person twice?']},
    ],
  },
  {
    id: 'keys',
    subject: 'How long do old API keys keep working?',
    customer: 'Tom Barrett',
    company: 'Crestline',
    email: 'tom@crestline.example',
    tone: 'cyan',
    channel: 'email',
    due: 211,
    target: 240,
    assignee: 'maya',
    status: 'open',
    last: '9:01 AM',
    tags: ['API'],
    followers: ['maya'],
    facts: [['Plan', 'Enterprise, 85 seats'], ['Customer since', 'May 2023'], ['Conversations', '11 in the last year']],
    thread: [
      {id: 'k1', kind: 'customer', when: 'Today 9:01 AM', text: ['If we rotate our keys from the dashboard, how long do the old ones keep working? We need to update four services and cannot do them at the same moment.']},
    ],
  },
  {
    id: 'webhooks',
    subject: 'Webhook retries arrive out of order',
    customer: 'Ibrahim Sall',
    company: 'Portside Freight',
    email: 'ibrahim@portside.example',
    tone: 'purple',
    channel: 'chat',
    due: null,
    target: 60,
    assignee: 'priya',
    status: 'waiting',
    last: '9:12 AM',
    tags: ['API'],
    followers: ['priya'],
    facts: [['Plan', 'Business, 22 seats'], ['Customer since', 'June 2025'], ['Conversations', '4 in the last year']],
    thread: [
      {id: 'h1', kind: 'customer', when: 'Today 8:40 AM', text: ['Retries for the same order sometimes arrive before the first attempt. Is there a way to tell them apart?']},
      {id: 'h2', kind: 'agent', by: 'priya', when: 'Today 9:12 AM', text: ['Yes. Each delivery carries an attempt number in its header, and the event ID stays the same. Could you send me one event ID so I can check the order on our side?']},
    ],
  },
  {
    id: 'themes',
    subject: 'Dark mode for shared dashboards',
    customer: 'Ana Petrov',
    company: 'Lumen Dental',
    email: 'ana@lumendental.example',
    tone: 'blue',
    channel: 'email',
    due: null,
    target: 240,
    assignee: 'priya',
    status: 'closed',
    last: 'Yesterday',
    tags: ['Dashboards'],
    followers: [],
    facts: [['Plan', 'Starter, 5 seats'], ['Customer since', 'April 2026']],
    thread: [
      {id: 't1', kind: 'customer', when: 'Wed 2:02 PM', text: ['Do shared dashboards follow the viewer’s theme? Ours always open in light mode.']},
      {id: 't2', kind: 'agent', by: 'priya', when: 'Wed 2:30 PM', text: ['They do now. The owner can choose “Match viewer” in the share menu.']},
      {id: 't3', kind: 'event', by: 'priya', when: 'Wed 2:31 PM', text: 'closed this'},
    ],
  },
];

/** Teammates who are in a conversation right now. */
const PRESENCE: Record<string, {agent: AgentId; draft?: string}> = {
  export: {agent: 'maya', draft: 'Hi Nadia, we can run the full export for you by hand today. Could you'},
  sso: {agent: 'sam', draft: 'Hi Omar, we found the problem with'},
  vat: {agent: 'priya'},
};

const SAVED_REPLIES = [
  {name: 'Looking into it', text: 'Thank you for the details. I am looking into this now and will write again within the hour, even if I do not have the full answer yet.'},
  {name: 'Manual export', text: 'We can run the full export for you by hand today. Could you confirm the workspace name and the month you need? You will get a download link that stays active for 7 days.'},
  {name: 'Refund timing', text: 'The refund left our account on the date below. Banks usually post it within 5 to 10 business days.'},
];
const ALL_TAGS = ['API', 'Billing', 'Bug', 'Dashboards', 'Exports', 'Plans', 'Sign-in', 'Urgent'];
const NOW = 'Today 9:30 AM';

type Urgency = 'late' | 'soon' | 'watch' | 'fine';
const urgencyOf = (due: number): Urgency => (due <= 0 ? 'late' : due <= 30 ? 'soon' : due <= 90 ? 'watch' : 'fine');
function shortDuration(minutes: number): string {
  const m = Math.abs(minutes);
  return m >= 60 ? \`\${Math.floor(m / 60)}h \${String(m % 60).padStart(2, '0')}m\` : \`\${m}m\`;
}
/** Clock time a given number of minutes after 9:30 AM. */
function clockAfter(minutes: number): string {
  const total = 9 * 60 + 30 + minutes;
  const h = Math.floor(total / 60);
  return \`\${h % 12 || 12}:\${String(total % 60).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
}

// ============= STYLES =============

const ONE_PANE = '@media (max-width: 799px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/**
 * Harbor's petrol blue and its note amber, scoped to this page. Both schemes
 * live here as custom properties because the StyleX build step does not keep
 * light-dark() inside rules.
 */
const theme = {
  '--color-accent': 'light-dark(#0B6078, #7CCDE4)',
  '--color-text-accent': 'light-dark(#0B6078, #7CCDE4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06252F)',
  '--color-accent-muted': 'light-dark(rgba(11, 96, 120, 0.09), rgba(124, 205, 228, 0.15))',
  '--harbor-side': 'light-dark(#F4F8F9, #17191B)',
  '--harbor-ours': 'light-dark(#EDF5F7, #20292D)',
  '--harbor-note': 'light-dark(#FFF6DC, #2F2917)',
  '--harbor-note-edge': 'light-dark(#EBD79B, #57491F)',
  '--harbor-note-ink': 'light-dark(#7A4E00, #F0CE6B)',
  '--harbor-late': 'light-dark(#C8142F, #FF7E8B)',
  '--harbor-watch': 'light-dark(#B36B00, #F2C04A)',
  '--harbor-fine': 'light-dark(#1B7F4B, #62CF93)',
} as CSSProperties;
const URGENCY_COLOR: Record<Urgency, string> = {late: 'var(--harbor-late)', soon: 'var(--harbor-late)', watch: 'var(--harbor-watch)', fine: 'var(--harbor-fine)'};

const pulse = stylex.keyframes({'0%': {transform: 'scale(1)', opacity: 0.7}, '100%': {transform: 'scale(2.4)', opacity: 0}});
const blink = stylex.keyframes({'0%': {opacity: 0.25}, '40%': {opacity: 1}, '100%': {opacity: 0.25}});

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  column: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},

  // ---- queue ----
  queue: {backgroundColor: 'var(--harbor-side)'},
  queueHead: {display: 'flex', alignItems: 'center', gap: 10, height: 60, flexShrink: 0, paddingInline: 16},
  mark: {width: 28, height: 28, flexShrink: 0},
  queueTools: {display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0, paddingInline: 12, paddingBottom: 10},
  queueList: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 8, paddingBottom: 12},
  row: {position: 'relative', display: 'block', width: '100%', boxSizing: 'border-box', paddingBlock: 10, paddingInline: 10, marginBottom: 2, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowOn: {backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-surface)'}, boxShadow: '0 0 0 1px var(--color-border), 0 1px 3px var(--color-shadow)'},
  rowLine: {display: 'flex', alignItems: 'center', gap: 8},
  rowSubject: {marginTop: 1, fontWeight: 600},
  rowFoot: {display: 'flex', alignItems: 'center', gap: 6, height: 22, marginTop: 5, fontSize: '0.75rem'},
  sla: {display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  inked: (color: string) => ({color}),
  ring: {width: 14, height: 14, flexShrink: 0, transform: 'rotate(-90deg)'},
  unassigned: {display: 'inline-flex', alignItems: 'center', height: 20, paddingInline: 8, borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', color: 'var(--color-text-secondary)', fontSize: '0.6875rem', fontWeight: 500},
  closedToggle: {display: 'flex', alignItems: 'center', gap: 6, width: '100%', height: 32, marginTop: 6, paddingInline: 10, borderRadius: 'var(--radius-inner)', color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 600, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  chevron: {display: 'inline-flex', transitionProperty: 'transform', transitionDuration: {default: '150ms', [CALM]: '0ms'}},
  chevronShut: {transform: 'rotate(-90deg)'},

  // ---- team load ----
  load: {flexShrink: 0, padding: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  loadGrid: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4},
  loadCell: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, paddingBlock: 8, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  loadCellOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  pips: {display: 'flex', gap: 3, height: 5},
  pip: {width: 9, height: 5, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-border-emphasized)'},
  pipOn: {backgroundColor: 'var(--color-accent)'},

  // ---- presence ----
  presence: {position: 'relative', display: 'inline-flex', flexShrink: 0},
  presenceDot: {position: 'absolute', insetInlineEnd: -2, bottom: -2, width: 8, height: 8, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--harbor-fine)', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  presenceWave: {position: 'absolute', inset: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--harbor-fine)', animationName: {default: pulse, [CALM]: 'none'}, animationDuration: '1.8s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-out', opacity: {default: 1, [CALM]: 0}},
  here: {display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--color-text-secondary)', fontWeight: 500},
  hereDot: {width: 6, height: 6, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--harbor-fine)'},

  // ---- conversation ----
  head: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, minHeight: 60, boxSizing: 'border-box', paddingBlock: 10, paddingInlineStart: {default: 24, [ONE_PANE]: 6}, paddingInlineEnd: {default: 16, [ONE_PANE]: 8}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  dueBar: {display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, height: 36, paddingInline: {default: 24, [ONE_PANE]: 16}, fontSize: '0.8125rem', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  dueTrack: {position: 'relative', flexGrow: 1, maxWidth: 220, height: 5, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-border-emphasized)', overflow: 'hidden'},
  dueText: {fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  dueFill: (percent: number, color: string) => ({display: 'block', width: \`\${percent}%\`, height: '100%', borderRadius: 'var(--radius-full)', backgroundColor: color}),
  stream: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  streamInner: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 18, minHeight: '100%', maxWidth: 900, boxSizing: 'border-box', paddingInline: {default: 24, [ONE_PANE]: 14}, paddingBlock: 20},
  entry: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 12},
  byline: {display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 3},
  bubble: {paddingBlock: 12, paddingInline: 14, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--harbor-ours)'},
  note: {paddingBlock: 12, paddingInline: 14, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--harbor-note)', boxShadow: 'inset 0 0 0 1px var(--harbor-note-edge)'},
  private: {display: 'inline-flex', alignItems: 'center', gap: 4, marginInlineStart: 'auto', color: 'var(--harbor-note-ink)', fontSize: '0.75rem', fontWeight: 500},
  para: {margin: 0, fontSize: {default: '0.9375rem', [ONE_PANE]: '1rem'}, lineHeight: '23px', textWrap: 'pretty', whiteSpace: 'pre-line'},
  paraGap: {marginTop: 10},
  mention: {color: 'var(--harbor-note-ink)', fontWeight: 600},
  event: {display: 'flex', alignItems: 'center', gap: 8, paddingInlineStart: 7, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  eventDot: {width: 18, height: 18, display: 'grid', placeItems: 'center', marginInlineEnd: 11},

  // ---- collision strip ----
  strip: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginInline: {default: 24, [ONE_PANE]: 10}, paddingBlock: 9, paddingInlineStart: 12, paddingInlineEnd: 8, borderStartStartRadius: 'var(--radius-element)', borderStartEndRadius: 'var(--radius-element)', backgroundColor: 'var(--harbor-side)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  stripText: {flexGrow: 1, flexBasis: 200, minWidth: 0},
  dots: {display: 'inline-flex', gap: 3, marginInlineStart: 5},
  dot: {width: 4, height: 4, borderRadius: 'var(--radius-full)', backgroundColor: 'currentColor', animationName: {default: blink, [CALM]: 'none'}, animationDuration: '1.2s', animationIterationCount: 'infinite'},
  delay: (ms: number) => ({animationDelay: \`\${ms}ms\`}),

  // ---- composer ----
  composer: {position: 'relative', flexShrink: 0, marginInline: {default: 24, [ONE_PANE]: 10}, marginBottom: {default: 20, [ONE_PANE]: 10}, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized)', ':focus-within': '0 0 0 1.5px var(--color-accent)'}},
  composerJoined: {borderStartStartRadius: 0, borderStartEndRadius: 0},
  composerNote: {backgroundColor: 'var(--harbor-note)', boxShadow: {default: '0 0 0 1px var(--harbor-note-edge)', ':focus-within': '0 0 0 1.5px var(--harbor-note-ink)'}},
  modes: {display: 'flex', alignItems: 'center', gap: 4, paddingInline: 8, paddingTop: 8},
  modeTab: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, paddingInline: 10, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', fontSize: '0.8125rem', fontWeight: 600, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  modeReplyOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-accent)'},
  modeNoteOn: {backgroundColor: {default: 'var(--harbor-note-edge)', ':hover': 'var(--harbor-note-edge)'}, color: 'var(--harbor-note-ink)'},
  to: {marginInlineStart: 'auto', paddingInlineEnd: 8},
  field: {display: 'block', width: '100%', boxSizing: 'border-box', minHeight: 64, maxHeight: 200, paddingBlock: 10, paddingInline: 16, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [ONE_PANE]: '1rem'}, lineHeight: '23px', '::placeholder': {color: 'var(--color-text-secondary)'}},
  composerFoot: {display: 'flex', alignItems: 'center', gap: 4, paddingInline: 8, paddingBottom: 8},
  mentions: {position: 'absolute', insetInlineStart: 12, bottom: 'calc(100% + 6px)', zIndex: 2, width: 220, padding: 6, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-popover)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-high)'},
  mentionRow: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: 36, paddingInline: 8, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', ':focus-visible': 'var(--color-overlay-hover)'}},

  // ---- case panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 22, padding: 20, boxSizing: 'border-box', minHeight: '100%', overflowY: 'auto', backgroundColor: 'var(--harbor-side)'},
  panelInDrawer: {padding: 0, paddingTop: 4, backgroundColor: 'transparent'},
  person: {display: 'flex', alignItems: 'center', gap: 12},
  controls: {display: 'flex', flexDirection: 'column', gap: 14},
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28, marginBottom: 6, fontWeight: 600},
  fact: {display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr)', columnGap: 8, paddingBlock: 4, fontSize: '0.8125rem'},
  tags: {display: 'flex', flexWrap: 'wrap', gap: 6},
  tag: {display: 'inline-flex', alignItems: 'center', height: 26, paddingInlineStart: 10, paddingInlineEnd: 4, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-accent)', fontSize: '0.75rem', fontWeight: 500},
  tagX: {display: 'grid', placeItems: 'center', width: 18, height: 18, marginInlineStart: 3, borderRadius: 'var(--radius-full)', opacity: {default: 0.65, ':hover': 1}, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'}},
  followers: {display: 'flex', flexWrap: 'wrap', gap: 6},
  timeline: {listStyle: 'none', margin: 0, padding: 0},
  timelineRow: {position: 'relative', paddingInlineStart: 18, paddingBottom: 12, fontSize: '0.8125rem', lineHeight: '18px', '::before': {content: '""', position: 'absolute', insetInlineStart: 2, top: 6, width: 7, height: 7, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-border-emphasized)'}, '::after': {content: '""', position: 'absolute', insetInlineStart: 5, top: 17, bottom: -2, width: 1, backgroundColor: 'var(--color-border)'}},
  timelineLast: {'::after': {display: 'none'}},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function Face({name, tone, size = 32}: {name: string; tone: Tone; size?: 16 | 20 | 24 | 32 | 40}) {
  return <Avatar name={name} size={size} alt="" style={{'--color-neutral': \`var(--color-background-\${tone})\`, '--color-text-secondary': \`var(--color-text-\${tone})\`} as CSSProperties} />;
}
const AgentFace = ({id, size}: {id: AgentId; size?: 16 | 20 | 24 | 32 | 40}) => <Face {...AGENTS[id]} size={size} />;

function HarborMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" style={{fill: 'var(--color-accent)'}} />
      <path d="M14 5.5 21 16H7z" style={{fill: 'var(--color-on-accent)'}} />
      <path d="M5.5 20.5c2.1 0 2.1 1.6 4.250 1.6s2.1-1.6 4.250-1.6 2.1 1.6 4.250 1.6 2.1-1.6 4.250-1.6" fill="none" strokeWidth="2" strokeLinecap="round" style={{stroke: 'var(--color-on-accent)'}} opacity="0.7" />
    </svg>
  );
}

/** Time left against the promise: the ring drains, then turns solid when late. */
function SlaClock({due, target}: {due: number | null; target: number}) {
  if (due === null) {
    return (
      <span {...stylex.props(s.sla, s.secondary)}>
        <Icon icon={CheckIcon} size="xsm" color="inherit" />
        Replied
      </span>
    );
  }
  const urgency = urgencyOf(due);
  const color = URGENCY_COLOR[urgency];
  const share = due <= 0 ? 1 : Math.min(1, due / target);
  const length = 2 * Math.PI * 5;
  return (
    <span {...stylex.props(s.sla, s.inked(color))}>
      <svg viewBox="0 0 14 14" aria-hidden="true" {...stylex.props(s.ring)}>
        <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
        <circle cx="7" cy="7" r="5" fill={due <= 0 ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" strokeDasharray={\`\${length * share} \${length}\`} />
      </svg>
      {due <= 0 ? \`\${shortDuration(due)} late\` : \`\${shortDuration(due)} left\`}
    </span>
  );
}

function PresenceFace({agent, size, isLive}: {agent: AgentId; size: 20 | 24 | 32; isLive: boolean}) {
  return (
    <span {...stylex.props(s.presence)}>
      <AgentFace id={agent} size={size} />
      <span {...stylex.props(s.presenceDot)}>{isLive && <span {...stylex.props(s.presenceWave)} />}</span>
    </span>
  );
}

function QueueRow({c, isOn, onOpen}: {c: Conversation; isOn: boolean; onOpen: () => void}) {
  const visitor = c.status === 'closed' ? undefined : PRESENCE[c.id];
  return (
    <Tap xstyle={[s.row, isOn && s.rowOn]} aria-current={isOn ? 'true' : undefined} onClick={onOpen}>
      <div {...stylex.props(s.rowLine)}>
        <Icon icon={c.channel === 'chat' ? MessageCircleIcon : MailIcon} size="xsm" color="secondary" label={c.channel === 'chat' ? 'Chat' : 'Email'} />
        <span {...stylex.props(s.grow, s.truncate, s.secondary)}>{c.customer}, {c.company}</span>
        <span {...stylex.props(s.small)}>{c.last}</span>
      </div>
      <div {...stylex.props(s.rowSubject, s.truncate)}>{c.subject}</div>
      <div {...stylex.props(s.rowFoot)}>
        <SlaClock due={c.due} target={c.target} />
        <span {...stylex.props(s.grow)} />
        {visitor && visitor.agent !== c.assignee && (
          <span {...stylex.props(s.here)}>
            <span {...stylex.props(s.hereDot)} />
            {firstName(AGENTS[visitor.agent].name)} is here
          </span>
        )}
        {c.assignee ? <AgentFace id={c.assignee} size={20} /> : <span {...stylex.props(s.unassigned)}>Unassigned</span>}
      </div>
    </Tap>
  );
}

function withMentions(text: string): ReactNode {
  return text.split(/(@[A-Z][a-z]+)/).map((part, i) => (part.startsWith('@') ? <span key={i} {...stylex.props(s.mention)}>{part}</span> : part));
}

function EntryView({entry, conversation}: {entry: Entry; conversation: Conversation}) {
  if (entry.kind === 'event') {
    return (
      <div {...stylex.props(s.event)}>
        <span {...stylex.props(s.eventDot)}>{entry.by ? <AgentFace id={entry.by} size={16} /> : <Icon icon={RotateCcwIcon} size="xsm" color="inherit" />}</span>
        <span>{entry.by ? agentName(entry.by) : 'Harbor'} {entry.text}</span>
        <span {...stylex.props(s.small)}>{entry.when}</span>
      </div>
    );
  }
  const paragraphs = entry.text.map((line, i) => <p key={i} {...stylex.props(s.para, i > 0 && s.paraGap)}>{entry.kind === 'note' ? withMentions(line) : line}</p>);
  const isCustomer = entry.kind === 'customer';
  return (
    <article {...stylex.props(s.entry)}>
      {isCustomer ? <Face name={conversation.customer} tone={conversation.tone} /> : <AgentFace id={entry.by} />}
      <div {...stylex.props(isCustomer ? undefined : entry.kind === 'note' ? s.note : s.bubble)}>
        <div {...stylex.props(s.byline)}>
          <span style={{fontWeight: 600}}>{isCustomer ? conversation.customer : agentName(entry.by)}</span>
          <span {...stylex.props(s.small)}>{entry.when}</span>
          {entry.kind === 'note' && (
            <span {...stylex.props(s.private)}>
              <Icon icon={LockIcon} size="xsm" color="inherit" />
              Team only
            </span>
          )}
        </div>
        {paragraphs}
      </div>
    </article>
  );
}

function TeamLoad({conversations, focus, onFocus}: {conversations: Conversation[]; focus: AgentId | null; onFocus: (id: AgentId | null) => void}) {
  return (
    <div {...stylex.props(s.load)}>
      <div {...stylex.props(s.loadGrid)} role="group" aria-label="Open conversations by teammate">
        {AGENT_IDS.map(id => {
          const count = conversations.filter(c => c.assignee === id && c.status !== 'closed').length;
          return (
            <Tap key={id} xstyle={[s.loadCell, focus === id && s.loadCellOn]} aria-pressed={focus === id} title={\`\${AGENTS[id].name}: \${count} open\`} onClick={() => onFocus(focus === id ? null : id)}>
              <AgentFace id={id} size={24} />
              <span {...stylex.props(s.small)}>{firstName(agentName(id))}, {count}</span>
              <span {...stylex.props(s.pips)}>
                {[0, 1, 2, 3].map(i => <span key={i} {...stylex.props(s.pip, i < count && s.pipOn)} />)}
              </span>
            </Tap>
          );
        })}
      </div>
    </div>
  );
}

// ============= PAGE =============

type View = 'all' | 'mine' | 'unassigned';
type ComposeMode = 'reply' | 'note';

export default function SharedTeamInbox() {
  const isPanelHidden = useMediaQuery('(max-width: 1199px)');
  const isOnePane = useMediaQuery('(max-width: 799px)');
  const showToast = useToast();

  const [conversations, setConversations] = useState(CONVERSATIONS);
  const [view, setView] = useState<View>('all');
  const [query, setQuery] = useState('');
  const [teammate, setTeammate] = useState<AgentId | null>(null);
  const [isClosedOpen, setIsClosedOpen] = useState(false);
  const [selectedId, setSelectedId] = useState('export');
  const [isReading, setIsReading] = useState(true);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [handled, setHandled] = useState<string[]>([]);

  const [mode, setMode] = useState<ComposeMode>('reply');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState<null | {close: boolean}>(null);

  const stream = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const c = conversations.find(x => x.id === selectedId)!;
  const draftKey = \`\${c.id}:\${mode}\`;
  const text = drafts[draftKey] ?? '';
  const setText = (value: string) => setDrafts(all => ({...all, [draftKey]: value}));
  const visitor = c.status !== 'closed' && !handled.includes(c.id) ? PRESENCE[c.id] : undefined;
  const rival = visitor?.draft ? visitor : undefined;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations
      .filter(x => (view === 'mine' ? x.assignee === ME : view === 'unassigned' ? x.assignee === null : true))
      .filter(x => !teammate || x.assignee === teammate)
      .filter(x => !q || \`\${x.subject} \${x.customer} \${x.company} \${x.tags.join(' ')}\`.toLowerCase().includes(q))
      .sort((a, b) => (a.due ?? 1e6) - (b.due ?? 1e6));
  }, [conversations, view, teammate, query]);
  const active = matches.filter(x => x.status !== 'closed');
  const closed = matches.filter(x => x.status === 'closed');
  const open = conversations.filter(x => x.status !== 'closed');

  useEffect(() => {
    const box = stream.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [selectedId, c.thread.length, isReading]);
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = \`\${Math.min(200, el.scrollHeight)}px\`;
  }, [text, draftKey, isReading]);

  const update = (id: string, change: Partial<Conversation>, event?: string) =>
    setConversations(list =>
      list.map(x =>
        x.id === id
          ? {...x, ...change, thread: event ? [...(change.thread ?? x.thread), {id: \`\${id}-\${x.thread.length + 1}-\${event}\`, kind: 'event', by: ME, when: NOW, text: event}] : change.thread ?? x.thread}
          : x,
      ),
    );
  const assign = (who: AgentId | null) => {
    if (who === c.assignee) return;
    update(c.id, {assignee: who}, who === null ? 'removed the assignee' : who === ME ? 'took this conversation' : \`assigned this to \${firstName(AGENTS[who].name)}\`);
  };
  const openConversation = (id: string) => {
    setSelectedId(id);
    setIsReading(true);
    setMode('reply');
  };
  const setStatus = (status: Status) => {
    if (status === c.status) return;
    update(c.id, {status, due: status === 'open' ? c.due : null}, status === 'closed' ? 'closed this' : status === 'open' ? 'reopened this' : 'is waiting for the customer');
  };
  const offerUndo = (body: string, before: Conversation[], restore?: () => void) => {
    const dismiss = showToast({
      body,
      autoHideDuration: 8000,
      uniqueID: 'harbor',
      endContent: <Button label="Undo" size="sm" onClick={() => { setConversations(before); restore?.(); dismiss(); }} />,
    });
  };

  const submit = (close: boolean, isConfirmed = false) => {
    const body = text.trim();
    if (!body) return;
    const paragraphs = body.split(/\\n{2,}/);
    if (mode === 'note') {
      const named = AGENT_IDS.filter(id => body.includes(\`@\${firstName(AGENTS[id].name)}\`));
      update(c.id, {
        thread: [...c.thread, {id: \`\${c.id}-note-\${c.thread.length}\`, kind: 'note', by: ME, when: NOW, text: paragraphs}],
        followers: [...new Set([...c.followers, ...named])],
      });
      setText('');
      return;
    }
    if (rival && !isConfirmed) return setAsk({close});
    const before = conversations;
    update(
      c.id,
      {
        thread: [...c.thread, {id: \`\${c.id}-reply-\${c.thread.length}\`, kind: 'agent', by: ME, when: NOW, text: paragraphs}],
        due: null,
        status: close ? 'closed' : 'waiting',
        assignee: c.assignee ?? ME,
        last: '9:30 AM',
      },
      close ? 'closed this' : undefined,
    );
    setHandled(list => [...list, c.id]);
    setText('');
    offerUndo(close ? \`Sent to \${c.customer} and closed\` : \`Sent to \${c.customer}\`, before, () => {
      setHandled(list => list.filter(id => id !== c.id));
      setText(body);
    });
  };
  const leaveToRival = () => {
    if (!rival) return;
    const before = conversations;
    update(c.id, {assignee: rival.agent}, \`left this to \${firstName(AGENTS[rival.agent].name)}\`);
    setHandled(list => [...list, c.id]);
    const next = active.find(x => x.id !== c.id && x.assignee !== rival.agent);
    offerUndo(\`\${firstName(AGENTS[rival.agent].name)} has this one now\`, before, () => {
      setHandled(list => list.filter(id => id !== c.id));
      openConversation(c.id);
    });
    if (next && !isOnePane) openConversation(next.id);
  };
  const mentionQuery = mode === 'note' ? /@([A-Za-z]*)$/.exec(text)?.[1] : undefined;
  const mentionList = mentionQuery === undefined ? [] : AGENT_IDS.filter(id => id !== ME && AGENTS[id].name.toLowerCase().startsWith(mentionQuery.toLowerCase()) && AGENTS[id].name.split(' ')[0].toLowerCase() !== mentionQuery.toLowerCase());
  const mention = (id: AgentId) => {
    setText(text.replace(/@[A-Za-z]*$/, \`@\${firstName(AGENTS[id].name)} \`));
    field.current?.focus();
  };

  const queue = (
    <div {...stylex.props(s.column, s.queue)}>
      <header {...stylex.props(s.queueHead)}>
        <HarborMark />
        <div {...stylex.props(s.grow)}>
          <Heading level={1} style={{fontSize: '1rem', lineHeight: '20px'}}>Harbor</Heading>
          <div {...stylex.props(s.small, s.truncate)}>help@brightpath.example</div>
        </div>
      </header>
      <div {...stylex.props(s.queueTools)}>
        <TextInput label="Search conversations" isLabelHidden startIcon={SearchIcon} placeholder="Search" value={query} onChange={setQuery} hasClear />
        <SegmentedControl label="Queue" size="sm" value={view} onChange={value => { setView(value as View); setTeammate(null); }}>
          <SegmentedControlItem value="all" label={\`All \${open.length}\`} />
          <SegmentedControlItem value="mine" label={\`Mine \${open.filter(x => x.assignee === ME).length}\`} />
          <SegmentedControlItem value="unassigned" label={\`Unassigned \${open.filter(x => x.assignee === null).length}\`} />
        </SegmentedControl>
      </div>
      <nav aria-label="Conversations, most urgent first" {...stylex.props(s.queueList)}>
        {active.map(x => <QueueRow key={x.id} c={x} isOn={!isOnePane && x.id === selectedId} onOpen={() => openConversation(x.id)} />)}
        {active.length === 0 && (
          <EmptyState
            isCompact
            style={{paddingBlock: 40}}
            icon={<Icon icon={InboxIcon} size="lg" color="secondary" />}
            title={query ? \`Nothing matches “\${query.trim()}”\` : teammate ? \`\${firstName(agentName(teammate))} has nothing open\` : view === 'unassigned' ? 'Everything has an owner' : 'Nothing is waiting'}
            description={query ? 'Try a name, a company or a tag.' : 'New conversations appear here.'}
            actions={query || teammate ? <Button size="sm" label="Clear filters" onClick={() => { setQuery(''); setTeammate(null); }} /> : undefined}
          />
        )}
        {closed.length > 0 && (
          <>
            <Tap xstyle={s.closedToggle} aria-expanded={isClosedOpen} onClick={() => setIsClosedOpen(!isClosedOpen)}>
              <span {...stylex.props(s.chevron, !isClosedOpen && s.chevronShut)}><Icon icon={ChevronDownIcon} size="xsm" color="inherit" /></span>
              Closed {closed.length}
            </Tap>
            {isClosedOpen && closed.map(x => <QueueRow key={x.id} c={x} isOn={!isOnePane && x.id === selectedId} onOpen={() => openConversation(x.id)} />)}
          </>
        )}
      </nav>
      <TeamLoad conversations={conversations} focus={teammate} onFocus={id => { setTeammate(id); setView('all'); }} />
    </div>
  );

  const history = c.thread.filter((e): e is Extract<Entry, {kind: 'event'}> => e.kind === 'event').reverse();
  const panel = (isInDrawer: boolean) => (
    <div {...stylex.props(s.panel, isInDrawer && s.panelInDrawer)}>
      <div {...stylex.props(s.person)}>
        <Face name={c.customer} tone={c.tone} size={40} />
        <div {...stylex.props(s.grow)}>
          <div {...stylex.props(s.truncate)} style={{fontWeight: 600}}>{c.customer}</div>
          <div {...stylex.props(s.small, s.truncate)}>{c.email}</div>
        </div>
      </div>
      <div {...stylex.props(s.controls)}>
        <Selector
          label="Assignee"
          value={c.assignee ?? 'none'}
          onChange={value => assign(value === 'none' ? null : (value as AgentId))}
          options={[...AGENT_IDS.map(id => ({value: id, label: id === ME ? \`\${AGENTS[id].name} (you)\` : AGENTS[id].name})), {value: 'none', label: 'Unassigned'}]}
        />
        <SegmentedControl label="Status" size="sm" layout="fill" value={c.status} onChange={value => setStatus(value as Status)}>
          <SegmentedControlItem value="open" label="Open" />
          <SegmentedControlItem value="waiting" label="Waiting" />
          <SegmentedControlItem value="closed" label="Closed" />
        </SegmentedControl>
      </div>
      <section aria-label="Customer">
        <div {...stylex.props(s.sectionHead)}>{c.company}</div>
        {c.facts.map(([name, value]) => (
          <div key={name} {...stylex.props(s.fact)}>
            <span {...stylex.props(s.secondary)}>{name}</span>
            <span>{value}</span>
          </div>
        ))}
      </section>
      <section aria-label="Tags">
        <div {...stylex.props(s.sectionHead)}>
          Tags
          <DropdownMenu
            button={{label: 'Add a tag', isIconOnly: true, size: 'sm', variant: 'ghost', icon: <Icon icon={PlusIcon} size="sm" />}}
            hasChevron={false}
            alignment="end"
            items={ALL_TAGS.filter(t => !c.tags.includes(t)).map(t => ({label: t, onClick: () => update(c.id, {tags: [...c.tags, t]})}))}
          />
        </div>
        <div {...stylex.props(s.tags)}>
          {c.tags.map(t => (
            <span key={t} {...stylex.props(s.tag)}>
              {t}
              <Tap xstyle={s.tagX} aria-label={\`Remove \${t}\`} onClick={() => update(c.id, {tags: c.tags.filter(x => x !== t)})}>
                <Icon icon={XIcon} size="xsm" color="inherit" />
              </Tap>
            </span>
          ))}
          {c.tags.length === 0 && <span {...stylex.props(s.small)}>No tags yet</span>}
        </div>
      </section>
      <section aria-label="Followers">
        <div {...stylex.props(s.sectionHead)}>
          Followers
          <Button size="sm" variant="ghost" label={c.followers.includes(ME) ? 'Unfollow' : 'Follow'} onClick={() => update(c.id, {followers: c.followers.includes(ME) ? c.followers.filter(x => x !== ME) : [...c.followers, ME]})} />
        </div>
        <div {...stylex.props(s.followers)}>
          {c.followers.map(id => <span key={id} title={agentName(id)}><AgentFace id={id} size={24} /></span>)}
          {c.followers.length === 0 && <span {...stylex.props(s.small)}>Nobody follows this yet</span>}
        </div>
      </section>
      {history.length > 0 && (
        <section aria-label="Activity">
          <div {...stylex.props(s.sectionHead)}>Activity</div>
          <ol {...stylex.props(s.timeline)}>
            {history.map((e, i) => (
              <li key={e.id} {...stylex.props(s.timelineRow, i === history.length - 1 && s.timelineLast)}>
                {e.by ? agentName(e.by) : 'Harbor'} {e.text}
                <div {...stylex.props(s.small)}>{e.when}</div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );

  const urgency = c.due === null ? null : urgencyOf(c.due);
  const conversation = (
    <div {...stylex.props(s.column)}>
      <header {...stylex.props(s.head)}>
        {isOnePane && <IconButton label="Back to queue" size="lg" variant="ghost" icon={<Icon icon={ArrowLeftIcon} />} onClick={() => setIsReading(false)} />}
        <div {...stylex.props(s.grow)}>
          <Heading level={isOnePane ? 1 : 2} maxLines={isOnePane ? 2 : 1} style={{fontSize: '1.0625rem', lineHeight: '22px'}}>{c.subject}</Heading>
          <div {...stylex.props(s.small, s.truncate)}>{c.customer}, {c.company}</div>
        </div>
        {visitor && !isOnePane && <span title={\`\${AGENTS[visitor.agent].name} is viewing this\`} style={{marginInlineEnd: 6}}><PresenceFace agent={visitor.agent} size={24} isLive={false} /></span>}
        {c.assignee === null && <Button label="Take it" variant="primary" icon={<Icon icon={UserPlusIcon} size="sm" color="inherit" />} onClick={() => assign(ME)} />}
        {!isOnePane && (c.status === 'closed' ? <Button label="Reopen" onClick={() => setStatus('open')} /> : <Button label="Close" onClick={() => { const before = conversations; setStatus('closed'); offerUndo('Conversation closed', before); }} />)}
        {isPanelHidden && <IconButton label="Conversation details" size={isOnePane ? 'lg' : 'md'} variant="ghost" icon={<Icon icon={PanelRightOpenIcon} size="sm" />} onClick={() => setIsPanelOpen(true)} />}
      </header>
      {c.due !== null && urgency && (
        <div {...stylex.props(s.dueBar)}>
          <span {...stylex.props(s.dueText, s.inked(URGENCY_COLOR[urgency]))}>
            {c.due <= 0 ? \`Reply is \${shortDuration(c.due)} late\` : \`Reply due in \${shortDuration(c.due)}\`}
          </span>
          <span role="meter" aria-label="Reply time used" aria-valuemin={0} aria-valuemax={c.target} aria-valuenow={Math.min(c.target, c.target - c.due)} {...stylex.props(s.dueTrack)}>
            <span {...stylex.props(s.dueFill(Math.min(100, Math.round(((c.target - c.due) / c.target) * 100)), URGENCY_COLOR[urgency]))} />
          </span>
          <span {...stylex.props(s.small, s.truncate)}>{c.due <= 0 ? 'was' : 'by'} {clockAfter(c.due)}</span>
        </div>
      )}
      <div ref={stream} {...stylex.props(s.stream)}>
        <div {...stylex.props(s.streamInner)}>
          {c.thread.map(entry => <EntryView key={entry.id} entry={entry} conversation={c} />)}
        </div>
      </div>
      {rival && (
        <div role="status" {...stylex.props(s.strip)}>
          <PresenceFace agent={rival.agent} size={24} isLive />
          <div {...stylex.props(s.stripText)}>
            <div style={{fontWeight: 600, fontSize: '0.8125rem', lineHeight: '18px'}}>
              {firstName(AGENTS[rival.agent].name)} is writing a reply
              <span aria-hidden="true" {...stylex.props(s.dots)}>
                {[0, 160, 320].map(ms => <span key={ms} {...stylex.props(s.dot, s.delay(ms))} />)}
              </span>
            </div>
            <div {...stylex.props(s.small, s.truncate)}>{rival.draft}</div>
          </div>
          <Button size="sm" variant="ghost" label={\`Leave it to \${firstName(AGENTS[rival.agent].name)}\`} onClick={leaveToRival} />
          <Button size="sm" label="Take over" onClick={() => { setHandled(list => [...list, c.id]); update(c.id, {assignee: ME}, \`took over from \${firstName(AGENTS[rival.agent].name)}\`); field.current?.focus(); }} />
        </div>
      )}
      <form
        aria-label={mode === 'reply' ? 'Reply' : 'Internal note'}
        onSubmit={event => {
          event.preventDefault();
          submit(false);
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit(false);
          }
        }}
        {...stylex.props(s.composer, rival && s.composerJoined, mode === 'note' && s.composerNote)}>
        {mentionList.length > 0 && (
          <div role="group" aria-label="Mention a teammate" {...stylex.props(s.mentions)}>
            {mentionList.map(id => (
              <Tap key={id} xstyle={s.mentionRow} onClick={() => mention(id)}>
                <AgentFace id={id} size={24} />
                {AGENTS[id].name}
              </Tap>
            ))}
          </div>
        )}
        <div {...stylex.props(s.modes)}>
          <Tap xstyle={[s.modeTab, mode === 'reply' && s.modeReplyOn]} aria-pressed={mode === 'reply'} onClick={() => setMode('reply')}>
            <Icon icon={ReplyIcon} size="xsm" color="inherit" />
            Reply
          </Tap>
          <Tap xstyle={[s.modeTab, mode === 'note' && s.modeNoteOn]} aria-pressed={mode === 'note'} onClick={() => setMode('note')}>
            <Icon icon={LockIcon} size="xsm" color="inherit" />
            Note
          </Tap>
          <span {...stylex.props(s.small, s.truncate, s.to)}>{mode === 'reply' ? \`To \${isOnePane ? c.customer : c.email}\` : 'Only your team sees this'}</span>
        </div>
        <textarea
          ref={field}
          rows={2}
          aria-label={mode === 'reply' ? \`Reply to \${c.customer}\` : 'Note for your team'}
          placeholder={mode === 'reply' ? \`Write to \${firstName(c.customer)}\` : 'Write a note. Type @ to mention someone.'}
          value={text}
          onChange={event => setText(event.target.value)}
          {...stylex.props(s.field)}
        />
        <div {...stylex.props(s.composerFoot)}>
          {mode === 'reply' ? (
            <DropdownMenu
              button={{label: 'Saved replies', isIconOnly: isOnePane, size: 'sm', variant: 'ghost', icon: <Icon icon={MessageSquareTextIcon} size="sm" />}}
              hasChevron={!isOnePane}
              placement="above"
              items={SAVED_REPLIES.map(r => ({label: r.name, onClick: () => { setText(text ? \`\${text}\\n\\n\${r.text}\` : \`Hi \${firstName(c.customer)},\\n\\n\${r.text}\\n\\nAlex\`); field.current?.focus(); }}))}
            />
          ) : (
            <Button size="sm" variant="ghost" label="Mention" icon={<Icon icon={AtSignIcon} size="sm" />} onClick={() => { setText(\`\${text}\${text && !text.endsWith(' ') ? ' ' : ''}@\`); field.current?.focus(); }} />
          )}
          <span {...stylex.props(s.grow)} />
          {mode === 'reply' && <Button size="sm" variant="ghost" label="Send and close" isDisabled={!text.trim()} onClick={() => submit(true)} />}
          <Button size="sm" type="submit" variant="primary" label={mode === 'reply' ? 'Send' : 'Add note'} isDisabled={!text.trim()} tooltip="⌘ Enter" />
        </div>
      </form>
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        padding={0}
        start={isOnePane ? undefined : <LayoutPanel width={324} padding={0} hasDivider isScrollable={false} label="Queue">{queue}</LayoutPanel>}
        content={<LayoutContent padding={0} style={{backgroundColor: 'var(--color-background-surface)'}}>{isOnePane && !isReading ? queue : conversation}</LayoutContent>}
        end={isPanelHidden ? undefined : <LayoutPanel width={292} padding={0} hasDivider label="Conversation details">{panel(false)}</LayoutPanel>}
      />
      <Drawer isOpen={isPanelHidden && isPanelOpen} onOpenChange={setIsPanelOpen} side="end" width={320} label="Conversation details" padding={5}>
        <DrawerHeader style={{margin: '-20px -20px 0'}} title="Details" onOpenChange={setIsPanelOpen} />
        {panel(true)}
      </Drawer>
      <AlertDialog
        isOpen={ask !== null}
        onOpenChange={() => setAsk(null)}
        title={rival ? \`\${firstName(AGENTS[rival.agent].name)} is also replying\` : 'Send this reply?'}
        description={\`\${c.customer} could receive two answers. Send yours anyway?\`}
        cancelLabel="Keep editing"
        actionLabel="Send anyway"
        actionVariant="primary"
        onAction={() => {
          const close = ask?.close ?? false;
          setAsk(null);
          submit(close, true);
        }}
      />
    </div>
  );
}
`;export{e as default};