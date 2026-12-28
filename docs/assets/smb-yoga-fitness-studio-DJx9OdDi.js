var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Yoga, Pilates & Boutique Fitness Studio — the site for Net Loft, one room
 * above a working harbor.
 *
 * Frame: sticky header | loft scene | timetable beside the floor plan |
 * passes with a "how often" slider | teachers | visit and footer. The page
 * scrolls as one document.
 *
 * The timetable and the room are the same thing: every class row is drawn as
 * its twelve mats, "Reserve" takes the best open one, and the floor plan beside
 * the list lets a person move to another. Buying a pass changes what each
 * booking costs.
 *
 * Responsive contract:
 * - >=1024px: timetable and floor plan side by side, plan stays in view.
 * - 768-1023px: plan drops under the timetable.
 * - <768px: headline above the scene, day strip scrolls, plan opens in a sheet.
 *
 * Fixture policy: one fixed week (January 11-17, 2027), no clocks, randomness,
 * or network images. At night the loft scene changes to the evening class.
 */

import {useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {CheckIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Style = 'Yoga' | 'Pilates' | 'Strength';
type TeacherId = 'maren' | 'theo' | 'ana' | 'jun';

interface Session {
  id: string;
  day: number;
  time: string;
  mins: number;
  name: string;
  style: Style;
  teacher: TeacherId;
  taken: number;
}

const DAYS = [
  {short: 'Mon', long: 'Monday', date: 11},
  {short: 'Tue', long: 'Tuesday', date: 12},
  {short: 'Wed', long: 'Wednesday', date: 13},
  {short: 'Thu', long: 'Thursday', date: 14},
  {short: 'Fri', long: 'Friday', date: 15},
  {short: 'Sat', long: 'Saturday', date: 16},
  {short: 'Sun', long: 'Sunday', date: 17},
];

const SESSIONS: Session[] = [
  {id: 'm1', day: 0, time: '6:15 am', mins: 60, name: 'First light flow', style: 'Yoga', teacher: 'maren', taken: 8},
  {id: 'm2', day: 0, time: '9:30 am', mins: 50, name: 'Mat Pilates', style: 'Pilates', teacher: 'ana', taken: 11},
  {id: 'm3', day: 0, time: '12:10 pm', mins: 40, name: 'Lunch lift', style: 'Strength', teacher: 'theo', taken: 5},
  {id: 'm4', day: 0, time: '5:30 pm', mins: 60, name: 'Kettlebell basics', style: 'Strength', teacher: 'theo', taken: 12},
  {id: 'm5', day: 0, time: '7:00 pm', mins: 75, name: 'Slow evening yin', style: 'Yoga', teacher: 'jun', taken: 7},
  {id: 't1', day: 1, time: '7:00 am', mins: 50, name: 'Mat Pilates', style: 'Pilates', teacher: 'ana', taken: 6},
  {id: 't2', day: 1, time: '10:00 am', mins: 60, name: 'Yoga for stiff backs', style: 'Yoga', teacher: 'jun', taken: 9},
  {id: 't3', day: 1, time: '5:30 pm', mins: 60, name: 'Strong legs', style: 'Strength', teacher: 'theo', taken: 10},
  {id: 't4', day: 1, time: '6:45 pm', mins: 60, name: 'Vinyasa, level two', style: 'Yoga', teacher: 'maren', taken: 12},
  {id: 'w1', day: 2, time: '6:15 am', mins: 60, name: 'First light flow', style: 'Yoga', teacher: 'maren', taken: 4},
  {id: 'w2', day: 2, time: '9:30 am', mins: 60, name: 'Prenatal Pilates', style: 'Pilates', teacher: 'ana', taken: 7},
  {id: 'w3', day: 2, time: '12:10 pm', mins: 40, name: 'Lunch lift', style: 'Strength', teacher: 'theo', taken: 8},
  {id: 'w4', day: 2, time: '7:00 pm', mins: 75, name: 'Candle yin', style: 'Yoga', teacher: 'jun', taken: 11},
  {id: 'h1', day: 3, time: '7:00 am', mins: 50, name: 'Mat Pilates', style: 'Pilates', teacher: 'ana', taken: 3},
  {id: 'h2', day: 3, time: '10:00 am', mins: 60, name: 'Chair yoga', style: 'Yoga', teacher: 'jun', taken: 6},
  {id: 'h3', day: 3, time: '5:30 pm', mins: 60, name: 'Kettlebell basics', style: 'Strength', teacher: 'theo', taken: 9},
  {id: 'f1', day: 4, time: '6:15 am', mins: 60, name: 'First light flow', style: 'Yoga', teacher: 'maren', taken: 10},
  {id: 'f2', day: 4, time: '9:30 am', mins: 50, name: 'Mat Pilates', style: 'Pilates', teacher: 'ana', taken: 8},
  {id: 'f3', day: 4, time: '5:00 pm', mins: 45, name: 'Friday carry', style: 'Strength', teacher: 'theo', taken: 2},
  {id: 's1', day: 5, time: '8:00 am', mins: 60, name: 'Saturday strength', style: 'Strength', teacher: 'theo', taken: 11},
  {id: 's2', day: 5, time: '9:30 am', mins: 75, name: 'Long, slow flow', style: 'Yoga', teacher: 'maren', taken: 12},
  {id: 's3', day: 5, time: '11:15 am', mins: 50, name: 'Pilates from zero', style: 'Pilates', teacher: 'ana', taken: 5},
  {id: 'u1', day: 6, time: '9:00 am', mins: 60, name: 'Open house yoga', style: 'Yoga', teacher: 'jun', taken: 9},
  {id: 'u2', day: 6, time: '5:00 pm', mins: 75, name: 'Sunday yin', style: 'Yoga', teacher: 'maren', taken: 6},
];

const CAPACITY = 12;
/** The order the room fills in: people take the wall first, the front last. */
const FILL_ORDER = [8, 11, 4, 7, 9, 3, 10, 0, 5, 2, 6, 1];

interface Pass {
  id: string;
  name: string;
  price: number;
  unit: string;
  text: string;
  credits: number | null;
}
const PASSES: Pass[] = [
  {id: 'intro', name: 'Intro pack', price: 39, unit: 'three classes', text: 'For your first month. Try one of each and see what your body says the next day.', credits: 3},
  {id: 'ten', name: 'Ten classes', price: 180, unit: 'good for six months', text: 'For people with shifts, kids, or boats. Share it with one other person.', credits: 10},
  {id: 'month', name: 'Every class', price: 128, unit: 'a month', text: 'Come as often as you like. Stop any time before the first of the month.', credits: null},
];
const DROP_IN = 22;

interface Teacher {
  id: TeacherId;
  name: string;
  teaches: string;
  bio: string;
  back: string;
  skin: string;
  hair: string;
  top: string;
}
const TEACHERS: Teacher[] = [
  {id: 'maren', name: 'Maren Solberg', teaches: 'Yoga', bio: 'Opened the loft in 2017 after eleven years on ferries. Teaches the way she tied knots: slowly, twice.', back: '#F2B79A', skin: '#F0C5A5', hair: '#C98A3C', top: '#1D5C58'},
  {id: 'theo', name: 'Theo Banks', teaches: 'Strength', bio: 'Used to coach rowers. Will ask what you carried this week, then load the bar to match it.', back: '#8FBDB4', skin: '#7B4B31', hair: '#1B1412', top: '#F0E7D6'},
  {id: 'ana', name: 'Ana Ribeiro', teaches: 'Pilates', bio: 'Trained as a physiotherapist and still thinks like one. Good with bad knees and new mothers.', back: '#F0D48A', skin: '#D9A078', hair: '#3A2018', top: '#C6533A'},
  {id: 'jun', name: 'Jun Akiyama', teaches: 'Yoga', bio: 'Leads the quiet classes. Talks less every year, and the waiting list gets longer.', back: '#A9BFD9', skin: '#EBC49C', hair: '#22222B', top: '#2C3E55'},
];
const teacherName = (id: TeacherId) => TEACHERS.find(t => t.id === id)?.name.split(' ')[0] ?? '';

function isDayEmpty(day: number, style: Style | 'All') {
  return !SESSIONS.some(x => x.day === day && (style === 'All' || x.style === style));
}

// ============= THEME =============

const theme = {
  '--color-accent': 'light-dark(#0F5653, #8AD1C4)',
  '--color-text-accent': 'light-dark(#0F5653, #9ADBCF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06201F)',
  '--color-accent-muted': 'light-dark(rgba(15, 86, 83, 0.1), rgba(138, 209, 196, 0.16))',
  '--color-neutral': 'light-dark(rgba(16, 48, 46, 0.07), rgba(222, 240, 236, 0.11))',
  '--color-background-body': 'light-dark(#EFF4F2, #0B1719)',
  '--color-background-surface': 'light-dark(#FFFFFF, #29454B)',
  '--color-background-card': 'light-dark(#FFFFFF, #132327)',
  '--color-text-primary': 'light-dark(#122B2A, #EAF3F1)',
  '--color-text-secondary': 'light-dark(#4B6260, #A5BBB8)',
  '--color-border': 'light-dark(rgba(16, 48, 46, 0.15), rgba(222, 240, 236, 0.16))',
  '--color-track': 'light-dark(rgba(16, 48, 46, 0.18), rgba(222, 240, 236, 0.22))',
  '--size-element-md': '44px',
  '--size-element-lg': '48px',
  '--radius-element': '10px',
  '--text-body-size': '16px',
  '--text-label-size': '15px',
  '--text-supporting-size': '14px',
  '--nl-coral': 'light-dark(#BC421D, #FF8E6B)',
  '--nl-coral-ink': 'light-dark(#FFFFFF, #2B0C03)',
  '--nl-coral-soft': 'light-dark(#FCE4DB, #3A2019)',
  '--nl-mat': 'light-dark(#B8CCC8, #35504F)',
  '--nl-wall': 'light-dark(#F7E9DD, #1A2A33)',
  '--nl-wall2': 'light-dark(#EFD5C2, #101D26)',
  '--nl-beam': 'light-dark(#A9704A, #2A211F)',
  '--nl-beam2': 'light-dark(#8A5636, #1C1615)',
  '--nl-sky1': 'light-dark(#9CC9D6, #0B1838)',
  '--nl-sky2': 'light-dark(#FFD9B4, #3A3C6B)',
  '--nl-sun': 'light-dark(#FFF7E2, #F4EBC8)',
  '--nl-hill': 'light-dark(#7FA7AE, #16264A)',
  '--nl-hill2': 'light-dark(#5E8E94, #0F1D3A)',
  '--nl-sea': 'light-dark(#6FAAB2, #14264D)',
  '--nl-glint': 'light-dark(#FFE9C9, #C9C48F)',
  '--nl-frame': 'light-dark(#35494A, #0A1114)',
  '--nl-floor': 'light-dark(#D99E6C, #4A3228)',
  '--nl-floor2': 'light-dark(#B97A4B, #2B1D18)',
  '--nl-shaft': 'light-dark(#FFEBC6, #FFC98A)',
  '--nl-lamp': 'light-dark(#E8D9C8, #FFD79A)',
} as CSSProperties;

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Bitstream Charter", Charter, Georgia, serif';
const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1023px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1280, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  header: {position: 'sticky', top: 0, zIndex: 5, backgroundColor: 'var(--color-background-body)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  headerIn: {display: 'flex', alignItems: 'center', gap: 8, height: 68},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: SERIF, fontSize: 25, whiteSpace: 'nowrap'},
  nav: {display: {default: 'flex', [PHONE]: 'none'}, gap: 4},

  btn: {paddingInline: 20},

  hero: {position: 'relative', backgroundColor: 'var(--nl-wall)'},
  heroWords: {position: {default: 'absolute', [NARROW]: 'static'}, insetInlineStart: 0, insetInlineEnd: 0, top: 88, pointerEvents: 'none', paddingBlock: {default: 0, [NARROW]: 36}},
  heroCol: {maxWidth: {default: 400, [NARROW]: 620}, pointerEvents: 'auto'},
  h1: {margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: {default: 54, [PHONE]: 44}, lineHeight: {default: '58px', [PHONE]: '48px'}, letterSpacing: '-0.02em', textWrap: 'balance'},
  lede: {marginBlock: '20px 26px', fontSize: 19, lineHeight: '29px', maxWidth: 400, color: 'var(--color-text-primary)'},
  scene: {display: 'block', width: '100%', height: {default: 'min(calc(100dvh - 68px), 800px)', [NARROW]: 480, [PHONE]: 350}},

  section: {paddingBlock: {default: 96, [PHONE]: 64}},
  h2: {margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: {default: 46, [PHONE]: 34}, lineHeight: {default: '52px', [PHONE]: '40px'}, letterSpacing: '-0.015em', textWrap: 'balance'},
  h3: {margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: 26, lineHeight: '32px'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},

  board: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 56, [NARROW]: 32}, alignItems: 'start'},
  boardHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 20, marginBlockEnd: 28},
  days: {display: 'flex', gap: 4, overflowX: 'auto', scrollbarWidth: 'none', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', marginInline: {default: 0, [PHONE]: -20}, paddingInline: {default: 0, [PHONE]: 16}},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2},
  day: {flexGrow: 1, flexShrink: 0, minWidth: 62, paddingBlock: '10px 14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, borderBottomWidth: 3, borderBottomStyle: 'solid', borderBottomColor: 'transparent', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}},
  dayOn: {borderBottomColor: 'var(--nl-coral)', color: 'var(--color-text-primary)'},
  dayNum: {fontFamily: SERIF, fontSize: 28, lineHeight: '32px'},
  dayNone: {opacity: 0.5},

  row: {display: 'grid', gridTemplateColumns: {default: '104px minmax(0, 1fr) 118px 132px', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: 10, alignItems: 'center', paddingBlock: 20, paddingInline: {default: 14, [PHONE]: 0}, marginInline: {default: -14, [PHONE]: 0}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', borderRadius: 0},
  rowOn: {backgroundColor: {default: 'var(--color-background-card)', [PHONE]: 'transparent'}},
  when: {fontVariantNumeric: 'tabular-nums', fontSize: 17, fontWeight: 600, whiteSpace: 'nowrap', gridColumn: {default: 'auto', [PHONE]: '1 / 2'}},
  mins: {display: {default: 'block', [PHONE]: 'inline'}, marginInlineStart: {default: 0, [PHONE]: 8}, fontWeight: 400, fontSize: 15, color: 'var(--color-text-secondary)'},
  what: {textAlign: 'start', gridColumn: {default: 'auto', [PHONE]: '1 / 2'}},
  whatName: {display: 'block', fontFamily: SERIF, fontSize: 22, lineHeight: '28px', textDecorationLine: {default: 'none', ':hover': 'underline'}, textDecorationThickness: 1, textUnderlineOffset: 4},
  mats: {gridColumn: {default: 'auto', [PHONE]: '1 / 2'}, minWidth: 0},
  matsText: {display: 'block', marginBlockStart: 4, fontSize: 14, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  low: {color: 'var(--nl-coral)', fontWeight: 600},
  act: {display: 'flex', justifyContent: 'end', gridColumn: {default: 'auto', [PHONE]: '2 / 3'}, gridRow: {default: 'auto', [PHONE]: '1 / 4'}},
  empty: {paddingBlock: 40},

  plan: {position: {default: 'sticky', [NARROW]: 'static'}, top: 92, backgroundColor: 'var(--color-background-card)', borderRadius: 18, padding: 24, display: {default: 'block', [PHONE]: 'none'}},
  planTop: {display: 'flex', justifyContent: 'space-between', gap: 12, marginBlockEnd: 16},
  room: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, padding: 14, borderRadius: 12, backgroundColor: 'var(--nl-floor)', backgroundImage: 'repeating-linear-gradient(90deg, rgba(60, 25, 8, 0.13) 0 1px, transparent 1px 22px)'},
  roomWall: {display: 'flex', justifyContent: 'space-between', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', marginBlock: '6px'},
  mat: {height: 74, borderRadius: 7, display: 'grid', placeItems: 'center', fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  matOpen: {backgroundColor: {default: '#FFF6E9', ':hover': '#FFFFFF'}, color: '#3A2416'},
  matTaken: {backgroundColor: 'rgba(50, 22, 8, 0.34)', color: '#FFF1E0', cursor: 'not-allowed'},
  matMine: {backgroundColor: 'var(--nl-coral)', color: 'var(--nl-coral-ink)'},
  mine: {marginBlockStart: 20, paddingBlockStart: 18, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  mineRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44, fontSize: 16},

  sheet: {paddingBlock: '14px 12px'},
  barWrap: {display: {default: 'none', [PHONE]: 'block'}, position: 'sticky', bottom: 0, zIndex: 4, padding: 12, backgroundColor: 'var(--color-background-card)', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},

  often: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 72, [NARROW]: 36}, alignItems: 'start'},
  oftenBand: {backgroundColor: 'var(--color-background-card)'},
  slide: {marginBlockStart: 32, maxWidth: 440},
  answer: {marginBlockStart: 26, fontFamily: SERIF, fontSize: 24, lineHeight: '33px'},
  passes: {display: 'flex', flexDirection: 'column'},
  pass: {display: 'grid', gridTemplateColumns: {default: '132px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 24, rowGap: 8, alignItems: 'center', paddingBlock: 24, paddingInline: {default: 20, [PHONE]: 16}, marginInline: {default: -20, [PHONE]: -16}, borderRadius: 16},
  passBest: {backgroundColor: 'var(--nl-coral-soft)'},
  price: {fontFamily: SERIF, fontSize: 50, lineHeight: '52px', letterSpacing: '-0.02em', fontVariantNumeric: 'lining-nums'},
  passText: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: '2'}},

  people: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 28, [PHONE]: 36}, marginBlockStart: 40},
  face: {display: 'block', width: '100%', aspectRatio: {default: '4 / 5', [PHONE]: '4 / 3.4'}, borderRadius: 16, marginBlockEnd: 16},
  personLink: {marginBlockStart: 8, minHeight: 44, color: 'var(--color-text-accent)', fontWeight: 600, fontSize: 16, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 4},

  footer: {backgroundColor: '#0D3433', color: '#EAF3F1', paddingBlock: {default: 64, [PHONE]: 48}},
  footIn: {display: 'grid', gridTemplateColumns: {default: '2fr 1fr 1fr', [PHONE]: 'minmax(0, 1fr)'}, gap: 32},
  footBig: {margin: 0, color: '#EAF3F1', fontFamily: SERIF, fontWeight: 400, fontSize: {default: 38, [PHONE]: 30}, lineHeight: {default: '44px', [PHONE]: '36px'}, maxWidth: 460},
  footText: {margin: 0, color: '#BFD5D1', fontSize: 16, lineHeight: '26px'},
});

// ============= PICTURES =============

/** One limb. Figures are drawn from joints so a pose is only a few numbers. */
function Limb({d, w, c}: {d: string; w: number; c: string}) {
  return <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

interface Look {
  x: number;
  y: number;
  k: number;
  skin: string;
  hair: string;
  top: string;
  legs: string;
}

function TreePose({x, y, k, skin, hair, top, legs}: Look) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
      <ellipse cx="6" cy="4" rx="52" ry="7" fill="#2B1208" opacity="0.28" />
      <Limb d="M-1 -8 L10 -2" w={11} c={skin} />
      <Limb d="M4 -128 L2 -66 L0 -14" w={21} c={legs} />
      <Limb d="M2 -62 L0 -14" w={16} c={legs} />
      <Limb d="M-4 -124 L-54 -92 L-6 -70" w={20} c={legs} />
      <Limb d="M-10 -72 L0 -84" w={11} c={skin} />
      <path d="M-18 -128 Q-15 -165 -22 -205 Q0 -214 22 -205 Q15 -165 19 -128 Q0 -118 -18 -128Z" fill={top} />
      <Limb d="M-20 -203 L-31 -246 L-3 -292" w={10} c={skin} />
      <Limb d="M20 -203 L31 -246 L3 -292" w={10} c={skin} />
      <Limb d="M0 -212 L0 -224" w={13} c={skin} />
      <ellipse cx="0" cy="-238" rx="15" ry="18" fill={skin} />
      <path d="M-16 -236 Q-18 -260 0 -260 Q18 -260 16 -236 Q10 -248 0 -248 Q-10 -248 -16 -236Z" fill={hair} />
      <circle cx="0" cy="-264" r="8.5" fill={hair} />
    </g>
  );
}

function WarriorPose({x, y, k, skin, hair, top, legs}: Look) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
      <ellipse cx="-8" cy="4" rx="124" ry="8" fill="#2B1208" opacity="0.28" />
      <Limb d="M-108 -4 L-120 -10" w={11} c={skin} />
      <Limb d="M4 -92 L-58 -48 L-104 -8" w={21} c={legs} />
      <Limb d="M74 -4 L92 -3" w={11} c={skin} />
      <Limb d="M6 -92 L76 -86 L74 -12" w={21} c={legs} />
      <path d="M-15 -92 Q-13 -130 -20 -168 Q0 -178 20 -168 Q15 -130 22 -92 Q4 -80 -15 -92Z" fill={top} />
      <Limb d="M-18 -164 L-60 -166 L-104 -163" w={10} c={skin} />
      <Limb d="M18 -164 L60 -166 L106 -163" w={10} c={skin} />
      <Limb d="M1 -174 L2 -188" w={13} c={skin} />
      <ellipse cx="4" cy="-202" rx="15" ry="17" fill={skin} />
      <path d="M-13 -196 Q-18 -223 5 -223 Q20 -222 19 -206 Q8 -214 -2 -204 Q-4 -194 -13 -196Z" fill={hair} />
      <path d="M-8 -216 Q-32 -214 -30 -188 Q-20 -196 -10 -204Z" fill={hair} />
    </g>
  );
}

function DogPose({x, y, k, skin, hair, top, legs}: Look) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
      <ellipse cx="-16" cy="4" rx="108" ry="8" fill="#2B1208" opacity="0.28" />
      <Limb d="M64 -4 L54 -2" w={11} c={skin} />
      <Limb d="M0 -124 L36 -62 L64 -12" w={21} c={legs} />
      <Limb d="M-58 -60 L-86 -28 L-110 -3" w={11} c={skin} />
      <ellipse cx="-50" cy="-34" rx="14" ry="17" transform="rotate(24 -50 -34)" fill={skin} />
      <path d="M-38 -28 Q-36 -10 -54 -14 Q-68 -20 -64 -34 Q-54 -22 -38 -28Z" fill={hair} />
      <path d="M10 -136 Q-22 -134 -70 -74 Q-72 -56 -56 -50 Q-24 -78 12 -112Z" fill={top} />
      <Limb d="M2 -122 L10 -116" w={24} c={legs} />
    </g>
  );
}

function SeatedPose({x, y, k, skin, hair, top, legs}: Look) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
      <ellipse cx="0" cy="4" rx="78" ry="9" fill="#2B1208" opacity="0.28" />
      <Limb d="M-12 -22 L-56 -14 L14 -6" w={20} c={legs} />
      <Limb d="M12 -22 L56 -14 L-14 -6" w={20} c={legs} />
      <path d="M-20 -20 Q-15 -60 -23 -98 Q0 -108 23 -98 Q15 -60 20 -20 Q0 -10 -20 -20Z" fill={top} />
      <Limb d="M-21 -95 L-36 -56 L-52 -26" w={10} c={skin} />
      <Limb d="M21 -95 L36 -56 L52 -26" w={10} c={skin} />
      <Limb d="M0 -104 L0 -118" w={13} c={skin} />
      <ellipse cx="0" cy="-132" rx="15" ry="18" fill={skin} />
      <path d="M-17 -120 Q-22 -156 0 -155 Q22 -156 17 -120 Q18 -140 6 -145 Q-12 -146 -17 -120Z" fill={hair} />
    </g>
  );
}

const WINDOWS = [560, 852, 1144];

function LoftScene() {
  return (
    <svg viewBox="0 0 1440 800" preserveAspectRatio="xMaxYMax slice" role="img" aria-label="The loft: four people practicing on mats in front of tall windows over the harbor" {...stylex.props(s.scene)}>
      <defs>
        <linearGradient id="nl-wall-g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--nl-wall)" />
          <stop offset="1" stopColor="var(--nl-wall2)" />
        </linearGradient>
        <linearGradient id="nl-sky-g" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--nl-sky1)" />
          <stop offset="1" stopColor="var(--nl-sky2)" />
        </linearGradient>
        <linearGradient id="nl-floor-g" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--nl-floor)" />
          <stop offset="1" stopColor="var(--nl-floor2)" />
        </linearGradient>
        <linearGradient id="nl-shaft-g" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--nl-shaft)" stopOpacity="0.72" />
          <stop offset="1" stopColor="var(--nl-shaft)" stopOpacity="0.1" />
        </linearGradient>
        <radialGradient id="nl-glow">
          <stop offset="0" stopColor="var(--nl-sun)" stopOpacity="0.85" />
          <stop offset="1" stopColor="var(--nl-sun)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="nl-lampglow">
          <stop offset="0" stopColor="var(--nl-lamp)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--nl-lamp)" stopOpacity="0" />
        </radialGradient>
        <clipPath id="nl-panes">
          {WINDOWS.map(x => (
            <path key={x} d={\`M\${x} 520 V200 Q\${x} 116 \${x + 126} 116 Q\${x + 252} 116 \${x + 252} 200 V520Z\`} />
          ))}
        </clipPath>
        <filter id="nl-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id="nl-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0 0.05  0 0 0 0.5 -0.14" />
        </filter>
      </defs>

      <rect width="1440" height="560" fill="url(#nl-wall-g)" />

      <g clipPath="url(#nl-panes)">
        <rect x="540" y="100" width="880" height="430" fill="url(#nl-sky-g)" />
        <circle cx="1010" cy="318" r="170" fill="url(#nl-glow)" />
        <circle cx="1010" cy="318" r="34" fill="var(--nl-sun)" />
        <path d="M540 372 Q640 322 740 350 T930 356 T1120 338 T1300 352 T1420 330 V420 H540Z" fill="var(--nl-hill)" />
        <path d="M540 396 Q600 372 690 388 T860 392 L900 396 H540Z" fill="var(--nl-hill2)" />
        <path d="M1180 396 Q1260 362 1330 378 T1420 370 V396Z" fill="var(--nl-hill2)" />
        <rect x="540" y="394" width="880" height="140" fill="var(--nl-sea)" />
        {[402, 412, 424, 438, 456, 478].map((y, i) => (
          <path key={y} d={\`M\${1010 - 16 - i * 13} \${y} h\${32 + i * 26}\`} stroke="var(--nl-glint)" strokeWidth={2 + i * 0.7} strokeLinecap="round" strokeDasharray={\`\${16 + i * 5} \${7 + i * 3}\`} opacity="0.85" />
        ))}
        <g transform="translate(700 424)">
          <path d="M-52 0 H54 L42 20 H-42Z" fill="#B8432B" />
          <path d="M-52 0 H54 L51 5 H-50Z" fill="#F5E7D3" />
          <rect x="-24" y="-24" width="34" height="24" fill="#F5E7D3" />
          <rect x="-18" y="-18" width="9" height="9" fill="var(--nl-lamp)" />
          <rect x="-4" y="-18" width="9" height="9" fill="var(--nl-lamp)" />
          <path d="M24 0 V-52 M24 -48 L52 0 M24 -48 L-24 -24" stroke="#3E4B4C" strokeWidth="2.5" fill="none" />
        </g>
        <g transform="translate(1290 416)">
          <path d="M-26 0 H28 L20 11 H-20Z" fill="#234A56" />
          <path d="M0 -4 V-58 L30 -8Z" fill="#FBF1E2" />
          <path d="M-3 -4 V-50 L-20 -8Z" fill="#EFC9A4" />
        </g>
        <path d="M560 520 L560 480 H1420 V520Z" fill="var(--nl-hill2)" opacity="0.6" />
        {[590, 664, 738, 812, 886, 960, 1034, 1108, 1182, 1256, 1330, 1404].map(x => (
          <rect key={x} x={x} y="462" width="9" height="60" fill="var(--nl-frame)" opacity="0.85" />
        ))}
      </g>

      {WINDOWS.map(x => (
        <g key={x} fill="none" stroke="var(--nl-frame)">
          <path d={\`M\${x} 520 V200 Q\${x} 116 \${x + 126} 116 Q\${x + 252} 116 \${x + 252} 200 V520Z\`} strokeWidth="9" />
          <path d={\`M\${x + 84} 122 V520 M\${x + 168} 122 V520 M\${x} 226 H\${x + 252} M\${x} 326 H\${x + 252} M\${x} 426 H\${x + 252}\`} strokeWidth="4" />
          <path d={\`M\${x - 14} 526 H\${x + 266}\`} strokeWidth="12" stroke="var(--nl-beam)" />
        </g>
      ))}

      <path d="M0 0 H1440 V52 H0Z" fill="var(--nl-beam2)" />
      {[60, 340, 620, 900, 1180, 1420].map(x => (
        <path key={x} d={\`M\${x} 0 h34 v70 h-34Z\`} fill="var(--nl-beam)" />
      ))}
      <path d="M0 52 H1440 V66 H0Z" fill="var(--nl-beam)" />

      <path d="M0 552 H1440 V800 H0Z" fill="url(#nl-floor-g)" />
      <path d="M0 540 H1440 V554 H0Z" fill="var(--nl-beam)" />
      {Array.from({length: 23}, (_, i) => (
        <path key={i} d={\`M\${720 + (i - 11) * 78} 554 L\${720 + (i - 11) * 172} 800\`} stroke="var(--nl-beam2)" strokeWidth="1.6" opacity="0.34" />
      ))}
      <g filter="url(#nl-soft)">
        {WINDOWS.map(x => (
          <path key={x} d={\`M\${x + 4} 556 H\${x + 248} L\${x + 150} 800 H\${x - 210}Z\`} fill="url(#nl-shaft-g)" />
        ))}
      </g>

      <path d="M1118 60 V168" stroke="var(--nl-frame)" strokeWidth="3" />
      <g transform="translate(1118 168)">
        <circle r="120" fill="url(#nl-lampglow)" />
        <path d="M-40 16 Q-34 -16 0 -18 Q34 -16 40 16Z" fill="#C6533A" />
        <ellipse cy="16" rx="40" ry="6" fill="var(--nl-lamp)" />
      </g>

      <g transform="translate(70 610)">
        <ellipse cx="52" cy="104" rx="120" ry="12" fill="#2B1208" opacity="0.24" />
        <path d="M14 34 H92 L82 102 H24Z" fill="#C6533A" />
        <path d="M10 24 H96 V40 H10Z" fill="#D86A4F" />
        {[
          'M52 26 Q30 -60 -34 -76 Q-20 -14 52 26Z',
          'M52 26 Q58 -90 20 -148 Q-6 -70 52 26Z',
          'M52 26 Q72 -80 118 -120 Q124 -40 52 26Z',
          'M52 26 Q100 -40 164 -40 Q132 18 52 26Z',
          'M52 26 Q12 -16 -60 -10 Q-22 30 52 26Z',
        ].map((d, i) => (
          <path key={d} d={d} fill={i % 2 ? '#2F7A66' : '#1F5F53'} />
        ))}
      </g>
      <g transform="translate(300 640)">
        <ellipse cx="86" cy="72" rx="118" ry="10" fill="#2B1208" opacity="0.24" />
        {[
          [0, 40, '#0F5653'],
          [58, 40, '#D9532F'],
          [116, 40, '#E9B65B'],
          [29, -8, '#7FA7AE'],
          [87, -8, '#8A4A5E'],
        ].map(([x, y, c]) => (
          <g key={\`\${x}-\${y}\`} transform={\`translate(\${x} \${y})\`}>
            <circle cx="28" cy="0" r="28" fill={String(c)} />
            <path d="M28 -19 a19 19 0 1 1 -14 6 M28 -10 a10 10 0 1 1 -8 4" fill="none" stroke="#FFF6E9" strokeOpacity="0.55" strokeWidth="2.6" />
          </g>
        ))}
      </g>

      <path d="M628 640 H760 L742 668 H590Z" fill="#E9B65B" />
      <path d="M786 706 H948 L934 744 H742Z" fill="#8A4A5E" />
      <path d="M990 648 H1240 L1232 680 H966Z" fill="#0F5653" />
      <path d="M1150 726 H1432 L1440 768 H1126Z" fill="#C6533A" />
      <SeatedPose x={680} y={656} k={0.92} skin="#D9A078" hair="#3A2018" top="#F5EBDD" legs="#3C4F63" />
      <WarriorPose x={1112} y={668} k={0.98} skin="#7B4B31" hair="#1B1412" top="#E9B65B" legs="#20383A" />
      <TreePose x={858} y={728} k={1.06} skin="#F0C5A5" hair="#A8652E" top="#D9532F" legs="#1F3F4A" />
      <DogPose x={1302} y={750} k={1.06} skin="#EBC49C" hair="#22222B" top="#7FA7AE" legs="#33283C" />
      <rect width="1440" height="800" filter="url(#nl-grain)" opacity="0.5" />
    </svg>
  );
}

function Portrait({who}: {who: Teacher}) {
  const id = \`nl-p-\${who.id}\`;
  return (
    <svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label={\`Portrait of \${who.name}\`} {...stylex.props(s.face)}>
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="1" stopColor="#2B1208" stopOpacity="0.24" />
        </linearGradient>
      </defs>
      <rect width="240" height="300" fill={who.back} />
      <path d="M150 0 H240 V300 H196Z" fill="#FFFFFF" opacity="0.22" />
      {who.id === 'maren' && <path d="M66 128 Q58 48 122 46 Q186 48 176 132 Q188 186 168 214 L80 214 Q54 180 66 128Z" fill={who.hair} />}
      {who.id === 'ana' && <path d="M62 140 Q46 40 122 40 Q196 40 180 140 Q196 160 176 178 Q120 200 66 178 Q46 160 62 140Z" fill={who.hair} />}
      <path d="M22 300 Q26 232 88 218 L120 212 L152 218 Q214 232 220 300Z" fill={who.top} />
      <path d="M98 176 H142 V214 Q120 242 98 214Z" fill={who.skin} />
      <path d="M98 184 Q120 206 142 184 V194 Q120 216 98 196Z" fill="#3A1408" opacity="0.2" />
      <path d="M78 116 Q78 66 120 66 Q162 66 162 116 Q162 166 120 192 Q78 166 78 116Z" fill={who.skin} />
      <path d="M126 68 Q162 72 162 116 Q160 164 120 192 Q146 160 146 116 Q146 84 126 68Z" fill="#3A1408" opacity="0.1" />
      {who.id === 'maren' && <path d="M74 122 Q74 58 122 58 Q168 60 166 122 Q156 92 128 78 Q100 92 74 122Z" fill={who.hair} />}
      {who.id === 'theo' && (
        <>
          <path d="M76 108 Q74 52 120 52 Q166 52 164 108 Q158 84 120 80 Q82 84 76 108Z" fill={who.hair} />
          <path d="M80 130 Q82 176 120 194 Q158 176 160 130 Q154 156 138 156 Q120 146 102 156 Q86 156 80 130Z" fill={who.hair} />
        </>
      )}
      {who.id === 'ana' && <path d="M76 118 Q72 56 122 54 Q170 56 164 118 Q160 88 108 76 Q92 96 76 118Z" fill={who.hair} />}
      {who.id === 'jun' && <path d="M74 122 Q66 48 124 46 Q178 48 166 122 Q162 100 154 92 L142 98 L130 88 L114 98 L98 90 L84 100Z" fill={who.hair} />}
      <path d="M94 113 q8 -6 16 -1 M130 112 q8 -5 16 1" stroke={who.hair} strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M96 126 q7 5 14 0 M130 126 q7 5 14 0" stroke="#22130C" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M121 122 Q126 138 117 142" stroke="#3A1408" strokeOpacity="0.4" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M105 158 Q120 171 136 157" stroke="#8C2F22" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      {who.id === 'jun' && <path d="M88 122 h26 v14 h-26Z M126 122 h26 v14 h-26Z M114 127 h12" fill="none" stroke="#22222B" strokeWidth="2.4" />}
      <rect width="240" height="300" fill={\`url(#\${id})\`} />
    </svg>
  );
}

/** Twelve little mats: filled is taken, coral is yours. */
function MatRow({taken, mine}: {taken: Set<number>; mine: number | undefined}) {
  return (
    <svg width="116" height="16" viewBox="0 0 116 16" aria-hidden="true" style={{display: 'block'}}>
      {Array.from({length: CAPACITY}, (_, i) => {
        const isMine = mine === i;
        const isTaken = taken.has(i);
        return <rect key={i} x={i * 9.8} y={isMine ? 0 : 2} width="7" height={isMine ? 16 : 12} rx="2" fill={isMine ? 'var(--nl-coral)' : isTaken ? 'var(--color-text-secondary)' : 'transparent'} stroke={isMine ? 'var(--nl-coral)' : 'var(--color-text-secondary)'} strokeOpacity={isTaken || isMine ? 1 : 0.55} />;
      })}
    </svg>
  );
}

// ============= PAGE =============

export default function SmbYogaFitnessStudio() {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [day, setDay] = useState(0);
  const [style, setStyle] = useState<Style | 'All'>('All');
  const [pickedId, setPickedId] = useState('m1');
  const [booked, setBooked] = useState<Record<string, number>>({});
  const [waiting, setWaiting] = useState<string[]>([]);
  const [passId, setPassId] = useState<string | null>(null);
  const [perWeek, setPerWeek] = useState(2);
  const [isSheetOpen, setSheetOpen] = useState(false);
  const boardRef = useRef<HTMLElement>(null);
  const passRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const shown = SESSIONS.filter(x => x.day === day && (style === 'All' || x.style === style));
  const picked = SESSIONS.find(x => x.id === pickedId) ?? SESSIONS[0];
  const takenMats = (x: Session) => new Set(FILL_ORDER.slice(0, x.taken));
  const mine = SESSIONS.filter(x => booked[x.id] !== undefined);
  const pass = PASSES.find(x => x.id === passId);
  const left = pass?.credits == null ? null : pass.credits - mine.length;

  const chooseDay = (next: number, nextStyle: Style | 'All' = style) => {
    setDay(next);
    setStyle(nextStyle);
    const first = SESSIONS.find(x => x.day === next && (nextStyle === 'All' || x.style === nextStyle));
    if (first) setPickedId(first.id);
  };
  const reserve = (x: Session) => {
    setPickedId(x.id);
    const taken = takenMats(x);
    const best = [1, 2, 0, 3, 5, 6, 4, 7, 9, 10, 8, 11].find(i => !taken.has(i));
    if (best === undefined) return;
    setBooked(before => ({...before, [x.id]: best}));
  };
  const cancel = (id: string) =>
    setBooked(before => {
      const next = {...before};
      delete next[id];
      return next;
    });
  const toggleWait = (id: string) => setWaiting(before => (before.includes(id) ? before.filter(x => x !== id) : [...before, id]));

  const monthly = Math.round(perWeek * 4.33);
  const bestPass = monthly * 18 > 128 ? 'month' : 'ten';
  const paying = pass ? (left === null ? \`Included in \${pass.name.toLowerCase()}\` : left >= 0 ? \`\${pass.name}, \${left} left after this week\` : \`\${pass.name} is used up, \${-left} at $\${DROP_IN}\`) : \`$\${DROP_IN} each at the desk, or start with a pass\`;

  const pickedTaken = takenMats(picked);
  const pickedMine = booked[picked.id];
  const floorPlan = (
    <>
      <div {...stylex.props(s.planTop)}>
        <div>
          <h3 {...stylex.props(s.h3)}>{picked.name}</h3>
          <p {...stylex.props(s.quiet)}>
            {DAYS[picked.day].long} {picked.time}, {teacherName(picked.teacher)}
          </p>
        </div>
      </div>
      <div {...stylex.props(s.roomWall)}>
        <span>Harbor windows</span>
        <span>{pickedMine === undefined ? 'Pick a mat' : \`You have mat \${pickedMine + 1}\`}</span>
      </div>
      <div role="group" aria-label={\`Mats for \${picked.name}\`} {...stylex.props(s.room)}>
        {Array.from({length: CAPACITY}, (_, i) => {
          const isMine = pickedMine === i;
          const isTaken = pickedTaken.has(i);
          return (
            <button
              key={i}
              type="button"
              disabled={isTaken}
              aria-pressed={isMine}
              aria-label={isTaken ? \`Mat \${i + 1}, taken\` : isMine ? \`Mat \${i + 1}, yours\` : \`Mat \${i + 1}, open\`}
              onClick={() => (isMine ? cancel(picked.id) : setBooked(before => ({...before, [picked.id]: i})))}
              {...stylex.props(s.tap, s.mat, isTaken ? s.matTaken : s.matOpen, isMine && s.matMine)}>
              {isMine ? 'You' : isTaken ? <Icon icon={XIcon} size="sm" color="inherit" /> : i + 1}
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.mine)}>
        <strong>{mine.length === 0 ? 'Nothing booked yet' : mine.length === 1 ? 'One class this week' : \`\${mine.length} classes this week\`}</strong>
        {mine.map(x => (
          <div key={x.id} {...stylex.props(s.mineRow)}>
            <span>
              {DAYS[x.day].short} {x.time}, mat {booked[x.id] + 1}
            </span>
            <Button variant="ghost" label={\`Cancel \${x.name}\`} onClick={() => cancel(x.id)}>
              Cancel
            </Button>
          </div>
        ))}
        <p {...stylex.props(s.quiet)}>{paying}</p>
      </div>
    </>
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.wrap, s.headerIn)}>
          <div {...stylex.props(s.brand)}>
            <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
              <path d="M2 28 V14 Q2 2 17 2 Q32 2 32 14 V28Z" fill="var(--color-accent)" />
              <path d="M2 20 q7.5 -7 15 0 t15 0 V28 H2Z" fill="var(--nl-coral)" />
            </svg>
            Net Loft
          </div>
          <nav aria-label="Main" {...stylex.props(s.nav)}>
            <Button variant="ghost" label="Classes" onClick={() => go(boardRef)} />
            <Button variant="ghost" label="Passes" onClick={() => go(passRef)} />
            <Button variant="ghost" label="Teachers" onClick={() => go(peopleRef)} />
          </nav>
          <Button variant="primary" xstyle={s.btn} label="Book a mat" onClick={() => go(boardRef)} />
        </div>
      </header>

      <main>
        <section {...stylex.props(s.hero)}>
          <div {...stylex.props(s.heroWords)}>
            <div {...stylex.props(s.wrap)}>
              <div {...stylex.props(s.heroCol)}>
                <h1 {...stylex.props(s.h1)}>Move slowly, above the harbor</h1>
                <p {...stylex.props(s.lede)}>Yoga, Pilates, and strength in a room where they used to mend nets. Twelve mats, so we learn your name.</p>
                <Button variant="primary" xstyle={s.btn} size="lg" label="See this week’s classes" onClick={() => go(boardRef)} />
              </div>
            </div>
          </div>
          <LoftScene />
        </section>

        <section ref={boardRef} id="classes" style={{scrollMarginTop: 68}} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.boardHead)}>
            <h2 {...stylex.props(s.h2)}>The week of January 11</h2>
            <SegmentedControl label="Style of class" value={style} onChange={value => chooseDay(day, value as Style | 'All')}>
              <SegmentedControlItem value="All" label="All" />
              <SegmentedControlItem value="Yoga" label="Yoga" />
              <SegmentedControlItem value="Pilates" label="Pilates" />
              <SegmentedControlItem value="Strength" label="Strength" />
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.board)}>
            <div>
              <div role="group" aria-label="Day" {...stylex.props(s.days)}>
                {DAYS.map((d, i) => {
                  const isOn = i === day;
                  const hasNone = isDayEmpty(i, style);
                  return (
                    <button key={d.short} type="button" aria-pressed={isOn} aria-label={\`\${d.long} \${d.date}\`} onClick={() => chooseDay(i)} {...stylex.props(s.tap, s.day, isOn && s.dayOn, hasNone && s.dayNone)}>
                      <span>{d.short}</span>
                      <span {...stylex.props(s.dayNum)}>{d.date}</span>
                    </button>
                  );
                })}
              </div>
              {shown.length === 0 && (
                <div {...stylex.props(s.empty)}>
                  <h3 {...stylex.props(s.h3)}>
                    No {style.toLowerCase()} on {DAYS[day].long}
                  </h3>
                  <p {...stylex.props(s.quiet)}>Pick another day above, or see everything we teach that day.</p>
                  <Button variant="secondary" xstyle={s.btn} label={\`Show all of \${DAYS[day].long}\`} onClick={() => chooseDay(day, 'All')} style={{marginTop: 16}} />
                </div>
              )}
              {shown.map(x => {
                const seat = booked[x.id];
                const isMine = seat !== undefined;
                const open = CAPACITY - x.taken - (isMine ? 1 : 0);
                const isFull = x.taken >= CAPACITY;
                const isWaiting = waiting.includes(x.id);
                const isOn = x.id === picked.id;
                const isLow = open <= 2 && !isMine;
                return (
                  <article key={x.id} {...stylex.props(s.row, isOn && s.rowOn)}>
                    <div {...stylex.props(s.when)}>
                      {x.time}
                      <span {...stylex.props(s.mins)}>{x.mins} min</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPickedId(x.id);
                        if (isPhone) setSheetOpen(true);
                      }}
                      {...stylex.props(s.tap, s.what)}>
                      <span {...stylex.props(s.whatName)}>{x.name}</span>
                      <span {...stylex.props(s.quiet)}>with {teacherName(x.teacher)}</span>
                    </button>
                    <div {...stylex.props(s.mats)}>
                      <MatRow taken={takenMats(x)} mine={seat} />
                      <span {...stylex.props(s.matsText, isLow && s.low)}>{isMine ? \`Mat \${seat + 1} is yours\` : isFull ? (isWaiting ? 'Second in line' : 'Full, 1 waiting') : open === 1 ? '1 mat left' : \`\${open} mats left\`}</span>
                    </div>
                    <div {...stylex.props(s.act)}>
                      {isMine ? (
                        <Button variant="secondary" xstyle={s.btn} label={\`Cancel \${x.name}, \${x.time}\`} icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} onClick={() => cancel(x.id)}>
                          Booked
                        </Button>
                      ) : isFull ? (
                        <Button variant="secondary" xstyle={s.btn} label={isWaiting ? \`Leave the waitlist for \${x.name}\` : \`Join the waitlist for \${x.name}\`} onClick={() => toggleWait(x.id)}>
                          {isWaiting ? 'Waiting' : 'Waitlist'}
                        </Button>
                      ) : (
                        <Button variant="primary" xstyle={s.btn} label={\`Reserve \${x.name}, \${x.time}\`} onClick={() => reserve(x)}>
                          Reserve
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <aside aria-label="Floor plan" {...stylex.props(s.plan)}>
              {!isPhone && floorPlan}
            </aside>
          </div>
        </section>

        <section ref={passRef} style={{scrollMarginTop: 68}} {...stylex.props(s.oftenBand)}>
          <div {...stylex.props(s.wrap, s.section)}>
            <div {...stylex.props(s.often)}>
              <div>
                <h2 {...stylex.props(s.h2)}>Pay for how often you really come</h2>
                <div {...stylex.props(s.slide)}>
                  <Slider label="Classes in a normal week" min={1} max={6} value={perWeek} onChange={(value: number) => setPerWeek(value)} valueDisplay="text" formatValue={value => (value === 1 ? '1 class' : \`\${value} classes\`)} />
                </div>
                <p aria-live="polite" {...stylex.props(s.answer)}>
                  {bestPass === 'month' ? \`At about \${monthly} classes a month, every class works out at $\${(128 / monthly).toFixed(2)} each.\` : \`At about \${monthly} classes a month, ten classes is cheaper than the monthly pass, and lasts you about ten weeks.\`}
                </p>
              </div>
              <div {...stylex.props(s.passes)}>
                {PASSES.map(item => {
                  const isMine = item.id === passId;
                  const isBest = item.id === bestPass;
                  return (
                    <article key={item.id} {...stylex.props(s.pass, isBest && s.passBest)}>
                      <div {...stylex.props(s.price)}>\${item.price}</div>
                      <div {...stylex.props(s.passText)}>
                        <h3 {...stylex.props(s.h3)}>
                          {item.name}, {item.unit}
                        </h3>
                        <p {...stylex.props(s.quiet)}>{item.text}</p>
                      </div>
                      <Button variant={isMine ? 'secondary' : 'primary'} xstyle={s.btn} label={isMine ? \`Remove \${item.name}\` : \`Choose \${item.name}\`} icon={isMine ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined} onClick={() => setPassId(isMine ? null : item.id)}>
                        {isMine ? 'Chosen' : 'Choose'}
                      </Button>
                    </article>
                  );
                })}
                <p {...stylex.props(s.quiet)}>Or drop in for \${DROP_IN}. Mats, blocks, and tea are always included.</p>
              </div>
            </div>
          </div>
        </section>

        <section ref={peopleRef} style={{scrollMarginTop: 68}} {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Four people teach here</h2>
          <div {...stylex.props(s.people)}>
            {TEACHERS.map(who => {
              const next = SESSIONS.find(x => x.teacher === who.id && x.taken < CAPACITY && x.day >= day) ?? SESSIONS.find(x => x.teacher === who.id);
              return (
                <article key={who.id}>
                  <Portrait who={who} />
                  <h3 {...stylex.props(s.h3)}>{who.name}</h3>
                  <p {...stylex.props(s.quiet)}>{who.bio}</p>
                  {next && (
                    <button
                      type="button"
                      onClick={() => {
                        setStyle('All');
                        setDay(next.day);
                        setPickedId(next.id);
                        go(boardRef);
                      }}
                      {...stylex.props(s.tap, s.personLink)}>
                      Next class: {DAYS[next.day].short} {next.time}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.footBig)}>Come ten minutes early. The stairs are steep and the tea is hot.</p>
          <p {...stylex.props(s.footText)}>
            40 Pier Street, second floor
            <br />
            Astoria, Oregon 97103
          </p>
          <p {...stylex.props(s.footText)}>
            (503) 555-0142
            <br />
            hello@netloft.example
          </p>
        </div>
      </footer>

      {isPhone && mine.length > 0 && (
        <div {...stylex.props(s.barWrap)}>
          <Button variant="primary" xstyle={s.btn} width="100%" label={mine.length === 1 ? 'See your class' : \`See your \${mine.length} classes\`} onClick={() => setSheetOpen(true)} />
        </div>
      )}
      <BottomSheet label="Floor plan" isOpen={isSheetOpen && isPhone} onOpenChange={setSheetOpen} style={{maxWidth: 460}}>
        <div {...stylex.props(s.sheet)}>
          {floorPlan}
          <Button variant="primary" xstyle={s.btn} width="100%" label="Done" onClick={() => setSheetOpen(false)} style={{marginTop: 16}} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};