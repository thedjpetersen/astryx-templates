var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Gatewise — Connection Dash. A tight airport transfer on one phone screen.
 *
 * Frame: 56px header · overhead-sign hero (buffer, gate, minute budget) ·
 *   terminal map · checkpoint list · thumb dock with one "I'm here" button.
 * Responsive contract: edge-to-edge under 480px; from 480px up the same column
 *   sits centered at 430px with a hairline. Nothing scrolls sideways.
 * Container policy: the sign is a dark object in both schemes, like the real
 *   thing overhead; everything around it is Astryx surface tokens.
 * Fixture policy: the clock starts at 13:59 and moves only when a checkpoint is
 *   reached, so every screen is repeatable. 38 minutes = legs + buffer, always.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  ArrowRightIcon,
  CheckIcon,
  FootprintsIcon,
  LifeBuoyIcon,
  PlaneTakeoffIcon,
  RotateCcwIcon,
  ScanFaceIcon,
  TrainFrontIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Text} from '@astryxdesign/core/Text';

const THEME = {
  '--brand': 'light-dark(#7A5200, #FFD052)',
  '--ring': 'light-dark(#7A5200, #FFD052)',
  '--signal': '#FFC72E',
  '--signal-ink': '#17130A',
  '--sign': 'light-dark(#17181C, #1D1E23)',
  '--sign-line': 'rgba(255, 255, 255, 0.12)',
  '--sign-dim': 'rgba(255, 255, 255, 0.66)',
  '--sign-good': '#5FE3A1',
  '--sign-warn': '#FFC72E',
  '--sign-bad': '#FF8A80',
  '--color-accent': '#FFC72E',
  '--color-on-accent': '#17130A',
  '--stage': 'var(--color-background-body)',
  '--page': 'color-mix(in srgb, #FFC72E 7%, var(--color-background-body))',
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

const LANDED = 13 * 60 + 59;
const DOORS_CLOSE = 14 * 60 + 37;
const BUDGET = DOORS_CLOSE - LANDED; // 38

interface Leg {
  id: string;
  icon: LucideIcon;
  place: string;
  note: string;
  cta: string;
  estimate: number;
  actual: number;
}

const LEGS: Leg[] = [
  {id: 'walk', icon: FootprintsIcon, place: 'Tram platform', note: 'Walk down pier A', cta: 'I’m at the tram', estimate: 5, actual: 7},
  {id: 'tram', icon: TrainFrontIcon, place: 'Terminal 2', note: 'Tram, every 4 min', cta: 'I’m at Terminal 2', estimate: 7, actual: 14},
  {id: 'passport', icon: ScanFaceIcon, place: 'Passport control', note: 'Non-Schengen, level 04', cta: 'I’m through passports', estimate: 8, actual: 6},
  {id: 'gate', icon: PlaneTakeoffIcon, place: 'Gate', note: 'Doors close 14:37', cta: 'I’m at the gate', estimate: 4, actual: 10},
];
const GATE_CHANGE_AT = 2; // the gate moves while you are on the tram
const NEW_GATE_WALK = 12;

interface Backup {
  id: string;
  flight: string;
  departs: string;
  minute: number;
  seats: number;
  onTime: number;
  via: string;
}

const BACKUPS: Backup[] = [
  {id: 'lh', flight: 'LH 2237', departs: '16:10', minute: 970, seats: 2, onTime: 88, via: 'Nonstop'},
  {id: 'ay', flight: 'AY 1448', departs: '17:05', minute: 1025, seats: 9, onTime: 92, via: 'Nonstop'},
  {id: 'ba', flight: 'BA 951', departs: '18:40', minute: 1120, seats: 23, onTime: 97, via: 'Via London'},
];

function clock(minute: number): string {
  return \`\${Math.floor(minute / 60)}:\${String(minute % 60).padStart(2, '0')}\`;
}

function plan(reached: number) {
  const changed = reached >= GATE_CHANGE_AT;
  const estimates = LEGS.map((leg, i) => (i === 3 && changed ? NEW_GATE_WALK : leg.estimate));
  const minutes = LEGS.map((leg, i) => (i < reached ? leg.actual : estimates[i]));
  const spent = LEGS.slice(0, reached).reduce((sum, leg) => sum + leg.actual, 0);
  const buffer = BUDGET - minutes.reduce((sum, m) => sum + m, 0);
  const now = LANDED + spent;
  const arrivals: number[] = [];
  let cursor = LANDED;
  for (const m of minutes) {
    cursor += m;
    arrivals.push(cursor);
  }
  return {changed, estimates, minutes, buffer, now, arrivals, gate: changed ? 'K21' : 'B44'};
}

type Tone = 'good' | 'warn' | 'bad';

function toneFor(buffer: number, done: boolean): Tone {
  if (done) return 'good';
  if (buffer >= 10) return 'good';
  return buffer > 0 ? 'warn' : 'bad';
}

// ---------------------------------------------------------------------------
// OVERHEAD SIGN
// ---------------------------------------------------------------------------

const sign = stylex.create({
  panel: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: '28px',
    padding: '18px',
    backgroundColor: 'var(--sign)',
    color: '#FFFFFF',
    boxShadow: 'var(--shadow-med)',
  },
  row: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px'},
  label: {fontSize: '13px', fontWeight: 500, color: 'var(--sign-dim)', lineHeight: 1.3},
  figure: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '6px',
    marginTop: '2px',
    fontVariantNumeric: 'tabular-nums',
  },
  big: {fontSize: '76px', fontWeight: 700, lineHeight: 0.95, letterSpacing: '-0.05em'},
  unit: {fontSize: '20px', fontWeight: 600},
  good: {color: 'var(--sign-good)'},
  warn: {color: 'var(--sign-warn)'},
  bad: {color: 'var(--sign-bad)'},
  gate: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minWidth: '112px',
    height: '92px',
    paddingBlock: '10px',
    paddingInline: '12px',
    borderRadius: '16px',
    backgroundColor: 'var(--signal)',
    color: 'var(--signal-ink)',
    fontVariantNumeric: 'tabular-nums',
  },
  gateTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    fontSize: '13px',
    fontWeight: 600,
  },
  gateOld: {textDecorationLine: 'line-through', opacity: 0.7},
  gateNo: {fontSize: '44px', fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em'},
  bar: {display: 'flex', gap: '3px', height: '44px', marginTop: '18px'},
  seg: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    minWidth: 0,
    overflow: 'hidden',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    transitionProperty: 'flex-grow, background-color',
    transitionDuration: {default: '520ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  segSpent: {backgroundColor: 'var(--signal)', color: 'var(--signal-ink)'},
  segFree: {
    backgroundColor: 'rgba(95, 227, 161, 0.16)',
    color: 'var(--sign-good)',
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: 'rgba(95, 227, 161, 0.6)',
  },
  segOver: {
    color: '#FFFFFF',
    backgroundColor: '#B3261E',
    backgroundImage:
      'repeating-linear-gradient(135deg, rgba(255,255,255,0.24) 0 4px, transparent 4px 9px)',
  },
  scale: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: '8px',
    fontSize: '13px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--sign-dim)',
  },
});

const TONE_STYLE = {good: sign.good, warn: sign.warn, bad: sign.bad};

function OverheadSign({reached}: {reached: number}) {
  const {changed, minutes, buffer, now, gate} = plan(reached);
  const done = reached === LEGS.length;
  const tone = toneFor(buffer, done);
  const late = buffer < 0;
  const headline = done ? 'You made it with' : late ? 'You’re short by' : 'Time to spare';
  return (
    <section aria-label="Connection buffer" {...stylex.props(sign.panel)}>
      <div {...stylex.props(sign.row)}>
        <div>
          <div {...stylex.props(sign.label)}>{headline}</div>
          <div {...stylex.props(sign.figure, TONE_STYLE[tone])}>
            <span {...stylex.props(sign.big)}>{Math.abs(buffer)}</span>
            <span {...stylex.props(sign.unit)}>min</span>
          </div>
        </div>
        <div {...stylex.props(sign.gate)}>
          <span {...stylex.props(sign.gateTop)}>
            <span>Gate</span>
            {changed && (
              <span>
                <span {...stylex.props(shell.srOnly)}>changed from </span>
                <span {...stylex.props(sign.gateOld)}>B44</span>
              </span>
            )}
          </span>
          <span {...stylex.props(sign.gateNo)}>{gate}</span>
        </div>
      </div>

      <div
        role="img"
        aria-label={\`38 minute budget: \${LEGS.map((leg, i) => \`\${leg.place} \${minutes[i]}\`).join(', ')}, \${
          late ? \`\${-buffer} over\` : \`\${buffer} spare\`
        }\`}
        {...stylex.props(sign.bar)}>
        {LEGS.map((leg, i) => {
          const isSpent = i < reached;
          return (
            <span
              key={leg.id}
              {...stylex.props(sign.seg, isSpent && sign.segSpent)}
              style={{flexGrow: minutes[i], flexBasis: 0}}>
              {minutes[i] >= 7 && <Icon icon={leg.icon} size="xsm" />}
              {minutes[i]}
            </span>
          );
        })}
        {buffer !== 0 && (
          <span
            {...stylex.props(sign.seg, late ? sign.segOver : sign.segFree)}
            style={{flexGrow: Math.abs(buffer), flexBasis: 0}}>
            {late ? \`+\${-buffer}\` : buffer}
          </span>
        )}
      </div>
      <div {...stylex.props(sign.scale)}>
        <span>Now {clock(now)}</span>
        <span>Doors close {clock(DOORS_CLOSE)}</span>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// TERMINAL MAP — an original schematic; the puck walks the route.
// ---------------------------------------------------------------------------

const POINTS = [
  {x: 40, y: 152},
  {x: 142, y: 152},
  {x: 206, y: 58},
  {x: 262, y: 58},
];
const GATE_POINT = {B44: {x: 326, y: 58}, K21: {x: 318, y: 152}};

const map = stylex.create({
  card: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: '24px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  svg: {display: 'block', width: '100%', height: 'auto'},
  puck: {
    transitionProperty: 'transform',
    transitionDuration: {default: '700ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  halo: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: {
      default: stylex.keyframes({
        '0%': {transform: 'scale(0.6)', opacity: 0.55},
        '100%': {transform: 'scale(1.7)', opacity: 0},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '2200ms',
    animationIterationCount: 'infinite',
  },
});

const FLOOR = 'var(--color-background-body)';
const WALL = 'var(--color-border-emphasized)';
const INK = 'var(--color-text-primary)';
const DIM = 'var(--color-text-secondary)';

function Jet({x, y, turn}: {x: number; y: number; turn: number}) {
  return (
    <path
      transform={\`translate(\${x} \${y}) rotate(\${turn})\`}
      d="M0-13c1.5 0 2.2 2.4 2.2 5v3.6L13 2v2.4L2.2 1.6V8l3.4 2.6V12L0 10.8-5.6 12v-1.4L-2.2 8V1.6L-13 4.4V2L-2.2-4.4V-8c0-2.6.7-5 2.2-5Z"
      fill="var(--color-data-gray-3)"
    />
  );
}

function TerminalMap({reached}: {reached: number}) {
  const {changed, gate} = plan(reached);
  const end = changed ? GATE_POINT.K21 : GATE_POINT.B44;
  const stops = [...POINTS, end];
  const here = stops[reached];
  const lastLeg = changed ? 'M262 58H300C318 58 318 70 318 86V152' : 'M262 58H326';
  const legs = ['M40 152H142', 'M142 152C190 152 158 58 206 58', 'M206 58H262', lastLeg];
  return (
    <div {...stylex.props(map.card)}>
      <svg
        viewBox="0 -8 366 210"
        role="img"
        aria-label={\`Route from gate A26 to gate \${gate}. You are at \${reached === 0 ? 'gate A26' : LEGS[reached - 1].place}.\`}
        {...stylex.props(map.svg)}>
        <g fill={FLOOR} stroke={WALL} strokeWidth="1">
          <path d="M18 134h148a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10H18a8 8 0 0 1-8-8v-20a8 8 0 0 1 8-8Z" />
          <path d="M196 30h146a10 10 0 0 1 10 10v36a10 10 0 0 1-10 10H196a10 10 0 0 1-10-10V40a10 10 0 0 1 10-10Z" />
          <rect x="284" y="118" width="68" height="62" rx="12" />
        </g>
        {/* underground link to the K satellite */}
        <path d="M318 86v32" stroke={WALL} strokeWidth="14" />
        <path d="M318 84v36" stroke={FLOOR} strokeWidth="12" />
        {/* tram tunnel */}
        <path d="M142 152C190 152 158 58 206 58" fill="none" stroke={WALL} strokeWidth="12" />
        <path d="M142 152C190 152 158 58 206 58" fill="none" stroke={FLOOR} strokeWidth="10" />
        <Jet x={64} y={116} turn={180} />
        <Jet x={104} y={116} turn={180} />
        <Jet x={72} y={188} turn={0} />
        <Jet x={250} y={12} turn={180} />
        <Jet x={296} y={12} turn={180} />
        <g fontSize="11" fontWeight="600" fill={DIM}>
          <text x="196" y="102">Terminal 2</text>
          <text x="112" y="189">Terminal 1</text>
        </g>

        {legs.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={i < reached ? 'var(--signal)' : INK}
            strokeWidth={i < reached ? 6 : 3}
            strokeLinecap="round"
            strokeDasharray={i < reached ? undefined : '0.5 7'}
          />
        ))}
        {stops.slice(0, 4).map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="5" fill="var(--color-background-card)" stroke={INK} strokeWidth="2.5" />
        ))}

        <g fontSize="12" fontWeight="700" fill={INK}>
          <text x="22" y="141" fontSize="11">A26</text>
          <text x="142" y="140" textAnchor="middle" fontSize="11">Tram</text>
          <text x="262" y="45" textAnchor="middle" fontSize="11">Passports</text>
        </g>
        <g transform={\`translate(\${end.x} \${end.y})\`}>
          <rect x="-18" y="-12" width="36" height="24" rx="7" fill="var(--signal)" />
          <text y="4.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--signal-ink)">
            {gate}
          </text>
        </g>
        {changed && (
          <text x="333" y="77" textAnchor="middle" fontSize="11" fontWeight="600" fill={DIM} textDecoration="line-through">
            B44
          </text>
        )}

        <g {...stylex.props(map.puck)} style={{transform: \`translate(\${here.x}px, \${reached === 4 ? here.y + 22 : here.y}px)\`}}>
          <circle r="15" fill="var(--signal)" {...stylex.props(map.halo)} />
          <circle r="10" fill="var(--color-background-card)" />
          <circle r="7.5" fill={INK} />
          <circle r="3" fill="var(--signal)" />
        </g>
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CHECKPOINTS
// ---------------------------------------------------------------------------

const steps = stylex.create({
  list: {listStyleType: 'none', margin: 0, padding: 0},
  row: {position: 'relative', display: 'flex', alignItems: 'center', gap: '14px', minHeight: '60px'},
  line: {
    position: 'absolute',
    insetInlineStart: '17px',
    top: '48px',
    width: '2px',
    height: '24px',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  lineDone: {backgroundColor: 'var(--signal)'},
  node: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '36px',
    height: '36px',
    borderRadius: '12px',
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  nodeDone: {backgroundColor: 'var(--signal)', color: 'var(--signal-ink)', boxShadow: 'none'},
  nodeNext: {backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'none'},
  copy: {flexGrow: 1, minWidth: 0},
  name: {fontSize: '16px', fontWeight: 600, lineHeight: 1.3},
  note: {fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.35},
  time: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  eta: {fontSize: '16px', fontWeight: 600},
  etaLate: {color: 'var(--color-text-error)'},
});

function Checkpoints({reached}: {reached: number}) {
  const {arrivals, estimates, gate, changed} = plan(reached);
  return (
    <ol aria-label="Checkpoints" {...stylex.props(steps.list)}>
      {LEGS.map((leg, i) => {
        const isDone = i < reached;
        const isNext = i === reached;
        const delta = leg.actual - leg.estimate;
        const pace =
          i === 3 && isDone
            ? 'Before doors closed'
            : delta > 0
              ? \`Took \${leg.actual} min, \${delta} over\`
              : \`Took \${leg.actual} min, \${-delta} under\`;
        const isGate = i === 3;
        const note = isDone ? pace : isGate && changed ? 'Moved from B44, 8 min further' : leg.note;
        const isLate = !isDone && arrivals[i] > DOORS_CLOSE;
        return (
          <li key={leg.id} aria-current={isNext ? 'step' : undefined} {...stylex.props(steps.row)}>
            {i < LEGS.length - 1 && <span aria-hidden {...stylex.props(steps.line, isDone && steps.lineDone)} />}
            <span {...stylex.props(steps.node, isDone && steps.nodeDone, isNext && steps.nodeNext)}>
              <Icon icon={isDone ? CheckIcon : leg.icon} size="sm" />
            </span>
            <span {...stylex.props(steps.copy)}>
              <div {...stylex.props(steps.name)}>{isGate ? \`Gate \${gate}\` : leg.place}</div>
              <div {...stylex.props(steps.note)}>{note}</div>
            </span>
            <span {...stylex.props(steps.time)}>
              <div {...stylex.props(steps.eta, isLate && steps.etaLate)}>{clock(arrivals[i])}</div>
              <div {...stylex.props(steps.note)}>{isDone ? 'Reached' : \`\${estimates[i]} min\`}</div>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// BACKUP FLIGHTS
// ---------------------------------------------------------------------------

const backup = stylex.create({
  head: {display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '8px', marginBottom: '16px'},
  list: {display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px'},
  card: {
    display: 'grid',
    gridTemplateColumns: '72px 1fr auto',
    alignItems: 'center',
    gap: '12px',
    minHeight: '84px',
    paddingBlock: '12px',
    paddingInline: '16px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-muted)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  held: {boxShadow: 'inset 0 0 0 2px var(--signal)'},
  time: {fontSize: '24px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  flight: {fontSize: '15px', fontWeight: 600},
  meta: {fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.45, fontVariantNumeric: 'tabular-nums'},
  scarce: {color: 'var(--color-text-error)', fontWeight: 600},
});

type SortKey = 'soonest' | 'seats';

function BackupSheet({
  isOpen,
  onOpenChange,
  buffer,
  held,
  onHold,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  buffer: number;
  held: string | null;
  onHold: (id: string | null) => void;
}) {
  const [picked, setPicked] = useState<SortKey | null>(null);
  const sort: SortKey = picked ?? (buffer < 0 ? 'seats' : 'soonest');
  const rows = [...BACKUPS].sort((a, b) => (sort === 'seats' ? b.seats - a.seats : a.minute - b.minute));
  return (
    <BottomSheet
      label="Backup flights"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      height="hug"
      style={{maxWidth: 430}}>
      <div {...stylex.props(backup.head)}>
        <Heading level={2}>Backups to Helsinki</Heading>
        <Text type="body" color="secondary">
          {buffer < 0
            ? 'You may miss AY 1442. Holding a seat is free until 15:30.'
            : 'You’re on time. Hold a seat now if you want a safety net.'}
        </Text>
      </div>
      <SegmentedControl
        label="Sort backups"
        layout="fill"
        size="lg"
        style={{height: 48}}
        value={sort}
        onChange={value => setPicked(value as SortKey)}>
        <SegmentedControlItem value="soonest" label="Soonest" style={{height: 44}} />
        <SegmentedControlItem value="seats" label="Most seats" style={{height: 44}} />
      </SegmentedControl>
      <div {...stylex.props(backup.list)}>
        {rows.map(row => {
          const isHeld = held === row.id;
          return (
            <div key={row.id} {...stylex.props(backup.card, isHeld && backup.held)}>
              <span {...stylex.props(backup.time)}>{row.departs}</span>
              <span>
                <div {...stylex.props(backup.flight)}>{row.flight}</div>
                <div {...stylex.props(backup.meta)}>
                  {row.via}, {row.onTime}% on time
                </div>
                <div {...stylex.props(backup.meta, row.seats < 5 && backup.scarce)}>{row.seats} seats left</div>
              </span>
              <Button
                label={isHeld ? \`Release \${row.flight}\` : \`Hold \${row.flight}\`}
                variant={isHeld ? 'secondary' : 'primary'}
                style={{height: 44, minWidth: 76}}
                onClick={() => onHold(isHeld ? null : row.id)}>
                {isHeld ? 'Release' : 'Hold'}
              </Button>
            </div>
          );
        })}
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

const screen = stylex.create({
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexShrink: 0,
    height: '64px',
    paddingInline: '16px',
  },
  title: {display: 'flex', alignItems: 'center', gap: '8px', fontSize: '19px', fontWeight: 700, letterSpacing: '-0.01em'},
  sub: {fontSize: '13px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  grow: {flexGrow: 1, minWidth: 0},
  clock: {
    paddingInline: '12px',
    height: '36px',
    lineHeight: '36px',
    borderRadius: '12px',
    fontSize: '17px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  body: {display: 'flex', flexDirection: 'column', gap: '12px', paddingInline: '12px', paddingBottom: '24px'},
  steps: {paddingInline: '8px'},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    paddingBlock: '12px',
    paddingInline: '16px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-error-muted)',
    color: 'var(--color-text-error)',
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.35,
  },
  dock: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'flex',
    gap: '10px',
    paddingTop: '12px',
    paddingInline: '12px',
    paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  backupBtn: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    height: '56px',
    paddingInline: '16px',
    borderRadius: '18px',
    fontSize: '15px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    backgroundColor: {
      default: 'var(--color-background-muted)',
      '@media (hover: hover)': {
        default: 'var(--color-background-muted)',
        ':hover': 'var(--color-overlay-pressed)',
      },
    },
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    transform: {default: 'none', ':active': 'scale(0.97)'},
  },
  hereBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    flexGrow: 1,
    height: '56px',
    borderRadius: '18px',
    fontSize: '17px',
    fontWeight: 700,
    backgroundColor: {
      default: 'var(--signal)',
      '@media (hover: hover)': {default: 'var(--signal)', ':hover': '#FFD45E'},
    },
    color: 'var(--signal-ink)',
    transform: {default: 'none', ':active': 'scale(0.98)'},
  },
});

function GatewiseMark() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden>
      <rect width="36" height="36" rx="11" fill="var(--signal)" />
      <path d="M9 25V11h10.5a7 7 0 0 1 0 14H9Z" fill="none" stroke="var(--signal-ink)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M15 18h12m-4.5-4.5L27 18l-4.5 4.5" fill="none" stroke="var(--signal-ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Notice({icon, children}: {icon: LucideIcon; children: ReactNode}) {
  return (
    <div {...stylex.props(screen.notice)}>
      <Icon icon={icon} size="md" />
      <span>{children}</span>
    </div>
  );
}

export default function MobileConnectionDashTemplate() {
  const [reached, setReached] = useState(0);
  const [held, setHeld] = useState<string | null>(null);
  const [isSheetOpen, setSheetOpen] = useState(false);
  const {toast, show, clear} = useToast();

  const {now, buffer, changed} = plan(reached);
  const isDone = reached === LEGS.length;
  const heldFlight = BACKUPS.find(b => b.id === held);

  const arrive = () => {
    const next = reached + 1;
    const leg = LEGS[reached];
    setReached(next);
    if (next === GATE_CHANGE_AT) {
      setSheetOpen(true);
      return;
    }
    const place = next === LEGS.length ? 'Gate K21' : leg.place;
    show(\`\${place} at \${clock(plan(next).now)}\`, () => setReached(next - 1));
  };

  const hold = (id: string | null) => {
    const before = held;
    const flight = BACKUPS.find(b => b.id === (id ?? before))?.flight ?? '';
    setHeld(id);
    setSheetOpen(false);
    show(id == null ? \`\${flight} released\` : \`Seat held on \${flight}\`, () => setHeld(before));
  };

  const restart = () => {
    setReached(0);
    setHeld(null);
    clear();
  };

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <header {...stylex.props(screen.header)}>
          <GatewiseMark />
          <div {...stylex.props(screen.grow)}>
            <div {...stylex.props(screen.title)}>
              Munich <Icon icon={ArrowRightIcon} size="sm" /> Helsinki
            </div>
            <div {...stylex.props(screen.sub)}>AY 1442, departs 14:52</div>
          </div>
          <span aria-label={\`Local time \${clock(now)}\`} {...stylex.props(screen.clock)}>
            {clock(now)}
          </span>
        </header>

        <div {...stylex.props(shell.scroll)}>
          <div {...stylex.props(screen.body)}>
            <OverheadSign reached={reached} />
            {changed && !isDone && (
              <Notice icon={TriangleAlertIcon}>
                Your gate moved from B44 to K21. The walk is 8 minutes longer.
              </Notice>
            )}
            <TerminalMap reached={reached} />
            <div {...stylex.props(screen.steps)}>
              <Checkpoints reached={reached} />
            </div>
          </div>
        </div>

        <ToastDock toast={toast} bottom={96} onClear={clear} />

        <footer {...stylex.props(screen.dock)}>
          <button
            type="button"
            aria-label={heldFlight ? \`Backups, \${heldFlight.flight} held\` : \`\${BACKUPS.length} backup flights\`}
            {...stylex.props(shell.press, screen.backupBtn)}
            onClick={() => setSheetOpen(true)}>
            <Icon icon={heldFlight ? CheckIcon : LifeBuoyIcon} size="md" />
            {heldFlight ? heldFlight.flight : 'Backups'}
          </button>
          {isDone ? (
            <button type="button" {...stylex.props(shell.press, screen.hereBtn)} onClick={restart}>
              <Icon icon={RotateCcwIcon} size="md" />
              Replay this transfer
            </button>
          ) : (
            <button type="button" {...stylex.props(shell.press, screen.hereBtn)} onClick={arrive}>
              {LEGS[reached].cta}
              <Icon icon={ArrowRightIcon} size="md" />
            </button>
          )}
        </footer>

        <BackupSheet isOpen={isSheetOpen} onOpenChange={setSheetOpen} buffer={buffer} held={held} onHold={hold} />
      </main>
    </div>
  );
}
`;export{e as default};