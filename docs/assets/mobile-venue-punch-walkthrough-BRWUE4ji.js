var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Snagline, walking a hired venue before the doors open.
 *
 * Frame: the building with its roof off and a pin in everything that's wrong | the
 * room you're standing in | what's wrong in it, pictured | the next room.
 *
 * Tap the floor where the trouble is and say what it is, how much it matters and who
 * fixes it. Each side gets its own list out of the same walk. Anything that stops
 * you opening has to go before either of you can sign.
 *
 * Responsive contract: one 430px column at every width, full height. The building
 * scales with the column; the list scrolls under it.
 *
 * Color policy: the building has its own light and dark set. Red is only for what
 * stops you opening. The rest uses tokens and one blue.
 *
 * Fixture policy: one fixed walk of Riverside Hall, two days before a conference.
 */

import {useRef, useState} from 'react';
import type {CSSProperties, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, ClipboardCheckIcon, PlusIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';

const PALETTE = {
  '--stage': 'light-dark(#FFFFFF, #13151B)',
  '--lot': 'light-dark(#E9ECF3, #1B1E27)',
  '--color-accent': 'light-dark(#2747C4, #AFC0FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0F1C55)',
  '--color-accent-muted': 'light-dark(#E2E8FC, #262F55)',
  '--stop': 'light-dark(#C4231C, #FF8A80)',
  '--soon': 'light-dark(#9A5600, #FFC062)',
  '--fine': 'light-dark(#1E7245, #7FDCA8)',
  '--floor': 'light-dark(#F7F1E6, #2B2E39)',
  '--floor-on': 'light-dark(#FFDFA0, #6B5A34)',
  '--deck': 'light-dark(#E3E7D9, #252C2A)',
  '--deck-on': 'light-dark(#CBE59B, #4C6134)',
  '--wall-top': 'light-dark(#FFFFFF, #5A6072)',
  '--wall-left': 'light-dark(#CBD0DD, #3A3F4E)',
  '--wall-right': 'light-dark(#DDE1EA, #474D5E)',
  '--line': 'light-dark(#B9BFCE, #12141A)',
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

// ============= THE WALK =============

type RoomId = 'lobby' | 'bar' | 'green' | 'stage' | 'hall' | 'patio';

interface Room {
  id: RoomId;
  name: string;
  x: number;
  y: number;
  w: number;
  d: number;
}

/** In the order you walk them, in metres from the back corner. */
const ROOMS: Room[] = [
  {id: 'lobby', name: 'Lobby', x: 0, y: 6, w: 5, d: 3},
  {id: 'hall', name: 'Main hall', x: 5, y: 2, w: 7, d: 7},
  {id: 'stage', name: 'Stage', x: 5, y: 0, w: 7, d: 2},
  {id: 'green', name: 'Green room', x: 0, y: 0, w: 5, d: 3},
  {id: 'bar', name: 'Bar', x: 0, y: 3, w: 5, d: 3},
  {id: 'patio', name: 'Patio', x: 0, y: 9, w: 12, d: 2},
];

type Kind = 'light' | 'cable' | 'wall' | 'table' | 'step' | 'water' | 'tile' | 'exit';
type Level = 'stop' | 'soon' | 'nice';
type Owner = 'venue' | 'us';

const KINDS: Record<Kind, string> = {
  light: 'Light out',
  cable: 'Trip hazard',
  wall: 'Marked wall',
  table: 'Wobbly table',
  step: 'Loose step',
  water: 'Leak',
  tile: 'Cracked tile',
  exit: 'Exit sign',
};

const LEVELS: Record<Level, string> = {stop: 'Stops us opening', soon: 'Before Thursday', nice: 'If there’s time'};
const OWNERS: Record<Owner, string> = {venue: 'Riverside', us: 'Us'};

interface Snag {
  id: number;
  room: RoomId;
  x: number;
  y: number;
  kind: Kind;
  title: string;
  level: Level;
  owner: Owner;
  isFixed: boolean;
}

const SNAGS: Snag[] = [
  {id: 1, room: 'lobby', x: 1.1, y: 6.7, kind: 'wall', title: 'Scuffs by the coat check', level: 'nice', owner: 'venue', isFixed: false},
  {id: 2, room: 'lobby', x: 3.8, y: 7.6, kind: 'light', title: 'Desk light flickers', level: 'soon', owner: 'venue', isFixed: false},
  {id: 3, room: 'hall', x: 11.2, y: 4.4, kind: 'exit', title: 'East exit sign is dark', level: 'stop', owner: 'venue', isFixed: false},
  {id: 4, room: 'hall', x: 6.1, y: 3.6, kind: 'cable', title: 'Cable across the aisle', level: 'stop', owner: 'us', isFixed: false},
  {id: 5, room: 'hall', x: 7.4, y: 7.9, kind: 'table', title: 'Table 9 wobbles', level: 'soon', owner: 'venue', isFixed: false},
  {id: 6, room: 'stage', x: 6.0, y: 1.5, kind: 'step', title: 'Left step is loose', level: 'soon', owner: 'venue', isFixed: false},
  {id: 7, room: 'stage', x: 9.9, y: 1.2, kind: 'tile', title: 'Tape left from last night', level: 'nice', owner: 'us', isFixed: false},
  {id: 8, room: 'green', x: 2.6, y: 1.4, kind: 'light', title: 'Mirror bulb', level: 'soon', owner: 'venue', isFixed: true},
  {id: 9, room: 'bar', x: 1.6, y: 4.2, kind: 'water', title: 'Beer tap drips', level: 'soon', owner: 'venue', isFixed: false},
  {id: 10, room: 'bar', x: 3.6, y: 5.0, kind: 'tile', title: 'Cracked tile by the till', level: 'nice', owner: 'venue', isFixed: false},
  {id: 11, room: 'patio', x: 9.6, y: 10.1, kind: 'step', title: 'Ramp rail is loose', level: 'soon', owner: 'venue', isFixed: false},
];

const ORDER: Record<Level, number> = {stop: 0, soon: 1, nice: 2};
const byWeight = (a: Snag, b: Snag) => Number(a.isFixed) - Number(b.isFixed) || ORDER[a.level] - ORDER[b.level] || a.id - b.id;

// ============= BUILDING =============

const W = 390;
const H = 262;
const A = 15.8;
const B = 8.3;
const C = 14;
const CX = 187;
const CY = 48;

const iso = (x: number, y: number, z = 0): [number, number] => [CX + (x - y) * A, CY + (x + y) * B - z * C];
const poly = (...points: [number, number][]) => points.map(([x, y]) => \`\${x.toFixed(1)},\${y.toFixed(1)}\`).join(' ');

function Box({x, y, z = 0, w, d, h, top, left, right}: {x: number; y: number; z?: number; w: number; d: number; h: number; top: string; left: string; right: string}) {
  return (
    <g strokeLinejoin="round">
      <polygon points={poly(iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h))} fill={left} />
      <polygon points={poly(iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h))} fill={right} />
      <polygon points={poly(iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h))} fill={top} />
    </g>
  );
}

function Round({x, y, r, h, top, side}: {x: number; y: number; r: number; h: number; top: string; side: string}) {
  const [cx, cy] = iso(x, y, h);
  const rx = r * A * 1.35;
  const ry = r * B * 1.35;
  return (
    <g>
      <path d={\`M\${cx - 1.5} \${cy}v\${h * C}h3v\${-h * C}Z\`} fill={side} />
      <ellipse cx={cx} cy={cy + 1.800} rx={rx} ry={ry} fill={side} />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={top} />
    </g>
  );
}

const WALL = {top: 'var(--wall-top)', left: 'var(--wall-left)', right: 'var(--wall-right)'};
const WOOD = {top: '#C98F56', left: '#94602F', right: '#AC7440'};
const BLUE = {top: '#6F8CE8', left: '#3F58AE', right: '#5170CE'};
const DARK = {top: '#4B5166', left: '#2B2F3D', right: '#383D4E'};
const PINK = {top: '#E98BA0', left: '#B05A70', right: '#CC7087'};

/** Everything standing on the floors, back to front. */
function Fittings() {
  const chairs = [0, 1, 2].flatMap(row => [0, 1, 2, 3, 4, 5, 6].map(col => ({x: 6.3 + col * 0.72 + (col > 3 ? 0.5 : 0), y: 3.7 + row * 0.95})));
  return (
    <g>
      {/* Stage, against the back wall. */}
      <Box x={7} y={0.05} w={3.6} d={0.08} h={2.1} {...DARK} />
      <polygon points={poly(iso(7.15, 0.14, 1.95), iso(10.45, 0.14, 1.95), iso(10.45, 0.14, 0.35), iso(7.15, 0.14, 0.35))} fill="#B9C7FF" />
      <Box x={5.5} y={0.35} w={6.1} d={1.25} h={0.42} {...WOOD} />
      <Box x={6} y={0.7} z={0.42} w={0.35} d={0.35} h={0.8} {...DARK} />

      {/* Green room. */}
      <Box x={0.35} y={0.35} w={2} d={0.7} h={0.4} {...PINK} />
      <Box x={0.35} y={0.25} w={2} d={0.2} h={0.85} {...PINK} />
      <Round x={3.7} y={1.7} r={0.45} h={0.4} top="#FFFFFF" side="#A9B0C2" />

      <Box x={0} y={2.94} w={3.2} d={0.12} h={0.7} {...WALL} />
      <Box x={4.3} y={2.94} w={0.7} d={0.12} h={0.7} {...WALL} />

      {/* Bar, with the counter along the wall. */}
      <Box x={0.12} y={3.4} w={0.35} d={2.2} h={1.5} {...DARK} />
      <Box x={1.05} y={3.4} w={0.55} d={2.2} h={0.85} {...WOOD} />
      {[3.7, 4.35, 5].map(y => (
        <Round key={y} x={2.15} y={y} r={0.2} h={0.55} top="#6F8CE8" side="#3F58AE" />
      ))}

      <Box x={0} y={5.94} w={1.6} d={0.12} h={0.7} {...WALL} />
      <Box x={2.9} y={5.94} w={2.1} d={0.12} h={0.7} {...WALL} />
      <Box x={4.94} y={0} w={0.12} d={1.4} h={0.7} {...WALL} />
      <Box x={4.94} y={2.3} w={0.12} d={2.4} h={0.7} {...WALL} />
      <Box x={4.94} y={5.7} w={0.12} d={1.1} h={0.7} {...WALL} />

      {/* Main hall. */}
      {chairs.map(({x, y}) => (
        <Box key={\`\${x}-\${y}\`} x={x} y={y} w={0.42} d={0.36} h={0.32} {...BLUE} />
      ))}
      {[6.4, 8.5, 10.6].map(x => (
        <Round key={x} x={x} y={7.6} r={0.62} h={0.5} top="#FFFFFF" side="#A9B0C2" />
      ))}

      {/* Lobby. */}
      <Box x={1.7} y={7.2} w={1.9} d={0.55} h={0.75} {...WOOD} />
      <Box x={0.2} y={6.3} w={0.3} d={1.5} h={1.3} {...DARK} />

      <Box x={4.94} y={7.9} w={0.12} d={1.1} h={0.7} {...WALL} />
      <Box x={0} y={8.94} w={1.5} d={0.12} h={0.7} {...WALL} />
      <Box x={3} y={8.94} w={4.6} d={0.12} h={0.7} {...WALL} />
      <Box x={9.4} y={8.94} w={2.6} d={0.12} h={0.7} {...WALL} />

      {/* Patio. */}
      {[1.6, 4.6, 7.6].map(x => {
        const [cx, cy] = iso(x, 10, 1.5);
        return (
          <g key={x}>
            <path d={\`M\${cx} \${cy}v\${1.5 * C}\`} stroke="#8A6A45" strokeWidth="2.500" />
            <path d={\`M\${cx - 19} \${cy + 5}Q\${cx} \${cy - 15} \${cx + 19} \${cy + 5}Q\${cx} \${cy + 13} \${cx - 19} \${cy + 5}Z\`} fill="#EE9A4D" />
            <path d={\`M\${cx} \${cy - 5}Q\${cx - 7} \${cy} \${cx - 8} \${cy + 8.500}Q\${cx} \${cy + 10} \${cx + 8} \${cy + 8.500}Q\${cx + 7} \${cy} \${cx} \${cy - 5}Z\`} fill="#FFF4E3" />
          </g>
        );
      })}
    </g>
  );
}

function Pin({snag, number, isLoud}: {snag: Snag; number: number; isLoud: boolean}) {
  const [x, y] = iso(snag.x, snag.y);
  if (snag.isFixed) {
    return (
      <g transform={\`translate(\${x} \${y})\`} opacity={isLoud ? 1 : 0.7}>
        <circle r="8" fill="#1E7245" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M-3.500 0l2.500 2.500 4.500-5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }
  const fill = {stop: '#D3281F', soon: '#F2A72C', nice: '#FFFFFF'}[snag.level];
  const ink = {stop: '#FFFFFF', soon: '#33220A', nice: '#2A2F3D'}[snag.level];
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${isLoud ? 1 : 0.68})\`}>
      <ellipse rx="6" ry="3" fill="#000000" opacity="0.25" />
      <path d="M0 0C-3-8-13-13-13-24a13 13 0 0 1 26 0C13-13 3-8 0 0Z" fill={fill} stroke={snag.level === 'nice' ? '#2A2F3D' : '#FFFFFF'} strokeWidth="2" />
      {isLoud && (
        <text y="-18.500" textAnchor="middle" fontSize="15" fontWeight="800" fill={ink}>
          {number}
        </text>
      )}
    </g>
  );
}

const b = stylex.create({
  scene: {position: 'relative', flexShrink: 0, backgroundColor: 'var(--lot)'},
  svg: {display: 'block', width: '100%', height: 'auto', touchAction: 'manipulation'},
  floor: {cursor: 'pointer', transitionProperty: 'fill', transitionDuration: '260ms'},
});

function Building({snags, here, onRoom, onDrop}: {snags: Snag[]; here: Room; onRoom: (room: Room) => void; onDrop: (x: number, y: number) => void}) {
  const svg = useRef<SVGSVGElement | null>(null);
  const local = snags.filter(snag => snag.room === here.id).sort(byWeight);
  const others = snags.filter(snag => snag.room !== here.id);
  const press = (event: PointerEvent) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect) return;
    const u = (((event.clientX - rect.left) / rect.width) * W - CX) / A;
    const v = (((event.clientY - rect.top) / rect.height) * H - CY) / B;
    const x = (u + v) / 2;
    const y = (v - u) / 2;
    const room = ROOMS.find(each => x >= each.x && x < each.x + each.w && y >= each.y && y < each.y + each.d);
    if (!room) return;
    if (room.id === here.id) onDrop(x, y);
    else onRoom(room);
  };
  return (
    <section aria-label="Riverside Hall, roof off" {...stylex.props(b.scene)}>
      <svg ref={svg} viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(b.svg)} onPointerUp={press}>
        <polygon points={poly(iso(-0.3, -0.3, -0.5), iso(12.3, -0.3, -0.5), iso(12.3, 11.3, -0.5), iso(-0.3, 11.3, -0.5))} fill="var(--line)" opacity="0.5" />
        {ROOMS.map(room => {
          const isHere = room.id === here.id;
          const isOut = room.id === 'patio';
          return (
            <polygon
              key={room.id}
              points={poly(iso(room.x, room.y), iso(room.x + room.w, room.y), iso(room.x + room.w, room.y + room.d), iso(room.x, room.y + room.d))}
              fill={isOut ? (isHere ? 'var(--deck-on)' : 'var(--deck)') : isHere ? 'var(--floor-on)' : 'var(--floor)'}
              stroke="var(--line)"
              strokeWidth="1"
              strokeLinejoin="round"
              {...stylex.props(b.floor)}
            />
          );
        })}
        <Box x={-0.14} y={-0.14} w={12.14} d={0.14} h={2.3} {...WALL} />
        <Box x={-0.14} y={0} w={0.14} d={9} h={2.3} {...WALL} />
        <g opacity="0.97">
          <Fittings />
        </g>
        {others.map(snag => (
          <Pin key={snag.id} snag={snag} number={0} isLoud={false} />
        ))}
        {[...local]
          .map((snag, i) => ({snag, number: i + 1}))
          .sort((one, two) => one.snag.x + one.snag.y - two.snag.x - two.snag.y)
          .map(({snag, number}) => (
            <Pin key={snag.id} snag={snag} number={number} isLoud />
          ))}
      </svg>
    </section>
  );
}

// ============= PICTURES =============

/** What it looks like, standing in front of it. */
function Picture({kind, size}: {kind: Kind; size: number}) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden="true" style={{display: 'block', borderRadius: size * 0.25, flexShrink: 0}}>
      {kind === 'light' && (
        <>
          <rect width="56" height="56" fill="#3A4157" />
          <path d="M28 0v14" stroke="#8892B0" strokeWidth="2.500" />
          <path d="M14 27c0-17 28-17 28 0Z" fill="#8892B0" />
          <circle cx="28" cy="29" r="6" fill="#5B6480" />
          <path d="M20 41l-3 5M28 42v6M36 41l3 5" stroke="#FFD04F" strokeWidth="2.500" strokeLinecap="round" strokeDasharray="2 4" />
        </>
      )}
      {kind === 'cable' && (
        <>
          <rect width="56" height="56" fill="#D9B98C" />
          <path d="M0 18h56M0 38h56M18 0v18M36 18v20M12 38v18" stroke="#BE9A68" strokeWidth="1.500" />
          <path d="M-2 14C14 8 14 30 26 28S40 44 58 38" fill="none" stroke="#1E2230" strokeWidth="4.500" strokeLinecap="round" />
          <path d="M34 8l8 14H26Z" fill="#F2C12E" stroke="#1E2230" strokeWidth="2" strokeLinejoin="round" />
          <path d="M34 13v4M34 19.500v.2" stroke="#1E2230" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind === 'wall' && (
        <>
          <rect width="56" height="56" fill="#C9D6E8" />
          <rect y="44" width="56" height="12" fill="#F5F7FB" />
          <path d="M12 24c8-6 16 3 26-5M16 31c7-3 12 1 20-3M24 14c4-2 9 0 12-3" fill="none" stroke="#5E6B82" strokeWidth="2.500" strokeLinecap="round" opacity="0.8" />
          <path d="M0 44h56" stroke="#A9B8CF" strokeWidth="1.500" />
        </>
      )}
      {kind === 'table' && (
        <>
          <rect width="56" height="56" fill="#E6DCEB" />
          <rect y="42" width="56" height="14" fill="#CDBDD6" />
          <g transform="rotate(-9 28 26)">
            <rect x="7" y="20" width="42" height="6" rx="3" fill="#A96F3D" />
            <path d="M14 26v20M42 26v17" stroke="#7D4D24" strokeWidth="4" strokeLinecap="round" />
            <path d="M31 12h7l-1 8h-5Z" fill="#FFFFFF" />
          </g>
          <path d="M48 12c3 2 4 5 3 8M52 8c4 3 5 8 4 12" fill="none" stroke="#6B4F7A" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind === 'step' && (
        <>
          <rect width="56" height="56" fill="#48506B" />
          <path d="M0 56V44h18V32h18V20h20v36Z" fill="#A9763F" />
          <path d="M0 44h18M36 20h20" stroke="#E0B27A" strokeWidth="4" />
          <path d="M16 27l22 6" stroke="#E0B27A" strokeWidth="4.500" strokeLinecap="round" />
          <circle cx="21" cy="21" r="1.800" fill="#FFFFFF" />
          <path d="M29 15l3 4" stroke="#FFFFFF" strokeWidth="2.500" strokeLinecap="round" />
        </>
      )}
      {kind === 'water' && (
        <>
          <rect width="56" height="56" fill="#CFE6E4" />
          <path d="M10 18h22a8 8 0 0 1 8 8v3h-8v-3H10Z" fill="#8A93A6" />
          <path d="M18 18v-6h8v6M15 10h14" stroke="#5F687C" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M36 33c4 5 4 9 0 9s-4-4 0-9Z" fill="#2F87C9" />
          <ellipse cx="36" cy="50" rx="14" ry="3" fill="#7DBCE6" />
        </>
      )}
      {kind === 'tile' && (
        <>
          <rect width="56" height="56" fill="#B9C6CC" />
          <g fill="#EDF2F4">
            <rect x="-12" y="-12" width="26" height="26" rx="2" />
            <rect x="16" y="-12" width="26" height="26" rx="2" />
            <rect x="44" y="-12" width="26" height="26" rx="2" />
            <rect x="-12" y="16" width="26" height="26" rx="2" />
            <rect x="16" y="16" width="26" height="26" rx="2" />
            <rect x="44" y="16" width="26" height="26" rx="2" />
            <rect x="-12" y="44" width="26" height="26" rx="2" />
            <rect x="16" y="44" width="26" height="26" rx="2" />
            <rect x="44" y="44" width="26" height="26" rx="2" />
          </g>
          <path d="M18 19l8 6-2 6 8 3 1 6M26 25l7-5M32 34l8-3" fill="none" stroke="#4B5A63" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        </>
      )}
      {kind === 'exit' && (
        <>
          <rect width="56" height="56" fill="#2B3242" />
          <rect x="7" y="13" width="42" height="21" rx="3" fill="#46614F" />
          <text x="28" y="29" textAnchor="middle" fontSize="14" fontWeight="800" fill="#8EA898" letterSpacing="1">
            EXIT
          </text>
          <path d="M12 56V42h32v14" fill="none" stroke="#5B667E" strokeWidth="3" />
        </>
      )}
    </svg>
  );
}

// ============= STYLES =============

const s = stylex.create({
  header: {backgroundColor: 'var(--lot)', paddingBlockEnd: '2px'},
  rooms: {display: 'flex', gap: '6px', flexShrink: 0, overflowX: 'auto', scrollbarWidth: 'none', paddingInline: '16px', paddingBlock: '10px 4px'},
  room: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '22px',
    whiteSpace: 'nowrap',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'},
  },
  roomOn: {backgroundColor: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}, color: 'var(--stage)'},
  tally: {fontVariantNumeric: 'tabular-nums', opacity: 0.72},
  head: {display: 'flex', alignItems: 'center', gap: '12px', paddingInline: '20px 12px', paddingBlock: '10px 4px'},
  list: {margin: 0, padding: 0, listStyleType: 'none', paddingInline: '8px', paddingBlockEnd: '14px'},
  row: {display: 'grid', gridTemplateColumns: '1fr 48px', alignItems: 'center'},
  open: {
    display: 'grid',
    gridTemplateColumns: '56px 1fr',
    alignItems: 'center',
    gap: '14px',
    minHeight: '76px',
    paddingInline: '12px 6px',
    borderRadius: '18px',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  picture: {position: 'relative', width: '56px', height: '56px'},
  number: {
    position: 'absolute',
    insetInlineStart: '-5px',
    top: '-5px',
    display: 'grid',
    placeItems: 'center',
    width: '22px',
    height: '22px',
    borderRadius: '11px',
    fontSize: '13px',
    fontWeight: 800,
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--stage)',
  },
  stopNumber: {backgroundColor: '#D3281F', color: '#FFFFFF'},
  soonNumber: {backgroundColor: '#F2A72C', color: '#33220A'},
  niceNumber: {backgroundColor: 'var(--color-text-primary)', color: 'var(--stage)'},
  name: {display: 'block', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  stop: {color: 'var(--stop)', fontWeight: 600},
  fixed: {opacity: 0.6},
  tick: {display: 'grid', placeItems: 'center', width: '48px', height: '56px'},
  ring: {display: 'grid', placeItems: 'center', width: '30px', height: '30px', borderRadius: '15px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'var(--stage)'},
  ringOn: {backgroundColor: 'var(--fine)', borderColor: 'var(--fine)'},
  clear: {display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--fine)', fontSize: '16px', fontWeight: 600, paddingInline: '20px', paddingBlock: '10px', margin: 0},
  dock: {display: 'flex', gap: '8px'},
  kinds: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px 6px'},
  kind: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', fontSize: '13px', lineHeight: '17px', textAlign: 'center', paddingBlock: '6px', borderRadius: '16px'},
  kindOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-accent)', fontWeight: 650},
  sides: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  side: {borderRadius: '18px', padding: '14px 16px', backgroundColor: 'var(--color-overlay-hover)', display: 'flex', flexDirection: 'column', gap: '2px'},
  count: {fontSize: '34px', lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  blockers: {margin: 0, marginInline: '-8px', padding: 0, listStyleType: 'none'},
  blocker: {display: 'grid', gridTemplateColumns: '44px 1fr', alignItems: 'center', gap: '12px', width: '100%', minHeight: '60px', paddingInline: '8px', borderRadius: '16px', backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  pad: {position: 'relative', borderRadius: '18px', backgroundColor: 'var(--color-overlay-hover)', overflow: 'hidden'},
  ink: {display: 'block', width: '100%', height: '132px', touchAction: 'none', cursor: 'crosshair'},
  typed: {position: 'absolute', insetInline: '24px', bottom: '30px', fontSize: '34px', lineHeight: '40px', fontStyle: 'italic', fontFamily: 'Snell Roundhand, Segoe Script, Brush Script MT, cursive', pointerEvents: 'none'},
  signRow: {display: 'flex', justifyContent: 'space-between', alignItems: 'center'},
  link: {minHeight: '44px', paddingInline: '4px', fontSize: '15px', fontWeight: 600, color: 'var(--color-accent)'},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M14 26C12 20 5 17 5 10.500a9 9 0 0 1 18 0C23 17 16 20 14 26Z" fill="var(--color-accent)" />
      <path d="M10 10.500l3 3 5-5.500" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ============= PAGE =============

const NUMBER_STYLE = {stop: s.stopNumber, soon: s.soonNumber, nice: s.niceNumber};

export default function MobileVenuePunchWalkthrough() {
  const [snags, setSnags] = useState(SNAGS);
  const [hereId, setHereId] = useState<RoomId>('hall');
  const [draft, setDraft] = useState<Snag>(SNAGS[0]);
  const [isEditing, setIsEditing] = useState(false);
  const [isSigning, setIsSigning] = useState(false);
  const [strokes, setStrokes] = useState<string[]>([]);
  const [isTyped, setIsTyped] = useState(false);
  const [isSigned, setIsSigned] = useState(false);
  const [sentCount, setSentCount] = useState(-1);
  const pad = useRef<SVGSVGElement | null>(null);

  const here = ROOMS.find(room => room.id === hereId) ?? ROOMS[0];
  const index = ROOMS.indexOf(here);
  const next = ROOMS[index + 1];
  const local = snags.filter(snag => snag.room === hereId).sort(byWeight);
  const open = snags.filter(snag => !snag.isFixed);
  const openHere = local.filter(snag => !snag.isFixed).length;
  const blockers = open.filter(snag => snag.level === 'stop');
  const isNew = !snags.some(snag => snag.id === draft.id);
  const hasInk = strokes.length > 0 || isTyped;

  const startSnag = (x: number, y: number) => {
    setDraft({id: Math.max(...snags.map(snag => snag.id)) + 1, room: hereId, x, y, kind: 'light', title: '', level: 'soon', owner: 'venue', isFixed: false});
    setIsEditing(true);
  };
  const save = () => {
    const snag = {...draft, title: draft.title.trim() || KINDS[draft.kind]};
    setSnags(all => (isNew ? [...all, snag] : all.map(each => (each.id === snag.id ? snag : each))));
    setIsSigned(false);
    setIsEditing(false);
  };
  const inkAt = (event: PointerEvent): string => {
    const rect = pad.current?.getBoundingClientRect();
    if (!rect) return '0 0';
    return \`\${(event.clientX - rect.left).toFixed(1)} \${(event.clientY - rect.top).toFixed(1)}\`;
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header, s.header)}>
          <Mark />
          <div {...stylex.props(shell.grow)}>
            <Heading level={1} xstyle={shell.brand}>
              Riverside Hall
            </Heading>
            <p {...stylex.props(shell.note)}>Doors open Thursday at 5</p>
          </div>
          <IconButton label="Hand over" variant="ghost" icon={<Icon icon={ClipboardCheckIcon} size="md" />} xstyle={shell.round} onClick={() => setIsSigning(true)} />
        </header>
        <Building snags={snags} here={here} onRoom={room => setHereId(room.id)} onDrop={startSnag} />

        <nav aria-label="Rooms" {...stylex.props(s.rooms)}>
          {ROOMS.map(room => {
            const count = open.filter(snag => snag.room === room.id).length;
            return (
              <button
                key={room.id}
                type="button"
                aria-pressed={room.id === hereId}
                {...stylex.props(shell.tap, s.room, room.id === hereId && s.roomOn)}
                onClick={event => {
                  setHereId(room.id);
                  event.currentTarget.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'});
                }}>
                {room.name}
                {count > 0 ? <span {...stylex.props(s.tally)}>{count}</span> : <Icon icon={CheckIcon} size="sm" />}
              </button>
            );
          })}
        </nav>

        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.head)}>
            <div {...stylex.props(shell.grow)}>
              <Heading level={2} xstyle={shell.title}>
                {openHere === 0 ? 'Nothing to fix' : openHere === 1 ? '1 thing to fix' : \`\${openHere} things to fix\`}
              </Heading>
              <p {...stylex.props(shell.note)}>Tap the floor where you see something.</p>
            </div>
            <IconButton label="Add one here" variant="secondary" icon={<Icon icon={PlusIcon} size="md" />} xstyle={shell.round} onClick={() => startSnag(here.x + here.w / 2, here.y + here.d / 2)} />
          </div>
          <ul {...stylex.props(s.list)}>
            {local.map((snag, i) => (
              <li key={snag.id} {...stylex.props(s.row)}>
                <button
                  type="button"
                  {...stylex.props(shell.tap, s.open, snag.isFixed && s.fixed)}
                  onClick={() => {
                    setDraft(snag);
                    setIsEditing(true);
                  }}>
                  <span {...stylex.props(s.picture)}>
                    <Picture kind={snag.kind} size={56} />
                    {!snag.isFixed && <span {...stylex.props(s.number, NUMBER_STYLE[snag.level])}>{i + 1}</span>}
                  </span>
                  <span>
                    <span {...stylex.props(s.name)}>{snag.title}</span>
                    <span {...stylex.props(shell.note)}>
                      {snag.isFixed ? (
                        \`Fixed by \${snag.owner === 'us' ? 'us' : OWNERS.venue}\`
                      ) : (
                        <>
                          <span {...stylex.props(snag.level === 'stop' && s.stop)}>{LEVELS[snag.level]}</span>, {snag.owner === 'us' ? 'we fix it' : 'Riverside fixes it'}
                        </>
                      )}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={snag.isFixed}
                  aria-label={\`\${snag.title}, fixed\`}
                  {...stylex.props(shell.tap, s.tick)}
                  onClick={() => setSnags(all => all.map(each => (each.id === snag.id ? {...each, isFixed: !each.isFixed} : each)))}>
                  <span {...stylex.props(s.ring, snag.isFixed && s.ringOn)}>{snag.isFixed && <Icon icon={CheckIcon} size="sm" strokeWidth={3} />}</span>
                </button>
              </li>
            ))}
          </ul>
        </main>

        <footer {...stylex.props(shell.dock)}>
          {next ? (
            <Button label={\`On to the \${next.name.toLowerCase()}\`} variant="primary" width="100%" xstyle={shell.cta} onClick={() => setHereId(next.id)} />
          ) : (
            <Button label={isSigned ? 'Signed, see the lists' : 'Hand over the lists'} variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsSigning(true)} />
          )}
        </footer>
      </div>

      <BottomSheet isOpen={isEditing} onOpenChange={setIsEditing} label={isNew ? 'New thing to fix' : draft.title} height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            {isNew ? \`What’s wrong in the \${here.name.toLowerCase()}?\` : draft.title}
          </Heading>
          <div {...stylex.props(s.kinds)}>
            {(Object.keys(KINDS) as Kind[]).map(kind => (
              <button key={kind} type="button" aria-pressed={draft.kind === kind} {...stylex.props(shell.tap, s.kind, draft.kind === kind && s.kindOn)} onClick={() => setDraft({...draft, kind})}>
                <Picture kind={kind} size={52} />
                {KINDS[kind]}
              </button>
            ))}
          </div>
          <TextInput
            label="Where exactly"
            isLabelHidden
            placeholder="Where exactly, so they can find it"
            value={draft.title}
            onChange={title => setDraft({...draft, title})}
            onEnter={save}
            size="lg"
            width="100%"
            controlStyle={{height: 48, fontSize: 16, borderRadius: 14}}
          />
          <SegmentedControl label="How much it matters" layout="fill" size="lg" value={draft.level} onChange={level => setDraft({...draft, level: level as Level})}>
            <SegmentedControlItem value="stop" label="Stops us" style={{minHeight: 44}} />
            <SegmentedControlItem value="soon" label="By Thursday" style={{minHeight: 44}} />
            <SegmentedControlItem value="nice" label="If time" style={{minHeight: 44}} />
          </SegmentedControl>
          <SegmentedControl label="Who fixes it" layout="fill" size="lg" value={draft.owner} onChange={owner => setDraft({...draft, owner: owner as Owner})}>
            <SegmentedControlItem value="venue" label="Riverside fixes it" style={{minHeight: 44}} />
            <SegmentedControlItem value="us" label="We fix it" style={{minHeight: 44}} />
          </SegmentedControl>
          <Button label={isNew ? 'Pin it' : 'Save'} variant="primary" width="100%" xstyle={shell.cta} onClick={save} />
        </div>
      </BottomSheet>

      <BottomSheet isOpen={isSigning} onOpenChange={setIsSigning} label="Hand over" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            {isSigned ? 'Signed and sent' : blockers.length > 0 ? \`You can’t open yet\` : 'Ready to sign'}
          </Heading>
          <div {...stylex.props(s.sides)}>
            {(['venue', 'us'] as Owner[]).map(owner => (
              <div key={owner} {...stylex.props(s.side)}>
                <span {...stylex.props(s.count)}>{open.filter(snag => snag.owner === owner).length}</span>
                <span {...stylex.props(shell.note)}>{owner === 'us' ? 'for us to fix' : 'for Riverside to fix'}</span>
              </div>
            ))}
          </div>
          {blockers.length > 0 ? (
            <>
              <ul {...stylex.props(s.blockers)}>
                {blockers.map(snag => (
                  <li key={snag.id}>
                    <button
                      type="button"
                      {...stylex.props(shell.tap, s.blocker)}
                      onClick={() => {
                        setHereId(snag.room);
                        setIsSigning(false);
                      }}>
                      <Picture kind={snag.kind} size={44} />
                      <span>
                        <span {...stylex.props(s.name)}>{snag.title}</span>
                        <span {...stylex.props(shell.note)}>
                          {ROOMS.find(room => room.id === snag.room)?.name}, {snag.owner === 'us' ? 'we fix it' : 'Riverside fixes it'}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <Button
                label={sentCount === open.length ? 'Both sides have their list' : 'Send each side its list'}
                variant="primary"
                width="100%"
                isDisabled={sentCount === open.length}
                xstyle={shell.cta}
                onClick={() => setSentCount(open.length)}
              />
            </>
          ) : (
            <>
              <div>
                <div {...stylex.props(s.pad)}>
                  <svg
                    ref={pad}
                    role="img"
                    aria-label={hasInk ? 'Your signature' : 'Sign here'}
                    {...stylex.props(s.ink)}
                    onPointerDown={event => {
                      if (isSigned) return;
                      event.currentTarget.setPointerCapture(event.pointerId);
                      const point = inkAt(event);
                      setIsTyped(false);
                      setStrokes(all => [...all, \`M\${point}L\${point}\`]);
                    }}
                    onPointerMove={event => {
                      if (isSigned || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                      const point = inkAt(event);
                      setStrokes(all => [...all.slice(0, -1), \`\${all[all.length - 1]}L\${point}\`]);
                    }}>
                    <path d="M24 104H640" stroke="var(--color-border-emphasized)" strokeWidth="1.500" strokeDasharray="3 5" />
                    <path d={strokes.join('')} fill="none" stroke="var(--color-text-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {isTyped && <span {...stylex.props(s.typed)}>Dana Okafor</span>}
                </div>
                <div {...stylex.props(s.signRow)}>
                  <span {...stylex.props(shell.note)}>Dana Okafor, for Meridian</span>
                  {!isSigned && (
                    <button
                      type="button"
                      {...stylex.props(shell.tap, s.link)}
                      onClick={() => {
                        setStrokes([]);
                        setIsTyped(!hasInk);
                      }}>
                      {hasInk ? 'Clear' : 'Type it instead'}
                    </button>
                  )}
                </div>
              </div>
              {isSigned ? (
                <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsSigning(false)} />
              ) : (
                <Button label="Sign and send both lists" variant="primary" width="100%" isDisabled={!hasInk} xstyle={shell.cta} onClick={() => setIsSigned(true)} />
              )}
            </>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};