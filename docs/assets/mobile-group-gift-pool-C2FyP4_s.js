var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pitchin: one group gift, and how close the group is to buying it.
 *
 * Frame: header | the espresso machine filling a glass, one layer per person |
 * what the gift is | who is in and who is not | dock with one next step.
 *
 * The glass is the chart. Its height is the goal, each layer is one pledge at its
 * true share, and the gap at the top is what is left. Pledging pours a new layer.
 * When the glass is full the dock turns from "Chip in" to ordering the gift.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome. Coffee tones belong to the people in the glass
 * and are the same in both schemes, so a person keeps their color.
 *
 * Fixture policy: fixed pledges and a fixed deadline. No clock is read.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {PackageCheckIcon, ShareIcon} from 'lucide-react';

// ============= DATA =============

const GOAL = 260;
const FEE_RATE = 0.03;
const LOW = 5;
const HIGH = 100;

type Pledge = {id: string; name: string; amount: number; note: string; fill: string; ink: string};

const PLEDGES: Pledge[] = [
  {id: 'maya', name: 'Maya', amount: 60, note: 'Started the pool', fill: '#2E1810', ink: '#FFFFFF'},
  {id: 'diego', name: 'Diego', amount: 50, note: 'She taught me to dial in a grinder', fill: '#4E2A1A', ink: '#FFFFFF'},
  {id: 'priya', name: 'Priya', amount: 40, note: 'Who will fix the office machine now?', fill: '#744326', ink: '#FFFFFF'},
  {id: 'sam', name: 'Sam', amount: 35, note: 'For the 6 AM launches', fill: '#9C6239', ink: '#FFFFFF'},
  {id: 'lena', name: 'Lena', amount: 27, note: 'Dana is going to love this', fill: '#C08A5B', ink: '#2A160C'},
  {id: 'tom', name: 'Tom', amount: 25, note: 'Best desk neighbor I have had', fill: '#DDB68B', ink: '#2A160C'},
];
const OTHERS = PLEDGES.reduce((sum, each) => sum + each.amount, 0);
const YOU = {fill: '#F6E2C6', ink: '#2A160C'};

const WAITING = [
  {id: 'ana', name: 'Ana', note: 'Opened the link on Tuesday'},
  {id: 'joon', name: 'Joon', note: 'Has not opened the link'},
];

function money(value: number): string {
  return \`$\${value.toFixed(2)}\`;
}

// ============= NOTICE =============

type Note = {id: number; text: string; undo?: () => void};

/** What just happened, with a way back. Sits above the dock and leaves on its own. */
function Notice({note, onClose}: {note: Note | null; onClose: () => void}) {
  const id = note?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [id, onClose]);
  return (
    <div role="status" {...stylex.props(shell.noticeArea)}>
      {note && (
        <div key={note.id} {...stylex.props(shell.notice)}>
          <span {...stylex.props(shell.grow)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, shell.undo)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============= GLASS =============

const GLASS = {top: 132, bottom: 318, left: 136, right: 254, taper: 12};
const DEPTH = GLASS.bottom - GLASS.top;

/** The machine and the glass under it. Layers stack from the bottom up. */
function Machine({pledges, isPouring}: {pledges: Pledge[]; isPouring: boolean}) {
  const total = pledges.reduce((sum, each) => sum + each.amount, 0);
  const scale = DEPTH / Math.max(GOAL, total);
  let below = 0;
  const layers = pledges.map(each => {
    const height = each.amount * scale;
    const y = GLASS.bottom - below * scale - height;
    below += each.amount;
    return {...each, y, height};
  });
  const surface = GLASS.bottom - total * scale;
  const left = GOAL - total;
  const turn = -120 + Math.min(1, total / GOAL) * 240;
  const {top, bottom, left: x1, right: x2, taper} = GLASS;
  return (
    <svg
      viewBox="0 0 390 352"
      role="img"
      aria-label={\`\${money(total)} of \${money(GOAL)} raised. \${pledges.map(each => \`\${each.name} $\${each.amount}\`).join(', ')}.\`}
      {...stylex.props(s.machine)}>
      <defs>
        <linearGradient id="gp-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--steel-hi)" />
          <stop offset="0.5" stopColor="var(--steel)" />
          <stop offset="1" stopColor="var(--steel-lo)" />
        </linearGradient>
        <linearGradient id="gp-group" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--steel-lo)" />
          <stop offset="0.3" stopColor="var(--steel-hi)" />
          <stop offset="0.75" stopColor="var(--steel)" />
          <stop offset="1" stopColor="var(--steel-lo)" />
        </linearGradient>
        <linearGradient id="gp-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8A5230" />
          <stop offset="1" stopColor="#4F2A16" />
        </linearGradient>
        <linearGradient id="gp-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.38" />
          <stop offset="0.16" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="0.86" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.26" />
        </linearGradient>
        <clipPath id="gp-glass">
          <path
            d={\`M\${x1} \${top - 14}H\${x2}L\${x2 - taper} \${bottom - 10}Q\${x2 - taper - 1} \${bottom} \${x2 - taper - 12} \${bottom}H\${x1 + taper + 12}Q\${x1 + taper + 1} \${bottom} \${x1 + taper} \${bottom - 10}Z\`}
          />
        </clipPath>
      </defs>

      {/* Back panel and drip tray */}
      <rect x="0" y="0" width="390" height="352" fill="var(--back)" />
      <rect x="0" y="332" width="390" height="20" fill="var(--steel-lo)" />
      <rect x="0" y="332" width="390" height="2" fill="var(--steel-hi)" />
      {Array.from({length: 26}, (_, i) => (
        <rect key={i} x={8 + i * 15} y="340" width="9" height="4" rx="2" fill="#000" opacity="0.35" />
      ))}

      {/* Machine face */}
      <rect x="0" y="0" width="390" height="62" fill="url(#gp-steel)" />
      <rect x="0" y="60" width="390" height="3" fill="#000" opacity="0.22" />
      <circle cx="52" cy="31" r="22" fill="#FBFAF7" stroke="var(--steel-lo)" strokeWidth="3" />
      {Array.from({length: 9}, (_, i) => (
        <rect
          key={i}
          x="51.2"
          y="13"
          width="1.6"
          height={i % 4 === 0 ? 5 : 3}
          fill={i === 8 ? '#C2371B' : '#3A332E'}
          transform={\`rotate(\${-120 + i * 30} 52 31)\`}
        />
      ))}
      <g
        style={{
          transform: \`rotate(\${turn}deg)\`,
          transformOrigin: '52px 31px',
          transition: 'transform 1200ms cubic-bezier(.3,1.3,.5,1)',
        }}>
        <path d="M50.8 34L52 15L53.2 34Z" fill="#C2371B" />
      </g>
      <circle cx="52" cy="31" r="2.6" fill="#3A332E" />
      {[306, 334, 362].map((cx, i) => (
        <g key={cx}>
          <circle cx={cx} cy="31" r="9.5" fill="var(--steel-hi)" stroke="var(--steel-lo)" strokeWidth="1.5" />
          <circle cx={cx} cy="31" r="2.4" fill={i === 1 && isPouring ? '#FF6A3D' : 'var(--steel-lo)'} />
        </g>
      ))}

      {/* Group head and portafilter */}
      <path d="M150 62H240L234 82H156Z" fill="url(#gp-group)" />
      <rect x="150" y="82" width="90" height="14" rx="4" fill="#25201D" />
      <rect x="150" y="82" width="90" height="4" rx="2" fill="#4A423C" />
      <path d="M150 86H124Q118 86 118 91Q118 95 124 95H150Z" fill="#25201D" />
      <path d="M118 84Q70 82 40 87Q32 91 40 95Q70 100 118 97Q122 90 118 84Z" fill="url(#gp-wood)" />
      <path d="M112 86Q76 85 46 89" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.6" fill="none" />
      <path d="M176 96H214L210 104H203V112H187V104H180Z" fill="url(#gp-group)" />

      {/* Stream */}
      <rect
        x="192.5"
        y="110"
        width="5"
        height={Math.max(0, surface - 108)}
        rx="2.5"
        fill="#6B3B1F"
        {...stylex.props(s.stream, isPouring && s.streamOn)}
      />

      {/* Glass */}
      <ellipse cx="195" cy="331" rx="66" ry="5" fill="#000" opacity="0.18" />
      <g clipPath="url(#gp-glass)">
        <rect x={x1} y={top - 14} width={x2 - x1} height={DEPTH + 14} fill="var(--glass)" />
        {layers.map(each => (
          <rect
            key={each.id}
            x={x1}
            width={x2 - x1}
            fill={each.fill}
            {...stylex.props(s.layer)}
            style={{y: each.y, height: each.height + 0.6}}
          />
        ))}
        <rect
          x={x1}
          width={x2 - x1}
          height="3"
          fill="#FFF3DF"
          opacity="0.75"
          {...stylex.props(s.layer)}
          style={{y: surface}}
        />
        <rect x={x1} y={top - 14} width={x2 - x1} height={DEPTH + 14} fill="url(#gp-shine)" />
      </g>
      <path
        d={\`M\${x1 - 2} \${top - 15}L\${x1 + taper - 2} \${bottom - 8}Q\${x1 + taper} \${bottom + 7} \${x1 + taper + 14} \${bottom + 7}H\${x2 - taper - 14}Q\${x2 - taper} \${bottom + 7} \${x2 - taper + 2} \${bottom - 8}L\${x2 + 2} \${top - 15}\`}
        fill="none"
        stroke="var(--rim)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Goal line and names */}
      <path d={\`M\${x1 - 10} \${top}H\${x2 + 12}\`} stroke="var(--hero-text)" strokeWidth="1.5" strokeDasharray="4 4" />
      <text x={x2 + 18} y={top - 6} {...stylex.props(s.gap)}>
        {left > 0 ? \`$\${left} to go\` : 'Full'}
      </text>
      {layers.map(each => {
        const inset = taper * ((each.y + each.height / 2 - top) / DEPTH);
        return (
          <g
            key={each.id}
            style={{
              transform: \`translateY(\${each.y + each.height / 2}px)\`,
              transition: 'transform 900ms cubic-bezier(.3,.9,.3,1)',
            }}>
            <path d={\`M\${x2 - inset + 3} 0H\${x2 + 13}\`} stroke="var(--hero-text)" strokeOpacity="0.45" />
            <text x={x2 + 18} y="4.5" {...stylex.props(s.layerName)}>
              {each.name}
            </text>
            <text x="376" y="4.5" textAnchor="end" {...stylex.props(s.layerSum)}>
              \${each.amount}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ============= RULER =============

const TICK = 14;

/** A ruler you flick. The number under the needle is the pledge. */
function Ruler({
  value,
  gap,
  isOpen,
  onChange,
}: {
  value: number;
  gap: number;
  isOpen: boolean;
  onChange: (value: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{x: number; from: number} | null>(null);
  /** Where a preset is taking the ruler. Values passed on the way do not count. */
  const gliding = useRef<number | null>(null);
  const shown = useRef(-1);

  useEffect(() => {
    if (!isOpen) {
      shown.current = -1;
      return;
    }
    if (shown.current === value) return;
    const isFirst = shown.current < 0;
    shown.current = value;
    gliding.current = value;
    const frame = requestAnimationFrame(() =>
      track.current?.scrollTo({left: (value - LOW) * TICK, behavior: isFirst ? 'auto' : 'smooth'}),
    );
    return () => cancelAnimationFrame(frame);
  }, [value, isOpen]);

  const press = (event: PointerEvent<HTMLDivElement>) => {
    gliding.current = null;
    if (event.pointerType !== 'mouse' || !track.current) return;
    drag.current = {x: event.clientX, from: track.current.scrollLeft};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !track.current) return;
    track.current.scrollLeft = drag.current.from - (event.clientX - drag.current.x);
  };
  const jump = (next: number) => onChange(Math.min(HIGH, Math.max(LOW, next)));

  return (
    <div {...stylex.props(s.ruler)}>
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label="Your pledge"
        aria-valuemin={LOW}
        aria-valuemax={HIGH}
        aria-valuenow={value}
        aria-valuetext={\`\${value} dollars\`}
        onPointerDown={press}
        onWheel={() => (gliding.current = null)}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onScroll={event => {
          const next = LOW + Math.round(event.currentTarget.scrollLeft / TICK);
          if (gliding.current !== null) {
            if (next === gliding.current) gliding.current = null;
            return;
          }
          if (next !== value && next >= LOW && next <= HIGH) {
            shown.current = next;
            onChange(next);
          }
        }}
        onKeyDown={event => {
          const step = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5}[event.key];
          if (event.key === 'Home') jump(LOW);
          else if (event.key === 'End') jump(HIGH);
          else if (step) jump(value + step);
          else return;
          event.preventDefault();
        }}
        {...stylex.props(s.track)}>
        <div {...stylex.props(s.ticks)}>
          {Array.from({length: HIGH - LOW + 1}, (_, i) => {
            const dollars = LOW + i;
            const isTen = dollars % 10 === 0;
            const isGap = dollars === gap;
            return (
              <span key={dollars} {...stylex.props(s.tick)}>
                <span
                  {...stylex.props(
                    s.mark,
                    dollars % 5 === 0 && s.markFive,
                    isTen && s.markTen,
                    isGap && s.markGap,
                  )}
                />
                {isTen && <span {...stylex.props(s.markLabel)}>{dollars}</span>}
              </span>
            );
          })}
        </div>
      </div>
      <span aria-hidden="true" {...stylex.props(s.needle)} />
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #14100E)',
  '--color-background-body': 'light-dark(#F1EBE5, #0B0908)',
  '--color-background-muted': 'light-dark(rgba(20,30,40,.06), rgba(255,255,255,.1))',
  '--color-accent': 'light-dark(#B7331A, #FF8A66)',
  '--color-text-accent': 'light-dark(#A52C15, #FF9C7D)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B0B02)',
  '--color-accent-muted': 'light-dark(#FBE9E3, #3A1A10)',
  '--back': 'light-dark(#F3DFCF, #2A1B14)',
  '--hero-text': 'light-dark(#3A2013, #F4E1D2)',
  '--steel-hi': 'light-dark(#FFFFFF, #8D8986)',
  '--steel': 'light-dark(#D9D7D4, #5B5754)',
  '--steel-lo': 'light-dark(#A19C97, #363230)',
  '--glass': 'light-dark(rgba(255,255,255,.55), rgba(255,255,255,.08))',
  '--rim': 'light-dark(#FFFFFF, rgba(255,255,255,.5))',
  '--notice': 'light-dark(#2B1A12, #F7E9DF)',
  '--notice-text': 'light-dark(#FFFFFF, #2B1A12)',
} as unknown as CSSProperties;

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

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
    minHeight: '56px',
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
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '33px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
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
    touchAction: 'manipulation',
  },
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  noticeArea: {position: 'absolute', insetInline: '12px', insetBlockEnd: 'calc(100% + 10px)', zIndex: 5},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '16px',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--notice-text)',
    backgroundColor: 'var(--notice)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(.2,.9,.3,1)',
  },
  undo: {
    flexShrink: 0,
    minWidth: '64px',
    height: '44px',
    borderRadius: '12px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 700,
    color: 'inherit',
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
  },
});

const s = stylex.create({
  days: {fontSize: '14px', lineHeight: '19px', fontWeight: 600, color: 'var(--color-text-accent)'},
  machine: {display: 'block', width: '100%', height: 'auto'},
  layer: {
    transitionProperty: 'y, height',
    transitionDuration: {default: '900ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,.9,.3,1)',
  },
  stream: {opacity: 0, transitionProperty: 'opacity', transitionDuration: '180ms'},
  streamOn: {opacity: 1},
  gap: {fontSize: '14px', fontWeight: 700, fill: 'var(--color-text-accent)'},
  layerName: {fontSize: '14px', fontWeight: 500, fill: 'var(--hero-text)'},
  layerSum: {fontSize: '14px', fontWeight: 600, fill: 'var(--hero-text)', fontVariantNumeric: 'tabular-nums'},
  intro: {paddingInline: '20px', paddingBlockStart: '18px', paddingBlockEnd: '22px'},
  introNote: {marginBlockStart: '6px'},
  people: {margin: 0, paddingInline: '20px', paddingBlockEnd: '24px', listStyleType: 'none'},
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '62px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  face: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    fontSize: '16px',
    fontWeight: 700,
  },
  faceWaiting: {
    color: 'var(--color-text-secondary)',
    borderWidth: '1.5px',
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
  },
  sum: {fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  nudge: {flexShrink: 0, height: '44px', paddingInline: '18px'},
  amount: {
    margin: 0,
    textAlign: 'center',
    fontSize: '64px',
    lineHeight: '68px',
    fontWeight: 700,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
  },
  effect: {textAlign: 'center', fontWeight: 600, color: 'var(--color-text-accent)'},
  ruler: {position: 'relative', marginInline: '-20px'},
  track: {
    overflowX: 'auto',
    scrollbarWidth: 'none',
    cursor: 'grab',
    touchAction: 'pan-x',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '-2px',
    maskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)',
  },
  ticks: {display: 'flex', width: 'max-content', height: '76px', paddingInline: 'calc(50% - 7px)'},
  tick: {position: 'relative', width: '14px', flexShrink: 0, display: 'flex', justifyContent: 'center'},
  mark: {width: '2px', height: '18px', borderRadius: '1px', backgroundColor: 'var(--color-border-emphasized)'},
  markFive: {height: '26px'},
  markTen: {height: '34px', backgroundColor: 'var(--color-text-secondary)'},
  markGap: {width: '4px', height: '40px', borderRadius: '2px', backgroundColor: 'var(--color-accent)'},
  markLabel: {
    position: 'absolute',
    insetBlockStart: '46px',
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    fontSize: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  needle: {
    position: 'absolute',
    insetBlockStart: '-6px',
    insetInlineStart: 'calc(50% - 1.5px)',
    width: '3px',
    height: '48px',
    borderRadius: '2px',
    backgroundColor: 'var(--color-text-primary)',
    pointerEvents: 'none',
  },
  presets: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px'},
  preset: {
    height: '46px',
    borderRadius: '23px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
  },
  presetOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)'},
  choices: {display: 'flex', flexDirection: 'column', gap: '6px'},
  done: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%'},
});

// ============= PAGE =============

export default function MobileGroupGiftPool() {
  const [mine, setMine] = useState<Pledge | null>(null);
  const [isChoosing, setIsChoosing] = useState(false);
  const [amount, setAmount] = useState(23);
  const [words, setWords] = useState('');
  const [isPouring, setIsPouring] = useState(false);
  const [nudged, setNudged] = useState<string[]>([]);
  const [isOrdering, setIsOrdering] = useState(false);
  const [isOrdered, setIsOrdered] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const noteId = useRef(0);

  const say = (text: string, undo?: () => void) => setNote({id: ++noteId.current, text, undo});
  const hush = useCallback(() => setNote(null), []);

  const pledges = mine ? [...PLEDGES, mine] : PLEDGES;
  const total = pledges.reduce((sum, each) => sum + each.amount, 0);
  const left = Math.max(0, GOAL - total);
  /** What is missing without your own pledge, so changing it starts from the same place. */
  const room = GOAL - OTHERS;
  const after = room - amount;

  useEffect(() => {
    if (!isPouring) return;
    const timer = setTimeout(() => setIsPouring(false), 1000);
    return () => clearTimeout(timer);
  }, [isPouring]);

  const pledge = () => {
    const before = mine;
    setIsChoosing(false);
    setMine({id: 'you', name: 'You', amount, note: words.trim() || 'Just now', ...YOU});
    setIsPouring(true);
    say(after > 0 ? \`You are in for $\${amount}. $\${after} to go.\` : \`You are in for $\${amount}. The glass is full.\`, () =>
      setMine(before),
    );
  };

  const share = () => {
    const text =
      left > 0 ? \`Chip in for Dana's espresso machine. Only $\${left} to go!\` : "We did it. Dana's espresso machine is covered!";
    navigator.clipboard?.writeText(text).catch(() => undefined);
    say(\`Copied: "\${text}"\`);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <rect x="3" y="12" width="22" height="13" rx="3" fill="var(--color-accent)" />
            <rect x="12" y="7" width="4" height="18" fill="var(--canvas)" />
            <path
              d="M14 9C8 9 5 7 6 4.5S12 3 14 9C16 3 21 2 22 4.5S20 9 14 9Z"
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </svg>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Dana&rsquo;s gift
          </Heading>
          <span {...stylex.props(s.days)}>{isOrdered ? 'Ordered' : '2 days left'}</span>
          <IconButton
            label="Copy a message to share"
            variant="ghost"
            icon={<Icon icon={ShareIcon} size="md" />}
            onClick={share}
            xstyle={shell.round}
          />
        </header>

        <main {...stylex.props(shell.scroll)}>
          <Machine pledges={pledges} isPouring={isPouring} />
          <section {...stylex.props(s.intro)}>
            <Heading level={2} xstyle={shell.title}>
              {left > 0 ? \`$\${total} in, $\${left} to go\` : \`All $\${GOAL} is in\`}
            </Heading>
            <p {...stylex.props(shell.body, s.introNote)}>
              A Bambino espresso machine for Dana&rsquo;s last day. $248, plus $12 to ship it to her new place.
              {total > GOAL ? \` The extra $\${total - GOAL} buys beans.\` : ''}
            </p>
          </section>
          <ul {...stylex.props(s.people)}>
            {!mine &&
              WAITING.map(each => {
                const isNudged = nudged.includes(each.id);
                return (
                  <li key={each.id} {...stylex.props(s.person)}>
                    <span aria-hidden="true" {...stylex.props(s.face, s.faceWaiting)}>
                      {each.name[0]}
                    </span>
                    <div {...stylex.props(shell.grow)}>
                      <div {...stylex.props(shell.strong)}>{each.name}</div>
                      <div {...stylex.props(shell.note, shell.clip)}>
                        {isNudged ? 'Reminded just now' : each.note}
                      </div>
                    </div>
                    <Button
                      label={isNudged ? 'Sent' : 'Remind'}
                      aria-label={isNudged ? \`\${each.name} was reminded\` : \`Remind \${each.name}\`}
                      variant="secondary"
                      isDisabled={isNudged}
                      xstyle={s.nudge}
                      onClick={() => {
                        setNudged(list => [...list, each.id]);
                        say(\`Reminder sent to \${each.name}.\`, () =>
                          setNudged(list => list.filter(id => id !== each.id)),
                        );
                      }}
                    />
                  </li>
                );
              })}
            {[...pledges].reverse().map(each => (
              <li key={each.id} {...stylex.props(s.person)}>
                <span
                  aria-hidden="true"
                  {...stylex.props(s.face)}
                  style={{backgroundColor: each.fill, color: each.ink}}>
                  {each.name[0]}
                </span>
                <div {...stylex.props(shell.grow)}>
                  <div {...stylex.props(shell.strong)}>{each.name}</div>
                  <div {...stylex.props(shell.note, shell.clip)}>{each.note}</div>
                </div>
                <span {...stylex.props(s.sum)}>\${each.amount}</span>
              </li>
            ))}
          </ul>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Notice note={note} onClose={hush} />
          {isOrdered ? (
            <div {...stylex.props(s.done)}>
              <Icon icon={PackageCheckIcon} size="lg" color="success" />
              <div>
                <p {...stylex.props(shell.strong)}>Ordered. It arrives Friday, July 17.</p>
                <p {...stylex.props(shell.note)}>Everyone gets a receipt by email.</p>
              </div>
            </div>
          ) : left > 0 ? (
            <Button
              label={mine ? \`Change your $\${mine.amount}\` : 'Chip in'}
              variant={mine ? 'secondary' : 'primary'}
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setAmount(mine ? mine.amount : room);
                setIsChoosing(true);
                hush();
              }}
            />
          ) : (
            <Button
              label="Order the machine"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                hush();
                setIsOrdering(true);
              }}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isChoosing}
        onOpenChange={setIsChoosing}
        label="Choose your pledge"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <p {...stylex.props(s.amount)}>\${amount}</p>
            <p aria-live="polite" {...stylex.props(shell.body, s.effect)}>
              {after > 0
                ? \`Leaves $\${after} to go\`
                : after === 0
                  ? 'Fills the glass exactly'
                  : \`Fills the glass, with $\${-after} for beans\`}
            </p>
          </div>
          <Ruler value={amount} gap={room} isOpen={isChoosing} onChange={setAmount} />
          <div {...stylex.props(s.presets)}>
            {[10, room, 50].map(each => (
              <button
                key={each}
                type="button"
                aria-pressed={each === amount}
                onClick={() => setAmount(each)}
                {...stylex.props(shell.tap, s.preset, each === amount && s.presetOn)}>
                {each === room ? \`Finish, $\${room}\` : \`$\${each}\`}
              </button>
            ))}
          </div>
          <TextInput
            label="A line for Dana's card"
            isLabelHidden
            placeholder="A line for Dana's card"
            value={words}
            onChange={setWords}
            controlStyle={{height: 48, fontSize: 16}}
          />
          <Button label={\`Pledge $\${amount}\`} variant="primary" width="100%" xstyle={shell.cta} onClick={pledge} />
          <p {...stylex.props(shell.note)} style={{textAlign: 'center'}}>
            Your card is charged {money(amount * (1 + FEE_RATE))} with the fee.
          </p>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={isOrdering}
        onOpenChange={setIsOrdering}
        label="Order the machine"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              Order the machine now?
            </Heading>
            <p {...stylex.props(shell.body, s.introNote)}>
              This charges all {pledges.length} people and closes the pool. Pledges cannot change after that.
            </p>
          </div>
          <div {...stylex.props(s.choices)}>
            <Button
              label="Charge everyone and order"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setIsOrdering(false);
                setIsOrdered(true);
              }}
            />
            <Button
              label="Not yet"
              variant="ghost"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setIsOrdering(false)}
            />
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};