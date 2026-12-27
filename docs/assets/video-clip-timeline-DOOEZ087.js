var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Clip Timeline: cut a 38 second launch film on four tracks.
 *
 * Frame: LayoutHeader 52 (film, undo, frame shape, Export) | LayoutContent
 * with a stage row (media 220, monitor, clip settings 284) over a 316px
 * timeline: toolbar 44, ruler 28, tracks 36 / 68 / 52 / 52.
 *
 * Every time in the file is a whole number of frames at 24 fps, and one
 * pixels-per-frame scale places the ruler, clips, waveforms and playhead.
 *
 * Moving a clip looks for the nearest gap it fits, so clips on a track never
 * overlap. Edges snap to other clips and to the playhead within 8px. The
 * blade cuts where you click. Changing speed changes length.
 *
 * Keyboard: V select, B blade, S split at playhead, N snap, Space play,
 * Left and Right step a frame (Shift for a second), Delete removes,
 * Shift + Delete also closes the gap, Cmd or Ctrl + Z undoes.
 *
 * Responsive contract:
 * - >=1100px: media, monitor and clip settings above the timeline.
 * - 760 to 1099px: media moves behind the Add button.
 * - <760px: monitor over timeline. Track names shrink to icons, clip settings
 *   and media open in bottom sheets.
 *
 * Color policy: the monitor and the film frames are picture and stay as shot.
 * Clip colors come from paired light and dark values.
 *
 * Fixture policy: fixed media and fixed starting cut. No clocks, no network.
 */

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  AudioLinesIcon,
  EyeIcon,
  EyeOffIcon,
  FilmIcon,
  LockIcon,
  LockOpenIcon,
  MagnetIcon,
  MousePointer2Icon,
  Music2Icon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Redo2Icon,
  ScissorsIcon,
  SlidersHorizontalIcon,
  StepBackIcon,
  StepForwardIcon,
  Trash2Icon,
  TypeIcon,
  Undo2Icon,
  Volume2Icon,
  VolumeXIcon,
  ZoomInIcon,
} from 'lucide-react';

// ============= FOOTAGE =============
// Five shots of a launch film for a bicycle, drawn once as SVG symbols and
// re-used for the monitor and every filmstrip. Literal color: picture, not chrome.

const SPOKES = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165];

function Wheel({x, y, r, tire}: {x: number; y: number; r: number; tire: string}) {
  return (
    <g transform={\`translate(\${x} \${y})\`} fill="none">
      <circle r={r} stroke={tire} strokeWidth={r * 0.1} />
      <circle r={r * 0.9} stroke="#cdd2d4" strokeWidth={r * 0.05} />
      <g stroke="#dfe3e4" strokeWidth={r * 0.012} opacity="0.75">
        {SPOKES.map(a => (
          <path key={a} d={\`M\${-r * 0.88} 0H\${r * 0.88}\`} transform={\`rotate(\${a})\`} />
        ))}
      </g>
      <circle r={r * 0.09} fill="#30363a" stroke="#cdd2d4" strokeWidth={r * 0.03} />
    </g>
  );
}

function Bike({frame, dark}: {frame: string; dark: string}) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <Wheel x={90} y={150} r={70} tire={dark} />
      <Wheel x={310} y={150} r={70} tire={dark} />
      <path
        d="M90 150L144 62M90 150h100M144 62l46 88M150 72L276 60M190 150l90-74"
        stroke={frame}
        strokeWidth="9"
      />
      <path d="M272 42l12 40c8 26 18 44 26 68" stroke={frame} strokeWidth="8" />
      <path d="M144 62l-8-22" stroke="#c9ced0" strokeWidth="6" />
      <path
        d="M112 36c14-6 34-6 52 2-10 8-40 8-52-2z"
        fill="#7b4a2a"
        stroke="#7b4a2a"
        strokeWidth="3"
      />
      <path
        d="M272 42l-3-12M269 30c10-4 24-4 32 4 4 6 0 14-8 16"
        stroke="#3a4044"
        strokeWidth="6"
      />
      <circle cx="190" cy="150" r="20" stroke="#3a4044" strokeWidth="6" />
      <path d="M190 130L92 141M190 170l-98-11" stroke="#3a4044" strokeWidth="2.4" />
      <path d="M190 150l18 34M200 185h18" stroke="#3a4044" strokeWidth="6" />
      <path d="M176 152l-14-31M154 120h16" stroke="#3a4044" strokeWidth="5" />
    </g>
  );
}

const PETALS = [
  [40, 318, 1.1],
  [92, 340, 0.9],
  [150, 326, 1.2],
  [208, 346, 0.8],
  [262, 330, 1],
  [330, 344, 1.1],
  [396, 328, 0.9],
  [452, 346, 1.2],
  [510, 330, 1],
  [566, 344, 0.9],
  [612, 322, 1.2],
];

function Footage() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="bk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fb4d6" />
          <stop offset="0.6" stopColor="#cfe6df" />
          <stop offset="1" stopColor="#ffe9bd" />
        </linearGradient>
        <radialGradient id="bk-sun">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.16" stopColor="#fff0b8" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bk-hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fb069" />
          <stop offset="1" stopColor="#3f7d4c" />
        </linearGradient>
        <linearGradient id="bk-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9beb0" />
          <stop offset="1" stopColor="#7d766f" />
        </linearGradient>
        <radialGradient id="bk-studio" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0" stopColor="#ffb38f" />
          <stop offset="0.55" stopColor="#ef7a58" />
          <stop offset="1" stopColor="#9c3527" />
        </radialGradient>
        <radialGradient id="bk-dark" cx="0.62" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#40606b" />
          <stop offset="1" stopColor="#0c1418" />
        </radialGradient>
        <linearGradient id="bk-tire" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#86949a" />
          <stop offset="0.4" stopColor="#262c30" />
          <stop offset="1" stopColor="#08090a" />
        </linearGradient>
        <linearGradient id="bk-wall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3d6b4" />
          <stop offset="1" stopColor="#d79a72" />
        </linearGradient>
        <linearGradient id="bk-street" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8a08c" />
          <stop offset="1" stopColor="#6f5e54" />
        </linearGradient>
        <filter id="bk-soft" x="-30%" y="-150%" width="160%" height="400%">
          <feGaussianBlur stdDeviation="7" />
        </filter>

        <symbol id="shot-hills" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#bk-sky)" />
          <circle cx="470" cy="118" r="210" fill="url(#bk-sun)" />
          <path
            d="M0 188c70-46 130-54 196-24 50-50 120-66 190-20 70-30 170-34 254 14v202H0z"
            fill="#8fbfae"
            opacity="0.8"
          />
          <path d="M0 226c90-34 180-40 270-12 110-36 240-40 370-4v150H0z" fill="#6da176" />
          <path d="M0 262c120-40 250-50 360-24 100 22 190 16 280-6v128H0z" fill="url(#bk-hill)" />
          <path
            d="M184 360c30-46 110-60 176-74 50-10 60-24 26-34-20-6-30-12-20-16h14c-8 6 6 10 28 14 60 12 60 40 4 56-50 14-74 28-88 54z"
            fill="url(#bk-road)"
          />
          <path
            d="M256 360c20-30 70-42 124-56 40-10 56-30 24-42"
            stroke="#fff6df"
            strokeWidth="2.4"
            strokeDasharray="12 10"
            fill="none"
            opacity="0.8"
          />
          <g transform="translate(300 214) scale(.24)">
            <Bike frame="#e4572e" dark="#20262a" />
            <path
              d="M140 34C128-20 150-66 196-92l36 22c-6 40-20 56-34 84l-10 40 14 60"
              stroke="#f4efe4"
              strokeWidth="26"
              fill="none"
              strokeLinejoin="round"
            />
            <path
              d="M212-70l30 56 40 44"
              stroke="#c98a68"
              strokeWidth="14"
              fill="none"
              strokeLinecap="round"
            />
            <circle cx="232" cy="-112" r="26" fill="#c98a68" />
            <path d="M204-116c0-34 56-38 62-4z" fill="#20262a" />
          </g>
          <g>
            {PETALS.map(([x, y, k], i) => (
              <g key={x} transform={\`translate(\${x} \${y}) scale(\${k})\`}>
                <path d="M0 0c-2 14 1 26 0 40" stroke="#2f6b3f" strokeWidth="3" fill="none" />
                <circle
                  r="8"
                  fill={i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? '#fff4ec' : '#f28482'}
                />
                <circle r="3" fill="#b5541c" />
              </g>
            ))}
          </g>
        </symbol>

        <symbol id="shot-studio" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#bk-studio)" />
          <path d="M0 268c160-22 480-22 640 0v92H0z" fill="#ffd0b3" opacity="0.32" />
          <ellipse
            cx="320"
            cy="312"
            rx="230"
            ry="17"
            fill="#5c1a12"
            opacity="0.5"
            filter="url(#bk-soft)"
          />
          <g transform="translate(104 72) scale(1.08)">
            <Bike frame="#fdf3e3" dark="#2a2422" />
          </g>
        </symbol>

        <symbol id="shot-wheel" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#bk-dark)" />
          <circle cx="520" cy="70" r="46" fill="#ffd9a0" opacity="0.35" filter="url(#bk-soft)" />
          <circle cx="592" cy="150" r="30" fill="#e4572e" opacity="0.45" filter="url(#bk-soft)" />
          <circle cx="250" cy="330" r="262" fill="none" stroke="url(#bk-tire)" strokeWidth="44" />
          <circle
            cx="250"
            cy="330"
            r="284"
            fill="none"
            stroke="#0a0c0d"
            strokeWidth="7"
            strokeDasharray="13 8"
          />
          <circle cx="250" cy="330" r="232" fill="none" stroke="#dfe6e8" strokeWidth="13" />
          <circle cx="250" cy="330" r="226" fill="none" stroke="#7d8b91" strokeWidth="3" />
          <g stroke="#e8eef0" strokeWidth="2.2" opacity="0.8">
            {[...SPOKES, 180, 195, 210, 225, 240, 255, 270, 285, 300, 315, 330, 345].map(a => (
              <path
                key={a}
                d={\`M250 \${330 - 40}L\${250 + (a % 30 === 0 ? 14 : -14)} \${330 - 226}\`}
                transform={\`rotate(\${a} 250 330)\`}
              />
            ))}
          </g>
          <circle cx="250" cy="330" r="44" fill="#1a2226" stroke="#cfd8db" strokeWidth="7" />
          <path
            d="M250 330C370 250 420 130 430-20"
            stroke="#e4572e"
            strokeWidth="30"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M262 316C366 238 410 130 420-20"
            stroke="#ffb091"
            strokeWidth="4"
            fill="none"
            opacity="0.8"
          />
        </symbol>

        <symbol id="shot-street" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#bk-wall)" />
          <path d="M0 0h640v26H0z" fill="#b97752" />
          <g>
            <rect x="30" y="72" width="164" height="200" rx="3" fill="#2f4b52" />
            <path d="M42 84h140v110H42z" fill="#89b3b1" />
            <path d="M42 84h70L42 176z" fill="#cfe3dd" opacity="0.7" />
            <path d="M56 194v-34h22v34zM96 194v-52h16v52zM132 194v-26h34v26z" fill="#e8c07a" />
            <path d="M20 58h184l12 34H8z" fill="#e4572e" />
            <path d="M52 58h32l-3 34H42zM116 58h32l5 34h-37zM180 58h24l12 34h-32z" fill="#fff1de" />
            <rect x="252" y="58" width="96" height="214" rx="48" fill="#7a4a33" />
            <rect x="262" y="68" width="76" height="204" rx="38" fill="#24414a" />
            <circle cx="328" cy="182" r="4" fill="#f4d06b" />
            <rect x="404" y="70" width="196" height="150" rx="3" fill="#7a4a33" />
            <path d="M414 80h84v130h-84zM506 80h84v130h-84z" fill="#a9c9c2" />
            <path d="M414 80h60l-60 90zM506 80h60l-60 90z" fill="#e3f0e6" opacity="0.6" />
            <path d="M398 220h208v18H398z" fill="#4d6b45" />
          </g>
          <g fill="#f28482">
            {[410, 434, 456, 482, 506, 530, 552, 578, 598].map((x, i) => (
              <circle
                key={x}
                cx={x}
                cy={216 - (i % 3) * 5}
                r={8}
                fill={i % 2 === 0 ? '#f28482' : '#fff1de'}
              />
            ))}
          </g>
          <rect y="270" width="640" height="90" fill="url(#bk-street)" />
          <path d="M0 270h640v9H0z" fill="#e7cdb1" />
          <path
            d="M0 304h640M0 336h640M80 279l-20 25M220 279l-14 25M360 279v25M500 279l14 25M140 304l-20 32M300 304l-6 32M460 304l8 32M600 304l22 32"
            stroke="#55473f"
            strokeWidth="1.6"
            opacity="0.6"
            fill="none"
          />
          <ellipse
            cx="300"
            cy="334"
            rx="180"
            ry="10"
            fill="#241a15"
            opacity="0.4"
            filter="url(#bk-soft)"
          />
          <g transform="translate(130 146) scale(.84)">
            <Bike frame="#1f6f78" dark="#1d1a18" />
          </g>
        </symbol>

        <symbol id="shot-end" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="#fdf0dd" />
          <circle cx="320" cy="150" r="74" fill="#e4572e" />
          <g
            stroke="#fdf0dd"
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round">
            <circle cx="290" cy="166" r="22" />
            <circle cx="352" cy="166" r="22" />
            <path d="M290 166l20-38 32 38h-52M310 128l34-4 8 42M302 120h14" />
          </g>
          <path d="M0 316h640v44H0z" fill="#1f6f78" />
          <path d="M0 316h640" stroke="#f4b942" strokeWidth="8" />
        </symbol>
      </defs>
    </svg>
  );
}

type ShotId = 'hills' | 'studio' | 'wheel' | 'street' | 'end';

// ============= FIXTURES =============

const FPS = 24;
type TrackId = 'titles' | 'video' | 'voice' | 'music';

interface Track {
  id: TrackId;
  name: string;
  height: number;
  icon: typeof FilmIcon;
  isAudio: boolean;
}

const TRACKS: Track[] = [
  {id: 'titles', name: 'Titles', height: 36, icon: TypeIcon, isAudio: false},
  {id: 'video', name: 'Video', height: 68, icon: FilmIcon, isAudio: false},
  {id: 'voice', name: 'Voice', height: 52, icon: AudioLinesIcon, isAudio: true},
  {id: 'music', name: 'Music', height: 52, icon: Music2Icon, isAudio: true},
];

interface Clip {
  id: string;
  track: TrackId;
  name: string;
  shot?: ShotId;
  /** Words on screen, for title clips. */
  text?: string;
  start: number;
  length: number;
  /** First source frame used. */
  from: number;
  /** Frames available in the source. */
  source: number;
  speed: number;
  opacity: number;
  scale: number;
  /** Volume in decibels. */
  gain: number;
  fadeIn: number;
  fadeOut: number;
}

const BASE = {from: 0, speed: 1, opacity: 100, scale: 100, gain: 0, fadeIn: 0, fadeOut: 0};
const f = (seconds: number) => Math.round(seconds * FPS);

const CUT: Clip[] = [
  {
    ...BASE,
    id: 't1',
    track: 'titles',
    name: 'Opening title',
    text: 'Take the long way',
    start: f(1.5),
    length: f(5),
    source: f(600),
    fadeIn: 14,
    fadeOut: 14,
  },
  {
    ...BASE,
    id: 't2',
    track: 'titles',
    name: 'Weight line',
    text: 'Eight kilos. No cables.',
    start: f(14),
    length: f(5.5),
    source: f(600),
    fadeIn: 10,
    fadeOut: 10,
  },
  {
    ...BASE,
    id: 't3',
    track: 'titles',
    name: 'Date',
    text: 'Relay One. April 4.',
    start: f(32),
    length: f(6),
    source: f(600),
    fadeIn: 12,
  },
  {
    ...BASE,
    id: 'v1',
    track: 'video',
    name: 'Hill road',
    shot: 'hills',
    start: 0,
    length: f(8),
    from: f(2),
    source: f(14),
    fadeIn: 18,
  },
  {
    ...BASE,
    id: 'v2',
    track: 'video',
    name: 'Front wheel',
    shot: 'wheel',
    start: f(8),
    length: f(4.5),
    from: f(1),
    source: f(9),
  },
  {
    ...BASE,
    id: 'v3',
    track: 'video',
    name: 'Studio turn',
    shot: 'studio',
    start: f(12.5),
    length: f(7.5),
    from: f(3),
    source: f(16),
  },
  {
    ...BASE,
    id: 'v4',
    track: 'video',
    name: 'Bakery stop',
    shot: 'street',
    start: f(20),
    length: f(10.5),
    from: f(2),
    source: f(18),
  },
  {
    ...BASE,
    id: 'v5',
    track: 'video',
    name: 'End card',
    shot: 'end',
    start: f(30.5),
    length: f(7.5),
    source: f(12),
    fadeOut: 20,
  },
  {
    ...BASE,
    id: 'a1',
    track: 'voice',
    name: 'Voiceover, take 3',
    start: f(3),
    length: f(8),
    from: f(1),
    source: f(40),
    gain: 2,
  },
  {
    ...BASE,
    id: 'a2',
    track: 'voice',
    name: 'Voiceover, take 3',
    start: f(13),
    length: f(9.5),
    from: f(12),
    source: f(40),
    gain: 2,
  },
  {
    ...BASE,
    id: 'a3',
    track: 'voice',
    name: 'Voiceover, take 5',
    start: f(24),
    length: f(6),
    from: f(4),
    source: f(22),
    gain: 1,
  },
  {
    ...BASE,
    id: 'm1',
    track: 'music',
    name: 'Long Way Round',
    start: 0,
    length: f(38),
    source: f(96),
    gain: -8,
    fadeIn: 12,
    fadeOut: 60,
  },
];

interface Media {
  shot: ShotId;
  name: string;
  seconds: number;
}
const MEDIA: Media[] = [
  {shot: 'hills', name: 'Hill road', seconds: 14},
  {shot: 'wheel', name: 'Front wheel', seconds: 9},
  {shot: 'studio', name: 'Studio turn', seconds: 16},
  {shot: 'street', name: 'Bakery stop', seconds: 18},
  {shot: 'end', name: 'End card', seconds: 12},
];

// ============= TIME AND SOUND =============

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pad = (n: number) => String(n).padStart(2, '0');

function timecode(frames: number): string {
  const total = Math.max(0, Math.round(frames));
  const s = Math.floor(total / FPS);
  return \`\${pad(Math.floor(s / 60))}:\${pad(s % 60)}:\${pad(total % FPS)}\`;
}
const seconds = (frames: number) => \`\${(frames / FPS).toFixed(1)} s\`;

/** Repeatable noise in 0 to 1. */
function noise(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Loudness of a recording at a source frame, 0 to 1. */
function loudness(track: TrackId, frame: number): number {
  const t = frame / FPS;
  if (track === 'voice') {
    const word = Math.floor(t * 2.6);
    const gap = noise(word) < 0.16 || noise(Math.floor(t / 3.1) + 40) < 0.12;
    if (gap) return 0.03;
    const inside = t * 2.6 - word;
    return (
      Math.sin(inside * Math.PI) ** 0.6 *
      (0.4 + noise(word + 9) * 0.5) *
      (0.72 + noise(frame * 1.7) * 0.28)
    );
  }
  const beat = (t * 2) % 1;
  const swell = 0.42 + 0.22 * Math.sin(t / 5.2) + 0.08 * Math.sin(t * 0.9);
  return clamp(swell + Math.exp(-beat * 5) * 0.34 + (noise(frame) - 0.5) * 0.16, 0.05, 1);
}

const volume = (db: number) => 10 ** (db / 20);

/** Fade level of a clip at a timeline frame, 0 to 1. */
function fadeAt(c: Clip, frame: number): number {
  const into = frame - c.start;
  const left = c.start + c.length - frame;
  const a = c.fadeIn > 0 ? clamp(into / c.fadeIn, 0, 1) : 1;
  const b = c.fadeOut > 0 ? clamp(left / c.fadeOut, 0, 1) : 1;
  return Math.min(a, b);
}

const clipAt = (clips: Clip[], track: TrackId, frame: number) =>
  clips.find(c => c.track === track && frame >= c.start && frame < c.start + c.length);

/** Nearest start where a clip of this length fits without covering another. */
function nearestFit(clips: Clip[], clip: Clip, wanted: number): number {
  const others = clips
    .filter(c => c.track === clip.track && c.id !== clip.id)
    .sort((a, b) => a.start - b.start);
  let best = clip.start;
  let distance = Infinity;
  let open = 0;
  for (const next of [...others, null]) {
    const close = next?.start ?? Infinity;
    if (close - open >= clip.length) {
      const at = clamp(wanted, open, close - clip.length);
      if (Math.abs(at - wanted) < distance) {
        distance = Math.abs(at - wanted);
        best = at;
      }
    }
    open = next == null ? open : next.start + next.length;
  }
  return best;
}

/** How far a clip can grow on each side before it meets a neighbor. */
function roomAround(clips: Clip[], clip: Clip): {left: number; right: number} {
  let left = 0;
  let right = Infinity;
  for (const c of clips) {
    if (c.track !== clip.track || c.id === clip.id) continue;
    if (c.start + c.length <= clip.start) left = Math.max(left, c.start + c.length);
    if (c.start >= clip.start + clip.length) right = Math.min(right, c.start);
  }
  return {left, right};
}

function splitAt(clips: Clip[], id: string, frame: number, newId: string): Clip[] {
  return clips.flatMap(c => {
    if (c.id !== id || frame <= c.start + 1 || frame >= c.start + c.length - 1) return [c];
    const first = frame - c.start;
    return [
      {...c, length: first, fadeOut: 0},
      {
        ...c,
        id: newId,
        start: frame,
        length: c.length - first,
        from: c.from + Math.round(first * c.speed),
        fadeIn: 0,
      },
    ];
  });
}

// ============= STYLES =============

const BRAND = {
  '--tl-brand': 'light-dark(#d23f22, #ff8a6b)',
  '--tl-lane': 'light-dark(#e3e9f1, #131619)',
  '--tl-titles': 'light-dark(#d9d3fb, #3b3370)',
  '--tl-titles-ink': 'light-dark(#33276f, #ddd6ff)',
  '--tl-voice': 'light-dark(#c4e6dd, #1d4a42)',
  '--tl-voice-ink': 'light-dark(#0c4a3e, #b6ecdf)',
  '--tl-voice-wave': 'light-dark(#2a8a76, #59c7b1)',
  '--tl-music': 'light-dark(#f6dfb4, #54401a)',
  '--tl-music-ink': 'light-dark(#5c3d04, #f8dda6)',
  '--tl-music-wave': 'light-dark(#b27a12, #d9a443)',
  '--tl-select': 'light-dark(#17130f, #ffffff)',
} as CSSProperties;

const SMALL = '@media (max-width: 1099px)';
const NARROW = '@media (max-width: 759px)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  // ---- header ----
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 14},
  mark: {width: 26, height: 26, flexShrink: 0},
  quiet: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  wide: {display: {default: 'inline', [NARROW]: 'none'}},
  gap: {flex: 1},
  row: {display: 'flex', alignItems: 'center', gap: 4},

  // ---- frame ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateRows: {default: 'minmax(0, 1fr) 316px', [NARROW]: 'auto minmax(0, 1fr)'},
  },
  upper: {
    display: 'grid',
    minHeight: 0,
    gridTemplateColumns: {
      default: '224px minmax(0, 1fr) 288px',
      [SMALL]: 'minmax(0, 1fr) 272px',
      [NARROW]: 'minmax(0, 1fr)',
    },
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  panelHead: {
    display: 'flex',
    alignItems: 'center',
    height: 44,
    flexShrink: 0,
    paddingInline: 14,
    fontSize: 13,
    fontWeight: 600,
  },
  start: {
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  end: {
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },

  // ---- media ----
  media: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    overflowY: 'auto',
    minHeight: 0,
    paddingInline: 8,
    paddingBlockEnd: 12,
  },
  mediaRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: 6,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  mediaArt: {
    width: 76,
    height: 43,
    flexShrink: 0,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: '#0b0d10',
  },
  art: {display: 'block', width: '100%', height: '100%'},
  grow: {flex: 1, minWidth: 0},
  clipText: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  // ---- monitor ----
  monitor: {
    display: 'grid',
    gridTemplateRows: {default: 'minmax(0, 1fr) 52px', [NARROW]: 'auto 56px'},
    minWidth: 0,
    minHeight: 0,
    backgroundColor: 'var(--color-background-body)',
  },
  stageRow: {
    display: 'flex',
    gap: 10,
    minHeight: 0,
    padding: {default: '12px 14px 0', [NARROW]: 0},
  },
  stage: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    height: {default: 'auto', [NARROW]: '56.25vw'},
    containerType: 'size',
    display: 'grid',
    placeItems: 'center',
    borderRadius: {default: 10, [NARROW]: 0},
    backgroundColor: '#08090b',
    overflow: 'hidden',
  },
  picture: {
    position: 'relative',
    overflow: 'hidden',
    containerType: 'inline-size',
    backgroundColor: '#000',
  },
  layer: {position: 'absolute', inset: 0},
  title: {
    position: 'absolute',
    insetInline: '6%',
    insetBlockEnd: '9%',
    color: '#ffffff',
    fontFamily: 'var(--font-family-heading)',
    fontWeight: 700,
    fontSize: 'clamp(16px, 6.4cqw, 64px)',
    lineHeight: 1.08,
    letterSpacing: '-0.02em',
    textShadow: '0 1px 14px rgba(20,12,6,.5)',
    textWrap: 'balance',
  },
  titleEnd: {
    color: '#2a1d12',
    textShadow: 'none',
    textAlign: 'center',
    insetBlockEnd: '20%',
    fontSize: 'clamp(14px, 4.6cqw, 48px)',
  },
  empty: {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    placeItems: 'center',
    color: '#8f99a3',
    fontSize: 13,
  },
  meters: {
    display: {default: 'flex', [NARROW]: 'none'},
    gap: 4,
    width: 22,
    borderRadius: 6,
    padding: 4,
    backgroundColor: '#0b0d10',
  },
  meter: {
    position: 'relative',
    flex: 1,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundImage: 'linear-gradient(0deg, #2fbf71 0 62%, #f2c14e 62% 84%, #f0503c 84%)',
  },
  meterMask: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    backgroundColor: '#1a1f24',
    opacity: 0.94,
  },
  transport: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
    alignItems: 'center',
    paddingInline: 14,
  },
  time: {
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 500,
    whiteSpace: 'nowrap',
  },
  transportEnd: {display: 'flex', justifyContent: 'flex-end', gap: 4, minWidth: 0},

  // ---- settings ----
  settings: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    overflowY: 'auto',
    minHeight: 0,
    paddingInline: 14,
    paddingBlockEnd: 16,
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    margin: 0,
    fontVariantNumeric: 'tabular-nums',
    fontSize: 13,
    lineHeight: '18px',
  },
  factKey: {fontSize: 12, color: 'var(--color-text-secondary)'},
  factValue: {margin: 0},
  label: {
    display: 'block',
    marginBlockEnd: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },

  // ---- timeline ----
  timeline: {
    display: 'grid',
    gridTemplateRows: '44px minmax(0, 1fr)',
    minWidth: 0,
    minHeight: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  tools: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 6, [NARROW]: 2},
    paddingInline: {default: 10, [NARROW]: 6},
    minWidth: 0,
  },
  divider: {
    width: 1,
    height: 20,
    marginInline: 4,
    backgroundColor: 'var(--color-border)',
    flexShrink: 0,
  },
  zoom: {width: {default: 150, [NARROW]: 96}},
  scroller: {
    position: 'relative',
    overflow: 'auto',
    minHeight: 0,
    overscrollBehavior: 'contain',
    outline: 'none',
  },
  canvas: {position: 'relative', minHeight: '100%', minWidth: '100%'},
  ruler: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 4,
    display: 'flex',
    height: 28,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    boxSizing: 'border-box',
  },
  corner: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 3,
    flexShrink: 0,
    backgroundColor: 'var(--color-background-surface)',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    boxSizing: 'border-box',
  },
  rulerArea: {position: 'relative', flex: 1, cursor: 'ew-resize', touchAction: 'none'},
  tick: {
    position: 'absolute',
    insetBlockEnd: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  tickText: {
    position: 'absolute',
    insetBlockStart: 4,
    paddingInlineStart: 5,
    fontSize: 11,
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  lane: {display: 'flex', position: 'relative', marginBlockEnd: 4},
  laneHead: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 3,
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    boxSizing: 'border-box',
    paddingInlineStart: {default: 12, [NARROW]: 0},
    paddingInlineEnd: {default: 4, [NARROW]: 0},
    justifyContent: {default: 'flex-start', [NARROW]: 'center'},
    backgroundColor: 'var(--color-background-surface)',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    fontSize: 13,
    fontWeight: 500,
  },
  laneBody: {position: 'relative', flex: 1, backgroundColor: 'var(--tl-lane)'},
  laneOff: {opacity: 0.38},
  blade: {cursor: 'crosshair'},
  clip: {
    position: 'absolute',
    insetBlock: 0,
    boxSizing: 'border-box',
    borderRadius: 6,
    overflow: 'hidden',
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.18)',
  },
  clipBlade: {cursor: 'crosshair'},
  clipLocked: {cursor: 'default'},
  titles: {backgroundColor: 'var(--tl-titles)', color: 'var(--tl-titles-ink)'},
  video: {backgroundColor: '#15181c', color: '#ffffff'},
  voice: {backgroundColor: 'var(--tl-voice)', color: 'var(--tl-voice-ink)'},
  music: {backgroundColor: 'var(--tl-music)', color: 'var(--tl-music-ink)'},
  strip: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 0},
  clipName: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: 0,
    maxWidth: '100%',
    boxSizing: 'border-box',
    paddingBlock: 3,
    paddingInline: 8,
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  clipNameVideo: {
    insetBlockStart: 4,
    insetInlineStart: 4,
    maxWidth: 'calc(100% - 8px)',
    borderRadius: 4,
    paddingBlock: 1,
    paddingInline: 6,
    backgroundColor: 'rgba(8,9,11,.72)',
  },
  clipNameTitle: {insetBlockStart: 'calc(50% - 12px)', paddingBlock: 4},
  fade: {position: 'absolute', insetBlockStart: 0, height: '100%', pointerEvents: 'none'},
  picked: {
    position: 'absolute',
    inset: 0,
    borderRadius: 6,
    boxShadow: 'inset 0 0 0 2px var(--tl-select), inset 0 0 0 3px var(--tl-lane)',
    pointerEvents: 'none',
  },
  handle: {
    position: 'absolute',
    insetBlock: 0,
    width: {default: 9, '@media (pointer: coarse)': 18},
    cursor: 'ew-resize',
    touchAction: 'none',
    '::after': {
      content: '""',
      position: 'absolute',
      insetBlock: 'calc(50% - 8px)',
      insetInlineStart: 'calc(50% - 1.5px)',
      width: 3,
      borderRadius: 2,
      backgroundColor: 'var(--tl-lane)',
    },
  },
  handleOn: {backgroundColor: 'var(--tl-select)'},
  handleStart: {insetInlineStart: 0},
  handleEnd: {insetInlineEnd: 0},
  bladeLine: {
    position: 'absolute',
    insetBlock: 0,
    width: 0,
    borderInlineStartWidth: 1.5,
    borderInlineStartStyle: 'dashed',
    borderInlineStartColor: 'var(--tl-select)',
    pointerEvents: 'none',
    zIndex: 1,
  },
  snapLine: {
    position: 'absolute',
    insetBlockStart: 28,
    insetBlockEnd: 0,
    width: 1.5,
    backgroundColor: '#f0b429',
    zIndex: 2,
    pointerEvents: 'none',
  },
  playhead: {
    position: 'absolute',
    insetBlock: 0,
    zIndex: 4,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--tl-brand)',
    pointerEvents: 'none',
  },
  playheadTop: {
    position: 'sticky',
    insetBlockStart: 2,
    display: 'block',
    width: 14,
    height: 16,
    marginInlineStart: -6,
    borderRadius: '4px 4px 7px 7px',
    backgroundColor: 'var(--tl-brand)',
  },
  sheet: {display: 'flex', flexDirection: 'column', paddingBlock: '18px 16px'},
});

const TINT = {titles: s.titles, video: s.video, voice: s.voice, music: s.music};

// ============= PARTS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#e4572e" />
      <g fill="#fff">
        <rect x="5" y="6.5" width="9" height="3.6" rx="1.2" />
        <rect x="10" y="11.2" width="11" height="3.6" rx="1.2" opacity="0.8" />
        <rect x="5" y="15.9" width="7" height="3.6" rx="1.2" opacity="0.6" />
      </g>
    </svg>
  );
}

function Still({shot}: {shot: ShotId}) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <use href={\`#shot-\${shot}\`} width="640" height="360" />
    </svg>
  );
}

const Filmstrip = memo(function Filmstrip({
  shot,
  width,
  height,
}: {
  shot: ShotId;
  width: number;
  height: number;
}) {
  const cell = (height * 16) / 9;
  const count = Math.ceil(width / cell);
  return (
    <svg width={count * cell} height={height} aria-hidden="true" {...stylex.props(s.strip)}>
      {Array.from({length: count}, (_, i) => (
        <g key={i}>
          <use href={\`#shot-\${shot}\`} x={i * cell} width={cell} height={height} />
          <path d={\`M\${i * cell} 0v\${height}\`} stroke="#000" strokeOpacity="0.45" />
        </g>
      ))}
    </svg>
  );
});

const Waveform = memo(function Waveform({
  clip,
  ppf,
  height,
}: {
  clip: Clip;
  ppf: number;
  height: number;
}) {
  const width = clip.length * ppf;
  const step = 3;
  const mid = 18 + (height - 20) / 2;
  const tall = (height - 22) / 2;
  let d = '';
  for (let x = 2; x < width - 1; x += step) {
    const frame = x / ppf;
    const level =
      loudness(clip.track, Math.round(clip.from + frame * clip.speed)) *
      volume(clip.gain + (clip.track === 'music' ? 8 : 0));
    const h = Math.max(0.7, Math.min(1, level * fadeAt({...clip, start: 0}, frame)) * tall);
    d += \`M\${x.toFixed(1)} \${(mid - h).toFixed(1)}V\${(mid + h).toFixed(1)}\`;
  }
  return (
    <svg width={width} height={height} aria-hidden="true" {...stylex.props(s.strip)}>
      <path
        d={d}
        stroke={clip.track === 'music' ? 'var(--tl-music-wave)' : 'var(--tl-voice-wave)'}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
});

function FadeShape({clip, side, ppf}: {clip: Clip; side: 'in' | 'out'; ppf: number}) {
  const width = (side === 'in' ? clip.fadeIn : clip.fadeOut) * ppf;
  if (width < 3) return null;
  const line = side === 'in' ? 'M0 100L100 0' : 'M0 0L100 100';
  const area = side === 'in' ? 'M0 100L100 0H0Z' : 'M0 0L100 100V0Z';
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      {...stylex.props(s.fade)}
      style={{width, [side === 'in' ? 'left' : 'right']: 0}}>
      <path d={area} fill="#08090b" fillOpacity={clip.track === 'video' ? 0.55 : 0.14} />
      <path d={line} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

type DragMode = 'move' | 'start' | 'end';

interface LanesProps {
  clips: Clip[];
  picked: string | null;
  ppf: number;
  head: number;
  isBlade: boolean;
  isPhone: boolean;
  off: Record<TrackId, boolean>;
  locked: Record<TrackId, boolean>;
  onToggleOff: (id: TrackId) => void;
  onToggleLock: (id: TrackId) => void;
  onGrab: (e: ReactPointerEvent<HTMLElement>, clip: Clip, mode: DragMode) => void;
  onCut: (clip: Clip, clientX: number) => void;
  onPick: (id: string | null) => void;
}

/** Everything except the playhead, so playback does not repaint the clips. */
const Lanes = memo(function Lanes(props: LanesProps) {
  const {
    clips,
    picked,
    ppf,
    head,
    isBlade,
    isPhone,
    off,
    locked,
    onToggleOff,
    onToggleLock,
    onGrab,
    onCut,
    onPick,
  } = props;
  const [blade, setBlade] = useState<{track: TrackId; x: number} | null>(null);
  return (
    <div style={{paddingTop: 6}}>
      {TRACKS.map(track => {
        const height = isPhone ? Math.round(track.height * 1.45) : track.height;
        const isOff = off[track.id];
        const isLocked = locked[track.id];
        const OffIcon = track.isAudio
          ? isOff
            ? VolumeXIcon
            : Volume2Icon
          : isOff
            ? EyeOffIcon
            : EyeIcon;
        const offLabel = track.isAudio
          ? isOff
            ? \`Unmute \${track.name}\`
            : \`Mute \${track.name}\`
          : isOff
            ? \`Show \${track.name}\`
            : \`Hide \${track.name}\`;
        return (
          <div
            key={track.id}
            role="group"
            aria-label={\`\${track.name} track\`}
            {...stylex.props(s.lane)}
            style={{height}}>
            <div {...stylex.props(s.laneHead)} style={{width: head}}>
              {isPhone ? (
                <IconButton
                  label={offLabel}
                  size="sm"
                  variant="ghost"
                  icon={
                    <Icon
                      icon={isOff ? OffIcon : track.icon}
                      size="sm"
                      color={isOff ? 'secondary' : 'primary'}
                    />
                  }
                  onClick={() => onToggleOff(track.id)}
                />
              ) : (
                <>
                  <span {...stylex.props(s.grow)}>{track.name}</span>
                  <IconButton
                    label={offLabel}
                    tooltip={offLabel}
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={OffIcon} size="sm" color={isOff ? 'primary' : 'secondary'} />}
                    onClick={() => onToggleOff(track.id)}
                  />
                  <IconButton
                    label={isLocked ? \`Unlock \${track.name}\` : \`Lock \${track.name}\`}
                    tooltip={isLocked ? \`Unlock \${track.name}\` : \`Lock \${track.name}\`}
                    size="sm"
                    variant="ghost"
                    icon={
                      <Icon
                        icon={isLocked ? LockIcon : LockOpenIcon}
                        size="sm"
                        color={isLocked ? 'primary' : 'secondary'}
                      />
                    }
                    onClick={() => onToggleLock(track.id)}
                  />
                </>
              )}
            </div>
            <div
              onPointerDown={e => {
                if (e.target === e.currentTarget) onPick(null);
              }}
              onPointerMove={e => {
                if (isBlade && !isLocked)
                  setBlade({
                    track: track.id,
                    x: e.clientX - e.currentTarget.getBoundingClientRect().left,
                  });
              }}
              onPointerLeave={() => setBlade(null)}
              {...stylex.props(s.laneBody, isBlade && s.blade)}>
              {clips
                .filter(c => c.track === track.id)
                .map(c => {
                  const width = c.length * ppf;
                  const isPicked = c.id === picked;
                  const showHandles = isPicked && !isBlade && !isLocked && width > 26;
                  return (
                    <div
                      key={c.id}
                      role="button"
                      tabIndex={0}
                      data-clip={c.id}
                      aria-label={\`\${c.text ?? c.name}, \${track.name}, starts \${timecode(c.start)}, \${seconds(c.length)}\`}
                      aria-pressed={isPicked}
                      onKeyDown={e => {
                        if (e.key === 'Enter') onPick(c.id);
                      }}
                      onPointerDown={e => {
                        if (e.button !== 0) return;
                        if (isBlade && !isLocked) onCut(c, e.clientX);
                        else onGrab(e, c, 'move');
                      }}
                      {...stylex.props(
                        s.clip,
                        TINT[track.id],
                        isBlade && s.clipBlade,
                        isLocked && s.clipLocked,
                        isOff && s.laneOff,
                      )}
                      style={{left: c.start * ppf, width: Math.max(4, width - 1)}}>
                      {c.shot != null && <Filmstrip shot={c.shot} width={width} height={height} />}
                      {track.isAudio && <Waveform clip={c} ppf={ppf} height={height} />}
                      <FadeShape clip={c} side="in" ppf={ppf} />
                      <FadeShape clip={c} side="out" ppf={ppf} />
                      {width > 34 && (
                        <span
                          {...stylex.props(
                            s.clipName,
                            track.id === 'video' && s.clipNameVideo,
                            track.id === 'titles' && s.clipNameTitle,
                          )}
                          style={
                            track.id === 'video' || c.fadeIn * ppf < 4
                              ? undefined
                              : {paddingLeft: c.fadeIn * ppf + 6}
                          }>
                          {c.text ?? c.name}
                          {c.speed !== 1 && \` \${c.speed}\\u00d7\`}
                        </span>
                      )}
                      {isPicked && <span {...stylex.props(s.picked)} />}
                      {showHandles && (
                        <>
                          <span
                            data-edge="start"
                            onPointerDown={e => {
                              e.stopPropagation();
                              onGrab(e, c, 'start');
                            }}
                            {...stylex.props(s.handle, s.handleOn, s.handleStart)}
                          />
                          <span
                            data-edge="end"
                            onPointerDown={e => {
                              e.stopPropagation();
                              onGrab(e, c, 'end');
                            }}
                            {...stylex.props(s.handle, s.handleOn, s.handleEnd)}
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              {isBlade && blade?.track === track.id && (
                <span {...stylex.props(s.bladeLine)} style={{left: blade.x}} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
});

const Ruler = memo(function Ruler({ppf, width}: {ppf: number; width: number}) {
  const perSecond = ppf * FPS;
  const every = [1, 2, 5, 10, 15, 30].find(n => n * perSecond >= 62) ?? 60;
  const minor = every === 1 ? 0.25 : every / 5;
  const count = Math.ceil(width / (minor * perSecond));
  return (
    <>
      {Array.from({length: count}, (_, i) => {
        const at = i * minor;
        const isMajor = Math.abs(at / every - Math.round(at / every)) < 0.001;
        return (
          <span key={i}>
            <span
              {...stylex.props(s.tick)}
              style={{left: at * perSecond, height: isMajor ? 26 : 6}}
            />
            {isMajor && (
              <span {...stylex.props(s.tickText)} style={{left: at * perSecond}}>
                {Math.floor(at / 60)}:{pad(Math.round(at) % 60)}
              </span>
            )}
          </span>
        );
      })}
    </>
  );
});

function Monitor({
  clips,
  frame,
  shape,
  off,
}: {
  clips: Clip[];
  frame: number;
  shape: number;
  off: Record<TrackId, boolean>;
}) {
  const video = off.video ? undefined : clipAt(clips, 'video', frame);
  const title = off.titles ? undefined : clipAt(clips, 'titles', frame);
  const into = video == null ? 0 : (frame - video.start) / video.length;
  // A slow push-in, so a still reads as a moving shot while it plays.
  const push = video == null || video.shot === 'end' ? 1 : 1 + into * 0.07;
  return (
    <div
      role="img"
      aria-label={video == null ? 'Black frame' : \`Frame from \${video.name}\`}
      {...stylex.props(s.picture)}
      style={{width: \`min(100cqw, \${shape * 100}cqh)\`, aspectRatio: shape}}>
      {video?.shot != null && (
        <div
          {...stylex.props(s.layer)}
          style={{
            opacity: (video.opacity / 100) * fadeAt(video, frame),
            transform: \`scale(\${(video.scale / 100) * push})\`,
          }}>
          <Still shot={video.shot} />
        </div>
      )}
      {video == null && title == null && <span {...stylex.props(s.empty)}>No clip here</span>}
      {title?.text != null && (
        <span
          {...stylex.props(s.title, video?.shot === 'end' && s.titleEnd)}
          style={{
            opacity: (title.opacity / 100) * fadeAt(title, frame),
            transform: \`scale(\${title.scale / 100})\`,
            transformOrigin: '0 100%',
          }}>
          {title.text}
        </span>
      )}
    </div>
  );
}

function Settings({
  clip,
  isLocked,
  onStart,
  onChange,
  onSpeed,
}: {
  clip: Clip;
  isLocked: boolean;
  onStart: () => void;
  onChange: (patch: Partial<Clip>) => void;
  onSpeed: (speed: number) => void;
}) {
  const isAudio = clip.track === 'voice' || clip.track === 'music';
  const longest = Math.min(FPS * 4, Math.floor(clip.length / 2));
  return (
    <div {...stylex.props(s.settings)} onPointerDownCapture={onStart}>
      <dl {...stylex.props(s.facts)}>
        <div>
          <dt {...stylex.props(s.factKey)}>Starts</dt>
          <dd {...stylex.props(s.factValue)}>{timecode(clip.start)}</dd>
        </div>
        <div>
          <dt {...stylex.props(s.factKey)}>Ends</dt>
          <dd {...stylex.props(s.factValue)}>{timecode(clip.start + clip.length)}</dd>
        </div>
        <div>
          <dt {...stylex.props(s.factKey)}>Length</dt>
          <dd {...stylex.props(s.factValue)}>{seconds(clip.length)}</dd>
        </div>
      </dl>
      {clip.text != null && (
        <TextInput
          label="Words on screen"
          value={clip.text}
          isDisabled={isLocked}
          onChange={v => onChange({text: v})}
        />
      )}
      {clip.track === 'video' && (
        <div>
          <span {...stylex.props(s.label)}>Speed</span>
          <SegmentedControl
            label="Speed"
            size="sm"
            layout="fill"
            isDisabled={isLocked}
            value={String(clip.speed)}
            onChange={v => onSpeed(Number(v))}>
            <SegmentedControlItem value="0.5" label={'0.5\\u00d7'} />
            <SegmentedControlItem value="1" label={'1\\u00d7'} />
            <SegmentedControlItem value="1.5" label={'1.5\\u00d7'} />
            <SegmentedControlItem value="2" label={'2\\u00d7'} />
          </SegmentedControl>
        </div>
      )}
      {isAudio ? (
        <Slider
          label="Volume"
          min={-30}
          max={12}
          value={clip.gain}
          isDisabled={isLocked}
          valueDisplay="text"
          formatValue={(v: number) => \`\${v > 0 ? '+' : ''}\${v} dB\`}
          onChange={(v: number) => onChange({gain: v})}
        />
      ) : (
        <>
          <Slider
            label="Opacity"
            value={clip.opacity}
            isDisabled={isLocked}
            valueDisplay="text"
            formatValue={(v: number) => \`\${v}%\`}
            onChange={(v: number) => onChange({opacity: v})}
          />
          <Slider
            label="Scale"
            min={50}
            max={200}
            value={clip.scale}
            isDisabled={isLocked}
            valueDisplay="text"
            formatValue={(v: number) => \`\${v}%\`}
            onChange={(v: number) => onChange({scale: v})}
          />
        </>
      )}
      <Slider
        label="Fade in"
        max={longest}
        value={Math.min(longest, clip.fadeIn)}
        isDisabled={isLocked}
        valueDisplay="text"
        formatValue={seconds}
        onChange={(v: number) => onChange({fadeIn: v})}
      />
      <Slider
        label="Fade out"
        max={longest}
        value={Math.min(longest, clip.fadeOut)}
        isDisabled={isLocked}
        valueDisplay="text"
        formatValue={seconds}
        onChange={(v: number) => onChange({fadeOut: v})}
      />
    </div>
  );
}

function MediaList({onAdd}: {onAdd: (m: Media) => void}) {
  return (
    <div {...stylex.props(s.media)}>
      {MEDIA.map(m => (
        <button
          key={m.shot}
          type="button"
          aria-label={\`Add \${m.name} to the end\`}
          onClick={() => onAdd(m)}
          {...stylex.props(s.mediaRow)}>
          <span {...stylex.props(s.mediaArt)}>
            <Still shot={m.shot} />
          </span>
          <span {...stylex.props(s.grow)}>
            <span {...stylex.props(s.clipText)}>{m.name}</span>
            <span {...stylex.props(s.quiet)}>{m.seconds} s</span>
          </span>
          <Icon icon={PlusIcon} size="sm" color="secondary" />
        </button>
      ))}
    </div>
  );
}

// ============= PAGE =============

const SHAPES: Record<string, {ratio: number; size: string}> = {
  '16:9': {ratio: 16 / 9, size: '1920 \\u00d7 1080'},
  '1:1': {ratio: 1, size: '1080 \\u00d7 1080'},
  '9:16': {ratio: 9 / 16, size: '1080 \\u00d7 1920'},
};
const NONE: Record<TrackId, boolean> = {titles: false, video: false, voice: false, music: false};
const SNAP_PX = 8;

export default function VideoClipTimelinePage() {
  const [clips, setClips] = useState<Clip[]>(CUT);
  const [past, setPast] = useState<Clip[][]>([]);
  const [future, setFuture] = useState<Clip[][]>([]);
  const [picked, setPicked] = useState<string | null>('v3');
  const [frame, setFrame] = useState(f(15));
  const [isPlaying, setIsPlaying] = useState(false);
  const [tool, setTool] = useState<'select' | 'blade'>('select');
  const [isSnapping, setIsSnapping] = useState(true);
  const [zoom, setZoom] = useState(0);
  const [off, setOff] = useState(NONE);
  const [locked, setLocked] = useState(NONE);
  const [shape, setShape] = useState('16:9');
  const [snapAt, setSnapAt] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'clip' | 'media' | null>(null);
  const [room, setRoom] = useState(1000);
  const scroller = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isSmall = useMediaQuery('(max-width: 1099px)');
  const toast = useToast();

  const head = isPhone ? 44 : 136;
  const end = Math.max(FPS, ...clips.map(c => c.start + c.length));
  const fitFrames = Math.ceil((end + 6) / (FPS * 10)) * FPS * 10;
  const ppf = ((room - head) / fitFrames) * 2 ** (zoom / 25);
  const width = Math.max(room - head, (fitFrames + FPS * 4) * ppf * (zoom === 0 ? 0 : 1));
  const chosen = clips.find(c => c.id === picked);

  const live = useRef({clips, ppf, frame, isSnapping, locked, past});
  live.current = {clips, ppf, frame, isSnapping, locked, past};

  const mark = useCallback(() => {
    const now = live.current.clips;
    setPast(p => (p[p.length - 1] === now ? p : [...p.slice(-80), now]));
    setFuture([]);
  }, []);
  const undo = () => {
    const at = past.length - (past[past.length - 1] === clips ? 2 : 1);
    const last = past[at];
    if (last == null) return;
    setPast(past.slice(0, at));
    setFuture([clips, ...future]);
    setClips(last);
  };
  const redo = () => {
    const next = future[0];
    if (next == null) return;
    setFuture(future.slice(1));
    setPast([...past, clips]);
    setClips(next);
  };
  const patch = (id: string, change: Partial<Clip>) =>
    setClips(cs => cs.map(c => (c.id === id ? {...c, ...change} : c)));

  // ---- editing ----
  const grab = useCallback(
    (e: ReactPointerEvent<HTMLElement>, clip: Clip, mode: DragMode) => {
      setPicked(clip.id);
      if (live.current.locked[clip.track]) return;
      const x0 = e.clientX;
      const pointer = e.pointerId;
      let hasMoved = false;
      const others = live.current.clips.filter(c => c.id !== clip.id);
      const around = roomAround(live.current.clips, clip);
      const edges = [0, live.current.frame, ...others.flatMap(c => [c.start, c.start + c.length])];
      const snap = (at: number): [number, number | null] => {
        if (!live.current.isSnapping) return [at, null];
        const near = edges.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a));
        return Math.abs(near - at) * live.current.ppf <= SNAP_PX ? [near, near] : [at, null];
      };
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== pointer) return;
        if (!hasMoved && Math.abs(ev.clientX - x0) < 3) return;
        if (!hasMoved) {
          hasMoved = true;
          mark();
        }
        const delta = Math.round((ev.clientX - x0) / live.current.ppf);
        let next = clip;
        let line: number | null = null;
        if (mode === 'move') {
          const [a, la] = snap(clip.start + delta);
          const [b, lb] = snap(clip.start + clip.length + delta);
          const wanted = la != null ? a : lb != null ? b - clip.length : clip.start + delta;
          const start = Math.max(0, nearestFit(live.current.clips, clip, wanted));
          line = start === wanted ? (la ?? lb) : null;
          next = {...clip, start};
        } else if (mode === 'start') {
          const [a, la] = snap(clip.start + delta);
          const lowest = Math.max(around.left, clip.start - Math.floor(clip.from / clip.speed));
          const start = clamp(a, lowest, clip.start + clip.length - 6);
          line = start === a ? la : null;
          next = {
            ...clip,
            start,
            length: clip.start + clip.length - start,
            from: clip.from + Math.round((start - clip.start) * clip.speed),
          };
        } else {
          const [b, lb] = snap(clip.start + clip.length + delta);
          const highest = Math.min(
            around.right,
            clip.start + Math.floor((clip.source - clip.from) / clip.speed),
          );
          const stop = clamp(b, clip.start + 6, highest);
          line = stop === b ? lb : null;
          next = {...clip, length: stop - clip.start};
        }
        setSnapAt(line);
        setClips(cs => cs.map(c => (c.id === clip.id ? next : c)));
      };
      const finish = () => {
        setSnapAt(null);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [mark],
  );

  const xToFrame = useCallback((clientX: number, headWidth: number) => {
    const el = scroller.current;
    if (el == null) return 0;
    return Math.max(
      0,
      Math.round(
        (clientX - el.getBoundingClientRect().left + el.scrollLeft - headWidth) / live.current.ppf,
      ),
    );
  }, []);

  const cut = useCallback(
    (clip: Clip, clientX: number) => {
      mark();
      const id = \`c\${nextId.current++}\`;
      setClips(cs => splitAt(cs, clip.id, xToFrame(clientX, head), id));
      setPicked(id);
    },
    [head, mark, xToFrame],
  );

  const splitHere = () => {
    const under =
      chosen != null && frame > chosen.start && frame < chosen.start + chosen.length
        ? chosen
        : clipAt(clips, 'video', frame);
    if (under == null || locked[under.track]) return;
    mark();
    const id = \`c\${nextId.current++}\`;
    setClips(splitAt(clips, under.id, frame, id));
    setPicked(id);
  };
  const remove = (closeGap: boolean) => {
    if (chosen == null || locked[chosen.track]) return;
    mark();
    setClips(
      clips
        .filter(c => c.id !== chosen.id)
        .map(c =>
          closeGap && c.track === chosen.track && c.start > chosen.start
            ? {...c, start: c.start - chosen.length}
            : c,
        ),
    );
    setPicked(null);
    setSheet(null);
  };
  const setSpeed = (speed: number) => {
    if (chosen == null) return;
    mark();
    const limit = roomAround(clips, chosen).right - chosen.start;
    patch(chosen.id, {
      speed,
      length: Math.max(6, Math.min(limit, Math.round((chosen.length * chosen.speed) / speed))),
    });
  };
  const addMedia = (m: Media) => {
    mark();
    const id = \`c\${nextId.current++}\`;
    const start = Math.max(
      0,
      ...clips.filter(c => c.track === 'video').map(c => c.start + c.length),
    );
    setClips([
      ...clips,
      {
        ...BASE,
        id,
        track: 'video',
        name: m.name,
        shot: m.shot,
        start,
        length: f(5),
        source: f(m.seconds),
      },
    ]);
    setPicked(id);
    setFrame(start);
    setSheet(null);
  };

  const toggleOff = useCallback((id: TrackId) => setOff(o => ({...o, [id]: !o[id]})), []);
  const toggleLock = useCallback((id: TrackId) => setLocked(o => ({...o, [id]: !o[id]})), []);

  // ---- playback ----
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last: number | null = null;
    let at = live.current.frame >= end - 1 ? 0 : live.current.frame;
    const tick = (now: number) => {
      if (last != null) at += ((now - last) / 1000) * FPS;
      last = now;
      if (at >= end) {
        setFrame(end);
        setIsPlaying(false);
        return;
      }
      setFrame(Math.floor(at));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, end]);

  const seek = (at: number) => {
    setIsPlaying(false);
    setFrame(clamp(Math.round(at), 0, end));
  };

  // ---- view ----
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el == null) return;
    const watch = new ResizeObserver(() => setRoom(el.clientWidth));
    watch.observe(el);
    setRoom(el.clientWidth);
    return () => watch.disconnect();
  }, []);
  const lastPpf = useRef(ppf);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el == null || lastPpf.current === ppf) return;
    // Zoom around the playhead.
    el.scrollLeft += live.current.frame * (ppf - lastPpf.current);
    lastPpf.current = ppf;
  }, [ppf]);
  useEffect(() => {
    const el = scroller.current;
    if (el == null) return;
    const x = frame * ppf;
    const view = el.clientWidth - head;
    if (x < el.scrollLeft || x > el.scrollLeft + view - 24)
      el.scrollLeft = Math.max(0, x - view * 0.2);
  }, [frame, ppf, head]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        el.closest('input, textarea, [role="menu"], [role="slider"], [role="radiogroup"], dialog')
      )
        return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (key === 'v') setTool('select');
      if (key === 'b') setTool('blade');
      if (key === 'n') setIsSnapping(v => !v);
      if (key === 's') splitHere();
      if (key === 'delete' || key === 'backspace') remove(e.shiftKey);
      if (key === 'arrowleft') seek(frame - (e.shiftKey ? FPS : 1));
      if (key === 'arrowright') seek(frame + (e.shiftKey ? FPS : 1));
      if (key === ' ' && el.closest('button') == null) {
        e.preventDefault();
        setIsPlaying(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const level = useMemo(() => {
    const parts = clips.filter(
      c =>
        (c.track === 'voice' || c.track === 'music') &&
        !off[c.track] &&
        frame >= c.start &&
        frame < c.start + c.length,
    );
    const sum = parts.reduce(
      (t, c) =>
        t +
        (loudness(c.track, Math.round(c.from + (frame - c.start) * c.speed)) *
          volume(c.gain) *
          fadeAt(c, frame)) **
          2,
      0,
    );
    return Math.min(1, Math.sqrt(sum) * 0.86);
  }, [clips, frame, off]);

  const settings = chosen != null && (
    <Settings
      clip={chosen}
      isLocked={locked[chosen.track]}
      onStart={mark}
      onChange={c => patch(chosen.id, c)}
      onSpeed={setSpeed}
    />
  );
  const canUndo = past.some(p => p !== clips);

  return (
    <Layout
      height="fill"
      style={{...BRAND, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              Relay launch
            </Heading>
            <span {...stylex.props(s.quiet, s.wide)}>Cut 4</span>
            <span {...stylex.props(s.gap)} />
            <div {...stylex.props(s.row)}>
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
                isDisabled={future.length === 0}
                onClick={redo}
              />
            </div>
            {!isPhone && (
              <SegmentedControl label="Frame shape" value={shape} onChange={setShape}>
                <SegmentedControlItem value="16:9" label="16:9" />
                <SegmentedControlItem value="1:1" label="1:1" />
                <SegmentedControlItem value="9:16" label="9:16" />
              </SegmentedControl>
            )}
            <Button
              label="Export"
              variant="primary"
              onClick={() => toast({body: \`Exporting \${seconds(end)} at \${SHAPES[shape].size}\`})}
            />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.frame)}>
            <div {...stylex.props(s.upper)}>
              {!isSmall && (
                <section aria-label="Media" {...stylex.props(s.panel, s.start)}>
                  <div {...stylex.props(s.panelHead)}>Media</div>
                  <MediaList onAdd={addMedia} />
                </section>
              )}
              <section aria-label="Monitor" {...stylex.props(s.monitor)}>
                <div {...stylex.props(s.stageRow)}>
                  <div {...stylex.props(s.stage)}>
                    <Monitor clips={clips} frame={frame} shape={SHAPES[shape].ratio} off={off} />
                  </div>
                  <div
                    role="img"
                    aria-label={\`Sound level \${Math.round(level * 100)}%\`}
                    {...stylex.props(s.meters)}>
                    <span {...stylex.props(s.meter)}>
                      <span
                        {...stylex.props(s.meterMask)}
                        style={{height: \`\${100 - level * 100}%\`}}
                      />
                    </span>
                    <span {...stylex.props(s.meter)}>
                      <span
                        {...stylex.props(s.meterMask)}
                        style={{height: \`\${100 - level * 94}%\`}}
                      />
                    </span>
                  </div>
                </div>
                <div {...stylex.props(s.transport)}>
                  <span {...stylex.props(s.time)}>{timecode(frame)}</span>
                  <div {...stylex.props(s.row)}>
                    <IconButton
                      label="Back one frame"
                      tooltip="Back one frame"
                      variant="ghost"
                      icon={<Icon icon={StepBackIcon} size="sm" />}
                      onClick={() => seek(frame - 1)}
                    />
                    <IconButton
                      label={isPlaying ? 'Pause' : 'Play'}
                      variant="secondary"
                      icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                      onClick={() => setIsPlaying(!isPlaying)}
                    />
                    <IconButton
                      label="Forward one frame"
                      tooltip="Forward one frame"
                      variant="ghost"
                      icon={<Icon icon={StepForwardIcon} size="sm" />}
                      onClick={() => seek(frame + 1)}
                    />
                  </div>
                  <span {...stylex.props(s.transportEnd)}>
                    <span {...stylex.props(s.quiet, s.time)} style={{fontWeight: 400}}>
                      {timecode(end)}
                    </span>
                  </span>
                </div>
              </section>
              {!isPhone && (
                <section aria-label="Clip settings" {...stylex.props(s.panel, s.end)}>
                  <div {...stylex.props(s.panelHead)}>
                    <span {...stylex.props(s.clipText)}>{chosen?.name ?? 'No clip selected'}</span>
                  </div>
                  {settings || (
                    <p
                      {...stylex.props(s.quiet)}
                      style={{margin: 0, paddingInline: 14, whiteSpace: 'normal'}}>
                      Click a clip in the timeline to change it.
                    </p>
                  )}
                </section>
              )}
            </div>
            <section aria-label="Timeline" {...stylex.props(s.timeline)}>
              <div {...stylex.props(s.tools)}>
                <ToggleButton
                  label="Select"
                  tooltip="Select and move (V)"
                  size="sm"
                  isIconOnly
                  isPressed={tool === 'select'}
                  onPressedChange={() => setTool('select')}
                  icon={<Icon icon={MousePointer2Icon} size="sm" />}
                />
                <ToggleButton
                  label="Blade"
                  tooltip="Cut where you click (B)"
                  size="sm"
                  isIconOnly
                  isPressed={tool === 'blade'}
                  onPressedChange={() => setTool(tool === 'blade' ? 'select' : 'blade')}
                  icon={<Icon icon={ScissorsIcon} size="sm" />}
                />
                <ToggleButton
                  label="Snap"
                  tooltip="Snap to edges (N)"
                  size="sm"
                  isIconOnly
                  isPressed={isSnapping}
                  onPressedChange={setIsSnapping}
                  icon={<Icon icon={MagnetIcon} size="sm" />}
                />
                <span {...stylex.props(s.divider)} />
                {!isPhone && (
                  <Button label="Split at playhead" size="sm" variant="ghost" onClick={splitHere} />
                )}
                <IconButton
                  label="Delete clip"
                  tooltip="Delete clip"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={Trash2Icon} size="sm" />}
                  isDisabled={chosen == null || locked[chosen.track]}
                  onClick={() => remove(false)}
                />
                {isPhone && (
                  <IconButton
                    label="Clip settings"
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
                    isDisabled={chosen == null}
                    onClick={() => setSheet('clip')}
                  />
                )}
                {isSmall && (
                  <IconButton
                    label="Add media"
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={PlusIcon} size="sm" />}
                    onClick={() => setSheet('media')}
                  />
                )}
                <span {...stylex.props(s.gap)} />
                <Icon icon={ZoomInIcon} size="sm" color="secondary" />
                <div {...stylex.props(s.zoom)}>
                  <Slider
                    label="Zoom"
                    isLabelHidden
                    value={zoom}
                    valueDisplay="none"
                    formatValue={(v: number) => \`\${(2 ** (v / 25)).toFixed(1)}\\u00d7\`}
                    onChange={(v: number) => setZoom(v)}
                  />
                </div>
              </div>
              <div ref={scroller} {...stylex.props(s.scroller)}>
                <div {...stylex.props(s.canvas)} style={{width: head + width}}>
                  <div {...stylex.props(s.ruler)}>
                    <div {...stylex.props(s.corner)} style={{width: head}} />
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label="Playhead"
                      aria-valuemin={0}
                      aria-valuemax={end}
                      aria-valuenow={frame}
                      aria-valuetext={timecode(frame)}
                      onKeyDown={e => {
                        if (e.key === 'ArrowLeft') seek(frame - 1);
                        if (e.key === 'ArrowRight') seek(frame + 1);
                      }}
                      onPointerDown={e => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        seek(xToFrame(e.clientX, head));
                      }}
                      onPointerMove={e => {
                        if (e.buttons === 1) seek(xToFrame(e.clientX, head));
                      }}
                      {...stylex.props(s.rulerArea)}>
                      <Ruler ppf={ppf} width={width} />
                    </div>
                  </div>
                  <Lanes
                    clips={clips}
                    picked={picked}
                    ppf={ppf}
                    head={head}
                    isBlade={tool === 'blade'}
                    isPhone={isPhone}
                    off={off}
                    locked={locked}
                    onToggleOff={toggleOff}
                    onToggleLock={toggleLock}
                    onGrab={grab}
                    onCut={cut}
                    onPick={setPicked}
                  />
                  {snapAt != null && (
                    <span {...stylex.props(s.snapLine)} style={{left: head + snapAt * ppf}} />
                  )}
                  <span
                    aria-hidden="true"
                    {...stylex.props(s.playhead)}
                    style={{left: head + frame * ppf}}>
                    <span {...stylex.props(s.playheadTop)} />
                  </span>
                </div>
              </div>
            </section>
          </div>
          <BottomSheet
            isOpen={sheet === 'clip' && chosen != null}
            onOpenChange={on => !on && setSheet(null)}
            label="Clip settings"
            padding={0}>
            <div {...stylex.props(s.sheet)}>
              <div {...stylex.props(s.panelHead)}>{chosen?.name}</div>
              {settings}
            </div>
          </BottomSheet>
          <BottomSheet
            isOpen={sheet === 'media'}
            onOpenChange={on => !on && setSheet(null)}
            label="Add media"
            padding={0}>
            <div {...stylex.props(s.sheet)}>
              <div {...stylex.props(s.panelHead)}>Add to the end</div>
              <MediaList onAdd={addMedia} />
            </div>
          </BottomSheet>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};