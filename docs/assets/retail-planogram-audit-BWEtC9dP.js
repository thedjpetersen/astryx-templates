var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Planogram Audit — someone walks an aisle with a tablet, sees where the shelf
 * does not match the plan, and fixes it on the spot.
 *
 * Frame: LayoutHeader (mark, store, finish) | LayoutContent: score, problem
 * filters, three shelf bays drawn to scale | LayoutPanel end 368: the picked
 * spot, then everything left to fix.
 *
 * Every spot is a button whose width is its share of the shelf. Missing
 * facings are drawn as gaps. Counting facings, swapping what is there, filling
 * from the back room, or printing a tag changes the drawing, the bay scores,
 * the list, and what the gaps cost each day.
 *
 * Responsive contract:
 * - >=1080px: three bays across, panel docked.
 * - 700-1079px: bays scroll as a column of full-width shelves, spot opens in a
 *   Drawer.
 * - <700px: one bay at a time with a switch above it. Nothing pans sideways.
 *
 * Container policy: shelves are the page; bordered bays, plain rows in the
 * panel.
 *
 * Fixture policy: thirty seven spots with fixed counts, prices, and sales
 * rates, drawn as inline SVG. No clocks or randomness.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {useToast} from '@astryxdesign/core/Toast';
import {CheckIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

type Shape = 'box' | 'bag' | 'jar' | 'tin' | 'carton' | 'can' | 'bottle';

interface Sku {
  name: string;
  shape: Shape;
  /** Width in shelf units and height out of 92. */
  w: number;
  h: number;
  cents: number;
  /** Sold on a normal day. */
  rate: number;
  ink: [string, string, string];
}

const SKUS: Record<string, Sku> = {
  clusters: {name: 'Oat clusters', shape: 'box', w: 2.6, h: 80, cents: 549, rate: 5, ink: ['#C9823B', '#8F5520', '#FBE7C2']},
  granola: {name: 'Almond granola', shape: 'bag', w: 2.2, h: 72, cents: 699, rate: 7, ink: ['#7E9B63', '#56713F', '#F3EFD8']},
  bran: {name: 'Bran and fig', shape: 'box', w: 2.5, h: 78, cents: 499, rate: 3, ink: ['#6E4E7E', '#4C3459', '#EFD9F2']},
  harvest: {name: 'Harvest flakes', shape: 'box', w: 2.6, h: 86, cents: 459, rate: 14, ink: ['#D9A62E', '#A87A14', '#FFF3CC']},
  cocoa: {name: 'Cocoa loops', shape: 'box', w: 2.6, h: 86, cents: 479, rate: 11, ink: ['#7A4B32', '#532F1D', '#F2CFA8']},
  rings: {name: 'Honey rings', shape: 'box', w: 2.6, h: 84, cents: 469, rate: 12, ink: ['#E0693E', '#AD4722', '#FFE2B0']},
  puffs: {name: 'Rice puffs', shape: 'box', w: 2.6, h: 84, cents: 429, rate: 6, ink: ['#4C86B8', '#32618A', '#E3F0FA']},
  oats: {name: 'Rolled oats', shape: 'tin', w: 2.4, h: 74, cents: 529, rate: 9, ink: ['#B7473F', '#87302A', '#F8E6CF']},
  grits: {name: 'Stone grits', shape: 'tin', w: 2.4, h: 70, cents: 499, rate: 3, ink: ['#5C7F79', '#3E5C57', '#F1EBD5']},
  earl: {name: 'Earl Grey', shape: 'tin', w: 1.7, h: 50, cents: 649, rate: 5, ink: ['#3F5C86', '#2A405F', '#F0DDA8']},
  green: {name: 'Green tea', shape: 'tin', w: 1.7, h: 50, cents: 649, rate: 6, ink: ['#5D9163', '#3F6A45', '#EDF3D8']},
  camomile: {name: 'Chamomile', shape: 'tin', w: 1.7, h: 50, cents: 649, rate: 4, ink: ['#D7A83F', '#A67C20', '#FFF5D6']},
  mint: {name: 'Peppermint', shape: 'tin', w: 1.7, h: 50, cents: 649, rate: 3, ink: ['#4B9C97', '#2F716D', '#DFF3EE']},
  dark: {name: 'Northside dark', shape: 'bag', w: 2.1, h: 76, cents: 1299, rate: 9, ink: ['#3C3A42', '#232228', '#E8B86A']},
  medium: {name: 'Northside medium', shape: 'bag', w: 2.1, h: 76, cents: 1299, rate: 10, ink: ['#A65A36', '#793D22', '#F7DDB8']},
  decaf: {name: 'Northside decaf', shape: 'bag', w: 2.1, h: 76, cents: 1349, rate: 4, ink: ['#5B8A9C', '#3D6371', '#E9F1F2']},
  espresso: {name: 'Corner espresso', shape: 'bag', w: 2.1, h: 72, cents: 1149, rate: 5, ink: ['#8C2F39', '#631E27', '#F3D3C4']},
  house: {name: 'Corner house', shape: 'bag', w: 2.1, h: 72, cents: 1149, rate: 7, ink: ['#C59A5B', '#94703A', '#3B2A17']},
  mocha: {name: 'Corner mocha', shape: 'bag', w: 2.1, h: 72, cents: 1149, rate: 3, ink: ['#6B5145', '#48352C', '#F0D9C6']},
  brew: {name: 'Cold brew can', shape: 'can', w: 1.15, h: 52, cents: 349, rate: 22, ink: ['#2F6F73', '#1E4C4F', '#F2E6C9']},
  instant: {name: 'Instant coffee', shape: 'jar', w: 1.7, h: 56, cents: 799, rate: 5, ink: ['#6A4530', '#C2392F', '#F6E4C8']},
  filters: {name: 'Paper filters', shape: 'box', w: 2.4, h: 58, cents: 399, rate: 6, ink: ['#E6DCC8', '#B9A986', '#7A5A34']},
  honey: {name: 'Wildflower honey', shape: 'jar', w: 1.5, h: 54, cents: 899, rate: 5, ink: ['#E0A02F', '#8A5A14', '#FFF0C9']},
  maple: {name: 'Maple syrup', shape: 'bottle', w: 1.4, h: 74, cents: 1199, rate: 6, ink: ['#8B4A24', '#3F2A1D', '#F5E2C4']},
  berry: {name: 'Strawberry jam', shape: 'jar', w: 1.5, h: 50, cents: 499, rate: 8, ink: ['#B8323F', '#E9E2D0', '#FFE9E4']},
  apricot: {name: 'Apricot jam', shape: 'jar', w: 1.5, h: 50, cents: 499, rate: 6, ink: ['#E58A3A', '#E9E2D0', '#FFF0DB']},
  smooth: {name: 'Smooth peanut butter', shape: 'jar', w: 1.8, h: 60, cents: 579, rate: 13, ink: ['#C68B4D', '#2F6CA8', '#F3EBDC']},
  crunchy: {name: 'Crunchy peanut butter', shape: 'jar', w: 1.8, h: 60, cents: 579, rate: 10, ink: ['#B57A3E', '#B5382E', '#F8E8C8']},
  almond: {name: 'Almond butter', shape: 'jar', w: 1.8, h: 56, cents: 999, rate: 4, ink: ['#A67B5B', '#4E7A55', '#F1EBDA']},
  hazel: {name: 'Hazelnut spread', shape: 'jar', w: 1.8, h: 56, cents: 629, rate: 9, ink: ['#573424', '#EFE8DA', '#D8413A']},
  orange: {name: 'Orange marmalade', shape: 'jar', w: 1.5, h: 50, cents: 549, rate: 3, ink: ['#E2772C', '#355E3B', '#FFEFD6']},
  tahini: {name: 'Tahini', shape: 'jar', w: 1.6, h: 58, cents: 749, rate: 3, ink: ['#D8C39A', '#3E3B38', '#8A3F2B']},
  clover: {name: 'Clover honey', shape: 'jar', w: 1.8, h: 62, cents: 1099, rate: 4, ink: ['#D79226', '#6B4A17', '#F6F0D6']},
  oatmilk: {name: 'Oat milk', shape: 'carton', w: 1.9, h: 84, cents: 479, rate: 16, ink: ['#E9E3D2', '#3C6E8F', '#3C6E8F']},
  almondmilk: {name: 'Almond milk', shape: 'carton', w: 1.9, h: 84, cents: 449, rate: 12, ink: ['#C8DCCB', '#4C8560', '#4C8560']},
  soymilk: {name: 'Soy milk', shape: 'carton', w: 1.9, h: 84, cents: 429, rate: 6, ink: ['#F0CDBF', '#B4573B', '#B4573B']},
};

interface Spot {
  id: string;
  bay: number;
  shelf: number;
  sku: string;
  plan: number;
  found: number;
  /** Something else is sitting here. */
  other?: string;
  isTagWrong?: boolean;
  back: number;
  isOrdered?: boolean;
}

const BAYS = ['Cereal', 'Coffee and tea', 'Spreads and milk'];

/** Bay, then shelf from the top, then spots from the left: [sku, plan, back room, changes]. */
type Entry = [string, number, number, Partial<Spot>?];
const PLAN: Entry[][][] = [
  [
    [['clusters', 2, 4], ['granola', 3, 0, {found: 0}], ['bran', 3, 5]],
    [['harvest', 4, 12, {found: 1}], ['cocoa', 3, 6]],
    [['rings', 3, 8], ['puffs', 2, 3, {isTagWrong: true}], ['clusters', 2, 4]],
    [['oats', 4, 9], ['grits', 3, 2]],
  ],
  [
    [['earl', 3, 6, {found: 1}], ['green', 3, 5], ['camomile', 3, 4], ['mint', 2, 3]],
    [['dark', 4, 7], ['medium', 3, 9], ['decaf', 2, 5, {other: 'medium'}]],
    [['espresso', 3, 4], ['house', 3, 6], ['mocha', 3, 2]],
    [['brew', 8, 24, {found: 3}], ['instant', 3, 4], ['filters', 2, 6]],
  ],
  [
    [['honey', 3, 4], ['maple', 4, 3], ['berry', 3, 8], ['apricot', 3, 9, {found: 0}]],
    [['smooth', 4, 12], ['crunchy', 4, 10, {other: 'smooth'}], ['almond', 2, 2]],
    [['hazel', 3, 6], ['orange', 3, 3], ['tahini', 2, 2], ['clover', 3, 4]],
    [['oatmilk', 4, 14], ['almondmilk', 3, 10, {isTagWrong: true}], ['soymilk', 3, 5]],
  ],
];

const SPOTS: Spot[] = PLAN.flatMap((shelves, bay) =>
  shelves.flatMap((entries, shelf) => entries.map(([sku, plan, back, change], index) => ({id: \`\${bay + 1}-\${shelf + 1}-\${index + 1}\`, bay, shelf, sku, plan, found: plan, back, ...change}))),
);

// ============= RULES AND MATH =============

type Problem = 'empty' | 'low' | 'wrong' | 'tag';

const PROBLEMS: Record<Problem, {name: string; color: string}> = {
  empty: {name: 'Empty', color: 'var(--pa-empty)'},
  low: {name: 'Low', color: 'var(--pa-low)'},
  wrong: {name: 'Wrong item', color: 'var(--pa-wrong)'},
  tag: {name: 'Wrong tag', color: 'var(--pa-tag)'},
};
const PROBLEM_IDS = Object.keys(PROBLEMS) as Problem[];

function problemOf(spot: Spot): Problem | null {
  if (spot.other != null) return 'wrong';
  if (spot.found === 0) return 'empty';
  if (spot.found < spot.plan) return 'low';
  return spot.isTagWrong === true ? 'tag' : null;
}

/** Sales missed in a day: the share of the plan that is not there. */
function lossOf(spot: Spot): number {
  const sku = SKUS[spot.sku];
  const share = spot.other != null ? 1 : Math.max(0, spot.plan - spot.found) / spot.plan;
  return Math.round(share * share * sku.rate * sku.cents);
}

const money = (cents: number) => \`$\${(cents / 100).toFixed(2)}\`;
const whole = (cents: number) => \`$\${Math.round(cents / 100)}\`;
const percent = (spots: Spot[]) => (spots.length === 0 ? 100 : Math.round((spots.filter(spot => problemOf(spot) == null).length / spots.length) * 100));
const placeOf = (spot: Spot) => \`Bay \${spot.bay + 1}, shelf \${spot.shelf + 1}\`;

function problemText(spot: Spot): string {
  const problem = problemOf(spot);
  if (problem === 'wrong') return \`\${SKUS[spot.other ?? spot.sku].name} is in its place\`;
  if (problem === 'empty') return 'Nothing on the shelf';
  if (problem === 'low') return \`\${spot.found} of \${spot.plan} on the shelf\`;
  if (problem === 'tag') return 'Price tag is out of date';
  return 'Matches the plan';
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#2550B8, #A6C0FF)',
  '--color-text-accent': 'light-dark(#2550B8, #AFC7FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C1B45)',
  '--color-accent-muted': 'light-dark(rgba(37, 80, 184, 0.08), rgba(166, 192, 255, 0.13))',
  '--color-background-body': 'light-dark(#F6F6F8, #121317)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1C21)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1C21)',
  '--color-text-secondary': 'light-dark(#5B5E69, #A6AAB6)',
  '--pa-empty': 'light-dark(#C22F3A, #FF8A8F)',
  '--pa-low': 'light-dark(#A65F00, #F0B557)',
  '--pa-wrong': 'light-dark(#7A3FB0, #CDA5F5)',
  '--pa-tag': 'light-dark(#17706F, #74D0CB)',
  '--pa-good': 'light-dark(#26784E, #7DCDA0)',
  '--pa-back': 'light-dark(#ECEDF1, #23262D)',
  '--pa-rail': 'light-dark(#D3D6DE, #383C47)',
  '--pa-paper': 'light-dark(#FFFFFF, #E9EAEE)',
} as CSSProperties;

const COMPACT = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 699px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  plain: {borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': FOCUS}},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  heading: {minWidth: 0, marginInlineEnd: 'auto'},
  title: {margin: 0, fontSize: 16, lineHeight: '20px', fontWeight: 650},

  page: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', maxWidth: 1320, marginInline: 'auto', padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'}},
  top: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 'var(--spacing-3)'},
  score: {margin: 0, fontSize: {default: 26, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '28px'}, fontWeight: 650, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  filters: {display: 'flex', flexWrap: 'wrap', gap: 6},
  filter: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingInline: 12,
    borderRadius: 'var(--radius-full)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-overlay-hover)'},
    fontVariantNumeric: 'tabular-nums',
    outlineOffset: 2,
  },
  filterOn: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  dot: {width: 9, height: 9, borderRadius: 'var(--radius-full)', flexShrink: 0},

  // ---- bays ----
  bays: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [COMPACT]: 'minmax(0, 1fr)'}, gap: 'var(--spacing-3)'},
  bay: {minWidth: 0, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-card)', overflow: 'hidden'},
  bayHead: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, height: 44, paddingInline: 14},
  bayScore: {display: 'inline-flex', alignItems: 'center', gap: 8, fontVariantNumeric: 'tabular-nums'},
  meter: {position: 'relative', width: 56, height: 6, borderRadius: 3, backgroundColor: 'var(--pa-back)', overflow: 'hidden'},
  meterFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 3, backgroundColor: 'var(--pa-good)', transitionProperty: 'width', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  shelves: {backgroundColor: 'var(--pa-back)', paddingInline: 6},
  shelf: {display: 'flex', alignItems: 'stretch', gap: 2, paddingBlockStart: 14},
  spot: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    flexBasis: 0,
    minWidth: 0,
    borderStartStartRadius: 6,
    borderStartEndRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    outlineOffset: -2,
    transitionProperty: 'opacity',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  spotOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, '::after': {content: '""', position: 'absolute', inset: 0, borderRadius: 6, boxShadow: 'inset 0 0 0 2px var(--color-accent)', pointerEvents: 'none'}},
  spotDim: {opacity: 0.22},
  goods: {display: 'block', width: '100%', height: 96, overflow: 'visible'},
  rail: {display: 'flex', alignItems: 'center', justifyContent: 'center', height: 24, backgroundColor: 'var(--pa-rail)'},
  tag: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 16,
    paddingInline: 4,
    borderRadius: 3,
    backgroundColor: 'var(--pa-paper)',
    color: '#22242B',
    fontSize: 11,
    lineHeight: '16px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  flag: {backgroundColor: 'var(--pa-empty)', color: 'var(--color-background-card)'},
  flagLow: {backgroundColor: 'var(--pa-low)'},
  flagWrong: {backgroundColor: 'var(--pa-wrong)'},
  flagTag: {backgroundColor: 'var(--pa-tag)'},

  // ---- panel ----
  detail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', padding: 'var(--spacing-4)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  detailFlush: {paddingInline: 0, borderBlockEndWidth: 0},
  detailHead: {display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', columnGap: 'var(--spacing-3)', alignItems: 'center'},
  tile: {display: 'flex', alignItems: 'flex-end', justifyContent: 'center', width: 84, height: 96, paddingBlock: 6, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--pa-back)'},
  detailName: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 650, letterSpacing: '-0.01em'},
  state: {display: 'inline-flex', alignItems: 'center', gap: 7, marginBlockStart: 4, fontWeight: 600},
  row: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 'var(--spacing-3)', minHeight: 32},
  count: {display: 'flex', alignItems: 'center', gap: 6},
  countValue: {minWidth: 48, textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 600},
  facings: {display: 'flex', gap: 3},
  facing: {flexGrow: 1, height: 8, borderRadius: 3, backgroundColor: 'var(--pa-good)'},
  facingGap: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--pa-empty)'},
  facingWrong: {backgroundColor: 'var(--pa-wrong)'},
  actions: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  listHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingInline: 'var(--spacing-4)', paddingBlockStart: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-2)'},
  listHeadFlush: {paddingInline: 0},
  listTitle: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  list: {listStyle: 'none', margin: 0, paddingBlock: 0, paddingBlockEnd: 'var(--spacing-3)', paddingInline: 'var(--spacing-2)'},
  listFlush: {paddingInline: 0},
  item: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, width: '100%', height: 54, paddingInline: 8, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, outlineOffset: -2},
  itemOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},

  // ---- finish ----
  finish: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', paddingBlockStart: 'var(--spacing-2)'},
  finishRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 120px 44px', alignItems: 'center', columnGap: 'var(--spacing-3)', fontVariantNumeric: 'tabular-nums'},
  meterWide: {width: '100%'},
  end: {textAlign: 'end'},
  finishEnd: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-2)'},
});

// ============= PRODUCT DRAWINGS =============

const UNIT = 16;

/** Draws one package standing on y = 0, going up. */
const SHAPES: Record<Shape, (w: number, h: number, ink: Sku['ink']) => ReactNode> = {
  box: (w, h, [a, b, c]) => (
    <>
      <rect x="0" y={-h} width={w} height={h} rx="1.500" fill={a} />
      <rect x="0" y={-h} width={w} height={h * 0.13} rx="1.500" fill={b} />
      <rect x={w * 0.13} y={-h * 0.78} width={w * 0.74} height={h * 0.2} rx="1.500" fill={c} />
      <circle cx={w / 2} cy={-h * 0.3} r={w * 0.29} fill={c} />
      <circle cx={w / 2} cy={-h * 0.3} r={w * 0.17} fill={b} />
      <path d={\`M\${w * 0.24} \${-h * 0.68}h\${w * 0.52}\`} stroke={b} strokeWidth="2" />
    </>
  ),
  bag: (w, h, [a, b, c]) => (
    <>
      <path d={\`M2 \${-h + 9}h\${w - 4}l2 \${h - 14}c0 3-1 5-3 5H3c-2 0-3-2-3-5z\`} fill={a} />
      <rect x="1.500" y={-h} width={w - 3} height="10" rx="1.500" fill={b} />
      <rect x={w * 0.16} y={-h * 0.66} width={w * 0.68} height={h * 0.42} rx="2" fill={c} />
      <path d={\`M\${w * 0.28} \${-h * 0.53}h\${w * 0.44}M\${w * 0.28} \${-h * 0.43}h\${w * 0.3}\`} stroke={b} strokeWidth="2" />
      <circle cx={w / 2} cy={-h * 0.76} r="1.700" fill={b} />
    </>
  ),
  jar: (w, h, [a, b, c]) => (
    <>
      <rect x="1" y={-h + 8} width={w - 2} height={h - 8} rx="4" fill={a} />
      <rect x="0.500" y={-h} width={w - 1} height="10" rx="2" fill={b} />
      <rect x="1" y={-h * 0.66} width={w - 2} height={h * 0.44} fill={c} />
      <path d={\`M\${w * 0.24} \${-h * 0.5}h\${w * 0.52}M\${w * 0.32} \${-h * 0.37}h\${w * 0.36}\`} stroke={a} strokeWidth="2.200" />
    </>
  ),
  tin: (w, h, [a, b, c]) => (
    <>
      <rect x="0.500" y={-h + 3} width={w - 1} height={h - 3} rx="2" fill={a} />
      <rect x="0" y={-h} width={w} height={h * 0.15} rx="2" fill={b} />
      <rect x="0.500" y={-h * 0.64} width={w - 1} height={h * 0.36} fill={c} />
      <circle cx={w / 2} cy={-h * 0.46} r={Math.min(w, h) * 0.13} fill={a} />
      <rect x="0.500" y="-3" width={w - 1} height="3" rx="1" fill={b} />
    </>
  ),
  carton: (w, h, [a, b, c]) => (
    <>
      <path d={\`M0 \${-h * 0.8}h\${w}V-1.500c0 1-.5 1.500-1.500 1.500h-\${w - 3}c-1 0-1.500-.5-1.500-1.500z\`} fill={a} />
      <path d={\`M0 \${-h * 0.8} \${w * 0.16} \${-h * 0.93}h\${w * 0.68}L\${w} \${-h * 0.8}z\`} fill={b} />
      <rect x={w * 0.14} y={-h} width={w * 0.72} height={h * 0.08} rx="1" fill={b} />
      <path d={\`M0 \${-h * 0.36}c\${w * 0.3}-10 \${w * 0.6} 8 \${w}-4V-1.500c0 1-.5 1.500-1.500 1.500h-\${w - 3}c-1 0-1.500-.5-1.500-1.500z\`} fill={c} />
      <path d={\`M\${w * 0.22} \${-h * 0.62}h\${w * 0.56}\`} stroke={b} strokeWidth="3" />
    </>
  ),
  can: (w, h, [a, b, c]) => (
    <>
      <path d={\`M2.500 \${-h}h\${w - 5}l2 4v\${h - 8}l-2 4h-\${w - 5}l-2-4v-\${h - 8}z\`} fill={a} />
      <path d={\`M2.500 \${-h}h\${w - 5}l2 4H.5z\`} fill="#B9BEC4" />
      <rect x="0.500" y={-h * 0.62} width={w - 1} height={h * 0.32} fill={c} />
      <circle cx={w / 2} cy={-h * 0.46} r="3" fill={b} />
    </>
  ),
  bottle: (w, h, [a, b, c]) => (
    <>
      <rect x={w * 0.34} y={-h} width={w * 0.32} height="9" rx="1.500" fill={b} />
      <path d={\`M\${w * 0.36} \${-h + 8}h\${w * 0.28}v\${h * 0.12}c0 6 \${w * 0.34} 6 \${w * 0.34} 14V-4c0 2.500-1.500 4-4 4h-\${w * 0.96 - 8}c-2.500 0-4-1.500-4-4v-\${h * 0.88 - 26}c0-8 \${w * 0.34}-8 \${w * 0.34}-14z\`} fill={a} />
      <rect x="0.600" y={-h * 0.44} width={w - 1.2} height={h * 0.28} fill={c} />
      <path d={\`M\${w * 0.26} \${-h * 0.31}h\${w * 0.48}\`} stroke={a} strokeWidth="2.200" />
    </>
  ),
};

/** One product on its own, for the panel. */
function ProductArt({sku, height = 84}: {sku: Sku; height?: number}) {
  const w = sku.w * UNIT;
  return (
    <svg viewBox={\`0 \${-sku.h} \${w} \${sku.h}\`} height={(sku.h / 88) * height} aria-hidden="true">
      {SHAPES[sku.shape](w, sku.h, sku.ink)}
    </svg>
  );
}

/** Everything standing in one spot, with gaps where the plan expects more. */
function Goods({spot, isPlan}: {spot: Spot; isPlan: boolean}) {
  const planned = SKUS[spot.sku];
  const shown = isPlan || spot.other == null ? planned : SKUS[spot.other];
  const found = isPlan ? spot.plan : spot.found;
  const total = planned.w * UNIT * spot.plan;
  const slot = total / Math.max(spot.plan, found);
  const scale = Math.min(1, slot / (shown.w * UNIT + 1.5));
  return (
    <svg viewBox={\`0 -92 \${total} 96\`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" {...stylex.props(s.goods)}>
      {Array.from({length: Math.max(spot.plan, found)}, (_, index) => {
        const isHere = index < found;
        const width = (isHere ? shown.w : planned.w) * UNIT * scale;
        const x = index * slot + (slot - width) / 2;
        return isHere ? (
          <g key={index} transform={\`translate(\${x} 4) scale(\${scale})\`}>
            {SHAPES[shown.shape](shown.w * UNIT, shown.h, shown.ink)}
          </g>
        ) : (
          <rect key={index} x={x + 1} y={4 - planned.h + 1} width={width - 2} height={planned.h - 2} rx="2.500" fill="none" stroke="var(--pa-empty)" strokeWidth="1.300" strokeDasharray="4 3" />
        );
      })}
    </svg>
  );
}

function ShelfMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <rect x="6" y="12.500" width="16" height="2" rx="1" />
        <rect x="6" y="21" width="16" height="2" rx="1" />
        <rect x="7.500" y="6.500" width="4" height="5" rx="1" />
        <rect x="12.800" y="5" width="4" height="6.500" rx="1" />
        <rect x="7.500" y="16" width="4" height="4" rx="1" />
        <rect x="16.500" y="15.500" width="4" height="4.500" rx="1" />
      </g>
    </svg>
  );
}

// ============= BAY =============

interface BayProps {
  index: number;
  spots: Spot[];
  selectedId: string;
  filter: Problem | null;
  isPlan: boolean;
  onPick: (id: string) => void;
}

function Bay({index, spots, selectedId, filter, isPlan, onPick}: BayProps) {
  const score = percent(spots);
  return (
    <section aria-label={\`Bay \${index + 1}, \${BAYS[index]}\`} {...stylex.props(s.bay)}>
      <div {...stylex.props(s.bayHead)}>
        <span {...stylex.props(s.clip)}>
          <span {...stylex.props(s.strong)}>{BAYS[index]}</span> <span {...stylex.props(s.quiet)}>Bay {index + 1}</span>
        </span>
        <span {...stylex.props(s.bayScore)}>
          <span aria-hidden="true" {...stylex.props(s.meter)}>
            <span {...stylex.props(s.meterFill)} style={{width: \`\${score}%\`}} />
          </span>
          {score}%
        </span>
      </div>
      <div {...stylex.props(s.shelves)}>
        {[0, 1, 2, 3].map(shelf => (
          <div key={shelf} role="group" aria-label={\`Shelf \${shelf + 1}\`} {...stylex.props(s.shelf)}>
            {spots
              .filter(spot => spot.shelf === shelf)
              .map(spot => {
                const sku = SKUS[spot.sku];
                const problem = isPlan ? null : problemOf(spot);
                const isDim = !isPlan && filter != null && problem !== filter;
                const label = problem === 'empty' ? 'Empty' : problem === 'low' ? \`\${spot.found} of \${spot.plan}\` : problem === 'wrong' ? 'Wrong' : money(sku.cents);
                return (
                  <button
                    key={spot.id}
                    type="button"
                    aria-pressed={spot.id === selectedId}
                    aria-label={\`\${sku.name}, \${problemText(spot)}\`}
                    onClick={() => onPick(spot.id)}
                    style={{flexGrow: sku.w * spot.plan}}
                    {...stylex.props(s.plain, s.spot, spot.id === selectedId && s.spotOn, isDim && s.spotDim)}>
                    <Goods spot={spot} isPlan={isPlan} />
                    <span {...stylex.props(s.rail)}>
                      <span {...stylex.props(s.tag, problem != null && s.flag, problem === 'low' && s.flagLow, problem === 'wrong' && s.flagWrong, problem === 'tag' && s.flagTag)}>{label}</span>
                    </span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </section>
  );
}

// ============= SPOT DETAIL =============

interface DetailProps {
  spot: Spot;
  hasNext: boolean;
  isInDrawer?: boolean;
  onChange: (change: Partial<Spot>) => void;
  onFix: () => void;
  onNext: () => void;
}

function Detail({spot, hasNext, isInDrawer = false, onChange, onFix, onNext}: DetailProps) {
  const sku = SKUS[spot.sku];
  const problem = problemOf(spot);
  const need = spot.plan - spot.found;
  const loss = lossOf(spot);
  const canFill = (problem === 'low' || problem === 'empty') && spot.back > 0;
  const fix =
    problem === 'wrong'
      ? 'Put the right item back'
      : problem === 'tag'
        ? \`Print a \${money(sku.cents)} tag\`
        : canFill
          ? \`Bring \${Math.min(need, spot.back)} from the back room\`
          : problem != null && spot.isOrdered !== true
            ? \`Order \${need} for Friday\`
            : null;
  return (
    <section aria-label="Picked spot" {...stylex.props(s.detail, isInDrawer && s.detailFlush)}>
      <div {...stylex.props(s.detailHead)}>
        <span {...stylex.props(s.tile)}>
          <ProductArt sku={sku} />
        </span>
        <div>
          <h2 {...stylex.props(s.detailName)}>{sku.name}</h2>
          <div {...stylex.props(s.quiet, s.num)}>
            {placeOf(spot)}, {money(sku.cents)}
          </div>
          <div aria-live="polite" {...stylex.props(s.state)}>
            <span {...stylex.props(s.dot)} style={{backgroundColor: problem == null ? 'var(--pa-good)' : PROBLEMS[problem].color}} />
            {problemText(spot)}
          </div>
        </div>
      </div>

      <div>
        <div {...stylex.props(s.row)}>
          <span>On the shelf</span>
          <span {...stylex.props(s.count)}>
            <IconButton size="sm" label="One less" isDisabled={spot.found === 0} icon={<Icon icon={MinusIcon} size="sm" color="inherit" />} onClick={() => onChange({found: spot.found - 1, other: spot.found === 1 ? undefined : spot.other})} />
            <span aria-live="polite" {...stylex.props(s.countValue)}>
              {spot.found} of {spot.plan}
            </span>
            <IconButton size="sm" label="One more" isDisabled={spot.found >= spot.plan} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onChange({found: spot.found + 1})} />
          </span>
        </div>
        <div aria-hidden="true" {...stylex.props(s.facings)}>
          {Array.from({length: spot.plan}, (_, index) => (
            <span key={index} {...stylex.props(s.facing, spot.other != null && s.facingWrong, index >= spot.found && s.facingGap)} />
          ))}
        </div>
      </div>

      <Selector
        label="What is here"
        value={spot.other ?? spot.sku}
        hasSearch
        options={[{value: spot.sku, label: \`\${sku.name}, as planned\`}, ...Object.entries(SKUS).filter(([id]) => id !== spot.sku).map(([id, item]) => ({value: id, label: item.name}))]}
        onChange={id => onChange({other: id === spot.sku ? undefined : id, found: Math.max(1, spot.found)})}
      />
      <Switch label="Price tag is right" labelPosition="start" labelSpacing="spread" value={spot.isTagWrong !== true} onChange={isRight => onChange({isTagWrong: !isRight})} />

      <div>
        <div {...stylex.props(s.row)}>
          <span {...stylex.props(s.quiet)}>In the back room</span>
          <span {...stylex.props(s.num)}>{spot.back}</span>
        </div>
        {loss > 0 && (
          <div {...stylex.props(s.row)}>
            <span {...stylex.props(s.quiet)}>Sales missed each day</span>
            <span {...stylex.props(s.num)}>about {whole(loss)}</span>
          </div>
        )}
      </div>

      <div {...stylex.props(s.actions)}>
        {fix != null && <Button variant="primary" size="lg" width="100%" label={fix} onClick={onFix} />}
        {spot.isOrdered === true && problem != null && !canFill && <span {...stylex.props(s.quiet)}>Ordered. It comes on Friday’s truck.</span>}
        {hasNext && <Button size="lg" width="100%" variant={fix == null ? 'primary' : 'secondary'} label="Next problem" onClick={onNext} />}
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function RetailPlanogramAudit() {
  const showToast = useToast();
  const isDocked = useMediaQuery('(min-width: 1080px)');
  const isPhone = useMediaQuery('(max-width: 699px)');
  const [spots, setSpots] = useState(SPOTS);
  const [selectedId, setSelectedId] = useState('1-2-1');
  const [filter, setFilter] = useState<Problem | null>(null);
  const [view, setView] = useState<'shelf' | 'plan'>('shelf');
  const [bay, setBay] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const selected = spots.find(spot => spot.id === selectedId) ?? spots[0];
  const open = useMemo(() => spots.filter(spot => problemOf(spot) != null).sort((a, b) => lossOf(b) - lossOf(a)), [spots]);
  const shown = open.filter(spot => filter == null || problemOf(spot) === filter);
  const loss = shown.reduce((sum, spot) => sum + lossOf(spot), 0);
  const others = open.filter(spot => spot.id !== selected.id);

  const patch = (id: string, change: Partial<Spot>) => {
    setIsSent(false);
    setSpots(current => current.map(spot => (spot.id === id ? {...spot, ...change} : spot)));
  };
  const pick = (id: string) => {
    const spot = spots.find(item => item.id === id);
    if (spot != null) setBay(spot.bay);
    setSelectedId(id);
    setIsDrawerOpen(true);
  };
  const fix = () => {
    const before = spots;
    const problem = problemOf(selected);
    const name = SKUS[selected.sku].name;
    const need = Math.min(selected.plan - selected.found, selected.back);
    let done = '';
    if (problem === 'wrong') {
      patch(selected.id, {other: undefined, found: selected.plan});
      done = \`\${name} is back in its place\`;
    } else if (problem === 'tag') {
      patch(selected.id, {isTagWrong: false});
      done = \`Tag sent to the handheld printer\`;
    } else if (need > 0) {
      patch(selected.id, {found: selected.found + need, back: selected.back - need});
      done = \`Filled \${need} of \${name}\`;
    } else {
      patch(selected.id, {isOrdered: true});
      done = \`\${name} is on Friday’s order\`;
    }
    const dismiss = showToast({body: done, uniqueID: 'fix', endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { setSpots(before); dismiss(); }} />});
  };

  const detail = (isInDrawer: boolean) => (
    <Detail spot={selected} hasNext={others.length > 0} isInDrawer={isInDrawer} onChange={change => patch(selected.id, change)} onFix={fix} onNext={() => { const next = others[0]; if (next != null) pick(next.id); }} />
  );

  const list = (isFlush: boolean) => (
    <section aria-label="Left to fix">
      <div {...stylex.props(s.listHead, isFlush && s.listHeadFlush)}>
        <h2 {...stylex.props(s.listTitle)}>{filter == null ? 'Left to fix' : PROBLEMS[filter].name}</h2>
        <span {...stylex.props(s.quiet, s.num)}>{loss > 0 ? \`About \${whole(loss)} a day\` : ''}</span>
      </div>
      {shown.length === 0 ? (
        <EmptyState isCompact icon={<Icon icon={CheckIcon} size="lg" color="inherit" />} title={filter == null ? 'The aisle matches the plan' : 'None of these left'} description={filter == null ? 'Finish the audit when you are ready.' : 'Pick another kind of problem above.'} />
      ) : (
        <ul {...stylex.props(s.list, isFlush && s.listFlush)}>
          {shown.map(spot => {
            const problem = problemOf(spot) ?? 'low';
            const cost = lossOf(spot);
            return (
              <li key={spot.id}>
                <button type="button" aria-pressed={spot.id === selected.id} onClick={() => pick(spot.id)} {...stylex.props(s.plain, s.item, isDocked && spot.id === selected.id && s.itemOn)}>
                  <span {...stylex.props(s.dot)} style={{backgroundColor: PROBLEMS[problem].color}} />
                  <span {...stylex.props(s.clip)}>
                    <span {...stylex.props(s.strong)}>{SKUS[spot.sku].name}</span>
                    <br />
                    <span {...stylex.props(s.quiet)}>{spot.isOrdered === true ? 'Ordered for Friday' : problemText(spot)}</span>
                  </span>
                  <span {...stylex.props(s.num, s.quiet)}>{cost > 0 ? \`\${whole(cost)} a day\` : ''}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <ShelfMark />
              <div {...stylex.props(s.heading)}>
                <h1 {...stylex.props(s.title, s.clip)}>Aisle 7, Breakfast</h1>
                <div {...stylex.props(s.quiet, s.small, s.clip)}>Cedar Falls, store 214</div>
              </div>
              <Button variant="primary" label={isSent ? 'Sent' : 'Finish'} isDisabled={isSent} onClick={() => setIsFinishing(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.top)}>
                <div>
                  <h2 aria-live="polite" {...stylex.props(s.score)}>
                    {percent(spots)}% matches the plan
                  </h2>
                  <div {...stylex.props(s.quiet)}>
                    {spots.length - open.length} of {spots.length} spots are right
                  </div>
                </div>
                <SegmentedControl label="Show" value={view} onChange={value => setView(value as 'shelf' | 'plan')}>
                  <SegmentedControlItem value="shelf" label="On the shelf" />
                  <SegmentedControlItem value="plan" label="The plan" />
                </SegmentedControl>
              </div>
              <div role="group" aria-label="Kind of problem" {...stylex.props(s.filters)}>
                {PROBLEM_IDS.map(id => (
                  <button key={id} type="button" aria-pressed={filter === id} onClick={() => { setFilter(filter === id ? null : id); setView('shelf'); }} {...stylex.props(s.plain, s.filter, filter === id && s.filterOn)}>
                    <span {...stylex.props(s.dot)} style={{backgroundColor: PROBLEMS[id].color}} />
                    {PROBLEMS[id].name} {open.filter(spot => problemOf(spot) === id).length}
                  </button>
                ))}
                {filter != null && <Button variant="ghost" label="Show all" onClick={() => setFilter(null)} />}
              </div>
              {isPhone && (
                <SegmentedControl label="Bay" layout="fill" value={String(bay)} onChange={value => setBay(Number(value))}>
                  {BAYS.map((_, index) => (
                    <SegmentedControlItem key={index} value={String(index)} label={\`Bay \${index + 1}\`} />
                  ))}
                </SegmentedControl>
              )}
              <div {...stylex.props(s.bays)}>
                {BAYS.map((name, index) =>
                  isPhone && index !== bay ? null : <Bay key={name} index={index} spots={spots.filter(spot => spot.bay === index)} selectedId={selected.id} filter={filter} isPlan={view === 'plan'} onPick={pick} />,
                )}
              </div>
              {!isDocked && list(true)}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={368} padding={0} hasDivider label="Spot and problems">
              {detail(false)}
              {list(false)}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} width={400} experimental={{isFullWidthOnMobile: true}} padding={5} label="Picked spot">
          <DrawerHeader title={placeOf(selected)} onOpenChange={setIsDrawerOpen} style={{margin: '-20px -20px 0'}} />
          {detail(true)}
        </Drawer>
      )}
      <Dialog isOpen={isFinishing} onOpenChange={setIsFinishing} width={440} padding={5}>
        <DialogHeader title={open.length === 0 ? 'Send a clean audit?' : open.length === 1 ? 'Send with 1 problem left?' : \`Send with \${open.length} problems left?\`} onOpenChange={setIsFinishing} style={{margin: '-20px -20px 0'}} />
        <div {...stylex.props(s.finish)}>
          {BAYS.map((name, index) => {
            const score = percent(spots.filter(spot => spot.bay === index));
            return (
              <div key={name} {...stylex.props(s.finishRow)}>
                <span>{name}</span>
                <span aria-hidden="true" {...stylex.props(s.meter, s.meterWide)}>
                  <span {...stylex.props(s.meterFill)} style={{width: \`\${score}%\`}} />
                </span>
                <span {...stylex.props(s.end)}>{score}%</span>
              </div>
            );
          })}
          <div {...stylex.props(s.quiet)}>{open.length === 0 ? 'The store lead gets the result right away.' : 'The store lead gets the result and a list of what is left.'}</div>
          <div {...stylex.props(s.finishEnd)}>
            <Button variant="ghost" label="Keep going" onClick={() => setIsFinishing(false)} />
            <Button
              variant="primary"
              label="Send audit"
              onClick={() => {
                setIsFinishing(false);
                setIsSent(true);
                showToast({body: \`Audit sent at \${percent(spots)}%\`, uniqueID: 'sent'});
              }}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};