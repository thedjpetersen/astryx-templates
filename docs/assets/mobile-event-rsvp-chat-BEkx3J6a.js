var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kindling — Event RSVP Chat. The group chat is the event page, and every yes feeds the fire.
 *
 * Frame: night-beach header where the fire and the circle around it grow with
 *   each yes · chat with a live RSVP card and time poll · composer · plan sheet.
 * Responsive contract: the header scene scales with the column, bubbles cap at
 *   78% of it; from 480px up the column stays 430px wide and centered.
 * Container policy: the scene is a dark picture in both schemes; chat bubbles and
 *   the sheet use Astryx surface tokens.
 * Fixture policy: eight fixed friends and one fixed thread. The fire, the count,
 *   the RSVP card and the plan sheet all read one RSVP map.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArrowUpIcon, CalendarIcon, CheckIcon, ChevronRightIcon, FlameIcon, HandCoinsIcon, MapPinIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--brand': 'light-dark(#A84300, #FFAE66)',
  '--ring': 'light-dark(#A84300, #FFAE66)',
  '--mine': 'light-dark(#A84300, #8A3A06)',
  '--heat': 'light-dark(#F08A24, #E27A1C)',
  '--color-accent': 'light-dark(#A84300, #FFAE66)',
  '--color-on-accent': 'light-dark(#FFFFFF, #341500)',
  '--color-accent-muted': 'light-dark(rgba(168,67,0,0.12), rgba(255,174,102,0.18))',
  '--stage': 'color-mix(in srgb, #F08A24 3%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, #F08A24 9%, var(--color-background-body))',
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

type FriendId = 'you' | 'maya' | 'jordan' | 'sam' | 'priya' | 'leo' | 'tess' | 'noah';
type Rsvp = 'in' | 'maybe' | 'out' | 'none';

interface Friend {
  id: FriendId;
  name: string;
  skin: string;
  hair: string;
  shirt: string;
  isLong: boolean;
}

const FRIENDS: Friend[] = [
  {id: 'you', name: 'You', skin: '#D8A077', hair: '#3A2116', shirt: '#F2C14E', isLong: false},
  {id: 'maya', name: 'Maya', skin: '#EBC19B', hair: '#1D1411', shirt: '#7E6BD9', isLong: true},
  {id: 'jordan', name: 'Jordan', skin: '#6A4029', hair: '#17100C', shirt: '#3E8FC9', isLong: false},
  {id: 'sam', name: 'Sam', skin: '#E6B793', hair: '#A8562A', shirt: '#4F9D69', isLong: false},
  {id: 'priya', name: 'Priya', skin: '#B27449', hair: '#21130E', shirt: '#D8578B', isLong: true},
  {id: 'leo', name: 'Leo', skin: '#F0CBAA', hair: '#D3A24C', shirt: '#E8694A', isLong: false},
  {id: 'tess', name: 'Tess', skin: '#5B3724', hair: '#130D0A', shirt: '#41B3A3', isLong: true},
  {id: 'noah', name: 'Noah', skin: '#E2B58A', hair: '#1A1210', shirt: '#93A84A', isLong: false},
];
const BY_ID = Object.fromEntries(FRIENDS.map(f => [f.id, f])) as Record<FriendId, Friend>;
const NEEDED = 6;

const START: Record<FriendId, Rsvp> = {
  you: 'none',
  maya: 'in',
  jordan: 'in',
  sam: 'in',
  priya: 'maybe',
  leo: 'none',
  tess: 'out',
  noah: 'none',
};

const SLOTS = [
  {id: 'fri7', day: 'Friday', time: '7 PM', votes: 2},
  {id: 'sat5', day: 'Saturday', time: '5 PM', votes: 2},
  {id: 'sat8', day: 'Saturday', time: '8 PM', votes: 4},
  {id: 'sun2', day: 'Sunday', time: '2 PM', votes: 1},
];

interface Message {
  id: string;
  from: FriendId | null;
  text: string;
  card?: 'rsvp' | 'poll';
}

const THREAD: Message[] = [
  {id: 'm1', from: null, text: 'Maya started Bonfire night'},
  {id: 'm2', from: 'maya', text: 'ok WHO is actually coming this time'},
  {id: 'm3', from: 'jordan', text: 'in if we do saturday'},
  {id: 'm4', from: 'tess', text: 'out, I’m at a wedding'},
  {id: 'm5', from: 'sam', text: 'sat works, I can bring the cooler'},
  {id: 'm6', from: 'maya', text: 'When works?', card: 'poll'},
  {id: 'm7', from: 'jordan', text: 'sat 8 has my vote, tide’s out by then'},
  {id: 'm8', from: 'priya', text: 'maybe! depends if my shift ends by 6'},
  {id: 'm9', from: 'noah', text: 'I claim marshmallows if I come'},
  {id: 'm10', from: 'maya', text: 'Lock it in. Are you coming?', card: 'rsvp'},
];

const CHOICES: {id: Rsvp; label: string}[] = [
  {id: 'in', label: 'I’m in'},
  {id: 'maybe', label: 'Maybe'},
  {id: 'out', label: 'Can’t'},
];

// ---------------------------------------------------------------------------
// FACES — small drawn heads, shared by the chat, the sheet and the fire circle.
// ---------------------------------------------------------------------------

function Face({friend, size}: {friend: Friend; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{display: 'block', flexShrink: 0, borderRadius: '50%'}}>
      <rect width="40" height="40" fill={friend.shirt} opacity="0.32" />
      {friend.isLong && <path d="M8 34V18c0-8 5-12 12-12s12 4 12 12v16Z" fill={friend.hair} />}
      <path d="M5 42c1-9 7-12 15-12s14 3 15 12Z" fill={friend.shirt} />
      <rect x="17" y="25" width="6" height="7" fill={friend.skin} />
      <rect x="12.5" y="10" width="15" height="18" rx="7.5" fill={friend.skin} />
      <path d="M11.5 18c-1-8 3-11.5 9-11.5 5.5 0 9 3.5 8 11.5-2-4-4-5-9-5-4 0-6 1-8 5Z" fill={friend.hair} />
      <circle cx="17" cy="19.5" r="1.1" fill="#1B1412" />
      <circle cx="23" cy="19.5" r="1.1" fill="#1B1412" />
      <path d="M17.5 23.500c1.5 1.5 3.5 1.5 5 0" fill="none" stroke="#1B1412" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// FIRE — six seats; every yes sits someone down and adds to the flames.
// ---------------------------------------------------------------------------

const SEATS = [
  {x: 122, y: 146},
  {x: 268, y: 146},
  {x: 72, y: 156},
  {x: 318, y: 156},
  {x: 24, y: 168},
  {x: 366, y: 168},
];

/** Evenly spread stars, with the title's corner left clear. */
const STARS = Array.from({length: 48}, (_, i) => ({
  x: ((i * 0.7548777) % 1) * 390,
  y: ((i * 0.5698403) % 1) * 104,
})).filter(s => s.x > 190 || s.y > 62);

const fire = stylex.create({
  frame: {position: 'relative', flexShrink: 0, backgroundColor: '#0E1430', color: '#FFFFFF', '--ring': '#FFFFFF'},
  svg: {display: 'block', width: '100%', height: 'auto'},
  grow: {
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '700ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  flicker: {
    transformBox: 'fill-box',
    transformOrigin: '50% 100%',
    animationName: {
      default: stylex.keyframes({
        '0%, 100%': {transform: 'scale(1, 1)'},
        '35%': {transform: 'scale(0.95, 1.06)'},
        '70%': {transform: 'scale(1.04, 0.95)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '1700ms',
    animationIterationCount: 'infinite',
  },
  slow: {animationDuration: '2300ms'},
  sit: {
    animationName: {
      default: stylex.keyframes({from: {opacity: 0, transform: 'translateY(14px)'}, to: {opacity: 1, transform: 'none'}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '480ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  top: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: '14px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '10px',
  },
  title: {margin: 0, fontSize: '23px', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2, color: '#FFFFFF'},
  sub: {fontSize: '14px', color: 'rgba(255,255,255,0.84)'},
  plan: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    height: '44px',
    paddingInlineStart: '14px',
    paddingInlineEnd: '8px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: {
      default: 'rgba(255,255,255,0.16)',
      '@media (hover: hover)': {default: 'rgba(255,255,255,0.16)', ':hover': 'rgba(255,255,255,0.26)'},
    },
  },
  count: {
    position: 'absolute',
    insetInline: 0,
    bottom: '10px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
});

function Sitter({friend, isLeft}: {friend: Friend; isLeft: boolean}) {
  return (
    <g transform={isLeft ? undefined : 'scale(-1 1)'}>
      <rect x="-17" y="4" width="34" height="9" rx="4.5" fill="#4A2E1F" />
      <path d="M-10 5c0-14 3-22 11-22s11 8 11 22Z" fill={friend.shirt} />
      <path d="M2 0h14c4 0 6 2 6 6v7h-6V7H2Z" fill="#2C3354" />
      {friend.isLong && <path d="M-10-16v-14c0-8 4-12 11-12s10 4 10 12h-6l-4 14Z" fill={friend.hair} />}
      <circle cx="2" cy="-28" r="10" fill={friend.skin} />
      <path d="M-9-28c-2-9 3-14 11-14 7 0 11 4 10 10-7 1-12-2-14-3 0 4-3 6-7 7Z" fill={friend.hair} />
      <path d="M8-36c4 3 5 10 2 15l-3-2c2-4 2-8 1-13Z" fill="#FFB45E" opacity="0.7" />
    </g>
  );
}

function FireScene({order, isBooked}: {order: FriendId[]; isBooked: boolean}) {
  const size = 0.46 + Math.min(order.length, NEEDED) * 0.1;
  return (
    <svg viewBox="0 0 390 214" role="img" aria-label={\`\${order.length} friends around the fire\`} {...stylex.props(fire.svg)}>
      <defs>
        <linearGradient id="kd-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1029" />
          <stop offset="1" stopColor="#3A2A5E" />
        </linearGradient>
        <radialGradient id="kd-glow">
          <stop offset="0" stopColor="#FFB45E" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#F2742B" stopOpacity="0.28" />
          <stop offset="1" stopColor="#F2742B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="140" fill="url(#kd-sky)" />
      <g fill="#fff">
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={i % 5 === 0 ? 1.1 : 0.6} opacity="0.7" />
        ))}
      </g>
      <rect y="112" width="390" height="24" fill="#1E2A58" />
      <path d="M40 119h50M150 124h70M280 118h60M10 129h40M310 128h50" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.22" />
      <path d="M0 136c60-8 120-4 195-4s140-4 195 4v78H0Z" fill="#5B4250" />
      <path d="M0 176c80-10 310-10 390 0v38H0Z" fill="#40303F" />
      <g transform="translate(195 158)">
        <g {...stylex.props(fire.grow)} style={{transform: \`scale(\${size})\`}}>
          <circle cy="-20" r="150" fill="url(#kd-glow)" />
        </g>
      </g>
      {SEATS.map((seat, i) => {
        const who = order[i];
        return (
          <g key={i} transform={\`translate(\${seat.x} \${seat.y})\`}>
            {who == null ? (
              <rect x="-17" y="4" width="34" height="9" rx="4.5" fill="#2C2030" stroke="#B98F7A" strokeWidth="1" strokeDasharray="3 3" />
            ) : (
              <g {...stylex.props(fire.sit)}>
                <Sitter friend={BY_ID[who]} isLeft={seat.x < 195} />
              </g>
            )}
          </g>
        );
      })}
      <g transform="translate(195 166)">
        <g {...stylex.props(fire.grow)} style={{transform: \`scale(\${size})\`}}>
          <path
            d="M0-104C10-78 40-62 40-28 40-8 24 4 0 4S-40-8-40-28C-40-48-24-54-20-74-8-68-4-86 0-104Z"
            fill="#E2541B"
            {...stylex.props(fire.flicker, fire.slow)}
          />
          <path d="M4-74C8-56 28-46 28-22 28-6 16 4 0 4S-28-6-28-22C-28-38-14-42-12-56-4-52 0-62 4-74Z" fill="#FF9A2E" {...stylex.props(fire.flicker)} />
          <path d="M0-44c4 12 15 16 15 30C15-3 9 4 0 4S-15-3-15-14c0-10 11-16 15-30Z" fill="#FFE08A" {...stylex.props(fire.flicker, fire.slow)} />
        </g>
        <path d="M-30 6 26-6l3 8-56 12ZM30 6-26-6l-3 8 56 12Z" fill="#6B4027" />
        <path d="M-30 6 26-6l1 3-56 12Z" fill="#8A5636" />
      </g>
      {isBooked && (
        <g stroke="#FFE08A" strokeWidth="2" strokeLinecap="round" opacity="0.8">
          <path d="M165 62v-5M228 48v-6M202 34v-5M180 40v-4M214 70v-4" />
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// CHAT
// ---------------------------------------------------------------------------

const chat = stylex.create({
  list: {display: 'flex', flexDirection: 'column', paddingInline: '12px', paddingBlock: '14px'},
  listToast: {paddingBottom: '78px'},
  system: {
    alignSelf: 'center',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '6px',
    fontSize: '13px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
    textAlign: 'center',
  },
  row: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', gap: '8px', alignItems: 'end', marginTop: '12px'},
  rowTight: {marginTop: '3px'},
  stack: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3px'},
  who: {paddingInlineStart: '14px', fontSize: '13px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  bubble: {
    maxWidth: '86%',
    paddingBlock: '10px',
    paddingInline: '14px',
    borderRadius: '20px',
    borderEndStartRadius: '6px',
    fontSize: '16px',
    lineHeight: 1.35,
    overflowWrap: 'anywhere',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  mine: {
    alignSelf: 'flex-end',
    maxWidth: '78%',
    marginTop: '12px',
    borderEndStartRadius: '20px',
    borderEndEndRadius: '6px',
    backgroundColor: 'var(--mine)',
    color: '#FFFFFF',
    boxShadow: 'none',
  },
  card: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '14px',
    borderRadius: '24px',
    borderEndStartRadius: '6px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border), var(--shadow-low)',
  },
  cardTitle: {fontSize: '17px', fontWeight: 700, letterSpacing: '-0.01em', marginBottom: '12px'},
  typing: {display: 'flex', gap: '5px', alignItems: 'center', height: '22px'},
  dot: {
    width: '7px',
    height: '7px',
    borderRadius: '4px',
    backgroundColor: 'var(--color-text-secondary)',
    animationName: {
      default: stylex.keyframes({'0%, 60%, 100%': {opacity: 0.3}, '30%': {opacity: 1}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '1200ms',
    animationIterationCount: 'infinite',
  },
});

const rsvpStyles = stylex.create({
  row: {display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: '8px'},
  choice: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    height: '48px',
    borderRadius: '16px',
    fontSize: '16px',
    fontWeight: 600,
    backgroundColor: 'var(--color-background-muted)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  on: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
});

function RsvpChoice({value, onChange}: {value: Rsvp; onChange: (value: Rsvp) => void}) {
  return (
    <div role="radiogroup" aria-label="Are you coming?" {...stylex.props(rsvpStyles.row)}>
      {CHOICES.map(c => {
        const isOn = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={isOn}
            {...stylex.props(shell.press, rsvpStyles.choice, isOn && rsvpStyles.on)}
            onClick={() => onChange(isOn ? 'none' : c.id)}>
            {c.id === 'in' && <Icon icon={isOn ? CheckIcon : FlameIcon} size="sm" />}
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

const poll = stylex.create({
  grid: {display: 'flex', flexDirection: 'column', gap: '6px'},
  slot: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    height: '48px',
    paddingInline: '14px',
    borderRadius: '16px',
    overflow: 'hidden',
    fontSize: '15px',
    backgroundColor: 'var(--color-background-muted)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  picked: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  heat: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    backgroundColor: 'var(--heat)',
    opacity: 0.3,
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  text: {position: 'relative', flexGrow: 1, fontWeight: 600},
  votes: {position: 'relative', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  tick: {position: 'relative', display: 'grid', color: 'var(--brand)'},
});

function TimePoll({picks, onToggle}: {picks: string[]; onToggle: (id: string) => void}) {
  return (
    <div role="group" aria-label="Pick every time that works" {...stylex.props(poll.grid)}>
      {SLOTS.map(slot => {
        const isOn = picks.includes(slot.id);
        const votes = slot.votes + (isOn ? 1 : 0);
        return (
          <button
            key={slot.id}
            type="button"
            aria-pressed={isOn}
            aria-label={\`\${slot.day} at \${slot.time}, \${votes} can make it\`}
            {...stylex.props(shell.press, poll.slot, isOn && poll.picked)}
            onClick={() => onToggle(slot.id)}>
            <span {...stylex.props(poll.heat)} style={{width: \`\${(votes / 6) * 100}%\`}} />
            <span {...stylex.props(poll.text)}>
              {slot.day}, {slot.time}
            </span>
            {isOn && (
              <span {...stylex.props(poll.tick)}>
                <Icon icon={CheckIcon} size="sm" />
              </span>
            )}
            <span {...stylex.props(poll.votes)}>{votes}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// PLAN SHEET
// ---------------------------------------------------------------------------

const sheet = stylex.create({
  head: {paddingTop: '8px', paddingBottom: '12px'},
  facts: {display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '18px', fontSize: '16px'},
  fact: {display: 'flex', alignItems: 'center', gap: '12px'},
  people: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', rowGap: '14px', paddingBlock: '18px'},
  person: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', fontSize: '14px', fontWeight: 600},
  faceOut: {opacity: 0.45, filter: 'grayscale(1)'},
  face: {marginBottom: '6px'},
  faceIn: {borderRadius: '50%', boxShadow: '0 0 0 3px var(--color-background-popover), 0 0 0 6px var(--heat)'},
  answer: {fontSize: '13px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  actions: {display: 'flex', flexDirection: 'column', gap: '8px'},
});

const ANSWER: Record<Rsvp, string> = {in: 'In', maybe: 'Maybe', out: 'Can’t', none: 'No answer'};

function PlanSheet({
  isOpen,
  onOpenChange,
  rsvp,
  onRsvp,
  nudged,
  onNudge,
  isBooked,
  onBook,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  rsvp: Record<FriendId, Rsvp>;
  onRsvp: (value: Rsvp) => void;
  nudged: boolean;
  onNudge: () => void;
  isBooked: boolean;
  onBook: () => void;
}) {
  const going = FRIENDS.filter(f => rsvp[f.id] === 'in').length;
  const short = NEEDED - going;
  return (
    <BottomSheet label="Bonfire night plan" isOpen={isOpen} onOpenChange={onOpenChange} height="hug" style={{maxWidth: 430}}>
      <div {...stylex.props(sheet.head)}>
        <Heading level={2}>The plan</Heading>
      </div>
      <div {...stylex.props(sheet.facts)}>
        <span {...stylex.props(sheet.fact)}>
          <Icon icon={CalendarIcon} size="sm" color="secondary" /> Saturday, July 11 at 8 PM
        </span>
        <span {...stylex.props(sheet.fact)}>
          <Icon icon={MapPinIcon} size="sm" color="secondary" /> Ember Beach, pit 4
        </span>
        <span {...stylex.props(sheet.fact)}>
          <Icon icon={HandCoinsIcon} size="sm" color="secondary" /> $15 each if six of you go
        </span>
      </div>
      <RsvpChoice value={rsvp.you} onChange={onRsvp} />
      <div {...stylex.props(sheet.people)}>
        {FRIENDS.map(f => (
          <div key={f.id} {...stylex.props(sheet.person)}>
            <span {...stylex.props(sheet.face, rsvp[f.id] === 'in' && sheet.faceIn, rsvp[f.id] === 'out' && sheet.faceOut)}>
              <Face friend={f} size={48} />
            </span>
            {f.name}
            <span {...stylex.props(sheet.answer)}>{ANSWER[rsvp[f.id]]}</span>
          </div>
        ))}
      </div>
      <div {...stylex.props(sheet.actions)}>
        <Button
          label={isBooked ? 'Pit 4 is yours' : short > 0 ? \`\${short} more to book the pit\` : 'Book the pit, $15 each'}
          variant="primary"
          width="100%"
          isDisabled={isBooked || short > 0}
          style={{height: 54, fontSize: 17}}
          onClick={onBook}
        />
        {!nudged && (
          <Button label="Nudge Leo and Noah" variant="secondary" width="100%" style={{height: 48}} onClick={onNudge} />
        )}
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

const composer = stylex.create({
  bar: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    paddingTop: '10px',
    paddingInline: '12px',
    paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  input: {
    flexGrow: 1,
    minWidth: 0,
    height: '46px',
    boxSizing: 'border-box',
    paddingInline: '18px',
    borderRadius: '23px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus': 'var(--color-accent)'},
    outlineStyle: 'none',
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: '16px',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  send: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '46px',
    height: '46px',
    borderRadius: '23px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
  },
  sendOff: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-disabled)', cursor: 'default'},
});

const REPLIES: {who: FriendId; text: string}[] = [
  {who: 'leo', text: 'ok flights are a no. I’m in'},
  {who: 'noah', text: 'in! marshmallows are handled'},
];

export default function MobileEventRsvpChatTemplate() {
  const [rsvp, setRsvp] = useState(START);
  const [order, setOrder] = useState<FriendId[]>(['maya', 'jordan', 'sam']);
  const [messages, setMessages] = useState(THREAD);
  const [picks, setPicks] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [isPlanOpen, setPlanOpen] = useState(false);
  const [waiting, setWaiting] = useState<number | null>(null); // which reply is being typed
  const [nudged, setNudged] = useState(false);
  const [isBooked, setBooked] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const seq = useRef(100);
  const {toast, show, clear} = useToast();

  useEffect(() => {
    const el = scrollRef.current;
    if (el != null) el.scrollTop = el.scrollHeight;
  }, [messages.length, waiting, toast]);

  const post = (from: FriendId | null, body: string) => {
    seq.current += 1;
    const id = \`n\${seq.current}\`;
    setMessages(prev => [...prev, {id, from, text: body}]);
  };

  const answer = (who: FriendId, value: Rsvp) => {
    setRsvp(prev => ({...prev, [who]: value}));
    setOrder(prev => (value === 'in' ? [...prev.filter(id => id !== who), who] : prev.filter(id => id !== who)));
  };

  // Leo and Noah each take a beat to type, then say yes.
  useEffect(() => {
    if (waiting == null) return undefined;
    const timer = setTimeout(() => {
      const reply = REPLIES[waiting];
      answer(reply.who, 'in');
      post(reply.who, reply.text);
      setWaiting(waiting + 1 < REPLIES.length ? waiting + 1 : null);
    }, 1300);
    return () => clearTimeout(timer);
  }, [waiting]);

  const reply = (value: Rsvp) => {
    const before = {rsvp, order};
    answer('you', value);
    const words: Record<Rsvp, string> = {
      in: 'You’re in. The fire just got bigger',
      maybe: 'Marked as maybe',
      out: 'Marked as can’t make it',
      none: 'Your answer is cleared',
    };
    show(words[value], () => {
      setRsvp(prev => ({...prev, you: before.rsvp.you}));
      setOrder(before.order);
    });
  };

  const send = () => {
    if (text.trim() === '') return;
    post('you', text.trim());
    setText('');
  };

  const book = () => {
    setBooked(true);
    setPlanOpen(false);
    const before = messages;
    post(null, 'Pit 4 is booked for Saturday at 8');
    show('Booked. Everyone pays $15', () => {
      setBooked(false);
      setMessages(before);
    });
  };

  const going = order.length;
  const left = NEEDED - going;
  const status = isBooked ? 'See you Saturday' : left > 0 ? \`\${going} in, \${left} more to book the pit\` : 'That’s six. Book the pit';

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <section aria-label="Bonfire night" {...stylex.props(fire.frame)}>
          <FireScene order={order} isBooked={isBooked} />
          <div {...stylex.props(fire.top)}>
            <div>
              <h1 {...stylex.props(fire.title)}>Bonfire night</h1>
              <div {...stylex.props(fire.sub)}>Saturday, July 11</div>
            </div>
            <button type="button" {...stylex.props(shell.press, fire.plan)} onClick={() => setPlanOpen(true)}>
              Plan
              <Icon icon={ChevronRightIcon} size="sm" />
            </button>
          </div>
          <div aria-live="polite" {...stylex.props(fire.count)}>
            {status}
          </div>
        </section>

        <div ref={scrollRef} {...stylex.props(shell.scroll)}>
          <div role="log" aria-label="Group chat" {...stylex.props(chat.list, toast != null && chat.listToast)}>
            {messages.map((m, i) => {
              if (m.from == null) {
                return (
                  <div key={m.id} {...stylex.props(chat.system)}>
                    <Icon icon={FlameIcon} size="xsm" />
                    {m.text}
                  </div>
                );
              }
              if (m.from === 'you') {
                return (
                  <div key={m.id} {...stylex.props(chat.bubble, chat.mine)}>
                    {m.text}
                  </div>
                );
              }
              const friend = BY_ID[m.from];
              const isRun = messages[i - 1]?.from === m.from;
              return (
                <div key={m.id} {...stylex.props(chat.row, isRun && chat.rowTight)}>
                  <Face friend={friend} size={32} />
                  <div {...stylex.props(chat.stack)}>
                    {!isRun && <span {...stylex.props(chat.who)}>{friend.name}</span>}
                    {m.card == null ? (
                      <div {...stylex.props(chat.bubble)}>{m.text}</div>
                    ) : (
                      <div {...stylex.props(chat.card)}>
                        <div {...stylex.props(chat.cardTitle)}>{m.text}</div>
                        {m.card === 'rsvp' ? (
                          <RsvpChoice value={rsvp.you} onChange={reply} />
                        ) : (
                          <TimePoll
                            picks={picks}
                            onToggle={id => setPicks(picks.includes(id) ? picks.filter(p => p !== id) : [...picks, id])}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {waiting != null && (
              <div {...stylex.props(chat.row)}>
                <Face friend={BY_ID[REPLIES[waiting].who]} size={32} />
                <div {...stylex.props(chat.stack)}>
                  <div aria-label={\`\${BY_ID[REPLIES[waiting].who].name} is typing\`} role="img" {...stylex.props(chat.bubble)}>
                    <div {...stylex.props(chat.typing)}>
                      {[0, 180, 360].map(delay => (
                        <span key={delay} {...stylex.props(chat.dot)} style={{animationDelay: \`\${delay}ms\`}} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <ToastDock toast={toast} bottom={80} onClear={clear} />

        <form
          {...stylex.props(composer.bar)}
          onSubmit={event => {
            event.preventDefault();
            send();
          }}>
          <input
            aria-label="Message the group"
            placeholder="Message the group"
            value={text}
            onChange={event => setText(event.target.value)}
            {...stylex.props(composer.input)}
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={text.trim() === ''}
            {...stylex.props(shell.press, composer.send, text.trim() === '' && composer.sendOff)}>
            <Icon icon={ArrowUpIcon} size="md" />
          </button>
        </form>

        <PlanSheet
          isOpen={isPlanOpen}
          onOpenChange={setPlanOpen}
          rsvp={rsvp}
          onRsvp={reply}
          nudged={nudged}
          onNudge={() => {
            setNudged(true);
            setPlanOpen(false);
            post('you', 'Leo, Noah, you two in?');
            setWaiting(0);
          }}
          isBooked={isBooked}
          onBook={book}
        />
      </main>
    </div>
  );
}
`;export{e as default};