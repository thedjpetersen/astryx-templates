var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lintel — Doorbell Event Reel. A day at the front door, and a name for everyone in it.
 *
 * Frame: camera view with an eight-frame scrubber · who it is · 24-hour strip ·
 *   filtered event list. The camera stays put while the list scrolls under it.
 * Responsive contract: the camera is a 390 × 236 scene that scales with the
 *   column; from 480px up the column stays 430px wide and centered.
 * Container policy: the camera is a dark media surface in both schemes; the list
 *   uses plain rows.
 * Fixture policy: twelve fixed events on July 4. Naming one visitor renames every
 *   event they appear in, and the strip, counts and thumbnails follow.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BookmarkIcon, PauseIcon, PlayIcon, UserRoundPlusIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';

const THEME = {
  '--brand': 'light-dark(#0B6B57, #6FDDBF)',
  '--ring': 'light-dark(#0B6B57, #6FDDBF)',
  '--known': 'light-dark(#138A70, #4CC9A8)',
  '--stranger': 'light-dark(#D9641A, #FF9A4D)',
  '--motion': 'light-dark(#8593A3, #7D8794)',
  '--color-accent': 'light-dark(#0B6B57, #6FDDBF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04251D)',
  '--color-accent-muted': 'light-dark(rgba(11,107,87,0.12), rgba(111,221,191,0.18))',
  '--stage': 'color-mix(in srgb, #1B8F76 3%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, #1B8F76 9%, var(--color-background-body))',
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
// FIXTURES
// ---------------------------------------------------------------------------

type VisitorId = 'walker' | 'canvasser' | 'student' | 'priya' | 'marcus';
type Prop = 'dog' | 'clipboard' | 'backpack' | 'box' | 'dish';

interface Look {
  skin: string;
  hair: string;
  coat: string;
  legs: string;
  hat: string | null;
  prop: Prop;
}

const LOOKS: Record<VisitorId, Look> = {
  walker: {skin: '#E2B08A', hair: '#6B3A1E', coat: '#F0B429', legs: '#2E4057', hat: null, prop: 'dog'},
  canvasser: {skin: '#8A5636', hair: '#1B120E', coat: '#C94F6D', legs: '#3B3F4A', hat: '#3B3F4A', prop: 'clipboard'},
  student: {skin: '#EBC4A0', hair: '#2A1B14', coat: '#5D6FD6', legs: '#262B38', hat: null, prop: 'backpack'},
  priya: {skin: '#B9774F', hair: '#21130E', coat: '#7A4A2B', legs: '#3A2A20', hat: '#7A4A2B', prop: 'box'},
  marcus: {skin: '#6F452C', hair: '#17100C', coat: '#2F8069', legs: '#39424E', hat: null, prop: 'dish'},
};

interface DoorEvent {
  id: string;
  at: number; // seconds after midnight
  what: string;
  who: VisitorId | null;
  scene: 'visitor' | 'cat' | 'van';
}

const at = (h: number, m: number) => h * 3600 + m * 60;
const EVENTS: DoorEvent[] = [
  {id: 'e12', at: at(17, 41), what: 'Waited, then left', who: 'student', scene: 'visitor'},
  {id: 'e11', at: at(17, 5), what: 'Rang the bell', who: 'marcus', scene: 'visitor'},
  {id: 'e10', at: at(15, 52), what: 'A van pulled up', who: null, scene: 'van'},
  {id: 'e9', at: at(15, 15), what: 'Second delivery try', who: 'priya', scene: 'visitor'},
  {id: 'e8', at: at(12, 38), what: 'Came back to the door', who: 'canvasser', scene: 'visitor'},
  {id: 'e7', at: at(12, 10), what: 'Rang the bell', who: 'canvasser', scene: 'visitor'},
  {id: 'e6', at: at(11, 20), what: 'Stood at the door for a while', who: 'marcus', scene: 'visitor'},
  {id: 'e5', at: at(8, 44), what: 'A cat on the path', who: null, scene: 'cat'},
  {id: 'e4', at: at(8, 5), what: 'Left a package', who: 'priya', scene: 'visitor'},
  {id: 'e3', at: at(6, 48), what: 'Stopped on the path', who: 'walker', scene: 'visitor'},
  {id: 'e2', at: at(6, 31), what: 'Came up to the door', who: 'walker', scene: 'visitor'},
  {id: 'e1', at: at(6, 12), what: 'Walked past the gate', who: 'walker', scene: 'visitor'},
];
const STEP = 2; // seconds between frames
const FRAMES = [0, 1, 2, 3, 4, 5, 6, 7];

type Kind = 'known' | 'stranger' | 'motion';
type Filter = 'all' | Kind;
const FILTER_LABEL: Record<Filter, string> = {all: 'All', stranger: 'Strangers', known: 'Known', motion: 'Motion'};
const KIND_COLOR: Record<Kind, string> = {known: 'var(--known)', stranger: 'var(--stranger)', motion: 'var(--motion)'};

const SUGGESTIONS = ['Dog walker', 'Courier', 'Neighbor', 'Building staff'];

function clock(seconds: number, withSeconds = false): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return \`\${h % 12 === 0 ? 12 : h % 12}:\${pad(m)}\${withSeconds ? \`:\${pad(s)}\` : ''} \${h < 12 ? 'AM' : 'PM'}\`;
}

// ---------------------------------------------------------------------------
// PORCH — one parametric scene: light from the hour, pose from the frame.
// ---------------------------------------------------------------------------

function light(hour: number) {
  if (hour < 7) return {top: '#6C7FB0', low: '#F3B79C', lawn: '#4E7360', path: '#B7A79F', porch: '#6E564C', wall: '#A98F8C', lamp: true};
  if (hour >= 17) return {top: '#7E94BE', low: '#FFD08A', lawn: '#6E8748', path: '#D9BE96', porch: '#8A6144', wall: '#D0A27C', lamp: true};
  return {top: '#79B7DE', low: '#D6ECF3', lawn: '#6FA05C', path: '#D8D2C4', porch: '#93735A', wall: '#CDBBA6', lamp: false};
}

/** Walk up the path, stand at the door, turn and go. */
const POSE = [
  {x: 262, y: 128, s: 0.34},
  {x: 238, y: 138, s: 0.46},
  {x: 214, y: 156, s: 0.66},
  {x: 192, y: 186, s: 0.96},
  {x: 188, y: 192, s: 1},
  {x: 198, y: 182, s: 0.9},
  {x: 224, y: 152, s: 0.6},
  {x: 256, y: 132, s: 0.38},
];

function poseFor(event: DoorEvent, frame: number) {
  if (event.id === 'e1') return {x: 338 - frame * 38, y: 118, s: 0.44}; // along the sidewalk
  if (event.id === 'e3') return POSE[frame < 6 ? Math.min(frame, 2) : frame]; // stops halfway
  return POSE[frame];
}

function Figure({look}: {look: Look}) {
  return (
    <g>
      <ellipse cy="2" rx="30" ry="5" fill="#000" opacity="0.2" />
      {look.prop === 'dog' && (
        <g>
          <path d="M22-66C44-60 52-40 56-24" fill="none" stroke="#C94F4F" strokeWidth="2" />
          <path d="M44 0v-16c0-6 4-10 10-10h18l6-9 7 3-2 5h8c0 7-4 10-10 10v17h-6v-13H57V0Z" fill="#8C5A34" />
          <path d="M44-18c-7-2-9-9-7-15l4 1c0 5 2 8 7 9Z" fill="#8C5A34" />
          <path d="M78-35l5 2-1 8-6-2Z" fill="#5F3A1F" />
        </g>
      )}
      <path d="M-15-52H15L13 0H3L0-34-3 0h-10Z" fill={look.legs} />
      {look.prop === 'backpack' && <rect x="-24" y="-106" width="48" height="46" rx="12" fill="#2B3350" />}
      <path d="M-20-94c2-9 9-13 20-13s18 4 20 13l3 46c-14 5-32 5-46 0Z" fill={look.coat} />
      <path d="M-20-92c-6 10-9 26-8 40l7 1 5-30ZM20-92c6 10 9 26 8 40l-7 1-5-30Z" fill={look.coat} />
      <path d="M-20-92c-6 10-9 26-8 40l7 1 5-30ZM20-92c6 10 9 26 8 40l-7 1-5-30Z" fill="#000" opacity="0.14" />
      <rect x="-6" y="-114" width="12" height="12" fill={look.skin} />
      <rect x="-13" y="-140" width="26" height="30" rx="12" fill={look.skin} />
      <path d="M-14-124c-3-14 4-22 14-22s17 8 14 22c-3-7-7-10-14-10s-11 3-14 10Z" fill={look.hair} />
      {look.hat != null && <path d="M-15-130c0-12 6-18 15-18s15 6 15 18h8v4h-38Z" fill={look.hat} />}
      <circle cx="-5" cy="-123" r="1.6" fill="#1B1412" />
      <circle cx="5" cy="-123" r="1.6" fill="#1B1412" />
      {look.prop === 'box' && (
        <g>
          <rect x="-24" y="-80" width="48" height="34" rx="2" fill="#D3A266" />
          <rect x="-5" y="-80" width="10" height="34" fill="#F0D2A0" />
        </g>
      )}
      {look.prop === 'clipboard' && (
        <g>
          <rect x="-13" y="-84" width="26" height="34" rx="3" fill="#8C5A34" />
          <rect x="-10" y="-79" width="20" height="26" fill="#FFFFFF" />
          <path d="M-7-73H7M-7-67H7M-7-61H3" stroke="#9AA5B1" strokeWidth="2" />
        </g>
      )}
      {look.prop === 'dish' && (
        <g>
          <path d="M-24-66h48l-5 14h-38Z" fill="#F3EFE6" />
          <path d="M-20-66c4-9 36-9 40 0Z" fill="#E08A3C" />
        </g>
      )}
      {look.prop === 'backpack' && <path d="M-12-104v32M12-104v32" stroke="#2B3350" strokeWidth="5" />}
    </g>
  );
}

function Porch({event, frame}: {event: DoorEvent; frame: number}) {
  const hour = Math.floor(event.at / 3600);
  const l = light(hour);
  const uid = \`\${event.id}-\${hour}\`;
  const pose = poseFor(event, frame);
  return (
    <svg viewBox="0 0 390 236" preserveAspectRatio="xMidYMid slice" aria-hidden style={{display: 'block', width: '100%', height: '100%'}}>
      <defs>
        <linearGradient id={\`sky-\${uid}\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={l.top} />
          <stop offset="1" stopColor={l.low} />
        </linearGradient>
      </defs>
      <rect width="390" height="110" fill={\`url(#sky-\${uid})\`} />
      <g fill={l.wall}>
        <path d="M60 104V64l34-24 34 24v40ZM152 104V74h64v30Z" />
        <path d="M300 104V58l30-20 32 20v46Z" />
      </g>
      <g fill="#000" opacity="0.18">
        <path d="M52 66 94 36l42 30h-10L94 45 62 66ZM146 76l10-14h56l10 14ZM292 60l38-26 40 26h-10l-30-19-28 19Z" />
      </g>
      <g fill={l.lamp ? '#FFE3A3' : '#8FB4C7'}>
        <path d="M74 72h14v14H74ZM100 72h14v14h-14ZM166 82h12v12h-12ZM192 82h12v12h-12ZM312 66h13v14h-13ZM337 66h13v14h-13Z" />
      </g>
      <path d="M254 104V82" stroke="#5C4634" strokeWidth="5" />
      <circle cx="254" cy="66" r="25" fill={l.lawn} />
      <circle cx="238" cy="76" r="16" fill={l.lawn} />
      <rect y="102" width="390" height="14" fill="#6B7079" />
      <path d="M0 109h390" stroke="#D9DDE2" strokeWidth="1.5" strokeDasharray="14 12" opacity="0.6" />
      <rect y="116" width="390" height="120" fill={l.lawn} />
      <path d="M246 116h26c-14 26-36 54-30 82H126c20-32 88-52 120-82Z" fill={l.path} />

      {event.scene === 'van' && (
        <g transform={\`translate(\${300 - Math.min(frame, 4) * 42} 113)\`}>
          <path d="M0-34h54c10 0 14 6 18 16l12 4v14H0Z" fill="#F5F6F8" />
          <path d="M56-29c6 1 9 6 12 13H56Z" fill="#5F7F96" />
          <path d="M0-16h50" stroke="#D9641A" strokeWidth="5" />
          <circle cx="16" r="8" fill="#23272E" />
          <circle cx="66" r="8" fill="#23272E" />
        </g>
      )}
      {event.scene === 'cat' && (
        <g transform={\`translate(\${92 + frame * 26} \${184 - frame * 3}) scale(0.9)\`}>
          <path d="M-26 0v-18c0-10 8-14 18-14h18l4-12 6 6h6l5-6 3 14c0 8-5 12-11 12v18h-6V-10h-26V0Z" fill="#3A3F49" />
          <path d="M-24-22c-14-2-16-16-10-26l5 2c-4 8-3 16 7 18Z" fill="#3A3F49" />
          <circle cx="23" cy="-30" r="1.8" fill="#FFE07A" />
        </g>
      )}

      <path d="M0 198h390v38H0Z" fill={l.porch} />
      <path d="M0 198h390M0 216h390" stroke="#000" strokeWidth="2" opacity="0.18" />
      <path d="M118 206h136l12 20H106Z" fill="#3D4F4A" />
      <path d="M130 211h112l6 10H124Z" fill="none" stroke="#E9DCC3" strokeWidth="2" opacity="0.7" />

      {event.scene === 'visitor' && event.who != null && (
        <g transform={\`translate(\${pose.x} \${pose.y + 22}) scale(\${pose.s})\`}>
          <Figure look={LOOKS[event.who]} />
        </g>
      )}
      {event.id === 'e4' && frame > 4 && (
        <g transform="translate(164 214)">
          <rect x="-24" y="-28" width="48" height="32" rx="2" fill="#D3A266" />
          <rect x="-5" y="-28" width="10" height="32" fill="#F0D2A0" />
        </g>
      )}

      <rect width="30" height="236" fill="#F4EFE6" />
      <rect x="24" width="6" height="236" fill="#000" opacity="0.14" />
      <path d="M330 236v-20h44l-5 20Z" fill="#B5583A" />
      <path d="M352 216c-24-10-22-30-16-38 8 8 14 20 16 30 0-22 4-34 14-40 6 14 0 34-10 46 8-10 18-14 26-12-2 10-14 16-30 14Z" fill="#3E7050" />
      <path d="M0 0h390v14H0Z" fill="#F4EFE6" />
      <path d="M0 14h390" stroke="#000" strokeWidth="4" opacity="0.14" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// CAMERA — scene, clock and an eight-frame scrubber.
// ---------------------------------------------------------------------------

const cam = stylex.create({
  frame: {flexShrink: 0, backgroundColor: '#0F1417', color: '#FFFFFF', '--ring': '#FFFFFF'},
  view: {position: 'relative', aspectRatio: '390 / 236', overflow: 'hidden'},
  shade: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    height: '88px',
    backgroundImage: 'linear-gradient(180deg, rgba(8,12,14,0.72), rgba(8,12,14,0))',
  },
  top: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    height: '60px',
    paddingInlineStart: '16px',
    paddingInlineEnd: '8px',
    fontSize: '18px',
    fontWeight: 700,
  },
  grow: {flexGrow: 1},
  save: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderRadius: '22px'},
  saved: {color: '#FFD27A'},
  stamp: {
    position: 'absolute',
    insetInlineStart: '12px',
    bottom: '12px',
    height: '30px',
    lineHeight: '30px',
    paddingInline: '12px',
    borderRadius: '15px',
    fontSize: '14px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'rgba(8,12,14,0.72)',
  },
  reel: {display: 'flex', alignItems: 'center', gap: '8px', padding: '8px'},
  play: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '48px',
    height: '48px',
    borderRadius: '16px',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  strip: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'repeat(8, 1fr)',
    gap: '2px',
    flexGrow: 1,
    height: '48px',
    borderRadius: '14px',
    overflow: 'hidden',
    cursor: 'ew-resize',
    touchAction: 'none',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    outlineOffset: '2px',
  },
  cell: {overflow: 'hidden', opacity: 0.55, pointerEvents: 'none'},
  loupe: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '12.5%',
    borderRadius: '12px',
    overflow: 'hidden',
    boxShadow: 'inset 0 0 0 3px #FFFFFF',
    pointerEvents: 'none',
    transitionProperty: 'inset-inline-start',
    transitionDuration: {default: '120ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
});

function Camera({
  event,
  isSaved,
  onSave,
}: {
  event: DoorEvent;
  isSaved: boolean;
  onSave: () => void;
}) {
  const [frame, setFrame] = useState(4);
  const [isPlaying, setPlaying] = useState(false);
  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => {
      setFrame(f => {
        if (f >= 7) {
          setPlaying(false);
          return f;
        }
        return f + 1;
      });
    }, 420);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setPlaying(false);
    setFrame(Math.max(0, Math.min(7, Math.floor(((e.clientX - box.left) / box.width) * 8))));
  };
  const key = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (step === 0) return;
    e.preventDefault();
    setPlaying(false);
    setFrame(f => Math.max(0, Math.min(7, f + step)));
  };
  const time = clock(event.at + frame * STEP, true);
  return (
    <section aria-label={\`Clip: \${event.what}\`} {...stylex.props(cam.frame)}>
      <div {...stylex.props(cam.view)}>
        <Porch event={event} frame={frame} />
        <span aria-hidden {...stylex.props(cam.shade)} />
        <div {...stylex.props(cam.top)}>
          <LintelMark />
          <span {...stylex.props(cam.grow)}>Front door</span>
          <button
            type="button"
            aria-pressed={isSaved}
            aria-label="Keep this clip"
            {...stylex.props(shell.press, cam.save, isSaved && cam.saved)}
            onClick={onSave}>
            <Icon icon={BookmarkIcon} size="md" fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
        <span {...stylex.props(cam.stamp)}>{time}</span>
      </div>
      <div {...stylex.props(cam.reel)}>
        <button
          type="button"
          aria-label={isPlaying ? 'Pause' : 'Play clip'}
          {...stylex.props(shell.press, cam.play)}
          onClick={() => {
            if (!isPlaying && frame === 7) setFrame(0);
            setPlaying(!isPlaying);
          }}>
          <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" />
        </button>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Clip position"
          aria-valuemin={0}
          aria-valuemax={7}
          aria-valuenow={frame}
          aria-valuetext={time}
          {...stylex.props(cam.strip)}
          onKeyDown={key}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            scrub(e);
          }}
          onPointerMove={e => e.currentTarget.hasPointerCapture(e.pointerId) && scrub(e)}>
          {FRAMES.map(f => (
            <span key={f} {...stylex.props(cam.cell)}>
              <Porch event={event} frame={f} />
            </span>
          ))}
          <span {...stylex.props(cam.loupe)} style={{insetInlineStart: \`\${frame * 12.5}%\`}} />
        </div>
      </div>
    </section>
  );
}

function LintelMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <path d="M2 5a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v3H2Z" fill="#6FDDBF" />
      <path d="M6 11h16v14H6Z" fill="#FFFFFF" />
      <circle cx="14" cy="16.5" r="2.6" fill="#0F1417" />
      <path d="M12.8 17h2.400l1 5h-4.400Z" fill="#0F1417" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// DAY STRIP + LIST
// ---------------------------------------------------------------------------

const day = stylex.create({
  who: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexShrink: 0,
    minHeight: '72px',
    paddingInlineStart: '16px',
    paddingInlineEnd: '12px',
  },
  copy: {flexGrow: 1, minWidth: 0},
  name: {fontSize: '19px', fontWeight: 700, letterSpacing: '-0.015em', lineHeight: 1.25},
  sub: {fontSize: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strip: {display: 'block', flexShrink: 0, width: 'calc(100% - 32px)', height: 'auto', marginInline: '16px'},
  filters: {
    display: 'flex',
    flexShrink: 0,
    gap: '6px',
    paddingInline: '12px',
    paddingBlock: '10px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  filter: {
    flexGrow: 1,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    height: '44px',
    paddingInline: '8px',
    borderRadius: '14px',
    fontSize: '14px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  filterOn: {backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'none'},
  list: {paddingInline: '8px', paddingBottom: '20px'},
  row: {
    display: 'grid',
    gridTemplateColumns: '84px 1fr auto',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    padding: '8px',
    borderRadius: '20px',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  rowOn: {backgroundColor: 'var(--color-background-card)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  thumb: {height: '56px', borderRadius: '14px', overflow: 'hidden'},
  person: {display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: 600, lineHeight: 1.3},
  dot: {flexShrink: 0, width: '9px', height: '9px', borderRadius: '5px'},
  time: {alignSelf: 'start', paddingTop: '9px', fontSize: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  empty: {paddingBlock: '40px', paddingInline: '24px'},
});

function DayStrip({events, kindOf, selected}: {events: DoorEvent[]; kindOf: (e: DoorEvent) => Kind; selected: DoorEvent}) {
  const x = (seconds: number) => (seconds / 86400) * 358;
  return (
    <svg
      viewBox="0 0 358 46"
      role="img"
      aria-label={\`\${events.length} events between \${clock(events[events.length - 1].at)} and \${clock(events[0].at)}\`}
      {...stylex.props(day.strip)}>
      <rect y="4" width="358" height="22" rx="8" fill="var(--color-background-card)" />
      <rect x="0.5" y="4.5" width="357" height="21" rx="7.5" fill="none" stroke="var(--color-border)" />
      {[6, 12, 18].map(h => (
        <g key={h}>
          <path d={\`M\${x(h * 3600)} 4v22\`} stroke="var(--color-border)" />
          <text x={x(h * 3600)} y="42" textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">
            {h === 12 ? 'Noon' : h < 12 ? \`\${h} AM\` : \`\${h - 12} PM\`}
          </text>
        </g>
      ))}
      {events.map(e => {
        const isOn = e.id === selected.id;
        return (
          <rect
            key={e.id}
            x={x(e.at) - (isOn ? 3 : 2)}
            y={isOn ? 0 : 8}
            width={isOn ? 6 : 4}
            height={isOn ? 30 : 14}
            rx={isOn ? 3 : 2}
            fill={KIND_COLOR[kindOf(e)]}
          />
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// NAME SHEET
// ---------------------------------------------------------------------------

const sheet = stylex.create({
  head: {display: 'grid', gridTemplateColumns: '92px 1fr', gap: '16px', alignItems: 'center', paddingTop: '8px'},
  shot: {height: '92px', borderRadius: '22px', overflow: 'hidden'},
  options: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBlock: '18px'},
  option: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '52px',
    borderRadius: '16px',
    fontSize: '16px',
    fontWeight: 600,
    backgroundColor: 'var(--color-background-muted)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  form: {display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px', alignItems: 'end'},
});

function NameSheet({
  event,
  isOpen,
  sightings,
  onClose,
  onName,
}: {
  event: DoorEvent;
  isOpen: boolean;
  sightings: number;
  onClose: () => void;
  onName: (name: string) => void;
}) {
  const [text, setText] = useState('');
  const submit = () => {
    if (text.trim() === '') return;
    onName(text.trim());
    setText('');
  };
  return (
    <BottomSheet
      label="Who is this?"
      isOpen={isOpen}
      onOpenChange={open => !open && onClose()}
      height="hug"
      style={{maxWidth: 430}}>
      <div {...stylex.props(sheet.head)}>
        <span {...stylex.props(sheet.shot)}>
          <Porch event={event} frame={4} />
        </span>
        <div>
          <Heading level={2}>Who is this?</Heading>
          <Text type="body" color="secondary">
            {sightings === 1 ? 'Seen once today' : \`Seen \${sightings} times today. We’ll name them all.\`}
          </Text>
        </div>
      </div>
      <div {...stylex.props(sheet.options)}>
        {SUGGESTIONS.map(name => (
          <button key={name} type="button" {...stylex.props(shell.press, sheet.option)} onClick={() => onName(name)}>
            {name}
          </button>
        ))}
      </div>
      <div {...stylex.props(sheet.form)}>
        <TextInput
          label="Or use their name"
          value={text}
          onChange={setText}
          onEnter={submit}
          placeholder="Sam from next door"
          controlStyle={{height: 48}}
        />
        <Button label="Save" variant="primary" isDisabled={text.trim() === ''} style={{height: 48, minWidth: 84}} onClick={submit} />
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileDoorbellEventReelTemplate() {
  const [names, setNames] = useState<Partial<Record<VisitorId, string>>>({priya: 'Priya, courier', marcus: 'Marcus next door'});
  const [selectedId, setSelectedId] = useState('e12');
  const [filter, setFilter] = useState<Filter>('all');
  const [saved, setSaved] = useState<string[]>([]);
  const [isNaming, setNaming] = useState(false);
  const {toast, show, clear} = useToast();

  const kindOf = (e: DoorEvent): Kind => (e.who == null ? 'motion' : names[e.who] != null ? 'known' : 'stranger');
  const titleOf = (e: DoorEvent) => (e.who == null ? 'Motion' : (names[e.who] ?? 'Someone new'));
  const selected = EVENTS.find(e => e.id === selectedId) ?? EVENTS[0];
  const kind = kindOf(selected);
  const shown = EVENTS.filter(e => filter === 'all' || kindOf(e) === filter);
  const count = (f: Filter) => EVENTS.filter(e => f === 'all' || kindOf(e) === f).length;
  const sightings = EVENTS.filter(e => e.who === selected.who).length;

  const name = (label: string) => {
    if (selected.who == null) return;
    const before = names;
    setNames({...names, [selected.who]: label});
    setNaming(false);
    show(sightings === 1 ? \`Saved as \${label}\` : \`\${label} is named in \${sightings} clips\`, () => setNames(before));
  };
  const toggleSave = () => {
    const before = saved;
    const isSaved = before.includes(selected.id);
    setSaved(isSaved ? before.filter(id => id !== selected.id) : [...before, selected.id]);
    show(isSaved ? 'Clip will be deleted in 30 days' : 'Clip kept', () => setSaved(before));
  };

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <Camera key={selected.id} event={selected} isSaved={saved.includes(selected.id)} onSave={toggleSave} />
        <div {...stylex.props(day.who)}>
          <div {...stylex.props(day.copy)}>
            <div {...stylex.props(day.name)}>{titleOf(selected)}</div>
            <div {...stylex.props(day.sub)}>
              {selected.what}, {clock(selected.at)}
            </div>
          </div>
          {kind === 'stranger' && (
            <Button
              label="Name them"
              variant="primary"
              icon={<Icon icon={UserRoundPlusIcon} size="sm" />}
              style={{height: 48, flexShrink: 0}}
              onClick={() => setNaming(true)}
            />
          )}
          {kind === 'known' && (
            <Button label="Rename" variant="secondary" style={{height: 48}} onClick={() => setNaming(true)} />
          )}
        </div>
        <DayStrip events={EVENTS} kindOf={kindOf} selected={selected} />
        <div role="group" aria-label="Filter events" {...stylex.props(day.filters)}>
          {(['all', 'stranger', 'known', 'motion'] as Filter[]).map(f => {
            const isOn = f === filter;
            return (
              <button
                key={f}
                type="button"
                aria-pressed={isOn}
                {...stylex.props(shell.press, day.filter, isOn && day.filterOn)}
                onClick={() => setFilter(f)}>
                {f !== 'all' && <span {...stylex.props(day.dot)} style={{backgroundColor: KIND_COLOR[f]}} />}
                {FILTER_LABEL[f]} {count(f)}
              </button>
            );
          })}
        </div>
        <div {...stylex.props(shell.scroll)}>
          {shown.length === 0 ? (
            <div {...stylex.props(day.empty)}>
              <EmptyState title="You know everyone" description="No strangers came to the door today." />
            </div>
          ) : (
            <div {...stylex.props(day.list)}>
              {shown.map(e => {
                const isOn = e.id === selected.id;
                return (
                  <button
                    key={e.id}
                    type="button"
                    aria-pressed={isOn}
                    {...stylex.props(shell.press, day.row, isOn && day.rowOn)}
                    onClick={() => setSelectedId(e.id)}>
                    <span {...stylex.props(day.thumb)}>
                      <Porch event={e} frame={4} />
                    </span>
                    <span {...stylex.props(day.copy)}>
                      <span {...stylex.props(day.person)}>
                        <span {...stylex.props(day.dot)} style={{backgroundColor: KIND_COLOR[kindOf(e)]}} />
                        {titleOf(e)}
                      </span>
                      <div {...stylex.props(day.sub)}>{e.what}</div>
                    </span>
                    <span {...stylex.props(day.time)}>{clock(e.at)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <ToastDock toast={toast} bottom={16} onClear={clear} />
        <NameSheet
          event={selected}
          isOpen={isNaming}
          sightings={sightings}
          onClose={() => setNaming(false)}
          onName={name}
        />
      </main>
    </div>
  );
}
`;export{e as default};