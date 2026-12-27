var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Clip Inspector: tune one clip's picture, speed and sound.
 *
 * Frame: LayoutHeader 52 (sequence, undo, copy and paste settings) | clip list
 * 264 | monitor over a 196px bench | settings 348 with Video, Speed, Audio.
 *
 * The monitor is a control. Drag the picture to move it, a corner to scale,
 * the top handle to turn, or an edge while cropping. The numbers on the right
 * are the same values. The bench under the monitor follows the open tab:
 * source trim, time map, or waveform.
 *
 * Keyboard: arrows nudge the picture 1px (Shift for 10), Cmd or Ctrl + Z
 * undoes, Cmd or Ctrl + Shift + C and V copy and paste settings.
 *
 * Responsive contract:
 * - >=1180px: list, monitor, settings.
 * - 860 to 1179px: the list becomes a strip above the monitor.
 * - <860px: strip, monitor, bench and settings stack and scroll as one page
 *   with the monitor and bench pinned.
 *
 * Color policy: monitor and bench graphics are picture and stay dark. The
 * rest is Astryx tokens.
 *
 * Fixture policy: fixed clips and fixed starting settings. No clocks, no network.
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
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
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  ClipboardPasteIcon,
  CopyIcon,
  CropIcon,
  FlipHorizontalIcon,
  GridIcon,
  Redo2Icon,
  RotateCcwIcon,
  Undo2Icon,
  VolumeXIcon,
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

// ============= CLIPS =============

type Blend = 'normal' | 'multiply' | 'screen' | 'overlay' | 'luminosity';
type SpeedPoint = {at: number; speed: number};

interface Look {
  isOn: boolean;
  /** Offset from center, in pixels of a 1920 by 1080 frame. */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  isFlipped: boolean;
  /** Crop from each side, in percent. */
  left: number;
  right: number;
  top: number;
  bottom: number;
  corners: number;
  opacity: number;
  blend: Blend;
  /** Trim, as fractions of the source. */
  start: number;
  end: number;
  curve: SpeedPoint[];
  isReversed: boolean;
  frames: string;
  gain: number;
  fadeIn: number;
  fadeOut: number;
  leftOut: string;
  rightOut: string;
  isMuted: boolean;
}

interface Clip {
  id: string;
  name: string;
  file: string;
  shot: ShotId;
  /** What is on the track below, if anything. */
  under?: ShotId;
  track: 'V2' | 'V1';
  /** Source length in seconds. */
  seconds: number;
  hasSound: boolean;
  camera: string;
}

const CLIPS: Clip[] = [
  {
    id: 'inset',
    name: 'Buoy inset',
    file: 'HL_B041_C003.mov',
    shot: 'buoys',
    under: 'fog',
    track: 'V2',
    seconds: 14,
    hasSound: false,
    camera: 'Handheld, 50 mm',
  },
  {
    id: 'rope',
    name: 'Rope inset',
    file: 'HL_B044_C011.mov',
    shot: 'rope',
    under: 'lighthouse',
    track: 'V2',
    seconds: 9,
    hasSound: true,
    camera: 'Tripod, 85 mm',
  },
  {
    id: 'light',
    name: 'Last light',
    file: 'HL_A012_C007.mov',
    shot: 'lighthouse',
    track: 'V1',
    seconds: 26,
    hasSound: true,
    camera: 'Tripod, 35 mm',
  },
  {
    id: 'anders',
    name: 'Anders at the wheel',
    file: 'HL_A019_C002.mov',
    shot: 'wheelhouse',
    track: 'V1',
    seconds: 48,
    hasSound: true,
    camera: 'Shoulder, 50 mm',
  },
  {
    id: 'fog',
    name: 'Fog on the moorings',
    file: 'HL_A023_C001.mov',
    shot: 'fog',
    track: 'V1',
    seconds: 31,
    hasSound: true,
    camera: 'Tripod, 24 mm',
  },
];

const FLAT_CURVE: SpeedPoint[] = [
  {at: 0, speed: 100},
  {at: 0.33, speed: 100},
  {at: 0.67, speed: 100},
  {at: 1, speed: 100},
];
const PLAIN: Look = {
  isOn: true,
  x: 0,
  y: 0,
  scale: 100,
  rotation: 0,
  isFlipped: false,
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
  corners: 0,
  opacity: 100,
  blend: 'normal',
  start: 0.1,
  end: 0.85,
  curve: FLAT_CURVE,
  isReversed: false,
  frames: 'optical',
  gain: 0,
  fadeIn: 0,
  fadeOut: 0,
  leftOut: 'left',
  rightOut: 'right',
  isMuted: false,
};

const START: Record<string, Look> = {
  inset: {
    ...PLAIN,
    x: 392,
    y: -118,
    scale: 48,
    rotation: -4,
    left: 14,
    right: 6,
    corners: 28,
    start: 0.18,
    end: 0.74,
    curve: [
      {at: 0, speed: 100},
      {at: 0.33, speed: 220},
      {at: 0.67, speed: 50},
      {at: 1, speed: 100},
    ],
  },
  rope: {...PLAIN, x: -420, y: 180, scale: 40, corners: 40, opacity: 92},
  light: {...PLAIN, scale: 108, x: -30, fadeIn: 1.5, gain: -4},
  anders: {...PLAIN, gain: 6, start: 0.2, end: 0.7},
  fog: {...PLAIN, opacity: 100, gain: -8, fadeOut: 2},
};

const PRESETS: Array<{name: string; curve: SpeedPoint[]}> = [
  {name: 'Even', curve: FLAT_CURVE},
  {
    name: 'Ease in',
    curve: [
      {at: 0, speed: 40},
      {at: 0.33, speed: 70},
      {at: 0.67, speed: 130},
      {at: 1, speed: 180},
    ],
  },
  {
    name: 'Hero',
    curve: [
      {at: 0, speed: 250},
      {at: 0.33, speed: 200},
      {at: 0.67, speed: 40},
      {at: 1, speed: 40},
    ],
  },
  {
    name: 'Montage',
    curve: [
      {at: 0, speed: 100},
      {at: 0.33, speed: 320},
      {at: 0.67, speed: 60},
      {at: 1, speed: 280},
    ],
  },
];

// ============= MATH =============

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, places = 0) => Math.round(v * 10 ** places) / 10 ** places;

function noise(n: number): number {
  const v = Math.sin(n * 78.2 + 12.9) * 43758.5453;
  return v - Math.floor(v);
}

function clock(seconds: number): string {
  const total = Math.round(seconds * 24);
  const s = Math.floor(total / 24);
  return \`\${String(Math.floor(s / 60)).padStart(2, '0')}:\${String(s % 60).padStart(2, '0')}:\${String(total % 24).padStart(2, '0')}\`;
}

/** Playback speed at a point in the trimmed clip, eased between the handles. */
function speedAt(curve: SpeedPoint[], at: number): number {
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1];
    const b = curve[i];
    if (at <= b.at) {
      const t = clamp((at - a.at) / Math.max(0.001, b.at - a.at), 0, 1);
      const eased = t * t * (3 - 2 * t);
      return Math.exp(Math.log(a.speed) + (Math.log(b.speed) - Math.log(a.speed)) * eased);
    }
  }
  return curve[curve.length - 1].speed;
}

/** Time spent up to each of \`n\` source steps, as a share of the used source. */
function timeMap(curve: SpeedPoint[], n: number): number[] {
  const out = [0];
  for (let i = 0; i < n; i++) out.push(out[i] + 100 / speedAt(curve, (i + 0.5) / n) / n);
  return out;
}
const lengthOf = (clip: Clip, look: Look) =>
  clip.seconds * (look.end - look.start) * timeMap(look.curve, 60)[60];

function loudness(id: string, i: number): number {
  const phrase = noise(Math.floor(i / 9) + id.length * 13);
  if (phrase < 0.2) return 0.04 + noise(i) * 0.04;
  return (
    (0.22 + phrase * 0.42) *
    (0.45 + noise(i * 1.3 + 7) * 0.55) *
    (0.6 + 0.4 * Math.sin((i % 9) * 0.38))
  );
}

type Group = 'transform' | 'crop' | 'blend' | 'speed' | 'sound';
const FIELDS: Record<Group, Array<keyof Look>> = {
  transform: ['x', 'y', 'scale', 'rotation', 'isFlipped'],
  crop: ['left', 'right', 'top', 'bottom', 'corners'],
  blend: ['opacity', 'blend'],
  speed: ['curve', 'isReversed', 'frames'],
  sound: ['gain', 'fadeIn', 'fadeOut', 'leftOut', 'rightOut', 'isMuted'],
};
const isChanged = (look: Look, group: Group) =>
  FIELDS[group].some(k => JSON.stringify(look[k]) !== JSON.stringify(PLAIN[k]));
const isTouched = (look: Look) => (Object.keys(FIELDS) as Group[]).some(g => isChanged(look, g));

const BLENDS: Array<{value: Blend; label: string}> = [
  {value: 'normal', label: 'Normal'},
  {value: 'multiply', label: 'Multiply'},
  {value: 'screen', label: 'Screen'},
  {value: 'overlay', label: 'Overlay'},
  {value: 'luminosity', label: 'Luminosity'},
];
const OUTPUTS = [
  {value: 'left', label: 'Left'},
  {value: 'right', label: 'Right'},
  {value: 'both', label: 'Left and right'},
  {value: 'none', label: 'Nowhere'},
];

// ============= STYLES =============

const BRAND = {
  '--ci-brand': 'light-dark(#4a3fc4, #aaa3ff)',
  '--ci-brand-soft': 'light-dark(#ebe9fb, #2c2951)',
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
  row: {display: 'flex', alignItems: 'center', gap: 4},

  // ---- frame ----
  frame: {
    display: {default: 'grid', [NARROW]: 'block'},
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {
      default: '264px minmax(0, 1fr) 348px',
      [SMALL]: 'minmax(0, 1fr) 340px',
      [NARROW]: 'minmax(0, 1fr)',
    },
    gridTemplateRows: {default: 'minmax(0, 1fr)', [SMALL]: 'auto minmax(0, 1fr)'},
    overflowY: {default: 'hidden', [NARROW]: 'auto'},
    backgroundColor: 'var(--color-background-surface)',
  },
  list: {
    display: 'flex',
    flexDirection: {default: 'column', [SMALL]: 'row'},
    gridColumn: {default: 'auto', [SMALL]: '1 / -1'},
    gap: {default: 0, [SMALL]: 4},
    overflow: 'auto',
    minHeight: 0,
    padding: 8,
    borderInlineEndWidth: {default: 1, [SMALL]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    borderBlockEndWidth: {default: 0, [SMALL]: 1},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    scrollbarWidth: 'none',
  },
  track: {
    display: {default: 'block', [SMALL]: 'none'},
    paddingInline: 8,
    paddingBlock: '10px 6px',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
  },
  clip: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: {default: '100%', [SMALL]: 'auto'},
    flexShrink: 0,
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
  clipOn: {backgroundColor: 'var(--ci-brand-soft)'},
  clipArt: {
    position: 'relative',
    width: 68,
    height: 38,
    flexShrink: 0,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: '#0b0d10',
  },
  clipOff: {opacity: 0.4},
  clipText: {minWidth: 0, flex: 1, display: {default: 'block', [NARROW]: 'none'}},
  cut: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  numbers: {fontVariantNumeric: 'tabular-nums'},
  touched: {
    width: 7,
    height: 7,
    flexShrink: 0,
    borderRadius: 4,
    backgroundColor: 'var(--ci-brand)',
  },
  touchedOnArt: {
    position: 'absolute',
    insetBlockStart: 4,
    insetInlineEnd: 4,
    boxShadow: '0 0 0 1.5px #fff',
    display: {default: 'none', [NARROW]: 'block'},
  },
  art: {display: 'block', width: '100%', height: '100%'},

  // ---- monitor ----
  center: {
    display: 'grid',
    gridTemplateRows: {default: '44px minmax(0, 1fr) 196px', [NARROW]: '44px auto 128px'},
    minWidth: 0,
    minHeight: 0,
    position: {default: 'static', [NARROW]: 'sticky'},
    insetBlockStart: {default: 'auto', [NARROW]: -44},
    zIndex: {default: 'auto', [NARROW]: 2},
    backgroundColor: 'var(--color-background-body)',
  },
  centerBar: {display: 'flex', alignItems: 'center', gap: 4, paddingInline: 14},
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
    display: 'block',
    width: {default: 'min(100cqw, 177.778cqh)', [NARROW]: '100cqw'},
    aspectRatio: '16 / 9',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '3px solid #ffffff'},
    outlineOffset: -3,
  },
  grab: {cursor: 'move'},
  corner: {cursor: 'nwse-resize'},
  cornerAlt: {cursor: 'nesw-resize'},
  turn: {cursor: 'grab'},
  sideX: {cursor: 'ew-resize'},
  sideY: {cursor: 'ns-resize'},

  // ---- bench ----
  bench: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    minWidth: 0,
    paddingInline: 14,
    paddingBlock: '10px 14px',
  },
  benchHead: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 10,
    fontSize: 13,
    lineHeight: '18px',
  },
  benchTitle: {fontWeight: 600},
  benchBody: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#0c0f12',
    touchAction: 'none',
  },
  fill: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  shade: {position: 'absolute', insetBlock: 0, backgroundColor: 'rgba(8,9,11,.74)'},
  trim: {
    position: 'absolute',
    insetBlock: 0,
    boxSizing: 'border-box',
    borderBlockWidth: 3,
    borderBlockStyle: 'solid',
    borderBlockColor: '#ffffff',
    pointerEvents: 'none',
  },
  trimGrip: {
    position: 'absolute',
    insetBlock: 0,
    width: 14,
    display: 'grid',
    placeItems: 'center',
    backgroundColor: '#ffffff',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '3px solid var(--ci-brand)'},
    '::before': {content: '""', width: 2, height: 22, borderRadius: 1, backgroundColor: '#8a93a0'},
  },
  gripStart: {marginInlineStart: -14, borderRadius: '6px 0 0 6px'},
  gripEnd: {borderRadius: '0 6px 6px 0'},

  // ---- settings ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  sideHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingInline: 16,
    paddingBlock: '12px 8px',
  },
  sideName: {flex: 1, minWidth: 0},
  tabs: {paddingInline: 8},
  sideBody: {
    display: 'flex',
    flexDirection: 'column',
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    minHeight: 0,
    paddingBlockEnd: 20,
  },
  group: {
    paddingInline: 16,
    paddingBlock: 14,
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  groupHead: {
    display: 'flex',
    alignItems: 'center',
    height: 28,
    marginBlockEnd: 8,
    gap: 8,
    fontSize: 14,
    fontWeight: 600,
  },
  fields: {display: 'flex', flexDirection: 'column', gap: 10},
  line: {
    display: 'grid',
    gridTemplateColumns: '72px minmax(0, 1fr) 92px',
    alignItems: 'center',
    gap: 10,
  },
  pair: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px 12px'},
  cell: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', alignItems: 'center', gap: 8},
  cellWide: {gridTemplateColumns: '46px minmax(0, 1fr)'},
  scrub: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    cursor: 'ew-resize',
    touchAction: 'none',
    userSelect: 'none',
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    textDecorationColor: 'var(--color-border-emphasized)',
    textUnderlineOffset: '4px',
    whiteSpace: 'nowrap',
    minWidth: 14,
  },
  presets: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8},
  preset: {
    paddingBlock: 6,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'var(--color-background-muted)',
      ':hover': 'var(--color-overlay-pressed)',
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
  },
  presetOn: {backgroundColor: 'var(--ci-brand-soft)', color: 'var(--ci-brand)', fontWeight: 600},
  curveBox: {
    position: 'relative',
    height: 168,
    borderRadius: 8,
    backgroundColor: '#0c0f12',
    touchAction: 'none',
    overflow: 'hidden',
  },
  curveText: {
    position: 'absolute',
    insetInlineStart: 36,
    marginBlockStart: -16,
    fontSize: 11,
    lineHeight: '14px',
    color: '#9aa4ad',
    pointerEvents: 'none',
    fontVariantNumeric: 'tabular-nums',
  },
  curveDot: {
    position: 'absolute',
    width: 30,
    height: 30,
    marginInlineStart: -15,
    marginBlockStart: -15,
    borderRadius: 15,
    display: 'grid',
    placeItems: 'center',
    cursor: 'grab',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid #ffffff'},
    outlineOffset: -4,
    '::before': {
      content: '""',
      width: 13,
      height: 13,
      borderRadius: 7,
      backgroundColor: '#ffffff',
      boxShadow: '0 0 0 3px rgba(170,163,255,.5)',
    },
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    gap: '4px 14px',
    margin: 0,
    fontSize: 13,
    lineHeight: '20px',
  },
  factKey: {color: 'var(--color-text-secondary)'},
  factValue: {
    margin: 0,
    textAlign: 'end',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

// ============= PARTS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#4a3fc4" />
      <path d="M8 8h10v10H8z" fill="#8f86f0" transform="rotate(-9 13 13)" />
      <g fill="#fff">
        <circle cx="7.3" cy="8.9" r="1.9" />
        <circle cx="17.2" cy="7.3" r="1.9" />
        <circle cx="18.8" cy="17.2" r="1.9" />
        <circle cx="8.9" cy="18.8" r="1.9" />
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

/** Follows the pointer until it lifts. Listeners sit on the window so the
 * drag survives the element moving out from under the pointer. */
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

type Change = (patch: Partial<Look>) => void;

/** Number field whose label drags to change the value. */
function Scrub({
  label,
  value,
  min,
  max,
  step = 1,
  units,
  onStart,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  units?: string;
  onStart: () => void;
  onChange: (v: number) => void;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        onPointerDown={e => {
          const x0 = e.clientX;
          onStart();
          follow(e, ev => onChange(round(clamp(value + (ev.clientX - x0) * step, min, max), 1)));
        }}
        {...stylex.props(s.scrub)}>
        {label}
      </span>
      <NumberInput
        label={label}
        isLabelHidden
        size="sm"
        value={round(value, 1)}
        min={min}
        max={max}
        step={step}
        units={units}
        width="100%"
        isWheelEnabled={false}
        onChange={v => {
          onStart();
          onChange(v);
        }}
      />
    </>
  );
}

function Monitor({
  clip,
  look,
  isCropping,
  hasGuides,
  isIdle,
  onStart,
  onChange,
}: {
  clip: Clip;
  look: Look;
  isCropping: boolean;
  hasGuides: boolean;
  isIdle: boolean;
  onStart: () => void;
  onChange: Change;
}) {
  const box = useRef<SVGSVGElement>(null);
  const [k, setK] = useState(2.4);
  const [guide, setGuide] = useState({x: false, y: false});
  useLayoutEffect(() => {
    const el = box.current;
    if (el == null) return;
    const read = () => setK(1920 / Math.max(1, el.getBoundingClientRect().width));
    const watch = new ResizeObserver(read);
    watch.observe(el);
    read();
    return () => watch.disconnect();
  }, []);

  const size = look.scale / 100;
  const turn = (look.rotation * Math.PI) / 180;
  const cx = 960 + look.x;
  const cy = 540 + look.y;
  const x0 = -960 + 19.2 * look.left;
  const x1 = 960 - 19.2 * look.right;
  const y0 = -540 + 10.8 * look.top;
  const y1 = 540 - 10.8 * look.bottom;
  /** From the clip's own space to the frame. */
  const place = (x: number, y: number): [number, number] => [
    cx + (x * Math.cos(turn) - y * Math.sin(turn)) * size,
    cy + (x * Math.sin(turn) + y * Math.cos(turn)) * size,
  ];
  const toFrame = (ev: {clientX: number; clientY: number}): [number, number] => {
    const b = box.current?.getBoundingClientRect();
    if (b == null) return [0, 0];
    return [(ev.clientX - b.left) * (1920 / b.width), (ev.clientY - b.top) * (1920 / b.width)];
  };

  // The turn handle sits above the picture, or below it when there is no room.
  const over = place((x0 + x1) / 2, y0);
  const under = place((x0 + x1) / 2, y1);
  const isBelow =
    over[1] - Math.cos(turn) * 26 * k < 12 * k &&
    under[1] + Math.cos(turn) * 26 * k < 1080 - 12 * k;
  const anchor = isBelow ? under : over;
  const lean = isBelow ? 1 : -1;
  const knob = [
    anchor[0] - lean * Math.sin(turn) * 26 * k,
    anchor[1] + lean * Math.cos(turn) * 26 * k,
  ];

  const move = (e: ReactPointerEvent) => {
    if (!look.isOn) return;
    const [ax, ay] = toFrame(e);
    onStart();
    follow(
      e,
      ev => {
        const [bx, by] = toFrame(ev);
        const x = look.x + bx - ax;
        const y = look.y + by - ay;
        const nearX = Math.abs(x) < 9 * k;
        const nearY = Math.abs(y) < 9 * k;
        setGuide({x: nearX, y: nearY});
        onChange({
          x: nearX ? 0 : Math.round(clamp(x, -1920, 1920)),
          y: nearY ? 0 : Math.round(clamp(y, -1080, 1080)),
        });
      },
      () => setGuide({x: false, y: false}),
    );
  };
  const resize = (e: ReactPointerEvent) => {
    e.stopPropagation();
    const [ax, ay] = toFrame(e);
    const from = Math.hypot(ax - cx, ay - cy);
    onStart();
    follow(e, ev => {
      const [bx, by] = toFrame(ev);
      onChange({
        scale: round(clamp((look.scale * Math.hypot(bx - cx, by - cy)) / from, 5, 400), 1),
      });
    });
  };
  const rotate = (e: ReactPointerEvent) => {
    e.stopPropagation();
    onStart();
    follow(e, ev => {
      const [bx, by] = toFrame(ev);
      const rest = Math.atan2(anchor[1] - cy, anchor[0] - cx) - turn;
      let deg = ((Math.atan2(by - cy, bx - cx) - rest) * 180) / Math.PI;
      deg = ((((deg + 180) % 360) + 360) % 360) - 180;
      onChange({rotation: Math.abs(deg) < 2 ? 0 : round(deg, 1)});
    });
  };
  const trimEdge = (side: 'left' | 'right' | 'top' | 'bottom') => (e: ReactPointerEvent) => {
    e.stopPropagation();
    onStart();
    follow(e, ev => {
      const [bx, by] = toFrame(ev);
      const dx = (bx - cx) / size;
      const dy = (by - cy) / size;
      const lx = dx * Math.cos(turn) + dy * Math.sin(turn);
      const ly = -dx * Math.sin(turn) + dy * Math.cos(turn);
      const share = {
        left: (lx + 960) / 19.2,
        right: (960 - lx) / 19.2,
        top: (ly + 540) / 10.8,
        bottom: (540 - ly) / 10.8,
      }[side];
      const other = {left: look.right, right: look.left, top: look.bottom, bottom: look.top}[side];
      onChange({[side]: round(clamp(share, 0, 92 - other), 1)} as Partial<Look>);
    });
  };

  const corners = [place(x0, y0), place(x1, y0), place(x1, y1), place(x0, y1)];
  const outline = \`M\${corners.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}Z\`;
  const matrix = \`translate(\${cx} \${cy}) rotate(\${look.rotation}) scale(\${size})\`;
  const image = (
    <use
      href={\`#shot-\${clip.shot}\`}
      x="-960"
      y="-540"
      width="1920"
      height="1080"
      transform={look.isFlipped ? 'scale(-1 1)' : undefined}
    />
  );
  const hit = 13 * k;
  const edges: Array<['left' | 'right' | 'top' | 'bottom', [number, number]]> = [
    ['left', place(x0, (y0 + y1) / 2)],
    ['right', place(x1, (y0 + y1) / 2)],
    ['top', place((x0 + x1) / 2, y0)],
    ['bottom', place((x0 + x1) / 2, y1)],
  ];

  return (
    <svg
      ref={box}
      viewBox="0 0 1920 1080"
      tabIndex={0}
      role="application"
      aria-label={\`\${clip.name} in the frame. Arrow keys move it.\`}
      onKeyDown={e => {
        const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[
          e.key
        ];
        if (d == null) return;
        e.preventDefault();
        onStart();
        const n = e.shiftKey ? 10 : 1;
        onChange({x: look.x + d[0] * n, y: look.y + d[1] * n});
      }}
      {...stylex.props(s.picture)}>
      <defs>
        <clipPath id="ci-crop">
          <rect
            x={x0}
            y={y0}
            width={Math.max(1, x1 - x0)}
            height={Math.max(1, y1 - y0)}
            rx={look.corners / size}
          />
        </clipPath>
      </defs>
      <g style={{isolation: 'isolate'}}>
        <rect width="1920" height="1080" fill="#000" />
        {clip.under != null && <use href={\`#shot-\${clip.under}\`} width="1920" height="1080" />}
        {look.isOn && isCropping && (
          <g transform={matrix} opacity="0.28">
            {image}
          </g>
        )}
        {look.isOn && (
          <g transform={matrix} opacity={look.opacity / 100} style={{mixBlendMode: look.blend}}>
            <g clipPath="url(#ci-crop)">{image}</g>
          </g>
        )}
      </g>
      {hasGuides && (
        <g fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth={k}>
          <rect x="96" y="54" width="1728" height="972" />
          <rect x="192" y="108" width="1536" height="864" strokeDasharray={\`\${6 * k} \${5 * k}\`} />
          <path d="M640 0V1080M1280 0V1080M0 360H1920M0 720H1920" strokeOpacity="0.3" />
        </g>
      )}
      {guide.x && <path d="M960 0V1080" stroke="#ffd34d" strokeWidth={1.5 * k} />}
      {guide.y && <path d="M0 540H1920" stroke="#ffd34d" strokeWidth={1.5 * k} />}
      {look.isOn && !isIdle && (
        <>
          <path
            d={outline}
            fill="#fff"
            fillOpacity="0"
            onPointerDown={move}
            {...stylex.props(s.grab)}
          />
          <path
            d={outline}
            fill="none"
            stroke="#000"
            strokeOpacity="0.4"
            strokeWidth={3.5 * k}
            pointerEvents="none"
          />
          <path
            d={outline}
            fill="none"
            stroke="#fff"
            strokeWidth={1.6 * k}
            pointerEvents="none"
            strokeDasharray={isCropping ? \`\${7 * k} \${5 * k}\` : undefined}
          />
          {!isCropping && (
            <>
              <path
                d={\`M\${anchor.join(' ')}L\${knob.join(' ')}\`}
                stroke="#fff"
                strokeWidth={1.6 * k}
              />
              <g onPointerDown={rotate} data-handle="turn" {...stylex.props(s.turn)}>
                <circle cx={knob[0]} cy={knob[1]} r={hit} fill="#fff" fillOpacity="0" />
                <circle
                  cx={knob[0]}
                  cy={knob[1]}
                  r={6 * k}
                  fill="#fff"
                  stroke="#4a3fc4"
                  strokeWidth={2 * k}
                />
              </g>
              {corners.map((p, i) => (
                <g
                  key={i}
                  onPointerDown={resize}
                  data-handle={\`corner-\${i}\`}
                  {...stylex.props(i % 2 === 0 ? s.corner : s.cornerAlt)}>
                  <circle cx={p[0]} cy={p[1]} r={hit} fill="#fff" fillOpacity="0" />
                  <rect
                    x={p[0] - 5.5 * k}
                    y={p[1] - 5.5 * k}
                    width={11 * k}
                    height={11 * k}
                    rx={2.5 * k}
                    fill="#fff"
                    stroke="#4a3fc4"
                    strokeWidth={2 * k}
                    transform={\`rotate(\${look.rotation} \${p[0]} \${p[1]})\`}
                  />
                </g>
              ))}
            </>
          )}
          {isCropping &&
            edges.map(([side, p]) => {
              const isUpright = side === 'left' || side === 'right';
              return (
                <g
                  key={side}
                  onPointerDown={trimEdge(side)}
                  data-handle={side}
                  transform={\`rotate(\${look.rotation} \${p[0]} \${p[1]})\`}
                  {...stylex.props(isUpright ? s.sideX : s.sideY)}>
                  <circle cx={p[0]} cy={p[1]} r={hit * 1.3} fill="#fff" fillOpacity="0" />
                  <rect
                    x={p[0] - (isUpright ? 3.5 : 15) * k}
                    y={p[1] - (isUpright ? 15 : 3.5) * k}
                    width={(isUpright ? 7 : 30) * k}
                    height={(isUpright ? 30 : 7) * k}
                    rx={3.5 * k}
                    fill="#fff"
                    stroke="#4a3fc4"
                    strokeWidth={1.6 * k}
                  />
                </g>
              );
            })}
        </>
      )}
    </svg>
  );
}

// ============= BENCH =============

function TrimBench({
  clip,
  look,
  onStart,
  onChange,
}: {
  clip: Clip;
  look: Look;
  onStart: () => void;
  onChange: Change;
}) {
  const body = useRef<HTMLDivElement>(null);
  const grip = (side: 'start' | 'end') => (e: ReactPointerEvent) => {
    onStart();
    follow(e, ev => {
      const b = body.current?.getBoundingClientRect();
      if (b == null) return;
      const at = (ev.clientX - b.left - 14) / (b.width - 28);
      onChange(
        side === 'start'
          ? {start: clamp(at, 0, look.end - 0.04)}
          : {end: clamp(at, look.start + 0.04, 1)},
      );
    });
  };
  const nudge = (side: 'start' | 'end') => (e: {key: string; preventDefault: () => void}) => {
    const d = e.key === 'ArrowLeft' ? -0.01 : e.key === 'ArrowRight' ? 0.01 : 0;
    if (d === 0) return;
    e.preventDefault();
    onStart();
    onChange(
      side === 'start'
        ? {start: clamp(look.start + d, 0, look.end - 0.04)}
        : {end: clamp(look.end + d, look.start + 0.04, 1)},
    );
  };
  const left = \`calc(14px + (100% - 28px) * \${look.start})\`;
  const right = \`calc(14px + (100% - 28px) * \${look.end})\`;
  return (
    <>
      <div {...stylex.props(s.benchHead)}>
        <span {...stylex.props(s.benchTitle)}>Source</span>
        <span {...stylex.props(s.quiet, s.numbers)}>
          {clock(look.start * clip.seconds)} to {clock(look.end * clip.seconds)} of{' '}
          {clock(clip.seconds)}
        </span>
      </div>
      <div ref={body} {...stylex.props(s.benchBody)}>
        <svg
          viewBox="0 0 1280 90"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          {...stylex.props(s.fill)}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <use key={i} href={\`#shot-\${clip.shot}\`} x={i * 160} width="160" height="90" />
          ))}
          <path
            d="M160 0v90M320 0v90M480 0v90M640 0v90M800 0v90M960 0v90M1120 0v90"
            stroke="#0c0f12"
            strokeWidth="2"
          />
        </svg>
        <span {...stylex.props(s.shade)} style={{left: 0, width: left}} />
        <span {...stylex.props(s.shade)} style={{left: right, right: 0}} />
        <span
          {...stylex.props(s.trim)}
          style={{left, width: \`calc((100% - 28px) * \${look.end - look.start})\`}}
        />
        <span
          role="slider"
          tabIndex={0}
          aria-label="Trim start"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(look.start * 100)}
          aria-valuetext={clock(look.start * clip.seconds)}
          onPointerDown={grip('start')}
          onKeyDown={nudge('start')}
          {...stylex.props(s.trimGrip, s.gripStart)}
          style={{left}}
        />
        <span
          role="slider"
          tabIndex={0}
          aria-label="Trim end"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(look.end * 100)}
          aria-valuetext={clock(look.end * clip.seconds)}
          onPointerDown={grip('end')}
          onKeyDown={nudge('end')}
          {...stylex.props(s.trimGrip, s.gripEnd)}
          style={{left: right}}
        />
      </div>
    </>
  );
}

/** Even slices of the source on top, where they land in the cut below. */
function TimeMapBench({clip, look}: {clip: Clip; look: Look}) {
  const n = 28;
  const map = timeMap(look.curve, n);
  const used = clip.seconds * (look.end - look.start);
  const out = lengthOf(clip, look);
  const widest = Math.max(1, map[n]);
  const bands = Array.from({length: n}, (_, i) => {
    const speed = speedAt(look.curve, (i + 0.5) / n);
    const a = (i / n / widest) * 1000;
    const b = ((i + 1) / n / widest) * 1000;
    const c = (map[i] / widest) * 1000;
    const d = (map[i + 1] / widest) * 1000;
    const amount = clamp(Math.abs(Math.log2(speed / 100)) / 1.7, 0, 1);
    const color = speed >= 100 ? '#ff9d5c' : '#7db4ff';
    return {i, a, b, c, d, color, fill: 0.16 + amount * 0.6};
  });
  return (
    <>
      <div {...stylex.props(s.benchHead)}>
        <span {...stylex.props(s.benchTitle)}>Time map</span>
        <span {...stylex.props(s.quiet, s.numbers)}>
          {used.toFixed(1)} s of source plays in {out.toFixed(1)} s
        </span>
      </div>
      <div {...stylex.props(s.benchBody)}>
        <svg
          viewBox="-12 0 1024 100"
          preserveAspectRatio="none"
          role="img"
          aria-label={\`Source slices mapped to the cut\${look.isReversed ? ', reversed' : ''}\`}
          {...stylex.props(s.fill)}>
          {bands.map(b => (
            <g key={b.i} fill={b.color} fillOpacity={b.fill}>
              <path d={\`M\${b.a + 1} 8H\${b.b - 1}V26H\${b.a + 1}Z\`} />
              <path
                d={\`M\${b.a + 1} 28H\${b.b - 1}L\${b.d - 1} 70H\${b.c + 1}Z\`}
                fillOpacity={b.fill * 0.45}
              />
              <path d={\`M\${b.c + 1} 72H\${b.d - 1}V92H\${b.c + 1}Z\`} />
            </g>
          ))}
        </svg>
      </div>
    </>
  );
}

function WaveBench({clip, look}: {clip: Clip; look: Look}) {
  const n = 220;
  const out = lengthOf(clip, look);
  const gain = look.isMuted ? 0 : 10 ** (look.gain / 20);
  let good = '';
  let hot = '';
  for (let i = 0; i < n; i++) {
    const t = (i / n) * out;
    const fade = Math.min(
      look.fadeIn > 0 ? t / look.fadeIn : 1,
      look.fadeOut > 0 ? (out - t) / look.fadeOut : 1,
      1,
    );
    const level = loudness(clip.id, i) * gain * Math.max(0, fade);
    const h = Math.max(0.6, Math.min(1, level) * 45);
    const x = i * 5 + 3;
    const line = \`M\${x} \${(50 - h).toFixed(1)}V\${(50 + h).toFixed(1)}\`;
    if (level > 1) hot += line;
    else good += line;
  }
  return (
    <>
      <div {...stylex.props(s.benchHead)}>
        <span {...stylex.props(s.benchTitle)}>Waveform</span>
        <span {...stylex.props(s.quiet)}>
          {look.isMuted ? 'Muted' : hot === '' ? 'No clipping' : 'Clipping where it is red'}
        </span>
      </div>
      <div {...stylex.props(s.benchBody)}>
        <svg
          viewBox="0 0 1104 100"
          preserveAspectRatio="none"
          role="img"
          aria-label="Waveform"
          {...stylex.props(s.fill)}>
          <path
            d="M0 5H1104M0 95H1104"
            stroke="#ff6b5e"
            strokeOpacity="0.35"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
          <path d={good} stroke="#a59dff" strokeWidth="3" />
          <path d={hot} stroke="#ff6b5e" strokeWidth="3" />
          {look.fadeIn > 0 && (
            <path
              d={\`M0 95L\${(look.fadeIn / out) * 1104} 5\`}
              stroke="#fff"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {look.fadeOut > 0 && (
            <path
              d={\`M\${1104 - (look.fadeOut / out) * 1104} 5L1104 95\`}
              stroke="#fff"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
      </div>
    </>
  );
}

// ============= SETTINGS =============

function GroupBox({
  title,
  extra,
  canReset,
  onReset,
  children,
}: {
  title: string;
  extra?: ReactNode;
  canReset: boolean;
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <section {...stylex.props(s.group)}>
      <div {...stylex.props(s.groupHead)}>
        <span style={{flex: 1}}>{title}</span>
        {extra}
        {canReset && (
          <IconButton
            label={\`Reset \${title.toLowerCase()}\`}
            tooltip={\`Reset \${title.toLowerCase()}\`}
            size="sm"
            variant="ghost"
            icon={<Icon icon={RotateCcwIcon} size="sm" />}
            onClick={onReset}
          />
        )}
      </div>
      <div {...stylex.props(s.fields)}>{children}</div>
    </section>
  );
}

function Range({
  label,
  value,
  min,
  max,
  softMax,
  units,
  onStart,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Where the slider ends when the number may go further. */
  softMax?: number;
  units: string;
  onStart: () => void;
  onChange: (v: number) => void;
}) {
  const top = softMax ?? max;
  return (
    <div {...stylex.props(s.line)} style={{gridTemplateAreas: '"a c b"'}}>
      <div onPointerDownCapture={onStart} style={{gridArea: 'c'}}>
        <Slider
          label={label}
          isLabelHidden
          min={min}
          max={top}
          value={clamp(value, min, top)}
          valueDisplay="none"
          onChange={(v: number) => onChange(v)}
        />
      </div>
      <Scrub
        label={label}
        value={value}
        min={min}
        max={max}
        units={units}
        onStart={onStart}
        onChange={onChange}
      />
    </div>
  );
}

const SPEED_LOW = Math.log(25);
const SPEED_HIGH = Math.log(400);
const speedToY = (v: number) => 1 - (Math.log(v) - SPEED_LOW) / (SPEED_HIGH - SPEED_LOW);

function CurveEditor({
  look,
  onStart,
  onChange,
}: {
  look: Look;
  onStart: () => void;
  onChange: Change;
}) {
  const box = useRef<HTMLDivElement>(null);
  const line = Array.from(
    {length: 81},
    (_, i) =>
      \`\${i === 0 ? 'M' : 'L'}\${(i / 80) * 100} \${(speedToY(speedAt(look.curve, i / 80)) * 100).toFixed(2)}\`,
  ).join('');
  const set = (i: number, patch: Partial<SpeedPoint>) =>
    onChange({curve: look.curve.map((p, n) => (n === i ? {...p, ...patch} : p))});
  const drag = (i: number) => (e: ReactPointerEvent) => {
    onStart();
    follow(e, ev => {
      const b = box.current?.getBoundingClientRect();
      if (b == null) return;
      const y = clamp((ev.clientY - b.top) / b.height, 0.02, 0.98);
      const raw = Math.exp(SPEED_LOW + (1 - y) * (SPEED_HIGH - SPEED_LOW));
      const speed = Math.abs(raw - 100) < 7 ? 100 : clamp(Math.round(raw / 5) * 5, 25, 400);
      const isEnd = i === 0 || i === look.curve.length - 1;
      const at = isEnd
        ? look.curve[i].at
        : clamp(
            (ev.clientX - b.left) / b.width,
            look.curve[i - 1].at + 0.06,
            look.curve[i + 1].at - 0.06,
          );
      set(i, {speed, at});
    });
  };
  return (
    <div ref={box} {...stylex.props(s.curveBox)}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        {...stylex.props(s.fill)}>
        {[50, 100, 200].map(v => (
          <path
            key={v}
            d={\`M0 \${speedToY(v) * 100}H100\`}
            stroke="#fff"
            strokeOpacity={v === 100 ? 0.35 : 0.13}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={\`\${line}L100 50L0 50Z\`} fill="#aaa3ff" fillOpacity="0.2" />
        <path
          d={line}
          fill="none"
          stroke="#c4bfff"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {[50, 100, 200].map(v => (
        <span key={v} {...stylex.props(s.curveText)} style={{top: \`\${speedToY(v) * 100}%\`}}>
          {v}%
        </span>
      ))}
      {look.curve.map((p, i) => (
        <span
          key={i}
          role="slider"
          tabIndex={0}
          aria-label={\`Speed point \${i + 1}\`}
          aria-valuemin={25}
          aria-valuemax={400}
          aria-valuenow={p.speed}
          aria-valuetext={\`\${p.speed}% speed\`}
          onPointerDown={drag(i)}
          onKeyDown={e => {
            const d = {ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5}[e.key];
            if (d == null) return;
            e.preventDefault();
            onStart();
            set(i, {speed: clamp(p.speed + d, 25, 400)});
          }}
          {...stylex.props(s.curveDot)}
          style={{left: \`calc(15px + (100% - 30px) * \${p.at})\`, top: \`\${speedToY(p.speed) * 100}%\`}}
        />
      ))}
    </div>
  );
}

// ============= PAGE =============

type TabId = 'video' | 'speed' | 'audio';

export default function VideoEditorClipInspectorPage() {
  const [looks, setLooks] = useState(START);
  const [past, setPast] = useState<Array<typeof START>>([]);
  const [future, setFuture] = useState<Array<typeof START>>([]);
  const [clipId, setClipId] = useState('inset');
  const [tab, setTab] = useState<TabId>('video');
  const [isCropping, setIsCropping] = useState(false);
  const [hasGuides, setHasGuides] = useState(false);
  const [copied, setCopied] = useState<{from: string; look: Look} | null>(null);
  const isPhone = useMediaQuery('(max-width: 859px)');

  const clip = CLIPS.find(c => c.id === clipId) ?? CLIPS[0];
  const look = looks[clip.id];

  const latest = useRef(looks);
  latest.current = looks;
  const mark = useCallback(() => {
    const now = latest.current;
    setPast(p => (p[p.length - 1] === now ? p : [...p.slice(-80), now]));
    setFuture([]);
  }, []);
  const change: Change = patch =>
    setLooks(all => ({...all, [clip.id]: {...all[clip.id], ...patch}}));
  const undo = () => {
    const at = past.length - (past[past.length - 1] === looks ? 2 : 1);
    if (past[at] == null) return;
    setPast(past.slice(0, at));
    setFuture([looks, ...future]);
    setLooks(past[at]);
  };
  const redo = () => {
    if (future[0] == null) return;
    setFuture(future.slice(1));
    setPast([...past, looks]);
    setLooks(future[0]);
  };
  const reset = (group: Group) => {
    mark();
    change(Object.fromEntries(FIELDS[group].map(k => [k, PLAIN[k]])) as Partial<Look>);
  };
  const paste = () => {
    if (copied == null) return;
    mark();
    // Trim belongs to the shot, so it stays put.
    change({...copied.look, start: look.start, end: look.end});
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && (e.target as HTMLElement).closest('input') == null) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
      if (e.shiftKey && key === 'c') {
        e.preventDefault();
        setCopied({from: clip.name, look});
      }
      if (e.shiftKey && key === 'v') {
        e.preventDefault();
        paste();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const field = (
    key: 'x' | 'y' | 'left' | 'right' | 'top' | 'bottom',
    label: string,
    min: number,
    max: number,
    units: string,
  ) => (
    <div {...stylex.props(s.cell, key.length > 1 && s.cellWide)}>
      <Scrub
        label={label}
        value={look[key]}
        min={min}
        max={max}
        units={units}
        onStart={mark}
        onChange={v => change({[key]: v} as Partial<Look>)}
      />
    </div>
  );

  const video = (
    <>
      <GroupBox
        title="Transform"
        canReset={isChanged(look, 'transform')}
        onReset={() => reset('transform')}
        extra={
          <ToggleButton
            label="Mirror"
            tooltip="Mirror left to right"
            size="sm"
            isIconOnly
            icon={<Icon icon={FlipHorizontalIcon} size="sm" />}
            isPressed={look.isFlipped}
            onPressedChange={v => {
              mark();
              change({isFlipped: v});
            }}
          />
        }>
        <div {...stylex.props(s.pair)}>
          {field('x', 'X', -1920, 1920, 'px')}
          {field('y', 'Y', -1080, 1080, 'px')}
        </div>
        <Range
          label="Scale"
          value={look.scale}
          min={5}
          max={400}
          softMax={200}
          units="%"
          onStart={mark}
          onChange={v => change({scale: v})}
        />
        <Range
          label="Rotation"
          value={look.rotation}
          min={-180}
          max={180}
          units="°"
          onStart={mark}
          onChange={v => change({rotation: v})}
        />
      </GroupBox>
      <GroupBox
        title="Crop"
        canReset={isChanged(look, 'crop')}
        onReset={() => reset('crop')}
        extra={
          <ToggleButton
            label="Crop in frame"
            tooltip="Drag the edges in the frame"
            size="sm"
            isIconOnly
            icon={<Icon icon={CropIcon} size="sm" />}
            isPressed={isCropping}
            onPressedChange={setIsCropping}
          />
        }>
        <div {...stylex.props(s.pair)}>
          {field('left', 'Left', 0, 92 - look.right, '%')}
          {field('right', 'Right', 0, 92 - look.left, '%')}
          {field('top', 'Top', 0, 92 - look.bottom, '%')}
          {field('bottom', 'Bottom', 0, 92 - look.top, '%')}
        </div>
        <Range
          label="Corners"
          value={look.corners}
          min={0}
          max={200}
          units="px"
          onStart={mark}
          onChange={v => change({corners: v})}
        />
      </GroupBox>
      <GroupBox title="Blend" canReset={isChanged(look, 'blend')} onReset={() => reset('blend')}>
        <Range
          label="Opacity"
          value={look.opacity}
          min={0}
          max={100}
          units="%"
          onStart={mark}
          onChange={v => change({opacity: v})}
        />
        <Selector
          label="Mode"
          value={look.blend}
          options={BLENDS}
          isDisabled={clip.under == null}
          disabledMessage="Nothing on the track below to blend with"
          onChange={v => {
            mark();
            change({blend: v as Blend});
          }}
        />
      </GroupBox>
      <section {...stylex.props(s.group)}>
        <dl {...stylex.props(s.facts)}>
          <dt {...stylex.props(s.factKey)}>File</dt>
          <dd {...stylex.props(s.factValue)}>{clip.file}</dd>
          <dt {...stylex.props(s.factKey)}>Camera</dt>
          <dd {...stylex.props(s.factValue)}>{clip.camera}</dd>
          <dt {...stylex.props(s.factKey)}>Format</dt>
          <dd {...stylex.props(s.factValue)}>ProRes 422 HQ, 3840 × 2160</dd>
        </dl>
      </section>
    </>
  );

  const speed = (
    <>
      <GroupBox title="Speed" canReset={isChanged(look, 'speed')} onReset={() => reset('speed')}>
        <div {...stylex.props(s.presets)}>
          {PRESETS.map(p => {
            const isOn = JSON.stringify(p.curve) === JSON.stringify(look.curve);
            const line = Array.from(
              {length: 25},
              (_, i) =>
                \`\${i === 0 ? 'M' : 'L'}\${4 + (i / 24) * 48} \${(4 + speedToY(speedAt(p.curve, i / 24)) * 20).toFixed(1)}\`,
            ).join('');
            return (
              <button
                key={p.name}
                type="button"
                aria-pressed={isOn}
                onClick={() => {
                  mark();
                  change({curve: p.curve});
                }}
                {...stylex.props(s.preset, isOn && s.presetOn)}>
                <svg viewBox="0 0 56 28" width="56" height="28" aria-hidden="true">
                  <path
                    d={line}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                <span style={{display: 'block'}}>{p.name}</span>
              </button>
            );
          })}
        </div>
        <CurveEditor look={look} onStart={mark} onChange={change} />
        <Switch
          label="Play backwards"
          labelPosition="start"
          labelSpacing="spread"
          value={look.isReversed}
          onChange={v => {
            mark();
            change({isReversed: v});
          }}
        />
      </GroupBox>
      <section {...stylex.props(s.group)}>
        <Selector
          label="Slow motion frames"
          value={look.frames}
          options={[
            {value: 'nearest', label: 'Repeat frames'},
            {value: 'blend', label: 'Blend frames'},
            {value: 'optical', label: 'Draw new frames'},
          ]}
          onChange={v => {
            mark();
            change({frames: v});
          }}
        />
      </section>
    </>
  );

  const longest = Math.min(6, Math.floor(lengthOf(clip, look) / 2));
  const audio = clip.hasSound ? (
    <>
      <GroupBox title="Level" canReset={isChanged(look, 'sound')} onReset={() => reset('sound')}>
        <Range
          label="Gain"
          value={look.gain}
          min={-40}
          max={24}
          units="dB"
          onStart={mark}
          onChange={v => change({gain: v})}
        />
        <Range
          label="Fade in"
          value={look.fadeIn}
          min={0}
          max={longest}
          units="s"
          onStart={mark}
          onChange={v => change({fadeIn: v})}
        />
        <Range
          label="Fade out"
          value={look.fadeOut}
          min={0}
          max={longest}
          units="s"
          onStart={mark}
          onChange={v => change({fadeOut: v})}
        />
        <Switch
          label="Mute"
          labelPosition="start"
          labelSpacing="spread"
          value={look.isMuted}
          onChange={v => {
            mark();
            change({isMuted: v});
          }}
        />
      </GroupBox>
      <GroupBox title="Outputs" canReset={false} onReset={() => reset('sound')}>
        <Selector
          label="Microphone 1"
          value={look.leftOut}
          options={OUTPUTS}
          onChange={v => change({leftOut: v})}
        />
        <Selector
          label="Microphone 2"
          value={look.rightOut}
          options={OUTPUTS}
          onChange={v => change({rightOut: v})}
        />
      </GroupBox>
    </>
  ) : (
    <div style={{paddingBlock: 40, paddingInline: 16}}>
      <EmptyState
        isCompact
        icon={<Icon icon={VolumeXIcon} size="lg" />}
        title="No sound in this clip"
        description="The camera recorded picture only."
      />
    </div>
  );

  const canUndo = past.some(p => p !== looks);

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
            <span {...stylex.props(s.quiet, s.wide)}>Reel 2, picture</span>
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
            <Button
              label="Copy settings"
              variant="secondary"
              isIconOnly={isPhone}
              icon={<Icon icon={CopyIcon} size="sm" />}
              onClick={() => setCopied({from: clip.name, look})}
            />
            <Button
              label={copied == null || isPhone ? 'Paste settings' : \`Paste from \${copied.from}\`}
              variant="secondary"
              isIconOnly={isPhone}
              icon={<Icon icon={ClipboardPasteIcon} size="sm" />}
              isDisabled={copied == null}
              onClick={paste}
            />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.frame)}>
            <nav aria-label="Clips" {...stylex.props(s.list)}>
              {CLIPS.map((c, i) => {
                const l = looks[c.id];
                const isFirst = CLIPS[i - 1]?.track !== c.track;
                return (
                  <div key={c.id} style={{display: 'contents'}}>
                    {isFirst && (
                      <div {...stylex.props(s.track)}>
                        {c.track === 'V2' ? 'On top' : 'Main track'}
                      </div>
                    )}
                    <button
                      type="button"
                      aria-current={c.id === clip.id}
                      aria-label={c.name}
                      onClick={() => setClipId(c.id)}
                      {...stylex.props(s.clip, c.id === clip.id && s.clipOn)}>
                      <span {...stylex.props(s.clipArt, !l.isOn && s.clipOff)}>
                        <Still shot={c.shot} />
                        {isTouched(l) && <span {...stylex.props(s.touched, s.touchedOnArt)} />}
                      </span>
                      <span {...stylex.props(s.clipText)}>
                        <span {...stylex.props(s.cut)}>{c.name}</span>
                        <span {...stylex.props(s.quiet, s.numbers)}>
                          {l.isOn ? clock(lengthOf(c, l)) : 'Off'}
                        </span>
                      </span>
                      {isTouched(l) && !isPhone && (
                        <span title="Changed" {...stylex.props(s.touched)} />
                      )}
                    </button>
                  </div>
                );
              })}
            </nav>
            <section aria-label="Monitor" {...stylex.props(s.center)}>
              <div {...stylex.props(s.centerBar)}>
                <span {...stylex.props(s.quiet, s.numbers)}>
                  {look.x}, {look.y} at {round(look.scale, 1)}%
                </span>
                <span {...stylex.props(s.gap)} />
                <ToggleButton
                  label="Guides"
                  tooltip="Title safe and thirds"
                  size="sm"
                  icon={<Icon icon={GridIcon} size="sm" />}
                  isPressed={hasGuides}
                  onPressedChange={setHasGuides}
                />
                <ToggleButton
                  label="Crop"
                  tooltip="Drag the edges to crop"
                  size="sm"
                  icon={<Icon icon={CropIcon} size="sm" />}
                  isPressed={isCropping}
                  onPressedChange={v => {
                    setIsCropping(v);
                    if (v) setTab('video');
                  }}
                />
              </div>
              <div {...stylex.props(s.stage)}>
                <Monitor
                  clip={clip}
                  look={look}
                  isCropping={isCropping && tab === 'video'}
                  hasGuides={hasGuides}
                  isIdle={tab !== 'video'}
                  onStart={mark}
                  onChange={change}
                />
              </div>
              <div {...stylex.props(s.bench)}>
                {tab === 'video' && (
                  <TrimBench clip={clip} look={look} onStart={mark} onChange={change} />
                )}
                {tab === 'speed' && <TimeMapBench clip={clip} look={look} />}
                {tab === 'audio' &&
                  (clip.hasSound ? (
                    <WaveBench clip={clip} look={look} />
                  ) : (
                    <TrimBench clip={clip} look={look} onStart={mark} onChange={change} />
                  ))}
              </div>
            </section>
            <aside aria-label="Settings" {...stylex.props(s.side)}>
              <div {...stylex.props(s.sideHead)}>
                <Heading
                  level={2}
                  style={{fontSize: 15, lineHeight: '20px'}}
                  {...stylex.props(s.sideName, s.cut)}>
                  {clip.name}
                </Heading>
                <Switch
                  label="Show clip"
                  isLabelHidden
                  value={look.isOn}
                  onChange={v => {
                    mark();
                    change({isOn: v});
                  }}
                />
              </div>
              <div {...stylex.props(s.tabs)}>
                <TabList
                  value={tab}
                  onChange={v => setTab(v as TabId)}
                  layout="fill"
                  hasDivider
                  aria-label="Settings">
                  <Tab value="video" label="Video" />
                  <Tab value="speed" label="Speed" />
                  <Tab value="audio" label="Audio" />
                </TabList>
              </div>
              <div {...stylex.props(s.sideBody)}>
                {tab === 'video' && video}
                {tab === 'speed' && speed}
                {tab === 'audio' && audio}
              </div>
            </aside>
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};