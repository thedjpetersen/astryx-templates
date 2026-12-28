var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lightline — Date Safety Check-in. A calm light that stays on until you're home.
 *
 * Frame: night-harbor scene with the next check-in · evening line with four
 *   check-ins · two guardians · hold-to-confirm button in the thumb zone.
 * Responsive contract: the scene runs edge to edge at the top of the column;
 *   from 480px up the column stays 430px wide and centered.
 * Container policy: the scene is a dark picture in both schemes; status lives on
 *   the stage, details and settings in bottom sheets.
 * Fixture policy: the clock starts at 9:28 PM and moves only when a check-in is
 *   confirmed. Guardians, the line and the scene all read the same step count.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  CheckIcon,
  ClockPlusIcon,
  HistoryIcon,
  HouseIcon,
  MapPinIcon,
  MessageSquareIcon,
  PhoneIcon,
  RotateCcwIcon,
  ShieldQuestionIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';

const THEME = {
  '--brand': 'light-dark(#0D5568, #86DCEB)',
  '--ring': 'light-dark(#0D5568, #86DCEB)',
  '--lamp': '#FFDC8F',
  '--sea': '#0B2436',
  '--color-accent': 'light-dark(#0D5568, #86DCEB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04262F)',
  '--color-accent-muted': 'light-dark(rgba(13,85,104,0.12), rgba(134,220,235,0.18))',
  '--stage': 'color-mix(in srgb, #1B7A92 4%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, #1B7A92 10%, var(--color-background-body))',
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

const CHECKS = [20 * 60 + 30, 21 * 60 + 30, 22 * 60 + 30]; // 8:30, 9:30, 10:30 PM
const HOME_BY = 23 * 60 + 30;
const START_NOW = 21 * 60 + 28;
const VENUE = 'Bar Meridian';
const CODE_WORD = 'Marigold';
const HOLD_MS = 1200;

interface Guardian {
  id: string;
  name: string;
  how: string;
  phone: string;
}

const GUARDIANS: Guardian[] = [
  {id: 'priya', name: 'Priya Raman', how: 'Gets a text first', phone: '(415) 555-0142'},
  {id: 'marcus', name: 'Marcus Webb', how: 'Gets a call', phone: '(628) 555-0177'},
];

const LADDER: {after: number; title: string; detail: string; icon: LucideIcon}[] = [
  {after: 5, title: 'We text Priya', detail: 'With where you are and who you’re with', icon: MessageSquareIcon},
  {after: 10, title: 'We call Marcus', detail: 'And keep ringing until he answers', icon: PhoneIcon},
  {after: 15, title: 'Both see you live', detail: 'Your location updates every minute', icon: MapPinIcon},
];

const NIGHTS = [
  {when: 'June 27', where: 'Cafe Solene', checks: 4, length: '3 hr 10 min'},
  {when: 'June 19', where: 'Pin & Feather', checks: 3, length: '2 hr 45 min'},
  {when: 'June 12', where: 'Union Hall', checks: 2, length: '1 hr 50 min'},
  {when: 'June 5', where: 'The Greenline', checks: 3, length: '3 hr 15 min'},
];

function clock(minute: number): string {
  const m = minute % 1440;
  const h = Math.floor(m / 60);
  return \`\${h % 12 === 0 ? 12 : h % 12}:\${String(m % 60).padStart(2, '0')}\`;
}

// ---------------------------------------------------------------------------
// HARBOR — lighthouse, water and a beam that widens when you're overdue-close,
// then gives way to dawn when you're home.
// ---------------------------------------------------------------------------

/** Evenly spread stars, with the wordmark's corner left clear. */
const STARS = Array.from({length: 52}, (_, i) => ({
  x: ((i * 0.7548777) % 1) * 390,
  y: ((i * 0.5698403) % 1) * 230 - 90,
})).filter(s => s.x > 130 || s.y > -28);

const scene = stylex.create({
  frame: {position: 'relative', flexShrink: 0, height: 'clamp(280px, 48dvh, 440px)', overflow: 'hidden', backgroundColor: 'var(--sea)', color: '#FFFFFF'},
  art: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  dawn: {
    transitionProperty: 'opacity',
    transitionDuration: {default: '1400ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  beam: {
    transformOrigin: '312px 118px',
    animationName: {
      default: stylex.keyframes({
        '0%, 100%': {transform: 'rotate(-7deg)'},
        '50%': {transform: 'rotate(9deg)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '9s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  top: {position: 'relative', display: 'flex', alignItems: 'center', gap: '10px', height: '64px', paddingInlineStart: '20px', paddingInlineEnd: '10px'},
  brand: {flexGrow: 1, fontSize: '19px', fontWeight: 700, letterSpacing: '-0.01em'},
  topBtn: {
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '14px',
    outlineColor: '#FFFFFF',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(255,255,255,0.14)'},
    },
  },
  copy: {position: 'absolute', insetInlineStart: '20px', bottom: '22px'},
  label: {fontSize: '15px', fontWeight: 500, color: 'rgba(255,255,255,0.84)'},
  time: {fontSize: '76px', fontWeight: 700, lineHeight: 0.98, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  words: {fontSize: '46px', letterSpacing: '-0.04em', lineHeight: 1.05},
  sub: {marginTop: '4px', fontSize: '15px', fontWeight: 600, color: 'var(--lamp)'},
});

function Harbor({isHome}: {isHome: boolean}) {
  return (
    <svg viewBox="0 -96 390 412" preserveAspectRatio="xMaxYMax slice" aria-hidden {...stylex.props(scene.art)}>
      <defs>
        <linearGradient id="ll-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#071626" />
          <stop offset="0.7" stopColor="#134058" />
          <stop offset="1" stopColor="#1C5C70" />
        </linearGradient>
        <linearGradient id="ll-dawn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#23426B" />
          <stop offset="0.55" stopColor="#B0627A" />
          <stop offset="1" stopColor="#F0A66B" />
        </linearGradient>
        <linearGradient id="ll-beam" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#FFDC8F" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFDC8F" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect y="-120" width="390" height="356" fill="url(#ll-night)" />
      <rect y="-120" width="390" height="356" fill="url(#ll-dawn)" {...stylex.props(scene.dawn)} style={{opacity: isHome ? 1 : 0}} />
      <g fill="#fff" opacity={isHome ? 0.15 : 0.75}>
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={i % 4 === 0 ? 1.2 : 0.7} />
        ))}
      </g>
      {!isHome && (
        <g {...stylex.props(scene.beam)}>
          <path d="M312 113 -90 40v124L312 123Z" fill="url(#ll-beam)" />
        </g>
      )}
      <path d="M0 214c30-10 52-4 78-8s40-8 66 0 60 8 84 8 60-10 92-10 50 6 70 6v30H0Z" fill="#0B2C40" />
      <rect y="232" width="390" height="84" fill="#0B2436" />
      <g stroke="#fff" strokeLinecap="round" strokeWidth="2" opacity="0.2">
        <path d="M24 250h36M92 262h54M12 286h30M170 252h42M196 280h64M64 300h48M300 296h40" />
      </g>
      <g stroke="#FFDC8F" strokeLinecap="round" strokeWidth="2.5" opacity="0.55">
        <path d="M296 262h32M304 276h20M292 290h30M306 303h14" />
      </g>
      <path d="M232 238c18-16 34-20 52-22h60c20 2 34 10 46 18v22c-60 8-120 0-158-18Z" fill="#061826" />
      <path d="M298 218 303 132h18l5 86Z" fill="#F4EFE6" />
      <path d="M299.7 188.500l1.7-29h21.200l1.7 29ZM298 218l.6-10h26.800l.6 10Z" fill="#D9503F" />
      <rect x="296" y="126" width="32" height="7" rx="2" fill="#061826" />
      <rect x="303" y="109" width="18" height="17" fill="#FFDC8F" />
      <path d="M300 110c2-10 6-14 12-14s10 4 12 14Z" fill="#D9503F" />
      <path d="M312 96v-9" stroke="#061826" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M344 218v-18l12-10 12 10v18Z" fill="#F4EFE6" />
      <path d="M340 202l16-14 16 14" fill="none" stroke="#D9503F" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="352" y="204" width="8" height="8" fill="#FFDC8F" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// EVENING LINE
// ---------------------------------------------------------------------------

const line = stylex.create({
  list: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    listStyleType: 'none',
    margin: 0,
    paddingBlock: '20px 14px',
    paddingInline: '8px',
  },
  stop: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'},
  bar: {
    position: 'absolute',
    top: '18px',
    insetInlineEnd: '50%',
    width: '100%',
    height: '4px',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  barDone: {backgroundColor: 'var(--color-accent)'},
  node: {
    position: 'relative',
    zIndex: 1,
    display: 'grid',
    placeItems: 'center',
    width: '40px',
    height: '40px',
    borderRadius: '20px',
    backgroundColor: 'var(--stage)',
    color: 'var(--color-text-secondary)',
    boxShadow: 'inset 0 0 0 3px var(--color-border-emphasized)',
  },
  nodeDone: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  nodeNext: {color: 'var(--color-text-primary)', boxShadow: 'inset 0 0 0 3px var(--color-accent), 0 0 0 6px var(--color-accent-muted)'},
  time: {fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  timeDim: {color: 'var(--color-text-secondary)', fontWeight: 500},
  pip: {width: '10px', height: '10px', borderRadius: '5px', backgroundColor: 'currentColor'},
});

function EveningLine({done, homeBy}: {done: number; homeBy: number}) {
  const times = [...CHECKS, homeBy];
  return (
    <ol aria-label="Check-ins" {...stylex.props(line.list)}>
      {times.map((t, i) => {
        const isDone = i < done;
        const isNext = i === done;
        return (
          <li key={i} aria-current={isNext ? 'step' : undefined} {...stylex.props(line.stop)}>
            {i > 0 && <span aria-hidden {...stylex.props(line.bar, i <= done && line.barDone)} />}
            <span {...stylex.props(line.node, isDone && line.nodeDone, isNext && line.nodeNext)}>
              {isDone ? (
                <Icon icon={CheckIcon} size="sm" />
              ) : i === 3 ? (
                <Icon icon={HouseIcon} size="sm" />
              ) : (
                <span {...stylex.props(line.pip)} />
              )}
            </span>
            <span {...stylex.props(line.time, !isNext && line.timeDim)}>
              <span {...stylex.props(shell.srOnly)}>{isDone ? 'Checked in ' : i === 3 ? 'Home by ' : 'Due '}</span>
              {clock(t)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// HOLD BUTTON — 1.2 seconds fills the ring; letting go early drains it.
// ---------------------------------------------------------------------------

const RING = 2 * Math.PI * 58;

const hold = stylex.create({
  btn: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: '128px',
    height: '128px',
    borderRadius: '64px',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    outlineOffset: '4px',
    transform: {default: 'none', ':active': 'scale(0.96)'},
  },
  ring: {position: 'absolute', inset: 0, width: '128px', height: '128px', transform: 'rotate(-90deg)'},
  core: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    width: '100px',
    height: '100px',
    borderRadius: '50px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: '15px',
    fontWeight: 700,
    lineHeight: 1.2,
    textAlign: 'center',
  },
});

function HoldButton({label, onDone}: {label: string; onDone: () => void}) {
  const [progress, setProgress] = useState(0);
  const isHeld = useRef(false);
  const value = useRef(0);
  const frame = useRef(0);
  const last = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const tick = (time: number) => {
    const dt = last.current === 0 ? 16 : time - last.current;
    last.current = time;
    value.current = Math.max(0, Math.min(1, value.current + (isHeld.current ? dt : -dt * 3) / HOLD_MS));
    setProgress(value.current);
    if (value.current >= 1) {
      isHeld.current = false;
      value.current = 0;
      last.current = 0;
      setProgress(0);
      onDone();
      return;
    }
    if (isHeld.current || value.current > 0) frame.current = requestAnimationFrame(tick);
    else last.current = 0;
  };
  const start = () => {
    if (isHeld.current) return;
    isHeld.current = true;
    last.current = 0;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(tick);
  };
  const stop = () => {
    isHeld.current = false;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) start();
  };
  return (
    <button
      type="button"
      aria-label={\`\${label}. Press and hold\`}
      {...stylex.props(shell.press, hold.btn)}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={event => event.preventDefault()}
      onKeyDown={onKeyDown}
      onKeyUp={stop}
      onBlur={stop}>
      <svg viewBox="0 0 128 128" aria-hidden {...stylex.props(hold.ring)}>
        <circle cx="64" cy="64" r="58" fill="none" stroke="var(--color-accent-muted)" strokeWidth="8" />
        <circle
          cx="64"
          cy="64"
          r="58"
          fill="none"
          stroke="#F2B53C"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - progress)}
          opacity={progress > 0 ? 1 : 0}
        />
      </svg>
      <span {...stylex.props(hold.core)}>{progress > 0 ? 'Keep holding' : label}</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// SHEETS
// ---------------------------------------------------------------------------

const sheet = stylex.create({
  head: {display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '8px', paddingBottom: '14px'},
  step: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '44px 1fr auto',
    alignItems: 'center',
    gap: '14px',
    minHeight: '72px',
  },
  icon: {
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '15px',
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'background-color, color',
    transitionDuration: '240ms',
  },
  iconOn: {backgroundColor: 'var(--color-warning)', color: 'var(--color-on-warning)'},
  title: {fontSize: '16px', fontWeight: 600},
  detail: {fontSize: '14px', lineHeight: 1.35, color: 'var(--color-text-secondary)'},
  time: {fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  actions: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '14px'},
  row: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'center',
    minHeight: '64px',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  person: {display: 'flex', alignItems: 'center', gap: '14px', paddingTop: '8px', paddingBottom: '16px'},
  code: {
    marginBottom: '16px',
    paddingBlock: '14px',
    paddingInline: '18px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-background-muted)',
    fontSize: '15px',
    lineHeight: 1.45,
  },
});

type SheetId = 'missed' | 'nights' | 'priya' | 'marcus';

function MissedSheet({due}: {due: number}) {
  const [played, setPlayed] = useState(0);
  return (
    <>
      <div {...stylex.props(sheet.head)}>
        <Heading level={2}>If you miss {clock(due)}</Heading>
        <Text type="body" color="secondary">
          Checking in at any point stops everything.
        </Text>
      </div>
      {LADDER.map((rung, i) => {
        const isOn = i < played;
        return (
          <div key={rung.after} {...stylex.props(sheet.step)}>
            <span {...stylex.props(sheet.icon, isOn && sheet.iconOn)}>
              <Icon icon={rung.icon} size="md" />
            </span>
            <span>
              <div {...stylex.props(sheet.title)}>{rung.title}</div>
              <div {...stylex.props(sheet.detail)}>{rung.detail}</div>
            </span>
            <span {...stylex.props(sheet.time)}>{clock(due + rung.after)}</span>
          </div>
        );
      })}
      <Button
        label={played === LADDER.length ? 'Start over' : played === 0 ? 'Walk me through it' : 'Skip ahead 5 minutes'}
        variant="secondary"
        width="100%"
        style={{height: 52, marginTop: 12}}
        onClick={() => setPlayed(played === LADDER.length ? 0 : played + 1)}
      />
    </>
  );
}

function NightsSheet() {
  return (
    <>
      <div {...stylex.props(sheet.head)}>
        <Heading level={2}>Past nights</Heading>
        <Text type="body" color="secondary">
          {NIGHTS.reduce((sum, n) => sum + n.checks, 0)} check-ins, none missed
        </Text>
      </div>
      {NIGHTS.map(n => (
        <div key={n.when} {...stylex.props(sheet.row)}>
          <span>
            <div {...stylex.props(sheet.title)}>{n.where}</div>
            <div {...stylex.props(sheet.detail)}>{n.when}</div>
          </span>
          <span {...stylex.props(sheet.detail)}>
            {n.checks} check-ins, {n.length}
          </span>
        </div>
      ))}
    </>
  );
}

function GuardianSheet({guardian, onNotify}: {guardian: Guardian; onNotify: (text: string) => void}) {
  const first = guardian.name.split(' ')[0];
  return (
    <>
      <div {...stylex.props(sheet.person)}>
        <Avatar name={guardian.name} size={60} />
        <div>
          <Heading level={2}>{guardian.name}</Heading>
          <div {...stylex.props(sheet.detail)}>{guardian.phone}</div>
        </div>
      </div>
      <div {...stylex.props(sheet.code)}>
        Text <strong>{CODE_WORD}</strong> and {first} will ring you with an excuse to leave. No questions asked.
      </div>
      <div {...stylex.props(sheet.actions)}>
        <Button
          label={\`Call \${first}\`}
          variant="secondary"
          icon={<Icon icon={PhoneIcon} size="sm" />}
          style={{height: 52}}
          onClick={() => onNotify(\`Calling \${first}\`)}
        />
        <Button
          label={\`Text \${CODE_WORD}\`}
          variant="primary"
          icon={<Icon icon={MessageSquareIcon} size="sm" />}
          style={{height: 52}}
          onClick={() => onNotify(\`\${first} has your code word\`)}
        />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

const screen = stylex.create({
  body: {display: 'flex', flexDirection: 'column', paddingInline: '12px', paddingBottom: '12px'},
  plan: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    paddingInline: '8px',
    fontSize: '15px',
    lineHeight: 1.4,
  },
  guards: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '14px'},
  guard: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    minWidth: 0,
    minHeight: '68px',
    paddingInline: '12px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  name: {fontSize: '16px', fontWeight: 600},
  seen: {fontSize: '13px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  dock: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: '1fr 128px 1fr',
    alignItems: 'center',
    justifyItems: 'center',
    paddingTop: '8px',
    paddingInline: '8px',
    paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
  },
  side: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    minHeight: '88px',
    width: '100%',
    borderRadius: '20px',
    fontSize: '14px',
    fontWeight: 600,
    textAlign: 'center',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  sideIcon: {
    display: 'grid',
    placeItems: 'center',
    width: '48px',
    height: '48px',
    borderRadius: '24px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  homeBtn: {gridColumn: '1 / -1', width: '100%', paddingInline: '4px', paddingBlock: '12px'},
});

export default function MobileDateSafetyCheckinTemplate() {
  const [done, setDone] = useState(1);
  const [homeBy, setHomeBy] = useState(HOME_BY);
  const [open, setOpen] = useState<SheetId | null>(null);
  const [shown, setShown] = useState<SheetId>('missed');
  const {toast, show, clear} = useToast();

  const times = [...CHECKS, homeBy];
  const isHome = done === times.length;
  const due = times[Math.min(done, 3)];
  const now = done === 1 ? START_NOW : times[done - 1];
  const wait = due - now;
  const lastSeen = clock(times[done - 1]);
  const guardian = GUARDIANS.find(g => g.id === shown);

  const openSheet = (id: SheetId) => {
    setShown(id);
    setOpen(id);
  };
  const checkIn = () => {
    const before = done;
    setDone(before + 1);
    show(before === 3 ? 'Priya and Marcus know you’re home' : 'Priya and Marcus know you’re okay');
  };
  const extend = () => {
    const before = homeBy;
    setHomeBy(before + 30);
    show(\`Home by \${clock(before + 30)} now\`, () => setHomeBy(before));
  };

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <div {...stylex.props(shell.scroll)}>
          <section aria-label="Next check-in" {...stylex.props(scene.frame)}>
            <Harbor isHome={isHome} />
            <header {...stylex.props(scene.top)}>
              <span {...stylex.props(scene.brand)}>Lightline</span>
              <button
                type="button"
                aria-label="Past nights"
                {...stylex.props(shell.press, scene.topBtn)}
                onClick={() => openSheet('nights')}>
                <Icon icon={HistoryIcon} size="md" />
              </button>
            </header>
            <div aria-live="polite" {...stylex.props(scene.copy)}>
              {isHome ? (
                <>
                  <div {...stylex.props(scene.time, scene.words)}>You’re home</div>
                  <div {...stylex.props(scene.sub)}>Your light is off. Sleep well.</div>
                </>
              ) : (
                <>
                  <div {...stylex.props(scene.label)}>{done === 3 ? 'Be home by' : 'Next check-in'}</div>
                  <div {...stylex.props(scene.time)}>{clock(due)}</div>
                  <div {...stylex.props(scene.sub)}>{wait === 60 ? 'In an hour' : \`In \${wait} minutes\`}</div>
                </>
              )}
            </div>
          </section>

          <div {...stylex.props(screen.body)}>
            <EveningLine done={done} homeBy={homeBy} />
            <div {...stylex.props(screen.plan)}>
              <Icon icon={MapPinIcon} size="sm" color="secondary" />
              <span>
                {VENUE} with Alex, 214 Fount St
              </span>
            </div>
            <div {...stylex.props(screen.guards)}>
              {GUARDIANS.map(g => (
                <button
                  key={g.id}
                  type="button"
                  {...stylex.props(shell.press, screen.guard)}
                  onClick={() => openSheet(g.id as SheetId)}>
                  <Avatar name={g.name} size={40} tooltip={false} />
                  <span>
                    <div {...stylex.props(screen.name)}>{g.name.split(' ')[0]}</div>
                    <div {...stylex.props(screen.seen)}>Updated {lastSeen}</div>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <ToastDock toast={toast} bottom={176} onClear={clear} />

        <footer {...stylex.props(screen.dock)}>
          {isHome ? (
            <div {...stylex.props(screen.homeBtn)}>
              <Button
                label="Set up another night"
                variant="primary"
                width="100%"
                icon={<Icon icon={RotateCcwIcon} size="md" />}
                style={{height: 54, fontSize: 17}}
                onClick={() => {
                  setDone(1);
                  setHomeBy(HOME_BY);
                  clear();
                }}
              />
            </div>
          ) : (
            <>
              <button type="button" {...stylex.props(shell.press, screen.side)} onClick={() => openSheet('missed')}>
                <span {...stylex.props(screen.sideIcon)}>
                  <Icon icon={ShieldQuestionIcon} size="md" />
                </span>
                If I miss it
              </button>
              <HoldButton key={done} label={done === 3 ? 'Hold, I’m home' : 'Hold to check in'} onDone={checkIn} />
              <button type="button" {...stylex.props(shell.press, screen.side)} onClick={extend}>
                <span {...stylex.props(screen.sideIcon)}>
                  <Icon icon={ClockPlusIcon} size="md" />
                </span>
                Stay later
              </button>
            </>
          )}
        </footer>

        <BottomSheet
          label={shown === 'missed' ? 'If you miss a check-in' : shown === 'nights' ? 'Past nights' : (guardian?.name ?? '')}
          isOpen={open != null}
          onOpenChange={isOpen => !isOpen && setOpen(null)}
          height="hug"
          style={{maxWidth: 430}}>
          {shown === 'missed' && <MissedSheet key={due} due={due} />}
          {shown === 'nights' && <NightsSheet />}
          {guardian != null && (
            <GuardianSheet
              guardian={guardian}
              onNotify={text => {
                setOpen(null);
                show(text);
              }}
            />
          )}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};