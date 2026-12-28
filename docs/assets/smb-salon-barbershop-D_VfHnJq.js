var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hair Salon & Barbershop — the site for Third Chair, five people with five
 * chairs on West Cary Street.
 *
 * Frame: LayoutHeader (mark, links, book) | LayoutContent, one scrolling page:
 * the shop floor, the person you picked, the price list, the chair board,
 * find us.
 *
 * The shop floor is the staff directory. Each chair is a button. Its lamp comes
 * on, the price list moves to that person's prices, and the chair board
 * marks their row. The client in each chair wears what that stylist does best.
 *
 * Responsive contract:
 * - >=1000px: five chairs across, prices in three columns, board as a grid.
 * - 641-999px: the shop floor scrolls sideways, the board keeps its grid.
 * - <=640px: the price list shows one person's prices, the board becomes one
 *   person's times as big buttons.
 *
 * Container policy: no cards. The shop floor, a ruled price list and the board
 * carry the page.
 *
 * Fixture policy: five fixed days in January, bookings from fixed lists. No clocks,
 * randomness, or photos.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'cuts' | 'barber' | 'color';
interface Stylist {
  id: string;
  name: string;
  job: string;
  /** Which price column they charge: 0 junior, 1 senior, 2 owner. */
  tier: 0 | 1 | 2;
  does: Kind[];
  best: string;
  bio: string;
  good: string[];
  off: string;
  skin: string;
  hair: string;
  shirt: string;
  cape: string;
}
const STYLISTS: Stylist[] = [
  {id: 'odile', name: 'Odile Baptiste', job: 'Owner, first chair', tier: 2, does: ['cuts', 'color'], best: 'Curls, cut dry', bio: 'Odile cuts curls dry, one at a time, so what you see in the mirror is what you wake up with. She opened the shop in 2014 with a loan from her aunt.', good: ['Curls and coils', 'Big chops', 'Wedding hair'], off: 'tue', skin: '#7B4A30', hair: '#1D1413', shirt: '#F3E9DA', cape: '#2F4A45'},
  {id: 'dez', name: 'Dez Moreau', job: 'Senior barber', tier: 1, does: ['barber', 'cuts'], best: 'Fades and hot shaves', bio: 'Dez learned on his brothers, then on half the football team at Thomas Jefferson. He does a skin fade in 40 minutes and does not rush the towel.', good: ['Skin fades', 'Beards', 'Hot towel shaves'], off: 'thu', skin: '#5A3725', hair: '#16100F', shirt: '#33475B', cape: '#F0E4D2'},
  {id: 'wren', name: 'Wren Kowalski', job: 'Senior colorist', tier: 1, does: ['color', 'cuts'], best: 'Copper, and getting out of box dye', bio: 'Wren will ask what you put on it and will not be cross. Most color corrections take two visits, and she tells you that at the start.', good: ['Copper and red', 'Color correction', 'Soft balayage'], off: 'fri', skin: '#F2CBB0', hair: '#C2542B', shirt: '#1F1A1D', cape: '#C9A24A'},
  {id: 'teo', name: 'Teo Alvarado', job: 'Junior stylist', tier: 0, does: ['cuts', 'barber'], best: 'Long layers and first haircuts', bio: 'Teo finished with us in May and still books extra time so nobody feels hurried. Ask him about kids, he has the good stickers.', good: ['Long layers', 'Kids', 'Fringe trims'], off: 'wed', skin: '#CF9468', hair: '#2C1C17', shirt: '#B9C7A2', cape: '#7C8FA6'},
  {id: 'june', name: 'June Nakahara', job: 'Senior stylist', tier: 1, does: ['cuts', 'color'], best: 'Short hair, gray hair', bio: 'June cuts the sharpest bob in Richmond and has talked forty people through growing out their gray. Bring a photo, or do not.', good: ['Bobs and pixies', 'Growing out gray', 'Glosses'], off: 'sat', skin: '#EFC7A3', hair: '#17141A', shirt: '#D8B4A6', cape: '#5C2A3A'},
];
const TIERS = ['Junior', 'Senior', 'Owner'];

interface Service {
  id: string;
  kind: Kind;
  name: string;
  text: string;
  mins: number;
  /** Junior, senior, owner. Zero when that level does not offer it. */
  price: [number, number, number];
}
const SERVICES: Service[] = [
  {id: 'cut', kind: 'cuts', name: 'Cut and finish', text: 'Wash, cut, and dried the way you wear it.', mins: 45, price: [48, 68, 92]},
  {id: 'long', kind: 'cuts', name: 'Long or thick hair', text: 'The same cut with the time it needs.', mins: 75, price: [62, 86, 118]},
  {id: 'curl', kind: 'cuts', name: 'Curl cut', text: 'Cut dry, washed, then shaped with your own products.', mins: 90, price: [70, 98, 135]},
  {id: 'kids', kind: 'cuts', name: 'Kids under ten', text: 'Stickers included. Tears are fine.', mins: 30, price: [26, 34, 44]},
  {id: 'barber', kind: 'barber', name: 'Barber cut', text: 'Clippers and shears, neck cleaned up with a razor.', mins: 30, price: [32, 42, 0]},
  {id: 'fade', kind: 'barber', name: 'Skin fade', text: 'Down to nothing and blended back up.', mins: 45, price: [38, 50, 0]},
  {id: 'beard', kind: 'barber', name: 'Cut and beard', text: 'Both, with a hot towel in between.', mins: 60, price: [48, 64, 0]},
  {id: 'shave', kind: 'barber', name: 'Hot towel shave', text: 'Three towels, straight razor, no phone calls.', mins: 45, price: [0, 48, 0]},
  {id: 'root', kind: 'color', name: 'Root color', text: 'Up to six weeks of growth, one shade.', mins: 90, price: [0, 88, 112]},
  {id: 'bal', kind: 'color', name: 'Balayage', text: 'Painted by hand, toned, and blown out.', mins: 180, price: [0, 210, 265]},
  {id: 'fix', kind: 'color', name: 'Color correction', text: 'First visit. We talk before we touch it.', mins: 225, price: [0, 280, 340]},
  {id: 'gloss', kind: 'color', name: 'Gloss', text: 'Shine and a small push in tone. Lasts five weeks.', mins: 45, price: [0, 54, 72]},
];
const KINDS: {id: Kind; label: string}[] = [
  {id: 'cuts', label: 'Cuts'},
  {id: 'barber', label: 'Barber'},
  {id: 'color', label: 'Color'},
];

const DAYS = [
  {id: 'tue', label: 'Tue 5', full: 'Tuesday, January 5'},
  {id: 'wed', label: 'Wed 6', full: 'Wednesday, January 6'},
  {id: 'thu', label: 'Thu 7', full: 'Thursday, January 7'},
  {id: 'fri', label: 'Fri 8', full: 'Friday, January 8'},
  {id: 'sat', label: 'Sat 9', full: 'Saturday, January 9'},
];
const TIMES = ['9:00', '9:45', '10:30', '11:15', '12:00', '12:45', '1:30', '2:15', '3:00', '3:45', '4:30', '5:15'];
const STEP = 45;
/** Slots already booked. One string per day, one character per slot. */
const BOOKED: Record<string, string[]> = {
  odile: ['xxxxxxxxxxxx', '.xx...xx....', 'xx....xxx...', '...xx....xx.', 'xxx..xxxx..x'],
  dez: ['x.x...xx.x..', '..xx.x...xxx', 'xxxxxxxxxxxx', 'xx.xx...x.xx', 'xxxx.xxx.x.x'],
  wren: ['xxxx....x...', '....xxxx....', 'xx......xxxx', 'xxxxxxxxxxxx', '..xxxx...xx.'],
  teo: ['...x....xx..', 'xxxxxxxxxxxx', '.x...x......', 'x....xx...x.', '.xx.x..xx...'],
  june: ['xx...xx...x.', 'x...xx....x.', '...xx...xx..', '.xx....xx..x', 'xxxxxxxxxxxx'],
};

const stylistOf = (id: string) => STYLISTS.find(item => item.id === id) ?? STYLISTS[0];
const serviceOf = (id: string) => SERVICES.find(item => item.id === id) ?? SERVICES[0];
const slotsFor = (mins: number) => Math.ceil(mins / STEP);
const canDo = (who: Stylist, service: Service) => who.does.includes(service.kind) && service.price[who.tier] > 0;
const isFree = (whoId: string, day: number, slot: number) => BOOKED[whoId][day][slot] === '.';
function canStart(whoId: string, day: number, slot: number, need: number) {
  if (slot + need > TIMES.length) return false;
  for (let i = 0; i < need; i += 1) if (!isFree(whoId, day, slot + i)) return false;
  return true;
}
function firstOpening(who: Stylist, need: number) {
  for (let day = 0; day < DAYS.length; day += 1)
    for (let slot = 0; slot < TIMES.length; slot += 1) if (canStart(who.id, day, slot, need)) return {day, slot};
  return {day: 0, slot: 0};
}
function length(mins: number) {
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} hr\` : \`\${hours} hr \${rest} min\`;
}
const ampm = (time: string) => \`\${time} \${Number(time.split(':')[0]) >= 9 && Number(time.split(':')[0]) < 12 ? 'am' : 'pm'}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#7A1C2C, #F0A3A0)',
  '--color-text-accent': 'light-dark(#7A1C2C, #F4B0AC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2E060E)',
  '--color-accent-muted': 'light-dark(rgba(122, 28, 44, 0.09), rgba(240, 163, 160, 0.16))',
  '--color-neutral': 'light-dark(rgba(28, 33, 27, 0.07), rgba(236, 240, 228, 0.12))',
  '--color-background-body': 'light-dark(#FBFBF8, #131613)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D211D)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D211D)',
  '--color-text-primary': 'light-dark(#1C211B, #EEF1E8)',
  '--color-text-secondary': 'light-dark(#59614F, #A9B2A0)',
  '--color-border': 'light-dark(rgba(28, 33, 27, 0.17), rgba(236, 240, 228, 0.18))',
  '--size-element-md': '40px',
  '--size-element-lg': '48px',
  '--text-label-size': '16px',
  '--text-body-size': '16px',
  '--tc-wall': 'light-dark(#D6DDBF, #27332B)',
  '--tc-grout': 'light-dark(#C5CEAB, #1F2A23)',
  '--tc-wain': 'light-dark(#7E9474, #1B2720)',
  '--tc-wain-line': 'light-dark(#6D8464, #15201A)',
  '--tc-floor': 'light-dark(#F4F1E6, #3A3F38)',
  '--tc-check': 'light-dark(#2A2E29, #151815)',
  '--tc-brass': 'light-dark(#C39A45, #B98F3C)',
  '--tc-glass': 'light-dark(#F1F6EC, #46564B)',
  '--tc-sheen': 'light-dark(#FFFFFF, #5B6D60)',
  '--tc-chair': 'light-dark(#7A1C2C, #8C2436)',
  '--tc-chair-dark': 'light-dark(#5C1220, #64172A)',
  '--tc-steel': 'light-dark(#B9BFBC, #8B938F)',
  '--tc-open': 'light-dark(#FFFFFF, #55695A)',
  '--tc-glow': 'light-dark(rgba(255, 244, 196, 0.72), rgba(255, 217, 130, 0.26))',
} as CSSProperties;

const DISPLAY = 'Didot, "Bodoni 72", "Playfair Display", "Hoefler Text", Georgia, serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--color-background-body)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 48, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 25, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- the shop floor ----
  intro: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, alignItems: 'end', columnGap: 56, rowGap: 14, paddingBlockStart: {default: 34, [PHONE]: 14}, paddingBlockEnd: {default: 34, [PHONE]: 22}},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 'clamp(64px, 7.4vw, 108px)', [PHONE]: 56}, lineHeight: 0.98, letterSpacing: '-0.035em'},
  lede: {margin: 0, fontSize: {default: 19, [PHONE]: 17}, lineHeight: 1.5, maxWidth: 460, paddingBlockEnd: {default: 10, [STACK]: 0}, textWrap: 'pretty'},
  floor: {position: 'relative', overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'none', backgroundColor: 'var(--tc-wall)', scrollSnapType: {default: 'none', [STACK]: 'x proximity'}},
  chairs: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(5, 252px)', [PHONE]: 'repeat(5, 236px)'}, minWidth: 'min-content', maxWidth: {default: 1680, [STACK]: 'none'}, marginInline: 'auto'},
  station: {position: 'relative', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'center', cursor: 'pointer', scrollSnapAlign: 'center', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: -5},
  stationArt: {display: 'block', width: '100%', height: 'auto'},
  glow: {opacity: 0, transitionProperty: 'opacity', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}},
  glowOn: {opacity: 1},
  sign: {position: 'absolute', insetInline: 0, insetBlockEnd: {default: '4.2%', [PHONE]: 14}, display: 'flex', justifyContent: 'center'},
  plate: {backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', borderRadius: 4, paddingInline: 14, minHeight: 34, display: 'flex', alignItems: 'center', fontFamily: DISPLAY, fontSize: 21},
  plateOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},

  // ---- the person ----
  person: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 5fr) minmax(0, 3fr)', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 22, paddingBlockStart: {default: 44, [PHONE]: 30}, minHeight: {default: 178, [PHONE]: 420}, alignItems: 'start', alignContent: 'start'},
  personName: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 46, [PHONE]: 40}, lineHeight: 1.05, letterSpacing: '-0.025em'},
  quiet: {color: 'var(--color-text-secondary)'},
  body: {margin: 0, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  cta: {paddingInline: 22},
  list: {margin: 0, padding: 0, listStyleType: 'none', display: 'grid', gap: 4},
  tick: {display: 'flex', alignItems: 'center', gap: 10},
  personCta: {display: 'grid', gap: 10, justifyItems: 'start', gridColumn: {default: 'auto', [STACK]: '1 / -1'}},

  section: {paddingBlockStart: {default: 120, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 64, [PHONE]: 44}, lineHeight: 1.02, letterSpacing: '-0.03em', textWrap: 'balance'},
  head: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', marginBlockEnd: {default: 34, [PHONE]: 24}},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 520, textWrap: 'pretty'},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- prices ----
  row: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 110px repeat(3, 88px) 108px', [STACK]: 'minmax(0, 1fr) 100px repeat(3, 70px) 104px', [PHONE]: 'minmax(0, 1fr) auto auto'}, columnGap: {default: 12, [PHONE]: 16}, rowGap: 6, alignItems: 'center', paddingBlock: {default: 17, [PHONE]: 18}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  rowHead: {display: {default: 'grid', [PHONE]: 'none'}, borderBlockStartWidth: 0, paddingBlock: 8, color: 'var(--color-text-secondary)', fontSize: 16},
  what: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  serviceName: {fontSize: 21, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em'},
  cell: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)', fontSize: 18},
  cellOn: {display: 'block', color: 'var(--color-text-primary)', fontWeight: 650, fontSize: {default: 20, [PHONE]: 22}},
  mins: {textAlign: {default: 'end', [PHONE]: 'start'}, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  pick: {display: 'flex', justifyContent: 'end'},
  end: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- the board ----
  book: {marginBlockStart: {default: 120, [PHONE]: 80}, paddingBlock: {default: 84, [PHONE]: 52}, backgroundColor: 'var(--tc-wall)'},
  controls: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 340px) minmax(0, 520px)', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 20, [PHONE]: 14}, alignItems: 'end', marginBlockStart: 28},
  board: {display: 'grid', gridTemplateColumns: {default: '148px repeat(12, minmax(0, 1fr))', [STACK]: '78px repeat(12, minmax(0, 1fr))'}, gap: 4, marginBlockStart: 26},
  boardTime: {textAlign: 'start', fontSize: 15, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'visible'},
  boardName: {display: 'flex', alignItems: 'center', fontWeight: 500},
  boardNameOn: {fontWeight: 700, color: 'var(--color-text-accent)'},
  slot: {height: 48, padding: 0, borderRadius: 6, borderWidth: 0, font: 'inherit', fontSize: 15, cursor: 'pointer', color: 'var(--color-text-primary)', backgroundColor: {default: 'var(--tc-open)', ':hover': 'var(--color-accent-muted)'}, outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2, display: 'grid', placeItems: 'center'},
  slotShort: {backgroundColor: 'var(--tc-open)', opacity: 0.4, cursor: 'default'},
  slotTaken: {backgroundColor: 'var(--tc-grout)', color: 'var(--color-text-secondary)', cursor: 'default'},
  slotOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  offRow: {gridColumn: 'span 12', display: 'flex', alignItems: 'center', height: 48, color: 'var(--color-text-secondary)'},
  times: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBlockStart: 14},
  finish: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 260px) auto', [STACK]: 'minmax(0, 1fr)'}, gap: {default: 28, [PHONE]: 16}, alignItems: 'end', marginBlockStart: 32},
  sumup: {fontFamily: DISPLAY, fontSize: {default: 30, [PHONE]: 27}, lineHeight: 1.2, letterSpacing: '-0.015em', textWrap: 'balance'},
  ticket: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 220px) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, marginBlockStart: 30, maxWidth: 820, backgroundColor: 'var(--color-background-surface)', borderRadius: 8, overflow: 'hidden'},
  ticketArt: {display: 'flex', alignItems: 'center', height: {default: 'auto', [PHONE]: 260}, overflow: 'hidden', backgroundColor: 'var(--tc-wain)'},
  ticketText: {display: 'grid', gap: 14, alignContent: 'center', justifyItems: 'start', padding: {default: 36, [PHONE]: 24}},

  // ---- find us ----
  find: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 3fr) minmax(0, 3fr)', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 28, paddingBlock: {default: 84, [PHONE]: 56}, alignItems: 'start'},
  findHead: {gridColumn: {default: 'auto', [STACK]: '1 / -1'}},
  small: {margin: 0, color: 'inherit', fontSize: 17, fontWeight: 650, lineHeight: '26px'},
  hours: {display: 'grid', gridTemplateColumns: 'auto auto', justifyContent: 'start', columnGap: 24, fontVariantNumeric: 'tabular-nums'},
});

// ============= THE SHOP FLOOR =============

/** A plain face, 54 wide, centered on x and y. */
function Face({x, y, skin, isGlad = true}: {x: number; y: number; skin: string; isGlad?: boolean}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <path d="M-9 20h18v20h-18Z" fill={skin} />
      <path d="M-9 25c6 6 12 6 18 0v5c-6 5-12 5-18 0Z" fill="#000" opacity="0.16" />
      <circle cx="-23" cy="2" r="5" fill={skin} />
      <circle cx="23" cy="2" r="5" fill={skin} />
      <path d="M-23-4c0-17 9-25 23-25s23 8 23 25c0 18-9 31-23 31s-23-13-23-31Z" fill={skin} />
      <circle cx="-9" cy="-1" r="2.500" fill="#1A1212" />
      <circle cx="9" cy="-1" r="2.500" fill="#1A1212" />
      <path d="M-14-9q5-3 9-1M14-9q-5-3-9-1" stroke="#1A1212" strokeWidth="1.800" strokeLinecap="round" fill="none" opacity="0.65" />
      <path d="M0 2c-1 4-3 6 0 7" stroke="#1A1212" strokeWidth="1.600" strokeLinecap="round" fill="none" opacity="0.4" />
      {isGlad ? <path d="M-7 14q7 7 14 0" stroke="#1A1212" strokeWidth="2" strokeLinecap="round" fill="none" /> : <path d="M-6 16h12" stroke="#1A1212" strokeWidth="2" strokeLinecap="round" />}
    </g>
  );
}

/** Hair on the five people who work here. */
const OWN_HAIR: Record<string, (fill: string) => ReactNode> = {
  odile: fill => (
    <g fill={fill}>
      <circle cx="0" cy="-37" r="17" />
      <path d="M-25 2c-5-24 6-36 25-36S30-22 25 2c-3-12-7-19-13-22-8 3-16 3-24 0-6 3-10 10-13 22Z" />
    </g>
  ),
  dez: fill => (
    <g fill={fill}>
      <path d="M-23-6c-1-18 8-26 23-26S24-24 23-6c-3-7-5-10-8-13h-30c-3 3-5 6-8 13Z" />
      <path d="M-22 6c2 16 10 24 22 24S20 22 22 6c-4 6-7 7-11 5-6-3-16-3-22 0-4 2-7 1-11-5Z" />
    </g>
  ),
  wren: fill => <path d="M-31 40c-8-26-3-74 31-74s39 48 31 74c-6 3-10 2-14-1 7-18 8-34 5-50-12 0-22-4-29-10-3 6-8 9-15 11-3 17-2 32 5 49-4 3-8 4-14 1Z" fill={fill} />,
  teo: fill => <path d="M-24 2c-9-15-1-25 5-27 2-9 12-12 19-8 8-6 19-1 20 7 8 4 11 15 4 28-1-8-4-13-7-16-10 1-21-1-27-6-3 7-9 10-14 22Z" fill={fill} />,
  june: fill => <path d="M-28 20c-6-32-2-54 28-54s34 22 28 54c-5 3-9 2-11-1 4-10 5-20 3-31h-40c-2 11-1 21 3 31-2 3-6 4-11 1Z" fill={fill} />,
};
/** What each of them does best, worn by whoever is in the chair. */
const GUEST: Record<string, {skin: string; hair: ReactNode}> = {
  odile: {
    skin: '#9A623E',
    hair: (
      <g fill="#3B211A">
        {[[-30, -6], [-32, 12], [-26, -24], [-13, -36], [3, -40], [18, -34], [29, -21], [33, -4], [32, 14], [-27, 26], [28, 27], [-8, -27], [9, -28], [22, -18], [-21, -14]].map(at => (
          <circle key={at.join()} cx={at[0]} cy={at[1]} r="11.500" />
        ))}
      </g>
    ),
  },
  dez: {
    skin: '#8A5636',
    hair: (
      <g>
        <path d="M-24 0c0-22 8-31 24-31S24-22 24 0c-3-8-5-14-8-17h-32c-3 3-5 9-8 17Z" fill="#1A1212" opacity="0.4" />
        <path d="M-20-16c0-16 8-22 20-22s20 6 20 22c-12-4-28-4-40 0Z" fill="#1A1212" />
      </g>
    ),
  },
  wren: {skin: '#F6D3BC', hair: <path d="M-30 52c-9-34-9-90 30-90s39 56 30 90c-7 5-14 4-17-2 9-20 10-40 7-60-14-1-24-7-29-14-3 9-7 13-13 15-3 20-1 39 8 59-3 6-9 7-16 2Z" fill="#CC5E26" />},
  teo: {skin: '#E9BD98', hair: <path d="M-29 74c-10-46-10-111 29-111s39 65 29 111c-7 3-12 2-16-2 6-26 8-54 6-82-7-2-14-8-19-16-5 8-12 14-19 16-2 28 0 56 6 82-4 4-9 5-16 2Z" fill="#6A4128" />},
  june: {skin: '#EBC3A0', hair: <path d="M-27 6c-7-28 4-42 24-42 22 0 36 12 30 40-3 1-5-1-6-5 0-8-3-13-8-17-12 5-24 5-33 4-4 5-4 12-3 19-2 2-3 2-4 1Z" fill="#D9DBDA" />},
};
/** The tool in hand, near the client's head. */
const TOOL: Record<string, ReactNode> = {
  odile: <path d="M0 0 22-13M0-6 22 0M-5 3a4 4 0 1 0 .1 0M-4-9a4 4 0 1 0 .1 0" stroke="var(--tc-steel)" strokeWidth="3" strokeLinecap="round" fill="none" />,
  dez: <path d="M-4-8 16-15l5 12L2 5ZM20-17l5-2 5 13-5 2Z" fill="#23292E" />,
  wren: <path d="M-2-2 20-10M18-16l12-4 4 10-12 5Z" stroke="#CC5E26" strokeWidth="4" fill="#CC5E26" strokeLinejoin="round" />,
  teo: <path d="M-6-3 24-14l3 7L-3 4ZM0 2l2 8M6 0l2 8M12-2l2 8M18-4l2 8" stroke="#23292E" strokeWidth="2.500" fill="#23292E" />,
  june: <path d="M-3-6 16-14c7-2 11 8 4 11L6 3l3 14H1Z" fill="#33475B" />,
};

const LINES = Array.from({length: 10}, (_, i) => i * 28);

/** One chair, 280 by 500. Tiles meet across chairs so five of them make a room. */
function Station({who, isOn}: {who: Stylist; isOn: boolean}) {
  const guest = GUEST[who.id];
  return (
    <svg viewBox="0 0 280 500" aria-hidden {...stylex.props(s.stationArt)}>
      <rect width="281" height="420" fill="var(--tc-wall)" />
      <g stroke="var(--tc-grout)" strokeWidth="2">
        {LINES.map(y => (
          <path key={y} d={\`M0 \${y + 14}h281\`} />
        ))}
        {LINES.map((y, i) => (
          <path key={y} d={LINES.map(x => \`M\${x + (i % 2) * 14} \${y - 14}v28\`).join('')} />
        ))}
      </g>
      <path d="M0 266h281v154H0Z" fill="var(--tc-wain)" />
      <path d="M0 266h281" stroke="var(--tc-brass)" strokeWidth="5" />
      <path d={LINES.map(x => \`M\${x} 270v150\`).join('')} stroke="var(--tc-wain-line)" strokeWidth="2" />
      <path d="M0 420h281v80H0Z" fill="var(--tc-floor)" />
      <path d="M0 420h40l-9 26h-42ZM80 420h40l-3 26H75ZM160 420h40l4 26h-42ZM240 420h40l11 26h-42ZM31 446h44l-6 54H20ZM117 446h45l1 54h-48ZM204 446h45l8 54h-48Z" fill="var(--tc-check)" />

      {/* mirror and shelf */}
      <rect x="92" y="66" width="150" height="176" rx="75" fill="var(--tc-brass)" />
      <rect x="99" y="73" width="136" height="162" rx="68" fill="var(--tc-glass)" />
      <path d="M118 190 206 92l12 14-90 102ZM136 214l84-94 5 9-80 90Z" fill="var(--tc-sheen)" opacity="0.8" />
      <path d="M212 252h62v7h-62Z" fill="#8A5A34" />
      <path d="M220 252v-24h11v24ZM236 252v-17h13v17ZM254 252v-28h9v28Z" fill={who.cape} />
      <path d="M222 228v-7h7v7ZM256 224v-6h5v6Z" fill="var(--tc-check)" />

      {/* lamp */}
      <path d="M167 0v26" stroke="var(--tc-check)" strokeWidth="3" />
      <path d="M137 52c0-18 13-28 30-28s30 10 30 28Z" fill="var(--tc-chair)" />
      <ellipse cx="167" cy="52" rx="13" ry="5" fill="#FFF2C9" />
      <path d="M137 53h60l74 367H63Z" fill="var(--tc-glow)" {...stylex.props(s.glow, isOn && s.glowOn)} />

      {/* who works it */}
      <ellipse cx="66" cy="424" rx="44" ry="7" fill="#000" opacity="0.2" />
      <path d="M42 300h48l-3 116H71l-5-84-6 84H45Z" fill="#2A2D35" />
      <path d="M43 412h18v10H34c0-6 4-9 9-10ZM71 412h17c6 1 10 4 10 10H71Z" fill="#14110F" />
      <path d="M32 318c-3-44-6-86 8-100 8-7 16-9 26-9s18 2 26 9c12 13 10 56 7 100Z" fill={who.shirt} />
      <path d="M36 226c-14 18-18 44-12 70l14 0c-3-20-1-38 8-52Z" fill={who.shirt} />
      <circle cx="31" cy="300" r="8" fill={who.skin} />
      <path d="M47 236h38l6 110H41Z" fill="#6B4630" />
      <path d="M50 236c2-14 4-20 6-27M82 236c-2-14-4-20-6-27" stroke="#6B4630" strokeWidth="5" fill="none" />
      <path d="M52 276h28v22H52Z" fill="#543422" />
      <Face x={66} y={174} skin={who.skin} />
      <g transform="translate(66 174)">{OWN_HAIR[who.id](who.hair)}</g>

      {/* the chair */}
      <ellipse cx="170" cy="438" rx="56" ry="11" fill="#000" opacity="0.22" />
      <path d="M126 434c0-8 18-14 44-14s44 6 44 14Z" fill="var(--tc-steel)" />
      <path d="M161 372h18v52h-18Z" fill="var(--tc-steel)" />
      <rect x="126" y="246" width="88" height="110" rx="16" fill="var(--tc-chair-dark)" />
      <path d="M112 352h116v18c0 7-5 11-12 11h-92c-7 0-12-4-12-11Z" fill="var(--tc-chair)" />
      <rect x="101" y="318" width="22" height="46" rx="9" fill="var(--tc-chair)" />
      <rect x="217" y="318" width="22" height="46" rx="9" fill="var(--tc-chair)" />
      <path d="M148 366h18v38h-18ZM175 366h18v38h-18Z" fill="#3B4252" />
      <path d="M142 402h24v11h-28c0-6 1-9 4-11ZM175 402h24c3 2 4 5 4 11h-28Z" fill="#1B1716" />
      <path d="M134 413h72v6h-72Z" fill="var(--tc-steel)" />
      <Face x={170} y={226} skin={guest.skin} isGlad={who.id !== 'dez'} />
      <path d="M170 254c24 0 46 8 54 40 5 22 10 50 10 72-40 12-88 12-128 0 0-22 5-50 10-72 8-32 30-40 54-40Z" fill={who.cape} />
      <path d="M150 262c12 9 28 9 40 0M140 290c-6 20-9 46-9 78M200 290c6 20 9 46 9 78M170 296v76" stroke="#000" strokeWidth="2.500" opacity="0.13" fill="none" strokeLinecap="round" />
      <g transform="translate(170 226)">{guest.hair}</g>

      {/* the working arm, in front of everything */}
      <path d="M92 226c8 16 16 20 34 6" stroke={who.shirt} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="131" cy="226" r="8" fill={who.skin} />
      <g transform="translate(134 220)">{TOOL[who.id]}</g>
    </svg>
  );
}

function ShopFloor({pickedId, onPick}: {pickedId: string; onPick: (id: string) => void}) {
  const floorRef = useRef<HTMLDivElement>(null);
  // On a phone the picked chair starts in the middle of the strip.
  useEffect(() => {
    const floor = floorRef.current;
    const chair = floor?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (floor && chair) floor.scrollTo({left: chair.offsetLeft + chair.offsetWidth / 2 - floor.clientWidth / 2});
  }, []);
  return (
    <div ref={floorRef} data-scroll {...stylex.props(s.floor)}>
      <div {...stylex.props(s.chairs)}>
        {STYLISTS.map(who => {
          const isOn = who.id === pickedId;
          return (
            <button key={who.id} type="button" aria-pressed={isOn} aria-label={\`\${who.name}, \${who.job}. \${who.best}\`} onClick={() => onPick(who.id)} {...stylex.props(s.station)}>
              <Station who={who} isOn={isOn} />
              <span {...stylex.props(s.sign)}>
                <span {...stylex.props(s.plate, isOn && s.plateOn)}>{who.name.split(' ')[0]}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============= PRICES =============

function Prices({who, serviceId, onPick}: {who: Stylist; serviceId: string; onPick: (service: Service) => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [kind, setKind] = useState<Kind>(who.does[0]);
  const shown = SERVICES.filter(item => item.kind === kind);
  const first = who.name.split(' ')[0];
  return (
    <>
      <div {...stylex.props(s.head)}>
        <div>
          <h2 {...stylex.props(s.h2)}>What it costs</h2>
          <p {...stylex.props(s.sub)}>Price goes by who cuts it, never by who is sitting down. {first}’s prices are in bold.</p>
        </div>
        <SegmentedControl label="Kind of service" size="lg" value={kind} onChange={value => setKind(value as Kind)} xstyle={s.wide} layout={isPhone ? 'fill' : 'hug'}>
          {KINDS.map(item => (
            <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
          ))}
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.row, s.rowHead)}>
        <span />
        <span {...stylex.props(s.mins)}>Time</span>
        {TIERS.map((tier, i) => {
          const isOn = i === who.tier;
          return (
            <span key={tier} {...stylex.props(s.cell, isOn && s.cellOn)}>
              {tier}
            </span>
          );
        })}
        <span />
      </div>
      {shown.map(service => {
        const isOffered = canDo(who, service);
        return (
          <div key={service.id} {...stylex.props(s.row)}>
            <div {...stylex.props(s.what)}>
              <div {...stylex.props(s.serviceName)}>{service.name}</div>
              <div {...stylex.props(s.quiet)}>{service.text}</div>
            </div>
            <span {...stylex.props(s.mins)}>{length(service.mins)}</span>
            {service.price.map((price, i) => {
              const isOn = i === who.tier;
              return (
                <span key={TIERS[i]} {...stylex.props(s.cell, isOn && isOffered && s.cellOn)}>
                  {price === 0 ? '–' : \`$\${price}\`}
                </span>
              );
            })}
            <span {...stylex.props(s.pick)}>
              {isOffered ? (
                <Button size="lg" variant={service.id === serviceId ? 'primary' : 'secondary'} label={service.id === serviceId ? 'Picked' : 'Pick'} aria-label={\`Pick \${service.name}\`} xstyle={s.cta} onClick={() => onPick(service)} />
              ) : (
                <span {...stylex.props(s.quiet)}>Not {first}</span>
              )}
            </span>
          </div>
        );
      })}
      <div {...stylex.props(s.end)} />
    </>
  );
}

// ============= THE BOARD =============

interface BoardProps {
  who: Stylist;
  service: Service;
  day: number;
  slot: number | null;
  onWho: (id: string) => void;
  onService: (id: string) => void;
  onDay: (day: number) => void;
  onSlot: (whoId: string, slot: number) => void;
}

function Board({who, service, day, slot, onWho, onService, onDay, onSlot}: BoardProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStack = useMediaQuery('(max-width: 999px)');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isBooked, setBooked] = useState(false);
  const need = slotsFor(service.mins);
  const price = service.price[who.tier];
  const first = who.name.split(' ')[0];

  if (isBooked && slot !== null) {
    return (
      <div {...stylex.props(s.wrap)}>
        <h2 {...stylex.props(s.h2)}>The chair is yours</h2>
        <div role="status" {...stylex.props(s.ticket)}>
          <div {...stylex.props(s.ticketArt)}>
            <Station who={who} isOn />
          </div>
          <div {...stylex.props(s.ticketText)}>
            <div {...stylex.props(s.sumup)}>
              {name.trim()}, {ampm(TIMES[slot])} on {DAYS[day].full}
            </div>
            <div>
              {service.name} with {who.name}. {length(service.mins)}, \${price}. Come as you are, we will wash it. If something comes up, tell us by the evening before.
            </div>
            <Button size="lg" variant="secondary" xstyle={s.cta} label="Change the time" onClick={() => setBooked(false)} />
          </div>
        </div>
      </div>
    );
  }

  const book = () => {
    if (name.trim() === '') setError('We need a name to call out');
    else setBooked(true);
  };
  const crew = STYLISTS.filter(item => canDo(item, service));
  const isOff = DAYS[day].id === who.off;

  return (
    <div {...stylex.props(s.wrap)}>
      <h2 {...stylex.props(s.h2)}>Pick a time</h2>
      <div {...stylex.props(s.controls)}>
        <Selector size="lg" label="Service" width="100%" value={service.id} onChange={onService} options={KINDS.map(kind => ({type: 'section' as const, title: kind.label, options: SERVICES.filter(item => item.kind === kind.id).map(item => ({value: item.id, label: \`\${item.name}, \${length(item.mins)}\`}))}))} />
        <SegmentedControl size="lg" layout="fill" label="Day" value={String(day)} onChange={value => onDay(Number(value))}>
          {DAYS.map((item, i) => (
            <SegmentedControlItem key={item.id} value={String(i)} label={isPhone ? item.label.slice(0, 3) : item.label} />
          ))}
        </SegmentedControl>
      </div>

      {isPhone ? (
        <>
          <div style={{marginBlockStart: 14}}>
            <Selector size="lg" label="With" width="100%" value={who.id} onChange={onWho} options={crew.map(item => ({value: item.id, label: \`\${item.name}, $\${service.price[item.tier]}\`}))} />
          </div>
          {isOff ? (
            <p {...stylex.props(s.body)} style={{marginBlockStart: 16}}>
              {first} is off on {DAYS[day].full}. Try another day.
            </p>
          ) : (
            <div {...stylex.props(s.times)}>
              {TIMES.map((time, i) => {
                const isOpen = canStart(who.id, day, i, need);
                const isOn = slot === i;
                return (
                  <button key={time} type="button" disabled={!isOpen} aria-pressed={isOn} onClick={() => onSlot(who.id, i)} {...stylex.props(s.slot, !isOpen && s.slotTaken, isOn && s.slotOn)}>
                    {isOpen ? ampm(time) : 'Booked'}
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div {...stylex.props(s.board)}>
          <span />
          {TIMES.map(time => (
            <span key={time} {...stylex.props(s.boardTime)}>
              {time}
            </span>
          ))}
          {crew.map(item => {
            const isPicked = item.id === who.id;
            const isAway = DAYS[day].id === item.off;
            return [
              <span key={item.id} {...stylex.props(s.boardName, isPicked && s.boardNameOn)}>
                {isStack ? item.name.split(' ')[0] : \`\${item.name.split(' ')[0]}, $\${service.price[item.tier]}\`}
              </span>,
              isAway && (
                <span key={\`\${item.id}-off\`} {...stylex.props(s.offRow)}>
                  Off on {DAYS[day].full.split(',')[0]}s
                </span>
              ),
              ...(isAway
                ? []
                : TIMES.map((time, i) => {
                    const isFreeSlot = isFree(item.id, day, i);
                    const isOpen = canStart(item.id, day, i, need);
                    const isOn = isPicked && slot !== null && i >= slot && i < slot + need;
                    const isStart = isPicked && slot === i;
                    return (
                      <button
                        key={\`\${item.id}-\${time}\`}
                        type="button"
                        disabled={!isOpen}
                        aria-pressed={isStart}
                        aria-label={\`\${item.name}, \${ampm(time)}\${isOpen ? '' : ', not open'}\`}
                        onClick={() => onSlot(item.id, i)}
                        {...stylex.props(s.slot, !isFreeSlot && s.slotTaken, isFreeSlot && !isOpen && s.slotShort, isOn && s.slotOn)}
                      >
                        {isStart && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                      </button>
                    );
                  })),
            ];
          })}
        </div>
      )}

      <div {...stylex.props(s.finish)}>
        <div aria-live="polite" {...stylex.props(s.sumup)}>
          {slot === null ? \`Light squares are open. \${service.name} takes \${length(service.mins)}.\` : \`\${service.name} with \${first}, \${DAYS[day].full.split(',')[0]} at \${ampm(TIMES[slot])}. $\${price}.\`}
        </div>
        <TextInput
          size="lg"
          label="Your name"
          value={name}
          width="100%"
          onChange={value => {
            setName(value);
            setError('');
          }}
          onEnter={slot === null ? undefined : book}
          status={error ? {type: 'error', message: error} : undefined}
        />
        <Button size="lg" variant="primary" label="Hold this chair" isDisabled={slot === null} onClick={book} xstyle={[s.cta, s.wide]} />
      </div>
    </div>
  );
}

// ============= PAGE =============

function Mark() {
  return (
    <svg width="26" height="28" viewBox="0 0 26 28" aria-hidden>
      <path d="M6 2h14c2 0 3 1 3 3v11H3V5c0-2 1-3 3-3Z" fill="var(--color-accent)" />
      <path d="M1 14h24v5c0 2-1 3-3 3H4c-2 0-3-1-3-3ZM11 22h4v4h5v2H6v-2h5Z" fill="var(--color-text-primary)" />
    </svg>
  );
}

export default function SmbSalonBarbershop() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [whoId, setWhoId] = useState('wren');
  const [serviceId, setServiceId] = useState('gloss');
  const [day, setDay] = useState(0);
  const [slot, setSlot] = useState<number | null>(null);
  const crewRef = useRef<HTMLElement>(null);
  const pricesRef = useRef<HTMLElement>(null);
  const bookRef = useRef<HTMLElement>(null);
  const findRef = useRef<HTMLElement>(null);

  const who = stylistOf(whoId);
  const service = serviceOf(serviceId);
  const first = who.name.split(' ')[0];
  const next = firstOpening(who, slotsFor(service.mins));
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const pickWho = (id: string) => {
    const picked = stylistOf(id);
    setWhoId(id);
    setSlot(null);
    if (!canDo(picked, service)) {
      const other = SERVICES.find(item => canDo(picked, item) && item.kind === picked.does[0]);
      if (other) setServiceId(other.id);
    }
  };
  const pickService = (id: string) => {
    const wanted = serviceOf(id);
    setServiceId(id);
    setSlot(null);
    if (!canDo(who, wanted)) {
      const other = STYLISTS.find(item => canDo(item, wanted));
      if (other) setWhoId(other.id);
    }
  };
  const links = [
    {label: 'Who’s here', onClick: () => go(crewRef)},
    {label: 'Prices', onClick: () => go(pricesRef)},
    {label: 'Find us', onClick: () => go(findRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                Third Chair
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" size={isPhone ? 'lg' : 'md'} label="Book" xstyle={s.cta} onClick={() => go(bookRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={crewRef}>
                <div {...stylex.props(s.wrap, s.intro)}>
                  <h1 {...stylex.props(s.h1)}>Pull up a chair</h1>
                  <p {...stylex.props(s.lede)}>A hair salon and barbershop on West Cary Street. Five of us, each good at something different. Press a chair to see who runs it.</p>
                </div>
                <ShopFloor pickedId={whoId} onPick={pickWho} />
                <div aria-live="polite" {...stylex.props(s.wrap, s.person)}>
                  <div>
                    <h2 {...stylex.props(s.personName)}>{who.name}</h2>
                    <div {...stylex.props(s.quiet)}>
                      {who.job}. {who.best}.
                    </div>
                  </div>
                  <p {...stylex.props(s.body)}>{who.bio}</p>
                  <div>
                    <ul {...stylex.props(s.list)}>
                      {who.good.map(item => (
                        <li key={item} {...stylex.props(s.tick)}>
                          <Icon icon={CheckIcon} size="sm" color="accent" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div {...stylex.props(s.personCta)}>
                    <Button
                      size="lg"
                      variant="primary"
                      xstyle={s.cta}
                      label={\`\${first} is free \${DAYS[next.day].full.split(',')[0]} at \${ampm(TIMES[next.slot])}\`}
                      onClick={() => {
                        setDay(next.day);
                        setSlot(next.slot);
                        go(bookRef);
                      }}
                    />
                  </div>
                </div>
              </section>

              <section ref={pricesRef} {...stylex.props(s.wrap, s.section)}>
                <Prices
                  key={whoId}
                  who={who}
                  serviceId={serviceId}
                  onPick={picked => {
                    setServiceId(picked.id);
                    setSlot(null);
                    go(bookRef);
                  }}
                />
              </section>

              <section ref={bookRef} {...stylex.props(s.book)}>
                <Board
                  who={who}
                  service={service}
                  day={day}
                  slot={slot}
                  onWho={id => {
                    setWhoId(id);
                    setSlot(null);
                  }}
                  onService={pickService}
                  onDay={value => {
                    setDay(value);
                    setSlot(null);
                  }}
                  onSlot={(id, value) => {
                    setWhoId(id);
                    setSlot(value);
                  }}
                />
              </section>
            </main>

            <footer ref={findRef} {...stylex.props(s.wrap, s.find)}>
              <div {...stylex.props(s.findHead)}>
                <h2 {...stylex.props(s.personName)}>Green tile, red chairs, next to the bakery</h2>
              </div>
              <div>
                <h3 {...stylex.props(s.small)}>3114 West Cary Street</h3>
                Richmond, Virginia
                <br />
                Parking behind the bakery
                <br />
                (804) 555-0143
              </div>
              <div>
                <h3 {...stylex.props(s.small)}>Open</h3>
                <div {...stylex.props(s.hours)}>
                  <span>Tue to Fri</span>
                  <span>9 to 6</span>
                  <span>Saturday</span>
                  <span>9 to 6</span>
                  <span>Walk-ins</span>
                  <span>before 10</span>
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