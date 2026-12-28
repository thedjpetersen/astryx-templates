var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Music School, Tutoring & Local Workshops — the site for The Loud Room, eight
 * teachers above a hardware shop.
 *
 * Frame: header | the room, photographed | a pegboard of eight things to learn | the week,
 * filtered by subject and age | five Saturday workshops as posters | one form
 * for the free trial and the workshop seats | footer. The page scrolls as one
 * document.
 *
 * Every object on the pegboard makes its own sound when pressed, then filters
 * the week to its lessons. The sounds are made in the browser, so there are no
 * audio files, and one switch turns them off.
 *
 * Responsive contract:
 * - >=1024px: eight pegs in one row, the week in six columns, five posters.
 * - 768-1023px: the week in three columns, posters scroll sideways.
 * - <768px: pegs four by two, the week as a list by day.
 *
 * Fixture policy: one fixed week, January 2027 Saturdays, and one local
 * photograph. No clocks, randomness, or outside images.
 */

import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MinusIcon, PlusIcon, Volume2Icon, VolumeXIcon} from 'lucide-react';

// ============= FIXTURES =============

const ROOM_PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-music-tutoring-workshops.webp\`;

type Subject = 'piano' | 'guitar' | 'violin' | 'trumpet' | 'drums' | 'voice' | 'school' | 'craft';
type Age = 'small' | 'kids' | 'teens' | 'grown';

const SUBJECTS: {id: Subject; name: string; color: string; bring: string}[] = [
  {id: 'piano', name: 'Piano', color: '#3E6FD8', bring: 'Nothing. We have four pianos, and one is in tune.'},
  {id: 'guitar', name: 'Guitar', color: '#D9742B', bring: 'Your guitar if you own one. If not, we lend you one for a month.'},
  {id: 'violin', name: 'Violin', color: '#A8432F', bring: 'Short fingernails. We have violins in every size.'},
  {id: 'trumpet', name: 'Trumpet', color: '#C79A1E', bring: 'A big lunch. We have the trumpet.'},
  {id: 'drums', name: 'Drums', color: '#C22F55', bring: 'Shoes you can move in. Ear covers are on the hook.'},
  {id: 'voice', name: 'Singing', color: '#8C52B8', bring: 'One song you know all the words to.'},
  {id: 'school', name: 'Math and reading', color: '#2E8A66', bring: 'The homework that made someone cry.'},
  {id: 'craft', name: 'Clay and print', color: '#2A8FA0', bring: 'Old clothes. It does not all wash out.'},
];
const subjectOf = (id: Subject) => SUBJECTS.find(x => x.id === id) ?? SUBJECTS[0];

const AGES: {id: Age; name: string}[] = [
  {id: 'small', name: '4 to 6'},
  {id: 'kids', name: '7 to 12'},
  {id: 'teens', name: 'Teens'},
  {id: 'grown', name: 'Adults'},
];

interface Lesson {
  id: string;
  day: number;
  time: string;
  subject: Subject;
  title: string;
  teacher: string;
  ages: Age[];
  left: number;
}
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LESSONS: Lesson[] = [
  {id: 'mo1', day: 0, time: '3:30 pm', subject: 'piano', title: 'First piano', teacher: 'Odile', ages: ['small', 'kids'], left: 2},
  {id: 'mo2', day: 0, time: '4:30 pm', subject: 'school', title: 'Fractions, calmly', teacher: 'Mr. Bell', ages: ['kids'], left: 3},
  {id: 'mo3', day: 0, time: '6:30 pm', subject: 'guitar', title: 'Guitar after work', teacher: 'Rafa', ages: ['grown'], left: 1},
  {id: 'tu1', day: 1, time: '3:30 pm', subject: 'violin', title: 'Tiny violins', teacher: 'Sunniva', ages: ['small'], left: 4},
  {id: 'tu2', day: 1, time: '4:15 pm', subject: 'drums', title: 'Drums, one to one', teacher: 'Dee', ages: ['kids', 'teens'], left: 1},
  {id: 'tu3', day: 1, time: '5:30 pm', subject: 'voice', title: 'Singing, one to one', teacher: 'Marguerite', ages: ['teens', 'grown'], left: 2},
  {id: 'tu4', day: 1, time: '7:00 pm', subject: 'craft', title: 'Clay night', teacher: 'Hal', ages: ['grown'], left: 5},
  {id: 'we1', day: 2, time: '2:00 pm', subject: 'piano', title: 'Piano for late starters', teacher: 'Odile', ages: ['grown'], left: 2},
  {id: 'we2', day: 2, time: '3:45 pm', subject: 'trumpet', title: 'Brass, no experience', teacher: 'Lou', ages: ['kids', 'teens'], left: 3},
  {id: 'we3', day: 2, time: '4:30 pm', subject: 'school', title: 'Reading out loud', teacher: 'Mr. Bell', ages: ['small', 'kids'], left: 2},
  {id: 'we4', day: 2, time: '6:00 pm', subject: 'guitar', title: 'Loud guitar', teacher: 'Rafa', ages: ['teens'], left: 4},
  {id: 'th1', day: 3, time: '3:30 pm', subject: 'craft', title: 'Mud club', teacher: 'Hal', ages: ['small', 'kids'], left: 3},
  {id: 'th2', day: 3, time: '4:30 pm', subject: 'violin', title: 'Violin, one to one', teacher: 'Sunniva', ages: ['kids', 'teens'], left: 1},
  {id: 'th3', day: 3, time: '5:30 pm', subject: 'school', title: 'Algebra rescue', teacher: 'Mr. Bell', ages: ['teens'], left: 2},
  {id: 'th4', day: 3, time: '7:00 pm', subject: 'voice', title: 'The Thursday choir', teacher: 'Marguerite', ages: ['grown'], left: 9},
  {id: 'fr1', day: 4, time: '3:30 pm', subject: 'drums', title: 'Hit things', teacher: 'Dee', ages: ['small'], left: 2},
  {id: 'fr2', day: 4, time: '4:15 pm', subject: 'piano', title: 'Piano, one to one', teacher: 'Odile', ages: ['kids', 'teens'], left: 1},
  {id: 'fr3', day: 4, time: '6:00 pm', subject: 'trumpet', title: 'Trumpet, returning', teacher: 'Lou', ages: ['grown'], left: 2},
  {id: 'sa1', day: 5, time: '9:30 am', subject: 'voice', title: 'Pajama singing', teacher: 'Marguerite', ages: ['small'], left: 6},
  {id: 'sa2', day: 5, time: '10:30 am', subject: 'guitar', title: 'First three chords', teacher: 'Rafa', ages: ['kids', 'teens', 'grown'], left: 3},
  {id: 'sa3', day: 5, time: '11:30 am', subject: 'drums', title: 'Band practice', teacher: 'Dee and Lou', ages: ['teens'], left: 2},
];

interface Workshop {
  id: string;
  date: string;
  title: string;
  text: string;
  price: number;
  left: number;
}
const WORKSHOPS: Workshop[] = [
  {id: 'box', date: 'Saturday, January 9', title: 'Build a cigar box guitar', text: 'Three strings, one afternoon. It will be out of tune forever, in a good way.', price: 65, left: 4},
  {id: 'print', date: 'Saturday, January 16', title: 'Print a gig poster', text: 'You pull twelve and keep them all. Hal will talk about ink.', price: 45, left: 7},
  {id: 'uke', date: 'Saturday, January 23', title: 'Ukulele before lunch', text: 'Four chords by noon, then we play for the people downstairs.', price: 30, left: 11},
  {id: 'bowl', date: 'Saturday, January 23', title: 'Throw a bad bowl', text: 'Your first one falls over. Your third one holds soup.', price: 55, left: 2},
  {id: 'song', date: 'Saturday, January 30', title: 'Write one song', text: 'Leave with a verse, a chorus, and a recording you can send to someone.', price: 40, left: 6},
];

// ============= SOUND =============

let audio: AudioContext | null = null;

interface Voice {
  wave: OscillatorType;
  notes: number[];
  gap: number;
  hold: number;
  attack: number;
  soft: number;
  volume: number;
}
const VOICES: Record<Exclude<Subject, 'drums'>, Voice> = {
  piano: {wave: 'triangle', notes: [262, 330, 392, 523], gap: 0.16, hold: 0.9, attack: 0.005, soft: 2_600, volume: 0.32},
  guitar: {wave: 'sawtooth', notes: [165, 247, 330, 415], gap: 0.09, hold: 1.2, attack: 0.004, soft: 1_300, volume: 0.17},
  violin: {wave: 'sawtooth', notes: [440, 494, 587], gap: 0.34, hold: 0.6, attack: 0.12, soft: 2_000, volume: 0.1},
  trumpet: {wave: 'square', notes: [349, 349, 349, 466], gap: 0.15, hold: 0.26, attack: 0.02, soft: 1_700, volume: 0.1},
  voice: {wave: 'sine', notes: [392, 440, 523], gap: 0.32, hold: 0.55, attack: 0.09, soft: 1_800, volume: 0.28},
  school: {wave: 'sine', notes: [880, 1_175], gap: 0.13, hold: 0.3, attack: 0.004, soft: 4_000, volume: 0.18},
  craft: {wave: 'sine', notes: [210, 160, 240], gap: 0.17, hold: 0.12, attack: 0.002, soft: 900, volume: 0.5},
};

function play(subject: Subject) {
  audio ??= new AudioContext();
  const ctx = audio;
  void ctx.resume();
  const start = ctx.currentTime + 0.02;
  if (subject === 'drums') {
    [0, 0.2, 0.3, 0.5].forEach((at, i) => {
      const length = Math.floor(ctx.sampleRate * 0.16);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 7 + i;
      for (let n = 0; n < length; n++) {
        seed = (seed * 16_807) % 2_147_483_647;
        data[n] = ((seed / 2_147_483_647) * 2 - 1) * (1 - n / length) ** 3;
      }
      const hit = ctx.createBufferSource();
      const level = ctx.createGain();
      level.gain.value = i % 2 ? 0.16 : 0.32;
      hit.buffer = buffer;
      hit.connect(level).connect(ctx.destination);
      hit.start(start + at);
    });
    return;
  }
  const voice = VOICES[subject];
  voice.notes.forEach((pitch, i) => {
    const at = start + i * voice.gap;
    const tone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    tone.type = voice.wave;
    tone.frequency.value = pitch;
    filter.type = 'lowpass';
    filter.frequency.value = voice.soft;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(voice.volume, at + voice.attack);
    level.gain.exponentialRampToValueAtTime(0.001, at + voice.attack + voice.hold);
    tone.connect(filter).connect(level).connect(ctx.destination);
    tone.start(at);
    tone.stop(at + voice.attack + voice.hold + 0.05);
  });
}

// ============= THEME =============

const GEO = 'Futura, "Futura PT", "Century Gothic", Jost, "Avenir Next", system-ui, sans-serif';

const theme = {
  '--font-family-body': GEO,
  '--color-accent': 'light-dark(#1E1A4B, #FFC2CE)',
  '--color-text-accent': 'light-dark(#1E1A4B, #FFC2CE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35101F)',
  '--color-accent-muted': 'light-dark(rgba(30, 26, 75, 0.1), rgba(255, 194, 206, 0.16))',
  '--color-neutral': 'light-dark(rgba(30, 26, 75, 0.07), rgba(255, 230, 236, 0.1))',
  '--color-background-body': 'light-dark(#FFFFFF, #1C0C15)',
  '--color-background-surface': 'light-dark(#FFFFFF, #55293E)',
  '--color-background-card': 'light-dark(#FFFFFF, #2A1320)',
  '--color-text-primary': 'light-dark(#1E1A4B, #FFF0F3)',
  '--color-text-secondary': 'light-dark(#5B5880, #CDADB9)',
  '--color-border': 'light-dark(rgba(30, 26, 75, 0.17), rgba(255, 230, 236, 0.18))',
  '--size-element-md': '44px',
  '--size-element-lg': '52px',
  '--radius-element': '8px',
  '--text-body-size': '16px',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--lr-pink': 'light-dark(#FFB4C1, #3A1326)',
  '--lr-peg': 'light-dark(#F59CAD, #2C0D1C)',
  '--lr-hole': 'light-dark(rgba(120, 30, 60, 0.34), rgba(0, 0, 0, 0.6))',
  '--lr-lamp': 'light-dark(rgba(255, 255, 255, 0.34), rgba(255, 190, 150, 0.42))',
  '--lr-shade': 'light-dark(rgba(120, 30, 60, 0.3), rgba(0, 0, 0, 0.55))',
  '--lr-ticket': 'light-dark(#FFE9EC, #2E1422)',
} as CSSProperties;

const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1023px)';

const swing = stylex.keyframes({
  '0%': {transform: 'rotate(0deg)'},
  '20%': {transform: 'rotate(7deg)'},
  '45%': {transform: 'rotate(-5deg)'},
  '70%': {transform: 'rotate(3deg)'},
  '100%': {transform: 'rotate(0deg)'},
});

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: GEO, fontSize: 18, lineHeight: '27px'},
  wrap: {maxWidth: 1340, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  btn: {paddingInline: {default: 22, [PHONE]: 18}},
  hideOnPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},

  hero: {backgroundColor: 'var(--lr-pink)'},
  header: {display: 'flex', alignItems: 'center', gap: {default: 8, [PHONE]: 2}, height: 78},
  brand: {display: 'flex', alignItems: 'center', gap: {default: 12, [PHONE]: 8}, marginInlineEnd: 'auto', fontWeight: 700, fontSize: {default: 23, [PHONE]: 20}, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  heroTop: {position: 'relative', overflow: 'hidden', display: 'flex', alignItems: {default: 'center', [PHONE]: 'end'}, minHeight: {default: 'clamp(400px, calc(100dvh - 400px), 560px)', [PHONE]: 500}, backgroundColor: '#24120A', color: '#FFFFFF'},
  roomPhoto: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', objectFit: 'cover', objectPosition: {default: '50% 14%', [PHONE]: '64% 50%'}},
  roomShade: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(90deg, rgba(36, 18, 10, 0.9), rgba(36, 18, 10, 0.8) calc(max(0px, 50% - 670px) + 340px), rgba(36, 18, 10, 0.7) calc(max(0px, 50% - 670px) + 510px), rgba(36, 18, 10, 0) calc(max(0px, 50% - 670px) + 760px))', [PHONE]: 'linear-gradient(rgba(36, 18, 10, 0) 30%, rgba(36, 18, 10, 0.8) 60%, rgba(36, 18, 10, 0.92))'}},
  heroWords: {position: 'relative', width: '100%', boxSizing: 'border-box', paddingBlock: 28},
  h1: {margin: 0, color: '#FFFFFF', fontFamily: GEO, fontWeight: 700, fontSize: {default: 92, [NARROW]: 72, [PHONE]: 52}, lineHeight: {default: '88px', [NARROW]: '71px', [PHONE]: '51px'}, letterSpacing: '-0.045em', maxWidth: 640, textWrap: 'balance'},
  lede: {marginBlock: '20px 0', fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '30px', [PHONE]: '27px'}, maxWidth: 420, color: '#FFF1E4'},
  board: {backgroundColor: 'var(--lr-peg)', backgroundImage: 'radial-gradient(ellipse 60% 90% at 50% 0%, var(--lr-lamp), transparent), radial-gradient(circle, var(--lr-hole) 0 2.6px, transparent 3px)', backgroundSize: '100% 100%, 26px 26px'},
  pegs: {display: 'grid', gridTemplateColumns: {default: 'repeat(8, minmax(0, 1fr))', [NARROW]: 'repeat(4, minmax(0, 1fr))'}, gap: {default: 6, [PHONE]: 0}, paddingBlock: {default: '22px 26px', [PHONE]: '14px 18px'}},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-text-primary)', outlineOffset: 2},
  peg: {display: 'flex', flexDirection: 'column', alignItems: 'center', borderRadius: 14, paddingBlockEnd: 8, transitionProperty: 'transform', transitionDuration: '0.2s', transform: {default: 'none', ':hover': 'translateY(-6px)'}},
  thing: {display: 'block', width: '100%', maxHeight: {default: 236, [PHONE]: 172}, height: 'auto', transformOrigin: '50% 6%'},
  swinging: {animationName: {default: swing, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '0.9s'},
  pegName: {textAlign: 'center', fontWeight: 600, fontSize: {default: 17, [PHONE]: 15}, lineHeight: {default: '22px', [PHONE]: '18px'}, paddingBlock: 5, paddingInline: {default: 14, [PHONE]: 8}, borderRadius: 20},
  pegOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},

  section: {paddingBlock: {default: 100, [PHONE]: 62}},
  h2: {margin: 0, fontFamily: GEO, fontWeight: 700, fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '57px', [PHONE]: '40px'}, letterSpacing: '-0.04em', textWrap: 'balance'},
  h3: {margin: 0, fontFamily: GEO, fontWeight: 700, fontSize: 23, lineHeight: '28px', letterSpacing: '-0.02em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 17, lineHeight: '25px'},
  age: {paddingInline: {default: 14, [PHONE]: 8}, fontSize: 16},
  weekHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 24, marginBlockEnd: 14},
  found: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, minHeight: 46, marginBlockEnd: 18},
  link: {minHeight: 44, fontWeight: 600, textDecorationLine: 'underline', textUnderlineOffset: 5},
  week: {display: 'grid', gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [NARROW]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 14, rowGap: 28},
  dayName: {margin: '0 0 10px', fontFamily: GEO, fontWeight: 700, fontSize: 19, lineHeight: '24px', paddingBlockEnd: 8, borderBottomWidth: 3, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-text-primary)'},
  lessons: {display: 'flex', flexDirection: 'column', gap: 8},
  lesson: {position: 'relative', minHeight: {default: 128, [PHONE]: 0}, display: 'flex', flexDirection: 'column', padding: 14, borderRadius: 12, fontSize: 16, lineHeight: '22px', transitionProperty: 'transform', transitionDuration: '0.16s', transform: {default: 'none', ':hover': 'translateY(-3px)'}},
  lessonOn: {boxShadow: '0 0 0 4px var(--color-text-primary)'},
  lessonTime: {fontWeight: 700, fontSize: 18, fontVariantNumeric: 'tabular-nums'},
  lessonName: {fontWeight: 600},
  lessonLeft: {marginBlockStart: 'auto', paddingBlockStart: 8},
  none: {color: 'var(--color-text-secondary)', fontSize: 16, paddingBlock: 6},

  posters: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [NARROW]: 'repeat(5, 262px)'}, gap: 20, marginBlockStart: 38, overflowX: {default: 'visible', [NARROW]: 'auto'}, scrollbarWidth: 'none', marginInline: {default: 0, [NARROW]: -20}, paddingInline: {default: 0, [NARROW]: 20}},
  poster: {display: 'flex', flexDirection: 'column'},
  art: {display: 'block', width: '100%', height: 'auto', marginBlockEnd: 14, boxShadow: '0 10px 24px -12px rgba(30, 10, 30, 0.5)'},
  posterText: {marginBlock: '6px 14px'},
  posterFoot: {marginBlockStart: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 46},
  count: {display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 19, fontVariantNumeric: 'tabular-nums'},
  countNum: {minWidth: 20, textAlign: 'center'},
  price: {fontWeight: 700, fontSize: 23},

  trial: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 72, [NARROW]: 32}, alignItems: 'start'},
  trialBand: {backgroundColor: 'var(--lr-ticket)'},
  picked: {marginBlockStart: 28, display: 'flex', alignItems: 'center', gap: 20},
  pickedArt: {width: 92, flexShrink: 0, height: 150},
  form: {display: 'flex', flexDirection: 'column', gap: 18},
  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 16},
  seats: {marginBlock: '26px 0', paddingBlockStart: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  footer: {backgroundColor: '#1E1A4B', color: '#FFFFFF', paddingBlock: 48},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 20},
  footText: {margin: 0, color: '#CBC8EC', fontSize: 17, lineHeight: '27px'},
  footBig: {margin: 0, color: '#FFFFFF', fontFamily: GEO, fontWeight: 700, fontSize: 28, lineHeight: '34px', letterSpacing: '-0.02em', maxWidth: 430},
});

// ============= THE PEGBOARD =============
// Each object hangs from a hook at 100,14 inside a 200 by 360 frame.

const INK = '#1E1A4B';

const THINGS: Record<Subject, ReactNode> = {
  piano: (
    <g>
      <path d="M58 40 H142 Q150 40 150 48 V330 Q150 338 142 338 H58 Q50 338 50 330 V48 Q50 40 58 40Z" fill="#2B4FA8" />
      <path d="M58 40 H74 V338 H58 Q50 338 50 330 V48 Q50 40 58 40Z" fill="#3E6FD8" />
      <rect x="82" y="58" width="60" height="262" fill="#FFF9F0" />
      {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
        <path key={i} d={\`M82 \${58 + i * 29.1} H142\`} stroke={INK} strokeOpacity="0.5" strokeWidth="2" />
      ))}
      {[1, 2, 4, 5, 6, 8].map(i => (
        <rect key={i} x="82" y={58 + i * 29.1 - 9} width="36" height="18" rx="2" fill={INK} />
      ))}
      <circle cx="65" cy="70" r="5" fill="#FFD25E" />
      <circle cx="65" cy="88" r="5" fill="#FF8A7C" />
      <path d="M61 110 V200 M69 110 V200" stroke="#1E3B86" strokeWidth="3" strokeDasharray="4 5" />
    </g>
  ),
  guitar: (
    <g>
      <path d="M88 22 H112 L116 66 H84Z" fill="#6B3420" />
      {[30, 42, 54].map(y => (
        <path key={y} d={\`M82 \${y} H88 M112 \${y} H118\`} stroke="#FFF3DC" strokeWidth="6" strokeLinecap="round" />
      ))}
      <rect x="91" y="64" width="18" height="136" fill="#8E4A2A" />
      {[80, 96, 111, 125, 138, 150, 161, 171].map(y => (
        <path key={y} d={\`M91 \${y} H109\`} stroke="#FFE1B8" strokeWidth="2" />
      ))}
      <path d="M100 178 Q150 176 146 214 Q142 232 156 250 Q172 282 150 316 Q130 344 100 344 Q70 344 50 316 Q28 282 44 250 Q58 232 54 214 Q50 176 100 178Z" fill="#D9742B" />
      <path d="M100 178 Q150 176 146 214 Q142 232 156 250 Q172 282 150 316 Q130 344 100 344 Q150 320 138 262 Q126 226 132 206 Q130 184 100 178Z" fill="#A9501A" opacity="0.6" />
      <circle cx="100" cy="246" r="23" fill="#3A1A10" />
      <circle cx="100" cy="246" r="28" fill="none" stroke="#FFE1B8" strokeWidth="3" strokeDasharray="3 4" />
      <rect x="76" y="300" width="48" height="10" rx="3" fill="#5A2A18" />
      <path d="M94 64 V304 M98 64 V304 M102 64 V304 M106 64 V304" stroke="#FFF9F0" strokeWidth="1.3" />
    </g>
  ),
  violin: (
    <g>
      <path d="M100 26 Q118 24 116 40 Q112 50 104 46 L107 78 H93 L96 46 Q84 46 86 34 Q90 26 100 26Z" fill="#5A2418" />
      {[56, 68].map(y => (
        <path key={y} d={\`M82 \${y} H94 M106 \${y} H118\`} stroke="#1B0F0C" strokeWidth="6" strokeLinecap="round" />
      ))}
      <path d="M94 76 H106 L110 250 H90Z" fill="#1B0F0C" />
      <path d="M100 148 Q142 146 142 180 Q142 200 126 208 Q118 222 128 236 Q150 246 150 282 Q150 322 100 324 Q50 322 50 282 Q50 246 72 236 Q82 222 74 208 Q58 200 58 180 Q58 146 100 148Z" fill="#B8502F" />
      <path d="M100 148 Q142 146 142 180 Q142 200 126 208 Q118 222 128 236 Q150 246 150 282 Q150 322 100 324 Q138 306 130 270 Q112 240 120 206 Q132 172 100 148Z" fill="#7E2D1B" opacity="0.55" />
      <path d="M94 130 H106 L110 252 H90Z" fill="#1B0F0C" />
      <path d="M76 222 q-8 6 -2 16 q6 10 -2 18 M124 222 q8 6 2 16 q-6 10 2 18" stroke="#1B0F0C" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M82 262 H118 L114 270 H86Z" fill="#F5D9A8" />
      <path d="M92 276 H108 L112 314 H88Z" fill="#1B0F0C" />
      <path d="M97 78 V280 M100.500 78 V280 M104 78 V280" stroke="#FFF3DC" strokeWidth="1.2" />
      <path d="M164 40 L172 336" stroke="#7E3A22" strokeWidth="5" strokeLinecap="round" />
      <path d="M169 44 L178 326" stroke="#FFF9F0" strokeWidth="3" />
    </g>
  ),
  trumpet: (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M112 44 V250" stroke="#E0B02C" strokeWidth="11" />
      <path d="M112 40 V56" stroke="#F5DE96" strokeWidth="18" />
      <path d="M112 250 Q112 272 92 272 Q72 272 72 250 V120 Q72 100 90 100 Q104 100 104 116" stroke="#C79A1E" strokeWidth="10" />
      <path d="M136 90 V240" stroke="#E0B02C" strokeWidth="11" />
      <path d="M136 90 Q136 72 124 72" stroke="#E0B02C" strokeWidth="11" />
      <path d="M130 232 Q128 292 84 330 H188 Q144 292 142 232Z" fill="#E0B02C" />
      <path d="M137 232 Q144 292 188 330 H150 Q136 290 137 232Z" fill="#A67C10" />
      <ellipse cx="136" cy="330" rx="52" ry="8" fill="#7A5806" />
      {[140, 166, 192].map(y => (
        <g key={y}>
          <path d={\`M60 \${y} H142\`} stroke="#F2CF63" strokeWidth="17" />
          <path d={\`M44 \${y} H54\`} stroke="#FFF9F0" strokeWidth="11" />
        </g>
      ))}
    </g>
  ),
  drums: (
    <g>
      <path d="M60 30 L126 206" stroke="#E9B878" strokeWidth="9" strokeLinecap="round" />
      <path d="M140 30 L74 206" stroke="#F5D09A" strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="59" cy="28" rx="7" ry="11" transform="rotate(-20 59 28)" fill="#F5D09A" />
      <ellipse cx="141" cy="28" rx="7" ry="11" transform="rotate(20 141 28)" fill="#FFE1B8" />
      <path d="M22 214 V300 Q22 328 100 328 Q178 328 178 300 V214Z" fill="#C22F55" />
      <path d="M130 214 H178 V300 Q178 322 130 327Z" fill="#861B38" opacity="0.7" />
      <path d="M30 232 L48 312 L70 236 L92 324 L112 238 L134 322 L154 234 L170 312" stroke="#FFF9F0" strokeWidth="3.5" fill="none" strokeLinejoin="round" />
      <path d="M20 290 Q20 320 100 320 Q180 320 180 290 V304 Q180 334 100 334 Q20 334 20 304Z" fill="#E9E4EC" />
      <ellipse cx="100" cy="212" rx="80" ry="26" fill="#E9E4EC" />
      <ellipse cx="100" cy="209" rx="72" ry="21" fill="#FFF9F0" />
      <ellipse cx="108" cy="211" rx="30" ry="8" fill={INK} opacity="0.1" />
    </g>
  ),
  voice: (
    <g>
      <path d="M100 330 Q30 330 40 262 Q52 214 118 220 Q170 230 158 276 Q146 306 104 296 Q76 288 88 262" stroke="#5A4E9A" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M86 142 H114 L108 300 Q100 306 92 300Z" fill="#3A3560" />
      <path d="M102 142 H114 L108 300 Q105 304 101 304Z" fill={INK} />
      <rect x="93" y="184" width="14" height="24" rx="5" fill="#FF8A7C" />
      <path d="M74 126 H126 L118 148 H82Z" fill="#C9C3DE" />
      <circle cx="100" cy="86" r="45" fill="#8C52B8" />
      <path d="M100 41 A45 45 0 0 1 100 131 Q124 86 100 41Z" fill="#54297A" opacity="0.6" />
      <path d="M58 70 H142 M55 86 H145 M58 102 H142 M100 41 V131 M78 46 Q62 86 78 126 M122 46 Q138 86 122 126" stroke="#E2C9F4" strokeWidth="2.4" fill="none" />
      <path d="M56 112 H144 V124 H56Z" fill="#E9E4EC" />
    </g>
  ),
  school: (
    <g>
      <path d="M100 18 L142 60 H58Z" fill="none" stroke={INK} strokeWidth="4" />
      <path d="M40 60 H160 V212 H40Z" fill="#8A5A36" />
      <path d="M50 70 H150 V202 H50Z" fill="#24664C" />
      <g stroke="#FFF9F0" strokeWidth="4.500" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M66 90 v26 M66 103 h0 M78 103 h18 M87 94 v18 M108 90 q14 -4 12 8 q-2 8 -14 18 h16" />
        <path d="M66 138 h64 M78 152 q12 -10 18 0 q4 12 -18 24 h22 M116 154 l12 18 M128 154 l-12 18" />
      </g>
      <path d="M36 268 H150 V296 H36Z" fill="#E0544A" />
      <path d="M44 272 H150 V292 H44Z" fill="#FFF9F0" />
      <path d="M36 268 H144 V274 H36Z M36 290 H144 V296 H36Z" fill="#E0544A" />
      <path d="M48 298 H168 V332 H48Z" fill="#2E8A66" />
      <path d="M58 304 H168 V326 H58Z" fill="#FFF9F0" />
      <path d="M48 298 H162 V304 H48Z M48 326 H162 V332 H48Z" fill="#2E8A66" />
      <g transform="translate(96 254) rotate(-8)">
        <rect x="-50" y="-7" width="86" height="14" fill="#FFC93C" />
        <path d="M36 -7 L58 0 L36 7Z" fill="#F5D9A8" />
        <path d="M50 -2.600 L58 0 L50 2.600Z" fill={INK} />
        <rect x="-62" y="-7" width="13" height="14" rx="4" fill="#FF8A9A" />
      </g>
    </g>
  ),
  craft: (
    <g>
      {[
        [66, -13, '#E0544A'],
        [100, 0, '#2A8FA0'],
        [132, 12, '#FFC93C'],
      ].map(([x, turn, c]) => (
        <g key={String(x)} transform={\`rotate(\${turn} \${x} 200)\`}>
          <rect x={Number(x) - 5} y="74" width="10" height="130" rx="5" fill="#E9B878" />
          <rect x={Number(x) - 8} y="58" width="16" height="24" fill="#C9C3DE" />
          <path d={\`M\${Number(x) - 8} 58 Q\${Number(x) - 13} 36 \${x} 16 Q\${Number(x) + 13} 36 \${Number(x) + 8} 58Z\`} fill={String(c)} />
        </g>
      ))}
      <path d="M58 178 H142 Q148 200 160 222 Q180 270 146 316 Q138 330 122 332 H78 Q62 330 54 316 Q20 270 40 222 Q52 200 58 178Z" fill="#2A8FA0" />
      <path d="M116 178 H142 Q148 200 160 222 Q180 270 146 316 Q138 330 122 332 H100 Q150 280 116 178Z" fill="#145866" opacity="0.6" />
      <path d="M31 240 Q48 252 66 240 T100 240 T134 240 T169 240 V258 Q152 270 134 258 T100 258 T66 258 T31 258Z" fill="#FFF3DC" />
      <ellipse cx="100" cy="178" rx="44" ry="9" fill="#0F4650" />
      <ellipse cx="100" cy="178" rx="44" ry="9" fill="none" stroke="#6CC2CF" strokeWidth="4" />
    </g>
  ),
};

/** How far down each hook sits. Things without one stand on a shelf. */
const HOOK: Partial<Record<Subject, number>> = {piano: 28, guitar: 10, violin: 12, trumpet: 28, voice: 30};

function Thing({id, xstyle, isStill}: {id: Subject; xstyle: stylex.StyleXStyles; isStill?: boolean}) {
  return (
    <svg viewBox="0 0 200 360" aria-hidden="true" {...stylex.props(xstyle)}>
      {!isStill && <g transform="translate(9 9)" style={{filter: 'brightness(0)', opacity: 0.16}}>{THINGS[id]}</g>}
      {THINGS[id]}
      {HOOK[id] === undefined ? <path d="M8 334 H192 V346 H8Z" fill="#E9E4EC" /> : <path d={\`M100 \${HOOK[id]} v16 q0 8 8 6\`} stroke="#E9E4EC" strokeWidth="5" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

// ============= POSTERS =============

const POSTERS: Record<string, ReactNode> = {
  box: (
    <g>
      <rect width="300" height="400" fill="#F2B23C" />
      <circle cx="150" cy="226" r="128" fill="#E0544A" />
      <g transform="rotate(-24 150 220)">
        <rect x="136" y="20" width="28" height="220" fill="#5A2A18" />
        <path d="M130 8 H170 V50 H130Z" fill="#3A1A10" />
        {[72, 96, 118, 138, 156].map(y => (
          <path key={y} d={\`M136 \${y} H164\`} stroke="#F5D9A8" strokeWidth="3" />
        ))}
        <rect x="88" y="206" width="124" height="154" rx="6" fill="#F5E2BC" />
        <rect x="88" y="206" width="124" height="154" rx="6" fill="none" stroke="#8E4A2A" strokeWidth="9" />
        <circle cx="150" cy="262" r="23" fill="#3A1A10" />
        <rect x="118" y="318" width="64" height="10" fill="#8E4A2A" />
        <path d="M142 30 V322 M150 30 V322 M158 30 V322" stroke="#1E1A4B" strokeWidth="2" />
      </g>
    </g>
  ),
  print: (
    <g>
      <rect width="300" height="400" fill="#1E1A4B" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
        <path key={i} d="M150 206 L128 -150 H172Z" transform={\`rotate(\${i * 30} 150 206)\`} fill={i % 2 ? '#FF8A9A' : '#FFD25E'} />
      ))}
      <circle cx="150" cy="206" r="92" fill="#FFF3DC" />
      <path d="M96 150 H204 L196 184 H104Z" fill="#8E4A2A" />
      <path d="M100 184 H200 V196 H100Z" fill="#E0544A" />
      <path d="M100 196 H200 V214 Q180 232 164 214 Q150 246 136 214 Q118 236 100 214Z" fill="#E0544A" />
      <path d="M124 260 q26 16 52 0" stroke="#1E1A4B" strokeWidth="7" fill="none" strokeLinecap="round" />
    </g>
  ),
  uke: (
    <g>
      <rect width="300" height="400" fill="#7CCBC0" />
      <circle cx="224" cy="92" r="52" fill="#FFF3DC" />
      <path d="M0 296 Q80 262 150 292 T300 280 V400 H0Z" fill="#2A8FA0" />
      <path d="M0 330 Q80 300 150 328 T300 318 V400 H0Z" fill="#1F6E86" />
      <g transform="rotate(18 150 230)">
        <rect x="139" y="56" width="22" height="128" fill="#5A2A18" />
        <path d="M134 34 H166 V72 H134Z" fill="#3A1A10" />
        <path d="M150 172 Q190 172 188 204 Q186 218 198 234 Q212 262 194 288 Q178 308 150 308 Q122 308 106 288 Q88 262 102 234 Q114 218 112 204 Q110 172 150 172Z" fill="#F2B23C" />
        <circle cx="150" cy="228" r="18" fill="#3A1A10" />
        <rect x="130" y="274" width="40" height="8" fill="#5A2A18" />
        <path d="M144 48 V278 M148 48 V278 M152 48 V278 M156 48 V278" stroke="#FFF9F0" strokeWidth="1.500" />
      </g>
    </g>
  ),
  bowl: (
    <g>
      <rect width="300" height="400" fill="#E88D6B" />
      <path d="M0 292 H300 V400 H0Z" fill="#8E3A2A" />
      <ellipse cx="150" cy="300" rx="124" ry="26" fill="#3A1A1E" />
      <ellipse cx="150" cy="292" rx="124" ry="26" fill="#C9C3DE" />
      <path d="M72 172 Q66 258 122 290 H184 Q238 250 224 156Z" fill="#F5E2D2" />
      <path d="M150 164 Q200 230 168 290 H184 Q238 250 224 156Z" fill="#C9A18E" />
      <ellipse cx="148" cy="165" rx="77" ry="19" transform="rotate(-6 148 165)" fill="#8E5A4A" />
      <path d="M80 208 Q150 232 224 198 M88 238 Q150 260 216 230" stroke="#B98570" strokeWidth="4" fill="none" />
      <path d="M-6 250 Q34 200 74 196 Q92 200 88 214 Q70 216 70 226 Q92 226 88 240 Q60 244 50 268 L20 330 H-6Z" fill="#7A4A34" />
      <path d="M306 230 Q262 180 224 178 Q208 184 214 196 Q230 200 230 210 Q210 212 214 226 Q246 230 256 254 L280 320 H306Z" fill="#7A4A34" />
      <path d="M40 60 q16 -22 32 0 t32 0 M196 46 q16 -22 32 0 t32 0" stroke="#FFF3DC" strokeWidth="7" fill="none" strokeLinecap="round" />
    </g>
  ),
  song: (
    <g>
      <rect width="300" height="400" fill="#C9B3EC" />
      <path d="M40 -10 H300 V260 L150 330Z" fill="#8C52B8" />
      <g transform="rotate(-7 150 210)">
        <path d="M64 84 H236 V344 H64Z" fill="#FFF9F0" />
        <path d="M84 126 H216 M84 140 H216 M84 154 H216 M84 168 H216 M84 182 H216 M84 238 H216 M84 252 H216 M84 266 H216 M84 280 H216 M84 294 H216" stroke="#1E1A4B" strokeWidth="2" />
        <g fill="#E0544A" stroke="#E0544A" strokeWidth="4">
          <ellipse cx="108" cy="176" rx="9" ry="7" />
          <path d="M116 174 V126" />
          <ellipse cx="146" cy="162" rx="9" ry="7" />
          <path d="M154 160 V112 L190 122 V172" fill="none" />
          <ellipse cx="182" cy="174" rx="9" ry="7" />
          <ellipse cx="112" cy="274" rx="9" ry="7" />
          <path d="M120 272 V224" />
        </g>
        <path d="M140 262 q14 -14 24 0 t24 0 M142 282 h52" stroke="#1E1A4B" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      <g transform="translate(214 300) rotate(-48)">
        <rect x="-10" y="-9" width="112" height="18" fill="#FFC93C" />
        <path d="M-10 -9 L-36 0 L-10 9Z" fill="#F5D9A8" />
        <path d="M-27 -3 L-36 0 L-27 3Z" fill="#1E1A4B" />
        <rect x="102" y="-9" width="18" height="18" rx="4" fill="#FF8A9A" />
      </g>
    </g>
  ),
};

function matches(lesson: Lesson, subject: Subject | null, age: Age | 'any') {
  return (subject === null || lesson.subject === subject) && (age === 'any' || lesson.ages.includes(age));
}

// ============= PAGE =============

export default function SmbMusicTutoringWorkshops() {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [subject, setSubject] = useState<Subject | null>(null);
  const [age, setAge] = useState<Age | 'any'>('any');
  const [isSoundOn, setSoundOn] = useState(true);
  const [swings, setSwings] = useState(0);
  const [lessonId, setLessonId] = useState<string>('sa2');
  const [seats, setSeats] = useState<Record<string, number>>({});
  const [name, setName] = useState('');
  const [howOld, setHowOld] = useState('');
  const [phone, setPhone] = useState('');
  const [isTried, setTried] = useState(false);
  const [isSent, setSent] = useState(false);
  const weekRef = useRef<HTMLElement>(null);
  const posterRef = useRef<HTMLElement>(null);
  const trialRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const shown = LESSONS.filter(l => matches(l, subject, age));
  const lesson = LESSONS.find(l => l.id === lessonId) ?? LESSONS[0];
  const taught = subjectOf(lesson.subject);
  const booked = WORKSHOPS.filter(w => (seats[w.id] ?? 0) > 0);
  const total = booked.reduce((sum, w) => sum + w.price * (seats[w.id] ?? 0), 0);
  const press = (id: Subject) => {
    setSwings(n => n + 1);
    if (isSoundOn) play(id);
    const next = subject === id ? null : id;
    setSubject(next);
    const first = next && LESSONS.find(l => matches(l, next, age));
    if (first) setLessonId(first.id);
  };
  const addSeat = (w: Workshop, by: number) => {
    setSent(false);
    setSeats(before => ({...before, [w.id]: Math.max(0, Math.min(w.left, (before[w.id] ?? 0) + by))}));
  };
  const send = () => {
    setTried(true);
    if (name.trim() && phone.trim()) setSent(true);
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <section {...stylex.props(s.hero)}>
        <div {...stylex.props(s.wrap)}>
          <header {...stylex.props(s.header)}>
            <span {...stylex.props(s.brand)}>
              <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
                <path d="M2 11 H10 L20 2 V32 L10 23 H2Z" fill="var(--color-accent)" />
                <path d="M24 10 Q29 17 24 24 M28 5 Q37 17 28 29" stroke="var(--color-accent)" strokeWidth="3.600" fill="none" strokeLinecap="round" />
              </svg>
              The Loud Room
            </span>
            <Button variant="ghost" xstyle={s.hideOnPhone} label="The week" onClick={() => go(weekRef)} />
            <Button variant="ghost" xstyle={s.hideOnPhone} label="Saturdays" onClick={() => go(posterRef)} />
            <IconButton variant="ghost" label={isSoundOn ? 'Turn sounds off' : 'Turn sounds on'} icon={<Icon icon={isSoundOn ? Volume2Icon : VolumeXIcon} size="md" color="inherit" />} onClick={() => setSoundOn(!isSoundOn)} />
            <Button variant="primary" xstyle={s.btn} label="Free trial" onClick={() => go(trialRef)} />
          </header>
        </div>
        <div {...stylex.props(s.heroTop)}>
          <img src={ROOM_PHOTO} alt="The Loud Room: an upright piano, four guitars on the wall, a snare drum, and a trumpet by the window" {...stylex.props(s.roomPhoto)} />
          <div {...stylex.props(s.roomShade)} />
          <div {...stylex.props(s.wrap, s.heroWords)}>
            <h1 {...stylex.props(s.h1)}>Pick something off the wall</h1>
            <p {...stylex.props(s.lede)}>Lessons for people from 4 to 84, above the hardware shop. Press one to hear it. The first lesson is free.</p>
          </div>
        </div>
        <div {...stylex.props(s.board)}>
          <div role="group" aria-label="Subjects" {...stylex.props(s.wrap, s.pegs)}>
            {SUBJECTS.map(item => {
              const isOn = subject === item.id;
              return (
                <button key={item.id} type="button" aria-pressed={isOn} onClick={() => press(item.id)} {...stylex.props(s.tap, s.peg)}>
                  <span key={isOn ? swings : 'still'} style={{display: 'block', width: '100%'}}>
                    <Thing id={item.id} xstyle={[s.thing, isOn && s.swinging]} />
                  </span>
                  <span {...stylex.props(s.pegName, isOn && s.pegOn)}>{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main>
        <section ref={weekRef} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.weekHead)}>
            <h2 {...stylex.props(s.h2)}>{subject ? \`\${subjectOf(subject).name}, every week\` : 'Every week, up the stairs'}</h2>
            <SegmentedControl label="Age" style={{maxWidth: '100%'}} value={age} onChange={value => setAge(value as Age | 'any')}>
              <SegmentedControlItem value="any" label="Any" />
              {AGES.map(a => (
                <SegmentedControlItem key={a.id} value={a.id} label={a.name} xstyle={s.age} />
              ))}
            </SegmentedControl>
          </div>
          <div aria-live="polite" {...stylex.props(s.found)}>
            <span>{shown.length === 0 ? 'Nothing for that age yet.' : shown.length === 1 ? 'One lesson fits.' : \`\${shown.length} lessons fit.\`} They cost $38 each after the first.</span>
            {(subject !== null || age !== 'any') && (
              <button
                type="button"
                onClick={() => {
                  setSubject(null);
                  setAge('any');
                }}
                {...stylex.props(s.tap, s.link)}>
                Show everything
              </button>
            )}
          </div>
          <div {...stylex.props(s.week)}>
            {DAYS.map((day, d) => {
              const today = shown.filter(l => l.day === d);
              return (
                <div key={day} style={isPhone && today.length === 0 ? {display: 'none'} : undefined}>
                  <h3 {...stylex.props(s.dayName)}>{day}</h3>
                  <div {...stylex.props(s.lessons)}>
                    {today.length === 0 && <span {...stylex.props(s.none)}>The room is quiet</span>}
                    {today.map(l => {
                      const isOn = l.id === lessonId;
                      const paint = subjectOf(l.subject).color;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          aria-pressed={isOn}
                          onClick={() => {
                            setLessonId(l.id);
                            setSent(false);
                          }}
                          style={{backgroundColor: \`color-mix(in srgb, \${paint} 26%, var(--color-background-body))\`}}
                          {...stylex.props(s.tap, s.lesson, isOn && s.lessonOn)}>
                          <span {...stylex.props(s.lessonTime)}>{l.time}</span>
                          <span {...stylex.props(s.lessonName)}>{l.title}</span>
                          <span>with {l.teacher}</span>
                          <span {...stylex.props(s.lessonLeft)}>{isOn ? 'Your free trial' : l.left === 1 ? '1 place left' : \`\${l.left} places\`}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <Button variant="primary" size="lg" xstyle={s.btn} label={\`Try \${lesson.title}, \${DAYS[lesson.day]} at \${lesson.time}\`} onClick={() => go(trialRef)} style={{marginTop: 32, maxWidth: '100%'}}>
            Try “{lesson.title}” for free
          </Button>
        </section>

        <section ref={posterRef} {...stylex.props(s.wrap)}>
          <h2 {...stylex.props(s.h2)}>Saturdays are for making something</h2>
          <div {...stylex.props(s.posters)}>
            {WORKSHOPS.map(w => {
              const count = seats[w.id] ?? 0;
              return (
                <article key={w.id} {...stylex.props(s.poster)}>
                  <svg viewBox="0 0 300 400" aria-hidden="true" {...stylex.props(s.art)}>
                    {POSTERS[w.id]}
                  </svg>
                  <span {...stylex.props(s.quiet)}>{w.date}</span>
                  <h3 {...stylex.props(s.h3)}>{w.title}</h3>
                  <p {...stylex.props(s.quiet, s.posterText)}>
                    {w.text} {w.left - count === 0 ? 'No seats left.' : w.left - count === 1 ? 'One seat left.' : \`\${w.left - count} seats left.\`}
                  </p>
                  <div {...stylex.props(s.posterFoot)}>
                    <span {...stylex.props(s.price)}>\${w.price}</span>
                    {count === 0 ? (
                      <Button variant="secondary" xstyle={s.btn} label={\`Save a seat, \${w.title}\`} onClick={() => addSeat(w, 1)}>
                        Save a seat
                      </Button>
                    ) : (
                      <span {...stylex.props(s.count)}>
                        <IconButton variant="secondary" label={\`One seat fewer, \${w.title}\`} icon={<Icon icon={MinusIcon} size="sm" color="inherit" />} onClick={() => addSeat(w, -1)} />
                        <span aria-live="polite" {...stylex.props(s.countNum)}>
                          {count}
                        </span>
                        <IconButton variant="secondary" label={\`One seat more, \${w.title}\`} isDisabled={count >= w.left} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => addSeat(w, 1)} />
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <div {...stylex.props(s.section)} style={{paddingBottom: 0}}>
          <section ref={trialRef} {...stylex.props(s.trialBand)}>
            <div {...stylex.props(s.wrap, s.section, s.trial)}>
              <div>
                <h2 {...stylex.props(s.h2)}>{isSent ? \`See you \${DAYS[lesson.day]}, \${name.trim().split(' ')[0]}\` : 'The first one is on us'}</h2>
                <div {...stylex.props(s.picked)}>
                  <Thing id={lesson.subject} xstyle={s.pickedArt} isStill />
                  <div>
                    <h3 {...stylex.props(s.h3)}>{lesson.title}</h3>
                    <p {...stylex.props(s.quiet)}>
                      {DAYS[lesson.day]} at {lesson.time} with {lesson.teacher}
                    </p>
                    <p {...stylex.props(s.quiet)} style={{marginTop: 8}}>
                      Bring: {taught.bring.charAt(0).toLowerCase()}
                      {taught.bring.slice(1)}
                    </p>
                  </div>
                </div>
                {booked.length > 0 && (
                  <p {...stylex.props(s.seats)}>
                    Also {booked.map(w => \`\${seats[w.id]} for “\${w.title}”\`).join(', ')}. That is <strong>\${total}</strong>, and you pay when you get here.
                  </p>
                )}
              </div>
              {isSent ? (
                <div role="status" {...stylex.props(s.form)}>
                  <p style={{margin: 0, fontSize: 20, lineHeight: '31px'}}>Come up the red stairs next to the paint counter. {lesson.teacher} will be at the top. We will text {phone.trim()} the day before.</p>
                  <Button variant="secondary" xstyle={s.btn} label="Change something" onClick={() => setSent(false)} style={{alignSelf: 'start'}} />
                </div>
              ) : (
                <div {...stylex.props(s.form)}>
                  <div {...stylex.props(s.two)}>
                    <TextInput label="Who is coming?" size="lg" value={name} onChange={setName} autoComplete="name" status={isTried && !name.trim() ? {type: 'error', message: 'We put it on the door'} : undefined} />
                    <TextInput label="How old?" size="lg" value={howOld} onChange={setHowOld} isOptional />
                  </div>
                  <TextInput label="A grown-up’s mobile number" size="lg" value={phone} onChange={setPhone} autoComplete="tel" status={isTried && !phone.trim() ? {type: 'error', message: 'So we can text you'} : undefined} />
                  <Button variant="primary" size="lg" width="100%" label="Book the free trial" onClick={send} />
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.footBig)}>The neighbors know. They are in the choir.</p>
          <p {...stylex.props(s.footText)}>
            Upstairs at 74 Front Street, Duluth, Minnesota
            <br />
            (218) 555-0109
          </p>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};