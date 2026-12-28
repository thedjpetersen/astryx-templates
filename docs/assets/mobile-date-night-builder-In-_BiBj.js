var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Emberly — Date Night Builder. One evening, drawn to scale, that you can move by hand.
 *
 * Frame: 64px header · budget strip · an evening drawn at a fixed pixels-per-minute
 *   with three venue tickets and the walks between them · send dock.
 * Responsive contract: ticket heights come from time, widths from the column.
 *   From 480px up the column stays 430px wide and centered.
 * Container policy: tickets are cards on a dusk-colored rail; swap and stop
 *   details live in bottom sheets.
 * Fixture policy: fixed venues, prices and walking times. Gaps, budget, happy
 *   hour and what still needs a yes are all derived from the three stops.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  CheckIcon,
  FootprintsIcon,
  GripHorizontalIcon,
  LockIcon,
  MinusIcon,
  PlusIcon,
  SendIcon,
  TriangleAlertIcon,
} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const THEME = {
  '--brand': 'light-dark(#B23418, #FF9A78)',
  '--ring': 'light-dark(#B23418, #FF9A78)',
  '--one': 'light-dark(#E08A1E, #F2A541)',
  '--two': 'light-dark(#CC4A3C, #EC6A58)',
  '--three': 'light-dark(#6B3FA0, #A583DB)',
  '--color-accent': 'light-dark(#B23418, #FF9A78)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B0F04)',
  '--color-accent-muted': 'light-dark(rgba(178,52,24,0.12), rgba(255,154,120,0.18))',
  '--stage': 'color-mix(in srgb, #D9623B 4%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, #D9623B 10%, var(--color-background-body))',
} as CSSProperties;

// ---------------------------------------------------------------------------
// PHONE STAGE — edge-to-edge on a phone, a hairlined 430px column on desktop.
// ---------------------------------------------------------------------------

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    backgroundColor: 'var(--page)',
    fontFamily: 'var(--font-family-body)',
    color: 'var(--color-text-primary)',
    WebkitFontSmoothing: 'antialiased',
  },
  stage: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  press: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  toast: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 40,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.3,
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px) scale(0.97)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '260ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    minWidth: '44px',
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    textAlign: 'center',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(127,127,127,0.22)'},
    },
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time; a new one replaces the last, and each leaves on its own. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    seq.current += 1;
    setToast({id: seq.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function ToastDock({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.press, shell.toastAction)}
              onClick={() => {
                toast.undo?.();
                onClear();
              }}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// FIXTURES — minutes are counted from midnight.
// ---------------------------------------------------------------------------

type Scene = 'wine' | 'pasta' | 'cocktail' | 'vinyl' | 'rooftop' | 'piano';

interface Venue {
  id: string;
  name: string;
  kind: string;
  scene: Scene;
  price: number;
  walk: number;
  isLate: boolean;
}

const VENUES: Record<string, Venue> = Object.fromEntries(
  (
    [
      {id: 'vireo', name: 'Vireo Wine Bar', kind: 'Wine bar', scene: 'wine', price: 50, walk: 0, isLate: false},
      {id: 'molino', name: 'Casa Molino', kind: 'Italian', scene: 'pasta', price: 90, walk: 15, isLate: false},
      {id: 'hilo', name: 'Hi-Lo Lounge', kind: 'Cocktails', scene: 'cocktail', price: 40, walk: 12, isLate: true},
      {id: 'copper', name: 'Copper Owl', kind: 'Cocktails', scene: 'cocktail', price: 54, walk: 24, isLate: true},
      {id: 'nightjar', name: 'Nightjar', kind: 'Listening bar', scene: 'vinyl', price: 33, walk: 16, isLate: true},
      {id: 'vesper', name: 'Vesper Rooftop', kind: 'Rooftop bar', scene: 'rooftop', price: 40, walk: 21, isLate: false},
      {id: 'saltfox', name: 'Salt Fox', kind: 'Natural wine', scene: 'wine', price: 58, walk: 8, isLate: true},
      {id: 'juniper', name: 'Juniper Twelve', kind: 'Amaro bar', scene: 'cocktail', price: 29, walk: 30, isLate: true},
      {id: 'gilt', name: 'Gilt & Ash', kind: 'Piano bar', scene: 'piano', price: 47, walk: 9, isLate: true},
      {id: 'tasting', name: 'Molino Tasting Room', kind: 'Seven courses', scene: 'pasta', price: 128, walk: 15, isLate: false},
      {id: 'pearl', name: 'Pearl & Rye', kind: 'Oysters', scene: 'rooftop', price: 73, walk: 18, isLate: false},
    ] satisfies Venue[]
  ).map(v => [v.id, v]),
);

interface Stop {
  id: 'one' | 'two' | 'three';
  venue: string;
  start: number;
  length: number;
  isBooked: boolean;
  answer: 'yes' | 'ask';
}

const STOPS: Stop[] = [
  {id: 'one', venue: 'vireo', start: 1110, length: 75, isBooked: false, answer: 'yes'},
  {id: 'two', venue: 'molino', start: 1200, length: 105, isBooked: true, answer: 'yes'},
  {id: 'three', venue: 'hilo', start: 1335, length: 75, isBooked: false, answer: 'ask'},
];

const CAP = 200;
const OPEN_AT = 1092; // 6:12 PM, just above the first ticket
const CLOSE_AT = 1422; // 11:42 PM
const PX = 1.84;
const HAPPY_UNTIL = 1320; // 10 PM
const SEG = {one: 'var(--one)', two: 'var(--two)', three: 'var(--three)'};

function clock(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return \`\${h % 12 === 0 ? 12 : h % 12}:\${String(m % 60).padStart(2, '0')}\`;
}
const longClock = (minute: number) => \`\${clock(minute)} \${minute % 1440 >= 720 ? 'PM' : 'AM'}\`;

function priceOf(stop: Stop): number {
  const venue = VENUES[stop.venue];
  return venue.id === 'hilo' && stop.start < HAPPY_UNTIL ? 28 : venue.price;
}

/** Minutes late you'd reach \`next\`, or 0 when the walk fits the gap. */
function lateFor(stop: Stop, next: Stop): number {
  const free = next.start - (stop.start + stop.length);
  return Math.max(0, VENUES[next.venue].walk - free);
}

// ---------------------------------------------------------------------------
// VENUE ART — six original interiors on a 96 × 120 canvas.
// ---------------------------------------------------------------------------

function VenueArt({scene, style}: {scene: Scene; style?: CSSProperties}) {
  return (
    <svg viewBox="0 0 96 120" preserveAspectRatio="xMidYMid slice" aria-hidden style={{display: 'block', width: '100%', height: '100%', ...style}}>
      {scene === 'wine' && (
        <>
          <rect width="96" height="120" fill="#4A1526" />
          <circle cx="70" cy="26" r="34" fill="#F2A541" opacity="0.28" />
          <circle cx="70" cy="26" r="9" fill="#FFD9A0" />
          <path d="M70 0v17" stroke="#FFD9A0" strokeWidth="2" />
          <path d="M22 44h26c1 18-3 28-13 28s-14-10-13-28Z" fill="#F6E7DC" opacity="0.32" />
          <path d="M22 54h26c0 12-4 18-13 18s-13-6-13-18Z" fill="#D7375B" />
          <path d="M35 72v24m-9 1h18" stroke="#F6E7DC" strokeWidth="3" strokeLinecap="round" />
          <path d="M62 60h10v12c5 3 6 6 6 10v15H56V82c0-4 1-7 6-10Z" fill="#1F4A38" />
          <rect x="56" y="84" width="22" height="9" fill="#F6E7DC" />
          <rect y="98" width="96" height="22" fill="#2B0A15" />
        </>
      )}
      {scene === 'pasta' && (
        <>
          <rect width="96" height="120" fill="#C7472F" />
          <path d="M0 0h96v34c-8 8-16 8-24 0-8 8-16 8-24 0-8 8-16 8-24 0-8 8-16 8-24 0Z" fill="#F7E9D3" />
          <path d="M24 0h24v34c-8 8-16 8-24 0ZM72 0h24v34c-8 8-16 8-24 0Z" fill="#2F6B4F" />
          <ellipse cx="48" cy="92" rx="38" ry="14" fill="#F7E9D3" />
          <ellipse cx="48" cy="88" rx="27" ry="9" fill="#E9A23B" />
          <path d="M26 88c8-14 14 10 22-2s14 8 22 0M30 84c10-10 12 10 20-2s10 4 16 2" fill="none" stroke="#FFD98A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="48" cy="80" r="5" fill="#8E1F1F" />
          <path d="M53 77c4-4 8-2 9 1-4 2-7 1-9-1Z" fill="#2F6B4F" />
        </>
      )}
      {scene === 'cocktail' && (
        <>
          <rect width="96" height="120" fill="#22183F" />
          <path d="M0 24h96M0 46h96" stroke="#493A78" strokeWidth="4" />
          {[8, 22, 36, 62, 78].map((x, i) => (
            <rect key={x} x={x} y={i % 2 ? 6 : 10} width="8" height={i % 2 ? 16 : 12} rx="2" fill={['#F2A541', '#5EC2B7', '#EC6A58', '#A583DB', '#F2A541'][i]} />
          ))}
          <path d="M24 56h48L48 82Z" fill="#FF9A78" />
          <path d="M20 52h56L48 84Z" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M48 84v20m-12 1h24" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          <path d="m56 60 14-18" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="58" cy="58" r="5" fill="#5EC2B7" />
        </>
      )}
      {scene === 'vinyl' && (
        <>
          <rect width="96" height="120" fill="#0F3D46" />
          <rect x="6" y="30" width="84" height="66" rx="8" fill="#D88B3C" />
          <circle cx="42" cy="63" r="27" fill="#14181C" />
          <g fill="none" stroke="#3C444A">
            <circle cx="42" cy="63" r="22" />
            <circle cx="42" cy="63" r="17" />
          </g>
          <circle cx="42" cy="63" r="9" fill="#EC6A58" />
          <circle cx="42" cy="63" r="2" fill="#F7E9D3" />
          <path d="M80 38v24L62 76" fill="none" stroke="#F7E9D3" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {scene === 'rooftop' && (
        <>
          <rect width="96" height="120" fill="#3D2A66" />
          <rect width="96" height="120" y="52" fill="#B2506B" />
          <circle cx="66" cy="48" r="15" fill="#FFD27A" />
          <path d="M0 120V74h12V60h14v20h10V66h16v22h12V58h16v24h16v38Z" fill="#1F1638" />
          <path d="M-4 14C20 34 40 34 52 20s30-10 50 4" fill="none" stroke="#F7E9D3" strokeWidth="1.5" />
          {[[10, 24], [26, 30], [42, 28], [58, 17], [76, 16]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y + 3} r="3" fill="#FFD98A" />
          ))}
        </>
      )}
      {scene === 'piano' && (
        <>
          <rect width="96" height="120" fill="#5A1730" />
          <path d="M48 0 12 120h72Z" fill="#F2A541" opacity="0.22" />
          <path d="M14 58c0-10 12-14 26-14 22 0 22 20 42 20v14H14Z" fill="#160F1C" />
          <rect x="14" y="78" width="68" height="9" fill="#F7E9D3" />
          {[20, 27, 38, 45, 52, 63, 70].map(x => (
            <rect key={x} x={x} y="78" width="4" height="5" fill="#160F1C" />
          ))}
          <path d="M20 87v23M76 87v23" stroke="#160F1C" strokeWidth="5" />
        </>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// BUDGET
// ---------------------------------------------------------------------------

const budget = stylex.create({
  wrap: {flexShrink: 0, paddingInline: '20px', paddingBottom: '14px'},
  row: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', fontVariantNumeric: 'tabular-nums'},
  spent: {fontSize: '32px', fontWeight: 700, letterSpacing: '-0.035em', lineHeight: 1.1},
  of: {fontSize: '15px', color: 'var(--color-text-secondary)'},
  over: {color: 'var(--color-text-error)', fontWeight: 600},
  bar: {
    display: 'flex',
    gap: '2px',
    height: '10px',
    marginTop: '10px',
    borderRadius: '5px',
    overflow: 'hidden',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  seg: {
    transitionProperty: 'width',
    transitionDuration: {default: '360ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
});

function Budget({stops}: {stops: Stop[]}) {
  const total = stops.reduce((sum, s) => sum + priceOf(s), 0);
  const scale = Math.max(CAP, total);
  return (
    <section aria-label={\`$\${total} of $\${CAP}\`} {...stylex.props(budget.wrap)}>
      <div {...stylex.props(budget.row)}>
        <span {...stylex.props(budget.spent)}>\${total}</span>
        <span {...stylex.props(budget.of, total > CAP && budget.over)}>
          {total > CAP ? \`$\${total - CAP} over your $\${CAP}\` : \`$\${CAP - total} left of $\${CAP}\`}
        </span>
      </div>
      <div {...stylex.props(budget.bar)}>
        {stops.map(s => (
          <span key={s.id} {...stylex.props(budget.seg)} style={{width: \`\${(priceOf(s) / scale) * 100}%\`, backgroundColor: SEG[s.id]}} />
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// EVENING — the timeline. Loose stops move in 15-minute steps.
// ---------------------------------------------------------------------------

const evening = stylex.create({
  wrap: {position: 'relative', marginInlineEnd: '12px'},
  rail: {
    position: 'absolute',
    insetInlineStart: '58px',
    top: 0,
    bottom: 0,
    width: '6px',
    borderRadius: '3px',
    backgroundImage: 'linear-gradient(180deg, #F2A541 0%, #EC6A58 26%, #9A3D74 52%, #4A2F86 76%, #241A4E 100%)',
  },
  hour: {
    position: 'absolute',
    insetInlineStart: 0,
    width: '48px',
    textAlign: 'end',
    fontSize: '13px',
    lineHeight: '16px',
    marginTop: '-8px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  ticket: {
    position: 'absolute',
    insetInlineStart: '76px',
    insetInlineEnd: 0,
    borderRadius: '22px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border), var(--shadow-low)',
    transitionProperty: 'top, box-shadow',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  lifted: {zIndex: 5, boxShadow: '0 0 0 2px var(--color-accent), var(--shadow-high)'},
  open: {
    display: 'grid',
    gridTemplateColumns: '92px 1fr',
    width: '100%',
    height: '100%',
    borderRadius: '22px',
    overflow: 'hidden',
  },
  copy: {display: 'flex', flexDirection: 'column', minWidth: 0, paddingBlock: '12px', paddingInline: '14px'},
  time: {fontSize: '14px', fontWeight: 500, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  name: {marginTop: '2px', fontSize: '18px', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.01em'},
  kind: {fontSize: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  foot: {display: 'flex', alignItems: 'center', gap: '6px', marginTop: 'auto', fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap'},
  yes: {color: 'var(--color-text-success)'},
  ask: {color: 'var(--color-text-warning)'},
  late: {color: 'var(--color-text-error)'},
  clash: {boxShadow: '0 0 0 2px var(--color-error), var(--shadow-med)'},
  corner: {
    position: 'absolute',
    insetInlineEnd: '4px',
    bottom: '4px',
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '14px',
    color: 'var(--color-text-secondary)',
  },
  grip: {
    cursor: 'grab',
    touchAction: 'none',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  walk: {
    position: 'absolute',
    insetInlineStart: '76px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    height: '22px',
    marginTop: '-11px',
    paddingInline: '10px',
    borderRadius: '11px',
    fontSize: '13px',
    fontWeight: 500,
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'top',
    transitionDuration: '200ms',
  },
  dot: {
    position: 'absolute',
    insetInlineStart: '53px',
    width: '16px',
    height: '16px',
    marginTop: '-8px',
    borderRadius: '8px',
    backgroundColor: 'var(--stage)',
    borderWidth: '4px',
    borderStyle: 'solid',
    transitionProperty: 'top',
    transitionDuration: '200ms',
  },
});

const yOf = (minute: number) => (minute - OPEN_AT) * PX;

function Ticket({
  stop,
  late,
  onOpen,
  onMove,
  onDrop,
}: {
  stop: Stop;
  late: number;
  onOpen: () => void;
  onMove: (start: number) => void;
  onDrop: (from: number) => void;
}) {
  const [drag, setDrag] = useState<{y: number; from: number} | null>(null);
  const venue = VENUES[stop.venue];
  const price = priceOf(stop);
  const isHappy = price < venue.price;
  const clamp = (minute: number) => Math.max(1095, Math.min(CLOSE_AT - 7 - stop.length, minute));
  const down = (event: PointerEvent<HTMLSpanElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({y: event.clientY, from: stop.start});
  };
  const move = (event: PointerEvent<HTMLSpanElement>) => {
    if (drag == null) return;
    const next = clamp(drag.from + Math.round((event.clientY - drag.y) / PX / 15) * 15);
    if (next !== stop.start) onMove(next);
  };
  const up = () => {
    if (drag != null && drag.from !== stop.start) onDrop(drag.from);
    setDrag(null);
  };
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const next = clamp(stop.start + (event.key === 'ArrowUp' ? -15 : 15));
    if (next !== stop.start) {
      onMove(next);
      onDrop(stop.start);
    }
  };
  return (
    <>
      <span aria-hidden {...stylex.props(evening.dot)} style={{top: yOf(stop.start) + 22, borderColor: SEG[stop.id]}} />
      <article {...stylex.props(evening.ticket, late > 0 && evening.clash, drag != null && evening.lifted)} style={{top: yOf(stop.start), height: stop.length * PX}}>
        <button
          type="button"
          aria-label={\`\${venue.name}, \${longClock(stop.start)}, $\${price}. Edit stop\`}
          {...stylex.props(shell.press, evening.open)}
          onClick={onOpen}>
          <VenueArt scene={venue.scene} />
          <span {...stylex.props(evening.copy)}>
            <span {...stylex.props(evening.time)}>
              {clock(stop.start)} to {clock(stop.start + stop.length)}
            </span>
            <span {...stylex.props(evening.name)}>{venue.name}</span>
            <span {...stylex.props(evening.kind)}>
              {venue.kind}, \${price}
              {isHappy && ' happy hour'}
            </span>
            <span {...stylex.props(evening.foot, stop.answer === 'yes' ? evening.yes : evening.ask, late > 0 && evening.late)}>
              {late > 0 ? (
                <>
                  <Icon icon={TriangleAlertIcon} size="xsm" /> You’d be {late} min late
                </>
              ) : stop.answer === 'yes' ? (
                <>
                  <Icon icon={CheckIcon} size="xsm" /> Sam’s in
                </>
              ) : (
                'Sam hasn’t seen this'
              )}
            </span>
          </span>
        </button>
        {stop.isBooked ? (
          <span role="img" aria-label="Table booked, time is fixed" {...stylex.props(evening.corner)}>
            <Icon icon={LockIcon} size="sm" />
          </span>
        ) : (
          <span
            role="slider"
            tabIndex={0}
            aria-label={\`Move \${venue.name}\`}
            aria-orientation="vertical"
            aria-valuemin={1095}
            aria-valuemax={CLOSE_AT - stop.length}
            aria-valuenow={stop.start}
            aria-valuetext={longClock(stop.start)}
            {...stylex.props(evening.corner, evening.grip)}
            onKeyDown={key}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}>
            <Icon icon={GripHorizontalIcon} size="md" />
          </span>
        )}
      </article>
    </>
  );
}

function Evening({
  stops,
  onOpen,
  onMove,
  onDrop,
}: {
  stops: Stop[];
  onOpen: (id: Stop['id']) => void;
  onMove: (id: Stop['id'], start: number) => void;
  onDrop: (id: Stop['id'], from: number) => void;
}) {
  return (
    <section aria-label="The evening" {...stylex.props(evening.wrap)} style={{height: yOf(CLOSE_AT)}}>
      <span aria-hidden {...stylex.props(evening.rail)} />
      {[1140, 1200, 1260, 1320, 1380].map(m => (
        <span key={m} {...stylex.props(evening.hour)} style={{top: yOf(m)}}>
          {(m / 60) % 12} PM
        </span>
      ))}
      {stops.slice(1).map((next, i) => {
        const end = stops[i].start + stops[i].length;
        if (next.start - end < 12) return null;
        return (
          <span key={next.id} {...stylex.props(evening.walk)} style={{top: yOf((end + next.start) / 2)}}>
            <Icon icon={FootprintsIcon} size="xsm" />
            {VENUES[next.venue].walk} min walk
          </span>
        );
      })}
      {stops.map((stop, i) => (
        <Ticket
          key={stop.id}
          stop={stop}
          late={i === 0 ? 0 : lateFor(stops[i - 1], stop)}
          onOpen={() => onOpen(stop.id)}
          onMove={start => onMove(stop.id, start)}
          onDrop={from => onDrop(stop.id, from)}
        />
      ))}
    </section>
  );
}

// ---------------------------------------------------------------------------
// STOP SHEET — nudge the time, or swap the place.
// ---------------------------------------------------------------------------

const sheet = stylex.create({
  hero: {display: 'grid', gridTemplateColumns: '84px 1fr', gap: '14px', alignItems: 'center', paddingTop: '8px'},
  art: {height: '84px', borderRadius: '20px', overflow: 'hidden'},
  meta: {fontSize: '15px', color: 'var(--color-text-secondary)', marginTop: '2px'},
  stepper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: '16px',
    padding: '6px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-muted)',
    fontSize: '17px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  fixed: {justifyContent: 'center', gap: '8px', height: '56px', fontSize: '15px', color: 'var(--color-text-secondary)'},
  swapHead: {marginTop: '24px'},
  filters: {display: 'flex', gap: '8px', marginTop: '10px', marginBottom: '6px'},
  filter: {
    flexGrow: 1,
    height: '44px',
    borderRadius: '14px',
    textAlign: 'center',
    fontSize: '14px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  filterOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '56px 1fr auto',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    paddingBlock: '10px',
    borderBottomWidth: {default: '1px', ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  thumb: {height: '56px', borderRadius: '16px', overflow: 'hidden'},
  name: {fontSize: '16px', fontWeight: 600},
  sub: {fontSize: '14px', color: 'var(--color-text-secondary)'},
  price: {textAlign: 'end', fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  less: {color: 'var(--color-text-success)'},
  empty: {paddingBlock: '20px'},
});

const FILTERS = [
  {id: 'cheap', label: 'Under $40', test: (v: Venue) => v.price < 40},
  {id: 'near', label: 'Short walk', test: (v: Venue) => v.walk <= 10},
  {id: 'late', label: 'Open late', test: (v: Venue) => v.isLate},
];

function StopSheet({
  stop,
  isOpen,
  used,
  onClose,
  onNudge,
  onSwap,
}: {
  stop: Stop;
  isOpen: boolean;
  used: string[];
  onClose: () => void;
  onNudge: (by: number) => void;
  onSwap: (venue: Venue) => void;
}) {
  const [filters, setFilters] = useState<string[]>([]);
  const venue = VENUES[stop.venue];
  const price = priceOf(stop);
  const options = Object.values(VENUES).filter(
    v => !used.includes(v.id) && v.walk > 0 && FILTERS.every(f => !filters.includes(f.id) || f.test(v)),
  );
  return (
    <BottomSheet
      label={venue.name}
      isOpen={isOpen}
      onOpenChange={open => !open && onClose()}
      height="tall"
      snapPoints={[0.64]}
      style={{maxWidth: 430}}>
      <div {...stylex.props(sheet.hero)}>
        <span {...stylex.props(sheet.art)}>
          <VenueArt scene={venue.scene} />
        </span>
        <div>
          <Heading level={2}>{venue.name}</Heading>
          <div {...stylex.props(sheet.meta)}>
            {venue.kind}, \${price}
          </div>
        </div>
      </div>
      {stop.isBooked ? (
        <div {...stylex.props(sheet.stepper, sheet.fixed)}>
          <Icon icon={LockIcon} size="sm" /> Table booked for {longClock(stop.start)}
        </div>
      ) : (
        <div {...stylex.props(sheet.stepper)}>
          <IconButton
            label="15 minutes earlier"
            variant="secondary"
            icon={<Icon icon={MinusIcon} size="md" />}
            style={{width: 48, height: 44}}
            onClick={() => onNudge(-15)}
          />
          <span aria-live="polite">
            {clock(stop.start)} to {longClock(stop.start + stop.length)}
          </span>
          <IconButton
            label="15 minutes later"
            variant="secondary"
            icon={<Icon icon={PlusIcon} size="md" />}
            style={{width: 48, height: 44}}
            onClick={() => onNudge(15)}
          />
        </div>
      )}
      <div {...stylex.props(sheet.swapHead)}>
        <Heading level={3}>Go somewhere else</Heading>
      </div>
      <div role="group" aria-label="Filter places" {...stylex.props(sheet.filters)}>
        {FILTERS.map(f => {
          const isOn = filters.includes(f.id);
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={isOn}
              {...stylex.props(shell.press, sheet.filter, isOn && sheet.filterOn)}
              onClick={() => setFilters(isOn ? filters.filter(x => x !== f.id) : [...filters, f.id])}>
              {f.label}
            </button>
          );
        })}
      </div>
      {options.length === 0 && (
        <div {...stylex.props(sheet.empty)}>
          <EmptyState
            title="No place fits all of that"
            description="Drop a filter to see more."
            actions={<Button label="Clear filters" style={{height: 44}} onClick={() => setFilters([])} />}
          />
        </div>
      )}
      {options.map(v => {
        const diff = v.price - price;
        return (
          <button key={v.id} type="button" {...stylex.props(shell.press, sheet.row)} onClick={() => onSwap(v)}>
            <span {...stylex.props(sheet.thumb)}>
              <VenueArt scene={v.scene} />
            </span>
            <span>
              <div {...stylex.props(sheet.name)}>{v.name}</div>
              <div {...stylex.props(sheet.sub)}>
                {v.kind}, {v.walk} min walk
              </div>
            </span>
            <span {...stylex.props(sheet.price)}>
              <div>\${v.price}</div>
              <div {...stylex.props(sheet.sub, diff < 0 && sheet.less)}>
                {diff === 0 ? 'Same' : diff > 0 ? \`$\${diff} more\` : \`$\${-diff} less\`}
              </div>
            </span>
          </button>
        );
      })}
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

const screen = stylex.create({
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, height: '64px', paddingInline: '20px'},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {fontSize: '14px', color: 'var(--color-text-secondary)'},
  dock: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    paddingTop: '12px',
    paddingInline: '12px',
    paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  timeline: {paddingBottom: '16px'},
});

function EmberMark() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden>
      <path d="M4 10a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v4a4 4 0 0 0 0 8v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-4a4 4 0 0 0 0-8Z" fill="var(--brand)" />
      <path d="M18 26c-6-4-8-6.5-8-10 0-2.5 1.9-4 4-4 1.7 0 3.2 1 4 2.5 .8-1.5 2.3-2.5 4-2.5 2.1 0 4 1.5 4 4 0 3.5-2 6-8 10Z" fill="var(--color-on-accent)" />
    </svg>
  );
}

export default function MobileDateNightBuilderTemplate() {
  const [stops, setStops] = useState(STOPS);
  const [openId, setOpenId] = useState<Stop['id'] | null>(null);
  const [lastOpen, setLastOpen] = useState<Stop['id']>('three');
  const [sent, setSent] = useState(false);
  const {toast, show, clear} = useToast();

  const asks = stops.filter(s => s.answer === 'ask').length;
  const clash = stops.slice(1).some((s, i) => lateFor(stops[i], s) > 0);
  const current = stops.find(s => s.id === lastOpen) ?? stops[0];

  const edit = (id: Stop['id'], patch: Partial<Stop>) => {
    setSent(false);
    setStops(prev => prev.map(s => (s.id === id ? {...s, answer: 'ask', ...patch} : s)));
  };
  const drop = (id: Stop['id'], from: number) => {
    const original = stops.find(s => s.id === id);
    if (original == null) return;
    const name = VENUES[original.venue].name;
    show(\`Moved \${name}\`, () =>
      setStops(prev => prev.map(s => (s.id === id ? {...s, start: from} : s))),
    );
  };
  const swap = (venue: Venue) => {
    const before = stops;
    edit(current.id, {venue: venue.id, isBooked: current.isBooked && venue.id === 'tasting'});
    setOpenId(null);
    show(\`\${venue.name} is in the plan\`, () => setStops(before));
  };
  const open = (id: Stop['id']) => {
    setLastOpen(id);
    setOpenId(id);
  };

  let label = 'You’re both set for Friday';
  if (clash) label = 'Fix the timing first';
  else if (sent) label = 'Sent to Sam';
  else if (asks > 0) label = asks === 1 ? 'Send 1 stop to Sam' : \`Send \${asks} stops to Sam\`;

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <header {...stylex.props(screen.header)}>
          <EmberMark />
          <div {...stylex.props(screen.grow)}>
            <Heading level={1}>Friday with Sam</Heading>
          </div>
          <span {...stylex.props(screen.sub)}>June 26</span>
        </header>
        <Budget stops={stops} />
        <div {...stylex.props(shell.scroll)}>
          <div {...stylex.props(screen.timeline)}>
            <Evening stops={stops} onOpen={open} onMove={(id, start) => edit(id, {start})} onDrop={drop} />
          </div>
        </div>
        <ToastDock toast={toast} bottom={94} onClear={clear} />
        <footer {...stylex.props(screen.dock)}>
          <Button
            label={label}
            variant="primary"
            width="100%"
            icon={<Icon icon={sent || asks === 0 ? CheckIcon : clash ? TriangleAlertIcon : SendIcon} size="md" />}
            isDisabled={clash || sent || asks === 0}
            style={{height: 54, fontSize: 17}}
            onClick={() => {
              setSent(true);
              show('Sam will get a text with your plan', () => setSent(false));
            }}
          />
        </footer>
        <StopSheet
          stop={current}
          isOpen={openId != null}
          used={stops.map(s => s.venue)}
          onClose={() => setOpenId(null)}
          onNudge={by => edit(current.id, {start: Math.max(1095, Math.min(CLOSE_AT - 7 - current.length, current.start + by))})}
          onSwap={swap}
        />
      </main>
    </div>
  );
}
`;export{e as default};