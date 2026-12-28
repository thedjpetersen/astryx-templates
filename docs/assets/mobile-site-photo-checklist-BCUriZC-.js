var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Snagline — Site Photo Checklist. The floor plan is the list of pictures to take.
 *
 * Frame: header · floor plan with camera spots · the chosen room's photos · next-photo bar.
 *   The camera is its own dark screen.
 * Responsive contract: the plan scales with the column; from 480px a centered 430px column.
 * Container policy: plan and photos sit on the page, no cards around them.
 * Fixture policy: five rooms, thirteen spots, and photos drawn in SVG from a scene name.
 */

import {useEffect, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CameraIcon, SendIcon, TriangleAlertIcon, XIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const THEME = {
  '--plan': 'light-dark(#E3EDF7, #10263C)',
  '--room': 'light-dark(#F7FAFD, #17334F)',
  '--room-done': 'light-dark(#CDEBD6, #1E4A3B)',
  '--room-on': 'light-dark(#FFE9A9, #5A4A1A)',
  '--wall': 'light-dark(#1D4E7E, #9CC6EE)',
  '--done': 'light-dark(#177245, #6FDCA2)',
  '--done-ink': 'light-dark(#FFFFFF, #06291A)',
  '--snag': 'light-dark(#CB2F23, #FF8375)',
  '--snag-ink': 'light-dark(#FFFFFF, #3A0B06)',
  '--color-accent': 'light-dark(#1D4E7E, #9CC6EE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A2136)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type RoomId = 'kitchen' | 'bath' | 'hall' | 'living' | 'bedroom';
type Scene = 'pipes' | 'outlet' | 'tiles' | 'vent' | 'window' | 'door' | 'panel' | 'alarm' | 'floor' | 'drain';

interface Room {
  id: RoomId;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const ROOMS: Room[] = [
  {id: 'kitchen', name: 'Kitchen', x: 16, y: 16, w: 150, h: 128},
  {id: 'bath', name: 'Bathroom', x: 166, y: 16, w: 92, h: 128},
  {id: 'bedroom', name: 'Bedroom', x: 258, y: 16, w: 116, h: 178},
  {id: 'living', name: 'Living room', x: 16, y: 144, w: 176, h: 128},
  {id: 'hall', name: 'Hall', x: 192, y: 144, w: 66, h: 128},
];

interface Spot {
  id: number;
  room: RoomId;
  name: string;
  scene: Scene;
  x: number;
  y: number;
}

const SPOTS: Spot[] = [
  {id: 1, room: 'hall', name: 'Breaker panel', scene: 'panel', x: 226, y: 246},
  {id: 2, room: 'hall', name: 'Smoke alarm', scene: 'alarm', x: 226, y: 206},
  {id: 3, room: 'living', name: 'Window seals', scene: 'window', x: 44, y: 184},
  {id: 4, room: 'living', name: 'Floor joints', scene: 'floor', x: 104, y: 240},
  {id: 5, room: 'living', name: 'Wall outlet', scene: 'outlet', x: 162, y: 184},
  {id: 6, room: 'kitchen', name: 'Under the sink', scene: 'pipes', x: 46, y: 50},
  {id: 7, room: 'kitchen', name: 'Splashback', scene: 'tiles', x: 100, y: 50},
  {id: 8, room: 'kitchen', name: 'Extractor', scene: 'vent', x: 136, y: 102},
  {id: 9, room: 'bath', name: 'Shower drain', scene: 'drain', x: 226, y: 50},
  {id: 10, room: 'bath', name: 'Corner tiles', scene: 'tiles', x: 198, y: 102},
  {id: 11, room: 'bedroom', name: 'Window latch', scene: 'window', x: 342, y: 50},
  {id: 12, room: 'bedroom', name: 'Bed outlets', scene: 'outlet', x: 290, y: 106},
  {id: 13, room: 'bedroom', name: 'Door frame', scene: 'door', x: 338, y: 162},
];
const TAKEN = [1, 2, 3, 4, 5, 6, 7, 9];
const SNAGS: Record<number, string> = {7: 'Cracked'};
const PROBLEMS = ['Cracked', 'Leaking', 'Loose', 'Missing part', 'Not level', 'Stained'];

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  num: {fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  footer: {position: 'relative', flexShrink: 0, display: 'flex', gap: '10px', paddingInline: '16px', paddingTop: '12px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '92px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  plan: {display: 'block', width: '100%', height: 'auto', flexShrink: 0, backgroundColor: 'var(--plan)'},
  hit: {cursor: 'pointer', outlineWidth: 0},
  roomFill: {transitionProperty: 'fill', transitionDuration: '220ms'},
  roomHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingInline: '20px', paddingTop: '20px', paddingBottom: '12px'},
  photos: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px', paddingInline: '20px', paddingBottom: '28px'},
  photo: {display: 'block', width: '100%'},
  frame: {position: 'relative', display: 'grid', placeItems: 'center', aspectRatio: '4 / 3', borderRadius: '20px', overflow: 'hidden'},
  frameEmpty: {borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--wall)', color: 'var(--wall)'},
  frameSnag: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 5px var(--snag)'},
  scene: {display: 'block', width: '100%', height: '100%'},
  caption: {display: 'block', paddingTop: '8px'},
  snagText: {color: 'var(--color-text-error)', fontWeight: 600},
  camera: {position: 'relative', display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0, backgroundColor: '#0B0D10', color: '#FFFFFF'},
  cameraTop: {display: 'flex', alignItems: 'center', gap: '8px', minHeight: '68px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  view: {position: 'relative', flexGrow: 1, minHeight: 0, overflow: 'hidden'},
  cameraBar: {display: 'grid', placeItems: 'center', flexShrink: 0, minHeight: '148px', paddingInline: '20px'},
  shutter: {width: '84px', height: '84px', borderRadius: '50%', backgroundColor: '#FFFFFF', boxShadow: 'inset 0 0 0 5px #0B0D10, 0 0 0 5px #FFFFFF', outlineColor: '#FFFFFF', outlineOffset: '9px', transform: {default: 'none', ':active': 'scale(0.93)'}, transitionProperty: 'transform', transitionDuration: '100ms'},
  verdict: {display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '12px', width: '100%'},
  verdictButton: {height: '56px', borderRadius: '28px', textAlign: 'center', fontSize: '17px', fontWeight: 650, outlineColor: '#FFFFFF'},
  keep: {backgroundColor: '#FFFFFF', color: '#0B0D10'},
  flag: {backgroundColor: '#FF8375', color: '#2E0803'},
  close: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderRadius: '50%', outlineColor: '#FFFFFF'},
  problems: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  problem: {minHeight: '60px', paddingInline: '18px', borderRadius: '20px', backgroundColor: 'var(--color-background-muted)', fontSize: '17px', fontWeight: 600},
  bigPhoto: {display: 'block', width: '100%', aspectRatio: '4 / 3', borderRadius: '22px', overflow: 'hidden'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
});

// ---------------------------------------------------------------------------
// PHOTOS
// ---------------------------------------------------------------------------

function SceneArt({scene, problem}: {scene: Scene; problem?: string}) {
  const tile = Array.from({length: 24}, (_, i) => [(i % 6) * 34 - 2, Math.floor(i / 6) * 34 - 4]);
  return (
    <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(styles.scene)}>
      {scene === 'panel' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#D9D3C7" />
          <rect x="52" y="14" width="96" height="124" rx="5" fill="#8E98A3" />
          <rect x="62" y="24" width="76" height="104" rx="3" fill="#59636E" />
          {[34, 52, 70, 88, 106].map(y => (
            <g key={y}>
              <rect x="68" y={y} width="30" height="12" rx="2" fill="#1E242B" />
              <rect x="102" y={y} width="30" height="12" rx="2" fill="#1E242B" />
              <path d={\`M86 \${y + 3}h9v6h-9ZM105 \${y + 3}h9v6h-9Z\`} fill="#F0B43C" />
            </g>
          ))}
        </>
      ) : null}
      {scene === 'alarm' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#C9CFD4" />
          <path d="M0 118 200 96v54H0Z" fill="#AEB6BD" />
          <circle cx="100" cy="66" r="44" fill="#F4F4F1" />
          <circle cx="100" cy="66" r="30" fill="none" stroke="#C3C7C9" strokeWidth="6" strokeDasharray="8 5" />
          <circle cx="100" cy="66" r="13" fill="#DDE0E0" />
          <circle cx="124" cy="46" r="4" fill="#2FA35B" />
        </>
      ) : null}
      {scene === 'window' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#E4DCCB" />
          <path d="M36 16h128v112H36Z" fill="#FFFFFF" />
          <path d="M46 26h50v92H46ZM104 26h50v92h-50Z" fill="#9FCDEB" />
          <path d="M46 92c16-14 34-6 50-16v42H46ZM104 82c18-10 30 6 50-8v44h-50Z" fill="#6FA26B" />
          <path d="M97 66h6v18h-6Z" fill="#8B8F94" />
          <path d="M28 128h144v9H28Z" fill="#F4F1EA" />
        </>
      ) : null}
      {scene === 'floor' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#B98350" />
          {[0, 30, 60, 90, 120].map((y, i) => (
            <path key={y} d={\`M0 \${y}h200M\${(i % 2) * 70 + 40} \${y}v30M\${(i % 2) * 40 + 130} \${y}v30\`} stroke="#8D5F35" strokeWidth="3" />
          ))}
          <path d="M14 14h50M88 44h60M20 76h40M110 106h50M30 134h60" stroke="#CF9C69" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : null}
      {scene === 'outlet' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#D5DCD3" />
          <path d="M0 122h200v28H0Z" fill="#F3F1EA" />
          <rect x="66" y="18" width="68" height="92" rx="8" fill="#FBFAF6" />
          {[42, 84].map(y => (
            <g key={y}>
              <rect x="80" y={y - 15} width="40" height="30" rx="12" fill="#E6E4DC" />
              <path d={\`M91 \${y - 8}v11M109 \${y - 8}v11\`} stroke="#3A3E42" strokeWidth="4" />
              <circle cx="100" cy={y + 8} r="3" fill="#3A3E42" />
            </g>
          ))}
        </>
      ) : null}
      {scene === 'pipes' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#6E5A45" />
          <path d="M0 0h200v18H0Z" fill="#CFD4D6" />
          <path d="M100 18v48a22 22 0 0 0 44 0 18 18 0 0 1 36 0v84" fill="none" stroke="#E9ECEC" strokeWidth="18" />
          <path d="M91 40h18M91 58h18M135 66h18" stroke="#A9B0B3" strokeWidth="8" />
          <path d="M44 18v60M64 18v60" stroke="#C06B3E" strokeWidth="7" />
          <circle cx="44" cy="84" r="8" fill="#3E7CB1" />
          <circle cx="64" cy="84" r="8" fill="#C8412F" />
        </>
      ) : null}
      {scene === 'tiles' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#E8EDEC" />
          {tile.map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="30" height="30" rx="3" fill={i % 5 === 0 ? '#5FA7A0' : i % 3 === 0 ? '#8CC4BD' : '#A9D6D0'} />
          ))}
          <path d="M0 128h200v22H0Z" fill="#54483C" />
        </>
      ) : null}
      {scene === 'vent' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#C7BFAF" />
          <path d="M78 0h44v44H78Z" fill="#A7AFB5" />
          <path d="M78 44h44l44 52H34Z" fill="#C4CBD0" />
          <path d="M34 96h132v20H34Z" fill="#8A949B" />
          <circle cx="60" cy="106" r="4" fill="#F0B43C" />
          <path d="M96 106h54" stroke="#4A5258" strokeWidth="5" strokeLinecap="round" />
        </>
      ) : null}
      {scene === 'drain' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#BFC9CE" />
          <path d="M0 50h200M0 104h200M58 0v150M142 0v150" stroke="#9DAAB1" strokeWidth="4" />
          <circle cx="100" cy="76" r="38" fill="#8A969D" />
          <circle cx="100" cy="76" r="30" fill="#C9D2D6" />
          {[0, 60, 120, 180, 240, 300].map(a => (
            <circle key={a} cx={100 + 17 * Math.cos((a * Math.PI) / 180)} cy={76 + 17 * Math.sin((a * Math.PI) / 180)} r="5" fill="#3B454B" />
          ))}
          <circle cx="100" cy="76" r="5" fill="#3B454B" />
        </>
      ) : null}
      {scene === 'door' ? (
        <>
          <path d="M0 0h200v150H0Z" fill="#DCD5E2" />
          <path d="M54 8h92v142H54Z" fill="#FFFFFF" />
          <path d="M64 18h72v132H64Z" fill="#9A6B45" />
          <path d="M74 30h52v44H74ZM74 86h52v52H74Z" fill="#84583A" />
          <circle cx="126" cy="80" r="5" fill="#E3B24C" />
          <path d="M54 34h10M54 118h10" stroke="#6F7780" strokeWidth="8" />
        </>
      ) : null}
      {problem === 'Cracked' ? <path d="M58 24 84 52l-10 14 26 18-8 16 30 26" fill="none" stroke="#2A1D18" strokeWidth="3.500" strokeLinejoin="round" /> : null}
      {problem !== undefined && problem !== 'Cracked' ? (
        <path d="M150 44c-34-24-96-14-104 24s44 62 86 48 50-56 6-78" fill="none" stroke="#E5382B" strokeWidth="7" strokeLinecap="round" />
      ) : null}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// FLOOR PLAN
// ---------------------------------------------------------------------------

function FloorPlan({room, taken, snags, onRoom, onSpot}: {room: RoomId; taken: number[]; snags: Record<number, string>; onRoom: (id: RoomId) => void; onSpot: (spot: Spot) => void}) {
  const fillFor = (id: RoomId) => {
    if (id === room) return 'var(--room-on)';
    return SPOTS.filter(s => s.room === id).every(s => taken.includes(s.id)) ? 'var(--room-done)' : 'var(--room)';
  };
  return (
    <svg viewBox="0 0 390 290" aria-label="Floor plan" role="group" {...stylex.props(styles.plan)}>
      {ROOMS.map(r => (
        <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} fill={fillFor(r.id)} onClick={() => onRoom(r.id)} {...stylex.props(styles.hit, styles.roomFill)} />
      ))}
      <g fill="none" stroke="var(--wall)" strokeLinecap="square">
        <path d="M16 16h358v178H258v78H16Z" strokeWidth="7" />
        <path d="M166 16v62M166 112v32M16 144h40M98 144h94M234 144h24M192 144v48M192 236v36M258 16v136M258 188v6M166 144h28" strokeWidth="4" />
        <path d="M16 162v44M374 34v44M56 16h52" stroke="var(--plan)" strokeWidth="3" />
        <path d="M258 152a36 36 0 0 1 36 36M192 192a42 42 0 0 0-42 40" strokeWidth="1.500" strokeDasharray="4 4" />
      </g>
      <g fill="none" stroke="var(--wall)" strokeWidth="1.500" opacity="0.5" pointerEvents="none">
        <path d="M24 78h130M24 78V24" />
        <rect x="174" y="24" width="30" height="40" rx="12" />
        <rect x="272" y="26" width="46" height="60" rx="5" />
        <path d="M272 44h46" />
        <rect x="44" y="206" width="38" height="58" rx="7" />
      </g>
      {SPOTS.map(spot => {
        const isTaken = taken.includes(spot.id);
        const isSnag = snags[spot.id] !== undefined;
        const fill = isSnag ? 'var(--snag)' : isTaken ? 'var(--done)' : 'var(--color-background-surface)';
        const ink = isSnag ? 'var(--snag-ink)' : isTaken ? 'var(--done-ink)' : 'var(--wall)';
        return (
          <g
            key={spot.id}
            role="button"
            tabIndex={0}
            aria-label={\`\${spot.name}, \${isSnag ? \`problem: \${snags[spot.id]}\` : isTaken ? 'photo taken' : 'needs a photo'}\`}
            onClick={() => onSpot(spot)}
            onKeyDown={event => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              onSpot(spot);
            }}
            {...stylex.props(styles.hit)}>
            <circle cx={spot.x} cy={spot.y} r="22" fill="transparent" />
            <circle cx={spot.x} cy={spot.y} r="14" fill={fill} stroke={isTaken ? fill : 'var(--wall)'} strokeWidth="2.500" strokeDasharray={isTaken ? undefined : '4 3'} />
            <text x={spot.x} y={spot.y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={ink}>
              {isSnag ? '!' : spot.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileSitePhotoChecklistTemplate() {
  const [taken, setTaken] = useState<number[]>(TAKEN);
  const [snags, setSnags] = useState<Record<number, string>>(SNAGS);
  const [room, setRoom] = useState<RoomId>('kitchen');
  const [shootId, setShootId] = useState<number | null>(null);
  const [isFrozen, setFrozen] = useState(false);
  const [isFlagging, setFlagging] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const [isSent, setSent] = useState(false);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const missing = SPOTS.filter(s => !taken.includes(s.id));
  const inRoom = SPOTS.filter(s => s.room === room);
  const roomName = ROOMS.find(r => r.id === room)?.name ?? '';
  const roomMissing = inRoom.filter(s => !taken.includes(s.id)).length;
  // Stay in the room you're standing in before sending you to the next one.
  const nextSpot = missing.find(s => s.room === room) ?? missing.at(0);
  const shooting = SPOTS.find(s => s.id === shootId);
  const viewing = SPOTS.find(s => s.id === viewId);
  const snagCount = Object.keys(snags).length;

  const shoot = (spot: Spot) => {
    setRoom(spot.room);
    setViewId(null);
    setFrozen(false);
    setShootId(spot.id);
  };
  const openSpot = (spot: Spot) => {
    setRoom(spot.room);
    if (taken.includes(spot.id)) setViewId(spot.id);
    else shoot(spot);
  };
  const keep = (problem?: string) => {
    if (!shooting) return;
    const before = {taken, snags};
    const rest = Object.fromEntries(Object.entries(snags).filter(([id]) => Number(id) !== shooting.id));
    setTaken([...taken.filter(id => id !== shooting.id), shooting.id]);
    setSnags(problem === undefined ? rest : {...rest, [shooting.id]: problem});
    setShootId(null);
    setFlagging(false);
    setSent(false);
    setToast({
      text: problem === undefined ? \`\${shooting.name} done\` : \`\${shooting.name} flagged: \${problem.toLowerCase()}\`,
      undo: () => {
        setTaken(before.taken);
        setSnags(before.snags);
      },
    });
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        {shooting ? (
          <section aria-label="Camera" {...stylex.props(styles.camera)}>
            <div {...stylex.props(styles.cameraTop)}>
              <h1 {...stylex.props(styles.title, styles.grow)} style={{fontSize: 20, color: '#FFFFFF'}}>
                {shooting.name}
              </h1>
              <button type="button" aria-label="Close camera" {...stylex.props(styles.press, styles.close)} onClick={() => setShootId(null)}>
                <Icon icon={XIcon} size="lg" />
              </button>
            </div>
            <div {...stylex.props(styles.view)}>
              <SceneArt scene={shooting.scene} />
              {isFrozen ? null : (
                <svg viewBox="0 0 390 560" preserveAspectRatio="none" aria-hidden style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
                  <path d="M44 150V90h60M346 150V90h-60M44 410v60h60M346 410v60h-60" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
            <div {...stylex.props(styles.cameraBar)}>
              {isFrozen ? (
                <div {...stylex.props(styles.verdict)}>
                  <button type="button" {...stylex.props(styles.press, styles.verdictButton, styles.flag)} onClick={() => setFlagging(true)}>
                    Something’s wrong
                  </button>
                  <button type="button" {...stylex.props(styles.press, styles.verdictButton, styles.keep)} onClick={() => keep()}>
                    Looks good
                  </button>
                </div>
              ) : (
                <button type="button" aria-label="Take photo" {...stylex.props(styles.press, styles.shutter)} onClick={() => setFrozen(true)} />
              )}
            </div>
          </section>
        ) : (
          <>
            <header {...stylex.props(styles.header)} style={{paddingInlineEnd: 20}}>
              <div {...stylex.props(styles.grow)}>
                <Heading level={1} style={{fontSize: 22}}>Harbor Point 12</Heading>
              </div>
              <span {...stylex.props(styles.title, styles.num)}>
                {taken.length} of {SPOTS.length} photos
              </span>
            </header>
            <div {...stylex.props(styles.scroll)}>
              <FloorPlan room={room} taken={taken} snags={snags} onRoom={setRoom} onSpot={openSpot} />
              <div {...stylex.props(styles.roomHead)}>
                <Heading level={2} style={{fontSize: 22}}>{roomName}</Heading>
                <span {...stylex.props(styles.sub)}>{roomMissing === 0 ? 'All photographed' : \`\${roomMissing} to go\`}</span>
              </div>
              <div {...stylex.props(styles.photos)}>
                {inRoom.map(spot => {
                  const isTaken = taken.includes(spot.id);
                  const problem = snags[spot.id];
                  return (
                    <button key={spot.id} type="button" {...stylex.props(styles.press, styles.photo)} onClick={() => openSpot(spot)}>
                      <span {...stylex.props(styles.frame, !isTaken && styles.frameEmpty, problem !== undefined && styles.frameSnag)}>
                        {isTaken ? <SceneArt scene={spot.scene} problem={problem} /> : <Icon icon={CameraIcon} size="lg" />}
                      </span>
                      <span {...stylex.props(styles.caption)}>
                        <span {...stylex.props(styles.title)}>
                          {spot.id}. {spot.name}
                        </span>
                        <p {...stylex.props(styles.sub, problem !== undefined && styles.snagText)}>{problem ?? (isTaken ? 'Looks good' : 'Needs a photo')}</p>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

            <footer {...stylex.props(styles.footer)}>
              {nextSpot ? (
                <Button label={\`Take photo \${nextSpot.id}, \${nextSpot.name.toLowerCase()}\`} variant="primary" icon={<Icon icon={CameraIcon} size="md" />} style={{height: 50, width: '100%', fontSize: 17}} onClick={() => shoot(nextSpot)} />
              ) : (
                <Button
                  label={isSent ? 'Report sent' : \`Send report with \${snagCount === 1 ? '1 problem' : \`\${snagCount} problems\`}\`}
                  variant={isSent ? 'secondary' : 'primary'}
                  isDisabled={isSent}
                  icon={<Icon icon={SendIcon} size="md" />}
                  style={{height: 50, width: '100%', fontSize: 17}}
                  onClick={() => {
                    setSent(true);
                    setToast({text: 'Sent to the site manager'});
                  }}
                />
              )}
            </footer>
          </>
        )}

        <BottomSheet label="What’s wrong?" isOpen={isFlagging} onOpenChange={setFlagging} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <Heading level={2}>What’s wrong?</Heading>
            <div {...stylex.props(styles.problems)}>
              {PROBLEMS.map(problem => (
                <button key={problem} type="button" {...stylex.props(styles.press, styles.problem)} onClick={() => keep(problem)}>
                  {problem}
                </button>
              ))}
            </div>
          </div>
        </BottomSheet>

        <BottomSheet label={viewing?.name ?? 'Photo'} isOpen={viewing !== undefined} onOpenChange={() => setViewId(null)} height="hug" style={{maxWidth: 430}}>
          {viewing ? (
            <div {...stylex.props(styles.sheet)}>
              <div {...stylex.props(styles.sheetHead)}>
                <Heading level={2}>{viewing.name}</Heading>
                <IconButton label="Close photo" variant="ghost" icon={<Icon icon={XIcon} size="md" />} style={{width: 44, height: 44}} onClick={() => setViewId(null)} />
              </div>
              <span {...stylex.props(styles.bigPhoto)}>
                <SceneArt scene={viewing.scene} problem={snags[viewing.id]} />
              </span>
              {snags[viewing.id] ? (
                <p {...stylex.props(styles.title, styles.snagText)} style={{display: 'flex', alignItems: 'center', gap: 8}}>
                  <Icon icon={TriangleAlertIcon} size="md" />
                  {snags[viewing.id]}
                </p>
              ) : null}
              <div {...stylex.props(styles.pair)}>
                <Button label="Retake" variant="secondary" style={{height: 50, fontSize: 17}} onClick={() => shoot(viewing)} />
                {snags[viewing.id] ? (
                  <Button
                    label="Mark as fixed"
                    variant="primary"
                    style={{height: 50, fontSize: 17}}
                    onClick={() => {
                      const before = snags;
                      setSnags(Object.fromEntries(Object.entries(snags).filter(([id]) => Number(id) !== viewing.id)));
                      setViewId(null);
                      setToast({text: \`\${viewing.name} fixed\`, undo: () => setSnags(before)});
                    }}
                  />
                ) : (
                  <Button label="Done" variant="primary" style={{height: 50, fontSize: 17}} onClick={() => setViewId(null)} />
                )}
              </div>
            </div>
          ) : null}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};