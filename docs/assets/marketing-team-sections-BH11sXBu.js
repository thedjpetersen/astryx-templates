var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Team Sections — four ways to introduce the eight people behind
 * Nightlight, a phone line for new parents.
 *
 * Frame: LayoutHeader (name, jump control) | LayoutContent, one scroll of four
 * sections, each under a short caption.
 *
 * - Photo: four of them, photographed on the one week a year they share a
 *   table, beside a portrait of each of the others. Point at a face to meet them and
 *   the light falls on it. The two dashed outlines are open jobs.
 * - Portraits: filter by team, and ask all of them the same question.
 * - Hours: every city is a house that moves through its own day. The slider
 *   sets the time in Lisbon and the lights go out as people go to bed.
 * - Names: a searchable list beside one large portrait.
 *
 * One set of people runs through all four. Whoever you last pointed at in Photo
 * is the one shown in Names, and a name left on an open job appears on its
 * outline everywhere.
 *
 * Responsive contract:
 * - >=1200px: the day runs left to right.
 * - <1200px: the day runs top to bottom, one house per row.
 * - <960px: Names drops the large portrait and puts a face on each row.
 * - <=640px: the portraits move under the photo, three across, the jump control
 *   becomes a menu.
 *
 * Container policy: no cards. Portraits are photographs; names are rows
 * separated by rules.
 *
 * Fixture policy: fixed people and winter time differences. Photographs are
 * local files; four of the faces are cut from the one team picture. No clocks
 * or randomness.
 */

import {useRef, useState, type CSSProperties, type FormEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {ArrowLeftIcon, ArrowRightIcon} from 'lucide-react';

// ============= FIXTURES =============

type Team = 'Midwives' | 'Sleep' | 'App' | 'Office';
type CityId = 'lisbon' | 'nairobi' | 'hobart' | 'vancouver' | 'halifax';

/** One face: a file, where the face is in it (0 to 1), and how close to come. */
interface Shot {
  src: string;
  x: number;
  y: number;
  zoom: number;
}
interface Person {
  id: string;
  name: string;
  job: string;
  team: Team;
  city: CityId;
  desk: string;
  night: string;
  about: string;
  shot: Shot;
}

/** Hours ahead of Lisbon, in winter. */
const CITIES: {id: CityId; name: string; ahead: number; wall: string}[] = [
  {id: 'lisbon', name: 'Lisbon', ahead: 0, wall: '#FBF1DE'},
  {id: 'nairobi', name: 'Nairobi', ahead: 3, wall: '#F7B7A3'},
  {id: 'hobart', name: 'Hobart', ahead: 11, wall: '#C9BEF5'},
  {id: 'vancouver', name: 'Vancouver', ahead: -8, wall: '#A9D8C4'},
  {id: 'halifax', name: 'Halifax', ahead: -4, wall: '#F2C4D6'},
];

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

const TEAM_PHOTO = photo('catalog/media-team-founders.webp');

const PEOPLE: Person[] = [
  {id: 'rute', name: 'Rute Salgado', job: 'Founder and midwife', team: 'Midwives', city: 'lisbon', desk: 'Three cups of tea, all cold', night: 'Answers before the second ring', about: 'Eleven years on a ward in Setúbal, most of them at night. Started Nightlight when her sister rang at 3 a.m. to ask if babies always sound like that. They do.', shot: {src: photo('catalog/smb-dentist-portrait.webp'), x: 0.462, y: 0.26, zoom: 1.85}},
  {id: 'zainab', name: 'Zainab Said', job: 'Feeding midwife', team: 'Midwives', city: 'nairobi', desk: 'A list of songs that work', night: 'Tells you to drink some water', about: 'Ran a feeding clinic for six years. Will ask how you are before she asks about the baby.', shot: {src: TEAM_PHOTO, x: 0.215, y: 0.27, zoom: 2.2}},
  {id: 'tove', name: 'Tove Lindqvist', job: 'Midwife for the first weeks', team: 'Midwives', city: 'hobart', desk: 'Clay. She makes the mugs', night: 'Is wide awake. It is lunchtime', about: 'When Lisbon sleeps, Hobart is having lunch. Tove picks up the calls nobody else could, from the pottery she shares with a friend, and has never set an alarm to do it.', shot: {src: photo('catalog/smb-portrait-editorial.webp'), x: 0.378, y: 0.245, zoom: 1.85}},
  {id: 'omar', name: 'Omar Haddad', job: 'Newborn sleep', team: 'Sleep', city: 'lisbon', desk: 'A white noise machine, off', night: 'Whispers, even by email', about: 'Studied sleep for nine years and got very little of it. Has a daughter who proved him wrong about naps.', shot: {src: photo('catalog/media-portrait-author.webp'), x: 0.45, y: 0.4, zoom: 1.55}},
  {id: 'callum', name: 'Callum Reid', job: 'Sleep for new dads', team: 'Sleep', city: 'halifax', desk: 'A photo of a folded pram', night: 'Walks the hallway with you', about: 'Runs the Tuesday call for new fathers. It started with three of them. Now he needs a bigger Tuesday.', shot: {src: TEAM_PHOTO, x: 0.855, y: 0.25, zoom: 2.2}},
  {id: 'theo', name: 'Theo Laing', job: 'The app and the phone lines', team: 'App', city: 'vancouver', desk: 'Nine phones, six chargers', night: 'Checks that it rings', about: 'In two years the lines have been down for eleven minutes. He can tell you which eleven.', shot: {src: TEAM_PHOTO, x: 0.415, y: 0.24, zoom: 2.3}},
  {id: 'ines', name: 'Inês Prata', job: 'Answers the email', team: 'Office', city: 'lisbon', desk: 'A bell she is allowed to ring', night: 'Is asleep, sensibly', about: 'Writes back to everyone who writes to us. The photos you send are on the wall by the kettle.', shot: {src: TEAM_PHOTO, x: 0.64, y: 0.285, zoom: 2.3}},
  {id: 'nuno', name: 'Nuno Brito', job: 'Cooks the first week', team: 'Office', city: 'lisbon', desk: 'It is a stove', night: 'Left soup in the fridge', about: 'Cooks seven dinners for every family that joins, and drives them round himself. Ran a restaurant until his son was born. Says this is harder, and better.', shot: {src: photo('catalog/smb-chef-plating.webp'), x: 0.622, y: 0.155, zoom: 1.8}},
];

type JobId = 'auckland' | 'phones';
const JOBS: {id: JobId; title: string; team: Team; place: string; about: string; answers: Record<QuestionId, string>}[] = [
  {id: 'auckland', title: 'Midwife', team: 'Midwives', answers: {job: 'Midwife, near Auckland', desk: 'There is no desk yet. Bring one', night: 'Wide awake. It is teatime'}, place: 'Auckland, or near it', about: 'There are two hours, just after Hobart goes to bed, when it is only Vancouver. You would be those two hours. Four days a week, all of them in daylight.'},
  {id: 'phones', title: 'Phone engineer', team: 'App', answers: {job: 'Phone engineer', desk: 'There is a desk. It is empty', night: 'We hope you are asleep'}, place: 'Within three hours of Lisbon', about: 'Theo has not had a holiday since 2025. You would look after the lines with him, and then for two weeks without him.'},
];

/** Where each face is in the team picture, and the strip of it that belongs to them. */
const AT_TABLE = [
  {id: 'zainab', left: '0%', width: '28%', x: 22, y: 26},
  {id: 'theo', left: '28%', width: '25%', x: 42, y: 24},
  {id: 'ines', left: '53%', width: '23%', x: 64, y: 29},
  {id: 'callum', left: '76%', width: '24%', x: 84, y: 25},
];
const ELSEWHERE = ['rute', 'omar', 'tove', 'nuno'];

const TEAMS = ['Everyone', 'Midwives', 'Sleep', 'App', 'Office'] as const;
const QUESTIONS = [
  {id: 'job', label: 'What do you do?'},
  {id: 'desk', label: 'What is on your desk?'},
  {id: 'night', label: 'And at 3 a.m.?'},
] as const;
type QuestionId = (typeof QUESTIONS)[number]['id'];

const VARIANTS = [
  {id: 'photo', name: 'Photo', note: 'For a home page. Everyone in one place, open jobs included.'},
  {id: 'portraits', name: 'Portraits', note: 'For an about page. One question, eight answers.'},
  {id: 'hours', name: 'Hours', note: 'For a team that is spread out.'},
  {id: 'names', name: 'Names', note: 'For longer lists. Search it, or just read down.'},
] as const;
type VariantId = (typeof VARIANTS)[number]['id'];

const NUMBERS = ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

const cityOf = (id: CityId) => CITIES.find(item => item.id === id) as (typeof CITIES)[number];
const nameOf = (id: string) => PEOPLE.find(item => item.id === id)?.name ?? '';
const firstName = (person: Person) => person.name.split(' ')[0];
const localHour = (lisbon: number, ahead: number) => (lisbon + ahead + 24) % 24;
const isUp = (hour: number) => hour >= 7 && hour < 23;
const clock = (hour: number) => \`\${String(Math.floor(hour)).padStart(2, '0')}:\${hour % 1 === 0 ? '00' : '30'}\`;

function distance(ahead: number): string {
  if (ahead === 0) return 'where the kettle is';
  const hours = Math.abs(ahead);
  return \`\${hours} hours \${ahead > 0 ? 'ahead of' : 'behind'} Lisbon\`;
}

// ============= FACES =============

const INK = '#1D1826';
const HEAD = 'M38 52c0-18 9-28 22-28s22 10 22 28v8c0 16-10 26-22 26S38 76 38 60Z';
const SHOULDERS = 'M2 300V150c0-31 13-44 41-50q17 9 34 0c28 6 41 19 41 50v150Z';

/**
 * A face, cut from its photograph. The picture is laid out so that the face
 * sits in the middle of the box whatever shape the box is.
 */
function Portrait({person}: {person: Person}) {
  const {src, x, y, zoom} = person.shot;
  const top = Math.min(43, y * zoom * 100);
  return (
    <span {...stylex.props(s.shot)}>
      <img src={src} alt="" style={{height: \`\${zoom * 100}%\`, top: \`\${top}%\`, transform: \`translate(\${-x * 100}%, \${-y * 100}%)\`}} {...stylex.props(s.shotImage)} />
    </span>
  );
}

/** Somebody who does not work here yet. */
function Outline({isTaken}: {isTaken: boolean}) {
  return (
    <svg viewBox="0 0 120 150" aria-hidden="true" {...stylex.props(s.face)}>
      <path d={SHOULDERS} fill="var(--tm-empty)" stroke="var(--tm-outline)" strokeWidth="2.500" strokeDasharray={isTaken ? undefined : '7 6'} strokeLinecap="round" />
      <path d={HEAD} fill="var(--tm-empty)" stroke="var(--tm-outline)" strokeWidth="2.500" strokeDasharray={isTaken ? undefined : '7 6'} strokeLinecap="round" />
      {isTaken ? <path d="M51.500 57h.1M68.500 57h.1M53 72q7 6 14 0" stroke="var(--tm-outline)" strokeWidth="4" strokeLinecap="round" fill="none" /> : <path d="M60 46v18M51 55h18" stroke="var(--tm-outline)" strokeWidth="3" strokeLinecap="round" />}
    </svg>
  );
}

function Mark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M3 12a10 10 0 0 1 20 0v3H3Z" fill="var(--tm-lamp)" />
      <path d="M6 17h14v3a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z" fill="var(--color-text-primary)" />
      <path d="M11 25h4" stroke="var(--color-text-primary)" strokeWidth="2" />
    </svg>
  );
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#2B2370, #FFD766)',
  '--color-on-accent': 'light-dark(#FFFFFF, #211A52)',
  '--color-text-accent': 'light-dark(#2B2370, #FFD766)',
  '--color-background-body': 'light-dark(#FFFFFF, #14121E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #14121E)',
  '--tm-lamp': 'light-dark(#FFC533, #FFD766)',
  '--tm-field': 'light-dark(#CFC5FA, #3A3178)',
  '--tm-empty': 'light-dark(#DED7FC, #4A4090)',
  '--tm-outline': 'light-dark(#2B2370, #E4DDFF)',
  '--tm-midwives': 'light-dark(#BFDDF7, #8DB4D6)',
  '--tm-sleep': 'light-dark(#CFC5FA, #A89BDD)',
  '--tm-app': 'light-dark(#FFD580, #DDB05A)',
  '--tm-office': 'light-dark(#BDE3CB, #8CBB9F)',
  '--tm-job': 'light-dark(#EEEAFD, #2A2450)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SPRING = 'cubic-bezier(0.2, 0.9, 0.3, 1.2)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  bar: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 40, width: '100%', maxWidth: 1328, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 0}},
  title: {display: 'flex', alignItems: 'center', gap: 10, margin: 0, marginInlineEnd: 'auto', color: 'inherit', fontSize: 19, lineHeight: '26px', fontWeight: 750, letterSpacing: '-0.025em'},
  wrap: {width: '100%', maxWidth: 1360, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}},
  caption: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 16, rowGap: 2, paddingBlockStart: {default: 96, [PHONE]: 64}, paddingBlockEnd: 16},
  captionFirst: {paddingBlockStart: 24},
  captionName: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  small: {fontSize: 14, lineHeight: '20px'},
  big: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 38}, lineHeight: {default: '60px', [PHONE]: '40px'}, fontWeight: 800, letterSpacing: '-0.045em', textWrap: 'balance'},
  end: {height: 96},
  reset: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 3},
  face: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  shot: {position: 'relative', display: 'block', width: '100%', height: '100%', overflow: 'hidden'},
  shotImage: {position: 'absolute', insetInlineStart: '50%', width: 'auto', maxWidth: 'none', objectFit: 'cover'},

  // ---- photo ----
  photo: {overflow: 'hidden', backgroundColor: 'var(--tm-field)', paddingBlockStart: {default: 52, [PHONE]: 32}},
  photoText: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 24, alignItems: 'start'},
  meet: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12, minHeight: {default: 156, [PHONE]: 192}},
  meetName: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  meetText: {margin: 0, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},
  group: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.72fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, gap: 12, marginBlockStart: {default: 28, [PHONE]: 24}, paddingBlockEnd: {default: 40, [PHONE]: 24}},
  table: {position: 'relative', overflow: 'hidden', aspectRatio: '16 / 9', borderRadius: 16, backgroundColor: 'var(--tm-empty)'},
  tableImage: {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'},
  // One shade per person, lit where they sit. Only the one you met is shown.
  shade: {position: 'absolute', inset: 0, opacity: 0, pointerEvents: 'none', transitionProperty: 'opacity', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}},
  shadeOn: {opacity: 1},
  seat: {position: 'absolute', insetBlock: 0, outlineOffset: -4, borderRadius: 16},
  tag: {position: 'absolute', zIndex: 2, insetBlockEnd: 14, padding: '6px 12px', borderRadius: 16, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: 15, lineHeight: '20px', fontWeight: 650, whiteSpace: 'nowrap', pointerEvents: 'none', transform: 'translateX(-50%)'},
  others: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridAutoRows: {default: 'minmax(0, 1fr)', [STACK]: 'auto'}, gap: 12},
  other: {position: 'relative', display: 'block', overflow: 'hidden', width: '100%', height: {default: '100%', [STACK]: 'auto'}, aspectRatio: {default: 'auto', [STACK]: '1 / 1.25'}, borderRadius: 16, backgroundColor: 'var(--tm-empty)', transitionProperty: 'transform', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}, transitionTimingFunction: SPRING},
  otherOn: {transform: 'translateY(-6px)', outlineWidth: {default: 3, ':focus-visible': 3}, outlineOffset: 2},
  otherName: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, paddingInline: 12, paddingBlockStart: 36, paddingBlockEnd: 9, color: '#FFFFFF', fontSize: 15, lineHeight: '20px', fontWeight: 650, backgroundImage: 'linear-gradient(to top, rgba(16, 10, 34, 0.86) 0%, rgba(16, 10, 34, 0.7) 45%, rgba(16, 10, 34, 0) 100%)'},
  empty: {position: 'absolute', insetInline: '10%', insetBlockStart: '14%', aspectRatio: '120 / 150'},
  emptyName: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, paddingInline: 12, paddingBlock: 9, fontSize: 15, lineHeight: '20px', fontWeight: 650, backgroundColor: 'var(--tm-empty)'},

  // ---- portraits ----
  ask: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 12, marginBlockEnd: 24},
  askPhone: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, marginBlockEnd: 20},
  scrollX: {overflowX: 'auto', maxWidth: '100%'},
  tiles: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 20, [PHONE]: 16}},
  tile: {display: 'block', width: '100%', borderRadius: 16},
  tint: (color: string) => ({backgroundColor: color}),
  tileArt: {display: 'block', position: 'relative', aspectRatio: '1 / 1.12', borderRadius: 16, overflow: 'hidden'},
  tileFace: {display: 'block', height: '100%', transitionProperty: 'transform', transitionDuration: {default: '360ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)', transform: {default: 'none', ':is(button:hover *)': 'scale(1.04)'}},
  tileOutline: {display: 'block', height: '100%', paddingBlockStart: '14%', paddingInline: '7%', boxSizing: 'border-box'},
  tileName: {display: 'block', marginBlockStart: 12, fontSize: 17, lineHeight: '22px', fontWeight: 700, letterSpacing: '-0.015em'},
  tileAnswer: {display: 'block', marginBlockStart: 2, fontSize: 15, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty', minHeight: 42},

  // ---- hours ----
  hoursTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 24, alignItems: 'end', paddingBlockStart: 8, paddingBlockEnd: 32},
  hoursNote: {marginBlockStart: 12, fontSize: 18, lineHeight: '27px'},
  dial: {display: 'flex', alignItems: 'center', gap: 20},
  time: {fontSize: 34, lineHeight: '40px', fontWeight: 800, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', minWidth: 92},
  dialSlider: {flexGrow: 1, minWidth: 0},
  sky: {position: 'relative', overflow: 'hidden', height: 470, color: '#FFFFFF', colorScheme: 'dark'},
  skyDown: {height: 720},
  band: {position: 'absolute'},
  bandAcross: (left: string, width: string, color: string) => ({insetBlockStart: 0, insetBlockEnd: 86, insetInlineStart: left, width, backgroundColor: color}),
  bandDown: (top: string, height: string, color: string) => ({insetInline: 0, insetBlockStart: top, height, backgroundColor: color}),
  orb: (left: string, top: string, size: number, color: string) => ({position: 'absolute', insetInlineStart: left, insetBlockStart: top, width: size, height: size, borderRadius: '50%', backgroundColor: color, transform: 'translateX(-50%)'}),
  ground: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: 86, backgroundColor: '#2C5247'},
  tick: {position: 'absolute', fontSize: 14, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  tickAcross: (left: string, color: string) => ({insetInlineStart: left, insetBlockStart: 20, color, marginInlineStart: 6}),
  tickDown: (top: string, color: string) => ({insetInlineEnd: 16, insetBlockStart: top, color, marginBlockStart: 8}),
  plot: (left: string) => ({position: 'absolute', insetInlineStart: left, insetBlockEnd: 0, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center'}),
  roof: {display: 'block', flexShrink: 0, marginBlockEnd: -1},
  house: {display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingBlockStart: 12, boxSizing: 'border-box'},
  wide: (width: number) => ({width}),
  door: {width: 30, height: 56, borderStartStartRadius: 15, borderStartEndRadius: 15, alignSelf: 'flex-end', backgroundColor: '#5B2A3C'},
  window: {display: 'block', flexShrink: 0, width: 44, height: 50, borderRadius: 6, overflow: 'hidden', borderWidth: 3, borderStyle: 'solid', borderColor: '#FFFFFF', boxSizing: 'border-box', outlineColor: '#FFD766'},
  lit: {backgroundColor: '#FFD766'},
  dark: {backgroundColor: '#2A2F5E'},
  asleep: {display: 'block', height: '100%', filter: 'brightness(0.42) saturate(0.6)'},
  awake: {display: 'block', height: '100%'},
  sign: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 86, whiteSpace: 'nowrap', fontWeight: 700, lineHeight: '21px'},
  signTime: {fontWeight: 500, fontVariantNumeric: 'tabular-nums'},
  row: (top: string) => ({position: 'absolute', insetInlineStart: {default: 40, [PHONE]: 16}, insetBlockStart: top, transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: 12, height: 62, boxSizing: 'border-box', paddingInlineStart: 6, paddingInlineEnd: 14, borderRadius: 12, color: INK}),
  rowWindows: {display: 'flex', gap: 4},
  rowSign: {fontSize: 15, lineHeight: '19px', fontWeight: 700, whiteSpace: 'nowrap'},
  windowRow: {width: 40, height: 50},

  // ---- names ----
  names: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 4fr) minmax(0, 8fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, alignItems: 'start'},
  portrait: {position: 'sticky', insetBlockStart: 24, display: {default: 'block', [STACK]: 'none'}},
  portraitArt: {aspectRatio: '1 / 1.12', borderRadius: 20, overflow: 'hidden'},
  portraitText: {marginBlockStart: 16, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  finder: {display: 'flex', alignItems: 'center', gap: 16, marginBlockEnd: 12},
  finderInput: {width: {default: 320, [PHONE]: '100%'}},
  count: {flexShrink: 0, fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  item: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 5fr) 96px', [STACK]: '48px minmax(0, 1fr)'},
    columnGap: {default: 24, [STACK]: 14},
    alignItems: 'center',
    width: '100%',
    minHeight: {default: 58, [STACK]: 72},
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    outlineOffset: -2,
  },
  itemName: {fontSize: {default: 26, [STACK]: 18}, lineHeight: {default: '32px', [STACK]: '24px'}, fontWeight: 750, letterSpacing: {default: '-0.035em', [STACK]: '-0.02em'}, color: 'var(--color-text-secondary)', transitionProperty: 'color', transitionDuration: '120ms'},
  itemOn: {color: 'var(--color-text-primary)'},
  itemFace: {display: {default: 'none', [STACK]: 'block'}, width: 48, height: 48, borderRadius: 12, overflow: 'hidden'},
  itemWide: {display: {default: 'block', [STACK]: 'none'}},
  itemNarrow: {display: {default: 'none', [STACK]: 'block'}},
  nobody: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16, paddingBlock: 40},

  // ---- dialogs ----
  dialog: {color: 'var(--color-text-primary)'},
  dialogTop: {display: 'grid', gridTemplateColumns: {default: '216px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 24, [PHONE]: 16}, alignItems: 'center'},
  dialogArt: {height: {default: 260, [PHONE]: 240}, borderRadius: 16, overflow: 'hidden'},
  dialogHead: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 16, paddingBlockEnd: 16},
  dialogBody: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 20, paddingBlockEnd: 24},
  jobBody: {paddingBlockStart: 0},
  dialogText: {margin: 0, fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  facts: {display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: 20, rowGap: 6, margin: 0, marginBlockStart: 20},
  fact: {margin: 0},
  dialogFoot: {display: 'flex', alignItems: 'center', gap: 4, marginBlockStart: 24},
  push: {marginInlineEnd: 'auto'},
  form: {display: 'flex', flexDirection: 'column', gap: 16, marginBlockStart: 20},
});

const TEAM_TINT: Record<Team, string> = {Midwives: 'var(--tm-midwives)', Sleep: 'var(--tm-sleep)', App: 'var(--tm-app)', Office: 'var(--tm-office)'};

// ============= SHARED STATE =============

interface Crew {
  met: string;
  meet: (id: string) => void;
  open: (id: string) => void;
  openJob: (id: JobId) => void;
  /** First name left on each open job. */
  hopefuls: Partial<Record<JobId, string>>;
}
interface SectionProps {
  crew: Crew;
}

/** A mouse meets people on the way past, a keyboard meets them on focus. */
function introduce(id: string, crew: Crew) {
  return {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') crew.meet(id);
    },
    onFocus: (event: {currentTarget: HTMLElement}) => {
      if (event.currentTarget.matches(':focus-visible')) crew.meet(id);
    },
  };
}

// ============= PHOTO =============

function Photo({crew}: SectionProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const person = PEOPLE.find(item => item.id === crew.met);
  const job = JOBS.find(item => item.id === crew.met);
  const seat = AT_TABLE.find(item => item.id === crew.met);
  // The first press introduces somebody, the next one opens their page.
  const press = (id: string) => (id === crew.met ? crew.open(id) : crew.meet(id));
  return (
    <div {...stylex.props(s.photo)}>
      <div {...stylex.props(s.wrap, s.photoText)}>
        <h3 {...stylex.props(s.big)}>Eight people who pick up at 3 a.m.</h3>
        <div aria-live="polite" {...stylex.props(s.meet)}>
          <div>
            <h4 {...stylex.props(s.meetName)}>{person ? person.name : job?.title}</h4>
            <p {...stylex.props(s.meetText)}>{person ? \`\${person.job}, \${cityOf(person.city).name}\` : job?.place}</p>
          </div>
          <p {...stylex.props(s.meetText)}>{person ? person.about : job?.about}</p>
          {isPhone && <Button label={person ? \`More about \${firstName(person)}\` : 'About this job'} variant="primary" size="lg" onClick={() => (person ? crew.open(person.id) : job && crew.openJob(job.id))} />}
        </div>
      </div>
      <div {...stylex.props(s.wrap, s.group)}>
        <div {...stylex.props(s.table)}>
          <img src={TEAM_PHOTO} alt="Zainab, Theo, Inês and Callum laughing over drawings at a long wooden table" {...stylex.props(s.tableImage)} />
          {AT_TABLE.map(item => (
            <span key={item.id} style={{backgroundImage: \`radial-gradient(ellipse 19% 52% at \${item.x}% \${item.y + 8}%, rgba(20, 12, 44, 0) 62%, rgba(20, 12, 44, 0.58) 118%)\`}} {...stylex.props(s.shade, item.id === crew.met && s.shadeOn)} />
          ))}
          {AT_TABLE.map(item => (
            <button key={item.id} type="button" aria-label={nameOf(item.id)} {...introduce(item.id, crew)} onClick={() => press(item.id)} style={{left: item.left, width: item.width}} {...stylex.props(s.reset, s.seat)} />
          ))}
          {seat && person && <span aria-hidden="true" style={{left: \`\${seat.x}%\`}} {...stylex.props(s.tag)}>{firstName(person)}</span>}
        </div>
        <div {...stylex.props(s.others)}>
          {ELSEWHERE.map(id => {
            const other = PEOPLE.find(item => item.id === id) as Person;
            return (
              <button key={id} type="button" aria-label={other.name} {...introduce(id, crew)} onClick={() => press(id)} {...stylex.props(s.reset, s.other, id === crew.met && s.otherOn)}>
                <Portrait person={other} />
                <span {...stylex.props(s.otherName)}>{firstName(other)}</span>
              </button>
            );
          })}
          {JOBS.map(item => (
            <button key={item.id} type="button" aria-label={\`Open job: \${item.title}\`} {...introduce(item.id, crew)} onClick={() => press(item.id)} {...stylex.props(s.reset, s.other, item.id === crew.met && s.otherOn)}>
              <span {...stylex.props(s.empty)}><Outline isTaken={crew.hopefuls[item.id] !== undefined} /></span>
              <span {...stylex.props(s.emptyName)}>{crew.hopefuls[item.id] ?? 'You?'}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============= PORTRAITS =============

function Portraits({crew}: SectionProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [team, setTeam] = useState<string>('Everyone');
  const [question, setQuestion] = useState<string>('desk');
  const shown = PEOPLE.filter(person => team === 'Everyone' || person.team === team);
  const open = JOBS.filter(job => team === 'Everyone' || job.team === team);
  return (
    <div {...stylex.props(s.wrap)}>
      <div {...stylex.props(s.ask, isPhone && s.askPhone)}>
        {isPhone ? (
          <Selector label="Ask" isLabelHidden size="lg" width="100%" options={QUESTIONS.map(item => ({value: item.id, label: item.label}))} value={question} onChange={setQuestion} />
        ) : (
          <SegmentedControl label="Ask everyone" value={question} onChange={setQuestion}>
            {QUESTIONS.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.label} />)}
          </SegmentedControl>
        )}
        {isPhone ? (
          <Selector label="Team" isLabelHidden size="lg" width="100%" options={TEAMS.map(item => ({value: item, label: item}))} value={team} onChange={setTeam} />
        ) : (
          <SegmentedControl label="Team" value={team} onChange={setTeam}>
            {TEAMS.map(item => <SegmentedControlItem key={item} value={item} label={item} />)}
          </SegmentedControl>
        )}
      </div>
      <div {...stylex.props(s.tiles)}>
        {shown.map(person => (
          <button key={person.id} type="button" onClick={() => crew.open(person.id)} {...stylex.props(s.reset, s.tile)}>
            <span {...stylex.props(s.tileArt, s.tint(TEAM_TINT[person.team]))}><span {...stylex.props(s.tileFace)}><Portrait person={person} /></span></span>
            <span {...stylex.props(s.tileName)}>{person.name}</span>
            <span {...stylex.props(s.tileAnswer)}>{person[question as QuestionId]}</span>
          </button>
        ))}
        {open.map(job => (
          <button key={job.id} type="button" onClick={() => crew.openJob(job.id)} {...stylex.props(s.reset, s.tile)}>
            <span {...stylex.props(s.tileArt, s.tint('var(--tm-job)'))}><span {...stylex.props(s.tileOutline)}><Outline isTaken={crew.hopefuls[job.id] !== undefined} /></span></span>
            <span {...stylex.props(s.tileName)}>{crew.hopefuls[job.id] ?? 'You?'}</span>
            <span {...stylex.props(s.tileAnswer)}>{job.answers[question as QuestionId]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ============= HOURS =============

/** The sky at each hour of a day, as [from, to, colour]. */
const SKY: [number, number, string][] = [
  [0, 4.5, '#1D2150'],
  [4.5, 5.5, '#3B3A78'],
  [5.5, 7, '#9C6A9E'],
  [7, 8, '#F4A582'],
  [8, 9, '#FBD9A5'],
  [9, 16.5, '#BFE0F5'],
  [16.5, 17.5, '#FBD58F'],
  [17.5, 19, '#F28E68'],
  [19, 20, '#99527F'],
  [20, 21, '#3B3A78'],
  [21, 24, '#1D2150'],
];
const TICKS: [number, string, string][] = [[0, 'Midnight', '#FFFFFF'], [6, '06:00', '#FFFFFF'], [12, 'Noon', INK], [18, '18:00', INK]];
const share = (hour: number) => \`\${(hour / 24) * 100}%\`;

function Window({person, isAwake, crew, isRow = false}: {person: Person; isAwake: boolean; crew: Crew; isRow?: boolean}) {
  return (
    <button type="button" aria-label={\`\${person.name}, \${isAwake ? 'up' : 'asleep'}\`} onClick={() => crew.open(person.id)} {...stylex.props(s.reset, s.window, isRow && s.windowRow, isAwake ? s.lit : s.dark)}>
      <span {...stylex.props(isAwake ? s.awake : s.asleep)}><Portrait person={person} /></span>
    </button>
  );
}

function House({city, hour, crew}: {city: (typeof CITIES)[number]; hour: number; crew: Crew}) {
  const people = PEOPLE.filter(person => person.city === city.id);
  const width = people.length > 2 ? 164 : people.length > 1 ? 112 : 92;
  return (
    <>
      <svg width={width + 20} height="42" viewBox={\`0 0 \${width + 20} 42\`} aria-hidden="true" {...stylex.props(s.roof)}>
        <path d={\`M\${width - 34} 4h16v30h-16z\`} fill="#5B2A3C" />
        <path d={\`M4 42 \${width / 2 + 10} 4 \${width + 16} 42Z\`} fill="#8E3F4E" stroke="#8E3F4E" strokeWidth="6" strokeLinejoin="round" />
      </svg>
      <div {...stylex.props(s.house, s.tint(city.wall), s.wide(width))}>
        {people.map(person => <Window key={person.id} person={person} isAwake={isUp(hour)} crew={crew} />)}
        <span {...stylex.props(s.door)} />
      </div>
    </>
  );
}

function Hours({crew}: SectionProps) {
  const isAcross = useMediaQuery('(min-width: 1200px)');
  const [lisbon, setLisbon] = useState(9);
  const up = PEOPLE.filter(person => isUp(localHour(lisbon, cityOf(person.city).ahead))).length;
  const asleep = PEOPLE.length - up;
  return (
    <div>
      <div {...stylex.props(s.wrap, s.hoursTop)}>
        <div>
          <h3 {...stylex.props(s.big)}>Someone is always up</h3>
          <p aria-live="polite" {...stylex.props(s.quiet, s.hoursNote)}>
            {NUMBERS[up]} of us right now.{asleep > 0 && \` The other \${NUMBERS[asleep].toLowerCase()} \${asleep === 1 ? 'is' : 'are'} asleep, and we let them.\`}
          </p>
        </div>
        <div>
          <p {...stylex.props(s.quiet)}>In Lisbon it is</p>
          <div {...stylex.props(s.dial)}>
            <span {...stylex.props(s.time)}>{clock(lisbon)}</span>
            <div {...stylex.props(s.dialSlider)}><Slider label="Time in Lisbon" isLabelHidden min={0} max={23.5} step={0.5} value={lisbon} onChange={setLisbon} formatValue={clock} /></div>
          </div>
        </div>
      </div>
      <div {...stylex.props(s.sky, !isAcross && s.skyDown)}>
        {SKY.map(([from, to, color]) => <div key={from} {...stylex.props(s.band, isAcross ? s.bandAcross(share(from), share(to - from + 0.02), color) : s.bandDown(share(from), share(to - from + 0.02), color))} />)}
        <div {...stylex.props(isAcross ? s.orb('52%', '64px', 92, '#FFC533') : s.orb('86%', '56%', 84, '#FFC533'))} />
        <div {...stylex.props(isAcross ? s.orb('7.500%', '72px', 54, '#EDE9FF') : s.orb('88%', '7%', 48, '#EDE9FF'))} />
        {isAcross && <div {...stylex.props(s.ground)} />}
        {TICKS.map(([hour, label, color]) => <span key={label} {...stylex.props(s.tick, isAcross ? s.tickAcross(share(hour), color) : s.tickDown(share(hour), color))}>{label}</span>)}
        {CITIES.map(city => {
          const hour = localHour(lisbon, city.ahead);
          const sign = <><span>{city.name}</span><span {...stylex.props(s.signTime)}>{clock(hour)}</span></>;
          // A house near midnight is drawn on both edges, so it never pops.
          return [0, hour < 12 ? 24 : -24].map(shift => {
            const isCopy = shift !== 0;
            if (isAcross) {
              return (
                <div key={\`\${city.id}.\${shift}\`} aria-hidden={isCopy} inert={isCopy} {...stylex.props(s.plot(share(hour + shift)))}>
                  <House city={city} hour={hour} crew={crew} />
                  <span {...stylex.props(s.sign)}>{sign}</span>
                </div>
              );
            }
            return (
              <div key={\`\${city.id}.\${shift}\`} aria-hidden={isCopy} inert={isCopy} {...stylex.props(s.row(share(hour + shift)), s.tint(city.wall))}>
                <span {...stylex.props(s.rowWindows)}>{PEOPLE.filter(person => person.city === city.id).map(person => <Window key={person.id} person={person} isAwake={isUp(hour)} crew={crew} isRow />)}</span>
                <span {...stylex.props(s.rowSign)}>{city.name}<br /><span {...stylex.props(s.signTime)}>{clock(hour)}</span></span>
              </div>
            );
          });
        })}
      </div>
    </div>
  );
}

// ============= NAMES =============

function Names({crew}: SectionProps) {
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase();
  const found = PEOPLE.filter(person => \`\${person.name} \${person.job} \${person.team} \${cityOf(person.city).name}\`.toLowerCase().includes(words));
  const jobs = JOBS.filter(job => words === '' || \`\${job.title} \${job.place} open job\`.toLowerCase().includes(words));
  const person = PEOPLE.find(item => item.id === crew.met);
  const job = JOBS.find(item => item.id === crew.met);
  return (
    <div {...stylex.props(s.wrap, s.names)}>
      <div {...stylex.props(s.portrait)}>
        <div {...stylex.props(s.portraitArt, s.tint(person ? TEAM_TINT[person.team] : 'var(--tm-job)'))}>{person ? <Portrait person={person} /> : job && <span {...stylex.props(s.tileOutline)}><Outline isTaken={crew.hopefuls[job.id] !== undefined} /></span>}</div>
        <p {...stylex.props(s.portraitText)}>{person ? person.about : job?.about}</p>
      </div>
      <div>
        <div {...stylex.props(s.finder)}>
          <div {...stylex.props(s.finderInput)}><TextInput label="Find someone" isLabelHidden size="lg" width="100%" placeholder="A name, a city, a job" hasClear value={query} onChange={setQuery} /></div>
          <span aria-live="polite" {...stylex.props(s.quiet, s.count)}>{found.length === 1 ? '1 person' : \`\${found.length} people\`}</span>
        </div>
        <ul {...stylex.props(s.list)}>
          {found.map(item => (
            <li key={item.id}>
              <button type="button" {...introduce(item.id, crew)} onClick={() => crew.open(item.id)} {...stylex.props(s.reset, s.item)}>
                <span {...stylex.props(s.itemFace, s.tint(TEAM_TINT[item.team]))}><Portrait person={item} /></span>
                <span>
                  <span {...stylex.props(s.itemName, crew.met === item.id && s.itemOn)}>{item.name}</span>
                  <span {...stylex.props(s.quiet, s.small, s.itemNarrow)}>{item.job}, {cityOf(item.city).name}</span>
                </span>
                <span {...stylex.props(s.itemWide)}>{item.job}</span>
                <span {...stylex.props(s.quiet, s.itemWide)}>{cityOf(item.city).name}</span>
              </button>
            </li>
          ))}
          {jobs.map(item => (
            <li key={item.id}>
              <button type="button" {...introduce(item.id, crew)} onClick={() => crew.openJob(item.id)} {...stylex.props(s.reset, s.item)}>
                <span {...stylex.props(s.itemFace, s.tint('var(--tm-job)'))}><Outline isTaken={crew.hopefuls[item.id] !== undefined} /></span>
                <span>
                  <span {...stylex.props(s.itemName, crew.met === item.id && s.itemOn)}>{crew.hopefuls[item.id] ? \`\${crew.hopefuls[item.id]}, maybe\` : 'You?'}</span>
                  <span {...stylex.props(s.quiet, s.small, s.itemNarrow)}>{item.title}. {item.place}</span>
                </span>
                <span {...stylex.props(s.itemWide)}>{item.title}</span>
                <span {...stylex.props(s.quiet, s.itemWide)}>Open job</span>
              </button>
            </li>
          ))}
        </ul>
        {found.length + jobs.length === 0 && (
          <div {...stylex.props(s.nobody)}>
            <p {...stylex.props(s.quiet)}>Nobody here answers to “{query.trim()}”. There are only eight of us.</p>
            <Button label="Show everyone" variant="secondary" size="lg" onClick={() => setQuery('')} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============= DIALOGS =============

function PersonPage({person, turn, write}: {person: Person; turn: (by: number) => void; write: () => void}) {
  const city = cityOf(person.city);
  return (
    <>
      <div {...stylex.props(s.dialogBody, s.jobBody)}>
        <div {...stylex.props(s.dialogTop)}>
          <div {...stylex.props(s.dialogArt, s.tint(TEAM_TINT[person.team]))}><Portrait person={person} /></div>
          <p {...stylex.props(s.dialogText)}>{person.about}</p>
        </div>
        <dl {...stylex.props(s.facts)}>
          <dt {...stylex.props(s.quiet)}>Works in</dt><dd {...stylex.props(s.fact)}>{city.name}, {distance(city.ahead)}</dd>
          <dt {...stylex.props(s.quiet)}>On the desk</dt><dd {...stylex.props(s.fact)}>{person.desk}</dd>
          <dt {...stylex.props(s.quiet)}>At 3 a.m.</dt><dd {...stylex.props(s.fact)}>{person.night}</dd>
        </dl>
        <div {...stylex.props(s.dialogFoot)}>
          <span {...stylex.props(s.push)}><Button label={\`Write to \${firstName(person)}\`} variant="primary" size="lg" onClick={write} /></span>
          <IconButton label="Previous person" variant="ghost" size="lg" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => turn(-1)} />
          <IconButton label="Next person" variant="ghost" size="lg" icon={<Icon icon={ArrowRightIcon} size="sm" />} onClick={() => turn(1)} />
        </div>
      </div>
    </>
  );
}

function JobPage({job, hopeful, send}: {job: (typeof JOBS)[number]; hopeful?: string; send: (name: string) => void}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [hasTried, setHasTried] = useState(false);
  const isNamed = name.trim() !== '';
  const isReachable = /^\\S+@\\S+\\.\\S+$/.test(email.trim());
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setHasTried(true);
    if (isNamed && isReachable) send(name.trim().split(/\\s+/)[0]);
  };
  return (
    <div {...stylex.props(s.dialogBody, s.jobBody)}>
      <p {...stylex.props(s.dialogText)}>{job.about}</p>
      {hopeful ? (
        <p {...stylex.props(s.dialogText)} style={{marginBlockStart: 20, fontWeight: 650}}>Thank you, {hopeful}. Rute will write to you this week. We have put you in the picture for now.</p>
      ) : (
        <form noValidate onSubmit={submit} {...stylex.props(s.form)}>
          <TextInput label="Your name" size="lg" width="100%" autoComplete="name" value={name} onChange={setName} status={hasTried && !isNamed ? {type: 'error', message: 'We need something to call you'} : undefined} />
          <TextInput label="Email" type="email" size="lg" width="100%" autoComplete="email" value={email} onChange={setEmail} status={hasTried && !isReachable ? {type: 'error', message: 'That does not look like an email address'} : undefined} />
          <div><Button label="Say you are interested" type="submit" variant="primary" size="lg" /></div>
        </form>
      )}
    </div>
  );
}

// ============= PAGE =============

const SECTIONS: Record<VariantId, (props: SectionProps) => ReactNode> = {photo: Photo, portraits: Portraits, hours: Hours, names: Names};

function Collection() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 640px)');
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string>('photo');
  const [met, setMet] = useState('rute');
  const [opened, setOpened] = useState<string | null>(null);
  const [hopefuls, setHopefuls] = useState<Crew['hopefuls']>({});
  const person = PEOPLE.find(item => item.id === opened);
  const job = JOBS.find(item => item.id === opened);

  const open = (id: string) => {
    setMet(id);
    setOpened(id);
  };
  const crew: Crew = {met, meet: setMet, open, openJob: open, hopefuls};
  const turn = (by: number) => {
    const index = PEOPLE.findIndex(item => item.id === opened);
    open(PEOPLE[(index + by + PEOPLE.length) % PEOPLE.length].id);
  };

  const sections = () => Array.from(scroller.current?.querySelectorAll<HTMLElement>('[data-section]') ?? []);
  const jump = (id: string) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sections().find(node => node.dataset.section === id)?.scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'});
  };
  const spy = () => {
    const box = scroller.current;
    if (box === null) return;
    const top = box.getBoundingClientRect().top;
    const nodes = sections();
    const isAtEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    const current = isAtEnd ? nodes.at(-1) : nodes.filter(node => node.getBoundingClientRect().top - top < box.clientHeight * 0.4).at(-1);
    if (current?.dataset.section) setActive(current.dataset.section);
  };

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.bar)}>
              <h1 {...stylex.props(s.title)}><Mark />Nightlight</h1>
              {isPhone ? (
                <Selector label="Go to a section" isLabelHidden width={140} options={VARIANTS.map(item => ({value: item.id, label: item.name}))} value={active} onChange={jump} />
              ) : (
                <SegmentedControl label="Go to a section" value={active} onChange={jump}>
                  {VARIANTS.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.name} />)}
                </SegmentedControl>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} ref={scroller} onScroll={spy}>
            {VARIANTS.map((item, index) => {
              const Section = SECTIONS[item.id];
              return (
                <section key={item.id} data-section={item.id} aria-label={item.name}>
                  <div {...stylex.props(s.wrap, s.caption, index === 0 && s.captionFirst)}>
                    <h2 {...stylex.props(s.captionName)}>{item.name}</h2>
                    <p {...stylex.props(s.quiet)}>{item.note}</p>
                  </div>
                  <Section crew={crew} />
                </section>
              );
            })}
            <div {...stylex.props(s.end)} />
          </LayoutContent>
        }
      />
      <Dialog isOpen={opened !== null} onOpenChange={next => !next && setOpened(null)} width={560} padding={0} style={theme}>
        <div {...stylex.props(s.dialog)}>
          <div {...stylex.props(s.dialogHead)}><DialogHeader title={person?.name ?? job?.title ?? ''} subtitle={person?.job ?? job?.place} onOpenChange={() => setOpened(null)} /></div>
          {person && <PersonPage person={person} turn={turn} write={() => toast({body: \`A note to \${firstName(person)} would open here\`, uniqueID: 'write', collisionBehavior: 'overwrite'})} />}
          {job && <JobPage key={job.id} job={job} hopeful={hopefuls[job.id]} send={name => setHopefuls({...hopefuls, [job.id]: name})} />}
        </div>
      </Dialog>
    </div>
  );
}

export default function MarketingTeamSections() {
  return (
    <ToastViewport position="bottomStart">
      <Collection />
    </ToastViewport>
  );
}
`;export{e as default};