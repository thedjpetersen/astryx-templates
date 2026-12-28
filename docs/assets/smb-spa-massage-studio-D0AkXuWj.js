var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Day Spa & Massage Studio — the site for Slow Water, a small bathhouse with
 * four treatment rooms in the woods outside Asheville.
 *
 * Frame: LayoutHeader (name, links, book) | LayoutContent, one scrolling page:
 * the pool, the tray, a time, a gift card, the practical things.
 *
 * You choose a treatment by setting a tray. The tray is what the therapist will
 * carry into the room, so every choice (the length, the scent, hot stones, a
 * foot soak) puts a real thing on the wood. The price is written under it.
 *
 * Responsive contract:
 * - >=1000px: choices on the left, the tray stays in view on the right.
 * - 641-999px: the tray sits above the choices.
 * - <=640px: the pool crops to the bather, links move to a menu, days scroll.
 *
 * Container policy: no cards, except the gift card, which is one.
 *
 * Fixture policy: one fixed week in January, fixed openings. No clocks,
 * randomness, or photos. The plants are drawn by small functions from numbers.
 */

import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type Tool = 'oil' | 'balm' | 'clay' | 'salt' | 'comb';
interface Treatment {
  id: string;
  name: string;
  text: string;
  tool: Tool;
  /** Whether pressure means anything here. */
  hasPressure: boolean;
  price: Record<string, number>;
}
const TREATMENTS: Treatment[] = [
  {id: 'slow', name: 'Slow massage', text: 'Long strokes, head to heel. Most people fall asleep.', tool: 'oil', hasPressure: true, price: {'60': 118, '90': 164, '120': 210}},
  {id: 'deep', name: 'Knots and shoulders', text: 'For desks, long drives, and carrying children on one side.', tool: 'balm', hasPressure: true, price: {'60': 128, '90': 176, '120': 224}},
  {id: 'two', name: 'For two of you', text: 'After the first trimester. Side-lying, with six pillows.', tool: 'oil', hasPressure: true, price: {'60': 122, '90': 168, '120': 214}},
  {id: 'clay', name: 'River clay facial', text: 'Clay from the French Broad, warm cloths, and no advice about your skin.', tool: 'clay', hasPressure: false, price: {'60': 110, '90': 152, '120': 194}},
  {id: 'soak', name: 'Cedar tub, then bed', text: 'Half your time in a hot tub of your own, half under blankets.', tool: 'salt', hasPressure: false, price: {'60': 98, '90': 138, '120': 178}},
  {id: 'head', name: 'Head, hands and feet', text: 'You stay dressed. Good for a first visit.', tool: 'comb', hasPressure: true, price: {'60': 104, '90': 146, '120': 188}},
];
const LENGTHS = ['60', '90', '120'];
const PRESSURE = ['', 'Barely there', 'Light', 'Medium', 'Firm', 'As deep as it goes'];

type Plant = 'fern' | 'eucalyptus' | 'chamomile' | 'lavender';
const SCENTS: {id: Plant; name: string; text: string}[] = [
  {id: 'eucalyptus', name: 'Eucalyptus', text: 'Clears your head'},
  {id: 'lavender', name: 'Lavender', text: 'Puts you to sleep'},
  {id: 'chamomile', name: 'Chamomile', text: 'Soft, a bit like hay'},
];
interface Extra {
  id: 'scent' | 'stones' | 'feet';
  name: string;
  text: string;
  price: number;
}
const EXTRAS: Extra[] = [
  {id: 'scent', name: 'A scent in the oil', text: 'You choose it', price: 12},
  {id: 'stones', name: 'Hot stones', text: 'Five, from the creek out back', price: 24},
  {id: 'feet', name: 'Foot soak first', text: 'Fifteen minutes, before your time starts', price: 18},
];

const WEEK = [
  {id: 'mon', short: 'Mon', num: 4, full: 'Monday, January 4', open: ['10:00 am', '1:30 pm', '3:00 pm']},
  {id: 'tue', short: 'Tue', num: 5, full: 'Tuesday, January 5', open: ['9:00 am', '11:30 am', '3:00 pm', '5:30 pm', '7:00 pm']},
  {id: 'wed', short: 'Wed', num: 6, full: 'Wednesday, January 6', open: ['10:00 am', '7:00 pm']},
  {id: 'thu', short: 'Thu', num: 7, full: 'Thursday, January 7', open: ['9:00 am', '10:00 am', '1:30 pm', '4:30 pm']},
  {id: 'fri', short: 'Fri', num: 8, full: 'Friday, January 8', open: ['11:30 am', '5:30 pm']},
  {id: 'sat', short: 'Sat', num: 9, full: 'Saturday, January 9', open: []},
  {id: 'sun', short: 'Sun', num: 10, full: 'Sunday, January 10', open: ['9:00 am', '4:30 pm', '7:00 pm']},
];
const HOURS = ['9:00 am', '10:00 am', '11:30 am', '1:30 pm', '3:00 pm', '4:30 pm', '5:30 pm', '7:00 pm'];
function isOpenAt(dayId: string, hour: string) {
  return WEEK.some(item => item.id === dayId && item.open.includes(hour));
}
const HANDS = ['Whoever is free', 'Marisol, strong hands', 'Anders, very quiet', 'Priya, prenatal trained'];

const CARDS: {id: Plant; name: string; paper: string; ink: string; leaf: string; leaf2: string}[] = [
  {id: 'fern', name: 'Fern', paper: '#24463A', ink: '#F1F3E6', leaf: '#8FB596', leaf2: '#5E8F73'},
  {id: 'eucalyptus', name: 'Eucalyptus', paper: '#D5DED3', ink: '#1F3830', leaf: '#6E9484', leaf2: '#94B1A3'},
  {id: 'chamomile', name: 'Chamomile', paper: '#E3B75E', ink: '#33250B', leaf: '#5F7A3F', leaf2: '#7C9455'},
  {id: 'lavender', name: 'Lavender', paper: '#4B3F63', ink: '#F4EEF7', leaf: '#8E9F83', leaf2: '#B7A2D4'},
];
const AMOUNTS = [75, 118, 164, 250];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#24463A, #A8CDB0)',
  '--color-text-accent': 'light-dark(#24463A, #B5D7BC)',
  '--color-on-accent': 'light-dark(#F6F8F0, #0F211A)',
  '--color-accent-muted': 'light-dark(rgba(36, 70, 58, 0.09), rgba(168, 205, 176, 0.15))',
  '--color-neutral': 'light-dark(rgba(31, 56, 48, 0.08), rgba(228, 236, 226, 0.11))',
  '--color-background-body': 'light-dark(#F3F5EF, #101815)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A2520)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A2520)',
  '--color-text-primary': 'light-dark(#1B2B25, #E9EFE4)',
  '--color-text-secondary': 'light-dark(#52635B, #A3B3A8)',
  '--color-border': 'light-dark(rgba(31, 56, 48, 0.17), rgba(228, 236, 226, 0.17))',
  '--color-track': 'light-dark(rgba(31, 56, 48, 0.2), rgba(228, 236, 226, 0.24))',
  '--size-element-md': '40px',
  '--size-element-lg': '48px',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--text-body-size': '16px',
  '--sw-sky': 'light-dark(#DDE6DD, #14241F)',
  '--sw-mist': 'light-dark(#F1F4EC, #21372F)',
  '--sw-far': 'light-dark(#BCCDC0, #1C332B)',
  '--sw-mid': 'light-dark(#92AD9E, #18302A)',
  '--sw-near': 'light-dark(#4F7566, #10241E)',
  '--sw-leaf': 'light-dark(#2C5445, #2C5A48)',
  '--sw-leaf2': 'light-dark(#4C7D65, #1D4436)',
  '--sw-water': 'light-dark(#8FBDB6, #245450)',
  '--sw-water2': 'light-dark(#B9D9D2, #3B7670)',
  '--sw-rock': 'light-dark(#A9A79A, #3A4541)',
  '--sw-rock2': 'light-dark(#8A897D, #2B3532)',
  '--sw-rock3': 'light-dark(#C7C5B8, #4B5753)',
  '--sw-steam': 'light-dark(#FFFFFF, #C9DDD4)',
  '--sw-flame': 'light-dark(#F5C36A, #FFD27A)',
  '--sw-halo': 'light-dark(#FFE7A8, #7A6A35)',
  '--sw-table': 'light-dark(#DCE4DA, #17231E)',
  '--sw-pill': 'light-dark(#FFFFFF, #2B3D34)',
  '--sw-wood': 'light-dark(#B98A5E, #8A6340)',
  '--sw-wood2': 'light-dark(#A77A50, #7A5636)',
  '--sw-wood3': 'light-dark(#CBA077, #9C7450)',
} as CSSProperties;

const DISPLAY = 'Optima, Candara, "Marcellus", "Gill Sans", "Trebuchet MS", sans-serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const rise = stylex.keyframes({'0%': {transform: 'translateY(26px)', opacity: 0}, '40%': {opacity: 0.55}, '100%': {transform: 'translateY(-60px)', opacity: 0}});
const settle = stylex.keyframes({from: {transform: 'translateY(-18px)', opacity: 0}, to: {transform: 'translateY(0)', opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '27px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--sw-sky)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 48, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 25, letterSpacing: '0.01em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  cta: {paddingInline: 24},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- the pool ----
  hero: {position: 'relative', height: {default: 700, [PHONE]: 690}, overflow: 'hidden', backgroundColor: 'var(--sw-sky)'},
  heroArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  heroText: {position: 'relative', paddingBlockStart: {default: 56, [PHONE]: 18}},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 'clamp(52px, 5.6vw, 82px)', [PHONE]: 43}, lineHeight: 1.06, letterSpacing: '-0.022em', maxWidth: {default: 780, [PHONE]: 340}, textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 22, [PHONE]: 14}, marginBlockEnd: {default: 28, [PHONE]: 20}, fontSize: {default: 19, [PHONE]: 17}, lineHeight: 1.55, maxWidth: 440, textWrap: 'pretty'},
  steam: {animationName: {default: rise, [REDUCED]: 'none'}, animationDuration: '9s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out', opacity: 0.3},
  steamB: {animationDelay: '-3s'},
  steamC: {animationDelay: '-6s'},

  section: {paddingBlockStart: {default: 128, [PHONE]: 84}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 58, [PHONE]: 40}, lineHeight: 1.08, letterSpacing: '-0.018em', textWrap: 'balance'},
  h3: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: 25, lineHeight: '32px'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '29px', color: 'var(--color-text-secondary)', maxWidth: 540, textWrap: 'pretty'},
  body: {margin: 0, fontSize: 17, lineHeight: '27px', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- the tray ----
  set: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, marginBlockStart: {default: 44, [PHONE]: 28}, alignItems: 'start'},
  traySide: {position: {default: 'sticky', [STACK]: 'static'}, insetBlockStart: 28, order: {default: 2, [STACK]: 0}},
  trayArt: {display: 'block', width: '100%', height: 'auto', borderRadius: 10},
  put: {animationName: {default: settle, [REDUCED]: 'none'}, animationDuration: '420ms', animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)'},
  bill: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto auto', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 24, rowGap: 14, alignItems: 'center', marginBlockStart: 22},
  total: {fontFamily: DISPLAY, fontSize: 44, lineHeight: 1, fontVariantNumeric: 'tabular-nums'},
  billGo: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  choices: {display: 'grid', gap: 30},
  option: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 16,
    alignItems: 'start',
    width: '100%',
    paddingBlock: 15,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 3,
  },
  pebble: {width: 18, height: 14, marginBlockStart: 9, borderRadius: '50%', borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-text-secondary)'},
  pebbleOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  field: {display: 'grid', gap: 12},
  extra: {display: 'grid', gap: 12, paddingBlock: 12, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  extraTop: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 16, alignItems: 'center', minHeight: 44},

  // ---- a time ----
  timeBand: {marginBlockStart: {default: 128, [PHONE]: 84}, paddingBlock: {default: 88, [PHONE]: 56}, backgroundColor: 'var(--sw-table)'},
  week: {display: 'grid', gridTemplateColumns: {default: 'repeat(7, minmax(0, 1fr))', [PHONE]: 'repeat(7, 74px)'}, gap: 8, marginBlockStart: 32, overflowX: {default: 'visible', [PHONE]: 'auto'}, marginInline: {default: 0, [PHONE]: -20}, paddingInline: {default: 0, [PHONE]: 20}, paddingBlock: 4, scrollbarWidth: 'none'},
  day: {display: 'grid', justifyItems: 'center', alignContent: 'center', height: 108, padding: 0, borderWidth: 0, borderRadius: 54, font: 'inherit', color: 'inherit', cursor: 'pointer', backgroundColor: {default: 'transparent', ':hover': 'var(--color-accent-muted)'}, outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 2}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  dayOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  dayNum: {fontFamily: DISPLAY, fontSize: 36, lineHeight: '42px'},
  dayFull: {opacity: 0.55, cursor: 'default'},
  dayNote: {fontSize: 15, lineHeight: '20px'},
  times: {display: 'grid', gridTemplateColumns: {default: 'repeat(8, minmax(0, 1fr))', [STACK]: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 8, marginBlockStart: 24},
  time: {height: 52, padding: 0, borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', borderRadius: 26, font: 'inherit', color: 'inherit', cursor: 'pointer', backgroundColor: 'var(--sw-pill)', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 2}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  timeOff: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', cursor: 'default'},
  timeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  who: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 300px) minmax(0, 300px) auto', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 16, alignItems: 'end', marginBlockStart: 30},
  held: {display: 'grid', gap: 18, justifyItems: 'start', marginBlockStart: 26, maxWidth: 700},
  heldLine: {fontFamily: DISPLAY, fontSize: {default: 34, [PHONE]: 28}, lineHeight: 1.25, textWrap: 'balance'},

  // ---- gift card ----
  gift: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 30, alignItems: 'center', marginBlockStart: {default: 44, [PHONE]: 26}},
  card: {position: 'relative', aspectRatio: {default: '1.6', [PHONE]: '1.12'}, borderRadius: 18, overflow: 'hidden', boxShadow: '0 1px 2px rgba(0, 0, 0, 0.12), 0 24px 48px -18px rgba(12, 32, 24, 0.42)'},
  cardArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  cardText: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: {default: 34, [PHONE]: 22}},
  cardName: {fontFamily: DISPLAY, fontSize: 22, lineHeight: '26px'},
  cardAmount: {fontFamily: DISPLAY, fontSize: {default: 82, [PHONE]: 58}, lineHeight: 1, marginBlockStart: 'auto', letterSpacing: '-0.02em'},
  cardNote: {maxWidth: {default: '58%', [PHONE]: '72%'}, marginBlockStart: 10, fontSize: {default: 18, [PHONE]: 16}, lineHeight: 1.45, overflowWrap: 'anywhere'},
  picks: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8},
  swatch: {height: 76, padding: 0, borderWidth: 0, borderRadius: 10, overflow: 'hidden', cursor: 'pointer', position: 'relative', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 3},
  swatchOn: {outlineWidth: 2},
  amounts: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8},
  amount: {height: 48, borderRadius: 24},
  pair: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12},

  // ---- practical ----
  end: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 32, marginBlockStart: {default: 128, [PHONE]: 84}, paddingBlock: {default: 64, [PHONE]: 48}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
});

// ============= PLANTS =============

interface PlantProps {
  x: number;
  y: number;
  /** Degrees from straight up. */
  turn?: number;
  size?: number;
  fill: string;
  fill2?: string;
}
const n1 = (value: number) => Math.round(value * 10) / 10;

/** A frond: leaflets shrink towards the tip, and the stem bends. 200 tall. */
function fernPath(bend: number) {
  let leaves = '';
  for (let i = 1; i < 23; i += 1) {
    const at = i / 23;
    const x = bend * at * at;
    const y = -200 * at;
    const reach = 50 * Math.sin(Math.PI * Math.min(1, at * 0.84 + 0.18)) + 3;
    const lift = reach * 0.5 + 3;
    for (const side of [1, -1])
      leaves += \`M\${n1(x)} \${n1(y)}q\${n1(side * reach * 0.38)} \${n1(-lift * 0.75 - 4)} \${n1(side * reach)} \${n1(-lift)}q\${n1(-side * reach * 0.5)} \${n1(lift * 0.95)} \${n1(-side * reach)} \${n1(lift + 2.5)}Z\`;
  }
  return leaves;
}
const FERN = [fernPath(0), fernPath(46), fernPath(-46)];
const FERN_STEM = ['M0 0Q0-100 0-204', 'M0 0Q0-100 46-204', 'M0 0Q0-100-46-204'];

function Fern({x, y, turn = 0, size = 1, fill, bend = 0}: PlantProps & {bend?: 0 | 1 | 2}) {
  return (
    <g transform={\`translate(\${x} \${y}) rotate(\${turn}) scale(\${size})\`}>
      <path d={FERN[bend]} fill={fill} />
      <path d={FERN_STEM[bend]} stroke={fill} strokeWidth="2.500" fill="none" />
    </g>
  );
}
const GUM = [0, 1, 2, 3, 4, 5, 6];
function Eucalyptus({x, y, turn = 0, size = 1, fill, fill2 = fill}: PlantProps) {
  return (
    <g transform={\`translate(\${x} \${y}) rotate(\${turn}) scale(\${size})\`}>
      <path d="M0 0C6-70-6-130 4-204" stroke={fill} strokeWidth="3" fill="none" />
      {GUM.map(i => (
        <g key={i} transform={\`translate(\${i % 2 === 0 ? 2 : -1} \${-24 - i * 27})\`}>
          <ellipse cx={20 - i} cy="-6" rx={18 - i * 1.500} ry={14 - i * 1.200} transform="rotate(-24 18 -6)" fill={fill} />
          <ellipse cx={-20 + i} cy="-14" rx={18 - i * 1.500} ry={14 - i * 1.200} transform="rotate(24 -18 -14)" fill={fill2} />
        </g>
      ))}
      <ellipse cx="5" cy="-212" rx="7" ry="11" fill={fill2} />
    </g>
  );
}
function Lavender({x, y, turn = 0, size = 1, fill, fill2 = fill}: PlantProps) {
  return (
    <g transform={\`translate(\${x} \${y}) rotate(\${turn}) scale(\${size})\`}>
      <path d="M0 0C3-60-3-110 0-206" stroke={fill} strokeWidth="3" fill="none" />
      <path d="M0-30c14-8 22-22 24-40-14 6-22 20-24 40ZM0-48c-12-6-20-20-22-36 12 4 20 18 22 36Z" fill={fill} />
      {GUM.map(i => (
        <g key={i} transform={\`translate(0 \${-104 - i * 16})\`} fill={fill2}>
          <ellipse cx="8" cy="-3" rx={9 - i * 0.700} ry="6" transform="rotate(-38 8 -3)" />
          <ellipse cx="-8" cy="-3" rx={9 - i * 0.700} ry="6" transform="rotate(38 -8 -3)" />
          <ellipse cx="0" cy="-6" rx="5" ry="8" />
        </g>
      ))}
    </g>
  );
}
const PETALS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
function Chamomile({x, y, turn = 0, size = 1, fill, fill2 = '#F0B93A'}: PlantProps) {
  return (
    <g transform={\`translate(\${x} \${y}) rotate(\${turn}) scale(\${size})\`}>
      <path d="M0 0C6-60-6-110 0-176M2-70c16-14 22-24 24-46M-1-54c-14-10-22-22-26-40" stroke={fill} strokeWidth="3" fill="none" strokeLinecap="round" />
      {[
        [0, -186, 1],
        [26, -122, 0.62],
        [-28, -98, 0.52],
      ].map(at => (
        <g key={at[0]} transform={\`translate(\${at[0]} \${at[1]}) scale(\${at[2]})\`}>
          {PETALS.map(angle => (
            <ellipse key={angle} cy="-23" rx="6.500" ry="15" transform={\`rotate(\${angle})\`} fill="#FFFDF4" />
          ))}
          <circle r="11" fill={fill2} />
        </g>
      ))}
    </g>
  );
}
function Sprig({plant, ...rest}: PlantProps & {plant: Plant}) {
  if (plant === 'eucalyptus') return <Eucalyptus {...rest} />;
  if (plant === 'lavender') return <Lavender {...rest} />;
  if (plant === 'chamomile') return <Chamomile {...rest} fill2="#F0B93A" />;
  return <Fern {...rest} />;
}

// ============= THE POOL =============

const TRUNKS = [
  [700, 20, 1], [774, 12, 0], [868, 26, 1], [950, 14, 0], [1040, 22, 1], [1128, 12, 0], [1204, 30, 1], [1310, 16, 0], [1382, 24, 1], [612, 10, 0], [500, 14, 0], [380, 10, 0], [240, 16, 0], [90, 12, 0],
];

function Pool({isPhone}: {isPhone: boolean}) {
  return (
    <svg viewBox={isPhone ? '730 90 380 640' : '0 0 1440 720'} preserveAspectRatio="xMidYMax slice" aria-hidden {...stylex.props(s.heroArt)}>
      <defs>
        <linearGradient id="sw-air" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sw-sky)" />
          <stop offset="0.700" stopColor="var(--sw-mist)" />
        </linearGradient>
        <linearGradient id="sw-pool" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sw-water2)" />
          <stop offset="1" stopColor="var(--sw-water)" />
        </linearGradient>
        <radialGradient id="sw-light">
          <stop offset="0.100" stopColor="var(--sw-halo)" />
          <stop offset="1" stopColor="var(--sw-halo)" stopOpacity="0" />
        </radialGradient>
        <filter id="sw-soft" x="-60%" y="-20%" width="220%" height="140%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <linearGradient id="sw-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sw-mist)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--sw-mist)" />
        </linearGradient>
      </defs>
      <rect width="1440" height="720" fill="url(#sw-air)" />

      {/* woods, further away as they get paler */}
      {TRUNKS.map(trunk => (
        <path key={trunk[0]} d={\`M\${trunk[0]} 0h\${trunk[1]}l\${trunk[1] * 0.200} 470h\${-trunk[1] * 1.400}Z\`} fill={trunk[2] === 1 ? 'var(--sw-mid)' : 'var(--sw-far)'} opacity={trunk[0] < 660 ? 0.35 : 0.8} />
      ))}
      <path d="M868 210c30-20 60-24 92-14M1204 150c-34-24-60-26-94-16M1230 260c26-20 50-24 84-18M1040 300c-22-16-40-18-62-14" stroke="var(--sw-mid)" strokeWidth="5" fill="none" opacity="0.8" />
      <path d="M0 470c180-60 320-40 470-10s330 40 520-10 320-50 450-10v280H0Z" fill="var(--sw-far)" opacity="0.7" />
      <rect y="250" width="1440" height="230" fill="url(#sw-fade)" />
      <path d="M0 540c220-50 420-34 600-14 260 20 520-50 840-30v230H0Z" fill="var(--sw-near)" opacity="0.55" />
      {[620, 676, 742, 1180, 1244, 1302, 1364].map((x, i) => (
        <Fern key={x} x={x} y={548 - (i % 3) * 6} turn={(i % 3) * 14 - 14} size={0.52 + (i % 2) * 0.140} bend={((i % 2) + 1) as 1 | 2} fill="var(--sw-near)" />
      ))}

      {/* the pool */}
      <ellipse cx="930" cy="612" rx="430" ry="88" fill="var(--sw-rock2)" />
      {[[528, 600, 60, 34], [600, 566, 58, 30], [688, 544, 64, 28], [790, 532, 60, 26], [1068, 532, 66, 28], [1172, 546, 62, 30], [1262, 570, 58, 32], [1330, 606, 54, 36]].map((rock, i) => (
        <g key={rock[0]}>
          <ellipse cx={rock[0]} cy={rock[1]} rx={rock[2]} ry={rock[3]} fill={i % 2 === 0 ? 'var(--sw-rock)' : 'var(--sw-rock2)'} />
          <ellipse cx={rock[0] - 8} cy={rock[1] - 11} rx={rock[2] * 0.660} ry={rock[3] * 0.420} fill="var(--sw-rock3)" opacity="0.7" />
        </g>
      ))}
      <ellipse cx="930" cy="616" rx="376" ry="66" fill="url(#sw-pool)" />
      <g fill="none" stroke="var(--sw-steam)" strokeWidth="2.500" opacity="0.6" strokeLinecap="round">
        <path d="M800 600c40 14 200 14 244 0M760 616c70 22 260 24 330 0M1130 590h70M640 606h60M690 634h110M1090 642h96" />
      </g>

      {/* somebody with nowhere to be */}
      <ellipse cx="922" cy="600" rx="104" ry="13" fill="var(--sw-near)" opacity="0.35" />
      <path d="M832 601c2-30 22-44 48-49 18-3 23-12 23-30h38c0 18 5 27 23 30 26 5 46 19 48 49-46 13-134 13-180 0Z" fill="#B97A55" />
      <path d="M903 520h38c0 9 1 16 4 21-14 7-32 7-46 0 3-5 4-12 4-21Z" fill="#A66946" />
      <path d="M922 556v32" stroke="#A66946" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="922" cy="486" rx="32" ry="38" fill="#B97A55" />
      <circle cx="889" cy="492" r="7" fill="#A66946" />
      <circle cx="955" cy="492" r="7" fill="#A66946" />
      <path d="M887 492c-6-36 8-58 35-58s41 22 35 58c-10 18-60 18-70 0Z" fill="#2A1A15" />
      <circle cx="922" cy="426" r="20" fill="#2A1A15" />
      <path d="M906 418c10-8 22-8 32 0M904 428c12 6 24 6 36 0" stroke="#4A3026" strokeWidth="2.500" fill="none" />

      {/* front rocks, two candles, a folded towel */}
      {[[560, 660, 74, 40], [676, 690, 84, 42], [820, 704, 80, 38], [964, 708, 84, 36], [1108, 700, 80, 40], [1234, 680, 78, 42], [1330, 648, 60, 38]].map((rock, i) => (
        <g key={rock[0]}>
          <ellipse cx={rock[0]} cy={rock[1]} rx={rock[2]} ry={rock[3]} fill={i % 2 === 0 ? 'var(--sw-rock2)' : 'var(--sw-rock)'} />
          <ellipse cx={rock[0] - 10} cy={rock[1] - 15} rx={rock[2] * 0.700} ry={rock[3] * 0.400} fill="var(--sw-rock3)" opacity="0.75" />
        </g>
      ))}
      <circle cx="1120" cy="624" r="120" fill="url(#sw-light)" />
      <circle cx="800" cy="634" r="110" fill="url(#sw-light)" />
      <path d="M1106 638h28v36h-28ZM788 648h24v30h-24Z" fill="#F4EDDC" />
      <path d="M1120 638c-9-8-5-16 0-24 5 8 9 16 0 24ZM800 648c-8-7-4-14 0-21 4 7 8 14 0 21Z" fill="var(--sw-flame)" />
      {!isPhone && (
        <g>
          <path d="M612 642h92c6 0 9 4 9 9s-3 9-9 9h-92ZM612 660h92c6 0 9 4 9 9s-3 9-9 9h-92Z" fill="#F4EDDC" />
          <path d="M612 660h92M684 642v36" stroke="#D3C6AC" strokeWidth="2" />
        </g>
      )}

      <g fill="none" stroke="var(--sw-steam)" strokeWidth="26" strokeLinecap="round" filter="url(#sw-soft)">
        <path d="M740 590c-26-40 24-60 0-104s20-60 2-92" {...stylex.props(s.steam)} />
        <path d="M1052 586c26-40-22-64 4-106s-20-58 0-90" {...stylex.props(s.steam, s.steamB)} />
        <path d="M842 560c-20-30 18-46 0-80s14-44 2-70" {...stylex.props(s.steam, s.steamC)} />
      </g>

      {/* close enough to touch */}
      <Fern x={30} y={752} turn={14} size={1.3} bend={1} fill="var(--sw-leaf)" />
      <Fern x={-6} y={736} turn={44} size={1.35} bend={1} fill="var(--sw-leaf2)" />
      <Fern x={150} y={760} turn={-4} size={1.15} bend={1} fill="var(--sw-leaf2)" />
      <Fern x={240} y={764} turn={26} size={1} bend={1} fill="var(--sw-leaf)" />
      <Fern x={1452} y={742} turn={-20} size={1.7} bend={2} fill="var(--sw-leaf)" />
      <Fern x={1470} y={700} turn={-46} size={1.5} bend={2} fill="var(--sw-leaf2)" />
      <Fern x={1330} y={768} turn={-2} size={1} bend={2} fill="var(--sw-leaf2)" />
      {isPhone && <Fern x={1122} y={740} turn={-22} size={0.8} bend={2} fill="var(--sw-leaf)" />}
      {isPhone && <Fern x={722} y={744} turn={24} size={0.82} bend={1} fill="var(--sw-leaf)" />}
    </svg>
  );
}

// ============= THE TRAY =============

const TOOLS: Record<Tool, ReactNode> = {
  oil: (
    <g>
      <rect x="-34" y="-58" width="68" height="116" rx="16" fill="#8A4B1F" />
      <rect x="-26" y="-50" width="14" height="100" rx="7" fill="#B8703A" />
      <rect x="-34" y="-18" width="68" height="46" fill="#F1E9D6" />
      <path d="M-20-2h40M-14 10h28" stroke="#6B5B43" strokeWidth="3" />
      <rect x="-15" y="-84" width="30" height="28" rx="5" fill="#2A2521" />
    </g>
  ),
  balm: (
    <g>
      <circle r="58" fill="#5F7F73" />
      <circle r="50" fill="#F0E4C4" />
      <path d="M-30-8C-14-26 18-26 30-6 12-14-8-12-30-8ZM-22 16c14 10 34 10 46-4-14 2-30 4-46 4Z" fill="#DCCB9F" />
    </g>
  ),
  clay: (
    <g>
      <circle r="66" fill="#E8E2D4" />
      <circle r="54" fill="#A77C62" />
      <path d="M-36-10c16-22 50-24 66-4-22-8-44-6-66 4ZM-30 18c18 14 46 12 58-6-18 6-38 8-58 6Z" fill="#8F6650" />
      <path d="M20-6 96-78l9 9L32 8Z" fill="#C9A071" />
      <path d="M8 6c4-14 12-18 22-16l8 8c2 10-4 18-18 22Z" fill="#F3EAD9" />
    </g>
  ),
  salt: (
    <g>
      <circle r="62" fill="#4D3B2E" />
      <circle r="52" fill="#F3EFE6" />
      <path d="M-30-12h7v7h-7ZM-8-28h6v6h-6ZM14-14h8v8h-8ZM-18 10h8v8h-8ZM4 6h6v6h-6ZM24 14h7v7h-7ZM-4 28h7v7h-7ZM-36 4h5v5h-5ZM32-6h5v5h-5Z" fill="#D9CFC0" />
      <path d="M36-40c26-14 46-20 70-22l2 14c-22 6-40 14-60 28Z" fill="#B78B5E" />
    </g>
  ),
  comb: (
    <g>
      <path d="M-70-24c30-22 110-22 140 0v16H-70Z" fill="#9A6B40" />
      <path d="M-66-10h10v52h-10ZM-48-10h10v58h-10ZM-30-10h10v62h-10ZM-12-10H-2v64h-10ZM6-10h10v64H6ZM24-10h10v62H24ZM42-10h10v58H42ZM58-10h9v52h-9Z" fill="#9A6B40" />
    </g>
  ),
};

interface TrayProps {
  treatment: Treatment;
  mins: string;
  scent: Plant | null;
  hasStones: boolean;
  hasFeet: boolean;
}
/** Looking down at a wooden tray, 760 by 560. Things land on it as you choose. */
function Tray({treatment, mins, scent, hasStones, hasFeet}: TrayProps) {
  const sand = mins === '60' ? 0 : mins === '90' ? 1 : 2;
  return (
    <svg viewBox="0 0 760 560" role="img" aria-label={\`A tray set for \${treatment.name.toLowerCase()}, \${mins} minutes\`} {...stylex.props(s.trayArt)}>
      <rect width="760" height="560" fill="var(--sw-table)" />
      <g opacity="0.55">
        <Fern x={-10} y={600} turn={36} size={1.25} bend={1} fill="var(--sw-far)" />
        <Fern x={770} y={-30} turn={214} size={1.3} bend={1} fill="var(--sw-far)" />
      </g>
      <rect x="54" y="62" width="660" height="458" rx="44" fill="#000" opacity="0.16" />
      <rect x="50" y="46" width="660" height="458" rx="44" fill="var(--sw-wood2)" />
      <rect x="68" y="64" width="624" height="422" rx="30" fill="var(--sw-wood)" />
      <g stroke="var(--sw-wood2)" strokeWidth="2.500" fill="none" opacity="0.7">
        <path d="M70 118c180 14 420-14 622 2M70 176c140-10 210 16 330 6s200-18 292-6M70 250c220 18 400-8 622 4M70 318c120 10 240-12 360-4s180 12 262 2M70 392c200-14 420 16 622 0M80 446c200 10 380-8 600 4" />
        <path d="M480 268c40-16 90-14 116 2-30 16-84 16-116-2ZM470 268c50-28 116-26 140 2-38 28-104 26-140-2Z" />
      </g>
      <path d="M96 76h568" stroke="var(--sw-wood3)" strokeWidth="5" strokeLinecap="round" opacity="0.6" />

      {/* one folded towel, always */}
      <g>
        <rect x="104" y="104" width="200" height="160" rx="16" fill="#000" opacity="0.14" />
        <rect x="100" y="96" width="200" height="160" rx="16" fill="#F5F1E6" />
        <path d="M100 176h200M100 184h200" stroke="#DAD2BE" strokeWidth="3" />
        <path d="M122 96v160M132 96v160" stroke="#C9BFA6" strokeWidth="2.500" strokeDasharray="7 5" />
      </g>

      {/* sand timer for the length */}
      <g transform="translate(616 158)">
        <rect x="-44" y="-62" width="88" height="124" rx="10" fill="#000" opacity="0.13" />
        <path d="M-40-64h80v13h-80ZM-40 51h80v13h-80Z" fill="#6E4A2C" />
        <path d="M-28-51h56c0 30-18 38-18 51s18 21 18 51h-56c0-30 18-38 18-51S-28-21-28-51Z" fill="#EAF1EC" opacity="0.92" />
        <path d={['M-10-12h20c-4 6-7 8-7 12h-6c0-4-3-6-7-12ZM-26 48c2-18 14-26 26-26s24 8 26 26Z', 'M-19-26h38C15-14 4-8 3 0h-6c-1-8-12-14-16-26ZM-25 48c4-12 14-18 25-18s21 6 25 18Z', 'M-26-42h52C22-18 4-10 3 0h-6C-4-10-22-18-26-42ZM-22 48c4-8 12-11 22-11s18 3 22 11Z'][sand]} fill="#C48A63" />
      </g>

      <g key={treatment.tool} {...stylex.props(s.put)}>
        <g transform="translate(424 172)">
          <ellipse cx="6" cy="12" rx="64" ry="60" fill="#000" opacity="0.13" />
          {TOOLS[treatment.tool]}
        </g>
      </g>
      {scent && (
        <g key={scent} {...stylex.props(s.put)}>
          <Sprig plant={scent} x={138} y={462} turn={52} size={0.94} fill={scent === 'chamomile' ? '#4F6B34' : '#35604E'} fill2={scent === 'lavender' ? '#7C62A6' : '#5F8C78'} />
          <Sprig plant={scent} x={120} y={438} turn={68} size={0.74} fill={scent === 'chamomile' ? '#5F7A3F' : '#4B7562'} fill2={scent === 'lavender' ? '#9A83C0' : '#7FA594'} />
        </g>
      )}
      {hasStones && (
        <g {...stylex.props(s.put)}>
          {[[424, 356, 44, 30, 0], [500, 328, 34, 24, 20], [490, 392, 38, 27, -14], [420, 420, 30, 21, 8], [438, 306, 24, 18, 0]].map(stone => (
            <g key={stone[0]} transform={\`translate(\${stone[0]} \${stone[1]}) rotate(\${stone[4]})\`}>
              <ellipse cx="3" cy="8" rx={stone[2]} ry={stone[3]} fill="#000" opacity="0.2" />
              <ellipse rx={stone[2]} ry={stone[3]} fill="#3D4342" />
              <ellipse cx={-stone[2] * 0.240} cy={-stone[3] * 0.340} rx={stone[2] * 0.520} ry={stone[3] * 0.320} fill="#69716F" />
            </g>
          ))}
        </g>
      )}
      {hasFeet && (
        <g {...stylex.props(s.put)}>
          <ellipse cx="622" cy="412" rx="66" ry="64" fill="#000" opacity="0.15" />
          <circle cx="618" cy="402" r="64" fill="#A8582F" />
          <circle cx="618" cy="402" r="55" fill="#9CC7C0" />
          <path d="M588 386c18-12 40-12 58 2M584 414c20 12 46 12 66-2" stroke="#D6EBE6" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M600 398c8-10 20-10 24 0-8 8-18 8-24 0ZM632 424c4-10 16-10 20-2-6 8-14 8-20 2ZM628 376c8-6 16-4 18 4-8 6-16 4-18-4Z" fill="#E7A79B" />
        </g>
      )}
    </svg>
  );
}

// ============= GIFT CARD =============

function CardArt({id, isSmall = false}: {id: Plant; isSmall?: boolean}) {
  const card = CARDS.find(item => item.id === id) ?? CARDS[0];
  if (isSmall) {
    return (
      <svg viewBox="0 0 100 76" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.cardArt)}>
        <rect width="100" height="76" fill={card.paper} />
        <Sprig plant={id} x={42} y={82} turn={8} size={0.36} fill={card.leaf} fill2={card.leaf2} />
        <Sprig plant={id} x={66} y={86} turn={26} size={0.28} fill={card.leaf} fill2={card.leaf2} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 640 400" preserveAspectRatio="xMaxYMid slice" aria-hidden {...stylex.props(s.cardArt)}>
      <rect width="640" height="400" fill={card.paper} />
      <Sprig plant={id} x={600} y={440} turn={-34} size={1.25} fill={card.leaf} fill2={card.leaf2} />
      <Sprig plant={id} x={560} y={450} turn={-4} size={1.9} fill={card.leaf} fill2={card.leaf2} />
      <Sprig plant={id} x={476} y={440} turn={-22} size={1.05} fill={card.leaf2} fill2={card.leaf} />
      <Sprig plant={id} x={640} y={430} turn={8} size={1.5} fill={card.leaf2} fill2={card.leaf} />
    </svg>
  );
}

function GiftCard() {
  const [plant, setPlant] = useState<Plant>('fern');
  const [amount, setAmount] = useState(118);
  const [to, setTo] = useState('Hannah');
  const [from, setFrom] = useState('');
  const [note, setNote] = useState('Turn your phone off. I have the kids until four.');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  const card = CARDS.find(item => item.id === plant) ?? CARDS[0];
  const covers = TREATMENTS.filter(item => item.price['60'] <= amount).length;

  const send = () => {
    if (to.trim() === '') setError('Who is it for?');
    else setSent(true);
  };
  return (
    <div {...stylex.props(s.gift)}>
      <div style={{color: card.ink, backgroundColor: card.paper}} {...stylex.props(s.card)}>
        <CardArt id={plant} />
        <div style={{backgroundImage: \`linear-gradient(100deg, \${card.paper} 42%, transparent 76%)\`}} {...stylex.props(s.cardText)}>
          <div {...stylex.props(s.cardName)}>Slow Water</div>
          <div {...stylex.props(s.cardAmount)}>\${amount}</div>
          <div {...stylex.props(s.cardNote)}>
            {to.trim() ? \`\${to.trim()}, \` : ''}
            {note.trim() ? note.trim().charAt(0).toLowerCase() + note.trim().slice(1) : 'take your time.'}
            {from.trim() ? \` \${from.trim()}\` : ''}
          </div>
        </div>
      </div>
      {isSent ? (
        <div role="status" {...stylex.props(s.held)} style={{marginBlockStart: 0}}>
          <div {...stylex.props(s.heldLine)}>{to.trim()}’s card is wrapped</div>
          <p {...stylex.props(s.body)}>\${amount}, code FERN-2290. We will email it to you now, and there is a paper one at the desk if you would rather hand it over. It never expires.</p>
          <Button size="lg" variant="secondary" label="Make another" xstyle={s.cta} onClick={() => setSent(false)} />
        </div>
      ) : (
        <div {...stylex.props(s.field)} style={{gap: 20}}>
          <div role="group" aria-label="Plant" {...stylex.props(s.picks)}>
            {CARDS.map(item => {
              const isOn = item.id === plant;
              return (
                <button key={item.id} type="button" aria-pressed={isOn} aria-label={item.name} onClick={() => setPlant(item.id)} {...stylex.props(s.swatch, isOn && s.swatchOn)}>
                  <CardArt id={item.id} isSmall />
                </button>
              );
            })}
          </div>
          <div>
            <div role="group" aria-label="Amount" {...stylex.props(s.amounts)}>
              {AMOUNTS.map(value => {
                const isOn = value === amount;
                return (
                  <button key={value} type="button" aria-pressed={isOn} onClick={() => setAmount(value)} {...stylex.props(s.time, s.amount, isOn && s.timeOn)}>
                    \${value}
                  </button>
                );
              })}
            </div>
            <div {...stylex.props(s.quiet)} style={{marginBlockStart: 8}}>
              {covers === 0 ? 'A good start towards any hour here.' : covers === 6 ? 'Covers any hour on the list.' : \`Covers an hour of \${covers} of the 6 treatments.\`}
            </div>
          </div>
          <div {...stylex.props(s.pair)}>
            <TextInput
              size="lg"
              label="For"
              width="100%"
              value={to}
              onChange={value => {
                setTo(value.slice(0, 18));
                setError('');
              }}
              status={error ? {type: 'error', message: error} : undefined}
            />
            <TextInput size="lg" label="From" width="100%" value={from} onChange={value => setFrom(value.slice(0, 18))} />
          </div>
          <TextArea label="Note" rows={2} width="100%" maxLength={90} value={note} onChange={value => setNote(value)} />
          <div>
            <Button size="lg" variant="primary" label={\`Buy this card, $\${amount}\`} xstyle={[s.cta, s.wide]} onClick={send} />
          </div>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function SmbSpaMassageStudio() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [treatmentId, setTreatmentId] = useState('slow');
  const [mins, setMins] = useState('90');
  const [pressure, setPressure] = useState(3);
  const [extras, setExtras] = useState<Record<Extra['id'], boolean>>({scent: true, stones: true, feet: false});
  const [scent, setScent] = useState<Plant>('eucalyptus');
  const [dayId, setDayId] = useState('tue');
  const [time, setTime] = useState<string | null>(null);
  const [hand, setHand] = useState(HANDS[0]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isHeld, setHeld] = useState(false);
  const trayRef = useRef<HTMLElement>(null);
  const timeRef = useRef<HTMLElement>(null);
  const giftRef = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLElement>(null);

  const treatment = TREATMENTS.find(item => item.id === treatmentId) ?? TREATMENTS[0];
  const day = WEEK.find(item => item.id === dayId) ?? WEEK[0];
  const picked = EXTRAS.filter(item => extras[item.id]);
  const total = treatment.price[mins] + picked.reduce((sum, item) => sum + item.price, 0);
  const scentName = SCENTS.find(item => item.id === scent)?.name.toLowerCase() ?? '';
  const parts = [
    \`\${mins} minutes\`,
    treatment.hasPressure ? PRESSURE[pressure].toLowerCase() : '',
    extras.scent ? scentName : '',
    extras.stones ? 'hot stones' : '',
    extras.feet ? 'foot soak' : '',
  ].filter(Boolean);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const hold = () => {
    if (name.trim() === '') setError('Tell us who to expect');
    else setHeld(true);
  };
  const links = [
    {label: 'Treatments', onClick: () => go(trayRef)},
    {label: 'Gift cards', onClick: () => go(giftRef)},
    {label: 'Getting here', onClick: () => go(endRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>Slow Water</div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" size={isPhone ? 'lg' : 'md'} label="Book" xstyle={s.cta} onClick={() => go(timeRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                <Pool isPhone={isPhone} />
                <div {...stylex.props(s.wrap, s.heroText)}>
                  <h1 {...stylex.props(s.h1)}>An hour when nobody needs anything from you</h1>
                  <p {...stylex.props(s.lede)}>Massage, facials and hot cedar tubs in the woods, twenty minutes from Asheville.</p>
                  <Button size="lg" variant="primary" label="Set your tray" xstyle={s.cta} onClick={() => go(trayRef)} />
                </div>
              </section>

              <section ref={trayRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Set your tray</h2>
                <p {...stylex.props(s.sub)}>This is what your therapist will carry in. Change anything, and it changes here first.</p>
                <div {...stylex.props(s.set)}>
                  <div {...stylex.props(s.traySide)}>
                    <Tray treatment={treatment} mins={mins} scent={extras.scent ? scent : null} hasStones={extras.stones} hasFeet={extras.feet} />
                    <div aria-live="polite" {...stylex.props(s.bill)}>
                      <div>
                        <h3 {...stylex.props(s.h3)}>{treatment.name}</h3>
                        <div {...stylex.props(s.quiet)}>{parts.join(', ')}</div>
                      </div>
                      <div {...stylex.props(s.total)}>\${total}</div>
                      <div {...stylex.props(s.billGo)}>
                        <Button size="lg" variant="primary" label="Find a time" xstyle={[s.cta, s.wide]} onClick={() => go(timeRef)} />
                      </div>
                    </div>
                  </div>

                  <div {...stylex.props(s.choices)}>
                    <div role="group" aria-label="Treatment">
                      {TREATMENTS.map(item => {
                        const isOn = item.id === treatmentId;
                        return (
                          <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setTreatmentId(item.id)} {...stylex.props(s.option)}>
                            <span {...stylex.props(s.pebble, isOn && s.pebbleOn)} />
                            <span>
                              <span {...stylex.props(s.h3)}>{item.name}</span>
                              <br />
                              <span {...stylex.props(s.quiet)}>{item.text}</span>
                            </span>
                            <span style={{paddingBlockStart: 4}}>\${item.price[mins]}</span>
                          </button>
                        );
                      })}
                    </div>
                    <SegmentedControl size="lg" layout="fill" label="Length" value={mins} onChange={setMins}>
                      {LENGTHS.map(item => (
                        <SegmentedControlItem key={item} value={item} label={\`\${item} min\`} />
                      ))}
                    </SegmentedControl>
                    {treatment.hasPressure && (
                      <div {...stylex.props(s.field)}>
                        <div>Pressure: {PRESSURE[pressure].toLowerCase()}</div>
                        <Slider label="Pressure" isLabelHidden valueDisplay="none" min={1} max={5} step={1} value={pressure} onChange={(value: number) => setPressure(value)} formatValue={value => PRESSURE[value]} />
                      </div>
                    )}
                    <div>
                      {EXTRAS.map(item => (
                        <div key={item.id} {...stylex.props(s.extra)}>
                          <div {...stylex.props(s.extraTop)}>
                            <Switch label={item.name} description={item.text} value={extras[item.id]} onChange={checked => setExtras(before => ({...before, [item.id]: checked}))} />
                            <span>+\${item.price}</span>
                          </div>
                          {item.id === 'scent' && extras.scent && (
                            <SegmentedControl size="lg" layout="fill" label="Scent" value={scent} onChange={value => setScent(value as Plant)}>
                              {SCENTS.map(option => (
                                <SegmentedControlItem key={option.id} value={option.id} label={option.name} />
                              ))}
                            </SegmentedControl>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section ref={timeRef} {...stylex.props(s.timeBand)}>
                <div {...stylex.props(s.wrap)}>
                  {isHeld && time ? (
                    <div role="status">
                      <h2 {...stylex.props(s.h2)}>We will have it warm</h2>
                      <div {...stylex.props(s.held)}>
                        <div {...stylex.props(s.heldLine)}>
                          {name.trim()}, {day.full} at {time}
                        </div>
                        <p {...stylex.props(s.body)}>
                          {treatment.name}, {parts.join(', ')}. \${total}, paid when you leave. Come fifteen minutes early, there is tea and somewhere to put your shoes.
                        </p>
                        <Button size="lg" variant="secondary" label="Pick a different time" xstyle={s.cta} onClick={() => setHeld(false)} />
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2 {...stylex.props(s.h2)}>Find a time</h2>
                      <div data-scroll role="group" aria-label="Day" {...stylex.props(s.week)}>
                        {WEEK.map(item => {
                          const isOn = item.id === dayId;
                          const isFull = item.open.length === 0;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={isOn}
                              disabled={isFull}
                              onClick={() => {
                                setDayId(item.id);
                                setTime(null);
                              }}
                              {...stylex.props(s.day, isOn && s.dayOn, isFull && s.dayFull)}
                            >
                              <span {...stylex.props(s.dayNote)}>{item.short}</span>
                              <span {...stylex.props(s.dayNum)}>{item.num}</span>
                              <span {...stylex.props(s.dayNote)}>{isFull ? 'Full' : \`\${item.open.length} left\`}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div role="group" aria-label="Time" {...stylex.props(s.times)}>
                        {HOURS.map(hour => {
                          const isOpen = isOpenAt(dayId, hour);
                          const isOn = hour === time;
                          return (
                            <button key={hour} type="button" aria-pressed={isOn} disabled={!isOpen} onClick={() => setTime(hour)} {...stylex.props(s.time, !isOpen && s.timeOff, isOn && s.timeOn)}>
                              {hour}
                            </button>
                          );
                        })}
                      </div>
                      <div {...stylex.props(s.who)}>
                        <Selector size="lg" label="Therapist" width="100%" value={hand} onChange={setHand} options={HANDS} />
                        <TextInput
                          size="lg"
                          label="Your name"
                          width="100%"
                          value={name}
                          onChange={value => {
                            setName(value);
                            setError('');
                          }}
                          onEnter={time ? hold : undefined}
                          status={error ? {type: 'error', message: error} : undefined}
                        />
                        <div>
                          <Button size="lg" variant="primary" isDisabled={time === null} label={time ? \`Hold \${day.short} at \${time}\` : 'Pick a time first'} xstyle={[s.cta, s.wide]} onClick={hold} />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </section>

              <section ref={giftRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Give someone the afternoon</h2>
                <p {...stylex.props(s.sub)}>Pick a plant, an amount, and what you want to say. It never expires.</p>
                <GiftCard />
              </section>
            </main>

            <footer ref={endRef}>
              <div {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.end)}>
                  <div>
                    <h3 {...stylex.props(s.h3)}>Getting here</h3>
                    <p {...stylex.props(s.body)}>88 Laurel Fork Road, Fairview, North Carolina. The last half mile is gravel. Park by the woodpile and follow the lanterns.</p>
                  </div>
                  <div>
                    <h3 {...stylex.props(s.h3)}>When you arrive</h3>
                    <p {...stylex.props(s.body)}>Robes and sandals are yours to borrow. Phones sleep in a cedar box at the desk. Tell us if you are pregnant, sore, or having a hard week.</p>
                  </div>
                  <div>
                    <h3 {...stylex.props(s.h3)}>Hours</h3>
                    <p {...stylex.props(s.body)}>
                      Every day, 9 am to 8:30 pm
                      <br />
                      (828) 555-0162
                      <br />
                      Move or cancel free until the day before
                    </p>
                  </div>
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};