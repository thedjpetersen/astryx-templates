var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Multiplayer Whiteboard Replay: twenty-four minutes of four people planning a
 * roof garden, played back in under one.
 *
 * Frame: LayoutContent only. The board fills the screen; a dock at the bottom
 * holds the play key, the clock and one lane per person.
 *
 * The recording is one list of things people did: drew a line, wrote a note,
 * dragged a bed, left a heart. Everything on screen is worked out from that
 * list and the time, so scrubbing backwards un-draws. Cursors are not stored
 * either: while someone is doing something their cursor is on it, and between
 * two things it travels. The lanes are the same list again, so you can see who
 * was busy when, and drag anywhere across them to go there.
 *
 * Press a person to follow them. Drag the board to look around. Say something
 * at a moment and it joins the replay, in your own lane.
 *
 * Keys: Space plays, left and right step, C leaves a comment.
 *
 * Responsive contract:
 * - >760px: the whole board fits; dock is one row, controls beside lanes.
 * - <=760px: the camera follows whoever is chosen, and the dock stacks with
 *   initials instead of names.
 *
 * Fixture policy: one authored recording. The only clock is the frame clock
 * while playing. No randomness, no network assets.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MaximizeIcon, MessageCircleIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= SHAPES =============

type Point = [number, number];

/** Nobody draws a straight line. The same shake every time. */
const shake = (i: number, seed: number) => Math.sin(i * 2.1 + seed) * 1.7 + Math.sin(i * 0.9 + seed * 3) * 1.3;

function box(x: number, y: number, w: number, h: number): Point[] {
  const corners: Point[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  return corners.slice(1).flatMap((to, side) => {
    const from = corners[side];
    const count = Math.max(4, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 34));
    return Array.from({length: count + (side === 3 ? 1 : 0)}, (_, i): Point => [from[0] + ((to[0] - from[0]) * i) / count + shake(i, side + x), from[1] + ((to[1] - from[1]) * i) / count + shake(i, side + y)]);
  });
}

/** A round shape; bumps make it a tree, spikes make it a sun. */
function round(cx: number, cy: number, r: number, bumps = 0, depth = 0, squash = 1): Point[] {
  const count = bumps ? bumps * 6 : 40;
  return Array.from({length: count + 2}, (_, i): Point => {
    const turn = (i / count) * Math.PI * 2 - 1.4;
    const reach = r + (bumps ? Math.abs(Math.sin((turn * bumps) / 2)) * depth : shake(i * 0.4, cx) * 0.6);
    return [cx + Math.cos(turn) * reach, cy + Math.sin(turn) * reach * squash];
  });
}

/** Up and down across a bed: leaves. */
function leaves(x: number, y: number, w: number, h: number): Point[] {
  return Array.from({length: 25}, (_, i): Point => [x + (w * i) / 24, y + (i % 2 ? 0 : h) + shake(i, x) * 2]);
}

const cross = (x: number, y: number, w: number, h: number): Point[] => Array.from({length: 13}, (_, i): Point => [x + (w * i) / 12, y + (i % 2 ? 0 : h) + shake(i, y)]);

// ============= FIXTURES =============

type Who = 'mina' | 'jonas' | 'ada' | 'rui';

const PEOPLE: Record<Who, {name: string; color: string}> = {
  mina: {name: 'Mina', color: '#E8472B'},
  jonas: {name: 'Jonas', color: '#2563EB'},
  ada: {name: 'Adaeze', color: '#0B8457'},
  rui: {name: 'Rui', color: '#8B3FD9'},
};
const CREW: Who[] = ['mina', 'jonas', 'ada', 'rui'];

interface Common {
  id: string;
  who: Who;
  from: number;
  to: number;
  /** Things in one group move together. */
  group?: string;
  /** Rubbed out at this time. */
  gone?: number;
}
type Deed = Common &
  (
    | {kind: 'line'; points: Point[]; ink: string; width?: number; fill?: string; hasTip?: boolean}
    | {kind: 'dots'; points: Point[]; ink: string; size: number}
    | {kind: 'note'; x: number; y: number; paper: string; text: string}
    | {kind: 'words'; x: number; y: number; size: number; text: string}
    | {kind: 'heart'; x: number; y: number}
    | {kind: 'move'; moves: string; start: Point; by: Point}
  );

/** The whole recording runs from 0 to 100. */
const DEEDS: Deed[] = [
  {id: 'roof', who: 'mina', from: 2, to: 9, kind: 'line', points: box(400, 140, 800, 610), ink: 'var(--pen)', width: 7, fill: 'var(--roof)'},
  {id: 'door', who: 'jonas', from: 9, to: 12, kind: 'line', points: [[680, 750], [680, 716], [681, 680], [706, 688], [728, 702], [744, 724], [750, 750]], ink: 'var(--pen)', width: 6},
  {id: 'title', who: 'mina', from: 9.500, to: 12, kind: 'words', x: 404, y: 112, size: 34, text: 'The roof, from above'},
  {id: 'sun', who: 'ada', from: 10, to: 15, kind: 'line', points: round(1376, 142, 44, 11, 24), ink: '#E59A00', width: 6, fill: '#FFC83D'},
  {id: 'weight', who: 'mina', from: 13, to: 16, kind: 'note', x: 110, y: 140, paper: '#FFE27A', text: 'Nothing over 200 kilos near the edge'},
  {id: 'tree', who: 'rui', from: 14, to: 20, kind: 'line', points: round(1070, 440, 84, 9, 20), ink: '#23804F', width: 6, fill: '#8FD6A4'},
  {id: 'trunk', who: 'rui', from: 20.500, to: 21.500, kind: 'dots', points: [[1070, 440]], ink: '#7A4B2A', size: 15},
  {id: 'bed-1', who: 'jonas', from: 13, to: 17, kind: 'line', points: box(460, 186, 310, 92), ink: '#8A5A33', width: 6, fill: '#D9B08C'},
  {id: 'bed-2', who: 'jonas', from: 18, to: 22, kind: 'line', points: box(460, 316, 310, 92), ink: '#8A5A33', width: 6, fill: '#D9B08C'},
  {id: 'lie', who: 'rui', from: 23, to: 26, kind: 'note', x: 110, y: 312, paper: '#FFB9CC', text: 'Somewhere to lie down. I insist.'},
  {id: 'bed-3', who: 'jonas', from: 24, to: 28, kind: 'line', group: 'swap', points: box(840, 602, 310, 92), ink: '#8A5A33', width: 6, fill: '#D9B08C'},
  {id: 'leaf-1', who: 'ada', from: 19, to: 24, kind: 'line', points: leaves(484, 208, 262, 46), ink: '#23804F', width: 6},
  {id: 'leaf-2', who: 'ada', from: 25, to: 29, kind: 'line', points: leaves(484, 338, 262, 46), ink: '#23804F', width: 6},
  {id: 'table', who: 'mina', from: 27, to: 31, kind: 'line', points: round(600, 580, 58), ink: '#8A5A33', width: 6, fill: '#F0C48F'},
  {id: 'stools', who: 'mina', from: 32, to: 36, kind: 'dots', points: [[600, 488], [690, 552], [656, 658], [544, 658], [510, 552]], ink: '#E8472B', size: 17},
  {id: 'six', who: 'ada', from: 30, to: 33, kind: 'note', x: 1286, y: 262, paper: '#B9EBC4', text: 'Tomatoes want six hours of sun'},
  {id: 'leaf-3', who: 'ada', from: 34, to: 38, kind: 'line', group: 'swap', points: leaves(864, 624, 262, 46), ink: '#23804F', width: 6},
  {id: 'fruit', who: 'ada', from: 38.500, to: 43, kind: 'dots', group: 'swap', points: [[890, 640], [934, 660], [980, 636], [1026, 662], [1072, 638], [1110, 660]], ink: '#E8472B', size: 11},
  {id: 'august', who: 'jonas', from: 40, to: 43, kind: 'note', x: 110, y: 500, paper: '#B5DAFF', text: 'Who waters it all in August?'},
  {id: 'me', who: 'ada', from: 45, to: 48, kind: 'note', x: 164, y: 636, paper: '#B9EBC4', text: 'Me. Pay me in tomatoes.'},
  {id: 'barrel', who: 'jonas', from: 46, to: 50, kind: 'line', points: round(456, 470, 32), ink: '#2563EB', width: 6, fill: '#9CC6FF'},
  {id: 'hose', who: 'jonas', from: 50.500, to: 54, kind: 'line', points: [[490, 464], [516, 438], [548, 452], [582, 440], [618, 454], [654, 436], [690, 446], [716, 414]], ink: '#2563EB', width: 6},
  {id: 'none', who: 'jonas', from: 55, to: 58, kind: 'note', x: 1286, y: 436, paper: '#B5DAFF', text: 'That bed gets none. Can we swap?'},
  {id: 'way', who: 'jonas', from: 58.500, to: 60.500, kind: 'line', points: [[880, 590], [866, 540], [858, 490], [862, 430], [880, 370], [908, 312]], ink: '#2563EB', width: 7, hasTip: true, gone: 67},
  {id: 'swap', who: 'jonas', from: 61.500, to: 66, kind: 'move', moves: 'swap', start: [1060, 676], by: [-20, -416]},
  {id: 'heart-1', who: 'ada', from: 62.500, to: 63.200, kind: 'heart', x: 1462, y: 556},
  {id: 'heart-2', who: 'mina', from: 63.500, to: 64.200, kind: 'heart', x: 1430, y: 578},
  {id: 'posts', who: 'rui', from: 67, to: 68.500, kind: 'dots', points: [[846, 660], [1040, 560]], ink: '#7A4B2A', size: 12},
  {id: 'hammock', who: 'rui', from: 69, to: 73, kind: 'line', points: [[846, 660], [880, 676], [920, 676], [964, 654], [1004, 616], [1040, 560], [1000, 574], [956, 588], [910, 608], [874, 632], [846, 660]], ink: '#8B3FD9', width: 6, fill: '#D3B3F5'},
  {id: 'grill', who: 'mina', from: 71, to: 73.500, kind: 'note', x: 1286, y: 612, paper: '#FFE27A', text: 'And a grill, obviously'},
  {id: 'no', who: 'jonas', from: 75, to: 77.500, kind: 'line', points: cross(1300, 654, 176, 44), ink: '#E8472B', width: 8},
  {id: 'heart-3', who: 'rui', from: 78, to: 79, kind: 'heart', x: 262, y: 770},
  {id: 'heart-4', who: 'ada', from: 80, to: 81, kind: 'heart', x: 966, y: 622},
  {id: 'heart-5', who: 'mina', from: 82, to: 83, kind: 'heart', x: 300, y: 442},
  {id: 'when', who: 'mina', from: 85, to: 92, kind: 'words', x: 482, y: 836, size: 46, text: 'Saturday at ten. Bring gloves.'},
  {id: 'ring', who: 'ada', from: 93, to: 97, kind: 'line', points: round(806, 822, 372, 0, 0, 0.115), ink: '#0B8457', width: 7},
];

const END = 100;
const BOARD: Point = [1600, 900];
/** Replay time to minutes and seconds of the real session. */
const clock = (t: number) => {
  const seconds = Math.round(t * 14.4);
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
};

interface Remark {
  id: number;
  at: number;
  x: number;
  y: number;
  text: string;
}

// ============= REPLAY =============

const share = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

/** Where a pen is, part way along what it is drawing. */
function along(points: Point[], p: number): Point {
  const lengths = points.slice(1).map((point, i) => Math.hypot(point[0] - points[i][0], point[1] - points[i][1]));
  let left = p * lengths.reduce((sum, length) => sum + length, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const q = lengths[i] ? left / lengths[i] : 0;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * q, points[i][1] + (points[i + 1][1] - points[i][1]) * q];
    }
    left -= lengths[i];
  }
  return points[points.length - 1];
}

function smooth(points: Point[]): string {
  const mid = (a: Point, b: Point) => \`\${((a[0] + b[0]) / 2).toFixed(1)} \${((a[1] + b[1]) / 2).toFixed(1)}\`;
  const turns = points.slice(1, -1).map((point, i) => \`Q\${point[0].toFixed(1)} \${point[1].toFixed(1)} \${mid(point, points[i + 2])}\`);
  const last = points[points.length - 1];
  return \`M\${points[0][0].toFixed(1)} \${points[0][1].toFixed(1)}L\${mid(points[0], points[1])}\${turns.join('')}L\${last[0].toFixed(1)} \${last[1].toFixed(1)}\`;
}

const PATHS = new Map(DEEDS.flatMap(deed => (deed.kind === 'line' ? [[deed.id, smooth(deed.points)] as const] : [])));
const PER_PERSON = new Map(CREW.map(who => [who, DEEDS.filter(deed => deed.who === who).sort((a, b) => a.from - b.from)]));

/** How far a group has been dragged by time t. */
function shiftOf(group: string | undefined, t: number): Point {
  const move = DEEDS.find(deed => deed.kind === 'move' && deed.moves === group);
  if (!group || move?.kind !== 'move') return [0, 0];
  const p = ease(share(t, move.from, move.to));
  return [move.by[0] * p, move.by[1] * p];
}

function handAt(deed: Deed, p: number): Point {
  switch (deed.kind) {
    case 'line':
      return along(deed.points, p);
    case 'dots':
      return along(deed.points.length > 1 ? deed.points : [deed.points[0], deed.points[0]], p);
    case 'note':
      return [deed.x + 60 + 110 * p, deed.y + 96];
    case 'words':
      return [deed.x + deed.text.length * deed.size * 0.52 * p, deed.y + 8];
    case 'heart':
      return [deed.x, deed.y + 6];
    default:
      return [deed.start[0] + deed.by[0] * ease(p), deed.start[1] + deed.by[1] * ease(p)];
  }
}

/** On the job while busy, travelling while not. */
function cursorAt(who: Who, t: number): {at: Point; busy?: Deed} | null {
  const deeds = PER_PERSON.get(who) ?? [];
  const busy = deeds.find(deed => t >= deed.from && t <= deed.to);
  if (busy) return {at: handAt(busy, share(t, busy.from, busy.to)), busy};
  const next = deeds.find(deed => deed.from > t);
  const last = [...deeds].reverse().find(deed => deed.to < t);
  if (!last) return next && next.from - t < 2 ? {at: handAt(next, 0)} : null;
  const from = handAt(last, 1);
  if (!next) return {at: [from[0] + 40, from[1] - 6]};
  const p = ease(share(t, last.to, next.from));
  const to = handAt(next, 0);
  const bow = Math.sin(p * Math.PI) * 34;
  return {at: [from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p + bow]};
}

// ============= BOARD =============

function Thing({deed, t}: {deed: Deed; t: number}) {
  if (t < deed.from || (deed.gone !== undefined && t > deed.gone) || deed.kind === 'move') return null;
  const p = share(t, deed.from, deed.to);
  const isBusy = p < 1;
  const {color} = PEOPLE[deed.who];
  const [dx, dy] = shiftOf(deed.group, t);
  const place = \`translate(\${dx} \${dy})\`;
  switch (deed.kind) {
    case 'line': {
      const d = PATHS.get(deed.id);
      const [x, y] = deed.points[deed.points.length - 1];
      return (
        <g transform={place}>
          {deed.fill && <path d={d} fill={deed.fill} opacity={share(t, deed.to - 0.6, deed.to + 0.8)} />}
          <path d={d} fill="none" stroke={deed.ink} strokeWidth={deed.width ?? 5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
          {deed.hasTip && p === 1 && <path d={\`M\${x - 26} \${y + 12}L\${x} \${y}L\${x + 4} \${y + 29}\`} fill="none" stroke={deed.ink} strokeWidth={deed.width} strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      );
    }
    case 'dots':
      return (
        <g transform={place} fill={deed.ink}>
          {deed.points.map(([x, y], i) => (p >= i / deed.points.length ? <circle key={i} cx={x} cy={y} r={deed.size} /> : null))}
        </g>
      );
    case 'note':
      return (
        <g transform={\`translate(\${deed.x} \${deed.y}) rotate(\${((deed.x + deed.y) % 5) - 2} 100 70)\`}>
          <rect x="3" y="7" width="204" height="142" rx="6" fill="#000000" opacity="0.13" />
          <rect width="204" height="142" rx="6" fill={deed.paper} stroke={isBusy ? color : 'none'} strokeWidth="5" />
          <foreignObject width="204" height="142">
            <p {...stylex.props(s.noteText)}>{deed.text.slice(0, Math.ceil(deed.text.length * p))}</p>
          </foreignObject>
        </g>
      );
    case 'words':
      return (
        <text x={deed.x} y={deed.y} fontSize={deed.size} {...stylex.props(s.words)}>
          {deed.text.slice(0, Math.ceil(deed.text.length * p))}
        </text>
      );
    default:
      return (
        <g transform={\`translate(\${deed.x} \${deed.y}) scale(\${0.6 + 0.4 * ease(p)})\`}>
          <circle r="21" fill={color} stroke="var(--board)" strokeWidth="4" />
          <path d="M0 10C-12 2-11-8-5-8-2-8 0-5 0-4 0-5 2-8 5-8c6 0 7 10-5 18Z" fill="#FFFFFF" />
        </g>
      );
  }
}

function Cursor({who, t, zoom}: {who: Who; t: number; zoom: number}) {
  const now = cursorAt(who, t);
  if (!now) return null;
  const {name, color} = PEOPLE[who];
  const width = name.length * 12 + 26;
  return (
    <g transform={\`translate(\${now.at[0]} \${now.at[1]}) scale(\${1 / Math.sqrt(zoom)})\`} opacity={now.busy ? 1 : 0.72}>
      <path d="M0 0 9 27 15 16 27 11Z" fill={color} stroke="var(--board)" strokeWidth="3" strokeLinejoin="round" />
      <rect x="18" y="22" width={width} height="32" rx="16" fill={color} />
      <text x={18 + width / 2} y="44" textAnchor="middle" {...stylex.props(s.tag)}>
        {name}
      </text>
    </g>
  );
}

// ============= PAGE =============

const START = 63.9;
const SPEEDS = ['1', '2', '4'];
type Camera = {x: number; y: number; zoom: number};

export default function MultiplayerWhiteboardReplay() {
  const isPhone = useMediaQuery('(max-width: 760px)');
  const [t, setT] = useState(START);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState('1');
  const [chosen, setChosen] = useState<Who | null | undefined>(undefined);
  const [camera, setCamera] = useState<Camera | null>(null);
  const [remarks, setRemarks] = useState<Remark[]>([{id: 1, at: 52, x: 456, y: 470, text: 'A full barrel is 180 kilos. Just fits!'}]);
  const [openRemark, setOpenRemark] = useState<number | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [draft, setDraft] = useState<{x: number; y: number; text: string} | null>(null);
  const stage = useRef<SVGSVGElement>(null);
  const lanes = useRef<HTMLDivElement>(null);
  const drag = useRef<{x: number; y: number; camera: Camera; moved: boolean} | null>(null);

  // On a phone the board is too wide to read, so it opens on whoever is busy.
  const follow = chosen === undefined ? (isPhone ? 'jonas' : null) : chosen;
  const view: Point = isPhone ? [720, 900] : BOARD;
  const fit = isPhone ? view[0] / BOARD[0] : 1;

  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    let before: number | null = null;
    const step = (now: number) => {
      const passed = before === null ? 0 : (now - before) / 1000;
      before = now;
      setT(was => Math.min(END, was + passed * 2 * Number(speed)));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, speed]);

  const isOver = t >= END;
  const isRunning = isPlaying && !isOver;

  let look: Camera = camera ?? {x: BOARD[0] / 2, y: BOARD[1] / 2, zoom: fit};
  if (follow && !camera) {
    // Averaging a moment either side keeps the camera calm while the hand is not.
    const near = [-3, -2, -1, 0, 1, 2, 3].flatMap(by => cursorAt(follow, Math.min(END, Math.max(0, t + by)))?.at ?? []);
    const xs = near.filter((_, i) => i % 2 === 0);
    const ys = near.filter((_, i) => i % 2 === 1);
    if (xs.length) look = {x: xs.reduce((a, b) => a + b, 0) / xs.length, y: ys.reduce((a, b) => a + b, 0) / ys.length, zoom: isPhone ? 1.1 : 1.7};
  }

  const goTo = (next: number) => setT(Math.min(END, Math.max(0, next)));
  const play = () => {
    if (isOver) setT(0);
    setIsPlaying(isOver || !isPlaying);
  };
  const pick = (who: Who) => {
    setChosen(follow === who && !camera ? null : who);
    setCamera(null);
  };
  const zoomBy = (by: number) => {
    setCamera({...look, zoom: Math.min(3.2, Math.max(fit * 0.8, look.zoom * by))});
  };

  const toBoard = (x: number, y: number): Point => {
    const matrix = stage.current?.getScreenCTM();
    if (!matrix) return [0, 0];
    return [((x - matrix.e) / matrix.a - view[0] / 2) / look.zoom + look.x, ((y - matrix.f) / matrix.d - view[1] / 2) / look.zoom + look.y];
  };

  const onDown = (event: PointerEvent<SVGSVGElement>) => {
    if ((event.target as Element).closest('[data-pin]')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {x: event.clientX, y: event.clientY, camera: look, moved: false};
  };
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const from = drag.current;
    const matrix = stage.current?.getScreenCTM();
    if (!from || !matrix || isAsking) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (!from.moved && Math.hypot(dx, dy) < 5) return;
    from.moved = true;
    setCamera({zoom: from.camera.zoom, x: from.camera.x - dx / matrix.a / from.camera.zoom, y: from.camera.y - dy / matrix.d / from.camera.zoom});
  };
  const onUp = (event: PointerEvent<SVGSVGElement>) => {
    const from = drag.current;
    drag.current = null;
    if (!from || from.moved) return;
    if (isAsking) {
      const [x, y] = toBoard(event.clientX, event.clientY);
      setDraft({x, y, text: ''});
      setIsAsking(false);
    } else setOpenRemark(null);
  };

  const ask = () => {
    setIsPlaying(false);
    setDraft(null);
    setIsAsking(!isAsking);
  };
  const say = () => {
    if (!draft?.text.trim()) return;
    const id = remarks.length + 1;
    setRemarks([...remarks, {id, at: t, x: draft.x, y: draft.y, text: draft.text.trim()}]);
    setOpenRemark(id);
    setDraft(null);
  };

  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const track = lanes.current?.getBoundingClientRect();
    if (track) goTo(((event.clientX - track.left) / track.width) * END);
  };

  const onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT') {
      if (event.key === 'Enter') say();
      if (event.key === 'Escape') setDraft(null);
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === ' ' && target.tagName !== 'BUTTON') {
      event.preventDefault();
      play();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (target.getAttribute('role') === 'radio') return;
      event.preventDefault();
      goTo(t + (event.key === 'ArrowLeft' ? -1 : 1));
    } else if (event.key === 'c') ask();
    else if (event.key === 'Escape') setIsAsking(false);
  };

  const pins = useMemo(() => remarks.filter(remark => remark.at <= t), [remarks, t]);

  return (
    <div {...stylex.props(s.page)} style={brandVars} onKeyDown={onKey}>
      <Layout
        height="fill"
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <main {...stylex.props(s.main)}>
              <div {...stylex.props(s.stage)}>
                <svg
                  ref={stage}
                  viewBox={\`0 0 \${view[0]} \${view[1]}\`}
                  role="img"
                  aria-label={\`The board after \${clock(t)}\`}
                  onPointerDown={onDown}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={() => {
                    drag.current = null;
                  }}
                  {...stylex.props(s.svg, isAsking && s.svgAsking)}>
                  <defs>
                    <pattern id="whiteboard-dots" width="32" height="32" patternUnits="userSpaceOnUse">
                      <circle cx="16" cy="16" r="1.900" fill="var(--dot)" />
                    </pattern>
                  </defs>
                  <g {...stylex.props(s.camera, camera !== null && s.cameraHeld)} style={{transform: \`translate(\${view[0] / 2 - look.x * look.zoom}px, \${view[1] / 2 - look.y * look.zoom}px) scale(\${look.zoom})\`}}>
                    <rect x="-3200" y="-3200" width="8000" height="7300" fill="url(#whiteboard-dots)" />
                    {DEEDS.map(deed => (
                      <Thing key={deed.id} deed={deed} t={t} />
                    ))}
                    {pins.map(remark => (
                      <g key={remark.id} data-pin role="button" tabIndex={0} aria-label={\`Your comment: \${remark.text}\`} transform={\`translate(\${remark.x} \${remark.y})\`} onClick={() => setOpenRemark(openRemark === remark.id ? null : remark.id)} onKeyDown={event => event.key === 'Enter' && setOpenRemark(openRemark === remark.id ? null : remark.id)} {...stylex.props(s.pin)}>
                        <path d="M0 0C-3-9-24-14-24-34a24 24 0 1 1 48 0C24-14 3-9 0 0Z" fill="var(--pen)" stroke="var(--board)" strokeWidth="4" />
                        <path d="M-10-39h20M-10-30h12" stroke="var(--board)" strokeWidth="4" strokeLinecap="round" />
                      </g>
                    ))}
                    {draft && <circle cx={draft.x} cy={draft.y} r="15" fill="var(--pen)" stroke="var(--board)" strokeWidth="5" />}
                    {CREW.map(who => (
                      <Cursor key={who} who={who} t={t} zoom={look.zoom} />
                    ))}
                    {pins
                      .filter(remark => remark.id === openRemark)
                      .map(remark => (
                        <foreignObject key={remark.id} x={remark.x + 34} y={remark.y - 64} width="300" height="150" pointerEvents="none">
                          <p {...stylex.props(s.bubble)}>{remark.text}</p>
                        </foreignObject>
                      ))}
                  </g>
                </svg>

                <div {...stylex.props(s.title)}>
                  <h1 {...stylex.props(s.h1)}>Roof garden</h1>
                  <p {...stylex.props(s.sub)}>Tuesday’s board, 24 minutes</p>
                </div>
                <div {...stylex.props(s.tools)}>
                  <IconButton label="Closer" tooltip="Closer" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => zoomBy(1.35)} />
                  <IconButton label="Further" tooltip="Further" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => zoomBy(1 / 1.35)} />
                  <IconButton
                    label="Whole board"
                    tooltip="Whole board"
                    variant="ghost"
                    icon={<Icon icon={MaximizeIcon} size="sm" />}
                    onClick={() => {
                      setChosen(null);
                      setCamera(null);
                    }}
                  />
                </div>
                {(isAsking || draft) && (
                  <div {...stylex.props(s.ask)}>
                    {draft ? (
                      <>
                        <div {...stylex.props(s.askField)}>
                          <TextInput label="Your comment" isLabelHidden placeholder={\`Say something at \${clock(t)}\`} value={draft.text} onChange={text => setDraft({...draft, text})} hasAutoFocus />
                        </div>
                        <Button label="Post" variant="primary" onClick={say} isDisabled={!draft.text.trim()} />
                        <Button label="Cancel" variant="ghost" onClick={() => setDraft(null)} />
                      </>
                    ) : (
                      <>
                        <p {...stylex.props(s.askText)}>Tap where you want to say it</p>
                        <Button label="Cancel" variant="ghost" onClick={() => setIsAsking(false)} />
                      </>
                    )}
                  </div>
                )}
              </div>

              <section {...stylex.props(s.dock)} aria-label="Replay">
                <div {...stylex.props(s.controls)}>
                  <button type="button" aria-label={isRunning ? 'Pause' : 'Play'} onClick={play} {...stylex.props(s.play)}>
                    <svg viewBox="0 0 32 32" {...stylex.props(s.playArt)} aria-hidden>
                      {isRunning ? <path d="M9 7h5v18H9zM18 7h5v18h-5z" /> : <path d="M11 6.500 26 16 11 25.500Z" strokeLinejoin="round" stroke="currentColor" strokeWidth="2" />}
                    </svg>
                  </button>
                  <div {...stylex.props(s.times)}>
                    <p {...stylex.props(s.time)}>{clock(t)}</p>
                    <SegmentedControl label="Speed" size="sm" value={speed} onChange={setSpeed}>
                      {SPEEDS.map(value => (
                        <SegmentedControlItem key={value} value={value} label={\`\${value}×\`} />
                      ))}
                    </SegmentedControl>
                  </div>
                </div>

                <div {...stylex.props(s.lanes)}>
                  <div {...stylex.props(s.names)}>
                    {CREW.map(who => {
                      const isOn = follow === who && !camera;
                      return (
                        <button key={who} type="button" aria-pressed={isOn} aria-label={isOn ? \`Stop following \${PEOPLE[who].name}\` : \`Follow \${PEOPLE[who].name}\`} onClick={() => pick(who)} {...stylex.props(s.name, isOn && s.nameOn(PEOPLE[who].color))}>
                          <span {...stylex.props(s.face, s.fill(PEOPLE[who].color))}>{PEOPLE[who].name[0]}</span>
                          <span {...stylex.props(s.fullName)}>{PEOPLE[who].name}</span>
                        </button>
                      );
                    })}
                    <button type="button" aria-pressed={isAsking} aria-label="Say something here" onClick={ask} {...stylex.props(s.name, isAsking && s.nameOn('var(--pen)'))}>
                      <span {...stylex.props(s.face, s.faceYou)}>
                        <Icon icon={MessageCircleIcon} size="xsm" color="inherit" />
                      </span>
                      <span {...stylex.props(s.fullName)}>You</span>
                    </button>
                  </div>
                  <div
                    ref={lanes}
                    role="slider"
                    tabIndex={0}
                    aria-label="Time"
                    aria-valuemin={0}
                    aria-valuemax={END}
                    aria-valuenow={Math.round(t)}
                    aria-valuetext={clock(t)}
                    onPointerDown={event => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      scrub(event);
                    }}
                    onPointerMove={event => {
                      if (event.currentTarget.hasPointerCapture(event.pointerId)) scrub(event);
                    }}
                    {...stylex.props(s.track)}>
                    {CREW.map(who => (
                      <div key={who} {...stylex.props(s.lane)}>
                        {(PER_PERSON.get(who) ?? []).map(deed => (
                          <span key={deed.id} {...stylex.props(s.mark, s.span(\`\${deed.from}%\`, \`\${deed.to - deed.from}%\`, PEOPLE[who].color), deed.from > t && s.markAhead)} />
                        ))}
                      </div>
                    ))}
                    <div {...stylex.props(s.lane)}>
                      {remarks.map(remark => (
                        <span key={remark.id} {...stylex.props(s.mark, s.markRound, s.span(\`calc(\${remark.at}% - 6px)\`, '12px', 'var(--pen)'), remark.at > t && s.markAhead)} />
                      ))}
                    </div>
                    <span {...stylex.props(s.head, s.across(\`\${t}%\`))}>
                      <span {...stylex.props(s.headKnob)} />
                    </span>
                  </div>
                </div>
              </section>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 760px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--board': 'light-dark(#FBFAF7, #1B1D22)',
  '--dot': 'light-dark(#DAD7CE, #353941)',
  '--roof': 'light-dark(#F1EDE3, #282B32)',
  '--pen': 'light-dark(#1E1F24, #F3F1EA)',
  '--dock': 'light-dark(#FFFFFF, #101115)',
  '--lane': 'light-dark(#F1F0EC, #1E2026)',
  '--soft': 'light-dark(#5E6067, #A8AAB2)',
  '--color-background-surface': 'light-dark(#FBFAF7, #1B1D22)',
  '--color-accent': 'light-dark(#1E1F24, #F3F1EA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1E1F24)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--board)', color: 'var(--pen)', fontFamily: 'var(--font-family-body)'},
  main: {display: 'flex', flexDirection: 'column', height: '100%'},

  // ---- board ----
  stage: {position: 'relative', flexGrow: 1, minHeight: 0, backgroundColor: 'var(--board)', overflow: 'hidden'},
  svg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', touchAction: 'none', cursor: {default: 'grab', ':active': 'grabbing'}, userSelect: 'none', WebkitUserSelect: 'none'},
  svgAsking: {cursor: 'crosshair'},
  camera: {transitionProperty: 'transform', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)'},
  cameraHeld: {transitionDuration: '0ms'},
  noteText: {margin: 0, padding: 16, fontSize: 23, lineHeight: '28px', fontWeight: 550, color: '#1E1F24', textWrap: 'pretty'},
  words: {fontFamily: 'var(--font-family-body)', fontWeight: 700, letterSpacing: '-0.02em', fill: 'var(--pen)'},
  tag: {fontFamily: 'var(--font-family-body)', fontSize: 19, fontWeight: 650, fill: '#FFFFFF'},
  pin: {cursor: 'pointer', outline: 'none', filter: {default: 'none', ':focus-visible': 'drop-shadow(0 0 5px var(--pen))'}},
  bubble: {display: 'inline-block', margin: 0, padding: '14px 18px', borderRadius: '6px 22px 22px 22px', backgroundColor: 'var(--pen)', color: 'var(--board)', fontSize: 22, lineHeight: '28px', fontWeight: 550},

  title: {position: 'absolute', insetBlockStart: {default: 10, [PHONE]: 6}, insetInlineStart: {default: 12, [PHONE]: 6}, paddingBlock: 8, paddingInline: {default: 14, [PHONE]: 9}, borderRadius: 16, backgroundColor: 'var(--board)', pointerEvents: 'none'},
  h1: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--pen)'},
  sub: {margin: 0, fontSize: {default: 14, [PHONE]: 13}, lineHeight: '20px', color: 'var(--soft)'},
  tools: {position: 'absolute', insetBlockStart: {default: 18, [PHONE]: 10}, insetInlineEnd: {default: 22, [PHONE]: 10}, display: 'flex', gap: 2, padding: 4, borderRadius: 22, backgroundColor: 'var(--dock)', boxShadow: '0 1px 2px rgba(0, 0, 0, 0.1), 0 4px 14px rgba(0, 0, 0, 0.1)'},
  ask: {
    position: 'absolute',
    insetInline: 0,
    marginInline: 'auto',
    insetBlockEnd: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: 'fit-content',
    maxWidth: 'calc(100% - 24px)',
    boxSizing: 'border-box',
    padding: 8,
    borderRadius: 26,
    backgroundColor: 'var(--dock)',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.12), 0 12px 32px rgba(0, 0, 0, 0.2)',
  },
  askField: {width: {default: 320, [PHONE]: 170}},
  askText: {margin: 0, paddingInlineStart: 14, fontSize: 15, lineHeight: '20px', fontWeight: 550},

  // ---- dock ----
  dock: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: {default: 'center', [PHONE]: 'stretch'},
    gap: {default: 32, [PHONE]: 12},
    flexShrink: 0,
    boxSizing: 'border-box',
    padding: {default: '16px 28px 18px 24px', [PHONE]: '12px 14px 16px'},
    backgroundColor: 'var(--dock)',
    boxShadow: '0 -1px 0 rgba(120, 120, 130, 0.18)',
  },
  controls: {display: 'flex', alignItems: 'center', gap: 16},
  play: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 76, [PHONE]: 56},
    height: {default: 76, [PHONE]: 56},
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 38,
    backgroundColor: 'var(--pen)',
    color: 'var(--dock)',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.95)'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--pen)'},
    outlineOffset: 3,
  },
  playArt: {width: 34, height: 34, fill: 'currentColor'},
  times: {display: 'flex', flexDirection: {default: 'column', [PHONE]: 'row'}, alignItems: {default: 'flex-start', [PHONE]: 'center'}, justifyContent: 'space-between', gap: 6, flexGrow: 1},
  time: {margin: 0, minWidth: 104, fontSize: 38, lineHeight: '42px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums', color: 'var(--pen)'},

  lanes: {display: 'flex', gap: {default: 14, [PHONE]: 8}, flexGrow: 1, minWidth: 0},
  names: {display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0},
  name: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 28,
    padding: {default: '0 14px 0 3px', [PHONE]: '0 3px'},
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--lane)'}},
    color: 'var(--pen)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--pen)'},
    outlineOffset: 1,
  },
  nameOn: (color: string) => ({backgroundColor: color, color: color === 'var(--pen)' ? 'var(--dock)' : '#FFFFFF'}),
  face: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 11, color: '#FFFFFF', fontSize: 13, lineHeight: 1, fontWeight: 700, flexShrink: 0},
  faceYou: {backgroundColor: 'var(--pen)', color: 'var(--dock)'},
  fill: (color: string) => ({backgroundColor: color}),
  fullName: {display: {default: 'inline', [PHONE]: 'none'}},
  track: {position: 'relative', display: 'flex', flexDirection: 'column', gap: 4, flexGrow: 1, minWidth: 0, cursor: 'ew-resize', touchAction: 'none', borderRadius: 8, outline: {default: 'none', ':focus-visible': '2px solid var(--pen)'}, outlineOffset: 5},
  lane: {position: 'relative', height: 28, borderRadius: 8, backgroundColor: 'var(--lane)', overflow: 'hidden', pointerEvents: 'none'},
  mark: {position: 'absolute', insetBlock: 5, minWidth: 5, borderRadius: 5},
  markRound: {insetBlock: 8, borderRadius: 6},
  markAhead: {opacity: 0.28},
  span: (left: string, width: string, color: string) => ({insetInlineStart: left, width, backgroundColor: color}),
  head: {position: 'absolute', insetBlock: -4, width: 3, marginInlineStart: -1.5, borderRadius: 2, backgroundColor: 'var(--pen)', boxShadow: '0 0 0 2px var(--dock)', pointerEvents: 'none'},
  headKnob: {position: 'absolute', insetBlockStart: -7, insetInlineStart: -6, width: 15, height: 15, borderRadius: 8, backgroundColor: 'var(--pen)', boxShadow: '0 0 0 2px var(--dock)'},
  across: (left: string) => ({insetInlineStart: left}),
});
`;export{e as default};