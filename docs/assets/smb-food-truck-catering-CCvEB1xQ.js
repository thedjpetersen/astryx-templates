var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Food Truck & Street Catering — the site for Calle Verde Tacos, one green
 * truck that parks somewhere else every day.
 *
 * Frame: one scrolling page. Headline and truck | the week on a map | tacos and
 * aguas | the catering quote | footer.
 *
 * Everybody who opens this page is asking the same thing: where are you? So the
 * headline is the answer. Pick a day and the headline, the hours, and the truck
 * on the map all go there. The quote builder grows a spit of al pastor with
 * your guest list.
 *
 * Responsive contract:
 * - >=1000px: days beside the map, choices beside the receipt.
 * - 641-999px: one column, tacos three across.
 * - <=640px: the truck crops to its window, days scroll sideways, tacos stack
 *   two across, links move to a menu.
 *
 * Container policy: one paper receipt. No cards.
 *
 * Fixture policy: one fixed week in April 2027. Prices come from the tables
 * below and nothing else.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, FlameIcon, LeafIcon, MenuIcon, NavigationIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Stop {
  id: string;
  short: string;
  day: string;
  corner: string;
  hours: string;
  until: string;
  look: string;
  only: string;
  x: number;
  y: number;
}
const STOPS: Stop[] = [
  {id: 'thu', short: 'Thu 15', day: 'Thursday', corner: 'Pine & 5th', hours: '11 am to 9 pm', until: 'until 9 tonight', look: 'Outside the hardware store, on the shady side.', only: 'Thursday only: birria, with the broth.', x: 330, y: 246},
  {id: 'fri', short: 'Fri 16', day: 'Friday', corner: 'Harbor Steps', hours: '5 pm to 11 pm', until: 'Friday, 5 to 11', look: 'At the bottom of the steps. Follow the music.', only: 'Friday only: beer-battered cod.', x: 112, y: 372},
  {id: 'sat', short: 'Sat 17', day: 'Saturday', corner: 'The farmers market', hours: '8 am to 2 pm', until: 'Saturday, 8 to 2', look: 'North gate, next to the egg people.', only: 'Saturday only: breakfast tacos until ten.', x: 476, y: 120},
  {id: 'sun', short: 'Sun 18', day: 'Sunday', corner: 'Lola’s Park', hours: '12 pm to 6 pm', until: 'Sunday, 12 to 6', look: 'By the soccer fields. We bring a tarp if it rains.', only: 'Sunday only: kids eat for three dollars.', x: 212, y: 116},
  {id: 'mon', short: 'Mon 19', day: 'Monday', corner: 'Our kitchen on Alder', hours: 'Not serving', until: 'Monday, resting', look: 'We are washing the truck. Wave if you walk past.', only: 'Catering orders are planned on Mondays.', x: 556, y: 402},
  {id: 'tue', short: 'Tue 20', day: 'Tuesday', corner: 'The library lawn', hours: '11 am to 3 pm', until: 'Tuesday, 11 to 3', look: 'Out front, near the bike racks. Napkins are free.', only: 'Tuesday only: three tacos for ten dollars.', x: 404, y: 330},
  {id: 'wed', short: 'Wed 21', day: 'Wednesday', corner: 'Mill & 12th', hours: '11 am to 8 pm', until: 'Wednesday, 11 to 8', look: 'In the brewery lot. They let you bring tacos in.', only: 'Wednesday only: crispy tripe, for the brave.', x: 566, y: 232},
];

interface Filling {
  id: string;
  name: string;
  text: string;
  heat: number;
  price: number;
  isVeg?: boolean;
  /** Main filling, second filling, sauce. */
  paint: [string, string, string];
  top: 'onion' | 'pineapple' | 'cabbage' | 'radish' | 'cheese' | 'avocado';
}
const TACOS: Filling[] = [
  {id: 'pastor', name: 'Al pastor', text: 'Pork off the spit, burnt pineapple', heat: 2, price: 4.5, paint: ['#C2482A', '#8E2F1B', '#E4622F'], top: 'pineapple'},
  {id: 'asada', name: 'Carne asada', text: 'Skirt steak, onion, a lot of lime', heat: 1, price: 5, paint: ['#6E3B22', '#4A2514', '#7EA33B'], top: 'onion'},
  {id: 'pescado', name: 'Pescado', text: 'Fried cod, cabbage, chipotle cream', heat: 1, price: 5.5, paint: ['#E9B45A', '#CB8A32', '#F2A08A'], top: 'cabbage'},
  {id: 'hongos', name: 'Hongos', text: 'Mushrooms, corn, epazote', heat: 0, price: 4.5, isVeg: true, paint: ['#9A7350', '#6E4E33', '#F3D25B'], top: 'cheese'},
  {id: 'rajas', name: 'Rajas', text: 'Charred poblano in cream, avocado', heat: 2, price: 4, isVeg: true, paint: ['#4E7A35', '#35591F', '#F4EED8'], top: 'avocado'},
  {id: 'chorizo', name: 'Chorizo verde', text: 'Green sausage, serrano, no mercy', heat: 4, price: 5, paint: ['#5C7F2B', '#3F5D1A', '#D8E04A'], top: 'radish'},
];
const HEAT = ['Not at all hot', 'A little', 'Warm', 'Properly hot', 'Sweating'];

const AGUAS = [
  {id: 'jamaica', name: 'Jamaica', text: 'Hibiscus, tart', paint: '#C31F4B', bits: '#8E1033'},
  {id: 'pepino', name: 'Pepino', text: 'Cucumber and lime', paint: '#A9D45A', bits: '#6E9E2C'},
  {id: 'horchata', name: 'Horchata', text: 'Rice, cinnamon', paint: '#F1E3CB', bits: '#B07A45'},
  {id: 'mango', name: 'Mango', text: 'Very ripe, with chili', paint: '#FFAA2B', bits: '#D9541E'},
];

interface Extra {
  id: string;
  name: string;
  text: string;
  each: number;
}
const EXTRAS: Extra[] = [
  {id: 'aguas', name: 'Aguas frescas', text: 'Two big jars, refilled all night', each: 3},
  {id: 'elote', name: 'Street corn', text: 'Grilled while people watch', each: 4},
  {id: 'churros', name: 'Churros at the end', text: 'Hot, with goat caramel', each: 4.5},
];
const PER_TACO = 4.25;
const TRUCK_HOUR = 140;

const whole = (value: number) => \`$\${Math.round(value).toLocaleString('en-US')}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#C81E5B, #FF8FB4)',
  '--color-text-accent': 'light-dark(#B81651, #FF9DBE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35061A)',
  '--color-accent-muted': 'light-dark(rgba(200, 30, 91, 0.1), rgba(255, 143, 180, 0.17))',
  '--color-neutral': 'light-dark(rgba(12, 51, 33, 0.08), rgba(231, 250, 214, 0.12))',
  '--color-background-body': 'light-dark(#FBFFF2, #0B1A12)',
  '--color-background-surface': 'light-dark(#FFFFFF, #14271C)',
  '--color-background-card': 'light-dark(#FFFFFF, #14271C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #14271C)',
  '--color-text-primary': 'light-dark(#0C3321, #EDF9E0)',
  '--color-text-secondary': 'light-dark(#47644F, #A5BFA6)',
  '--color-border': 'light-dark(rgba(12, 51, 33, 0.2), rgba(231, 250, 214, 0.2))',
  '--color-track': 'light-dark(rgba(12, 51, 33, 0.2), rgba(231, 250, 214, 0.26))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--cv-lime': 'light-dark(#C9EF74, #123222)',
  '--cv-lime-deep': 'light-dark(#A5D94A, #1A4630)',
  '--cv-hill': 'light-dark(#8CCB52, #173E2A)',
  '--cv-road': 'light-dark(#2F4A3C, #06100B)',
  '--cv-walk': 'light-dark(#EAF3D4, #22382B)',
  '--cv-truck': 'light-dark(#0B7A48, #12905A)',
  '--cv-truck-deep': 'light-dark(#075C35, #0B6A41)',
  '--cv-lamp': 'light-dark(rgba(255, 236, 150, 0), rgba(255, 226, 130, 0.5))',
  '--cv-bulb': 'light-dark(#FFFDEB, #FFE27A)',
  '--cv-city': 'light-dark(#E6F2CF, #15291D)',
  '--cv-street': 'light-dark(#FFFFFF, #2C4736)',
  '--cv-water': 'light-dark(#9FDCE8, #123B47)',
  '--cv-park': 'light-dark(#A9DB6C, #205A37)',
  '--cv-paper': 'light-dark(#FFFFFF, #F4F1E2)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const POSTER = '"Avenir Next Condensed", "Barlow Condensed", "Roboto Condensed", "Arial Narrow", "Helvetica Neue", Figtree, sans-serif';

const sway = stylex.keyframes({'0%': {transform: 'rotate(-1.5deg)'}, '50%': {transform: 'rotate(1.5deg)'}, '100%': {transform: 'rotate(-1.5deg)'}});
const steam = stylex.keyframes({'0%': {opacity: 0, transform: 'translateY(10px)'}, '40%': {opacity: 0.7}, '100%': {opacity: 0, transform: 'translateY(-26px)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'}, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1280, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 112, [PHONE]: 72}, scrollMarginTop: 8},
  h2: {margin: 0, color: 'inherit', fontFamily: POSTER, fontSize: {default: 92, [PHONE]: 58}, lineHeight: 0.88, fontWeight: 800, letterSpacing: '-0.025em', textTransform: 'uppercase', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 16, maxWidth: 500, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  strong: {fontWeight: 700},
  quiet: {color: 'var(--color-text-secondary)'},
  tall: {height: 50, paddingInline: 24, fontSize: 17},
  field: {height: 46},
  seg: {height: {default: 32, [PHONE]: 44}},
  segs: {height: 48, width: '100%'},

  // ---- the truck ----
  hero: {position: 'relative', backgroundColor: 'var(--cv-lime)', overflow: 'hidden'},
  bar: {display: 'flex', alignItems: 'center', gap: 4, height: {default: 76, [PHONE]: 64}},
  brand: {marginInlineEnd: 'auto', whiteSpace: 'nowrap', fontFamily: POSTER, fontSize: 28, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.01em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 10},
  link: {height: 44, fontSize: 16},
  small: {height: 44, paddingInline: 20, fontSize: 16, flexShrink: 0},
  heroTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 330px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 18, alignItems: 'end', paddingBlockStart: {default: 6, [PHONE]: 4}},
  h1: {margin: 0, color: 'inherit', fontFamily: POSTER, fontSize: {default: 'clamp(92px, 12.6vw, 176px)', [PHONE]: 78}, lineHeight: 0.8, fontWeight: 800, letterSpacing: '-0.035em', textTransform: 'uppercase', minHeight: {default: 'auto', [PHONE]: 134}, textWrap: 'balance'},
  h1Long: {fontSize: {default: 'clamp(64px, 8.200vw, 116px)', [PHONE]: 54}, lineHeight: {default: 0.92, [PHONE]: 0.88}},
  h1Small: {display: 'block', marginBlockEnd: {default: 12, [PHONE]: 10}, fontFamily: 'var(--font-family-body)', fontSize: {default: 21, [PHONE]: 18}, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.01em', textTransform: 'none'},
  pink: {color: 'var(--color-text-accent)'},
  heroText: {display: 'grid', gap: 16, justifyItems: 'start', paddingBlockEnd: {default: 14, [PHONE]: 0}},
  row: {display: 'flex', flexWrap: 'wrap', gap: 10},
  scene: {display: 'block', width: '100%', height: {default: 'min(33vw, 560px)', [STACK]: 380, [PHONE]: 300}, marginBlockStart: {default: 14, [STACK]: 0}},
  flags: {transformBox: 'fill-box', transformOrigin: 'top', animationName: {default: sway, [REDUCED]: 'none'}, animationDuration: '4s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite'},
  steam: {animationName: {default: steam, [REDUCED]: 'none'}, animationDuration: '3s', animationIterationCount: 'infinite'},

  // ---- the week ----
  week: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 24, marginBlockStart: {default: 44, [PHONE]: 28}, alignItems: 'start'},
  days: {display: {default: 'grid', [STACK]: 'flex'}, gap: {default: 0, [STACK]: 8}, overflowX: {default: 'visible', [STACK]: 'auto'}, marginInline: {default: 0, [PHONE]: -20}, paddingInline: {default: 0, [PHONE]: 20}, scrollbarWidth: 'none'},
  dayRow: {
    display: 'grid',
    gridTemplateColumns: {default: '76px minmax(0, 1fr) auto', [STACK]: 'auto'},
    flexShrink: 0,
    columnGap: 14,
    alignItems: 'center',
    minHeight: {default: 66, [STACK]: 48},
    paddingInline: {default: 14, [STACK]: 18},
    paddingBlock: 0,
    borderWidth: 0,
    borderBlockEndWidth: {default: 1, [STACK]: 0},
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: {default: 0, [STACK]: 24},
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-neutral)', [STACK]: 'var(--color-neutral)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '24px',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  dayRowOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)', [STACK]: 'var(--color-accent)'}, borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)', borderRadius: {default: 8, [STACK]: 24}},
  dayShort: {fontWeight: 650, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  dayCorner: {display: {default: 'block', [STACK]: 'none'}, fontFamily: POSTER, fontSize: 25, lineHeight: '28px', fontWeight: 750, letterSpacing: '-0.005em'},
  dayHours: {display: {default: 'block', [STACK]: 'none'}, fontSize: 16, textAlign: 'end'},
  map: {display: 'block', width: '100%', height: 'auto', borderRadius: 14, backgroundColor: 'var(--cv-city)'},
  pinText: {fontSize: {default: 16, [PHONE]: 23}},
  mapText: {fontSize: {default: 16, [PHONE]: 25}},
  drive: {transitionProperty: 'transform', transitionDuration: {default: '900ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.1, 1)'},
  where: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'}, gap: 16, alignItems: 'center', marginBlockStart: 18, minHeight: 78},

  // ---- the menu ----
  menuTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 24, alignItems: 'end'},
  heat: {display: 'grid', gap: 6},
  heatHead: {display: 'flex', justifyContent: 'space-between', fontWeight: 650},
  tacos: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 40, [PHONE]: 18}, rowGap: {default: 44, [PHONE]: 32}, marginBlockStart: {default: 40, [PHONE]: 28}},
  taco: {transitionProperty: 'opacity, transform', transitionDuration: {default: '220ms', [REDUCED]: '0ms'}},
  tacoOff: {opacity: 0.22, transform: 'scale(0.96)'},
  tacoArt: {display: 'block', width: '100%', height: 'auto'},
  tacoHead: {display: 'flex', justifyContent: 'space-between', gap: 10, marginBlockStart: 10, fontFamily: POSTER, fontSize: {default: 34, [PHONE]: 27}, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.015em', textTransform: 'uppercase'},
  tacoText: {marginBlockStart: 6, fontSize: {default: 17, [PHONE]: 16}, lineHeight: '23px', color: 'var(--color-text-secondary)'},
  flames: {display: 'inline-flex', gap: 1, marginBlockStart: 6, color: 'var(--color-text-accent)', minHeight: 20},
  aguas: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, marginBlockStart: {default: 72, [PHONE]: 52}, borderRadius: 14, overflow: 'hidden', backgroundColor: 'var(--cv-lime)'},
  agua: {display: 'grid', justifyItems: 'center', paddingBlockStart: 26, paddingBlockEnd: 24, textAlign: 'center'},
  jar: {display: 'block', width: 108, height: 'auto'},

  // ---- the quote ----
  quote: {marginBlockStart: {default: 112, [PHONE]: 72}, paddingBlock: {default: 96, [PHONE]: 60}, backgroundColor: 'var(--cv-lime)', scrollMarginTop: 0},
  quoteSub: {color: 'inherit'},
  build: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 230px 390px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 44, rowGap: 32, marginBlockStart: {default: 44, [PHONE]: 30}, alignItems: 'end'},
  asks: {display: 'grid', gap: 30, alignSelf: 'start'},
  ask: {display: 'grid', gap: 10},
  askHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontWeight: 700},
  guests: {fontFamily: POSTER, fontSize: 52, lineHeight: 0.9, fontWeight: 800, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 8},
  chip: {
    height: 46,
    paddingInline: 18,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-text-primary)',
    borderRadius: 23,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-neutral)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  chipOn: {backgroundColor: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}, color: 'var(--color-background-body)'},
  spit: {display: {default: 'block', [STACK]: 'none'}, width: '100%', height: 'auto'},
  meat: {transitionProperty: 'transform', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 1.2, 0.4, 1)'},
  receipt: {position: 'relative', display: 'grid', gap: 14, paddingBlock: 28, paddingInline: 26, backgroundColor: 'var(--cv-paper)', color: '#10291C', boxShadow: '0 24px 50px -24px rgba(6, 40, 20, 0.5)'},
  receiptHead: {fontFamily: POSTER, fontSize: 30, lineHeight: 1, fontWeight: 800, textTransform: 'uppercase'},
  line: {display: 'flex', justifyContent: 'space-between', gap: 14, fontVariantNumeric: 'tabular-nums'},
  cut: {height: 0, borderWidth: 0, borderBlockStartWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(16, 41, 28, 0.35)', margin: 0},
  total: {display: 'flex', justifyContent: 'space-between', alignItems: 'end', fontFamily: POSTER, fontSize: 62, lineHeight: 0.85, fontWeight: 800, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  each: {paddingBlockEnd: 2, fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '22px', fontWeight: 550, letterSpacing: 0, textAlign: 'end'},
  footer: {paddingBlock: 40, backgroundColor: 'var(--cv-truck-deep)', color: '#EFFBDD'},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14},
});

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ============= THE TRUCK =============

const FLAG_PAINT = ['#EF3E78', '#FFB000', '#FFFFFF', '#1FA7C9', '#F0652F'];

/** A cut-paper flag, 84 wide. */
function Flag({x, y, paint}: {x: number; y: number; paint: string}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <g {...stylex.props(s.flags)}>
        <path fillRule="evenodd" d="M0 0h84v52l-14 12-14-12-14 12-14-12-14 12L0 52ZM42 14l8 10-8 10-8-10ZM18 16a6 6 0 1 0 .1 0ZM66 16a6 6 0 1 0 .1 0ZM16 36h12v6H16ZM56 36h12v6H56Z" fill={paint} />
      </g>
    </g>
  );
}

function Truck({isPhone}: {isPhone: boolean}) {
  return (
    <svg viewBox={isPhone ? '470 0 640 500' : '0 0 1440 490'} preserveAspectRatio="xMidYMax slice" role="img" aria-label="The green taco truck parked at the curb with its window open, somebody ordering" {...stylex.props(s.scene)}>
      <defs>
        <linearGradient id="cv-in" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9A6" />
          <stop offset="1" stopColor="#FFB85A" />
        </linearGradient>
        <radialGradient id="cv-pool">
          <stop offset="0" stopColor="var(--cv-lamp)" />
          <stop offset="1" stopColor="rgba(255, 226, 130, 0)" />
        </radialGradient>
      </defs>
      <path d="M0 330c160-90 300-60 420-20 180-110 380-90 520-10 170-80 340-50 500 10v190H0Z" fill="var(--cv-lime-deep)" />
      <path d="M60 420v-96h70v96ZM150 420V286h86v134ZM1246 420V270h92v150ZM1354 420v-90h86v90Z" fill="var(--cv-hill)" />
      <g fill="var(--cv-bulb)" opacity="0.75">
        <path d="M168 304h16v18h-16ZM200 304h16v18h-16ZM168 340h16v18h-16ZM200 340h16v18h-16ZM76 342h14v16H76ZM102 342h14v16h-14ZM1264 292h18v20h-18ZM1300 292h18v20h-18ZM1264 332h18v20h-18ZM1300 332h18v20h-18ZM1372 350h16v16h-16Z" />
      </g>
      <rect y="418" width="1440" height="30" fill="var(--cv-walk)" />
      <rect y="446" width="1440" height="50" fill="var(--cv-road)" />
      <path d="M0 474h1440" stroke="#FFB000" strokeWidth="5" strokeDasharray="60 44" />
      <ellipse cx="720" cy="420" rx="560" ry="70" fill="url(#cv-pool)" />

      {/* the flags */}
      <path d="M0 26q360 70 720 34t720-30" stroke="var(--color-text-primary)" strokeWidth="2.500" fill="none" opacity="0.6" />
      {Array.from({length: 15}, (_, i) => {
        const x = i * 98 + 4;
        const part = (x + 42) / 1440;
        const y = part < 0.5 ? 26 + 76 * part * 2 * (1 - part * 2) * 0.96 + 34 * part * 2 : 60 - 62 * (part - 0.5) + 6 * Math.sin((part - 0.5) * 6.2);
        return <Flag key={i} x={x} y={Math.round(y)} paint={FLAG_PAINT[i % 5]} />;
      })}

      {/* the truck */}
      <ellipse cx="730" cy="448" rx="450" ry="13" fill="#000000" opacity="0.28" />
      <path d="M330 424V164c0-16 10-26 26-26h596v286Z" fill="var(--cv-truck)" />
      <path d="M952 200h96c14 0 24 6 32 18l54 84c22 8 34 20 34 42v80H952Z" fill="var(--cv-truck)" />
      <path d="M976 222h64c8 0 14 4 18 10l42 68H976Z" fill="#CFEFF5" />
      <path d="M992 222h28l-44 62v-30Z" fill="#FFFFFF" opacity="0.7" />
      <path d="M952 216v208M976 322h30" stroke="var(--cv-truck-deep)" strokeWidth="5" strokeLinecap="round" />
      <rect x="1142" y="342" width="28" height="26" rx="8" fill="#FFF3B8" />
      <rect x="1080" y="394" width="98" height="26" rx="8" fill="#EDEFE6" />
      <path d="M330 372h622v52H330ZM952 372h216v22H952Z" fill="#EF3E78" />
      <path d="M330 366h836" stroke="#FFB000" strokeWidth="7" />
      <path d="M330 156h622" stroke="var(--cv-truck-deep)" strokeWidth="8" opacity="0.6" />
      <path d="M430 138v-26h70v26ZM446 112v-18h38v18Z" fill="var(--cv-truck-deep)" />

      {/* the name */}
      <text x="352" y="222" fontFamily={POSTER} textLength="118" lengthAdjust="spacingAndGlyphs" fontSize="60" fontWeight="800" fill="#FFF7D6" letterSpacing="-1.500">
        CALLE
      </text>
      <text x="352" y="276" fontFamily={POSTER} textLength="118" lengthAdjust="spacingAndGlyphs" fontSize="60" fontWeight="800" fill="#FFB000" letterSpacing="-1.500">
        VERDE
      </text>
      <g transform="translate(424 328) scale(0.42)">
        <TacoShape taco={TACOS[0]} />
      </g>

      {/* the window */}
      <rect x="534" y="188" width="370" height="146" rx="4" fill="url(#cv-in)" />
      <path d="M548 206h110v6H548ZM548 240h110v6H548Z" fill="#A65A1E" />
      <path d="M556 206v-14h14v14ZM580 206v-16h12v16ZM602 206v-12h18v12ZM630 206v-15h13v15ZM558 240v-16h16v16ZM584 240v-12h20v12ZM616 240v-17h12v17Z" fill="#C1451F" />
      <g transform="translate(862 334)">
        <path d="M0 0v-130" stroke="#7E8A80" strokeWidth="6" />
        <path d="M-20-18c-10-44-12-74 0-88h40c12 14 10 44 0 88-10 8-30 8-40 0Z" fill="#C2482A" />
        <path d="M-24-88h48M-26-70h52M-25-52h50M-22-34h44" stroke="#8E2F1B" strokeWidth="4" />
        <circle cy="-116" r="13" fill="#FFB000" />
        <path d="M-7-126l3-14 4 10 5-12 1 15Z" fill="#3F7A2C" />
      </g>
      <g transform="translate(742 334)">
        <path d="M-48 0c0-46 16-64 48-66 32 2 48 20 48 66Z" fill="#FFFFFF" />
        <path d="M-24 0v-42h48V0Z" fill="#EF3E78" />
        <path d="M-10-80h20v22h-20Z" fill="#A8693F" />
        <path d="M-25-104c0-22 10-32 25-32s25 10 25 32-10 34-25 34-25-12-25-34Z" fill="#C28455" />
        <path d="M-30-112c0-24 14-34 30-34s30 10 30 34c-20-8-40-8-60 0Z" fill="#0B4B2D" />
        <path d="M-34-112c20-10 48-10 68 0l-4 6c-18-8-42-8-60 0Z" fill="#FFB000" />
        <circle cx="-9" cy="-98" r="2.800" fill="#22120B" />
        <circle cx="9" cy="-98" r="2.800" fill="#22120B" />
        <path d="M-10-86c6-5 14-5 20 0-6 4-14 4-20 0Z" fill="#22120B" />
      </g>
      <path d="M520 332h398v16H520Z" fill="#EDEFE6" />
      <path d="M520 348h398v5H520Z" fill="#000000" opacity="0.2" />
      <g transform="translate(616 330) scale(0.26)">
        <TacoShape taco={TACOS[4]} />
      </g>
      <g transform="translate(672 330) scale(0.26)">
        <TacoShape taco={TACOS[0]} />
      </g>
      <path d="M640 304c-6-12 8-16 0-30M690 304c-6-12 8-16 0-30" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" fill="none" {...stylex.props(s.steam)} />
      {/* the raised hatch */}
      <path d="M534 188h370l46-62H488Z" fill="#EF3E78" />
      <path d="M580.250 188h46.250l3.500-62h-57.800ZM672.750 188H719V126h-55ZM765.250 188h46.250l12-62h-57.800ZM857.750 188H904l46-62h-60Z" fill="#FFFFFF" />
      <path d="M488 126h462v9H488Z" fill="#000000" opacity="0.15" />

      {/* wheels */}
      {[446, 1040].map(x => (
        <g key={x} transform={\`translate(\${x} 416)\`}>
          <circle r="42" fill="#14211A" />
          <circle r="20" fill="#EDEFE6" />
          <circle r="7" fill="#14211A" />
        </g>
      ))}

      {/* somebody ordering, and their dog */}
      <g transform="translate(980 442)">
        <path d="M-20 0v-90h40V0H6l-4-60h-4l-4 60Z" fill="#28407A" />
        <path d="M-30-84c-4-54 8-76 32-78 24 2 32 24 30 78Z" fill="#FFB000" />
        <path d="M-22-140l-52 0" stroke="#FFB000" strokeWidth="17" strokeLinecap="round" />
        <circle cx="-80" cy="-141" r="8" fill="#6B3F27" />
        <path d="M-8-176h18v20H-8Z" fill="#5C341F" />
        <circle cx="0" cy="-194" r="24" fill="#6B3F27" />
        <path d="M-20-206c-2-22 40-30 48-2 4 16 0 34-10 40-2-18-8-28-14-34-10 0-18 0-24-4Z" fill="#17100D" />
        <circle cx="-13" cy="-194" r="2.800" fill="#17100D" />
      </g>
      <g transform="translate(1066 442)">
        <path d="M-26-10c-2-26 4-38 20-38h38c14 0 18 8 18 20V0H40v-18H-6V0h-14Z" fill="#8A5A34" />
        <path d="M-40-52c0-14 10-20 22-20s18 8 18 20-8 18-20 18c-8 0-20-6-20-18Z" fill="#A06B40" />
        <path d="M-14-72l8-14 10 18ZM50-28c10-4 14-14 10-24" fill="#6E4526" stroke="#8A5A34" strokeWidth="3" />
        <circle cx="-26" cy="-56" r="2.800" fill="#17100D" />
        <circle cx="-40" cy="-50" r="4" fill="#17100D" />
      </g>
      <g transform="translate(400 442)">
        <path d="M-34 0l10-86h48l10 86Z" fill="#7A4A22" />
        <path d="M-20-10l7-66h26l7 66Z" fill="#14342A" />
        <path d="M-8-62h16M-10-48h20M-11-34h22M-12-20h16" stroke="#EFFBDD" strokeWidth="3.500" strokeLinecap="round" />
      </g>
    </svg>
  );
}

// ============= TACOS =============

/** One taco from the side, 200 wide, sitting on y 0. */
function TacoShape({taco}: {taco: Filling}) {
  const [main, dark, sauce] = taco.paint;
  return (
    <g>
      <path d="M-98-6C-98-70-56-108 6-108S104-66 104-6c-30 10-172 10-202 0Z" fill="#E2AE55" />
      <g fill={main}>
        <circle cx="-66" cy="-64" r="20" />
        <circle cx="-38" cy="-88" r="22" />
        <circle cx="-4" cy="-98" r="23" />
        <circle cx="32" cy="-94" r="22" />
        <circle cx="62" cy="-74" r="21" />
        <circle cx="82" cy="-46" r="16" />
      </g>
      <g fill={dark}>
        <circle cx="-52" cy="-70" r="9" />
        <circle cx="-20" cy="-92" r="10" />
        <circle cx="18" cy="-100" r="8" />
        <circle cx="48" cy="-82" r="10" />
        <circle cx="74" cy="-56" r="7" />
      </g>
      <path d="M-70-74c12-12 18 4 32-20 14 12 20-14 36-4 14-12 22 6 34-2 12 4 14 18 30 18" stroke={sauce} strokeWidth="7" strokeLinecap="round" fill="none" />
      {taco.top === 'pineapple' && (
        <g fill="#FFC531" stroke="#B4631A" strokeWidth="2.500" strokeLinejoin="round">
          <path d="M-34-104l22-14 8 20-20 6ZM14-120l24 6-8 20-20-6ZM52-98l20 6-8 18-18-8Z" />
        </g>
      )}
      {taco.top === 'onion' && (
        <g>
          <path d="M-46-98h10v10h-10ZM-16-116h10v10h-10ZM12-108h9v9h-9ZM36-112h10v10H36ZM60-90h10v10H60Z" fill="#FFFDF2" />
          <path d="M-28-108q6-10 14-4M24-118q8-6 12 2M48-100q8-6 12 2" stroke="#3E8F3A" strokeWidth="6" strokeLinecap="round" fill="none" />
        </g>
      )}
      {taco.top === 'cabbage' && <path d="M-56-86q10-20 18-6t20-14q6 16 18-2t22 4q8-12 18 6t22 6" stroke="#B05BA6" strokeWidth="8" strokeLinecap="round" fill="none" />}
      {taco.top === 'cheese' && <path d="M-44-96l14-6M-22-108l14 4M4-114l14-4M26-108l14 6M48-94l12 8M-8-94l12 4M18-92l14-4" stroke="#FFFBE8" strokeWidth="7" strokeLinecap="round" />}
      {taco.top === 'avocado' && (
        <g>
          <path d="M-44-90c6-22 22-28 38-24-4 16-18 28-38 24ZM18-102c12-18 30-18 44-8-10 14-28 18-44 8Z" fill="#B7D964" stroke="#3F6B22" strokeWidth="4" />
        </g>
      )}
      {taco.top === 'radish' && (
        <g fill="#FFF6F8" stroke="#E23A6E" strokeWidth="4">
          <circle cx="-30" cy="-102" r="12" />
          <circle cx="6" cy="-116" r="12" />
          <circle cx="44" cy="-100" r="12" />
        </g>
      )}
      <path d="M-104 0C-104-58-64-86-8-86S92-56 92 0c-34 8-162 8-196 0Z" fill="#F6CE7B" />
      <path d="M-104 0C-104-58-64-86-8-86S92-56 92 0" fill="none" stroke="#FFE3A3" strokeWidth="5" />
      <g fill="#C98630" opacity="0.7">
        <ellipse cx="-56" cy="-34" rx="11" ry="7" />
        <ellipse cx="-14" cy="-56" rx="9" ry="6" />
        <ellipse cx="22" cy="-28" rx="12" ry="7" />
        <ellipse cx="60" cy="-42" rx="8" ry="6" />
        <ellipse cx="-22" cy="-16" rx="8" ry="5" />
      </g>
    </g>
  );
}

function Tacos() {
  const [most, setMost] = useState(4);
  return (
    <>
      <div {...stylex.props(s.menuTop)}>
        <div>
          <h2 {...stylex.props(s.h2)}>Six tacos, that is it</h2>
          <p {...stylex.props(s.sub)}>Corn tortillas pressed on the truck. If you cannot choose, say “surprise me” and mean it.</p>
        </div>
        <div {...stylex.props(s.heat)}>
          <div {...stylex.props(s.heatHead)}>
            <span>How hot can you go?</span>
            <span aria-live="polite" {...stylex.props(s.pink)}>
              {HEAT[most]}
            </span>
          </div>
          <Slider label="How hot can you go" isLabelHidden valueDisplay="none" min={0} max={4} step={1} value={most} onChange={(value: number) => setMost(value)} formatValue={value => HEAT[value]} />
        </div>
      </div>
      <div {...stylex.props(s.tacos)}>
        {TACOS.map(taco => {
          const isOff = taco.heat > most;
          return (
            <article key={taco.id} aria-hidden={isOff} {...stylex.props(s.taco, isOff && s.tacoOff)}>
              <svg viewBox="-116 -136 236 156" aria-hidden {...stylex.props(s.tacoArt)}>
                <ellipse cx="0" cy="6" rx="104" ry="10" fill="#000000" opacity="0.13" />
                <TacoShape taco={taco} />
              </svg>
              <div {...stylex.props(s.tacoHead)}>
                <span>{taco.name}</span>
                <span>{taco.price.toFixed(2)}</span>
              </div>
              <div {...stylex.props(s.tacoText)}>{taco.text}</div>
              <span {...stylex.props(s.flames)}>
                {Array.from({length: taco.heat}, (_, i) => (
                  <Icon key={i} icon={FlameIcon} size="sm" color="inherit" label={i === 0 ? HEAT[taco.heat] : undefined} />
                ))}
                {taco.isVeg && <Icon icon={LeafIcon} size="sm" color="green" label="Vegetarian" />}
              </span>
            </article>
          );
        })}
      </div>
      <div {...stylex.props(s.aguas)}>
        {AGUAS.map(agua => (
          <div key={agua.id} {...stylex.props(s.agua)}>
            <svg viewBox="0 0 108 150" aria-hidden {...stylex.props(s.jar)}>
              <ellipse cx="54" cy="140" rx="44" ry="7" fill="#000000" opacity="0.14" />
              <path d="M16 40c-6 10-8 18-8 30v54c0 10 6 16 16 16h60c10 0 16-6 16-16V70c0-12-2-20-8-30Z" fill="#FFFFFF" opacity="0.55" />
              <path d="M9 66q22-10 45 0t45 0v58c0 10-6 15-15 15H24c-9 0-15-5-15-15Z" fill={agua.paint} />
              <g fill={agua.bits} opacity="0.75">
                <circle cx="30" cy="92" r="6" />
                <circle cx="66" cy="84" r="5" />
                <circle cx="80" cy="108" r="7" />
                <circle cx="46" cy="116" r="5" />
              </g>
              <path d="M34 58h22v18H34ZM62 54h20v18H62Z" fill="#FFFFFF" opacity="0.6" />
              <path d="M20 78v44" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.6" />
              <rect x="14" y="26" width="80" height="16" rx="5" fill="#FFB000" />
              <path d="M70 26L88 0" stroke="#EF3E78" strokeWidth="7" strokeLinecap="round" />
            </svg>
            <div {...stylex.props(s.tacoHead)}>{agua.name}</div>
            <div>{agua.text}</div>
          </div>
        ))}
      </div>
    </>
  );
}

// ============= THE WEEK =============

function CityMap({stop, onPick}: {stop: Stop; onPick: (id: string) => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  return (
    <svg viewBox="0 0 660 480" role="group" aria-label="The city, with this week’s seven stops" {...stylex.props(s.map)}>
      <path d="M0 300c60 20 90 60 80 180H0Z" fill="var(--cv-water)" />
      <path d="M0 300c60 20 90 60 80 180" fill="none" stroke="var(--cv-street)" strokeWidth="5" />
      <path d="M146 60h132v104H146Z" fill="var(--cv-park)" />
      <g fill="#4E9A3E">
        {[
          [164, 80],
          [262, 84],
          [166, 146],
          [258, 146],
          [238, 70],
        ].map(([x, y]) => (
          <circle key={\`\${x}\${y}\`} cx={x} cy={y} r="11" />
        ))}
      </g>
      <g stroke="var(--cv-street)" strokeWidth="17" fill="none">
        <path d="M0 30L660 74M0 178l660 34M70 276l590 26M88 398l572 30M126 0l-14 480M308 0l22 480M448 0l28 480M590 0l18 480" />
      </g>
      <path d="M0 226C160 250 260 190 380 250s180 60 280 20" fill="none" stroke="var(--cv-water)" strokeWidth="13" />
      <g fill="var(--color-text-secondary)" {...stylex.props(s.mapText)}>
        <text transform="translate(20 194) rotate(3)">Pine</text>
        <text transform="translate(500 88) rotate(3)">Market</text>
        <text transform="translate(110 322) rotate(3)">Harbor Road</text>
        <text transform="translate(606 330) rotate(88)">12th</text>
        <text transform="translate(318 360) rotate(88)">5th</text>
      </g>
      {STOPS.map(item => {
        const isOn = item.id === stop.id;
        return (
          <g key={item.id} role="button" tabIndex={0} aria-pressed={isOn} aria-label={\`\${item.day}, \${item.corner}\`} style={{cursor: 'pointer'}} onClick={() => onPick(item.id)} onKeyDown={event => event.key === 'Enter' && onPick(item.id)}>
            <circle cx={item.x} cy={item.y} r="30" fill="transparent" />
            <circle cx={item.x} cy={item.y} r={isOn ? 10 : isPhone ? 29 : 21} fill={isOn ? 'var(--color-accent)' : 'var(--color-text-primary)'} />
            {!isOn && (
              <text x={item.x} y={item.y + 6} textAnchor="middle" fontWeight="700" fill="var(--color-background-body)" {...stylex.props(s.pinText)}>
                {item.short.slice(0, 3)}
              </text>
            )}
          </g>
        );
      })}
      <g style={{transform: \`translate(\${stop.x}px, \${stop.y}px)\`, pointerEvents: 'none'}} {...stylex.props(s.drive)}>
        <path d="M0-4l-13-18h26Z" fill="var(--color-accent)" />
        <rect x="-74" y="-96" width="148" height="76" rx="14" fill="var(--color-accent)" />
        <g transform="translate(-52 -84)">
          <path d="M0 40V8c0-5 3-8 8-8h58v40Z" fill="#0B7A48" />
          <path d="M66 12h18l14 16c6 2 8 5 8 9v7H66Z" fill="#0B7A48" />
          <path d="M70 16h12l9 12H70Z" fill="#CFEFF5" />
          <path d="M0 34h106v8H0Z" fill="#FFB000" />
          <rect x="20" y="10" width="36" height="16" fill="#FFE9A6" />
          <path d="M20 10h36l4-8H16Z" fill="#FFFFFF" />
          <circle cx="20" cy="44" r="8" fill="#14211A" />
          <circle cx="84" cy="44" r="8" fill="#14211A" />
        </g>
      </g>
    </svg>
  );
}

// ============= THE QUOTE =============

function Spit({guests}: {guests: number}) {
  const grow = 0.42 + ((guests - 20) / 180) * 0.58;
  return (
    <svg viewBox="0 0 230 460" role="img" aria-label={\`A spit of al pastor, sized for \${guests} people\`} {...stylex.props(s.spit)}>
      <ellipse cx="115" cy="444" rx="100" ry="11" fill="#000000" opacity="0.18" />
      <path d="M115 30v390" stroke="#77857B" strokeWidth="9" strokeLinecap="round" />
      <path d="M40 422h150l10 20H30Z" fill="#5C6B61" />
      <g style={{transform: \`translate(115px, 414px) scale(\${grow})\`}} {...stylex.props(s.meat)}>
        <path d="M-46 0c-30-120-60-230-34-300 20-20 140-20 160 0 26 70-4 180-34 300-24 12-68 12-92 0Z" fill="#C2482A" />
        <path d="M-80-292c40 18 120 18 160 0M-90-252c50 18 130 18 180 0M-90-210c50 18 130 18 180 0M-84-166c46 18 122 18 168 0M-75-122c40 16 110 16 150 0M-64-78c36 14 92 14 128 0M-54-36c30 12 78 12 108 0" stroke="#8E2F1B" strokeWidth="9" fill="none" strokeLinecap="round" />
        <path d="M-58-270c-14 60 0 140 20 220" stroke="#F0814F" strokeWidth="12" strokeLinecap="round" fill="none" opacity="0.8" />
        <path d="M-34-312c-6-44 10-60 34-60s40 16 34 60Z" fill="#FFB000" />
        <path d="M-28-350l56 34M28-350l-56 34M-10-370l40 26M10-370l-40 26" stroke="#C97B13" strokeWidth="4" />
        <path d="M-22-368c-10-18-8-30-2-40 6 8 10 14 14 24 0-16 4-28 10-36 6 8 10 20 10 36 4-10 8-16 14-24 6 10 8 22-2 40Z" fill="#3F7A2C" />
      </g>
    </svg>
  );
}

function Quote() {
  const [guests, setGuests] = useState(80);
  const [picks, setPicks] = useState(['pastor', 'hongos', 'pescado']);
  const [each, setEach] = useState('3');
  const [hours, setHours] = useState('3');
  const [extras, setExtras] = useState(['aguas']);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);

  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter(item => item !== id) : [...list, id]);
  const food = guests * Number(each) * PER_TACO;
  const truck = Number(hours) * TRUCK_HOUR;
  const added = EXTRAS.filter(extra => extras.includes(extra.id));
  const total = food + truck + added.reduce((sum, extra) => sum + extra.each * guests, 0);
  const tortillas = Math.ceil((guests * Number(each) * 1.1) / 10) * 10;
  const send = () => {
    if (/^\\S+@\\S+\\.\\S+$/.test(email)) setSent(true);
    else setError('We need an email to send this to');
  };

  return (
    <div {...stylex.props(s.build)}>
      <div {...stylex.props(s.asks)}>
        <div {...stylex.props(s.ask)}>
          <div {...stylex.props(s.askHead)}>
            <span>Hungry people</span>
            <span {...stylex.props(s.guests)}>{guests}</span>
          </div>
          <Slider label="Hungry people" isLabelHidden valueDisplay="none" min={20} max={200} step={5} value={guests} onChange={(value: number) => setGuests(value)} />
        </div>
        <div {...stylex.props(s.ask)}>
          <div {...stylex.props(s.askHead)}>
            <span>Pick up to four tacos</span>
          </div>
          <div role="group" aria-label="Tacos" {...stylex.props(s.chips)}>
            {TACOS.map(taco => {
              const isOn = picks.includes(taco.id);
              return (
                <button key={taco.id} type="button" aria-pressed={isOn} onClick={() => setPicks(now => (isOn ? (now.length > 1 ? flip(now, taco.id) : now) : [...now, taco.id].slice(-4)))} {...stylex.props(s.chip, isOn && s.chipOn)}>
                  {taco.name}
                </button>
              );
            })}
          </div>
        </div>
        <div {...stylex.props(s.ask)}>
          <div {...stylex.props(s.askHead)}>Tacos each</div>
          <SegmentedControl label="Tacos each" size="lg" layout="fill" value={each} onChange={setEach} xstyle={s.segs}>
            <SegmentedControlItem xstyle={s.seg} value="2" label="2, a snack" />
            <SegmentedControlItem xstyle={s.seg} value="3" label="3, a meal" />
            <SegmentedControlItem xstyle={s.seg} value="4" label="4, a party" />
          </SegmentedControl>
        </div>
        <div {...stylex.props(s.ask)}>
          <div {...stylex.props(s.askHead)}>How long we stay</div>
          <SegmentedControl label="How long we stay" size="lg" layout="fill" value={hours} onChange={setHours} xstyle={s.segs}>
            <SegmentedControlItem xstyle={s.seg} value="2" label="2 hours" />
            <SegmentedControlItem xstyle={s.seg} value="3" label="3 hours" />
            <SegmentedControlItem xstyle={s.seg} value="5" label="5 hours" />
          </SegmentedControl>
        </div>
        <div {...stylex.props(s.ask)}>
          {EXTRAS.map(extra => (
            <CheckboxInput key={extra.id} label={extra.name} description={extra.text} value={extras.includes(extra.id)} onChange={() => setExtras(now => flip(now, extra.id))} />
          ))}
        </div>
      </div>
      <Spit guests={guests} />
      <div style={{colorScheme: 'light'}} {...stylex.props(s.receipt)}>
        {isSent ? (
          <div role="status" {...stylex.props(s.ask)}>
            <div {...stylex.props(s.receiptHead)}>It is on its way</div>
            <span>
              We sent {whole(total)} for {guests} people to {email}. Rosa will call about the date, and she will want to talk you into the churros.
            </span>
            <Button variant="secondary" label="Change something" onClick={() => setSent(false)} xstyle={s.tall} />
          </div>
        ) : (
          <>
            <div {...stylex.props(s.receiptHead)}>Your party</div>
            <div {...stylex.props(s.line)}>
              <span>
                {guests * Number(each)} tacos, {picks.length === 1 ? 'one kind' : \`\${picks.length} kinds\`}
              </span>
              <span>{whole(food)}</span>
            </div>
            <div {...stylex.props(s.line)}>
              <span>The truck for {hours} hours</span>
              <span>{whole(truck)}</span>
            </div>
            {added.map(extra => (
              <div key={extra.id} {...stylex.props(s.line)}>
                <span>{extra.name}</span>
                <span>{whole(extra.each * guests)}</span>
              </div>
            ))}
            <hr {...stylex.props(s.cut)} />
            <div aria-live="polite" {...stylex.props(s.total)}>
              <span>{whole(total)}</span>
              <span {...stylex.props(s.each)}>
                \${(total / guests).toFixed(2)}
                <br />a person
              </span>
            </div>
            <span>We will press {tortillas} tortillas. That includes two people on the grill, plates, limes, and taking the trash with us.</span>
            <TextInput
              size="lg"
              type="email"
              label="Email this to"
              value={email}
              onChange={value => {
                setEmail(value);
                setError('');
              }}
              onEnter={send}
              status={error ? {type: 'error', message: error} : undefined}
              width="100%"
              controlXstyle={s.field}
            />
            <Button variant="primary" label="Send me this quote" onClick={send} xstyle={s.tall} />
          </>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

const LINKS = [
  {id: 'cv-week', label: 'This week'},
  {id: 'cv-menu', label: 'Tacos'},
  {id: 'cv-quote', label: 'Catering'},
];

export default function SmbFoodTruckCatering() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [stopId, setStopId] = useState(STOPS[0].id);
  const [copiedId, setCopiedId] = useState('');
  const stop = STOPS.find(item => item.id === stopId) ?? STOPS[0];
  const copy = () => {
    void navigator.clipboard?.writeText(\`\${stop.corner}, \${stop.hours}\`).then(
      () => setCopiedId(stop.id),
      () => setCopiedId(''),
    );
  };
  const headline = stop.corner.length > 11 ? stylex.props(s.h1, s.h1Long) : stylex.props(s.h1);
  const isToday = stop.id === STOPS[0].id;
  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header {...stylex.props(s.hero)}>
        <div {...stylex.props(s.wrap)}>
          <div {...stylex.props(s.bar)}>
            <span {...stylex.props(s.brand)}>Calle Verde Tacos</span>
            <nav aria-label="Main" {...stylex.props(s.links)}>
              {LINKS.map(link => (
                <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.link} />
              ))}
            </nav>
            <Button variant="primary" label="Book us" onClick={() => goTo('cv-quote')} xstyle={s.small} />
            {isPhone && (
              <DropdownMenu
                hasChevron={false}
                button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.link}}
                items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
              />
            )}
          </div>
          <div {...stylex.props(s.heroTop)}>
            <h1 aria-live="polite" {...headline}>
              <span {...stylex.props(s.h1Small)}>{isToday ? 'Right now we are at' : \`On \${stop.day} we will be at\`}</span>
              {stop.corner}
            </h1>
            <div {...stylex.props(s.heroText)}>
              <span>
                <span {...stylex.props(s.strong)}>{stop.hours}.</span> {stop.look}
              </span>
              <div {...stylex.props(s.row)}>
                <Button variant="primary" label="Where to next" onClick={() => goTo('cv-week')} xstyle={s.tall} />
              </div>
            </div>
          </div>
        </div>
        <Truck isPhone={isPhone} />
      </header>

      <main>
        <section id="cv-week" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>A new corner every day</h2>
          <div {...stylex.props(s.week)}>
            <div role="group" aria-label="Day" {...stylex.props(s.days)} data-scroll>
              {STOPS.map(item => {
                const isOn = item.id === stop.id;
                return (
                  <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setStopId(item.id)} {...stylex.props(s.dayRow, isOn && s.dayRowOn)}>
                    <span {...stylex.props(s.dayShort)}>{item.short}</span>
                    <span {...stylex.props(s.dayCorner)}>{item.corner}</span>
                    <span {...stylex.props(s.dayHours)}>{item.hours}</span>
                  </button>
                );
              })}
            </div>
            <div>
              <CityMap stop={stop} onPick={setStopId} />
              <div aria-live="polite" {...stylex.props(s.where)}>
                <span>
                  <span {...stylex.props(s.strong)}>
                    {stop.corner}, {stop.until}.
                  </span>{' '}
                  {stop.look} {stop.only}
                </span>
                <Button variant="secondary" label={copiedId === stop.id ? 'Copied' : 'Copy the corner'} icon={<Icon icon={copiedId === stop.id ? CheckIcon : NavigationIcon} size="sm" color="inherit" />} onClick={copy} xstyle={s.small} />
              </div>
            </div>
          </div>
        </section>

        <section id="cv-menu" {...stylex.props(s.wrap, s.section)}>
          <Tacos />
        </section>

        <section id="cv-quote" {...stylex.props(s.quote)}>
          <div {...stylex.props(s.wrap)}>
            <h2 {...stylex.props(s.h2)}>We will park at your party</h2>
            <p {...stylex.props(s.sub, s.quoteSub)}>Weddings, birthdays, wrap parties, one funeral so far. Slide things around until the number looks right.</p>
            <Quote />
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <span>Calle Verde Tacos, wherever the truck is</span>
          <span>Text “dónde” to 555 0177 and it answers with a corner</span>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};