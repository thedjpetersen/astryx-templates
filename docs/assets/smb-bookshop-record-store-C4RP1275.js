var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Independent Bookshop & Listening Room — the site for Side Two, which sells
 * books at the front and plays records at the back.
 *
 * Frame: one scrolling page. The front room | red wall with the staff-picks
 * shelf | the month of
 * readings and vinyl nights | special orders | visit | footer.
 *
 * The shelf is the homepage. Every spine is a button: pull one out and it turns
 * to face you, and the card beside it changes to the handwriting of whoever
 * picked it. In the listening room you save a chair and you are drawn in it.
 *
 * Responsive contract:
 * - >=1000px: shelf beside the card, calendar beside the room.
 * - 641-999px: one column.
 * - <=640px: each shelf scrolls sideways, links move to a menu.
 *
 * Container policy: one paper card, one paper slip. Nothing else is boxed.
 *
 * Fixture policy: invented titles and people, one fixed month (May 2027).
 * Covers are drawn from a color pair and a motif.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {BookOpenIcon, CheckIcon, Disc3Icon, MenuIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

type Mood = 'rain' | 'awake' | 'train' | 'loud';
const MOODS: {id: Mood; label: string}[] = [
  {id: 'rain', label: 'It is raining'},
  {id: 'awake', label: 'I cannot sleep'},
  {id: 'train', label: 'On a train'},
  {id: 'loud', label: 'Dancing in the kitchen'},
];

type Motif = 'sea' | 'moon' | 'house' | 'hill' | 'fish' | 'stairs' | 'rings' | 'leaf' | 'rays' | 'cup';
interface Pick {
  id: string;
  kind: 'fiction' | 'true' | 'record';
  title: string;
  /** The title as it breaks on the cover. */
  lines: string[];
  by: string;
  price: number;
  moods: Mood[];
  who: string;
  note: string;
  paint: string;
  ink: string;
  motif: Motif;
  tall: number;
  wide: number;
}
const PICKS: Pick[] = [
  {id: 'tide', kind: 'fiction', title: 'The Tide Clerk', lines: ['The Tide', 'Clerk'], by: 'Marguerite Oyelaran', price: 18, moods: ['rain', 'train'], who: 'Bea', note: 'A woman writes down the tide every day for forty years, and one day it is wrong. I missed my stop.', paint: '#1F6F78', ink: '#FCEFD2', motif: 'sea', tall: 212, wide: 48},
  {id: 'ants', kind: 'true', title: 'What Ants Know', lines: ['What', 'Ants', 'Know'], by: 'Dr. Pilar Quist', price: 21, moods: ['awake'], who: 'Theo', note: 'I have told eleven people about the chapter on funerals. You will be the twelfth.', paint: '#F2B632', ink: '#2B1B0E', motif: 'hill', tall: 192, wide: 38},
  {id: 'slow', kind: 'record', title: 'Slow Elevator', lines: ['Slow', 'Elevator'], by: 'The Ida Marsh Trio', price: 27, moods: ['rain', 'awake'], who: 'Lou', note: 'Side two, last track. Turn the lamp off first. That is all I will say.', paint: '#2B3A67', ink: '#F6D9C2', motif: 'moon', tall: 184, wide: 184},
  {id: 'north', kind: 'fiction', title: 'North of the Bakery', lines: ['North', 'of the', 'Bakery'], by: 'Sam Lindqvist', price: 17, moods: ['train'], who: 'Bea', note: 'Two brothers stop speaking over a bread oven. It is funnier than that sounds, and then it is not.', paint: '#F4E9D8', ink: '#A5301F', motif: 'house', tall: 218, wide: 34},
  {id: 'swim', kind: 'fiction', title: 'Swimming at Night', lines: ['Swimming', 'at Night'], by: 'Noor Halabi', price: 19, moods: ['awake', 'rain'], who: 'Theo', note: 'Short chapters. You will say “one more” until it is three in the morning.', paint: '#3B2A5A', ink: '#A7E3D4', motif: 'fish', tall: 200, wide: 44},
  {id: 'hot', kind: 'record', title: 'Hot Lunch', lines: ['Hot', 'Lunch'], by: 'Delroy & the Counter Service', price: 24, moods: ['loud'], who: 'Lou', note: 'My neighbor knocked to complain, then stayed. Buy it before Saturday.', paint: '#FF8A3C', ink: '#3A1206', motif: 'rays', tall: 184, wide: 184},
  {id: 'stairs', kind: 'true', title: 'A Short History of Stairs', lines: ['A Short', 'History', 'of Stairs'], by: 'Constance Bell', price: 24, moods: ['train', 'awake'], who: 'Theo', note: 'I thought it was a joke when it came in. I have now looked at every staircase I own.', paint: '#D9D3F0', ink: '#2A2350', motif: 'stairs', tall: 224, wide: 42},
  {id: 'fern', kind: 'true', title: 'Fern Fever', lines: ['Fern', 'Fever'], by: 'Hugh Tamsin', price: 20, moods: ['rain'], who: 'Bea', note: 'People really did fall off cliffs for these. Read it next to a plant and be kinder to it.', paint: '#2F6B3F', ink: '#E9F4C7', motif: 'leaf', tall: 204, wide: 40},
  {id: 'orbit', kind: 'record', title: 'Orbit, Orbit', lines: ['Orbit,', 'Orbit'], by: 'Yuna Seo', price: 29, moods: ['train', 'awake'], who: 'Lou', note: 'All synthesizers and one very sad trumpet. Made for looking out of windows.', paint: '#E7447B', ink: '#FFF3E6', motif: 'rings', tall: 184, wide: 184},
  {id: 'cups', kind: 'fiction', title: 'Eleven Cups', lines: ['Eleven', 'Cups'], by: 'Ana-Lucía Ferro', price: 16, moods: ['rain', 'train'], who: 'Bea', note: 'One cafe, one morning, eleven strangers. Number seven broke my heart.', paint: '#B7D3E6', ink: '#3E1F14', motif: 'cup', tall: 188, wide: 36},
  {id: 'loudest', kind: 'true', title: 'The Loudest Room', lines: ['The', 'Loudest', 'Room'], by: 'Ray Castellane', price: 22, moods: ['loud'], who: 'Lou', note: 'Forty years of one tiny club, told by the man who swept it. Play something while you read.', paint: '#161616', ink: '#FF7A59', motif: 'rays', tall: 220, wide: 48},
  {id: 'honey', kind: 'record', title: 'Honey Tax', lines: ['Honey', 'Tax'], by: 'Etta Brown Jr.', price: 26, moods: ['loud', 'rain'], who: 'Theo', note: 'It is a soul record about filing your taxes. I promise it is a love song by the end.', paint: '#F6C65B', ink: '#7A1F2B', motif: 'sea', tall: 184, wide: 184},
  {id: 'goat', kind: 'fiction', title: 'My Uncle, the Goat', lines: ['My Uncle,', 'the Goat'], by: 'Ferran Puig', price: 15, moods: ['loud', 'train'], who: 'Theo', note: 'He is not a metaphor. He is a goat. I laughed on the bus and somebody moved.', paint: '#EF5B3A', ink: '#FFF1DA', motif: 'hill', tall: 196, wide: 40},
];

interface Night {
  day: number;
  kind: 'reading' | 'vinyl';
  title: string;
  text: string;
  time: string;
  taken: number;
}
const SEATS = 24;
const NIGHTS: Night[] = [
  {day: 5, kind: 'reading', title: 'Noor Halabi reads in the dark', text: 'The night swimming chapter, by one lamp. Questions after, wine during.', time: 'Wednesday at 7', taken: 17},
  {day: 8, kind: 'vinyl', title: 'Bring one record', text: 'You put on one song and say one sentence about it. No skipping other people’s.', time: 'Saturday at 8', taken: 13},
  {day: 13, kind: 'reading', title: 'Constance Bell on stairs', text: 'She has slides. She has a small model staircase. We cannot wait.', time: 'Thursday at 7', taken: 8},
  {day: 16, kind: 'vinyl', title: 'Quiet Sunday', text: 'Lou plays Slow Elevator twice, start to finish. Nobody talks. There is tea.', time: 'Sunday at 4', taken: 20},
  {day: 21, kind: 'vinyl', title: 'Kitchen dancing, in a shop', text: 'We push the tables back. Hot Lunch at a volume the bakery next door has agreed to.', time: 'Friday at 9', taken: 11},
  {day: 27, kind: 'reading', title: 'Poems, badly', text: 'Read somebody else’s poem out loud. You are not allowed to be good at it.', time: 'Thursday at 7', taken: 5},
];
const nightOf = (day: number) => NIGHTS.find(night => night.day === day) ?? NIGHTS[0];

const HOURS = [
  {day: 'Monday to Thursday', open: '10 to 7'},
  {day: 'Friday and Saturday', open: '10 to 9'},
  {day: 'Sunday', open: '11 to 6, quietly'},
];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#B8291B, #FF9C88)',
  '--color-text-accent': 'light-dark(#B8291B, #FFA593)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B0A04)',
  '--color-accent-muted': 'light-dark(rgba(184, 41, 27, 0.1), rgba(255, 156, 136, 0.17))',
  '--color-neutral': 'light-dark(rgba(35, 22, 20, 0.08), rgba(255, 240, 234, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #171110)',
  '--color-background-surface': 'light-dark(#FFFFFF, #241B19)',
  '--color-background-card': 'light-dark(#FFFFFF, #241B19)',
  '--color-background-popover': 'light-dark(#FFFFFF, #241B19)',
  '--color-text-primary': 'light-dark(#231614, #FBEFEA)',
  '--color-text-secondary': 'light-dark(#6A5653, #C2ADA8)',
  '--color-border': 'light-dark(rgba(35, 22, 20, 0.18), rgba(255, 240, 234, 0.19))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--s2-wall': 'light-dark(#C5301F, #521510)',
  '--s2-wall-deep': 'light-dark(#A32415, #3E0F0B)',
  '--s2-on-wall': 'light-dark(#FFF6EA, #FFE9DD)',
  '--s2-wood': 'light-dark(#E8B878, #9A6B3D)',
  '--s2-wood-deep': 'light-dark(#C48F4E, #6F4926)',
  '--s2-paper': 'light-dark(#FFFBEF, #F3E9D3)',
  '--s2-room': 'light-dark(#F7D9C6, #2E1A17)',
  '--s2-floor': 'light-dark(#C98A57, #573522)',
  '--s2-chair': 'light-dark(#8A5B3B, #83593C)',
} as CSSProperties;
/** On the red wall the main button is cream. */
const onWall = {'--color-accent': 'light-dark(#FFF1DC, #FFE3CF)', '--color-on-accent': '#4A120B', '--color-neutral': 'rgba(64, 10, 4, 0.3)', '--color-background-popover': 'light-dark(#7E1C10, #3E0F0B)', '--color-text-primary': 'var(--s2-on-wall)', '--color-text-secondary': 'var(--s2-on-wall)', '--color-background-surface': 'light-dark(#FFF6EA, #FFE9DD)', '--color-background-card': 'light-dark(#FFF6EA, #FFE9DD)'} as CSSProperties;
/** Paper is paper at night too. */
const onPaper = {'--color-accent': '#B8291B', '--color-text-accent': '#B8291B', '--color-on-accent': '#FFFFFF', '--color-text-primary': '#2A1A17', '--color-text-secondary': '#6A5653'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SLAB = 'Rockwell, "Rockwell Nova", "Roboto Slab", "American Typewriter", "Bitstream Charter", Georgia, serif';
const HAND = '"Bradley Hand", "Segoe Print", "Ink Free", "Marker Felt", "Comic Neue", cursive';

const spin = stylex.keyframes({from: {transform: 'rotate(0deg)'}, to: {transform: 'rotate(360deg)'}});
const sit = stylex.keyframes({from: {transform: 'translateY(26px)', opacity: 0}, to: {transform: 'translateY(0)', opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'}, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1280, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  section: {paddingBlockStart: {default: 112, [PHONE]: 72}, scrollMarginTop: 0},
  h2: {margin: 0, color: 'inherit', fontFamily: SLAB, fontSize: {default: 52, [PHONE]: 36}, lineHeight: 1.08, fontWeight: 700, letterSpacing: '-0.04em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 520, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  tall: {height: 48, paddingInline: 24, fontSize: 17},
  field: {height: 46},
  seg: {height: {default: 32, [PHONE]: 44}},
  segs: {height: {default: 46, [PHONE]: 48}, width: {default: 420, [PHONE]: '100%'}},
  square: {width: 44, height: 44, borderRadius: 22},

  // ---- the front room ----
  front: {position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: {default: 'clamp(400px, 34vw, 600px)', [PHONE]: 380}, overflow: 'hidden', backgroundColor: '#1C0D08'},
  frontPhoto: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: {default: '50% 74%', [PHONE]: '88% 50%'}},
  frontShade: {position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(180deg, rgba(24, 10, 6, 0.8) 0%, rgba(24, 10, 6, 0.7) 15%, rgba(24, 10, 6, 0) 40%), linear-gradient(0deg, rgba(24, 10, 6, 0.88) 0%, rgba(24, 10, 6, 0.66) 26%, rgba(24, 10, 6, 0) 58%)', pointerEvents: 'none'},
  over: {position: 'relative', width: '100%'},

  // ---- the shelf ----
  wall: {backgroundColor: 'var(--s2-wall)', color: 'var(--s2-on-wall)', paddingBlockEnd: {default: 56, [PHONE]: 36}},
  bar: {display: 'flex', alignItems: 'center', gap: 4, height: {default: 76, [PHONE]: 64}},
  brand: {display: 'flex', alignItems: 'center', gap: 11, marginInlineEnd: 'auto', whiteSpace: 'nowrap', fontFamily: SLAB, fontSize: 23, fontWeight: 700, letterSpacing: '-0.035em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2},
  link: {height: 44, fontSize: 16, color: 'var(--s2-on-wall)'},
  h1: {margin: 0, marginBlockEnd: {default: 30, [PHONE]: 22}, color: 'inherit', fontFamily: SLAB, fontSize: {default: 'clamp(50px, 5.7vw, 82px)', [PHONE]: 41}, lineHeight: 1, fontWeight: 700, letterSpacing: '-0.055em', maxWidth: 1080, textWrap: 'balance'},
  filters: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, rowGap: 14, marginBlockStart: {default: 26, [PHONE]: 20}},
  moods: {display: 'flex', flexWrap: 'wrap', gap: 8},
  mood: {
    height: 44,
    paddingInline: 16,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--s2-on-wall)',
    borderRadius: 22,
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 244, 232, 0.14)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 550,
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--s2-on-wall)',
    outlineOffset: 2,
  },
  moodOn: {backgroundColor: {default: 'var(--s2-on-wall)', ':hover': 'var(--s2-on-wall)'}, color: '#4A120B'},
  display: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 350px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 30, alignItems: 'end', marginBlockStart: {default: 30, [PHONE]: 24}},
  shelves: {display: 'grid', gap: 22, minWidth: 0},
  shelf: {minWidth: 0, marginInline: {default: 0, [PHONE]: -20}},
  row: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 240, paddingInline: {default: 14, [PHONE]: 20}, overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'none'},
  board: {height: 18, borderRadius: {default: 3, [PHONE]: 0}, backgroundColor: 'var(--s2-wood)', boxShadow: 'inset 0 -6px 0 var(--s2-wood-deep), 0 14px 18px -8px rgba(40, 6, 0, 0.5)'},
  spine: {
    position: 'relative',
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: '3px 3px 0 0',
    overflow: 'hidden',
    fontFamily: 'inherit',
    cursor: 'pointer',
    transitionProperty: 'width, transform',
    transitionDuration: {default: '360ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
    transform: {default: 'none', ':hover': 'translateY(-6px)'},
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--s2-on-wall)',
    outlineOffset: -3,
  },
  spineOn: {transform: {default: 'translateY(-10px)', ':hover': 'translateY(-10px)'}, boxShadow: '0 14px 22px -6px rgba(30, 4, 0, 0.6)'},
  spineShade: {position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(90deg, rgba(0,0,0,0.24), rgba(255,255,255,0.16) 18%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.2))', pointerEvents: 'none'},
  spineText: {position: 'absolute', top: 16, bottom: 10, left: 0, right: 0, display: 'flex', alignItems: 'center', writingMode: 'vertical-rl', fontFamily: SLAB, fontSize: 16, lineHeight: '18px', fontWeight: 600, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  cover: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 0, height: '100%', width: 'auto'},
  knick: {display: 'block', flexShrink: 0, width: 'auto', height: 176, marginInlineStart: 'auto', paddingInlineStart: 16},
  nothing: {alignSelf: 'center', margin: 0, fontSize: 19},
  card: {position: 'relative', display: 'grid', gap: 14, paddingBlock: 26, paddingInline: 26, backgroundColor: 'var(--s2-paper)', backgroundImage: 'linear-gradient(180deg, transparent 0, transparent 31px, rgba(60, 90, 150, 0.16) 31px, rgba(60, 90, 150, 0.16) 32px)', backgroundSize: '100% 32px', color: '#2A1A17', boxShadow: '0 24px 40px -18px rgba(30, 4, 0, 0.65)', transform: {default: 'rotate(1.2deg)', [PHONE]: 'none'}},
  cardTitle: {fontFamily: SLAB, fontSize: 24, lineHeight: '29px', fontWeight: 700, letterSpacing: '-0.035em'},
  cardNote: {margin: 0, minHeight: {default: 160, [PHONE]: 0}, fontFamily: HAND, fontSize: 21, lineHeight: '32px', textWrap: 'pretty'},
  cardWho: {fontFamily: HAND, fontSize: 21, lineHeight: '26px', color: '#B8291B'},
  cardFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},

  // ---- the month ----
  month: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 4fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 36, marginBlockStart: {default: 44, [PHONE]: 28}, alignItems: 'start'},
  cal: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: 4, justifyItems: 'center', textAlign: 'center'},
  calHead: {gridColumn: '1 / -1', justifySelf: 'start', marginBlockEnd: 12, fontFamily: SLAB, fontSize: 25, fontWeight: 700, letterSpacing: '-0.03em'},
  calWeek: {color: 'var(--color-text-secondary)', fontSize: 16, marginBlockEnd: 6},
  calDay: {display: 'grid', placeItems: 'center', width: 46, height: 46, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  calNight: {
    padding: 0,
    borderWidth: 0,
    borderRadius: 23,
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-neutral)'},
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 750,
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  calVinyl: {borderRadius: 12},
  calOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  key: {display: 'flex', flexWrap: 'wrap', columnGap: 22, rowGap: 6, marginBlockStart: 18, color: 'var(--color-text-secondary)', fontSize: 16},
  keyItem: {display: 'inline-flex', alignItems: 'center', gap: 8},
  keyDot: {width: 16, height: 16, borderRadius: 8, backgroundColor: 'var(--color-accent)'},
  keySquare: {borderRadius: 4},
  roomArt: {display: 'block', width: '100%', height: 'auto', borderRadius: 14, backgroundColor: 'var(--s2-room)'},
  disc: {transformBox: 'fill-box', transformOrigin: 'center', animationName: {default: spin, [REDUCED]: 'none'}, animationDuration: '1.800s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  sitting: {animationName: {default: sit, [REDUCED]: 'none'}, animationDuration: '420ms', animationTimingFunction: 'cubic-bezier(0.2, 1.2, 0.4, 1)'},
  night: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 18, alignItems: 'end', marginBlockStart: 22},
  nightTitle: {marginBlockStart: 2, fontFamily: SLAB, fontSize: {default: 32, [PHONE]: 27}, lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.035em', textWrap: 'balance'},
  nightText: {margin: 0, marginBlockStart: 8, fontSize: 17, lineHeight: '26px', maxWidth: 480, textWrap: 'pretty'},
  save: {display: 'grid', gap: 12, justifyItems: {default: 'end', [PHONE]: 'start'}},
  step: {display: 'inline-flex', alignItems: 'center', gap: 8},
  stepNum: {minWidth: 76, textAlign: 'center', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},

  // ---- special orders ----
  order: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 480px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 36, alignItems: 'center'},
  form: {display: 'grid', gap: 16, marginBlockStart: 28, maxWidth: 520, justifyItems: 'start'},
  full: {width: '100%'},
  slipBack: {display: 'grid', placeItems: 'center', paddingBlock: {default: 56, [PHONE]: 32}, paddingInline: {default: 40, [PHONE]: 18}, borderRadius: 14, backgroundColor: 'var(--s2-wall)'},
  slip: {position: 'relative', width: '100%', maxWidth: 360, paddingBlock: 26, paddingInline: 26, backgroundColor: 'var(--s2-paper)', color: '#2A1A17', boxShadow: '0 24px 40px -18px rgba(30, 4, 0, 0.65)', transform: 'rotate(-1.5deg)'},
  slipHead: {display: 'flex', justifyContent: 'space-between', paddingBlockEnd: 12, borderBlockEndWidth: 2, borderBlockEndStyle: 'solid', borderBlockEndColor: '#2A1A17', fontFamily: SLAB, fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em'},
  slipLine: {paddingBlock: 9, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'rgba(42, 26, 23, 0.25)'},
  slipLabel: {color: '#6A5653', fontSize: 15, lineHeight: '20px'},
  slipInk: {minHeight: 30, fontFamily: HAND, fontSize: 23, lineHeight: '30px', color: '#1F3D8A', overflowWrap: 'anywhere'},
  stamp: {position: 'absolute', insetInlineEnd: 18, insetBlockEnd: 74, paddingBlock: 6, paddingInline: 14, borderWidth: 3, borderStyle: 'solid', borderColor: '#B8291B', borderRadius: 6, color: '#B8291B', fontFamily: SLAB, fontSize: 24, lineHeight: '30px', fontWeight: 700, transform: 'rotate(-11deg)'},

  // ---- visit ----
  visit: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 24},
  hours: {margin: 0},
  hour: {display: 'flex', justifyContent: 'space-between', gap: 20, paddingBlock: 13, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 18},
  dd: {margin: 0, textAlign: 'end'},
  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14, paddingBlockStart: {default: 88, [PHONE]: 60}, paddingBlockEnd: 40, color: 'var(--color-text-secondary)'},
});

/** The photograph this page is built around. */
const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-bookshop-record-store.webp\`;

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ============= COVERS =============

/** Drawn in a box 120 wide, centered on 0, sitting on y 0. */
const MOTIFS: Record<Motif, (ink: string) => ReactNode> = {
  sea: ink => (
    <g stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round">
      <circle cy="-62" r="17" fill={ink} stroke="none" />
      <path d="M-48-32q12-11 24 0t24 0 24 0 24 0M-48-17q12-11 24 0t24 0 24 0 24 0M-48-2q12-11 24 0t24 0 24 0 24 0" />
    </g>
  ),
  moon: ink => (
    <g fill={ink}>
      <path d="M14-88a42 42 0 1 0 28 62A34 34 0 1 1 14-88Z" />
      <circle cx="38" cy="-74" r="4" />
      <circle cx="-44" cy="-80" r="3" />
      <circle cx="52" cy="-48" r="3" />
    </g>
  ),
  house: ink => (
    <g fill={ink}>
      <path d="M-44 0v-44L0-82l44 38V0H12v-28h-24V0Z" />
      <path d="M20-84h12v26l-12-10Z" />
    </g>
  ),
  hill: ink => (
    <g fill={ink}>
      <path d="M-56 0c10-50 34-74 56-74S46-50 56 0Z" />
      <circle cx="34" cy="-88" r="6" />
      <circle cx="18" cy="-96" r="4" />
      <circle cx="48" cy="-74" r="4" />
    </g>
  ),
  fish: ink => (
    <g fill={ink}>
      <path d="M-46-30c20-26 52-26 70 0 6-6 14-12 24-14-4 10-4 18 0 28-10-2-18-8-24-14-18 26-50 26-70 0Z" />
      <path d="M-30-74c12-14 30-14 40 0 4-4 8-7 14-8-2 6-2 10 0 16-6-1-10-4-14-8-10 14-28 14-40 0Z" opacity="0.6" />
    </g>
  ),
  stairs: ink => <path d="M-50 0v-16h20v-18h20v-18h20v-18h20v-18h20V0Z" fill={ink} />,
  rings: ink => (
    <g fill="none" stroke={ink} strokeWidth="5">
      <circle cy="-46" r="12" fill={ink} />
      <ellipse cy="-46" rx="48" ry="17" transform="rotate(-24 0 -46)" />
      <ellipse cy="-46" rx="48" ry="17" transform="rotate(34 0 -46)" />
    </g>
  ),
  leaf: ink => (
    <g stroke={ink} strokeWidth="6" strokeLinecap="round" fill="none">
      <path d="M0 0v-96M0-16l-30-14M0-16l30-14M0-38l-26-13M0-38l26-13M0-60l-20-11M0-60l20-11M0-80l-12-8M0-80l12-8" />
    </g>
  ),
  rays: ink => (
    <g stroke={ink} strokeWidth="6" strokeLinecap="round">
      <path d="M0-14v-74M-16-16l-28-62M16-16l28-62M-28-10l-34-34M28-10l34-34" />
      <path d="M-20 0a20 20 0 0 1 40 0Z" fill={ink} stroke="none" />
    </g>
  ),
  cup: ink => (
    <g>
      <path d="M-34-46h60l-6 40c-1 4-3 6-8 6h-32c-5 0-7-2-8-6Z" fill={ink} />
      <path d="M26-40c22 0 20 28-4 28M-18-60c-6-10 6-14 0-26M4-60c-6-10 6-14 0-26" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
    </g>
  ),
};

function Cover({pick}: {pick: Pick}) {
  const isRecord = pick.kind === 'record';
  const wide = isRecord ? 184 : Math.round(pick.tall * 0.68);
  const size = isRecord ? 27 : 23;
  return (
    <svg viewBox={\`0 0 \${wide} \${pick.tall}\`} aria-hidden {...stylex.props(s.cover)}>
      <rect width={wide} height={pick.tall} fill={pick.paint} />
      {pick.lines.map((line, i) => (
        <text key={line} x="13" y={size + 7 + i * (size - 1)} fontFamily={SLAB} fontSize={size} fontWeight="700" letterSpacing="-1" fill={pick.ink}>
          {line}
        </text>
      ))}
      <g transform={\`translate(\${wide / 2} \${pick.tall - 34}) scale(\${isRecord ? 0.95 : 0.84})\`}>{MOTIFS[pick.motif](pick.ink)}</g>
      <text x="13" y={pick.tall - 11} fontSize="11.500" fontWeight="600" fill={pick.ink}>
        {pick.by}
      </text>
      {isRecord ? <path d={\`M\${wide - 4} 0v\${pick.tall}\`} stroke="#000000" strokeWidth="2" opacity="0.18" /> : <path d={\`M7 0v\${pick.tall}\`} stroke="#000000" strokeWidth="3" opacity="0.13" />}
    </svg>
  );
}

// ============= THE SHELF =============

/** What holds the books up at the end of each shelf. */
function Knick({isLamp}: {isLamp: boolean}) {
  if (isLamp) {
    return (
      <svg viewBox="0 0 92 176" aria-hidden {...stylex.props(s.knick)}>
        <circle cx="46" cy="76" r="46" fill="#FFE9B0" opacity="0.3" />
        <path d="M46 66v92" stroke="#2B1B12" strokeWidth="6" />
        <path d="M20 160h52a6 6 0 0 1 6 6v10H14v-10a6 6 0 0 1 6-6Z" fill="#2B1B12" />
        <path d="M24 14h44l22 58H2Z" fill="#F2B632" />
        <path d="M24 14h16L20 72H2Z" fill="#FFFFFF" opacity="0.3" />
        <path d="M66 72v26" stroke="#2B1B12" strokeWidth="2.500" />
        <circle cx="66" cy="101" r="4" fill="#2B1B12" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 176" aria-hidden {...stylex.props(s.knick)}>
      <path d="M4 152h104v24H4Z" fill="#1F6F78" />
      <path d="M12 130h92v22H12Z" fill="#F4E9D8" />
      <path d="M12 134h92M12 148h92" stroke="#1F6F78" strokeWidth="2" opacity="0.5" />
      <path d="M22 98h50l-5 26c-1 4-3 6-7 6H34c-4 0-6-2-7-6Z" fill="#FFF6EA" />
      <path d="M72 104c18 0 16 20-3 20" stroke="#FFF6EA" strokeWidth="5" fill="none" />
      <path d="M40 90c-6-10 6-14 0-26M54 90c-6-10 6-14 0-26" stroke="#FFF6EA" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.7" />
      <path d="M130 124h56l-6 52h-44Z" fill="#F2B632" />
      <path d="M158 124C140 90 122 86 116 66c22 2 36 20 42 58ZM158 124c2-40-6-58 4-84 16 22 12 50-4 84ZM158 124c8-30 22-44 40-46-4 22-20 32-40 46Z" fill="#2F6B3F" />
      <path d="M158 122c0-30 2-50 4-70" stroke="#E9F4C7" strokeWidth="2.500" fill="none" opacity="0.7" />
    </svg>
  );
}

function StaffPicks() {
  const [kind, setKind] = useState('all');
  const [moods, setMoods] = useState<Mood[]>([]);
  const [pickId, setPickId] = useState('tide');
  const [held, setHeld] = useState<string[]>([]);
  const shown = PICKS.filter(item => (kind === 'all' || item.kind === kind) && (moods.length === 0 || moods.some(mood => item.moods.includes(mood))));
  const pick = shown.find(item => item.id === pickId) ?? shown[0] ?? null;
  const openId = pick?.id ?? '';
  const half = Math.ceil(shown.length / 2);
  const isHeld = held.includes(openId);
  return (
    <>
      <div {...stylex.props(s.filters)}>
        <SegmentedControl label="Kind" size="lg" layout="fill" value={kind} onChange={setKind} xstyle={s.segs} style={{'--color-text-primary': '#4A120B'} as CSSProperties}>
          <SegmentedControlItem xstyle={s.seg} value="all" label="All" />
          <SegmentedControlItem xstyle={s.seg} value="fiction" label="Fiction" />
          <SegmentedControlItem xstyle={s.seg} value="true" label="True" />
          <SegmentedControlItem xstyle={s.seg} value="record" label="Vinyl" />
        </SegmentedControl>
        <div role="group" aria-label="Mood" {...stylex.props(s.moods)}>
          {MOODS.map(mood => {
            const isOn = moods.includes(mood.id);
            return (
              <button key={mood.id} type="button" aria-pressed={isOn} onClick={() => setMoods(now => (isOn ? now.filter(id => id !== mood.id) : [...now, mood.id]))} {...stylex.props(s.mood, isOn && s.moodOn)}>
                {mood.label}
              </button>
            );
          })}
        </div>
      </div>
      <div {...stylex.props(s.display)}>
        <div {...stylex.props(s.shelves)}>
          {[shown.slice(0, half), shown.slice(half)].map((row, i) => (
            <div key={i} {...stylex.props(s.shelf)}>
              <div data-scroll {...stylex.props(s.row)}>
                {row.length === 0 && <p {...stylex.props(s.nothing)}>{i === 0 ? 'Nothing for that today. Ask Lou, Lou always has something.' : ''}</p>}
                {row.map(item => {
                  const isOpen = item.id === openId;
                  const isRecord = item.kind === 'record';
                  const width = isRecord ? 176 : isOpen ? Math.round(item.tall * 0.68) : item.wide;
                  const height = isRecord ? 176 : item.tall;
                  return (
                    <button key={item.id} type="button" aria-pressed={isOpen} aria-label={\`\${item.title}, \${item.by}\`} onClick={() => setPickId(item.id)} style={{width, height, backgroundColor: item.paint, color: item.ink}} {...stylex.props(s.spine, isOpen && s.spineOn)}>
                      {isRecord || isOpen ? (
                        <Cover pick={item} />
                      ) : (
                        <>
                          <span {...stylex.props(s.spineText)}>{item.title}</span>
                          <span {...stylex.props(s.spineShade)} />
                        </>
                      )}
                    </button>
                  );
                })}
                <Knick isLamp={i === 0} />
              </div>
              <div {...stylex.props(s.board)} />
            </div>
          ))}
        </div>
        {pick && (
          <aside aria-live="polite" style={onPaper} {...stylex.props(s.card)}>
            <div>
              <div {...stylex.props(s.cardTitle)}>{pick.title}</div>
              <div>{pick.by}</div>
            </div>
            <p {...stylex.props(s.cardNote)}>{pick.note}</p>
            <div {...stylex.props(s.cardWho)}>{pick.who}</div>
            <div {...stylex.props(s.cardFoot)}>
              <span {...stylex.props(s.strong)}>\${pick.price}</span>
              <Button variant="primary" label={isHeld ? 'Held at the counter' : 'Hold it for me'} icon={isHeld ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined} onClick={() => setHeld(now => (isHeld ? now.filter(id => id !== openId) : [...now, openId]))} xstyle={s.tall} />
            </div>
          </aside>
        )}
      </div>
    </>
  );
}

// ============= THE LISTENING ROOM =============

const COATS = ['#2B3A67', '#F2B632', '#2F6B3F', '#E7447B', '#1F6F78', '#EF5B3A', '#8C7BB8'];
const HAIRS = ['#1E1411', '#6B3A1E', '#D9A55B', '#3A2A24', '#A9A4A0'];

/** People fill the room in this order, so the gaps look natural. */
const ORDER = [9, 10, 14, 2, 5, 17, 12, 0, 20, 7, 15, 22, 3, 11, 18, 6, 1, 13, 23, 8, 19, 4, 16, 21];

function ListeningRoom({night, mine}: {night: Night; mine: number}) {
  const isVinyl = night.kind === 'vinyl';
  const taken = ORDER.slice(0, night.taken);
  const yours = ORDER.slice(night.taken, night.taken + mine);
  return (
    <svg viewBox="0 0 800 510" role="img" aria-label={\`The listening room with \${night.taken + mine} of \${SEATS} chairs taken\${mine > 0 ? \`, \${mine} by you\` : ''}\`} {...stylex.props(s.roomArt)}>
      <defs>
        <radialGradient id="s2-lamp">
          <stop offset="0" stopColor="#FFE9B0" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFD27A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M0 236h800v274H0Z" fill="var(--s2-floor)" />
      <path d="M160 236h480l70 70H90Z" fill="var(--s2-wall)" opacity="0.85" />
      <path d="M180 246h440l44 46H136Z" fill="none" stroke="var(--s2-on-wall)" strokeWidth="3" opacity="0.6" />

      {/* shelves of records along the wall */}
      <path d="M24 40h190v196H24ZM586 40h190v196H586Z" fill="var(--s2-wood-deep)" />
      {[0, 1, 2].map(row => (
        <g key={row}>
          {Array.from({length: 22}, (_, i) => (
            <path key={i} d={\`M\${34 + i * 8} \${52 + row * 62}h6v46h-6ZM\${596 + i * 8} \${52 + row * 62}h6v46h-6Z\`} fill={COATS[(i * 3 + row * 2) % 7]} />
          ))}
          <path d={\`M24 \${98 + row * 62}h190v8H24ZM586 \${98 + row * 62}h190v8H586Z\`} fill="var(--s2-wood)" />
        </g>
      ))}
      <circle cx="400" cy="110" r="170" fill="url(#s2-lamp)" />

      {isVinyl ? (
        <g>
          <path d="M262 50h62v132h-62ZM476 50h62v132h-62Z" fill="#241B19" />
          <circle cx="293" cy="136" r="22" fill="#574642" />
          <circle cx="293" cy="136" r="9" fill="#241B19" />
          <circle cx="293" cy="84" r="12" fill="#574642" />
          <circle cx="507" cy="136" r="22" fill="#574642" />
          <circle cx="507" cy="136" r="9" fill="#241B19" />
          <circle cx="507" cy="84" r="12" fill="#574642" />
          <path d="M340 182h120v60H340Z" fill="var(--s2-wood)" />
          <path d="M340 206h120" stroke="var(--s2-wood-deep)" strokeWidth="4" />
          <g transform="translate(400 128)">
            <g {...stylex.props(s.disc)}>
              <circle r="52" fill="#161212" />
              <circle r="44" fill="none" stroke="#453B38" strokeWidth="2" />
              <circle r="35" fill="none" stroke="#453B38" strokeWidth="2" />
              <circle r="18" fill="var(--s2-wall)" />
              <path d="M0-14v8" stroke="#FFF6EA" strokeWidth="4" strokeLinecap="round" />
              <circle r="3" fill="#FFF6EA" />
              <path d="M22-40A46 46 0 0 1 42-18" stroke="#8A7C78" strokeWidth="4" strokeLinecap="round" fill="none" />
            </g>
            <path d="M58-46v46L34 24" stroke="#D9D2C8" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        </g>
      ) : (
        <g>
          <path d="M496 236v-150" stroke="#241B19" strokeWidth="6" />
          <path d="M464 92l14-42h36l14 42Z" fill="#F2B632" />
          <path d="M320 240v-94c0-20 12-32 32-32h64c20 0 32 12 32 32v94Z" fill="#1F6F78" />
          <path d="M302 240v-46c0-20 34-20 34 0v14h96v-14c0-20 34-20 34 0v46Z" fill="#2A8893" />
          <path d="M350 214v-34c0-22 12-34 34-34s34 12 34 34v34Z" fill="#EF5B3A" />
          <path d="M376 134h16v18h-16Z" fill="#8A5636" />
          <circle cx="384" cy="116" r="23" fill="#A86B45" />
          <path d="M360 120c-8-40 56-42 48 0 2 14 0 26-4 32 0-16-2-28-8-38-10 4-20 4-28 2-4 10-4 22-2 36-6-6-8-20-6-32Z" fill="#1E1411" />
          <path d="M356 186l28 8 28-8v26l-28 8-28-8Z" fill="#FFF6EA" />
          <path d="M384 194v26" stroke="#A5301F" strokeWidth="3" />
        </g>
      )}

      {/* the chairs, front row first */}
      {Array.from({length: SEATS}, (_, i) => {
        const row = Math.floor(i / 8);
        const k = 0.8 + row * 0.2;
        const x = 400 + ((i % 8) - 3.5) * (74 + row * 17) + (row === 1 ? 12 : 0);
        const y = 314 + row * 60;
        const isYours = yours.includes(i);
        const isFull = taken.includes(i);
        return (
          <g key={i} transform={\`translate(\${x} \${y}) scale(\${k})\`}>
            {isYours && (
              <g {...stylex.props(s.sitting)}>
                <path d="M-26 44V8c0-18 10-24 26-24S26-10 26 8v36Z" fill="light-dark(#FFFFFF, #FFE9DD)" />
                <circle cy="-32" r="18" fill="#3A2A24" />
                <path d="M-12-54l12-14 12 14Z" fill="#F2B632" />
              </g>
            )}
            {isFull && (
              <g>
                <path d="M-26 44V8c0-18 10-24 26-24S26-10 26 8v36Z" fill={COATS[(i * 5) % 7]} />
                <circle cy="-32" r="18" fill={HAIRS[(i * 3) % 5]} />
                {i % 4 === 1 && <circle cy="-54" r="9" fill={HAIRS[(i * 3) % 5]} />}
              </g>
            )}
            <path d="M-29 52V6q0-8 8-8h42q8 0 8 8v46h-7V34h-44v18Z" fill="none" stroke="var(--s2-chair)" strokeWidth="6" strokeLinejoin="round" />
            <path d="M-26 16h52" stroke="var(--s2-chair)" strokeWidth="6" />
          </g>
        );
      })}
    </svg>
  );
}

interface Cell {
  day: number;
  night: Night | null;
}
/** May 2027 starts on a Saturday. */
const CELLS: Cell[] = Array.from({length: 37}, (_, i) => ({day: i - 5, night: NIGHTS.find(night => night.day === i - 5) ?? null}));

function Month() {
  const [day, setDay] = useState(8);
  const [want, setWant] = useState(2);
  const [saved, setSaved] = useState<Record<number, number>>({});
  const night = nightOf(day);
  const mine = saved[day] ?? 0;
  const left = SEATS - night.taken;
  const count = Math.min(want, left);
  return (
    <div {...stylex.props(s.month)}>
      <div>
        <div role="group" aria-label="May" {...stylex.props(s.cal)}>
          <div {...stylex.props(s.calHead)}>May</div>
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(name => (
            <span key={name} {...stylex.props(s.calWeek)}>
              {name}
            </span>
          ))}
          {CELLS.map((cell, i) => {
            const isOn = cell.day === day;
            const isVinyl = cell.night?.kind === 'vinyl';
            if (!cell.night) {
              return (
                <span key={i} {...stylex.props(s.calDay)}>
                  {cell.day > 0 && cell.day}
                </span>
              );
            }
            return (
              <button key={i} type="button" aria-pressed={isOn} aria-label={\`May \${cell.day}, \${cell.night.title}\`} onClick={() => setDay(cell.day)} {...stylex.props(s.calDay, s.calNight, isVinyl && s.calVinyl, isOn && s.calOn)}>
                {cell.day}
              </button>
            );
          })}
        </div>
        <div {...stylex.props(s.key)}>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.keyDot)} /> Somebody reads
          </span>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.keyDot, s.keySquare)} /> Records are played
          </span>
        </div>
      </div>
      <div>
        <ListeningRoom key={day} night={night} mine={mine} />
        <div {...stylex.props(s.night)}>
          <div aria-live="polite">
            <span {...stylex.props(s.keyItem, s.quiet)}>
              <Icon icon={night.kind === 'vinyl' ? Disc3Icon : BookOpenIcon} size="sm" color="inherit" />
              May {night.day}, {night.time}
            </span>
            <div {...stylex.props(s.nightTitle)}>{night.title}</div>
            <p {...stylex.props(s.nightText)}>{mine > 0 ? \`You are in, \${mine === 1 ? 'in the party hat' : \`\${mine === 2 ? 'both' : \`all \${mine}\`} of you, in the party hats\`}. Doors open twenty minutes before.\` : night.text}</p>
          </div>
          <div {...stylex.props(s.save)}>
            {mine > 0 ? (
              <Button variant="secondary" label="I cannot make it" onClick={() => setSaved(now => ({...now, [day]: 0}))} xstyle={s.tall} />
            ) : (
              <>
                <div {...stylex.props(s.step)}>
                  <IconButton label="One fewer" variant="secondary" icon={<Icon icon={MinusIcon} size="sm" color="inherit" />} isDisabled={count === 1} onClick={() => setWant(count - 1)} xstyle={s.square} />
                  <span aria-live="polite" {...stylex.props(s.stepNum)}>
                    {count === 1 ? '1 chair' : \`\${count} chairs\`}
                  </span>
                  <IconButton label="One more" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} isDisabled={count === Math.min(4, left)} onClick={() => setWant(count + 1)} xstyle={s.square} />
                </div>
                <Button variant="primary" label={\`Save \${count === 1 ? 'my chair' : 'our chairs'}, free\`} onClick={() => setSaved(now => ({...now, [day]: count}))} xstyle={s.tall} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============= SPECIAL ORDERS =============

function SpecialOrder() {
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('book');
  const [memory, setMemory] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  const send = () => {
    if (title.trim() === '' && memory.trim() === '') setError('Give us a title, or anything you remember about it');
    else setSent(true);
  };
  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setError('');
    setSent(false);
  };
  return (
    <div {...stylex.props(s.order)}>
      <div>
        <h2 {...stylex.props(s.h2)}>“It had a blue cover”</h2>
        <p {...stylex.props(s.sub)}>If we do not have it, we will find it. Theo once tracked down a book from a customer humming.</p>
        <div {...stylex.props(s.form)}>
          <SegmentedControl label="What it is" size="lg" layout="fill" value={format} onChange={edit(setFormat)} xstyle={s.segs}>
            <SegmentedControlItem xstyle={s.seg} value="book" label="A book" />
            <SegmentedControlItem xstyle={s.seg} value="record" label="A record" />
            <SegmentedControlItem xstyle={s.seg} value="either" label="Not sure" />
          </SegmentedControl>
          <TextInput size="lg" label="Title, or your best guess" value={title} onChange={edit(setTitle)} status={error ? {type: 'error', message: error} : undefined} width="100%" controlXstyle={s.field} />
          <TextInput size="lg" label="Anything else you remember" value={memory} onChange={edit(setMemory)} placeholder="There was a lighthouse. My aunt cried." width="100%" controlXstyle={s.field} />
          <TextInput size="lg" label="Phone or email" value={phone} onChange={edit(setPhone)} onEnter={send} width="100%" controlXstyle={s.field} />
          <Button variant="primary" label="Go and find it" onClick={send} xstyle={s.tall} />
        </div>
      </div>
      <div {...stylex.props(s.slipBack)}>
        <div aria-live="polite" {...stylex.props(s.slip)}>
          <div {...stylex.props(s.slipHead)}>
            <span>Special order</span>
            <span>No. 0482</span>
          </div>
          <div {...stylex.props(s.slipLine)}>
            <div {...stylex.props(s.slipLabel)}>Looking for</div>
            <div {...stylex.props(s.slipInk)}>{title || (format === 'record' ? 'a record' : format === 'book' ? 'a book' : 'something')}</div>
          </div>
          <div {...stylex.props(s.slipLine)}>
            <div {...stylex.props(s.slipLabel)}>Clues</div>
            <div {...stylex.props(s.slipInk)}>{memory || 'blue cover?'}</div>
          </div>
          <div {...stylex.props(s.slipLine)}>
            <div {...stylex.props(s.slipLabel)}>Tell them at</div>
            <div {...stylex.props(s.slipInk)}>{phone || '…'}</div>
          </div>
          <div style={{marginBlockStart: 14}}>{isSent ? 'Theo has it. You will hear from us in about four days, found or not.' : 'You only pay when it turns up.'}</div>
          {isSent && <div {...stylex.props(s.stamp)}>Looking</div>}
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

const LINKS = [
  {id: 's2-month', label: 'This month'},
  {id: 's2-order', label: 'Special orders'},
  {id: 's2-visit', label: 'Visit'},
];

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
      <path d="M0 2h20v30H0Z" fill="var(--s2-on-wall)" />
      <path d="M4 2v30" stroke="var(--s2-wall)" strokeWidth="2" />
      <path d="M20 5a12 12 0 0 1 0 24Z" fill="#1B1210" />
      <path d="M20 13a4 4 0 0 1 0 8Z" fill="var(--s2-on-wall)" />
    </svg>
  );
}

export default function SmbBookshopRecordStore() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header style={onWall} {...stylex.props(s.wall)}>
        <div {...stylex.props(s.front)}>
          <img src={PHOTO} alt="The front room in late sun: walls of books, crates of records, a turntable by the window, and the good armchair" width={1280} height={720} fetchPriority="high" {...stylex.props(s.frontPhoto)} />
          <span aria-hidden {...stylex.props(s.frontShade)} />
          <div {...stylex.props(s.wrap, s.over, s.bar)}>
            <span {...stylex.props(s.brand)}>
              <Mark />
              Side Two
            </span>
            <nav aria-label="Main" {...stylex.props(s.links)}>
              {LINKS.map(link => (
                <Button key={link.id} variant="ghost" label={link.label} onClick={() => goTo(link.id)} xstyle={s.link} />
              ))}
            </nav>
            {isPhone && (
              <DropdownMenu
                hasChevron={false}
                button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />, xstyle: s.link}}
                items={LINKS.map(link => ({label: link.label, onClick: () => goTo(link.id)}))}
              />
            )}
          </div>
          <div {...stylex.props(s.wrap, s.over)}>
            <h1 {...stylex.props(s.h1)}>Take one off the shelf</h1>
          </div>
        </div>
        <div {...stylex.props(s.wrap)}>
          <StaffPicks />
        </div>
      </header>

      <main>
        <section id="s2-month" {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Twenty-four chairs at the back</h2>
          <p {...stylex.props(s.sub)}>Some nights somebody reads. Other nights we just play a record and sit there.</p>
          <Month />
        </section>
        <section id="s2-order" {...stylex.props(s.wrap, s.section)}>
          <SpecialOrder />
        </section>
        <section id="s2-visit" {...stylex.props(s.wrap, s.section, s.visit)}>
          <div>
            <h2 {...stylex.props(s.h2)}>Stay as long as you like</h2>
            <p {...stylex.props(s.sub)}>77 Tannery Street, next to the bakery. There is one good armchair. If it is free, it is yours.</p>
          </div>
          <dl {...stylex.props(s.hours)}>
            {HOURS.map(item => (
              <div key={item.day} {...stylex.props(s.hour)}>
                <dt>{item.day}</dt>
                <dd {...stylex.props(s.dd)}>{item.open}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer {...stylex.props(s.wrap, s.footer)}>
        <span>Side Two, 77 Tannery Street</span>
        <span>We buy old records on Tuesdays. Bring them in, we will be nice about them.</span>
      </footer>
    </div>
  );
}
`;export{e as default};