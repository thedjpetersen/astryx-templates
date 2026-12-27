var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Spam Quarantine Console: "Weir" holds suspicious mail for the Fernhill
 * clinic until an admin releases it, blocks the sender, or deletes it.
 *
 * Frame: Layout height="fill". A 56px header holds the brand and the
 * held/released/removed switch. The content region is a filter bar over a
 * 56px-row queue. A 440px end panel explains one message's score.
 *
 * Interaction contract:
 * - The score histogram and the risk pills are one filter: both set a range.
 * - Every verdict removes the row, opens the next one, and can be undone.
 * - Releasing a high-risk message and deleting both ask first.
 * - Verdicts sit at the top of the panel, clear of the undo notice.
 * - J/K move through the queue, X checks, R releases, B blocks, D deletes.
 *
 * Responsive contract:
 * - >=1180px: queue plus the 440px panel.
 * - 720-1179px: the panel becomes an end Drawer; opening a row shows it.
 * - <720px: rows drop the sender-check column and stack; the histogram hides,
 *   the pills scroll sideways, and the bulk bar uses icons only.
 *
 * Container policy: rows and hairlines, no cards.
 * Fixture policy: the day is fixed at Thu, Jul 2 2026. Scores are the sum of
 * their rules, so the breakdown always adds up. All domains use \`.example\`.
 */

import {
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArrowDownIcon,
  BanIcon,
  CheckIcon,
  InboxIcon,
  MailCheckIcon,
  PaperclipIcon,
  SearchIcon,
  Trash2Icon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type AuthState = 'pass' | 'fail' | 'none';
type Status = 'held' | 'released' | 'blocked' | 'deleted';
type View = 'held' | 'released' | 'removed';

interface Rule {
  label: string;
  detail: string;
  points: number;
}

interface Message {
  id: string;
  name: string;
  local: string;
  domain: string;
  /** The domain this one imitates. */
  imitates?: string;
  subject: string;
  /** One plain sentence: what this probably is. */
  verdict: string;
  time: string;
  minute: number;
  to: string[];
  rules: Rule[];
  auth: {spf: [AuthState, string]; dkim: [AuthState, string]; dmarc: [AuthState, string]};
  history: {firstSeen: string; weeks: number[]; released: number; reported: number};
  body: string[];
  link?: {shown: string; goes: string};
  file?: string;
}

const HOLD_AT = 5;

const PASS_ALL: Message['auth'] = {
  spf: ['pass', 'Sent from a listed server'],
  dkim: ['pass', 'Signature is valid'],
  dmarc: ['pass', 'Matches the From address'],
};
const FAIL_ALL: Message['auth'] = {
  spf: ['fail', 'Server is not on the list'],
  dkim: ['none', 'No signature'],
  dmarc: ['fail', 'From address not proven'],
};

const MESSAGES: Message[] = [
  {
    id: 'm1',
    name: 'Meridian Supply Billing',
    local: 'accounts',
    domain: 'meridlan-supply.example',
    imitates: 'meridian-supply.example',
    subject: 'Invoice 4471 is overdue, please pay today',
    verdict: 'Likely payment fraud, posing as a real supplier.',
    time: '9:52 AM',
    minute: 592,
    to: ['Tomas Rey', 'Accounts payable'],
    rules: [
      {label: 'Lookalike domain', detail: 'One letter off a supplier you pay', points: 3.1},
      {label: 'Sender not proven', detail: 'SPF and DMARC both fail', points: 2.4},
      {label: 'Link goes elsewhere', detail: 'Text and address do not match', points: 2.2},
      {label: 'Payment pressure', detail: '“today”, “avoid suspension”', points: 1.2},
      {label: 'New domain', detail: 'Registered 4 days ago', points: 0.9},
    ],
    auth: FAIL_ALL,
    history: {firstSeen: 'Today', weeks: [0, 0, 0, 0, 0, 0, 0, 2], released: 0, reported: 1},
    body: [
      'Dear customer,',
      'Our records show invoice 4471 for $18,240.00 is 14 days past due. Please pay today to avoid suspension of your account.',
      'Our bank details have changed. Use the payment page below, not the details on file.',
    ],
    link: {shown: 'meridian-supply.example/pay', goes: 'pay-meridlan.example/i/4471'},
  },
  {
    id: 'm2',
    name: 'Fernhill IT',
    local: 'helpdesk',
    domain: 'fernhill-login.example',
    imitates: 'fernhill.example',
    subject: 'Your password expires in 2 hours',
    verdict: 'Likely credential theft, posing as your IT team.',
    time: '9:31 AM',
    minute: 571,
    to: ['All staff', '86 people'],
    rules: [
      {label: 'Lookalike domain', detail: 'Uses your clinic’s name', points: 3.1},
      {label: 'Asks for a password', detail: 'Links to a sign-in form', points: 2.6},
      {label: 'Sender not proven', detail: 'SPF and DMARC both fail', points: 2.4},
      {label: 'Sent to everyone', detail: '86 recipients in one minute', points: 1.3},
    ],
    auth: FAIL_ALL,
    history: {firstSeen: 'Today', weeks: [0, 0, 0, 0, 0, 0, 0, 86], released: 0, reported: 3},
    body: [
      'Your Fernhill password expires in 2 hours. Keep your current password by confirming it on the page below.',
      'If you do nothing, your mailbox will be locked.',
    ],
    link: {shown: 'Keep my password', goes: 'fernhill-login.example/keep'},
  },
  {
    id: 'm3',
    name: 'Ruth Adeyemi',
    local: 'ruth.adeyemi.office',
    domain: 'postbox.example',
    subject: 'Quick favor before my 11 o’clock',
    verdict: 'Likely impersonation of your clinical director.',
    time: '9:14 AM',
    minute: 554,
    to: ['Omar Haddad'],
    rules: [
      {label: 'Name of an insider', detail: 'Ruth writes from fernhill.example', points: 4.2},
      {label: 'First message to Omar', detail: 'No earlier mail from this address', points: 1.7},
      {label: 'Gift card request', detail: '“buy six”, “send the codes”', points: 3.4},
      {label: 'Sender is proven', detail: 'SPF, DKIM and DMARC pass', points: -0.4},
    ],
    auth: PASS_ALL,
    history: {firstSeen: 'Today', weeks: [0, 0, 0, 0, 0, 0, 0, 1], released: 0, reported: 0},
    body: [
      'Omar, are you at your desk? I am about to go into a meeting and cannot talk.',
      'I need you to buy six gift cards for the nursing team, $100 each, and send the codes here. I will pay you back this afternoon.',
      'Ruth',
    ],
  },
  {
    id: 'm4',
    name: 'Meridian Supply Billing',
    local: 'remittance',
    domain: 'meridlan-supply.example',
    imitates: 'meridian-supply.example',
    subject: 'Updated bank details for your records',
    verdict: 'Likely payment fraud, posing as a real supplier.',
    time: '8:47 AM',
    minute: 527,
    to: ['Accounts payable'],
    rules: [
      {label: 'Lookalike domain', detail: 'One letter off a supplier you pay', points: 3.1},
      {label: 'Sender not proven', detail: 'SPF and DMARC both fail', points: 2.4},
      {label: 'Bank details change', detail: 'Asks you to update an account', points: 1.9},
      {label: 'New domain', detail: 'Registered 4 days ago', points: 0.9},
    ],
    auth: FAIL_ALL,
    history: {firstSeen: 'Today', weeks: [0, 0, 0, 0, 0, 0, 0, 2], released: 0, reported: 1},
    body: [
      'Hello,',
      'We have moved to a new bank. Please update our account before your next payment run. The new details are in the attached letter.',
    ],
    file: 'bank-letter.pdf, 88 KB',
  },
  {
    id: 'm5',
    name: 'Voicemail',
    local: 'no-reply',
    domain: 'callbridge.example',
    subject: 'New voicemail, 0:42, from an unknown number',
    verdict: 'Likely malware. The attachment is a web page, not audio.',
    time: '8:20 AM',
    minute: 500,
    to: ['Front desk'],
    rules: [
      {label: 'Attachment type mismatch', detail: 'Named .wav, contains HTML', points: 4.4},
      {label: 'Unsigned mail', detail: 'No DKIM signature', points: 1.1},
      {label: 'Known template', detail: 'Matches 212 blocked messages', points: 2.3},
    ],
    auth: {
      spf: ['pass', 'Sent from a listed server'],
      dkim: ['none', 'No signature'],
      dmarc: ['none', 'No policy published'],
    },
    history: {firstSeen: 'Jun 24', weeks: [0, 0, 0, 0, 0, 0, 3, 5], released: 0, reported: 2},
    body: ['You received a new voicemail. Open the attachment to listen.', 'Length: 0:42'],
    file: 'voicemail-0702.wav.html, 14 KB',
  },
  {
    id: 'm6',
    name: 'Parcel Desk',
    local: 'tracking',
    domain: 'parcel-desk.example',
    subject: '3 parcels could not be delivered',
    verdict: 'Likely a card-details scam.',
    time: '7:58 AM',
    minute: 478,
    to: ['Reception'],
    rules: [
      {label: 'Link goes elsewhere', detail: 'Text and address do not match', points: 2.2},
      {label: 'Sender not proven', detail: 'SPF and DMARC both fail', points: 2.4},
      {label: 'Asks for a fee', detail: '“$1.99 redelivery”', points: 1.6},
      {label: 'Known template', detail: 'Matches 57 blocked messages', points: 1.2},
    ],
    auth: FAIL_ALL,
    history: {firstSeen: 'Jun 11', weeks: [0, 0, 0, 0, 2, 1, 4, 6], released: 0, reported: 1},
    body: ['We tried to deliver 3 parcels. Pay a $1.99 fee to book a new time.'],
    link: {shown: 'Book redelivery', goes: 'prcl-fee.example/x9'},
  },
  {
    id: 'm7',
    name: 'Domain Registry Notices',
    local: 'renewals',
    domain: 'registry-notices.example',
    subject: 'Final notice for fernhill.example',
    verdict: 'Probably a misleading sales letter, not your registrar.',
    time: '7:36 AM',
    minute: 456,
    to: ['Omar Haddad'],
    rules: [
      {label: 'Misleading notice', detail: 'Looks like an invoice, is an offer', points: 3.2},
      {label: 'Unsolicited bulk mail', detail: 'Same text sent to 1,900 domains', points: 2.1},
      {label: 'Poor sender reputation', detail: 'Listed on 2 of 9 blocklists', points: 1.6},
    ],
    auth: PASS_ALL,
    history: {firstSeen: 'Feb 9', weeks: [1, 0, 0, 1, 0, 0, 0, 1], released: 0, reported: 0},
    body: ['This is the final notice for fernhill.example. Renew for ten years at $389.00 to keep your listing.'],
  },
  {
    id: 'm8',
    name: 'Rankwell',
    local: 'dev',
    domain: 'rankwell.example',
    subject: 'Your site is missing from page one',
    verdict: 'Unwanted sales mail. Not dangerous.',
    time: '7:12 AM',
    minute: 432,
    to: ['Info'],
    rules: [
      {label: 'Unsolicited bulk mail', detail: 'Same text sent to 640 domains', points: 2.1},
      {label: 'Poor sender reputation', detail: 'Listed on 3 of 9 blocklists', points: 2.4},
      {label: 'Sales wording', detail: '“page one”, “guaranteed”', points: 1.9},
    ],
    auth: PASS_ALL,
    history: {firstSeen: 'May 18', weeks: [0, 1, 1, 1, 0, 1, 1, 1], released: 0, reported: 0},
    body: ['Hi, I was looking at fernhill.example and noticed it does not show on page one. We can fix that, guaranteed.'],
  },
  {
    id: 'm9',
    name: 'Halden Labs Portal',
    local: 'results',
    domain: 'halden-labs.example',
    subject: 'Results ready for 3 patients',
    verdict: 'Probably real. Your lab changed mail servers this week.',
    time: '6:55 AM',
    minute: 415,
    to: ['Marisol Vega', 'Nurses’ station'],
    rules: [
      {label: 'Sender not proven', detail: 'SPF fails: new server, not yet listed', points: 2.4},
      {label: 'Sign-in link', detail: 'Goes to the lab’s real domain', points: 1.8},
      {label: 'New sending server', detail: 'First seen on Jun 30', points: 2.6},
      {label: 'Known contact', detail: '418 messages since 2023', points: -0.9},
    ],
    auth: {
      spf: ['fail', 'New server is not listed yet'],
      dkim: ['pass', 'Signature is valid'],
      dmarc: ['pass', 'Matches through DKIM'],
    },
    history: {firstSeen: 'Mar 2023', weeks: [11, 9, 12, 10, 13, 9, 12, 7], released: 2, reported: 0},
    body: [
      'Results are ready for 3 patients in your care. Sign in to the portal to read them.',
      'For privacy, names are not included in this message.',
    ],
    link: {shown: 'halden-labs.example/portal', goes: 'halden-labs.example/portal'},
  },
  {
    id: 'm10',
    name: 'Joanna Birch',
    local: 'joanna',
    domain: 'birch-medical.example',
    subject: 'Quote for the replacement autoclave',
    verdict: 'Probably real. The spreadsheet has macros, so open with care.',
    time: 'Yesterday',
    minute: -180,
    to: ['Tomas Rey'],
    rules: [
      {label: 'Macros in attachment', detail: 'Spreadsheet can run code', points: 3.4},
      {label: 'First message to Tomas', detail: 'No earlier mail from this address', points: 1.7},
      {label: 'Money mentioned', detail: '“$6,450”, “deposit”', points: 0.8},
    ],
    auth: PASS_ALL,
    history: {firstSeen: 'Yesterday', weeks: [0, 0, 0, 0, 0, 0, 0, 1], released: 0, reported: 0},
    body: [
      'Hi Tomas,',
      'Good to meet you at the open day. The quote for the 23-litre autoclave is attached: $6,450 fitted, with a 20% deposit.',
      'Joanna',
    ],
    file: 'autoclave-quote.xlsm, 212 KB',
  },
  {
    id: 'm11',
    name: 'Scrubs Direct',
    local: 'offers',
    domain: 'scrubs-direct.example',
    subject: '40% off summer scrubs, this week only',
    verdict: 'Marketing mail someone here signed up for.',
    time: 'Yesterday',
    minute: -240,
    to: ['Lena Fischer'],
    rules: [
      {label: 'Bulk mail', detail: 'Sent through a marketing service', points: 2.1},
      {label: 'Sales wording', detail: '“this week only”, “40% off”', points: 1.9},
      {label: 'Hidden text', detail: 'White text on a white background', points: 1.6},
    ],
    auth: PASS_ALL,
    history: {firstSeen: 'Jan 2025', weeks: [1, 1, 2, 1, 1, 2, 1, 2], released: 1, reported: 0},
    body: ['Summer scrubs are 40% off this week only. Free returns on every order.'],
  },
  {
    id: 'm12',
    name: 'Northern Care Conference',
    local: 'badges',
    domain: 'ncc-events.example',
    subject: 'Your badge and schedule for July 9',
    verdict: 'Probably real. The sender has not set up mail checks.',
    time: 'Yesterday',
    minute: -310,
    to: ['Ruth Adeyemi'],
    rules: [
      {label: 'No sender checks', detail: 'SPF, DKIM and DMARC are missing', points: 2.8},
      {label: 'New sender', detail: 'First seen on Jun 29', points: 1.4},
      {label: 'Large attachment', detail: '9.8 MB PDF', points: 1.2},
    ],
    auth: {
      spf: ['none', 'No record published'],
      dkim: ['none', 'No signature'],
      dmarc: ['none', 'No policy published'],
    },
    history: {firstSeen: 'Jun 29', weeks: [0, 0, 0, 0, 0, 0, 0, 2], released: 0, reported: 0},
    body: ['Dear Dr. Adeyemi,', 'Your badge and the full schedule are attached. Doors open at 8:15 AM.'],
    file: 'ncc-badge-schedule.pdf, 9.8 MB',
  },
  {
    id: 'm13',
    name: 'Elliot Marsh',
    local: 'e.marsh',
    domain: 'harborview-trust.example',
    subject: 'Reviewer comments on the falls grant',
    verdict: 'Probably real. A mailing list broke the signature.',
    time: 'Yesterday',
    minute: -402,
    to: ['Marisol Vega', 'Ruth Adeyemi'],
    rules: [
      {label: 'Broken signature', detail: 'DKIM fails after a list footer', points: 2.2},
      {label: 'Came through a list', detail: 'grants-north mailing list', points: 1.9},
      {label: 'Link shortener', detail: 'One shortened address', points: 1.7},
      {label: 'Known contact', detail: '36 messages since 2024', points: -0.6},
    ],
    auth: {
      spf: ['pass', 'Sent from a listed server'],
      dkim: ['fail', 'Changed after signing'],
      dmarc: ['pass', 'Matches through SPF'],
    },
    history: {firstSeen: 'Aug 2024', weeks: [1, 0, 2, 1, 0, 1, 2, 1], released: 3, reported: 0},
    body: ['Hi both,', 'The reviewers liked the falls work and have two questions on staffing. Comments are in the shared folder.', 'Elliot'],
  },
  {
    id: 'm14',
    name: 'Alder Health Careers',
    local: 'talent',
    domain: 'alder-health.example',
    subject: 'Night shift cover, July and August',
    verdict: 'Probably real, but nobody here has written to them.',
    time: '6:30 AM',
    minute: 390,
    to: ['Rota team'],
    rules: [
      {label: 'New sender', detail: 'First seen today', points: 1.4},
      {label: 'Bulk mail', detail: 'Sent to 40 clinics', points: 2.1},
      {label: 'Unsigned mail', detail: 'No DKIM signature', points: 1.1},
      {label: 'Money mentioned', detail: '“$68 an hour”', points: 0.8},
    ],
    auth: {
      spf: ['pass', 'Sent from a listed server'],
      dkim: ['none', 'No signature'],
      dmarc: ['none', 'No policy published'],
    },
    history: {firstSeen: 'Today', weeks: [0, 0, 0, 0, 0, 0, 0, 1], released: 0, reported: 0},
    body: ['We have four nurses free for night cover in July and August, from $68 an hour. Reply for profiles.'],
  },
];

const INITIAL_STATUS: Record<string, Status> = {m11: 'released', m6: 'deleted'};

const scoreOf = (message: Message) =>
  Math.round(message.rules.reduce((sum, rule) => sum + rule.points, 0) * 10) / 10;
const addressOf = (message: Message) => \`\${message.local}@\${message.domain}\`;

type Risk = 'high' | 'medium' | 'low';
const riskOf = (score: number): Risk =>
  score >= 8 ? 'high' : score >= 6 ? 'medium' : 'low';

const RISK_RANGES: Array<{id: Risk; label: string; from: number; to: number}> = [
  {id: 'high', label: 'High', from: 8, to: 10},
  {id: 'medium', label: 'Medium', from: 6, to: 7.9},
  {id: 'low', label: 'Low', from: 5, to: 5.9},
];

interface Range {
  from: number;
  to: number;
}

const plural = (count: number, one: string, many = \`\${one}s\`) =>
  \`\${count} \${count === 1 ? one : many}\`;

// ============= STYLES =============

/** Weir's ink and the risk ramp. light-dark() has to live outside stylex. */
const TOKENS = {
  '--color-accent': 'light-dark(#0A5F6B, #7FD3DE)',
  '--color-text-accent': 'light-dark(#0A5F6B, #7FD3DE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04262B)',
  '--color-accent-muted': 'light-dark(rgba(10, 95, 107, 0.09), rgba(127, 211, 222, 0.14))',
  '--weir-high': 'light-dark(#C8321F, #FF7A66)',
  '--weir-medium': 'light-dark(#D98200, #F5B041)',
  '--weir-low': 'light-dark(#7C8A99, #8E9AA8)',
  '--weir-high-text': 'light-dark(#B02413, #FF9A8A)',
  '--weir-medium-text': 'light-dark(#8A5200, #F5B957)',
  '--weir-low-text': 'light-dark(#55626F, #B0BAC5)',
  '--weir-good': 'light-dark(#2C7A4B, #6CC792)',
  '--weir-mark': 'light-dark(rgba(200, 50, 31, 0.14), rgba(255, 122, 102, 0.24))',
  '--weir-track': 'light-dark(#E9EDF1, #303237)',
  '--weir-bar': 'light-dark(#13262A, #34383D)',
  '--weir-bar-ink': 'light-dark(#FFFFFF, #F2F4F6)',
  '--weir-bar-hover': 'rgba(255, 255, 255, 0.12)',
  '--weir-bar-line': 'rgba(255, 255, 255, 0.22)',
} as CSSProperties;

const RISK_FILL: Record<Risk, string> = {
  high: 'var(--weir-high)',
  medium: 'var(--weir-medium)',
  low: 'var(--weir-low)',
};
const RISK_TEXT: Record<Risk, string> = {
  high: 'var(--weir-high-text)',
  medium: 'var(--weir-medium-text)',
  low: 'var(--weir-low-text)',
};

const PHONE = '@media (max-width: 719px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const QUIET = 'var(--color-text-secondary)';

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translate(-50%, 12px)'},
  to: {opacity: 1, transform: 'translate(-50%, 0)'},
});

const s = stylex.create({
  root: {
    height: '100dvh',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-surface)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 14, [PHONE]: 8},
    height: 56,
    paddingInline: {default: 20, [PHONE]: 14},
  },
  mark: {display: 'block', flexShrink: 0},
  title: {fontSize: {default: 16, [PHONE]: 15}, lineHeight: '22px', letterSpacing: '-0.01em'},
  org: {color: QUIET, display: {default: 'inline', [PHONE]: 'none'}},
  headerEnd: {display: 'flex', alignItems: 'center', gap: 20, marginInlineStart: 'auto'},
  stat: {
    color: QUIET,
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    display: {default: 'inline', '@media (max-width: 1079px)': 'none'},
  },
  statStrong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- filter bar ----
  pane: {position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  filters: {
    display: 'flex',
    flexWrap: {default: 'nowrap', [PHONE]: 'wrap'},
    alignItems: 'center',
    gap: {default: 12, [PHONE]: 10},
    paddingInline: {default: 20, [PHONE]: 14},
    paddingBlock: 12,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  search: {width: {default: 260, [PHONE]: '100%'}, flexShrink: 1, minWidth: 160},
  pills: {display: 'flex', gap: 6, flexShrink: 0},
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-full)',
    font: 'inherit',
    fontSize: 13,
    color: 'var(--color-text-primary)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  pillOn: {
    borderColor: 'var(--color-accent)',
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
  },
  pillDot: (color: string) => ({width: 8, height: 8, borderRadius: 2, backgroundColor: color}),
  pillCount: {color: QUIET, fontVariantNumeric: 'tabular-nums'},

  histogram: {
    display: {default: 'flex', '@media (max-width: 899px)': 'none'},
    alignItems: 'flex-end',
    gap: 8,
    marginInlineStart: 'auto',
    flexShrink: 0,
  },
  histogramEdge: {fontSize: 11, lineHeight: '12px', color: QUIET, fontVariantNumeric: 'tabular-nums'},
  bins: {display: 'flex', alignItems: 'flex-end', gap: 2, height: 36},
  bin: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-end',
    width: 16,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 3,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
  },
  binBar: (color: string, height: number, opacity: number) => ({
    display: 'block',
    width: '100%',
    height,
    borderRadius: 2,
    backgroundColor: color,
    opacity,
    transitionProperty: 'opacity',
    transitionDuration: {default: '140ms', [CALM]: '0ms'},
  }),

  // ---- queue ----
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  scrollPad: {paddingBottom: 88},
  head: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    display: {default: 'grid', [PHONE]: 'none'},
    alignItems: 'center',
    height: 36,
    fontSize: 12,
    color: QUIET,
    backgroundColor: 'var(--color-background-surface)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  grid: {
    gridTemplateColumns: {
      default: '24px 52px minmax(150px, 210px) minmax(0, 1fr) 148px 70px',
      '@media (max-width: 899px)': '24px 52px minmax(120px, 170px) minmax(0, 1fr) 70px',
      [PHONE]: '28px 44px minmax(0, 1fr)',
    },
    columnGap: {default: 14, [PHONE]: 10},
    paddingInline: {default: 20, [PHONE]: 14},
  },
  authCol: {display: {default: 'flex', '@media (max-width: 899px)': 'none'}},
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    font: 'inherit',
    color: {default: QUIET, ':hover': 'var(--color-text-primary)'},
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  sortOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  sortEnd: {justifySelf: 'end'},
  row: {
    position: 'relative',
    display: 'grid',
    alignItems: 'center',
    minHeight: {default: 56, [PHONE]: 84},
    paddingBlock: {default: 0, [PHONE]: 10},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowOpen: {
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    boxShadow: 'inset 2px 0 0 var(--color-accent)',
  },
  // The whole row opens the message; the button's hit area is stretched over it.
  rowButton: {
    padding: 0,
    borderWidth: 0,
    font: 'inherit',
    fontWeight: 500,
    color: 'inherit',
    textAlign: 'start',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: 'none',
    display: 'block',
    width: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      outline: 'none',
    },
    ':focus-visible::after': {
      outline: '2px solid var(--color-accent)',
      outlineOffset: -2,
    },
  },
  check: {position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', minHeight: 40},
  two: {minWidth: 0},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  sub: {color: QUIET, fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  desktopOnly: {display: {default: 'block', [PHONE]: 'none'}},
  phoneLine: {display: {default: 'none', [PHONE]: 'flex'}, alignItems: 'baseline', gap: 10},
  phoneTime: {marginInlineStart: 'auto', flexShrink: 0, color: QUIET, fontSize: 12},
  time: {justifySelf: 'end', color: QUIET, fontSize: 13, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},

  score: {display: 'flex', flexDirection: 'column', gap: 4, width: 36},
  scoreText: (color: string) => ({
    fontSize: 15,
    lineHeight: '18px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    color,
  }),
  scoreTrack: {height: 3, borderRadius: 2, backgroundColor: 'var(--weir-track)', overflow: 'hidden'},
  scoreFill: (color: string, percent: number) => ({
    display: 'block',
    width: \`\${percent}%\`,
    height: '100%',
    backgroundColor: color,
  }),

  authSet: {display: 'flex', gap: 10},
  authMini: {display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, lineHeight: '14px', letterSpacing: '0.02em', color: QUIET},
  authFail: {color: 'var(--weir-high-text)', fontWeight: 600},
  authNone: {opacity: 0.8},

  // ---- bulk bar ----
  bulk: {
    position: 'absolute',
    insetInlineStart: '50%',
    bottom: 20,
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    height: 48,
    paddingInlineStart: 18,
    paddingInlineEnd: 6,
    borderRadius: 'var(--radius-full)',
    color: 'var(--weir-bar-ink)',
    backgroundColor: 'var(--weir-bar)',
    boxShadow: 'var(--shadow-high)',
    whiteSpace: 'nowrap',
    transform: 'translate(-50%, 0)',
    animationName: {default: rise, [CALM]: 'none'},
    animationDuration: '180ms',
  },
  bulkCount: {fontWeight: 600, fontVariantNumeric: 'tabular-nums', marginInlineEnd: 6},
  bulkLine: {width: 1, height: 20, marginInline: 4, backgroundColor: 'var(--weir-bar-line)'},
  bulkButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 36,
    minWidth: 36,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    font: 'inherit',
    fontWeight: 500,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--weir-bar-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
    outlineOffset: -3,
  },
  bulkLabel: {display: {default: 'inline', [PHONE]: 'none'}},

  // ---- explain panel ----
  panel: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  panelScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  section: {
    paddingInline: 20,
    paddingBlock: 18,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  sectionTitle: {fontSize: 13, lineHeight: '18px', fontWeight: 600, marginBottom: 10},
  subject: {fontSize: 18, lineHeight: '25px', letterSpacing: '-0.01em', overflowWrap: 'anywhere'},
  from: {display: 'flex', gap: 10, marginTop: 12},
  fromText: {minWidth: 0, flexGrow: 1},
  address: {fontFamily: 'var(--font-family-code)', fontSize: 12, lineHeight: '18px', color: QUIET, overflowWrap: 'anywhere'},
  fromTime: {flexShrink: 0, color: QUIET, fontSize: 13},

  verdictRow: {display: 'flex', alignItems: 'center', gap: 16},
  big: (color: string) => ({
    fontSize: 44,
    lineHeight: '44px',
    fontWeight: 650,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
    color,
  }),
  verdict: {fontSize: 15, lineHeight: '21px', fontWeight: 600, textWrap: 'pretty'},

  // Waterfall: each bar starts where the one above it stopped.
  fall: {display: 'flex', flexDirection: 'column', marginTop: 16},
  fallGrid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 132px 36px',
    columnGap: 14,
    alignItems: 'stretch',
  },
  fallHead: {height: 18, fontSize: 11, lineHeight: '14px', color: QUIET, fontVariantNumeric: 'tabular-nums'},
  fallHold: {position: 'relative'},
  fallHoldText: {position: 'absolute', insetInlineStart: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  fallText: {paddingBlock: 7, minWidth: 0},
  fallLabel: {display: 'block', fontWeight: 500, lineHeight: '18px'},
  fallDetail: {display: 'block', color: QUIET, fontSize: 12, lineHeight: '17px'},
  fallTrack: {
    position: 'relative',
    // The hold line runs unbroken through every row at half of the 0-10 scale.
    '::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      bottom: 0,
      insetInlineStart: '50%',
      width: 1,
      backgroundColor: 'var(--color-border-emphasized)',
    },
  },
  fallBar: (color: string, start: number, width: number) => ({
    position: 'absolute',
    top: '50%',
    insetInlineStart: \`\${start}%\`,
    width: \`\${width}%\`,
    height: 12,
    marginTop: -6,
    borderRadius: 3,
    backgroundColor: color,
  }),
  points: {alignSelf: 'center', textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  pointsGood: {color: 'var(--weir-good)'},

  lookalike: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 14, rowGap: 4, margin: 0, alignItems: 'baseline'},
  lookTerm: {color: QUIET, fontSize: 13},
  mono: {margin: 0, fontFamily: 'var(--font-family-code)', fontSize: 13, overflowWrap: 'anywhere'},
  diff: {
    borderRadius: 3,
    paddingBlock: 1,
    color: 'var(--weir-high-text)',
    fontWeight: 700,
    backgroundColor: 'var(--weir-mark)',
    boxShadow: 'inset 0 -2px 0 var(--weir-high)',
  },

  authGrid: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14},
  authName: {display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600},
  authDetail: {marginTop: 3, color: QUIET, fontSize: 12, lineHeight: '16px'},

  history: {display: 'flex', alignItems: 'flex-end', gap: 20},
  weeks: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 32, flexShrink: 0},
  week: (height: number) => ({
    width: 9,
    height,
    borderRadius: 2,
    backgroundColor: height > 2 ? 'var(--color-accent)' : 'var(--weir-track)',
  }),
  historyText: {color: QUIET, fontSize: 13, lineHeight: '18px'},

  paper: {
    padding: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-muted)',
  },
  para: {margin: 0, marginBottom: 10, lineHeight: '21px', overflowWrap: 'anywhere'},
  linkBox: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 14, rowGap: 4, margin: 0, marginTop: 12},
  fileRow: {display: 'flex', alignItems: 'center', gap: 6, marginTop: 12, color: QUIET, fontSize: 13},

  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    paddingInline: 20,
    paddingBlock: 12,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1},
  empty: {display: 'grid', placeItems: 'center', height: '100%', minHeight: 320, padding: 24},
});

// ============= DOMAIN GLYPHS =============

/** Water held behind a board, with one stream let through. */
function WeirMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M6.5 9h7M6.5 14h7M6.5 19h7" opacity="0.55" />
        <path d="M16.5 6.5v5M16.5 16.5v5" />
        <path d="M16.5 14h5.5" />
      </g>
    </svg>
  );
}

function AuthGlyph({state}: {state: AuthState}) {
  const color =
    state === 'fail' ? 'var(--weir-high)' : state === 'pass' ? 'var(--weir-good)' : 'var(--weir-low)';
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{flexShrink: 0}}>
      {state === 'fail' ? (
        <>
          <circle cx="6" cy="6" r="6" fill={color} />
          <path d="M4 4l4 4M8 4l-4 4" stroke="var(--color-background-surface)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : state === 'pass' ? (
        <path d="M2.2 6.4l2.6 2.6 5-5.6" stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <circle cx="6" cy="6" r="4.6" stroke={color} strokeWidth="1.4" strokeDasharray="2.2 2" fill="none" />
      )}
    </svg>
  );
}

const AUTH_KEYS = [
  ['spf', 'SPF'],
  ['dkim', 'DKIM'],
  ['dmarc', 'DMARC'],
] as const;
const AUTH_WORD: Record<AuthState, string> = {pass: 'passes', fail: 'fails', none: 'is missing'};

function AuthMini({auth}: {auth: Message['auth']}) {
  return (
    <span
      role="img"
      aria-label={AUTH_KEYS.map(([key, label]) => \`\${label} \${AUTH_WORD[auth[key][0]]}\`).join(', ')}
      {...stylex.props(s.authSet)}>
      {AUTH_KEYS.map(([key, label]) => (
        <span
          key={key}
          {...stylex.props(
            s.authMini,
            auth[key][0] === 'fail' && s.authFail,
            auth[key][0] === 'none' && s.authNone,
          )}>
          <AuthGlyph state={auth[key][0]} />
          {label}
        </span>
      ))}
    </span>
  );
}

function ScoreMeter({score}: {score: number}) {
  const risk = riskOf(score);
  return (
    <div role="img" aria-label={\`Score \${score.toFixed(1)}\`} {...stylex.props(s.score)}>
      <span {...stylex.props(s.scoreText(RISK_TEXT[risk]))}>{score.toFixed(1)}</span>
      <span {...stylex.props(s.scoreTrack)}>
        <span {...stylex.props(s.scoreFill(RISK_FILL[risk], score * 10))} />
      </span>
    </div>
  );
}

/** Marks the characters in \`text\` that are not part of \`reference\`. */
function diffChars(text: string, reference: string): boolean[] {
  const rows = text.length;
  const cols = reference.length;
  const lcs = Array.from({length: rows + 1}, () => new Array<number>(cols + 1).fill(0));
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      lcs[i][j] =
        text[i] === reference[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const marks = new Array<boolean>(rows).fill(true);
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (text[i] === reference[j]) {
      marks[i] = false;
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++;
    else j++;
  }
  return marks;
}

function DiffText({text, reference}: {text: string; reference: string}) {
  const marks = diffChars(text, reference);
  const runs: Array<{text: string; isDiff: boolean}> = [];
  [...text].forEach((char, index) => {
    const last = runs[runs.length - 1];
    if (last && last.isDiff === marks[index]) last.text += char;
    else runs.push({text: char, isDiff: marks[index]});
  });
  return (
    <>
      {runs.map((run, index) =>
        run.isDiff ? (
          <mark key={index} {...stylex.props(s.diff)}>
            {run.text}
          </mark>
        ) : (
          <span key={index}>{run.text}</span>
        ),
      )}
    </>
  );
}

// ============= SCORE HISTOGRAM =============

const BINS = Array.from({length: 10}, (_, index) => 5 + index * 0.5);
const inBin = (score: number, bin: number) =>
  score >= bin && (score < bin + 0.5 || (bin === 9.5 && score <= 10));

function ScoreHistogram({
  scores,
  range,
  onRange,
}: {
  scores: number[];
  range: Range | null;
  onRange: (range: Range | null) => void;
}) {
  const counts = BINS.map(bin => scores.filter(score => inBin(score, bin)).length);
  const peak = Math.max(1, ...counts);
  return (
    <div role="group" aria-label="Filter by score" {...stylex.props(s.histogram)}>
      <span {...stylex.props(s.histogramEdge)}>5</span>
      <div {...stylex.props(s.bins)}>
        {BINS.map((bin, index) => {
          const to = bin === 9.5 ? 10 : bin + 0.4;
          const isOnly = range?.from === bin && range.to === to;
          const isIn = !range || (bin >= range.from && to <= range.to + 0.05);
          return (
            <button
              key={bin}
              type="button"
              aria-pressed={isOnly}
              aria-label={\`Scores \${bin.toFixed(1)} to \${to.toFixed(1)}, \${plural(counts[index], 'message')}\`}
              title={\`\${bin.toFixed(1)} to \${to.toFixed(1)}: \${counts[index]}\`}
              onClick={() => onRange(isOnly ? null : {from: bin, to})}
              {...stylex.props(s.bin)}>
              <span
                {...stylex.props(
                  s.binBar(
                    counts[index] ? RISK_FILL[riskOf(bin)] : 'var(--weir-track)',
                    counts[index] ? 8 + (counts[index] / peak) * 26 : 3,
                    isIn ? 1 : 0.28,
                  ),
                )}
              />
            </button>
          );
        })}
      </div>
      <span {...stylex.props(s.histogramEdge)}>10</span>
    </div>
  );
}

// ============= EXPLAIN PANEL =============

function Section({title, children}: {title?: string; children: ReactNode}) {
  return (
    <section {...stylex.props(s.section)}>
      {title && (
        <Heading level={3} xstyle={s.sectionTitle}>
          {title}
        </Heading>
      )}
      {children}
    </section>
  );
}

function ScoreWaterfall({message}: {message: Message}) {
  let running = 0;
  const color = RISK_FILL[riskOf(scoreOf(message))];
  return (
    <div {...stylex.props(s.fall)}>
      <div aria-hidden="true" {...stylex.props(s.fallGrid, s.fallHead)}>
        <span />
        <span {...stylex.props(s.fallHold)}>
          <span {...stylex.props(s.fallHoldText)}>held at {HOLD_AT.toFixed(1)}</span>
        </span>
        <span />
      </div>
      {message.rules.map(rule => {
        const before = running;
        running += rule.points;
        const isGood = rule.points < 0;
        return (
          <div key={rule.label} {...stylex.props(s.fallGrid)}>
            <span {...stylex.props(s.fallText)}>
              <span {...stylex.props(s.fallLabel)}>{rule.label}</span>
              <span {...stylex.props(s.fallDetail)}>{rule.detail}</span>
            </span>
            <span aria-hidden="true" {...stylex.props(s.fallTrack)}>
              <span
                {...stylex.props(
                  s.fallBar(
                    isGood ? 'var(--weir-good)' : color,
                    Math.min(before, running) * 10,
                    Math.abs(rule.points) * 10,
                  ),
                )}
              />
            </span>
            <span {...stylex.props(s.points, isGood && s.pointsGood)}>
              {isGood ? '−' : '+'}
              {Math.abs(rule.points).toFixed(1)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function historyLine({history}: Message): string {
  const parts = [\`First seen \${history.firstSeen.toLowerCase() === 'today' ? 'today' : history.firstSeen.replace('Yesterday', 'yesterday')}.\`];
  parts.push(history.released ? \`Released \${history.released === 1 ? 'once' : \`\${history.released} times\`} before.\` : 'Never released before.');
  if (history.reported) parts.push(\`Reported by \${history.reported === 1 ? 'one person' : \`\${history.reported} people\`}.\`);
  return parts.join(' ');
}

function ExplainPanel({
  message,
  status,
  onClose,
  onRelease,
  onBlock,
  onDelete,
  onRestore,
}: {
  message: Message;
  status: Status;
  onClose?: () => void;
  onRelease: () => void;
  onBlock: () => void;
  onDelete: () => void;
  onRestore: () => void;
}) {
  const score = scoreOf(message);
  const total = message.history.weeks.reduce((sum, week) => sum + week, 0);
  const peak = Math.max(...message.history.weeks, 1);
  const isLinkHonest = message.link?.shown === message.link?.goes;
  return (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.actions)}>
        {status === 'held' ? (
          <>
            <Button label="Release" variant="primary" icon={<Icon icon={MailCheckIcon} size="sm" />} tooltip="Release (R)" onClick={onRelease} />
            <Button label="Block domain" icon={<Icon icon={BanIcon} size="sm" />} tooltip="Block domain (B)" onClick={onBlock} />
            <span {...stylex.props(s.grow)} />
            <IconButton label="Delete" tooltip="Delete (D)" icon={<Icon icon={Trash2Icon} />} variant="ghost" onClick={onDelete} />
          </>
        ) : (
          <>
            <Button label="Put back in quarantine" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={onRestore} />
            <span {...stylex.props(s.sub, s.grow)}>
              {status === 'released' ? 'Delivered' : status === 'blocked' ? 'Domain blocked' : 'Deleted'}
            </span>
          </>
        )}
        {onClose && (
          <IconButton label="Close" icon={<Icon icon={XIcon} />} variant="ghost" onClick={onClose} />
        )}
      </div>
      <div key={message.id} {...stylex.props(s.panelScroll)}>
        <Section>
          <Heading level={2} xstyle={s.subject}>
            {message.subject}
          </Heading>
          <div {...stylex.props(s.from)}>
            <Avatar name={message.name} size={36} tooltip={false} />
            <div {...stylex.props(s.fromText)}>
              <div {...stylex.props(s.strong)}>{message.name}</div>
              <div {...stylex.props(s.address)}>{addressOf(message)}</div>
              <div {...stylex.props(s.sub)}>To {message.to.join(', ')}</div>
            </div>
            <span {...stylex.props(s.fromTime)}>{message.time}</span>
          </div>
        </Section>

        <Section>
          <div {...stylex.props(s.verdictRow)}>
            <span aria-label={\`Score \${score.toFixed(1)} of 10\`} role="img" {...stylex.props(s.big(RISK_TEXT[riskOf(score)]))}>
              {score.toFixed(1)}
            </span>
            <span {...stylex.props(s.verdict)}>{message.verdict}</span>
          </div>
          <ScoreWaterfall message={message} />
        </Section>

        {message.imitates && (
          <Section title="Domain comparison">
            <dl {...stylex.props(s.lookalike)}>
              <dt {...stylex.props(s.lookTerm)}>Real</dt>
              <dd {...stylex.props(s.mono)}>{message.imitates}</dd>
              <dt {...stylex.props(s.lookTerm)}>This one</dt>
              <dd {...stylex.props(s.mono)}>
                <DiffText text={message.domain} reference={message.imitates} />
              </dd>
            </dl>
          </Section>
        )}

        <Section title="Sender checks">
          <div {...stylex.props(s.authGrid)}>
            {AUTH_KEYS.map(([key, label]) => (
              <div key={key}>
                <div {...stylex.props(s.authName)}>
                  <AuthGlyph state={message.auth[key][0]} />
                  {label}
                </div>
                <div {...stylex.props(s.authDetail)}>{message.auth[key][1]}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Message">
          <div {...stylex.props(s.paper)}>
            {message.body.map((text, index) => (
              <p key={index} {...stylex.props(s.para)} style={index === message.body.length - 1 ? {marginBottom: 0} : undefined}>
                {text}
              </p>
            ))}
            {message.link && (
              <dl {...stylex.props(s.linkBox)}>
                <dt {...stylex.props(s.lookTerm)}>Link says</dt>
                <dd {...stylex.props(s.mono)}>{message.link.shown}</dd>
                <dt {...stylex.props(s.lookTerm)}>Goes to</dt>
                <dd {...stylex.props(s.mono)}>
                  {isLinkHonest ? message.link.goes : <mark {...stylex.props(s.diff)}>{message.link.goes}</mark>}
                </dd>
              </dl>
            )}
            {message.file && (
              <div {...stylex.props(s.fileRow)}>
                <Icon icon={PaperclipIcon} size="sm" />
                {message.file}
              </div>
            )}
          </div>
        </Section>

        <Section title="Sender history">
          <div {...stylex.props(s.history)}>
            <div
              role="img"
              aria-label={\`\${plural(total, 'message')} in the last 8 weeks\`}
              {...stylex.props(s.weeks)}>
              {message.history.weeks.map((week, index) => (
                <span key={index} {...stylex.props(s.week(week ? 6 + (week / peak) * 26 : 2))} />
              ))}
            </div>
            <div {...stylex.props(s.historyText)}>
              {plural(total, 'message')} in 8 weeks. {historyLine(message)}
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

// ============= PAGE =============

type SortKey = 'score' | 'time';
type Confirm = {kind: 'release' | 'delete'; ids: string[]};

export default function SpamQuarantineConsole() {
  const showToast = useToast();
  const isPanelDocked = useMediaQuery('(min-width: 1180px)');

  const [statuses, setStatuses] = useState<Record<string, Status>>(INITIAL_STATUS);
  const [view, setView] = useState<View>('held');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<Range | null>(null);
  const [sort, setSort] = useState<SortKey>('score');
  const [openId, setOpenId] = useState('m1');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const statusOf = (id: string): Status => statuses[id] ?? 'held';
  const viewOf = (id: string): View => {
    const status = statusOf(id);
    return status === 'held' || status === 'released' ? status : 'removed';
  };
  const viewCounts = {held: 0, released: 0, removed: 0};
  MESSAGES.forEach(message => viewCounts[viewOf(message.id)]++);

  const needle = query.trim().toLowerCase();
  const searched = MESSAGES.filter(
    message =>
      viewOf(message.id) === view &&
      (needle === '' ||
        \`\${message.name} \${addressOf(message)} \${message.subject} \${message.to.join(' ')}\`
          .toLowerCase()
          .includes(needle)),
  );
  const rows = useMemo(
    () =>
      searched
        .filter(message => !range || (scoreOf(message) >= range.from && scoreOf(message) <= range.to))
        .sort((a, b) => (sort === 'score' ? scoreOf(b) - scoreOf(a) : b.minute - a.minute)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [statuses, view, needle, range, sort],
  );

  const open = rows.find(message => message.id === openId) ?? rows[0];
  const picked = rows.filter(message => checked.has(message.id)).map(message => message.id);

  const openRow = (id: string) => {
    setOpenId(id);
    if (!isPanelDocked) setIsDrawerOpen(true);
  };
  const step = (by: number) => {
    if (!open) return;
    const next = rows[rows.indexOf(open) + by];
    if (next) {
      setOpenId(next.id);
      document.getElementById(\`weir-\${next.id}\`)?.scrollIntoView({block: 'nearest'});
    }
  };
  const toggle = (id: string) =>
    setChecked(current => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  /** The one place a verdict is applied. Every surface goes through it. */
  const decide = (ids: string[], status: Status, body: string) => {
    if (ids.length === 0) return;
    const before = statuses;
    const gone = new Set(ids);
    const from = open ? rows.indexOf(open) : 0;
    const next =
      rows.slice(from).find(message => !gone.has(message.id)) ??
      rows.slice(0, from).reverse().find(message => !gone.has(message.id));
    setStatuses({...statuses, ...Object.fromEntries(ids.map(id => [id, status]))});
    setChecked(new Set());
    if (next) setOpenId(next.id);
    setIsDrawerOpen(false);
    const dismiss = showToast({
      body,
      uniqueID: 'weir-verdict',
      collisionBehavior: 'overwrite',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          onClick={() => {
            setStatuses(before);
            setOpenId(ids[0]);
            dismiss();
          }}
        />
      ),
    });
  };

  const byId = (id: string) => MESSAGES.find(message => message.id === id) as Message;
  const release = (ids: string[], isConfirmed = false) => {
    if (ids.length === 0) return;
    if (!isConfirmed && ids.some(id => scoreOf(byId(id)) >= 8)) {
      setConfirm({kind: 'release', ids});
      return;
    }
    decide(ids, 'released', ids.length === 1 ? \`Released to \${byId(ids[0]).to.join(' and ')}\` : \`Released \${plural(ids.length, 'message')}\`);
  };
  const block = (ids: string[]) => {
    const domains = [...new Set(ids.map(id => byId(id).domain))];
    const affected = MESSAGES.filter(
      message => statusOf(message.id) === 'held' && domains.includes(message.domain),
    ).map(message => message.id);
    decide(
      affected,
      'blocked',
      \`Blocked \${domains.length === 1 ? domains[0] : plural(domains.length, 'domain')}, removed \${plural(affected.length, 'message')}\`,
    );
  };
  const remove = (ids: string[]) => ids.length > 0 && setConfirm({kind: 'delete', ids});

  const isHeldView = view === 'held';
  const targets = picked.length ? picked : open ? [open.id] : [];
  useHotkeys([
    {keys: 'j', onPress: () => step(1)},
    {keys: 'k', onPress: () => step(-1)},
    {keys: 'x', onPress: () => open && isHeldView && toggle(open.id)},
    {keys: 'r', onPress: () => isHeldView && !confirm && release(targets)},
    {keys: 'b', onPress: () => isHeldView && !confirm && block(targets)},
    {keys: 'd', onPress: () => isHeldView && !confirm && remove(targets)},
  ]);

  const isFiltered = needle !== '' || range !== null;
  const clearFilters = () => {
    setQuery('');
    setRange(null);
  };
  const highInConfirm = confirm?.ids.filter(id => scoreOf(byId(id)) >= 8).length ?? 0;

  const panel = open && (
    <ExplainPanel
      message={open}
      status={statusOf(open.id)}
      onClose={isPanelDocked ? undefined : () => setIsDrawerOpen(false)}
      onRelease={() => release([open.id])}
      onBlock={() => block([open.id])}
      onDelete={() => remove([open.id])}
      onRestore={() => decide([open.id], 'held', 'Put back in quarantine')}
    />
  );

  const sortButton = (key: SortKey, label: string, isEnd = false) => (
    <button
      type="button"
      aria-label={\`Sort by \${label.toLowerCase()}\`}
      aria-pressed={sort === key}
      onClick={() => setSort(key)}
      {...stylex.props(s.sort, sort === key && s.sortOn, isEnd && s.sortEnd)}>
      {label}
      {sort === key && <Icon icon={ArrowDownIcon} size="xsm" />}
    </button>
  );

  return (
    <div {...stylex.props(s.root)} style={TOKENS}>
      <Layout
        height="fill"
        padding={0}
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <WeirMark />
              <Heading level={1} xstyle={s.title}>
                Quarantine
              </Heading>
              <span {...stylex.props(s.org)}>fernhill.example</span>
              <div {...stylex.props(s.headerEnd)}>
                <span {...stylex.props(s.stat)}>
                  <span {...stylex.props(s.statStrong)}>312</span> blocked before delivery today
                </span>
                <SegmentedControl
                  label="Queue"
                  value={view}
                  size="sm"
                  onChange={value => {
                    setView(value as View);
                    setChecked(new Set());
                    setRange(null);
                  }}>
                  <SegmentedControlItem value="held" label={\`Held \${viewCounts.held}\`} />
                  <SegmentedControlItem value="released" label={\`Released \${viewCounts.released}\`} />
                  <SegmentedControlItem value="removed" label={\`Removed \${viewCounts.removed}\`} />
                </SegmentedControl>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} label="Quarantined mail">
            <div {...stylex.props(s.pane)}>
              <div {...stylex.props(s.filters)}>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Search quarantine"
                    isLabelHidden
                    startIcon={SearchIcon}
                    placeholder="Sender, domain, subject"
                    value={query}
                    onChange={setQuery}
                    hasClear
                    width="100%"
                  />
                </div>
                <div role="group" aria-label="Filter by risk" {...stylex.props(s.pills)}>
                  {RISK_RANGES.map(risk => {
                    const isOn = range?.from === risk.from && range.to === risk.to;
                    const count = searched.filter(message => riskOf(scoreOf(message)) === risk.id).length;
                    return (
                      <button
                        key={risk.id}
                        type="button"
                        aria-pressed={isOn}
                        onClick={() => setRange(isOn ? null : {from: risk.from, to: risk.to})}
                        {...stylex.props(s.pill, isOn && s.pillOn)}>
                        <span {...stylex.props(s.pillDot(RISK_FILL[risk.id]))} />
                        {risk.label}
                        <span {...stylex.props(s.pillCount)}>{count}</span>
                      </button>
                    );
                  })}
                </div>
                <ScoreHistogram scores={searched.map(scoreOf)} range={range} onRange={setRange} />
              </div>

              <div {...stylex.props(s.scroll, picked.length > 0 && s.scrollPad)}>
                {rows.length > 0 && (
                  <div {...stylex.props(s.head, s.grid)}>
                    {isHeldView ? (
                      <CheckboxInput
                        label="Select all"
                        isLabelHidden
                        size="sm"
                        value={picked.length === 0 ? false : picked.length === rows.length ? true : 'indeterminate'}
                        onChange={() =>
                          setChecked(picked.length === rows.length ? new Set() : new Set(rows.map(message => message.id)))
                        }
                      />
                    ) : (
                      <span />
                    )}
                    {sortButton('score', 'Score')}
                    <span>Sender</span>
                    <span>Subject and main reason</span>
                    <span {...stylex.props(s.authCol)}>Sender checks</span>
                    {sortButton('time', 'Received', true)}
                  </div>
                )}
                {rows.map(message => (
                  <div
                    key={message.id}
                    id={\`weir-\${message.id}\`}
                    {...stylex.props(s.row, s.grid, isPanelDocked && open?.id === message.id && s.rowOpen)}>
                    <div {...stylex.props(s.check)}>
                      {isHeldView && (
                        <CheckboxInput
                          label={\`Select \${message.subject}\`}
                          isLabelHidden
                          size="sm"
                          value={checked.has(message.id)}
                          onChange={() => toggle(message.id)}
                        />
                      )}
                    </div>
                    <ScoreMeter score={scoreOf(message)} />
                    <div {...stylex.props(s.two, s.desktopOnly)}>
                      <div {...stylex.props(s.clip, s.strong)}>{message.name}</div>
                      <div {...stylex.props(s.clip, s.sub)}>{message.domain}</div>
                    </div>
                    <div {...stylex.props(s.two)}>
                      <div {...stylex.props(s.phoneLine)}>
                        <span {...stylex.props(s.clip, s.strong)}>{message.name}</span>
                        <span {...stylex.props(s.phoneTime)}>{message.time}</span>
                      </div>
                      <button
                        type="button"
                        aria-current={open?.id === message.id || undefined}
                        onClick={() => openRow(message.id)}
                        {...stylex.props(s.rowButton)}>
                        {message.subject}
                      </button>
                      <div {...stylex.props(s.clip, s.sub)}>
                        {message.rules[0].label}
                        {\`, \${message.rules[1].label.charAt(0).toLowerCase()}\${message.rules[1].label.slice(1)}\`}
                      </div>
                    </div>
                    <div {...stylex.props(s.authCol)}>
                      <AuthMini auth={message.auth} />
                    </div>
                    <span {...stylex.props(s.time, s.desktopOnly)}>{message.time}</span>
                  </div>
                ))}
                {rows.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      icon={<Icon icon={isFiltered ? SearchIcon : InboxIcon} size="lg" />}
                      title={isFiltered ? 'No messages match' : isHeldView ? 'Nothing is being held' : 'Nothing here yet'}
                      description={
                        isFiltered
                          ? 'Try another sender or a wider score range.'
                          : isHeldView
                            ? 'New suspicious mail will wait here for you.'
                            : 'Messages show up here after you decide on them.'
                      }
                      actions={isFiltered ? <Button label="Clear filters" onClick={clearFilters} /> : undefined}
                    />
                  </div>
                )}
              </div>

              {picked.length > 0 && isHeldView && (
                <div role="toolbar" aria-label="Actions for selected messages" {...stylex.props(s.bulk)}>
                  <span {...stylex.props(s.bulkCount)}>{picked.length} selected</span>
                  <BulkButton label="Release" icon={CheckIcon} onClick={() => release(picked)} />
                  <BulkButton label="Block domains" icon={BanIcon} onClick={() => block(picked)} />
                  <BulkButton label="Delete" icon={Trash2Icon} onClick={() => remove(picked)} />
                  <span {...stylex.props(s.bulkLine)} />
                  <BulkButton label="Clear selection" icon={XIcon} isIconOnly onClick={() => setChecked(new Set())} />
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isPanelDocked && panel ? (
            <LayoutPanel width={440} padding={0} hasDivider isScrollable={false} label="Why this message was held">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />

      {!isPanelDocked && panel && (
        <Drawer
          isOpen={isDrawerOpen}
          onOpenChange={setIsDrawerOpen}
          side="end"
          width={440}
          padding={0}
          label="Why this message was held"
          experimental={{isFullWidthOnMobile: true}}>
          {panel}
        </Drawer>
      )}

      <AlertDialog
        isOpen={confirm !== null}
        onOpenChange={isOpen => !isOpen && setConfirm(null)}
        title={
          confirm?.kind === 'release'
            ? confirm.ids.length === 1
              ? 'Release a high-risk message?'
              : \`Release \${confirm.ids.length} messages?\`
            : \`Delete \${plural(confirm?.ids.length ?? 0, 'message')}?\`
        }
        description={
          confirm?.kind === 'release'
            ? confirm.ids.length === 1
              ? \`It scored \${scoreOf(byId(confirm.ids[0])).toFixed(1)} and will reach \${byId(confirm.ids[0]).to.join(' and ')} with its links and files intact.\`
              : \`\${highInConfirm} of them scored 8.0 or higher. Their links and files will work.\`
            : 'The people it was sent to will not be told. You can undo this until the notice closes.'
        }
        actionLabel={confirm?.kind === 'release' ? 'Release anyway' : 'Delete'}
        onAction={() => {
          if (confirm?.kind === 'release') release(confirm.ids, true);
          else if (confirm) decide(confirm.ids, 'deleted', \`Deleted \${plural(confirm.ids.length, 'message')}\`);
          setConfirm(null);
        }}
      />
    </div>
  );
}

function BulkButton({
  label,
  icon,
  isIconOnly,
  onClick,
}: {
  label: string;
  icon: typeof XIcon;
  isIconOnly?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} {...stylex.props(s.bulkButton)}>
      <Icon icon={icon} size="sm" color="inherit" />
      {!isIconOnly && <span {...stylex.props(s.bulkLabel)}>{label}</span>}
    </button>
  );
}
`;export{e as default};