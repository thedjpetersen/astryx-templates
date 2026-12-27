var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tern — four-column messaging shell for a product team.
 *
 * Frame (left to right):
 *   workspace rail 68px | sidebar 260px | message stream (fill) | thread 372px
 *
 * The rail switches workspace and sidebar mode (Home, Activity, Saved). The
 * stream groups consecutive messages, renders code, chart and file attachments,
 * and marks where unread messages begin. Reactions, pins, saves, thread replies
 * and drafts all write to one message store, so the Files and Pinned tabs, the
 * Saved list and the thread counts follow from it.
 *
 * Responsive contract:
 *   >=1200px  all four columns
 *   768-1199  the thread slides over the stream's trailing edge
 *   <768px    one pane at a time (sidebar, stream or thread) with back buttons;
 *             the rail becomes a tab bar under the sidebar
 *
 * Fixture policy: fixed clock labels, inline SVG artwork, no network assets.
 */

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, AvatarStatusDot, type AvatarProps} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowLeftIcon,
  AtSignIcon,
  BellIcon,
  BellOffIcon,
  BoldIcon,
  BookmarkIcon,
  ChevronDownIcon,
  CodeIcon,
  FileTextIcon,
  HashIcon,
  HouseIcon,
  MessageSquareTextIcon,
  PinIcon,
  SearchIcon,
  SendHorizontalIcon,
  SmilePlusIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type UserId = 'riley' | 'mira' | 'devon' | 'sasha' | 'imani' | 'theo';
type Presence = 'online' | 'busy' | 'away';

const ME: UserId = 'riley';

const USERS: Record<UserId, {name: string; role: string; presence: Presence}> = {
  riley: {name: 'Riley Quinn', role: 'Product', presence: 'online'},
  mira: {name: 'Mira Chen', role: 'iOS', presence: 'online'},
  devon: {name: 'Devon Park', role: 'iOS', presence: 'online'},
  sasha: {name: 'Sasha Ortiz', role: 'Design', presence: 'busy'},
  imani: {name: 'Imani Brooks', role: 'Support', presence: 'online'},
  theo: {name: 'Theo Renard', role: 'Release', presence: 'away'},
};

const firstName = (id: UserId) => USERS[id].name.split(' ')[0];

type Attachment =
  | {kind: 'code'; title: string; lines: Array<{text: string; mark?: '+' | '-'}>}
  | {kind: 'chart'; title: string; values: number[]; labels: string[]; unit: string}
  | {kind: 'file'; title: string; detail: string};

interface Message {
  id: string;
  user: UserId;
  time: string;
  text: string;
  attachment?: Attachment;
  reactions?: Array<{emoji: string; by: UserId[]}>;
  replies?: Message[];
  isPinned?: boolean;
  isSaved?: boolean;
}

interface Channel {
  id: string;
  name: string;
  topic: string;
  members: UserId[];
  /** Set for direct messages. */
  dm?: UserId;
  isStarred?: boolean;
  unread: number;
  mentions: number;
  /** The first unread message; draws the "New" line above it. */
  newFrom?: string;
  messages: Message[];
}

interface Workspace {
  id: string;
  name: string;
  letter: string;
  channels: Channel[];
}

const say = (id: string, user: UserId, time: string, text: string, rest: Partial<Message> = {}): Message => ({
  id,
  user,
  time,
  text,
  ...rest,
});

const INITIAL_WORKSPACES: Workspace[] = [
  {
    id: 'tern',
    name: 'Tern',
    letter: 'T',
    channels: [
      {
        id: 'launch', name: 'launch-mobile', topic: 'The iOS rewrite ships July 8', isStarred: true,
        members: ['mira', 'devon', 'sasha', 'imani', 'theo', 'riley'], unread: 0, mentions: 0, newFrom: 'l4',
        messages: [
          say('l1', 'mira', '9:12 AM', 'Build 4.2.0 is in TestFlight. Cold start is down to **0.9 seconds** on an iPhone 12.', {
            attachment: {kind: 'chart', title: 'Cold start, last 6 builds', values: [2.4, 2.3, 1.9, 1.6, 1.2, 0.9], labels: ['4.0', '4.0.1', '4.1', '4.1.2', '4.1.4', '4.2'], unit: 's'},
            reactions: [{emoji: '🚀', by: ['devon', 'sasha', 'theo', 'riley']}, {emoji: '👏', by: ['imani', 'theo']}],
            isPinned: true,
          }),
          say('l2', 'devon', '9:20 AM', 'Yesterday’s crash was the image cache being written off the main thread. Two-line fix, in review now.', {
            attachment: {
              kind: 'code', title: 'ImageCache.swift',
              lines: [
                {text: 'func store(_ item: Entry) {'},
                {text: '  entries[item.key] = item', mark: '-'},
                {text: '  queue.async(flags: .barrier) {', mark: '+'},
                {text: '    self.entries[item.key] = item', mark: '+'},
                {text: '  }', mark: '+'},
                {text: '}'},
              ],
            },
            reactions: [{emoji: '✅', by: ['mira', 'theo']}],
            replies: [
              say('l2a', 'mira', '9:22 AM', 'Nice catch. Does the reader side need the same queue?'),
              say('l2b', 'devon', '9:24 AM', 'Yes, \`queue.sync\` on reads. Already in the diff.', {reactions: [{emoji: '🙌', by: ['mira']}]}),
              say('l2c', 'theo', '9:27 AM', 'I will hold the release branch until this lands. @Riley are you fine with 4.2.1 going to testers tonight instead of noon?'),
            ],
          }),
          say('l3', 'sasha', '9:31 AM', 'Store screenshots are ready. @Riley could you check the German set? The headline wraps to three lines.', {
            attachment: {kind: 'file', title: 'store-screens-de.pdf', detail: '8 pages, 4.1 MB'},
          }),
          say('l4', 'imani', '9:44 AM', 'Support has replies ready for the new sign-in. We expect the most questions from people on older iPads.'),
          say('l5', 'imani', '9:45 AM', 'I will post the top five here every evening during rollout.', {reactions: [{emoji: '💜', by: ['sasha', 'mira']}]}),
          say('l6', 'theo', '9:52 AM', 'Rollout plan: 1% on Wednesday, 10% on Friday, everyone on Monday if crash-free sessions stay above \`99.8%\`.', {
            reactions: [{emoji: '👍', by: ['mira', 'devon', 'imani']}],
            replies: [say('l6a', 'sasha', '9:55 AM', 'Works for the store feature too, they go live Monday.')],
          }),
        ],
      },
      {
        id: 'crit', name: 'design-crit', topic: 'Bring rough work, leave with better work', isStarred: true,
        members: ['sasha', 'mira', 'riley'], unread: 3, mentions: 1, newFrom: 'c2',
        messages: [
          say('c1', 'sasha', '8:50 AM', 'Two directions for the empty inbox. A is quiet, B has the bird.'),
          say('c2', 'mira', '8:58 AM', 'The bird. It is the only screen where we have room to be warm.', {reactions: [{emoji: '🐦', by: ['sasha']}]}),
          say('c3', 'sasha', '9:02 AM', '@Riley you had a view on this last week, still feel the same?'),
        ],
      },
      {
        id: 'releases', name: 'releases', topic: 'What went out, and when', members: ['theo', 'mira', 'devon', 'riley'], unread: 2, mentions: 0,
        messages: [
          say('r1', 'theo', 'Yesterday', 'Android 7.8.3 is at 100%. No new crash groups.'),
          say('r2', 'theo', '8:15 AM', 'Web 2026.26 is out. It fixes the paste bug in long threads.', {reactions: [{emoji: '🎉', by: ['devon', 'imani']}]}),
        ],
      },
      {
        id: 'platform', name: 'eng-platform', topic: 'Builds, tests and tooling', members: ['devon', 'theo', 'riley'], unread: 0, mentions: 0,
        messages: [say('p1', 'devon', 'Yesterday', 'CI is 4 minutes faster after splitting the snapshot tests.')],
      },
      {
        id: 'random', name: 'random', topic: 'Everything else', members: ['mira', 'devon', 'sasha', 'imani', 'theo', 'riley'], unread: 0, mentions: 0,
        messages: [say('x1', 'imani', 'Yesterday', 'There is banana bread by the lifts. First come, first served.', {reactions: [{emoji: '🍌', by: ['theo', 'mira', 'riley']}]})],
      },
      {
        id: 'dm-devon', name: 'Devon Park', topic: 'iOS', dm: 'devon', members: ['devon', 'riley'], unread: 1, mentions: 1,
        messages: [
          say('d1', 'riley', 'Yesterday', 'Could you look at the crash before the 4 PM build?'),
          say('d2', 'devon', '9:18 AM', 'Found it. Posting the fix in #launch-mobile now.'),
        ],
      },
      {
        id: 'dm-sasha', name: 'Sasha Ortiz', topic: 'Design', dm: 'sasha', members: ['sasha', 'riley'], unread: 0, mentions: 0,
        messages: [say('s1', 'sasha', 'Yesterday', 'Heads down on screenshots until lunch. Call if urgent.')],
      },
      {
        id: 'dm-mira', name: 'Mira Chen', topic: 'iOS', dm: 'mira', members: ['mira', 'riley'], unread: 0, mentions: 0,
        messages: [say('i1', 'mira', 'Monday', 'Thanks for the quick review yesterday!')],
      },
    ],
  },
  {
    id: 'north',
    name: 'Northlight',
    letter: 'N',
    channels: [
      {
        id: 'n-general', name: 'shared-general', topic: 'Tern and Northlight, together', members: ['imani', 'theo', 'riley'], unread: 1, mentions: 0,
        messages: [say('n1', 'imani', '8:40 AM', 'Northlight confirmed 300 seats for the pilot. Kick-off is Thursday at 10.')],
      },
      {
        id: 'n-help', name: 'pilot-help', topic: 'Questions from the pilot group', members: ['imani', 'riley'], unread: 0, mentions: 0,
        messages: [],
      },
    ],
  },
];

const EMOJI = ['👍', '✅', '👀', '🙌', '🎉', '🚀', '💜', '😄', '🤔', '🙏', '👏', '🔥'];

type RailMode = 'home' | 'activity' | 'saved';
const RAIL: Array<{id: RailMode; label: string; icon: typeof HouseIcon}> = [
  {id: 'home', label: 'Home', icon: HouseIcon},
  {id: 'activity', label: 'Activity', icon: BellIcon},
  {id: 'saved', label: 'Saved', icon: BookmarkIcon},
];

// ============= STYLES =============

/**
 * Tern plum. Inline custom properties, because the StyleX build downlevels
 * light-dark() literals into an undefined polyfill. The rail stays dark in both
 * schemes, so its ink is fixed.
 */
const BRAND_VARS = {
  '--tern-brand': 'light-dark(#8B2C82, #E7A0DF)',
  '--tern-on-brand': 'light-dark(#FFFFFF, #2E0B2B)',
  '--tern-active': 'light-dark(#8B2C82, #6A2B63)',
  '--tern-soft': 'light-dark(rgba(139, 44, 130, 0.10), rgba(231, 160, 223, 0.15))',
  '--tern-rail': 'light-dark(#3B1438, #251023)',
  '--tern-rail-hover': 'rgba(255, 255, 255, 0.12)',
  '--tern-rail-ink': '#F6E9F4',
  '--tern-rail-ink-2': '#CDB2C9',
  '--tern-side': 'light-dark(#F8F3F7, #1B181B)',
  '--tern-diff-add': 'light-dark(rgba(11, 153, 31, 0.12), rgba(38, 167, 86, 0.20))',
  '--tern-diff-cut': 'light-dark(rgba(227, 25, 59, 0.10), rgba(245, 57, 79, 0.18))',
} as CSSProperties;

const BRAND = 'var(--tern-brand)';
const PHONE = '@media (max-width: 767px)';
const OVERLAY = '@media (max-width: 1199px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const bounce = stylex.keyframes({
  '0%, 60%, 100%': {transform: 'translateY(0)', opacity: 0.45},
  '30%': {transform: 'translateY(-3px)', opacity: 1},
});

const s = stylex.create({
  root: {
    position: 'relative',
    display: 'flex',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  offPhone: {display: {default: 'flex', [PHONE]: 'none'}},

  // ---- rail ----
  rail: {
    display: {default: 'flex', [PHONE]: 'none'},
    flexDirection: 'column',
    alignItems: 'center',
    width: 68,
    flexShrink: 0,
    paddingBlock: 12,
    gap: 6,
    backgroundColor: 'var(--tern-rail)',
    color: 'var(--tern-rail-ink-2)',
  },
  workspaceSlot: {
    position: 'relative',
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    '::before': {
      content: '""',
      position: 'absolute',
      insetInlineStart: 0,
      top: '50%',
      width: 4,
      height: 0,
      borderStartEndRadius: 4,
      borderEndEndRadius: 4,
      backgroundColor: 'var(--tern-rail-ink)',
      transform: 'translateY(-50%)',
      transitionProperty: 'height',
      transitionDuration: {default: '180ms', [CALM]: '0ms'},
    },
  },
  workspaceSlotOn: {'::before': {height: 28}},
  workspaceSlotUnread: {'::before': {height: 8}},
  workspace: {
    position: 'relative',
    width: 40,
    height: 40,
    display: 'grid',
    placeItems: 'center',
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'var(--tern-rail-hover)', ':hover': 'rgba(255, 255, 255, 0.2)'},
    color: 'var(--tern-rail-ink)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: '1rem',
    fontWeight: 700,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--tern-rail-ink)'},
    outlineOffset: 2,
  },
  workspaceOn: {backgroundColor: {default: 'var(--tern-rail-ink)', ':hover': 'var(--tern-rail-ink)'}, color: '#3B1438'},
  railRule: {width: 28, height: 1, marginBlock: 6, backgroundColor: 'rgba(255, 255, 255, 0.18)'},
  railItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    width: 60,
    paddingBlock: 4,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--tern-rail-ink-2)', ':hover': 'var(--tern-rail-ink)'},
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.6875rem',
    lineHeight: '14px',
    fontWeight: 500,
    cursor: 'pointer',
    borderRadius: 10,
    outline: {default: 'none', ':focus-visible': '2px solid var(--tern-rail-ink)'},
  },
  railItemOn: {color: {default: 'var(--tern-rail-ink)', ':hover': 'var(--tern-rail-ink)'}},
  railIcon: {
    position: 'relative',
    width: 36,
    height: 32,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 10,
  },
  railIconOn: {backgroundColor: 'rgba(255, 255, 255, 0.18)'},
  railDot: {
    position: 'absolute',
    top: 4,
    insetInlineEnd: 6,
    width: 8,
    height: 8,
    borderRadius: 'var(--radius-full)',
    backgroundColor: '#FF6B7D',
    boxShadow: '0 0 0 2px var(--tern-rail)',
  },

  // ---- sidebar ----
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    width: {default: 260, '@media (max-width: 1023px)': 224, [PHONE]: '100%'},
    flexShrink: 0,
    minHeight: 0,
    backgroundColor: 'var(--tern-side)',
    borderInlineEndWidth: {default: 1, [PHONE]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  goneOnPhone: {display: {default: 'flex', [PHONE]: 'none'}},
  sideHead: {display: 'flex', alignItems: 'center', gap: 8, height: 56, flexShrink: 0, paddingInline: 16, boxSizing: 'border-box'},
  sideSearch: {paddingInline: 12, paddingBottom: 8},
  sideScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 8, paddingBottom: 16},
  sectionButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    height: 28,
    marginTop: 14,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    fontWeight: 500,
    cursor: 'pointer',
    outline: FOCUS,
  },
  chevron: {display: 'inline-flex', transitionProperty: 'transform', transitionDuration: {default: '150ms', [CALM]: '0ms'}},
  chevronShut: {transform: 'rotate(-90deg)'},
  channel: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: {default: 30, [PHONE]: 44},
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: {default: '0.875rem', [PHONE]: '1rem'},
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  channelUnread: {color: 'var(--color-text-primary)', fontWeight: 600},
  channelOn: {
    backgroundColor: {default: 'var(--tern-active)', ':hover': 'var(--tern-active)'},
    color: '#FFFFFF',
    fontWeight: 500,
  },
  channelGlyph: {width: 20, display: 'inline-flex', justifyContent: 'center', flexShrink: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  mention: {
    minWidth: 18,
    height: 18,
    boxSizing: 'border-box',
    paddingInline: 5,
    borderRadius: 'var(--radius-full)',
    backgroundColor: BRAND,
    color: 'var(--tern-on-brand)',
    fontSize: '0.6875rem',
    lineHeight: '18px',
    fontWeight: 600,
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
  },
  feedItem: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: 10,
    width: '100%',
    padding: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
  },
  secondary: {color: 'var(--color-text-secondary)'},
  clamp: {display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'},
  tabBar: {
    display: {default: 'none', [PHONE]: 'flex'},
    justifyContent: 'space-around',
    paddingBlock: 6,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  tabItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
    minWidth: 72,
    paddingBlock: 6,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.6875rem',
    lineHeight: '14px',
    cursor: 'pointer',
    outline: FOCUS,
    borderRadius: 'var(--radius-inner)',
  },
  tabItemOn: {color: BRAND, fontWeight: 600},

  // ---- stream ----
  stream: {display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, minHeight: 0},
  streamHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 56,
    flexShrink: 0,
    boxSizing: 'border-box',
    paddingInline: {default: 20, [PHONE]: 8},
  },
  streamTitle: {display: 'flex', alignItems: 'center', gap: 6, minWidth: 0},
  tabs: {paddingInline: {default: 12, [PHONE]: 8}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', flexShrink: 0},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  messages: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minHeight: '100%', boxSizing: 'border-box', paddingBlock: 12},
  dayRule: {display: 'flex', alignItems: 'center', gap: 12, marginBlock: 8, paddingInline: 20, fontSize: '0.75rem', color: 'var(--color-text-secondary)', '::before': {content: '""', flexGrow: 1, height: 1, backgroundColor: 'var(--color-border)'}, '::after': {content: '""', flexGrow: 1, height: 1, backgroundColor: 'var(--color-border)'}},
  newRule: {display: 'flex', alignItems: 'center', gap: 8, marginBlock: 6, paddingInlineStart: 20, paddingInlineEnd: 12, fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-error)', '::before': {content: '""', flexGrow: 1, height: 1, backgroundColor: 'var(--color-error)', opacity: 0.6}},

  // A message exposes hover through --tools so its toolbar and the time in a
  // grouped row's gutter can respond without extra state.
  message: {
    '--tools': {default: '0', ':hover': '1', ':has(:focus-visible)': '1'},
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 6,
    paddingInline: {default: 20, [PHONE]: 14},
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  messageGrouped: {paddingBlock: 2},
  messageLit: {backgroundColor: {default: 'var(--tern-soft)', ':hover': 'var(--tern-soft)', [PHONE]: 'transparent'}},
  gutterTime: {
    fontSize: '0.6875rem',
    lineHeight: '22px',
    textAlign: 'end',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    opacity: 'var(--tools)',
  },
  byline: {display: 'flex', alignItems: 'baseline', gap: 8, lineHeight: '20px'},
  author: {fontWeight: 600, fontSize: '0.9375rem'},
  time: {fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  text: {margin: 0, fontSize: '0.9375rem', lineHeight: '22px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  at: {paddingInline: 3, borderRadius: 4, backgroundColor: 'var(--tern-soft)', color: BRAND, fontWeight: 500},
  atMe: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)'},
  code: {
    paddingInline: 5,
    paddingBlock: 1,
    borderRadius: 4,
    backgroundColor: 'var(--color-background-muted)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    fontFamily: 'var(--font-family-code)',
    fontSize: '0.8125rem',
  },
  pinned: {display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},

  tools: {
    position: 'absolute',
    top: -14,
    insetInlineEnd: 16,
    display: 'flex',
    alignItems: 'center',
    padding: 2,
    gap: 1,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
    opacity: 'var(--tools)',
    zIndex: 1,
  },
  tool: {
    width: 28,
    height: 28,
    display: 'grid',
    placeItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-secondary)',
    fontSize: '0.9375rem',
    lineHeight: 1,
    cursor: 'pointer',
    outline: FOCUS,
  },
  toolOn: {color: BRAND},
  emojiGrid: {display: 'grid', gridTemplateColumns: 'repeat(6, 34px)', gap: 2, padding: 6},
  emoji: {width: 34, height: 34, fontSize: '1.125rem'},

  reactions: {display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6},
  reaction: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 26,
    paddingInline: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'},
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.75rem',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: FOCUS,
  },
  reactionMine: {borderColor: BRAND, backgroundColor: 'var(--tern-soft)', color: BRAND},
  reactionEmoji: {fontSize: '0.875rem', lineHeight: 1},

  threadLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginInlineStart: -6,
    paddingBlock: 4,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    color: BRAND,
    fontWeight: 600,
    cursor: 'pointer',
    outline: FOCUS,
  },
  threadWhen: {fontWeight: 400, color: 'var(--color-text-secondary)'},

  // ---- attachments ----
  attachment: {
    marginTop: 8,
    maxWidth: 440,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-card)',
  },
  attachmentHead: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 12, height: 34, fontSize: '0.8125rem', fontWeight: 500},
  codeBody: {
    margin: 0,
    paddingBottom: 8,
    fontFamily: 'var(--font-family-code)',
    fontSize: '0.75rem',
    lineHeight: '20px',
    overflowX: 'auto',
  },
  codeLine: {display: 'block', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '20px', paddingInline: 12, whiteSpace: 'pre', width: 'max-content', minWidth: '100%', boxSizing: 'border-box'},
  codeAdd: {backgroundColor: 'var(--tern-diff-add)'},
  codeCut: {backgroundColor: 'var(--tern-diff-cut)'},
  chartBody: {display: 'flex', alignItems: 'flex-end', gap: 10, height: 104, paddingInline: 14, paddingBottom: 10},
  chartCol: {flexGrow: 1, flexBasis: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: '0.75rem', lineHeight: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  chartBar: {width: '100%', borderRadius: 4, backgroundColor: 'var(--tern-soft)'},
  chartBarNow: {backgroundColor: BRAND},
  chartNow: {color: BRAND, fontWeight: 600},
  tall: (height: number) => ({height}),
  fileRow: {display: 'flex', alignItems: 'center', gap: 12, padding: 10, maxWidth: 320},
  fileGlyph: {width: 36, height: 40, flexShrink: 0},

  // ---- composer ----
  composerWrap: {paddingInline: {default: 20, [PHONE]: 10}, paddingBottom: 6, flexShrink: 0},
  composer: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': BRAND},
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'none', ':focus-within': '0 0 0 3px var(--tern-soft)'},
    overflow: 'hidden',
  },
  field: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 40,
    maxHeight: 160,
    paddingTop: 12,
    paddingBottom: 6,
    paddingInline: 14,
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: {default: '0.9375rem', [PHONE]: '1rem'},
    lineHeight: '22px',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  composerFoot: {display: 'flex', alignItems: 'center', gap: 2, paddingInline: 8, paddingBottom: 8},
  send: {
    width: 32,
    height: 28,
    display: 'grid',
    placeItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: BRAND,
    color: 'var(--tern-on-brand)',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  sendOff: {backgroundColor: 'transparent', color: 'var(--color-text-disabled)', cursor: 'default'},
  typing: {display: 'flex', alignItems: 'center', gap: 6, height: 22, paddingInline: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  dots: {display: 'inline-flex', gap: 3},
  dot: {
    width: 4,
    height: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'currentColor',
    animationName: {default: bounce, [CALM]: 'none'},
    animationDuration: '1.2s',
    animationIterationCount: 'infinite',
  },
  delay: (ms: number) => ({animationDelay: \`\${ms}ms\`}),

  // ---- thread ----
  thread: {
    display: 'flex',
    flexDirection: 'column',
    width: {default: 372, [PHONE]: '100%'},
    flexShrink: 0,
    minHeight: 0,
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    position: {default: 'static', [OVERLAY]: 'absolute'},
    insetBlock: 0,
    insetInlineEnd: 0,
    zIndex: 3,
    boxShadow: {default: 'none', [OVERLAY]: 'var(--shadow-high)', [PHONE]: 'none'},
  },
  threadHead: {display: 'flex', alignItems: 'center', gap: 8, height: 56, flexShrink: 0, boxSizing: 'border-box', paddingInlineStart: {default: 20, [PHONE]: 8}, paddingInlineEnd: 12, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  replyRule: {display: 'flex', alignItems: 'center', gap: 12, marginBlock: 8, paddingInline: 20, fontSize: '0.75rem', color: 'var(--color-text-secondary)', '::after': {content: '""', flexGrow: 1, height: 1, backgroundColor: 'var(--color-border)'}},
  alsoSend: {paddingInline: 24, paddingBottom: 12, flexShrink: 0},
  phoneOnly: {display: {default: 'none', [PHONE]: 'inline-flex'}},
  emptyPane: {display: 'grid', placeItems: 'center', minHeight: '100%', padding: 24, boxSizing: 'border-box'},
  listPane: {padding: 12},
});

// ============= PIECES =============

const TONES: Record<UserId, string> = {riley: 'purple', mira: 'teal', devon: 'orange', sasha: 'pink', imani: 'green', theo: 'blue'};

function Face({user, hasPresence, ...props}: Omit<AvatarProps, 'name'> & {user: UserId; hasPresence?: boolean}) {
  const {name, presence} = USERS[user];
  const tone = TONES[user];
  return (
    <Avatar
      shape="rounded"
      {...props}
      name={name}
      status={
        hasPresence ? (
          <AvatarStatusDot
            variant={presence === 'online' ? 'success' : presence === 'busy' ? 'error' : 'neutral'}
            label={presence}
          />
        ) : undefined
      }
      style={
        {
          '--color-neutral': \`var(--color-background-\${tone})\`,
          '--color-text-secondary': \`var(--color-text-\${tone})\`,
        } as CSSProperties
      }
    />
  );
}

/** **bold**, \`code\` and @Name, the three marks people reach for in chat. */
function RichText({children}: {children: string}) {
  return (
    <p {...stylex.props(s.text)}>
      {children.split(/(\\*\\*[^*]+\\*\\*|\`[^\`]+\`|@[A-Z][a-z]+)/).map((part, i) => {
        if (part.startsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
        if (part.startsWith('\`') && part.length > 2) return <code key={i} {...stylex.props(s.code)}>{part.slice(1, -1)}</code>;
        if (part.startsWith('@') && part.length > 1) {
          return <span key={i} {...stylex.props(s.at, part.slice(1) === firstName(ME) && s.atMe)}>{part}</span>;
        }
        return part;
      })}
    </p>
  );
}

function AttachmentView({attachment: a}: {attachment: Attachment}) {
  if (a.kind === 'code') {
    return (
      <div {...stylex.props(s.attachment)}>
        <div {...stylex.props(s.attachmentHead)}>
          <Icon icon={CodeIcon} size="sm" color="secondary" />
          {a.title}
        </div>
        <pre {...stylex.props(s.codeBody)}>
          {a.lines.map((line, i) => (
            <code key={i} {...stylex.props(s.codeLine, line.mark === '+' && s.codeAdd, line.mark === '-' && s.codeCut)}>
              {\`\${line.mark ?? ' '} \${line.text}\`}
            </code>
          ))}
        </pre>
      </div>
    );
  }
  if (a.kind === 'chart') {
    const max = Math.max(...a.values);
    const last = a.values.length - 1;
    return (
      <figure {...stylex.props(s.attachment)} style={{marginInline: 0, marginBottom: 0}}>
        <figcaption {...stylex.props(s.attachmentHead)}>{a.title}</figcaption>
        <div {...stylex.props(s.chartBody)}>
          {a.values.map((value, i) => (
            <span key={a.labels[i]} {...stylex.props(s.chartCol)}>
              <span {...stylex.props(i === last && s.chartNow)}>{value}{a.unit}</span>
              <span {...stylex.props(s.chartBar, i === last && s.chartBarNow, s.tall(Math.round((value / max) * 54)))} />
              <span>{a.labels[i]}</span>
            </span>
          ))}
        </div>
      </figure>
    );
  }
  return (
    <div {...stylex.props(s.attachment, s.fileRow)}>
      <svg viewBox="0 0 36 40" aria-hidden="true" {...stylex.props(s.fileGlyph)}>
        <path d="M5 1h18l10 10v24a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z" style={{fill: 'var(--tern-soft)'}} />
        <path d="M23 1v7a3 3 0 0 0 3 3h7z" style={{fill: BRAND}} opacity="0.55" />
        <path d="M9 20h16M9 25.5h16M9 31h9" strokeWidth="2" strokeLinecap="round" style={{stroke: BRAND}} />
      </svg>
      <span {...stylex.props(s.grow)}>
        <Text weight="medium" display="block" maxLines={1}>{a.title}</Text>
        <Text type="supporting" display="block">{a.detail}</Text>
      </span>
    </div>
  );
}

interface MessageActions {
  onReact: (id: string, emoji: string) => void;
  onToggle: (id: string, key: 'isPinned' | 'isSaved') => void;
  onThread?: (id: string) => void;
}

function EmojiPicker({onPick, isLabelled}: {onPick: (emoji: string) => void; isLabelled?: boolean}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      label="Add a reaction"
      placement="below"
      alignment="end"
      padding={0}
      content={
        <div {...stylex.props(s.emojiGrid)}>
          {EMOJI.map(emoji => (
            <button
              key={emoji}
              type="button"
              aria-label={\`React with \${emoji}\`}
              onClick={() => {
                onPick(emoji);
                setIsOpen(false);
              }}
              {...stylex.props(s.tool, s.emoji)}>
              {emoji}
            </button>
          ))}
        </div>
      }>
      <button type="button" aria-label="Add a reaction" {...stylex.props(isLabelled ? s.reaction : s.tool)}>
        <Icon icon={SmilePlusIcon} size="sm" color="inherit" />
      </button>
    </Popover>
  );
}

function MessageView({
  message,
  isGrouped,
  isLit,
  onReact,
  onToggle,
  onThread,
}: {message: Message; isGrouped?: boolean; isLit?: boolean} & MessageActions) {
  const replies = message.replies ?? [];
  const repliers = [...new Set(replies.map(reply => reply.user))].slice(0, 3);
  const reactions = (message.reactions ?? []).filter(reaction => reaction.by.length > 0);
  return (
    <article id={\`message-\${message.id}\`} aria-label={\`\${USERS[message.user].name}, \${message.time}\`} {...stylex.props(s.message, isGrouped && s.messageGrouped, isLit && s.messageLit)}>
      {isGrouped ? (
        <span {...stylex.props(s.gutterTime)}>{message.time.replace(/ [AP]M/, '')}</span>
      ) : (
        <Face user={message.user} size={36} alt="" />
      )}
      <div {...stylex.props(s.grow)}>
        {!isGrouped && (
          <div {...stylex.props(s.byline)}>
            <span {...stylex.props(s.author)}>{USERS[message.user].name}</span>
            <span {...stylex.props(s.time)}>{message.time}</span>
            {message.isPinned && (
              <span {...stylex.props(s.pinned)}>
                <Icon icon={PinIcon} size="xsm" color="inherit" />
                Pinned
              </span>
            )}
          </div>
        )}
        <RichText>{message.text}</RichText>
        {message.attachment && <AttachmentView attachment={message.attachment} />}
        {reactions.length > 0 && (
          <div {...stylex.props(s.reactions)}>
            {reactions.map(reaction => {
              const isMine = reaction.by.includes(ME);
              return (
                <button
                  key={reaction.emoji}
                  type="button"
                  aria-pressed={isMine}
                  title={reaction.by.map(id => (id === ME ? 'You' : firstName(id))).join(', ')}
                  aria-label={\`\${reaction.emoji} \${reaction.by.length}\`}
                  onClick={() => onReact(message.id, reaction.emoji)}
                  {...stylex.props(s.reaction, isMine && s.reactionMine)}>
                  <span {...stylex.props(s.reactionEmoji)}>{reaction.emoji}</span>
                  {reaction.by.length}
                </button>
              );
            })}
            <EmojiPicker isLabelled onPick={emoji => onReact(message.id, emoji)} />
          </div>
        )}
        {onThread && replies.length > 0 && (
          <button type="button" onClick={() => onThread(message.id)} {...stylex.props(s.threadLink)}>
            <AvatarGroup size={20} shape="rounded">
              {repliers.map(id => <Face key={id} user={id} size={20} />)}
            </AvatarGroup>
            {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
            <span {...stylex.props(s.threadWhen)}>Last at {replies[replies.length - 1].time}</span>
          </button>
        )}
      </div>
      <div role="group" aria-label="Message actions" {...stylex.props(s.tools)}>
        {['✅', '👀'].map(emoji => (
          <button key={emoji} type="button" aria-label={\`React with \${emoji}\`} onClick={() => onReact(message.id, emoji)} {...stylex.props(s.tool)}>
            {emoji}
          </button>
        ))}
        <EmojiPicker onPick={emoji => onReact(message.id, emoji)} />
        {onThread && (
          <button type="button" aria-label="Reply in thread" title="Reply in thread" onClick={() => onThread(message.id)} {...stylex.props(s.tool)}>
            <Icon icon={MessageSquareTextIcon} size="sm" color="inherit" />
          </button>
        )}
        <button type="button" aria-label={message.isSaved ? 'Remove from saved' : 'Save for later'} title="Save for later" aria-pressed={Boolean(message.isSaved)} onClick={() => onToggle(message.id, 'isSaved')} {...stylex.props(s.tool, message.isSaved && s.toolOn)}>
          <Icon icon={BookmarkIcon} size="sm" color="inherit" />
        </button>
        {onThread && (
          <button type="button" aria-label={message.isPinned ? 'Unpin' : 'Pin to channel'} title="Pin" aria-pressed={Boolean(message.isPinned)} onClick={() => onToggle(message.id, 'isPinned')} {...stylex.props(s.tool, message.isPinned && s.toolOn)}>
            <Icon icon={PinIcon} size="sm" color="inherit" />
          </button>
        )}
      </div>
    </article>
  );
}

function Composer({
  label,
  value,
  onChange,
  onSend,
  isCompact,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  isCompact?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const isEmpty = value.trim() === '';

  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = \`\${Math.min(160, field.scrollHeight)}px\`;
  }, [value]);

  /** Wrap the selection in a mark, or drop an empty pair at the caret. */
  const wrap = (before: string, after = before) => {
    const field = ref.current;
    if (!field) return;
    const {selectionStart: from, selectionEnd: to} = field;
    onChange(value.slice(0, from) + before + value.slice(from, to) + after + value.slice(to));
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(from + before.length, to + before.length);
    });
  };

  return (
    <div {...stylex.props(s.composer)}>
      <textarea
        ref={ref}
        rows={1}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onSend();
          }
        }}
        {...stylex.props(s.field)}
      />
      <div {...stylex.props(s.composerFoot)}>
        <button type="button" aria-label="Bold" title="Bold" onClick={() => wrap('**')} {...stylex.props(s.tool)}>
          <Icon icon={BoldIcon} size="sm" color="inherit" />
        </button>
        <button type="button" aria-label="Code" title="Code" onClick={() => wrap('\`')} {...stylex.props(s.tool)}>
          <Icon icon={CodeIcon} size="sm" color="inherit" />
        </button>
        <button type="button" aria-label="Mention someone" title="Mention" onClick={() => wrap('@', '')} {...stylex.props(s.tool)}>
          <Icon icon={AtSignIcon} size="sm" color="inherit" />
        </button>
        {!isCompact && <EmojiPicker onPick={emoji => onChange(\`\${value}\${emoji}\`)} />}
        <span {...stylex.props(s.grow)} />
        <button type="button" aria-label="Send" disabled={isEmpty} onClick={onSend} {...stylex.props(s.send, isEmpty && s.sendOff)}>
          <Icon icon={SendHorizontalIcon} size="sm" color="inherit" />
        </button>
      </div>
    </div>
  );
}

function SidebarSection({title, children}: {title: string; children: ReactNode}) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <section>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(open => !open)} {...stylex.props(s.sectionButton)}>
        <span {...stylex.props(s.chevron, !isOpen && s.chevronShut)}>
          <Icon icon={ChevronDownIcon} size="xsm" color="inherit" />
        </span>
        {title}
      </button>
      {isOpen && children}
    </section>
  );
}

// ============= PAGE =============

const mapMessage = (messages: Message[], id: string, change: (message: Message) => Message): Message[] =>
  messages.map(message =>
    message.id === id
      ? change(message)
      : message.replies
        ? {...message, replies: mapMessage(message.replies, id, change)}
        : message,
  );

const everyMessage = (messages: Message[]): Message[] =>
  messages.flatMap(message => [message, ...(message.replies ?? [])]);

export default function MessagingShellTemplate() {
  const [workspaces, setWorkspaces] = useState(INITIAL_WORKSPACES);
  const [workspaceId, setWorkspaceId] = useState('tern');
  const [channelId, setChannelId] = useState('launch');
  const [mode, setMode] = useState<RailMode>('home');
  const [tab, setTab] = useState('messages');
  const [threadId, setThreadId] = useState<string | null>('l2');
  const [pane, setPane] = useState<'sidebar' | 'stream' | 'thread'>('stream');
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [muted, setMuted] = useState<string[]>(['random']);
  const [alsoSend, setAlsoSend] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const streamRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  const workspace = workspaces.find(w => w.id === workspaceId) ?? workspaces[0];
  const channel = workspace.channels.find(c => c.id === channelId) ?? workspace.channels[0];
  const root = channel.messages.find(message => message.id === threadId);
  const title = channel.dm ? channel.name : \`#\${channel.name}\`;
  const isMuted = muted.includes(channel.id);

  // Land on the newest message when the channel changes or something is sent.
  useEffect(() => {
    const scroller = streamRef.current;
    if (scroller && tab === 'messages') scroller.scrollTop = scroller.scrollHeight;
  }, [channel.id, channel.messages.length, tab, pane]);
  useEffect(() => {
    const scroller = threadRef.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [threadId, root?.replies?.length]);

  const updateChannel = (id: string, change: (channel: Channel) => Channel) =>
    setWorkspaces(prev => prev.map(w => ({...w, channels: w.channels.map(c => (c.id === id ? change(c) : c))})));

  const openChannel = (id: string, thread: string | null = null) => {
    const owner = workspaces.find(w => w.channels.some(c => c.id === id));
    if (owner) setWorkspaceId(owner.id);
    setChannelId(id);
    setTab('messages');
    setThreadId(thread);
    setPane('stream');
    updateChannel(id, c => ({...c, unread: 0, mentions: 0}));
  };

  const actions: MessageActions = {
    onReact: (id, emoji) =>
      updateChannel(channel.id, c => ({
        ...c,
        messages: mapMessage(c.messages, id, message => {
          const reactions = message.reactions ?? [];
          const existing = reactions.find(reaction => reaction.emoji === emoji);
          if (!existing) return {...message, reactions: [...reactions, {emoji, by: [ME]}]};
          return {
            ...message,
            reactions: reactions.map(reaction =>
              reaction.emoji !== emoji
                ? reaction
                : {...reaction, by: reaction.by.includes(ME) ? reaction.by.filter(id2 => id2 !== ME) : [...reaction.by, ME]},
            ),
          };
        }),
      })),
    onToggle: (id, key) =>
      updateChannel(channel.id, c => ({...c, messages: mapMessage(c.messages, id, message => ({...message, [key]: !message[key]}))})),
    onThread: id => {
      setThreadId(id);
      setPane('thread');
    },
  };

  const draftKey = (thread?: string) => (thread ? \`thread:\${thread}\` : channel.id);
  const setDraft = (key: string, value: string) => setDrafts(prev => ({...prev, [key]: value}));

  const post = (thread?: string) => {
    const key = draftKey(thread);
    const text = (drafts[key] ?? '').trim();
    if (!text) return;
    const next = sentCount + 1;
    setSentCount(next);
    const message = say(\`sent-\${next}\`, ME, '10:02 AM', text);
    updateChannel(channel.id, c => ({
      ...c,
      newFrom: undefined,
      messages: thread
        ? [
            ...mapMessage(c.messages, thread, m => ({...m, replies: [...(m.replies ?? []), message]})),
            ...(alsoSend ? [say(\`sent-\${next}-copy\`, ME, '10:02 AM', text)] : []),
          ]
        : [...c.messages, message],
    }));
    setDraft(key, '');
    if (thread) setAlsoSend(false);
  };

  const allMessages = workspace.channels.flatMap(c => everyMessage(c.messages).map(message => ({channel: c, message})));
  const activity = allMessages.filter(
    ({message}) => message.user !== ME && message.text.includes(\`@\${firstName(ME)}\`),
  );
  const saved = allMessages.filter(({message}) => message.isSaved);
  const feed = mode === 'activity' ? activity : saved;

  const needle = query.trim().toLowerCase();
  const matches = workspace.channels.filter(c => c.name.toLowerCase().includes(needle));
  const groups = [
    {title: 'Starred', items: matches.filter(c => c.isStarred)},
    {title: 'Channels', items: matches.filter(c => !c.isStarred && !c.dm)},
    {title: 'Direct messages', items: matches.filter(c => c.dm)},
  ].filter(group => group.items.length > 0);

  const files = everyMessage(channel.messages).filter(message => message.attachment);
  const pins = everyMessage(channel.messages).filter(message => message.isPinned);
  const typist = channel.members.find(id => id !== ME && USERS[id].presence === 'online');

  const channelRow = (c: Channel) => {
    const isOn = c.id === channel.id;
    return (
      <button key={c.id} type="button" aria-current={isOn ? 'page' : undefined} onClick={() => openChannel(c.id)} {...stylex.props(s.channel, c.unread > 0 && s.channelUnread, isOn && s.channelOn)}>
        <span {...stylex.props(s.channelGlyph)}>
          {c.dm ? <Face user={c.dm} size={20} hasPresence /> : <Icon icon={HashIcon} size="sm" color="inherit" />}
        </span>
        <span {...stylex.props(s.grow, s.truncate)}>{c.name}</span>
        {muted.includes(c.id) && <Icon icon={BellOffIcon} size="xsm" color="inherit" label="Muted" />}
        {c.mentions > 0 && !isOn && <span {...stylex.props(s.mention)}>{c.mentions}</span>}
      </button>
    );
  };

  const modeButton = (item: (typeof RAIL)[number], isBar: boolean) => {
    const isOn = mode === item.id;
    const hasDot = item.id === 'activity' && activity.length > 0 && !isOn;
    return (
      <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setMode(item.id)} {...stylex.props(isBar ? s.tabItem : s.railItem, isOn && (isBar ? s.tabItemOn : s.railItemOn))}>
        <span {...stylex.props(!isBar && s.railIcon, !isBar && isOn && s.railIconOn)}>
          <Icon icon={item.icon} size="md" color="inherit" />
          {hasDot && !isBar && <span {...stylex.props(s.railDot)} />}
        </span>
        {item.label}
      </button>
    );
  };

  return (
    <div {...stylex.props(s.root)} style={BRAND_VARS}>
      <nav aria-label="Workspaces" {...stylex.props(s.rail)}>
        {workspaces.map(w => {
          const isOn = w.id === workspace.id;
          const hasUnread = w.channels.some(c => c.unread > 0);
          return (
            <span key={w.id} {...stylex.props(s.workspaceSlot, hasUnread && s.workspaceSlotUnread, isOn && s.workspaceSlotOn)}>
              <button type="button" aria-label={w.name} title={w.name} aria-pressed={isOn} onClick={() => openChannel(w.channels[0].id)} {...stylex.props(s.workspace, isOn && s.workspaceOn)}>
                {w.id === 'tern' ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2.5 7.5c4.6-.6 7.6 1 9.5 4.6 1.9-3.6 4.9-5.2 9.5-4.6-2.3 1.6-3.8 3.4-4.7 5.8-.9 2.3-2.3 3.9-4.8 5.2-2.5-1.3-3.9-2.9-4.8-5.2-.9-2.4-2.4-4.2-4.7-5.8z" fill="currentColor" />
                  </svg>
                ) : (
                  w.letter
                )}
              </button>
            </span>
          );
        })}
        <span {...stylex.props(s.railRule)} />
        {RAIL.map(item => modeButton(item, false))}
        <span {...stylex.props(s.grow)} />
        <Avatar
          name={USERS[ME].name}
          size={36}
          shape="rounded"
          tooltip="Riley Quinn, online"
          status={<AvatarStatusDot variant="success" label="online" />}
          style={{'--color-neutral': 'var(--tern-rail-ink)', '--color-text-secondary': '#3B1438'} as CSSProperties}
        />
      </nav>

      <aside aria-label={\`\${workspace.name} sidebar\`} {...stylex.props(s.sidebar, pane !== 'sidebar' && s.goneOnPhone)}>
        <div {...stylex.props(s.sideHead)}>
          <span {...stylex.props(s.grow)}>
            <Heading level={2} maxLines={1}>{mode === 'home' ? workspace.name : mode === 'activity' ? 'Activity' : 'Saved'}</Heading>
          </span>
        </div>
        {mode === 'home' ? (
          <>
            <div {...stylex.props(s.sideSearch)}>
              <TextInput label="Find a channel or person" isLabelHidden hasClear startIcon={SearchIcon} placeholder="Find a channel or person" value={query} onChange={setQuery} />
            </div>
            <div {...stylex.props(s.sideScroll)}>
              {groups.map(group => (
                <SidebarSection key={group.title} title={group.title}>{group.items.map(channelRow)}</SidebarSection>
              ))}
              {groups.length === 0 && (
                <EmptyState isCompact title="No matches" description={\`Nothing in \${workspace.name} is called “\${query.trim()}”.\`} />
              )}
            </div>
          </>
        ) : (
          <div {...stylex.props(s.sideScroll)}>
            {feed.map(({channel: c, message}) => {
              const parent = c.messages.find(m => m.replies?.some(reply => reply.id === message.id));
              return (
                <button key={message.id} type="button" onClick={() => openChannel(c.id, parent?.id ?? null)} {...stylex.props(s.feedItem)}>
                  <Face user={message.user} size={24} alt="" />
                  <span {...stylex.props(s.grow)}>
                    <span {...stylex.props(s.truncate)} style={{display: 'block'}}>
                      <strong>{firstName(message.user)}</strong>{' '}
                      <span {...stylex.props(s.secondary)}>{parent ? 'in a thread' : 'in'} {c.dm ? 'a direct message' : \`#\${c.name}\`}</span>
                    </span>
                    <span {...stylex.props(s.clamp)}>{message.text.replace(/\\*\\*|\`/g, '')}</span>
                  </span>
                </button>
              );
            })}
            {feed.length === 0 && (
              <EmptyState isCompact title={mode === 'saved' ? 'Nothing saved yet' : 'You are caught up'} description={mode === 'saved' ? 'Use the bookmark on any message to keep it here.' : 'Mentions of you appear here.'} />
            )}
          </div>
        )}
        <div role="group" aria-label="Sidebar" {...stylex.props(s.tabBar)}>{RAIL.map(item => modeButton(item, true))}</div>
      </aside>

      <main {...stylex.props(s.stream, pane !== 'stream' && s.goneOnPhone)}>
        <header {...stylex.props(s.streamHead)}>
          <span {...stylex.props(s.phoneOnly)}>
            <IconButton label="Channels" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setPane('sidebar')} />
          </span>
          <div {...stylex.props(s.grow)}>
            <div {...stylex.props(s.streamTitle)}>
              {channel.dm ? <Face user={channel.dm} size={20} hasPresence /> : null}
              <Heading level={1} maxLines={1} style={{fontSize: '1rem', lineHeight: '20px'}}>{title}</Heading>
            </div>
            <Text type="supporting" display="block" maxLines={1}>{channel.topic}</Text>
          </div>
          {!channel.dm && (
            <span {...stylex.props(s.offPhone)}>
              <AvatarGroup size={24} shape="rounded" aria-label={\`\${channel.members.length} members\`}>
                {channel.members.slice(0, 4).map(id => <Face key={id} user={id} size={24} tooltip />)}
              </AvatarGroup>
            </span>
          )}
          <IconButton
            label={isMuted ? 'Unmute' : 'Mute'}
            tooltip={isMuted ? 'Muted. Turn notifications on' : 'Mute this conversation'}
            variant="ghost"
            icon={<Icon icon={isMuted ? BellOffIcon : BellIcon} size="sm" />}
            onClick={() => setMuted(prev => (isMuted ? prev.filter(id => id !== channel.id) : [...prev, channel.id]))}
          />
        </header>
        <div {...stylex.props(s.tabs)}>
          <TabList value={tab} onChange={setTab} size="sm" aria-label="Channel views">
            <Tab value="messages" label="Messages" />
            <Tab value="files" label={\`Files \${files.length}\`} />
            <Tab value="pins" label={\`Pinned \${pins.length}\`} />
          </TabList>
        </div>

        <div ref={streamRef} {...stylex.props(s.scroll)}>
          {tab === 'messages' && channel.messages.length > 0 && (
            <div {...stylex.props(s.messages)}>
              <div {...stylex.props(s.dayRule)}>{channel.messages[0].time.includes('M') && channel.messages[0].time.includes(':') ? 'Today' : channel.messages[0].time}</div>
              {channel.messages.map((message, i) => {
                const previous = channel.messages[i - 1];
                const isNewStart = message.id === channel.newFrom;
                return (
                  <div key={message.id}>
                    {isNewStart && <div {...stylex.props(s.newRule)}>New</div>}
                    <MessageView message={message} isGrouped={previous?.user === message.user && !isNewStart && !message.isPinned} isLit={message.id === threadId} {...actions} />
                  </div>
                );
              })}
            </div>
          )}
          {tab === 'messages' && channel.messages.length === 0 && (
            <div {...stylex.props(s.emptyPane)}>
              <EmptyState title={\`This is the start of \${title}\`} description="Say hello, or share what this channel is for." />
            </div>
          )}
          {tab === 'files' && (
            files.length ? (
              <div {...stylex.props(s.listPane)}>
                {files.map(message => <MessageView key={message.id} message={message} {...actions} />)}
              </div>
            ) : (
              <div {...stylex.props(s.emptyPane)}><EmptyState icon={<Icon icon={FileTextIcon} size="lg" color="secondary" />} title="No files yet" description="Code, charts and documents shared here are collected in this tab." /></div>
            )
          )}
          {tab === 'pins' && (
            pins.length ? (
              <div {...stylex.props(s.listPane)}>
                {pins.map(message => <MessageView key={message.id} message={message} {...actions} />)}
              </div>
            ) : (
              <div {...stylex.props(s.emptyPane)}><EmptyState icon={<Icon icon={PinIcon} size="lg" color="secondary" />} title="Nothing pinned" description="Pin a message to keep it one tap away for everyone." /></div>
            )
          )}
        </div>

        <div {...stylex.props(s.composerWrap)}>
          <Composer label={\`Message \${title}\`} value={drafts[draftKey()] ?? ''} onChange={value => setDraft(draftKey(), value)} onSend={() => post()} />
          <div {...stylex.props(s.typing)}>
            {typist && channel.id === 'launch' && (
              <>
                <span aria-hidden="true" {...stylex.props(s.dots)}>
                  {[0, 150, 300].map(ms => <span key={ms} {...stylex.props(s.dot, s.delay(ms))} />)}
                </span>
                {firstName(typist)} is typing
              </>
            )}
          </div>
        </div>
      </main>

      {root && (
        <aside aria-label="Thread" {...stylex.props(s.thread, pane !== 'thread' && s.goneOnPhone)}>
          <header {...stylex.props(s.threadHead)}>
            <span {...stylex.props(s.phoneOnly)}>
              <IconButton label="Back to channel" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setPane('stream')} />
            </span>
            <span {...stylex.props(s.grow)}>
              <Heading level={2} style={{fontSize: '1rem', lineHeight: '20px'}}>Thread</Heading>
              <Text type="supporting" display="block" maxLines={1}>{title}</Text>
            </span>
            <span {...stylex.props(s.offPhone)}>
              <IconButton label="Close thread" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => { setThreadId(null); setPane('stream'); }} />
            </span>
          </header>
          <div ref={threadRef} {...stylex.props(s.scroll)} style={{paddingTop: 18}}>
            <MessageView message={{...root, replies: undefined}} onReact={actions.onReact} onToggle={actions.onToggle} />
            <div {...stylex.props(s.replyRule)}>
              {root.replies?.length ? \`\${root.replies.length} \${root.replies.length === 1 ? 'reply' : 'replies'}\` : 'No replies yet'}
            </div>
            {root.replies?.map((reply, i) => (
              <MessageView key={reply.id} message={reply} isGrouped={root.replies?.[i - 1]?.user === reply.user} onReact={actions.onReact} onToggle={actions.onToggle} />
            ))}
          </div>
          <div {...stylex.props(s.composerWrap)} style={{paddingTop: 8}}>
            <Composer isCompact label="Reply" value={drafts[draftKey(root.id)] ?? ''} onChange={value => setDraft(draftKey(root.id), value)} onSend={() => post(root.id)} />
          </div>
          <div {...stylex.props(s.alsoSend)}>
            <CheckboxInput label={\`Also send to \${title}\`} value={alsoSend} onChange={setAlsoSend} />
          </div>
        </aside>
      )}
    </div>
  );
}
`;export{e as default};