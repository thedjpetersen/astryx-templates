var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hero Showcase — five opening screens for Perch, an app that listens for ten
 * seconds and names the bird.
 *
 * Frame: LayoutHeader (name, hero switcher) | LayoutContent, one hero filling
 * the rest of the window. Swapping heroes keeps the bird you last heard.
 *
 * One set of birds runs through all five. Each species carries its colours, a
 * song written as notes, and the minute it wakes. The notes draw the sonogram
 * and are played through Web Audio when a bird is pressed, so what you see is
 * what you hear.
 *
 * Heroes:
 * - Rooms: a full-width photograph of wherever you leave your phone. Change the
 *   room and different birds land on the sill.
 * - Wire: centered line, birds on a wire, the song drawn below.
 * - Phone: copy beside a working listening screen, in front of a photograph.
 * - Dawn: a cabin photographed before sunrise. The slider brings up the light
 *   and wakes the birds.
 * - Letters: one word across the page with birds sitting on it.
 *
 * Responsive contract:
 * - >=960px: heroes fill the window; Phone is two columns.
 * - 641-959px: Phone stacks; photographs keep their right-hand side.
 * - <=640px: the wire holds five birds, the switcher becomes a menu, and each
 *   hero scrolls when it is taller than the screen.
 *
 * Container policy: heroes are photographs or flat colour fields. The phone is
 * the only object.
 *
 * Fixture policy: fixed birds, notes and times. Photographs are local files. Timers run only after a press.
 * No clocks, randomness or network assets.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {CheckIcon} from 'lucide-react';

// ============= FIXTURES =============

/** Start, length, pitch at the start, pitch at the end (pitch runs 0 to 1). */
type Note = [at: number, length: number, from: number, to: number];
type BirdId = 'wren' | 'robin' | 'bluetit' | 'blackbird' | 'goldfinch' | 'bullfinch' | 'magpie';

interface Species {
  id: BirdId;
  name: string;
  says: string;
  /** Minutes after 4:30 when it starts to sing. */
  wakes: number;
  seconds: number;
  notes: Note[];
  back: string;
  belly: string;
  wing: string;
  tail: string;
  beak: string;
  eye: string;
  build: 'plain' | 'small' | 'long';
}

const trill = (from: number, count: number, gap: number, high: number, low: number): Note[] =>
  Array.from({length: count}, (_, index) => [from + index * gap, gap * 0.6, high, low]);

const BIRDS: Species[] = [
  {id: 'wren', name: 'Wren', says: 'Tiny, and louder than everyone else', wakes: 48, seconds: 2.4, notes: [[0, 0.1, 0.6, 0.72], [0.16, 0.12, 0.7, 0.55], [0.34, 0.1, 0.5, 0.66], ...trill(0.5, 12, 0.07, 0.78, 0.6), [1.4, 0.14, 0.55, 0.7], ...trill(1.6, 7, 0.1, 0.62, 0.44)], back: '#9A5B33', belly: '#E3C29B', wing: '#7A4425', tail: '#7A4425', beak: '#4A2C1B', eye: '#1B1410', build: 'small'},
  {id: 'robin', name: 'Robin', says: 'Sings in the dark, under street lamps', wakes: 20, seconds: 2.6, notes: [[0, 0.3, 0.72, 0.5], [0.36, 0.12, 0.48, 0.58], [0.54, 0.34, 0.8, 0.84], [0.96, 0.1, 0.4, 0.52], [1.1, 0.1, 0.44, 0.56], [1.24, 0.42, 0.62, 0.36], [1.78, 0.16, 0.86, 0.7], [2, 0.44, 0.5, 0.6]], back: '#8A7355', belly: '#F0632F', wing: '#6F5A41', tail: '#6F5A41', beak: '#3A2E22', eye: '#1B1410', build: 'plain'},
  {id: 'bluetit', name: 'Blue tit', says: 'Two high notes, then a rattle', wakes: 82, seconds: 1.8, notes: [[0, 0.22, 0.86, 0.9], [0.3, 0.22, 0.86, 0.9], ...trill(0.62, 11, 0.095, 0.62, 0.52)], back: '#4E9A6B', belly: '#FFD23F', wing: '#2E78C8', tail: '#2E78C8', beak: '#26303C', eye: '#14181F', build: 'plain'},
  {id: 'blackbird', name: 'Blackbird', says: 'First up, and takes its time', wakes: 0, seconds: 2.8, notes: [[0, 0.42, 0.22, 0.34], [0.48, 0.3, 0.38, 0.24], [0.86, 0.5, 0.2, 0.3], [1.46, 0.24, 0.42, 0.3], [1.78, 0.44, 0.26, 0.4], [2.32, 0.1, 0.72, 0.8], [2.46, 0.24, 0.84, 0.66]], back: '#23262E', belly: '#2F333D', wing: '#14161C', tail: '#14161C', beak: '#FFAE1F', eye: '#FFAE1F', build: 'plain'},
  {id: 'goldfinch', name: 'Goldfinch', says: 'Sounds like a pocket of small change', wakes: 118, seconds: 2, notes: [[0, 0.08, 0.6, 0.74], [0.12, 0.08, 0.7, 0.58], [0.26, 0.08, 0.64, 0.8], [0.4, 0.1, 0.76, 0.6], ...trill(0.6, 6, 0.08, 0.7, 0.8), [1.16, 0.2, 0.5, 0.66], [1.44, 0.08, 0.8, 0.66], [1.58, 0.08, 0.66, 0.78], [1.72, 0.2, 0.74, 0.5]], back: '#B9854F', belly: '#F3E6D3', wing: '#1F2128', tail: '#1F2128', beak: '#F2D9C0', eye: '#14181F', build: 'plain'},
  {id: 'bullfinch', name: 'Bullfinch', says: 'One soft, sad note. Often two of them', wakes: 100, seconds: 1.8, notes: [[0.1, 0.46, 0.36, 0.26], [1, 0.5, 0.37, 0.25]], back: '#8B95A6', belly: '#EE6A72', wing: '#2A2F3B', tail: '#1C202A', beak: '#1C202A', eye: '#0D0F14', build: 'plain'},
  {id: 'magpie', name: 'Magpie', says: 'Does not sing. Complains', wakes: 66, seconds: 1.6, notes: trill(0, 13, 0.12, 0.7, 0.18), back: '#1B1E27', belly: '#F6F7F9', wing: '#2C62B8', tail: '#3A86A6', beak: '#14161C', eye: '#4A5060', build: 'long'},
];
const BIRD = Object.fromEntries(BIRDS.map(bird => [bird.id, bird])) as Record<BirdId, Species>;

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

interface Room {
  id: string;
  name: string;
  line: string;
  image: string;
  alt: string;
  focus: string;
  birds: BirdId[];
}
const ROOMS: Room[] = [
  {id: 'studio', name: 'Studio', line: 'Leave your phone by the window. Perch names everyone who sings on the other side of it.', image: photo('catalog/life-studio-team.webp'), alt: 'A sunny studio with arched windows and paper models on a long table', focus: '70% 50%', birds: ['goldfinch', 'magpie', 'robin']},
  {id: 'office', name: 'Office', line: 'Open one window at nine. By lunch you will know the whole street by name.', image: photo('catalog/scene-modern-office.webp'), alt: 'Oak desks and olive trees beside tall factory windows', focus: '70% 50%', birds: ['blackbird', 'bluetit', 'magpie']},
  {id: 'chair', name: 'Chair', line: 'Read a page, hear a bird, look up. Perch tells you who it was, then lets you get back to it.', image: photo('catalog/ecom-chair-nordic.webp'), alt: 'A soft white armchair in the sun between two open windows', focus: '60% 62%', birds: ['robin', 'bullfinch', 'bluetit']},
  {id: 'cabin', name: 'Cabin', line: 'No signal for miles, and it does not need any. Everything Perch knows is already on your phone.', image: photo('catalog/life-cabin-retreat.webp'), alt: 'A lit cabin beside a stream in a blue, misty forest', focus: '74% 50%', birds: ['wren', 'blackbird', 'bullfinch']},
  {id: 'shelf', name: 'Shelf', line: 'Perch Box stays home when your phone goes out. Turn the dial and it plays back the morning.', image: photo('catalog/life-hardware-speaker.webp'), alt: 'Perch Box, an aluminium speaker with a brass dial, on an oak cabinet', focus: '40% 50%', birds: ['goldfinch', 'wren', 'blackbird']},
];

const HEROES = [
  {id: 'rooms', name: 'Rooms'},
  {id: 'wire', name: 'Wire'},
  {id: 'phone', name: 'Phone'},
  {id: 'dawn', name: 'Dawn'},
  {id: 'letters', name: 'Letters'},
] as const;
type HeroId = (typeof HEROES)[number]['id'];

const HEARD: {id: BirdId; sure: string}[] = [
  {id: 'robin', sure: 'Certain'},
  {id: 'wren', sure: 'Certain'},
  {id: 'bullfinch', sure: 'Probably'},
];

const DAWN_START = 270;
const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#C43D17, #FF9A78)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35110A)',
  '--color-text-accent': 'light-dark(#B03413, #FF9A78)',
  '--color-background-body': 'light-dark(#FFFFFF, #0F141E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0F141E)',
  '--pc-sky': 'light-dark(#C3E3F7, #23446F)',
  '--pc-ground': 'light-dark(#A5D2EE, #2D5487)',
  '--pc-wire': 'light-dark(#1B2B45, #A9C0DE)',
  '--pc-leg': 'light-dark(#33363F, #B9C2D0)',
  '--pc-song': 'light-dark(#C43D17, #FF9A78)',
  '--pc-case': 'light-dark(#1A1D26, #05070B)',
  '--pc-pink': 'light-dark(#FFC2CF, #64243E)',
  '--pc-letters': 'light-dark(#4B0F2C, #FFC2CF)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const reveal = stylex.keyframes({from: {clipPath: 'inset(0 100% 0 0)'}, to: {clipPath: 'inset(0 0% 0 0)'}});
const hop = stylex.keyframes({
  '0%': {transform: 'translateY(0) rotate(0deg)'},
  '25%': {transform: 'translateY(-9%) rotate(-5deg)'},
  '50%': {transform: 'translateY(0) rotate(0deg)'},
  '75%': {transform: 'translateY(-5%) rotate(-3deg)'},
  '100%': {transform: 'translateY(0) rotate(0deg)'},
});
const sway = stylex.keyframes({
  '0%': {transform: 'translateY(0)'},
  '20%': {transform: 'translateY(9px)'},
  '45%': {transform: 'translateY(-5px)'},
  '70%': {transform: 'translateY(3px)'},
  '100%': {transform: 'translateY(0)'},
});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  bar: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 40, width: '100%', maxWidth: 1328, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 0}},
  brand: {display: 'flex', alignItems: 'center', gap: 8, margin: 0, marginInlineEnd: 'auto', color: 'inherit', fontSize: 20, lineHeight: '24px', fontWeight: 800, letterSpacing: '-0.035em'},
  wrap: {width: '100%', maxWidth: 1360, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}},
  hero: {position: 'relative', display: 'flex', flexDirection: 'column', minHeight: {default: 'max(100%, 640px)', [PHONE]: '100%'}, boxSizing: 'border-box', overflow: 'hidden'},
  h: {margin: 0, color: 'inherit', fontWeight: 800, letterSpacing: '-0.05em', textWrap: 'balance'},
  lede: {margin: 0, fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '29px', [PHONE]: '26px'}, textWrap: 'balance'},
  actions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8},
  quiet: {margin: 0, color: 'var(--color-text-secondary)'},
  birdButton: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    cursor: 'pointer',
    borderRadius: 12,
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  bird: {display: 'block', width: '100%', overflow: 'visible', transformOrigin: '52% 95%'},
  hopping: {animationName: {default: hop, [REDUCED]: 'none'}, animationDuration: '420ms', animationIterationCount: 'infinite'},

  // ---- sonogram ----
  song: {display: 'block', width: '100%', overflow: 'visible'},
  singing: {animationName: {default: reveal, [REDUCED]: 'none'}, animationTimingFunction: 'linear', animationFillMode: 'both'},

  // ---- photographs ----
  image: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  fade: {opacity: 0, transitionProperty: 'opacity', transitionDuration: {default: '520ms', [REDUCED]: '0ms'}},
  fadeOn: {opacity: 1},
  shade: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(to right, rgba(12, 14, 22, 0.86) 0%, rgba(12, 14, 22, 0.74) 32%, rgba(12, 14, 22, 0.24) 62%, rgba(12, 14, 22, 0) 82%)', [STACK]: 'linear-gradient(to bottom, rgba(12, 14, 22, 0.84) 0%, rgba(12, 14, 22, 0.72) 56%, rgba(12, 14, 22, 0) 86%)'}},
  /** Birds stand on the top edge of whatever is under this. */
  sill: {position: 'relative', zIndex: 1, display: 'flex', justifyContent: {default: 'flex-end', [PHONE]: 'space-around'}, alignItems: 'flex-end', gap: {default: 8, [PHONE]: 0}, marginBlockStart: 'auto', marginBlockEnd: -3},
  sillBird: {width: {default: 'clamp(92px, 10vw, 150px)', [PHONE]: 92}},
  sillSmall: {width: {default: 'clamp(76px, 7.4vw, 112px)', [PHONE]: 52}},

  // ---- rooms ----
  rooms: {backgroundColor: '#1C1D22'},
  roomsText: {position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 22, color: '#FFFFFF', paddingBlockStart: {default: 'clamp(40px, 9vh, 104px)', [PHONE]: 32}, paddingBlockEnd: 24},
  roomsLede: {color: 'inherit', maxWidth: 480, minHeight: {default: 87, [PHONE]: 104}},
  roomsBar: {position: 'relative', zIndex: 1, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)'},
  roomsGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 340px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 14, alignItems: 'center', paddingBlock: {default: 18, [PHONE]: 14}},
  picks: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: {default: 12, [PHONE]: 8}, maxWidth: 720},
  pick: {display: 'grid', gap: 6, textAlign: 'start', fontWeight: 600, outlineOffset: 3},
  pickImage: {display: 'block', width: '100%', aspectRatio: {default: '1.9', [PHONE]: '1.15'}, objectFit: 'cover', borderRadius: 10, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineWidth: 0, outlineOffset: 2},
  pickOn: {outlineWidth: 3},
  roomSong: {color: 'var(--pc-song)'},

  // ---- wire ----
  wire: {backgroundColor: 'var(--pc-sky)'},
  wireText: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center', paddingBlockStart: {default: 'clamp(28px, 6vh, 72px)', [PHONE]: 36}},
  wireTitle: {fontSize: {default: 104, [STACK]: 76, [PHONE]: 54}, lineHeight: {default: '100px', [STACK]: '74px', [PHONE]: '54px'}},
  wireBirds: {position: 'relative', flexGrow: 1, minHeight: {default: 236, [PHONE]: 200}, marginBlockStart: 12},
  wireRow: {position: 'absolute', insetInline: 0, insetBlockEnd: {default: 14, [PHONE]: 24}, height: 120},
  swaying: {animationName: {default: sway, [REDUCED]: 'none'}, animationDuration: '900ms', animationTimingFunction: 'ease-out'},
  wireLine: {position: 'absolute', insetInline: 0, insetBlockStart: 0, width: '100%', height: 60, overflow: 'visible'},
  onWire: (left: string, top: number) => ({position: 'absolute', insetInlineStart: left, insetBlockStart: top}),
  wireBird: {width: {default: 'clamp(104px, 13.4vw, 208px)', [PHONE]: 82}, transform: 'translate(-52%, -94.500%)'},
  offPhone: {display: {default: 'block', [PHONE]: 'none'}},
  songBand: {backgroundColor: 'var(--pc-ground)', paddingBlock: {default: 20, [PHONE]: 20}},
  songGrid: {display: 'grid', gridTemplateColumns: {default: '300px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 12, alignItems: 'center'},
  songName: {margin: 0, color: 'inherit', fontSize: 26, lineHeight: '30px', fontWeight: 750, letterSpacing: '-0.03em'},
  songNote: {margin: 0, marginBlockStart: 2, fontSize: 16, lineHeight: '23px'},

  // ---- phone ----
  split: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, flexGrow: 1},
  splitText: {display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 24, boxSizing: 'border-box', width: '100%', maxWidth: {default: 680, [STACK]: 'none'}, marginInlineStart: 'auto', paddingInlineStart: {default: 40, [PHONE]: 16}, paddingInlineEnd: {default: 56, [STACK]: 40, [PHONE]: 16}, paddingBlock: {default: 48, [PHONE]: 36}},
  splitTitle: {fontSize: {default: 80, [PHONE]: 50}, lineHeight: {default: '78px', [PHONE]: '51px'}},
  lots: {display: 'flex', alignItems: 'baseline', gap: 10},
  lotsNumber: {fontSize: 34, lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  field: {position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', minHeight: 560, overflow: 'hidden', backgroundColor: '#CDB99B', paddingBlockStart: {default: 150, [PHONE]: 130}},
  device: {position: 'relative', width: 332, boxSizing: 'border-box', marginBlockEnd: -28, padding: 10, borderRadius: 50, backgroundColor: 'var(--pc-case)'},
  deviceBird: {position: 'absolute', insetBlockStart: -124, insetInlineStart: 128, width: 160, zIndex: 1},
  screen: {display: 'flex', flexDirection: 'column', gap: 14, boxSizing: 'border-box', minHeight: 556, paddingBlockStart: 26, paddingBlockEnd: 40, paddingInline: 16, borderRadius: 40, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)'},
  screenTitle: {margin: 0, color: 'inherit', fontSize: 25, lineHeight: '29px', fontWeight: 750, letterSpacing: '-0.03em'},
  scope: {boxSizing: 'border-box', height: 128, paddingBlock: 16, paddingInline: 12, borderRadius: 20, backgroundColor: 'var(--pc-sky)', color: 'var(--pc-song)'},
  heard: {margin: 0, padding: 0, listStyle: 'none', minHeight: 186},
  heardRow: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', width: '100%', height: 60, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderRadius: 14, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, textAlign: 'start'},
  heardOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}},
  heardName: {fontSize: 17, fontWeight: 650},

  // ---- dawn ----
  dawn: {backgroundColor: '#0C1424', color: '#FFFFFF'},
  dawnImage: {objectPosition: '78% 50%'},
  dawnText: {position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 20, paddingBlockStart: {default: 'clamp(32px, 7vh, 80px)', [PHONE]: 32}, paddingBlockEnd: {default: 32, [PHONE]: 16}},
  dawnTitle: {fontSize: {default: 84, [STACK]: 64, [PHONE]: 48}, lineHeight: {default: '80px', [STACK]: '62px', [PHONE]: '48px'}, maxWidth: 720},
  dawnLede: {color: 'inherit', maxWidth: 460},
  form: {display: 'flex', alignItems: 'flex-start', gap: 8, width: '100%', maxWidth: 420},
  grow: {flexGrow: 1, minWidth: 0},
  fixed: {flexShrink: 0},
  sent: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, fontWeight: 600, overflowWrap: 'anywhere'},
  sleeper: {transitionProperty: 'opacity, transform', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}, transformOrigin: '50% 100%'},
  asleep: {opacity: 0, transform: 'translateY(26px) scale(0.6)', pointerEvents: 'none'},
  dial: {position: 'relative', zIndex: 1, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)'},
  dialGrid: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 360px) minmax(0, 1fr)', [STACK]: 'auto minmax(0, 1fr)'}, columnGap: 28, rowGap: 6, alignItems: 'center', minHeight: 84, paddingBlock: {default: 12, [PHONE]: 14}, boxSizing: 'border-box'},
  time: {fontSize: 34, lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums', minWidth: 72},
  awake: {display: 'flex', flexWrap: 'wrap', gap: 4, gridColumn: {default: 'auto', [STACK]: '1 / -1'}, minHeight: 36, marginInlineStart: {default: 0, [STACK]: -12}},
  chip: {height: 36, paddingInline: 12, borderRadius: 'var(--radius-full)', fontWeight: 600, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  chipOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}},

  // ---- letters ----
  letters: {backgroundColor: 'var(--pc-pink)', color: 'var(--pc-letters)', justifyContent: 'space-between'},
  word: {position: 'relative', display: 'block', marginBlockStart: 'clamp(96px, 15vh, 168px)'},
  wordLine: {marginBlockStart: {default: 84, ':last-child': 28}},
  wordArt: {display: 'block', width: '100%', overflow: 'visible'},
  onWord: (left: string, top: string, width: string) => ({position: 'absolute', insetInlineStart: left, insetBlockStart: top, width}),
  wordBird: {width: '100%', transform: 'translate(-52%, -94.500%)'},
  lettersFoot: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 24, alignItems: 'end', paddingBlock: {default: 40, [PHONE]: 32}},
  lettersSong: {minHeight: 58},
});

// ============= BIRD ART =============

const FACE: Record<BirdId, React.ReactNode> = {
  wren: <path d="M88 15q14-5 30 2" stroke="#E3C29B" strokeWidth="3.500" strokeLinecap="round" fill="none" />,
  robin: <path d="M117 38c-3-14-10-24-24-23-8 1-12 8-13 16-1 10-4 18-10 25 20 6 42-2 47-18Z" fill="#F0632F" />,
  bluetit: (
    <>
      <path d="M82 27C84 13 94 7 103 8c9 0 15 7 16 14 1 8-3 15-9 18-10 4-26 1-28-13Z" fill="#FFFFFF" />
      <path d="M84 15C89 5 108 2 116 15c-10-3-22-4-32 0Z" fill="#2E78C8" />
      <path d="M83 25q18-5 35-3" stroke="#17375F" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M108 36q6-2 9-6-1 9-7 14Z" fill="#17375F" />
    </>
  ),
  blackbird: <circle cx="103" cy="21" r="6" fill="#FFAE1F" />,
  goldfinch: (
    <>
      <path d="M80 29c0-14 10-23 22-23 6 0 10 2 13 5-6 8-8 18-5 29-12 5-28 1-30-11Z" fill="#FFFFFF" />
      <path d="M82 20C86 8 98 3 109 7c-9 5-13 14-12 26-8 0-15-4-15-13Z" fill="#1F2128" />
      <path d="M104 9c8 0 14 6 14 14 0 7-4 13-9 16-9-6-12-20-5-30Z" fill="#D8262C" />
    </>
  ),
  bullfinch: <path d="M82 19C86 7 98 3 107 6c8 2 13 9 12 18-1 4-4 7-7 8-8-6-19-9-30-13Z" fill="#1C202A" />,
  magpie: null,
};

function BirdShape({bird}: {bird: Species}) {
  const isMagpie = bird.id === 'magpie';
  return (
    <>
      <path d="M64 88v17M76 88v17M58 106h12M70 106h12" stroke="var(--pc-leg)" strokeWidth="3" strokeLinecap="round" fill="none" />
      {bird.build === 'plain' && <path d="M48 62 8 84q-3 2-1 5l3 5q1 2 4 1l46-13Z" fill={bird.tail} />}
      {bird.build === 'small' && <path d="M50 72 26 26q-1-3 2-4l8-2q3 0 4 3l22 42Z" fill={bird.tail} />}
      {bird.build === 'long' && <path d="M50 60-42 100q-4 2-2 6l1 2q1 3 5 2l100-28Z" fill={bird.tail} />}
      <path d="M34 66C31 42 48 26 68 22 74 10 86 4 98 6c13 2 21 12 20 25-1 9-6 14-8 23-4 24-22 38-44 38-18 0-30-10-32-26Z" fill={bird.back} />
      <path d={isMagpie ? 'M106 60c-7 21-22 32-40 32-9 0-16-2-21-6 20-2 36-13 42-32 8 5 14 6 19 6Z' : 'M117 36c-3 6-6 11-7 18-4 24-22 38-44 38-8 0-15-2-20-6 22-4 34-18 38-40 9-10 22-13 33-10Z'} fill={bird.belly} />
      {FACE[bird.id]}
      <path d="M80 47c-15-7-39 1-54 27 20 11 48 8 57-13 2-6 1-11-3-14Z" fill={bird.wing} />
      {bird.id === 'goldfinch' && <path d="M72 51c-12 0-26 7-36 21l12 4c8-10 17-15 29-17Z" fill="#FFC914" />}
      {bird.id === 'bullfinch' && <path d="M70 47c-6 0-11 2-16 5l9 16c5-1 9-3 13-6Z" fill="#F4F6F9" />}
      {bird.id === 'bluetit' && <path d="M71 47c-6 0-10 2-14 4l8 14c4-1 7-3 10-5Z" fill="#F4F6F9" />}
      {isMagpie && <path d="M80 47c-10-5-24-3-37 7 10 9 28 11 40 4 1-5 0-8-3-11Z" fill="#F6F7F9" />}
      <path d={bird.id === 'bullfinch' ? 'M116 17c8-1 13 4 11 13-5 1-9 0-12-3Z' : isMagpie ? 'M116 16c10 0 17 4 21 11-8 1-16 1-22 1Z' : 'M117 18q9 2 14 7-7 3-15 4Z'} fill={bird.beak} />
      <circle cx="103" cy="21" r="3.600" fill={bird.id === 'blackbird' ? '#14161C' : bird.id === 'magpie' || bird.id === 'bullfinch' ? '#FFFFFF' : bird.eye} />
      {(bird.id === 'magpie' || bird.id === 'bullfinch') && <circle cx="103.600" cy="21" r="2.200" fill="#0D0F14" />}
      {bird.id !== 'magpie' && bird.id !== 'bullfinch' && <circle cx="104.300" cy="19.800" r="1.100" fill="#FFFFFF" />}
    </>
  );
}

function Bird({bird, isSinging = false}: {bird: Species; isSinging?: boolean}) {
  const scale = bird.build === 'small' ? 0.74 : bird.build === 'long' ? 1.12 : 1;
  return (
    <svg viewBox="0 0 136 112" aria-hidden="true" {...stylex.props(s.bird, isSinging && s.hopping)}>
      <g transform={\`translate(\${70 - 70 * scale} \${107 - 107 * scale}) scale(\${scale})\`}><BirdShape bird={bird} /></g>
    </svg>
  );
}

function Song({bird, plays, isSinging, height = 74, weight = 6}: {bird: Species; plays: number; isSinging: boolean; height?: number; weight?: number}) {
  const pitches = bird.notes.flatMap(([, , from, to]) => [from, to]);
  const low = Math.min(...pitches);
  const range = Math.max(Math.max(...pitches) - low, 0.2);
  const x = (time: number) => weight + (time / bird.seconds) * (600 - weight * 2);
  const y = (pitch: number) => weight + (1 - (pitch - low) / range) * (height - weight * 2);
  return (
    <svg key={\`\${bird.id}.\${plays}\`} viewBox={\`0 0 600 \${height}\`} role="img" aria-label={\`The song of the \${bird.name.toLowerCase()}\`} {...stylex.props(s.song, isSinging && s.singing)} style={{animationDuration: \`\${bird.seconds}s\`}}>
      {bird.notes.map(([at, length, from, to]) => (
        <path key={at} d={\`M\${x(at)} \${y(from)}Q\${x(at + length * 0.5)} \${y(from)} \${x(at + length)} \${y(to)}\`} stroke="currentColor" strokeWidth={weight} strokeLinecap="round" fill="none" />
      ))}
    </svg>
  );
}

function Logo() {
  return (
    <svg width="30" height="25" viewBox="0 0 136 112" aria-hidden="true">
      <BirdShape bird={BIRD.robin} />
    </svg>
  );
}

// ============= SOUND =============

/** Plays the drawn notes. One oscillator per note, quiet, and only after a press. */
function playNotes(context: AudioContext, bird: Species) {
  const start = context.currentTime + 0.02;
  const pitch = (value: number) => 1100 * Math.pow(6.2, value);
  for (const [at, length, from, to] of bird.notes) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = bird.id === 'magpie' ? 'sawtooth' : 'sine';
    tone.frequency.setValueAtTime(pitch(from), start + at);
    tone.frequency.exponentialRampToValueAtTime(pitch(to), start + at + length);
    volume.gain.setValueAtTime(0, start + at);
    volume.gain.linearRampToValueAtTime(bird.id === 'magpie' ? 0.018 : 0.05, start + at + Math.min(0.02, length / 3));
    volume.gain.linearRampToValueAtTime(0, start + at + length);
    tone.connect(volume).connect(context.destination);
    tone.start(start + at);
    tone.stop(start + at + length + 0.02);
  }
}

interface Singer {
  bird: Species;
  plays: number;
  isSinging: boolean;
  sing: (id: BirdId) => void;
}

function useSinger(): Singer {
  const [state, setState] = useState<{id: BirdId; plays: number; isSinging: boolean}>({id: 'robin', plays: 0, isSinging: false});
  const audio = useRef<AudioContext | null>(null);
  const timer = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      void audio.current?.close();
    },
    [],
  );

  const sing = (id: BirdId) => {
    window.clearTimeout(timer.current);
    void audio.current?.close();
    audio.current = typeof AudioContext === 'undefined' ? null : new AudioContext();
    if (audio.current) playNotes(audio.current, BIRD[id]);
    setState(now => ({id, plays: now.plays + 1, isSinging: true}));
    timer.current = window.setTimeout(() => setState(now => ({...now, isSinging: false})), BIRD[id].seconds * 1000);
  };

  return {bird: BIRD[state.id], plays: state.plays, isSinging: state.isSinging, sing};
}

interface HeroProps {
  singer: Singer;
  go: (place: string) => void;
}

// ============= HERO: ROOMS =============

function RoomsHero({singer, go}: HeroProps) {
  const [roomId, setRoomId] = useState(ROOMS[0].id);
  const room = ROOMS.find(item => item.id === roomId) ?? ROOMS[0];
  return (
    <section aria-label="Rooms hero" {...stylex.props(s.hero, s.rooms)}>
      {ROOMS.map(item => (
        <img key={item.id} src={item.image} alt={item.id === roomId ? item.alt : ''} style={{objectPosition: item.focus}} {...stylex.props(s.image, s.fade, item.id === roomId && s.fadeOn)} />
      ))}
      <div {...stylex.props(s.shade)} />
      <div {...stylex.props(s.wrap, s.roomsText)}>
        <h2 {...stylex.props(s.h, s.dawnTitle)}>Every window has a regular</h2>
        <p aria-live="polite" {...stylex.props(s.lede, s.roomsLede)}>{room.line}</p>
        <div style={{colorScheme: 'dark'}} {...stylex.props(s.actions)}>
          <Button label="Get Perch" variant="primary" size="lg" onClick={() => go('The download page')} />
        </div>
      </div>
      <div {...stylex.props(s.wrap, s.sill)}>
        {room.birds.map(id => (
          <button key={id} type="button" aria-label={\`Hear the \${BIRD[id].name.toLowerCase()}\`} onClick={() => singer.sing(id)} {...stylex.props(s.birdButton, s.sillBird)}>
            <Bird bird={BIRD[id]} isSinging={singer.isSinging && singer.bird.id === id} />
          </button>
        ))}
      </div>
      <div {...stylex.props(s.roomsBar)}>
        <div {...stylex.props(s.wrap, s.roomsGrid)}>
          <div role="group" aria-label="Where you leave your phone" {...stylex.props(s.picks)}>
            {ROOMS.map(item => (
              <button key={item.id} type="button" aria-pressed={item.id === roomId} onClick={() => setRoomId(item.id)} {...stylex.props(s.birdButton, s.pick)}>
                <img src={item.image} alt="" style={{objectPosition: item.focus}} {...stylex.props(s.pickImage, item.id === roomId && s.pickOn)} />
                {item.name}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <div {...stylex.props(s.roomSong)}><Song bird={singer.bird} plays={singer.plays} isSinging={singer.isSinging} height={84} weight={9} /></div>
            <span>{singer.bird.name}. {singer.bird.says}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============= HERO: WIRE =============

const ON_WIRE: {id: BirdId; at: number; isExtra?: boolean}[] = [
  {id: 'magpie', at: 0.132, isExtra: true},
  {id: 'blackbird', at: 0.266},
  {id: 'wren', at: 0.372},
  {id: 'robin', at: 0.505},
  {id: 'bluetit', at: 0.64},
  {id: 'goldfinch', at: 0.775, isExtra: true},
  {id: 'bullfinch', at: 0.908},
];
const PHONE_WIRE: Partial<Record<BirdId, number>> = {blackbird: 0.11, wren: 0.3, robin: 0.5, bluetit: 0.71, bullfinch: 0.9};
const SAG = 44;

function WireHero({singer, go}: HeroProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  return (
    <section aria-label="Wire hero" {...stylex.props(s.hero, s.wire)}>
      <div {...stylex.props(s.wrap, s.wireText)}>
        <h2 {...stylex.props(s.h, s.wireTitle)}>Who is singing?</h2>
        <p {...stylex.props(s.lede)}>Hold up your phone for ten seconds. Perch tells you which bird it is.</p>
        <div {...stylex.props(s.actions)}>
          <Button label="Get Perch" variant="primary" size="lg" onClick={() => go('The download page')} />
          <Button label={singer.isSinging ? \`\${singer.bird.name} is singing\` : \`Hear the \${singer.bird.name.toLowerCase()}\`} variant="ghost" size="lg" onClick={() => singer.sing(singer.bird.id)} />
        </div>
      </div>
      <div {...stylex.props(s.wireBirds)}>
        <div key={singer.plays} {...stylex.props(s.wireRow, singer.isSinging && s.swaying)}>
          <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.wireLine)}>
            <path d={\`M0 2Q50 \${2 + SAG * 2} 100 2\`} stroke="var(--pc-wire)" strokeWidth="2.500" vectorEffect="non-scaling-stroke" fill="none" />
          </svg>
          {ON_WIRE.map(({id, at, isExtra}) => {
            const place = isPhone ? (PHONE_WIRE[id] ?? at) : at;
            const isOn = singer.isSinging && singer.bird.id === id;
            return (
              <div key={id} {...stylex.props(s.onWire(\`\${place * 100}%\`, 2 + 4 * SAG * place * (1 - place)), isExtra && s.offPhone)}>
                <button type="button" aria-label={\`Hear the \${BIRD[id].name.toLowerCase()}\`} onClick={() => singer.sing(id)} {...stylex.props(s.birdButton, s.wireBird)}>
                  <Bird bird={BIRD[id]} isSinging={isOn} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div {...stylex.props(s.songBand)}>
        <div {...stylex.props(s.wrap, s.songGrid)}>
          <div aria-live="polite">
            <h3 {...stylex.props(s.songName)}>{singer.bird.name}</h3>
            <p {...stylex.props(s.songNote)}>{singer.bird.says}</p>
          </div>
          <div style={{color: 'var(--pc-song)'}}><Song bird={singer.bird} plays={singer.plays} isSinging={singer.isSinging} /></div>
        </div>
      </div>
    </section>
  );
}

// ============= HERO: PHONE =============

function PhoneHero({singer, go}: HeroProps) {
  const [found, setFound] = useState(HEARD.length);
  const [isListening, setIsListening] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const step = (count: number) => {
    setFound(count);
    if (count === HEARD.length) return setIsListening(false);
    timer.current = window.setTimeout(() => {
      singer.sing(HEARD[count].id);
      step(count + 1);
    }, count === 0 ? 700 : 2300);
  };
  const listen = () => {
    window.clearTimeout(timer.current);
    if (isListening) return setIsListening(false);
    setIsListening(true);
    step(0);
  };

  return (
    <section aria-label="Phone hero" {...stylex.props(s.hero)}>
      <div {...stylex.props(s.split)}>
        <div {...stylex.props(s.splitText)}>
          <h2 {...stylex.props(s.h, s.splitTitle)}>Put a name to the noise</h2>
          <p {...stylex.props(s.lede)}>Leave Perch on the windowsill while you make coffee. It writes down everyone who stopped by.</p>
          <div {...stylex.props(s.actions)}>
            <Button label="Get Perch" variant="primary" size="lg" onClick={() => go('The download page')} />
            <Button label="See all the birds" variant="ghost" size="lg" onClick={() => go('The bird list')} />
          </div>
          <p {...stylex.props(s.quiet, s.lots)}>Works offline, in a wood, in the rain.</p>
        </div>
        <div {...stylex.props(s.field)}>
          <img src={photo('catalog/ecom-chair-nordic.webp')} alt="Morning sun across a plaster wall, beside an armchair and an open window" style={{objectPosition: '86% 50%'}} {...stylex.props(s.image)} />
          <div {...stylex.props(s.device)}>
            <div {...stylex.props(s.deviceBird)}><Bird bird={singer.bird} isSinging={singer.isSinging} /></div>
            <div {...stylex.props(s.screen)}>
              <h3 {...stylex.props(s.screenTitle)}>{isListening ? 'Listening' : \`Heard \${found} birds\`}</h3>
              <div {...stylex.props(s.scope)}><Song bird={singer.bird} plays={singer.plays} isSinging={singer.isSinging} height={216} weight={14} /></div>
              <ul aria-live="polite" {...stylex.props(s.heard)}>
                {HEARD.slice(0, found).map(({id, sure}) => (
                  <li key={id}>
                    <button type="button" onClick={() => singer.sing(id)} {...stylex.props(s.birdButton, s.heardRow, singer.bird.id === id && s.heardOn)}>
                      <Bird bird={BIRD[id]} />
                      <span {...stylex.props(s.heardName)}>{BIRD[id].name}</span>
                      <span {...stylex.props(s.quiet)}>{sure}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Button label={isListening ? 'Stop' : 'Listen again'} variant={isListening ? 'secondary' : 'primary'} size="lg" width="100%" onClick={listen} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============= HERO: DAWN =============

/** First to wake, first on the sill. */
const ORDER = [...BIRDS].sort((a, b) => a.wakes - b.wakes);

function DawnHero({singer, go}: HeroProps) {
  const [minute, setMinute] = useState(68);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  /** 0 at half past four, 1 at seven. */
  const light = minute / 150;
  const awake = ORDER.filter(bird => bird.wakes <= minute);
  const clock = DAWN_START + minute;
  const time = \`\${Math.floor(clock / 60)}:\${String(clock % 60).padStart(2, '0')}\`;

  const submit = () => {
    const value = email.trim();
    if (!EMAIL.test(value)) return setError(value === '' ? 'Type your email address first' : 'Check the part after @');
    setSent(value);
  };

  return (
    <section aria-label="Dawn hero" {...stylex.props(s.hero, s.dawn)}>
      <img src={photo('catalog/life-cabin-retreat.webp')} alt="A lit cabin beside a stream in a misty forest, before sunrise" style={{filter: \`brightness(\${(0.42 + light * 0.86).toFixed(2)}) saturate(\${(0.7 + light * 0.4).toFixed(2)})\`}} {...stylex.props(s.image, s.dawnImage)} />
      <div style={{position: 'absolute', inset: 0, opacity: light * 0.62, mixBlendMode: 'soft-light', backgroundImage: 'linear-gradient(to bottom, #FFC98A, #FFF1D2)'}} />
      <div {...stylex.props(s.shade)} />
      <div {...stylex.props(s.wrap, s.dawnText)} style={{colorScheme: 'dark', '--color-error-muted': '#4A1624'} as CSSProperties}>
        <h2 {...stylex.props(s.h, s.dawnTitle)}>Birds get up in order</h2>
        <p {...stylex.props(s.lede, s.dawnLede)}>Blackbirds first, finches last. Tell us your favourite and we will wake you when it does.</p>
        {sent === null ? (
          <form
            noValidate
            {...stylex.props(s.form)}
            onSubmit={event => {
              event.preventDefault();
              submit();
            }}>
            <div {...stylex.props(s.grow)}>
              <TextInput
                label="Email address"
                isLabelHidden
                type="email"
                autoComplete="email"
                size="lg"
                width="100%"
                placeholder="you@example.com"
                value={email}
                status={error === null ? undefined : {type: 'error', message: error}}
                onChange={value => {
                  setEmail(value);
                  setError(null);
                }}
              />
            </div>
            <Button type="submit" label="Wake me" variant="primary" size="lg" xstyle={s.fixed} />
          </form>
        ) : (
          <div role="status" {...stylex.props(s.sent)}>
            <Icon icon={CheckIcon} size="sm" color="inherit" />
            <span>We will write to {sent}</span>
            <Button label="Change" variant="ghost" size="sm" onClick={() => setSent(null)} />
          </div>
        )}
      </div>
      <div {...stylex.props(s.wrap, s.sill)}>
        {ORDER.map(bird => {
          const isAsleep = bird.wakes > minute;
          return (
            <button key={bird.id} type="button" disabled={isAsleep} aria-hidden={isAsleep} aria-label={\`Hear the \${bird.name.toLowerCase()}\`} onClick={() => singer.sing(bird.id)} {...stylex.props(s.birdButton, s.sillSmall, s.sleeper, isAsleep && s.asleep)}>
              <Bird bird={bird} isSinging={singer.isSinging && singer.bird.id === bird.id} />
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.dial)}>
        <div {...stylex.props(s.wrap, s.dialGrid)}>
          <span {...stylex.props(s.time)}>{time}</span>
          <Slider label="Time" isLabelHidden min={0} max={150} step={2} value={minute} onChange={setMinute} formatValue={value => \`\${Math.floor((DAWN_START + value) / 60)}:\${String((DAWN_START + value) % 60).padStart(2, '0')}\`} />
          <div aria-label="Singing now" role="group" {...stylex.props(s.awake)}>
            {awake.map(bird => (
              <button key={bird.id} type="button" onClick={() => singer.sing(bird.id)} {...stylex.props(s.birdButton, s.chip, singer.isSinging && singer.bird.id === bird.id && s.chipOn)}>{bird.name}</button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ============= HERO: LETTERS =============

interface Perched {
  id: BirdId;
  left: string;
  top: string;
  width: string;
}
/** Phones break the word in two, so the letters stay the size of the screen. */
const PHONE_LINES: {text: string; box: string; size: number; length: number; x: number; y: number; birds: Perched[]}[] = [
  {text: 'Lis', box: '0 0 358 206', size: 272, length: 376, x: -11, y: 202, birds: [{id: 'blackbird', left: '14%', top: '6%', width: '32%'}, {id: 'wren', left: '53%', top: '1%', width: '28%'}, {id: 'goldfinch', left: '82%', top: '29%', width: '30%'}]},
  {text: 'ten', box: '0 0 358 196', size: 252, length: 370, x: -4, y: 190, birds: [{id: 'robin', left: '47%', top: '30%', width: '32%'}, {id: 'bluetit', left: '85%', top: '30%', width: '30%'}]},
];
const ON_WORD: Perched[] = [
  {id: 'blackbird', left: '3.700%', top: '6%', width: '15%'},
  {id: 'wren', left: '23.100%', top: '0%', width: '13%'},
  {id: 'goldfinch', left: '37.200%', top: '29%', width: '14.500%'},
  {id: 'robin', left: '70.400%', top: '29%', width: '15%'},
  {id: 'bluetit', left: '92%', top: '29%', width: '14%'},
];

function PerchedBirds({birds, singer}: {birds: Perched[]; singer: Singer}) {
  return birds.map(({id, left, top, width}) => (
    <div key={id} {...stylex.props(s.onWord(left, top, width))}>
      <button type="button" aria-label={\`Hear the \${BIRD[id].name.toLowerCase()}\`} onClick={() => singer.sing(id)} {...stylex.props(s.birdButton, s.wordBird)}>
        <Bird bird={BIRD[id]} isSinging={singer.isSinging && singer.bird.id === id} />
      </button>
    </div>
  ));
}

function LettersHero({singer, go}: HeroProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  return (
    <section aria-label="Letters hero" {...stylex.props(s.hero, s.letters)}>
      <h2 aria-label="Listen" {...stylex.props(s.wrap, s.h)}>
        {isPhone ? (
          PHONE_LINES.map(line => (
            <span key={line.text} {...stylex.props(s.word, s.wordLine)}>
              <svg viewBox={line.box} aria-hidden="true" {...stylex.props(s.wordArt)}>
                <text x={line.x} y={line.y} textLength={line.length} lengthAdjust="spacingAndGlyphs" fontSize={line.size} fontWeight="800" fill="currentColor">{line.text}</text>
              </svg>
              <PerchedBirds birds={line.birds} singer={singer} />
            </span>
          ))
        ) : (
          <span {...stylex.props(s.word)}>
            <svg viewBox="0 0 1280 392" aria-hidden="true" {...stylex.props(s.wordArt)}>
              <text x="-22" y="386" textLength="1316" lengthAdjust="spacingAndGlyphs" fontSize="520" fontWeight="800" fill="currentColor">Listen</text>
            </svg>
            <PerchedBirds birds={ON_WORD} singer={singer} />
          </span>
        )}
      </h2>
      <div {...stylex.props(s.wrap, s.lettersFoot)}>
        <p {...stylex.props(s.lede)}>There are about thirty birds in your street. Perch knows all of them by voice.</p>
        <div aria-live="polite" {...stylex.props(s.lettersSong)}>
          <Song bird={singer.bird} plays={singer.plays} isSinging={singer.isSinging} height={60} />
          <span>{singer.bird.name}. {singer.bird.says}</span>
        </div>
        <Button label="Get Perch" variant="primary" size="lg" onClick={() => go('The download page')} />
      </div>
    </section>
  );
}

// ============= PAGE =============

const HERO = {rooms: RoomsHero, wire: WireHero, phone: PhoneHero, dawn: DawnHero, letters: LettersHero};

function Showcase() {
  const toast = useToast();
  const singer = useSinger();
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [active, setActive] = useState<HeroId>('rooms');
  const Hero = HERO[active];
  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider={false}>
            <div {...stylex.props(s.bar)}>
              <h1 {...stylex.props(s.brand)}><Logo />Perch</h1>
              {isPhone ? (
                <Selector label="Hero" isLabelHidden width={132} options={HEROES.map(item => ({value: item.id, label: item.name}))} value={active} onChange={value => setActive(value as HeroId)} />
              ) : (
                <SegmentedControl label="Hero" value={active} onChange={value => setActive(value as HeroId)}>
                  {HEROES.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.name} />)}
                </SegmentedControl>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <Hero key={active} singer={singer} go={place => toast({body: \`\${place} would open here\`, uniqueID: 'go', collisionBehavior: 'overwrite'})} />
          </LayoutContent>
        }
      />
    </div>
  );
}

export default function MarketingHeroShowcase() {
  return (
    <ToastViewport position="bottomStart">
      <Showcase />
    </ToastViewport>
  );
}
`;export{e as default};