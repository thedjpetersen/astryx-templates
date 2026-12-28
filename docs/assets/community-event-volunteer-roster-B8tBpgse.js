var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Community Event Volunteer Roster: festival day, seen as stations and hours.
 *
 * Frame: LayoutHeader (mark, event, text everyone late) | LayoutContent: people
 * needed by the half hour, then one row per station with its shifts drawn to
 * scale and every seat shown as a face | LayoutPanel end 384: the chosen shift.
 *
 * A seat is one person: here, on the way, late, or open. Checking someone in,
 * marking a no-show, or getting a yes from a stand-in changes the seat, the
 * station bar, the hourly chart and the header together.
 *
 * Responsive contract:
 * - >=1100px: chart and shift side by side.
 * - <1100px: tapping a shift opens it as its own page, with Back.
 * - <640px: station names sit above their rows and shifts show a count.
 *
 * Container policy: rows on an hour grid; only shifts are boxes.
 *
 * Color policy: tokens plus river teal. Orange is only for a missing person,
 * and always comes with an empty seat, a glyph or words.
 *
 * Fixture policy: fixed people, frozen at 10:40 AM; replies are scripted.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ArrowLeftIcon, MessageCircleIcon} from 'lucide-react';

// ============= PEOPLE =============

type Skill = 'first aid' | 'driving' | 'food safety';

interface Person {
  id: string;
  name: string;
  skills: Skill[];
  /** Hours of the day they said they could help. */
  free: [number, number];
  /** What they answer to a text, or null when they don't. */
  reply: string | null;
  /** Whether that answer is a yes. */
  isYes: boolean;
}

function person(id: string, name: string, free: [number, number], skills: Skill[] = [], reply: string | null = 'Yes! On my way.', isYes = true): Person {
  return {id, name, skills, free, reply, isYes};
}

const PEOPLE: Person[] = [
  person('ana', 'Ana Beltrán', [8, 14]),
  person('theo', 'Theo Marsh', [8, 16], [], 'Bus is stuck, there by 11.'),
  person('priya', 'Priya Nair', [8, 20], ['first aid']),
  person('sam', 'Sam Whitlock', [8, 12]),
  person('renata', 'Renata Cruz', [8, 16], ['driving']),
  person('owen', 'Owen Faulkner', [8, 20], ['driving']),
  person('mei', 'Mei Tanaka', [9, 18], ['first aid']),
  person('ibrahim', 'Ibrahim Diallo', [10, 20]),
  person('joy', 'Joy Adeyemi', [10, 16], [], null, false),
  person('luca', 'Luca Romano', [10, 16]),
  person('nora', 'Nora Lindqvist', [9, 14]),
  person('dev', 'Dev Chaudhary', [9, 20], [], 'Parking now, 5 minutes.'),
  person('hank', 'Hank Osei', [8, 15], ['driving']),
  person('wren', 'Wren Castillo', [11, 20]),
  person('fatima', 'Fatima Zahra', [11, 20]),
  person('gus', 'Gus Pereira', [11, 20]),
  person('lily', 'Lily Park', [11, 16]),
  person('marco', 'Marco Bellini', [12, 20]),
  person('edith', 'Edith Romero', [12, 17]),
  person('kai', 'Kai Nakamura', [12, 20]),
  person('tess', 'Tess Oduya', [12, 20]),
  person('jonah', 'Jonah Weiss', [13, 20], ['first aid']),
  person('amara', 'Amara Singh', [13, 20], ['first aid']),
  person('ruth', 'Ruth Campbell', [13, 18]),
  person('pablo', 'Pablo Reyes', [14, 20], ['driving']),
  person('ingrid', 'Ingrid Moe', [15, 20]),
  person('cole', 'Cole Barnett', [15, 20], ['driving']),
  person('yara', 'Yara Haddad', [15, 20]),
  person('felix', 'Felix Braun', [16, 20]),
  person('dana', 'Dana Kowalski', [16, 20]),
  person('omar', 'Omar Farouk', [9, 17], [], 'Sure, I’m by the river already.'),
  person('bea', 'Bea Thornton', [10, 18], [], 'Sorry, I’m with my kids until 1.', false),
  person('stan', 'Stan Novak', [8, 20], ['driving'], 'Yes, give me 15 minutes.'),
  person('lucia', 'Lucía Fuentes', [9, 20], ['first aid'], 'Yes, heading over.'),
  person('grace', 'Grace Liu', [10, 20], [], 'Happy to help!'),
  person('miles', 'Miles Avery', [12, 20], ['first aid'], 'Yes, see you there.'),
  person('nils', 'Nils Eriksen', [14, 20]),
  person('sofia', 'Sofia Marchetti', [14, 20]),
];

const byId = new Map(PEOPLE.map(one => [one.id, one]));

// ============= SHIFTS =============

const NOW = 10 + 40 / 60;
const OPEN = 8;
const CLOSE = 20;

type State = 'here' | 'coming' | 'late' | 'texted' | 'onway';

interface Seat {
  who: string | null;
  state: State;
}

interface Shift {
  id: string;
  from: number;
  to: number;
  seats: Seat[];
}

interface Station {
  id: string;
  name: string;
  spot: string;
  skill?: Skill;
  shifts: Shift[];
}

/** "ana+" is here, "theo!" is late, "wren" is coming and "" is an open seat. */
function shift(id: string, from: number, to: number, crew: string[]): Shift {
  return {
    id,
    from,
    to,
    seats: crew.map(word => {
      const who = word.replace(/[+!]/, '') || null;
      return {who, state: word.endsWith('+') ? 'here' : word.endsWith('!') ? 'late' : 'coming'};
    }),
  };
}

const STATIONS: Station[] = [
  {
    id: 'gate',
    name: 'Front gate',
    spot: 'Alder Street arch',
    shifts: [shift('gate-1', 8, 12, ['ana+', 'sam+', 'theo!', '']), shift('gate-2', 12, 16, ['marco', 'edith', 'kai', 'tess']), shift('gate-3', 16, 20, ['felix', 'dana', ''])],
  },
  {
    id: 'aid',
    name: 'First aid',
    spot: 'White tent by the bridge',
    skill: 'first aid',
    shifts: [shift('aid-1', 9, 14, ['priya+', 'mei+']), shift('aid-2', 14, 20, ['jonah', 'amara'])],
  },
  {
    id: 'kids',
    name: 'Craft tent',
    spot: 'Under the big oak',
    shifts: [shift('kids-1', 10, 13, ['ibrahim+', 'joy!', 'luca+']), shift('kids-2', 13, 16, ['ruth', 'lily', ''])],
  },
  {
    id: 'water',
    name: 'Water and shade',
    spot: 'South lawn',
    shifts: [shift('water-1', 9, 13, ['nora+', 'dev!']), shift('water-2', 13, 17, ['ibrahim', 'omar', ''])],
  },
  {
    id: 'stage',
    name: 'River stage',
    spot: 'Band entrance, west side',
    shifts: [shift('stage-1', 11, 15, ['wren', '', 'gus', 'fatima']), shift('stage-2', 15, 20, ['ingrid', 'yara', 'nils', 'sofia', ''])],
  },
  {
    id: 'parking',
    name: 'Parking',
    spot: 'Mill Road field',
    skill: 'driving',
    shifts: [shift('parking-1', 8, 12, ['renata+', 'owen+', 'hank+']), shift('parking-2', 12, 16, ['owen', 'hank']), shift('parking-3', 16, 20, ['pablo', 'cole'])],
  },
  {
    id: 'bins',
    name: 'Recycling',
    spot: 'Behind the food trucks',
    shifts: [shift('bins-1', 12, 16, ['dev', '']), shift('bins-2', 16, 20, ['kai', 'marco', 'tess'])],
  },
];

const isRunning = (one: Shift) => one.from <= NOW && one.to > NOW;

/** People who will be at their post, as far as anyone knows. */
function covered(one: Shift): number {
  return one.seats.filter(seat => seat.who && (seat.state === 'here' || seat.state === 'coming' || seat.state === 'onway')).length;
}

function hour(at: number): string {
  const whole = Math.floor(at);
  if (whole === 12 && at === 12) return 'noon';
  return \`\${whole > 12 ? whole - 12 : whole}\${at > whole ? \`:\${Math.round((at - whole) * 60)}\` : ''} \${whole < 12 ? 'AM' : 'PM'}\`;
}

function span(one: Shift): string {
  return \`\${hour(one.from)} to \${hour(one.to)}\`;
}

function firstName(name: string): string {
  return name.split(' ')[0];
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0B6670, #6FD0D8)',
  '--color-text-accent': 'light-dark(#0B6670, #6FD0D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06292D)',
  '--color-accent-muted': 'light-dark(#E2F1F2, #16343A)',
  '--color-background-body': 'light-dark(#FFFFFF, #101516)',
  '--color-background-surface': 'light-dark(#FFFFFF, #101516)',
  '--color-text-secondary': 'light-dark(#566366, #A1AEB1)',
  '--fest-grid': 'light-dark(#E6ECED, #1E2729)',
  '--fest-block': 'light-dark(#E9F4F5, #172C31)',
  '--fest-block-line': 'light-dark(#A9D0D4, #2F5960)',
  '--fest-past': 'light-dark(rgba(86, 99, 102, 0.07), rgba(161, 174, 177, 0.06))',
  '--fest-gap': 'light-dark(#C2410C, #FF9D6B)',
  '--fest-gap-wash': 'light-dark(#FFF1E8, #3A2115)',
  '--fest-here': 'light-dark(#157347, #62D495)',
  '--fest-sun': 'light-dark(#FFC93C, #FFC93C)',
  '--fest-seat': 'light-dark(#FFFFFF, #101516)',
} as CSSProperties;

const STACKED = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 639px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  headerWords: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  fixed: {flexShrink: 0},
  gapText: {color: 'var(--fest-gap)'},
  hereText: {color: 'var(--fest-here)'},

  // ---- chart ----
  board: {position: 'relative', display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box', paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: {default: 24, [PHONE]: 16}, paddingBlockEnd: 20},
  line: {display: 'grid', gridTemplateColumns: {default: '148px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  hours: {position: 'sticky', insetBlockStart: 0, zIndex: 4, backgroundColor: 'var(--color-background-body)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  hoursTrack: {position: 'relative', height: 34},
  hourMark: {position: 'absolute', insetBlockStart: 9, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  hourAt: (left: string) => ({insetInlineStart: left}),
  odd: {display: {default: 'inline', [PHONE]: 'none'}},
  hourMiddle: {transform: 'translateX(-50%)'},
  hourLast: {transform: 'translateX(-100%)'},
  nowTag: {position: 'absolute', insetBlockStart: 6, transform: 'translateX(-50%)', paddingInline: 8, paddingBlock: 2, borderRadius: 6, backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)', fontSize: 13, lineHeight: '19px', fontWeight: 600, whiteSpace: 'nowrap'},
  rows: {position: 'relative', flexGrow: 1, display: 'flex', flexDirection: 'column'},
  under: {position: 'absolute', insetBlock: 0, insetInlineStart: {default: 148, [PHONE]: 0}, insetInlineEnd: 0, pointerEvents: 'none'},
  gridLine: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--fest-grid)'},
  past: {display: {default: 'block', [PHONE]: 'none'}, position: 'absolute', insetBlock: 0, insetInlineStart: 0, backgroundColor: 'var(--fest-past)'},
  pastWidth: (width: string) => ({width}),
  nowLine: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)'},
  need: {position: 'relative', paddingBlockStart: 14, paddingBlockEnd: 10, alignItems: 'end'},
  needWords: {position: 'relative', zIndex: 1, backgroundColor: 'var(--color-background-body)', paddingBlockEnd: {default: 2, [PHONE]: 8}},
  needBig: {display: 'block', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.015em'},
  needChart: {display: 'block', width: '100%', height: 64},
  station: {position: 'relative', flexGrow: 1, alignItems: 'center', minHeight: {default: 74, [PHONE]: 80}, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingBlock: {default: 0, [PHONE]: 8}},
  stationWords: {position: 'relative', zIndex: 1, backgroundColor: 'var(--color-background-body)', minWidth: 0, paddingInlineEnd: 12},
  stationName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  stationNote: {display: {default: 'block', [PHONE]: 'none'}, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  track: {position: 'relative', height: {default: 56, [PHONE]: 40}, marginBlockStart: {default: 0, [PHONE]: 4}},
  shift: {
    position: 'absolute',
    insetBlock: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: {default: 'space-between', [PHONE]: 'center'},
    gap: 4,
    boxSizing: 'border-box',
    paddingInline: {default: 10, [PHONE]: 4},
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--fest-block-line)',
    borderRadius: 10,
    backgroundColor: 'var(--fest-block)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    boxShadow: {default: 'none', ':hover': 'var(--shadow-med)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  shiftAt: (left: string, width: string) => ({insetInlineStart: left, width}),
  shiftShort: {borderColor: 'var(--fest-gap)', backgroundColor: 'var(--fest-gap-wash)'},
  shiftOn: {borderColor: 'var(--color-accent)', boxShadow: '0 0 0 1.5px var(--color-accent)', zIndex: 2},
  shiftOnShort: {borderColor: 'var(--fest-gap)', boxShadow: '0 0 0 1.5px var(--fest-gap)'},
  faces: {display: {default: 'flex', [PHONE]: 'none'}, gap: 4, minWidth: 0},
  count: {fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', color: 'var(--color-text-secondary)'},

  // ---- seat ----
  seat: {position: 'relative', display: 'block', flexShrink: 0},
  seatBadge: {position: 'absolute', insetInlineEnd: -3, insetBlockEnd: -3},

  // ---- shift page ----
  side: {width: '100%', maxWidth: 640, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 20},
  back: {marginBlockStart: -8, marginBlockEnd: 8, marginInlineStart: -8},
  sideTitle: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  bar: {display: 'flex', gap: 4, marginBlockStart: 14, marginBlockEnd: 8},
  barSeat: {flexGrow: 1, height: 8, borderRadius: 4, boxSizing: 'border-box', backgroundColor: 'var(--color-accent)', transitionProperty: 'background-color', transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  barGap: {backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--fest-gap)'},
  list: {margin: 0, marginBlockStart: 6, padding: 0, listStyle: 'none'},
  row: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingBlock: 11},
  rowFirst: {borderTopWidth: 0},
  rowLine: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 40},
  name: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  sub: {display: 'block', fontSize: 14, lineHeight: '19px', color: 'var(--color-text-secondary)'},
  acts: {display: 'flex', gap: 6},
  bubble: {display: 'inline-block', marginInlineStart: 48, marginBlockStart: 8, paddingInline: 12, paddingBlock: 7, borderRadius: 14, borderEndStartRadius: 4, backgroundColor: 'var(--color-background-muted)', fontSize: 14, lineHeight: '20px'},
  sectionTitle: {marginBlockStart: 22, fontSize: 16, lineHeight: '22px'},
  allSet: {margin: 0, marginBlockStart: 18, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="#0B6670" />
      <circle cx="14" cy="12.500" r="4.800" fill="#FFC93C" />
      <path d="M14 3.800v1.800M5.600 12.500h1.800M20.600 12.500h1.800M8 6.500l1.300 1.300M20 6.500l-1.300 1.300" stroke="#FFC93C" strokeWidth="1.700" strokeLinecap="round" />
      <path d="M3 18.200c2.200-1.600 4.400-1.600 6.600 0s4.400 1.600 6.600 0 4.400-1.600 8.800 0V20a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill="#FFFFFF" />
      <path d="M6 23.200c1.800-1.200 3.600-1.200 5.400 0s3.600 1.200 5.400 0 3.600-1.200 5.200 0" fill="none" stroke="#0B6670" strokeWidth="1.600" strokeLinecap="round" />
    </svg>
  );
}

const SKIN = ['#F2C9A5', '#C98F63', '#8D5A3B', '#E8B48A', '#6B4229', '#F6D7BD'];
const HAIR = ['#2B1D17', '#5B3A22', '#1B1B1F', '#A8622B', '#D9A441', '#7A7F85'];
const SHIRT = ['#F28B50', '#3D8FB5', '#E0607E', '#5D9B6A', '#8B7BC8', '#D9A21B'];
const BACK = ['#DCEFF1', '#FCE6D6', '#E9E3F7', '#DDF0E1', '#FBE1E7', '#FFF0C9'];

/** Skin, hair color and hair shape for each drawn face. */
const LOOKS: Record<string, string> = {
  ana: '313', theo: '000', priya: '101', sam: '532', renata: '311', owen: '030', mei: '521', ibrahim: '222', joy: '423', luca: '310',
  nora: '541', dev: '120', hank: '422', wren: '113', fatima: '311', gus: '312', lily: '523', marco: '010', edith: '351', kai: '520',
  tess: '221', jonah: '030', amara: '101', ruth: '053', pablo: '110', ingrid: '541', cole: '532', yara: '313', felix: '000', dana: '031',
  omar: '122', bea: '511', stan: '052', lucia: '321', grace: '521', miles: '422', nils: '540', sofia: '013',
};

function Face({who, size}: {who: string; size: number}) {
  const n = PEOPLE.findIndex(one => one.id === who);
  const [skin, hairColor, style] = [...LOOKS[who]].map(Number);
  const hair = HAIR[hairColor];
  const clip = \`face-\${who}-\${size}\`;
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{display: 'block', borderRadius: '50%'}}>
      <clipPath id={clip}>
        <circle cx="18" cy="18" r="18" />
      </clipPath>
      <g clipPath={\`url(#\${clip})\`}>
        <rect width="36" height="36" fill={BACK[(n * 7 + 2) % 6]} />
        {style === 1 && <path d="M9 30V16a9 9 0 0 1 18 0v14z" fill={hair} />}
        {style === 3 && <circle cx="18" cy="7" r="4" fill={hair} />}
        <path d="M5 38c0-8 5.500-11 13-11s13 3 13 11z" fill={SHIRT[(n * 5 + 2) % 6]} />
        <rect x="15" y="21" width="6" height="8" rx="3" fill={SKIN[skin]} />
        <circle cx="18" cy="17" r="7" fill={SKIN[skin]} />
        <path d={style === 2 ? 'M10.500 17a7.500 7.500 0 0 1 15 0c-1-4-3-5-7.500-5s-6.500 1-7.500 5z' : 'M10.600 17c-.600-6 3-9 7.400-9s8 3 7.400 9c-1.400-3-3-4.600-6-4.600-2 1.400-6 1.600-8.800 4.600z'} fill={hair} />
      </g>
    </svg>
  );
}

function SeatFace({seat, size, isUrgent}: {seat: Seat; size: number; isUrgent: boolean}) {
  if (!seat.who) {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" role="img" aria-label="Open seat" style={{flexShrink: 0}}>
        <circle cx="14" cy="14" r="12.750" fill="var(--fest-seat)" stroke={isUrgent ? 'var(--fest-gap)' : 'var(--color-text-secondary)'} strokeWidth="1.600" strokeDasharray="4 3.300" />
      </svg>
    );
  }
  const isMissing = seat.state === 'late' || seat.state === 'texted';
  return (
    <span {...stylex.props(s.seat)}>
      <span style={{display: 'block', opacity: isMissing ? 0.45 : 1}}>
        <Face who={seat.who} size={size} />
      </span>
      {(seat.state === 'here' || isMissing) && (
        <svg width="13" height="13" viewBox="0 0 13 13" {...stylex.props(s.seatBadge)} role="img" aria-label={isMissing ? 'Late' : 'Here'}>
          <circle cx="6.500" cy="6.500" r="6.500" fill="var(--fest-seat)" />
          <circle cx="6.500" cy="6.500" r="5.300" fill={isMissing ? 'var(--fest-gap)' : 'var(--fest-here)'} />
          <path d={isMissing ? 'M6.500 3.800v3M6.500 9v.100' : 'M4.200 6.700l1.600 1.600 3-3.300'} fill="none" stroke="var(--fest-seat)" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

const place = (at: number) => \`\${((at - OPEN) / (CLOSE - OPEN)) * 100}%\`;

/** Seats wanted each half hour, filled with the ones that have somebody. */
function NeedChart({stations}: {stations: Station[]}) {
  const slots = Array.from({length: (CLOSE - OPEN) * 2}, (_, i) => OPEN + i / 2);
  const all = stations.flatMap(station => station.shifts);
  const counts = slots.map(at => {
    const running = all.filter(one => one.from <= at && one.to > at);
    return {at, need: running.reduce((sum, one) => sum + one.seats.length, 0), have: running.reduce((sum, one) => sum + covered(one), 0)};
  });
  const most = 24;
  return (
    <svg viewBox="0 0 240 64" preserveAspectRatio="none" {...stylex.props(s.needChart)} role="img" aria-label="Seats filled and seats needed through the day">
      {counts.map(({at, need, have}, i) => {
        const x = i * 10 + 0.6;
        const tall = (need / most) * 62;
        const full = (have / most) * 62;
        return (
          <g key={at}>
            {need > have && <rect x={x} y={64 - tall} width="8.800" height={tall - full - 1.5} fill="var(--fest-gap)" opacity={at <= NOW && at + 0.5 > NOW ? 1 : 0.55} />}
            <rect x={x} y={64 - full} width="8.800" height={full} fill="var(--color-accent)" opacity={at + 0.5 <= NOW ? 0.4 : 0.9} />
          </g>
        );
      })}
    </svg>
  );
}

interface BoardProps {
  stations: Station[];
  selectedId: string;
  onSelect: (id: string) => void;
}

function Board({stations, selectedId, onSelect}: BoardProps) {
  const hours = Array.from({length: 7}, (_, i) => OPEN + i * 2);
  const running = stations.flatMap(station => station.shifts).filter(isRunning);
  const need = running.reduce((sum, one) => sum + one.seats.length, 0);
  const have = running.reduce((sum, one) => sum + covered(one), 0);
  return (
    <div {...stylex.props(s.board)}>
      <div {...stylex.props(s.line, s.hours)}>
        <span {...stylex.props(s.odd)} />
        <div {...stylex.props(s.hoursTrack)}>
          {hours.map((at, i) => at !== 10 && (
            <span key={at} {...stylex.props(s.hourMark, s.hourAt(place(at)), i > 0 && s.hourMiddle, i === hours.length - 1 && s.hourLast, at === 12 && s.odd)}>
              {hour(at)}
            </span>
          ))}
          <span {...stylex.props(s.nowTag, s.hourAt(place(NOW)))}>10:40</span>
        </div>
      </div>
      <div {...stylex.props(s.rows)}>
        <div {...stylex.props(s.under)} aria-hidden="true">
          <span {...stylex.props(s.past, s.pastWidth(place(NOW)))} />
          {hours.map(at => (
            <span key={at} {...stylex.props(s.gridLine, s.hourAt(place(at)))} />
          ))}
          <span {...stylex.props(s.nowLine, s.hourAt(place(NOW)))} />
        </div>
        <div {...stylex.props(s.line, s.need)}>
          <span {...stylex.props(s.needWords)} aria-live="polite">
            <span {...stylex.props(s.needBig)}>
              {have} of {need}
            </span>
            <span {...stylex.props(s.note)}>seats filled now</span>
          </span>
          <NeedChart stations={stations} />
        </div>
        {stations.map(station => (
          <div key={station.id} {...stylex.props(s.line, s.station)} role="group" aria-label={station.name}>
            <span {...stylex.props(s.stationWords)}>
              <span {...stylex.props(s.stationName)}>{station.name}</span>
              <span {...stylex.props(s.stationNote)}>{station.spot}</span>
            </span>
            <div {...stylex.props(s.track)}>
              {station.shifts.map(one => {
                const have = covered(one);
                const isShort = have < one.seats.length;
                const isUrgent = isShort && isRunning(one);
                const isOn = one.id === selectedId;
                return (
                  <button
                    key={one.id}
                    type="button"
                    aria-pressed={isOn}
                    aria-label={\`\${station.name}, \${span(one)}, \${have} of \${one.seats.length} filled\`}
                    onClick={() => onSelect(one.id)}
                    {...stylex.props(s.shift, s.shiftAt(\`calc(\${place(one.from)} + 2px)\`, \`calc(\${((one.to - one.from) / (CLOSE - OPEN)) * 100}% - 4px)\`), isUrgent && s.shiftShort, isOn && s.shiftOn, isOn && isUrgent && s.shiftOnShort)}>
                    <span {...stylex.props(s.faces)}>
                      {one.seats.map((seat, i) => (
                        <SeatFace key={i} seat={seat} size={28} isUrgent={isUrgent} />
                      ))}
                    </span>
                    <span {...stylex.props(s.count, isUrgent && s.gapText)}>
                      {have}/{one.seats.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const STATE_WORDS: Record<State, string> = {here: 'Here', coming: 'Coming', late: 'Not here yet', texted: 'Texted, no answer yet', onway: 'On the way'};

interface ShiftViewProps {
  station: Station;
  shift: Shift;
  stations: Station[];
  asked: Record<string, 'waiting' | 'yes' | 'no'>;
  replies: Record<string, string>;
  onBack?: () => void;
  onState: (index: number, seat: Seat) => void;
  onText: (who: string) => void;
  onAsk: (who: string) => void;
}

function ShiftView({station, shift: one, stations, asked, replies, onBack, onState, onText, onAsk}: ShiftViewProps) {
  const have = covered(one);
  const open = one.seats.filter(seat => !seat.who).length;
  const isNow = isRunning(one);
  const start = Math.max(one.from, NOW);
  const busy = new Set(stations.flatMap(other => other.shifts.filter(two => two.from < one.to && two.to > start).flatMap(two => two.seats.map(seat => seat.who))));
  const standIns = PEOPLE.filter(who => !busy.has(who.id) && who.free[0] <= start && who.free[1] >= one.to && (!station.skill || who.skills.includes(station.skill)));

  return (
    <div {...stylex.props(s.side)}>
      {onBack && (
        <div {...stylex.props(s.back)}>
          <Button label="All stations" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} />
        </div>
      )}
      <Heading level={2} xstyle={s.sideTitle}>
        {station.name}
      </Heading>
      <span {...stylex.props(s.note)}>
        {span(one)}, {station.spot}
      </span>
      <div {...stylex.props(s.bar)} aria-hidden="true">
        {one.seats.map((_, i) => (
          <span key={i} {...stylex.props(s.barSeat, i >= have && s.barGap)} />
        ))}
      </div>
      <span {...stylex.props(s.note)} aria-live="polite">
        {have} of {one.seats.length} filled{station.skill ? \`, everyone needs \${station.skill} training\` : ''}
      </span>

      <ul {...stylex.props(s.list)}>
        {one.seats.map((seat, i) => {
          const who = seat.who ? byId.get(seat.who)! : null;
          const isMissing = seat.state === 'late' || seat.state === 'texted';
          return (
            <li key={\`\${i}-\${seat.who}\`} {...stylex.props(s.row, i === 0 && s.rowFirst)}>
              <div {...stylex.props(s.rowLine)}>
                <SeatFace seat={seat} size={36} isUrgent={isNow} />
                <span>
                  <span {...stylex.props(s.name)}>{who ? who.name : 'Open seat'}</span>
                  <span {...stylex.props(s.sub, who !== null && isMissing && s.gapText, seat.state === 'here' && s.hereText)}>{who ? STATE_WORDS[seat.state] : 'Ask someone below'}</span>
                </span>
                {who && isNow && seat.state !== 'here' && (
                  <span {...stylex.props(s.acts)}>
                    {seat.state === 'late' && <Button label={\`Text \${who.name}\`} variant="secondary" size="sm" onClick={() => onText(who.id)} children="Text" />}
                    {seat.state === 'texted' && <Button label={\`Mark \${who.name} a no-show\`} variant="secondary" size="sm" onClick={() => onState(i, {who: null, state: 'coming'})} children="No-show" />}
                    <Button label={\`Check in \${who.name}\`} variant="secondary" size="sm" onClick={() => onState(i, {...seat, state: 'here'})} children="Check in" />
                  </span>
                )}
                {who && seat.state === 'here' && <Button label={\`Undo check-in for \${who.name}\`} variant="ghost" size="sm" onClick={() => onState(i, {...seat, state: 'late'})} children="Undo" />}
              </div>
              {who && replies[who.id] && <span {...stylex.props(s.bubble)}>{replies[who.id]}</span>}
            </li>
          );
        })}
      </ul>

      {open > 0 && (
        <>
          <Heading level={3} xstyle={s.sectionTitle}>
            Free to fill in
          </Heading>
          {standIns.length === 0 && <p {...stylex.props(s.allSet)}>Nobody is free for these hours.</p>}
          <ul {...stylex.props(s.list)}>
            {standIns.map((who, i) => {
              const answer = asked[who.id];
              return (
                <li key={who.id} {...stylex.props(s.row, i === 0 && s.rowFirst)}>
                  <div {...stylex.props(s.rowLine)}>
                    <Face who={who.id} size={36} />
                    <span>
                      <span {...stylex.props(s.name)}>{who.name}</span>
                      <span {...stylex.props(s.sub)}>
                        Free until {hour(who.free[1])}
                      </span>
                    </span>
                    {answer === 'no' ? (
                      <span {...stylex.props(s.sub)}>Can’t</span>
                    ) : (
                      <Button label={\`Ask \${who.name}\`} variant="secondary" size="sm" isLoading={answer === 'waiting'} icon={<Icon icon={MessageCircleIcon} size="xsm" />} onClick={() => onAsk(who.id)} children="Ask" />
                    )}
                  </div>
                  {answer === 'no' && <span {...stylex.props(s.bubble)}>{who.reply}</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function CommunityEventVolunteerRoster() {
  const isWide = !useMediaQuery(STACKED.replace('@media ', ''));
  const [stations, setStations] = useState(STATIONS);
  const [selectedId, setSelectedId] = useState('gate-1');
  const [isOpen, setIsOpen] = useState(false);
  const [asked, setAsked] = useState<Record<string, 'waiting' | 'yes' | 'no'>>({});
  const [replies, setReplies] = useState<Record<string, string>>({});

  const station = stations.find(one => one.shifts.some(two => two.id === selectedId))!;
  const current = station.shifts.find(one => one.id === selectedId)!;
  const running = useMemo(() => stations.flatMap(one => one.shifts).filter(isRunning), [stations]);
  const late = running.flatMap(one => one.seats).filter(seat => seat.who && seat.state === 'late');
  const missing = running.reduce((sum, one) => sum + one.seats.length - covered(one), 0);

  const editSeats = (shiftId: string, edit: (seats: Seat[]) => Seat[]) => {
    setStations(list => list.map(one => ({...one, shifts: one.shifts.map(two => (two.id === shiftId ? {...two, seats: edit(two.seats)} : two))})));
  };
  /** Changes one person's seat in whichever running shift they hold. */
  const setPerson = (who: string, from: State, to: State) => {
    setStations(list => list.map(one => ({...one, shifts: one.shifts.map(two => (isRunning(two) ? {...two, seats: two.seats.map(seat => (seat.who === who && seat.state === from ? {...seat, state: to} : seat))} : two))})));
  };
  const text = (who: string) => {
    setPerson(who, 'late', 'texted');
    const {reply} = byId.get(who)!;
    if (!reply) return;
    window.setTimeout(() => {
      setReplies(all => ({...all, [who]: reply}));
      setPerson(who, 'texted', 'onway');
    }, 900);
  };
  const ask = (who: string) => {
    const shiftId = selectedId;
    const {isYes, reply} = byId.get(who)!;
    setAsked(all => ({...all, [who]: 'waiting'}));
    window.setTimeout(() => {
      setAsked(all => ({...all, [who]: isYes ? 'yes' : 'no'}));
      if (!isYes) return;
      setReplies(all => ({...all, [who]: reply!}));
      editSeats(shiftId, seats => {
        const at = seats.findIndex(seat => !seat.who);
        return seats.map((seat, i) => (i === at ? {who, state: current.from <= NOW ? 'onway' : 'coming'} : seat));
      });
    }, 900);
  };

  const view = (
    <ShiftView
      key={selectedId}
      station={station}
      shift={current}
      stations={stations}
      asked={asked}
      replies={replies}
      onBack={isWide ? undefined : () => setIsOpen(false)}
      onState={(index, seat) => editSeats(selectedId, seats => seats.map((one, i) => (i === index ? seat : one)))}
      onText={text}
      onAsk={ask}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Logo />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  Alder Creek River Fest
                </Heading>
                <span {...stylex.props(s.note, missing > 0 && s.gapText)} aria-live="polite">
                  {missing > 0 ? \`\${missing} \${missing === 1 ? 'person' : 'people'} short right now\` : 'Every station is covered'}
                </span>
              </div>
              {late.length > 0 ? (
                <span {...stylex.props(s.fixed)}>
                  <Button label={\`Text everyone late, \${late.length} people\`} variant="primary" icon={<Icon icon={MessageCircleIcon} size="sm" />} onClick={() => late.forEach(seat => text(seat.who!))}>
                    {\`Text \${late.length === 1 ? firstName(byId.get(late[0].who!)!.name) : \`\${late.length} late\`}\`}
                  </Button>
                </span>
              ) : null}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Stations">
            {!isWide && isOpen ? (
              view
            ) : (
              <Board
                stations={stations}
                selectedId={isWide ? selectedId : ''}
                onSelect={id => {
                  setSelectedId(id);
                  setIsOpen(true);
                }}
              />
            )}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={384} padding={0} label="Shift">
              {view}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};