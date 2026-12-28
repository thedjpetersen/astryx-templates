var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fernpad, a notes app built around one button that becomes the thing you write in.
 *
 * Frame: header | search | two columns of notes | the button, bottom right.
 *
 * Tap the button and it grows into a note; the plus turns into the check that
 * saves it, in the same corner. Hold it and four kinds of note fan out; slide to
 * one and let go. The same four kinds are in the open note, so nothing needs the
 * hold.
 *
 * Responsive contract: one 430px column at every width, full height.
 *
 * Color policy: tokens, one fern green, and four paper tints for the notes.
 *
 * Fixture policy: eight fixed notes. Recording is a made-up waveform on a timer.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  CheckIcon,
  ImageIcon,
  ListChecksIcon,
  MicIcon,
  PauseIcon,
  PinIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  SquareIcon,
  Trash2Icon,
  TypeIcon,
  XIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';

const PALETTE = {
  '--stage': 'light-dark(#F8F7F1, #12140F)',
  '--page': 'light-dark(#ECEBE1, #1B1E17)',
  '--sheet': 'light-dark(#FFFFFF, #23271E)',
  '--color-accent': 'light-dark(#2C6B3F, #8CCB8F)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0D2212)',
  '--color-accent-muted': 'light-dark(#DCEBDD, #29402C)',
  '--plain': 'light-dark(#FFFFFF, #1F221B)',
  '--moss': 'light-dark(#DDEBD3, #26351F)',
  '--butter': 'light-dark(#FBEBB4, #3B331A)',
  '--clay': 'light-dark(#F8DACB, #40291F)',
  '--sky': 'light-dark(#D6E7F0, #1F323D)',
} as CSSProperties;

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
    borderRadius: '18px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '240ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
  },
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time. A new one replaces the last. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const count = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    count.current += 1;
    setToast({id: count.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function Toast({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.tap, shell.toastAction)}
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

// ============= NOTES =============

type Kind = 'text' | 'list' | 'voice' | 'photo';
type Art = 'fern' | 'ridge' | 'shelf';

interface Note {
  id: string;
  kind: Kind;
  tint: 'plain' | 'moss' | 'butter' | 'clay' | 'sky';
  title: string;
  body?: string;
  items?: {text: string; done: boolean}[];
  seconds?: number;
  art?: Art;
  pinned?: boolean;
  isNew?: boolean;
}

const KINDS: {id: Kind; label: string; icon: LucideIcon}[] = [
  {id: 'text', label: 'Text', icon: TypeIcon},
  {id: 'list', label: 'Checklist', icon: ListChecksIcon},
  {id: 'voice', label: 'Voice', icon: MicIcon},
  {id: 'photo', label: 'Photo', icon: ImageIcon},
];
const DIAL: Kind[] = ['photo', 'voice', 'list'];

const START: Note[] = [
  {
    id: 'n1',
    kind: 'list',
    tint: 'moss',
    title: 'Saturday hike',
    pinned: true,
    items: [
      {text: 'Fill both bottles', done: true},
      {text: 'Trail map offline', done: true},
      {text: 'Call Wren about the car', done: false},
      {text: 'Snacks for five', done: false},
    ],
  },
  {id: 'n2', kind: 'photo', tint: 'plain', title: 'The fern by the back step', art: 'fern'},
  {id: 'n3', kind: 'voice', tint: 'sky', title: 'Chorus idea', seconds: 42},
  {
    id: 'n4',
    kind: 'text',
    tint: 'butter',
    title: 'Soup that worked',
    body: 'Two leeks, one potato, stock from Sunday. Blend half. Lemon at the end, more than you think.',
  },
  {
    id: 'n5',
    kind: 'text',
    tint: 'plain',
    title: 'Dad’s sizes',
    body: 'Shoes 10½, wide. Shirts large, tall. Hates collars.',
  },
  {id: 'n6', kind: 'photo', tint: 'plain', title: 'Shelf for the hallway', art: 'shelf'},
  {
    id: 'n7',
    kind: 'list',
    tint: 'clay',
    title: 'Before the landlord visits',
    items: [
      {text: 'Bleed the radiator', done: true},
      {text: 'Hide the drill', done: false},
    ],
  },
  {id: 'n8', kind: 'voice', tint: 'sky', title: 'What Ida said about owls', seconds: 17},
];

const TINTS: Note['tint'][] = ['butter', 'moss', 'clay', 'sky'];
const level = (i: number) => 0.28 + 0.72 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.61 + 0.4));
const length = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(Math.floor(seconds) % 60).padStart(2, '0')}\`;

/** About how tall a card will be, so the two columns end near each other. */
function roughHeight(note: Note): number {
  const art = {fern: 190, ridge: 138, shelf: 126};
  const lines = Math.ceil(note.title.length / 17) + (note.art ? 0 : Math.ceil((note.body ?? '').length / 21));
  return 40 + lines * 21 + (note.items?.length ?? 0) * 42 + (note.seconds != null ? 52 : 0) + (note.art ? art[note.art] : 0);
}

function intoColumns(notes: Note[]): [Note[], Note[]] {
  const columns: [Note[], Note[]] = [[], []];
  const heights = [0, 0];
  for (const note of notes) {
    const to = heights[0] <= heights[1] ? 0 : 1;
    columns[to].push(note);
    heights[to] += roughHeight(note);
  }
  return columns;
}

// ============= PICTURES =============

function Picture({art}: {art: Art}) {
  if (art === 'fern') {
    return (
      <svg viewBox="0 0 160 180" width="100%" role="img" aria-label="A fern frond" style={{display: 'block'}}>
        <rect width="160" height="180" fill="#17331F" />
        <circle cx="116" cy="44" r="62" fill="#23492C" />
        {[0, 1].map(frond => (
          <g key={frond} transform={frond === 0 ? 'translate(28 176) rotate(18)' : 'translate(112 190) rotate(-24) scale(.74)'}>
            <path d="M0 0C6-52 6-104-2-156" fill="none" stroke="#CFE8A4" strokeWidth="2.4" strokeLinecap="round" />
            {Array.from({length: 13}, (_, i) => {
              const y = -14 - i * 11;
              const size = 34 - Math.abs(i - 3.5) * 2.6;
              return (
                <g key={i} fill={i % 2 ? '#8FC46A' : '#A9D680'}>
                  <path d={\`M4 \${y}q\${size * 0.55}-15 \${size}-7q-\${size * 0.4} 13-\${size} 7Z\`} />
                  <path d={\`M4 \${y}q-\${size * 0.55}-15-\${size}-7q\${size * 0.4} 13 \${size} 7Z\`} />
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    );
  }
  if (art === 'ridge') {
    return (
      <svg viewBox="0 0 160 130" width="100%" role="img" aria-label="A ridge at dusk" style={{display: 'block'}}>
        <rect width="160" height="130" fill="#F6B98A" />
        <rect width="160" height="52" fill="#F09A7C" />
        <circle cx="112" cy="48" r="17" fill="#FFF0CF" />
        <path d="M0 78 34 46l24 22 26-34 36 42 40-20v74H0Z" fill="#8A5A78" />
        <path d="M0 96l44-22 34 20 40-26 42 30v32H0Z" fill="#523A60" />
        <path d="M0 116c40-14 90-14 160-4v18H0Z" fill="#2A2140" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 120" width="100%" role="img" aria-label="A sketch of a shelf" style={{display: 'block'}}>
      <rect width="160" height="120" fill="#E9DFC9" />
      <g fill="none" stroke="#3D372C" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M22 40h116v7H22ZM22 86h116v7H22ZM34 47v39M126 47v39" />
        <path d="M22 104h116M22 100v8M138 100v8" stroke="#C2502E" strokeWidth="1.6" />
      </g>
      <path d="M44 20h9v20h-9ZM56 14h7v26h-7Z" fill="#C2502E" />
      <path d="M67 18h10v22H67Z" fill="#456B5A" />
      <path d="M98 40c-7-9-6-20 6-20s13 11 6 20Z" fill="#E2A93B" />
      <path d="M50 86V72h24v14ZM92 86c0-16 22-16 22 0Z" fill="#456B5A" />
      <text x="80" y="116" fontSize="9" textAnchor="middle" fill="#C2502E" fontWeight="700">
        96 cm
      </text>
    </svg>
  );
}

function Wave({count, share, height}: {count: number; share: number; height: number}) {
  return (
    <svg viewBox={\`0 0 \${count * 5} \${height}\`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      {Array.from({length: count}, (_, i) => {
        const tall = level(i) * height;
        return (
          <rect
            key={i}
            x={i * 5 + 1}
            y={(height - tall) / 2}
            width="3"
            height={tall}
            rx="1.5"
            fill="var(--color-text-primary)"
            opacity={i / count < share ? 1 : 0.28}
          />
        );
      })}
    </svg>
  );
}

// ============= STYLES =============

const s = stylex.create({
  brand: {display: 'flex', alignItems: 'center', gap: '10px'},
  search: {paddingInline: '16px', paddingBlockEnd: '12px', flexShrink: 0},
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    alignItems: 'start',
    gap: '10px',
    paddingInline: '16px',
    paddingBlockEnd: '110px',
  },
  column: {display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0},
  card: {
    position: 'relative',
    borderRadius: '20px',
    overflow: 'hidden',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    transitionProperty: 'transform',
    transitionDuration: '160ms',
    transform: {default: 'none', ':active': 'scale(0.985)'},
  },
  cardNew: {
    animationName: {
      default: stylex.keyframes({
        '0%': {opacity: 0, transform: 'translateY(40px) scale(0.9)'},
        '100%': {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '420ms',
    animationTimingFunction: 'cubic-bezier(0.2, 1.2, 0.4, 1)',
  },
  open: {display: 'block', width: '100%', padding: '14px', borderRadius: '20px', outlineOffset: '-3px'},
  openPhoto: {padding: '0px'},
  cardTitle: {display: 'block', fontSize: '16px', lineHeight: '21px', fontWeight: 650, textWrap: 'pretty'},
  cardBody: {
    display: '-webkit-box',
    WebkitLineClamp: 6,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    marginBlockStart: '6px',
    fontSize: '14px',
    lineHeight: '20px',
    whiteSpace: 'pre-line',
  },
  titlePin: {paddingInlineEnd: '20px'},
  caption: {padding: '10px 14px 13px'},
  pin: {position: 'absolute', top: '15px', insetInlineEnd: '13px', color: 'var(--color-accent)', pointerEvents: 'none'},
  items: {margin: 0, padding: '0 6px 8px', listStyleType: 'none', marginBlockStart: '-6px'},
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    width: '100%',
    minHeight: '40px',
    paddingInline: '8px',
    borderRadius: '10px',
    fontSize: '14px',
    lineHeight: '18px',
  },
  box: {
    display: 'grid',
    placeItems: 'center',
    width: '20px',
    height: '20px',
    flexShrink: 0,
    borderRadius: '6px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: 'var(--color-text-secondary)',
    color: 'var(--color-on-accent)',
  },
  boxOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  struck: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  voice: {display: 'flex', alignItems: 'center', gap: '8px', padding: '0 14px 12px 8px', marginBlockStart: '-4px'},
  play: {
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    flexShrink: 0,
    borderRadius: '22px',
    color: 'var(--color-text-primary)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  none: {paddingInline: '20px', paddingBlockStart: '48px', textAlign: 'center'},

  scrim: {
    position: 'absolute',
    inset: 0,
    zIndex: 20,
    width: '100%',
    height: '100%',
    cursor: 'default',
    opacity: 0,
    pointerEvents: 'none',
    backgroundColor: 'rgba(16, 22, 12, 0.42)',
    transitionProperty: 'opacity',
    transitionDuration: '260ms',
  },
  scrimOn: {opacity: 1, pointerEvents: 'auto'},

  // The button and the note are one box. Only what shows of it changes.
  float: {
    position: 'absolute',
    insetInline: '12px',
    bottom: '12px',
    zIndex: 30,
    pointerEvents: 'none',
    filter: 'drop-shadow(0 6px 16px rgba(14, 30, 12, 0.28))',
  },
  morph: {
    position: 'relative',
    height: '404px',
    pointerEvents: 'auto',
    backgroundColor: 'var(--color-accent)',
    clipPath: 'inset(calc(100% - 72px) 8px 8px calc(100% - 72px) round 32px)',
    transitionProperty: 'clip-path, background-color',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 1.18, 0.4, 1)',
  },
  morphOpen: {backgroundColor: 'var(--sheet)', clipPath: 'inset(0px 0px 0px 0px round 28px)'},
  morphHeld: {clipPath: 'inset(calc(100% - 68px) 12px 12px calc(100% - 68px) round 28px)'},
  fab: {
    position: 'absolute',
    insetInlineEnd: '8px',
    bottom: '8px',
    display: 'grid',
    placeItems: 'center',
    width: '64px',
    height: '64px',
    borderRadius: '32px',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    touchAction: 'none',
    userSelect: 'none',
    WebkitTouchCallout: 'none',
    outlineOffset: '-6px',
    outlineColor: 'var(--color-on-accent)',
  },
  fabEmpty: {backgroundColor: 'var(--color-overlay-pressed)', color: 'var(--color-text-secondary)'},
  glyph: {
    gridArea: '1 / 1',
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  plusDial: {transform: 'rotate(135deg)'},
  plusGone: {transform: 'rotate(90deg) scale(0.4)', opacity: 0},
  checkGone: {transform: 'rotate(-60deg) scale(0.4)', opacity: 0},
  note: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    opacity: 0,
    transitionProperty: 'opacity',
    transitionDuration: '120ms',
  },
  noteOpen: {opacity: 1, transitionDuration: '220ms', transitionDelay: '110ms'},
  noteHead: {display: 'flex', alignItems: 'center', paddingInlineStart: '20px', paddingInlineEnd: '6px', paddingBlockStart: '6px'},
  field: {
    width: '100%',
    margin: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    outlineStyle: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  titleField: {height: '48px', padding: 0, fontSize: '22px', fontWeight: 700, letterSpacing: '-0.01em'},
  bodyField: {
    flexGrow: 1,
    minHeight: 0,
    resize: 'none',
    paddingInline: '20px',
    paddingBlock: '4px 12px',
    fontSize: '17px',
    lineHeight: '25px',
  },
  record: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '14px',
    paddingInline: '20px',
  },
  recordTime: {fontSize: '44px', lineHeight: '48px', fontWeight: 650, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  recordButton: {
    display: 'grid',
    placeItems: 'center',
    width: '64px',
    height: '64px',
    borderRadius: '32px',
    color: '#FFFFFF',
    backgroundColor: '#C93A2B',
  },
  photos: {
    flexGrow: 1,
    minHeight: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '10px',
    paddingInline: '20px',
    paddingBlock: '6px 16px',
  },
  photo: {
    display: 'grid',
    placeItems: 'center',
    overflow: 'hidden',
    borderRadius: '16px',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  photoOn: {boxShadow: '0 0 0 3px var(--sheet), 0 0 0 6px var(--color-accent)'},
  photoArt: {width: '180%', pointerEvents: 'none'},
  kinds: {display: 'flex', alignItems: 'center', gap: '2px', height: '80px', paddingInline: '10px 80px', flexShrink: 0},
  kind: {
    display: 'grid',
    placeItems: 'center',
    width: '48px',
    height: '48px',
    borderRadius: '16px',
    color: 'var(--color-text-secondary)',
  },
  kindOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-accent)'},
  dial: {position: 'absolute', insetInlineEnd: '8px', bottom: '84px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px'},
  mini: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    height: '56px',
    paddingInline: '20px 18px',
    borderRadius: '28px',
    pointerEvents: 'none',
    fontSize: '16px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--sheet)',
    opacity: 0,
    transform: 'translateY(56px) scale(0.5)',
    transformOrigin: 'calc(100% - 28px) 100%',
    transitionProperty: 'transform, opacity, background-color, color',
    transitionDuration: {default: '340ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.34, 1.5, 0.64, 1)',
  },
  miniOn: {opacity: 1, transform: 'none', pointerEvents: 'auto'},
  miniHot: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', transform: 'scale(1.06)'},
  detailText: {margin: 0, fontSize: '17px', lineHeight: '26px', whiteSpace: 'pre-line'},
  detailArt: {borderRadius: '18px', overflow: 'hidden', maxHeight: '320px'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
});

function Fern() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="10" fill="var(--color-accent)" />
      <path
        d="M15 25V8M15 21c-4 0-6-2-6.500-4.500M15 21c4 0 6-2 6.500-4.500M15 16c-3 0-5-1.500-5.500-3.500M15 16c3 0 5-1.500 5.500-3.500M15 11c-2 0-3-1.200-3.200-2.800M15 11c2 0 3-1.200 3.200-2.800"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ============= PAGE =============

type Mode = 'rest' | 'dial' | 'note';

const HOLD_MS = 380;
const PLACEHOLDER = {text: 'Write something', list: 'One item on each line', voice: '', photo: ''};

export default function MobileFabMorphCompose() {
  const [notes, setNotes] = useState(START);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('rest');
  const [kind, setKind] = useState<Kind>('text');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [art, setArt] = useState<Art>('ridge');
  const [seconds, setSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const [hot, setHot] = useState<Kind | null>(null);
  const [playing, setPlaying] = useState<{id: string; at: number} | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [lastOpen, setLastOpen] = useState<Note>(START[0]);
  const {toast, show, clear} = useToast();

  const fab = useRef<HTMLButtonElement | null>(null);
  const titleField = useRef<HTMLInputElement | null>(null);
  const list = useRef<HTMLElement | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasHeld = useRef(false);

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = setInterval(() => setSeconds(now => now + 0.1), 100);
    return () => clearInterval(timer);
  }, [isRecording]);

  const playingId = playing?.id;
  useEffect(() => {
    if (playingId == null) return undefined;
    const timer = setInterval(() => setPlaying(now => (now ? {...now, at: now.at + 0.1} : null)), 100);
    return () => clearInterval(timer);
  }, [playingId]);
  const playingNote = notes.find(each => each.id === playingId);
  if (playing && playingNote && playing.at >= (playingNote.seconds ?? 0)) setPlaying(null);

  const canSave =
    kind === 'voice' ? seconds >= 1 : kind === 'photo' ? true : title.trim() !== '' || body.trim() !== '';

  const openNote = (next: Kind) => {
    clear();
    setKind(next);
    setMode('note');
    setIsHeld(false);
    setHot(null);
    setIsRecording(next === 'voice');
    if (next === 'voice') setSeconds(0);
    titleField.current?.focus({preventScroll: true});
  };

  const close = () => {
    setMode('rest');
    setIsHeld(false);
    setHot(null);
    setIsRecording(false);
    fab.current?.focus({preventScroll: true});
  };

  const pickKind = (next: Kind) => {
    setKind(next);
    setIsRecording(next === 'voice' && seconds === 0);
  };

  const save = () => {
    const lines = body.split('\\n').map(line => line.trim()).filter(Boolean);
    const fallback = {text: lines[0] ?? '', list: 'Checklist', voice: 'Voice note', photo: 'Photo'}[kind];
    const isBodyTitle = kind === 'text' && title.trim() === '';
    const note: Note = {
      id: \`new-\${notes.length}-\${title.length}-\${body.length}\`,
      kind,
      tint: kind === 'photo' ? 'plain' : kind === 'voice' ? 'sky' : TINTS[notes.length % 3],
      title: title.trim() || fallback,
      isNew: true,
      ...(kind !== 'list' ? {body: isBodyTitle ? lines.slice(1).join('\\n') : body.trim()} : {}),
      ...(kind === 'list' ? {items: lines.map(text => ({text, done: false}))} : {}),
      ...(kind === 'voice' ? {seconds: Math.round(seconds)} : {}),
      ...(kind === 'photo' ? {art} : {}),
    };
    setNotes(all => [note, ...all.map(each => ({...each, isNew: false}))]);
    setQuery('');
    setTitle('');
    setBody('');
    setSeconds(0);
    close();
    list.current?.scrollTo({top: 0});
  };

  const stopHold = () => {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
    setIsHeld(false);
  };

  const kindUnder = (event: PointerEvent): Kind | null => {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-kind]');
    return (target?.getAttribute('data-kind') as Kind | null) ?? null;
  };

  const onFabDown = (event: PointerEvent<HTMLButtonElement>) => {
    wasHeld.current = false;
    if (mode !== 'rest') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsHeld(true);
    hold.current = setTimeout(() => {
      wasHeld.current = true;
      setIsHeld(false);
      setMode('dial');
    }, HOLD_MS);
  };
  const onFabMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (wasHeld.current && mode === 'dial') setHot(kindUnder(event));
  };
  const onFabUp = (event: PointerEvent<HTMLButtonElement>) => {
    stopHold();
    if (!wasHeld.current) return;
    const picked = kindUnder(event);
    if (picked) openNote(picked);
  };
  const onFabClick = () => {
    if (wasHeld.current) {
      wasHeld.current = false;
      return;
    }
    if (mode === 'rest') openNote('text');
    else if (mode === 'dial') close();
    else if (canSave) save();
  };
  const onFabKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowUp' && mode === 'rest') {
      event.preventDefault();
      setMode('dial');
    }
  };

  const update = (id: string, change: Partial<Note>) =>
    setNotes(all => all.map(each => (each.id === id ? {...each, ...change} : each)));

  const toggleItem = (note: Note, index: number) =>
    update(note.id, {items: note.items?.map((item, i) => (i === index ? {...item, done: !item.done} : item))});

  const words = query.trim().toLowerCase();
  const shown = notes
    .filter(note =>
      \`\${note.title} \${note.body ?? ''} \${note.items?.map(item => item.text).join(' ') ?? ''}\`.toLowerCase().includes(words),
    )
    .sort((a, b) => Number(b.isNew ?? false) - Number(a.isNew ?? false) || Number(b.pinned ?? false) - Number(a.pinned ?? false));
  const [left, right] = intoColumns(shown);
  const open = notes.find(each => each.id === openId) ?? lastOpen;
  const isOpen = mode === 'note';

  const renderNote = (note: Note) => (
    <article
      key={note.id}
      {...stylex.props(s.card, note.isNew === true && s.cardNew)}
      style={{backgroundColor: \`var(--\${note.tint})\`}}>
      <button
        type="button"
        {...stylex.props(shell.tap, s.open, note.kind === 'photo' && s.openPhoto)}
        onClick={() => {
          setLastOpen(note);
          setOpenId(note.id);
        }}>
        {note.art && <Picture art={note.art} />}
        <span {...stylex.props(s.cardTitle, note.kind === 'photo' && s.caption, note.pinned === true && s.titlePin)}>
          {note.title}
        </span>
        {note.body && <span {...stylex.props(s.cardBody)}>{note.body}</span>}
      </button>
      {note.pinned && (
        <span {...stylex.props(s.pin)}>
          <Icon icon={PinIcon} size="sm" label="Pinned" fill="currentColor" />
        </span>
      )}
      {note.items && (
        <ul {...stylex.props(s.items)}>
          {note.items.map((item, i) => (
            <li key={i}>
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                {...stylex.props(shell.tap, s.item)}
                onClick={() => toggleItem(note, i)}>
                <span {...stylex.props(s.box, item.done && s.boxOn)}>
                  {item.done && <Icon icon={CheckIcon} size="xsm" strokeWidth={3.5} />}
                </span>
                <span {...stylex.props(item.done && s.struck)}>{item.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {note.seconds != null && (
        <div {...stylex.props(s.voice)}>
          <button
            type="button"
            aria-label={playing?.id === note.id ? \`Pause \${note.title}\` : \`Play \${note.title}\`}
            {...stylex.props(shell.tap, s.play)}
            onClick={() => setPlaying(playing?.id === note.id ? null : {id: note.id, at: 0})}>
            <Icon icon={playing?.id === note.id ? PauseIcon : PlayIcon} size="md" fill="currentColor" />
          </button>
          <div {...stylex.props(shell.grow)}>
            <Wave count={16} height={26} share={playing?.id === note.id ? playing.at / note.seconds : 1} />
          </div>
          <span {...stylex.props(shell.note)}>
            {length(playing?.id === note.id ? note.seconds - playing.at : note.seconds)}
          </span>
        </div>
      )}
    </article>
  );

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div
        {...stylex.props(shell.phone)}
        onKeyDown={event => {
          if (event.key === 'Escape' && mode !== 'rest') close();
        }}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow, s.brand)}>
            <Fern />
            <Heading level={1} xstyle={shell.title}>
              Fernpad
            </Heading>
          </div>
          <span {...stylex.props(shell.note)} style={{paddingInlineEnd: 10}}>
            {notes.length} notes
          </span>
        </header>
        <div {...stylex.props(s.search)}>
          <TextInput
            label="Search notes"
            isLabelHidden
            placeholder="Search"
            size="lg"
            hasClear
            startIcon={<Icon icon={SearchIcon} size="sm" />}
            value={query}
            onChange={(next: string) => setQuery(next)}
            controlStyle={{height: 44, borderRadius: 14}}
          />
        </div>

        <main ref={list} {...stylex.props(shell.scroll)} inert={mode !== 'rest'}>
          {shown.length > 0 ? (
            <div {...stylex.props(s.columns)}>
              <div {...stylex.props(s.column)}>{left.map(renderNote)}</div>
              <div {...stylex.props(s.column)}>{right.map(renderNote)}</div>
            </div>
          ) : (
            <p {...stylex.props(shell.note, s.none)}>No notes match “{query}”.</p>
          )}
        </main>

        <button
          type="button"
          aria-label="Close"
          tabIndex={-1}
          {...stylex.props(shell.tap, s.scrim, mode !== 'rest' && s.scrimOn)}
          onClick={close}
        />

        <div {...stylex.props(s.float)}>
          <div {...stylex.props(s.dial)} inert={mode !== 'dial'}>
            {DIAL.map((id, i) => {
              const each = KINDS.find(item => item.id === id)!;
              return (
                <button
                  key={id}
                  type="button"
                  data-kind={id}
                  {...stylex.props(shell.tap, s.mini, mode === 'dial' && s.miniOn, hot === id && s.miniHot)}
                  style={{transitionDelay: hot ? '0ms' : \`\${(mode === 'dial' ? DIAL.length - 1 - i : i) * 45}ms\`}}
                  onClick={() => openNote(id)}>
                  {each.label}
                  <Icon icon={each.icon} size="md" />
                </button>
              );
            })}
          </div>

          <div {...stylex.props(s.morph, isHeld && s.morphHeld, isOpen && s.morphOpen)}>
            <div role="dialog" aria-label="New note" inert={!isOpen} {...stylex.props(s.note, isOpen && s.noteOpen)}>
              <div {...stylex.props(s.noteHead)}>
                <input
                  ref={titleField}
                  aria-label="Title"
                  placeholder="Title"
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  {...stylex.props(s.field, s.titleField)}
                />
                <IconButton
                  label="Close, keep the draft"
                  variant="ghost"
                  icon={<Icon icon={XIcon} size="md" />}
                  xstyle={shell.round}
                  onClick={close}
                />
              </div>
              {(kind === 'text' || kind === 'list') && (
                <textarea
                  aria-label={kind === 'list' ? 'Items, one on each line' : 'Note'}
                  placeholder={PLACEHOLDER[kind]}
                  value={body}
                  onChange={event => setBody(event.target.value)}
                  {...stylex.props(s.field, s.bodyField)}
                />
              )}
              {kind === 'voice' && (
                <div {...stylex.props(s.record)}>
                  <span {...stylex.props(s.recordTime)}>{length(seconds)}</span>
                  <Wave count={44} height={52} share={Math.min(1, seconds / 12)} />
                  <button
                    type="button"
                    aria-label={isRecording ? 'Stop recording' : 'Record'}
                    {...stylex.props(shell.tap, s.recordButton)}
                    onClick={() => setIsRecording(!isRecording)}>
                    <Icon icon={isRecording ? SquareIcon : MicIcon} size="lg" fill={isRecording ? 'currentColor' : 'none'} />
                  </button>
                </div>
              )}
              {kind === 'photo' && (
                <div role="group" aria-label="Recent photos" {...stylex.props(s.photos)}>
                  {(['ridge', 'fern', 'shelf'] as Art[]).map(each => (
                    <button
                      key={each}
                      type="button"
                      aria-pressed={each === art}
                      {...stylex.props(shell.tap, s.photo, each === art && s.photoOn)}
                      onClick={() => setArt(each)}>
                      <span {...stylex.props(s.photoArt)} style={{width: each === 'fern' ? '240%' : '320%'}}>
                        <Picture art={each} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div role="group" aria-label="Kind of note" {...stylex.props(s.kinds)}>
                {KINDS.map(each => (
                  <button
                    key={each.id}
                    type="button"
                    aria-label={each.label}
                    aria-pressed={each.id === kind}
                    {...stylex.props(shell.tap, s.kind, each.id === kind && s.kindOn)}
                    onClick={() => pickKind(each.id)}>
                    <Icon icon={each.icon} size="md" />
                  </button>
                ))}
              </div>
            </div>
            <button
              ref={fab}
              type="button"
              aria-label={isOpen ? 'Save note' : mode === 'dial' ? 'Close' : 'New note. Hold for more kinds'}
              aria-disabled={isOpen && !canSave}
              {...stylex.props(shell.tap, s.fab, isOpen && !canSave && s.fabEmpty)}
              onPointerDown={onFabDown}
              onPointerMove={onFabMove}
              onPointerUp={onFabUp}
              onPointerCancel={stopHold}
              onContextMenu={event => event.preventDefault()}
              onKeyDown={onFabKey}
              onClick={onFabClick}>
              <span {...stylex.props(s.glyph, mode === 'dial' && s.plusDial, isOpen && s.plusGone)}>
                <PlusIcon size={30} strokeWidth={2.4} style={{display: 'block'}} />
              </span>
              <span {...stylex.props(s.glyph, !isOpen && s.checkGone)}>
                <CheckIcon size={30} strokeWidth={2.6} style={{display: 'block'}} />
              </span>
            </button>
          </div>
        </div>
        <Toast toast={toast} bottom={94} onClear={clear} />
      </div>

      <BottomSheet
        isOpen={openId != null}
        onOpenChange={next => !next && setOpenId(null)}
        label={open.title}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            {open.title}
          </Heading>
          {open.art && (
            <div {...stylex.props(s.detailArt)}>
              <Picture art={open.art} />
            </div>
          )}
          {open.body && <p {...stylex.props(s.detailText)}>{open.body}</p>}
          {open.seconds != null && <Wave count={60} height={56} share={1} />}
          {open.items && (
            <p {...stylex.props(shell.body)}>
              {open.items.filter(item => item.done).length} of {open.items.length} done.{' '}
              {open.items.find(item => !item.done) && \`Next: \${open.items.find(item => !item.done)?.text}\`}
            </p>
          )}
          <div {...stylex.props(s.pair)}>
            <Button
              label="Delete"
              variant="secondary"
              width="100%"
              icon={<Icon icon={Trash2Icon} size="sm" />}
              xstyle={shell.cta}
              onClick={() => {
                const before = notes;
                setNotes(all => all.filter(each => each.id !== open.id));
                setOpenId(null);
                show(\`Deleted \${open.title}\`, () => setNotes(before));
              }}
            />
            <Button
              label={open.pinned ? 'Unpin' : 'Pin to top'}
              variant="primary"
              width="100%"
              icon={<Icon icon={PinIcon} size="sm" />}
              xstyle={shell.cta}
              onClick={() => {
                update(open.id, {pinned: !open.pinned});
                setLastOpen({...open, pinned: !open.pinned});
                setOpenId(null);
              }}
            />
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};