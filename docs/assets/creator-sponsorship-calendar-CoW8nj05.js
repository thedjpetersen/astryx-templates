var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sponsorship Calendar: which brand gets which day, and what the month earns.
 *
 * Frame: LayoutHeader (mark, creator, month) | LayoutContent: a money bar for
 * July and a month grid with one sponsor slot on each publishing day |
 * LayoutPanel end 348: offers waiting for an answer, then the chosen deal.
 *
 * Pick an offer and the calendar answers it: days that fit light up, and days
 * within two weeks of a rival brand say which rival is in the way. Booking a
 * day moves the offer onto the calendar, adds its color to the money bar and
 * sets its due dates counting back from the day it goes live.
 *
 * Responsive contract:
 * - >=1080px: calendar and offers side by side.
 * - 760 to 1079px: offers sit above the calendar; a deal opens as a drawer.
 * - <760px: the grid becomes a list of slots by week.
 *
 * Container policy: the month grid; a slot is a tinted block, an open one is
 * only an outline.
 *
 * Color policy: green for actions. Each brand has its own color and glyph, used
 * for its block, its share of the bar and its deal.
 *
 * Fixture policy: invented brands and prices; today is fixed at July 8, 2026.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MailIcon, MicIcon, VideoIcon, type LucideIcon} from 'lucide-react';

// ============= MONTH =============

type Format = 'video' | 'letter' | 'podcast';

const FORMATS: Record<Format, {name: string; icon: LucideIcon; price: number}> = {
  video: {name: 'Video', icon: VideoIcon, price: 6500},
  letter: {name: 'Newsletter', icon: MailIcon, price: 1800},
  podcast: {name: 'Podcast', icon: MicIcon, price: 2400},
};

const TODAY = 8;
const GOAL = 52000;
const REST = 14;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** July 2026 starts on a Wednesday. */
function weekday(day: number): number {
  return (((day + 2) % 7) + 7) % 7;
}

function formatOn(day: number): Format | null {
  if (day < 1 || day > 31) return null;
  return (
    ({2: 'video', 5: 'video', 3: 'letter', 4: 'podcast'} as Record<number, Format>)[weekday(day)] ??
    null
  );
}

const SLOTS = Array.from({length: 31}, (_, i) => i + 1).filter(day => formatOn(day) !== null);

/** Days are counted from July 1, so 0 is June 30 and 32 is August 1. */
function dateWord(day: number): string {
  if (day < 1) return \`Jun \${30 + day}\`;
  if (day > 31) return \`Aug \${day - 31}\`;
  return \`Jul \${day}\`;
}

// ============= BRANDS =============

type Glyph = 'leaf' | 'flame' | 'box' | 'moon' | 'wave' | 'bean' | 'blade' | 'drop' | 'card';

interface Brand {
  id: string;
  name: string;
  kind: string;
  glyph: Glyph;
  ink: string;
}

const BRANDS: Record<string, Brand> = {
  nettle: {
    id: 'nettle',
    name: 'Nettle & Oat',
    kind: 'Drinks',
    glyph: 'leaf',
    ink: 'light-dark(#5B7F1F, #A9CF63)',
  },
  kindle: {
    id: 'kindle',
    name: 'Kindlewood',
    kind: 'Cookware',
    glyph: 'flame',
    ink: 'light-dark(#BF4A1C, #F39A70)',
  },
  parcel: {
    id: 'parcel',
    name: 'Parcelry',
    kind: 'Meal kits',
    glyph: 'box',
    ink: 'light-dark(#A06A00, #E8B64C)',
  },
  loop: {
    id: 'loop',
    name: 'Loopwell',
    kind: 'Sleep',
    glyph: 'moon',
    ink: 'light-dark(#5A4BB8, #ACA0F5)',
  },
  fathom: {
    id: 'fathom',
    name: 'Fathom',
    kind: 'Software',
    glyph: 'wave',
    ink: 'light-dark(#1F6FA8, #7DBCEB)',
  },
  harrow: {
    id: 'harrow',
    name: 'Harrow Coffee',
    kind: 'Drinks',
    glyph: 'bean',
    ink: 'light-dark(#7A4A2B, #D1A07C)',
  },
  salt: {
    id: 'salt',
    name: 'Saltmarsh',
    kind: 'Cookware',
    glyph: 'blade',
    ink: 'light-dark(#3F6470, #93BDCA)',
  },
  umber: {
    id: 'umber',
    name: 'Umber',
    kind: 'Skincare',
    glyph: 'drop',
    ink: 'light-dark(#B0386F, #F294BD)',
  },
  tide: {
    id: 'tide',
    name: 'Tidepool',
    kind: 'Banking',
    glyph: 'card',
    ink: 'light-dark(#0E7A74, #63CCC4)',
  },
};

interface Deal {
  day: number;
  brand: string;
  pay: number;
  /** Steps finished, in order of STEPS. */
  done: boolean[];
}

/** Days from the live date. */
const STEPS = [
  {name: 'Brief agreed', offset: -14},
  {name: 'Script sent', offset: -9},
  {name: 'Draft approved', offset: -3},
  {name: 'Live', offset: 0},
  {name: 'Paid', offset: 30},
];

function steps(count: number): boolean[] {
  return STEPS.map((_, i) => i < count);
}

const DEALS: Deal[] = [
  {day: 1, brand: 'kindle', pay: 1800, done: steps(5)},
  {day: 2, brand: 'loop', pay: 2400, done: steps(4)},
  {day: 3, brand: 'parcel', pay: 6500, done: steps(4)},
  {day: 8, brand: 'nettle', pay: 1800, done: steps(3)},
  {day: 9, brand: 'fathom', pay: 2400, done: steps(3)},
  {day: 10, brand: 'nettle', pay: 6800, done: steps(2)},
  {day: 17, brand: 'kindle', pay: 6500, done: steps(1)},
  {day: 22, brand: 'parcel', pay: 1800, done: steps(1)},
  {day: 23, brand: 'loop', pay: 2400, done: steps(0)},
  {day: 28, brand: 'fathom', pay: 7200, done: steps(1)},
];

interface Offer {
  brand: string;
  format: Format;
  pay: number;
  ask: string;
}

const OFFERS: Offer[] = [
  {
    brand: 'harrow',
    format: 'video',
    pay: 7000,
    ask: '60 seconds near the start, and a pinned comment',
  },
  {brand: 'salt', format: 'video', pay: 6200, ask: 'Use the chef’s knife on camera'},
  {brand: 'umber', format: 'podcast', pay: 2600, ask: 'Read in your own words, no script'},
  {brand: 'tide', format: 'letter', pay: 2000, ask: 'One paragraph above the recipe'},
];

type Verdict = {kind: 'fits'} | {kind: 'rival'; rival: Brand; day: number} | {kind: 'no'};

/** Two brands of the same kind need two weeks between them. */
function judge(offer: Offer, day: number, deals: Deal[]): Verdict {
  if (formatOn(day) !== offer.format || day <= TODAY || deals.some(deal => deal.day === day))
    return {kind: 'no'};
  const brand = BRANDS[offer.brand];
  const clash = deals
    .filter(deal => BRANDS[deal.brand].kind === brand.kind && Math.abs(deal.day - day) < REST)
    .sort((a, b) => Math.abs(a.day - day) - Math.abs(b.day - day))[0];
  return clash ? {kind: 'rival', rival: BRANDS[clash.brand], day: clash.day} : {kind: 'fits'};
}

function lateStep(deal: Deal): number {
  return STEPS.findIndex((step, i) => !deal.done[i] && deal.day + step.offset < TODAY);
}

function money(value: number): string {
  return \`$\${value.toLocaleString('en-US')}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1D6B50, #86D6B4)',
  '--color-text-accent': 'light-dark(#1D6B50, #86D6B4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06291C)',
  '--color-accent-muted': 'light-dark(#E6F3EC, #18332A)',
  '--color-background-body': 'light-dark(#FFFFFF, #141514)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141514)',
  '--color-text-secondary': 'light-dark(#60655F, #A8ADA6)',
  '--spn-line': 'light-dark(#E8EAE6, #2A2D2A)',
  '--spn-out': 'light-dark(#F8F9F7, #1A1C1A)',
  '--spn-late': 'light-dark(#B23A24, #F29480)',
  '--spn-track': 'light-dark(#ECEEEA, #262926)',
} as CSSProperties;

const PHONE = '@media (max-width: 759px)';
const NO_END = '@media (max-width: 1079px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  brandName: {fontSize: 16, lineHeight: '20px', fontWeight: 600},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  main: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlockStart: 18,
    paddingBlockEnd: 20,
  },

  // ---- money ----
  headline: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10},
  title: {fontSize: 26, lineHeight: '32px', letterSpacing: '-0.02em'},
  bar: {
    display: 'flex',
    gap: 2,
    height: 28,
    marginBlockStart: 10,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'var(--spn-track)',
  },
  part: {
    display: 'grid',
    placeItems: 'center',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    color: 'var(--color-background-surface)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-text-primary)'},
    outlineOffset: -3,
    opacity: {default: 1, ':hover': 0.85},
    transitionProperty: 'width',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  partSize: (width: string, ink: string) => ({width, backgroundColor: ink}),

  // ---- grid ----
  week: {
    display: 'grid',
    gridTemplateColumns:
      'minmax(0, 0.55fr) minmax(0, 0.55fr) repeat(4, minmax(0, 1.25fr)) minmax(0, 0.55fr)',
  },
  weekHead: {
    marginBlockStart: 20,
    paddingBlockEnd: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  weekWord: {paddingInlineStart: 10},
  month: {
    display: 'grid',
    gridTemplateRows: 'repeat(5, minmax(112px, 1fr))',
    flexGrow: 1,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--spn-line)',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
  },
  weekRow: {
    borderBottomWidth: {default: 1, ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--spn-line)',
  },
  day: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    padding: 5,
    borderInlineEndWidth: {default: 1, ':last-child': 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--spn-line)',
  },
  dayOut: {backgroundColor: 'var(--spn-out)', color: 'var(--color-text-disabled)'},
  number: {
    alignSelf: 'flex-start',
    minWidth: 14,
    paddingInline: 6,
    fontSize: 13,
    lineHeight: '22px',
    textAlign: 'center',
    borderRadius: 11,
  },
  numberNow: {
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontWeight: 600,
  },

  // ---- slot ----
  slot: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    flexGrow: 1,
    minHeight: 0,
    width: '100%',
    boxSizing: 'border-box',
    marginBlockStart: 4,
    paddingBlock: 8,
    paddingInline: 9,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: 8,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  booked: {
    backgroundColor: 'color-mix(in srgb, var(--ink) 15%, var(--color-background-surface))',
    cursor: 'pointer',
    borderColor: {
      default: 'transparent',
      ':hover': 'color-mix(in srgb, var(--ink) 45%, transparent)',
    },
  },
  bookedOn: {borderColor: 'var(--ink)'},
  bookedFaded: {opacity: 0.45},
  slotTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
    maxWidth: '100%',
    fontSize: 14,
    fontWeight: 600,
  },
  slotLine: {display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)'},
  late: {color: 'var(--spn-late)', fontWeight: 600},
  openSlot: {
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
  },
  quiet: {opacity: 0.6},
  fits: {
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      ':hover': 'color-mix(in srgb, var(--color-accent) 24%, var(--color-background-surface))',
    },
    color: 'var(--color-text-accent)',
    cursor: 'pointer',
  },
  pips: {display: 'flex', gap: 3, marginBlockStart: 'auto', width: '100%'},
  pip: {
    flexGrow: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'color-mix(in srgb, var(--ink) 25%, transparent)',
  },
  pipOn: {backgroundColor: 'var(--ink)'},

  // ---- list, phones ----
  weekName: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    marginBlockStart: 20,
    marginBlockEnd: 2,
  },
  listRow: {
    display: 'grid',
    gridTemplateColumns: '52px minmax(0, 1fr)',
    alignItems: 'stretch',
    columnGap: 8,
    fontSize: 14,
    lineHeight: '20px',
  },
  listDay: {paddingBlockStart: 13, color: 'var(--color-text-secondary)'},

  // ---- offers and deal ----
  side: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignContent: 'start',
    gap: 28,
    paddingInline: 24,
    paddingBlock: 20,
  },
  topOffers: {marginBlockStart: 22},
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  offers: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      [NO_END]: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
    },
    alignItems: 'start',
    gap: 4,
    margin: 0,
    marginBlockStart: 8,
    marginInline: -10,
    padding: 0,
    listStyle: 'none',
  },
  offer: {borderRadius: 'var(--radius-element)'},
  offerOn: {backgroundColor: 'var(--color-accent-muted)'},
  offerRow: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    boxSizing: 'border-box',
    padding: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  strong: {fontWeight: 600},
  offerMore: {
    display: 'grid',
    gap: 10,
    paddingInlineStart: 54,
    paddingInlineEnd: 12,
    paddingBlockEnd: 14,
    fontSize: 14,
    lineHeight: '20px',
  },
  fitDays: {display: 'flex', flexWrap: 'wrap', gap: 6},
  offerText: {margin: 0, textWrap: 'pretty'},
  dealHead: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
  },
  dealName: {fontSize: 18, lineHeight: '24px'},
  dealPay: {fontSize: 18, lineHeight: '24px', fontWeight: 600},
  steps: {margin: 0, marginBlockStart: 14, padding: 0, listStyle: 'none'},
  step: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 42,
    borderBottomWidth: {default: 1, ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--spn-line)',
  },
  drawerHead: {paddingBlock: 14, paddingInlineStart: 20, paddingInlineEnd: 12},
  drawerPad: {paddingInline: 24, paddingBlock: 20},
});

// ============= PIECES =============

const GLYPHS: Record<Glyph, ReactNode> = {
  leaf: <path d="M10 26C10 15 16 9 27 9c0 11-6 17-17 17Zm0 0 9-9" />,
  flame: (
    <path d="M18 8c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 1.500-4.500 3-6 .5 2 1.500 3 2.500 3 1.500-3 0-6 1.500-10Z" />
  ),
  box: <path d="M10 13.500 18 9l8 4.500v9L18 27l-8-4.500v-9Zm0 0 8 4.500 8-4.500M18 18v9" />,
  moon: <path d="M25.500 20.500A9 9 0 1 1 15.500 10.500a7.500 7.500 0 0 0 10 10Z" />,
  wave: (
    <path d="M8.500 15c3-3 6-3 9.500 0s6.500 3 9.500 0M8.500 21.500c3-3 6-3 9.500 0s6.500 3 9.500 0" />
  ),
  bean: (
    <path d="M12 25c-4-4-2-11 2.500-14S24 8.500 25 12s-1 9-4.500 12-6.500 3-8.500 1Zm0 0c2-7 6-5 12.500-14" />
  ),
  blade: <path d="M9 21 24 8.500c2 4.500 1 9-3.500 12.500H9Zm3 0-3 6" />,
  drop: <path d="M18 8.500c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12Z" />,
  card: <path d="M9 12.500h18v12H9zM9 17h18" />,
};

function Logo({brand, size = 32}: {brand: Brand; size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
      style={{flexShrink: 0, color: brand.ink}}>
      <rect width="36" height="36" rx="10" fill="currentColor" />
      <g
        fill="none"
        stroke="var(--color-background-surface)"
        strokeWidth={size < 24 ? 3 : 2.2}
        strokeLinecap="round"
        strokeLinejoin="round">
        {GLYPHS[brand.glyph]}
      </g>
    </svg>
  );
}

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M7 10.500h14M7 10.500V20a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 21 20v-9.500M7 10.500v-1A1.500 1.500 0 0 1 8.500 8h11A1.500 1.500 0 0 1 21 9.500v1M10.500 6v3m7-3v3m-6.500 6.500 2.200 2.200 4-4"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.800"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SlotProps {
  day: number;
  deals: Deal[];
  offer: Offer | null;
  chosenDay: number | null;
  onChoose: (day: number) => void;
  onBook: (day: number) => void;
}

/** One publishing day: a brand, an open slot, or an answer to the chosen offer. */
function Slot({day, deals, offer, chosenDay, onChoose, onBook}: SlotProps) {
  const format = FORMATS[formatOn(day)!];
  const deal = deals.find(one => one.day === day);
  const line = (
    <span {...stylex.props(s.slotLine)}>
      <Icon icon={format.icon} size="xsm" color="inherit" />
      {format.name}
    </span>
  );

  if (deal) {
    const brand = BRANDS[deal.brand];
    const late = lateStep(deal);
    const isOn = day === chosenDay;
    return (
      <button
        type="button"
        aria-pressed={isOn}
        aria-label={\`\${dateWord(day)}, \${brand.name}, \${format.name}, \${money(deal.pay)}\`}
        onClick={() => onChoose(day)}
        {...stylex.props(
          s.slot,
          s.booked,
          isOn && !offer && s.bookedOn,
          offer !== null && s.bookedFaded,
        )}
        style={{'--ink': brand.ink} as CSSProperties}>
        <span {...stylex.props(s.slotTop)}>
          <Logo brand={brand} size={18} />
          {brand.name}
        </span>
        {late >= 0 && !offer ? (
          <span {...stylex.props(s.late)}>
            {STEPS[late].name === 'Script sent'
              ? 'Script is late'
              : STEPS[late].name === 'Draft approved'
                ? 'Draft is late'
                : 'Brief is late'}
          </span>
        ) : (
          line
        )}
        <span aria-hidden="true" {...stylex.props(s.pips)}>
          {deal.done.map((isDone, i) => (
            <span key={i} {...stylex.props(s.pip, isDone && s.pipOn)} />
          ))}
        </span>
      </button>
    );
  }

  if (offer) {
    const verdict = judge(offer, day, deals);
    if (verdict.kind === 'fits') {
      return (
        <button
          type="button"
          aria-label={\`Book \${BRANDS[offer.brand].name} on \${dateWord(day)}\`}
          onClick={() => onBook(day)}
          {...stylex.props(s.slot, s.fits)}>
          <span {...stylex.props(s.slotTop)}>Book this day</span>
          <span>{money(offer.pay)}</span>
        </button>
      );
    }
    return (
      <div {...stylex.props(s.slot, s.openSlot, verdict.kind === 'no' && s.quiet)}>
        {verdict.kind === 'rival' ? (
          <span>
            Too close to {verdict.rival.name} on {dateWord(verdict.day)}
          </span>
        ) : (
          line
        )}
      </div>
    );
  }

  const isGone = day < TODAY;
  return (
    <div {...stylex.props(s.slot, s.openSlot, isGone && s.quiet)}>
      {line}
      <span>{isGone ? 'Went unsold' : \`Open, \${money(format.price)}\`}</span>
    </div>
  );
}

// ============= PAGE =============

export default function CreatorSponsorshipCalendar() {
  const hasEnd = useMediaQuery('(min-width: 1080px)', true);
  const isPhone = useMediaQuery('(max-width: 759px)', false);
  const [deals, setDeals] = useState(DEALS);
  const [offers, setOffers] = useState(OFFERS);
  const [offerId, setOfferId] = useState<string | null>(null);
  const [chosenDay, setChosenDay] = useState<number | null>(10);
  const [isOpen, setIsOpen] = useState(false);

  const offer = offers.find(one => one.brand === offerId) ?? null;
  const deal = deals.find(one => one.day === chosenDay) ?? null;
  const booked = deals.reduce((sum, one) => sum + one.pay, 0);
  const openDays = SLOTS.filter(day => day > TODAY && !deals.some(one => one.day === day));
  const ordered = [...deals].sort((a, b) => a.day - b.day);
  const byBrand = [...new Set(ordered.map(one => one.brand))].map(id => ({
    brand: BRANDS[id],
    deals: ordered.filter(one => one.brand === id),
  }));
  const scale = Math.max(GOAL, booked);

  const choose = (day: number) => {
    setOfferId(null);
    setChosenDay(day);
    setIsOpen(true);
  };

  const book = (day: number) => {
    if (!offer) return;
    setDeals([...deals, {day, brand: offer.brand, pay: offer.pay, done: steps(0)}]);
    setOffers(offers.filter(one => one !== offer));
    setOfferId(null);
    setChosenDay(day);
  };

  const slot = (day: number) => (
    <Slot
      day={day}
      deals={deals}
      offer={offer}
      chosenDay={chosenDay}
      onChoose={choose}
      onBook={book}
    />
  );

  const offerList = (
    <section>
      <Heading level={2} xstyle={s.sideTitle}>
        {offers.length === 0
          ? 'No offers waiting'
          : \`\${offers.length} \${offers.length === 1 ? 'offer' : 'offers'} waiting\`}
      </Heading>
      {offers.length === 0 && (
        <EmptyState
          isCompact
          title="You answered them all"
          description="New offers will show up here."
        />
      )}
      <ul {...stylex.props(s.offers)}>
        {offers.map(one => {
          const brand = BRANDS[one.brand];
          const isOn = one.brand === offerId;
          const fits = SLOTS.filter(day => judge(one, day, deals).kind === 'fits');
          return (
            <li key={one.brand} {...stylex.props(s.offer, isOn && s.offerOn)}>
              <button
                type="button"
                aria-expanded={isOn}
                onClick={() => setOfferId(isOn ? null : one.brand)}
                {...stylex.props(s.offerRow)}>
                <Logo brand={brand} />
                <span>
                  <span {...stylex.props(s.strong)}>{brand.name}</span>
                  <span {...stylex.props(s.small)} style={{display: 'block'}}>
                    {FORMATS[one.format].name}, {brand.kind.toLowerCase()}
                  </span>
                </span>
                <span {...stylex.props(s.strong)}>{money(one.pay)}</span>
              </button>
              {isOn && (
                <div {...stylex.props(s.offerMore)}>
                  <p {...stylex.props(s.offerText)}>{one.ask}.</p>
                  <p {...stylex.props(s.offerText)}>
                    {fits.length === 0
                      ? 'No day fits this month.'
                      : 'Pick a day here or on the calendar.'}
                  </p>
                  <div {...stylex.props(s.fitDays)}>
                    {fits.map(day => (
                      <Button
                        key={day}
                        label={dateWord(day)}
                        size="sm"
                        variant="primary"
                        onClick={() => book(day)}
                      />
                    ))}
                    <Button
                      label="Say no"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setOffers(offers.filter(other => other !== one));
                        setOfferId(null);
                      }}
                    />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );

  const dealView = deal && (
    <section>
      <div {...stylex.props(s.dealHead)}>
        <Logo brand={BRANDS[deal.brand]} size={40} />
        <div>
          <Heading level={2} xstyle={s.dealName}>
            {BRANDS[deal.brand].name}
          </Heading>
          <span {...stylex.props(s.note)}>
            {FORMATS[formatOn(deal.day)!].name}, {dateWord(deal.day)}
          </span>
        </div>
        <span {...stylex.props(s.dealPay)}>{money(deal.pay)}</span>
      </div>
      <ul {...stylex.props(s.steps)}>
        {STEPS.map((step, i) => {
          const due = deal.day + step.offset;
          const isLate = !deal.done[i] && due < TODAY;
          return (
            <li key={step.name} {...stylex.props(s.step)}>
              <CheckboxInput
                label={step.name}
                value={deal.done[i]}
                onChange={checked =>
                  setDeals(
                    deals.map(one =>
                      one === deal
                        ? {...one, done: one.done.map((was, j) => (j === i ? checked : was))}
                        : one,
                    ),
                  )
                }
              />
              <span {...stylex.props(s.small, isLate && s.late)}>
                {isLate ? \`Late, was \${dateWord(due)}\` : due === TODAY ? 'Today' : dateWord(due)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );

  const weeks = Array.from({length: 5}, (_, week) =>
    Array.from({length: 7}, (_, i) => week * 7 + i - 2),
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <span {...stylex.props(s.brandName)}>Mara Quill</span>
              <span {...stylex.props(s.note)}>Sponsors</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="July">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.headline)}>
                <Heading level={1} xstyle={s.title}>
                  {money(booked)} in July
                </Heading>
                <span {...stylex.props(s.note)}>
                  {booked >= GOAL
                    ? \`Past your \${money(GOAL)} goal\`
                    : \`\${money(GOAL - booked)} short of your goal, \${openDays.length} slots still open\`}
                </span>
              </div>
              <div {...stylex.props(s.bar)}>
                {byBrand.map(one => {
                  const total = one.deals.reduce((sum, item) => sum + item.pay, 0);
                  return (
                    <button
                      key={one.brand.id}
                      type="button"
                      aria-label={\`\${one.brand.name}, \${money(total)}\`}
                      title={\`\${one.brand.name}, \${money(total)}\`}
                      onClick={() => choose(one.deals[one.deals.length - 1].day)}
                      {...stylex.props(
                        s.part,
                        s.partSize(\`\${(total / scale) * 100}%\`, one.brand.ink),
                      )}>
                      <Logo brand={one.brand} size={22} />
                    </button>
                  );
                })}
              </div>
              {!hasEnd && <div {...stylex.props(s.topOffers)}>{offerList}</div>}

              {isPhone ? (
                weeks.map(week => {
                  const days = week.filter(day => formatOn(day) !== null);
                  if (days.length === 0) return null;
                  return (
                    <section key={week[0]}>
                      <Heading level={2} xstyle={s.weekName}>
                        {dateWord(days[0])} to {days[days.length - 1]}
                      </Heading>
                      {days.map(day => (
                        <div key={day} {...stylex.props(s.listRow)}>
                          <span {...stylex.props(s.listDay)}>
                            {WEEKDAYS[weekday(day)]} {day}
                          </span>
                          {slot(day)}
                        </div>
                      ))}
                    </section>
                  );
                })
              ) : (
                <>
                  <div {...stylex.props(s.week, s.weekHead)} aria-hidden="true">
                    {WEEKDAYS.map(name => (
                      <span key={name} {...stylex.props(s.weekWord)}>
                        {name}
                      </span>
                    ))}
                  </div>
                  <div {...stylex.props(s.month)}>
                    {weeks.map(week => (
                      <div key={week[0]} {...stylex.props(s.week, s.weekRow)}>
                        {week.map(day => {
                          const isOut = day < 1 || day > 31;
                          return (
                            <div key={day} {...stylex.props(s.day, isOut && s.dayOut)}>
                              <span {...stylex.props(s.number, day === TODAY && s.numberNow)}>
                                {day < 1 ? 30 + day : day > 31 ? day - 31 : day}
                              </span>
                              {formatOn(day) !== null && slot(day)}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={348} padding={0} label="Offers and deal">
              <div {...stylex.props(s.side)}>
                {offerList}
                {!offer && dealView}
              </div>
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isOpen && !hasEnd && deal !== null}
        onOpenChange={setIsOpen}
        label="Deal"
        width={360}
        padding={0}>
        <DrawerHeader xstyle={s.drawerHead} title="Deal" onOpenChange={setIsOpen} />
        <div {...stylex.props(s.drawerPad)}>{dealView}</div>
      </Drawer>
    </div>
  );
}
`;export{e as default};