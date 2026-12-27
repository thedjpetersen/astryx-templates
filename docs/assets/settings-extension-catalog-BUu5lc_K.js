var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Extension Catalog Settings: find, install, and govern assistant extensions.
 *
 * Frame: LayoutHeader (mark, title, Discover | Installed | Published tabs,
 * install scope) | main column (filters, then a two-up directory or a list) |
 * extension inspector (LayoutPanel end, 368px) with permissions.
 *
 * The header scope is the one piece of global state. Every install, switch,
 * and permission belongs to either you or the workspace, so changing scope
 * changes what reads as installed everywhere on the page.
 *
 * Responsive contract:
 * - >=1160px: inspector docked at the end edge, directory in two columns.
 * - <1160px: inspector opens in a Drawer when an extension is picked.
 * - <=720px: tabs and scope take their own header rows, the directory is one
 *   column, category chips scroll sideways, and list rows drop the version,
 *   permission glyphs, last-used, and trend columns.
 *
 * Container policy: the directory and lists are single bordered panels divided
 * by hairlines. Only the inspector's permission group is boxed again.
 *
 * Fixture policy: fixed data, no clocks, randomness, or network assets.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {
  ActivityIcon,
  BadgeCheckIcon,
  CalendarDaysIcon,
  CheckIcon,
  CodeXmlIcon,
  DatabaseIcon,
  FileTextIcon,
  GitPullRequestIcon,
  GlobeIcon,
  InboxIcon,
  LanguagesIcon,
  LockIcon,
  MessageSquareTextIcon,
  PackageOpenIcon,
  PenToolIcon,
  ReceiptTextIcon,
  ScrollTextIcon,
  SearchIcon,
  SearchXIcon,
  SirenIcon,
  SparklesIcon,
  TerminalIcon,
  TrendingDownIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Glyph = typeof SearchIcon;
type Scope = 'personal' | 'workspace';
type View = 'discover' | 'installed' | 'published';
type Category = 'Engineering' | 'Data' | 'Productivity' | 'Support' | 'Operations' | 'Design';
type Access = 'Read' | 'Write' | 'Network';

interface Permission {
  id: string;
  label: string;
  detail: string;
  access: Access;
  icon: Glyph;
  /** The extension does not work without it, so it cannot be turned off. */
  isRequired?: boolean;
}

interface Extension {
  slug: string;
  name: string;
  summary: string;
  author: string;
  isVerified?: boolean;
  category: Category;
  installs: number;
  version: string;
  size: string;
  updated: string;
  change: string;
  commands: [name: string, use: string][];
  permissions: Permission[];
  icon: Glyph;
  tile: [from: string, to: string];
}

interface Install {
  version: string;
  isEnabled: boolean;
  grants: string[];
  lastUsed: string;
  /** Turned off by a workspace admin; members cannot turn it back on. */
  isLocked?: boolean;
}

const perm = (
  id: string,
  label: string,
  detail: string,
  access: Access,
  icon: Glyph,
  isRequired = false,
): Permission => ({id, label, detail, access, icon, isRequired});

const CATALOG: Extension[] = [
  {
    slug: 'pull-request-review',
    name: 'Pull Request Review',
    summary:
      'Reads each open pull request, flags the risky parts, and drafts comments you approve.',
    author: 'Lena Fischer',
    isVerified: true,
    category: 'Engineering',
    installs: 4812,
    version: '2.4.1',
    size: '1.2 MB',
    updated: 'Dec 18',
    change: 'Skips generated files and lockfiles, so reviews finish about twice as fast.',
    commands: [
      ['/review', 'Review the open pull request'],
      ['/explain-diff', 'Summarize what changed and why'],
    ],
    permissions: [
      perm('code', 'Source code', 'Repositories you can already open', 'Read', CodeXmlIcon, true),
      perm(
        'comments',
        'Review comments',
        'Posts only after you approve',
        'Write',
        MessageSquareTextIcon,
      ),
      perm('ci', 'Build results', 'Logs from failed checks', 'Read', ActivityIcon),
    ],
    icon: GitPullRequestIcon,
    tile: ['#7C6BF2', '#5442D6'],
  },
  {
    slug: 'warehouse-sql',
    name: 'Warehouse SQL',
    summary: 'Runs read-only queries on the analytics warehouse and returns the table in chat.',
    author: 'Marcus Osei',
    isVerified: true,
    category: 'Data',
    installs: 3241,
    version: '1.8.0',
    size: '840 KB',
    updated: 'Dec 11',
    change: 'Shows the estimated scan size before a query runs.',
    commands: [
      ['/sql', 'Run a query'],
      ['/schema', 'Describe a table'],
    ],
    permissions: [
      perm(
        'warehouse',
        'Warehouse tables',
        'Read-only role, 30s limit',
        'Read',
        DatabaseIcon,
        true,
      ),
      perm('files', 'Export files', 'Saves CSV results to your files', 'Write', FileTextIcon),
    ],
    icon: DatabaseIcon,
    tile: ['#2F9BE8', '#1267B8'],
  },
  {
    slug: 'calendar-sync',
    name: 'Calendar Sync',
    summary: 'Keeps personal and work calendars in step and catches double bookings early.',
    author: 'Ana Duarte',
    category: 'Productivity',
    installs: 2907,
    version: '0.9.3',
    size: '410 KB',
    updated: 'Nov 29',
    change: 'Handles events that cross a daylight-saving change.',
    commands: [['/free', 'Find a time that works for everyone']],
    permissions: [
      perm(
        'calendar',
        'Calendar events',
        'Titles, times, and guests',
        'Read',
        CalendarDaysIcon,
        true,
      ),
      perm(
        'calendar-write',
        'Create events',
        'Adds holds on your behalf',
        'Write',
        CalendarDaysIcon,
      ),
    ],
    icon: CalendarDaysIcon,
    tile: ['#F2725C', '#C93F2C'],
  },
  {
    slug: 'standup-digest',
    name: 'Standup Digest',
    summary: 'Collects updates from linked channels and posts one short summary every morning.',
    author: 'Tessa Brook',
    category: 'Productivity',
    installs: 2104,
    version: '1.2.0',
    size: '320 KB',
    updated: 'Dec 2',
    change: 'Groups updates by project instead of by person.',
    commands: [['/standup', 'Post the digest now']],
    permissions: [
      perm(
        'channels',
        'Channel messages',
        'Only channels you link',
        'Read',
        MessageSquareTextIcon,
        true,
      ),
      perm('post', 'Post messages', 'One digest per day', 'Write', MessageSquareTextIcon),
    ],
    icon: MessageSquareTextIcon,
    tile: ['#3BB273', '#1C7F4B'],
  },
  {
    slug: 'release-notes',
    name: 'Release Notes',
    summary: 'Turns merged pull requests into a draft changelog, grouped by feature area.',
    author: 'Iris Kwon',
    category: 'Engineering',
    installs: 1663,
    version: '3.0.2',
    size: '560 KB',
    updated: 'Dec 20',
    change: 'Links every line back to its pull request.',
    commands: [['/changelog', 'Draft notes since the last tag']],
    permissions: [
      perm('code', 'Merged changes', 'Titles, labels, and authors', 'Read', CodeXmlIcon, true),
      perm('files', 'Documents', 'Creates one draft per release', 'Write', FileTextIcon),
    ],
    icon: ScrollTextIcon,
    tile: ['#E0962A', '#A9640B'],
  },
  {
    slug: 'incident-timeline',
    name: 'Incident Timeline',
    summary: 'Builds a timeline from alerts, deploys, and chat while an incident is still open.',
    author: 'Rafael Nunes',
    isVerified: true,
    category: 'Operations',
    installs: 1418,
    version: '1.5.4',
    size: '980 KB',
    updated: 'Dec 15',
    change: 'Adds deploy markers from every region.',
    commands: [
      ['/incident', 'Open the live timeline'],
      ['/handoff', 'Write a handoff note'],
    ],
    permissions: [
      perm('alerts', 'Alerts and deploys', 'Last 30 days', 'Read', ActivityIcon, true),
      perm(
        'channels',
        'Incident channels',
        'Public incident rooms only',
        'Read',
        MessageSquareTextIcon,
      ),
      perm('status', 'Status page', 'Sends updates to status.acme.dev', 'Network', GlobeIcon),
    ],
    icon: SirenIcon,
    tile: ['#EF5277', '#B92049'],
  },
  {
    slug: 'inbox-triage',
    name: 'Inbox Triage',
    summary: 'Labels new support mail, drafts replies to the easy ones, and escalates the rest.',
    author: 'Noor Haddad',
    category: 'Support',
    installs: 1196,
    version: '2.1.0',
    size: '720 KB',
    updated: 'Dec 9',
    change: 'Learns from the labels you correct.',
    commands: [['/triage', 'Sort everything unread']],
    permissions: [
      perm('mail', 'Support inbox', 'support@ only', 'Read', InboxIcon, true),
      perm('mail-write', 'Draft replies', 'Never sends without you', 'Write', InboxIcon),
    ],
    icon: InboxIcon,
    tile: ['#28AEB4', '#0D777C'],
  },
  {
    slug: 'log-tail',
    name: 'Log Tail',
    summary: 'Streams service logs into the chat and points out the first line that looks wrong.',
    author: 'Owen Doyle',
    category: 'Engineering',
    installs: 987,
    version: '0.7.1',
    size: '290 KB',
    updated: 'Dec 5',
    change: 'Keeps your filters when the stream reconnects.',
    commands: [['/tail', 'Follow a service']],
    permissions: [
      perm('logs', 'Service logs', 'Production and staging', 'Read', TerminalIcon, true),
    ],
    icon: TerminalIcon,
    tile: ['#5B6675', '#2F3743'],
  },
  {
    slug: 'design-inspector',
    name: 'Design Inspector',
    summary: 'Compares a mockup with the built page and lists spacing and color differences.',
    author: 'Hana Watanabe',
    category: 'Design',
    installs: 842,
    version: '1.0.6',
    size: '1.9 MB',
    updated: 'Nov 21',
    change: 'Reads dark mode variables.',
    commands: [['/compare', 'Compare a frame with a URL']],
    permissions: [
      perm('design', 'Design files', 'Files shared with you', 'Read', PenToolIcon, true),
      perm('web', 'Preview sites', 'Loads *.preview.acme.dev', 'Network', GlobeIcon),
    ],
    icon: PenToolIcon,
    tile: ['#D661C4', '#9A2C8A'],
  },
  {
    slug: 'receipt-capture',
    name: 'Receipt Capture',
    summary: 'Pulls totals and dates out of photographed receipts and files the expense line.',
    author: 'Sofia Lindqvist',
    category: 'Operations',
    installs: 731,
    version: '1.3.3',
    size: '640 KB',
    updated: 'Oct 30',
    change: 'Supports receipts in 14 more currencies.',
    commands: [['/expense', 'File a receipt']],
    permissions: [
      perm('files', 'Uploaded images', 'Only images you attach', 'Read', FileTextIcon, true),
      perm('expenses', 'Expense reports', 'Adds lines to open reports', 'Write', ReceiptTextIcon),
    ],
    icon: ReceiptTextIcon,
    tile: ['#7FA63A', '#4F7313'],
  },
  {
    slug: 'translate',
    name: 'Translate',
    summary: 'Translates a message in place and keeps product names and code untouched.',
    author: 'Tomás Herrera',
    category: 'Productivity',
    installs: 688,
    version: '2.2.0',
    size: '380 KB',
    updated: 'Dec 1',
    change: 'Adds a shared glossary per workspace.',
    commands: [['/translate', 'Translate the last message']],
    permissions: [
      perm(
        'chat',
        'Current conversation',
        'Only when you run it',
        'Read',
        MessageSquareTextIcon,
        true,
      ),
      perm('web', 'Translation service', 'Sends text to an outside service', 'Network', GlobeIcon),
    ],
    icon: LanguagesIcon,
    tile: ['#4B7BEC', '#2A4FB8'],
  },
  {
    slug: 'churn-signals',
    name: 'Churn Signals',
    summary: 'Watches usage for accounts near renewal and tells the owner when one goes quiet.',
    author: 'Grace Mbeki',
    category: 'Support',
    installs: 512,
    version: '0.4.0',
    size: '450 KB',
    updated: 'Dec 16',
    change: 'First public version.',
    commands: [['/at-risk', 'List accounts that need a call']],
    permissions: [
      perm('usage', 'Product usage', 'Daily totals by account', 'Read', TrendingDownIcon, true),
      perm('crm', 'Account notes', 'Adds one note per alert', 'Write', FileTextIcon),
    ],
    icon: TrendingDownIcon,
    tile: ['#B0764A', '#7A4521'],
  },
];
const BY_SLUG = new Map(CATALOG.map(item => [item.slug, item]));

const CATEGORIES: Category[] = [
  'Engineering',
  'Productivity',
  'Data',
  'Operations',
  'Support',
  'Design',
];

const keyOf = (scope: Scope, slug: string) => \`\${scope}:\${slug}\`;

const INITIAL_INSTALLS: Record<string, Install> = {
  'workspace:pull-request-review': {
    version: '2.3.0',
    isEnabled: true,
    grants: ['code', 'comments'],
    lastUsed: '4m ago',
  },
  'workspace:warehouse-sql': {
    version: '1.8.0',
    isEnabled: true,
    grants: ['warehouse'],
    lastUsed: '1h ago',
  },
  'workspace:incident-timeline': {
    version: '1.5.1',
    isEnabled: true,
    grants: ['alerts', 'channels', 'status'],
    lastUsed: 'Yesterday',
  },
  'workspace:standup-digest': {
    version: '1.2.0',
    isEnabled: true,
    grants: ['channels', 'post'],
    lastUsed: '9:00 AM',
  },
  'workspace:translate': {
    version: '2.2.0',
    isEnabled: false,
    grants: ['chat', 'web'],
    lastUsed: 'Dec 3',
    isLocked: true,
  },
  'personal:calendar-sync': {
    version: '0.9.3',
    isEnabled: true,
    grants: ['calendar', 'calendar-write'],
    lastUsed: '12m ago',
  },
  'personal:log-tail': {version: '0.6.8', isEnabled: false, grants: ['logs'], lastUsed: 'Dec 14'},
};

interface Published {
  slug: string;
  name: string;
  summary: string;
  status: 'live' | 'draft';
  version: string;
  weekly: number[];
  edited: string;
  icon: Glyph;
  tile: [string, string];
}

const INITIAL_PUBLISHED: Published[] = [
  {
    slug: 'oncall-brief',
    name: 'On-call Brief',
    summary: 'Hands the next person a one-page summary of the shift.',
    status: 'live',
    version: '1.1.0',
    weekly: [8, 11, 9, 16, 21, 24, 33, 41],
    edited: 'Edited Dec 19',
    icon: SirenIcon,
    tile: ['#EF5277', '#B92049'],
  },
  {
    slug: 'spec-checker',
    name: 'Spec Checker',
    summary: 'Compares a pull request with the design document it claims to follow.',
    status: 'live',
    version: '0.8.2',
    weekly: [22, 19, 24, 23, 20, 26, 25, 27],
    edited: 'Edited Dec 7',
    icon: FileTextIcon,
    tile: ['#2F9BE8', '#1267B8'],
  },
  {
    slug: 'launch-countdown',
    name: 'Launch Countdown',
    summary: 'Posts what is still open for a launch, every day until the date.',
    status: 'draft',
    version: '0.1.0',
    weekly: [],
    edited: 'Edited 2h ago',
    icon: SparklesIcon,
    tile: ['#E0962A', '#A9640B'],
  },
];

const count = (n: number) => n.toLocaleString('en-US');
const SCOPE_NAME: Record<Scope, string> = {personal: 'Personal', workspace: 'Acme Robotics'};

// ============= STYLES =============

const PALETTE = {
  '--ec-brand': 'light-dark(#C2410C, #FF9D66)',
  '--ec-brand-soft': 'light-dark(#FCE9DD, #41291C)',
  '--ec-brand-ink': 'light-dark(#8A2C05, #FFC7A6)',
  '--ec-read': 'light-dark(#3E6B8C, #8FC1E6)',
  '--ec-write': 'light-dark(#9A5B00, #F0B95A)',
  '--ec-network': 'light-dark(#8A2F86, #E79BE2)',
} as CSSProperties;

const COMPACT = '@media (max-width: 720px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const fill = stylex.keyframes({from: {transform: 'scaleX(0)'}, to: {transform: 'scaleX(1)'}});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-2)',
    minWidth: 0,
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'var(--spacing-4)'},
  tabs: {
    minWidth: 0,
    marginInlineEnd: {default: 'auto', [COMPACT]: 0},
    order: {default: 0, [COMPACT]: 2},
    flexBasis: {default: 'auto', [COMPACT]: '100%'},
  },
  scope: {marginInlineStart: 'auto'},
  tabCount: {
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1120,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  toolbar: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)'},
  search: {flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0},
  chips: {
    display: 'flex',
    gap: 'var(--spacing-1)',
    marginInline: -4,
    paddingInline: 4,
    paddingBlock: 2,
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    height: {default: 30, [COMPACT]: 36},
    paddingBlock: 0,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  chipOn: {
    backgroundColor: {default: 'var(--ec-brand-soft)', ':hover': 'var(--ec-brand-soft)'},
    color: 'var(--ec-brand-ink)',
  },
  chipCount: {fontSize: 12, fontVariantNumeric: 'tabular-nums', opacity: 0.8},

  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  // The 1px gap over a border-colored ground draws every hairline once.
  directory: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      '@media (max-width: 860px)': 'minmax(0, 1fr)',
    },
    marginBlockEnd: -1,
    marginInlineEnd: -1,
  },
  cell: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    alignItems: 'start',
    padding: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderInlineEndWidth: 1,
    borderBlockStartWidth: 0,
    borderInlineStartWidth: 0,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  picked: {
    backgroundColor: {
      default: 'var(--color-overlay-pressed)',
      ':hover': 'var(--color-overlay-pressed)',
    },
  },
  // The name is the real button; its overlay makes the whole cell clickable.
  hit: {
    display: 'inline',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 2,
      borderRadius: 10,
      outlineWidth: 2,
      outlineStyle: 'solid',
      outlineColor: 'transparent',
    },
    ':focus-visible::after': {outlineColor: 'var(--color-accent)'},
  },
  nameLine: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, minWidth: 0},
  verified: {display: 'inline-flex', color: 'var(--ec-brand)'},
  summary: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  byline: {
    marginBlockStart: 6,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  action: {
    position: 'relative',
    zIndex: 1,
    minWidth: 76,
    display: 'flex',
    justifyContent: 'flex-end',
  },
  installed: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 28,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  progress: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 6,
    paddingBlockStart: 4,
    fontSize: 12,
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
  },
  progressTrack: {
    width: 72,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-border-emphasized)',
    overflow: 'hidden',
  },
  progressFill: {
    display: 'block',
    height: '100%',
    backgroundColor: 'var(--ec-brand)',
    transformOrigin: 'left',
    animationName: fill,
    animationDuration: '1.3s',
    animationTimingFunction: 'cubic-bezier(0.3, 0.5, 0.4, 1)',
    animationFillMode: 'both',
  },

  // ---- lists ----
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {
      default: '36px minmax(0, 1fr) 84px 88px auto',
      [COMPACT]: '36px minmax(0, 1fr) auto',
    },
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    minHeight: 64,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  publishedRow: {
    gridTemplateColumns: {
      default: '36px minmax(0, 1fr) 176px 104px',
      [COMPACT]: '36px minmax(0, 1fr) auto',
    },
  },
  wideOnly: {display: {default: 'flex', [COMPACT]: 'none'}},
  oneLine: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  version: {
    display: {default: 'inline', [COMPACT]: 'none'},
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  glyphs: {alignItems: 'center', gap: 8},
  glyph: {display: 'inline-flex', cursor: 'default'},
  muted: {
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  controls: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 20,
    paddingInline: 8,
    borderRadius: 'var(--radius-full)',
    fontSize: 12,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-secondary)',
  },
  pillUpdate: {backgroundColor: 'var(--ec-brand-soft)', color: 'var(--ec-brand-ink)'},
  pillLive: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)'},
  spark: {width: 72, height: 24, flexShrink: 0},
  trend: {alignItems: 'center', justifyContent: 'flex-end', gap: 'var(--spacing-3)'},

  // ---- inspector ----
  inspector: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  hero: {
    display: 'grid',
    gridTemplateColumns: '52px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
  },
  heroName: {fontSize: 18, lineHeight: '24px', textWrap: 'balance'},
  description: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    margin: 0,
    paddingBlock: 'var(--spacing-3)',
    borderBlockWidth: 1,
    borderInlineWidth: 0,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  factLabel: {fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  factValue: {
    margin: 0,
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  installBar: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 36},
  grow: {flexGrow: 1, minWidth: 0},
  section: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  manage: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  sectionHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  sectionTitle: {fontSize: 13, lineHeight: '18px'},
  group: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
  },
  permission: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 56,
    paddingBlock: 8,
    paddingInline: 12,
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  permissionLabel: {
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 500,
    color: 'var(--color-text-primary)',
  },
  permissionDetail: {fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  access: {fontSize: 12, fontWeight: 600, marginInlineStart: 6},
  required: {display: 'inline-flex', paddingInline: 10, color: 'var(--color-text-secondary)'},
  command: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  commandName: {
    fontFamily: 'var(--font-family-code)',
    color: 'var(--color-text-primary)',
    whiteSpace: 'nowrap',
  },
  drawerBody: {padding: 'var(--spacing-5)', overflowY: 'auto', height: '100%'},
  empty: {padding: 'var(--spacing-8)'},
});

// ============= GLYPHS =============

/** Two plates that lock together: the thing you have and the thing you add. */
function CatalogMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--ec-brand)" />
      <path
        d="M7 9.5A1.5 1.5 0 0 1 8.5 8H13v3a2 2 0 1 0 4 0V8h2.5A1.5 1.5 0 0 1 21 9.5V13h-3a2 2 0 1 0 0 4h3v2.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 7 19.5Z"
        fill="var(--color-background-surface)"
      />
    </svg>
  );
}

function Tile({icon: Glyph, colors, size}: {icon: Glyph; colors: [string, string]; size: number}) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.27),
        color: '#fff',
        backgroundImage: \`linear-gradient(160deg, \${colors[0]}, \${colors[1]})\`,
        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.14)',
      }}>
      <Glyph size={Math.round(size * 0.5)} strokeWidth={2} />
    </span>
  );
}

const ACCESS_COLOR: Record<Access, string> = {
  Read: 'var(--ec-read)',
  Write: 'var(--ec-write)',
  Network: 'var(--ec-network)',
};

function Sparkline({values}: {values: number[]}) {
  const max = Math.max(...values);
  const points = values.map(
    (value, i) => \`\${2 + (i / (values.length - 1)) * 68},\${21 - (value / max) * 17}\`,
  );
  return (
    <svg viewBox="0 0 72 24" aria-hidden="true" {...stylex.props(s.spark)}>
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke="var(--ec-brand)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={70}
        cy={21 - (values[values.length - 1] / max) * 17}
        r="2.25"
        fill="var(--ec-brand)"
      />
    </svg>
  );
}

function Progress({label}: {label: string}) {
  return (
    <span role="status" {...stylex.props(s.progress)}>
      {label}
      <span {...stylex.props(s.progressTrack)}>
        <span {...stylex.props(s.progressFill)} />
      </span>
    </span>
  );
}

// ============= INSPECTOR =============

function Inspector({
  item,
  scope,
  install,
  busy,
  onInstall,
  onToggle,
  onGrant,
  onUninstall,
  onClose,
}: {
  item: Extension;
  scope: Scope;
  install?: Install;
  busy?: 'Installing' | 'Updating';
  onInstall: () => void;
  onToggle: (next: boolean) => void;
  onGrant: (id: string, next: boolean) => void;
  onUninstall: () => void;
  onClose?: () => void;
}) {
  const hasUpdate = install != null && install.version !== item.version;
  const granted = install?.grants.length ?? 0;
  const facts: [string, string][] = [
    ['Installs', count(item.installs)],
    ['Version', item.version],
    ['Size', item.size],
  ];
  return (
    <div {...stylex.props(s.inspector)}>
      <div {...stylex.props(s.hero)}>
        <Tile icon={item.icon} colors={item.tile} size={52} />
        <div>
          <Heading level={2} xstyle={s.heroName}>
            {item.name}
          </Heading>
          <span {...stylex.props(s.nameLine, s.muted)}>
            {item.author}
            {item.isVerified === true && (
              <span {...stylex.props(s.verified)}>
                <BadgeCheckIcon size={14} aria-label="Verified author" />
              </span>
            )}
          </span>
        </div>
        {onClose != null && (
          <IconButton
            label="Close"
            size="sm"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={onClose}
          />
        )}
      </div>

      <p {...stylex.props(s.description)}>{item.summary}</p>

      {busy != null ? (
        <div {...stylex.props(s.installBar)}>
          <Button label={\`\${busy} for \${SCOPE_NAME[scope]}\`} width="100%" size="lg" isLoading />
        </div>
      ) : install == null ? (
        <Button
          label={scope === 'personal' ? 'Install for me' : \`Install for \${SCOPE_NAME.workspace}\`}
          variant="primary"
          size="lg"
          width="100%"
          onClick={onInstall}
        />
      ) : (
        <div {...stylex.props(s.manage)}>
          {install.isLocked === true && (
            <Banner
              status="warning"
              title="Turned off by an admin"
              description="It sends text to an outside service. Ask Priya Raman to turn it back on."
            />
          )}
          <div {...stylex.props(s.installBar)}>
            <div {...stylex.props(s.grow)}>
              <Switch
                label={install.isEnabled ? 'On' : 'Off'}
                description={
                  scope === 'personal' ? 'Only for you' : \`Everyone in \${SCOPE_NAME.workspace}\`
                }
                value={install.isEnabled}
                isDisabled={install.isLocked}
                onChange={onToggle}
              />
            </div>
            <Button label="Uninstall" onClick={onUninstall} />
          </div>
          {hasUpdate && (
            <Button
              label={\`Update \${install.version} to \${item.version}\`}
              variant="primary"
              size="lg"
              width="100%"
              onClick={onInstall}
            />
          )}
        </div>
      )}

      <dl {...stylex.props(s.facts)}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt {...stylex.props(s.factLabel)}>{label}</dt>
            <dd {...stylex.props(s.factValue)}>{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-label="Permissions" {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Permissions
          </Heading>
          <span>
            {install == null
              ? 'Asked for on install'
              : \`\${granted} of \${item.permissions.length} allowed\`}
          </span>
        </div>
        <div {...stylex.props(s.group)}>
          {item.permissions.map(permission => (
            <div key={permission.id} {...stylex.props(s.permission)}>
              <span style={{display: 'inline-flex', color: ACCESS_COLOR[permission.access]}}>
                <permission.icon size={18} aria-hidden="true" />
              </span>
              <div>
                <div {...stylex.props(s.permissionLabel)}>
                  {permission.label}
                  <span
                    {...stylex.props(s.access)}
                    style={{color: ACCESS_COLOR[permission.access]}}>
                    {permission.access}
                  </span>
                </div>
                <div {...stylex.props(s.permissionDetail)}>{permission.detail}</div>
              </div>
              {permission.isRequired === true ? (
                <Tooltip content="Required. The extension cannot run without it.">
                  <span tabIndex={0} aria-label="Required" {...stylex.props(s.required)}>
                    <LockIcon size={14} aria-hidden="true" />
                  </span>
                </Tooltip>
              ) : install == null ? null : (
                <Switch
                  label={\`Allow \${permission.label.toLowerCase()}\`}
                  isLabelHidden
                  size="sm"
                  value={install.grants.includes(permission.id)}
                  isDisabled={install.isLocked}
                  onChange={next => onGrant(permission.id, next)}
                />
              )}
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Commands" {...stylex.props(s.section)}>
        <Heading level={3} xstyle={s.sectionTitle}>
          Commands
        </Heading>
        <div>
          {item.commands.map(([name, use]) => (
            <div key={name} {...stylex.props(s.command)}>
              <span {...stylex.props(s.commandName)}>{name}</span>
              <span>{use}</span>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Latest version" {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            New in {item.version}
          </Heading>
          <span>{item.updated}</span>
        </div>
        <p {...stylex.props(s.description)} style={{fontSize: 13}}>
          {item.change}
        </p>
      </section>
    </div>
  );
}

// ============= PAGE =============

const SORT_OPTIONS = [
  {value: 'popular', label: 'Most installed'},
  {value: 'name', label: 'Name'},
];

export default function SettingsExtensionCatalog() {
  const isDocked = useMediaQuery('(min-width: 1160px)', true);
  const isCompact = useMediaQuery('(max-width: 720px)');

  const [view, setView] = useState<View>('discover');
  const [scope, setScope] = useState<Scope>('workspace');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [sort, setSort] = useState('popular');
  const [installs, setInstalls] = useState(INITIAL_INSTALLS);
  const [busy, setBusy] = useState<Record<string, 'Installing' | 'Updating'>>({});
  const [pickedSlug, setPickedSlug] = useState(CATALOG[0].slug);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [removing, setRemoving] = useState<Extension | null>(null);
  const [published, setPublished] = useState(INITIAL_PUBLISHED);
  const [status, setStatus] = useState('all');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const picked = BY_SLUG.get(pickedSlug) ?? CATALOG[0];
  const installOf = (slug: string): Install | undefined => installs[keyOf(scope, slug)];
  const mine = CATALOG.filter(item => installOf(item.slug) != null);
  const outdated = mine.filter(item => installOf(item.slug)?.version !== item.version);

  const words = query.trim().toLowerCase().split(/\\s+/).filter(Boolean);
  const matches = (item: {name: string; summary: string; author?: string}) => {
    const haystack = \`\${item.name} \${item.summary} \${item.author ?? ''}\`.toLowerCase();
    return words.every(word => haystack.includes(word));
  };
  const searched = CATALOG.filter(matches);
  const directory = searched
    .filter(item => category == null || item.category === category)
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.installs - a.installs));
  const installedRows = mine.filter(matches);
  const publishedRows = published.filter(
    item => matches(item) && (status === 'all' || item.status === status),
  );

  const patch = (slug: string, change: Partial<Install>) =>
    setInstalls(current => {
      const key = keyOf(scope, slug);
      return {...current, [key]: {...current[key], ...change}};
    });

  const install = (item: Extension) => {
    const key = keyOf(scope, item.slug);
    if (busy[key] != null) return;
    setBusy(current => ({
      ...current,
      [key]: installs[key] == null ? 'Installing' : 'Updating',
    }));
    timers.current.push(
      setTimeout(() => {
        setBusy(({[key]: _done, ...rest}) => rest);
        setInstalls(current => ({
          ...current,
          [key]: current[key]
            ? {...current[key], version: item.version}
            : {
                version: item.version,
                isEnabled: true,
                grants: item.permissions.map(permission => permission.id),
                lastUsed: 'Not used yet',
              },
        }));
      }, 1300),
    );
  };

  const uninstall = () => {
    if (removing == null) return;
    const key = keyOf(scope, removing.slug);
    setInstalls(({[key]: _gone, ...rest}) => rest);
    setRemoving(null);
  };

  const move = (slug: string) => {
    const to: Scope = scope === 'personal' ? 'workspace' : 'personal';
    const from = keyOf(scope, slug);
    setInstalls(current => {
      const {[from]: entry, ...rest} = current;
      return {...rest, [keyOf(to, slug)]: entry};
    });
  };

  const pick = (slug: string) => {
    setPickedSlug(slug);
    setIsDrawerOpen(true);
  };
  const reset = () => {
    setQuery('');
    setCategory(null);
    setStatus('all');
  };

  const nameLine = (item: Extension, extra?: ReactNode) => (
    <div {...stylex.props(s.nameLine)}>
      <button type="button" onClick={() => pick(item.slug)} {...stylex.props(s.hit)}>
        {item.name}
      </button>
      {item.isVerified === true && (
        <span {...stylex.props(s.verified)}>
          <BadgeCheckIcon size={14} aria-label="Verified author" />
        </span>
      )}
      {extra}
    </div>
  );

  const inspector = (onClose?: () => void) => (
    <Inspector
      item={picked}
      scope={scope}
      install={installOf(picked.slug)}
      busy={busy[keyOf(scope, picked.slug)]}
      onInstall={() => install(picked)}
      onToggle={isEnabled => patch(picked.slug, {isEnabled})}
      onGrant={(id, next) => {
        const grants = installOf(picked.slug)?.grants ?? [];
        patch(picked.slug, {
          grants: next ? [...grants, id] : grants.filter(grant => grant !== id),
        });
      }}
      onUninstall={() => setRemoving(picked)}
      onClose={onClose}
    />
  );

  const isDirectory = view === 'discover';
  const isInspecting = view !== 'published';

  const noMatches = (
    <div {...stylex.props(s.panel, s.empty)}>
      <EmptyState
        icon={<Icon icon={SearchXIcon} size="lg" />}
        title="Nothing matches"
        description="Try another word, or clear the filters."
        actions={<Button label="Clear filters" onClick={reset} />}
      />
    </div>
  );

  const discoverView = (
    <>
      <div role="group" aria-label="Category" {...stylex.props(s.chips)}>
        <button
          type="button"
          aria-pressed={category == null}
          onClick={() => setCategory(null)}
          {...stylex.props(s.chip, category == null && s.chipOn)}>
          All <span {...stylex.props(s.chipCount)}>{searched.length}</span>
        </button>
        {CATEGORIES.map(name => (
          <button
            key={name}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCategory(category === name ? null : name)}
            {...stylex.props(s.chip, category === name && s.chipOn)}>
            {name}{' '}
            <span {...stylex.props(s.chipCount)}>
              {searched.filter(item => item.category === name).length}
            </span>
          </button>
        ))}
      </div>
      {directory.length === 0 ? (
        noMatches
      ) : (
        <div {...stylex.props(s.panel)}>
          <div {...stylex.props(s.directory)}>
            {directory.map(item => {
              const entry = installOf(item.slug);
              const work = busy[keyOf(scope, item.slug)];
              const isPicked = isDocked && item.slug === pickedSlug;
              return (
                <article key={item.slug} {...stylex.props(s.cell, isPicked && s.picked)}>
                  <Tile icon={item.icon} colors={item.tile} size={40} />
                  <div style={{minWidth: 0}}>
                    {nameLine(item)}
                    <p {...stylex.props(s.summary)}>{item.summary}</p>
                    <div {...stylex.props(s.byline)}>
                      {item.author}, {count(item.installs)} installs
                    </div>
                  </div>
                  <div {...stylex.props(s.action)}>
                    {work != null ? (
                      <Progress label={work} />
                    ) : entry == null ? (
                      <Button
                        label="Install"
                        aria-label={\`Install \${item.name}\`}
                        size="sm"
                        onClick={() => install(item)}
                      />
                    ) : entry.version !== item.version ? (
                      <Button
                        label="Update"
                        aria-label={\`Update \${item.name}\`}
                        size="sm"
                        variant="primary"
                        onClick={() => install(item)}
                      />
                    ) : (
                      <span {...stylex.props(s.installed)}>
                        {entry.isEnabled && <CheckIcon size={14} aria-hidden="true" />}
                        {entry.isEnabled ? 'Installed' : 'Off'}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </>
  );

  const installedView = (
    <>
      {outdated.length > 0 && (
        <Banner
          status="info"
          title={
            outdated.length === 1 ? '1 update is ready' : \`\${outdated.length} updates are ready\`
          }
          description={outdated.map(item => \`\${item.name} \${item.version}\`).join(', ')}
          endContent={
            <Button
              label="Update all"
              size="sm"
              onClick={() => outdated.forEach(item => install(item))}
            />
          }
        />
      )}
      {mine.length === 0 ? (
        <div {...stylex.props(s.panel, s.empty)}>
          <EmptyState
            icon={<Icon icon={PackageOpenIcon} size="lg" />}
            title="No extensions here yet"
            description="Anything you install in this scope shows up here."
            actions={<Button label="Browse extensions" onClick={() => setView('discover')} />}
          />
        </div>
      ) : installedRows.length === 0 ? (
        noMatches
      ) : (
        <div {...stylex.props(s.panel)}>
          {installedRows.map(item => {
            const entry = installs[keyOf(scope, item.slug)];
            const work = busy[keyOf(scope, item.slug)];
            const hasUpdate = entry.version !== item.version;
            const isPicked = isDocked && item.slug === pickedSlug;
            return (
              <div key={item.slug} {...stylex.props(s.row, isPicked && s.picked)}>
                <Tile icon={item.icon} colors={item.tile} size={36} />
                <div style={{minWidth: 0}}>
                  {nameLine(
                    item,
                    <>
                      <span {...stylex.props(s.version)}>{entry.version}</span>
                      {entry.isLocked === true && (
                        <span {...stylex.props(s.pill)}>
                          <LockIcon size={11} aria-hidden="true" />
                          Off by admin
                        </span>
                      )}
                      {hasUpdate && work == null && (
                        <span {...stylex.props(s.pill, s.pillUpdate)}>{item.version} ready</span>
                      )}
                    </>,
                  )}
                  <p {...stylex.props(s.summary, s.oneLine)}>{item.summary}</p>
                </div>
                <div {...stylex.props(s.glyphs, s.wideOnly)}>
                  {item.permissions
                    .filter(permission => entry.grants.includes(permission.id))
                    .map(permission => (
                      <Tooltip
                        key={permission.id}
                        content={\`\${permission.access}: \${permission.label}\`}>
                        <span
                          {...stylex.props(s.glyph)}
                          style={{color: ACCESS_COLOR[permission.access]}}>
                          <permission.icon
                            size={16}
                            aria-label={\`\${permission.access}: \${permission.label}\`}
                          />
                        </span>
                      </Tooltip>
                    ))}
                </div>
                <div {...stylex.props(s.muted, s.wideOnly)}>{entry.lastUsed}</div>
                <div {...stylex.props(s.controls)}>
                  {work != null ? (
                    <Progress label={work} />
                  ) : (
                    <Switch
                      label={\`\${item.name} on\`}
                      isLabelHidden
                      value={entry.isEnabled}
                      isDisabled={entry.isLocked}
                      onChange={isEnabled => patch(item.slug, {isEnabled})}
                    />
                  )}
                  <MoreMenu
                    size="sm"
                    label={\`More actions for \${item.name}\`}
                    items={[
                      ...(hasUpdate
                        ? [{label: \`Update to \${item.version}\`, onClick: () => install(item)}]
                        : []),
                      {
                        label:
                          scope === 'personal'
                            ? \`Move to \${SCOPE_NAME.workspace}\`
                            : 'Move to Personal',
                        isDisabled: entry.isLocked,
                        onClick: () => move(item.slug),
                      },
                      {type: 'divider'},
                      {
                        label: 'Uninstall',
                        variant: 'destructive',
                        onClick: () => setRemoving(item),
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  const publishedView =
    publishedRows.length === 0 ? (
      noMatches
    ) : (
      <div {...stylex.props(s.panel)}>
        {publishedRows.map(item => {
          const isLive = item.status === 'live';
          return (
            <div key={item.slug} {...stylex.props(s.row, s.publishedRow)}>
              <Tile icon={item.icon} colors={item.tile} size={36} />
              <div style={{minWidth: 0}}>
                <div {...stylex.props(s.nameLine)}>
                  <span
                    {...stylex.props(s.permissionLabel)}
                    style={{fontSize: 14, fontWeight: 600}}>
                    {item.name}
                  </span>
                  <span {...stylex.props(s.version)}>{item.version}</span>
                  <span {...stylex.props(s.pill, isLive && s.pillLive)}>
                    {isLive ? 'Live' : 'Draft'}
                  </span>
                </div>
                <p {...stylex.props(s.summary, !isCompact && s.oneLine)}>{item.summary}</p>
                <div {...stylex.props(s.byline)}>{item.edited}</div>
              </div>
              <div {...stylex.props(s.trend, s.wideOnly)}>
                {item.weekly.length > 0 ? (
                  <>
                    <span {...stylex.props(s.muted)}>
                      {item.weekly[item.weekly.length - 1]} this week
                    </span>
                    <Sparkline values={item.weekly} />
                  </>
                ) : (
                  <span {...stylex.props(s.muted)}>No installs yet</span>
                )}
              </div>
              <div {...stylex.props(s.action)}>
                <Button
                  label={isLive ? 'Unpublish' : 'Publish'}
                  aria-label={\`\${isLive ? 'Unpublish' : 'Publish'} \${item.name}\`}
                  size="sm"
                  variant={isLive ? 'secondary' : 'primary'}
                  onClick={() =>
                    setPublished(current =>
                      current.map(entry =>
                        entry.slug === item.slug
                          ? {...entry, status: isLive ? 'draft' : 'live', edited: 'Edited just now'}
                          : entry,
                      ),
                    )
                  }
                />
              </div>
            </div>
          );
        })}
      </div>
    );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <CatalogMark />
              <Heading level={1} xstyle={s.title}>
                Extensions
              </Heading>
              <div {...stylex.props(s.tabs)}>
                <TabList
                  aria-label="Extension views"
                  value={view}
                  layout={isCompact ? 'fill' : 'hug'}
                  onChange={value => setView(value as View)}>
                  <Tab value="discover" label="Discover" />
                  <Tab
                    value="installed"
                    label="Installed"
                    endContent={<span {...stylex.props(s.tabCount)}>{mine.length}</span>}
                  />
                  <Tab
                    value="published"
                    label="Published"
                    endContent={<span {...stylex.props(s.tabCount)}>{published.length}</span>}
                  />
                </TabList>
              </div>
              <div {...stylex.props(s.scope)}>
                <SegmentedControl
                  label="Install scope"
                  value={scope}
                  onChange={value => setScope(value as Scope)}>
                  <SegmentedControlItem
                    value="personal"
                    label="Personal"
                    isLabelHidden={isCompact}
                    icon={<Icon icon={UserIcon} size="sm" />}
                  />
                  <SegmentedControlItem
                    value="workspace"
                    label={isCompact ? 'Acme' : SCOPE_NAME.workspace}
                    icon={<Icon icon={UsersIcon} size="sm" />}
                  />
                </SegmentedControl>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.toolbar)}>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Search extensions"
                    isLabelHidden
                    hasClear
                    width="100%"
                    startIcon={SearchIcon}
                    placeholder={
                      isDirectory && !isCompact ? 'Search by name, author, or task' : 'Search'
                    }
                    value={query}
                    onChange={setQuery}
                  />
                </div>
                {isDirectory && (
                  <Selector
                    label="Sort by"
                    isLabelHidden
                    options={SORT_OPTIONS}
                    value={sort}
                    onChange={setSort}
                  />
                )}
                {view === 'published' && (
                  <SegmentedControl label="Status" value={status} onChange={setStatus}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="live" label="Live" />
                    <SegmentedControlItem value="draft" label="Draft" />
                  </SegmentedControl>
                )}
              </div>
              {isDirectory ? discoverView : view === 'installed' ? installedView : publishedView}
            </div>
          </LayoutContent>
        }
        end={
          isDocked && isInspecting ? (
            <LayoutPanel
              hasDivider
              width={368}
              padding={5}
              role="complementary"
              label="Extension details"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {inspector()}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isDrawerOpen && !isDocked && isInspecting}
        onOpenChange={setIsDrawerOpen}
        width={368}
        padding={0}
        label="Extension details">
        <div {...stylex.props(s.drawerBody)}>{inspector(() => setIsDrawerOpen(false))}</div>
      </Drawer>
      <AlertDialog
        isOpen={removing != null}
        onOpenChange={isOpen => {
          if (!isOpen) setRemoving(null);
        }}
        title={\`Uninstall \${removing?.name ?? ''}?\`}
        description={
          scope === 'personal'
            ? 'Its commands stop working for you, and its permissions are removed.'
            : \`Its commands stop working for everyone in \${SCOPE_NAME.workspace}, and its permissions are removed.\`
        }
        actionLabel="Uninstall"
        actionVariant="destructive"
        onAction={uninstall}
      />
    </div>
  );
}
`;export{e as default};