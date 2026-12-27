var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * A sidebar for people who run many AI chats at once ("Cadence").
 *
 * Frame: sidebar (320px, or a 60px rail) | the selected chat on an inset sheet.
 * The sidebar answers one question first: which chats need me? Every row opens
 * with a status mark, and a chat that is waiting says what it needs in the row.
 *
 * Status marks differ by shape as well as color:
 *   amber ring with a center   waiting for you
 *   turning arc                running
 *   red cross                  stopped with an error
 *   solid dot                  finished, with messages you have not read
 *   nothing                    read
 *
 * Interaction contract:
 *   up, down      move between rows       F2, double click   rename in place
 *   drag          move a chat to a folder  Cmd or Ctrl + B    fold to the rail
 *   answering a waiting chat offers the next one that is waiting
 *
 * Responsive contract:
 * - >=760px: sidebar and chat side by side. The rail keeps chats that need you.
 * - <760px: one at a time. The list fills the screen and a chat slides over it.
 *   Row menus move to the chat header, because there is no hover.
 *
 * Container policy: rows only. The chat is the one raised surface.
 *
 * Fixture policy: fixed chats and times. Replies move on short timers.
 */

import {useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import type {DropdownMenuOption} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {ArchiveIcon, ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, ChevronRightIcon, FolderInputIcon, FolderPlusIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, PencilIcon, PinIcon, PinOffIcon, SearchIcon, SquareIcon, SquarePenIcon, XIcon} from 'lucide-react';

// ============= CHATS =============

type Status = 'waiting' | 'running' | 'failed' | 'idle';

interface Turn {
  who: 'you' | 'ai';
  text: string;
}
interface Ask {
  /** What the row says. */
  short: string;
  /** What the chat says. */
  text: string;
  detail?: string;
  yes: string;
  no: string;
  after: string;
}
interface Session {
  id: string;
  title: string;
  folder: string | null;
  isPinned?: boolean;
  status: Status;
  unread: number;
  time: string;
  step?: string;
  ask?: Ask;
  turns: Turn[];
}
interface Folder {
  id: string;
  name: string;
}

const FOLDERS: Folder[] = [
  {id: 'checkout', name: 'Checkout rewrite'},
  {id: 'mobile', name: 'Mobile app 6.0'},
  {id: 'hiring', name: 'Hiring'},
];

const you = (text: string): Turn => ({who: 'you', text});
const ai = (text: string): Turn => ({who: 'ai', text});

const SESSIONS: Session[] = [
  {
    id: 'cleanup',
    title: 'Clean up old cart code',
    folder: 'checkout',
    isPinned: true,
    status: 'waiting',
    unread: 0,
    time: '2m',
    ask: {
      short: 'Delete 14 unused files?',
      text: 'Delete these 14 files? Nothing imports them, and all 212 tests pass without them.',
      detail: 'src/cart/legacy/**\\nsrc/cart/v1-totals.ts\\nsrc/cart/v1-coupons.ts',
      yes: 'Delete files',
      no: 'Keep them',
      after: 'Deleted 14 files and opened pull request 4,182. It removes 2,310 lines and adds none.',
    },
    turns: [you('The new cart has been live for a month. Find what is left of the old one and remove it.'), ai('I found 14 files that only the old cart used. I turned them off one at a time and ran the tests after each, and nothing failed.')],
  },
  {
    id: 'weekly',
    title: 'Monday numbers',
    folder: null,
    isPinned: true,
    status: 'idle',
    unread: 0,
    time: '1h',
    turns: [you('Same report as last Monday, with refunds split out.'), ai('Orders are up 6% on last week and refunds are flat at 1.9%. Most refunds came from one item, the blue travel mug, which arrived chipped 31 times.')],
  },
  {
    id: 'address',
    title: 'Address form in Japanese order',
    folder: 'checkout',
    status: 'running',
    unread: 0,
    time: 'now',
    step: 'Running the form tests',
    turns: [you('In Japan the address starts with the postal code and goes from large to small. Our form does the reverse. Fix it for Japanese shoppers.'), ai('I moved the postal code to the top, so it can fill in the prefecture and city for the shopper. The form tests are running now.')],
  },
  {
    id: 'coupon',
    title: 'Coupon applies twice',
    folder: 'checkout',
    status: 'idle',
    unread: 2,
    time: '14m',
    turns: [you('A shopper got SPRING10 applied twice on one order.'), ai('Found it. Pressing Enter sends the form, and the button sends it again. I made the second request do nothing and added a test that presses both.'), ai('The fix is in pull request 4,179, ready for you to read.')],
  },
  {
    id: 'tax',
    title: 'Tax rounding on split shipments',
    folder: 'checkout',
    status: 'failed',
    unread: 1,
    time: '38m',
    turns: [you('Check that tax adds up when an order ships in two boxes.'), ai('I had to stop. The tax sandbox refused my key, which expired yesterday. Add a new key in settings and I will start again from the third test.')],
  },
  {
    id: 'applepay',
    title: 'Apple Pay button placement',
    folder: 'checkout',
    status: 'idle',
    unread: 0,
    time: 'Fri',
    turns: [you('Should the Apple Pay button go above or below the card form?'), ai('Above, when the phone has Apple Pay set up. In your June data those shoppers finished in 21 seconds, against 74 for typing a card. Hide it for everyone else.')],
  },
  {
    id: 'offline',
    title: 'Offline mode for saved lists',
    folder: 'mobile',
    status: 'running',
    unread: 0,
    time: 'now',
    step: 'Writing the sync queue',
    turns: [you('Saved lists should open with no signal, and changes should sync later.'), ai('Lists now open from the phone. I am writing the queue that holds changes until there is a signal. If two people edit one list, the later edit wins for each item.')],
  },
  {
    id: 'store',
    title: 'App Store release notes',
    folder: 'mobile',
    status: 'waiting',
    unread: 1,
    time: '9m',
    ask: {
      short: 'Mention the price change?',
      text: 'Should the notes mention that delivery now costs $4.99?',
      yes: 'Mention it',
      no: 'Leave it out',
      after: 'Done. The notes are 58 words, and every line describes something people can see in the app.',
    },
    turns: [you('Write the 6.0 release notes. No jokes, no “bug fixes and improvements”.'), ai('I have a draft with three changes: lists that work offline, larger product photos, and faster search. There is one thing I should not decide for you.')],
  },
  {
    id: 'android',
    title: 'Android back gesture',
    folder: 'mobile',
    status: 'idle',
    unread: 0,
    time: 'Thu',
    turns: [you('Swiping back from a product closes the app on some phones.'), ai('It happens when someone opens a product from a notification, because there is no screen behind it. Back now goes to the home screen in that case.')],
  },
  {
    id: 'darkicons',
    title: 'Icons that vanish in dark mode',
    folder: 'mobile',
    status: 'idle',
    unread: 0,
    time: 'Wed',
    turns: [you('List every icon that is hard to see in dark mode.'), ai('Six of 84. All six are images with a fixed dark color. I replaced them with icons that take their color from the text beside them.')],
  },
  {
    id: 'rubric',
    title: 'Interview rubric for designers',
    folder: 'hiring',
    status: 'waiting',
    unread: 1,
    time: '1h',
    ask: {
      short: 'Share with 4 interviewers?',
      text: 'Share the rubric with the four people interviewing on Thursday?',
      detail: 'Ana Duarte\\nTom Okafor\\nWren Castillo\\nIlse Brandt',
      yes: 'Share',
      no: 'Not yet',
      after: 'Shared with all four. I asked them to score before they talk to each other.',
    },
    turns: [you('Turn my notes into a rubric. Four things to score, and what good looks like for each.'), ai('The four are framing the problem, craft, working with engineers, and taking feedback. Each has one example of a strong answer and one of a weak answer, taken from your notes.')],
  },
  {
    id: 'jobpost',
    title: 'Job post for a payments engineer',
    folder: 'hiring',
    status: 'idle',
    unread: 0,
    time: 'Tue',
    turns: [you('Cut this job post to the things a candidate wants to know.'), ai('It is 190 words now, down from 720. It opens with the pay, the team and the first project. I moved the company history to a link.')],
  },
  {
    id: 'mug',
    title: 'Email to the mug supplier',
    folder: null,
    status: 'idle',
    unread: 1,
    time: '52m',
    turns: [you('Write to the supplier about the chipped mugs. Firm but friendly.'), ai('Drafted. It gives the count, 31 of 640, and asks for two things: a credit for those 31, and thicker card in the box from the next order. The photos are attached.')],
  },
  {
    id: 'sql',
    title: 'Which shoppers came back?',
    folder: null,
    status: 'idle',
    unread: 0,
    time: 'Fri',
    turns: [you('How many people who first bought in January bought again by June?'), ai('38%. People whose first order arrived within three days came back more often, 44% against 29% for the rest.')],
  },
  {
    id: 'offsite',
    title: 'Two-day offsite plan',
    folder: null,
    status: 'idle',
    unread: 0,
    time: 'Thu',
    turns: [you('Plan two days for nine people near Lisbon. One work session a day.'), ai('Day one is planning in the morning, then a walk to the coast. Day two is demos before lunch and trains home after. I kept both evenings free.')],
  },
  {
    id: 'regex',
    title: 'Match phone numbers in notes',
    folder: null,
    status: 'idle',
    unread: 0,
    time: 'Mon',
    turns: [you('I need a pattern that finds phone numbers in support notes.'), ai('Here is one that handles spaces, dashes and country codes. It found 1,204 numbers in your sample and wrongly picked up two order numbers, both listed below.')],
  },
];

const FILTERS: {id: 'all' | Status | 'unread'; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'waiting', label: 'Waiting'},
  {id: 'running', label: 'Running'},
  {id: 'unread', label: 'Unread'},
];
type FilterId = (typeof FILTERS)[number]['id'];

const STATUS_TEXT: Record<Status, string> = {waiting: 'Waiting for you', running: 'Running', failed: 'Stopped with an error', idle: 'Finished'};

const fits = (session: Session, filter: FilterId) => filter === 'all' || (filter === 'unread' ? session.unread > 0 : session.status === filter);

// ============= STYLES =============

const PHONE = '@media (max-width: 759px)';
const TOUCH = '@media (hover: none)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Iris is Cadence. Amber is only used for chats that wait for you. */
const theme = {
  '--color-accent': 'light-dark(#4B48C8, #A9A8FF)',
  '--color-text-accent': 'light-dark(#403DB0, #BDBCFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #15143D)',
  '--color-accent-muted': 'light-dark(rgba(75, 72, 200, 0.10), rgba(169, 168, 255, 0.16))',
  '--color-background-body': 'light-dark(#ECECF2, #0E0E13)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191920)',
  '--color-background-card': 'light-dark(#FFFFFF, #191920)',
  '--color-background-popover': 'light-dark(#FFFFFF, #25252E)',
  '--color-text-secondary': 'light-dark(#595968, #A5A5B4)',
  '--color-icon-secondary': 'light-dark(#595968, #A5A5B4)',
  '--color-border-emphasized': 'light-dark(#D3D3DF, #3D3D4B)',
  '--c-field': 'light-dark(rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0.06))',
  '--c-on': 'light-dark(#FFFFFF, #2A2A35)',
  '--c-turn': 'light-dark(#EFEFF5, #282833)',
  '--c-wait': 'light-dark(#C27400, #F3B550)',
  '--c-wait-text': 'light-dark(#855000, #F3C27A)',
  '--c-wait-wash': 'light-dark(#FFF6E6, #2C2519)',
  '--c-wait-line': 'light-dark(#EBCB94, #5E4B28)',
  '--c-bad': 'light-dark(#C0332B, #FF9086)',
  '--c-shadow': 'light-dark(rgba(24, 22, 70, 0.08), rgba(0, 0, 0, 0.4))',
} as CSSProperties;

const turn = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const push = stylex.keyframes({from: {transform: 'translateX(28px)', opacity: 0}, to: {transform: 'none', opacity: 1}});

const s = stylex.create({
  root: {display: 'flex', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  fixed: {display: 'inline-flex', flexShrink: 0},

  // ---- sidebar ----
  side: {display: 'flex', flexDirection: 'column', width: {default: 320, [PHONE]: '100%'}, flexShrink: 0, minHeight: 0},
  sideHead: {display: 'flex', alignItems: 'center', gap: 4, height: 60, paddingInlineStart: 18, paddingInlineEnd: 10, flexShrink: 0},
  mark: {width: 26, height: 26, flexShrink: 0},
  brand: {display: 'flex', alignItems: 'center', gap: 10, flexGrow: 1, margin: 0, fontSize: '1.0625rem', lineHeight: '24px', fontWeight: 650, letterSpacing: '-0.01em'},
  search: {display: 'flex', alignItems: 'center', gap: 8, height: {default: 34, [PHONE]: 42}, marginInline: 12, paddingInlineStart: 10, paddingInlineEnd: 4, borderRadius: 10, backgroundColor: 'var(--c-field)', boxShadow: {default: 'inset 0 0 0 1px var(--color-border)', ':focus-within': 'inset 0 0 0 1.5px var(--color-accent)'}, flexShrink: 0},
  field: {flexGrow: 1, minWidth: 0, height: 30, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.875rem', [PHONE]: '1rem'}, '::placeholder': {color: 'var(--color-text-secondary)'}},
  filters: {display: 'flex', gap: 2, paddingInline: 12, paddingTop: 8, paddingBottom: 6, flexShrink: 0},
  filter: {display: 'inline-flex', alignItems: 'center', gap: 5, height: {default: 28, [PHONE]: 34}, paddingInline: 9, borderRadius: 'var(--radius-full)', fontSize: '0.8125rem', whiteSpace: 'nowrap', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  filterOn: {paddingInline: 12, backgroundColor: 'var(--c-on)', color: 'var(--color-text-primary)', fontWeight: 600, boxShadow: '0 0 0 1px var(--color-border)'},
  count: {fontVariantNumeric: 'tabular-nums', fontWeight: 400, color: 'var(--color-text-secondary)'},
  countWait: {color: 'var(--c-wait-text)', fontWeight: 600},
  list: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 8, paddingBottom: 16, scrollbarWidth: 'thin'},

  group: {marginTop: 10, borderRadius: 12},
  groupOver: {backgroundColor: 'var(--color-accent-muted)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  groupHead: {display: 'flex', alignItems: 'center', height: 30, paddingInlineEnd: 4},
  groupTap: {display: 'flex', alignItems: 'center', gap: 8, flexGrow: 1, minWidth: 0, height: 28, paddingInline: 10, borderRadius: 8, color: 'var(--color-text-secondary)', fontSize: '0.8125rem', fontWeight: 600, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  chevron: {display: 'grid', placeItems: 'center', width: 16, transitionProperty: 'transform', transitionDuration: {default: '140ms', [CALM]: '0ms'}},
  chevronOpen: {transform: 'rotate(90deg)'},
  rollup: {display: 'inline-flex', alignItems: 'center', gap: 6, marginInlineStart: 'auto'},
  rows: {listStyle: 'none', margin: 0, padding: 0},

  // ---- rows ----
  row: {
    '--tools': {default: '0', ':hover': '1', ':focus-within': '1', ':has([aria-expanded=true])': '1', [TOUCH]: '0'},
    position: 'relative',
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowOn: {backgroundColor: {default: 'var(--c-on)', ':hover': 'var(--c-on)'}, boxShadow: '0 0 0 1px var(--color-border), 0 1px 3px var(--c-shadow)'},
  rowDrag: {opacity: 0.45},
  rowTap: {display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) auto', columnGap: 8, alignItems: 'center', width: '100%', minHeight: {default: 34, [PHONE]: 46}, paddingInline: 10, paddingBlock: 7, borderRadius: 10, boxSizing: 'border-box'},
  glyph: {display: 'grid', placeItems: 'center', width: 16, height: 20},
  asks: {gridColumn: '2 / 4', fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--c-wait-text)'},
  trail: {display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end', minWidth: 28, height: 20, opacity: 'calc(1 - var(--tools))'},
  badge: {display: 'grid', placeItems: 'center', minWidth: 18, height: 18, paddingInline: 5, boxSizing: 'border-box', borderRadius: 9, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: '0.75rem', lineHeight: '18px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  tools: {position: 'absolute', insetInlineEnd: 4, top: 3, opacity: 'var(--tools)', pointerEvents: {default: 'auto', [TOUCH]: 'none'}},
  rename: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 34, paddingInlineStart: 10, paddingInlineEnd: 4},
  renameField: {flexGrow: 1, minWidth: 0, height: 26, paddingInline: 6, marginInlineStart: -6, borderWidth: 0, borderRadius: 6, outline: '2px solid var(--color-accent)', backgroundColor: 'var(--color-background-surface)', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.875rem', [PHONE]: '1rem'}},
  newFolder: {display: 'flex', alignItems: 'center', gap: 8, height: 32, marginTop: 10, width: '100%', paddingInline: 10, borderRadius: 8, color: 'var(--color-text-secondary)', fontSize: '0.8125rem', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  undo: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, marginInline: 12, marginBottom: 12, paddingInlineStart: 14, paddingInlineEnd: 6, borderRadius: 12, backgroundColor: 'var(--c-on)', boxShadow: '0 0 0 1px var(--color-border), 0 4px 16px var(--c-shadow)', flexShrink: 0},
  spin: {animationName: {default: turn, [CALM]: 'none'}, animationDuration: '1.1s', animationTimingFunction: 'linear', animationIterationCount: 'infinite', transformOrigin: 'center'},

  // ---- rail ----
  rail: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 60, flexShrink: 0, paddingTop: 14, overflowY: 'auto'},
  railRule: {width: 24, height: 1, marginBlock: 6, backgroundColor: 'var(--color-border-emphasized)'},
  railTap: {position: 'relative', display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 10, fontSize: '0.8125rem', fontWeight: 600, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  railOn: {backgroundColor: 'var(--c-on)', boxShadow: '0 0 0 1px var(--color-border)'},
  railGlyph: {position: 'absolute', insetInlineEnd: -5, top: -5, display: 'grid', placeItems: 'center', width: 16, height: 16, borderRadius: 8, backgroundColor: 'var(--color-background-body)'},

  // ---- chat ----
  sheet: {display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, marginBlock: {default: 8, [PHONE]: 0}, marginInlineEnd: {default: 8, [PHONE]: 0}, borderRadius: {default: 16, [PHONE]: 0}, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border), 0 2px 12px var(--c-shadow)', [PHONE]: 'none'}, overflow: 'hidden'},
  sheetPhone: {animationName: {default: push, [CALM]: 'none'}, animationDuration: '220ms', animationTimingFunction: EASE},
  head: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 60, paddingInlineStart: {default: 24, [PHONE]: 6}, paddingInlineEnd: 10, flexShrink: 0},
  state: {display: 'inline-flex', alignItems: 'center', gap: 6},
  stateGlyph: {display: 'inline-grid', placeItems: 'center', width: 14, height: 18},
  log: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingBlock: 20, outline: 'none'},
  column: {width: '100%', maxWidth: 744, marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 16}, boxSizing: 'border-box'},
  turns: {display: 'flex', flexDirection: 'column', gap: 20},
  you: {alignSelf: 'flex-end', maxWidth: '82%', paddingBlock: 10, paddingInline: 15, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--c-turn)', fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty', overflowWrap: 'anywhere'},
  ai: {maxWidth: 640, fontSize: '0.9375rem', lineHeight: '25px', textWrap: 'pretty', overflowWrap: 'anywhere'},
  live: {display: 'flex', alignItems: 'center', gap: 10, color: 'var(--color-text-secondary)'},
  ask: {borderRadius: 16, padding: 16, backgroundColor: 'var(--c-wait-wash)', boxShadow: 'inset 0 0 0 1px var(--c-wait-line)', display: 'flex', flexDirection: 'column', gap: 12},
  askText: {fontSize: '0.9375rem', lineHeight: '24px', fontWeight: 500, textWrap: 'pretty'},
  askDetail: {margin: 0, fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem', lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  askTools: {display: 'flex', flexWrap: 'wrap', gap: 8},
  next: {display: 'inline-flex', alignItems: 'center', gap: 8, alignSelf: 'flex-start', maxWidth: '100%', minHeight: 36, paddingInlineStart: 12, paddingInlineEnd: 14, borderRadius: 18, boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  blank: {display: 'grid', placeItems: 'center', height: '100%', textAlign: 'center'},
  dock: {paddingTop: 4, paddingBottom: {default: 20, [PHONE]: 12}, flexShrink: 0},
  composer: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 52, paddingInlineStart: 18, paddingInlineEnd: 8, borderRadius: 26, boxShadow: {default: '0 0 0 1px var(--color-border-emphasized)', ':focus-within': '0 0 0 1.5px var(--color-accent)'}},
  message: {flexGrow: 1, minWidth: 0, height: 40, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '1rem', '::placeholder': {color: 'var(--color-text-secondary)'}},
  send: {display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 18, color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', outlineOffset: 2, opacity: {default: 1, ':disabled': 0.35}, cursor: {default: 'pointer', ':disabled': 'default'}},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles; ref?: React.Ref<HTMLButtonElement>}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

/** Four beats, one held longer than the rest. */
function CadenceMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)} style={{fill: 'var(--color-accent)'}}>
      <rect x="1" y="9" width="4.500" height="8" rx="2.250" />
      <rect x="7.500" y="2" width="4.500" height="22" rx="2.250" />
      <rect x="14" y="6.500" width="4.500" height="13" rx="2.250" />
      <rect x="20.500" y="10" width="4.500" height="6" rx="2.250" />
    </svg>
  );
}

/** Status at a glance. Shapes differ, so color is never the only signal. */
function Glyph(props: {status: Status; isUnread: boolean}) {
  if (props.status === 'waiting') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Waiting for you">
        <circle cx="7" cy="7" r="5.500" fill="none" strokeWidth="2" style={{stroke: 'var(--c-wait)'}} />
        <circle cx="7" cy="7" r="2.200" style={{fill: 'var(--c-wait)'}} />
      </svg>
    );
  }
  if (props.status === 'running') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Running">
        <circle cx="7" cy="7" r="5.500" fill="none" strokeWidth="2" style={{stroke: 'var(--color-border-emphasized)'}} />
        <circle cx="7" cy="7" r="5.500" fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray="11 30" style={{stroke: 'var(--color-accent)'}} {...stylex.props(s.spin)} />
      </svg>
    );
  }
  if (props.status === 'failed') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Stopped with an error">
        <path d="m3.500 3.500 7 7m0-7-7 7" fill="none" strokeWidth="2.200" strokeLinecap="round" style={{stroke: 'var(--c-bad)'}} />
      </svg>
    );
  }
  if (props.isUnread) {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Unread">
        <circle cx="7" cy="7" r="4" style={{fill: 'var(--color-accent)'}} />
      </svg>
    );
  }
  return null;
}

function RenameField(props: {value: string; label: string; onSave: (value: string) => void; onCancel: () => void}) {
  const [text, setText] = useState(props.value);
  const isSettled = useRef(false);
  const settle = (run: () => void) => {
    if (isSettled.current) return;
    isSettled.current = true;
    run();
  };
  const save = () => settle(() => (text.trim() ? props.onSave(text.trim()) : props.onCancel()));
  return (
    <input
      aria-label={props.label}
      value={text}
      autoFocus
      onFocus={event => event.currentTarget.select()}
      onChange={event => setText(event.target.value)}
      onBlur={save}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Enter') save();
        if (event.key === 'Escape') settle(props.onCancel);
      }}
      {...stylex.props(s.renameField)}
    />
  );
}

interface RowProps {
  session: Session;
  isOn: boolean;
  isRenaming: boolean;
  isDragging: boolean;
  menu: DropdownMenuOption[];
  onOpen: () => void;
  onRename: () => void;
  onSaveName: (name: string) => void;
  onCancelName: () => void;
  onDrag: (id: string | null) => void;
}

function Row(props: RowProps) {
  const {session} = props;
  const isUnread = session.unread > 0;
  if (props.isRenaming) {
    return (
      <li {...stylex.props(s.row, s.rowOn, s.rename)}>
        <span {...stylex.props(s.glyph)}>
          <Glyph status={session.status} isUnread={isUnread} />
        </span>
        <RenameField label="Chat name" value={session.title} onSave={props.onSaveName} onCancel={props.onCancelName} />
      </li>
    );
  }
  return (
    <li
      draggable
      onDragStart={event => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', session.id);
        props.onDrag(session.id);
      }}
      onDragEnd={() => props.onDrag(null)}
      {...stylex.props(s.row, props.isOn && s.rowOn, props.isDragging && s.rowDrag)}>
      <Tap
        data-row={session.id}
        aria-current={props.isOn || undefined}
        xstyle={s.rowTap}
        onClick={props.onOpen}
        onDoubleClick={props.onRename}
        onKeyDown={event => {
          if (event.key === 'F2') {
            event.preventDefault();
            props.onRename();
          }
        }}>
        <span {...stylex.props(s.glyph)}>
          <Glyph status={session.status} isUnread={isUnread} />
        </span>
        <span {...stylex.props(s.truncate, isUnread && s.strong)}>{session.title}</span>
        <span {...stylex.props(s.trail, s.small)}>{session.unread > 1 ? <span {...stylex.props(s.badge)}>{session.unread}</span> : session.time}</span>
        {session.status === 'waiting' && session.ask && <span {...stylex.props(s.asks, s.truncate)}>{session.ask.short}</span>}
      </Tap>
      <span {...stylex.props(s.tools)}>
        <MoreMenu label={\`Actions for \${session.title}\`} size="sm" alignment="end" items={props.menu} />
      </span>
    </li>
  );
}

function GroupHead(props: {name: string; isOpen: boolean; sessions: Session[]; onToggle: () => void; onAdd?: () => void; onRename?: () => void}) {
  const hot = props.isOpen ? [] : (['waiting', 'failed', 'running'] as const).filter(status => props.sessions.some(session => session.status === status));
  return (
    <div {...stylex.props(s.groupHead)}>
      <Tap aria-expanded={props.isOpen} xstyle={s.groupTap} onClick={props.onToggle} onDoubleClick={props.onRename}>
        <span {...stylex.props(s.chevron, props.isOpen && s.chevronOpen)}>
          <Icon icon={ChevronRightIcon} size="xsm" color="inherit" />
        </span>
        <span {...stylex.props(s.truncate)}>{props.name}</span>
        {!props.isOpen && (
          <span {...stylex.props(s.rollup)}>
            {hot.map(status => (
              <Glyph key={status} status={status} isUnread={false} />
            ))}
            <span {...stylex.props(s.count)}>{props.sessions.length}</span>
          </span>
        )}
      </Tap>
      {props.onAdd && props.isOpen && <IconButton label={\`New chat in \${props.name}\`} tooltip={\`New chat in \${props.name}\`} size="sm" variant="ghost" icon={<Icon icon={SquarePenIcon} size="xsm" color="secondary" />} onClick={props.onAdd} />}
    </div>
  );
}

function FilterChip(props: {id: FilterId; label: string; count: number; isOn: boolean; onPick: () => void}) {
  const isHot = props.id === 'waiting' && props.count > 0;
  return (
    <Tap aria-pressed={props.isOn} xstyle={[s.filter, props.isOn && s.filterOn]} onClick={props.onPick}>
      {props.label}
      {props.id !== 'all' && <span {...stylex.props(s.count, isHot && s.countWait)}>{props.count}</span>}
    </Tap>
  );
}

// ============= PAGE =============

export default function AiChatSessionSidebar() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [sessions, setSessions] = useState(SESSIONS);
  const [folders, setFolders] = useState(FOLDERS);
  const [openId, setOpenId] = useState('cleanup');
  const [isReading, setReading] = useState(false);
  const [isRail, setRail] = useState(false);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const [closed, setClosed] = useState<string[]>(['hiring']);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [archived, setArchived] = useState<{session: Session; at: number} | null>(null);
  const [draft, setDraft] = useState('');
  const [answered, setAnswered] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(1);
  // Timers outlive renders, so they read what is on screen from here.
  const view = useRef({openId, isShown: true});
  view.current = {openId, isShown: !isPhone || isReading};

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));

  const edit = (id: string, change: (session: Session) => Partial<Session>) => setSessions(now => now.map(session => (session.id === id ? {...session, ...change(session)} : session)));
  /** A reply lands. It counts as unread unless you are looking at it. */
  const finish = (id: string, reply: string) => {
    const isSeen = view.current.openId === id && view.current.isShown;
    edit(id, session => (session.status === 'running' ? {status: 'idle', step: undefined, time: 'now', unread: isSeen ? 0 : session.unread + 1, turns: [...session.turns, ai(reply)]} : {}));
  };

  // One chat finishes while you work on another, as it would on a real day.
  useEffect(() => {
    later(() => finish('address', 'All 48 form tests pass. Japanese shoppers now see the postal code first, and nobody else sees a change.'), 14000);
  }, []);

  const current = sessions.find(session => session.id === openId) ?? sessions[0];
  const query = text.trim().toLowerCase();
  const visible = sessions.filter(session => fits(session, filter) && session.title.toLowerCase().includes(query));
  const isFiltered = filter !== 'all' || query !== '';
  const nextWaiting = sessions.find(session => session.status === 'waiting' && session.id !== openId);

  const groups = [
    {id: 'pinned', name: 'Pinned', rows: visible.filter(session => session.isPinned), isFolder: false},
    ...folders.map(folder => ({id: folder.id, name: folder.name, rows: visible.filter(session => session.folder === folder.id && !session.isPinned), isFolder: true})),
    {id: 'loose', name: 'Everything else', rows: visible.filter(session => session.folder === null && !session.isPinned), isFolder: false},
  ].filter(group => group.rows.length > 0 || (group.isFolder && !isFiltered));

  const open = (id: string) => {
    setOpenId(id);
    setReading(true);
    setDraft('');
    setAnswered(null);
    edit(id, () => ({unread: 0}));
  };
  const create = (folder: string | null) => {
    const id = \`new-\${nextId.current++}\`;
    setSessions(now => [{id, title: 'New chat', folder, status: 'idle', unread: 0, time: 'now', turns: []}, ...now]);
    setFilter('all');
    setText('');
    setClosed(now => now.filter(item => item !== (folder ?? 'loose')));
    setOpenId(id);
    setReading(true);
    setDraft('');
    setAnswered(null);
    requestAnimationFrame(() => composer.current?.focus());
  };
  const archive = (id: string) => {
    const at = sessions.findIndex(session => session.id === id);
    const left = sessions.filter(session => session.id !== id);
    if (at < 0 || left.length === 0) return;
    setArchived({session: sessions[at], at});
    setSessions(left);
    if (id === openId) {
      setOpenId(left[Math.min(at, left.length - 1)].id);
      setReading(false);
    }
  };
  const answer = (isYes: boolean) => {
    const {ask, id} = current;
    if (!ask) return;
    edit(id, session => ({status: 'running', step: 'Working on it', ask: undefined, time: 'now', unread: 0, turns: [...session.turns, ai(ask.text), you(isYes ? ask.yes : ask.no)]}));
    setAnswered(id);
    later(() => finish(id, isYes ? ask.after : 'Understood. I left everything as it was.'), 2600);
  };
  const send = () => {
    const message = draft.trim();
    if (!message) return;
    const {id} = current;
    edit(id, session => ({status: 'running', step: 'Reading your message', time: 'now', ask: undefined, title: session.turns.length === 0 ? message.slice(0, 48) : session.title, turns: [...session.turns, you(message)]}));
    setDraft('');
    later(() => finish(id, 'Done. I made the change and checked it against what you asked for.'), 3200);
  };

  useEffect(() => {
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [openId, current?.turns.length]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setRail(value => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onListKey = (event: ReactKeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const rows = Array.from(list.current?.querySelectorAll<HTMLElement>('[data-row]') ?? []);
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (rows.length === 0 || (at < 0 && document.activeElement?.tagName !== 'INPUT')) return;
    event.preventDefault();
    rows[Math.min(rows.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
  };

  const menuFor = (session: Session): DropdownMenuOption[] => [
    {id: 'pin', label: session.isPinned ? 'Unpin' : 'Pin', icon: session.isPinned ? PinOffIcon : PinIcon, onClick: () => edit(session.id, () => ({isPinned: !session.isPinned}))},
    // The menu gives focus back as it closes, so the field opens after that.
    {id: 'rename', label: 'Rename', icon: PencilIcon, onClick: () => later(() => setRenaming(session.id), 60)},
    {
      id: 'move',
      label: 'Move to',
      icon: FolderInputIcon,
      items: [...folders.map(folder => ({id: folder.id, label: folder.name, isDisabled: session.folder === folder.id, onClick: () => edit(session.id, () => ({folder: folder.id}))})), {id: 'none', label: 'No folder', isDisabled: session.folder === null, onClick: () => edit(session.id, () => ({folder: null}))}],
    },
    {type: 'divider'},
    {id: 'archive', label: 'Archive', icon: ArchiveIcon, onClick: () => archive(session.id)},
  ];

  const countOf = (id: FilterId) => sessions.filter(session => fits(session, id)).length;
  const railRows = sessions.filter(session => session.isPinned || session.status !== 'idle' || session.unread > 0 || session.id === openId);
  const folderName = folders.find(folder => folder.id === current.folder)?.name;

  const sidebar = (
    <nav aria-label="Chats" {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideHead)}>
        <h1 {...stylex.props(s.brand)}>
          <CadenceMark />
          Cadence
        </h1>
        {!isPhone && <IconButton label="Fold sidebar" tooltip="Fold sidebar" variant="ghost" icon={<Icon icon={PanelLeftCloseIcon} size="sm" />} onClick={() => setRail(true)} />}
        <IconButton label="New chat" tooltip="New chat" variant="ghost" icon={<Icon icon={SquarePenIcon} size="sm" />} onClick={() => create(null)} />
      </div>
      <div onKeyDown={onListKey} style={{display: 'contents'}}>
        <label {...stylex.props(s.search)}>
          <Icon icon={SearchIcon} size="sm" color="secondary" />
          <input
            aria-label="Find a chat"
            placeholder="Find a chat"
            value={text}
            onChange={event => setText(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape') setText('');
            }}
            {...stylex.props(s.field)}
          />
          {text !== '' && <IconButton label="Clear" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="xsm" />} onClick={() => setText('')} />}
        </label>
        <div role="group" aria-label="Show" {...stylex.props(s.filters)}>
          {FILTERS.map(item => (
            <FilterChip key={item.id} id={item.id} label={item.label} count={countOf(item.id)} isOn={filter === item.id} onPick={() => setFilter(filter === item.id ? 'all' : item.id)} />
          ))}
        </div>

        <div ref={list} {...stylex.props(s.list)}>
          {groups.map(group => {
            const isOpen = isFiltered || !closed.includes(group.id);
            return (
              <section
                key={group.id}
                aria-label={group.name}
                onDragOver={event => {
                  if (!dragging) return;
                  event.preventDefault();
                  setOver(group.id);
                }}
                onDragLeave={event => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(null);
                }}
                onDrop={event => {
                  event.preventDefault();
                  if (dragging) {
                    edit(dragging, () => (group.id === 'pinned' ? {isPinned: true} : {isPinned: false, folder: group.isFolder ? group.id : null}));
                  }
                  setDragging(null);
                  setOver(null);
                }}
                {...stylex.props(s.group, over === group.id && s.groupOver)}>
                {renaming === group.id ? (
                  <div {...stylex.props(s.rename)} style={{paddingInlineStart: 34}}>
                    <RenameField
                      label="Folder name"
                      value={group.name}
                      onSave={name => {
                        setFolders(folders.map(folder => (folder.id === group.id ? {...folder, name} : folder)));
                        setRenaming(null);
                      }}
                      onCancel={() => setRenaming(null)}
                    />
                  </div>
                ) : (
                  <GroupHead
                    name={group.name}
                    isOpen={isOpen}
                    sessions={group.rows}
                    onToggle={() => setClosed(isOpen ? [...closed, group.id] : closed.filter(id => id !== group.id))}
                    onAdd={group.isFolder ? () => create(group.id) : undefined}
                    onRename={group.isFolder ? () => setRenaming(group.id) : undefined}
                  />
                )}
                {isOpen && (
                  <ul {...stylex.props(s.rows)}>
                    {group.rows.map(session => (
                      <Row
                        key={session.id}
                        session={session}
                        isOn={session.id === openId && !isPhone}
                        isRenaming={renaming === session.id}
                        isDragging={dragging === session.id}
                        menu={menuFor(session)}
                        onOpen={() => open(session.id)}
                        onRename={() => setRenaming(session.id)}
                        onSaveName={title => {
                          edit(session.id, () => ({title}));
                          setRenaming(null);
                        }}
                        onCancelName={() => setRenaming(null)}
                        onDrag={setDragging}
                      />
                    ))}
                    {group.rows.length === 0 && (
                      <li {...stylex.props(s.small)} style={{paddingInlineStart: 34, paddingBlock: 6}}>
                        Drag a chat here
                      </li>
                    )}
                  </ul>
                )}
              </section>
            );
          })}
          {visible.length === 0 && (
            <div style={{paddingTop: 48}}>
              <EmptyState
                isCompact
                title={query ? \`No chat called “\${text.trim()}”\` : filter === 'waiting' ? 'Nothing is waiting for you' : filter === 'running' ? 'Nothing is running' : 'You have read everything'}
                actions={
                  <Button
                    label="Show all chats"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setText('');
                      setFilter('all');
                    }}
                  />
                }
              />
            </div>
          )}
          {!isFiltered && (
            <Tap
              xstyle={s.newFolder}
              onClick={() => {
                const id = \`folder-\${nextId.current++}\`;
                setFolders([...folders, {id, name: 'New folder'}]);
                setRenaming(id);
              }}>
              <Icon icon={FolderPlusIcon} size="sm" color="inherit" />
              New folder
            </Tap>
          )}
        </div>
      </div>
      {archived && (
        <div role="status" {...stylex.props(s.undo)}>
          <span {...stylex.props(s.grow, s.truncate)}>Archived “{archived.session.title}”</span>
          <span {...stylex.props(s.fixed)}>
            <Button
              label="Undo"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSessions([...sessions.slice(0, archived.at), archived.session, ...sessions.slice(archived.at)]);
                setArchived(null);
              }}
            />
          </span>
          <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="xsm" />} onClick={() => setArchived(null)} />
        </div>
      )}
    </nav>
  );

  const rail = (
    <nav aria-label="Chats" {...stylex.props(s.rail)}>
      <CadenceMark />
      <div {...stylex.props(s.railRule)} />
      <IconButton label="Unfold sidebar" tooltip="Unfold sidebar" variant="ghost" icon={<Icon icon={PanelLeftOpenIcon} size="sm" />} onClick={() => setRail(false)} />
      <IconButton label="New chat" tooltip="New chat" variant="ghost" icon={<Icon icon={SquarePenIcon} size="sm" />} onClick={() => create(null)} />
      <div {...stylex.props(s.railRule)} />
      {railRows.map(session => (
        <Tooltip key={session.id} content={session.status === 'waiting' && session.ask ? \`\${session.title}: \${session.ask.short}\` : session.title} placement="end">
          <Tap aria-label={session.title} aria-current={session.id === openId || undefined} xstyle={[s.railTap, session.id === openId && s.railOn]} onClick={() => open(session.id)}>
            {session.title
              .split(' ')
              .slice(0, 2)
              .map(word => word[0].toUpperCase())
              .join('')}
            {(session.status !== 'idle' || session.unread > 0) && (
              <span {...stylex.props(s.railGlyph)}>
                <Glyph status={session.status} isUnread={session.unread > 0} />
              </span>
            )}
          </Tap>
        </Tooltip>
      ))}
    </nav>
  );

  const chat = (
    <main aria-label={current.title} {...stylex.props(s.sheet, isPhone && s.sheetPhone)}>
      <header {...stylex.props(s.head)}>
        {isPhone && <IconButton label="Back to chats" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setReading(false)} />}
        <div {...stylex.props(s.grow)}>
          {isPhone && renaming === current.id ? (
            <RenameField
              label="Chat name"
              value={current.title}
              onSave={title => {
                edit(current.id, () => ({title}));
                setRenaming(null);
              }}
              onCancel={() => setRenaming(null)}
            />
          ) : (
            <Heading level={4} accessibilityLevel={2} maxLines={1}>
              {current.title}
            </Heading>
          )}
          <span {...stylex.props(s.small, s.state)} role="status">
            {current.status !== 'idle' && (
              <span {...stylex.props(s.stateGlyph)} aria-hidden="true">
                <Glyph status={current.status} isUnread={false} />
              </span>
            )}
            {current.status === 'idle' ? (folderName ?? (current.turns.length === 0 ? 'Not started' : 'No folder')) : STATUS_TEXT[current.status]}
          </span>
        </div>
        <MoreMenu label="Chat actions" alignment="end" items={menuFor(current)} />
      </header>

      <div ref={log} role="log" aria-label="Conversation" tabIndex={0} {...stylex.props(s.log)}>
        {current.turns.length === 0 ? (
          <div {...stylex.props(s.blank)}>
            <div>
              <Heading level={2}>What should this chat do?</Heading>
              <span {...stylex.props(s.small)}>{folderName ? \`It goes in \${folderName}.\` : 'You can move it to a folder later.'}</span>
            </div>
          </div>
        ) : (
          <div {...stylex.props(s.column, s.turns)}>
            {current.turns.map((item, i) => (
              <div key={i} {...stylex.props(item.who === 'you' ? s.you : s.ai)}>
                {item.text}
              </div>
            ))}
            {current.status === 'waiting' && current.ask && (
              <div role="group" aria-label="Needs your answer" {...stylex.props(s.ask)}>
                <div {...stylex.props(s.askText)}>{current.ask.text}</div>
                {current.ask.detail && <pre {...stylex.props(s.askDetail)}>{current.ask.detail}</pre>}
                <div {...stylex.props(s.askTools)}>
                  <Button label={current.ask.yes} variant="primary" onClick={() => answer(true)} />
                  <Button label={current.ask.no} variant="secondary" onClick={() => answer(false)} />
                </div>
              </div>
            )}
            {current.status === 'running' && (
              <div {...stylex.props(s.live)}>
                <Glyph status="running" isUnread={false} />
                {current.step}
              </div>
            )}
            {current.status === 'failed' && (
              <span>
                <Button
                  label="Try again"
                  variant="secondary"
                  onClick={() => {
                    const {id} = current;
                    edit(id, () => ({status: 'running', step: 'Starting from the third test', time: 'now'}));
                    later(() => finish(id, 'The new key works. All nine tests pass, and tax adds up to the cent when an order ships in two boxes.'), 2800);
                  }}
                />
              </span>
            )}
            {answered === current.id && nextWaiting && (
              <Tap xstyle={s.next} onClick={() => open(nextWaiting.id)}>
                <Glyph status="waiting" isUnread={false} />
                <span {...stylex.props(s.truncate)}>Next: {nextWaiting.title}</span>
                <Icon icon={ArrowRightIcon} size="sm" color="secondary" />
              </Tap>
            )}
          </div>
        )}
      </div>

      <div {...stylex.props(s.dock)}>
        <div {...stylex.props(s.column)}>
          <form
            {...stylex.props(s.composer)}
            onSubmit={event => {
              event.preventDefault();
              send();
            }}>
            <input ref={composer} aria-label="Message" placeholder={current.status === 'waiting' ? 'Or answer in your own words' : 'Message Cadence'} value={draft} onChange={event => setDraft(event.target.value)} {...stylex.props(s.message)} />
            {current.status === 'running' && draft === '' ? (
              <Tap aria-label="Stop" xstyle={s.send} onClick={() => edit(current.id, session => ({status: 'idle', step: undefined, turns: [...session.turns, ai('Stopped. Everything finished so far is saved.')]}))}>
                <Icon icon={SquareIcon} size="xsm" color="inherit" fill="currentColor" />
              </Tap>
            ) : (
              <button type="submit" aria-label="Send" disabled={draft.trim() === ''} {...stylex.props(s.tap, s.send)}>
                <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
              </button>
            )}
          </form>
        </div>
      </div>
    </main>
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      {isPhone ? (
        isReading ? (
          chat
        ) : (
          sidebar
        )
      ) : (
        <>
          {isRail ? rail : sidebar}
          {chat}
        </>
      )}
    </div>
  );
}
`;export{e as default};