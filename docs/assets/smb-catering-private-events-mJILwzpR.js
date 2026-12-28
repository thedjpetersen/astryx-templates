var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Catering & Private Chef — the site for Plenty, four cooks who bring dinner
 * to you.
 *
 * Frame: one scrolling page. Headline over a laid table | the estimate, drawn | the menu for
 * the occasion | who cooks | the date | footer.
 *
 * The estimate is a table. Every guest is a real place setting, seen from
 * above, so eighty people looks like eighty people. The occasion changes the
 * cloth and the menu, the course you look at is what is on the plates, and
 * leaving a course out takes its price away.
 *
 * Responsive contract:
 * - >=1000px: controls and price in one row over the table.
 * - 641-999px: controls stack, menu keeps two columns.
 * - <=640px: the table is drawn taller, one column, links move to a menu.
 *
 * Container policy: ruled menu, no cards. The date form sits on a color band.
 *
 * Fixture policy: fixed menus and prices, one fixed month (June 2027).
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type Diet = 'vegan' | 'gluten' | 'nuts';
const DIETS: {id: Diet; label: string}[] = [
  {id: 'vegan', label: 'No meat or dairy'},
  {id: 'gluten', label: 'No gluten'},
  {id: 'nuts', label: 'No nuts'},
];

type Shape = 'bites' | 'soup' | 'tart' | 'fish' | 'roast' | 'leaves' | 'pasta' | 'cake' | 'fruit';
interface Dish {
  name: string;
  text: string;
  shape: Shape;
  /** Main, second, and small color on the plate. */
  paint: [string, string, string];
}
interface Course extends Dish {
  id: string;
  when: string;
  price: number;
  /** Who cannot eat it as written. The swap suits all three. */
  no: Diet[];
  swap: Dish;
}
type OccasionId = 'wedding' | 'dinner' | 'office';
interface Occasion {
  id: OccasionId;
  label: string;
  guests: number;
  hours: string;
  line: string;
  courses: Course[];
}
const OCCASIONS: Record<OccasionId, Occasion> = {
  wedding: {
    id: 'wedding',
    label: 'Wedding',
    guests: 80,
    hours: 'from the first toast to the last dance',
    line: 'Long tables, big platters, and dinner on time even if the speeches are not.',
    courses: [
      {id: 'w1', when: 'With the drinks', name: 'Things on toast', text: 'Whipped ricotta and peas, smoked trout, tomato with anchovy', price: 14, shape: 'bites', paint: ['#F3D9A4', '#8DBB5A', '#E8644A'], no: ['vegan', 'gluten'], swap: {name: 'Things on crisp potato', text: 'Peas and mint, smoked beetroot, tomato with capers', shape: 'bites', paint: ['#EBC06A', '#8DBB5A', '#B7305C']}},
      {id: 'w2', when: 'As they sit down', name: 'Tomatoes and burrata', text: 'Six kinds of tomato, basil oil, a lot of bread', price: 16, shape: 'leaves', paint: ['#E8432E', '#FFF6E6', '#3F8A4A'], no: ['vegan'], swap: {name: 'Tomatoes and peaches', text: 'Six kinds of tomato, basil oil, crisp chickpeas', shape: 'leaves', paint: ['#E8432E', '#FFB765', '#3F8A4A']}},
      {id: 'w3', when: 'The main event', name: 'Lamb, cooked for nine hours', text: 'Carved at the table, with white beans and salsa verde', price: 38, shape: 'roast', paint: ['#8C4A2C', '#F1E3C4', '#5B8C3A'], no: ['vegan'], swap: {name: 'Squash, cooked for three', text: 'Whole, carved at the table, with white beans and salsa verde', shape: 'roast', paint: ['#E88A2E', '#F1E3C4', '#5B8C3A']}},
      {id: 'w4', when: 'Before the dancing', name: 'Almond and apricot cake', text: 'You cut the first slice. We cut the rest.', price: 12, shape: 'cake', paint: ['#F2C078', '#FFF8EC', '#F0803C'], no: ['vegan', 'nuts', 'gluten'], swap: {name: 'Apricots in rose syrup', text: 'With coconut cream and crushed meringue made from chickpeas', shape: 'fruit', paint: ['#F39A4A', '#FFF8EC', '#E8658C']}},
    ],
  },
  dinner: {
    id: 'dinner',
    label: 'Dinner party',
    guests: 10,
    hours: 'from seven until you throw us out',
    line: 'We cook in your kitchen and leave it cleaner than we found it. You get to sit down.',
    courses: [
      {id: 'd1', when: 'At the counter', name: 'Oysters, three ways', text: 'Raw, grilled with butter, and fried for the unsure', price: 22, shape: 'bites', paint: ['#C9D3D6', '#F5EFE2', '#E9B53C'], no: ['vegan', 'gluten'], swap: {name: 'Artichokes, three ways', text: 'Raw, grilled with oil, and fried for the unsure', shape: 'bites', paint: ['#9DB36A', '#F0E6C2', '#E9B53C']}},
      {id: 'd2', when: 'First', name: 'Crab and saffron pasta', text: 'Rolled in front of whoever is standing around', price: 28, shape: 'pasta', paint: ['#F4C542', '#E8683C', '#4C8A46'], no: ['vegan', 'gluten'], swap: {name: 'Corn and saffron rice', text: 'Stirred in front of whoever is standing around', shape: 'soup', paint: ['#F4C542', '#FFF1C9', '#4C8A46']}},
      {id: 'd3', when: 'Second', name: 'Turbot, brown butter', text: 'One big fish on the bone, with leeks and hazelnuts', price: 46, shape: 'fish', paint: ['#F6EBD6', '#8DB56B', '#B4763A'], no: ['vegan', 'nuts'], swap: {name: 'Leeks, burnt then buttered', text: 'With oil, not butter, whatever it is called, and lentils', shape: 'fish', paint: ['#CFE0A6', '#7A5B3C', '#E9B53C']}},
      {id: 'd4', when: 'Last', name: 'Dark chocolate tart', text: 'Olive oil, salt, and nobody talking for a minute', price: 16, shape: 'tart', paint: ['#4A2419', '#C98B4C', '#FFF4E0'], no: ['vegan', 'gluten'], swap: {name: 'Dark chocolate pot', text: 'Olive oil, salt, and nobody talking for a minute', shape: 'soup', paint: ['#4A2419', '#6B3826', '#FFF4E0']}},
    ],
  },
  office: {
    id: 'office',
    label: 'Office lunch',
    guests: 36,
    hours: 'gone by two, crumbs included',
    line: 'Real plates and no sad sandwiches. People actually leave their desks for it.',
    courses: [
      {id: 'o1', when: 'To pick at', name: 'Flatbread and dips', text: 'Smoked eggplant, walnut and red pepper, yogurt', price: 9, shape: 'bites', paint: ['#E9C388', '#D9482F', '#FFF6E8'], no: ['vegan', 'gluten', 'nuts'], swap: {name: 'Carrots and dips', text: 'Smoked eggplant, red pepper, white bean', shape: 'bites', paint: ['#F08A32', '#D9482F', '#F1E3C4']}},
      {id: 'o2', when: 'Something green', name: 'Crunchy salad', text: 'Cabbage, herbs, lime. It does not wilt in a meeting.', price: 10, shape: 'leaves', paint: ['#7FB84E', '#B45BB0', '#F7D354'], no: [], swap: {name: 'Crunchy salad', text: 'Cabbage, herbs, lime. It does not wilt in a meeting.', shape: 'leaves', paint: ['#7FB84E', '#B45BB0', '#F7D354']}},
      {id: 'o3', when: 'The hot thing', name: 'Chicken with crisp rice', text: 'The bottom of the pan is the best bit, so we make extra', price: 18, shape: 'roast', paint: ['#D98A34', '#FFF1CE', '#4C9150'], no: ['vegan'], swap: {name: 'Eggplant with crisp rice', text: 'The bottom of the pan is the best bit, so we make extra', shape: 'roast', paint: ['#6B3A6B', '#FFF1CE', '#4C9150']}},
      {id: 'o4', when: 'For the walk back', name: 'Brown butter cookies', text: 'Baked in the van outside, so they arrive warm', price: 6, shape: 'tart', paint: ['#C68A4A', '#E8B878', '#4A2419'], no: ['vegan', 'gluten'], swap: {name: 'Cold melon', text: 'Lime, salt, a bit of chili', shape: 'fruit', paint: ['#FF8C5A', '#E9F3C0', '#E8432E']}},
    ],
  },
};
const COOK_COST = 320;
const SERVER_COST = 210;
const GUESTS_PER_COOK = 20;
const GUESTS_PER_SERVER = 14;

/** June 2027 starts on a Tuesday. */
const TAKEN = [4, 5, 11, 12, 13, 18, 19, 23, 26];
const CELLS = Array.from({length: 32}, (_, i) => i - 1);
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const COOKS = [
  {id: 'ade', name: 'Ade', job: 'cooks the meat', text: 'Has never once been in a hurry.', skin: '#5F3A26', hair: '#1A1210', scarf: '#F2B632', back: '#F6B8A0'},
  {id: 'marta', name: 'Marta', job: 'runs the night', text: 'Knows where the fuse box is before you do.', skin: '#EBC19A', hair: '#A33B22', scarf: '#2F6B4F', back: '#C9B6EA'},
  {id: 'jun', name: 'Jun', job: 'does pastry', text: 'Will ask who the difficult uncle is.', skin: '#E3B189', hair: '#17131A', scarf: '#E8432E', back: '#F7DC8B'},
  {id: 'fio', name: 'Fio', job: 'does vegetables', text: 'Has strong feelings about beans.', skin: '#C28455', hair: '#3A2219', scarf: '#5B8CD6', back: '#BBD9A8'},
];

const dollars = (value: number) => \`$\${Math.round(value).toLocaleString('en-US')}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#5B1F5E, #E9B8EC)',
  '--color-text-accent': 'light-dark(#5B1F5E, #E9B8EC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #300C33)',
  '--color-accent-muted': 'light-dark(rgba(91, 31, 94, 0.1), rgba(233, 184, 236, 0.17))',
  '--color-neutral': 'light-dark(rgba(43, 18, 44, 0.075), rgba(250, 236, 250, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #170F1A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #251A29)',
  '--color-background-card': 'light-dark(#FFFFFF, #251A29)',
  '--color-background-popover': 'light-dark(#FFFFFF, #251A29)',
  '--color-text-primary': 'light-dark(#2B122C, #FAEEF9)',
  '--color-text-secondary': 'light-dark(#6C566D, #C3AEC5)',
  '--color-border': 'light-dark(rgba(43, 18, 44, 0.18), rgba(250, 236, 250, 0.2))',
  '--color-track': 'light-dark(rgba(43, 18, 44, 0.2), rgba(250, 236, 250, 0.28))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--pl-lilac': 'light-dark(#E6D3F2, #33203A)',
  '--pl-lilac-deep': 'light-dark(#D3B8E6, #412A4A)',
  '--pl-linen': 'light-dark(#F7C9B8, #A8655A)',
  '--pl-wood': 'light-dark(#B9703F, #7F4A2C)',
  '--pl-wood-deep': 'light-dark(#9C5A2F, #67391F)',
  '--pl-cream': '#FFF8EF',
  '--pl-paper': 'light-dark(#FFD452, #C99A24)',
  '--pl-chair': 'light-dark(#5B1F5E, #9C6AA2)',
  '--pl-plate': 'light-dark(#FFFFFF, #F7F0F4)',
  '--pl-rim': 'light-dark(#DCCFE2, #C5B2C9)',
} as CSSProperties;

/** Over the photograph the main button is cream, day and night. */
const onPhoto = {'--color-accent': '#FFF1DE', '--color-on-accent': '#3A1440', '--color-neutral': 'rgba(255, 248, 239, 0.18)'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = 'Baskerville, "Libre Baskerville", "Baskerville Old Face", "Bitstream Charter", Georgia, serif';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'}, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1280, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 112, [PHONE]: 72}, scrollMarginTop: 0},
  h2: {margin: 0, color: 'inherit', fontFamily: SERIF, fontSize: {default: 50, [PHONE]: 34}, lineHeight: 1.12, fontWeight: 400, letterSpacing: '-0.035em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 540, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  tall: {height: 48, paddingInline: 24, fontSize: 17},
  field: {height: 46},
  seg: {height: {default: 32, [PHONE]: 44}},
  segs: {height: 48, width: '100%'},

  // ---- the long table at dusk ----
  cover: {position: 'relative', height: {default: 'clamp(440px, 37vw, 680px)', [PHONE]: 440}, overflow: 'hidden', backgroundColor: '#1D130D'},
  coverPhoto: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: {default: '50% 42%', [PHONE]: '34% 100%'}},
  coverShade: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(180deg, rgba(24, 14, 9, 0.72) 0%, rgba(24, 14, 9, 0.56) 18%, rgba(24, 14, 9, 0) 40%), linear-gradient(100deg, rgba(24, 14, 9, 0.72) 0%, rgba(24, 14, 9, 0.68) 48%, rgba(24, 14, 9, 0) 76%)', [STACK]: 'linear-gradient(180deg, rgba(24, 14, 9, 0.78) 0%, rgba(24, 14, 9, 0.68) 58%, rgba(24, 14, 9, 0) 88%)'}, pointerEvents: 'none'},
  over: {position: 'relative', color: 'var(--pl-cream)'},
  onPhoto: {height: 44, fontSize: 16, color: 'var(--pl-cream)'},

  // ---- the table ----
  hero: {paddingBlockEnd: {default: 26, [PHONE]: 20}, backgroundColor: 'var(--pl-lilac)', scrollMarginTop: 0},
  bar: {display: 'flex', alignItems: 'center', gap: 4, height: {default: 76, [PHONE]: 64}},
  brand: {marginInlineEnd: 'auto', fontFamily: SERIF, fontStyle: 'italic', fontSize: 30, lineHeight: 1, letterSpacing: '-0.04em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 10},
  small: {height: 44, paddingInline: 20, fontSize: 16, flexShrink: 0},
  h1: {margin: 0, marginBlockStart: {default: 20, [PHONE]: 8}, maxWidth: 760, color: 'inherit', fontFamily: SERIF, fontSize: {default: 'clamp(46px, 5vw, 72px)', [PHONE]: 39}, lineHeight: 1.04, fontWeight: 400, letterSpacing: '-0.045em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: 16, maxWidth: {default: 440, [PHONE]: 330}, color: 'inherit', fontSize: 18, lineHeight: '27px', textWrap: 'pretty'},
  table: {display: 'block', width: '100%', height: {default: 'min(44vh, 440px)', [PHONE]: 300}, marginBlockStart: {default: 14, [PHONE]: 10}},
  zoom: {transitionProperty: 'transform', transitionDuration: {default: '520ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)'},
  dials: {display: 'grid', gridTemplateColumns: {default: '320px minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 18, alignItems: 'center', paddingBlockStart: {default: 24, [PHONE]: 22}},
  occasion: {gridColumnEnd: {default: 'auto', [STACK]: 'span 2', [PHONE]: 'auto'}},
  dial: {display: 'grid', gap: 4},
  dialHead: {display: 'flex', alignItems: 'baseline', gap: 10, fontSize: 18},
  big: {fontFamily: SERIF, fontSize: {default: 46, [PHONE]: 40}, lineHeight: 1.05, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  price: {display: 'grid', textAlign: {default: 'end', [PHONE]: 'start'}, minWidth: 220, maxWidth: {default: 250, [PHONE]: 'none'}, textWrap: 'balance'},

  // ---- the menu ----
  menuTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 24, alignItems: 'end', marginBlockEnd: {default: 28, [PHONE]: 18}},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 8},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: 44,
    paddingInline: 17,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 22,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-neutral)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 550,
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  chipOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  course: {display: 'grid', gridTemplateColumns: {default: '188px minmax(0, 1fr) auto', [PHONE]: '96px minmax(0, 1fr)'}, columnGap: {default: 40, [PHONE]: 16}, rowGap: 6, alignItems: 'center', paddingBlock: {default: 24, [PHONE]: 20}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  courseOff: {opacity: 0.45},
  plateButton: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: '50%',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--color-accent)',
    transitionProperty: 'transform',
    transitionDuration: {default: '300ms', [REDUCED]: '0ms'},
    transform: {default: 'none', ':hover': 'rotate(8deg)'},
  },
  plateArt: {display: 'block', width: '100%', height: 'auto'},
  when: {color: 'var(--color-text-secondary)'},
  dishName: {fontFamily: SERIF, fontSize: {default: 36, [PHONE]: 23}, lineHeight: 1.16, letterSpacing: '-0.035em', textWrap: 'balance'},
  dishText: {marginBlockStart: 6, fontSize: {default: 18, [PHONE]: 16}, lineHeight: {default: '27px', [PHONE]: '24px'}, textWrap: 'pretty'},
  swapped: {color: 'var(--color-text-accent)', fontWeight: 600},
  courseSide: {display: 'flex', flexDirection: {default: 'column', [PHONE]: 'row'}, justifyContent: {default: 'center', [PHONE]: 'space-between'}, alignItems: {default: 'flex-end', [PHONE]: 'center'}, gap: {default: 4, [PHONE]: 12}, gridColumnStart: {default: 'auto', [PHONE]: 2}, fontVariantNumeric: 'tabular-nums'},
  switchBox: {minHeight: 44, display: 'flex', alignItems: 'center'},

  // ---- the cooks ----
  cooks: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: 28, marginBlockStart: {default: 44, [PHONE]: 28}},
  cookArt: {display: 'block', width: '100%', height: 'auto', borderRadius: '50% 50% 0 0'},
  cookName: {marginBlockStart: 14, fontFamily: SERIF, fontSize: {default: 27, [PHONE]: 22}, lineHeight: 1.2, letterSpacing: '-0.03em'},

  // ---- the date ----
  date: {marginBlockStart: {default: 112, [PHONE]: 72}, paddingBlock: {default: 92, [PHONE]: 60}, backgroundColor: 'var(--pl-lilac)', scrollMarginTop: 0},
  dateIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 460px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 36, alignItems: 'start'},
  dateSub: {color: 'inherit'},
  cal: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: {default: 6, [PHONE]: 3}, maxWidth: 560, marginBlockStart: 30, textAlign: 'center'},
  calHead: {gridColumn: '1 / -1', textAlign: 'start', fontFamily: SERIF, fontSize: 27, lineHeight: '36px', letterSpacing: '-0.03em'},
  calWeek: {fontSize: 16, paddingBlockEnd: 4},
  calDay: {
    height: {default: 56, [PHONE]: 46},
    padding: 0,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'var(--color-background-body)', ':hover': 'var(--pl-lilac-deep)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 18,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  calOff: {backgroundColor: {default: 'transparent', ':hover': 'transparent'}, fontWeight: 400, textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', cursor: 'not-allowed'},
  calOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  ask: {display: 'grid', gap: 18},
  plan: {fontFamily: SERIF, fontSize: {default: 29, [PHONE]: 24}, lineHeight: 1.32, letterSpacing: '-0.025em', textWrap: 'pretty'},
  done: {display: 'grid', gap: 16, justifyItems: 'start'},
  doneMark: {display: 'grid', placeItems: 'center', width: 48, height: 48, borderRadius: 24, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14, paddingBlock: 40, color: 'var(--color-text-secondary)'},
});

/** The photograph this page is built around. */
const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-catering-private-events.webp\`;

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ============= PLATES =============

/** Food seen from above, inside a circle of 40. */
const FOOD: Record<Shape, (paint: Dish['paint']) => ReactNode> = {
  bites: ([a, b, c]) => (
    <>
      {[
        [-15, -13, b],
        [15, -11, c],
        [0, 16, b],
      ].map(([x, y, top]) => (
        <g key={\`\${x}\`} transform={\`translate(\${x} \${y}) rotate(\${Number(x) * 2})\`}>
          <rect x="-13" y="-9" width="26" height="18" rx="6" fill={a} />
          <path d="M-9-2c4-6 14-6 18 0-2 6-16 6-18 0Z" fill={String(top)} />
          <circle cx="-3" cy="-1" r="2" fill="#FFFFFF" opacity="0.85" />
          <circle cx="4" cy="1" r="1.800" fill={c} />
        </g>
      ))}
    </>
  ),
  soup: ([a, b, c]) => (
    <>
      <circle r="31" fill={a} />
      <path d="M-20-6c8-14 24-14 34-2-8 0-10 8-18 8s-10-6-16-6Z" fill={b} />
      <path d="M-14 13c8 6 18 6 26-1" stroke={b} strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="11" cy="-12" r="3" fill={c} />
      <circle cx="-3" cy="8" r="2.500" fill={c} />
      <circle cx="-15" cy="4" r="2.500" fill={c} />
      <circle cx="16" cy="4" r="2" fill={c} />
    </>
  ),
  tart: ([a, b, c]) => (
    <>
      <circle r="28" fill={b} />
      <circle r="28" fill="none" stroke="#000000" strokeWidth="3" strokeDasharray="4 4" opacity="0.14" />
      <circle r="23" fill={a} />
      <circle cx="8" cy="7" r="9" fill={c} />
      <path d="M-14-8l4 3M-6-14l3 4M-15 4l5 1M2-12l4 2" stroke={c} strokeWidth="2.500" strokeLinecap="round" />
    </>
  ),
  fish: ([a, b, c]) => (
    <>
      <path d="M-30 13c14 10 44 8 58-6" stroke={b} strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M-28 20c14 6 34 6 46-3" stroke={b} strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.6" />
      <path d="M-30-2c6-18 42-24 58-8 4 12-10 20-30 20S-34 8-30-2Z" fill={a} />
      <path d="M-18-6l12 10M-4-10l12 12M10-12l10 10" stroke="#000000" strokeWidth="2" opacity="0.16" strokeLinecap="round" />
      <circle cx="-8" cy="-12" r="3" fill={c} />
      <circle cx="6" cy="8" r="3" fill={c} />
      <circle cx="18" cy="-8" r="2.500" fill={c} />
      <circle cx="-22" cy="6" r="2.500" fill={c} />
    </>
  ),
  roast: ([a, b, c]) => (
    <>
      <circle r="29" fill={b} />
      {[
        [-16, 14],
        [-4, 20],
        [10, 17],
        [20, 8],
        [-22, 2],
      ].map(([x, y]) => (
        <ellipse key={x} cx={x} cy={y} rx="5" ry="3.500" fill="#FFFFFF" opacity="0.6" transform={\`rotate(\${x * 3} \${x} \${y})\`} />
      ))}
      <path d="M-24-6c2-16 20-22 34-16 14 4 18 18 8 24-12 8-44 8-42-8Z" fill={a} />
      <path d="M-14-14l8 16M-2-20l8 20M10-20l6 18" stroke="#000000" strokeWidth="3" opacity="0.18" strokeLinecap="round" />
      <path d="M-18 6c6-8 10 2 16-4s10 4 18-2" stroke={c} strokeWidth="6" strokeLinecap="round" fill="none" />
    </>
  ),
  leaves: ([a, b, c]) => (
    <>
      {[
        [-15, -13, a, 11],
        [14, -15, b, 12],
        [18, 10, a, 10],
        [-2, 18, b, 10],
        [-19, 9, a, 9],
        [0, 0, b, 11],
        [3, -8, a, 6],
      ].map(([x, y, paint, r]) => (
        <circle key={\`\${x}\${y}\`} cx={Number(x)} cy={Number(y)} r={Number(r)} fill={String(paint)} />
      ))}
      {[0, 72, 144, 216, 288].map(turn => (
        <path key={turn} d="M0-10c6-6 14-6 18 0-4 6-12 6-18 0Z" fill={c} transform={\`rotate(\${turn}) translate(2 -8)\`} />
      ))}
    </>
  ),
  pasta: ([a, b, c]) => (
    <>
      <circle r="27" fill={a} />
      <path d="M-20 0a20 20 0 0 1 36-12M20 2A20 20 0 0 1-14 14M-12 2a12 12 0 0 1 20-8M12 0A12 12 0 0 1-6 10M-4 0a4 4 0 0 1 8 0" stroke="#000000" strokeWidth="2.600" opacity="0.2" fill="none" strokeLinecap="round" />
      <path d="M-12-14l10 4M10 8l10-4M-10 14l8-4" stroke={b} strokeWidth="6.500" strokeLinecap="round" />
      <circle cx="10" cy="-12" r="2.500" fill={c} />
      <circle cx="-16" cy="4" r="2.500" fill={c} />
      <circle cx="4" cy="20" r="2.500" fill={c} />
    </>
  ),
  cake: ([a, b, c]) => (
    <>
      <path d="M-26 12L22-20c8 8 10 22 4 32Z" fill={b} />
      <path d="M-26 12h52l-2 11h-46Z" fill={a} />
      <path d="M-24 17h49" stroke={b} strokeWidth="3" />
      <circle cx="10" cy="-4" r="6" fill={c} />
      <circle cx="17" cy="5" r="5" fill={c} />
      <circle cx="0" cy="4" r="4" fill={c} />
      <path d="M-24-16l6 3M-14-24l3 6M-27-4l6-1" stroke={c} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  fruit: ([a, b, c]) => (
    <>
      <circle cy="4" r="24" fill={b} />
      {[-60, -20, 20, 60, 180].map((turn, i) => (
        <g key={turn} transform={\`rotate(\${turn}) translate(0 -13)\`}>
          <path d="M-12 4c0-16 24-16 24 0 0 8-24 8-24 0Z" fill={a} />
          <path d="M-7 0c2-7 12-7 14 0" stroke="#FFFFFF" strokeWidth="2" opacity="0.5" fill="none" />
          {i === 2 && <circle cy="3" r="3" fill="#8A3F1C" />}
        </g>
      ))}
      <path d="M-16 20l7 2M4 24l7-3M18 14l4 5" stroke={c} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
};

function Plate({dish}: {dish: Dish}) {
  return (
    <g>
      <circle cy="2.500" r="43" fill="#2B0F2C" opacity="0.15" />
      <circle r="43" fill="var(--pl-plate)" />
      <circle r="34" fill="none" stroke="var(--pl-rim)" strokeWidth="2" />
      {FOOD[dish.shape](dish.paint)}
    </g>
  );
}

const dishFor = (course: Course, diets: Diet[]): Dish => (course.no.some(id => diets.includes(id)) ? course.swap : course);

// ============= THE TABLE =============

const PETAL = ['#F48FB1', '#FFFFFF', '#F6C453', '#D7655A', '#C9A6EC'];

/** What runs down the middle, repeated every other seat. */
function Middle({occasion, at}: {occasion: OccasionId; at: number}) {
  if (occasion === 'wedding') {
    return at % 3 === 2 ? (
      <g>
        <circle r="13" fill="#FFF2C4" />
        <circle r="7" fill="#FFB53C" />
        <circle r="24" fill="#FFE08A" opacity="0.28" />
      </g>
    ) : (
      <g>
        <path d="M-46 0c10-16 30-18 46-10 16-8 36-6 46 10-12 14-32 16-46 8-16 8-36 6-46-8Z" fill="#5E8F57" />
        {[-28, -10, 9, 27].map((x, i) => (
          <g key={x} transform={\`translate(\${x} \${i % 2 === 0 ? -5 : 6})\`}>
            <circle r="11" fill={PETAL[(at + i) % 5]} />
            <circle r="4" fill="#7A2F4F" opacity="0.5" />
          </g>
        ))}
      </g>
    );
  }
  if (occasion === 'dinner') {
    return at % 2 === 0 ? (
      <g>
        <circle r="30" fill="#FFD27A" opacity="0.3" />
        <circle r="13" fill="#E9B53C" />
        <circle r="8" fill="#FFF6DC" />
        <circle r="3" fill="#F0803C" />
      </g>
    ) : (
      <g>
        <circle r="15" fill="#1F4F2B" />
        <circle r="6" fill="#7A1F2C" />
        <path d="M22-10h26v20H22Z" fill="#E8C690" />
        <path d="M27-6v12M34-6v12M41-6v12" stroke="#B98248" strokeWidth="3" />
      </g>
    );
  }
  return at % 2 === 0 ? (
    <g>
      <circle r="21" fill="#FFFFFF" />
      <circle r="16" fill="#BFE6EE" />
      <circle cx="-5" cy="-4" r="5" fill="#F5E04A" />
      <circle cx="6" cy="4" r="4.500" fill="#7FB84E" />
    </g>
  ) : (
    <g>
      <rect x="-38" y="-18" width="76" height="36" rx="8" fill="#5B1F5E" />
      <circle cx="-20" r="12" fill="#E9C388" />
      <circle cx="4" cy="-3" r="12" fill="#E3B26C" />
      <circle cx="24" cy="4" r="10" fill="#E9C388" />
    </g>
  );
}

function TableTop({occasion, guests, dish, isPhone}: {occasion: OccasionId; guests: number; dish: Dish; isPhone: boolean}) {
  const wide = isPhone ? 780 : 1440;
  const high = isPhone ? 600 : 500;
  const pitch = 100;
  const deep = 226;
  const step = deep + 100;
  const sizeWith = (count: number) => Math.min(1.5, (wide - 60) / (Math.ceil(guests / count / 2) * pitch + 36), (high - 16) / (count * step - 24));
  // As many tables as it takes to draw the plates as large as possible.
  const tables = [1, 2, 3, 4, 5].reduce((best, count) => (sizeWith(count) > sizeWith(best) ? count : best), 1);
  const k = sizeWith(tables);
  const onEach = Math.ceil(guests / tables / 2) * 2;
  const across = onEach / 2;
  const long = across * pitch + 36;
  const cloth = occasion === 'wedding' ? 'var(--pl-linen)' : occasion === 'dinner' ? 'var(--pl-wood)' : 'var(--pl-paper)';
  return (
    <svg viewBox={\`0 0 \${wide} \${high}\`} role="img" aria-label={\`\${tables === 1 ? 'One long table' : \`\${tables} long tables\`} set for \${guests}, with \${dish.name.toLowerCase()} on every plate\`} {...stylex.props(s.table)}>
      <defs>
        <g id="pl-place">
          <Plate dish={dish} />
          <path d="M-47-14v28" stroke="#A79BAE" strokeWidth="4" strokeLinecap="round" />
          <path d="M47-14v28" stroke="#A79BAE" strokeWidth="3" strokeLinecap="round" />
        </g>
      </defs>
      <g style={{transform: \`translate(\${wide / 2}px, \${high / 2}px) scale(\${k})\`}} {...stylex.props(s.zoom)}>
        {Array.from({length: tables}, (_, t) => {
          const seated = Math.min(onEach, Math.max(0, guests - t * onEach));
          const cy = (t - (tables - 1) / 2) * step;
          return (
            <g key={t} transform={\`translate(0 \${cy})\`}>
              {Array.from({length: seated}, (_, i) => {
                const x = (Math.floor(i / 2) - (across - 1) / 2) * pitch;
                const side = i % 2 === 0 ? -1 : 1;
                return <rect key={i} x={x - 27} y={side * (deep / 2 + 6) - 20} width="54" height="40" rx="15" fill="var(--pl-chair)" />;
              })}
              <rect x={-long / 2} y={-deep / 2 + 6} width={long} height={deep} rx="16" fill="#2B0F2C" opacity="0.18" />
              <rect x={-long / 2} y={-deep / 2} width={long} height={deep} rx="16" fill={cloth} />
              {occasion === 'dinner' && <path d={\`M\${-long / 2} -60H\${long / 2}M\${-long / 2} 0H\${long / 2}M\${-long / 2} 60H\${long / 2}\`} stroke="var(--pl-wood-deep)" strokeWidth="3" />}
              {occasion === 'office' && <path d={\`M\${-long / 2} -14H\${long / 2}M\${-long / 2} 14H\${long / 2}\`} stroke="#FFFFFF" strokeWidth="6" opacity="0.6" />}
              {occasion === 'wedding' && <rect x={-long / 2 + 8} y={-deep / 2 + 8} width={long - 16} height={deep - 16} rx="10" fill="none" stroke="var(--pl-rim)" strokeWidth="2" strokeDasharray="2 7" />}
              {Array.from({length: across}, (_, i) => (
                <g key={i} transform={\`translate(\${(i - (across - 1) / 2) * pitch} 0) scale(0.92)\`}>
                  <Middle occasion={occasion} at={i} />
                </g>
              ))}
              {Array.from({length: seated}, (_, i) => {
                const x = (Math.floor(i / 2) - (across - 1) / 2) * pitch;
                const side = i % 2 === 0 ? -1 : 1;
                return <use key={i} href="#pl-place" transform={\`translate(\${x} \${side * 66}) scale(0.9)\`} />;
              })}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function CookPicture({cook}: {cook: (typeof COOKS)[number]}) {
  const {id, skin, hair, scarf, back} = cook;
  return (
    <svg viewBox="0 0 280 330" role="img" aria-label={\`Portrait of \${cook.name}\`} style={{backgroundColor: back}} {...stylex.props(s.cookArt)}>
      {id === 'marta' && <path d="M78 250c-16-80-8-160 62-162s80 84 62 162c-24 14-100 14-124 0Z" fill={hair} />}
      <path d="M22 340c0-70 30-104 84-112 12 14 56 14 68 0 54 8 84 42 84 112Z" fill="#FFFFFF" />
      <path d="M116 190h48v46c-12 14-36 14-48 0Z" fill={skin} />
      <path d="M116 206c14 14 34 14 48 0v14c-14 12-34 12-48 0Z" fill="#000000" opacity="0.14" />
      <path d="M100 226c24 22 56 22 80 0l10 18c-30 26-70 26-100 0Z" fill={scarf} />
      <path d="M92 340v-68h96v68Z" fill="#5B1F5E" />
      <ellipse cx="140" cy="152" rx="46" ry="54" fill={skin} />
      <circle cx="95" cy="156" r="9" fill={skin} />
      <circle cx="185" cy="156" r="9" fill={skin} />
      {id === 'ade' && (
        <g>
          <path d="M94 140c-2-40 18-56 46-56s48 16 46 56c-8-22-20-28-46-28s-38 6-46 28Z" fill={hair} />
          <path d="M100 172c2 36 18 46 40 46s38-10 40-46c-10 14-20 16-40 16s-30-2-40-16Z" fill={hair} />
        </g>
      )}
      {id === 'marta' && <path d="M92 150c-2-44 18-62 50-62s50 20 46 62c-10-10-16-20-20-34-20 14-50 16-60 14-4 10-10 16-16 20Z" fill={hair} />}
      {id === 'jun' && <path d="M90 152c-6-50 18-72 52-72s56 24 48 72c-6-6-8-14-10-24H100c-2 10-4 18-10 24Z" fill={hair} />}
      {id === 'fio' && (
        <g fill={hair}>
          <circle cx="140" cy="74" r="25" />
          <path d="M92 148c-4-42 16-60 48-60s52 18 48 60c-8-20-22-34-48-34s-40 14-48 34Z" />
        </g>
      )}
      <circle cx="123" cy="152" r="4.500" fill="#1B0F14" />
      <circle cx="157" cy="152" r="4.500" fill="#1B0F14" />
      <path d="M114 139c6-4 12-4 17-1M149 138c5-3 11-3 17 1" stroke="#1B0F14" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.65" />
      <path d="M140 156c-3 8-5 11-1 13h5" stroke="#1B0F14" strokeWidth="2.500" strokeLinecap="round" fill="none" opacity="0.4" />
      <path d={id === 'ade' ? 'M126 190q14 8 28 0' : 'M124 182q16 13 32 0'} stroke={id === 'ade' ? '#F6D9C2' : '#1B0F14'} strokeWidth="3.500" strokeLinecap="round" fill="none" opacity="0.85" />
      {id === 'jun' && <path d="M104 152a18 17 0 1 0 36 0a18 17 0 1 0 -36 0ZM140 152a18 17 0 1 0 36 0a18 17 0 1 0 -36 0Z" fill="none" stroke="#1B0F14" strokeWidth="3" />}
    </svg>
  );
}

// ============= PAGE =============

const LINKS = [
  {id: 'pl-menu', label: 'The menu'},
  {id: 'pl-cooks', label: 'Who cooks'},
];

export default function SmbCateringPrivateEvents() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [occasionId, setOccasionId] = useState<OccasionId>('dinner');
  const [guests, setGuests] = useState(OCCASIONS.dinner.guests);
  const [left, setLeft] = useState<string[]>([]);
  const [shownId, setShownId] = useState('d2');
  const [diets, setDiets] = useState<Diet[]>([]);
  const [day, setDay] = useState(25);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);

  const occasion = OCCASIONS[occasionId];
  const served = occasion.courses.filter(course => !left.includes(course.id));
  const shown = occasion.courses.find(course => course.id === shownId) ?? occasion.courses[2];
  const food = served.reduce((sum, course) => sum + course.price, 0) * guests;
  const cooks = Math.ceil(guests / GUESTS_PER_COOK);
  const servers = Math.ceil(guests / GUESTS_PER_SERVER);
  const total = food + cooks * COOK_COST + servers * SERVER_COST;
  const weekday = WEEKDAYS[(day + 1) % 7];

  const pick = (id: string) => {
    const next = id as OccasionId;
    setOccasionId(next);
    setGuests(OCCASIONS[next].guests);
    setShownId(OCCASIONS[next].courses[1].id);
    setLeft([]);
    setSent(false);
  };
  const flip = (course: Course) => {
    const isOut = left.includes(course.id);
    if (!isOut && served.length === 1) return;
    setLeft(now => (isOut ? now.filter(id => id !== course.id) : [...now, course.id]));
    const other = served.find(item => item.id !== course.id);
    if (isOut) setShownId(course.id);
    else if (course.id === shownId && other) setShownId(other.id);
  };
  const send = () => {
    if (/^\\S+@\\S+\\.\\S+$/.test(email)) setSent(true);
    else setError('We need an email to write back to');
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header style={onPhoto} {...stylex.props(s.cover)}>
        <img src={PHOTO} alt="A long linen table laid under string lights at dusk, with roast vegetables, figs, bread, wine, and candles down the middle" width={1280} height={720} fetchPriority="high" {...stylex.props(s.coverPhoto)} />
        <span aria-hidden {...stylex.props(s.coverShade)} />
        <div {...stylex.props(s.wrap, s.over)}>
          <div {...stylex.props(s.bar)}>
            <span {...stylex.props(s.brand)}>Plenty</span>
            <nav aria-label="Main" {...stylex.props(s.links)}>
              {LINKS.map(link => (
                <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.onPhoto} />
              ))}
            </nav>
            <Button variant="primary" label="Pick a date" onClick={() => goTo('pl-date')} xstyle={s.small} />
            {isPhone && (
              <DropdownMenu
                hasChevron={false}
                button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.onPhoto}}
                items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
              />
            )}
          </div>
          <h1 {...stylex.props(s.h1)}>Tell us how many and we will set the table</h1>
          <p {...stylex.props(s.lede)}>{occasion.line}</p>
        </div>
      </header>

      <main>
        <section id="pl-top" aria-label="Estimate" {...stylex.props(s.hero)}>
          <div {...stylex.props(s.wrap, s.dials)}>
            <div {...stylex.props(s.occasion)}>
              <SegmentedControl label="Occasion" size="lg" layout="fill" value={occasionId} onChange={pick} xstyle={s.segs}>
                <SegmentedControlItem xstyle={s.seg} value="wedding" label="Wedding" />
                <SegmentedControlItem xstyle={s.seg} value="dinner" label="Dinner" />
                <SegmentedControlItem xstyle={s.seg} value="office" label="Office" />
              </SegmentedControl>
            </div>
            <div {...stylex.props(s.dial)}>
              <div {...stylex.props(s.dialHead)}>
                <span {...stylex.props(s.big)}>{guests}</span>
                <span>people, {occasion.hours}</span>
              </div>
              <Slider label="Guests" isLabelHidden valueDisplay="none" min={4} max={120} step={2} value={guests} onChange={(value: number) => setGuests(value)} formatValue={value => \`\${value} guests\`} />
            </div>
            <div aria-live="polite" {...stylex.props(s.price)}>
              <span {...stylex.props(s.big)}>{dollars(total)}</span>
              <span>
                about {dollars(total / guests)} a person, with {cooks === 1 ? 'one cook' : \`\${cooks} cooks\`} and {servers === 1 ? 'one server' : \`\${servers} servers\`}
              </span>
            </div>
          </div>
          <TableTop occasion={occasionId} guests={guests} dish={dishFor(shown, diets)} isPhone={isPhone} />
        </section>

        <section id="pl-menu" {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.menuTop)}>
            <div>
              <h2 {...stylex.props(s.h2)}>What is on the plates</h2>
              <p {...stylex.props(s.sub)}>Press a plate to see it on the table. Leave a course out if you would rather have more dancing.</p>
            </div>
            <div role="group" aria-label="Food to avoid" {...stylex.props(s.chips)}>
              {DIETS.map(diet => {
                const isOn = diets.includes(diet.id);
                return (
                  <button key={diet.id} type="button" aria-pressed={isOn} onClick={() => setDiets(now => (isOn ? now.filter(id => id !== diet.id) : [...now, diet.id]))} {...stylex.props(s.chip, isOn && s.chipOn)}>
                    {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                    {diet.label}
                  </button>
                );
              })}
            </div>
          </div>
          {occasion.courses.map(course => {
            const dish = dishFor(course, diets);
            const isOut = left.includes(course.id);
            const isSwapped = dish !== course;
            return (
              <article key={course.id} {...stylex.props(s.course)}>
                <button
                  type="button"
                  aria-label={\`Put \${dish.name} on the table\`}
                  onClick={() => {
                    setShownId(course.id);
                    if (isOut) flip(course);
                    document.getElementById('pl-top')?.scrollIntoView({block: 'start'});
                  }}
                  {...stylex.props(s.plateButton, isOut && s.courseOff)}
                >
                  <svg viewBox="-48 -48 96 98" aria-hidden {...stylex.props(s.plateArt)}>
                    <circle r="47" fill="var(--pl-lilac)" />
                    <g transform="scale(0.94)">
                      <Plate dish={dish} />
                    </g>
                  </svg>
                </button>
                <div {...stylex.props(isOut && s.courseOff)}>
                  <div {...stylex.props(s.when)}>{course.when}</div>
                  <div {...stylex.props(s.dishName)}>{dish.name}</div>
                  <div {...stylex.props(s.dishText)}>
                    {dish.text}
                    {isSwapped && <span {...stylex.props(s.swapped)}>. Swapped for you</span>}
                  </div>
                </div>
                <div {...stylex.props(s.courseSide)}>
                  <span>\${course.price} a person</span>
                  <div {...stylex.props(s.switchBox)}>
                    <Switch label={\`Serve \${dish.name}\`} isLabelHidden value={!isOut} onChange={() => flip(course)} />
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        <section id="pl-cooks" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Four of us, and a van</h2>
          <p {...stylex.props(s.sub)}>We met in a hotel kitchen with no windows. Now we work in other people’s, and most of them have a dog.</p>
          <div {...stylex.props(s.cooks)}>
            {COOKS.map(cook => (
              <article key={cook.id}>
                <CookPicture cook={cook} />
                <div {...stylex.props(s.cookName)}>
                  {cook.name} {cook.job}
                </div>
                <div {...stylex.props(s.quiet)}>{cook.text}</div>
              </article>
            ))}
          </div>
        </section>

        <section id="pl-date" {...stylex.props(s.date)}>
          <div {...stylex.props(s.wrap, s.dateIn)}>
            <div>
              <h2 {...stylex.props(s.h2)}>Is your day free?</h2>
              <p {...stylex.props(s.sub, s.dateSub)}>We do one event a day, so once it is yours nobody else gets us.</p>
              <div role="group" aria-label="June" {...stylex.props(s.cal)}>
                <div {...stylex.props(s.calHead)}>June</div>
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(name => (
                  <span key={name} {...stylex.props(s.calWeek)}>
                    {name}
                  </span>
                ))}
                {CELLS.map(cell => {
                  const isOn = cell === day;
                  const isOff = TAKEN.includes(cell);
                  if (cell < 1) return <span key={cell} />;
                  return (
                    <button
                      key={cell}
                      type="button"
                      disabled={isOff}
                      aria-pressed={isOn}
                      aria-label={\`June \${cell}\${isOff ? ', taken' : ''}\`}
                      onClick={() => {
                        setDay(cell);
                        setSent(false);
                      }}
                      {...stylex.props(s.calDay, isOff && s.calOff, isOn && s.calOn)}
                    >
                      {cell}
                    </button>
                  );
                })}
              </div>
            </div>
            {isSent ? (
              <div role="status" {...stylex.props(s.done)}>
                <span {...stylex.props(s.doneMark)}>
                  <Icon icon={CheckIcon} size="md" color="inherit" />
                </span>
                <div {...stylex.props(s.plan)}>We have penciled you in for {weekday}, June {day}.</div>
                <span>Marta will write to {email} by tomorrow with a tasting date. We hold the day for a week, and you owe us nothing until you have eaten.</span>
                <Button variant="secondary" label="Change the plan" onClick={() => setSent(false)} xstyle={s.tall} />
              </div>
            ) : (
              <div {...stylex.props(s.ask)}>
                <div aria-live="polite" {...stylex.props(s.plan)}>
                  {occasion.label} for {guests} on {weekday}, June {day}. {['No courses', 'One course', 'Two courses', 'Three courses', 'Four courses'][served.length]}, starting with {dishFor(served[0], diets).name.toLowerCase()}. About {dollars(total)}.
                </div>
                <TextInput
                  size="lg"
                  type="email"
                  label="Your email"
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
                <Button variant="primary" label={\`Ask for June \${day}\`} onClick={send} xstyle={s.tall} />
                <span>This is not a bill. The price settles after the tasting, and it usually goes down.</span>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.wrap, s.footer)}>
        <span>Plenty, from a kitchen behind 9 Orchard Lane</span>
        <span>We go as far as two hours away, further if there is a lake</span>
      </footer>
    </div>
  );
}
`;export{e as default};