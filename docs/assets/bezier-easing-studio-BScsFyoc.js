var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Easing Curve Studio: shape how something moves, race it, and copy the code.
 *
 * Frame: LayoutHeader (mark, name, undo, copy) | LayoutContent split in two:
 * the graph with its presets on the left (600), and on the right the race,
 * the transport, three real interface pieces, and the code.
 *
 * Two ways to shape a move. A curve has two handles you drag. A spring has one
 * handle at the top of its first bounce: drag it up for more bounce, sideways
 * for speed. Both feed one function, so the graph, the race, the interface
 * pieces, and the code always agree. The dots left on each race track are the
 * puck at equal steps of time, so wide gaps are where it moves fastest.
 *
 * Responsive contract:
 * - >=1080px: graph beside the race, each side scrolls by itself.
 * - <1080px: one column; graph, presets, race, pieces, code.
 * - <=640px: presets become a strip that scrolls sideways.
 *
 * Fixture policy: fixed curves and springs. No clocks (playback uses the frame
 * timestamp), randomness, or network images.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {CheckIcon, CopyIcon, FlagIcon, PauseIcon, PlayIcon, Undo2Icon} from 'lucide-react';

// ============= MOTION MATH =============

type Bezier = [number, number, number, number];

interface Spring {
  stiffness: number;
  damping: number;
  mass: number;
}

interface Move {
  mode: 'curve' | 'spring';
  curve: Bezier;
  /** Length of the curve, in milliseconds. A spring works out its own. */
  ms: number;
  spring: Spring;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function round(value: number, places = 2): number {
  return Number(value.toFixed(places));
}

function cubic(a: number, b: number, t: number): number {
  const u = 1 - t;
  return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
}

/** Progress of a cubic-bezier() at a share of its duration, by bisection. */
function curveAt([x1, y1, x2, y2]: Bezier, share: number): number {
  if (share <= 0) return 0;
  if (share >= 1) return 1;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (cubic(x1, x2, mid) < share) low = mid;
    else high = mid;
  }
  return cubic(y1, y2, (low + high) / 2);
}

function springShape({stiffness, damping, mass}: Spring) {
  const omega = Math.sqrt(stiffness / mass);
  return {omega, zeta: damping / (2 * Math.sqrt(stiffness * mass))};
}

function springAt(spring: Spring, seconds: number): number {
  if (seconds <= 0) return 0;
  const {omega, zeta} = springShape(spring);
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const fade = Math.exp(-zeta * omega * seconds);
    return 1 - fade * (Math.cos(wd * seconds) + ((zeta * omega) / wd) * Math.sin(wd * seconds));
  }
  return 1 - Math.exp(-omega * seconds) * (1 + omega * seconds);
}

/** When the spring stays within half a percent of its end. */
function settleMs(spring: Spring): number {
  for (let ms = 1600; ms > 40; ms -= 10) {
    if (Math.abs(1 - springAt(spring, ms / 1000)) > 0.005) return ms + 10;
  }
  return 50;
}

function lengthOf(move: Move): number {
  return move.mode === 'curve' ? move.ms : settleMs(move.spring);
}

function placeAt(move: Move, ms: number): number {
  return move.mode === 'curve' ? curveAt(move.curve, ms / move.ms) : springAt(move.spring, Math.min(ms, lengthOf(move)) / 1000);
}

function overshoot(move: Move): number {
  const total = lengthOf(move);
  let top = 1;
  for (let i = 0; i <= 80; i++) top = Math.max(top, placeAt(move, (total * i) / 80));
  return Math.round((top - 1) * 100);
}

/** The spring as a CSS linear() list, keeping only the points that matter. */
function toLinear(spring: Spring): string {
  const total = settleMs(spring);
  const points = Array.from({length: 61}, (_, i) => ({x: i / 60, y: i === 60 ? 1 : springAt(spring, (total * i) / 60000)}));
  const keep = new Set([0, 60]);
  const split = (from: number, to: number) => {
    let worst = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const share = (points[i].x - points[from].x) / (points[to].x - points[from].x);
      const gap = Math.abs(points[i].y - (points[from].y + share * (points[to].y - points[from].y)));
      if (gap > worst) {
        worst = gap;
        at = i;
      }
    }
    if (worst > 0.012 && at > 0) {
      keep.add(at);
      split(from, at);
      split(at, to);
    }
  };
  split(0, 60);
  const list = [...keep].sort((a, b) => a - b).map(i => (i === 0 ? '0' : i === 60 ? '1' : \`\${round(points[i].y, 3)} \${round(points[i].x * 100, 1)}%\`));
  return \`linear(\${list.join(', ')})\`;
}

// ============= FIXTURES =============

const CURVES: {name: string; curve: Bezier; ms: number}[] = [
  {name: 'Arrive', curve: [0.16, 1, 0.3, 1], ms: 520},
  {name: 'Leave', curve: [0.5, 0, 0.9, 0.3], ms: 240},
  {name: 'Travel', curve: [0.65, 0, 0.35, 1], ms: 480},
  {name: 'Pop', curve: [0.34, 1.4, 0.5, 1], ms: 380},
  {name: 'Wind up', curve: [0.5, -0.32, 0.3, 1.2], ms: 620},
  {name: 'Even', curve: [0.25, 0.25, 0.75, 0.75], ms: 400},
];

const SPRINGS: {name: string; spring: Spring}[] = [
  {name: 'Gentle', spring: {stiffness: 120, damping: 18, mass: 1}},
  {name: 'Snappy', spring: {stiffness: 420, damping: 32, mass: 1}},
  {name: 'Bouncy', spring: {stiffness: 260, damping: 12, mass: 1}},
  {name: 'Heavy', spring: {stiffness: 180, damping: 26, mass: 2.4}},
  {name: 'Wobbly', spring: {stiffness: 190, damping: 9, mass: 1}},
  {name: 'Stiff', spring: {stiffness: 700, damping: 48, mass: 1}},
];

const START: Move = {mode: 'curve', curve: [0.34, 1.4, 0.5, 1], ms: 640, spring: SPRINGS[2].spring};
const SHIPPED: Move = {mode: 'curve', curve: [0.42, 0, 0.58, 1], ms: 640, spring: SPRINGS[0].spring};
const EVEN: Move = {mode: 'curve', curve: [0, 0, 1, 1], ms: 640, spring: SPRINGS[0].spring};

/** Rest at both ends of the loop, so the eye can reset. */
const HOLD = 420;
/** How much time the spring graph shows. */
const SPRING_WINDOW = 1200;

function nameOf(move: Move): string {
  if (move.mode === 'curve') {
    return CURVES.find(({curve}) => curve.every((value, i) => Math.abs(value - move.curve[i]) < 0.005))?.name ?? 'Your curve';
  }
  const {stiffness, damping, mass} = move.spring;
  return SPRINGS.find(({spring}) => spring.stiffness === stiffness && spring.damping === damping && spring.mass === mass)?.name ?? 'Your spring';
}

function describe(move: Move): string {
  const past = overshoot(move);
  const total = (lengthOf(move) / 1000).toFixed(2);
  if (past >= 1) return \`Goes \${past}% past the end, then comes back. \${total} seconds.\`;
  const half = placeAt(move, lengthOf(move) / 2);
  if (half > 0.62) return \`Starts fast and slows to a stop. \${total} seconds.\`;
  if (half < 0.38) return \`Starts slow and leaves at speed. \${total} seconds.\`;
  return \`Slow at both ends. \${total} seconds.\`;
}

// ============= GRAPH =============

const G = {w: 520, h: 536, x0: 52, x1: 432, y0: 392, y1: 122};

function gx(share: number): number {
  return G.x0 + share * (G.x1 - G.x0);
}

function gy(place: number): number {
  return G.y0 - place * (G.y0 - G.y1);
}

/** Where the spring's first bounce peaks, or where it lands if it has none. */
function peakOf(spring: Spring): {ms: number; top: number} {
  const {omega, zeta} = springShape(spring);
  if (zeta >= 0.98) return {ms: Math.min(settleMs(spring), SPRING_WINDOW), top: 1};
  const ms = (Math.PI / (omega * Math.sqrt(1 - zeta * zeta))) * 1000;
  return {ms, top: springAt(spring, ms / 1000)};
}

/** The spring whose first peak is at this time and height. */
function springFromPeak(ms: number, top: number, mass: number): Spring {
  const over = clamp(top - 1, 0.002, 0.42);
  const log = Math.log(over);
  const zeta = -log / Math.sqrt(Math.PI * Math.PI + log * log);
  const omega = Math.PI / (clamp(ms, 70, 700) / 1000) / Math.sqrt(1 - zeta * zeta);
  const stiffness = clamp(Math.round(omega * omega * mass), 40, 900);
  return {stiffness, damping: clamp(round(2 * zeta * Math.sqrt(stiffness * mass), 1), 2, 80), mass};
}

function plot(move: Move, window: number): string {
  const total = lengthOf(move);
  return Array.from({length: 121}, (_, i) => {
    const ms = (window * i) / 120;
    return \`\${i === 0 ? 'M' : 'L'}\${gx(i / 120).toFixed(1)} \${gy(placeAt(move, Math.min(ms, total))).toFixed(1)}\`;
  }).join(' ');
}

interface GraphProps {
  move: Move;
  held: Move;
  time: number;
  onGrab: () => void;
  onShape: (next: Move) => void;
  onRelease: () => void;
}

function Graph({move, held, time, onGrab, onShape, onRelease}: GraphProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [grabbed, setGrabbed] = useState<number | null>(null);
  const isCurve = move.mode === 'curve';
  const span = isCurve ? move.ms : SPRING_WINDOW;
  const [x1, y1, x2, y2] = move.curve;
  const peak = peakOf(move.spring);

  const setHandle = (index: number, x: number, y: number) => {
    if (isCurve) {
      const curve: Bezier = [...move.curve];
      curve[index * 2] = round(clamp(x, 0, 1));
      curve[index * 2 + 1] = round(clamp(y, -0.4, 1.4));
      onShape({...move, curve});
    } else {
      onShape({...move, spring: springFromPeak(x * SPRING_WINDOW, y, move.spring.mass)});
    }
  };

  const drag = (event: PointerEvent<SVGCircleElement>, index: number) => {
    if (grabbed !== index || !svg.current) return;
    const box = svg.current.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * G.w;
    const py = ((event.clientY - box.top) / box.height) * G.h;
    setHandle(index, (px - G.x0) / (G.x1 - G.x0), (G.y0 - py) / (G.y0 - G.y1));
  };

  const handles = isCurve
    ? [
        {x: x1, y: y1, fromX: 0, fromY: 0, label: 'Start handle'},
        {x: x2, y: y2, fromX: 1, fromY: 1, label: 'End handle'},
      ]
    : [{x: peak.ms / SPRING_WINDOW, y: peak.top, fromX: peak.ms / SPRING_WINDOW, fromY: 1, label: 'Bounce handle'}];

  const nudge = (event: KeyboardEvent, index: number) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const move2: Record<string, [number, number]> = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step]};
    const by = move2[event.key];
    if (!by) return;
    event.preventDefault();
    onGrab();
    setHandle(index, handles[index].x + by[0], handles[index].y + by[1]);
    onRelease();
  };

  const place = placeAt(move, time);
  const share = clamp(Math.min(time, isCurve ? move.ms : lengthOf(move)) / span, 0, 1);

  return (
    <svg ref={svg} viewBox={\`0 0 \${G.w} \${G.h}\`} {...stylex.props(s.graph)} role="group" aria-label="Graph of place over time">
      <rect x={gx(0)} y={gy(1)} width={gx(1) - gx(0)} height={gy(0) - gy(1)} rx={3} {...stylex.props(s.field)} />
      {Array.from({length: 11}, (_, i) => (
        <g key={i} {...stylex.props(s.rule)}>
          <line x1={gx(i / 10)} x2={gx(i / 10)} y1={gy(1.4)} y2={gy(-0.4)} />
          {i < 10 && <line x1={gx(0)} x2={gx(1)} y1={gy(-0.4 + i * 0.2)} y2={gy(-0.4 + i * 0.2)} />}
        </g>
      ))}
      <line x1={gx(0) - 14} x2={gx(1) + 54} y1={gy(1)} y2={gy(1)} {...stylex.props(s.ruleStrong)} />
      <line x1={gx(0) - 14} x2={gx(1) + 54} y1={gy(0)} y2={gy(0)} {...stylex.props(s.ruleStrong)} />
      <text x={gx(0) - 20} y={gy(1) + 5} textAnchor="end" {...stylex.props(s.axis)}>
        End
      </text>
      <text x={gx(0) - 20} y={gy(0) + 5} textAnchor="end" {...stylex.props(s.axis)}>
        Start
      </text>
      <text x={gx(0)} y={G.h - 10} {...stylex.props(s.axis)}>
        0 s
      </text>
      <text x={gx(1)} y={G.h - 10} textAnchor="end" {...stylex.props(s.axis)}>
        {(span / 1000).toFixed(2)} s
      </text>

      <path d={plot(held, span)} {...stylex.props(s.heldLine)} />
      {handles.map(({fromX, fromY, x, y, label}) => (
        <line key={label} x1={gx(fromX)} y1={gy(fromY)} x2={gx(x)} y2={gy(y)} {...stylex.props(s.arm)} />
      ))}
      <path d={plot(move, span)} {...stylex.props(s.curve)} />

      <line x1={gx(share)} x2={gx(1) + 40} y1={gy(place)} y2={gy(place)} {...stylex.props(s.reach)} />
      <rect x={gx(1) + 37} y={gy(1)} width={6} height={gy(0) - gy(1)} rx={3} {...stylex.props(s.lift)} />
      <circle cx={gx(1) + 40} cy={gy(place)} r={13} {...stylex.props(s.puckSvg)} />
      <circle cx={gx(share)} cy={gy(place)} r={6} {...stylex.props(s.puckSvg)} />

      {handles.map(({x, y, label}, index) => (
        <g key={label}>
          <circle cx={gx(x)} cy={gy(y)} r={grabbed === index ? 13 : 11} {...stylex.props(s.knob)} />
          <circle
            cx={gx(x)}
            cy={gy(y)}
            r={26}
            tabIndex={0}
            role="slider"
            aria-label={label}
            aria-valuenow={round(y)}
            aria-valuetext={isCurve ? \`time \${round(x)}, place \${round(y)}\` : \`peaks at \${Math.round(peak.ms)} milliseconds, \${Math.round((peak.top - 1) * 100)}% past the end\`}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setGrabbed(index);
              onGrab();
            }}
            onPointerMove={event => drag(event, index)}
            onPointerUp={() => {
              setGrabbed(null);
              onRelease();
            }}
            onPointerCancel={() => setGrabbed(null)}
            onKeyDown={event => nudge(event, index)}
            {...stylex.props(s.grip, grabbed === index && s.gripOn)}
          />
        </g>
      ))}
    </svg>
  );
}

function Thumb({move}: {move: Move}) {
  const total = lengthOf(move);
  const path = Array.from({length: 41}, (_, i) => {
    const y = 34 - placeAt(move, (total * i) / 40) * 22;
    return \`\${i === 0 ? 'M' : 'L'}\${(6 + i * 1.3).toFixed(1)} \${y.toFixed(1)}\`;
  }).join(' ');
  return (
    <svg viewBox="0 0 64 44" {...stylex.props(s.thumb)} aria-hidden>
      <path d={path} />
    </svg>
  );
}

// ============= RACE =============

const GHOSTS = 14;

interface LaneProps {
  name: string;
  note: string;
  move: Move;
  time: number;
  isMine?: boolean;
}

function Lane({name, note, move, time, isMine = false}: LaneProps) {
  const total = lengthOf(move);
  return (
    <div {...stylex.props(s.lane)}>
      <div {...stylex.props(s.laneText)}>
        <span {...stylex.props(s.laneName)}>{name}</span>
        <span {...stylex.props(s.laneNote)}>{note}</span>
      </div>
      <div {...stylex.props(s.track)}>
        <span {...stylex.props(s.finish)} />
        <div {...stylex.props(s.run)}>
          {Array.from({length: GHOSTS + 1}, (_, i) => (
            <span key={i} {...stylex.props(s.ghost, isMine && s.ghostMine, s.at(placeAt(move, (total * i) / GHOSTS)))} />
          ))}
          <span {...stylex.props(s.puck, isMine && s.puckMine, s.at(placeAt(move, time)))} />
        </div>
      </div>
    </div>
  );
}

// ============= INTERFACE PIECES =============

function Pieces({place}: {place: number}) {
  return (
    <div {...stylex.props(s.pieces)}>
      <figure {...stylex.props(s.piece)}>
        <div {...stylex.props(s.stage)}>
          <div {...stylex.props(s.phone)}>
            <span {...stylex.props(s.phoneMap)} />
            <div {...stylex.props(s.sheet, s.rise(place))}>
              <span {...stylex.props(s.grab)} />
              <span {...stylex.props(s.sheetTitle)}>Lisbon to Porto</span>
              <span {...stylex.props(s.sheetLine)}>Leaves 9:40, 2 h 50 min</span>
              <span {...stylex.props(s.sheetButton)}>Buy for €31</span>
            </div>
          </div>
        </div>
        <figcaption {...stylex.props(s.caption)}>Drawer</figcaption>
      </figure>
      <figure {...stylex.props(s.piece)}>
        <div {...stylex.props(s.stage, s.stageMenu)}>
          <span {...stylex.props(s.menuButton)}>Share</span>
          <div {...stylex.props(s.menu, s.grow(place))}>
            <span>Copy link</span>
            <span>Email it</span>
            <span>Save as PDF</span>
          </div>
        </div>
        <figcaption {...stylex.props(s.caption)}>Menu</figcaption>
      </figure>
      <figure {...stylex.props(s.piece)}>
        <div {...stylex.props(s.stage)}>
          <svg viewBox="0 0 200 150" {...stylex.props(s.heartArt)} aria-hidden>
            <g transform={\`translate(100 76) scale(\${Math.max(0, 0.35 + place * 0.65).toFixed(3)})\`}>
              <path d="M0 42C-62 4-48-44-20-44-8-44 0-34 0-26 0-34 8-44 20-44 48-44 62 4 0 42Z" {...stylex.props(s.heart)} />
            </g>
          </svg>
        </div>
        <figcaption {...stylex.props(s.caption)}>Like</figcaption>
      </figure>
    </div>
  );
}

// ============= CODE =============

function codeFor(move: Move, language: string): string {
  const ms = lengthOf(move);
  const bezier = \`cubic-bezier(\${move.curve.join(', ')})\`;
  const {stiffness, damping, mass} = move.spring;
  if (language === 'css') {
    const easing = move.mode === 'curve' ? bezier : toLinear(move.spring);
    return \`.drawer {\\n  transition-property: transform;\\n  transition-duration: \${ms}ms;\\n  transition-timing-function: \${easing};\\n}\`;
  }
  if (move.mode === 'curve') {
    return \`drawer.animate(\\n  [{transform: 'translateY(100%)'}, {transform: 'none'}],\\n  {duration: \${ms}, easing: '\${bezier}', fill: 'both'},\\n);\`;
  }
  return \`animate(drawer, {y: 0}, {\\n  type: 'spring',\\n  stiffness: \${stiffness},\\n  damping: \${damping},\\n  mass: \${mass},\\n});\`;
}

/** Numbers are what the person is shaping, so only they get the color. */
function Code({text}: {text: string}) {
  return (
    <pre {...stylex.props(s.code)}>
      {text.split(/(-?\\b\\d+(?:\\.\\d+)?(?:ms|%)?)/g).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} {...stylex.props(s.number)}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </pre>
  );
}

// ============= PAGE =============

export default function BezierEasingStudio() {
  const [move, setMove] = useState<Move>(START);
  const [past, setPast] = useState<Move[]>([]);
  const [held, setHeld] = useState<{move: Move; name: string}>({move: SHIPPED, name: 'Live now'});
  const [time, setTime] = useState(230);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState('1');
  const [language, setLanguage] = useState('css');
  const [copied, setCopied] = useState('');
  const isPhone = useMediaQuery('(max-width: 640px)');

  const end = Math.max(lengthOf(move), lengthOf(held.move), EVEN.ms);
  const code = codeFor(move, language);

  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const step = last === null ? 0 : (now - last) * Number(speed);
      last = now;
      setTime(at => (at + step > end + HOLD ? -HOLD / 2 : at + step));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, speed, end]);

  const remember = useCallback(() => setPast(list => [...list.slice(-30), move]), [move]);

  const change = (next: Move) => {
    remember();
    setMove(next);
    setTime(0);
    setIsPlaying(true);
  };

  const undo = () => {
    const back = past[past.length - 1];
    if (!back) return;
    setMove(back);
    setPast(past.slice(0, -1));
  };

  const copy = () => {
    void navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(code);
  };

  const toggle = () => {
    if (!isPlaying && time >= end) setTime(0);
    setIsPlaying(!isPlaying);
  };

  const presets: {name: string; next: Move}[] =
    move.mode === 'curve'
      ? CURVES.map(({name, curve, ms}) => ({name, next: {...move, curve, ms}}))
      : SPRINGS.map(({name, spring}) => ({name, next: {...move, spring}}));
  const name = nameOf(move);
  const shown = clamp(time, 0, end);

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 32 32" {...stylex.props(s.mark)} aria-hidden>
                <rect width="32" height="32" rx="9" fill="var(--hot)" />
                <path d="M6 24C13 24 13 8 26 8" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
                <circle cx="26" cy="8" r="3.4" fill="#fff" />
              </svg>
              <div {...stylex.props(s.titles)}>
                <h1 {...stylex.props(s.h1)}>{name}</h1>
                <p {...stylex.props(s.sub)}>{describe(move)}</p>
              </div>
              <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
              <Button
                label={copied === code ? 'Copied' : isPhone ? 'Copy' : 'Copy code'}
                variant="primary"
                icon={<Icon icon={copied === code ? CheckIcon : CopyIcon} size="sm" />}
                onClick={copy}
                style={{flexShrink: 0}}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.split)}>
              <section {...stylex.props(s.left)} aria-label="Shape">
                <SegmentedControl
                  label="Kind of move"
                  layout="fill"
                  value={move.mode}
                  onChange={value => change({...move, mode: value === 'spring' ? 'spring' : 'curve'})}>
                  <SegmentedControlItem value="curve" label="Curve" />
                  <SegmentedControlItem value="spring" label="Spring" />
                </SegmentedControl>

                <Graph
                  move={move}
                  held={held.move}
                  time={shown}
                  onGrab={() => {
                    remember();
                    setIsPlaying(false);
                  }}
                  onShape={setMove}
                  onRelease={() => {
                    setTime(0);
                    setIsPlaying(true);
                  }}
                />

                <div {...stylex.props(s.presets)}>
                  {presets.map(preset => (
                    <button
                      key={preset.name}
                      type="button"
                      aria-pressed={preset.name === name}
                      onClick={() => change(preset.next)}
                      {...stylex.props(s.preset, preset.name === name && s.presetOn)}>
                      <Thumb move={preset.next} />
                      {preset.name}
                    </button>
                  ))}
                </div>

                {move.mode === 'curve' ? (
                  <Slider label="Length" min={100} max={1200} step={20} value={move.ms} valueDisplay="text" formatValue={value => \`\${value} ms\`} onChange={(ms: number) => setMove({...move, ms})} />
                ) : (
                  <div {...stylex.props(s.springs)}>
                    <Slider label="Stiffness" min={40} max={900} step={10} value={move.spring.stiffness} valueDisplay="text" onChange={(stiffness: number) => setMove({...move, spring: {...move.spring, stiffness}})} />
                    <Slider label="Damping" min={2} max={80} step={1} value={Math.round(move.spring.damping)} valueDisplay="text" onChange={(damping: number) => setMove({...move, spring: {...move.spring, damping}})} />
                    <Slider label="Weight" min={0.4} max={4} step={0.2} value={move.spring.mass} valueDisplay="text" onChange={(mass: number) => setMove({...move, spring: {...move.spring, mass: round(mass, 1)}})} />
                  </div>
                )}
              </section>

              <section {...stylex.props(s.right)} aria-label="Race">
                <div {...stylex.props(s.lanes)}>
                  <Lane name={name} note={\`\${lengthOf(move)} ms\`} move={move} time={time} isMine />
                  <Lane name={held.name} note={\`\${lengthOf(held.move)} ms\`} move={held.move} time={time} />
                  <Lane name="No easing" note={\`\${EVEN.ms} ms\`} move={EVEN} time={time} />
                </div>

                <div {...stylex.props(s.transport)}>
                  <button type="button" onClick={toggle} aria-label={isPlaying ? 'Pause' : 'Play'} {...stylex.props(s.play)}>
                    <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" />
                  </button>
                  <div {...stylex.props(s.scrub)}>
                    <Slider
                      label="Time"
                      isLabelHidden
                      min={0}
                      max={end}
                      step={5}
                      value={Math.round(shown / 5) * 5}
                      valueDisplay="none"
                      onChange={(value: number) => {
                        setIsPlaying(false);
                        setTime(value);
                      }}
                    />
                  </div>
                  <span {...stylex.props(s.clock)}>{(shown / 1000).toFixed(2)} s</span>
                  <SegmentedControl label="Speed" size="sm" value={speed} onChange={setSpeed}>
                    <SegmentedControlItem value="1" label="Full" />
                    <SegmentedControlItem value="0.25" label="Slow" />
                    <SegmentedControlItem value="0.08" label="Crawl" />
                  </SegmentedControl>
                  <Button
                    label="Race against this"
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={FlagIcon} size="sm" />}
                    onClick={() => setHeld({move, name: \`\${name}, before\`})}
                  />
                </div>

                <Pieces place={placeAt(move, time)} />

                <div {...stylex.props(s.codeBox)}>
                  <div {...stylex.props(s.codeHead)}>
                    <SegmentedControl label="Language" size="sm" value={language} onChange={setLanguage}>
                      <SegmentedControlItem value="css" label="CSS" />
                      <SegmentedControlItem value="js" label="JavaScript" />
                    </SegmentedControl>
                  </div>
                  <Code text={code} />
                </div>
              </section>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 640px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--hot': 'light-dark(#DD3B0A, #FF6B3D)',
  '--on-hot': 'light-dark(#FFFFFF, #1B0A04)',
  '--hot-text': 'light-dark(#B8300A, #FF9470)',
  '--rival': 'light-dark(#8B9099, #7B808A)',
  '--rival-soft': 'light-dark(#D3D7DD, #3D4046)',
  '--grid': 'light-dark(#E6E9EE, #2A2C31)',
  '--grid-strong': 'light-dark(#A9AFB9, #5A5E67)',
  '--stage': 'light-dark(#EDF0F4, #131416)',
  '--color-background-body': 'light-dark(#F6F7F9, #17181B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E1F23)',
  '--color-border': 'light-dark(#DFE3E9, #33363C)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 60,
    paddingInline: {default: 16, [PHONE]: 12},
  },
  mark: {width: 30, height: 30, flexShrink: 0},
  titles: {flexGrow: 1, minWidth: 0},
  h1: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  sub: {
    margin: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  split: {
    display: {default: 'grid', [NARROW]: 'block'},
    gridTemplateColumns: 'minmax(420px, 600px) minmax(0, 1fr)',
    height: '100%',
    overflowY: {default: 'visible', [NARROW]: 'auto'},
  },
  left: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    boxSizing: 'border-box',
    height: {default: '100%', [NARROW]: 'auto'},
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    paddingBlock: 18,
    paddingInline: {default: 24, [PHONE]: 16},
    borderInlineEndWidth: {default: 1, [NARROW]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  right: {
    display: 'flex',
    flexDirection: 'column',
    gap: 22,
    boxSizing: 'border-box',
    height: {default: '100%', [NARROW]: 'auto'},
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    paddingBlock: 24,
    paddingInline: {default: 32, [PHONE]: 16},
    backgroundColor: 'var(--color-background-body)',
  },

  // ---- graph ----
  graph: {
    display: 'block',
    width: '100%',
    maxWidth: 552,
    marginInline: 'auto',
    flexShrink: 1,
    minHeight: {default: 300, [NARROW]: 'auto'},
    overflow: 'visible',
    userSelect: 'none',
  },
  field: {fill: 'var(--stage)'},
  rule: {stroke: 'var(--grid)', strokeWidth: 1},
  ruleStrong: {stroke: 'var(--grid-strong)', strokeWidth: 1.25},
  axis: {fill: 'var(--color-text-secondary)', fontSize: 14, fontVariantNumeric: 'tabular-nums'},
  heldLine: {fill: 'none', stroke: 'var(--rival)', strokeWidth: 2.5, strokeDasharray: '2 7', strokeLinecap: 'round'},
  arm: {stroke: 'var(--color-text-primary)', strokeWidth: 2},
  curve: {fill: 'none', stroke: 'var(--hot)', strokeWidth: 6, strokeLinecap: 'round', strokeLinejoin: 'round'},
  reach: {stroke: 'var(--hot)', strokeWidth: 1.5, strokeDasharray: '1 6', strokeLinecap: 'round'},
  lift: {fill: 'var(--rival-soft)'},
  puckSvg: {fill: 'var(--hot)', stroke: 'var(--color-background-surface)', strokeWidth: 3},
  knob: {fill: 'var(--color-background-surface)', stroke: 'var(--color-text-primary)', strokeWidth: 4},
  grip: {
    fill: 'transparent',
    cursor: 'grab',
    touchAction: 'none',
    stroke: {default: 'transparent', ':focus-visible': 'var(--color-accent)', ':hover': 'var(--color-border-emphasized)'},
    strokeWidth: 2,
    outline: 'none',
  },
  gripOn: {cursor: 'grabbing'},

  presets: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [PHONE]: 'repeat(6, 76px)'},
    gap: 8,
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    marginInline: {default: 0, [PHONE]: -16},
    paddingInline: {default: 0, [PHONE]: 16},
    paddingBlock: 2,
    scrollbarWidth: 'none',
    flexShrink: 0,
  },
  preset: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    padding: 6,
    paddingBlockEnd: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  presetOn: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)', fontWeight: 650},
  thumb: {width: '100%', height: 44, fill: 'none', stroke: 'var(--hot)', strokeWidth: 3, strokeLinecap: 'round'},
  springs: {display: 'flex', flexDirection: 'column', gap: 8},

  // ---- race ----
  lanes: {display: 'flex', flexDirection: 'column', gap: 10},
  lane: {
    display: 'grid',
    gridTemplateColumns: {default: '116px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 16,
    rowGap: 4,
  },
  laneText: {
    display: 'flex',
    flexDirection: {default: 'column', [PHONE]: 'row'},
    justifyContent: 'space-between',
    minWidth: 0,
  },
  laneName: {fontSize: 15, lineHeight: '20px', fontWeight: 600, overflowWrap: 'anywhere'},
  laneNote: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  track: {
    position: 'relative',
    height: 56,
    borderRadius: 28,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    overflow: 'hidden',
  },
  run: {position: 'absolute', insetBlock: 0, insetInlineStart: 30, insetInlineEnd: '26%'},
  finish: {position: 'absolute', insetBlock: 0, insetInlineEnd: '26%', width: 2, marginInlineEnd: -1, backgroundColor: 'var(--rival-soft)'},
  at: (place: number) => ({insetInlineStart: \`\${(place * 100).toFixed(2)}%\`}),
  ghost: {
    position: 'absolute',
    insetBlockStart: 25,
    width: 6,
    height: 6,
    marginInlineStart: -3,
    borderRadius: 3,
    backgroundColor: 'var(--rival-soft)',
  },
  ghostMine: {backgroundColor: 'var(--hot)', opacity: 0.4},
  puck: {
    position: 'absolute',
    insetBlockStart: 10,
    width: 36,
    height: 36,
    marginInlineStart: -18,
    borderRadius: 18,
    backgroundColor: 'var(--rival)',
  },
  puckMine: {backgroundColor: 'var(--hot)'},

  transport: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 14, rowGap: 10},
  play: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    flexShrink: 0,
  },
  scrub: {flexGrow: 1, flexBasis: 160, minWidth: 0},
  clock: {width: 52, fontSize: 15, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', textAlign: 'end'},

  // ---- pieces ----
  pieces: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: {default: 16, [PHONE]: 8}},
  piece: {margin: 0, minWidth: 0},
  stage: {
    position: 'relative',
    height: {default: 236, [PHONE]: 164},
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--stage)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    overflow: 'hidden',
    display: 'flex',
    justifyContent: 'center',
  },
  caption: {marginBlockStart: 6, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  phone: {
    position: 'absolute',
    insetBlockStart: 20,
    insetBlockEnd: -24,
    width: {default: 184, [PHONE]: '94%'},
    borderRadius: 24,
    backgroundColor: 'var(--rival-soft)',
    boxShadow: '0 0 0 5px var(--color-text-primary)',
    overflow: 'hidden',
  },
  phoneMap: {
    position: 'absolute',
    inset: 0,
    backgroundImage:
      'linear-gradient(58deg, transparent 46%, var(--color-background-surface) 46%, var(--color-background-surface) 52%, transparent 52%), linear-gradient(-24deg, transparent 58%, var(--color-background-surface) 58%, var(--color-background-surface) 62%, transparent 62%)',
  },
  sheet: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: -60,
    height: 214,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    paddingInline: {default: 14, [PHONE]: 8},
    paddingBlockStart: 8,
    borderStartStartRadius: 20,
    borderStartEndRadius: 20,
    backgroundColor: 'var(--color-background-surface)',
  },
  rise: (place: number) => ({transform: \`translateY(\${((1 - place) * 150).toFixed(1)}px)\`}),
  grab: {alignSelf: 'center', width: 34, height: 4, borderRadius: 2, backgroundColor: 'var(--rival-soft)', marginBlockEnd: 6},
  sheetTitle: {fontSize: {default: 15, [PHONE]: 12}, lineHeight: '18px', fontWeight: 650, whiteSpace: 'nowrap'},
  sheetLine: {display: {default: 'block', [PHONE]: 'none'}, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  sheetButton: {
    marginBlockStart: 8,
    paddingBlock: 7,
    borderRadius: 999,
    backgroundColor: 'var(--hot)',
    color: 'var(--on-hot)',
    fontSize: {default: 13, [PHONE]: 12},
    lineHeight: '18px',
    fontWeight: 600,
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  stageMenu: {flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'center', paddingBlockStart: 22, boxSizing: 'border-box'},
  menuButton: {
    paddingInline: 16,
    paddingBlock: 6,
    borderRadius: 999,
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--color-background-surface)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  menu: {
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 10, [PHONE]: 6},
    width: 'min(164px, 78%)',
    boxSizing: 'border-box',
    marginBlockStart: 8,
    padding: {default: 14, [PHONE]: 10},
    borderRadius: 14,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-med)',
    fontSize: {default: 14, [PHONE]: 12},
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    transformOrigin: 'top center',
  },
  grow: (place: number) => ({
    transform: \`scale(\${Math.max(0, 0.6 + place * 0.4).toFixed(3)})\`,
    opacity: Math.max(0, Math.min(1, place * 1.6)),
  }),
  heartArt: {width: '100%', height: '100%'},
  heart: {fill: 'var(--hot)'},

  // ---- code ----
  codeBox: {
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    overflow: 'hidden',
    flexShrink: 0,
  },
  codeHead: {display: 'flex', paddingInline: 12, paddingBlockStart: 12},
  code: {
    margin: 0,
    padding: 16,
    paddingBlockStart: 12,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '21px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  number: {color: 'var(--hot-text)', fontWeight: 600},
});
`;export{e as default};