var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Bulwark, a focus timer drawn as a round tower seen from above. One brick is
 * five minutes, and the apps you shut out stay outside the wall.
 *
 * Frame: header | the tower, which is also the dial | what you are agreeing to |
 * eight apps | one button.
 *
 * Laying more bricks makes the rules stricter. Under 50 minutes you choose what is
 * blocked and can leave whenever you like. From 50, video apps are always blocked
 * and leaving takes a typed sentence. From 90, every app is blocked. While it
 * runs, each try at a blocked app leaves a mark on the wall.
 *
 * Responsive contract: one 430px column at every width, full height. The tower
 * scales with the column; the apps scroll under it if the phone is short.
 *
 * Color policy: tokens, and one brick color that deepens with each rule change.
 *
 * Fixture policy: tries happen at fixed minutes. Time is counted, never read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {FastForwardIcon, LockIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {TextInput} from '@astryxdesign/core/TextInput';

const BASE = {
  '--stage': 'light-dark(#F7F5F1, #141312)',
  '--page': 'light-dark(#E9E5DD, #1D1B19)',
  '--mortar': 'light-dark(#E2DCD1, #2B2825)',
  '--ink': 'light-dark(#241C17, #F5EFE8)',
};

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--page)',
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
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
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
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '19px',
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
    transitionDuration: '160ms',
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= RULES =============

type TierId = 'gentle' | 'firm' | 'locked';

const TIERS: Record<TierId, {name: string; brick: string; text: string; on: string; rule: string}> = {
  gentle: {
    name: 'Gentle',
    brick: 'light-dark(#D69A4A, #E3AE62)',
    text: 'light-dark(#885510, #EDBE7C)',
    on: 'light-dark(#2B1B06, #2B1B06)',
    rule: 'Leave whenever you like. You choose what’s blocked.',
  },
  firm: {
    name: 'Firm',
    brick: 'light-dark(#BF4E2C, #E5714C)',
    text: 'light-dark(#A83E1E, #F28C6B)',
    on: 'light-dark(#FFFFFF, #2E0D03)',
    rule: 'Video and games are always blocked. Leaving early takes a typed sentence.',
  },
  locked: {
    name: 'Locked',
    brick: 'light-dark(#7E1F2B, #D34A5B)',
    text: 'light-dark(#7E1F2B, #F07F8C)',
    on: 'light-dark(#FFFFFF, #26040A)',
    rule: 'Everything is blocked. Leaving early takes a typed sentence.',
  },
};
const tierOf = (minutes: number): TierId => (minutes >= 90 ? 'locked' : minutes >= 50 ? 'firm' : 'gentle');
const PROMISE = 'I would rather scroll';

type AppId = 'chirpr' | 'reelroll' | 'streamly' | 'loot' | 'mail' | 'snap' | 'shop' | 'news';

const APPS: {id: AppId; name: string; isSticky: boolean}[] = [
  {id: 'reelroll', name: 'ReelRoll', isSticky: true},
  {id: 'streamly', name: 'Streamly', isSticky: true},
  {id: 'loot', name: 'LootBoxer', isSticky: true},
  {id: 'chirpr', name: 'Chirpr', isSticky: false},
  {id: 'snap', name: 'Snapline', isSticky: false},
  {id: 'shop', name: 'ShopHop', isSticky: false},
  {id: 'news', name: 'NewsNook', isSticky: false},
  {id: 'mail', name: 'MailPile', isSticky: false},
];
const nameOf = (id: AppId) => APPS.find(each => each.id === id)!.name;

/** When you will reach for something, if it is blocked. */
const HABITS: {app: AppId; at: number}[] = [
  {app: 'reelroll', at: 8},
  {app: 'chirpr', at: 19},
  {app: 'streamly', at: 27},
  {app: 'reelroll', at: 41},
  {app: 'loot', at: 62},
  {app: 'snap', at: 78},
  {app: 'reelroll', at: 104},
];

function isShut(id: AppId, minutes: number, picks: AppId[]): boolean {
  const tier = tierOf(minutes);
  if (tier === 'locked') return true;
  const app = APPS.find(each => each.id === id)!;
  return (tier === 'firm' && app.isSticky) || picks.includes(id);
}

// ============= APP ICONS =============

function AppArt({id}: {id: AppId}) {
  return (
    <svg viewBox="0 0 60 60" width="100%" height="100%" aria-hidden="true" style={{display: 'block'}}>
      {id === 'chirpr' && (
        <>
          <rect width="60" height="60" fill="#2FA8E0" />
          <path d="M14 36c0-12 8-20 18-20 6 0 10 3 11 7l7 3-7 4c-1 10-8 16-17 16-7 0-12-4-12-10Z" fill="#fff" />
          <path d="M20 34c4 5 11 5 15-1" fill="none" stroke="#2FA8E0" strokeWidth="3" strokeLinecap="round" />
          <circle cx="36" cy="23" r="2.300" fill="#173B4D" />
        </>
      )}
      {id === 'reelroll' && (
        <>
          <rect width="60" height="60" fill="#46307E" />
          <circle cx="30" cy="30" r="19" fill="#FF5C8D" />
          <g fill="#46307E">
            {[0, 72, 144, 216, 288].map(turn => (
              <circle key={turn} cx="30" cy="19" r="4.600" transform={\`rotate(\${turn} 30 30)\`} />
            ))}
            <circle cx="30" cy="30" r="3" />
          </g>
        </>
      )}
      {id === 'streamly' && (
        <>
          <rect width="60" height="60" fill="#5B3DF5" />
          <path d="M20 15.500c0-2 2-3 4-2l22 13.500c2 1.300 2 4 0 5.200L24 45.500c-2 1.200-4 0-4-2Z" fill="#fff" />
          <path d="M0 48c10-6 20 6 30 0s20 6 30 0v12H0Z" fill="#3CE0C8" />
        </>
      )}
      {id === 'loot' && (
        <>
          <rect width="60" height="60" fill="#F5B51E" />
          <path d="M11 28h38v17a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3Z" fill="#7B3F14" />
          <path d="M11 27c0-9 7-14 19-14s19 5 19 14Z" fill="#A5581F" />
          <rect x="25" y="23" width="10" height="13" rx="3" fill="#FFF2C4" />
          <circle cx="30" cy="29" r="2.200" fill="#7B3F14" />
        </>
      )}
      {id === 'mail' && (
        <>
          <rect width="60" height="60" fill="#E9EEF5" />
          <rect x="11" y="24" width="38" height="24" rx="4" fill="#8FA5C4" />
          <rect x="11" y="18" width="38" height="24" rx="4" fill="#B9C8DD" />
          <rect x="11" y="12" width="38" height="24" rx="4" fill="#2F5FB3" />
          <path d="m14 16 16 11 16-11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {id === 'snap' && (
        <>
          <rect width="60" height="60" fill="#0FA37F" />
          <rect x="10" y="19" width="40" height="28" rx="7" fill="#fff" />
          <path d="M22 19l3-6h10l3 6Z" fill="#fff" />
          <circle cx="30" cy="33" r="9" fill="#0FA37F" />
          <circle cx="30" cy="33" r="4.500" fill="#BDF3E2" />
        </>
      )}
      {id === 'shop' && (
        <>
          <rect width="60" height="60" fill="#F26A4B" />
          <path d="M16 23h28l3 25H13Z" fill="#fff" />
          <path d="M22 27v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#7A2814" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {id === 'news' && (
        <>
          <rect width="60" height="60" fill="#262B36" />
          <rect x="12" y="12" width="30" height="36" rx="3" fill="#F4EFE4" />
          <path d="M42 22h6v23a3 3 0 0 1-6 0Z" fill="#C9C1AF" />
          <path d="M17 19h20M17 39h20M17 44h12" stroke="#262B36" strokeWidth="2.600" strokeLinecap="round" />
          <rect x="17" y="24" width="20" height="10" rx="1.500" fill="#E0503A" />
        </>
      )}
    </svg>
  );
}

// ============= TOWER =============

const BRICKS = 24;
const STEP = 360 / BRICKS;

function spot(degrees: number, radius: number): string {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return \`\${(170 + radius * Math.cos(angle)).toFixed(2)} \${(170 + radius * Math.sin(angle)).toFixed(2)}\`;
}

/** One brick. Every other one stands taller, so the edge reads as battlements. */
function brick(index: number, inner: number, outer: number): string {
  const from = index * STEP + 1.1;
  const to = (index + 1) * STEP - 1.1;
  return \`M\${spot(from, inner)}L\${spot(from, outer)}A\${outer} \${outer} 0 0 1 \${spot(to, outer)}L\${spot(to, inner)}A\${inner} \${inner} 0 0 0 \${spot(from, inner)}Z\`;
}

const t = stylex.create({
  tower: {
    position: 'relative',
    width: 'min(100%, 340px, 46dvh)',
    marginInline: 'auto',
    flexShrink: 0,
    touchAction: 'none',
    userSelect: 'none',
    borderRadius: '50%',
    cursor: {default: 'grab', ':active': 'grabbing'},
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  running: {cursor: 'default'},
  svg: {display: 'block', width: '100%', height: 'auto'},
  brick: {
    strokeWidth: '3px',
    strokeLinejoin: 'round',
    transitionProperty: 'fill, stroke, opacity',
    transitionDuration: '180ms',
  },
  center: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  big: {
    fontSize: '72px',
    lineHeight: '70px',
    fontWeight: 750,
    letterSpacing: '-0.05em',
    fontVariantNumeric: 'tabular-nums',
  },
  bigTime: {fontSize: '54px', lineHeight: '58px'},
  unit: {fontSize: '15px', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  tier: {fontSize: '20px', lineHeight: '26px', fontWeight: 700, color: 'var(--brick-text)'},
  mark: {
    animationName: {
      default: stylex.keyframes({
        '0%': {opacity: 0, transform: 'translateY(-26px)'},
        '60%': {opacity: 1, transform: 'translateY(4px)'},
        '100%': {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '360ms',
  },
});

function Tower({
  minutes,
  elapsed,
  isRunning,
  tries,
  onSet,
}: {
  minutes: number;
  elapsed: number;
  isRunning: boolean;
  tries: {app: AppId; at: number}[];
  onSet: (minutes: number) => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const last = useRef(minutes);
  const laid = minutes / 5;
  const fromPointer = (event: PointerEvent, isStart: boolean) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    if (isStart && Math.hypot(x, y) < rect.width * 0.2) return;
    const turn = ((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360;
    let next = Math.max(10, Math.min(120, Math.ceil(turn / STEP) * 5));
    // Do not let a drag past the top jump from two hours back to ten minutes.
    if (!isStart && Math.abs(next - last.current) > 60) next = last.current > 60 ? 120 : 10;
    last.current = next;
    onSet(next);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to: Record<string, number> = {
      ArrowUp: minutes + 5,
      ArrowRight: minutes + 5,
      ArrowDown: minutes - 5,
      ArrowLeft: minutes - 5,
      PageUp: minutes + 30,
      PageDown: minutes - 30,
      Home: 10,
      End: 120,
    };
    if (isRunning || to[event.key] == null) return;
    event.preventDefault();
    onSet(Math.max(10, Math.min(120, to[event.key])));
  };
  const seconds = Math.max(0, Math.round((minutes - elapsed) * 60));
  const tier = TIERS[tierOf(minutes)];
  return (
    <div
      ref={box}
      role={isRunning ? 'timer' : 'slider'}
      tabIndex={isRunning ? undefined : 0}
      aria-label={isRunning ? \`\${Math.ceil(seconds / 60)} minutes left\` : 'Session length'}
      aria-valuemin={isRunning ? undefined : 10}
      aria-valuemax={isRunning ? undefined : 120}
      aria-valuenow={isRunning ? undefined : minutes}
      aria-valuetext={isRunning ? undefined : \`\${minutes} minutes, \${tier.name}\`}
      {...stylex.props(t.tower, isRunning && t.running)}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        if (isRunning) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        last.current = minutes;
        fromPointer(event, true);
      }}
      onPointerMove={event => {
        if (!isRunning && event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event, false);
      }}>
      <svg viewBox="0 0 340 340" aria-hidden="true" {...stylex.props(t.svg)}>
        {Array.from({length: BRICKS}, (_, i) => {
          const isLaid = i < laid;
          const isPassed = isRunning && (i + 1) * 5 <= elapsed;
          const color = isLaid ? 'var(--brick)' : 'var(--mortar)';
          return (
            <g key={i} opacity={isRunning && isLaid && !isPassed ? 0.38 : 1}>
              <path
                d={brick(i, 122, i % 2 === 0 ? 156 : 145)}
                fill={color}
                stroke={color}
                {...stylex.props(t.brick)}
              />
              <path d={brick(i, 102, 115)} fill={color} stroke={color} opacity="0.62" {...stylex.props(t.brick)} />
            </g>
          );
        })}
        {!isRunning && (
          <g transform={\`rotate(\${laid * STEP} 170 170)\`}>
            <rect x="157" y="6" width="26" height="70" rx="13" fill="var(--ink)" stroke="var(--stage)" strokeWidth="4" />
            <path d="M166 30v22M174 30v22" stroke="var(--stage)" strokeWidth="2.500" strokeLinecap="round" />
          </g>
        )}
        {isRunning && (
          <g transform={\`rotate(\${(elapsed / 5) * STEP} 170 170)\`}>
            <path d="M170 10V74" stroke="var(--ink)" strokeWidth="3.500" strokeLinecap="round" />
          </g>
        )}
        {tries.map((each, i) => (
          <g key={\`\${each.app}-\${each.at}-\${i}\`} transform={\`rotate(\${(each.at / 5) * STEP} 170 170)\`}>
            <g {...stylex.props(t.mark)}>
              <path
                d="M170 6v30M163 27l7 10 7-10"
                fill="none"
                stroke="var(--stage)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M170 6v30M163 27l7 10 7-10"
                fill="none"
                stroke="var(--ink)"
                strokeWidth="3.500"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        ))}
      </svg>
      <div {...stylex.props(t.center)}>
        {isRunning ? (
          <>
            <span {...stylex.props(t.big, t.bigTime)}>
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </span>
            <span {...stylex.props(t.unit)}>left of {minutes} min</span>
          </>
        ) : (
          <>
            <span {...stylex.props(t.big)}>{minutes}</span>
            <span {...stylex.props(t.unit)}>minutes</span>
            <span {...stylex.props(t.tier)}>{tier.name}</span>
          </>
        )}
      </div>
    </div>
  );
}

// ============= STYLES =============

const s = stylex.create({
  brand: {display: 'flex', alignItems: 'center', gap: '10px'},
  streak: {paddingInlineEnd: '10px'},
  scroll: {display: 'flex', flexDirection: 'column'},
  tower: {paddingInline: '20px', paddingBlockStart: '4px'},
  rule: {
    margin: 0,
    minHeight: '44px',
    paddingInline: '28px',
    marginBlockStart: '12px',
    fontSize: '16px',
    lineHeight: '22px',
    textAlign: 'center',
    textWrap: 'balance',
  },
  apps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: '10px 4px',
    paddingInline: '14px',
    paddingBlock: '16px 20px',
    marginBlockStart: 'auto',
  },
  app: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '4px',
    borderRadius: '18px',
    fontSize: '13px',
    lineHeight: '17px',
    transform: {default: 'none', ':active': 'scale(0.95)'},
  },
  tile: {position: 'relative', width: '60px', height: '60px'},
  art: {
    display: 'block',
    width: '100%',
    height: '100%',
    borderRadius: '16px',
    overflow: 'hidden',
    transitionProperty: 'filter, opacity, transform',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  artShut: {filter: 'grayscale(1)', opacity: 0.45, transform: 'scale(0.9)'},
  gate: {
    position: 'absolute',
    inset: 0,
    borderRadius: '16px',
    overflow: 'hidden',
    clipPath: 'inset(0 0 100% 0 round 16px)',
    transitionProperty: 'clip-path',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.5, 0, 0.7, 1.3)',
  },
  gateDown: {clipPath: 'inset(0 0 0% 0 round 16px)'},
  bump: {
    animationName: {
      default: stylex.keyframes({
        '0%, 100%': {transform: 'none'},
        '20%': {transform: 'translateX(-6px)'},
        '50%': {transform: 'translateX(5px)'},
        '75%': {transform: 'translateX(-3px)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '280ms',
  },
  lock: {
    position: 'absolute',
    insetInlineEnd: '-6px',
    bottom: '-4px',
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    color: 'var(--brick-on)',
    backgroundColor: 'var(--brick)',
    boxShadow: '0 0 0 3px var(--stage)',
  },
  shutName: {color: 'var(--color-text-secondary)'},
  dock: {
    display: 'flex',
    gap: '10px',
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
  },
  skip: {flexGrow: 1},
  tally: {display: 'flex', alignItems: 'center', gap: '18px'},
  tallyTower: {width: '132px', flexShrink: 0},
  number: {margin: 0, fontSize: '34px', lineHeight: '40px', fontWeight: 700, letterSpacing: '-0.02em'},
  tries: {margin: 0, padding: 0, listStyleType: 'none'},
  try: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '56px', fontSize: '16px', fontVariantNumeric: 'tabular-nums'},
  tryArt: {width: '40px', height: '40px', borderRadius: '11px', overflow: 'hidden', flexShrink: 0},
});

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M3 5h5v4h4V5h6v4h4V5h5v8l-3 3v11H6V16l-3-3Z" fill="var(--brick)" stroke="var(--brick)" strokeWidth="1.500" strokeLinejoin="round" />
      <path d="M11.500 27v-5a3.500 3.500 0 0 1 7 0v5Z" fill="var(--stage)" />
    </svg>
  );
}

function Portcullis() {
  return (
    <svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true">
      <g stroke="var(--ink)" strokeWidth="3.200" strokeLinecap="round" opacity="0.9">
        <path d="M9 0v54M23 0v54M37 0v54M51 0v54M0 14h60M0 32h60" />
      </g>
      <path d="m6 52 3 7 3-7ZM20 52l3 7 3-7ZM34 52l3 7 3-7ZM48 52l3 7 3-7Z" fill="var(--ink)" />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileFocusBlocklistTimer() {
  const [minutes, setMinutes] = useState(50);
  const [picks, setPicks] = useState<AppId[]>(['reelroll', 'streamly', 'chirpr', 'snap']);
  const [phase, setPhase] = useState<'set' | 'run' | 'over'>('set');
  const [seconds, setSeconds] = useState(0);
  const [taps, setTaps] = useState<{app: AppId; at: number}[]>([]);
  const [isLeaving, setIsLeaving] = useState(false);
  const [typed, setTyped] = useState('');
  const [streak, setStreak] = useState(6);

  const elapsed = Math.min(minutes, seconds / 60);
  const isRunning = phase !== 'set';
  const isOver = phase === 'over';
  const tierId = tierOf(minutes);
  const tier = TIERS[tierId];
  const tries = isRunning
    ? [...HABITS.filter(each => each.at <= elapsed && isShut(each.app, minutes, picks)), ...taps].sort((a, b) => a.at - b.at)
    : [];
  const lastTry = tries[tries.length - 1];

  useEffect(() => {
    if (phase !== 'run' || isLeaving) return undefined;
    const timer = setInterval(() => setSeconds(now => now + 1), 1000);
    return () => clearInterval(timer);
  }, [phase, isLeaving]);

  useEffect(() => {
    if (phase !== 'run' || seconds < minutes * 60) return;
    setPhase('over');
    setStreak(days => days + 1);
  }, [phase, seconds, minutes]);

  const start = () => {
    setSeconds(0);
    setTaps([]);
    setPhase('run');
  };
  const leave = () => {
    setIsLeaving(false);
    setTyped('');
    setPhase('set');
  };
  const matches = typed.trim().toLowerCase() === PROMISE.toLowerCase();

  const theme = {
    ...BASE,
    '--brick': tier.brick,
    '--brick-text': tier.text,
    '--brick-on': tier.on,
    '--color-accent': tier.brick,
    '--color-on-accent': tier.on,
  } as CSSProperties;

  return (
    <div {...stylex.props(shell.page)} style={theme}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow, s.brand)}>
            <Mark />
            <Heading level={1} xstyle={shell.title}>
              Bulwark
            </Heading>
          </div>
          <span {...stylex.props(shell.note, s.streak)}>{streak} day streak</span>
        </header>

        <main {...stylex.props(shell.scroll, s.scroll)}>
          <div {...stylex.props(s.tower)}>
            <Tower minutes={minutes} elapsed={elapsed} isRunning={isRunning} tries={tries} onSet={setMinutes} />
          </div>
          <p aria-live="polite" {...stylex.props(s.rule)}>
            {!isRunning
              ? tier.rule
              : lastTry
                ? \`\${nameOf(lastTry.app)} tried to get in at \${Math.floor(lastTry.at)} min. The wall held.\`
                : 'The gates are down. Tap a blocked app and see.'}
          </p>
          <div role="group" aria-label="Apps to block" {...stylex.props(s.apps)}>
            {APPS.map(app => {
              const shut = isShut(app.id, minutes, picks);
              const isForced = shut && (tierId === 'locked' || (tierId === 'firm' && app.isSticky));
              const bumps = taps.filter(each => each.app === app.id).length;
              return (
                <button
                  key={app.id}
                  type="button"
                  aria-pressed={shut}
                  aria-label={\`\${app.name}, \${shut ? 'blocked' : 'allowed'}\${isForced ? \` by \${tier.name}\` : ''}\`}
                  aria-disabled={!isRunning && isForced}
                  {...stylex.props(shell.tap, s.app)}
                  onClick={() => {
                    if (phase === 'run') {
                      if (shut) setTaps(all => [...all, {app: app.id, at: elapsed}]);
                    } else if (!isForced) {
                      setPicks(all => (all.includes(app.id) ? all.filter(each => each !== app.id) : [...all, app.id]));
                    }
                  }}>
                  <span key={bumps} {...stylex.props(s.tile, bumps > 0 && s.bump)}>
                    <span {...stylex.props(s.art, shut && s.artShut)}>
                      <AppArt id={app.id} />
                    </span>
                    <span {...stylex.props(s.gate, isRunning && shut && s.gateDown)}>
                      <Portcullis />
                    </span>
                    {shut && !isRunning && (
                      <span {...stylex.props(s.lock)}>
                        {isForced ? (
                          <Icon icon={LockIcon} size="xsm" strokeWidth={2.6} />
                        ) : (
                          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                            <path d="M2 6h8" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" />
                          </svg>
                        )}
                      </span>
                    )}
                  </span>
                  <span {...stylex.props(shut && s.shutName)}>{app.name}</span>
                </button>
              );
            })}
          </div>
        </main>

        <footer {...stylex.props(s.dock)}>
          {isRunning ? (
            <>
              <Button
                label="Leave early"
                variant="secondary"
                xstyle={[shell.cta, s.skip]}
                onClick={() => (tierId === 'gentle' ? leave() : setIsLeaving(true))}
              />
              <Button
                label="Skip 5 min"
                variant="secondary"
                icon={<Icon icon={FastForwardIcon} size="sm" />}
                xstyle={[shell.cta, s.skip]}
                onClick={() => setSeconds(now => now + 300)}
              />
            </>
          ) : (
            <Button label={\`Close the gates for \${minutes} min\`} variant="primary" width="100%" xstyle={shell.cta} onClick={start} />
          )}
        </footer>
      </div>

      <BottomSheet isOpen={isLeaving} onOpenChange={setIsLeaving} label="Leave early" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {Math.max(1, Math.ceil(minutes - elapsed))} minutes to go
            </Heading>
            <p {...stylex.props(shell.body)}>To leave now, type: {PROMISE}</p>
          </div>
          <TextInput
            label="Type the sentence"
            isLabelHidden
            placeholder={PROMISE}
            size="lg"
            autoComplete="off"
            value={typed}
            onChange={(value: string) => setTyped(value)}
            controlStyle={{height: 50, borderRadius: 16}}
          />
          <Button label="Stay" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsLeaving(false)} />
          <Button
            label="Open the gates"
            variant="ghost"
            width="100%"
            isDisabled={!matches}
            xstyle={shell.cta}
            onClick={leave}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={isOver}
        onOpenChange={next => !next && setPhase('set')}
        label="Session over"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.tally)}>
            <svg viewBox="0 0 340 340" aria-hidden="true" {...stylex.props(s.tallyTower)}>
              {Array.from({length: BRICKS}, (_, i) => (
                <g key={i} fill={i < minutes / 5 ? 'var(--brick)' : 'var(--mortar)'}>
                  <path d={brick(i, 122, i % 2 === 0 ? 160 : 147)} />
                  <path d={brick(i, 100, 117)} opacity="0.62" />
                </g>
              ))}
              <path d="m128 172 29 29 56-60" fill="none" stroke="var(--brick-text)" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div>
              <Heading level={2} xstyle={s.number}>
                It held
              </Heading>
              <p {...stylex.props(shell.body)}>
                {minutes} minutes, {tries.length === 0 ? 'and nothing even tried.' : \`\${tries.length} \${tries.length === 1 ? 'try' : 'tries'} to get in.\`}
              </p>
            </div>
          </div>
          {tries.length > 0 && (
            <ul {...stylex.props(s.tries)}>
              {[...new Set(tries.map(each => each.app))].slice(0, 4).map(app => (
                <li key={app} {...stylex.props(s.try)}>
                  <span {...stylex.props(s.tryArt)}>
                    <AppArt id={app} />
                  </span>
                  <span {...stylex.props(shell.grow)}>{nameOf(app)}</span>
                  <span {...stylex.props(shell.note)}>
                    at{' '}
                    {tries
                      .filter(each => each.app === app)
                      .slice(0, 3)
                      .map(each => Math.floor(each.at))
                      .join(', ')}{' '}
                    min
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Button label="Open the gates" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setPhase('set')} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};