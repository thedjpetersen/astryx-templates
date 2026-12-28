var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pet Grooming & Care Salon — the site for The Wet Dog, three tubs and two
 * groomers in Portland, Maine.
 *
 * Frame: LayoutHeader (mark, links, book) | LayoutContent, one scrolling page:
 * the dog in the tub, three towels on a line, a form with Saturday's tubs, the
 * badge you can post, footer.
 *
 * The price estimator is the top of the page. Say how much the dog weighs and
 * what the coat is like, and the dog in the tub becomes your dog. Everything
 * after that (the towels, the tubs that fit, the badge) knows which dog it is.
 *
 * Responsive contract:
 * - >=1000px: questions on the left, the tub on the right to the edge.
 * - 641-999px: the tub sits under the questions.
 * - <=640px: the tub comes straight after the headline, towels hang in a
 *   column, the form is one column and the badge comes last.
 *
 * Container policy: no cards. The towels are the packages, and the badge is
 * a picture.
 *
 * Fixture policy: one fixed Saturday, fixed openings. No clocks, randomness, or
 * photos. The badge uses its own fixed colors, so it can be saved as a file.
 */

import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {CheckIcon, CopyIcon, DownloadIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type Coat = 'short' | 'fluffy' | 'curly' | 'wiry';
const COATS: {id: Coat; name: string; text: string; add: number; mins: number}[] = [
  {id: 'short', name: 'Short', text: 'Shakes dry in a minute.', add: 0, mins: 0},
  {id: 'fluffy', name: 'Fluffy', text: 'Two rinses, and a lot of blow-drying.', add: 14, mins: 25},
  {id: 'curly', name: 'Curly', text: 'Brushed out by hand before it gets wet.', add: 20, mins: 35},
  {id: 'wiry', name: 'Wiry', text: 'We tidy the beard. He will complain.', add: 9, mins: 15},
];
/** Prices step up with weight. The dog in the picture grows smoothly. */
const SIZES = [
  {upTo: 8, times: 1, like: 'a loaf of bread', mins: 35},
  {upTo: 14, times: 1, like: 'a big cat', mins: 40},
  {upTo: 30, times: 1.2, like: 'a beagle', mins: 50},
  {upTo: 55, times: 1.5, like: 'a border collie', mins: 60},
  {upTo: 90, times: 1.9, like: 'a Labrador', mins: 75},
  {upTo: 999, times: 2.4, like: 'a small couch', mins: 95},
];
type WashId = 'bath' | 'tidy' | 'cut';
interface Wash {
  id: WashId;
  name: string;
  base: number;
  mins: number;
  gets: string[];
}
const WASHES: Wash[] = [
  {id: 'bath', name: 'Just the bath', base: 32, mins: 0, gets: ['Oatmeal shampoo', 'Towel and blow-dry', 'Ears wiped']},
  {id: 'tidy', name: 'Bath and tidy', base: 46, mins: 20, gets: ['The bath', 'Nails trimmed', 'Face and feet trimmed', 'Teeth brushed']},
  {id: 'cut', name: 'The whole haircut', base: 64, mins: 45, gets: ['Bath and tidy', 'Cut all over, your length', 'Undercoat brushed out', 'A bandana']},
];
const ALLERGIES = ['Chicken treats', 'Peanut butter', 'Scented shampoo', 'Oatmeal'];
/** The third tub is the big one. Only some hours have it free. */
const TUBS = [
  {time: '8:30', isFree: false, hasBig: false},
  {time: '9:15', isFree: true, hasBig: false},
  {time: '10:00', isFree: true, hasBig: true},
  {time: '10:45', isFree: false, hasBig: false},
  {time: '11:30', isFree: true, hasBig: false},
  {time: '12:15', isFree: true, hasBig: true},
  {time: '1:00', isFree: false, hasBig: false},
  {time: '1:45', isFree: true, hasBig: true},
  {time: '2:30', isFree: true, hasBig: false},
];
type Place = 'whatsapp' | 'instagram' | 'facebook';
const PLACES: {id: Place; name: string; w: number; h: number}[] = [
  {id: 'whatsapp', name: 'WhatsApp', w: 800, h: 640},
  {id: 'instagram', name: 'Instagram', w: 800, h: 960},
  {id: 'facebook', name: 'Facebook', w: 1040, h: 560},
];

function sizeOf(pounds: number) {
  return SIZES.find(item => pounds <= item.upTo) ?? SIZES[SIZES.length - 1];
}
function coatOf(id: Coat) {
  return COATS.find(item => item.id === id) ?? COATS[0];
}
function priceOf(wash: Wash, pounds: number, coat: Coat) {
  return Math.round(wash.base * sizeOf(pounds).times + coatOf(coat).add);
}
function minutesOf(wash: Wash, pounds: number, coat: Coat) {
  return Math.round((sizeOf(pounds).mins + coatOf(coat).mins + wash.mins) / 5) * 5;
}
function fits(tub: (typeof TUBS)[number], pounds: number) {
  return tub.isFree && (pounds <= 90 || tub.hasBig);
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1C3FC4, #FFCB3D)',
  '--color-text-accent': 'light-dark(#1C3FC4, #FFD564)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B1A3A)',
  '--color-accent-muted': 'light-dark(rgba(28, 63, 196, 0.1), rgba(255, 203, 61, 0.17))',
  '--color-neutral': 'light-dark(rgba(22, 32, 92, 0.08), rgba(231, 238, 255, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #0E1330)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A2148)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A2148)',
  '--color-text-primary': 'light-dark(#16205C, #EEF2FF)',
  '--color-text-secondary': 'light-dark(#4F5989, #AEB9E4)',
  '--color-border': 'light-dark(rgba(22, 32, 92, 0.18), rgba(231, 238, 255, 0.2))',
  '--color-track': 'light-dark(rgba(22, 32, 92, 0.22), rgba(231, 238, 255, 0.28))',
  '--size-element-md': '42px',
  '--size-element-lg': '50px',
  '--text-label-size': '17px',
  '--text-supporting-size': '16px',
  '--text-body-size': '17px',
  '--wd-sky': 'light-dark(#C9E9FB, #17205A)',
  '--wd-tile': 'light-dark(#B4DDF3, #1E2A6C)',
  '--wd-floor': 'light-dark(#FFCB3D, #5A4A8C)',
  '--wd-floor2': 'light-dark(#F7B91C, #4C3E7A)',
  '--wd-tub': 'light-dark(#FFFFFF, #E4EAFB)',
  '--wd-tub2': 'light-dark(#DCE7F5, #B6C3E8)',
  '--wd-suds': 'light-dark(#FFFFFF, #F1F5FF)',
  '--wd-suds2': 'light-dark(#CFE9FA, #CBD8F7)',
  '--wd-pick': 'light-dark(#1C3FC4, #FFFFFF)',
  '--wd-pick-ink': 'light-dark(#FFFFFF, #16205C)',
  '--wd-line': 'light-dark(#EAF6FD, #131A45)',
} as CSSProperties;

const DISPLAY = '"SF Pro Rounded", ui-rounded, "Nunito", "Arial Rounded MT Bold", "Varela Round", var(--font-family-body)';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const shake = stylex.keyframes({
  '0%': {transform: 'rotate(0deg)'},
  '12%': {transform: 'rotate(-9deg)'},
  '26%': {transform: 'rotate(9deg)'},
  '40%': {transform: 'rotate(-8deg)'},
  '54%': {transform: 'rotate(8deg)'},
  '70%': {transform: 'rotate(-5deg)'},
  '85%': {transform: 'rotate(3deg)'},
  '100%': {transform: 'rotate(0deg)'},
});
const spray = stylex.keyframes({from: {transform: 'scale(0.4)', opacity: 1}, to: {transform: 'scale(1.35)', opacity: 0}});
const bob = stylex.keyframes({'0%': {transform: 'translateY(0) rotate(-4deg)'}, '50%': {transform: 'translateY(-5px) rotate(4deg)'}, '100%': {transform: 'translateY(0) rotate(-4deg)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 18, lineHeight: '28px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--wd-sky)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 50, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 24, fontWeight: 900, letterSpacing: '-0.03em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  cta: {paddingInline: 26, fontWeight: 700},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- the tub ----
  hero: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'var(--wd-sky)',
    backgroundImage: 'linear-gradient(var(--wd-tile) 4px, transparent 4px), linear-gradient(90deg, var(--wd-tile) 4px, transparent 4px)',
    backgroundSize: {default: '80px 80px', [PHONE]: '56px 56px'},
    backgroundPosition: '-22px -24px',
  },
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 500px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, position: 'relative', zIndex: 1, pointerEvents: 'none'},
  askTop: {gridColumn: 1, paddingBlockStart: {default: 40, [PHONE]: 14}},
  askForm: {pointerEvents: 'auto', gridColumn: 1, display: 'grid', gap: {default: 26, [PHONE]: 22}, paddingBlockStart: {default: 30, [STACK]: 26}, paddingBlockEnd: {default: 26, [PHONE]: 36}, alignContent: 'start'},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 900, fontSize: {default: 'clamp(64px, 7vw, 100px)', [PHONE]: 60}, lineHeight: 0.92, letterSpacing: '-0.052em', textWrap: 'balance'},
  bath: {position: {default: 'absolute', [STACK]: 'relative'}, insetInlineStart: {default: 'max(560px, calc(50% - 90px))', [STACK]: 'auto'}, insetInlineEnd: {default: 0, [STACK]: 'auto'}, insetBlock: {default: 0, [STACK]: 'auto'}, marginInline: {default: 0, [STACK]: -36, [PHONE]: -20}, marginBlockStart: {default: 0, [STACK]: 12}, pointerEvents: 'auto'},
  bathArt: {display: 'block', width: '100%', height: {default: '100%', [STACK]: 520, [PHONE]: 380}, overflow: {default: 'visible', [STACK]: 'hidden'}},
  dog: {cursor: 'pointer', outlineStyle: 'none'},
  grow: {transitionProperty: 'transform', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.5, 1)'},
  shaking: {animationName: {default: shake, [REDUCED]: 'none'}, animationDuration: '760ms', transformBox: 'fill-box', transformOrigin: '50% 90%'},
  drops: {animationName: {default: spray, [REDUCED]: 'none'}, animationDuration: '760ms', animationFillMode: 'forwards', transformBox: 'fill-box', transformOrigin: 'center'},
  duck: {animationName: {default: bob, [REDUCED]: 'none'}, animationDuration: '3.6s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out', transformBox: 'fill-box', transformOrigin: '50% 90%'},

  weight: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBlockEnd: 8},
  pounds: {fontFamily: DISPLAY, fontWeight: 900, fontSize: 32, lineHeight: '36px', letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  coats: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8},
  coat: {
    display: 'grid',
    justifyItems: 'center',
    gap: 2,
    padding: 8,
    borderWidth: 0,
    borderRadius: 20,
    font: 'inherit',
    fontWeight: 600,
    color: 'inherit',
    backgroundColor: 'var(--wd-tile)',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 3,
  },
  coatOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  coatArt: {display: 'block', width: '100%', maxWidth: 86, height: 66},
  answer: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 18, rowGap: 18, alignItems: 'center'},
  price: {fontFamily: DISPLAY, fontWeight: 900, fontSize: {default: 86, [PHONE]: 72}, lineHeight: 0.9, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  answerGo: {gridColumn: '1 / -1', marginBlockStart: {default: 18, [STACK]: 0}},

  section: {paddingBlockStart: {default: 112, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 900, fontSize: {default: 60, [PHONE]: 42}, lineHeight: 0.98, letterSpacing: '-0.048em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '28px', color: 'var(--color-text-secondary)', maxWidth: 560, textWrap: 'pretty'},
  body: {margin: 0, fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- the line ----
  hang: {position: 'relative', marginBlockStart: {default: 44, [PHONE]: 30}, backgroundColor: 'var(--wd-line)', paddingBlockEnd: {default: 88, [PHONE]: 48}},
  rope: {position: 'absolute', insetInline: 0, insetBlockStart: 0, width: '100%', height: 60, display: {default: 'block', [PHONE]: 'none'}},
  towels: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 28, [STACK]: 14, [PHONE]: 26}, paddingBlockStart: {default: 34, [PHONE]: 28}, alignItems: 'stretch'},
  towel: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'start',
    padding: {default: 30, [STACK]: 20, [PHONE]: 24},
    paddingBlockEnd: 62,
    minHeight: {default: 400, [PHONE]: 0},
    borderWidth: 0,
    font: 'inherit',
    color: '#16205C',
    textAlign: 'start',
    cursor: 'pointer',
    borderEndStartRadius: 8,
    borderEndEndRadius: 8,
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 3,
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transformOrigin: 'top center',
    transform: {default: 'rotate(0deg)', ':hover': 'rotate(-0.8deg)'},
  },
  towelOn: {outlineWidth: {default: 4, ':focus-visible': 4}, outlineOffset: 0},
  peg: {position: 'absolute', insetBlockStart: -14, width: 12, height: 34, borderRadius: 4, backgroundColor: '#C98B4A', boxShadow: 'inset -3px 0 0 #A66F35'},
  pegA: {insetInlineStart: '12%'},
  pegB: {insetInlineEnd: '12%'},
  band: {position: 'absolute', insetInline: 0, insetBlockEnd: 18, height: 22, backgroundImage: 'linear-gradient(#FFFFFF 0 6px, transparent 6px 16px, #FFFFFF 16px 22px)', opacity: 0.75},
  washName: {fontFamily: DISPLAY, fontWeight: 900, fontSize: {default: 30, [STACK]: 24, [PHONE]: 30}, lineHeight: 1.08, letterSpacing: '-0.035em'},
  washPrice: {fontFamily: DISPLAY, fontWeight: 900, fontSize: 60, lineHeight: 1, letterSpacing: '-0.05em', marginBlock: '10px 2px', fontVariantNumeric: 'tabular-nums'},
  gets: {margin: 0, marginBlockStart: 14, padding: 0, listStyleType: 'none', display: 'grid', gap: 4},
  picked: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 'auto', paddingBlockStart: 18, fontWeight: 700},

  // ---- the form ----
  book: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 48, marginBlockStart: {default: 40, [PHONE]: 26}, alignItems: 'start'},
  form: {display: 'grid', gap: 30},
  names: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 16},
  group: {display: 'grid', gap: 12},
  legend: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 800, fontSize: 23, lineHeight: '30px', letterSpacing: '-0.025em'},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 8},
  chip: {paddingInline: 18, backgroundColor: 'var(--color-neutral)'},
  chipOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  tubs: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 168px))', [PHONE]: 'repeat(3, minmax(0, 1fr))'}, gap: 10},
  tub: {
    position: 'relative',
    display: 'grid',
    justifyItems: 'center',
    alignContent: 'end',
    height: {default: 104, [PHONE]: 92},
    padding: 0,
    paddingBlockEnd: {default: 24, [PHONE]: 21},
    borderWidth: 0,
    backgroundColor: 'transparent',
    font: 'inherit',
    fontWeight: 700,
    color: '#16205C',
    cursor: 'pointer',
    borderRadius: 16,
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  tubArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  tubText: {position: 'relative'},
  tubOff: {cursor: 'default', color: 'var(--color-text-secondary)', fontWeight: 500},
  tubOn: {color: 'var(--wd-pick-ink)'},
  error: {margin: 0, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-error)', fontWeight: 600},

  // ---- the badge ----
  badgeSide: {position: {default: 'sticky', [STACK]: 'static'}, insetBlockStart: 28, display: 'grid', gap: 18},
  frame: {display: 'grid', placeItems: 'center', minHeight: {default: 480, [PHONE]: 330}, backgroundColor: 'var(--wd-line)', borderRadius: 28, padding: {default: 28, [PHONE]: 16}},
  badge: {display: 'block', width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: 440, borderRadius: 18},
  share: {display: 'flex', flexWrap: 'wrap', gap: 10},

  foot: {marginBlockStart: {default: 120, [PHONE]: 80}, backgroundColor: 'var(--wd-sky)', paddingBlock: {default: 64, [PHONE]: 48}},
  footIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 28},
});

// ============= THE DOG =============

const n1 = (value: number) => Math.round(value * 10) / 10;
/** An outline with soft bumps or sharp points, for coats that are not smooth. */
function edge(rx: number, ry: number, count: number, depth: number, isSharp = false) {
  let path = '';
  for (let i = 0; i <= count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const mid = ((i - 0.5) / count) * Math.PI * 2;
    const x = n1(Math.cos(angle) * rx);
    const y = n1(Math.sin(angle) * ry);
    if (i === 0) path += \`M\${x} \${y}\`;
    else if (isSharp) path += \`L\${n1(Math.cos(mid) * (rx + depth))} \${n1(Math.sin(mid) * (ry + depth))}L\${x} \${y}\`;
    else path += \`Q\${n1(Math.cos(mid) * (rx + depth))} \${n1(Math.sin(mid) * (ry + depth))} \${x} \${y}\`;
  }
  return \`\${path}Z\`;
}
const RUFF = edge(82, 78, 15, 26);
const RUFF_BODY = edge(98, 118, 17, 26);
const CURLS = edge(70, 50, 11, 26);
const CURL_BODY = edge(88, 112, 19, 24);
const CURL_EAR = edge(27, 44, 10, 15);
const WIRE = edge(68, 60, 20, 13, true);
const WIRE_BODY = edge(82, 114, 26, 13, true);

const FUR: Record<Coat, {main: string; light: string; dark: string}> = {
  short: {main: '#C67B3C', light: '#F7E3C8', dark: '#6E3F20'},
  fluffy: {main: '#F6E7CB', light: '#FFF8EA', dark: '#DDBF8F'},
  curly: {main: '#7B4A31', light: '#A26B4B', dark: '#5A3322'},
  wiry: {main: '#8D94A3', light: '#E6E9EF', dark: '#5D6473'},
};

/** Head only, about 170 wide, centered on 0,0. */
function DogHead({coat}: {coat: Coat}) {
  const fur = FUR[coat];
  return (
    <g>
      {coat === 'fluffy' && (
        <>
          <path d="M-70-38-62-104-18-70ZM70-38 62-104 18-70Z" fill={fur.main} strokeLinejoin="round" stroke={fur.main} strokeWidth="10" />
          <path d="M-60-54-56-88-34-70ZM60-54 56-88 34-70Z" fill="#E9A99B" />
          <path d={RUFF} fill={fur.main} />
        </>
      )}
      {coat === 'wiry' && <path d={WIRE} fill={fur.main} />}
      {(coat === 'short' || coat === 'curly') && <path d="M-64-8c0-38 26-56 64-56s64 18 64 56c0 42-26 66-64 66S-64 34-64-8Z" fill={fur.main} />}
      {coat === 'short' && <path d="M-12-64h24c4 26 6 40 12 56H-24c6-16 8-30 12-56Z" fill={fur.light} />}
      {coat === 'short' && (
        <>
          <path d="M-46-52c-36-12-62 24-58 78 2 24 24 26 34 4 8-20 14-46 24-82Z" fill={fur.dark} />
          <path d="M46-52c36-12 62 24 58 78-2 24-24 26-34 4-8-20-14-46-24-82Z" fill={fur.dark} />
        </>
      )}
      {coat === 'curly' && (
        <>
          <path d={CURL_EAR} transform="translate(-74 14)" fill={fur.dark} />
          <path d={CURL_EAR} transform="translate(74 14)" fill={fur.dark} />
          <path d={CURLS} transform="translate(0 -56) scale(0.92)" fill={fur.main} />
          <path d="M-40-66c4-14 24-14 24 0M-6-82c4-14 24-14 24 0M18-58c4-12 22-12 22 0M-22-48c4-10 18-10 18 0" stroke={fur.dark} strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.6" />
        </>
      )}
      {coat === 'wiry' && (
        <>
          <path d="M-62-34c-20-24-14-52 6-56 10 8 22 22 26 36ZM62-34c20-24 14-52-6-56-10 8-22 22-26 36Z" fill={fur.dark} />
          <path d="M-46 18-54 62-34 54-28 82-10 66 0 90 10 66 28 82 34 54 54 62 46 18Z" fill={fur.light} />
        </>
      )}

      <ellipse cy="26" rx={coat === 'fluffy' ? 34 : 38} ry="27" fill={fur.light} />
      <path d="M-13 47c0 26 26 26 26 0Z" fill="#F0788C" />
      <path d="M0 47v14" stroke="#C9506A" strokeWidth="3" strokeLinecap="round" />
      <path d="M0 24v14M-24 36c4 14 20 14 24 2 4 12 20 12 24-2" stroke="#1B1530" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M-16 9c0-8 32-8 32 0 0 10-8 17-16 17S-16 19-16 9Z" fill="#1B1530" />
      <ellipse cx="-4" cy="10" rx="5" ry="2.500" fill="#FFF" opacity="0.5" />
      <circle cx="-29" cy="-12" r="8.500" fill="#1B1530" />
      <circle cx="29" cy="-12" r="8.500" fill="#1B1530" />
      <circle cx="-26" cy="-15" r="3" fill="#FFF" />
      <circle cx="32" cy="-15" r="3" fill="#FFF" />
      {coat === 'wiry' ? (
        <path d="M-54-20-46-40-34-30-26-42-14-26ZM54-20 46-40 34-30 26-42 14-26Z" fill={fur.light} />
      ) : (
        <path d="M-40-32q9-8 18-4M40-32q-9-8-18-4" stroke={coat === 'fluffy' ? '#B99665' : '#1B1530'} strokeWidth="4.500" strokeLinecap="round" fill="none" opacity="0.55" />
      )}
    </g>
  );
}

/** Head, chest and front paws. 0,0 is the rim of the tub. */
function Dog({coat, collar = '#1C3FC4'}: {coat: Coat; collar?: string}) {
  const fur = FUR[coat];
  return (
    <g>
      {coat === 'fluffy' && <path d={RUFF_BODY} fill={fur.dark} />}
      {coat === 'curly' && <path d={CURL_BODY} transform="translate(0 6)" fill={fur.main} />}
      {coat === 'wiry' && <path d={WIRE_BODY} transform="translate(0 6)" fill={fur.main} />}
      {coat === 'short' && <path d="M-46-130c-8 40-40 60-40 130v60H86V0c0-70-32-90-40-130Z" fill={fur.main} />}
      <path d="M-28-110c-14 40-22 70-18 150h92c4-80-4-110-18-150Z" fill={fur.light} opacity={coat === 'curly' ? 0.35 : 1} />
      <path d="M-48-116c26 18 70 18 96 0l4 15c-30 20-74 20-104 0Z" fill={collar} />
      <circle cy="-90" r="12" fill="#FFCB3D" stroke="#D99A12" strokeWidth="3" />
      <g transform="translate(0 -176)">
        <DogHead coat={coat} />
      </g>
      <path d="M-86 22v-34c0-22 46-22 46 0v34c0 12-46 12-46 0ZM86 22v-34c0-22-46-22-46 0v34c0 12 46 12 46 0Z" fill={coat === 'curly' ? fur.light : fur.main} stroke={fur.dark} strokeWidth="3" />
      <path d="M-70 10v14M-56 10v14M56 10v14M70 10v14" stroke={fur.dark} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

const DROPS = [[-150, -240], [-190, -170], [-176, -90], [-110, -300], [0, -330], [110, -300], [160, -238], [196, -168], [178, -88], [-60, -330], [64, -326]];
const SUDS = [[-250, 6, 26], [-212, -10, 34], [-166, 2, 30], [-128, 12, 24], [128, 10, 26], [168, -4, 34], [214, 2, 30], [252, 10, 24], [-190, 20, 26], [196, 22, 24], [-100, 26, 18], [104, 26, 18]];

function Bath({pounds, coat}: {pounds: number; coat: Coat}) {
  const [shakes, setShakes] = useState(0);
  const isNarrow = useMediaQuery('(max-width: 999px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const scale = isNarrow ? 0.44 + Math.sqrt(pounds / 150) * 0.66 : 0.46 + Math.sqrt(pounds / 150) * 0.82;
  const go = () => setShakes(before => before + 1);
  return (
    <svg viewBox={isNarrow ? '110 34 580 650' : '40 0 760 704'} preserveAspectRatio={isNarrow && !isPhone ? 'xMidYMax meet' : 'xMidYMax slice'} {...stylex.props(s.bathArt)}>
      <path d="M-1000 606h3000v400h-3000Z" fill="var(--wd-floor)" />
      <path d="M-1000 606h3000v12h-3000Z" fill="var(--wd-floor2)" />

      {/* shower on a pipe */}
      <path d="M676 420V168c0-34-18-50-46-50s-44 14-44 40" stroke="#D99A12" strokeWidth="13" fill="none" />
      <path d="M548 178c0-14 16-24 38-24s38 10 38 24Z" fill="#FFCB3D" />
      <path d="M560 192v18M578 192v28M596 192v18M612 192v24" stroke="var(--wd-suds)" strokeWidth="6" strokeLinecap="round" />

      {/* soap and a brush on the shelf */}
      <path d="M96 292h150v12H96Z" fill="#1C3FC4" />
      <path d="M112 292v-62h40v62ZM124 230v-16h16v16Z" fill="#F0788C" />
      <path d="M118 250h28v22h-28Z" fill="#FFF" />
      <path d="M170 292v-44h32v44Z" fill="#FFCB3D" />
      <path d="M212 292c0-20 24-20 24 0Z" fill="#FFF" />

      <ellipse cx="400" cy="664" rx="290" ry="18" fill="#16205C" opacity="0.16" />

      {/* the dog, who shakes if you press */}
      <g transform="translate(400 420)">
        {shakes > 0 && (
          <g key={\`d\${shakes}\`} style={{transform: \`scale(\${scale})\`}}>
            <g fill="var(--wd-suds)" {...stylex.props(s.drops)}>
              {DROPS.map(drop => (
                <path key={drop.join()} d="M0-16c10 12 12 18 12 24a12 12 0 0 1-24 0c0-6 2-12 12-24Z" transform={\`translate(\${drop[0]} \${drop[1]}) rotate(\${n1((Math.atan2(drop[1] + 170, drop[0]) * 180) / Math.PI + 90)})\`} />
              ))}
            </g>
          </g>
        )}
        <g
          role="button"
          tabIndex={0}
          aria-label="Shake the dog dry"
          onClick={go}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              go();
            }
          }}
          {...stylex.props(s.dog)}
        >
          <g style={{transform: \`scale(\${n1(scale * 100) / 100})\`}} {...stylex.props(s.grow)}>
            <g key={shakes} {...stylex.props(shakes > 0 && s.shaking)}>
              <Dog coat={coat} />
            </g>
          </g>
        </g>
      </g>

      {/* the tub */}
      <path d="M196 640c-16 0-26-12-22-26l16-30h40l-10 40c-3 10-12 16-24 16ZM604 640c16 0 26-12 22-26l-16-30h-40l10 40c3 10 12 16 24 16Z" fill="#D99A12" />
      <path d="M126 432h548c0 108-52 172-150 172H276c-98 0-150-64-150-172Z" fill="var(--wd-tub)" />
      <path d="M150 498c16 66 60 106 126 106h248c98 0 150-64 150-172h-26c-4 88-50 132-128 132H290c-66 0-114-20-140-66Z" fill="var(--wd-tub2)" />
      <g transform="translate(400 424)">
        {SUDS.map(blob => (
          <circle key={blob.join()} cx={blob[0]} cy={blob[1]} r={blob[2]} fill="var(--wd-suds2)" />
        ))}
        {SUDS.map(blob => (
          <circle key={blob.join()} cx={blob[0] - 3} cy={blob[1] - 5} r={blob[2] * 0.840} fill="var(--wd-suds)" />
        ))}
      </g>
      <rect x="106" y="424" width="588" height="26" rx="13" fill="var(--wd-tub)" />
      <path d="M118 446h564" stroke="var(--wd-tub2)" strokeWidth="5" strokeLinecap="round" />

      <g {...stylex.props(s.duck)}>
        <path d="M566 424c-24 0-34-14-34-30 14 6 22 6 28 0-10-22 2-42 22-42 22 0 32 18 26 36 16 0 22 10 20 20-2 10-12 16-26 16Z" fill="#FFCB3D" />
        <path d="M606 368l22 6-20 10Z" fill="#F07C2B" />
        <circle cx="592" cy="368" r="4" fill="#1B1530" />
      </g>
      <g fill="var(--wd-suds)" opacity="0.85">
        <circle cx="180" cy="360" r="16" />
        <circle cx="214" cy="330" r="9" />
        <circle cx="156" cy="396" r="8" />
        <circle cx="640" cy="332" r="11" />
        <circle cx="252" cy="250" r="14" />
      </g>
    </svg>
  );
}

// ============= THE BADGE =============

interface BadgeProps {
  place: Place;
  coat: Coat;
  name: string;
  when: string;
  svgRef: RefObject<SVGSVGElement | null>;
}
/** Drawn in plain colors with no theme values, so the saved file looks the same. */
function BookingBadge({place, coat, name, when, svgRef}: BadgeProps) {
  const shape = PLACES.find(item => item.id === place) ?? PLACES[0];
  const {w, h} = shape;
  const isWide = place === 'facebook';
  const size = Math.max(62, Math.min(124, (isWide ? 860 : 1180) / Math.max(5, name.length)));
  const font = '"SF Pro Rounded", "Nunito", "Arial Rounded MT Bold", system-ui, sans-serif';
  const dogX = isWide ? 290 : w / 2;
  const dogY = isWide ? h - 66 : h - 74;
  const dogSize = place === 'instagram' ? 2.2 : place === 'whatsapp' ? 1.24 : 1.56;
  const textX = isWide ? 560 : w / 2;
  const textY = isWide ? 218 : 118;
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={\`0 0 \${w} \${h}\`} width={w} height={h} role="img" aria-label={\`Badge: \${name} has a bath, \${when}\`} {...stylex.props(s.badge)}>
      <rect width={w} height={h} fill="#1C3FC4" />
      <g fill="#FFFFFF" opacity="0.14">
        <circle cx={w * 0.08} cy={h * 0.18} r="54" />
        <circle cx={w * 0.2} cy={h * 0.05} r="26" />
        <circle cx={w * 0.93} cy={h * 0.36} r="66" />
        <circle cx={w * 0.84} cy={h * 0.08} r="24" />
        <circle cx={w * 0.05} cy={h * 0.62} r="30" />
      </g>
      <g transform={\`translate(\${dogX} \${dogY}) scale(\${dogSize})\`}>
        <Dog coat={coat} collar="#F0788C" />
      </g>
      <g transform={\`translate(\${dogX} \${dogY})\`}>
        {SUDS.concat([[-300, 14, 30], [300, 14, 30], [0, 44, 30], [-60, 40, 32], [62, 42, 30]]).map(blob => (
          <circle key={blob.join()} cx={blob[0] * (isWide ? 0.9 : 1.25)} cy={blob[1] + 14} r={blob[2] * 1.4} fill="#FFFFFF" />
        ))}
      </g>
      <path d={isWide ? \`M0 \${h - 24}c120-22 380-22 560 0s320 14 \${w - 560} 0V\${h}H0Z\` : \`M0 \${h - 50}c200-20 500-20 \${w} 0V\${h + 9}H0Z\`} fill="#FFFFFF" />
      <g textAnchor={isWide ? 'start' : 'middle'} fontFamily={font} fill="#FFFFFF">
        <text x={textX} y={textY} fontSize={size} fontWeight="900" letterSpacing={-size * 0.045}>
          {name}
        </text>
        <text x={textX} y={textY + 58} fontSize="42" fontWeight="800" letterSpacing="-1" fill="#FFCB3D">
          has a bath {isWide ? '' : when}
        </text>
        {isWide && (
          <text x={textX} y={textY + 110} fontSize="42" fontWeight="800" letterSpacing="-1" fill="#FFCB3D">
            {when}
          </text>
        )}
        {isWide && (
          <text x={textX} y={textY + 176} fontSize="28" fontWeight="700">
            The Wet Dog, Portland, Maine
          </text>
        )}
      </g>
      {!isWide && (
        <text x={w / 2} y={h - 18} textAnchor="middle" fontFamily={font} fontSize="28" fontWeight="800" fill="#16205C">
          The Wet Dog, Portland, Maine
        </text>
      )}
    </svg>
  );
}

// ============= PAGE =============

const TOWEL_COLOR: Record<WashId, string> = {bath: '#FFD25A', tidy: '#F8A7B4', cut: '#8FD3C1'};
const TUB_SHAPE = 'M8 40h104c0 30-10 44-30 44H38C18 84 8 70 8 40Z';

function TubSlot({time, isOpen, isOn, onPick}: {time: string; isOpen: boolean; isOn: boolean; onPick: () => void}) {
  return (
    <button type="button" disabled={!isOpen} aria-pressed={isOn} aria-label={\`\${time}\${isOpen ? '' : ', taken'}\`} onClick={onPick} {...stylex.props(s.tub, !isOpen && s.tubOff, isOn && s.tubOn)}>
      <svg viewBox="0 0 120 96" aria-hidden {...stylex.props(s.tubArt)}>
        <path d="M28 82l-6 10M92 82l6 10" stroke="#D99A12" strokeWidth="6" strokeLinecap="round" opacity={isOpen ? 1 : 0.35} />
        {isOpen && (
          <g fill="var(--wd-suds2)">
            <circle cx="34" cy="32" r="12" />
            <circle cx="52" cy="25" r="15" />
            <circle cx="72" cy="29" r="13" />
            <circle cx="88" cy="34" r="9" />
          </g>
        )}
        <path d={TUB_SHAPE} fill={isOn ? 'var(--wd-pick)' : isOpen ? '#FFD25A' : 'var(--color-neutral)'} />
        <rect x="2" y="34" width="116" height="9" rx="4.500" fill={isOn ? 'var(--wd-pick)' : isOpen ? '#F2B824' : 'var(--color-neutral)'} />
      </svg>
      <span {...stylex.props(s.tubText)}>{isOpen ? time : 'Taken'}</span>
    </button>
  );
}

function PawMark() {
  return (
    <svg width="32" height="30" viewBox="0 0 32 30" aria-hidden>
      <path d="M16 13c6 0 11 6 11 11 0 6-6 6-11 4-5 2-11 2-11-4 0-5 5-11 11-11Z" fill="var(--color-accent)" />
      <ellipse cx="5" cy="12" rx="3.600" ry="4.600" fill="var(--color-accent)" />
      <ellipse cx="12" cy="6" rx="3.600" ry="5" fill="var(--color-accent)" />
      <ellipse cx="20" cy="6" rx="3.600" ry="5" fill="var(--color-accent)" />
      <ellipse cx="27" cy="12" rx="3.600" ry="4.600" fill="var(--color-accent)" />
    </svg>
  );
}

export default function SmbPetGroomingSalon() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [pounds, setPounds] = useState(48);
  const [coat, setCoat] = useState<Coat>('fluffy');
  const [washId, setWashId] = useState<WashId>('tidy');
  const [dogName, setDogName] = useState('Biscuit');
  const [phone, setPhone] = useState('');
  const [hasRabies, setHasRabies] = useState(false);
  const [hasCough, setHasCough] = useState(false);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [worry, setWorry] = useState('');
  const [time, setTime] = useState<string | null>('10:00');
  const [error, setError] = useState('');
  const [isBooked, setBooked] = useState(false);
  const [place, setPlace] = useState<Place>('whatsapp');
  const [isCopied, setCopied] = useState(false);
  const washRef = useRef<HTMLElement>(null);
  const bookRef = useRef<HTMLElement>(null);
  const footRef = useRef<HTMLElement>(null);
  const badgeRef = useRef<SVGSVGElement>(null);

  const wash = WASHES.find(item => item.id === washId) ?? WASHES[1];
  const price = priceOf(wash, pounds, coat);
  const minutes = minutesOf(wash, pounds, coat);
  const called = dogName.trim() || 'Your dog';
  const when = time ? \`Saturday at \${time}\` : 'this Saturday';
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const weigh = (value: number) => {
    setPounds(value);
    const tub = TUBS.find(item => item.time === time);
    if (tub && !fits(tub, value)) setTime(null);
  };
  const book = () => {
    if (dogName.trim() === '') setError('What do we call the dog?');
    else if (!hasRabies) setError('We need the rabies shot to be up to date. Tick the box if it is.');
    else if (time === null) setError('Pick a tub.');
    else {
      setError('');
      setBooked(true);
    }
  };
  const copy = () => {
    void navigator.clipboard?.writeText(\`\${called} has a bath \${when} at The Wet Dog. Pictures to follow.\`);
    setCopied(true);
  };
  const save = () => {
    const node = badgeRef.current;
    if (!node) return;
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(node)], {type: 'image/svg+xml'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = \`\${called.toLowerCase().replace(/\\s+/g, '-')}-bath-day.svg\`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const links = [
    {label: 'Washes', onClick: () => go(washRef)},
    {label: 'New dogs', onClick: () => go(bookRef)},
    {label: 'Find us', onClick: () => go(footRef)},
  ];
  const picked: ReactNode = (
    <>
      <Icon icon={CheckIcon} size="sm" color="inherit" />
      Picked
    </>
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <PawMark />
                The Wet Dog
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
              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap)}>
                  <div {...stylex.props(s.heroIn)}>
                    <div {...stylex.props(s.askTop)}>
                      <h1 {...stylex.props(s.h1)}>How big is the dog?</h1>
                    </div>
                    {isPhone && (
                      <div {...stylex.props(s.bath)}>
                        <Bath pounds={pounds} coat={coat} />
                      </div>
                    )}
                    <div {...stylex.props(s.askForm)}>
                      <div>
                        <div {...stylex.props(s.weight)}>
                          <span {...stylex.props(s.pounds)}>{pounds} lb</span>
                          <span>About the size of {sizeOf(pounds).like}</span>
                        </div>
                        <Slider label="Weight in pounds" isLabelHidden valueDisplay="none" min={4} max={150} value={pounds} onChange={weigh} formatValue={value => \`\${value} pounds\`} />
                      </div>
                      <div>
                        <div role="group" aria-label="Coat" {...stylex.props(s.coats)}>
                          {COATS.map(item => {
                            const isOn = item.id === coat;
                            return (
                              <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setCoat(item.id)} {...stylex.props(s.coat, isOn && s.coatOn)}>
                                <svg viewBox="-112 -112 224 206" aria-hidden {...stylex.props(s.coatArt)}>
                                  <DogHead coat={item.id} />
                                </svg>
                                {item.name}
                              </button>
                            );
                          })}
                        </div>
                        <div style={{marginBlockStart: 10}}>{coatOf(coat).text}</div>
                      </div>
                      <div aria-live="polite" {...stylex.props(s.answer)}>
                        <div {...stylex.props(s.price)}>\${price}</div>
                        <div>
                          {wash.name}
                          <br />
                          About {minutes} minutes
                        </div>
                        <div {...stylex.props(s.answerGo)}>
                          <Button size="lg" variant="primary" label="See Saturday’s tubs" xstyle={[s.cta, s.wide]} onClick={() => go(bookRef)} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                {!isPhone && (
                  <div {...stylex.props(s.bath)} style={{marginInline: 0}}>
                    <Bath pounds={pounds} coat={coat} />
                  </div>
                )}
              </section>

              <section ref={washRef} {...stylex.props(s.section)}>
                <div {...stylex.props(s.wrap)}>
                  <h2 {...stylex.props(s.h2)}>Pick a towel</h2>
                  <p {...stylex.props(s.sub)}>
                    Three washes, priced for a {pounds} pound dog with a {coatOf(coat).name.toLowerCase()} coat.
                  </p>
                </div>
                <div {...stylex.props(s.hang)}>
                  <svg viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden {...stylex.props(s.rope)}>
                    <path d="M0 14Q720 56 1440 14" stroke="var(--color-text-primary)" strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <div role="group" aria-label="Wash" {...stylex.props(s.wrap, s.towels)}>
                    {WASHES.map(item => {
                      const isOn = item.id === washId;
                      return (
                        <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setWashId(item.id)} style={{backgroundColor: TOWEL_COLOR[item.id]}} {...stylex.props(s.towel, isOn && s.towelOn)}>
                          <span {...stylex.props(s.peg, s.pegA)} />
                          <span {...stylex.props(s.peg, s.pegB)} />
                          <span {...stylex.props(s.washName)}>{item.name}</span>
                          <span {...stylex.props(s.washPrice)}>\${priceOf(item, pounds, coat)}</span>
                          <span>About {minutesOf(item, pounds, coat)} minutes</span>
                          <span {...stylex.props(s.gets)}>
                            {item.gets.map(get => (
                              <span key={get}>{get}</span>
                            ))}
                          </span>
                          <span {...stylex.props(s.picked)}>{isOn ? picked : 'Pick this one'}</span>
                          <span {...stylex.props(s.band)} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section ref={bookRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>{isBooked ? \`See you Saturday, \${called}\` : 'Tell us about the dog'}</h2>
                <p {...stylex.props(s.sub)}>{isBooked ? 'January 9. Bring the lead and a treat they like.' : 'Two minutes now, and we never ask again. Saturday, January 9.'}</p>
                <div {...stylex.props(s.book)}>
                  {isBooked ? (
                    <div role="status" {...stylex.props(s.group)} style={{gap: 22, justifyItems: 'start'}}>
                      <p {...stylex.props(s.body)}>
                        {wash.name} at {time}, \${price}, about {minutes} minutes. {allergies.length > 0 ? \`No \${allergies.join(' or ').toLowerCase()}.\` : 'No allergies.'} {hasCough ? '' : 'Ask your vet about kennel cough when you can. '}
                        We will text when {called} is dry. The badge is yours to post.
                      </p>
                      <Button size="lg" variant="secondary" label="Change something" xstyle={s.cta} onClick={() => setBooked(false)} />
                    </div>
                  ) : (
                    <div {...stylex.props(s.form)}>
                      <div {...stylex.props(s.names)}>
                        <TextInput
                          size="lg"
                          label="Dog’s name"
                          width="100%"
                          value={dogName}
                          onChange={value => {
                            setDogName(value.slice(0, 14));
                            setError('');
                          }}
                        />
                        <TextInput size="lg" label="Your mobile" width="100%" autoComplete="tel" value={phone} onChange={setPhone} placeholder="(207) 555-0100" />
                      </div>
                      <div {...stylex.props(s.group)}>
                        <h3 {...stylex.props(s.legend)}>Shots</h3>
                        <CheckboxInput
                          label="Rabies is up to date"
                          description="Maine law, so we have to ask"
                          value={hasRabies}
                          onChange={checked => {
                            setHasRabies(checked);
                            setError('');
                          }}
                        />
                        <CheckboxInput label="Kennel cough is up to date" description="Not required, but kind to the others" value={hasCough} onChange={setHasCough} />
                      </div>
                      <div {...stylex.props(s.group)}>
                        <h3 {...stylex.props(s.legend)}>Allergic to anything?</h3>
                        <div {...stylex.props(s.chips)}>
                          {ALLERGIES.map(item => (
                            <ToggleButton key={item} size="lg" label={item} isPressed={allergies.includes(item)} xstyle={[s.chip, allergies.includes(item) && s.chipOn]} onPressedChange={isPressed => setAllergies(before => (isPressed ? [...before, item] : before.filter(other => other !== item)))} />
                          ))}
                        </div>
                        <TextInput size="lg" label="What worries them?" isOptional width="100%" value={worry} onChange={setWorry} placeholder="The dryer, men with hats" />
                      </div>
                      <div {...stylex.props(s.group)}>
                        <h3 {...stylex.props(s.legend)}>Saturday’s tubs</h3>
                        <div role="group" aria-label="Saturday’s tubs" {...stylex.props(s.tubs)}>
                          {TUBS.map(tub => (
                            <TubSlot
                              key={tub.time}
                              time={tub.time}
                              isOpen={fits(tub, pounds)}
                              isOn={tub.time === time}
                              onPick={() => {
                                setTime(tub.time);
                                setError('');
                              }}
                            />
                          ))}
                        </div>
                        {pounds > 90 && <div {...stylex.props(s.quiet)}>At {pounds} pounds we need the big tub, so there are fewer times.</div>}
                      </div>
                      {error !== '' && (
                        <p role="alert" {...stylex.props(s.error)}>
                          {error}
                        </p>
                      )}
                      <div>
                        <Button size="lg" variant="primary" label={time ? \`Book \${called} for \${time}, $\${price}\` : \`Book \${called}\`} xstyle={[s.cta, s.wide]} onClick={book} />
                      </div>
                    </div>
                  )}

                  <div {...stylex.props(s.badgeSide)}>
                    <div {...stylex.props(s.frame)}>
                      <BookingBadge place={place} coat={coat} name={called} when={when} svgRef={badgeRef} />
                    </div>
                    <SegmentedControl size="lg" layout="fill" label="Where you will post it" value={place} onChange={value => setPlace(value as Place)}>
                      {PLACES.map(item => (
                        <SegmentedControlItem key={item.id} value={item.id} label={item.name} />
                      ))}
                    </SegmentedControl>
                    {isBooked ? (
                      <div {...stylex.props(s.share)}>
                        <Button size="lg" variant="primary" label="Save the picture" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} xstyle={s.cta} onClick={save} />
                        <Button size="lg" variant="secondary" label={isCopied ? 'Copied' : 'Copy the message'} icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />} xstyle={s.cta} onClick={copy} />
                      </div>
                    ) : (
                      <div {...stylex.props(s.quiet)}>Every booking gets a badge, sized for wherever you show off your dog.</div>
                    )}
                  </div>
                </div>
              </section>
            </main>

            <footer ref={footRef} {...stylex.props(s.foot)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <h2 {...stylex.props(s.h2)}>Three tubs, two groomers, no cages</h2>
                <div>
                  212 Congress Street
                  <br />
                  Portland, Maine
                  <br />
                  (207) 555-0118
                </div>
                <div>
                  Tuesday to Saturday, 8 to 4
                  <br />
                  Nails while you wait, $15
                  <br />
                  Cats on Wednesdays only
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