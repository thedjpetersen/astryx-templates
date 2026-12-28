var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Plant Shop & Florist Storefront — the site for fern & sill, a plant shop
 * with one very good window.
 *
 * Frame: one scrolling page. Header | the windowsill | (hours) | the shop | care
 * guide | visit | footer. The bag is a drawer. The "Customize vibe" bar floats
 * at the bottom for the owner.
 *
 * The windowsill is the shop: press a plant on it and it goes in the bag. The
 * vibe bar changes the real page, not a preview: the palette, where the picture
 * sits, and whether the hours show.
 *
 * Responsive contract:
 * - >=1000px: words beside the window, or under it when photos are on top.
 * - 641-999px: words above the window, shop two across.
 * - <=640px: the window crops to the big plants, shop two across, links move to
 *   a menu.
 *
 * Container policy: plants stand on tinted panels with no borders. No cards.
 *
 * Fixture policy: fixed stock, fixed prices, one fixed Thursday in April.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ClockIcon, ImageUpIcon, MenuIcon, MinusIcon, PawPrintIcon, PlusIcon, ShoppingBagIcon, SunIcon, SunsetIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Light = 'low' | 'some' | 'lots';
type PlantId = 'fern' | 'snake' | 'monstera' | 'calathea' | 'pearls' | 'cactus' | 'olive' | 'tulips' | 'ranunculus';
interface Product {
  id: PlantId;
  name: string;
  text: string;
  price: number;
  size: string;
  kind: 'plant' | 'bouquet';
  light: Light;
  isPetSafe: boolean;
  /** Which tint it stands on. */
  tint: string;
}
const PRODUCTS: Product[] = [
  {id: 'monstera', name: 'Monstera', text: 'Grows a new leaf a month and takes over the corner.', price: 58, size: '10 in pot', kind: 'plant', light: 'some', isPetSafe: false, tint: 'var(--fs-tint-a)'},
  {id: 'fern', name: 'Boston fern', text: 'Our namesake. Likes the bathroom and a long shower.', price: 28, size: '6 in pot', kind: 'plant', light: 'low', isPetSafe: true, tint: 'var(--fs-tint-b)'},
  {id: 'tulips', name: 'The Thursday tulips', text: 'Cut this morning. They keep growing in the vase.', price: 32, size: '15 stems', kind: 'bouquet', light: 'some', isPetSafe: false, tint: 'var(--fs-tint-c)'},
  {id: 'snake', name: 'Snake plant', text: 'For people who travel, or forget.', price: 34, size: '6 in pot', kind: 'plant', light: 'low', isPetSafe: false, tint: 'var(--fs-tint-c)'},
  {id: 'calathea', name: 'Calathea', text: 'Folds its leaves up at night. You can hear it.', price: 36, size: '6 in pot', kind: 'plant', light: 'some', isPetSafe: true, tint: 'var(--fs-tint-a)'},
  {id: 'cactus', name: 'Old man cactus', text: 'Flowers once a year, for about a day.', price: 22, size: '4 in pot', kind: 'plant', light: 'lots', isPetSafe: true, tint: 'var(--fs-tint-b)'},
  {id: 'olive', name: 'Little olive', text: 'Wants the brightest spot you have. No olives, sorry.', price: 74, size: '3 ft tall', kind: 'plant', light: 'lots', isPetSafe: true, tint: 'var(--fs-tint-b)'},
  {id: 'ranunculus', name: 'Ranunculus, too many', text: 'The good messy kind, wrapped in newspaper.', price: 46, size: '20 stems', kind: 'bouquet', light: 'some', isPetSafe: false, tint: 'var(--fs-tint-a)'},
  {id: 'pearls', name: 'String of pearls', text: 'Hang it high and do not fuss.', price: 24, size: '4 in pot', kind: 'plant', light: 'lots', isPetSafe: false, tint: 'var(--fs-tint-c)'},
];
const LIGHT_NAME: Record<Light, string> = {low: 'Low light', some: 'Medium light', lots: 'Lots of sun'};

type Trouble = 'yellow' | 'brown' | 'droopy' | 'holes';
const TROUBLES: Record<Trouble, {label: string; title: string; text: string; then: string}> = {
  yellow: {label: 'Yellow leaves', title: 'You are being too kind', text: 'It is nearly always too much water. Push a finger into the soil up to the second knuckle. If it is damp, walk away.', then: 'Water again when the pot feels light.'},
  brown: {label: 'Brown tips', title: 'The air is dry', text: 'Heating does this in winter. Move it to the bathroom, or stand the pot on a tray of wet pebbles.', then: 'Snip the tips off with scissors. The plant does not mind.'},
  droopy: {label: 'Drooping', title: 'It is thirsty, or it is sulking', text: 'Water it well over the sink. If it has not stood up by tomorrow morning, it is the draft from the door.', then: 'Plants hate being moved. Pick a spot and stick with it.'},
  holes: {label: 'Small holes', title: 'Somebody is eating it', text: 'Look under the leaves with your phone light. Wipe them with a damp cloth and one drop of dish soap.', then: 'If it is a monstera, the holes are the whole point.'},
};

const HOURS = [
  {day: 'Mon', open: 'Closed'},
  {day: 'Tue', open: '10 to 6'},
  {day: 'Wed', open: '10 to 6'},
  {day: 'Thu', open: '10 to 7', isToday: true},
  {day: 'Fri', open: '10 to 7'},
  {day: 'Sat', open: '9 to 5'},
  {day: 'Sun', open: '10 to 3'},
];
const NEAR_ZIPS = ['97202', '97206', '97210', '97211', '97214', '97215', '97217', '97232'];
const FREE_OVER = 75;
const FEE = 8;

// ============= STYLES =============

/** The window keeps its own light in both palettes. */
const daylight = {
  '--fs-sky': 'light-dark(#BFE1F2, #16233F)',
  '--fs-sky-low': 'light-dark(#FFF3D6, #2B3A5E)',
  '--fs-far': 'light-dark(#A9C99A, #1D3440)',
  '--fs-near': 'light-dark(#7FAE74, #16282F)',
  '--fs-sun': 'light-dark(#FFFBEB, #F4EBC8)',
  '--fs-frame': 'light-dark(#FFFDF7, #4B5A50)',
  '--fs-frame-deep': 'light-dark(#DDD9C9, #36423A)',
  '--fs-sill': 'light-dark(#D9A874, #7A5636)',
  '--fs-sill-deep': 'light-dark(#B98350, #5B3E26)',
  '--fs-beam': 'light-dark(rgba(255, 249, 220, 0.55), rgba(190, 210, 255, 0.07))',
  '--fs-curtain': 'light-dark(#FFFFFF, #8E9C93)',
} as CSSProperties;

const base = {
  ...daylight,
  '--color-accent': 'light-dark(#2C5A3C, #A8D3A2)',
  '--color-text-accent': 'light-dark(#2C5A3C, #A8D3A2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0E2114)',
  '--color-accent-muted': 'light-dark(rgba(44, 90, 60, 0.12), rgba(168, 211, 162, 0.17))',
  '--color-neutral': 'light-dark(rgba(33, 46, 35, 0.075), rgba(236, 241, 226, 0.12))',
  '--color-background-body': 'light-dark(#F3F5EC, #121A14)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D2820)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D2820)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1D2820)',
  '--color-text-primary': 'light-dark(#1F2C22, #EFF3E6)',
  '--color-text-secondary': 'light-dark(#566358, #A9B7A6)',
  '--color-border': 'light-dark(rgba(33, 46, 35, 0.17), rgba(236, 241, 226, 0.18))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--fs-wall': 'light-dark(#DCE5CF, #1E2C23)',
  '--fs-wall-deep': 'light-dark(#C7D4B8, #17231B)',
  '--fs-tint-a': 'light-dark(#DDE7D2, #22332A)',
  '--fs-tint-b': 'light-dark(#E9E7D3, #2A3024)',
  '--fs-tint-c': 'light-dark(#D3E3E0, #1D3236)',
} as CSSProperties;

const warm = {
  ...base,
  '--color-accent': 'light-dark(#A5431F, #F5AE86)',
  '--color-text-accent': 'light-dark(#A5431F, #F5AE86)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35130A)',
  '--color-accent-muted': 'light-dark(rgba(165, 67, 31, 0.12), rgba(245, 174, 134, 0.18))',
  '--color-neutral': 'light-dark(rgba(66, 36, 20, 0.08), rgba(252, 236, 220, 0.12))',
  '--color-background-body': 'light-dark(#FFF4E8, #1D1310)',
  '--color-background-surface': 'light-dark(#FFFFFF, #2B1D18)',
  '--color-background-card': 'light-dark(#FFFFFF, #2B1D18)',
  '--color-background-popover': 'light-dark(#FFFFFF, #2B1D18)',
  '--color-text-primary': 'light-dark(#3A2015, #FBEFE2)',
  '--color-text-secondary': 'light-dark(#78594A, #CBB2A2)',
  '--color-border': 'light-dark(rgba(66, 36, 20, 0.18), rgba(252, 236, 220, 0.19))',
  '--fs-wall': 'light-dark(#FBD3B0, #3A241C)',
  '--fs-wall-deep': 'light-dark(#F1BC92, #2E1C16)',
  '--fs-tint-a': 'light-dark(#FBDDC3, #3D281F)',
  '--fs-tint-b': 'light-dark(#FBE7BF, #3A2E1D)',
  '--fs-tint-c': 'light-dark(#F7CFC3, #43241F)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Source Serif 4", "Book Antiqua", "Bitstream Charter", Georgia, serif';

const breathe = stylex.keyframes({'0%': {transform: 'scaleY(1)'}, '50%': {transform: 'scaleY(1.05)'}, '100%': {transform: 'scaleY(1)'}});

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflowY: 'auto',
    overflowX: 'hidden',
    scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 17,
    lineHeight: '26px',
    transitionProperty: 'background-color, color',
    transitionDuration: {default: '500ms', [REDUCED]: '0ms'},
  },
  wrap: {maxWidth: 1280, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 104, [PHONE]: 68}, scrollMarginTop: 8},
  h2: {margin: 0, color: 'inherit', fontFamily: SERIF, fontSize: {default: 58, [PHONE]: 40}, lineHeight: 1.05, fontWeight: 400, letterSpacing: '-0.025em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 520, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  tall: {height: 48, paddingInline: 24, fontSize: 17},
  field: {height: 46},
  seg: {height: {default: 32, [PHONE]: 44}},
  segs: {height: {default: 46, [PHONE]: 48}, width: '100%'},
  roundButton: {width: 44, height: 44, borderRadius: 22},

  // ---- header ----
  bar: {display: 'flex', alignItems: 'center', gap: 4, height: {default: 76, [PHONE]: 64}},
  brand: {marginInlineEnd: 'auto', whiteSpace: 'nowrap', fontFamily: SERIF, fontSize: 29, lineHeight: 1, letterSpacing: '-0.03em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 10},
  link: {height: 44, fontSize: 16},
  bagButton: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},

  // ---- the window ----
  hero: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 8fr)', [STACK]: 'minmax(0, 1fr)'}, alignItems: 'stretch', minHeight: {default: 'min(780px, calc(100dvh - 76px))', [STACK]: 0}},
  heroTop: {gridTemplateColumns: 'minmax(0, 1fr)', minHeight: 0},
  heroText: {display: 'grid', alignContent: {default: 'center', [STACK]: 'start'}, justifyItems: 'start', gap: 24, paddingInlineStart: {default: 'max(40px, calc((100vw - 1200px) / 2))', [STACK]: 40, [PHONE]: 20}, paddingInlineEnd: {default: 48, [PHONE]: 20}, paddingBlockEnd: {default: 40, [STACK]: 32}, paddingBlockStart: {default: 0, [STACK]: 24, [PHONE]: 14}},
  heroTextTop: {order: 2, gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, alignItems: 'end', paddingBlockStart: {default: 36, [PHONE]: 26}, paddingBlockEnd: 0, paddingInlineEnd: {default: 'max(40px, calc((100vw - 1200px) / 2))', [PHONE]: 20}},
  h1: {margin: 0, color: 'inherit', fontFamily: SERIF, fontSize: {default: 'clamp(54px, 5.4vw, 80px)', [PHONE]: 50}, lineHeight: 0.99, fontWeight: 400, letterSpacing: '-0.035em', textWrap: 'balance'},
  h1Top: {fontSize: {default: 'clamp(50px, 4.700vw, 68px)', [PHONE]: 50}},
  lede: {margin: 0, fontSize: 19, lineHeight: '30px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  ledeBox: {display: 'grid', gap: 22, justifyItems: 'start'},
  sceneBox: {position: 'relative', minHeight: {default: 0, [PHONE]: 340}, height: {default: 'auto', [STACK]: 440, [PHONE]: 340}, overflow: 'hidden', borderEndStartRadius: {default: 28, [STACK]: 0}},
  sceneBoxTop: {height: {default: 'min(52vh, 560px)', [PHONE]: 340}, borderEndStartRadius: 0},
  scene: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  onSill: {cursor: 'pointer', outlineStyle: 'none', transformBox: 'fill-box', transformOrigin: 'bottom', transitionProperty: 'transform', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}, transform: {default: 'none', ':hover': 'translateY(-6px)', ':focus-visible': 'translateY(-6px)'}},
  cat: {transformBox: 'fill-box', transformOrigin: 'bottom', animationName: {default: breathe, [REDUCED]: 'none'}, animationDuration: '3.600s', animationIterationCount: 'infinite'},

  // ---- hours strip ----
  hoursStrip: {display: 'grid', gridTemplateColumns: {default: 'repeat(7, minmax(0, 1fr))', [PHONE]: 'repeat(4, minmax(0, 1fr))'}, rowGap: 14, marginBlockStart: {default: 40, [PHONE]: 32}, paddingBlock: 18, borderBlockStartWidth: 1, borderBlockEndWidth: 1, borderBlockStartStyle: 'solid', borderBlockEndStyle: 'solid', borderBlockStartColor: 'var(--color-border)', borderBlockEndColor: 'var(--color-border)'},
  today: {color: 'var(--color-text-accent)', fontWeight: 700},

  // ---- the shop ----
  shopHead: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 24, alignItems: 'end'},
  filters: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 22, rowGap: 14},
  lightPick: {width: {default: 400, [PHONE]: '100%'}},
  pet: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 44},
  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 24, [PHONE]: 12}, rowGap: {default: 48, [PHONE]: 32}, marginBlockStart: {default: 40, [PHONE]: 26}},
  panel: {display: 'block', width: '100%', height: 'auto', borderRadius: {default: 18, [PHONE]: 12}},
  itemHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBlockStart: 14, fontFamily: SERIF, fontSize: {default: 25, [PHONE]: 20}, lineHeight: {default: '30px', [PHONE]: '24px'}, letterSpacing: '-0.015em'},
  itemText: {marginBlockStart: 4, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  itemFacts: {display: 'flex', flexWrap: 'wrap', columnGap: 12, marginBlockStart: 6, marginBlockEnd: 12, fontSize: 16, lineHeight: '24px'},
  fact: {display: 'inline-flex', alignItems: 'center', gap: 5},
  itemButton: {height: 44, fontSize: 16, minWidth: 118},
  step: {display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', width: 134, height: 44, borderRadius: 22, backgroundColor: 'var(--color-accent-muted)'},
  stepNum: {fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  none: {marginBlockStart: 40, fontSize: 20, lineHeight: '30px'},

  // ---- care ----
  care: {marginBlockStart: {default: 104, [PHONE]: 68}, paddingBlock: {default: 80, [PHONE]: 52}, backgroundColor: 'var(--fs-wall)', transitionProperty: 'background-color', transitionDuration: {default: '500ms', [REDUCED]: '0ms'}},
  careIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 4fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 28, alignItems: 'center'},
  signs: {display: {default: 'grid', [PHONE]: 'flex'}, flexWrap: 'wrap', gap: {default: 0, [PHONE]: 8}, marginBlockStart: 24},
  sign: {
    minHeight: {default: 56, [PHONE]: 44},
    paddingBlock: 0,
    paddingInline: {default: 0, [PHONE]: 16},
    borderWidth: 0,
    borderBlockEndWidth: {default: 1, [PHONE]: 0},
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: {default: 0, [PHONE]: 22},
    backgroundColor: {default: 'transparent', [PHONE]: 'var(--color-neutral)'},
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)', [PHONE]: 'var(--color-text-primary)'},
    fontFamily: {default: SERIF, [PHONE]: 'inherit'},
    fontSize: {default: 26, [PHONE]: 16},
    letterSpacing: {default: '-0.015em', [PHONE]: 'normal'},
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
  },
  signOn: {color: {default: 'var(--color-text-accent)', ':hover': 'var(--color-text-accent)', [PHONE]: 'var(--color-on-accent)'}, backgroundColor: {default: 'transparent', [PHONE]: 'var(--color-accent)'}, fontStyle: {default: 'italic', [PHONE]: 'normal'}},
  leaf: {display: 'block', width: '100%', maxWidth: {default: 'none', [STACK]: 260}, height: 'auto', marginInline: 'auto'},
  answer: {fontFamily: SERIF, fontSize: {default: 34, [PHONE]: 29}, lineHeight: 1.12, letterSpacing: '-0.02em', textWrap: 'balance'},
  answerText: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},

  // ---- visit ----
  visit: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, alignItems: 'center'},
  shopArt: {display: 'block', width: '100%', height: 'auto', borderRadius: 18},
  hourList: {margin: 0, marginBlockStart: 22},
  hour: {display: 'flex', gap: 20, justifyContent: 'space-between', paddingBlock: 8, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  dd: {margin: 0, textAlign: 'end'},
  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14, paddingBlockStart: {default: 88, [PHONE]: 60}, paddingBlockEnd: 116, color: 'var(--color-text-secondary)'},

  // ---- vibe bar ----
  vibe: {position: 'fixed', insetBlockEnd: 16, insetInlineStart: '50%', zIndex: 6, display: 'flex', alignItems: 'center', gap: 4, maxWidth: 'calc(100vw - 20px)', paddingBlock: 6, paddingInlineStart: {default: 20, [PHONE]: 6}, paddingInlineEnd: 6, borderRadius: 30, backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)', boxShadow: '0 14px 36px -10px rgba(10, 20, 12, 0.5)', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  vibeName: {display: {default: 'inline', [PHONE]: 'none'}, marginInlineEnd: 12, fontFamily: SERIF, fontStyle: 'italic', fontSize: 19},
  vibePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: 44,
    paddingInline: {default: 16, [PHONE]: 11},
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 16, [PHONE]: 15},
    fontWeight: 550,
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-background-body)',
    outlineOffset: -3,
  },
  vibeOn: {backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)'},

  // ---- the bag ----
  bag: {display: 'flex', flexDirection: 'column', gap: 20, paddingBlock: 24, paddingInline: 26, fontSize: 17, lineHeight: '25px'},
  bagHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  bagTitle: {margin: 0, color: 'inherit', fontFamily: SERIF, fontSize: 34, lineHeight: '40px', fontWeight: 400, letterSpacing: '-0.03em'},
  bagLine: {display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr) auto', gap: 14, alignItems: 'center', paddingBlock: 10, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  thumb: {display: 'block', width: 64, height: 'auto', borderRadius: 10},
  sums: {display: 'grid', gap: 6, fontVariantNumeric: 'tabular-nums'},
  sum: {display: 'flex', justifyContent: 'space-between'},
  total: {fontSize: 21, fontWeight: 700},
  start: {justifySelf: 'start', alignSelf: 'flex-start'},
});

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ============= PLANTS =============

/** A pot whose rim sits at y -62. */
const pot = (paint: string, deep: string, w = 40) => (
  <g>
    <path d={\`M\${-w} -56h\${w * 2}l-7 56h-\${w * 2 - 14}Z\`} fill={paint} />
    <path d={\`M\${w * 0.35} -56H\${w}l-7 56h-\${w * 0.55}Z\`} fill={deep} opacity="0.55" />
    <path d={\`M\${-w - 4} -66h\${w * 2 + 8}v13h-\${w * 2 + 8}Z\`} fill={paint} />
    <path d={\`M\${-w} -53h\${w * 2}v5h-\${w * 2}Z\`} fill="#000000" opacity="0.14" />
  </g>
);

const MONSTERA = 'M0 0C-30-8-56-34-54-66c6 4 14 5 20 3-10-4-18-12-20-20 6-10 16-20 28-26 2 10 8 18 16 22-8-10-10-18-8-27 6-2 12-3 18-3 6 0 12 1 18 3 2 9 0 17-8 27 8-4 14-12 16-22 12 6 22 16 28 26-2 8-10 16-20 20 6 2 14 1 20-3C56-34 30-8 0 0Z';

interface LeafAt {
  x: number;
  y: number;
  turn: number;
  k: number;
  paint: string;
}
const MONSTERA_LEAVES: LeafAt[] = [
  {x: -58, y: -120, turn: -58, k: 0.8, paint: '#2E6B40'},
  {x: 60, y: -128, turn: 56, k: 0.82, paint: '#2A6139'},
  {x: -36, y: -176, turn: -26, k: 0.92, paint: '#3B8350'},
  {x: 40, y: -186, turn: 24, k: 0.9, paint: '#37784A'},
  {x: 0, y: -146, turn: -4, k: 0.78, paint: '#55A066'},
];
const CALATHEA_LEAVES: LeafAt[] = [
  {x: -8, y: -60, turn: -58, k: 0.95, paint: '#2F6E4F'},
  {x: 8, y: -60, turn: 58, k: 0.95, paint: '#2F6E4F'},
  {x: -6, y: -60, turn: -30, k: 1.18, paint: '#357B58'},
  {x: 6, y: -60, turn: 30, k: 1.18, paint: '#357B58'},
  {x: 0, y: -60, turn: 0, k: 1.32, paint: '#3E8C64'},
];
const TULIPS = [
  {x: -46, y: -186, paint: '#F2688A'},
  {x: -20, y: -210, paint: '#FFB23E'},
  {x: 10, y: -196, paint: '#F2688A'},
  {x: 38, y: -212, paint: '#FF8A5C'},
  {x: 58, y: -178, paint: '#FFB23E'},
  {x: -2, y: -166, paint: '#FF8A5C'},
];
const ROUNDS = [
  {x: -48, y: -168, k: 0.9, paint: '#F7B6C2', deep: '#E88BA0'},
  {x: -16, y: -196, k: 1, paint: '#FF9A6B', deep: '#E8713F'},
  {x: 24, y: -200, k: 0.95, paint: '#FFF1D8', deep: '#EBCF9E'},
  {x: 54, y: -166, k: 0.95, paint: '#F0567A', deep: '#C93359'},
  {x: 6, y: -158, k: 1.12, paint: '#FFD166', deep: '#E8AC2E'},
  {x: -34, y: -136, k: 0.8, paint: '#FFF1D8', deep: '#EBCF9E'},
];

/** Each one stands on y 0 and is at most 250 tall. */
const PLANTS: Record<PlantId, () => ReactNode> = {
  monstera: () => (
    <>
      <g stroke="#3F7A48" strokeWidth="5" fill="none" strokeLinecap="round">
        <path d="M-6-60C-14-90-40-100-58-120M6-60C16-94 40-104 60-128M-4-60C-10-110-26-140-36-176M4-60C10-110 30-150 40-186M0-60v-86" />
      </g>
      {MONSTERA_LEAVES.map(leaf => (
        <g key={leaf.x} transform={\`translate(\${leaf.x} \${leaf.y}) rotate(\${leaf.turn}) scale(\${leaf.k})\`}>
          <path d={MONSTERA} fill={leaf.paint} />
          <path d="M0-4v-94M0-30l-28-20M0-30l28-20M0-54l-24-20M0-54l24-20" stroke="#A9D39A" strokeWidth="3" fill="none" opacity="0.65" />
        </g>
      ))}
      {pot('#C9683F', '#8F4021', 44)}
    </>
  ),
  fern: () => (
    <>
      <g fill="none" strokeLinecap="butt">
        <path d="M-6-60C-50-130-96-110-112-52M6-60C50-130 96-110 112-52M-4-60C-40-160-92-160-108-110M4-60C40-160 92-160 108-110" stroke="#3C7A3F" strokeWidth="24" strokeDasharray="5 3.500" />
        <path d="M-3-60C-30-170-66-196-90-168M3-60C30-170 66-196 90-168M0-60C-10-160-30-206-44-214M0-60C10-160 30-206 44-214" stroke="#58A052" strokeWidth="24" strokeDasharray="5 3.500" />
        <path d="M0-60C-2-150 2-190 0-226" stroke="#79BE68" strokeWidth="24" strokeDasharray="5 3.500" />
        <path d="M-6-60C-50-130-96-110-112-52M6-60C50-130 96-110 112-52M-3-60C-30-170-66-196-90-168M3-60C30-170 66-196 90-168M0-60v-168" stroke="#2C5F33" strokeWidth="2.500" />
      </g>
      {pot('#EFE6D4', '#BFB196', 38)}
    </>
  ),
  snake: () => (
    <>
      {[
        [-30, -8, 150],
        [30, 9, 166],
        [-14, -4, 196],
        [16, 4, 214],
        [0, 0, 176],
      ].map(([x, turn, tall]) => (
        <g key={x} transform={\`translate(\${x} -54) rotate(\${turn})\`}>
          <path d={\`M-13 0C-18 -\${tall * 0.5} -12 -\${tall * 0.8} 0 -\${tall}C12 -\${tall * 0.8} 18 -\${tall * 0.5} 13 0Z\`} fill="#E3D26A" />
          <path d={\`M-8 0C-12 -\${tall * 0.5} -8 -\${tall * 0.78} 0 -\${tall - 12}C8 -\${tall * 0.78} 12 -\${tall * 0.5} 8 0Z\`} fill="#2E6644" />
          <path d={\`M-9 -\${tall * 0.2}q9 -8 18 0M-10 -\${tall * 0.36}q10 -8 20 0M-9 -\${tall * 0.52}q9 -8 18 0M-7 -\${tall * 0.68}q7 -7 14 0\`} stroke="#8DBB82" strokeWidth="4" fill="none" />
        </g>
      ))}
      {pot('#2F4F6B', '#1B3247', 40)}
    </>
  ),
  calathea: () => (
    <>
      {CALATHEA_LEAVES.map(leaf => (
        <g key={leaf.turn} transform={\`translate(\${leaf.x} \${leaf.y}) rotate(\${leaf.turn}) scale(\${leaf.k})\`}>
          <path d="M0 0v-40" stroke="#7A3B52" strokeWidth="5" />
          <path d="M0-30C-34-52-34-104 0-136C34-104 34-52 0-30Z" fill={leaf.paint} />
          <path d="M0-52l-15-14M0-52l15-14M0-72l-19-15M0-72l19-15M0-92l-16-14M0-92l16-14" stroke="#F3B8C4" strokeWidth="4" strokeLinecap="round" />
          <path d="M0-32v-98" stroke="#CBE8C0" strokeWidth="3" />
        </g>
      ))}
      {pot('#F2B84B', '#BD7F1E', 38)}
    </>
  ),
  pearls: () => (
    <>
      <g fill="none" strokeLinecap="round" strokeWidth="13" strokeDasharray="0 14">
        <path d="M-30-150C-60-140-62-90-58-10M30-150C58-140 62-100 60-24" stroke="#5E9A4F" />
        <path d="M-20-152C-44-140-42-80-40 6M20-152C42-140 44-70 40-6M-6-152C-20-130-18-70-20-4M8-152C20-130 20-60 18 4" stroke="#8CC673" />
        <path d="M-34-158q34-22 68 0M-24-168q24-14 48 0" stroke="#A6D98A" />
      </g>
      <g transform="translate(0 -92)">
        <path d="M-36-60h72l-8 48q-28 12-56 0Z" fill="#E9E2D2" />
        <path d="M10-60h26l-8 48q-12 6-20 6Z" fill="#B9AE97" opacity="0.6" />
      </g>
      <g fill="none" strokeLinecap="round" strokeWidth="13" strokeDasharray="0 14" stroke="#74B25E">
        <path d="M-30-150C-46-130-48-70-50-2M28-150C46-130 50-70 50 2M0-150v148" />
      </g>
    </>
  ),
  cactus: () => (
    <>
      <path d="M-28-54v-104c0-40 56-40 56 0v104Z" fill="#4F8F5A" />
      <path d="M28-96c26 0 30-8 30-34 0-16 20-16 20 0 0 38-16 52-50 52ZM-28-80c-24 0-28-10-28-30 0-14-18-14-18 0 0 34 14 46 46 46Z" fill="#437F4E" />
      <path d="M-14-56v-116M0-56v-128M14-56v-116" stroke="#9CCB8E" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
      <path d="M-14-60v-110M14-60v-110" stroke="#2F6239" strokeWidth="3" opacity="0.5" />
      <g transform="translate(4 -190)">
        <path d="M0 2C-26-4-24-26-10-24-8-38 8-38 10-24 24-26 26-4 0 2Z" fill="#F0567A" />
        <circle cy="-12" r="6" fill="#FFD166" />
      </g>
      {pot('#D98A54', '#A05A2C', 36)}
    </>
  ),
  olive: () => (
    <>
      <path d="M-4-56C-10-100 8-120 0-160M0-130C14-140 22-150 26-164M-2-118C-14-128-20-140-24-152" stroke="#8A6A4C" strokeWidth="8" strokeLinecap="round" fill="none" />
      {Array.from({length: 46}, (_, i) => {
        const turn = i * 137.5;
        const reach = 9 + Math.sqrt(i) * 9.2;
        const x = Math.cos((turn * Math.PI) / 180) * reach * 1.1;
        const y = -190 + Math.sin((turn * Math.PI) / 180) * reach * 0.8;
        return <path key={i} transform={\`translate(\${x.toFixed(1)} \${y.toFixed(1)}) rotate(\${Math.round(turn % 360)})\`} d="M-15 0Q0-10 15 0 0 10-15 0Z" fill={['#7E9B78', '#A9BFA0', '#5F7F62'][i % 3]} />;
      })}
      {pot('#B9B4A6', '#837E71', 38)}
    </>
  ),
  tulips: () => (
    <>
      <path d="M-14-60L-46-180M-6-60L-20-200M2-60L10-190M10-60L38-204M18-60L58-172M0-60L-2-160" stroke="#5E9A4F" strokeWidth="6" strokeLinecap="round" />
      <path d="M-20-70C-70-110-80-150-76-176-50-160-30-120-10-70ZM20-70C72-104 86-140 84-164 56-152 32-118 10-70Z" fill="#7DB56C" />
      {TULIPS.map(flower => (
        <g key={\`\${flower.x}\`} transform={\`translate(\${flower.x} \${flower.y})\`}>
          <path d="M-18 6c-6-20-2-34 2-40 6 4 8 8 10 12 2-8 4-12 6-15 2 3 4 7 6 15 2-4 4-8 10-12 4 6 8 20 2 40-6 14-30 14-36 0Z" fill={flower.paint} />
          <path d="M-6-22c-6 12-6 24 0 36M6-22c6 12 6 24 0 36" stroke="#000000" strokeWidth="2" opacity="0.13" fill="none" />
        </g>
      ))}
      <path d="M-34-118h68v26c14 10 18 24 18 44 0 32-14 48-52 48s-52-16-52-48c0-20 4-34 18-44Z" fill="#BFE0E8" opacity="0.88" />
      <path d="M-48-56c0-8 1-14 4-20 28 8 60 8 88 0 3 6 4 12 4 20 0 32-14 50-48 50s-48-18-48-50Z" fill="#8CC5D4" opacity="0.75" />
      <path d="M-34-84c-8 10-10 24-8 44" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.75" fill="none" />
    </>
  ),
  ranunculus: () => (
    <>
      <path d="M-30-120c-50-20-60-50-54-74 20 4 40 24 56 60ZM40-120c44-16 58-40 56-62-22 2-42 20-58 48Z" fill="#6FA567" />
      {ROUNDS.map(flower => (
        <g key={\`\${flower.x}\${flower.y}\`} transform={\`translate(\${flower.x} \${flower.y}) scale(\${flower.k})\`}>
          <circle r="28" fill={flower.paint} />
          <path d="M-20-8a21 21 0 0 1 36-8M20 8a21 21 0 0 1-36 8M-12 2a12 12 0 0 1 18-12M12-2a12 12 0 0 1-18 12" stroke={flower.deep} strokeWidth="4" strokeLinecap="round" fill="none" />
          <circle r="5" fill={flower.deep} />
        </g>
      ))}
      <path d="M-66-134L0-116l66-18L26 0h-52Z" fill="#F1EADB" />
      <path d="M66-134L0-116 20 0h6Z" fill="#CFC4AC" opacity="0.7" />
      <path d="M-44-108l22 6M-40-94l24 6M-36-80l22 6M-32-66l18 5M34-104l-16 5M32-90l-15 5M28-76l-12 4" stroke="#8B8371" strokeWidth="2.500" opacity="0.7" />
      <path d="M-34-34q34 14 68 0" stroke="var(--color-accent)" strokeWidth="7" fill="none" />
      <path d="M2-28l-16 22M2-28l18 20" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
};

function PlantPicture({product}: {product: Product}) {
  const k = product.id === 'olive' ? 1.08 : 1;
  return (
    <svg viewBox="-150 -262 300 330" aria-hidden style={{backgroundColor: product.tint}} {...stylex.props(s.panel)}>
      <path d="M-150-262h120L-150-60ZM10-262h90L-150 68v-90ZM140-262h10v90L-60 68h-90Z" fill="var(--fs-beam)" opacity="0.55" />
      <path d="M-150 14h300v54h-300Z" fill="#000000" opacity="0.045" />
      <ellipse cx="16" cy="24" rx="70" ry="9" fill="#000000" opacity="0.17" />
      <g transform={\`translate(0 24) scale(\${k})\`}>{PLANTS[product.id]()}</g>
    </svg>
  );
}

// ============= THE WINDOW =============

const ON_SILL: {id: PlantId; x: number; k: number}[] = [
  {id: 'pearls', x: 84, k: 0.95},
  {id: 'snake', x: 1066, k: 1.12},
  {id: 'fern', x: 276, k: 1.05},
  {id: 'tulips', x: 440, k: 0.92},
  {id: 'monstera', x: 612, k: 1.55},
  {id: 'cactus', x: 812, k: 0.92},
];

function Sill({view, onAdd}: {view: string; onAdd: (id: PlantId) => void}) {
  return (
    <svg viewBox={view} preserveAspectRatio="xMidYMax slice" role="group" aria-label="The shop window, full of plants" {...stylex.props(s.scene)}>
      <defs>
        <linearGradient id="fs-air" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--fs-sky)" />
          <stop offset="1" stopColor="var(--fs-sky-low)" />
        </linearGradient>
        <linearGradient id="fs-fold" x1="0" x2="1">
          <stop offset="0" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <rect x="-700" y="-400" width="2600" height="1300" fill="var(--fs-wall)" />
      <rect x="-700" y="560" width="2600" height="340" fill="var(--fs-wall-deep)" />

      {/* outside */}
      <rect x="64" y="-120" width="1000" height="656" fill="url(#fs-air)" />
      <circle cx="830" cy="90" r="62" fill="var(--fs-sun)" />
      <path d="M64 420c140-90 260-60 380-20s300-110 620-30v166H64Z" fill="var(--fs-far)" />
      <path d="M64 480c200-60 330 10 520-10s300-50 480 0v66H64Z" fill="var(--fs-near)" />
      <path d="M700 404h60v66h-60ZM694 404l36-34 36 34Z" fill="var(--fs-frame-deep)" />
      <path d="M722 432h16v38h-16Z" fill="var(--fs-near)" />

      {/* the frame */}
      <path fillRule="evenodd" d="M40-160h1048v700H40ZM72-160v668h308v-668ZM404-160v668h312v-668ZM740-160v668h316v-668Z" fill="var(--fs-frame)" />
      <path d="M72 176h308M404 176h312M740 176h316" stroke="var(--fs-frame)" strokeWidth="16" />
      <path d="M72 186h308M404 186h312M740 186h316" stroke="#000000" strokeWidth="4" opacity="0.08" />

      {/* curtains */}
      {[
        [-10, 1],
        [1140, -1],
      ].map(([x, flip]) => (
        <g key={x} transform={\`translate(\${x} 0) scale(\${flip} 1)\`}>
          <path d="M-30-160h170c-6 180-14 330-80 470 10 90 8 160 4 230H-30Z" fill="var(--fs-curtain)" opacity="0.93" />
          <path d="M10-160q14 360-10 700h26q26-360 8-700ZM76-160q0 260-46 440l18 20q50-200 50-460Z" fill="url(#fs-fold)" />
        </g>
      ))}

      {/* the sill */}
      <rect x="-20" y="536" width="1170" height="34" rx="4" fill="var(--fs-sill)" />
      <rect x="0" y="570" width="1130" height="20" fill="var(--fs-sill-deep)" />
      <path d="M90 546h180M420 556h240M800 548h130" stroke="var(--fs-sill-deep)" strokeWidth="3" strokeLinecap="round" opacity="0.5" />

      <path d="M190-160H360L-120 640h-190ZM520-160h180L250 640H60ZM860-160h160L590 640H420Z" fill="var(--fs-beam)" />

      {ON_SILL.map(spot => {
        const product = PRODUCTS.find(item => item.id === spot.id) ?? PRODUCTS[0];
        return (
          <g key={spot.id} transform={\`translate(\${spot.x} 546)\`}>
            <ellipse cx="26" cy="2" rx={62 * spot.k} ry="9" fill="#000000" opacity="0.2" />
            <g transform={\`scale(\${spot.k})\`}>
              <g role="button" tabIndex={0} aria-label={\`Add \${product.name} to the bag, $\${product.price}\`} onClick={() => onAdd(spot.id)} onKeyDown={event => event.key === 'Enter' && onAdd(spot.id)} {...stylex.props(s.onSill)}>
                <rect x="-70" y="-210" width="140" height="210" fill="transparent" />
                {PLANTS[spot.id]()}
              </g>
            </g>
          </g>
        );
      })}

      {/* the watering can */}
      <g transform="translate(722 546) scale(0.9)">
        <path d="M-26 0v-48h52V0Z" fill="#6D8FA0" />
        <path d="M24-20l34-34 8 6-34 42ZM54-62l18 14-4 5-18-14Z" fill="#577887" />
        <path d="M-26-40c-30-4-30 34 0 32M-14-48c0-22 30-22 28 0" stroke="#577887" strokeWidth="6" fill="none" />
        <path d="M-18-40v32" stroke="#FFFFFF" strokeWidth="5" opacity="0.4" strokeLinecap="round" />
      </g>
      {/* the cat */}
      <g transform="translate(890 546)">
        <g {...stylex.props(s.cat)}>
          <path d="M-54 2c-14-40 20-62 54-58 38 4 50 34 40 58Z" fill="#E9A15A" />
          <path d="M-20-54c-2 10 0 18 4 24M0-56c0 10 2 18 6 24M18-50c0 8 2 14 6 20" stroke="#C4742E" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M42 2c14-16-2-34-22-26" stroke="#C4742E" strokeWidth="12" strokeLinecap="round" fill="none" />
        </g>
        <path d="M-78 2c-12-20 2-42 22-42s32 18 24 42Z" fill="#F0B070" />
        <path d="M-76-26l-4-22 20 10ZM-40-34l12-16 4 24Z" fill="#E9A15A" />
        <path d="M-68-14q5 5 10 0M-50-14q5 5 10 0" stroke="#5B2E10" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M-57-7h6l-3 4Z" fill="#D9694A" />
      </g>

      {/* a little of the light lands on the leaves too */}
      <path d="M190-160H360L-120 640h-190ZM520-160h180L250 640H60ZM860-160h160L590 640H420Z" fill="var(--fs-beam)" opacity="0.3" style={{pointerEvents: 'none'}} />
    </svg>
  );
}

// ============= CARE =============

function SickLeaf({trouble}: {trouble: Trouble}) {
  const isDroopy = trouble === 'droopy';
  return (
    <svg viewBox="0 0 300 320" aria-hidden {...stylex.props(s.leaf)}>
      <defs>
        <clipPath id="fs-leaf">
          <path d="M150 270C40 226 34 110 150 24c116 86 110 202 0 246Z" />
        </clipPath>
        <radialGradient id="fs-yellow" cx="0.3" cy="0.6" r="0.6">
          <stop offset="0" stopColor="#F5D34E" />
          <stop offset="0.6" stopColor="#E3D05A" stopOpacity="0.8" />
          <stop offset="1" stopColor="#E3D05A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g style={{transform: isDroopy ? 'rotate(58deg) translate(14px, -30px)' : 'none', transformOrigin: '150px 300px', transition: 'transform 500ms cubic-bezier(0.3, 1.2, 0.4, 1)'}}>
        <path d="M150 316v-60" stroke="#4B8A55" strokeWidth="10" strokeLinecap="round" />
        <path d="M150 270C40 226 34 110 150 24c116 86 110 202 0 246Z" fill="#3E8751" />
        <g clipPath="url(#fs-leaf)">
          <path d="M150 24c116 86 110 202 0 246Z" fill="#2E6E41" />
          {trouble === 'yellow' && <rect width="300" height="320" fill="url(#fs-yellow)" />}
          {trouble === 'brown' && (
            <g>
              <path d="M90 0h120v66q-30 20-60 4t-60 6Z" fill="#9A6A34" />
              <path d="M210 60l60 0v130l-34-10q8-60-26-120ZM30 100l40 20q-18 40-8 70l-30 10Z" fill="#9A6A34" />
            </g>
          )}
          <path d="M150 34v230M150 90l-50-34M150 90l50-34M150 134l-66-40M150 134l66-40M150 178l-66-34M150 178l66-34M150 220l-46-24M150 220l46-24" stroke="#A8D49A" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
          {trouble === 'holes' && (
            <g fill="var(--fs-wall)">
              <ellipse cx="106" cy="136" rx="13" ry="10" />
              <ellipse cx="190" cy="112" rx="10" ry="13" />
              <ellipse cx="120" cy="196" rx="9" ry="8" />
              <ellipse cx="200" cy="176" rx="15" ry="11" />
              <ellipse cx="166" cy="70" rx="7" ry="8" />
            </g>
          )}
        </g>
        {trouble === 'holes' && (
          <g transform="translate(214 226) rotate(-24)">
            <path d="M-34 0c0-12 12-12 16 0 4-12 14-12 18 0 4-12 14-12 18 0 2-10 14-8 14 2 0 8-10 8-20 8h-30c-10 0-16-2-16-10Z" fill="#C9E07A" stroke="#7FA035" strokeWidth="3" />
            <circle cx="24" cy="-2" r="2.500" fill="#1F2C22" />
          </g>
        )}
      </g>
    </svg>
  );
}

function ShopFront() {
  return (
    <svg viewBox="0 0 720 460" role="img" aria-label="The shop from the street, with buckets of flowers outside" {...stylex.props(s.shopArt)}>
      <rect width="720" height="460" fill="var(--fs-wall)" />
      <path d="M0 412h720v48H0Z" fill="var(--fs-wall-deep)" />
      <path d="M70 60h580v352H70Z" fill="var(--color-accent)" />
      <path d="M58 48h604v20H58Z" fill="var(--fs-frame)" />
      <text x="360" y="126" textAnchor="middle" fontFamily={SERIF} fontSize="52" letterSpacing="-1.500" fill="var(--color-on-accent)">
        fern & sill
      </text>
      <path d="M100 156h330v200H100Z" fill="var(--fs-sky-low)" />
      <path d="M100 156h330v40H100Z" fill="#000000" opacity="0.07" />
      <g transform="translate(172 352) scale(0.48)">{PLANTS.monstera()}</g>
      <g transform="translate(268 352) scale(0.5)">{PLANTS.fern()}</g>
      <g transform="translate(372 352) scale(0.58)">{PLANTS.snake()}</g>
      <path fillRule="evenodd" d="M92 148h346v216H92ZM102 158v196h158V158ZM270 158v196h158V158Z" fill="var(--fs-frame)" />
      <path d="M470 156h136v256H470Z" fill="var(--fs-frame)" />
      <path d="M486 172h104v160H486Z" fill="var(--fs-sky)" />
      <path d="M486 332l70-160h34l-70 160Z" fill="#FFFFFF" opacity="0.3" />
      <circle cx="590" cy="296" r="6" fill="var(--fs-sill-deep)" />
      <g transform="translate(538 236) rotate(-4)">
        <rect x="-32" y="-18" width="64" height="34" rx="4" fill="#FFFDF7" />
        <text textAnchor="middle" y="6" fontSize="17" fontWeight="650" fill="#1F2C22">
          Open
        </text>
      </g>
      <path d="M96 382h344v14H96Z" fill="var(--fs-sill)" />
      <g transform="translate(150 430) scale(0.62)">{PLANTS.ranunculus()}</g>
      <g transform="translate(250 432) scale(0.6)">{PLANTS.tulips()}</g>
      <g transform="translate(344 430) scale(0.62)">{PLANTS.ranunculus()}</g>
      <g transform="translate(664 424) scale(0.62)">{PLANTS.olive()}</g>
    </svg>
  );
}

// ============= PAGE =============

const LINKS = [
  {id: 'fs-shop', label: 'Shop'},
  {id: 'fs-care', label: 'Plant doctor'},
  {id: 'fs-visit', label: 'Visit us'},
];

type Bag = Partial<Record<PlantId, number>>;

function Stepper({product, count, onChange}: {product: Product; count: number; onChange: (next: number) => void}) {
  return (
    <div role="group" aria-label={product.name} {...stylex.props(s.step)}>
      <IconButton label="One fewer" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" color="inherit" />} onClick={() => onChange(count - 1)} xstyle={s.roundButton} />
      <span aria-live="polite" {...stylex.props(s.stepNum)}>
        {count}
      </span>
      <IconButton label="One more" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onChange(count + 1)} xstyle={s.roundButton} />
    </div>
  );
}

function BagPanel({bag, onPut, onClose, onEmpty}: {bag: Bag; onPut: (id: PlantId, next: number) => void; onClose: () => void; onEmpty: () => void}) {
  const [way, setWay] = useState('delivery');
  const [zip, setZip] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const lines = PRODUCTS.filter(product => (bag[product.id] ?? 0) > 0);
  const goods = lines.reduce((sum, product) => sum + product.price * (bag[product.id] ?? 0), 0);
  const isDelivery = way === 'delivery';
  const isNear = NEAR_ZIPS.includes(zip);
  const isFar = zip.length === 5 && !isNear;
  const fee = isDelivery && goods < FREE_OVER ? FEE : 0;
  const place = () => {
    if (isDelivery && !isNear) {
      setError(isFar ? 'That is too far for the bike. Pickup still works.' : 'Try 97214, that is us');
      return;
    }
    setDone(isDelivery ? \`Jo will be at your door between 4 and 7 this evening, on the bike with the basket.\` : \`It will be on the bench by the till from 3 today, with \${name.trim() === '' ? 'your name' : \`“\${name.trim()}”\`} on it.\`);
    onEmpty();
  };
  if (done !== '') {
    return (
      <div role="status" {...stylex.props(s.bag)}>
        <div {...stylex.props(s.bagHead)}>
          <h2 {...stylex.props(s.bagTitle)}>It is yours</h2>
          <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={onClose} xstyle={s.roundButton} />
        </div>
        <span>{done}</span>
        <span {...stylex.props(s.quiet)}>We put a care card in with every plant. If it dies in the first month, bring it back and we will work out why.</span>
        <Button variant="primary" label="Keep looking" onClick={onClose} xstyle={[s.tall, s.start]} />
      </div>
    );
  }
  return (
    <div {...stylex.props(s.bag)}>
      <div {...stylex.props(s.bagHead)}>
        <h2 {...stylex.props(s.bagTitle)}>Your bag</h2>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={onClose} xstyle={s.roundButton} />
      </div>
      {lines.length === 0 ? (
        <>
          <span>Empty, for now. The snake plant is hard to kill, if this is your first.</span>
          <Button variant="primary" label="Look at plants" onClick={onClose} xstyle={[s.tall, s.start]} />
        </>
      ) : (
        <>
          <div>
            {lines.map(product => (
              <div key={product.id} {...stylex.props(s.bagLine)}>
                <svg viewBox="-150 -262 300 330" aria-hidden style={{backgroundColor: product.tint}} {...stylex.props(s.thumb)}>
                  <g transform="translate(0 24)">{PLANTS[product.id]()}</g>
                </svg>
                <div>
                  <div {...stylex.props(s.strong)}>{product.name}</div>
                  <div {...stylex.props(s.quiet)}>\${product.price * (bag[product.id] ?? 0)}</div>
                </div>
                <Stepper product={product} count={bag[product.id] ?? 0} onChange={next => onPut(product.id, next)} />
              </div>
            ))}
          </div>
          <SegmentedControl
            label="How to get it"
            size="lg"
            layout="fill"
            value={way}
            onChange={value => {
              setWay(value);
              setError('');
            }}
            xstyle={s.segs}
          >
            <SegmentedControlItem xstyle={s.seg} value="delivery" label="Bring it to me" />
            <SegmentedControlItem xstyle={s.seg} value="pickup" label="I will pick it up" />
          </SegmentedControl>
          {isDelivery ? (
            <TextInput
              size="lg"
              label="ZIP code"
              value={zip}
              onChange={value => {
                setZip(value.replace(/\\D/g, '').slice(0, 5));
                setError('');
              }}
              description={isNear ? 'We can be there this evening.' : 'We deliver within about four miles.'}
              status={error ? {type: 'error', message: error} : undefined}
              width="100%"
              controlXstyle={s.field}
            />
          ) : (
            <TextInput size="lg" label="Name on the pot" value={name} onChange={setName} width="100%" controlXstyle={s.field} />
          )}
          <div {...stylex.props(s.sums)}>
            <div {...stylex.props(s.sum, s.quiet)}>
              <span>{isDelivery ? 'Bike delivery' : 'Pickup'}</span>
              <span>{fee === 0 ? 'Free' : \`$\${fee}\`}</span>
            </div>
            <div {...stylex.props(s.sum, s.total)}>
              <span>Total</span>
              <span>\${goods + fee}</span>
            </div>
          </div>
          <Button variant="primary" label={isDelivery ? 'Send it over' : 'Set it aside'} onClick={place} xstyle={s.tall} />
          {isDelivery && fee > 0 && <span {...stylex.props(s.quiet)}>Delivery is free from \${FREE_OVER}. You are \${FREE_OVER - goods} away.</span>}
        </>
      )}
    </div>
  );
}

export default function SmbPlantFlowerShop() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [isWarm, setWarm] = useState(false);
  const [isTop, setTop] = useState(false);
  const [hasHours, setHours] = useState(true);
  const [light, setLight] = useState('all');
  const [isPets, setPets] = useState(false);
  const [bag, setBag] = useState<Bag>({});
  const [isBagOpen, setBagOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  const [trouble, setTrouble] = useState<Trouble>('yellow');

  const paint = isWarm ? warm : base;
  const shown = PRODUCTS.filter(product => (light === 'all' || product.light === light) && (!isPets || product.isPetSafe));
  const count = PRODUCTS.reduce((sum, product) => sum + (bag[product.id] ?? 0), 0);
  const put = (id: PlantId, next: number) => setBag(now => ({...now, [id]: Math.max(0, Math.min(9, next))}));
  const add = (id: PlantId) => setBag(now => ({...now, [id]: Math.min(9, (now[id] ?? 0) + 1)}));
  const view = isPhone ? '330 60 600 540' : isTop ? '-120 -20 1360 620' : '40 -100 1100 720';
  const answer = TROUBLES[trouble];
  const vibes = [
    {id: 'warm', label: isPhone ? 'Warmer' : 'Warmer palette', icon: SunsetIcon, isOn: isWarm, flip: () => setWarm(now => !now)},
    {id: 'top', label: isPhone ? 'Photo first' : 'Photos on top', icon: ImageUpIcon, isOn: isTop, flip: () => setTop(now => !now)},
    {id: 'hours', label: isPhone ? 'Hours' : 'Show hours', icon: ClockIcon, isOn: hasHours, flip: () => setHours(now => !now)},
  ];
  const openBag = () => {
    setVisit(now => now + 1);
    setBagOpen(true);
  };

  return (
    <div style={paint} {...stylex.props(s.root)}>
      <header {...stylex.props(s.wrap, s.bar)}>
        <span {...stylex.props(s.brand)}>fern & sill</span>
        <nav aria-label="Main" {...stylex.props(s.links)}>
          {LINKS.map(link => (
            <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.link} />
          ))}
        </nav>
        <Button variant="primary" label={count === 0 ? 'Bag' : \`Bag, \${count}\`} icon={<Icon icon={ShoppingBagIcon} size="sm" color="inherit" />} onClick={openBag} xstyle={s.bagButton} />
        {isPhone && (
          <DropdownMenu
            hasChevron={false}
            button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.link}}
            items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
          />
        )}
      </header>

      <main>
        <section {...stylex.props(s.hero, isTop && s.heroTop)}>
          <div {...stylex.props(s.heroText, isTop && s.heroTextTop)}>
            <h1 {...stylex.props(s.h1, isTop && s.h1Top)}>Something green for the good window</h1>
            <div {...stylex.props(s.ledeBox)}>
              <p {...stylex.props(s.lede)}>Potted plants that want to live and flowers cut this morning. Tell us how much light you have and we will be honest about it.</p>
              <Button variant="primary" label="Find one that suits you" onClick={() => goTo('fs-shop')} xstyle={s.tall} />
            </div>
          </div>
          <div {...stylex.props(s.sceneBox, isTop && s.sceneBoxTop)}>
            <Sill view={view} onAdd={add} />
          </div>
        </section>

        {hasHours && (
          <section aria-label="Opening hours" {...stylex.props(s.wrap)}>
            <div {...stylex.props(s.hoursStrip)}>
              {HOURS.map(item => (
                <div key={item.day} {...stylex.props(item.isToday && s.today)}>
                  <div>{item.isToday ? 'Today' : item.day}</div>
                  <div>{item.open}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section id="fs-shop" {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.shopHead)}>
            <h2 {...stylex.props(s.h2)}>How bright is it at yours?</h2>
            <div {...stylex.props(s.filters)}>
              <SegmentedControl label="Light" size="lg" layout="fill" value={light} onChange={setLight} xstyle={[s.segs, s.lightPick]}>
                <SegmentedControlItem xstyle={s.seg} value="all" label="All" />
                <SegmentedControlItem xstyle={s.seg} value="low" label="Dim" />
                <SegmentedControlItem xstyle={s.seg} value="some" label="Some" />
                <SegmentedControlItem xstyle={s.seg} value="lots" label="Bright" />
              </SegmentedControl>
              <div {...stylex.props(s.pet)}>
                <Switch label="Something here chews plants" value={isPets} onChange={setPets} labelPosition="end" />
              </div>
            </div>
          </div>
          {shown.length === 0 && <p {...stylex.props(s.none)}>Nothing fits both of those today. Ask us, there is usually one in the back.</p>}
          <div {...stylex.props(s.grid)}>
            {shown.map(product => {
              const inBag = bag[product.id] ?? 0;
              return (
                <article key={product.id}>
                  <PlantPicture product={product} />
                  <div {...stylex.props(s.itemHead)}>
                    <span>{product.name}</span>
                    <span>\${product.price}</span>
                  </div>
                  <div {...stylex.props(s.itemText)}>{product.text}</div>
                  <div {...stylex.props(s.itemFacts)}>
                    <span>{product.size}</span>
                    {product.kind === 'plant' && (
                      <span {...stylex.props(s.fact)}>
                        <Icon icon={SunIcon} size="sm" color="inherit" />
                        {LIGHT_NAME[product.light]}
                      </span>
                    )}
                    {product.isPetSafe && (
                      <span {...stylex.props(s.fact)}>
                        <Icon icon={PawPrintIcon} size="sm" color="inherit" />
                        Pet safe
                      </span>
                    )}
                  </div>
                  {inBag > 0 ? <Stepper product={product} count={inBag} onChange={next => put(product.id, next)} /> : <Button variant="secondary" label="Add to bag" onClick={() => add(product.id)} xstyle={s.itemButton} />}
                </article>
              );
            })}
          </div>
        </section>

        <section id="fs-care" {...stylex.props(s.care)}>
          <div {...stylex.props(s.wrap, s.careIn)}>
            <div>
              <h2 {...stylex.props(s.h2)}>What is wrong with it?</h2>
              <div role="group" aria-label="Pick what you see" {...stylex.props(s.signs)}>
                {(Object.keys(TROUBLES) as Trouble[]).map(id => {
                  const isOn = id === trouble;
                  return (
                    <button key={id} type="button" aria-pressed={isOn} onClick={() => setTrouble(id)} {...stylex.props(s.sign, isOn && s.signOn)}>
                      {TROUBLES[id].label}
                    </button>
                  );
                })}
              </div>
            </div>
            <SickLeaf trouble={trouble} />
            <div aria-live="polite">
              <div {...stylex.props(s.answer)}>{answer.title}</div>
              <p {...stylex.props(s.answerText)}>{answer.text}</p>
              <p {...stylex.props(s.answerText, s.strong)}>{answer.then}</p>
            </div>
          </div>
        </section>

        <section id="fs-visit" {...stylex.props(s.wrap, s.section, s.visit)}>
          <ShopFront />
          <div>
            <h2 {...stylex.props(s.h2)}>Come and stand in it</h2>
            <p {...stylex.props(s.sub)}>2210 Clinton Street. The cat is called Trowel. She is not for sale, people have asked.</p>
            <dl {...stylex.props(s.hourList)}>
              <div {...stylex.props(s.hour, s.today)}>
                <dt>Today</dt>
                <dd {...stylex.props(s.dd)}>10 to 7</dd>
              </div>
              <div {...stylex.props(s.hour)}>
                <dt>Repotting bench</dt>
                <dd {...stylex.props(s.dd)}>Saturdays, free, bring the pot</dd>
              </div>
              <div {...stylex.props(s.hour)}>
                <dt>Fresh flowers in</dt>
                <dd {...stylex.props(s.dd)}>Tuesday and Thursday by 10</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.wrap, s.footer)}>
        <span>fern & sill, 2210 Clinton Street, Portland</span>
        <span>Wedding flowers: write to jo@fernandsill.example</span>
      </footer>

      <div role="group" aria-label="Customize vibe" {...stylex.props(s.vibe)}>
        <span {...stylex.props(s.vibeName)}>Customize vibe</span>
        {vibes.map(item => {
          const isOn = item.isOn;
          return (
            <button key={item.id} type="button" aria-pressed={isOn} onClick={item.flip} {...stylex.props(s.vibePill, isOn && s.vibeOn)}>
              <Icon icon={item.icon} size="sm" color="inherit" />
              {item.label}
            </button>
          );
        })}
      </div>

      <Drawer label="Your bag" isOpen={isBagOpen} onOpenChange={setBagOpen} width={460} padding={0} experimental={{isFullWidthOnMobile: true}}>
        <BagPanel key={visit} bag={bag} onPut={put} onClose={() => setBagOpen(false)} onEmpty={() => setBag({})} />
      </Drawer>
    </div>
  );
}
`;export{e as default};