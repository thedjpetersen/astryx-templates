var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Neighborhood Restaurant & Bistro — the site for Odile, eleven tables on a
 * corner.
 *
 * Frame: one scrolling page. Painted sign and the room at dusk | booking strip
 * | the menu with its glass of wine | the floor plan | the chef | hours and map
 * | footer.
 *
 * The hero is the room itself, just before service. You do not book "a
 * table", you book table 7: the floor plan shows which ones are free for your
 * party at that hour. Press a dish and the glass beside the menu fills with the
 * wine we would pour.
 *
 * Responsive contract:
 * - >=1000px: menu beside the glass, plan beside the choices.
 * - 641-999px: everything in one column, menu keeps two columns.
 * - <=640px: the photograph crops to the candle, one column, links move to a menu.
 *
 * Container policy: one paper menu and one floor plan. No other cards.
 *
 * Fixture policy: a fixed week in April 2027. Which tables are taken comes from
 * a fixed formula, so it never changes between loads.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, FlameIcon, LeafIcon, MenuIcon, MinusIcon, PlusIcon, WheatOffIcon} from 'lucide-react';

// ============= FIXTURES =============

type Diet = 'v' | 'gf' | 'hot';
interface Wine {
  name: string;
  from: string;
  note: string;
  price: number;
  color: string;
}
const WINES = {
  muscadet: {name: 'Muscadet sur lie', from: 'Loire, 2024', note: 'Salty and sharp. It does what a squeeze of lemon does.', price: 12, color: '#EBD98A'},
  aligote: {name: 'Aligoté', from: 'Burgundy, 2023', note: 'Green apple and a little chalk. Good with anything from the garden.', price: 13, color: '#E8CF72'},
  orange: {name: 'Skin-contact Pinot Gris', from: 'Alsace, 2023', note: 'Tea, apricot, a bit of grip. The only thing that keeps up with chili.', price: 15, color: '#E08B47'},
  rose: {name: 'Bandol rosé', from: 'Provence, 2025', note: 'Dry, more savory than fruity. We drink it all year.', price: 14, color: '#EFA08C'},
  gamay: {name: 'Fleurie', from: 'Beaujolais, 2023', note: 'Served cold. Sour cherry, then it gets out of the way.', price: 14, color: '#B3203F'},
  syrah: {name: 'Crozes-Hermitage', from: 'Rhône, 2021', note: 'Black pepper and smoke. Ask for it in a big glass.', price: 16, color: '#5E1129'},
  sauternes: {name: 'Sauternes, small pour', from: 'Bordeaux, 2018', note: 'Honey and orange peel. Half a glass is plenty.', price: 11, color: '#E5A72E'},
} satisfies Record<string, Wine>;
type WineId = keyof typeof WINES;

interface Dish {
  id: string;
  name: string;
  text: string;
  price: number;
  diet: Diet[];
  wine: WineId;
}
interface Course {
  id: string;
  name: string;
  dishes: Dish[];
}
const COURSES: Course[] = [
  {
    id: 'first',
    name: 'To start',
    dishes: [
      {id: 'asparagus', name: 'White asparagus, brown butter', text: 'Soft egg, chervil, crumbs from yesterday’s bread', price: 17, diet: ['v'], wine: 'aligote'},
      {id: 'oysters', name: 'Six oysters', text: 'From Tomales Bay, with pickled green strawberry', price: 24, diet: ['gf'], wine: 'muscadet'},
      {id: 'leeks', name: 'Leeks vinaigrette', text: 'Cold leeks, warm mustard, hazelnuts', price: 14, diet: ['v', 'gf'], wine: 'aligote'},
      {id: 'nduja', name: 'Mussels in ’nduja broth', text: 'Enough toast for all of the broth', price: 19, diet: ['hot'], wine: 'orange'},
      {id: 'pate', name: 'Odile’s mother’s pâté', text: 'Cornichons and the good butter', price: 15, diet: [], wine: 'gamay'},
    ],
  },
  {
    id: 'main',
    name: 'After that',
    dishes: [
      {id: 'chicken', name: 'Half a chicken, morels', text: 'Roasted slowly in the bread oven, vin jaune', price: 34, diet: ['gf'], wine: 'aligote'},
      {id: 'gnocchi', name: 'Ricotta gnocchi, green peas', text: 'Pea shoots, lemon, a lot of black pepper', price: 27, diet: ['v'], wine: 'rose'},
      {id: 'steak', name: 'Bavette and frites', text: 'Shallots, bone marrow butter, watercress', price: 38, diet: ['gf'], wine: 'syrah'},
      {id: 'trout', name: 'Trout from up the road', text: 'Sorrel sauce, new potatoes', price: 32, diet: ['gf'], wine: 'rose'},
      {id: 'cauliflower', name: 'Whole cauliflower, harissa', text: 'Charred hard, with yogurt and preserved lemon', price: 25, diet: ['v', 'gf', 'hot'], wine: 'orange'},
    ],
  },
  {
    id: 'side',
    name: 'Alongside',
    dishes: [
      {id: 'frites', name: 'Frites', text: 'Fried twice, always', price: 9, diet: ['v', 'gf'], wine: 'gamay'},
      {id: 'salad', name: 'Green salad', text: 'Whatever Marie picked this morning', price: 10, diet: ['v', 'gf'], wine: 'muscadet'},
    ],
  },
  {
    id: 'sweet',
    name: 'If there is room',
    dishes: [
      {id: 'tart', name: 'Rhubarb tart', text: 'Almond cream, sour cream ice', price: 13, diet: ['v'], wine: 'sauternes'},
      {id: 'mousse', name: 'Chocolate mousse', text: 'We bring the bowl. You say when.', price: 12, diet: ['v', 'gf'], wine: 'sauternes'},
    ],
  },
];
const ALL_DISHES = COURSES.flatMap(course => course.dishes);

const DIETS: {id: Diet; label: string; icon: typeof LeafIcon}[] = [
  {id: 'v', label: 'Vegetarian', icon: LeafIcon},
  {id: 'gf', label: 'Gluten-free', icon: WheatOffIcon},
  {id: 'hot', label: 'Spicy', icon: FlameIcon},
];

/** The room. Kitchen at the top right, door at the bottom. */
interface Table {
  id: number;
  seats: number;
  spot: string;
  x: number;
  y: number;
  w: number;
  h: number;
  isRound?: boolean;
}
const TABLES: Table[] = [
  {id: 1, seats: 2, spot: 'in the window', x: 84, y: 366, w: 48, h: 48, isRound: true},
  {id: 2, seats: 2, spot: 'in the window', x: 184, y: 366, w: 48, h: 48, isRound: true},
  {id: 3, seats: 4, spot: 'in the window, by the lemon tree', x: 516, y: 362, w: 84, h: 52},
  {id: 4, seats: 4, spot: 'on the long banquette', x: 84, y: 246, w: 52, h: 84},
  {id: 5, seats: 2, spot: 'on the long banquette', x: 84, y: 152, w: 48, h: 50},
  {id: 6, seats: 2, spot: 'in the back corner, the quiet one', x: 84, y: 72, w: 48, h: 50},
  {id: 7, seats: 4, spot: 'in the middle of everything', x: 236, y: 214, w: 66, h: 66, isRound: true},
  {id: 8, seats: 8, spot: 'at the big table', x: 370, y: 270, w: 72, h: 142},
  {id: 9, seats: 6, spot: 'under the mirror', x: 240, y: 76, w: 122, h: 54},
  {id: 10, seats: 4, spot: 'beside the bar', x: 520, y: 254, w: 66, h: 66, isRound: true},
  {id: 11, seats: 3, spot: 'at the bar, watching the stove', x: 440, y: 112, w: 128, h: 26},
];

const DAYS = [
  {id: 'thu15', short: 'Thu', day: 15, long: 'Thursday, April 15', busy: 4},
  {id: 'fri16', short: 'Fri', day: 16, long: 'Friday, April 16', busy: 7},
  {id: 'sat17', short: 'Sat', day: 17, long: 'Saturday, April 17', busy: 8},
  {id: 'sun18', short: 'Sun', day: 18, long: 'Sunday, April 18', busy: 4},
  {id: 'tue20', short: 'Tue', day: 20, long: 'Tuesday, April 20', busy: 2},
  {id: 'wed21', short: 'Wed', day: 21, long: 'Wednesday, April 21', busy: 3},
];
const TIMES = ['5:30', '6:15', '7:00', '7:45', '8:30', '9:15'];
const RUSH = [0, 1, 3, 3, 2, 0];

const isTaken = (table: Table, dayAt: number, timeAt: number) => (table.id * 7 + dayAt * 5 + timeAt * 3 + table.seats) % 11 < DAYS[dayAt].busy + RUSH[timeAt] - 1;
const doesFit = (table: Table, party: number) => table.seats >= party && table.seats <= party + 2;
const freeTables = (party: number, dayAt: number, timeAt: number) => TABLES.filter(table => doesFit(table, party) && !isTaken(table, dayAt, timeAt)).sort((a, b) => a.seats - b.seats);

const HOURS = [
  {day: 'Monday', open: 'Closed, we go to the market'},
  {day: 'Tuesday', open: '5:30 to 10'},
  {day: 'Wednesday', open: '5:30 to 10'},
  {day: 'Thursday', open: '5:30 to 10', isToday: true},
  {day: 'Friday', open: '5:30 to 11'},
  {day: 'Saturday', open: '5:30 to 11'},
  {day: 'Sunday', open: '5:30 to 9'},
];

type Way = 'tram' | 'car' | 'bike';
const WAYS: Record<Way, {label: string; text: string; path: string; x: number; y: number; mark: string}> = {
  tram: {label: 'By tram', text: 'Take the 9 to Orchard Square. It is a four-minute walk down Linden, past the bookshop.', path: 'M92 84H232V236H330', x: 92, y: 84, mark: 'T'},
  car: {label: 'By car', text: 'The garage on Fifth stays open until midnight. We stamp your ticket, so ask.', path: 'M520 350V236H350', x: 520, y: 350, mark: 'P'},
  bike: {label: 'By bike', text: 'There are eight racks on Fourth, right at our side window. We will keep an eye on it.', path: 'M340 372V256', x: 340, y: 372, mark: 'B'},
};

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1C4B38, #A5D0B4)',
  '--color-text-accent': 'light-dark(#1C4B38, #A5D0B4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A1D14)',
  '--color-accent-muted': 'light-dark(rgba(28, 75, 56, 0.1), rgba(165, 208, 180, 0.16))',
  '--color-neutral': 'light-dark(rgba(24, 34, 28, 0.07), rgba(240, 234, 218, 0.11))',
  '--color-background-body': 'light-dark(#F7F6F1, #0E1512)',
  '--color-background-surface': 'light-dark(#FFFFFF, #18211C)',
  '--color-background-card': 'light-dark(#FFFFFF, #18211C)',
  '--color-text-primary': 'light-dark(#18221C, #F1EBDD)',
  '--color-text-secondary': 'light-dark(#58645C, #AAB3A8)',
  '--color-border': 'light-dark(rgba(24, 34, 28, 0.17), rgba(240, 234, 218, 0.18))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--od-front': 'light-dark(#1C4B38, #12302A)',
  '--od-gold': 'light-dark(#F0D9A0, #EBCF8E)',
  '--od-stripe': 'light-dark(#A92B2E, #8E2529)',
  '--od-claret': 'light-dark(#9E2429, #F09A8F)',
  '--od-paper': 'light-dark(#FFFEFA, #1A231E)',
  '--od-floor': 'light-dark(#EBE5D5, #1A231E)',
  '--od-floor-line': 'light-dark(#DDD5C1, #232E28)',
  '--od-wood': 'light-dark(#C99A66, #7D5B3A)',
  '--od-park': 'light-dark(#CFE0C4, #1F3A2A)',
  '--od-block': 'light-dark(#E6E2D6, #1E2823)',
  '--od-road': 'light-dark(#FFFFFF, #35423B)',
} as CSSProperties;

/** On the green, the main button turns gold. */
const onGreen = {'--color-accent': 'light-dark(#F0D9A0, #EBCF8E)', '--color-on-accent': '#14281F'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const DISPLAY = '"Bodoni 72", "Bodoni Moda", Didot, "Utopia", "Playfair Display", Georgia, serif';

const pour = stylex.keyframes({from: {transform: 'scaleY(0)'}, to: {transform: 'scaleY(1)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'}, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1240, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 120, [PHONE]: 76}, scrollMarginTop: 24},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: {default: 64, [PHONE]: 42}, lineHeight: 1.02, fontWeight: 500, letterSpacing: '-0.025em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 520, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  field: {height: 46},
  seg: {height: {default: 32, [PHONE]: 44}},
  segs: {height: {default: 40, [PHONE]: 48}, width: {default: 'auto', [PHONE]: '100%'}},
  tall: {height: 46, paddingInline: 22, fontSize: 16},

  // ---- the shop front ----
  front: {backgroundColor: 'var(--od-front)', color: 'var(--od-gold)'},
  bar: {display: 'flex', alignItems: 'center', gap: 4, height: {default: 68, [PHONE]: 60}},
  barText: {whiteSpace: 'nowrap', marginInlineEnd: 'auto', fontSize: 16, fontWeight: 550},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 10},
  onFront: {height: 44, color: 'var(--od-gold)', fontSize: 16},
  goldButton: {flexShrink: 0, height: 44, paddingInline: 20, fontSize: 16},
  fascia: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr auto 1fr', [STACK]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    justifyItems: {default: 'stretch', [STACK]: 'center'},
    columnGap: 40,
    paddingBlock: {default: 14, [PHONE]: 18},
    paddingInline: {default: 40, [PHONE]: 16},
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--od-gold)',
    borderRadius: 3,
    marginBlockEnd: 22,
  },
  sign: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontSize: {default: 'clamp(120px, 13.5vw, 196px)', [PHONE]: 112}, lineHeight: 0.98, fontWeight: 500, letterSpacing: '-0.05em', paddingInlineEnd: '0.05em'},
  signSide: {fontSize: {default: 19, [PHONE]: 17}, lineHeight: {default: '28px', [PHONE]: '25px'}, maxWidth: {default: 260, [STACK]: 420}, textAlign: {default: 'start', [STACK]: 'center'}, textWrap: 'balance'},
  signEnd: {justifySelf: {default: 'end', [STACK]: 'center'}, textAlign: {default: 'end', [STACK]: 'center'}, display: {default: 'block', [STACK]: 'none'}},
  photo: {display: 'block', width: '100%', height: {default: 'clamp(420px, 44vw, 760px)', [STACK]: 460, [PHONE]: 400}, objectFit: 'cover', objectPosition: {default: '50% 84%', [PHONE]: '44% 50%'}},

  // ---- the opening words ----
  intro: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 22, alignItems: 'end', paddingBlockStart: {default: 72, [PHONE]: 44}},
  introText: {margin: 0, fontFamily: DISPLAY, fontSize: {default: 40, [PHONE]: 28}, lineHeight: 1.2, fontWeight: 400, letterSpacing: '-0.015em', textWrap: 'pretty'},
  tonight: {display: 'grid', gap: 16, justifyItems: 'start'},
  row: {display: 'flex', flexWrap: 'wrap', gap: 10},

  // ---- the menu ----
  menuHead: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', columnGap: 32, rowGap: 24, marginBlockEnd: {default: 36, [PHONE]: 24}},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingInline: 16,
    borderWidth: 1,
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
  chipOff: {opacity: 0.45, cursor: 'not-allowed', textDecorationLine: 'line-through'},
  menuGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 300px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 32, alignItems: 'start'},
  carte: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'start',
    columnGap: 56,
    rowGap: 34,
    paddingBlock: {default: 48, [PHONE]: 28},
    paddingInline: {default: 48, [PHONE]: 20},
    backgroundColor: 'var(--od-paper)',
    borderRadius: 3,
    boxShadow: '0 1px 2px rgba(20, 30, 24, 0.12), 0 24px 60px -28px rgba(20, 30, 24, 0.35)',
  },
  course: {minWidth: 0},
  courseName: {margin: 0, marginBlockEnd: 8, color: 'var(--od-claret)', fontFamily: DISPLAY, fontSize: 28, lineHeight: '34px', fontWeight: 500, fontStyle: 'italic', letterSpacing: '-0.01em'},
  dish: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 16,
    width: '100%',
    marginInline: -10,
    paddingBlock: 9,
    paddingInline: 10,
    boxSizing: 'content-box',
    maxWidth: '100%',
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-neutral)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '24px',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
  },
  dishOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  dishName: {fontWeight: 620, letterSpacing: '-0.01em'},
  dishText: {display: 'block', color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '23px'},
  dishWine: {display: {default: 'none', [STACK]: 'block'}, marginBlockStart: 4, color: 'var(--color-text-accent)', fontSize: 16, lineHeight: '23px', fontWeight: 550},
  marks: {display: 'inline-flex', gap: 4, marginInlineStart: 8, verticalAlign: '-2px', color: 'var(--color-text-accent)'},
  price: {fontVariantNumeric: 'tabular-nums', fontWeight: 550},
  empty: {margin: 0, gridColumn: '1 / -1', fontSize: 18, lineHeight: '28px', color: 'var(--color-text-secondary)', fontStyle: 'italic'},

  // ---- the glass ----
  cellar: {position: {default: 'sticky', [STACK]: 'static'}, insetBlockStart: 24, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [STACK]: '132px minmax(0, 1fr)'}, columnGap: 20, justifyItems: {default: 'center', [STACK]: 'start'}, alignItems: 'center', textAlign: {default: 'center', [STACK]: 'start'}},
  glass: {display: 'block', width: {default: 220, [STACK]: 132}, height: 'auto'},
  wine: {transformBox: 'fill-box', transformOrigin: 'bottom', animationName: {default: pour, [REDUCED]: 'none'}, animationDuration: '700ms', animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)'},
  wineWith: {color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '23px'},
  wineName: {marginBlockStart: 4, fontFamily: DISPLAY, fontSize: {default: 32, [PHONE]: 26}, lineHeight: 1.1, letterSpacing: '-0.02em'},
  wineNote: {margin: 0, marginBlockStart: 10, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},

  // ---- the room ----
  book: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 400px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 36, alignItems: 'start', marginBlockStart: {default: 44, [PHONE]: 28}},
  form: {display: 'grid', gap: 26},
  label: {marginBlockEnd: 10, fontWeight: 620},
  party: {display: 'flex', alignItems: 'center', gap: 16},
  partyNum: {minWidth: 116, textAlign: 'center', fontFamily: DISPLAY, fontSize: 34, lineHeight: '44px', fontVariantNumeric: 'tabular-nums'},
  round: {width: 46, height: 46, borderRadius: 23},
  days: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6},
  day: {display: 'grid', justifyItems: 'center', height: 62, paddingInline: 0, paddingBlock: 8, borderRadius: 8, lineHeight: '22px', alignContent: 'center'},
  dayNum: {fontSize: 20, fontWeight: 620},
  times: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6},
  time: {justifyContent: 'center', borderRadius: 8, fontVariantNumeric: 'tabular-nums'},
  plan: {display: 'block', width: '100%', height: 'auto', borderRadius: 6, backgroundColor: 'var(--od-floor)'},
  table: {cursor: 'pointer', outlineStyle: 'none', transitionProperty: 'opacity', transitionDuration: '200ms'},
  tableRing: {opacity: {default: 0, ':is(g:hover > *)': 0.6, ':is(g:focus-visible > *)': 1}},
  planKey: {display: 'flex', flexWrap: 'wrap', columnGap: 22, rowGap: 6, marginBlockStart: 14, color: 'var(--color-text-secondary)', fontSize: 16},
  keyItem: {display: 'inline-flex', alignItems: 'center', gap: 8},
  dot: {width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-accent)'},
  dotTaken: {borderColor: 'transparent', backgroundColor: 'var(--color-text-secondary)', opacity: 0.35},
  dotYours: {borderColor: 'var(--od-claret)', backgroundColor: 'var(--od-claret)'},
  picked: {fontFamily: DISPLAY, fontSize: 28, lineHeight: '34px', letterSpacing: '-0.015em', textWrap: 'balance'},
  ticket: {display: 'grid', gap: 18, justifyItems: 'start', paddingBlock: 30, paddingInline: 28, borderRadius: 6, backgroundColor: 'var(--od-front)', color: 'var(--od-gold)'},
  ticketBig: {fontFamily: DISPLAY, fontSize: 40, lineHeight: 1.06, letterSpacing: '-0.025em', textWrap: 'balance'},
  ticketMark: {display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 22, backgroundColor: 'var(--od-gold)', color: '#14281F'},

  // ---- the chef ----
  chef: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 32, alignItems: 'center'},
  chefArt: {display: 'block', width: '100%', height: 'auto', borderRadius: 4},
  prose: {margin: 0, marginBlockStart: 20, fontSize: 18, lineHeight: '29px', textWrap: 'pretty'},

  // ---- finding us ----
  find: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 44, alignItems: 'start'},
  hours: {margin: 0, marginBlockStart: 26},
  hour: {display: 'flex', justifyContent: 'space-between', gap: 20, paddingBlock: 10, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  hourToday: {fontWeight: 650, color: 'var(--od-claret)'},
  dd: {margin: 0, textAlign: 'end'},
  map: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 16, borderRadius: 6, backgroundColor: 'var(--od-block)'},
  mapText: {fontSize: {default: 17, [PHONE]: 25}},
  planText: {fontSize: {default: 20, [PHONE]: 25}},
  route: {transitionProperty: 'opacity', transitionDuration: '240ms'},
  wayText: {margin: 0, fontSize: 17, lineHeight: '26px', marginBlockStart: 14, minHeight: 52, textWrap: 'pretty'},

  footer: {marginBlockStart: {default: 120, [PHONE]: 76}, paddingBlock: 40, backgroundColor: 'var(--od-front)', color: 'var(--od-gold)'},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16},
});

/** The photograph this page is built around. */
const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-restaurant-bistro.webp\`;

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ============= THE MENU =============

function WineGlass({wineId}: {wineId: WineId}) {
  const wine = WINES[wineId];
  return (
    <svg viewBox="0 0 220 330" aria-hidden {...stylex.props(s.glass)}>
      <defs>
        <clipPath id="od-bowl">
          <path d="M48 22h124c10 84-8 142-62 148-54-6-72-64-62-148Z" />
        </clipPath>
      </defs>
      <ellipse cx="116" cy="312" rx="84" ry="11" fill="#000000" opacity="0.12" />
      <ellipse cx="136" cy="311" rx="50" ry="7" fill={wine.color} opacity="0.35" />
      <g clipPath="url(#od-bowl)">
        <rect x="30" y="20" width="160" height="160" fill="var(--color-neutral)" />
        <g key={wineId} {...stylex.props(s.wine)}>
          <rect x="30" y="92" width="160" height="90" fill={wine.color} />
          <ellipse cx="110" cy="92" rx="70" ry="9" fill={wine.color} />
          <ellipse cx="110" cy="92" rx="66" ry="7" fill="#FFFFFF" opacity="0.28" />
          <path d="M140 100c18 18 14 50-12 66 40-6 54-36 50-66Z" fill="#000000" opacity="0.12" />
        </g>
        <path d="M66 34c-6 44-2 84 18 112" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" opacity="0.5" fill="none" />
      </g>
      <path d="M48 22h124c10 84-8 142-62 148-54-6-72-64-62-148Z" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2.500" opacity="0.75" />
      <path d="M110 170v126M56 306c10-8 34-10 54-10s44 2 54 10c-20 8-88 8-108 0Z" stroke="var(--color-text-secondary)" strokeWidth="3" fill="none" opacity="0.75" />
    </svg>
  );
}

function Menu() {
  const [diet, setDiet] = useState<Diet[]>([]);
  const [dishId, setDishId] = useState('chicken');
  const isShown = (dish: Dish) => diet.every(id => dish.diet.includes(id));
  const shown = ALL_DISHES.filter(isShown);
  const dish = ALL_DISHES.find(item => item.id === dishId) ?? ALL_DISHES[0];
  const wine = WINES[dish.wine];
  const toggle = (id: Diet) => {
    const next = diet.includes(id) ? diet.filter(item => item !== id) : [...diet, id];
    setDiet(next);
    const left = ALL_DISHES.filter(item => next.every(want => item.diet.includes(want)));
    if (left.length > 0 && !left.some(item => item.id === dishId)) setDishId(left[0].id);
  };
  return (
    <>
      <div {...stylex.props(s.menuHead)}>
        <div>
          <h2 {...stylex.props(s.h2)}>The April menu</h2>
          <p {...stylex.props(s.sub)}>
            It changes every other Tuesday. Press a dish and we will pour what goes with it.
          </p>
        </div>
        <div>
          <div role="group" aria-label="Show only" {...stylex.props(s.row)}>
            {DIETS.map(item => {
              const isOn = diet.includes(item.id);
              return (
                <button key={item.id} type="button" aria-pressed={isOn} onClick={() => toggle(item.id)} {...stylex.props(s.chip, isOn && s.chipOn)}>
                  <Icon icon={item.icon} size="sm" color="inherit" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div {...stylex.props(s.menuGrid)}>
        <div {...stylex.props(s.carte)}>
          {shown.length === 0 && <p {...stylex.props(s.empty)}>Nothing on this menu is all of those. Tell Odile when you book and she will cook you something.</p>}
          {COURSES.map(course => {
            const dishes = course.dishes.filter(isShown);
            if (dishes.length === 0) return null;
            return (
              <section key={course.id} {...stylex.props(s.course)}>
                <h3 {...stylex.props(s.courseName)}>{course.name}</h3>
                {dishes.map(item => {
                  const isOn = item.id === dishId;
                  return (
                    <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setDishId(item.id)} {...stylex.props(s.dish, isOn && s.dishOn)}>
                      <span>
                        <span {...stylex.props(s.dishName)}>{item.name}</span>
                        <span {...stylex.props(s.marks)}>
                          {DIETS.filter(mark => item.diet.includes(mark.id)).map(mark => (
                            <Icon key={mark.id} icon={mark.icon} size="sm" color="inherit" label={mark.label} />
                          ))}
                        </span>
                        <span {...stylex.props(s.dishText)}>{item.text}</span>
                        {isOn && (
                          <span {...stylex.props(s.dishWine)}>
                            We pour {wine.name}, {wine.price} a glass
                          </span>
                        )}
                      </span>
                      <span {...stylex.props(s.price)}>{item.price}</span>
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
        <aside aria-live="polite" aria-label="What to drink" {...stylex.props(s.cellar)}>
          <WineGlass wineId={dish.wine} />
          <div>
            <div {...stylex.props(s.wineWith)}>With {dish.name.split(',')[0].toLowerCase().replace('odile', 'Odile')}</div>
            <div {...stylex.props(s.wineName)}>{wine.name}</div>
            <div {...stylex.props(s.quiet)}>
              {wine.from}, {wine.price} a glass
            </div>
            <p {...stylex.props(s.wineNote)}>{wine.note}</p>
          </div>
        </aside>
      </div>
    </>
  );
}

// ============= THE ROOM =============

/** Chairs around a table, spread along its long sides. */
function seatsAround(table: Table) {
  const {seats, w, h, isRound} = table;
  if (table.id === 11) return [-40, 0, 40].map(x => ({x, y: 26}));
  if (isRound) {
    const reach = w / 2 + 11;
    return Array.from({length: seats}, (_, i) => {
      const turn = (i / seats) * Math.PI * 2 + (seats === 4 ? Math.PI / 4 : 0);
      return {x: Math.round(Math.cos(turn) * reach), y: Math.round(Math.sin(turn) * reach)};
    });
  }
  const isTall = h > w;
  const perSide = seats / 2;
  const long = isTall ? h : w;
  const reach = (isTall ? w : h) / 2 + 11;
  return Array.from({length: seats}, (_, i) => {
    const along = ((i % perSide) + 0.5) * (long / perSide) - long / 2;
    const across = i < perSide ? -reach : reach;
    return isTall ? {x: across, y: along} : {x: along, y: across};
  });
}

interface PlanProps {
  party: number;
  dayAt: number;
  timeAt: number;
  pickedId: number | null;
  onPick: (id: number) => void;
}

function FloorPlan({party, dayAt, timeAt, pickedId, onPick}: PlanProps) {
  const boards = Array.from({length: 18}, (_, i) => i * 26);
  return (
    <svg viewBox="0 0 620 440" role="group" aria-label="Floor plan" {...stylex.props(s.plan)}>
      {boards.map(y => (
        <path key={y} d={\`M0 \${y}h620\`} stroke="var(--od-floor-line)" strokeWidth="1.500" />
      ))}
      {/* banquette, kitchen, bar, windows, door */}
      <rect x="14" y="30" width="26" height="268" rx="6" fill="var(--od-stripe)" />
      <path d="M344 0h276v66H344Z" fill="var(--od-front)" />
      <text x="482" y="42" textAnchor="middle" {...stylex.props(s.planText)} fontWeight="600" fill="var(--od-gold)">
        Kitchen
      </text>
      <rect x="362" y="86" width="238" height="14" rx="4" fill="var(--od-wood)" />
      <path d="M0 430h246M386 430h234" stroke="var(--od-front)" strokeWidth="14" />
      <path d="M30 430h186M416 430h174" stroke="#9FD0E0" strokeWidth="5" />
      <path d="M254 432a64 64 0 0 1 62-62v62" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2.500" strokeDasharray="5 5" />
      <text x="284" y="420" textAnchor="middle" fill="var(--color-text-secondary)" {...stylex.props(s.mapText)}>
        Door
      </text>
      <circle cx="588" cy="390" r="17" fill="#4F8A52" />
      <circle cx="582" cy="384" r="5" fill="#F0C83E" />
      <circle cx="594" cy="394" r="5" fill="#F0C83E" />

      {TABLES.map(table => {
        const isBusy = isTaken(table, dayAt, timeAt);
        const isRight = doesFit(table, party);
        const isOpen = !isBusy && isRight;
        const isYours = table.id === pickedId;
        const fill = isYours ? 'var(--od-claret)' : isOpen ? 'var(--color-background-surface)' : 'transparent';
        const line = isYours ? 'var(--od-claret)' : isOpen ? 'var(--color-accent)' : 'var(--color-text-secondary)';
        const ink = isYours ? 'light-dark(#FFFFFF, #2A0806)' : isOpen ? 'var(--color-text-accent)' : 'var(--color-text-secondary)';
        const why = isBusy ? 'taken' : isRight ? 'free' : table.seats < party ? 'too small' : 'kept for a bigger party';
        const pick = () => isOpen && onPick(table.id);
        const corner = table.isRound ? table.w / 2 : 6;
        return (
          <g
            key={table.id}
            transform={\`translate(\${table.x} \${table.y})\`}
            role="button"
            tabIndex={isOpen ? 0 : -1}
            aria-disabled={!isOpen}
            aria-pressed={isYours}
            aria-label={\`Table \${table.id}, seats \${table.seats}, \${table.spot}, \${why}\`}
            style={{opacity: isOpen ? 1 : isBusy ? 0.5 : 0.65, cursor: isOpen ? 'pointer' : 'default'}}
            onClick={pick}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                pick();
              }
            }}
            {...stylex.props(s.table)}
          >
            <rect x={-table.w / 2 - 18} y={-table.h / 2 - 16} width={table.w + 36} height={table.h + 32} fill="transparent" />
            {seatsAround(table).map((seat, i) => {
              const seatFill = isBusy ? 'var(--color-text-secondary)' : isYours && i < party ? 'var(--od-claret)' : 'var(--od-wood)';
              return <rect key={i} x={seat.x - 9} y={seat.y - 9} width="18" height="18" rx="7" fill={seatFill} />;
            })}
            <rect x={-table.w / 2} y={-table.h / 2} width={table.w} height={table.h} rx={corner} fill="var(--od-floor)" />
            <rect x={-table.w / 2} y={-table.h / 2} width={table.w} height={table.h} rx={corner} fill={fill} stroke={line} strokeWidth="2" strokeDasharray={isOpen || isYours ? undefined : '4 4'} />
            <rect x={-table.w / 2 - 24} y={-table.h / 2 - 24} width={table.w + 48} height={table.h + 48} rx="16" fill="none" stroke="var(--color-accent)" strokeWidth="2.500" {...stylex.props(s.tableRing)} />
            <text textAnchor="middle" y="8" fontWeight="650" style={{fill: ink}} {...stylex.props(s.planText)}>
              {table.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface Booking {
  name: string;
  party: number;
  day: string;
  time: string;
  table: Table;
}

function Reserve() {
  const [party, setParty] = useState(2);
  const [dayAt, setDayAt] = useState(0);
  const [timeAt, setTimeAt] = useState(2);
  const [wantedId, setWantedId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);

  const free = useMemo(() => freeTables(party, dayAt, timeAt), [party, dayAt, timeAt]);
  const table = free.find(item => item.id === wantedId) ?? free[0] ?? null;
  const people = party === 1 ? '1 person' : \`\${party} people\`;

  const book = () => {
    if (!table) return;
    if (name.trim() === '') {
      setError('We need a name for the book by the door');
      return;
    }
    setBooking({name: name.trim().split(/\\s+/)[0].slice(0, 16), party, day: DAYS[dayAt].long, time: TIMES[timeAt], table});
  };

  return (
    <div {...stylex.props(s.book)}>
      {booking ? (
        <div role="status" style={onGreen} {...stylex.props(s.ticket)}>
          <span {...stylex.props(s.ticketMark)}>
            <Icon icon={CheckIcon} size="md" color="inherit" />
          </span>
          <div {...stylex.props(s.ticketBig)}>Table {booking.table.id} is yours, {booking.name}</div>
          <div>
            {booking.day} at {booking.time} pm, {booking.party === 1 ? 'just you' : \`\${booking.party} of you\`}. You are {booking.table.spot}. We hold it for twenty minutes, then we start to worry.
          </div>
          <Button variant="primary" label="Change it" onClick={() => setBooking(null)} xstyle={s.goldButton} />
        </div>
      ) : (
        <div {...stylex.props(s.form)}>
          <div>
            <div {...stylex.props(s.label)}>How many of you</div>
            <div {...stylex.props(s.party)}>
              <IconButton label="One fewer" variant="secondary" icon={<Icon icon={MinusIcon} size="md" color="inherit" />} isDisabled={party === 1} onClick={() => setParty(now => Math.max(1, now - 1))} xstyle={s.round} />
              <span aria-live="polite" {...stylex.props(s.partyNum)}>
                {people}
              </span>
              <IconButton label="One more" variant="secondary" icon={<Icon icon={PlusIcon} size="md" color="inherit" />} isDisabled={party === 8} onClick={() => setParty(now => Math.min(8, now + 1))} xstyle={s.round} />
            </div>
          </div>
          <div>
            <div {...stylex.props(s.label)}>Which evening in April</div>
            <div role="group" aria-label="Evening" {...stylex.props(s.days)}>
              {DAYS.map((day, i) => {
                const isOn = i === dayAt;
                return (
                  <button key={day.id} type="button" aria-pressed={isOn} aria-label={day.long} onClick={() => setDayAt(i)} {...stylex.props(s.chip, s.day, isOn && s.chipOn)}>
                    <span>{day.short}</span>
                    <span {...stylex.props(s.dayNum)}>{day.day}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <div {...stylex.props(s.label)}>What time</div>
            <div role="group" aria-label="Time" {...stylex.props(s.times)}>
              {TIMES.map((time, i) => {
                const isOn = i === timeAt;
                const isFull = freeTables(party, dayAt, i).length === 0;
                return (
                  <button key={time} type="button" disabled={isFull} aria-pressed={isOn} onClick={() => setTimeAt(i)} {...stylex.props(s.chip, s.time, isOn && s.chipOn, isFull && s.chipOff)}>
                    {time} pm
                  </button>
                );
              })}
            </div>
          </div>
          <div aria-live="polite" {...stylex.props(s.picked)}>
            {table ? \`Table \${table.id}, \${table.spot}\` : 'Nothing left at that time. Try another evening.'}
          </div>
          <TextInput
            size="lg"
            label="Name for the booking"
            value={name}
            onChange={value => {
              setName(value);
              setError('');
            }}
            onEnter={book}
            autoComplete="given-name"
            status={error ? {type: 'error', message: error} : undefined}
            width="100%"
            controlXstyle={s.field}
          />
          <Button variant="primary" label={table ? \`Book table \${table.id}\` : 'No table free'} isDisabled={!table} onClick={book} xstyle={s.tall} />
        </div>
      )}
      <div>
        <FloorPlan
          party={party}
          dayAt={dayAt}
          timeAt={timeAt}
          pickedId={table?.id ?? null}
          onPick={id => {
            setWantedId(id);
            setBooking(null);
          }}
        />
        <div {...stylex.props(s.planKey)}>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.dot, s.dotYours)} /> Yours
          </span>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.dot)} /> Free for {people}
          </span>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.dot, s.dotTaken)} /> Taken or the wrong size
          </span>
        </div>
      </div>
    </div>
  );
}

// ============= THE CHEF =============

function ChefPicture() {
  return (
    <svg viewBox="0 0 680 560" role="img" aria-label="Odile at the stove, finishing a pan of morels" {...stylex.props(s.chefArt)}>
      <defs>
        <linearGradient id="od-wall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F3C98A" />
          <stop offset="1" stopColor="#B8652F" />
        </linearGradient>
        <radialGradient id="od-flame">
          <stop offset="0" stopColor="#FFE9A8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FF9A3D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="680" height="560" fill="url(#od-wall)" />
      <path d={Array.from({length: 9}, (_, r) => \`M0 \${r * 48 + 8}h680\`).join('')} stroke="#FFFFFF" strokeWidth="2" opacity="0.22" />
      <path d={Array.from({length: 9}, (_, r) => Array.from({length: 8}, (__, c) => \`M\${c * 96 + (r % 2) * 48} \${r * 48 + 8}v48\`).join('')).join('')} stroke="#FFFFFF" strokeWidth="2" opacity="0.22" />
      <path d="M0 74h680" stroke="#3A2316" strokeWidth="8" />
      {[70, 160, 470, 560, 630].map((x, i) => (
        <g key={x} transform={\`translate(\${x} 74)\`}>
          <path d="M0 0v34" stroke="#3A2316" strokeWidth="5" />
          {i % 2 === 0 ? <path d="M-32 60a32 32 0 0 1 64 0c0 20-14 34-32 34s-32-14-32-34ZM-4 24h8v14h-8Z" fill="#B7522B" /> : <path d="M-24 40h48v52c0 6-4 10-10 10h-28c-6 0-10-4-10-10Z" fill="#8A3C1E" />}
          {i % 2 === 0 && <path d="M-20 54a22 22 0 0 1 22-20" stroke="#FFC79B" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.8" />}
        </g>
      ))}
      <circle cx="470" cy="400" r="210" fill="url(#od-flame)" />

      {/* Odile */}
      <path d="M128 560c-8-150 30-226 128-238 96 10 140 80 136 238Z" fill="#FBF7EC" />
      <path d="M196 560l10-206c24 16 74 16 100 0l14 206Z" fill="#1C4B38" />
      <path d="M208 352l-14-28M304 352l14-28" stroke="#1C4B38" strokeWidth="11" />
      <path d="M226 270h60v66c-16 14-44 14-60 0Z" fill="#A86B45" />
      <path d="M190 190c0-52 28-78 68-78 38 0 64 26 64 66 0 12 14 26 12 32-2 5-10 6-12 8 0 40-16 66-54 66-46 0-78-38-78-94Z" fill="#C2855B" />
      <path d="M180 214c-26-78 14-130 78-130 46 0 76 26 74 62-34-10-66-6-86 12-12 12-14 34-26 50-10 14-26 16-40 6Z" fill="#2A1712" />
      <circle cx="184" cy="108" r="36" fill="#2A1712" />
      <path d="M176 130c30-40 110-56 156 6-6 10-10 12-14 14-40-32-94-24-124 12Z" fill="#A92B2E" />
      <circle cx="298" cy="186" r="4.500" fill="#22140F" />
      <path d="M284 170c8-6 18-6 26-1" stroke="#22140F" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M280 236c12 8 26 6 36-4" stroke="#7A3B2A" strokeWidth="4.500" strokeLinecap="round" fill="none" />
      <circle cx="222" cy="216" r="6" fill="#F0D9A0" />
      <path d="M150 432c20 50 100 50 190 6" stroke="#EFE7D4" strokeWidth="52" strokeLinecap="round" fill="none" />
      <path d="M336 440l44-10" stroke="#C2855B" strokeWidth="34" strokeLinecap="round" />

      {/* the pan and the stove */}
      <path d="M366 424l70 8" stroke="#2A2522" strokeWidth="15" strokeLinecap="round" />
      <path d="M424 420h196c-4 40-24 56-98 56s-94-16-98-56Z" fill="#36302C" />
      <ellipse cx="522" cy="420" rx="98" ry="17" fill="#5A4A3A" />
      <ellipse cx="522" cy="420" rx="86" ry="12" fill="#E2B05C" />
      {[462, 490, 516, 544, 574].map((x, i) => (
        <g key={x} transform={\`translate(\${x} \${i % 2 === 0 ? 414 : 420})\`}>
          <path d="M-5 0h10v10h-10Z" fill="#F3DDB0" />
          <path d="M-13 2c0-22 6-30 13-30s13 8 13 30c-8 5-18 5-26 0Z" fill="#6E4527" />
          <path d="M-6-8l5 6M4-14l-6 7M8-3l-6 4" stroke="#3F2513" strokeWidth="2.500" />
        </g>
      ))}
      <path d="M494 372c-18-30 16-40 0-74M546 376c-16-28 18-42 2-78" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" opacity="0.5" fill="none" />
      <path d="M396 476h284v84H396Z" fill="#241D1A" />
      <path d="M396 476h284v12H396Z" fill="#4A3D36" />
      <path d="M470 476c0-10 6-14 8-22 6 8 10 12 10 22ZM514 476c0-12 6-16 8-26 6 10 10 14 10 26ZM558 476c0-10 6-14 8-22 6 8 10 12 10 22Z" fill="#6EC3F0" />
      <circle cx="440" cy="524" r="12" fill="#D6A84C" />
      <circle cx="486" cy="524" r="12" fill="#D6A84C" />
      <circle cx="532" cy="524" r="12" fill="#D6A84C" />
    </svg>
  );
}

// ============= THE MAP =============

function StreetMap({way, onWay}: {way: Way; onWay: (way: Way) => void}) {
  return (
    <svg viewBox="0 0 640 430" role="group" aria-label="Map of the streets around Odile" {...stylex.props(s.map)}>
      <path d="M368 40h160v140H368Z" fill="var(--od-park)" />
      <g fill="#5E9A5C">
        {[
          [396, 66],
          [446, 58],
          [500, 66],
          [396, 142],
          [446, 146],
          [502, 146],
        ].map(([x, y]) => (
          <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r="14" />
        ))}
      </g>
      <text x="448" y="108" textAnchor="middle" fontWeight="600" fill="var(--color-text-primary)" {...stylex.props(s.mapText)}>
        Orchard Park
      </text>
      <path d="M0 84H350M0 236H640M232 0V430M340 0V430M546 0V430M340 200H546M0 350H232" stroke="var(--od-road)" strokeWidth="24" />
      <path d="M0 84H350" stroke="var(--color-text-secondary)" strokeWidth="2" strokeDasharray="9 6" opacity="0.6" />
      <g fill="var(--color-text-secondary)" {...stylex.props(s.mapText)}>
        <text x="16" y="242">Linden Street</text>
        <text transform="translate(334 122) rotate(90)">Fourth</text>
        <text transform="translate(540 262) rotate(90)">Fifth</text>
        <text x="112" y="70">Orchard Square</text>
      </g>
      {(Object.keys(WAYS) as Way[]).map(id => {
        const item = WAYS[id];
        const isOn = id === way;
        return (
          <g key={id} role="button" tabIndex={0} aria-pressed={isOn} aria-label={item.label} onClick={() => onWay(id)} onKeyDown={event => event.key === 'Enter' && onWay(id)} style={{cursor: 'pointer'}}>
            <path d={item.path} fill="none" stroke="var(--od-claret)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 12" style={{opacity: isOn ? 1 : 0}} {...stylex.props(s.route)} />
            <circle cx={item.x} cy={item.y} r="26" fill="transparent" />
            <rect x={item.x - 16} y={item.y - 16} width="32" height="32" rx="8" fill={isOn ? 'var(--od-claret)' : 'var(--color-text-secondary)'} />
            <text x={item.x} y={item.y + 7} textAnchor="middle" fontSize="19" fontWeight="700" fill="var(--color-background-body)">
              {item.mark}
            </text>
          </g>
        );
      })}
      {/* us */}
      <g transform="translate(352 180)">
        <path d="M0 0h92v44H0Z" fill="var(--od-front)" />
        <path d="M0 44h92v8c0 6-15 6-15 0 0 6-15 6-15 0 0 6-16 6-16 0 0 6-15 6-15 0 0 6-16 6-16 0 0 6-15 6-15 0Z" fill="var(--od-stripe)" />
        <text x="46" y="31" textAnchor="middle" fontSize="26" fontFamily={DISPLAY} fill="var(--od-gold)">
          Odile
        </text>
      </g>
    </svg>
  );
}

// ============= PAGE =============

const LINKS = [
  {id: 'od-menu', label: 'Menu'},
  {id: 'od-chef', label: 'The chef'},
  {id: 'od-find', label: 'Find us'},
];

export default function SmbRestaurantBistro() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [way, setWay] = useState<Way>('tram');
  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header style={onGreen} {...stylex.props(s.front)}>
        <div {...stylex.props(s.wrap)}>
          <div {...stylex.props(s.bar)}>
            <span {...stylex.props(s.barText)}>Open tonight from 5:30</span>
            <nav aria-label="Main" {...stylex.props(s.links)}>
              {LINKS.map(link => (
                <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.onFront} />
              ))}
            </nav>
            <Button variant="primary" label={isPhone ? 'Book' : 'Book a table'} onClick={() => goTo('od-book')} xstyle={s.goldButton} />
            {isPhone && (
              <DropdownMenu
                hasChevron={false}
                button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.onFront}}
                items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
              />
            )}
          </div>
          <div {...stylex.props(s.fascia)}>
            <div {...stylex.props(s.signSide)}>Eleven tables, one stove, and a menu that changes on Tuesdays.</div>
            <h1 {...stylex.props(s.sign)}>Odile</h1>
            <div {...stylex.props(s.signSide, s.signEnd)}>
              Linden and Fourth
              <br />
              since 2014
            </div>
          </div>
        </div>
        <img src={PHOTO} alt="The dining room at dusk: marble tables, bread and olives by candlelight, brass lamps, and the striped awning over the street" width={1280} height={720} fetchPriority="high" {...stylex.props(s.photo)} />
      </header>

      <main>
        <section {...stylex.props(s.wrap, s.intro)}>
          <p {...stylex.props(s.introText)}>We cook what the market had this morning, in butter, for people who live close enough to walk home.</p>
          <div {...stylex.props(s.tonight)}>
            <span>
              <span {...stylex.props(s.strong)}>Tonight, Thursday:</span> morels came in, so the chicken has them. Two seats at the bar are kept for walk-ins.
            </span>
            <div {...stylex.props(s.row)}>
              <Button variant="primary" label="Pick your table" onClick={() => goTo('od-book')} xstyle={s.tall} />
              <Button variant="secondary" label="Read the menu" onClick={() => goTo('od-menu')} xstyle={s.tall} />
            </div>
          </div>
        </section>

        <section id="od-menu" {...stylex.props(s.wrap, s.section)}>
          <Menu />
        </section>

        <section id="od-book" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Pick your table</h2>
          <p {...stylex.props(s.sub)}>This is the actual room. Table 6 is the one people get engaged at.</p>
          <Reserve />
        </section>

        <section id="od-chef" {...stylex.props(s.wrap, s.section, s.chef)}>
          <ChefPicture />
          <div>
            <h2 {...stylex.props(s.h2)}>Odile still does the pans</h2>
            <p {...stylex.props(s.prose)}>Odile Marchetti grew up over her mother’s charcuterie in Lyon and swore she would never cook. She was an accountant for six years, and she says that is why we are still open.</p>
            <p {...stylex.props(s.prose)}>There are four people in the kitchen and nobody shouts. If you want to see it, ask for table 11. It is close enough to get flour on you.</p>
          </div>
        </section>

        <section id="od-find" {...stylex.props(s.wrap, s.section, s.find)}>
          <div>
            <h2 {...stylex.props(s.h2)}>When and where</h2>
            <dl {...stylex.props(s.hours)}>
              {HOURS.map(item => (
                <div key={item.day} {...stylex.props(s.hour, item.isToday && s.hourToday)}>
                  <dt>{item.isToday ? 'Tonight' : item.day}</dt>
                  <dd {...stylex.props(s.dd)}>{item.open}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <SegmentedControl label="How you are coming" size="lg" layout="fill" xstyle={s.segs} value={way} onChange={value => setWay(value as Way)}>
              {(Object.keys(WAYS) as Way[]).map(id => (
                <SegmentedControlItem xstyle={s.seg} key={id} value={id} label={WAYS[id].label} />
              ))}
            </SegmentedControl>
            <StreetMap way={way} onWay={setWay} />
            <p aria-live="polite" {...stylex.props(s.wayText)}>
              {WAYS[way].text}
            </p>
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <span>Odile, 212 Linden Street at Fourth</span>
          <span>Call 555 0142 after three, when the phone is not covered in flour</span>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};