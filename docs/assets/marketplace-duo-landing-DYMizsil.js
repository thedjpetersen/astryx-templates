var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Two-Sided Marketplace Landing — the home page for Kitloop, where neighbors
 * rent each other's gear.
 *
 * Frame: LayoutHeader (mark, links, side switch) | LayoutContent, one
 * scrolling page: the wall, one weekend from both sides, the split of a
 * payment, cities, questions, footer.
 *
 * The hero is a workshop shadow board. Rent something and it leaves the wall,
 * and its painted outline stays behind. Switch to lending and the wall turns
 * to outlines you fill with your own things, while the ticket adds up a month.
 * The two big words are the switch, and the whole page follows them.
 *
 * Responsive contract:
 * - >=1040px: words and ticket beside a four-column wall.
 * - 641-1039px: words above a four-column wall, then the ticket.
 * - <=640px: a two-column wall, the ticket under it, links move to a menu.
 *
 * Container policy: only the ticket is a card. The weekend, the cities, and
 * the questions are ruled rows.
 *
 * Fixture policy: eight things, twelve cities, fixed prices. No network,
 * clocks, or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MenuIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type Side = 'rent' | 'lend';
type GearId = 'tent' | 'camera' | 'bike' | 'drill' | 'kayak' | 'telescope' | 'speaker' | 'snowboard';

interface Gear {
  id: GearId;
  name: string;
  owner: string;
  away: string;
  /** Dollars a day. */
  price: number;
  /** Days a month this usually goes out. */
  usual: number;
}
const GEAR: Gear[] = [
  {id: 'tent', name: 'Tent for four', owner: 'Theo', away: '0.6 miles', price: 18, usual: 6},
  {id: 'camera', name: 'Film camera', owner: 'Priya', away: '1.2 miles', price: 22, usual: 8},
  {id: 'bike', name: 'E-bike', owner: 'Marcus', away: '0.4 miles', price: 34, usual: 11},
  {id: 'drill', name: 'Hammer drill', owner: 'Ines', away: '0.3 miles', price: 11, usual: 9},
  {id: 'kayak', name: 'Kayak', owner: 'Tove', away: '2.1 miles', price: 29, usual: 5},
  {id: 'telescope', name: 'Telescope', owner: 'Amara', away: '1.8 miles', price: 16, usual: 4},
  {id: 'speaker', name: 'Party speaker', owner: 'Felix', away: '0.9 miles', price: 27, usual: 7},
  {id: 'snowboard', name: 'Snowboard', owner: 'Dana', away: '1.5 miles', price: 24, usual: 6},
];
const gearOf = (id: GearId) => GEAR.find(item => item.id === id) ?? GEAR[0];

/** Share of every rental, in percent. */
const SPLIT = [
  {id: 'owner', label: 'The owner', share: 85, note: 'Sent the morning after it comes back.'},
  {id: 'cover', label: 'Repairs and theft', share: 9, note: 'Pays to fix or replace anything up to $2,500.'},
  {id: 'us', label: 'Kitloop', share: 6, note: 'Pays for the site, the ID checks, and the people who pick up the phone.'},
];

const WEEKEND = [
  {time: 'Wed 8:10 pm', rent: 'She asks for the tent, Friday to Sunday.', lend: 'He gets a text and says yes.'},
  {time: 'Fri 5:40 pm', rent: 'She walks over and checks the poles with him.', lend: 'They each take a photo. That is the record of how it left.'},
  {time: 'Sat 2:15 am', rent: 'It rains. One pole snaps. She says so in the app.', lend: 'Nothing to do. The cover fund buys a new pole.'},
  {time: 'Sun 6:00 pm', rent: 'She brings it back dry and folded.', lend: 'He hangs it up and marks it home.'},
  {time: 'Mon 9:00 am', rent: 'She has paid $54, all in.', lend: '$45.90 is in his bank account.'},
];

const CITIES = [
  {name: 'Seattle', things: 4480, top: 'Kayaks'},
  {name: 'Denver', things: 4120, top: 'Snowboards'},
  {name: 'Chicago', things: 3910, top: 'Drills'},
  {name: 'Portland', things: 3840, top: 'Tents'},
  {name: 'Austin', things: 3660, top: 'Speakers'},
  {name: 'Minneapolis', things: 2730, top: 'E-bikes'},
  {name: 'Salt Lake City', things: 2510, top: 'Snowboards'},
  {name: 'Boston', things: 2380, top: 'Cameras'},
  {name: 'Boise', things: 1940, top: 'Tents'},
  {name: 'Tucson', things: 1620, top: 'Telescopes'},
  {name: 'Madison', things: 1480, top: 'E-bikes'},
  {name: 'Asheville', things: 1210, top: 'Kayaks'},
];

const QUESTIONS: Record<Side, {q: string; a: string}[]> = {
  rent: [
    {q: 'What if I break it?', a: 'Tell us in the app. Normal wear costs you nothing. For real damage you pay the first $40 and the cover fund pays the rest, up to $2,500.'},
    {q: 'Is there a deposit?', a: 'No. We check your ID once, before your first rental, and that is enough for everything on the wall.'},
    {q: 'Can someone bring it to me?', a: 'About a third of owners will, usually for $5 to $10. You see the price before you ask.'},
    {q: 'What if my plans change?', a: 'Cancel up to 24 hours before and you get everything back. After that the owner keeps one day.'},
  ],
  lend: [
    {q: 'What if it comes back broken?', a: 'You send the two photos. We pay for the repair within three days, or buy you the same thing again if it cannot be fixed, up to $2,500.'},
    {q: 'Do I have to say yes to everyone?', a: 'No. You see who is asking and how their last rentals went. Saying no does not hurt your listing.'},
    {q: 'When do I get paid?', a: 'The morning after it comes back, straight to your bank. There is no minimum.'},
    {q: 'Do I owe tax on this?', a: 'Often, yes. Rental income counts as income. We send you one yearly summary with every rental on it.'},
  ],
};

const usd = (value: number) => (Number.isInteger(value) ? \`$\${value.toLocaleString('en-US')}\` : \`$\${value.toFixed(2)}\`);

/** Four days or more costs 20% less. */
const rentCost = (gear: Gear, days: number) => Math.round(gear.price * days * (days >= 4 ? 0.8 : 1) * 100) / 100;

// ============= STYLES =============

const base = {
  '--color-background-body': 'light-dark(#FFFFFF, #101314)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C2123)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C2123)',
  '--color-text-secondary': 'light-dark(#54605F, #A9B4B3)',
  '--kl-shade': 'rgba(0, 0, 0, 0.2)',
};
const THEMES: Record<Side, CSSProperties> = {
  rent: {
    ...base,
    '--color-accent': 'light-dark(#0B5A68, #6FD0DF)',
    '--color-text-accent': 'light-dark(#0B5A68, #7FD8E6)',
    '--color-on-accent': 'light-dark(#FFFFFF, #06262C)',
    '--color-accent-muted': 'light-dark(rgba(11, 90, 104, 0.1), rgba(111, 208, 223, 0.16))',
    '--kl-wall': 'light-dark(#0F6172, #0C3F4B)',
    '--kl-ink': '#FFFFFF',
    '--kl-ink-inverse': 'light-dark(#0B5A68, #0C3F4B)',
    '--kl-hole': 'rgba(0, 0, 0, 0.24)',
  } as CSSProperties,
  lend: {
    ...base,
    '--color-accent': 'light-dark(#8A5000, #F6B73C)',
    '--color-text-accent': 'light-dark(#8A5000, #F8C156)',
    '--color-on-accent': 'light-dark(#FFFFFF, #2B1A00)',
    '--color-accent-muted': 'light-dark(rgba(138, 80, 0, 0.1), rgba(246, 183, 60, 0.16))',
    '--kl-wall': 'light-dark(#F5AE2E, #6B4307)',
    '--kl-ink': 'light-dark(#2B1A00, #FFF3DC)',
    '--kl-ink-inverse': 'light-dark(#F9C25A, #6B4307)',
    '--kl-hole': 'light-dark(rgba(80, 45, 0, 0.26), rgba(0, 0, 0, 0.28))',
  } as CSSProperties,
};

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--kl-wall)', color: 'var(--kl-ink)', transitionProperty: 'background-color', transitionDuration: {default: '260ms', [STILL]: '0ms'}},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, minHeight: 36, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 750, letterSpacing: '-0.04em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2},

  switch: {borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-background-card)'},

  // ---- wall ----
  wall: {
    backgroundColor: 'var(--kl-wall)',
    backgroundImage: 'radial-gradient(circle, var(--kl-hole) 2.6px, transparent 3px)',
    backgroundSize: '26px 26px',
    color: 'var(--kl-ink)',
    paddingBlockStart: {default: 28, [PHONE]: 12},
    paddingBlockEnd: {default: 56, [PHONE]: 40},
    transitionProperty: 'background-color',
    transitionDuration: {default: '260ms', [STILL]: '0ms'},
  },
  hero: {
    display: 'grid',
    gridTemplateColumns: {default: '392px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateAreas: {default: '"say wall" "ticket wall"', [STACK]: '"say" "wall" "ticket"'},
    gridTemplateRows: {default: 'auto 1fr', [STACK]: 'auto'},
    columnGap: 40,
    rowGap: {default: 24, [PHONE]: 20},
  },
  say: {gridArea: 'say', backgroundColor: 'var(--kl-wall)', boxShadow: '0 0 0 12px var(--kl-wall)', transitionProperty: 'background-color, box-shadow', transitionDuration: {default: '260ms', [STILL]: '0ms'}},
  words: {margin: 0, color: 'inherit', display: 'grid', justifyItems: 'start', marginInlineStart: -5, gridAutoFlow: {default: 'row', [STACK]: 'column'}, justifyContent: 'start', columnGap: {default: 0, [STACK]: 32, [PHONE]: 18}},
  word: {
    padding: 0,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 118, [STACK]: 92, [PHONE]: 50},
    lineHeight: {default: '102px', [STACK]: '92px', [PHONE]: '56px'},
    fontWeight: 760,
    letterSpacing: '-0.068em',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    opacity: {default: 0.5, ':hover': 0.72},
    transitionProperty: 'opacity',
    transitionDuration: '160ms',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'currentColor',
  },
  wordOn: {opacity: {default: 1, ':hover': 1}},
  lede: {margin: 0, color: 'inherit', marginBlockStart: {default: 20, [PHONE]: 10}, fontSize: {default: 18, [PHONE]: 17}, lineHeight: '27px', textWrap: 'pretty', maxWidth: 520, minHeight: {default: 81, [STACK]: 0}},

  board: {gridArea: 'wall', display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 32, [PHONE]: 20}, alignContent: 'start', alignSelf: 'start'},
  spot: {
    display: 'grid',
    justifyItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'center',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'var(--kl-ink)',
    outlineOffset: 4,
  },
  spotArt: {position: 'relative', width: '100%', maxWidth: {default: 214, [PHONE]: 150}, aspectRatio: '1'},
  shadow: {position: 'absolute', inset: 0, width: '100%', height: '100%', filter: 'brightness(0)', opacity: 0.2},
  thing: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', filter: 'drop-shadow(0 9px 5px rgba(0, 0, 0, 0.26))', transformOrigin: '50% 4%', transitionProperty: 'transform, opacity', transitionDuration: {default: '240ms', [STILL]: '0ms'}, transform: {default: 'none', ':hover': {default: 'none', '@media (hover: hover) and (prefers-reduced-motion: no-preference)': 'rotate(2.5deg)'}}},
  gone: {opacity: 0, transform: 'translateY(26px) scale(0.92)'},
  tag: {display: 'grid', minWidth: 124, paddingBlock: 8, paddingInline: 12, marginBlockStart: 4, borderRadius: 7, backgroundColor: 'var(--color-background-card)', color: 'var(--color-text-primary)', fontSize: 15, lineHeight: '20px', boxShadow: 'var(--shadow-low)'},
  tagOff: {backgroundColor: 'var(--kl-wall)', color: 'var(--kl-ink)', boxShadow: 'inset 0 0 0 1.5px currentColor'},
  strong: {fontWeight: 680, fontVariantNumeric: 'tabular-nums'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- ticket ----
  ticket: {gridArea: 'ticket', alignSelf: 'start', borderRadius: 14, backgroundColor: 'var(--color-background-card)', color: 'var(--color-text-primary)', boxShadow: 'var(--shadow-med)', overflow: 'hidden'},
  ticketTop: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 12, minHeight: 104, paddingBlock: 12, paddingInline: 20},
  ticketArt: {width: 84, height: 84, display: 'block'},
  ticketName: {fontSize: 20, lineHeight: '26px', fontWeight: 680, letterSpacing: '-0.025em'},
  ticketMid: {paddingInline: 20, paddingBlockEnd: 8},
  dialHead: {display: 'flex', justifyContent: 'space-between', gap: 12},
  ticketEnd: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 84, paddingInline: 20, borderBlockStartWidth: 2, borderBlockStartStyle: 'dashed', borderBlockStartColor: 'var(--color-border)'},
  sum: {fontSize: 38, lineHeight: '42px', fontWeight: 740, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 14, lineHeight: '20px'},
  cta: {height: 44, paddingInline: 20, fontSize: 16, flexShrink: 0},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '40px'}, fontWeight: 730, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 940},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 540, textWrap: 'pretty'},

  // ---- weekend ----
  weekend: {marginBlockStart: {default: 44, [PHONE]: 28}, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 132px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  who: {display: {default: 'block', [PHONE]: 'none'}, paddingBlockEnd: 14, fontSize: 18, fontWeight: 680, letterSpacing: '-0.02em'},
  toEnd: {textAlign: {default: 'end', [PHONE]: 'start'}},
  moment: {paddingBlock: {default: 20, [PHONE]: 4}, fontSize: {default: 20, [PHONE]: 17}, lineHeight: {default: '28px', [PHONE]: '25px'}, letterSpacing: '-0.012em', color: 'var(--color-text-secondary)', textWrap: 'pretty', transitionProperty: 'color', transitionDuration: '200ms'},
  momentOn: {color: 'var(--color-text-primary)', fontWeight: 560},
  rule: {borderBlockStartWidth: {default: 1, [PHONE]: 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  time: {textAlign: {default: 'center', [PHONE]: 'start'}, fontSize: 14, lineHeight: {default: '28px', [PHONE]: '20px'}, fontWeight: 620, fontVariantNumeric: 'tabular-nums', paddingBlock: {default: 20, [PHONE]: 0}, paddingBlockStart: {default: 20, [PHONE]: 16}, color: 'var(--color-text-accent)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', marginBlockStart: {default: 0, [PHONE]: 12}, order: {default: 0, [PHONE]: 0}},
  phoneFirst: {order: 0},
  whoInline: {display: {default: 'none', [PHONE]: 'inline'}, fontWeight: 680},

  // ---- split ----
  split: {display: 'flex', gap: 4, height: {default: 132, [PHONE]: 96}, marginBlockStart: 36},
  slice: {display: 'flex', alignItems: 'flex-end', minWidth: 0, padding: {default: 16, [PHONE]: 8}, borderRadius: 8, fontSize: {default: 32, [PHONE]: 17}, lineHeight: 1, fontWeight: 720, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  sliceOwner: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  sliceRest: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)', fontSize: {default: 19, [PHONE]: 14}, paddingInline: {default: 12, [PHONE]: 5}, letterSpacing: '-0.03em'},
  splitKey: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 18, marginBlockStart: 22},

  // ---- cities ----
  cityHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20},
  search: {width: {default: 300, [PHONE]: '100%'}},
  cities: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, marginBlockStart: 32, minHeight: {default: 300, [PHONE]: 0}, alignContent: 'start'},
  city: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingBlock: {default: 18, [PHONE]: 12}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  cityName: {fontSize: {default: 25, [PHONE]: 20}, lineHeight: '32px', fontWeight: 650, letterSpacing: '-0.03em'},
  noCity: {gridColumn: '1 / -1', display: 'grid', justifyItems: 'start', gap: 12, paddingBlockStart: 8},

  // ---- questions ----
  ask: {display: 'grid', gridTemplateColumns: {default: '392px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 28},
  question: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', paddingBlock: 12},
  q: {fontSize: 20, lineHeight: '32px', fontWeight: 620, letterSpacing: '-0.02em', textAlign: 'start'},
  a: {margin: 0, paddingBlockStart: 4, paddingBlockEnd: 12, maxWidth: 640, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- footer ----
  foot: {marginBlockStart: {default: 120, [PHONE]: 76}, paddingBlock: {default: 56, [PHONE]: 40}},
  footArt: {display: 'flex', justifyContent: 'space-between', gap: 12, overflow: 'hidden', marginBlockEnd: {default: 44, [PHONE]: 28}},
  footThing: {width: 'min(120px, 21vw)', height: 'min(120px, 21vw)', flexShrink: 0, filter: 'brightness(0)', opacity: 0.2},
  footLate: {display: {default: 'block', [PHONE]: 'none'}},
  footIn: {backgroundColor: 'var(--kl-wall)', boxShadow: '0 0 0 12px var(--kl-wall)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 28},
  footLead: {margin: 0, marginBlockEnd: 20, color: 'inherit', fontSize: {default: 46, [PHONE]: 34}, lineHeight: 1.02, fontWeight: 740, letterSpacing: '-0.052em', maxWidth: 520, textWrap: 'balance'},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', paddingBlock: 6, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= THE GEAR =============

const PEG = <path d="M80 2v10" stroke="#D9DEDF" strokeWidth="5" strokeLinecap="round" />;

const ART: Record<GearId, ReactNode> = {
  tent: (
    <>
      <path d="M80 12 V44" stroke="#E9EEF0" strokeWidth="3" />
      <path d="M52 50 L122 40 L158 122 L104 144 Z" fill="#C8421F" />
      <path d="M96 44 L131 133" stroke="#A63214" strokeWidth="3" />
      <path d="M52 50 L2 134 L104 144 Z" fill="#F0603A" />
      <path d="M52 62 L30 137 L78 141.5 Z" fill="#4A1C10" />
      <path d="M52 62 L30 137 L14 135 Z" fill="#FFD9A8" />
      <path d="M52 62 L78 141.5 L92 143 Z" fill="#FFD9A8" />
      <path d="M52 50 L50 40 M122 40 L121 30" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  camera: (
    <>
      <path d="M22 66 C18 30 50 12 80 12 C110 12 142 30 138 66" fill="none" stroke="#6B3F22" strokeWidth="6" />
      <rect x="54" y="50" width="52" height="24" rx="5" fill="#C6CCCD" />
      <rect x="112" y="55" width="16" height="10" rx="3" fill="#E9EDED" />
      <rect x="12" y="62" width="136" height="80" rx="11" fill="#E4E8E8" />
      <rect x="12" y="78" width="136" height="46" fill="#26292B" />
      <circle cx="80" cy="102" r="34" fill="#C6CCCD" />
      <circle cx="80" cy="102" r="28" fill="#17191A" />
      <circle cx="80" cy="102" r="17" fill="#31566B" />
      <circle cx="73" cy="95" r="6" fill="#BFE3F2" />
      <circle cx="134" cy="71" r="4" fill="#E5442C" />
    </>
  ),
  bike: (
    <>
      <circle cx="34" cy="106" r="29" fill="none" stroke="#1C2022" strokeWidth="6" />
      <circle cx="126" cy="106" r="29" fill="none" stroke="#1C2022" strokeWidth="6" />
      <g stroke="#C9D0D1" strokeWidth="1.6">
        <path d="M34 80v52M8 106h52M16 88l36 36M52 88l-36 36M126 80v52M100 106h52M108 88l36 36M144 88l-36 36" />
      </g>
      <path d="M34 106 L58 60 H108 L78 106 Z M58 60 L78 106 M34 106 H78" fill="none" stroke="#F4D03B" strokeWidth="8" strokeLinejoin="round" />
      <path d="M126 106 L104 42" stroke="#F4D03B" strokeWidth="8" strokeLinecap="round" />
      <path d="M66 70 L96 70" stroke="#1C2022" strokeWidth="13" strokeLinecap="round" />
      <path d="M104 42 L122 34" stroke="#1C2022" strokeWidth="7" strokeLinecap="round" />
      <path d="M58 60 L53 44 M40 43 H66" stroke="#1C2022" strokeWidth="8" strokeLinecap="round" />
      <circle cx="78" cy="106" r="9" fill="#C9D0D1" />
      <path d="M80 12 V58" stroke="#E9EEF0" strokeWidth="3" />
    </>
  ),
  drill: (
    <>
      <path d="M80 12 V40" stroke="#E9EEF0" strokeWidth="3" />
      <path d="M2 60 H30" stroke="#C6CCCD" strokeWidth="6" strokeLinecap="round" />
      <path d="M28 46 H50 V74 H28 L22 66 V54 Z" fill="#3A3F42" />
      <path d="M50 36 H132 C146 36 152 46 152 58 C152 74 144 82 130 82 H50 Z" fill="#1D8C7C" />
      <path d="M50 66 H151 C148 77 141 82 130 82 H50 Z" fill="#136759" />
      <path d="M92 82 H128 L138 128 H104 Z" fill="#1D8C7C" />
      <path d="M84 82 H100 L96 98 C88 98 84 92 84 82 Z" fill="#F0603A" />
      <rect x="86" y="126" width="64" height="24" rx="6" fill="#26292B" />
      <path d="M66 48 H112" stroke="#BDEDE4" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  kayak: (
    <>
      <path d="M36 64 L80 12 L124 64" fill="none" stroke="#E9EEF0" strokeWidth="3" strokeLinejoin="round" />
      <path d="M0 78 C30 50 130 50 160 78 C130 112 30 112 0 78 Z" fill="#D9342B" />
      <path d="M0 78 C30 90 130 90 160 78 C130 112 30 112 0 78 Z" fill="#A31F19" />
      <ellipse cx="78" cy="74" rx="25" ry="10" fill="#26120F" />
      <path d="M56 76 C64 66 92 66 100 76" fill="none" stroke="#FFD0C2" strokeWidth="3.5" />
      <path d="M20 128 H140" stroke="#F3E3C4" strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="18" cy="128" rx="17" ry="9" fill="#F4D03B" />
      <ellipse cx="142" cy="128" rx="17" ry="9" fill="#F4D03B" />
    </>
  ),
  telescope: (
    <>
      <path d="M80 12 V56" stroke="#E9EEF0" strokeWidth="3" />
      <path d="M80 82 L44 154 M80 82 L116 154 M80 82 V150" stroke="#8A5A32" strokeWidth="8" strokeLinecap="round" />
      <g transform="rotate(-24 80 70)">
        <rect x="8" y="52" width="104" height="34" rx="4" fill="#F3F5F5" />
        <rect x="8" y="70" width="104" height="16" rx="4" fill="#CBD3D5" />
        <rect x="112" y="46" width="40" height="46" rx="5" fill="#4C3AA8" />
        <rect x="112" y="70" width="40" height="22" rx="5" fill="#382A80" />
        <rect x="-8" y="60" width="18" height="18" rx="3" fill="#26292B" />
        <rect x="30" y="38" width="42" height="9" rx="4" fill="#26292B" />
        <path d="M44 46v8M60 46v8" stroke="#26292B" strokeWidth="4" />
      </g>
      <circle cx="80" cy="82" r="9" fill="#26292B" />
    </>
  ),
  speaker: (
    <>
      <path d="M52 32 C52 10 108 10 108 32" fill="none" stroke="#26292B" strokeWidth="8" />
      <rect x="32" y="30" width="96" height="124" rx="13" fill="#7A3FC4" />
      <path d="M112 30 H115 C122 30 128 36 128 43 V141 C128 148 122 154 115 154 H112 Z" fill="#592A96" />
      <circle cx="78" cy="60" r="17" fill="#1E1428" />
      <circle cx="78" cy="60" r="7" fill="#F3BEE8" />
      <circle cx="78" cy="112" r="32" fill="#1E1428" />
      <circle cx="78" cy="112" r="24" fill="#3A2650" />
      <circle cx="78" cy="112" r="11" fill="#F3BEE8" />
    </>
  ),
  snowboard: (
    <g transform="rotate(9 80 12) translate(-1 0)">
      <path d="M81 12 V30" stroke="#E9EEF0" strokeWidth="3" />
      <rect x="58" y="22" width="46" height="134" rx="23" fill="#F7F3E8" />
      <path d="M58 100 L104 70 V133 C104 146 94 156 81 156 C68 156 58 146 58 133 Z" fill="#2B62D9" />
      <path d="M58 84 L104 54 V70 L58 100 Z" fill="#F4D03B" />
      <g fill="#1C2022">
        <rect x="52" y="42" width="58" height="13" rx="6" />
        <rect x="52" y="106" width="58" height="13" rx="6" />
        <rect x="66" y="34" width="30" height="28" rx="7" />
        <rect x="66" y="98" width="30" height="28" rx="7" />
      </g>
    </g>
  ),
};

function KitloopMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
      <path d="M15 3 V9" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="15" cy="18" r="9" fill="none" stroke="currentColor" strokeWidth="4.4" />
      <circle cx="15" cy="3.4" r="2.6" fill="currentColor" />
    </svg>
  );
}

// ============= PIECES =============

function Wall({side, taken, hung, onPick}: {side: Side; taken: GearId; hung: GearId[]; onPick: (id: GearId) => void}) {
  return (
    <div role="group" aria-label={side === 'rent' ? 'Things to rent near you' : 'Things you could lend'} {...stylex.props(s.board)}>
      {GEAR.map(gear => {
        const isPicked = side === 'rent' ? gear.id === taken : hung.includes(gear.id);
        const isOnWall = side === 'rent' ? !isPicked : isPicked;
        const label = side === 'rent' ? \`\${gear.name}, \${usd(gear.price)} a day\` : \`\${gear.name}, \${usd(gear.price)} a day, \${isPicked ? 'on your wall' : 'not on your wall'}\`;
        return (
          <button key={gear.id} type="button" aria-pressed={isPicked} aria-label={label} onClick={() => onPick(gear.id)} {...stylex.props(s.spot)}>
            <span {...stylex.props(s.spotArt)}>
              <svg viewBox="0 0 160 160" aria-hidden {...stylex.props(s.shadow)}>
                {ART[gear.id]}
              </svg>
              <svg viewBox="0 0 160 160" aria-hidden {...stylex.props(s.thing, !isOnWall && s.gone)}>
                {ART[gear.id]}
                {PEG}
              </svg>
            </span>
            <span {...stylex.props(s.tag, !isOnWall && s.tagOff)}>
              <span {...stylex.props(s.strong)}>{gear.name}</span>
              <span {...stylex.props(s.num)}>{side === 'rent' && isPicked ? 'With you' : side === 'lend' && !isPicked ? 'Got one?' : \`\${usd(gear.price)} a day\`}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function RentTicket({gear}: {gear: Gear}) {
  const [days, setDays] = useState(3);
  const [booked, setBooked] = useState<GearId | null>(null);
  const cost = rentCost(gear, days);
  const isBooked = booked === gear.id;
  return (
    <div {...stylex.props(s.ticket)}>
      <div {...stylex.props(s.ticketTop)}>
        <div>
          <div {...stylex.props(s.ticketName)}>{gear.name}</div>
          <div {...stylex.props(s.quiet)}>
            {gear.owner}, {gear.away} away
          </div>
        </div>
        <svg key={gear.id} viewBox="0 0 160 160" aria-hidden {...stylex.props(s.ticketArt)}>
          {ART[gear.id]}
        </svg>
      </div>
      <div {...stylex.props(s.ticketMid)}>
        <div {...stylex.props(s.dialHead)}>
          <span>Keep it for</span>
          <span {...stylex.props(s.strong)}>{days === 1 ? '1 day' : \`\${days} days\`}</span>
        </div>
        <Slider label="Days" isLabelHidden valueDisplay="none" min={1} max={10} value={days} isDisabled={isBooked} onChange={setDays} formatValue={value => \`\${value} days\`} />
        <div {...stylex.props(s.quiet, s.small)}>{days >= 4 ? 'Four days or more, so 20% off' : 'Take four days or more for 20% off'}</div>
      </div>
      <div {...stylex.props(s.ticketEnd)}>
        <div role="status">
          <div {...stylex.props(s.sum)}>{usd(cost)}</div>
          {isBooked && <div {...stylex.props(s.small, s.quiet)}>{gear.owner} has your dates</div>}
        </div>
        {isBooked ? <Button variant="secondary" label="Undo" onClick={() => setBooked(null)} xstyle={s.cta} /> : <Button variant="primary" label={\`Ask \${gear.owner}\`} onClick={() => setBooked(gear.id)} xstyle={s.cta} />}
      </div>
    </div>
  );
}

function LendTicket({hung}: {hung: GearId[]}) {
  const [pace, setPace] = useState(100);
  const [isListed, setIsListed] = useState(false);
  const things = hung.map(gearOf);
  const outDays = things.reduce((sum, gear) => sum + Math.round((gear.usual * pace) / 100), 0);
  const month = Math.round(things.reduce((sum, gear) => sum + gear.price * Math.round((gear.usual * pace) / 100) * 0.85, 0));
  const count = things.length === 1 ? '1 thing' : \`\${things.length} things\`;
  const word = pace < 80 ? 'A slow month' : pace > 120 ? 'A busy month' : 'A usual month';
  return (
    <div {...stylex.props(s.ticket)}>
      <div {...stylex.props(s.ticketTop)}>
        <div>
          <div {...stylex.props(s.ticketName)}>{things.length ? \`\${count} on your wall\` : 'Your wall is empty'}</div>
          <div {...stylex.props(s.quiet)}>{things.length ? \`Out for \${outDays} days between them\` : 'Press an outline to hang something'}</div>
        </div>
      </div>
      <div {...stylex.props(s.ticketMid)}>
        <div {...stylex.props(s.dialHead)}>
          <span>{word}</span>
        </div>
        <Slider label="How busy" isLabelHidden valueDisplay="none" min={40} max={160} step={10} value={pace} onChange={setPace} formatValue={value => \`\${value}% of usual\`} />
        <div {...stylex.props(s.quiet, s.small)}>What neighbors earned last year, after our share</div>
      </div>
      <div {...stylex.props(s.ticketEnd)}>
        <div role="status">
          <div {...stylex.props(s.sum)}>{usd(month)}</div>
          <div {...stylex.props(s.small, s.quiet)}>{isListed && things.length ? 'Listed. We texted you a link.' : 'a month'}</div>
        </div>
        <Button variant={isListed ? 'secondary' : 'primary'} label={isListed ? 'Take down' : 'List them'} isDisabled={!things.length} onClick={() => setIsListed(!isListed)} xstyle={s.cta} />
      </div>
    </div>
  );
}

function Weekend({side}: {side: Side}) {
  const isRent = side === 'rent';
  return (
    <div {...stylex.props(s.weekend)}>
      <div {...stylex.props(s.who, s.toEnd)}>Maya rents</div>
      <div {...stylex.props(s.who)} />
      <div {...stylex.props(s.who)}>Theo lends</div>
      {WEEKEND.map(moment => (
        <WeekendRow key={moment.time} moment={moment} isRent={isRent} />
      ))}
    </div>
  );
}

function WeekendRow({moment, isRent}: {moment: (typeof WEEKEND)[number]; isRent: boolean}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const time = <div {...stylex.props(s.time)}>{moment.time}</div>;
  const rent = (
    <div {...stylex.props(s.moment, s.rule, s.toEnd, isRent && s.momentOn)}>
      <span {...stylex.props(s.whoInline)}>Maya. </span>
      {moment.rent}
    </div>
  );
  const lend = (
    <div {...stylex.props(s.moment, s.rule, !isRent && s.momentOn)}>
      <span {...stylex.props(s.whoInline)}>Theo. </span>
      {moment.lend}
    </div>
  );
  return isPhone ? (
    <>
      {time}
      {rent}
      {lend}
    </>
  ) : (
    <>
      {rent}
      {time}
      {lend}
    </>
  );
}

function Split({gear}: {gear: Gear}) {
  const total = gear.price * 3;
  return (
    <div>
      <div role="img" aria-label={SPLIT.map(part => \`\${part.label} \${part.share}%\`).join(', ')} {...stylex.props(s.split)}>
        {SPLIT.map(part => {
          const isOwner = part.id === 'owner';
          // The two small shares need room for their numbers on a phone.
          return (
            <span key={part.id} style={{flex: \`\${isOwner ? part.share : part.share + 5} 1 0\`}} {...stylex.props(s.slice, isOwner ? s.sliceOwner : s.sliceRest)}>
              \${((total * part.share) / 100).toFixed(2)}
            </span>
          );
        })}
      </div>
      <div {...stylex.props(s.splitKey)}>
        {SPLIT.map(part => (
          <div key={part.id}>
            <div {...stylex.props(s.strong)}>
              {part.label}, {part.share}%
            </div>
            <div {...stylex.props(s.quiet)}>{part.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Cities() {
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState<string[]>([]);
  const wanted = query.trim();
  const found = CITIES.filter(city => city.name.toLowerCase().includes(wanted.toLowerCase()));
  const hasAsked = asked.includes(wanted.toLowerCase());
  return (
    <div>
      <div {...stylex.props(s.cityHead)}>
        <h2 {...stylex.props(s.h2)}>Twelve cities so far</h2>
        <div {...stylex.props(s.search)}>
          <TextInput label="Find your city" isLabelHidden placeholder="Find your city" startIcon={SearchIcon} size="lg" value={query} onChange={setQuery} hasClear width="100%" />
        </div>
      </div>
      <div {...stylex.props(s.cities)}>
        {found.map(city => (
          <div key={city.name} {...stylex.props(s.city)}>
            <div>
              <div {...stylex.props(s.cityName)}>{city.name}</div>
              <div {...stylex.props(s.quiet)}>Mostly {city.top.toLowerCase()}</div>
            </div>
            <span {...stylex.props(s.num)}>{city.things.toLocaleString('en-US')} things</span>
          </div>
        ))}
        {!found.length && (
          <div role="status" {...stylex.props(s.noCity)}>
            <div {...stylex.props(s.cityName)}>{hasAsked ? \`Noted. \${wanted} is on the list.\` : \`Nothing in \${wanted} yet\`}</div>
            <div {...stylex.props(s.quiet)}>We open a city once 300 people there ask for it.</div>
            {!hasAsked && <Button variant="primary" label={\`Ask for \${wanted}\`} onClick={() => setAsked([...asked, wanted.toLowerCase()])} xstyle={s.cta} />}
          </div>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function MarketplaceDuoLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [side, setSide] = useState<Side>('rent');
  const [taken, setTaken] = useState<GearId>('tent');
  const [hung, setHung] = useState<GearId[]>(['drill', 'bike', 'speaker']);
  const [isPastWall, setIsPastWall] = useState(false);
  const wallRef = useRef<HTMLElement>(null);
  const weekendRef = useRef<HTMLElement>(null);
  const cityRef = useRef<HTMLElement>(null);
  const askRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!wallRef.current) return;
    const watch = new IntersectionObserver(([entry]) => setIsPastWall(!entry.isIntersecting));
    watch.observe(wallRef.current);
    return () => watch.disconnect();
  }, []);

  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'How it goes', onClick: () => go(weekendRef)},
    {label: 'Cities', onClick: () => go(cityRef)},
    {label: 'Questions', onClick: () => go(askRef)},
  ];
  const isRent = side === 'rent';
  const pick = (id: GearId) => {
    if (isRent) setTaken(id);
    else setHung(now => (now.includes(id) ? now.filter(item => item !== id) : [...now, id]));
  };
  const onWall = {'--color-text-primary': 'var(--kl-ink)', '--color-accent': 'var(--kl-ink)', '--color-on-accent': 'var(--kl-ink-inverse)'} as CSSProperties;

  return (
    <div style={THEMES[side]} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <KitloopMark />
                Kitloop
              </div>
              <nav aria-label="Main" style={onWall} {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              {isPastWall && (
                <div {...stylex.props(s.switch)}>
                  <SegmentedControl label="Which side are you on" value={side} onChange={value => setSide(value as Side)}>
                    <SegmentedControlItem value="rent" label="Rent" />
                    <SegmentedControlItem value="lend" label="Lend" />
                  </SegmentedControl>
                </div>
              )}
              {isPhone && (
                <div style={onWall}>
                  <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />
                </div>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={wallRef} {...stylex.props(s.wall)}>
                <div {...stylex.props(s.wrap, s.hero)}>
                  <div {...stylex.props(s.say)}>
                    <h1 {...stylex.props(s.words)}>
                      <button type="button" aria-pressed={isRent} onClick={() => setSide('rent')} {...stylex.props(s.word, isRent && s.wordOn)}>
                        Rent it
                      </button>
                      <button type="button" aria-pressed={!isRent} onClick={() => setSide('lend')} {...stylex.props(s.word, !isRent && s.wordOn)}>
                        Lend it
                      </button>
                    </h1>
                    <p {...stylex.props(s.lede)}>{isRent ? 'Your neighbors own a tent, a kayak, and a very good drill. Take one off the wall and bring it back on Sunday.' : 'Your drill spends most of its life in a drawer. Hang up what you own and let it earn between jobs.'}</p>
                  </div>
                  <Wall side={side} taken={taken} hung={hung} onPick={pick} />
                  {isRent ? <RentTicket gear={gearOf(taken)} /> : <LendTicket hung={hung} />}
                </div>
              </section>

              <section ref={weekendRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>One tent, one weekend, both sides</h2>
                <Weekend side={side} />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Where {usd(gearOf(taken).price * 3)} goes</h2>
                <p {...stylex.props(s.sub)}>Three days with the {gearOf(taken).name.toLowerCase()}. The price on the tag is the whole price. Nothing is added at the end.</p>
                <Split gear={gearOf(taken)} />
              </section>

              <section ref={cityRef} {...stylex.props(s.wrap, s.section)}>
                <Cities />
              </section>

              <section ref={askRef} {...stylex.props(s.wrap, s.section, s.ask)}>
                <h2 {...stylex.props(s.h2)}>{isRent ? 'Before you rent' : 'Before you lend'}</h2>
                <div key={side}>
                  {QUESTIONS[side].map((item, i) => (
                    <div key={item.q} {...stylex.props(s.question)}>
                      <Collapsible defaultIsOpen={i === 0} trigger={<span {...stylex.props(s.q)}>{item.q}</span>}>
                        <p {...stylex.props(s.a)}>{item.a}</p>
                      </Collapsible>
                    </div>
                  ))}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.wall, s.foot)}>
              <div {...stylex.props(s.wrap)}>
                <div aria-hidden {...stylex.props(s.footArt)}>
                  {GEAR.map((gear, i) => (
                    <svg key={gear.id} viewBox="0 0 160 160" {...stylex.props(s.footThing, i > 3 && s.footLate)}>
                      {ART[gear.id]}
                    </svg>
                  ))}
                </div>
                <div {...stylex.props(s.footIn)}>
                  <div style={onWall}>
                    <p {...stylex.props(s.footLead)}>{isRent ? 'What is hanging in your garage?' : 'Need something you will use once?'}</p>
                    <Button
                      variant="primary"
                      label={isRent ? 'See what it could earn' : 'See what is nearby'}
                      onClick={() => {
                        setSide(isRent ? 'lend' : 'rent');
                        go(wallRef);
                      }}
                      xstyle={s.cta}
                    />
                  </div>
                  <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                    {['Help', 'Cover', 'Safety', 'Jobs', 'Terms'].map(link => (
                      <a key={link} href="#marketplace-duo-landing" {...stylex.props(s.footLink)}>
                        {link}
                      </a>
                    ))}
                  </nav>
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};