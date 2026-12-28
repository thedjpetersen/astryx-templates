var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Venue Seat Picker: choose where to sit by seeing what you would see.
 *
 * Frame: LayoutHeader (mark, concert, date) | LayoutContent: price filter and a
 * plan of the whole hall | LayoutPanel end 380: the view from the seat under your
 * pointer, your tickets, and the total.
 *
 * Every seat has a real place in the hall: how far back, how far to the side and
 * how high. The view is worked out from that point, so moving along a row turns
 * the stage and moving up a balcony looks down on it. The heads in front of you
 * are the seats in front of you.
 *
 * Responsive contract:
 * - >=1040px: plan left, view and tickets right.
 * - <1040px: plan, then view, then tickets, with the total pinned to the bottom.
 * - <640px: the plan starts whole; a tap zooms in, the next tap picks a seat.
 *
 * Container policy: the plan and the view are pictures. Tickets are plain rows.
 *
 * Color policy: teal is the accent, and its shades are the five prices, darker
 * for dearer. Picked seats are the only thing in black or white.
 *
 * Fixture policy: invented hall and concert. Sold seats come from a fixed
 * sequence; nothing is loaded.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {CheckIcon, MinusIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= THE HALL, one unit is about 4 inches =============

/** Rows are arcs around a point behind the stage. The stage edge is y = 0. */
const CENTER_Y = -56;
const PITCH = 9.2;

interface Section {
  id: string;
  name: string;
  /** Degrees either side of straight back. */
  from: number;
  to: number;
  first: number;
  rows: number;
  gap: number;
  floor: number;
  rise: number;
}

const SECTIONS: Section[] = [
  {id: 'main-l', name: 'Main floor, left', from: -41, to: -14.5, first: 86, rows: 12, gap: 10, floor: 0, rise: 0.9},
  {id: 'main-c', name: 'Main floor', from: -12, to: 12, first: 86, rows: 12, gap: 10, floor: 0, rise: 0.9},
  {id: 'main-r', name: 'Main floor, right', from: 14.5, to: 41, first: 86, rows: 12, gap: 10, floor: 0, rise: 0.9},
  {id: 'side-l', name: 'Side balcony, left', from: -79, to: -49, first: 132, rows: 2, gap: 10, floor: 48, rise: 5},
  {id: 'side-r', name: 'Side balcony, right', from: 49, to: 79, first: 132, rows: 2, gap: 10, floor: 48, rise: 5},
  {id: 'bal-l', name: 'Balcony, left', from: -45, to: -16, first: 226, rows: 5, gap: 10, floor: 52, rise: 5},
  {id: 'bal-c', name: 'Balcony', from: -14.4, to: 14.4, first: 226, rows: 5, gap: 10, floor: 52, rise: 5},
  {id: 'bal-r', name: 'Balcony, right', from: 16, to: 45, first: 226, rows: 5, gap: 10, floor: 52, rise: 5},
  {id: 'top-l', name: 'Upper balcony, left', from: -46, to: -16.2, first: 296, rows: 6, gap: 10, floor: 98, rise: 6.5},
  {id: 'top-c', name: 'Upper balcony', from: -15, to: 15, first: 296, rows: 6, gap: 10, floor: 98, rise: 6.5},
  {id: 'top-r', name: 'Upper balcony, right', from: 16.2, to: 46, first: 296, rows: 6, gap: 10, floor: 98, rise: 6.5},
];

const PRICES = [148, 112, 79, 48, 29];

interface Seat {
  id: string;
  section: number;
  row: number;
  /** Place along the row, from the left as you face the stage. */
  place: number;
  x: number;
  y: number;
  z: number;
  far: number;
  turn: number;
  price: number;
  isSold: boolean;
  worth: number;
}

function onArc(radius: number, degrees: number): [number, number] {
  const turn = (degrees * Math.PI) / 180;
  return [radius * Math.sin(turn), CENTER_Y + radius * Math.cos(turn)];
}

function priceStep(section: Section, row: number): number {
  if (section.id === 'main-c') return row < 2 ? 1 : row < 10 ? 0 : 1;
  if (section.id.startsWith('main')) return row < 8 ? 1 : 2;
  if (section.id === 'bal-c') return row < 3 ? 1 : 2;
  if (section.id.startsWith('bal')) return row < 2 ? 2 : 3;
  if (section.id.startsWith('side')) return 2;
  return section.id === 'top-c' && row < 3 ? 3 : row < 2 ? 3 : 4;
}

const SEATS: Seat[] = (() => {
  const seats: Seat[] = [];
  let seed = 90210;
  SECTIONS.forEach((section, sectionAt) => {
    for (let row = 0; row < section.rows; row += 1) {
      const radius = section.first + row * section.gap;
      const wide = ((section.to - section.from) * Math.PI * radius) / 180;
      const count = Math.floor(wide / PITCH);
      const step = (section.to - section.from) / count;
      let run = 0;
      for (let place = 0; place < count; place += 1) {
        const turn = section.from + step * (place + 0.5);
        const [x, y] = onArc(radius, turn);
        const worth = 1 - Math.abs(turn) / 95 - Math.abs(Math.hypot(x, y + 20) - 130) / 420 - section.floor / 900;
        // Seats sell in twos and threes, the good ones first.
        if (run === 0) {
          seed = (seed * 48271) % 2147483647;
          run = 1 + (seed % 3);
          seed = (seed * 48271) % 2147483647;
          if (seed % 1000 > 180 + worth * 560) run = -run;
        }
        seats.push({
          id: \`\${section.id}-\${row}-\${place}\`, section: sectionAt, row, place, x, y, turn, worth,
          z: section.floor + row * section.rise,
          far: Math.round((Math.hypot(x, y + 14) * 4) / 12),
          price: priceStep(section, row),
          isSold: run > 0,
        });
        run += run > 0 ? -1 : 1;
      }
    }
  });
  return seats;
})();

const BY_ID = new Map(SEATS.map(seat => [seat.id, seat]));
const rowName = (seat: Seat) => 'ABCDEFGHIJKLM'[seat.row];

/** The best run of seats side by side, or null. */
function bestTogether(count: number, isAllowed: (seat: Seat) => boolean): Seat[] | null {
  let best: Seat[] | null = null;
  let most = -Infinity;
  for (let at = 0; at + count <= SEATS.length; at += 1) {
    const group = SEATS.slice(at, at + count);
    const isRow = group.every((seat, index) => seat.section === group[0].section && seat.row === group[0].row && seat.place === group[0].place + index);
    if (!isRow || !group.every(seat => !seat.isSold && isAllowed(seat))) continue;
    const worth = group.reduce((sum, seat) => sum + seat.worth, 0) / count;
    if (worth > most) {
      most = worth;
      best = group;
    }
  }
  return best;
}

const FEE = 6;
const MOST = 8;
const FIRST_PICK = (bestTogether(2, () => true) ?? []).map(seat => seat.id);
const dollars = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

// ============= THE VIEW FROM A SEAT =============

const VIEW = {wide: 380, tall: 236, zoom: 330};
type Point = [x: number, y: number, z: number];

/** Turns a place in the hall into a place in the picture. */
function lensFrom(seat: Seat): (point: Point) => {x: number; y: number; scale: number} | null {
  const eye: Point = [seat.x, seat.y, seat.z + 12.5];
  const look: Point = [0, -16, 15];
  const ahead: Point = [look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]];
  const long = Math.hypot(...ahead);
  const f: Point = [ahead[0] / long, ahead[1] / long, ahead[2] / long];
  const flat = Math.hypot(f[0], f[1]);
  // Right hand side when facing the stage.
  const r: Point = [-f[1] / flat, f[0] / flat, 0];
  const u: Point = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const up: Point = u[2] < 0 ? [-u[0], -u[1], -u[2]] : u;
  return ([x, y, z]) => {
    const d: Point = [x - eye[0], y - eye[1], z - eye[2]];
    const deep = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    if (deep < 5) return null;
    const scale = VIEW.zoom / deep;
    return {x: VIEW.wide / 2 + (d[0] * r[0] + d[1] * r[1]) * scale, y: VIEW.tall * 0.5 - (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) * scale, scale};
  };
}

const STAGE_TOP = 9;
const SHELL: Point[] = [[-66, 0, 0], [-48, -46, 0], [48, -46, 0], [66, 0, 0]];
const SHELL_TALL = 74;

interface Player {
  at: Point;
  kind: 'strings' | 'winds' | 'brass';
}

const PLAYERS: Player[] = [
  {radius: 13, count: 8, lift: 0, kind: 'strings'}, {radius: 21, count: 12, lift: 0, kind: 'strings'}, {radius: 29, count: 15, lift: 2, kind: 'strings'}, {radius: 36, count: 13, lift: 5, kind: 'winds'}, {radius: 42, count: 11, lift: 9, kind: 'brass'},
].flatMap(({radius, count, lift, kind}) =>
  Array.from({length: count}, (_, index): Player => {
    const spread = kind === 'strings' ? 78 : 52;
    const turn = ((-spread + (2 * spread * index) / (count - 1)) * Math.PI) / 180;
    return {at: [radius * Math.sin(turn) * 1.15, -3 - radius * Math.cos(turn), STAGE_TOP + lift], kind: kind as Player['kind']};
  }),
);

const PLAYER_INK: Record<Player['kind'], string> = {strings: '#C98A4B', winds: '#3B3330', brass: '#F2C75C'};

function SeatView({seat}: {seat: Seat}) {
  const lens = lensFrom(seat);
  const shape = (points: Point[]) => {
    const drawn = points.map(lens);
    return drawn.some(point => point === null) ? '' : \`M\${drawn.map(point => \`\${point?.x.toFixed(1)} \${point?.y.toFixed(1)}\`).join('L')}Z\`;
  };
  const wall = (from: Point, to: Point) => shape([from, to, [to[0], to[1], SHELL_TALL], [from[0], from[1], SHELL_TALL]]);
  const floorAt = ([x, y]: Point): Point => [x, y, STAGE_TOP];
  const section = SECTIONS[seat.section];
  // Heads of the people in front, nearest last.
  const heads = SEATS.filter(one => one.section >= 0 && Math.abs(SECTIONS[one.section].floor - section.floor) < 6 && one.row < seat.row && one.row >= seat.row - 6 && Math.abs(one.turn - seat.turn) < 34)
    .sort((one, two) => one.row - two.row);
  const railSteps = Array.from({length: 25}, (_, index) => {
    const [x, y] = onArc(section.first - 7, Math.max(-88, Math.min(88, seat.turn - 48 + index * 4)));
    return lens([x, y, section.floor + 5]);
  }).filter(point => point !== null);
  const railWide = railSteps.length ? Math.max(2.5, 2.6 * (railSteps[12]?.scale ?? 1)) : 0;
  const conductor = lens([0, -4, STAGE_TOP + 3]);

  return (
    <svg viewBox={\`0 0 \${VIEW.wide} \${VIEW.tall}\`} role="img" aria-label={\`The stage from \${section.name}, row \${rowName(seat)}, seat \${seat.place + 1}\`} {...stylex.props(s.view)}>
      <defs>
        <linearGradient id="hall-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#17110E" />
          <stop offset="1" stopColor="#2B1D17" />
        </linearGradient>
        <radialGradient id="hall-light" cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#FFDFA6" stopOpacity="0.4" />
          <stop offset="1" stopColor="#FFDFA6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={VIEW.wide} height={VIEW.tall} fill="url(#hall-dark)" />
      <path d={wall(SHELL[1], SHELL[2])} fill="#B67F4B" />
      <path d={wall(SHELL[0], SHELL[1])} fill="#8F5F37" />
      <path d={wall(SHELL[2], SHELL[3])} fill="#8F5F37" />
      {[-0.66, -0.33].map(share => (
        <path key={share} d={\`\${shape([[-66 + (1 + share) * 18, (1 + share) * -46, 0], [-66 + (1 + share) * 18, (1 + share) * -46, SHELL_TALL], [-66 + (1 + share) * 18 + 0.6, (1 + share) * -46, SHELL_TALL], [-66 + (1 + share) * 18 + 0.6, (1 + share) * -46, 0]])}\${shape([[66 - (1 + share) * 18, (1 + share) * -46, 0], [66 - (1 + share) * 18, (1 + share) * -46, SHELL_TALL], [66 - (1 + share) * 18 - 0.6, (1 + share) * -46, SHELL_TALL], [66 - (1 + share) * 18 - 0.6, (1 + share) * -46, 0]])}\`} fill="#6F4727" />
      ))}
      {Array.from({length: 27}, (_, index) => {
        const x = -33.800 + index * 2.6;
        const tall = 48 + 17 * Math.abs(Math.cos((index / 26) * Math.PI));
        return <path key={index} d={shape([[x - 1, -45.500, 30], [x + 1, -45.500, 30], [x + 1, -45.500, tall], [x - 1, -45.500, tall]])} fill={index % 2 ? '#E7C98E' : '#CDA968'} />;
      })}
      <path d={shape(SHELL.map(floorAt))} fill="#DDA463" />
      <path d={shape([[-66, 0, 0], [66, 0, 0], [66, 0, STAGE_TOP], [-66, 0, STAGE_TOP]])} fill="#5F3B22" />
      {[...PLAYERS]
        .map(player => ({player, spot: lens(player.at)}))
        .sort((one, two) => (one.spot?.scale ?? 0) - (two.spot?.scale ?? 0))
        .map(({player, spot}, index) =>
          spot === null ? null : (
            <g key={index}>
              <path d={\`M\${spot.x - 2.700 * spot.scale} \${spot.y}q0 \${-8.500 * spot.scale} \${2.700 * spot.scale} \${-8.500 * spot.scale}t\${2.700 * spot.scale} \${8.500 * spot.scale}Z\`} fill="#1E1A1D" />
              <circle cx={spot.x} cy={spot.y - 9.800 * spot.scale} r={1.700 * spot.scale} fill={index % 3 === 0 ? '#8C5A3C' : index % 3 === 1 ? '#E3B08C' : '#C58B66'} />
              <ellipse cx={spot.x + 1.200 * spot.scale} cy={spot.y - 5 * spot.scale} rx={0.950 * spot.scale} ry={2 * spot.scale} fill={PLAYER_INK[player.kind]} transform={\`rotate(28 \${spot.x} \${spot.y - 5 * spot.scale})\`} />
            </g>
          ),
        )}
      {conductor && (
        <g>
          <path d={\`M\${conductor.x - 3 * conductor.scale} \${conductor.y}l\${0.800 * conductor.scale} \${-13 * conductor.scale}h\${4.400 * conductor.scale}l\${0.800 * conductor.scale} \${13 * conductor.scale}Z\`} fill="#0E0C0E" />
          <path d={\`M\${conductor.x + 2 * conductor.scale} \${conductor.y - 12 * conductor.scale}l\${5 * conductor.scale} \${-3.500 * conductor.scale}M\${conductor.x - 2 * conductor.scale} \${conductor.y - 12 * conductor.scale}l\${-4.500 * conductor.scale} \${-2 * conductor.scale}\`} stroke="#0E0C0E" strokeWidth={1.700 * conductor.scale} strokeLinecap="round" />
          <circle cx={conductor.x} cy={conductor.y - 15 * conductor.scale} r={1.900 * conductor.scale} fill="#3A2A20" />
        </g>
      )}
      <rect width={VIEW.wide} height={VIEW.tall} fill="url(#hall-light)" />
      {heads.map(one => {
        const spot = lens([one.x, one.y, one.z + 8.500]);
        if (!spot) return null;
        const size = Math.min(30, 2.300 * spot.scale);
        return <path key={one.id} d={\`M\${spot.x - size * 2} \${spot.y + size * 5}V\${spot.y + size * 2.200}q0 \${-size} \${size * 1.300} \${-size}a\${size} \${size * 1.150} 0 1 1 \${size * 1.400} 0q\${size * 1.300} 0 \${size * 1.300} \${size}V\${spot.y + size * 5}Z\`} fill={\`hsl(18 \${20 - (seat.row - one.row)}% \${8 + (seat.row - one.row) * 1.5}%)\`} />;
      })}
      {section.floor > 0 && railSteps.length > 1 && <path d={\`M\${railSteps.map(point => \`\${point.x.toFixed(1)} \${point.y.toFixed(1)}\`).join('L')}\`} fill="none" stroke="#C99A55" strokeWidth={railWide} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0B5E68, #6CC9D3)',
  '--color-text-accent': 'light-dark(#0B5E68, #7ED3DC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04262B)',
  '--color-accent-muted': 'light-dark(#E6F1F2, #1A2B2D)',
  '--color-background-body': 'light-dark(#FFFFFF, #131516)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131516)',
  '--color-text-secondary': 'light-dark(#5B6467, #A4ACAF)',
  '--hall-0': 'light-dark(#0B4F59, #B5EEF4)',
  '--hall-1': 'light-dark(#1F7F8B, #6FC6D0)',
  '--hall-2': 'light-dark(#55A7B0, #4498A3)',
  '--hall-3': 'light-dark(#8FC7CC, #2F6F79)',
  '--hall-4': 'light-dark(#BCDDE0, #274F57)',
  '--hall-sold': 'light-dark(#DDE1E2, #2B3033)',
  '--hall-ground': 'light-dark(#F4F6F6, #191C1D)',
  '--hall-slab': 'light-dark(#FFFFFF, #212527)',
  '--hall-stage': 'light-dark(#EBD3B4, #6B4C30)',
  '--hall-stage-ink': 'light-dark(#5A3B1C, #F0D9BA)',
  '--hall-stage-line': 'light-dark(#D6B78F, #86633F)',
  '--hall-pick': 'light-dark(#111416, #FFFFFF)',
  '--hall-pick-ink': 'light-dark(#FFFFFF, #111416)',
} as CSSProperties;

const NO_END = '@media (max-width: 1039px)';
const PHONE = '@media (max-width: 639px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  words: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  main: {display: 'flex', flexDirection: 'column', height: {default: '100%', [NO_END]: 'auto'}},

  // ---- prices ----
  bar: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 20, rowGap: 10, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 12},
  prices: {display: 'flex', gap: {default: 6, [PHONE]: 4}, flexGrow: {default: 0, [PHONE]: 1}},
  price: {display: 'flex', flexGrow: {default: 0, [PHONE]: 1}, justifyContent: 'center', alignItems: 'center', gap: 7, height: 34, paddingInline: {default: 12, [PHONE]: 6}, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: 17, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontFamily: 'inherit', fontSize: 14, fontWeight: 600, color: 'inherit', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 1},
  priceOff: {color: 'var(--color-text-secondary)', fontWeight: 400, borderColor: 'var(--color-border)', textDecorationLine: 'line-through'},
  dot: {width: 12, height: 12, borderRadius: 6, flexShrink: 0},
  ink: (color: string) => ({backgroundColor: color}),
  dim: {opacity: 0.3},
  party: {display: 'flex', alignItems: 'center', gap: 4},
  partyCount: {minWidth: 68, textAlign: 'center', fontSize: 14, whiteSpace: 'nowrap'},
  gapStart: {marginInlineStart: 8, flexShrink: 0},

  // ---- plan ----
  planBox: {position: 'relative', flexGrow: 1, minHeight: 0, backgroundColor: 'var(--hall-ground)'},
  scroller: {position: {default: 'absolute', [NO_END]: 'relative'}, inset: 0, overflow: 'auto', height: {default: 'auto', [NO_END]: 560, [PHONE]: 318}, scrollbarWidth: 'none', outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'}, outlineOffset: -3},
  plan: (size: string) => ({display: 'block', width: size, height: size, fontFamily: 'inherit', userSelect: 'none'}),
  seats: {cursor: 'pointer'},
  zoom: {position: 'absolute', insetBlockEnd: 14, insetInlineEnd: 14, display: 'flex', gap: 4, padding: 4, borderRadius: 24, backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-low)'},

  // ---- panel ----
  view: {display: 'block', width: '100%', height: 'auto', maxHeight: 420, backgroundColor: '#17110E'},
  side: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 16, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 18, maxWidth: {default: 'none', [NO_END]: 640}, marginInline: 'auto'},
  seatTitle: {fontSize: 19, lineHeight: '25px', letterSpacing: '-0.01em'},
  where: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  wherePrice: {fontSize: 19, lineHeight: '25px', fontWeight: 600},
  sideTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 4},
  rows: {margin: 0, padding: 0, listStyle: 'none'},
  ticket: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto 32px', alignItems: 'center', columnGap: 8, minHeight: 52, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  strong: {fontWeight: 600},
  sum: {display: 'flex', justifyContent: 'space-between', gap: 12, margin: 0, fontSize: 14, lineHeight: '26px'},
  figure: {margin: 0},
  total: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 19, lineHeight: '26px', fontWeight: 650, marginBlockStart: 4, marginBlockEnd: 12},
  totals: {margin: 0, paddingBlockStart: 8, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  done: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, lineHeight: '22px', fontWeight: 600, color: 'var(--color-text-accent)'},
  dock: {position: 'sticky', insetBlockEnd: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingInline: 16, paddingBlock: 12, backgroundColor: 'var(--color-background-surface)', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  dockTotal: {fontSize: 18, lineHeight: '24px', fontWeight: 650},
});

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <rect x="9.500" y="5.500" width="9" height="4" rx="1.300" fill="var(--color-on-accent)" />
      <path d="M8.500 14.500q5.500 3 11 0M6.500 18.500q7.500 4.300 15 0M5 22.300q9 5 18 0" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const PLAN = {left: -262, top: -58, wide: 524, tall: 368};

function slab(section: Section): string {
  const inner = section.first - 7;
  const outer = section.first + (section.rows - 1) * section.gap + 7;
  const [ax, ay] = onArc(inner, section.from - 0.6);
  const [bx, by] = onArc(inner, section.to + 0.6);
  const [cx, cy] = onArc(outer, section.to + 0.6);
  const [dx, dy] = onArc(outer, section.from - 0.6);
  return \`M\${ax} \${ay}A\${inner} \${inner} 0 0 0 \${bx} \${by}L\${cx} \${cy}A\${outer} \${outer} 0 0 1 \${dx} \${dy}Z\`;
}

const LABELS: [string, number][] = [['Main floor', 19], ['Balcony', 154], ['Upper balcony', 225]];

/** The stage, tiers and seats. Sold seats never change, so they are drawn once. */
const HALL_ART = (
  <g>
    {SECTIONS.map(section => (
      <path key={section.id} d={slab(section)} fill="var(--hall-slab)" stroke="var(--hall-slab)" strokeWidth="5" strokeLinejoin="round" />
    ))}
    <path d="M-66 0-48 -46H48L66 0Q0 13-66 0Z" fill="var(--hall-stage)" stroke="var(--hall-stage)" strokeWidth="5" strokeLinejoin="round" />
    {[16, 26, 36].map(radius => (
      <path key={radius} d={\`M\${-radius * 1.150} -5A\${radius * 1.150} \${radius} 0 0 1 \${radius * 1.150} -5\`} fill="none" stroke="var(--hall-stage-line)" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 6" />
    ))}
    {SEATS.filter(seat => seat.isSold).map(seat => (
      <circle key={seat.id} cx={seat.x.toFixed(1)} cy={seat.y.toFixed(1)} r="2.200" fill="var(--hall-sold)" />
    ))}
  </g>
);

// ============= PAGE =============

export default function VenueSeatPicker() {
  const hasEnd = useMediaQuery('(min-width: 1040px)', true);
  const isPhone = useMediaQuery('(max-width: 639px)', false);
  const [picked, setPicked] = useState(FIRST_PICK);
  const [off, setOff] = useState<number[]>([]);
  const [count, setCount] = useState(2);
  const [looking, setLooking] = useState<string | null>(null);
  const [focus, setFocus] = useState(FIRST_PICK[0]);
  const [zoom, setZoom] = useState(1);
  const [aim, setAim] = useState<[number, number] | null>(null);
  const [isHeld, setIsHeld] = useState(false);
  const [says, setSays] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const tickets = picked.flatMap(id => BY_ID.get(id) ?? []);
  const seen = BY_ID.get(looking ?? '') ?? BY_ID.get(focus) ?? SEATS[0];
  const sum = tickets.reduce((total, seat) => total + PRICES[seat.price], 0);
  const total = sum + tickets.length * FEE;
  const isOpen = (seat: Seat) => !seat.isSold && !off.includes(seat.price);

  // After zooming, bring the tapped spot to the middle.
  useEffect(() => {
    const view = box.current;
    if (!view || !aim) return;
    const drawn = Math.min(view.clientWidth / PLAN.wide, view.clientHeight / PLAN.tall) * zoom;
    view.scrollLeft = view.scrollWidth / 2 + (aim[0] - (PLAN.left + PLAN.wide / 2)) * drawn - view.clientWidth / 2;
    view.scrollTop = view.scrollHeight / 2 + (aim[1] - (PLAN.top + PLAN.tall / 2)) * drawn - view.clientHeight / 2;
  }, [zoom, aim]);

  const toggle = (seat: Seat) => {
    if (!isOpen(seat) && !picked.includes(seat.id)) return;
    setFocus(seat.id);
    setIsHeld(false);
    if (picked.includes(seat.id)) setPicked(picked.filter(id => id !== seat.id));
    else if (picked.length >= MOST) setSays(\`You can pick up to \${MOST} seats.\`);
    else setPicked([...picked, seat.id]);
  };

  const spotUnder = (event: MouseEvent<SVGSVGElement>): [number, number] => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = Math.min(bounds.width / PLAN.wide, bounds.height / PLAN.tall);
    return [PLAN.left + PLAN.wide / 2 + (event.clientX - bounds.left - bounds.width / 2) / scale, PLAN.top + PLAN.tall / 2 + (event.clientY - bounds.top - bounds.height / 2) / scale];
  };
  const seatNear = ([x, y]: [number, number]): Seat | null => {
    let best: Seat | null = null;
    let least = 7;
    for (const seat of SEATS) {
      const away = Math.hypot(seat.x - x, seat.y - y);
      if (away < least) {
        least = away;
        best = seat;
      }
    }
    return best;
  };

  const onPress = (event: MouseEvent<SVGSVGElement>) => {
    const spot = spotUnder(event);
    setSays(null);
    if (isPhone && zoom === 1) {
      setAim(spot);
      setZoom(3.2);
      return;
    }
    const seat = seatNear(spot);
    if (seat) toggle(seat);
  };
  const onMove = (event: MouseEvent<SVGSVGElement>) => {
    if (isPhone) return;
    const seat = seatNear(spotUnder(event));
    const next = seat && isOpen(seat) ? seat.id : null;
    if (next !== looking) setLooking(next);
  };

  /** Arrow keys walk to the nearest open seat in that direction. */
  const onKey = (event: KeyboardEvent) => {
    const from = BY_ID.get(focus) ?? SEATS[0];
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle(from);
      return;
    }
    const way: Record<string, [number, number]> = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
    const go = way[event.key];
    if (!go) return;
    event.preventDefault();
    let best: Seat | null = null;
    let least = Infinity;
    for (const seat of SEATS) {
      if (seat.id === from.id || !isOpen(seat)) continue;
      const along = (seat.x - from.x) * go[0] + (seat.y - from.y) * go[1];
      const aside = Math.abs((seat.x - from.x) * go[1]) + Math.abs((seat.y - from.y) * go[0]);
      if (along < 3) continue;
      if (along + aside * 3 < least) {
        least = along + aside * 3;
        best = seat;
      }
    }
    if (best) setFocus(best.id);
  };

  const find = () => {
    const group = bestTogether(count, seat => !off.includes(seat.price));
    setIsHeld(false);
    if (!group) {
      setSays(\`No \${count} seats together at these prices.\`);
      return;
    }
    setSays(null);
    setPicked(group.map(seat => seat.id));
    setFocus(group[0].id);
    setAim([group[0].x, group[0].y]);
  };

  const side = (
    <div>
      <SeatView seat={seen} />
      <div {...stylex.props(s.side)}>
        <section>
          <div {...stylex.props(s.where)}>
            <Heading level={2} xstyle={s.seatTitle}>
              Row {rowName(seen)}, seat {seen.place + 1}
            </Heading>
            <span {...stylex.props(s.wherePrice)}>{dollars(PRICES[seen.price])}</span>
          </div>
          <p {...stylex.props(s.small)}>
            {SECTIONS[seen.section].name}, {seen.far} feet from the stage
          </p>
        </section>
        <section aria-live="polite">
          <Heading level={2} xstyle={s.sideTitle}>
            {tickets.length === 0 ? 'No seats picked' : tickets.length === 1 ? 'Your seat' : \`Your \${tickets.length} seats\`}
          </Heading>
          {tickets.length === 0 && <p {...stylex.props(s.small)}>Click a colored seat, or let us find the best ones.</p>}
          <ul {...stylex.props(s.rows)}>
            {tickets.map(seat => (
              <li key={seat.id} {...stylex.props(s.ticket)}>
                <span>
                  <span {...stylex.props(s.strong)}>
                    Row {rowName(seat)}, seat {seat.place + 1}
                  </span>
                  <span {...stylex.props(s.small)} style={{display: 'block'}}>
                    {SECTIONS[seat.section].name}
                  </span>
                </span>
                <span>{dollars(PRICES[seat.price])}</span>
                <IconButton label={\`Remove row \${rowName(seat)}, seat \${seat.place + 1}\`} icon={<Icon icon={XIcon} size="sm" />} variant="ghost" size="sm" onClick={() => toggle(seat)} />
              </li>
            ))}
          </ul>
          {tickets.length > 0 && (
            <dl {...stylex.props(s.totals)}>
              <div {...stylex.props(s.sum)}>
                <dt>Fees, {dollars(FEE)} each</dt>
                <dd {...stylex.props(s.figure)}>{dollars(tickets.length * FEE)}</dd>
              </div>
              <div {...stylex.props(s.total)}>
                <dt>Total</dt>
                <dd {...stylex.props(s.figure)}>{dollars(total)}</dd>
              </div>
            </dl>
          )}
          {isHeld ? (
            <p role="status" {...stylex.props(s.done)} style={{margin: 0}}>
              <Icon icon={CheckIcon} size="sm" color="inherit" />
              Held for you for 10 minutes
            </p>
          ) : (
            hasEnd && tickets.length > 0 && <Button label={\`Hold \${tickets.length === 1 ? 'this seat' : 'these seats'}\`} variant="primary" size="lg" width="100%" onClick={() => setIsHeld(true)} />
          )}
        </section>
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.words)}>
                <Heading level={1} xstyle={s.title}>
                  Mahler’s Second Symphony
                </Heading>
                <span {...stylex.props(s.note)}>Linden Hall, Friday, October 9, 8 PM</span>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Pick your seats">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.bar)}>
                <div role="group" aria-label="Prices to show" {...stylex.props(s.prices)}>
                  {PRICES.map((price, step) => {
                    const isOff = off.includes(step);
                    return (
                      <button key={price} type="button" aria-pressed={!isOff} aria-label={\`\${dollars(price)}, \${SEATS.filter(seat => seat.price === step && !seat.isSold).length} seats left\`} onClick={() => setOff(isOff ? off.filter(one => one !== step) : [...off, step])} {...stylex.props(s.price, isOff && s.priceOff)}>
                        <span aria-hidden="true" {...stylex.props(s.dot, s.ink(\`var(--hall-\${step})\`), isOff && s.dim)} />
                        {dollars(price)}
                      </button>
                    );
                  })}
                </div>
                <div {...stylex.props(s.party)}>
                  <IconButton label="Fewer seats" icon={<Icon icon={MinusIcon} size="sm" />} variant="ghost" isDisabled={count === 1} onClick={() => setCount(count - 1)} />
                  <span aria-live="polite" {...stylex.props(s.partyCount)}>
                    {count === 1 ? '1 person' : \`\${count} people\`}
                  </span>
                  <IconButton label="More seats" icon={<Icon icon={PlusIcon} size="sm" />} variant="ghost" isDisabled={count === MOST} onClick={() => setCount(count + 1)} />
                  <span {...stylex.props(s.gapStart)}>
                    <Button label="Find the best" variant="secondary" onClick={find} />
                  </span>
                </div>
                {says && (
                  <p role="status" {...stylex.props(s.small)}>
                    {says}
                  </p>
                )}
              </div>
              <div {...stylex.props(s.planBox)}>
                <div ref={box} tabIndex={0} role="application" aria-label={\`Seat plan. Row \${rowName(seen)}, seat \${seen.place + 1}, \${SECTIONS[seen.section].name}, \${dollars(PRICES[seen.price])}. Arrow keys move, Enter picks.\`} onKeyDown={onKey} {...stylex.props(s.scroller)}>
                  <svg viewBox={\`\${PLAN.left} \${PLAN.top} \${PLAN.wide} \${PLAN.tall}\`} onClick={onPress} onMouseMove={onMove} onMouseLeave={() => setLooking(null)} {...stylex.props(s.plan(\`\${zoom * 100}%\`), s.seats)}>
                    {HALL_ART}
                    <g textAnchor="middle" fontSize={isPhone ? 17 / zoom : 8.5}>
                      <text x="0" y="5" fontWeight="600" fill="var(--hall-stage-ink)">
                        Stage
                      </text>
                      {(isPhone && zoom === 1 ? LABELS.slice(1) : LABELS).map(([name, y]) => (
                        <text key={name} x="0" y={y} dy="0.36em" fill="var(--color-text-secondary)">
                          {name}
                        </text>
                      ))}
                    </g>
                    {SEATS.map(seat => (seat.isSold || picked.includes(seat.id) ? null : <circle key={seat.id} cx={seat.x.toFixed(1)} cy={seat.y.toFixed(1)} r={off.includes(seat.price) ? 2.2 : 3.7} fill={off.includes(seat.price) ? 'var(--hall-sold)' : \`var(--hall-\${seat.price})\`} />))}
                    {!picked.includes(seen.id) && <circle cx={seen.x} cy={seen.y} r="5.800" fill="none" stroke="var(--hall-pick)" strokeWidth="1.500" />}
                    {tickets.map(seat => (
                      <g key={seat.id}>
                        <circle cx={seat.x} cy={seat.y} r="4.700" fill="var(--hall-pick)" />
                        <path d={\`M\${seat.x - 1.9} \${seat.y + 0.1}l1.400 1.500 2.500 -2.900\`} fill="none" stroke="var(--hall-pick-ink)" strokeWidth="1.200" strokeLinecap="round" strokeLinejoin="round" />
                      </g>
                    ))}
                  </svg>
                </div>
                <div {...stylex.props(s.zoom)}>
                  <IconButton label="Zoom out" icon={<Icon icon={MinusIcon} size="sm" />} variant="ghost" isDisabled={zoom === 1} onClick={() => setZoom(Math.max(1, zoom - 1))} />
                  <IconButton
                    label="Zoom in"
                    icon={<Icon icon={PlusIcon} size="sm" />}
                    variant="ghost"
                    isDisabled={zoom >= 4}
                    onClick={() => {
                      setAim([seen.x, seen.y]);
                      setZoom(Math.min(4, zoom + 1));
                    }}
                  />
                </div>
              </div>
              {!hasEnd && side}
              {!hasEnd && tickets.length > 0 && (
                <div {...stylex.props(s.dock)}>
                  <div>
                    <div {...stylex.props(s.dockTotal)}>{dollars(total)}</div>
                    <div {...stylex.props(s.small)}>{tickets.length === 1 ? '1 seat with fees' : \`\${tickets.length} seats with fees\`}</div>
                  </div>
                  <Button label={isHeld ? 'Let them go' : 'Hold these seats'} variant={isHeld ? 'secondary' : 'primary'} size="lg" onClick={() => setIsHeld(!isHeld)} />
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={380} padding={0} label="Your seats">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};