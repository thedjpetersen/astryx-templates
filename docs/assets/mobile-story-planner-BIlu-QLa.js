var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lume: tonight's story, cut to fit one minute.
 *
 * Frame: header with who will see it, the current frame large, the minute as a
 *   strip of frames, the tools for the chosen frame, and a dock to play and share.
 * Responsive contract: the preview takes the height that is left; the strip is laid
 *   out in shares of sixty seconds. From 480px up a centered 430px column.
 * Container policy: frames are full-color artwork in both schemes; everything
 *   around them is Astryx surface tokens.
 * Fixture policy: four illustrated frames and eleven friends. One array holds the
 *   order and the seconds; strip, preview, progress and totals all read it.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArrowLeftIcon, ArrowRightIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon, Trash2Icon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--color-accent': 'light-dark(#B0246B, #FF9FCB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #45072A)',
  '--room': 'light-dark(#F6E6EE, #231921)',
  '--empty': 'light-dark(#DDB9CB, #6B4A5C)',
} as CSSProperties;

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

// ---------------------------------------------------------------------------
// FRAMES — artwork in a 180 by 320 box.
// ---------------------------------------------------------------------------

interface Frame {
  id: string;
  name: string;
  line: string;
  seconds: number;
}
const FRAMES: Frame[] = [
  {id: 'market', name: 'Lanterns', line: 'Vine Street, 7:40', seconds: 12},
  {id: 'soup', name: 'Soup', line: 'worth the line', seconds: 18},
  {id: 'roof', name: 'Rooftop', line: 'golden hour, finally', seconds: 8},
  {id: 'train', name: 'Last train', line: 'home by midnight', seconds: 15},
];
const LIMIT = 60;
const MIN = 3;
const MAX = 20;

const lantern = (x: number, y: number, r: number, color: string) => (
  <g key={\`\${x}-\${y}\`}>
    <path d={\`M\${x} \${y - r - 10}v10\`} stroke="#0D0A22" strokeWidth="2" />
    <circle cx={x} cy={y} r={r * 1.9} fill={color} opacity="0.16" />
    <ellipse cx={x} cy={y} rx={r} ry={r * 0.86} fill={color} />
    <path d={\`M\${x - r * 0.45} \${y - r * 0.8}q\${-r * 0.35} \${r * 0.8} 0 \${r * 1.6}M\${x + r * 0.45} \${y - r * 0.8}q\${r * 0.35} \${r * 0.8} 0 \${r * 1.6}\`} stroke="#fff" strokeOpacity="0.4" strokeWidth="1.500" fill="none" />
  </g>
);

const ART: Record<string, ReactNode> = {
  market: (
    <g>
      <rect width="180" height="320" fill="#1B1440" />
      <path d="M0 0h180v150H0Z" fill="#2A1D5C" />
      <path d="M0 48q90 36 180 0M0 92q90 34 180 0" stroke="#0D0A22" strokeWidth="2.500" fill="none" />
      {lantern(24, 72, 15, '#FF7A3D')}
      {lantern(66, 84, 13, '#FFC23D')}
      {lantern(112, 84, 16, '#FF5470')}
      {lantern(156, 72, 13, '#FFC23D')}
      {lantern(44, 122, 11, '#FF5470')}
      {lantern(92, 128, 13, '#FF7A3D')}
      {lantern(138, 122, 11, '#FFC23D')}
      <path d="M0 206h84v114H0Z" fill="#43246B" />
      <path d="M-4 182h96l8 26H-4Z" fill="#FF5470" />
      <path d="M12 182h16l2 26H10ZM44 182h16l5 26H46ZM76 182h16l8 26H82Z" fill="#FFE3D0" />
      <path d="M108 214h72v106h-72Z" fill="#35205C" />
      <path d="M100 192h84v24H94Z" fill="#FFC23D" />
      <path d="M118 192h14l-4 24h-15ZM150 192h14v24h-16Z" fill="#7A3FA8" />
      <path d="M0 236h84v8H0ZM108 240h72v8h-72Z" fill="#FFB25E" />
      <g fill="#FFD9A0">
        <circle cx="16" cy="229" r="6" />
        <circle cx="32" cy="229" r="6" />
        <circle cx="48" cy="229" r="6" />
        <circle cx="66" cy="229" r="6" />
      </g>
      <path d="M126 232h10v-10h-10ZM144 232h10v-14h-10ZM162 232h10v-9h-10Z" fill="#FF7A3D" />
      <path d="M40 320c0-34 8-50 22-50s22 16 22 50ZM92 320c0-30 7-44 19-44s19 14 19 44Z" fill="#0D0A22" />
      <circle cx="62" cy="256" r="13" fill="#0D0A22" />
      <circle cx="111" cy="264" r="11" fill="#0D0A22" />
    </g>
  ),
  soup: (
    <g>
      <rect width="180" height="320" fill="#0F4A47" />
      <path d="M0 196h180v124H0Z" fill="#C9743A" />
      <path d="M0 196h180v6H0ZM0 244h180M0 290h180" fill="#E29A5E" stroke="#A95B27" strokeWidth="2" />
      <g stroke="#CFEDE6" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.4">
        <path d="M62 118q-14-20 0-40t0-40" />
        <path d="M92 110q-14-22 0-44t0-40" />
        <path d="M122 118q-14-20 0-40t0-36" />
      </g>
      <ellipse cx="92" cy="272" rx="66" ry="9" fill="#7A3F18" opacity="0.5" />
      <path d="M18 168h148c0 58-30 98-74 98s-74-40-74-98Z" fill="#F4F0E6" />
      <path d="M22 196h140l-4 14H26Z" fill="#D8433A" />
      <ellipse cx="92" cy="168" rx="74" ry="22" fill="#FFFDF6" />
      <ellipse cx="92" cy="170" rx="64" ry="17" fill="#E8A23B" />
      <path d="M44 170q12-10 24 0t24 0 24 0 24 0M50 178q12-9 22 0t22 0 24 0 18-2" stroke="#FFE7A8" strokeWidth="5" fill="none" strokeLinecap="round" />
      <ellipse cx="66" cy="163" rx="17" ry="9" fill="#FFFDF6" />
      <ellipse cx="66" cy="163" rx="8" ry="5" fill="#F29A1F" />
      <path d="M104 158l22-6 6 12-22 6Z" fill="#23513A" />
      <circle cx="96" cy="178" r="4" fill="#5DB14C" />
      <circle cx="108" cy="181" r="3" fill="#5DB14C" />
      <path d="M118 166 176 96M128 170l52-62" stroke="#5A2B12" strokeWidth="6" strokeLinecap="round" />
    </g>
  ),
  roof: (
    <g>
      <rect width="180" height="320" fill="#FFB64D" />
      <path d="M0 0h180v80H0Z" fill="#FF9152" />
      <path d="M0 0h180v34H0Z" fill="#F26D5B" />
      <circle cx="118" cy="150" r="34" fill="#FFF0B8" />
      <path d="M-6 74q30-16 62-2t62-4 68 2v12H-6Z" fill="#FFCB8A" opacity="0.7" />
      <path d="M0 178h22v-26h20v34h16v-52h26v44h18v-24h22v36h20v-58h18v40h18v148H0Z" fill="#A9446A" />
      <path d="M0 214h32v-18h24v26h30v-34h22v30h34v-22h38v124H0Z" fill="#6D2A5B" />
      <g fill="#FFD98A">
        <path d="M66 148h5v6h-5ZM74 162h5v6h-5ZM146 146h5v6h-5ZM10 192h5v6h-5ZM94 200h5v6h-5ZM156 206h5v6h-5Z" />
      </g>
      <path d="M0 262h180v58H0Z" fill="#2E1236" />
      <path d="M0 252h180M14 252v18M46 252v18M78 252v18M110 252v18M142 252v18M174 252v18" stroke="#2E1236" strokeWidth="4" />
      <path d="M48 270c0-28 5-42 17-42s17 14 17 42ZM86 270c0-24 5-37 15-37s15 13 15 37Z" fill="#2E1236" />
      <circle cx="65" cy="216" r="11" fill="#2E1236" />
      <circle cx="101" cy="222" r="10" fill="#2E1236" />
      <path d="M113 240l14-12" stroke="#2E1236" strokeWidth="6" strokeLinecap="round" />
    </g>
  ),
  train: (
    <g>
      <rect width="180" height="320" fill="#24405E" />
      <rect x="16" y="46" width="148" height="152" rx="18" fill="#0A1526" />
      <g>
        <path d="M16 150h148v30a18 18 0 0 1-18 18H34a18 18 0 0 1-18-18Z" fill="#132B45" />
        <path d="M28 150v-28h18v28ZM52 150v-44h16v44ZM76 150v-22h24v22ZM108 150v-52h14v52ZM128 150v-32h22v32Z" fill="#1E3E5F" />
        <path d="M32 128h4v5h-4ZM56 114h4v5h-4ZM56 126h4v5h-4ZM84 134h4v5h-4ZM112 106h4v5h-4ZM112 122h4v5h-4ZM134 126h4v5h-4Z" fill="#FFD778" />
        <circle cx="136" cy="74" r="11" fill="#F4F0E0" />
        <path d="M20 168h58M96 176h60M34 186h40" stroke="#5CC4D6" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect x="16" y="46" width="148" height="152" rx="18" fill="none" stroke="#5B7C9C" strokeWidth="7" />
      <path d="M0 24h180" stroke="#FFD778" strokeWidth="5" />
      <path d="M50 24v14M130 24v14" stroke="#FFD778" strokeWidth="3" />
      <path d="M0 232h180v88H0Z" fill="#D8593F" />
      <path d="M90 232v88" stroke="#A93E28" strokeWidth="4" />
      <path d="M0 232h180v10H0Z" fill="#F07C5C" />
      <path d="M22 320c0-52 14-72 36-72s36 20 36 72Z" fill="#F2B63C" />
      <circle cx="58" cy="220" r="23" fill="#C78255" />
      <path d="M34 222c-4-26 12-36 26-36s28 12 22 36c-6-8-10-14-12-20-8 10-22 14-36 20Z" fill="#2A1A14" />
      <path d="M38 212a21 21 0 0 1 40 0" fill="none" stroke="#F4F0E0" strokeWidth="5" />
      <rect x="32" y="212" width="9" height="15" rx="4" fill="#F4F0E0" />
      <rect x="75" y="212" width="9" height="15" rx="4" fill="#F4F0E0" />
    </g>
  ),
};

function Art({id}: {id: string}) {
  return (
    <svg viewBox="0 0 180 320" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(styles.art)}>
      {ART[id]}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// FRIENDS
// ---------------------------------------------------------------------------

interface Friend {
  id: string;
  name: string;
  how: string;
  skin: string;
  hair: string;
  shirt: string;
  cut: 'long' | 'short' | 'bun' | 'curly';
}
const FRIENDS: Friend[] = [
  {id: 'maya', name: 'Maya Okafor', how: 'Watches every one', skin: '#8D5A3B', hair: '#1E1512', shirt: '#F2B63C', cut: 'curly'},
  {id: 'rosa', name: 'Rosa Lindqvist', how: 'Usually replies', skin: '#F2C9A5', hair: '#C9782E', shirt: '#2F7F86', cut: 'long'},
  {id: 'theo', name: 'Theo Park', how: 'Was there tonight', skin: '#E9BD92', hair: '#1D1D22', shirt: '#D8593F', cut: 'short'},
  {id: 'ines', name: 'Ines Duarte', how: 'Usually replies', skin: '#C78B62', hair: '#3A2218', shirt: '#6A4FB3', cut: 'bun'},
  {id: 'jonah', name: 'Jonah Reyes', how: 'Watches most', skin: '#B9774C', hair: '#221814', shirt: '#3E7A3A', cut: 'short'},
  {id: 'lena', name: 'Lena Fox', how: 'Watches most', skin: '#F6D5B8', hair: '#E4B95A', shirt: '#B0246B', cut: 'long'},
  {id: 'kofi', name: 'Kofi Mensah', how: 'Was there tonight', skin: '#6B4129', hair: '#15100E', shirt: '#4F9BD9', cut: 'short'},
  {id: 'priya', name: 'Priya Nair', how: 'Usually replies', skin: '#A96B45', hair: '#17110F', shirt: '#E98C72', cut: 'long'},
  {id: 'sam', name: 'Sam Whitlock', how: 'Rarely opens stories', skin: '#F0C7A6', hair: '#7A4A2B', shirt: '#56657A', cut: 'short'},
  {id: 'dana', name: 'Dana Whitlock', how: 'Rarely opens stories', skin: '#F0C7A6', hair: '#8F5A33', shirt: '#2C5AA8', cut: 'bun'},
  {id: 'omar', name: 'Omar Haddad', how: 'Muted you in May', skin: '#D09B6E', hair: '#241A16', shirt: '#0E6B5C', cut: 'curly'},
];
const HIDDEN = ['sam', 'dana', 'omar'];

function Face({friend, size}: {friend: Friend; size: number}) {
  const {skin, hair, shirt, cut} = friend;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden {...stylex.props(styles.face)}>
      <rect width="48" height="48" fill="var(--color-background-surface)" />
      <rect width="48" height="48" fill={shirt} opacity="0.3" />
      {cut === 'long' ? <path d="M10 44V22a14 14 0 0 1 28 0v22Z" fill={hair} /> : null}
      {cut === 'curly' ? <circle cx="24" cy="19" r="16" fill={hair} /> : null}
      {cut === 'bun' ? <circle cx="24" cy="6" r="6" fill={hair} /> : null}
      <path d="M8 50c0-10 7-15 16-15s16 5 16 15Z" fill={shirt} />
      <path d="M19 30h10v8a5 5 0 0 1-10 0Z" fill={skin} />
      <ellipse cx="24" cy="23" rx="10" ry="11" fill={skin} />
      <path d={cut === 'long' ? 'M13 23c0-9 5-13 11-13s11 4 11 13c-5-2-8-5-9-8-2 4-7 7-13 8Z' : 'M13 21c-1-8 5-12 11-12s12 4 11 12c-2-4-3-6-5-7-4 2-9 2-13 1-2 1-3 3-4 6Z'} fill={hair} />
      <path d="M20 24h.1M28 24h.1" stroke="#1E1512" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M20.500 28.500q3.500 3 7 0" stroke="#1E1512" strokeWidth="1.600" strokeLinecap="round" fill="none" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// STYLES
// ---------------------------------------------------------------------------

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '92px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1, minWidth: 0},
  audience: {display: 'flex', alignItems: 'center', gap: '8px', height: '48px', paddingInlineStart: '6px', paddingInlineEnd: '14px', borderRadius: '24px', backgroundColor: 'var(--color-background-muted)', fontSize: '17px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  faces: {display: 'flex'},
  stacked: {display: 'block', marginInlineStart: {default: '-12px', ':first-child': 0}, borderRadius: '50%', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  face: {display: 'block', flexShrink: 0, borderRadius: '50%'},
  dimmed: {filter: 'grayscale(1)', opacity: 0.5},
  room: {position: 'relative', flexGrow: 1, minHeight: 0, overflow: 'hidden', backgroundColor: 'var(--room)', containerType: 'size'},
  poster: {position: 'absolute', top: '16px', bottom: '16px', insetInlineStart: '50%', height: 'calc(100cqh - 32px)', aspectRatio: '9 / 16', overflow: 'hidden', borderRadius: '26px', transitionProperty: 'transform, opacity', transitionDuration: {default: '360ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)', boxShadow: '0 12px 30px rgba(40,8,28,0.28)'},
  art: {display: 'block', width: '100%', height: '100%'},
  ticks: {position: 'absolute', insetInline: '12px', top: '12px', display: 'flex', gap: '4px'},
  tickTrack: {height: '4px', borderRadius: '2px', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.42)'},
  tickFill: {display: 'block', height: '100%', borderRadius: '2px', backgroundColor: '#FFFFFF'},
  line: {position: 'absolute', insetInline: '12px', bottom: '18px', display: 'flex', justifyContent: 'center'},
  lineText: {paddingInline: '12px', paddingBlock: '5px', borderRadius: '10px', backgroundColor: '#FFFFFF', color: '#2A0E1E', fontSize: '16px', lineHeight: '22px', fontWeight: 700, textAlign: 'center'},
  desk: {flexShrink: 0, paddingInline: '12px', paddingTop: '14px'},
  sum: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingInline: '8px', paddingBottom: '10px', fontVariantNumeric: 'tabular-nums'},
  sumNow: {fontSize: '20px', lineHeight: '26px', fontWeight: 700},
  strip: {position: 'relative', height: '76px', borderRadius: '16px', boxShadow: 'inset 0 0 0 2px var(--empty)', touchAction: 'pan-y'},
  free: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, display: 'grid', placeItems: 'center', fontSize: '15px', fontWeight: 600, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', overflow: 'hidden', whiteSpace: 'nowrap'},
  cell: {position: 'absolute', insetBlock: 0, padding: '2px', touchAction: 'none', cursor: 'grab', userSelect: 'none', borderRadius: '16px', transitionProperty: 'left, width', transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  cellMoving: {zIndex: 3, transitionDuration: '0ms', cursor: 'grabbing', transform: 'translateY(-6px) scale(1.04)'},
  cellFace: {position: 'relative', display: 'block', width: '100%', height: '100%', overflow: 'hidden', borderRadius: '14px'},
  cellOn: {boxShadow: '0 0 0 3px var(--color-background-surface), 0 0 0 6px var(--color-accent)', zIndex: 2},
  cellTime: {position: 'absolute', insetInlineStart: '6px', bottom: '6px', paddingInline: '6px', borderRadius: '7px', backgroundColor: 'rgba(20,6,14,0.72)', color: '#FFFFFF', fontSize: '13px', lineHeight: '19px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  grip: {position: 'absolute', insetBlock: 0, width: '30px', marginInlineStart: '-22px', paddingInlineStart: '14px', zIndex: 4, display: 'grid', placeItems: 'center', cursor: 'ew-resize', touchAction: 'none', transitionProperty: 'left', transitionDuration: '220ms'},
  gripBar: {width: '10px', height: '36px', borderRadius: '5px', backgroundColor: '#FFFFFF', boxShadow: '0 0 0 2px var(--color-accent), 0 2px 6px rgba(0,0,0,0.3)'},
  head: {position: 'absolute', top: '-6px', bottom: '-6px', width: '4px', marginInlineStart: '-2px', borderRadius: '2px', backgroundColor: 'var(--color-text-primary)', zIndex: 5},
  tools: {display: 'grid', gridTemplateColumns: '48px 48px 1fr 48px 48px 48px', alignItems: 'center', gap: '4px', minHeight: '64px', marginTop: '4px'},
  tool: {display: 'grid', placeItems: 'center', height: '48px', borderRadius: '24px', opacity: {default: 1, ':disabled': 0.28}, backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  toolValue: {textAlign: 'center', fontSize: '17px', lineHeight: '22px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  dock: {flexShrink: 0, display: 'flex', gap: '10px', paddingInline: '12px', paddingTop: '4px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))'},
  toggle: {display: 'block', width: '52px', height: '32px', flexShrink: 0, padding: '3px', borderRadius: '16px', backgroundColor: 'var(--color-border-emphasized)', transitionProperty: 'background-color', transitionDuration: '180ms'},
  toggleOn: {backgroundColor: 'var(--color-accent)'},
  knob: {display: 'block', width: '26px', height: '26px', borderRadius: '13px', backgroundColor: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.3)', transitionProperty: 'transform', transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  knobOn: {transform: 'translateX(20px)'},
  friend: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '64px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
});

function LumeMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden {...stylex.props(styles.block)}>
      <circle cx="15" cy="15" r="15" fill="var(--color-accent)" />
      <path d="M20 5a11 11 0 1 0 5 13A9.500 9.500 0 0 1 20 5Z" fill="var(--color-on-accent)" />
    </svg>
  );
}

export default function MobileStoryPlannerTemplate() {
  const [frames, setFrames] = useState(FRAMES);
  const [selected, setSelected] = useState('soup');
  const [hidden, setHidden] = useState(HIDDEN);
  const [isChoosing, setChoosing] = useState(false);
  const [isShared, setShared] = useState(false);
  const [time, setTime] = useState<number | null>(null);
  const [drag, setDrag] = useState<{id: string; left: number} | null>(null);
  const [trimming, setTrimming] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const press = useRef<{id: string; x: number; left: number; moved: boolean} | null>(null);
  const trim = useRef<{x: number; seconds: number} | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const total = frames.reduce((sum, f) => sum + f.seconds, 0);
  const starts = frames.map((_, i) => frames.slice(0, i).reduce((sum, f) => sum + f.seconds, 0));
  const isPlaying = time !== null;

  useEffect(() => {
    if (!isPlaying) return undefined;
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const step = last === null ? 0 : (now - last) / 1000;
      last = now;
      setTime(t => (t === null || t + step >= total ? null : t + step));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, total]);

  const playing = time === null ? -1 : frames.findIndex((f, i) => time < starts[i] + f.seconds);
  const index = playing >= 0 ? playing : Math.max(0, frames.findIndex(f => f.id === selected));
  const current = frames[index];
  const free = LIMIT - total;
  const audience = FRIENDS.filter(f => !hidden.includes(f.id));

  const setSeconds = (id: string, seconds: number) => setFrames(list => list.map(f => (f.id === id ? {...f, seconds} : f)));
  const room = (f: Frame) => Math.min(MAX, f.seconds + free);
  const move = (by: number) => {
    const next = [...frames];
    next.splice(index, 1);
    next.splice(index + by, 0, current);
    setFrames(next);
    setSelected(current.id);
  };
  const remove = () => {
    const before = frames;
    const next = frames.filter(f => f.id !== current.id);
    setFrames(next);
    setSelected(next[Math.min(index, next.length - 1)].id);
    setTime(null);
    setToast({
      text: \`\${current.name} removed, \${current.seconds} seconds free\`,
      undo: () => {
        setFrames(before);
        setSelected(current.id);
      },
    });
  };

  const secondWidth = () => (strip.current?.clientWidth ?? 366) / LIMIT;
  const onCellDown = (event: PointerEvent<HTMLButtonElement>, frame: Frame, i: number) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = {id: frame.id, x: event.clientX, left: starts[i], moved: false};
    setTime(null);
    setSelected(frame.id);
  };
  const onCellMove = (event: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (p === null) return;
    const dx = event.clientX - p.x;
    if (!p.moved && Math.abs(dx) < 8) return;
    p.moved = true;
    const left = Math.min(total, Math.max(-2, p.left + dx / secondWidth()));
    setDrag({id: p.id, left});
    const held = frames.find(f => f.id === p.id);
    if (held == null) return;
    // The frame takes whichever slot starts closest to its own left edge.
    const others = frames.filter(f => f.id !== p.id);
    const slots = [...others, held].map((_, i) => others.slice(0, i).reduce((sum, f) => sum + f.seconds, 0));
    const gaps = slots.map(start => Math.abs(start - left));
    const at = gaps.indexOf(Math.min(...gaps));
    const next = [...others.slice(0, at), held, ...others.slice(at)];
    if (next.some((f, i) => f.id !== frames[i].id)) setFrames(next);
  };
  const onCellUp = () => {
    press.current = null;
    setDrag(null);
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)}>
          <span {...stylex.props(styles.brand)}>
            <LumeMark />
            <Heading level={1}>Tonight</Heading>
          </span>
          <button type="button" aria-label={\`\${audience.length} close friends will see this. Change\`} {...stylex.props(styles.press, styles.audience)} onClick={() => setChoosing(true)}>
            <span {...stylex.props(styles.faces)}>
              {audience.slice(0, 3).map(f => (
                <span key={f.id} {...stylex.props(styles.stacked)}>
                  <Face friend={f} size={36} />
                </span>
              ))}
            </span>
            {audience.length}
          </button>
        </header>

        <section aria-label="Preview" {...stylex.props(styles.room)}>
          {frames.map((f, i) => {
            const away = i - index;
            const isNear = Math.abs(away) <= 1;
            return (
              <div
                key={f.id}
                aria-hidden={away !== 0}
                {...stylex.props(styles.poster)}
                style={{transform: \`translateX(calc(-50% + \${away * 100}%)) scale(\${away === 0 ? 1 : 0.86})\`, opacity: away === 0 ? 1 : isNear ? 0.55 : 0, zIndex: away === 0 ? 2 : 1}}>
                <Art id={f.id} />
                {away === 0 ? (
                  <>
                    <div {...stylex.props(styles.ticks)}>
                      {frames.map((t, k) => (
                        <span key={t.id} {...stylex.props(styles.tickTrack)} style={{flexGrow: t.seconds, flexBasis: 0}}>
                          <span {...stylex.props(styles.tickFill)} style={{width: \`\${time === null ? (k <= index ? 100 : 0) : Math.min(1, Math.max(0, (time - starts[k]) / t.seconds)) * 100}%\`}} />
                        </span>
                      ))}
                    </div>
                    <div {...stylex.props(styles.line)}>
                      <span {...stylex.props(styles.lineText)}>{f.line}</span>
                    </div>
                  </>
                ) : null}
              </div>
            );
          })}
        </section>

        <section aria-label="Timeline" {...stylex.props(styles.desk)}>
          <div {...stylex.props(styles.sum)}>
            <span {...stylex.props(styles.sumNow)}>{current.name}</span>
            <span {...stylex.props(styles.sub)}>{total} of 60 seconds</span>
          </div>
          <div ref={strip} {...stylex.props(styles.strip)}>
            {frames.map((f, i) => {
              const isMoving = drag?.id === f.id;
              const isOn = f.id === current.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={isOn}
                  aria-label={\`\${f.name}, \${f.seconds} seconds, \${i + 1} of \${frames.length}\`}
                  {...stylex.props(styles.press, styles.cell, isMoving && styles.cellMoving)}
                  style={{left: \`\${((isMoving ? drag.left : starts[i]) / LIMIT) * 100}%\`, width: \`\${(f.seconds / LIMIT) * 100}%\`, transitionDuration: trimming ? '0ms' : undefined}}
                  onPointerDown={event => onCellDown(event, f, i)}
                  onPointerMove={onCellMove}
                  onPointerUp={onCellUp}
                  onPointerCancel={onCellUp}
                  onClick={() => setSelected(f.id)}>
                  <span {...stylex.props(styles.cellFace, isOn && styles.cellOn)}>
                    <Art id={f.id} />
                    {f.seconds >= 6 ? <span {...stylex.props(styles.cellTime)}>{f.seconds}s</span> : null}
                  </span>
                </button>
              );
            })}
            {free > 0 ? (
              <span {...stylex.props(styles.free)} style={{width: \`\${(free / LIMIT) * 100}%\`}}>
                {free >= 6 ? \`\${free}s\` : ''}
              </span>
            ) : null}
            {drag === null && !isPlaying ? (
              <span
                aria-hidden
                {...stylex.props(styles.grip)}
                style={{left: \`\${((starts[index] + current.seconds) / LIMIT) * 100}%\`, transitionDuration: trimming ? '0ms' : undefined}}
                onPointerDown={event => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  trim.current = {x: event.clientX, seconds: current.seconds};
                  setTrimming(true);
                }}
                onPointerMove={event => {
                  if (trim.current === null) return;
                  const want = Math.round(trim.current.seconds + (event.clientX - trim.current.x) / secondWidth());
                  setSeconds(current.id, Math.max(MIN, Math.min(room(current), want)));
                }}
                onPointerUp={() => {
                  trim.current = null;
                  setTrimming(false);
                }}>
                <span {...stylex.props(styles.gripBar)} />
              </span>
            ) : null}
            {time !== null ? <span {...stylex.props(styles.head)} style={{left: \`\${(time / LIMIT) * 100}%\`}} /> : null}
          </div>

          <div {...stylex.props(styles.tools)}>
            <button type="button" aria-label="Move earlier" disabled={index === 0} {...stylex.props(styles.press, styles.tool)} onClick={() => move(-1)}>
              <Icon icon={ArrowLeftIcon} size="md" />
            </button>
            <button type="button" aria-label="Move later" disabled={index === frames.length - 1} {...stylex.props(styles.press, styles.tool)} onClick={() => move(1)}>
              <Icon icon={ArrowRightIcon} size="md" />
            </button>
            <span aria-live="polite" {...stylex.props(styles.toolValue)}>
              {current.seconds} seconds
            </span>
            <button type="button" aria-label="Shorter" disabled={current.seconds <= MIN} {...stylex.props(styles.press, styles.tool)} onClick={() => setSeconds(current.id, current.seconds - 1)}>
              <Icon icon={MinusIcon} size="md" />
            </button>
            <button type="button" aria-label="Longer" disabled={current.seconds >= room(current)} {...stylex.props(styles.press, styles.tool)} onClick={() => setSeconds(current.id, current.seconds + 1)}>
              <Icon icon={PlusIcon} size="md" />
            </button>
            <button type="button" aria-label={\`Remove \${current.name}\`} disabled={frames.length === 1} {...stylex.props(styles.press, styles.tool)} onClick={remove}>
              <Icon icon={Trash2Icon} size="md" />
            </button>
          </div>
        </section>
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

        <footer {...stylex.props(styles.dock)}>
          <Button
            label={isPlaying ? 'Pause' : 'Play'}
            variant="secondary"
            icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" color="inherit" />}
            style={{height: 56, paddingInline: 24, fontSize: 17, flexShrink: 0}}
            onClick={() => {
              if (time !== null) {
                setSelected(current.id);
                setTime(null);
              } else setTime(index === frames.length - 1 ? 0 : starts[index]);
            }}
          />
          <Button
            label={isShared ? 'Shared' : \`Share with \${audience.length}\`}
            variant="primary"
            width="100%"
            isDisabled={isShared || audience.length === 0}
            style={{height: 56, fontSize: 17}}
            onClick={() => {
              setShared(true);
              setToast({text: \`Shared with \${audience.length} close friends\`, undo: () => setShared(false)});
            }}
          />
        </footer>

        <BottomSheet label="Close friends" isOpen={isChoosing} onOpenChange={setChoosing} height="capped" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>Who sees tonight</Heading>
            <span {...stylex.props(styles.sub)}>
              {audience.length} of {FRIENDS.length}
            </span>
          </div>
          {FRIENDS.map(f => {
            const isOut = hidden.includes(f.id);
            return (
              <button
                key={f.id}
                type="button"
                role="switch"
                aria-checked={!isOut}
                aria-label={f.name}
                {...stylex.props(styles.press, styles.friend)}
                onClick={() => {
                  setHidden(isOut ? hidden.filter(id => id !== f.id) : [...hidden, f.id]);
                  setShared(false);
                }}>
                <span {...stylex.props(isOut && styles.dimmed)}>
                  <Face friend={f} size={46} />
                </span>
                <span {...stylex.props(styles.grow)}>
                  <p {...stylex.props(styles.title)}>{f.name}</p>
                  <p {...stylex.props(styles.sub)}>{f.how}</p>
                </span>
                <span {...stylex.props(styles.toggle, !isOut && styles.toggleOn)}>
                  <span {...stylex.props(styles.knob, !isOut && styles.knobOn)} />
                </span>
              </button>
            );
          })}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};