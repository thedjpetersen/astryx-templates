var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Cross-Platform Post Composer: write one post or a whole thread and see it in
 * the feed, on every network, while you type.
 *
 * Frame: LayoutHeader (mark, write / preview on phones, when, post) |
 * LayoutPanel start 268: drafts and what is lined up | LayoutContent: the thread
 * you are writing, one entry per post on a single line | LayoutPanel end 420:
 * the same thread inside a feed.
 *
 * Each network has its own limit. The ring on every post counts against the
 * tightest network that is switched on, so switching one off can turn a red
 * ring calm again. "Split" cuts a long post at a sentence and chains the rest.
 *
 * Responsive contract:
 * - >=1240px: drafts | writing | feed.
 * - 860-1239px: writing | feed 380; drafts move into a menu.
 * - <860px: writing or feed, one at a time, with a switch.
 *
 * Container policy: posts being written are rows on a line, not cards. The feed
 * is the only surface with its own background.
 *
 * Color policy: tokens plus one kiln orange. Pictures are drawn, scheme-locked
 * artwork, the way a photo would be.
 *
 * Fixture policy: fixed drafts and fixed times. No clocks, randomness, or
 * network assets.
 */

import {useLayoutEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {BarChart3Icon, CheckIcon, ChevronDownIcon, HeartIcon, ImageIcon, MessageCircleIcon, PlusIcon, Repeat2Icon, ScissorsIcon, SendIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type NetId = 'pulse' | 'loop' | 'commons';

interface Net {
  id: NetId;
  name: string;
  limit: number;
  handle: string;
}

const NETS: Net[] = [
  {id: 'pulse', name: 'Pulse', limit: 280, handle: '@inesmakes'},
  {id: 'loop', name: 'Loop', limit: 500, handle: 'ines.makes'},
  {id: 'commons', name: 'Commons', limit: 1000, handle: 'ines@clay.social'},
];

type Art = 'shelf' | 'kiln' | 'bowl' | 'glaze';

const ART: {id: Art; name: string; alt: string}[] = [
  {id: 'shelf', name: 'Shelf', alt: 'A shelf of new vases, still unglazed'},
  {id: 'kiln', name: 'Kiln', alt: 'The kiln door open, glowing orange inside'},
  {id: 'bowl', name: 'Bowl', alt: 'One blue bowl on a wooden table'},
  {id: 'glaze', name: 'Glaze tests', alt: 'Twelve small tiles, each a different glaze'},
];

interface Picture {
  id: string;
  art: Art;
  alt: string;
}

interface Post {
  id: string;
  text: string;
  pictures: Picture[];
  poll: string[] | null;
}

interface Draft {
  id: string;
  /** When it goes out, once lined up. */
  slot: string | null;
  isPosted: boolean;
  nets: NetId[];
  posts: Post[];
}

const DRAFTS: Draft[] = [
  {
    id: 'd1',
    slot: null,
    isPosted: false,
    nets: ['pulse', 'loop', 'commons'],
    posts: [
      {
        id: 'p1',
        text: 'I opened the kiln at six this morning and nothing had cracked.\\n\\nForty-one pieces, eleven weeks of work, and one very cold studio.',
        pictures: [
          {id: 'i1', art: 'kiln', alt: 'The kiln door open, glowing orange inside'},
          {id: 'i2', art: 'shelf', alt: ''},
        ],
        poll: null,
      },
      {
        id: 'p2',
        text: 'The blue is a new glaze. It took nineteen tests to get there, and for most of October it came out the color of pond water. What fixed it was cooling the kiln slower, about 50 degrees an hour, and leaving the door shut no matter how badly I wanted to look inside. I looked twice. You can tell which two.',
        pictures: [],
        poll: null,
      },
      {id: 'p3', text: 'The shop opens Saturday at 10. What should I put up first?', pictures: [], poll: ['The blue bowls', 'Tall vases', 'The two bad ones']},
    ],
  },
  {
    id: 'd2',
    slot: 'Tomorrow, 9:00 AM',
    isPosted: false,
    nets: ['loop'],
    posts: [{id: 'p4', text: 'Studio is open this weekend. Come and watch me drop something.', pictures: [{id: 'i3', art: 'bowl', alt: 'One blue bowl on a wooden table'}], poll: null}],
  },
  {
    id: 'd3',
    slot: 'Wednesday, 6:30 PM',
    isPosted: false,
    nets: ['pulse', 'loop'],
    posts: [{id: 'p5', text: 'Nineteen glaze tests, ranked from pond to sea.', pictures: [{id: 'i4', art: 'glaze', alt: 'Twelve small tiles, each a different glaze'}], poll: null}],
  },
  {
    id: 'd4',
    slot: null,
    isPosted: false,
    nets: ['commons'],
    posts: [{id: 'p6', text: 'Things nobody tells you about renting a kiln:', pictures: [], poll: null}],
  },
];

const SLOTS = [
  {when: 'Today, 6:30 PM', why: 'Most of your followers are on'},
  {when: 'Tomorrow, 9:00 AM', why: 'Already one post then'},
  {when: 'Saturday, 9:30 AM', why: 'Half an hour before the shop opens'},
];

const OTHERS = [
  {name: 'Oskar Brandt', handle: {pulse: '@oskarbuilds', loop: 'oskar.builds', commons: 'oskar@wood.social'}, time: '12m', text: 'Finished the bench. It wobbles. I am calling it a rocking bench.', tint: '#3F6C8E', likes: 212, replies: 31},
  {name: 'Mei Tanaka', handle: {pulse: '@meiprints', loop: 'mei.prints', commons: 'mei@ink.social'}, time: '40m', text: 'Somebody asked if my prints come in digital. They came from digital. We have gone full circle.', tint: '#8A4B7E', likes: 640, replies: 58},
];

// ============= TEXT =============

/** Counts characters the way people do, so an emoji is one. */
function lengthOf(text: string): number {
  return Array.from(text).length;
}

/** The first few whole words, for menus. */
function shorten(text: string): string {
  const line = text.split('\\n')[0];
  if (line.length <= 34) return line;
  const head = line.slice(0, 33);
  return \`\${head.slice(0, head.lastIndexOf(' ')).replace(/[.,:;]$/, '')}…\`;
}

/** Cut at the last sentence that fits, or the last word when none does. */
function splitText(text: string, limit: number): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (lengthOf(rest) > limit) {
    const head = Array.from(rest).slice(0, limit).join('');
    const stop = Math.max(head.lastIndexOf('. '), head.lastIndexOf('? '), head.lastIndexOf('! '), head.lastIndexOf('\\n'));
    const at = stop > limit * 0.35 ? stop + 1 : head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : limit;
    parts.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  return [...parts, rest];
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#C2461A, #FF9468)',
  '--color-text-accent': 'light-dark(#B03E15, #FF9468)',
  '--color-on-accent': 'light-dark(#FFFFFF, #34120A)',
  '--color-background-body': 'light-dark(#FFFFFF, #151413)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151413)',
  '--color-background-card': 'light-dark(#FFFFFF, #211F1E)',
  '--color-background-popover': 'light-dark(#FFFFFF, #262422)',
  '--color-text-secondary': 'light-dark(#6A625D, #ADA59F)',
  '--color-border': 'light-dark(#E6E1DD, #34302D)',
  '--sc-feed': 'light-dark(#F4F1EE, #0E0D0C)',
  '--sc-pick': 'light-dark(#F6EDE8, #2B2320)',
  '--sc-line': 'light-dark(#DDD6D1, #3D3835)',
  '--sc-near': 'light-dark(#A86400, #F5BC5C)',
  '--sc-over': 'light-dark(#C4202E, #FF8A8A)',
  '--sc-over-soft': 'light-dark(#FFDDDD, #54211F)',
  '--sc-like': 'light-dark(#D42F55, #FF7C99)',
} as CSSProperties;

const NO_DRAFTS = '@media (max-width: 1239px)';
const PHONE = '@media (max-width: 859px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(10px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, gap: 10, minHeight: 34},
  switcher: {order: 3, width: '100%'},
  brand: {display: 'flex', alignItems: 'center', gap: 11, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '21px', whiteSpace: 'nowrap'},

  // ---- drafts ----
  drafts: {paddingInline: 10, paddingBlock: 6},
  draftsHead: {margin: 0, marginBlockStart: 10, paddingInline: 12, paddingBlockStart: 6, paddingBlockEnd: 6, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  draftsHeadNext: {marginBlockStart: 18},
  draft: {
    display: 'block',
    width: '100%',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  draftOn: {backgroundColor: {default: 'var(--sc-pick)', ':hover': 'var(--sc-pick)'}},
  draftText: {display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden'},
  draftMeta: {display: 'block', marginBlockStart: 3, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- writing ----
  desk: {height: '100%', overflowY: 'auto'},
  deskIn: {maxWidth: 620, marginInline: 'auto', boxSizing: 'border-box', paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: {default: 22, [PHONE]: 14}, paddingBlockEnd: 80},
  nets: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockEnd: 22},
  net: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingInlineStart: 8,
    paddingInlineEnd: 13,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 19,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  netOn: {backgroundColor: {default: 'var(--sc-pick)', ':hover': 'var(--sc-pick)'}, borderColor: 'transparent', color: 'var(--color-text-primary)'},
  netLimit: {display: {default: 'inline', [PHONE]: 'none'}, color: 'var(--color-text-secondary)', fontSize: 13},
  netOff: {filter: 'grayscale(1)', opacity: 0.55},

  entry: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', columnGap: 14, position: 'relative', animationName: {default: arrive, [REDUCED]: 'none'}, animationDuration: '0.22s'},
  spine: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, paddingBlockEnd: 6},
  spineLine: {width: 2, flexGrow: 1, borderRadius: 1, backgroundColor: 'var(--sc-line)'},
  entryBody: {minWidth: 0, paddingBlockEnd: 20},
  entryTop: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 28},
  entryName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  entryAt: {fontSize: 14, color: 'var(--color-text-secondary)'},
  entryDrop: {marginInlineStart: 'auto'},

  field: {position: 'relative', marginBlockStart: 1},
  ghostText: {margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'break-word', color: 'transparent', pointerEvents: 'none', position: 'absolute', inset: 0},
  overText: {backgroundColor: 'var(--sc-over-soft)', borderRadius: 3},
  text: {fontSize: 17, lineHeight: '26px', fontFamily: 'inherit', letterSpacing: 0},
  input: {
    position: 'relative',
    display: 'block',
    width: '100%',
    minHeight: 26,
    boxSizing: 'border-box',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    resize: 'none',
    overflow: 'hidden',
    overflowWrap: 'break-word',
    backgroundColor: 'transparent',
    color: 'inherit',
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },

  tools: {display: 'flex', alignItems: 'center', gap: 2, marginBlockStart: 10, marginInlineStart: -8},
  toolsEnd: {marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 8},
  meter: {position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, fontSize: 12, fontWeight: 650},
  meterRing: {position: 'absolute', inset: 0, transform: 'rotate(-90deg)'},
  near: {color: 'var(--sc-near)'},
  over: {color: 'var(--sc-over)'},
  tightest: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  shots: {display: 'grid', gap: 6, marginBlockStart: 12},
  shot: {position: 'relative', overflow: 'hidden', borderRadius: 14, aspectRatio: '4 / 3', minWidth: 0},
  shotWide: {aspectRatio: '16 / 9'},
  shotX: {
    position: 'absolute',
    top: 8,
    insetInlineEnd: 8,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 30,
    height: 30,
    padding: 0,
    borderWidth: 0,
    borderRadius: 15,
    backgroundColor: {default: 'rgba(18, 12, 10, 0.66)', ':hover': 'rgba(18, 12, 10, 0.9)'},
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
  },
  alt: {
    position: 'absolute',
    bottom: 8,
    insetInlineStart: 8,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 28,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'rgba(18, 12, 10, 0.72)', ':hover': 'rgba(18, 12, 10, 0.92)'},
    color: '#FFFFFF',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
  },
  altMissing: {backgroundColor: {default: '#FFD9A3', ':hover': '#FFE4BD'}, color: '#4A2A00'},
  altBox: {display: 'flex', flexDirection: 'column', gap: 10, width: 280},

  pollEdit: {display: 'flex', flexDirection: 'column', gap: 6, marginBlockStart: 12},
  pollRow: {display: 'flex', alignItems: 'center', gap: 4},
  pollInput: {
    flexGrow: 1,
    minWidth: 0,
    height: 40,
    boxSizing: 'border-box',
    paddingInline: 13,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', ':focus': 'var(--color-accent)'},
    borderRadius: 11,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  pollFoot: {display: 'flex', gap: 4, marginInlineStart: -8},

  addRow: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', columnGap: 14, alignItems: 'center'},
  addDot: {display: 'flex', justifyContent: 'center'},
  addBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 36,
    justifySelf: 'start',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    fontFamily: 'inherit',
    fontSize: 16,
    cursor: 'pointer',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },

  note: {display: 'flex', alignItems: 'center', gap: 12, marginBlockEnd: 20, paddingBlock: 11, paddingInlineStart: 16, paddingInlineEnd: 10, borderRadius: 14, backgroundColor: 'var(--sc-pick)', fontSize: 15, lineHeight: '21px'},
  noteWords: {flexGrow: 1},

  // ---- feed ----
  feed: {display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--sc-feed)'},
  feedTop: {flexShrink: 0, paddingInline: 16, paddingBlockStart: 14, paddingBlockEnd: 12},
  feedScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: {default: 16, [PHONE]: 12}, paddingBlockEnd: 32, display: 'flex', flexDirection: 'column', gap: 10},
  feedCard: {borderRadius: 18, backgroundColor: 'var(--color-background-card)', paddingBlockStart: 14, paddingBlockEnd: 6, paddingInline: 14, flexShrink: 0},
  feedOther: {opacity: 0.62},
  fPost: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', columnGap: 11},
  fBody: {minWidth: 0, paddingBlockEnd: 8},
  fTop: {display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 14, lineHeight: '19px', whiteSpace: 'nowrap'},
  fName: {fontWeight: 650},
  fHandle: {color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis'},
  fTime: {marginInlineStart: 'auto', color: 'var(--color-text-secondary)'},
  fText: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '21px', whiteSpace: 'pre-wrap', overflowWrap: 'break-word'},
  fCut: {color: 'var(--sc-over)', fontWeight: 600},
  fShots: {display: 'grid', gap: 3, marginBlockStart: 9, borderRadius: 13, overflow: 'hidden'},
  fShot: {position: 'relative', aspectRatio: '1 / 1', minWidth: 0},
  fShotWide: {aspectRatio: '16 / 10'},
  fPoll: {display: 'flex', flexDirection: 'column', gap: 6, marginBlockStart: 10},
  fOpt: {
    position: 'relative',
    display: 'flex',
    justifyContent: 'space-between',
    width: '100%',
    overflow: 'hidden',
    paddingBlock: 8,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  fOptFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, backgroundColor: 'var(--sc-pick)', transitionProperty: 'width', transitionDuration: '0.4s'},
  fOptText: {position: 'relative'},
  acts: {display: 'flex', gap: 18, marginBlockStart: 4, marginInlineStart: -6},
  act: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  actLiked: {color: 'var(--sc-like)'},
  feedOff: {marginBlock: 'auto', paddingInline: 32, textAlign: 'center', fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  // ---- when ----
  when: {display: 'flex', flexDirection: 'column', gap: 2, width: 288},
  slot: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    paddingBlock: 9,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  slotWords: {flexGrow: 1},
  slotWhy: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  face: {display: 'block', flexShrink: 0, borderRadius: '50%'},
  art: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
});

// ============= ART =============

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="30" height="30" rx="8" fill="#C2461A" />
      <path d="M10 8h10M11.5 8c0 3-4 4.5-4 9 0 3.5 2.5 5.5 7.5 5.5s7.5-2 7.5-5.5c0-4.5-4-6-4-9" fill="none" stroke="#FFF3EC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 16.5c2.5 1.6 4.7 1.6 7 0s4.5-1.6 7 0" fill="none" stroke="#FFC4A3" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Ines, drawn. */
function Ines({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(s.face)}>
      <rect width="40" height="40" fill="#F2C9A8" />
      <path d="M6 42c0-9 6-13 14-13s14 4 14 13Z" fill="#2F5D62" />
      <path d="M15.5 25h9v6c0 2.5-9 2.5-9 0Z" fill="#8A5232" />
      <circle cx="20" cy="6.5" r="4.5" fill="#2A1A14" />
      <path d="M10.5 19c-1-8 4-12 9.5-12s10.5 4 9.5 12l-2-3c-5 0-9-1-10.5-3-1 2-3.5 3-4.5 3.5Z" fill="#2A1A14" />
      <path d="M12 17.5c.5-2 3.5-2 4.8-4.3 2 2 6 2.8 10.7 3 .5 7-3 12-7.5 12s-8-4-8-10.7Z" fill="#A8653F" />
      <circle cx="17" cy="20" r="1" fill="#2A1A14" />
      <circle cx="23.2" cy="20" r="1" fill="#2A1A14" />
      <path d="M17.5 24.2c1.5 1.3 3.5 1.3 5 0" fill="none" stroke="#5C2E1B" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="11.8" cy="23" r="1.2" fill="#F6B73C" />
      <circle cx="28.2" cy="23" r="1.2" fill="#F6B73C" />
    </svg>
  );
}

function Initial({name, tint}: {name: string; tint: string}) {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" {...stylex.props(s.face)}>
      <rect width="36" height="36" fill={tint} />
      <text x="18" y="23" textAnchor="middle" fontSize="14" fontWeight="650" fill="#FFFFFF" fontFamily="var(--font-family-body)">
        {name[0]}
      </text>
    </svg>
  );
}

function NetGlyph({id, size = 22}: {id: NetId; size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true" style={{flexShrink: 0}}>
      {id === 'pulse' && (
        <>
          <circle cx="11" cy="11" r="11" fill="#3557D6" />
          <path d="M4.5 11.5h3l2-5 3 9.5 2-4.5h3" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {id === 'loop' && (
        <>
          <circle cx="11" cy="11" r="11" fill="#453E3A" />
          <path d="M8 14.5a3.5 3.5 0 1 1 3-5.3 3.5 3.5 0 1 1 0 3.6" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {id === 'commons' && (
        <>
          <circle cx="11" cy="11" r="11" fill="#2D7A56" />
          <circle cx="11" cy="7" r="2" fill="#FFFFFF" />
          <circle cx="7" cy="14" r="2" fill="#FFFFFF" />
          <circle cx="15" cy="14" r="2" fill="#FFFFFF" />
          <path d="M11 7 7 14h8Z" fill="none" stroke="#FFFFFF" strokeWidth="1.3" />
        </>
      )}
    </svg>
  );
}

const TILE_INKS = ['#7C8B6A', '#6B8A83', '#4F8592', '#3A7CA0', '#8F9A74', '#5C8F8D', '#3F86A3', '#2E6FA8', '#A39B72', '#4B7F86', '#3A74A6', '#1F5CA8'];

function Artwork({art, alt}: {art: Art; alt: string}) {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} {...stylex.props(s.art)}>
      {art === 'kiln' && (
        <>
          <defs>
            <radialGradient id="sc-heat" cx="0.5" cy="0.6" r="0.62">
              <stop offset="0" stopColor="#FFF1B8" />
              <stop offset="0.35" stopColor="#FFB347" />
              <stop offset="0.75" stopColor="#E3561C" />
              <stop offset="1" stopColor="#7A1F0C" />
            </radialGradient>
          </defs>
          <rect width="400" height="300" fill="#2A1C1A" />
          <rect x="62" y="24" width="276" height="260" rx="12" fill="#4A322C" />
          <rect x="92" y="50" width="216" height="208" rx="6" fill="url(#sc-heat)" />
          <path d="M92 158h216" stroke="#6E2410" strokeWidth="7" />
          <path d="M92 256h216" stroke="#6E2410" strokeWidth="7" />
          <g fill="#8E2C10">
            <path d="M118 154c-9-14-9-30 0-42l-3-16h26l-3 16c9 12 9 28 0 42Z" />
            <path d="M168 154c-12 0-19-14-20-32h56c-1 18-8 32-20 32Z" />
            <path d="M232 154c-13-16-10-38 0-52l-2-22h20l-2 22c10 14 13 36 0 52Z" />
            <path d="M270 154c-7-9-7-22 0-30h20c7 8 7 21 0 30Z" />
          </g>
          <g fill="#7A230C">
            <path d="M122 252c-13-18-9-44 2-58l-3-14h24l-3 14c11 14 15 40 2 58Z" />
            <path d="M186 252c-14 0-23-13-24-30h70c-1 17-10 30-24 30Z" />
            <path d="M256 252c-9-13-9-34 0-46l-2-14h28l-2 14c9 12 9 33 0 46Z" />
          </g>
          <path d="M338 60h34v196h-34Z" fill="#38241F" />
          <circle cx="350" cy="158" r="6" fill="#B08A6A" />
        </>
      )}
      {art === 'shelf' && (
        <>
          <rect width="400" height="300" fill="#E7D9CB" />
          <path d="M0 0h400v84H0Z" fill="#EFE4D8" />
          <path d="M290 0 400 0 400 220Z" fill="#F8F0E6" opacity="0.8" />
          <rect y="136" width="400" height="12" fill="#A9774E" />
          <rect y="268" width="400" height="12" fill="#A9774E" />
          <rect y="148" width="400" height="6" fill="#C9B5A2" />
          <g fill="#C98B66">
            <path d="M42 136c-14-22-10-48 2-64l-4-26h34l-4 26c12 16 16 42 2 64Z" />
            <path d="M176 136c-16-20-14-44 0-58l-2-10h32l-2 10c14 14 16 38 0 58Z" fill="#B67450" />
            <path d="M320 136c-12-18-10-52 2-66l-2-40h22l-2 40c12 14 14 48 2 66Z" />
          </g>
          <g fill="#E9CDB6">
            <path d="M100 136c-14 0-22-16-23-36h64c-1 20-9 36-23 36Z" />
            <path d="M246 136c-18 0-28-18-30-42h84c-2 24-12 42-30 42Z" />
          </g>
          <g fill="#D9A27F">
            <path d="M58 268c-20-24-16-56 4-74l-2-16h40l-2 16c20 18 24 50 4 74Z" fill="#F0DAC7" />
            <path d="M150 268c-10-16-10-60 0-76l-2-20h30l-2 20c10 16 10 60 0 76Z" />
            <path d="M234 268c-22 0-34-20-36-48h100c-2 28-14 48-36 48Z" fill="#B67450" />
            <path d="M326 268c-14-20-12-46 0-62l-2-14h38l-2 14c12 16 14 42 0 62Z" fill="#F0DAC7" />
          </g>
        </>
      )}
      {art === 'bowl' && (
        <>
          <rect width="400" height="300" fill="#DCE5E4" />
          <rect y="188" width="400" height="112" fill="#B98659" />
          <path d="M0 212h400M0 246h400M0 280h400" stroke="#A4744A" strokeWidth="2" />
          <ellipse cx="204" cy="236" rx="96" ry="13" fill="#8A5E39" opacity="0.6" />
          <path d="M96 124c4 66 44 108 104 108s100-42 104-108Z" fill="#2C66A6" />
          <path d="M96 124c4 66 44 108 104 108-46-14-70-54-74-108Z" fill="#4C8AC4" />
          <ellipse cx="200" cy="124" rx="104" ry="25" fill="#7FB4DB" />
          <ellipse cx="200" cy="129" rx="90" ry="18" fill="#1E4F8A" />
          <path d="M100 138c30 16 60 6 96 14s70-6 104-14" fill="none" stroke="#C7E3F2" strokeWidth="3" opacity="0.7" />
        </>
      )}
      {art === 'glaze' && (
        <>
          <rect width="400" height="300" fill="#F0E9E0" />
          {TILE_INKS.map((ink, index) => (
            <g key={ink} transform={\`translate(\${44 + (index % 4) * 82} \${36 + Math.floor(index / 4) * 80})\`}>
              <rect width="66" height="66" rx="5" fill="#C99D7B" />
              <path d="M0 5a5 5 0 0 1 5-5h56a5 5 0 0 1 5 5v43c-10 6-20-3-32 2s-24 4-34-1Z" fill={ink} />
              <path d="M8 8h18" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

// ============= WRITING =============

function MeterRing({used, limit}: {used: number; limit: number}) {
  const left = limit - used;
  const isOver = left < 0;
  const isNear = !isOver && left <= limit * 0.12;
  const round = 2 * Math.PI * 14;
  const ink = isOver ? 'var(--sc-over)' : isNear ? 'var(--sc-near)' : 'var(--color-accent)';
  return (
    <span {...stylex.props(s.meter, isNear && s.near, isOver && s.over)} role="status" aria-label={isOver ? \`\${-left} characters too many\` : \`\${left} characters left\`}>
      <svg viewBox="0 0 34 34" aria-hidden="true" {...stylex.props(s.meterRing)}>
        <circle cx="17" cy="17" r="14" fill="none" stroke="var(--sc-line)" strokeWidth="3" />
        <circle cx="17" cy="17" r="14" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" strokeDasharray={round} strokeDashoffset={round * (1 - Math.min(used / limit, 1))} opacity={used === 0 ? 0 : 1} />
      </svg>
      {isNear || isOver ? left : ''}
    </span>
  );
}

interface EntryProps {
  post: Post;
  index: number;
  count: number;
  limit: number;
  tightest: string;
  isLocked: boolean;
  onChange: (change: Partial<Post>) => void;
  onRemove: () => void;
  onSplit: () => void;
}

function Entry({post, index, count, limit, tightest, isLocked, onChange, onRemove, onSplit}: EntryProps) {
  const box = useRef<HTMLTextAreaElement>(null);
  const used = lengthOf(post.text);
  const isOver = used > limit;
  const letters = Array.from(post.text);
  const unused = ART.filter(art => !post.pictures.some(picture => picture.art === art.id));

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const fit = () => {
      el.style.height = '0px';
      el.style.height = \`\${el.scrollHeight}px\`;
    };
    fit();
    let lastWidth = el.clientWidth;
    const watcher = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width !== lastWidth) {
        lastWidth = entry.contentRect.width;
        fit();
      }
    });
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [post.text]);

  const setPicture = (id: string, alt: string) => onChange({pictures: post.pictures.map(picture => (picture.id === id ? {...picture, alt} : picture))});

  return (
    <li {...stylex.props(s.entry)}>
      <div {...stylex.props(s.spine)}>
        <Ines size={40} />
        <span {...stylex.props(s.spineLine)} />
      </div>
      <div {...stylex.props(s.entryBody)}>
        <div {...stylex.props(s.entryTop)}>
          <span {...stylex.props(s.entryName)}>Ines Okafor</span>
          {count > 1 && (
            <span {...stylex.props(s.entryAt)}>
              {index + 1} of {count}
            </span>
          )}
          {count > 1 && !isLocked && (
            <span {...stylex.props(s.entryDrop)}>
              <IconButton label={\`Remove post \${index + 1}\`} size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onRemove} />
            </span>
          )}
        </div>
        <div {...stylex.props(s.field)}>
          {isOver && (
            <p aria-hidden="true" {...stylex.props(s.text, s.ghostText)}>
              {letters.slice(0, limit).join('')}
              <mark {...stylex.props(s.overText)} style={{color: 'transparent'}}>
                {letters.slice(limit).join('')}
              </mark>
            </p>
          )}
          <textarea
            ref={box}
            rows={1}
            readOnly={isLocked}
            value={post.text}
            aria-label={\`Post \${index + 1}\`}
            placeholder={index === 0 ? 'What came out of the kiln?' : 'Add more'}
            onChange={event => onChange({text: event.target.value})}
            {...stylex.props(s.text, s.input)}
          />
        </div>

        {post.pictures.length > 0 && (
          <div {...stylex.props(s.shots)} style={{gridTemplateColumns: post.pictures.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)'}}>
            {post.pictures.map((picture, at) => (
              <div key={picture.id} {...stylex.props(s.shot, (post.pictures.length === 1 || (post.pictures.length === 3 && at === 2)) && s.shotWide)} style={post.pictures.length === 3 && at === 2 ? {gridColumn: '1 / -1'} : undefined}>
                <Artwork art={picture.art} alt={picture.alt} />
                {!isLocked && (
                  <>
                    <button type="button" aria-label="Remove picture" onClick={() => onChange({pictures: post.pictures.filter(other => other.id !== picture.id)})} {...stylex.props(s.shotX)}>
                      <Icon icon={XIcon} size="sm" color="inherit" />
                    </button>
                    <Popover
                      label="Picture description"
                      placement="below"
                      alignment="start"
                      content={
                        <div {...stylex.props(s.altBox)}>
                          <TextArea label="Describe it for people who cannot see it" value={picture.alt} rows={3} width="100%" onChange={value => setPicture(picture.id, value)} />
                          {!picture.alt && <Button label="Use a suggestion" variant="secondary" onClick={() => setPicture(picture.id, ART.find(art => art.id === picture.art)?.alt ?? '')} />}
                        </div>
                      }>
                      {trigger => (
                        <button type="button" {...trigger} {...stylex.props(s.alt, !picture.alt && s.altMissing)}>
                          {picture.alt ? (
                            <>
                              <Icon icon={CheckIcon} size="xsm" color="inherit" />
                              Described
                            </>
                          ) : (
                            'Describe'
                          )}
                        </button>
                      )}
                    </Popover>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {post.poll && (
          <div {...stylex.props(s.pollEdit)}>
            {post.poll.map((option, at) => (
              <div key={at} {...stylex.props(s.pollRow)}>
                <input
                  value={option}
                  maxLength={25}
                  readOnly={isLocked}
                  aria-label={\`Poll choice \${at + 1}\`}
                  placeholder={\`Choice \${at + 1}\`}
                  onChange={event => onChange({poll: post.poll?.map((other, i) => (i === at ? event.target.value : other)) ?? null})}
                  {...stylex.props(s.pollInput)}
                />
                {!isLocked && (post.poll?.length ?? 0) > 2 && <IconButton label={\`Remove choice \${at + 1}\`} variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onChange({poll: post.poll?.filter((_, i) => i !== at) ?? null})} />}
              </div>
            ))}
            {!isLocked && (
              <div {...stylex.props(s.pollFoot)}>
                {post.poll.length < 4 && <Button label="Add a choice" variant="ghost" onClick={() => onChange({poll: [...(post.poll ?? []), '']})} />}
                <Button label="Remove poll" variant="ghost" onClick={() => onChange({poll: null})} />
              </div>
            )}
          </div>
        )}

        {!isLocked && (
          <div {...stylex.props(s.tools)}>
            {!post.poll && post.pictures.length < 3 && (
              <DropdownMenu
                button={{label: 'Add a picture', variant: 'ghost', isIconOnly: true, icon: <Icon icon={ImageIcon} size="sm" />}}
                hasChevron={false}
                items={unused.map(art => ({label: art.name, onClick: () => onChange({pictures: [...post.pictures, {id: \`\${post.id}-\${art.id}\`, art: art.id, alt: ''}]})}))}
              />
            )}
            {!post.poll && post.pictures.length === 0 && <IconButton label="Add a poll" variant="ghost" icon={<Icon icon={BarChart3Icon} size="sm" />} onClick={() => onChange({poll: ['', '']})} />}
            <span {...stylex.props(s.toolsEnd)}>
              {isOver && <span {...stylex.props(s.tightest)}>Too long for {tightest}</span>}
              {isOver && <Button label="Split" variant="secondary" icon={<Icon icon={ScissorsIcon} size="sm" />} onClick={onSplit} />}
              <MeterRing used={used} limit={limit} />
            </span>
          </div>
        )}
      </div>
    </li>
  );
}

// ============= FEED =============

interface ActsProps {
  id: string;
  likes: number;
  replies: number;
  liked: string[];
  onLike: (id: string) => void;
}

function FeedActs({id, likes, replies, liked, onLike}: ActsProps) {
  const isLiked = liked.includes(id);
  return (
    <div {...stylex.props(s.acts)}>
      <button type="button" aria-label="Like" aria-pressed={isLiked} onClick={() => onLike(id)} {...stylex.props(s.act, isLiked && s.actLiked)}>
        <Icon icon={HeartIcon} size="sm" color="inherit" fill={isLiked ? 'currentColor' : 'none'} />
        {likes + (isLiked ? 1 : 0) || ''}
      </button>
      <span {...stylex.props(s.act)} style={{cursor: 'default'}}>
        <Icon icon={MessageCircleIcon} size="sm" color="inherit" />
        {replies || ''}
      </span>
      <span {...stylex.props(s.act)} style={{cursor: 'default'}}>
        <Icon icon={Repeat2Icon} size="sm" color="inherit" />
      </span>
      <span {...stylex.props(s.act)} style={{cursor: 'default'}}>
        <Icon icon={SendIcon} size="sm" color="inherit" />
      </span>
    </div>
  );
}

// ============= PAGE =============

export default function SocialPostComposer() {
  const isPhone = useMediaQuery('(max-width: 859px)');
  const hasDrafts = useMediaQuery('(min-width: 1240px)');
  const [drafts, setDrafts] = useState(DRAFTS);
  const [draftId, setDraftId] = useState('d1');
  const [shown, setShown] = useState<NetId>('loop');
  const [pane, setPane] = useState<'write' | 'feed'>('write');
  const [liked, setLiked] = useState<string[]>([]);
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [isWhenOpen, setIsWhenOpen] = useState(false);
  const serial = useRef(20);

  const draft = drafts.find(item => item.id === draftId) ?? drafts[0];
  const isLocked = draft.isPosted || draft.slot !== null;
  const onNets = NETS.filter(net => draft.nets.includes(net.id));
  const tight = onNets.reduce((least, net) => (net.limit < least.limit ? net : least), onNets[0] ?? NETS[2]);
  const isAnyOver = draft.posts.some(post => lengthOf(post.text) > tight.limit);
  const isBlank = draft.posts.some(post => !post.text.trim() && post.pictures.length === 0);
  const canPost = onNets.length > 0 && !isAnyOver && !isBlank;

  const patch = (change: Partial<Draft>) => setDrafts(list => list.map(item => (item.id === draft.id ? {...item, ...change} : item)));
  const patchPost = (id: string, change: Partial<Post>) => patch({posts: draft.posts.map(post => (post.id === id ? {...post, ...change} : post))});
  const newId = () => {
    serial.current += 1;
    return \`n\${serial.current}\`;
  };

  const split = (id: string) =>
    patch({
      posts: draft.posts.flatMap(post => {
        if (post.id !== id) return [post];
        const parts = splitText(post.text, tight.limit);
        return parts.map((text, at) => (at === 0 ? {...post, text} : {id: newId(), text, pictures: [], poll: null}));
      }),
    });

  const startDraft = () => {
    const id = newId();
    setDrafts(list => [{id, slot: null, isPosted: false, nets: ['loop'], posts: [{id: newId(), text: '', pictures: [], poll: null}]}, ...list]);
    setDraftId(id);
  };

  const toggleNet = (id: NetId) => {
    const isOn = draft.nets.includes(id);
    patch({nets: isOn ? draft.nets.filter(net => net !== id) : [...draft.nets, id]});
    if (!isOn) setShown(id);
    else if (shown === id) setShown(draft.nets.find(net => net !== id) ?? id);
  };

  const feedNet = NETS.find(net => net.id === (draft.nets.includes(shown) ? shown : (draft.nets[0] ?? shown))) ?? NETS[1];
  const postLabel = draft.posts.length > 1 ? \`Post all \${draft.posts.length}\` : 'Post';

  const lists = [
    {name: 'Drafts', items: drafts.filter(item => !item.slot && !item.isPosted)},
    {name: 'Lined up', items: drafts.filter(item => item.slot && !item.isPosted)},
    {name: 'Posted', items: drafts.filter(item => item.isPosted)},
  ].filter(list => list.items.length > 0);

  const firstWords = (item: Draft) => item.posts[0].text.trim() || 'Nothing written yet';

  const writing = (
    <div {...stylex.props(s.desk)}>
      <div {...stylex.props(s.deskIn)}>
        <div {...stylex.props(s.nets)} role="group" aria-label="Post to">
          {NETS.map(net => {
            const isOn = draft.nets.includes(net.id);
            return (
              <button key={net.id} type="button" aria-pressed={isOn} disabled={isLocked} onClick={() => toggleNet(net.id)} {...stylex.props(s.net, isOn && s.netOn)}>
                <span {...stylex.props(!isOn && s.netOff)} style={{display: 'inline-flex'}}>
                  <NetGlyph id={net.id} />
                </span>
                {net.name}
                <span {...stylex.props(s.netLimit)}>{net.limit}</span>
              </button>
            );
          })}
        </div>

        {isLocked && (
          <div {...stylex.props(s.note)} role="status">
            <span {...stylex.props(s.noteWords)}>{draft.isPosted ? \`Posted to \${onNets.map(net => net.name).join(', ')}\` : \`Goes out \${draft.slot}\`}</span>
            <Button label={draft.isPosted ? 'Take it back' : 'Change it'} variant="secondary" onClick={() => patch({slot: null, isPosted: false})} />
          </div>
        )}

        <ol style={{margin: 0, padding: 0, listStyle: 'none'}}>
          {draft.posts.map((post, index) => (
            <Entry
              key={post.id}
              post={post}
              index={index}
              count={draft.posts.length}
              limit={tight.limit}
              tightest={tight.name}
              isLocked={isLocked}
              onChange={change => patchPost(post.id, change)}
              onRemove={() => patch({posts: draft.posts.filter(other => other.id !== post.id)})}
              onSplit={() => split(post.id)}
            />
          ))}
        </ol>
        {!isLocked && (
          <div {...stylex.props(s.addRow)}>
            <span {...stylex.props(s.addDot)} style={{opacity: 0.45}}>
              <Ines size={24} />
            </span>
            <button type="button" onClick={() => patch({posts: [...draft.posts, {id: newId(), text: '', pictures: [], poll: null}]})} {...stylex.props(s.addBtn)}>
              Add to the thread
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const feed = (
    <div {...stylex.props(s.feed)}>
      <div {...stylex.props(s.feedTop)}>
        {onNets.length > 1 && (
          <SegmentedControl label="Network" layout="fill" value={feedNet.id} onChange={value => setShown(value as NetId)}>
            {onNets.map(net => (
              <SegmentedControlItem key={net.id} value={net.id} label={net.name} />
            ))}
          </SegmentedControl>
        )}
      </div>
      {onNets.length === 0 ? (
        <p {...stylex.props(s.feedOff)}>Pick at least one network to see your post there.</p>
      ) : (
        <div {...stylex.props(s.feedScroll)}>
          <article {...stylex.props(s.feedCard)}>
            {draft.posts.map((post, index) => {
              const letters = Array.from(post.text);
              const isCut = letters.length > feedNet.limit;
              const picked = votes[post.id];
              const shares = [46, 23, 31, 0];
              return (
                <div key={post.id} {...stylex.props(s.fPost)}>
                  <div {...stylex.props(s.spine)}>
                    <Ines size={36} />
                    {index < draft.posts.length - 1 && <span {...stylex.props(s.spineLine)} />}
                  </div>
                  <div {...stylex.props(s.fBody)}>
                    <div {...stylex.props(s.fTop)}>
                      <span {...stylex.props(s.fName)}>Ines Okafor</span>
                      <span {...stylex.props(s.fHandle)}>{feedNet.handle}</span>
                      <span {...stylex.props(s.fTime)}>now</span>
                    </div>
                    <p {...stylex.props(s.fText)}>
                      {isCut ? letters.slice(0, feedNet.limit).join('') : post.text}
                      {isCut && <span {...stylex.props(s.fCut)}>… cut off here</span>}
                    </p>
                    {post.pictures.length > 0 && (
                      <div {...stylex.props(s.fShots)} style={{gridTemplateColumns: post.pictures.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)'}}>
                        {post.pictures.map((picture, at) => (
                          <div key={picture.id} {...stylex.props(s.fShot, (post.pictures.length === 1 || at === 2) && s.fShotWide)} style={at === 2 ? {gridColumn: '1 / -1'} : undefined}>
                            <Artwork art={picture.art} alt={picture.alt} />
                          </div>
                        ))}
                      </div>
                    )}
                    {post.poll && (
                      <div {...stylex.props(s.fPoll)}>
                        {post.poll.map((option, at) => (
                          <button key={at} type="button" aria-pressed={picked === at} onClick={() => setVotes(map => ({...map, [post.id]: at}))} {...stylex.props(s.fOpt)}>
                            <span {...stylex.props(s.fOptFill)} style={{width: picked === undefined ? '0%' : \`\${shares[at]}%\`}} />
                            <span {...stylex.props(s.fOptText)} style={{fontWeight: picked === at ? 650 : undefined}}>
                              {option || \`Choice \${at + 1}\`}
                            </span>
                            {picked !== undefined && <span {...stylex.props(s.fOptText)}>{shares[at]}%</span>}
                          </button>
                        ))}
                      </div>
                    )}
                    <FeedActs id={post.id} likes={0} replies={0} liked={liked} onLike={id => setLiked(list => (list.includes(id) ? list.filter(other => other !== id) : [...list, id]))} />
                  </div>
                </div>
              );
            })}
          </article>
          {OTHERS.map(other => (
            <article key={other.name} {...stylex.props(s.feedCard, s.feedOther)}>
              <div {...stylex.props(s.fPost)}>
                <Initial name={other.name} tint={other.tint} />
                <div {...stylex.props(s.fBody)}>
                  <div {...stylex.props(s.fTop)}>
                    <span {...stylex.props(s.fName)}>{other.name}</span>
                    <span {...stylex.props(s.fHandle)}>{other.handle[feedNet.id]}</span>
                    <span {...stylex.props(s.fTime)}>{other.time}</span>
                  </div>
                  <p {...stylex.props(s.fText)}>{other.text}</p>
                  <FeedActs id={other.name} likes={other.likes} replies={other.replies} liked={liked} onLike={id => setLiked(list => (list.includes(id) ? list.filter(item => item !== id) : [...list, id]))} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                {!isPhone && (
                  <Heading level={1} xstyle={s.brandName}>
                    Kilnside
                  </Heading>
                )}
                {!hasDrafts && (
                  <DropdownMenu
                    button={{label: 'Drafts', variant: 'ghost'}}
                    menuWidth={300}
                    items={[{label: 'New draft', icon: <Icon icon={PlusIcon} size="sm" />, onClick: startDraft}, {type: 'divider' as const}, ...drafts.map(item => ({label: shorten(firstWords(item)), description: item.isPosted ? 'Posted' : (item.slot ?? 'Draft'), onClick: () => setDraftId(item.id)}))]}
                  />
                )}
              </div>
              {isPhone && (
                <div {...stylex.props(s.switcher)}>
                  <SegmentedControl label="View" layout="fill" value={pane} onChange={value => setPane(value as 'write' | 'feed')}>
                    <SegmentedControlItem value="write" label="Write" />
                    <SegmentedControlItem value="feed" label="Feed" />
                  </SegmentedControl>
                </div>
              )}
              {!isLocked && (
                <Popover
                  label="Post later"
                  isOpen={isWhenOpen}
                  onOpenChange={setIsWhenOpen}
                  placement="below"
                  alignment="end"
                  padding={2}
                  content={
                    <div {...stylex.props(s.when)}>
                      {SLOTS.map(slot => (
                        <button
                          key={slot.when}
                          type="button"
                          onClick={() => {
                            patch({slot: slot.when});
                            setIsWhenOpen(false);
                          }}
                          {...stylex.props(s.slot)}>
                          <span {...stylex.props(s.slotWords)}>
                            {slot.when}
                            <span {...stylex.props(s.slotWhy)}>{slot.why}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  }>
                  <Button label="Later" variant="ghost" isDisabled={!canPost} endContent={<Icon icon={ChevronDownIcon} size="sm" />} />
                </Popover>
              )}
              <Button label={draft.isPosted ? 'Posted' : draft.slot ? 'Post now' : postLabel} variant="primary" isDisabled={!canPost || draft.isPosted} onClick={() => patch({isPosted: true, slot: null})} />
            </div>
          </LayoutHeader>
        }
        start={
          hasDrafts ? (
            <LayoutPanel width={268} padding={0} hasDivider label="Drafts">
              <nav {...stylex.props(s.drafts)}>
                <Button label="New draft" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={startDraft} />
                {lists.map((list, at) => (
                  <section key={list.name}>
                    <h2 {...stylex.props(s.draftsHead, at > 0 && s.draftsHeadNext)}>{list.name}</h2>
                    {list.items.map(item => (
                      <button key={item.id} type="button" aria-current={item.id === draft.id ? 'true' : undefined} onClick={() => setDraftId(item.id)} {...stylex.props(s.draft, item.id === draft.id && s.draftOn)}>
                        <span {...stylex.props(s.draftText)}>{firstWords(item)}</span>
                        <span {...stylex.props(s.draftMeta)}>{item.slot ?? (item.posts.length > 1 ? \`\${item.posts.length} posts\` : '1 post')}</span>
                      </button>
                    ))}
                  </section>
                ))}
              </nav>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            {isPhone && pane === 'feed' ? feed : writing}
          </LayoutContent>
        }
        end={
          isPhone ? undefined : (
            <LayoutPanel width={hasDrafts ? 420 : 380} padding={0} isScrollable={false} label="In the feed">
              {feed}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};