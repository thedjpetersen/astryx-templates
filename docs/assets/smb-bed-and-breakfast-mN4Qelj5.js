var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Boutique Inn & Bed & Breakfast — the site for Gull House, four rooms on an
 * island.
 *
 * Frame: one scrolling page. The house on its headland | the rooms, drawn to
 * scale | your nights | breakfast | three walks | footer.
 *
 * The house is the index: each lit window is a room. The room you are looking
 * at is the room the calendar prices, so there is never a form asking you to
 * choose again.
 *
 * Responsive contract:
 * - >=1000px: drawing beside its words, calendar beside the bill.
 * - 641-999px: one column.
 * - <=640px: the view crops to the house, links move to a menu.
 *
 * Container policy: drawings sit on painted paper. No cards.
 *
 * Fixture policy: one fixed month (October 2027), fixed rates and bookings.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type RoomId = 'yellow' | 'green' | 'blue' | 'attic';
interface PlanItem {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Room {
  id: RoomId;
  name: string;
  short: string;
  text: string;
  sleeps: string;
  rate: number;
  wide: string;
  high: string;
  deep: string;
  wall: string;
  quilt: string;
  /** Nights somebody else has. */
  booked: number[];
  plan: PlanItem[];
}
const ROOMS: Record<RoomId, Room> = {
  yellow: {
    id: 'yellow',
    name: 'The Yellow Room',
    short: 'Yellow',
    text: 'There is a bath in the window. You can see the ferry from it, and the ferry can nearly see you.',
    sleeps: 'Sleeps two, in one big bed',
    rate: 210,
    wide: '18 ft',
    high: '9 ft',
    deep: '14 ft',
    wall: 'light-dark(#F6CF63, #8A6A1E)',
    quilt: '#D9553A',
    booked: [1, 2, 3, 8, 9, 18, 19, 20, 29, 30],
    plan: [
      {label: 'Bed', x: 110, y: 170, w: 230, h: 180},
      {label: 'Bath', x: 570, y: 112, w: 210, h: 92},
      {label: 'Wardrobe', x: 660, y: 390, w: 170, h: 66},
    ],
  },
  green: {
    id: 'green',
    name: 'The Green Room',
    short: 'Green',
    text: 'The one with the fire. We lay it every afternoon, and all you have to do is find the matches.',
    sleeps: 'Sleeps two, plus one on the sofa',
    rate: 235,
    wide: '20 ft',
    high: '9 ft',
    deep: '15 ft',
    wall: 'light-dark(#A9C9A2, #345640)',
    quilt: '#F0E3C6',
    booked: [1, 2, 9, 10, 11, 15, 16, 22, 23],
    plan: [
      {label: 'Bed', x: 600, y: 180, w: 230, h: 180},
      {label: 'Fire', x: 370, y: 100, w: 150, h: 50},
      {label: 'Sofa', x: 120, y: 220, w: 90, h: 190},
    ],
  },
  blue: {
    id: 'blue',
    name: 'The Blue Room',
    short: 'Blue',
    text: 'Small, and the quietest. There is a desk where somebody finished a novel. They say it was the kettle.',
    sleeps: 'Sleeps one, or two who like each other',
    rate: 165,
    wide: '12 ft',
    high: '9 ft',
    deep: '11 ft',
    wall: 'light-dark(#A5CBDD, #2C5266)',
    quilt: '#F3C04B',
    booked: [2, 3, 4, 12, 13, 14, 23, 24],
    plan: [
      {label: 'Bed', x: 110, y: 260, w: 230, h: 140},
      {label: 'Desk', x: 560, y: 112, w: 200, h: 80},
      {label: 'Chair', x: 625, y: 212, w: 70, h: 66},
    ],
  },
  attic: {
    id: 'attic',
    name: 'The Attic',
    short: 'Attic',
    text: 'Mind your head on both sides. There is a telescope, and in October it is mostly for seals.',
    sleeps: 'Sleeps two, and two small ones in the eaves',
    rate: 255,
    wide: '24 ft',
    high: '8 ft',
    deep: '13 ft',
    wall: 'light-dark(#F1B9A6, #7A4337)',
    quilt: '#2F6D74',
    booked: [8, 9, 10, 16, 17, 22, 23, 24, 30],
    plan: [
      {label: 'Bed', x: 110, y: 190, w: 230, h: 170},
      {label: 'Telescope', x: 480, y: 112, w: 130, h: 84},
      {label: 'Small beds', x: 690, y: 250, w: 140, h: 190},
    ],
  },
};
const ROOM_IDS: RoomId[] = ['yellow', 'green', 'blue', 'attic'];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** October 2027 starts on a Friday. */
const weekdayOf = (day: number) => (day + 4) % 7;
const CELLS = Array.from({length: 36}, (_, i) => i - 4);
const WEEKEND = 40;
const DOG = 20;
const LUNCH = 28;
const rateFor = (room: Room, night: number) => room.rate + (weekdayOf(night) >= 5 ? WEEKEND : 0);
const nightsFrom = (start: number, end: number) => Array.from({length: end - start}, (_, i) => start + i);

const MORNINGS = [
  {time: '7:00', title: 'A flask and a bacon roll', text: 'For the early ferry. It will be on the hall table with your name on it. Nobody else is up.'},
  {time: '8:00', title: 'Porridge and honey', text: 'The honey is from the hives by the wall. The cream is from a cow called Doris.'},
  {time: '9:00', title: 'The whole thing', text: 'Eggs, bacon, mushrooms, tomatoes, and bread that Ewan started last night. You will not need lunch.'},
  {time: '10:30', title: 'Coffee and yesterday’s cake', text: 'You slept in. Well done. The kitchen is yours until somebody wants it back.'},
];

type WalkId = 'light' | 'seals' | 'top';
interface Walk {
  id: WalkId;
  name: string;
  miles: string;
  time: string;
  climb: string;
  text: string;
  path: string;
  end: [number, number];
  rise: number[];
}
const WALKS: Record<WalkId, Walk> = {
  light: {id: 'light', name: 'To the lighthouse', miles: '2.4 miles', time: 'An hour, there and back', climb: '110 ft', text: 'Flat, mostly. Take it before breakfast and you will have the island to yourself.', path: 'M250 330C200 300 160 250 150 200S130 130 112 112', end: [112, 112], rise: [40, 52, 60, 48, 70, 88, 76, 92, 110]},
  seals: {id: 'seals', name: 'The seal beach', miles: '3.8 miles', time: 'Two hours, more if they are in', climb: '190 ft', text: 'Go at low tide and stay behind the rocks. They are louder than you would think.', path: 'M250 330C310 380 390 400 460 378S560 350 590 372', end: [590, 372], rise: [40, 80, 140, 190, 150, 96, 60, 24, 6]},
  top: {id: 'top', name: 'Up Hen Hill', miles: '5.1 miles', time: 'Most of a morning', climb: '740 ft', text: 'The only hill, so everyone does it. There is a bench at the top and a tin with biscuits in it.', path: 'M250 330C270 280 340 290 350 240S440 220 420 180S390 150 398 140', end: [398, 140], rise: [40, 120, 210, 300, 420, 470, 590, 690, 740]},
};
const WALK_IDS: WalkId[] = ['light', 'seals', 'top'];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#0D5A63, #8FD3D4)',
  '--color-text-accent': 'light-dark(#0D5A63, #8FD3D4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06272B)',
  '--color-accent-muted': 'light-dark(rgba(13, 90, 99, 0.12), rgba(143, 211, 212, 0.18))',
  '--color-neutral': 'light-dark(rgba(18, 41, 46, 0.075), rgba(228, 243, 243, 0.12))',
  '--color-background-body': 'light-dark(#F4F8F8, #0C1719)',
  '--color-background-surface': 'light-dark(#FFFFFF, #17282B)',
  '--color-background-card': 'light-dark(#FFFFFF, #17282B)',
  '--color-background-popover': 'light-dark(#FFFFFF, #17282B)',
  '--color-text-primary': 'light-dark(#12292E, #EAF4F3)',
  '--color-text-secondary': 'light-dark(#51686C, #A6BDBF)',
  '--color-border': 'light-dark(rgba(18, 41, 46, 0.18), rgba(228, 243, 243, 0.2))',
  '--color-track': 'light-dark(rgba(18, 41, 46, 0.2), rgba(228, 243, 243, 0.28))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--gh-sky': 'light-dark(#F9D9B4, #0F2036)',
  '--gh-sky-low': 'light-dark(#FBEBD3, #29415C)',
  '--gh-sun': 'light-dark(#FF9F66, #F2ECD2)',
  '--gh-sea': 'light-dark(#2E8C94, #113A47)',
  '--gh-sea-deep': 'light-dark(#1E727B, #0B2A35)',
  '--gh-glint': 'light-dark(#FFD9AE, #6C8FA0)',
  '--gh-far': 'light-dark(#8FB5AE, #1D3A48)',
  '--gh-grass': 'light-dark(#6E9A5B, #1F4035)',
  '--gh-grass-deep': 'light-dark(#517C45, #15302A)',
  '--gh-rock': 'light-dark(#5A5F63, #1A2529)',
  '--gh-house': 'light-dark(#FFFBF2, #B9C2BF)',
  '--gh-house-shade': 'light-dark(#E3DAC8, #8D9997)',
  '--gh-roof': 'light-dark(#33474D, #1B282C)',
  '--gh-band': 'light-dark(#CFE5E4, #17343A)',
  '--gh-paper': 'light-dark(#FFFFFF, #14272B)',
  '--gh-land': 'light-dark(#DCE8C4, #28493A)',
  '--gh-land-a': 'light-dark(#C9DBA8, #315745)',
  '--gh-land-b': 'light-dark(#B3CC8C, #3B6650)',
  '--gh-land-c': 'light-dark(#9ABB72, #47775C)',
  '--gh-path': 'light-dark(#C43D22, #FFB08F)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = '"Hoefler Text", "EB Garamond", Garamond, "Adobe Garamond Pro", "Bitstream Charter", Georgia, serif';

const bob = stylex.keyframes({'0%': {transform: 'translateY(0) rotate(-1deg)'}, '50%': {transform: 'translateY(5px) rotate(1deg)'}, '100%': {transform: 'translateY(0) rotate(-1deg)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'}, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1280, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 112, [PHONE]: 72}, scrollMarginTop: 0},
  h2: {margin: 0, color: 'inherit', fontFamily: SERIF, fontSize: {default: 64, [PHONE]: 43}, lineHeight: 1.02, fontWeight: 400, letterSpacing: '-0.03em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 520, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  tall: {height: 48, paddingInline: 24, fontSize: 17},
  field: {height: 46},
  seg: {height: {default: 32, [PHONE]: 44}},
  segs: {height: 48, width: '100%'},

  // ---- the headland ----
  hero: {position: 'relative', height: {default: 'min(100dvh, 900px)', [STACK]: 760, [PHONE]: 660}, minHeight: 620, overflow: 'hidden', backgroundColor: 'var(--gh-sky)'},
  view: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  heroIn: {position: 'relative', pointerEvents: 'none'},
  bar: {display: 'flex', alignItems: 'center', gap: 4, height: {default: 80, [PHONE]: 64}, pointerEvents: 'auto'},
  brand: {marginInlineEnd: 'auto', fontFamily: SERIF, fontSize: 30, lineHeight: 1, letterSpacing: '-0.025em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 10},
  link: {height: 44, fontSize: 16},
  small: {height: 44, paddingInline: 20, fontSize: 16, flexShrink: 0},
  h1: {margin: 0, marginBlockStart: {default: 'min(4vh, 36px)', [PHONE]: 8}, maxWidth: {default: 720, [PHONE]: 340}, color: 'inherit', fontFamily: SERIF, fontSize: {default: 'clamp(72px, 8vw, 116px)', [PHONE]: 57}, lineHeight: 0.92, fontWeight: 400, letterSpacing: '-0.045em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 22, [PHONE]: 14}, maxWidth: {default: 400, [PHONE]: 320}, fontSize: {default: 19, [PHONE]: 17}, lineHeight: {default: '29px', [PHONE]: '25px'}, textWrap: 'pretty'},
  window: {cursor: 'pointer', outlineStyle: 'none'},
  windowRing: {opacity: {default: 0, ':is(g:hover > *)': 1, ':is(g:focus-visible > *)': 1}, transitionProperty: 'opacity', transitionDuration: '160ms'},
  boat: {transformBox: 'fill-box', transformOrigin: 'center', animationName: {default: bob, [REDUCED]: 'none'}, animationDuration: '5s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite'},

  // ---- the rooms ----
  pickRow: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 28},
  pick: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingInlineStart: 10,
    paddingInlineEnd: 20,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 24,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-neutral)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 550,
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  pickOn: {borderColor: 'var(--color-text-primary)', backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-neutral)'}},
  paintDot: {width: 30, height: 30, borderRadius: 15},
  room: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 8fr) minmax(0, 4fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 24, alignItems: 'end', marginBlockStart: 28},
  planText: {fontSize: {default: 20, [PHONE]: 32}},
  mapText: {fontSize: {default: 19, [PHONE]: 26}},
  drawing: {display: 'block', width: '100%', height: 'auto', backgroundColor: 'var(--gh-paper)'},
  roomText: {display: 'grid', gap: 16, justifyItems: 'start'},
  roomName: {fontFamily: SERIF, fontSize: {default: 42, [PHONE]: 36}, lineHeight: 1.04, letterSpacing: '-0.025em'},

  // ---- your nights ----
  stay: {marginBlockStart: {default: 112, [PHONE]: 72}, paddingBlock: {default: 96, [PHONE]: 60}, backgroundColor: 'var(--gh-band)', scrollMarginTop: 0},
  staySub: {color: 'inherit'},
  stayIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 40, marginBlockStart: {default: 40, [PHONE]: 26}, alignItems: 'start'},
  cal: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: 5, textAlign: 'center'},
  calWeek: {fontSize: 16, paddingBlockEnd: 4},
  night: {
    display: 'grid',
    alignContent: 'center',
    height: {default: 68, [PHONE]: 56},
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-neutral)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 19,
    lineHeight: '23px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  nightRate: {fontSize: 15, lineHeight: '19px', fontWeight: 400},
  nightOff: {fontWeight: 400, color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  nightIn: {borderRadius: 0, backgroundColor: {default: 'var(--color-background-body)', ':hover': 'var(--color-background-body)'}},
  nightEdge: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  bill: {display: 'grid', gap: 16},
  billHead: {fontFamily: SERIF, fontSize: {default: 38, [PHONE]: 32}, lineHeight: 1.08, letterSpacing: '-0.025em', textWrap: 'balance'},
  line: {display: 'flex', justifyContent: 'space-between', gap: 16, fontVariantNumeric: 'tabular-nums'},
  total: {paddingBlockStart: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)', fontSize: 22, fontWeight: 700},
  key: {display: 'block', width: '100%', maxWidth: 440, height: 'auto'},
  start: {justifySelf: 'start'},

  // ---- breakfast ----
  morning: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, alignItems: 'center'},
  dishTime: {marginBlockStart: 32, minHeight: {default: 164, [PHONE]: 0}, marginBlockEnd: 16},
  dish: {fontFamily: SERIF, fontSize: {default: 34, [PHONE]: 30}, lineHeight: 1.1, letterSpacing: '-0.02em'},
  dishText: {margin: 0, marginBlockStart: 8, maxWidth: 460, fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},

  // ---- walks ----
  walks: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, alignItems: 'center'},
  map: {display: 'block', width: '100%', height: 'auto', backgroundColor: 'var(--gh-sea)'},
  walkList: {marginBlockStart: 24},
  walk: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 14,
    width: '100%',
    minHeight: 60,
    paddingBlock: 12,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    fontFamily: 'inherit',
    fontSize: 17,
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
  },
  walkOn: {color: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}},
  walkName: {fontFamily: SERIF, fontSize: 28, lineHeight: '34px', letterSpacing: '-0.02em'},
  climb: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 22},
  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14, paddingBlockStart: {default: 104, [PHONE]: 64}, paddingBlockEnd: 44, color: 'var(--color-text-secondary)'},
});

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ============= THE HEADLAND =============

const GLINTS = Array.from({length: 26}, (_, i) => ({x: 40 + ((i * 197) % 900), y: 566 + ((i * 53) % 260), w: 24 + ((i * 31) % 60)}));

function LitWindow({id, x, y, w, h, onPick}: {id: RoomId; x: number; y: number; w: number; h: number; onPick: (id: RoomId) => void}) {
  return (
    <g role="button" tabIndex={0} aria-label={\`See \${ROOMS[id].name}\`} transform={\`translate(\${x} \${y})\`} onClick={() => onPick(id)} onKeyDown={event => event.key === 'Enter' && onPick(id)} {...stylex.props(s.window)}>
      <rect x="-9" y="-9" width={w + 18} height={h + 18} fill="transparent" />
      <rect x="-5" y="-5" width={w + 10} height={h + 12} fill="var(--gh-roof)" />
      <rect width={w} height={h} fill="#FFD879" />
      <path d={\`M0 0h\${w * 0.24}q2 \${h * 0.6}-\${w * 0.24} \${h}ZM\${w} 0h-\${w * 0.24}q-2 \${h * 0.6} \${w * 0.24} \${h}Z\`} fill="#FFF3CF" />
      <path d={\`M\${w / 2} 0v\${h}M0 \${h * 0.42}h\${w}\`} stroke="var(--gh-house)" strokeWidth="4" />
      <g {...stylex.props(s.windowRing)}>
        <rect x="-10" y="-10" width={w + 20} height={h + 22} rx="4" fill="none" stroke="#FF7A45" strokeWidth="5" />
      </g>
    </g>
  );
}

function Headland({isPhone, onPick}: {isPhone: boolean; onPick: (id: RoomId) => void}) {
  return (
    <svg viewBox={isPhone ? '920 -290 597 1010' : '0 0 1600 900'} preserveAspectRatio="xMidYMax slice" role="group" aria-label="Gull House on its headland above the sea" {...stylex.props(s.view)}>
      <defs>
        <linearGradient id="gh-air" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--gh-sky)" />
          <stop offset="1" stopColor="var(--gh-sky-low)" />
        </linearGradient>
        <linearGradient id="gh-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--gh-sea)" />
          <stop offset="1" stopColor="var(--gh-sea-deep)" />
        </linearGradient>
      </defs>
      <rect y="-900" width="1600" height="1460" fill="url(#gh-air)" />
      <circle cx="800" cy="500" r="74" fill="var(--gh-sun)" />
      <path d="M0 552c90-40 170-62 260-44s150-30 240 4 130 26 200 40Z" fill="var(--gh-far)" />
      <path d="M150 508l6-66h20l6 66Z" fill="var(--gh-house)" />
      <path d="M153 470h26l2 18h-30Z" fill="#D9553A" />
      <path d="M154 442v-14h24v14ZM151 428l15-13 15 13Z" fill="var(--gh-roof)" />
      <circle cx="166" cy="435" r="5" fill="#FFE27A" />
      <rect y="550" width="1600" height="350" fill="url(#gh-water)" />
      <path d="M740 556h120M756 574h90M734 596h132M770 622h64M748 652h104" stroke="var(--gh-sun)" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
      <g stroke="var(--gh-glint)" strokeWidth="3" strokeLinecap="round" opacity="0.45">
        {GLINTS.map(glint => (
          <path key={glint.x} d={\`M\${glint.x} \${glint.y}h\${glint.w}\`} />
        ))}
      </g>

      {/* the ferry */}
      <g transform="translate(420 668)">
        <g {...stylex.props(s.boat)}>
          <path d="M-92 0h196l-24 38H-70Z" fill="#D9553A" />
          <path d="M-92 0h196l-6 10H-86Z" fill="#FFFBF2" />
          <path d="M-54 0v-30H50V0ZM-28-30v-24h50v24Z" fill="#FFFBF2" />
          <path d="M-44-20h14v12h-14ZM-20-20h14v12h-14ZM4-20h14v12H4ZM28-20h14v12H28ZM-20-47h34v11h-34Z" fill="#33474D" />
          <path d="M30-30v-34h16v34Z" fill="#33474D" />
          <path d="M30-56h16v9H30Z" fill="#F3C04B" />
        </g>
        <path d="M-120 42c30-10 60 6 90 0s70 6 100 0 40-4 60 0" stroke="var(--gh-glint)" strokeWidth="5" strokeLinecap="round" fill="none" />
      </g>

      {/* the headland */}
      <path d="M836 900c10-60 40-90 50-150 14-50 50-60 70-96 40-30 90-24 130-40h514v286Z" fill="var(--gh-rock)" />
      <path d="M880 760l60 20-30 60M980 690l40 60-20 80M1100 700l-20 90M1220 720l30 100" stroke="#000000" strokeWidth="5" opacity="0.14" fill="none" />
      <path d="M940 668c60-60 150-66 250-74 140-12 280-20 410 0v90c-120 30-220-4-330 14-130 20-240-14-330-30Z" fill="var(--gh-grass)" />
      <path d="M1000 680c90-20 160 20 260 8s220-30 340 0v60c-140 20-260 0-360 8-110 8-190-30-240-76Z" fill="var(--gh-grass-deep)" />

      {/* the house */}
      <path d="M1424 612V430h104v182Z" fill="var(--gh-house-shade)" />
      <path d="M1408 438l68-52 68 52Z" fill="var(--gh-roof)" />
      <path d="M1062 612V382h370v230Z" fill="var(--gh-house)" />
      <path d="M1062 382h370v22h-370Z" fill="var(--gh-house-shade)" />
      <path d="M1034 392l84-132h258l84 132Z" fill="var(--gh-roof)" />
      <path d="M1130 278V196h46v82ZM1330 278V206h40v72Z" fill="var(--gh-house-shade)" />
      <path d="M1124 190h58v14h-58ZM1324 200h52v13h-52Z" fill="#B9553A" />
      <path style={{opacity: isPhone ? 0 : 0.5}} d="M1152 182c-18-24 24-34 4-62s18-34 6-58" stroke="var(--gh-house)" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M1196 382v-62l51-44 51 44v62Z" fill="var(--gh-house)" />
      <path d="M1184 328l63-56 63 56-9 9-54-46-54 46Z" fill="var(--gh-roof)" />
      <LitWindow id="attic" x={1224} y={324} w={46} h={44} onPick={onPick} />
      <LitWindow id="yellow" x={1094} y={428} w={64} h={62} onPick={onPick} />
      <LitWindow id="blue" x={1222} y={428} w={50} h={62} onPick={onPick} />
      <LitWindow id="green" x={1336} y={428} w={64} h={62} onPick={onPick} />
      <path d="M1220 612v-86h54v86Z" fill="#D9553A" />
      <path d="M1230 536h34v26h-34Z" fill="#FFD879" />
      <circle cx="1264" cy="576" r="3.500" fill="#FFE9A8" />
      <path d="M1206 520h82v9h-82Z" fill="var(--gh-roof)" />
      <path d="M1094 536h64v44h-64ZM1336 536h64v44h-64ZM1454 470h44v44h-44Z" fill="#FFD879" />
      <path d="M1126 536v44M1368 536v44M1476 470v44" stroke="var(--gh-house)" strokeWidth="4" />
      <g fill="var(--gh-grass-deep)">
        <circle cx="1080" cy="606" r="20" />
        <circle cx="1176" cy="608" r="18" />
        <circle cx="1316" cy="608" r="18" />
        <circle cx="1416" cy="604" r="22" />
      </g>
      <path d="M1222 612h50c0 40-30 50-60 72s-60 40-70 76l-46-4c10-50 50-74 80-94s46-26 46-50Z" fill="var(--gh-house-shade)" opacity="0.9" />
      {/* washing */}
      <path d="M970 640v-66M1056 628v-60M970 580q44 18 86-6" stroke="var(--gh-roof)" strokeWidth="4" fill="none" />
      <path d="M982 584l22 5-2 34-22-4ZM1012 589h20l2 32h-22Z" fill="#FFFBF2" />
      <path d="M1036 586l14-5 2 24-14 3Z" fill="#F3C04B" />
      <g stroke="var(--color-text-primary)" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M900 380q12-14 24 0q12-14 24 0M960 340q9-11 18 0q9-11 18 0M690 336q9-11 18 0q9-11 18 0" />
      </g>
    </svg>
  );
}

// ============= ROOM DRAWINGS =============

const INK = 'var(--color-text-primary)';

/** An architect's measuring line with its ends and its number. */
function Measure({x, y, long, label, isUpright = false}: {x: number; y: number; long: number; label: string; isUpright?: boolean}) {
  const turn = isUpright ? \`translate(\${x} \${y}) rotate(-90)\` : \`translate(\${x} \${y})\`;
  return (
    <g transform={turn} stroke={INK} strokeWidth="2">
      <path d={\`M0 0h\${long / 2 - 44}M\${long / 2 + 44} 0H\${long}M0-9v18M\${long}-9v18M-6 6l12-12M\${long - 6} 6l12-12\`} />
      <text x={long / 2} y="8" textAnchor="middle" stroke="none" fill={INK} {...stylex.props(s.planText)}>
        {label}
      </text>
    </g>
  );
}

function SeaWindow({x, y, w, h}: {x: number; y: number; w: number; h: number}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <rect x="-9" y="-9" width={w + 18} height={h + 18} fill="#FFFBF2" />
      <rect width={w} height={h} fill="var(--gh-sky-low)" />
      <circle cx={w * 0.68} cy={h * 0.45} r={h * 0.13} fill="var(--gh-sun)" />
      <path d={\`M0 \${h * 0.58}h\${w}v\${h * 0.42}H0Z\`} fill="var(--gh-sea)" />
      <path d={\`M\${w * 0.55} \${h * 0.68}h\${w * 0.26}M\${w * 0.12} \${h * 0.78}h\${w * 0.2}M\${w * 0.6} \${h * 0.86}h\${w * 0.18}\`} stroke="var(--gh-glint)" strokeWidth="4" strokeLinecap="round" />
      <path d={\`M\${w / 2} 0v\${h}M0 \${h * 0.36}h\${w}\`} stroke="#FFFBF2" strokeWidth="8" />
      <path d={\`M-16 \${h + 9}h\${w + 32}v10h-\${w + 32}Z\`} fill="#E3DAC8" />
    </g>
  );
}

/** Side on, headboard to the left. Stands on y 0. */
function Bed({x, long, quilt}: {x: number; long: number; quilt: string}) {
  return (
    <g transform={\`translate(\${x} 500)\`}>
      <path d={\`M10 0v-24M\${long - 8} 0v-24\`} stroke="#6B4527" strokeWidth="12" />
      <path d="M0-20v-112q0-14 14-14h6v126Z" fill="#8A5A34" />
      <path d={\`M14-20v-50h\${long - 14}v50Z\`} fill="#FFFBF2" />
      <path d="M22-70c-4-24 8-30 34-30s44 6 42 30Z" fill="#FFFFFF" stroke="#DED6C8" strokeWidth="2" />
      <path d={\`M78-76q\${long * 0.2}-14 \${long * 0.42}-6t\${long - 78 - long * 0.42}-2q8 4 8 14v54H78q8-30 0-60Z\`} fill={quilt} />
      <path d={\`M78-56h\${long - 72}M78-36h\${long - 72}\`} stroke="#FFFFFF" strokeWidth="3" strokeDasharray="9 9" opacity="0.6" />
      <path d={\`M78-76q14 4 22 0v60H78q8-30 0-60Z\`} fill="#FFFFFF" opacity="0.4" />
    </g>
  );
}

const lampAt = (x: number, y: number, k = 1) => (
  <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
    <circle cy="-52" r="66" fill="#FFF0B8" opacity="0.32" />
    <path d="M0 0v-40" stroke="#33474D" strokeWidth="6" />
    <path d="M-16 0h32v-6h-32Z" fill="#33474D" />
    <path d="M-28-36l12-36h32l12 36Z" fill="#FFF3CF" />
  </g>
);

const INSIDE: Record<RoomId, () => ReactNode> = {
  yellow: () => (
    <>
      <SeaWindow x={536} y={136} w={270} h={210} />
      <path d="M516 118h310" stroke="#8A5A34" strokeWidth="8" strokeLinecap="round" />
      <path d="M524 118h44q4 130-30 250h-20ZM774 118h44l6 250h-20q-34-120-30-250Z" fill="#FFFBF2" opacity="0.92" />
      <Bed x={112} long={270} quilt="#D9553A" />
      {lampAt(438, 418)}
      <path d="M408 418h62v10h-62ZM416 428h6v72h-6ZM456 428h6v72h-6Z" fill="#8A5A34" />
      <path d="M204 176h110v84H204Z" fill="#FFFBF2" />
      <path d="M212 184h94v68h-94Z" fill="#8FB5AE" />
      <path d="M212 236c30-24 60-24 94-6v22h-94Z" fill="#33474D" />
      <path d="M560 404h250c0 56-26 74-60 74H620c-34 0-60-18-60-74Z" fill="#FFFFFF" />
      <path d="M548 396h274v14H548Z" fill="#E3EBEA" />
      <path d="M610 476l-14 24M760 476l14 24" stroke="#D6A84C" strokeWidth="9" strokeLinecap="round" />
      <path d="M786 396v-44c0-16-26-16-26 0" stroke="#D6A84C" strokeWidth="7" fill="none" strokeLinecap="round" />
      <g fill="#FFFFFF">
        <circle cx="600" cy="392" r="16" />
        <circle cx="626" cy="386" r="19" />
        <circle cx="654" cy="392" r="15" />
        <circle cx="678" cy="388" r="17" />
      </g>
      <path d="M640 408h38v56h-38Z" fill="#D9553A" />
    </>
  ),
  green: () => (
    <>
      <path d="M380 500V286h180v214Z" fill="#FFFBF2" />
      <path d="M362 270h216v20H362Z" fill="#FFFBF2" />
      <path d="M412 500V330h116v170Z" fill="#2A1D1A" />
      <path d="M396 500a80 80 0 1 1 148 0Z" fill="#FFB35C" opacity="0.28" />
      <path d="M432 496c-6-40 22-44 18-84 24 18 20 34 26 44 8-8 8-16 6-28 24 24 30 50 20 68Z" fill="#FF8A3C" />
      <path d="M450 496c-2-24 14-28 12-48 16 14 24 32 16 48Z" fill="#FFE08A" />
      <path d="M426 488h88v12h-88Z" fill="#6B4527" />
      <path d="M396 150h148v96H396Z" fill="#D6A84C" />
      <path d="M406 160h128v76H406Z" fill="#DDEBEC" />
      <path d="M418 232l50-68h22l-50 68Z" fill="#FFFFFF" opacity="0.6" />
      <path d="M392 270v-22c0-6 14-6 14 0v22ZM534 270v-30h10v30Z" fill="#33474D" />
      <path d="M534 240c-10-14 0-20 5-28 5 8 15 14 5 28Z" fill="#FFB53C" />
      <SeaWindow x={146} y={150} w={150} h={150} />
      <path d="M112 500v-72c0-22 34-22 34 0v18h130v-18c0-22 34-22 34 0v72Z" fill="#B9553A" />
      <path d="M140 446v-60c0-16 10-24 24-24h94c14 0 24 8 24 24v60Z" fill="#CB6A4C" />
      <path d="M168 440v-46h42v46Z" fill="#F3C04B" transform="rotate(-10 188 420)" />
      <Bed x={608} long={250} quilt="#F0E3C6" />
      {lampAt(588, 420, 0.8)}
      <path d="M572 420h32v80h-32Z" fill="#8A5A34" />
      <path d="M668 178h140v96H668Z" fill="#FFFBF2" />
      <path d="M738 262c-30-30-40-50-20-70 10 4 16 12 20 24 4-12 10-20 20-24 20 20 10 40-20 70Z" fill="#517C45" />
    </>
  ),
  blue: () => (
    <>
      <SeaWindow x={530} y={138} w={220} h={190} />
      <Bed x={112} long={262} quilt="#F3C04B" />
      <path d="M140 224h190v10H140Z" fill="#8A5A34" />
      <path d="M150 224v-50h16v50ZM168 224v-40h14v40ZM184 224v-56h12v56ZM212 224l8-46 14 3-8 43ZM250 224v-34h40v34Z" fill="#D9553A" />
      <path d="M168 224v-40h14v40ZM250 224v-34h40v34Z" fill="#FFFBF2" />
      <path d="M500 392h300v12H500ZM512 404h10v96h-10ZM778 404h10v96h-10ZM690 404h88v40h-88Z" fill="#8A5A34" />
      <circle cx="734" cy="424" r="4" fill="#FFE9A8" />
      {lampAt(764, 392, 0.86)}
      <path d="M568 392v-34h66v34Z" fill="#33474D" />
      <path d="M576 358v-36h50v36Z" fill="#FFFBF2" />
      <path d="M584 332h34M584 342h26" stroke="#33474D" strokeWidth="3" />
      <path d="M562 384h78v8h-78Z" fill="#1B282C" />
      <path d="M668 392c-6-30 6-38 20-38s26 8 20 38Z" fill="#D9553A" />
      <path d="M706 372l16-14M676 354c4-14 20-14 24 0" stroke="#D9553A" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M600 500v-50h62v50M604 450v-66" stroke="#6B4527" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M594 444h74v10h-74Z" fill="#8A5A34" />
      <path d="M430 500v-120" stroke="#8A5A34" strokeWidth="7" />
      <path d="M430 384c-20-6-22-20-22-26M430 384c20-6 22-20 22-26" stroke="#8A5A34" strokeWidth="6" fill="none" />
      <path d="M408 362c-14 30-14 70-8 92h32c4-30 0-66-10-92Z" fill="#F3C04B" />
    </>
  ),
  attic: () => (
    <>
      <circle cx="480" cy="212" r="78" fill="#FFFBF2" />
      <circle cx="480" cy="212" r="66" fill="var(--gh-sky-low)" />
      <path d="M416 230h128a66 66 0 0 1-128 0Z" fill="var(--gh-sea)" />
      <circle cx="504" cy="196" r="13" fill="var(--gh-sun)" />
      <path d="M480 146v132M414 212h132" stroke="#FFFBF2" strokeWidth="8" />
      <Bed x={150} long={260} quilt="#2F6D74" />
      <path d="M452 500l42-120 42 120M494 380v116" stroke="#8A5A34" strokeWidth="7" strokeLinecap="round" fill="none" />
      <g transform="translate(494 372) rotate(-24)">
        <path d="M-62-14H66v28H-62Z" fill="#D6A84C" />
        <path d="M66-20h22v40H66ZM-84-9h22v18h-22Z" fill="#33474D" />
        <path d="M-10-14H4v28h-14Z" fill="#33474D" opacity="0.5" />
      </g>
      {lampAt(596, 446, 0.78)}
      <path d="M572 446h48v54h-48Z" fill="#8A5A34" />
      <path d="M640 500v-90h200v90Z" fill="#FFFBF2" />
      <path d="M640 410h200v10H640Z" fill="#8A5A34" />
      <path d="M652 488v-38h78v38ZM746 488v-38h82v38Z" fill="#F3C04B" />
      <path d="M654 456c0-14 28-14 28 0ZM748 456c0-14 28-14 28 0Z" fill="#FFFFFF" />
      <path d="M702 410c-4-20 4-28 14-28 2-10 18-10 20 0 10 0 18 8 14 28Z" fill="#B98350" />
      <circle cx="720" cy="396" r="2.500" fill="#1B282C" />
      <circle cx="732" cy="396" r="2.500" fill="#1B282C" />
    </>
  ),
};

function RoomDrawing({room, isPlan}: {room: Room; isPlan: boolean}) {
  const isAttic = room.id === 'attic';
  const shell = isAttic ? 'M80 500V330L300 90H660L880 330V500Z' : 'M80 500V90H880V500Z';
  return (
    <svg viewBox="0 0 960 590" role="img" aria-label={isPlan ? \`Floor plan of \${room.name}, \${room.wide} by \${room.deep}\` : \`\${room.name} seen from the door, \${room.wide} wide and \${room.high} high\`} {...stylex.props(s.drawing)}>
      {isPlan ? (
        <g>
          <path d="M80 90H880V490H80Z" fill={room.wall} opacity="0.4" />
          <path d={Array.from({length: 15}, (_, i) => \`M80 \${116 + i * 26}H880\`).join('')} stroke={INK} strokeWidth="1" opacity="0.14" />
          <path d="M80 490V90H520M800 90H880V490H270M170 490H80" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="square" />
          <path d="M520 84h280M520 96h280" stroke={INK} strokeWidth="3" />
          <path d="M170 490v-100a100 100 0 0 1 100 100" fill="none" stroke={INK} strokeWidth="2.500" strokeDasharray="7 6" />
          <path d="M170 490v-100" stroke={INK} strokeWidth="5" />
          <text x="660" y="66" textAnchor="middle" fill={INK} {...stylex.props(s.planText)}>
            Sea
          </text>
          {room.plan.map(item => (
            <g key={item.label} transform={\`translate(\${item.x} \${item.y})\`}>
              <rect width={item.w} height={item.h} rx={item.label === 'Bath' ? 44 : 6} fill="var(--gh-paper)" stroke={INK} strokeWidth="3" />
              {item.label === 'Bed' && <path d={\`M14 14h44v\${item.h / 2 - 20}H14ZM14 \${item.h / 2 + 6}h44v\${item.h / 2 - 20}H14ZM76 0v\${item.h}\`} fill="none" stroke={INK} strokeWidth="2.500" />}
              <text x={item.w / 2 + (item.label === 'Bed' ? 34 : 0)} y={item.h / 2 + 7} textAnchor="middle" fill={INK} {...stylex.props(s.planText)}>
                {item.label}
              </text>
            </g>
          ))}
        </g>
      ) : (
        <g>
          <path d={shell} fill={room.wall} />
          <path d="M80 476H880V500H80Z" fill="#FFFBF2" opacity="0.55" />
          {isAttic && <path d="M300 90L80 330M660 90L880 330M380 90L250 232M580 90L710 232" stroke="#8A5A34" strokeWidth="9" opacity="0.55" />}
          {INSIDE[room.id]()}
          <path d={shell} fill="none" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
          <path d="M40 503H920" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        </g>
      )}
      <Measure x={80} y={548} long={800} label={room.wide} />
      <Measure x={42} y={isPlan ? 490 : 500} long={isPlan ? 400 : 410} label={isPlan ? room.deep : room.high} isUpright />
    </svg>
  );
}

// ============= BREAKFAST =============

const MORNING_SKY = ['light-dark(#C9B9D6, #232B4A)', 'light-dark(#F8C9A4, #2B3C5E)', 'light-dark(#CBE6EE, #33506C)', 'light-dark(#A9D9EC, #3D6079)'];

function BreakfastTable({at}: {at: number}) {
  return (
    <svg viewBox="0 0 760 520" role="img" aria-label={\`\${MORNINGS[at].title}, on the table by the window\`} {...stylex.props(s.drawing)}>
      <rect width="760" height="520" fill="light-dark(#F6CF63, #6E551C)" />
      <rect x="150" y="40" width="460" height="270" fill="#FFFBF2" />
      <rect x="164" y="54" width="432" height="242" style={{fill: MORNING_SKY[at], transition: 'fill 500ms'}} />
      <circle cx={260 + at * 80} cy={214 - at * 40} r="26" fill="var(--gh-sun)" style={{transition: 'cx 600ms, cy 600ms'}} />
      <path d="M164 222h432v74H164Z" fill="var(--gh-sea)" />
      <path d="M164 230c60-20 120-10 170-8H164Z" fill="var(--gh-far)" />
      <path d="M380 54v242M164 150h432" stroke="#FFFBF2" strokeWidth="11" />
      <path d="M136 310h488v14H136Z" fill="#E3DAC8" />
      <path d="M0 412h760v108H0Z" fill="#8A5A34" />
      <path d="M50 396h660l50 124H0Z" fill="#FFFBF2" />
      <path d="M90 396L46 520M190 396l-26 124M300 396l-8 124M410 396l4 124M520 396l18 124M630 396l38 124M34 440h692M18 480h724" stroke="#2F6D74" strokeWidth="7" opacity="0.28" />
      {/* a jar of flowers is always there */}
      <g transform="translate(640 430)">
        <path d="M-6-60c-10-40-24-50-30-66M0-60c0-40 4-60 2-84M6-60c12-30 24-40 34-54" stroke="#517C45" strokeWidth="5" fill="none" />
        <circle cx="-36" cy="-130" r="15" fill="#D9553A" />
        <circle cx="2" cy="-150" r="17" fill="#FFFBF2" />
        <circle cx="2" cy="-150" r="6" fill="#F3C04B" />
        <circle cx="42" cy="-118" r="14" fill="#C9A6EC" />
        <path d="M-24-66h48v60q0 8-8 8h-32q-8 0-8-8Z" fill="#CFE6EE" opacity="0.85" />
      </g>
      {at === 0 && (
        <g>
          <path d="M210 460V304q0-12 12-12h56q12 0 12 12v156q0 8-8 8h-64q-8 0-8-8Z" fill="#2F6D74" />
          <path d="M218 292v-24q0-8 8-8h48q8 0 8 8v24Z" fill="#E3DAC8" />
          <path d="M210 340h80v14h-80Z" fill="#F3C04B" />
          <path d="M330 470l12-76h176l12 76Z" fill="#E8C690" />
          <path d="M366 398c0-50 128-50 128 0Z" fill="#D99A52" />
          <path d="M358 398h144v14H358Z" fill="#B9472F" />
          <path d="M362 398q10 14 20 0t20 0 20 0 20 0 20 0 20 0 18 0" stroke="#F3B79C" strokeWidth="6" fill="none" />
          <path d="M366 412h128c0 16-10 22-24 22h-80c-14 0-24-6-24-22Z" fill="#E3AE6A" />
          <path d="M530 456l44-24 8 14-44 24Z" fill="#FFFFFF" stroke="#33474D" strokeWidth="2.500" />
        </g>
      )}
      {at === 1 && (
        <g>
          <ellipse cx="350" cy="466" rx="130" ry="11" fill="#000000" opacity="0.12" />
          <path d="M236 380h228c0 60-46 84-114 84s-114-24-114-84Z" fill="#2F6D74" />
          <ellipse cx="350" cy="380" rx="114" ry="22" fill="#F3E4C4" />
          <path d="M296 376q30-16 60 0t50-2" stroke="#E5A72E" strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="390" cy="386" r="7" fill="#5A3A6E" />
          <circle cx="408" cy="380" r="7" fill="#5A3A6E" />
          <circle cx="374" cy="390" r="7" fill="#5A3A6E" />
          <path d="M320 352c-14-20 14-30 0-52M366 350c-14-20 14-30 0-52" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" fill="none" opacity="0.8" />
          <path d="M500 466v-60q0-8 8-8h44q8 0 8 8v60Z" fill="#E5A72E" />
          <path d="M496 384h68v16h-68Z" fill="#FFFBF2" />
          <path d="M514 392l30-72" stroke="#8A5A34" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {at === 2 && (
        <g>
          <ellipse cx="340" cy="452" rx="176" ry="36" fill="#000000" opacity="0.12" />
          <ellipse cx="340" cy="444" rx="176" ry="36" fill="#FFFFFF" />
          <ellipse cx="340" cy="440" rx="136" ry="25" fill="#E9F0EF" />
          <ellipse cx="270" cy="428" rx="42" ry="17" fill="#FFFFFF" />
          <ellipse cx="272" cy="422" rx="17" ry="11" fill="#FFB52E" />
          <ellipse cx="350" cy="420" rx="42" ry="17" fill="#FFFFFF" />
          <ellipse cx="350" cy="414" rx="17" ry="11" fill="#FFB52E" />
          <path d="M290 450q14-12 28 0t28 0 28 0" stroke="#B9472F" strokeWidth="13" strokeLinecap="round" fill="none" />
          <ellipse cx="420" cy="436" rx="25" ry="17" fill="#D9553A" />
          <ellipse cx="420" cy="431" rx="17" ry="9" fill="#F28A6A" />
          <path d="M376 440c-2-22 36-22 34 0l-10 2v10h-14v-10Z" fill="#9A7350" transform="translate(0 6)" />
          <path d="M206 440c4-40 52-46 60-14l-8 26c-18 6-40 2-52-12Z" fill="#C98B4A" />
          <path d="M530 460v-50h62v50q0 8-8 8h-46q-8 0-8-8Z" fill="#D9553A" />
          <path d="M592 420c24 0 24 32 0 32" stroke="#D9553A" strokeWidth="8" fill="none" />
          <path d="M552 398c-8-14 10-20 0-36" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.8" />
        </g>
      )}
      {at === 3 && (
        <g>
          <ellipse cx="300" cy="456" rx="130" ry="20" fill="#FFFFFF" />
          <path d="M200 446v-90h170l24 24v66Z" fill="#D99A52" />
          <path d="M200 396h194v14H200Z" fill="#FFF3DC" />
          <path d="M196 356c0-22 190-22 200 24 0 8-14 10-20 2-10 12-24 8-30-4-10 14-28 10-34-4-12 14-30 10-36-4-12 12-28 10-34-2-12 10-46 8-46-12Z" fill="#FFFBF2" />
          <circle cx="250" cy="350" r="9" fill="#D9553A" />
          <circle cx="300" cy="350" r="9" fill="#D9553A" />
          <circle cx="346" cy="360" r="9" fill="#D9553A" />
          <path d="M456 462l10-88h72l10 88Z" fill="#33474D" />
          <path d="M462 374l8-24h64l8 24Z" fill="#4B626A" />
          <circle cx="502" cy="344" r="7" fill="#D6A84C" />
          <path d="M544 388c30 0 30 50 6 54" stroke="#33474D" strokeWidth="9" fill="none" />
          <path d="M458 396l-26-14 4-10 26 8Z" fill="#33474D" />
        </g>
      )}
    </svg>
  );
}

// ============= THE ISLAND =============

function Island({walkId, onPick}: {walkId: WalkId; onPick: (id: WalkId) => void}) {
  return (
    <svg viewBox="0 0 700 500" role="group" aria-label="Map of the island with three walks" {...stylex.props(s.map)}>
      <path d="M70 120C50 60 120 50 190 80s120-40 220-30 170 60 210 130 60 160 20 230-150 60-230 52-130 20-210-10S90 340 84 270s4-90-14-150Z" fill="none" stroke="var(--gh-glint)" strokeWidth="26" opacity="0.2" />
      <path d="M70 120C50 60 120 50 190 80s120-40 220-30 170 60 210 130 60 160 20 230-150 60-230 52-130 20-210-10S90 340 84 270s4-90-14-150Z" fill="var(--gh-land)" />
      <path d="M260 180c10-70 120-90 210-60s100 110 50 160-130 30-190 26-78-60-70-126Z" fill="var(--gh-land-a)" />
      <path d="M310 170c20-50 100-50 150-26s60 80 20 106-90 14-130 8-54-50-40-88Z" fill="var(--gh-land-b)" />
      <path d="M352 150c20-28 70-24 94-4s24 54-6 66-60 0-78-8-24-32-10-54Z" fill="var(--gh-land-c)" />
      <g fill="none" stroke={INK} strokeWidth="1.500" opacity="0.28">
        <path d="M260 180c10-70 120-90 210-60s100 110 50 160-130 30-190 26-78-60-70-126ZM310 170c20-50 100-50 150-26s60 80 20 106-90 14-130 8-54-50-40-88ZM352 150c20-28 70-24 94-4s24 54-6 66-60 0-78-8-24-32-10-54Z" />
      </g>
      <g fill={INK} {...stylex.props(s.mapText)}>
        <text x="452" y="146">Hen Hill</text>
        <text x="136" y="106">Lighthouse</text>
        <text x="520" y="424">Seal beach</text>
        <text x="152" y="366" fontWeight="650">Gull House</text>
      </g>
      {WALK_IDS.map(id => {
        const walk = WALKS[id];
        const isOn = id === walkId;
        return (
          <g key={id} role="button" tabIndex={0} aria-pressed={isOn} aria-label={walk.name} onClick={() => onPick(id)} onKeyDown={event => event.key === 'Enter' && onPick(id)} style={{cursor: 'pointer'}}>
            <path d={walk.path} fill="none" stroke="transparent" strokeWidth="30" />
            <path d={walk.path} fill="none" stroke={isOn ? 'var(--gh-path)' : INK} strokeWidth={isOn ? 7 : 3} strokeDasharray={isOn ? undefined : '3 9'} strokeLinecap="round" />
            <circle cx={walk.end[0]} cy={walk.end[1]} r="22" fill="transparent" />
            <circle cx={walk.end[0]} cy={walk.end[1]} r={isOn ? 12 : 8} fill={isOn ? 'var(--gh-path)' : INK} stroke="var(--gh-land)" strokeWidth="3" />
          </g>
        );
      })}
      <path d="M232 336v-24l20-17 20 17v24Z" fill="var(--gh-house)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M246 336v-14h12v14Z" fill="#D9553A" />
      <g transform="translate(650 60)" stroke="#FFFBF2" strokeWidth="3" fill="none">
        <path d="M0 24v-40M-9-6L0-18l9 12" strokeLinecap="round" />
        <text y="-24" textAnchor="middle" fontSize="19" fill="#FFFBF2" stroke="none">
          N
        </text>
      </g>
    </svg>
  );
}

function Climb({walk}: {walk: Walk}) {
  const points = walk.rise.map((feet, i) => \`\${(i * 440) / (walk.rise.length - 1)} \${112 - (feet / 740) * 88}\`);
  return (
    <svg viewBox="0 0 440 118" role="img" aria-label={\`The climb on this walk reaches \${walk.climb}\`} {...stylex.props(s.climb)}>
      <path d={\`M0 118L\${points.join('L')}V118Z\`} fill="var(--gh-land-b)" />
      <path d={\`M\${points.join('L')}\`} fill="none" stroke="var(--gh-path)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M0 116h440" stroke={INK} strokeWidth="2" />
    </svg>
  );
}

function KeyPicture({room, name}: {room: Room; name: string}) {
  return (
    <svg viewBox="0 0 440 180" role="img" aria-label={\`The key to \${room.name}, with a tag that says \${name}\`} {...stylex.props(s.key)}>
      <g transform="translate(74 84)">
        <circle r="38" fill="none" stroke="#C9973A" strokeWidth="15" />
        <path d="M38 0h118M118 0v32M144 0v26" stroke="#C9973A" strokeWidth="15" strokeLinecap="round" />
      </g>
      <path d="M84 122c20 40 90 40 130 6" stroke="var(--color-text-primary)" strokeWidth="3" fill="none" />
      <g transform="rotate(-5 310 120)">
        <path d="M204 118l24-36h180q8 0 8 8v58q0 8-8 8H228Z" fill={room.wall} />
        <circle cx="228" cy="119" r="7" fill="var(--color-background-body)" />
        <text x="324" y="113" textAnchor="middle" fontSize="19" fill={INK}>
          {room.name}
        </text>
        <text x="324" y="142" textAnchor="middle" fontSize="25" fontFamily={SERIF} fontStyle="italic" fill={INK}>
          {name}
        </text>
      </g>
    </svg>
  );
}

// ============= YOUR NIGHTS =============

function Stay({room, onRoom}: {room: Room; onRoom: (id: RoomId) => void}) {
  const [start, setStart] = useState(13);
  const [end, setEnd] = useState<number | null>(15);
  const [hasDog, setDog] = useState(false);
  const [hasLunch, setLunch] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [bookedAs, setBookedAs] = useState('');

  const nights = nightsFrom(start, end ?? start);
  const clash = nights.some(night => room.booked.includes(night)) || room.booked.includes(start);
  const beds = nights.reduce((sum, night) => sum + rateFor(room, night), 0);
  const total = beds + (hasDog ? DOG * nights.length : 0) + (hasLunch ? LUNCH * nights.length : 0);
  const isReady = nights.length > 0 && !clash;

  const press = (day: number) => {
    setBookedAs('');
    const isFree = !room.booked.includes(day);
    const canLeave = end === null && day > start && !nightsFrom(start, day).some(night => room.booked.includes(night));
    if (canLeave) setEnd(day);
    else if (isFree && day < 31) {
      setStart(day);
      setEnd(null);
    }
  };
  const book = () => {
    if (name.trim() === '') setError('We write a name on the key');
    else setBookedAs(name.trim().slice(0, 14));
  };
  const heading = clash ? \`\${room.name} is taken for some of that\` : end === null ? \`Arriving \${DAYS[weekdayOf(start)]} the \${start}. When do you leave?\` : \`\${DAYS[weekdayOf(start)]} the \${start} to \${DAYS[weekdayOf(end)]} the \${end}\`;

  return (
    <div {...stylex.props(s.stayIn)}>
      <div>
        <SegmentedControl
          label="Room"
          size="lg"
          layout="fill"
          value={room.id}
          onChange={value => {
            onRoom(value as RoomId);
            setBookedAs('');
          }}
          xstyle={s.segs}
        >
          {ROOM_IDS.map(id => (
            <SegmentedControlItem xstyle={s.seg} key={id} value={id} label={ROOMS[id].short} />
          ))}
        </SegmentedControl>
        <div role="group" aria-label="October" style={{marginBlockStart: 24}} {...stylex.props(s.cal)}>
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
            <span key={day} {...stylex.props(s.calWeek)}>
              {day}
            </span>
          ))}
          {CELLS.map(day => {
            if (day < 1) return <span key={day} />;
            const isOff = room.booked.includes(day);
            const isEdge = !clash && (day === start || day === end);
            const isBetween = !clash && end !== null && day > start && day < end;
            return (
              <button key={day} type="button" aria-pressed={isEdge || isBetween} aria-label={\`October \${day}, \${isOff ? 'taken' : \`$\${rateFor(room, day)}\`}\`} onClick={() => press(day)} {...stylex.props(s.night, isOff && s.nightOff, isBetween && s.nightIn, isEdge && s.nightEdge)}>
                {day}
                {!isOff && <span {...stylex.props(s.nightRate)}>\${rateFor(room, day)}</span>}
              </button>
            );
          })}
        </div>
      </div>
      {bookedAs !== '' ? (
        <div role="status" {...stylex.props(s.bill)}>
          <KeyPicture room={room} name={bookedAs} />
          <div {...stylex.props(s.billHead)}>It is yours, {bookedAs}</div>
          <span>
            {room.name}, {heading}. The four o’clock ferry is the nice one, and Ewan meets it with the van. You pay when you leave.
          </span>
          <Button variant="secondary" label="Change something" onClick={() => setBookedAs('')} xstyle={[s.tall, s.start]} />
        </div>
      ) : (
        <div {...stylex.props(s.bill)}>
          <div aria-live="polite" {...stylex.props(s.billHead)}>
            {heading}
          </div>
          <Switch label="We are bringing the dog" description={\`$\${DOG} a night, and she gets a sausage\`} value={hasDog} onChange={setDog} labelPosition="start" labelSpacing="spread" width="100%" />
          <Switch label="Pack us a lunch each day" description={\`$\${LUNCH} for two, in a tin\`} value={hasLunch} onChange={setLunch} labelPosition="start" labelSpacing="spread" width="100%" />
          {isReady && (
            <div {...stylex.props(s.bill)}>
              <div {...stylex.props(s.line)}>
                <span>
                  {nights.length === 1 ? 'One night' : \`\${nights.length} nights\`} in {room.name.replace('The', 'the')}, with breakfast
                </span>
                <span>\${beds}</span>
              </div>
              <div {...stylex.props(s.line, s.total)}>
                <span>Total</span>
                <span>\${total}</span>
              </div>
            </div>
          )}
          <TextInput
            size="lg"
            label="Your name"
            value={name}
            onChange={value => {
              setName(value);
              setError('');
            }}
            onEnter={() => isReady && book()}
            status={error ? {type: 'error', message: error} : undefined}
            width="100%"
            controlXstyle={s.field}
          />
          <Button variant="primary" label={isReady ? 'Book it with us' : clash ? 'Pick other nights' : 'Pick the day you leave'} isDisabled={!isReady} onClick={book} xstyle={s.tall} />
          <span>Booking here is about $30 cheaper than anywhere else, because nobody takes a cut.</span>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

const LINKS = [
  {id: 'gh-rooms', label: 'Rooms'},
  {id: 'gh-breakfast', label: 'Breakfast'},
  {id: 'gh-walks', label: 'Walks'},
];

export default function SmbBedAndBreakfast() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [roomId, setRoomId] = useState<RoomId>('yellow');
  const [side, setSide] = useState('room');
  const [morning, setMorning] = useState(2);
  const [walkId, setWalkId] = useState<WalkId>('top');
  const room = ROOMS[roomId];
  const walk = WALKS[walkId];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header {...stylex.props(s.hero)}>
        <Headland
          isPhone={isPhone}
          onPick={id => {
            setRoomId(id);
            goTo('gh-rooms');
          }}
        />
        <div {...stylex.props(s.wrap, s.heroIn)}>
          <div {...stylex.props(s.bar)}>
            <span {...stylex.props(s.brand)}>Gull House</span>
            <nav aria-label="Main" {...stylex.props(s.links)}>
              {LINKS.map(link => (
                <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.link} />
              ))}
            </nav>
            <Button variant="primary" label="Book" onClick={() => goTo('gh-stay')} xstyle={s.small} />
            {isPhone && (
              <DropdownMenu
                hasChevron={false}
                button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.link}}
                items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
              />
            )}
          </div>
          <h1 {...stylex.props(s.h1)}>Four rooms and the sea</h1>
          <p {...stylex.props(s.lede)}>Twenty minutes on the ferry, then you can stop hurrying. Press a window to look inside.</p>
        </div>
      </header>

      <main>
        <section id="gh-rooms" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Pick a color to sleep in</h2>
          <div role="group" aria-label="Rooms" {...stylex.props(s.pickRow)}>
            {ROOM_IDS.map(id => {
              const isOn = id === roomId;
              return (
                <button key={id} type="button" aria-pressed={isOn} onClick={() => setRoomId(id)} {...stylex.props(s.pick, isOn && s.pickOn)}>
                  <span style={{backgroundColor: ROOMS[id].wall}} {...stylex.props(s.paintDot)} />
                  {ROOMS[id].short}
                </button>
              );
            })}
          </div>
          <div {...stylex.props(s.room)}>
            <RoomDrawing room={room} isPlan={side === 'plan'} />
            <div aria-live="polite" {...stylex.props(s.roomText)}>
              <div {...stylex.props(s.roomName)}>{room.name}</div>
              <span>{room.text}</span>
              <span {...stylex.props(s.quiet)}>
                {room.sleeps}. From \${room.rate} a night, with breakfast.
              </span>
              <SegmentedControl label="Drawing" size="lg" layout="fill" value={side} onChange={setSide} xstyle={s.segs}>
                <SegmentedControlItem xstyle={s.seg} value="room" label="From the door" />
                <SegmentedControlItem xstyle={s.seg} value="plan" label="From above" />
              </SegmentedControl>
              <Button variant="primary" label="See its nights" onClick={() => goTo('gh-stay')} xstyle={s.tall} />
            </div>
          </div>
        </section>

        <section id="gh-stay" {...stylex.props(s.stay)}>
          <div {...stylex.props(s.wrap)}>
            <h2 {...stylex.props(s.h2)}>October, before the storms</h2>
            <p {...stylex.props(s.sub, s.staySub)}>Press the day you arrive, then the day you go. Nights that are crossed out belong to somebody else.</p>
            <Stay room={room} onRoom={setRoomId} />
          </div>
        </section>

        <section id="gh-breakfast" {...stylex.props(s.wrap, s.section, s.morning)}>
          <div>
            <h2 {...stylex.props(s.h2)}>When will you wake up?</h2>
            <div aria-live="polite" {...stylex.props(s.dishTime)}>
              <div {...stylex.props(s.dish)}>{MORNINGS[morning].title}</div>
              <p {...stylex.props(s.dishText)}>{MORNINGS[morning].text}</p>
            </div>
            <Slider label="When you wake up" isLabelHidden valueDisplay="none" min={0} max={3} step={1} value={morning} onChange={(value: number) => setMorning(value)} formatValue={value => MORNINGS[value].time} marks={MORNINGS.map((item, i) => ({value: i, label: item.time}))} />
          </div>
          <BreakfastTable at={morning} />
        </section>

        <section id="gh-walks" {...stylex.props(s.wrap, s.section, s.walks)}>
          <Island walkId={walkId} onPick={setWalkId} />
          <div>
            <h2 {...stylex.props(s.h2)}>Three ways to get muddy</h2>
            <div role="group" aria-label="Walks" {...stylex.props(s.walkList)}>
              {WALK_IDS.map(id => {
                const isOn = id === walkId;
                return (
                  <button key={id} type="button" aria-pressed={isOn} onClick={() => setWalkId(id)} {...stylex.props(s.walk, isOn && s.walkOn)}>
                    <span {...stylex.props(s.walkName)}>{WALKS[id].name}</span>
                    <span>{WALKS[id].miles}</span>
                  </button>
                );
              })}
            </div>
            <Climb walk={walk} />
            <p aria-live="polite" {...stylex.props(s.dishText)}>
              <span {...stylex.props(s.strong)}>
                {walk.time}, up to {walk.climb}.
              </span>{' '}
              {walk.text}
            </p>
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.wrap, s.footer)}>
        <span>Gull House, the end of the only road, Hen Island</span>
        <span>Ewan and Rosalind answer 555 0119, unless they are on the beach</span>
      </footer>
    </div>
  );
}
`;export{e as default};