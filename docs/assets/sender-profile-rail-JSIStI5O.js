var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sender Profile Rail: "Kin" shows who you are writing with, beside the mail.
 *
 * Frame: 56px header | one thread in a 700px reading column (LayoutContent) |
 * the person (LayoutPanel end, 368px) with private notes pinned at its foot.
 *
 * Interaction contract:
 * - Clicking a name in the thread puts that person in the rail. Hovering one
 *   shows a short card.
 * - Sending a reply is one event with four effects: the message joins the
 *   thread, the timeline, this month's bar and the "waiting" line all change.
 * - A saved file shows as saved in the letter and in the Files tab.
 * - Notes and mute belong to one person and stay when you switch.
 *
 * Responsive contract:
 * - >=1080px: reading column plus rail.
 * - <1080px: the rail is an end Drawer behind the sender's name and the
 *   header button; it is full width on phones.
 * - <640px: actions share the row equally and files stack.
 *
 * Container policy: hairlines and rows. Files and the reply box are the only
 * outlined surfaces.
 * Fixture policy: the time is fixed at Thu, Jul 2 2026, 5:14 PM.
 */

import {useState, type CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArchiveIcon,
  BellIcon,
  BellOffIcon,
  BookmarkCheckIcon,
  BookmarkIcon,
  CalendarIcon,
  ClockIcon,
  CornerUpLeftIcon,
  CornerUpRightIcon,
  LockIcon,
  MailIcon,
  PanelRightIcon,
  PaperclipIcon,
  PencilLineIcon,
  PhoneIcon,
  ReplyAllIcon,
  StarIcon,
  Trash2Icon,
  UserPlusIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type EventKind = 'mail' | 'sent' | 'file' | 'meeting' | 'call' | 'intro';
type FileKind = 'plan' | 'sheet' | 'pdf' | 'photo';

interface TimelineEvent {
  id: string;
  kind: EventKind;
  title: string;
  detail?: string;
  when: string;
}
interface SharedFile {
  id: string;
  name: string;
  kind: FileKind;
  size: string;
  when: string;
}
interface ThreadRef {
  id: string;
  subject: string;
  count: number;
  when: string;
  isOpen?: boolean;
}
interface Note {
  id: string;
  text: string;
  when: string;
}
interface Person {
  id: string;
  name: string;
  address: string;
  role: string;
  company: string;
  isOutside: boolean;
  hue: string;
  place: string;
  localTime: string;
  hours: string;
  since: string;
  theirReply: string;
  yourReply: string;
  /** Messages per month, August to July: from them, from you. */
  theirs: number[];
  yours: number[];
  timeline: TimelineEvent[];
  files: SharedFile[];
  threads: ThreadRef[];
  notes: Note[];
}

const MONTHS = ['August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May', 'June', 'July'];

const PEOPLE: Person[] = [
  {
    id: 'beatriz',
    name: 'Beatriz Sousa',
    address: 'beatriz@sousa-atelier.example',
    role: 'Architect',
    company: 'Sousa Atelier',
    isOutside: true,
    hue: 'var(--kin-face-a)',
    place: 'Lisbon',
    localTime: '10:14 PM',
    hours: 'mostly writes before 1 PM',
    since: 'September 2025',
    theirReply: '3 hours',
    yourReply: '1 day',
    theirs: [0, 2, 5, 3, 1, 4, 7, 6, 9, 8, 12, 2],
    yours: [0, 3, 4, 2, 1, 3, 5, 6, 7, 5, 8, 0],
    timeline: [
      {id: 'e1', kind: 'file', title: 'Sent kitchen plan, version 3', detail: 'Moves the oven to the north wall', when: 'Today'},
      {id: 'e2', kind: 'call', title: 'Call, 24 minutes', detail: 'The hood and the neighbor’s window', when: 'Jun 29'},
      {id: 'e3', kind: 'sent', title: 'You approved the shopfront', when: 'Jun 18'},
      {id: 'e4', kind: 'meeting', title: 'Site visit on Calle Mayor', detail: 'With Tomas and Felix', when: 'Jun 9'},
      {id: 'e5', kind: 'file', title: 'Sent the permit drawings', when: 'Apr 14'},
      {id: 'e6', kind: 'intro', title: 'Introduced by Felix', when: 'Sep 12, 2025'},
    ],
    files: [
      {id: 'f1', name: 'kitchen-v3.pdf', kind: 'plan', size: '2.1 MB', when: 'Today'},
      {id: 'f2', name: 'joinery-costs.xlsx', kind: 'sheet', size: '48 KB', when: 'Today'},
      {id: 'f3', name: 'shopfront-final.pdf', kind: 'plan', size: '3.4 MB', when: 'Jun 17'},
      {id: 'f4', name: 'site-visit-wall.jpg', kind: 'photo', size: '1.8 MB', when: 'Jun 9'},
      {id: 'f5', name: 'permit-drawings.pdf', kind: 'pdf', size: '6.2 MB', when: 'Apr 14'},
    ],
    threads: [
      {id: 't1', subject: 'Kitchen plan, version 3', count: 4, when: 'Today', isOpen: true},
      {id: 't2', subject: 'Extraction hood options', count: 9, when: 'Jun 26'},
      {id: 't3', subject: 'Shopfront: green or cream?', count: 14, when: 'Jun 18'},
      {id: 't4', subject: 'Permit questions from the city', count: 6, when: 'Apr 20'},
    ],
    notes: [
      {id: 'n1', text: 'Out of office July 20 to August 3. Get the final plan before then.', when: 'Jun 29'},
      {id: 'n2', text: 'Prefers a call when a decision has more than two options.', when: 'Apr 2'},
    ],
  },
  {
    id: 'tomas',
    name: 'Tomas Rey',
    address: 'tomas@reybuild.example',
    role: 'Site manager',
    company: 'Rey Build',
    isOutside: true,
    hue: 'var(--kin-face-b)',
    place: 'Madrid',
    localTime: '11:14 PM',
    hours: 'mostly writes before 8 AM',
    since: 'February 2026',
    theirReply: '1 day',
    yourReply: '5 hours',
    theirs: [0, 0, 0, 0, 0, 0, 2, 3, 2, 4, 5, 1],
    yours: [0, 0, 0, 0, 0, 0, 3, 4, 3, 5, 6, 1],
    timeline: [
      {id: 'e1', kind: 'mail', title: 'Asked where the gas line enters', when: 'Jul 1'},
      {id: 'e2', kind: 'meeting', title: 'Site visit on Calle Mayor', detail: 'With Beatriz and Felix', when: 'Jun 9'},
      {id: 'e3', kind: 'sent', title: 'You signed the quote', detail: '€84,200, first third paid', when: 'May 22'},
      {id: 'e4', kind: 'intro', title: 'Introduced by Beatriz', when: 'Feb 3'},
    ],
    files: [
      {id: 'g1', name: 'rey-quote-signed.pdf', kind: 'pdf', size: '310 KB', when: 'May 22'},
      {id: 'g2', name: 'old-gas-meter.jpg', kind: 'photo', size: '2.2 MB', when: 'Jul 1'},
    ],
    threads: [
      {id: 't1', subject: 'Kitchen plan, version 3', count: 4, when: 'Today', isOpen: true},
      {id: 't2', subject: 'Start date and skip permit', count: 7, when: 'Jun 23'},
      {id: 't3', subject: 'Quote for Calle Mayor', count: 11, when: 'May 22'},
    ],
    notes: [{id: 'n1', text: 'Second payment is due when the floor is in, not on a date.', when: 'May 22'}],
  },
  {
    id: 'felix',
    name: 'Felix Grant',
    address: 'felix@crumbandco.example',
    role: 'Co-owner',
    company: 'Crumb & Co.',
    isOutside: false,
    hue: 'var(--kin-face-c)',
    place: 'New York',
    localTime: '5:14 PM',
    hours: 'writes at all hours',
    since: 'January 2021',
    theirReply: '20 minutes',
    yourReply: '40 minutes',
    theirs: [22, 26, 24, 30, 18, 25, 28, 31, 27, 33, 36, 4],
    yours: [25, 24, 27, 28, 20, 26, 25, 34, 30, 30, 38, 5],
    timeline: [
      {id: 'e1', kind: 'mail', title: 'Asked to keep the oven where it is', when: 'Jun 30'},
      {id: 'e2', kind: 'meeting', title: 'Weekly numbers', when: 'Jun 29'},
      {id: 'e3', kind: 'file', title: 'Sent the opening budget', when: 'Jun 24'},
    ],
    files: [{id: 'h1', name: 'opening-budget.xlsx', kind: 'sheet', size: '72 KB', when: 'Jun 24'}],
    threads: [
      {id: 't1', subject: 'Kitchen plan, version 3', count: 4, when: 'Today', isOpen: true},
      {id: 't2', subject: 'Opening budget, second pass', count: 16, when: 'Jun 24'},
      {id: 't3', subject: 'Names for the rye loaf', count: 23, when: 'Jun 12'},
    ],
    notes: [],
  },
];
const personOf = (id: string) => PEOPLE.find(person => person.id === id) ?? PEOPLE[0];
const firstName = (person: Person) => person.name.split(' ')[0];

interface Message {
  id: string;
  from: string;
  to: string;
  when: string;
  body: string[];
  files?: string[];
}
const EARLIER: Message[] = [
  {
    id: 'm1',
    from: 'felix',
    to: 'Beatriz, you',
    when: 'Jun 30',
    body: ['Can we keep the oven where it is? Moving it means moving the hood, and the hood was the expensive part last time.'],
  },
  {
    id: 'm2',
    from: 'tomas',
    to: 'Beatriz, Felix, you',
    when: 'Jul 1',
    body: ['The gas line comes in on the north wall, behind the old meter. If the oven goes there we save about two days of work. The old meter can come out.'],
  },
];
const LATEST: Message = {
  id: 'm3',
  from: 'beatriz',
  to: 'you, Felix, Tomas',
  when: 'Today, 11:40 AM',
  body: [
    'Hi Noor,',
    'Version 3 is attached. I moved the oven to the north wall, next to the gas line Tomas found. That gives you 1.4 meters between the oven and the prep table, so two people can pass with trays.',
    'It also means one hood instead of two. Felix, that takes about €6,000 off the joinery and metalwork; the new numbers are in the spreadsheet.',
    'If you are happy with it, I can send the plan to the city on Monday. I need a yes from you by Friday to make that date.',
    'Beatriz',
  ],
  files: ['f1', 'f2'],
};

// ============= STYLES =============

const TOKENS = {
  '--color-accent': 'light-dark(#25683F, #93D6A8)',
  '--color-text-accent': 'light-dark(#25683F, #93D6A8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C2415)',
  '--color-accent-muted': 'light-dark(rgba(37, 104, 63, 0.09), rgba(147, 214, 168, 0.14))',
  '--kin-face-a': 'light-dark(#A1431F, #F5AE8D)',
  '--kin-face-b': 'light-dark(#2C5F9E, #9DC1F2)',
  '--kin-face-c': 'light-dark(#75489E, #CBA9EE)',
  '--kin-face-me': 'light-dark(#25683F, #93D6A8)',
  '--kin-rail': 'light-dark(#F8FAF7, #1A1B1A)',
  '--kin-yours': 'light-dark(#B9C6BB, #59665C)',
  '--kin-note': 'light-dark(#FFF6D6, #38321C)',
  '--kin-note-line': 'light-dark(#EBDDA3, #5B5130)',
  '--kin-warn': 'light-dark(#8A5200, #F5B957)',
  '--kin-star': 'light-dark(#C98500, #F2C00B)',
  '--kin-pdf': 'light-dark(#B23A2C, #FF9385)',
  '--kin-sheet': 'light-dark(#2B7550, #74CBA0)',
  '--kin-photo': 'light-dark(#2C5F9E, #9DC1F2)',
  '--kin-plan-paper': 'light-dark(#F4F1E8, #26292B)',
  '--kin-plan-wall': 'light-dark(#2A2D2B, #E3E5E0)',
  '--kin-plan-line': 'light-dark(#8D938C, #7F8783)',
  '--kin-plan-new': 'light-dark(#C4532E, #FF9A72)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const QUIET = 'var(--color-text-secondary)';
const HAIR = 'var(--color-border)';

const settle = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(8px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  root: {height: '100dvh', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-primary)', backgroundColor: 'var(--color-background-surface)'},
  grow: {flexGrow: 1},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  strong: {fontWeight: 600},
  quiet: {color: QUIET, fontSize: 13, lineHeight: '18px'},
  header: {display: 'flex', alignItems: 'center', gap: 4, height: 56, paddingInline: {default: 18, [PHONE]: 12}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em', marginInlineEnd: 'auto'},
  starOn: {color: 'var(--kin-star)', fill: 'currentColor'},

  face: (hue: string, size: number) => ({
    display: 'inline-grid',
    placeItems: 'center',
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: 'var(--radius-full)',
    fontSize: size * 0.38,
    lineHeight: 1,
    fontWeight: 650,
    color: hue,
    backgroundColor: \`color-mix(in srgb, \${hue} 17%, var(--color-background-surface))\`,
  }),

  // ---- thread ----
  read: {maxWidth: 700, marginInline: 'auto', boxSizing: 'border-box', paddingInline: {default: 28, [PHONE]: 16}, paddingTop: {default: 24, [PHONE]: 20}, paddingBottom: 64},
  subject: {fontSize: {default: 28, [PHONE]: 23}, lineHeight: {default: '36px', [PHONE]: '30px'}, letterSpacing: '-0.02em', textWrap: 'balance'},
  people: {display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14, marginBottom: 20},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingInlineStart: 4,
    paddingInlineEnd: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: HAIR,
    borderRadius: 'var(--radius-full)',
    font: 'inherit',
    fontSize: 13,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  chipOn: {borderColor: 'var(--color-accent)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  message: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: HAIR},
  messageNew: {animationName: {default: settle, [CALM]: 'none'}, animationDuration: '220ms'},
  folded: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    height: 52,
    paddingInline: 0,
    borderWidth: 0,
    font: 'inherit',
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  foldedName: {fontWeight: 600, flexShrink: 0},
  foldedText: {minWidth: 0, flexGrow: 1, color: {default: QUIET, ':is(button:hover > *)': 'var(--color-text-primary)'}},
  when: {marginInlineStart: 'auto', flexShrink: 0, color: QUIET, fontSize: 13, whiteSpace: 'nowrap'},
  messageHead: {display: 'flex', alignItems: 'center', gap: 12, paddingTop: 18},
  nameButton: {
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    font: 'inherit',
    fontSize: 15,
    fontWeight: 600,
    color: 'inherit',
    textAlign: 'start',
    textDecoration: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: 3,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  body: {paddingTop: 14, paddingBottom: 22, fontSize: 16, lineHeight: '26px'},
  para: {margin: 0, marginBottom: {default: 14, ':last-child': 0}, textWrap: 'pretty', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},

  files: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.55fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 12, paddingBottom: 22},
  fileCard: {display: 'flex', flexDirection: 'column', borderWidth: 1, borderStyle: 'solid', borderColor: HAIR, borderRadius: 14, overflow: 'hidden'},
  filePreview: {flexGrow: 1, display: 'grid', height: 150, backgroundColor: 'var(--kin-plan-paper)', overflow: 'hidden'},
  fileFoot: {display: 'flex', alignItems: 'center', gap: 10, paddingBlock: 9, paddingInlineStart: 12, paddingInlineEnd: 6, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: HAIR},
  fileText: {minWidth: 0, flexGrow: 1},
  sheet: {width: '100%', height: '100%', fontSize: 12, lineHeight: '16px', padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6},
  sheetRow: {display: 'flex', justifyContent: 'space-between', gap: 8, fontVariantNumeric: 'tabular-nums'},
  sheetTotal: {paddingTop: 7, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--kin-plan-line)', fontWeight: 650, fontSize: 13},

  // ---- reply ----
  replies: {display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: HAIR},
  reply: {
    marginTop: 20,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    borderRadius: 16,
    overflow: 'hidden',
    boxShadow: 'var(--shadow-low)',
    animationName: {default: settle, [CALM]: 'none'},
    animationDuration: '180ms',
  },
  replyTo: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, paddingInlineStart: 16, paddingInlineEnd: 6, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: HAIR},
  replyText: {
    display: 'block',
    width: '100%',
    minHeight: 112,
    boxSizing: 'border-box',
    paddingInline: 16,
    paddingBlock: 14,
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    font: 'inherit',
    fontSize: 16,
    lineHeight: '25px',
    color: 'inherit',
    backgroundColor: 'transparent',
    '::placeholder': {color: QUIET},
  },
  replyFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingInline: 10, paddingBottom: 10},
  starter: {
    height: 28,
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    font: 'inherit',
    fontSize: 13,
    color: QUIET,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },

  // ---- rail ----
  rail: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--kin-rail)'},
  railScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  who: {display: 'flex', gap: 14, paddingInline: 20, paddingTop: 20},
  whoText: {minWidth: 0, flexGrow: 1},
  whoName: {fontSize: 18, lineHeight: '24px', letterSpacing: '-0.015em'},
  address: {fontSize: 13, lineHeight: '18px', color: QUIET, overflowWrap: 'anywhere'},
  outside: {
    display: 'inline-block',
    marginTop: 6,
    paddingInline: 7,
    borderRadius: 6,
    fontSize: 12,
    lineHeight: '19px',
    color: 'var(--kin-warn)',
    backgroundColor: 'color-mix(in srgb, var(--kin-warn) 12%, transparent)',
  },
  railActions: {display: 'flex', gap: 8, paddingInline: 20, paddingTop: 16},
  facts: {display: 'grid', gap: 9, margin: 0, paddingInline: 20, paddingTop: 18},
  fact: {display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, lineHeight: '19px'},
  factIcon: {display: 'flex', paddingTop: 1, color: QUIET},
  factWarn: {color: 'var(--kin-warn)', fontWeight: 600},

  rhythm: {paddingInline: 20, paddingTop: 22, paddingBottom: 14},
  rhythmHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8},
  title: {fontSize: 13, lineHeight: '18px', fontWeight: 600},
  readout: {fontSize: 12, color: QUIET, fontVariantNumeric: 'tabular-nums'},
  bars: {display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))'},
  barHit: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    paddingInline: 2.5,
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 5,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'default',
    outline: FOCUS,
    outlineOffset: -2,
  },
  barUp: {display: 'flex', alignItems: 'flex-end', height: 44, flexShrink: 0},
  barDown: {display: 'flex', alignItems: 'flex-start', minHeight: 24, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border-emphasized)'},
  bar: (height: number, color: string) => ({display: 'block', width: '100%', height, borderRadius: 2.5, backgroundColor: color, transitionProperty: 'height', transitionDuration: {default: '240ms', [CALM]: '0ms'}}),
  legendDot: (color: string) => ({width: 8, height: 8, marginTop: 5, flexShrink: 0, borderRadius: 2, backgroundColor: color}),
  pace: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12, marginTop: 12},
  paceLine: {display: 'flex', gap: 8},
  paceValue: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 600},

  tabs: {position: 'sticky', top: 0, zIndex: 1, paddingInline: 12, backgroundColor: 'var(--kin-rail)'},
  list: {margin: 0, listStyle: 'none', paddingInline: 20, paddingTop: 14, paddingBottom: 20},
  event: {position: 'relative', display: 'grid', gridTemplateColumns: '26px minmax(0, 1fr) auto', columnGap: 10, paddingBottom: 16},
  eventLine: {position: 'absolute', insetInlineStart: 12.5, top: 28, bottom: 2, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  eventNode: {
    display: 'grid',
    placeItems: 'center',
    width: 26,
    height: 26,
    marginTop: -3,
    borderRadius: 'var(--radius-full)',
    color: QUIET,
    backgroundColor: 'var(--color-overlay-hover)',
  },
  eventNodeSent: {color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)'},
  eventTitle: {fontWeight: 500},
  row: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 50, marginInline: -8, paddingInline: 8, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowText: {minWidth: 0, flexGrow: 1},
  here: {fontSize: 12, color: 'var(--color-text-accent)', fontWeight: 600, whiteSpace: 'nowrap'},

  // ---- notes ----
  notes: {flexShrink: 0, maxHeight: '42%', overflowY: 'auto', paddingInline: 20, paddingTop: 14, paddingBottom: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: HAIR},
  notesHead: {display: 'flex', alignItems: 'center', gap: 6, minHeight: 28, marginBottom: 8},
  lock: {display: 'flex', color: QUIET},
  noteList: {display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyle: 'none'},
  note: {
    position: 'relative',
    paddingBlock: 9,
    paddingInlineStart: 12,
    paddingInlineEnd: 34,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--kin-note-line)',
    borderRadius: 10,
    fontSize: 13,
    lineHeight: '19px',
    backgroundColor: 'var(--kin-note)',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  noteDelete: {position: 'absolute', insetInlineEnd: 3, top: 4, opacity: {default: 0, ':is(li:hover > *)': 1, ':is(li:focus-within > *)': 1, '@media (hover: none)': 1}},
  noteForm: {display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10},
  noteButtons: {display: 'flex', justifyContent: 'flex-end', gap: 6},
  card: {width: 260, display: 'flex', gap: 12, padding: 4},
});

// ============= GLYPHS AND DRAWINGS =============

/** Two people leaning in, sharing one line. */
function KinMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round">
        <circle cx="10" cy="10" r="2.6" />
        <circle cx="18.5" cy="11.5" r="2.1" />
        <path d="M5 21c0-3 2.2-5 5-5s4.4 1.6 4.9 3.2M14.9 19.2c.6-1.2 1.9-2.2 3.6-2.2 2.2 0 4 1.5 4 4" />
      </g>
    </svg>
  );
}

function Face({person, size}: {person: Person | null; size: number}) {
  const name = person?.name ?? 'Noor Haddad';
  return (
    <span aria-hidden="true" {...stylex.props(s.face(person?.hue ?? 'var(--kin-face-me)', size))}>
      {name.split(' ').map(part => part[0]).join('')}
    </span>
  );
}

/** Kitchen plan, version 3. What moved is drawn in the change color. */
function FloorPlan() {
  const wall = 'var(--kin-plan-wall)';
  const line = 'var(--kin-plan-line)';
  const fresh = 'var(--kin-plan-new)';
  return (
    <svg viewBox="40 14 320 148" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Floor plan with the oven on the north wall and 1.4 meters to the prep table">
      <g fill="none" stroke={wall} strokeWidth="5" strokeLinejoin="miter">
        <path d="M60 24H340V152H236M196 152H60V24" />
        <path d="M252 24V70M252 108V152" strokeWidth="3.5" />
      </g>
      <path d="M196 152a40 40 0 0 1 40-40v40" fill="none" stroke={line} strokeWidth="1.2" />
      <path d="M252 70a38 38 0 0 1 38 38h-38" fill="none" stroke={line} strokeWidth="1.2" />
      <g fill={fresh} fillOpacity="0.16" stroke={fresh} strokeWidth="1.8">
        <rect x="112" y="29" width="76" height="28" rx="2" />
        <path d="M128 29v28M172 29v28" strokeWidth="1" />
      </g>
      <rect x="112" y="124" width="66" height="23" rx="2" fill="none" stroke={line} strokeWidth="1.4" strokeDasharray="4 3" />
      <path d="M100 135C84 118 84 66 104 46" fill="none" stroke={fresh} strokeWidth="1.6" strokeDasharray="4 3" />
      <path d="M97.5 50.5l7-5-1 8.5" fill="none" stroke={fresh} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="none" stroke={line} strokeWidth="1.4">
        <rect x="116" y="88" width="84" height="22" rx="2" />
        <rect x="64" y="66" width="16" height="50" rx="2" />
        <rect x="216" y="30" width="32" height="24" rx="2" />
        <circle cx="232" cy="42" r="6" />
        <rect x="300" y="36" width="34" height="78" rx="2" />
        <path d="M300 62h34M300 88h34" />
      </g>
      <g stroke={fresh} strokeWidth="1.2">
        <path d="M208 58v29M204 58h8M204 87h8" />
      </g>
      <g fontFamily="var(--font-family-body)" fontSize="10" fill={wall}>
        <text x="158" y="103" textAnchor="middle">Prep</text>
        <text x="150" y="47" textAnchor="middle" fontWeight="700" fill={fresh}>Oven</text>
        <text x="214" y="76" fontWeight="700" fill={fresh}>1.4 m</text>
        <text x="276" y="132" textAnchor="middle">Store</text>
      </g>
    </svg>
  );
}

function CostSheet() {
  return (
    <div {...stylex.props(s.sheet)}>
      {[
        ['Joinery', '€18,400'],
        ['Metalwork', '€9,250'],
        ['Hood, one', '€7,100'],
      ].map(([name, value]) => (
        <div key={name} {...stylex.props(s.sheetRow)}>
          <span>{name}</span>
          <span>{value}</span>
        </div>
      ))}
      <div {...stylex.props(s.sheetRow, s.sheetTotal)}>
        <span>Total</span>
        <span>€34,750</span>
      </div>
    </div>
  );
}

const FILE_COLOR: Record<FileKind, string> = {plan: 'var(--kin-pdf)', pdf: 'var(--kin-pdf)', sheet: 'var(--kin-sheet)', photo: 'var(--kin-photo)'};

function FileGlyph({kind}: {kind: FileKind}) {
  const color = FILE_COLOR[kind];
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M2 4a3 3 0 0 1 3-3h11l8 8v17a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill={color} opacity="0.18" />
      <path d="M16 1l8 8h-6a2 2 0 0 1-2-2z" fill={color} opacity="0.55" />
      <g fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'plan' && <path d="M7 14h12v10H7zM13 14v4M13 22v2" />}
        {kind === 'pdf' && <path d="M7 14h12M7 18.5h12M7 23h7" />}
        {kind === 'sheet' && <path d="M7 13.5h12v10.5H7zM7 18.7h12M13 13.5v10.5" />}
        {kind === 'photo' && <path d="M6.5 23.5l4.5-6 3 3.5 2.2-2.5 3.3 5zM17.5 14h.01" />}
      </g>
    </svg>
  );
}

const EVENT_ICONS: Record<EventKind, typeof MailIcon> = {
  mail: MailIcon,
  sent: CornerUpLeftIcon,
  file: PaperclipIcon,
  meeting: CalendarIcon,
  call: PhoneIcon,
  intro: UserPlusIcon,
};

// ============= RAIL PARTS =============

/** Mail per month: theirs above the line, yours below it. */
function RhythmChart({person, sentNow}: {person: Person; sentNow: number}) {
  const [at, setAt] = useState<number | null>(null);
  const yours = person.yours.map((count, index) => (index === 11 ? count + sentNow : count));
  const peak = Math.max(...person.theirs, ...yours);
  const size = (count: number) => (count === 0 ? 0 : Math.max(3, (count / peak) * 40));
  const columns = MONTHS.map((month, index) => ({month, up: size(person.theirs[index]), down: size(yours[index])}));
  const total = [...person.theirs, ...yours].reduce((sum, count) => sum + count, 0);
  return (
    <section aria-label="Mail in the last 12 months" {...stylex.props(s.rhythm)}>
      <div {...stylex.props(s.rhythmHead)}>
        <Heading level={3} xstyle={s.title}>
          Since {person.since}
        </Heading>
        <span {...stylex.props(s.readout)}>
          {at === null ? \`\${total} in 12 months\` : \`\${MONTHS[at]}: \${person.theirs[at]} from \${firstName(person)}, \${yours[at]} from you\`}
        </span>
      </div>
      <div {...stylex.props(s.bars)} onPointerLeave={() => setAt(null)}>
        {columns.map(({month, up, down}, index) => (
          <button
            key={month}
            type="button"
            aria-label={\`\${month}: \${person.theirs[index]} from \${firstName(person)}, \${yours[index]} from you\`}
            onPointerEnter={() => setAt(index)}
            onFocus={() => setAt(index)}
            onBlur={() => setAt(null)}
            {...stylex.props(s.barHit)}>
            <span {...stylex.props(s.barUp)}>
              <span {...stylex.props(s.bar(up, 'var(--color-accent)'))} />
            </span>
            <span {...stylex.props(s.barDown)}>
              <span style={{width: '100%', paddingTop: 1}}>
                <span {...stylex.props(s.bar(down, 'var(--kin-yours)'))} />
              </span>
            </span>
          </button>
        ))}
      </div>
      <div {...stylex.props(s.pace)}>
        <PaceLine color="var(--color-accent)" text={\`\${firstName(person)} replies in\`} value={person.theirReply} />
        <PaceLine color="var(--kin-yours)" text="You reply in" value={person.yourReply} />
      </div>
    </section>
  );
}

function PaceLine({color, text, value}: {color: string; text: string; value: string}) {
  return (
    <div {...stylex.props(s.paceLine)}>
      <span aria-hidden="true" {...stylex.props(s.legendDot(color))} />
      <span>
        <span {...stylex.props(s.quiet)}>{text}</span>
        <span {...stylex.props(s.paceValue)}>{value}</span>
      </span>
    </div>
  );
}

function Notes({person, notes, onAdd, onRemove}: {person: Person; notes: Note[]; onAdd: (text: string) => void; onRemove: (id: string) => void}) {
  const [isWriting, setIsWriting] = useState(false);
  const [text, setText] = useState('');
  const save = () => {
    if (!text.trim()) return;
    onAdd(text.trim());
    setText('');
    setIsWriting(false);
  };
  return (
    <section aria-label={\`Private notes about \${person.name}\`} {...stylex.props(s.notes)}>
      <div {...stylex.props(s.notesHead)}>
        <Heading level={3} xstyle={s.title}>
          Notes
        </Heading>
        <span title="Only you can see these" {...stylex.props(s.lock)}>
          <Icon icon={LockIcon} size="xsm" color="inherit" label="Only you can see these" />
        </span>
        <span {...stylex.props(s.grow)} />
        {!isWriting && <Button label="Add note" size="sm" variant="ghost" style={{marginInlineEnd: -10}} onClick={() => setIsWriting(true)} />}
      </div>
      {isWriting && (
        <div {...stylex.props(s.noteForm)}>
          <TextArea
            label={\`Note about \${firstName(person)}\`}
            isLabelHidden
            hasAutoFocus
            rows={2}
            width="100%"
            placeholder={\`Something to remember about \${firstName(person)}\`}
            value={text}
            onChange={setText}
          />
          <div {...stylex.props(s.noteButtons)}>
            <Button label="Cancel" size="sm" variant="ghost" onClick={() => setIsWriting(false)} />
            <Button label="Save note" size="sm" variant="primary" isDisabled={!text.trim()} onClick={save} />
          </div>
        </div>
      )}
      <ul {...stylex.props(s.noteList)}>
        {notes.map(note => (
          <li key={note.id} {...stylex.props(s.note)}>
            {note.text} <span {...stylex.props(s.quiet)}>{note.when}</span>
            <span {...stylex.props(s.noteDelete)}>
              <IconButton label="Delete note" size="sm" variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => onRemove(note.id)} />
            </span>
          </li>
        ))}
      </ul>
      {notes.length === 0 && !isWriting && <div {...stylex.props(s.quiet)}>Nothing written about {firstName(person)} yet.</div>}
    </section>
  );
}

// ============= PAGE =============

type ReplyMode = 'reply' | 'all' | 'forward';
type RailTab = 'timeline' | 'files' | 'threads';

export default function SenderProfileRail() {
  const showToast = useToast();
  const isRailDocked = useMediaQuery('(min-width: 1080px)');

  const [personId, setPersonId] = useState('beatriz');
  const [isRailOpen, setIsRailOpen] = useState(false);
  const [tab, setTab] = useState<RailTab>('timeline');
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set(['f3']));
  const [muted, setMuted] = useState<ReadonlySet<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, Note[]>>(() => Object.fromEntries(PEOPLE.map(entry => [entry.id, entry.notes])));
  const [isStarred, setIsStarred] = useState(true);
  const [snoozed, setSnoozed] = useState<string | null>(null);
  const [isArchived, setIsArchived] = useState(false);
  const [mode, setMode] = useState<ReplyMode | null>(null);
  const [draft, setDraft] = useState('');
  const [sent, setSent] = useState<Array<Message & {people: string[]}>>([]);

  const person = personOf(personId);
  const flip = (set: ReadonlySet<string>, id: string) => {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    return next;
  };
  const show = (id: string) => {
    setPersonId(id);
    if (!isRailDocked) setIsRailOpen(true);
  };

  // A declaration, not an arrow: StyleX tries to evaluate arrows that feed a
  // stylex.props() condition and stops at the filter call.
  function sentTo(id: string) {
    return sent.filter(message => message.people.includes(id));
  }
  const recipients = mode === 'all' ? ['beatriz', 'felix', 'tomas'] : mode === 'reply' ? ['beatriz'] : ['felix'];
  const send = () => {
    if (!mode || !draft.trim()) return;
    const before = sent;
    const names = recipients.map(id => firstName(personOf(id))).join(', ');
    setSent([
      ...sent,
      {
        id: \`s\${sent.length + 1}\`,
        from: 'me',
        to: names,
        when: 'Just now',
        body: draft.trim().split(/\\n{2,}/),
        people: recipients,
      },
    ]);
    const text = draft;
    setDraft('');
    setMode(null);
    const dismiss = showToast({
      body: \`\${mode === 'forward' ? 'Forwarded' : 'Sent'} to \${names}\`,
      uniqueID: 'kin-send',
      autoHideDuration: 8000,
      endContent: (
        <Button
          label="Undo"
          size="sm"
          onClick={() => {
            setSent(before);
            setDraft(text);
            setMode(mode);
            dismiss();
          }}
        />
      ),
    });
  };
  const toggleSaved = (file: SharedFile) => setSaved(current => flip(current, file.id));
  const writeTo = () => {
    setIsRailOpen(false);
    setMode(personId === 'beatriz' ? 'reply' : 'all');
  };

  const saveButton = (file: SharedFile) => {
    const isSaved = saved.has(file.id);
    return (
      <IconButton
        label={isSaved ? \`Remove \${file.name} from saved files\` : \`Save \${file.name}\`}
        tooltip={isSaved ? 'Saved' : 'Save to files'}
        size="sm"
        variant="ghost"
        aria-pressed={isSaved}
        icon={<Icon icon={isSaved ? BookmarkCheckIcon : BookmarkIcon} size="sm" color={isSaved ? 'accent' : 'inherit'} />}
        onClick={() => toggleSaved(file)}
      />
    );
  };

  const peopleChip = (id: string) => {
    const entry = personOf(id);
    return (
      <HoverCard
        key={id}
        label={\`About \${entry.name}\`}
        content={
          <div {...stylex.props(s.card)}>
            <Face person={entry} size={40} />
            <div style={{minWidth: 0}}>
              <div {...stylex.props(s.strong)}>{entry.name}</div>
              <div {...stylex.props(s.quiet)}>
                {entry.role}, {entry.company}
              </div>
              <div {...stylex.props(s.quiet)} style={{marginTop: 6}}>
                {entry.localTime} in {entry.place}. Replies in {entry.theirReply}.
              </div>
            </div>
          </div>
        }>
        <button type="button" aria-pressed={isRailDocked && personId === id} onClick={() => show(id)} {...stylex.props(s.chip, isRailDocked && personId === id && s.chipOn)}>
          <Face person={entry} size={24} />
          {entry.name}
        </button>
      </HoverCard>
    );
  };

  const messageView = (message: Message, isNew = false) => {
    const from = message.from === 'me' ? null : personOf(message.from);
    const files = (message.files ?? []).map(id => PEOPLE[0].files.find(file => file.id === id)).filter(file => file !== undefined);
    return (
      <article key={message.id} {...stylex.props(s.message, isNew && s.messageNew)}>
        <div {...stylex.props(s.messageHead)}>
          <Face person={from} size={40} />
          <div style={{minWidth: 0, flexGrow: 1}}>
            {from ? (
              <button type="button" onClick={() => show(from.id)} {...stylex.props(s.nameButton)}>
                {from.name}
              </button>
            ) : (
              <span {...stylex.props(s.strong)} style={{fontSize: 15}}>
                You
              </span>
            )}
            {from && muted.has(from.id) && <span {...stylex.props(s.quiet)}>, muted</span>}
            <div {...stylex.props(s.quiet, s.clip)}>To {message.to}</div>
          </div>
          <span {...stylex.props(s.when)}>{message.when}</span>
        </div>
        <div {...stylex.props(s.body)}>
          {message.body.map((text, index) => (
            <p key={index} {...stylex.props(s.para)}>
              {text}
            </p>
          ))}
        </div>
        {files.length > 0 && (
          <div {...stylex.props(s.files)}>
            {files.map(file => (
              <div key={file.id} {...stylex.props(s.fileCard)}>
                <div {...stylex.props(s.filePreview)}>{file.kind === 'plan' ? <FloorPlan /> : <CostSheet />}</div>
                <div {...stylex.props(s.fileFoot)}>
                  <div {...stylex.props(s.fileText)}>
                    <div {...stylex.props(s.strong, s.clip)}>{file.name}</div>
                    <div {...stylex.props(s.quiet)}>{file.size}</div>
                  </div>
                  {saveButton(file)}
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    );
  };

  const isWaiting = personId === 'beatriz' && sentTo('beatriz').length === 0;
  const timeline: TimelineEvent[] = [
    ...sentTo(personId)
      .slice()
      .reverse()
      .map((message): TimelineEvent => ({id: message.id, kind: 'sent', title: 'You wrote back', detail: message.body[0], when: 'Just now'})),
    ...person.timeline,
  ];

  const rail = (
    <div {...stylex.props(s.rail)}>
      <div key={person.id} {...stylex.props(s.railScroll)}>
        <div {...stylex.props(s.who)}>
          <Face person={person} size={56} />
          <div {...stylex.props(s.whoText)}>
            <Heading level={2} xstyle={s.whoName}>
              {person.name}
            </Heading>
            <div>
              {person.role}, {person.company}
            </div>
            <div {...stylex.props(s.address)}>{person.address}</div>
            {person.isOutside && <span {...stylex.props(s.outside)}>Outside Crumb &amp; Co.</span>}
          </div>
          {!isRailDocked && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} />} onClick={() => setIsRailOpen(false)} />}
        </div>
        <div {...stylex.props(s.railActions)}>
          <Button label="Write" size="sm" icon={<Icon icon={PencilLineIcon} size="sm" />} onClick={writeTo} />
          <Button
            label={muted.has(person.id) ? 'Unmute' : 'Mute'}
            size="sm"
            aria-pressed={muted.has(person.id)}
            icon={<Icon icon={muted.has(person.id) ? BellOffIcon : BellIcon} size="sm" />}
            onClick={() => {
              setMuted(current => flip(current, person.id));
              showToast({body: muted.has(person.id) ? \`\${firstName(person)} can notify you again\` : \`No more alerts from \${firstName(person)}\`, uniqueID: 'kin-mute'});
            }}
          />
        </div>
        <div {...stylex.props(s.facts)}>
          <div {...stylex.props(s.fact, isWaiting && s.factWarn)}>
            <span {...stylex.props(s.factIcon)} style={isWaiting ? {color: 'inherit'} : undefined}>
              <Icon icon={CornerUpLeftIcon} size="sm" color="inherit" />
            </span>
            {isWaiting
              ? 'Needs your answer by Friday'
              : sentTo(person.id).length
                ? 'You wrote back just now'
                : 'No open questions'}
          </div>
          <div {...stylex.props(s.fact)}>
            <span {...stylex.props(s.factIcon)}>
              <Icon icon={ClockIcon} size="sm" color="inherit" />
            </span>
            <span>
              {person.localTime} in {person.place}, {person.hours}
            </span>
          </div>
        </div>

        <RhythmChart person={person} sentNow={sentTo(person.id).length} />

        <div {...stylex.props(s.tabs)}>
          <TabList aria-label={\`More about \${person.name}\`} value={tab} onChange={value => setTab(value as RailTab)} size="sm" hasDivider>
            <Tab value="timeline" label="Timeline" />
            <Tab value="files" label={\`Files \${person.files.length}\`} />
            <Tab value="threads" label={\`Threads \${person.threads.length}\`} />
          </TabList>
        </div>

        {tab === 'timeline' && (
          <ol {...stylex.props(s.list)}>
            {timeline.map((event, index) => (
              <li key={event.id} {...stylex.props(s.event)}>
                {index < timeline.length - 1 && <span aria-hidden="true" {...stylex.props(s.eventLine)} />}
                <span {...stylex.props(s.eventNode, event.kind === 'sent' && s.eventNodeSent)}>
                  <Icon icon={EVENT_ICONS[event.kind]} size="xsm" color="inherit" />
                </span>
                <div style={{minWidth: 0}}>
                  <div {...stylex.props(s.eventTitle)}>{event.title}</div>
                  {event.detail && <div {...stylex.props(s.quiet, s.clip)}>{event.detail}</div>}
                </div>
                <span {...stylex.props(s.quiet)}>{event.when}</span>
              </li>
            ))}
          </ol>
        )}
        {tab === 'files' && (
          <ul {...stylex.props(s.list)}>
            {person.files.map(file => (
              <li key={file.id} {...stylex.props(s.row)}>
                <FileGlyph kind={file.kind} />
                <div {...stylex.props(s.rowText)}>
                  <div {...stylex.props(s.clip)}>{file.name}</div>
                  <div {...stylex.props(s.quiet)}>
                    {file.when}, {file.size}
                  </div>
                </div>
                {saveButton(file)}
              </li>
            ))}
          </ul>
        )}
        {tab === 'threads' && (
          <ul {...stylex.props(s.list)}>
            {person.threads.map(thread => (
              <li key={thread.id} {...stylex.props(s.row)}>
                <div {...stylex.props(s.rowText)}>
                  <div {...stylex.props(s.clip, thread.isOpen && s.strong)}>{thread.subject}</div>
                  <div {...stylex.props(s.quiet)}>{thread.isOpen ? thread.count + sent.length : thread.count} messages</div>
                </div>
                {thread.isOpen ? <span {...stylex.props(s.here)}>Open now</span> : <span {...stylex.props(s.quiet)}>{thread.when}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Notes
        key={\`notes-\${person.id}\`}
        person={person}
        notes={notes[person.id]}
        onAdd={text =>
          setNotes(current => ({...current, [person.id]: [{id: \`new-\${current[person.id].length}-\${text.length}\`, text, when: 'Just now'}, ...current[person.id]]}))
        }
        onRemove={id => setNotes(current => ({...current, [person.id]: current[person.id].filter(note => note.id !== id)}))}
      />
    </div>
  );

  const replyTitle = mode === 'forward' ? 'Forward to' : 'To';

  return (
    <div {...stylex.props(s.root)} style={TOKENS}>
      <Layout
        height="fill"
        padding={0}
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <KinMark />
                Kin
              </div>
              {!isArchived && (
                <>
                  {snoozed && (
                    <span {...stylex.props(s.quiet)} style={{marginInlineEnd: 6}}>
                      Back {snoozed}
                    </span>
                  )}
                  <IconButton
                    label={isStarred ? 'Remove star' : 'Star'}
                    tooltip={isStarred ? 'Remove star' : 'Star'}
                    variant="ghost"
                    aria-pressed={isStarred}
                    icon={<Icon icon={StarIcon} color="inherit" xstyle={isStarred ? s.starOn : undefined} />}
                    onClick={() => setIsStarred(!isStarred)}
                  />
                  <DropdownMenu
                    button={{label: 'Snooze', variant: 'ghost', isIconOnly: true, icon: <Icon icon={ClockIcon} />, tooltip: 'Snooze'}}
                    hasChevron={false}
                    alignment="end"
                    menuWidth={220}
                    items={[
                      {label: 'Tomorrow, 9:00 AM', onClick: () => setSnoozed('tomorrow at 9')},
                      {label: 'Friday, noon', onClick: () => setSnoozed('Friday at noon')},
                      {label: 'Monday, 9:00 AM', onClick: () => setSnoozed('Monday at 9')},
                      ...(snoozed ? [{type: 'divider' as const}, {label: 'Cancel snooze', onClick: () => setSnoozed(null)}] : []),
                    ]}
                  />
                  <IconButton label="Archive" tooltip="Archive" variant="ghost" icon={<Icon icon={ArchiveIcon} />} onClick={() => setIsArchived(true)} />
                </>
              )}
              {!isRailDocked && <IconButton label={\`About \${person.name}\`} tooltip="Sender info" variant="ghost" icon={<Icon icon={PanelRightIcon} />} onClick={() => setIsRailOpen(true)} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} label="Message">
            {isArchived ? (
              <div style={{display: 'grid', placeItems: 'center', height: '100%'}}>
                <EmptyState
                  icon={<Icon icon={ArchiveIcon} size="lg" />}
                  title="Archived"
                  description="The thread comes back if someone replies."
                  actions={<Button label="Move back to inbox" onClick={() => setIsArchived(false)} />}
                />
              </div>
            ) : (
              <div {...stylex.props(s.read)}>
                <Heading level={1} xstyle={s.subject}>
                  Kitchen plan, version 3
                </Heading>
                <div {...stylex.props(s.people)}>{PEOPLE.map(entry => peopleChip(entry.id))}</div>

                {EARLIER.map(message =>
                  unfolded.has(message.id) ? (
                    messageView(message)
                  ) : (
                    <div key={message.id} {...stylex.props(s.message)}>
                      <button
                        type="button"
                        aria-expanded={false}
                        aria-label={\`Open message from \${personOf(message.from).name}, \${message.when}\`}
                        onClick={() => setUnfolded(current => flip(current, message.id))}
                        {...stylex.props(s.folded)}>
                        <Face person={personOf(message.from)} size={28} />
                        <span {...stylex.props(s.foldedName)}>{firstName(personOf(message.from))}</span>
                        <span {...stylex.props(s.foldedText, s.clip)}>{message.body[0]}</span>
                        <span {...stylex.props(s.when)}>{message.when}</span>
                      </button>
                    </div>
                  ),
                )}
                {messageView(LATEST)}
                {sent.map(message => messageView(message, true))}

                {mode === null ? (
                  <div {...stylex.props(s.replies)}>
                    <Button label="Reply" variant={sent.length ? 'secondary' : 'primary'} icon={<Icon icon={CornerUpLeftIcon} size="sm" />} onClick={() => setMode('reply')} />
                    <Button label="Reply all" icon={<Icon icon={ReplyAllIcon} size="sm" />} onClick={() => setMode('all')} />
                    <Button label="Forward" icon={<Icon icon={CornerUpRightIcon} size="sm" />} onClick={() => setMode('forward')} />
                  </div>
                ) : (
                  <div {...stylex.props(s.reply)}>
                    <div {...stylex.props(s.replyTo)}>
                      <span {...stylex.props(s.quiet)}>{replyTitle}</span>
                      <span {...stylex.props(s.clip)}>{recipients.map(id => personOf(id).name).join(', ')}</span>
                      <span {...stylex.props(s.grow)} />
                      <IconButton label="Close reply" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setMode(null)} />
                    </div>
                    <textarea
                      autoFocus
                      aria-label="Your reply"
                      placeholder={mode === 'forward' ? 'Say why you are passing this on' : 'Write a reply'}
                      value={draft}
                      onChange={event => setDraft(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) send();
                        if (event.key === 'Escape') setMode(null);
                      }}
                      {...stylex.props(s.replyText)}
                    />
                    <div {...stylex.props(s.replyFoot)}>
                      {draft === '' &&
                        mode !== 'forward' &&
                        ['Yes, send it to the city', 'Can we talk first?'].map(text => (
                          <button key={text} type="button" onClick={() => setDraft(\`\${text}.\`.replace('?.', '?'))} {...stylex.props(s.starter)}>
                            {text}
                          </button>
                        ))}
                      <span {...stylex.props(s.grow)} />
                      <Button label="Send" variant="primary" isDisabled={!draft.trim()} onClick={send} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </LayoutContent>
        }
        end={
          isRailDocked ? (
            <LayoutPanel width={368} padding={0} hasDivider isScrollable={false} label={\`About \${person.name}\`}>
              {rail}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isRailDocked && (
        <Drawer isOpen={isRailOpen} onOpenChange={setIsRailOpen} side="end" width={380} padding={0} label={\`About \${person.name}\`} experimental={{isFullWidthOnMobile: true}}>
          {rail}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};