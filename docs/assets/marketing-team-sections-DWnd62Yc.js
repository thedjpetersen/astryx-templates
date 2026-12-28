var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Team Sections — four ways to introduce the fourteen people behind
 * Nightlight, a phone line for new parents.
 *
 * Frame: LayoutHeader (name, jump control) | LayoutContent, one scroll of four
 * sections, each under a short caption.
 *
 * - Photo: a team picture with everyone in it. Point at a face to meet them.
 *   The two dashed outlines are open jobs.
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
 * - <=640px: the photo closes up to four across, portraits go two across, the
 *   jump control becomes a menu.
 *
 * Container policy: no cards. Portraits are colour fields; names are rows
 * separated by rules.
 *
 * Fixture policy: fixed people and winter time differences. Faces are drawn
 * here from parts. No clocks, randomness or network assets.
 */

import {useId, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent, type ReactNode} from 'react';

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
type CityId = 'lisbon' | 'nairobi' | 'kochi' | 'hobart' | 'vancouver' | 'halifax';
type HairStyle = 'bob' | 'long' | 'ponytail' | 'short' | 'quiff' | 'curly' | 'afro' | 'buzz' | 'sides' | 'waves' | 'locs' | 'bun' | 'scarf' | 'beanie';
type TopStyle = 'scrubs' | 'crew' | 'collar' | 'roll' | 'stripes' | 'cardigan' | 'hoodie' | 'dungarees';

interface Look {
  skin: string;
  hair: string;
  style: HairStyle;
  top: string;
  wears: TopStyle;
  beard?: 'full' | 'moustache';
  hasGlasses?: boolean;
  headset?: string;
  earrings?: string;
  mouth?: 'smile' | 'grin' | 'calm';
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
  look: Look;
}

/** Hours ahead of Lisbon, in winter. */
const CITIES: {id: CityId; name: string; ahead: number; wall: string}[] = [
  {id: 'lisbon', name: 'Lisbon', ahead: 0, wall: '#FBF1DE'},
  {id: 'nairobi', name: 'Nairobi', ahead: 3, wall: '#F7B7A3'},
  {id: 'kochi', name: 'Kochi', ahead: 5.5, wall: '#FFD98A'},
  {id: 'hobart', name: 'Hobart', ahead: 11, wall: '#C9BEF5'},
  {id: 'vancouver', name: 'Vancouver', ahead: -8, wall: '#A9D8C4'},
  {id: 'halifax', name: 'Halifax', ahead: -4, wall: '#F2C4D6'},
];

const PEOPLE: Person[] = [
  {id: 'rute', name: 'Rute Salgado', job: 'Founder and midwife', team: 'Midwives', city: 'lisbon', desk: 'Three cups of tea, all cold', night: 'Answers before the second ring', about: 'Twenty years on a ward in Setúbal, most of them at night. Started Nightlight when her sister rang at 3 a.m. to ask if babies always sound like that. They do.', look: {skin: '#E3AE85', hair: '#2B1B18', style: 'bob', top: '#2F6F62', wears: 'scrubs', headset: '#F7F2FF', mouth: 'smile'}},
  {id: 'callum', name: 'Callum Reid', job: 'Midwife', team: 'Midwives', city: 'halifax', desk: 'A doll with a very tired face', night: 'Speaks slowly, on purpose', about: 'Has delivered 1,140 babies and remembers most of the names. Sings to them off key and says that is the trick.', look: {skin: '#F6D3BB', hair: '#C2582B', style: 'short', top: '#3D6FB6', wears: 'scrubs', beard: 'full', mouth: 'smile'}},
  {id: 'anjali', name: 'Anjali Menon', job: 'Midwife for twins', team: 'Midwives', city: 'kochi', desk: 'Two of everything', night: 'Asks who is holding whom', about: 'Has twins, looks after twins and lives next door to twins. Takes her calls with noise on both sides.', look: {skin: '#B57A4C', hair: '#1C1416', style: 'long', top: '#C8415B', wears: 'scrubs', earrings: '#F2B632', mouth: 'grin'}},
  {id: 'zainab', name: 'Zainab Said', job: 'Feeding midwife', team: 'Midwives', city: 'nairobi', desk: 'A list of songs that work', night: 'Tells you to drink some water', about: 'Ran a feeding clinic for eleven years. Will ask how you are before she asks about the baby.', look: {skin: '#8C5535', hair: '#F2B632', style: 'scarf', top: '#2F6F62', wears: 'scrubs', mouth: 'smile'}},
  {id: 'tove', name: 'Tove Lindqvist', job: 'Midwife for the first weeks', team: 'Midwives', city: 'hobart', desk: 'Binoculars, for the gulls', night: 'Is wide awake. It is lunchtime', about: 'When Lisbon sleeps, Hobart is having lunch. Tove picks up the calls nobody else could, and has never set an alarm to do it.', look: {skin: '#F9DCC8', hair: '#E9C46A', style: 'ponytail', top: '#3D6FB6', wears: 'scrubs', headset: '#1D1826', mouth: 'calm'}},
  {id: 'omar', name: 'Omar Haddad', job: 'Newborn sleep', team: 'Sleep', city: 'lisbon', desk: 'A white noise machine, off', night: 'Whispers, even by email', about: 'Studied sleep for nine years and got very little of it. Has a daughter who proved him wrong about naps.', look: {skin: '#D79F72', hair: '#1F1A1C', style: 'quiff', top: '#1F2A52', wears: 'roll', beard: 'full', mouth: 'calm'}},
  {id: 'beth', name: 'Beth Comeau', job: 'Toddler sleep', team: 'Sleep', city: 'halifax', desk: 'Stickers. So many stickers', night: 'Has heard that one before', about: 'Raised four children and a fair number of other people’s. Knows eleven ways to leave a bedroom.', look: {skin: '#F3CDB4', hair: '#C9CCD6', style: 'waves', top: '#E5573A', wears: 'cardigan', hasGlasses: true, mouth: 'smile'}},
  {id: 'juma', name: 'Juma Karisa', job: 'Sleep for new dads', team: 'Sleep', city: 'nairobi', desk: 'A photo of a folded pram', night: 'Walks the hallway with you', about: 'Runs the Tuesday call for new fathers. It started with three of them. Now he needs a bigger Tuesday.', look: {skin: '#5F3823', hair: '#17110F', style: 'buzz', top: '#F2B632', wears: 'crew', mouth: 'grin'}},
  {id: 'arun', name: 'Arun Pillai', job: 'Night feeds', team: 'Sleep', city: 'kochi', desk: 'A chart he is proud of', night: 'Counts the minutes so you can stop', about: 'Keeps the numbers. When he says it gets easier at twelve weeks, he has 60,000 nights to point at.', look: {skin: '#9A623C', hair: '#1A1315', style: 'curly', top: '#F7EEDD', wears: 'collar', hasGlasses: true, mouth: 'smile'}},
  {id: 'nuno', name: 'Nuno Brito', job: 'iPhone app', team: 'App', city: 'lisbon', desk: 'One plant, doing its best', night: 'Makes the screen darker', about: 'Built the button you can press with one thumb while holding a baby. Tested it with a bag of flour.', look: {skin: '#EBBE98', hair: '#4A2E22', style: 'beanie', top: '#5B6B7F', wears: 'hoodie', beard: 'moustache', mouth: 'calm'}},
  {id: 'mei', name: 'Mei Chow', job: 'Design', team: 'App', city: 'vancouver', desk: 'Every pencil, sharpened', night: 'Takes one more thing away', about: 'Designs for people who can only read four words. Most of her work is choosing the four.', look: {skin: '#F2CDA6', hair: '#17161C', style: 'bun', top: '#1F2A52', wears: 'stripes', earrings: '#E5573A', mouth: 'smile'}},
  {id: 'theo', name: 'Theo Laing', job: 'Android and the phone lines', team: 'App', city: 'vancouver', desk: 'Nine phones, six chargers', night: 'Checks that it rings', about: 'In two years the lines have been down for eleven minutes. He can tell you which eleven.', look: {skin: '#70442B', hair: '#231813', style: 'locs', top: '#2F6F62', wears: 'crew', mouth: 'smile'}},
  {id: 'ines', name: 'Inês Prata', job: 'Answers the email', team: 'Office', city: 'lisbon', desk: 'A bell she is allowed to ring', night: 'Is asleep, sensibly', about: 'Writes back to everyone who writes to us. The photos you send are on the wall by the kettle.', look: {skin: '#A86B43', hair: '#38211A', style: 'afro', top: '#F08CA8', wears: 'dungarees', earrings: '#FBF1DE', mouth: 'grin'}},
  {id: 'wil', name: 'Wil Groves', job: 'Money', team: 'Office', city: 'lisbon', desk: 'Paper. He likes paper', night: 'Went home at five', about: 'Has retired twice and come back twice. Makes sure the calls stay free and that we can afford the tea.', look: {skin: '#F1C3A7', hair: '#E4E3E6', style: 'sides', top: '#7A3B52', wears: 'collar', beard: 'moustache', mouth: 'calm'}},
];

type JobId = 'auckland' | 'phones';
const JOBS: {id: JobId; title: string; place: string; about: string}[] = [
  {id: 'auckland', title: 'Midwife', place: 'Auckland, or near it', about: 'There are two hours, just after Hobart goes to bed, when it is only Vancouver. You would be those two hours. Four days a week, all of them in daylight.'},
  {id: 'phones', title: 'Phone engineer', place: 'Within three hours of Lisbon', about: 'Theo has not had a holiday since 2025. You would look after the lines with him, and then for two weeks without him.'},
];

type Slot = {person: Person} | {job: JobId};
const at = (id: string): Slot => ({person: PEOPLE.find(item => item.id === id) as Person});
/** Back row first, left to right. */
const PHOTO: Slot[] = [at('callum'), {job: 'auckland'}, at('juma'), at('theo'), at('wil'), at('tove'), at('omar'), at('beth'), at('nuno'), at('arun'), at('zainab'), at('ines'), at('mei'), at('rute'), {job: 'phones'}, at('anjali')];

const TEAMS = ['Everyone', 'Midwives', 'Sleep', 'App', 'Office'] as const;
const QUESTIONS = [
  {id: 'job', label: 'What do you do?'},
  {id: 'desk', label: 'What is on your desk?'},
  {id: 'night', label: 'And at 3 a.m.?'},
] as const;
type QuestionId = (typeof QUESTIONS)[number]['id'];

const VARIANTS = [
  {id: 'photo', name: 'Photo', note: 'For a home page. Everyone in one picture, open jobs included.'},
  {id: 'portraits', name: 'Portraits', note: 'For an about page. One question, fourteen answers.'},
  {id: 'hours', name: 'Hours', note: 'For a team that is spread out.'},
  {id: 'names', name: 'Names', note: 'For longer lists. Search it, or just read down.'},
] as const;
type VariantId = (typeof VARIANTS)[number]['id'];

const NUMBERS = ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen'];

const cityOf = (id: CityId) => CITIES.find(item => item.id === id) as (typeof CITIES)[number];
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
/** Runs well past the box, so that a row in front always covers the end. */
const BODY = 'M2 300V150c0-31 13-44 41-50 4-1 6-3 7-7 5 8 15 8 20 0 1 4 3 6 7 7 28 6 41 19 41 50v150Z';
const SHOULDERS = 'M2 300V150c0-31 13-44 41-50q17 9 34 0c28 6 41 19 41 50v150Z';
const darker = (color: string, amount = 18) => \`color-mix(in oklab, \${color}, #1D1030 \${amount}%)\`;

const HAIR_BACK: Partial<Record<HairStyle, (hair: string) => ReactNode>> = {
  bob: hair => <path d="M29 56c0-26 12-39 31-39s31 13 31 39v24q0 9-9 9H38q-9 0-9-9Z" fill={hair} />,
  long: hair => <path d="M28 58c0-28 12-41 32-41s32 13 32 41v50q-10 10-22 4H50q-12 6-22-4Z" fill={hair} />,
  ponytail: hair => <path d="M76 24c18-5 30 6 28 26-1 15-9 24-12 38-9-10-12-28-18-44Z" fill={hair} />,
  afro: hair => <circle cx="60" cy="44" r="36" fill={hair} />,
  waves: hair => <path d="M27 62c-3-33 13-46 33-46s36 13 33 46c1 9-2 15-8 19-9 3-12-3-12-10H47c0 7-3 13-12 10-6-4-9-10-8-19Z" fill={hair} />,
  bun: hair => <circle cx="60" cy="13" r="12" fill={hair} />,
  locs: hair => <><circle cx="60" cy="44" r="29" fill={hair} /><path d="M36 50h48v46H36z" fill={darker(hair, 30)} /><path d="M35 46v46M44 46v58M76 46v58M85 46v46" stroke={hair} strokeWidth="9" strokeLinecap="round" fill="none" /></>,
  curly: hair => <circle cx="60" cy="38" r="26" fill={hair} />,
};

const HAIR_FRONT: Record<HairStyle, (hair: string) => ReactNode> = {
  bob: hair => <path d="M37 58c-1-24 8-37 23-37s24 13 23 37c-3-6-4-10-5-14-13 1-28 1-36 0-1 4-2 8-5 14Z" fill={hair} />,
  long: hair => <path d="M36 62c-1-26 8-41 24-41s25 15 24 41c-4-5-6-12-7-19-7-2-13-7-17-13-4 6-10 11-17 13-1 7-3 14-7 19Z" fill={hair} />,
  ponytail: hair => <path d="M36 56c-2-23 8-35 24-35s26 12 24 35c-4-6-6-11-8-17-13 2-23 0-29-4-4 6-8 13-11 21Z" fill={hair} />,
  short: hair => <path d="M36 56c-5-26 8-38 25-38s27 12 23 38c-3-3-5-8-6-14-11 1-23-1-31-6-4 5-8 12-11 20Z" fill={hair} />,
  quiff: hair => <path d="M36 54c-4-14-3-24 3-29 3-11 19-18 34-11 11 5 14 20 11 40-3-4-5-9-6-14-13 0-24-2-34-6-3 5-6 12-8 20Z" fill={hair} />,
  curly: hair => (
    <g fill={hair}>
      {[[37, 46, 7], [39, 34, 9], [48, 24, 10], [60, 20, 10], [72, 24, 10], [81, 34, 9], [83, 46, 7], [52, 34, 8], [66, 33, 8]].map(([x, y, r]) => <circle key={\`\${x}.\${y}\`} cx={x} cy={y} r={r} />)}
    </g>
  ),
  afro: hair => <path d="M36 54c0-22 9-34 24-34s24 12 24 34c-4-8-9-13-16-15H52c-7 2-12 7-16 15Z" fill={hair} />,
  buzz: hair => <path d="M37 52c-1-20 8-30 23-30s24 10 23 30c-3-6-5-10-8-12-10-3-20-3-30 0-3 2-5 6-8 12Z" fill={hair} />,
  sides: hair => <path d="M37 60c-7-4-7-18 1-23 1 8 1 15-1 23ZM83 60c7-4 7-18-1-23-1 8-1 15 1 23Z" fill={hair} />,
  waves: hair => <path d="M37 56c-3-22 7-35 24-35 15 0 24 11 22 35-7-3-11-8-13-14-8 2-14 0-18-5-3 9-8 16-15 19Z" fill={hair} />,
  locs: hair => (
    <>
      <path d="M36 52c-1-20 8-32 24-32s25 12 24 32c-3-5-6-9-8-14H44c-2 5-5 9-8 14Z" fill={hair} />
      <path d="M60 20c-10 4-17 12-20 26M60 20c-4 6-7 12-7 20M60 20c4 6 7 12 7 20M60 20c10 4 17 12 20 26" stroke={darker(hair, 40)} strokeWidth="1.600" fill="none" />
    </>
  ),
  bun: hair => <path d="M37 54c-1-21 8-33 23-33s24 12 23 33c-5-10-13-17-23-17s-18 7-23 17Z" fill={hair} />,
  scarf: hair => (
    <>
      <path fillRule="evenodd" d="M60 14c24 0 33 17 32 42 0 20 3 33 12 44-14 16-74 16-88 0 9-11 12-24 12-44-1-25 8-42 32-42Zm0 17c-13 0-20 9-20 24 0 18 8 30 20 30s20-12 20-30c0-15-7-24-20-24Z" fill={hair} />
      <path d="M34 88c14 12 36 12 50-2M30 100c20 10 44 8 58-6" stroke={darker(hair, 22)} strokeWidth="2" strokeLinecap="round" fill="none" />
    </>
  ),
  beanie: hair => (
    <>
      <path d="M37 60V46h46v14c-3-3-4-6-5-10H42c-1 4-2 7-5 10Z" fill={hair} />
      <path d="M34 42c0-19 11-28 26-28s26 9 26 28Z" fill="#E5573A" />
      <rect x="31" y="37" width="58" height="12" rx="4" fill="#C2432A" />
    </>
  ),
};

function Top({look, clip}: {look: Look; clip: string}) {
  const shade = darker(look.top);
  const skin = look.skin;
  switch (look.wears) {
    case 'scrubs':
      return <><path d="M44 97 60 122 76 97 70 90H50Z" fill={skin} /><path d="M42 98 60 125 78 98" stroke={shade} strokeWidth="5" strokeLinejoin="round" fill="none" /><path d="M82 128h18v3H82z" fill={shade} /></>;
    case 'collar':
      return <><path d="M60 108v72" stroke={shade} strokeWidth="2" /><path d="M46 92 60 108l-14 12-9-18ZM74 92 60 108l14 12 9-18Z" fill={darker(look.top, 9)} /></>;
    case 'roll':
      return <path d="M45 86q15 9 30 0v18q-15 9-30 0Z" fill={shade} />;
    case 'stripes':
      return <g clipPath={\`url(#\${clip})\`}><path d="M0 124h120M0 138h120M0 152h120M0 166h120" stroke="#FBF1DE" strokeWidth="5" /></g>;
    case 'cardigan':
      return <><path d="M46 96h28l-8 84H54Z" fill="#FBF1DE" /><path d="M46 96q8 30 7 84M74 96q-8 30-7 84" stroke={shade} strokeWidth="4" fill="none" /></>;
    case 'hoodie':
      return <><path d="M36 102c4-14 14-14 24-6 10-8 20-8 24 6-8 12-40 12-48 0Z" fill={shade} /><path d="M52 108v18M68 108v18" stroke="#FBF1DE" strokeWidth="2.500" strokeLinecap="round" /></>;
    case 'dungarees':
      return <><path d="M38 180v-44h44v44Z" fill="#2D4FA8" /><path d="M41 138 33 102M79 138l8-36" stroke="#2D4FA8" strokeWidth="9" /><circle cx="42" cy="138" r="3" fill="#F2B632" /><circle cx="78" cy="138" r="3" fill="#F2B632" /></>;
    default:
      return <path d="M47 97q13 14 26 0" stroke={shade} strokeWidth="5" strokeLinecap="round" fill="none" />;
  }
}

/** Head and shoulders in a 120 by 150 box. \`crop\` keeps only the face. */
function Face({look, isAsleep = false, crop = false}: {look: Look; isAsleep?: boolean; crop?: boolean}) {
  const clip = useId();
  const {skin, hair, style} = look;
  const line = \`color-mix(in oklab, \${skin}, #4A1208 48%)\`;
  const mouth = isAsleep ? 'calm' : (look.mouth ?? 'smile');
  return (
    <svg viewBox={crop ? '18 6 84 98' : '0 0 120 150'} preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.face, crop && s.faceCrop)}>
      <defs><clipPath id={clip}><path d={BODY} /></clipPath></defs>
      {HAIR_BACK[style]?.(hair)}
      <path d="M50 72h20v26q-10 9-20 0Z" fill={skin} />
      <path d="M50 81q10 9 20 0v6q-10 10-20 0Z" fill={darker(skin, 14)} />
      <path d={BODY} fill={look.top} />
      <path d="M50 88h20v7q-10 11-20 0Z" fill={skin} />
      <Top look={look} clip={clip} />
      {style !== 'scarf' && <><circle cx="37" cy="59" r="5.500" fill={skin} /><circle cx="83" cy="59" r="5.500" fill={skin} /></>}
      <path d={HEAD} fill={skin} />
      <circle cx="46" cy="67" r="4.500" fill="#E5573A" opacity="0.200" /><circle cx="74" cy="67" r="4.500" fill="#E5573A" opacity="0.200" />
      {look.beard === 'full' && <path d="M38 56c1 6 4 10 9 11 7-4 19-4 26 0 5-1 8-5 9-11 3 22-6 33-22 33S35 78 38 56Z" fill={hair} />}
      {look.beard === 'moustache' && <path d="M48 71c2-6 8-7 12-4 4-3 10-2 12 4-4 2-9 2-12-1-3 3-8 3-12 1Z" fill={hair} />}
      {isAsleep ? <path d="M47.500 57q4 4 8 0M64.500 57q4 4 8 0" stroke={INK} strokeWidth="2.200" strokeLinecap="round" fill="none" /> : <><circle cx="51.500" cy="57" r="2.900" fill={INK} /><circle cx="68.500" cy="57" r="2.900" fill={INK} /></>}
      <path d="M47 49q4-3 8-1M65 48q4-2 8 1" stroke={style === 'scarf' ? '#2A1A14' : darker(hair, 25)} strokeWidth="2.200" strokeLinecap="round" fill="none" />
      <path d="M60 58q-4 6-1 8" stroke={line} strokeWidth="1.900" strokeLinecap="round" fill="none" />
      {mouth === 'smile' && <path d="M53 74q7 6 14 0" stroke={look.beard === 'full' ? '#FBF1DE' : line} strokeWidth="2.300" strokeLinecap="round" fill="none" />}
      {mouth === 'grin' && <path d="M51.500 72h17q-1 9-8.500 9t-8.500-9Z" fill="#FFFFFF" stroke={line} strokeWidth="1.300" strokeLinejoin="round" />}
      {mouth === 'calm' && <path d="M55 76h10" stroke={look.beard === 'full' ? '#FBF1DE' : line} strokeWidth="2.300" strokeLinecap="round" />}
      {HAIR_FRONT[style](hair)}
      {look.hasGlasses && <g stroke={INK} strokeWidth="2" fill="none"><circle cx="51" cy="57" r="8" /><circle cx="69" cy="57" r="8" /><path d="M59 56q1-2 2 0M43 55l-5-1M77 55l5-1" /></g>}
      {look.earrings && <><circle cx="37" cy="68" r="3" fill={look.earrings} /><circle cx="83" cy="68" r="3" fill={look.earrings} /></>}
      {look.headset && <><path d="M35 57V48c0-19 10-30 25-30s25 11 25 30v9" stroke={look.headset} strokeWidth="3.500" fill="none" /><rect x="30" y="51" width="10" height="17" rx="5" fill={look.headset} /><rect x="80" y="51" width="10" height="17" rx="5" fill={look.headset} /><path d="M35 67q2 13 15 14" stroke={look.headset} strokeWidth="2.500" fill="none" /><circle cx="51" cy="81" r="3" fill={look.headset} /></>}
    </svg>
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
  faceCrop: {overflow: 'hidden'},

  // ---- photo ----
  photo: {overflow: 'hidden', backgroundColor: 'var(--tm-field)', paddingBlockStart: {default: 52, [PHONE]: 32}},
  photoText: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 24, alignItems: 'start'},
  meet: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12, minHeight: {default: 156, [PHONE]: 192}},
  meetName: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  meetText: {margin: 0, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},
  group: {position: 'relative', width: '100%', maxWidth: {default: 1180, [PHONE]: 'none'}, marginInline: 'auto', marginBlockStart: {default: 40, [PHONE]: 44}, aspectRatio: {default: '1180 / 430', [PHONE]: '390 / 398'}},
  stand: {position: 'absolute', width: {default: '17%', [PHONE]: '32%'}, aspectRatio: '120 / 150', transform: 'translateX(-50%)', pointerEvents: 'none', transitionProperty: 'transform', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}, transitionTimingFunction: SPRING, outlineWidth: 0},
  standAt: (left: string, top: string) => ({insetInlineStart: left, insetBlockStart: top}),
  standOn: {transform: 'translate(-50%, -14px)'},
  solid: {display: 'block', height: '100%', pointerEvents: 'auto'},
  tag: {position: 'absolute', zIndex: 5, padding: '6px 12px', borderRadius: 16, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: 15, lineHeight: '20px', fontWeight: 650, whiteSpace: 'nowrap', pointerEvents: 'none', transform: {default: 'translate(-50%, -34px)', [PHONE]: 'translate(-50%, -38px)'}},

  // ---- portraits ----
  ask: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 12, marginBlockEnd: 24},
  askPhone: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, marginBlockEnd: 20},
  scrollX: {overflowX: 'auto', maxWidth: '100%'},
  tiles: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 20, [PHONE]: 16}},
  tile: {display: 'block', width: '100%', borderRadius: 16},
  tint: (color: string) => ({backgroundColor: color}),
  tileArt: {display: 'block', position: 'relative', aspectRatio: '1 / 1.060', borderRadius: 16, overflow: 'hidden', paddingBlockStart: '12%', paddingInline: '7%', boxSizing: 'border-box'},
  tileFace: {display: 'block', transitionProperty: 'transform', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}, transitionTimingFunction: SPRING, transform: {default: 'none', ':is(button:hover *)': 'translateY(-6px)'}},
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
  asleep: {display: 'block', height: '100%', filter: 'brightness(0.55) saturate(0.7)'},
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
  portraitArt: {aspectRatio: '1 / 1.120', borderRadius: 20, overflow: 'hidden', paddingBlockStart: '14%', paddingInline: '6%', boxSizing: 'border-box'},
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
  dialogArt: {height: {default: 300, [PHONE]: 230}, display: 'flex', justifyContent: 'center', overflow: 'hidden', paddingBlockStart: 28, boxSizing: 'border-box'},
  dialogFace: {width: {default: 270, [PHONE]: 210}, flexShrink: 0, aspectRatio: '120 / 150'},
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

interface Place {
  left: string;
  top: string;
}

function placeInPhoto(index: number, isPhone: boolean): Place {
  if (isPhone) {
    const row = Math.floor(index / 4);
    const lean = row % 2 === 0 ? -2.5 : 2.5;
    return {left: \`\${((index % 4) + 0.5) * 25 + lean}%\`, top: \`\${row * 23}%\`};
  }
  const row = index < 5 ? 0 : index < 11 ? 1 : 2;
  const column = index - [0, 5, 11][row];
  const left = row === 1 ? (column + 0.5) / 6 : (column + 1) / 6;
  const wobble = [0, 2.6, -1.4, 1.8, 0.4, 2.2][column];
  return {left: \`\${left * 100}%\`, top: \`\${row * 27 + wobble}%\`};
}

function Photo({crew}: SectionProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const person = PEOPLE.find(item => item.id === crew.met);
  const job = JOBS.find(item => item.id === crew.met);
  const taken = job && crew.hopefuls[job.id];
  const spot = PHOTO.findIndex(slot => ('person' in slot ? slot.person.id : slot.job) === crew.met);
  const tag = placeInPhoto(spot, isPhone);
  return (
    <div {...stylex.props(s.photo)}>
      <div {...stylex.props(s.wrap, s.photoText)}>
        <h3 {...stylex.props(s.big)}>Fourteen people who pick up at 3 a.m.</h3>
        <div aria-live="polite" {...stylex.props(s.meet)}>
          <div>
            <h4 {...stylex.props(s.meetName)}>{person ? person.name : job?.title}</h4>
            <p {...stylex.props(s.meetText)}>{person ? \`\${person.job}, \${cityOf(person.city).name}\` : job?.place}</p>
          </div>
          <p {...stylex.props(s.meetText)}>{person ? person.about : job?.about}</p>
          {isPhone && <Button label={person ? \`More about \${firstName(person)}\` : 'About this job'} variant="primary" size="lg" onClick={() => (person ? crew.open(person.id) : job && crew.openJob(job.id))} />}
        </div>
      </div>
      <div {...stylex.props(s.group)}>
        {PHOTO.map((slot, index) => {
          const id = 'person' in slot ? slot.person.id : slot.job;
          const isOn = id === crew.met;
          const place = placeInPhoto(index, isPhone);
          // The first press introduces somebody, the next one opens their page.
          const press = () => {
            if (!isOn) crew.meet(id);
            else if ('person' in slot) crew.open(id);
            else crew.openJob(slot.job);
          };
          const label = 'person' in slot ? slot.person.name : \`Open job: \${JOBS.find(item => item.id === slot.job)?.title}\`;
          return (
            <button key={id} type="button" aria-label={label} {...introduce(id, crew)} onClick={press} {...stylex.props(s.reset, s.stand, s.standAt(place.left, place.top), isOn && s.standOn)}>
              <span {...stylex.props(s.solid)}>{'person' in slot ? <Face look={slot.person.look} /> : <Outline isTaken={crew.hopefuls[slot.job] !== undefined} />}</span>
            </button>
          );
        })}
        <span aria-hidden="true" {...stylex.props(s.tag, s.standAt(tag.left, tag.top))}>{person ? firstName(person) : (taken ?? 'You?')}</span>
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
            <span {...stylex.props(s.tileArt, s.tint(TEAM_TINT[person.team]))}><span {...stylex.props(s.tileFace)}><Face look={person.look} /></span></span>
            <span {...stylex.props(s.tileName)}>{person.name}</span>
            <span {...stylex.props(s.tileAnswer)}>{person[question as QuestionId]}</span>
          </button>
        ))}
        {team === 'Everyone' && (
          <button type="button" onClick={() => crew.openJob('phones')} {...stylex.props(s.reset, s.tile)}>
            <span {...stylex.props(s.tileArt, s.tint('var(--tm-job)'))}><span {...stylex.props(s.tileFace)}><Outline isTaken={crew.hopefuls.phones !== undefined} /></span></span>
            <span {...stylex.props(s.tileName)}>{crew.hopefuls.phones ?? 'You?'}</span>
            <span {...stylex.props(s.tileAnswer)}>{question === 'job' ? 'Phone engineer' : question === 'desk' ? 'There is a desk. It is empty' : 'We hope you are asleep'}</span>
          </button>
        )}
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
      <span {...stylex.props(isAwake ? s.awake : s.asleep)}><Face look={person.look} isAsleep={!isAwake} crop /></span>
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
        <div {...stylex.props(s.portraitArt, s.tint(person ? TEAM_TINT[person.team] : 'var(--tm-job)'))}>{person ? <Face look={person.look} /> : job && <Outline isTaken={crew.hopefuls[job.id] !== undefined} />}</div>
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
                <span {...stylex.props(s.itemFace, s.tint(TEAM_TINT[item.team]))}><Face look={item.look} crop /></span>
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
            <p {...stylex.props(s.quiet)}>Nobody here answers to “{query.trim()}”. There are only fourteen of us.</p>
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
      <div {...stylex.props(s.dialogArt, s.tint(TEAM_TINT[person.team]))}><div {...stylex.props(s.dialogFace)}><Face look={person.look} /></div></div>
      <div {...stylex.props(s.dialogBody)}>
        <p {...stylex.props(s.dialogText)}>{person.about}</p>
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