var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Recipe Cook Mode — one step at a time, readable from across the kitchen,
 * with a stove that keeps every timer. The recipe is burst tomato tagliatelle.
 *
 * Frame: LayoutHeader (recipe, units, large view) | LayoutPanel start 336:
 * servings and ingredients | LayoutContent: the current step, its timer, a
 * photograph of the finished dish, and Back and Next | LayoutPanel end 344: a four-burner
 * stove where each burner is a timer.
 *
 * Quantities are numbers for four servings. Servings and units rewrite both
 * the ingredient list and the amounts inside each step, with kitchen
 * fractions and unit changes (6 teaspoons read as 2 tablespoons).
 *
 * Responsive contract:
 * - >=1180px: ingredients, step, and stove together. Large view hides the
 *   ingredients and grows the step text.
 * - 760 to 1179px: ingredients open from the header; the stove stays.
 * - <760px: Step and Ingredients switch in place, running timers sit above
 *   the step buttons, and the stove opens as a sheet.
 *
 * Container policy: open type on one surface. The stove is the only object
 * with its own colors, because it is drawn as black glass in both schemes.
 *
 * Fixture policy: one recipe, timers seeded at fixed values and counted by an
 * interval. No clock reads or randomness; one local photograph.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ListIcon,
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  TimerIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from 'lucide-react';

/** The finished dish, shot from above on linen. */
const DISH_PHOTO = \`\${import.meta.env.BASE_URL}images/catalog/life-recipe-pasta.webp\`;
const DISH_ALT = 'Tagliatelle in a stone bowl with charred tomatoes, torn burrata, and basil';

// ============= AMOUNTS =============

type Unit = 'cup' | 'tbsp' | 'tsp' | 'lb' | 'oz' | 'each';
type System = 'us' | 'metric';
interface Ingredient {
  id: string;
  group: string;
  one: string;
  many?: string;
  /** Amount for four servings. */
  amount: number;
  unit: Unit;
  metric?: [value: number, unit: 'g' | 'ml'];
  prep?: string;
}

const BASE = 4;
const FRACTIONS: Array<[number, string]> = [
  [0, ''],
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [1, ''],
];
function fraction(value: number): string {
  const whole = Math.floor(value + 0.001);
  const rest = value - whole;
  const [near, glyph] = FRACTIONS.reduce((best, item) =>
    Math.abs(item[0] - rest) < Math.abs(best[0] - rest) ? item : best,
  );
  const total = near === 1 ? whole + 1 : whole;
  if (!glyph) return String(Math.max(total, value > 0 ? 1 : 0));
  return total === 0 ? glyph : \`\${total}\${glyph}\`;
}
const isQuarter = (value: number) => Math.abs(value * 4 - Math.round(value * 4)) < 0.01 || Math.abs(value * 3 - Math.round(value * 3)) < 0.01;

/** The amount a cook would say: "1½ cups", "2 tbsp", "340 g". */
function amountText(item: Ingredient, servings: number, system: System): string {
  const scale = servings / BASE;
  if (system === 'metric' && item.metric) {
    const [base, unit] = item.metric;
    const value = base * scale;
    if (value >= 1000) return \`\${(Math.round(value / 50) / 20).toString()} \${unit === 'g' ? 'kg' : 'L'}\`;
    return \`\${value >= 50 ? Math.round(value / 5) * 5 : Math.max(1, Math.round(value))} \${unit}\`;
  }
  let value = item.amount * scale;
  let unit = item.unit;
  if (unit === 'each') return fraction(value > 3 ? Math.round(value) : Math.max(0.5, Math.round(value * 2) / 2));
  if (unit === 'tsp' && value >= 3) {
    value /= 3;
    unit = 'tbsp';
  }
  if (unit === 'tbsp' && value >= 4 && isQuarter(value / 16)) {
    value /= 16;
    unit = 'cup';
  }
  if (unit === 'cup' && value < 0.25) {
    value *= 16;
    unit = 'tbsp';
  }
  if (unit === 'tbsp' && value < 0.5) {
    value *= 3;
    unit = 'tsp';
  }
  if (unit === 'lb' && value < 1) {
    value = Math.round(value * 16);
    unit = 'oz';
  }
  const plural = unit === 'cup' && value > 1.01 ? 's' : '';
  return \`\${fraction(value)} \${unit}\${plural}\`;
}
function nameText(item: Ingredient, servings: number): string {
  if (item.unit !== 'each') return item.one;
  return (item.amount * servings) / BASE > 1.01 ? (item.many ?? item.one) : item.one;
}

const INGREDIENTS: Ingredient[] = [
  {id: 'tomatoes', group: 'Tomatoes', one: 'cherry tomatoes', amount: 1.5, unit: 'lb', metric: [680, 'g'], prep: 'left whole'},
  {id: 'oil', group: 'Tomatoes', one: 'olive oil', amount: 0.25, unit: 'cup', metric: [60, 'ml']},
  {id: 'garlic', group: 'Tomatoes', one: 'garlic clove', many: 'garlic cloves', amount: 4, unit: 'each', prep: 'thinly sliced'},
  {id: 'salt', group: 'Tomatoes', one: 'flaky salt', amount: 2, unit: 'tsp', metric: [10, 'g']},
  {id: 'goodoil', group: 'Basil oil', one: 'your best olive oil', amount: 3, unit: 'tbsp', metric: [45, 'ml']},
  {id: 'stems', group: 'Basil oil', one: 'basil stem', many: 'basil stems', amount: 8, unit: 'each', prep: 'leaves saved for the top'},
  {id: 'pepper', group: 'Basil oil', one: 'cracked black pepper', amount: 1, unit: 'tsp', metric: [2, 'g']},
  {id: 'burrata', group: 'Cheese', one: 'ball of burrata', many: 'balls of burrata', amount: 2, unit: 'each', prep: 'out of the fridge early'},
  {id: 'parmesan', group: 'Cheese', one: 'grated parmesan', amount: 0.5, unit: 'cup', metric: [50, 'g']},
  {id: 'pasta', group: 'Pasta', one: 'fresh tagliatelle', amount: 20, unit: 'oz', metric: [560, 'g']},
  {id: 'water', group: 'Pasta', one: 'pasta water', amount: 0.75, unit: 'cup', metric: [180, 'ml'], prep: 'saved before draining'},
  {id: 'butter', group: 'Pasta', one: 'cold butter', amount: 2, unit: 'tbsp', metric: [30, 'g']},
  {id: 'basil', group: 'Pasta', one: 'basil leaves', amount: 1, unit: 'cup', metric: [20, 'g'], prep: 'torn at the last minute'},
];
const GROUPS = ['Tomatoes', 'Basil oil', 'Cheese', 'Pasta'];
const BY_ID = new Map(INGREDIENTS.map(item => [item.id, item]));

// ============= STEPS =============

/** A step is text with ingredient ids in braces, so amounts stay live. */
interface Step {
  title: string;
  text: string;
  tip?: string;
  timer?: {burner: number; name: string; minutes: number};
}
const STEPS: Step[] = [
  {
    title: 'Char the tomatoes',
    text: 'Heat {oil} in your widest pan. Add {tomatoes}, {garlic}, and {salt}, and leave them alone until the skins split and blacken.',
    tip: 'Shake the pan twice, no more. Black spots are the flavor.',
    timer: {burner: 0, name: 'Tomatoes', minutes: 20},
  },
  {
    title: 'Warm the basil oil',
    text: 'Put {goodoil}, {stems}, and {pepper} in a small pan on the lowest heat. When the timer ends, lift out the stems.',
    tip: 'It should smell of basil and never sizzle.',
    timer: {burner: 1, name: 'Basil oil', minutes: 7},
  },
  {
    title: 'Ready the cheese',
    text: 'Tear {burrata} into big rough pieces. Put them on a plate with {parmesan} beside them.',
    tip: 'Cold burrata cools the whole bowl, so let it sit while you cook.',
  },
  {
    title: 'Boil the water',
    text: 'Fill your biggest pot, salt it until it tastes like the sea, and bring it to a hard boil. Keep a cup next to it so you remember to save {water}.',
    tip: 'Start this before the tomatoes are done. They can wait, and pasta cannot.',
    timer: {burner: 2, name: 'Water', minutes: 10},
  },
  {
    title: 'Burst the tomatoes',
    text: 'Press half of the tomatoes with the back of a spoon until they give up their juice. Leave the rest whole.',
  },
  {
    title: 'Cook the pasta',
    text: 'Boil {pasta}, stirring for the first ten seconds. Dip out {water}, then drain.',
    tip: 'Pull it a little firm. It keeps cooking in the pan.',
    timer: {burner: 3, name: 'Pasta', minutes: 2},
  },
  {
    title: 'Toss it glossy',
    text: 'Add the pasta, the saved water, {butter}, and the parmesan to the tomatoes. Toss over high heat until the sauce clings.',
  },
  {
    title: 'Top and serve',
    text: 'Divide between {bowls}. Add the burrata, spoon over the basil oil, and finish with {basil}. Eat right away.',
  },
];
const usedIn = (step: Step | undefined) => (step ? [...step.text.matchAll(/\\{(\\w+)\\}/g)].map(match => match[1]) : []);

// ============= TIMERS =============

interface Timer {
  name: string;
  total: number;
  left: number;
  isRunning: boolean;
}
const TIMERS: Array<Timer | null> = [
  {name: 'Tomatoes', total: 1200, left: 384, isRunning: true},
  {name: 'Basil oil', total: 420, left: 0, isRunning: false},
  null,
  null,
];
const clock = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = '"Iowan Old Style", Charter, "Palatino Linotype", Palatino, "Source Serif 4", "Noto Serif", Georgia, var(--font-family-heading)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#35692C, #A5D893)',
  '--color-text-accent': 'light-dark(#35692C, #A5D893)',
  '--color-icon-accent': 'light-dark(#35692C, #A5D893)',
  '--color-on-accent': 'light-dark(#FFFFFF, #11260C)',
  '--color-accent-muted': 'light-dark(rgba(53, 105, 44, 0.1), rgba(165, 216, 147, 0.13))',
  '--color-background-body': 'light-dark(#F3F5F1, #111310)',
  '--color-background-surface': 'light-dark(#FFFFFF, #181B17)',
  '--color-background-card': 'light-dark(#FFFFFF, #181B17)',
  '--color-background-popover': 'light-dark(#FFFFFF, #20241F)',
  '--color-text-secondary': 'light-dark(#5A6256, #A8B1A3)',
  '--color-border': 'light-dark(#E1E6DD, #2D322A)',
  '--color-border-emphasized': 'light-dark(#C3CBBD, #495043)',
  '--color-neutral': 'light-dark(rgba(40, 60, 35, 0.075), rgba(235, 245, 230, 0.1))',
  '--color-overlay-hover': 'light-dark(rgba(40, 60, 35, 0.05), rgba(255, 255, 255, 0.05))',
} as CSSProperties;

const glow = stylex.keyframes({
  '0%': {opacity: 0.35},
  '50%': {opacity: 1},
  '100%': {opacity: 0.35},
});
const arrive = stylex.keyframes({
  '0%': {opacity: 0, transform: 'translateY(8px)'},
  '100%': {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 40},
  mark: {width: 38, height: 38, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  title: {margin: 0, fontFamily: SERIF, fontSize: {default: 22, [PHONE]: 19}, lineHeight: {default: '27px', [PHONE]: '23px'}, fontWeight: 700, letterSpacing: '-0.01em'},
  sub: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- ingredients ----
  pantry: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin'},
  pantryIn: {paddingInline: 20, paddingBlockEnd: 28},
  servings: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingInline: 24,
    paddingBlock: 18,
    backgroundColor: 'var(--color-background-body)',
  },
  servingsText: {fontSize: 17, lineHeight: '24px', fontWeight: 650},
  stepper: {display: 'flex', alignItems: 'center', gap: 4},
  group: {margin: 0, paddingInline: 4, paddingBlockStart: 18, paddingBlockEnd: 6, fontFamily: SERIF, fontSize: 17, lineHeight: '24px', fontWeight: 700},
  item: {
    display: 'grid',
    gridTemplateColumns: '22px 66px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'start',
    width: '100%',
    minHeight: 44,
    boxSizing: 'border-box',
    paddingInline: 8,
    paddingBlock: 9,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '22px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  itemNow: {backgroundColor: 'var(--color-accent-muted)'},
  itemOut: {color: 'var(--color-text-secondary)'},
  box: {
    display: 'grid',
    placeItems: 'center',
    width: 20,
    height: 20,
    marginBlockStart: 1,
    borderRadius: 10,
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    color: 'var(--color-on-accent)',
  },
  boxOn: {backgroundColor: 'var(--color-accent)', boxShadow: 'none'},
  amount: {fontWeight: 650, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  amountOut: {fontWeight: 500, textDecorationLine: 'line-through'},

  // ---- step ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--color-background-surface)'},
  stage: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  stageIn: {
    maxWidth: 820,
    minHeight: '100%',
    marginInline: 'auto',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    paddingInline: {default: 48, [PHONE]: 20},
    paddingBlockStart: {default: 28, [PHONE]: 18},
    paddingBlockEnd: 24,
  },
  stageBig: {maxWidth: 1060},
  track: {display: 'flex', gap: 5, marginInline: -2},
  notch: {
    flexGrow: 1,
    height: 28,
    paddingInline: 0,
    paddingBlock: 11,
    borderWidth: 0,
    backgroundColor: 'transparent',
    backgroundClip: 'content-box',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  notchLine: {display: 'block', height: 6, borderRadius: 3, backgroundColor: 'var(--color-border)'},
  notchDone: {backgroundColor: 'color-mix(in srgb, var(--color-accent) 45%, var(--color-background-surface))'},
  notchNow: {backgroundColor: 'var(--color-accent)'},
  stepBody: {
    animationName: arrive,
    animationDuration: {default: '240ms', [REDUCED]: '0ms'},
    animationTimingFunction: 'ease-out',
    marginBlockStart: {default: 22, [PHONE]: 14},
  },
  stepTitle: {margin: 0, marginBlockStart: 2, fontFamily: SERIF, fontSize: {default: 38, [PHONE]: 29}, lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.018em', textWrap: 'balance'},
  stepTitleBig: {fontSize: 54},
  stepText: {margin: 0, marginBlockStart: {default: 18, [PHONE]: 12}, fontFamily: SERIF, fontSize: {default: 29, [PHONE]: 22}, lineHeight: 1.48, textWrap: 'pretty'},
  stepTextBig: {fontSize: 40, lineHeight: 1.42, marginBlockStart: 24},
  live: {
    fontWeight: 700,
    color: 'var(--color-text-accent)',
    fontVariantNumeric: 'lining-nums',
  },
  lower: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 2fr) minmax(0, 3fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 36,
    rowGap: 22,
    alignItems: 'end',
    marginBlockStart: 'auto',
    paddingBlockStart: 28,
  },
  aside: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 18, alignSelf: 'center'},
  tip: {margin: 0, maxWidth: 340, fontSize: 15, lineHeight: '23px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  startTimer: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingInlineStart: 20,
    paddingInlineEnd: 24,
    borderWidth: 0,
    borderRadius: 28,
    backgroundColor: {default: '#211F1D', ':hover': {default: '#211F1D', [HOVER]: '#33302D'}},
    color: '#FFFFFF',
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.14)',
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  ember: {color: '#FF9A5C', display: 'grid'},
  dish: {margin: 0, position: 'relative', overflow: 'hidden', borderRadius: 20, backgroundColor: '#8F8579', aspectRatio: {default: '4 / 3', [PHONE]: '16 / 10'}},
  dishPhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 50%'},
  dishFinale: {aspectRatio: '4 / 3', borderRadius: 24},
  // Linen is pale in both schemes, so the caption always gets its own shade.
  dishNote: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'end',
    gap: 12,
    paddingInline: 16,
    paddingBlockStart: 44,
    paddingBlockEnd: 12,
    backgroundImage: 'linear-gradient(to top, rgba(20, 14, 8, 0.9), rgba(20, 14, 8, 0.74) 52%, rgba(20, 14, 8, 0))',
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: 14,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  next: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    flexGrow: {default: 0, [PHONE]: 1},
    minHeight: 52,
    minWidth: 0,
    paddingInline: 24,
    borderWidth: 0,
    borderRadius: 26,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: {default: 17, [PHONE]: 16},
    fontWeight: 650,
    cursor: 'pointer',
    filter: {default: 'none', ':hover': {default: 'none', [HOVER]: 'brightness(1.08)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  finale: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, flexGrow: 1, textAlign: 'center', paddingBlock: 24},
  finaleDish: {width: 'min(560px, 100%)'},

  // ---- stove ----
  stoveWrap: {height: '100%', overflowY: 'auto', scrollbarWidth: 'thin', paddingInline: 20, paddingBlock: 20, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18},
  stoveTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  h2: {margin: 0, fontFamily: SERIF, fontSize: 20, lineHeight: '26px', fontWeight: 700},
  glass: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 4,
    padding: 10,
    borderRadius: 20,
    backgroundColor: '#171615',
    backgroundImage: 'linear-gradient(155deg, #2B2927 0%, #171615 42%, #100F0E 100%)',
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.1), 0 10px 24px -14px rgba(0, 0, 0, 0.7)',
    color: '#F4F1EC',
  },
  burner: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    padding: 8,
    paddingBlockEnd: 10,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'rgba(255, 255, 255, 0.05)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #FFB27D'},
  },
  burnerOn: {backgroundColor: 'rgba(255, 255, 255, 0.085)'},
  coil: {position: 'relative', width: '100%', maxWidth: 132, aspectRatio: '1'},
  coilArt: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  coilLive: {animationName: glow, animationDuration: '3200ms', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out', animationPlayState: {default: 'running', [REDUCED]: 'paused'}},
  coilDone: {animationName: glow, animationDuration: '900ms', animationIterationCount: 'infinite', animationPlayState: {default: 'running', [REDUCED]: 'paused'}},
  arc: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '900ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'linear'},
  coilText: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 25, fontWeight: 650, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  coilOff: {color: '#A39D95'},
  burnerName: {fontSize: 14, lineHeight: '18px', color: '#D8D2CA'},
  controls: {display: 'flex', flexDirection: 'column', gap: 12},
  controlRow: {display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  strip: {display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', paddingInline: 16, paddingBlockEnd: 12},
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    height: 44,
    paddingInline: 16,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: '#211F1D',
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.14)',
    color: '#F4F1EC',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  pillDot: {width: 9, height: 9, borderRadius: 5, backgroundColor: '#FF7A3D'},
  pillDone: {backgroundColor: '#8BE28B'},
});

// ============= DISH =============

/** What you are cooking toward, with how far along you are. */
function Dish({finished, isFinale = false}: {finished: number; isFinale?: boolean}) {
  const left = STEPS.length - finished - 1;
  return (
    <figure {...stylex.props(s.dish, isFinale && s.dishFinale)}>
      <img src={DISH_PHOTO} alt={DISH_ALT} {...stylex.props(s.dishPhoto)} />
      {!isFinale && (
        <figcaption {...stylex.props(s.dishNote, s.num)}>
          <span>Where this is going</span>
          <span>{left === 0 ? 'Last step' : \`\${left} more after this\`}</span>
        </figcaption>
      )}
    </figure>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 38 38" aria-hidden="true" {...stylex.props(s.mark)}>
      <circle cx="19" cy="19" r="19" fill="var(--color-accent)" />
      <path d="M8 19h22a11 11 0 0 1-22 0Z" fill="var(--color-on-accent)" />
      <path d="M11 16c1-5 5-6 7-3 1-4 7-4 7 1 2-1 3 0 3 2" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Coil({timer}: {timer: Timer | null}) {
  const around = 2 * Math.PI * 55;
  const isDone = timer !== null && timer.left === 0;
  const color = isDone ? '#8BE28B' : timer?.isRunning ? '#FF7A3D' : '#C9B9A6';
  return (
    <span {...stylex.props(s.coil)}>
      <svg viewBox="0 0 132 132" aria-hidden="true" {...stylex.props(s.coilArt)}>
        <defs>
          <radialGradient id="rc-heat">
            <stop offset="0" stopColor="#FF6A2B" stopOpacity="0.5" />
            <stop offset="0.65" stopColor="#FF6A2B" stopOpacity="0.2" />
            <stop offset="1" stopColor="#FF6A2B" stopOpacity="0" />
          </radialGradient>
        </defs>
        {timer?.isRunning && !isDone && <circle cx="66" cy="66" r="64" fill="url(#rc-heat)" {...stylex.props(s.coilLive)} />}
        <circle cx="66" cy="66" r="55" fill="none" stroke="#FFFFFF" strokeOpacity={timer ? 0.16 : 0.24} strokeWidth={timer ? 7 : 1.5} />
        <circle cx="66" cy="66" r="42" fill="none" stroke="#FFFFFF" strokeOpacity="0.13" strokeWidth="1.5" />
        {timer && (
          <circle
            cx="66"
            cy="66"
            r="55"
            fill="none"
            stroke={color}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={around}
            strokeDashoffset={isDone ? 0 : around * (1 - timer.left / timer.total)}
            transform="rotate(-90 66 66)"
            {...stylex.props(s.arc, isDone && s.coilDone)}
          />
        )}
      </svg>
      <span {...stylex.props(s.coilText, !timer && s.coilOff)}>
        {timer ? isDone ? <Icon icon={CheckIcon} size="lg" color="inherit" /> : clock(timer.left) : <Icon icon={PlusIcon} size="md" color="inherit" />}
      </span>
    </span>
  );
}

// ============= PAGE =============

export default function RecipeCookMode() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isWide = useMediaQuery('(min-width: 1180px)');
  const [index, setIndex] = useState(3);
  const [reached, setReached] = useState(3);
  const [servings, setServings] = useState(4);
  const [system, setSystem] = useState<System>('us');
  const [gathered, setGathered] = useState<string[]>(['tomatoes', 'oil', 'garlic', 'salt', 'goodoil', 'stems', 'pepper', 'burrata', 'parmesan']);
  const [timers, setTimers] = useState(TIMERS);
  const [burner, setBurner] = useState(1);
  const [isBig, setIsBig] = useState(false);
  const [view, setView] = useState('step');
  const [isPantryOpen, setIsPantryOpen] = useState(false);
  const [isStoveOpen, setIsStoveOpen] = useState(false);

  const isOver = index >= STEPS.length;
  const step = STEPS[index] as Step | undefined;
  const used = usedIn(step);
  const isTicking = timers.some(timer => timer?.isRunning && timer.left > 0);

  useEffect(() => {
    if (!isTicking) return undefined;
    const tick = window.setInterval(
      () =>
        setTimers(list =>
          list.map(timer => {
            if (!timer?.isRunning || timer.left === 0) return timer;
            const left = timer.left - 1;
            return {...timer, left, isRunning: left > 0};
          }),
        ),
      1000,
    );
    return () => window.clearInterval(tick);
  }, [isTicking]);

  function goTo(next: number) {
    const place = Math.min(STEPS.length, Math.max(0, next));
    setIndex(place);
    setReached(value => Math.max(value, place));
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, [role="radiogroup"], dialog')) return;
      const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (by === 0) return;
      setIndex(value => {
        const place = Math.min(STEPS.length, Math.max(0, value + by));
        setReached(old => Math.max(old, place));
        return place;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const setTimer = (place: number, change: (timer: Timer) => Timer | null) =>
    setTimers(list => list.map((timer, position) => (position === place && timer ? change(timer) : timer)));
  function startTimer(place: number, name: string, minutes: number) {
    setTimers(list => list.map((timer, position) => (position === place ? {name, total: minutes * 60, left: minutes * 60, isRunning: true} : timer)));
    setBurner(place);
  }
  function restart() {
    setIndex(0);
    setReached(0);
    setGathered([]);
    setTimers([null, null, null, null]);
  }

  // ---- ingredients ----
  const pantry = (
    <div {...stylex.props(s.pantry)}>
      <div {...stylex.props(s.servings)}>
        <span aria-live="polite" {...stylex.props(s.servingsText, s.num)}>
          Serves {servings}
        </span>
        <span {...stylex.props(s.stepper)}>
          <IconButton
            label="One fewer serving"
            variant="secondary"
            size="lg"
            isDisabled={servings <= 1}
            icon={<Icon icon={MinusIcon} size="sm" />}
            onClick={() => setServings(value => Math.max(1, value - 1))}
          />
          <IconButton
            label="One more serving"
            variant="secondary"
            size="lg"
            isDisabled={servings >= 12}
            icon={<Icon icon={PlusIcon} size="sm" />}
            onClick={() => setServings(value => Math.min(12, value + 1))}
          />
        </span>
      </div>
      <div {...stylex.props(s.pantryIn)}>
        {(isPhone || !isWide) && (
          <SegmentedControl label="Units" layout="fill" size="lg" value={system} onChange={value => setSystem(value as System)}>
            <SegmentedControlItem value="us" label="Cups" />
            <SegmentedControlItem value="metric" label="Grams" />
          </SegmentedControl>
        )}
        {GROUPS.map(group => (
          <section key={group}>
            <h2 {...stylex.props(s.group)}>{group}</h2>
            {INGREDIENTS.filter(item => item.group === group).map(item => {
              const isOut = gathered.includes(item.id);
              const isNow = used.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="checkbox"
                  aria-checked={isOut}
                  onClick={() => setGathered(list => (isOut ? list.filter(id => id !== item.id) : [...list, item.id]))}
                  {...stylex.props(s.item, isNow && s.itemNow, isOut && s.itemOut)}>
                  <span {...stylex.props(s.box, isOut && s.boxOn)}>
                    {isOut && <Icon icon={CheckIcon} size="xsm" color="inherit" strokeWidth={3.5} />}
                  </span>
                  <span {...stylex.props(s.amount, isOut && s.amountOut)}>{amountText(item, servings, system)}</span>
                  <span>
                    {nameText(item, servings)}
                    {item.prep && <span {...stylex.props(s.sub)}>{item.prep}</span>}
                  </span>
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );

  // ---- stove ----
  const chosen = timers[burner];
  const running = timers.filter(timer => timer !== null).length;
  const stove = (
    <div {...stylex.props(s.stoveWrap)}>
      <div {...stylex.props(s.stoveTop)}>
        <h2 {...stylex.props(s.h2)}>Timers</h2>
        <span {...stylex.props(s.sub)}>{isTicking ? \`\${timers.filter(timer => timer?.isRunning).length} counting\` : 'None counting'}</span>
      </div>
      <div role="group" aria-label="Stove" {...stylex.props(s.glass)}>
        {timers.map((timer, place) => (
          <button
            key={place}
            type="button"
            aria-pressed={place === burner && timer !== null}
            aria-label={
              timer
                ? \`\${timer.name}, \${timer.left === 0 ? 'done' : \`\${clock(timer.left)} left\${timer.isRunning ? '' : ', paused'}\`}\`
                : \`Burner \${place + 1}, start a 5 minute timer\`
            }
            onClick={() => (timer ? setBurner(place) : startTimer(place, 'Timer', 5))}
            {...stylex.props(s.burner, place === burner && timer !== null && s.burnerOn)}>
            <Coil timer={timer} />
            <span {...stylex.props(s.burnerName)}>
              {timer ? (timer.left === 0 ? \`\${timer.name} done\` : timer.isRunning ? timer.name : \`\${timer.name}, paused\`) : '5 min'}
            </span>
          </button>
        ))}
      </div>
      {chosen ? (
        <div {...stylex.props(s.controls)}>
          <span role="status" {...stylex.props(s.servingsText)}>
            {chosen.left === 0 ? \`\${chosen.name}: time is up\` : chosen.name}
          </span>
          <div {...stylex.props(s.controlRow)}>
            {chosen.left > 0 && (
              <Button
                label={chosen.isRunning ? 'Pause' : 'Resume'}
                variant="secondary"
                size="lg"
                icon={<Icon icon={chosen.isRunning ? PauseIcon : PlayIcon} size="sm" />}
                onClick={() => setTimer(burner, timer => ({...timer, isRunning: !timer.isRunning}))}
              />
            )}
            <Button
              label="1 min"
              variant="secondary"
              size="lg"
              icon={<Icon icon={PlusIcon} size="sm" />}
              onClick={() =>
                setTimer(burner, timer => ({...timer, left: timer.left + 60, total: Math.max(timer.total, timer.left + 60), isRunning: true}))
              }
            />
            <Button
              label={chosen.left === 0 ? 'Clear' : 'Turn off'}
              variant="ghost"
              size="lg"
              onClick={() => setTimer(burner, () => null)}
            />
          </div>
        </div>
      ) : (
        <span {...stylex.props(s.sub)}>Pick an empty burner to start five minutes.</span>
      )}
    </div>
  );

  // ---- step ----
  function sentence(text: string) {
    return text.split(/(\\{\\w+\\})/).map((part, place) => {
      const id = part.match(/^\\{(\\w+)\\}$/)?.[1];
      if (!id) return part;
      const item = BY_ID.get(id);
      const words = item
        ? \`\${amountText(item, servings, system)} \${nameText(item, servings)}\`
        : \`\${servings} \${servings === 1 ? 'bowl' : 'bowls'}\`;
      return (
        <strong key={place} {...stylex.props(s.live)}>
          {words}
        </strong>
      );
    });
  }
  const mine = step?.timer ? timers[step.timer.burner] : null;
  const isMineOn = mine !== null && mine !== undefined && mine.name === step?.timer?.name;

  const cook = (
    <div {...stylex.props(s.main)}>
      <div {...stylex.props(s.stage)}>
        <div {...stylex.props(s.stageIn, isBig && s.stageBig)}>
          <nav aria-label="Steps" {...stylex.props(s.track)}>
            {STEPS.map((item, place) => (
              <button
                key={item.title}
                type="button"
                aria-label={\`Step \${place + 1}, \${item.title}\`}
                aria-current={place === index ? 'step' : undefined}
                onClick={() => goTo(place)}
                {...stylex.props(s.notch)}>
                <span {...stylex.props(s.notchLine, place < reached && s.notchDone, place === index && s.notchNow)} />
              </button>
            ))}
          </nav>
          {step ? (
            <>
              <div key={index} {...stylex.props(s.stepBody)}>
                <span {...stylex.props(s.sub, s.num)}>
                  Step {index + 1} of {STEPS.length}
                </span>
                <h2 {...stylex.props(s.stepTitle, isBig && s.stepTitleBig)}>{step.title}</h2>
                <p {...stylex.props(s.stepText, isBig && s.stepTextBig)}>{sentence(step.text)}</p>
              </div>
              <div {...stylex.props(s.lower)}>
                <div {...stylex.props(s.aside)}>
                  {step.timer && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!step.timer) return;
                        if (isMineOn) {
                          setBurner(step.timer.burner);
                          if (isPhone) setIsStoveOpen(true);
                        } else startTimer(step.timer.burner, step.timer.name, step.timer.minutes);
                      }}
                      {...stylex.props(s.startTimer)}>
                      <span {...stylex.props(s.ember)}>
                        <Icon icon={TimerIcon} size="md" color="inherit" />
                      </span>
                      {isMineOn && mine
                        ? mine.left === 0
                          ? \`\${mine.name} done\`
                          : \`\${clock(mine.left)} left\`
                        : \`Start \${step.timer.minutes} min\`}
                    </button>
                  )}
                  {step.tip && <p {...stylex.props(s.tip)}>{step.tip}</p>}
                </div>
                <div>
                  <Dish finished={index} />
                </div>
              </div>
            </>
          ) : (
            <div {...stylex.props(s.finale)}>
              <div {...stylex.props(s.finaleDish)}>
                <Dish finished={STEPS.length} isFinale />
              </div>
              <h2 {...stylex.props(s.stepTitle)}>Time to eat</h2>
              <span {...stylex.props(s.sub)}>
                {servings === 1 ? 'One bowl' : \`\${servings} bowls\`} of tagliatelle, while it’s hot
              </span>
              <Button label="Cook it again" variant="secondary" size="lg" onClick={restart} />
            </div>
          )}
        </div>
      </div>
      {isPhone && running > 0 && (
        <div {...stylex.props(s.strip)} style={{paddingBlockStart: 12}}>
          {timers.map((timer, place) =>
            timer ? (
              <button
                key={place}
                type="button"
                onClick={() => {
                  setBurner(place);
                  setIsStoveOpen(true);
                }}
                {...stylex.props(s.pill)}>
                <span {...stylex.props(s.pillDot, timer.left === 0 && s.pillDone)} />
                {timer.name} {timer.left === 0 ? 'done' : clock(timer.left)}
              </button>
            ) : null,
          )}
        </div>
      )}
      <div {...stylex.props(s.nav)}>
        {isPhone ? (
          <IconButton
            label="Back"
            variant="secondary"
            size="lg"
            isDisabled={index === 0}
            icon={<Icon icon={ArrowLeftIcon} size="md" />}
            onClick={() => goTo(index - 1)}
          />
        ) : (
          <Button
            label="Back"
            variant="ghost"
            size="lg"
            isDisabled={index === 0}
            icon={<Icon icon={ArrowLeftIcon} size="sm" />}
            onClick={() => goTo(index - 1)}
          />
        )}
        {!isOver && (
          <button type="button" onClick={() => goTo(index + 1)} {...stylex.props(s.next)}>
            {index === STEPS.length - 1 ? 'Serve it' : \`Next: \${STEPS[index + 1].title.toLowerCase()}\`}
            <Icon icon={ArrowRightIcon} size="md" color="inherit" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <h1 {...stylex.props(s.title)}>Burst tomato tagliatelle</h1>
                <span {...stylex.props(s.sub)}>Naomi Ito, 45 minutes</span>
              </div>
              {isWide && (
                <SegmentedControl label="Units" value={system} onChange={value => setSystem(value as System)}>
                  <SegmentedControlItem value="us" label="Cups" />
                  <SegmentedControlItem value="metric" label="Grams" />
                </SegmentedControl>
              )}
              {!isWide && !isPhone && (
                <Button label="Ingredients" variant="secondary" icon={<Icon icon={ListIcon} size="sm" />} onClick={() => setIsPantryOpen(true)} />
              )}
              {!isPhone && (
                <Button
                  label={isBig ? 'Normal view' : 'Large view'}
                  variant="secondary"
                  icon={<Icon icon={isBig ? ZoomOutIcon : ZoomInIcon} size="sm" />}
                  onClick={() => setIsBig(value => !value)}
                />
              )}
            </div>
            {isPhone && (
              <div style={{marginBlockStart: 12}}>
                <SegmentedControl label="View" layout="fill" size="lg" value={view} onChange={setView}>
                  <SegmentedControlItem value="step" label="Step" />
                  <SegmentedControlItem value="pantry" label="Ingredients" />
                </SegmentedControl>
              </div>
            )}
          </LayoutHeader>
        }
        start={
          isWide && !isBig ? (
            <LayoutPanel hasDivider width={336} padding={0} isScrollable={false} label="Ingredients">
              {pantry}
            </LayoutPanel>
          ) : undefined
        }
        end={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={isWide ? 344 : 300} padding={0} isScrollable={false} role="complementary" label="Timers">
              {stove}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Cooking" isScrollable={false}>
            {isPhone && view === 'pantry' ? pantry : cook}
          </LayoutContent>
        }
      />
      {!isWide && !isPhone && (
        <Drawer isOpen={isPantryOpen} onOpenChange={setIsPantryOpen} side="start" width={360} padding={0} label="Ingredients">
          <div style={{display: 'flex', justifyContent: 'flex-end', padding: '8px 12px 0'}}>
            <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsPantryOpen(false)} />
          </div>
          {pantry}
        </Drawer>
      )}
      {isPhone && (
        <BottomSheet isOpen={isStoveOpen} onOpenChange={setIsStoveOpen} padding={0} label="Timers">
          {stove}
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};