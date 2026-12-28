var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Artisan Maker & Boutique Shop — the shop for Low Kiln, one potter who sells
 * a batch at a time.
 *
 * Frame: one scrolling page. The studio shelf | still life with a row of glazes | the batch | three
 * scenes | the maker | nineteen days | stockists | footer. The bag is a drawer.
 *
 * There is one still life and five glazes. Pick a glaze and the whole batch is
 * dipped in it, here and in the shop below. After that each piece can go its
 * own way.
 *
 * Responsive contract:
 * - >=1000px: words beside the photograph, then over the backdrop.
 * - 641-999px: words above the pieces.
 * - <=640px: the still life crops to four pieces, shop two across, links move
 *   to a menu.
 *
 * Container policy: pieces sit on bare backdrop. No cards, no borders.
 *
 * Fixture policy: batch 41, fixed counts and prices. Every piece is drawn from
 * one shape with one glaze color, so a new glaze is one line.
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
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MenuIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type GlazeId = 'cobalt' | 'oat' | 'moss' | 'iron' | 'ink';
interface Glaze {
  id: GlazeId;
  name: string;
  note: string;
  /** The glaze on the pot, the inside of a cup, and the freckles. */
  coat: string;
  deep: string;
  fleck: string;
  /** For buttons and links, in light and dark. */
  accent: string;
  onAccent: string;
  wall: string;
  wallLow: string;
}
const GLAZES: Glaze[] = [
  {id: 'cobalt', name: 'Cobalt', note: 'The blue that Hana got wrong once and kept.', coat: '#2F57B8', deep: '#1D3A85', fleck: '#132A66', accent: 'light-dark(#2447A0, #A6BEFF)', onAccent: 'light-dark(#FFFFFF, #0C1A42)', wall: 'light-dark(#D9DDE3, #20252F)', wallLow: 'light-dark(#EDEEF0, #171B23)'},
  {id: 'oat', name: 'Oat', note: 'Matte, warm, goes with every kitchen.', coat: '#EADFC9', deep: '#CDBC9C', fleck: '#8D7350', accent: 'light-dark(#6E5632, #E6D3AE)', onAccent: 'light-dark(#FFFFFF, #2A1F0E)', wall: 'light-dark(#D3CBBE, #2B2620)', wallLow: 'light-dark(#E9E4DB, #1E1A16)'},
  {id: 'moss', name: 'Moss', note: 'Pools darker at the foot, like a forest floor.', coat: '#6F8450', deep: '#4B5D34', fleck: '#2F3D1F', accent: 'light-dark(#48602B, #BFD79A)', onAccent: 'light-dark(#FFFFFF, #18230B)', wall: 'light-dark(#DADDD0, #242820)', wallLow: 'light-dark(#EDEEE7, #1A1D17)'},
  {id: 'iron', name: 'Iron red', note: 'Every pot comes out a different red.', coat: '#B4472B', deep: '#7F2D19', fleck: '#4E170B', accent: 'light-dark(#9A3519, #FFB39B)', onAccent: 'light-dark(#FFFFFF, #3A1006)', wall: 'light-dark(#E3D8D1, #2C221E)', wallLow: 'light-dark(#F1EAE6, #1F1815)'},
  {id: 'ink', name: 'Ink', note: 'Nearly black. Shows off soup.', coat: '#33363D', deep: '#1B1D22', fleck: '#70757F', accent: 'light-dark(#24272D, #E3E5EA)', onAccent: 'light-dark(#FFFFFF, #1B1D22)', wall: 'light-dark(#D8D8D6, #34363B)', wallLow: 'light-dark(#ECECEA, #232428)'},
];

type PieceId = 'pitcher' | 'bowl' | 'mugs' | 'plate' | 'vase' | 'runner' | 'throw' | 'candle';
interface Piece {
  id: PieceId;
  name: string;
  text: string;
  price: number;
  left: number;
}
const PIECES: Piece[] = [
  {id: 'pitcher', name: 'Water pitcher', text: 'Holds a quart and does not drip. It took eleven tries.', price: 84, left: 4},
  {id: 'mugs', name: 'Two mugs', text: 'Sold as a pair, so one of them is never lonely.', price: 56, left: 9},
  {id: 'bowl', name: 'Breakfast bowl', text: 'Deep enough for cereal, wide enough for noodles.', price: 38, left: 12},
  {id: 'vase', name: 'Tall vase', text: 'For one branch from the garden, or four tulips.', price: 96, left: 2},
  {id: 'plate', name: 'Dinner plate', text: 'Eleven inches, slightly turned up so nothing runs off.', price: 44, left: 16},
  {id: 'runner', name: 'Linen runner', text: 'Woven by Hana’s sister. It gets softer.', price: 62, left: 6},
  {id: 'candle', name: 'Candle in a cup', text: 'Cedar and fig. Drink from it when the candle is gone.', price: 34, left: 11},
  {id: 'throw', name: 'Wool throw', text: 'Heavy, a bit scratchy, very warm.', price: 148, left: 3},
];

const LOOKS: {id: string; name: string; text: string; pieces: PieceId[]}[] = [
  {id: 'morning', name: 'Seven in the morning', text: 'Nobody has said anything yet.', pieces: ['bowl', 'mugs', 'runner']},
  {id: 'shelf', name: 'The shelf by the stairs', text: 'You walk past it forty times a day.', pieces: ['vase', 'plate']},
  {id: 'late', name: 'After the guests', text: 'The dishes can wait.', pieces: ['candle', 'pitcher', 'throw']},
];

interface Stage {
  day: number;
  name: string;
  text: string;
  coat: string;
  deep: string;
  size: number;
}
const STAGES: Stage[] = [
  {day: 1, name: 'Thrown', text: 'Four minutes on the wheel. It is made an eighth too big, on purpose.', coat: '#8C7F74', deep: '#6B5F55', size: 1.14},
  {day: 4, name: 'Dried', text: 'It sits by the window under a cloth. The handle goes on today. If it cracks, it goes back in the bucket.', coat: '#C6BAAC', deep: '#A39685', size: 1.09},
  {day: 9, name: 'Fired once', text: 'Eleven hours to 1,830 degrees. It comes out pink and thirsty.', coat: '#DDA98A', deep: '#BC8567', size: 1.05},
  {day: 12, name: 'Dipped', text: 'Held upside down for three seconds. The glaze is chalky and the wrong color, and you have to trust it.', coat: '#DCD8D6', deep: '#BDB7B4', size: 1.05},
  {day: 17, name: 'Fired again', text: '2,230 degrees. You can see it glowing through the peephole. Nobody opens the door, however much they want to.', coat: '#FF9A3D', deep: '#D8541B', size: 1},
  {day: 19, name: 'Yours', text: 'The door opens, everything pings as it cools, and about one in nine is not good enough to sell.', coat: 'glaze', deep: 'glaze', size: 0.96},
];

const STOCKISTS: Record<string, {shop: string; place: string; has: string}[]> = {
  west: [
    {shop: 'Field & Table', place: 'Portland', has: 'Plates, bowls, the runner'},
    {shop: 'Hinge', place: 'Oakland', has: 'Mugs, always mugs'},
    {shop: 'North Light Supply', place: 'Seattle', has: 'The full batch, late'},
  ],
  east: [
    {shop: 'Common Goods', place: 'Hudson', has: 'Vases and throws'},
    {shop: 'Marlow’s', place: 'Brooklyn', has: 'Candles, bowls'},
    {shop: 'The Back Room', place: 'Portland, Maine', has: 'Seconds, half price'},
  ],
  away: [
    {shop: 'Kanel', place: 'Copenhagen', has: 'Mugs and pitchers'},
    {shop: 'Atelier Rive', place: 'Lyon', has: 'Plates, in oat only'},
  ],
};

const CLOTHS = [
  {id: 'indigo', name: 'Indigo', paint: '#31456F', deep: '#22324F'},
  {id: 'mustard', name: 'Mustard', paint: '#D9A335', deep: '#AF7D1C'},
  {id: 'rose', name: 'Rose', paint: '#D98C86', deep: '#B5655F'},
];

// ============= STYLES =============

const baseTheme = {
  '--color-neutral': 'light-dark(rgba(28, 28, 26, 0.08), rgba(245, 243, 238, 0.13))',
  '--color-background-body': 'light-dark(#F7F6F4, #131312)',
  '--color-background-surface': 'light-dark(#FFFFFF, #201F1E)',
  '--color-background-card': 'light-dark(#FFFFFF, #201F1E)',
  '--color-background-popover': 'light-dark(#FFFFFF, #201F1E)',
  '--color-text-primary': 'light-dark(#1D1C1A, #F3F1EC)',
  '--color-text-secondary': 'light-dark(#5F5C57, #B0ACA4)',
  '--color-border': 'light-dark(rgba(28, 28, 26, 0.18), rgba(245, 243, 238, 0.2))',
  '--color-track': 'light-dark(rgba(28, 28, 26, 0.2), rgba(245, 243, 238, 0.27))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--lk-wood': 'light-dark(#B98F63, #6F5337)',
  '--lk-wood-deep': 'light-dark(#96704A, #523B26)',
  '--lk-cloth': 'light-dark(#F4EFE4, #C7C0B2)',
  '--lk-dusk': 'light-dark(rgba(19, 19, 18, 0), rgba(19, 19, 18, 0.3))',
  '--lk-glow': 'light-dark(rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0.13))',
};
const themeFor = (glaze: Glaze) =>
  ({
    ...baseTheme,
    '--color-accent': glaze.accent,
    '--color-text-accent': glaze.accent,
    '--color-on-accent': glaze.onAccent,
    '--color-accent-muted': 'light-dark(rgba(28, 28, 26, 0.09), rgba(245, 243, 238, 0.15))',
    '--lk-wall': glaze.wall,
    '--lk-wall-low': glaze.wallLow,
  }) as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const DISPLAY = 'Optima, "Gill Sans", "Gill Sans Nova", Candara, Figtree, "Noto Sans", sans-serif';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'}, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1320, marginInline: 'auto', paddingInline: {default: 48, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 128, [PHONE]: 80}, scrollMarginTop: 0},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: {default: 54, [PHONE]: 38}, lineHeight: 1.06, fontWeight: 400, letterSpacing: '-0.03em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 500, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  tall: {height: 48, paddingInline: 24, fontSize: 17},
  field: {height: 46},
  seg: {height: {default: 32, [PHONE]: 44}},
  segs: {height: 48, width: {default: 380, [PHONE]: '100%'}},
  square: {width: 44, height: 44},

  // ---- the studio shelf ----
  hero: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, minHeight: {default: 'min(calc(100dvh - 84px), 860px)', [STACK]: 0}},
  heroText: {display: 'grid', alignContent: {default: 'center', [STACK]: 'start'}, justifyItems: 'start', gap: 26, paddingInlineStart: {default: 'max(48px, calc((100vw - 1224px) / 2))', [PHONE]: 20}, paddingInlineEnd: {default: 48, [PHONE]: 20}, paddingBlockStart: {default: 0, [STACK]: 20, [PHONE]: 10}, paddingBlockEnd: {default: 72, [STACK]: 40, [PHONE]: 30}},
  heroRow: {display: 'flex', flexWrap: 'wrap', gap: 10},
  shelf: {position: 'relative', minHeight: {default: 0, [STACK]: 520, [PHONE]: 400}, overflow: 'hidden'},
  shelfPhoto: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: {default: '56% 50%', [PHONE]: '40% 50%'}},
  dusk: {position: 'absolute', inset: 0, backgroundColor: 'var(--lk-dusk)', pointerEvents: 'none'},

  // ---- the still life ----
  dipping: {position: 'relative', display: 'flex', flexDirection: 'column', minHeight: {default: 'min(100dvh, 860px)', [STACK]: 0}, marginBlockStart: {default: 0, [STACK]: 0}, backgroundImage: 'linear-gradient(180deg, var(--lk-wall) 0%, var(--lk-wall) 40%, var(--lk-wall-low) 74%)', overflow: 'hidden'},
  bar: {position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: 4, height: {default: 84, [PHONE]: 66}, width: '100%'},
  brand: {marginInlineEnd: 'auto', whiteSpace: 'nowrap', fontFamily: DISPLAY, fontSize: 25, lineHeight: 1, letterSpacing: '-0.02em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 10},
  link: {height: 44, fontSize: 16},
  bagButton: {height: 44, paddingInline: 20, fontSize: 16, flexShrink: 0},
  dippingText: {position: 'relative', zIndex: 1, width: '100%', paddingBlockStart: {default: 88, [PHONE]: 56}, pointerEvents: 'none'},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: {default: 'clamp(56px, 6vw, 92px)', [PHONE]: 50}, lineHeight: 1, fontWeight: 400, letterSpacing: '-0.045em', maxWidth: {default: 720, [PHONE]: 340}, textWrap: 'balance'},
  still: {overflow: 'visible', position: {default: 'absolute', [STACK]: 'static'}, insetInline: 0, insetBlockEnd: 0, display: 'block', width: '100%', height: {default: '86%', [STACK]: 460, [PHONE]: 350}, marginBlockStart: {default: 0, [STACK]: -30, [PHONE]: 22}},
  glazeBar: {position: {default: 'absolute', [STACK]: 'static'}, insetInline: 0, insetBlockEnd: 26, zIndex: 2, paddingBlock: {default: 0, [STACK]: 22}, backgroundColor: {default: 'transparent', [STACK]: 'var(--lk-wall-low)'}},
  glazeRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 26, rowGap: 12},
  dips: {display: 'flex', gap: 4},
  dip: {
    display: 'grid',
    placeItems: 'center',
    width: 48,
    height: 48,
    padding: 0,
    borderWidth: 0,
    borderRadius: 24,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-text-primary)',
  },
  dipDot: {width: 32, height: 32, borderRadius: 16, boxShadow: 'inset 0 -6px 10px rgba(0, 0, 0, 0.22), inset 3px 4px 6px rgba(255, 255, 255, 0.32)', transitionProperty: 'transform', transitionDuration: {default: '200ms', [REDUCED]: '0ms'}},
  dipOn: {boxShadow: '0 0 0 3px var(--color-background-body), 0 0 0 5px var(--color-text-primary), inset 0 -6px 10px rgba(0, 0, 0, 0.22)'},
  dipSmall: {width: {default: 34, [PHONE]: 34}, height: 44, marginInlineStart: -5},
  dotSmall: {width: 22, height: 22},
  coat: {transitionProperty: 'fill', transitionDuration: {default: '600ms', [REDUCED]: '0ms'}},

  // ---- the batch ----
  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 56, [PHONE]: 36}, marginBlockStart: {default: 48, [PHONE]: 30}},
  item: {display: 'grid', gridTemplateRows: 'auto 1fr auto', alignContent: 'start'},
  photo: {display: 'block', width: '100%', height: 'auto'},
  itemHead: {display: 'flex', justifyContent: 'space-between', gap: 10, marginBlockStart: 14, fontSize: 18, fontWeight: 620, letterSpacing: '-0.01em'},
  itemText: {fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  itemFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBlockStart: 10},
  itemButton: {height: 44, paddingInline: 18, fontSize: 16, width: {default: 'auto', [PHONE]: '100%'}},

  // ---- the scenes ----
  looks: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, gridTemplateRows: 'auto', columnGap: 20, rowGap: {default: 40, [PHONE]: 36}, marginBlockStart: {default: 48, [PHONE]: 30}},
  lookBig: {gridRowEnd: {default: 'span 2', [STACK]: 'auto'}, display: 'flex', flexDirection: 'column'},
  look: {display: 'flex', flexDirection: 'column'},
  lookArt: {display: 'block', width: '100%', flexGrow: 1, height: {default: 300, [PHONE]: 250}, minHeight: {default: 300, [PHONE]: 250}},
  lookFoot: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBlockStart: 14},

  // ---- the maker ----
  maker: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 30, alignItems: 'center'},
  makerPhoto: {display: 'block', width: {default: '100%', [PHONE]: 'calc(100% + 40px)'}, maxWidth: 'none', height: 'auto', aspectRatio: {default: '4 / 3', [PHONE]: '4 / 5'}, objectFit: 'cover', objectPosition: {default: '50% 50%', [PHONE]: '26% 50%'}, marginInline: {default: 0, [PHONE]: -20}},
  makerText: {margin: 0, marginBlockStart: 18, maxWidth: 500, fontSize: 18, lineHeight: '29px', textWrap: 'pretty'},
  makerAct: {marginBlockStart: 26},

  // ---- nineteen days ----
  days: {marginBlockStart: {default: 128, [PHONE]: 80}, backgroundColor: 'var(--lk-wall)', scrollMarginTop: 0},
  daysIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 0, alignItems: 'center'},
  daysText: {paddingBlock: {default: 104, [STACK]: 60}, paddingBlockEnd: {default: 104, [STACK]: 24}},
  dayBig: {display: 'flex', alignItems: 'baseline', gap: 14, marginBlockStart: 40, fontFamily: DISPLAY, fontSize: {default: 84, [PHONE]: 64}, lineHeight: 0.95, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  dayName: {fontSize: {default: 32, [PHONE]: 27}, letterSpacing: '-0.02em'},
  dayText: {margin: 0, marginBlockStart: 14, marginBlockEnd: 22, minHeight: 84, maxWidth: 520, fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  oneMug: {display: 'block', width: '100%', height: 'auto', alignSelf: 'end'},
  grow: {transformBox: 'fill-box', transformOrigin: 'bottom', transitionProperty: 'transform', transitionDuration: {default: '500ms', [REDUCED]: '0ms'}},

  // ---- stockists ----
  stock: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 28},
  stockSide: {display: 'grid', gap: 26, justifyItems: 'start', alignContent: 'start'},
  shop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 20, paddingBlock: 18, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  shopName: {fontFamily: DISPLAY, fontSize: 25, lineHeight: '30px', letterSpacing: '-0.02em'},
  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14, paddingBlockStart: {default: 112, [PHONE]: 72}, paddingBlockEnd: 44, color: 'var(--color-text-secondary)'},

  // ---- the bag ----
  bag: {display: 'flex', flexDirection: 'column', gap: 20, paddingBlock: 24, paddingInline: 26, fontSize: 17, lineHeight: '25px'},
  bagHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  bagTitle: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: 32, lineHeight: '38px', fontWeight: 400, letterSpacing: '-0.03em'},
  bagLine: {display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr) auto', gap: 14, alignItems: 'center', paddingBlock: 8},
  thumb: {display: 'block', width: 72, height: 'auto'},
  gift: {display: 'grid', gap: 14},
  giftArt: {display: 'block', width: '100%', height: 'auto', backgroundColor: 'var(--lk-wall)'},
  total: {display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  start: {alignSelf: 'flex-start'},
});

/** The photograph this page is built around. */
const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-artisan-boutique-shop.webp\`;
const MAKER_PHOTO = \`\${import.meta.env.BASE_URL}images/catalog/smb-portrait-editorial.webp\`;

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});
const glazeOf = (id: GlazeId) => GLAZES.find(item => item.id === id) ?? GLAZES[0];

// ============= THE POTS =============

/** Light from the left, shared by every round thing on the page. */
function Lights() {
  return (
    <svg width="0" height="0" aria-hidden style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="lk-round" x1="0" x2="1">
          <stop offset="0" stopColor="#000000" stopOpacity="0.26" />
          <stop offset="0.16" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="0.28" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="0.4" stopColor="#FFFFFF" stopOpacity="0.05" />
          <stop offset="0.66" stopColor="#000000" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.46" />
        </linearGradient>
        <linearGradient id="lk-pool" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.32" />
        </linearGradient>
        <radialGradient id="lk-shadow">
          <stop offset="0" stopColor="#000000" stopOpacity="0.42" />
          <stop offset="0.6" stopColor="#000000" stopOpacity="0.16" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lk-spot">
          <stop offset="0" stopColor="var(--lk-glow)" />
          <stop offset="1" stopColor="rgba(255, 255, 255, 0)" />
        </radialGradient>
        <radialGradient id="lk-flame">
          <stop offset="0" stopColor="#FFF0B8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FFC55C" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

interface PotColors {
  coat: string;
  deep: string;
  fleck: string;
}

const FLECKS = Array.from({length: 40}, (_, i) => ({x: (i * 0.7549) % 1, y: (i * 0.5698) % 1, r: 0.8 + ((i * 7) % 5) * 0.32}));

/** One thrown shape: the coat, the light, freckles, a bare clay foot, and a rim. */
function Thrown({d, w, h, rim, rimY, foot, colors}: {d: string; w: number; h: number; rim: number; rimY: number; foot: number; colors: PotColors}) {
  return (
    <g>
      <path d={d} fill={colors.coat} {...stylex.props(s.coat)} />
      <path d={d} fill="url(#lk-pool)" />
      <g fill={colors.fleck} opacity="0.5">
        {FLECKS.map((dot, i) => {
          const y = -h * (0.12 + dot.y * 0.76);
          const reach = w * 0.62;
          return <circle key={i} cx={(dot.x - 0.5) * reach} cy={y} r={dot.r} />;
        })}
      </g>
      <path d={\`M\${-foot} -7H\${foot}L\${foot - 2} 0q\${-foot + 2} 5 \${-foot * 2 + 4} 0Z\`} fill="#C79B72" />
      <path d={d} fill="url(#lk-round)" />
      <ellipse cy={rimY} rx={rim} ry={rim * 0.17} fill={colors.coat} {...stylex.props(s.coat)} />
      <ellipse cy={rimY + 1} rx={rim - 5} ry={rim * 0.17 - 3} fill={colors.deep} {...stylex.props(s.coat)} />
      <path d={\`M\${-rim + 6} \${rimY + 2}a\${rim - 6} \${rim * 0.14} 0 0 1 \${rim * 0.9} -\${rim * 0.13}\`} stroke="#FFFFFF" strokeWidth="2" opacity="0.35" fill="none" />
    </g>
  );
}

const shadow = (w: number, x = 14) => <ellipse cx={x} cy="3" rx={w} ry={w * 0.13} fill="url(#lk-shadow)" />;

/** A mug, 84 wide and 92 tall. */
function Mug({colors}: {colors: PotColors}) {
  return (
    <g>
      <path d="M40-72c46-10 48 56-2 52" stroke={colors.coat} strokeWidth="12" fill="none" {...stylex.props(s.coat)} />
      <path d="M40-72c46-10 48 56-2 52" stroke="#000000" strokeWidth="12" fill="none" opacity="0.18" />
      <path d="M42-75c38-7 42 34 16 48" stroke="#FFFFFF" strokeWidth="2.500" fill="none" opacity="0.35" />
      <Thrown d="M-42-92C-44-50-42-20-34-2q34 7 68 0C42-20 44-50 42-92Z" w={84} h={92} rim={42} rimY={-92} foot={33} colors={colors} />
    </g>
  );
}

/** Every piece stands on y 0. */
const DRAW: Record<PieceId, (colors: PotColors) => ReactNode> = {
  pitcher: colors => (
    <g>
      {shadow(96, 22)}
      <path d="M56-168c62-14 64 96 4 108" stroke={colors.coat} strokeWidth="14" fill="none" strokeLinecap="round" {...stylex.props(s.coat)} />
      <path d="M56-168c62-14 64 96 4 108" stroke="#000000" strokeWidth="14" fill="none" strokeLinecap="round" opacity="0.2" />
      <path d="M-44-206L-68-216q4 22 24 34Z" fill={colors.coat} {...stylex.props(s.coat)} />
      <Thrown d="M-46-206C-44-160-72-130-72-80-72-40-62-14-52-2q52 9 104 0C62-14 72-40 72-80 72-130 44-160 46-206Z" w={140} h={206} rim={46} rimY={-206} foot={50} colors={colors} />
    </g>
  ),
  bowl: colors => (
    <g>
      {shadow(104, 16)}
      <Thrown d="M-94-74C-86-28-56-6-36-1q36 6 72 0C56-6 86-28 94-74Z" w={150} h={74} rim={94} rimY={-74} foot={36} colors={colors} />
    </g>
  ),
  mugs: colors => (
    <g>
      <g transform="translate(-48 -8) scale(0.94)">
        {shadow(60)}
        <Mug colors={colors} />
      </g>
      <g transform="translate(46 0)">
        {shadow(62)}
        <Mug colors={colors} />
      </g>
    </g>
  ),
  plate: colors => (
    <g>
      {shadow(110, 20)}
      <g transform="translate(0 -104) rotate(-3)">
        <ellipse cx="5" rx="103" ry="106" fill={colors.deep} {...stylex.props(s.coat)} />
        <ellipse rx="103" ry="106" fill={colors.coat} {...stylex.props(s.coat)} />
        <ellipse rx="103" ry="106" fill="url(#lk-round)" opacity="0.55" />
        <ellipse rx="76" ry="79" fill={colors.deep} opacity="0.35" />
        <ellipse cx="2" cy="2" rx="73" ry="76" fill={colors.coat} {...stylex.props(s.coat)} />
        <g fill={colors.fleck} opacity="0.5">
          {FLECKS.map((dot, i) => (
            <circle key={i} cx={Math.cos(i * 2.4) * (12 + i * 2.1)} cy={Math.sin(i * 2.4) * (12 + i * 2.1)} r={dot.r} />
          ))}
        </g>
        <path d="M-84-44A96 98 0 0 1-20-92" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.32" />
      </g>
    </g>
  ),
  vase: colors => (
    <g>
      {shadow(80, 20)}
      <g fill="none" stroke="#6D5A43" strokeWidth="4" strokeLinecap="round">
        <path d="M0-250C-10-320-40-350-60-400M-14-322c20-20 30-50 34-84M-42-372c-20 0-36-8-48-22" />
      </g>
      <g fill="#F6E9E4">
        {[
          [-60, -400],
          [20, -406],
          [-90, -394],
          [-34, -356],
          [8, -362],
          [-6, -330],
          [-72, -372],
        ].map(([x, y]) => (
          <g key={\`\${x}\${y}\`} transform={\`translate(\${x} \${y})\`}>
            <circle cx="-6" r="7" />
            <circle cx="6" r="7" />
            <circle cy="-7" r="7" />
            <circle cy="6" r="7" />
            <circle r="3.500" fill="#D98C86" />
          </g>
        ))}
      </g>
      <Thrown d="M-20-252C-18-216-26-196-44-172-64-144-66-100-62-62-58-28-48-10-40-1q40 7 80 0C48-10 58-28 62-62 66-100 64-144 44-172 26-196 18-216 20-252Z" w={116} h={200} rim={20} rimY={-252} foot={38} colors={colors} />
    </g>
  ),
  runner: colors => (
    <g>
      {shadow(120, 14)}
      <path d="M-112-34h210q14 0 14 14v18q0 4-6 4h-216q-10 0-10-10v-16q0-10 8-10Z" fill="var(--lk-cloth)" />
      <path d="M-104-64h202q14 0 14 12v18h-216q-10 0-10-10v-10q0-10 10-10Z" fill="var(--lk-cloth)" />
      <path d="M-112-34h224M-112-4h216" stroke="#000000" strokeWidth="3" opacity="0.16" />
      <path d="M-70-64v66M-58-64v66M52-64v66M64-64v66" stroke={colors.coat} strokeWidth="7" {...stylex.props(s.coat)} />
      <path d="M-104-64h202q14 0 14 12v18h-216q-10 0-10-10v-10q0-10 10-10Z" fill="url(#lk-round)" opacity="0.4" />
      <path d="M-108 2v14M-96 2v16M-84 2v13M-70 2v16M-58 2v14M-44 2v15M-30 2v13" stroke="var(--lk-cloth)" strokeWidth="3" />
    </g>
  ),
  throw: colors => (
    <g>
      {shadow(130, 16)}
      {[0, 1, 2, 3].map(i => (
        <g key={i} transform={\`translate(\${i % 2 === 0 ? 0 : 4} \${-i * 32})\`}>
          <path d="M-106-34h206q18 0 18 17t-18 17h-206q-12 0-12-17t12-17Z" fill={colors.coat} {...stylex.props(s.coat)} />
          <path d="M-106-34h206q18 0 18 17t-18 17h-206q-12 0-12-17t12-17Z" fill="url(#lk-round)" opacity="0.55" />
          <path d="M-100-17H94" stroke={colors.deep} strokeWidth="3" strokeDasharray="7 5" opacity="0.8" />
          <path d="M-108-1h212" stroke="#000000" strokeWidth="3" opacity="0.25" />
        </g>
      ))}
      <path d="M-92-128l30 0 8 96-34 4Z" fill="var(--lk-cloth)" />
      <path d="M-86-112l26-2M-84-96l26-2M-82-80l26-2M-80-64l26-2M-78-48l26-2" stroke={colors.coat} strokeWidth="5" {...stylex.props(s.coat)} />
    </g>
  ),
  candle: colors => (
    <g>
      {shadow(70)}
      <circle cy="-122" r="64" fill="url(#lk-flame)" />
      <Thrown d="M-46-84C-46-40-44-14-36-2q36 7 72 0C44-14 46-40 46-84Z" w={90} h={84} rim={46} rimY={-84} foot={34} colors={colors} />
      <ellipse cy="-82" rx="39" ry="5" fill="#FFF6E2" />
      <path d="M0-84v-14" stroke="#3A2A1C" strokeWidth="3" strokeLinecap="round" />
      <path d="M0-134c12 16 12 30 0 38-12-8-12-22 0-38Z" fill="#FFB53C" />
      <path d="M0-118c6 9 6 16 0 21-6-5-6-12 0-21Z" fill="#FFF3C4" />
    </g>
  ),
};

function Photo({piece, glaze}: {piece: PieceId; glaze: Glaze}) {
  const isTall = piece === 'vase';
  return (
    <svg viewBox="-150 -292 300 360" aria-hidden style={{backgroundColor: glaze.wall}} {...stylex.props(s.photo)}>
      <path d="M-150 20h300v48h-300Z" fill="var(--lk-glow)" opacity="0.4" />
      <ellipse cx="-30" cy="-150" rx="170" ry="170" fill="url(#lk-spot)" opacity="0.6" />
      <g transform={\`translate(0 24) scale(\${isTall ? 0.7 : 1})\`}>{DRAW[piece](glaze)}</g>
    </svg>
  );
}

function Dips({value, onChange, isSmall = false, label}: {value: GlazeId; onChange: (id: GlazeId) => void; isSmall?: boolean; label: string}) {
  return (
    <div role="group" aria-label={label} {...stylex.props(s.dips)}>
      {GLAZES.map(glaze => {
        const isOn = glaze.id === value;
        return (
          <button key={glaze.id} type="button" aria-pressed={isOn} aria-label={glaze.name} title={glaze.name} onClick={() => onChange(glaze.id)} {...stylex.props(s.dip, isSmall && s.dipSmall)}>
            <span style={{backgroundColor: glaze.coat}} {...stylex.props(s.dipDot, isSmall && s.dotSmall, isOn && s.dipOn)} />
          </button>
        );
      })}
    </div>
  );
}

// ============= SCENES =============

function StillLife({glaze, isPhone}: {glaze: Glaze; isPhone: boolean}) {
  return (
    <svg viewBox={isPhone ? '668 130 640 590' : '0 40 1440 700'} preserveAspectRatio="xMidYMax slice" role="img" aria-label={\`The whole batch in \${glaze.name.toLowerCase()} glaze\`} {...stylex.props(s.still)}>
      <ellipse cx="560" cy="360" rx="620" ry="330" fill="url(#lk-spot)" opacity="0.8" />
      {/* a plinth to stand on */}
      <path d="M982 574h352v170H982Z" fill="var(--lk-wall)" />
      <path d="M982 574h352v170H982Z" fill="url(#lk-round)" opacity="0.35" />
      <path d="M960 560h396v14H960Z" fill="var(--lk-wall-low)" />
      <path d="M982 574h352v10H982Z" fill="#000000" opacity="0.1" />
      <g transform="translate(1078 560) scale(0.94)">{DRAW.plate(glaze)}</g>
      <g transform="translate(1238 562) scale(1.02)">{DRAW.vase(glaze)}</g>
      <g transform="translate(306 612) scale(1.12)">{DRAW.throw(glaze)}</g>
      <g transform="translate(300 466) scale(1)">{DRAW.bowl(glaze)}</g>
      <g transform="translate(716 604) scale(1.16)">{DRAW.pitcher(glaze)}</g>
      <g transform="translate(886 616) scale(1.02)">{DRAW.candle(glaze)}</g>
      <g transform="translate(530 624) scale(1.1)">{DRAW.mugs(glaze)}</g>
    </svg>
  );
}

function LookArt({id, glaze}: {id: string; glaze: Glaze}) {
  if (id === 'morning') {
    return (
      <svg viewBox="0 0 760 760" preserveAspectRatio="xMidYMax slice" role="img" aria-label="A breakfast table in low sun" {...stylex.props(s.lookArt)}>
        <rect width="760" height="760" fill="var(--lk-wall)" />
        <path d="M90 60h250v330H90Z" fill="var(--lk-wall-low)" />
        <path d="M214 60v330M90 220h250" stroke="var(--lk-wall)" strokeWidth="14" />
        <path d="M400 60h170l190 220v150Z" fill="var(--lk-glow)" opacity="0.5" />
        <path d="M0 540h760v220H0Z" fill="var(--lk-wood)" />
        <path d="M0 540h760v12H0Z" fill="#FFFFFF" opacity="0.18" />
        <path d="M0 610h430M480 600h280M120 690h640M0 724h260" stroke="var(--lk-wood-deep)" strokeWidth="3" opacity="0.6" />
        <path d="M250 552h400l70 208H190Z" fill="var(--lk-cloth)" />
        <path d="M300 552l-50 208M322 552l-46 208M582 552l42 208M604 552l46 208" stroke={glaze.coat} strokeWidth="10" {...stylex.props(s.coat)} />
        <g transform="translate(246 640) scale(1.42)">
          {DRAW.bowl(glaze)}
          <ellipse cy="-73" rx="80" ry="10" fill="#FBF6EA" />
          <g fill="#C8402F">
            <circle cx="-30" cy="-76" r="7" />
            <circle cx="-12" cy="-72" r="7" />
            <circle cx="8" cy="-77" r="7" />
          </g>
          <path d="M22-76l16 2M30-71l18-1M40-78l14 3" stroke="#D49A4C" strokeWidth="5" strokeLinecap="round" />
          <path d="M56-78l58-56" stroke="#8C9096" strokeWidth="6" strokeLinecap="round" />
        </g>
        <g transform="translate(540 690) scale(1.44)">{DRAW.mugs(glaze)}</g>
        <path d="M480 520c-20-34 20-50 0-90M600 536c-20-34 20-50 0-90" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" opacity="0.5" fill="none" />
      </svg>
    );
  }
  if (id === 'shelf') {
    return (
      <svg viewBox="0 0 560 320" preserveAspectRatio="xMidYMax slice" role="img" aria-label="A shelf with a plate and a vase" {...stylex.props(s.lookArt)}>
        <rect width="560" height="320" fill="var(--lk-wall-low)" />
        <path d="M0 0h200L20 320H0Z" fill="var(--lk-wall)" opacity="0.7" />
        <g transform="translate(180 262) scale(0.98)">{DRAW.plate(glaze)}</g>
        <g transform="translate(390 262) scale(0.62)">{DRAW.vase(glaze)}</g>
        <path d="M286 262v-74h22v74ZM310 262v-88h16v88Z" fill="var(--lk-wood-deep)" />
        <path d="M290 202h14M313 190h10" stroke="var(--lk-cloth)" strokeWidth="3" />
        <path d="M40 262h480v18H40Z" fill="var(--lk-wood)" />
        <path d="M60 280h440v10H60Z" fill="#000000" opacity="0.14" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 560 320" preserveAspectRatio="xMidYMax slice" role="img" aria-label="A side table at night with a candle, a pitcher, and a folded throw" {...stylex.props(s.lookArt)}>
      <rect width="560" height="320" fill="#2A2523" />
      <circle cx="296" cy="150" r="230" fill="url(#lk-flame)" opacity="0.5" />
      <path d="M0 266h560v54H0Z" fill="#5B3F2A" />
      <path d="M0 266h560v7H0Z" fill="#FFD98F" opacity="0.4" />
      <g transform="translate(452 278) scale(0.84)">{DRAW.throw(glaze)}</g>
      <g transform="translate(136 280) scale(0.98)">{DRAW.pitcher(glaze)}</g>
      <g transform="translate(296 290) scale(1.05)">{DRAW.candle(glaze)}</g>
      <path d="M0 0h560v320H0Z" fill="#2A1608" opacity="0.12" />
    </svg>
  );
}

function GiftPicture({paint, deep, note}: {paint: string; deep: string; note: string}) {
  const words = note.trim() === '' ? 'For you' : note.trim();
  return (
    <svg viewBox="0 0 400 220" role="img" aria-label={\`A gift tied in cloth with a tag that says \${words}\`} {...stylex.props(s.giftArt)}>
      <ellipse cx="170" cy="196" rx="130" ry="13" fill="url(#lk-shadow)" />
      <path d="M70 92h190v104H70Z" fill={paint} />
      <path d="M70 92h190v104H70Z" fill="url(#lk-round)" opacity="0.45" />
      <path d="M70 92l95 10 95-10M165 102L70 196M165 102l95 94" stroke={deep} strokeWidth="4" fill="none" />
      <path d="M165 96C110 90 92 40 108 28c26 4 52 34 57 68ZM165 96c55-6 73-56 57-68-26 4-52 34-57 68Z" fill={paint} />
      <path d="M165 96C124 84 110 50 108 28M165 96c41-12 55-46 57-68" stroke={deep} strokeWidth="3.500" fill="none" />
      <path d="M148 84h34v24h-34Z" fill={deep} />
      <path d="M180 100q40 6 60 26" stroke="#8B7A5E" strokeWidth="3" fill="none" />
      <g transform="rotate(7 300 146)">
        <path d="M236 126l16-14h124v54H252l-16-14Z" fill="#FFFCF3" />
        <circle cx="250" cy="139" r="5" fill="#C9BB9A" />
        <text x="316" y="146" textAnchor="middle" fontSize={words.length > 12 ? 15 : 20} fontStyle="italic" fontFamily='"Bradley Hand", "Segoe Print", "Snell Roundhand", Georgia, cursive' fill="#2A2523">
          {words}
        </text>
      </g>
    </svg>
  );
}

// ============= SECTIONS =============

function Days({glaze}: {glaze: Glaze}) {
  const [at, setAt] = useState(0);
  const stage = STAGES[at];
  const isDone = stage.coat === 'glaze';
  const colors = isDone ? glaze : {coat: stage.coat, deep: stage.deep, fleck: at < 2 ? '#5C5047' : '#8A6A55'};
  const isHot = stage.day === 17;
  return (
    <div {...stylex.props(s.wrap, s.daysIn)}>
      <div {...stylex.props(s.daysText)}>
        <h2 {...stylex.props(s.h2)}>A mug takes nineteen days</h2>
        <div aria-live="polite">
          <div {...stylex.props(s.dayBig)}>
            {stage.day}
            <span {...stylex.props(s.dayName)}>{stage.name}</span>
          </div>
          <p {...stylex.props(s.dayText)}>{stage.text}</p>
        </div>
        <Slider label="Day in the studio" isLabelHidden valueDisplay="none" min={0} max={STAGES.length - 1} step={1} value={at} onChange={(value: number) => setAt(value)} formatValue={value => \`Day \${STAGES[value].day}, \${STAGES[value].name}\`} marks={STAGES.map((item, i) => ({value: i, label: String(item.day)}))} />
      </div>
      <svg viewBox="0 0 520 480" role="img" aria-label={\`The mug on day \${stage.day}\`} {...stylex.props(s.oneMug)}>
        <ellipse cx="230" cy="250" rx="250" ry="230" fill={isHot ? 'url(#lk-flame)' : 'url(#lk-spot)'} />
        <path d="M60 420h400v60H60Z" fill="var(--lk-wood)" />
        <path d="M60 420h400v9H60Z" fill="#FFFFFF" opacity="0.2" />
        <path d="M80 452h210M330 446h110" stroke="var(--lk-wood-deep)" strokeWidth="3" opacity="0.6" />
        <g transform="translate(240 420) scale(3)">
          <g style={{transform: \`scale(\${stage.size})\`}} {...stylex.props(s.grow)}>
            {shadow(62)}
            <Mug colors={colors} />
          </g>
        </g>
        {isDone && <path d="M206 118c-18-30 18-44 0-80M262 124c-18-30 18-44 0-80" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" opacity="0.6" fill="none" />}
      </svg>
    </div>
  );
}

function Stockists() {
  const [where, setWhere] = useState('west');
  return (
    <div {...stylex.props(s.wrap, s.section, s.stock)}>
      <div {...stylex.props(s.stockSide)}>
        <div>
          <h2 {...stylex.props(s.h2)}>Pick one up first</h2>
          <p {...stylex.props(s.sub)}>Clay is better in the hand than on a screen. These shops keep some of every batch.</p>
        </div>
        <SegmentedControl label="Where" size="lg" layout="fill" value={where} onChange={setWhere} xstyle={s.segs}>
          <SegmentedControlItem xstyle={s.seg} value="west" label="Out west" />
          <SegmentedControlItem xstyle={s.seg} value="east" label="Back east" />
          <SegmentedControlItem xstyle={s.seg} value="away" label="Abroad" />
        </SegmentedControl>
      </div>
      <div aria-live="polite">
        {STOCKISTS[where].map(item => (
          <div key={item.shop} {...stylex.props(s.shop)}>
            <div>
              <div {...stylex.props(s.shopName)}>{item.shop}</div>
              <div {...stylex.props(s.quiet)}>{item.place}</div>
            </div>
            <div>{item.has}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface BagItem {
  key: string;
  piece: PieceId;
  glaze: GlazeId;
}

function BagPanel({items, onRemove, onClose, onEmpty}: {items: BagItem[]; onRemove: (key: string) => void; onClose: () => void; onEmpty: () => void}) {
  const [isGift, setGift] = useState(false);
  const [clothId, setClothId] = useState(CLOTHS[0].id);
  const [note, setNote] = useState('');
  const [isDone, setDone] = useState(false);
  const cloth = CLOTHS.find(item => item.id === clothId) ?? CLOTHS[0];
  const total = items.reduce((sum, item) => sum + (PIECES.find(piece => piece.id === item.piece)?.price ?? 0), 0) + (isGift ? 12 : 0);
  return (
    <div {...stylex.props(s.bag)}>
      <div {...stylex.props(s.bagHead)}>
        <h2 {...stylex.props(s.bagTitle)}>{isDone ? 'Thank you' : 'Your bag'}</h2>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={onClose} xstyle={s.square} />
      </div>
      {isDone && (
        <>
          <span role="status">Hana packs on Fridays, in too much paper. It will leave the studio this week and you will get a photo of it on the step.</span>
          <Button variant="primary" label="Back to the studio" onClick={onClose} xstyle={[s.tall, s.start]} />
        </>
      )}
      {!isDone && items.length === 0 && (
        <>
          <span>Nothing yet. The mugs are where most people start.</span>
          <Button variant="primary" label="See the batch" onClick={onClose} xstyle={[s.tall, s.start]} />
        </>
      )}
      {!isDone && items.length > 0 && (
        <>
          <div>
            {items.map(item => {
              const piece = PIECES.find(entry => entry.id === item.piece) ?? PIECES[0];
              const glaze = glazeOf(item.glaze);
              return (
                <div key={item.key} {...stylex.props(s.bagLine)}>
                  <svg viewBox="-150 -270 300 310" aria-hidden style={{backgroundColor: glaze.wall}} {...stylex.props(s.thumb)}>
                    <g transform={\`scale(\${item.piece === 'vase' ? 0.62 : 1})\`}>{DRAW[item.piece](glaze)}</g>
                  </svg>
                  <div>
                    <div {...stylex.props(s.strong)}>{piece.name}</div>
                    <div {...stylex.props(s.quiet)}>
                      {glaze.name}, \${piece.price}
                    </div>
                  </div>
                  <IconButton label={\`Take out \${piece.name}\`} variant="ghost" icon={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={() => onRemove(item.key)} xstyle={s.square} />
                </div>
              );
            })}
          </div>
          <Switch label="Tie it in cloth, for somebody" description="$12, and the cloth is theirs to keep" value={isGift} onChange={setGift} labelPosition="start" labelSpacing="spread" width="100%" />
          {isGift && (
            <div {...stylex.props(s.gift)}>
              <GiftPicture paint={cloth.paint} deep={cloth.deep} note={note} />
              <SegmentedControl label="Cloth" size="lg" layout="fill" value={clothId} onChange={setClothId} xstyle={s.segs} style={{width: '100%'}}>
                {CLOTHS.map(item => (
                  <SegmentedControlItem xstyle={s.seg} key={item.id} value={item.id} label={item.name} />
                ))}
              </SegmentedControl>
              <TextInput size="lg" label="What the tag says" value={note} onChange={value => setNote(value.slice(0, 18))} placeholder="For you" width="100%" controlXstyle={s.field} />
            </div>
          )}
          <div {...stylex.props(s.total)}>
            <span>Total</span>
            <span>\${total}</span>
          </div>
          <Button
            variant="primary"
            label="Buy it"
            onClick={() => {
              setDone(true);
              onEmpty();
            }}
            xstyle={s.tall}
          />
          <span {...stylex.props(s.quiet)}>Shipping is included. If it arrives in more pieces than it should, we send another.</span>
        </>
      )}
    </div>
  );
}

// ============= PAGE =============

const LINKS = [
  {id: 'lk-batch', label: 'Batch 41'},
  {id: 'lk-maker', label: 'The studio'},
  {id: 'lk-stock', label: 'Stockists'},
];

export default function SmbArtisanBoutiqueShop() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [glazeId, setGlazeId] = useState<GlazeId>('cobalt');
  const [own, setOwn] = useState<Partial<Record<PieceId, GlazeId>>>({});
  const [items, setItems] = useState<BagItem[]>([]);
  const [made, setMade] = useState(0);
  const [isBagOpen, setBagOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  const glaze = glazeOf(glazeId);

  const glazeFor = (id: PieceId) => own[id] ?? glazeId;
  const dipAll = (id: GlazeId) => {
    setGlazeId(id);
    setOwn({});
  };
  const openBag = () => {
    setVisit(now => now + 1);
    setBagOpen(true);
  };
  const add = (pieces: PieceId[]) => {
    setItems(now => [...now, ...pieces.map((piece, i) => ({key: \`\${made + i}\`, piece, glaze: glazeFor(piece)}))]);
    setMade(now => now + pieces.length);
    openBag();
  };
  const inBag = (id: PieceId) => items.filter(item => item.piece === id).length;

  return (
    <div style={themeFor(glaze)} {...stylex.props(s.root)}>
      <Lights />
      <header>
        <div {...stylex.props(s.wrap, s.bar)} style={{maxWidth: 1320}}>
          <span {...stylex.props(s.brand)}>Low Kiln</span>
          <nav aria-label="Main" {...stylex.props(s.links)}>
            {LINKS.map(link => (
              <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.link} />
            ))}
          </nav>
          <Button variant="primary" label={items.length === 0 ? 'Bag' : \`Bag, \${items.length}\`} onClick={openBag} xstyle={s.bagButton} />
          {isPhone && (
            <DropdownMenu
              hasChevron={false}
              button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.link}}
              items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
            />
          )}
        </div>
        <div {...stylex.props(s.hero)}>
          <div {...stylex.props(s.heroText)}>
            <h1 {...stylex.props(s.h1)}>Good plates for ordinary Tuesdays</h1>
            <p {...stylex.props(s.sub)}>Thrown, trimmed, and glazed by one person in a shed, sixty-three pieces at a time.</p>
            <div {...stylex.props(s.heroRow)}>
              <Button variant="primary" label="See batch 41" onClick={() => goTo('lk-batch')} xstyle={s.tall} />
              <Button variant="secondary" label="Pick a glaze" onClick={() => goTo('lk-glaze')} xstyle={s.tall} />
            </div>
          </div>
          <div {...stylex.props(s.shelf)}>
            <img src={PHOTO} alt="The studio shelf: a smoke-fired bottle, clay jars, three speckled mugs, terracotta bowls, and folded linen" width={1280} height={720} fetchPriority="high" {...stylex.props(s.shelfPhoto)} />
            <span aria-hidden {...stylex.props(s.dusk)} />
          </div>
        </div>
      </header>

      <main>
        <section id="lk-glaze" {...stylex.props(s.dipping)}>
          <div {...stylex.props(s.wrap, s.dippingText)}>
            <h2 {...stylex.props(s.h2)}>Dip the whole batch</h2>
          </div>
          <StillLife glaze={glaze} isPhone={isPhone} />
          <div {...stylex.props(s.glazeBar)}>
            <div {...stylex.props(s.wrap, s.glazeRow)}>
              <Dips label="Glaze for the whole batch" value={glazeId} onChange={dipAll} />
              <span aria-live="polite">
                <span {...stylex.props(s.strong)}>{glaze.name}.</span> {glaze.note}
              </span>
            </div>
          </div>
        </section>

        <section id="lk-batch" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Batch 41 came out on Friday</h2>
          <p {...stylex.props(s.sub)}>There are sixty-three pieces. When they are gone, the next batch is in six weeks and will not be the same.</p>
          <div {...stylex.props(s.grid)}>
            {PIECES.map(piece => {
              const id = glazeFor(piece.id);
              const left = piece.left - inBag(piece.id);
              return (
                <article key={piece.id} {...stylex.props(s.item)}>
                  <Photo piece={piece.id} glaze={glazeOf(id)} />
                  <div>
                    <div {...stylex.props(s.itemHead)}>
                      <span>{piece.name}</span>
                      <span>\${piece.price}</span>
                    </div>
                    <div {...stylex.props(s.itemText)}>
                      {piece.text} {left <= 4 ? \`Only \${left} left.\` : \`\${left} left.\`}
                    </div>
                  </div>
                  <div {...stylex.props(s.itemFoot)}>
                    <Dips isSmall label={\`Glaze for \${piece.name}\`} value={id} onChange={next => setOwn(now => ({...now, [piece.id]: next}))} />
                    <Button variant="secondary" label={left === 0 ? 'Gone' : 'Add'} isDisabled={left === 0} onClick={() => add([piece.id])} xstyle={s.itemButton} />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Where they end up</h2>
          <div {...stylex.props(s.looks)}>
            {LOOKS.map((look, i) => {
              const isBig = i === 0;
              const sum = look.pieces.reduce((total, id) => total + (PIECES.find(piece => piece.id === id)?.price ?? 0), 0);
              return (
                <article key={look.id} {...stylex.props(s.look, isBig && s.lookBig)}>
                  <LookArt id={look.id} glaze={glaze} />
                  <div {...stylex.props(s.lookFoot)}>
                    <span>
                      <span {...stylex.props(s.strong)}>{look.name}.</span> <span {...stylex.props(s.quiet)}>{look.text}</span>
                    </span>
                    <Button variant="secondary" label={\`Add \${look.pieces.length === 2 ? 'both' : 'all three'}, $\${sum}\`} onClick={() => add(look.pieces)} xstyle={s.itemButton} />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section id="lk-maker" {...stylex.props(s.wrap, s.section, s.maker)}>
          <img src={MAKER_PHOTO} alt="Hana Lowe in a linen apron in her studio, with shelves of unglazed pots behind her and clay on the bench" width={1024} height={768} {...stylex.props(s.makerPhoto)} />
          <div>
            <h2 {...stylex.props(s.h2)}>One person, one shed</h2>
            <p {...stylex.props(s.makerText)}>Hana Lowe drew kitchens for an architect for nine years and never got to touch one. She bought a used wheel to calm down. The first forty mugs leaked, and she still drinks from the forty-first.</p>
            <p {...stylex.props(s.makerText)}>Nobody else touches a piece until you do. She throws in the morning, trims after lunch, and stops when the light leaves the window.</p>
            <Button variant="secondary" label="Follow one mug" onClick={() => goTo('lk-days')} xstyle={[s.tall, s.makerAct]} />
          </div>
        </section>

        <section id="lk-days" {...stylex.props(s.days)}>
          <Days glaze={glaze} />
        </section>

        <section id="lk-stock">
          <Stockists />
        </section>
      </main>

      <footer {...stylex.props(s.wrap, s.footer)}>
        <span>Low Kiln is Hana Lowe, in a shed behind 40 Quarry Road</span>
        <span>Open studio on the first Sunday, wear shoes you do not like</span>
      </footer>

      <Drawer label="Your bag" isOpen={isBagOpen} onOpenChange={setBagOpen} width={460} padding={0} experimental={{isFullWidthOnMobile: true}}>
        <BagPanel key={visit} items={items} onRemove={key => setItems(now => now.filter(item => item.key !== key))} onClose={() => setBagOpen(false)} onEmpty={() => setItems([])} />
      </Drawer>
    </div>
  );
}
`;export{e as default};