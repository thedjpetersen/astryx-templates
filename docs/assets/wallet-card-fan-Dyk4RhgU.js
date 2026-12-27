var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Billfold: six cards you can hold, fan out, turn over and pay with.
 *
 * Frame: header 64 | card stage (fill) + detail panel 384. At rest the cards
 * are held like a hand of cards on a wide stage, and stacked like a pocket on
 * a phone. Pick one and it rises to the middle while the rest tuck into a
 * pocket at the bottom edge. It is one set of cards with one layout function,
 * so every move is the same spring.
 *
 * The card in your hand is live: it leans under the pointer, turns over to
 * show its numbers, frosts over when frozen, and drags back down to the
 * pocket. Hold to pay runs a real charge through the balance and the list.
 *
 * Responsive contract:
 *   >=1024px  stage beside the detail panel
 *   <1024px   one scroll: cards first, then the details of the chosen card
 *
 * Fixture policy: invented brands, fixed balances and dates, drawn finishes.
 */

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Switch} from '@astryxdesign/core/Switch';
import {
  ArrowDownToLineIcon,
  CheckIcon,
  CoffeeIcon,
  EyeIcon,
  EyeOffIcon,
  FuelIcon,
  LandmarkIcon,
  NfcIcon,
  PlaneIcon,
  PlusIcon,
  RefreshCwIcon,
  ShoppingBasketIcon,
  SnowflakeIcon,
  TicketIcon,
  TramFrontIcon,
  UtensilsIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type CardId = 'halden' | 'northpine' | 'metro' | 'cinder' | 'museum' | 'meridian';
type Kind = 'bank' | 'transit' | 'stamps' | 'pass';

interface Entry {
  id: string;
  name: string;
  when: string;
  amount: number;
  icon: LucideIcon;
  unit?: 'stamp';
}
interface WalletCard {
  id: CardId;
  brand: string;
  label: string;
  kind: Kind;
  ink: string;
  number: string;
  expires?: string;
  code?: string;
  balance: number;
  limit?: number;
  entries: Entry[];
}

const CARDS: WalletCard[] = [
  {
    id: 'halden', brand: 'Halden', label: 'Credit', kind: 'bank', ink: '#F4F1EA', number: '5290 4418 0067 3921', expires: '09/29', code: '418', balance: 642.18, limit: 6000,
    entries: [
      {id: 'h1', name: 'Mott Noodles', when: 'Today, 12:41 PM', amount: -23.5, icon: UtensilsIcon},
      {id: 'h2', name: 'Juniper Market', when: 'Yesterday', amount: -64.12, icon: ShoppingBasketIcon},
      {id: 'h3', name: 'Payment, thank you', when: 'June 20', amount: 400, icon: ArrowDownToLineIcon},
      {id: 'h4', name: 'Ridge Fuel', when: 'June 18', amount: -51.9, icon: FuelIcon},
    ],
  },
  {
    id: 'northpine', brand: 'Northpine', label: 'Checking', kind: 'bank', ink: '#FFFFFF', number: '4716 2093 5581 0024', expires: '02/28', code: '073', balance: 3208.44,
    entries: [
      {id: 'n1', name: 'Paycheck, Orchard Co', when: 'June 19', amount: 2140, icon: ArrowDownToLineIcon},
      {id: 'n2', name: 'Rent, Alder Lane', when: 'June 1', amount: -1650, icon: LandmarkIcon},
      {id: 'n3', name: 'Juniper Market', when: 'May 30', amount: -38.05, icon: ShoppingBasketIcon},
    ],
  },
  {
    id: 'metro', brand: 'Metroline', label: 'Transit', kind: 'transit', ink: '#10201C', number: 'ML 0884 2716', balance: 14.75,
    entries: [
      {id: 'm1', name: 'Quay Street to Hill Road', when: 'Today, 8:52 AM', amount: -2.75, icon: TramFrontIcon},
      {id: 'm2', name: 'Hill Road to Quay Street', when: 'Yesterday', amount: -2.75, icon: TramFrontIcon},
      {id: 'm3', name: 'Added at a machine', when: 'June 20', amount: 20, icon: PlusIcon},
    ],
  },
  {
    id: 'cinder', brand: 'Cinder & Rye', label: 'Coffee card', kind: 'stamps', ink: '#FFF1DC', number: 'CR 4471', balance: 7,
    entries: [
      {id: 'c1', name: 'Cortado', when: 'Today, 9:10 AM', amount: 1, icon: CoffeeIcon, unit: 'stamp'},
      {id: 'c2', name: 'Oat flat white', when: 'June 22', amount: 1, icon: CoffeeIcon, unit: 'stamp'},
      {id: 'c3', name: 'Cortado', when: 'June 19', amount: 1, icon: CoffeeIcon, unit: 'stamp'},
    ],
  },
  {
    id: 'museum', brand: 'Foundry Museum', label: 'Member', kind: 'pass', ink: '#17130E', number: 'FM 20 118', balance: 2,
    entries: [
      {id: 'u1', name: 'Member since', when: 'March 2024', amount: 0, icon: TicketIcon},
      {id: 'u2', name: 'Guests on each visit', when: 'Two people', amount: 0, icon: LandmarkIcon},
    ],
  },
  {
    id: 'meridian', brand: 'Meridian Air', label: 'Silver', kind: 'pass', ink: '#E9F2FF', number: 'MA 7730 1185', balance: 48210,
    entries: [
      {id: 'a1', name: 'San Francisco to Vienna', when: 'March 3', amount: 0, icon: PlaneIcon},
      {id: 'a2', name: 'Vienna to San Francisco', when: 'March 12', amount: 0, icon: PlaneIcon},
    ],
  },
];
const HOLDER = 'Maya Chen';
const dollars = (value: number) => \`$\${Math.abs(value).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`;

/** What the reader in front of you asks for, by kind of card. */
const TAP: Record<Kind, {title: string; detail: string; amount: number; entry: string; icon: LucideIcon; hold: string; done: string}> = {
  bank: {title: 'Juniper Market', detail: 'Reader is ready', amount: 18.42, entry: 'Juniper Market', icon: ShoppingBasketIcon, hold: 'Hold to pay $18.42', done: 'Paid $18.42'},
  transit: {title: 'Quay Street gate', detail: 'One ride, $2.75', amount: 2.75, entry: 'Quay Street', icon: TramFrontIcon, hold: 'Hold to ride', done: 'Gate is open'},
  stamps: {title: 'Cinder & Rye counter', detail: 'One coffee, one stamp', amount: 1, entry: 'Cortado', icon: CoffeeIcon, hold: 'Hold to collect a stamp', done: 'Stamp added'},
  pass: {title: 'Front desk', detail: 'Scanner is ready', amount: 0, entry: '', icon: TicketIcon, hold: 'Hold to check in', done: 'Checked in'},
};

// ============= CARD FINISHES =============

const CONTOURS = Array.from({length: 13}, (_, i) => {
  const r = 14 + i * 17;
  return \`M\${250 - r} \${70 + i * 3}c0-\${r * 0.7} \${r * 0.5}-\${r * 0.94} \${r}-\${r * 0.92}s\${r * 1.1} \${r * 0.34} \${r * 1.02} \${r * 0.9}-\${r * 0.4} \${r * 1.02}-\${r * 1.02} \${r * 0.98}-\${r * 1}-\${r * 0.36}-\${r}-\${r * 0.96}z\`;
});

/** Each finish is drawn on a 340 by 214 plate. */
const FINISHES: Record<CardId, () => ReactNode> = {
  halden: () => (
    <>
      <defs>
        <linearGradient id="fold-steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4A4D52" />
          <stop offset="0.42" stopColor="#1F2124" />
          <stop offset="0.6" stopColor="#33363B" />
          <stop offset="1" stopColor="#101113" />
        </linearGradient>
      </defs>
      <rect width="340" height="214" fill="url(#fold-steel)" />
      <g stroke="#FFFFFF" strokeWidth="0.700">
        {Array.from({length: 54}, (_, i) => (
          <path key={i} d={\`M0 \${i * 4 + 1}h340\`} opacity={0.02 + ((i * 7) % 5) * 0.012} />
        ))}
      </g>
      <path d="M212 214 298 0h42v214z" fill="#E4B363" />
      <path d="M212 214 298 0h9l-86 214z" fill="#FFE3AE" opacity="0.8" />
    </>
  ),
  northpine: () => (
    <>
      <defs>
        <linearGradient id="fold-pine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0F5C4C" />
          <stop offset="1" stopColor="#04251F" />
        </linearGradient>
      </defs>
      <rect width="340" height="214" fill="url(#fold-pine)" />
      <g fill="none" stroke="#7FE0BF" strokeWidth="1.300">
        {CONTOURS.map((d, i) => (
          <path key={d} d={d} opacity={0.72 - i * 0.045} />
        ))}
      </g>
    </>
  ),
  metro: () => (
    <>
      <rect width="340" height="214" fill="#BFE8D4" />
      <g fill="none" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-10 146h154l26-26h180" stroke="#F0563D" />
        <path d="M112 224l90-90V-10" stroke="#1B5FD0" />
        <path d="M350 176h-90l-56-56-44-44V-10" stroke="#FFB81F" />
        <path d="M286 224v-64l54-54" stroke="#10201C" />
      </g>
      <g fill="#FFFFFF" stroke="#10201C" strokeWidth="4">
        <circle cx="203" cy="120" r="10" />
        <circle cx="286" cy="176" r="8" />
        <circle cx="286" cy="120" r="7" />
        <circle cx="70" cy="146" r="7" />
      </g>
    </>
  ),
  cinder: () => (
    <>
      <rect width="340" height="214" fill="#A4502A" />
      <path d="M0 214C40 120 120 90 190 120s120 10 150-60v154z" fill="#7A3518" />
      <path d="M0 214c60-60 140-60 210-34s100 6 130-24v58z" fill="#4E1F0E" />
      <g fill="none" stroke="#FFD9A8" strokeWidth="6" strokeLinecap="round" opacity="0.9">
        <path d="M262 74c-14-20 14-28 0-50M288 82c-14-20 14-28 0-50M236 82c-14-20 14-28 0-50" />
      </g>
    </>
  ),
  museum: () => (
    <>
      <rect width="340" height="214" fill="#F3EADB" />
      <g transform="translate(22 0)">
      <path d="M190 0h75v75h-75z" fill="#E5432D" />
      <path d="M265 0h75v75h-75z" fill="#17130E" />
      <path d="M340 0a75 75 0 0 1-75 75V0z" fill="#F5B82E" />
      <path d="M190 75h75v75h-75z" fill="#F5B82E" />
      <circle cx="227.500" cy="112.500" r="37.500" fill="#2456C7" />
      <path d="M265 75h75v75h-75z" fill="#2456C7" />
      <path d="M265 150a75 75 0 0 1 75-75v75z" fill="#F3EADB" />
      <path d="M190 150h75v64h-75z" fill="#17130E" />
      <path d="M265 150h75v64h-75z" fill="#E5432D" />
      <path d="M190 37a37 37 0 0 1 75 0z" fill="#F3EADB" />
      </g>
    </>
  ),
  meridian: () => (
    <>
      <defs>
        <linearGradient id="fold-sky" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#1C2E78" />
          <stop offset="0.5" stopColor="#4E5FC7" />
          <stop offset="0.8" stopColor="#C08BD0" />
          <stop offset="1" stopColor="#FFB79A" />
        </linearGradient>
      </defs>
      <rect width="340" height="214" fill="url(#fold-sky)" />
      <g fill="none" stroke="#FFFFFF" opacity="0.42">
        <path d="M-40 260a230 230 0 0 1 420 0M-10 270a200 200 0 0 1 360 0M30 280a160 160 0 0 1 280 0M-70 250a270 270 0 0 1 480 0" strokeWidth="1.200" />
        <path d="M170 40v180M60 74l70 160M280 74l-70 160" strokeWidth="1.200" />
      </g>
      <path d="M214 92 296 40l10 8-44 52 26 8 14-8 6 4-14 18-22 6-6-4 4-12-18-22-46 12z" fill="#FFFFFF" />
    </>
  ),
};

function BrandGlyph({id}: {id: CardId}) {
  return (
    <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round">
      {id === 'halden' && <path d="M6 5v18M22 5v18M6 14h16" />}
      {id === 'northpine' && <path d="M14 3 6 14h4l-5 8h18l-5-8h4zM14 22v4" />}
      {id === 'metro' && <><circle cx="14" cy="14" r="10" /><path d="M9 18v-8l5 5 5-5v8" /></>}
      {id === 'cinder' && <path d="M5 10h14v6a7 7 0 0 1-14 0zM19 11h2a3 3 0 0 1 0 6h-2M9 3v3M14 3v3" />}
      {id === 'museum' && <path d="M4 24V12l10-7 10 7v12M10 24v-8M18 24v-8M3 24h22" />}
      {id === 'meridian' && <><circle cx="14" cy="14" r="10" /><path d="M14 4c-7 6-7 14 0 20M14 4c7 6 7 14 0 20M4 14h20" /></>}
    </svg>
  );
}

function Chip() {
  return (
    <svg viewBox="0 0 44 34" width="42" height="32" aria-hidden="true">
      <rect x="0.750" y="0.750" width="42.500" height="32.500" rx="7" fill="#E9CD8C" stroke="#A9843B" strokeWidth="1.200" />
      <path d="M0 12h14M0 22h14M30 12h14M30 22h14M14 0v34M30 0v34M14 17h16" stroke="#A9843B" strokeWidth="1.300" fill="none" />
    </svg>
  );
}

/** Bars from a fixed rule on the card number. */
function CodeStrip({seed, height}: {seed: string; height: number}) {
  let x = 0;
  const bars: ReactNode[] = [];
  for (let i = 0; i < 58; i++) {
    const w = 1.4 + ((seed.charCodeAt(i % seed.length) * (i + 3)) % 4) * 0.9;
    bars.push(<rect key={i} x={x} y="0" width={w} height="40" fill="#14161A" />);
    x += w + 1.6 + ((seed.charCodeAt((i + 2) % seed.length) + i) % 3) * 0.8;
  }
  return (
    <svg viewBox={\`0 0 \${x.toFixed(1)} 40\`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      {bars}
    </svg>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const NARROW = '@media (max-width: 1023px)';
const SPRING = 'cubic-bezier(0.26, 1.16, 0.32, 1)';

const palette = {
  '--fold': 'light-dark(#8A4B12, #F0B06A)',
  '--fold-on': 'light-dark(#FFFFFF, #2A1400)',
  '--fold-soft': 'light-dark(#F7E9DA, #35281B)',
  '--fold-stage': 'light-dark(#ECE7E1, #141312)',
  '--fold-stitch': 'light-dark(#C7B9A9, #3B3530)',
  '--fold-leather': 'light-dark(#D9CCBD, #231F1B)',
} as CSSProperties;

const drop = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(10px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});
const ripple = stylex.keyframes({
  from: {opacity: 0.6, transform: 'scale(0.5)'},
  to: {opacity: 0, transform: 'scale(1.9)'},
});

const s = stylex.create({
  page: {display: 'flex', flexDirection: 'column', height: '100dvh', backgroundColor: 'var(--fold-stage)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  main: {display: {default: 'grid', [NARROW]: 'flex'}, flexDirection: 'column', gridTemplateColumns: {default: 'minmax(0, 1fr) 384px', [NARROW]: 'minmax(0, 1fr)'}, flexGrow: 1, minHeight: 0, overflowY: {default: 'hidden', [NARROW]: 'auto'}, overflowX: 'hidden'},
  grow: {flexGrow: 1, minWidth: 0},
  secondary: {fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  // ---- stage ----
  stage: {position: 'relative', flexShrink: 0, minWidth: 0, minHeight: 0, overflow: 'hidden', perspective: 1600},
  brand: {position: 'absolute', top: {default: 20, [NARROW]: 14}, insetInlineStart: {default: 24, [NARROW]: 16}, insetInlineEnd: {default: 24, [NARROW]: 16}, display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, zIndex: 40, pointerEvents: 'none'},
  mark: {display: 'block', width: 30, height: 30},
  brandName: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.1875rem', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.02em'},
  back: {pointerEvents: 'auto', marginInlineStart: 'auto'},
  pocket: {position: 'absolute', insetInline: 0, bottom: 0, zIndex: 30, pointerEvents: 'none', transitionProperty: 'transform', transitionDuration: {default: '520ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0.8, 0.3, 1)'},
  pocketSvg: {display: 'block', width: '100%', height: 84},
  leather: {display: 'grid', placeItems: 'center', height: 'calc(100% - 83px)', marginTop: -1, paddingBottom: 28, boxSizing: 'border-box', overflow: 'hidden', backgroundColor: 'var(--fold-leather)'},

  // ---- a card ----
  slot: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    transformStyle: 'preserve-3d',
    transitionProperty: 'transform',
    transitionDuration: {default: '620ms', [CALM]: '0ms'},
    transitionTimingFunction: SPRING,
  },
  slotHeld: {transitionDuration: '0ms', cursor: 'grabbing', touchAction: 'none'},
  slotLive: {touchAction: 'none'},
  lift: {position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transitionProperty: 'transform', transitionDuration: {default: '260ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)'},
  liftRest: {transform: {default: 'translateY(0)', [HOVER]: {default: 'translateY(0)', ':is(button:hover > *)': 'translateY(-26px)'}}},
  turn: {position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transitionProperty: 'transform', transitionDuration: {default: '680ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0.9, 0.25, 1)'},
  turned: {transform: 'rotateY(180deg)'},
  face: {position: 'absolute', inset: 0, borderRadius: 18, overflow: 'hidden', backfaceVisibility: 'hidden', boxShadow: '0 1px 2px rgba(20, 12, 4, 0.3), 0 14px 34px -8px rgba(20, 12, 4, 0.42)'},
  faceBack: {transform: 'rotateY(180deg)', backgroundColor: '#23262B', color: '#FFFFFF'},
  plate: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  edge: {position: 'absolute', inset: 0, borderRadius: 18, boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.4), inset 0 0 0 1px rgba(255, 255, 255, 0.12)', pointerEvents: 'none'},
  shine: {position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'soft-light', transitionProperty: 'opacity', transitionDuration: '240ms'},
  frost: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', backgroundColor: 'rgba(214, 232, 246, 0.72)', color: '#1B4060', pointerEvents: 'none', transitionProperty: 'opacity', transitionDuration: '320ms'},
  focus: {position: 'absolute', inset: -5, borderRadius: 23, pointerEvents: 'none', borderWidth: 2, borderStyle: 'solid', borderColor: {default: 'transparent', ':is(button:focus-visible *)': 'var(--color-accent)'}},

  // Type on the plate, in units of the 340px card.
  type: {position: 'absolute', left: 0, top: 0, width: 340, height: 214, transformOrigin: '0 0'},
  plateHead: {position: 'absolute', insetInlineStart: 18, top: 14, display: 'flex', alignItems: 'center', gap: 9},
  plateBrand: {fontFamily: 'var(--font-family-heading)', fontSize: 18, lineHeight: '22px', fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  plateLabel: {position: 'absolute', insetInlineStart: 18, bottom: 16, fontSize: 13, lineHeight: '18px', fontWeight: 600},
  plateNumber: {position: 'absolute', insetInlineStart: 18, bottom: 38, fontFamily: 'var(--font-family-code)', fontSize: 17, lineHeight: '22px', letterSpacing: '0.02em', whiteSpace: 'nowrap'},
  plateChip: {position: 'absolute', insetInlineStart: 18, top: 62},
  stamps: {position: 'absolute', insetInlineStart: 18, top: 62, display: 'grid', gridTemplateColumns: 'repeat(5, 30px)', gap: 8},
  stamp: {display: 'grid', placeItems: 'center', width: 30, height: 30, boxSizing: 'border-box', borderRadius: 30, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'rgba(255, 241, 220, 0.6)'},
  stampOn: {backgroundColor: '#FFF1DC', color: '#7A3518', borderColor: '#FFF1DC'},
  stripe: {position: 'absolute', insetInline: 0, top: 22, height: 40, backgroundColor: '#0B0C0E'},
  backRow: {position: 'absolute', insetInline: 18, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  backLabel: {fontSize: 12, lineHeight: '16px', color: 'rgba(255, 255, 255, 0.76)'},
  backValue: {fontFamily: 'var(--font-family-code)', fontSize: 17, lineHeight: '24px'},
  codeBox: {position: 'absolute', insetInline: 18, top: 74, height: 84, boxSizing: 'border-box', padding: 14, borderRadius: 10, backgroundColor: '#FFFFFF'},

  // ---- controls under the card in hand ----
  tools: {position: 'absolute', display: 'flex', justifyContent: 'center', gap: 8, zIndex: 25, animationName: drop, animationDuration: {default: '320ms', [CALM]: '1ms'}, animationDelay: '180ms', animationFillMode: 'both'},
  tool: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingInline: 18,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--color-background-popover)', [HOVER]: {default: 'var(--color-background-popover)', ':hover': 'var(--fold-soft)'}},
    boxShadow: 'var(--shadow-med)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.9375rem',
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // ---- panel ----
  panel: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    flexGrow: 1,
    minWidth: 0,
    minHeight: 0,
    boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 20},
    paddingTop: {default: 28, [NARROW]: 24},
    paddingBottom: 32,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border)',
    borderStartStartRadius: {default: 0, [NARROW]: 28},
    borderStartEndRadius: {default: 0, [NARROW]: 28},
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    position: 'relative',
    zIndex: 35,
  },
  panelIn: {animationName: drop, animationDuration: {default: '320ms', [CALM]: '1ms'}},
  heading: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1rem', lineHeight: '24px', fontWeight: 600},
  figure: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '2.625rem', lineHeight: '50px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  meter: {height: 8, borderRadius: 8, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden', marginTop: 12, marginBottom: 6},
  meterFill: {height: '100%', borderRadius: 8, backgroundColor: 'var(--fold)', transitionProperty: 'width', transitionDuration: {default: '420ms', [CALM]: '0ms'}},

  reader: {display: 'flex', alignItems: 'center', gap: 14, marginTop: 24, marginBottom: 12},
  readerIcon: {position: 'relative', display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0, borderRadius: 14, backgroundColor: 'var(--fold-soft)', color: 'var(--fold)'},
  readerPing: {position: 'absolute', inset: 0, borderRadius: 14, borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--fold)', animationName: ripple, animationDuration: '900ms', animationTimingFunction: 'ease-out', animationFillMode: 'both'},
  strong: {fontSize: '1rem', lineHeight: '22px', fontWeight: 600},
  hold: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
    height: 56,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    overflow: 'hidden',
    backgroundColor: 'var(--fold)',
    color: 'var(--fold-on)',
    fontFamily: 'inherit',
    fontSize: '1rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
    transform: {default: 'scale(1)', ':active': 'scale(0.98)'},
    transitionProperty: 'transform, background-color',
    transitionDuration: '160ms',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  holdDone: {backgroundColor: 'var(--color-success)', color: 'var(--color-on-success)'},
  holdOff: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  holdFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--fold-on)', opacity: 0.24, transformOrigin: 'left center'},
  holdText: {position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 10},

  row: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 60},
  rowButton: {
    width: 'calc(100% + 24px)',
    marginInline: -12,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    gridTemplateColumns: '64px minmax(0, 1fr) auto',
    minHeight: 68,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowIcon: {display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 12, backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  rowAmount: {fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  credit: {color: 'var(--color-text-success)'},
  mini: {position: 'relative', display: 'block', width: 64, height: 40, borderRadius: 7, overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)'},
  list: {listStyle: 'none', margin: 0, padding: 0},
  newest: {animationName: drop, animationDuration: {default: '420ms', [CALM]: '1ms'}},
  gapTop: {marginTop: 28, marginBottom: 4},
  settings: {display: 'grid', gap: 16, marginTop: 28, paddingTop: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  srOnly: {position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap'},
});

// ============= PIECES =============

function BillfoldMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M5 11 18.500 3.500a2 2 0 0 1 2.800.8L25 11z" fill="#E5432D" />
      <path d="M8 11l14-4.500a2 2 0 0 1 2.500 1.300l1 3.200z" fill="#F5B82E" />
      <rect x="2" y="10" width="26" height="17" rx="5" fill="var(--fold)" />
      <path d="M28 15.500h-6a3 3 0 0 0 0 6h6z" fill="var(--fold-on)" />
    </svg>
  );
}

const Plate = memo(function Plate({id}: {id: CardId}) {
  return (
    <svg viewBox="0 0 340 214" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.plate)}>
      {FINISHES[id]()}
    </svg>
  );
});

/** Press and hold. A short tap only nudges the bar, so nothing pays by accident. */
function HoldButton({text, done, isDone, isOff, offText, onComplete}: {text: string; done: string; isDone: boolean; isOff: boolean; offText: string; onComplete: () => void}) {
  const [fill, setFill] = useState(0);
  const raf = useRef(0);
  const value = useRef(0);
  const finish = useRef(onComplete);
  finish.current = onComplete;
  const run = (direction: 1 | -1) => {
    cancelAnimationFrame(raf.current);
    let last = 0;
    const tick = (now: number) => {
      const dt = last === 0 ? 0 : now - last;
      last = now;
      value.current = Math.min(1, Math.max(0, value.current + (direction * dt) / (direction === 1 ? 850 : 260)));
      setFill(value.current);
      if (value.current >= 1) {
        value.current = 0;
        setFill(0);
        finish.current();
        return;
      }
      if (direction === 1 || value.current > 0) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const isLocked = isDone || isOff;
  return (
    <button
      type="button"
      disabled={isLocked}
      onPointerDown={e => {
        if (e.button === 0) run(1);
      }}
      onPointerUp={() => run(-1)}
      onPointerLeave={() => run(-1)}
      onPointerCancel={() => run(-1)}
      onContextMenu={e => e.preventDefault()}
      onKeyDown={e => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          run(1);
        }
      }}
      onKeyUp={() => run(-1)}
      {...stylex.props(s.hold, isOff && s.holdOff, isDone && s.holdDone)}>
      <span aria-hidden="true" style={{transform: \`scaleX(\${fill})\`}} {...stylex.props(s.holdFill)} />
      <span {...stylex.props(s.holdText)}>
        <Icon icon={isDone ? CheckIcon : isOff ? SnowflakeIcon : NfcIcon} size="md" color="inherit" />
        {isDone ? done : isOff ? offText : text}
      </span>
    </button>
  );
}

function summary(card: WalletCard) {
  if (card.kind === 'stamps') return card.balance >= 10 ? 'Free coffee' : \`\${card.balance} of 10\`;
  if (card.id === 'museum') return \`\${card.balance} guests\`;
  if (card.id === 'meridian') return \`\${card.balance.toLocaleString('en-US')} miles\`;
  return dollars(card.balance);
}

// ============= PAGE =============

export default function WalletCardFan() {
  const isNarrow = useMediaQuery('(max-width: 1023px)');
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [cards, setCards] = useState(CARDS);
  const [openId, setOpenId] = useState<CardId | null>(null);
  const [isTurned, setIsTurned] = useState(false);
  const [isShown, setIsShown] = useState(false);
  const [frozen, setFrozen] = useState<ReadonlySet<CardId>>(new Set());
  const [mainCard, setMainCard] = useState<CardId>('halden');
  const [paid, setPaid] = useState<CardId | null>(null);
  const [message, setMessage] = useState('');
  const [size, setSize] = useState({w: 0, h: 0});
  const [dragY, setDragY] = useState<number | null>(null);
  const [tilt, setTilt] = useState({x: 0.5, y: 0.5, isOn: false});
  const stageRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const payCount = useRef(0);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const read = () => setSize({w: stage.clientWidth, h: stage.clientHeight});
    read();
    const observer = new ResizeObserver(read);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const open = cards.find(card => card.id === openId) ?? null;
  const isFrozen = openId !== null && frozen.has(openId);
  const money = cards.filter(card => card.kind === 'bank' && card.limit === undefined).reduce((sum, card) => sum + card.balance, 0);
  const owed = cards.filter(card => card.limit !== undefined).reduce((sum, card) => sum + card.balance, 0);

  const pick = useCallback((id: CardId | null) => {
    setOpenId(id);
    setIsTurned(false);
    setIsShown(false);
    setPaid(null);
    setDragY(null);
    setTilt({x: 0.5, y: 0.5, isOn: false});
    mainRef.current?.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  useEffect(() => {
    if (paid === null) return undefined;
    const timer = window.setTimeout(() => setPaid(null), 2600);
    return () => window.clearTimeout(timer);
  }, [paid]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openId) {
        pick(null);
        return;
      }
      if (openId && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const index = cards.findIndex(card => card.id === openId);
        pick(cards[(index + (e.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length].id);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, cards, pick]);

  // ---- layout: every card, in either state, from one function ----
  const count = cards.length;
  const cardW = isNarrow ? Math.min(size.w - 32, 400) : Math.min(372, size.w * 0.4);
  const cardH = cardW * (214 / 340);
  const heroW = isNarrow ? cardW : Math.min(480, size.w * 0.5);
  const heroScale = heroW / cardW;
  const heroTop = isNarrow ? 72 : (size.h - cardH * heroScale) / 2 - 70;

  const restPocket = isNarrow ? 0 : Math.round(size.h * 0.38);

  const poseOf = (index: number) => {
    const mid = (count - 1) / 2;
    const openIndex = cards.findIndex(card => card.id === openId);
    if (openIndex === -1) {
      if (isNarrow) return {x: (size.w - cardW) / 2, y: 64 + index * 58, r: 0, scale: 1, z: index + 1};
      // A hand of cards: each turns about a point far below the stage.
      const angle = (index - mid) * 10;
      const reach = Math.max(260, (size.w / 2 - cardW * 0.6 - 24) / Math.sin((mid * 10 * Math.PI) / 180));
      const rad = (angle * Math.PI) / 180;
      return {
        x: size.w / 2 - cardW / 2 + Math.sin(rad) * reach,
        y: size.h - restPocket - cardH * 0.92 + (1 - Math.cos(rad)) * reach,
        r: angle,
        scale: 1,
        z: index + 1,
      };
    }
    if (index === openIndex) {
      return {x: (size.w - cardW) / 2, y: heroTop + (cardH * (heroScale - 1)) / 2 + (dragY ?? 0), r: 0, scale: heroScale * (1 - Math.max(0, dragY ?? 0) / 2600), z: 20};
    }
    const order = index > openIndex ? index - 1 : index;
    const spread = (count - 2) / 2;
    const step = isNarrow ? 14 : 46;
    return {
      x: (size.w - cardW) / 2 + (order - spread) * step,
      y: size.h - (isNarrow ? 104 : 128) + Math.abs(order - spread) * 5 - (dragY ?? 0) * 0.12,
      r: (order - spread) * 3,
      scale: isNarrow ? 0.86 : 0.9,
      z: order + 1,
    };
  };
  const stageHeight = isNarrow ? (openId ? heroTop + cardH * heroScale + 72 + 124 : 64 + (count - 1) * 58 + cardH + 28) : undefined;

  // ---- the card in your hand ----
  const hand = useRef<{y: number; x: number; moved: boolean; t: number} | null>(null);
  const wasMoved = useRef(false);
  const onHeroDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    hand.current = {y: e.clientY, x: e.clientX, moved: false, t: e.timeStamp};
    wasMoved.current = false;
  };
  const onHeroMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const h = hand.current;
    if (h) {
      const dy = e.clientY - h.y;
      if (!h.moved && Math.abs(dy) < 6) return;
      h.moved = true;
      wasMoved.current = true;
      setDragY(dy < 0 ? dy * 0.22 : dy);
      return;
    }
    if (isCalm || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTilt({x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height, isOn: true});
  };
  const onHeroUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const h = hand.current;
    hand.current = null;
    if (!h?.moved) return;
    const dy = e.clientY - h.y;
    const speed = dy / Math.max(1, e.timeStamp - h.t);
    setDragY(null);
    if (e.type !== 'pointercancel' && dy + speed * 120 > 130) pick(null);
  };

  // ---- actions ----
  const turnOver = () => {
    setIsTurned(!isTurned);
    if (isTurned) setIsShown(false);
  };
  const tapReader = () => {
    if (!open) return;
    const tap = TAP[open.kind];
    payCount.current += 1;
    const entry: Entry | null =
      open.kind === 'pass'
        ? null
        : {id: \`p\${payCount.current}\`, name: tap.entry, when: 'Just now', amount: open.kind === 'stamps' ? 1 : -tap.amount, icon: tap.icon, unit: open.kind === 'stamps' ? 'stamp' : undefined};
    setCards(list =>
      list.map(card => {
        if (card.id !== open.id) return card;
        const change = card.kind === 'pass' ? 0 : card.kind === 'stamps' ? (card.balance >= 10 ? -9 : 1) : card.limit !== undefined ? tap.amount : -tap.amount;
        return {...card, balance: Math.round((card.balance + change) * 100) / 100, entries: entry ? [entry, ...card.entries] : card.entries};
      }),
    );
    setPaid(open.id);
    setMessage(\`\${tap.done} with \${open.brand}.\`);
  };
  const topUp = () => {
    if (!open) return;
    payCount.current += 1;
    setCards(list => list.map(card => (card.id === open.id ? {...card, balance: card.balance + 20, entries: [{id: \`p\${payCount.current}\`, name: 'Added from Northpine', when: 'Just now', amount: 20, icon: PlusIcon}, ...card.entries]} : card.id === 'northpine' ? {...card, balance: card.balance - 20, entries: [{id: \`q\${payCount.current}\`, name: 'Metroline card', when: 'Just now', amount: -20, icon: TramFrontIcon}, ...card.entries]} : card)));
    setMessage('Added $20 from Northpine.');
  };

  const isShort = open?.kind === 'transit' && open.balance < 2.75;
  const amountText = (entry: Entry) =>
    entry.unit === 'stamp' ? '1 stamp' : entry.amount === 0 ? '' : entry.amount > 0 ? \`+\${dollars(entry.amount)}\` : dollars(entry.amount);

  return (
    <div style={palette} {...stylex.props(s.page)}>
      <main ref={mainRef} {...stylex.props(s.main)}>
        <section ref={stageRef} aria-label="Your cards" style={{height: stageHeight}} {...stylex.props(s.stage)}>
          <div {...stylex.props(s.brand)}>
            <BillfoldMark />
            <h1 {...stylex.props(s.brandName)}>Billfold</h1>
            {open && (
              <button type="button" onClick={() => pick(null)} {...stylex.props(s.tool, s.back)}>
                All cards
              </button>
            )}
          </div>

          {size.w > 0 &&
            cards.map((card, index) => {
              const pose = poseOf(index);
              const isHero = card.id === openId;
              const isBack = isHero && isTurned;
              const lean = isHero && tilt.isOn && dragY === null ? \`rotateX(\${(0.5 - tilt.y) * 14}deg) rotateY(\${(tilt.x - 0.5) * 18}deg)\` : undefined;
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-label={isHero ? \`\${card.brand}, turn over\` : \`\${card.brand} \${card.label}, \${summary(card)}\`}
                  aria-pressed={isHero}
                  onClick={() => {
                    if (wasMoved.current) wasMoved.current = false;
                    else if (isHero) turnOver();
                    else pick(card.id);
                  }}
                  onPointerDown={isHero ? onHeroDown : undefined}
                  onPointerMove={isHero ? onHeroMove : undefined}
                  onPointerUp={isHero ? onHeroUp : undefined}
                  onPointerCancel={isHero ? onHeroUp : undefined}
                  onPointerLeave={isHero ? () => setTilt({x: 0.5, y: 0.5, isOn: false}) : undefined}
                  style={{
                    width: cardW,
                    height: cardH,
                    zIndex: pose.z,
                    transform: \`translate3d(\${pose.x}px, \${pose.y}px, 0) rotate(\${pose.r}deg) scale(\${pose.scale})\`,
                    transitionDelay: dragY !== null || isCalm ? '0ms' : \`\${isHero ? 0 : index * 22}ms\`,
                  }}
                  {...stylex.props(s.slot, isHero && s.slotLive, dragY !== null && s.slotHeld)}>
                  <span style={lean ? {transform: lean} : undefined} {...stylex.props(s.lift, !isHero && !isNarrow && s.liftRest)}>
                    <span {...stylex.props(s.turn, isBack && s.turned)}>
                      <span style={{color: card.ink}} {...stylex.props(s.face)}>
                        <Plate id={card.id} />
                        <span style={{transform: \`scale(\${cardW / 340})\`}} {...stylex.props(s.type)}>
                          <span {...stylex.props(s.plateHead)}>
                            <BrandGlyph id={card.id} />
                            <span {...stylex.props(s.plateBrand)}>{card.brand}</span>
                          </span>
                          {card.kind === 'bank' && (
                            <>
                              <span {...stylex.props(s.plateChip)}>
                                <Chip />
                              </span>
                              <span {...stylex.props(s.plateNumber)}>•••• {card.number.slice(-4)}</span>
                            </>
                          )}
                          {card.kind === 'stamps' && (
                            <span {...stylex.props(s.stamps)}>
                              {Array.from({length: 10}, (_, i) => (
                                <span key={i} {...stylex.props(s.stamp, i < card.balance && s.stampOn)}>
                                  {i < card.balance && <Icon icon={CoffeeIcon} size="sm" color="inherit" />}
                                </span>
                              ))}
                            </span>
                          )}
                          <span {...stylex.props(s.plateLabel)}>{card.kind === 'pass' ? HOLDER : card.label}</span>
                        </span>
                        <span style={{opacity: isHero && tilt.isOn ? 1 : 0.35, backgroundImage: \`radial-gradient(circle at \${tilt.x * 100}% \${tilt.y * 100}%, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0) 55%)\`}} {...stylex.props(s.shine)} />
                        <span {...stylex.props(s.edge)} />
                        <span style={{opacity: frozen.has(card.id) ? 1 : 0}} {...stylex.props(s.frost)}>
                          <Icon icon={SnowflakeIcon} size="lg" color="inherit" style={{width: 52, height: 52}} />
                        </span>
                      </span>
                      <span aria-hidden={!isBack} {...stylex.props(s.face, s.faceBack)}>
                        <span style={{transform: \`scale(\${cardW / 340})\`}} {...stylex.props(s.type)}>
                          {card.kind === 'bank' ? (
                            <>
                              <span {...stylex.props(s.stripe)} />
                              <span style={{top: 78}} {...stylex.props(s.backRow)}>
                                <span {...stylex.props(s.backLabel)}>Card number</span>
                              </span>
                              <span style={{top: 96}} {...stylex.props(s.backRow)}>
                                <span {...stylex.props(s.backValue)}>{isHero && isShown ? card.number : \`•••• •••• •••• \${card.number.slice(-4)}\`}</span>
                              </span>
                              <span style={{top: 140, justifyContent: 'flex-start', gap: 36}} {...stylex.props(s.backRow)}>
                                <span>
                                  <span style={{display: 'block'}} {...stylex.props(s.backLabel)}>Expires</span>
                                  <span {...stylex.props(s.backValue)}>{isHero && isShown ? card.expires : '••/••'}</span>
                                </span>
                                <span>
                                  <span style={{display: 'block'}} {...stylex.props(s.backLabel)}>Security code</span>
                                  <span {...stylex.props(s.backValue)}>{isHero && isShown ? card.code : '•••'}</span>
                                </span>
                              </span>
                            </>
                          ) : (
                            <>
                              <span style={{top: 22}} {...stylex.props(s.backRow)}>
                                <span {...stylex.props(s.plateBrand)}>{card.brand}</span>
                                <span {...stylex.props(s.backLabel)}>{card.label}</span>
                              </span>
                              <span {...stylex.props(s.codeBox)}>
                                <CodeStrip seed={card.number} height={56} />
                              </span>
                              <span style={{top: 170}} {...stylex.props(s.backRow)}>
                                <span {...stylex.props(s.backValue)}>{card.number}</span>
                                <span {...stylex.props(s.backLabel)}>{HOLDER}</span>
                              </span>
                            </>
                          )}
                        </span>
                      </span>
                    </span>
                    <span aria-hidden="true" {...stylex.props(s.focus)} />
                  </span>
                </button>
              );
            })}

          {open && dragY === null && (
            <div key={open.id} style={{top: heroTop + cardH * heroScale + (isNarrow ? 14 : 24), left: 0, right: 0}} {...stylex.props(s.tools)}>
              <button type="button" onClick={turnOver} {...stylex.props(s.tool)}>
                <Icon icon={RefreshCwIcon} size="sm" color="inherit" />
                Turn over
              </button>
              {open.kind === 'bank' && (
                <button
                  type="button"
                  aria-pressed={isShown}
                  onClick={() => {
                    setIsShown(value => !value);
                    setIsTurned(true);
                  }}
                  {...stylex.props(s.tool)}>
                  <Icon icon={isShown ? EyeOffIcon : EyeIcon} size="sm" color="inherit" />
                  {isShown ? 'Hide numbers' : 'Show numbers'}
                </button>
              )}
            </div>
          )}

          {/* The pocket the other cards tuck into. */}
          <div aria-hidden="true" style={{height: Math.max(84, restPocket), transform: open ? \`translateY(\${Math.max(84, restPocket) - 84}px)\` : isNarrow ? 'translateY(110%)' : 'translateY(0)'}} {...stylex.props(s.pocket)}>
            <svg viewBox="0 0 1000 84" preserveAspectRatio="none" {...stylex.props(s.pocketSvg)}>
              <path d="M0 30C160 30 340 30 420 30c30 0 36 18 80 18s50-18 80-18c80 0 260 0 420 0v54H0z" fill="var(--fold-leather)" />
              <path d="M0 40H416c30 0 38 18 84 18s54-18 84-18h416" fill="none" stroke="var(--fold-stitch)" strokeWidth="2" strokeDasharray="9 7" vectorEffect="non-scaling-stroke" />
            </svg>
            <div {...stylex.props(s.leather)}>
              <svg viewBox="0 0 30 30" width="44" height="44" fill="var(--fold-stitch)">
                <path d="M5 9 18.500 1.500a2 2 0 0 1 2.800.8L25 9zM2 14a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v1.500h-6a3 3 0 0 0 0 6h6V22a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5z" />
              </svg>
            </div>
          </div>
        </section>

        <aside aria-label={open ? open.brand : 'All cards'} {...stylex.props(s.panel)}>
          {!open && (
            <div key="all" {...stylex.props(s.panelIn)}>
              <h2 {...stylex.props(s.heading)}>In checking</h2>
              <p {...stylex.props(s.figure)}>{dollars(money)}</p>
              <div {...stylex.props(s.secondary)}>{dollars(owed)} owed on credit</div>
              <h2 {...stylex.props(s.heading, s.gapTop)}>Cards</h2>
              <ul {...stylex.props(s.list)}>
                {cards.map(card => (
                  <li key={card.id}>
                    <button type="button" onClick={() => pick(card.id)} {...stylex.props(s.row, s.rowButton)}>
                      <span {...stylex.props(s.mini)}>
                        <Plate id={card.id} />
                      </span>
                      <span {...stylex.props(s.grow)}>
                        <span style={{display: 'block'}} {...stylex.props(s.strong, s.truncate)}>{card.brand}</span>
                        <span style={{display: 'block'}} {...stylex.props(s.secondary, s.truncate)}>{frozen.has(card.id) ? 'Frozen' : mainCard === card.id ? \`\${card.label}, pays first\` : card.label}</span>
                      </span>
                      <span {...stylex.props(s.rowAmount)}>{summary(card)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {open && (
            <div key={open.id} {...stylex.props(s.panelIn)}>
              <h2 {...stylex.props(s.heading)}>
                {open.kind === 'stamps' ? 'Stamps' : open.kind === 'transit' ? 'Left on the card' : open.id === 'museum' ? 'Guests you can bring' : open.id === 'meridian' ? 'Miles' : open.limit ? 'You owe' : 'Available'}
              </h2>
              <p {...stylex.props(s.figure)}>{open.kind === 'stamps' ? \`\${open.balance} of 10\` : open.kind === 'pass' ? open.balance.toLocaleString('en-US') : dollars(open.balance)}</p>
              {(open.limit !== undefined || open.kind === 'stamps') && (
                <>
                  <div {...stylex.props(s.meter)}>
                    <div style={{width: \`\${Math.min(100, (open.balance / (open.limit ?? 10)) * 100)}%\`}} {...stylex.props(s.meterFill)} />
                  </div>
                  <div {...stylex.props(s.secondary)}>
                    {open.limit !== undefined ? \`\${dollars(open.limit - open.balance)} left to spend\` : open.balance >= 10 ? 'Your next coffee is free' : \`\${10 - open.balance} more for a free coffee\`}
                  </div>
                </>
              )}
              {open.id === 'northpine' && <div {...stylex.props(s.secondary)}>Ends in {open.number.slice(-4)}</div>}

              <div {...stylex.props(s.reader)}>
                <span {...stylex.props(s.readerIcon)}>
                  <Icon icon={TAP[open.kind].icon} size="md" color="inherit" />
                  {paid === open.id && <span {...stylex.props(s.readerPing)} />}
                </span>
                <div {...stylex.props(s.grow)}>
                  <div {...stylex.props(s.strong)}>{open.id === 'meridian' ? 'Gate A14' : TAP[open.kind].title}</div>
                  <div {...stylex.props(s.secondary)}>{open.kind === 'stamps' && open.balance >= 10 ? 'This one is free' : TAP[open.kind].detail}</div>
                </div>
                {open.kind === 'transit' && <Button label="Add $20" variant="secondary" onClick={topUp} />}
              </div>
              <HoldButton
                text={open.kind === 'stamps' && open.balance >= 10 ? 'Hold for a free coffee' : TAP[open.kind].hold}
                done={TAP[open.kind].done}
                isDone={paid === open.id}
                isOff={isFrozen || isShort}
                offText={isFrozen ? 'Unfreeze to use this card' : 'Add money to ride'}
                onComplete={tapReader}
              />

              <h2 {...stylex.props(s.heading, s.gapTop)}>{open.id === 'meridian' ? 'Flights' : open.kind === 'pass' ? 'Membership' : 'Latest'}</h2>
              <ul {...stylex.props(s.list)}>
                {open.entries.map((entry, i) => (
                  <li key={entry.id} {...stylex.props(s.row, i === 0 && entry.when === 'Just now' && s.newest)}>
                    <span {...stylex.props(s.rowIcon)}>
                      <Icon icon={entry.icon} size="sm" color="inherit" />
                    </span>
                    <div {...stylex.props(s.grow)}>
                      <div {...stylex.props(s.strong, s.truncate)}>{entry.name}</div>
                      <div {...stylex.props(s.secondary)}>{entry.when}</div>
                    </div>
                    <span {...stylex.props(s.rowAmount, entry.amount > 0 && s.credit)}>{amountText(entry)}</span>
                  </li>
                ))}
              </ul>

              {open.kind === 'bank' && (
                <div {...stylex.props(s.settings)}>
                  <Switch
                    label="Pay with this card first"
                    labelPosition="start"
                    labelSpacing="spread"
                    width="100%"
                    value={mainCard === open.id}
                    isDisabled={mainCard === open.id}
                    onChange={() => setMainCard(open.id)}
                  />
                  <Switch
                    label="Freeze card"
                    description="Stops new charges until you turn it off"
                    labelPosition="start"
                    labelSpacing="spread"
                    width="100%"
                    value={isFrozen}
                    onChange={() =>
                      setFrozen(prev => {
                        const next = new Set(prev);
                        if (!next.delete(open.id)) next.add(open.id);
                        return next;
                      })
                    }
                  />
                </div>
              )}
            </div>
          )}
        </aside>
      </main>
      <div aria-live="polite" {...stylex.props(s.srOnly)}>{message}</div>
    </div>
  );
}
`;export{e as default};