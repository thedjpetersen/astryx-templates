var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Home Cleaning & Maid Service — the site for Pink Gloves, six cleaners who
 * work in pairs in Providence.
 *
 * Frame: LayoutHeader (mark, links, book) | LayoutContent, one scrolling page:
 * the house and its price, what gets cleaned room by room, a time, footer.
 *
 * The photo is what you come home to. When you book, the ticket is your house: a
 * window for every bedroom, a round one for every bathroom, and enough floors to
 * hold them. In between, each room starts dirty, and pressing a job on the list
 * cleans that spot in the picture.
 *
 * Responsive contract:
 * - >=1000px: price on the left, photo on the right to the edge, list beside its room.
 * - 641-999px: the photo sits above the price, the room above its list.
 * - <=640px: one column, the total and its button follow the choices.
 *
 * Container policy: no cards. The photo, the house, the room and ruled lists.
 *
 * Fixture policy: one photo, fixed prices, jobs and openings. No clocks or
 * randomness.
 */

import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon, MinusIcon, PlusIcon, SparklesIcon} from 'lucide-react';

// ============= FIXTURES =============

const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-home-cleaning-service.webp\`;
const PHOTO_ALT = 'A bright, spotless kitchen and living room with shining oak floors, a marble counter and folded linen towels';

const OFTEN = [
  {id: 'week', name: 'Weekly', off: 20, says: 'every week'},
  {id: 'two', name: '2 weeks', off: 15, says: 'every two weeks'},
  {id: 'month', name: 'Monthly', off: 10, says: 'once a month'},
  {id: 'once', name: 'Just once', off: 0, says: 'just this once'},
];
type Depth = 'standard' | 'deep';

type RoomId = 'kitchen' | 'bath' | 'bedroom' | 'living';
interface Job {
  id: string;
  name: string;
  isDeep?: boolean;
  /** Where the mess is, on a 760 by 480 picture. */
  x: number;
  y: number;
  w: number;
  h: number;
  mess: 'dust' | 'splash' | 'crumbs' | 'smear';
}
const ROOMS: {id: RoomId; name: string; jobs: Job[]}[] = [
  {
    id: 'kitchen',
    name: 'Kitchen',
    jobs: [
      {id: 'stove', name: 'Stovetop scrubbed', x: 232, y: 214, w: 118, h: 26, mess: 'splash'},
      {id: 'counter', name: 'Counters cleared and wiped', x: 420, y: 218, w: 150, h: 22, mess: 'crumbs'},
      {id: 'floor', name: 'Floor swept and mopped', x: 210, y: 404, w: 340, h: 52, mess: 'smear'},
      {id: 'fronts', name: 'Cupboard fronts wiped', x: 54, y: 262, w: 140, h: 96, mess: 'smear'},
      {id: 'fridge', name: 'Inside the fridge', isDeep: true, x: 612, y: 130, w: 96, h: 190, mess: 'splash'},
      {id: 'oven', name: 'Inside the oven', isDeep: true, x: 238, y: 280, w: 106, h: 66, mess: 'splash'},
    ],
  },
  {
    id: 'bath',
    name: 'Bathroom',
    jobs: [
      {id: 'mirror', name: 'Mirror, no streaks', x: 96, y: 66, w: 126, h: 110, mess: 'smear'},
      {id: 'sink', name: 'Sink and taps polished', x: 78, y: 206, w: 160, h: 28, mess: 'splash'},
      {id: 'toilet', name: 'Toilet, all of it', x: 296, y: 236, w: 92, h: 104, mess: 'splash'},
      {id: 'tub', name: 'Tub and tiles scrubbed', x: 456, y: 270, w: 250, h: 78, mess: 'smear'},
      {id: 'grout', name: 'Grout by hand', isDeep: true, x: 456, y: 70, w: 220, h: 130, mess: 'smear'},
      {id: 'fan', name: 'Fan and light taken down', isDeep: true, x: 300, y: 26, w: 76, h: 40, mess: 'dust'},
    ],
  },
  {
    id: 'bedroom',
    name: 'Bedroom',
    jobs: [
      {id: 'bed', name: 'Bed changed and made', x: 250, y: 250, w: 270, h: 96, mess: 'crumbs'},
      {id: 'tables', name: 'Dust, everywhere it hides', x: 108, y: 236, w: 92, h: 26, mess: 'dust'},
      {id: 'rug', name: 'Rug vacuumed, under the bed too', x: 220, y: 406, w: 330, h: 46, mess: 'crumbs'},
      {id: 'window', name: 'Window sill wiped', x: 588, y: 206, w: 124, h: 20, mess: 'dust'},
      {id: 'boards', name: 'Baseboards by hand', isDeep: true, x: 20, y: 364, w: 160, h: 18, mess: 'dust'},
      {id: 'glass', name: 'Inside of the windows', isDeep: true, x: 596, y: 72, w: 106, h: 126, mess: 'smear'},
    ],
  },
  {
    id: 'living',
    name: 'Living room',
    jobs: [
      {id: 'sofa', name: 'Sofa vacuumed, coins returned', x: 230, y: 250, w: 270, h: 74, mess: 'crumbs'},
      {id: 'table', name: 'Table wiped, cups to the sink', x: 280, y: 356, w: 170, h: 24, mess: 'splash'},
      {id: 'shelf', name: 'Shelves dusted, things put back', x: 584, y: 118, w: 128, h: 164, mess: 'dust'},
      {id: 'floor', name: 'Floor vacuumed and mopped', x: 60, y: 408, w: 180, h: 48, mess: 'smear'},
      {id: 'blinds', name: 'Blinds, one slat at a time', isDeep: true, x: 52, y: 66, w: 134, h: 146, mess: 'dust'},
      {id: 'under', name: 'Behind and under the sofa', isDeep: true, x: 236, y: 330, w: 260, h: 18, mess: 'dust'},
    ],
  },
];

const DAYS = [
  {id: 'mon', short: 'Mon', num: '11', full: 'Monday, January 11'},
  {id: 'tue', short: 'Tue', num: '12', full: 'Tuesday, January 12'},
  {id: 'wed', short: 'Wed', num: '13', full: 'Wednesday, January 13'},
  {id: 'thu', short: 'Thu', num: '14', full: 'Thursday, January 14'},
  {id: 'fri', short: 'Fri', num: '15', full: 'Friday, January 15'},
];
const STARTS = ['8:30 am', '11:00 am', '1:30 pm'];
/** Who has room. A blank means the slot is gone. */
const PAIRS: Record<string, string[]> = {
  mon: ['', 'Ana and Bette', ''],
  tue: ['Ana and Bette', 'Joy and Mel', 'Ana and Bette'],
  wed: ['', '', 'Sofia and Ruth'],
  thu: ['Sofia and Ruth', 'Joy and Mel', ''],
  fri: ['Joy and Mel', '', 'Joy and Mel'],
};
function pairFor(dayId: string, start: number) {
  return PAIRS[dayId][start];
}

interface Quote {
  full: number;
  off: number;
  total: number;
  hours: number;
}
function quoteFor(beds: number, baths: number, depth: Depth, often: string): Quote {
  const base = 78 + beds * 28 + baths * 24;
  const full = Math.round(base * (depth === 'deep' ? 1.55 : 1));
  const rate = OFTEN.find(item => item.id === often) ?? OFTEN[0];
  const off = Math.round((full * rate.off) / 100);
  const hours = Math.round((1 + beds * 0.4 + baths * 0.5) * (depth === 'deep' ? 1.6 : 1) * 2) / 2;
  return {full, off, total: full - off, hours};
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#5A1746, #FFA9C4)',
  '--color-text-accent': 'light-dark(#8A1F5E, #FFB6CD)',
  '--color-on-accent': 'light-dark(#FFF3F6, #3A0B2B)',
  '--color-accent-muted': 'light-dark(rgba(90, 23, 70, 0.09), rgba(255, 169, 196, 0.16))',
  '--color-neutral': 'light-dark(rgba(66, 20, 52, 0.08), rgba(255, 235, 241, 0.12))',
  '--color-background-body': 'light-dark(#FFFBFB, #1C1019)',
  '--color-background-surface': 'light-dark(#FFFFFF, #2C1B28)',
  '--color-background-card': 'light-dark(#FFFFFF, #2C1B28)',
  '--color-text-primary': 'light-dark(#42142F, #FFEFF3)',
  '--color-text-secondary': 'light-dark(#7C5168, #D0AABD)',
  '--color-border': 'light-dark(rgba(66, 20, 52, 0.18), rgba(255, 235, 241, 0.2))',
  '--size-element-md': '42px',
  '--size-element-lg': '48px',
  '--text-label-size': '16px',
  '--text-body-size': '16px',
  '--pg-pink': 'light-dark(#FFD0DC, #3A2033)',
  '--pg-pink2': 'light-dark(#FFBDCE, #4A2A41)',
  '--pg-brick': 'light-dark(#F27C9B, #A84A69)',
  '--pg-brick2': 'light-dark(#E56888, #93405C)',
  '--pg-trim': 'light-dark(#FFF7F2, #EBD5DB)',
  '--pg-glass': 'light-dark(#BFE7E4, #FFDF9A)',
  '--pg-glass2': 'light-dark(#DDF5F2, #FFEDC2)',
  '--pg-aqua': 'light-dark(#3FB6AE, #3F9C96)',
  '--pg-plum': 'light-dark(#5A1746, #2A0D22)',
  '--pg-leaf': 'light-dark(#3E8E68, #35765A)',
  '--pg-street': 'light-dark(#F2A9BC, #281422)',
  '--pg-wall': 'light-dark(#FFE3EA, #503149)',
  '--pg-floor': 'light-dark(#E9C6A6, #6B4A4D)',
  '--pg-white': 'light-dark(#FFFFFF, #E9DCE2)',
  '--pg-shade': 'light-dark(#EBDCE1, #BFA9B4)',
  '--pg-mess': 'light-dark(#8C7466, #37262B)',
} as CSSProperties;

const DISPLAY = 'Georgia, "Gelasio", "Times New Roman", serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const pop = stylex.keyframes({'0%': {transform: 'scale(0)', opacity: 0}, '60%': {transform: 'scale(1.2)', opacity: 1}, '100%': {transform: 'scale(1)', opacity: 1}});
const twinkle = stylex.keyframes({'0%': {transform: 'scale(0.6)', opacity: 0.4}, '50%': {transform: 'scale(1.15)', opacity: 1}, '100%': {transform: 'scale(0.6)', opacity: 0.4}});
const arrive = stylex.keyframes({from: {transform: 'scaleY(0.6)', opacity: 0}, to: {transform: 'scaleY(1)', opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--pg-pink)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 48, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 25, fontWeight: 700, fontStyle: 'italic', letterSpacing: '-0.025em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  cta: {paddingInline: 24},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- the price ----
  hero: {position: 'relative', backgroundColor: 'var(--pg-pink)', overflow: 'hidden'},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 520px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 60, alignItems: 'end'},
  ask: {paddingBlockStart: {default: 30, [PHONE]: 12}, paddingBlockEnd: {default: 66, [STACK]: 28}, alignSelf: 'start'},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontStyle: 'italic', fontSize: {default: 'clamp(60px, 5.9vw, 82px)', [PHONE]: 50}, lineHeight: 0.96, letterSpacing: '-0.05em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: 16, fontSize: 18, lineHeight: '27px', maxWidth: 440, textWrap: 'pretty'},
  picks: {display: 'grid', gap: 14, marginBlockStart: 26},
  tight: {paddingInline: {default: 12, [PHONE]: 4}},
  counts: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 14},
  count: {display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr) 48px', alignItems: 'center', backgroundColor: 'var(--pg-pink2)', borderRadius: 14, padding: 4},
  countText: {textAlign: 'center', lineHeight: '20px', fontSize: 15},
  countNum: {display: 'block', fontFamily: DISPLAY, fontWeight: 700, fontSize: 28, lineHeight: '30px', fontVariantNumeric: 'tabular-nums'},
  bill: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 1fr) auto', [PHONE]: 'auto minmax(0, 1fr)'}, columnGap: 20, rowGap: 16, alignItems: 'center', marginBlockStart: 26},
  total: {fontFamily: DISPLAY, fontWeight: 700, fontSize: {default: 82, [PHONE]: 72}, lineHeight: 0.9, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  billGo: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  was: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  photo: {
    display: 'block',
    position: {default: 'absolute', [STACK]: 'static'},
    insetBlock: 0,
    insetInlineStart: 'max(616px, calc(50% - 20px))',
    width: {default: 'calc(100% - max(616px, 50% - 20px))', [STACK]: 'calc(100% + 72px)', [PHONE]: 'calc(100% + 40px)'},
    maxWidth: 'none',
    height: {default: '100%', [STACK]: 420, [PHONE]: 260},
    marginInline: {default: 0, [STACK]: -36, [PHONE]: -20},
    marginBlockStart: {default: 0, [STACK]: 26, [PHONE]: 22},
    objectFit: 'cover',
    objectPosition: {default: '74% 50%', [STACK]: '60% 50%'},
  },
  houseArt: {display: 'block', width: '100%', height: {default: 640, [STACK]: 560, [PHONE]: 366}, overflow: 'visible'},
  houseSmall: {height: 320, overflow: 'hidden', borderRadius: 18, backgroundColor: 'var(--pg-pink2)'},
  arrive: {animationName: {default: arrive, [REDUCED]: 'none'}, animationDuration: '360ms', animationTimingFunction: 'cubic-bezier(0.3, 1.4, 0.5, 1)', transformBox: 'fill-box', transformOrigin: 'bottom'},
  slide: {transitionProperty: 'transform', transitionDuration: {default: '360ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.3, 0.5, 1)'},
  star: {animationName: {default: twinkle, [REDUCED]: 'none'}, animationDuration: '1.9s', animationIterationCount: 'infinite', transformBox: 'fill-box', transformOrigin: 'center'},
  starB: {animationDelay: '-0.7s'},

  section: {paddingBlockStart: {default: 112, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontStyle: 'italic', fontSize: {default: 56, [PHONE]: 38}, lineHeight: 1.02, letterSpacing: '-0.045em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '28px', color: 'var(--color-text-secondary)', maxWidth: 560, textWrap: 'pretty'},
  body: {margin: 0, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- the rooms ----
  tabs: {marginBlockStart: 28},
  room: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 8fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 22, marginBlockStart: 22, alignItems: 'start'},
  roomArt: {display: 'block', width: '100%', height: 'auto', borderRadius: 18},
  clean: {animationName: {default: pop, [REDUCED]: 'none'}, animationDuration: '460ms', transformBox: 'fill-box', transformOrigin: 'center'},
  job: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: 58,
    padding: 0,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontWeight: 550,
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  box: {display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-text-secondary)'},
  boxOn: {backgroundColor: 'var(--pg-aqua)', borderColor: 'var(--pg-aqua)', color: '#FFFFFF'},
  roomEnd: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBlockStart: 20},

  // ---- a time ----
  book: {marginBlockStart: {default: 112, [PHONE]: 76}, backgroundColor: 'var(--pg-pink)', paddingBlock: {default: 80, [PHONE]: 52}},
  grid: {display: 'grid', gridTemplateColumns: {default: '96px repeat(5, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr)'}, gap: 8, marginBlockStart: 30, alignItems: 'center'},
  dayHead: {textAlign: 'center', fontWeight: 600},
  dayNum: {display: 'block', fontFamily: DISPLAY, fontWeight: 700, fontSize: 32, lineHeight: '36px'},
  slot: {minHeight: 72, width: '100%', paddingInline: 12, borderWidth: 0, borderRadius: 14, font: 'inherit', fontSize: 16, lineHeight: '21px', color: 'inherit', cursor: 'pointer', backgroundColor: 'var(--color-background-surface)', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  slotOff: {backgroundColor: 'var(--pg-pink2)', color: 'var(--color-text-secondary)', cursor: 'default'},
  slotOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  slotPhone: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 58, paddingInline: 18},
  finish: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 260px) auto', [STACK]: 'minmax(0, 1fr)'}, gap: {default: 28, [PHONE]: 16}, alignItems: 'end', marginBlockStart: 30},
  say: {fontFamily: DISPLAY, fontWeight: 700, fontSize: {default: 27, [PHONE]: 25}, lineHeight: 1.25, letterSpacing: '-0.025em', textWrap: 'balance'},
  done: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 300px) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 20, alignItems: 'center', marginBlockStart: 30},

  foot: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 22, paddingBlock: {default: 60, [PHONE]: 44}},
  strong: {fontWeight: 700},
});

// ============= THE HOUSE =============

const STAR = 'M0-16C2-4 4-2 16 0 4 2 2 4 0 16-2 4-4 2-16 0-4-2-2-4 0-16Z';

function BedWindow({x, y}: {x: number; y: number}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <g {...stylex.props(s.arrive)}>
        <rect x="-48" y="-52" width="96" height="104" rx="6" fill="var(--pg-trim)" />
        <rect x="-39" y="-43" width="78" height="86" fill="var(--pg-glass)" />
        <path d="M-39-43h30L-39 0Z" fill="var(--pg-glass2)" />
        <path d="M-39-43h24c-2 34-12 50-24 58ZM39-43H15c2 34 12 50 24 58Z" fill="var(--pg-white)" />
        <path d="M0-43v86M-39 2h78" stroke="var(--pg-trim)" strokeWidth="6" />
        <rect x="-54" y="50" width="108" height="11" rx="3" fill="var(--pg-trim)" />
        <path d="M-44 50c4-14 16-14 20-4 6-10 16-10 20 0 6-10 16-10 20 0 4-8 14-8 18 4Z" fill="var(--pg-leaf)" />
        <circle cx="-30" cy="40" r="5" fill="var(--pg-brick)" />
        <circle cx="-4" cy="38" r="5" fill="#F7C948" />
        <circle cx="22" cy="40" r="5" fill="var(--pg-brick)" />
      </g>
    </g>
  );
}
function BathWindow({x, y}: {x: number; y: number}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <g {...stylex.props(s.arrive)}>
        <circle r="29" fill="var(--pg-trim)" />
        <circle r="21" fill="var(--pg-glass)" />
        <path d="M-15-15 15 15M-20 0a20 20 0 0 1 14-19Z" stroke="var(--pg-glass2)" strokeWidth="5" fill="var(--pg-glass2)" />
      </g>
    </g>
  );
}

/** A townhouse with a window for every bedroom and a round one for every bathroom. */
function House({beds, baths, depth, isSmall = false}: {beds: number; baths: number; depth: Depth; isSmall?: boolean}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const floors = Math.max(1, Math.ceil(beds / 2), Math.ceil(baths / 2));
  const floorH = 150;
  const top = 560 - 190 - floors * floorH;
  const fit = Math.min(1, (isPhone ? 520 : 590) / (560 - top + 96));
  const w = 440;
  const left = 320 - w / 2;
  return (
    <svg viewBox="0 0 640 600" preserveAspectRatio="xMidYMax meet" role="img" aria-label={\`A pink house with \${beds} bedroom windows and \${baths} bathroom windows\`} {...stylex.props(s.houseArt, isSmall && s.houseSmall)}>
      <path d="M-2000 560h4600v80h-4600Z" fill="var(--pg-street)" />
      <g style={{transform: \`translate(320px, 560px) scale(\${Math.round(fit * 1000) / 1000}) translate(-320px, -560px)\`}} {...stylex.props(s.slide)}>
        <rect x={left} y={top} width={w} height={560 - top} fill="var(--pg-brick)" />
        {Array.from({length: floors + 1}, (_, i) => (
          <path key={i} d={\`M\${left + 14} \${top + 26 + i * floorH}h34M\${left + 28} \${top + 44 + i * floorH}h34M\${left + w - 58} \${top + 70 + i * floorH}h34M\${left + w - 44} \${top + 88 + i * floorH}h30\`} stroke="var(--pg-brick2)" strokeWidth="9" />
        ))}
        <path d={\`M\${left - 14} \${top}h\${w + 28}v-22h-\${w + 28}Z\`} fill="var(--pg-trim)" />
        <path d={\`M\${left + 330} \${top - 40}v-64h44v64Z\`} fill="var(--pg-brick2)" />
        <path d={\`M\${left} \${top - 22}h\${w}l-36-54H\${left + 36}Z\`} fill="var(--pg-plum)" />
        {Array.from({length: floors}, (_, floor) => {
          const y = 560 - 190 - floor * floorH - 78;
          return (
            <g key={floor}>
              {beds > floor * 2 && <BedWindow x={beds === floor * 2 + 1 ? 320 - (baths > floor * 2 ? 74 : 0) : 200} y={y} />}
              {beds > floor * 2 + 1 && <BedWindow x={440} y={y} />}
              {baths > floor * 2 && <BathWindow x={beds === floor * 2 + 1 ? 410 : beds <= floor * 2 ? 280 : 320} y={y - (baths > floor * 2 + 1 && beds > floor * 2 + 1 ? 34 : 0)} />}
              {baths > floor * 2 + 1 && <BathWindow x={beds === floor * 2 + 1 ? 480 : beds <= floor * 2 ? 360 : 320} y={y + (beds > floor * 2 + 1 ? 36 : 0)} />}
              <path d={\`M\${left} \${560 - 190 - floor * floorH - 3}h\${w}\`} stroke="var(--pg-trim)" strokeWidth="8" />
            </g>
          );
        })}

        {/* ground floor */}
        <rect x="140" y="410" width="150" height="112" rx="6" fill="var(--pg-trim)" />
        <rect x="150" y="420" width="130" height="92" fill="var(--pg-glass)" />
        <path d="M150 420h50l-50 60Z" fill="var(--pg-glass2)" />
        <path d="M215 420v92" stroke="var(--pg-trim)" strokeWidth="7" />
        <path d="M226 512v-30h34v30Z" fill="var(--pg-brick2)" />
        <path d="M243 482c-20-8-20-32-14-44 14 8 18 26 14 44Zm0 0c16-8 20-26 14-40-14 8-18 24-14 40Z" fill="var(--pg-leaf)" />
        <path d="M370 384h112v176H370Z" fill="var(--pg-trim)" />
        <path d="M382 396h88v164h-88Z" fill="var(--pg-aqua)" />
        <path d="M394 410h28v52h-28ZM430 410h28v52h-28Z" fill="var(--pg-glass)" />
        <path d="M394 476h28v66h-28ZM430 476h28v66h-28Z" fill="#000" opacity="0.12" />
        <circle cx="462" cy="484" r="5" fill="#F7C948" />
        <path d="M346 372h160l-12 18H358Z" fill="var(--pg-plum)" />
        <path d="M352 548h148v14H352Z" fill="var(--pg-shade)" />

        {depth === 'deep' && (
          <g fill="light-dark(#FFFFFF, #FFF6DA)">
            {[[128, top + 30, 1.5], [520, top + 96, 1.8], [330, 400, 1.2], [116, 470, 1.4], [296, top - 60, 1.3], [536, 420, 1.3]].map((star, i) => (
              <g key={star[0]} transform={\`translate(\${star[0]} \${star[1]}) scale(\${star[2]})\`}>
                <path d={STAR} {...stylex.props(s.star, i % 2 === 1 && s.starB)} />
              </g>
            ))}
          </g>
        )}
      </g>

      {/* Ana, with the bucket */}
      <g transform="translate(570 560) scale(0.96)">
        <ellipse cx="8" cy="2" rx="60" ry="7" fill="#000" opacity="0.13" />
        <path d="M-16 0l3-66h26l5 66H6L0-44-5 0Z" fill="#33536B" />
        <path d="M-22-58c-6-42 2-74 22-74s28 32 22 74Z" fill="#FFFFFF" />
        <path d="M-14-126h28v66c0 6-28 6-28 0Z" fill="var(--pg-aqua)" />
        <path d="M18-122c12 20 16 36 16 56" stroke="#8A5636" strokeWidth="11" strokeLinecap="round" fill="none" />
        <path d="M34-82v18" stroke="#F0527E" strokeWidth="15" strokeLinecap="round" />
        <path d="M-18-122c-20 0-32-16-34-38" stroke="#8A5636" strokeWidth="11" strokeLinecap="round" fill="none" />
        <path d="M-51-156v-20" stroke="#F0527E" strokeWidth="15" strokeLinecap="round" />
        <path d="M-56-184v-8M-48-185v-10M-42-182l3-8" stroke="#F0527E" strokeWidth="5" strokeLinecap="round" />
        <circle cx="0" cy="-152" r="19" fill="#8A5636" />
        <path d="M-20-152c-4-28 12-32 20-32s24 4 20 32c-6-12-12-16-20-16s-14 4-20 16Z" fill="#26161A" />
        <circle cx="2" cy="-188" r="11" fill="#26161A" />
        <path d="M-22-164c12-9 32-9 44 0v-8c-12-8-32-8-44 0Z" fill="#F0527E" />
        <circle cx="-7" cy="-151" r="2.200" fill="#1A1012" />
        <circle cx="7" cy="-151" r="2.200" fill="#1A1012" />
        <path d="M-6-143q6 6 12 0" stroke="#1A1012" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M22-40c0-24 26-24 26 0" stroke="#8A6A78" strokeWidth="3" fill="none" />
        <path d="M14-42h42l-5 42H19Z" fill="#F7C948" />
        <path d="M18-42c-2-12 10-14 14-8 4-8 16-6 16 0 6 0 8 4 6 8Z" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

// ============= THE ROOMS =============

const ROOM_ART: Record<RoomId, ReactNode> = {
  kitchen: (
    <g>
      <path d="M40 40h170v110H40ZM410 40h170v110H410Z" fill="var(--pg-aqua)" />
      <path d="M125 40v110M495 40v110M112 128v10M138 128v10M482 128v10M508 128v10" stroke="var(--pg-white)" strokeWidth="5" />
      <path d="M244 0h92v70l24 40H220l24-40Z" fill="var(--pg-shade)" />
      <path d="M40 250h540v124H40Z" fill="var(--pg-aqua)" />
      <path d="M124 256v112M414 256v112M498 256v112M108 272v18M140 272v18M400 272v18M430 272v18M484 272v18M512 272v18" stroke="var(--pg-white)" strokeWidth="5" />
      <path d="M34 238h552v14H34Z" fill="var(--pg-white)" />
      <path d="M222 236h138v138H222Z" fill="var(--pg-shade)" />
      <path d="M236 280h110v68H236Z" fill="var(--pg-plum)" />
      <path d="M236 266h110" stroke="var(--pg-plum)" strokeWidth="5" strokeLinecap="round" />
      <path d="M240 232h40M302 232h40" stroke="var(--pg-plum)" strokeWidth="8" strokeLinecap="round" />
      <path d="M246 226v-30h36v30ZM282 206h20" fill="var(--pg-brick)" stroke="var(--pg-brick)" strokeWidth="6" />
      <path d="M452 238v-40c0-20 30-20 30 0v8" stroke="var(--pg-shade)" strokeWidth="8" fill="none" />
      <path d="M602 96h116v278H602Z" fill="var(--pg-white)" />
      <path d="M602 210h116M616 176v22M616 224v50" stroke="var(--pg-shade)" strokeWidth="6" strokeLinecap="round" />
      <path d="M640 120h30v26h-30ZM676 132h26v22h-26Z" fill="#F7C948" />
    </g>
  ),
  bath: (
    <g>
      <path d="M430 0h330v374H430Z" fill="var(--pg-aqua)" />
      <path d={Array.from({length: 8}, (_, i) => \`M430 \${i * 47}h330\`).join('') + Array.from({length: 8}, (_, i) => \`M\${430 + i * 47} 0v374\`).join('')} stroke="var(--pg-glass2)" strokeWidth="3" opacity="0.6" />
      <circle cx="159" cy="120" r="78" fill="#F7C948" />
      <circle cx="159" cy="120" r="69" fill="var(--pg-glass)" />
      <path d="M118 148 184 66l16 10-72 90Z" fill="var(--pg-glass2)" />
      <path d="M64 236h190v18H64Z" fill="var(--pg-white)" />
      <path d="M78 254h162v96H78Z" fill="var(--pg-brick)" />
      <path d="M159 254v96M140 296h8M170 296h8" stroke="var(--pg-white)" strokeWidth="5" />
      <path d="M118 236c0-22 82-22 82 0Z" fill="var(--pg-white)" stroke="var(--pg-shade)" strokeWidth="3" />
      <path d="M159 216v-20h18" stroke="var(--pg-shade)" strokeWidth="8" fill="none" />
      <path d="M302 206h84v54h-84ZM294 262h100c0 32-16 44-30 48v64h-40v-64c-14-4-30-16-30-48Z" fill="var(--pg-white)" />
      <path d="M290 256h108v11H290Z" fill="var(--pg-shade)" />
      <path d="M452 276h272c0 62-24 98-70 98H522c-46 0-70-36-70-98Z" fill="var(--pg-white)" />
      <path d="M442 264h292v16H442Z" fill="var(--pg-shade)" />
      <path d="M690 264v-150c0-20-34-20-34 0" stroke="#F7C948" strokeWidth="9" fill="none" />
      <path d="M634 118h44v10h-44Z" fill="#F7C948" />
      <path d="M306 30h64v30h-64Z" fill="var(--pg-shade)" />
      <path d="M314 40h48M314 50h48" stroke="var(--pg-white)" strokeWidth="4" />
    </g>
  ),
  bedroom: (
    <g>
      <path d="M588 54h124v152H588Z" fill="var(--pg-white)" />
      <path d="M598 64h104v132H598Z" fill="var(--pg-glass)" />
      <path d="M598 64h60l-60 80Z" fill="var(--pg-glass2)" />
      <path d="M650 64v132" stroke="var(--pg-white)" strokeWidth="7" />
      <path d="M578 204h144v14H578Z" fill="var(--pg-white)" />
      <path d="M574 44c10 70 0 130-14 170h40c10-50 14-110 8-170ZM726 44c-10 70 0 130 14 170h-40c-10-50-14-110-8-170Z" fill="var(--pg-brick)" />
      <path d="M232 160c0-20 12-30 32-30h244c20 0 32 10 32 30v120H232Z" fill="var(--pg-aqua)" />
      <path d="M222 270h328v84H222Z" fill="var(--pg-white)" />
      <path d="M222 294c60-18 270-18 328 0v66H222Z" fill="var(--pg-brick)" />
      <path d="M222 314c60-18 270-18 328 0M222 338c60-18 270-18 328 0" stroke="var(--pg-brick2)" strokeWidth="5" fill="none" />
      <path d="M252 274c-4-40 10-46 60-46s62 8 58 46ZM398 274c-4-40 10-46 60-46s62 8 58 46Z" fill="var(--pg-white)" stroke="var(--pg-shade)" strokeWidth="4" />
      <path d="M230 354h14v26h-14ZM528 354h14v26h-14Z" fill="var(--pg-plum)" />
      <path d="M100 262h108v112H100Z" fill="var(--pg-floor)" />
      <path d="M100 316h108M146 290h16M146 344h16" stroke="var(--pg-plum)" strokeWidth="5" />
      <path d="M154 262v-50M126 214l12-44h32l12 44Z" fill="#F7C948" stroke="#F7C948" strokeWidth="6" />
      <path d="M288 40h96v72h-96ZM408 52h70v56h-70Z" fill="var(--pg-white)" />
      <path d="M296 104c20-34 36-30 44-14 10-22 26-20 36 14ZM418 100c12-24 40-24 50 0Z" fill="var(--pg-aqua)" />
    </g>
  ),
  living: (
    <g>
      <path d="M42 56h154v166H42Z" fill="var(--pg-white)" />
      <path d="M54 68h130v142H54Z" fill="var(--pg-glass)" />
      <path d={Array.from({length: 9}, (_, i) => \`M54 \${74 + i * 16}h130\`).join('')} stroke="var(--pg-white)" strokeWidth="6" />
      <path d="M576 60h146v314H576Z" fill="var(--pg-floor)" />
      <path d="M588 72h122v66H588ZM588 150h122v66H588ZM588 228h122v66H588ZM588 306h122v60H588Z" fill="var(--pg-plum)" opacity="0.55" />
      <path d="M596 138V92h14v46ZM614 138v-38h12v38ZM630 138V88h16v50ZM652 216v-44h14v44ZM670 216v-52h12v52ZM686 216v-40h14v40ZM598 294v-40h40v40Z" fill="var(--pg-brick)" />
      <path d="M664 138c0-26 36-26 36 0ZM596 216v-26h40v26ZM656 294v-50h14v50ZM674 294v-44h12v44ZM598 366v-34h100v34Z" fill="var(--pg-aqua)" />
      <path d="M212 232c0-24 12-32 32-32h244c20 0 32 8 32 32v110H212Z" fill="var(--pg-brick)" />
      <path d="M192 260c0-20 44-20 44 0v92h-44ZM496 260c0-20 44-20 44 0v92h-44ZM232 296h268v36H232Z" fill="var(--pg-brick2)" />
      <path d="M366 200v96" stroke="var(--pg-brick2)" strokeWidth="5" />
      <path d="M256 236h54v50h-54Z" fill="#F7C948" transform="rotate(-8 283 261)" />
      <path d="M206 352h14v24h-14ZM512 352h14v24h-14Z" fill="var(--pg-plum)" />
      <path d="M280 50h170v110H280Z" fill="var(--pg-white)" />
      <path d="M290 60h150v90H290Z" fill="var(--pg-aqua)" />
      <circle cx="400" cy="90" r="16" fill="#F7C948" />
      <path d="M290 150c40-50 60-40 80-16 20-20 46-20 70 16Z" fill="var(--pg-leaf)" />
      <path d="M268 380h196v13H268ZM286 393v40M446 393v40" fill="var(--pg-white)" stroke="var(--pg-white)" strokeWidth="8" />
      <path d="M320 380v-22h24v22ZM344 364h10" fill="var(--pg-aqua)" stroke="var(--pg-aqua)" strokeWidth="4" />
    </g>
  ),
};

const spread = (seed: number) => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
/** A mess that fits its box. The numbers are fixed, so it is the same mess every time. */
function Mess({job}: {job: Job}) {
  const bits = Array.from({length: job.mess === 'smear' ? 5 : 13}, (_, i) => [job.x + 8 + spread(i + job.x) * (job.w - 16), job.y + 5 + spread(i + job.y + 40) * (job.h - 10), spread(i + 7)]);
  if (job.mess === 'smear') {
    return (
      <g fill="none" stroke="var(--pg-mess)" strokeLinecap="round" opacity="0.42">
        {bits.map((bit, i) => (
          <path key={i} d={\`M\${job.x + 10 + bit[2] * job.w * 0.5} \${job.y + 10 + (i * (job.h - 20)) / 4}q\${job.w * 0.1}-9 \${job.w * 0.2} 0t\${job.w * 0.2}-2\`} strokeWidth={5 + bit[2] * 6} />
        ))}
      </g>
    );
  }
  return (
    <g fill="var(--pg-mess)" opacity={job.mess === 'dust' ? 0.42 : 0.62}>
      {bits.map((bit, i) =>
        job.mess === 'dust' ? (
          <ellipse key={i} cx={bit[0]} cy={bit[1]} rx={9 + bit[2] * 10} ry={5 + bit[2] * 4} />
        ) : job.mess === 'crumbs' ? (
          <path key={i} d={\`M\${bit[0]} \${bit[1]}l\${4 + bit[2] * 6} 3-3 \${5 + bit[2] * 4}-6-3Z\`} />
        ) : (
          <circle key={i} cx={bit[0]} cy={bit[1]} r={3 + bit[2] * 6} />
        ),
      )}
    </g>
  );
}

function Rooms({depth, onDeep}: {depth: Depth; onDeep: () => void}) {
  const [roomId, setRoomId] = useState<RoomId>('kitchen');
  const [done, setDone] = useState<string[]>(['kitchen-counter', 'kitchen-fronts']);
  const room = ROOMS.find(item => item.id === roomId) ?? ROOMS[0];
  const jobs = room.jobs.filter(job => depth === 'deep' || !job.isDeep);
  const key = (job: Job) => \`\${roomId}-\${job.id}\`;
  const left = jobs.filter(job => !done.includes(key(job))).length;
  const toggle = (job: Job) => setDone(before => (before.includes(key(job)) ? before.filter(id => id !== key(job)) : [...before, key(job)]));
  return (
    <>
      <div {...stylex.props(s.tabs)}>
        <TabList value={roomId} onChange={value => setRoomId(value as RoomId)} size="lg" hasDivider aria-label="Rooms" overflow="scroll">
          {ROOMS.map(item => (
            <Tab key={item.id} value={item.id} label={item.name} />
          ))}
        </TabList>
      </div>
      <div {...stylex.props(s.room)}>
        <svg viewBox="0 0 760 480" role="img" aria-label={left === 0 ? \`A clean \${room.name.toLowerCase()}\` : \`A \${room.name.toLowerCase()} with \${left} jobs to do\`} {...stylex.props(s.roomArt)}>
          <rect width="760" height="480" fill="var(--pg-wall)" />
          <rect y="374" width="760" height="106" fill="var(--pg-floor)" />
          <path d="M0 370h760v9H0Z" fill="var(--pg-white)" />
          {(roomId === 'bedroom' || roomId === 'living') && <path d="M160 400h440l60 66H100Z" fill="var(--pg-aqua)" opacity="0.8" />}
          {ROOM_ART[roomId]}
          {room.jobs.map(job => {
            const isDone = done.includes(key(job));
            if (!isDone) return <Mess key={key(job)} job={job} />;
            return (
              <g key={key(job)} fill="light-dark(#FFFFFF, #FFF3C9)" stroke="var(--pg-aqua)" strokeWidth="1.500">
                {[[0.2, 0.3, 1.1], [0.55, 0.7, 0.8], [0.85, 0.2, 0.95]].map(at => (
                  <g key={at[0]} transform={\`translate(\${job.x + job.w * at[0]} \${job.y + job.h * at[1]}) scale(\${at[2]})\`}>
                    <path d={STAR} {...stylex.props(s.clean)} />
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
        <div>
          {jobs.map(job => {
            const isDone = done.includes(key(job));
            return (
              <button key={job.id} type="button" aria-pressed={isDone} onClick={() => toggle(job)} {...stylex.props(s.job)}>
                <span {...stylex.props(s.box, isDone && s.boxOn)}>{isDone && <Icon icon={CheckIcon} size="sm" color="inherit" />}</span>
                <span>{job.name}</span>
                {job.isDeep && <span {...stylex.props(s.quiet)}>Deep</span>}
              </button>
            );
          })}
          <div {...stylex.props(s.roomEnd)}>
            {left > 0 ? <Button size="lg" variant="primary" label="Clean the whole room" icon={<Icon icon={SparklesIcon} size="sm" color="inherit" />} xstyle={s.cta} onClick={() => setDone(before => [...before, ...jobs.map(key)])} /> : <Button size="lg" variant="secondary" label="Mess it up again" xstyle={s.cta} onClick={() => setDone(before => before.filter(id => !id.startsWith(roomId)))} />}
            {depth === 'standard' && <Button size="lg" variant="ghost" label="See the deep clean" onClick={onDeep} />}
          </div>
        </div>
      </div>
    </>
  );
}

// ============= PAGE =============

function Counter({name, value, min, max, onChange}: {name: string; value: number; min: number; max: number; onChange: (value: number) => void}) {
  return (
    <div role="group" aria-label={name} {...stylex.props(s.count)}>
      <Button size="lg" variant="ghost" isIconOnly label={\`One fewer \${name.toLowerCase()}\`} isDisabled={value <= min} icon={<Icon icon={MinusIcon} size="md" color="inherit" />} onClick={() => onChange(value - 1)} />
      <span aria-live="polite" {...stylex.props(s.countText)}>
        <span {...stylex.props(s.countNum)}>{value}</span>
        {value === 1 ? name : \`\${name}s\`}
      </span>
      <Button size="lg" variant="ghost" isIconOnly label={\`One more \${name.toLowerCase()}\`} isDisabled={value >= max} icon={<Icon icon={PlusIcon} size="md" color="inherit" />} onClick={() => onChange(value + 1)} />
    </div>
  );
}

function Glove() {
  return (
    <svg width="28" height="32" viewBox="0 0 28 32" aria-hidden>
      <path d="M6 30V18L2 13c-2-3 2-5 4-3l2 2V4c0-3 4-3 4 0V2c0-3 4-3 4 0v2c0-3 4-3 4 0v3c0-3 4-3 4 0v13c0 3-2 5-3 6v4Z" fill="#F0527E" />
      <path d="M4 26h20v5H4Z" fill="var(--color-accent)" />
    </svg>
  );
}

export default function SmbHomeCleaningService() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStack = useMediaQuery('(max-width: 999px)');
  const [beds, setBeds] = useState(3);
  const [baths, setBaths] = useState(2);
  const [depth, setDepth] = useState<Depth>('standard');
  const [often, setOften] = useState('two');
  const [dayId, setDayId] = useState('tue');
  const [start, setStart] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isBooked, setBooked] = useState(false);
  const roomsRef = useRef<HTMLElement>(null);
  const bookRef = useRef<HTMLElement>(null);

  const quote = quoteFor(beds, baths, depth, often);
  const rate = OFTEN.find(item => item.id === often) ?? OFTEN[0];
  const day = DAYS.find(item => item.id === dayId) ?? DAYS[0];
  const pair = start === null ? '' : pairFor(dayId, start);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const pick = (id: string, index: number) => {
    setDayId(id);
    setStart(index);
  };
  const book = () => {
    if (name.trim() === '') setError('Whose house is it?');
    else setBooked(true);
  };
  const links = [
    {label: 'What we clean', onClick: () => go(roomsRef)},
    {label: 'Times', onClick: () => go(bookRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Glove />
                Pink Gloves
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" size={isPhone ? 'lg' : 'md'} label="Book" xstyle={s.cta} onClick={() => go(bookRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                {!isStack && <img src={PHOTO} alt={PHOTO_ALT} {...stylex.props(s.photo)} />}
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div {...stylex.props(s.ask)}>
                    <h1 {...stylex.props(s.h1)}>Go out. We will do the floors.</h1>
                    <p {...stylex.props(s.lede)}>Two of us, our own mops, and the same faces every time. Tell us about the house.</p>
                    {isStack && <img src={PHOTO} alt={PHOTO_ALT} {...stylex.props(s.photo)} />}
                    <div {...stylex.props(s.picks)}>
                      <div {...stylex.props(s.counts)}>
                        <Counter name="Bedroom" value={beds} min={0} max={6} onChange={setBeds} />
                        <Counter name="Bathroom" value={baths} min={1} max={5} onChange={setBaths} />
                      </div>
                      <SegmentedControl size="lg" layout="fill" label="Kind of clean" value={depth} onChange={value => setDepth(value as Depth)}>
                        <SegmentedControlItem value="standard" label="Standard" />
                        <SegmentedControlItem value="deep" label="Deep" />
                      </SegmentedControl>
                      <SegmentedControl size="lg" layout="fill" label="How often" value={often} onChange={setOften}>
                        {OFTEN.map(item => (
                          <SegmentedControlItem key={item.id} value={item.id} label={isPhone ? item.name.replace('Just once', 'Once') : item.name} xstyle={s.tight} />
                        ))}
                      </SegmentedControl>
                    </div>
                    <div aria-live="polite" {...stylex.props(s.bill)}>
                      <span {...stylex.props(s.total)}>\${quote.total}</span>
                      <span>
                        {quote.off > 0 ? (
                          <>
                            <span {...stylex.props(s.was)}>\${quote.full}</span> {rate.off}% off
                          </>
                        ) : (
                          'One visit, no strings'
                        )}
                        <br />
                        About {quote.hours} hours
                      </span>
                      <div {...stylex.props(s.billGo)}>
                        <Button size="lg" variant="primary" label="Pick a time" xstyle={[s.cta, s.wide]} onClick={() => go(bookRef)} />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section ref={roomsRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Press a job, watch it go</h2>
                <p {...stylex.props(s.sub)}>This is the actual list. {depth === 'deep' ? 'You picked a deep clean, so the hard ones are in.' : 'A standard visit covers these, and a deep clean adds the ones nobody likes.'}</p>
                <Rooms depth={depth} onDeep={() => setDepth('deep')} />
              </section>

              <section ref={bookRef} {...stylex.props(s.book)}>
                <div {...stylex.props(s.wrap)}>
                  {isBooked && start !== null ? (
                    <div role="status">
                      <h2 {...stylex.props(s.h2)}>Leave the key, {name.trim().split(' ')[0]}</h2>
                      <div {...stylex.props(s.done)}>
                        <House beds={beds} baths={baths} depth="deep" isSmall />
                        <div style={{display: 'grid', gap: 16, justifyItems: 'start'}}>
                          <div {...stylex.props(s.say)}>
                            {pair}, {day.full} at {STARTS[start]}
                          </div>
                          <p {...stylex.props(s.body)}>
                            {depth === 'deep' ? 'Deep' : 'Standard'} clean, {beds === 0 ? 'studio' : \`\${beds} bedroom\${beds === 1 ? '' : 's'}\`}, {baths} bathroom{baths === 1 ? '' : 's'}, {rate.says}. \${quote.total} a visit, charged after we leave. Dogs are welcome, and we are out by the time you are back.
                          </p>
                          <Button size="lg" variant="secondary" label="Change the time" xstyle={s.cta} onClick={() => setBooked(false)} />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2 {...stylex.props(s.h2)}>Who can come when</h2>
                      {isStack ? (
                        <div {...stylex.props(s.grid)}>
                          <SegmentedControl
                            size="lg"
                            layout="fill"
                            label="Day"
                            value={dayId}
                            onChange={value => {
                              setDayId(value);
                              setStart(null);
                            }}
                          >
                            {DAYS.map(item => (
                              <SegmentedControlItem key={item.id} value={item.id} label={isPhone ? item.short : \`\${item.short} \${item.num}\`} />
                            ))}
                          </SegmentedControl>
                          {STARTS.map((label, i) => {
                            const who = pairFor(dayId, i);
                            const isOn = start === i;
                            return (
                              <button key={label} type="button" disabled={who === ''} aria-pressed={isOn} onClick={() => pick(dayId, i)} {...stylex.props(s.slot, s.slotPhone, who === '' && s.slotOff, isOn && s.slotOn)}>
                                <span {...stylex.props(s.strong)}>{label}</span>
                                {who === '' ? 'Taken' : who}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div {...stylex.props(s.grid)}>
                          <span />
                          {DAYS.map(item => (
                            <span key={item.id} {...stylex.props(s.dayHead)}>
                              {item.short}
                              <span {...stylex.props(s.dayNum)}>{item.num}</span>
                            </span>
                          ))}
                          {STARTS.map((label, i) => [
                            <span key={label} {...stylex.props(s.strong)}>
                              {label}
                            </span>,
                            ...DAYS.map(item => {
                              const who = pairFor(item.id, i);
                              const isOn = start === i && item.id === dayId;
                              return (
                                <button key={\`\${item.id}-\${label}\`} type="button" disabled={who === ''} aria-pressed={isOn} aria-label={\`\${item.full} at \${label}, \${who || 'taken'}\`} onClick={() => pick(item.id, i)} {...stylex.props(s.slot, who === '' && s.slotOff, isOn && s.slotOn)}>
                                  {who === '' ? 'Taken' : who}
                                </button>
                              );
                            }),
                          ])}
                        </div>
                      )}
                      <div {...stylex.props(s.finish)}>
                        <div aria-live="polite" {...stylex.props(s.say)}>
                          {start === null ? \`$\${quote.total} a visit, about \${quote.hours} hours\` : \`\${pair}, \${day.full.split(',')[0]} at \${STARTS[start]}\`}
                        </div>
                        <TextInput
                          size="lg"
                          label="Your name"
                          width="100%"
                          value={name}
                          onChange={value => {
                            setName(value);
                            setError('');
                          }}
                          onEnter={start === null ? undefined : book}
                          status={error ? {type: 'error', message: error} : undefined}
                        />
                        <Button size="lg" variant="primary" isDisabled={start === null} label={start === null ? 'Pick a time first' : 'Book them'} xstyle={[s.cta, s.wide]} onClick={book} />
                      </div>
                    </>
                  )}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.wrap, s.foot)}>
              <div>
                <div {...stylex.props(s.strong)}>If we miss a spot</div>
                Send a picture by the next evening and we come back for it, free.
              </div>
              <div>
                <div {...stylex.props(s.strong)}>Who we are</div>
                Six cleaners who own the company. Insured, background checked, and paid $31 an hour.
              </div>
              <div>
                <div {...stylex.props(s.strong)}>Pink Gloves</div>
                40 Hope Street, Providence
                <br />
                (401) 555-0139
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};