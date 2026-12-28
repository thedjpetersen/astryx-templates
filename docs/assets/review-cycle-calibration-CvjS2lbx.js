var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Performance Review Calibration: one room, eighteen people, one fair answer.
 *
 * Frame: LayoutHeader (what changed, undo, finish) | start 284: the raise pot,
 * the promotion seats, who still needs a talk | center: the curve above a
 * nine-box that shares its axis | end 364: the person being talked about.
 *
 * People sit exactly where their rating puts them. Drag a face and the curve
 * bends, the pot fills or empties, and a thread shows where they started. A
 * promotion takes a seat, and there are only three.
 *
 * Responsive contract:
 * - >1180px: three columns.
 * - 761-1180px: the start column moves above the chart, in one row.
 * - <=760px: one column; faces shrink, names go, a person opens in a drawer.
 * - Arrow keys move a face a tenth of a point.
 *
 * Container policy: the nine-box is the page. Side columns are plain rows.
 *
 * Color policy: tokens, plum for the brand, red only for past the limit.
 *
 * Fixture policy: fixed people, pay and quotes.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, CheckIcon, LockIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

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

interface Reviewee {
  id: string;
  name: string;
  job: string;
  src: string;
  pay: number;
  /** One to five, as proposed before the meeting. */
  rating: number;
  growth: number;
  self: number;
  manager: number;
  peers: number;
  managerSays: string;
  peersSay: string;
  isPromoted?: boolean;
  /** Why the room should talk about them. */
  talk?: string;
}

const REVIEWEES: Reviewee[] = [
  {id: 'nadia', name: 'Nadia Petrov', job: 'Senior engineer', src: portrait('#F9D6E4', '#F6D5BE', '#D9A94A', '#8C2F55', 'bun'), pay: 158000, rating: 4.4, growth: 4.05, self: 3.8, manager: 4.6, peers: 3.2, managerSays: 'She carried the billing move almost alone and it shipped on time.', peersSay: 'Great work, but we often learned about changes after they happened.', isPromoted: true, talk: 'Peers are far below her manager'},
  {id: 'omar', name: 'Omar Haddad', job: 'Engineer', src: portrait('#D2EEF0', '#C08A62', '#1B1512', '#0F7480', 'curly'), pay: 132000, rating: 2.6, growth: 4.1, self: 3.4, manager: 2.4, peers: 3.7, managerSays: 'Two of his three projects slipped past the half.', peersSay: 'He unblocks everyone else first. His own work waits.', talk: 'Peers are far above his manager'},
  {id: 'lena', name: 'Lena Fischer', job: 'Designer', src: portrait('#E4DAFB', '#F6D5BE', '#B5622B', '#6B3FC4', 'long'), pay: 141000, rating: 3.5, growth: 4.5, self: 4.1, manager: 3.6, peers: 4.2, managerSays: 'Her work got much bolder this half. I want to see it last.', peersSay: 'The person I send every draft to.', talk: 'Close to the next column'},
  {id: 'kofi', name: 'Kofi Mensah', job: 'Staff engineer', src: portrait('#E3E7D0', '#6F452C', '#120D0B', '#5B6B1E', 'short'), pay: 196000, rating: 4.65, growth: 4.5, self: 4.2, manager: 4.7, peers: 4.6, managerSays: 'He made the on-call rota something people no longer dread.', peersSay: 'Ask Kofi. That is the whole review.', isPromoted: true},
  {id: 'mei', name: 'Mei Lin', job: 'Engineering manager', src: portrait('#D6E4FF', '#F0C9A4', '#17181C', '#2F55D4', 'bob'), pay: 188000, rating: 3.95, growth: 4.35, self: 3.5, manager: 4, peers: 4.1, managerSays: 'Her team doubled and nobody left.', peersSay: 'She tells you the truth and stays to help.'},
  {id: 'tom', name: 'Tom Brennan', job: 'Engineer', src: portrait('#DDE9D2', '#F2CDB0', '#B5622B', '#3C6B2F', 'short'), pay: 127000, rating: 3.1, growth: 2.9, self: 3, manager: 3.1, peers: 3, managerSays: 'Reliable. Every estimate he gave was right.', peersSay: 'Calm in every incident.'},
  {id: 'aisha', name: 'Aisha Karim', job: 'Product manager', src: portrait('#FBE7B2', '#A86B45', '#16110F', '#A86A00', 'bun'), pay: 164000, rating: 4.25, growth: 3.15, self: 4, manager: 4.2, peers: 4.3, managerSays: 'She cut a third of the roadmap and we shipped more.', peersSay: 'Meetings end early when she runs them.'},
  {id: 'sam', name: 'Sam Whitlock', job: 'Engineer', src: portrait('#D9DEE3', '#E6B48E', '#6E6A66', '#33424F', 'short'), pay: 138000, rating: 3.35, growth: 1.75, self: 3.6, manager: 3.3, peers: 3.4, managerSays: 'Knows the old system better than anyone, and wants to stay with it.', peersSay: 'He answers questions nobody else can.'},
  {id: 'priya', name: 'Priya Nair', job: 'Data scientist', src: portrait('#CDE9DB', '#B97B4F', '#1F1714', '#17704A', 'long'), pay: 152000, rating: 3.15, growth: 3.95, self: 3.3, manager: 3.2, peers: 3.4, managerSays: 'Her pricing study changed our minds.', peersSay: 'Explains numbers so I can repeat them.'},
  {id: 'diego', name: 'Diego Luna', job: 'Engineer', src: portrait('#FFD8C9', '#D9A27A', '#2A1C14', '#B4402F', 'short'), pay: 121000, rating: 2.75, growth: 3.25, self: 3.1, manager: 2.8, peers: 2.9, managerSays: 'A slow start after changing teams, then two good months.', peersSay: 'Asks for help early now. That is new.'},
  {id: 'ruth', name: 'Ruth Adeyemi', job: 'Researcher', src: portrait('#E9DFFB', '#7A4E31', '#1B1512', '#6B3FC4', 'curly'), pay: 135000, rating: 2.95, growth: 4.45, self: 3.2, manager: 2.9, peers: 3.3, managerSays: 'New to the job and already changing how we test.', peersSay: 'Her notes are the ones we keep.'},
  {id: 'finn', name: 'Finn Olsen', job: 'Designer', src: portrait('#CFE0F7', '#F6D5BE', '#D9A94A', '#1D5FA8', 'short'), pay: 124000, rating: 3, growth: 2.05, self: 2.9, manager: 3, peers: 3.1, managerSays: 'Steady work on the parts nobody notices.', peersSay: 'Files are always clean.'},
  {id: 'grace', name: 'Grace Kim', job: 'Engineer', src: portrait('#F8D5DF', '#F0C9A4', '#17181C', '#B0376C', 'long'), pay: 130000, rating: 3.4, growth: 3.35, self: 3.4, manager: 3.6, peers: 3.5, managerSays: 'She took over search and it got faster every week.', peersSay: 'Good at saying what is not going to happen.'},
  {id: 'victor', name: 'Victor Hale', job: 'Engineer', src: portrait('#FBE4B0', '#F2CDB0', '#5B2E1C', '#A86A00', 'short'), pay: 143000, rating: 1.75, growth: 2.05, self: 3.2, manager: 1.8, peers: 2.2, managerSays: 'We agreed on a plan in April. Most of it is still open.', peersSay: 'Hard to know what he is working on.'},
  {id: 'zoe', name: 'Zoe Laurent', job: 'Product manager', src: portrait('#D2EEF0', '#8A5A3A', '#1B1512', '#0F7480', 'bob'), pay: 149000, rating: 2.55, growth: 2.75, self: 2.8, manager: 2.6, peers: 2.7, managerSays: 'The launch was fine. The plan after it is thin.', peersSay: 'Kind, and a bit hard to pin down.'},
  {id: 'hugo', name: 'Hugo Lindt', job: 'Engineer', src: portrait('#DDE9D2', '#F2CDB0', '#5B2E1C', '#3C6B2F', 'curly'), pay: 118000, rating: 1.95, growth: 3.1, self: 2.4, manager: 2, peers: 2.6, managerSays: 'Six months in and still learning the codebase.', peersSay: 'Eager. Needs smaller tasks.'},
  {id: 'miriam', name: 'Miriam Katz', job: 'Staff designer', src: portrait('#E3E7D0', '#E6B48E', '#6E6A66', '#5B6B1E', 'bob'), pay: 182000, rating: 4.1, growth: 1.95, self: 3.9, manager: 4.1, peers: 4.4, managerSays: 'The best craft on the team. She does not want to manage.', peersSay: 'My work is better when she has seen it.'},
  {id: 'leo', name: 'Leo Martin', job: 'Engineer', src: portrait('#CFE6D8', '#E6B48E', '#2A1C14', '#17603F', 'short'), pay: 129000, rating: 3.45, growth: 2.65, self: 3.2, manager: 3.4, peers: 3.3, managerSays: 'Fixed more bugs than he made, by a lot.', peersSay: 'Quietly makes the build faster.'},
];

const LOW = 1;
const HIGH = 5;
const THIRD = (HIGH - LOW) / 3;

const COLUMNS = [
  {name: 'Below', aim: 3, raise: 0},
  {name: 'On target', aim: 11, raise: 0.03},
  {name: 'Beyond', aim: 4, raise: 0.06},
];
/** Top row first. */
const BOXES = [
  ['Wrong job?', 'Growing fast', 'Ready for more'],
  ['Needs a plan', 'Solid', 'Strong'],
  ['Not working', 'Steady', 'Expert'],
];
const POT = 122000;
const SEATS = 3;
const PROMOTION = 0.08;

const columnOf = (rating: number): number => Math.min(2, Math.max(0, Math.floor((rating - LOW) / THIRD)));
const boxOf = (person: Reviewee): string => BOXES[2 - columnOf(person.growth)][columnOf(person.rating)];
const raiseOf = (person: Reviewee): number => person.pay * (COLUMNS[columnOf(person.rating)].raise + (person.isPromoted ? PROMOTION : 0));
function countColumns(people: Reviewee[]): number[] {
  return COLUMNS.map((_, i) => people.filter(person => columnOf(person.rating) === i).length);
}
/** One person either way is noise. */
function isOff(count: number, aim: number): boolean {
  return Math.abs(count - aim) > 1;
}
const firstName = (person: Reviewee): string => person.name.split(' ')[0];
const dollars = (amount: number): string => \`$\${(Math.round(amount / 100) * 100).toLocaleString('en-US')}\`;
const thousands = (amount: number): string => \`$\${Math.round(amount / 1000)}k\`;
const across = (value: number): number => ((value - LOW) / (HIGH - LOW)) * 100;

/** Everyone smeared a little, then added up. */
function density(ratings: number[], at: number): number {
  return ratings.reduce((total, rating) => total + Math.exp(-(((at - rating) / 0.36) ** 2) / 2), 0) / 0.36;
}
/** The shape the company expects for this many people. */
function expected(count: number, at: number): number {
  return (count * Math.exp(-(((at - 3.08) / 0.82) ** 2) / 2)) / 0.82;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#7C2A5A, #EBA3CB)',
  '--color-text-accent': 'light-dark(#7C2A5A, #EBA3CB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #33102A)',
  '--color-background-body': 'light-dark(#FFFFFF, #161215)',
  '--color-background-surface': 'light-dark(#FFFFFF, #161215)',
  '--color-background-card': 'light-dark(#FFFFFF, #1F1A1D)',
  '--color-background-popover': 'light-dark(#FFFFFF, #282126)',
  '--color-text-primary': 'light-dark(#231A20, #EFE9ED)',
  '--color-text-secondary': 'light-dark(#6A5D65, #AFA3AB)',
  '--color-border': 'light-dark(#E8E2E6, #352D32)',
  '--rc-side': 'light-dark(#FBF9FA, #1A1619)',
  '--rc-track': 'light-dark(#EAE3E8, #3A3137)',
  '--rc-b0': 'light-dark(#F6F2F4, #1D181B)',
  '--rc-b1': 'light-dark(#F1E8EE, #251C22)',
  '--rc-b2': 'light-dark(#EADAE5, #30212B)',
  '--rc-b3': 'light-dark(#E0C8D8, #3E2736)',
  '--rc-over': 'light-dark(#C5322A, #FF8A80)',
  '--rc-good': 'light-dark(#1C7A4C, #5CCB93)',
  '--rc-lift': 'light-dark(rgba(60, 20, 45, 0.22), rgba(0, 0, 0, 0.55))',
} as CSSProperties;

const NARROW = '@media (max-width: 1180px)';
const PHONE = '@media (max-width: 760px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontSize: 14, lineHeight: '20px'},
  soft: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  over: {color: 'var(--rc-over)'},
  header: {display: 'flex', alignItems: 'center', gap: 11, minHeight: 32},
  title: {fontSize: 16, lineHeight: '20px'},
  where: {fontSize: 15, color: 'var(--color-text-secondary)', marginInlineEnd: 'auto', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  side: {backgroundColor: 'var(--rc-side)'},

  // ---- start column ----
  rail: {display: {default: 'block', [NARROW]: 'grid'}, gridTemplateColumns: {default: 'none', [NARROW]: '1fr 1fr 1.3fr', [PHONE]: '1fr 1fr'}, gap: {default: 0, [NARROW]: 28, [PHONE]: 20}, boxSizing: 'border-box', paddingBlock: {default: 26, [NARROW]: 20}, paddingInline: {default: 24, [PHONE]: 16}},
  block: {marginBlockStart: {default: 34, [NARROW]: 0}},
  talkBlock: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  sub: {fontSize: 15, lineHeight: '20px'},
  big: {fontSize: 30, lineHeight: '36px', fontWeight: 650, letterSpacing: '-0.025em', marginBlockStart: 6},
  pot: {position: 'relative', display: 'flex', height: 14, marginBlockStart: 10, marginBlockEnd: 8, borderRadius: 7, overflow: 'hidden', backgroundColor: 'var(--rc-track)'},
  potPart: (width: string, color: string) => ({width, backgroundColor: color}),
  potPartBase: {boxSizing: 'border-box', height: '100%', flexShrink: 0, borderInlineEndWidth: 1.5, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--rc-side)', transitionProperty: 'width', transitionDuration: {default: '0.25s', [STILL]: '0s'}},
  seats: {display: 'flex', gap: 10, marginBlockStart: 12},
  seat: {display: 'grid', placeItems: 'center', width: 48, height: 48, padding: 0, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)', backgroundColor: 'transparent', boxSizing: 'border-box', color: 'var(--color-text-secondary)'},
  seatTaken: {borderStyle: 'solid', borderColor: 'var(--color-accent)', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  talkRow: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 11,
    width: 'calc(100% + 16px)',
    minHeight: 54,
    marginInline: -8,
    paddingBlock: 8,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  talkOn: {backgroundColor: {default: 'var(--rc-b2)', ':hover': 'var(--rc-b2)'}},

  // ---- chart ----
  center: {display: 'flex', flexDirection: 'column', boxSizing: 'border-box', height: {default: '100%', [NARROW]: 'auto'}, minHeight: {default: 680, [NARROW]: 0}, paddingBlockStart: 20, paddingBlockEnd: {default: 20, [NARROW]: 40}, paddingInlineStart: {default: 52, [PHONE]: 34}, paddingInlineEnd: {default: 28, [PHONE]: 14}},
  curve: {position: 'relative', flexShrink: 0, height: {default: 122, [PHONE]: 92}},
  curveSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  curveKey: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 0, display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  keyItem: {display: 'flex', alignItems: 'center', gap: 7},
  heads: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginBlockEnd: 8, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border-emphasized)'},
  head: {paddingBlockStart: 9, textAlign: 'center'},
  headName: {fontSize: 15, lineHeight: '20px'},
  boxes: {position: 'relative', flex: {default: 1, [NARROW]: 'none'}, height: {default: 'auto', [NARROW]: 560, [PHONE]: 430}, minHeight: 0, borderRadius: 16, touchAction: 'pan-y'},
  boxGrid: {position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: 4},
  box: {borderRadius: 14, paddingBlock: 10, paddingInline: {default: 14, [PHONE]: 9}, fontSize: {default: 13.5, [PHONE]: 12}, lineHeight: '18px', color: 'var(--color-text-secondary)', transitionProperty: 'background-color', transitionDuration: '0.15s'},
  tone: (color: string) => ({backgroundColor: color}),
  boxOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  threads: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none'},
  axis: {position: 'absolute', left: {default: -40, [PHONE]: -28}, top: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', width: 26, writingMode: 'vertical-rl', transform: 'rotate(180deg)', gap: 8, fontSize: 14, color: 'var(--color-text-secondary)'},
  seatAt: (left: string, top: string) => ({left, top}),
  face: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    width: 76,
    marginInlineStart: -38,
    marginBlockStart: -20,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    fontWeight: 550,
    cursor: 'grab',
    touchAction: 'none',
    outline: 'none',
    zIndex: {default: 1, ':hover': 3},
  },
  faceHeld: {cursor: 'grabbing', zIndex: 4},
  faceLocked: {cursor: 'pointer', touchAction: 'auto'},
  facePic: {position: 'relative', display: 'grid', borderRadius: 24, boxShadow: {default: '0 0 0 2px var(--color-background-card), 0 2px 5px var(--rc-lift)', [stylex.when.ancestor(':focus-visible')]: '0 0 0 3px var(--color-accent)'}},
  faceOn: {boxShadow: '0 0 0 3px var(--color-accent), 0 4px 12px var(--rc-lift)'},
  faceName: {display: {default: 'block', [PHONE]: 'none'}},
  crown: {position: 'absolute', insetInlineEnd: -5, insetBlockStart: -5, display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: 9, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: '0 0 0 2px var(--color-background-card)'},
  start: {position: 'absolute', width: 12, height: 12, marginInlineStart: -6, marginBlockStart: -6, boxSizing: 'border-box', borderRadius: 6, borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-background-card)', pointerEvents: 'none'},

  // ---- person ----
  person: {boxSizing: 'border-box', paddingBlock: 26, paddingInline: 24},
  personTop: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8},
  who: {display: 'flex', alignItems: 'center', gap: 14},
  name: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em'},
  verdict: {display: 'flex', alignItems: 'baseline', gap: 10, marginBlockStart: 22},
  score: {fontSize: 34, lineHeight: '40px', fontWeight: 650, letterSpacing: '-0.03em'},
  ruler: {display: 'block', width: '100%', overflow: 'visible', marginBlockStart: 6},
  quote: {margin: 0, marginBlockStart: 16, paddingInlineStart: 14, borderInlineStartWidth: 3, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--rc-track)', fontSize: 14.5, lineHeight: '21px', textWrap: 'pretty'},
  line: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 46, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  lines: {marginBlockStart: 22, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  acts: {display: 'flex', gap: 8, marginBlockStart: 18},
  notes: {marginBlockStart: 26, display: 'flex', flexDirection: 'column', gap: 10},
  note: {padding: 12, borderRadius: 12, backgroundColor: 'var(--rc-b1)', fontSize: 14, lineHeight: '20px'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M5 20c4.5 0 5-11 9-11s4.5 11 9 11" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="14" cy="9" r="2.8" fill="var(--color-on-accent)" />
    </svg>
  );
}

const CURVE_POINTS = 72;

/** Same axis as the boxes below: where people are, and where a group this size tends to be. */
function CurveChart({people}: {people: Reviewee[]}) {
  const ratings = people.map(person => person.rating);
  const steps = Array.from({length: CURVE_POINTS + 1}, (_, i) => LOW + (i / CURVE_POINTS) * (HIGH - LOW));
  const top = 24;
  const path = (values: number[]) => values.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${((i / CURVE_POINTS) * 100).toFixed(2)} \${(100 - (value / top) * 100).toFixed(2)}\`).join('');
  const now = path(steps.map(step => density(ratings, step) * 0.92));
  return (
    <div {...stylex.props(s.curve)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Ratings now against the usual shape" {...stylex.props(s.curveSvg)}>
        <path d={\`\${now}L100 100L0 100Z\`} fill="var(--color-accent)" opacity="0.14" />
        <path d={now} fill="none" stroke="var(--color-accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <path d={path(steps.map(step => expected(ratings.length, step) * 0.92))} fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.5" strokeDasharray="2 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div {...stylex.props(s.curveKey)}>
        <span {...stylex.props(s.keyItem)}>
          <svg width="18" height="4" aria-hidden="true">
            <path d="M1 2h16" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" />
          </svg>
          This room
        </span>
        <span {...stylex.props(s.keyItem)}>
          <svg width="18" height="4" aria-hidden="true">
            <path d="M1 2h16" stroke="var(--color-text-secondary)" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
          </svg>
          Usual
        </span>
      </div>
    </div>
  );
}

/** Three opinions and the room's answer on one line, one to five. */
function OpinionRuler({person}: {person: Reviewee}) {
  const x = (value: number) => 8 + ((value - LOW) / (HIGH - LOW)) * 300;
  const opinions = [
    {name: 'Self', value: person.self},
    {name: 'Peers', value: person.peers},
    {name: 'Manager', value: person.manager},
  ].sort((a, b) => a.value - b.value);
  // The outer labels hang outward and the middle one drops, so no stem crosses a word.
  const labels = opinions.map((opinion, i) => {
    const width = (opinion.name.length + 4) * 7.4;
    const at = x(opinion.value);
    const start = i === 0 ? Math.max(0, at - width + 8) : i === 1 ? at - width / 2 : Math.min(316 - width, at - 8);
    return {...opinion, at, start: Math.min(316 - width, Math.max(0, start)), drop: i === 1 ? 18 : 0};
  });
  return (
    <svg viewBox="0 0 316 70" role="img" aria-label={opinions.map(opinion => \`\${opinion.name} \${opinion.value.toFixed(1)}\`).join(', ')} {...stylex.props(s.ruler)}>
      <path d="M8 16h300" stroke="var(--rc-track)" strokeWidth="6" strokeLinecap="round" />
      {[1, 2].map(i => (
        <path key={i} d={\`M\${x(LOW + THIRD * i)} 9v14\`} stroke="var(--color-background-card)" strokeWidth="3" />
      ))}
      {labels.map(label => (
        <g key={label.name}>
          <path d={\`M\${label.at} 22v\${10 + label.drop}\`} stroke="var(--color-text-secondary)" strokeWidth="1" opacity="0.6" />
          <circle cx={label.at} cy="16" r="5" fill="var(--color-background-card)" stroke="var(--color-text-secondary)" strokeWidth="2" />
          <text x={label.start} y={46 + label.drop} fontSize="13" fill="var(--color-text-secondary)">
            {label.name} {label.value.toFixed(1)}
          </text>
        </g>
      ))}
      <circle cx={x(person.rating)} cy="16" r="9" fill="var(--color-accent)" stroke="var(--color-background-card)" strokeWidth="3" />
    </svg>
  );
}

interface PersonPanelProps {
  person: Reviewee;
  before: Reviewee;
  isTalking: boolean;
  isLocked: boolean;
  seatsLeft: number;
  notes: string[];
  onPromote: (isPromoted: boolean) => void;
  onAgree: () => void;
  onPutBack: () => void;
  onNote: (text: string) => void;
  onClose?: () => void;
}

function PersonPanel({person, before, isTalking, isLocked, seatsLeft, notes, onPromote, onAgree, onPutBack, onNote, onClose}: PersonPanelProps) {
  const [draft, setDraft] = useState('');
  const isMoved = person.rating !== before.rating || person.growth !== before.growth;
  const add = () => {
    if (draft.trim() === '') return;
    onNote(draft.trim());
    setDraft('');
  };
  return (
    <div {...stylex.props(s.person)}>
      <div {...stylex.props(s.personTop)}>
        <div {...stylex.props(s.who)}>
          <Avatar name={person.name} src={person.src} size={60} tooltip={false} />
          <div>
            <Heading level={2} xstyle={s.name}>
              {person.name}
            </Heading>
            <div {...stylex.props(s.soft)}>{person.job}</div>
          </div>
        </div>
        {onClose && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />}
      </div>
      <div {...stylex.props(s.verdict)}>
        <span {...stylex.props(s.score)}>{person.rating.toFixed(1)}</span>
        <span>
          {boxOf(person)}
          {isMoved && <span {...stylex.props(s.soft)}>, was {before.rating.toFixed(1)}</span>}
        </span>
      </div>
      <OpinionRuler person={person} />
      <blockquote {...stylex.props(s.quote)}>
        {person.managerSays}
        <div {...stylex.props(s.small)}>Manager</div>
      </blockquote>
      <blockquote {...stylex.props(s.quote)}>
        {person.peersSay}
        <div {...stylex.props(s.small)}>Peers</div>
      </blockquote>
      <div {...stylex.props(s.lines)}>
        <div {...stylex.props(s.line)}>
          <span>Promote</span>
          <Switch label="Promote" isLabelHidden value={person.isPromoted ?? false} isDisabled={isLocked || (!person.isPromoted && seatsLeft === 0)} onChange={onPromote} />
        </div>
        <div {...stylex.props(s.line)}>
          <span>Raise</span>
          <span>
            <span {...stylex.props(s.strong)}>{dollars(raiseOf(person))}</span> <span {...stylex.props(s.soft)}>{Math.round((raiseOf(person) / person.pay) * 100)}%</span>
          </span>
        </div>
      </div>
      {!isLocked && (isTalking || isMoved) && (
        <div {...stylex.props(s.acts)}>
          {isTalking && <Button label="We agree" variant="primary" icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} onClick={onAgree} />}
          {isMoved && <Button label="Put back" variant="secondary" onClick={onPutBack} />}
        </div>
      )}
      <div {...stylex.props(s.notes)}>
        {notes.map((note, i) => (
          <div key={i} {...stylex.props(s.note)}>
            {note}
          </div>
        ))}
        {!isLocked && <TextInput label="Note for the record" isLabelHidden placeholder={\`Why this is right for \${firstName(person)}\`} value={draft} onChange={setDraft} onEnter={add} width="100%" />}
      </div>
    </div>
  );
}

// ============= PAGE =============

const TONES = [
  ['var(--rc-b1)', 'var(--rc-b2)', 'var(--rc-b3)'],
  ['var(--rc-b0)', 'var(--rc-b1)', 'var(--rc-b2)'],
  ['var(--rc-b0)', 'var(--rc-b0)', 'var(--rc-b1)'],
];

export default function ReviewCycleCalibration() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [people, setPeople] = useState(REVIEWEES);
  const [past, setPast] = useState<Reviewee[][]>([]);
  const [chosenId, setChosenId] = useState('nadia');
  const [isOpen, setIsOpen] = useState(false);
  const [agreed, setAgreed] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string[]>>({omar: ['Look at the support rota. He covered it for five weeks.']});
  const [isLocked, setIsLocked] = useState(false);
  const [heldId, setHeldId] = useState<string | null>(null);
  const hold = useRef<{id: string; dx: number; dy: number; before: Reviewee[]; didMove: boolean} | null>(null);
  const boxes = useRef<HTMLDivElement>(null);

  const chosen = people.find(person => person.id === chosenId) ?? people[0];
  const beforeOf = (id: string): Reviewee => REVIEWEES.find(person => person.id === id) ?? REVIEWEES[0];
  const moved = people.filter(person => person.rating !== beforeOf(person.id).rating || person.growth !== beforeOf(person.id).growth);
  const counts = countColumns(people);
  const spent = people.reduce((total, person) => total + raiseOf(person), 0);
  const isOver = spent > POT;
  const promoted = people.filter(person => person.isPromoted);
  const talks = people.filter(person => person.talk && !agreed.includes(person.id));
  const held = people.find(person => person.id === heldId);

  const change = (id: string, patch: Partial<Reviewee>) => {
    setPast(list => [...list, people]);
    setPeople(list => list.map(person => (person.id === id ? {...person, ...patch} : person)));
  };
  const choose = (id: string) => {
    setChosenId(id);
    if (isNarrow) setIsOpen(true);
  };
  const keep = (value: number) => Math.round(Math.min(HIGH - 0.15, Math.max(LOW + 0.15, value)) * 10) / 10;

  const grab = (event: PointerEvent<HTMLButtonElement>, person: Reviewee) => {
    const box = boxes.current?.getBoundingClientRect();
    if (isLocked || !box || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    hold.current = {
      id: person.id,
      dx: event.clientX - (box.left + (across(person.rating) / 100) * box.width),
      dy: event.clientY - (box.bottom - (across(person.growth) / 100) * box.height),
      before: people,
      didMove: false,
    };
  };
  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    const box = boxes.current?.getBoundingClientRect();
    const now = hold.current;
    if (!now || !box) return;
    const rating = keep(LOW + ((event.clientX - now.dx - box.left) / box.width) * (HIGH - LOW));
    const growth = keep(LOW + ((box.bottom - (event.clientY - now.dy)) / box.height) * (HIGH - LOW));
    const start = now.before.find(person => person.id === now.id);
    if (!now.didMove && start && Math.abs(rating - start.rating) < 0.08 && Math.abs(growth - start.growth) < 0.08) return;
    if (!now.didMove) setChosenId(now.id);
    now.didMove = true;
    setHeldId(now.id);
    setPeople(list => list.map(person => (person.id === now.id ? {...person, rating, growth} : person)));
  };
  const drop = () => {
    const now = hold.current;
    if (now?.didMove) setPast(list => [...list, now.before]);
    hold.current = null;
    setHeldId(null);
    return now?.didMove ?? false;
  };
  const didDrag = useRef(false);

  const nudge = (event: KeyboardEvent<HTMLButtonElement>, person: Reviewee) => {
    const step = {ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1]}[event.key];
    if (!step || isLocked) return;
    event.preventDefault();
    setChosenId(person.id);
    change(person.id, {rating: keep(person.rating + step[0]), growth: keep(person.growth + step[1])});
  };

  const rail = (
    <div {...stylex.props(s.rail)}>
      <section>
        <Heading level={2} xstyle={s.sub}>
          Raises
        </Heading>
        <div {...stylex.props(s.big, isOver && s.over)}>{thousands(spent)}</div>
        <div role="img" aria-label={\`\${dollars(spent)} of \${dollars(POT)}\`} {...stylex.props(s.pot)}>
          {[...people]
            .filter(person => raiseOf(person) > 0)
            .sort((a, b) => raiseOf(b) - raiseOf(a))
            .map(person => (
              <span key={person.id} title={\`\${person.name}, \${dollars(raiseOf(person))}\`} {...stylex.props(s.potPartBase, s.potPart(\`\${(raiseOf(person) / Math.max(POT, spent)) * 100}%\`, person.id === chosen.id ? 'var(--color-text-primary)' : isOver ? 'var(--rc-over)' : 'var(--color-accent)'))} />
            ))}
        </div>
        <div {...stylex.props(s.small, isOver && s.over)}>{isOver ? \`\${dollars(spent - POT)} over the \${thousands(POT)} we have\` : \`\${dollars(POT - spent)} left of \${thousands(POT)}\`}</div>
      </section>
      <section {...stylex.props(s.block)}>
        <Heading level={2} xstyle={s.sub}>
          Promotions
        </Heading>
        <div {...stylex.props(s.seats)}>
          {Array.from({length: SEATS}, (_, i) => {
            const person = promoted[i];
            return person ? (
              <button key={person.id} type="button" aria-label={\`\${person.name}, promoted\`} onClick={() => choose(person.id)} {...stylex.props(s.seat, s.seatTaken)}>
                <Avatar name={person.name} src={person.src} size={40} />
              </button>
            ) : (
              <span key={\`seat-\${i}\`} role="img" aria-label="Open seat" {...stylex.props(s.seat)}>
                <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
              </span>
            );
          })}
        </div>
      </section>
      <section {...stylex.props(s.block, s.talkBlock)}>
        <Heading level={2} xstyle={s.sub}>
          {talks.length === 0 ? 'Nothing left to talk about' : 'Talk about'}
        </Heading>
        <div style={{marginBlockStart: 6}}>
          {talks.map(person => (
            <button key={person.id} type="button" aria-pressed={person.id === chosen.id} onClick={() => choose(person.id)} {...stylex.props(s.talkRow, person.id === chosen.id && s.talkOn)}>
              <Avatar name={person.name} src={person.src} size={32} tooltip={false} />
              <span>
                <span {...stylex.props(s.strong)}>{person.name}</span>
                <br />
                <span {...stylex.props(s.small)}>{person.talk}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );

  const heldRow = held ? 2 - columnOf(held.growth) : -1;
  const heldColumn = held ? columnOf(held.rating) : -1;

  const chart = (
    <div {...stylex.props(s.center)}>
      <CurveChart people={people} />
      <div {...stylex.props(s.heads)}>
        {COLUMNS.map((column, i) => (
          <div key={column.name} {...stylex.props(s.head)}>
            <Heading level={3} xstyle={s.headName}>
              {column.name}
            </Heading>
            <div {...stylex.props(s.small, isOff(counts[i], column.aim) && s.over)}>
              {counts[i]}
              {isPhone ? '' : ' people'}, usually {column.aim}
            </div>
          </div>
        ))}
      </div>
      <div ref={boxes} {...stylex.props(s.boxes)}>
        <div {...stylex.props(s.axis)}>Room to grow</div>
        <div aria-hidden="true" {...stylex.props(s.boxGrid)}>
          {BOXES.map((names, r) =>
            names.map((name, c) => (
              <div key={name} {...stylex.props(s.box, s.tone(TONES[r][c]), r === heldRow && c === heldColumn && s.boxOn)}>
                {name}
              </div>
            )),
          )}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.threads)}>
          {moved.map(person => {
            const from = beforeOf(person.id);
            return <path key={person.id} d={\`M\${across(from.rating)} \${100 - across(from.growth)}L\${across(person.rating)} \${100 - across(person.growth)}\`} stroke="var(--color-accent)" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {moved.map(person => {
          const from = beforeOf(person.id);
          return <span key={person.id} {...stylex.props(s.start, s.seatAt(\`\${across(from.rating)}%\`, \`\${100 - across(from.growth)}%\`))} />;
        })}
        {people.map(person => (
          <button
            key={person.id}
            type="button"
            aria-pressed={person.id === chosen.id}
            aria-label={\`\${person.name}, rated \${person.rating.toFixed(1)}, \${boxOf(person)}\`}
            onDragStart={event => event.preventDefault()}
            onPointerDown={event => {
              didDrag.current = false;
              grab(event, person);
            }}
            onPointerMove={drag}
            onPointerUp={() => {
              didDrag.current = drop();
            }}
            onPointerCancel={drop}
            onClick={() => {
              if (!didDrag.current) choose(person.id);
              didDrag.current = false;
            }}
            onKeyDown={event => nudge(event, person)}
            {...stylex.props(s.face, s.seatAt(\`\${across(person.rating)}%\`, \`\${100 - across(person.growth)}%\`), person.id === heldId && s.faceHeld, isLocked && s.faceLocked, stylex.defaultMarker())}>
            <span {...stylex.props(s.facePic, person.id === chosen.id && s.faceOn)}>
              <Avatar name={person.name} src={person.src} size={isPhone ? 32 : 40} tooltip={false} />
              {person.isPromoted && (
                <span {...stylex.props(s.crown)}>
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M5 9V1.5M1.5 4.8L5 1.3l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              )}
            </span>
            <span {...stylex.props(s.faceName)}>{firstName(person)}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const panel = (onClose?: () => void) => (
    <PersonPanel
      key={chosen.id}
      person={chosen}
      before={beforeOf(chosen.id)}
      isTalking={talks.some(person => person.id === chosen.id)}
      isLocked={isLocked}
      seatsLeft={SEATS - promoted.length}
      notes={notes[chosen.id] ?? []}
      onPromote={isPromoted => change(chosen.id, {isPromoted})}
      onAgree={() => {
        setAgreed([...agreed, chosen.id]);
        const next = talks.find(person => person.id !== chosen.id);
        if (next) setChosenId(next.id);
        else setIsOpen(false);
      }}
      onPutBack={() => change(chosen.id, {rating: beforeOf(chosen.id).rating, growth: beforeOf(chosen.id).growth})}
      onNote={text => setNotes({...notes, [chosen.id]: [...(notes[chosen.id] ?? []), text]})}
      onClose={onClose}
    />
  );

  const isReady = talks.length === 0 && !isOver;
  const status = isLocked ? 'Finished. Managers can share it now.' : moved.length > 0 ? \`\${moved.length} moved\` : isPhone ? '' : 'Product and engineering, first half';

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Calibration
              </Heading>
              <span role="status" {...stylex.props(s.where)}>
                {status}
              </span>
              {past.length > 0 && !isLocked && (
                <IconButton
                  label="Undo"
                  tooltip="Undo"
                  variant="ghost"
                  icon={<Icon icon={Undo2Icon} size="sm" />}
                  onClick={() => {
                    setPeople(past[past.length - 1]);
                    setPast(past.slice(0, -1));
                  }}
                />
              )}
              {isLocked ? <Button label="Open again" variant="secondary" onClick={() => setIsLocked(false)} /> : <Button label="Finish" variant="primary" icon={<Icon icon={LockIcon} size="sm" color="inherit" />} isDisabled={!isReady} tooltip={isReady ? undefined : isOver ? 'Raises are over the pot' : \`\${talks.length} left to talk about\`} onClick={() => setIsLocked(true)} />}
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel width={284} hasDivider padding={0} label="Limits" xstyle={s.side}>
              {rail}
            </LayoutPanel>
          )
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={364} hasDivider padding={0} label="Person" xstyle={s.side}>
              {panel()}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Nine-box">
            {isNarrow && rail}
            {chart}
          </LayoutContent>
        }
      />
      <Drawer isOpen={isNarrow && isOpen} onOpenChange={setIsOpen} side="end" width={380} padding={0} label={chosen.name}>
        <div style={PALETTE}>{panel(() => setIsOpen(false))}</div>
      </Drawer>
    </div>
  );
}
`;export{e as default};