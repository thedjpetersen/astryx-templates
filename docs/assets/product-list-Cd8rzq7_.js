var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ridgeline Supply, an outdoor gear catalog.
 *
 * Frame: Layout height="fill". A 60px header holds the mark, product search
 * and the cart. Below it: 264px filter rail | product area that scrolls on
 * its own, with a compare tray docked at its foot once something is picked.
 *
 * Every product is drawn, not photographed: twelve SVG silhouettes that take
 * the selected color, so a swatch repaints the item. The price filter shows
 * where the prices are. Its histogram counts what the other filters leave.
 *
 * Interaction contract:
 *   filters    combine across groups; each count ignores its own group
 *   swatch     repaints the tile, the detail drawer and the cart line
 *   compare    up to three products; the dialog marks the best of each row
 *   cart       adds, changes quantity, and keeps a subtotal
 *
 * Responsive contract:
 *   >=960px   rail | grid (tiles keep 232px or more) or list
 *   <960px    rail opens in a Drawer; the header wraps search onto row two
 *   <640px    two tiles across; compare moves into the detail drawer, and
 *             list rows drop the weight, rating and cart columns
 *
 * Fixture policy: seventeen fixed products, no network images.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  HeartIcon,
  LayoutGridIcon,
  MinusIcon,
  PackageSearchIcon,
  PlusIcon,
  SearchIcon,
  ShoppingBagIcon,
  SlidersHorizontalIcon,
  StarIcon,
  TextAlignJustifyIcon,
  XIcon,
} from 'lucide-react';

// ============= CATALOG =============

type Category = 'tents' | 'packs' | 'sleep' | 'kitchen' | 'footwear';
type ColorId = 'moss' | 'rust' | 'slate' | 'sand' | 'ink' | 'marigold';
type ArtKind =
  | 'dome' | 'tunnel' | 'tarp' | 'pack' | 'daypack' | 'bag'
  | 'pad' | 'stove' | 'pot' | 'lantern' | 'boot' | 'runner';

const CATEGORIES: Record<Category, string> = {
  tents: 'Tents and shelters',
  packs: 'Backpacks',
  sleep: 'Sleep systems',
  kitchen: 'Camp kitchen',
  footwear: 'Footwear',
};
const CATEGORY_ORDER = Object.keys(CATEGORIES) as Category[];

const COLORS: Record<ColorId, {label: string; hex: string}> = {
  moss: {label: 'Moss', hex: '#6F8652'},
  rust: {label: 'Rust', hex: '#C6572F'},
  slate: {label: 'Slate', hex: '#5A7D96'},
  sand: {label: 'Sand', hex: '#D2B07A'},
  ink: {label: 'Ink', hex: '#46535F'},
  marigold: {label: 'Marigold', hex: '#E3A32E'},
};
const COLOR_ORDER = Object.keys(COLORS) as ColorId[];

interface Product {
  id: string;
  name: string;
  category: Category;
  art: ArtKind;
  colors: ColorId[];
  price: number;
  was?: number;
  rating: number;
  reviews: number;
  /** Grams. */
  weight: number;
  spec: string;
  material: string;
  bestFor: string;
  warranty: string;
  about: string;
  stock: number;
  /** Lower is newer. */
  age: number;
}

const PRODUCTS: Product[] = [
  {id: 'cirrus-2', name: 'Cirrus 2 tent', category: 'tents', art: 'dome', colors: ['rust', 'moss', 'slate'], price: 389, rating: 4.8, reviews: 412, weight: 1420, spec: 'Sleeps 2', material: '15D ripstop nylon', bestFor: 'Three-season backpacking', warranty: 'Lifetime', about: 'Two doors, two vestibules, and poles that clip on from the outside, so the inner stays dry when you pitch in the rain.', stock: 14, age: 3},
  {id: 'fell-55', name: 'Fell 55 pack', category: 'packs', art: 'pack', colors: ['slate', 'marigold', 'ink'], price: 265, rating: 4.7, reviews: 288, weight: 1680, spec: '55 litres', material: '210D recycled nylon', bestFor: 'Four to six days', warranty: 'Lifetime', about: 'The frame moves with your hips and carries 18 kg without sagging. The lid comes off and becomes a day bag.', stock: 22, age: 5},
  {id: 'tern-low', name: 'Tern Low trail shoe', category: 'footwear', art: 'runner', colors: ['marigold', 'slate', 'rust'], price: 145, was: 180, rating: 4.4, reviews: 631, weight: 610, spec: '6 mm drop', material: 'Mesh with TPU overlay', bestFor: 'Long dry trails', warranty: '1 year', about: 'A wide toe box and 5 mm lugs. The mesh dries in about an hour after a stream crossing.', stock: 40, age: 9},
  {id: 'hearth-900', name: 'Hearth 900 sleeping bag', category: 'sleep', art: 'bag', colors: ['moss', 'rust', 'ink'], price: 329, rating: 4.9, reviews: 174, weight: 940, spec: 'Comfort −6 °C', material: '850 fill down', bestFor: 'Cold shoulder seasons', warranty: 'Lifetime', about: 'Cut wide at the knees for people who sleep on their side. The hood draws closed with one hand.', stock: 9, age: 2},
  {id: 'pika', name: 'Pika canister stove', category: 'kitchen', art: 'stove', colors: ['rust', 'slate'], price: 58, rating: 4.6, reviews: 902, weight: 74, spec: 'Boils 1 L in 3:40', material: 'Titanium and brass', bestFor: 'Solo and pairs', warranty: '5 years', about: 'Folds to the size of a matchbox. The burner sits low, so wind takes less heat.', stock: 120, age: 14},
  {id: 'scree-mid', name: 'Scree Mid boot', category: 'footwear', art: 'boot', colors: ['sand', 'ink', 'moss'], price: 235, rating: 4.5, reviews: 347, weight: 1080, spec: 'Waterproof', material: 'Nubuck leather', bestFor: 'Rocky, wet ground', warranty: '2 years', about: 'Leather that softens in about 20 km, on a sole you can replace. Runs half a size large.', stock: 17, age: 7},
  {id: 'lark-22', name: 'Lark 22 roll-top', category: 'packs', art: 'daypack', colors: ['marigold', 'moss', 'slate', 'ink'], price: 118, rating: 4.6, reviews: 519, weight: 520, spec: '22 litres', material: '420D recycled nylon', bestFor: 'Day hikes and commuting', warranty: 'Lifetime', about: 'Rolls down for a flask and a jacket, or up for a weekend. A sleeve holds a 14 inch laptop.', stock: 63, age: 4},
  {id: 'drift-pad', name: 'Drift insulated pad', category: 'sleep', art: 'pad', colors: ['slate', 'marigold'], price: 189, was: 219, rating: 4.3, reviews: 256, weight: 480, spec: 'R-value 4.5', material: '30D polyester', bestFor: 'Side sleepers', warranty: '5 years', about: 'Nine centimetres thick and quiet when you turn over. Fills in about twelve breaths with the pump sack.', stock: 31, age: 10},
  {id: 'longhouse-4', name: 'Longhouse 4 tent', category: 'tents', art: 'tunnel', colors: ['moss', 'sand'], price: 489, rating: 4.7, reviews: 98, weight: 3260, spec: 'Sleeps 4', material: '40D silnylon', bestFor: 'Families and base camps', warranty: 'Lifetime', about: 'Three hoops and room to stand in the porch. It pitches in one go, inner and outer together.', stock: 0, age: 6},
  {id: 'billy-900', name: 'Billy 900 pot', category: 'kitchen', art: 'pot', colors: ['ink', 'rust'], price: 42, rating: 4.7, reviews: 1240, weight: 132, spec: '900 ml', material: 'Hard-anodized aluminium', bestFor: 'Boiling and simmering', warranty: '5 years', about: 'A 230 g canister and the Pika stove fit inside. The handle locks the lid shut in your pack.', stock: 85, age: 15},
  {id: 'swift-tarp', name: 'Swift tarp', category: 'tents', art: 'tarp', colors: ['slate', 'marigold', 'moss'], price: 159, rating: 4.4, reviews: 141, weight: 310, spec: 'Covers 2', material: '10D silpoly', bestFor: 'Counting grams', warranty: '5 years', about: 'Pitches with two trekking poles and six pegs. It takes a little practice, and the bag has the knots printed inside.', stock: 26, age: 11},
  {id: 'ember', name: 'Ember lantern', category: 'kitchen', art: 'lantern', colors: ['marigold', 'ink', 'moss'], price: 64, rating: 4.8, reviews: 733, weight: 210, spec: '40 hours on low', material: 'Aluminium and silicone', bestFor: 'Camp evenings', warranty: '2 years', about: 'Warm light that dims to almost nothing. Charges over USB-C, or a phone from its battery.', stock: 54, age: 1},
  {id: 'fell-38', name: 'Fell 38 pack', category: 'packs', art: 'pack', colors: ['moss', 'rust'], price: 215, rating: 4.6, reviews: 164, weight: 1390, spec: '38 litres', material: '210D recycled nylon', bestFor: 'Hut to hut', warranty: 'Lifetime', about: 'The same frame as the 55 with a shorter bag. Two back lengths, both adjustable.', stock: 12, age: 8},
  {id: 'cirrus-1', name: 'Cirrus 1 tent', category: 'tents', art: 'dome', colors: ['marigold', 'slate'], price: 299, was: 349, rating: 4.7, reviews: 226, weight: 1090, spec: 'Sleeps 1', material: '15D ripstop nylon', bestFor: 'Solo trips', warranty: 'Lifetime', about: 'One person, one door, and enough height to sit up and put on a jacket.', stock: 8, age: 12},
  {id: 'hearth-500', name: 'Hearth 500 sleeping bag', category: 'sleep', art: 'bag', colors: ['slate', 'marigold'], price: 219, rating: 4.5, reviews: 305, weight: 620, spec: 'Comfort 4 °C', material: '850 fill down', bestFor: 'Summer above the treeline', warranty: 'Lifetime', about: 'Packs to the size of a loaf. Opens flat into a quilt when the night is warm.', stock: 0, age: 13},
  {id: 'scree-hi', name: 'Scree Hi boot', category: 'footwear', art: 'boot', colors: ['rust', 'ink'], price: 285, rating: 4.6, reviews: 119, weight: 1340, spec: 'Takes crampons', material: 'Full-grain leather', bestFor: 'Snow and heavy loads', warranty: '2 years', about: 'Stiff enough for a strap-on crampon and high enough to hold an ankle under 20 kg.', stock: 6, age: 16},
  {id: 'lark-16', name: 'Lark 16 roll-top', category: 'packs', art: 'daypack', colors: ['rust', 'sand'], price: 98, rating: 4.4, reviews: 208, weight: 410, spec: '16 litres', material: '420D recycled nylon', bestFor: 'Short days', warranty: 'Lifetime', about: 'The small one. Water, lunch, a shell, and nothing you will regret on the climb.', stock: 37, age: 17},
];

const PRICE_CAP = 500;
const BUCKET = 50;
const COMPARE_MAX = 3;

type Sort = 'featured' | 'newest' | 'low' | 'high' | 'rating' | 'light';
const SORTS: Array<{value: Sort; label: string}> = [
  {value: 'featured', label: 'Featured'},
  {value: 'newest', label: 'Newest'},
  {value: 'low', label: 'Price, low to high'},
  {value: 'high', label: 'Price, high to low'},
  {value: 'rating', label: 'Best rated'},
  {value: 'light', label: 'Lightest'},
];

const SORTERS: Record<Sort, (a: Product, b: Product) => number> = {
  featured: () => 0,
  newest: (a, b) => a.age - b.age,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
  light: (a, b) => a.weight - b.weight,
};

interface Filters {
  categories: Category[];
  colors: ColorId[];
  price: [number, number];
  inStock: boolean;
  onSale: boolean;
}

const NO_FILTERS: Filters = {
  categories: [],
  colors: [],
  price: [0, PRICE_CAP],
  inStock: false,
  onSale: false,
};

function passes(product: Product, filters: Filters, skip?: keyof Filters) {
  const {categories, colors, price} = filters;
  return (
    (skip === 'categories' || !categories.length || categories.includes(product.category)) &&
    (skip === 'colors' || !colors.length || product.colors.some(id => colors.includes(id))) &&
    (skip === 'price' || (product.price >= price[0] && product.price <= price[1])) &&
    (skip === 'inStock' || !filters.inStock || product.stock > 0) &&
    (skip === 'onSale' || !filters.onSale || product.was !== undefined)
  );
}

const flip = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter(other => other !== item) : [...list, item];

const grams = (g: number) => (g >= 1000 ? \`\${(g / 1000).toFixed(2)} kg\` : \`\${g} g\`);

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#2C6442, #8FD0A5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06210F)',
  '--color-text-accent': 'light-dark(#2C6442, #8FD0A5)',
  '--rs-tile': 'light-dark(#EDF1EE, #2A2C2B)',
  '--rs-tile-hot': 'light-dark(#E3EAE5, #323534)',
  '--rs-ground': 'light-dark(rgba(20, 40, 28, 0.13), rgba(0, 0, 0, 0.36))',
  '--rs-bar': 'light-dark(#CBD5CE, #4A4F4C)',
  '--rs-sale': 'light-dark(#B23A1D, #FF9B7D)',
  '--rs-metal': 'light-dark(#A9B4BA, #98A3AA)',
  '--rs-pole': 'light-dark(#39434A, #C9D1D6)',
} as CSSProperties;

const NARROW = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  header: {
    display: 'grid',
    gridTemplateColumns: {default: '248px minmax(0, 520px) 1fr', [NARROW]: '1fr auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minWidth: 0},
  brandMark: {width: 30, height: 30, flexShrink: 0},
  searchCell: {
    display: 'flex',
    gap: 'var(--spacing-2)',
    gridColumn: {default: 'auto', [NARROW]: '1 / -1'},
    gridRow: {default: 'auto', [NARROW]: 2},
  },
  headerEnd: {display: 'flex', justifyContent: 'flex-end'},
  // ---- cart ----
  cart: {display: 'grid', gap: 'var(--spacing-3)', width: 'min(340px, calc(100vw - 56px))'},
  cartRow: {
    display: 'grid',
    gridTemplateColumns: '64px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
  },
  cartArt: {width: 64, height: 48, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rs-tile)', overflow: 'hidden'},
  cartName: {fontWeight: 600},
  stepper: {display: 'flex', alignItems: 'center', gap: 2},
  stepperCount: {minWidth: 20, textAlign: 'center', fontVariantNumeric: 'tabular-nums'},
  cartFoot: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingBlockStart: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  // ---- filters ----
  rail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)'},
  groupTitle: {
    display: 'flex',
    justifyContent: 'space-between',
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
  },
  groupValue: {fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  facetRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    minHeight: {default: 32, [NARROW]: 44},
  },
  facetCount: {fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 60, paddingInline: 8, marginBlockEnd: 2},
  bar: {
    flexGrow: 1,
    flexBasis: 0,
    borderStartStartRadius: 3,
    borderStartEndRadius: 3,
    backgroundColor: 'var(--rs-bar)',
    transitionProperty: 'height, background-color',
    transitionDuration: {default: '220ms', [CALM]: '0ms'},
  },
  barOn: {backgroundColor: 'var(--color-accent)'},
  swatches: {display: 'flex', flexWrap: 'wrap', gap: 10},
  colorChip: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 28, [NARROW]: 38},
    height: {default: 28, [NARROW]: 38},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  colorChipOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  colorChipOff: {opacity: 0.3},
  switches: {display: 'grid', gap: 'var(--spacing-3)'},
  // ---- product area ----
  area: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  scroller: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  inner: {
    maxWidth: 1320,
    marginInline: 'auto',
    paddingBlockStart: 'var(--spacing-5)',
    paddingBlockEnd: 'var(--spacing-10)',
    paddingInline: {default: 'var(--spacing-6)', [NARROW]: 'var(--spacing-4)'},
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-4)',
  },
  count: {
    margin: 0,
    marginInlineEnd: 'auto',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 20, [PHONE]: 17},
    lineHeight: '28px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  tokens: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBlockEnd: 'var(--spacing-4)'},
  grid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(auto-fill, minmax(232px, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    columnGap: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    rowGap: 'var(--spacing-8)',
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  tile: {position: 'relative', display: 'flex', flexDirection: 'column', minWidth: 0},
  tileArt: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: {
      default: 'var(--rs-tile)',
      [HOVER]: {default: 'var(--rs-tile)', ':hover': 'var(--rs-tile-hot)'},
    },
    cursor: 'pointer',
    overflow: 'hidden',
    outline: RING,
    outlineOffset: 2,
  },
  tileArtPad: {paddingBlock: {default: 10, [PHONE]: 18}, paddingInline: {default: 14, [PHONE]: 0}},
  art: {display: 'block', width: '100%', height: 'auto'},
  artOut: {opacity: 0.5},
  tileFlag: {
    position: 'absolute',
    insetBlockStart: 12,
    insetInlineStart: 14,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    pointerEvents: 'none',
  },
  saleInk: {color: 'var(--rs-sale)'},
  quiet: {color: 'var(--color-text-secondary)', fontWeight: 400},
  heart: {
    position: 'absolute',
    insetBlockStart: {default: 6, [PHONE]: 2},
    insetInlineEnd: {default: 6, [PHONE]: 2},
    display: 'grid',
    placeItems: 'center',
    width: {default: 32, [PHONE]: 40},
    height: {default: 32, [PHONE]: 40},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: RING,
  },
  heartOn: {color: 'var(--rs-sale)'},
  tileHead: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
  },
  name: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textDecorationColor: 'var(--color-border-emphasized)',
    textUnderlineOffset: 3,
    outline: RING,
    outlineOffset: 2,
  },
  price: {whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  was: {
    marginInlineStart: 6,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    textDecorationLine: 'line-through',
  },
  tileSpec: {marginBlockStart: 2, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  tileMeta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBlockStart: 'var(--spacing-1)',
    minHeight: 24,
  },
  rating: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  star: {color: '#E3A32E', flexShrink: 0},
  dots: {display: 'flex', marginInline: -5},
  dotHit: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  dot: {width: 13, height: 13, borderRadius: 7},
  dotOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 3.5px var(--color-text-primary)'},
  tileFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    marginBlockStart: 'auto',
    paddingBlockStart: 'var(--spacing-3)',
  },
  desktopOnly: {display: {default: 'block', [PHONE]: 'none'}},
  // ---- list ----
  list: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '112px minmax(0, 1fr) 76px 104px 104px 124px',
      [NARROW]: '96px minmax(0, 1fr) 96px 124px',
      [PHONE]: '88px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  wideCell: {display: {default: 'block', [NARROW]: 'none'}, fontVariantNumeric: 'tabular-nums', textAlign: 'end'},
  rowPrice: {fontSize: 15, fontWeight: 600, textAlign: 'end'},
  rowAction: {display: {default: 'flex', [PHONE]: 'none'}, justifyContent: 'flex-end'},
  empty: {display: 'grid', placeItems: 'center', minHeight: 460},
  // ---- compare ----
  tray: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-6)', [NARROW]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  slot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 52,
    width: {default: 220, [NARROW]: 68},
    boxSizing: 'border-box',
    paddingInlineEnd: {default: 'var(--spacing-1)', [NARROW]: 0},
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--rs-tile)',
    overflow: 'hidden',
  },
  slotEmpty: {
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
    fontSize: 13,
  },
  slotArt: {width: 66, flexShrink: 0},
  slotName: {
    display: {default: 'block', [NARROW]: 'none'},
    flexGrow: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: '17px',
    fontWeight: 500,
  },
  wideOnly: {display: {default: 'block', [NARROW]: 'none'}},
  push: {marginInlineStart: 'auto'},
  table: {
    display: 'grid',
    columnGap: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    marginBlockStart: 'var(--spacing-4)',
  },
  dialog: {padding: 'var(--spacing-5)'},
  compareArt: {borderRadius: 'var(--radius-container)', backgroundColor: 'var(--rs-tile)', overflow: 'hidden'},
  compareHead: {paddingBlockEnd: 'var(--spacing-4)'},
  compareName: {marginBlockStart: 'var(--spacing-2)', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  cell: {
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontVariantNumeric: 'tabular-nums',
  },
  cellLabel: {
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    color: 'var(--color-text-secondary)',
    paddingBlockEnd: {default: 'var(--spacing-3)', [PHONE]: 0},
  },
  cellValue: {
    marginInlineStart: {default: 'calc(-1 * var(--spacing-5))', [PHONE]: 0},
    paddingInlineStart: {default: 'var(--spacing-5)', [PHONE]: 0},
    borderBlockStartWidth: {default: 1, [PHONE]: 0},
    paddingBlockStart: {default: 'var(--spacing-3)', [PHONE]: 2},
  },
  best: {display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: 'var(--color-text-accent)'},
  // ---- drawer ----
  drawer: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain'},
  drawerHead: {paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-5)'},
  drawerArt: {marginInline: 'var(--spacing-5)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--rs-tile)', overflow: 'hidden'},
  drawerBody: {display: 'grid', gap: 'var(--spacing-5)', padding: 'var(--spacing-5)'},
  drawerPrice: {fontSize: 24, lineHeight: '32px', fontWeight: 650, letterSpacing: '-0.01em'},
  drawerTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  about: {margin: 0, fontSize: 15, lineHeight: '24px', textWrap: 'pretty'},
  specs: {display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr)', margin: 0},
  specKey: {margin: 0, paddingBlock: 'var(--spacing-2)', color: 'var(--color-text-secondary)'},
  specValue: {margin: 0, paddingBlock: 'var(--spacing-2)', fontVariantNumeric: 'tabular-nums'},
  drawerActions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-4)'},
  colorName: {marginInlineStart: 6},
  filterDrawer: {padding: 'var(--spacing-5)', overflowY: 'auto', height: '100%', boxSizing: 'border-box'},
  filterHead: {marginBlockEnd: 'var(--spacing-4)'},
});

// ============= PRODUCT ART =============

const mix = (color: string, other: string, keep: number) =>
  \`color-mix(in oklab, \${color} \${keep}%, \${other})\`;

/** Draws one product on a 240 by 180 stage, painted in \`color\`. */
function Art({kind, color, isDim}: {kind: ArtKind; color: ColorId; isDim?: boolean}) {
  const main = COLORS[color].hex;
  const deep = mix(main, '#10181C', 74);
  const deeper = mix(main, '#0C1216', 48);
  const pale = mix(main, '#FFFFFF', 68);
  const pole = 'var(--rs-pole)';
  const metal = 'var(--rs-metal)';
  const line = {fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round'} as const;

  const drawings: Record<ArtKind, ReactNode> = {
    dome: (
      <>
        <path d="M20 152 54 96M220 152 190 96" stroke={pole} strokeWidth="1.2" {...line} />
        <path d="M34 150C48 84 92 46 122 44c32 2 74 40 88 106Z" fill={main} />
        <path d="M34 150C48 84 92 46 122 44 98 74 84 112 80 150Z" fill={deep} />
        <path d="M210 150C196 84 154 46 122 44c30 32 46 70 50 106Z" fill={pale} />
        <path d="M100 150c2-34 10-62 22-82 14 22 24 50 26 82Z" fill={deeper} />
        <path d="M100 150c2-34 10-62 22-82 0 34-4 62-10 82Z" fill={pale} />
        <path d="M122 44C98 74 84 112 80 150M122 44c30 32 46 70 50 106M122 44v-7" stroke={pole} strokeWidth="2" {...line} />
        <path d="M34 150h176" stroke={deeper} strokeWidth="3" {...line} />
      </>
    ),
    tunnel: (
      <>
        <path d="M10 152 34 108M232 152l-22-48" stroke={pole} strokeWidth="1.2" {...line} />
        <path d="M22 150c2-42 20-66 46-70l98-14c34 0 52 40 54 84Z" fill={main} />
        <path d="M22 150c2-42 20-66 46-70-10 20-14 44-14 70Z" fill={deep} />
        <path d="M68 80l50-7c-8 22-12 48-12 77H54c0-26 4-50 14-70Z" fill={pale} opacity="0.5" />
        <path d="M166 66c34 0 52 40 54 84h-66c0-34 2-64 12-84Z" fill={deep} />
        <path d="M170 150c0-30 4-50 14-60 14 10 22 32 24 60Z" fill={deeper} />
        <path d="M170 150c0-30 4-50 14-60 2 22 0 42-4 60Z" fill={pale} />
        <path d="M68 80c-10 20-14 44-14 70M118 73c-8 22-12 48-12 77M166 66c-10 20-12 50-12 84" stroke={pole} strokeWidth="2" {...line} />
        <path d="M74 106l19-3-1 19-19 2Z" fill={deeper} opacity="0.55" />
        <path d="M22 150h198" stroke={deeper} strokeWidth="3" {...line} />
      </>
    ),
    tarp: (
      <>
        <path d="M12 152 70 52M228 152 170 52" stroke={pole} strokeWidth="1.2" {...line} />
        <path d="M70 52v100M170 52v100" stroke={pole} strokeWidth="3.5" {...line} />
        <path d="M70 52Q120 64 170 52L148 118Q88 108 32 126Z" fill={deep} />
        <path d="M70 52Q120 64 170 52L210 130Q152 116 96 134Z" fill={main} />
        <path d="M70 52Q120 64 170 52l6 12Q122 76 74 65Z" fill={pale} />
        <path d="M210 130l12 22M96 134l-6 18M32 126l-14 26" stroke={pole} strokeWidth="1.2" {...line} />
      </>
    ),
    pack: (
      <>
        <path d="M108 30c0-12 24-12 24 0" stroke={deeper} strokeWidth="5" {...line} />
        <rect x="63" y="90" width="18" height="50" rx="8" fill={deep} />
        <rect x="159" y="90" width="18" height="50" rx="8" fill={deep} />
        <path d="M66 96V74c0-7 11-7 11 0v22Z" fill={metal} />
        <path d="M76 56c0-14 10-20 22-20h44c12 0 22 6 22 20v80c0 10-8 16-18 16H94c-10 0-18-6-18-16Z" fill={main} />
        <path d="M74 60c-2-22 12-32 28-32h36c16 0 30 10 28 32 0 6-4 8-8 8H82c-4 0-8-2-8-8Z" fill={deep} />
        <rect x="90" y="90" width="60" height="50" rx="10" fill={pale} />
        <path d="M91 108h58" stroke={deep} strokeWidth="2.5" {...line} />
        <path d="M100 62v24M140 62v24" stroke={deeper} strokeWidth="5" {...line} />
        <rect x="95" y="74" width="10" height="8" rx="2" fill={metal} />
        <rect x="135" y="74" width="10" height="8" rx="2" fill={metal} />
        <rect x="111" y="42" width="18" height="10" rx="2" fill={pale} />
      </>
    ),
    daypack: (
      <>
        <path d="M78 68c-13 10-16 42-9 66M162 68c13 10 16 42 9 66" stroke={deeper} strokeWidth="6" {...line} />
        <path d="M80 60c0-5 4-8 8-8h64c4 0 8 3 8 8l5 78c0 9-7 14-15 14H90c-8 0-15-5-15-14Z" fill={main} />
        <path d="M80 60h80l2 30H78Z" fill={deep} />
        <rect x="76" y="34" width="88" height="22" rx="8" fill={pale} />
        <path d="M80 45h80" stroke={deep} strokeWidth="2" {...line} />
        <path d="M120 36v42" stroke={deeper} strokeWidth="6" {...line} />
        <rect x="112" y="68" width="16" height="12" rx="3" fill={metal} />
        <path d="M94 102l52 34M146 102l-52 34M94 102h52M94 136h52" stroke={deeper} strokeWidth="2.5" {...line} />
      </>
    ),
    bag: (
      <g transform="rotate(-9 120 92)">
        <path d="M28 96c0-32 24-46 50-42 40-6 88 6 130 22 10 4 10 36 0 40-42 16-90 28-130 22-26 4-50-10-50-42Z" fill={main} />
        <path d="M28 96c0-32 24-46 50-42 8 1 10 20 10 42s-2 41-10 42c-26 4-50-10-50-42Z" fill={deep} />
        <ellipse cx="59" cy="96" rx="17" ry="25" fill={deeper} />
        <path d="M54 78c12 8 13 27 0 36" stroke={pale} strokeWidth="6" {...line} />
        <path d="M110 52c6 28 6 60 0 88M134 55c6 26 6 56 0 82M158 60c5 24 5 48 0 72M181 67c4 20 4 38 0 58" stroke={deep} strokeWidth="2.5" {...line} />
        <path d="M94 126c40 2 76-4 112-16" stroke={pale} strokeWidth="2.5" strokeDasharray="1 5" {...line} />
      </g>
    ),
    pad: (
      <g transform="rotate(-9 120 92)">
        <rect x="26" y="68" width="188" height="70" rx="16" fill={deeper} />
        <rect x="26" y="60" width="188" height="70" rx="16" fill={main} />
        {[52, 74, 96, 118, 140, 162, 184].map(x => (
          <g key={x}>
            <path d={\`M\${x} 62c4 20 4 46 0 66\`} stroke={deep} strokeWidth="2.5" {...line} />
            <path d={\`M\${x + 11} 72v46\`} stroke={pale} strokeWidth="5" opacity="0.6" {...line} />
          </g>
        ))}
        <circle cx="38" cy="74" r="5" fill={deeper} />
        <circle cx="38" cy="74" r="2" fill={metal} />
      </g>
    ),
    stove: (
      <>
        <path d="M80 106c0-10 16-14 40-14s40 4 40 14v36c0 7-16 11-40 11s-40-4-40-11Z" fill={main} />
        <path d="M80 118c12 6 68 6 80 0v15c-12 6-68 6-80 0Z" fill={pale} />
        <path d="M80 106c0-10 16-14 40-14-14 14-16 40-8 61-20-1-32-5-32-11Z" fill="#10181C" opacity="0.13" />
        <rect x="111" y="74" width="18" height="22" rx="3" fill={metal} />
        <path d="M129 86h24" stroke={metal} strokeWidth="4" {...line} />
        <rect x="151" y="79" width="15" height="14" rx="4" fill={deep} />
        <path d="M100 74h40l-6-10h-28Z" fill={pole} />
        <path d="M108 62c-3-12 5-15 5-25 7 7 5 13 5 25ZM122 62c-2-10 5-15 5-22 6 7 5 13 4 22Z" fill="#4FA3EA" />
        <path d="M104 70 82 44h-9M136 70l22-26h9" stroke={pole} strokeWidth="4" {...line} />
      </>
    ),
    pot: (
      <>
        <path d="M162 82c26-2 34 6 34 22s-10 24-32 22" stroke={pole} strokeWidth="6" {...line} />
        <path d="M68 68h96v64c0 12-8 21-20 21H88c-12 0-20-9-20-21Z" fill={main} />
        <path d="M68 68h24v85h-4c-12 0-20-9-20-21Z" fill={deep} />
        <path d="M62 66c0-10 24-18 54-18s54 8 54 18c0 3-2 5-5 5H67c-3 0-5-2-5-5Z" fill={metal} />
        <path d="M108 47c0-14 16-14 16 0" stroke={pole} strokeWidth="5" {...line} />
        <path d="M140 92h12M145 106h7M140 120h12M145 134h7" stroke={pale} strokeWidth="2.5" {...line} />
      </>
    ),
    lantern: (
      <>
        <path d="M90 60c0-46 60-46 60 0" stroke={metal} strokeWidth="3.5" {...line} />
        <path d="M94 70h52l-4 52H98Z" fill="#FFF0C2" />
        <path d="M106 70h28l-3 52h-22Z" fill="#FFD777" />
        <rect x="86" y="120" width="68" height="33" rx="9" fill={main} />
        <path d="M86 138h68v6c0 5-4 9-9 9H95c-5 0-9-4-9-9Z" fill={deep} />
        <rect x="89" y="54" width="62" height="18" rx="7" fill={deep} />
        <path d="M95 88h50M96 105h48" stroke={metal} strokeWidth="2.5" {...line} />
        <circle cx="120" cy="129" r="4" fill={pale} />
      </>
    ),
    boot: (
      <>
        <path d="M74 32c18-6 38-6 52-2 2 26 10 42 28 52 24 10 48 12 52 34 1 8 0 14-2 20H70c-6-30-2-70 4-104Z" fill={main} />
        <path d="M74 32c18-6 38-6 52-2l1 14c-18-5-38-4-55 2Z" fill={deeper} />
        <path d="M70 136c-4-20-3-44 0-66 12 14 22 34 22 66Z" fill={deep} />
        <path d="M168 88c22 6 36 12 38 28 1 8 0 14-2 20h-46c0-20 2-36 10-48Z" fill={deep} />
        <path d="M112 58l20-7M115 70l22-9M121 82l22-11M131 93l20-12" stroke={pale} strokeWidth="4" {...line} />
        <path d="M66 135h140c4 0 5 3 5 7 0 8-4 11-10 11H78c-8 0-13-6-12-18Z" fill={deeper} />
        <path d="M82 152v6M97 152v6M112 152v6M150 152v6M165 152v6M180 152v6M195 152v5" stroke={deeper} strokeWidth="8" fill="none" />
      </>
    ),
    runner: (
      <>
        <path d="M44 88c4-12 12-14 20-10 14 10 34 8 46-8 6-6 14-4 20 2 16 18 38 26 58 32 14 4 22 12 24 28H46c-6-14-6-30-2-44Z" fill={main} />
        <path d="M44 88c4-12 12-14 20-10 4 16 6 34 4 54H46c-6-14-6-30-2-44Z" fill={deep} />
        <path d="M176 100c22 6 34 12 36 32h-46c0-14 2-24 10-32Z" fill={deep} />
        <path d="M82 132c14-10 28-22 38-38M104 132c12-8 22-18 30-28" stroke={pale} strokeWidth="6" {...line} />
        <path d="M112 84l16-10M124 93l16-11M138 102l15-11" stroke={deeper} strokeWidth="3.5" {...line} />
        <path d="M40 130c50 6 124 4 174-2 4 10 0 24-14 24H62c-14 0-24-10-22-22Z" fill="#F4F1EA" />
        <path d="M43 146c50 5 112 4 164-2-2 8-6 11-14 11H64c-10 0-17-3-21-9Z" fill={deeper} />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 240 180" aria-hidden {...stylex.props(s.art, isDim && s.artOut)}>
      <ellipse cx="120" cy="155" rx="100" ry="7" fill="var(--rs-ground)" />
      {drawings[kind]}
    </svg>
  );
}

function BrandMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden {...stylex.props(s.brandMark)}>
      <rect width="30" height="30" rx="8" fill="var(--color-accent)" />
      <path d="M4 22 12 9l4.5 7 3-4.500L26 22Z" fill="var(--color-on-accent)" />
      <path d="M12 9l2.800 4.400-2.300 1.800-2.600-2.700Z" fill="var(--color-accent)" opacity="0.45" />
    </svg>
  );
}

// ============= PIECES =============

function Price({product}: {product: Product}) {
  return (
    <span {...stylex.props(s.price)}>
      <span {...stylex.props(product.was !== undefined && s.saleInk)}>\${product.price}</span>
      {product.was !== undefined && (
        <s aria-label={\`was $\${product.was}\`} {...stylex.props(s.was)}>
          \${product.was}
        </s>
      )}
    </span>
  );
}

function Rating({product}: {product: Product}) {
  return (
    <span aria-label={\`Rated \${product.rating} from \${product.reviews} reviews\`} {...stylex.props(s.rating)}>
      <StarIcon size={14} fill="currentColor" strokeWidth={0} {...stylex.props(s.star)} />
      {product.rating.toFixed(1)}
      <span {...stylex.props(s.quiet)}>({product.reviews.toLocaleString('en-US')})</span>
    </span>
  );
}

interface ItemProps {
  product: Product;
  color: ColorId;
  isSaved: boolean;
  isCompared: boolean;
  isCompareFull: boolean;
  isNotified: boolean;
  inCart: number;
  onColor: (color: ColorId) => void;
  onOpen: () => void;
  onSave: () => void;
  onCompare: () => void;
  onAdd: () => void;
  onNotify: () => void;
}

function ColorChip({
  id,
  isOn,
  isEmpty,
  onPick,
}: {
  id: ColorId;
  isOn: boolean;
  isEmpty?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      aria-label={COLORS[id].label}
      title={COLORS[id].label}
      onClick={onPick}
      {...stylex.props(s.colorChip, isOn && s.colorChipOn, isEmpty && !isOn && s.colorChipOff)}
      style={{backgroundColor: COLORS[id].hex}}>
      {isOn && <CheckIcon size={16} strokeWidth={2.5} />}
    </button>
  );
}

function ColorDots({product, color, onColor}: ItemProps) {
  return (
    <span role="radiogroup" aria-label={\`Color of \${product.name}\`} {...stylex.props(s.dots)}>
      {product.colors.map(id => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={id === color}
          aria-label={COLORS[id].label}
          title={COLORS[id].label}
          onClick={() => onColor(id)}
          {...stylex.props(s.dotHit)}>
          <span {...stylex.props(s.dot, id === color && s.dotOn)} style={{backgroundColor: COLORS[id].hex}} />
        </button>
      ))}
    </span>
  );
}

function BuyButton({product, inCart, isNotified, onAdd, onNotify, isLarge}: ItemProps & {isLarge?: boolean}) {
  const size = isLarge ? 'lg' : 'sm';
  if (product.stock === 0) {
    return (
      <Button
        size={size}
        variant="secondary"
        label={isNotified ? 'We will email you' : 'Notify me'}
        icon={isNotified ? <Icon icon={CheckIcon} size="sm" /> : undefined}
        onClick={onNotify}
      />
    );
  }
  return (
    <Button
      size={size}
      variant={isLarge ? 'primary' : 'secondary'}
      label={inCart > 0 ? \`In cart (\${inCart})\` : 'Add to cart'}
      icon={inCart > 0 ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
      onClick={onAdd}
    />
  );
}

function Tile(props: ItemProps) {
  const {product, color, isSaved, isCompared} = props;
  return (
    <li {...stylex.props(s.tile)}>
      <button
        type="button"
        aria-label={\`View \${product.name}\`}
        onClick={props.onOpen}
        {...stylex.props(s.tileArt, s.tileArtPad)}>
        <Art kind={product.art} color={color} isDim={product.stock === 0} />
      </button>
      {product.was !== undefined && (
        <span {...stylex.props(s.tileFlag, s.saleInk)}>Save \${product.was - product.price}</span>
      )}
      {product.stock === 0 && <span {...stylex.props(s.tileFlag, s.quiet)}>Back in August</span>}
      <button
        type="button"
        aria-pressed={isSaved}
        aria-label={isSaved ? \`Remove \${product.name} from saved\` : \`Save \${product.name}\`}
        onClick={props.onSave}
        {...stylex.props(s.heart, isSaved && s.heartOn)}>
        <HeartIcon size={18} fill={isSaved ? 'currentColor' : 'none'} />
      </button>
      <div {...stylex.props(s.tileHead)}>
        <button type="button" onClick={props.onOpen} {...stylex.props(s.name)}>
          {product.name}
        </button>
        <Price product={product} />
      </div>
      <div {...stylex.props(s.tileSpec)}>
        {product.spec}, {grams(product.weight)}
      </div>
      <div {...stylex.props(s.tileMeta)}>
        <Rating product={product} />
        <span {...stylex.props(s.desktopOnly)}>
          <ColorDots {...props} />
        </span>
      </div>
      <div {...stylex.props(s.tileFoot)}>
        <BuyButton {...props} />
        <span {...stylex.props(s.desktopOnly)}>
          <CheckboxInput
            size="sm"
            label="Compare"
            value={isCompared}
            isDisabled={!isCompared && props.isCompareFull}
            onChange={props.onCompare}
          />
        </span>
      </div>
    </li>
  );
}

function Row(props: ItemProps) {
  const {product, color} = props;
  return (
    <li {...stylex.props(s.row)}>
      <button type="button" aria-label={\`View \${product.name}\`} onClick={props.onOpen} {...stylex.props(s.tileArt)}>
        <Art kind={product.art} color={color} isDim={product.stock === 0} />
      </button>
      <div>
        <button type="button" onClick={props.onOpen} {...stylex.props(s.name)}>
          {product.name}
        </button>
        <div {...stylex.props(s.tileSpec)}>
          {product.spec}. {product.bestFor}.
        </div>
        <ColorDots {...props} />
      </div>
      <span {...stylex.props(s.wideCell)}>{grams(product.weight)}</span>
      <span {...stylex.props(s.wideCell)}>
        <Rating product={product} />
      </span>
      <span {...stylex.props(s.rowPrice)}>
        <Price product={product} />
      </span>
      <span {...stylex.props(s.rowAction)}>
        <BuyButton {...props} />
      </span>
    </li>
  );
}

const COMPARE_ROWS: Array<{
  label: string;
  value: (product: Product) => string;
  /** The highest score wins the row. */
  score?: (product: Product) => number;
}> = [
  {label: 'Price', value: p => \`$\${p.price}\`, score: p => -p.price},
  {label: 'Rating', value: p => \`\${p.rating.toFixed(1)} of 5\`, score: p => p.rating},
  {label: 'Weight', value: p => grams(p.weight), score: p => -p.weight},
  {label: 'Key spec', value: p => p.spec},
  {label: 'Best for', value: p => p.bestFor},
  {label: 'Material', value: p => p.material},
  {label: 'Warranty', value: p => p.warranty},
  {label: 'Availability', value: p => (p.stock > 0 ? \`\${p.stock} in stock\` : 'Back in August')},
];

function CompareTable({products, colorOf}: {products: Product[]; colorOf: (p: Product) => ColorId}) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const columns = \`repeat(\${products.length}, minmax(0, 1fr))\`;
  return (
    <div {...stylex.props(s.table)} style={{gridTemplateColumns: isPhone ? columns : \`96px \${columns}\`}}>
      {!isPhone && <span />}
      {products.map(product => (
        <div key={product.id} {...stylex.props(s.compareHead)}>
          <div {...stylex.props(s.compareArt)}>
            <Art kind={product.art} color={colorOf(product)} />
          </div>
          <div {...stylex.props(s.compareName)}>{product.name}</div>
        </div>
      ))}
      {COMPARE_ROWS.map(({label, value, score}) => {
        const scores = score ? products.map(score) : [];
        const top = Math.max(...scores);
        const hasWinner = scores.filter(entry => entry === top).length === 1;
        return [
          <div key={label} {...stylex.props(s.cell, s.cellLabel)}>
            {label}
          </div>,
          ...products.map((product, index) => (
            <div key={\`\${label}-\${product.id}\`} {...stylex.props(s.cell, s.cellValue)}>
              {hasWinner && scores[index] === top ? (
                <span {...stylex.props(s.best)}>
                  {value(product)}
                  <CheckIcon size={15} aria-label="best" />
                </span>
              ) : (
                value(product)
              )}
            </div>
          )),
        ];
      })}
    </div>
  );
}

function ProductDetail({onClose, ...props}: ItemProps & {onClose: (isOpen: boolean) => unknown}) {
  const {product, color} = props;
  return (
    <div {...stylex.props(s.drawer)}>
      <div {...stylex.props(s.drawerHead)}>
        <DrawerHeader title={product.name} subtitle={CATEGORIES[product.category]} onOpenChange={onClose} />
      </div>
      <div {...stylex.props(s.drawerArt)}>
        <Art kind={product.art} color={color} />
      </div>
      <div {...stylex.props(s.drawerBody)}>
        <div {...stylex.props(s.drawerTop)}>
          <span {...stylex.props(s.drawerPrice)}>
            <Price product={product} />
          </span>
          <Rating product={product} />
        </div>
        <div>
          <h3 {...stylex.props(s.groupTitle)}>
            <span>
              Color
              <span {...stylex.props(s.groupValue, s.colorName)}>{COLORS[color].label}</span>
            </span>
          </h3>
          <div {...stylex.props(s.swatches)}>
            {product.colors.map(id => (
              <ColorChip key={id} id={id} isOn={id === color} onPick={() => props.onColor(id)} />
            ))}
          </div>
        </div>
        <p {...stylex.props(s.about)}>{product.about}</p>
        <div {...stylex.props(s.drawerActions)}>
          <BuyButton {...props} isLarge />
          <CheckboxInput
            label="Compare"
            value={props.isCompared}
            isDisabled={!props.isCompared && props.isCompareFull}
            onChange={props.onCompare}
          />
        </div>
        <dl {...stylex.props(s.specs)}>
          {COMPARE_ROWS.slice(2).map(row => [
            <dt key={row.label} {...stylex.props(s.specKey)}>
              {row.label}
            </dt>,
            <dd key={\`\${row.label}-value\`} {...stylex.props(s.specValue)}>
              {row.value(product)}
            </dd>,
          ])}
        </dl>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function ProductList() {
  const hasRail = useMediaQuery('(min-width: 960px)');
  const isPhone = useMediaQuery('(max-width: 639px)');

  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('featured');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [picked, setPicked] = useState<Record<string, ColorId>>({});
  const [saved, setSaved] = useState<string[]>(['fell-55']);
  const [compare, setCompare] = useState<string[]>([]);
  const [notified, setNotified] = useState<string[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({'billy-900': 1});
  const [openId, setOpenId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);

  const needle = search.trim().toLowerCase();
  const found = useMemo(
    () =>
      PRODUCTS.filter(
        p =>
          !needle ||
          \`\${p.name} \${CATEGORIES[p.category]} \${p.spec} \${p.material} \${p.bestFor}\`
            .toLowerCase()
            .includes(needle),
      ),
    [needle],
  );
  const results = found.filter(p => passes(p, filters)).sort(SORTERS[sort]);
  const countBut = (skip: keyof Filters, test: (p: Product) => boolean) =>
    found.filter(p => passes(p, filters, skip) && test(p)).length;

  const buckets = Array.from({length: PRICE_CAP / BUCKET}, (_, i) =>
    countBut('price', p => p.price >= i * BUCKET && p.price < (i + 1) * BUCKET),
  );
  const tallest = Math.max(1, ...buckets);

  /** A color filter repaints matching tiles unless the shopper chose one. */
  const colorOf = (product: Product): ColorId =>
    picked[product.id] ??
    product.colors.find(id => filters.colors.includes(id)) ??
    product.colors[0];

  const byId = (id: string) => PRODUCTS.find(p => p.id === id)!;
  const change = (patch: Partial<Filters>) => setFilters(current => ({...current, ...patch}));
  const [low, high] = filters.price;
  const isPriced = low > 0 || high < PRICE_CAP;
  const activeCount =
    filters.categories.length +
    filters.colors.length +
    (isPriced ? 1 : 0) +
    (filters.inStock ? 1 : 0) +
    (filters.onSale ? 1 : 0);

  const lines = Object.entries(cart).filter(([, count]) => count > 0);
  const cartCount = lines.reduce((sum, [, count]) => sum + count, 0);
  const subtotal = lines.reduce((sum, [id, count]) => sum + byId(id).price * count, 0);
  const setCount = (id: string, count: number) => setCart(all => ({...all, [id]: Math.max(0, count)}));

  const itemProps = (product: Product): ItemProps => ({
    product,
    color: colorOf(product),
    isSaved: saved.includes(product.id),
    isCompared: compare.includes(product.id),
    isCompareFull: compare.length >= COMPARE_MAX,
    isNotified: notified.includes(product.id),
    inCart: cart[product.id] ?? 0,
    onColor: color => setPicked(all => ({...all, [product.id]: color})),
    onOpen: () => {
      setOpenId(product.id);
      setIsDrawerOpen(true);
    },
    onSave: () => setSaved(list => flip(list, product.id)),
    onCompare: () => setCompare(list => flip(list, product.id)),
    onAdd: () => setCount(product.id, (cart[product.id] ?? 0) + 1),
    onNotify: () => setNotified(list => flip(list, product.id)),
  });

  const clear = () => {
    setFilters(NO_FILTERS);
    setSearch('');
  };

  const rail = (
    <div {...stylex.props(s.rail)}>
      <section>
        <h2 {...stylex.props(s.groupTitle)}>Category</h2>
        {CATEGORY_ORDER.map(id => (
          <div key={id} {...stylex.props(s.facetRow)}>
            <CheckboxInput
              label={CATEGORIES[id]}
              value={filters.categories.includes(id)}
              onChange={() => change({categories: flip(filters.categories, id)})}
            />
            <span {...stylex.props(s.facetCount)}>{countBut('categories', p => p.category === id)}</span>
          </div>
        ))}
      </section>
      <section>
        <h2 {...stylex.props(s.groupTitle)}>
          Price
          <span {...stylex.props(s.groupValue)}>
            \${low} to \${high}
          </span>
        </h2>
        <div aria-hidden {...stylex.props(s.bars)}>
          {buckets.map((count, i) => (
            <span
              key={i}
              title={\`\${count} from $\${i * BUCKET} to $\${(i + 1) * BUCKET}\`}
              {...stylex.props(s.bar, (i + 1) * BUCKET > low && i * BUCKET < high && s.barOn)}
              style={{height: count ? \`\${(count / tallest) * 100}%\` : 2}}
            />
          ))}
        </div>
        <Slider
          label="Price range"
          isLabelHidden
          valueDisplay="none"
          min={0}
          max={PRICE_CAP}
          step={10}
          value={filters.price}
          formatValue={value => \`$\${value}\`}
          onChange={(price: [number, number]) => change({price})}
        />
      </section>
      <section>
        <h2 {...stylex.props(s.groupTitle)}>Color</h2>
        <div {...stylex.props(s.swatches)}>
          {COLOR_ORDER.map(id => (
            <ColorChip
              key={id}
              id={id}
              isOn={filters.colors.includes(id)}
              isEmpty={countBut('colors', p => p.colors.includes(id)) === 0}
              onPick={() => change({colors: flip(filters.colors, id)})}
            />
          ))}
        </div>
      </section>
      <section {...stylex.props(s.switches)}>
        <Switch
          label="In stock"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={filters.inStock}
          onChange={inStock => change({inStock})}
        />
        <Switch
          label="On sale"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={filters.onSale}
          onChange={onSale => change({onSale})}
        />
      </section>
    </div>
  );

  const cartPanel = (
    <div {...stylex.props(s.cart)}>
      {lines.length === 0 && <span {...stylex.props(s.quiet)}>Your cart is empty.</span>}
      {lines.map(([id, count]) => {
        const product = byId(id);
        const color = colorOf(product);
        return (
          <div key={id} {...stylex.props(s.cartRow)}>
            <div {...stylex.props(s.cartArt)}>
              <Art kind={product.art} color={color} />
            </div>
            <div>
              <div {...stylex.props(s.cartName)}>{product.name}</div>
              <div {...stylex.props(s.tileSpec)}>
                {COLORS[color].label}, \${product.price}
              </div>
            </div>
            <div {...stylex.props(s.stepper)}>
              <IconButton
                size="sm"
                variant="ghost"
                label={\`One less \${product.name}\`}
                icon={<Icon icon={MinusIcon} size="sm" />}
                onClick={() => setCount(id, count - 1)}
              />
              <span {...stylex.props(s.stepperCount)}>{count}</span>
              <IconButton
                size="sm"
                variant="ghost"
                label={\`One more \${product.name}\`}
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setCount(id, count + 1)}
              />
            </div>
          </div>
        );
      })}
      {lines.length > 0 && (
        <div {...stylex.props(s.cartFoot)}>
          <span>Subtotal</span>
          <span>\${subtotal.toLocaleString('en-US')}</span>
        </div>
      )}
    </div>
  );

  const tray = compare.length > 0 && (
    <div role="region" aria-label="Compare" {...stylex.props(s.tray)}>
      {Array.from({length: COMPARE_MAX}, (_, i) => {
        const id = compare[i];
        if (!id) {
          return (
            <div key={i} {...stylex.props(s.slot, s.slotEmpty)}>
              <span {...stylex.props(s.wideOnly)}>Pick another</span>
            </div>
          );
        }
        const product = byId(id);
        return (
          <div key={id} {...stylex.props(s.slot)}>
            <span {...stylex.props(s.slotArt)}>
              <Art kind={product.art} color={colorOf(product)} />
            </span>
            <span {...stylex.props(s.slotName)}>{product.name}</span>
            <span {...stylex.props(s.wideOnly)}>
              <IconButton
                size="sm"
                variant="ghost"
                label={\`Stop comparing \${product.name}\`}
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => setCompare(list => flip(list, id))}
              />
            </span>
          </div>
        );
      })}
      <span {...stylex.props(s.push)} />
      <span {...stylex.props(s.desktopOnly)}>
        <Button variant="ghost" label="Clear" onClick={() => setCompare([])} />
      </span>
      <Button
        variant="primary"
        label={compare.length > 1 ? \`Compare \${compare.length}\` : 'Compare'}
        isDisabled={compare.length < 2}
        onClick={() => setIsComparing(true)}
      />
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <BrandMark />
                <Heading level={1} style={{fontSize: 17, lineHeight: '24px'}}>
                  Ridgeline Supply
                </Heading>
              </div>
              <div role="search" {...stylex.props(s.searchCell)}>
                <TextInput
                  label="Search products"
                  isLabelHidden
                  width="100%"
                  value={search}
                  onChange={setSearch}
                  placeholder="Search tents, packs, stoves"
                  startIcon={SearchIcon}
                  hasClear
                  autoComplete="off"
                />
                {!hasRail && (
                  <Button
                    variant="secondary"
                    style={{flexShrink: 0}}
                    label={activeCount ? \`Filters (\${activeCount})\` : 'Filters'}
                    icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
                    onClick={() => setIsFiltering(true)}
                  />
                )}
              </div>
              <div {...stylex.props(s.headerEnd)}>
                <Popover placement="below" alignment="end" label="Cart" padding={4} content={cartPanel}>
                  <Button
                    variant="ghost"
                    label={\`Cart, \${cartCount} items\`}
                    icon={<Icon icon={ShoppingBagIcon} size="sm" />}
                    endContent={<Badge label={cartCount} variant="neutral" />}>
                    Cart
                  </Button>
                </Popover>
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={264} padding={4} role="complementary" label="Filters">
              {rail}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.area)}>
              <div {...stylex.props(s.scroller)}>
                <div {...stylex.props(s.inner)}>
                  <div {...stylex.props(s.toolbar)}>
                    <h2 aria-live="polite" {...stylex.props(s.count)}>
                      {results.length} {results.length === 1 ? 'product' : 'products'}
                    </h2>
                    <Selector
                      label="Sort products"
                      isLabelHidden
                      width={isPhone ? 148 : 184}
                      value={sort}
                      onChange={value => setSort(value as Sort)}
                      options={SORTS}
                    />
                    <SegmentedControl
                      label="Layout"
                      value={view}
                      onChange={value => setView(value as 'grid' | 'list')}>
                      <SegmentedControlItem
                        value="grid"
                        label="Grid"
                        isLabelHidden
                        icon={<Icon icon={LayoutGridIcon} size="sm" />}
                      />
                      <SegmentedControlItem
                        value="list"
                        label="List"
                        isLabelHidden
                        icon={<Icon icon={TextAlignJustifyIcon} size="sm" />}
                      />
                    </SegmentedControl>
                  </div>
                  {activeCount > 0 && (
                    <div {...stylex.props(s.tokens)}>
                      {filters.categories.map(id => (
                        <Token
                          key={id}
                          label={CATEGORIES[id]}
                          onRemove={() => change({categories: flip(filters.categories, id)})}
                        />
                      ))}
                      {isPriced && (
                        <Token label={\`$\${low} to $\${high}\`} onRemove={() => change({price: [0, PRICE_CAP]})} />
                      )}
                      {filters.colors.map(id => (
                        <Token
                          key={id}
                          label={COLORS[id].label}
                          onRemove={() => change({colors: flip(filters.colors, id)})}
                        />
                      ))}
                      {filters.inStock && <Token label="In stock" onRemove={() => change({inStock: false})} />}
                      {filters.onSale && <Token label="On sale" onRemove={() => change({onSale: false})} />}
                      <Button size="sm" variant="ghost" label="Clear all" onClick={() => setFilters(NO_FILTERS)} />
                    </div>
                  )}
                  {results.length === 0 ? (
                    <div {...stylex.props(s.empty)}>
                      <EmptyState
                        icon={<Icon icon={PackageSearchIcon} size="lg" color="secondary" />}
                        title={found.length === 0 ? \`We do not carry “\${search.trim()}”\` : 'Nothing fits all of that'}
                        description={
                          found.length === 0
                            ? 'Try a broader word, such as tent or boot.'
                            : 'Remove a filter or widen the price range.'
                        }
                        actions={<Button variant="secondary" label="Clear everything" onClick={clear} />}
                      />
                    </div>
                  ) : (
                    <ul {...stylex.props(view === 'grid' ? s.grid : s.list)}>
                      {results.map(product =>
                        view === 'grid' ? (
                          <Tile key={product.id} {...itemProps(product)} />
                        ) : (
                          <Row key={product.id} {...itemProps(product)} />
                        ),
                      )}
                    </ul>
                  )}
                </div>
              </div>
              {tray}
            </div>

            <Dialog
              isOpen={isComparing}
              onOpenChange={setIsComparing}
              width="min(860px, calc(100vw - 24px))"
              maxHeight="88dvh"
              padding={0}>
              <div {...stylex.props(s.dialog)}>
                <DialogHeader title="Compare" onOpenChange={setIsComparing} />
                <CompareTable products={compare.map(byId)} colorOf={colorOf} />
              </div>
            </Dialog>

            <Drawer
              isOpen={isDrawerOpen}
              onOpenChange={setIsDrawerOpen}
              side="end"
              width={440}
              padding={0}
              experimental={{isFullWidthOnMobile: true}}
              label={openId ? byId(openId).name : 'Product'}>
              {openId && <ProductDetail {...itemProps(byId(openId))} onClose={setIsDrawerOpen} />}
            </Drawer>

            {!hasRail && (
              <Drawer
                isOpen={isFiltering}
                onOpenChange={setIsFiltering}
                side="end"
                width={320}
                padding={0}
                label="Filters">
                <div {...stylex.props(s.filterDrawer)}>
                  <div {...stylex.props(s.filterHead)}>
                    <DrawerHeader
                      title="Filters"
                      subtitle={\`\${results.length} products\`}
                      onOpenChange={setIsFiltering}
                    />
                  </div>
                  {rail}
                </div>
              </Drawer>
            )}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};