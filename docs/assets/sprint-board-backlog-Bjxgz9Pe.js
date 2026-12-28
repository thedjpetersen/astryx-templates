var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sprint Board: this sprint and what comes next, side by side.
 *
 * Frame: LayoutHeader (sprint, people, finish) | LayoutContent: the sprint's
 * capacity as one block per point beside the team's velocity, then two panes:
 * the ranked backlog 372 and a board of four columns.
 *
 * Points are the page's unit. Every block in the strip is one point of one
 * story, so pointing at a story lights its blocks, and pointing at a backlog
 * story shows the blocks it would take, in red past the limit. The line in the
 * backlog is where the next sprint would end at the team's average velocity.
 *
 * Drag stories between the panes, between columns and up and down the backlog.
 * The menu on each story does the same without a mouse. Finishing the sprint
 * adds a bar to the velocity and sends open stories back to the backlog.
 *
 * Responsive contract:
 * - >1180px: backlog and board together.
 * - <=1180px: one at a time, picked with tabs. The board scrolls sideways.
 * - <=640px: the four columns stack into one list; velocity goes under the strip.
 *
 * Container policy: a card is a story on the board. The backlog is plain rows.
 *
 * Color policy: tokens, coral for the brand, one ink per state and per theme.
 *
 * Fixture policy: fixed stories, people and past sprints. Four days are left.
 */

import {useRef, useState, type CSSProperties, type DragEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu, type DropdownMenuOption} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {ArrowDownToLineIcon, ArrowUpToLineIcon, CheckIcon, OctagonMinusIcon, PlusIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

type Place = 'backlog' | 'todo' | 'progress' | 'review' | 'done';
type Column = Exclude<Place, 'backlog'>;
type PersonId = 'maya' | 'priya' | 'jonas' | 'leo' | 'sam';
type ThemeId = 'topup' | 'cards' | 'safety' | 'money';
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

const PEOPLE: {id: PersonId; name: string; src: string}[] = [
  {id: 'maya', name: 'Maya Chen', src: portrait('#CFE0FF', '#F1C9A5', '#23222B', '#2F55D4', 'bob')},
  {id: 'priya', name: 'Priya Nair', src: portrait('#FFD9C7', '#B97B4F', '#1F1714', '#B4402F', 'long')},
  {id: 'jonas', name: 'Jonas Weber', src: portrait('#CFE6D8', '#F2CDB0', '#B5622B', '#17603F', 'short')},
  {id: 'leo', name: 'Leo Martins', src: portrait('#FBE7B2', '#8A5A3B', '#17120F', '#8A5B00', 'curly')},
  {id: 'sam', name: 'Sam Okafor', src: portrait('#E4DAFB', '#6F452C', '#120D0B', '#6B3FC4', 'short')},
];

const THEMES: Record<ThemeId, {name: string; ink: string}> = {
  topup: {name: 'Top-ups', ink: 'var(--sb-topup)'},
  cards: {name: 'Cards', ink: 'var(--sb-cards)'},
  safety: {name: 'Safety', ink: 'var(--sb-safety)'},
  money: {name: 'Money tools', ink: 'var(--sb-money)'},
};

const COLUMNS: {id: Column; name: string}[] = [
  {id: 'todo', name: 'To do'},
  {id: 'progress', name: 'In progress'},
  {id: 'review', name: 'In review'},
  {id: 'done', name: 'Done'},
];

interface Story {
  id: string;
  name: string;
  theme: ThemeId;
  points: number;
  /** 0 is none, 3 is high. */
  weight: number;
  who?: PersonId;
  place: Place;
  /** Why it cannot move, when it cannot. */
  stuck?: string;
}

function story(id: number, name: string, theme: ThemeId, points: number, weight: number, place: Place, who?: PersonId, stuck?: string): Story {
  return {id: \`WAL-\${id}\`, name, theme, points, weight, place, who, stuck};
}

/** The order here is the order on the page. */
const STORIES: Story[] = [
  story(318, 'Quick amounts for topping up', 'topup', 2, 2, 'todo', 'leo'),
  story(327, 'Rename someone you pay often', 'money', 2, 1, 'todo', 'jonas'),
  story(331, 'Email a receipt for each top-up', 'topup', 1, 1, 'todo', 'sam'),
  story(302, 'Connect a bank account', 'topup', 8, 3, 'progress', 'priya'),
  story(309, 'Limit how much you can top up in a day', 'safety', 3, 3, 'progress', 'sam', 'Waiting for legal'),
  story(314, 'Try again after a failed top-up', 'topup', 3, 2, 'progress', 'jonas'),
  story(305, 'Top up with Apple Pay', 'topup', 5, 3, 'review', 'maya'),
  story(311, 'Choose where the money comes from', 'topup', 3, 2, 'review', 'leo'),
  story(298, 'Top up with a debit card', 'topup', 5, 3, 'done', 'maya'),
  story(300, 'Show the fee before you pay', 'safety', 3, 2, 'done', 'priya'),
  story(307, 'New balance on the home screen', 'money', 2, 1, 'done', 'jonas'),

  story(334, 'Top up on the same day every month', 'topup', 5, 3, 'backlog'),
  story(336, 'Warn me when my balance is low', 'money', 3, 3, 'backlog'),
  story(321, 'Report a charge that is wrong', 'safety', 8, 3, 'backlog'),
  story(340, 'Freeze a card from the list', 'cards', 2, 2, 'backlog'),
  story(329, 'Download a statement as a PDF', 'money', 3, 2, 'backlog'),
  story(342, 'Split a bill with friends', 'money', 8, 2, 'backlog'),
  story(338, 'Check names against new sanctions lists', 'safety', 5, 2, 'backlog'),
  story(345, 'Reward people who invite a friend', 'money', 5, 1, 'backlog'),
  story(347, 'See spending by category', 'money', 8, 1, 'backlog'),
  story(350, 'Add a card to Google Pay', 'cards', 5, 1, 'backlog'),
  story(351, 'Dark card designs', 'cards', 2, 0, 'backlog'),
];

const CAPACITY = 40;
const EACH = 8;
const POINTS = [1, 2, 3, 5, 8];
const PAST = [
  {name: '18', points: 31},
  {name: '19', points: 34},
  {name: '20', points: 29},
  {name: '21', points: 38},
  {name: '22', points: 36},
  {name: '23', points: 36},
];

function total(stories: Story[]): number {
  return stories.reduce((sum, item) => sum + item.points, 0);
}
function pointsWord(points: number): string {
  return \`\${points} \${points === 1 ? 'point' : 'points'}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#C43D1D, #FF9474)',
  '--color-text-accent': 'light-dark(#B93718, #FF9E81)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B0F07)',
  '--color-background-body': 'light-dark(#F4F4F6, #111215)',
  '--color-background-surface': 'light-dark(#F4F4F6, #111215)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1E22)',
  '--color-background-popover': 'light-dark(#FFFFFF, #25282D)',
  '--color-text-primary': 'light-dark(#1A1B20, #ECEDF0)',
  '--color-text-secondary': 'light-dark(#5C5F69, #A3A6B0)',
  '--color-border': 'light-dark(#DFE0E5, #2C2F35)',
  '--sb-todo': 'light-dark(#9A9DA8, #7A7E89)',
  '--sb-progress': 'light-dark(#C27A00, #F0B04A)',
  '--sb-review': 'light-dark(#3A5FD9, #86A2FF)',
  '--sb-done': 'light-dark(#1F8455, #56CB94)',
  '--sb-over': 'light-dark(#CC2F2A, #FF7F75)',
  '--sb-over-soft': 'light-dark(#FBE3E0, #42201F)',
  '--sb-room': 'light-dark(#E3E4E9, #282B31)',
  '--sb-topup': 'light-dark(#2C6BC9, #7FB2FF)',
  '--sb-cards': 'light-dark(#8A3FA8, #D59AEF)',
  '--sb-safety': 'light-dark(#1B7A5A, #63CBA5)',
  '--sb-money': 'light-dark(#96610B, #E3B25A)',
  '--sb-lift': 'light-dark(rgba(20, 22, 32, 0.09), rgba(0, 0, 0, 0.4))',
} as CSSProperties;

const INK: Record<Column, string> = {todo: 'var(--sb-todo)', progress: 'var(--sb-progress)', review: 'var(--sb-review)', done: 'var(--sb-done)'};

const ONE_PANE = '@media (max-width: 1180px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 10, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  soft: {color: 'var(--color-text-secondary)'},
  over: {color: 'var(--sb-over)'},

  // ---- people ----
  people: {display: 'flex', gap: 4, order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}, justifyContent: 'space-between'},
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingInlineStart: 5,
    paddingInlineEnd: 10,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  personOn: {backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-background-card)'}, boxShadow: '0 0 0 2px var(--color-text-primary)'},
  personOff: {opacity: 0.5},

  // ---- strip ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  strip: {
    display: 'grid',
    gridTemplateColumns: {default: '132px minmax(0, 1fr) 212px', [PHONE]: 'auto minmax(0, 1fr)'},
    alignItems: 'end',
    columnGap: {default: 28, [PHONE]: 16},
    rowGap: 14,
    flexShrink: 0,
    paddingBlockStart: {default: 10, [PHONE]: 4},
    paddingBlockEnd: {default: 22, [PHONE]: 14},
    paddingInline: {default: 24, [PHONE]: 16},
  },
  big: {fontSize: 34, lineHeight: '38px', fontWeight: 650, letterSpacing: '-0.035em'},
  bigOf: {fontSize: 17, letterSpacing: '-0.01em', fontWeight: 500, color: 'var(--color-text-secondary)'},
  word: {fontSize: 14, lineHeight: '20px'},
  blocks: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: '2'}},
  blockWords: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 2, marginBlockEnd: 8, fontSize: 13.5, lineHeight: '19px'},
  blockWord: {display: 'inline-flex', alignItems: 'center', gap: 6},
  blockNote: {marginInlineStart: 'auto'},
  blockRow: {display: 'flex', gap: {default: 3, [PHONE]: 2}, height: 30},
  block: {flexGrow: 1, flexBasis: 0, borderRadius: {default: 5, [PHONE]: 3}, boxSizing: 'border-box', transitionProperty: 'opacity, background-color', transitionDuration: {default: '0.12s', [REDUCED]: '0s'}},
  blockInk: (color: string) => ({backgroundColor: color}),
  blockDim: {opacity: 0.28},
  blockOver: {backgroundImage: 'repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.45) 0 2px, transparent 2px 5px)'},
  blockGhost: {borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-text-primary)'},
  blockGhostOver: {borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--sb-over)', backgroundColor: 'var(--sb-over-soft)'},
  limit: {width: 2, flexShrink: 0, marginBlock: -5, borderRadius: 1, backgroundColor: 'var(--color-text-primary)'},
  velocity: {display: 'block', width: '100%', maxWidth: 212, marginInlineStart: 'auto', overflow: 'visible'},

  // ---- panes ----
  tabs: {flexShrink: 0, paddingInline: {default: 20, [PHONE]: 12}},
  panes: {display: 'flex', flexGrow: 1, minHeight: 0},
  backlog: {
    display: 'flex',
    flexDirection: 'column',
    width: {default: 372, [ONE_PANE]: '100%'},
    flexShrink: 0,
    minHeight: 0,
    boxSizing: 'border-box',
    borderInlineEndWidth: {default: 1, [ONE_PANE]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-card)',
  },
  paneHead: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, height: 48, paddingInline: {default: 24, [PHONE]: 16}, fontSize: 15, lineHeight: '20px'},
  paneName: {fontSize: 15, lineHeight: '20px'},
  add: {display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, height: 44, paddingInline: {default: 24, [PHONE]: 16}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  addField: {flexGrow: 1, minWidth: 0, height: 36, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 14, outline: 'none', '::placeholder': {color: 'var(--color-text-secondary)', opacity: 1}},
  ranked: {flexGrow: 1, minHeight: 0, margin: 0, padding: 0, paddingBlockEnd: 32, listStyle: 'none', overflowY: 'auto'},
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '18px 18px minmax(0, 1fr) auto auto',
    alignItems: 'center',
    columnGap: 8,
    minHeight: 52,
    paddingBlock: 7,
    paddingInlineStart: {default: 20, [PHONE]: 12},
    paddingInlineEnd: 12,
    boxSizing: 'border-box',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'grab',
  },
  rank: {fontSize: 13, textAlign: 'end', color: 'var(--color-text-secondary)'},
  rowName: {fontSize: 14, lineHeight: '19px', textWrap: 'pretty'},
  theme: {fontSize: 13, lineHeight: '18px', fontWeight: 550, whiteSpace: 'nowrap'},
  ink: (color: string) => ({color}),
  cutoff: {display: 'flex', alignItems: 'center', gap: 10, height: 34, paddingInline: {default: 24, [PHONE]: 16}, backgroundColor: 'var(--color-background-body)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontSize: 13, lineHeight: '18px', fontWeight: 600},
  cutoffRule: {flexGrow: 1, height: 2, borderRadius: 1, backgroundImage: 'repeating-linear-gradient(90deg, var(--color-text-primary) 0 5px, transparent 5px 10px)'},

  board: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [ONE_PANE]: 'repeat(4, minmax(232px, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'minmax(0, 1fr)', [PHONE]: 'none'},
    gridAutoRows: 'max-content',
    flexGrow: 1,
    minWidth: 0,
    minHeight: 0,
    columnGap: 6,
    paddingInline: {default: 14, [PHONE]: 8},
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    overflowX: 'auto',
    overflowY: {default: 'hidden', [PHONE]: 'auto'},
  },
  column: {display: 'flex', flexDirection: 'column', minHeight: {default: 0, [PHONE]: 'auto'}, borderRadius: 14, marginBlockEnd: 8},
  columnOver: {backgroundColor: 'var(--sb-room)'},
  columnHead: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, height: 48, paddingInline: 10, fontSize: 15, lineHeight: '20px'},
  columnPoints: {marginInlineStart: 'auto', fontSize: 13.5, color: 'var(--color-text-secondary)'},
  cards: {display: 'flex', flexDirection: 'column', gap: 8, flexGrow: 1, minHeight: {default: 0, [PHONE]: 'auto'}, margin: 0, paddingInline: 8, paddingBlockStart: 2, paddingBlockEnd: {default: 24, [PHONE]: 8}, listStyle: 'none', overflowY: {default: 'auto', [PHONE]: 'visible'}},
  card: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 4,
    paddingBlockStart: 11,
    paddingBlockEnd: 10,
    paddingInlineStart: 14,
    paddingInlineEnd: 8,
    borderRadius: 12,
    backgroundColor: 'var(--color-background-card)',
    boxShadow: {default: '0 1px 2px var(--sb-lift)', ':hover': '0 1px 2px var(--sb-lift), 0 6px 16px var(--sb-lift)'},
    cursor: 'grab',
  },
  lifted: {opacity: 0.4},
  cardName: {fontSize: 14.5, lineHeight: '20px', fontWeight: 550, textWrap: 'pretty', paddingBlockStart: 3},
  cardEnd: {gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 8, paddingInlineEnd: 6},
  cardTheme: {marginInlineEnd: 'auto'},
  stuck: {gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 6, fontSize: 13.5, lineHeight: '19px', fontWeight: 550, color: 'var(--sb-over)'},
  points: {
    display: 'grid',
    placeItems: 'center',
    minWidth: 26,
    height: 26,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'var(--sb-room)', ':hover': 'var(--color-border)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13.5,
    lineHeight: '20px',
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  nobody: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--sb-todo)',
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  drop: {position: 'absolute', insetInline: 0, height: 3, borderRadius: 2, backgroundColor: 'var(--color-accent)', pointerEvents: 'none', zIndex: 1},
  dropCard: {insetBlockStart: -6},
  dropRow: {insetBlockStart: -2},
  empty: {margin: 0, paddingBlock: 10, paddingInline: 6, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  nothing: {display: 'grid', placeItems: 'center', flexGrow: 1, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingInline: 24},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M20 10.2A7 7 0 1 0 21 14" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M21.5 6v5h-5z" fill="var(--color-on-accent)" />
      <circle cx="14" cy="14" r="2.2" fill="var(--color-on-accent)" />
    </svg>
  );
}

function StateGlyph({column}: {column: Column}) {
  const ink = INK[column];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      {column === 'done' ? (
        <>
          <circle cx="8" cy="8" r="7" fill={ink} />
          <path d="m4.9 8.2 2.2 2.2 4-4.5" fill="none" stroke="var(--color-background-body)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6.2" fill="none" stroke={ink} strokeWidth="1.7" />
          {column === 'progress' && <path d="M8 8V4.4a3.6 3.6 0 0 1 0 7.2z" fill={ink} />}
          {column === 'review' && <path d="M8 8V4.4A3.6 3.6 0 1 1 4.4 8z" fill={ink} />}
        </>
      )}
    </svg>
  );
}

function WeightGlyph({weight}: {weight: number}) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label={['No priority', 'Low priority', 'Medium priority', 'High priority'][weight]} style={{display: 'block', flexShrink: 0}}>
      {[0, 1, 2].map(bar => (
        <rect key={bar} x={1.5 + bar * 4.8} y={weight === 0 ? 7 : 10 - bar * 3.6} width="3.2" height={weight === 0 ? 2 : 4 + bar * 3.6} rx="1" fill={bar < weight ? 'var(--color-text-primary)' : 'var(--sb-todo)'} opacity={bar < weight || weight === 0 ? 1 : 0.45} />
      ))}
    </svg>
  );
}

function Face({who}: {who: PersonId}) {
  const person = PEOPLE.find(item => item.id === who) ?? PEOPLE[0];
  return <Avatar name={person.name} src={person.src} size={24} />;
}

/** The sprint's points, one entry each, with finished work first. */
function blocksOf(sprint: Story[]): {id: string; column: Column}[] {
  const blocks: {id: string; column: Column}[] = [];
  for (const column of [...COLUMNS].reverse()) {
    for (const item of sprint) {
      if (item.place !== column.id) continue;
      for (let i = 0; i < item.points; i += 1) blocks.push({id: item.id, column: column.id});
    }
  }
  return blocks;
}

/** One block per point. \`peek\` is the story under the pointer, wherever it is. */
function Blocks({sprint, peek}: {sprint: Story[]; peek?: Story}) {
  const filled = blocksOf(sprint);
  const ghost = peek && peek.place === 'backlog' ? peek.points : 0;
  const count = Math.max(CAPACITY, filled.length + ghost);
  const isLit = peek !== undefined && peek.place !== 'backlog';
  return (
    <div role="img" aria-label={\`\${filled.length} of \${CAPACITY} points are taken\`} {...stylex.props(s.blockRow)}>
      {Array.from({length: count}, (_, i) => {
        const cell = filled[i];
        const isGhost = !cell && i < filled.length + ghost;
        const isOver = i >= CAPACITY;
        return [
          isOver && i === CAPACITY ? <span key="limit" {...stylex.props(s.limit)} /> : null,
          <span
            key={i}
            {...stylex.props(
              s.block,
              s.blockInk(cell ? (isOver ? 'var(--sb-over)' : INK[cell.column]) : 'var(--sb-room)'),
              cell !== undefined && isOver && s.blockOver,
              isLit && cell !== undefined && cell.id !== peek.id && s.blockDim,
              isGhost && !isOver && s.blockGhost,
              isGhost && isOver && s.blockGhostOver,
            )}
          />,
        ];
      })}
    </div>
  );
}

/** Points finished in each past sprint, with the average as a line and this sprint so far. */
function Velocity({past, average, done, sprint}: {past: {name: string; points: number}[]; average: number; done: number; sprint: number}) {
  const bars = [...past.slice(-6), {name: String(sprint), points: done}];
  const gap = 212 / bars.length;
  const y = (points: number) => 52 - (points / 44) * 48;
  return (
    <svg viewBox="0 0 212 70" role="img" aria-label={\`The team finishes \${average} points a sprint on average\`} {...stylex.props(s.velocity)}>
      {bars.map((bar, i) => {
        const isNow = i === bars.length - 1;
        return (
          <g key={bar.name}>
            {isNow && <rect x={i * gap + 3} y={y(average)} width={gap - 6} height={52 - y(average)} rx="3" fill="var(--sb-room)" />}
            <rect x={i * gap + 3} y={y(bar.points)} width={gap - 6} height={52 - y(bar.points)} rx="3" fill={isNow ? 'var(--sb-done)' : 'var(--sb-todo)'} opacity={isNow ? 1 : 0.6} />
            <text x={(i + 0.5) * gap} y="67" textAnchor="middle" fontSize="12.5" fontWeight={isNow ? 650 : 400} fill={isNow ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
              {bar.name}
            </text>
          </g>
        );
      })}
      <path d={\`M0 \${y(average)}H212\`} stroke="var(--color-text-primary)" strokeWidth="1.5" strokeDasharray="4 3" />
    </svg>
  );
}

function PointsMenu({item, onChange}: {item: Story; onChange: (points: number) => void}) {
  return (
    <DropdownMenu
      hasChevron={false}
      menuWidth={150}
      items={POINTS.map(points => ({id: String(points), label: pointsWord(points), endContent: points === item.points ? <Icon icon={CheckIcon} size="sm" /> : null, onClick: () => onChange(points)}))}
      renderTrigger={trigger => (
        <button type="button" {...trigger} aria-label={\`\${pointsWord(item.points)}, change\`} {...stylex.props(s.points)}>
          {item.points}
        </button>
      )}
    />
  );
}

// ============= PAGE =============

interface Target {
  place: Place;
  /** The story it lands above. Null is the end of the list. */
  before: string | null;
}

export default function SprintBoardBacklog() {
  const isOnePane = useMediaQuery(ONE_PANE.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [stories, setStories] = useState(STORIES);
  const [past, setPast] = useState(PAST);
  const [sprintNumber, setSprintNumber] = useState(24);
  const [who, setWho] = useState<PersonId | null>(null);
  const [pane, setPane] = useState('board');
  const [peekId, setPeekId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [target, setTargetState] = useState<Target | null>(null);
  // A drop can come before the last dragover has rendered, so the drop reads this.
  const landing = useRef<Target | null>(null);
  const setTarget = (next: Target | null) => {
    landing.current = next;
    setTargetState(next);
  };
  const [isFinishing, setIsFinishing] = useState(false);
  const [draft, setDraft] = useState('');
  const [said, setSaid] = useState('');

  const sprint = stories.filter(item => item.place !== 'backlog');
  const backlog = stories.filter(item => item.place === 'backlog');
  const taken = total(sprint);
  const done = total(sprint.filter(item => item.place === 'done'));
  const open = sprint.filter(item => item.place !== 'done');
  const average = Math.round(past.reduce((sum, item) => sum + item.points, 0) / past.length);
  const peek = stories.find(item => item.id === (dragId ?? peekId));
  const isFirstDay = sprintNumber > 24;
  const after = peek?.place === 'backlog' ? taken + peek.points : taken;

  // The line sits under the last story that still fits an average sprint.
  let running = 0;
  let cutoff = -1;
  backlog.some((item, i) => {
    running += item.points;
    if (running > average) return true;
    cutoff = i;
    return false;
  });

  const change = (id: string, patch: Partial<Story>) => setStories(list => list.map(item => (item.id === id ? {...item, ...patch} : item)));

  const move = (id: string, place: Place, before: string | null = null) => {
    if (before === id) return;
    setStories(list => {
      const item = list.find(other => other.id === id);
      if (!item) return list;
      const rest = list.filter(other => other.id !== id);
      const next = {...item, place, stuck: place === 'done' ? undefined : item.stuck, who: place === 'backlog' ? undefined : item.who};
      const at = before === null ? rest.length : rest.findIndex(other => other.id === before);
      return [...rest.slice(0, at), next, ...rest.slice(at)];
    });
    const item = stories.find(other => other.id === id);
    setSaid(\`\${item?.name} moved to \${place === 'backlog' ? 'the backlog' : COLUMNS.find(column => column.id === place)?.name}\`);
  };

  const finish = () => {
    setPast(list => [...list, {name: String(sprintNumber), points: done}]);
    setSprintNumber(sprintNumber + 1);
    setStories(list => [...list.filter(item => item.place !== 'backlog' && item.place !== 'done').map(item => ({...item, place: 'backlog' as const, who: undefined})), ...list.filter(item => item.place === 'backlog')]);
    setIsFinishing(false);
    setWho(null);
  };

  /** Takes stories from the top until the next one would not fit. */
  const fill = () => {
    const ids = backlog.slice(0, cutoff + 1).map(item => item.id);
    setStories(list => list.map(item => (ids.includes(item.id) ? {...item, place: 'todo'} : item)));
  };

  const addStory = () => {
    const name = draft.trim();
    if (name === '') return;
    setStories(list => [{id: \`WAL-\${360 + list.length + sprintNumber}\`, name, theme: 'money', points: 3, weight: 0, place: 'backlog'}, ...list]);
    setDraft('');
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    const id = dragId ?? event.dataTransfer.getData('text/plain');
    const end = landing.current;
    if (id !== '' && end) move(id, end.place, end.before);
    setDragId(null);
    setTarget(null);
  };
  const dragProps = (item: Story) => ({
    draggable: true,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', item.id);
      setDragId(item.id);
    },
    onDragEnd: () => {
      setDragId(null);
      setTarget(null);
    },
    onDragOver: (event: DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      // The top half lands above this story, the bottom half above the next one.
      const box = event.currentTarget.getBoundingClientRect();
      const list = stories.filter(other => other.place === item.place);
      const next = list[list.indexOf(item) + 1]?.id ?? null;
      const before = event.clientY < box.top + box.height / 2 ? item.id : next;
      if (target?.place !== item.place || target.before !== before) setTarget({place: item.place, before});
    },
    onMouseEnter: () => setPeekId(item.id),
    onMouseLeave: () => setPeekId(null),
    onFocus: () => setPeekId(item.id),
    onBlur: () => setPeekId(null),
  });
  const overEnd = (place: Place) => (event: DragEvent) => {
    event.preventDefault();
    if (target?.place !== place || target.before !== null) setTarget({place, before: null});
  };

  const menuFor = (item: Story): DropdownMenuOption[] => {
    const list = stories.filter(other => other.place === item.place);
    const moves: DropdownMenuOption[] = COLUMNS.filter(column => column.id !== item.place).map(column => ({
      id: column.id,
      label: item.place === 'backlog' ? \`Add to \${column.name}\` : \`Move to \${column.name}\`,
      icon: <StateGlyph column={column.id} />,
      onClick: () => move(item.id, column.id),
    }));
    if (item.place === 'backlog') {
      return [
        moves[0],
        {type: 'divider'},
        {id: 'top', label: 'Move to the top', icon: ArrowUpToLineIcon, isDisabled: list[0]?.id === item.id, onClick: () => move(item.id, 'backlog', list[0].id)},
        {id: 'bottom', label: 'Move to the bottom', icon: ArrowDownToLineIcon, onClick: () => move(item.id, 'backlog')},
      ];
    }
    return [
      ...moves,
      {type: 'divider'},
      {id: 'stuck', label: item.stuck ? 'Not blocked anymore' : 'Mark as blocked', icon: OctagonMinusIcon, isDisabled: item.place === 'done', onClick: () => change(item.id, {stuck: item.stuck ? undefined : 'Blocked'})},
      {id: 'back', label: 'Back to the backlog', icon: Undo2Icon, onClick: () => move(item.id, 'backlog', backlog[0]?.id ?? null)},
    ];
  };

  const isShown = (item: Story) => who === null || item.who === who;

  const dropLine = (item: Story, isRow: boolean): ReactNode => (dragId && dragId !== item.id && target?.place === item.place && target.before === item.id ? <span {...stylex.props(s.drop, isRow ? s.dropRow : s.dropCard)} /> : null);

  const backlogPane = (
    <section {...stylex.props(s.backlog)} aria-label="Backlog" onDragOver={overEnd('backlog')} onDrop={drop}>
      {!isOnePane && (
        <div {...stylex.props(s.paneHead)}>
          <Heading level={2} xstyle={s.paneName}>
            Backlog
          </Heading>
          <span {...stylex.props(s.soft)}>{pointsWord(total(backlog))}</span>
        </div>
      )}
      <form
        {...stylex.props(s.add)}
        onSubmit={event => {
          event.preventDefault();
          addStory();
        }}>
        <Icon icon={PlusIcon} size="sm" color="secondary" />
        <input aria-label="Add a story" placeholder="Add a story" value={draft} onChange={event => setDraft(event.target.value)} {...stylex.props(s.addField)} />
        {draft.trim() !== '' && <Button label="Add" size="sm" type="submit" variant="primary" />}
      </form>
      <ol {...stylex.props(s.ranked)}>
        {backlog.map((item, i) => [
          <li key={item.id} {...dragProps(item)} {...stylex.props(s.row, dragId === item.id && s.lifted)}>
            {dropLine(item, true)}
            <span {...stylex.props(s.rank)}>{i + 1}</span>
            <WeightGlyph weight={item.weight} />
            <div>
              <div {...stylex.props(s.rowName)}>{item.name}</div>
              <span {...stylex.props(s.theme, s.ink(THEMES[item.theme].ink))}>{THEMES[item.theme].name}</span>
            </div>
            <PointsMenu item={item} onChange={points => change(item.id, {points})} />
            <MoreMenu label={\`Move \${item.name}\`} size="sm" items={menuFor(item)} />
          </li>,
          i === cutoff && i < backlog.length - 1 ? (
            <li key="cutoff" {...stylex.props(s.cutoff)}>
              Sprint {sprintNumber + (sprint.length === 0 ? 0 : 1)} ends about here
              <span {...stylex.props(s.cutoffRule)} />
            </li>
          ) : null,
        ])}
        {backlog.length === 0 && <li {...stylex.props(s.empty)}>The backlog is empty.</li>}
      </ol>
    </section>
  );

  const boardPane =
    sprint.length === 0 ? (
      <div {...stylex.props(s.nothing)} onDragOver={overEnd('todo')} onDrop={drop}>
        <EmptyState
          title={\`Sprint \${sprintNumber} is empty\`}
          description={\`The team finishes about \${average} points a sprint.\`}
          actions={<Button label={\`Take the top \${pointsWord(total(backlog.slice(0, cutoff + 1)))}\`} variant="primary" isDisabled={cutoff < 0} onClick={fill} />}
        />
      </div>
    ) : (
      <div {...stylex.props(s.board)}>
        {COLUMNS.map(column => {
          const all = sprint.filter(item => item.place === column.id);
          const cards = all.filter(isShown);
          return (
            <section key={column.id} aria-label={column.name} onDragOver={overEnd(column.id)} onDrop={drop} {...stylex.props(s.column, dragId !== null && target?.place === column.id && s.columnOver)}>
              <div {...stylex.props(s.columnHead)}>
                <StateGlyph column={column.id} />
                <Heading level={2} xstyle={s.paneName}>
                  {column.name}
                </Heading>
                <span {...stylex.props(s.soft)}>{cards.length}</span>
                <span {...stylex.props(s.columnPoints)}>{pointsWord(total(cards))}</span>
              </div>
              <ul {...stylex.props(s.cards)}>
                {cards.map(item => (
                  <li key={item.id} {...dragProps(item)} {...stylex.props(s.card, dragId === item.id && s.lifted)}>
                    {dropLine(item, false)}
                    <div {...stylex.props(s.cardName)}>{item.name}</div>
                    <MoreMenu label={\`Move \${item.name}\`} size="sm" items={menuFor(item)} />
                    {item.stuck && (
                      <div {...stylex.props(s.stuck)}>
                        <Icon icon={OctagonMinusIcon} size="sm" color="inherit" />
                        {item.stuck}
                      </div>
                    )}
                    <div {...stylex.props(s.cardEnd)}>
                      <span {...stylex.props(s.theme, s.cardTheme, s.ink(THEMES[item.theme].ink))}>{THEMES[item.theme].name}</span>
                      <WeightGlyph weight={item.weight} />
                      <PointsMenu item={item} onChange={points => change(item.id, {points})} />
                      {item.who ? (
                        <Face who={item.who} />
                      ) : (
                        <DropdownMenu
                          hasChevron={false}
                          menuWidth={200}
                          items={PEOPLE.map(person => ({id: person.id, label: person.name, icon: <Avatar name={person.name} src={person.src} size={20} />, onClick: () => change(item.id, {who: person.id})}))}
                          renderTrigger={trigger => (
                            <button type="button" {...trigger} aria-label={\`Assign \${item.name}\`} title="Assign" {...stylex.props(s.nobody)}>
                              <Icon icon={PlusIcon} size="xsm" color="secondary" />
                            </button>
                          )}
                        />
                      )}
                    </div>
                  </li>
                ))}
                {cards.length === 0 && <li {...stylex.props(s.empty)}>{who && all.length > 0 ? \`Nothing for \${PEOPLE.find(person => person.id === who)?.name.split(' ')[0]}\` : 'Nothing here'}</li>}
              </ul>
            </section>
          );
        })}
      </div>
    );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Wallet, sprint {sprintNumber}
                </Heading>
              </div>
              <div role="group" aria-label="People" {...stylex.props(s.people)}>
                {PEOPLE.map(person => {
                  const load = total(sprint.filter(item => item.who === person.id));
                  return (
                    <button
                      key={person.id}
                      type="button"
                      aria-pressed={who === person.id}
                      aria-label={\`\${person.name}, \${load} of \${EACH} points\`}
                      title={\`\${person.name}, \${load} of \${EACH} points\`}
                      onClick={() => setWho(who === person.id ? null : person.id)}
                      {...stylex.props(s.person, who === person.id && s.personOn, who !== null && who !== person.id && s.personOff)}>
                      <Face who={person.id} />
                      <span {...stylex.props(load > EACH && s.over)}>{load}</span>
                    </button>
                  );
                })}
              </div>
              <Button label={isPhone ? 'Finish' : 'Finish sprint'} variant="secondary" isDisabled={sprint.length === 0} onClick={() => setIsFinishing(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label={\`Sprint \${sprintNumber}\`}>
            <div {...stylex.props(s.main)}>
              <section {...stylex.props(s.strip)} aria-label="Capacity">
                <div>
                  <div {...stylex.props(s.big, after > CAPACITY && s.over)}>
                    {after} <span {...stylex.props(s.bigOf)}>of {CAPACITY}</span>
                  </div>
                  <div {...stylex.props(s.word, s.soft)}>{isFirstDay ? '10 days left' : '4 days left'}</div>
                </div>
                <div {...stylex.props(s.blocks)}>
                  <div {...stylex.props(s.blockWords)}>
                    {[...COLUMNS].reverse().map(column => (
                      <span key={column.id} {...stylex.props(s.blockWord)}>
                        <StateGlyph column={column.id} />
                        {total(sprint.filter(item => item.place === column.id))}
                        {isPhone ? null : <span {...stylex.props(s.soft)}>{column.name.toLowerCase()}</span>}
                      </span>
                    ))}
                    <span {...stylex.props(s.blockNote, after > CAPACITY ? s.over : s.soft)}>{after > CAPACITY ? \`\${after - CAPACITY} too many\` : after === CAPACITY ? 'Full' : \`Room for \${CAPACITY - after}\`}</span>
                  </div>
                  <Blocks sprint={sprint} peek={peek} />
                </div>
                <div>
                  <Velocity past={past} average={average} done={done} sprint={sprintNumber} />
                </div>
              </section>

              {isOnePane && (
                <div {...stylex.props(s.tabs)}>
                  <TabList value={pane} onChange={setPane} aria-label="View">
                    <Tab value="board" label="Board" endContent={<span {...stylex.props(s.soft)}>{sprint.length}</span>} />
                    <Tab value="backlog" label="Backlog" endContent={<span {...stylex.props(s.soft)}>{backlog.length}</span>} />
                  </TabList>
                </div>
              )}
              <div {...stylex.props(s.panes)}>
                {(!isOnePane || pane === 'backlog') && backlogPane}
                {(!isOnePane || pane === 'board') && boardPane}
              </div>
              <span role="status" style={{position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)'}}>
                {said}
              </span>
            </div>
          </LayoutContent>
        }
      />
      <AlertDialog
        isOpen={isFinishing}
        onOpenChange={setIsFinishing}
        title={\`Finish sprint \${sprintNumber}?\`}
        description={open.length === 0 ? \`All \${pointsWord(done)} are done.\` : \`\${pointsWord(done)} are done. \${open.length} open \${open.length === 1 ? 'story goes' : 'stories go'} back to the top of the backlog.\`}
        actionLabel="Finish sprint"
        actionVariant="primary"
        onAction={finish}
      />
    </div>
  );
}
`;export{e as default};