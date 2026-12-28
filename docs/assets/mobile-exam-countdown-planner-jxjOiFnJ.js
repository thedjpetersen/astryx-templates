var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Zerohour, an exam planner where skipped time has to go somewhere.
 *
 * Frame: header | three countdowns | the runway, one column per day up to the
 * last exam | the picked day's sessions | a dock that only appears mid-move.
 *
 * Skipping a session does not delete it. The minutes are dealt out, 15 at a time,
 * to the emptiest days left before that exam, and the runway shows the result
 * before you agree to it.
 *
 * Responsive contract: one 430px column at every width, full height. The runway
 * scales with the column; the sessions scroll under it.
 *
 * Color policy: tokens, plus one hue per subject.
 *
 * Fixture policy: fixed at Monday, May 11, 2026. No clock is read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, PlusIcon, SlidersHorizontalIcon, XIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';

const PALETTE = {
  '--stage': 'light-dark(#FFFFFF, #121214)',
  '--page': 'light-dark(#EFEFF2, #1B1B1E)',
  '--color-accent': 'light-dark(#1C1C22, #F1F1F4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16161A)',
  '--color-accent-muted': 'light-dark(#E6E6EB, #35353C)',
  '--chem': 'light-dark(#E4472B, #FF7A5E)',
  '--chem-text': 'light-dark(#BC3018, #FF8D74)',
  '--calc': 'light-dark(#3F5BE0, #8A9CFF)',
  '--calc-text': 'light-dark(#3249C2, #9DACFF)',
  '--micro': 'light-dark(#0B8C78, #3CCBB1)',
  '--micro-text': 'light-dark(#08705F, #54D6BE)',
  '--on-subject': 'light-dark(#FFFFFF, #101014)',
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

// ============= PLAN =============

type SubjectId = 'chem' | 'calc' | 'micro';

interface Subject {
  id: SubjectId;
  name: string;
  short: string;
  exam: number;
  time: string;
  room: string;
  /** Minutes this exam needs, and minutes already studied before today. */
  need: number;
  studied: number;
}

const SUBJECTS: Subject[] = [
  {id: 'chem', name: 'Chemistry', short: 'Chem', exam: 3, time: '9:00 AM', room: 'Lowell Hall 104', need: 480, studied: 180},
  {id: 'calc', name: 'Calculus', short: 'Calc', exam: 7, time: '1:30 PM', room: 'Fisk Auditorium', need: 720, studied: 150},
  {id: 'micro', name: 'Economics', short: 'Econ', exam: 11, time: '10:00 AM', room: 'Harper 210', need: 660, studied: 45},
];

interface Session {
  id: string;
  subject: SubjectId;
  day: number;
  minutes: number;
  start: number;
  done?: boolean;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_COUNT = 12;
const isWeekend = (day: number) => day % 7 > 4;
const dayName = (day: number) => WEEKDAYS[day % 7];
const dateOf = (day: number) => 11 + day;

const at = (hour: number, minute = 0) => hour * 60 + minute;

const START: Session[] = [
  {id: 's0', subject: 'chem', day: 0, minutes: 90, start: at(16)},
  {id: 's1', subject: 'calc', day: 0, minutes: 60, start: at(19, 30)},
  {id: 's2', subject: 'chem', day: 1, minutes: 90, start: at(16)},
  {id: 's3', subject: 'calc', day: 1, minutes: 45, start: at(19, 30)},
  {id: 's4', subject: 'chem', day: 2, minutes: 120, start: at(15, 30)},
  {id: 's5', subject: 'calc', day: 2, minutes: 45, start: at(19, 30)},
  {id: 's6', subject: 'micro', day: 3, minutes: 60, start: at(17)},
  {id: 's7', subject: 'calc', day: 4, minutes: 90, start: at(16)},
  {id: 's8', subject: 'micro', day: 4, minutes: 45, start: at(19)},
  {id: 's9', subject: 'calc', day: 5, minutes: 120, start: at(10)},
  {id: 's10', subject: 'micro', day: 5, minutes: 90, start: at(14)},
  {id: 's11', subject: 'calc', day: 6, minutes: 150, start: at(10)},
  {id: 's12', subject: 'micro', day: 6, minutes: 60, start: at(15)},
  {id: 's13', subject: 'micro', day: 7, minutes: 60, start: at(18)},
  {id: 's14', subject: 'micro', day: 8, minutes: 90, start: at(16)},
  {id: 's15', subject: 'micro', day: 9, minutes: 120, start: at(16)},
  {id: 's16', subject: 'micro', day: 10, minutes: 90, start: at(16)},
];

interface Limits {
  weekday: number;
  weekend: number;
}

const subjectOf = (id: SubjectId) => SUBJECTS.find(each => each.id === id)!;
const limitOf = (day: number, limits: Limits) => (isWeekend(day) ? limits.weekend : limits.weekday);
const loadOf = (sessions: Session[], day: number) =>
  sessions.reduce((sum, each) => sum + (each.day === day ? each.minutes : 0), 0);

function coverage(sessions: Session[], subject: Subject): number {
  const planned = sessions.reduce((sum, each) => sum + (each.subject === subject.id ? each.minutes : 0), 0);
  return Math.min(100, Math.round(((subject.studied + planned) / subject.need) * 100));
}

/** Deal a session's minutes to the days left before its exam, emptiest day first. */
function dealOut(sessions: Session[], moving: Session, limits: Limits): Record<number, number> {
  const exam = subjectOf(moving.subject).exam;
  const extra: Record<number, number> = {};
  for (let left = moving.minutes; left > 0 && moving.day + 1 < exam; left -= 15) {
    let best = moving.day + 1;
    let bestFull = Infinity;
    for (let day = moving.day + 1; day < exam; day += 1) {
      const full = (loadOf(sessions, day) + (extra[day] ?? 0)) / limitOf(day, limits);
      if (full < bestFull) {
        best = day;
        bestFull = full;
      }
    }
    extra[best] = (extra[best] ?? 0) + 15;
  }
  return extra;
}

function applyMove(sessions: Session[], moving: Session, extra: Record<number, number>): Session[] {
  let next = sessions.filter(each => each.id !== moving.id);
  for (const [key, minutes] of Object.entries(extra)) {
    const day = Number(key);
    const match = next.find(each => each.day === day && each.subject === moving.subject);
    next = match
      ? next.map(each => (each === match ? {...each, minutes: each.minutes + minutes} : each))
      : [...next, {...moving, id: \`\${moving.id}-\${day}\`, day, minutes}];
  }
  return next;
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return \`\${twelve}:\${String(minutes % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function hours(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hour === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hour} hr\` : \`\${hour} hr \${rest} min\`;
}

// ============= RUNWAY =============

const W = 358;
const COL = W / DAY_COUNT;
const FLOOR = 278;
const SCALE = 0.82;

const r = stylex.create({
  runway: {
    display: 'block',
    marginInline: '16px',
    borderRadius: '18px',
    touchAction: 'pan-y',
    cursor: 'pointer',
    userSelect: 'none',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  svg: {display: 'block', width: '100%', height: 'auto'},
  block: {
    transitionProperty: 'y, height, opacity',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  pick: {
    transitionProperty: 'transform',
    transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
});

function Runway({
  sessions,
  limits,
  day,
  moving,
  extra,
  onPick,
}: {
  sessions: Session[];
  limits: Limits;
  day: number;
  moving: Session | null;
  extra: Record<number, number>;
  onPick: (day: number) => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = box.current?.getBoundingClientRect();
    if (rect == null) return;
    const column = Math.floor(((event.clientX - rect.left) / rect.width) * DAY_COUNT);
    onPick(Math.max(0, Math.min(DAY_COUNT - 1, column)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to: Record<string, number> = {ArrowLeft: day - 1, ArrowRight: day + 1, Home: 0, End: DAY_COUNT - 1};
    const next = to[event.key];
    if (next == null) return;
    event.preventDefault();
    onPick(Math.max(0, Math.min(DAY_COUNT - 1, next)));
  };
  const limitPath = Array.from({length: DAY_COUNT}, (_, i) => {
    const y = FLOOR - limitOf(i, limits) * SCALE;
    return \`\${i === 0 ? 'M' : 'L'}\${(i * COL).toFixed(1)} \${y}H\${((i + 1) * COL).toFixed(1)}\`;
  }).join('');

  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Day"
      aria-valuemin={0}
      aria-valuemax={DAY_COUNT - 1}
      aria-valuenow={day}
      aria-valuetext={\`\${dayName(day)}, May \${dateOf(day)}, \${hours(loadOf(sessions, day))} planned\`}
      {...stylex.props(r.runway)}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        fromPointer(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
      }}>
      <svg viewBox={\`0 0 \${W} 328\`} aria-hidden="true" {...stylex.props(r.svg)}>
        <defs>
          {SUBJECTS.map(subject => (
            <pattern
              key={subject.id}
              id={\`zh-\${subject.id}\`}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)">
              <rect width="6" height="6" fill={\`var(--\${subject.id})\`} opacity="0.22" />
              <rect width="2.6" height="6" fill={\`var(--\${subject.id})\`} />
            </pattern>
          ))}
        </defs>
        <rect
          x="1"
          y="0"
          width={COL - 2}
          height="328"
          rx="12"
          fill="var(--color-overlay-pressed)"
          {...stylex.props(r.pick)}
          style={{transform: \`translateX(\${day * COL}px)\`}}
        />
        {Array.from({length: DAY_COUNT}, (_, i) => {
          const x = i * COL + 5;
          const width = COL - 10;
          const exam = SUBJECTS.find(each => each.exam === i);
          let y = FLOOR;
          const pieces = sessions.filter(each => each.day === i).sort((a, b) => a.start - b.start);
          return (
            <g key={i}>
              {pieces.map(piece => {
                const height = piece.minutes * SCALE;
                y -= height;
                const isLeaving = moving?.id === piece.id;
                return (
                  <rect
                    key={piece.id}
                    x={x}
                    y={y + 1}
                    width={width}
                    height={Math.max(2, height - 2)}
                    rx="4"
                    fill={isLeaving ? 'none' : \`var(--\${piece.subject})\`}
                    stroke={isLeaving ? \`var(--\${piece.subject})\` : 'none'}
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                    opacity={piece.done ? 0.35 : 1}
                    {...stylex.props(r.block)}
                  />
                );
              })}
              {moving != null && extra[i] > 0 && (
                <rect
                  x={x}
                  y={y - extra[i] * SCALE + 1}
                  width={width}
                  height={extra[i] * SCALE - 2}
                  rx="4"
                  fill={\`url(#zh-\${moving.subject})\`}
                />
              )}
              {exam != null && (
                <g>
                  <path
                    d={\`M\${x + 2} \${y - 3}V\${y - 72}\`}
                    stroke={\`var(--\${exam.id})\`}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={\`M\${x + 2} \${y - 72}h17l-4.5 7 4.5 7H\${x + 2}Z\`}
                    fill={\`var(--\${exam.id})\`}
                    stroke={\`var(--\${exam.id})\`}
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </g>
              )}
              <text
                x={i * COL + COL / 2}
                y="297"
                textAnchor="middle"
                fontSize="11"
                fill="var(--color-text-secondary)">
                {i === 0 ? 'Now' : dayName(i).slice(0, 2)}
              </text>
              <text
                x={i * COL + COL / 2}
                y="315"
                textAnchor="middle"
                fontSize="14"
                fontWeight={exam || i === day ? 700 : 500}
                fill={exam ? \`var(--\${exam.id}-text)\` : 'var(--color-text-primary)'}
                style={{fontVariantNumeric: 'tabular-nums'}}>
                {dateOf(i)}
              </text>
            </g>
          );
        })}
        <path
          d={limitPath}
          fill="none"
          stroke="var(--color-text-primary)"
          strokeWidth="1.25"
          strokeDasharray="1 4"
          strokeLinecap="round"
        />
        <text x={W - 2} textAnchor="end" y={FLOOR - limits.weekday * SCALE - 7} fontSize="11" fill="var(--color-text-secondary)">
          {hours(limits.weekday)} a day
        </text>
      </svg>
    </div>
  );
}

// ============= STYLES =============

const s = stylex.create({
  brand: {display: 'flex', alignItems: 'center', gap: '10px'},
  counts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '4px',
    paddingInline: '8px',
    flexShrink: 0,
  },
  count: {
    display: 'flex',
    flexDirection: 'column',
    paddingInline: '12px',
    paddingBlock: '6px 10px',
    borderRadius: '18px',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  number: {
    fontSize: '60px',
    lineHeight: '58px',
    fontWeight: 750,
    letterSpacing: '-0.055em',
    fontVariantNumeric: 'tabular-nums',
  },
  unit: {fontSize: '15px', fontWeight: 600, letterSpacing: 0, marginInlineStart: '5px'},
  subject: {
    fontSize: '14px',
    lineHeight: '20px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  meter: {
    display: 'block',
    height: '4px',
    marginBlock: '6px 4px',
    borderRadius: '2px',
    overflow: 'hidden',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  meterFill: {
    display: 'block',
    height: '100%',
    borderRadius: '2px',
    transitionProperty: 'width',
    transitionDuration: '320ms',
  },
  dayHead: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    minHeight: '56px',
    paddingBlockStart: '10px',
  },
  over: {color: 'var(--color-text-error)', fontWeight: 600},
  list: {margin: 0, paddingInline: '8px', paddingBlockEnd: '24px', listStyleType: 'none'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '64px',
    borderRadius: '18px',
    paddingInlineEnd: '8px',
  },
  check: {display: 'grid', placeItems: 'center', width: '48px', height: '48px', flexShrink: 0, borderRadius: '24px'},
  checkDot: {
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    borderWidth: '2px',
    borderStyle: 'solid',
    color: 'var(--on-subject)',
  },
  open: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', borderRadius: '12px'},
  rowTitle: {display: 'block', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  rowDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  skip: {
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'},
  },
  empty: {paddingInline: '12px', paddingBlock: '4px 20px'},
  dock: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    paddingInline: '20px',
    paddingBlockStart: '14px',
    paddingBlockEnd: 'max(16px, env(safe-area-inset-bottom))',
    borderStartStartRadius: '26px',
    borderStartEndRadius: '26px',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: '0 -1px 0 var(--color-border), 0 -12px 32px rgba(0, 0, 0, 0.12)',
    animationName: {
      default: stylex.keyframes({from: {transform: 'translateY(100%)'}, to: {transform: 'none'}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '320ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  dockHead: {display: 'flex', alignItems: 'flex-start', marginInlineEnd: '-12px', marginBlockEnd: '4px'},
  moves: {display: 'flex', flexWrap: 'wrap', gap: '6px 20px', margin: 0, padding: 0, listStyleType: 'none'},
  move: {fontSize: '15px', lineHeight: '21px', fontVariantNumeric: 'tabular-nums'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  choices: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px'},
  choice: {
    height: '48px',
    borderRadius: '14px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: 'var(--color-overlay-hover)',
    opacity: {default: 1, ':disabled': 0.4},
  },
  facts: {display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '10px 20px', margin: 0, fontSize: '15px', lineHeight: '21px'},
  term: {color: 'var(--color-text-secondary)'},
  fact: {margin: 0, textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  big: {margin: 0, fontSize: '40px', lineHeight: '44px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
});

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="15" r="15" fill="var(--color-accent)" />
      <path d="M15 15V6" stroke="var(--color-on-accent)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M15 15V6A9 9 0 0 1 24 15Z" fill="var(--chem)" />
      <circle cx="15" cy="15" r="2.2" fill="var(--color-on-accent)" />
    </svg>
  );
}

// ============= PAGE =============

interface Draft {
  id: string | null;
  subject: SubjectId;
  minutes: number;
}

export default function MobileExamCountdownPlanner() {
  const [sessions, setSessions] = useState(START);
  const [limits, setLimits] = useState<Limits>({weekday: 180, weekend: 300});
  const [day, setDay] = useState(0);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [exam, setExam] = useState<SubjectId | null>(null);
  const [lastExam, setLastExam] = useState<SubjectId>('chem');
  const [draft, setDraft] = useState<Draft>({id: null, subject: 'calc', minutes: 60});
  const [isEditing, setIsEditing] = useState(false);
  const [isLimiting, setIsLimiting] = useState(false);
  const {toast, show, clear} = useToast();

  const moving = sessions.find(each => each.id === movingId) ?? null;
  const extra = moving ? dealOut(sessions, moving, limits) : {};
  const moveDays = Object.keys(extra).map(Number);
  const today = sessions.filter(each => each.day === day).sort((a, b) => a.start - b.start);
  const load = loadOf(sessions, day);
  const limit = limitOf(day, limits);
  const examToday = SUBJECTS.find(each => each.exam === day);
  const open = subjectOf(lastExam);
  const openPlanned = sessions.reduce((sum, each) => sum + (each.subject === open.id ? each.minutes : 0), 0);

  const commit = (next: Session[], text: string) => {
    const before = sessions;
    setSessions(next);
    setMovingId(null);
    show(text, () => setSessions(before));
  };

  const openDraft = (session?: Session) => {
    const free = SUBJECTS.find(each => each.exam > day);
    setDraft(
      session
        ? {id: session.id, subject: session.subject, minutes: session.minutes}
        : {id: null, subject: free?.id ?? 'micro', minutes: 60},
    );
    setIsEditing(true);
  };

  const saveDraft = () => {
    const name = subjectOf(draft.subject).name;
    if (draft.id != null) {
      commit(
        sessions.map(each => (each.id === draft.id ? {...each, subject: draft.subject, minutes: draft.minutes} : each)),
        \`\${name} is now \${hours(draft.minutes)}\`,
      );
    } else {
      const last = today[today.length - 1];
      const start = last ? Math.min(at(21), last.start + last.minutes + 30) : at(16);
      commit(
        [...sessions, {id: \`n\${sessions.length}-\${day}-\${start}\`, subject: draft.subject, day, minutes: draft.minutes, start}],
        \`Added \${hours(draft.minutes)} of \${name}\`,
      );
    }
    setIsEditing(false);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow, s.brand)}>
            <Mark />
            <Heading level={1} xstyle={shell.section}>
              Zerohour
            </Heading>
          </div>
          <span {...stylex.props(shell.note)}>Mon, May 11</span>
          <IconButton
            label="Daily limits"
            variant="ghost"
            icon={<Icon icon={SlidersHorizontalIcon} size="md" />}
            xstyle={shell.round}
            onClick={() => setIsLimiting(true)}
          />
        </header>

        <div {...stylex.props(s.counts)}>
          {SUBJECTS.map(subject => {
            const share = coverage(sessions, subject);
            return (
              <button
                key={subject.id}
                type="button"
                {...stylex.props(shell.tap, s.count)}
                onClick={() => {
                  setLastExam(subject.id);
                  setExam(subject.id);
                }}>
                <span {...stylex.props(s.number)} style={{color: \`var(--\${subject.id}-text)\`}}>
                  {subject.exam}
                  <span {...stylex.props(s.unit)}>days</span>
                </span>
                <span {...stylex.props(s.subject)}>{subject.name}</span>
                <span aria-hidden="true" {...stylex.props(s.meter)}>
                  <span
                    {...stylex.props(s.meterFill)}
                    style={{width: \`\${share}%\`, backgroundColor: \`var(--\${subject.id})\`}}
                  />
                </span>
                <span {...stylex.props(shell.note)}>{share}% covered</span>
              </button>
            );
          })}
        </div>

        <main {...stylex.props(shell.scroll)}>
          <div style={{height: 12}} />
          <Runway sessions={sessions} limits={limits} day={day} moving={moving} extra={extra} onPick={setDay} />

          <div {...stylex.props(s.dayHead)}>
            <div {...stylex.props(shell.grow)}>
              <Heading level={2} xstyle={shell.section}>
                {day === 0 ? 'Today' : \`\${dayName(day)}, May \${dateOf(day)}\`}
              </Heading>
              <p aria-live="polite" {...stylex.props(shell.note, load > limit && s.over)}>
                {load > limit
                  ? \`\${hours(load)}, \${hours(load - limit)} over your limit\`
                  : examToday
                    ? \`\${examToday.name} exam at \${examToday.time}\`
                    : \`\${hours(load)} planned, \${load === limit ? 'day is full' : \`\${hours(limit - load)} free\`}\`}
              </p>
            </div>
            {day < DAY_COUNT - 1 && (
              <IconButton
                label="Add a session"
                variant="secondary"
                icon={<Icon icon={PlusIcon} size="md" />}
                xstyle={shell.round}
                onClick={() => openDraft()}
              />
            )}
          </div>

          <ul {...stylex.props(s.list)}>
            {today.map(session => {
              const subject = subjectOf(session.subject);
              return (
                <li key={session.id} {...stylex.props(s.row)}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={session.done === true}
                    aria-label={\`\${subject.name} done\`}
                    {...stylex.props(shell.tap, s.check)}
                    onClick={() =>
                      setSessions(all => all.map(each => (each.id === session.id ? {...each, done: !each.done} : each)))
                    }>
                    <span
                      {...stylex.props(s.checkDot)}
                      style={{
                        borderColor: \`var(--\${session.subject})\`,
                        backgroundColor: session.done ? \`var(--\${session.subject})\` : 'transparent',
                      }}>
                      {session.done && <Icon icon={CheckIcon} size="sm" strokeWidth={3} />}
                    </span>
                  </button>
                  <button type="button" {...stylex.props(shell.tap, s.open)} onClick={() => openDraft(session)}>
                    <span {...stylex.props(s.rowTitle, session.done === true && s.rowDone)}>{subject.name}</span>
                    <span {...stylex.props(shell.note)}>
                      {clock(session.start)} for {hours(session.minutes)}
                    </span>
                  </button>
                  {!session.done && (
                    <button
                      type="button"
                      aria-label={\`Skip \${subject.name}\`}
                      {...stylex.props(shell.tap, s.skip)}
                      onClick={() => {
                        clear();
                        setMovingId(session.id);
                      }}>
                      Skip
                    </button>
                  )}
                </li>
              );
            })}
            {today.length === 0 && (
              <li {...stylex.props(s.empty)}>
                <p {...stylex.props(shell.note)}>
                  {examToday
                    ? \`Nothing to study. \${examToday.room}, bring your ID.\`
                    : 'Nothing planned. A free day is fine, or add a session.'}
                </p>
              </li>
            )}
          </ul>
        </main>

        {moving != null && (
          <section aria-label="Move a session" {...stylex.props(s.dock)}>
            <div>
              <div {...stylex.props(s.dockHead)}>
                <Heading level={2} xstyle={[shell.section, shell.grow]}>
                  {moveDays.length > 0
                    ? \`Where should \${hours(moving.minutes)} of \${subjectOf(moving.subject).name} go?\`
                    : \`This is the last day before \${subjectOf(moving.subject).name}\`}
                </Heading>
                <IconButton
                  label="Keep the session"
                  variant="ghost"
                  icon={<Icon icon={XIcon} size="md" />}
                  xstyle={shell.round}
                  onClick={() => setMovingId(null)}
                />
              </div>
              {moveDays.length > 0 ? (
                <ul {...stylex.props(s.moves)}>
                  {moveDays.slice(0, 4).map(each => {
                    const over = loadOf(sessions, each) + extra[each] - limitOf(each, limits);
                    return (
                      <li key={each} {...stylex.props(s.move)}>
                        {dayName(each)} +{extra[each]} min
                        {over > 0 && <span {...stylex.props(s.over)}> ({over} over)</span>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p {...stylex.props(shell.note)}>There is no later day to move it to.</p>
              )}
            </div>
            <div {...stylex.props(moveDays.length > 0 && s.pair)}>
              <Button
                label="Drop it"
                variant="secondary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => {
                  const next = sessions.filter(each => each.id !== moving.id);
                  const subject = subjectOf(moving.subject);
                  commit(next, \`Dropped. \${subject.name} is \${coverage(next, subject)}% covered\`);
                }}
              />
              {moveDays.length > 0 && (
                <Button
                  label="Move it"
                  variant="primary"
                  width="100%"
                  xstyle={shell.cta}
                  onClick={() => commit(applyMove(sessions, moving, extra), \`Moved to \${moveDays.map(dayName).join(' and ')}\`)}
                />
              )}
            </div>
          </section>
        )}
        <Toast toast={toast} bottom={16} onClear={clear} />
      </div>

      <BottomSheet
        isOpen={exam != null}
        onOpenChange={next => !next && setExam(null)}
        label={open.name}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {open.name}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {dayName(open.exam)}, May {dateOf(open.exam)} at {open.time}, {open.room}
            </p>
          </div>
          <dl {...stylex.props(s.facts)}>
            <dt {...stylex.props(s.term)}>Studied so far</dt>
            <dd {...stylex.props(s.fact)}>{hours(open.studied)}</dd>
            <dt {...stylex.props(s.term)}>Still planned</dt>
            <dd {...stylex.props(s.fact)}>{hours(openPlanned)}</dd>
            <dt {...stylex.props(s.term)}>Your target</dt>
            <dd {...stylex.props(s.fact)}>{hours(open.need)}</dd>
          </dl>
          <p {...stylex.props(shell.body)}>
            {open.studied + openPlanned >= open.need
              ? 'The plan covers this exam.'
              : \`\${hours(open.need - open.studied - openPlanned)} short. Add a session on a day with room.\`}
          </p>
          <Button
            label={\`Go to \${dayName(open.exam - 1)}, the day before\`}
            variant="secondary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setDay(open.exam - 1);
              setExam(null);
            }}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={isEditing}
        onOpenChange={setIsEditing}
        label={draft.id ? 'Edit session' : 'Add a session'}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <p {...stylex.props(shell.note)}>
              {day === 0 ? 'Today' : \`\${dayName(day)}, May \${dateOf(day)}\`}
            </p>
            <Heading level={2} xstyle={s.big}>
              {hours(draft.minutes)}
            </Heading>
          </div>
          <div role="group" aria-label="Subject" {...stylex.props(s.choices)}>
            {SUBJECTS.map(subject => {
              const isOn = subject.id === draft.subject;
              return (
                <button
                  key={subject.id}
                  type="button"
                  aria-pressed={isOn}
                  aria-label={subject.name}
                  disabled={subject.exam <= day}
                  {...stylex.props(shell.tap, s.choice)}
                  style={isOn ? {backgroundColor: \`var(--\${subject.id})\`, color: 'var(--on-subject)'} : undefined}
                  onClick={() => setDraft({...draft, subject: subject.id})}>
                  {subject.short}
                </button>
              );
            })}
          </div>
          <Slider
            label="Length"
            isLabelHidden
            min={15}
            max={180}
            step={15}
            value={draft.minutes}
            valueDisplay="none"
            formatValue={hours}
            onChange={(minutes: number) => setDraft({...draft, minutes})}
          />
          <div {...stylex.props(draft.id != null && s.pair)}>
            {draft.id != null && (
              <Button
                label="Delete"
                variant="secondary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => {
                  commit(
                    sessions.filter(each => each.id !== draft.id),
                    \`Deleted \${subjectOf(draft.subject).name}\`,
                  );
                  setIsEditing(false);
                }}
              />
            )}
            <Button
              label={draft.id ? 'Save' : 'Add session'}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={saveDraft}
            />
          </div>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={isLimiting}
        onOpenChange={setIsLimiting}
        label="Daily limits"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              How much is too much?
            </Heading>
            <p {...stylex.props(shell.note)}>Skipped sessions go to the days with the most room.</p>
          </div>
          <Slider
            label="Weekdays"
            min={60}
            max={300}
            step={15}
            value={limits.weekday}
            valueDisplay="text"
            formatValue={hours}
            onChange={(weekday: number) => setLimits({...limits, weekday})}
          />
          <Slider
            label="Weekends"
            min={60}
            max={360}
            step={15}
            value={limits.weekend}
            valueDisplay="text"
            formatValue={hours}
            onChange={(weekend: number) => setLimits({...limits, weekend})}
          />
          <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsLimiting(false)} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};