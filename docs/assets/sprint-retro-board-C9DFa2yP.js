var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lookback: a retro the team runs together, from first thoughts to actions.
 *
 * Frame: 64px header (sprint, three steps, timer) | board | 336px actions.
 *
 * Every vote is stored with the person who cast it. Card totals, the ranking,
 * and the ballots under the header are all counted from those votes.
 *
 * Interaction contract:
 *   Write / Vote / Discuss   three real views of the same cards
 *   Hide other cards         covers everyone else's words until you show them
 *   plus on a card           spends one of your five dots; minus takes it back
 *   drag a card              onto a card to stack them, onto a column to move it
 *   card menu                the same moves without dragging, plus Make an action
 *   Discuss                  goes through the cards by votes and keeps notes
 *   timer                    start, pause, add a minute
 *
 * Responsive contract:
 *   >=1100px  three columns | actions
 *   <1100px   one column at a time behind a switch, actions is the fourth tab
 *   <640px    steps move to their own row under the header
 *
 * Fixture policy: Wednesday, July 15, 2026. The timer starts paused at 4:32
 * and only moves when you press start.
 */

import {useEffect, useState, type CSSProperties, type DragEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {ArrowRightIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon} from 'lucide-react';

// ============= PEOPLE =============

type PersonId = 'marcus' | 'priya' | 'sofia' | 'jonah' | 'dana' | 'tom' | 'elena' | 'grace';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  wall: string;
  cut: 'short' | 'bun' | 'long' | 'curly';
  hasGlasses?: boolean;
  hasBeard?: boolean;
}

/** A person drawn as an SVG data URI, so Astryx Avatar can show it at any size. */
function portrait({skin, hair, shirt, wall, cut, hasGlasses, hasBeard}: Look): string {
  const back = {
    short: '',
    curly: '',
    bun: \`<circle cx="204" cy="52" r="28" fill="\${hair}"/>\`,
    long: \`<path d="M124 160C112 80 150 46 202 46C258 46 290 84 277 166C282 222 292 262 280 300H122C110 260 124 212 124 160Z" fill="\${hair}"/>\`,
  }[cut];
  const front = {
    short: \`<path d="M134 150C122 82 156 50 206 52C254 54 280 86 266 150C262 124 254 112 242 104C214 98 178 100 156 106C144 116 138 130 134 150Z" fill="\${hair}"/>\`,
    bun: \`<path d="M135 146C128 84 158 56 202 56C248 56 274 86 265 146C258 116 236 92 202 90C166 92 142 116 135 146Z" fill="\${hair}"/>\`,
    long: \`<path d="M133 168C126 98 156 62 186 62C184 96 160 118 133 168ZM182 60C236 52 272 92 267 170C258 132 222 116 182 60Z" fill="\${hair}"/>\`,
    curly: \`<g fill="\${hair}"><circle cx="148" cy="112" r="24"/><circle cx="160" cy="82" r="27"/><circle cx="192" cy="64" r="28"/><circle cx="226" cy="68" r="27"/><circle cx="250" cy="92" r="25"/><circle cx="258" cy="120" r="19"/></g>\`,
  }[cut];
  const beard = hasBeard ? \`<path d="M138 156C138 206 164 243 200 243C236 243 262 206 262 156C256 180 246 188 232 184C220 176 180 176 168 184C154 188 144 180 138 156Z" fill="\${hair}" opacity=".92"/>\` : '';
  const glasses = hasGlasses ? '<g stroke="#26201D" stroke-width="5" fill="none"><rect x="151" y="138" width="43" height="31" rx="12"/><rect x="206" y="138" width="43" height="31" rx="12"/><path d="M194 150Q200 146 206 150"/></g>' : '';
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="70 26 260 260"><path d="M70 26h260v260H70z" fill="\${wall}"/>\${back}<path d="M22 400C28 326 86 298 156 282H244C314 298 372 326 378 400Z" fill="\${shirt}"/><path d="M168 210H232L236 280C222 304 178 304 164 280Z" fill="\${skin}"/><path d="M168 214H232L234 244C214 260 186 260 167 244Z" opacity=".16"/><path d="M138 140C138 92 164 72 200 72S262 92 262 140C262 198 236 236 200 236S138 198 138 140Z" fill="\${skin}"/>\${beard}\${front}<g fill="#1C1512"><ellipse cx="173" cy="152" rx="6" ry="7"/><ellipse cx="227" cy="152" rx="6" ry="7"/></g><path d="M180 199Q200 212 220 199" stroke="\${hasBeard ? '#D79A85' : '#8A3B33'}" stroke-width="5" fill="none" stroke-linecap="round"/>\${glasses}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

interface Person {
  name: string;
  first: string;
  src: string;
}

const PEOPLE: Record<PersonId, Person> = {
  marcus: {name: 'Marcus Webb', first: 'Marcus', src: portrait({skin: '#9A6544', hair: '#1E1613', shirt: '#2D6F78', wall: '#EBDCC4', cut: 'short', hasGlasses: true, hasBeard: true})},
  priya: {name: 'Priya Raman', first: 'Priya', src: portrait({skin: '#B98058', hair: '#231815', shirt: '#C2553D', wall: '#C9D9D2', cut: 'long'})},
  sofia: {name: 'Sofia Ortiz', first: 'Sofia', src: portrait({skin: '#E0AC85', hair: '#5A3420', shirt: '#E6B84C', wall: '#C9D3E6', cut: 'bun'})},
  jonah: {name: 'Jonah Fields', first: 'Jonah', src: portrait({skin: '#F0C6A4', hair: '#A65F2D', shirt: '#4B5B8C', wall: '#E8D3CB', cut: 'curly'})},
  dana: {name: 'Dana Whitfield', first: 'Dana', src: portrait({skin: '#EEC3A6', hair: '#C9A463', shirt: '#8A4A66', wall: '#D8E0D0', cut: 'long'})},
  tom: {name: 'Tom Okafor', first: 'Tom', src: portrait({skin: '#6E4530', hair: '#17110F', shirt: '#5E8A52', wall: '#E4DAEA', cut: 'short'})},
  elena: {name: 'Elena Vasquez', first: 'Elena', src: portrait({skin: '#D29C74', hair: '#38221A', shirt: '#6B6FB0', wall: '#F0D9C6', cut: 'curly', hasGlasses: true})},
  grace: {name: 'Grace Lin', first: 'Grace', src: portrait({skin: '#F1CDAA', hair: '#1B1719', shirt: '#3F8C7A', wall: '#DCE3EE', cut: 'bun'})},
};

const TEAM = Object.keys(PEOPLE) as PersonId[];
const ME: PersonId = 'marcus';

function who(id: PersonId): string {
  return id === ME ? 'You' : PEOPLE[id].first;
}

function Face({id, size = 24}: {id: PersonId; size?: AvatarSize}) {
  return <Avatar name={PEOPLE[id].name} src={PEOPLE[id].src} size={size} />;
}

// ============= RETRO =============

type ColumnId = 'well' | 'stuck' | 'try';
type Step = 'write' | 'vote' | 'discuss';

const COLUMNS: Array<{id: ColumnId; title: string; prompt: string}> = [
  {id: 'well', title: 'Went well', prompt: 'What should we keep?'},
  {id: 'stuck', title: 'Got in the way', prompt: 'What slowed you down?'},
  {id: 'try', title: 'Try next', prompt: 'What should we change?'},
];

const STEPS: Array<{id: Step; label: string}> = [
  {id: 'write', label: 'Write'},
  {id: 'vote', label: 'Vote'},
  {id: 'discuss', label: 'Discuss'},
];

interface Line {
  text: string;
  /** Null when the person chose not to sign it. */
  by: PersonId | null;
}

interface RetroCard {
  id: string;
  column: ColumnId;
  /** Shown above the lines once cards are stacked. */
  title?: string;
  lines: Line[];
  votes: PersonId[];
}

const BUDGET = 5;

const CARDS: RetroCard[] = [
  {id: 'w1', column: 'well', lines: [{text: 'Nobody was paged during the beta. Not once.', by: 'tom'}], votes: ['priya', 'grace']},
  {id: 'w2', column: 'well', lines: [{text: 'Grace took 70 milliseconds off every page while the rest of us were in meetings.', by: 'sofia'}], votes: ['marcus', 'tom', 'jonah']},
  {id: 'w3', column: 'well', lines: [{text: 'Written standups gave me my mornings back.', by: null}], votes: ['sofia']},
  {
    id: 's1', column: 'stuck', title: 'Tests that fail for no reason',
    lines: [
      {text: 'The checkout test failed 11 times out of 40. Nothing was wrong.', by: 'tom'},
      {text: 'I lost half a day to a billing failure that did not exist.', by: 'grace'},
      {text: 'Nobody could merge for three hours on Thursday.', by: 'priya'},
    ],
    votes: ['tom', 'tom', 'grace', 'grace', 'jonah', 'sofia', 'elena'],
  },
  {id: 's2', column: 'stuck', lines: [{text: 'New work kept landing halfway through the sprint.', by: null}], votes: ['marcus', 'elena', 'priya']},
  {id: 's3', column: 'stuck', lines: [{text: 'Pricing copy waited two days for legal.', by: 'jonah'}], votes: []},
  {id: 't1', column: 'try', lines: [{text: 'If a test fails twice in a week for no reason, switch it off until it is fixed.', by: 'tom'}], votes: ['priya', 'grace', 'jonah']},
  {id: 't2', column: 'try', lines: [{text: 'One person looks after the merge queue each week.', by: 'grace'}], votes: ['tom']},
  {id: 't3', column: 'try', lines: [{text: 'Send everyone the beta highlights on Fridays.', by: 'sofia'}], votes: ['jonah', 'elena']},
  {id: 't4', column: 'try', lines: [{text: 'Start each retro with last time’s actions.', by: 'marcus'}], votes: ['sofia']},
];

interface Action {
  id: string;
  text: string;
  owner: PersonId;
  due: string;
  isDone: boolean;
  from?: string;
}

const ACTIONS: Action[] = [
  {id: 'a1', text: 'Agree with legal on a one day answer for copy', owner: 'dana', due: 'Jul 20', isDone: false, from: 'Sprint 23'},
  {id: 'a2', text: 'Keep one morning a week free of meetings', owner: 'elena', due: 'Jul 10', isDone: true, from: 'Sprint 23'},
  {id: 'a3', text: 'Fix the two checkout tests', owner: 'tom', due: 'Jul 17', isDone: false},
  {id: 'a4', text: 'Write the rollback steps before the beta grows', owner: 'marcus', due: 'Jul 21', isDone: false},
];

const VOTERS = TEAM.filter(id => id !== 'dana');
const ROUND = 360;

function clock(seconds: number): string {
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
}

function headlineOf(card: RetroCard): string {
  return card.title ?? card.lines[0].text;
}

function hasOnlyMine(card: RetroCard): boolean {
  return card.lines.every(line => line.by === ME);
}

// ============= STYLES =============

const VARS = {
  '--look-ink': 'light-dark(#0A5FA8, #7FBDF5)',
  '--look-on': 'light-dark(#FFFFFF, #06233D)',
  '--look-soft': 'light-dark(#E2EFFA, #1D3246)',
  '--well': 'light-dark(#1F7A4D, #7AD3A0)',
  '--well-soft': 'light-dark(#E8F5ED, #18271F)',
  '--stuck': 'light-dark(#BF4419, #FF9F78)',
  '--stuck-soft': 'light-dark(#FCEEE8, #2C1F1A)',
  '--try': 'light-dark(#6A45C2, #BBA3F7)',
  '--try-soft': 'light-dark(#F1ECFB, #251F33)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const NARROW = '@media (max-width: 1099px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const HOVER_FILL = {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}};

const uncover = stylex.keyframes({from: {opacity: 0, transform: 'translateY(4px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', lineHeight: '22px'},
  header: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr) auto'}, alignItems: 'center', columnGap: 12, rowGap: {default: 0, [PHONE]: 8}, paddingTop: {default: 0, [PHONE]: 12}, minHeight: 64, width: '100%'},
  brand: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  mark: {display: 'block', width: 32, height: 32, flexShrink: 0, color: 'var(--look-ink)'},
  title: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.1875rem', lineHeight: '24px', letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  spacer: {flexGrow: 1},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  text: {marginBlock: 0, fontSize: 'inherit', lineHeight: 'inherit', textWrap: 'pretty'},

  // ---- steps ----
  steps: {display: 'flex', alignItems: 'center', gap: 4, gridRow: {default: 'auto', [PHONE]: 2}, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, paddingBottom: {default: 0, [PHONE]: 10}},
  step: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 36, paddingInlineStart: 8, paddingInlineEnd: 14, flexGrow: {default: 0, [PHONE]: 1}, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: HOVER_FILL, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: 'inherit', cursor: 'pointer', outline: RING, outlineOffset: 2},
  stepOn: {backgroundColor: {default: 'var(--look-soft)', [HOVER]: {default: 'var(--look-soft)', ':hover': 'var(--look-soft)'}}, color: 'var(--look-ink)', fontWeight: 600},
  stepDot: {display: 'block', width: 22, height: 22},
  stepLine: {width: 20, height: 2, borderRadius: 1, backgroundColor: 'var(--color-border-emphasized)', display: {default: 'block', [PHONE]: 'none'}},

  // ---- timer ----
  timer: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4},
  ring: {display: 'block', width: 32, height: 32},
  ringArc: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '1s', [CALM]: '0ms'}, transitionTimingFunction: 'linear'},
  time: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums', width: 52, textAlign: 'center'},
  timeUp: {color: 'var(--stuck)'},

  // ---- board ----
  page: {display: 'flex', flexDirection: 'column', gap: 16, minHeight: '100%', boxSizing: 'border-box', padding: {default: 20, [PHONE]: 16}},
  strip: {display: 'flex', alignItems: 'center', gap: 20, minHeight: 40, flexWrap: 'wrap', rowGap: 12},
  ballot: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 8},
  pips: {display: 'grid', gridTemplateColumns: 'repeat(3, 8px)', gap: 2},
  pip: {width: 8, height: 8, borderRadius: '50%', boxSizing: 'border-box', borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--look-ink)'},
  pipFull: {backgroundColor: 'var(--look-ink)'},
  myBallot: {display: 'flex', alignItems: 'center', gap: 10, height: 40, paddingInlineStart: 6, paddingInlineEnd: 14, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--look-soft)', color: 'var(--look-ink)', fontWeight: 600},
  myPips: {display: 'flex', gap: 4},
  myPip: {width: 12, height: 12, borderWidth: 2},

  columns: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'}, gap: 16, flexGrow: 1, alignItems: 'stretch'},
  column: {display: 'flex', flexDirection: 'column', gap: 10, padding: 12, borderRadius: 20, minWidth: 0, boxShadow: 'none'},
  columnOver: {boxShadow: 'inset 0 0 0 2px var(--look-ink)'},
  tint: (soft: string) => ({backgroundColor: soft}),
  columnHead: {display: 'flex', alignItems: 'center', gap: 10, paddingInline: 6, minHeight: 36},
  glyph: {display: 'block', width: 28, height: 28, flexShrink: 0},

  // ---- card ----
  card: {display: 'flex', flexDirection: 'column', gap: 10, padding: 14, paddingBottom: 8, borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-low)', cursor: {default: 'grab', ':active': 'grabbing'}, outline: RING, outlineOffset: 2, animationName: {default: uncover, [CALM]: 'none'}, animationDuration: '260ms'},
  cardStack: {boxShadow: 'var(--shadow-low), 0 7px 0 -3px var(--color-background-popover), 0 8px 0 -3px var(--color-border-emphasized), 0 14px 0 -7px var(--color-background-popover), 0 15px 0 -7px var(--color-border-emphasized)', marginBottom: 12},
  cardOver: {outline: '2px solid var(--look-ink)'},
  cardHidden: {cursor: 'default'},
  lineRow: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', columnGap: 10, alignItems: 'start'},
  lineFace: {marginTop: 1, lineHeight: 0},
  scribble: {display: 'block', width: '100%', height: 40},
  cardFoot: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32},
  by: {display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-secondary)', minWidth: 0},
  voteRow: {display: 'flex', alignItems: 'center', gap: 4, marginInlineStart: 'auto'},
  dots: {display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 3, maxWidth: 92, paddingInlineEnd: 4},
  dot: {width: 10, height: 10, borderRadius: '50%', backgroundColor: 'var(--color-border-emphasized)'},
  dotMine: {backgroundColor: 'var(--look-ink)'},
  voteButton: {display: 'grid', placeItems: 'center', width: 32, height: 32, padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'var(--look-soft)', ':disabled': 'transparent'}, color: {default: 'var(--look-ink)', ':disabled': 'var(--color-text-disabled)'}, cursor: {default: 'pointer', ':disabled': 'default'}, outline: RING, outlineOffset: 2},
  voteLess: {backgroundColor: HOVER_FILL},

  // ---- discuss ----
  discuss: {display: 'grid', gridTemplateColumns: {default: '304px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 20, flexGrow: 1, alignItems: 'stretch'},
  queue: {display: 'flex', flexDirection: 'column', gap: 2, order: {default: 0, [NARROW]: 1}},
  queueRow: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) 24px', columnGap: 10, alignItems: 'center', minHeight: 52, paddingInline: 10, paddingBlock: 6, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  queueOn: {backgroundColor: 'var(--look-soft)', fontWeight: 600},
  queueSeen: {color: 'var(--color-text-secondary)'},
  clamp: {display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'},
  count: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', fontWeight: 600},
  topic: {display: 'flex', flexDirection: 'column', gap: 24, padding: {default: 40, [PHONE]: 20}, borderRadius: 24, minWidth: 0},
  topicHead: {display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600},
  topicText: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '2.125rem', [PHONE]: '1.5rem'}, lineHeight: 1.18, letterSpacing: '-0.02em', textWrap: 'balance', maxWidth: 640},
  topicLines: {display: 'flex', flexDirection: 'column', gap: 12, fontSize: '1.0625rem', lineHeight: '26px', maxWidth: 640},
  bigDots: {display: 'flex', gap: 6, flexWrap: 'wrap'},
  bigDot: {width: 18, height: 18, borderRadius: '50%', backgroundColor: 'var(--look-ink)'},
  notes: {display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 640},
  note: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10},
  topicFoot: {display: 'flex', alignItems: 'center', gap: 8, marginTop: 'auto', flexWrap: 'wrap'},

  // ---- actions ----
  actions: {display: 'flex', flexDirection: 'column', paddingInline: 20, paddingBlock: 20},
  actionsStacked: {paddingInline: 0, paddingBlock: 0},
  actionsHead: {display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4},
  action: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 12, paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  actionDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  actionMeta: {display: 'flex', alignItems: 'center', gap: 4, marginInlineStart: -10, marginTop: 2, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  owner: {display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400},
  addAction: {paddingTop: 16},
});

// ============= DRAWINGS =============

function LookbackMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <circle cx="16" cy="16" r="14" fill="currentColor" />
      <path d="M9.5 16.5A6.8 6.8 0 1 0 12 11.2M12.4 6.8L11.6 11.6L16.4 12.2" fill="none" stroke="var(--look-on)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ColumnGlyph({id}: {id: ColumnId}) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.glyph)}>
      {id === 'well' && <path d="M14 2.5L17.2 10.8L25.5 14L17.2 17.2L14 25.5L10.8 17.2L2.5 14L10.8 10.8Z" fill="var(--well)" stroke="var(--well)" strokeWidth="1.6" strokeLinejoin="round" />}
      {id === 'stuck' && (
        <g>
          <path d="M9 3H19L25 9V19L19 25H9L3 19V9Z" fill="var(--stuck)" />
          <path d="M9 14H19" stroke="var(--stuck-soft)" strokeWidth="3.4" strokeLinecap="round" />
        </g>
      )}
      {id === 'try' && (
        <g>
          <path d="M14 2.5A8.4 8.4 0 0 1 19 17.6C18.2 18.3 18 19 18 20H10C10 19 9.8 18.3 9 17.6A8.4 8.4 0 0 1 14 2.5Z" fill="var(--try)" />
          <path d="M11 23.6H17" stroke="var(--try)" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

function StepDot({state}: {state: 'past' | 'now' | 'next'}) {
  return (
    <svg viewBox="0 0 22 22" aria-hidden="true" {...stylex.props(s.stepDot)}>
      <circle cx="11" cy="11" r="8" fill={state === 'past' ? 'var(--look-ink)' : 'none'} stroke={state === 'next' ? 'var(--color-border-emphasized)' : 'var(--look-ink)'} strokeWidth="2.4" />
      {state === 'now' && <circle cx="11" cy="11" r="4" fill="var(--look-ink)" />}
      {state === 'past' && <path d="M7.4 11.4L10 13.8L14.6 8.6" fill="none" stroke="var(--look-on)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** Stands in for words you may not read yet. */
function Scribble({seed}: {seed: number}) {
  const second = 90 + ((seed * 47) % 120);
  return (
    <svg viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.scribble)}>
      <g fill="none" stroke="var(--color-border-emphasized)" strokeWidth="7" strokeLinecap="round">
        <path d={\`M6 11Q40 7 80 11T160 11T\${250 + ((seed * 31) % 40)} 11\`} />
        <path d={\`M6 30Q30 26 60 30T\${second} 30\`} />
      </g>
    </svg>
  );
}

// ============= CARD =============

interface CardProps {
  card: RetroCard;
  index: number;
  step: Step;
  isCovered: boolean;
  votesLeft: number;
  hasAction: boolean;
  onVote: (amount: 1 | -1) => void;
  onAction: () => void;
  onMove: (column: ColumnId) => void;
  onStack: (sourceId: string) => void;
  onSplit: () => void;
  onRemove: () => void;
}

function Card({card, index, step, isCovered, votesLeft, hasAction, onVote, onAction, onMove, onStack, onSplit, onRemove}: CardProps) {
  const [isOver, setIsOver] = useState(false);
  const mine = card.votes.filter(id => id === ME).length;
  const isStack = card.lines.length > 1;

  if (isCovered) {
    return (
      <article aria-label="A hidden card" {...stylex.props(s.card, s.cardHidden)}>
        <Scribble seed={index + card.id.charCodeAt(0)} />
        <div {...stylex.props(s.cardFoot, s.by)}>Hidden</div>
      </article>
    );
  }

  return (
    <article
      draggable
      aria-label={headlineOf(card)}
      onDragStart={event => {
        event.dataTransfer.setData('text/plain', card.id);
        event.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={event => {
        event.preventDefault();
        event.stopPropagation();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={event => {
        event.preventDefault();
        event.stopPropagation();
        setIsOver(false);
        onStack(event.dataTransfer.getData('text/plain'));
      }}
      {...stylex.props(s.card, isStack && s.cardStack, isOver && s.cardOver)}>
      {card.title && <span {...stylex.props(s.strong)}>{card.title}</span>}
      {isStack ? (
        card.lines.map(line => (
          <div key={line.text} {...stylex.props(s.lineRow)}>
            <span {...stylex.props(s.lineFace)}>{line.by && <Face id={line.by} size={20} />}</span>
            <p {...stylex.props(s.text)}>{line.text}</p>
          </div>
        ))
      ) : (
        <p {...stylex.props(s.text)}>{card.lines[0].text}</p>
      )}
      <div {...stylex.props(s.cardFoot)}>
        {!isStack && (
          <span {...stylex.props(s.by)}>
            {card.lines[0].by && <Face id={card.lines[0].by} size={20} />}
            {card.lines[0].by ? who(card.lines[0].by) : 'Not signed'}
          </span>
        )}
        {hasAction && (
          <span title="Has an action" style={{display: 'grid', color: 'var(--well)'}}>
            <Icon icon={CheckIcon} size="sm" color="inherit" label="Has an action" />
          </span>
        )}
        <MoreMenu
          label="Card menu"
          size="sm"
          items={[
            {label: 'Make an action', onClick: onAction, isDisabled: hasAction},
            {type: 'divider'},
            ...COLUMNS.filter(column => column.id !== card.column).map(column => ({label: \`Move to \${column.title}\`, onClick: () => onMove(column.id)})),
            ...(isStack ? [{label: 'Unstack', onClick: onSplit}] : []),
            ...(hasOnlyMine(card) ? [{label: 'Delete', variant: 'destructive' as const, onClick: onRemove}] : []),
          ]}
        />
        {step !== 'write' && (
          <span {...stylex.props(s.voteRow)}>
            <span role="img" aria-label={\`\${card.votes.length} votes, \${mine} yours\`} {...stylex.props(s.dots)}>
              {[...card.votes].sort((a, b) => Number(b === ME) - Number(a === ME)).map((id, i) => (
                <span key={i} {...stylex.props(s.dot, id === ME && s.dotMine)} />
              ))}
            </span>
            {mine > 0 && (
              <button type="button" aria-label="Take back a vote" onClick={() => onVote(-1)} {...stylex.props(s.voteButton, s.voteLess)}>
                <Icon icon={MinusIcon} size="sm" color="inherit" />
              </button>
            )}
            <button type="button" aria-label="Vote" disabled={votesLeft === 0} onClick={() => onVote(1)} {...stylex.props(s.voteButton)}>
              <Icon icon={PlusIcon} size="sm" color="inherit" />
            </button>
          </span>
        )}
      </div>
    </article>
  );
}

// ============= VIEWS =============

function Ballots({cards}: {cards: RetroCard[]}) {
  const used = (id: PersonId) => cards.reduce((sum, card) => sum + card.votes.filter(voter => voter === id).length, 0);
  const left = BUDGET - used(ME);
  return (
    <div {...stylex.props(s.strip)}>
      <span role="status" {...stylex.props(s.myBallot)}>
        <Face id={ME} size={28 as AvatarSize} />
        <span aria-hidden="true" {...stylex.props(s.myPips)}>
          {Array.from({length: BUDGET}, (_, i) => (
            <span key={i} {...stylex.props(s.pip, s.myPip, i < left && s.pipFull)} />
          ))}
        </span>
        {left === 0 ? 'No votes left' : \`\${left} \${left === 1 ? 'vote' : 'votes'} left\`}
      </span>
      {VOTERS.filter(id => id !== ME).map(id => (
        <span key={id} title={\`\${PEOPLE[id].first} has \${BUDGET - used(id)} left\`} {...stylex.props(s.ballot)}>
          <Face id={id} size={24} />
          <span aria-hidden="true" {...stylex.props(s.pips)}>
            {Array.from({length: BUDGET}, (_, i) => (
              <span key={i} {...stylex.props(s.pip, i < BUDGET - used(id) && s.pipFull)} />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

function Discuss({cards, currentId, seen, notes, hasAction, onOpen, onNote, onAction}: {cards: RetroCard[]; currentId: string; seen: string[]; notes: Record<string, string[]>; hasAction: boolean; onOpen: (id: string) => void; onNote: (text: string) => void; onAction: () => void}) {
  const [text, setText] = useState('');
  const index = Math.max(0, cards.findIndex(card => card.id === currentId));
  const card = cards[index];
  const isStack = card.lines.length > 1;
  const column = COLUMNS.find(item => item.id === card.column);
  const add = () => {
    if (text.trim() === '') return;
    onNote(text.trim());
    setText('');
  };
  return (
    <div {...stylex.props(s.discuss)}>
      <nav aria-label="Topics by votes" {...stylex.props(s.queue)}>
        {cards.map(item => (
          <button key={item.id} type="button" aria-current={item.id === card.id} onClick={() => onOpen(item.id)} {...stylex.props(s.queueRow, seen.includes(item.id) && s.queueSeen, item.id === card.id && s.queueOn)}>
            <ColumnGlyph id={item.column} />
            <span {...stylex.props(s.clamp)}>{headlineOf(item)}</span>
            <span {...stylex.props(s.count)}>{item.votes.length}</span>
          </button>
        ))}
      </nav>
      <section aria-label="Now discussing" {...stylex.props(s.topic, s.tint(\`var(--\${card.column}-soft)\`))}>
        <div {...stylex.props(s.topicHead)}>
          <ColumnGlyph id={card.column} />
          {column?.title}
        </div>
        <h2 {...stylex.props(s.topicText)}>{headlineOf(card)}</h2>
        {isStack && (
          <div {...stylex.props(s.topicLines)}>
            {card.lines.map(line => (
              <div key={line.text} {...stylex.props(s.note)}>
                {line.by ? <Face id={line.by} size={24} /> : <span />}
                <span>{line.text}</span>
              </div>
            ))}
          </div>
        )}
        {card.votes.length > 0 && (
          <div role="img" aria-label={\`\${card.votes.length} votes\`} {...stylex.props(s.bigDots)}>
            {card.votes.map((_, i) => (
              <span key={i} {...stylex.props(s.bigDot)} />
            ))}
          </div>
        )}
        <div {...stylex.props(s.notes)}>
          {(notes[card.id] ?? []).map(note => (
            <div key={note} {...stylex.props(s.note)}>
              <Face id={ME} size={24} />
              <span>{note}</span>
            </div>
          ))}
          <TextInput label="Note" isLabelHidden placeholder="Write down what the team said" value={text} onChange={setText} onEnter={add} width="100%" />
        </div>
        <div {...stylex.props(s.topicFoot)}>
          <Button label={hasAction ? 'Action added' : 'Make an action'} variant="secondary" isDisabled={hasAction} onClick={onAction} />
          <span {...stylex.props(s.spacer)} />
          <IconButton label="Previous topic" variant="ghost" isDisabled={index === 0} icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => onOpen(cards[index - 1].id)} />
          <Button label="Next topic" variant="primary" isDisabled={index === cards.length - 1} endContent={<Icon icon={ChevronRightIcon} size="sm" color="inherit" />} onClick={() => onOpen(cards[index + 1].id)} />
        </div>
      </section>
    </div>
  );
}

function Actions({actions, isStacked, onChange, onAdd}: {actions: Action[]; isStacked: boolean; onChange: (id: string, patch: Partial<Action>) => void; onAdd: (text: string) => void}) {
  const [draft, setDraft] = useState('');
  const open = actions.filter(action => !action.isDone).length;
  const add = () => {
    if (draft.trim() === '') return;
    onAdd(draft.trim());
    setDraft('');
  };
  return (
    <section {...stylex.props(s.actions, isStacked && s.actionsStacked)}>
      <div {...stylex.props(s.actionsHead)}>
        <Heading level={2}>Actions</Heading>
        <span aria-live="polite" {...stylex.props(s.quiet, s.tabular)}>
          {open} open
        </span>
      </div>
      {actions.map(action => (
        <div key={action.id} {...stylex.props(s.action)}>
          <CheckboxInput label={action.text} isLabelHidden value={action.isDone} onChange={isDone => onChange(action.id, {isDone})} />
          <div>
            <span {...stylex.props(action.isDone && s.actionDone)}>{action.text}</span>
            <div {...stylex.props(s.actionMeta)}>
              <DropdownMenu
                button={{
                  label: \`Owner, \${PEOPLE[action.owner].name}\`,
                  variant: 'ghost',
                  size: 'sm',
                  children: (
                    <span {...stylex.props(s.owner)}>
                      <Face id={action.owner} size={20} />
                      {who(action.owner)}
                    </span>
                  ),
                }}
                hasChevron={false}
                items={TEAM.map(id => ({label: PEOPLE[id].name, icon: <Face id={id} size={20} />, endContent: id === action.owner ? <Icon icon={CheckIcon} size="sm" /> : undefined, onClick: () => onChange(action.id, {owner: id})}))}
              />
              <span>{action.due}</span>
              {action.from && <span style={{marginInlineStart: 'auto'}}>{action.from}</span>}
            </div>
          </div>
        </div>
      ))}
      <div {...stylex.props(s.addAction)}>
        <TextInput label="New action" isLabelHidden placeholder="Add an action" startIcon={PlusIcon} value={draft} onChange={setDraft} onEnter={add} width="100%" />
      </div>
    </section>
  );
}

function AddCard({prompt, onAdd}: {prompt: string; onAdd: (text: string) => void}) {
  const [text, setText] = useState('');
  const add = () => {
    if (text.trim() === '') return;
    onAdd(text.trim());
    setText('');
  };
  return <TextInput label={prompt} isLabelHidden placeholder={prompt} value={text} onChange={setText} onEnter={add} width="100%" />;
}

// ============= PAGE =============

const ARC = 2 * Math.PI * 13;

export default function SprintRetroBoard() {
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const [step, setStep] = useState<Step>('vote');
  const [cards, setCards] = useState(CARDS);
  const [actions, setActions] = useState(ACTIONS);
  const [actionCards, setActionCards] = useState<string[]>(['s1']);
  const [isCovered, setIsCovered] = useState(false);
  const [over, setOver] = useState<ColumnId | null>(null);
  const [tab, setTab] = useState<string>('stuck');
  const [currentId, setCurrentId] = useState('s1');
  const [seen, setSeen] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string[]>>({s1: ['Three teams hit this. Nobody owns the tests.']});
  const [seconds, setSeconds] = useState(272);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = window.setInterval(() => setSeconds(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [isRunning]);
  const isTicking = isRunning && seconds > 0;

  const votesLeft = BUDGET - cards.reduce((sum, card) => sum + card.votes.filter(id => id === ME).length, 0);
  const ranked = [...cards].sort((a, b) => b.votes.length - a.votes.length);
  const stepIndex = STEPS.findIndex(item => item.id === step);

  const patch = (id: string, next: Partial<RetroCard>) => setCards(list => list.map(card => (card.id === id ? {...card, ...next} : card)));

  const vote = (card: RetroCard, amount: 1 | -1) => {
    if (amount === 1 && votesLeft > 0) patch(card.id, {votes: [...card.votes, ME]});
    if (amount === -1) patch(card.id, {votes: card.votes.filter((id, i) => id !== ME || i !== card.votes.indexOf(ME))});
  };

  const stack = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setCards(list => {
      const source = list.find(card => card.id === sourceId);
      if (!source) return list;
      return list
        .filter(card => card.id !== sourceId)
        .map(card => (card.id === targetId ? {...card, title: card.title ?? source.title, lines: [...card.lines, ...source.lines], votes: [...card.votes, ...source.votes]} : card));
    });
  };

  const split = (card: RetroCard) => setCards(list => list.flatMap(item => (item.id === card.id ? card.lines.map((line, i) => ({id: \`\${card.id}-\${i}\`, column: card.column, lines: [line], votes: i === 0 ? card.votes : []})) : [item])));

  const add = (column: ColumnId, text: string) => setCards(list => [{id: \`n\${list.length}-\${text.length}\`, column, lines: [{text, by: ME}], votes: []}, ...list]);

  const makeAction = (card: RetroCard) => {
    setActions(list => [...list, {id: \`m\${list.length}\`, text: headlineOf(card), owner: ME, due: 'Jul 24', isDone: false}]);
    setActionCards(list => [...list, card.id]);
  };

  const openTopic = (id: string) => {
    setSeen(list => [...new Set([...list, currentId])]);
    setCurrentId(id);
    setSeconds(ROUND);
  };

  const goTo = (next: Step) => {
    setStep(next);
    if (next === 'discuss') setCurrentId(ranked[0].id);
    if (next !== 'write') setIsCovered(false);
  };

  const dropOnColumn = (event: DragEvent, column: ColumnId) => {
    event.preventDefault();
    setOver(null);
    patch(event.dataTransfer.getData('text/plain'), {column});
  };

  const columnView = (id: ColumnId): ReactNode => {
    const column = COLUMNS.find(item => item.id === id) ?? COLUMNS[0];
    const own = cards.filter(card => card.column === id);
    return (
      <section
        key={id}
        aria-label={column.title}
        onDragOver={event => {
          event.preventDefault();
          setOver(id);
        }}
        onDragLeave={() => setOver(null)}
        onDrop={event => dropOnColumn(event, id)}
        {...stylex.props(s.column, s.tint(\`var(--\${id}-soft)\`), over === id && s.columnOver)}>
        <div {...stylex.props(s.columnHead)}>
          <ColumnGlyph id={id} />
          <Heading level={2}>{column.title}</Heading>
          <span {...stylex.props(s.quiet, s.tabular)}>{own.length}</span>
        </div>
        <AddCard prompt={column.prompt} onAdd={text => add(id, text)} />
        {own.length === 0 && <EmptyState isCompact title="No cards yet" description="Write one, or drag one here." />}
        {own.map((card, i) => (
          <Card
            key={\`\${card.id}-\${isCovered}\`}
            card={card}
            index={i}
            step={step}
            isCovered={isCovered && !hasOnlyMine(card)}
            votesLeft={votesLeft}
            hasAction={actionCards.includes(card.id)}
            onVote={amount => vote(card, amount)}
            onAction={() => makeAction(card)}
            onMove={next => patch(card.id, {column: next})}
            onStack={sourceId => stack(sourceId, card.id)}
            onSplit={() => split(card)}
            onRemove={() => setCards(list => list.filter(item => item.id !== card.id))}
          />
        ))}
      </section>
    );
  };

  const actionList = (
    <Actions
      actions={actions}
      isStacked={isNarrow}
      onChange={(id, next) => setActions(list => list.map(action => (action.id === id ? {...action, ...next} : action)))}
      onAdd={text => setActions(list => [...list, {id: \`m\${list.length}\`, text, owner: ME, due: 'Jul 24', isDone: false}])}
    />
  );
  const isTabbed = isNarrow && step !== 'discuss';

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isNarrow ? 16 : 20}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <LookbackMark />
                <h1 {...stylex.props(s.title)}>Sprint 24</h1>
              </div>
              <div role="group" aria-label="Steps" {...stylex.props(s.steps)}>
                {STEPS.map((item, i) => (
                  <div key={item.id} style={{display: 'contents'}}>
                    {i > 0 && <span aria-hidden="true" {...stylex.props(s.stepLine)} />}
                    <button type="button" aria-current={item.id === step ? 'step' : undefined} onClick={() => goTo(item.id)} {...stylex.props(s.step, item.id === step && s.stepOn)}>
                      <StepDot state={i < stepIndex ? 'past' : i === stepIndex ? 'now' : 'next'} />
                      {item.label}
                    </button>
                  </div>
                ))}
              </div>
              <div role="group" aria-label="Timer" {...stylex.props(s.timer)}>
                <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.ring)}>
                  <circle cx="16" cy="16" r="13" fill="none" stroke="var(--color-border-emphasized)" strokeWidth="4" />
                  <circle cx="16" cy="16" r="13" fill="none" stroke="var(--look-ink)" strokeWidth="4" strokeLinecap="round" strokeDasharray={ARC} strokeDashoffset={ARC * (1 - Math.min(1, seconds / ROUND))} transform="rotate(-90 16 16)" {...stylex.props(s.ringArc)} />
                </svg>
                <span role="timer" {...stylex.props(s.time, seconds === 0 && s.timeUp)}>
                  {clock(seconds)}
                </span>
                <IconButton label={isTicking ? 'Pause' : 'Start'} variant="ghost" isDisabled={seconds === 0} icon={<Icon icon={isTicking ? PauseIcon : PlayIcon} size="sm" fill="currentColor" />} onClick={() => setIsRunning(!isTicking)} />
                <Button label="Add a minute" variant="ghost" onClick={() => setSeconds(value => value + 60)}>
                  +1
                </Button>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              {step === 'write' && (
                <div {...stylex.props(s.strip)}>
                  <Switch label="Hide other people’s cards" value={isCovered} onChange={setIsCovered} />
                  <span {...stylex.props(s.spacer)} />
                  <Button label="Start voting" variant="primary" endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => goTo('vote')} />
                </div>
              )}
              {step === 'vote' && <Ballots cards={cards} />}
              {isTabbed && (
                <SegmentedControl label="Column" layout="fill" value={tab} onChange={setTab}>
                  <SegmentedControlItem value="well" label="Well" />
                  <SegmentedControlItem value="stuck" label="Stuck" />
                  <SegmentedControlItem value="try" label="Try" />
                  <SegmentedControlItem value="actions" label="Actions" />
                </SegmentedControl>
              )}
              {step === 'discuss' ? (
                <Discuss
                  cards={ranked}
                  currentId={currentId}
                  seen={seen}
                  notes={notes}
                  hasAction={actionCards.includes(currentId)}
                  onOpen={openTopic}
                  onNote={text => setNotes(all => ({...all, [currentId]: [...(all[currentId] ?? []), text]}))}
                  onAction={() => makeAction(cards.find(card => card.id === currentId) ?? ranked[0])}
                />
              ) : isTabbed && tab === 'actions' ? null : (
                <div {...stylex.props(s.columns)}>{isTabbed ? columnView(tab as ColumnId) : COLUMNS.map(column => columnView(column.id))}</div>
              )}
              {isNarrow && (step === 'discuss' || tab === 'actions') && actionList}
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={336} padding={0} role="complementary" label="Actions">
              {actionList}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};