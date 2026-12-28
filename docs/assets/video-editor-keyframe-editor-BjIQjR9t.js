var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Keyframe Curve Editor: animate one layer, a boat crossing a sea chart.
 *
 * Frame: LayoutHeader 52 | LayoutContent split into a work column (stage,
 * transport, then the keys and curve board) and a 316px key panel.
 *
 * One set of tracks drives everything. The stage, the dotted motion path, the
 * lanes, the curve and the ease box are five views of the same keys. Drag a
 * key or a handle and the boat moves; drag the boat and it writes keys at the
 * playhead. Dots on the path are three frames apart, so tight dots are slow.
 *
 * Keyboard: Space plays, arrows step a frame (Shift for ten), K adds or
 * removes a key, Delete removes the selected one, Cmd or Ctrl + Z undoes.
 *
 * Responsive contract:
 * - >=1080px: stage, board and key panel all visible.
 * - 760 to 1079px: key panel narrows to 268px.
 * - <760px: stage, one property at a time, tall curve, eases in a strip.
 *
 * Color policy: the stage is picture and stays dark in both schemes.
 * Everything else is Astryx tokens.
 *
 * Fixture policy: fixed keys on a fixed eight second clip. No clocks, no network.
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnetIcon,
  PauseIcon,
  PlayIcon,
  Redo2Icon,
  SkipBackIcon,
  StepBackIcon,
  StepForwardIcon,
  Trash2Icon,
  Undo2Icon,
} from 'lucide-react';

// ============= FOOTAGE =============
// Colors are literal here: this is picture, not chrome.

const SOUNDINGS: Array<[number, number, string]> = [
  [66, 74, '42'],
  [150, 226, '18'],
  [232, 116, '27'],
  [250, 306, '31'],
  [330, 60, '55'],
  [420, 318, '46'],
  [474, 84, '38'],
  [560, 206, '9'],
  [600, 310, '51'],
  [96, 322, '24'],
  [408, 138, '16'],
];

/** Every shot is drawn once here and re-used wherever a frame is shown. */
function Footage() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <radialGradient id="ve-chart" cx="0.45" cy="0.45" r="0.8">
          <stop offset="0" stopColor="#1d5866" />
          <stop offset="1" stopColor="#0b2a38" />
        </radialGradient>
        <symbol id="shot-chart" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-chart)" />
          <path
            d="M0 60h640M0 120h640M0 180h640M0 240h640M0 300h640M80 0v360M160 0v360M240 0v360M320 0v360M400 0v360M480 0v360M560 0v360"
            stroke="#bfe6df"
            strokeWidth="0.8"
            opacity="0.14"
          />
          <g fill="none" stroke="#9fd6cf" opacity="0.34">
            <path d="M0 214c50-22 96-10 126 26s26 84-6 120" />
            <path d="M0 192c64-28 122-10 156 34s32 96 6 134" opacity="0.6" />
            <path d="M430 0c-6 54 30 84 78 98s80 44 132 42" />
            <path d="M404 0c-8 66 34 104 92 120s88 48 144 46" opacity="0.6" />
            <path d="M262 180c14-34 62-44 92-22s34 64 2 84-108-20-94-62z" />
            <path d="M240 178c18-50 84-64 126-32s44 92 2 118-150-26-128-86z" opacity="0.6" />
          </g>
          <g fill="#e7d9b4" stroke="#fbf3da" strokeWidth="1.6">
            <path d="M0 238c40-16 78-6 100 24s18 66-4 98H0z" />
            <path d="M458 0c0 44 24 66 66 78s66 34 116 34V0z" />
            <path d="M284 186c8-22 40-30 60-16s22 40 2 54-68-10-62-38z" />
          </g>
          <g fill="none" stroke="#b79a62" strokeWidth="1.4" opacity="0.75">
            <path d="M0 264c30-10 54-2 68 20s12 46-2 76M0 292c18-6 32 0 40 14s6 32-2 54" />
            <path d="M494 0c2 30 20 44 52 54s54 26 94 26M534 0c4 16 16 24 38 32s40 16 68 16" />
            <path d="M298 190c6-12 24-16 36-8s12 22 2 30-40-6-38-22z" />
          </g>
          <g fill="#cfeee6" opacity="0.5" fontSize="9" fontFamily="Figtree, system-ui, sans-serif">
            {SOUNDINGS.map(([x, y, d]) => (
              <text key={\`\${x}-\${y}\`} x={x} y={y}>
                {d}
              </text>
            ))}
          </g>
          <g transform="translate(560 262)" fill="none" stroke="#e7d9b4" opacity="0.75">
            <circle r="34" strokeWidth="1" />
            <circle r="29" strokeWidth="0.6" strokeDasharray="1 3" />
            <path d="M0-44L6-6 0 0-6-6zM0 44L6 6 0 0-6 6z" fill="#e7d9b4" stroke="none" />
            <path d="M-40 0L-6-5 0 0-6 5zM40 0L6-5 0 0 6 5z" fill="#e7d9b4" opacity="0.6" stroke="none" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}


// ============= TRACKS =============

const FPS = 24;
const FRAMES = 192;

type PropId = 'x' | 'y' | 'scale' | 'turn' | 'fade';
type Mode = 'bezier' | 'linear' | 'hold';

/** A handle: how far into the segment it reaches (0 to 1) and how far it lifts. */
interface Handle {
  x: number;
  y: number;
}

interface Key {
  id: string;
  t: number;
  v: number;
  /** How the value travels from this key to the next one. */
  mode: Mode;
  into: Handle;
  out: Handle;
  /** Both handles share one slope, so the value never kinks here. */
  smooth: boolean;
}

interface Prop {
  id: PropId;
  name: string;
  unit: string;
  color: string;
  min: number;
  max: number;
}

type Tracks = Record<PropId, Key[]>;

const PROPS: Prop[] = [
  {id: 'x', name: 'Position X', unit: 'px', color: 'var(--ke-x)', min: -400, max: 2320},
  {id: 'y', name: 'Position Y', unit: 'px', color: 'var(--ke-y)', min: -400, max: 1480},
  {id: 'scale', name: 'Scale', unit: '%', color: 'var(--ke-scale)', min: 0, max: 400},
  {id: 'turn', name: 'Rotation', unit: '°', color: 'var(--ke-turn)', min: -720, max: 720},
  {id: 'fade', name: 'Opacity', unit: '%', color: 'var(--ke-fade)', min: 0, max: 100},
];

function key(
  id: string,
  t: number,
  v: number,
  into: [number, number],
  out: [number, number],
  rest: Partial<Key> = {},
): Key {
  return {
    id,
    t,
    v,
    mode: 'bezier',
    into: {x: into[0], y: into[1]},
    out: {x: out[0], y: out[1]},
    smooth: true,
    ...rest,
  };
}

const START: Tracks = {
  x: [
    key('x1', 12, 420, [0.33, 0], [0.42, 0]),
    key('x2', 92, 1000, [0.4, -150], [0.36, 158]),
    key('x3', 172, 1392, [0.52, 0], [0.33, 0]),
  ],
  y: [
    key('y1', 12, 880, [0.33, 0], [0.46, 10], {smooth: false}),
    key('y2', 92, 770, [0.34, 60], [0.42, -78]),
    key('y3', 172, 372, [0.46, 96], [0.33, 0], {smooth: false}),
  ],
  scale: [
    key('s1', 0, 30, [0.33, 0], [0.3, 0]),
    key('s2', 26, 100, [0.44, 34], [0.33, 0], {smooth: false}),
    key('s3', 150, 100, [0.33, 0], [0.5, 0]),
    key('s4', 184, 78, [0.5, 0], [0.33, 0]),
  ],
  turn: [
    key('r1', 12, 84, [0.33, 0], [0.4, 0]),
    key('r2', 92, 66, [0.36, 7], [0.4, -8]),
    key('r3', 172, 24, [0.5, 0], [0.33, 0]),
  ],
  fade: [
    key('f1', 0, 0, [0.33, 0], [0.33, 0], {mode: 'linear'}),
    key('f2', 16, 100, [0.33, 0], [0.33, 0], {mode: 'hold'}),
  ],
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function cubic(a: number, b: number, c: number, d: number, u: number): number {
  const n = 1 - u;
  return n * n * n * a + 3 * n * n * u * b + 3 * n * u * u * c + u * u * u * d;
}

/** The value between two keys at frame t. */
function between(a: Key, b: Key, t: number): number {
  if (a.mode === 'hold') return a.v;
  const p = (t - a.t) / (b.t - a.t);
  if (a.mode === 'linear') return a.v + (b.v - a.v) * p;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) / 2;
    if (cubic(0, a.out.x, 1 - b.into.x, 1, mid) < p) lo = mid;
    else hi = mid;
  }
  return cubic(a.v, a.v + a.out.y, b.v + b.into.y, b.v, (lo + hi) / 2);
}

function valueAt(keys: Key[], t: number): number {
  if (keys.length === 0) return 0;
  if (t <= keys[0].t) return keys[0].v;
  for (let i = 0; i < keys.length - 1; i += 1) {
    if (t < keys[i + 1].t) return between(keys[i], keys[i + 1], t);
  }
  return keys[keys.length - 1].v;
}

/** Four numbers, the way every motion tool writes an ease. */
type Ease = [number, number, number, number];

function easeOf(a: Key, b: Key): Ease | null {
  const rise = b.v - a.v;
  if (Math.abs(rise) < 0.001) return null;
  if (a.mode === 'linear') return [0.33, 0.33, 0.67, 0.67];
  return [a.out.x, a.out.y / rise, 1 - b.into.x, 1 + b.into.y / rise];
}

function withEase(keys: Key[], at: number, ease: Ease): Key[] {
  const rise = keys[at + 1].v - keys[at].v;
  return keys.map((k, i) => {
    if (i === at) {
      return {...k, mode: 'bezier', smooth: false, out: {x: ease[0], y: ease[1] * rise}};
    }
    if (i === at + 1) return {...k, smooth: false, into: {x: 1 - ease[2], y: (ease[3] - 1) * rise}};
    return k;
  });
}

/**
 * Moves a key. Smooth keys keep their slope, so the value never kinks. Keys
 * shaped by an ease keep that ease, stretched to the new distance.
 */
function moveKey(keys: Key[], at: number, t: number, v: number): Key[] {
  const old = keys[at];
  const stretch = (k: Key, other: Key | undefined) => {
    if (other == null) return 1;
    if (k.smooth) return (other.t - t) / (other.t - old.t);
    const rise = other.v - old.v;
    return Math.abs(rise) < 0.001 ? 1 : (other.v - v) / rise;
  };
  return keys.map((k, i) => {
    if (i === at) {
      const back = stretch(k, keys[at - 1]);
      const ahead = stretch(k, keys[at + 1]);
      return {
        ...k,
        t,
        v,
        into: {x: k.into.x, y: k.into.y * back},
        out: {x: k.out.x, y: k.out.y * ahead},
      };
    }
    if (i === at - 1) return {...k, out: {x: k.out.x, y: k.out.y * stretch(k, k)}};
    if (i === at + 1) return {...k, into: {x: k.into.x, y: k.into.y * stretch(k, k)}};
    return k;
  });
}

/** Moves one handle. On a smooth key the opposite handle turns to match. */
function moveHandle(keys: Key[], at: number, side: 'into' | 'out', reach: Handle): Key[] {
  const k = keys[at];
  const before = keys[at - 1];
  const after = keys[at + 1];
  const next = {...k, [side]: reach};
  if (k.smooth && before != null && after != null) {
    const past = k.t - before.t;
    const ahead = after.t - k.t;
    if (side === 'out' && reach.x > 0.02) {
      next.into = {x: k.into.x, y: (-reach.y / (reach.x * ahead)) * k.into.x * past};
    }
    if (side === 'into' && reach.x > 0.02) {
      next.out = {x: k.out.x, y: (-reach.y / (reach.x * past)) * k.out.x * ahead};
    }
  }
  return keys.map((other, i) => {
    if (i === at) return next;
    if (side === 'into' && i === at - 1 && other.mode !== 'hold') return {...other, mode: 'bezier'};
    return other;
  });
}

/** Cuts a key into the curve at frame t without changing its shape. */
function splitAt(keys: Key[], t: number, id: string): Key[] {
  const at = keys.findIndex((k, i) => k.t < t && i < keys.length - 1 && keys[i + 1].t > t);
  const v = Math.round(valueAt(keys, t) * 10) / 10;
  if (at === -1 || keys[at].mode !== 'bezier') {
    const mode = at === -1 ? 'bezier' : keys[at].mode;
    const plain = key(id, t, v, [0.33, 0], [0.33, 0], {mode, smooth: false});
    return [...keys, plain].sort((a, b) => a.t - b.t);
  }
  const a = keys[at];
  const b = keys[at + 1];
  const p = (t - a.t) / (b.t - a.t);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 26; i += 1) {
    const mid = (lo + hi) / 2;
    if (cubic(0, a.out.x, 1 - b.into.x, 1, mid) < p) lo = mid;
    else hi = mid;
  }
  const mix = (m: Handle, n: Handle): Handle => ({
    x: m.x + (n.x - m.x) * lo,
    y: m.y + (n.y - m.y) * lo,
  });
  const p0 = {x: 0, y: a.v};
  const p1 = {x: a.out.x, y: a.v + a.out.y};
  const p2 = {x: 1 - b.into.x, y: b.v + b.into.y};
  const p3 = {x: 1, y: b.v};
  const [q0, q1, q2] = [mix(p0, p1), mix(p1, p2), mix(p2, p3)];
  const [r0, r1] = [mix(q0, q1), mix(q1, q2)];
  const added: Key = {
    id,
    t,
    v,
    mode: 'bezier',
    smooth: true,
    into: {x: (p - r0.x) / p, y: r0.y - v},
    out: {x: (r1.x - p) / (1 - p), y: r1.y - v},
  };
  return [
    ...keys.slice(0, at),
    {...a, out: {x: q0.x / p, y: q0.y - a.v}},
    added,
    {...b, into: {x: (1 - q2.x) / (1 - p), y: q2.y - b.v}},
    ...keys.slice(at + 2),
  ];
}

/** Sets the value at frame t, adding a key there if there is none. */
function putKey(keys: Key[], t: number, v: number, id: string): Key[] {
  const list = keys.some(k => k.t === t) ? keys : splitAt(keys, t, id);
  return moveKey(list, list.findIndex(k => k.t === t), t, v);
}

interface EasePreset {
  name: string;
  ease: Ease | 'hold' | 'linear';
}

const EASES: EasePreset[] = [
  {name: 'Linear', ease: 'linear'},
  {name: 'Smooth', ease: [0.42, 0, 0.58, 1]},
  {name: 'Glide', ease: [0.76, 0, 0.24, 1]},
  {name: 'Ease in', ease: [0.55, 0, 1, 0.45]},
  {name: 'Ease out', ease: [0, 0.55, 0.45, 1]},
  {name: 'Snap', ease: [0.16, 1, 0.3, 1]},
  {name: 'Overshoot', ease: [0.34, 1.56, 0.64, 1]},
  {name: 'Wind up', ease: [0.36, -0.42, 0.5, 1]},
  {name: 'Hold', ease: 'hold'},
];

function sameEase(a: Ease, b: Ease): boolean {
  return a.every((v, i) => Math.abs(v - b[i]) < 0.02);
}

// ============= FORMATTING =============

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
const stamp = (t: number) => \`\${two(t / FPS)}:\${two(Math.floor(t) % FPS)}\`;

function show(prop: Prop, v: number): string {
  const r = Math.round(v * 10) / 10;
  const text = Math.abs(r) >= 100 ? String(Math.round(r)) : r.toFixed(1).replace('.0', '');
  return prop.unit === 'px' ? \`\${text} px\` : \`\${text}\${prop.unit}\`;
}

function niceStep(span: number, lines: number): number {
  const rough = span / lines;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const f = rough / mag;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mag;
}

// ============= STYLES =============

const BRAND = {
  '--ke-brand': 'light-dark(#6a35c9, #b99bff)',
  '--ke-brand-soft': 'light-dark(#efe8fc, #2b2142)',
  '--ke-ring': 'light-dark(#7a45d8, #a884ff)',
  '--ke-x': 'light-dark(#cf3b4a, #ff8089)',
  '--ke-y': 'light-dark(#1f8a4c, #58d38a)',
  '--ke-scale': 'light-dark(#2068cf, #74afff)',
  '--ke-turn': 'light-dark(#b06a05, #f5b74f)',
  '--ke-fade': 'light-dark(#7a45d8, #b99bff)',
} as CSSProperties;

const RULER = 28;
const LANE = 34;

const MID = '@media (max-width: 1079px)';
const NARROW = '@media (max-width: 759px)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  // ---- shared editor chrome ----
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 14},
  mark: {width: 26, height: 26, flexShrink: 0},
  quiet: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  gap: {flex: 1, minWidth: 0},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  num: {fontVariantNumeric: 'tabular-nums'},
  art: {display: 'block', width: '100%', height: '100%'},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},

  // ---- frame ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 316px',
      [MID]: 'minmax(0, 1fr) 268px',
      [NARROW]: 'minmax(0, 1fr)',
    },
  },
  work: {
    display: 'grid',
    minWidth: 0,
    minHeight: 0,
    gridTemplateColumns: 'minmax(0, 1fr)',
    gridTemplateRows: {
      default: 'minmax(0, 1fr) 48px minmax(0, 408px)',
      [NARROW]: 'auto 48px auto minmax(0, 1fr) auto',
    },
  },

  // ---- stage ----
  stageWrap: {
    minHeight: 0,
    padding: {default: '14px 14px 4px', [NARROW]: 0},
  },
  stage: {
    containerType: {default: 'size', [NARROW]: 'inline-size'},
    display: 'grid',
    placeItems: 'center',
    height: {default: '100%', [NARROW]: 'auto'},
    borderRadius: {default: 10, [NARROW]: 0},
    backgroundColor: '#07131a',
    overflow: 'hidden',
  },
  picture: {
    position: 'relative',
    width: {default: 'min(100cqw, 177.778cqh)', [NARROW]: '100cqw'},
    aspectRatio: '16 / 9',
    touchAction: 'none',
  },
  layer: {cursor: 'grab', outline: 'none', ':active': {cursor: 'grabbing'}},

  // ---- transport ----
  transport: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 4, [NARROW]: 2},
    paddingInline: {default: 14, [NARROW]: 10},
    minWidth: 0,
  },
  tc: {
    marginInline: 8,
    fontSize: 15,
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },

  // ---- board ----
  board: {
    display: 'grid',
    minHeight: 0,
    gridTemplateColumns: {default: '264px minmax(0, 1fr)', [MID]: '224px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  names: {
    paddingBlockStart: RULER,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    minWidth: 0,
  },
  nameRow: {
    display: 'flex',
    alignItems: 'center',
    height: LANE,
    paddingInlineEnd: 6,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    boxSizing: 'border-box',
  },
  nameOn: {backgroundColor: 'var(--ke-brand-soft)'},
  nameHit: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    flex: 1,
    minWidth: 0,
    height: '100%',
    paddingInline: '14px 6px',
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  dot: {width: 9, height: 9, borderRadius: 5, flexShrink: 0},
  live: {
    marginInlineStart: 'auto',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  step: {
    display: 'grid',
    placeItems: 'center',
    width: 20,
    height: 26,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: {default: 'var(--color-text-secondary)', ':disabled': 'var(--color-text-disabled)'},
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  legend: {
    display: 'grid',
    alignContent: 'start',
    gap: 3,
    padding: 14,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    lineHeight: '18px',
  },
  legendTitle: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  canvas: {position: 'relative', minWidth: 0, minHeight: 0, overflow: 'hidden', touchAction: 'none'},
  svg: {position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit'},
  scrub: {cursor: 'ew-resize'},
  keyShape: {
    cursor: 'grab',
    outline: 'none',
    stroke: {default: 'transparent', ':focus-visible': 'var(--color-accent)'},
  },
  grabbable: {cursor: 'grab', outline: 'none'},

  // ---- key panel ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
    minHeight: 0,
    padding: 16,
    overflowY: 'auto',
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  sideHead: {display: 'flex', alignItems: 'center', gap: 9, minHeight: 28},
  h2: {
    margin: 0,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10},
  h3: {
    margin: 0,
    marginBlockEnd: 8,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  eases: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'none'},
    gridAutoFlow: {default: 'row', [NARROW]: 'column'},
    gridAutoColumns: {default: 'auto', [NARROW]: '86px'},
    gap: 6,
    overflowX: {default: 'visible', [NARROW]: 'auto'},
    scrollbarWidth: 'none',
    paddingInline: {default: 0, [NARROW]: 12},
  },
  ease: {
    display: 'grid',
    justifyItems: 'center',
    gap: 2,
    paddingBlock: '8px 6px',
    paddingInline: 2,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    whiteSpace: 'nowrap',
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.45},
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  easeOn: {
    boxShadow: 'inset 0 0 0 2px var(--ke-ring)',
    backgroundColor: 'var(--ke-brand-soft)',
    fontWeight: 600,
  },
  easeArt: {width: 44, height: 34, display: 'block', overflow: 'visible'},
  box: {
    display: 'block',
    width: '100%',
    borderRadius: 12,
    backgroundColor: 'var(--color-background-muted)',
    touchAction: 'none',
  },
  boxNote: {
    marginBlock: '8px 0',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  foot: {display: 'grid', gap: 14, marginBlockStart: 'auto'},

  // ---- phone ----
  chips: {
    display: 'flex',
    gap: 4,
    paddingInline: 10,
    paddingBlockEnd: 6,
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  chip: {
    flex: 'none',
    height: 40,
    paddingInline: 12,
    borderRadius: 10,
  },
  chipOn: {backgroundColor: 'var(--ke-brand-soft)'},
  phoneEases: {
    paddingBlock: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
});

// ============= STAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#7a45d8" />
      <path d="M6 19c6.4 0 5.6-12 14-12" stroke="#e4d6ff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M6 15.6l3.4 3.4L6 22.4 2.6 19z" fill="#fff" transform="translate(1 -.6)" />
      <path d="M20 3.6L23.4 7 20 10.4 16.6 7z" fill="#fff" transform="translate(-1 .6)" />
    </svg>
  );
}

function Boat() {
  return (
    <g>
      <path d="M-11 30C-16 52-22 72-30 92c14-16 22-34 27-54zM11 30c5 22 11 42 19 62-14-16-22-34-27-54z" fill="#dff5ee" opacity="0.5" />
      <path d="M0-40c13 13 17 31 16 50l-3 24h-26l-3-24c-1-19 3-37 16-50z" fill="#04141c" opacity="0.4" transform="translate(5 5)" />
      <path d="M0-40c13 13 17 31 16 50l-3 24h-26l-3-24c-1-19 3-37 16-50z" fill="#fbf5e6" />
      <path d="M0-31c9 11 12 26 11 41l-3 19H-8l-3-19c-1-15 2-30 11-41z" fill="#c07c4a" />
      <rect x="-8.5" y="-7" width="17" height="19" rx="4" fill="#cf402f" />
      <rect x="-6" y="-4.6" width="12" height="6" rx="2" fill="#17323f" />
      <circle cx="0" cy="22" r="3.6" fill="#f0b840" />
    </g>
  );
}

const PLACES: Array<[number, number, string, 'start' | 'middle' | 'end']> = [
  [22, 256, 'Skarholm', 'start'],
  [622, 30, 'North Light', 'end'],
  [315, 202, 'The Tooth', 'middle'],
];

function Stage({
  tracks,
  t,
  selected,
  onDrag,
  onDragStart,
}: {
  tracks: Tracks;
  t: number;
  selected: string | null;
  onDrag: (x: number, y: number) => void;
  onDragStart: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const grab = useRef<[number, number]>([0, 0]);
  const spot = (at: number): [number, number] => [
    valueAt(tracks.x, at) / 3,
    valueAt(tracks.y, at) / 3,
  ];
  const [x, y] = spot(t);
  const path = useMemo(() => {
    const points = Array.from({length: FRAMES / 3 + 1}, (_, i) => i * 3).map(at => ({
      at,
      x: valueAt(tracks.x, at) / 3,
      y: valueAt(tracks.y, at) / 3,
    }));
    return points.filter(
      (p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.05,
    );
  }, [tracks.x, tracks.y]);
  const sailed = path.filter(p => p.at < t);
  const marks = [...new Set([...tracks.x, ...tracks.y].map(k => k.t))];
  const chosen = [...tracks.x, ...tracks.y].find(k => k.id === selected)?.t;
  const scale = valueAt(tracks.scale, t) / 100;
  const turn = valueAt(tracks.turn, t);
  const reach = 46 * scale;
  const where = (e: ReactPointerEvent): [number, number] => {
    const box = svg.current?.getBoundingClientRect();
    if (box == null) return [0, 0];
    return [
      ((e.clientX - box.left) / box.width) * 640,
      ((e.clientY - box.top) / box.height) * 360,
    ];
  };
  return (
    <svg ref={svg} viewBox="0 0 640 360" {...stylex.props(s.picture)} role="group" aria-label="Stage">
      <use href="#shot-chart" />
      <g fontFamily="Figtree, system-ui, sans-serif" fontSize="11" fontWeight="600" fill="#5d4a25">
        {PLACES.map(([px, py, name, anchor]) => (
          <text
            key={name}
            x={px}
            y={py}
            textAnchor={anchor}
            stroke="#e7d9b4"
            strokeWidth="5"
            strokeLinejoin="round"
            paintOrder="stroke">
            {name}
          </text>
        ))}
      </g>
      {sailed.length > 1 && (
        <path
          d={\`M\${[...sailed.map(p => \`\${p.x} \${p.y}\`), \`\${x} \${y}\`].join('L')}\`}
          fill="none"
          stroke="#ffb45e"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.75"
        />
      )}
      <g fill="#d9c8ff">
        {path.map(p => (
          <circle key={p.at} cx={p.x} cy={p.y} r="1.15" opacity="0.9" />
        ))}
      </g>
      {marks.map(at => {
        const [mx, my] = spot(at);
        const isOn = at === chosen;
        return (
          <rect
            key={at}
            x={mx - 3.6}
            y={my - 3.6}
            width="7.2"
            height="7.2"
            transform={\`rotate(45 \${mx} \${my})\`}
            fill={isOn ? '#ffffff' : '#a884ff'}
            stroke={isOn ? '#7a45d8' : '#1b1130'}
            strokeWidth={isOn ? 2 : 1}
          />
        );
      })}
      <g transform={\`translate(\${x} \${y})\`}>
        <g transform={\`rotate(\${turn}) scale(\${scale})\`} opacity={valueAt(tracks.fade, t) / 100}>
          <Boat />
        </g>
        <g transform={\`rotate(\${turn})\`}>
          <rect
            x={-20 * scale}
            y={-44 * scale}
            width={40 * scale}
            height={82 * scale}
            fill="transparent"
            stroke="#a884ff"
            strokeWidth="1.2"
          />
          {[
            [-20, -44],
            [20, -44],
            [-20, 38],
            [20, 38],
          ].map(([cx, cy]) => (
            <rect
              key={\`\${cx}\${cy}\`}
              x={cx * scale - 2.4}
              y={cy * scale - 2.4}
              width="4.8"
              height="4.8"
              fill="#ffffff"
              stroke="#7a45d8"
              strokeWidth="1"
            />
          ))}
        </g>
        <circle
          r={Math.max(24, reach)}
          fill="transparent"
          role="button"
          tabIndex={-1}
          aria-label="Move the boat"
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const [px, py] = where(e);
            grab.current = [x - px, y - py];
            onDragStart();
          }}
          onPointerMove={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const [px, py] = where(e);
            onDrag(
              Math.round(clamp(px + grab.current[0], 0, 640) * 3),
              Math.round(clamp(py + grab.current[1], 0, 360) * 3),
            );
          }}
          {...stylex.props(s.layer)}
        />
      </g>
    </svg>
  );
}

// ============= BOARD =============

/** Linear keys are diamonds, eased keys are hourglasses, holds are squares. */
function keyPath(mode: Mode, r: number): string {
  if (mode === 'hold') return \`M\${-r + 1} \${-r + 1}h\${2 * r - 2}v\${2 * r - 2}h\${2 - 2 * r}z\`;
  if (mode === 'linear') return \`M0 \${-r - 0.5}L\${r + 0.5} 0 0 \${r + 0.5} \${-r - 0.5} 0z\`;
  return \`M\${-r} \${-r}H\${r}L\${r * 0.28} 0 \${r} \${r}H\${-r}L\${-r * 0.28} 0z\`;
}

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el == null) return undefined;
    const read = () => setSize([el.clientWidth, el.clientHeight]);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return {ref, width: size[0], height: size[1]};
}

type Grip =
  | {kind: 'scrub'}
  | {kind: 'key'; prop: PropId; at: number; free: boolean; from: Key[]}
  | {kind: 'handle'; at: number; side: 'into' | 'out'; from: Key[]};

function Board({
  tracks,
  t,
  open,
  selected,
  view,
  isSnapping,
  isPhone,
  onSeek,
  onSelect,
  onGrab,
  onEdit,
  onAdd,
}: {
  tracks: Tracks;
  t: number;
  open: Prop;
  selected: string | null;
  view: string;
  isSnapping: boolean;
  isPhone: boolean;
  onSeek: (t: number) => void;
  onSelect: (prop: PropId, id: string) => void;
  onGrab: () => void;
  onEdit: (prop: PropId, keys: Key[]) => void;
  onAdd: (prop: PropId, t: number) => void;
}) {
  const {ref, width, height} = useSize();
  const grip = useRef<Grip | null>(null);
  const [held, setHeld] = useState<[number, number] | null>(null);
  const lanes = isPhone ? [] : PROPS;
  const keys = tracks[open.id];
  const isSpeed = view === 'speed';
  const pad = 18;
  const gutter = isPhone ? 46 : 52;
  const xOf = (at: number) => gutter + (at / FRAMES) * (width - gutter - pad);
  const tOf = (x: number) => ((x - gutter) / (width - gutter - pad)) * FRAMES;
  const top = RULER + lanes.length * LANE;

  const samples = useMemo(() => {
    const list: Array<[number, number]> = [];
    for (let at = 0; at <= FRAMES; at += 1) {
      const v = valueAt(keys, at);
      list.push([at, v]);
    }
    if (!isSpeed) return list;
    return list.map(([at, v], i): [number, number] => {
      const next = list[Math.min(i + 1, list.length - 1)][1];
      return [at, Math.abs(next - v) * FPS];
    });
  }, [keys, isSpeed]);

  // The scale follows the curve, but holds still while something is dragged.
  const fit = useMemo((): [number, number] => {
    const all = samples.map(p => p[1]);
    if (!isSpeed) {
      keys.forEach((k, i) => {
        if (i > 0 && keys[i - 1].mode === 'bezier') all.push(k.v + k.into.y);
        if (i < keys.length - 1 && k.mode === 'bezier') all.push(k.v + k.out.y);
      });
    }
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    const room = Math.max((hi - lo) * 0.14, open.unit === 'px' ? 30 : 6);
    return isSpeed ? [0, hi + room] : [lo - room, hi + room];
  }, [samples, keys, isSpeed, open.unit]);
  const [lo, hi] = held ?? fit;
  const plot = Math.max(10, height - top - 16);
  const yOf = (v: number) => top + 8 + (1 - (v - lo) / (hi - lo)) * plot;
  const vOf = (y: number) => lo + (1 - (y - top - 8) / plot) * (hi - lo);

  const curve = \`M\${samples.map(([at, v]) => \`\${xOf(at).toFixed(1)} \${yOf(v).toFixed(1)}\`).join('L')}\`;
  const stepV = niceStep(hi - lo, isPhone ? 5 : 4);
  const lines: number[] = [];
  for (let v = Math.ceil(lo / stepV) * stepV; v <= hi; v += stepV) lines.push(v);

  const snap = (at: number): number => {
    const whole = Math.round(at);
    if (!isSnapping) return whole;
    const near = 7 / Math.max(1, xOf(1) - xOf(0));
    const targets = [Math.round(t), ...Array.from({length: 9}, (_, i) => i * FPS)];
    PROPS.forEach(p => {
      if (p.id !== open.id) tracks[p.id].forEach(k => targets.push(k.t));
    });
    const hit = targets
      .filter(x => Math.abs(x - at) < near)
      .sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    return hit ?? whole;
  };

  const point = (e: ReactPointerEvent): [number, number] => {
    const box = ref.current?.getBoundingClientRect();
    return box == null ? [0, 0] : [e.clientX - box.left, e.clientY - box.top];
  };
  const take = (e: ReactPointerEvent, next: Grip) => {
    e.stopPropagation();
    ref.current?.setPointerCapture(e.pointerId);
    grip.current = next;
    if (next.kind !== 'scrub') {
      setHeld(fit);
      onGrab();
    }
  };
  const onMove = (e: ReactPointerEvent) => {
    const g = grip.current;
    if (g == null) return;
    const [x, y] = point(e);
    if (g.kind === 'scrub') {
      onSeek(clamp(Math.round(tOf(x)), 0, FRAMES));
      return;
    }
    // Always work from the keys as they were when grabbed, so nothing drifts.
    const track = g.from;
    const k = track[g.at];
    const before = track[g.at - 1];
    const after = track[g.at + 1];
    if (k == null) return;
    if (g.kind === 'key') {
      const prop = PROPS.find(p => p.id === g.prop) ?? open;
      const at = clamp(
        snap(tOf(x)),
        before == null ? 0 : before.t + 1,
        after == null ? FRAMES : after.t - 1,
      );
      const v = g.free ? clamp(Math.round(vOf(y) * 10) / 10, prop.min, prop.max) : k.v;
      onEdit(g.prop, moveKey(track, g.at, at, v));
      return;
    }
    if (g.side === 'out' && after != null) {
      const reach = clamp((tOf(x) - k.t) / (after.t - k.t), 0, 1);
      onEdit(open.id, moveHandle(track, g.at, 'out', {x: reach, y: vOf(y) - k.v}));
    }
    if (g.side === 'into' && before != null) {
      const reach = clamp((k.t - tOf(x)) / (k.t - before.t), 0, 1);
      onEdit(open.id, moveHandle(track, g.at, 'into', {x: reach, y: vOf(y) - k.v}));
    }
  };
  const onUp = () => {
    grip.current = null;
    setHeld(null);
  };
  const nudge = (e: ReactKeyboardEvent, prop: Prop, at: number, free: boolean) => {
    const track = tracks[prop.id];
    const k = track[at];
    const big = e.shiftKey ? 10 : 1;
    const dt = {ArrowLeft: -big, ArrowRight: big}[e.key] ?? 0;
    const dv = free ? ({ArrowUp: big, ArrowDown: -big}[e.key] ?? 0) : 0;
    if (dt === 0 && dv === 0) return;
    e.preventDefault();
    e.stopPropagation();
    onGrab();
    const next = clamp(
      k.t + dt,
      at === 0 ? 0 : track[at - 1].t + 1,
      at === track.length - 1 ? FRAMES : track[at + 1].t - 1,
    );
    onEdit(prop.id, moveKey(track, at, next, clamp(k.v + dv, prop.min, prop.max)));
  };

  const chosen = keys.findIndex(k => k.id === selected);
  const floor = height - 8;
  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      {...stylex.props(s.canvas)}>
      {width > 0 && (
        <svg width={width} height={height} {...stylex.props(s.svg)}>
          <defs>
            <linearGradient id="ke-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={open.color} stopOpacity="0.2" />
              <stop offset="1" stopColor={open.color} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* seconds, shared by the lanes and the curve */}
          {Array.from({length: 9}, (_, i) => (
            <g key={i}>
              <path
                d={\`M\${xOf(i * FPS)} \${RULER - 6}V\${height}\`}
                stroke="var(--color-border)"
                strokeWidth="1"
              />
              <text
                x={xOf(i * FPS)}
                y={17}
                textAnchor="middle"
                fontSize="12"
                fill="var(--color-text-secondary)">
                {i} s
              </text>
            </g>
          ))}

          {/* lanes */}
          {lanes.map((p, row) => {
            const y = RULER + row * LANE;
            const mid = y + LANE / 2;
            const isOpen = p.id === open.id;
            return (
              <g key={p.id}>
                <rect
                  x="0"
                  y={y}
                  width={width}
                  height={LANE}
                  fill={isOpen ? 'var(--ke-brand-soft)' : 'transparent'}
                  opacity="0.6"
                />
                <path d={\`M0 \${y + 0.5}H\${width}\`} stroke="var(--color-border)" />
                {tracks[p.id].slice(0, -1).map((k, i) => {
                  const next = tracks[p.id][i + 1];
                  const isFlat = Math.abs(next.v - k.v) < 0.001 || k.mode === 'hold';
                  return (
                    <path
                      key={k.id}
                      d={\`M\${xOf(k.t)} \${mid}H\${xOf(next.t)}\`}
                      stroke={isFlat ? 'var(--color-border-emphasized)' : p.color}
                      strokeWidth={isFlat ? 1.5 : 3}
                      opacity={isFlat ? 1 : 0.38}
                    />
                  );
                })}
                {tracks[p.id].map((k, i) => (
                  <g
                    key={k.id}
                    transform={\`translate(\${xOf(k.t)} \${mid})\`}
                    role="button"
                    tabIndex={0}
                    aria-label={\`\${p.name} key at \${stamp(k.t)}, \${show(p, k.v)}\`}
                    aria-pressed={k.id === selected}
                    onFocus={() => onSelect(p.id, k.id)}
                    onKeyDown={e => nudge(e, p, i, false)}
                    onPointerDown={e => {
                      onSelect(p.id, k.id);
                      take(e, {kind: 'key', prop: p.id, at: i, free: false, from: tracks[p.id]});
                    }}
                    {...stylex.props(s.keyShape)}>
                    <circle r="12" fill="transparent" stroke="none" />
                    <circle r="10.5" fill="none" strokeWidth="2" />
                    <path
                      d={keyPath(k.mode, 5.5)}
                      fill={k.id === selected ? 'var(--color-background-surface)' : p.color}
                      stroke={p.color}
                      strokeWidth={k.id === selected ? 2.4 : 1}
                      strokeLinejoin="round"
                    />
                  </g>
                ))}
              </g>
            );
          })}

          {/* curve */}
          <path d={\`M0 \${top + 0.5}H\${width}\`} stroke="var(--color-border)" />
          {lines.map(v => (
            <g key={v}>
              <path
                d={\`M\${gutter} \${yOf(v)}H\${width}\`}
                stroke="var(--color-border)"
                strokeDasharray="2 4"
              />
              <text
                x={gutter - 10}
                y={yOf(v) + 4}
                textAnchor="end"
                fontSize="12"
                fill="var(--color-text-secondary)"
                style={{fontVariantNumeric: 'tabular-nums'}}>
                {Math.round(v)}
              </text>
            </g>
          ))}
          <rect
            x="0"
            y={top}
            width={width}
            height={Math.max(0, height - top)}
            fill="transparent"
            onPointerDown={e => {
              take(e, {kind: 'scrub'});
              onSeek(clamp(Math.round(tOf(point(e)[0])), 0, FRAMES));
            }}
            onDoubleClick={() => onAdd(open.id, Math.round(t))}
          />
          <g pointerEvents="none">
            <path d={\`\${curve}L\${xOf(FRAMES)} \${floor}L\${xOf(0)} \${floor}z\`} fill="url(#ke-fill)" />
            <path d={curve} fill="none" stroke={open.color} strokeWidth="2.6" strokeLinejoin="round" />
          </g>

          {/* handles of the selected key, and the ones that answer them */}
          {!isSpeed &&
            keys.map((k, i) => {
              const before = keys[i - 1];
              const after = keys[i + 1];
              const near = chosen === -1 ? [] : [chosen - 1, chosen, chosen + 1];
              if (!near.includes(i)) return null;
              const sides: Array<['into' | 'out', number, number]> = [];
              if (after != null && k.mode === 'bezier' && i !== chosen + 1) {
                sides.push(['out', k.t + k.out.x * (after.t - k.t), k.v + k.out.y]);
              }
              if (before != null && before.mode === 'bezier' && i !== chosen - 1) {
                sides.push(['into', k.t - k.into.x * (k.t - before.t), k.v + k.into.y]);
              }
              return sides.map(([side, ht, hv]) => (
                <g key={\`\${k.id}\${side}\`}>
                  <path
                    d={\`M\${xOf(k.t)} \${yOf(k.v)}L\${xOf(ht)} \${yOf(hv)}\`}
                    stroke="var(--color-text-secondary)"
                    strokeWidth="1.4"
                  />
                  <g
                    transform={\`translate(\${xOf(ht)} \${yOf(hv)})\`}
                    onPointerDown={e => take(e, {kind: 'handle', at: i, side, from: keys})}
                    {...stylex.props(s.grabbable)}>
                    <circle r={isPhone ? 22 : 13} fill="transparent" />
                    <circle
                      r={isPhone ? 6.5 : 5}
                      fill="var(--color-background-surface)"
                      stroke={open.color}
                      strokeWidth="2.2"
                    />
                  </g>
                </g>
              ));
            })}

          {/* keys on the curve */}
          {!isSpeed &&
            keys.map((k, i) => (
              <g
                key={k.id}
                transform={\`translate(\${xOf(k.t)} \${yOf(k.v)})\`}
                role="button"
                tabIndex={0}
                aria-label={\`\${open.name} key at \${stamp(k.t)}, \${show(open, k.v)}\`}
                aria-pressed={k.id === selected}
                onFocus={() => onSelect(open.id, k.id)}
                onKeyDown={e => nudge(e, open, i, true)}
                onPointerDown={e => {
                  onSelect(open.id, k.id);
                  take(e, {kind: 'key', prop: open.id, at: i, free: true, from: keys});
                }}
                {...stylex.props(s.keyShape)}>
                <circle r={isPhone ? 22 : 14} fill="transparent" stroke="none" />
                <circle r="12.5" fill="none" strokeWidth="2" />
                <path
                  d={\`M0-7.5L7.5 0 0 7.5-7.5 0z\`}
                  fill={k.id === selected ? 'var(--color-background-surface)' : open.color}
                  stroke={k.id === selected ? open.color : 'var(--color-background-surface)'}
                  strokeWidth={k.id === selected ? 3 : 2}
                  strokeLinejoin="round"
                />
              </g>
            ))}

          {/* ruler hit area and playhead */}
          <rect
            x="0"
            y="0"
            width={width}
            height={RULER}
            fill="transparent"
            onPointerDown={e => {
              take(e, {kind: 'scrub'});
              onSeek(clamp(Math.round(tOf(point(e)[0])), 0, FRAMES));
            }}
            {...stylex.props(s.scrub)}
          />
          <g transform={\`translate(\${xOf(t)} 0)\`} pointerEvents="none">
            <path d={\`M0 \${RULER - 8}V\${height}\`} stroke="#e8483c" strokeWidth="1.6" />
            <path d="M-6.5 6.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v8.5L0 22.5-6.5 15z" fill="#e8483c" />
            <circle
              cy={yOf(samples[clamp(Math.round(t), 0, FRAMES)][1])}
              r="4.5"
              fill="#e8483c"
              stroke="var(--color-background-surface)"
              strokeWidth="2"
            />
          </g>
        </svg>
      )}
    </div>
  );
}

// ============= EASES =============

function easePath(ease: Ease | 'hold' | 'linear', w: number, h: number): string {
  if (ease === 'hold') return \`M0 \${h}H\${w}V0\`;
  if (ease === 'linear') return \`M0 \${h}L\${w} 0\`;
  const [a, b, c, d] = ease;
  return \`M0 \${h}C\${a * w} \${h - b * h} \${c * w} \${h - d * h} \${w} 0\`;
}

function EaseGrid({
  current,
  isLocked,
  onPick,
}: {
  current: Ease | 'hold' | 'linear' | null;
  isLocked: boolean;
  onPick: (ease: Ease | 'hold' | 'linear') => void;
}) {
  return (
    <div role="group" aria-label="Ease to the next key" {...stylex.props(s.eases)}>
      {EASES.map(e => {
        const isOn =
          typeof e.ease === 'string'
            ? current === e.ease
            : current != null && typeof current !== 'string' && sameEase(current, e.ease);
        return (
          <EaseTile key={e.name} preset={e} isOn={isOn} isLocked={isLocked} onPick={onPick} />
        );
      })}
    </div>
  );
}

function EaseTile({
  preset,
  isOn,
  isLocked,
  onPick,
}: {
  preset: EasePreset;
  isOn: boolean;
  isLocked: boolean;
  onPick: (ease: Ease | 'hold' | 'linear') => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      disabled={isLocked}
      onClick={() => onPick(preset.ease)}
      {...stylex.props(s.ease, isOn && s.easeOn)}>
      <svg viewBox="-2 -8 48 42" aria-hidden="true" {...stylex.props(s.easeArt)}>
        <path d="M0 26H44M0 0H44" stroke="var(--color-border-emphasized)" strokeWidth="1" />
        <path
          d={easePath(preset.ease, 44, 26)}
          fill="none"
          stroke={isOn ? 'var(--ke-brand)' : 'var(--color-text-secondary)'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {preset.name}
    </button>
  );
}

/** The ease on its own square: time across, change upward. */
function EaseBox({
  ease,
  progress,
  onGrab,
  onChange,
}: {
  ease: Ease;
  progress: number | null;
  onGrab: () => void;
  onChange: (ease: Ease) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  // Tall enough that a handle at -0.6 or 1.6 still sits whole inside the box.
  const [w, h, px, py] = [220, 80, 32, 60];
  const X = (v: number) => px + v * w;
  const Y = (v: number) => py + (1 - v) * h;
  const drag = (which: 0 | 1) => (e: ReactPointerEvent<SVGGElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = svg.current?.getBoundingClientRect();
    if (box == null) return;
    const k = 284 / box.width;
    const x = Math.round(clamp(((e.clientX - box.left) * k - px) / w, 0, 1) * 100) / 100;
    const y = Math.round(clamp(1 - ((e.clientY - box.top) * k - py) / h, -0.6, 1.6) * 100) / 100;
    onChange(which === 0 ? [x, y, ease[2], ease[3]] : [ease[0], ease[1], x, y]);
  };
  const move = (which: 0 | 1) => (e: ReactKeyboardEvent) => {
    const d = {ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05]}[
      e.key
    ];
    if (d == null) return;
    e.preventDefault();
    e.stopPropagation();
    onGrab();
    const next = [...ease] as Ease;
    next[which * 2] = clamp(next[which * 2] + d[0], 0, 1);
    next[which * 2 + 1] = clamp(next[which * 2 + 1] + d[1], -0.6, 1.6);
    onChange(next);
  };
  const ends: Array<[number, number, number, number]> = [
    [0, 0, ease[0], ease[1]],
    [1, 1, ease[2], ease[3]],
  ];
  return (
    <svg ref={svg} viewBox="0 0 284 200" {...stylex.props(s.box)}>
      <path
        d={\`M\${X(0)} \${Y(0)}H\${X(1)}M\${X(0)} \${Y(1)}H\${X(1)}\`}
        stroke="var(--color-border-emphasized)"
      />
      <path d={\`M\${X(0)} \${Y(0)}L\${X(1)} \${Y(1)}\`} stroke="var(--color-border-emphasized)" strokeDasharray="3 5" />
      {progress != null && (
        <path d={\`M\${X(progress)} 14V186\`} stroke="#e8483c" strokeWidth="1.4" />
      )}
      <path
        d={\`M\${X(0)} \${Y(0)}C\${X(ease[0])} \${Y(ease[1])} \${X(ease[2])} \${Y(ease[3])} \${X(1)} \${Y(1)}\`}
        fill="none"
        stroke="var(--ke-ring)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      {ends.map(([ax, ay, bx, by], i) => (
        <g key={ax}>
          <path d={\`M\${X(ax)} \${Y(ay)}L\${X(bx)} \${Y(by)}\`} stroke="var(--color-text-secondary)" strokeWidth="1.6" />
          <circle cx={X(ax)} cy={Y(ay)} r="4.5" fill="var(--color-text-primary)" />
          <g
            role="button"
            tabIndex={0}
            aria-label={i === 0 ? 'Leaving handle' : 'Arriving handle'}
            transform={\`translate(\${X(bx)} \${Y(by)})\`}
            onPointerDown={e => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onGrab();
            }}
            onPointerMove={drag(i === 0 ? 0 : 1)}
            onKeyDown={move(i === 0 ? 0 : 1)}
            {...stylex.props(s.keyShape)}>
            <circle r="16" fill="transparent" stroke="none" />
            <circle r="11" fill="none" strokeWidth="2" />
            <circle
              r="7"
              fill="var(--color-background-surface)"
              stroke="var(--ke-ring)"
              strokeWidth="3"
            />
          </g>
        </g>
      ))}
    </svg>
  );
}

// ============= PROPERTY ROWS =============

function KeyDiamond({isOn, color}: {isOn: boolean; color: string}) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M7 1.4L12.6 7 7 12.6 1.4 7z"
        fill={isOn ? color : 'none'}
        stroke={isOn ? color : 'currentColor'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NameRow({
  prop,
  keys,
  t,
  isOpen,
  onOpen,
  onSeek,
  onToggle,
}: {
  prop: Prop;
  keys: Key[];
  t: number;
  isOpen: boolean;
  onOpen: () => void;
  onSeek: (t: number) => void;
  onToggle: () => void;
}) {
  const now = Math.round(t);
  const before = [...keys].reverse().find(k => k.t < now);
  const after = keys.find(k => k.t > now);
  const isHere = keys.some(k => k.t === now);
  return (
    <div {...stylex.props(s.nameRow, isOpen && s.nameOn)}>
      <button type="button" aria-pressed={isOpen} onClick={onOpen} {...stylex.props(s.nameHit)}>
        <span {...stylex.props(s.dot)} style={{backgroundColor: prop.color}} />
        {prop.name}
        <span {...stylex.props(s.live)}>{show(prop, valueAt(keys, t))}</span>
      </button>
      <button
        type="button"
        aria-label={\`Previous \${prop.name} key\`}
        disabled={before == null}
        onClick={() => before != null && onSeek(before.t)}
        {...stylex.props(s.step)}>
        <Icon icon={ChevronLeftIcon} size="sm" color="inherit" />
      </button>
      <button
        type="button"
        aria-label={isHere ? \`Remove \${prop.name} key here\` : \`Add \${prop.name} key here\`}
        aria-pressed={isHere}
        onClick={onToggle}
        {...stylex.props(s.step)}>
        <KeyDiamond isOn={isHere} color={prop.color} />
      </button>
      <button
        type="button"
        aria-label={\`Next \${prop.name} key\`}
        disabled={after == null}
        onClick={() => after != null && onSeek(after.t)}
        {...stylex.props(s.step)}>
        <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
      </button>
    </div>
  );
}

// ============= PAGE =============

export default function VideoEditorKeyframeEditor() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [tracks, setTracks] = useState<Tracks>(START);
  const [past, setPast] = useState<Tracks[]>([]);
  const [future, setFuture] = useState<{at: Tracks | null; list: Tracks[]}>({at: null, list: []});
  const [t, setT] = useState(58);
  const [isPlaying, setIsPlaying] = useState(false);
  const [openId, setOpenId] = useState<PropId>('x');
  const [selected, setSelected] = useState<string | null>('x2');
  const [isSnapping, setIsSnapping] = useState(true);
  const [view, setView] = useState('value');
  const [made, setMade] = useState(0);
  /** The tracks as they were when a drag on the stage began. */
  const grabbed = useRef<Tracks>(START);

  const open = PROPS.find(p => p.id === openId) ?? PROPS[0];
  const keys = tracks[openId];
  const at = keys.findIndex(k => k.id === selected);
  const chosen: Key | undefined = keys[at];
  const next: Key | undefined = at === -1 ? undefined : keys[at + 1];

  // ---- history ----
  // Selecting a key also marks, so steps that changed nothing are skipped and
  // redo holds until something really moves.
  const ahead = future.at === tracks ? future.list : [];
  const canUndo = past.some(p => p !== tracks);
  const mark = useCallback(() => {
    setPast(list => (list[list.length - 1] === tracks ? list : [...list.slice(-40), tracks]));
  }, [tracks]);
  const undo = useCallback(() => {
    const steps = past.filter(p => p !== tracks);
    const last = steps[steps.length - 1];
    if (last == null) return;
    setFuture({at: last, list: [...(future.at === tracks ? future.list : []), tracks]});
    setPast(steps.slice(0, -1));
    setTracks(last);
  }, [past, future, tracks]);
  const redo = useCallback(() => {
    const last = future.list[future.list.length - 1];
    if (last == null || future.at !== tracks) return;
    setPast(list => [...list.filter(p => p !== tracks), tracks]);
    setFuture({at: last, list: future.list.slice(0, -1)});
    setTracks(last);
  }, [future, tracks]);
  const edit = (id: PropId, list: Key[]) => setTracks(all => ({...all, [id]: list}));

  const seek = useCallback((to: number) => {
    setIsPlaying(false);
    setT(clamp(to, 0, FRAMES));
  }, []);

  useEffect(() => {
    if (!isPlaying) return undefined;
    let last = 0;
    let frame = requestAnimationFrame(function step(now) {
      const passed = last === 0 ? 0 : (now - last) / 1000;
      last = now;
      setT(v => (v + passed * FPS) % FRAMES);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  const toggleKey = useCallback(
    (id: PropId) => {
      const now = Math.round(t);
      const track = tracks[id];
      const here = track.find(k => k.t === now);
      if (here != null && track.length === 1) return;
      mark();
      setOpenId(id);
      if (here != null) {
        edit(id, track.filter(k => k !== here));
        setSelected(null);
        return;
      }
      const name = \`new\${made}\`;
      setMade(made + 1);
      edit(id, splitAt(track, now, name));
      setSelected(name);
    },
    [t, tracks, mark, made],
  );

  const remove = useCallback(() => {
    if (chosen == null || keys.length === 1) return;
    mark();
    edit(openId, keys.filter(k => k.id !== chosen.id));
    setSelected(null);
  }, [chosen, keys, mark, openId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, [role="listbox"], [role="radiogroup"]') != null) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' && el.closest('button') == null) {
        e.preventDefault();
        setIsPlaying(on => !on);
      }
      if (e.key === 'ArrowLeft') seek(Math.round(t) - (e.shiftKey ? 10 : 1));
      if (e.key === 'ArrowRight') seek(Math.round(t) + (e.shiftKey ? 10 : 1));
      if (e.key === 'k') toggleKey(openId);
      if (e.key === 'Delete' || e.key === 'Backspace') remove();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, seek, t, toggleKey, openId, remove]);

  // Undo and redo can take the selected key away. Fall back to the nearest one.
  useEffect(() => {
    if (selected == null || keys.some(k => k.id === selected)) return;
    const near = [...keys].sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
    setSelected(near?.id ?? null);
  }, [keys, selected, t]);

  // ---- the selected ease ----
  const ease = chosen != null && next != null ? easeOf(chosen, next) : null;
  const current: Ease | 'hold' | 'linear' | null =
    chosen == null || next == null
      ? null
      : chosen.mode === 'bezier'
        ? ease
        : chosen.mode;
  const pick = (choice: Ease | 'hold' | 'linear') => {
    if (chosen == null || next == null) return;
    mark();
    if (typeof choice === 'string') {
      edit(openId, keys.map(k => (k === chosen ? {...k, mode: choice} : k)));
    } else {
      edit(openId, withEase(keys, at, choice));
    }
  };
  const progress =
    chosen != null && next != null && t >= chosen.t && t <= next.t
      ? (t - chosen.t) / (next.t - chosen.t)
      : null;

  const isOnKey = keys.some(k => k.t === Math.round(t));
  const total = PROPS.reduce((n, p) => n + tracks[p.id].length, 0);

  const moveBoat = (x: number, y: number) => {
    const now = Math.round(t);
    const from = grabbed.current;
    const nextX = putKey(from.x, now, x, \`bx\${now}\`);
    const nextY = putKey(from.y, now, y, \`by\${now}\`);
    setTracks({...from, x: nextX, y: nextY});
    if (openId === 'x' || openId === 'y') {
      setSelected((openId === 'x' ? nextX : nextY).find(k => k.t === now)?.id ?? null);
    }
  };

  const board = (
    <Board
      tracks={tracks}
      t={t}
      open={open}
      selected={selected}
      view={view}
      isSnapping={isSnapping}
      isPhone={isPhone}
      onSeek={seek}
      onSelect={(id, k) => {
        setOpenId(id);
        setSelected(k);
      }}
      onGrab={mark}
      onEdit={edit}
      onAdd={toggleKey}
    />
  );

  return (
    <Layout
      height="fill"
      style={{...BRAND, height: '100dvh', fontSize: 14}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              Harbor Light
            </Heading>
            <span {...stylex.props(s.quiet, s.cut)}>Route map, boat</span>
            <span {...stylex.props(s.gap)} />
            <span {...stylex.props(s.quiet, s.num, s.wide)}>{total} keys</span>
            <IconButton
              label="Undo"
              tooltip="Undo"
              variant="ghost"
              icon={<Icon icon={Undo2Icon} size="sm" />}
              isDisabled={!canUndo}
              onClick={undo}
            />
            <IconButton
              label="Redo"
              tooltip="Redo"
              variant="ghost"
              icon={<Icon icon={Redo2Icon} size="sm" />}
              isDisabled={ahead.length === 0}
              onClick={redo}
            />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.frame)}>
            <div {...stylex.props(s.work)}>
              <div {...stylex.props(s.stageWrap)}>
                <div {...stylex.props(s.stage)}>
                  <Stage
                    tracks={tracks}
                    t={t}
                    selected={selected}
                    onDrag={moveBoat}
                    onDragStart={() => {
                      setIsPlaying(false);
                      setT(Math.round(t));
                      grabbed.current = tracks;
                      mark();
                    }}
                  />
                </div>
              </div>

              <div {...stylex.props(s.transport)}>
                {isPhone ? (
                  <IconButton
                    label={isOnKey ? 'Remove the key here' : 'Add a key here'}
                    size="sm"
                    variant="ghost"
                    icon={<KeyDiamond isOn={isOnKey} color={open.color} />}
                    onClick={() => toggleKey(openId)}
                  />
                ) : (
                  <IconButton
                    label="Go to start"
                    tooltip="Go to start"
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={SkipBackIcon} size="sm" />}
                    onClick={() => seek(0)}
                  />
                )}
                <IconButton
                  label="Back one frame"
                  tooltip="Back one frame"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={StepBackIcon} size="sm" />}
                  onClick={() => seek(Math.round(t) - 1)}
                />
                <IconButton
                  label={isPlaying ? 'Pause' : 'Play'}
                  tooltip={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  variant="secondary"
                  icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                  onClick={() => setIsPlaying(!isPlaying)}
                />
                <IconButton
                  label="Forward one frame"
                  tooltip="Forward one frame"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={StepForwardIcon} size="sm" />}
                  onClick={() => seek(Math.round(t) + 1)}
                />
                <span {...stylex.props(s.tc)}>{stamp(t)}</span>
                <span {...stylex.props(s.gap)} />
                {!isPhone && (
                  <ToggleButton
                    label="Snap"
                    tooltip="Snap keys to seconds, the playhead and other keys"
                    size="sm"
                    isPressed={isSnapping}
                    onPressedChange={setIsSnapping}
                    icon={<Icon icon={MagnetIcon} size="sm" />}
                  />
                )}
                <SegmentedControl label="Curve shows" size="sm" value={view} onChange={setView}>
                  <SegmentedControlItem value="value" label="Value" />
                  <SegmentedControlItem value="speed" label="Speed" />
                </SegmentedControl>
              </div>

              {isPhone ? (
                <>
                  <div role="group" aria-label="Properties" {...stylex.props(s.chips)}>
                    {PROPS.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={p.id === openId}
                        onClick={() => {
                          setOpenId(p.id);
                          setSelected(tracks[p.id][0]?.id ?? null);
                        }}
                        {...stylex.props(s.nameHit, s.chip, p.id === openId && s.chipOn)}>
                        <span {...stylex.props(s.dot)} style={{backgroundColor: p.color}} />
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <div {...stylex.props(s.board)}>{board}</div>
                  <div {...stylex.props(s.phoneEases)}>
                    <EaseGrid current={current} isLocked={ease == null} onPick={pick} />
                  </div>
                </>
              ) : (
                <div {...stylex.props(s.board)}>
                  <div {...stylex.props(s.names)}>
                    {PROPS.map(p => (
                      <NameRow
                        key={p.id}
                        prop={p}
                        keys={tracks[p.id]}
                        t={t}
                        isOpen={p.id === openId}
                        onOpen={() => {
                          setOpenId(p.id);
                          if (!tracks[p.id].some(k => k.id === selected)) {
                            setSelected(tracks[p.id][0]?.id ?? null);
                          }
                        }}
                        onSeek={seek}
                        onToggle={() => toggleKey(p.id)}
                      />
                    ))}
                    <div {...stylex.props(s.legend)}>
                      <span {...stylex.props(s.legendTitle)}>
                        {open.name}
                        {view === 'speed' ? ', speed' : ''}
                      </span>
                      <span {...stylex.props(s.num)}>
                        {show(open, valueAt(keys, t))} at {stamp(t)}
                      </span>
                      {view === 'speed' && <span>In {open.unit} per second</span>}
                    </div>
                  </div>
                  {board}
                </div>
              )}
            </div>

            {!isPhone && (
              <section aria-label="Key" {...stylex.props(s.side)}>
                {chosen == null ? (
                  <>
                    <h2 {...stylex.props(s.h2)}>No key selected</h2>
                    <span {...stylex.props(s.boxNote)} style={{marginBlockStart: -10}}>
                      Pick a key on a lane or on the curve. Press K to add one at the playhead.
                    </span>
                    <Button
                      label={\`Add \${open.name} key\`}
                      variant="secondary"
                      onClick={() => toggleKey(openId)}
                    />
                  </>
                ) : (
                  <>
                    <div {...stylex.props(s.sideHead)}>
                      <span {...stylex.props(s.dot)} style={{backgroundColor: open.color}} />
                      <h2 {...stylex.props(s.h2)}>{open.name}</h2>
                      <span {...stylex.props(s.gap)} />
                      <span {...stylex.props(s.quiet, s.num)}>
                        Key {at + 1} of {keys.length}
                      </span>
                    </div>
                    <div {...stylex.props(s.pair)}>
                      <NumberInput
                        label="Frame"
                        value={chosen.t}
                        min={at === 0 ? 0 : keys[at - 1].t + 1}
                        max={next == null ? FRAMES : next.t - 1}
                        isIntegerOnly
                        onChange={v => {
                          mark();
                          edit(openId, moveKey(keys, at, v, chosen.v));
                        }}
                      />
                      <NumberInput
                        label="Value"
                        value={Math.round(chosen.v * 10) / 10}
                        min={open.min}
                        max={open.max}
                        units={open.unit}
                        onChange={v => {
                          mark();
                          edit(openId, moveKey(keys, at, chosen.t, v));
                        }}
                      />
                    </div>
                    <div>
                      <h3 {...stylex.props(s.h3)}>Ease to the next key</h3>
                      <EaseGrid current={current} isLocked={ease == null} onPick={pick} />
                      {next == null && (
                        <p {...stylex.props(s.boxNote)}>This is the last key, so nothing follows it.</p>
                      )}
                      {next != null && ease == null && (
                        <p {...stylex.props(s.boxNote)}>Both keys hold the same value.</p>
                      )}
                    </div>
                    {ease != null && chosen.mode !== 'hold' && (
                      <div>
                        <EaseBox
                          ease={ease}
                          progress={progress}
                          onGrab={mark}
                          onChange={e => edit(openId, withEase(keys, at, e))}
                        />
                        <p {...stylex.props(s.boxNote)}>
                          {ease.map(v => v.toFixed(2)).join(', ')}
                        </p>
                      </div>
                    )}
                    <div {...stylex.props(s.foot)}>
                      {at > 0 && next != null && (
                        <Switch
                          label="Keep handles in line"
                          labelPosition="start"
                          labelSpacing="spread"
                          width="100%"
                          value={chosen.smooth}
                          onChange={v => {
                            mark();
                            const lined = keys.map(k => (k === chosen ? {...k, smooth: v} : k));
                            edit(openId, v ? moveHandle(lined, at, 'out', chosen.out) : lined);
                          }}
                        />
                      )}
                      <Button
                        label="Delete key"
                        variant="secondary"
                        icon={<Icon icon={Trash2Icon} size="sm" />}
                        isDisabled={keys.length === 1}
                        onClick={remove}
                      />
                    </div>
                  </>
                )}
              </section>
            )}
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};