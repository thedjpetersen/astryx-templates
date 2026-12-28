var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Threaded Forum Topic: one question about bread, its best answer, and the
 * argument underneath.
 *
 * Frame: LayoutHeader (mark, board, follow) | LayoutContent: the topic and its
 * reply tree 740, and beside it a map of the whole thread that scrolls along.
 *
 * Every reply hangs off its parent on a drawn rail. Press a rail to fold that
 * branch, and point at one to see exactly what it holds. The map has one bar per
 * reply, indented the same way, with a frame around the part on screen.
 *
 * Votes are live, sorting reorders every group of siblings, and a new reply
 * lands in its own branch.
 *
 * Responsive contract:
 * - >=1100px: topic | map and people 264.
 * - <1100px: the map goes and people become a row above the replies.
 * - <=640px: indents shrink from 36 to 20 so the fourth level stays readable.
 *
 * Container policy: replies are text on rails. Only the best answer is boxed.
 *
 * Color policy: tokens plus blueberry for what you did and green for the answer.
 *
 * Fixture policy: fixed posts with ages in minutes. No clocks, randomness, or
 * network assets.
 */

import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {BellIcon, BellRingIcon, BookmarkIcon, CheckIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

type Sort = 'best' | 'new' | 'old';

interface Person {
  name: string;
  tint: string;
  note?: string;
}

const PEOPLE: Record<string, Person> = {
  wren: {name: 'Wren', tint: '#B4543A', note: 'Asked this'},
  halima: {name: 'Halima B', tint: '#2F6F57', note: 'Bakes for a living'},
  otto: {name: 'otto_rye', tint: '#7A5A1E'},
  june: {name: 'June Park', tint: '#8A4B86'},
  dev: {name: 'Dev', tint: '#3A6A9C', note: 'Moderator'},
  sana: {name: 'Sana', tint: '#A33D5E'},
  bram: {name: 'Bram', tint: '#4F6D2F'},
  you: {name: 'You', tint: '#4250B5'},
};

interface Reply {
  id: string;
  who: string;
  /** Minutes ago. */
  age: number;
  votes: number;
  body: string[];
  kids: Reply[];
}

const TOPIC = {
  title: 'My loaf rises beautifully, then goes flat the moment I tip it out. Why?',
  body: [
    'Same recipe four weekends in a row. It doubles in the bowl, looks great in the basket, and then spreads like a pancake when I turn it onto the tray. It still tastes good. It just looks like someone sat on it.',
    '500g strong white, 375g water, 100g starter, 10g salt. Five hours on the counter at about 25°C, shape, then two hours in the basket. Oven at 240°C with a pot of water.',
  ],
  age: 1640,
  votes: 184,
};

const BEST = 'r1';

const REPLIES: Reply[] = [
  {
    id: 'r1',
    who: 'halima',
    age: 1580,
    votes: 213,
    body: [
      'It is overproofed, and it happens in the basket, not the bowl. By the time you tip it out, the dough has already used up most of its strength.',
      'Put the basket in the fridge overnight instead of leaving it out for two hours. Then press a floured finger in: if the dent fills back slowly and not quite all the way, bake it. If it stays put, you waited too long. Bake straight from the fridge. Cold dough holds its shape while you score it.',
    ],
    kids: [
      {
        id: 'r2',
        who: 'wren',
        age: 220,
        votes: 96,
        body: ['It worked. Eleven hours in the fridge, straight into the oven, and it went UP. I may have shouted. Marking this as the answer.'],
        kids: [
          {id: 'r3', who: 'june', age: 190, votes: 41, body: ['Picture or it did not happen'], kids: [{id: 'r4', who: 'wren', age: 176, votes: 58, body: ['We ate it.'], kids: []}]},
          {id: 'r5', who: 'halima', age: 160, votes: 34, body: ['Good. Now change one thing at a time and write it down.'], kids: []},
        ],
      },
      {
        id: 'r6',
        who: 'bram',
        age: 1490,
        votes: 27,
        body: ['Does the fridge trick work with rye in it? Mine turns to soup.'],
        kids: [
          {id: 'r7', who: 'otto', age: 1450, votes: 39, body: ['Up to about 20% rye, yes. Past that it ferments faster than the fridge can slow it down. Cut the time in half and use a tin.'], kids: []},
        ],
      },
    ],
  },
  {
    id: 'r8',
    who: 'otto',
    age: 1555,
    votes: 72,
    body: ['75% water is a lot when you are still learning to shape. Drop to 340g until you get a loaf that stands up, then add it back 10g at a time.'],
    kids: [
      {
        id: 'r9',
        who: 'sana',
        age: 1530,
        votes: 18,
        body: ['Less water, sure, but the same flour goes further in the UK than in the US. Strong white here is around 12% protein. Check the bag before you change the recipe.'],
        kids: [{id: 'r10', who: 'otto', age: 1512, votes: 23, body: ['Fair. I always forget not everyone buys flour by the sack.'], kids: []}],
      },
      {id: 'r11', who: 'wren', age: 1400, votes: 9, body: ['The bag says 11.8%. Trying 350g next weekend either way.'], kids: []},
    ],
  },
  {
    id: 'r12',
    who: 'june',
    age: 1320,
    votes: 44,
    body: ['Nobody has said shaping yet. If the skin is not tight it will spread even when the timing is perfect. Drag it toward you on a bare counter, no flour, until it squeaks.'],
    kids: [{id: 'r13', who: 'dev', age: 1290, votes: 16, body: ['The squeak is real. I pinned a short clip of it in the shaping thread.'], kids: []}],
  },
  {id: 'r14', who: 'bram', age: 410, votes: -6, body: ['Just use yeast.'], kids: [{id: 'r15', who: 'sana', age: 395, votes: 62, body: ['Bram, we have talked about this.'], kids: []}]},
];

// ============= TREE =============

function sizeOf(reply: Reply): number {
  return reply.kids.reduce((sum, kid) => sum + 1 + sizeOf(kid), 0);
}

function flatten(list: Reply[], depth = 0): {reply: Reply; depth: number}[] {
  return list.flatMap(reply => [{reply, depth}, ...flatten(reply.kids, depth + 1)]);
}

function sorted(list: Reply[], sort: Sort): Reply[] {
  const byRank = (a: Reply, b: Reply) => {
    if (sort === 'new') return a.age - b.age;
    if (sort === 'old') return b.age - a.age;
    return b.votes - a.votes;
  };
  return [...list].sort(byRank).map(reply => ({...reply, kids: sorted(reply.kids, sort)}));
}

function insert(list: Reply[], parent: string | null, reply: Reply): Reply[] {
  if (parent === null) return [reply, ...list];
  return list.map(item => (item.id === parent ? {...item, kids: [reply, ...item.kids]} : {...item, kids: insert(item.kids, parent, reply)}));
}

/** The replies on the way down to this one. */
function parentsOf(list: Reply[], id: string): string[] | null {
  for (const reply of list) {
    if (reply.id === id) return [];
    const below = parentsOf(reply.kids, id);
    if (below) return [reply.id, ...below];
  }
  return null;
}

function ageWords(age: number): string {
  if (age === 0) return 'just now';
  if (age < 60) return \`\${age} min ago\`;
  if (age < 1440) return \`\${Math.floor(age / 60)}h ago\`;
  return 'yesterday';
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#3D4BB3, #A5B0FF)',
  '--color-text-accent': 'light-dark(#3D4BB3, #A5B0FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #141A4A)',
  '--color-background-body': 'light-dark(#FFFFFF, #131417)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131417)',
  '--color-background-card': 'light-dark(#F5F5F7, #1E2024)',
  '--color-background-popover': 'light-dark(#FFFFFF, #24262B)',
  '--color-text-secondary': 'light-dark(#61646E, #A2A6B1)',
  '--color-border': 'light-dark(#E3E4E9, #30333A)',
  '--tf-rail': 'light-dark(#D9DBE2, #393D46)',
  '--tf-soft': 'light-dark(#E8EAFB, #262B52)',
  '--tf-best': 'light-dark(#1E7347, #74D6A0)',
  '--tf-best-soft': 'light-dark(#EAF5EE, #16291F)',
  '--tf-down': 'light-dark(#B04A1C, #FFA37A)',
} as CSSProperties;

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const flash = stylex.keyframes({'0%': {backgroundColor: 'var(--tf-soft)'}, '60%': {backgroundColor: 'var(--tf-soft)'}, '100%': {backgroundColor: 'transparent'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 6, minHeight: 34},
  brand: {display: 'flex', alignItems: 'center', gap: 11, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '21px', fontWeight: 650},
  board: {fontSize: 15, lineHeight: '21px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  scroller: {height: '100%', overflowY: 'auto', overflowX: 'hidden'},
  desk: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 740px) 264px', [NARROW]: 'minmax(0, 740px)'},
    columnGap: 72,
    justifyContent: 'center',
    alignItems: 'start',
    paddingBlockStart: {default: 32, [PHONE]: 18},
    paddingBlockEnd: 120,
    paddingInline: {default: 28, [PHONE]: 16},
  },

  // ---- topic ----
  title: {margin: 0, fontSize: {default: 32, [PHONE]: 25}, lineHeight: {default: '40px', [PHONE]: '32px'}, fontWeight: 650, letterSpacing: '-0.025em', textWrap: 'balance'},
  by: {display: 'flex', alignItems: 'center', gap: 9, marginBlockStart: 14, marginBlockEnd: 14, fontSize: 15, lineHeight: '21px'},
  byName: {fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)'},
  para: {margin: 0, marginBlockEnd: 12, fontSize: 17, lineHeight: '27px', textWrap: 'pretty'},
  figure: {display: 'block', width: '100%', marginBlockStart: 18, marginBlockEnd: 6, borderRadius: 16, overflow: 'hidden', colorScheme: 'light'},
  topicActs: {display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 14},

  // ---- best answer ----
  best: {marginBlockStart: 26, paddingBlock: 18, paddingInline: {default: 20, [PHONE]: 16}, borderRadius: 16, backgroundColor: 'var(--tf-best-soft)'},
  bestTop: {display: 'flex', alignItems: 'center', gap: 8, marginBlockEnd: 8, fontSize: 15, lineHeight: '21px'},
  bestTick: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, flexShrink: 0, borderRadius: 11, backgroundColor: 'var(--tf-best)', color: 'var(--color-background-body)'},
  bestText: {margin: 0, fontSize: 17, lineHeight: '27px', textWrap: 'pretty'},
  bestGo: {
    marginBlockStart: 10,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--tf-best)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: '3px',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--tf-best)'},
    outlineOffset: 3,
  },

  // ---- replies ----
  bar: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBlockStart: 36, marginBlockEnd: 18},
  barTitle: {margin: 0, marginInlineEnd: 'auto', fontSize: 19, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.01em'},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  item: {position: 'relative'},
  itemRoot: {marginBlockEnd: 14},
  itemKid: {paddingInlineStart: {default: 36, [PHONE]: 20}},
  elbow: {
    position: 'absolute',
    top: -4,
    insetInlineStart: {default: 13, [PHONE]: 11},
    width: {default: 20, [PHONE]: 8},
    height: {default: 19, [PHONE]: 17},
    boxSizing: 'border-box',
    borderWidth: 0,
    borderInlineStartWidth: 2,
    borderBottomWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--rail)',
    borderEndStartRadius: 10,
    pointerEvents: 'none',
  },
  through: {position: 'absolute', top: -4, bottom: 0, insetInlineStart: {default: 13, [PHONE]: 11}, width: 2, backgroundColor: 'var(--rail)', pointerEvents: 'none'},
  own: {position: 'relative', borderRadius: 10},
  ownFlash: {animationName: {default: flash, [REDUCED]: 'none'}, animationDuration: '1.8s'},
  ownDim: {opacity: 0.32},
  ownRail: {position: 'absolute', top: {default: 32, [PHONE]: 28}, bottom: 0, insetInlineStart: {default: 13, [PHONE]: 11}, width: 2, backgroundColor: 'var(--rail)', pointerEvents: 'none'},
  hit: {
    position: 'absolute',
    top: {default: 30, [PHONE]: 26},
    bottom: 0,
    insetInlineStart: 0,
    zIndex: 1,
    width: {default: 28, [PHONE]: 24},
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  top: {display: 'flex', alignItems: 'center', gap: 9, minHeight: 28, fontSize: 15, lineHeight: '21px', whiteSpace: 'nowrap', minWidth: 0},
  name: {fontWeight: 600},
  nameMine: {color: 'var(--color-accent)'},
  tag: {color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis'},
  tagBest: {display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--tf-best)', fontWeight: 600},
  main: {paddingInlineStart: {default: 37, [PHONE]: 33}, paddingBlockEnd: 8},
  text: {margin: 0, marginBlockStart: 2, marginBlockEnd: 8, fontSize: 16, lineHeight: '25px', textWrap: 'pretty', overflowWrap: 'anywhere'},
  acts: {display: 'flex', alignItems: 'center', gap: 4, marginInlineStart: -9},
  unfold: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingInlineStart: 6,
    paddingInlineEnd: 10,
    borderWidth: 0,
    borderRadius: 13,
    backgroundColor: 'var(--tf-soft)',
    color: 'var(--color-accent)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  vote: {display: 'inline-flex', alignItems: 'center', height: 32, fontSize: 14, fontWeight: 600},
  voteBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  up: {color: 'var(--color-accent)'},
  down: {color: 'var(--tf-down)'},
  voteNum: {minWidth: 26, textAlign: 'center'},

  compose: {paddingBlockStart: 4, paddingBlockEnd: 14},
  composeActs: {display: 'flex', gap: 6, marginBlockStart: 8},

  // ---- beside ----
  side: {display: {default: 'block', [NARROW]: 'none'}, position: 'sticky', top: 32},
  sideHead: {margin: 0, marginBlockEnd: 12, fontSize: 15, lineHeight: '21px', fontWeight: 600},
  map: {display: 'block', marginBlockEnd: 34, overflow: 'visible'},
  mapBar: {cursor: 'pointer', transitionProperty: 'fill, opacity', transitionDuration: '0.15s'},
  mapFrame: {transitionProperty: {default: 'y, height', [REDUCED]: 'none'}, transitionDuration: '0.12s'},
  people: {display: 'flex', flexDirection: {default: 'column', [NARROW]: 'row'}, flexWrap: {default: 'nowrap', [NARROW]: 'wrap'}, gap: {default: 1, [NARROW]: 6}},
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: {default: 'calc(100% + 20px)', [NARROW]: 'auto'},
    marginInline: {default: -10, [NARROW]: 0},
    paddingBlock: {default: 6, [NARROW]: 5},
    paddingInlineStart: {default: 10, [NARROW]: 6},
    paddingInlineEnd: {default: 10, [NARROW]: 12},
    borderWidth: 0,
    borderRadius: {default: 10, [NARROW]: 20},
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', [NARROW]: 'var(--color-background-card)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  personOn: {backgroundColor: {default: 'var(--tf-soft)', ':hover': 'var(--tf-soft)', [NARROW]: 'var(--tf-soft)'}},
  personNote: {display: {default: 'block', [NARROW]: 'none'}, fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)'},
  personCount: {marginInlineStart: 'auto', color: 'var(--color-text-secondary)'},
  peopleRow: {display: {default: 'none', [NARROW]: 'block'}, marginBlockEnd: 22},
  face: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: {default: 28, [PHONE]: 24}, height: {default: 28, [PHONE]: 24}, flexShrink: 0, borderRadius: 14, color: '#FFFFFF', fontSize: 13, fontWeight: 650},
});

// ============= GLYPHS AND ART =============

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="30" height="30" rx="8" fill="#3D4BB3" />
      <path d="M6 20.5c0-7 3.5-11.5 9-11.5s9 4.5 9 11.5c0 1-.7 1.5-1.5 1.5h-15C6.7 22 6 21.5 6 20.5Z" fill="#FFDCA0" />
      <path d="M11 13.2l2 3.3M15.2 12.3l2 3.3M19.3 13.6l1.7 3" stroke="#B26A1E" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Face({who}: {who: string}) {
  const person = PEOPLE[who];
  return (
    <span {...stylex.props(s.face)} style={{backgroundColor: person.tint}} aria-hidden="true">
      {person.name[0].toUpperCase()}
    </span>
  );
}

function Arrow({isDown = false, isOn}: {isDown?: boolean; isOn: boolean}) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{transform: isDown ? 'rotate(180deg)' : undefined}}>
      <path d="M9 2.5 15.2 9H11.5v5.5a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V9H2.8Z" fill={isOn ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** What Wren gets, next to what Wren wants. */
function LoafFigure() {
  return (
    <svg viewBox="0 0 740 268" role="img" aria-label="Two loaves cut in half. The first is wide and flat, the second is tall and round." {...stylex.props(s.figure)}>
      <rect width="740" height="268" fill="#F3E7D6" />
      <rect y="202" width="740" height="66" fill="#C89B6B" />
      <path d="M0 224h740M0 248h740" stroke="#B88857" strokeWidth="2" />
      <g>
        <ellipse cx="196" cy="206" rx="150" ry="9" fill="#9A6D40" opacity="0.45" />
        <path d="M46 194c0-26 58-42 150-42s150 16 150 42c0 8-8 12-20 12H66c-12 0-20-4-20-12Z" fill="#A65F28" />
        <path d="M58 193c0-20 52-33 138-33s138 13 138 33c0 5-5 7-14 7H72c-9 0-14-2-14-7Z" fill="#FBEBD0" />
        <g fill="#E3C797">
          <ellipse cx="104" cy="188" rx="13" ry="4" />
          <ellipse cx="150" cy="178" rx="17" ry="5" />
          <ellipse cx="198" cy="190" rx="20" ry="4" />
          <ellipse cx="236" cy="175" rx="14" ry="4" />
          <ellipse cx="282" cy="186" rx="16" ry="5" />
          <ellipse cx="192" cy="172" rx="8" ry="3" />
        </g>
      </g>
      <g>
        <ellipse cx="548" cy="206" rx="118" ry="9" fill="#9A6D40" opacity="0.45" />
        <path d="M432 178c-2-70 44-122 108-126 10-8 26-8 34 2 56 10 92 60 90 124-1 18-10 28-28 28H458c-17 0-26-10-26-28Z" fill="#A65F28" />
        <path d="M540 52c-20 10-34 24-42 42 18-16 40-26 70-28 6-8 6-12 6-12-8-10-24-10-34-2Z" fill="#D9954B" />
        <path d="M444 178c-2-60 40-106 104-106s106 44 104 106c0 14-7 21-20 21H464c-13 0-20-7-20-21Z" fill="#FBEBD0" />
        <g fill="#E3C797">
          <ellipse cx="500" cy="128" rx="13" ry="10" />
          <ellipse cx="552" cy="106" rx="16" ry="12" />
          <ellipse cx="604" cy="134" rx="12" ry="9" />
          <ellipse cx="478" cy="168" rx="11" ry="8" />
          <ellipse cx="534" cy="156" rx="18" ry="11" />
          <ellipse cx="588" cy="174" rx="14" ry="9" />
          <ellipse cx="626" cy="168" rx="8" ry="6" />
          <ellipse cx="574" cy="138" rx="7" ry="6" />
          <ellipse cx="514" cy="184" rx="8" ry="5" />
          <ellipse cx="524" cy="96" rx="7" ry="5" />
        </g>
      </g>
      <g fill="#6B4524" fontFamily="var(--font-family-body)" fontSize="17" fontWeight="600" textAnchor="middle">
        <text x="196" y="128">Mine</text>
        <text x="548" y="36">Everyone else’s</text>
      </g>
    </svg>
  );
}

// ============= VOTES =============

interface VoteProps {
  id: string;
  base: number;
  mine: number;
  onVote: (id: string, way: number) => void;
}

function Vote({id, base, mine, onVote}: VoteProps) {
  return (
    <span {...stylex.props(s.vote)}>
      <button type="button" aria-label="Upvote" aria-pressed={mine === 1} onClick={() => onVote(id, mine === 1 ? 0 : 1)} {...stylex.props(s.voteBtn, mine === 1 && s.up)}>
        <Arrow isOn={mine === 1} />
      </button>
      <span {...stylex.props(s.voteNum, mine === 1 && s.up, mine === -1 && s.down)}>{base + mine}</span>
      <button type="button" aria-label="Downvote" aria-pressed={mine === -1} onClick={() => onVote(id, mine === -1 ? 0 : -1)} {...stylex.props(s.voteBtn, mine === -1 && s.down)}>
        <Arrow isDown isOn={mine === -1} />
      </button>
    </span>
  );
}

function Compose({label, onSend, onCancel}: {label: string; onSend: (text: string) => void; onCancel: () => void}) {
  const [text, setText] = useState('');
  return (
    <div {...stylex.props(s.compose)}>
      <TextArea label={label} isLabelHidden placeholder={label} rows={3} width="100%" value={text} onChange={setText} hasAutoFocus />
      <div {...stylex.props(s.composeActs)}>
        <Button label="Reply" variant="primary" isDisabled={!text.trim()} onClick={() => onSend(text.trim())} />
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
      </div>
    </div>
  );
}

// ============= MAP =============

const MAP_ROW = 13;

interface MapProps {
  rows: {reply: Reply; depth: number}[];
  seen: [number, number];
  only: string | null;
  onGo: (id: string) => void;
}

function ThreadMap({rows, seen, only, onGo}: MapProps) {
  const height = rows.length * MAP_ROW;
  return (
    <svg width="264" height={height} viewBox={\`0 0 264 \${height}\`} aria-hidden="true" {...stylex.props(s.map)}>
      {seen[1] >= seen[0] && <rect x="-10" y={seen[0] * MAP_ROW - 3} width="284" height={(seen[1] - seen[0] + 1) * MAP_ROW + 4} rx="8" fill="var(--color-background-card)" {...stylex.props(s.mapFrame)} />}
      {rows.map(({reply, depth}, index) => {
        const letters = reply.body.join(' ').length;
        const width = Math.min(252 - depth * 20, 26 + letters * 0.5);
        const isBest = reply.id === BEST;
        const isMine = reply.who === 'you';
        const isDim = only !== null && reply.who !== only;
        const fill = isBest ? 'var(--tf-best)' : isMine || reply.who === only ? 'var(--color-accent)' : 'var(--color-text-secondary)';
        return (
          <g key={reply.id} onClick={() => onGo(reply.id)} {...stylex.props(s.mapBar)}>
            <rect x="0" y={index * MAP_ROW} width="264" height={MAP_ROW} fill="transparent" />
            <rect x={depth * 20} y={index * MAP_ROW + 2} width={width} height="7" rx="3.5" fill={fill} opacity={isDim ? 0.16 : isBest || isMine || reply.who === only ? 1 : 0.42} />
          </g>
        );
      })}
    </svg>
  );
}

// ============= PAGE =============

export default function ThreadedForumTopic() {
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const [replies, setReplies] = useState(REPLIES);
  const [sort, setSort] = useState<Sort>('best');
  const [votes, setVotes] = useState<Record<string, number>>({r1: 1});
  const [folded, setFolded] = useState<string[]>([]);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [only, setOnly] = useState<string | null>(null);
  const [lit, setLit] = useState<{id: string; key: number} | null>(null);
  const [isFollowing, setIsFollowing] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [seen, setSeen] = useState<[number, number]>([0, -1]);

  const serial = useRef(0);
  const scroller = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const goal = useRef<string | null>(null);

  const tree = useMemo(() => sorted(replies, sort), [replies, sort]);
  const rows = useMemo(() => flatten(tree), [tree]);
  const count = rows.length;
  const best = rows.find(row => row.reply.id === BEST)?.reply;

  const people = useMemo(() => {
    const tally = new Map<string, number>([['wren', 0]]);
    for (const row of flatten(replies)) tally.set(row.reply.who, (tally.get(row.reply.who) ?? 0) + 1);
    return [...tally].sort((a, b) => b[1] - a[1]);
  }, [replies]);

  const vote = (id: string, way: number) => setVotes(map => ({...map, [id]: way}));
  const fold = (id: string) => setFolded(list => (list.includes(id) ? list.filter(other => other !== id) : [...list, id]));

  const go = useCallback(
    (id: string) => {
      const above = parentsOf(replies, id) ?? [];
      setFolded(list => list.filter(other => !above.includes(other) && other !== id));
      serial.current += 1;
      setLit({id, key: serial.current});
      goal.current = id;
    },
    [replies],
  );

  // Scroll after branches have unfolded, so the target exists.
  useLayoutEffect(() => {
    if (!goal.current) return;
    nodes.current.get(goal.current)?.scrollIntoView({block: 'center', behavior: 'smooth'});
    goal.current = null;
  }, [lit]);

  const look = useCallback(() => {
    const box = scroller.current?.getBoundingClientRect();
    if (!box) return;
    let first = -1;
    let last = -1;
    rows.forEach(({reply}, index) => {
      const rect = nodes.current.get(reply.id)?.getBoundingClientRect();
      if (!rect || rect.bottom < box.top + 20 || rect.top > box.bottom - 20) return;
      if (first < 0) first = index;
      last = index;
    });
    setSeen(prev => {
      const next: [number, number] = first < 0 ? [0, -1] : [first, last];
      return prev[0] === next[0] && prev[1] === next[1] ? prev : next;
    });
  }, [rows]);

  useEffect(() => {
    look();
    window.addEventListener('resize', look);
    return () => window.removeEventListener('resize', look);
  }, [look, folded, replyTo]);

  const send = (parent: string | null, text: string) => {
    serial.current += 1;
    const id = \`mine-\${serial.current}\`;
    setReplies(list => insert(list, parent, {id, who: 'you', age: 0, votes: 1, body: [text], kids: []}));
    setReplyTo(null);
    setLit({id, key: serial.current});
    goal.current = id;
  };

  const renderReply = (reply: Reply, depth: number, isLast: boolean): ReactNode => {
    const person = PEOPLE[reply.who];
    const isFolded = folded.includes(reply.id);
    const hasKids = reply.kids.length > 0 && !isFolded;
    const isDim = only !== null && reply.who !== only;
    const isLit = lit?.id === reply.id;
    const isPointed = pointed === reply.id;
    const inside = sizeOf(reply);
    return (
      <li key={reply.id} {...stylex.props(s.item, depth === 0 ? s.itemRoot : s.itemKid)}>
        {depth > 0 && <span {...stylex.props(s.elbow)} />}
        {depth > 0 && !isLast && <span {...stylex.props(s.through)} />}
        <div style={{'--rail': isPointed ? 'var(--color-accent)' : 'var(--tf-rail)', position: 'relative'} as CSSProperties}>
          <div
            key={isLit ? lit.key : 'still'}
            ref={el => {
              if (el) nodes.current.set(reply.id, el);
              else nodes.current.delete(reply.id);
            }}
            {...stylex.props(s.own, isLit && s.ownFlash, isDim && s.ownDim)}>
            {hasKids && <span {...stylex.props(s.ownRail)} />}
            <div {...stylex.props(s.top)}>
              <Face who={reply.who} />
              <span {...stylex.props(s.name, reply.who === 'you' && s.nameMine)}>{person.name}</span>
              {reply.id === BEST ? (
                <span {...stylex.props(s.tagBest)}>
                  <Icon icon={CheckIcon} size="sm" color="inherit" />
                  Best answer
                </span>
              ) : reply.who === 'wren' ? (
                <span {...stylex.props(s.tag)}>asked this</span>
              ) : null}
              <span {...stylex.props(s.tag)}>{ageWords(reply.age)}</span>
              {isFolded && (
                <button type="button" onClick={() => fold(reply.id)} {...stylex.props(s.unfold)}>
                  <Icon icon={PlusIcon} size="xsm" color="inherit" />
                  {inside > 0 ? \`\${inside + 1} replies\` : 'Show'}
                </button>
              )}
            </div>
            {!isFolded && (
              <div {...stylex.props(s.main)}>
                {reply.body.map((words, index) => (
                  <p key={index} {...stylex.props(s.text)}>
                    {words}
                  </p>
                ))}
                <div {...stylex.props(s.acts)}>
                  <Vote id={reply.id} base={reply.votes} mine={votes[reply.id] ?? 0} onVote={vote} />
                  <Button label="Reply" variant="ghost" size="sm" onClick={() => setReplyTo(replyTo === reply.id ? null : reply.id)} />
                  <MoreMenu
                    label={\`More for \${person.name}\`}
                    size="sm"
                    variant="ghost"
                    items={[
                      {label: 'Fold this branch', onClick: () => fold(reply.id)},
                      {label: \`Highlight \${person.name}\`, onClick: () => setOnly(reply.who)},
                    ]}
                  />
                </div>
                {replyTo === reply.id && <Compose label={\`Reply to \${person.name}\`} onSend={text => send(reply.id, text)} onCancel={() => setReplyTo(null)} />}
              </div>
            )}
          </div>
          {!isFolded && (
            <button type="button" aria-label={\`Fold \${person.name} and \${inside} replies\`} onClick={() => fold(reply.id)} onPointerEnter={() => setPointed(reply.id)} onPointerLeave={() => setPointed(null)} {...stylex.props(s.hit)} />
          )}
          {hasKids && <ul {...stylex.props(s.list)}>{reply.kids.map((kid, index) => renderReply(kid, depth + 1, index === reply.kids.length - 1))}</ul>}
        </div>
      </li>
    );
  };

  const peopleList = (
    <div {...stylex.props(s.people)}>
      {people.map(([who, made]) => (
        <button key={who} type="button" aria-pressed={only === who} onClick={() => setOnly(only === who ? null : who)} {...stylex.props(s.person, only === who && s.personOn)}>
          <Face who={who} />
          <span>
            {PEOPLE[who].name}
            {PEOPLE[who].note && <span {...stylex.props(s.personNote)}>{PEOPLE[who].note}</span>}
          </span>
          <span {...stylex.props(s.personCount)}>{made}</span>
        </button>
      ))}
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
                <span {...stylex.props(s.brandName)}>Crumb</span>
                <span {...stylex.props(s.board)}>Sourdough</span>
              </div>
              <IconButton label={isSaved ? 'Saved' : 'Save'} tooltip={isSaved ? 'Saved' : 'Save'} variant="ghost" aria-pressed={isSaved} icon={<Icon icon={BookmarkIcon} size="sm" color={isSaved ? 'accent' : 'primary'} fill={isSaved ? 'currentColor' : 'none'} />} onClick={() => setIsSaved(on => !on)} />
              <Button label={isFollowing ? 'Following' : 'Follow'} variant={isFollowing ? 'secondary' : 'primary'} icon={<Icon icon={isFollowing ? BellRingIcon : BellIcon} size="sm" />} onClick={() => setIsFollowing(on => !on)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div ref={scroller} onScroll={look} {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.desk)}>
                <main>
                  <Heading level={1} xstyle={s.title}>
                    {TOPIC.title}
                  </Heading>
                  <div {...stylex.props(s.by)}>
                    <Face who="wren" />
                    <span {...stylex.props(s.byName)}>Wren</span>
                    <span {...stylex.props(s.soft)}>{ageWords(TOPIC.age)}</span>
                  </div>
                  {TOPIC.body.map(words => (
                    <p key={words} {...stylex.props(s.para)}>
                      {words}
                    </p>
                  ))}
                  <LoafFigure />
                  <div {...stylex.props(s.topicActs)} style={{marginInlineStart: -9}}>
                    <Vote id="topic" base={TOPIC.votes} mine={votes.topic ?? 0} onVote={vote} />
                    <Button label="Reply" variant="ghost" size="sm" onClick={() => setReplyTo(replyTo === 'topic' ? null : 'topic')} />
                  </div>
                  {replyTo === 'topic' && <Compose label="Reply to Wren" onSend={text => send(null, text)} onCancel={() => setReplyTo(null)} />}

                  {best && (
                    <section {...stylex.props(s.best)} aria-label="Best answer">
                      <div {...stylex.props(s.bestTop)}>
                        <span {...stylex.props(s.bestTick)}>
                          <Icon icon={CheckIcon} size="sm" color="inherit" />
                        </span>
                        <span {...stylex.props(s.byName)}>Halima’s answer fixed it</span>
                      </div>
                      <p {...stylex.props(s.bestText)}>{best.body[0]}</p>
                      <button type="button" onClick={() => go(BEST)} {...stylex.props(s.bestGo)}>
                        Read the rest and {sizeOf(best)} replies
                      </button>
                    </section>
                  )}

                  <div {...stylex.props(s.bar)}>
                    <h2 {...stylex.props(s.barTitle)}>{only ? \`\${people.find(([who]) => who === only)?.[1] ?? 0} from \${PEOPLE[only].name}\` : \`\${count} replies\`}</h2>
                    {only && <Button label="Show everyone" variant="ghost" onClick={() => setOnly(null)} />}
                    <SegmentedControl label="Sort" value={sort} onChange={value => setSort(value as Sort)}>
                      <SegmentedControlItem value="best" label="Top" />
                      <SegmentedControlItem value="new" label="New" />
                      <SegmentedControlItem value="old" label="Old" />
                    </SegmentedControl>
                  </div>
                  {isNarrow && <div {...stylex.props(s.peopleRow)}>{peopleList}</div>}
                  <ul {...stylex.props(s.list)}>{tree.map((reply, index) => renderReply(reply, 0, index === tree.length - 1))}</ul>
                </main>

                <aside {...stylex.props(s.side)}>
                  <h2 {...stylex.props(s.sideHead)}>The whole thread</h2>
                  <ThreadMap rows={rows} seen={seen} only={only} onGo={go} />
                  {!isNarrow && (
                    <>
                      <h2 {...stylex.props(s.sideHead)}>People</h2>
                      {peopleList}
                    </>
                  )}
                </aside>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};