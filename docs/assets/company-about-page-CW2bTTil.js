var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Company About Page — the about page for Larder, 186 people in an old bakery
 * who make a battery for the home.
 *
 * Frame: LayoutHeader (mark, links, visit) | LayoutContent, one scrolling
 * page: the first floor in a photograph, the bakery through ten years, the
 * promises, the people who answer for them, who owns it, a visit, footer.
 *
 * The company history is the building it lives in. Drag the year and the
 * boards come off the windows one room at a time. Open a room and it says what
 * goes on inside. Book a visit and you are drawn at the front door.
 *
 * Responsive contract:
 * - >=1000px: words on the photograph and in the sky beside the bakery, year
 *   and facts in one row.
 * - 641-999px: words above the bakery, facts below the year.
 * - <=640px: the picture crops to the building, links move to a menu.
 *
 * Container policy: no cards. The photographs, the building, and the ruled
 * promises carry the page.
 *
 * Fixture policy: eleven fixed years, nine promises, four people who share one
 * photograph. Photographs are local files. No clocks or randomness. The rooms
 * in the drawing keep their own colors at night
 * because their lights are on.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronDownIcon, MenuIcon, PlayIcon} from 'lucide-react';

// ============= FIXTURES =============

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

interface Year {
  year: number;
  people: number;
  homes: number;
  title: string;
  text: string;
}
const YEARS: Year[] = [
  {year: 2016, people: 2, homes: 0, title: 'A shed behind a bakery', text: 'Ruth had the chemistry and Bram had the shed. The bakery in front had been shut for nine years.'},
  {year: 2017, people: 5, homes: 12, title: 'The oven still worked', text: 'We rented one room for its bread oven. It holds 60 degrees for a month, which is how you age a battery.'},
  {year: 2018, people: 11, homes: 140, title: 'We opened the shop', text: 'People kept knocking to ask for bread. We sold them batteries instead, and some of them came back.'},
  {year: 2019, people: 24, homes: 900, title: 'A van of our own', text: 'The first one went out on a cargo bike. By autumn the back room was a loading bay.'},
  {year: 2020, people: 31, homes: 2_300, title: 'Benches, two metres apart', text: 'We took the first floor early, only so that people could stand far enough from each other.'},
  {year: 2021, people: 58, homes: 6_100, title: 'A room for setting fire to things', text: 'We fail batteries on purpose so they do not surprise you. The street got used to the noise.'},
  {year: 2022, people: 64, homes: 5_800, title: 'We called 1,900 back', text: 'A seal let in damp. We paid for every one, lost a year of profit, and dug out the cellar to store them.'},
  {year: 2023, people: 83, homes: 11_400, title: 'Lunch got its own floor', text: 'The recall taught us to talk more. Now everyone eats at one table at half past twelve.'},
  {year: 2024, people: 120, homes: 19_800, title: 'Somewhere quiet to draw', text: 'The second model took two years. It is half the size and has no screws you cannot reach.'},
  {year: 2025, people: 158, homes: 31_000, title: 'The street plugged in', text: 'Panels went on the roof and one big battery went in the cellar. Forty neighbours share it.'},
  {year: 2026, people: 186, homes: 44_200, title: 'A school next door', text: 'There are not enough electricians, so we train them. The shed is on the roof now. We could not throw it out.'},
];
const LAST = YEARS[YEARS.length - 1];

type RoomId = 'oven' | 'shop' | 'bay' | 'bench' | 'phones' | 'fire' | 'returns' | 'lunch' | 'draw' | 'street' | 'class' | 'stairs';
interface Room {
  id: RoomId;
  since: number;
  name: string;
  text: string;
  x: number;
  y: number;
  w: number;
  wall: string;
  floor: string;
}
/** One room is 156 wide and 104 tall. The street is at y 500. */
const ROOMS: Room[] = [
  {id: 'oven', since: 2017, name: 'The oven', text: 'Every battery spends its first month at 60 degrees. The ones that would have failed in year three fail here.', x: 700, y: 396, w: 156, wall: '#F7D08A', floor: '#C98B4A'},
  {id: 'shop', since: 2018, name: 'The shop', text: 'Open Tuesday to Saturday. You can lift one, which is when people start asking good questions.', x: 856, y: 396, w: 156, wall: '#FBE9CB', floor: '#C98B4A'},
  {id: 'bay', since: 2019, name: 'The loading bay', text: 'Ninety batteries leave here on a normal day. Nothing leaves on a Friday, because nobody wants a problem on a Friday.', x: 1012, y: 396, w: 156, wall: '#CFE0D4', floor: '#A8896A'},
  {id: 'bench', since: 2020, name: 'The benches', text: 'One person builds one battery from start to end, then writes their name inside the lid.', x: 700, y: 292, w: 156, wall: '#FFE0B0', floor: '#B87A3E'},
  {id: 'phones', since: 2021, name: 'The phones', text: 'Everyone answers calls for one day a month. Bram is not good at it. He still does it.', x: 856, y: 292, w: 156, wall: '#F6C3A2', floor: '#B87A3E'},
  {id: 'fire', since: 2021, name: 'The fire room', text: 'We drive nails through batteries behind very thick glass. The record is 41 minutes before anything happens.', x: 1012, y: 292, w: 156, wall: '#8FA5A8', floor: '#5E6B6C'},
  {id: 'returns', since: 2022, name: 'The returns', text: 'All 1,900 from the recall are still here. New people read the labels on their first day.', x: 700, y: 512, w: 312, wall: '#C9B8A4', floor: '#7E6A57'},
  {id: 'lunch', since: 2023, name: 'The long table', text: 'Half past twelve, every day. Whoever finishes last does the pans, and that includes Ruth.', x: 700, y: 188, w: 312, wall: '#FFEBC2', floor: '#C98B4A'},
  {id: 'draw', since: 2024, name: 'The quiet room', text: 'No calls, no meetings, one plant. The third model is on the board, and we will not say more.', x: 1012, y: 188, w: 156, wall: '#DCE8E2', floor: '#B87A3E'},
  {id: 'street', since: 2025, name: 'The street battery', text: 'Forty houses fill it at noon and empty it at seven. It has paid for itself twice in bad weather.', x: 1012, y: 512, w: 156, wall: '#9FB7AF', floor: '#5E6B6C'},
  {id: 'class', since: 2026, name: 'The classroom', text: 'Twelve weeks, paid, no exam to get in. The first class starts work in March.', x: 1186, y: 396, w: 156, wall: '#FBE3C0', floor: '#B87A3E'},
  {id: 'stairs', since: 2026, name: 'The practice stairs', text: 'Most batteries end up under the stairs, so we built some stairs that go nowhere.', x: 1186, y: 292, w: 156, wall: '#D9E5EC', floor: '#A8896A'},
];

type State = 'kept' | 'late' | 'broken';
interface PromiseMade {
  year: number;
  said: string;
  state: State;
  what: string;
}
const PROMISES: PromiseMade[] = [
  {year: 2016, said: 'It will fit under the stairs', state: 'kept', what: 'It is 58 centimetres tall. The first one was 61, and we sent a carpenter to eleven homes.'},
  {year: 2017, said: 'You can call a person', state: 'kept', what: 'Someone picks up in 40 seconds on average, and it is always someone who has built one.'},
  {year: 2018, said: 'We will never sell your data', state: 'kept', what: 'We do not collect it. The battery knows when you cook, and it keeps that to itself.'},
  {year: 2019, said: 'It will last ten years', state: 'broken', what: 'About 1,900 made in 2021 let in damp. We replaced all of them and published what went wrong.'},
  {year: 2020, said: 'Nobody loses their job this year', state: 'kept', what: 'Nobody did. Ruth and Bram went without pay from April to December.'},
  {year: 2021, said: 'Every part can be replaced', state: 'late', what: 'We said 2022. The last sealed part went in 2024, with the second model.'},
  {year: 2023, said: 'We will pay everyone openly', state: 'kept', what: 'Every salary is on the wall by the kettle. The highest is four times the lowest.'},
  {year: 2024, said: 'No new cobalt by spring', state: 'late', what: 'It took until November. The new supplier could not make enough, and we should have asked sooner.'},
  {year: 2025, said: 'A battery you can rent', state: 'broken', what: 'We could not make the sums work without a ten-year contract, so we stopped. We may try again.'},
];
const STATE_NAME: Record<State, string> = {kept: 'Kept', late: 'Late', broken: 'Broken'};

interface Leader {
  id: string;
  name: string;
  job: string;
  bio: string;
  ask: string;
  /** The strip of the photograph that is theirs, and where the light falls. */
  left: string;
  width: string;
  x: number;
}
/** In the order they sit. */
const LEADERS: Leader[] = [
  {id: 'ruth', name: 'Ruth Okafor', job: 'Started it, runs the science', bio: 'Ruth spent eight years on batteries for satellites, where nobody can come and fix one. She wanted to make something for people with a hallway.', ask: 'why the first one was blue', left: '0%', width: '28%', x: 21},
  {id: 'kenji', name: 'Kenji Tanaka', job: 'Draws the next one', bio: 'Kenji worked on kettles, then prams, then this. His rule is that you should be able to open it with a coin.', ask: 'to see the drawings, he will say no', left: '28%', width: '25%', x: 41},
  {id: 'ines', name: 'Ines Duarte', job: 'Makes 90 a day', bio: 'Ines joined to build batteries and now runs the floor that does. She has turned down two robots because neither could write its name.', ask: 'for the tour of the fire room', left: '53%', width: '23%', x: 64},
  {id: 'bram', name: 'Bram Visser', job: 'Started it, runs the building', bio: 'Bram owned the shed. He is a carpenter, his mother was the baker, and he knows which floorboards will not hold a pallet.', ask: 'what is behind the oven', left: '76%', width: '24%', x: 85},
];

interface Share {
  id: string;
  name: string;
  text: string;
  paint: string;
  ink: string;
  parts: Record<string, number>;
}
const SHARES: Share[] = [
  {id: 'team', name: 'Everyone who works here', text: 'You get your part after one year and keep it if you leave.', paint: 'light-dark(#0F5B4F, #69CDB6)', ink: 'light-dark(#FFFFFF, #04211C)', parts: {'2016': 0, '2021': 22, '2026': 44}},
  {id: 'founders', name: 'Ruth and Bram', text: 'They sell a little back to the team each year.', paint: 'light-dark(#F2A541, #F2B45E)', ink: '#2B1700', parts: {'2016': 100, '2021': 48, '2026': 26}},
  {id: 'homes', name: '3,100 homes', text: 'Neighbours who bought in for $50 or more, with one vote each.', paint: 'light-dark(#E9765B, #F08B72)', ink: '#320C02', parts: {'2016': 0, '2021': 9, '2026': 18}},
  {id: 'funds', name: 'Two patient funds', text: 'They signed to stay fifteen years. Neither has a seat on the board.', paint: 'light-dark(#B9CBC4, #55706A)', ink: 'light-dark(#12231F, #FFFFFF)', parts: {'2016': 0, '2021': 21, '2026': 12}},
];

const VISITS = [
  {id: 'jan14', label: '14 Jan', day: '14 January', left: 6},
  {id: 'jan28', label: '28 Jan', day: '28 January', left: 2},
  {id: 'feb11', label: '11 Feb', day: '11 February', left: 9},
];
const count = (value: number) => value.toLocaleString('en-US');

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#0F5B4F, #69CDB6)',
  '--color-text-accent': 'light-dark(#0F5B4F, #7FD9C4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04211C)',
  '--color-accent-muted': 'light-dark(rgba(15, 91, 79, 0.1), rgba(105, 205, 182, 0.16))',
  '--color-neutral': 'light-dark(rgba(38, 25, 16, 0.08), rgba(247, 238, 226, 0.13))',
  '--color-background-body': 'light-dark(#FFFDF9, #15110F)',
  '--color-background-surface': 'light-dark(#FFFFFF, #211B18)',
  '--color-background-card': 'light-dark(#FFFFFF, #211B18)',
  '--color-text-primary': 'light-dark(#261910, #F7EEE2)',
  '--color-text-secondary': 'light-dark(#6A584B, #B5A496)',
  '--color-border': 'light-dark(rgba(38, 25, 16, 0.16), rgba(247, 238, 226, 0.17))',
  '--color-track': 'light-dark(rgba(38, 25, 16, 0.2), rgba(247, 238, 226, 0.25))',
  '--text-label-size': '15px',
  '--text-supporting-size': '15px',
  '--ld-sky': 'light-dark(#FFD9B8, #1B2440)',
  '--ld-far': 'light-dark(#F6BF97, #242F50)',
  '--ld-near': 'light-dark(#EFA97C, #2D3A60)',
  '--ld-sun': 'light-dark(#FFF3DC, #F3E7C4)',
  '--ld-earth': 'light-dark(#8A5A3C, #100C0A)',
  '--ld-stone': 'light-dark(#A87350, #211915)',
  '--ld-road': 'light-dark(#5C3B28, #2B221E)',
  '--ld-front': 'light-dark(#14695B, #154A41)',
  '--ld-front-deep': 'light-dark(#0D4C42, #1C5A50)',
  '--ld-school': 'light-dark(#C2452D, #7A2A1C)',
  '--ld-board': 'light-dark(#D9A56B, #6B4C30)',
  '--ld-pane': 'light-dark(#0A3B33, #071F1B)',
  '--ld-tree': 'light-dark(#3F8A5A, #1E4A3A)',
  '--ld-pick': 'light-dark(#E9341B, #FFE08A)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const walkUp = stylex.keyframes({from: {transform: 'translateX(-420px)'}, to: {transform: 'translateX(0)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--color-background-body)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontSize: 21, fontWeight: 690, letterSpacing: '-0.04em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  image: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover'},

  // ---- the opening ----
  opening: {position: 'relative', display: 'flex', alignItems: 'end', overflow: 'hidden', minHeight: {default: 'clamp(440px, 62vh, 640px)', [PHONE]: 540}, color: '#FFFFFF', backgroundColor: '#1D1712'},
  openingShade: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(to right, rgba(20, 13, 8, 0.86) 0%, rgba(20, 13, 8, 0.74) 34%, rgba(20, 13, 8, 0.2) 66%, rgba(20, 13, 8, 0) 100%)', [STACK]: 'linear-gradient(to top, rgba(20, 13, 8, 0.9) 0%, rgba(20, 13, 8, 0.76) 50%, rgba(20, 13, 8, 0.12) 74%, rgba(20, 13, 8, 0) 100%)'}},
  openingIn: {position: 'relative', boxSizing: 'border-box', width: '100%', paddingBlock: {default: 56, [PHONE]: 28}},

  // ---- the bakery ----
  hero: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--ld-sky)'},
  heroWords: {position: {default: 'absolute', [STACK]: 'static'}, insetInline: 0, insetBlockStart: 0, zIndex: 1, pointerEvents: 'none', paddingBlockStart: {default: 52, [PHONE]: 18}, paddingBlockEnd: {default: 0, [STACK]: 28, [PHONE]: 14}},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 'clamp(64px, 6.6vw, 96px)', [STACK]: 82, [PHONE]: 54}, lineHeight: 1.04, fontWeight: 640, letterSpacing: '-0.064em', maxWidth: 680, textWrap: 'balance'},
  lede: {margin: 0, color: 'inherit', marginBlockStart: {default: 22, [PHONE]: 14}, fontSize: 18, lineHeight: '28px', maxWidth: 480, textWrap: 'pretty'},
  hint: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '28px', maxWidth: {default: 'min(34vw, 380px)', [STACK]: 560}, textWrap: 'pretty'},
  hintTitle: {maxWidth: {default: 'min(42vw, 520px)', [STACK]: 640}},
  scene: {display: 'block', width: '100%', height: {default: 'min(640px, 44.5vw)', [STACK]: 'min(620px, 82vw)'}, overflow: 'visible'},
  front: {transitionProperty: 'opacity', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}},
  gone: {opacity: 0, pointerEvents: 'none'},
  room: {cursor: 'pointer', outlineStyle: 'none'},
  frame: {opacity: {default: 0, ':is(g:hover > *)': 0.7, ':is(g:focus-visible > *)': 1}, transitionProperty: 'opacity', transitionDuration: '140ms'},
  frameOn: {opacity: 1},
  shed: {transitionProperty: 'transform', transitionDuration: {default: '700ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.2, 0.4, 1)'},
  school: {transformBox: 'fill-box', transformOrigin: 'bottom', transitionProperty: 'transform', transitionDuration: {default: '600ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 1, 0.3, 1)'},
  flat: {transform: 'scaleY(0)'},
  you: {animationName: {default: walkUp, [REDUCED]: 'none'}, animationDuration: '1800ms', animationTimingFunction: 'cubic-bezier(0.3, 0.6, 0.3, 1)'},

  // ---- the year ----
  time: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 1fr) auto', [STACK]: 'auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: {default: 16, [PHONE]: 8}, alignItems: 'start', paddingBlockStart: {default: 24, [PHONE]: 18}},
  yearBig: {fontSize: {default: 92, [PHONE]: 72}, lineHeight: 0.88, fontWeight: 620, letterSpacing: '-0.07em', fontVariantNumeric: 'tabular-nums'},
  story: {minHeight: {default: 82, [PHONE]: 156}},
  storyTitle: {margin: 0, color: 'inherit', fontSize: 23, lineHeight: '28px', fontWeight: 620, letterSpacing: '-0.03em'},
  storyText: {margin: 0, marginBlockStart: 2, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 580, textWrap: 'pretty'},
  facts: {display: 'flex', gap: 36, gridColumn: {default: 'auto', [STACK]: '1 / -1'}},
  fact: {minWidth: 76},
  factBig: {fontSize: 30, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  track: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: {default: 28, [PHONE]: 16}, alignItems: 'center', marginBlockStart: {default: 14, [PHONE]: 10}},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 84}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 41}, lineHeight: 1, fontWeight: 620, letterSpacing: '-0.057em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 16, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', maxWidth: 520, textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  head: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', marginBlockEnd: {default: 40, [PHONE]: 28}},

  // ---- promises ----
  promise: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  promiseHead: {
    display: 'grid',
    gridTemplateColumns: {default: '96px minmax(0, 1fr) 112px 24px', [PHONE]: 'minmax(0, 1fr) auto 20px'},
    columnGap: {default: 20, [PHONE]: 12},
    alignItems: 'center',
    width: '100%',
    minHeight: {default: 74, [PHONE]: 66},
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  promiseYear: {display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  said: {fontSize: {default: 30, [PHONE]: 21}, lineHeight: 1.18, fontWeight: 580, letterSpacing: '-0.04em', color: {default: 'inherit', ':is(button:hover > *)': 'var(--color-text-accent)'}},
  saidBroken: {textDecorationLine: 'line-through', textDecorationThickness: 2, textDecorationColor: '#E9765B'},
  state: {display: 'flex', alignItems: 'center', gap: 8},
  arrow: {display: 'grid', justifyItems: 'center', transitionProperty: 'transform', transitionDuration: {default: '200ms', [REDUCED]: '0ms'}},
  arrowOn: {transform: 'rotate(180deg)'},
  promiseBody: {margin: 0, paddingInlineStart: {default: 116, [PHONE]: 0}, paddingBlockEnd: 26, maxWidth: 740, fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  last: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- people ----
  strip: {position: 'relative', overflow: 'hidden', aspectRatio: {default: '2.1', [PHONE]: '1.45'}, marginBlockStart: {default: 40, [PHONE]: 24}, marginInline: {default: 0, [PHONE]: -20}, borderRadius: {default: 14, [PHONE]: 0}, backgroundColor: '#3A2C22'},
  stripImage: {objectPosition: '50% 0%'},
  // One shade per person, lit where they sit.
  shade: {position: 'absolute', inset: 0, opacity: 0, pointerEvents: 'none', transitionProperty: 'opacity', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}},
  shadeOn: {opacity: 1},
  nameShade: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: 110, pointerEvents: 'none', backgroundImage: 'linear-gradient(to top, rgba(20, 12, 7, 0.88) 0%, rgba(20, 12, 7, 0.66) 42%, rgba(20, 12, 7, 0) 100%)'},
  face: {
    position: 'absolute',
    insetBlock: 0,
    display: 'flex',
    alignItems: 'end',
    justifyContent: 'center',
    padding: 0,
    paddingBlockEnd: 14,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: 'transparent',
    color: '#FFFFFF',
    font: 'inherit',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: '#FFFFFF',
    outlineOffset: -6,
  },
  faceName: {paddingInline: {default: 14, [PHONE]: 10}, paddingBlock: 4, borderRadius: 99, fontWeight: 650},
  faceNameOn: {backgroundColor: '#FFFFFF', color: '#261910'},
  bio: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 10, marginBlockStart: 26, minHeight: {default: 112, [PHONE]: 220}, alignContent: 'start'},
  bioName: {fontSize: 32, lineHeight: '36px', fontWeight: 610, letterSpacing: '-0.045em'},
  bioText: {margin: 0, fontSize: 18, lineHeight: '28px', maxWidth: 660, textWrap: 'pretty'},

  // ---- owners ----
  bar: {display: 'flex', gap: 3, height: {default: 168, [PHONE]: 104}},
  slab: {position: 'relative', flexBasis: 0, minWidth: 0, overflow: 'hidden', borderRadius: 4, transitionProperty: 'flex-grow', transitionDuration: {default: '520ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)'},
  slabNum: {position: 'absolute', insetInlineStart: {default: 18, [PHONE]: 6}, insetBlockEnd: {default: 14, [PHONE]: 8}, fontSize: {default: 52, [PHONE]: 16}, lineHeight: 1, fontWeight: 610, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  owners: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 22, marginBlockStart: 28},
  owner: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr)', columnGap: 12, transitionProperty: 'opacity', transitionDuration: '220ms'},
  ownerOff: {opacity: 0.6},
  key: {width: 14, height: 14, borderRadius: 3, marginBlockStart: 6},

  // ---- visit ----
  visit: {marginBlockStart: {default: 128, [PHONE]: 84}, paddingBlock: {default: 88, [PHONE]: 56}, backgroundColor: 'var(--ld-sky)'},
  visitIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.15fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, alignItems: 'center'},
  visitShot: {position: 'relative', overflow: 'hidden', borderRadius: 14, aspectRatio: {default: '1.2', [STACK]: '1.7', [PHONE]: '1.35'}, backgroundColor: '#3A2C22'},
  visitSide: {display: 'grid', gap: 28},
  visitText: {color: 'inherit'},
  form: {display: 'grid', gap: 18},
  cta: {height: 48, paddingInline: 24, fontSize: 17},
  footer: {paddingBlock: 40, color: 'var(--color-text-secondary)', fontSize: 16},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 20},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= INSIDE THE ROOMS =============

const SKIN = ['#F0C6A4', '#7A4A2E', '#D49A6E', '#5F3A26', '#EBC19A'];
const HAIR = ['#2A1B16', '#C9703A', '#8B8D93', '#17131A', '#E0B25C'];
const SHIRT = ['#0F5B4F', '#C2452D', '#33485C', '#F4EBDD', '#F2A541', '#6C4A86'];

interface FigureProps {
  x: number;
  /** Picks the skin, hair, and shirt. */
  look: number;
  /** Where the feet are. */
  y?: number;
  /** Arms held out in front, to the right or the left. */
  reach?: 1 | -1;
  isSitting?: boolean;
}

/** One person, 50 tall, standing on the floor of a room. */
function Figure({x, look, y = 100, reach, isSitting = false}: FigureProps) {
  const skin = SKIN[look % 5];
  const hair = HAIR[(look * 3 + 1) % 5];
  const shirt = SHIRT[(look * 5 + 2) % 6];
  return (
    <g transform={\`translate(\${x} \${y - 50 + (isSitting ? 9 : 0)})\`}>
      {isSitting ? <path d="M-6 31h15v5h-3v9h-5v-9h-7Z" fill="#4D4560" /> : <path d="M-6 29H6l-1 21H1L0 35l-1 15h-4Z" fill="#4D4560" />}
      <path d="M-7 33V20c0-5 3-7 7-7s7 2 7 7v13Z" fill={shirt} />
      {reach && <path d={\`M\${reach * 3} 18l\${reach * 14} 4\`} stroke={shirt} strokeWidth="4.6" strokeLinecap="round" />}
      <circle cx="0" cy="6.5" r="6" fill={skin} />
      {look % 3 === 0 && <path d="M-7 8C-8-2 8-2 7 8 5 4 3 3 0 3S-5 4-7 8Z" fill={hair} />}
      {look % 3 === 1 && <path d="M-7 14C-9-3 9-3 7 14 5 10 6 6 4 4 0 5-4 5-5 7c0 3 0 5-2 7Z" fill={hair} />}
      {look % 3 === 2 && (
        <g fill={hair}>
          <circle cx="0" cy="-2" r="3.6" />
          <path d="M-6.500 6C-7-2 7-2 6.500 6 4 2-4 2-6.500 6Z" />
        </g>
      )}
    </g>
  );
}

/** The thing they make: a cream box with a green stripe. */
function Battery({x, y, k = 1}: {x: number; y: number; k?: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
      <rect width="16" height="22" rx="3" fill="#FFF8EA" />
      <rect y="14" width="16" height="3" fill="#0F5B4F" />
      <circle cx="8" cy="7" r="2" fill="#F2A541" />
    </g>
  );
}

const lamp = (x: number, drop = 20) => (
  <g key={x}>
    <path d={\`M\${x} 0v\${drop}\`} stroke="#4A3524" strokeWidth="1.5" />
    <path d={\`M\${x - 9} \${drop + 7}a9 8 0 0 1 18 0Z\`} fill="#C2452D" />
    <path d={\`M\${x - 9} \${drop + 7}h18l14 40h-46Z\`} fill="#FFFFFF" opacity="0.28" />
  </g>
);

const INSIDE: Record<RoomId, () => ReactNode> = {
  oven: () => (
    <>
      <path d="M12 100V52c0-22 16-32 36-32s36 10 36 32v48Z" fill="#B4553A" />
      <path d="M12 60h72M12 74h72M12 88h72M30 24v12M48 20v16M66 24v12" stroke="#93402A" strokeWidth="2" />
      <path d="M26 84V62c0-13 9-19 22-19s22 6 22 19v22Z" fill="#3A150B" />
      <path d="M26 84V74c12-7 32-7 44 0v10Z" fill="#FF9A3D" />
      <Battery x={31} y={61} k={0.9} />
      <Battery x={48} y={61} k={0.9} />
      <Figure x={116} look={6} reach={-1} />
      <path d="M100 74 74 78" stroke="#6B4C30" strokeWidth="2.500" />
      <path d="M134 100V72h14v28Z" fill="#8A5A3C" />
    </>
  ),
  shop: () => (
    <>
      <path d="M58 30h88v4H58ZM58 56h88v4H58Z" fill="#8A5A3C" />
      {[64, 84, 104, 124].map(x => (
        <Battery key={x} x={x} y={12} k={0.82} />
      ))}
      {[64, 104, 124].map(x => (
        <Battery key={x} x={x} y={38} k={0.82} />
      ))}
      <path d="M6 100V38h28v62Z" fill="#0D4C42" />
      <path d="M10 44h20v28H10Z" fill="#BFE0D8" />
      <Figure x={118} look={4} />
      <path d="M84 100V72h62v28Z" fill="#C2452D" />
      <path d="M80 70h70v5H80Z" fill="#7A2A1C" />
      <Figure x={58} look={8} reach={1} />
      <Battery x={88} y={50} k={0.9} />
    </>
  ),
  bay: () => (
    <>
      <path d="M8 100V20h70v80Z" fill="#8FA79B" />
      <path d="M8 30h70M8 40h70M8 50h70" stroke="#7C9488" strokeWidth="2" />
      <path d="M12 92V46c0-4 2-6 6-6h40c8 0 12 4 14 12l6 20v20Z" fill="#F4EBDD" />
      <path d="M54 48h6c5 0 7 3 8 7l4 13H54Z" fill="#33485C" />
      <path d="M12 74h66v6H12Z" fill="#0F5B4F" />
      <circle cx="26" cy="92" r="8" fill="#2A2430" />
      <circle cx="64" cy="92" r="8" fill="#2A2430" />
      <circle cx="26" cy="92" r="3" fill="#F4EBDD" />
      <circle cx="64" cy="92" r="3" fill="#F4EBDD" />
      <Figure x={100} look={7} reach={1} />
      <path d="M112 62h17v15h-17Z" fill="#D9A56B" />
      <path d="M124 80h24v20h-24ZM128 82h16v3h-16Z" fill="#C98B4A" />
    </>
  ),
  bench: () => (
    <>
      {[40, 112].map(x => lamp(x, 14))}
      <Figure x={30} look={1} reach={1} />
      <Figure x={122} look={3} reach={-1} />
      <path d="M8 74h64v5H8ZM12 79h4v21h-4ZM62 79h4v21h-4ZM84 74h64v5H84ZM88 79h4v21h-4ZM138 79h4v21h-4Z" fill="#7E4F2A" />
      <Battery x={48} y={54} k={0.9} />
      <Battery x={90} y={54} k={0.9} />
      <path d="M64 74v-8h5v8Z" fill="#C2452D" />
    </>
  ),
  phones: () => (
    <>
      <path d="M14 16h36v24H14Z" fill="#FFF8EA" />
      <path d="M20 34v-8M28 34V24M36 34V21M44 34v-6" stroke="#C2452D" strokeWidth="4" />
      <Figure x={34} look={10} reach={1} isSitting />
      <Figure x={118} look={5} reach={-1} isSitting />
      <path d="M44 74h64v5H44ZM74 79h5v21h-5Z" fill="#7E4F2A" />
      <path d="M52 58h16v12H52ZM58 70h4v4h-4ZM84 58h16v12H84ZM90 70h4v4h-4Z" fill="#33485C" />
      <path d="M27 72a7 7 0 0 1 14 0M111 72a7 7 0 0 1 14 0" transform="translate(0 -5)" fill="none" stroke="#17131A" strokeWidth="2" />
      <path d="M136 100V84h12v16Z" fill="#F4EBDD" />
      <path d="M142 84c-9-7-8-15-4-20 1 6 3 8 4 12 1-6 3-10 7-11 2 8-1 15-7 19Z" fill="#3F8A5A" />
    </>
  ),
  fire: () => (
    <>
      <path d="M70 0h84v100H70Z" fill="#6E8286" />
      <path d="M92 70c-12-30 8-46 22-58-2 14 26 26 16 58Z" fill="#4A575A" opacity="0.7" />
      <path d="M98 76c-8-18 8-26 12-42 14 14 20 26 14 42Z" fill="#FF7A2F" />
      <path d="M104 76c-4-10 4-14 7-24 7 9 11 16 7 24Z" fill="#FFD25A" />
      <Battery x={103} y={64} />
      <path d="M88 86h46v5H88ZM94 91h4v9h-4ZM124 91h4v9h-4Z" fill="#3E4A4C" />
      <path d="M68 0h5v100h-5Z" fill="#DDEEF0" />
      <Figure x={34} look={2} reach={1} />
      <path d="M8 100V76h8v24ZM10 72h4v4h-4Z" fill="#C2452D" />
      <path d="M44 60h16v12H44Z" fill="#FFF8EA" />
    </>
  ),
  returns: () => (
    <>
      {[34, 62, 90].map(y => (
        <path key={y} d={\`M14 \${y}h196v3H14Z\`} fill="#5E4A3A" />
      ))}
      {[12, 40, 68].flatMap(y =>
        Array.from({length: 13}, (_, i) => (
          <g key={\`\${y}-\${i}\`}>
            <Battery x={18 + i * 15} y={y + 1} k={0.82} />
          </g>
        )),
      )}
      <Figure x={236} look={9} reach={-1} />
      <Figure x={264} look={11} />
      <path d="M286 20h12v80h-12M286 34h12M286 48h12M286 62h12M286 76h12M286 90h12" stroke="#7E6A57" strokeWidth="3" fill="none" />
    </>
  ),
  lunch: () => (
    <>
      {[84, 156, 228].map(x => lamp(x, 12))}
      <Figure x={62} look={12} />
      <Figure x={98} look={5} />
      <Figure x={134} look={1} />
      <Figure x={176} look={14} />
      <Figure x={212} look={3} />
      <Figure x={248} look={10} />
      <path d="M40 74h232v6H40ZM52 80h5v20h-5ZM254 80h5v20h-5Z" fill="#7E4F2A" />
      <path d="M70 74c0-7 4-10 9-10s9 3 9 10Z" fill="#C2452D" />
      <path d="M146 74V62h16v12ZM143 62h22v3h-22Z" fill="#33485C" />
      <path d="M108 71h16v3h-16ZM186 71h16v3h-16ZM222 71h16v3h-16Z" fill="#FFFFFF" />
      <path d="M192 71c0-3 2-5 5-5s5 2 5 5Z" fill="#3F8A5A" />
      <path d="M8 100V58h26v42Z" fill="#0D4C42" />
      <path d="M12 74h18v16H12Z" fill="#FF9A3D" />
      <path d="M12 58V48h16v10Z" fill="#C6CCD0" />
      <Figure x={290} look={7} />
    </>
  ),
  draw: () => (
    <>
      <path d="M14 14h64v46H14Z" fill="#FFFFFF" />
      <path d="M32 24h22v28H32ZM32 42h22M60 24v28M57 24h6M57 52h6" stroke="#33485C" strokeWidth="1.8" fill="none" />
      <Figure x={98} look={13} reach={-1} />
      <path d="M118 100V84h16v16Z" fill="#C2452D" />
      <path d="M126 84c-16-10-15-26-9-36 3 10 6 13 8 22 0-14 4-26 13-32 5 18 0 36-12 46Z" fill="#3F8A5A" />
      <path d="M22 100V74h44v26h-5V79H27v21Z" fill="#7E4F2A" />
    </>
  ),
  street: () => (
    <>
      <rect x="14" y="16" width="86" height="80" rx="8" fill="#FFF8EA" />
      <path d="M14 66h86v10H14Z" fill="#0F5B4F" />
      <path d="M62 24 44 46h12l-4 16 18-22H58Z" fill="#F2A541" />
      <path d="M100 40h20c6 0 8-4 8-10V0" stroke="#F2A541" strokeWidth="4" fill="none" />
      <Figure x={128} look={15} reach={-1} />
    </>
  ),
  class: () => (
    <>
      <path d="M44 14h70v36H44Z" fill="#22483F" />
      <path d="M54 40h12V26h14v14h12M98 24v16" stroke="#F4EBDD" strokeWidth="2.200" fill="none" />
      <Figure x={128} look={0} reach={-1} />
      <Figure x={26} look={8} isSitting />
      <Figure x={58} look={14} isSitting />
      <Figure x={90} look={4} isSitting />
      <path d="M14 82h26v4H14ZM46 82h26v4H46ZM78 82h26v4H78ZM18 86h3v14h-3ZM50 86h3v14h-3ZM82 86h3v14h-3Z" fill="#7E4F2A" />
    </>
  ),
  stairs: () => (
    <>
      <path d="M36 100h18V84h18V68h18V52h18V36h18V20h24v80Z" fill="#C98B4A" />
      <path d="M94 100V72h50v28Z" fill="#5E3F25" />
      <Battery x={104} y={74} k={1.120} />
      <Figure x={62} y={84} look={6} />
      <Figure x={18} look={11} reach={1} />
    </>
  ),
};

// ============= THE BAKERY =============

/** Shut windows with boards across, for rooms that are not theirs yet. */
function Boarded({w}: {w: number}) {
  const windows = w > 200 ? [36, 116, 196] : [22, 90];
  return (
    <>
      <rect width={w} height="104" fill="var(--ld-front)" />
      {windows.map(x => (
        <g key={x}>
          <rect x={x} y="24" width="46" height="60" rx="2" fill="var(--ld-pane)" />
          <path d={\`M\${x - 5} 38l56 8v9l-56-8ZM\${x - 5} 68l56-8v9l-56 8Z\`} fill="var(--ld-board)" />
        </g>
      ))}
    </>
  );
}

interface BakeryProps {
  year: number;
  pickedId: RoomId | null;
  onPick: (id: RoomId) => void;
  visitor: string;
}

function Bakery({year, pickedId, onPick, visitor}: BakeryProps) {
  const isStacked = useMediaQuery('(max-width: 999px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const hasSchool = year >= 2026;
  const onKey = (event: KeyboardEvent, id: RoomId) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onPick(id);
  };
  const viewBox = isPhone ? '650 66 736 574' : isStacked ? '560 40 840 600' : '0 0 1440 640';
  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMax meet" role="group" aria-label={\`The bakery in \${year}\`} {...stylex.props(s.scene)}>
      <circle cx="1246" cy="112" r="56" fill="var(--ld-sun)" />
      <path d="M-1200 500V420h70v-46h90v46h60v-84h110v84h90v-52h70v52h200v-70l46-34 46 34v70h70v-110h84v110h60v-58l40-30 40 30v58h50v-86h110v86h90v-120h74v120h700v-90h90v90h60v-130h100v130h90v-60h120v60h700v80Z" fill="var(--ld-far)" />
      <path d="M-1200 500v-40h260v-40l44-32 44 32v40h340v-66h96v66h120v-44l40-30 40 30v44h70v-84h88v84h130v-46h150v46h1000v-60l44-32 44 32v60h180v-74h100v74h700v40Z" fill="var(--ld-near)" />
      {[[610, 1], [1384, 0.86], [120, 0.7]].map(([x, k]) => (
        <g key={x} transform={\`translate(\${x} 500) scale(\${k})\`}>
          <path d="M-4 0v-60h8V0Z" fill="var(--ld-road)" />
          <circle cx="0" cy="-86" r="42" fill="var(--ld-tree)" />
          <circle cx="-26" cy="-62" r="26" fill="var(--ld-tree)" />
          <circle cx="27" cy="-60" r="25" fill="var(--ld-tree)" />
        </g>
      ))}
      <rect x="-1200" y="500" width="4000" height="700" fill="var(--ld-earth)" />
      <g fill="var(--ld-stone)">
        {[[60, 560, 40], [190, 604, 28], [330, 548, 30], [470, 596, 44], [600, 566, 24], [1240, 560, 34], [1350, 606, 40], [1400, 540, 22], [-90, 590, 36], [1540, 580, 38]].map(([x, y, w]) => (
          <rect key={x} x={x} y={y} width={w} height={w * 0.45} rx={w * 0.22} />
        ))}
      </g>
      <rect x="-1200" y="498" width="4000" height="12" fill="var(--ld-road)" />

      {/* the school, built last */}
      <g {...stylex.props(s.school, !hasSchool && s.flat)}>
        <rect x="1168" y="282" width="184" height="218" fill="var(--ld-school)" />
        <rect x="1162" y="276" width="196" height="12" fill="var(--ld-front-deep)" />
      </g>

      {/* the front of the bakery */}
      <rect x="690" y="176" width="488" height="324" fill="var(--ld-front)" />
      <rect x="690" y="500" width="488" height="126" fill="var(--ld-front-deep)" />
      <rect x="678" y="166" width="512" height="14" fill="var(--ld-front-deep)" />
      <path d="M730 166V118h34v48ZM724 112h46v10h-46Z" fill="var(--ld-front-deep)" />
      <g {...stylex.props(s.front, year < 2025 && s.gone)}>
        {[806, 872, 938].map(x => (
          <path key={x} d={\`M\${x} 166l14-32h48l-14 32Z\`} fill="#2E4A78" stroke="#BFD3EA" strokeWidth="1.500" />
        ))}
        <path d="M1040 166v-20h26v20ZM1036 146l17-12 17 12Z" fill="#F2A541" />
        <Figure x={1100} y={166} look={4} />
        <path d="M1128 166v-10h42v10Z" fill="var(--ld-board)" />
        <path d="M1132 156c-4-14 6-18 8-8 2-16 12-14 10 0 4-10 12-6 10 8Z" fill="#3F8A5A" />
      </g>

      {ROOMS.map(room => {
        const isOpen = year >= room.since;
        const Inside = INSIDE[room.id];
        const isSchool = room.since === 2026;
        const isBelow = room.y > 500;
        const isPicked = pickedId === room.id && isOpen;
        if (isSchool && !isOpen) return null;
        return (
          <g key={room.id} transform={\`translate(\${room.x} \${room.y})\`}>
            <g role="button" tabIndex={isOpen ? 0 : -1} aria-pressed={isPicked} aria-label={\`\${room.name}, since \${room.since}\`} aria-hidden={!isOpen} onClick={() => isOpen && onPick(room.id)} onKeyDown={event => onKey(event, room.id)} {...stylex.props(s.room)}>
              <rect x="2" y="2" width={room.w - 4} height="100" fill={room.wall} />
              <rect x="2" y="94" width={room.w - 4} height="8" fill={room.floor} />
              <svg width={room.w} height="104" viewBox={\`0 0 \${room.w} 104\`}>
                <Inside />
              </svg>
              <rect x="1" y="1" width={room.w - 2} height="102" rx="2" fill="none" stroke="var(--ld-pick)" strokeWidth="5" {...stylex.props(s.frame, isPicked && s.frameOn)} />
            </g>
            <g {...stylex.props(s.front, isOpen && s.gone)}>{isBelow ? <rect width={room.w} height="104" fill="var(--ld-front-deep)" /> : <Boarded w={room.w} />}</g>
          </g>
        );
      })}

      {/* the shed, which ends up on the school roof */}
      <g style={{transform: hasSchool ? 'translate(1222px, 276px) scale(0.86)' : 'translate(1216px, 500px)'}} {...stylex.props(s.shed)}>
        <path d="M0 0v-58h88V0Z" fill="#D9A56B" />
        <path d="M0-14h88M0-28h88M0-42h88" stroke="#B9824A" strokeWidth="2" />
        <path d="M-9-56 44-86l53 30v8H-9Z" fill="#7E4F2A" />
        <path d="M12 0v-40h64V0Z" fill="#FFE3A6" />
        <g transform="translate(0 -100)">
          <Figure x={30} look={1} reach={1} />
          <Figure x={64} look={0} />
        </g>
        <Battery x={40} y={-21} k={0.700} />
      </g>

      {visitor && (
        <g transform="translate(672 0)">
          <g {...stylex.props(s.you)}>
            <Figure x={0} y={498} look={3} />
            <path d="M-8 463c5 3 11 3 16 0v5c-5 2-11 2-16 0ZM5 466l6 12h-5l-4-10Z" fill="#E9341B" />
          </g>
          <g transform="translate(-20 424)">
            <rect x={-Math.max(30, visitor.length * 5.500)} y="-14" width={Math.max(60, visitor.length * 11)} height="28" rx="14" fill="#FFFFFF" />
            <text textAnchor="middle" y="6" fontSize="17" fontWeight="650" fill="#261910">
              {visitor}
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}

// ============= PROMISES =============

/** Whole, unfinished, or snapped. */
function StateMark({state}: {state: State}) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {state === 'kept' && <path d="M3 10.500 8 15.500 17 5" stroke="var(--color-text-accent)" />}
      {state === 'late' && <path d="M10 5v5.500l3.500 2M17.500 10a7.500 7.500 0 1 1-15 0 7.500 7.500 0 0 1 15 0Z" />}
      {state === 'broken' && <path d="M2 13h5l2-3M18 7h-5l-2 3" stroke="#E9765B" />}
    </svg>
  );
}

function Promises() {
  const [filter, setFilter] = useState<State | 'all'>('all');
  const [openAt, setOpenAt] = useState<string | null>(PROMISES[3].said);
  const shown = PROMISES.filter(item => filter === 'all' || item.state === filter);
  return (
    <>
      <div {...stylex.props(s.head)}>
        <div>
          <h2 {...stylex.props(s.h2)}>Nine promises, five kept</h2>
          <p {...stylex.props(s.sub)}>We say these out loud and write down how they went. The list has never been tidied up.</p>
        </div>
        <SegmentedControl label="Show promises" size="lg" value={filter} onChange={value => setFilter(value as State | 'all')}>
          {(['all', 'kept', 'late', 'broken'] as const).map(id => (
            <SegmentedControlItem key={id} value={id} label={id === 'all' ? 'All 9' : \`\${STATE_NAME[id]} \${PROMISES.filter(item => item.state === id).length}\`} />
          ))}
        </SegmentedControl>
      </div>
      {shown.map(item => {
        const isOpen = openAt === item.said;
        const isBroken = item.state === 'broken';
        return (
          <div key={item.said} {...stylex.props(s.promise)}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpenAt(isOpen ? null : item.said)} {...stylex.props(s.promiseHead)}>
              <span {...stylex.props(s.promiseYear)}>{item.year}</span>
              <span {...stylex.props(s.said, isBroken && s.saidBroken)}>{item.said}</span>
              <span {...stylex.props(s.state)}>
                <StateMark state={item.state} />
                {STATE_NAME[item.state]}
              </span>
              <span {...stylex.props(s.arrow, isOpen && s.arrowOn)}>
                <Icon icon={ChevronDownIcon} size="md" color="inherit" />
              </span>
            </button>
            {isOpen && <p {...stylex.props(s.promiseBody)}>{item.what}</p>}
          </div>
        );
      })}
      <div {...stylex.props(s.last)} />
    </>
  );
}

// ============= PEOPLE =============

function People() {
  const [shownId, setShownId] = useState(LEADERS[0].id);
  const leader = LEADERS.find(item => item.id === shownId) ?? LEADERS[0];
  return (
    <>
      <div role="group" aria-label="The four of them" {...stylex.props(s.strip)}>
        <img src={photo('catalog/media-team-founders.webp')} alt="Ruth, Kenji, Ines and Bram laughing over drawings of the third model" {...stylex.props(s.image, s.stripImage)} />
        {LEADERS.map(item => (
          <span key={item.id} style={{backgroundImage: \`radial-gradient(ellipse 20% 62% at \${item.x}% 38%, rgba(20, 12, 7, 0) 62%, rgba(20, 12, 7, 0.5) 125%)\`}} {...stylex.props(s.shade, item.id === shownId && s.shadeOn)} />
        ))}
        <span {...stylex.props(s.nameShade)} />
        {LEADERS.map(item => {
          const isOn = item.id === shownId;
          return (
            <button key={item.id} type="button" aria-pressed={isOn} aria-label={\`\${item.name}, \${item.job}\`} onClick={() => setShownId(item.id)} style={{left: item.left, width: item.width}} {...stylex.props(s.face)}>
              <span {...stylex.props(s.faceName, isOn && s.faceNameOn)}>{item.name.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite" {...stylex.props(s.bio)}>
        <div>
          <div {...stylex.props(s.bioName)}>{leader.name}</div>
          <div {...stylex.props(s.quiet)}>{leader.job}</div>
        </div>
        <p {...stylex.props(s.bioText)}>
          {leader.bio} <span {...stylex.props(s.strong)}>Ask {leader.ask}.</span>
        </p>
      </div>
    </>
  );
}

// ============= OWNERS =============

function Owners() {
  const [when, setWhen] = useState('2026');
  return (
    <>
      <div {...stylex.props(s.head)}>
        <h2 {...stylex.props(s.h2)}>Who owns it</h2>
        <SegmentedControl label="Year" size="lg" value={when} onChange={setWhen}>
          {['2016', '2021', '2026'].map(year => (
            <SegmentedControlItem key={year} value={year} label={year} />
          ))}
        </SegmentedControl>
      </div>
      <div aria-hidden {...stylex.props(s.bar)}>
        {SHARES.map(share => {
          const part = share.parts[when];
          return (
            <div key={share.id} style={{flexGrow: part, backgroundColor: share.paint, color: share.ink, marginInlineEnd: part === 0 ? -3 : 0}} {...stylex.props(s.slab)}>
              {part > 0 && <span {...stylex.props(s.slabNum)}>{part}%</span>}
            </div>
          );
        })}
      </div>
      <div {...stylex.props(s.owners)}>
        {SHARES.map(share => {
          const part = share.parts[when];
          const isOff = part === 0;
          return (
            <div key={share.id} {...stylex.props(s.owner, isOff && s.ownerOff)}>
              <span style={{backgroundColor: share.paint}} {...stylex.props(s.key)} />
              <span>
                <span {...stylex.props(s.strong)}>{share.name}</span>
                <br />
                <span {...stylex.props(s.quiet)}>{isOff ? \`Nothing yet in \${when}.\` : share.text}</span>
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ============= VISIT =============

function Visit({visitor, onBook, onLook}: {visitor: string; onBook: (name: string) => void; onLook: () => void}) {
  const [day, setDay] = useState(VISITS[0].id);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const picked = VISITS.find(item => item.id === day) ?? VISITS[0];
  const left = picked.left - (visitor ? 1 : 0);
  const book = () => {
    const first = name.trim().split(/\\s+/)[0];
    if (first === '') setError('Tell us your name, so Bram can shout it');
    else onBook(first.slice(0, 12));
  };
  return (
    <div {...stylex.props(s.wrap, s.visitIn)}>
      <div {...stylex.props(s.visitShot)}>
        <img src={photo('smb/smb-cafe-bakery-preorder.webp')} alt="Croissants, a cut loaf and two cups of coffee on the counter in early sun" {...stylex.props(s.image)} />
      </div>
      <div {...stylex.props(s.visitSide)}>
      <div>
        <h2 {...stylex.props(s.h2)}>Come and look round</h2>
        <p {...stylex.props(s.sub, s.visitText)}>Every other Thursday at two. Bram shows you the oven and the fire room, and there is bread, because people still ask.</p>
      </div>
      {visitor ? (
        <div role="status" {...stylex.props(s.form)}>
          <div {...stylex.props(s.storyTitle)}>
            See you on {picked.day}, {visitor}
          </div>
          <div>Ring the bell on the green door. {left === 1 ? 'One place is' : \`\${left} places are\`} left that day. We have drawn you outside already.</div>
          <div>
            <Button variant="primary" label="See yourself at the door" onClick={onLook} xstyle={s.cta} />
          </div>
        </div>
      ) : (
        <div {...stylex.props(s.form)}>
          <div>
            <SegmentedControl label="Day" size="lg" layout="fill" value={day} onChange={setDay}>
              {VISITS.map(item => (
                <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
              ))}
            </SegmentedControl>
            <div style={{marginBlockStart: 8}}>{left} places left</div>
          </div>
          <TextInput
            size="lg"
            label="Your name"
            value={name}
            onChange={value => {
              setName(value);
              setError('');
            }}
            onEnter={book}
            status={error ? {type: 'error', message: error} : undefined}
            width="100%"
          />
          <div>
            <Button variant="primary" label="Save my place" onClick={book} xstyle={s.cta} />
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

// ============= PAGE =============

function LarderMark() {
  return (
    <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden>
      <path d="M2 26V11C2 5 6 1 12 1s10 4 10 10v15Z" fill="var(--color-accent)" />
      <path d="M7 26V13c0-3.500 2-5.500 5-5.500s5 2 5 5.500v13Z" fill="var(--ld-sky)" />
      <path d="M7 26v-5h10v5Z" fill="#E9765B" />
    </svg>
  );
}

export default function CompanyAboutPage() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [year, setYear] = useState(LAST.year);
  const [pickedId, setPickedId] = useState<RoomId | null>(null);
  const [visitor, setVisitor] = useState('');
  const [isPlaying, setPlaying] = useState(false);
  const sceneRef = useRef<HTMLElement>(null);
  const promisesRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);
  const ownersRef = useRef<HTMLElement>(null);
  const visitRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setYear(now => {
        if (now + 1 >= LAST.year) setPlaying(false);
        return Math.min(LAST.year, now + 1);
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const now = YEARS.find(item => item.year === year) ?? LAST;
  const room = ROOMS.find(item => item.id === pickedId && item.since <= year);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const play = () => {
    setPickedId(null);
    setYear(YEARS[0].year);
    setPlaying(true);
  };
  const links = [
    {label: 'Promises', onClick: () => go(promisesRef)},
    {label: 'People', onClick: () => go(peopleRef)},
    {label: 'Owners', onClick: () => go(ownersRef)},
  ];
  const marks = YEARS.filter((_, i) => !isPhone || i % 5 === 0).map(item => ({value: item.year, label: String(item.year)}));

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <LarderMark />
                Larder
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Visit us" onClick={() => go(visitRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.opening)}>
                <img src={photo('catalog/scene-modern-office.webp')} alt="The first floor at Larder: long oak benches under tall factory windows" {...stylex.props(s.image)} />
                <div {...stylex.props(s.openingShade)} />
                <div {...stylex.props(s.wrap, s.openingIn)}>
                  <h1 {...stylex.props(s.h1)}>We keep power for later</h1>
                  <p {...stylex.props(s.lede)}>Larder makes a battery for the home. It fills when power is cheap and feeds you when it is not. We make it here, in an old bakery in Pittsburgh.</p>
                </div>
              </section>

              <section ref={sceneRef} {...stylex.props(s.hero)}>
                <div {...stylex.props(s.heroWords)}>
                  <div {...stylex.props(s.wrap)}>
                    <h2 {...stylex.props(s.h2, s.hintTitle)}>Ten years, one room at a time</h2>
                    <p {...stylex.props(s.hint)}>Drag the year and the boards come off the windows. Press a room to look in.</p>
                  </div>
                </div>
                <Bakery
                  year={year}
                  pickedId={pickedId}
                  onPick={id => {
                    setPlaying(false);
                    setPickedId(before => (before === id ? null : id));
                  }}
                  visitor={visitor}
                />
              </section>

              <section aria-label="Ten years" {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.time)}>
                  <div {...stylex.props(s.yearBig)}>{year}</div>
                  <div aria-live="polite" {...stylex.props(s.story)}>
                    <h3 {...stylex.props(s.storyTitle)}>{room ? room.name : now.title}</h3>
                    <p {...stylex.props(s.storyText)}>{room ? room.text : now.text}</p>
                  </div>
                  <div {...stylex.props(s.facts)}>
                    <div {...stylex.props(s.fact)}>
                      <div {...stylex.props(s.factBig)}>{count(now.people)}</div>
                      <span {...stylex.props(s.quiet)}>people</span>
                    </div>
                    <div {...stylex.props(s.fact)}>
                      <div {...stylex.props(s.factBig)}>{count(now.homes)}</div>
                      <span {...stylex.props(s.quiet)}>homes</span>
                    </div>
                  </div>
                </div>
                <div {...stylex.props(s.track)}>
                  <Slider
                    label="Year"
                    isLabelHidden
                    valueDisplay="none"
                    min={YEARS[0].year}
                    max={LAST.year}
                    value={year}
                    onChange={(value: number) => {
                      setPlaying(false);
                      setPickedId(null);
                      setYear(value);
                    }}
                    formatValue={value => String(value)}
                    marks={marks}
                  />
                  <Button variant="secondary" size="lg" label={isPlaying ? 'Playing' : 'Play'} isDisabled={isPlaying} icon={<Icon icon={PlayIcon} size="sm" color="inherit" />} onClick={play} style={{minWidth: 116}} />
                </div>
              </section>

              <section ref={promisesRef} {...stylex.props(s.wrap, s.section)}>
                <Promises />
              </section>

              <section ref={peopleRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Who to blame</h2>
                <People />
              </section>

              <section ref={ownersRef} {...stylex.props(s.wrap, s.section)}>
                <Owners />
              </section>

              <section ref={visitRef} {...stylex.props(s.visit)}>
                <Visit visitor={visitor} onBook={setVisitor} onLook={() => go(sceneRef)} />
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>Larder, 14 Oven Lane, Pittsburgh. The bread is from next door.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['The battery', 'Work here', 'Press', 'The recall report'].map(link => (
                    <a key={link} href="#company-about-page" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};