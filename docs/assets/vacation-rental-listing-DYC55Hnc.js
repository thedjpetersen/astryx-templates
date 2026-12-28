var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vacation Rental Listing: one house on a cliff, and everything someone needs to
 * decide whether to stay and what it costs.
 *
 * Frame: a slim header, five pictures, then the house on the left and a booking
 * card that stays in view on the right.
 *
 * The calendar sets the price. Each night has its own rate, booked nights cannot
 * be crossed, and a stay of a week or more takes 10% off. Guests, up to six, do
 * not change it. Picking a topic in the reviews shows only the ones that mention it and
 * marks the sentence.
 *
 * Responsive contract:
 * - >=1000px: five-picture grid, two columns, booking card stays in view.
 * - <1000px: one column, with the price and button in a bar at the bottom.
 * - <700px: the pictures become a row to swipe, one per screen, and the calendar
 *   shows one month.
 *
 * Color: coral for the button and the chosen nights. The pictures are drawings,
 * so they stay the same in both schemes.
 *
 * Fixture policy: today is Tuesday, July 14, 2026. Prices are whole dollars. No
 * clocks, randomness, or network images.
 */

import {useId, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  BathIcon,
  CarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CookingPotIcon,
  FlameIcon,
  HeartIcon,
  LaptopIcon,
  MinusIcon,
  PlusIcon,
  ShareIcon,
  StarIcon,
  WashingMachineIcon,
  WavesIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type PhotoId = 'house' | 'living' | 'bedroom' | 'kitchen' | 'deck' | 'bath';

const PHOTOS: {id: PhotoId; title: string}[] = [
  {id: 'house', title: 'The house at sunset'},
  {id: 'living', title: 'Living room'},
  {id: 'bedroom', title: 'Upstairs bedroom'},
  {id: 'kitchen', title: 'Kitchen'},
  {id: 'deck', title: 'Deck and fire pit'},
  {id: 'bath', title: 'Bath with a view'},
];

const AMENITIES: {icon: LucideIcon; label: string}[] = [
  {icon: WavesIcon, label: 'Path down to the beach'},
  {icon: FlameIcon, label: 'Fire pit, wood included'},
  {icon: BathIcon, label: 'Soaking tub'},
  {icon: CookingPotIcon, label: 'Full kitchen'},
  {icon: LaptopIcon, label: 'Desk and 400 Mbps Wi-Fi'},
  {icon: CarIcon, label: 'Parking for two cars'},
  {icon: WashingMachineIcon, label: 'Washer and dryer'},
];

type Topic = 'view' | 'beach' | 'quiet' | 'kitchen';
const TOPICS: {id: Topic; label: string}[] = [
  {id: 'view', label: 'The view'},
  {id: 'beach', label: 'The beach'},
  {id: 'quiet', label: 'How quiet it is'},
  {id: 'kitchen', label: 'The kitchen'},
];

interface Review {
  name: string;
  when: string;
  parts: {text: string; topic?: Topic}[];
}

const REVIEWS: Review[] = [
  {
    name: 'Marisol Vega',
    when: 'June 2026',
    parts: [
      {text: 'We came for two nights and stayed four.'},
      {text: 'You wake up and the whole wall is ocean.', topic: 'view'},
      {text: 'At night there is nothing but waves.', topic: 'quiet'},
    ],
  },
  {
    name: 'Henrik Aune',
    when: 'May 2026',
    parts: [
      {text: 'The path to the beach takes about six minutes, and coming back up takes ten.', topic: 'beach'},
      {text: 'Bring real shoes.'},
      {text: 'Sharp knives, a good pan, and salt that isn’t from a packet.', topic: 'kitchen'},
    ],
  },
  {
    name: 'Tanvi Rao',
    when: 'April 2026',
    parts: [
      {text: 'I wrote half a book at that desk.'},
      {text: 'The neighbors are pelicans.', topic: 'quiet'},
      {text: 'Watch the fog come in around five, it is better than the sunset.', topic: 'view'},
    ],
  },
  {
    name: 'Cole Whitaker',
    when: 'March 2026',
    parts: [
      {text: 'Our kids lived on the beach and we never saw another family there.', topic: 'beach'},
      {text: 'We cooked every night because the kitchen made us want to.', topic: 'kitchen'},
    ],
  },
];

const NEARBY = [
  {id: 'beach', name: 'Heron Beach', how: '6 minute walk', x: 196, y: 196},
  {id: 'light', name: 'Point lighthouse', how: '25 minute walk', x: 116, y: 76},
  {id: 'town', name: 'Bakery and shops', how: '8 minute drive', x: 468, y: 92},
];

const SCORE = 4.96;
const REVIEW_COUNT = 182;
const MOST_GUESTS = 6;

/** Days are counted from July 1, 2026, which is a Wednesday, as day 0. */
const TODAY = 13;
const MONTHS = [
  {name: 'July', year: 2026, start: 0, days: 31, column: 3},
  {name: 'August', year: 2026, start: 31, days: 31, column: 6},
  {name: 'September', year: 2026, start: 62, days: 30, column: 2},
];
const LAST_DAY = 92;
const BOOKED = [
  [13, 17],
  [28, 32],
  [44, 49],
  [58, 61],
  [73, 78],
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKNIGHT = 340;
const WEEKEND = 410;
const CLEANING = 120;
const LEAST_NIGHTS = 2;

function isBooked(night: number): boolean {
  return BOOKED.some(([from, to]) => night >= from && night < to);
}
function isWeekend(night: number): boolean {
  const weekday = (night + 3) % 7;
  return weekday === 5 || weekday === 6;
}
/** The first booked night at or after a day. A stay can end that morning. */
function nextBooked(day: number): number {
  let night = day;
  while (night < LAST_DAY && !isBooked(night)) night += 1;
  return night;
}
function dateName(day: number): string {
  const month = MONTHS.find(item => day < item.start + item.days) ?? MONTHS[2];
  return \`\${month.name} \${day - month.start + 1}\`;
}
function shortDate(day: number): string {
  return \`\${WEEKDAYS[(day + 3) % 7]}, \${dateName(day).replace('September', 'Sept')}\`;
}
function rangeName(from: number, to: number): string {
  const [month, first] = dateName(from).split(' ');
  const [endMonth, last] = dateName(to).split(' ');
  return month === endMonth ? \`\${month} \${first} to \${last}\` : \`\${month} \${first} to \${endMonth} \${last}\`;
}
function money(value: number): string {
  return \`$\${Math.round(value).toLocaleString('en-US')}\`;
}
function plural(count: number, noun: string): string {
  return \`\${count} \${noun}\${count === 1 ? '' : 's'}\`;
}

interface Quote {
  nights: number;
  weeknights: number;
  weekends: number;
  discount: number;
  service: number;
  total: number;
}

function quoteFor(from: number, to: number): Quote {
  let weeknights = 0;
  let weekends = 0;
  for (let night = from; night < to; night += 1) {
    if (isWeekend(night)) weekends += 1;
    else weeknights += 1;
  }
  const nights = weeknights + weekends;
  const base = weeknights * WEEKNIGHT + weekends * WEEKEND;
  const discount = nights >= 7 ? Math.round(base * 0.1) : 0;
  const service = Math.round((base - discount) * 0.12);
  return {nights, weeknights, weekends, discount, service, total: base - discount + CLEANING + service};
}

// ============= STYLES =============

const STACK = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 699px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#C73B2C, #FF9583)',
  '--color-text-accent': 'light-dark(#B53325, #FFA595)',
  '--color-icon-accent': 'light-dark(#B53325, #FFA595)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0C05)',
  '--color-accent-muted': 'light-dark(#FCE7E2, #46231C)',
  '--color-background-body': 'light-dark(#FFFFFF, #151312)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1F1C1B)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1F1C1B)',
  '--color-text-primary': 'light-dark(#231D1B, #F4EFEC)',
  '--color-text-secondary': 'light-dark(#675E5A, #B8AEA9)',
  '--color-border': 'light-dark(#E9E3DF, #393331)',
  '--color-border-emphasized': 'light-dark(#C9BFBA, #5A514D)',
  '--color-neutral': 'light-dark(#F5F1EE, #2C2826)',
  '--hs-cta': 'light-dark(#D2402F, #FF8470)',
  '--hs-cta-hover': 'light-dark(#BC3526, #FF9786)',
  '--hs-mark': 'light-dark(#FFE3C2, #5A3E1F)',
  '--hs-shadow': 'light-dark(rgba(60, 30, 20, 0.16), rgba(0, 0, 0, 0.5))',
  '--hs-land': 'light-dark(#E8EBD9, #2B3026)',
  '--hs-sea': 'light-dark(#BFE0E6, #17333B)',
  '--hs-sand': 'light-dark(#F4E3BF, #5A4E35)',
  '--hs-tree': 'light-dark(#BFD3AC, #3C4B35)',
  '--hs-road': 'light-dark(#FFFFFF, #474B40)',
} as CSSProperties;

const s = stylex.create({
  root: {
    minHeight: '100dvh',
    boxSizing: 'border-box',
    paddingBlockEnd: {default: 72, [STACK]: 120},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  wrap: {
    maxWidth: 1120,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 18},
  },
  top: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 68},
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    fontSize: 19,
    lineHeight: '26px',
    fontWeight: 740,
    letterSpacing: '-0.025em',
    color: 'var(--color-text-accent)',
  },
  topActions: {display: 'flex', gap: 4},
  touch: {width: 42, height: 42, borderRadius: 999},
  heart: {width: 21, height: 21},
  heartOn: {fill: 'var(--hs-cta)', color: 'var(--hs-cta)'},

  // ---- pictures ----
  photos: {
    display: {default: 'grid', [PHONE]: 'flex'},
    gridTemplateColumns: '2fr 1fr 1fr',
    gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
    gap: {default: 8, [PHONE]: 0},
    height: {default: 440, [STACK]: 380, [PHONE]: 300},
    marginInline: {default: 0, [PHONE]: -18},
    borderRadius: {default: 24, [PHONE]: 0},
    overflowX: {default: 'hidden', [PHONE]: 'auto'},
    overflowY: 'hidden',
    scrollSnapType: {default: 'none', [PHONE]: 'x mandatory'},
    scrollbarWidth: 'none',
  },
  photo: {
    position: 'relative',
    display: 'block',
    width: '100%',
    height: '100%',
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'var(--color-neutral)',
    cursor: 'pointer',
    overflow: 'hidden',
    scrollSnapAlign: 'start',
    filter: {default: 'none', ':hover': 'brightness(0.94)'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: -5,
  },
  photoFirst: {gridRowEnd: 'span 2'},
  photoLast: {display: {default: 'none', [PHONE]: 'block'}},
  art: {display: 'block', width: '100%', height: '100%'},
  photosWrap: {position: 'relative'},
  all: {position: 'absolute', insetBlockEnd: 16, insetInlineEnd: 16},
  allButton: {
    minHeight: 38,
    paddingInline: 16,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: '#FFFFFF', ':hover': '#F5F1EE'},
    color: '#231D1B',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid #231D1B'},
  },

  // ---- columns ----
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 372px', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 80,
    marginBlockStart: {default: 32, [PHONE]: 22},
  },
  story: {display: 'flex', flexDirection: 'column', gap: {default: 44, [PHONE]: 36}, minWidth: 0},
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 40, [PHONE]: 30},
    lineHeight: {default: '46px', [PHONE]: '36px'},
    fontWeight: 740,
    letterSpacing: '-0.035em',
    textWrap: 'balance',
  },
  facts: {
    marginBlockStart: 8,
    fontSize: 17,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
  },
  rating: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    marginBlockStart: 8,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 650,
    color: 'inherit',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  star: {width: 17, height: 17, fill: 'var(--color-accent)', color: 'var(--color-accent)'},
  body: {margin: 0, marginBlockStart: 20, maxWidth: 580, fontSize: 17, lineHeight: '28px', textWrap: 'pretty'},
  host: {display: 'flex', alignItems: 'center', gap: 14, marginBlockStart: 22},
  strong: {display: 'block', fontSize: 16, lineHeight: '23px', fontWeight: 650},
  quiet: {display: 'block', fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  h2: {margin: 0, fontSize: 24, lineHeight: '31px', fontWeight: 720, letterSpacing: '-0.025em'},
  amenities: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr 1fr', [PHONE]: '1fr'},
    gap: '14px 24px',
    margin: 0,
    marginBlockStart: 18,
    padding: 0,
    listStyleType: 'none',
    fontSize: 16,
    lineHeight: '24px',
  },
  amenity: {display: 'flex', alignItems: 'center', gap: 13},
  beds: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 12,
    marginBlockStart: 18,
  },
  bedArt: {display: 'block', width: '100%', maxWidth: 120, height: 'auto', marginBlockEnd: 8},

  // ---- calendar ----
  calendarHead: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12},
  months: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr 1fr', [PHONE]: '1fr'},
    columnGap: 36,
    marginBlockStart: 20,
  },
  monthSecond: {display: {default: 'block', [PHONE]: 'none'}},
  monthName: {marginBlockEnd: 10, fontSize: 16, lineHeight: '24px', fontWeight: 650, textAlign: 'center'},
  week: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: 3},
  weekday: {
    fontSize: 13,
    lineHeight: '24px',
    textAlign: 'center',
    color: 'var(--color-text-secondary)',
  },
  cell: {position: 'relative', height: 44},
  cellAt: (column: number) => ({gridColumnStart: column}),
  band: {
    position: 'absolute',
    insetBlock: 0,
    insetInline: 0,
    backgroundColor: 'var(--color-accent-muted)',
  },
  bandFrom: {insetInlineStart: '50%'},
  bandTo: {insetInlineEnd: '50%'},
  day: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: '100%',
    maxWidth: 44,
    height: 44,
    marginInline: 'auto',
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: 'transparent',
    boxShadow: {default: 'none', ':hover:not(:disabled)': 'inset 0 0 0 1.5px var(--color-text-primary)'},
    color: {default: 'var(--color-text-primary)', ':disabled': 'var(--color-text-secondary)'},
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: {default: 600, ':disabled': 400},
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  dayOff: {textDecorationLine: 'line-through', opacity: 0.55},
  dayEnd: {
    backgroundColor: 'var(--hs-cta)',
    color: 'var(--color-on-accent)',
    boxShadow: {default: 'none', ':hover:not(:disabled)': 'none'},
  },
  calendarFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
    marginBlockStart: 12,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },

  // ---- booking ----
  side: {display: {default: 'block', [STACK]: 'none'}},
  sticky: {position: 'sticky', insetBlockStart: 24},
  card: {
    paddingInline: 24,
    paddingBlock: 24,
    borderRadius: 26,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border), 0 24px 48px -24px var(--hs-shadow)',
  },
  cardFlat: {
    paddingInline: 0,
    paddingBlock: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
    boxShadow: 'none',
  },
  price: {
    fontSize: 30,
    lineHeight: '36px',
    fontWeight: 740,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  trip: {
    marginBlockStart: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  dates: {display: 'grid', gridTemplateColumns: '1fr 1fr'},
  date: {
    paddingInline: 16,
    paddingBlock: 11,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  guests: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInlineStart: 16,
    paddingInlineEnd: 10,
    paddingBlock: 9,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border-emphasized)',
  },
  small: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  stepper: {display: 'flex', gap: 4},
  cta: {
    width: '100%',
    minHeight: 54,
    marginBlockStart: 14,
    paddingInline: 24,
    borderWidth: 0,
    borderRadius: 17,
    backgroundColor: {default: 'var(--hs-cta)', ':hover': 'var(--hs-cta-hover)'},
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 700,
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.985)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  ctaBar: {width: 'auto', marginBlockStart: 0, flexShrink: 0},
  sums: {margin: 0, marginBlockStart: 18, display: 'grid', gap: 8, fontSize: 16, lineHeight: '24px'},
  sum: {display: 'flex', justifyContent: 'space-between', gap: 16},
  sumValue: {margin: 0, fontVariantNumeric: 'tabular-nums'},
  good: {color: 'var(--color-text-success)', fontWeight: 600},
  total: {
    marginBlockStart: 6,
    paddingBlockStart: 14,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 18,
    fontWeight: 720,
  },
  note: {margin: 0, marginBlockStart: 14, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  onlyStack: {display: {default: 'none', [STACK]: 'block'}},
  bar: {
    display: {default: 'none', [STACK]: 'flex'},
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    position: 'fixed',
    insetBlockEnd: 0,
    insetInline: 0,
    zIndex: 3,
    paddingInline: 18,
    paddingBlock: '12px 16px',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 -1px 0 var(--color-border), 0 -12px 28px -14px var(--hs-shadow)',
  },

  // ---- reviews ----
  score: {display: 'flex', alignItems: 'center', gap: 14},
  scoreNumber: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 54,
    lineHeight: '58px',
    fontWeight: 740,
    letterSpacing: '-0.045em',
  },
  topics: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 18},
  topic: {
    minHeight: 38,
    paddingInline: 16,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-accent-muted)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  topicOn: {
    backgroundColor: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'},
    color: 'var(--color-background-body)',
  },
  reviews: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr 1fr', [PHONE]: '1fr'},
    gap: '30px 40px',
    marginBlockStart: 26,
  },
  reviewer: {display: 'flex', alignItems: 'center', gap: 12},
  reviewText: {margin: 0, marginBlockStart: 12, fontSize: 16, lineHeight: '26px', textWrap: 'pretty'},
  mark: {
    backgroundColor: 'var(--hs-mark)',
    color: 'inherit',
    borderRadius: 4,
    paddingInline: 3,
    boxDecorationBreak: 'clone',
  },

  // ---- map ----
  map: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 18, borderRadius: 22},
  mapLabel: {
    display: {default: 'block', [PHONE]: 'none'},
    fontSize: 14,
    fontWeight: 650,
    textAnchor: 'middle',
    fill: 'var(--color-text-primary)',
    stroke: 'var(--hs-land)',
    strokeWidth: 4,
    paintOrder: 'stroke',
  },
  places: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: '1fr'},
    gap: 6,
    marginBlockStart: 12,
  },
  place: {
    paddingInline: 14,
    paddingBlock: 10,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  placeOn: {
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
  },

  // ---- picture viewer ----
  viewer: {color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  viewerHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 12},
  viewerArt: {width: '100%', aspectRatio: '4 / 3', maxHeight: 'calc(94dvh - 200px)', borderRadius: 18, overflow: 'hidden'},
  thumbs: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8, marginBlockStart: 12},
  thumb: {
    height: {default: 72, [PHONE]: 44},
    padding: 0,
    borderWidth: 0,
    borderRadius: 11,
    overflow: 'hidden',
    cursor: 'pointer',
    opacity: {default: 0.62, ':hover': 1},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  thumbOn: {opacity: 1, boxShadow: '0 0 0 3px var(--hs-cta)'},
});

// ============= PICTURES =============

/** Dusk over the sea, shared by every window in the house. */
function Sea({x, y, width, height}: {x: number; y: number; width: number; height: number}) {
  // Each picture can be on the page twice, so its gradients need their own ids.
  const id = useId();
  const line = y + height * 0.56;
  return (
    <g>
      <defs>
        <linearGradient id={\`hs-sky-\${id}\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8FB4D6" />
          <stop offset="0.6" stopColor="#F7C9A4" />
          <stop offset="1" stopColor="#FFE3B8" />
        </linearGradient>
        <linearGradient id={\`hs-sea-\${id}\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9B695" />
          <stop offset="0.3" stopColor="#7FA8B8" />
          <stop offset="1" stopColor="#3F7488" />
        </linearGradient>
      </defs>
      <rect x={x} y={y} width={width} height={height * 0.57} fill={\`url(#hs-sky-\${id})\`} />
      <circle cx={x + width * 0.68} cy={line - height * 0.09} r={height * 0.055} fill="#FFF4D9" />
      <rect x={x} y={line} width={width} height={height * 0.44} fill={\`url(#hs-sea-\${id})\`} />
      <path
        d={\`M\${x + width * 0.62} \${line + height * 0.05}h\${width * 0.12}M\${x + width * 0.65} \${line + height * 0.1}h\${width * 0.08}M\${x + width * 0.6} \${line + height * 0.16}h\${width * 0.15}\`}
        stroke="#FFEBCB"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.8"
      />
      <path
        d={\`M\${x} \${line}c\${width * 0.08}-\${height * 0.09} \${width * 0.2}-\${height * 0.08} \${width * 0.3} 0Z\`}
        fill="#7C8AA3"
      />
    </g>
  );
}

function House() {
  return (
    <>
      <Sea x={0} y={0} width={800} height={600} />
      <path d="M0 210c60-10 130-6 190 4M430 120c60-12 150-10 210 0" stroke="#FFF1E0" strokeWidth="12" strokeLinecap="round" opacity="0.5" fill="none" />
      <path d="M800 372c-90-8-160 6-250 4-130-2-190 10-300 34-60 14-120 30-150 62-20 24-28 70-60 128h760Z" fill="#6E7F5A" />
      <path d="M100 472c-20 24-28 70-60 128h150c-10-50-8-100-90-128Z" fill="#A88B6C" />
      <path d="M100 472c40 16 58 40 72 72M66 548c30-4 60 4 92 20" stroke="#8B7056" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M250 410c110-24 170-36 300-34 90 2 160-12 250-4v40c-170-10-360-10-550-2Z" fill="#8A9A6C" />
      <g fill="#2F4A3C">
        <path d="m690 372 34-210 34 210Z" />
        <path d="m738 380 38-262 38 262Z" />
        <path d="m642 372 24-132 24 132Z" />
      </g>
      <path d="M720 366v24M776 372v24M666 366v16" stroke="#5B4335" strokeWidth="8" />
      <path d="M296 252h330v122H296Z" fill="#B98556" />
      <path d="M296 252h330v122H296Z" fill="none" />
      <path d="M560 252h66v122h-66Z" fill="#9A6A42" />
      <path d="M574 252v122M588 252v122M602 252v122M614 252v122" stroke="#855836" strokeWidth="2.5" />
      <path d="M310 268h236v106H310Z" fill="#FFD894" />
      <path d="M310 332h236v42H310Z" fill="#F2B76B" />
      <path d="M330 346h78v28h-78ZM336 334h20v14h-20Z" fill="#A85B45" />
      <path d="M470 312v62M456 312h28l-6-18h-16Z" stroke="#7C4F33" strokeWidth="4" fill="#FFF3D3" />
      <path d="M388 268v106M468 268v106" stroke="#3C3029" strokeWidth="5" />
      <path d="M310 268h236v106H310Z" fill="none" stroke="#3C3029" strokeWidth="6" />
      <path d="M392 158h196v82H392Z" fill="#D9C6AE" />
      <path d="M406 172h120v68H406Z" fill="#FFE1A6" />
      <path d="M406 172h120v68H406ZM466 172v68" fill="none" stroke="#3C3029" strokeWidth="5" />
      <path d="M416 226h38v14h-38Z" fill="#7F97A8" />
      <path d="M372 142h238v17H372Z" fill="#3C3029" />
      <path d="M264 238h380v17H264Z" fill="#3C3029" />
      <path d="M560 96h26v48h-26Z" fill="#8E7A68" />
      <path d="M206 374h440v13H206Z" fill="#C99B69" />
      <path d="M216 387v40M286 387v30M356 387v24" stroke="#7D5A3A" strokeWidth="7" />
      <path d="M210 340h86M210 340v34M239 340v34M268 340v34" stroke="#3C3029" strokeWidth="3.5" />
      <path d="M0 600c60-34 130-50 196-38 90 16 150-30 260-24 130 8 220-26 344-14v76Z" fill="#56694A" />
      <g stroke="#C9B26B" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M250 556c2-20-6-32-14-40M258 556c0-24 6-34 14-46M560 548c0-18-6-28-14-38M568 548c0-22 8-34 16-42M680 540c0-16-4-26-10-34M690 540c2-18 8-28 16-36" />
      </g>
    </>
  );
}

function LivingRoom() {
  return (
    <>
      <rect width="800" height="600" fill="#EFE3D3" />
      <path d="M0 0h800v70H0Z" fill="#D9BD98" />
      <path d="M0 18h800M0 36h800M0 54h800" stroke="#C8A97F" strokeWidth="2.5" />
      <Sea x={210} y={90} width={560} height={330} />
      <path d="M210 90h560v330H210ZM396 90v330M584 90v330" fill="none" stroke="#3C3029" strokeWidth="9" />
      <path d="M0 440h800v160H0Z" fill="#C79A6B" />
      <path d="M0 480h800M0 530h800M120 440l-60 160M330 440l-20 160M560 440l24 160M740 440l60 150" stroke="#B4875A" strokeWidth="3" />
      <path d="M50 90h110v350H50Z" fill="#8E7A68" />
      <path d="M70 300h70v90H70Z" fill="#2B2320" />
      <path d="M105 384c-24-4-24-28-8-42 0 10 8 10 8-8 20 14 24 44 0 50Z" fill="#F08A3C" />
      <path d="M190 545c60-26 420-26 500 0 20 30-520 36-500 0Z" fill="#E9DCC8" />
      <path d="M270 380h330c14 0 24 10 24 24v92H246v-92c0-14 10-24 24-24Z" fill="#B7604A" />
      <path d="M226 420c26 0 34 10 34 28v14h352v-14c0-18 8-28 34-28v98H226Z" fill="#C9705A" />
      <path d="M262 462h172v32H262ZM440 462h170v32H440Z" fill="#D88470" />
      <path d="m296 402 46-6 8 50-46 6Z" fill="#F4D9B2" />
      <path d="m530 398 46 8-8 48-46-8Z" fill="#5E7E88" />
      <path d="M246 518v16M626 518v16" stroke="#3C3029" strokeWidth="8" />
      <path d="M360 548h150l-10-14H372Z" fill="#7D5A3A" />
      <path d="M420 534c0-14 26-14 26 0Z" fill="#FFF7EA" />
      <path d="M716 500h50l-7 56h-36Z" fill="#FBF3E6" />
      <path d="M741 500c-30-20-42-66-30-100 22 20 32 60 30 100ZM741 500c26-24 40-72 26-116-24 24-32 70-26 116ZM741 500c-4-40 0-90 4-130" fill="#4E7A56" stroke="#3E6347" strokeWidth="3" />
    </>
  );
}

function Bedroom() {
  return (
    <>
      <rect width="800" height="600" fill="#DCE3E1" />
      <path d="M0 0h230v600H0Z" fill="#C99F70" />
      <path d="M38 0v600M76 0v600M114 0v600M152 0v600M190 0v600" stroke="#B4895A" strokeWidth="3" />
      <Sea x={330} y={70} width={410} height={270} />
      <path d="M330 70h410v270H330ZM534 70v270" fill="none" stroke="#3C3029" strokeWidth="9" />
      <path d="M284 52h70c10 100-8 220-26 330h-44ZM786 52h-70c-10 100 8 220 26 330h44Z" fill="#F6F0E6" />
      <path d="M306 60c4 110-2 220-8 318M764 60c-4 110 2 220 8 318" stroke="#DDD3C4" strokeWidth="4" fill="none" />
      <path d="M0 500h800v100H0Z" fill="#B98C5E" />
      <path d="M60 280h90v230H60Z" fill="#7D5A3A" />
      <path d="M120 390h500c30 0 50 20 50 50v90H120Z" fill="#FBF6EE" />
      <path d="M330 396h290c30 0 50 20 50 50v84H330c-20-40-20-90 0-134Z" fill="#7F9FAE" />
      <path d="M400 396c-12 44-12 90 0 134M500 396c-10 44-10 90 0 134M590 400c-6 40-6 90 0 130" stroke="#6B8B9B" strokeWidth="4" fill="none" />
      <path d="M128 352c60-14 100-12 120 0 8 22 6 40-4 54-40 10-80 10-116 2Z" fill="#FFFFFF" />
      <path d="M160 384c50-14 84-12 104 0 8 18 6 32-4 44-36 8-70 8-100 0Z" fill="#F0E6D8" />
      <path d="M120 530h550v14H120Z" fill="#7D5A3A" />
      <path d="M140 544v28M650 544v28" stroke="#5F432B" strokeWidth="12" />
      <path d="M150 110v66" stroke="#3C3029" strokeWidth="4" />
      <path d="M112 226c0-32 16-50 38-50s38 18 38 50Z" fill="#FFE8B8" />
      <path d="M700 452h70v78h-70Z" fill="#9A6A42" />
      <path d="M716 452v-26h34v26ZM728 426c-6-24 2-36 6-44 6 12 10 26 4 44Z" fill="#D88470" />
    </>
  );
}

function Kitchen() {
  return (
    <>
      <rect width="800" height="600" fill="#F0E7DA" />
      <path d="M0 210h800v120H0Z" fill="#E2EAE6" />
      <path d="M0 250h800M0 290h800M50 210v40M130 210v40M210 210v40M530 210v40M610 210v40M690 210v40M770 210v40M90 250v40M170 250v40M570 250v40M650 250v40M730 250v40M50 290v40M130 290v40M210 290v40M530 290v40M610 290v40M690 290v40" stroke="#CBD8D2" strokeWidth="3" />
      <Sea x={250} y={50} width={260} height={204} />
      <path d="M250 50h260v204H250ZM380 50v204" fill="none" stroke="#3C3029" strokeWidth="8" />
      <path d="M36 118h176v13H36ZM556 118h210v13H556Z" fill="#B98556" />
      <path d="M52 84h30v34H52ZM92 92h26v26H92ZM576 78h24v40h-24ZM612 90h40v28h-40Z" fill="#C9705A" />
      <path d="M132 78h20v40h-20ZM162 90h34v28h-34ZM668 82h22v36h-22Z" fill="#6D8F97" />
      <path d="M720 118c-20-14-18-40-4-50 14 10 18 34 4 50Z" fill="#4E7A56" />
      <path d="M0 330h800v22H0Z" fill="#FFFFFF" />
      <path d="M0 352h800v150H0Z" fill="#48645C" />
      <path d="M130 352v150M260 352v150M510 352v150M660 352v150" stroke="#3A534C" strokeWidth="4" />
      <path d="M100 378h16M160 378h16M480 378h16M630 378h16M690 378h16" stroke="#E0B572" strokeWidth="6" strokeLinecap="round" />
      <path d="M270 364h230v138H270Z" fill="#2F2A28" />
      <path d="M292 398h186v84H292Z" fill="#4B4340" />
      <path d="M294 382h182" stroke="#E0B572" strokeWidth="6" strokeLinecap="round" />
      <path d="M312 302h76v24h-76ZM392 308h34" fill="#C9705A" stroke="#C9705A" strokeWidth="8" strokeLinecap="round" />
      <path d="M590 330v-34c0-16 26-16 26 0" stroke="#C99A55" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M0 502h800v98H0Z" fill="#C79A6B" />
      <path d="M0 540h800M200 502l-40 98M600 502l40 98" stroke="#B4875A" strokeWidth="3" />
      <path d="M120 452h560v26H120Z" fill="#B98556" />
      <path d="M150 478h500v122H150Z" fill="#9A6A42" />
      <path d="M250 478v122M350 478v122M450 478v122M550 478v122" stroke="#855836" strokeWidth="3" />
      <path d="M236 420h122c0 24-20 34-61 34s-61-10-61-34Z" fill="#FBF6EE" />
      <circle cx="270" cy="410" r="15" fill="#E8A33D" />
      <circle cx="300" cy="404" r="16" fill="#F0B452" />
      <circle cx="328" cy="411" r="14" fill="#E8A33D" />
      <path d="M506 418h28v34h-28Z" fill="#DCE8EA" />
      <path d="M520 418c-26-14-34-44-26-66 16 12 26 38 26 66ZM520 418c22-16 32-42 26-70-18 14-28 40-26 70Z" fill="#6C9A6D" />

    </>
  );
}

function Deck() {
  return (
    <>
      <Sea x={0} y={0} width={800} height={600} />
      <path d="M0 396h800v204H0Z" fill="#A87B52" />
      <path d="M0 430h800M0 470h800M0 520h800M0 574h800" stroke="#8F6540" strokeWidth="4" />
      <path d="M0 300h800" stroke="#3C3029" strokeWidth="7" />
      <path d="M40 300v98M160 300v98M280 300v98M400 300v98M520 300v98M640 300v98M760 300v98" stroke="#3C3029" strokeWidth="5" />
      <path d="M0 330h800M0 360h800" stroke="#3C3029" strokeWidth="2" opacity="0.6" />
      <ellipse cx="400" cy="522" rx="150" ry="34" fill="#7A5535" />
      <path d="M296 462h208l-26 62H322Z" fill="#5A524E" />
      <ellipse cx="400" cy="462" rx="104" ry="21" fill="#2B2320" />
      <path d="M400 466c-54-6-54-56-22-90 2 20 18 18 14-26 46 30 66 106 8 116Z" fill="#F08A3C" />
      <path d="M402 466c-28-4-28-32-8-52 2 12 10 10 10-10 24 20 28 58-2 62Z" fill="#FFD36B" />
      <path d="M346 462h108" stroke="#6B4A30" strokeWidth="13" strokeLinecap="round" />
      <g>
        <path d="M78 336 134 330 158 446 86 452Z" fill="#E8D3B0" />
        <path d="M84 452h142l12 24H92Z" fill="#D9BE94" />
        <path d="M98 476v62M228 476v62M80 410h136" stroke="#6B4A30" strokeWidth="10" strokeLinecap="round" />
        <path d="m104 380 46-4 6 46-46 4Z" fill="#C9705A" />
      </g>
      <g transform="translate(800 0) scale(-1 1)">
        <path d="M78 336 134 330 158 446 86 452Z" fill="#E8D3B0" />
        <path d="M84 452h142l12 24H92Z" fill="#D9BE94" />
        <path d="M98 476v62M228 476v62M80 410h136" stroke="#6B4A30" strokeWidth="10" strokeLinecap="round" />
        <path d="m104 380 46-4 6 46-46 4Z" fill="#5E7E88" />
      </g>
      <path d="M0 62c200 66 560 66 800 0" stroke="#3C3029" strokeWidth="3" fill="none" />
      {[70, 190, 310, 430, 550, 670].map((x, index) => (
        <circle key={x} cx={x} cy={[88, 106, 115, 115, 104, 88][index]} r="10" fill="#FFF0C4" />
      ))}
    </>
  );
}

function Bath() {
  return (
    <>
      <rect width="800" height="600" fill="#D5DEDA" />
      <path d="M0 100h800M0 200h800M0 300h800M0 400h800M100 0v480M200 0v480M700 0v480" stroke="#C2CEC9" strokeWidth="3" />
      <Sea x={250} y={60} width={410} height={300} />
      <path d="M250 60h410v300H250Z" fill="none" stroke="#3C3029" strokeWidth="9" />
      <path d="M0 470h800v130H0Z" fill="#8F9C97" />
      <path d="M0 520h800M160 470l-50 130M400 470v130M640 470l50 130" stroke="#7F8C87" strokeWidth="3" />
      <path d="M170 366c40-20 420-20 520 0 8 90-30 168-100 176H280c-72-8-112-86-110-176Z" fill="#FFFFFF" />
      <path d="M170 366c40-20 420-20 520 0-60 22-460 22-520 0Z" fill="#EAF0EE" />
      <path d="M206 366c60-12 380-12 446 0-60 12-386 12-446 0Z" fill="#9CC3C9" />
      <path d="M680 470c0 40-30 66-90 72H280c-40-4-70-30-90-70 60 40 400 50 490-2Z" fill="#E3EAE7" />
      <path d="M730 500V300c0-34-46-34-46 0v18" stroke="#C99A55" strokeWidth="11" fill="none" strokeLinecap="round" />
      <path d="M210 350h70l-6 74h-58Z" fill="#F4D9B2" />
      <path d="M56 430h80v88H56Z" fill="#B98556" />
      <path d="M74 430v-30h20v30ZM106 430v-42h16v42Z" fill="#C9705A" />
      <path d="M60 120h70v150H60Z" fill="#FFFFFF" />
    </>
  );
}

const SCENES: Record<PhotoId, () => ReactNode> = {
  house: House,
  living: LivingRoom,
  bedroom: Bedroom,
  kitchen: Kitchen,
  deck: Deck,
  bath: Bath,
};

function Picture({id}: {id: PhotoId}) {
  const Scene = SCENES[id];
  return (
    <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" {...stylex.props(s.art)} aria-hidden="true">
      <Scene />
    </svg>
  );
}

function Bed({isBunk = false, isWide = false}: {isBunk?: boolean; isWide?: boolean}) {
  return (
    <svg viewBox="0 0 120 72" {...stylex.props(s.bedArt)} aria-hidden="true">
      <rect width="120" height="72" rx="14" fill="var(--color-neutral)" />
      {isBunk ? (
        <>
          <path d="M26 12v50M94 12v50" stroke="#9A6A42" strokeWidth="4" strokeLinecap="round" />
          <path d="M26 20h68v10H26ZM26 46h68v10H26Z" fill="#7F9FAE" />
          <path d="M29 16h16v7H29ZM29 42h16v7H29Z" fill="#FFFFFF" />
        </>
      ) : (
        <>
          <path d="M22 18v40" stroke="#9A6A42" strokeWidth="5" strokeLinecap="round" />
          <path d={isWide ? 'M24 36h76v16H24Z' : 'M24 40h70v12H24Z'} fill={isWide ? '#C9705A' : '#7F9FAE'} />
          <path d={isWide ? 'M27 28h22v11H27Z' : 'M27 33h18v9H27Z'} fill="#FFFFFF" />
          <path d="M22 54h80" stroke="#9A6A42" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

// ============= CALENDAR =============

interface MonthProps {
  index: number;
  from: number | null;
  to: number | null;
  hover: number | null;
  isSecond?: boolean;
  onPick: (day: number) => void;
  onHover: (day: number | null) => void;
}

function Month({index, from, to, hover, isSecond = false, onPick, onHover}: MonthProps) {
  const month = MONTHS[index];
  const isChoosingEnd = from !== null && to === null;
  const limit = isChoosingEnd ? nextBooked(from) : 0;
  const previewEnd = isChoosingEnd && hover !== null && hover > from && hover <= limit ? hover : to;
  return (
    <div {...stylex.props(isSecond && s.monthSecond)}>
      <div {...stylex.props(s.monthName)}>
        {month.name} {month.year}
      </div>
      <div {...stylex.props(s.week)}>
        {WEEKDAYS.map(name => (
          <span key={name} {...stylex.props(s.weekday)}>
            {name}
          </span>
        ))}
        {Array.from({length: month.days}, (_, offset) => {
          const day = month.start + offset;
          const isPast = day <= TODAY;
          let isOff = isPast || isBooked(day);
          // While choosing the last day, only days the stay can reach are open.
          if (isChoosingEnd && day > from) isOff = day > limit || day < from + LEAST_NIGHTS;
          const isFrom = day === from;
          const isTo = day === previewEnd;
          const isInside = from !== null && previewEnd !== null && day >= from && day <= previewEnd;
          return (
            <div key={day} {...stylex.props(s.cell, offset === 0 && s.cellAt(month.column + 1))}>
              {isInside && <span {...stylex.props(s.band, isFrom && s.bandFrom, isTo && s.bandTo)} />}
              <button
                type="button"
                disabled={isOff}
                aria-label={\`\${WEEKDAYS[(day + 3) % 7]}, \${dateName(day)}\${isOff ? ', not available' : ''}\`}
                aria-pressed={isFrom || day === to}
                onClick={() => onPick(day)}
                onMouseEnter={() => onHover(day)}
                onMouseLeave={() => onHover(null)}
                {...stylex.props(s.day, isOff && !isInside && s.dayOff, (isFrom || isTo) && s.dayEnd)}>
                {offset + 1}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function VacationRentalListing() {
  const [from, setFrom] = useState<number | null>(21);
  const [to, setTo] = useState<number | null>(26);
  const [hover, setHover] = useState<number | null>(null);
  const [month, setMonth] = useState(0);
  const [guests, setGuests] = useState(2);
  const [isSaved, setIsSaved] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [placeId, setPlaceId] = useState('beach');
  const [isBookedNow, setIsBookedNow] = useState(false);
  const calendarRef = useRef<HTMLElement>(null);

  const quote = from !== null && to !== null ? quoteFor(from, to) : null;
  const reviews = REVIEWS.filter(review => !topic || review.parts.some(part => part.topic === topic));
  const place = NEARBY.find(item => item.id === placeId) ?? NEARBY[0];

  const pick = (day: number) => {
    setIsBookedNow(false);
    if (from !== null && to === null && day > from) {
      setTo(day);
    } else {
      setFrom(day);
      setTo(null);
    }
  };
  const toCalendar = () => calendarRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
  const clear = () => {
    setFrom(null);
    setTo(null);
    setIsBookedNow(false);
  };
  const reserve = () => {
    if (quote) setIsBookedNow(true);
    else toCalendar();
  };
  const share = () => {
    void navigator.clipboard?.writeText('https://hearthstay.example/heron-point').catch(() => undefined);
    setIsShared(true);
  };

  let calendarTitle = 'When do you want to come?';
  if (from !== null && to === null) calendarTitle = 'Now pick the day you leave';
  if (quote) calendarTitle = \`\${plural(quote.nights, 'night')} at Heron Point\`;
  let calendarLine = 'Stays start at two nights. A week or more is 10% off.';
  if (from !== null && to !== null) calendarLine = rangeName(from, to);

  const trip = (isFlat: boolean) => (
    <div {...stylex.props(s.card, isFlat && s.cardFlat)}>
      {isBookedNow && quote && from !== null && to !== null ? (
        <div role="status">
          <h2 {...stylex.props(s.h2)}>You’re going to Heron Point</h2>
          <p {...stylex.props(s.facts)}>
            {rangeName(from, to)}, {plural(guests, 'guest')}. You pay {money(quote.total)} on {dateName(from)}.
          </p>
          <div style={{marginBlockStart: 16}}>
            <Button label="Cancel this stay" variant="secondary" size="lg" onClick={() => setIsBookedNow(false)} />
          </div>
        </div>
      ) : (
        <>
          <div {...stylex.props(s.price)}>{quote ? money(quote.total) : 'Pick your dates'}</div>
          <span {...stylex.props(s.quiet)}>
            {quote ? \`for \${plural(quote.nights, 'night')}, all fees included\` : \`From \${money(WEEKNIGHT)} a night\`}
          </span>
          <div {...stylex.props(s.trip)}>
            <div {...stylex.props(s.dates)}>
              <button type="button" onClick={toCalendar} {...stylex.props(s.date)}>
                <span {...stylex.props(s.small)}>Arrive</span>
                <span {...stylex.props(s.strong)}>{from === null ? 'Add date' : shortDate(from)}</span>
              </button>
              <button type="button" onClick={toCalendar} {...stylex.props(s.date)}>
                <span {...stylex.props(s.small)}>Leave</span>
                <span {...stylex.props(s.strong)}>{to === null ? 'Add date' : shortDate(to)}</span>
              </button>
            </div>
            <div {...stylex.props(s.guests)}>
              <span aria-live="polite">
                <span {...stylex.props(s.small)}>Up to {MOST_GUESTS}</span>
                <span {...stylex.props(s.strong)}>{plural(guests, 'guest')}</span>
              </span>
              <span {...stylex.props(s.stepper)}>
                <IconButton
                  label="Fewer guests"
                  icon={<Icon icon={MinusIcon} size="sm" color="inherit" />}
                  variant="secondary"
                  xstyle={s.touch}
                  isDisabled={guests === 1}
                  onClick={() => setGuests(guests - 1)}
                />
                <IconButton
                  label="More guests"
                  icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                  variant="secondary"
                  xstyle={s.touch}
                  isDisabled={guests === MOST_GUESTS}
                  onClick={() => setGuests(guests + 1)}
                />
              </span>
            </div>
          </div>
          {!isFlat && (
            <button type="button" onClick={reserve} {...stylex.props(s.cta)}>
              {quote ? 'Reserve' : 'Choose dates'}
            </button>
          )}
          {quote && (
            <>
              <dl {...stylex.props(s.sums)}>
                {quote.weeknights > 0 && (
                  <div {...stylex.props(s.sum)}>
                    <dt>
                      {plural(quote.weeknights, 'weeknight')} at {money(WEEKNIGHT)}
                    </dt>
                    <dd {...stylex.props(s.sumValue)}>{money(quote.weeknights * WEEKNIGHT)}</dd>
                  </div>
                )}
                {quote.weekends > 0 && (
                  <div {...stylex.props(s.sum)}>
                    <dt>
                      {plural(quote.weekends, 'weekend night')} at {money(WEEKEND)}
                    </dt>
                    <dd {...stylex.props(s.sumValue)}>{money(quote.weekends * WEEKEND)}</dd>
                  </div>
                )}
                {quote.discount > 0 && (
                  <div {...stylex.props(s.sum, s.good)}>
                    <dt>A week or more, 10% off</dt>
                    <dd {...stylex.props(s.sumValue)}>−{money(quote.discount)}</dd>
                  </div>
                )}
                <div {...stylex.props(s.sum)}>
                  <dt>Cleaning</dt>
                  <dd {...stylex.props(s.sumValue)}>{money(CLEANING)}</dd>
                </div>
                <div {...stylex.props(s.sum)}>
                  <dt>Hearthstay fee</dt>
                  <dd {...stylex.props(s.sumValue)}>{money(quote.service)}</dd>
                </div>
                <div {...stylex.props(s.sum, s.total)}>
                  <dt>Total</dt>
                  <dd {...stylex.props(s.sumValue)}>{money(quote.total)}</dd>
                </div>
              </dl>
              <p {...stylex.props(s.note)}>You pay when you arrive. Cancel free up to five days before.</p>
            </>
          )}
        </>
      )}
    </div>
  );

  const shownPhoto = viewing === null ? 0 : viewing;

  return (
    <div style={brandVars} {...stylex.props(s.root)}>
      <div {...stylex.props(s.wrap)}>
        <header {...stylex.props(s.top)}>
          <span {...stylex.props(s.brand)}>
            <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
              <path d="M14 2.5 26 12v11a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V12Z" fill="var(--hs-cta)" />
              <path d="M14 23c-5-1-5-6.5-1.5-9.5.2 2 2 2 1.7-2C19 14.5 20 21.5 14 23Z" fill="var(--color-background-body)" />
            </svg>
            Hearthstay
          </span>
          <span {...stylex.props(s.topActions)}>
            <IconButton
              label={isShared ? 'Link copied' : 'Copy link'}
              tooltip={isShared ? 'Link copied' : 'Copy link'}
              icon={<Icon icon={ShareIcon} size="md" color="inherit" />}
              variant="ghost"
              xstyle={s.touch}
              onClick={share}
            />
            <IconButton
              label={isSaved ? 'Saved' : 'Save'}
              tooltip={isSaved ? 'Saved' : 'Save'}
              aria-pressed={isSaved}
              icon={<HeartIcon {...stylex.props(s.heart, isSaved && s.heartOn)} />}
              variant="ghost"
              xstyle={s.touch}
              onClick={() => setIsSaved(!isSaved)}
            />
          </span>
        </header>

        <main>
          <div {...stylex.props(s.photosWrap)}>
            <div role="group" aria-label="Pictures" {...stylex.props(s.photos)}>
              {PHOTOS.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  aria-label={photo.title}
                  onClick={() => setViewing(index)}
                  {...stylex.props(s.photo, index === 0 && s.photoFirst, index === 5 && s.photoLast)}>
                  <Picture id={photo.id} />
                </button>
              ))}
            </div>
            <div {...stylex.props(s.all)}>
              <button type="button" onClick={() => setViewing(0)} {...stylex.props(s.allButton)}>
                All {PHOTOS.length} pictures
              </button>
            </div>
          </div>

          <div {...stylex.props(s.columns)}>
            <div {...stylex.props(s.story)}>
              <section aria-label="The house">
                <h1 {...stylex.props(s.h1)}>Cedar house above Heron Point</h1>
                <div {...stylex.props(s.facts)}>Mendocino, California. Sleeps 6 in 3 bedrooms, with 2 baths.</div>
                <a href="#reviews" {...stylex.props(s.rating)}>
                  <StarIcon {...stylex.props(s.star)} aria-hidden="true" />
                  {SCORE} from {REVIEW_COUNT} stays
                </a>
                <p {...stylex.props(s.body)}>
                  A cedar and glass house at the end of a gravel road, sixty feet above the water. Every room
                  faces the ocean. Light the stove, open the doors, and walk down to a beach that is usually
                  empty.
                </p>
                <div {...stylex.props(s.host)}>
                  <Avatar name="June Castellan" size={48} />
                  <span>
                    <span {...stylex.props(s.strong)}>June Castellan is your host</span>
                    <span {...stylex.props(s.quiet)}>Lives ten minutes away and answers within the hour</span>
                  </span>
                </div>
              </section>

              <section ref={calendarRef} aria-label="Dates">
                <div {...stylex.props(s.calendarHead)}>
                  <div aria-live="polite">
                    <h2 {...stylex.props(s.h2)}>{calendarTitle}</h2>
                    <span {...stylex.props(s.quiet)}>{calendarLine}</span>
                  </div>
                  <span {...stylex.props(s.stepper)}>
                    <IconButton
                      label="Earlier months"
                      icon={<Icon icon={ChevronLeftIcon} size="md" color="inherit" />}
                      variant="ghost"
                      xstyle={s.touch}
                      isDisabled={month === 0}
                      onClick={() => setMonth(month - 1)}
                    />
                    <IconButton
                      label="Later months"
                      icon={<Icon icon={ChevronRightIcon} size="md" color="inherit" />}
                      variant="ghost"
                      xstyle={s.touch}
                      isDisabled={month === MONTHS.length - 2}
                      onClick={() => setMonth(month + 1)}
                    />
                  </span>
                </div>
                <div {...stylex.props(s.months)}>
                  <Month index={month} from={from} to={to} hover={hover} onPick={pick} onHover={setHover} />
                  <Month
                    index={month + 1}
                    from={from}
                    to={to}
                    hover={hover}
                    isSecond
                    onPick={pick}
                    onHover={setHover}
                  />
                </div>
                <div {...stylex.props(s.calendarFoot)}>
                  You can’t stay on crossed-out days.
                  {from !== null && <Button label="Clear dates" variant="ghost" onClick={clear} />}
                </div>
              </section>

              <section aria-label="Your stay" {...stylex.props(s.onlyStack)}>
                {trip(true)}
              </section>

              <section aria-label="Where you sleep">
                <h2 {...stylex.props(s.h2)}>Where you sleep</h2>
                <div {...stylex.props(s.beds)}>
                  <div>
                    <Bed isWide />
                    <span {...stylex.props(s.strong)}>Upstairs</span>
                    <span {...stylex.props(s.quiet)}>King bed</span>
                  </div>
                  <div>
                    <Bed />
                    <span {...stylex.props(s.strong)}>Garden room</span>
                    <span {...stylex.props(s.quiet)}>Queen bed</span>
                  </div>
                  <div>
                    <Bed isBunk />
                    <span {...stylex.props(s.strong)}>Bunk room</span>
                    <span {...stylex.props(s.quiet)}>Two bunks</span>
                  </div>
                </div>
              </section>

              <section aria-label="What the house has">
                <h2 {...stylex.props(s.h2)}>What the house has</h2>
                <ul {...stylex.props(s.amenities)}>
                  {AMENITIES.map(amenity => (
                    <li key={amenity.label} {...stylex.props(s.amenity)}>
                      <Icon icon={amenity.icon} size="md" color="inherit" />
                      {amenity.label}
                    </li>
                  ))}
                </ul>
              </section>

              <section id="reviews" aria-label="Reviews">
                <div {...stylex.props(s.score)}>
                  <span {...stylex.props(s.scoreNumber)}>{SCORE}</span>
                  <span>
                    <h2 {...stylex.props(s.h2)}>What guests say</h2>
                    <span {...stylex.props(s.quiet)}>From {REVIEW_COUNT} stays since 2021</span>
                  </span>
                </div>
                <div role="group" aria-label="What reviews mention" {...stylex.props(s.topics)}>
                  {TOPICS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={topic === item.id}
                      onClick={() => setTopic(topic === item.id ? null : item.id)}
                      {...stylex.props(s.topic, topic === item.id && s.topicOn)}>
                      {item.label}
                    </button>
                  ))}
                </div>
                <div {...stylex.props(s.reviews)}>
                  {reviews.map(review => (
                    <article key={review.name}>
                      <div {...stylex.props(s.reviewer)}>
                        <Avatar name={review.name} size={40} />
                        <span>
                          <span {...stylex.props(s.strong)}>{review.name}</span>
                          <span {...stylex.props(s.small)}>{review.when}</span>
                        </span>
                      </div>
                      <p {...stylex.props(s.reviewText)}>
                        {review.parts.map((part, index) => (
                          <span key={part.text}>
                            {index > 0 && ' '}
                            {topic !== null && part.topic === topic ? (
                              <mark {...stylex.props(s.mark)}>{part.text}</mark>
                            ) : (
                              part.text
                            )}
                          </span>
                        ))}
                      </p>
                    </article>
                  ))}
                </div>
              </section>

              <section aria-label="Where it is">
                <h2 {...stylex.props(s.h2)}>Where it is</h2>
                <svg viewBox="0 0 640 300" role="img" aria-label="Map of Heron Point" {...stylex.props(s.map)}>
                  <rect width="640" height="300" fill="var(--hs-sea)" />
                  <path d="M160 0c-60 40-90 70-40 104 40 26 96 30 100 66s-50 50-30 90c10 20 40 30 50 40h400V0Z" fill="var(--hs-sand)" />
                  <path d="M176 0c-50 40-78 68-34 96 46 28 100 34 98 74-2 34-48 52-28 86 10 18 36 30 48 44h380V0Z" fill="var(--hs-land)" />
                  <g fill="var(--hs-tree)">
                    <path d="M330 190c30-24 80-20 96 10s-10 54-50 50-70-40-46-60ZM250 40c26-18 70-8 70 18s-40 36-66 22-24-28-4-40ZM520 200c30-20 90-10 90 24s-50 40-80 26-34-34-10-50Z" />
                  </g>
                  <path d="M448 0c-10 60 20 90 10 140s-60 80-50 160M456 112c60-6 120 4 184-14M452 150c-50 10-100-10-150-2" stroke="var(--hs-road)" strokeWidth="9" fill="none" strokeLinecap="round" />
                  <path
                    d={\`M296 146Q\${(296 + place.x) / 2 + 10} \${(146 + place.y) / 2 - 26} \${place.x} \${place.y}\`}
                    stroke="var(--color-accent)"
                    strokeWidth="4"
                    strokeDasharray="1 9"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {NEARBY.map(item => (
                    <circle
                      key={item.id}
                      cx={item.x}
                      cy={item.y}
                      r={item.id === placeId ? 10 : 7}
                      fill={item.id === placeId ? 'var(--color-accent)' : 'var(--color-text-primary)'}
                      stroke="var(--color-background-surface)"
                      strokeWidth="3"
                    />
                  ))}
                  <text x={place.x} y={place.y + 32} {...stylex.props(s.mapLabel)}>
                    {place.name}
                  </text>
                  <circle cx="296" cy="146" r="23" fill="var(--hs-cta)" />
                  <path d="m296 134 12 10v12h-24v-12Z" fill="var(--color-on-accent)" />
                </svg>
                <div {...stylex.props(s.places)}>
                  {NEARBY.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={item.id === placeId}
                      onClick={() => setPlaceId(item.id)}
                      {...stylex.props(s.place, item.id === placeId && s.placeOn)}>
                      <span {...stylex.props(s.strong)}>{item.name}</span>
                      <span {...stylex.props(s.small)}>{item.how}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <aside aria-label="Book this house" {...stylex.props(s.side)}>
              <div {...stylex.props(s.sticky)}>{trip(false)}</div>
            </aside>
          </div>
        </main>
      </div>

      <div {...stylex.props(s.bar)}>
        <span>
          <span {...stylex.props(s.strong)}>{quote ? money(quote.total) : \`From \${money(WEEKNIGHT)} a night\`}</span>
          <span {...stylex.props(s.small)}>
            {quote && from !== null && to !== null ? rangeName(from, to) : 'Pick your dates'}
          </span>
        </span>
        {isBookedNow ? (
          <span {...stylex.props(s.strong, s.good)}>You’re booked</span>
        ) : (
          <button type="button" onClick={reserve} {...stylex.props(s.cta, s.ctaBar)}>
            {quote ? 'Reserve' : 'Choose dates'}
          </button>
        )}
      </div>

      <Dialog
        isOpen={viewing !== null}
        onOpenChange={next => {
          if (!next) setViewing(null);
        }}
        width={920}
        maxHeight="94dvh"
        padding={4}
        aria-label="Pictures">
        <div
          onKeyDown={event => {
            if (event.key === 'ArrowRight') setViewing((shownPhoto + 1) % PHOTOS.length);
            if (event.key === 'ArrowLeft') setViewing((shownPhoto + PHOTOS.length - 1) % PHOTOS.length);
          }}
          {...stylex.props(s.viewer)}>
          <div {...stylex.props(s.viewerHead)}>
            <h2 aria-live="polite" {...stylex.props(s.h2)}>
              {PHOTOS[shownPhoto].title}
            </h2>
            <span {...stylex.props(s.stepper)}>
              <IconButton
                label="Previous picture"
                icon={<Icon icon={ChevronLeftIcon} size="md" color="inherit" />}
                variant="ghost"
                xstyle={s.touch}
                onClick={() => setViewing((shownPhoto + PHOTOS.length - 1) % PHOTOS.length)}
              />
              <IconButton
                label="Next picture"
                icon={<Icon icon={ChevronRightIcon} size="md" color="inherit" />}
                variant="ghost"
                xstyle={s.touch}
                onClick={() => setViewing((shownPhoto + 1) % PHOTOS.length)}
              />
              <IconButton
                label="Close"
                icon={<Icon icon={XIcon} size="md" color="inherit" />}
                variant="ghost"
                xstyle={s.touch}
                onClick={() => setViewing(null)}
              />
            </span>
          </div>
          <div {...stylex.props(s.viewerArt)}>
            <Picture id={PHOTOS[shownPhoto].id} />
          </div>
          <div {...stylex.props(s.thumbs)}>
            {PHOTOS.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                aria-label={photo.title}
                aria-pressed={index === shownPhoto}
                onClick={() => setViewing(index)}
                {...stylex.props(s.thumb, index === shownPhoto && s.thumbOn)}>
                <Picture id={photo.id} />
              </button>
            ))}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};