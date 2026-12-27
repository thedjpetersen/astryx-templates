var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Effects: browse effects as live tiles and build a stack on one clip.
 *
 * Frame: LayoutHeader 52 (sequence, undo) | browser 316 | monitor with a
 * before and after wipe, clip strip and a 164px keyframe bench | stack 356.
 *
 * Every tile runs its effect on the selected clip, so the browser shows what
 * you will get. Resting on a tile tries it in the monitor. The monitor nests
 * one group per effect in stack order, so order changes the picture. A value
 * with keyframes is read at the playhead and scrubbing plays the change.
 *
 * Keyboard: Space plays, W toggles the wipe, B turns the stack off, arrow
 * keys on a grip move the effect, Cmd or Ctrl + Z undoes.
 *
 * Responsive contract:
 * - >=1180px: browser, monitor, stack.
 * - 860 to 1179px: browser and stack share one 340px column with a switch.
 * - <860px: monitor and clips on top, then Browse, Stack or Keyframes.
 *
 * Color policy: monitor, tiles and wipe are picture and stay as shot. The
 * rest is Astryx tokens.
 *
 * Fixture policy: fixed clips, fixed stacks, seeded grain. No clocks, no network.
 */

import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  ChevronDownIcon,
  EyeOffIcon,
  GripVerticalIcon,
  PauseIcon,
  PlayIcon,
  Redo2Icon,
  RotateCcwIcon,
  SearchIcon,
  SearchXIcon,
  SparklesIcon,
  SplitSquareHorizontalIcon,
  StarIcon,
  Trash2Icon,
  Undo2Icon,
} from 'lucide-react';

// ============= FOOTAGE =============
// The five "Harbor Light" shots, drawn once as SVG symbols and re-used for
// every monitor and thumbnail. Colors are literal: this is picture, not chrome.

const GLITTER = [
  [236, 60],
  [241, 34],
  [246, 78],
  [252, 46],
  [258, 96],
  [265, 58],
  [272, 110],
  [280, 70],
  [289, 128],
  [299, 84],
  [310, 146],
  [322, 92],
  [335, 160],
  [348, 108],
];
const BUOYS: Array<[number, number, string, string, number]> = [
  [70, 96, '#c9402f', '#f0e6d2', 1],
  [146, 142, '#e8a22c', '#2d5d78', 1.15],
  [226, 88, '#efe6d3', '#c9402f', 0.95],
  [306, 150, '#d9562f', '#f4d06b', 1.2],
  [392, 92, '#2f7d86', '#f0e6d2', 1.05],
  [472, 140, '#f0c23f', '#b8382a', 1.1],
  [556, 98, '#e6dcc8', '#2f6d8c', 1],
];
const MASTS = [
  [92, 70, 1],
  [170, 108, 0.7],
  [262, 40, 1.25],
  [372, 96, 0.8],
  [448, 62, 1.05],
  [548, 104, 0.72],
];

function Footage() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="hl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d2850" />
          <stop offset="0.38" stopColor="#4d4577" />
          <stop offset="0.66" stopColor="#b2607c" />
          <stop offset="0.86" stopColor="#ec9067" />
          <stop offset="1" stopColor="#ffcb86" />
        </linearGradient>
        <linearGradient id="hl-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c97a68" />
          <stop offset="0.3" stopColor="#6d4f74" />
          <stop offset="1" stopColor="#161d3d" />
        </linearGradient>
        <radialGradient id="hl-sun">
          <stop offset="0" stopColor="#fff2cf" stopOpacity="0.95" />
          <stop offset="0.2" stopColor="#ffd792" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ff9b66" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hl-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff3c9" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff3c9" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hl-tower" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6c5570" />
          <stop offset="0.6" stopColor="#d9b8a8" />
          <stop offset="1" stopColor="#ffdcb4" />
        </linearGradient>
        <linearGradient id="hl-fogsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fa6ac" />
          <stop offset="0.6" stopColor="#c3cfca" />
          <stop offset="1" stopColor="#dfe3d8" />
        </linearGradient>
        <radialGradient id="hl-moon">
          <stop offset="0" stopColor="#fbf7e6" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fbf7e6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hl-fogsea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfd8d1" />
          <stop offset="1" stopColor="#4f6d76" />
        </linearGradient>
        <linearGradient id="hl-room" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#25343c" />
          <stop offset="1" stopColor="#0f161b" />
        </linearGradient>
        <linearGradient id="hl-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9d3d8" />
          <stop offset="0.58" stopColor="#e9e2cc" />
          <stop offset="0.6" stopColor="#7ba0a8" />
          <stop offset="1" stopColor="#3f6470" />
        </linearGradient>
        <linearGradient id="hl-skin" x1="0" y1="0" x2="1" y2="0.15">
          <stop offset="0" stopColor="#8a523c" />
          <stop offset="0.45" stopColor="#c98a68" />
          <stop offset="1" stopColor="#efbf98" />
        </linearGradient>
        <linearGradient id="hl-coat" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8b5f14" />
          <stop offset="0.5" stopColor="#d99a22" />
          <stop offset="1" stopColor="#f6c653" />
        </linearGradient>
        <linearGradient id="hl-knit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#141f33" />
          <stop offset="1" stopColor="#3d5680" />
        </linearGradient>
        <linearGradient id="hl-boards" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor="#38525c" />
          <stop offset="0.6" stopColor="#6f8d92" />
          <stop offset="1" stopColor="#8ea6a4" />
        </linearGradient>
        <radialGradient id="hl-ball" cx="0.66" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#0a1218" stopOpacity="0.62" />
        </radialGradient>
        <linearGradient id="hl-deck" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a6a4e" />
          <stop offset="1" stopColor="#33251c" />
        </linearGradient>
        <radialGradient id="hl-rope" cx="0.42" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#f3dfb4" />
          <stop offset="0.6" stopColor="#c69b61" />
          <stop offset="1" stopColor="#6b4a2c" />
        </radialGradient>
        <filter id="hl-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id="hl-haze" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>

        <symbol id="shot-lighthouse" viewBox="0 0 640 360">
          <rect width="640" height="236" fill="url(#hl-sky)" />
          <circle cx="446" cy="222" r="230" fill="url(#hl-sun)" />
          <g fill="#f3a083" opacity="0.55">
            <path d="M250 118c60-12 130-9 214-3 50 4 96 1 176-7v9c-70 10-130 10-190 7-80-4-130-2-200-6z" />
            <path d="M338 152c50-7 90-6 140-2 60 5 100 2 162-5v7c-60 8-110 10-164 7-50-3-90-2-138-7z" />
          </g>
          <path
            d="M0 88c80-14 150-10 236-2l-10 6C150 88 70 94 0 100z"
            fill="#8c6189"
            opacity="0.5"
          />
          <circle cx="446" cy="223" r="20" fill="#fff4d6" />
          <path
            d="M640 236V196c-40-4-60 8-96 12-34 4-60 16-92 18-30 2-60 8-90 10z"
            fill="#7c5273"
            opacity="0.8"
          />
          <path d="M640 236v-22c-26 0-52 6-78 12-20 5-50 8-72 10z" fill="#46355f" />
          <rect y="234" width="640" height="126" fill="url(#hl-sea)" />
          <g fill="#ffd9a0">
            {GLITTER.map(([y, w], i) => (
              <rect
                key={y}
                x={446 - w / 2 + (i % 3) * 5 - 5}
                y={y}
                width={w}
                height={1.6 + i * 0.16}
                rx="1.4"
                opacity={0.85 - i * 0.045}
              />
            ))}
          </g>
          <g fill="#1a1c38">
            <path d="M306 252h44l-7 9h-31z" />
            <path d="M327 214v37h2v-37zM330 219l15 29h-15zM326 224l-12 24h12z" />
          </g>
          <path d="M150 88L640 30v74z" fill="url(#hl-beam)" />
          <path d="M150 88L0 66v42z" fill="#fff3c9" opacity="0.14" />
          <path
            d="M0 272c34-22 60-26 92-28 40-3 74-2 104 10 24 10 44 26 78 34 30 8 40 26 62 34 24 9 40 22 52 38H0z"
            fill="#10132a"
          />
          <path
            d="M60 250c40-9 90-10 134 3 26 8 46 24 78 33-50-12-70-18-104-22-40-5-70-6-108-14z"
            fill="#6b4a63"
            opacity="0.6"
          />
          <path d="M132 252l8-148h20l9 148z" fill="url(#hl-tower)" />
          <path
            d="M137.6 148h25.1l1.9 32h-28.7zM133.7 218h33.3l1.9 32h-36.9z"
            fill="#a03a3f"
            opacity="0.85"
          />
          <rect x="134" y="99" width="32" height="6" rx="1.5" fill="#23203c" />
          <rect x="141" y="78" width="18" height="21" fill="#fff0bf" />
          <path d="M140 78h20l-10-13z" fill="#23203c" />
          <path d="M150 65v-8" stroke="#23203c" strokeWidth="1.6" />
          <circle cx="150" cy="88" r="26" fill="url(#hl-sun)" />
          <path d="M182 254v-22l17-13 18 13v24z" fill="#2c2543" />
          <path d="M178 234l21-17 22 17" fill="none" stroke="#c0787a" strokeWidth="2.4" />
          <rect x="194" y="236" width="9" height="9" fill="#ffcf7d" />
        </symbol>

        <symbol id="shot-wheelhouse" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#hl-room)" />
          <g filter="url(#hl-soft)">
            <path d="M298 34h370v196H298z" fill="url(#hl-glass)" />
            <path d="M298 150c70-26 120-18 170-22 60-5 100-20 200-14v36H298z" fill="#6f8a8c" />
            <circle cx="566" cy="86" r="40" fill="#fff3d2" opacity="0.85" />
          </g>
          <path
            d="M452 28h12v208h-12zM288 24h352v12H288zM288 228h352v14H288zM288 24h12v218h-12z"
            fill="#1a2329"
          />
          <path d="M288 240h352v120H288z" fill="#141c21" />
          <g opacity="0.9">
            <circle cx="540" cy="296" r="52" fill="none" stroke="#6b4a30" strokeWidth="9" />
            <path
              d="M540 236v120M480 296h120M498 254l84 84M582 254l-84 84"
              stroke="#6b4a30"
              strokeWidth="6"
            />
            <circle cx="540" cy="296" r="11" fill="#c0975a" />
          </g>
          <g filter="url(#hl-soft)" opacity="0.9">
            <rect x="26" y="66" width="104" height="150" rx="4" fill="#31454e" />
            <circle cx="60" cy="110" r="7" fill="#e06a3c" />
            <circle cx="92" cy="110" r="7" fill="#e9b24c" />
            <rect x="46" y="140" width="62" height="40" fill="#5b7f83" />
          </g>
          <path
            d="M94 360c4-62 30-88 82-102l44-16h62l44 18c50 14 76 42 82 100z"
            fill="url(#hl-coat)"
          />
          <path d="M214 246l34 60 36-60 22 8-22 106h-72l-22-104z" fill="#22303f" />
          <path
            d="M196 252l-20 108M302 252l22 108"
            stroke="#7a520e"
            strokeWidth="3"
            opacity="0.7"
            fill="none"
          />
          <path d="M218 206h64v36c-8 20-22 30-33 30s-25-12-31-30z" fill="#9b6047" />
          <path d="M220 222c20 18 42 20 62 2v16c-20 18-42 16-62 0z" fill="#5d3426" opacity="0.7" />
          <path
            d="M190 122c0-46 26-70 60-70s60 24 60 70c0 54-24 104-60 104s-60-50-60-104z"
            fill="url(#hl-skin)"
          />
          <path
            d="M190 122c0-46 26-70 60-70-26 24-30 60-26 96 3 34 12 62 26 78-36 0-60-50-60-104z"
            fill="#5a2f24"
            opacity="0.4"
          />
          <path
            d="M196 146c2 50 22 84 54 84s53-34 55-86c-7 18-13 28-22 32-8-8-20-11-33-11s-26 3-33 11c-10-4-16-14-21-30z"
            fill="#8f7c70"
          />
          <path d="M228 183c14-6 30-6 45 0-12 9-34 9-45 0z" fill="#7c3f36" />
          <path
            d="M250 126c-3 18-10 26-9 32 3 5 14 6 20 1"
            fill="none"
            stroke="#8d5439"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M212 118c8-6 18-6 25-1M262 117c8-5 18-5 26 1"
            fill="none"
            stroke="#5a4a44"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M214 130c7-5 15-5 21 0-7 4-15 4-21 0zM264 130c7-5 15-5 21 0-7 4-15 4-21 0z"
            fill="#f0dcc8"
          />
          <circle cx="225" cy="130" r="3.4" fill="#24343c" />
          <circle cx="275" cy="130" r="3.4" fill="#24343c" />
          <path
            d="M184 112c-4-54 24-84 66-84s70 30 66 84c-40-13-92-13-132 0z"
            fill="url(#hl-knit)"
          />
          <path
            d="M182 114c-1-12 0-20 3-26 42-13 88-13 130 0 3 6 4 14 3 26-42-14-94-14-136 0z"
            fill="#2a3e62"
          />
          <path
            d="M200 88v18M216 84v19M233 82v19M250 81v19M267 82v19M284 84v19M300 88v18"
            stroke="#16233b"
            strokeWidth="2.4"
            opacity="0.7"
          />
          <path
            d="M309 128c4 34-8 74-34 92M326 260c40 14 60 34 74 82"
            fill="none"
            stroke="#ffe6b8"
            strokeWidth="2.6"
            opacity="0.65"
            strokeLinecap="round"
          />
        </symbol>

        <symbol id="shot-buoys" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#hl-boards)" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <g key={i}>
              <path d={\`M0 \${i * 46 + 42}H640\`} stroke="#1d3038" strokeWidth="2.6" opacity="0.7" />
              <path d={\`M0 \${i * 46 + 45}H640\`} stroke="#b9c9c2" strokeWidth="1.2" opacity="0.4" />
              <path
                d={\`M\${(i * 97) % 300} \${i * 46 + 22}c60 4 120-5 \${220 + i * 12} 2\`}
                stroke="#25404a"
                strokeWidth="1.4"
                opacity="0.4"
                fill="none"
              />
            </g>
          ))}
          <path d="M0 40h640" stroke="#3c2a1e" strokeWidth="9" />
          <path d="M0 36h640" stroke="#a2805a" strokeWidth="2" />
          {BUOYS.map(([x, y, a, b, k]) => (
            <g key={x}>
              <path
                d={\`M\${x + 16} \${y + 24}c10 26 8 52 12 \${92 * k}\`}
                stroke="#0d171c"
                strokeWidth={34 * k}
                opacity="0.28"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={\`M\${x} 40c-5 20 4 \${y - 60} 0 \${y - 34}\`}
                stroke="#e2cb9c"
                strokeWidth="3.4"
                fill="none"
              />
              <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
                <rect x="-4" y="-10" width="8" height="122" rx="3" fill="#5c432e" />
                <rect x="-21" y="6" width="42" height="88" rx="17" fill={a} />
                <rect x="-21" y="38" width="42" height="22" fill={b} />
                <rect x="-21" y="6" width="42" height="88" rx="17" fill="url(#hl-ball)" />
              </g>
            </g>
          ))}
          <path d="M0 360V0h70L10 360z" fill="#0b161b" opacity="0.35" />
        </symbol>

        <symbol id="shot-fog" viewBox="0 0 640 360">
          <rect width="640" height="230" fill="url(#hl-fogsky)" />
          <circle cx="470" cy="92" r="26" fill="#fbf7e6" opacity="0.9" />
          <circle cx="470" cy="92" r="150" fill="url(#hl-moon)" />
          <path
            d="M0 206c70-40 120-34 180-30 50 4 80-22 150-20 60 2 90 26 160 22 60-4 100-16 150-8v44H0z"
            fill="#a3b6b6"
            opacity="0.75"
          />
          <rect y="212" width="640" height="148" fill="url(#hl-fogsea)" />
          <rect
            y="190"
            width="640"
            height="36"
            fill="#dfe5db"
            opacity="0.6"
            filter="url(#hl-haze)"
          />
          {MASTS.map(([x, top, k]) => (
            <g key={x} opacity={0.42 + k * 0.42}>
              <g fill="#24434c" stroke="#24434c">
                <path
                  d={\`M\${x - 46 * k} \${212 + 20 * k}h\${92 * k}l\${-12 * k} \${20 * k}h\${-68 * k}z\`}
                  strokeWidth="0"
                />
                <path
                  d={\`M\${x - 14 * k} \${212 + 20 * k}v\${-10 * k}h\${26 * k}l\${6 * k} \${10 * k}z\`}
                  strokeWidth="0"
                  fill="#e9e4d3"
                />
                <path d={\`M\${x} \${top}V\${212 + 20 * k}\`} strokeWidth={2.6 * k} />
                <path
                  d={\`M\${x} \${top}L\${x - 42 * k} \${212 + 20 * k}M\${x} \${top}L\${x + 42 * k} \${212 + 20 * k}\`}
                  strokeWidth={0.8 * k}
                  fill="none"
                />
                <path
                  d={\`M\${x} \${212 + 4 * k}h\${34 * k}\`}
                  strokeWidth={4 * k}
                  strokeLinecap="round"
                />
              </g>
              <path
                d={\`M\${x} \${214 + 42 * k}c\${5 * k} 14 \${-5 * k} 26 0 \${40 * k} \${4 * k} 14 \${-4 * k} 22 1 \${34 * k}\`}
                stroke="#24434c"
                strokeWidth={2.4 * k}
                fill="none"
                opacity="0.5"
              />
              <path
                d={\`M\${x - 36 * k} \${214 + 42 * k}h\${72 * k}l\${-16 * k} \${16 * k}h\${-42 * k}z\`}
                fill="#24434c"
                opacity="0.32"
              />
            </g>
          ))}
          <g fill="#c4412f">
            <path d="M118 316l14-36 14 36z" />
            <ellipse cx="132" cy="318" rx="22" ry="7" />
          </g>
          <path d="M116 326h32l-8 18h-16z" fill="#c4412f" opacity="0.3" />
          <path
            d="M0 262h90M180 286h140M380 270h120M430 318h170M240 336h110"
            stroke="#eef0e4"
            strokeWidth="1.6"
            opacity="0.4"
          />
        </symbol>

        <symbol id="shot-rope" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#hl-deck)" />
          {[0, 1, 2, 3, 4, 5, 6].map(i => (
            <g key={i}>
              <path
                d={\`M\${i * 108 - 60} 0L\${i * 108 - 180} 360\`}
                stroke="#1d130d"
                strokeWidth="4"
                opacity="0.8"
              />
              <path
                d={\`M\${i * 108 - 55} 0L\${i * 108 - 175} 360\`}
                stroke="#c69d74"
                strokeWidth="1.2"
                opacity="0.4"
              />
              <path
                d={\`M\${i * 108 - 10} 0c-20 90-50 200-108 360\`}
                stroke="#4a3526"
                strokeWidth="1.6"
                opacity="0.55"
                fill="none"
              />
            </g>
          ))}
          <ellipse
            cx="336"
            cy="208"
            rx="226"
            ry="134"
            fill="#0f0905"
            opacity="0.5"
            filter="url(#hl-soft)"
          />
          <ellipse cx="318" cy="186" rx="214" ry="124" fill="#3a2616" />
          {[0, 1, 2, 3, 4, 5, 6].map(i => (
            <g key={i} fill="none">
              <ellipse
                cx={318 - i * 2}
                cy={184 - i * 3}
                rx={202 - i * 27}
                ry={115 - i * 17}
                stroke="url(#hl-rope)"
                strokeWidth="25"
              />
              <ellipse
                cx={318 - i * 2}
                cy={184 - i * 3}
                rx={202 - i * 27}
                ry={115 - i * 17}
                stroke="#6b4826"
                strokeWidth="24"
                strokeDasharray="2 10"
                opacity="0.4"
              />
              <ellipse
                cx={318 - i * 2}
                cy={194 - i * 3}
                rx={212 - i * 27}
                ry={122 - i * 17}
                stroke="#2a190d"
                strokeWidth="3"
                opacity="0.6"
              />
            </g>
          ))}
          <path
            d="M500 214c60 10 80 50 150 40"
            stroke="url(#hl-rope)"
            strokeWidth="25"
            fill="none"
          />
          <path
            d="M500 214c60 10 80 50 150 40"
            stroke="#6b4826"
            strokeWidth="24"
            strokeDasharray="2 10"
            opacity="0.4"
            fill="none"
          />
          <g>
            <ellipse cx="70" cy="306" rx="62" ry="20" fill="#0d0805" opacity="0.6" />
            <path d="M22 292h92l-12-24H36z" fill="#4c5c64" />
            <path d="M44 270v-34h50v34z" fill="#5f727b" />
            <path d="M16 226h108v14H16z" fill="#8398a0" />
            <path d="M16 226h108v4H16z" fill="#d3dfdf" />
          </g>
          <path d="M0 0h640v360H0z" fill="#ffb765" opacity="0.08" />
        </symbol>
      </defs>
    </svg>
  );
}

type ShotId = 'lighthouse' | 'wheelhouse' | 'buoys' | 'fog' | 'rope';

// ============= EFFECTS =============

type Kind = 'light' | 'color' | 'blur' | 'texture' | 'distort';
type Values = Record<string, number>;

interface Param {
  key: string;
  name: string;
  min: number;
  max: number;
  rest: number;
  step?: number;
  units?: string;
}

interface Effect {
  id: string;
  name: string;
  kind: Kind;
  params: Param[];
  /** Values used for the browser tile, where a subtle effect would not read. */
  tile?: Values;
  /** Filter steps. The last one is the result. */
  filter?: (v: Values) => ReactNode;
  /** Drawn over the picture instead of filtering it. */
  overlay?: (v: Values, id: string) => ReactNode;
}

const KINDS: Array<{id: Kind; name: string}> = [
  {id: 'light', name: 'Light'},
  {id: 'color', name: 'Color'},
  {id: 'blur', name: 'Blur'},
  {id: 'texture', name: 'Texture'},
  {id: 'distort', name: 'Distort'},
];

const gray = '0.2126 0.7152 0.0722 0 0 ';
const n = (v: number) => v.toFixed(4);

/** Keep what is brighter than the threshold, spread it, add it back. */
function bloom(v: Values, tint: [number, number, number]): ReactNode {
  const from = v.threshold / 100;
  const slope = 1 / Math.max(0.05, 1 - from);
  const a = v.amount / 100;
  return (
    <>
      <feComponentTransfer in="SourceGraphic" result="hot">
        <feFuncR type="linear" slope={n(slope)} intercept={n(-from * slope)} />
        <feFuncG type="linear" slope={n(slope)} intercept={n(-from * slope)} />
        <feFuncB type="linear" slope={n(slope)} intercept={n(-from * slope)} />
      </feComponentTransfer>
      <feGaussianBlur stdDeviation={v.radius} />
      <feColorMatrix
        values={\`\${n(a * tint[0])} 0 0 0 0 0 \${n(a * tint[1])} 0 0 0 0 0 \${n(a * tint[2])} 0 0 0 0 0 1 0\`}
        result="bloom"
      />
      <feBlend in="SourceGraphic" in2="bloom" mode="screen" />
    </>
  );
}

function hue(deg: number, light: number): [number, number, number] {
  const c = (k: number) => {
    const x = (k + deg / 30) % 12;
    return light - 0.62 * Math.min(light, 1 - light) * Math.max(-1, Math.min(x - 3, 9 - x, 1));
  };
  return [c(0), c(8), c(4)];
}

const EFFECTS: Effect[] = [
  {
    id: 'glow',
    name: 'Glow',
    kind: 'light',
    params: [
      {key: 'amount', name: 'Amount', min: 0, max: 200, rest: 90, units: '%'},
      {key: 'radius', name: 'Radius', min: 1, max: 40, rest: 14, units: 'px'},
      {key: 'threshold', name: 'Threshold', min: 0, max: 90, rest: 45, units: '%'},
    ],
    tile: {amount: 150, radius: 16, threshold: 40},
    filter: v => bloom(v, [1, 1, 1]),
  },
  {
    id: 'halation',
    name: 'Halation',
    kind: 'light',
    params: [
      {key: 'amount', name: 'Amount', min: 0, max: 200, rest: 80, units: '%'},
      {key: 'radius', name: 'Radius', min: 1, max: 40, rest: 12, units: 'px'},
      {key: 'threshold', name: 'Threshold', min: 0, max: 90, rest: 55, units: '%'},
    ],
    tile: {amount: 180, radius: 16, threshold: 40},
    filter: v => bloom(v, [1.3, 0.35, 0.12]),
  },
  {
    id: 'leak',
    name: 'Light leak',
    kind: 'light',
    params: [
      {key: 'amount', name: 'Amount', min: 0, max: 100, rest: 60, units: '%'},
      {key: 'position', name: 'Position', min: 0, max: 100, rest: 82, units: '%'},
      {key: 'hue', name: 'Hue', min: 0, max: 60, rest: 22, units: '°'},
    ],
    tile: {amount: 95, position: 84, hue: 20},
    overlay: (v, id) => (
      <>
        <radialGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          cx={v.position * 6.4}
          cy="60"
          r="330">
          <stop offset="0" stopColor={\`hsl(\${v.hue + 20} 100% 72%)\`} stopOpacity={v.amount / 100} />
          <stop offset="0.45" stopColor={\`hsl(\${v.hue} 95% 52%)\`} stopOpacity={v.amount / 180} />
          <stop offset="1" stopColor={\`hsl(\${v.hue} 95% 45%)\`} stopOpacity="0" />
        </radialGradient>
        <rect width="640" height="360" fill={\`url(#\${id})\`} style={{mixBlendMode: 'screen'}} />
      </>
    ),
  },
  {
    id: 'vignette',
    name: 'Vignette',
    kind: 'light',
    params: [
      {key: 'amount', name: 'Amount', min: 0, max: 100, rest: 55, units: '%'},
      {key: 'size', name: 'Size', min: 10, max: 90, rest: 45, units: '%'},
    ],
    tile: {amount: 90, size: 30},
    overlay: (v, id) => (
      <>
        <radialGradient id={id} cx="0.5" cy="0.5" r="0.72">
          <stop offset={v.size / 100} stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={v.amount / 100} />
        </radialGradient>
        <rect width="640" height="360" fill={\`url(#\${id})\`} />
      </>
    ),
  },
  {
    id: 'exposure',
    name: 'Exposure',
    kind: 'color',
    params: [{key: 'stops', name: 'Stops', min: -3, max: 3, rest: 0.6, step: 0.1}],
    tile: {stops: 0.9},
    filter: v => (
      <feComponentTransfer>
        <feFuncR type="linear" slope={n(2 ** v.stops)} />
        <feFuncG type="linear" slope={n(2 ** v.stops)} />
        <feFuncB type="linear" slope={n(2 ** v.stops)} />
      </feComponentTransfer>
    ),
  },
  {
    id: 'saturation',
    name: 'Saturation',
    kind: 'color',
    params: [{key: 'amount', name: 'Amount', min: 0, max: 200, rest: 140, units: '%'}],
    tile: {amount: 200},
    filter: v => {
      const k = v.amount / 100;
      const l = [0.2126, 0.7152, 0.0722];
      const rows = [0, 1, 2].map(
        r => \`\${[0, 1, 2].map(c => n(l[c] * (1 - k) + (r === c ? k : 0))).join(' ')} 0 0\`,
      );
      return <feColorMatrix values={\`\${rows.join(' ')} 0 0 0 1 0\`} />;
    },
  },
  {
    id: 'warmth',
    name: 'Warmth',
    kind: 'color',
    params: [{key: 'amount', name: 'Amount', min: -100, max: 100, rest: 40}],
    tile: {amount: -75},
    filter: v => {
      const k = v.amount / 100;
      return (
        <feColorMatrix
          values={\`\${n(1 + k * 0.28)} 0 0 0 0 0 1 0 0 0 0 0 \${n(1 - k * 0.45)} 0 0 0 0 0 1 0\`}
        />
      );
    },
  },
  {
    id: 'duotone',
    name: 'Duotone',
    kind: 'color',
    params: [
      {key: 'mix', name: 'Mix', min: 0, max: 100, rest: 85, units: '%'},
      {key: 'dark', name: 'Shadow hue', min: 0, max: 360, rest: 252, units: '°'},
      {key: 'light', name: 'Highlight hue', min: 0, max: 360, rest: 28, units: '°'},
    ],
    tile: {mix: 100, dark: 262, light: 330},
    filter: v => {
      const a = hue(v.dark, 0.16);
      const b = hue(v.light, 0.8);
      return (
        <>
          <feColorMatrix values={\`\${gray}\${gray}\${gray}0 0 0 1 0\`} />
          <feComponentTransfer result="two">
            <feFuncR type="table" tableValues={\`\${n(a[0])} \${n(b[0])}\`} />
            <feFuncG type="table" tableValues={\`\${n(a[1])} \${n(b[1])}\`} />
            <feFuncB type="table" tableValues={\`\${n(a[2])} \${n(b[2])}\`} />
          </feComponentTransfer>
          <feComposite
            in="two"
            in2="SourceGraphic"
            operator="arithmetic"
            k1="0"
            k2={n(v.mix / 100)}
            k3={n(1 - v.mix / 100)}
            k4="0"
          />
        </>
      );
    },
  },
  {
    id: 'blur',
    name: 'Soft blur',
    kind: 'blur',
    params: [{key: 'radius', name: 'Radius', min: 0, max: 24, rest: 4, step: 0.5, units: 'px'}],
    tile: {radius: 8},
    filter: v => <feGaussianBlur stdDeviation={v.radius} edgeMode="duplicate" />,
  },
  {
    id: 'motion',
    name: 'Motion blur',
    kind: 'blur',
    params: [{key: 'length', name: 'Length', min: 0, max: 60, rest: 18, units: 'px'}],
    tile: {length: 26},
    filter: v => <feGaussianBlur stdDeviation={\`\${v.length} 0\`} edgeMode="duplicate" />,
  },
  {
    id: 'sharpen',
    name: 'Sharpen',
    kind: 'blur',
    params: [{key: 'amount', name: 'Amount', min: 0, max: 300, rest: 100, units: '%'}],
    tile: {amount: 300},
    filter: v => (
      <>
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="soft" />
        <feComposite
          in="SourceGraphic"
          in2="soft"
          operator="arithmetic"
          k1="0"
          k2={n(1 + v.amount / 100)}
          k3={n(-v.amount / 100)}
          k4="0"
        />
      </>
    ),
  },
  {
    id: 'grain',
    name: 'Film grain',
    kind: 'texture',
    params: [
      {key: 'amount', name: 'Amount', min: 0, max: 100, rest: 35, units: '%'},
      {key: 'size', name: 'Size', min: 0.5, max: 4, rest: 1.2, step: 0.1, units: 'px'},
    ],
    tile: {amount: 95, size: 2.6},
    filter: v => {
      const k = (v.amount / 100) * 1.7;
      const row = \`\${n(k)} 0 0 0 \${n(0.5 - k * 0.5)} \`;
      return (
        <>
          <feTurbulence
            type="fractalNoise"
            baseFrequency={n(0.9 / v.size)}
            numOctaves="2"
            seed="4"
          />
          <feColorMatrix values={\`\${row}\${row}\${row}0 0 0 0 1\`} result="noise" />
          <feBlend in="noise" in2="SourceGraphic" mode="overlay" />
        </>
      );
    },
  },
  {
    id: 'lines',
    name: 'Scan lines',
    kind: 'texture',
    params: [
      {key: 'amount', name: 'Amount', min: 0, max: 100, rest: 40, units: '%'},
      {key: 'gap', name: 'Gap', min: 2, max: 14, rest: 5, units: 'px'},
    ],
    tile: {amount: 70, gap: 12},
    overlay: (v, id) => (
      <>
        <pattern id={id} width="640" height={v.gap} patternUnits="userSpaceOnUse">
          <rect width="640" height={v.gap / 2} fill="#000" fillOpacity={v.amount / 100} />
        </pattern>
        <rect width="640" height="360" fill={\`url(#\${id})\`} />
      </>
    ),
  },
  {
    id: 'posterize',
    name: 'Posterize',
    kind: 'texture',
    params: [{key: 'levels', name: 'Levels', min: 2, max: 12, rest: 5}],
    tile: {levels: 3},
    filter: v => {
      const steps = Math.round(v.levels);
      const table = Array.from({length: steps}, (_, i) => n(i / (steps - 1))).join(' ');
      return (
        <feComponentTransfer>
          <feFuncR type="discrete" tableValues={table} />
          <feFuncG type="discrete" tableValues={table} />
          <feFuncB type="discrete" tableValues={table} />
        </feComponentTransfer>
      );
    },
  },
  {
    id: 'letterbox',
    name: 'Letterbox',
    kind: 'texture',
    params: [
      {key: 'ratio', name: 'Shape', min: 1.78, max: 2.8, rest: 2.39, step: 0.01, units: ': 1'},
    ],
    tile: {ratio: 2.6},
    overlay: v => {
      const bar = Math.max(0, (360 - 640 / v.ratio) / 2);
      return <path d={\`M0 0H640V\${bar}H0ZM0 \${360 - bar}H640V360H0Z\`} fill="#000" />;
    },
  },
  {
    id: 'split',
    name: 'Color split',
    kind: 'distort',
    params: [
      {key: 'x', name: 'Across', min: -30, max: 30, rest: 5, units: 'px'},
      {key: 'y', name: 'Down', min: -30, max: 30, rest: 0, units: 'px'},
    ],
    tile: {x: 12, y: 0},
    filter: v => (
      <>
        <feColorMatrix in="SourceGraphic" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" />
        <feOffset dx={-v.x} dy={-v.y} result="r" />
        <feColorMatrix
          in="SourceGraphic"
          values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"
          result="g"
        />
        <feColorMatrix in="SourceGraphic" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" />
        <feOffset dx={v.x} dy={v.y} result="b" />
        <feBlend in="r" in2="g" mode="screen" result="rg" />
        <feBlend in="rg" in2="b" mode="screen" />
      </>
    ),
  },
  {
    id: 'ripple',
    name: 'Ripple',
    kind: 'distort',
    params: [
      {key: 'amount', name: 'Amount', min: 0, max: 80, rest: 18, units: 'px'},
      {key: 'size', name: 'Wave size', min: 10, max: 100, rest: 40},
    ],
    tile: {amount: 46, size: 46},
    filter: v => (
      <>
        <feTurbulence
          type="turbulence"
          baseFrequency={\`\${n(0.12 / v.size)} \${n(1.4 / v.size)}\`}
          numOctaves="1"
          seed="9"
          result="waves"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="waves"
          scale={v.amount}
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </>
    ),
  },
];
const EFFECT = Object.fromEntries(EFFECTS.map(e => [e.id, e])) as Record<string, Effect>;

// ============= STACKS =============

interface Key {
  at: number;
  value: number;
}
interface Applied {
  id: string;
  effect: string;
  isOn: boolean;
  values: Values;
  /** Keyframes by parameter, sorted by time. */
  keys: Record<string, Key[]>;
}

const LENGTH = 8;
const make = (
  id: string,
  effect: string,
  values: Values = {},
  keys: Record<string, Key[]> = {},
  isOn = true,
): Applied => ({
  id,
  effect,
  isOn,
  values: {...Object.fromEntries(EFFECT[effect].params.map(p => [p.key, p.rest])), ...values},
  keys,
});

const CLIPS: Array<{shot: ShotId; name: string}> = [
  {shot: 'lighthouse', name: 'Last light'},
  {shot: 'wheelhouse', name: 'Anders at the wheel'},
  {shot: 'buoys', name: 'Buoy wall'},
  {shot: 'fog', name: 'Fog on the moorings'},
  {shot: 'rope', name: 'Mooring line'},
];

type Stacks = Record<ShotId, Applied[]>;
const START: Stacks = {
  lighthouse: [
    make(
      'a1',
      'halation',
      {threshold: 48},
      {
        amount: [
          {at: 0.6, value: 20},
          {at: 3.2, value: 170},
          {at: 6.8, value: 60},
        ],
      },
    ),
    make(
      'a2',
      'leak',
      {amount: 55},
      {
        position: [
          {at: 1.2, value: 40},
          {at: 7, value: 96},
        ],
      },
    ),
    make('a3', 'vignette', {amount: 62, size: 38}),
    make('a4', 'grain', {amount: 34, size: 1.4}),
  ],
  wheelhouse: [make('b1', 'warmth', {amount: 28}), make('b2', 'letterbox')],
  buoys: [make('c1', 'saturation', {amount: 130}), make('c2', 'sharpen')],
  fog: [
    make('d1', 'glow', {amount: 70, threshold: 30}),
    make('d2', 'duotone', {mix: 45}, {}, false),
  ],
  rope: [],
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function valueAt(a: Applied, key: string, t: number): number {
  const keys = a.keys[key];
  if (keys == null || keys.length === 0) return a.values[key];
  if (t <= keys[0].at) return keys[0].value;
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].at) {
      const p = keys[i - 1];
      const q = keys[i];
      const u = (t - p.at) / Math.max(0.001, q.at - p.at);
      return p.value + (q.value - p.value) * u * u * (3 - 2 * u);
    }
  }
  return keys[keys.length - 1].value;
}
const valuesAt = (a: Applied, t: number): Values =>
  Object.fromEntries(EFFECT[a.effect].params.map(p => [p.key, valueAt(a, p.key, t)]));

function show(p: Param, v: number): string {
  const r = p.step != null && p.step < 1 ? v.toFixed(p.step < 0.1 ? 2 : 1) : String(Math.round(v));
  const text = r.replace('-', '\\u2212');
  return p.units == null
    ? text
    : p.units === '%' || p.units === '°'
      ? \`\${text}\${p.units}\`
      : \`\${text} \${p.units}\`;
}

// ============= RENDERER =============

/** Wraps the shot once per effect, so the stack order is the drawing order. */
function Render({
  shot,
  stack,
  time,
  scope,
}: {
  shot: ShotId;
  stack: Applied[];
  time: number;
  scope: string;
}) {
  let picture: ReactNode = (
    <>
      <rect width="640" height="360" fill="#000" />
      <use href={\`#shot-\${shot}\`} width="640" height="360" />
    </>
  );
  for (const a of stack) {
    if (!a.isOn) continue;
    const effect = EFFECT[a.effect];
    const id = \`\${scope}-\${a.id}\`;
    const v = valuesAt(a, time);
    if (effect.filter != null) {
      picture = (
        <>
          <filter
            id={id}
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="640"
            height="360"
            colorInterpolationFilters="sRGB">
            {effect.filter(v)}
          </filter>
          <g filter={\`url(#\${id})\`}>{picture}</g>
        </>
      );
    } else {
      picture = (
        <g>
          {picture}
          {effect.overlay?.(v, id)}
        </g>
      );
    }
  }
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      {picture}
    </svg>
  );
}

// ============= STYLES =============

const BRAND = {
  '--fx-brand': 'light-dark(#a8206f, #ff93cb)',
  '--fx-brand-soft': 'light-dark(#fbe6f1, #431c32)',
  '--fx-lane': 'light-dark(#e6ebf2, #17191d)',
} as CSSProperties;

const SMALL = '@media (max-width: 1179px)';
const NARROW = '@media (max-width: 859px)';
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

  // ---- frame ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {
      default: '316px minmax(0, 1fr) 356px',
      [SMALL]: 'minmax(0, 1fr) 340px',
      [NARROW]: 'minmax(0, 1fr)',
    },
    gridTemplateRows: {default: 'minmax(0, 1fr)', [NARROW]: 'auto minmax(0, 1fr)'},
    backgroundColor: 'var(--color-background-surface)',
  },
  panel: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0},
  start: {
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  end: {
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  switcher: {paddingInline: 12, paddingBlock: '10px 0'},

  // ---- browser ----
  browseTop: {display: 'flex', flexDirection: 'column', gap: 10, padding: 12},
  kinds: {display: 'flex', flexWrap: 'wrap', gap: 4},
  kind: {
    height: {default: 28, [NARROW]: 34},
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  kindOn: {backgroundColor: 'var(--fx-brand-soft)', color: 'var(--fx-brand)', fontWeight: 600},
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '12px 10px',
    alignContent: 'start',
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: 12,
    paddingBlock: '4px 16px',
  },
  tile: {position: 'relative', minWidth: 0},
  tileButton: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 3,
  },
  tileArt: {
    display: 'block',
    aspectRatio: '16 / 10',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#0b0d10',
    boxShadow: {default: '0 0 0 1px var(--color-border)', ':hover': '0 0 0 2px var(--fx-brand)'},
  },
  tileName: {display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 6},
  used: {marginInlineStart: 'auto', fontSize: 12, color: 'var(--color-text-secondary)'},
  star: {
    position: 'absolute',
    insetBlockStart: 5,
    insetInlineEnd: 5,
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: 'rgba(8,9,11,.62)',
    color: '#ffffff',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #ffffff'},
  },
  starOn: {color: '#ffce57'},
  art: {display: 'block', width: '100%', height: '100%'},

  // ---- monitor ----
  center: {
    display: 'grid',
    gridTemplateRows: {default: '44px minmax(0, 1fr) 84px 176px', [NARROW]: '44px auto 68px'},
    minWidth: 0,
    minHeight: 0,
    backgroundColor: 'var(--color-background-body)',
  },
  centerBar: {display: 'flex', alignItems: 'center', gap: 4, paddingInline: 14, minWidth: 0},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  clipName: {fontSize: 13, fontWeight: 600},
  stage: {
    containerType: {default: 'size', [NARROW]: 'inline-size'},
    display: 'grid',
    placeItems: 'center',
    minHeight: 0,
    marginInline: {default: 14, [NARROW]: 0},
    borderRadius: {default: 10, [NARROW]: 0},
    overflow: 'hidden',
    backgroundColor: '#08090b',
  },
  picture: {
    position: 'relative',
    width: {default: 'min(100cqw, 177.778cqh)', [NARROW]: '100cqw'},
    aspectRatio: '16 / 9',
    overflow: 'hidden',
  },
  layer: {position: 'absolute', inset: 0},
  tag: {
    position: 'absolute',
    insetBlockStart: 10,
    paddingBlock: 3,
    paddingInline: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(8,9,11,.72)',
    color: '#f3f5f7',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 500,
    pointerEvents: 'none',
  },
  tagStart: {insetInlineStart: 10},
  tagEnd: {insetInlineEnd: 10},
  wipe: {
    position: 'absolute',
    insetBlock: 0,
    width: 44,
    marginInlineStart: -22,
    display: 'grid',
    placeItems: 'center',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '3px solid #ffffff'},
    outlineOffset: -3,
    '::before': {
      content: '""',
      position: 'absolute',
      insetBlock: 0,
      insetInlineStart: 21,
      width: 2,
      backgroundColor: '#ffffff',
      boxShadow: '0 0 6px rgba(0,0,0,.5)',
    },
  },
  wipeKnob: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    color: '#15181c',
    boxShadow: '0 2px 10px rgba(0,0,0,.45)',
  },
  clips: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInline: 14,
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  clip: {
    position: 'relative',
    flex: {default: '1 1 0', [NARROW]: '0 0 88px'},
    minWidth: 0,
    maxWidth: 150,
    height: {default: 60, [NARROW]: 50},
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    overflow: 'hidden',
    cursor: 'pointer',
    backgroundColor: '#0b0d10',
    boxShadow: {
      default: '0 0 0 1px var(--color-border)',
      ':hover': '0 0 0 2px var(--color-border-emphasized)',
    },
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  clipOn: {boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--fx-brand)'},
  count: {
    position: 'absolute',
    insetBlockEnd: 5,
    insetInlineEnd: 5,
    minWidth: 18,
    paddingInline: 5,
    boxSizing: 'border-box',
    borderRadius: 9,
    backgroundColor: 'rgba(8,9,11,.78)',
    color: '#ffffff',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 600,
    textAlign: 'center',
  },

  // ---- bench ----
  bench: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    minWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  benchHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    height: 44,
    flexShrink: 0,
    paddingInline: 12,
  },
  benchBody: {position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden'},
  ruler: {
    position: 'relative',
    height: 20,
    marginInlineStart: 128,
    marginInlineEnd: 16,
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  rulerText: {
    position: 'absolute',
    whiteSpace: 'nowrap',
    transform: 'translateX(-50%)',
    fontSize: 11,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  lane: {
    display: 'grid',
    gridTemplateColumns: '128px minmax(0, 1fr)',
    alignItems: 'center',
    height: 40,
    paddingInlineEnd: 16,
    boxSizing: 'border-box',
  },
  laneName: {paddingInlineStart: 14, paddingInlineEnd: 8, fontSize: 12, lineHeight: '15px'},
  laneBody: {position: 'relative', height: 34, borderRadius: 5, backgroundColor: 'var(--fx-lane)'},
  laneLine: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  diamond: {
    position: 'absolute',
    width: 24,
    height: 24,
    marginInlineStart: -12,
    marginBlockStart: -12,
    display: 'grid',
    placeItems: 'center',
    cursor: 'grab',
    touchAction: 'none',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': FOCUS},
    '::before': {
      content: '""',
      width: 9,
      height: 9,
      borderRadius: 1.5,
      transform: 'rotate(45deg)',
      backgroundColor: 'var(--fx-brand)',
      boxShadow: '0 0 0 2px var(--color-background-surface)',
    },
  },
  playLane: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 128,
    insetInlineEnd: 16,
    pointerEvents: 'none',
  },
  playhead: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--color-text-primary)',
  },
  hint: {
    margin: 0,
    paddingInline: 14,
    paddingBlock: 10,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  time: {fontSize: 13, fontWeight: 500, fontVariantNumeric: 'tabular-nums'},

  // ---- stack ----
  stackHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 44,
    flexShrink: 0,
    paddingInline: 14,
    fontSize: 14,
    fontWeight: 600,
  },
  stack: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    margin: 0,
    padding: 0,
    listStyle: 'none',
    paddingBlockEnd: 16,
  },
  item: {
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  itemHeld: {position: 'relative', zIndex: 1, boxShadow: 'var(--shadow-med)'},
  itemTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingInline: '6px 10px',
  },
  grip: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 32,
    borderRadius: 6,
    color: 'var(--color-text-secondary)',
    cursor: 'grab',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  itemName: {
    flex: 1,
    minWidth: 0,
    paddingBlock: 6,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  off: {color: 'var(--color-text-secondary)'},
  summary: {
    flex: 1,
    textAlign: 'end',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  chevron: {
    display: 'grid',
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  chevronOpen: {transform: 'rotate(180deg)'},
  params: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    paddingInline: '36px 14px',
    paddingBlock: '2px 12px',
  },
  param: {
    display: 'grid',
    gridTemplateColumns: '92px minmax(0, 1fr) 58px 28px',
    alignItems: 'center',
    gap: 8,
    minHeight: 32,
    fontSize: 13,
  },
  paramValue: {
    textAlign: 'end',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  keyButton: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  itemFoot: {display: 'flex', justifyContent: 'flex-end', gap: 6, marginBlockStart: 4},
});

// ============= PARTS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#a8206f" />
      <circle cx="10" cy="13" r="6" fill="#ff93cb" />
      <circle cx="16" cy="13" r="6" fill="#ffd3e9" fillOpacity="0.85" />
      <path d="M13 7.8a6 6 0 0 1 0 10.4 6 6 0 0 1 0-10.4z" fill="#fff" />
    </svg>
  );
}

function follow(e: ReactPointerEvent, onMove: (ev: PointerEvent) => void, onEnd?: () => void) {
  e.preventDefault();
  const id = e.pointerId;
  const move = (ev: PointerEvent) => {
    if (ev.pointerId === id) onMove(ev);
  };
  const end = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    onEnd?.();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

/** Memoized: seventeen live filters should not rerun while the clip plays. */
const Tile = memo(function Tile({
  effect,
  shot,
  isStarred,
  uses,
  onAdd,
  onTry,
  onStar,
}: {
  effect: Effect;
  shot: ShotId;
  isStarred: boolean;
  uses: number;
  onAdd: (id: string) => void;
  onTry: (id: string | null) => void;
  onStar: (id: string) => void;
}) {
  return (
    <div {...stylex.props(s.tile)}>
      <button
        type="button"
        aria-label={\`Add \${effect.name}\`}
        onClick={() => onAdd(effect.id)}
        onPointerEnter={e => {
          if (e.pointerType === 'mouse') onTry(effect.id);
        }}
        onPointerLeave={() => onTry(null)}
        onFocus={e => {
          if (e.currentTarget.matches(':focus-visible')) onTry(effect.id);
        }}
        onBlur={() => onTry(null)}
        {...stylex.props(s.tileButton)}>
        <span {...stylex.props(s.tileArt)}>
          <Render
            shot={shot}
            stack={[make('t', effect.id, effect.tile)]}
            time={0}
            scope={\`tile-\${effect.id}\`}
          />
        </span>
        <span {...stylex.props(s.tileName)}>
          {effect.name}
          {uses > 0 && <span {...stylex.props(s.used)}>In stack</span>}
        </span>
      </button>
      <button
        type="button"
        aria-pressed={isStarred}
        aria-label={isStarred ? \`Unstar \${effect.name}\` : \`Star \${effect.name}\`}
        onClick={() => onStar(effect.id)}
        {...stylex.props(s.star, isStarred && s.starOn)}>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
          <path
            d="M8 1.8l1.9 4 4.300.55-3.15 3 .8 4.3L8 11.55l-3.85 2.100.8-4.3-3.15-3L6.1 5.8z"
            fill={isStarred ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
});

type KeyState = 'none' | 'between' | 'here';
function KeyGlyph({state}: {state: KeyState}) {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
      <path
        d="M7 1.5L12.5 7 7 12.5 1.5 7z"
        fill={state === 'here' ? 'var(--fx-brand)' : 'none'}
        stroke={state === 'none' ? 'var(--color-text-secondary)' : 'var(--fx-brand)'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StackItem({
  applied,
  time,
  isOpen,
  isHeld,
  onOpen,
  onStart,
  onChange,
  onRemove,
  onGrip,
  onStep,
}: {
  applied: Applied;
  time: number;
  isOpen: boolean;
  isHeld: boolean;
  onOpen: () => void;
  onStart: () => void;
  onChange: (patch: Partial<Applied>) => void;
  onRemove: () => void;
  onGrip: (e: ReactPointerEvent) => void;
  onStep: (by: number) => void;
}) {
  const effect = EFFECT[applied.effect];
  const first = effect.params[0];
  const setValue = (p: Param, v: number) => {
    const keys = applied.keys[p.key];
    if (keys == null || keys.length === 0) {
      onChange({values: {...applied.values, [p.key]: v}});
      return;
    }
    const rest = keys.filter(k => Math.abs(k.at - time) > 0.08);
    onChange({
      keys: {...applied.keys, [p.key]: [...rest, {at: time, value: v}].sort((a, b) => a.at - b.at)},
    });
  };
  const toggleKey = (p: Param) => {
    onStart();
    const keys = applied.keys[p.key] ?? [];
    const now = valueAt(applied, p.key, time);
    const rest = keys.filter(k => Math.abs(k.at - time) > 0.08);
    const next =
      rest.length < keys.length
        ? rest
        : [...rest, {at: time, value: now}].sort((a, b) => a.at - b.at);
    onChange({keys: {...applied.keys, [p.key]: next}, values: {...applied.values, [p.key]: now}});
  };
  return (
    <li {...stylex.props(s.item, isHeld && s.itemHeld)}>
      <div {...stylex.props(s.itemTop)}>
        <span
          role="button"
          tabIndex={0}
          aria-label={\`Move \${effect.name}. Use the up and down arrows.\`}
          onPointerDown={onGrip}
          onKeyDown={e => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            onStep(e.key === 'ArrowUp' ? -1 : 1);
          }}
          {...stylex.props(s.grip)}>
          <Icon icon={GripVerticalIcon} size="sm" color="inherit" />
        </span>
        <Switch
          label={\`\${effect.name} on\`}
          isLabelHidden
          size="sm"
          value={applied.isOn}
          onChange={v => {
            onStart();
            onChange({isOn: v});
          }}
        />
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onOpen}
          {...stylex.props(s.itemName, !applied.isOn && s.off)}>
          {effect.name}
          <span {...stylex.props(s.summary)}>
            {!isOpen && show(first, valueAt(applied, first.key, time))}
          </span>
          <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
            <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
          </span>
        </button>
      </div>
      {isOpen && (
        <div {...stylex.props(s.params)}>
          {effect.params.map(p => {
            const v = valueAt(applied, p.key, time);
            const keys = applied.keys[p.key] ?? [];
            const state: KeyState = keys.some(k => Math.abs(k.at - time) <= 0.08)
              ? 'here'
              : keys.length > 0
                ? 'between'
                : 'none';
            return (
              <div key={p.key} {...stylex.props(s.param)}>
                <span {...stylex.props(s.cut)}>{p.name}</span>
                <div onPointerDownCapture={onStart}>
                  <Slider
                    label={\`\${effect.name} \${p.name}\`}
                    isLabelHidden
                    min={p.min}
                    max={p.max}
                    step={p.step ?? 1}
                    value={clamp(v, p.min, p.max)}
                    valueDisplay="none"
                    isDisabled={!applied.isOn}
                    onChange={(x: number) => setValue(p, x)}
                  />
                </div>
                <span {...stylex.props(s.paramValue)}>{show(p, v)}</span>
                <button
                  type="button"
                  aria-label={
                    state === 'here' ? \`Remove \${p.name} keyframe\` : \`Add \${p.name} keyframe here\`
                  }
                  title={state === 'here' ? 'Remove keyframe' : 'Add keyframe here'}
                  onClick={() => toggleKey(p)}
                  {...stylex.props(s.keyButton)}>
                  <KeyGlyph state={state} />
                </button>
              </div>
            );
          })}
          <div {...stylex.props(s.itemFoot)}>
            <Button
              label="Reset"
              size="sm"
              variant="ghost"
              icon={<Icon icon={RotateCcwIcon} size="sm" />}
              onClick={() => {
                onStart();
                onChange({
                  values: Object.fromEntries(effect.params.map(p => [p.key, p.rest])),
                  keys: {},
                });
              }}
            />
            <Button
              label="Remove"
              size="sm"
              variant="ghost"
              icon={<Icon icon={Trash2Icon} size="sm" />}
              onClick={onRemove}
            />
          </div>
        </div>
      )}
    </li>
  );
}

// ============= PAGE =============

type View = 'browse' | 'stack' | 'keys';

export default function VideoEditorEffectsPanelPage() {
  const [stacks, setStacks] = useState(START);
  const [past, setPast] = useState<Stacks[]>([]);
  const [future, setFuture] = useState<Stacks[]>([]);
  const [shot, setShot] = useState<ShotId>('lighthouse');
  const [open, setOpen] = useState<string | null>('a1');
  const [held, setHeld] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind | 'all' | 'starred'>('all');
  const [starred, setStarred] = useState<string[]>(['halation', 'grain', 'split']);
  const [trying, setTrying] = useState<string | null>(null);
  const [time, setTime] = useState(3.2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isWiping, setIsWiping] = useState(true);
  const [isOff, setIsOff] = useState(false);
  const [split, setSplit] = useState(34);
  const [view, setView] = useState<View>('stack');
  const picture = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const laneArea = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const isPhone = useMediaQuery('(max-width: 859px)');
  const isSmall = useMediaQuery('(max-width: 1179px)');

  const stack = stacks[shot];
  const latest = useRef({stacks, shot});
  latest.current = {stacks, shot};

  const mark = useCallback(() => {
    const now = latest.current.stacks;
    setPast(p => (p[p.length - 1] === now ? p : [...p.slice(-80), now]));
    setFuture([]);
  }, []);
  const setStack = useCallback((change: (list: Applied[]) => Applied[]) => {
    const at = latest.current.shot;
    setStacks(all => ({...all, [at]: change(all[at])}));
  }, []);
  const patch = (id: string, change: Partial<Applied>) =>
    setStack(l => l.map(a => (a.id === id ? {...a, ...change} : a)));
  const undo = () => {
    const at = past.length - (past[past.length - 1] === stacks ? 2 : 1);
    if (past[at] == null) return;
    setPast(past.slice(0, at));
    setFuture([stacks, ...future]);
    setStacks(past[at]);
  };
  const redo = () => {
    if (future[0] == null) return;
    setFuture(future.slice(1));
    setPast([...past, stacks]);
    setStacks(future[0]);
  };
  const add = useCallback(
    (effect: string) => {
      mark();
      const id = \`n\${nextId.current++}\`;
      setStack(l => [...l, make(id, effect)]);
      setOpen(id);
      setTrying(null);
    },
    [mark, setStack],
  );
  const star = useCallback(
    (id: string) => setStarred(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id])),
    [],
  );
  const step = (id: string, by: number) => {
    const from = stack.findIndex(a => a.id === id);
    const to = from + by;
    if (to < 0 || to >= stack.length) return;
    mark();
    setStack(l => {
      const next = [...l];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };
  const grip = (id: string) => (e: ReactPointerEvent) => {
    mark();
    setHeld(id);
    follow(
      e,
      ev => {
        const rows = [...(list.current?.children ?? [])].map(r => r.getBoundingClientRect());
        const now = latest.current.stacks[latest.current.shot];
        const from = now.findIndex(a => a.id === id);
        const up = rows[from - 1];
        const down = rows[from + 1];
        const to =
          up != null && ev.clientY < up.top + up.height / 2
            ? from - 1
            : down != null && ev.clientY > down.top + down.height / 2
              ? from + 1
              : from;
        if (to === from) return;
        setStack(l => {
          const next = [...l];
          next.splice(to, 0, ...next.splice(from, 1));
          return next;
        });
      },
      () => setHeld(null),
    );
  };

  const now = useRef(time);
  now.current = time;
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last: number | null = null;
    const tick = (stamp: number) => {
      // Filters are costly, so the picture updates at film rate.
      if (last == null) last = stamp;
      if (stamp - last >= 41) {
        setTime((now.current + (stamp - last) / 1000) % LENGTH);
        last = stamp;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const isTyping = el.closest('input, textarea') != null;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping) return;
      if (e.key === 'w') setIsWiping(v => !v);
      if (e.key === 'b') setIsOff(v => !v);
      if (e.key === ' ' && el.closest('button, [role="button"]') == null) {
        e.preventDefault();
        setIsPlaying(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const words = query.trim().toLowerCase();
  const found = EFFECTS.filter(
    e =>
      (kind === 'all' || (kind === 'starred' ? starred.includes(e.id) : e.kind === kind)) &&
      (words === '' || \`\${e.name} \${e.kind}\`.toLowerCase().includes(words)),
  );
  const shown = trying == null ? stack : [...stack, make('try', trying, EFFECT[trying].tile)];
  const lanes = stack.flatMap(a =>
    EFFECT[a.effect].params
      .filter(p => (a.keys[p.key]?.length ?? 0) > 0)
      .map(p => ({a, p, keys: a.keys[p.key]})),
  );
  const showWipe = isWiping && !isOff && shown.some(a => a.isOn);
  const pct = (time / LENGTH) * 100;

  const moveWipe = (clientX: number) => {
    const b = picture.current?.getBoundingClientRect();
    if (b != null) setSplit(clamp(((clientX - b.left) / b.width) * 100, 4, 96));
  };
  const timeFrom = (clientX: number) => {
    const b = laneArea.current?.getBoundingClientRect();
    return b == null ? 0 : clamp(((clientX - b.left) / b.width) * LENGTH, 0, LENGTH);
  };
  const dragKey = (a: Applied, p: Param, index: number) => (e: ReactPointerEvent) => {
    mark();
    setIsPlaying(false);
    const keys = a.keys[p.key];
    follow(e, ev => {
      const lo = index === 0 ? 0 : keys[index - 1].at + 0.1;
      const hi = index === keys.length - 1 ? LENGTH : keys[index + 1].at - 0.1;
      const at = clamp(timeFrom(ev.clientX), lo, hi);
      setTime(at);
      patch(a.id, {keys: {...a.keys, [p.key]: keys.map((k, i) => (i === index ? {...k, at} : k))}});
    });
  };

  const kinds: Array<{id: Kind | 'all' | 'starred'; name: string}> = [
    {id: 'all', name: 'All'},
    {id: 'starred', name: 'Starred'},
    ...KINDS,
  ];

  const browser = (
    <>
      <div {...stylex.props(s.browseTop)}>
        <TextInput
          label="Search effects"
          isLabelHidden
          placeholder="Search effects"
          value={query}
          onChange={setQuery}
          hasClear
          startIcon={<Icon icon={SearchIcon} size="sm" />}
        />
        <div role="group" aria-label="Kind" {...stylex.props(s.kinds)}>
          {kinds.map(k => (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => setKind(k.id)}
              {...stylex.props(s.kind, kind === k.id && s.kindOn)}>
              {k.name}
            </button>
          ))}
        </div>
      </div>
      {found.length === 0 ? (
        <div style={{padding: 24}}>
          <EmptyState
            isCompact
            icon={
              <Icon icon={kind === 'starred' && words === '' ? StarIcon : SearchXIcon} size="lg" />
            }
            title={kind === 'starred' && words === '' ? 'No starred effects' : 'No effects match'}
            actions={
              <Button
                label="Show all effects"
                size="sm"
                onClick={() => {
                  setQuery('');
                  setKind('all');
                }}
              />
            }
          />
        </div>
      ) : (
        <div {...stylex.props(s.tiles)}>
          {found.map(e => (
            <Tile
              key={e.id}
              effect={e}
              shot={shot}
              isStarred={starred.includes(e.id)}
              uses={stack.filter(a => a.effect === e.id).length}
              onAdd={add}
              onTry={setTrying}
              onStar={star}
            />
          ))}
        </div>
      )}
    </>
  );

  const stackView = (
    <>
      <div {...stylex.props(s.stackHead)}>
        <span style={{flex: 1}}>Stack</span>
        <span {...stylex.props(s.quiet)} style={{fontWeight: 400}}>
          {stack.length === 0 ? '' : \`\${stack.filter(a => a.isOn).length} of \${stack.length} on\`}
        </span>
      </div>
      {stack.length === 0 ? (
        <div style={{padding: 24}}>
          <EmptyState
            isCompact
            icon={<Icon icon={SparklesIcon} size="lg" />}
            title="No effects on this clip"
            description={isPhone ? 'Add one from Browse.' : 'Click a tile to add one.'}
          />
        </div>
      ) : (
        <ul ref={list} {...stylex.props(s.stack)}>
          {stack.map(a => (
            <StackItem
              key={a.id}
              applied={a}
              time={time}
              isOpen={open === a.id}
              isHeld={held === a.id}
              onOpen={() => setOpen(open === a.id ? null : a.id)}
              onStart={mark}
              onChange={c => patch(a.id, c)}
              onRemove={() => {
                mark();
                setStack(l => l.filter(x => x.id !== a.id));
              }}
              onGrip={grip(a.id)}
              onStep={by => step(a.id, by)}
            />
          ))}
        </ul>
      )}
    </>
  );

  const bench = (
    <div
      {...stylex.props(s.bench)}
      style={isPhone ? {borderTop: 'none', height: '100%'} : undefined}>
      <div {...stylex.props(s.benchHead)}>
        <IconButton
          label={isPlaying ? 'Pause' : 'Play'}
          size="sm"
          variant="secondary"
          icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
          onClick={() => setIsPlaying(!isPlaying)}
        />
        <span {...stylex.props(s.time)}>{time.toFixed(1)} s</span>
        <span {...stylex.props(s.gap)} />
        <span {...stylex.props(s.quiet)}>Keyframes</span>
      </div>
      <div {...stylex.props(s.benchBody)}>
        <div
          ref={laneArea}
          role="slider"
          tabIndex={0}
          aria-label="Playhead"
          aria-valuemin={0}
          aria-valuemax={LENGTH}
          aria-valuenow={Math.round(time * 10) / 10}
          aria-valuetext={\`\${time.toFixed(1)} seconds\`}
          onPointerDown={e => {
            setIsPlaying(false);
            setTime(timeFrom(e.clientX));
            follow(e, ev => setTime(timeFrom(ev.clientX)));
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowLeft') setTime(clamp(time - 0.1, 0, LENGTH));
            if (e.key === 'ArrowRight') setTime(clamp(time + 0.1, 0, LENGTH));
          }}
          {...stylex.props(s.ruler)}>
          {[0, 2, 4, 6, 8].map(t => (
            <span key={t} {...stylex.props(s.rulerText)} style={{left: \`\${(t / LENGTH) * 100}%\`}}>
              {t} s
            </span>
          ))}
        </div>
        {lanes.length === 0 && (
          <p {...stylex.props(s.hint)}>
            Nothing changes over time yet. Open an effect and press a diamond to set a keyframe.
          </p>
        )}
        {lanes.map(({a, p, keys}) => {
          const y = (v: number) => 85 - ((v - p.min) / (p.max - p.min)) * 70;
          const line = Array.from(
            {length: 81},
            (_, i) =>
              \`\${i === 0 ? 'M' : 'L'}\${(i / 80) * 100} \${y(valueAt(a, p.key, (i / 80) * LENGTH)).toFixed(1)}\`,
          ).join('');
          return (
            <div key={\`\${a.id}-\${p.key}\`} {...stylex.props(s.lane)}>
              <div {...stylex.props(s.laneName)}>
                <div {...stylex.props(s.cut)}>{EFFECT[a.effect].name}</div>
                <div {...stylex.props(s.cut)} style={{color: 'var(--color-text-secondary)'}}>
                  {p.name}
                </div>
              </div>
              <div {...stylex.props(s.laneBody)}>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  {...stylex.props(s.laneLine)}>
                  <path d={\`\${line}L100 100L0 100Z\`} fill="var(--fx-brand)" fillOpacity="0.12" />
                  <path
                    d={line}
                    fill="none"
                    stroke="var(--fx-brand)"
                    strokeOpacity="0.7"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {keys.map((k, i) => (
                  <span
                    key={i}
                    role="button"
                    tabIndex={0}
                    aria-label={\`\${p.name} keyframe at \${k.at.toFixed(1)} seconds, \${show(p, k.value)}\`}
                    onPointerDown={dragKey(a, p, i)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') setTime(k.at);
                    }}
                    {...stylex.props(s.diamond)}
                    style={{left: \`\${(k.at / LENGTH) * 100}%\`, top: \`\${y(k.value)}%\`}}
                  />
                ))}
              </div>
            </div>
          );
        })}
        <div aria-hidden="true" {...stylex.props(s.playLane)}>
          <span {...stylex.props(s.playhead)} style={{left: \`\${pct}%\`}} />
        </div>
      </div>
    </div>
  );

  const canUndo = past.some(p => p !== stacks);
  const name = CLIPS.find(c => c.shot === shot)?.name;

  return (
    <Layout
      height="fill"
      style={{...BRAND, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              Harbor Light
            </Heading>
            <span {...stylex.props(s.quiet, s.wide)}>Reel 2, effects</span>
            <span {...stylex.props(s.gap)} />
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
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.frame)}>
            {!isSmall && (
              <section aria-label="Effects" {...stylex.props(s.panel, s.start)}>
                {browser}
              </section>
            )}
            <section aria-label="Monitor" {...stylex.props(s.center)}>
              <div {...stylex.props(s.centerBar)}>
                <span {...stylex.props(s.clipName, s.cut)}>{name}</span>
                <span {...stylex.props(s.gap)} />
                <ToggleButton
                  label="Wipe"
                  tooltip="Compare with the original (W)"
                  size="sm"
                  isPressed={isWiping}
                  onPressedChange={setIsWiping}
                  icon={<Icon icon={SplitSquareHorizontalIcon} size="sm" />}
                />
                <ToggleButton
                  label="Bypass"
                  tooltip="Turn the whole stack off (B)"
                  size="sm"
                  isPressed={isOff}
                  onPressedChange={setIsOff}
                  icon={<Icon icon={EyeOffIcon} size="sm" />}
                />
              </div>
              <div {...stylex.props(s.stage)}>
                <div ref={picture} {...stylex.props(s.picture)}>
                  <Render shot={shot} stack={isOff ? [] : shown} time={time} scope="main" />
                  {showWipe && (
                    <>
                      <div
                        {...stylex.props(s.layer)}
                        style={{clipPath: \`inset(0 \${100 - split}% 0 0)\`}}>
                        <Render shot={shot} stack={[]} time={0} scope="plain" />
                      </div>
                      <span {...stylex.props(s.tag, s.tagStart)}>Original</span>
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label="Wipe position"
                        aria-valuemin={4}
                        aria-valuemax={96}
                        aria-valuenow={Math.round(split)}
                        onPointerDown={e => follow(e, ev => moveWipe(ev.clientX))}
                        onKeyDown={e => {
                          if (e.key === 'ArrowLeft') setSplit(clamp(split - 2, 4, 96));
                          if (e.key === 'ArrowRight') setSplit(clamp(split + 2, 4, 96));
                        }}
                        {...stylex.props(s.wipe)}
                        style={{left: \`\${split}%\`}}>
                        <span {...stylex.props(s.wipeKnob)}>
                          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                            <path
                              d="M6.5 5L2.5 9l4 4M11.5 5l4 4-4 4"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </div>
                    </>
                  )}
                  {(trying != null || showWipe || isOff) && (
                    <span {...stylex.props(s.tag, s.tagEnd)}>
                      {isOff
                        ? 'Stack off'
                        : trying != null
                          ? \`Trying \${EFFECT[trying].name}\`
                          : 'With effects'}
                    </span>
                  )}
                </div>
              </div>
              <div role="group" aria-label="Clips" {...stylex.props(s.clips)}>
                {CLIPS.map(c => (
                  <button
                    key={c.shot}
                    type="button"
                    aria-pressed={c.shot === shot}
                    aria-label={\`\${c.name}, \${stacks[c.shot].length} effects\`}
                    title={c.name}
                    onClick={() => {
                      setShot(c.shot);
                      setOpen(stacks[c.shot][0]?.id ?? null);
                    }}
                    {...stylex.props(s.clip, c.shot === shot && s.clipOn)}>
                    <Render
                      shot={c.shot}
                      stack={stacks[c.shot]}
                      time={2}
                      scope={\`clip-\${c.shot}\`}
                    />
                    {stacks[c.shot].length > 0 && (
                      <span {...stylex.props(s.count)}>{stacks[c.shot].length}</span>
                    )}
                  </button>
                ))}
              </div>
              {!isPhone && bench}
            </section>
            <aside aria-label="Stack" {...stylex.props(s.panel, s.end)}>
              {isSmall && (
                <div {...stylex.props(s.switcher)}>
                  <SegmentedControl
                    label="Panel"
                    layout="fill"
                    value={!isPhone && view === 'keys' ? 'stack' : view}
                    onChange={v => setView(v as View)}>
                    <SegmentedControlItem value="browse" label="Browse" />
                    <SegmentedControlItem value="stack" label={\`Stack \${stack.length}\`} />
                    {isPhone ? <SegmentedControlItem value="keys" label="Keyframes" /> : null}
                  </SegmentedControl>
                </div>
              )}
              {isSmall && view === 'browse'
                ? browser
                : isPhone && view === 'keys'
                  ? bench
                  : stackView}
            </aside>
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};