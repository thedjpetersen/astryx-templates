var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wrenling: a bedtime reading log that a child wants to look at.
 *
 * Frame: header with the two children | a garden, one plant a night | how far to
 * the week's goal | the shelf | dock to log tonight.
 *
 * The picture holds the numbers. A plant is as tall as the minutes read that
 * night, a missed night is only a sprout, and the moon fills up with the week's
 * goal. Logging tonight grows a plant, fills the moon and moves the bookmark.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one plum. The garden is dusk in light mode and
 * night in dark mode.
 *
 * Fixture policy: fourteen fixed nights ending Friday, July 3. No clock is read.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {MinusIcon, PlusIcon} from 'lucide-react';

// ============= DATA =============

type Book = {id: string; title: string; page: number; pages: number; color: string; dark: string; height: number};
type Kid = {name: string; goal: number; nights: number[]; books: Book[]; finished: number};
type KidId = 'maya' | 'theo';
type Log = {minutes: number; book: string};

/** June 20 to July 2, then tonight. Zero is a missed night. */
const NIGHTS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const TONIGHT = 13;
const WEEK_START = 9;
const PAGES_PER_MINUTE = 0.6;

const KIDS: Record<KidId, Kid> = {
  maya: {
    name: 'Maya',
    goal: 80,
    nights: [20, 15, 0, 25, 20, 30, 0, 15, 20, 20, 15, 25, 0],
    finished: 6,
    books: [
      {id: 'lanterns', title: 'Nine Lanterns', page: 180, pages: 288, color: '#E0793F', dark: '#8A3F1C', height: 169},
      {id: 'fox', title: 'The Paper Fox', page: 22, pages: 96, color: '#3FA08E', dark: '#1C5C50', height: 141},
      {id: 'ada', title: 'Ada Under the Sea', page: 141, pages: 160, color: '#4F7FD0', dark: '#274A88', height: 159},
      {id: 'mole', title: 'A Long Winter for Mole', page: 48, pages: 204, color: '#C65A7C', dark: '#7C2B47', height: 179},
    ],
  },
  theo: {
    name: 'Theo',
    goal: 60,
    nights: [10, 0, 0, 10, 0, 15, 0, 0, 10, 15, 10, 10, 10],
    finished: 2,
    books: [
      {id: 'truck', title: 'Trucks at Night', page: 12, pages: 32, color: '#D2A12A', dark: '#7F5C0C', height: 134},
      {id: 'dino', title: 'Dinosaur Bakery', page: 40, pages: 64, color: '#5C9A4C', dark: '#2F5B26', height: 151},
      {id: 'robot', title: 'My Robot Is Shy', page: 9, pages: 48, color: '#5B77C9', dark: '#2C4183', height: 141},
    ],
  },
};

function dateOf(night: number): string {
  return night < 11 ? \`June \${20 + night}\` : \`July \${night - 10}\`;
}

function pagesIn(minutes: number): number {
  return Math.round(minutes * PAGES_PER_MINUTE);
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

// ============= GARDEN =============

const GROUND = 286;
const BLOOMS = ['#FF8FA8', '#FFD25E', '#B7A2FF', '#FF9D5C', '#8FD6FF'];

/** The lit part of the moon, from new at 0 to full at 1. */
function moonPath(cx: number, cy: number, r: number, share: number): string {
  const bulge = r * Math.abs(1 - 2 * share);
  return \`M\${cx} \${cy - r}A\${r} \${r} 0 0 1 \${cx} \${cy + r}A\${bulge.toFixed(2)} \${r} 0 0 \${share > 0.5 ? 1 : 0} \${cx} \${cy - r}Z\`;
}

function Bloom({kind, color}: {kind: number; color: string}) {
  if (kind === 0) {
    return (
      <g>
        <path d="M-8 2Q-10 -14 -5 -17L0 -10L5 -17Q10 -14 8 2Q0 9 -8 2Z" fill={color} />
        <path d="M-3 5Q-4 -8 0 -14Q4 -8 3 5Z" fill="#FFFFFF" opacity="0.28" />
      </g>
    );
  }
  if (kind === 1) {
    return (
      <g>
        {[0, 45, 90, 135, 180, 225, 270, 315].map(turn => (
          <ellipse key={turn} cx="0" cy="-8" rx="3.4" ry="6" fill={color} transform={\`rotate(\${turn})\`} />
        ))}
        <circle r="4.6" fill="#7A4A1E" />
      </g>
    );
  }
  return (
    <g>
      {[[-6, 5], [6, 1], [-5, -6], [4, -10], [0, -16]].map(([x, y]) => (
        <path key={y} d={\`M\${x - 4} \${y + 5}Q\${x - 4} \${y - 4} \${x} \${y - 4}T\${x + 4} \${y + 5}L\${x} \${y + 3}Z\`} fill={color} />
      ))}
    </g>
  );
}

function Plant({x, minutes, index, isNew}: {x: number; minutes: number; index: number; isNew: boolean}) {
  if (minutes === 0) {
    return (
      <g transform={\`translate(\${x} \${GROUND})\`}>
        <path d="M0 0V-7M0 -6Q-8 -8 -8 -14Q0 -14 0 -6ZM0 -6Q8 -9 8 -14Q0 -14 0 -6Z" fill="var(--sprout)" stroke="var(--sprout)" strokeWidth="1.6" />
      </g>
    );
  }
  const height = minutes * 4.3;
  const lean = index % 2 ? 5 : -5;
  const color = BLOOMS[(index * 3) % BLOOMS.length];
  return (
    <g transform={\`translate(\${x} \${GROUND})\`}>
      <g {...stylex.props(isNew && s.grow)}>
        <path d={\`M0 0Q\${lean} \${-height * 0.5} 0 \${-height}\`} stroke="var(--stem)" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d={\`M\${lean * 0.3} \${-height * 0.25}Q-14 \${-height * 0.25 - 4} -12 \${-height * 0.25 - 16}Q0 \${-height * 0.25 - 12} \${lean * 0.3} \${-height * 0.25}Z\`} fill="var(--stem)" />
        {minutes >= 15 && (
          <path d={\`M\${lean * 0.45} \${-height * 0.5}Q14 \${-height * 0.5 - 4} 12 \${-height * 0.5 - 16}Q0 \${-height * 0.5 - 12} \${lean * 0.45} \${-height * 0.5}Z\`} fill="var(--stem)" />
        )}
        <g transform={\`translate(0 \${-height})\`}>
          <Bloom kind={index % 3} color={color} />
        </g>
      </g>
    </g>
  );
}

function Wren({x, y}: {x: number; y: number}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <path d="M-9 -7L-19 -22L-13 -23L-4 -13Z" fill="#6B4128" />
      <path d="M-12 -8Q-12 -20 0 -20Q3 -27 11 -25T17 -14Q14 -1 2 -1T-12 -8Z" fill="#9A6440" />
      <path d="M2 -1Q14 -1 16.5 -13Q8 -14 4 -9T2 -1Z" fill="#F1D9BA" />
      <path d="M-9 -9Q-4 -17 5 -14Q1 -5 -9 -9Z" fill="#6B4128" />
      <path d="M16 -20L24 -19L16.5 -16.5Z" fill="#E9A23B" />
      <circle cx="11.5" cy="-19" r="2" fill="#1C1210" />
      <circle cx="12.1" cy="-19.6" r="0.7" fill="#FFFFFF" />
      <path d="M0 -1V4M5 -1V4" stroke="#6B4128" strokeWidth="1.6" />
    </g>
  );
}

function Garden({
  nights,
  share,
  isLogged,
  picked,
  onPick,
}: {
  nights: number[];
  share: number;
  isLogged: boolean;
  picked: number | null;
  onPick: (night: number | null) => void;
}) {
  const place = (night: number) => 26 + night * 26;
  const tallest = nights.indexOf(Math.max(...nights));
  return (
    <div {...stylex.props(s.garden)}>
      <svg viewBox="0 0 390 330" aria-hidden="true" {...stylex.props(s.fill)}>
        <defs>
          <linearGradient id="kr-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--sky-hi)" />
            <stop offset="0.55" stopColor="var(--sky-mid)" />
            <stop offset="1" stopColor="var(--sky-low)" />
          </linearGradient>
          <radialGradient id="kr-glow">
            <stop offset="0" stopColor="#FFF3CF" stopOpacity="0.55" />
            <stop offset="1" stopColor="#FFF3CF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="390" height="330" fill="url(#kr-sky)" />
        {[[34, 36], [92, 20], [150, 52], [206, 24], [250, 66], [368, 26], [372, 128], [18, 96], [118, 90], [226, 108]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1.5" fill="var(--stars)" />
        ))}
        <circle cx="316" cy="66" r={64 + share * 26} fill="url(#kr-glow)" opacity={0.4 + share * 0.6} />
        <circle cx="316" cy="66" r="34" fill="var(--moon-dark)" />
        <path d={moonPath(316, 66, 34, Math.min(1, share))} fill="#FFF3CF" />
        <circle cx="326" cy="56" r="5" fill="#E9D5A0" opacity="0.6" />
        <circle cx="332" cy="74" r="3.4" fill="#E9D5A0" opacity="0.6" />
        <path d="M0 230Q60 176 140 214T290 196T390 218V330H0Z" fill="var(--hill-far)" />
        <path d="M0 262Q90 226 190 250T390 240V330H0Z" fill="var(--hill-near)" />
        {picked !== null && <rect x={place(picked) - 13} y="96" width="26" height="234" rx="13" fill="#FFFFFF" opacity="0.22" />}
        <path d={\`M0 \${GROUND - 2}Q100 \${GROUND - 8} 200 \${GROUND - 2}T390 \${GROUND - 4}V330H0Z\`} fill="var(--soil)" />
        {nights.map((minutes, night) => (
          <Plant key={night} x={place(night)} minutes={minutes} index={night} isNew={night === TONIGHT} />
        ))}
        {!isLogged && (
          <g transform={\`translate(\${place(TONIGHT)} \${GROUND})\`}>
            <path d="M-11 0Q0 -9 11 0Z" fill="var(--mound)" />
            <circle cy="-24" r="12" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="4 4" />
            <path d="M0 -29V-19M-5 -24H5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
        <Wren x={place(tallest) - 2} y={GROUND - nights[tallest] * 4.3 - 17} />
        {NIGHTS.map((day, night) => (
          <text key={night} x={place(night)} y="314" textAnchor="middle" {...stylex.props(s.dayText, night === TONIGHT && s.dayTonight)}>
            {day[0]}
          </text>
        ))}
      </svg>
      <div {...stylex.props(s.nights)}>
        {nights.map((minutes, night) => (
          <button
            key={night}
            type="button"
            aria-pressed={picked === night}
            aria-label={\`\${NIGHTS[night]}, \${dateOf(night)}: \${minutes > 0 ? \`\${minutes} minutes\` : 'no reading'}\`}
            onClick={() => onPick(picked === night ? null : night)}
            {...stylex.props(shell.tap, s.night)}
          />
        ))}
      </div>
    </div>
  );
}

// ============= SHELF =============

function Shelf({books, picked, onPick}: {books: Book[]; picked: string; onPick: (id: string) => void}) {
  return (
    <div {...stylex.props(s.shelf)}>
      <div role="radiogroup" aria-label="Tonight's book" {...stylex.props(s.books)}>
        {books.map(book => {
          const share = Math.min(1, book.page / book.pages);
          const isPicked = book.id === picked;
          return (
            <button
              key={book.id}
              type="button"
              role="radio"
              aria-checked={isPicked}
              aria-label={\`\${book.title}, page \${book.page} of \${book.pages}\`}
              onClick={() => onPick(book.id)}
              {...stylex.props(shell.tap, s.book)}
              style={{height: book.height, backgroundColor: book.dark}}>
              <span {...stylex.props(s.read)} style={{height: \`\${share * 100}%\`, backgroundColor: book.color}} />
              <span {...stylex.props(s.ribbon)} style={{insetBlockEnd: \`calc(\${share * 100}% - 5px)\`}} />
              <span {...stylex.props(s.spine)}>{book.title}</span>
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" {...stylex.props(s.board)} />
      <div aria-hidden="true" {...stylex.props(s.markers)}>
        {books.map(book => (
          <span key={book.id} {...stylex.props(s.marker)}>
            {book.id === picked && (
              <svg width="18" height="11" viewBox="0 0 18 11">
                <path d="M9 0L18 11H0Z" fill="var(--color-accent)" />
              </svg>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

// ============= DIAL =============

/** One turn is an hour. It clicks every five minutes. */
function Dial({minutes, onChange}: {minutes: number; onChange: (minutes: number) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const turn = (event: PointerEvent<HTMLDivElement>) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    const angle = (Math.atan2(x, -y) * 180) / Math.PI;
    const next = Math.round((angle < 0 ? angle + 360 : angle) / 30) * 5;
    // Do not let one small move jump across the top of the dial.
    if (Math.abs(next - minutes) > 30) return;
    onChange(Math.min(60, Math.max(5, next)));
  };
  const angle = (minutes / 60) * 2 * Math.PI;
  const around = 2 * Math.PI * 88;
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Minutes read"
      aria-valuemin={5}
      aria-valuemax={60}
      aria-valuenow={minutes}
      aria-valuetext={\`\${minutes} minutes\`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        turn(event);
      }}
      onPointerMove={event => event.buttons > 0 && turn(event)}
      onKeyDown={event => {
        const step = {ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5}[event.key];
        if (!step) return;
        event.preventDefault();
        onChange(Math.min(60, Math.max(5, minutes + step)));
      }}
      {...stylex.props(s.dial)}>
      <svg viewBox="0 0 220 220" aria-hidden="true" {...stylex.props(s.fill)}>
        <circle cx="110" cy="110" r="88" fill="none" stroke="var(--color-accent-muted)" strokeWidth="22" />
        <circle
          cx="110"
          cy="110"
          r="88"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="22"
          strokeLinecap="round"
          strokeDasharray={\`\${(minutes / 60) * around} \${around}\`}
          transform="rotate(-90 110 110)"
        />
        {Array.from({length: 12}, (_, i) => (
          <circle
            key={i}
            cx={110 + 88 * Math.sin((i * Math.PI) / 6)}
            cy={110 - 88 * Math.cos((i * Math.PI) / 6)}
            r="2"
            fill={i * 5 < minutes ? 'var(--color-on-accent)' : 'var(--color-text-secondary)'}
            opacity="0.6"
          />
        ))}
        <circle
          cx={110 + 88 * Math.sin(angle)}
          cy={110 - 88 * Math.cos(angle)}
          r="16"
          fill="var(--knob)"
          stroke="var(--color-accent)"
          strokeWidth="4"
        />
      </svg>
      <span {...stylex.props(s.dialText)}>
        <span {...stylex.props(s.dialNumber)}>{minutes}</span>
        <span {...stylex.props(shell.note)}>minutes</span>
      </span>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #15121E)',
  '--color-background-body': 'light-dark(#EFEBF4, #0A080F)',
  '--color-accent': 'light-dark(#6B3FA0, #C9AEFF)',
  '--color-text-accent': 'light-dark(#6B3FA0, #C9AEFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #230F42)',
  '--color-accent-muted': 'light-dark(#EDE4F7, #33284A)',
  '--sky-hi': 'light-dark(#6C5BA8, #0F1033)',
  '--sky-mid': 'light-dark(#D68CA6, #2A2458)',
  '--sky-low': 'light-dark(#FFC99B, #4C3C70)',
  '--stars': 'light-dark(rgba(255,255,255,.4), rgba(255,255,255,.9))',
  '--moon-dark': 'light-dark(#5A4A94, #23224E)',
  '--hill-far': 'light-dark(#A5718F, #262A52)',
  '--hill-near': 'light-dark(#6D7A5C, #1F3A3C)',
  '--soil': 'light-dark(#3F5A3C, #14282A)',
  '--stem': 'light-dark(#2F6B3A, #57A86A)',
  '--sprout': 'light-dark(#9CC089, #6B9A7C)',
  '--mound': 'light-dark(#6B4A33, #4A3527)',
  '--wood': 'light-dark(#C89A6A, #7A5638)',
  '--wood-lo': 'light-dark(#9C7146, #553923)',
  '--knob': 'light-dark(#FFFFFF, #15121E)',
  '--notice': 'light-dark(#2B1C44, #F1EAFB)',
  '--notice-text': 'light-dark(#FFFFFF, #1D1230)',
} as unknown as CSSProperties;

const sprout = stylex.keyframes({
  from: {transform: 'scale(.5, 0)'},
  '70%': {transform: 'scale(1, 1.06)'},
  to: {transform: 'scale(1, 1)'},
});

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
  num: {fontVariantNumeric: 'tabular-nums'},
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
  switcher: {marginInlineEnd: '10px'},
  segment: {height: '40px', paddingInline: '16px', fontSize: '15px'},
  garden: {position: 'relative', aspectRatio: '390 / 330'},
  fill: {display: 'block', width: '100%', height: '100%'},
  grow: {
    transformOrigin: '0px 0px',
    animationName: {default: sprout, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '760ms',
    animationTimingFunction: 'cubic-bezier(.3,.8,.4,1)',
  },
  dayText: {fontSize: '13px', fontWeight: 500, fill: '#FFFFFF', opacity: 0.8},
  dayTonight: {fontWeight: 800, opacity: 1},
  nights: {
    position: 'absolute',
    insetBlockStart: '28%',
    insetBlockEnd: 0,
    insetInlineStart: '3.33%',
    width: '93.33%',
    display: 'grid',
    gridTemplateColumns: 'repeat(14, 1fr)',
  },
  night: {height: '100%', borderRadius: '13px', outlineColor: '#FFFFFF'},
  goal: {paddingInline: '20px', paddingBlockStart: '18px'},
  goalNote: {marginBlockStart: '3px'},
  shelf: {paddingInline: '20px', paddingBlockStart: '28px'},
  books: {display: 'flex', alignItems: 'flex-end', gap: '6px', paddingInline: '12px'},
  book: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    maxWidth: '78px',
    overflow: 'hidden',
    borderStartStartRadius: '7px',
    borderStartEndRadius: '7px',
    color: '#FFFFFF',
  },
  markers: {display: 'flex', gap: '6px', height: '14px', paddingInline: '12px', paddingBlockStart: '6px'},
  marker: {display: 'flex', justifyContent: 'center', flexGrow: 1, flexBasis: 0, maxWidth: '78px'},
  read: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    transitionProperty: 'height',
    transitionDuration: {default: '700ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  ribbon: {
    position: 'absolute',
    insetInlineEnd: '8px',
    width: '9px',
    height: '17px',
    backgroundColor: '#FFF3CF',
    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
    transitionProperty: 'inset-block-end',
    transitionDuration: {default: '700ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  spine: {
    position: 'absolute',
    insetInlineStart: '8px',
    insetBlock: '13px',
    width: '40px',
    writingMode: 'vertical-rl',
    transform: 'rotate(180deg)',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 700,
    textShadow: '0 1px 2px rgba(0,0,0,.35)',
  },
  board: {
    height: '12px',
    borderRadius: '3px',
    backgroundColor: 'var(--wood)',
    borderBlockEndWidth: '4px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--wood-lo)',
  },
  tonight: {paddingInline: '20px', paddingBlockStart: '10px', paddingBlockEnd: '26px'},
  dialRow: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '18px'},
  dial: {
    position: 'relative',
    width: '204px',
    height: '204px',
    borderRadius: '50%',
    cursor: 'grab',
    touchAction: 'none',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  dialText: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  dialNumber: {fontSize: '56px', lineHeight: '58px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  center: {textAlign: 'center'},
});

// ============= PAGE =============

export default function MobileKidReadingLog() {
  const [kidId, setKidId] = useState<KidId>('maya');
  const [logs, setLogs] = useState<Partial<Record<KidId, Log>>>({});
  const [chosen, setChosen] = useState<Record<KidId, string>>({maya: 'lanterns', theo: 'dino'});
  const [night, setNight] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(20);
  const [isLogging, setIsLogging] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const noteId = useRef(0);
  const hush = useCallback(() => setNote(null), []);

  const kid = KIDS[kidId];
  const log = logs[kidId];
  const nights = log ? [...kid.nights, log.minutes] : kid.nights;
  const read = nights.slice(WEEK_START).reduce((sum, each) => sum + each, 0);
  const left = kid.goal - read;
  const books = kid.books.map(book =>
    log?.book === book.id ? {...book, page: Math.min(book.pages, book.page + pagesIn(log.minutes))} : book,
  );
  const book = books.find(each => each.id === chosen[kidId])!;
  let streak = 0;
  for (let i = nights.length - 1; i >= 0 && nights[i] > 0; i--) streak++;
  /** The page before tonight, so changing a saved log starts from the same place. */
  const from = kid.books.find(each => each.id === book.id)!.page;
  const reaches = Math.min(book.pages, from + pagesIn(minutes));

  const save = () => {
    const isFull = read - (log?.minutes ?? 0) + minutes >= kid.goal;
    setIsLogging(false);
    setNight(null);
    setLogs(all => ({...all, [kidId]: {minutes, book: book.id}}));
    setNote({
      id: ++noteId.current,
      text: isFull ? 'A new plant, and a full moon!' : 'A new plant in the garden.',
      undo: () => setLogs(all => ({...all, [kidId]: log})),
    });
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <svg width="32" height="30" viewBox="-20 -28 46 36" aria-hidden="true">
            <Wren x={0} y={4} />
          </svg>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Wrenling
          </Heading>
          <SegmentedControl
            label="Child"
            value={kidId}
            onChange={value => {
              setKidId(value as KidId);
              setNight(null);
              hush();
            }}
            xstyle={s.switcher}>
            <SegmentedControlItem value="maya" label="Maya" xstyle={s.segment} />
            <SegmentedControlItem value="theo" label="Theo" xstyle={s.segment} />
          </SegmentedControl>
        </header>

        <main {...stylex.props(shell.scroll)}>
          <Garden
            key={kidId}
            nights={nights}
            share={read / kid.goal}
            isLogged={log !== undefined}
            picked={night}
            onPick={setNight}
          />
          <section aria-live="polite" {...stylex.props(s.goal)}>
            <Heading level={2} xstyle={shell.title}>
              {night !== null
                ? nights[night] > 0
                  ? \`\${nights[night]} minutes\`
                  : 'No reading'
                : left > 0
                  ? \`\${left} minutes to a full moon\`
                  : 'The moon is full'}
            </Heading>
            <p {...stylex.props(shell.body, s.goalNote)}>
              {night !== null
                ? \`\${NIGHTS[night]}, \${dateOf(night)}\${night === TONIGHT ? ', tonight' : ''}\`
                : \`\${kid.name} has read \${left < 0 ? \`\${read} minutes this week, past the goal of \${kid.goal}\` : \`\${read} of \${kid.goal} minutes this week\`}\${streak > 1 ? \`, \${streak} nights in a row\` : ''}.\`}
            </p>
          </section>
          <Shelf books={books} picked={book.id} onPick={id => setChosen(all => ({...all, [kidId]: id}))} />
          <div {...stylex.props(s.tonight)}>
            <p {...stylex.props(shell.strong)}>{book.title}</p>
            <p {...stylex.props(shell.note, shell.num)}>
              {book.page >= book.pages
                ? \`Finished! That makes \${kid.finished + 1} this summer.\`
                : \`Page \${book.page} of \${book.pages}\`}
            </p>
          </div>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Notice note={note} onClose={hush} />
          <Button
            label={log ? \`\${kid.name} read \${log.minutes} minutes tonight\` : \`Log \${kid.name}'s reading\`}
            variant={log ? 'secondary' : 'primary'}
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              hush();
              setMinutes(log ? log.minutes : Math.max(5, Math.min(20, left)));
              setIsLogging(true);
            }}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isLogging}
        onOpenChange={setIsLogging}
        label="Log tonight's reading"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={[shell.title, s.center]}>
            How long did you read?
          </Heading>
          <div {...stylex.props(s.dialRow)}>
            <IconButton
              label="5 minutes less"
              variant="secondary"
              icon={<Icon icon={MinusIcon} size="md" />}
              isDisabled={minutes <= 5}
              onClick={() => setMinutes(minutes - 5)}
              xstyle={shell.round}
            />
            <Dial minutes={minutes} onChange={setMinutes} />
            <IconButton
              label="5 minutes more"
              variant="secondary"
              icon={<Icon icon={PlusIcon} size="md" />}
              isDisabled={minutes >= 60}
              onClick={() => setMinutes(minutes + 5)}
              xstyle={shell.round}
            />
          </div>
          <p aria-live="polite" {...stylex.props(shell.body, s.center)}>
            {reaches >= book.pages
              ? \`Enough to finish \${book.title}.\`
              : \`About \${reaches - from} pages of \${book.title}, up to page \${reaches}.\`}
          </p>
          <Button label={\`Log \${minutes} minutes\`} variant="primary" width="100%" xstyle={shell.cta} onClick={save} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};