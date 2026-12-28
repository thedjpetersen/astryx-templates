var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Landscaping, Garden & Lawn Care — the site for Good Dirt, a crew of seven
 * who look after yards in Chattanooga.
 *
 * Frame: LayoutHeader (mark, links, book) | LayoutContent, one scrolling page:
 * one yard in four seasons, the mowing quote, a garden growing up, stone and
 * timber, a walkthrough, footer.
 *
 * The same yard is drawn four ways. Choosing a season swaps its colors, its
 * tree and the list of jobs the crew does then. Lower down, how often they
 * mow is shown as how long the grass gets.
 *
 * Responsive contract:
 * - >=1000px: the season's jobs sit in a row under the yard, quote in two columns.
 * - 641-999px: the quote stacks, stone and timber go two across.
 * - <=640px: the yard crops to the house and tree, everything is one column.
 *
 * Container policy: no cards. Drawings, ruled lists, and one tinted band.
 *
 * Fixture policy: fixed prices and one fixed week in January. No clocks,
 * randomness, or photos. Plants are placed from fixed lists of numbers.
 */

import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

type SeasonId = 'spring' | 'summer' | 'fall' | 'winter';
interface Season {
  id: SeasonId;
  name: string;
  price: number;
  when: string;
  jobs: string[];
  paint: Record<string, string>;
}
/** Each color is day in the light theme and dusk in the dark one. */
const SEASONS: Season[] = [
  {
    id: 'spring',
    name: 'Spring',
    price: 320,
    when: 'March to May',
    jobs: ['Beds edged and fed', 'Winter damage cut out', 'Two inches of fresh mulch', 'First four mows'],
    paint: {sky: 'light-dark(#D6ECEB, #1F3140)', hill: 'light-dark(#B4D6A8, #22423A)', lawn: 'light-dark(#92C663, #2F5F35)', stripe: 'light-dark(#A4D376, #387040)', leaf: 'light-dark(#F3B9C8, #A8667C)', leaf2: 'light-dark(#FAD5DE, #C48297)', bush: 'light-dark(#6FA84C, #2F6638)', bloom: 'light-dark(#E2557B, #E2708F)', bloom2: 'light-dark(#F7D33F, #E8C84A)'},
  },
  {
    id: 'summer',
    name: 'Summer',
    price: 410,
    when: 'June to August',
    jobs: ['Mowed high, so it keeps its water', 'Drip lines checked', 'Hedges cut twice', 'Weeds pulled by hand'],
    paint: {sky: 'light-dark(#BFE3EF, #17293F)', hill: 'light-dark(#8FC08A, #1C3F33)', lawn: 'light-dark(#6CAB48, #265430)', stripe: 'light-dark(#7FBC58, #2F6539)', leaf: 'light-dark(#3F8440, #245B34)', leaf2: 'light-dark(#5BA053, #34764A)', bush: 'light-dark(#357539, #1F5230)', bloom: 'light-dark(#F07F2B, #EE8E45)', bloom2: 'light-dark(#F9C22E, #EDBE45)'},
  },
  {
    id: 'fall',
    name: 'Fall',
    price: 380,
    when: 'September to November',
    jobs: ['Leaves gone every week', 'Lawn aired and reseeded', 'Three hundred bulbs in', 'Gutters, while we have the ladder'],
    paint: {sky: 'light-dark(#F4E2C3, #2B2636)', hill: 'light-dark(#D9B878, #3E3A32)', lawn: 'light-dark(#A5AE55, #474F2B)', stripe: 'light-dark(#B5BD65, #535C33)', leaf: 'light-dark(#D9702A, #A9552A)', leaf2: 'light-dark(#EE9B3C, #C9763A)', bush: 'light-dark(#8D8B3A, #4C5229)', bloom: 'light-dark(#B23A2E, #C65445)', bloom2: 'light-dark(#7D4E8A, #9C6BAA)'},
  },
  {
    id: 'winter',
    name: 'Winter',
    price: 190,
    when: 'December to February',
    jobs: ['Trees pruned while they sleep', 'Walks cleared by eight', 'Beds covered', 'Spring drawn up on paper'],
    paint: {sky: 'light-dark(#DDE4EC, #1B2433)', hill: 'light-dark(#C3D0D3, #2A3A44)', lawn: 'light-dark(#EDF2F3, #55656F)', stripe: 'light-dark(#F9FBFB, #61727C)', leaf: 'transparent', leaf2: 'transparent', bush: 'light-dark(#6C8C78, #35564A)', bloom: 'light-dark(#B8322C, #D25248)', bloom2: 'light-dark(#B8322C, #D25248)'},
  },
];

const OFTEN = [
  {id: 'week', name: 'Weekly', visits: 4, times: 1, inches: '3 inches', note: 'It never looks like it needs it.'},
  {id: 'two', name: 'Every 2 weeks', visits: 2, times: 1.14, inches: '5 inches', note: 'What most of our customers do.'},
  {id: 'month', name: 'Monthly', visits: 1, times: 1.45, inches: '9 inches', note: 'The first pass is slow. Good for the bees, though.'},
];
interface Extra {
  id: 'edges' | 'hedge' | 'feed';
  name: string;
  text: string;
  price: number;
}
const EXTRAS: Extra[] = [
  {id: 'edges', name: 'Edges and beds', text: 'Clean lines, clippings swept off the walk', price: 12},
  {id: 'hedge', name: 'Hedges', text: 'Up to 60 feet, twice a year', price: 18},
  {id: 'feed', name: 'Feed the lawn', text: 'Compost tea, safe for dogs the same day', price: 9},
];

const STAGES = [
  {id: 'before', name: 'Before', title: 'What we were given', text: 'Compacted clay, a chain fence, and a chair somebody loved once.'},
  {id: 'one', name: 'Day one', title: 'The day we left', text: 'Four tons of soil, a cedar fence, and plants small enough to look like a mistake.'},
  {id: 'first', name: 'First summer', title: 'Eleven months later', text: 'The grasses fill in first. The coneflowers bring the finches.'},
  {id: 'third', name: 'Third summer', title: 'What we drew', text: 'The birch gives shade at four o’clock. We come twice a year now, mostly to look.'},
];
const SCALE = [0, 0.26, 0.64, 1];

type BuildId = 'patio' | 'beds' | 'path' | 'wall';
const BUILDS: {id: BuildId; name: string; text: string; from: number; days: string}[] = [
  {id: 'patio', name: 'A stone patio', text: 'Tennessee bluestone on six inches of gravel. Room for a table and an argument.', from: 6400, days: '5 days'},
  {id: 'beds', name: 'Raised beds', text: 'Three cedar beds, filled, with a lid for the rabbits.', from: 1450, days: '1 day'},
  {id: 'path', name: 'A gravel path', text: 'Steel edges, so it stays where we put it.', from: 1900, days: '2 days'},
  {id: 'wall', name: 'A dry stone wall', text: 'No mortar. It moves with the hill and does not crack.', from: 4800, days: '4 days'},
];

const DAYS = [
  {id: 'tue', label: 'Tue 12', full: 'Tuesday, January 12', open: ['9:00 am', '1:00 pm']},
  {id: 'wed', label: 'Wed 13', full: 'Wednesday, January 13', open: ['11:00 am']},
  {id: 'thu', label: 'Thu 14', full: 'Thursday, January 14', open: ['9:00 am', '11:00 am', '3:00 pm']},
  {id: 'fri', label: 'Fri 15', full: 'Friday, January 15', open: ['1:00 pm', '3:00 pm']},
];
const HOURS = ['9:00 am', '11:00 am', '1:00 pm', '3:00 pm'];

function isOpenAt(dayId: string, hour: string) {
  return DAYS.some(day => day.id === dayId && day.open.includes(hour));
}
const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#2F5A2A, #B9DB84)',
  '--color-text-accent': 'light-dark(#2F5A2A, #C3E191)',
  '--color-on-accent': 'light-dark(#FBFDF3, #17240F)',
  '--color-accent-muted': 'light-dark(rgba(47, 90, 42, 0.1), rgba(185, 219, 132, 0.15))',
  '--color-neutral': 'light-dark(rgba(35, 43, 26, 0.08), rgba(235, 240, 222, 0.12))',
  '--color-background-body': 'light-dark(#FCFCF6, #141811)',
  '--color-background-surface': 'light-dark(#FFFFFF, #20261B)',
  '--color-background-card': 'light-dark(#FFFFFF, #20261B)',
  '--color-text-primary': 'light-dark(#232B1A, #EFF2E4)',
  '--color-text-secondary': 'light-dark(#5C654F, #AEB79E)',
  '--color-border': 'light-dark(rgba(35, 43, 26, 0.19), rgba(235, 240, 222, 0.19))',
  '--color-track': 'light-dark(rgba(35, 43, 26, 0.22), rgba(235, 240, 222, 0.26))',
  '--size-element-md': '40px',
  '--size-element-lg': '48px',
  '--text-label-size': '16px',
  '--text-body-size': '16px',
  '--text-supporting-size': '15px',
  '--gd-house': 'light-dark(#FFFDF5, #4A5148)',
  '--gd-house2': 'light-dark(#EDE7D6, #3E453C)',
  '--gd-roof': 'light-dark(#5A5348, #23271F)',
  '--gd-window': 'light-dark(#A9C8CF, #FFD98A)',
  '--gd-door': 'light-dark(#D9942A, #C9862A)',
  '--gd-trunk': 'light-dark(#6A4A32, #3B2A1E)',
  '--gd-fence': 'light-dark(#FFFFFF, #7C8577)',
  '--gd-stone': 'light-dark(#C9C4B4, #6E7266)',
  '--gd-stone2': 'light-dark(#ADA795, #575B50)',
  '--gd-soil': 'light-dark(#6E4B31, #3A2A1D)',
  '--gd-band': 'light-dark(#EEF1DF, #1C2217)',
  '--gd-cedar': 'light-dark(#C08A54, #8A6139)',
  '--gd-cedar2': 'light-dark(#A87443, #734F2D)',
} as CSSProperties;

const DISPLAY = 'Baskerville, "Libre Baskerville", "Hoefler Text", "Palatino Linotype", Georgia, serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '27px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {borderBlockEndWidth: 0, transitionProperty: 'background-color', transitionDuration: {default: '500ms', [REDUCED]: '0ms'}},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 48, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 25, fontWeight: 700, letterSpacing: '-0.03em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  cta: {paddingInline: 24},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- four seasons ----
  hero: {position: 'relative', height: {default: 610, [PHONE]: 620}, overflow: 'hidden', transitionProperty: 'background-color', transitionDuration: {default: '500ms', [REDUCED]: '0ms'}},
  heroArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  paint: {transitionProperty: 'fill, stroke, opacity', transitionDuration: {default: '500ms', [REDUCED]: '0ms'}},
  heroText: {position: 'relative', paddingBlockStart: {default: 32, [PHONE]: 10}},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 'clamp(58px, 6.2vw, 90px)', [PHONE]: 46}, lineHeight: 1, letterSpacing: '-0.045em', maxWidth: 760, textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 20, [PHONE]: 12}, fontSize: {default: 19, [PHONE]: 17}, lineHeight: 1.5, maxWidth: {default: 400, [PHONE]: 320}, textWrap: 'pretty'},
  season: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 22, alignItems: 'center', paddingBlockStart: 28, paddingBlockEnd: 8},
  jobs: {margin: 0, padding: 0, listStyleType: 'none', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 6},
  job: {display: 'flex', alignItems: 'center', gap: 10},
  seasonPrice: {fontFamily: DISPLAY, fontSize: 44, lineHeight: '48px', letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},

  section: {paddingBlockStart: {default: 116, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 58, [PHONE]: 39}, lineHeight: 1.06, letterSpacing: '-0.042em', textWrap: 'balance'},
  h3: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontSize: 23, lineHeight: '30px', letterSpacing: '-0.025em'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '28px', color: 'var(--color-text-secondary)', maxWidth: 540, textWrap: 'pretty'},
  body: {margin: 0, fontSize: 17, lineHeight: '27px', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- the quote ----
  quote: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 30, marginBlockStart: {default: 40, [PHONE]: 26}, alignItems: 'start'},
  yard: {display: 'block', width: '100%', height: 'auto', borderRadius: 10},
  form: {display: 'grid', gap: 26},
  sizeRow: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBlockEnd: 8},
  big: {fontFamily: DISPLAY, fontSize: 30, lineHeight: '36px', letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  extra: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 16, alignItems: 'center', paddingBlock: 13, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  bill: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 18, alignItems: 'center'},
  total: {fontFamily: DISPLAY, fontSize: 68, lineHeight: 1, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},

  // ---- growing ----
  grow: {marginBlockStart: {default: 116, [PHONE]: 80}, backgroundColor: 'var(--gd-band)'},
  growTop: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', paddingBlockStart: {default: 76, [PHONE]: 48}, paddingBlockEnd: 26},
  garden: {display: 'block', width: '100%', height: {default: 480, [PHONE]: 330}},
  plant: {transitionProperty: 'transform, opacity', transitionDuration: {default: '700ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.25, 0.4, 1)'},
  growText: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 2fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 4, paddingBlock: 26, minHeight: {default: 0, [PHONE]: 130}},

  // ---- stone and timber ----
  builds: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 40, marginBlockStart: {default: 40, [PHONE]: 28}},
  build: {display: 'flex', flexDirection: 'column', alignItems: 'start', gap: 8},
  buildArt: {display: 'block', width: '100%', height: 'auto', marginBlockEnd: 8},
  buildEnd: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%', marginBlockStart: 'auto', paddingBlockStart: 8},

  // ---- the walk ----
  walk: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 30, alignItems: 'start'},
  times: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 8},
  time: {height: 50, padding: 0, borderWidth: 0, borderRadius: 8, font: 'inherit', fontWeight: 550, color: 'inherit', cursor: 'pointer', backgroundColor: 'var(--color-accent-muted)', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  timeOff: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', cursor: 'default', fontWeight: 400},
  timeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  pair: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 14},
  foot: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 32, rowGap: 8, marginBlockStart: {default: 104, [PHONE]: 72}, paddingBlock: 34, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', color: 'var(--color-text-secondary)'},
});

// ============= THE YARD =============

const LEAVES = [[0, -196, 74], [-72, -158, 58], [70, -160, 60], [-40, -232, 52], [42, -236, 54], [-104, -118, 38], [104, -116, 40], [0, -140, 60]];
const LIGHTER = [[-22, -222, 34], [46, -196, 32], [-78, -170, 28], [8, -168, 26], [92, -138, 20]];
const FALLING = [[1010, 150, 0], [1100, 120, 1.4], [1190, 170, 2.6], [1060, 210, 3.8], [1240, 130, 4.8]];
const BED = [[430, 0], [462, 8], [498, -2], [534, 6], [566, 0], [602, 9], [636, 1], [860, 4], [896, -3], [930, 7], [964, 1], [1000, 8]];
const GROUND = [[980, 470], [1040, 500], [1110, 462], [1170, 510], [1230, 476], [1290, 520], [900, 520], [1010, 548], [1350, 482], [1140, 556]];

function Yard({season, isPhone}: {season: Season; isPhone: boolean}) {
  const paint = season.paint;
  const isWinter = season.id === 'winter';
  const isFall = season.id === 'fall';
  return (
    <svg viewBox={isPhone ? '830 0 560 640' : '0 0 1440 610'} preserveAspectRatio="xMidYMax slice" aria-hidden {...stylex.props(s.heroArt)}>
      <path d="M0 400c160-90 330-90 520-40 240 60 420-60 920-10v260H0Z" fill={paint.hill} {...stylex.props(s.paint)} />
      <path d="M-20 440h1480v200H-20Z" fill={paint.lawn} {...stylex.props(s.paint)} />
      <path d="M-20 440h150L-60 640h-90ZM290 440h150L340 640H80ZM600 440h130l20 200H520ZM880 440h130l170 200H930ZM1170 440h150l320 200h-240Z" fill={paint.stripe} {...stylex.props(s.paint)} />

      {/* fence behind */}
      <g fill="var(--gd-fence)">
        {Array.from({length: 21}, (_, i) => (
          <path key={i} d={\`M\${-10 + i * 28} 448v-62l9-10 9 10v62Z\`} />
        ))}
        {Array.from({length: 11}, (_, i) => (
          <path key={i} d={\`M\${1140 + i * 28} 448v-62l9-10 9 10v62Z\`} />
        ))}
        <path d="M-20 400h592v9H-20ZM-20 428h592v9H-20ZM1130 400h330v9h-330ZM1130 428h330v9h-330Z" />
      </g>

      {/* the house */}
      <g transform="translate(150 0)">
      <path d="M420 288h580v164H420Z" fill="var(--gd-house)" />
      <path d="M420 306h580M420 324h580M420 342h580M420 360h580M420 378h580M420 396h580M420 414h580M420 432h580" stroke="var(--gd-house2)" strokeWidth="3" />
      <path d="M836 176h42v48h-42Z" fill="var(--gd-stone2)" />
      <path d="M830 170h54v12h-54Z" fill="var(--gd-stone)" />
      <path d="M392 292 470 214h480l78 78Z" fill="var(--gd-roof)" />
      <path d="M640 294 726 206l86 88v14H640Z" fill="var(--gd-house)" />
      <path d="M626 302 726 196l100 106-14 12-86-92-86 92Z" fill="var(--gd-roof)" />
      <path d="M654 306h144v12H654Z" fill="var(--gd-roof)" />
      <path d="M660 318h12v134h-12ZM780 318h12v134h-12Z" fill="var(--gd-house2)" />
      <path d="M700 338h54v114h-54Z" fill="var(--gd-door)" />
      <path d="M710 348h34v34h-34Z" fill="var(--gd-window)" />
      <circle cx="744" cy="402" r="4" fill="var(--gd-roof)" />
      <circle cx="726" cy="258" r="14" fill="var(--gd-window)" />
      <path d="M470 324h62v74h-62ZM556 324h62v74h-62ZM828 324h62v74h-62ZM912 324h62v74h-62Z" fill="var(--gd-window)" stroke="var(--gd-house2)" strokeWidth="7" />
      <path d="M501 324v74M587 324v74M859 324v74M943 324v74M470 361h62M556 361h62M828 361h62M912 361h62" stroke="var(--gd-house2)" strokeWidth="5" />
      {isWinter && <path d="M392 292 470 214h480l78 78h-54c-20-16-40 2-62-10s-50 6-84-6l-50-48-52-34-54 36-46 46c-30 12-60-6-90 4s-60-8-88 10Z" fill="light-dark(#FFFFFF, #AFBDC6)" />}
      <path d="M650 452h152v10H650Z" fill="var(--gd-stone)" />
      <path d="M688 462h76l28 26H664Z" fill="var(--gd-stone2)" />
      <path d="M676 496h96l12 24H660ZM652 530h140l14 30H632ZM622 572h200l18 50H604Z" fill="var(--gd-stone)" />

      {/* beds along the front */}
      <path d="M414 470c0-24 230-24 238 0ZM834 470c0-24 184-24 190 0Z" fill="var(--gd-soil)" />
      {BED.map((plant, i) => (
        <g key={plant[0]} transform={\`translate(\${plant[0]} \${464 + plant[1] * 0.500})\`}>
          <path d="M-22 4c-4-26 8-42 20-42S26-22 24 4Z" fill={paint.bush} {...stylex.props(s.paint)} />
          <g fill={i % 2 === 0 ? paint.bloom : paint.bloom2} {...stylex.props(s.paint)}>
            {(isWinter ? [[-6, -18, 3], [8, -24, 3], [2, -8, 3]] : [[-12, -20, 7], [2, -34, 8], [14, -18, 7], [0, -12, 6]]).map(dot => (
              <circle key={dot[0]} cx={dot[0]} cy={dot[1]} r={dot[2]} />
            ))}
          </g>
        </g>
      ))}

      </g>

      {/* the tree tells you the month */}
      <g transform="translate(1280 474)">
        <ellipse cx="0" cy="4" rx="120" ry="12" fill="#000" opacity="0.12" />
        <path d="M-15 4c6-60 4-100-2-150h34c-6 50-8 90-2 150ZM-8-120-74-196l10-8 66 66ZM10-110 80-190l-10-10L2-134ZM-4-140-26-250l12-3L8-146Z" fill="var(--gd-trunk)" />
        <path d="M-74-196-84-208M-60-180-66-214M76-186l32-6M62-170l8-40M-22-230l-24-24M-18-236l18-28" stroke="var(--gd-trunk)" strokeWidth="6" strokeLinecap="round" />
        <g fill={paint.leaf} {...stylex.props(s.paint)}>
          {LEAVES.map(leaf => (
            <circle key={leaf.join()} cx={leaf[0]} cy={leaf[1]} r={leaf[2]} />
          ))}
        </g>
        <g fill={paint.leaf2} {...stylex.props(s.paint)}>
          {LIGHTER.map(leaf => (
            <circle key={leaf.join()} cx={leaf[0]} cy={leaf[1]} r={leaf[2]} />
          ))}
        </g>
      </g>
      {!isWinter && season.id !== 'summer' && (
        <g fill={paint.leaf2}>
          {FALLING.map(leaf => (
            <path key={leaf[0]} d="M0-9C8-6 8 6 0 9-8 6-8-6 0-9Z" transform={\`translate(\${leaf[0] + 150} \${leaf[1] + 170})\`} />
          ))}
        </g>
      )}
      {isFall && (
        <g>
          {GROUND.map((leaf, i) => (
            <ellipse key={leaf[0]} cx={leaf[0]} cy={leaf[1]} rx="11" ry="5" transform={\`rotate(\${(i * 37) % 60} \${leaf[0]} \${leaf[1]})\`} fill={i % 2 === 0 ? paint.leaf : paint.leaf2} />
          ))}
          <path d="M1218 548c10-40 40-56 72-56s66 18 76 56Z" fill={paint.leaf} />
          <path d="M1240 548c8-24 26-34 50-34s40 12 48 34Z" fill={paint.leaf2} />
        </g>
      )}

      {/* somebody at work */}
      <g transform={isPhone ? 'translate(1000 570) scale(0.9)' : 'translate(330 562)'}>
        <ellipse cx="50" cy="4" rx="104" ry="9" fill="#000" opacity="0.13" />
        <path d="M-22 0-16-52H16L22 0H6L0-34-6 0Z" fill="#3D4B63" />
        <path d="M-20-48c-4-34 4-56 20-56s24 22 20 56Z" fill={isWinter ? '#A6342C' : '#E7A32F'} />
        <path d="M8-92c16 14 28 22 46 26" stroke={isWinter ? '#A6342C' : '#E7A32F'} strokeWidth="12" strokeLinecap="round" fill="none" />
        <circle cx="2" cy="-120" r="16" fill="#9C6240" />
        <path d="M-24-124c0-4 52-4 52 0ZM-14-126c0-22 32-22 32 0Z" fill={isWinter ? '#33475B' : '#EBD9A8'} />
        {season.id === 'summer' || season.id === 'spring' ? (
          <g>
            <path d="M52-66 96-20" stroke="#33413A" strokeWidth="6" strokeLinecap="round" />
            <path d="M84-28h50c8 0 12 6 12 14v8H78v-10c0-6 2-12 6-12Z" fill="#C2402F" />
            <path d="M96-40h26v14H96Z" fill="#33413A" />
            <circle cx="90" cy="-6" r="9" fill="#33413A" />
            <circle cx="136" cy="-6" r="9" fill="#33413A" />
          </g>
        ) : (
          <g>
            <path d="M40-110 88-4" stroke="#A87443" strokeWidth="6" strokeLinecap="round" />
            {isFall ? <path d="M88-4l-14 6M88-4l-4 10M88-4l6 10M88-4l16 6M74 2l30 2" stroke="#33413A" strokeWidth="4" strokeLinecap="round" /> : <path d="M74-14l28-12 10 30-34 4Z" fill="#33475B" />}
          </g>
        )}
      </g>
    </svg>
  );
}

// ============= THE QUOTE =============

const scatter = (seed: number) => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
const TUFTS = Array.from({length: 66}, (_, i) => [scatter(i + 1), scatter(i + 101)]);

/** Looking down on the lot. The lawn grows with the slider, and the grass with the gap between visits. */
function Lot({feet, often, extras}: {feet: number; often: string; extras: Record<Extra['id'], boolean>}) {
  const grow = 0.44 + ((feet - 2000) / 18000) * 0.56;
  const long = often === 'week' ? 0 : often === 'two' ? 1 : 2;
  const w = 640 * grow;
  const h = 400 * grow;
  const x = 360 - w / 2;
  const y = 230 - h / 2;
  const count = Math.round(w / 40);
  const step = w / count;
  const houseW = 150;
  const houseH = 100;
  return (
    <svg viewBox="0 0 720 460" role="img" aria-label={\`A \${feet.toLocaleString('en-US')} square foot lawn seen from above\`} {...stylex.props(s.yard)}>
      <rect width="720" height="460" fill="var(--gd-band)" />
      <path d="M0 446h720v14H0Z" fill="var(--gd-stone2)" />
      <rect x={x - 12} y={y - 12} width={w + 24} height={h + 24} rx="14" fill="var(--gd-soil)" opacity={extras.edges ? 1 : 0.25} />
      <rect x={x} y={y} width={w} height={h} rx="6" fill={long === 2 ? 'light-dark(#8FA84E, #46582B)' : 'light-dark(#6CAB48, #2B5A34)'} />
      {long < 2 &&
        Array.from({length: Math.ceil(count / 2)}, (_, i) => <rect key={i} x={x + i * 2 * step} y={y} width={Math.min(step, x + w - (x + i * 2 * step))} height={h} fill={extras.feed ? 'light-dark(#7FC455, #37733F)' : 'light-dark(#83BD5C, #33683C)'} opacity={long === 0 ? 1 : 0.55} />)}
      {long > 0 &&
        TUFTS.slice(0, long === 1 ? 34 : 66).map((tuft, i) => {
          const tx = x + 14 + tuft[0] * (w - 28);
          const ty = y + 18 + tuft[1] * (h - 30);
          const size = long === 1 ? 0.7 : 1.15;
          return (
            <g key={i} transform={\`translate(\${tx} \${ty}) scale(\${size})\`}>
              <path d="M0 6C-2-4-8-10-10-14M0 6V-16M0 6c2-10 8-16 11-18" stroke={long === 1 ? 'light-dark(#4F8C38, #5E9A5A)' : 'light-dark(#5F7A2C, #8BA35A)'} strokeWidth="3" fill="none" strokeLinecap="round" />
              {long === 2 && i % 5 === 0 && <circle cx="0" cy="-17" r="4.500" fill="#F7D33F" />}
            </g>
          );
        })}
      {/* hedge */}
      {extras.hedge && (
        <g fill="light-dark(#2F6B35, #1F4E2D)">
          {Array.from({length: Math.floor(w / 24)}, (_, i) => (
            <circle key={i} cx={x + 14 + i * 24} cy={y + 4} r="15" />
          ))}
        </g>
      )}
      {/* house, walk, tree, dog */}
      <path d={\`M\${360 - 12} 230h24v216h-24Z\`} fill="var(--gd-stone)" />
      <rect x={360 - houseW / 2 + 6} y={230 - houseH / 2 + 8} width={houseW} height={houseH} fill="#000" opacity="0.18" />
      <rect x={360 - houseW / 2} y={230 - houseH / 2} width={houseW} height={houseH} fill="var(--gd-roof)" />
      <path d={\`M\${360 - houseW / 2} \${230 - houseH / 2}l40 50-40 50M\${360 + houseW / 2} \${230 - houseH / 2}l-40 50 40 50M\${360 - 35} 230h70\`} stroke="var(--gd-stone2)" strokeWidth="4" fill="none" />
      <rect x="386" y="196" width="18" height="18" fill="var(--gd-stone2)" />
      <g transform={\`translate(\${x + w - 40} \${y + h - 44})\`}>
        <circle cx="5" cy="8" r="34" fill="#000" opacity="0.16" />
        <circle r="34" fill="light-dark(#3F8440, #245B34)" />
        <circle cx="-9" cy="-9" r="17" fill="light-dark(#5BA053, #34764A)" />
      </g>
    </svg>
  );
}

// ============= THE GARDEN THAT GROWS =============

type Kind = 'grass' | 'cone' | 'fern' | 'allium' | 'shrub';
const PLANTS: [number, number, number, Kind][] = [
  [150, 428, 1, 'shrub'], [250, 436, 1.1, 'grass'], [330, 444, 1, 'cone'], [392, 432, 0.9, 'allium'], [470, 446, 1.2, 'grass'], [548, 436, 1, 'cone'], [610, 446, 0.9, 'fern'], [690, 432, 1.1, 'shrub'], [780, 446, 1, 'allium'], [840, 438, 1.2, 'grass'], [905, 446, 1, 'cone'], [1110, 436, 1, 'fern'], [1180, 446, 1.1, 'grass'], [1250, 434, 1, 'cone'], [1320, 444, 1, 'shrub'],
];

const KINDS: Record<Kind, ReactNode> = {
  grass: (
    <g fill="none" strokeLinecap="round">
      <path d="M0 0C-10-60-40-100-62-112M0 0C-6-70-20-130-34-150M0 0C0-80 0-140-2-172M0 0C6-70 22-130 38-150M0 0C10-60 40-96 64-108" stroke="light-dark(#A3B25A, #7E9450)" strokeWidth="6" />
      <path d="M-34-150l-4-24M-2-172v-26M38-150l6-24" stroke="light-dark(#D9A85B, #C79A5A)" strokeWidth="9" />
    </g>
  ),
  cone: (
    <g>
      <path d="M0 0C-4-50-18-80-26-110M0 0C2-60 0-100 2-140M0 0C6-50 22-76 32-98" stroke="light-dark(#4F8C38, #4B8A4B)" strokeWidth="5" fill="none" />
      <path d="M-20 0c-6-20 0-32 20-36 18 4 26 18 20 36Z" fill="light-dark(#4F8C38, #3C7341)" />
      {[[-26, -112], [2, -142], [32, -100]].map(at => (
        <g key={at[0]} transform={\`translate(\${at[0]} \${at[1]})\`}>
          <path d="M-20 10C-22 0-10-6 0-4 10-6 22 0 20 10 14 6 10 14 6 8 2 14-2 14-6 8-10 14-14 6-20 10Z" fill="light-dark(#D45B8C, #D9719B)" />
          <ellipse cy="-6" rx="9" ry="8" fill="light-dark(#B4531D, #C96A33)" />
        </g>
      ))}
    </g>
  ),
  fern: <path d="M0 0C-20-30-52-44-76-40c10 20 40 38 76 40ZM0 0C-14-44-44-76-66-84c0 28 26 66 66 84ZM0 0C-8-56-14-90-4-120 14-94 12-50 0 0ZM0 0c14-44 44-76 66-84 0 28-26 66-66 84ZM0 0c20-30 52-44 76-40-10 20-40 38-76 40Z" fill="light-dark(#5E9A58, #3F7D4B)" />,
  allium: (
    <g>
      <path d="M0 0v-150M0 0c-6-50-20-84-30-104M0 0c-14-6-30-8-40-4M0 0c14-6 30-8 40-4" stroke="light-dark(#4F8C38, #4B8A4B)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cy="-168" r="27" fill="light-dark(#8D66B8, #9C78C4)" />
      <circle cx="-32" cy="-118" r="20" fill="light-dark(#A886CC, #8464AD)" />
      <path d="M-12-176h4M4-184h4M8-164h4M-6-160h4M-38-124h4M-28-112h4" stroke="light-dark(#D9C6EC, #CDB6E6)" strokeWidth="5" strokeLinecap="round" />
    </g>
  ),
  shrub: (
    <g>
      <path d="M-64 0c-10-40 4-70 24-76 6-26 50-34 64-8 30-4 48 34 40 84Z" fill="light-dark(#3F7D42, #2B6139)" />
      <g fill="light-dark(#FDF6E6, #E8DDC4)">
        <circle cx="-30" cy="-56" r="13" />
        <circle cx="6" cy="-76" r="14" />
        <circle cx="38" cy="-50" r="13" />
        <circle cx="-4" cy="-34" r="12" />
        <circle cx="-46" cy="-22" r="10" />
      </g>
    </g>
  ),
};

function Garden({stage}: {stage: number}) {
  const size = SCALE[stage];
  const isBefore = stage === 0;
  return (
    <svg viewBox="0 0 1440 480" preserveAspectRatio="xMidYMax slice" role="img" aria-label={\`The same yard: \${STAGES[stage].name.toLowerCase()}\`} {...stylex.props(s.garden)}>
      <rect width="1440" height="480" fill={isBefore ? 'light-dark(#DDDDCB, #2A2D26)' : 'light-dark(#CFE6EA, #1C2F3A)'} {...stylex.props(s.paint)} />
      <circle cx="1210" cy="92" r="44" fill="light-dark(#FFF1BF, #E8E0BE)" opacity={isBefore ? 0.3 : 1} {...stylex.props(s.paint)} />
      <path d="M0 262c200-50 380-30 560-10s420-60 880-10v240H0Z" fill={isBefore ? 'light-dark(#C5C4A8, #33372C)' : 'light-dark(#A9CC96, #274636)'} {...stylex.props(s.paint)} />

      {isBefore ? (
        <g>
          <path d={Array.from({length: 46}, (_, i) => \`M\${i * 34 - 40} 232l110 110M\${i * 34 + 70} 232l-110 110\`).join('')} stroke="light-dark(#A5A698, #575C50)" strokeWidth="3" />
          <path d="M-20 230h1480M-20 344h1480M60 220v130M340 220v130M620 220v130M900 220v130M1180 220v130" stroke="light-dark(#8D8E80, #6A6F61)" strokeWidth="7" />
        </g>
      ) : (
        <g>
          {Array.from({length: 30}, (_, i) => (
            <rect key={i} x={i * 50 - 10} y={186} width="47" height="180" fill={i % 3 === 1 ? 'var(--gd-cedar2)' : 'var(--gd-cedar)'} />
          ))}
          <path d="M-20 178h1480v12H-20Z" fill="var(--gd-cedar2)" />
        </g>
      )}

      {/* birch */}
      <g transform="translate(1010 420)">
        <g style={{transform: \`scale(\${Math.max(0.001, size)})\`}} {...stylex.props(s.plant)}>
          <path d="M-13 0-7-300h15L13 0Z" fill="light-dark(#F4F1E8, #B9B8AC)" />
          <path d="M-9-60h12M-2-110H9M-8-160h9M0-210h7M-7-250h8" stroke="light-dark(#4B463C, #3A372F)" strokeWidth="5" />
          <path d="M0-140C-30-170-60-180-84-176M2-180c30-26 56-32 78-30" stroke="light-dark(#E4DFD2, #A5A497)" strokeWidth="7" fill="none" />
          {LEAVES.map(leaf => (
            <circle key={leaf.join()} cx={leaf[0] * 1.05} cy={leaf[1] * 1.1 - 50} r={leaf[2] * 0.9} fill="light-dark(#8CBB4F, #4F8347)" />
          ))}
          {LIGHTER.map(leaf => (
            <circle key={leaf.join()} cx={leaf[0]} cy={leaf[1] * 1.1 - 50} r={leaf[2] * 0.9} fill="light-dark(#B3D66F, #6EA35A)" />
          ))}
        </g>
      </g>

      <path d="M-20 414h1480v80H-20Z" fill={isBefore ? 'light-dark(#B79E74, #4B4231)' : 'var(--gd-soil)'} {...stylex.props(s.paint)} />
      {!isBefore && (
        <g>
          <path d="M-20 456c240-18 480-16 740-4s520 4 740-6v60H-20Z" fill="light-dark(#79B653, #2F6239)" />
          <path d="M930 456h170l24 30H904Z" fill="var(--gd-stone)" />
          <path d="M946 466h60v10h-60ZM1020 464h64v12h-64Z" fill="var(--gd-stone2)" opacity="0.6" />
        </g>
      )}
      {isBefore ? (
        <g>
          <path d="M120 420c-6-16-14-22-20-24M124 420c0-20 4-28 10-32M540 420c-4-14-12-20-18-22M546 420c2-18 8-24 14-28M880 424c-6-16-12-20-20-24M1200 420c4-20 10-28 18-32M1194 420c-6-14-12-18-20-20" stroke="light-dark(#8C9150, #76804A)" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M300 436c60-14 150-12 200 2M900 446c70-12 160-8 220 4M620 450c40-8 90-8 130 0" stroke="light-dark(#9C845C, #3B3325)" strokeWidth="6" fill="none" strokeLinecap="round" />
          <g transform="translate(700 420) rotate(-9)">
            <path d="M-46 0 40-86M46 0-40-86" stroke="light-dark(#9AA0A0, #7D8482)" strokeWidth="7" strokeLinecap="round" />
            <path d="M-46-44h84v12h-84ZM-52-116h12v74h-12Z" fill="light-dark(#4E86A0, #3F6D82)" />
            <path d="M-50-112 34-44" stroke="light-dark(#D9E4E6, #A9B8BA)" strokeWidth="5" strokeDasharray="12 10" />
          </g>
          <path d="M330 344h70l-7 78h-56ZM322 332h86v12h-86Z" fill="light-dark(#7E8480, #555B57)" />
          <path d="M1070 400h60v22h-60ZM1080 380h44v20h-44Z" fill="light-dark(#B96F4B, #7D4A32)" />
        </g>
      ) : (
        PLANTS.map(plant => (
          <g key={plant[0]} transform={\`translate(\${plant[0]} \${plant[1]}) scale(\${plant[2]})\`}>
            <g style={{transform: \`scale(\${size})\`}} {...stylex.props(s.plant)}>
              {KINDS[plant[3]]}
            </g>
          </g>
        ))
      )}
      {stage === 3 && (
        <g>
          <path d="M1058 386h120v10h-120ZM1070 396v52M1166 396v52M1058 340h12v50h-12ZM1166 340h12v50h-12ZM1058 350h120v8h-120Z" fill="var(--gd-cedar)" stroke="var(--gd-cedar2)" strokeWidth="3" />
          <path d="M610 250c-10-12-24-10-26 0 2 12 18 14 26 6 8 8 24 6 26-6-2-10-16-12-26 0Z" fill="#F07F2B" />
          <path d="M452 210c12-10 26-6 30 4l14-2-12 8c-6 12-26 12-34 0Z" fill="#F7D33F" />
        </g>
      )}
    </svg>
  );
}

// ============= STONE AND TIMBER =============

const BUILD_ART: Record<BuildId, ReactNode> = {
  patio: (
    <g>
      <path d="M20 128 150 62l130 66-130 68Z" fill="var(--gd-stone2)" />
      <path d="M20 128v16l130 68 130-68v-16l-130 68Z" fill="var(--gd-soil)" />
      <path d="m36 128 48-24 36 14-42 28ZM92 100l56-28 40 20-60 22ZM88 150l42-28 50 14-34 40ZM138 118l58-22 34 18-42 18ZM156 180l36-40 44-6 30-4Z" fill="var(--gd-stone)" />
      <path d="M176 60v66M150 90h54" stroke="#33413A" strokeWidth="6" />
      <ellipse cx="177" cy="88" rx="40" ry="14" fill="var(--gd-cedar)" />
      <path d="M96 98v34M124 98v34M92 84h36v16H92ZM92 58h8v30h-8Z" fill="#C2402F" stroke="#C2402F" strokeWidth="5" />
    </g>
  ),
  beds: (
    <g>
      <path d="M10 156 150 86l140 70-140 56Z" fill="light-dark(#8FBF66, #2F5F35)" />
      {[[34, 118], [116, 92], [128, 150]].map((bed, i) => (
        <g key={bed[0]} transform={\`translate(\${bed[0]} \${bed[1]})\`}>
          <path d="M0 24 60-6l60 30-60 30Z" fill="var(--gd-soil)" />
          <path d="M0 24v22l60 30V54ZM120 24v22L60 76V54Z" fill="var(--gd-cedar)" />
          <path d="M120 24v22L60 76V54Z" fill="var(--gd-cedar2)" />
          {[[36, 22], [60, 10], [60, 32], [84, 22]].map(at => (
            <g key={at.join()} transform={\`translate(\${at[0]} \${at[1]})\`}>
              <path d="M0 4C-14 0-14-16-6-22 0-16 2-8 0 4ZM0 4C12 0 14-12 10-20 2-16-2-6 0 4Z" fill={i === 1 ? 'light-dark(#7D9B3A, #7D9B4A)' : 'light-dark(#3F8440, #4F9A56)'} />
              {i === 2 && <circle cx="6" cy="0" r="6" fill="#D8412F" />}
            </g>
          ))}
        </g>
      ))}
    </g>
  ),
  path: (
    <g>
      <path d="M10 146 150 76l140 70-140 66Z" fill="light-dark(#8FBF66, #2F5F35)" />
      <path d="M70 182c60-14 40-46 90-56s40-26 30-34l28 14c14 22-14 34-46 44s-20 34-66 50Z" fill="var(--gd-stone)" />
      <path d="M70 182c60-14 40-46 90-56s40-26 30-34M106 200c46-16 34-40 66-50s60-22 46-44" stroke="#4C5550" strokeWidth="4" fill="none" />
      <path d="M100 176h3M120 172h3M126 158h3M142 150h3M160 142h3M178 132h3M196 122h3M200 108h3M112 186h3M150 162h3M184 142h3" stroke="var(--gd-stone2)" strokeWidth="6" strokeLinecap="round" />
      <g fill="light-dark(#8D66B8, #9C78C4)">
        <path d="M60 150c4-26 10-34 14-36 4 6 4 22 0 36ZM80 144c2-22 8-32 12-34 4 8 2 22-2 34ZM230 140c2-24 8-32 12-34 4 8 2 22-2 34ZM246 150c4-22 10-28 14-30 2 8 0 20-4 30Z" />
      </g>
    </g>
  ),
  wall: (
    <g>
      <path d="M10 168 150 98l140 70-140 46Z" fill="light-dark(#8FBF66, #2F5F35)" />
      <path d="M34 92 150 34l118 58v18L34 110Z" fill="light-dark(#79A852, #2A5531)" />
      <path d="M34 100h234v78H34Z" fill="var(--gd-stone2)" />
      <path d="M38 104h50v20H38ZM92 104h70v20H92ZM166 104h42v20h-42ZM212 104h52v20h-52ZM38 128h72v22H38ZM114 128h40v22h-40ZM158 128h66v22h-66ZM228 128h36v22h-36ZM38 154h44v20H38ZM86 154h64v20H86ZM154 154h48v20h-48ZM206 154h58v20h-58Z" fill="var(--gd-stone)" />
      <path d="M34 92h234v10H34Z" fill="var(--gd-stone)" />
      <path d="M190 92c-6 20-2 34 8 44 8-12 6-30-8-44ZM206 92c4 16 12 24 22 28 2-14-8-24-22-28Z" fill="light-dark(#4F8C38, #4F9A56)" />
      <circle cx="80" cy="78" r="16" fill="light-dark(#3F8440, #245B34)" />
      <circle cx="102" cy="74" r="12" fill="light-dark(#5BA053, #34764A)" />
    </g>
  ),
};

// ============= PAGE =============

function Sprout() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <path d="M2 20c4-4 20-4 24 0v8H2Z" fill="var(--gd-soil)" />
      <path d="M14 20V9" stroke="var(--color-accent)" strokeWidth="3" />
      <path d="M14 11C4 12 2 5 3 1c7 0 11 3 11 10ZM14 13c0-6 4-9 11-9 0 6-4 10-11 9Z" fill="var(--color-accent)" />
    </svg>
  );
}

export default function SmbLandscapingLawnCare() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [seasonId, setSeasonId] = useState<SeasonId>('spring');
  const [feet, setFeet] = useState(8000);
  const [often, setOften] = useState('two');
  const [extras, setExtras] = useState<Record<Extra['id'], boolean>>({edges: true, hedge: false, feed: false});
  const [stage, setStage] = useState(3);
  const [builds, setBuilds] = useState<BuildId[]>([]);
  const [dayId, setDayId] = useState('thu');
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [street, setStreet] = useState('');
  const [error, setError] = useState('');
  const [isSet, setSet] = useState(false);
  const quoteRef = useRef<HTMLElement>(null);
  const growRef = useRef<HTMLElement>(null);
  const buildRef = useRef<HTMLElement>(null);
  const walkRef = useRef<HTMLElement>(null);

  const season = SEASONS.find(item => item.id === seasonId) ?? SEASONS[0];
  const rate = OFTEN.find(item => item.id === often) ?? OFTEN[1];
  const day = DAYS.find(item => item.id === dayId) ?? DAYS[0];
  const added = EXTRAS.filter(item => extras[item.id]).reduce((sum, item) => sum + item.price, 0);
  const visit = Math.round((26 + feet * 0.0046) * rate.times + added);
  const courts = Math.max(1, Math.round(feet / 2800));
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const book = () => {
    if (name.trim() === '' || street.trim() === '') setError('We need a name and a street');
    else setSet(true);
  };
  const links = [
    {label: 'Mowing', onClick: () => go(quoteRef)},
    {label: 'Gardens', onClick: () => go(growRef)},
    {label: 'Stone and timber', onClick: () => go(buildRef)},
  ];
  const wants = [\`mowing \${rate.name.toLowerCase()}\`, ...BUILDS.filter(item => builds.includes(item.id)).map(item => item.name.toLowerCase())].join(', ');

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top} style={{backgroundColor: season.paint.sky}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Sprout />
                Good Dirt
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" size={isPhone ? 'lg' : 'md'} label={isPhone ? 'Book' : 'Walk my yard'} xstyle={s.cta} onClick={() => go(walkRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section>
                <div style={{backgroundColor: season.paint.sky}} {...stylex.props(s.hero)}>
                  <Yard season={season} isPhone={isPhone} />
                  <div {...stylex.props(s.wrap, s.heroText)}>
                    <h1 {...stylex.props(s.h1)}>One yard, four jobs</h1>
                    <p {...stylex.props(s.lede)}>We look after gardens in Chattanooga, and every season wants something else.</p>
                  </div>
                </div>
                <div {...stylex.props(s.wrap, s.season)}>
                  <SegmentedControl size="lg" layout="hug" label="Season" value={seasonId} onChange={value => setSeasonId(value as SeasonId)}>
                    {SEASONS.map(item => (
                      <SegmentedControlItem key={item.id} value={item.id} label={item.name} />
                    ))}
                  </SegmentedControl>
                  <ul aria-live="polite" {...stylex.props(s.jobs)}>
                    {season.jobs.map(job => (
                      <li key={job} {...stylex.props(s.job)}>
                        <Icon icon={CheckIcon} size="sm" color="accent" />
                        {job}
                      </li>
                    ))}
                  </ul>
                  <div>
                    <div {...stylex.props(s.seasonPrice)}>\${season.price} a month</div>
                    <div {...stylex.props(s.quiet)}>{season.when}, up to 10,000 sq ft</div>
                  </div>
                </div>
              </section>

              <section ref={quoteRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>How long do you let it get?</h2>
                <p {...stylex.props(s.sub)}>Just the mowing, priced by the visit. Slide the lawn to about your size and say how often.</p>
                <div {...stylex.props(s.quote)}>
                  <Lot feet={feet} often={often} extras={extras} />
                  <div {...stylex.props(s.form)}>
                    <div>
                      <div {...stylex.props(s.sizeRow)}>
                        <span {...stylex.props(s.big)}>{feet.toLocaleString('en-US')} sq ft</span>
                        <span {...stylex.props(s.quiet)}>{courts === 1 ? 'one tennis court' : \`\${courts} tennis courts\`}</span>
                      </div>
                      <Slider label="Lawn size" isLabelHidden valueDisplay="none" min={2000} max={20000} step={500} value={feet} onChange={(value: number) => setFeet(value)} formatValue={value => \`\${value.toLocaleString('en-US')} square feet\`} />
                    </div>
                    <div>
                      <SegmentedControl size="lg" layout="fill" label="How often" value={often} onChange={setOften}>
                        {OFTEN.map(item => (
                          <SegmentedControlItem key={item.id} value={item.id} label={isPhone && item.id === 'two' ? '2 weeks' : item.name} />
                        ))}
                      </SegmentedControl>
                      <div style={{marginBlockStart: 10}}>
                        Up to {rate.inches}. <span {...stylex.props(s.quiet)}>{rate.note}</span>
                      </div>
                    </div>
                    <div>
                      {EXTRAS.map(item => (
                        <div key={item.id} {...stylex.props(s.extra)}>
                          <Switch label={item.name} description={item.text} value={extras[item.id]} onChange={checked => setExtras(before => ({...before, [item.id]: checked}))} />
                          <span>+\${item.price}</span>
                        </div>
                      ))}
                    </div>
                    <div aria-live="polite" {...stylex.props(s.bill)}>
                      <span {...stylex.props(s.total)}>\${visit}</span>
                      <span>
                        a visit
                        <br />
                        <span {...stylex.props(s.quiet)}>{money(visit * rate.visits)} a month</span>
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              <section ref={growRef} {...stylex.props(s.grow)}>
                <div {...stylex.props(s.wrap, s.growTop)}>
                  <h2 {...stylex.props(s.h2)}>Gardens are slow, look</h2>
                  <SegmentedControl size="lg" layout={isPhone ? 'fill' : 'hug'} label="Show the garden" value={String(stage)} onChange={value => setStage(Number(value))} xstyle={s.wide}>
                    {STAGES.map((item, i) => (
                      <SegmentedControlItem key={item.id} value={String(i)} label={isPhone ? ['Before', 'Day 1', 'Year 1', 'Year 3'][i] : item.name} />
                    ))}
                  </SegmentedControl>
                </div>
                <Garden stage={stage} />
                <div aria-live="polite" {...stylex.props(s.wrap, s.growText)}>
                  <h3 {...stylex.props(s.h3)}>{STAGES[stage].title}</h3>
                  <p {...stylex.props(s.body)}>{STAGES[stage].text}</p>
                </div>
              </section>

              <section ref={buildRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Stone and timber</h2>
                <p {...stylex.props(s.sub)}>Add what you are thinking about. We will bring samples when we walk the yard.</p>
                <div {...stylex.props(s.builds)}>
                  {BUILDS.map(item => {
                    const isOn = builds.includes(item.id);
                    return (
                      <div key={item.id} {...stylex.props(s.build)}>
                        <svg viewBox="0 0 300 230" aria-hidden {...stylex.props(s.buildArt)}>
                          {BUILD_ART[item.id]}
                        </svg>
                        <h3 {...stylex.props(s.h3)}>{item.name}</h3>
                        <p {...stylex.props(s.body)}>{item.text}</p>
                        <div {...stylex.props(s.buildEnd)}>
                          <span>
                            From {money(item.from)}
                            <br />
                            <span {...stylex.props(s.quiet)}>{item.days}</span>
                          </span>
                          <Button
                            size="lg"
                            variant={isOn ? 'primary' : 'secondary'}
                            aria-pressed={isOn}
                            label={isOn ? 'Added' : 'Add'}
                            aria-label={\`\${isOn ? 'Remove' : 'Add'} \${item.name.toLowerCase()}\`}
                            icon={<Icon icon={isOn ? CheckIcon : PlusIcon} size="sm" color="inherit" />}
                            onClick={() => setBuilds(before => (isOn ? before.filter(id => id !== item.id) : [...before, item.id]))}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section ref={walkRef} {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.walk)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>{isSet ? \`See you in the yard, \${name.trim().split(' ')[0]}\` : 'Let us walk your yard'}</h2>
                    <p {...stylex.props(s.sub)}>
                      {isSet && time ? \`\${day.full}, \${time}, \${street.trim()}. Luis will be in the green truck, and he will ask to see the hose.\` : 'Forty minutes with Luis, free. He checks the soil, the slope and where the sun goes, and leaves you a drawing.'}
                    </p>
                  </div>
                  {isSet ? (
                    <div role="status" {...stylex.props(s.form)} style={{gap: 16, justifyItems: 'start'}}>
                      <p {...stylex.props(s.body)}>He knows you want: {wants}. If the dog is friendly, let him out. If it rains we still come.</p>
                      <Button size="lg" variant="secondary" label="Change the time" xstyle={s.cta} onClick={() => setSet(false)} />
                    </div>
                  ) : (
                    <div {...stylex.props(s.form)} style={{gap: 16}}>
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
                      <div role="group" aria-label="Time" {...stylex.props(s.times)}>
                        {HOURS.map(hour => {
                          const isOpen = isOpenAt(dayId, hour);
                          const isOn = hour === time;
                          return (
                            <button key={hour} type="button" disabled={!isOpen} aria-pressed={isOn} onClick={() => setTime(hour)} {...stylex.props(s.time, !isOpen && s.timeOff, isOn && s.timeOn)}>
                              {hour}
                            </button>
                          );
                        })}
                      </div>
                      <div {...stylex.props(s.pair)}>
                        <TextInput
                          size="lg"
                          label="Your name"
                          width="100%"
                          value={name}
                          onChange={value => {
                            setName(value);
                            setError('');
                          }}
                        />
                        <TextInput
                          size="lg"
                          label="Street"
                          width="100%"
                          value={street}
                          onChange={value => {
                            setStreet(value);
                            setError('');
                          }}
                          status={error ? {type: 'error', message: error} : undefined}
                        />
                      </div>
                      <div>
                        <Button size="lg" variant="primary" isDisabled={time === null} label={time ? \`Book \${day.label.slice(0, 3)} at \${time}\` : 'Pick a time first'} xstyle={[s.cta, s.wide]} onClick={book} />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.wrap)}>
              <div {...stylex.props(s.foot)}>
                <span>Good Dirt, 1801 Rossville Avenue, Chattanooga</span>
                <span>(423) 555-0126, and no leaf blowers before nine</span>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};