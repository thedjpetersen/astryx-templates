var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Slate, a home screen you can take apart.
 *
 * Frame: the time over the dunes | twenty places for apps | a dock with room for four.
 *
 * Hold any app and they all start to wiggle. Drag one and the others make way; take it
 * to the dock and the dock makes room, until it's full. Tapping instead of dragging
 * gives you four arrows that do the same thing one step at a time. Anything you take
 * off waits behind the plus until you want it back.
 *
 * Responsive contract: one 430px column at every width, full height. The grid is
 * measured, so the spacing opens up on taller phones.
 *
 * Color policy: the wallpaper is dusk in light mode and night in dark, both deep
 * enough for white labels. Sheets use tokens.
 *
 * Fixture policy: it is always 9:41 on Tuesday, October 14. No clock is read.
 */

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, MinusIcon, PlusIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const PALETTE = {
  '--stage': 'light-dark(#2A6489, #0B1026)',
  '--color-accent': 'light-dark(#A2452B, #FFB08F)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A1206)',
  '--sky-1': 'light-dark(#1D5378, #080C20)',
  '--sky-2': 'light-dark(#4A7D95, #1C1D48)',
  '--sky-3': 'light-dark(#C46F4B, #4A2F66)',
  '--sun': 'light-dark(#FFD9A0, #F1EBDD)',
  '--dune-1': 'light-dark(#B0583A, #38264F)',
  '--dune-2': 'light-dark(#8F402D, #281B3D)',
  '--dune-3': 'light-dark(#6C2B25, #1B132C)',
  '--dune-4': 'light-dark(#48191B, #100B1C)',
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

// ============= APPS =============

type AppId = string;

interface App {
  name: string;
  color: string;
  art: ReactNode;
  badge?: number;
}

/** Every icon is drawn on a 60 by 60 tile. */
const APPS: Record<AppId, App> = {
  postbox: {
    name: 'Postbox',
    color: '#E4422F',
    badge: 4,
    art: (
      <>
        <path d="M16 52V24a14 14 0 0 1 28 0v28Z" fill="#FFFFFF" />
        <path d="M22 24h16" stroke="#8F1D12" strokeWidth="5" strokeLinecap="round" />
        <rect x="22" y="33" width="16" height="10" rx="2" fill="#FFD2CB" />
      </>
    ),
  },
  chirp: {
    name: 'Chirp',
    color: '#FFC93C',
    badge: 12,
    art: (
      <>
        <path d="M12 36c0-14 9-22 20-22 8 0 14 5 14 13 0 12-9 20-20 20-8 0-14-4-14-11Z" fill="#23456B" />
        <path d="M45 22l9 3-9 5Z" fill="#E4422F" />
        <circle cx="37" cy="23" r="3" fill="#FFFFFF" />
        <path d="M16 36c6 5 14 4 18-3" fill="none" stroke="#6FA6DC" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  lens: {
    name: 'Lens',
    color: '#2B2F3A',
    art: (
      <>
        <circle cx="30" cy="30" r="19" fill="#5A6276" />
        <circle cx="30" cy="30" r="14" fill="#141722" />
        <circle cx="30" cy="30" r="9" fill="#3D63C9" />
        <circle cx="26" cy="26" r="3.500" fill="#CFE0FF" />
        <circle cx="48" cy="12" r="3" fill="#FFC93C" />
      </>
    ),
  },
  wayfind: {
    name: 'Wayfind',
    color: '#8CCB8B',
    art: (
      <>
        <path d="M0 40C16 30 26 46 60 30v30H0Z" fill="#5FAE72" />
        <path d="M0 22c18 4 24-10 60-6" fill="none" stroke="#FFFFFF" strokeWidth="6" />
        <path d="M34 60C32 44 42 40 60 42" fill="none" stroke="#6EC3EE" strokeWidth="7" />
        <path d="M26 41c-2-6-10-10-10-18a10 10 0 0 1 20 0c0 8-8 12-10 18Z" fill="#E4422F" />
        <circle cx="26" cy="23" r="4" fill="#FFFFFF" />
      </>
    ),
  },
  skies: {
    name: 'Skies',
    color: '#4FA7E8',
    art: (
      <>
        <circle cx="38" cy="22" r="11" fill="#FFD75E" />
        <path d="M16 45a9 9 0 0 1 1-18 13 13 0 0 1 24 3 8 8 0 0 1 1 15Z" fill="#FFFFFF" />
      </>
    ),
  },
  jot: {
    name: 'Jot',
    color: '#FFF3D0',
    art: (
      <>
        <path d="M0 0h60v14H0Z" fill="#F2A93B" />
        <path d="M12 26h30M12 36h22M12 46h14" stroke="#C9B88E" strokeWidth="3" strokeLinecap="round" />
        <path d="M34 46l3-9 13-13 6 6-13 13Z" fill="#3A3F52" />
        <path d="M34 46l3-9 6 6Z" fill="#F0C9A0" />
      </>
    ),
  },
  hum: {
    name: 'Hum',
    color: '#E0457B',
    art: (
      <>
        <path d="M25 42V17l21-4v24" fill="none" stroke="#FFFFFF" strokeWidth="4.500" strokeLinejoin="round" />
        <ellipse cx="19.500" cy="42.500" rx="7.500" ry="6" fill="#FFFFFF" />
        <ellipse cx="40.500" cy="37.500" rx="7.500" ry="6" fill="#FFFFFF" />
      </>
    ),
  },
  dates: {
    name: 'Dates',
    color: '#FFFFFF',
    art: (
      <>
        <path d="M0 0h60v17H0Z" fill="#E4422F" />
        <text x="30" y="47" textAnchor="middle" fontSize="28" fontWeight="700" fill="#23262F">
          14
        </text>
      </>
    ),
  },
  album: {
    name: 'Album',
    color: '#EDEAF6',
    art: (
      <>
        <rect x="9" y="11" width="33" height="33" rx="4" fill="#B9A7E8" transform="rotate(-8 25 27)" />
        <rect x="17" y="16" width="34" height="34" rx="4" fill="#FFFFFF" />
        <path d="M20 19h28v22H20Z" fill="#8ED0F0" />
        <path d="M20 41l9-12 7 8 4-4 8 8Z" fill="#3E8E63" />
        <circle cx="41" cy="25" r="3" fill="#FFD75E" />
      </>
    ),
  },
  tock: {
    name: 'Tock',
    color: '#1C1F28',
    art: (
      <>
        <circle cx="30" cy="30" r="21" fill="#FFFFFF" />
        <path d="M30 13v3M30 44v3M13 30h3M44 30h3" stroke="#1C1F28" strokeWidth="2.500" strokeLinecap="round" />
        <path d="M30 30l-9-6" stroke="#1C1F28" strokeWidth="4" strokeLinecap="round" />
        <path d="M30 30l10 12" stroke="#E4722F" strokeWidth="2.500" strokeLinecap="round" />
        <circle cx="30" cy="30" r="2.800" fill="#E4722F" />
      </>
    ),
  },
  sums: {
    name: 'Sums',
    color: '#3F4A5F',
    art: (
      <>
        <rect x="11" y="10" width="38" height="12" rx="4" fill="#BFE6C8" />
        {[0, 1, 2].flatMap(row => [0, 1, 2].map(col => <circle key={\`\${row}\${col}\`} cx={17 + col * 13} cy={31 + row * 10} r="3.800" fill={col === 2 ? '#F2A93B' : '#FFFFFF'} />))}
      </>
    ),
  },
  drawer: {
    name: 'Drawer',
    color: '#3D77D6',
    art: (
      <>
        <path d="M10 18a4 4 0 0 1 4-4h11l5 6h16a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4Z" fill="#A9CBFF" />
        <path d="M10 27h40v17a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4Z" fill="#FFFFFF" />
      </>
    ),
  },
  shelf: {
    name: 'Shelf',
    color: '#8A4B2C',
    art: (
      <>
        <path d="M12 14h9v33h-9Z" fill="#FFE0A8" />
        <path d="M22 19h8v28h-8Z" fill="#6FC1A6" />
        <path d="M33 18l9-3 9 30-9 3Z" fill="#F2705A" />
        <path d="M8 48h46" stroke="#4C2412" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
  },
  pulse: {
    name: 'Pulse',
    color: '#FFFFFF',
    art: (
      <>
        <path d="M30 48C14 37 10 29 12 22c3-9 14-9 18-1 4-8 15-8 18 1 2 7-2 15-18 26Z" fill="#F0476C" />
        <path d="M10 32h11l4-7 6 13 4-6h15" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  purse: {
    name: 'Purse',
    color: '#20242E',
    art: (
      <>
        <rect x="11" y="13" width="38" height="16" rx="4" fill="#4FA7E8" />
        <rect x="11" y="19" width="38" height="16" rx="4" fill="#FFC93C" />
        <rect x="11" y="25" width="38" height="16" rx="4" fill="#F2705A" />
        <path d="M8 31h13c2 7 16 7 18 0h13v13a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5Z" fill="#6B7388" />
      </>
    ),
  },
  nest: {
    name: 'Nest',
    color: '#F6A04D',
    art: (
      <>
        <path d="M10 30L30 12l20 18" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 31l14-12 14 12v17H16Z" fill="#FFFFFF" />
        <path d="M25 48V37a5 5 0 0 1 10 0v11Z" fill="#D9742A" />
      </>
    ),
  },
  chatter: {
    name: 'Chatter',
    color: '#7A3FC2',
    art: (
      <>
        <rect x="24" y="12" width="12" height="22" rx="6" fill="#FFFFFF" />
        <path d="M17 28a13 13 0 0 0 26 0M30 41v8M22 49h16" fill="none" stroke="#FFFFFF" strokeWidth="3.500" strokeLinecap="round" />
      </>
    ),
  },
  simmer: {
    name: 'Simmer',
    color: '#2F8F83',
    art: (
      <>
        <path d="M22 20c-4-5 4-6 0-11M31 20c-4-5 4-6 0-11M40 20c-4-5 4-6 0-11" fill="none" stroke="#BDEBE2" strokeWidth="3" strokeLinecap="round" />
        <path d="M13 27h36v14a8 8 0 0 1-8 8H21a8 8 0 0 1-8-8Z" fill="#FFFFFF" />
        <path d="M6 30h7M49 30h6" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
        <path d="M13 35h36" stroke="#2F8F83" strokeWidth="2.500" />
      </>
    ),
  },
  cogs: {
    name: 'Cogs',
    color: '#8D95A6',
    art: (
      <>
        {[0, 45, 90, 135].map(turn => (
          <rect key={turn} x="25.500" y="9" width="9" height="42" rx="3" fill="#FFFFFF" transform={\`rotate(\${turn} 30 30)\`} />
        ))}
        <circle cx="30" cy="30" r="15" fill="#FFFFFF" />
        <circle cx="30" cy="30" r="6.500" fill="#8D95A6" />
      </>
    ),
  },
  ring: {
    name: 'Ring',
    color: '#36B25C',
    art: <path d="M19 12c3-1 5 0 6 3l2 6c1 2 0 4-2 5l-2 2c2 5 5 8 10 10l2-3c1-1 3-2 5-1l6 2c3 1 4 4 3 6-1 5-5 7-10 6C25 45 15 35 12 21c-1-5 2-8 7-9Z" fill="#FFFFFF" />,
  },
  natter: {
    name: 'Natter',
    color: '#2F7BEA',
    art: (
      <>
        <path d="M30 12c12 0 20 7 20 16s-8 16-20 16c-2 0-4 0-6-1l-10 5 3-9c-4-3-7-6-7-11 0-9 8-16 20-16Z" fill="#FFFFFF" />
        <g fill="#2F7BEA">
          <circle cx="21" cy="28" r="2.800" />
          <circle cx="30" cy="28" r="2.800" />
          <circle cx="39" cy="28" r="2.800" />
        </g>
      </>
    ),
  },
  roam: {
    name: 'Roam',
    color: '#F3F6FA',
    art: (
      <>
        <circle cx="30" cy="30" r="21" fill="#2E8FD6" />
        <path d="M12 22c8 2 10-4 16-3s2 8-3 10-3 9-8 8S9 28 12 22ZM36 38c2-6 12-6 13-2s-6 12-11 10-3-5-2-8Z" fill="#7FCB7A" />
        <path d="M42 18L33 33l-15 9 9-15Z" fill="#FFFFFF" />
        <path d="M42 18L33 33l-6-6Z" fill="#E4422F" />
      </>
    ),
  },
  market: {
    name: 'Market',
    color: '#F2705A',
    art: (
      <>
        <path d="M14 24h32l-3 25H17Z" fill="#FFFFFF" />
        <path d="M22 28v-8a8 8 0 0 1 16 0v8" fill="none" stroke="#8C2C1B" strokeWidth="3.500" strokeLinecap="round" />
      </>
    ),
  },
};

const GRID_CAP = 20;
const DOCK_CAP = 4;

interface Home {
  grid: AppId[];
  dock: AppId[];
  away: AppId[];
}

const START: Home = {
  grid: ['postbox', 'dates', 'album', 'lens', 'skies', 'wayfind', 'chirp', 'jot', 'hum', 'tock', 'nest', 'pulse', 'purse', 'shelf', 'simmer', 'drawer', 'chatter', 'cogs'],
  dock: ['ring', 'natter', 'roam'],
  away: ['sums', 'market'],
};

type Zone = 'grid' | 'dock';

const zoneOf = (home: Home, id: AppId): Zone => (home.dock.includes(id) ? 'dock' : 'grid');

/** Lift an app out and put it down somewhere. Null when there's no room. */
function place(home: Home, id: AppId, zone: Zone, index: number): Home | null {
  const grid = home.grid.filter(each => each !== id);
  const dock = home.dock.filter(each => each !== id);
  const target = zone === 'grid' ? grid : dock;
  if (target.length >= (zone === 'grid' ? GRID_CAP : DOCK_CAP)) return null;
  target.splice(Math.max(0, Math.min(target.length, index)), 0, id);
  return {...home, grid, dock};
}

// ============= WALLPAPER =============

function Wallpaper() {
  return (
    <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: -1}}>
      <defs>
        <linearGradient id="sl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-1)" />
          <stop offset="0.5" stopColor="var(--sky-2)" />
          <stop offset="1" stopColor="var(--sky-3)" />
        </linearGradient>
        <linearGradient id="sl-1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--dune-1)" />
          <stop offset="1" stopColor="var(--dune-2)" />
        </linearGradient>
        <linearGradient id="sl-2" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dune-2)" />
          <stop offset="1" stopColor="var(--dune-3)" />
        </linearGradient>
      </defs>
      <rect width="390" height="560" fill="url(#sl-sky)" />
      <circle cx="294" cy="424" r="38" fill="var(--sun)" opacity="0.92" />
      <path d="M0 500C70 470 120 430 190 440s120 50 200 26v400H0Z" fill="url(#sl-1)" />
      <path d="M190 440c-14 40 30 60 6 110s-70 60-60 120c60-60 130-70 254-90V466c-80 24-130-16-200-26Z" fill="var(--dune-2)" opacity="0.55" />
      <path d="M0 590c90-46 150 6 230-14s110-60 160-56v340H0Z" fill="url(#sl-2)" />
      <path d="M230 576c30 30-30 60 10 110 40-60 90-80 150-90v-76c-50-4-90 38-160 56Z" fill="var(--dune-3)" opacity="0.7" />
      <path d="M0 700c80-30 130 20 210 6s120-46 180-34v180H0Z" fill="var(--dune-4)" />
    </svg>
  );
}

// ============= TILES =============

const TILE_W = 82;
const TILE_H = 92;
const DOCK_H = 96;

const t = stylex.create({
  stage: {position: 'relative', flexGrow: 1, minHeight: 0, touchAction: 'none'},
  dock: {position: 'absolute', insetInline: '12px', bottom: '14px', height: \`\${DOCK_H}px\`, borderRadius: '32px', backgroundColor: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(24px)', boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.18)'},
  full: {
    animationName: stylex.keyframes({'0%, 100%': {transform: 'none'}, '25%': {transform: 'translateX(-7px)'}, '75%': {transform: 'translateX(7px)'}}),
    animationDuration: '160ms',
    animationIterationCount: {default: 2, '@media (prefers-reduced-motion: reduce)': 0},
  },
  spot: {
    position: 'absolute',
    top: 0,
    insetInlineStart: 0,
    width: \`\${TILE_W}px\`,
    height: \`\${TILE_H}px\`,
    listStyleType: 'none',
    transitionProperty: 'transform',
    transitionDuration: {default: '280ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 1.25, 0.5, 1)',
  },
  held: {transitionDuration: {default: '0ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, zIndex: 5},
  wiggle: {
    height: '100%',
    animationName: stylex.keyframes({from: {transform: 'rotate(-1.7deg)'}, to: {transform: 'rotate(1.7deg)'}}),
    animationDuration: '150ms',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    animationDirection: 'alternate',
    animationPlayState: {default: 'running', '@media (prefers-reduced-motion: reduce)': 'paused'},
  },
  still: {height: '100%'},
  app: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    width: '100%',
    height: '100%',
    paddingBlockStart: '4px',
    color: '#FFFFFF',
    fontSize: '13px',
    lineHeight: '17px',
    fontWeight: 550,
    textAlign: 'center',
    textShadow: '0 1px 3px rgba(0, 0, 0, 0.5)',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    outlineColor: '#FFFFFF',
    outlineOffset: '-1px',
    borderRadius: '18px',
  },
  icon: {
    display: 'block',
    borderRadius: '16px',
    boxShadow: '0 3px 8px rgba(0, 0, 0, 0.28)',
    textShadow: 'none',
    transitionProperty: 'transform, box-shadow, filter',
    transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  pressed: {filter: 'brightness(0.82)'},
  lifted: {transform: 'scale(1.16)', boxShadow: '0 16px 30px rgba(0, 0, 0, 0.45)'},
  badge: {
    position: 'absolute',
    insetInlineEnd: '3px',
    top: '-3px',
    minWidth: '24px',
    height: '24px',
    paddingInline: '7px',
    borderRadius: '12px',
    backgroundColor: '#E0241B',
    fontSize: '14px',
    lineHeight: '24px',
    fontWeight: 650,
    textShadow: 'none',
    fontVariantNumeric: 'tabular-nums',
  },
  remove: {position: 'absolute', insetInlineStart: '-9px', top: '-15px', width: '44px', height: '44px', display: 'grid', placeItems: 'center', zIndex: 1, borderRadius: '22px', outlineColor: '#FFFFFF', outlineOffset: '-6px'},
  chip: {
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    backgroundColor: '#F1F1F4',
    color: '#1B1D24',
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.35)',
    animationName: stylex.keyframes({from: {transform: 'scale(0)'}}),
    animationDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
});

function AppIcon({id, size}: {id: AppId; size: number}) {
  const app = APPS[id];
  return (
    <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden="true" style={{display: 'block', borderRadius: size * 0.26}}>
      <rect width="60" height="60" fill={app.color} />
      {app.art}
    </svg>
  );
}

// ============= STYLES =============

const s = stylex.create({
  bar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '60px', flexShrink: 0, paddingInline: '16px', paddingBlockStart: 'max(6px, env(safe-area-inset-top))'},
  pill: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    height: '44px',
    minWidth: '44px',
    paddingInline: '18px',
    borderRadius: '22px',
    color: '#FFFFFF',
    fontSize: '16px',
    fontWeight: 650,
    backgroundColor: {default: 'rgba(255, 255, 255, 0.2)', ':hover': 'rgba(255, 255, 255, 0.3)'},
    backdropFilter: 'blur(20px)',
    outlineColor: '#FFFFFF',
  },
  pillOn: {backgroundColor: {default: '#FFFFFF', ':hover': '#FFFFFF'}, color: '#20242E'},
  only: {paddingInline: 0},
  top: {flexShrink: 0, height: {default: '112px', '@media (max-height: 740px)': '76px'}, marginBlockStart: {default: 0, '@media (max-height: 740px)': '-12px'}, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#FFFFFF', paddingInline: '24px', textShadow: '0 1px 8px rgba(0, 0, 0, 0.25)'},
  clock: {margin: 0, fontSize: {default: '76px', '@media (max-height: 740px)': '46px'}, lineHeight: {default: '78px', '@media (max-height: 740px)': '48px'}, fontWeight: 650, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  date: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 550, color: '#FFFFFF'},
  tip: {margin: 0, fontSize: '22px', lineHeight: '29px', fontWeight: 650, letterSpacing: '-0.015em', textWrap: 'balance', color: '#FFFFFF'},
  undo: {minHeight: '44px', paddingInline: '18px', borderRadius: '22px', marginBlockStart: '8px', fontSize: '16px', fontWeight: 650, color: '#FFFFFF', backgroundColor: 'rgba(0, 0, 0, 0.32)', textShadow: 'none', outlineColor: '#FFFFFF'},
  pad: {display: 'grid', gridTemplateColumns: '64px 84px 64px', gridTemplateRows: '64px 84px 64px', justifyContent: 'center', alignItems: 'center', justifyItems: 'center', gap: '4px'},
  arrow: {display: 'grid', placeItems: 'center', width: '64px', height: '64px', borderRadius: '32px', backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'}, opacity: {default: 1, ':disabled': 0.35}},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px'},
  away: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '8px'},
  awayApp: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '7px', paddingBlock: '8px', borderRadius: '18px', fontSize: '14px', lineHeight: '18px', textAlign: 'center', backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  open: {
    position: 'absolute',
    inset: 0,
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '18px',
    animationName: stylex.keyframes({from: {transform: 'scale(0.12)', opacity: 0.4, borderRadius: '90px'}}),
    animationDuration: {default: '340ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'var(--ease-standard)',
  },
  home: {position: 'absolute', bottom: 0, insetInline: 0, height: '56px', display: 'grid', placeItems: 'center', outlineOffset: '-4px'},
  homeBar: {width: '140px', height: '5px', borderRadius: '3px', backgroundColor: 'currentColor'},
});

// ============= PAGE =============

interface Drag {
  id: AppId;
  /** Where the finger is, and where on the tile it took hold. */
  x: number;
  y: number;
  gripX: number;
  gripY: number;
}

export default function MobileWiggleGridEditor() {
  const [home, setHome] = useState(START);
  const [isEditing, setIsEditing] = useState(false);
  const [size, setSize] = useState({w: 390, h: 672});
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pressed, setPressed] = useState<AppId | null>(null);
  const [removed, setRemoved] = useState<{id: AppId; before: Home} | null>(null);
  const [fullCount, setFullCount] = useState(0);
  const [moving, setMoving] = useState<AppId>('postbox');
  const [isMoveOpen, setIsMoveOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [opened, setOpened] = useState<{id: AppId; origin: string} | null>(null);
  const [seen, setSeen] = useState<AppId[]>([]);

  const stage = useRef<HTMLUListElement | null>(null);
  const press = useRef<{id: AppId; x: number; y: number; gripX: number; gripY: number; hasMoved: boolean; wasHeld: boolean} | null>(null);
  const timer = useRef(0);

  useLayoutEffect(() => {
    const node = stage.current;
    if (!node) return undefined;
    const measure = () => setSize({w: node.clientWidth, h: node.clientHeight});
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const column = (size.w - 24) / 4;
  const dockTop = size.h - 14 - DOCK_H;
  const row = Math.min(112, (dockTop - 14) / 5);
  const icon = row < 90 ? 50 : 62;
  const spotFor = (zone: Zone, index: number) =>
    zone === 'grid'
      ? {x: 12 + (index % 4) * column + (column - TILE_W) / 2, y: Math.floor(index / 4) * row + (row < 90 ? 0 : 8)}
      : {x: size.w / 2 + (index - home.dock.length / 2) * column + (column - TILE_W) / 2, y: dockTop + 4};

  const hover = (id: AppId, x: number, y: number) => {
    const zone: Zone = y > dockTop - 6 ? 'dock' : 'grid';
    const count = home.dock.includes(id) ? home.dock.length : home.dock.length + 1;
    const index = zone === 'grid' ? Math.max(0, Math.min(4, Math.floor(y / row))) * 4 + Math.max(0, Math.min(3, Math.floor((x - 12) / column))) : Math.floor((x - size.w / 2) / column + count / 2);
    if (zoneOf(home, id) === zone && home[zone].indexOf(id) === Math.min(index, home[zone].length - 1)) return;
    const next = place(home, id, zone, index);
    if (next) setHome(next);
  };

  const onDown = (event: PointerEvent, id: AppId) => {
    if (event.button !== 0) return;
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    const zone = zoneOf(home, id);
    const spot = spotFor(zone, home[zone].indexOf(id));
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const grip = {id, x, y, gripX: x - spot.x, gripY: y - spot.y};
    press.current = {...grip, hasMoved: false, wasHeld: false};
    event.currentTarget.setPointerCapture(event.pointerId);
    setPressed(id);
    window.clearTimeout(timer.current);
    if (!isEditing) {
      timer.current = window.setTimeout(() => {
        if (!press.current) return;
        press.current.wasHeld = true;
        setIsEditing(true);
        setDrag(grip);
      }, 450);
    }
  };
  const onMove = (event: PointerEvent) => {
    const now = press.current;
    const rect = stage.current?.getBoundingClientRect();
    if (!now || !rect) return;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (!now.hasMoved && Math.hypot(x - now.x, y - now.y) < 7) return;
    now.hasMoved = true;
    if (!isEditing) {
      window.clearTimeout(timer.current);
      return;
    }
    setRemoved(null);
    setDrag({id: now.id, x, y, gripX: now.gripX, gripY: now.gripY});
    hover(now.id, x - now.gripX + TILE_W / 2, y - now.gripY + TILE_H / 2);
  };
  const onUp = () => {
    window.clearTimeout(timer.current);
    if (drag && drag.y > dockTop && zoneOf(home, drag.id) === 'grid') setFullCount(count => count + 1);
    setDrag(null);
    setPressed(null);
  };
  const onTap = (id: AppId, x: number, y: number) => {
    const was = press.current;
    press.current = null;
    if (was && (was.hasMoved || was.wasHeld)) return;
    if (isEditing) {
      setMoving(id);
      setIsMoveOpen(true);
    } else {
      setOpened({id, origin: \`\${x}px \${y}px\`});
      setSeen(all => [...all, id]);
    }
  };

  const remove = (id: AppId) => {
    setRemoved({id, before: home});
    setHome({grid: home.grid.filter(each => each !== id), dock: home.dock.filter(each => each !== id), away: [id, ...home.away]});
  };

  const movingZone = zoneOf(home, moving);
  const movingIndex = home[movingZone].indexOf(moving);
  const step = (by: number) => {
    const next = place(home, moving, movingZone, movingIndex + by);
    if (next) setHome(next);
  };
  const lastIndex = home[movingZone].length - 1;
  const swapZone = () => {
    const next = movingZone === 'grid' ? place(home, moving, 'dock', DOCK_CAP) : place(home, moving, 'grid', GRID_CAP);
    if (next) setHome(next);
  };
  const isOtherFull = movingZone === 'grid' ? home.dock.length >= DOCK_CAP : home.grid.length >= GRID_CAP;

  const openedApp = opened ? APPS[opened.id] : null;
  const isPale = openedApp ? ['#FFFFFF', '#FFF3D0', '#EDEAF6', '#F3F6FA', '#FFC93C', '#8CCB8B'].includes(openedApp.color) : false;
  // A fixed order keeps each tile's element in place while it changes slots.
  const shown = Object.keys(APPS).filter(id => !home.away.includes(id));

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <Wallpaper />
        <header {...stylex.props(s.bar)}>
          {isEditing ? (
            <button type="button" aria-label="Add an app" {...stylex.props(shell.tap, s.pill, s.only)} onClick={() => setIsAddOpen(true)}>
              <Icon icon={PlusIcon} size="md" />
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            {...stylex.props(shell.tap, s.pill, isEditing && s.pillOn)}
            onClick={() => {
              setIsEditing(!isEditing);
              setRemoved(null);
              setIsMoveOpen(false);
            }}>
            {isEditing ? 'Done' : 'Edit'}
          </button>
        </header>
        <div aria-live="polite" {...stylex.props(s.top)}>
          {isEditing && removed ? (
            <>
              <p {...stylex.props(s.tip)}>{APPS[removed.id].name} is off your home screen</p>
              <button
                type="button"
                {...stylex.props(shell.tap, s.undo)}
                onClick={() => {
                  setHome(removed.before);
                  setRemoved(null);
                }}>
                Put it back
              </button>
            </>
          ) : isEditing ? (
            <p {...stylex.props(s.tip)}>Drag an app to move it, or tap it for arrows</p>
          ) : (
            <>
              <p {...stylex.props(s.date)}>Tuesday, October 14</p>
              <Heading level={1} xstyle={s.clock} style={{color: '#FFFFFF'}}>
                9:41
              </Heading>
            </>
          )}
        </div>

        <ul ref={stage} aria-label="Apps" {...stylex.props(shell.plain, t.stage)}>
          <li key={\`dock-\${fullCount}\`} aria-hidden="true" {...stylex.props(t.dock, fullCount > 0 && t.full)} />
          {shown.map((id, i) => {
            const app = APPS[id];
            const zone = zoneOf(home, id);
            const index = home[zone].indexOf(id);
            const isHeld = drag?.id === id;
            const spot = isHeld && drag ? {x: drag.x - drag.gripX, y: drag.y - drag.gripY} : spotFor(zone, index);
            const badge = seen.includes(id) ? undefined : app.badge;
            return (
              <li key={id} {...stylex.props(t.spot, isHeld && t.held)} style={{transform: \`translate(\${spot.x}px, \${spot.y}px)\`}}>
                <div {...stylex.props(isEditing && !isHeld ? t.wiggle : t.still)} style={{animationDelay: \`\${-((i * 67) % 300)}ms\`}}>
                  <button
                    type="button"
                    aria-label={\`\${app.name}\${badge ? \`, \${badge} new\` : ''}\${isEditing ? \`, \${zone === 'dock' ? 'dock' : 'place'} \${index + 1}. Move\` : ''}\`}
                    {...stylex.props(shell.tap, t.app)}
                    onContextMenu={event => event.preventDefault()}
                    onPointerDown={event => onDown(event, id)}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onUp}
                    onClick={() => onTap(id, spot.x + TILE_W / 2, spot.y + (stage.current?.offsetTop ?? 0) + TILE_H / 2)}>
                    <span {...stylex.props(t.icon, pressed === id && !isEditing && t.pressed, isHeld && t.lifted)}>
                      <AppIcon id={id} size={icon} />
                    </span>
                    <span>{app.name}</span>
                    {badge != null && <span {...stylex.props(t.badge)}>{badge}</span>}
                  </button>
                  {isEditing && !isHeld && (
                    <button type="button" aria-label={\`Take \${app.name} off\`} {...stylex.props(shell.tap, t.remove)} onClick={() => remove(id)}>
                      <span {...stylex.props(t.chip)}>
                        <Icon icon={MinusIcon} size="sm" strokeWidth={3} />
                      </span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {opened && openedApp && (
          <section aria-label={openedApp.name} {...stylex.props(s.open)} style={{backgroundColor: openedApp.color, transformOrigin: opened.origin, color: isPale ? '#20242E' : '#FFFFFF'}}>
            <AppIcon id={opened.id} size={148} />
            <Heading level={2} xstyle={shell.title} style={{color: isPale ? '#20242E' : '#FFFFFF'}}>
              {openedApp.name}
            </Heading>
            <button type="button" aria-label="Back to the home screen" {...stylex.props(shell.tap, s.home)} onClick={() => setOpened(null)}>
              <span {...stylex.props(s.homeBar)} />
            </button>
          </section>
        )}
      </div>

      <BottomSheet isOpen={isMoveOpen} onOpenChange={setIsMoveOpen} hasScrim={false} label={\`Move \${APPS[moving].name}\`} height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.pad)}>
            <span />
            <button type="button" aria-label="Up a row" disabled={movingZone === 'dock' || movingIndex < 4} {...stylex.props(shell.tap, s.arrow)} onClick={() => step(-4)}>
              <Icon icon={ArrowUpIcon} size="md" />
            </button>
            <span />
            <button type="button" aria-label="Left" disabled={movingIndex <= 0} {...stylex.props(shell.tap, s.arrow)} onClick={() => step(-1)}>
              <Icon icon={ArrowLeftIcon} size="md" />
            </button>
            <AppIcon id={moving} size={76} />
            <button type="button" aria-label="Right" disabled={movingIndex >= lastIndex} {...stylex.props(shell.tap, s.arrow)} onClick={() => step(1)}>
              <Icon icon={ArrowRightIcon} size="md" />
            </button>
            <span />
            <button type="button" aria-label="Down a row" disabled={movingZone === 'dock' || movingIndex + 4 > lastIndex} {...stylex.props(shell.tap, s.arrow)} onClick={() => step(4)}>
              <Icon icon={ArrowDownIcon} size="md" />
            </button>
            <span />
          </div>
          <div {...stylex.props(s.pair)}>
            <Button
              label={isOtherFull ? (movingZone === 'grid' ? 'Dock is full' : 'Grid is full') : movingZone === 'grid' ? 'Put in the dock' : 'Out of the dock'}
              variant="secondary"
              isDisabled={isOtherFull}
              xstyle={shell.cta}
              onClick={swapZone}
            />
            <Button label="Done" variant="primary" xstyle={shell.cta} onClick={() => setIsMoveOpen(false)} />
          </div>
        </div>
      </BottomSheet>

      <BottomSheet isOpen={isAddOpen} onOpenChange={setIsAddOpen} label="Apps you took off" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {home.away.length === 0 ? 'Everything’s out' : 'Put one back'}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {home.away.length === 0 ? 'Every app you have is on the home screen.' : home.grid.length >= GRID_CAP ? 'The grid is full. Take something off first.' : 'It goes in the first empty place.'}
            </p>
          </div>
          <div {...stylex.props(s.away)}>
            {home.away.map(id => (
              <button
                key={id}
                type="button"
                disabled={home.grid.length >= GRID_CAP}
                {...stylex.props(shell.tap, s.awayApp)}
                onClick={() => {
                  const next = place({...home, away: home.away.filter(each => each !== id)}, id, 'grid', GRID_CAP);
                  if (!next) return;
                  setHome(next);
                  setRemoved(null);
                }}>
                <AppIcon id={id} size={60} />
                {APPS[id].name}
              </button>
            ))}
          </div>
          <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsAddOpen(false)} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};