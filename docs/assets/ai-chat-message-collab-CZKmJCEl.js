var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Message Collaboration — a team reviewing one AI chat together, with notes in the margin ("Beacon").
 *
 * Frame: top bar (56px) | reading column (720px) with a comment margin (320px)
 * | composer pinned to the bottom.
 *
 * Comments hang off the exact words they discuss. Select any text in a message
 * to start one. Open threads sit level with their highlight, and the thread you
 * are reading keeps its place while its neighbors move out of the way.
 *
 * Responsive contract:
 * - >=1120px: threads sit in the margin, level with their highlight.
 * - <1120px: each thread folds to one line under its message and opens in place.
 * - <640px: message actions stay visible because there is no hover, and the
 *   participant row shrinks to a count.
 *
 * Container policy: messages are text on the page. Only comment threads are
 * cards, because they are notes laid on top of the document.
 *
 * Fixture policy: fixed messages, times and results. New comments are stamped
 * "Just now".
 */

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, CheckIcon, CopyIcon, GitBranchIcon, LinkIcon, MessageSquareIcon, SmilePlusIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type PersonId = 'maya' | 'jonah' | 'priya' | 'you' | 'beacon' | 'sam';
interface Person {
  name: string;
  handle: string;
  role: string;
  color: string;
  email: string;
}

const PEOPLE: Record<PersonId, Person> = {
  you: {name: 'Lena Ortiz', handle: 'lena', role: 'Onboarding lead', color: 'var(--c-1)', email: 'lena@northwind.co'},
  maya: {name: 'Maya Chen', handle: 'maya', role: 'Product', color: 'var(--c-2)', email: 'maya@northwind.co'},
  jonah: {name: 'Jonah Park', handle: 'jonah', role: 'Growth engineering', color: 'var(--c-3)', email: 'jonah@northwind.co'},
  priya: {name: 'Priya Raman', handle: 'priya', role: 'Data science', color: 'var(--c-4)', email: 'priya@northwind.co'},
  sam: {name: 'Sam Whitfield', handle: 'sam', role: 'Android', color: 'var(--c-5)', email: 'sam@northwind.co'},
  beacon: {name: 'Beacon', handle: 'beacon', role: 'Answers in this thread', color: 'var(--color-accent)', email: ''},
};

interface Message {
  id: string;
  from: PersonId;
  time: string;
  text: string[];
  figure?: 'results' | 'rollout';
}

const MESSAGES: Message[] = [
  {id: 'm1', from: 'maya', time: '9:02 AM', text: ['Compare activation for the new checklist against control. Can we ship it to everyone on Monday?']},
  {
    id: 'm2',
    from: 'beacon',
    time: '9:03 AM',
    text: [
      'The checklist raises day-one activation by 6.2 points, from 51.9% to 58.1%, across 41,300 people between June 26 and July 9. Median time to a first project falls from 11 minutes to 7.',
      'Android is the exception. Its activation is flat, and sessions there start 9% slower while the checklist loads.',
    ],
    figure: 'results',
  },
  {id: 'm3', from: 'jonah', time: '9:11 AM', text: ['The Android result worries me. What would it look like if we shipped one platform at a time?']},
  {
    id: 'm4',
    from: 'beacon',
    time: '9:12 AM',
    text: [
      'Ship web and iOS to everyone on Monday. Hold Android at 25% until the checklist loads ahead of sign-in, then step it up through the week.',
      'Stop the Android rollout automatically if checkout errors rise by half a point or sessions start 8% slower than control.',
    ],
    figure: 'rollout',
  },
];

/** Change in day-one activation, in points, with a 95% interval. */
const RESULTS = [
  {label: 'Everyone', at: 6.2, low: 5.1, high: 7.3},
  {label: 'Web', at: 7.4, low: 5.9, high: 8.9},
  {label: 'iOS', at: 6.8, low: 4.9, high: 8.7},
  {label: 'Mobile web', at: 4.9, low: 2.8, high: 7.0},
  {label: 'Android', at: 0.4, low: -1.1, high: 1.9},
];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const ROLLOUT = [
  {label: 'Web and iOS', share: [100, 100, 100, 100, 100]},
  {label: 'Android', share: [25, 25, 50, 50, 100]},
];

interface Comment {
  id: string;
  from: PersonId;
  time: string;
  text: string;
}
interface Thread {
  id: string;
  messageId: string;
  /** The words the thread hangs from. Empty when it is about the whole message. */
  quote: string;
  comments: Comment[];
  isResolved: boolean;
}

const THREADS: Thread[] = [
  {
    id: 't1',
    messageId: 'm2',
    quote: 'raises day-one activation by 6.2 points',
    isResolved: false,
    comments: [
      {id: 'c1', from: 'jonah', time: '9:06 AM', text: 'Does this hold on mobile web, or is desktop carrying it?'},
      {id: 'c2', from: 'maya', time: '9:08 AM', text: 'Mobile web is up 4.9. Smaller, but clearly real.'},
    ],
  },
  {
    id: 't2',
    messageId: 'm2',
    quote: 'sessions there start 9% slower',
    isResolved: false,
    comments: [{id: 'c3', from: 'sam', time: '9:09 AM', text: 'This is the manifest fetch. I can move it ahead of sign-in by Thursday.'}],
  },
  {
    id: 't3',
    messageId: 'm4',
    quote: 'checkout errors rise by half a point',
    isResolved: false,
    comments: [
      {id: 'c4', from: 'priya', time: '9:15 AM', text: 'Half a point is inside normal weekday noise. I would use a full point over two hours.'},
      {id: 'c5', from: 'jonah', time: '9:16 AM', text: '@beacon what was the largest swing last month without an incident?'},
      {id: 'c6', from: 'beacon', time: '9:16 AM', text: '0.7 points, on June 19. It lasted 40 minutes and recovered without a change.'},
    ],
  },
];

const REACTIONS: Record<string, Record<string, PersonId[]>> = {
  m2: {'👍': ['maya', 'priya'], '👀': ['sam']},
  m4: {'🎯': ['maya']},
};
const EMOJI = ['👍', '🎉', '🎯', '👀', '❤️', '🤔'];

interface Fork {
  id: string;
  title: string;
  by: PersonId;
  note: string;
}
const FORKS: Record<string, Fork[]> = {
  m4: [
    {id: 'f1', title: 'Android on its own schedule', by: 'jonah', note: '6 messages'},
    {id: 'f2', title: 'Which metric should stop it', by: 'priya', note: '11 messages'},
  ],
};

type Role = 'edit' | 'comment' | 'view';
const ROLES = [
  {value: 'edit', label: 'Can edit'},
  {value: 'comment', label: 'Can comment'},
  {value: 'view', label: 'Can view'},
];
const LINK_ACCESS = [
  {value: 'invited', label: 'Only people invited'},
  {value: 'company', label: 'Anyone at Northwind'},
];

const first = (id: PersonId) => (id === 'you' ? 'You' : PEOPLE[id].name.split(' ')[0]);

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const NARROW = '@media (max-width: 1119px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Signal red is Beacon. Highlighter yellow is people. Everyone keeps one color everywhere. */
const theme = {
  '--color-accent': 'light-dark(#B03A2A, #FF9C86)',
  '--color-text-accent': 'light-dark(#9C3022, #FFB3A1)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0E06)',
  '--color-accent-muted': 'light-dark(rgba(176, 58, 42, 0.09), rgba(255, 156, 134, 0.14))',
  '--color-background-body': 'light-dark(#FBF9F5, #141311)',
  '--color-background-surface': 'light-dark(#FFFFFF, #211F1C)',
  '--color-background-card': 'light-dark(#FFFFFF, #211F1C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #262420)',
  '--color-text-secondary': 'light-dark(#645D54, #B0A99F)',
  '--c-1': 'light-dark(#3D5BA9, #9DB4EE)',
  '--c-2': 'light-dark(#7A4A8C, #CFA3E0)',
  '--c-3': 'light-dark(#1F7468, #7ACBBB)',
  '--c-4': 'light-dark(#8A6410, #E2BD63)',
  '--c-5': 'light-dark(#4C6B2F, #A9CC86)',
  '--c-mark': 'light-dark(#FFF0B8, #4A3F17)',
  '--c-mark-on': 'light-dark(#FFDC6B, #7A6518)',
  '--c-fill': 'light-dark(#EFEAE1, #2B2824)',
  '--c-shadow': 'light-dark(rgba(70, 50, 20, 0.10), rgba(0, 0, 0, 0.45))',
} as CSSProperties;

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(4px)'}, to: {opacity: 1, transform: 'none'}});
const appear = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});
const pulse = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.45}, '100%': {opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  block: {display: 'block'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInlineStart: {default: 20, [PHONE]: 16}, paddingInlineEnd: {default: 16, [PHONE]: 12}},
  mark: {width: 24, height: 24, flexShrink: 0},
  faces: {display: 'flex', flexShrink: 0, marginInlineEnd: 6},
  face: {display: 'grid', placeItems: 'center', flexShrink: 0, borderRadius: 'var(--radius-full)', color: 'var(--color-background-body)', fontWeight: 600, letterSpacing: '0.01em', userSelect: 'none'},
  faceTile: {borderRadius: 9},
  faceStack: {marginInlineStart: -3, boxShadow: '0 0 0 2px var(--color-background-body)'},
  sized: (size: number, font: number) => ({width: size, height: size, fontSize: font}),
  fill: (color: string) => ({backgroundColor: color}),
  at: (left: string, width: string) => ({insetInlineStart: left, width}),
  top: (top: number) => ({transform: \`translateY(\${top}px)\`}),
  place: (left: number, top: number) => ({insetInlineStart: left, top}),
  tall: (minHeight: number) => ({minHeight}),

  // ---- document ----
  scroll: {height: '100%', overflowY: 'auto'},
  sheet: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 720px) 320px', [NARROW]: 'minmax(0, 720px)'}, columnGap: 48, justifyContent: 'center', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 20, [PHONE]: 12}, paddingBottom: 40},
  doc: {minWidth: 0},
  message: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '32px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 14, paddingBlock: 13},
  gutterFace: {display: {default: 'block', [PHONE]: 'none'}},
  byline: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 28, marginBottom: 2},
  phoneFace: {display: {default: 'none', [PHONE]: 'grid'}},
  prose: {margin: 0, marginBottom: 12, fontSize: '1rem', lineHeight: '27px', textWrap: 'pretty', overflowWrap: 'anywhere', '::selection': {backgroundColor: 'var(--c-mark-on)'}},
  hl: {color: 'inherit', backgroundColor: {default: 'var(--c-mark)', ':hover': 'var(--c-mark-on)'}, borderRadius: 3, paddingBlock: 2, cursor: 'pointer', outline: FOCUS, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transitionProperty: 'background-color', transitionDuration: '160ms'},
  hlOn: {backgroundColor: {default: 'var(--c-mark-on)', ':hover': 'var(--c-mark-on)'}},
  actions: {display: 'flex', alignItems: 'center', marginInlineStart: 'auto', marginInlineEnd: -6, opacity: {default: 0, ':focus-within': 1, [PHONE]: 1}, transitionProperty: 'opacity', transitionDuration: '120ms'},
  actionsOn: {opacity: 1},
  foot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4},
  chip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: {default: 30, [PHONE]: 34}, paddingInline: 10, borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', fontVariantNumeric: 'tabular-nums', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  chipOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', fontWeight: 600},
  emojis: {display: 'flex', gap: 2},
  emoji: {display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 10, fontSize: '1.25rem', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  thinking: {color: 'var(--color-text-secondary)', animationName: {default: pulse, [CALM]: 'none'}, animationDuration: '1400ms', animationIterationCount: 'infinite'},

  // ---- figures ----
  figure: {margin: 0, marginBottom: 14, marginTop: 4, paddingBlock: 14, paddingInline: {default: 18, [PHONE]: 14}, borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  caption: {marginBottom: 8, fontWeight: 600},
  result: {display: 'grid', gridTemplateColumns: {default: '96px minmax(0, 1fr) 44px', [PHONE]: '80px minmax(0, 1fr) 40px'}, alignItems: 'center', columnGap: 14, height: 30},
  track: {position: 'relative', height: '100%'},
  zero: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  range: {position: 'absolute', top: 13, height: 4, borderRadius: 2, backgroundColor: 'var(--c-3)', opacity: 0.4},
  point: {position: 'absolute', top: 9, width: 12, height: 12, marginInlineStart: -6, borderRadius: 6, backgroundColor: 'var(--c-3)', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  flat: {backgroundColor: 'var(--color-text-secondary)'},
  value: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', fontWeight: 600},
  days: {display: 'grid', gridTemplateColumns: {default: '96px repeat(5, minmax(0, 1fr))', [PHONE]: '80px repeat(5, minmax(0, 1fr))'}, alignItems: 'end', columnGap: 6, rowGap: 10},
  day: {textAlign: 'center'},
  cell: {position: 'relative', height: 44, borderRadius: 6, overflow: 'hidden', backgroundColor: 'var(--c-fill)'},
  cellFill: {position: 'absolute', insetInline: 0, bottom: 0, backgroundColor: 'var(--c-3)', opacity: 0.32},
  cellText: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: '0.8125rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  high: (height: string) => ({height}),

  // ---- margin ----
  margin: {position: 'relative', display: {default: 'block', [NARROW]: 'none'}},
  note: {position: 'absolute', insetInline: 0, top: 0, transitionProperty: 'transform', transitionDuration: {default: '320ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  thread: {display: 'flow-root', borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', cursor: 'pointer', transitionProperty: 'box-shadow', transitionDuration: '200ms'},
  threadOn: {cursor: 'default', boxShadow: '0 0 0 1px var(--color-border-emphasized), 0 8px 24px var(--c-shadow)'},
  threadDone: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)'},
  threadHead: {display: 'flex', alignItems: 'center', gap: 8, paddingInlineStart: 14, paddingInlineEnd: 6, paddingTop: 6, minHeight: 32},
  quote: {flexGrow: 1, minWidth: 0, paddingInlineStart: 8, borderInlineStartWidth: 3, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--c-mark-on)', fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  comments: {display: 'flex', flexDirection: 'column', gap: 12, paddingInline: 14, paddingTop: 6, paddingBottom: 14},
  comment: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10},
  commentText: {margin: 0, textWrap: 'pretty', overflowWrap: 'anywhere'},
  mention: {color: 'var(--color-text-accent)', fontWeight: 600},
  reply: {position: 'relative', display: 'flex', alignItems: 'flex-end', gap: 6, marginInline: 10, marginBottom: 10, padding: 4, paddingInlineStart: 12, borderRadius: 18, boxShadow: {default: 'inset 0 0 0 1px var(--color-border-emphasized)', ':focus-within': 'inset 0 0 0 1.5px var(--color-accent)'}},
  replyField: {flexGrow: 1, minWidth: 0, height: 28, padding: 0, paddingBlock: 4, boxSizing: 'border-box', borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.875rem', [PHONE]: '1rem'}, lineHeight: '20px', '::placeholder': {color: 'var(--color-text-secondary)'}},
  people: {position: 'absolute', insetInline: 0, bottom: '100%', marginBottom: 6, padding: 4, zIndex: 3, borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: '0 0 0 1px var(--color-border-emphasized), 0 10px 28px var(--c-shadow)', animationName: {default: rise, [CALM]: 'none'}, animationDuration: '140ms'},
  person: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', alignItems: 'center', columnGap: 10, padding: 8, borderRadius: 10, cursor: 'pointer'},
  personOn: {backgroundColor: 'var(--color-accent-muted)'},
  fold: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 44, marginTop: 8, paddingInline: 12, boxSizing: 'border-box', borderRadius: 12, backgroundColor: {default: 'var(--c-mark)', ':hover': 'var(--c-mark-on)'}},
  inline: {marginTop: 8},
  select: {position: 'absolute', zIndex: 4, transform: 'translate(-50%, -100%)', animationName: {default: appear, [CALM]: 'none'}, animationDuration: '120ms'},
  selectTap: {display: 'inline-flex', alignItems: 'center', gap: 7, height: 34, paddingInline: 13, borderRadius: 'var(--radius-full)', fontWeight: 600, color: 'var(--color-background-body)', backgroundColor: 'var(--color-text-primary)', boxShadow: '0 6px 18px var(--c-shadow)', whiteSpace: 'nowrap'},

  // ---- forks and share ----
  fork: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', alignItems: 'center', columnGap: 10, width: '100%', paddingBlock: 8, paddingInline: 10, borderRadius: 10},
  share: {paddingInline: {default: 24, [PHONE]: 18}, paddingTop: 16, paddingBottom: 22},
  shareHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginInlineEnd: -8, marginBottom: 12},
  access: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 52},
  linkRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 14, paddingTop: 18, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},

  // ---- composer ----
  dock: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 720px) 320px', [NARROW]: 'minmax(0, 720px)'}, columnGap: 48, justifyContent: 'center', paddingInline: {default: 32, [PHONE]: 12}, paddingBottom: {default: 18, [PHONE]: 12}},
  box: {display: 'flex', alignItems: 'flex-end', gap: 8, padding: 8, paddingInlineStart: 18, borderRadius: 26, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 18px var(--c-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 18px var(--c-shadow)'}},
  field: {flexGrow: 1, minWidth: 0, height: 24, marginBlock: 5, padding: 0, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '1rem', lineHeight: '24px', '::placeholder': {color: 'var(--color-text-secondary)'}},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles; ref?: React.Ref<HTMLButtonElement>}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function BeaconGlyph({color}: {color: string}) {
  return (
    <svg viewBox="0 0 24 24" width="62%" height="62%" aria-hidden="true" fill="none" style={{stroke: color}} strokeWidth="2.6" strokeLinecap="round">
      <path d="M12 21V11.5" />
      <path d="M7.4 11.4a5.4 5.4 0 1 1 9.2 0M3.4 14.4a10 10 0 1 1 17.2 0" />
    </svg>
  );
}

/** People are circles, Beacon is a tile, so you can tell who wrote something from its shape. */
function Face({id, size, isStacked = false}: {id: PersonId; size: number; isStacked?: boolean}) {
  const person = PEOPLE[id];
  return (
    <span role="img" aria-label={person.name} title={person.name} {...stylex.props(s.face, s.fill(person.color), s.sized(size, Math.round(size * 0.38)), id === 'beacon' && s.faceTile, isStacked && s.faceStack)}>
      {id === 'beacon' ? (
        <BeaconGlyph color="var(--color-on-accent)" />
      ) : (
        person.name
          .split(' ')
          .map(part => part[0])
          .join('')
      )}
    </span>
  );
}

function withMentions(text: string): ReactNode[] {
  return text.split(/(@[a-z]+)/).map((part, i) => {
    const match = Object.values(PEOPLE).find(person => \`@\${person.handle}\` === part);
    return match ? (
      <span key={i} {...stylex.props(s.mention)}>
        {match.name.split(' ')[0]}
      </span>
    ) : (
      part
    );
  });
}

/** Marks each quoted passage in place. Overlapping quotes keep the earlier one. */
function Annotated({text, threads, activeId, onOpen}: {text: string; threads: Thread[]; activeId: string | null; onOpen: (id: string) => void}) {
  const spans = threads
    .filter(thread => thread.quote !== '')
    .map(thread => ({thread, at: text.indexOf(thread.quote)}))
    .filter(span => span.at >= 0)
    .sort((a, b) => a.at - b.at);
  const parts: ReactNode[] = [];
  let at = 0;
  for (const span of spans) {
    if (span.at < at) continue;
    parts.push(text.slice(at, span.at));
    parts.push(
      <mark
        key={span.thread.id}
        role="button"
        tabIndex={0}
        data-anchor={span.thread.id}
        aria-label={\`\${span.thread.quote}, \${span.thread.comments.length} comments\`}
        onClick={() => onOpen(span.thread.id)}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onOpen(span.thread.id);
          }
        }}
        {...stylex.props(s.hl, activeId === span.thread.id && s.hlOn)}>
        {span.thread.quote}
      </mark>,
    );
    at = span.at + span.thread.quote.length;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

function Results() {
  const x = (value: number) => ((value + 2) / 12) * 100;
  return (
    <figure {...stylex.props(s.figure)}>
      <figcaption {...stylex.props(s.caption)}>Change in day-one activation, points</figcaption>
      {RESULTS.map(row => {
        const isFlat = row.low < 0;
        return (
          <div key={row.label} {...stylex.props(s.result)}>
            <span {...stylex.props(isFlat && s.strong)}>{row.label}</span>
            <span {...stylex.props(s.track)} role="img" aria-label={\`Between \${row.low} and \${row.high}\`}>
              <span {...stylex.props(s.zero, s.at(\`\${x(0)}%\`, '1px'))} />
              <span {...stylex.props(s.range, isFlat && s.flat, s.at(\`\${x(row.low)}%\`, \`\${x(row.high) - x(row.low)}%\`))} />
              <span {...stylex.props(s.point, isFlat && s.flat, s.at(\`\${x(row.at)}%\`, '12px'))} />
            </span>
            <span {...stylex.props(s.value)}>+{row.at.toFixed(1)}</span>
          </div>
        );
      })}
    </figure>
  );
}

function Rollout() {
  return (
    <figure {...stylex.props(s.figure)}>
      <figcaption {...stylex.props(s.caption)}>Share of people who get the checklist</figcaption>
      <div {...stylex.props(s.days)}>
        {ROLLOUT.map(row => [
          <span key={row.label} style={{alignSelf: 'center'}}>
            {row.label}
          </span>,
          ...row.share.map((share, i) => (
            <span key={\`\${row.label}-\${DAYS[i]}\`} {...stylex.props(s.cell)}>
              <span {...stylex.props(s.cellFill, s.high(\`\${share}%\`))} />
              <span {...stylex.props(s.cellText)}>{share}%</span>
            </span>
          )),
        ])}
        <span />
        {DAYS.map(day => (
          <span key={day} {...stylex.props(s.small, s.day)}>
            {day}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Reply box with people search. Typing @ lists everyone in the chat, Beacon included. */
function Reply({placeholder, hasFocus, onSend, onCancel}: {placeholder: string; hasFocus: boolean; onSend: (text: string) => void; onCancel?: () => void}) {
  const [text, setText] = useState('');
  const [index, setIndex] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  const query = /(^|\\s)@([a-z]*)$/i.exec(text)?.[2].toLowerCase();
  const people = query === undefined ? [] : (Object.keys(PEOPLE) as PersonId[]).filter(id => id !== 'you' && PEOPLE[id].name.toLowerCase().includes(query)).slice(0, 5);
  const isExact = query !== undefined && Object.values(PEOPLE).some(person => person.handle === query);
  const isOpen = people.length > 0 && !isExact;

  useEffect(() => {
    if (hasFocus) {
      field.current?.focus({preventScroll: true});
    }
  }, [hasFocus]);
  useEffect(() => setIndex(0), [query]);
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    node.style.height = '28px';
    node.style.height = \`\${Math.min(120, node.scrollHeight)}px\`;
  }, [text]);

  const pick = (id: PersonId) => {
    setText(text.replace(/@[a-z]*$/i, \`@\${PEOPLE[id].handle} \`));
    field.current?.focus();
  };
  const send = () => {
    if (text.trim() === '') return;
    onSend(text.trim());
    setText('');
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      setIndex((index + (event.key === 'ArrowDown' ? 1 : -1) + people.length) % people.length);
    } else if (isOpen && (event.key === 'Enter' || event.key === 'Tab')) {
      event.preventDefault();
      pick(people[Math.min(index, people.length - 1)]);
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    } else if (event.key === 'Escape') {
      onCancel?.();
    }
  };
  return (
    <div {...stylex.props(s.reply)}>
      {isOpen && (
        <div role="listbox" aria-label="People" onMouseDown={event => event.preventDefault()} {...stylex.props(s.people)}>
          {people.map((id, i) => (
            <div key={id} role="option" aria-selected={i === index} onMouseMove={() => setIndex(i)} onClick={() => pick(id)} {...stylex.props(s.person, i === index && s.personOn)}>
              <Face id={id} size={24} />
              <span {...stylex.props(s.truncate)}>
                <span {...stylex.props(s.strong)}>{PEOPLE[id].name}</span>
                <span {...stylex.props(s.small)}>&ensp;{PEOPLE[id].role}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      <textarea ref={field} rows={1} aria-label={placeholder} placeholder={placeholder} value={text} onChange={event => setText(event.target.value)} onKeyDown={onKey} {...stylex.props(s.replyField)} />
      <IconButton label="Send" size="sm" variant={text.trim() ? 'primary' : 'ghost'} isDisabled={text.trim() === ''} icon={<Icon icon={ArrowUpIcon} size="xsm" color="inherit" />} onClick={send} />
    </div>
  );
}

function ThreadCard({thread, isActive, isDraft, isBusy, onOpen, onReply, onResolve, onCancel}: {thread: Thread; isActive: boolean; isDraft: boolean; isBusy: boolean; onOpen: () => void; onReply: (text: string) => void; onResolve: () => void; onCancel: () => void}) {
  return (
    <article aria-label={thread.quote ? \`Comments on \${thread.quote}\` : 'Comments on this message'} onClick={isActive ? undefined : onOpen} {...stylex.props(s.thread, isActive && s.threadOn, thread.isResolved && !isActive && s.threadDone)}>
      <div {...stylex.props(s.threadHead)}>
        <Tap xstyle={[s.quote, s.truncate]} aria-expanded={isActive} onClick={onOpen}>
          {thread.quote || 'Whole message'}
        </Tap>
        {isDraft ? (
          <Button label="Cancel" size="sm" variant="ghost" onClick={onCancel} />
        ) : (
          <IconButton
            label={thread.isResolved ? 'Reopen' : 'Resolve'}
            tooltip={thread.isResolved ? 'Reopen' : 'Resolve'}
            size="sm"
            variant="ghost"
            icon={<Icon icon={thread.isResolved ? Undo2Icon : CheckIcon} size="sm" />}
            onClick={event => {
              event.stopPropagation();
              onResolve();
            }}
          />
        )}
      </div>
      <div {...stylex.props(s.comments)}>
        {thread.comments.map(comment => (
          <div key={comment.id} {...stylex.props(s.comment)}>
            <Face id={comment.from} size={24} />
            <div>
              <div>
                <span {...stylex.props(s.strong)}>{first(comment.from)}</span>
                <span {...stylex.props(s.small)}>&ensp;{comment.time}</span>
              </div>
              <p {...stylex.props(s.commentText)}>{withMentions(comment.text)}</p>
            </div>
          </div>
        ))}
        {isBusy && (
          <div {...stylex.props(s.comment)} role="status">
            <Face id="beacon" size={24} />
            <span {...stylex.props(s.thinking)} style={{lineHeight: '24px'}}>
              Beacon is replying
            </span>
          </div>
        )}
      </div>
      {isActive && !thread.isResolved && <Reply placeholder={isDraft ? 'Add a comment' : 'Reply, or @ someone'} hasFocus={isDraft} onSend={onReply} onCancel={isDraft ? onCancel : undefined} />}
    </article>
  );
}

function ShareDialog({isOpen, onOpenChange, access, onAccess, onInvite}: {isOpen: boolean; onOpenChange: (isOpen: boolean) => void; access: {id: PersonId; role: Role | 'owner'}[]; onAccess: (id: PersonId, role: Role) => void; onInvite: () => void}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [link, setLink] = useState('invited');
  const {copy, isCopied} = useClipboard();
  const invite = () => {
    const isIn = access.some(entry => PEOPLE[entry.id].email === email.trim().toLowerCase());
    if (isIn) {
      setError('They already have access');
    } else if (email.trim().toLowerCase() !== PEOPLE.sam.email) {
      setError('No one at Northwind has that address. Try sam@northwind.co.');
    } else {
      onInvite();
      setEmail('');
    }
  };
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={480} padding={0} purpose="info" aria-label="Share this chat">
      <div {...stylex.props(s.share)}>
        <div {...stylex.props(s.shareHead)}>
          <Heading level={3} accessibilityLevel={2}>
            Share this chat
          </Heading>
          <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onOpenChange(false)} />
        </div>
        <div style={{display: 'flex', gap: 8, alignItems: 'flex-start'}}>
          <div {...stylex.props(s.grow)}>
            <TextInput
              label="Email"
              isLabelHidden
              placeholder="Email address"
              type="email"
              value={email}
              onChange={value => {
                setEmail(value);
                setError('');
              }}
              onEnter={invite}
              status={error ? {type: 'error', message: error} : undefined}
            />
          </div>
          <Button label="Invite" variant="primary" isDisabled={email.trim() === ''} onClick={invite} />
        </div>
        <div style={{marginTop: 14}}>
          {access.map(entry => (
            <div key={entry.id} {...stylex.props(s.access)}>
              <Face id={entry.id} size={32} />
              <span style={{minWidth: 0}}>
                <span {...stylex.props(s.block, s.truncate, s.strong)}>
                  {PEOPLE[entry.id].name}
                  {entry.id === 'you' && ' (you)'}
                </span>
                <span {...stylex.props(s.block, s.truncate, s.small)}>{PEOPLE[entry.id].email}</span>
              </span>
              {entry.role === 'owner' ? <span {...stylex.props(s.quiet)}>Owner</span> : <Selector label={\`Access for \${PEOPLE[entry.id].name}\`} isLabelHidden variant="ghost" size="sm" options={ROLES} value={entry.role} onChange={role => onAccess(entry.id, role as Role)} />}
            </div>
          ))}
        </div>
        <div {...stylex.props(s.linkRow)}>
          <Selector label="Who can open the link" isLabelHidden size="md" width={188} options={LINK_ACCESS} value={link} onChange={setLink} />
          <Button label={isCopied ? 'Copied' : 'Copy link'} icon={<Icon icon={isCopied ? CheckIcon : LinkIcon} size="sm" color="inherit" />} onClick={() => copy('https://beacon.northwind.co/c/checklist-rollout')} />
        </div>
      </div>
    </Dialog>
  );
}

// ============= MARGIN LAYOUT =============

const GAP = 12;

/**
 * Places each note level with its highlight. The active note always gets its
 * exact spot. Notes above it shift up and notes below it shift down.
 */
function useMargin(sheet: React.RefObject<HTMLDivElement | null>, threads: Thread[], activeId: string | null, isOn: boolean) {
  const [tops, setTops] = useState<Record<string, number>>({});
  const [bottom, setBottom] = useState(0);
  const order = threads.map(thread => \`\${thread.id}:\${thread.messageId}\`).join();
  const place = useCallback(() => {
    const root = sheet.current;
    const margin = root?.querySelector('[data-margin]');
    if (!root || !margin) return;
    const origin = margin.getBoundingClientRect().top;
    const notes = order
      .split(',')
      .filter(Boolean)
      .map(key => {
        const [id, messageId] = key.split(':');
        const anchor = root.querySelector(\`[data-anchor="\${id}"]\`) ?? root.querySelector(\`[data-message="\${messageId}"]\`);
        const card = root.querySelector<HTMLElement>(\`[data-note="\${id}"]\`);
        return {id, want: (anchor?.getBoundingClientRect().top ?? origin) - origin - 8, height: card?.offsetHeight ?? 0, top: 0};
      })
      .sort((a, b) => a.want - b.want);
    const pivot = Math.max(0, notes.findIndex(note => note.id === activeId));
    const flow = (from: number) => {
      for (let i = from; i < notes.length; i += 1) {
        notes[i].top = i === 0 ? Math.max(0, notes[i].want) : Math.max(notes[i].want, notes[i - 1].top + notes[i - 1].height + GAP);
      }
    };
    flow(0);
    if (notes[pivot] && notes[pivot].top > notes[pivot].want) {
      notes[pivot].top = notes[pivot].want;
      for (let i = pivot - 1; i >= 0; i -= 1) {
        notes[i].top = Math.min(notes[i].top, notes[i + 1].top - notes[i].height - GAP);
      }
      flow(pivot + 1);
    }
    const spill = notes.length > 0 ? Math.min(0, notes[0].top) : 0;
    setTops(Object.fromEntries(notes.map(note => [note.id, note.top - spill])));
    setBottom(Math.max(0, ...notes.map(note => note.top - spill + note.height)));
  }, [sheet, order, activeId]);

  useLayoutEffect(() => {
    if (!isOn) return;
    place();
    const observer = new ResizeObserver(place);
    sheet.current?.querySelectorAll('[data-note], [data-message]').forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [place, isOn, sheet]);
  return {tops, bottom};
}

// ============= PAGE =============

export default function AiChatMessageCollab() {
  const hasMargin = useMediaQuery('(min-width: 1120px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [messages, setMessages] = useState(MESSAGES);
  const [threads, setThreads] = useState(THREADS);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [reactions, setReactions] = useState(REACTIONS);
  const [reactingTo, setReactingTo] = useState<string | null>(null);
  const [forks, setForks] = useState(FORKS);
  const [forkOpen, setForkOpen] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [isShareOpen, setShareOpen] = useState(false);
  const [access, setAccess] = useState<{id: PersonId; role: Role | 'owner'}[]>([
    {id: 'you', role: 'owner'},
    {id: 'maya', role: 'edit'},
    {id: 'jonah', role: 'comment'},
    {id: 'priya', role: 'comment'},
  ]);
  const [picked, setPicked] = useState<{messageId: string; quote: string; x: number; y: number} | null>(null);
  const [text, setText] = useState('');
  const [isThinking, setThinking] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(1);
  const {copy} = useClipboard();

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));
  const makeId = (prefix: string) => \`\${prefix}-\${nextId.current++}\`;

  const visible = threads.filter(thread => showResolved || !thread.isResolved);
  const resolved = threads.filter(thread => thread.isResolved).length;
  // A wide screen starts with the first thread ready for a reply.
  const current = activeId ?? (hasMargin ? 't1' : null);
  const {tops, bottom} = useMargin(sheet, visible, current, hasMargin);

  useEffect(() => {
    if (messages.length > MESSAGES.length) {
      scroller.current?.scrollTo({top: scroller.current.scrollHeight, behavior: 'smooth'});
    }
  }, [messages.length, isThinking]);

  const startThread = (messageId: string, quote: string) => {
    const id = makeId('t');
    setThreads(now => [...now.filter(thread => thread.id !== draftId), {id, messageId, quote, comments: [], isResolved: false}]);
    setDraftId(id);
    setActiveId(id);
    setPicked(null);
    window.getSelection()?.removeAllRanges();
  };
  const cancelDraft = () => {
    setThreads(now => now.filter(thread => thread.id !== draftId));
    setDraftId(null);
    setActiveId(null);
  };
  const addComment = (threadId: string, from: PersonId, body: string) => setThreads(now => now.map(thread => (thread.id === threadId ? {...thread, comments: [...thread.comments, {id: makeId('c'), from, time: 'Just now', text: body}]} : thread)));
  const reply = (threadId: string, body: string) => {
    addComment(threadId, 'you', body);
    setDraftId(now => (now === threadId ? null : now));
    if (body.includes('@beacon')) {
      setBusyId(threadId);
      later(() => {
        setBusyId(null);
        addComment(threadId, 'beacon', 'I checked the last 28 days. A full point over two hours would have fired once, on June 3, and that was a real incident.');
      }, 1500);
    }
  };
  const resolve = (threadId: string) => {
    setThreads(now => now.map(thread => (thread.id === threadId ? {...thread, isResolved: !thread.isResolved} : thread)));
    if (activeId === threadId || current === threadId) {
      setActiveId('');
    }
  };
  const react = (messageId: string, emoji: string) => {
    setReactingTo(null);
    setReactions(now => {
      const mine = now[messageId]?.[emoji] ?? [];
      const next = mine.includes('you') ? mine.filter(id => id !== 'you') : [...mine, 'you' as const];
      return {...now, [messageId]: {...now[messageId], [emoji]: next}};
    });
  };
  const onSelect = () => {
    const selection = window.getSelection();
    const root = sheet.current;
    if (!selection || selection.isCollapsed || !root) {
      setPicked(null);
      return;
    }
    const start = selection.anchorNode?.parentElement?.closest<HTMLElement>('[data-text]');
    const end = selection.focusNode?.parentElement?.closest<HTMLElement>('[data-text]');
    const quote = selection.toString().trim();
    if (!start || start !== end || quote.length < 3) {
      setPicked(null);
      return;
    }
    const box = selection.getRangeAt(0).getBoundingClientRect();
    const origin = root.getBoundingClientRect();
    setPicked({messageId: start.dataset.text ?? '', quote, x: Math.max(70, Math.min(origin.width - 70, box.left + box.width / 2 - origin.left)), y: box.top - origin.top - 8});
  };
  const send = () => {
    const body = text.trim();
    if (!body || isThinking) return;
    setMessages(now => [...now, {id: makeId('m'), from: 'you', time: 'Just now', text: [body]}]);
    setText('');
    setThinking(true);
    later(() => {
      setThinking(false);
      setMessages(now => [...now, {id: makeId('m'), from: 'beacon', time: 'Just now', text: ['I will add that to the plan. The Android limits are still open, and Priya and Jonah are settling them in the margin.']}]);
    }, 1400);
  };

  const card = (thread: Thread) => (
    <ThreadCard thread={thread} isActive={current === thread.id} isDraft={draftId === thread.id} isBusy={busyId === thread.id} onOpen={() => setActiveId(thread.id)} onReply={body => reply(thread.id, body)} onResolve={() => resolve(thread.id)} onCancel={cancelDraft} />
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider={false}>
            <div {...stylex.props(s.bar)}>
              <span {...stylex.props(s.mark)} style={{display: 'grid', placeItems: 'center'}}>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" style={{stroke: 'var(--color-accent)'}} strokeWidth="2.4" strokeLinecap="round">
                  <path d="M12 21.5V11.5" />
                  <path d="M7.4 11.4a5.4 5.4 0 1 1 9.2 0M3.4 14.4a10 10 0 1 1 17.2 0" />
                </svg>
              </span>
              <span {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Checklist rollout
                </Heading>
              </span>
              {resolved > 0 && <Button label={showResolved ? 'Hide resolved' : \`Show \${resolved} resolved\`} variant="ghost" size="sm" onClick={() => setShowResolved(!showResolved)} />}
              {isPhone ? (
                <span {...stylex.props(s.quiet)}>{access.length} people</span>
              ) : (
                <span {...stylex.props(s.faces)} role="group" aria-label={\`\${access.length} people\`}>
                  {access.map(entry => (
                    <Face key={entry.id} id={entry.id} size={30} isStacked />
                  ))}
                </span>
              )}
              <Button label="Share" variant="primary" onClick={() => setShareOpen(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div ref={scroller} tabIndex={0} {...stylex.props(s.scroll)} onScroll={() => picked && setPicked(null)}>
              <div ref={sheet} onMouseUp={() => window.setTimeout(onSelect, 0)} onTouchEnd={() => window.setTimeout(onSelect, 0)} {...stylex.props(s.sheet)}>
                <div {...stylex.props(s.doc)} role="log" aria-label="Conversation">
                  {messages.map(message => {
                    const mine = visible.filter(thread => thread.messageId === message.id);
                    const chips = Object.entries(reactions[message.id] ?? {}).filter(([, who]) => who.length > 0);
                    const branches = forks[message.id] ?? [];
                    const isReacting = reactingTo === message.id;
                    return (
                      <article key={message.id} data-message={message.id} aria-label={\`\${first(message.from)}, \${message.time}\`} onMouseEnter={() => setHovered(message.id)} onMouseLeave={() => setHovered(null)} {...stylex.props(s.message)}>
                        <span {...stylex.props(s.gutterFace)}>
                          <Face id={message.from} size={32} />
                        </span>
                        <div style={{minWidth: 0}}>
                          <div {...stylex.props(s.byline)}>
                            <span {...stylex.props(s.phoneFace)}>
                              <Face id={message.from} size={24} />
                            </span>
                            <span {...stylex.props(s.strong)}>{first(message.from)}</span>
                            <span {...stylex.props(s.small)}>{message.time}</span>
                            <span {...stylex.props(s.actions, (hovered === message.id || isReacting) && s.actionsOn)}>
                              <Popover
                                isOpen={isReacting}
                                onOpenChange={isOpen => setReactingTo(isOpen ? message.id : null)}
                                placement="above"
                                alignment="end"
                                padding={1}
                                label="React"
                                content={
                                  <div {...stylex.props(s.emojis)}>
                                    {EMOJI.map(emoji => (
                                      <Tap key={emoji} xstyle={s.emoji} aria-label={\`React with \${emoji}\`} onClick={() => react(message.id, emoji)}>
                                        {emoji}
                                      </Tap>
                                    ))}
                                  </div>
                                }>
                                <IconButton label="React" size="sm" variant="ghost" icon={<Icon icon={SmilePlusIcon} size="sm" color="secondary" />} />
                              </Popover>
                              <IconButton label="Comment on this message" tooltip="Comment" size="sm" variant="ghost" icon={<Icon icon={MessageSquareIcon} size="sm" color="secondary" />} onClick={() => startThread(message.id, '')} />
                              <IconButton
                                label="Copy text"
                                tooltip={copied === message.id ? 'Copied' : 'Copy text'}
                                size="sm"
                                variant="ghost"
                                icon={<Icon icon={copied === message.id ? CheckIcon : CopyIcon} size="sm" color="secondary" />}
                                onClick={async () => {
                                  if (await copy(message.text.join('\\n\\n'))) {
                                    setCopied(message.id);
                                    later(() => setCopied(null), 1600);
                                  }
                                }}
                              />
                              <IconButton
                                label="Fork from here"
                                tooltip="Fork from here"
                                size="sm"
                                variant="ghost"
                                icon={<Icon icon={GitBranchIcon} size="sm" color="secondary" />}
                                onClick={() => {
                                  setForks(now => ({...now, [message.id]: [...(now[message.id] ?? []), {id: makeId('f'), title: \`From “\${message.text[0].split(' ').slice(0, 4).join(' ')}”\`, by: 'you', note: 'Empty so far'}]}));
                                  setForkOpen(message.id);
                                }}
                              />
                            </span>
                          </div>
                          {message.text.map((paragraph, i) => (
                            <p key={i} data-text={message.id} {...stylex.props(s.prose)}>
                              <Annotated text={paragraph} threads={mine} activeId={current} onOpen={setActiveId} />
                            </p>
                          ))}
                          {message.figure === 'results' && <Results />}
                          {message.figure === 'rollout' && <Rollout />}
                          {(chips.length > 0 || branches.length > 0) && (
                            <div {...stylex.props(s.foot)}>
                              {chips.map(([emoji, who]) => (
                                <Tap key={emoji} xstyle={[s.chip, who.includes('you') && s.chipOn]} aria-pressed={who.includes('you')} title={who.map(first).join(', ')} onClick={() => react(message.id, emoji)}>
                                  {emoji} {who.length}
                                </Tap>
                              ))}
                              {branches.length > 0 && (
                                <Popover
                                  isOpen={forkOpen === message.id}
                                  onOpenChange={isOpen => setForkOpen(isOpen ? message.id : null)}
                                  placement="below"
                                  alignment="start"
                                  width={300}
                                  padding={2}
                                  label="Forks"
                                  content={
                                    <div>
                                      {branches.map(fork => (
                                        <div key={fork.id} {...stylex.props(s.fork)}>
                                          <Face id={fork.by} size={24} />
                                          <span style={{minWidth: 0}}>
                                            <span {...stylex.props(s.block, s.truncate, s.strong)}>{fork.title}</span>
                                            <span {...stylex.props(s.block, s.small)}>
                                              {first(fork.by)}, {fork.note.toLowerCase()}
                                            </span>
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  }>
                                  <Tap xstyle={s.chip}>
                                    <Icon icon={GitBranchIcon} size="xsm" color="secondary" />
                                    {branches.length} {branches.length === 1 ? 'fork' : 'forks'}
                                  </Tap>
                                </Popover>
                              )}
                            </div>
                          )}
                          {!hasMargin &&
                            mine.map(thread =>
                              current === thread.id ? (
                                <div key={thread.id} {...stylex.props(s.inline)}>
                                  {card(thread)}
                                </div>
                              ) : (
                                <Tap key={thread.id} xstyle={s.fold} aria-expanded={false} onClick={() => setActiveId(thread.id)}>
                                  <Face id={thread.comments[thread.comments.length - 1]?.from ?? 'you'} size={24} />
                                  <span {...stylex.props(s.grow, s.truncate)}>{withMentions(thread.comments[thread.comments.length - 1]?.text ?? '')}</span>
                                  <span style={{fontVariantNumeric: 'tabular-nums', fontWeight: 600}}>{thread.comments.length}</span>
                                </Tap>
                              ),
                            )}
                        </div>
                      </article>
                    );
                  })}
                  {isThinking && (
                    <div {...stylex.props(s.message)} role="status">
                      <Face id="beacon" size={32} />
                      <span {...stylex.props(s.thinking)} style={{lineHeight: '32px'}}>
                        Thinking
                      </span>
                    </div>
                  )}
                </div>
                {hasMargin && (
                  <div data-margin aria-label="Comments" role="complementary" {...stylex.props(s.margin, s.tall(bottom))}>
                    {visible.map(thread => (
                      <div key={thread.id} data-note={thread.id} {...stylex.props(s.note, s.top(tops[thread.id] ?? 0))}>
                        {card(thread)}
                      </div>
                    ))}
                  </div>
                )}
                {picked && (
                  <div {...stylex.props(s.select, s.place(picked.x, picked.y))} onMouseDown={event => event.preventDefault()} onMouseUp={event => event.stopPropagation()}>
                    <Tap xstyle={s.selectTap} onClick={() => startThread(picked.messageId, picked.quote)}>
                      <Icon icon={MessageSquareIcon} size="sm" color="inherit" />
                      Comment
                    </Tap>
                  </div>
                )}
              </div>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={0} hasDivider={false}>
            <div {...stylex.props(s.dock)}>
              <div {...stylex.props(s.box)}>
                <textarea
                  rows={1}
                  aria-label="Message everyone"
                  placeholder="Ask Beacon. Everyone here sees it."
                  value={text}
                  onChange={event => setText(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      send();
                    }
                  }}
                  {...stylex.props(s.field)}
                />
                <IconButton label="Send" variant="primary" isDisabled={text.trim() === '' || isThinking} icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />} onClick={send} />
              </div>
            </div>
          </LayoutFooter>
        }
      />
      <ShareDialog isOpen={isShareOpen} onOpenChange={setShareOpen} access={access} onAccess={(id, role) => setAccess(access.map(entry => (entry.id === id ? {...entry, role} : entry)))} onInvite={() => setAccess([...access, {id: 'sam', role: 'comment'}])} />
    </div>
  );
}
`;export{e as default};