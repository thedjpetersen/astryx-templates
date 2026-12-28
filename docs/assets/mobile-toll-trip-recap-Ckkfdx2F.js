var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Gantry: a month of tolls you can check against the road.
 *
 * Frame: the map with the month's total and the picked trip drawn on it | a strip
 * of trips by date | that trip's tolls, hung as road signs in the order you drove
 * under them | dock.
 *
 * The signs are the bill. The gap between two signs is the time between them, so a
 * double charge gives itself away: same name, forty seconds apart. Each sign opens
 * the camera pictures. A disputed sign turns construction orange and its money
 * leaves the total at once.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, highway green for tolls, construction orange
 * for disputes. The map has a day and a night version.
 *
 * Fixture policy: eight fixed trips in June. No clock is read, no map is loaded.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CameraIcon, CheckIcon} from 'lucide-react';

// ============= DATA =============

type PlazaId = 'cedar' | 'harbor' | 'airport' | 'north' | 'lake';
type Plaza = {name: string; cents: number; x: number; y: number; side: 'above' | 'below' | 'beside'};

const HOME: [number, number] = [52, 232];

const PLAZAS: Record<PlazaId, Plaza> = {
  cedar: {name: 'Cedar Split', cents: 175, x: 118, y: 200, side: 'below'},
  harbor: {name: 'Harbor Tunnel', cents: 250, x: 204, y: 168, side: 'above'},
  airport: {name: 'Airport Spur', cents: 325, x: 322, y: 128, side: 'above'},
  north: {name: 'Northgate', cents: 200, x: 142, y: 124, side: 'beside'},
  lake: {name: 'Lakeview', cents: 225, x: 304, y: 232, side: 'below'},
};

/** \`at\` is seconds after midnight. */
type Crossing = {id: string; plaza: PlazaId; at: number};
type Trip = {id: string; day: number; weekday: string; name: string; crossings: Crossing[]};

const at = (hour: number, minute: number, second: number) => hour * 3600 + minute * 60 + second;

const TRIPS: Trip[] = [
  {
    id: 't1',
    day: 2,
    weekday: 'Tuesday',
    name: 'Early flight',
    crossings: [
      {id: 't1a', plaza: 'cedar', at: at(6, 12, 8)},
      {id: 't1b', plaza: 'harbor', at: at(6, 19, 40)},
      {id: 't1c', plaza: 'airport', at: at(6, 31, 2)},
    ],
  },
  {
    id: 't2',
    day: 5,
    weekday: 'Friday',
    name: 'Home from the airport',
    crossings: [
      {id: 't2a', plaza: 'airport', at: at(18, 4, 51)},
      {id: 't2b', plaza: 'harbor', at: at(18, 17, 10)},
      {id: 't2c', plaza: 'harbor', at: at(18, 17, 50)},
      {id: 't2d', plaza: 'cedar', at: at(18, 26, 33)},
    ],
  },
  {
    id: 't3',
    day: 9,
    weekday: 'Tuesday',
    name: 'Out to the lake',
    crossings: [
      {id: 't3a', plaza: 'cedar', at: at(9, 40, 5)},
      {id: 't3b', plaza: 'harbor', at: at(9, 48, 21)},
      {id: 't3c', plaza: 'lake', at: at(10, 2, 47)},
    ],
  },
  {
    id: 't4',
    day: 10,
    weekday: 'Wednesday',
    name: 'Back from the lake',
    crossings: [
      {id: 't4a', plaza: 'lake', at: at(16, 11, 9)},
      {id: 't4b', plaza: 'harbor', at: at(16, 26, 58)},
      {id: 't4c', plaza: 'cedar', at: at(16, 34, 12)},
    ],
  },
  {
    id: 't5',
    day: 13,
    weekday: 'Saturday',
    name: 'Northgate market',
    crossings: [
      {id: 't5a', plaza: 'cedar', at: at(8, 55, 30)},
      {id: 't5b', plaza: 'north', at: at(9, 6, 14)},
    ],
  },
  {
    id: 't6',
    day: 14,
    weekday: 'Sunday',
    name: 'Home from Northgate',
    crossings: [
      {id: 't6a', plaza: 'north', at: at(11, 30, 3)},
      {id: 't6b', plaza: 'cedar', at: at(11, 41, 26)},
      {id: 't6c', plaza: 'cedar', at: at(11, 41, 58)},
    ],
  },
  {
    id: 't7',
    day: 20,
    weekday: 'Saturday',
    name: 'Picking up Dad',
    crossings: [
      {id: 't7a', plaza: 'cedar', at: at(13, 2, 44)},
      {id: 't7b', plaza: 'harbor', at: at(13, 10, 31)},
      {id: 't7c', plaza: 'airport', at: at(13, 22, 19)},
    ],
  },
  {
    id: 't8',
    day: 27,
    weekday: 'Saturday',
    name: 'Lake again',
    crossings: [
      {id: 't8a', plaza: 'cedar', at: at(10, 15, 0)},
      {id: 't8b', plaza: 'harbor', at: at(10, 23, 37)},
      {id: 't8c', plaza: 'lake', at: at(10, 38, 5)},
    ],
  },
];

// ============= ARITHMETIC =============

function money(cents: number): string {
  return \`$\${Math.floor(cents / 100)}.\${String(cents % 100).padStart(2, '0')}\`;
}

function clock(seconds: number, hasSeconds = false): string {
  const hour = Math.floor(seconds / 3600);
  const minute = Math.floor(seconds / 60) % 60;
  const tail = hasSeconds ? \`:\${String(seconds % 60).padStart(2, '0')}\` : '';
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minute).padStart(2, '0')}\${tail} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function gap(seconds: number): string {
  return seconds < 60 ? \`\${seconds} seconds later\` : \`\${Math.round(seconds / 60)} minutes later\`;
}

/** Nobody can drive around and back through the same plaza in five minutes. */
function repeatOf(trip: Trip, index: number): Crossing | undefined {
  const before = trip.crossings[index - 1];
  const here = trip.crossings[index];
  return before != null && before.plaza === here.plaza && here.at - before.at < 300 ? before : undefined;
}

function openRepeatIn(trip: Trip, disputed: string[]): Crossing | undefined {
  return trip.crossings.find((each, index) => repeatOf(trip, index) != null && !disputed.includes(each.id));
}

function costOf(trip: Trip, disputed: string[]): number {
  return trip.crossings.reduce((all, each) => all + (disputed.includes(each.id) ? 0 : PLAZAS[each.plaza].cents), 0);
}

/** The road between two places. Everything west of the river meets at Cedar Split. */
function roadOf(trip: Trip): string {
  const stops = trip.crossings.filter((_, index) => repeatOf(trip, index) == null).map(each => PLAZAS[each.plaza]);
  const points: [number, number][] = stops.map(plaza => [plaza.x, plaza.y]);
  if (trip.crossings[0].plaza === 'cedar') points.unshift(HOME);
  else points.push(HOME);
  return \`M\${points.map(point => point.join(' ')).join('L')}\`;
}

// ============= MAP =============

const ROADS = 'M52 232L118 200L204 168L322 128L400 102M118 200L142 124L156 -10M204 168L304 232L400 262M-10 262L52 232';

function Car({x, y}: {x: number; y: number}) {
  return (
    <g {...stylex.props(s.car)} style={{transform: \`translate(\${x}px, \${y}px)\`}}>
      <circle r="17" fill="var(--color-text-primary)" />
      <g transform="translate(-10 -9)" fill="var(--canvas)">
        <path d="M3 8L5.200 2.600Q5.700 1.500 7 1.500H13Q14.300 1.500 14.800 2.600L17 8V15H3Z" />
        <path d="M5.600 7L6.900 3.600H13.100L14.400 7Z" fill="var(--color-text-primary)" />
        <rect x="3" y="14" width="3.500" height="3" rx="1" />
        <rect x="13.500" y="14" width="3.500" height="3" rx="1" />
      </g>
    </g>
  );
}

function RoadMap({trip, crossing, disputed, isDrawn}: {trip: Trip; crossing: Crossing; disputed: string[]; isDrawn: boolean}) {
  const here = PLAZAS[crossing.plaza];
  const used = new Set(trip.crossings.map(each => each.plaza));
  return (
    <svg viewBox="0 0 390 284" aria-hidden="true" {...stylex.props(s.map)}>
      <rect width="390" height="284" fill="var(--land)" />
      <path d="M0 0H250Q236 40 176 62T64 88T0 96Z" fill="var(--wood)" />
      <path d="M300 284Q290 262 318 250T390 236V284Z" fill="var(--wood)" />
      <path d="M262 -10Q236 40 226 88T196 170T150 226T128 294H196Q198 254 222 226T262 168T290 96T330 -10Z" fill="var(--water)" />
      <path d="M322 262Q300 270 308 284H372Q376 262 350 258Z" fill="var(--water)" />
      <g fill="var(--block)">
        <path d="M20 184H44V206H20ZM50 178H74V198H50ZM24 246H46V268H24ZM66 246H92V270H66Z" />
        <path d="M326 60H350V80H326ZM356 54H382V76H356ZM330 88H352V104H330Z" />
        <path d="M112 60H128V76H112ZM164 78H182V94H164ZM100 92H118V108H100Z" />
      </g>
      <path d="M344 160L378 148L381 154L347 167Z" fill="var(--runway)" />
      <path d={ROADS} fill="none" stroke="var(--road-edge)" strokeWidth="11" strokeLinejoin="round" />
      <path d={ROADS} fill="none" stroke="var(--road)" strokeWidth="7" strokeLinejoin="round" />
      <path key={trip.id} d={roadOf(trip)} pathLength="1" fill="none" stroke="var(--route)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(isDrawn && s.route)} />
      <g transform={\`translate(\${HOME[0]} \${HOME[1]})\`}>
        <circle r="13" fill="var(--canvas)" />
        <path d="M-7 0L0 -7L7 0V7H-7Z" fill="var(--color-text-primary)" />
      </g>
      {(Object.keys(PLAZAS) as PlazaId[]).map(id => {
        const plaza = PLAZAS[id];
        const isUsed = used.has(id);
        const count = trip.crossings.filter(each => each.plaza === id && !disputed.includes(each.id)).length;
        const x = plaza.x + (plaza.side === 'beside' ? 40 : 0);
        const y = plaza.y + {above: -37, below: 23, beside: -14}[plaza.side];
        return (
          <g key={id} opacity={isUsed ? 1 : 0.75}>
            <circle cx={plaza.x} cy={plaza.y} r={isUsed ? 7 : 5} fill="var(--canvas)" stroke={isUsed ? 'var(--route)' : 'var(--road-edge)'} strokeWidth="3" />
            {isUsed && id !== crossing.plaza && (
              <g>
                <rect x={x - 25} y={y + 2} width="50" height="24" rx="6" fill="var(--sign)" />
                <text x={x} y={y + 19} textAnchor="middle" {...stylex.props(s.mapText)}>
                  {money(plaza.cents * Math.max(1, count))}
                </text>
              </g>
            )}
          </g>
        );
      })}
      <Car x={here.x} y={here.y} />
    </svg>
  );
}

// ============= CAMERA =============

/** What the camera above the lane saw. The second picture is a little further on. */
function Photo({crossing, shift}: {crossing: Crossing; shift: number}) {
  return (
    <figure {...stylex.props(s.photo)}>
      <svg viewBox="0 0 170 150" aria-hidden="true" {...stylex.props(s.photoArt)}>
        <rect width="170" height="150" fill="#5C666E" />
        <path d="M0 0H170V34H0Z" fill="#8A969D" />
        <path d="M0 34H170V40H0Z" fill="#3E474D" />
        <path d="M30 40L-20 150M140 40L190 150" stroke="#F4F1E4" strokeWidth="4" strokeDasharray="22 12" />
        <g transform={\`translate(\${85 + shift} \${92 - Math.abs(shift) * 0.6}) scale(\${1 - Math.abs(shift) * 0.008})\`}>
          <ellipse cx="0" cy="45" rx="56" ry="7" fill="#2E363B" />
          <path d="M-40 2L-29 -28Q-27 -33 -20 -33H20Q27 -33 29 -28L40 2Z" fill="#B9402B" />
          <path d="M-32 0L-23 -24Q-22 -27 -18 -27H18Q22 -27 23 -24L32 0Z" fill="#263039" />
          <path d="M-20 -24L-26 -3H-16L-8 -24Z" fill="#FFFFFF" opacity="0.18" />
          <rect x="-50" y="0" width="100" height="36" rx="10" fill="#CE4A33" />
          <rect x="-50" y="22" width="100" height="14" rx="6" fill="#8E2C1C" />
          <rect x="-47" y="6" width="20" height="10" rx="4" fill="#FFB4A2" />
          <rect x="27" y="6" width="20" height="10" rx="4" fill="#FFB4A2" />
          <rect x="-42" y="34" width="16" height="12" rx="3" fill="#1C2226" />
          <rect x="26" y="34" width="16" height="12" rx="3" fill="#1C2226" />
          <rect x="-24" y="7" width="48" height="19" rx="3" fill="#FDFBF0" stroke="#1C2226" />
          <text y="20" textAnchor="middle" {...stylex.props(s.plate)}>
            7GNT471
          </text>
        </g>
      </svg>
      <figcaption {...stylex.props(shell.strong, shell.num)}>{clock(crossing.at, true)}</figcaption>
    </figure>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #10151A)',
  '--color-background-body': 'light-dark(#E6EBE8, #070A0C)',
  '--color-background-muted': 'light-dark(rgba(10,50,40,.07), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(10,50,40,.09), rgba(255,255,255,.14))',
  '--color-accent': 'light-dark(#0B6240, #74D3A6)',
  '--color-text-accent': 'light-dark(#0B6240, #74D3A6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04231A)',
  '--color-accent-muted': 'light-dark(#DCF0E6, #173528)',
  '--land': 'light-dark(#EFEBDD, #1B2329)',
  '--wood': 'light-dark(#D3E3C2, #1D3029)',
  '--water': 'light-dark(#ACD5EA, #14384F)',
  '--block': 'light-dark(#DFD8C4, #28323A)',
  '--runway': 'light-dark(#B9B5AA, #46525C)',
  '--road': 'light-dark(#FFFFFF, #46535E)',
  '--road-edge': 'light-dark(#C5BFAF, #2C363E)',
  '--route': 'light-dark(#0B7A4C, #3ED08E)',
  '--sign': 'light-dark(#0B6B42, #0E6E47)',
  '--post': 'light-dark(#A9B2B5, #4B5761)',
  '--works': 'light-dark(#F28C1E, #F09A3A)',
} as unknown as CSSProperties;

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '31px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const draw = stylex.keyframes({from: {strokeDashoffset: 1}, to: {strokeDashoffset: 0}});

const s = stylex.create({
  top: {position: 'relative'},
  map: {display: 'block', width: '100%', height: 'auto'},
  mapText: {fontSize: '14px', fontWeight: 700, fill: '#FFFFFF', fontVariantNumeric: 'tabular-nums'},
  route: {
    strokeDasharray: 1,
    animationName: draw,
    animationDuration: {default: '700ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'ease-out',
  },
  car: {
    transitionProperty: 'transform',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,.7,.2,1)',
  },
  total: {
    position: 'absolute',
    insetInlineStart: '12px',
    insetBlockStart: 'max(12px, env(safe-area-inset-top))',
    paddingInline: '14px',
    paddingBlock: '8px',
    borderRadius: '18px',
    backgroundColor: 'var(--canvas)',
    boxShadow: 'var(--shadow-med)',
  },
  sum: {
    display: 'block',
    fontSize: '32px',
    lineHeight: '37px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  strip: {
    display: 'flex',
    gap: '8px',
    paddingInline: '16px',
    paddingBlock: '14px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  date: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '64px',
    height: '62px',
    borderRadius: '16px',
    fontSize: '14px',
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
  },
  dateOn: {color: 'var(--color-on-accent)', backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}},
  dateDay: {fontSize: '20px', lineHeight: '24px', fontWeight: 700},
  flag: {
    position: 'absolute',
    insetInlineEnd: '-3px',
    insetBlockStart: '-3px',
    width: '16px',
    height: '16px',
    borderRadius: '8px',
    borderWidth: '3px',
    borderStyle: 'solid',
    borderColor: 'var(--canvas)',
    boxSizing: 'border-box',
    backgroundColor: 'var(--works)',
  },
  tripTop: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: '12px',
    paddingInline: '20px',
    paddingBlockStart: '16px',
    paddingBlockEnd: '12px',
  },
  signs: {position: 'relative', margin: 0, paddingInline: '20px', paddingBlockEnd: '30px', listStyleType: 'none'},
  posts: {
    position: 'absolute',
    insetInline: '46px',
    insetBlock: '0px',
    borderInlineWidth: '7px',
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--post)',
  },
  between: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '32px',
    fontSize: '14px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  tooSoon: {fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)'},
  sign: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    boxSizing: 'border-box',
    width: '100%',
    minHeight: '66px',
    paddingInline: '18px',
    borderRadius: '12px',
    color: '#FFFFFF',
    backgroundColor: 'var(--sign)',
    boxShadow: 'inset 0 0 0 3px var(--sign), inset 0 0 0 5px rgba(255,255,255,.9)',
    transitionProperty: 'background-color',
    transitionDuration: '200ms',
  },
  signWorks: {
    color: '#231403',
    backgroundColor: 'var(--works)',
    boxShadow: 'inset 0 0 0 3px var(--works), inset 0 0 0 5px #231403',
  },
  signName: {display: 'block', fontSize: '19px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.005em'},
  signTime: {display: 'block', fontSize: '15px', lineHeight: '19px', fontVariantNumeric: 'tabular-nums'},
  signPrice: {fontSize: '24px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  struck: {textDecorationLine: 'line-through', textDecorationThickness: '2.5px'},
  photos: {display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(0, 1fr)', gap: '10px'},
  photo: {display: 'flex', flexDirection: 'column', gap: '8px', margin: 0, textAlign: 'center'},
  photoArt: {display: 'block', width: '100%', maxHeight: '210px', borderRadius: '14px'},
  plate: {fontSize: '9.5px', fontWeight: 700, fill: '#1C2226'},
  dockText: {fontWeight: 600},
});

// ============= PAGE =============

export default function MobileTollTripRecap() {
  const [tripId, setTripId] = useState('t2');
  const [crossingId, setCrossingId] = useState('t2c');
  const [disputed, setDisputed] = useState<string[]>([]);
  const [isLooking, setIsLooking] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  /** The route draws itself when you pick a trip, not on arrival. */
  const [hasPicked, setHasPicked] = useState(false);

  const trip = TRIPS.find(each => each.id === tripId) ?? TRIPS[0];
  const index = Math.max(0, trip.crossings.findIndex(each => each.id === crossingId));
  const crossing = trip.crossings[index];
  const total = TRIPS.reduce((all, each) => all + costOf(each, disputed), 0);
  const held = TRIPS.reduce((all, each) => all + costOf(each, []), 0) - total;
  // A double charge on the trip you are looking at comes first, then any other.
  const openTrip = [trip, ...TRIPS].find(each => openRepeatIn(each, disputed) != null);
  const openRepeat = openTrip && openRepeatIn(openTrip, disputed);
  const repeat = repeatOf(trip, index) ?? (index + 1 < trip.crossings.length && repeatOf(trip, index + 1) ? trip.crossings[index + 1] : undefined);
  const pictures = repeat ? [crossing, repeat].sort((a, b) => a.at - b.at) : [crossing];
  const isDisputed = disputed.includes(crossing.id);
  const toggle = (id: string) =>
    setDisputed(list => (list.includes(id) ? list.filter(each => each !== id) : [...list, id]));

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.top)}>
            <RoadMap trip={trip} crossing={crossing} disputed={disputed} isDrawn={hasPicked} />
            <div {...stylex.props(s.total)}>
              <Heading level={1} xstyle={shell.strong}>
                June tolls
              </Heading>
              <span aria-live="polite" {...stylex.props(s.sum)}>
                {money(total)}
              </span>
              {held > 0 && <span {...stylex.props(shell.note)}>{money(held)} in dispute</span>}
            </div>
          </div>

          <div role="radiogroup" aria-label="Trips in June" {...stylex.props(s.strip)}>
            {TRIPS.map(each => {
              const isOn = each.id === trip.id;
              const hasOpen = openRepeatIn(each, disputed) != null;
              return (
                <button
                  key={each.id}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  aria-label={\`\${each.weekday}, June \${each.day}, \${each.name}, \${money(costOf(each, disputed))}\${hasOpen ? ', charged twice' : ''}\`}
                  onClick={() => {
                    setTripId(each.id);
                    setHasPicked(true);
                    setCrossingId(each.crossings[each.crossings.length - 1].id);
                  }}
                  {...stylex.props(shell.tap, s.date, isOn && s.dateOn)}>
                  <span {...stylex.props(s.dateDay)}>{each.day}</span>
                  {money(costOf(each, disputed))}
                  {hasOpen && <span {...stylex.props(s.flag)} />}
                </button>
              );
            })}
          </div>

          <div {...stylex.props(s.tripTop)}>
            <div>
              <Heading level={2} xstyle={shell.section}>
                {trip.name}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {trip.weekday}, June {trip.day}
              </p>
            </div>
            <span {...stylex.props(shell.section, shell.num)}>{money(costOf(trip, disputed))}</span>
          </div>

          <ol {...stylex.props(s.signs)}>
            <li aria-hidden="true" {...stylex.props(s.posts)} />
            {trip.crossings.map((each, i) => {
              const plaza = PLAZAS[each.plaza];
              const isWorks = disputed.includes(each.id);
              const before = trip.crossings[i - 1];
              return (
                <li key={each.id}>
                  {before && (
                    <span {...stylex.props(s.between, repeatOf(trip, i) != null && s.tooSoon)}>{gap(each.at - before.at)}</span>
                  )}
                  <button
                    type="button"
                    aria-label={\`\${plaza.name}, \${clock(each.at)}, \${money(plaza.cents)}\${isWorks ? ', in dispute' : ''}. See the picture\`}
                    onClick={() => {
                      setCrossingId(each.id);
                      setIsLooking(true);
                    }}
                    {...stylex.props(shell.tap, s.sign, isWorks && s.signWorks)}>
                    <span {...stylex.props(shell.grow)}>
                      <span {...stylex.props(s.signName)}>{plaza.name}</span>
                      <span {...stylex.props(s.signTime)}>{isWorks ? 'In dispute' : clock(each.at)}</span>
                    </span>
                    <Icon icon={CameraIcon} size="sm" color="inherit" />
                    <span {...stylex.props(s.signPrice, isWorks && s.struck)}>{money(plaza.cents)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </main>

        <footer {...stylex.props(shell.dock)}>
          {isPaid ? (
            <>
              <Icon icon={CheckIcon} size="md" />
              <span role="status" {...stylex.props(shell.body, shell.grow, s.dockText)}>
                Paid {money(total)} for June
              </span>
            </>
          ) : openTrip && openRepeat ? (
            <Button
              label={openTrip.id === trip.id ? \`Charged twice at \${PLAZAS[openRepeat.plaza].name}\` : \`Charged twice on June \${openTrip.day}\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setTripId(openTrip.id);
                setCrossingId(openRepeat.id);
                setIsLooking(true);
              }}
            />
          ) : (
            <Button label={\`Pay \${money(total)}\`} variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsPaid(true)} />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isLooking}
        onOpenChange={setIsLooking}
        label={\`\${PLAZAS[crossing.plaza].name} camera\`}
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {repeat ? 'Two charges, one car' : PLAZAS[crossing.plaza].name}
            </Heading>
            <p {...stylex.props(shell.body)}>
              {repeat
                ? \`\${PLAZAS[crossing.plaza].name} took your picture twice in \${pictures[1].at - pictures[0].at} seconds. You cannot have driven through it again that fast.\`
                : \`\${trip.weekday}, June \${trip.day}. \${money(PLAZAS[crossing.plaza].cents)} for one car, two axles.\`}
            </p>
          </div>
          <div {...stylex.props(s.photos)}>
            {pictures.map((each, i) => (
              <Photo key={each.id} crossing={each} shift={i === 0 ? 0 : -14} />
            ))}
          </div>
          <Button
            label={isDisputed ? 'Drop the dispute' : \`Take off \${money(PLAZAS[crossing.plaza].cents)}\`}
            variant={isDisputed || !repeat ? 'secondary' : 'primary'}
            width="100%"
            isDisabled={isPaid}
            xstyle={shell.cta}
            onClick={() => {
              toggle(crossing.id);
              setIsLooking(false);
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};