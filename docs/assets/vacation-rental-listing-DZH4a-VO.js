var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vacation Rental Listing: one A-frame in the redwoods, and everything someone needs to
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
 * Color: coral for the button and the chosen nights. The pictures are
 * photographs, so they stay the same in both schemes and carry no text.
 *
 * Fixture policy: today is Tuesday, July 14, 2026. Prices are whole dollars. No
 * clocks or randomness; the photographs are local files.
 */

import {useRef, useState, type CSSProperties} from 'react';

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

interface Photo {
  id: string;
  title: string;
  src: string;
  /** What to keep in view when a tile crops the picture. */
  focus: string;
}
function photo(path: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${path}.webp\`;
}

const PHOTOS: Photo[] = [
  {id: 'house', title: 'The house at dusk', src: photo('catalog/life-cabin-retreat'), focus: '62% 50%'},
  {id: 'living', title: 'Living room', src: photo('smb/smb-interior-design-studio'), focus: '46% 50%'},
  {id: 'bedroom', title: 'Upstairs bedroom', src: photo('smb/smb-bed-and-breakfast'), focus: '60% 50%'},
  {id: 'kitchen', title: 'Kitchen', src: photo('smb/smb-home-renovation-after'), focus: '50% 50%'},
  {id: 'bath', title: 'Green tile bath', src: photo('catalog/smb-bath-after'), focus: '36% 50%'},
  {id: 'tub', title: 'Cedar tub by the creek', src: photo('smb/smb-spa-massage-studio'), focus: '50% 50%'},
];

const AMENITIES: {icon: LucideIcon; label: string}[] = [
  {icon: WavesIcon, label: 'Path down to the creek'},
  {icon: FlameIcon, label: 'Wood stove, wood included'},
  {icon: BathIcon, label: 'Cedar tub under the trees'},
  {icon: CookingPotIcon, label: 'Full kitchen'},
  {icon: LaptopIcon, label: 'Desk and 400 Mbps Wi-Fi'},
  {icon: CarIcon, label: 'Parking for two cars'},
  {icon: WashingMachineIcon, label: 'Washer and dryer'},
];

type Topic = 'view' | 'creek' | 'quiet' | 'kitchen';
const TOPICS: {id: Topic; label: string}[] = [
  {id: 'view', label: 'The trees'},
  {id: 'creek', label: 'The creek'},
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
      {text: 'You wake up and the whole wall is redwoods.', topic: 'view'},
      {text: 'At night there is nothing but water over stones.', topic: 'quiet'},
    ],
  },
  {
    name: 'Henrik Aune',
    when: 'May 2026',
    parts: [
      {text: 'The path to the swimming hole takes about six minutes, and coming back up takes ten.', topic: 'creek'},
      {text: 'Bring real shoes.'},
      {text: 'Sharp knives, a good pan, and salt that isn’t from a packet.', topic: 'kitchen'},
    ],
  },
  {
    name: 'Tanvi Rao',
    when: 'April 2026',
    parts: [
      {text: 'I wrote half a book at that desk.'},
      {text: 'The neighbors are owls.', topic: 'quiet'},
      {text: 'Watch the fog come through the trees around five, it is better than a sunset.', topic: 'view'},
    ],
  },
  {
    name: 'Cole Whitaker',
    when: 'March 2026',
    parts: [
      {text: 'Our kids lived in the creek and we never saw another family there.', topic: 'creek'},
      {text: 'We cooked every night because the kitchen made us want to.', topic: 'kitchen'},
    ],
  },
];

const NEARBY = [
  {id: 'pool', name: 'Swimming hole', how: '6 minute walk', x: 178, y: 214},
  {id: 'grove', name: 'Old redwood grove', how: '25 minute walk', x: 104, y: 72},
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
  '--hs-water': 'light-dark(#BFE0E6, #17333B)',
  '--hs-bank': 'light-dark(#F4E3BF, #5A4E35)',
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
  art: {display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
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
  viewerArt: {width: '100%', aspectRatio: '16 / 9', maxHeight: 'calc(94dvh - 200px)', borderRadius: 18, overflow: 'hidden'},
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

/** One photograph, cropped to its frame. Buttons name it, so alt is only for the viewer. */
function Picture({photo, alt = ''}: {photo: Photo; alt?: string}) {
  return <img src={photo.src} alt={alt} draggable={false} style={{objectPosition: photo.focus}} {...stylex.props(s.art)} />;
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
  const [placeId, setPlaceId] = useState('pool');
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
    void navigator.clipboard?.writeText('https://hearthstay.example/heron-creek').catch(() => undefined);
    setIsShared(true);
  };

  let calendarTitle = 'When do you want to come?';
  if (from !== null && to === null) calendarTitle = 'Now pick the day you leave';
  if (quote) calendarTitle = \`\${plural(quote.nights, 'night')} on Heron Creek\`;
  let calendarLine = 'Stays start at two nights. A week or more is 10% off.';
  if (from !== null && to !== null) calendarLine = rangeName(from, to);

  const trip = (isFlat: boolean) => (
    <div {...stylex.props(s.card, isFlat && s.cardFlat)}>
      {isBookedNow && quote && from !== null && to !== null ? (
        <div role="status">
          <h2 {...stylex.props(s.h2)}>You’re going to Heron Creek</h2>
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
                  <Picture photo={photo} />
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
                <h1 {...stylex.props(s.h1)}>A-frame on Heron Creek</h1>
                <div {...stylex.props(s.facts)}>Mendocino, California. Sleeps 6 in 3 bedrooms, with 2 baths.</div>
                <a href="#reviews" {...stylex.props(s.rating)}>
                  <StarIcon {...stylex.props(s.star)} aria-hidden="true" />
                  {SCORE} from {REVIEW_COUNT} stays
                </a>
                <p {...stylex.props(s.body)}>
                  A cedar and glass A-frame at the end of a gravel road, sixty feet from the water. Every room
                  looks into old redwoods. Light the stove, open the doors, and walk down to a creek you will
                  usually have to yourselves.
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
                <svg viewBox="0 0 640 300" role="img" aria-label="Map of Heron Creek" {...stylex.props(s.map)}>
                  <rect width="640" height="300" fill="var(--hs-land)" />
                  <g fill="var(--hs-tree)">
                    <path d="M0 0h230c-6 34-40 52-86 50s-60 34-90 40-42-8-54-6ZM0 176c40-10 70 8 84 34s6 60 34 90H0ZM330 190c30-24 80-20 96 10s-10 54-50 50-70-40-46-60ZM262 36c26-18 90-12 98 16s-40 36-76 22-42-24-22-38ZM520 200c30-20 90-10 90 24s-50 40-80 26-34-34-10-50Z" />
                  </g>
                  <path d="M-10 128c50-20 92-6 124 22s72 34 88 66-10 60 30 96" stroke="var(--hs-bank)" strokeWidth="32" fill="none" strokeLinecap="round" />
                  <path d="M-10 128c50-20 92-6 124 22s72 34 88 66-10 60 30 96" stroke="var(--hs-water)" strokeWidth="19" fill="none" strokeLinecap="round" />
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
            <Picture photo={PHOTOS[shownPhoto]} alt={PHOTOS[shownPhoto].title} />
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
                <Picture photo={photo} />
              </button>
            ))}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};