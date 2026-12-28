var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Skylark, an inbox that teaches its own gestures by having you use them.
 *
 * Frame: header | a real, working inbox | the coach, one lesson at a time.
 *
 * Each lesson lights up the one row it is about and plays the move over it with a
 * ghost of a fingertip. Do the move and it happens for real: the mail is
 * archived, pinned, fetched, or packed closer together. Anyone who can't make the
 * move can have the coach do it, and each one also has an ordinary button.
 *
 * Responsive contract: one 430px column at every width, full height. The coach is
 * in the thumb zone and the inbox scrolls behind it.
 *
 * Color policy: tokens and one sky blue. Sender pictures are drawn inline.
 *
 * Fixture policy: fixed mail, fixed times. No clock is read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent, WheelEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArchiveIcon, ArrowDownIcon, PinIcon, RefreshCwIcon, RotateCcwIcon, Rows2Icon, Rows4Icon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const PALETTE = {
  '--stage': 'light-dark(#FFFFFF, #0F1419)',
  '--page': 'light-dark(#E3EDF6, #18212A)',
  '--color-accent': 'light-dark(#0E6BB8, #7CC2FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06253F)',
  '--color-accent-muted': 'light-dark(#DCECFA, #173754)',
  '--coach': 'light-dark(#0F3557, #1C3247)',
  '--coach-lit': 'light-dark(#FFD66B, #FFD66B)',
  '--archive': 'light-dark(#1C7F5B, #2F9E76)',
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

// ============= MAIL =============

interface Mail {
  id: string;
  from: string;
  subject: string;
  when: string;
  hue: string;
  isUnread?: boolean;
  isPinned?: boolean;
  isNew?: boolean;
}

const INBOX: Mail[] = [
  {id: 'deals', from: 'Crestline Deals', subject: 'Last hours for 40% off everything', when: '9:12', hue: '#D9553B', isUnread: true},
  {id: 'ada', from: 'Ada Ferreira', subject: 'Photos from the ridge walk', when: '8:47', hue: '#5B7FD6', isUnread: true},
  {id: 'field', from: 'Field & Fern', subject: 'Your order arrives Thursday', when: '8:30', hue: '#3E8E5A'},
  {id: 'owen', from: 'Owen Tate', subject: 'Can we swap Tuesday?', when: '7:58', hue: '#B0762B', isUnread: true},
  {id: 'library', from: 'Marsh Street Library', subject: 'Two holds are ready to pick up', when: 'Sat', hue: '#7A56A8'},
  {id: 'lina', from: 'Lina Park', subject: 'Re: the good kind of tomatoes', when: 'Sat', hue: '#C24A78'},
  {id: 'rail', from: 'Coastline Rail', subject: 'Receipt for your trip on July 18', when: 'Fri', hue: '#2C7F92'},
  {id: 'bank', from: 'Harbor Credit Union', subject: 'Your statement is ready', when: 'Fri', hue: '#4E5F73'},
  {id: 'choir', from: 'Eastside Choir', subject: 'Bring a friend this Wednesday', when: 'Thu', hue: '#A5532E'},
];
const FRESH: Mail = {id: 'fresh', from: 'Noor Haddad', subject: 'Made it! Landing now', when: 'Now', hue: '#12857B', isUnread: true, isNew: true};

type LessonId = 'swipe' | 'hold' | 'pull' | 'pinch';

const LESSONS: {id: LessonId; title: string; how: string; target: string | null; done: string}[] = [
  {id: 'swipe', title: 'Swipe left to archive', how: 'Slide Crestline Deals off the list.', target: 'deals', done: 'Archived'},
  {id: 'hold', title: 'Hold to pin', how: 'Press Field & Fern and keep still.', target: 'field', done: 'Pinned to the top'},
  {id: 'pull', title: 'Pull down for new mail', how: 'Drag the whole list, then let go.', target: null, done: 'One new message'},
  {id: 'pinch', title: 'Pinch to fit more in', how: 'Bring two fingers together.', target: null, done: 'More on one screen'},
];

const HOLD_MS = 520;
const PULL_AT = 72;
const SWIPE_AT = 96;

function Picture({mail, size}: {mail: Mail; size: number}) {
  const letters = mail.from
    .split(' ')
    .filter(word => word !== '&')
    .slice(0, 2)
    .map(word => word[0])
    .join('');
  const seed = mail.from.length;
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" style={{display: 'block', flexShrink: 0, borderRadius: size * 0.34}}>
      <rect width="44" height="44" fill={mail.hue} />
      <circle cx={8 + (seed % 5) * 7} cy={seed % 2 ? 4 : 42} r="19" fill="#FFFFFF" opacity="0.16" />
      <text x="22" y="27.500" textAnchor="middle" fontSize="15" fontWeight="700" fill="#FFFFFF">
        {letters}
      </text>
    </svg>
  );
}

// ============= STYLES =============

const s = stylex.create({
  brand: {display: 'flex', alignItems: 'center', gap: '10px'},
  body: {position: 'relative', flexGrow: 1, minHeight: 0, overflow: 'hidden'},
  list: {
    position: 'absolute',
    inset: 0,
    margin: 0,
    padding: 0,
    listStyleType: 'none',
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    backgroundColor: 'var(--stage)',
    userSelect: 'none',
    WebkitTouchCallout: 'none',
  },
  settle: {
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  puller: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    height: '72px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    fontSize: '14px',
    fontWeight: 600,
    color: 'var(--color-accent)',
    backgroundColor: 'var(--color-accent-muted)',
  },
  item: {
    position: 'relative',
    overflow: 'hidden',
    transitionProperty: 'height, opacity',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  dim: {opacity: 0.32},
  gone: {height: '0px', opacity: 0},
  fresh: {
    animationName: {
      default: stylex.keyframes({from: {opacity: 0, transform: 'translateY(-30px)'}, to: {opacity: 1, transform: 'none'}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '420ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  behind: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '8px',
    paddingInlineEnd: '24px',
    fontWeight: 650,
    color: '#FFFFFF',
    backgroundColor: 'var(--archive)',
  },
  face: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '13px',
    height: '100%',
    paddingInlineStart: '20px',
    paddingInlineEnd: '6px',
    backgroundColor: 'var(--stage)',
    transformOrigin: 'center',
  },
  held: {transform: 'scale(0.965)', transitionDuration: \`\${HOLD_MS}ms\`, transitionTimingFunction: 'ease-out'},
  halo: {
    position: 'absolute',
    insetInline: '3px',
    insetBlock: '3px',
    borderRadius: '18px',
    boxShadow: 'inset 0 0 0 2.500px var(--color-accent)',
    pointerEvents: 'none',
  },
  top: {display: 'flex', alignItems: 'baseline', gap: '6px'},
  from: {fontSize: '16px', lineHeight: '21px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  unread: {fontWeight: 700},
  subject: {
    display: 'block',
    fontSize: '15px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  pin: {color: 'var(--color-accent)', display: 'grid', flexShrink: 0},
  when: {fontSize: '13px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', flexShrink: 0},
  quick: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px', color: 'var(--color-text-secondary)'},
  dot: {position: 'absolute', insetInlineStart: '7px', top: 'calc(50% - 4px)', width: '8px', height: '8px', borderRadius: '4px', backgroundColor: 'var(--color-accent)'},
  ring: {position: 'absolute', zIndex: 5, width: '84px', height: '84px', marginInlineStart: '-42px', marginBlockStart: '-42px', pointerEvents: 'none', transform: 'rotate(-90deg)'},
  ringLine: {
    strokeDasharray: 226,
    animationName: stylex.keyframes({from: {strokeDashoffset: 226}, to: {strokeDashoffset: 0}}),
    animationDuration: \`\${HOLD_MS}ms\`,
    animationTimingFunction: 'linear',
    animationFillMode: 'both',
  },

  // The ghost fingertip, one loop for each lesson.
  ghost: {
    position: 'absolute',
    zIndex: 6,
    width: '54px',
    height: '54px',
    borderRadius: '27px',
    pointerEvents: 'none',
    backgroundColor: 'rgba(14, 107, 184, 0.34)',
    boxShadow: 'inset 0 0 0 2.500px var(--color-accent), 0 6px 18px rgba(0, 0, 0, 0.2)',
    animationDuration: '2400ms',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.2, 1)',
  },
  ghostSwipe: {
    insetInlineEnd: '64px',
    animationName: {
      default: stylex.keyframes({
        '0%': {opacity: 0, transform: 'scale(1.4)'},
        '16%': {opacity: 1, transform: 'scale(1)'},
        '62%': {opacity: 1, transform: 'translateX(-210px)'},
        '78%, 100%': {opacity: 0, transform: 'translateX(-230px) scale(1.3)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
  },
  ghostHold: {
    insetInlineStart: 'calc(50% - 27px)',
    animationName: {
      default: stylex.keyframes({
        '0%': {opacity: 0, transform: 'scale(1.5)'},
        '18%': {opacity: 1, transform: 'scale(1)'},
        '26%, 70%': {opacity: 1, transform: 'scale(0.82)'},
        '84%, 100%': {opacity: 0, transform: 'scale(1.5)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
  },
  ghostPull: {
    insetInlineStart: 'calc(50% - 27px)',
    top: '40px',
    animationName: {
      default: stylex.keyframes({
        '0%': {opacity: 0, transform: 'scale(1.4)'},
        '16%': {opacity: 1, transform: 'scale(1)'},
        '66%': {opacity: 1, transform: 'translateY(170px)'},
        '82%, 100%': {opacity: 0, transform: 'translateY(176px) scale(1.3)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
  },
  ghostPinchA: {
    insetInlineStart: 'calc(50% - 27px)',
    top: '34%',
    animationName: {
      default: stylex.keyframes({
        '0%': {opacity: 0, transform: 'translate(74px, -96px) scale(1.4)'},
        '18%': {opacity: 1, transform: 'translate(74px, -96px)'},
        '64%': {opacity: 1, transform: 'translate(22px, -28px)'},
        '80%, 100%': {opacity: 0, transform: 'translate(18px, -24px) scale(1.3)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transform: 'translate(60px, -70px)',
  },
  ghostPinchB: {
    insetInlineStart: 'calc(50% - 27px)',
    top: '34%',
    animationName: {
      default: stylex.keyframes({
        '0%': {opacity: 0, transform: 'translate(-74px, 96px) scale(1.4)'},
        '18%': {opacity: 1, transform: 'translate(-74px, 96px)'},
        '64%': {opacity: 1, transform: 'translate(-22px, 28px)'},
        '80%, 100%': {opacity: 0, transform: 'translate(-18px, 24px) scale(1.3)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transform: 'translate(-60px, 70px)',
  },

  coach: {
    position: 'relative',
    zIndex: 10,
    flexShrink: 0,
    marginBlockStart: '-26px',
    paddingInline: '20px',
    paddingBlockStart: '20px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    borderStartStartRadius: '28px',
    borderStartEndRadius: '28px',
    color: '#FFFFFF',
    backgroundColor: 'var(--coach)',
    boxShadow: '0 -10px 34px rgba(6, 26, 46, 0.26)',
  },
  steps: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBlockEnd: '18px'},
  step: {height: '5px', borderRadius: '3px', backgroundColor: 'rgba(255, 255, 255, 0.24)', overflow: 'hidden'},
  stepFill: {
    display: 'block',
    height: '100%',
    width: '0%',
    borderRadius: '3px',
    backgroundColor: 'var(--coach-lit)',
    transitionProperty: 'width',
    transitionDuration: '360ms',
  },
  stepDone: {width: '100%'},
  stepSkipped: {width: '100%', backgroundColor: 'rgba(255, 255, 255, 0.55)'},
  lesson: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    animationName: {
      default: stylex.keyframes({from: {opacity: 0, transform: 'translateX(36px)'}, to: {opacity: 1, transform: 'none'}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '340ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  art: {width: '68px', height: '68px', flexShrink: 0},
  coachTitle: {margin: 0, fontSize: '22px', lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.015em', textWrap: 'balance'},
  coachText: {margin: 0, fontSize: '16px', lineHeight: '22px', color: 'rgba(255, 255, 255, 0.84)'},
  coachRow: {display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '10px', marginBlockStart: '18px'},
  coachButton: {
    height: '50px',
    borderRadius: '16px',
    fontSize: '16px',
    fontWeight: 650,
    textAlign: 'center',
    color: '#FFFFFF',
    backgroundColor: {default: 'rgba(255, 255, 255, 0.14)', ':hover': 'rgba(255, 255, 255, 0.22)'},
    outlineColor: '#FFFFFF',
  },
  coachMain: {color: '#1D2A12', backgroundColor: {default: 'var(--coach-lit)', ':hover': '#FFE08E'}},
  tick: {
    strokeDasharray: 60,
    animationName: {
      default: stylex.keyframes({from: {strokeDashoffset: 60}, to: {strokeDashoffset: 0}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '420ms',
    animationTimingFunction: 'ease-out',
  },
  subjectBig: {margin: 0, fontSize: '17px', lineHeight: '25px'},
  detailHead: {display: 'flex', alignItems: 'center', gap: '14px'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
});

function Lark({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="15" r="15" fill="var(--color-accent)" />
      <path d="M5.500 16.500c5 .500 7-1.500 8.500-4.500C15.500 9 18 7 21 7.500c1.600.300 2.600 1.300 3 2.700l2.500 1.300-2.700.900c-.300 6-4.600 10-10.300 10-3.500 0-6.500-2-8-5.900Z" fill="var(--color-on-accent)" />
      <path d="M10 18c4 1.500 7.500-.500 9-4.500" fill="none" stroke="var(--color-accent)" strokeWidth="1.800" strokeLinecap="round" />
      <circle cx="21" cy="10.500" r="1.100" fill="var(--color-accent)" />
    </svg>
  );
}

/** What the hand does, as a small diagram that also works without motion. */
function Diagram({id, isDone}: {id: LessonId; isDone: boolean}) {
  return (
    <svg viewBox="0 0 68 68" aria-hidden="true" {...stylex.props(s.art)}>
      <rect width="68" height="68" rx="22" fill={isDone ? 'var(--coach-lit)' : 'rgba(255,255,255,.12)'} />
      {isDone ? (
        <path d="m20 35 10 10 19-21" fill="none" stroke="#1D2A12" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.tick)} />
      ) : (
        <g fill="none" stroke="#FFFFFF" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round">
          {id === 'swipe' && (
            <>
              <path d="M40 34H14M22 26l-8 8 8 8" stroke="var(--coach-lit)" />
              <circle cx="49" cy="34" r="8" fill="#FFFFFF" />
            </>
          )}
          {id === 'hold' && (
            <>
              <circle cx="34" cy="34" r="8" fill="#FFFFFF" />
              <path d="M34 15a19 19 0 1 1-18.400 14.500" stroke="var(--coach-lit)" />
            </>
          )}
          {id === 'pull' && (
            <>
              <circle cx="34" cy="20" r="8" fill="#FFFFFF" />
              <path d="M34 33v20M26 46l8 8 8-8" stroke="var(--coach-lit)" />
            </>
          )}
          {id === 'pinch' && (
            <>
              <circle cx="51" cy="17" r="6.500" fill="#FFFFFF" />
              <circle cx="17" cy="51" r="6.500" fill="#FFFFFF" />
              <path d="M44 24l-7 7M37 23.500V31h7.500M24 44l7-7M23.500 37H31v7.500" stroke="var(--coach-lit)" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}

// ============= PAGE =============

type Result = 'done' | 'skipped';

export default function MobileGestureCoach() {
  const [mail, setMail] = useState(INBOX);
  const [isTight, setIsTight] = useState(false);
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [isCheering, setIsCheering] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [drag, setDrag] = useState<{id: string; x: number} | null>(null);
  const [press, setPress] = useState<{id: string; x: number; y: number} | null>(null);
  const [pull, setPull] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [lastOpen, setLastOpen] = useState<Mail>(INBOX[1]);
  const {toast, show, clear} = useToast();

  const surface = useRef<HTMLElement | null>(null);
  const list = useRef<HTMLUListElement | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointers = useRef(new Map<number, {x: number; y: number}>());
  const start = useRef<{id: string | null; x: number; y: number; mode: 'none' | 'swipe' | 'pull' | 'done'}>({id: null, x: 0, y: 0, mode: 'none'});
  const spread = useRef(0);

  const lesson = LESSONS[step];
  const isFinished = lesson == null;
  const isTouching = drag != null || press != null || pull > 0;

  // After a lesson lands, hold the tick for a beat, then turn to the next one.
  useEffect(() => {
    if (!isCheering) return undefined;
    const timer = setTimeout(() => {
      setIsCheering(false);
      setStep(now => now + 1);
    }, 1100);
    return () => clearTimeout(timer);
  }, [isCheering]);

  // The browser would take a downward drag for a scroll. At the top of the list it is a pull.
  useEffect(() => {
    const element = surface.current;
    if (!element) return undefined;
    const onTouchMove = (event: TouchEvent) => {
      const isPull = event.touches[0].clientY > start.current.y && (list.current?.scrollTop ?? 0) <= 0;
      if (event.cancelable && (event.touches.length > 1 || isPull)) event.preventDefault();
    };
    element.addEventListener('touchmove', onTouchMove, {passive: false});
    return () => element.removeEventListener('touchmove', onTouchMove);
  }, []);

  const finish = (id: LessonId, text: string, undo?: () => void) => {
    if (lesson?.id === id && !isCheering) {
      setResults(all => [...all, 'done']);
      setIsCheering(true);
    } else {
      show(text, undo);
    }
  };

  const archive = (id: string) => {
    const before = mail;
    setLeaving(id);
    setDrag(null);
    setTimeout(() => {
      setMail(all => all.filter(each => each.id !== id));
      setLeaving(null);
    }, 270);
    finish('swipe', \`Archived \${mail.find(each => each.id === id)?.from}\`, () => setMail(before));
  };
  const togglePin = (id: string) => {
    const item = mail.find(each => each.id === id);
    if (!item) return;
    const change = !item.isPinned;
    setMail(all => all.map(each => (each.id === id ? {...each, isPinned: change} : each)));
    list.current?.scrollTo({top: 0});
    if (change) finish('hold', \`Pinned \${item.from}\`);
    else show(\`Unpinned \${item.from}\`);
  };
  const refresh = () => {
    const isNew = !mail.some(each => each.id === FRESH.id);
    if (isNew) setMail(all => [FRESH, ...all]);
    finish('pull', isNew ? 'One new message' : 'Nothing new');
  };
  const pack = (tight: boolean) => {
    setIsTight(tight);
    if (tight) finish('pinch', 'Closer together');
  };

  const doIt = () => {
    if (lesson.id === 'swipe') archive('deals');
    else if (lesson.id === 'hold') togglePin('field');
    else if (lesson.id === 'pull') refresh();
    else pack(true);
  };
  const skip = () => {
    setResults(all => [...all, 'skipped']);
    setStep(step + 1);
  };
  const again = () => {
    clear();
    setMail(INBOX);
    setIsTight(false);
    setResults([]);
    setStep(0);
    list.current?.scrollTo({top: 0});
  };

  const stopHold = () => {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
    setPress(null);
  };
  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const onDown = (event: PointerEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('[data-quick]')) return;
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    if (pointers.current.size === 2) {
      stopHold();
      setDrag(null);
      setPull(0);
      spread.current = distance();
      start.current.mode = 'done';
      return;
    }
    const row = (event.target as HTMLElement).closest('[data-mail]');
    const id = row?.getAttribute('data-mail') ?? null;
    start.current = {id, x: event.clientX, y: event.clientY, mode: 'none'};
    const box = event.currentTarget.getBoundingClientRect();
    if (id) {
      setPress({id, x: event.clientX - box.left, y: event.clientY - box.top});
      hold.current = setTimeout(() => {
        start.current.mode = 'done';
        setPress(null);
        togglePin(id);
      }, HOLD_MS);
    }
  };
  const onMove = (event: PointerEvent<HTMLElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    if (pointers.current.size === 2) {
      const ratio = distance() / Math.max(1, spread.current);
      if (ratio < 0.72 && !isTight) pack(true);
      if (ratio > 1.35 && isTight) pack(false);
      return;
    }
    const from = start.current;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (from.mode === 'none' && Math.hypot(dx, dy) > 9) {
      stopHold();
      event.currentTarget.setPointerCapture(event.pointerId);
      if (Math.abs(dx) > Math.abs(dy)) from.mode = 'swipe';
      else if (dy > 0 && (list.current?.scrollTop ?? 0) <= 0) from.mode = 'pull';
      else from.mode = 'done';
    }
    if (from.mode === 'swipe' && from.id) setDrag({id: from.id, x: Math.min(0, dx)});
    if (from.mode === 'pull') setPull(Math.max(0, Math.min(118, dy * 0.62)));
  };
  const onUp = (event: PointerEvent<HTMLElement>) => {
    const wasDown = pointers.current.delete(event.pointerId);
    const from = start.current;
    stopHold();
    if (!wasDown) return;
    if (from.mode === 'swipe' && drag && drag.x < -SWIPE_AT) archive(drag.id);
    if (from.mode === 'pull' && pull >= PULL_AT) refresh();
    setDrag(null);
    setPull(0);
  };
  const onWheel = (event: WheelEvent) => {
    // A pinch on a trackpad arrives as a wheel event with Control held.
    if (event.ctrlKey && event.deltaY > 0 && !isTight) pack(true);
    if (event.ctrlKey && event.deltaY < 0 && isTight) pack(false);
  };

  const sorted = [...mail].sort((a, b) => Number(b.isPinned ?? false) - Number(a.isPinned ?? false));
  const rowHeight = isTight ? 52 : 76;
  const target = !isCheering && lesson ? lesson.target : null;
  const targetIndex = sorted.findIndex(each => each.id === target);
  const ghostTop = targetIndex * rowHeight + rowHeight / 2 - 27;
  const doneCount = results.filter(each => each === 'done').length;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow, s.brand)}>
            <Lark size={32} />
            <Heading level={1} xstyle={shell.title}>
              Inbox
            </Heading>
          </div>
          <IconButton
            label={isTight ? 'Spread rows out' : 'Fit more rows'}
            variant="ghost"
            icon={<Icon icon={isTight ? Rows2Icon : Rows4Icon} size="md" />}
            xstyle={shell.round}
            onClick={() => pack(!isTight)}
          />
          <IconButton
            label="Check for mail"
            variant="ghost"
            icon={<Icon icon={RefreshCwIcon} size="md" />}
            xstyle={shell.round}
            onClick={refresh}
          />
        </header>

        <main
          {...stylex.props(s.body)}
          ref={surface}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={onWheel}
          onContextMenu={event => event.preventDefault()}>
          <div aria-hidden="true" {...stylex.props(s.puller)}>
            <span style={{display: 'grid', transform: \`rotate(\${pull >= PULL_AT ? 180 : 0}deg)\`, transition: 'transform 180ms'}}>
              <Icon icon={ArrowDownIcon} size="sm" />
            </span>
            {pull >= PULL_AT ? 'Let go' : 'Keep pulling'}
          </div>
          <ul
            ref={list}
            aria-label="Mail"
            {...stylex.props(s.list, pull === 0 && s.settle)}
            style={{
              transform: \`translateY(\${pull}px)\`,
              paddingBlockEnd: isFinished ? 20 : 40,
              touchAction: isFinished ? 'pan-y' : 'none',
            }}>
            {sorted.map(each => {
              const isTarget = each.id === target;
              const x = drag?.id === each.id ? drag.x : leaving === each.id ? -430 : 0;
              const isHeld = press?.id === each.id;
              return (
                <li
                  key={each.id}
                  data-mail={each.id}
                  {...stylex.props(
                    s.item,
                    target != null && !isTarget && s.dim,
                    each.isNew === true && s.fresh,
                    leaving === each.id && s.gone,
                  )}
                  style={leaving === each.id ? undefined : {height: rowHeight}}>
                  {x < 0 && (
                    <div aria-hidden="true" {...stylex.props(s.behind)}>
                      {x < -SWIPE_AT ? 'Let go' : 'Archive'}
                      <Icon icon={ArchiveIcon} size="md" />
                    </div>
                  )}
                  <div {...stylex.props(s.face, drag?.id !== each.id && s.settle, isHeld && s.held)} style={x < 0 ? {transform: \`translateX(\${x}px)\`} : undefined}>
                    {each.isUnread && <span {...stylex.props(s.dot)} />}
                    <Picture mail={each} size={isTight ? 34 : 46} />
                    <button
                      type="button"
                      {...stylex.props(shell.tap, shell.grow)}
                      onClick={() => {
                        if (start.current.mode !== 'none') return;
                        setLastOpen(each);
                        setOpenId(each.id);
                      }}>
                      <span {...stylex.props(s.top)}>
                        <span {...stylex.props(s.from, each.isUnread === true && s.unread)}>{each.from}</span>
                        {each.isPinned && (
                          <span {...stylex.props(s.pin)}>
                            <Icon icon={PinIcon} size="xsm" fill="currentColor" label="Pinned" />
                          </span>
                        )}
                      </span>
                      {!isTight && <span {...stylex.props(s.subject)}>{each.subject}</span>}
                    </button>
                    <span {...stylex.props(s.when)}>{each.when}</span>
                    <span data-quick>
                      <IconButton
                        label={\`Archive \${each.from}\`}
                        variant="ghost"
                        icon={<Icon icon={ArchiveIcon} size="sm" />}
                        xstyle={s.quick}
                        onClick={() => archive(each.id)}
                      />
                    </span>
                    {isTarget && <span {...stylex.props(s.halo)} />}
                  </div>
                </li>
              );
            })}
            {sorted.length === 0 && (
              <li style={{padding: 24}}>
                <p {...stylex.props(shell.body)}>All done. Pull down to check for more.</p>
              </li>
            )}
          </ul>

          {press && (
            <svg viewBox="0 0 84 84" aria-hidden="true" {...stylex.props(s.ring)} style={{left: press.x, top: press.y}}>
              <circle cx="42" cy="42" r="36" fill="none" stroke="var(--color-accent)" strokeWidth="5" strokeLinecap="round" {...stylex.props(s.ringLine)} />
            </svg>
          )}

          {lesson && !isCheering && !isTouching && (
            <>
              {lesson.id === 'swipe' && <span aria-hidden="true" {...stylex.props(s.ghost, s.ghostSwipe)} style={{top: ghostTop}} />}
              {lesson.id === 'hold' && <span aria-hidden="true" {...stylex.props(s.ghost, s.ghostHold)} style={{top: ghostTop}} />}
              {lesson.id === 'pull' && <span aria-hidden="true" {...stylex.props(s.ghost, s.ghostPull)} />}
              {lesson.id === 'pinch' && (
                <>
                  <span aria-hidden="true" {...stylex.props(s.ghost, s.ghostPinchA)} />
                  <span aria-hidden="true" {...stylex.props(s.ghost, s.ghostPinchB)} />
                </>
              )}
            </>
          )}
        </main>

        <section aria-label="Gesture lessons" aria-live="polite" {...stylex.props(s.coach)}>
          <div aria-hidden="true" {...stylex.props(s.steps)}>
            {LESSONS.map((each, i) => (
              <span key={each.id} {...stylex.props(s.step)}>
                <span {...stylex.props(s.stepFill, results[i] === 'done' && s.stepDone, results[i] === 'skipped' && s.stepSkipped)} />
              </span>
            ))}
          </div>
          {lesson ? (
            <>
              <div key={lesson.id} {...stylex.props(s.lesson)}>
                <Diagram id={lesson.id} isDone={isCheering} />
                <div {...stylex.props(shell.grow)}>
                  <Heading level={2} xstyle={s.coachTitle} style={{color: '#FFFFFF'}}>
                    {isCheering ? lesson.done : lesson.title}
                  </Heading>
                  <p {...stylex.props(s.coachText)}>{isCheering ? 'That’s it.' : lesson.how}</p>
                </div>
              </div>
              <div {...stylex.props(s.coachRow)} inert={isCheering}>
                <button type="button" {...stylex.props(shell.tap, s.coachButton)} onClick={skip}>
                  Skip
                </button>
                <button type="button" {...stylex.props(shell.tap, s.coachButton)} onClick={doIt}>
                  Do it for me
                </button>
              </div>
            </>
          ) : (
            <>
              <div key="end" {...stylex.props(s.lesson)}>
                <Diagram id="swipe" isDone />
                <div {...stylex.props(shell.grow)}>
                  <Heading level={2} xstyle={s.coachTitle} style={{color: '#FFFFFF'}}>
                    {doneCount === 4 ? 'You know all four' : \`You know \${doneCount} of 4\`}
                  </Heading>
                  <p {...stylex.props(s.coachText)}>
                    {doneCount === 4 ? 'They work everywhere in Skylark.' : 'The ones you skipped still work.'}
                  </p>
                </div>
              </div>
              <div style={{marginBlockStart: 18, display: 'grid'}}>
                <button type="button" {...stylex.props(shell.tap, s.coachButton, s.coachMain)} onClick={again}>
                  <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>
                    <Icon icon={RotateCcwIcon} size="sm" />
                    Practice again
                  </span>
                </button>
              </div>
            </>
          )}
        </section>
        <Toast toast={toast} bottom={222} onClear={clear} />
      </div>

      <BottomSheet isOpen={openId != null} onOpenChange={next => !next && setOpenId(null)} label={lastOpen.subject} height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.detailHead)}>
            <Picture mail={lastOpen} size={48} />
            <div>
              <Heading level={2} xstyle={shell.section}>
                {lastOpen.from}
              </Heading>
              <p {...stylex.props(shell.note)}>{lastOpen.when}</p>
            </div>
          </div>
          <p {...stylex.props(s.subjectBig)}>{lastOpen.subject}</p>
          <div {...stylex.props(s.pair)}>
            <Button
              label={mail.find(each => each.id === lastOpen.id)?.isPinned ? 'Unpin' : 'Pin'}
              variant="secondary"
              width="100%"
              icon={<Icon icon={PinIcon} size="sm" />}
              xstyle={shell.cta}
              onClick={() => {
                setOpenId(null);
                togglePin(lastOpen.id);
              }}
            />
            <Button
              label="Archive"
              variant="primary"
              width="100%"
              icon={<Icon icon={ArchiveIcon} size="sm" />}
              xstyle={shell.cta}
              onClick={() => {
                setOpenId(null);
                archive(lastOpen.id);
              }}
            />
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};