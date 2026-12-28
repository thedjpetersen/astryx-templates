var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Issue Detail: one bug, from the report to the merged fix.
 *
 * Frame: LayoutHeader 48 (where you are, copy branch, watch) | LayoutContent:
 * one 720px reading column (title, report, sub-issues, pull requests, activity)
 * | LayoutPanel end 288: the properties, each one a menu.
 *
 * Everything on the page is one record. A pull request closes a sub-issue when
 * it merges, sub-issues fill the parent's status pie and the progress strip,
 * and every change you make is written to the activity list.
 *
 * Responsive contract:
 * - >1040px: reading column with the property panel docked on the right.
 * - <=1040px: the panel goes away and its properties wrap under the title.
 * - <=640px: 16px gutters, rows drop their secondary columns, and the report's
 *   diagram redraws at phone width instead of shrinking.
 *
 * Container policy: rows and rules. Only comments and the diagram have a box.
 *
 * Color policy: tokens, one cobalt accent, and one ink per workflow state.
 *
 * Fixture policy: fixed people, dates and checks. "Today" is Jul 2.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu, type DropdownMenuItemData} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {useToast} from '@astryxdesign/core/Toast';
import {
  BellIcon,
  BellRingIcon,
  CheckIcon,
  ChevronRightIcon,
  EyeIcon,
  GitBranchIcon,
  HeartIcon,
  PartyPopperIcon,
  PlusIcon,
  SmilePlusIcon,
  ThumbsUpIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type StateId = 'backlog' | 'todo' | 'progress' | 'review' | 'done' | 'canceled';
type PriorityId = 'urgent' | 'high' | 'medium' | 'low' | 'none';
type PersonId = 'maya' | 'priya' | 'jordan' | 'sam' | 'alex';

const STATES: {id: StateId; name: string}[] = [
  {id: 'backlog', name: 'Backlog'},
  {id: 'todo', name: 'To do'},
  {id: 'progress', name: 'In progress'},
  {id: 'review', name: 'In review'},
  {id: 'done', name: 'Done'},
  {id: 'canceled', name: 'Canceled'},
];

const PRIORITIES: {id: PriorityId; name: string}[] = [
  {id: 'urgent', name: 'Urgent'},
  {id: 'high', name: 'High'},
  {id: 'medium', name: 'Medium'},
  {id: 'low', name: 'Low'},
  {id: 'none', name: 'No priority'},
];

type Cut = 'short' | 'bob' | 'bun' | 'curly' | 'long';

/** A small drawn portrait, so people are told apart by more than initials. */
function portrait(back: string, skin: string, hair: string, shirt: string, cut: Cut): string {
  const behind =
    cut === 'long'
      ? \`<path d="M10 18a10 10 0 0 1 20 0v13H10z" fill="\${hair}"/>\`
      : cut === 'bob'
        ? \`<path d="M10.5 18a9.5 9.5 0 0 1 19 0v6a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3z" fill="\${hair}"/>\`
        : cut === 'bun'
          ? \`<circle cx="20" cy="6.5" r="4" fill="\${hair}"/>\`
          : cut === 'curly'
            ? \`<g fill="\${hair}"><circle cx="13" cy="13" r="5"/><circle cx="20" cy="10" r="6"/><circle cx="27" cy="13" r="5"/><circle cx="11.5" cy="19" r="3.5"/><circle cx="28.5" cy="19" r="3.5"/></g>\`
            : '';
  const front = cut === 'curly' ? '' : \`<path d="M12.3 18.5c-.6-6.5 3-9.7 7.7-9.7s8.3 3.2 7.7 9.7c-1.2-3-3-4.6-5-5-3.2 1.6-7.4 1-8.4 1.2-1 .8-1.7 2.2-2 3.8z" fill="\${hair}"/>\`;
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="\${back}"/>\${behind}<path d="M6 41c0-8.5 6-12 14-12s14 3.5 14 12z" fill="\${shirt}"/><path d="M16.5 23h7v6.5a3.5 3.5 0 0 1-7 0z" fill="\${skin}"/><ellipse cx="20" cy="18.5" rx="7.2" ry="8.3" fill="\${skin}"/>\${front}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

const PEOPLE: Record<PersonId, {name: string; src: string}> = {
  maya: {name: 'Maya Chen', src: portrait('#CFE0FF', '#F1C9A5', '#23222B', '#2F55D4', 'bob')},
  priya: {name: 'Priya Nair', src: portrait('#FFD9C7', '#B97B4F', '#1F1714', '#B4402F', 'long')},
  jordan: {name: 'Jordan Ellis', src: portrait('#D3EEDC', '#8A5A3B', '#17120F', '#1F7A55', 'curly')},
  sam: {name: 'Sam Okafor', src: portrait('#FBE7B2', '#6F452C', '#120D0B', '#8A5B00', 'short')},
  alex: {name: 'Alex Rivera', src: portrait('#E4DAFB', '#E0AC83', '#7A3F1D', '#6B3FC4', 'bun')},
};
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
const YOU: PersonId = 'maya';

const LABELS: {id: string; name: string; ink: string}[] = [
  {id: 'payments', name: 'Payments', ink: 'var(--id-blue)'},
  {id: 'webhooks', name: 'Webhooks', ink: 'var(--id-plum)'},
  {id: 'checkout', name: 'Checkout', ink: 'var(--id-green)'},
  {id: 'sev2', name: 'SEV 2', ink: 'var(--id-red)'},
  {id: 'regression', name: 'Regression', ink: 'var(--id-amber)'},
];

const CYCLES = ['Sprint 24', 'Sprint 25', 'No sprint'];
const ESTIMATES = ['1 point', '2 points', '3 points', '5 points', '8 points'];

interface SubIssue {
  key: string;
  title: string;
  state: StateId;
  who: PersonId;
}

const SUB_ISSUES: SubIssue[] = [
  {key: 'PLAT-483', title: 'Reproduce the double charge in staging', state: 'done', who: 'maya'},
  {key: 'PLAT-484', title: 'Ignore webhooks we have already handled', state: 'done', who: 'jordan'},
  {key: 'PLAT-485', title: 'Send an idempotency key with every charge', state: 'review', who: 'maya'},
  {key: 'PLAT-486', title: 'Test the retry after a timeout', state: 'progress', who: 'maya'},
  {key: 'PLAT-487', title: 'List every order charged twice since June 18', state: 'todo', who: 'jordan'},
  {key: 'PLAT-488', title: 'Update the payments on-call runbook', state: 'progress', who: 'sam'},
];

type CheckState = 'pass' | 'fail' | 'run';

interface Pull {
  number: number;
  title: string;
  branch: string;
  who: PersonId;
  state: 'open' | 'merged' | 'draft';
  added: number;
  removed: number;
  checks: {name: string; state: CheckState}[];
  /** The sub-issue that is done once this merges. */
  closes: string;
}

const PULLS: Pull[] = [
  {
    number: 4809,
    title: 'Ignore webhooks we have already handled',
    branch: 'fix/webhook-replay',
    who: 'jordan',
    state: 'merged',
    added: 64,
    removed: 11,
    checks: [
      {name: 'Build', state: 'pass'},
      {name: 'Tests', state: 'pass'},
      {name: 'Lint', state: 'pass'},
    ],
    closes: 'PLAT-484',
  },
  {
    number: 4821,
    title: 'Send an idempotency key with every charge',
    branch: 'fix/idempotency-key',
    who: 'maya',
    state: 'open',
    added: 118,
    removed: 37,
    checks: [
      {name: 'Build', state: 'pass'},
      {name: 'Tests', state: 'fail'},
      {name: 'Lint', state: 'pass'},
    ],
    closes: 'PLAT-485',
  },
  {
    number: 4830,
    title: 'What to do when a customer is charged twice',
    branch: 'docs/double-charge',
    who: 'sam',
    state: 'draft',
    added: 42,
    removed: 0,
    checks: [
      {name: 'Build', state: 'pass'},
      {name: 'Tests', state: 'pass'},
      {name: 'Lint', state: 'pass'},
    ],
    closes: 'PLAT-488',
  },
];

type Mood = 'like' | 'cheer' | 'look' | 'love';

const MOODS: {id: Mood; name: string; icon: LucideIcon}[] = [
  {id: 'like', name: 'Like', icon: ThumbsUpIcon},
  {id: 'cheer', name: 'Cheer', icon: PartyPopperIcon},
  {id: 'look', name: 'Looking', icon: EyeIcon},
  {id: 'love', name: 'Love', icon: HeartIcon},
];

interface Reaction {
  mood: Mood;
  who: PersonId[];
}

type Entry =
  | {kind: 'event'; id: string; who: PersonId; text: string; when: string; glyph: ReactNode}
  | {kind: 'comment'; id: string; who: PersonId; text: string; when: string; reactions: Reaction[]; replies: {who: PersonId; text: string; when: string}[]};

const ENTRIES: Entry[] = [
  {kind: 'event', id: 'e1', who: 'priya', text: 'reported this', when: 'Jun 24', glyph: 'todo'},
  {
    kind: 'comment',
    id: 'c1',
    who: 'priya',
    text: 'Support has 14 confirmed tickets now, and finance is refunding by hand. @Maya can this jump the queue? The provider goes down for maintenance every evening, so you can reproduce it almost on demand.',
    when: 'Jun 24',
    reactions: [{mood: 'look', who: ['maya', 'jordan']}],
    replies: [],
  },
  {kind: 'event', id: 'e2', who: 'jordan', text: 'assigned this to Maya', when: 'Jun 25', glyph: 'person'},
  {kind: 'event', id: 'e3', who: 'maya', text: 'moved this to In progress', when: 'Jun 25', glyph: 'progress'},
  {
    kind: 'comment',
    id: 'c2',
    who: 'maya',
    text: 'Found it. The retry never sends an idempotency key, so the provider thinks it is a new charge. The fix has two halves: a key on our request (#4821) and a guard on their webhook (#4809). @Jordan can you check my query for affected orders before I run it?',
    when: 'Jun 26',
    reactions: [{mood: 'cheer', who: ['priya', 'sam']}],
    replies: [{who: 'jordan', text: 'Looks right. Limit it to captured charges, or refunds will count twice.', when: 'Jun 26'}],
  },
  {kind: 'event', id: 'e4', who: 'maya', text: 'linked #4821', when: 'Jun 30', glyph: 'pull'},
  {
    kind: 'comment',
    id: 'c3',
    who: 'sam',
    text: 'I can test this in staging on Wednesday, as soon as #4821 is in.',
    when: 'Jul 1',
    reactions: [],
    replies: [],
  },
];

const BRANCH = 'maya/plat-482-double-charge';
const RERUN_MS = 1800;

function stateName(id: StateId): string {
  return STATES.find(state => state.id === id)?.name ?? '';
}
function firstName(id: PersonId): string {
  return PEOPLE[id].name.split(' ')[0];
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#2A50D8, #8AA5FF)',
  '--color-text-accent': 'light-dark(#2A50D8, #9DB4FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0E1428)',
  '--color-background-body': 'light-dark(#FFFFFF, #131417)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131417)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1D21)',
  '--color-background-popover': 'light-dark(#FFFFFF, #212429)',
  '--color-text-primary': 'light-dark(#16181D, #ECEDF0)',
  '--color-text-secondary': 'light-dark(#5C616B, #A2A7B1)',
  '--color-border': 'light-dark(#E4E5E8, #2B2E34)',
  '--id-side': 'light-dark(#F8F8F9, #17191C)',
  '--id-blue': 'light-dark(#2A50D8, #8AA5FF)',
  '--id-plum': 'light-dark(#8A35B0, #D18BF0)',
  '--id-green': 'light-dark(#1A7F4B, #55CC8C)',
  '--id-amber': 'light-dark(#B26A00, #F0B04A)',
  '--id-red': 'light-dark(#C9302C, #FF8278)',
  '--id-gray': 'light-dark(#8A8F99, #7D828C)',
  '--id-red-soft': 'light-dark(#FBE9E7, #3A1F1E)',
  '--id-green-soft': 'light-dark(#E3F3EA, #18301F)',
  '--id-track': 'light-dark(#E9EAED, #2D3036)',
} as CSSProperties;

const STATE_INK: Record<StateId, string> = {
  backlog: 'var(--id-gray)',
  todo: 'var(--id-gray)',
  progress: 'var(--id-amber)',
  review: 'var(--id-blue)',
  done: 'var(--id-green)',
  canceled: 'var(--id-gray)',
};

const NARROW = '@media (max-width: 1040px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32},
  trail: {display: 'flex', alignItems: 'center', gap: 6, marginInlineEnd: 'auto', minWidth: 0, fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap'},
  trailTeam: {display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-secondary)'},
  trailKey: {fontWeight: 600},

  // ---- reading column ----
  column: {
    boxSizing: 'border-box',
    maxWidth: 784,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: {default: 36, [PHONE]: 20},
    paddingBlockEnd: 72,
  },
  title: {
    margin: 0,
    marginInline: -8,
    paddingBlock: 4,
    paddingInline: 8,
    borderRadius: 8,
    fontSize: {default: 28, [PHONE]: 23},
    lineHeight: {default: '36px', [PHONE]: '30px'},
    letterSpacing: '-0.02em',
    fontWeight: 650,
    textWrap: 'balance',
    outline: {default: 'none', ':focus': '2px solid var(--color-accent)'},
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', ':focus': 'transparent'},
  },
  chips: {display: {default: 'none', [NARROW]: 'flex'}, flexWrap: 'wrap', gap: 6, marginBlockStart: 14},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    minHeight: 34,
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 17,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  prose: {margin: 0, marginBlockStart: 14, fontSize: 15, lineHeight: '24px', textWrap: 'pretty'},
  section: {marginBlockStart: 40},
  sectionHead: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 32, marginBlockEnd: 6},
  sectionName: {fontSize: 16, lineHeight: '24px'},
  sectionCount: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sectionEnd: {marginInlineStart: 'auto'},

  // ---- diagram ----
  figure: {
    margin: 0,
    marginBlockStart: 20,
    paddingBlock: {default: 20, [PHONE]: 14},
    paddingInline: {default: 20, [PHONE]: 12},
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--id-side)',
  },
  figureSvg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  steps: {margin: 0, marginBlockStart: 8, paddingInlineStart: 22, listStyleType: 'decimal', fontSize: 15, lineHeight: '24px'},
  step: {paddingInlineStart: 6, marginBlockStart: 4},
  code: {fontFamily: 'var(--font-family-code)', fontSize: 13.5},
  subhead: {margin: 0, marginBlockStart: 24, fontSize: 15, lineHeight: '24px', fontWeight: 600},

  // ---- sub-issues ----
  strip: {display: 'flex', gap: 3, height: 6, marginBlockEnd: 8},
  stripPart: (color: string) => ({backgroundColor: color}),
  stripBase: {flexGrow: 1, flexBasis: 0, borderRadius: 3, transitionProperty: 'background-color', transitionDuration: '0.25s'},
  rows: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  rowKey: {display: {default: 'block', [PHONE]: 'none'}, width: 72, flexShrink: 0, fontSize: 13, color: 'var(--color-text-secondary)'},
  rowTitle: {flexGrow: 1, minWidth: 0, paddingBlock: 6},
  rowTitleDone: {color: 'var(--color-text-secondary)'},
  glyphButton: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    marginInlineStart: -6,
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    flexShrink: 0,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  addRow: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 44},
  addField: {
    flexGrow: 1,
    minWidth: 0,
    height: 36,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)', opacity: 1},
  },

  // ---- pull requests ----
  pull: {
    display: 'grid',
    gridTemplateColumns: {default: '18px minmax(0, 1fr) auto', [PHONE]: '18px minmax(0, 1fr)'},
    columnGap: 12,
    rowGap: 8,
    alignItems: 'center',
    paddingBlock: 12,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  pullGlyph: {alignSelf: 'start', marginBlockStart: 2},
  pullTitle: {fontSize: 14, lineHeight: '20px', fontWeight: 550},
  pullMeta: {display: 'flex', flexWrap: 'wrap', columnGap: 10, marginBlockStart: 2, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)'},
  pullBranch: {fontFamily: 'var(--font-family-code)', fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  added: {color: 'var(--id-green)'},
  removed: {color: 'var(--id-red)'},
  pullEnd: {display: 'flex', alignItems: 'center', gap: 14, gridColumn: {default: 'auto', [PHONE]: '2'}},
  checks: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  checksFail: {color: 'var(--id-red)', fontWeight: 550},
  spinner: {
    transformOrigin: 'center',
    animationName: {default: spin, [REDUCED]: 'none'},
    animationDuration: '1s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },

  // ---- activity ----
  feed: {position: 'relative', margin: 0, marginBlockStart: 10, padding: 0, listStyle: 'none'},
  entry: {position: 'relative', display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 12, paddingBlockEnd: 18},
  thread: {position: 'absolute', insetInlineStart: 13.5, insetBlockStart: 30, insetBlockEnd: 2, width: 1, backgroundColor: 'var(--color-border)'},
  eventDot: {display: 'grid', placeItems: 'center', width: 28, height: 24},
  eventText: {fontSize: 14, lineHeight: '24px', color: 'var(--color-text-secondary)'},
  eventWho: {color: 'var(--color-text-primary)', fontWeight: 550},
  when: {fontSize: 13, color: 'var(--color-text-secondary)', marginInlineStart: 8, whiteSpace: 'nowrap', fontWeight: 400},
  comment: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  commentMain: {paddingBlock: 12, paddingInline: 16},
  commentWho: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  commentText: {margin: 0, marginBlockStart: 4, fontSize: 15, lineHeight: '23px', overflowWrap: 'anywhere', textWrap: 'pretty'},
  mention: {color: 'var(--color-text-accent)', fontWeight: 550},
  reactions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBlockStart: 10},
  reaction: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingInline: 9,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  reactionMine: {borderColor: 'var(--color-accent)', color: 'var(--color-text-accent)', fontWeight: 600},
  reply: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10, paddingBlock: 12, paddingInline: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  replyField: {
    width: '100%',
    height: 24,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)', opacity: 1},
  },
  composer: {
    gridColumn: '2',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },
  composerField: {
    display: 'block',
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 68,
    paddingBlockStart: 12,
    paddingInline: 16,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '23px',
    resize: 'none',
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)', opacity: 1},
  },
  composerEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 8},

  // ---- properties ----
  side: {boxSizing: 'border-box', height: '100%', paddingBlock: 28, paddingInline: 16, backgroundColor: 'var(--id-side)', overflowY: 'auto'},
  prop: {display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', alignItems: 'start', minHeight: 36},
  propName: {paddingInlineStart: 8, fontSize: 13, lineHeight: '32px', color: 'var(--color-text-secondary)'},
  propValue: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 32,
    paddingBlock: 6,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  propFixed: {cursor: 'default', backgroundColor: 'transparent'},
  propRule: {height: 1, marginBlock: 14, marginInline: 8, backgroundColor: 'var(--color-border)'},
  labels: {display: 'flex', flexDirection: 'column', gap: 6},
  label: {display: 'inline-flex', alignItems: 'center', gap: 8},
  dot: (color: string) => ({backgroundColor: color}),
  dotBase: {width: 9, height: 9, borderRadius: 5, flexShrink: 0},
});

// ============= GLYPHS =============

/** The status, drawn. While work is going on, the pie shows how much is done. */
function StateGlyph({state, share = 0.5, size = 16}: {state: StateId; share?: number; size?: number}) {
  const ink = STATE_INK[state];
  const part = state === 'review' ? 0.78 : Math.min(0.94, Math.max(0.12, share));
  const angle = part * Math.PI * 2;
  const x = 8 + 3.6 * Math.sin(angle);
  const y = 8 - 3.6 * Math.cos(angle);
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0, display: 'block'}}>
      {state === 'backlog' && <circle cx="8" cy="8" r="6.2" fill="none" stroke={ink} strokeWidth="1.6" strokeDasharray="1.9 2" />}
      {state === 'todo' && <circle cx="8" cy="8" r="6.2" fill="none" stroke={ink} strokeWidth="1.6" />}
      {(state === 'progress' || state === 'review') && (
        <>
          <circle cx="8" cy="8" r="6.2" fill="none" stroke={ink} strokeWidth="1.6" />
          <path d={\`M8 8V4.4A3.6 3.6 0 \${part > 0.5 ? 1 : 0} 1 \${x.toFixed(2)} \${y.toFixed(2)}z\`} fill={ink} />
        </>
      )}
      {(state === 'done' || state === 'canceled') && (
        <>
          <circle cx="8" cy="8" r="7" fill={ink} />
          <path
            d={state === 'done' ? 'm4.9 8.2 2.2 2.2 4-4.5' : 'm5.7 5.7 4.6 4.6m0-4.6-4.6 4.6'}
            fill="none"
            stroke="var(--color-background-body)"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

function PriorityGlyph({priority}: {priority: PriorityId}) {
  const level = {urgent: 4, high: 3, medium: 2, low: 1, none: 0}[priority];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0, display: 'block'}}>
      {priority === 'urgent' ? (
        <>
          <rect x="1" y="1" width="14" height="14" rx="4" fill="var(--id-red)" />
          <path d="M8 4.2v4.6M8 11.4v.4" stroke="var(--color-background-body)" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        [0, 1, 2].map(bar => (
          <rect
            key={bar}
            x={1.5 + bar * 4.8}
            y={priority === 'none' ? 7 : 10 - bar * 3.6}
            width="3.2"
            height={priority === 'none' ? 2 : 4 + bar * 3.6}
            rx="1"
            fill={bar < level ? 'var(--color-text-primary)' : 'var(--id-gray)'}
            opacity={bar < level || priority === 'none' ? 1 : 0.4}
          />
        ))
      )}
    </svg>
  );
}

function PullGlyph({state}: {state: Pull['state']}) {
  const ink = {open: 'var(--id-green)', merged: 'var(--id-plum)', draft: 'var(--id-gray)'}[state];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" style={{display: 'block', flexShrink: 0}}>
      <circle cx="4" cy="3.5" r="1.9" />
      <circle cx="4" cy="12.5" r="1.9" />
      <path d="M4 5.6v4.8" />
      {state === 'merged' ? (
        <>
          <circle cx="12.2" cy="8.6" r="1.9" />
          <path d="M4 5.6c.6 2 2.6 3 6 3" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12.5" r="1.9" />
          <path d={state === 'draft' ? 'M12 4.2v.1M12 7.4v.1' : 'M12 10.4V6a2.5 2.5 0 0 0-2.5-2.5H8'} strokeWidth={state === 'draft' ? 2.2 : 1.6} />
        </>
      )}
    </svg>
  );
}

function CheckGlyph({state}: {state: CheckState}) {
  if (state === 'run') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" {...stylex.props(s.spinner)}>
        <circle cx="7" cy="7" r="5.2" fill="none" stroke="var(--id-amber)" strokeWidth="1.8" opacity="0.3" />
        <path d="M7 1.8A5.2 5.2 0 0 1 12.2 7" fill="none" stroke="var(--id-amber)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke={state === 'pass' ? 'var(--id-green)' : 'var(--id-red)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={state === 'pass' ? 'm2.5 7.3 3 3 6-6.6' : 'm3.3 3.3 7.4 7.4m0-7.4-7.4 7.4'} />
    </svg>
  );
}

function TeamMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="20" height="20" rx="6" fill="var(--color-accent)" />
      <path d="M5.5 7.2 10 4.8l4.5 2.4L10 9.6zM5.5 10.3l4.5 2.4 4.5-2.4M5.5 13.2l4.5 2.4 4.5-2.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Face({who, size = 20}: {who: PersonId; size?: 16 | 20 | 24}) {
  return <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={size} />;
}

// ============= DIAGRAM =============

/** What goes wrong, on one clock. It is laid out again for phones, so the words stay readable. */
function RetryDiagram({width}: {width: number}) {
  const left = 4;
  const right = width - 4;
  const at = (seconds: number) => left + (seconds / 13) * (right - left);
  const us = 42;
  const them = 128;
  const isTight = width < 500;
  const ink = 'var(--color-text-primary)';
  const soft = 'var(--color-text-secondary)';
  const bad = 'var(--id-red)';
  const drop = (x: number, color: string, isUp = false) => (
    <g stroke={color} fill={color}>
      <path d={\`M\${x} \${isUp ? them - 7 : us + 7}V\${isUp ? us + 14 : them - 14}\`} strokeWidth="1.5" fill="none" />
      <path d={isUp ? \`M\${x - 4.5} \${us + 15}l4.5 -8 4.5 8z\` : \`M\${x - 4.5} \${them - 15}l4.5 8 4.5 -8z\`} stroke="none" />
    </g>
  );
  return (
    <svg viewBox={\`0 0 \${width} 158\`} role="img" aria-label="We send a charge. No answer comes for 10 seconds, so we send it again. The provider had accepted the first one, so the customer pays twice." {...stylex.props(s.figureSvg)}>
      <g fontSize="13" fill={soft}>
        <text x={left} y="16" fontWeight="600" fill={ink}>
          Checkout
        </text>
        <text x={left} y={them + 24} fontWeight="600" fill={ink}>
          Payment provider
        </text>
      </g>
      <path d={\`M\${left} \${us}H\${right}M\${left} \${them}H\${right}\`} stroke="var(--color-border-emphasized)" strokeWidth="1.5" />
      <rect x={at(0.6)} y={us - 5} width={at(10) - at(0.6)} height="10" rx="5" fill="var(--id-track)" />
      <text x={at(5.2)} y={us + 26} textAnchor="middle" fontSize="13" fill={soft}>
        {isTight ? '10 s, no answer' : 'We wait 10 seconds and hear nothing'}
      </text>
      {drop(at(0.6), ink)}
      {drop(at(10), bad)}
      {drop(at(12.4), soft, true)}
      <circle cx={at(0.6)} cy={us} r="6" fill={ink} />
      <circle cx={at(0.6)} cy={them} r="6" fill={ink} />
      <circle cx={at(10)} cy={us} r="6" fill={bad} />
      <circle cx={at(10)} cy={them} r="6" fill={bad} />
      <circle cx={at(12.4)} cy={them} r="4.5" fill={soft} />
      <circle cx={at(12.4)} cy={us} r="4.5" fill={soft} />
      <g fontSize="13" fontWeight="600">
        <text x={at(0.6) + 14} y={them - 12} fill={ink}>
          {isTight ? '$48' : 'Charged $48'}
        </text>
        <text x={at(10) - 13} y={them - 12} textAnchor="end" fill={bad}>
          {isTight ? '$48 again' : 'Charged $48 again'}
        </text>
        <text x={at(10)} y="16" textAnchor={isTight ? 'end' : 'middle'} dx={isTight ? 6 : 0} fill={bad}>
          Retry
        </text>
      </g>
      <text x={right} y={them + 24} textAnchor="end" fontSize="13" fill={soft}>
        {isTight ? 'First answer at 12 s' : 'The first answer arrives at 12 seconds'}
      </text>
    </svg>
  );
}

// ============= PIECES =============

interface PickMenuProps {
  label: string;
  items: DropdownMenuItemData[];
  look: 'panel' | 'chip' | 'glyph';
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  children: ReactNode;
}

/** One menu for every property, wherever that property shows up. */
function PickMenu({label, items, look, isOpen, onOpenChange, children}: PickMenuProps) {
  return (
    <DropdownMenu
      items={items}
      hasChevron={false}
      menuWidth={224}
      isMenuOpen={isOpen}
      onOpenChange={onOpenChange}
      renderTrigger={trigger => (
        <button type="button" {...trigger} aria-label={label} {...stylex.props(look === 'panel' && s.propValue, look === 'chip' && s.chip, look === 'glyph' && s.glyphButton)}>
          {children}
        </button>
      )}
    />
  );
}

function Checked({isOn}: {isOn: boolean}) {
  return isOn ? <Icon icon={CheckIcon} size="sm" color="accent" /> : null;
}

/** Marks people and pull requests inside a comment. */
function Words({text}: {text: string}) {
  return text.split(/([@#]\\w+)/g).map((part, i) =>
    /^[@#]/.test(part) ? (
      <span key={i} {...stylex.props(s.mention)}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function EventGlyph({kind}: {kind: ReactNode}) {
  if (kind === 'pull') return <PullGlyph state="open" />;
  if (kind === 'merged') return <PullGlyph state="merged" />;
  if (STATES.some(state => state.id === kind)) return <StateGlyph state={kind as StateId} />;
  if (PRIORITIES.some(priority => priority.id === kind)) return <PriorityGlyph priority={kind as PriorityId} />;
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
      <circle cx="4" cy="4" r="3.5" fill="var(--id-gray)" />
    </svg>
  );
}

function PullRow({pull, onRerun, onMerge, onReady}: {pull: Pull; onRerun: () => void; onMerge: () => void; onReady: () => void}) {
  const failed = pull.checks.filter(check => check.state === 'fail');
  const isRunning = pull.checks.some(check => check.state === 'run');
  const word = isRunning ? 'Running' : failed.length > 0 ? \`\${failed.map(check => check.name).join(', ')} failed\` : 'Checks passed';
  return (
    <li {...stylex.props(s.pull)}>
      <span {...stylex.props(s.pullGlyph)}>
        <PullGlyph state={pull.state} />
      </span>
      <div style={{minWidth: 0}}>
        <div {...stylex.props(s.pullTitle)}>{pull.title}</div>
        <div {...stylex.props(s.pullMeta)}>
          <span>#{pull.number}</span>
          <span {...stylex.props(s.pullBranch)}>{pull.branch}</span>
          <span>
            <span {...stylex.props(s.added)}>+{pull.added}</span>
            {pull.removed > 0 && <span {...stylex.props(s.removed)}> −{pull.removed}</span>}
          </span>
        </div>
      </div>
      <div {...stylex.props(s.pullEnd)}>
        {pull.state === 'merged' ? (
          <span {...stylex.props(s.checks)}>Merged</span>
        ) : (
          <>
            <span {...stylex.props(s.checks, failed.length > 0 && s.checksFail)}>
              <CheckGlyph state={isRunning ? 'run' : failed.length > 0 ? 'fail' : 'pass'} />
              {word}
            </span>
            {failed.length > 0 || isRunning ? (
              <Button label="Run again" size="sm" variant="secondary" isDisabled={isRunning} onClick={onRerun} />
            ) : pull.state === 'draft' ? (
              <Button label="Mark ready" size="sm" variant="secondary" onClick={onReady} />
            ) : (
              <Button label="Merge" size="sm" variant="primary" onClick={onMerge} />
            )}
          </>
        )}
      </div>
    </li>
  );
}

function Comment({entry, onReact, onReply}: {entry: Extract<Entry, {kind: 'comment'}>; onReact: (mood: Mood) => void; onReply: (text: string) => void}) {
  const [draft, setDraft] = useState('');
  const spare = MOODS.filter(mood => !entry.reactions.some(reaction => reaction.mood === mood.id));
  return (
    <div {...stylex.props(s.comment)}>
      <div {...stylex.props(s.commentMain)}>
        <div {...stylex.props(s.commentWho)}>
          {PEOPLE[entry.who].name}
          <span {...stylex.props(s.when)}>{entry.when}</span>
        </div>
        <p {...stylex.props(s.commentText)}>
          <Words text={entry.text} />
        </p>
        <div {...stylex.props(s.reactions)}>
          {entry.reactions.map(reaction => {
            const isMine = reaction.who.includes(YOU);
            const mood = MOODS.find(item => item.id === reaction.mood) ?? MOODS[0];
            const names = reaction.who.map(firstName).join(', ');
            return (
              <button key={mood.id} type="button" aria-pressed={isMine} aria-label={\`\${mood.name}, \${names}\`} title={names} onClick={() => onReact(mood.id)} {...stylex.props(s.reaction, isMine && s.reactionMine)}>
                <Icon icon={mood.icon} size="xsm" color="inherit" />
                {reaction.who.length}
              </button>
            );
          })}
          <DropdownMenu
            hasChevron={false}
            menuWidth={160}
            items={spare.map(mood => ({id: mood.id, label: mood.name, icon: mood.icon, onClick: () => onReact(mood.id)}))}
            button={{label: 'Add a reaction', isIconOnly: true, size: 'sm', variant: 'ghost', icon: <Icon icon={SmilePlusIcon} size="sm" color="secondary" />}}
          />
        </div>
      </div>
      {entry.replies.map((reply, i) => (
        <div key={i} {...stylex.props(s.reply)}>
          <Face who={reply.who} size={24} />
          <div>
            <div {...stylex.props(s.commentWho)}>
              {PEOPLE[reply.who].name}
              <span {...stylex.props(s.when)}>{reply.when}</span>
            </div>
            <p {...stylex.props(s.commentText)}>
              <Words text={reply.text} />
            </p>
          </div>
        </div>
      ))}
      <form
        {...stylex.props(s.reply)}
        onSubmit={event => {
          event.preventDefault();
          if (draft.trim() === '') return;
          onReply(draft.trim());
          setDraft('');
        }}>
        <Face who={YOU} size={24} />
        <input aria-label={\`Reply to \${firstName(entry.who)}\`} placeholder="Reply" value={draft} onChange={event => setDraft(event.target.value)} {...stylex.props(s.replyField)} />
      </form>
    </div>
  );
}

// ============= PAGE =============

type Menu = 'state' | 'priority' | 'who' | null;

export default function IssueDetail() {
  const toast = useToast();
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [state, setState] = useState<StateId>('progress');
  const [priority, setPriority] = useState<PriorityId>('urgent');
  const [who, setWho] = useState<PersonId>('maya');
  const [cycle, setCycle] = useState(CYCLES[0]);
  const [estimate, setEstimate] = useState('5 points');
  const [labels, setLabels] = useState(['payments', 'webhooks', 'sev2']);
  const [watchers, setWatchers] = useState<PersonId[]>(['priya', 'jordan', 'sam']);
  const [subs, setSubs] = useState(SUB_ISSUES);
  const [pulls, setPulls] = useState(PULLS);
  const [entries, setEntries] = useState(ENTRIES);
  const [filter, setFilter] = useState('all');
  const [menu, setMenu] = useState<Menu>(null);
  const [newSub, setNewSub] = useState('');
  const [draft, setDraft] = useState('');
  const [running, setRunning] = useState<number | null>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  const doneCount = subs.filter(sub => sub.state === 'done').length;
  const share = subs.length === 0 ? 0 : doneCount / subs.length;
  const isWatching = watchers.includes(YOU);

  const log = (text: string, glyph: ReactNode = 'dot') => setEntries(list => [...list, {kind: 'event', id: \`n\${list.length}\`, who: YOU, text, when: 'Just now', glyph}]);

  const changeState = (next: StateId) => {
    if (next === state) return;
    setState(next);
    log(\`moved this to \${stateName(next)}\`, next);
  };
  const changeSub = (key: string, next: StateId) => setSubs(list => list.map(sub => (sub.key === key ? {...sub, state: next} : sub)));
  const changePull = (number: number, patch: Partial<Pull>) => setPulls(list => list.map(pull => (pull.number === number ? {...pull, ...patch} : pull)));

  // A rerun takes a moment, then every check passes.
  useEffect(() => {
    if (running === null) return;
    const timer = window.setTimeout(() => {
      setPulls(list => list.map(pull => (pull.number === running ? {...pull, checks: pull.checks.map(check => ({...check, state: 'pass' as const}))} : pull)));
      setRunning(null);
    }, RERUN_MS);
    return () => window.clearTimeout(timer);
  }, [running]);

  // S, P, A and C work from anywhere except a text field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || target.isContentEditable || /INPUT|TEXTAREA/.test(target.tagName)) return;
      const next = {s: 'state', p: 'priority', a: 'who'}[event.key] as Menu | undefined;
      if (next) {
        event.preventDefault();
        setMenu(next);
      }
      if (event.key === 'c') {
        event.preventDefault();
        composer.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const merge = (pull: Pull) => {
    changePull(pull.number, {state: 'merged'});
    changeSub(pull.closes, 'done');
    log(\`merged #\${pull.number}, which closed \${pull.closes}\`, 'merged');
  };

  const addSub = () => {
    const title = newSub.trim();
    if (title === '') return;
    setSubs(list => [...list, {key: \`PLAT-\${495 + list.length}\`, title, state: 'todo', who}]);
    setNewSub('');
  };

  const send = () => {
    const text = draft.trim();
    if (text === '') return;
    setEntries(list => [...list, {kind: 'comment', id: \`n\${list.length}\`, who: YOU, text, when: 'Just now', reactions: [], replies: []}]);
    setDraft('');
    if (filter === 'changes') setFilter('all');
  };

  const react = (id: string, mood: Mood) =>
    setEntries(list =>
      list.map(entry => {
        if (entry.id !== id || entry.kind !== 'comment') return entry;
        const found = entry.reactions.find(reaction => reaction.mood === mood);
        const reactions = found
          ? entry.reactions
              .map(reaction => (reaction.mood !== mood ? reaction : {...reaction, who: reaction.who.includes(YOU) ? reaction.who.filter(person => person !== YOU) : [...reaction.who, YOU]}))
              .filter(reaction => reaction.who.length > 0)
          : [...entry.reactions, {mood, who: [YOU]}];
        return {...entry, reactions};
      }),
    );

  const stateItems = (current: StateId, onPick: (next: StateId) => void): DropdownMenuItemData[] =>
    STATES.map(item => ({id: item.id, label: item.name, icon: <StateGlyph state={item.id} />, endContent: <Checked isOn={item.id === current} />, onClick: () => onPick(item.id)}));

  /** One list, shown as rows in the panel and as chips on a small screen. */
  const properties: {name: string; label: string; items: DropdownMenuItemData[]; value: ReactNode; menu?: Menu; isBreak?: boolean}[] = [
    {
      name: 'Status',
      label: \`Status, \${stateName(state)}\`,
      menu: 'state',
      items: stateItems(state, changeState),
      value: (
        <>
          <StateGlyph state={state} share={share} /> {stateName(state)}
        </>
      ),
    },
    {
      name: 'Priority',
      label: \`Priority, \${PRIORITIES.find(item => item.id === priority)?.name}\`,
      menu: 'priority',
      items: PRIORITIES.map(item => ({
        id: item.id,
        label: item.name,
        icon: <PriorityGlyph priority={item.id} />,
        endContent: <Checked isOn={item.id === priority} />,
        onClick: () => {
          if (item.id === priority) return;
          setPriority(item.id);
          log(item.id === 'none' ? 'removed the priority' : \`set the priority to \${item.name}\`, item.id);
        },
      })),
      value: (
        <>
          <PriorityGlyph priority={priority} /> {PRIORITIES.find(item => item.id === priority)?.name}
        </>
      ),
    },
    {
      name: 'Assignee',
      label: \`Assignee, \${PEOPLE[who].name}\`,
      menu: 'who',
      items: PERSON_IDS.map(id => ({
        id,
        label: PEOPLE[id].name,
        icon: <Face who={id} />,
        endContent: <Checked isOn={id === who} />,
        onClick: () => {
          if (id === who) return;
          setWho(id);
          log(id === YOU ? 'took this' : \`assigned this to \${firstName(id)}\`, 'person');
        },
      })),
      value: (
        <>
          <Face who={who} /> {PEOPLE[who].name}
        </>
      ),
    },
    {
      name: 'Estimate',
      label: \`Estimate, \${estimate}\`,
      isBreak: true,
      items: ESTIMATES.map(item => ({id: item, label: item, endContent: <Checked isOn={item === estimate} />, onClick: () => setEstimate(item)})),
      value: estimate,
    },
    {
      name: 'Sprint',
      label: \`Sprint, \${cycle}\`,
      items: CYCLES.map(item => ({
        id: item,
        label: item,
        endContent: <Checked isOn={item === cycle} />,
        onClick: () => {
          if (item === cycle) return;
          setCycle(item);
          log(item === 'No sprint' ? 'took this out of the sprint' : \`moved this to \${item}\`, 'dot');
        },
      })),
      value: cycle,
    },
    {
      name: 'Labels',
      label: 'Labels',
      items: LABELS.map(item => ({
        id: item.id,
        label: item.name,
        icon: <span {...stylex.props(s.dotBase, s.dot(item.ink))} />,
        endContent: <Checked isOn={labels.includes(item.id)} />,
        hasCloseOnSelect: false,
        onClick: () => setLabels(list => (list.includes(item.id) ? list.filter(id => id !== item.id) : [...list, item.id])),
      })),
      value:
        labels.length === 0 ? (
          'None'
        ) : (
          <span {...stylex.props(!isNarrow && s.labels, isNarrow && s.label)}>
            {LABELS.filter(item => labels.includes(item.id)).map(item => (
              <span key={item.id} {...stylex.props(s.label)}>
                <span {...stylex.props(s.dotBase, s.dot(item.ink))} />
                {item.name}
              </span>
            ))}
          </span>
        ),
    },
  ];

  const shown = entries.filter(entry => filter === 'all' || (filter === 'comments' ? entry.kind === 'comment' : entry.kind === 'event'));

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.trail)}>
                <span {...stylex.props(s.trailTeam)}>
                  <TeamMark />
                  {isPhone ? null : 'Platform'}
                </span>
                <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />
                <span {...stylex.props(s.trailKey)}>PLAT-482</span>
              </div>
              <IconButton
                label="Copy branch name"
                tooltip="Copy branch name"
                variant="ghost"
                icon={<Icon icon={GitBranchIcon} size="sm" />}
                onClick={() => {
                  void navigator.clipboard?.writeText(BRANCH).catch(() => undefined);
                  toast({body: \`Copied \${BRANCH}\`});
                }}
              />
              <Button
                label={isWatching ? 'Watching' : 'Watch'}
                variant={isWatching ? 'secondary' : 'ghost'}
                aria-pressed={isWatching}
                icon={<Icon icon={isWatching ? BellRingIcon : BellIcon} size="sm" />}
                onClick={() => setWatchers(list => (isWatching ? list.filter(id => id !== YOU) : [...list, YOU]))}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="PLAT-482">
            <div {...stylex.props(s.column)}>
              <h1 contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} onKeyDown={event => event.key === 'Enter' && (event.preventDefault(), event.currentTarget.blur())} {...stylex.props(s.title)}>
                Customers are charged twice when a payment times out
              </h1>
              {isNarrow && (
                <div {...stylex.props(s.chips)}>
                  {properties.map(item => (
                    <PickMenu key={item.name} label={item.label} items={item.items} look="chip" isOpen={item.menu ? menu === item.menu : undefined} onOpenChange={item.menu ? isOpen => setMenu(isOpen ? (item.menu ?? null) : null) : undefined}>
                      {item.value}
                    </PickMenu>
                  ))}
                </div>
              )}
              <p {...stylex.props(s.prose)}>
                If the payment provider takes more than 10 seconds to answer, checkout decides the charge failed and sends it again. The provider had already accepted the first one, so the customer pays twice for one order.
              </p>
              <figure {...stylex.props(s.figure)}>
                <RetryDiagram width={isPhone ? 334 : 680} />
              </figure>
              <p {...stylex.props(s.prose)}>
                We added retries in March without an idempotency key, so the provider cannot tell the second try from a new order. Support has confirmed 14 double charges since June 18.
              </p>
              <h2 {...stylex.props(s.subhead)}>To reproduce</h2>
              <ol {...stylex.props(s.steps)}>
                <li {...stylex.props(s.step)}>
                  In staging, turn on <span {...stylex.props(s.code)}>payments.debug.slow_webhook</span>
                </li>
                <li {...stylex.props(s.step)}>Buy anything and wait for the page to say the payment is still going through</li>
                <li {...stylex.props(s.step)}>Open the provider's dashboard and find two charges for the same order</li>
              </ol>

              <section {...stylex.props(s.section)} aria-label="Sub-issues">
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2} xstyle={s.sectionName}>
                    Sub-issues
                  </Heading>
                  <span {...stylex.props(s.sectionCount)} aria-live="polite">
                    {doneCount} of {subs.length} done
                  </span>
                </div>
                <div {...stylex.props(s.strip)} aria-hidden="true">
                  {[...subs]
                    .sort((a, b) => STATES.findIndex(item => item.id === b.state) - STATES.findIndex(item => item.id === a.state))
                    .map(sub => (
                      <span key={sub.key} {...stylex.props(s.stripBase, s.stripPart(sub.state === 'todo' || sub.state === 'backlog' || sub.state === 'canceled' ? 'var(--id-track)' : STATE_INK[sub.state]))} />
                    ))}
                </div>
                <ul {...stylex.props(s.rows)}>
                  {subs.map(sub => (
                    <li key={sub.key} {...stylex.props(s.row)}>
                      <PickMenu label={\`\${sub.title}, \${stateName(sub.state)}\`} look="glyph" items={stateItems(sub.state, next => changeSub(sub.key, next))}>
                        <StateGlyph state={sub.state} />
                      </PickMenu>
                      <span {...stylex.props(s.rowKey)}>{sub.key}</span>
                      <span {...stylex.props(s.rowTitle, sub.state === 'done' && s.rowTitleDone)}>{sub.title}</span>
                      <Face who={sub.who} size={24} />
                    </li>
                  ))}
                </ul>
                <form
                  {...stylex.props(s.addRow)}
                  onSubmit={event => {
                    event.preventDefault();
                    addSub();
                  }}>
                  <Icon icon={PlusIcon} size="sm" color="secondary" />
                  <input aria-label="Add a sub-issue" placeholder="Add a sub-issue" value={newSub} onChange={event => setNewSub(event.target.value)} {...stylex.props(s.addField)} />
                  {newSub.trim() !== '' && <Button label="Add" size="sm" type="submit" variant="primary" />}
                </form>
              </section>

              <section {...stylex.props(s.section)} aria-label="Pull requests">
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2} xstyle={s.sectionName}>
                    Pull requests
                  </Heading>
                  <span {...stylex.props(s.sectionCount)}>
                    {pulls.filter(pull => pull.state === 'merged').length} of {pulls.length} merged
                  </span>
                </div>
                <ul {...stylex.props(s.rows)}>
                  {pulls.map(pull => (
                    <PullRow
                      key={pull.number}
                      pull={pull}
                      onRerun={() => {
                        changePull(pull.number, {checks: pull.checks.map(check => ({...check, state: check.state === 'fail' ? 'run' : check.state}))});
                        setRunning(pull.number);
                      }}
                      onReady={() => {
                        changePull(pull.number, {state: 'open'});
                        changeSub(pull.closes, 'review');
                      }}
                      onMerge={() => merge(pull)}
                    />
                  ))}
                </ul>
              </section>

              <section {...stylex.props(s.section)} aria-label="Activity">
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2} xstyle={s.sectionName}>
                    Activity
                  </Heading>
                  <div {...stylex.props(s.sectionEnd)}>
                    <SegmentedControl label="Show" size="sm" value={filter} onChange={setFilter}>
                      <SegmentedControlItem value="all" label="All" />
                      <SegmentedControlItem value="comments" label="Comments" />
                      <SegmentedControlItem value="changes" label="Changes" />
                    </SegmentedControl>
                  </div>
                </div>
                <ol {...stylex.props(s.feed)}>
                  {shown.map((entry, i) => (
                    <li key={entry.id} {...stylex.props(s.entry)}>
                      {i < shown.length - 1 && <span {...stylex.props(s.thread)} aria-hidden="true" />}
                      {entry.kind === 'event' ? (
                        <>
                          <span {...stylex.props(s.eventDot)}>
                            <EventGlyph kind={entry.glyph} />
                          </span>
                          <span {...stylex.props(s.eventText)}>
                            <span {...stylex.props(s.eventWho)}>{firstName(entry.who)}</span> {entry.text}
                            <span {...stylex.props(s.when)}>{entry.when}</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <span {...stylex.props(s.eventDot)} style={{marginBlockStart: 10}}>
                            <Face who={entry.who} size={24} />
                          </span>
                          <Comment
                            entry={entry}
                            onReact={mood => react(entry.id, mood)}
                            onReply={text => setEntries(list => list.map(item => (item.id === entry.id && item.kind === 'comment' ? {...item, replies: [...item.replies, {who: YOU, text, when: 'Just now'}]} : item)))}
                          />
                        </>
                      )}
                    </li>
                  ))}
                </ol>
                <div {...stylex.props(s.entry)}>
                  <div {...stylex.props(s.composer)}>
                    <textarea
                      ref={composer}
                      aria-label="Comment"
                      placeholder="Write a comment"
                      value={draft}
                      rows={2}
                      onChange={event => setDraft(event.target.value)}
                      onKeyDown={event => event.key === 'Enter' && (event.metaKey || event.ctrlKey) && send()}
                      {...stylex.props(s.composerField)}
                    />
                    <div {...stylex.props(s.composerEnd)}>
                      {state !== 'done' && (
                        <Button
                          label={draft.trim() === '' ? 'Mark done' : 'Comment and mark done'}
                          variant="ghost"
                          onClick={() => {
                            send();
                            changeState('done');
                          }}
                        />
                      )}
                      <Button label="Comment" variant="primary" isDisabled={draft.trim() === ''} onClick={send} />
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={288} padding={0} hasDivider label="Properties">
              <div {...stylex.props(s.side)}>
                {properties.map(item => (
                  <div key={item.name}>
                    {item.isBreak && <div {...stylex.props(s.propRule)} />}
                    <div {...stylex.props(s.prop)}>
                      <span {...stylex.props(s.propName)}>{item.name}</span>
                      <PickMenu label={item.label} items={item.items} look="panel" isOpen={item.menu ? menu === item.menu : undefined} onOpenChange={item.menu ? isOpen => setMenu(isOpen ? (item.menu ?? null) : null) : undefined}>
                        {item.value}
                      </PickMenu>
                    </div>
                  </div>
                ))}
                <div {...stylex.props(s.propRule)} />
                <div {...stylex.props(s.prop)}>
                  <span {...stylex.props(s.propName)}>Reporter</span>
                  <span {...stylex.props(s.propValue, s.propFixed)}>
                    <Face who="priya" /> Priya Nair
                  </span>
                </div>
                <div {...stylex.props(s.prop)}>
                  <span {...stylex.props(s.propName)}>Watching</span>
                  <span {...stylex.props(s.propValue, s.propFixed)}>
                    <AvatarGroup size={24} aria-label={watchers.map(firstName).join(', ')}>
                      {watchers.map(id => (
                        <Avatar key={id} name={PEOPLE[id].name} src={PEOPLE[id].src} size={24} />
                      ))}
                    </AvatarGroup>
                  </span>
                </div>
              </div>
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};