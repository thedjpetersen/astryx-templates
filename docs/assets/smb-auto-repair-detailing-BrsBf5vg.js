var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Auto Repair, Detailing & Bike Shop — the site for Second Gear, two bays and
 * a bike stand in Sacramento.
 *
 * Frame: LayoutHeader (mark, links, drop off) | LayoutContent, one scrolling
 * page: the bay, the price board, an inspection you can answer, drop-off and a
 * loaner, footer.
 *
 * You choose what you drive once. It goes up on the lift, the board shows its
 * prices, and the inspection marks its parts. The inspection is the promise:
 * a picture of every worn part, and nothing is fixed until you press yes.
 *
 * Responsive contract:
 * - >=1000px: the bay fills the width with words over the wall, report in two
 *   columns.
 * - 641-999px: words above the bay, report stacks.
 * - <=640px: the five vehicles scroll sideways, prices keep one column, the
 *   yes and no buttons are thumb sized.
 *
 * Container policy: no cards. A bay, a ruled board, a report.
 *
 * Fixture policy: fixed prices, one fixed report per vehicle, one fixed week.
 * No clocks, randomness, or photos.
 */

import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowDownIcon, ArrowUpIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type RideId = 'sedan' | 'suv' | 'ev' | 'truck' | 'bike';
const RIDES: {id: RideId; name: string; says: string}[] = [
  {id: 'sedan', name: 'Sedan', says: 'your sedan'},
  {id: 'suv', name: 'SUV', says: 'your SUV'},
  {id: 'ev', name: 'EV', says: 'your EV'},
  {id: 'truck', name: 'Truck', says: 'your truck'},
  {id: 'bike', name: 'Bicycle', says: 'your bike'},
];

type Side = 'fix' | 'shine';
interface Work {
  side: Side;
  name: string;
  text: string;
  time: string;
  /** Null when that vehicle does not need it. */
  price: Record<RideId, number | null>;
  none?: string;
}
const WORK: Work[] = [
  {side: 'fix', name: 'Oil and filter', text: 'Synthetic, and we show you the old filter', time: '40 min', price: {sedan: 69, suv: 84, ev: null, truck: 98, bike: null}, none: 'You do not have oil. Enjoy that.'},
  {side: 'fix', name: 'Front brakes', text: 'Pads, rotors, fluid, and a test drive', time: '2 hr', price: {sedan: 340, suv: 410, ev: 365, truck: 455, bike: 38}},
  {side: 'fix', name: 'Tires turned and balanced', text: 'Tread measured at three points on each', time: '45 min', price: {sedan: 55, suv: 65, ev: 65, truck: 75, bike: 24}},
  {side: 'fix', name: 'Coolant flush', text: 'Lines checked under pressure', time: '1 hr', price: {sedan: 120, suv: 135, ev: 165, truck: 150, bike: null}, none: 'Your legs are the engine.'},
  {side: 'fix', name: 'The yearly', text: 'Everything on the list below, in writing', time: '1 hr 30', price: {sedan: 95, suv: 95, ev: 85, truck: 110, bike: 79}},
  {side: 'shine', name: 'Hand wash', text: 'Two buckets, soft mitt, dried by hand', time: '45 min', price: {sedan: 42, suv: 52, ev: 42, truck: 58, bike: 15}},
  {side: 'shine', name: 'Inside only', text: 'Seats, mats, vents, and the thing under the seat', time: '2 hr', price: {sedan: 130, suv: 165, ev: 130, truck: 150, bike: null}, none: 'There is no inside.'},
  {side: 'shine', name: 'Wash, clay and wax', text: 'Smooth as a plate. Lasts four months', time: '3 hr', price: {sedan: 195, suv: 235, ev: 195, truck: 255, bike: 35}},
  {side: 'shine', name: 'The full detail', text: 'All of it, plus paint correction by Yuki', time: 'All day', price: {sedan: 420, suv: 495, ev: 420, truck: 540, bike: 90}},
];

type PartId = 'brakes' | 'tires' | 'battery' | 'wipers' | 'fluid' | 'lights' | 'chain';
type Grade = 'good' | 'soon' | 'now';
const GRADES: Record<Grade, {name: string; ink: string}> = {
  good: {name: 'Good', ink: 'var(--sg-good)'},
  soon: {name: 'Soon', ink: 'var(--sg-soon)'},
  now: {name: 'Now', ink: 'var(--sg-now)'},
};
interface Finding {
  part: PartId;
  name: string;
  grade: Grade;
  text: string;
  price: number;
  /** On the vehicle, which is 760 by 280. */
  x: number;
  y: number;
}
const REPORTS: Record<RideId, Finding[]> = {
  sedan: [
    {part: 'brakes', name: 'Front brake pads', grade: 'now', text: '2 millimeters left. New ones are 12. You have about a month.', price: 340, x: 580, y: 228},
    {part: 'wipers', name: 'Wiper blades', grade: 'soon', text: 'Torn at the end. Fine until it rains.', price: 28, x: 524, y: 130},
    {part: 'battery', name: 'Battery', grade: 'soon', text: 'Holds 61% of what it should. It may not like December.', price: 165, x: 628, y: 176},
    {part: 'tires', name: 'Tires', grade: 'good', text: '7/32 of tread all round. Ask again next year.', price: 0, x: 180, y: 228},
    {part: 'fluid', name: 'Coolant', grade: 'good', text: 'Full, and the right color.', price: 0, x: 672, y: 206},
    {part: 'lights', name: 'Lights', grade: 'good', text: 'All fourteen work.', price: 0, x: 76, y: 180},
  ],
  suv: [
    {part: 'tires', name: 'Rear tires', grade: 'now', text: '2/32 of tread. That is the legal limit, and it is raining Thursday.', price: 310, x: 180, y: 230},
    {part: 'fluid', name: 'Coolant', grade: 'soon', text: 'Rusty. Flush it before summer.', price: 135, x: 664, y: 200},
    {part: 'brakes', name: 'Front brake pads', grade: 'good', text: '8 millimeters. Plenty.', price: 0, x: 580, y: 230},
    {part: 'wipers', name: 'Wiper blades', grade: 'good', text: 'Clean and quiet.', price: 0, x: 504, y: 122},
    {part: 'battery', name: 'Battery', grade: 'good', text: '94%.', price: 0, x: 610, y: 172},
    {part: 'lights', name: 'Lights', grade: 'soon', text: 'Left brake light is out. Ten minutes.', price: 14, x: 82, y: 168},
  ],
  ev: [
    {part: 'tires', name: 'Tires', grade: 'soon', text: '4/32 of tread. EVs are heavy, so this goes fast. Plan for spring.', price: 620, x: 180, y: 228},
    {part: 'fluid', name: 'Battery coolant', grade: 'soon', text: 'Due at four years. You are at five.', price: 165, x: 660, y: 200},
    {part: 'battery', name: 'Main battery', grade: 'good', text: '91% of new. That is very good for 60,000 miles.', price: 0, x: 380, y: 224},
    {part: 'brakes', name: 'Brake pads', grade: 'good', text: '10 millimeters. The motor does most of the stopping.', price: 0, x: 580, y: 228},
    {part: 'wipers', name: 'Wiper blades', grade: 'now', text: 'The rubber has split and is scratching the glass.', price: 34, x: 540, y: 132},
    {part: 'lights', name: 'Lights', grade: 'good', text: 'All working.', price: 0, x: 72, y: 176},
  ],
  truck: [
    {part: 'brakes', name: 'Front brake pads', grade: 'now', text: '1 millimeter. Please do not tow with these.', price: 455, x: 580, y: 230},
    {part: 'battery', name: 'Battery', grade: 'now', text: 'Fails the load test. It will leave you somewhere.', price: 210, x: 624, y: 172},
    {part: 'tires', name: 'Tires', grade: 'good', text: '9/32, nearly new.', price: 0, x: 170, y: 230},
    {part: 'fluid', name: 'Oil', grade: 'soon', text: 'Dark, and 800 miles over.', price: 98, x: 668, y: 204},
    {part: 'wipers', name: 'Wiper blades', grade: 'good', text: 'Fine.', price: 0, x: 520, y: 118},
    {part: 'lights', name: 'Lights', grade: 'good', text: 'All working, trailer plug too.', price: 0, x: 62, y: 172},
  ],
  bike: [
    {part: 'chain', name: 'Chain', grade: 'now', text: 'Stretched past 0.75%. It is eating your gears.', price: 42, x: 330, y: 206},
    {part: 'brakes', name: 'Brake pads', grade: 'soon', text: 'Worn to the line. Two more months of hills.', price: 38, x: 520, y: 92},
    {part: 'tires', name: 'Tires', grade: 'good', text: 'No cuts. Pumped to 65.', price: 0, x: 236, y: 244},
    {part: 'lights', name: 'Lights', grade: 'good', text: 'Charged.', price: 0, x: 488, y: 40},
  ],
};

const DAYS = [
  {id: 'mon', label: 'Mon 11', full: 'Monday, January 11', open: ['7:30 am', '8:15 am']},
  {id: 'tue', label: 'Tue 12', full: 'Tuesday, January 12', open: ['7:30 am', '9:00 am', '12:30 pm']},
  {id: 'wed', label: 'Wed 13', full: 'Wednesday, January 13', open: ['8:15 am']},
  {id: 'thu', label: 'Thu 14', full: 'Thursday, January 14', open: ['8:15 am', '9:00 am', '12:30 pm']},
];
const TIMES = ['7:30 am', '8:15 am', '9:00 am', '12:30 pm'];
type LoanId = 'car' | 'ebike' | 'lift' | 'none';
const LOANS: {id: LoanId; name: string; text: string}[] = [
  {id: 'car', name: 'The old hatchback', text: 'Free. Tape deck works.'},
  {id: 'ebike', name: 'An e-bike', text: 'Free. Helmet and lock too.'},
  {id: 'lift', name: 'A ride', text: 'Free, up to five miles.'},
  {id: 'none', name: 'I will wait', text: 'Good coffee, bad magazines.'},
];

function isOpenAt(dayId: string, time: string) {
  return DAYS.some(day => day.id === dayId && day.open.includes(time));
}
const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#C5400B, #FF9152)',
  '--color-text-accent': 'light-dark(#B93A08, #FFA069)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B0E00)',
  '--color-accent-muted': 'light-dark(rgba(197, 64, 11, 0.1), rgba(255, 145, 82, 0.17))',
  '--color-neutral': 'light-dark(rgba(16, 38, 56, 0.08), rgba(228, 240, 247, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #0D1821)',
  '--color-background-surface': 'light-dark(#FFFFFF, #182733)',
  '--color-background-card': 'light-dark(#FFFFFF, #182733)',
  '--color-text-primary': 'light-dark(#102638, #EDF5F9)',
  '--color-text-secondary': 'light-dark(#4B6274, #A3B9C7)',
  '--color-border': 'light-dark(rgba(16, 38, 56, 0.19), rgba(228, 240, 247, 0.2))',
  '--size-element-md': '42px',
  '--size-element-lg': '48px',
  '--text-label-size': '16px',
  '--text-body-size': '16px',
  '--sg-wall': 'light-dark(#BFE0EF, #16303F)',
  '--sg-wall2': 'light-dark(#AED4E6, #1B3A4C)',
  '--sg-stripe': 'light-dark(#F26B21, #D9591A)',
  '--sg-floor': 'light-dark(#D9DEDF, #22323D)',
  '--sg-floor2': 'light-dark(#C6CDCF, #1B2933)',
  '--sg-navy': 'light-dark(#102638, #071018)',
  '--sg-steel': 'light-dark(#7F95A3, #5E7686)',
  '--sg-body': 'light-dark(#FBFBF7, #DCE6EA)',
  '--sg-body2': 'light-dark(#DDE3E4, #B4C3CB)',
  '--sg-glass': 'light-dark(#5E8CA5, #33566B)',
  '--sg-band': 'light-dark(#E9F4F9, #132430)',
  '--sg-good': 'light-dark(#1E7B4B, #55C98A)',
  '--sg-soon': 'light-dark(#A66300, #F2B53C)',
  '--sg-now': 'light-dark(#C2261C, #FF7A6B)',
} as CSSProperties;

const DISPLAY = '"Avenir Next", "Figtree", var(--font-family-heading)';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const rollIn = stylex.keyframes({from: {transform: 'translateX(-520px)', opacity: 0}, to: {transform: 'translateX(0)', opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--sg-wall)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 48, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 24, fontWeight: 800, fontStyle: 'italic', letterSpacing: '-0.045em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  cta: {paddingInline: 24},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- the bay ----
  hero: {position: 'relative', backgroundColor: 'var(--sg-wall)', overflow: 'hidden'},
  bay: {display: 'block', width: '100%', height: {default: 700, [STACK]: 480, [PHONE]: 270}, marginBlockStart: {default: 0, [STACK]: -10}},
  over: {position: {default: 'absolute', [STACK]: 'static'}, insetInline: 0, insetBlockStart: 0, zIndex: 1, pointerEvents: 'none'},
  overIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 4fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 14, alignItems: 'end', paddingBlockStart: {default: 20, [PHONE]: 10}},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 800, fontStyle: 'italic', fontSize: {default: 'clamp(56px, 6.3vw, 90px)', [PHONE]: 48}, lineHeight: 0.92, letterSpacing: '-0.062em', textWrap: 'balance'},
  lede: {margin: 0, fontSize: 18, lineHeight: '27px', textWrap: 'pretty', paddingBlockEnd: 6},
  car: {transitionProperty: 'transform', transitionDuration: {default: '900ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)'},
  roll: {animationName: {default: rollIn, [REDUCED]: 'none'}, animationDuration: '620ms', animationTimingFunction: 'cubic-bezier(0.15, 0.9, 0.3, 1)'},
  dash: {position: 'relative', backgroundColor: 'var(--sg-navy)', color: '#EDF5F9'},
  dashIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 14, alignItems: 'center', paddingBlock: 16},
  rides: {display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', marginInline: {default: 0, [PHONE]: -20}, paddingInline: {default: 0, [PHONE]: 20}, paddingBlock: 4},
  ride: {
    flexGrow: {default: 1, [PHONE]: 0},
    flexShrink: 0,
    flexBasis: {default: 0, [PHONE]: 116},
    display: 'grid',
    justifyItems: 'center',
    gap: 4,
    paddingBlock: 10,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 12,
    font: 'inherit',
    fontWeight: 600,
    color: 'inherit',
    cursor: 'pointer',
    backgroundColor: {default: 'rgba(191, 224, 239, 0.12)', ':hover': 'rgba(191, 224, 239, 0.22)'},
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: '#FFFFFF',
    outlineOffset: 2,
  },
  rideOn: {backgroundColor: {default: '#F26B21', ':hover': '#F26B21'}, color: '#1A0A02'},
  rideArt: {display: 'block', width: '100%', maxWidth: 104, height: 40},
  lift: {backgroundColor: {default: 'rgba(191, 224, 239, 0.16)', ':hover': 'rgba(191, 224, 239, 0.28)'}, color: '#EDF5F9'},

  section: {paddingBlockStart: {default: 108, [PHONE]: 74}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 800, fontStyle: 'italic', fontSize: {default: 58, [PHONE]: 40}, lineHeight: 0.98, letterSpacing: '-0.056em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '28px', color: 'var(--color-text-secondary)', maxWidth: 560, textWrap: 'pretty'},
  body: {margin: 0, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 700},
  head: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 22, flexWrap: 'wrap', marginBlockEnd: {default: 28, [PHONE]: 20}},

  // ---- the board ----
  row: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 6fr) 90px 116px', [STACK]: 'minmax(0, 1fr) 80px 108px', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 20, rowGap: 0, alignItems: 'center', minHeight: 76, paddingBlock: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  rowName: {fontSize: 21, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  rowText: {color: 'var(--color-text-secondary)', gridRow: {default: 'auto', [STACK]: 2}},
  rowTime: {color: 'var(--color-text-secondary)', display: {default: 'block', [PHONE]: 'none'}, gridRow: {default: 'auto', [STACK]: '1 / 3'}},
  rowPrice: {fontFamily: DISPLAY, fontWeight: 800, fontStyle: 'italic', fontSize: 36, lineHeight: '40px', letterSpacing: '-0.06em', textAlign: 'end', paddingInlineEnd: 4, fontVariantNumeric: 'tabular-nums', gridRow: {default: 'auto', [STACK]: '1 / 3'}},
  rowNone: {gridColumn: {default: '3 / 5', [STACK]: 2}, gridRow: {default: 'auto', [STACK]: '1 / 3'}, textAlign: 'end', color: 'var(--color-text-secondary)', maxWidth: {default: 'none', [PHONE]: 130}},

  // ---- the report ----
  report: {marginBlockStart: {default: 108, [PHONE]: 74}, backgroundColor: 'var(--sg-band)', paddingBlock: {default: 80, [PHONE]: 52}},
  reportIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 6fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 60, rowGap: 26, marginBlockStart: {default: 34, [PHONE]: 22}, alignItems: 'start'},
  xray: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  pin: {cursor: 'pointer', outlineStyle: 'none'},
  pinDot: {strokeWidth: {default: 5, ':is(g:hover > *)': 8, ':is(g:focus-visible > *)': 10}, transitionProperty: 'stroke-width', transitionDuration: '120ms'},
  close: {display: 'grid', gridTemplateColumns: {default: '168px minmax(0, 1fr)', [PHONE]: '116px minmax(0, 1fr)'}, columnGap: {default: 24, [PHONE]: 16}, alignItems: 'center', marginBlockStart: 22, minHeight: 168},
  loupe: {display: 'block', width: '100%', height: 'auto'},
  closeName: {fontFamily: DISPLAY, fontWeight: 800, fontStyle: 'italic', fontSize: 28, lineHeight: '32px', letterSpacing: '-0.045em'},
  finding: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 72, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  findingName: {display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', padding: 0, minHeight: 56, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  findingOn: {fontWeight: 700},
  dot: {width: 16, height: 16, borderRadius: 8},
  sum: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 18, alignItems: 'center', marginBlockStart: 22},
  sumBig: {fontFamily: DISPLAY, fontWeight: 800, fontStyle: 'italic', fontSize: 66, lineHeight: 0.95, letterSpacing: '-0.07em', paddingInlineEnd: 4, fontVariantNumeric: 'tabular-nums'},

  // ---- drop off ----
  drop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 28, alignItems: 'start'},
  form: {display: 'grid', gap: 16},
  times: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 8},
  time: {height: 50, padding: 0, borderWidth: 0, borderRadius: 10, font: 'inherit', fontWeight: 600, color: 'inherit', cursor: 'pointer', backgroundColor: 'var(--sg-band)', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  timeOff: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', cursor: 'default', fontWeight: 400},
  timeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  loans: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 8},
  loan: {display: 'flex', flexDirection: 'column', alignItems: 'stretch', paddingBlock: 14, paddingInline: 12, borderWidth: 0, borderRadius: 12, font: 'inherit', fontSize: 16, lineHeight: '22px', textAlign: 'start', color: 'inherit', cursor: 'pointer', backgroundColor: 'var(--sg-band)', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  loanOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  loanArt: {display: 'block', width: '100%', height: 56, marginBlockEnd: 10},
  finish: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'}, gap: 14, alignItems: 'end'},

  foot: {marginBlockStart: {default: 108, [PHONE]: 74}, backgroundColor: 'var(--sg-navy)', color: '#EDF5F9'},
  footStripe: {height: 26, backgroundImage: 'linear-gradient(#BFE0EF 0 8px, #F26B21 8px 20px, #BFE0EF 20px 26px)'},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 40, rowGap: 10, paddingBlock: 40},
});

// ============= FIVE VEHICLES =============

const SHAPE: Record<Exclude<RideId, 'bike'>, {body: string; glass: string; rear: number; front: number; r: number; lines: string}> = {
  sedan: {
    body: 'M58 212C56 178 68 166 108 158L206 146C248 104 290 90 350 90H428C480 90 512 114 550 146L642 158C692 165 706 182 708 214L702 234H64Z',
    glass: 'M236 146C264 116 294 106 338 106V146ZM352 106H424C462 106 488 124 514 146H352Z',
    rear: 180,
    front: 580,
    r: 44,
    lines: 'M345 150V232M236 156C230 180 232 206 240 232M500 152C508 180 506 206 498 232M296 168H322M448 168H474',
  },
  suv: {
    body: 'M68 216V146C68 104 88 78 130 74H428C470 74 502 104 532 140L652 156C694 162 706 180 708 216L702 236H74Z',
    glass: 'M100 140V114C104 98 114 92 130 92H236V140ZM250 92H358V140H250ZM372 92H422C452 92 476 114 496 140H372Z',
    rear: 180,
    front: 580,
    r: 48,
    lines: 'M243 144V234M365 144V234M504 146C510 176 508 206 500 234M314 162H342M440 162H468M110 66H420',
  },
  ev: {
    body: 'M56 210C58 170 92 140 152 128C232 84 300 72 372 74C470 78 532 120 582 146C662 152 706 172 710 212L702 232H62Z',
    glass: 'M192 134C254 100 312 90 362 92V138H192ZM376 92C442 96 492 120 528 144L376 138Z',
    rear: 180,
    front: 580,
    r: 46,
    lines: 'M369 142V230M232 144C226 172 228 204 238 230M506 146C516 176 514 204 504 230M318 158H340M460 158H482',
  },
  truck: {
    body: 'M46 216V138H326V84C326 70 336 62 350 62H470C502 62 524 98 544 136L662 150C698 156 708 174 710 216L702 238H50Z',
    glass: 'M346 82H410V134H346ZM424 82H466C488 82 508 112 520 134H424Z',
    rear: 170,
    front: 580,
    r: 50,
    lines: 'M326 138V236M417 138V236M526 140C532 172 530 206 522 236M372 154H396M482 154H506M46 152H326',
  },
};

/** 760 by 280. The wheels stand on y 272. */
function Ride({id, isFlat = false}: {id: RideId; isFlat?: boolean}) {
  if (id === 'bike') {
    return (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {[236, 520].map(x => (
          <g key={x}>
            <circle cx={x} cy="190" r="80" stroke={isFlat ? 'currentColor' : 'var(--sg-navy)'} strokeWidth="11" />
            {!isFlat && <path d={\`M\${x - 74} 190h148M\${x} 116v148M\${x - 52} 138l104 104M\${x + 52} 138 \${x - 52} 242\`} stroke="var(--sg-steel)" strokeWidth="2.500" />}
            <circle cx={x} cy="190" r="9" fill={isFlat ? 'currentColor' : 'var(--sg-steel)'} />
          </g>
        ))}
        <path d="M236 190 316 82 366 200ZM316 82H484L366 200M236 190H366" stroke={isFlat ? 'currentColor' : 'var(--sg-body)'} strokeWidth="13" />
        {!isFlat && <path d="M340 82H460" stroke="var(--sg-stripe)" strokeWidth="13" />}
        <path d="M520 190 482 62M482 62l34-14c18 0 18 26 0 26M316 82 306 48M282 46h48" stroke={isFlat ? 'currentColor' : 'var(--sg-navy)'} strokeWidth="12" />
        {!isFlat && (
          <>
            <circle cx="366" cy="200" r="24" stroke="var(--sg-steel)" strokeWidth="7" />
            <path d="M366 176 236 178M366 224 236 204" stroke="var(--sg-navy)" strokeWidth="4" />
            <path d="M366 200l24 40M382 242h20M366 200l-22-38" stroke="var(--sg-navy)" strokeWidth="8" />
            <circle cx="488" cy="40" r="9" fill="var(--sg-stripe)" />
          </>
        )}
      </g>
    );
  }
  const shape = SHAPE[id];
  if (isFlat) {
    return (
      <g fill="currentColor">
        <path d={shape.body} />
        <path d={shape.glass} fill="#102638" opacity="0.55" />
        <circle cx={shape.rear} cy="228" r={shape.r} />
        <circle cx={shape.front} cy="228" r={shape.r} />
        <circle cx={shape.rear} cy="228" r={shape.r * 0.45} fill="#102638" opacity="0.55" />
        <circle cx={shape.front} cy="228" r={shape.r * 0.45} fill="#102638" opacity="0.55" />
      </g>
    );
  }
  return (
    <g>
      <clipPath id={\`sg-\${id}\`}>
        <path d={shape.body} />
      </clipPath>
      <path d={shape.body} fill="var(--sg-body)" />
      <g clipPath={\`url(#sg-\${id})\`}>
        <path d="M0 208H760V260H0Z" fill="var(--sg-body2)" />
        <path d="M0 176H760V198H0Z" fill="var(--sg-stripe)" />
        <path d="M0 172H760V177H0ZM0 197H760V202H0Z" fill="var(--sg-navy)" />
      </g>
      <path d={shape.glass} fill="var(--sg-glass)" />
      <path d={shape.lines} stroke="var(--sg-navy)" strokeWidth="3.500" fill="none" opacity="0.5" strokeLinecap="round" />
      <circle cx="380" cy="187" r="27" fill="var(--sg-body)" stroke="var(--sg-navy)" strokeWidth="4" />
      <text x="380" y="199" textAnchor="middle" fontSize="34" fontWeight="800" fontStyle="italic" fontFamily="var(--font-family-heading)" fill="var(--sg-navy)">
        2
      </text>
      <path d="M676 172c18 4 26 12 28 24l-26-6Z" fill="#FFE9A8" stroke="var(--sg-navy)" strokeWidth="3" />
      <path d={id === 'truck' || id === 'suv' ? 'M70 156h14v28H70Z' : 'M62 172h20l-4 18H60Z'} fill="#C2261C" />
      <path d="M54 224H210M540 224H708" stroke="var(--sg-navy)" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
      {id === 'ev' && <path d="M612 160l-12 18h10l-4 14 16-20h-10l6-12Z" fill="var(--sg-navy)" />}
      {[shape.rear, shape.front].map(x => (
        <g key={x}>
          <circle cx={x} cy="228" r={shape.r + 9} fill="var(--sg-navy)" />
          <circle cx={x} cy={272 - shape.r} r={shape.r} fill="var(--sg-navy)" stroke="var(--sg-steel)" strokeWidth="2" />
          <circle cx={x} cy={272 - shape.r} r={shape.r * 0.6} fill="var(--sg-body2)" />
          <path d={\`M\${x} \${272 - shape.r * 1.58}v\${shape.r * 1.16}M\${x - shape.r * 0.55} \${272 - shape.r * 1.18}l\${shape.r * 1.1} \${shape.r * 0.36}M\${x + shape.r * 0.55} \${272 - shape.r * 1.18}l\${-shape.r * 1.1} \${shape.r * 0.36}\`} stroke="var(--sg-navy)" strokeWidth="5" />
          <circle cx={x} cy={272 - shape.r} r="7" fill="var(--sg-stripe)" />
        </g>
      ))}
    </g>
  );
}

function Bay({id, isUp}: {id: RideId; isUp: boolean}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStack = useMediaQuery('(max-width: 999px)');
  const lift = isUp ? 0 : 118;
  return (
    <svg viewBox={isPhone ? '296 100 848 580' : isStack ? '280 190 920 510' : '0 0 1440 700'} preserveAspectRatio="xMidYMax slice" role="img" aria-label={\`\${RIDES.find(item => item.id === id)?.name} \${isUp ? 'up on the lift' : 'on the floor'}\`} {...stylex.props(s.bay)}>
      <path d="M-1000 0H2440V600H-1000Z" fill="var(--sg-wall)" />
      <path d="M-1000 300H2440V600H-1000Z" fill="var(--sg-wall2)" />
      <path d="M-1000 300H2440v12H-1000ZM-1000 346H2440v12H-1000Z" fill="var(--sg-body)" />
      <path d="M-1000 312H2440v34H-1000Z" fill="var(--sg-stripe)" />
      <path d="M-1000 590H2440v160H-1000Z" fill="var(--sg-floor)" />
      <path d="M-1000 590H2440v10H-1000Z" fill="var(--sg-floor2)" />
      <path d="M120 700l73-100h14l-63 100ZM1296 700l-73-100h-14l63 100Z" fill="var(--sg-floor2)" />

      {/* tools, a tire stack, the clock that is wrong */}
      <path d="M60 400h210v10H60Z" fill="var(--sg-navy)" />
      <path d="M78 410v58M108 410v74M138 410v50M170 410v82" stroke="var(--sg-steel)" strokeWidth="11" strokeLinecap="round" />
      <path d="M200 410l22 0 0 44-22 0ZM232 410h22v66h-22Z" fill="var(--sg-stripe)" />
      <circle cx="78" cy="476" r="12" fill="none" stroke="var(--sg-steel)" strokeWidth="7" />
      <circle cx="138" cy="466" r="10" fill="none" stroke="var(--sg-steel)" strokeWidth="7" />
      <path d="M60 520h150v72H60Z" fill="var(--sg-stripe)" />
      <path d="M60 544h150M60 568h150M122 532h26M122 556h26M122 580h26" stroke="var(--sg-navy)" strokeWidth="4" />
      {[0, 1, 2, 3].map(i => (
        <g key={i}>
          <rect x="1240" y={558 - i * 36} width="140" height="34" rx="14" fill="var(--sg-navy)" />
          <path d={\`M1256 \${575 - i * 36}h108\`} stroke="var(--sg-steel)" strokeWidth="4" strokeDasharray="8 7" />
        </g>
      ))}

      {/* lift posts */}
      <path d="M330 200h34v392h-34ZM1076 200h34v392h-34Z" fill="var(--sg-navy)" />
      <path d="M312 584h70v14h-70ZM1058 584h70v14h-70Z" fill="var(--sg-navy)" />
      <path d="M342 212h10v368h-10ZM1088 212h10v368h-10Z" fill="var(--sg-steel)" />
      {isUp && id !== 'bike' && <path d="M470 470H970L1040 592H400Z" fill="#FFF1C2" opacity="0.18" />}
      <ellipse cx="720" cy="600" rx="330" ry="14" fill="#000" opacity={isUp ? 0.1 : 0.2} />

      <g style={{transform: \`translateY(\${lift}px)\`}} {...stylex.props(s.car)}>
        <path d="M322 456h50v30h-50ZM1068 456h50v30h-50Z" fill="var(--sg-stripe)" />
        <path d="M352 470H700M740 470H1090" stroke="var(--sg-navy)" strokeWidth="13" strokeLinecap="round" />
        <path d="M560 460h44v12h-44ZM836 460h44v12h-44Z" fill="var(--sg-steel)" />
        <g key={id} {...stylex.props(s.roll)}>
          <g transform={id === 'bike' ? 'translate(340 192)' : 'translate(340 208)'}>
            <Ride id={id} />
          </g>
        </g>
      </g>

      {/* Yuki, with a light */}
      {!isStack && (
      <g transform="translate(1176 640)">
        <ellipse cx="0" cy="2" rx="52" ry="8" fill="#000" opacity="0.16" />
        <path d="M-22 0-20-100H20L22 0H5L0-74-5 0Z" fill="var(--sg-stripe)" />
        <path d="M-26-90c-6-56 4-94 26-94s32 38 26 94Z" fill="var(--sg-stripe)" />
        <path d="M-10-184h20v34h-20Z" fill="#FBFBF7" />
        <path d="M-22-170c-22 6-42 0-58-22" stroke="var(--sg-stripe)" strokeWidth="16" strokeLinecap="round" fill="none" />
        <circle cx="-82" cy="-196" r="9" fill="#E8B98F" />
        <path d="M-84-200l-22-12 6-12 24 14Z" fill="#102638" />
        <path d="M-106-212l-10 2 4-18 12 4Z" fill="#FFE9A8" />
        <path d="M22-168c12 22 12 40 4 58" stroke="var(--sg-stripe)" strokeWidth="16" strokeLinecap="round" fill="none" />
        <circle cx="24" cy="-106" r="9" fill="#E8B98F" />
        <path d="M-4-126h26v18H-4Z" fill="#BFE0EF" />
        <ellipse cx="0" cy="-212" rx="21" ry="25" fill="#E8B98F" />
        <path d="M-23-206c-4-38 12-46 24-46s28 8 22 46c-2-12-6-18-12-22-8 4-18 4-26 2-4 4-6 10-8 20Z" fill="#17131A" />
        <path d="M-24-226c0-24 46-24 48 0l-60 2c-4-4 0-6 12-2Z" fill="#102638" />
        <circle cx="-9" cy="-209" r="2.600" fill="#17131A" />
        <circle cx="6" cy="-209" r="2.600" fill="#17131A" />
        <path d="M-8-199q6 5 12 0" stroke="#17131A" strokeWidth="2.200" fill="none" strokeLinecap="round" />
      </g>
      )}
    </svg>
  );
}

// ============= CLOSE-UPS =============

const LOUPE: Record<PartId, (grade: Grade) => ReactNode> = {
  brakes: grade => (
    <g>
      <circle cx="60" cy="112" r="66" fill="#AEBBC2" />
      <circle cx="60" cy="112" r="24" fill="#7F95A3" />
      <path d="M36 60 44 78M60 52v20M84 60 76 78M100 82 86 92" stroke="#7F95A3" strokeWidth="6" strokeLinecap="round" />
      <path d={\`M112 40h\${grade === 'good' ? 30 : grade === 'soon' ? 16 : 7}v82h-\${grade === 'good' ? 30 : grade === 'soon' ? 16 : 7}Z\`} fill="#3B4650" />
      <path d={\`M\${112 + (grade === 'good' ? 30 : grade === 'soon' ? 16 : 7)} 34h16v94h-16Z\`} fill="#F26B21" />
      <path d="M112 140h44M112 134v12M134 136v8M156 134v12" stroke="#102638" strokeWidth="4" />
    </g>
  ),
  tires: grade => (
    <g>
      <path d="M0 70h170v100H0Z" fill="#25323B" />
      {[14, 48, 82, 116, 150].map(x => (
        <path key={x} d={\`M\${x - 11} \${grade === 'good' ? 38 : grade === 'soon' ? 52 : 62}h22v40h-22Z\`} fill="#3B4A55" />
      ))}
      <circle cx="82" cy="58" r="27" fill="#C98B4A" stroke="#8F5E2C" strokeWidth="4" />
      <path d="M74 46c8-8 20-2 18 8s-4 10-2 18H76c2-8-6-16-2-26Z" fill="#8F5E2C" />
      <path d={\`M55 \${grade === 'good' ? 62 : grade === 'soon' ? 70 : 78}h54v34H55Z\`} fill="#25323B" />
    </g>
  ),
  battery: grade => (
    <g>
      <path d="M28 62h114v78H28Z" fill="#25323B" />
      <path d="M40 50h22v14H40ZM108 50h22v14h-22Z" fill="#7F95A3" />
      <path d="M44 34h14v18H44Z" fill="#C2261C" />
      <path d="M112 34h14v18h-14Z" fill="#102638" />
      <path d="M40 78h90v46H40Z" fill="#0D1821" />
      <path d={\`M45 83h\${grade === 'good' ? 76 : grade === 'soon' ? 46 : 14}v36H45Z\`} fill={grade === 'good' ? '#55C98A' : grade === 'soon' ? '#F2B53C' : '#FF7A6B'} />
    </g>
  ),
  wipers: grade => (
    <g>
      <path d="M0 0h170v170H0Z" fill="#8FC0D6" />
      <path d="M10 60l50-40M30 90l80-66M110 60l40-34" stroke="#BFE0EF" strokeWidth="8" strokeLinecap="round" />
      <path d="M8 146 150 46" stroke="#25323B" strokeWidth="13" strokeLinecap="round" />
      <path d="M16 158 142 68" stroke="#3B4650" strokeWidth="7" />
      {grade !== 'good' && <path d="M104 96l12 24 8-30 14 20 2-36" stroke="#3B4650" strokeWidth="6" fill="none" strokeLinejoin="round" />}
      {grade === 'now' && <path d="M40 60q50-36 96-20" stroke="#EDF5F9" strokeWidth="3" fill="none" />}
    </g>
  ),
  fluid: grade => (
    <g>
      <path d="M44 50h82c8 0 12 6 12 14v72c0 8-4 14-12 14H44c-8 0-12-6-12-14V64c0-8 4-14 12-14Z" fill="#EDF5F9" stroke="#7F95A3" strokeWidth="5" />
      <path d="M62 30h36v20H62Z" fill="#102638" />
      <path d={\`M37 \${grade === 'good' ? 76 : 96}h96v44c0 14-4 25-12 25H49c-8 0-12-11-12-25Z\`} fill={grade === 'good' ? '#55C98A' : grade === 'soon' ? '#A8582F' : '#6B2F1A'} />
      <path d="M112 74h18M112 116h18" stroke="#102638" strokeWidth="4" />
    </g>
  ),
  lights: grade => (
    <g>
      <path d="M20 50h130c0 60-28 84-72 84-38 0-58-32-58-84Z" fill="#25323B" />
      <circle cx="58" cy="82" r="24" fill="#FFE9A8" />
      <circle cx="110" cy="80" r="20" fill={grade === 'good' ? '#FFE9A8' : '#5E7686'} />
      <circle cx="58" cy="82" r="11" fill="#FFFFFF" />
      {grade === 'good' ? <circle cx="110" cy="80" r="9" fill="#FFFFFF" /> : <path d="M102 72l16 16M118 72l-16 16" stroke="#FF7A6B" strokeWidth="5" strokeLinecap="round" />}
    </g>
  ),
  chain: () => (
    <g fill="none" stroke="#25323B">
      {[0, 1, 2, 3].map(i => (
        <g key={i}>
          <rect x={4 + i * 44} y="62" width="40" height="28" rx="14" strokeWidth="9" />
          <circle cx={26 + i * 44} cy="76" r="4" fill="#F26B21" stroke="none" />
        </g>
      ))}
      <path d="M12 118h146M12 110v16M85 112v12M158 110v16" stroke="#C2261C" strokeWidth="4" />
      <path d="M34 146h100" stroke="#C2261C" strokeWidth="8" strokeLinecap="round" />
    </g>
  ),
};

function Report({id, yes, onYes}: {id: RideId; yes: PartId[]; onYes: (part: PartId) => void}) {
  const findings = REPORTS[id];
  const [part, setPart] = useState<PartId>(findings[0].part);
  const isPhone = useMediaQuery('(max-width: 640px)');
  const shown = findings.find(item => item.part === part) ?? findings[0];
  const total = findings.filter(item => yes.includes(item.part)).reduce((sum, item) => sum + item.price, 0);
  const asks = findings.filter(item => item.price > 0).length;
  const said = findings.filter(item => yes.includes(item.part)).length;
  return (
    <div {...stylex.props(s.reportIn)}>
      <div>
        <svg viewBox={id === 'bike' ? '100 0 560 290' : '20 40 720 244'} role="group" aria-label="Press a part to see it" {...stylex.props(s.xray)}>
          <Ride id={id} />
          {findings.map(item => {
            const isOn = item.part === shown.part;
            const size = (isOn ? 22 : 15) * (isPhone ? 1.35 : 1);
            return (
              <g
                key={item.part}
                role="button"
                tabIndex={0}
                aria-pressed={isOn}
                aria-label={\`\${item.name}, \${GRADES[item.grade].name.toLowerCase()}\`}
                transform={\`translate(\${item.x} \${item.y})\`}
                onClick={() => setPart(item.part)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setPart(item.part);
                  }
                }}
                {...stylex.props(s.pin)}
              >
                <circle r="42" fill="transparent" />
                <circle r={size} fill={GRADES[item.grade].ink} stroke="#FFFFFF" {...stylex.props(s.pinDot)} />
              </g>
            );
          })}
        </svg>
        <div aria-live="polite" {...stylex.props(s.close)}>
          <svg viewBox="0 0 170 170" aria-hidden {...stylex.props(s.loupe)}>
            <clipPath id="sg-loupe">
              <circle cx="85" cy="85" r="78" />
            </clipPath>
            <circle cx="85" cy="85" r="78" fill="#D6E9F2" />
            <g clipPath="url(#sg-loupe)">
              <g transform={shown.part === 'brakes' ? 'translate(-18 -2)' : undefined}>{LOUPE[shown.part](shown.grade)}</g>
            </g>
            <circle cx="85" cy="85" r="78" fill="none" stroke={GRADES[shown.grade].ink} strokeWidth="9" />
          </svg>
          <div>
            <div {...stylex.props(s.closeName)}>{shown.name}</div>
            <p {...stylex.props(s.body)}>{shown.text}</p>
          </div>
        </div>
      </div>
      <div>
        {findings.map(item => {
          const isOn = item.part === shown.part;
          const isYes = yes.includes(item.part);
          return (
            <div key={item.part} {...stylex.props(s.finding)}>
              <button type="button" aria-pressed={isOn} onClick={() => setPart(item.part)} {...stylex.props(s.findingName)}>
                <span style={{backgroundColor: GRADES[item.grade].ink}} {...stylex.props(s.dot)} />
                <span>
                  <span {...stylex.props(isOn && s.findingOn)}>{item.name}</span>
                  <br />
                  <span {...stylex.props(s.quiet)}>
                    {GRADES[item.grade].name}
                    {item.price > 0 ? \`, \${money(item.price)}\` : ''}
                  </span>
                </span>
              </button>
              {item.price > 0 && (
                <Button
                  size="lg"
                  variant={isYes ? 'primary' : 'secondary'}
                  aria-pressed={isYes}
                  label={isYes ? 'Yes, fix it' : 'Not now'}
                  aria-label={\`\${item.name}: \${isYes ? 'yes, fix it' : 'not now'}\`}
                  xstyle={s.cta}
                  onClick={() => {
                    setPart(item.part);
                    onYes(item.part);
                  }}
                />
              )}
            </div>
          );
        })}
        <div aria-live="polite" {...stylex.props(s.sum)}>
          <span {...stylex.props(s.sumBig)}>{money(total)}</span>
          <span>
            You said yes to {said} of {asks}.
            <br />
            <span {...stylex.props(s.quiet)}>We fix those and nothing else.</span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ============= DROP OFF =============

const LOAN_ART: Record<LoanId, ReactNode> = {
  car: (
    <g fill="currentColor">
      <path d="M30 70c0-16 6-22 20-24l16-26c4-6 10-8 18-8h44c14 0 20 6 28 18l12 16c20 2 26 10 26 24v6H30Z" />
      <path d="M76 44l10-18h20v18ZM114 26h16c8 0 12 4 20 18h-36Z" fill="var(--color-background-body)" opacity="0.75" />
      <circle cx="66" cy="78" r="13" />
      <circle cx="160" cy="78" r="13" />
    </g>
  ),
  ebike: (
    <g fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="66" cy="66" r="24" />
      <circle cx="154" cy="66" r="24" />
      <path d="M66 66l28-34 14 34ZM94 32h48L108 66M154 66 140 20h14M88 18h14" />
      <path d="M106 40h26" strokeWidth="14" />
    </g>
  ),
  lift: (
    <g fill="currentColor">
      <circle cx="80" cy="26" r="14" />
      <path d="M58 88V60c0-12 8-18 22-18s22 6 22 18v28Z" />
      <circle cx="140" cy="26" r="14" />
      <path d="M118 88V60c0-12 8-18 22-18s22 6 22 18v28Z" />
    </g>
  ),
  none: (
    <g fill="currentColor">
      <path d="M72 34h66v34c0 14-10 22-24 22H96c-14 0-24-8-24-22Z" />
      <path d="M138 42h10c16 0 16 26 0 26h-10" fill="none" stroke="currentColor" strokeWidth="8" />
      <path d="M92 24c-6-8 6-10 0-18M116 24c-6-8 6-10 0-18" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round" />
    </g>
  ),
};

// ============= PAGE =============

function Gear() {
  return (
    <svg width="30" height="30" viewBox="-15 -15 30 30" aria-hidden>
      {[0, 45, 90, 135].map(angle => (
        <rect key={angle} x="-3.200" y="-14.500" width="6.400" height="29" rx="1.500" transform={\`rotate(\${angle})\`} fill="var(--color-text-primary)" />
      ))}
      <circle r="10.500" fill="var(--color-text-primary)" />
      <circle r="6" fill="var(--sg-stripe)" />
    </svg>
  );
}

export default function SmbAutoRepairDetailing() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [rideId, setRideId] = useState<RideId>('sedan');
  const [isUp, setUp] = useState(true);
  const [side, setSide] = useState<Side>('fix');
  const [yes, setYes] = useState<PartId[]>(['brakes']);
  const [dayId, setDayId] = useState('tue');
  const [time, setTime] = useState<string | null>(null);
  const [loan, setLoan] = useState<LoanId>('car');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isBooked, setBooked] = useState(false);
  const boardRef = useRef<HTMLElement>(null);
  const reportRef = useRef<HTMLElement>(null);
  const dropRef = useRef<HTMLElement>(null);

  const ride = RIDES.find(item => item.id === rideId) ?? RIDES[0];
  const day = DAYS.find(item => item.id === dayId) ?? DAYS[0];
  const rows = WORK.filter(item => item.side === side);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const pickRide = (id: RideId) => {
    setRideId(id);
    setYes(REPORTS[id].filter(item => item.grade === 'now').map(item => item.part));
  };
  const book = () => {
    if (name.trim() === '') setError('Whose keys are these?');
    else setBooked(true);
  };
  const links = [
    {label: 'Prices', onClick: () => go(boardRef)},
    {label: 'Inspection', onClick: () => go(reportRef)},
  ];
  const loanSays: Record<LoanId, string> = {
    car: 'The hatchback will be out front with half a tank.',
    ebike: 'The e-bike will be charged, and the helmet is on the hook.',
    lift: 'Marco will drive you to work.',
    none: 'The coffee will be on.',
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Gear />
                Second Gear
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" size={isPhone ? 'lg' : 'md'} label="Drop off" xstyle={s.cta} onClick={() => go(dropRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.over)}>
                  <div {...stylex.props(s.wrap, s.overIn)}>
                    <h1 {...stylex.props(s.h1)}>You see the broken part first</h1>
                    <p {...stylex.props(s.lede)}>Repairs, detailing and bikes in Sacramento. We send a picture of what is worn, and you decide what we fix.</p>
                  </div>
                </div>
                <Bay id={rideId} isUp={isUp} />
                <div {...stylex.props(s.dash)}>
                  <div {...stylex.props(s.wrap, s.dashIn)}>
                    <div data-scroll role="group" aria-label="What you drive" {...stylex.props(s.rides)}>
                      {RIDES.map(item => {
                        const isOn = item.id === rideId;
                        return (
                          <button key={item.id} type="button" aria-pressed={isOn} onClick={() => pickRide(item.id)} {...stylex.props(s.ride, isOn && s.rideOn)}>
                            <svg viewBox="30 40 700 240" aria-hidden {...stylex.props(s.rideArt)}>
                              <Ride id={item.id} isFlat />
                            </svg>
                            {item.name}
                          </button>
                        );
                      })}
                    </div>
                    <Button size="lg" variant="ghost" label={isUp ? 'Let it down' : 'Lift it up'} icon={<Icon icon={isUp ? ArrowDownIcon : ArrowUpIcon} size="sm" color="inherit" />} xstyle={[s.cta, s.lift]} style={{color: '#EDF5F9'}} onClick={() => setUp(before => !before)} />
                  </div>
                </div>
              </section>

              <section ref={boardRef} {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.head)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>For {ride.says}</h2>
                    <p {...stylex.props(s.sub)}>Parts, labor and tax. If we were wrong about the price, we pay the difference.</p>
                  </div>
                  <SegmentedControl size="lg" layout={isPhone ? 'fill' : 'hug'} label="Kind of work" value={side} onChange={value => setSide(value as Side)} xstyle={s.wide}>
                    <SegmentedControlItem value="fix" label="Make it run" />
                    <SegmentedControlItem value="shine" label="Make it shine" />
                  </SegmentedControl>
                </div>
                {rows.map(item => {
                  const price = item.price[rideId];
                  return (
                    <div key={item.name} {...stylex.props(s.row)}>
                      <span {...stylex.props(s.rowName)}>{item.name}</span>
                      <span {...stylex.props(s.rowText)}>{item.text}</span>
                      {price === null ? (
                        <span {...stylex.props(s.rowNone)}>{item.none}</span>
                      ) : (
                        <>
                          <span {...stylex.props(s.rowTime)}>{item.time}</span>
                          <span {...stylex.props(s.rowPrice)}>\${price}</span>
                        </>
                      )}
                    </div>
                  );
                })}
              </section>

              <section ref={reportRef} {...stylex.props(s.report)}>
                <div {...stylex.props(s.wrap)}>
                  <h2 {...stylex.props(s.h2)}>Nothing happens until you say yes</h2>
                  <p {...stylex.props(s.sub)}>This is what lands on your phone an hour after you drop it off. Press a dot, then answer.</p>
                  <Report key={rideId} id={rideId} yes={yes} onYes={part => setYes(before => (before.includes(part) ? before.filter(item => item !== part) : [...before, part]))} />
                </div>
              </section>

              <section ref={dropRef} {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.drop)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>{isBooked ? \`Bay two is yours, \${name.trim().split(' ')[0]}\` : 'Leave it with us'}</h2>
                    <p {...stylex.props(s.sub)}>{isBooked && time ? \`\${day.full}, \${time}. Drop the keys through the red slot if we are under something.\` : 'Pick a morning, and pick how you get to work.'}</p>
                  </div>
                  {isBooked ? (
                    <div role="status" {...stylex.props(s.form)} style={{justifyItems: 'start'}}>
                      <p {...stylex.props(s.body)}>
                        We start with the inspection on {ride.says} and text you the pictures by ten. {loanSays[loan]} You will have it back by five.
                      </p>
                      <Button size="lg" variant="secondary" label="Change something" xstyle={s.cta} onClick={() => setBooked(false)} />
                    </div>
                  ) : (
                    <div {...stylex.props(s.form)}>
                      <SegmentedControl
                        size="lg"
                        layout="fill"
                        label="Day"
                        value={dayId}
                        onChange={value => {
                          setDayId(value);
                          setTime(null);
                        }}
                      >
                        {DAYS.map(item => (
                          <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                        ))}
                      </SegmentedControl>
                      <div role="group" aria-label="Drop-off time" {...stylex.props(s.times)}>
                        {TIMES.map(item => {
                          const isOpen = isOpenAt(dayId, item);
                          const isOn = item === time;
                          return (
                            <button key={item} type="button" disabled={!isOpen} aria-pressed={isOn} onClick={() => setTime(item)} {...stylex.props(s.time, !isOpen && s.timeOff, isOn && s.timeOn)}>
                              {item}
                            </button>
                          );
                        })}
                      </div>
                      <div role="group" aria-label="How you get around meanwhile" {...stylex.props(s.loans)}>
                        {LOANS.map(item => {
                          const isOn = item.id === loan;
                          return (
                            <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setLoan(item.id)} {...stylex.props(s.loan, isOn && s.loanOn)}>
                              <svg viewBox="0 0 220 96" aria-hidden {...stylex.props(s.loanArt)}>
                                {LOAN_ART[item.id]}
                              </svg>
                              <span {...stylex.props(s.strong)}>{item.name}</span>
                              <span>{item.text}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div {...stylex.props(s.finish)}>
                        <TextInput
                          size="lg"
                          label="Your name"
                          width="100%"
                          value={name}
                          onChange={value => {
                            setName(value);
                            setError('');
                          }}
                          onEnter={time ? book : undefined}
                          status={error ? {type: 'error', message: error} : undefined}
                        />
                        <Button size="lg" variant="primary" isDisabled={time === null} label={time ? \`Drop off \${day.label.slice(0, 3)} at \${time}\` : 'Pick a time first'} xstyle={[s.cta, s.wide]} onClick={book} />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.foot)}>
              <div {...stylex.props(s.footStripe)} />
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>Second Gear, 2210 Del Paso Boulevard, Sacramento</span>
                <span>(916) 555-0184, Monday to Friday, 7:30 to 5:30</span>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};