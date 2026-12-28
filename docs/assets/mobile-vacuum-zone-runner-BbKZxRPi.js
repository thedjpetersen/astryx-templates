var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Whirlet, telling a robot vacuum which rooms and watching it do them.
 *
 * Frame: the flat from above, dust and all | how long it will take | the rooms in
 * the order they'll be done | one button to send it.
 *
 * Tap a room on the plan to add it or leave it out; it is numbered in the order you
 * tapped. Send it off and it drives the real route, through the doors, up and down
 * each floor, under the bed, with the dust gone behind it.
 *
 * Responsive contract: one 430px column at every width, full height. The plan
 * scales with the column; the rooms scroll under it.
 *
 * Color policy: floors have their own light and dark set. Everything else uses
 * tokens and one teal.
 *
 * Fixture policy: one fixed flat at 9:30 on a Saturday. A cleaning minute takes a
 * third of a second here.
 */

import {useEffect, useMemo, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BatteryMediumIcon, CheckIcon, ChevronRightIcon, PauseIcon, PlayIcon, PlusIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';

const PALETTE = {
  '--stage': 'light-dark(#F6F8F7, #111716)',
  '--color-accent': 'light-dark(#0B6F6A, #6FDCD2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04302D)',
  '--color-accent-muted': 'light-dark(#D5ECE9, #143B38)',
  '--wall': 'light-dark(#33403F, #050908)',
  '--wood': 'light-dark(#EAD3B0, #4D4032)',
  '--wood-line': 'light-dark(#D6B98F, #3D3226)',
  '--tile': 'light-dark(#DCE7EA, #38464A)',
  '--tile-line': 'light-dark(#C2D2D7, #2B373B)',
  '--rug': 'light-dark(#D9D2E6, #413A50)',
  '--rug-line': 'light-dark(#C8BFDA, #373044)',
  '--clean': 'light-dark(rgba(255, 255, 255, 0.5), rgba(190, 255, 246, 0.13))',
  '--dust': 'light-dark(#6E5C48, #CDBFA9)',
  '--piece': 'light-dark(#FFFFFF, #72807E)',
  '--piece-line': 'light-dark(#A9B6B4, #252E2D)',
} as CSSProperties;

// ============= PHONE =============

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
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  brand: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
  },
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= FLAT =============

type Point = [number, number];
type RoomId = 'living' | 'kitchen' | 'hall' | 'office' | 'bath' | 'bedroom';
type Floor = 'wood' | 'tile' | 'rug';

interface Room {
  id: RoomId;
  name: string;
  the: string;
  floor: Floor;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where it is entered from the hall: a point in the hall, then one in the room. */
  door: [Point, Point];
  badge: Point;
  /** Minutes for one normal pass. */
  minutes: number;
  days: number;
}

const DOCK: Point = [255, 330];

const ROOMS: Room[] = [
  {id: 'living', name: 'Living room', the: 'the living room', floor: 'wood', x: 14, y: 12, w: 212, h: 160, door: [[255, 158], [216, 158]], badge: [148, 92], minutes: 13, days: 3},
  {id: 'kitchen', name: 'Kitchen', the: 'the kitchen', floor: 'tile', x: 230, y: 12, w: 146, h: 124, door: [[255, 150], [255, 126]], badge: [303, 80], minutes: 9, days: 2},
  {id: 'office', name: 'Office', the: 'the office', floor: 'wood', x: 284, y: 140, w: 92, h: 100, door: [[255, 184], [294, 184]], badge: [330, 208], minutes: 6, days: 1},
  {id: 'hall', name: 'Hall', the: 'the hall', floor: 'wood', x: 230, y: 140, w: 50, h: 208, door: [[255, 300], [255, 300]], badge: [255, 238], minutes: 5, days: 4},
  {id: 'bath', name: 'Bathroom', the: 'the bathroom', floor: 'tile', x: 284, y: 244, w: 92, h: 104, door: [[255, 292], [294, 292]], badge: [326, 292], minutes: 5, days: 0},
  {id: 'bedroom', name: 'Bedroom', the: 'the bedroom', floor: 'rug', x: 14, y: 176, w: 212, h: 172, door: [[255, 264], [216, 264]], badge: [170, 300], minutes: 14, days: 3},
];
const roomOf = (id: RoomId) => ROOMS.find(room => room.id === id) ?? ROOMS[0];

/** Door openings, painted in the floor that runs through them. */
const DOORS = [
  {x: 225, y: 144, w: 6, h: 26},
  {x: 241, y: 135, w: 28, h: 6},
  {x: 279, y: 170, w: 6, h: 28},
  {x: 279, y: 278, w: 6, h: 28},
  {x: 225, y: 250, w: 6, h: 28},
];

/** Up and down the floor, starting on the side of the door. */
function coverage(room: Room): Point[] {
  const inset = 10;
  const isWide = room.w >= room.h;
  const across = (isWide ? room.h : room.w) - inset * 2;
  const lanes = Math.round(across / 17);
  const [, [dx, dy]] = room.door;
  const isFlipped = isWide ? dy > room.y + room.h / 2 : dx > room.x + room.w / 2;
  let isFar = isWide ? dx > room.x + room.w / 2 : dy > room.y + room.h / 2;
  const points: Point[] = [];
  for (let i = 0; i <= lanes; i += 1) {
    const step = inset + (across * (isFlipped ? lanes - i : i)) / lanes;
    const near = inset;
    const far = (isWide ? room.w : room.h) - inset;
    const ends = isFar ? [far, near] : [near, far];
    for (const end of ends) points.push(isWide ? [room.x + end, room.y + step] : [room.x + step, room.y + end]);
    isFar = !isFar;
  }
  return points;
}

function routeFor(room: Room, from: Point): Point[] {
  return [from, room.door[0], room.door[1], ...coverage(room), room.door[1], room.door[0]];
}

function pointAt(points: Point[], fraction: number): {at: Point; turn: number} {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let left = lengths.reduce((sum, each) => sum + each, 0) * Math.max(0, Math.min(1, fraction));
  for (let i = 0; i < lengths.length; i += 1) {
    if (left <= lengths[i] && lengths[i] > 0) {
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      const t = left / lengths[i];
      return {at: [ax + (bx - ax) * t, ay + (by - ay) * t], turn: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI};
    }
    left -= lengths[i];
  }
  return {at: points[points.length - 1], turn: 0};
}

const toPath = (points: Point[]) => \`M\${points.map(([x, y]) => \`\${x.toFixed(1)} \${y.toFixed(1)}\`).join('L')}\`;

const DUST = ROOMS.flatMap((room, r) =>
  Array.from({length: Math.round((room.w * room.h * room.days) / 900)}, (_, i) => ({
    key: \`\${room.id}\${i}\`,
    x: room.x + 7 + ((i * 61.8 + r * 17) % (room.w - 14)),
    y: room.y + 7 + ((i * 37.7 + r * 29 + (i % 3) * 13) % (room.h - 14)),
    r: 0.9 + ((i * 5) % 7) * 0.22,
  })),
);

// ============= SETTINGS =============

type Power = 'quiet' | 'normal' | 'deep';

interface Setting {
  power: Power;
  isTwice: boolean;
}

const POWER: Record<Power, {label: string; factor: number}> = {
  quiet: {label: 'Quiet', factor: 0.8},
  normal: {label: 'Normal', factor: 1},
  deep: {label: 'Deep', factor: 1.4},
};

const SETTINGS: Record<RoomId, Setting> = {
  living: {power: 'normal', isTwice: false},
  kitchen: {power: 'deep', isTwice: false},
  hall: {power: 'normal', isTwice: true},
  office: {power: 'quiet', isTwice: false},
  bath: {power: 'normal', isTwice: false},
  bedroom: {power: 'quiet', isTwice: false},
};

const minutesFor = (room: Room, setting: Setting) => Math.round(room.minutes * POWER[setting.power].factor * (setting.isTwice ? 2 : 1));

function clockAfter(minutes: number): string {
  const total = 9 * 60 + 30 + minutes;
  return \`\${Math.floor(total / 60)}:\${String(total % 60).padStart(2, '0')}\`;
}

// ============= PLAN =============

const W = 390;
const H = 360;

const m = stylex.create({
  plan: {position: 'relative', flexShrink: 0},
  svg: {display: 'block', width: '100%', height: 'auto'},
  room: {position: 'absolute', borderRadius: '4px', outlineOffset: '-4px'},
  off: {transitionProperty: 'opacity', transitionDuration: '240ms'},
  badge: {
    transitionProperty: 'opacity, transform',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
    transformBox: 'fill-box',
    transformOrigin: 'center',
  },
  badgeOff: {opacity: 0, transform: 'scale(0.4)'},
});

function Furniture() {
  const piece = {fill: 'var(--piece)', stroke: 'var(--piece-line)', strokeWidth: 1.5};
  return (
    <g>
      {/* Living room: rug, sofa with the cat on it, table, television. */}
      <g {...piece}>
        <rect x="22" y="36" width="34" height="104" rx="8" />
        <path d="M34 42V134" fill="none" />
        <rect x="35" y="42" width="19" height="29" rx="5" />
        <rect x="35" y="74" width="19" height="29" rx="5" />
        <rect x="35" y="106" width="19" height="28" rx="5" />
        <rect x="72" y="66" width="26" height="48" rx="9" />
        <rect x="205" y="58" width="13" height="62" rx="3" />
        <rect x="209" y="66" width="4" height="46" rx="1.500" fill="var(--wall)" stroke="none" />
      </g>
      <g transform="translate(44 88)">
        <ellipse rx="8" ry="10" fill="#E58A3A" />
        <circle cx="1" cy="-8" r="5.200" fill="#E58A3A" />
        <path d="M-3.500-11l0-5 3.500 2.500ZM5.500-11l0-5-3.500 2.500Z" fill="#E58A3A" />
        <path d="M-6 6c-5 4 4 7 10 3" fill="none" stroke="#C06A1F" strokeWidth="3" strokeLinecap="round" />
        <path d="M-6-2h5M-7 2h5" stroke="#C06A1F" strokeWidth="1.600" strokeLinecap="round" />
      </g>
      <g transform="translate(30 22)">
        <circle r="7" fill="#C96B41" />
        <path d="M0 0c-9-1-10-8-6-9 4 0 6 4 6 9ZM0 0c1-9 8-10 9-6 0 4-4 6-9 6ZM0 0c9 1 10 8 6 9-4 0-6-4-6-9ZM0 0c-1 9-8 10-9 6 0-4 4-6 9-6Z" fill="#3F8C5A" />
      </g>

      {/* Kitchen: counter with sink and hob, small table. */}
      <g {...piece}>
        <path d="M236 14H374V60H352V34H236Z" />
        <rect x="256" y="17" width="22" height="13" rx="4" fill="var(--tile)" />
        <circle cx="318" cy="24" r="6" fill="none" />
        <circle cx="336" cy="24" r="4.500" fill="none" />
        <circle cx="318" cy="24" r="2" fill="var(--wall)" stroke="none" />
        <circle cx="352" cy="108" r="17" />
        <rect x="324" y="100" width="10" height="16" rx="4" />
        <rect x="344" y="80" width="16" height="10" rx="4" />
      </g>

      {/* Office. */}
      <g {...piece}>
        <rect x="300" y="143" width="70" height="24" rx="3" />
        <rect x="320" y="147" width="30" height="5" rx="2" fill="var(--wall)" stroke="none" />
        <circle cx="335" cy="176" r="9" />
      </g>

      {/* Bathroom. */}
      <g {...piece}>
        <rect x="289" y="318" width="82" height="27" rx="8" />
        <rect x="294" y="322" width="72" height="19" rx="8" fill="var(--tile)" />
        <ellipse cx="362" cy="266" rx="9" ry="8" />
        <rect x="368" y="254" width="7" height="24" rx="2" />
        <rect x="288" y="247" width="30" height="16" rx="5" />
      </g>

      {/* Bedroom. */}
      <g {...piece}>
        <rect x="20" y="196" width="104" height="92" rx="7" />
        <rect x="24" y="202" width="22" height="37" rx="6" />
        <rect x="24" y="245" width="22" height="37" rx="6" />
        <path d="M54 197h62a7 7 0 0 1 7 7v76a7 7 0 0 1-7 7H54Z" fill="#7F9FCB" stroke="none" />
        <path d="M54 197h13v90H54Z" fill="#A9C1E2" stroke="none" />
        <rect x="18" y="296" width="22" height="22" rx="4" />
        <circle cx="29" cy="307" r="6" fill="#FFE7A8" />
        <rect x="70" y="331" width="110" height="15" rx="3" />
        <path d="M125 331v15" />
      </g>
    </g>
  );
}

function Robot({at, turn}: {at: Point; turn: number}) {
  return (
    <g transform={\`translate(\${at[0]} \${at[1]}) rotate(\${turn})\`}>
      <circle r="11" fill="#1E2A29" />
      <circle r="9.500" fill="#F7FAF9" />
      <path d="M6.700-6.700A9.500 9.500 0 0 1 6.700 6.700L4 4a5.700 5.700 0 0 0 0-8Z" fill="#0B6F6A" />
      <circle r="2.600" fill="#6FDCD2" />
    </g>
  );
}

interface Leg {
  id: RoomId;
  points: Point[];
  start: number;
  minutes: number;
}

function Plan({order, legs, elapsed, isPlanning, onToggle}: {order: RoomId[]; legs: Leg[]; elapsed: number; isPlanning: boolean; onToggle: (id: RoomId) => void}) {
  const current = legs.find(leg => elapsed < leg.start + leg.minutes);
  const last = legs[legs.length - 1];
  const home: {at: Point; turn: number} = {at: DOCK, turn: -90};
  const robot = isPlanning || !last ? home : current ? pointAt(current.points, (elapsed - current.start) / current.minutes) : home;
  return (
    <section aria-label="Floor plan" {...stylex.props(m.plan)}>
      <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(m.svg)}>
        <defs>
          <pattern id="wl-wood" width="48" height="24" patternUnits="userSpaceOnUse">
            <rect width="48" height="24" fill="var(--wood)" />
            <path d="M0 0H48M0 12H48M16 0V12M40 12V24" stroke="var(--wood-line)" strokeWidth="1" />
          </pattern>
          <pattern id="wl-tile" width="18" height="18" patternUnits="userSpaceOnUse">
            <rect width="18" height="18" fill="var(--tile)" />
            <path d="M0 0H18M0 0V18" stroke="var(--tile-line)" strokeWidth="1.200" />
          </pattern>
          <pattern id="wl-rug" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="var(--rug)" />
            <path d="M1 5l2-3M5 7l2-3" stroke="var(--rug-line)" strokeWidth="1.300" strokeLinecap="round" />
          </pattern>
          {ROOMS.map(room => (
            <clipPath key={room.id} id={\`wl-\${room.id}\`}>
              <rect x={room.x} y={room.y} width={room.w} height={room.h} rx="3" />
            </clipPath>
          ))}
        </defs>
        <rect x="8" y="6" width="374" height="348" rx="9" fill="var(--wall)" />
        {ROOMS.map(room => (
          <rect key={room.id} x={room.x} y={room.y} width={room.w} height={room.h} rx="3" fill={\`url(#wl-\${room.floor})\`} />
        ))}
        {DOORS.map(door => (
          <rect key={\`\${door.x}-\${door.y}\`} x={door.x} y={door.y} width={door.w} height={door.h} fill="var(--wood)" />
        ))}
        <g fill="var(--dust)">
          {DUST.map(speck => (
            <circle key={speck.key} cx={speck.x} cy={speck.y} r={speck.r} />
          ))}
        </g>
        {!isPlanning &&
          legs.map(leg => {
            const room = roomOf(leg.id);
            const done = Math.max(0, Math.min(1, (elapsed - leg.start) / leg.minutes));
            if (done === 0) return null;
            const d = toPath(leg.points);
            return (
              <g key={leg.id} fill="none" clipPath={\`url(#wl-\${room.id})\`} strokeWidth="21" strokeLinejoin="round">
                <path d={d} stroke={\`url(#wl-\${room.floor})\`} pathLength={1} strokeDasharray={\`\${done} 2\`} />
                <path d={d} stroke="var(--clean)" pathLength={1} strokeDasharray={\`\${done} 2\`} />
              </g>
            );
          })}
        <rect x="244" y="337" width="22" height="9" rx="3" fill="#6FDCD2" />
        <Robot at={robot.at} turn={robot.turn} />
        <Furniture />
        <circle cx={robot.at[0]} cy={robot.at[1]} r="11" fill="none" stroke="var(--color-accent)" strokeWidth="2.500" opacity={isPlanning ? 0 : 0.9} />
        {ROOMS.map(room => {
          const index = order.indexOf(room.id);
          const leg = legs.find(each => each.id === room.id);
          const isDone = !isPlanning && leg != null && elapsed >= leg.start + leg.minutes;
          const isNow = !isPlanning && leg === current;
          return (
            <g key={room.id}>
              <rect
                x={room.x}
                y={room.y}
                width={room.w}
                height={room.h}
                rx="3"
                fill="var(--wall)"
                opacity={index < 0 ? 0.46 : 0}
                {...stylex.props(m.off)}
              />
              {!isDone && !isNow && (
                <g transform={\`translate(\${room.badge[0]} \${room.badge[1]})\`}>
                  <g {...stylex.props(m.badge, index < 0 && m.badgeOff)}>
                    <circle r="16" fill="var(--color-accent)" stroke="var(--stage)" strokeWidth="2.500" />
                    <text y="6" textAnchor="middle" fontSize="17" fontWeight="750" fill="var(--color-on-accent)">
                      {index + 1}
                    </text>
                  </g>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      {isPlanning &&
        ROOMS.map(room => (
          <button
            key={room.id}
            type="button"
            aria-pressed={order.includes(room.id)}
            aria-label={room.name}
            {...stylex.props(shell.tap, m.room)}
            style={{left: \`\${(room.x / W) * 100}%\`, top: \`\${(room.y / H) * 100}%\`, width: \`\${(room.w / W) * 100}%\`, height: \`\${(room.h / H) * 100}%\`}}
            onClick={() => onToggle(room.id)}
          />
        ))}
    </section>
  );
}

// ============= STYLES =============

const s = stylex.create({
  battery: {display: 'flex', alignItems: 'center', gap: '6px', paddingInlineEnd: '10px', fontSize: '15px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  head: {paddingInline: '20px', paddingBlock: '16px 6px', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none', paddingInline: '8px', paddingBlockEnd: '12px'},
  row: {display: 'grid', gridTemplateColumns: '48px 1fr', alignItems: 'center', gap: '4px'},
  toggle: {display: 'grid', placeItems: 'center', width: '48px', height: '56px', borderRadius: '14px', textAlign: 'center'},
  dot: {display: 'grid', placeItems: 'center', width: '32px', height: '32px', borderRadius: '16px', fontSize: '16px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', boxShadow: 'inset 0 0 0 2px var(--color-border-emphasized)'},
  dotOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  dotDone: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-accent)', boxShadow: 'none'},
  main: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 20px',
    alignItems: 'center',
    gap: '8px',
    width: '100%',
    minHeight: '60px',
    paddingInline: '8px 12px',
    borderRadius: '16px',
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  mainRun: {gridTemplateColumns: '1fr auto', gap: '16px', cursor: 'default'},
  name: {display: 'block', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  nameOff: {color: 'var(--color-text-secondary)', fontWeight: 500},
  time: {fontSize: '16px'},
  track: {height: '6px', borderRadius: '3px', backgroundColor: 'var(--color-overlay-pressed)', overflow: 'hidden', marginBlockStart: '6px'},
  fill: {display: 'block', height: '100%', borderRadius: '3px', backgroundColor: 'var(--color-accent)'},
  pair: {display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px'},
  order: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px'},
  move: {height: '46px', borderRadius: '14px', textAlign: 'center', fontSize: '16px', fontWeight: 600, backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'}, opacity: {default: 1, ':disabled': 0.45}},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="12" fill="var(--color-accent)" />
      <path d="M14 14a2.500 2.500 0 1 1 2.500 2.500A5.500 5.500 0 1 1 20 10.500" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.600" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

type Mode = 'plan' | 'run' | 'paused' | 'done';

const WORDS = ['No rooms', 'One room', 'Two rooms', 'Three rooms', 'Four rooms', 'Five rooms', 'Every room'];

export default function MobileVacuumZoneRunner() {
  const [order, setOrder] = useState<RoomId[]>(['hall', 'living', 'kitchen', 'bedroom']);
  const [settings, setSettings] = useState(SETTINGS);
  const [mode, setMode] = useState<Mode>('plan');
  const [elapsed, setElapsed] = useState(0);
  const [openId, setOpenId] = useState<RoomId>('kitchen');
  const [isOpen, setIsOpen] = useState(false);

  const legs = useMemo(() => {
    let start = 0;
    let from = DOCK;
    return order.map(id => {
      const room = roomOf(id);
      const minutes = minutesFor(room, settings[id]);
      const leg: Leg = {id, points: routeFor(room, from), start, minutes};
      start += minutes;
      from = room.door[0];
      return leg;
    });
  }, [order, settings]);
  const total = legs.reduce((sum, leg) => sum + leg.minutes, 0);

  useEffect(() => {
    if (mode !== 'run') return undefined;
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last: number | null = null;
    let frame = 0;
    const tick = (time: number) => {
      if (last == null) last = time;
      const passed = time - last;
      if (passed >= (isCalm ? 900 : 16)) {
        last = time;
        setElapsed(now => Math.min(total, now + Math.min(passed, 1000) / 340));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, total]);

  if (mode === 'run' && elapsed >= total) setMode('done');

  const isPlanning = mode === 'plan';
  const current = legs.find(leg => elapsed < leg.start + leg.minutes);
  const toggle = (id: RoomId) => setOrder(all => (all.includes(id) ? all.filter(each => each !== id) : [...all, id]));
  const rest = ROOMS.filter(room => !order.includes(room.id));
  const left = Math.ceil(total - elapsed);

  const room = roomOf(openId);
  const setting = settings[openId];
  const place = order.indexOf(openId);
  const move = (by: number) =>
    setOrder(all => {
      const next = all.filter(id => id !== openId);
      next.splice(place + by, 0, openId);
      return next;
    });
  const change = (patch: Partial<Setting>) => setSettings(all => ({...all, [openId]: {...all[openId], ...patch}}));

  const title = {
    plan: order.length === 0 ? 'Tap a room to start' : \`\${WORDS[order.length]}, \${total} minutes\`,
    run: \`Cleaning \${current ? roomOf(current.id).the : ''}\`,
    paused: \`Stopped in \${current ? roomOf(current.id).the : ''}\`,
    done: 'All clean',
  }[mode];
  const under = {
    plan: order.length === 0 ? 'The hall needs it most.' : \`Back on its dock at \${clockAfter(total)}.\`,
    run: \`\${left} \${left === 1 ? 'minute' : 'minutes'} left, back at \${clockAfter(total)}.\`,
    paused: \`\${left} minutes still to do.\`,
    done: \`Back on its dock at \${clockAfter(total)}. The cat slept through it.\`,
  }[mode];

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Mark />
          <Heading level={1} xstyle={[shell.grow, shell.brand]}>
            Whirlet
          </Heading>
          <span {...stylex.props(s.battery)}>
            <Icon icon={BatteryMediumIcon} size="md" />
            {Math.round(86 - elapsed * 0.6)}%
          </span>
        </header>
        <Plan order={order} legs={legs} elapsed={elapsed} isPlanning={isPlanning} onToggle={toggle} />

        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.head)}>
            <Heading level={2} xstyle={shell.title}>
              {title}
            </Heading>
            <p {...stylex.props(shell.note)}>{under}</p>
          </div>
          <ul {...stylex.props(s.list)}>
            {[...order.map(roomOf), ...(isPlanning ? rest : [])].map(each => {
              const index = order.indexOf(each.id);
              const isIn = index >= 0;
              const leg = legs.find(one => one.id === each.id);
              const done = leg && !isPlanning ? Math.max(0, Math.min(1, (elapsed - leg.start) / leg.minutes)) : 0;
              const own = settings[each.id];
              const number = done >= 1 ? <Icon icon={CheckIcon} size="sm" strokeWidth={3} /> : isIn ? index + 1 : <Icon icon={PlusIcon} size="sm" />;
              return (
                <li key={each.id} {...stylex.props(s.row)}>
                  {isPlanning ? (
                    <button type="button" aria-label={isIn ? \`Leave out \${each.the}\` : \`Add \${each.the}\`} {...stylex.props(shell.tap, s.toggle)} onClick={() => toggle(each.id)}>
                      <span {...stylex.props(s.dot, isIn && s.dotOn)}>{number}</span>
                    </button>
                  ) : (
                    <span {...stylex.props(s.toggle)}>
                      <span {...stylex.props(s.dot, done > 0 && s.dotOn, done >= 1 && s.dotDone)}>{number}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!isPlanning}
                    {...stylex.props(shell.tap, s.main, !isPlanning && s.mainRun)}
                    onClick={() => {
                      setOpenId(each.id);
                      setIsOpen(true);
                    }}>
                    <span>
                      <span {...stylex.props(s.name, !isIn && s.nameOff)}>{each.name}</span>
                      {done > 0 && done < 1 ? (
                        <span {...stylex.props(s.track)} style={{display: 'block'}}>
                          <span {...stylex.props(s.fill)} style={{width: \`\${done * 100}%\`}} />
                        </span>
                      ) : (
                        <span {...stylex.props(shell.note)}>
                          {done >= 1 ? 'Done' : isIn ? \`\${POWER[own.power].label}\${own.isTwice ? ', twice over' : ''}\` : each.days === 0 ? 'Cleaned today' : each.days === 1 ? 'Cleaned yesterday' : \`Cleaned \${each.days} days ago\`}
                        </span>
                      )}
                    </span>
                    <span {...stylex.props(s.time, !isIn && s.nameOff)}>{minutesFor(each, own)} min</span>
                    {isPlanning && <Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </main>

        <footer {...stylex.props(shell.dock)}>
          {isPlanning && (
            <Button label="Send it off" variant="primary" width="100%" isDisabled={order.length === 0} xstyle={shell.cta} onClick={() => setMode('run')} />
          )}
          {(mode === 'run' || mode === 'paused') && (
            <div {...stylex.props(s.pair)}>
              <Button
                label="Call it home"
                variant="secondary"
                xstyle={shell.cta}
                onClick={() => {
                  setMode('plan');
                  setElapsed(0);
                }}
              />
              <Button
                label={mode === 'run' ? 'Pause' : 'Carry on'}
                variant="primary"
                icon={<Icon icon={mode === 'run' ? PauseIcon : PlayIcon} size="sm" />}
                xstyle={shell.cta}
                onClick={() => setMode(mode === 'run' ? 'paused' : 'run')}
              />
            </div>
          )}
          {mode === 'done' && (
            <Button
              label="Plan another run"
              variant="secondary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setMode('plan');
                setElapsed(0);
              }}
            />
          )}
        </footer>
      </div>

      <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label={room.name} height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {room.name}, {minutesFor(room, setting)} minutes
            </Heading>
            <p {...stylex.props(shell.note)}>{{wood: 'Wooden floor', tile: 'Tiled floor', rug: 'Carpet'}[room.floor]}, {room.days === 0 ? 'cleaned today' : room.days === 1 ? 'cleaned yesterday' : \`cleaned \${room.days} days ago\`}</p>
          </div>
          <SegmentedControl label="Power" layout="fill" size="lg" value={setting.power} onChange={value => change({power: value as Power})}>
            {(Object.keys(POWER) as Power[]).map(power => (
              <SegmentedControlItem key={power} value={power} label={POWER[power].label} style={{minHeight: 44}} />
            ))}
          </SegmentedControl>
          <Switch label="Go over it twice" value={setting.isTwice} onChange={isTwice => change({isTwice})} labelPosition="start" labelSpacing="spread" width="100%" style={{minHeight: 44}} />
          {place >= 0 ? (
            <div {...stylex.props(s.order)}>
              <button type="button" disabled={place === 0} {...stylex.props(shell.tap, s.move)} onClick={() => move(-1)}>
                Do it sooner
              </button>
              <button type="button" disabled={place === order.length - 1} {...stylex.props(shell.tap, s.move)} onClick={() => move(1)}>
                Do it later
              </button>
            </div>
          ) : (
            <button type="button" {...stylex.props(shell.tap, s.move)} onClick={() => toggle(openId)}>
              Add it to this run
            </button>
          )}
          <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsOpen(false)} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};