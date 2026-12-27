var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Storefront Promo & Navigation — the front door of Cairn Supply, an outdoor
 * gear shop: offers, category menus, search, and a bag that all work together.
 *
 * Frame: LayoutHeader with an offer bar (36) over the store bar (64). Category
 * menus and search results open as one full-width sheet under it. LayoutContent
 * scrolls: illustrated sale hero, category tiles, product shelf, two offers,
 * service facts. The bag is an end Drawer.
 *
 * Every menu link comes from the catalog, so each one leads to real products:
 * picking "Tents" or "Winter trips" filters the shelf and scrolls to it. Offer
 * codes apply from the offer bar, the offer tiles, or the bag, and only take
 * money off the category they are for.
 *
 * Responsive contract:
 * - >=1000px: categories sit in the store bar and open on hover, press, or
 *   arrow down.
 * - <1000px: categories move into a start Drawer that drills into each one, and
 *   search gets its own row.
 * - <=640px: products run two across, offers stack. Nothing pans sideways.
 *
 * Container policy: tiles for categories and products, two illustrated offer
 * tiles, plain rows elsewhere.
 *
 * Fixture policy: eighteen products in integer cents, drawn as inline SVG. The
 * offer bar moves on a timer, stops on hover or focus, and never moves when
 * reduced motion is on.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, MenuIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon, SearchIcon, ShoppingBagIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'pack' | 'tent' | 'bag' | 'jacket' | 'boot' | 'stove' | 'lamp' | 'bottle' | 'mug';
type CategoryId = 'packs' | 'shelter' | 'clothing' | 'footwear' | 'camp';
type Trip = 'Day hikes' | 'Weekends' | 'Long trails' | 'Winter trips';

interface Product {
  id: string;
  name: string;
  category: CategoryId;
  type: string;
  cents: number;
  was?: number;
  kind: Kind;
  /** Main, shade, and accent. */
  ink: [string, string, string];
  trips: Trip[];
  note: string;
}

const PRODUCTS: Product[] = [
  {id: 'ridge45', name: 'Ridgeline 45', category: 'packs', type: 'Overnight packs', cents: 21900, kind: 'pack', ink: ['#3E7C62', '#2A5946', '#F0B54A'], trips: ['Weekends', 'Long trails'], note: '45 L, 1.3 kg'},
  {id: 'scree18', name: 'Scree 18', category: 'packs', type: 'Day packs', cents: 8900, kind: 'pack', ink: ['#D9703E', '#A94F28', '#F6DDB0'], trips: ['Day hikes'], note: '18 L, 480 g'},
  {id: 'tarn28', name: 'Tarn 28', category: 'packs', type: 'Day packs', cents: 12400, kind: 'pack', ink: ['#4B6FA5', '#334F7B', '#F2C063'], trips: ['Day hikes', 'Weekends'], note: '28 L, 760 g'},
  {id: 'moraine65', name: 'Moraine 65', category: 'packs', type: 'Overnight packs', cents: 28900, kind: 'pack', ink: ['#7A5C92', '#57406C', '#E9C6F2'], trips: ['Long trails', 'Winter trips'], note: '65 L, 1.8 kg'},
  {id: 'lantern2', name: 'Lantern House 2', category: 'shelter', type: 'Tents', cents: 27300, was: 39000, kind: 'tent', ink: ['#E08A3C', '#B7652A', '#FFE3A6'], trips: ['Weekends', 'Long trails'], note: 'Sleeps two, 1.6 kg'},
  {id: 'cirque3', name: 'Cirque 3', category: 'shelter', type: 'Tents', cents: 41300, was: 59000, kind: 'tent', ink: ['#4E8B8B', '#336363', '#F7E1B5'], trips: ['Winter trips'], note: 'Sleeps three, four season'},
  {id: 'drift0', name: 'Drift 0°', category: 'shelter', type: 'Sleeping bags', cents: 24500, was: 35000, kind: 'bag', ink: ['#3F6FA8', '#2A4D78', '#BFD8F2'], trips: ['Winter trips'], note: 'Down, to 0°F'},
  {id: 'drift30', name: 'Drift 30°', category: 'shelter', type: 'Sleeping bags', cents: 16100, was: 23000, kind: 'bag', ink: ['#C4543F', '#8E392A', '#F6C9A8'], trips: ['Weekends', 'Long trails'], note: 'Down, to 30°F'},
  {id: 'squall', name: 'Squall shell', category: 'clothing', type: 'Rain jackets', cents: 18900, kind: 'jacket', ink: ['#E2B33C', '#B5861F', '#4A3A12'], trips: ['Day hikes', 'Weekends', 'Long trails'], note: 'Waterproof, 290 g'},
  {id: 'hearth', name: 'Hearth parka', category: 'clothing', type: 'Warm jackets', cents: 32900, kind: 'jacket', ink: ['#486B57', '#2F4A3B', '#E8D9B4'], trips: ['Winter trips'], note: 'Recycled down'},
  {id: 'loft', name: 'Loft hoodie', category: 'clothing', type: 'Warm jackets', cents: 14500, kind: 'jacket', ink: ['#5C7FB2', '#3F5C86', '#E6EEF8'], trips: ['Day hikes', 'Weekends'], note: 'Packs to a fist'},
  {id: 'talus', name: 'Talus mid', category: 'footwear', type: 'Hiking boots', cents: 17900, kind: 'boot', ink: ['#A9713F', '#5D3F27', '#F1D9A7'], trips: ['Day hikes', 'Weekends', 'Long trails'], note: 'Leather, waterproof'},
  {id: 'rime', name: 'Rime insulated', category: 'footwear', type: 'Winter boots', cents: 22900, kind: 'boot', ink: ['#5A6B7D', '#36424F', '#DDE8F2'], trips: ['Winter trips'], note: 'To −20°F'},
  {id: 'wisp', name: 'Wisp stove', category: 'camp', type: 'Cooking', cents: 5900, kind: 'stove', ink: ['#D6583D', '#7E8A8C', '#F5B13C'], trips: ['Weekends', 'Long trails'], note: 'Boils in 3 minutes'},
  {id: 'enamel', name: 'Enamel mug', category: 'camp', type: 'Cooking', cents: 1600, kind: 'mug', ink: ['#3E7FA6', '#285A78', '#F4F1E6'], trips: ['Weekends'], note: '350 ml'},
  {id: 'spring', name: 'Spring bottle', category: 'camp', type: 'Water', cents: 3400, kind: 'bottle', ink: ['#5E9E78', '#3B6F51', '#EAF3E3'], trips: ['Day hikes', 'Weekends'], note: '750 ml, steel'},
  {id: 'glow', name: 'Glow 400', category: 'camp', type: 'Lights', cents: 4900, kind: 'lamp', ink: ['#D9703E', '#39424A', '#FFE59A'], trips: ['Day hikes', 'Long trails', 'Winter trips'], note: '400 lumens, 60 g'},
  {id: 'wideflask', name: 'Basin bottle', category: 'camp', type: 'Water', cents: 4200, kind: 'bottle', ink: ['#7A6FB0', '#544B82', '#EFEAFB'], trips: ['Long trails', 'Winter trips'], note: '1 L, insulated'},
];
const productOf = (id: string) => PRODUCTS.find(product => product.id === id) ?? PRODUCTS[0];

interface Category {
  id: CategoryId;
  name: string;
  hero: string;
  best: [string, string];
  tint: string;
  pitch: string;
  pitchAction: string;
  pitchType: string;
}

const CATEGORIES: Category[] = [
  {id: 'packs', name: 'Packs', hero: 'ridge45', best: ['ridge45', 'scree18'], tint: 'light-dark(#DCE8DF, #24352C)', pitch: 'Fitted to your back in ten minutes, free in every shop', pitchAction: 'See overnight packs', pitchType: 'Overnight packs'},
  {id: 'shelter', name: 'Shelter', hero: 'lantern2', best: ['lantern2', 'drift30'], tint: 'light-dark(#F6E4CF, #3A2B1B)', pitch: 'Every tent is 30% off through Sunday', pitchAction: 'See tents', pitchType: 'Tents'},
  {id: 'clothing', name: 'Clothing', hero: 'squall', best: ['squall', 'loft'], tint: 'light-dark(#F3EBCB, #353018)', pitch: 'Shells we will rewaterproof for as long as you own them', pitchAction: 'See rain jackets', pitchType: 'Rain jackets'},
  {id: 'footwear', name: 'Footwear', hero: 'talus', best: ['talus', 'rime'], tint: 'light-dark(#EADFD3, #332A21)', pitch: 'Trade in old boots and get $25 off a new pair', pitchAction: 'See hiking boots', pitchType: 'Hiking boots'},
  {id: 'camp', name: 'Camp', hero: 'wisp', best: ['wisp', 'glow'], tint: 'light-dark(#DDE6EE, #232F39)', pitch: 'Dinner for two from one small stove', pitchAction: 'See cooking gear', pitchType: 'Cooking'},
];
const categoryOf = (id: CategoryId) => CATEGORIES.find(category => category.id === id) ?? CATEGORIES[0];
const typesOf = (id: CategoryId) => [...new Set(PRODUCTS.filter(product => product.category === id).map(product => product.type))];
const tripsOf = (id: CategoryId) => (['Day hikes', 'Weekends', 'Long trails', 'Winter trips'] as Trip[]).filter(trip => PRODUCTS.some(product => product.category === id && product.trips.includes(trip)));

interface Offer {
  code: string;
  category: CategoryId;
  percent: number;
}
const OFFERS: Record<string, Offer> = {
  RIDGE20: {code: 'RIDGE20', category: 'packs', percent: 20},
  LAYER15: {code: 'LAYER15', category: 'clothing', percent: 15},
};

const FREE_SHIPPING = 9900;
const SHIPPING = 800;

const NOTICES: {text: string; code?: string}[] = [
  {text: '30% off tents and sleeping bags'},
  {text: 'Take 20% off any pack with RIDGE20', code: 'RIDGE20'},
  {text: 'Free shipping when you spend $99'},
];

/** What the shelf is showing. */
interface View {
  category?: CategoryId;
  type?: string;
  trip?: Trip;
}

// ============= HELPERS =============

const money = (cents: number) => \`$\${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}\`;
const shelfTitle = ({category, type, trip}: View) => type ?? (category != null ? \`\${categoryOf(category).name}\${trip == null ? '' : \` for \${trip.toLowerCase()}\`}\` : 'Everything in the shop');

/** What the shelf shows before anyone picks a menu link. */
const FEATURED = ['lantern2', 'ridge45', 'squall', 'talus', 'drift30', 'loft', 'enamel', 'glow'].map(productOf);
const matchesView = (product: Product, {category, type, trip}: View) => (category == null || product.category === category) && (type == null || product.type === type) && (trip == null || product.trips.includes(trip));

function searchProducts(query: string): Product[] {
  const words = query.toLowerCase().split(/\\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return PRODUCTS.filter(product => {
    const text = \`\${product.name} \${product.type} \${categoryOf(product.category).name} \${product.trips.join(' ')} \${product.note}\`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#22563C, #93D3AE)',
  '--color-text-accent': 'light-dark(#22563C, #9BD8B4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C2417)',
  '--color-accent-muted': 'light-dark(rgba(34, 86, 60, 0.08), rgba(147, 211, 174, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #141614)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1E1B)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1E1B)',
  '--color-text-secondary': 'light-dark(#5B635D, #A7AFA8)',
  '--cs-tile': 'light-dark(#F1F3EF, #232723)',
  '--cs-sale': 'light-dark(#B03A1E, #FF9B80)',
  '--cs-bar': 'light-dark(#1B3B2B, #0D1C14)',
  '--cs-scrim': 'light-dark(rgba(20, 28, 23, 0.38), rgba(0, 0, 0, 0.6))',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const COMPACT = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';
const FOCUS = '2px solid var(--color-accent)';

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {
    position: 'relative',
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums'},
  sale: {color: 'var(--cs-sale)'},
  struck: {textDecoration: 'line-through', color: 'var(--color-text-secondary)'},
  wrap: {width: '100%', maxWidth: 1296, marginInline: 'auto', paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'}},
  plain: {
    borderWidth: 0,
    padding: 0,
    margin: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },

  // ---- offer bar ----
  notices: {backgroundColor: 'var(--cs-bar)', color: 'var(--color-on-dark)'},
  noticeRow: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, fontSize: 13, lineHeight: '18px'},
  noticeText: {display: 'flex', justifyContent: 'center', gap: 8, width: {default: 420, [PHONE]: 'auto'}, flexGrow: {default: 0, [PHONE]: 1}, textAlign: 'center', whiteSpace: 'nowrap'},
  noticeUse: {fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3, outline: {default: 'none', ':focus-visible': '2px solid var(--color-on-dark)'}},
  noticeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    flexShrink: 0,
    borderRadius: 'var(--radius-full)',
    color: 'var(--color-on-dark)',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.14)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-on-dark)'},
    outlineOffset: -2,
  },

  // ---- store bar ----
  bar: {position: 'relative', backgroundColor: 'var(--color-background-surface)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  barRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', height: 64},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', marginInlineEnd: {default: 'var(--spacing-5)', [COMPACT]: 'auto'}, whiteSpace: 'nowrap'},
  cats: {display: {default: 'flex', [COMPACT]: 'none'}, alignSelf: 'stretch', marginInlineEnd: 'auto'},
  cat: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    height: '100%',
    paddingInline: 14,
    fontSize: 15,
    fontWeight: 500,
    outlineOffset: -4,
    '::after': {content: '""', position: 'absolute', insetInline: 14, insetBlockEnd: 0, height: 2, backgroundColor: 'var(--color-accent)', transform: 'scaleX(0)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [REDUCED]: '0ms'}},
  },
  catOn: {color: 'var(--color-text-accent)', '::after': {transform: 'scaleX(1)'}},
  searchBox: {width: {default: 240, [COMPACT]: '100%'}},
  searchRow: {paddingBlockEnd: 12},
  bagCount: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 20,
    height: 20,
    paddingInline: 5,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- menu sheet ----
  sheet: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: '100%',
    maxHeight: 'calc(100dvh - 170px)',
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '160ms',
  },
  sheetGrid: {display: 'grid', gridTemplateColumns: '180px 160px minmax(0, 1fr) minmax(0, 1.1fr)', columnGap: 'var(--spacing-8)', paddingBlock: 'var(--spacing-8)'},
  sheetTitle: {margin: 0, marginBlockEnd: 10, fontSize: 13, lineHeight: '18px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  sheetList: {listStyle: 'none', margin: 0, padding: 0},
  sheetLink: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    width: 'calc(100% + 20px)',
    marginInline: -10,
    paddingBlock: 7,
    paddingInline: 10,
    borderRadius: 'var(--radius-element)',
    fontSize: 16,
    fontWeight: 500,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    outlineOffset: -2,
  },
  minis: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 'var(--spacing-4)'},
  pitch: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--spacing-4)', minHeight: 208, padding: 'var(--spacing-5)', borderRadius: 'var(--radius-container)', overflow: 'hidden'},
  pitchText: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.012em', maxWidth: 230, textWrap: 'balance'},
  pitchArt: {position: 'absolute', insetInlineEnd: -14, insetBlockEnd: -18, width: 190, height: 190},
  results: {paddingBlock: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'}},
  resultHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockEnd: 'var(--spacing-4)'},
  hint: {
    height: 32,
    paddingInline: 14,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--cs-tile)', ':hover': 'var(--color-accent-muted)'},
    fontSize: 14,
  },
  resultGrid: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [COMPACT]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 'var(--spacing-5)', rowGap: 4},
  result: {display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, paddingBlock: 8},
  resultArt: {width: 64, height: 64, padding: 6, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--cs-tile)'},
  mark: {backgroundColor: 'transparent', color: 'var(--color-text-accent)', fontWeight: 700},
  scrim: {position: 'absolute', inset: 0, zIndex: 4, backgroundColor: 'var(--cs-scrim)', animationName: {default: stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}}), [REDUCED]: 'none'}, animationDuration: '160ms'},

  // ---- hero ----
  hero: {position: 'relative', height: {default: 456, [PHONE]: 440}, overflow: 'hidden', backgroundColor: '#1D2B45', color: '#FFFFFF'},
  heroArt: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  heroText: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingBlockStart: {default: 76, [PHONE]: 36}},
  heroTitle: {margin: 0, color: '#FFFFFF', fontSize: {default: 60, [PHONE]: 40}, lineHeight: {default: '62px', [PHONE]: '43px'}, fontWeight: 700, letterSpacing: '-0.035em', maxWidth: 560, textWrap: 'balance'},
  heroNote: {margin: 0, marginBlockStart: 14, marginBlockEnd: 24, fontSize: 18, lineHeight: '26px', color: '#FFFFFF', maxWidth: {default: 400, [PHONE]: 250}, textWrap: 'pretty'},
  heroButton: {
    height: 44,
    paddingInline: 22,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: '#FFFFFF', ':hover': '#F3E7D3'},
    color: '#1B2B22',
    fontSize: 16,
    fontWeight: 600,
    outline: {default: 'none', ':focus-visible': '3px solid #FFD58A'},
  },

  // ---- sections ----
  sections: {display: 'flex', flexDirection: 'column', gap: {default: 72, [PHONE]: 48}, paddingBlockStart: {default: 40, [PHONE]: 28}, paddingBlockEnd: {default: 56, [PHONE]: 40}},
  title: {margin: 0, fontSize: {default: 26, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '28px'}, fontWeight: 700, letterSpacing: '-0.02em'},
  tiles: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [PHONE]: 'repeat(6, minmax(0, 1fr))'}, gap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}},
  tile: {display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-3)', borderRadius: 'var(--radius-container)', overflow: 'hidden'},
  tileHalf: {gridColumn: {default: 'auto', [PHONE]: 'span 2'}},
  tileThird: {gridColumn: {default: 'auto', [PHONE]: 'span 3'}},
  tileArt: {
    width: '100%',
    height: {default: 132, [PHONE]: 92},
    transitionProperty: 'transform',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
    transform: {default: 'none', [HOVER]: {default: 'none', [stylex.when.ancestor(':hover')]: 'translateY(-4px) scale(1.03)'}},
  },
  tileName: {fontSize: 16, fontWeight: 600, marginBlockStart: 8},

  shelfHead: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-3)', marginBlockEnd: 'var(--spacing-5)', scrollMarginBlockStart: 24},
  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [COMPACT]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}, rowGap: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-6)'}},
  product: {minWidth: 0},
  productArt: {position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: {default: 236, [PHONE]: 168}, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--cs-tile)'},
  miniArt: {height: 128},
  add: {position: 'absolute', insetInlineEnd: 10, insetBlockEnd: 10},
  productName: {marginBlockStart: 10, fontWeight: 600},
  prices: {display: 'flex', gap: 8, fontVariantNumeric: 'tabular-nums'},

  offers: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [COMPACT]: 'minmax(0, 1fr)'}, gap: 'var(--spacing-4)'},
  offer: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minHeight: {default: 252, [PHONE]: 300}, padding: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-5)'}, borderRadius: 'var(--radius-container)', overflow: 'hidden'},
  offerTitle: {margin: 0, fontSize: {default: 30, [PHONE]: 26}, lineHeight: {default: '34px', [PHONE]: '30px'}, fontWeight: 700, letterSpacing: '-0.024em', maxWidth: 260, textWrap: 'balance'},
  offerNote: {margin: 0, marginBlockStart: 8, maxWidth: {default: 270, [PHONE]: 220}},
  offerEnd: {marginBlockStart: 'auto', paddingBlockStart: 'var(--spacing-4)'},
  offerArt: {position: 'absolute', insetInlineEnd: {default: 12, [PHONE]: -34}, insetBlockEnd: {default: -26, [PHONE]: -34}, width: {default: 264, [PHONE]: 210}, height: {default: 264, [PHONE]: 210}},

  facts: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [COMPACT]: 'repeat(2, minmax(0, 1fr))'}, columnGap: 'var(--spacing-6)', rowGap: 'var(--spacing-6)', paddingBlockStart: 'var(--spacing-6)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- bag ----
  bag: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', paddingBlockStart: 'var(--spacing-4)'},
  shipTrack: {height: 6, marginBlockStart: 8, borderRadius: 3, backgroundColor: 'var(--cs-tile)', overflow: 'hidden'},
  shipFill: {height: '100%', borderRadius: 3, backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  line: {display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center'},
  lineArt: {width: 72, height: 72, padding: 6, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--cs-tile)'},
  qty: {display: 'inline-flex', alignItems: 'center', gap: 4, marginInlineStart: -6, fontVariantNumeric: 'tabular-nums'},
  qtyValue: {minWidth: 20, textAlign: 'center'},
  codeRow: {display: 'flex', alignItems: 'flex-end', gap: 'var(--spacing-2)'},
  codeField: {flexGrow: 1},
  totals: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 8, margin: 0, paddingBlockStart: 'var(--spacing-4)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  total: {margin: 0, textAlign: 'end'},
  totalBig: {fontSize: 18, fontWeight: 650},

  // ---- phone menu ----
  menuList: {listStyle: 'none', margin: 0, padding: 0, paddingBlockStart: 'var(--spacing-2)'},
  menuRow: {display: 'flex', alignItems: 'center', gap: 14, width: '100%', minHeight: 64, fontSize: 18, fontWeight: 600, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  menuSub: {minHeight: 50, fontSize: 16, fontWeight: 500},
  menuTitle: {marginBlockStart: 'var(--spacing-5)', fontSize: 13, color: 'var(--color-text-secondary)'},
  menuArt: {width: 44, height: 44, borderRadius: 'var(--radius-element)', padding: 4},
  grow: {marginInlineEnd: 'auto'},
});

// ============= ILLUSTRATIONS =============

const DRAWINGS: Record<Kind, (a: string, b: string, c: string) => ReactNode> = {
  pack: (a, b, c) => (
    <>
      <path d="M47 27c0-15 26-15 26 0" fill="none" stroke={b} strokeWidth="5" />
      <rect x="21" y="66" width="16" height="33" rx="8" fill={b} />
      <rect x="83" y="66" width="16" height="33" rx="8" fill={b} />
      <path d="M29 50c0-18 12-27 31-27s31 9 31 27v42c0 9-6 14-14 14H43c-8 0-14-5-14-14z" fill={a} />
      <path d="M27 48c0-17 12-26 33-26s33 9 33 26v8c-20 7-46 7-66 0z" fill={b} />
      <path d="M38 74h44v18c0 5-3 8-8 8H46c-5 0-8-3-8-8z" fill={b} opacity="0.62" />
      <path d="M44 54v18M76 54v18" stroke={c} strokeWidth="4" strokeLinecap="round" />
      <path d="M46 80h28" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  tent: (a, b, c) => (
    <>
      <path d="M57 26 63 14M63 26 57 14" stroke={b} strokeWidth="3" strokeLinecap="round" />
      <path d="M60 24 112 98H60z" fill={b} />
      <path d="M60 24 8 98h72z" fill={a} />
      <path d="M52 50 62 98H28z" fill={c} />
      <path d="M52 50 28 98h-6L51 47z" fill={b} />
      <path d="M8 98 2 102M112 98l6 4" stroke={b} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  bag: (a, b, c) => (
    <>
      <path d="M60 10c21 0 30 17 27 38l-9 52c-1 6-8 9-18 9s-17-3-18-9l-9-52C30 27 39 10 60 10z" fill={a} />
      <path d="M37 66c14 5 32 5 46 0M40 83c12 4 28 4 40 0M35 49c5 3 10 4 15 5M85 49c-5 3-10 4-15 5" fill="none" stroke={b} strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="60" cy="33" rx="16" ry="17" fill={b} />
      <path d="M49 38c3-12 19-12 22 0 0 8-22 8-22 0z" fill={c} />
      <path d="M74 44c4 12 2 30-2 44" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  jacket: (a, b, c) => (
    <>
      <path d="M41 32 26 41 13 86c-1 4 1 7 5 8l8 2c4 1 6-1 7-5l6-21v32c0 3 2 5 5 5h32c3 0 5-2 5-5V70l6 21c1 4 3 6 7 5l8-2c4-1 6-4 5-8L94 41 79 32z" fill={a} />
      <path d="M41 32C39 12 50 8 60 8s21 4 19 24c-6 10-32 10-38 0z" fill={b} />
      <path d="M49 30c0-9 4-13 11-13s11 4 11 13c-4 6-18 6-22 0z" fill={c} opacity="0.9" />
      <path d="M60 39v68" stroke={c} strokeWidth="2.5" />
      <path d="m46 80 7-9M74 80l-7-9" stroke={b} strokeWidth="3" strokeLinecap="round" />
      <path d="M39 100h42" stroke={b} strokeWidth="4" />
    </>
  ),
  boot: (a, b, c) => (
    <>
      <path d="M36 20h32l2 34c3 9 14 11 25 15 9 3 13 9 13 18v5H30V56z" fill={a} />
      <path d="M34 14h36c2 0 3 1 3 3v9H33v-9c0-2-1-3 1-3z" fill={b} />
      <path d="M84 65c13 4 24 9 24 22v5H80c-3-9-2-19 4-27z" fill={b} opacity="0.55" />
      <path d="M30 78c10 0 14 6 14 14H30z" fill={b} opacity="0.55" />
      <path d="M26 91h84v6c0 5-3 8-8 8h-6l-3-3h-8l-3 3h-8l-3-3h-8l-3 3H34c-5 0-8-3-8-8z" fill={b} />
      <path d="m56 36 14-3M57 46l15-3M61 56l14-5M68 65l12-7" stroke={c} strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  stove: (a, b, c) => (
    <>
      <path d="M60 46C46 38 50 26 60 12c10 14 14 26 0 34z" fill={c} />
      <path d="M60 46c-6-4-5-11 0-18 5 7 6 14 0 18z" fill={a} />
      <path d="M34 40h8l6 14M86 40h-8l-6 14" fill="none" stroke={b} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="44" y="50" width="32" height="7" rx="3.5" fill={b} />
      <rect x="55" y="56" width="10" height="14" fill={b} />
      <path d="M65 63h15" stroke={b} strokeWidth="4" strokeLinecap="round" />
      <path d="M34 84c0-9 10-15 26-15s26 6 26 15v17c0 5-3 8-8 8H42c-5 0-8-3-8-8z" fill={a} />
      <path d="M34 88h52v10H34z" fill={c} opacity="0.85" />
    </>
  ),
  lamp: (a, b, c) => (
    <>
      <path d="M22 58C14 24 40 16 60 16s46 8 38 42" fill="none" stroke={a} strokeWidth="11" strokeLinecap="round" />
      <path d="M22 58C14 24 40 16 60 16s46 8 38 42" fill="none" stroke={b} strokeWidth="2" strokeDasharray="7 7" opacity="0.55" />
      <path d="M28 56h64c6 0 9 4 9 9v18c0 8-5 13-13 13H32c-8 0-13-5-13-13V65c0-5 3-9 9-9z" fill={b} />
      <circle cx="60" cy="76" r="14" fill={c} />
      <circle cx="60" cy="76" r="6.5" fill="#FFFFFF" opacity="0.75" />
      <circle cx="88" cy="70" r="4" fill={a} />
      <circle cx="33" cy="76" r="6" fill={c} opacity="0.4" />
    </>
  ),
  bottle: (a, b, c) => (
    <>
      <path d="M50 16c0-10 20-10 20 0" fill="none" stroke={b} strokeWidth="5" />
      <rect x="45" y="15" width="30" height="15" rx="4" fill={b} />
      <path d="M46 32h28c8 4 12 11 12 19v48c0 6-4 10-10 10H44c-6 0-10-4-10-10V51c0-8 4-15 12-19z" fill={a} />
      <path d="M34 63h52v22H34z" fill={c} />
      <path d="m46 80 8-11 6 7 4-5 9 9z" fill={b} />
      <path d="M42 50c1-5 4-8 7-10" stroke={c} strokeWidth="3.4" strokeLinecap="round" fill="none" />
    </>
  ),
  mug: (a, b, c) => (
    <>
      <path d="M80 52c22-4 24 34-1 32" fill="none" stroke={b} strokeWidth="8" />
      <path d="M26 42h58v46c0 9-5 14-14 14H40c-9 0-14-5-14-14z" fill={a} />
      <ellipse cx="55" cy="42" rx="29" ry="8" fill={c} />
      <ellipse cx="55" cy="43" rx="23" ry="5" fill={b} />
      <path d="M45 27c-5-6 5-9 0-16M63 27c-5-6 5-9 0-16" fill="none" stroke={b} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
      <path d="m38 82 10-14 7 9 5-6 11 11z" fill={c} opacity="0.9" />
    </>
  ),
};

function Art({product, xstyle}: {product: Product; xstyle?: stylex.StyleXStyles}) {
  const [a, b, c] = product.ink;
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" {...stylex.props(xstyle)}>
      {DRAWINGS[product.kind](a, b, c)}
    </svg>
  );
}

/** Three stacked stones. */
function CairnMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" fill="var(--color-accent)">
      <path d="M11 4.6c2.8-1.5 7-1 8 1.2.8 2-1.6 3.4-4.6 3.4-3.2 0-5.8-3-3.4-4.600z" />
      <path d="M7.200 12.600c3.600-2.300 13-2.200 15.200.4 1.900 2.400-1.900 4.300-7.400 4.300-5.800 0-11-2.400-7.800-4.700z" />
      <path d="M3.600 21.700c4.200-3 18.600-3 22.400 0 3 2.500-2 5.100-11 5.100S.4 24 3.600 21.700z" />
    </svg>
  );
}

/** Dusk in the mountains with one lit tent. A picture, so it looks the same in both themes. */
function HeroScene() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const stars = [[610, 60], [700, 110], [770, 44], [842, 92], [930, 36], [1010, 96], [1080, 52], [1160, 118], [1236, 40], [1330, 84], [1392, 30], [560, 130], [890, 150], [1290, 150]];
  const pines = [[640, 1], [676, 0.76], [716, 1.16], [752, 0.7], [1296, 1.24], [1340, 0.9], [1378, 1.42], [1420, 1.06]];
  return (
    <svg viewBox={isPhone ? '756 0 400 456' : '0 0 1440 456'} preserveAspectRatio="xMaxYMax slice" aria-hidden="true" {...stylex.props(s.heroArt)}>
      <defs>
        <linearGradient id="cs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1A2747" />
          <stop offset="0.5" stopColor="#4B4A78" />
          <stop offset="0.8" stopColor="#D0796A" />
          <stop offset="1" stopColor="#F2B27A" />
        </linearGradient>
        <radialGradient id="cs-glow">
          <stop offset="0" stopColor="#FFD98C" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFD98C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cs-tent" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F19A48" />
          <stop offset="1" stopColor="#FFD37F" />
        </linearGradient>
      </defs>
      <rect width="1440" height="456" fill="url(#cs-sky)" />
      {stars.filter(([x, y]) => !isPhone || y < 60 || x > 1010).map(([x, y], index) => (
        <circle key={x} cx={x} cy={y} r={index % 3 === 0 ? 1.8 : 1.100} fill="#FFF3DA" opacity={index % 2 === 0 ? 0.9 : 0.6} />
      ))}
      <circle cx="1112" cy="150" r="30" fill="#FFE9C2" />
      <path d="M0 330 150 262l90 40 170-110 120 84 96-54 150 96 128-134 88 66 116-120 160 144 92-58 100 74v202H0z" fill="#6A5B86" />
      <path d="m1108 130 88 79-40-6-28-26-22 24-38-8z" fill="#E9B9A4" opacity="0.85" />
      {!isPhone && <path d="m904 184 88 66-34 6-30-22-22 14-30-8z" fill="#E9B9A4" opacity="0.85" />}
      <path d="M0 372c130-44 220-60 330-40s190 40 300 10 200-66 330-40 250 60 480 0v154H0z" fill="#3D4468" />
      <path d="M0 404c180-34 330-30 500-12s300 26 470 0 300-34 470-8v72H0z" fill="#25344A" />
      <ellipse cx="1010" cy="392" rx="210" ry="84" fill="url(#cs-glow)" />
      <path d="M1010 306 1096 408H1010z" fill="#B9602B" />
      <path d="M1010 306 918 408h122z" fill="url(#cs-tent)" />
      <path d="M998 342 1014 408h-48z" fill="#FFF0C4" />
      <path d="m1005 306 9-13M1015 306l-9-13" stroke="#7A3E1E" strokeWidth="3" strokeLinecap="round" />
      <path d="M978 408c0-10 3-15 7-15s7 5 7 15z" fill="#6B3B2A" />
      <circle cx="985" cy="388" r="5" fill="#6B3B2A" />
      {pines.map(([x, scale]) => (
        <g key={x} transform={\`translate(\${x} 414) scale(\${scale})\`} fill="#16241F">
          <path d="M0-112 16-78H8l14 30h-8l16 34H-30l16-34h-8l14-30h-8z" />
          <rect x="-3" y="-16" width="6" height="18" />
        </g>
      ))}
      <path d="M0 424c240-20 520-22 760-10s480 8 680-8v50H0z" fill="#16241F" />
    </svg>
  );
}

// ============= SMALL PARTS =============

function Highlight({text, query}: {text: string; query: string}) {
  const word = query.trim().split(/\\s+/)[0] ?? '';
  const at = word === '' ? -1 : text.toLowerCase().indexOf(word.toLowerCase());
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark {...stylex.props(s.mark)}>{text.slice(at, at + word.length)}</mark>
      {text.slice(at + word.length)}
    </>
  );
}

function Price({product}: {product: Product}) {
  return (
    <span {...stylex.props(s.prices)}>
      <span {...stylex.props(product.was != null && s.sale)}>{money(product.cents)}</span>
      {product.was != null && <s {...stylex.props(s.struck)}>{money(product.was)}</s>}
    </span>
  );
}

function ProductTile({product, isMini = false, onAdd}: {product: Product; isMini?: boolean; onAdd: (id: string) => void}) {
  return (
    <div {...stylex.props(s.product)}>
      <div {...stylex.props(s.productArt, isMini && s.miniArt)}>
        <Art product={product} xstyle={isMini ? sizes.mini : sizes.full} />
        <span {...stylex.props(s.add)}>
          <IconButton size={isMini ? 'sm' : 'md'} variant="primary" label={\`Add \${product.name} to bag\`} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onAdd(product.id)} />
        </span>
      </div>
      <div {...stylex.props(s.productName)}>{product.name}</div>
      {!isMini && <div {...stylex.props(s.quiet, s.small)}>{product.note}</div>}
      <Price product={product} />
    </div>
  );
}

const sizes = stylex.create({
  full: {width: {default: 156, [PHONE]: 116}, height: {default: 156, [PHONE]: 116}},
  mini: {width: 92, height: 92},
});

function NoticeBar({onCode}: {onCode: (code: string) => void}) {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const isMoving = !isPaused && !isHeld && !isStill;
  useEffect(() => {
    if (!isMoving) return;
    const timer = setInterval(() => setIndex(current => (current + 1) % NOTICES.length), 7000);
    return () => clearInterval(timer);
  }, [isMoving]);
  const turn = (by: number) => setIndex(current => (current + by + NOTICES.length) % NOTICES.length);
  const notice = NOTICES[index];
  const code = notice.code;
  return (
    <section aria-label="Offers" onPointerEnter={() => setIsHeld(true)} onPointerLeave={() => setIsHeld(false)} onFocus={() => setIsHeld(true)} onBlur={() => setIsHeld(false)} {...stylex.props(s.notices)}>
      <div {...stylex.props(s.wrap, s.noticeRow)}>
        <button type="button" aria-label="Previous offer" onClick={() => turn(-1)} {...stylex.props(s.plain, s.noticeButton)}>
          <Icon icon={ChevronLeftIcon} size="xsm" color="inherit" />
        </button>
        <span aria-live={isMoving ? 'off' : 'polite'} {...stylex.props(s.noticeText)}>
          {notice.text}
          {code != null && (
            <button type="button" onClick={() => onCode(code)} {...stylex.props(s.plain, s.noticeUse)}>
              Use it
            </button>
          )}
        </span>
        <button type="button" aria-label="Next offer" onClick={() => turn(1)} {...stylex.props(s.plain, s.noticeButton)}>
          <Icon icon={ChevronRightIcon} size="xsm" color="inherit" />
        </button>
        {!isStill && (
          <button type="button" aria-label={isPaused ? 'Play offers' : 'Pause offers'} onClick={() => setIsPaused(!isPaused)} {...stylex.props(s.plain, s.noticeButton)}>
            <Icon icon={isPaused ? PlayIcon : PauseIcon} size="xsm" color="inherit" />
          </button>
        )}
      </div>
    </section>
  );
}

// ============= MENU SHEETS =============

interface MenuProps {
  category: Category;
  onView: (view: View) => void;
  onAdd: (id: string) => void;
}

function CategorySheet({category, onView, onAdd}: MenuProps) {
  const types = typesOf(category.id);
  const links = (title: string, items: {label: string; view: View}[]) => (
    <div>
      <h3 {...stylex.props(s.sheetTitle)}>{title}</h3>
      <ul {...stylex.props(s.sheetList)}>
        {items.map(({label, view}) => (
          <li key={label}>
            <button type="button" onClick={() => onView(view)} {...stylex.props(s.plain, s.sheetLink)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div {...stylex.props(s.wrap, s.sheetGrid)}>
      {links(category.name, [...types.map(type => ({label: type, view: {category: category.id, type}})), {label: \`All \${category.name.toLowerCase()}\`, view: {category: category.id}}])}
      {links('Made for', tripsOf(category.id).map(trip => ({label: trip, view: {category: category.id, trip}})))}
      <div>
        <h3 {...stylex.props(s.sheetTitle)}>Best sellers</h3>
        <div {...stylex.props(s.minis)}>
          {category.best.map(id => (
            <ProductTile key={id} product={productOf(id)} isMini onAdd={onAdd} />
          ))}
        </div>
      </div>
      <div {...stylex.props(s.pitch)} style={{backgroundColor: category.tint}}>
        <p {...stylex.props(s.pitchText)}>{category.pitch}</p>
        <Art product={productOf(category.hero)} xstyle={s.pitchArt} />
        <Button variant="primary" label={category.pitchAction} style={{position: 'relative'}} onClick={() => onView({category: category.id, type: category.pitchType})} />
      </div>
    </div>
  );
}

const HINTS = ['Tents', 'Winter', 'Rain jacket', 'Bottle'];

function SearchSheet({query, onQuery, onAdd}: {query: string; onQuery: (query: string) => void; onAdd: (id: string) => void}) {
  const found = searchProducts(query);
  const isEmpty = query.trim() === '';
  const shown = isEmpty ? CATEGORIES.map(category => productOf(category.best[0])).slice(0, 3) : found;
  return (
    <div {...stylex.props(s.wrap, s.results)}>
      <div aria-live="polite" {...stylex.props(s.resultHead)}>
        {isEmpty ? (
          <>
            <span {...stylex.props(s.quiet)}>Try</span>
            {HINTS.map(hint => (
              <button key={hint} type="button" onClick={() => onQuery(hint)} {...stylex.props(s.plain, s.hint)}>
                {hint}
              </button>
            ))}
          </>
        ) : (
          found.length > 0 && <span {...stylex.props(s.quiet)}>{found.length === 1 ? '1 match' : \`\${found.length} matches\`}</span>
        )}
      </div>
      {!isEmpty && found.length === 0 ? (
        <EmptyState isCompact title={\`Nothing matches “\${query.trim()}”\`} description="Try a kind of gear, like tent, or a trip, like winter." actions={<Button label="Clear search" onClick={() => onQuery('')} />} />
      ) : (
        <div {...stylex.props(s.resultGrid)}>
          {shown.map(product => (
            <div key={product.id} {...stylex.props(s.result)}>
              <Art product={product} xstyle={s.resultArt} />
              <div>
                <div {...stylex.props(s.strong)}>
                  <Highlight text={product.name} query={query} />
                </div>
                <div {...stylex.props(s.quiet, s.small)}>
                  <Highlight text={product.type} query={query} />
                </div>
                <Price product={product} />
              </div>
              <Button size="sm" label={\`Add \${product.name} to bag\`} onClick={() => onAdd(product.id)}>
                Add
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============= PHONE MENU =============

function PhoneMenu({onView, onClose}: {onView: (view: View) => void; onClose: () => void}) {
  const [openId, setOpenId] = useState<CategoryId | null>(null);
  const category = openId == null ? null : categoryOf(openId);
  if (category == null) {
    return (
      <>
        <DrawerHeader title="Shop" onOpenChange={onClose} style={{margin: '-20px -20px 0'}} />
        <ul {...stylex.props(s.menuList)}>
          {CATEGORIES.map(item => (
            <li key={item.id}>
              <button type="button" onClick={() => setOpenId(item.id)} {...stylex.props(s.plain, s.menuRow)}>
                <span {...stylex.props(s.menuArt)} style={{backgroundColor: item.tint}}>
                  <Art product={productOf(item.hero)} />
                </span>
                <span {...stylex.props(s.grow)}>{item.name}</span>
                <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  }
  const row = (label: string, view: View) => (
    <li key={label}>
      <button type="button" onClick={() => onView(view)} {...stylex.props(s.plain, s.menuRow, s.menuSub)}>
        {label}
      </button>
    </li>
  );
  return (
    <>
      <DrawerHeader
        title={category.name}
        onOpenChange={onClose}
        startContent={<IconButton variant="ghost" label="Back to all categories" icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={() => setOpenId(null)} />}
        style={{margin: '-20px -20px 0'}}
      />
      <ul {...stylex.props(s.menuList)}>
        {row(\`All \${category.name.toLowerCase()}\`, {category: category.id})}
        {typesOf(category.id).map(type => row(type, {category: category.id, type}))}
      </ul>
      <div {...stylex.props(s.menuTitle)}>Made for</div>
      <ul {...stylex.props(s.menuList)}>{tripsOf(category.id).map(trip => row(trip, {category: category.id, trip}))}</ul>
    </>
  );
}

// ============= BAG =============

type Lines = Record<string, number>;

interface BagProps {
  lines: Lines;
  offer: Offer | null;
  onQty: (id: string, qty: number) => void;
  onCode: (code: string) => boolean;
  onClearCode: () => void;
  onClose: () => void;
  onCheckout: () => void;
}

function BagView({lines, offer, onQty, onCode, onClearCode, onClose, onCheckout}: BagProps) {
  const [draft, setDraft] = useState('');
  const [isBad, setIsBad] = useState(false);
  const items = Object.entries(lines).map(([id, qty]) => ({product: productOf(id), qty}));
  const subtotal = items.reduce((sum, {product, qty}) => sum + product.cents * qty, 0);
  const covered = offer == null ? 0 : items.filter(({product}) => product.category === offer.category).reduce((sum, {product, qty}) => sum + product.cents * qty, 0);
  const discount = offer == null ? 0 : Math.round((covered * offer.percent) / 100);
  const due = subtotal - discount;
  const isFree = due >= FREE_SHIPPING;
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const apply = () => {
    const isFine = onCode(draft.trim().toUpperCase());
    setIsBad(!isFine);
    if (isFine) setDraft('');
  };
  return (
    <>
      <DrawerHeader title={count === 0 ? 'Your bag' : \`Your bag, \${count}\`} onOpenChange={onClose} style={{margin: '-20px -20px 0'}} />
      {items.length === 0 ? (
        <EmptyState title="Your bag is empty" description="Add something from the shop and it will wait here." actions={<Button label="Keep looking" onClick={onClose} />} />
      ) : (
        <div {...stylex.props(s.bag)}>
          <div>
            <span {...stylex.props(s.num)}>{isFree ? 'You get free shipping' : \`\${money(FREE_SHIPPING - due)} more for free shipping\`}</span>
            <div role="progressbar" aria-label="Free shipping" aria-valuenow={Math.min(100, Math.round((due / FREE_SHIPPING) * 100))} {...stylex.props(s.shipTrack)}>
              <div {...stylex.props(s.shipFill)} style={{width: \`\${Math.min(100, (due / FREE_SHIPPING) * 100)}%\`}} />
            </div>
          </div>
          {items.map(({product, qty}) => (
            <div key={product.id} {...stylex.props(s.line)}>
              <Art product={product} xstyle={s.lineArt} />
              <div>
                <div {...stylex.props(s.strong)}>{product.name}</div>
                <div {...stylex.props(s.qty)}>
                  <IconButton size="sm" variant="ghost" label={qty === 1 ? \`Remove \${product.name}\` : \`One less \${product.name}\`} icon={<Icon icon={qty === 1 ? XIcon : MinusIcon} size="sm" color="inherit" />} onClick={() => onQty(product.id, qty - 1)} />
                  <span {...stylex.props(s.qtyValue)}>{qty}</span>
                  <IconButton size="sm" variant="ghost" label={\`One more \${product.name}\`} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onQty(product.id, qty + 1)} />
                </div>
              </div>
              <span {...stylex.props(s.num)}>{money(product.cents * qty)}</span>
            </div>
          ))}
          <div {...stylex.props(s.codeRow)}>
            <div {...stylex.props(s.codeField)}>
              <TextInput label="Offer code" value={draft} placeholder="RIDGE20" onChange={value => { setDraft(value); setIsBad(false); }} onEnter={apply} status={isBad ? {type: 'error', message: 'That code is not one of ours'} : undefined} statusVariant="detached" />
            </div>
            <Button label="Apply" isDisabled={draft.trim() === ''} onClick={apply} />
          </div>
          <dl {...stylex.props(s.totals)}>
            <dt {...stylex.props(s.quiet)}>Subtotal</dt>
            <dd {...stylex.props(s.total)}>{money(subtotal)}</dd>
            {offer != null && (
              <>
                <dt {...stylex.props(s.quiet)}>
                  {offer.code}, {offer.percent}% off {categoryOf(offer.category).name.toLowerCase()}{' '}
                  <button type="button" onClick={onClearCode} aria-label={\`Remove \${offer.code}\`} {...stylex.props(s.plain, s.strong)}>
                    Remove
                  </button>
                </dt>
                <dd {...stylex.props(s.total)}>{discount === 0 ? 'Nothing to discount' : \`−\${money(discount)}\`}</dd>
              </>
            )}
            <dt {...stylex.props(s.quiet)}>Shipping</dt>
            <dd {...stylex.props(s.total)}>{isFree ? 'Free' : money(SHIPPING)}</dd>
            <dt {...stylex.props(s.totalBig)}>Total</dt>
            <dd {...stylex.props(s.total, s.totalBig)}>{money(due + (isFree ? 0 : SHIPPING))}</dd>
          </dl>
          <Button variant="primary" size="lg" width="100%" label="Check out" onClick={onCheckout} />
        </div>
      )}
    </>
  );
}

// ============= PAGE =============

type Sheet = CategoryId | 'search' | null;

const FACTS = [
  {title: 'Free shipping over $99', text: 'In stock orders leave the same day.'},
  {title: 'Returns for a year', text: 'Muddy is fine. Send it back anyway.'},
  {title: 'Repairs for life', text: 'Zips, buckles, and seams, at cost.'},
  {title: 'Four shops', text: 'Bend, Boulder, Asheville, and Bellingham.'},
];

export default function StorefrontPromoNavigation() {
  const showToast = useToast();
  const isWide = useMediaQuery('(min-width: 1000px)');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View | null>(null);
  const [lines, setLines] = useState<Lines>({wisp: 1});
  const [offer, setOffer] = useState<Offer | null>(null);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Waits a moment so passing over the bar does not flash menus.
  const later = (next: Sheet, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSheet(next), delay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const count = Object.values(lines).reduce((sum, qty) => sum + qty, 0);
  const isFiltered = view != null;
  const shelf = view == null ? FEATURED : PRODUCTS.filter(product => matchesView(product, view));

  const showView = (next: View) => {
    clearTimeout(timer.current);
    setSheet(null);
    setIsMenuOpen(false);
    setQuery('');
    setView(next);
    requestAnimationFrame(() => shelfRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'}));
  };
  const setQty = (id: string, qty: number) =>
    setLines(current => {
      const next = {...current, [id]: qty};
      if (qty <= 0) delete next[id];
      return next;
    });
  const add = (id: string) => {
    setLines(current => ({...current, [id]: (current[id] ?? 0) + 1}));
    const dismiss = showToast({
      body: \`\${productOf(id).name} is in your bag\`,
      uniqueID: 'bag',
      endContent: <Button size="sm" variant="ghost" label="View bag" onClick={() => { dismiss(); setSheet(null); setIsBagOpen(true); }} />,
    });
  };
  const applyCode = (code: string): boolean => {
    const next = OFFERS[code];
    if (next == null) return false;
    setOffer(next);
    showToast({body: \`\${next.percent}% off \${categoryOf(next.category).name.toLowerCase()} is on your bag\`, uniqueID: 'code'});
    return true;
  };

  const search = (
    <TextInput
      label="Search the shop"
      isLabelHidden
      startIcon={SearchIcon}
      placeholder="Search the shop"
      autoComplete="off"
      hasClear
      value={query}
      onChange={value => {
        setQuery(value);
        setSheet('search');
      }}
      onFocus={() => {
        clearTimeout(timer.current);
        setSheet('search');
      }}
      width="100%"
    />
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} style={{position: 'relative', zIndex: 5, overflow: 'visible'}}>
            <NoticeBar onCode={applyCode} />
            <div
              ref={barRef}
              onPointerLeave={event => {
                if (event.pointerType === 'mouse' && sheet !== 'search') later(null, 220);
              }}
              onKeyDown={event => {
                if (event.key !== 'Escape' || sheet == null) return;
                barRef.current?.querySelector<HTMLButtonElement>(\`[data-menu="\${sheet}"]\`)?.focus();
                setSheet(null);
              }}
              onBlur={event => {
                const next = event.relatedTarget;
                if (next instanceof Node && !event.currentTarget.contains(next)) setSheet(null);
              }}
              {...stylex.props(s.bar)}>
              <div {...stylex.props(s.wrap, s.barRow)}>
                {!isWide && <IconButton variant="ghost" label="Open menu" style={{marginInlineStart: -8}} icon={<Icon icon={MenuIcon} size="md" color="inherit" />} onClick={() => setIsMenuOpen(true)} />}
                <span {...stylex.props(s.brand)}>
                  <CairnMark />
                  Cairn Supply
                </span>
                <nav aria-label="Categories" {...stylex.props(s.cats)}>
                  {CATEGORIES.map(category => {
                    const isOn = sheet === category.id;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        data-menu={category.id}
                        aria-expanded={isOn}
                        onPointerEnter={event => {
                          if (event.pointerType === 'mouse') later(category.id, sheet == null ? 110 : 40);
                        }}
                        onClick={() => {
                          clearTimeout(timer.current);
                          setSheet(isOn ? null : category.id);
                        }}
                        onKeyDown={event => {
                          if (event.key !== 'ArrowDown') return;
                          event.preventDefault();
                          setSheet(category.id);
                          requestAnimationFrame(() => sheetRef.current?.querySelector('button')?.focus());
                        }}
                        {...stylex.props(s.plain, s.cat, isOn && s.catOn)}>
                        {category.name}
                      </button>
                    );
                  })}
                </nav>
                {isWide && <div {...stylex.props(s.searchBox)}>{search}</div>}
                <Button variant="ghost" label={\`Bag, \${count}\`} style={{marginInlineEnd: -12}} icon={<Icon icon={ShoppingBagIcon} size="md" color="inherit" />} onClick={() => { setSheet(null); setIsBagOpen(true); }}>
                  <span {...stylex.props(s.bagCount)}>{count}</span>
                </Button>
              </div>
              {!isWide && <div {...stylex.props(s.wrap, s.searchRow)}>{search}</div>}
              {sheet != null && (
                <div ref={sheetRef} role="region" aria-label={sheet === 'search' ? 'Search results' : \`\${categoryOf(sheet).name} menu\`} key={sheet === 'search' ? 'search' : 'menu'} onPointerEnter={() => clearTimeout(timer.current)} {...stylex.props(s.sheet)}>
                  {sheet === 'search' ? <SearchSheet query={query} onQuery={setQuery} onAdd={add} /> : <CategorySheet category={categoryOf(sheet)} onView={showView} onAdd={add} />}
                </div>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <section aria-label="Shelter sale" {...stylex.props(s.hero)}>
              <HeroScene />
              <div {...stylex.props(s.wrap, s.heroText)}>
                <h1 {...stylex.props(s.heroTitle)}>30% off a night outside</h1>
                <p {...stylex.props(s.heroNote)}>Every tent and sleeping bag, through Sunday, October 4.</p>
                <button type="button" onClick={() => showView({category: 'shelter'})} {...stylex.props(s.plain, s.heroButton)}>
                  Shop the sale
                </button>
              </div>
            </section>

            <div {...stylex.props(s.wrap, s.sections)}>
              <section aria-label="Categories" {...stylex.props(s.tiles)}>
                {CATEGORIES.map((category, index) => (
                  <button key={category.id} type="button" onClick={() => showView({category: category.id})} style={{backgroundColor: category.tint}} {...stylex.props(stylex.defaultMarker(), s.plain, s.tile, index < 3 ? s.tileHalf : s.tileThird)}>
                    <Art product={productOf(category.hero)} xstyle={s.tileArt} />
                    <span {...stylex.props(s.tileName)}>{category.name}</span>
                  </button>
                ))}
              </section>

              <section aria-labelledby="shelf-title">
                <div ref={shelfRef} {...stylex.props(s.shelfHead)}>
                  <h2 id="shelf-title" {...stylex.props(s.title)}>
                    {view == null ? 'Packed most this fall' : shelfTitle(view)}
                  </h2>
                  <span aria-live="polite" {...stylex.props(s.quiet, s.num, s.grow)}>
                    {isFiltered && (shelf.length === 1 ? '1 item' : \`\${shelf.length} items\`)}
                  </span>
                  <Button label={isFiltered ? 'Clear' : \`See all \${PRODUCTS.length}\`} onClick={() => setView(isFiltered ? null : {})} />
                </div>
                <div {...stylex.props(s.grid)}>
                  {shelf.map(product => (
                    <ProductTile key={product.id} product={product} onAdd={add} />
                  ))}
                </div>
              </section>

              <section aria-label="Offer codes" {...stylex.props(s.offers)}>
                {[
                  {code: 'RIDGE20', title: '20% off any pack', text: 'Day packs to big haulers.', art: 'moraine65', category: 'packs' as const},
                  {code: 'LAYER15', title: '15% off rain and warm layers', text: 'Shells, hoodies, and parkas.', art: 'hearth', category: 'clothing' as const},
                ].map(item => {
                  const isOn = offer?.code === item.code;
                  return (
                    <div key={item.code} {...stylex.props(s.offer)} style={{backgroundColor: categoryOf(item.category).tint}}>
                      <h2 {...stylex.props(s.offerTitle)}>{item.title}</h2>
                      <p {...stylex.props(s.offerNote)}>
                        {item.text} Code {item.code}.
                      </p>
                      <Art product={productOf(item.art)} xstyle={s.offerArt} />
                      <div {...stylex.props(s.offerEnd)}>
                        <Button size="lg" variant="primary" label={isOn ? \`See \${categoryOf(item.category).name.toLowerCase()}\` : \`Use \${item.code}\`} style={{position: 'relative'}} onClick={() => (isOn ? showView({category: item.category}) : applyCode(item.code))} />
                      </div>
                    </div>
                  );
                })}
              </section>

              <section aria-label="How we work" {...stylex.props(s.facts)}>
                {FACTS.map(fact => (
                  <div key={fact.title}>
                    <div {...stylex.props(s.strong)}>{fact.title}</div>
                    <div {...stylex.props(s.quiet)}>{fact.text}</div>
                  </div>
                ))}
              </section>
            </div>
          </LayoutContent>
        }
      />
      {sheet != null && <div aria-hidden="true" onPointerDown={() => setSheet(null)} {...stylex.props(s.scrim)} />}

      <Drawer isOpen={isMenuOpen} onOpenChange={setIsMenuOpen} side="start" width={360} experimental={{isFullWidthOnMobile: true}} padding={5} label="Shop menu">
        {isMenuOpen && <PhoneMenu onView={showView} onClose={() => setIsMenuOpen(false)} />}
      </Drawer>
      <Drawer isOpen={isBagOpen} onOpenChange={setIsBagOpen} width={420} experimental={{isFullWidthOnMobile: true}} padding={5} label="Your bag">
        <BagView
          lines={lines}
          offer={offer}
          onQty={setQty}
          onCode={applyCode}
          onClearCode={() => setOffer(null)}
          onClose={() => setIsBagOpen(false)}
          onCheckout={() => {
            const before = {lines, offer};
            setLines({});
            setOffer(null);
            setIsBagOpen(false);
            const dismiss = showToast({
              body: 'Order placed. We will email you when it ships.',
              uniqueID: 'order',
              endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { setLines(before.lines); setOffer(before.offer); dismiss(); }} />,
            });
          }}
        />
      </Drawer>
    </div>
  );
}
`;export{e as default};