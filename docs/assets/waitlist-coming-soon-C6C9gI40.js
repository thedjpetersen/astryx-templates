var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Waitlist, coming soon — the page Stoop shows before it opens. Stoop lets
 * neighbors lend each other things, one street at a time.
 *
 * Frame: LayoutHeader (mark, time to opening) | LayoutContent, one scrolling
 * page: the line itself with the sign-up in it, the shelf of things to
 * borrow, the streets, questions, footer.
 *
 * The line is the interface. It draws one person for each neighbor waiting, on
 * a path that winds up to the front door. Joining puts you at the end; each
 * neighbor you bring moves you five places, and you see yourself pass people.
 *
 * Responsive contract:
 * - >=1000px: words at the top left, the line winds around them.
 * - <1000px: words first, then the line in a scene of its own.
 * - <=640px: the shelf is two across and the street rows drop their bar labels.
 *
 * Container policy: no cards. The scene, the shelf, and the rows carry the page.
 *
 * Fixture policy: fixed neighbors, streets, and prices. The clock counts down
 * from a fixed 12 days 4:17:33. No dates are read and nothing is random.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible, CollapsibleGroup} from '@astryxdesign/core/Collapsible';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, LinkIcon} from 'lucide-react';

// ============= FIXTURES =============

type ThingId = 'ladder' | 'drill' | 'guitar' | 'suitcase' | 'umbrella' | 'mixer' | 'skis' | 'can';

const THINGS: {id: ThingId; name: string; price: number}[] = [
  {id: 'ladder', name: 'Ladder', price: 140},
  {id: 'drill', name: 'Drill', price: 95},
  {id: 'guitar', name: 'Guitar', price: 220},
  {id: 'suitcase', name: 'Suitcase', price: 160},
  {id: 'umbrella', name: 'Beach umbrella', price: 45},
  {id: 'mixer', name: 'Stand mixer', price: 380},
  {id: 'skis', name: 'Skis', price: 410},
  {id: 'can', name: 'Watering can', price: 25},
];

const NAMES = ['Priya', 'Tom', 'Odette', 'Marcus', 'Yuki', 'Hassan', 'Bea', 'Joan', 'Femi', 'Lars', 'Ines', 'Dov', 'Carla', 'Wen', 'Rosa', 'Petra', 'Sam', 'Nia', 'Otto', 'Mei', 'Karim', 'Una', 'Joel', 'Ada', 'Ravi', 'Elsa', 'Ben', 'Lupe', 'Ivo', 'Tess', 'Omar', 'Ruth', 'Kofi', 'Anya', 'Hugo', 'Lena', 'Zane', 'Mina', 'Cole', 'Dara', 'Finn', 'Gia', 'Noor', 'Paul', 'Suki', 'Theo', 'Vera'];
const THING_ORDER: ThingId[] = ['ladder', 'can', 'guitar', 'drill', 'suitcase', 'mixer', 'umbrella', 'ladder', 'skis', 'drill', 'can', 'guitar', 'suitcase'];

interface Neighbor {
  name: string;
  thing: ThingId;
}
const LINE: Neighbor[] = NAMES.map((name, i) => ({name, thing: THING_ORDER[(i * 5) % THING_ORDER.length]}));

const FIRST_IN = 20;
const PLACES_PER_NEIGHBOR = 5;
const LINE_CAPACITY = 56;
const START_SECONDS = 12 * 86400 + 4 * 3600 + 17 * 60 + 33;

const NEEDED = 60;
const STREETS = [
  {name: 'Alder Street', count: LINE.length, isYours: true},
  {name: 'Mill Lane', count: 60, isYours: false},
  {name: 'Canal Row', count: 44, isYours: false},
  {name: 'Prospect Hill', count: 31, isYours: false},
  {name: 'Foundry Yard', count: 12, isYours: false},
];

const QUESTIONS = [
  {id: 'cost', q: 'What does it cost?', a: 'Nothing to borrow or lend. If you want us to cover breakages, that is $3 a month for the whole household.'},
  {id: 'break', q: 'What if someone breaks my drill?', a: 'Tell us within a week and we send you the price of a new one. You do not have to have that conversation on the doorstep.'},
  {id: 'street', q: 'Why one street at a time?', a: 'Because lending only works when the ladder is a two-minute walk away. We open a street once sixty people on it have signed up.'},
];

// ============= STYLES =============

const theme = {
  '--color-background-body': 'light-dark(#FBC4DA, #21102A)',
  '--color-background-surface': 'light-dark(#FBC4DA, #21102A)',
  '--color-background-popover': 'light-dark(#FFFFFF, #341C40)',
  '--color-accent': 'light-dark(#2F2BC9, #FFD34A)',
  '--color-text-accent': 'light-dark(#2F2BC9, #FFD34A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A1230)',
  '--color-text-primary': 'light-dark(#2A1230, #FCEAF3)',
  '--color-text-secondary': 'light-dark(#6A3A5B, #D0AFC6)',
  '--color-border': 'light-dark(rgba(42, 18, 48, 0.2), rgba(252, 234, 243, 0.18))',
  '--color-border-emphasized': 'light-dark(rgba(42, 18, 48, 0.5), rgba(252, 234, 243, 0.42))',
  '--st-ground': 'light-dark(#F49CC1, #351A41)',
  '--st-house': 'light-dark(#2F2BC9, #3F3BDB)',
  '--st-house-deep': 'light-dark(#211E98, #2D2AAE)',
  '--st-ink': 'light-dark(#2A1230, #8069A0)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const breathe = stylex.keyframes({
  '0%': {transform: 'translateY(0)'},
  '50%': {transform: 'translateY(-1.8px)'},
  '100%': {transform: 'translateY(0)'},
});
const wave = stylex.keyframes({
  '0%': {transform: 'rotate(-8deg)'},
  '50%': {transform: 'rotate(18deg)'},
  '100%': {transform: 'rotate(-8deg)'},
});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {boxSizing: 'border-box', width: '100%', maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  header: {display: 'flex', alignItems: 'center', gap: 16, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 21, fontWeight: 800, letterSpacing: '-0.04em', marginInlineEnd: 'auto'},
  clock: {fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clockLead: {fontWeight: 450, color: 'var(--color-text-secondary)'},

  // ---- scene ----
  hero: {position: 'relative', overflow: 'hidden', height: {default: 'max(700px, calc(100dvh - 60px))', [STACK]: 'auto'}, maxHeight: {default: 940, [STACK]: 'none'}},
  scene: {position: {default: 'absolute', [STACK]: 'relative'}, inset: 0, height: {default: 'auto', [STACK]: 620, [PHONE]: 430}, marginBlockStart: {default: 0, [PHONE]: 14}},
  svg: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  words: {position: 'relative', zIndex: 1, pointerEvents: 'none', paddingBlockStart: {default: 44, [PHONE]: 20}},
  column: {maxWidth: 480, pointerEvents: 'auto'},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 72, [PHONE]: 45}, lineHeight: {default: '70px', [PHONE]: '45px'}, fontWeight: 800, letterSpacing: '-0.052em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 18, [PHONE]: 12}, marginBlockEnd: {default: 22, [PHONE]: 16}, maxWidth: 430, fontSize: {default: 18, [PHONE]: 16}, lineHeight: {default: '27px', [PHONE]: '24px'}, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  form: {display: 'flex', alignItems: 'flex-start', gap: 8, maxWidth: 430},
  grow: {flexGrow: 1, minWidth: 0},
  tall: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},
  under: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBlockStart: 10, minHeight: 32},

  spot: {transitionProperty: 'transform', transitionDuration: {default: '1000ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.45, 0, 0.2, 1)'},
  person: {cursor: 'pointer'},
  breathe: (delay: string) => ({animationName: {default: breathe, [REDUCED]: 'none'}, animationDuration: '3.4s', animationDelay: delay, animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite'}),
  wave: {animationName: {default: wave, [REDUCED]: 'none'}, animationDuration: '1.1s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite', transformOrigin: '-10px -70px'},
  sceneText: {fill: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontWeight: 700, textAnchor: 'middle'},
  doorNumber: {fill: '#2A1230', fontFamily: 'var(--font-family-heading)', fontWeight: 800, textAnchor: 'middle', fontVariantNumeric: 'tabular-nums'},

  // ---- lower page ----
  section: {paddingBlockStart: {default: 104, [PHONE]: 64}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 48, [PHONE]: 33}, lineHeight: {default: '50px', [PHONE]: '35px'}, fontWeight: 800, letterSpacing: '-0.042em', textWrap: 'balance', maxWidth: 640},
  sub: {margin: 0, marginBlockStart: 12, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 540, textWrap: 'pretty'},

  shelf: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: 0, rowGap: {default: 28, [PHONE]: 20}, marginBlockStart: 36},
  thing: {
    display: 'block',
    alignSelf: 'start',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  thingArt: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    height: {default: 216, [PHONE]: 148},
    borderBlockEndWidth: 10,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--st-ground)',
  },
  thingSvg: {
    width: 'auto',
    height: '100%',
    overflow: 'visible',
    transformOrigin: '50% 100%',
    transform: {default: 'none', [':hover']: 'scale(1.05)'},
    transitionProperty: 'transform',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
  },
  thingRow: {display: 'flex', alignItems: 'center', gap: 8, paddingBlock: 12, paddingInline: {default: 16, [PHONE]: 8}, minHeight: 24},
  thingName: {fontWeight: 650, flexGrow: 1, minWidth: 0},
  thingNote: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  wideOnly: {display: {default: 'inline', [STACK]: 'none'}},
  tally: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 14, marginBlockStart: 28},
  tallyBig: {fontSize: {default: 72, [PHONE]: 52}, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-accent)'},

  streets: {margin: 0, marginBlockStart: 32, padding: 0, listStyle: 'none'},
  street: {display: 'grid', gridTemplateColumns: {default: '220px minmax(0, 1fr) 150px', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 24, rowGap: 10, alignItems: 'center', paddingBlock: 18, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  streetName: {fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em'},
  dots: {display: 'block', width: '100%', height: 'auto', gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: 2}},
  streetNote: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},

  faq: {display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 24},
  question: {display: 'block', paddingBlock: 6, fontSize: 17, fontWeight: 650, textAlign: 'start'},
  answer: {margin: 0, paddingBlockEnd: 12, maxWidth: 600, fontSize: 16, lineHeight: '25px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBlockStart: {default: 104, [PHONE]: 64}, paddingBlock: 28, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', color: 'var(--color-text-secondary)'},
  foot: {color: {default: 'inherit', ':hover': 'var(--color-text-primary)'}, textDecorationLine: 'underline', textUnderlineOffset: 3},
});

// ============= DRAWING =============

/** Lifts in dark mode so trousers and shoes stay visible. */
const INK = 'var(--st-ink)';
const COATS = ['#E4472F', '#2F2BC9', '#F6B51E', '#17805F', '#FFFFFF', '#7B4FD0', INK];
const LEGS = [INK, '#4A5AA8', '#6B3F2A', INK, '#35506B'];
const SKIN = ['#F2C6A0', '#8D5A3B', '#D79A6B', '#5E3A28', '#F6D5B8', '#B87749'];
const HAIR = [INK, '#5A2E1B', '#D98A2B', '#8C8794', '#1B1420', '#A33B21'];

/** Every thing stands on 0,0 and is about 100 tall. */
function Thing({id}: {id: ThingId}) {
  switch (id) {
    case 'ladder':
      return (
        <g fill="none" stroke="#F6B51E" strokeLinecap="round">
          <path d="M-17 0L-11 -104M17 0L11 -104" strokeWidth={7} />
          <path d="M-15 -18H15M-14 -38H14M-13 -58H13M-12 -78H12" strokeWidth={5} stroke="#C98A0C" />
        </g>
      );
    case 'drill':
      return (
        <g>
          <path d="M-8 -46H14L18 -14H-4Z" fill="#17805F" />
          <rect x={-14} y={-15} width={40} height={15} rx={4} fill={INK} />
          <path d="M-30 -76Q-30 -84 -22 -84H22Q30 -84 30 -76V-54Q30 -46 22 -46H-30Z" fill="#17805F" />
          <path d="M-30 -74H-44L-48 -68V-62L-44 -56H-30Z" fill={INK} />
          <path d="M-48 -65H-72" stroke="#8C8794" strokeWidth={6} />
          <rect x={6} y={-74} width={16} height={18} rx={3} fill="#0E5A43" />
        </g>
      );
    case 'guitar':
      return (
        <g>
          <path d="M0 -60V-118" stroke="#5A2E1B" strokeWidth={8} />
          <path d="M-7 -118H7L9 -134H-9Z" fill={INK} />
          <path d="M0 0Q-30 0 -28 -24Q-27 -36 -18 -42Q-24 -66 0 -66Q24 -66 18 -42Q27 -36 28 -24Q30 0 0 0Z" fill="#D9682B" />
          <circle cy={-40} r={8.500} fill={INK} />
          <rect x={-11} y={-18} width={22} height={5} rx={2} fill={INK} />
        </g>
      );
    case 'suitcase':
      return (
        <g>
          <path d="M-13 -78V-98H13V-78" fill="none" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <rect x={-31} y={-78} width={62} height={74} rx={8} fill="#E4472F" />
          <path d="M-15 -70V-12M0 -70V-12M15 -70V-12" stroke="#B12F1B" strokeWidth={4} strokeLinecap="round" />
          <circle cx={-20} cy={-3} r={5} fill={INK} />
          <circle cx={20} cy={-3} r={5} fill={INK} />
        </g>
      );
    case 'umbrella':
      return (
        <g>
          <path d="M0 0V-100" stroke="#8C8794" strokeWidth={6} strokeLinecap="round" />
          <path d="M-60 -62Q-52 -112 0 -114Q52 -112 60 -62Z" fill="#FFFFFF" />
          <path d="M-60 -62Q-52 -112 0 -114Q-28 -100 -31 -62ZM0 -114Q28 -100 31 -62H60Q52 -112 0 -114Z" fill="#E4472F" />
          <path d="M-31 -62Q-28 -100 0 -114Q-4 -100 -2 -62Z" fill="#F6B51E" />
        </g>
      );
    case 'mixer':
      return (
        <g>
          <path d="M-42 0Q-42 -12 -30 -12H14V-62H38V-6Q38 0 32 0Z" fill="#7B4FD0" />
          <path d="M-44 -78Q-44 -92 -28 -92H26Q42 -92 42 -76Q42 -60 26 -60H-34Q-44 -62 -44 -78Z" fill="#7B4FD0" />
          <path d="M-20 -60V-44" stroke="#8C8794" strokeWidth={7} />
          <path d="M-42 -46H4Q4 -14 -10 -14H-28Q-42 -14 -42 -46Z" fill="#E7E3EE" />
          <circle cx={26} cy={-76} r={6} fill="#FFFFFF" />
        </g>
      );
    case 'skis':
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M-9 0L-9 -112Q-9 -126 -19 -128" stroke="#2F2BC9" strokeWidth={9} />
          <path d="M9 0L9 -112Q9 -126 19 -128" stroke="#4A78F0" strokeWidth={9} />
          <path d="M-9 -44V-62M9 -44V-62" stroke={INK} strokeWidth={13} strokeLinecap="butt" />
        </g>
      );
    case 'can':
      return (
        <g>
          <path d="M22 -58Q54 -56 48 -26Q44 -10 22 -10" fill="none" stroke="#0E5A43" strokeWidth={7} />
          <path d="M-22 -22L-52 -58" stroke="#2BA37D" strokeWidth={10} />
          <path d="M-62 -54L-46 -70L-42 -62L-56 -48Z" fill="#0E5A43" />
          <path d="M-26 -62H26L30 0H-30Z" fill="#2BA37D" />
          <path d="M-14 -62Q0 -88 14 -62" fill="none" stroke="#0E5A43" strokeWidth={6} />
        </g>
      );
  }
}

function Hair({kind, color}: {kind: number; color: string}) {
  switch (kind) {
    case 0:
      return <path d="M-10.500 -90Q-11 -101.500 0 -101.500Q11 -101.500 10.500 -90Q4 -96 -10.500 -90Z" fill={color} />;
    case 1:
      return <path d="M-11 -78Q-13 -102 0 -102Q13 -102 11 -78H7Q9 -92 4 -95Q-6 -95 -7 -78Z" fill={color} />;
    case 2:
      return (
        <g fill={color}>
          <circle cy={-104} r={5} />
          <path d="M-10.500 -90Q-10 -101 0 -101Q10 -101 10.500 -90Q0 -97 -10.500 -90Z" />
        </g>
      );
    case 3:
      return (
        <g>
          <path d="M-11 -93Q-11 -106 0 -106Q11 -106 11 -93Z" fill="#E4472F" />
          <rect x={-12} y={-96} width={24} height={5} rx={2.500} fill="#FFFFFF" />
        </g>
      );
    default:
      return <circle cy={-95} r={11.500} fill={color} />;
  }
}

function Person({seed, thing, isYou}: {seed: number; thing?: ThingId; isYou?: boolean}) {
  const coat = isYou ? '#FFD34A' : COATS[(seed * 3) % COATS.length];
  const skin = SKIN[(seed * 5 + 1) % SKIN.length];
  const hair = HAIR[(seed * 7) % HAIR.length];
  const kind = isYou ? 2 : (seed * 3) % 5;
  const isTall = seed % 4 === 1;
  return (
    <g transform={isTall ? 'scale(1.09)' : seed % 5 === 3 ? 'scale(0.92)' : undefined}>
      {kind === 4 && <Hair kind={kind} color={hair} />}
      <path d="M-8 -40H-0.500L-1 -2H-10ZM1 -40H9L11 -2H2Z" fill={LEGS[(seed * 2) % LEGS.length]} />
      <path d="M-13 -3H-1V1H-13ZM1 -3H14V1H1Z" fill={INK} />
      {isYou && (
        <g {...stylex.props(s.wave)}>
          <path d="M-10 -70L-24 -96" stroke={coat} strokeWidth={7} strokeLinecap="round" />
          <circle cx={-26} cy={-100} r={4.500} fill={skin} />
        </g>
      )}
      <path d="M-13 -70Q-13 -79 -5 -79H5Q13 -79 13 -70L15 -34H-15Z" fill={coat} />
      <circle cy={-89} r={10} fill={skin} />
      {kind !== 4 && <Hair kind={kind} color={hair} />}
      {thing && (
        <g transform={\`translate(24 \${thing === 'ladder' || thing === 'skis' || thing === 'umbrella' ? 0 : thing === 'suitcase' ? 0 : -44}) scale(\${thing === 'umbrella' ? 0.95 : thing === 'suitcase' ? 0.5 : thing === 'ladder' || thing === 'skis' ? 0.98 : 0.42})\`}>
          <Thing id={thing} />
        </g>
      )}
      <path d="M9 -70Q13 -56 23 -50" fill="none" stroke={isYou ? '#E0A800' : coat === '#FFFFFF' ? '#D9D2DE' : coat} strokeWidth={6.500} strokeLinecap="round" />
      <path d="M9 -70Q13 -56 23 -50" fill="none" stroke={INK} strokeOpacity={0.14} strokeWidth={6.500} strokeLinecap="round" />
      <circle cx={24} cy={-49} r={3.800} fill={skin} />
    </g>
  );
}

interface Spot {
  x: number;
  y: number;
  k: number;
}

/**
 * The line is three straight runs joined by turns. Far runs are smaller. A
 * place in the line is a share of the path measured in people, not pixels, so
 * everyone keeps the same amount of elbow room at every distance.
 */
function layLine(runs: {y: number; from: number; to: number; k: number}[]): (place: number) => Spot {
  const points: Spot[] = [];
  runs.forEach((run, i) => {
    for (let step = 0; step <= 40; step++) {
      const t = step / 40;
      points.push({x: run.from + (run.to - run.from) * t, y: run.y, k: run.k});
    }
    const next = runs[i + 1];
    if (!next) return;
    const side = run.to > run.from ? 1 : -1;
    for (let step = 1; step < 24; step++) {
      const a = (step / 24) * Math.PI;
      const t = (1 - Math.cos(a)) / 2;
      points.push({x: run.to + (next.from - run.to) * t + side * Math.sin(a) * (next.y - run.y) * 0.36, y: run.y + (next.y - run.y) * t, k: run.k + (next.k - run.k) * t});
    }
  });
  const room = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    room.push(room[i - 1] + Math.hypot(b.x - a.x, b.y - a.y) / ((a.k + b.k) / 2));
  }
  const total = room[room.length - 1];
  return place => {
    const want = (Math.min(place, LINE_CAPACITY) / LINE_CAPACITY) * total;
    let i = 1;
    while (i < room.length - 1 && room[i] < want) i++;
    const t = (want - room[i - 1]) / Math.max(0.0001, room[i] - room[i - 1]);
    const a = points[i - 1];
    const b = points[i];
    return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: a.k + (b.k - a.k) * t};
  };
}

function House({x, y, k, days}: {x: number; y: number; k: number; days: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
      <path d="M-128 0V-352L0 -424L128 -352V0Z" fill="var(--st-house)" />
      <path d="M-146 -340L0 -424L146 -340" fill="none" stroke="var(--st-house-deep)" strokeWidth={18} strokeLinejoin="round" strokeLinecap="round" />
      {[-62, 62].map(wx => (
        <g key={wx}>
          <rect x={wx - 30} y={-306} width={60} height={78} rx={4} fill="#FFD34A" />
          <path d={\`M\${wx} -306V-228M\${wx - 30} -268H\${wx + 30}\`} stroke="var(--st-house-deep)" strokeWidth={6} />
        </g>
      ))}
      <path d="M-46 -34V-150A46 46 0 0 1 46 -150V-34Z" fill="var(--st-house-deep)" />
      <path d="M-36 -34V-150A36 36 0 0 1 36 -150V-34Z" fill="#FFD34A" />
      <text y={-116} fontSize={44} {...stylex.props(s.doorNumber)}>
        {days}
      </text>
      <circle cx={24} cy={-86} r={5} fill="#2A1230" />
      <path d="M-58 -34H58V-22H-58Z" fill="#FFFFFF" />
      <path d="M-70 -22H70V-10H-70Z" fill="#E9E2F4" />
      <path d="M-84 -10H84V4H-84Z" fill="#CFC4E4" />
    </g>
  );
}

interface SceneProps {
  days: number;
  place: number | null;
  invited: string[];
}

function LineScene({days, place, invited}: SceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isWide = useMediaQuery('(min-width: 1000px)');
  // Zero until measured, so the line never walks in from a guessed size.
  const [size, setSize] = useState({w: 0, h: 0});
  const [asked, setAsked] = useState<number | null>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    setSize({w: node.clientWidth, h: node.clientHeight});
    const watch = new ResizeObserver(([entry]) => setSize({w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height)}));
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  const {w, h} = size;
  const isPhone = w <= 640;
  const edge = Math.max(32, (w - 1248) / 2);

  const front = h - (isPhone ? 16 : 34);
  const doorX = isWide ? w - edge - 150 : w - (isPhone ? 66 : 130);
  const doorK = isPhone ? 0.34 : isWide ? Math.min(1, (h * 0.49 - 36) / 432) : 0.66;
  const doorY = isWide ? h * 0.49 : isPhone ? 150 : 300;
  const turn = isWide ? Math.max(560, w * 0.44) : isPhone ? 74 : 110;
  const runs = [
    {y: doorY + (isPhone ? 14 : 30), from: doorX - (isPhone ? 36 : 110) * (isWide ? 1 : 0.9), to: turn + (isWide ? 90 : 10), k: isPhone ? 0.45 : isWide ? 0.82 : 0.7},
    {y: doorY + (front - doorY) * 0.47, from: turn, to: isWide ? w - edge - 120 : w - (isPhone ? 98 : 170), k: isPhone ? 0.66 : 1.12},
    {y: front, from: isWide ? w - edge - 140 : w - (isPhone ? 100 : 180), to: isPhone ? 16 : edge + 30, k: isPhone ? 0.94 : 1.58},
  ];
  const at = layLine(runs);
  const you = place === null ? null : at(place);
  const spotOf = (i: number) => at(i + 1 + (place !== null && i + 1 >= place ? 1 : 0));
  const crowd: Neighbor[] = [...LINE, ...invited.map((name, i) => ({name, thing: THING_ORDER[i % THING_ORDER.length]}))];
  const askedSpot = asked === null ? null : spotOf(asked);
  const horizon = doorY - (isPhone ? 4 : 6);
  if (w === 0) return <div ref={ref} {...stylex.props(s.scene)} />;

  return (
    <div ref={ref} {...stylex.props(s.scene)}>
      <svg viewBox={\`0 0 \${w} \${h}\`} role="img" aria-label={\`\${crowd.length + (place === null ? 0 : 1)} people in line outside a blue house\${place === null ? '' : \`. You are number \${place}\`}\`} {...stylex.props(s.svg)}>
        <path d={isWide ? \`M\${turn - 330} \${h}Q\${turn - 140} \${horizon + 40} \${turn + 60} \${horizon}H\${w}V\${h}ZM0 \${h}V\${h * 0.8}Q\${turn * 0.5} \${h * 0.72} \${turn} \${h * 0.68}V\${h}Z\` : \`M0 \${horizon}H\${w}V\${h}H0Z\`} fill="var(--st-ground)" />
        <House x={doorX} y={doorY} k={doorK} days={days} />
        {crowd.map((neighbor, i) => {
          const spot = spotOf(i);
          const delay = \`\${-((i * 7) % 34) / 10}s\`;
          const face = spot.y > runs[1].y + 40 || spot.y < runs[1].y - 40 ? 1 : -1;
          return (
            <g key={neighbor.name + i} style={{transform: \`translate(\${spot.x}px, \${spot.y}px) scale(\${spot.k})\`}} onPointerEnter={() => setAsked(i)} onPointerLeave={() => setAsked(null)} onClick={() => setAsked(i)} {...stylex.props(s.spot, s.person)}>
              <g {...stylex.props(s.breathe(delay))}>
                <g transform={\`scale(\${face} 1)\`}>
                  <Person seed={i} thing={neighbor.thing} />
                </g>
              </g>
            </g>
          );
        })}
        {you && (
          <g style={{transform: \`translate(\${you.x}px, \${you.y + 5}px) scale(\${you.k * 1.06})\`}} {...stylex.props(s.spot)}>
            <Person seed={2} isYou />
            <path d="M-19 -152H19Q26 -152 26 -145V-131Q26 -124 19 -124H6L0 -115L-6 -124H-19Q-26 -124 -26 -131V-145Q-26 -152 -19 -152Z" fill="#FFFFFF" />
            <text y={-132} fontSize={17} fill="#2A1230" style={{fill: '#2A1230'}} {...stylex.props(s.sceneText)}>
              You
            </text>
          </g>
        )}
        {askedSpot && asked !== null && (
          <g transform={\`translate(\${Math.min(w - 130, Math.max(130, askedSpot.x))} \${askedSpot.y - askedSpot.k * 118 - 14})\`} pointerEvents="none">
            <rect x={-124} y={-30} width={248} height={34} rx={17} fill="#2A1230" />
            <text y={-8} fontSize={15} style={{fill: '#FFFFFF'}} {...stylex.props(s.sceneText)}>
              {crowd[asked].name} has a {(THINGS.find(thing => thing.id === crowd[asked].thing)?.name ?? '').toLowerCase()} to lend
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

function StoopMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      <path d="M7 16V8A6 6 0 0 1 19 8V16Z" fill="var(--color-accent)" />
      <path d="M4 16H22V19H4ZM1 21H25V25H1Z" fill="currentColor" />
    </svg>
  );
}

// ============= PIECES =============

const isEmail = (value: string) => /^\\S+@\\S+\\.\\S+$/.test(value.trim());

function EmailForm({label, action, placeholder, onSend}: {label: string; action: string; placeholder: string; onSend: (email: string) => void}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        if (!isEmail(email)) {
          setError(email.trim() === '' ? 'Enter an email address' : 'That address is missing something');
          return;
        }
        onSend(email.trim());
        setEmail('');
      }}
      {...stylex.props(s.form)}>
      <div {...stylex.props(s.grow)}>
        <TextInput
          type="email"
          label={label}
          isLabelHidden
          placeholder={placeholder}
          value={email}
          onChange={value => {
            setEmail(value);
            setError('');
          }}
          status={error ? {type: 'error', message: error} : undefined}
          controlStyle={{height: 44, fontSize: 16, backgroundColor: 'var(--color-background-popover)'}}
          width="100%"
        />
      </div>
      <Button type="submit" variant="primary" label={action} xstyle={s.tall} />
    </form>
  );
}

function useCountdown(): {days: number; clock: string} {
  const [left, setLeft] = useState(START_SECONDS);
  useEffect(() => {
    const timer = setInterval(() => setLeft(value => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  const two = (value: number) => String(value).padStart(2, '0');
  const days = Math.floor(left / 86400);
  return {days, clock: \`\${days} days \${Math.floor(left / 3600) % 24}:\${two(Math.floor(left / 60) % 60)}:\${two(left % 60)}\`};
}

function Hero({days, invited, isIn, onJoin, onInvite}: {days: number; invited: string[]; isIn: boolean; onJoin: () => void; onInvite: (name: string) => void}) {
  const [isCopied, setCopied] = useState(false);
  const place = isIn ? Math.max(1, LINE.length + 1 - invited.length * PLACES_PER_NEIGHBOR) : null;
  const isEarly = place !== null && place <= FIRST_IN;
  let title: ReactNode = 'Your street is lining up';
  let note = \`Stoop is how neighbors lend each other ladders, drills, and guitars. \${LINE.length} people on Alder Street are waiting for it to open.\`;
  if (place !== null) {
    title = \`You’re number \${place} in line\`;
    note = isEarly
      ? 'That puts you in the first 20, so you can start borrowing the morning we open.'
      : \`The first \${FIRST_IN} get in on opening day. Every neighbor you bring moves you up five places.\`;
  }
  return (
    <section {...stylex.props(s.hero)}>
      <div {...stylex.props(s.words, s.wrap)}>
        <div {...stylex.props(s.column)}>
          <h1 aria-live="polite" {...stylex.props(s.h1)}>
            {title}
          </h1>
          <p {...stylex.props(s.lede)}>{note}</p>
          {isIn ? (
            <>
              <EmailForm label="Neighbor's email" action="Invite" placeholder="A neighbor’s email" onSend={email => onInvite(email.split('@')[0])} />
              <div {...stylex.props(s.under)}>
                <Button
                  variant="ghost"
                  icon={<Icon icon={isCopied ? CheckIcon : LinkIcon} size="sm" color="inherit" />}
                  label={isCopied ? 'Link copied' : 'Copy your link'}
                  onClick={() => {
                    void navigator.clipboard?.writeText('stoop.example/alder-street/you').catch(() => undefined);
                    setCopied(true);
                  }}
                />
                {invited.length > 0 && <span role="status">{invited.length === 1 ? \`\${invited[0]} is behind you\` : \`\${invited.length} neighbors came with you\`}</span>}
              </div>
            </>
          ) : (
            <EmailForm label="Your email" action="Join the line" placeholder="you@example.com" onSend={onJoin} />
          )}
        </div>
      </div>
      <LineScene days={days} place={place} invited={invited} />
    </section>
  );
}

function Shelf() {
  const [picked, setPicked] = useState<ThingId[]>(['ladder', 'mixer']);
  const saved = THINGS.filter(thing => picked.includes(thing.id)).reduce((sum, thing) => sum + thing.price, 0);
  return (
    <>
      <div {...stylex.props(s.shelf)}>
        {THINGS.map(thing => {
          const isPicked = picked.includes(thing.id);
          const count = LINE.filter(neighbor => neighbor.thing === thing.id).length;
          return (
            <button key={thing.id} type="button" aria-pressed={isPicked} onClick={() => setPicked(isPicked ? picked.filter(id => id !== thing.id) : [...picked, thing.id])} {...stylex.props(s.thing)}>
              <span {...stylex.props(s.thingArt)}>
                <svg viewBox="-75 -146 150 146" aria-hidden {...stylex.props(s.thingSvg)}>
                  <Thing id={thing.id} />
                </svg>
              </span>
              <span {...stylex.props(s.thingRow)}>
                <span {...stylex.props(s.thingName)}>{thing.name}</span>
                {isPicked ? <Icon icon={CheckIcon} size="md" color="accent" /> : <span {...stylex.props(s.thingNote)}>{count}<span {...stylex.props(s.wideOnly)}> nearby</span></span>}
              </span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite" {...stylex.props(s.tally)}>
        <span {...stylex.props(s.tallyBig)}>\${saved}</span>
        <span>{picked.length === 0 ? 'Pick something you would borrow' : 'you would not have to spend'}</span>
      </div>
    </>
  );
}

function StreetDots({count}: {count: number}) {
  return (
    <svg viewBox="0 0 600 26" preserveAspectRatio="xMinYMid meet" aria-hidden {...stylex.props(s.dots)}>
      {Array.from({length: NEEDED}, (_, i) => (
        <g key={i} transform={\`translate(\${i * 10 + 4} 0)\`} fill={i < count ? 'var(--color-accent)' : 'var(--color-border)'}>
          <circle cy={5} r={3.200} />
          <path d="M-3.600 24V13Q-3.600 9.500 0 9.500Q3.600 9.500 3.600 13V24Z" />
        </g>
      ))}
    </svg>
  );
}

// ============= PAGE =============

export default function WaitlistComingSoon() {
  const {days, clock} = useCountdown();
  const [isIn, setIn] = useState(false);
  const [invited, setInvited] = useState<string[]>([]);
  const topRef = useRef<HTMLDivElement>(null);
  const extra = (isIn ? 1 : 0) + invited.length;

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <StoopMark />
                Stoop
              </div>
              <div {...stylex.props(s.clock)}>
                <span {...stylex.props(s.clockLead)}>Opens in </span>
                {clock}
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <div ref={topRef as RefObject<HTMLDivElement | null>}>
                <Hero days={days} invited={invited} isIn={isIn} onJoin={() => setIn(true)} onInvite={name => setInvited(now => (now.length < 8 ? [...now, name] : now))} />
              </div>

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>It’s already in someone’s closet</h2>
                <p {...stylex.props(s.sub)}>These are things your neighbors have offered to lend. Pick what you would borrow this year.</p>
                <Shelf />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>A street opens at sixty people</h2>
                <ul {...stylex.props(s.streets)}>
                  {STREETS.map(street => {
                    const count = Math.min(NEEDED, street.count + (street.isYours ? extra : 0));
                    const isOpen = count >= NEEDED;
                    return (
                      <li key={street.name} {...stylex.props(s.street)}>
                        <span {...stylex.props(s.streetName)}>{street.name}</span>
                        <StreetDots count={count} />
                        <span {...stylex.props(s.streetNote)}>{isOpen ? 'Open now' : \`\${NEEDED - count} to go\`}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section {...stylex.props(s.wrap, s.section, s.faq)}>
                <h2 {...stylex.props(s.h2)}>Before you lend</h2>
                <CollapsibleGroup type="single" defaultValue="cost" hasDividers density="spacious">
                  {QUESTIONS.map(({id, q, a}) => (
                    <Collapsible key={id} value={id} trigger={<span {...stylex.props(s.question)}>{q}</span>}>
                      <p {...stylex.props(s.answer)}>{a}</p>
                    </Collapsible>
                  ))}
                </CollapsibleGroup>
              </section>

              <footer {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.footer)}>
                  <span>Stoop, 14 Alder Street</span>
                  <Button variant="ghost" label={isIn ? 'See your place' : 'Join the line'} onClick={() => topRef.current?.scrollIntoView({behavior: 'smooth'})} />
                </div>
              </footer>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};