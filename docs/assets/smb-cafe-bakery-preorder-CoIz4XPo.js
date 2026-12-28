var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Neighborhood Cafe & Bakery — the site for Half Past Six, a corner bakery
 * that sells out by lunch.
 *
 * Frame: one scrolling page. Header | this morning's counter | the clock and the
 * live shop | the bake board,
 * where you order | coffee | wholesale | hours | footer. The bag is a drawer.
 *
 * One number runs the page: the time. Drag it and the oven, the shelves, the
 * board, and what you can still order all move together. The bag works out the
 * first pickup window from the last thing in it to come out of the oven.
 *
 * Responsive contract:
 * - >=1000px: shelves and oven side by side, board in five columns.
 * - 641-999px: board drops the note column.
 * - <=640px: the shop splits into shelves and oven, a bag bar sticks to the
 *   bottom.
 *
 * Container policy: ruled rows for the board. No cards.
 *
 * Fixture policy: one fixed Saturday. The page opens at 7:40 and only moves
 * when somebody drags the clock.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MenuIcon, MinusIcon, PlusIcon, ShoppingBagIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

/** Times are minutes after midnight. */
const at = (hour: number, minute = 0) => hour * 60 + minute;
const OPENS = at(6);
const SHUTS = at(14);

const clock = (time: number) => {
  const hour = Math.floor(time / 60);
  const minute = String(time % 60).padStart(2, '0');
  return \`\${hour > 12 ? hour - 12 : hour}:\${minute}\`;
};
const half = (time: number) => (time >= 720 ? 'pm' : 'am');

type BakeId = 'sour' | 'rye' | 'baguette' | 'croissant' | 'bun' | 'danish' | 'cookie' | 'focaccia';
interface Bake {
  id: BakeId;
  name: string;
  note: string;
  price: number;
  /** Goes into the oven, comes out, and is usually gone. */
  into: number;
  out: number;
  gone: number;
  made: number;
}
const BAKES: Bake[] = [
  {id: 'croissant', name: 'Butter croissant', note: 'Three days of folding. It leaves flakes on your coat.', price: 4.5, into: at(5, 50), out: at(6, 15), gone: at(11), made: 96},
  {id: 'sour', name: 'Corner sourdough', note: 'Dark crust, sour middle. It is better on the second day.', price: 9, into: at(6, 10), out: at(6, 55), gone: at(13), made: 60},
  {id: 'bun', name: 'Cardamom bun', note: 'Tied by hand, so no two match. Pick the ugly one.', price: 5, into: at(7, 5), out: at(7, 30), gone: at(10, 30), made: 72},
  {id: 'baguette', name: 'Baguette', note: 'Baked twice a morning. This is the second go.', price: 4, into: at(7, 30), out: at(8), gone: at(12), made: 80},
  {id: 'danish', name: 'Rhubarb danish', note: 'Until the rhubarb runs out, probably in May.', price: 6, into: at(8, 5), out: at(8, 30), gone: at(11, 30), made: 40},
  {id: 'rye', name: 'Seeded rye', note: 'Heavy as a brick and keeps for a week.', price: 11, into: at(8), out: at(9), gone: at(14, 30), made: 24},
  {id: 'cookie', name: 'Salted rye cookie', note: 'Soft in the middle until about noon.', price: 4, into: at(9, 45), out: at(10), gone: at(14, 30), made: 90},
  {id: 'focaccia', name: 'Potato focaccia', note: 'For lunch. Sold by the slab, with rosemary.', price: 7, into: at(10, 35), out: at(11, 10), gone: at(13, 30), made: 36},
];

type Stage = 'proving' | 'oven' | 'shelf' | 'gone';
const stageOf = (bake: Bake, time: number): Stage => (time < bake.into ? 'proving' : time < bake.out ? 'oven' : time < bake.gone ? 'shelf' : 'gone');
const leftOf = (bake: Bake, time: number) => {
  const stage = stageOf(bake, time);
  if (stage === 'gone') return 0;
  if (stage !== 'shelf') return bake.made;
  return Math.max(1, Math.round(bake.made * (1 - (time - bake.out) / (bake.gone - bake.out))));
};

interface Drink {
  id: string;
  name: string;
  note: string;
  price: number;
  /** Layers from the bottom of the cup, as [color, share]. */
  layers: [string, number][];
}
const DRINKS: Drink[] = [
  {id: 'flat', name: 'Flat white', note: 'Two shots, not much milk', price: 4.75, layers: [['#4A2817', 38], ['#C89A6B', 42], ['#F6E8D4', 12]]},
  {id: 'filter', name: 'Filter', note: 'Refills until eleven', price: 3.5, layers: [['#3A1F12', 86]]},
  {id: 'cortado', name: 'Cortado', note: 'For people in a hurry', price: 4.25, layers: [['#4A2817', 32], ['#D7B48B', 30]]},
  {id: 'cocoa', name: 'Cocoa', note: 'Made with real chocolate, so it is slow', price: 5, layers: [['#6B3A22', 74], ['#FFF8EC', 18]]},
  {id: 'tea', name: 'Pot of tea', note: 'Black, mint, or whatever is in the tin', price: 4, layers: [['#B8622B', 80]]},
];

const HOURS = [
  {day: 'Monday', open: 'Closed. We sleep.'},
  {day: 'Tuesday to Friday', open: '6 am to 2 pm'},
  {day: 'Saturday', open: '6 am to 2 pm, with a line', isToday: true},
  {day: 'Sunday', open: '7 am to 1 pm'},
];

const money = (value: number) => \`$\${value.toFixed(2)}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1F45C4, #9DB4FF)',
  '--color-text-accent': 'light-dark(#1F45C4, #A9BDFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A1440)',
  '--color-accent-muted': 'light-dark(rgba(31, 69, 196, 0.1), rgba(157, 180, 255, 0.18))',
  '--color-neutral': 'light-dark(rgba(20, 27, 58, 0.07), rgba(232, 236, 255, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #0E1226)',
  '--color-background-surface': 'light-dark(#FFFFFF, #171C36)',
  '--color-background-card': 'light-dark(#FFFFFF, #171C36)',
  '--color-background-popover': 'light-dark(#FFFFFF, #171C36)',
  '--color-text-primary': 'light-dark(#141B3A, #EEF0FF)',
  '--color-text-secondary': 'light-dark(#565D7D, #AAB1D2)',
  '--color-border': 'light-dark(rgba(20, 27, 58, 0.17), rgba(232, 236, 255, 0.2))',
  '--color-track': 'light-dark(rgba(20, 27, 58, 0.2), rgba(232, 236, 255, 0.26))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--hp-butter': 'light-dark(#FFE48F, #2C2E55)',
  '--hp-butter-deep': 'light-dark(#FFD55C, #383B6B)',
  '--hp-wall': 'light-dark(#DCE6FF, #1A2148)',
  '--hp-wall-line': 'light-dark(#C5D4FC, #232C5C)',
  '--hp-floor': 'light-dark(#1F45C4, #0B1030)',
  '--hp-floor-alt': 'light-dark(#FFFFFF, #2A3570)',
  '--hp-shelf': 'light-dark(#C98A4B, #8A5A34)',
  '--hp-shelf-deep': 'light-dark(#A66D34, #6B4326)',
  '--hp-steel': 'light-dark(#EEF1F6, #3A4166)',
  '--hp-steel-deep': 'light-dark(#C6CDDA, #2A3050)',
  '--hp-hot': 'light-dark(#C2410C, #FFB27A)',
  '--hp-glint': 'light-dark(rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.1))',
  '--hp-dusk': 'light-dark(rgba(14, 18, 38, 0), rgba(14, 18, 38, 0.24))',
  '--hp-sky': 'light-dark(#BFE3FF, #0C1130)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const DISPLAY = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", Nunito, Figtree, system-ui, sans-serif';

const glow = stylex.keyframes({'0%': {opacity: 0.75}, '50%': {opacity: 1}, '100%': {opacity: 0.75}});
const land = stylex.keyframes({from: {transform: 'translateY(-14px)', opacity: 0}, to: {transform: 'translateY(0)', opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'}, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1240, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 112, [PHONE]: 72}, scrollMarginTop: 60},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: {default: 56, [PHONE]: 38}, lineHeight: 1.04, fontWeight: 800, letterSpacing: '-0.035em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 540, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 700},
  tall: {height: 48, paddingInline: 24, fontSize: 17},
  field: {height: 46},

  // ---- header ----
  header: {position: 'sticky', insetBlockStart: 0, zIndex: 5, backgroundColor: 'var(--hp-butter)'},
  bar: {display: 'flex', alignItems: 'center', gap: 4, height: {default: 72, [PHONE]: 62}},
  brand: {display: 'flex', alignItems: 'center', gap: 11, marginInlineEnd: 'auto', whiteSpace: 'nowrap', fontFamily: DISPLAY, fontSize: 21, fontWeight: 800, letterSpacing: '-0.03em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 10},
  link: {height: 44, fontSize: 16},
  bagButton: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},

  // ---- the shop ----
  shop: {display: 'flex', flexDirection: 'column'},
  hero: {backgroundColor: 'var(--hp-butter)'},
  scenes: {overflow: 'hidden'},
  counter: {position: 'relative', height: {default: 'clamp(360px, 30vw, 600px)', [STACK]: 420, [PHONE]: 268}, overflow: 'hidden'},
  photo: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: {default: '50% 84%', [PHONE]: '46% 100%'}},
  dusk: {position: 'absolute', inset: 0, backgroundColor: 'var(--hp-dusk)', pointerEvents: 'none'},
  heroTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 14, alignItems: 'end', paddingBlockStart: {default: 28, [PHONE]: 12}, paddingBlockEnd: {default: 30, [PHONE]: 22}},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: {default: 'clamp(52px, 5vw, 78px)', [PHONE]: 44}, lineHeight: 0.96, fontWeight: 800, letterSpacing: '-0.05em', textWrap: 'balance'},
  lede: {margin: 0, fontSize: {default: 19, [PHONE]: 17}, lineHeight: {default: '29px', [PHONE]: '26px'}, textWrap: 'pretty'},
  scene: {display: 'block', width: '100%', height: {default: 'min(30vw, 480px)', [STACK]: 380, [PHONE]: 206}},
  heat: {animationName: {default: glow, [REDUCED]: 'none'}, animationDuration: '2.400s', animationIterationCount: 'infinite'},
  loaf: {animationName: {default: land, [REDUCED]: 'none'}, animationDuration: '320ms', animationTimingFunction: 'cubic-bezier(0.2, 1.3, 0.4, 1)', animationFillMode: 'backwards'},

  // ---- the clock ----
  clockBand: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  clockRow: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 44, rowGap: 4, alignItems: 'center', paddingBlock: {default: 20, [PHONE]: 16}},
  time: {display: 'flex', alignItems: 'baseline', gap: 8, minWidth: {default: 190, [PHONE]: 0}, fontFamily: DISPLAY, fontSize: {default: 62, [PHONE]: 46}, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  timeHalf: {fontSize: 22, letterSpacing: '-0.02em'},
  clockSide: {display: 'grid', gap: 6},
  now: {fontWeight: 600, minHeight: 26},

  // ---- the board ----
  board: {marginBlockStart: {default: 40, [PHONE]: 24}, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)'},
  line: {
    display: 'grid',
    gridTemplateColumns: {default: '92px minmax(0, 4fr) minmax(0, 5fr) 178px 148px', [STACK]: '84px minmax(0, 1fr) 148px', [PHONE]: '64px minmax(0, 1fr) auto'},
    columnGap: {default: 24, [PHONE]: 14},
    rowGap: 6,
    alignItems: 'center',
    minHeight: 96,
    paddingBlock: 12,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  art: {display: 'block', width: '100%', height: 'auto', gridRowEnd: {default: 'auto', [STACK]: 'span 2'}},
  bakeName: {fontFamily: DISPLAY, fontSize: {default: 22, [PHONE]: 20}, lineHeight: {default: '27px', [PHONE]: '24px'}, fontWeight: 750, letterSpacing: '-0.025em'},
  bakeNote: {display: {default: 'block', [STACK]: 'none'}, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  bakeStage: {display: 'grid', gridColumnStart: {default: 'auto', [STACK]: 2}, gridRowStart: {default: 'auto', [STACK]: 2}, lineHeight: '23px', fontVariantNumeric: 'tabular-nums'},
  hot: {color: 'var(--hp-hot)', fontWeight: 700},
  add: {justifySelf: 'end', gridColumnStart: {default: 'auto', [STACK]: 3}, gridRowStart: {default: 'auto', [STACK]: 1}, gridRowEnd: {default: 'auto', [STACK]: 'span 2'}},
  addButton: {height: 44, minWidth: {default: 128, [PHONE]: 84}, fontSize: 16},
  step: {display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', width: 132, height: 44, borderRadius: 22, backgroundColor: 'var(--color-accent-muted)'},
  stepButton: {width: 44, height: 44, borderRadius: 22},
  stepNum: {fontWeight: 700, fontVariantNumeric: 'tabular-nums'},

  // ---- coffee ----
  drinks: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: 20, rowGap: 36, marginBlockStart: {default: 40, [PHONE]: 28}},
  drink: {display: 'grid', alignContent: 'space-between', gap: 14, justifyItems: 'start'},
  cup: {display: 'block', width: {default: 150, [PHONE]: 128}, height: 'auto', marginInlineStart: -6},

  // ---- wholesale and hours ----
  trade: {marginBlockStart: {default: 112, [PHONE]: 72}, backgroundColor: 'var(--hp-butter)'},
  tradeIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 12, alignItems: 'center'},
  tradeText: {paddingBlock: {default: 72, [STACK]: 0}, paddingBlockEnd: {default: 72, [STACK]: 52}, order: {default: 0, [STACK]: 2}},
  tradeSub: {color: 'inherit', marginBlockEnd: 26},
  van: {display: 'block', width: '100%', height: 'auto', alignSelf: 'end'},
  visit: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 28},
  hours: {margin: 0},
  hour: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 20, paddingBlock: 14, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 18},
  dd: {margin: 0},
  footer: {marginBlockStart: {default: 96, [PHONE]: 64}, paddingBlock: 36, paddingBlockEnd: {default: 36, [PHONE]: 110}, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14},

  // ---- the bag ----
  bagBar: {position: 'fixed', insetInline: 14, insetBlockEnd: 14, zIndex: 6},
  bagBarButton: {width: '100%', height: 54, fontSize: 17, boxShadow: '0 12px 30px -8px rgba(10, 18, 60, 0.5)'},
  bag: {display: 'flex', flexDirection: 'column', gap: 20, minHeight: '100%', paddingBlock: 24, paddingInline: 26, fontSize: 17, lineHeight: '25px'},
  bagHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  bagTitle: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: 32, lineHeight: '38px', fontWeight: 800, letterSpacing: '-0.035em'},
  bagLine: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 14, alignItems: 'center', paddingBlock: 12, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  total: {display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  why: {margin: 0, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  done: {display: 'grid', gap: 14, justifyItems: 'start'},
  bagArt: {display: 'block', width: 190, height: 'auto'},
  dialog: {display: 'grid', gap: 18, paddingBlock: 26, paddingInline: {default: 28, [PHONE]: 20}, fontSize: 17, lineHeight: '25px'},
  two: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 16},
});

/** The photograph this page is built around. */
const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-cafe-bakery-preorder.webp\`;

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ============= THE BREAD =============

const CRUST = {pale: '#F4DDB0', light: '#E8AE5E', mid: '#CC8238', deep: '#96531F', dark: '#5F3215'};

/** Each bake, about 80 wide, sitting on y 0. */
const SHAPES: Record<BakeId, ReactNode> = {
  sour: (
    <>
      <path d="M-40 0c-6-26 8-46 40-46S46-26 40 0c-22 4-58 4-80 0Z" fill={CRUST.deep} />
      <path d="M-34-10c-2-20 12-30 34-31 20 0 34 8 36 24-20-12-50-10-70 7Z" fill={CRUST.mid} />
      <path d="M-22-18c10-16 32-20 48-14M-8-12c10-12 24-14 36-8" stroke={CRUST.pale} strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  rye: (
    <>
      <path d="M-42 0v-28c0-10 14-14 42-14s42 4 42 14V0Z" fill={CRUST.dark} />
      <path d="M-42-26c0-10 14-14 42-14s42 4 42 14c-20-6-64-6-84 0Z" fill="#7C4722" />
      <g fill={CRUST.pale}>
        <path d="M-30-34h6v3h-6ZM-14-38h6v3h-6ZM4-36h6v3H4ZM18-38h6v3h-6ZM30-33h6v3h-6ZM-22-30h5v3h-5ZM12-31h5v3h-5ZM-4-31h5v3h-5Z" />
      </g>
    </>
  ),
  baguette: (
    <g transform="rotate(-4)">
      <path d="M-50-6c0-12 14-16 50-16s50 4 50 16S36 4 0 4-50 4-50-6Z" fill={CRUST.mid} />
      <path d="M-34-6l14-13M-12-4l14-15M10-4l14-14M30-5l10-10" stroke={CRUST.pale} strokeWidth="5" strokeLinecap="round" />
    </g>
  ),
  croissant: (
    <>
      <path d="M-44 0c-6-12 4-22 14-24C-24-38-12-44 2-44s26 8 30 22c12 2 18 12 12 22-8-6-18-8-26-6-10-6-26-6-36 0-10-2-18 0-26 6Z" fill={CRUST.mid} />
      <path d="M-30-24c4 8 8 14 12 18M-12-40c-2 14-2 24 0 34M14-42c4 14 4 24 4 36M32-22c-4 8-8 12-14 16" stroke={CRUST.deep} strokeWidth="3.500" strokeLinecap="round" fill="none" />
      <path d="M-20-30c2-4 6-6 10-8M4-39c4 0 6 1 8 3" stroke={CRUST.pale} strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  bun: (
    <>
      <path d="M-34 0c-8-22 6-42 34-42S42-22 34 0c-18 4-50 4-68 0Z" fill={CRUST.light} />
      <path d="M-34-8c16-22 44-30 62-24M-26-24c18-4 40 4 54 20M-6-42c-10 12-12 28-4 42M14-40c8 12 8 28 0 40" stroke={CRUST.deep} strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8" />
      <g fill="#FFFFFF">
        <circle cx="-14" cy="-30" r="2.500" />
        <circle cx="4" cy="-34" r="2.500" />
        <circle cx="18" cy="-24" r="2.500" />
        <circle cx="-2" cy="-20" r="2.500" />
        <circle cx="-20" cy="-14" r="2.500" />
        <circle cx="22" cy="-10" r="2.500" />
      </g>
    </>
  ),
  danish: (
    <>
      <path d="M-42 0c-2-14 6-22 16-24 14-4 38-4 52 0 10 2 18 10 16 24-22 4-62 4-84 0Z" fill={CRUST.mid} />
      <path d="M-30-18c12-10 48-10 60 0-6 8-54 8-60 0Z" fill="#FFF0C9" />
      <path d="M-22-20l36-4M-16-15l38-4M-8-25l28-2" stroke="#E0567A" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  cookie: (
    <>
      <path d="M-36 0c-6-10 2-20 36-20S42-10 36 0c-18 3-54 3-72 0Z" fill="#A86A35" />
      <path d="M-32-6c2-8 14-12 32-12s30 4 32 12c-14-4-50-4-64 0Z" fill="#C4854A" />
      <path d="M-20-14l8-2 2 5-9 1ZM2-17l9 1-2 5-8-1ZM16-11l8 1-2 5-8-2ZM-8-8l8 0-1 5-8-1Z" fill="#3E2012" />
    </>
  ),
  focaccia: (
    <>
      <path d="M-46 0v-16c0-8 8-10 46-10s46 2 46 10V0Z" fill={CRUST.light} />
      <path d="M-46-14c0-8 8-10 46-10s46 2 46 10c-20 4-72 4-92 0Z" fill="#F3CB7C" />
      <path d="M-34-18h10M-14-20h12M8-18h11M26-19h10" stroke={CRUST.deep} strokeWidth="4" strokeLinecap="round" opacity="0.6" />
      <path d="M-24-24l-8-8M-22-24l2-10M10-24l-8-8M12-24l3-10M30-23l6-8" stroke="#4F7A45" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};

function BakeArt({id, isRaw}: {id: BakeId; isRaw: boolean}) {
  return (
    <svg viewBox="-54 -52 108 62" aria-hidden style={{opacity: isRaw ? 0.45 : 1}} {...stylex.props(s.art)}>
      <ellipse cx="0" cy="2" rx="48" ry="6" fill="#000000" opacity="0.12" />
      {SHAPES[id]}
    </svg>
  );
}

// ============= THE SHOP =============

const SPOTS: {id: BakeId; x: number; y: number; w: number; most: number; k: number}[] = [
  {id: 'sour', x: 200, y: 196, w: 92, most: 4, k: 1.05},
  {id: 'rye', x: 572, y: 196, w: 82, most: 3, k: 0.85},
  {id: 'croissant', x: 200, y: 308, w: 76, most: 5, k: 0.82},
  {id: 'bun', x: 606, y: 308, w: 62, most: 3, k: 0.78},
  {id: 'danish', x: 200, y: 420, w: 88, most: 3, k: 0.9},
  {id: 'cookie', x: 470, y: 420, w: 58, most: 3, k: 0.72},
  {id: 'focaccia', x: 664, y: 420, w: 74, most: 2, k: 0.72},
];

function Shop({time, view, tag = 1}: {time: number; view: string; tag?: number}) {
  const inOven = BAKES.filter(bake => stageOf(bake, time) === 'oven').slice(0, 2);
  const baguettes = BAKES[3];
  const standing = stageOf(baguettes, time) === 'shelf' ? Math.ceil((leftOf(baguettes, time) / baguettes.made) * 6) : 0;
  const turn = ((time % 720) / 720) * 360;
  const sun = (time - OPENS) / (SHUTS - OPENS);
  const line = Math.max(0, Math.round(5 * Math.sin(Math.PI * Math.min(1, sun * 1.25)) - 0.2));
  return (
    <svg viewBox={view} preserveAspectRatio="xMidYMax slice" role="img" aria-label={\`The shop at \${clock(time)}. \${inOven.length > 0 ? \`\${inOven.map(bake => bake.name).join(' and ')} in the oven.\` : 'The oven is resting.'}\`} {...stylex.props(s.scene)}>
      <defs>
        <radialGradient id="hp-fire" cy="0.7">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="0.5" stopColor="#FF9A3D" />
          <stop offset="1" stopColor="#7A2408" />
        </radialGradient>
        <linearGradient id="hp-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--hp-glint)" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1600" height="540" fill="var(--hp-wall)" />
      <path d={Array.from({length: 10}, (_, i) => \`M0 \${i * 48 + 24}h1600\`).join('')} stroke="var(--hp-wall-line)" strokeWidth="2.500" />
      <path d={Array.from({length: 34}, (_, i) => \`M\${i * 48 + 24} 0v504\`).join('')} stroke="var(--hp-wall-line)" strokeWidth="2.500" />
      {Array.from({length: 34}, (_, i) => (
        <rect key={i} x={i * 48} y="504" width="48" height="36" fill={i % 2 === 0 ? 'var(--hp-floor)' : 'var(--hp-floor-alt)'} />
      ))}

      {/* the shelves */}
      <rect x="146" y="92" width="654" height="412" rx="6" fill="var(--hp-shelf-deep)" />
      <rect x="160" y="106" width="626" height="386" fill="#7A4A22" opacity="0.55" />
      {[196, 308, 420].map(y => (
        <g key={y}>
          <rect x="146" y={y} width="654" height="14" rx="3" fill="var(--hp-shelf)" />
          <rect x="160" y={y + 14} width="626" height="10" fill="#000000" opacity="0.16" />
        </g>
      ))}
      <rect x="146" y="470" width="654" height="34" fill="var(--hp-shelf)" />
      {SPOTS.map(spot => {
        const bake = BAKES.find(item => item.id === spot.id) ?? BAKES[0];
        const count = stageOf(bake, time) === 'shelf' ? Math.ceil((leftOf(bake, time) / bake.made) * spot.most) : 0;
        return (
          <g key={spot.id}>
            {Array.from({length: count}, (_, i) => (
              <g key={i} transform={\`translate(\${spot.x + i * spot.w + 14} \${spot.y}) scale(\${spot.k})\`}>
                <g style={{animationDelay: \`\${i * 50}ms\`}} {...stylex.props(s.loaf)}>
                  {SHAPES[spot.id]}
                </g>
              </g>
            ))}
            <g transform={\`translate(\${spot.x} \${spot.y + 1}) scale(\${tag})\`}>
              <rect x="-26" width="52" height="20" rx="3" fill="#FFFFFF" />
            <text y="15" textAnchor="middle" fontSize="15" fontWeight="700" fill="#141B3A">
              {count === 0 ? (stageOf(bake, time) === 'gone' ? 'gone' : 'soon') : money(bake.price)}
            </text>
            </g>
          </g>
        );
      })}

      {/* clock */}
      <g transform="translate(872 150)">
        <circle r="58" fill="#141B3A" />
        <circle r="50" fill="#FFFFFF" />
        {Array.from({length: 12}, (_, i) => (
          <path key={i} d="M0-44v8" stroke="#141B3A" strokeWidth={i % 3 === 0 ? 5 : 2.5} transform={\`rotate(\${i * 30})\`} />
        ))}
        <path d="M0 6v-28" stroke="#141B3A" strokeWidth="6" strokeLinecap="round" transform={\`rotate(\${turn})\`} />
        <path d="M0 8v-44" stroke="#1F45C4" strokeWidth="4" strokeLinecap="round" transform={\`rotate(\${(time % 60) * 6})\`} />
        <circle r="5" fill="#FF7A3D" />
      </g>
      {/* baguette basket */}
      <g transform="translate(872 500)">
        {Array.from({length: standing}, (_, i) => (
          <g key={i} transform={\`translate(\${-34 + i * 14} \${-104 - (i % 2) * 12}) rotate(\${84 + i * 3}) scale(1.15)\`}>
            {SHAPES.baguette}
          </g>
        ))}
        <path d="M-56-92h112l-12 92h-88Z" fill="var(--hp-shelf)" />
        <path d="M-54-72H54M-51-50H51M-48-28H48M-30-92l5 92M0-92V0M30-92l-5 92" stroke="var(--hp-shelf-deep)" strokeWidth="4" />
        <rect x="-60" y="-100" width="120" height="14" rx="7" fill="var(--hp-shelf-deep)" />
      </g>

      {/* the oven */}
      <rect x="970" y="60" width="340" height="444" rx="14" fill="var(--hp-steel)" />
      <path d="M1096 60V0h88v60Z" fill="var(--hp-steel-deep)" />
      <rect x="970" y="60" width="340" height="60" rx="14" fill="var(--hp-steel-deep)" />
      <circle cx="1006" cy="90" r="12" fill={inOven.length > 0 ? '#FF7A3D' : '#8A93AB'} />
      <circle cx="1044" cy="90" r="12" fill="#FFFFFF" />
      <text x="1284" y="98" textAnchor="end" fontSize="24" fontWeight="700" fill="var(--color-text-primary)">
        {inOven.length > 0 ? '480°' : 'Resting'}
      </text>
      {[0, 1].map(row => {
        const bake = inOven[row];
        const top = 142 + row * 176;
        return (
          <g key={row} transform={\`translate(996 \${top})\`}>
            <rect width="288" height="150" rx="12" fill="var(--hp-steel-deep)" />
            <rect x="18" y="16" width="252" height="100" rx="8" fill={bake ? 'url(#hp-fire)' : '#2A1D22'} {...stylex.props(bake && s.heat)} />
            <path d="M18 92h252" stroke="#3A1408" strokeWidth="4" opacity="0.7" />
            {bake && [0, 1, 2].map(i => (
              <g key={\`\${bake.id}\${i}\`} transform={\`translate(\${62 + i * 82} 90) scale(0.86)\`}>
                {SHAPES[bake.id]}
              </g>
            ))}
            <path d="M52 16h60l-50 100H18V78Z" fill="#FFFFFF" opacity="0.13" />
            <rect x="60" y="126" width="168" height="12" rx="6" fill="#8A93AB" />
          </g>
        );
      })}

      {/* the window and the line outside */}
      <rect x="1360" y="92" width="240" height="412" fill="var(--hp-floor)" />
      <rect x="1376" y="108" width="224" height="396" fill="var(--hp-sky)" />
      <circle cx={1420 + sun * 150} cy={260 - Math.sin(sun * Math.PI) * 110} r="28" fill="#FFF3C2" />
      <path d="M1376 420h224v84h-224Z" fill="var(--hp-steel-deep)" />
      <svg x="1376" y="108" width="224" height="396" viewBox="1376 108 224 396">
      {Array.from({length: line}, (_, i) => {
        const shirt = ['#E0567A', '#2F6B3C', '#F2A541', '#141B3A', '#7C4722'][i];
        const skin = ['#F0C6A4', '#7A4A2E', '#D49A6E', '#5F3A26', '#EBC19A'][i];
        const hair = ['#5B2F1A', '#17100D', '#2A1B16', '#17100D', '#C9703A'][i];
        return (
          <g key={i} transform={\`translate(\${1416 + i * 44} \${i % 2 === 0 ? 332 : 316})\`}>
            <path d="M-26 240V74c0-20 10-28 26-28s26 8 26 28v166Z" fill={shirt} />
            <circle cx="0" cy="22" r="21" fill={skin} />
            <path d="M-23 24C-26-6 26-6 23 24 16 10 6 8-4 10c-8 2-14 6-19 14Z" fill={hair} />
          </g>
        );
      })}
      </svg>
      <path d="M1376 108h110l-110 220Z" fill="url(#hp-light)" />
      <path d="M1488 92v412" stroke="var(--hp-floor)" strokeWidth="10" />
    </svg>
  );
}

// ============= THE CUPS =============

function Cup({drink}: {drink: Drink}) {
  let top = 100;
  return (
    <svg viewBox="0 0 150 130" aria-hidden {...stylex.props(s.cup)}>
      <defs>
        <clipPath id={\`hp-cup-\${drink.id}\`}>
          <path d="M22 18h84l-8 74c-1 6-5 8-10 8H40c-5 0-9-2-10-8Z" />
        </clipPath>
      </defs>
      <ellipse cx="66" cy="112" rx="58" ry="8" fill="#000000" opacity="0.1" />
      <path d="M104 36c36-6 36 44-4 42" fill="none" stroke="var(--color-accent)" strokeWidth="9" />
      <g clipPath={\`url(#hp-cup-\${drink.id})\`}>
        <rect x="10" y="10" width="110" height="100" fill="var(--hp-wall)" />
        {drink.layers.map(([color, share]) => {
          const height = share * 0.82;
          top -= height;
          return <rect key={color} x="10" y={top} width="110" height={height + 1} fill={color} />;
        })}
        <path d="M34 20l6 78" stroke="#FFFFFF" strokeWidth="8" opacity="0.35" strokeLinecap="round" />
      </g>
      <path d="M22 18h84l-8 74c-1 6-5 8-10 8H40c-5 0-9-2-10-8Z" fill="none" stroke="var(--color-accent)" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

function PaperBag() {
  return (
    <svg viewBox="0 0 190 170" aria-hidden {...stylex.props(s.bagArt)}>
      <ellipse cx="96" cy="160" rx="74" ry="8" fill="#000000" opacity="0.12" />
      <g transform="translate(70 62) rotate(74) scale(1.300)">{SHAPES.baguette}</g>
      <g transform="translate(112 66) scale(0.95)">{SHAPES.croissant}</g>
      <path d="M36 62l10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 8 6v96H36Z" fill="#E8C08A" />
      <path d="M36 62l22 8v88H36Z" fill="#D2A568" />
      <circle cx="102" cy="112" r="22" fill="#1F45C4" />
      <path d="M102 112V97M102 112v11" stroke="#FFFFFF" strokeWidth="4.500" strokeLinecap="round" />
    </svg>
  );
}

function Van() {
  return (
    <svg viewBox="0 0 620 380" role="img" aria-label="A blue delivery van with its back open, stacked with bread crates" {...stylex.props(s.van)}>
      <circle cx="430" cy="150" r="120" fill="var(--hp-butter-deep)" />
      <path d="M40 340V130c0-20 12-32 32-32h300c14 0 24 6 32 18l52 84 84 24c18 6 26 18 26 36v80Z" fill="#1F45C4" />
      <path d="M362 118h18c8 0 14 4 18 10l42 72h-78Z" fill="#CFE6FF" />
      <path d="M372 118h22l-26 60Z" fill="#FFFFFF" opacity="0.7" />
      <path d="M40 216h400" stroke="#FFE48F" strokeWidth="10" />
      <path d="M40 252h526" stroke="#16349A" strokeWidth="4" />
      <circle cx="200" cy="164" r="38" fill="#FFE48F" />
      <path d="M200 164v28M200 164v18" stroke="#141B3A" strokeWidth="8" strokeLinecap="round" />
      <path d="M200 164l-14 22" stroke="#141B3A" strokeWidth="8" strokeLinecap="round" />
      <rect x="540" y="250" width="26" height="22" rx="6" fill="#FFE48F" />
      {[140, 452].map(x => (
        <g key={x} transform={\`translate(\${x} 338)\`}>
          <circle r="42" fill="#141B3A" />
          <circle r="20" fill="#EEF1F6" />
        </g>
      ))}
      {[0, 1, 2].map(i => (
        <g key={i} transform={\`translate(-4 \${330 - i * 52})\`}>
          <g transform="translate(46 4) scale(0.8)">{i === 0 ? SHAPES.sour : i === 1 ? SHAPES.rye : SHAPES.bun}</g>
          <g transform="translate(100 4) scale(0.8)">{i === 0 ? SHAPES.sour : i === 1 ? SHAPES.rye : SHAPES.bun}</g>
          <path d="M6 0h136v34H6Z" fill="#E8B05A" />
          <path d="M20 12h108M20 24h108" stroke="#B9782F" strokeWidth="4" />
        </g>
      ))}
    </svg>
  );
}

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
      <circle cx="17" cy="17" r="17" fill="var(--color-accent)" />
      <path d="M17 17v10M17 17l3.500 6" stroke="var(--color-on-accent)" strokeWidth="3.400" strokeLinecap="round" />
    </svg>
  );
}

// ============= WHOLESALE =============

const KINDS = ['Cafe', 'Restaurant', 'Shop', 'Office', 'Something else'];

function Wholesale({isOpen, onClose}: {isOpen: boolean; onClose: () => void}) {
  const [place, setPlace] = useState('');
  const [email, setEmail] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [words, setWords] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  const send = () => {
    if (!/^\\S+@\\S+\\.\\S+$/.test(email)) setError('We need an email to write back to');
    else setSent(true);
  };
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={560} padding={0} aria-label="Wholesale" purpose="form">
      <div {...stylex.props(s.dialog)}>
        <div {...stylex.props(s.bagHead)}>
          <h2 {...stylex.props(s.bagTitle)}>{isSent ? 'Got it' : 'Bread for your place'}</h2>
          <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={onClose} xstyle={s.stepButton} />
        </div>
        {isSent ? (
          <div role="status" {...stylex.props(s.done)}>
            <span>Dani will write to {email} by Tuesday, and a box of samples will turn up{place ? \` at \${place}\` : ''} before that.</span>
            <Button variant="primary" label="Back to the shop" onClick={onClose} xstyle={s.tall} />
          </div>
        ) : (
          <>
            <div {...stylex.props(s.two)}>
              <TextInput size="lg" label="Name of your place" value={place} onChange={setPlace} width="100%" controlXstyle={s.field} />
              <Selector size="lg" label="What it is" value={kind} onChange={setKind} options={KINDS} width="100%" controlXstyle={s.field} />
            </div>
            <TextInput
              size="lg"
              type="email"
              label="Email"
              value={email}
              onChange={value => {
                setEmail(value);
                setError('');
              }}
              status={error ? {type: 'error', message: error} : undefined}
              width="100%"
              controlXstyle={s.field}
            />
            <TextArea label="What you need, and how often" value={words} onChange={setWords} rows={3} placeholder="Twenty loaves on weekdays, buns on Friday" width="100%" />
            <Button variant="primary" label="Send it to Dani" onClick={send} xstyle={s.tall} />
          </>
        )}
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

interface Item {
  id: string;
  name: string;
  price: number;
  ready: number;
}
const ITEMS: Item[] = [...BAKES.map(({id, name, price, out}) => ({id, name, price, ready: out})), ...DRINKS.map(({id, name, price}) => ({id, name, price, ready: OPENS}))];

const LINKS = [
  {id: 'hp-board', label: 'Today’s bake'},
  {id: 'hp-coffee', label: 'Coffee'},
  {id: 'hp-trade', label: 'Wholesale'},
  {id: 'hp-visit', label: 'Visit'},
];

function Stepper({name, count, onChange}: {name: string; count: number; onChange: (next: number) => void}) {
  return (
    <div role="group" aria-label={name} {...stylex.props(s.step)}>
      <IconButton label={\`One fewer \${name}\`} variant="ghost" icon={<Icon icon={MinusIcon} size="sm" color="inherit" />} onClick={() => onChange(count - 1)} xstyle={s.stepButton} />
      <span aria-live="polite" {...stylex.props(s.stepNum)}>
        {count}
      </span>
      <IconButton label={\`One more \${name}\`} variant="ghost" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onChange(count + 1)} xstyle={s.stepButton} />
    </div>
  );
}

export default function SmbCafeBakeryPreorder() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [time, setTime] = useState(at(7, 40));
  const [bag, setBag] = useState<Record<string, number>>({sour: 1, bun: 2});
  const [isBagOpen, setBagOpen] = useState(false);
  const [isTradeOpen, setTradeOpen] = useState(false);
  const [wanted, setWanted] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [ordered, setOrdered] = useState<{name: string; when: string} | null>(null);

  const lines = ITEMS.filter(item => (bag[item.id] ?? 0) > 0);
  const count = lines.reduce((sum, item) => sum + bag[item.id], 0);
  const total = lines.reduce((sum, item) => sum + bag[item.id] * item.price, 0);
  const put = (id: string, next: number) => {
    setBag(now => ({...now, [id]: Math.max(0, Math.min(12, next))}));
    setOrdered(null);
  };

  // The bag is ready when its slowest loaf is, and never sooner than ten minutes from now.
  const slowest = lines.reduce<Item | null>((last, item) => (last === null || item.ready > last.ready ? item : last), null);
  const earliest = Math.max(time + 10, (slowest?.ready ?? OPENS) + 10);
  const firstSlot = Math.ceil(earliest / 15) * 15;
  const slots = Array.from({length: 40}, (_, i) => firstSlot + i * 15)
    .filter(slot => slot <= SHUTS - 15)
    .map(slot => ({value: String(slot), label: \`\${clock(slot)} to \${clock(slot + 15)} \${half(slot + 15)}\`}));
  const slot = slots.find(item => item.value === wanted) ?? slots[0];

  const inOven = BAKES.filter(bake => stageOf(bake, time) === 'oven');
  const next = BAKES.filter(bake => bake.out > time).sort((a, b) => a.out - b.out)[0];
  const news = inOven.length > 0 ? \`\${inOven.map(bake => bake.name.toLowerCase()).join(' and ')} in the oven, out at \${clock(inOven[0].out)}\` : next ? \`next out is \${next.name.toLowerCase()} at \${clock(next.out)}\` : 'the oven is off, what you see is what is left';

  const order = () => {
    if (!slot) return;
    if (name.trim() === '') {
      setError('We write a name on the bag');
      return;
    }
    setOrdered({name: name.trim().slice(0, 20), when: slot.label});
    setBag({});
  };
  const openBag = () => setBagOpen(true);

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.wrap, s.bar)}>
          <span {...stylex.props(s.brand)}>
            <Mark />
            Half Past Six
          </span>
          <nav aria-label="Main" {...stylex.props(s.links)}>
            {LINKS.map(link => (
              <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.link} />
            ))}
          </nav>
          {!isPhone && <Button variant="primary" label={count === 0 ? 'Bag' : \`Bag, \${count}\`} icon={<Icon icon={ShoppingBagIcon} size="sm" color="inherit" />} onClick={openBag} xstyle={s.bagButton} />}
          {isPhone && (
            <DropdownMenu
              hasChevron={false}
              button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.link}}
              items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
            />
          )}
        </div>
      </header>

      <main>
        <section {...stylex.props(s.shop)}>
          <div {...stylex.props(s.hero)}>
          <div {...stylex.props(s.wrap, s.heroTop)}>
            <h1 {...stylex.props(s.h1)}>Warm bread, most mornings gone by one</h1>
            <p {...stylex.props(s.lede)}>We bake eight things, one after another, from six. Drag the clock to see what is out when you wake up, and put it in a bag before the line does.</p>
          </div>
          </div>
          <div {...stylex.props(s.counter)}>
            <img src={PHOTO} alt="This morning’s counter in low sun: sourdough, croissants, cardamom buns, and three cups of coffee" width={1280} height={720} fetchPriority="high" {...stylex.props(s.photo)} />
            <span aria-hidden {...stylex.props(s.dusk)} />
          </div>
        <div style={{'--color-accent': 'light-dark(#FFE48F, #1F45C4)', '--color-track': 'light-dark(rgba(255, 255, 255, 0.35), rgba(10, 20, 64, 0.3))'} as CSSProperties}>
          <div style={{backgroundColor: 'light-dark(#1F45C4, #9DB4FF)'}} {...stylex.props(s.clockBand)}>
            <div {...stylex.props(s.wrap, s.clockRow)}>
              <div {...stylex.props(s.time)}>
                {clock(time)}
                <span {...stylex.props(s.timeHalf)}>{half(time)}</span>
              </div>
              <div {...stylex.props(s.clockSide)}>
                <div aria-live="polite" {...stylex.props(s.now)}>
                  {news.charAt(0).toUpperCase() + news.slice(1)}
                </div>
                <Slider label="Time of day" isLabelHidden valueDisplay="none" min={OPENS} max={SHUTS} step={5} value={time} onChange={(value: number) => setTime(value)} formatValue={value => \`\${clock(value)} \${half(value)}\`} />
              </div>
            </div>
          </div>
        </div>
          <div {...stylex.props(s.scenes)}>
          <Shop time={time} view={isPhone ? '130 78 830 440' : '0 0 1600 540'} tag={isPhone ? 1.6 : 1} />
          {isPhone && <Shop time={time} view="960 56 640 330" />}
          </div>
        </section>

        <section id="hp-board" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Out of the oven today</h2>
          <p {...stylex.props(s.sub)}>Order anything, even if it is still dough. We will tell you the first moment you can have it.</p>
          <div {...stylex.props(s.board)}>
            {BAKES.map(bake => {
              const stage = stageOf(bake, time);
              const inBag = bag[bake.id] ?? 0;
              const left = leftOf(bake, time);
              const isHot = stage === 'oven' || (stage === 'shelf' && time - bake.out < 25);
              const isRaw = stage === 'proving' || stage === 'gone';
              return (
                <div key={bake.id} {...stylex.props(s.line)}>
                  <BakeArt id={bake.id} isRaw={isRaw} />
                  <div>
                    <div {...stylex.props(s.bakeName)}>{bake.name}</div>
                    <div {...stylex.props(s.quiet)}>{money(bake.price)}</div>
                  </div>
                  <div {...stylex.props(s.bakeNote)}>{bake.note}</div>
                  <div {...stylex.props(s.bakeStage)}>
                    <span {...stylex.props(s.strong, isHot && s.hot)}>
                      {stage === 'proving' && \`Out at \${clock(bake.out)}\`}
                      {stage === 'oven' && \`Out in \${bake.out - time} min\`}
                      {stage === 'shelf' && (isHot ? 'Still warm' : \`Out since \${clock(bake.out)}\`)}
                      {stage === 'gone' && 'Sold out'}
                    </span>
                    <span {...stylex.props(s.quiet)}>
                      {stage === 'proving' && 'Still dough'}
                      {stage === 'oven' && 'In the oven now'}
                      {stage === 'shelf' && \`\${left} left\`}
                      {stage === 'gone' && 'Back tomorrow'}
                    </span>
                  </div>
                  <div {...stylex.props(s.add)}>
                    {inBag > 0 && stage !== 'gone' ? <Stepper name={bake.name} count={inBag} onChange={nextCount => put(bake.id, nextCount)} /> : <Button variant="secondary" label={stage === 'gone' ? 'Gone' : isPhone ? 'Add' : 'Add to bag'} isDisabled={stage === 'gone'} onClick={() => put(bake.id, 1)} xstyle={s.addButton} />}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section id="hp-coffee" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Something to dip it in</h2>
          <p {...stylex.props(s.sub)}>Beans from two streets away. We start your cup when you walk in, so it is hot.</p>
          <div {...stylex.props(s.drinks)}>
            {DRINKS.map(drink => {
              const inBag = bag[drink.id] ?? 0;
              return (
                <div key={drink.id} {...stylex.props(s.drink)}>
                  <div>
                    <Cup drink={drink} />
                    <div {...stylex.props(s.bakeName)}>{drink.name}</div>
                    <div {...stylex.props(s.quiet)}>
                      {drink.note}, {money(drink.price)}
                    </div>
                  </div>
                  {inBag > 0 ? <Stepper name={drink.name} count={inBag} onChange={nextCount => put(drink.id, nextCount)} /> : <Button variant="secondary" label="Add to bag" onClick={() => put(drink.id, 1)} xstyle={s.addButton} />}
                </div>
              );
            })}
          </div>
        </section>

        <section id="hp-trade" {...stylex.props(s.trade)}>
          <div {...stylex.props(s.wrap, s.tradeIn)}>
            <div {...stylex.props(s.tradeText)}>
              <h2 {...stylex.props(s.h2)}>We also bake for 31 kitchens</h2>
              <p {...stylex.props(s.sub, s.tradeSub)}>The van leaves at a quarter to six. If your place is within five miles, we can probably be there before you open.</p>
              <Button variant="primary" label="Ask about wholesale" onClick={() => setTradeOpen(true)} xstyle={s.tall} />
            </div>
            <Van />
          </div>
        </section>

        <section id="hp-visit" {...stylex.props(s.wrap, s.section, s.visit)}>
          <div>
            <h2 {...stylex.props(s.h2)}>Come before eleven</h2>
            <p {...stylex.props(s.sub)}>18 Mercer Street, on the corner with the blue door. Six stools, a bench outside, and a bowl of water for the dog.</p>
          </div>
          <dl {...stylex.props(s.hours)}>
            {HOURS.map(item => (
              <div key={item.day} {...stylex.props(s.hour, item.isToday && s.strong)}>
                <dt>{item.isToday ? \`Today, \${item.day}\` : item.day}</dt>
                <dd {...stylex.props(s.dd)}>{item.open}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <span>Half Past Six, 18 Mercer Street</span>
          <span>What is left at two goes to the shelter on Vine</span>
        </div>
      </footer>

      {isPhone && (
        <div {...stylex.props(s.bagBar)}>
          <Button variant="primary" label={count === 0 ? 'Your bag is empty' : \`Your bag, \${count} for \${money(total)}\`} icon={<Icon icon={ShoppingBagIcon} size="sm" color="inherit" />} onClick={openBag} xstyle={s.bagBarButton} />
        </div>
      )}

      <Drawer label="Your bag" isOpen={isBagOpen} onOpenChange={setBagOpen} width={440} padding={0} experimental={{isFullWidthOnMobile: true}} style={theme}>
        <div {...stylex.props(s.bag)}>
          <div {...stylex.props(s.bagHead)}>
            <h2 {...stylex.props(s.bagTitle)}>{ordered ? \`See you soon, \${ordered.name}\` : 'Your bag'}</h2>
            <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={() => setBagOpen(false)} xstyle={s.stepButton} />
          </div>
          {ordered && (
            <div role="status" {...stylex.props(s.done)}>
              <PaperBag />
              <span>
                Your bag will be on the shelf by the door, <span {...stylex.props(s.strong)}>{ordered.when}</span>. It has your name on it. Pay when you get here.
              </span>
              <Button variant="primary" label="Done" onClick={() => setBagOpen(false)} xstyle={s.tall} />
            </div>
          )}
          {!ordered && lines.length === 0 && (
            <div {...stylex.props(s.done)}>
              <span>Nothing in it yet. The cardamom buns go first, if that helps.</span>
              <Button variant="primary" label="See the board" onClick={() => setBagOpen(false)} xstyle={s.tall} />
            </div>
          )}
          {!ordered && lines.length > 0 && (
            <>
              <div>
                {lines.map(item => (
                  <div key={item.id} {...stylex.props(s.bagLine)}>
                    <div>
                      <div {...stylex.props(s.strong)}>{item.name}</div>
                      <div {...stylex.props(s.quiet)}>{money(item.price * bag[item.id])}</div>
                    </div>
                    <Stepper name={item.name} count={bag[item.id]} onChange={nextCount => put(item.id, nextCount)} />
                  </div>
                ))}
              </div>
              <div {...stylex.props(s.total)}>
                <span>Total</span>
                <span>{money(total)}</span>
              </div>
              {slot ? <Selector size="lg" label="Pick up today" value={slot.value} onChange={setWanted} options={slots} width="100%" controlXstyle={s.field} /> : <p {...stylex.props(s.why)}>It is too late to pick this up today. Move the clock back, or come by tomorrow.</p>}
              {slot && slowest && slowest.ready > time && (
                <p {...stylex.props(s.why)}>
                  We are waiting on the {slowest.name.toLowerCase()}, which comes out at {clock(slowest.ready)}. Take it out and you could come sooner.
                </p>
              )}
              <TextInput
                size="lg"
                label="Name on the bag"
                value={name}
                onChange={value => {
                  setName(value);
                  setError('');
                }}
                onEnter={order}
                status={error ? {type: 'error', message: error} : undefined}
                width="100%"
                controlXstyle={s.field}
              />
              <Button variant="primary" label="Set it aside for me" isDisabled={!slot} onClick={order} xstyle={s.tall} />
            </>
          )}
        </div>
      </Drawer>
      <Wholesale isOpen={isTradeOpen} onClose={() => setTradeOpen(false)} />
    </div>
  );
}
`;export{e as default};