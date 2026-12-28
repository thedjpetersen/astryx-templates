var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tetherline, Luggage Scan Trail: where your bags are, and how far behind you.
 *
 * Frame: header | your three bags, drawn | the answer as a sentence | a map with
 * you and the bag on it | a chart of the day where the two lines come apart |
 * every scan | dock to have the bag brought to you.
 *
 * The map and the chart read one number, the time under your thumb. You and the
 * bag each have a departure and an arrival, and everything else is worked out
 * from those: who is in the air, the gap, and the words for it.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus two people on the map: ink for you, coral for the
 * bag. Both are also labeled.
 *
 * Fixture policy: fixed at 13:05 on Friday, July 4. No clock is read.
 */

import {useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

type BagId = 'duffel' | 'suitcase' | 'tote';

interface Leg {
  leaves: number;
  lands: number;
}

interface Bag {
  id: BagId;
  name: string;
  tag: string;
  leg: Leg;
  battery: number;
  /** Newest first. */
  scans: {at: number; what: string; where: string}[];
}

const at = (hour: number, minute: number) => hour * 60 + minute;

const START = at(4, 30);
const NOW = at(13, 5);
const TOUCHDOWN = at(5, 12);
const YOU: Leg = {leaves: at(6, 45), lands: at(8, 40)};

const BAGS: Bag[] = [
  {
    id: 'duffel',
    name: 'Blue duffel',
    tag: 'TL 7F2K',
    leg: {leaves: at(9, 45), lands: at(11, 35)},
    battery: 82,
    scans: [
      {at: at(11, 35), what: 'Unloaded', where: 'Lisbon, belt 4'},
      {at: at(9, 45), what: 'In the air', where: 'KL 1697'},
      {at: at(9, 10), what: 'Loaded', where: 'Amsterdam, stand D16'},
      {at: at(5, 47), what: 'Missed the transfer', where: 'Amsterdam, belt 22B'},
      {at: at(5, 12), what: 'Unloaded', where: 'Amsterdam, stand F7'},
    ],
  },
  {
    id: 'suitcase',
    name: 'Red suitcase',
    tag: 'TL 9Q44',
    leg: YOU,
    battery: 64,
    scans: [
      {at: at(12, 58), what: 'With your phone', where: 'Hotel Alvor'},
      {at: at(9, 4), what: 'Picked up', where: 'Lisbon, carousel 7'},
      {at: at(6, 20), what: 'Loaded', where: 'Amsterdam, stand D61'},
      {at: at(5, 31), what: 'Transferred', where: 'Amsterdam, belt 22B'},
    ],
  },
  {
    id: 'tote',
    name: 'Canvas tote',
    tag: 'TL 3M81',
    leg: YOU,
    battery: 91,
    scans: [
      {at: at(13, 1), what: 'With your phone', where: 'Hotel Alvor'},
      {at: at(8, 52), what: 'With your phone', where: 'Lisbon, arrivals'},
      {at: at(6, 25), what: 'Carried on', where: 'KL 1693, seat 14C'},
    ],
  },
];

const PLANS = [
  {id: 'hotel', name: 'Bring it to the hotel', detail: 'Hotel Alvor, 18:00 to 20:00', price: 'Free', by: 'at your hotel by 20:00'},
  {id: 'rush', name: 'Send a courier now', detail: 'Hotel Alvor, by 15:00', price: '€12', by: 'at your hotel by 15:00'},
  {id: 'desk', name: 'I’ll pick it up', detail: 'Lisbon baggage desk, from 14:30', price: 'Free', by: 'at the baggage desk from 14:30'},
];

function clock(minutes: number): string {
  return \`\${String(Math.floor(minutes / 60)).padStart(2, '0')}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function span(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} h\` : \`\${hours} h \${rest} min\`;
}

/** 0 in Amsterdam, 1 in Lisbon. */
function progress(leg: Leg, time: number): number {
  return Math.min(1, Math.max(0, (time - leg.leaves) / (leg.lands - leg.leaves)));
}

function whereIs(leg: Leg, time: number): string {
  if (time < TOUCHDOWN) return 'over the Atlantic';
  if (time < leg.leaves) return 'in Amsterdam';
  return time < leg.lands ? 'in the air' : 'in Lisbon';
}

function captionFor(bag: Bag, time: number): string {
  const you = whereIs(YOU, time);
  const it = whereIs(bag.leg, time);
  if (you === it) return time === NOW && bag.id !== 'duffel' ? 'You have it with you.' : \`You and the bag are both \${you}.\`;
  return \`You are \${you}. The bag is \${it === 'in Amsterdam' ? 'still ' : ''}\${it}.\`;
}

// ============= UNDO =============

interface Note {
  text: string;
  undo?: () => void;
}

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const u = stylex.create({
  region: {
    position: 'absolute',
    insetInline: '12px',
    bottom: 'calc(100% + 10px)',
    pointerEvents: 'none',
  },
  note: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--canvas)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    pointerEvents: 'auto',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  text: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  action: {
    minWidth: '44px',
    height: '44px',
    paddingInline: '12px',
    borderWidth: 0,
    borderRadius: '14px',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'currentColor',
    outlineOffset: '-4px',
  },
});

/** The one place a change is announced, and the way back from it. */
function UndoNote({note, onClose}: {note: Note | null; onClose: () => void}) {
  return (
    <div role="status" {...stylex.props(u.region)}>
      {note && (
        <div key={note.text} {...stylex.props(u.note)}>
          <span {...stylex.props(u.text)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(u.action)}>
              Undo
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={onClose} {...stylex.props(u.action)}>
            <Icon icon={XIcon} size="sm" color="inherit" />
          </button>
        </div>
      )}
    </div>
  );
}

// ============= MAP =============

const px = (lon: number) => (lon + 25) * 8.9;
const py = (lat: number) => (55.6 - lat) * 12.4;

function coast(points: number[]): string {
  let path = '';
  for (let i = 0; i < points.length; i += 2) {
    path += \`\${i === 0 ? 'M' : 'L'}\${px(points[i]).toFixed(1)} \${py(points[i + 1]).toFixed(1)}\`;
  }
  return \`\${path}Z\`;
}

const MAINLAND = coast([
  8.1, 56.5, 8.2, 55.5, 8.9, 54, 7, 53.6, 5, 53.2, 4.5, 52.3, 3.5, 51.5, 2.5, 51.1, 1.6, 50.7, 1.5,
  50.1, 0.2, 49.6, -0.2, 49.3, -1.3, 49.4, -1.9, 49.7, -1.5, 48.7, -3, 48.8, -4.7, 48.4, -4.3, 47.9,
  -2.5, 47.4, -1.8, 46.5, -1.1, 45.9, -1.2, 44.7, -1.5, 43.5, -3.5, 43.5, -5.8, 43.6, -8, 43.7, -9.2,
  43.1, -8.8, 42, -8.7, 41, -9.4, 39.4, -9.4, 38.7, -8.8, 38.4, -8.8, 37.1, -7.4, 37.2, -6.3, 36.7,
  -5.5, 36.1, -4.4, 36.7, -2.2, 36.8, -0.7, 37.7, -0.1, 38.8, -0.3, 39.5, 0.7, 40.7, 2.2, 41.4, 3.2,
  42.3, 3.1, 43.1, 4.5, 43.4, 6.2, 43.1, 7.5, 43.8, 8.8, 44.4, 10.2, 43.9, 11, 42.5, 12.5, 41.4, 14,
  40.6, 18, 40, 18, 57,
]);
const BRITAIN = coast([
  -5.6, 50.1, -3.5, 50.3, -1.2, 50.6, 1.3, 51.1, 0.7, 51.5, 1.7, 52.7, 0.3, 53, -0.2, 54.2, -1.6,
  55.4, -2.2, 56.5, -5.5, 56.5, -4.9, 55, -3.2, 54.8, -3, 53.5, -4.5, 53.2, -4.2, 52.3, -5.2, 51.8,
  -3, 51.4, -4.6, 50.8,
]);
const IRELAND = coast([
  -6.2, 52.3, -9.8, 51.6, -9.5, 53, -10, 54.2, -8, 55.2, -5.8, 54.6, -6.1, 53.3,
]);
const SARDINIA = coast([8.3, 41, 9.5, 41.1, 9.6, 39.2, 8.5, 39]);
const CORSICA = coast([8.7, 42.5, 9.4, 43, 9.5, 42, 9, 41.5]);

type Point = [number, number];
const AMS: Point = [px(4.8), py(52.3)];
const LIS: Point = [px(-9.1), py(38.8)];

/** A point along the arc from Amsterdam to Lisbon, bowed out by the given amount. */
function along(share: number, bow: number): Point {
  const cx = (AMS[0] + LIS[0]) / 2 - bow;
  const cy = (AMS[1] + LIS[1]) / 2 - bow * 0.5;
  const back = 1 - share;
  return [
    back * back * AMS[0] + 2 * back * share * cx + share * share * LIS[0],
    back * back * AMS[1] + 2 * back * share * cy + share * share * LIS[1],
  ];
}

function arc(bow: number): string {
  const cx = (AMS[0] + LIS[0]) / 2 - bow;
  const cy = (AMS[1] + LIS[1]) / 2 - bow * 0.5;
  return \`M\${AMS[0]} \${AMS[1]}Q\${cx} \${cy} \${LIS[0]} \${LIS[1]}\`;
}

/** The flight in from Seattle, both of you together. */
function inbound(time: number): Point {
  const share = (time - START + 40) / (TOUCHDOWN - START + 40);
  return [70 + (AMS[0] - 70) * share, 4 + (AMS[1] - 4) * share - Math.sin(share * Math.PI) * 8];
}

function Trail({bag, time}: {bag: Bag; time: number}) {
  const isTogether = bag.leg === YOU;
  const you = time < TOUCHDOWN ? inbound(time) : along(progress(YOU, time), 14);
  const it = time < TOUCHDOWN ? inbound(time) : along(progress(bag.leg, time), isTogether ? 14 : 66);
  const isTouching = Math.hypot(you[0] - it[0], you[1] - it[1]) < 24;
  const youAt: Point = isTouching ? [you[0] + 13, you[1]] : you;
  const itAt: Point = isTouching ? [it[0] - 13, it[1]] : it;
  return (
    <svg viewBox="0 0 350 236" role="img" aria-label={captionFor(bag, time)} {...stylex.props(s.map)}>
      <rect width="350" height="236" fill="var(--sea)" />
      <g fill="var(--land)" stroke="var(--shore)" strokeWidth="1" strokeLinejoin="round">
        <path d={MAINLAND} />
        <path d={BRITAIN} />
        <path d={IRELAND} />
        <path d={SARDINIA} />
        <path d={CORSICA} />
      </g>
      <path d={\`M-4 -10Q150 -8 \${AMS[0]} \${AMS[1]}\`} fill="none" stroke="var(--you)" strokeWidth="2" strokeOpacity="0.35" />
      <g fill="none" strokeLinecap="round" strokeWidth="2.5">
        <path d={arc(14)} stroke="var(--you)" strokeOpacity="0.2" />
        <path d={arc(14)} pathLength="1" strokeDasharray={\`\${progress(YOU, time)} 2\`} stroke="var(--you)" opacity={progress(YOU, time) > 0 ? 1 : 0} />
        {!isTogether && (
          <>
            <path d={arc(66)} stroke="var(--bag)" strokeOpacity="0.3" />
            <path d={arc(66)} pathLength="1" strokeDasharray={\`\${progress(bag.leg, time)} 2\`} stroke="var(--bag)" opacity={progress(bag.leg, time) > 0 ? 1 : 0} />
          </>
        )}
      </g>
      {[
        {name: 'Amsterdam', point: AMS, dx: 30, dy: -22},
        {name: 'Lisbon', point: LIS, dx: 52, dy: 5},
      ].map(({name, point, dx, dy}) => (
        <g key={name}>
          <circle cx={point[0]} cy={point[1]} r="4" fill="var(--canvas)" stroke="var(--you)" strokeWidth="2" />
          <text x={point[0] + dx} y={point[1] + dy} textAnchor="middle" {...stylex.props(s.city)}>
            {name}
          </text>
        </g>
      ))}
      <g transform={\`translate(\${itAt[0]} \${itAt[1]})\`}>
        <circle r="15" fill="var(--bag)" stroke="var(--canvas)" strokeWidth="3" />
        <path d="M-6 -2.5h12v8h-12zM-2.5 -2.5v-3h5v3" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      <g transform={\`translate(\${youAt[0]} \${youAt[1]})\`}>
        <circle r="15" fill="var(--you)" stroke="var(--canvas)" strokeWidth="3" />
        <text textAnchor="middle" y="4" {...stylex.props(s.me)}>
          You
        </text>
      </g>
    </svg>
  );
}

// ============= CHART =============

const across = (time: number) => ((time - START) / (NOW - START)) * 350;
const HIGH = 16;
const LOW = 76;

function line(leg: Leg): string {
  return \`M0 \${HIGH}H\${across(leg.leaves)}L\${across(leg.lands)} \${LOW}H350\`;
}

/** Amsterdam on top, Lisbon below. The gap between the lines is the time apart. */
function Apart({bag, time, onTime}: {bag: Bag; time: number; onTime: (time: number) => void}) {
  const isTogether = bag.leg === YOU;
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    onTime(share > 0.985 ? NOW : START + Math.round((share * (NOW - START)) / 5) * 5);
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = {ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 60, PageDown: -60}[event.key];
    if (by === undefined) return;
    event.preventDefault();
    onTime(Math.min(NOW, Math.max(START, time + by)));
  };
  const x = across(time);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Time of day"
      aria-valuemin={START}
      aria-valuemax={NOW}
      aria-valuenow={time}
      aria-valuetext={\`\${clock(time)}. \${captionFor(bag, time)}\`}
      onKeyDown={key}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      {...stylex.props(s.chart)}>
      <svg viewBox="0 0 350 112" width="100%" aria-hidden="true" style={{display: 'block', overflow: 'visible'}}>
        <defs>
          <pattern id="tether-gap" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="2" height="6" fill="var(--bag)" opacity="0.32" />
          </pattern>
        </defs>
        {!isTogether && (
          <path
            d={\`M\${across(YOU.leaves)} \${HIGH}H\${across(bag.leg.leaves)}L\${across(bag.leg.lands)} \${LOW}H\${across(YOU.lands)}Z\`}
            fill="url(#tether-gap)"
          />
        )}
        <g fill="none" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
          <path d={line(bag.leg)} stroke="var(--bag)" transform="translate(0 2)" />
          <path d={line(YOU)} stroke="var(--you)" transform="translate(0 -2)" />
        </g>
        <text x="0" y="62" {...stylex.props(s.axis)}>Amsterdam</text>
        <text x="338" y="58" textAnchor="end" {...stylex.props(s.axis)}>Lisbon</text>
        {[5, 7, 9, 11].map(hour => (
          <text key={hour} x={across(hour * 60)} y="108" textAnchor="middle" {...stylex.props(s.axis)}>
            {hour}:00
          </text>
        ))}
        <text x="350" y="108" textAnchor="end" {...stylex.props(s.axis)}>Now</text>
        <line x1={x} x2={x} y1="0" y2="92" stroke="var(--color-text-primary)" strokeWidth="2" />
        <circle cx={x} cy={HIGH + (LOW - HIGH) * progress(bag.leg, time) + 2} r="6.5" fill="var(--bag)" stroke="var(--canvas)" strokeWidth="2.5" />
        <circle cx={x} cy={HIGH + (LOW - HIGH) * progress(YOU, time) - 2} r="6.5" fill="var(--you)" stroke="var(--canvas)" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

// ============= BAG ART =============

function BagArt({id}: {id: BagId}) {
  return (
    <svg viewBox="0 0 96 72" width="96" height="72" aria-hidden="true">
      <ellipse cx="48" cy="67" rx="36" ry="4" fill="var(--sea)" />
      {id === 'duffel' && (
        <>
          <path d="M30 32C30 10 66 10 66 32" fill="none" stroke="#17386A" strokeWidth="4" />
          <rect x="10" y="26" width="76" height="40" rx="15" fill="#3B73C4" />
          <path d="M10 41C10 32 16 26 25 26V66C16 66 10 60 10 51ZM86 41C86 32 80 26 71 26V66C80 66 86 60 86 51Z" fill="#2A57A0" />
          <path d="M25 33H71" stroke="#17386A" strokeWidth="2.5" />
          <rect x="33" y="42" width="30" height="16" rx="4" fill="#2A57A0" />
          <path d="M33 47H63" stroke="#8FB6EA" strokeWidth="2" strokeDasharray="3 2.5" />
        </>
      )}
      {id === 'suitcase' && (
        <>
          <path d="M38 14V6H58V14" fill="none" stroke="#6D4A2C" strokeWidth="4" strokeLinejoin="round" />
          <rect x="16" y="13" width="64" height="50" rx="8" fill="#C5503E" />
          <path d="M16 30L33 13M16 47L50 13M16 63L67 13M29 63L80 13M46 63L80 30M63 63L80 47M16 30L49 63M16 13L66 63M33 13L80 60M50 13L80 43M67 13L80 26M16 47L32 63" stroke="#E3857A" strokeWidth="1.4" />
          <path d="M16 21a8 8 0 0 1 8-8H28V63H24a8 8 0 0 1-8-8ZM80 21a8 8 0 0 0-8-8H68V63H72a8 8 0 0 0 8-8Z" fill="#8C5A35" />
          <circle cx="27" cy="66" r="3" fill="#3A2A20" />
          <circle cx="69" cy="66" r="3" fill="#3A2A20" />
        </>
      )}
      {id === 'tote' && (
        <>
          <path d="M34 30C34 2 62 2 62 30" fill="none" stroke="#7A8B4F" strokeWidth="4.5" />
          <path d="M18 24H78L74 62Q73.5 66 69 66H27Q22.5 66 22 62Z" fill="#EBDFC4" />
          <path d="M20.5 48H75.5L74 62Q73.5 66 69 66H27Q22.5 66 22 62Z" fill="#7A8B4F" />
          <path d="M34 24V36M62 24V36" stroke="#7A8B4F" strokeWidth="4.5" />
        </>
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FAFCFC, #0F1719)',
  '--color-background-body': 'light-dark(#E6EEF0, #080D0E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #18242A)',
  '--color-text-primary': 'light-dark(#0C2429, #E8F1F2)',
  '--color-text-secondary': 'light-dark(#4A6268, #9FB4B8)',
  '--color-accent': 'light-dark(#0F4F5C, #8ED6E0)',
  '--color-text-accent': 'light-dark(#0F4F5C, #8ED6E0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06272D)',
  '--color-border': 'light-dark(#DCE7E9, #243338)',
  '--color-neutral': 'light-dark(#E8F0F1, #223136)',
  '--sea': 'light-dark(#D6E8EC, #172930)',
  '--land': 'light-dark(#F7F5EC, #2A3A3C)',
  '--shore': 'light-dark(#B9D2D8, #3C5257)',
  '--you': 'light-dark(#0F3F4B, #DDF1F3)',
  '--on-you': 'light-dark(#FFFFFF, #0C2A31)',
  '--bag': 'light-dark(#E4512B, #F2693F)',
  '--bag-text': 'light-dark(#B0350F, #FF9C7C)',
} as CSSProperties;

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
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '12px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  dock: {
    position: 'relative',
    zIndex: 2,
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  tap: {
    padding: 0,
    borderWidth: 0,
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
  },
  sheet: {maxWidth: '430px'},
  sheetBody: {
    color: 'var(--color-text-primary)',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  bags: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBlockEnd: '18px'},
  bag: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    minWidth: 0,
    paddingBlock: '10px 10px',
    borderRadius: '20px',
    opacity: 0.62,
    transitionProperty: 'opacity, background-color',
    transitionDuration: '160ms',
  },
  bagOn: {
    opacity: 1,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 2px var(--color-accent)',
  },
  bagName: {
    maxWidth: '100%',
    paddingInline: '6px',
    fontSize: '13px',
    lineHeight: '17px',
    fontWeight: 600,
    textAlign: 'center',
  },
  map: {
    display: 'block',
    width: 'calc(100% + 40px)',
    marginInline: '-20px',
    marginBlockStart: '14px',
  },
  city: {
    fontSize: '13px',
    fontWeight: 600,
    fill: 'var(--color-text-primary)',
    stroke: 'var(--land)',
    strokeWidth: '4px',
    paintOrder: 'stroke',
  },
  me: {fontSize: '11px', fontWeight: 700, fill: 'var(--on-you)'},
  chart: {
    marginBlockStart: '18px',
    paddingBlock: '4px',
    borderRadius: '8px',
    cursor: 'ew-resize',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    touchAction: 'pan-y',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '6px',
  },
  axis: {fontSize: '13px', fill: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  caption: {display: 'flex', gap: '12px', minHeight: '44px', marginBlockStart: '10px'},
  time: {fontSize: '16px', lineHeight: '22px', fontWeight: 700},
  scan: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '20px 1fr auto',
    columnGap: '12px',
    paddingBlockEnd: '18px',
  },
  dot: {
    position: 'relative',
    zIndex: 1,
    width: '14px',
    height: '14px',
    marginBlockStart: '4px',
    marginInlineStart: '3px',
    borderRadius: '7px',
    backgroundColor: 'var(--canvas)',
    boxShadow: 'inset 0 0 0 3px var(--bag)',
  },
  dotOn: {backgroundColor: 'var(--bag)'},
  rail: {
    position: 'absolute',
    left: '9px',
    top: '10px',
    bottom: '-6px',
    width: '2px',
    backgroundColor: 'var(--color-border)',
  },
  choice: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 24px',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '68px',
    paddingInline: '16px',
    borderRadius: '18px',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  choiceOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  choices: {display: 'grid', gap: '10px'},
});

// ============= PAGE =============

export default function MobileLuggageScanTrail() {
  const [bagId, setBagId] = useState<BagId>('duffel');
  const [time, setTime] = useState(NOW);
  const [isChoosing, setIsChoosing] = useState(false);
  const [draft, setDraft] = useState('hotel');
  const [planId, setPlanId] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  const bag = BAGS.find(each => each.id === bagId)!;
  const isApart = bag.leg !== YOU;
  const plan = PLANS.find(each => each.id === planId);
  const choice = PLANS.find(each => each.id === draft)!;
  const seen = bag.scans[0];
  const ago = NOW - seen.at;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
              <path d="M4 7C14 7 14 14 24 14" fill="none" stroke="var(--you)" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M4 7C10 7 12 23 24 23" fill="none" stroke="var(--bag)" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="4.5" cy="7" r="3.5" fill="var(--you)" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Tetherline</span>
            <span {...stylex.props(shell.note, shell.num)}>Lisbon, 13:05</span>
          </div>

          <div role="group" aria-label="Your bags" {...stylex.props(s.bags)}>
            {BAGS.map(each => (
              <button
                key={each.id}
                type="button"
                aria-pressed={each.id === bagId}
                onClick={() => {
                  setBagId(each.id);
                  setTime(NOW);
                }}
                {...stylex.props(shell.tap, s.bag, each.id === bagId && s.bagOn)}>
                <BagArt id={each.id} />
                <span {...stylex.props(s.bagName, shell.clip)}>{each.name}</span>
              </button>
            ))}
          </div>

          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {!isApart
                ? 'It’s right here with you'
                : plan
                  ? \`Your duffel will be \${plan.by}\`
                  : 'Your duffel is in Lisbon, and you left without it'}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {isApart
                ? \`It landed \${span(bag.leg.lands - YOU.lands)} after you.\`
                : \`Seen by your phone \${span(ago)} ago.\`}
            </p>
          </div>

          <Trail bag={bag} time={time} />
          <Apart bag={bag} time={time} onTime={setTime} />
          <p {...stylex.props(s.caption)}>
            <span {...stylex.props(s.time, shell.num)}>{clock(time)}</span>
            <span {...stylex.props(shell.note)} style={{lineHeight: '22px', fontSize: 15}}>
              {captionFor(bag, time)}
            </span>
          </p>

          <section style={{marginTop: 16}}>
            <Heading level={2} xstyle={shell.h2}>
              Scans
            </Heading>
            <p {...stylex.props(shell.note, shell.num)} style={{marginBottom: 14}}>
              Tag {bag.tag}, battery {bag.battery}%. Last seen {span(ago)} ago.
            </p>
            <ol {...stylex.props(shell.list)}>
              {bag.scans.map((scan, i) => (
                <li key={scan.at} {...stylex.props(s.scan)}>
                  {i < bag.scans.length - 1 && <span aria-hidden="true" {...stylex.props(s.rail)} />}
                  <span aria-hidden="true" {...stylex.props(s.dot, scan.at <= time && s.dotOn)} />
                  <span>
                    <span {...stylex.props(shell.strong, shell.clip)}>{scan.what}</span>
                    <span {...stylex.props(shell.note)}>{scan.where}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTime(scan.at)}
                    aria-label={\`Show \${clock(scan.at)} on the map\`}
                    {...stylex.props(shell.tap, shell.num)}
                    style={{minWidth: 48, minHeight: 44, textAlign: 'end', fontSize: 15}}>
                    {clock(scan.at)}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          {!isApart ? (
            <p {...stylex.props(shell.note)} style={{paddingBlock: 15, textAlign: 'center'}}>
              Nothing to do. We’ll speak up if it wanders off.
            </p>
          ) : plan ? (
            <div {...stylex.props(shell.row)}>
              <span {...stylex.props(shell.grow)}>
                <span {...stylex.props(shell.strong, shell.clip)}>{plan.name}</span>
                <span {...stylex.props(shell.note, shell.clip)}>{plan.detail}</span>
              </span>
              <Button label="Change" variant="secondary" xstyle={shell.cta} onClick={() => setIsChoosing(true)} />
            </div>
          ) : (
            <Button
              label="Get my duffel back"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setIsChoosing(true)}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isChoosing}
        onOpenChange={setIsChoosing}
        label="Get your duffel back"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              How do you want it back?
            </Heading>
            <p {...stylex.props(shell.note)}>The airline missed the transfer, so evening delivery is free.</p>
          </div>
          <div role="radiogroup" aria-label="How you want it back" {...stylex.props(s.choices)}>
            {PLANS.map(each => (
              <button
                key={each.id}
                type="button"
                role="radio"
                aria-checked={each.id === draft}
                onClick={() => setDraft(each.id)}
                {...stylex.props(shell.tap, s.choice, each.id === draft && s.choiceOn)}>
                <span>
                  <span {...stylex.props(shell.strong, shell.clip)}>{each.name}</span>
                  <span {...stylex.props(shell.note)}>{each.detail}</span>
                </span>
                <span {...stylex.props(shell.strong, shell.num)}>{each.price}</span>
                <span style={{color: 'var(--color-accent)'}}>
                  {each.id === draft && <Icon icon={CheckIcon} size="md" color="inherit" />}
                </span>
              </button>
            ))}
          </div>
          <Button
            label={draft === 'desk' ? 'Hold it for me' : draft === 'rush' ? 'Send it for €12' : 'Send it'}
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              const before = planId;
              setPlanId(draft);
              setIsChoosing(false);
              setNote({
                text: \`Done. It will be \${choice.by}.\`,
                undo: () => setPlanId(before),
              });
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};