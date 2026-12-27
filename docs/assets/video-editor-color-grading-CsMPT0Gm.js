var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Color Grading Suite: grade the five shots of a documentary reel.
 *
 * Frame: LayoutHeader 52 (reel, progress, undo, compare, Mark graded) |
 * LayoutContent split into a work column and a 372px scopes column. The work
 * column stacks looks + viewer, the 92px clip strip, and the 284px dock with
 * the Lift, Gamma and Gain wheels beside the trims.
 *
 * One Grade object drives everything. The viewer runs it as an SVG filter.
 * The scopes rasterize the same shot once, run the same math per pixel, and
 * plot what comes out, so the traces are measured, not drawn.
 *
 * Keyboard: B bypasses, W toggles the wipe, [ and ] change clip,
 * Cmd or Ctrl + Z undoes. Wheels and wipe take arrow keys.
 *
 * Responsive contract:
 * - >=1240px: looks, viewer, scopes, clips and dock all visible.
 * - 900 to 1239px: looks column drops into the Looks tab of the dock.
 * - <900px: viewer and clips on top, then one tool at a time
 *   (Wheels, Trims, Looks, Scopes) with one wheel on screen.
 *
 * Color policy: viewer and scopes are picture instruments and stay dark in
 * both schemes. Everything else is Astryx tokens.
 *
 * Fixture policy: fixed shots and fixed starting grades. No clocks, no network.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  CopyIcon,
  EyeOffIcon,
  PlusIcon,
  Redo2Icon,
  RotateCcwIcon,
  SplitSquareHorizontalIcon,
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

interface Shot {
  id: ShotId;
  number: string;
  name: string;
  timecode: string;
  frames: number;
}

const SHOTS: Shot[] = [
  {
    id: 'lighthouse',
    number: '01',
    name: 'Lighthouse, last light',
    timecode: '01:00:04:12',
    frames: 142,
  },
  {
    id: 'wheelhouse',
    number: '02',
    name: 'Anders at the wheel',
    timecode: '01:00:10:10',
    frames: 311,
  },
  {id: 'buoys', number: '03', name: 'Buoy wall', timecode: '01:00:23:09', frames: 96},
  {id: 'fog', number: '04', name: 'Fog on the moorings', timecode: '01:00:27:09', frames: 188},
  {id: 'rope', number: '05', name: 'Mooring line', timecode: '01:00:35:05', frames: 74},
];

// ============= GRADE MATH =============

type Vec3 = [number, number, number];
type WheelId = 'lift' | 'gamma' | 'gain';
type LookId = 'none' | 'tidewater' | 'saltprint' | 'lantern' | 'nightwatch' | 'silver';

interface Puck {
  x: number;
  y: number;
  /** Master level for the wheel, -1 to 1. */
  m: number;
}

interface Grade {
  lift: Puck;
  gamma: Puck;
  gain: Puck;
  temp: number;
  tint: number;
  contrast: number;
  pivot: number;
  saturation: number;
  look: LookId;
  mix: number;
}

interface Look {
  name: string;
  note: string;
  matrix: number[];
  curves: [number[], number[], number[]];
}

const EVEN = [0, 0.25, 0.5, 0.75, 1];
const LOOKS: Record<LookId, Look> = {
  none: {
    name: 'No look',
    note: 'Your grade only',
    matrix: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    curves: [EVEN, EVEN, EVEN],
  },
  tidewater: {
    name: 'Tidewater',
    note: 'Teal shadows, warm skin',
    matrix: [1.08, -0.04, -0.04, -0.02, 1.02, 0, -0.06, 0.06, 1],
    curves: [
      [0, 0.19, 0.51, 0.81, 1],
      [0.02, 0.25, 0.51, 0.76, 0.98],
      [0.07, 0.32, 0.51, 0.69, 0.9],
    ],
  },
  saltprint: {
    name: 'Saltprint',
    note: 'Faded, lifted blacks',
    matrix: [0.78, 0.17, 0.05, 0.11, 0.82, 0.07, 0.11, 0.21, 0.68],
    curves: [
      [0.09, 0.31, 0.55, 0.77, 0.95],
      [0.085, 0.3, 0.54, 0.75, 0.93],
      [0.1, 0.3, 0.51, 0.7, 0.86],
    ],
  },
  lantern: {
    name: 'Lantern',
    note: 'Amber, low blue',
    matrix: [1.06, 0.03, -0.02, 0.03, 0.97, 0, 0, 0.09, 0.78],
    curves: [
      [0.02, 0.29, 0.57, 0.82, 1],
      [0.01, 0.24, 0.5, 0.75, 0.96],
      [0, 0.17, 0.4, 0.62, 0.84],
    ],
  },
  nightwatch: {
    name: 'Nightwatch',
    note: 'Day for night',
    matrix: [0.6, 0.21, 0.09, 0.09, 0.72, 0.13, 0.09, 0.21, 0.82],
    curves: [
      [0, 0.1, 0.28, 0.5, 0.74],
      [0.005, 0.14, 0.35, 0.59, 0.84],
      [0.035, 0.23, 0.49, 0.74, 0.97],
    ],
  },
  silver: {
    name: 'Silver gull',
    note: 'Black and white',
    matrix: [0.36, 0.52, 0.12, 0.36, 0.52, 0.12, 0.36, 0.52, 0.12],
    curves: [
      [0, 0.19, 0.5, 0.82, 1],
      [0, 0.19, 0.5, 0.82, 1],
      [0, 0.19, 0.5, 0.82, 1],
    ],
  },
};
const LOOK_IDS: LookId[] = ['none', 'tidewater', 'saltprint', 'lantern', 'nightwatch', 'silver'];

/** Where red, green and blue sit on the wheel, counter-clockwise from 3 o'clock. */
const HUE_AT: Vec3 = [105, 225, 345];
const LUMA: Vec3 = [0.2126, 0.7152, 0.0722];
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

const FLAT: Grade = {
  lift: {x: 0, y: 0, m: 0},
  gamma: {x: 0, y: 0, m: 0},
  gain: {x: 0, y: 0, m: 0},
  temp: 0,
  tint: 0,
  contrast: 1,
  pivot: 0.435,
  saturation: 1,
  look: 'none',
  mix: 0.7,
};

/** A puck's push on one channel: full toward its hue, negative away from it. */
function push(p: Puck, channel: number): number {
  const a = (HUE_AT[channel] * Math.PI) / 180;
  return p.x * Math.cos(a) + p.y * Math.sin(a);
}

function wheelRgb(id: WheelId, p: Puck): Vec3 {
  const scale = {lift: 0.16, gamma: 0.4, gain: 0.42}[id];
  const master = {lift: 0.2, gamma: 0.6, gain: 0.7}[id];
  const base = id === 'lift' ? 0 : 1;
  return [0, 1, 2].map(c => base + push(p, c) * scale + p.m * master) as Vec3;
}

interface Program {
  slope: Vec3;
  offset: Vec3;
  exponent: Vec3;
  contrast: number;
  pivot: number;
  matrix: number[];
  curves: [number[], number[], number[]];
}

function compile(g: Grade): Program {
  const lift = wheelRgb('lift', g.lift);
  const gamma = wheelRgb('gamma', g.gamma);
  const gain = wheelRgb('gain', g.gain);
  const balance: Vec3 = [
    1 + g.temp * 0.2 + g.tint * 0.06,
    1 - g.tint * 0.13,
    1 - g.temp * 0.24 + g.tint * 0.06,
  ];
  const mix = g.look === 'none' ? 0 : g.mix;
  const look = LOOKS[g.look];
  const sat = [0, 1, 2].flatMap(r =>
    LUMA.map((l, c) => l * (1 - g.saturation) + (r === c ? g.saturation : 0)),
  );
  const lk = look.matrix.map((v, i) => v * mix + (i % 4 === 0 ? 1 - mix : 0));
  const matrix = [0, 1, 2].flatMap(r =>
    [0, 1, 2].map(
      c => lk[r * 3] * sat[c] + lk[r * 3 + 1] * sat[3 + c] + lk[r * 3 + 2] * sat[6 + c],
    ),
  );
  return {
    slope: gain.map((v, c) => v * balance[c] * (1 - lift[c])) as Vec3,
    offset: lift,
    exponent: gamma.map(v => 1 / Math.max(0.2, v)) as Vec3,
    contrast: g.contrast,
    pivot: g.pivot,
    matrix,
    curves: look.curves.map(t =>
      t.map((v, i) => v * mix + EVEN[i] * (1 - mix)),
    ) as Program['curves'],
  };
}

function tableAt(t: number[], v: number): number {
  const k = v * 4;
  const i = Math.min(3, Math.floor(k));
  return t[i] + (t[i + 1] - t[i]) * (k - i);
}

/** The same operations as GradeFilter, in the same order, for the scopes. */
function runPixels(source: Uint8ClampedArray, p: Program): Uint8ClampedArray {
  const out = new Uint8ClampedArray(source.length);
  const lut = [0, 1, 2].map(c => {
    const t = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const lin = clamp((i / 255) * p.slope[c] + p.offset[c]);
      t[i] = clamp((Math.pow(lin, p.exponent[c]) - p.pivot) * p.contrast + p.pivot);
    }
    return t;
  });
  const m = p.matrix;
  for (let i = 0; i < source.length; i += 4) {
    const r = lut[0][source[i]];
    const g = lut[1][source[i + 1]];
    const b = lut[2][source[i + 2]];
    out[i] = 255 * tableAt(p.curves[0], clamp(m[0] * r + m[1] * g + m[2] * b));
    out[i + 1] = 255 * tableAt(p.curves[1], clamp(m[3] * r + m[4] * g + m[5] * b));
    out[i + 2] = 255 * tableAt(p.curves[2], clamp(m[6] * r + m[7] * g + m[8] * b));
  }
  return out;
}

function GradeFilter({id, grade}: {id: string; grade: Grade}) {
  const p = compile(grade);
  const m = p.matrix;
  const inter = p.pivot * (1 - p.contrast);
  const f = (v: number) => v.toFixed(4);
  return (
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feComponentTransfer>
        <feFuncR type="linear" slope={f(p.slope[0])} intercept={f(p.offset[0])} />
        <feFuncG type="linear" slope={f(p.slope[1])} intercept={f(p.offset[1])} />
        <feFuncB type="linear" slope={f(p.slope[2])} intercept={f(p.offset[2])} />
      </feComponentTransfer>
      <feComponentTransfer>
        <feFuncR type="gamma" exponent={f(p.exponent[0])} />
        <feFuncG type="gamma" exponent={f(p.exponent[1])} />
        <feFuncB type="gamma" exponent={f(p.exponent[2])} />
      </feComponentTransfer>
      <feComponentTransfer>
        <feFuncR type="linear" slope={f(p.contrast)} intercept={f(inter)} />
        <feFuncG type="linear" slope={f(p.contrast)} intercept={f(inter)} />
        <feFuncB type="linear" slope={f(p.contrast)} intercept={f(inter)} />
      </feComponentTransfer>
      <feColorMatrix
        values={
          [0, 1, 2].map(r => \`\${f(m[r * 3])} \${f(m[r * 3 + 1])} \${f(m[r * 3 + 2])} 0 0\`).join(' ') +
          ' 0 0 0 1 0'
        }
      />
      <feComponentTransfer>
        <feFuncR type="table" tableValues={p.curves[0].map(f).join(' ')} />
        <feFuncG type="table" tableValues={p.curves[1].map(f).join(' ')} />
        <feFuncB type="table" tableValues={p.curves[2].map(f).join(' ')} />
      </feComponentTransfer>
    </filter>
  );
}

// ============= PROJECT STATE =============

interface ShotState {
  versions: Grade[];
  active: number;
  isDone: boolean;
}
type Project = Record<ShotId, ShotState>;

const START: Project = {
  lighthouse: {
    versions: [
      {
        ...FLAT,
        lift: {x: 0.28, y: -0.24, m: 0.03},
        gamma: {x: -0.12, y: 0.13, m: 0.07},
        gain: {x: -0.14, y: 0.16, m: -0.07},
        temp: 0.04,
        contrast: 1.08,
        saturation: 1.1,
        look: 'tidewater',
        mix: 0.55,
      },
      {...FLAT, gamma: {x: 0.1, y: -0.1, m: -0.08}, contrast: 1.12, look: 'nightwatch', mix: 0.6},
    ],
    active: 0,
    isDone: false,
  },
  wheelhouse: {
    versions: [
      {
        ...FLAT,
        lift: {x: 0.1, y: -0.12, m: -0.04},
        gain: {x: -0.08, y: 0.1, m: 0.06},
        contrast: 1.06,
        saturation: 1.05,
      },
    ],
    active: 0,
    isDone: true,
  },
  buoys: {
    versions: [{...FLAT, gamma: {x: -0.06, y: 0.05, m: 0.05}, contrast: 1.1, saturation: 1.18}],
    active: 0,
    isDone: true,
  },
  fog: {
    versions: [{...FLAT, lift: {x: 0.06, y: -0.05, m: -0.12}, contrast: 1.14}],
    active: 0,
    isDone: false,
  },
  rope: {versions: [FLAT], active: 0, isDone: false},
};

const WHEELS: Array<{id: WheelId; name: string; reach: string}> = [
  {id: 'lift', name: 'Lift', reach: 'Shadows'},
  {id: 'gamma', name: 'Gamma', reach: 'Midtones'},
  {id: 'gain', name: 'Gain', reach: 'Highlights'},
];

type TrimKey = 'temp' | 'tint' | 'contrast' | 'pivot' | 'saturation';
const TRIMS: Array<{
  key: TrimKey;
  name: string;
  min: number;
  max: number;
  rest: number;
  paint: string;
  show: (v: number) => string;
}> = [
  {
    key: 'temp',
    name: 'Temperature',
    min: -1,
    max: 1,
    rest: 0,
    paint: 'linear-gradient(90deg,#3f86e8,#8f9aa3 50%,#f0912f)',
    show: v => signed(v * 100),
  },
  {
    key: 'tint',
    name: 'Tint',
    min: -1,
    max: 1,
    rest: 0,
    paint: 'linear-gradient(90deg,#3aa65a,#8f9aa3 50%,#d64fb0)',
    show: v => signed(v * 100),
  },
  {
    key: 'contrast',
    name: 'Contrast',
    min: 0.5,
    max: 1.5,
    rest: 1,
    paint: 'linear-gradient(90deg,#8f9aa3,#5d676f 50%,#20262b)',
    show: v => v.toFixed(2),
  },
  {
    key: 'pivot',
    name: 'Pivot',
    min: 0.2,
    max: 0.7,
    rest: 0.435,
    paint: 'linear-gradient(90deg,#20262b,#c3cad0)',
    show: v => v.toFixed(3),
  },
  {
    key: 'saturation',
    name: 'Saturation',
    min: 0,
    max: 2,
    rest: 1,
    paint: 'linear-gradient(90deg,#8f9aa3,#d9a441 40%,#e0503c 75%,#d42a7a)',
    show: v => String(Math.round(v * 50)),
  },
];

function level(v: number): string {
  const t = Math.abs(v).toFixed(2);
  return v < 0 && t !== '0.00' ? \`\\u2212\${t}\` : t;
}

function signed(v: number): string {
  const r = Math.round(v);
  return r === 0 ? '0' : r > 0 ? \`+\${r}\` : \`\\u2212\${Math.abs(r)}\`;
}

// ============= STYLES =============

const BRAND = {
  '--cg-brand': 'light-dark(#b23c22, #ff9474)',
  '--cg-brand-soft': 'light-dark(#fbe7e0, #43231a)',
  '--cg-well': 'light-dark(#e6ebf1, #15181c)',
  '--cg-face': 'light-dark(#ffffff, #1b1f24)',
  '--cg-cross': 'light-dark(rgba(20,28,38,.16), rgba(255,255,255,.16))',
  '--cg-r': 'light-dark(#c22f27, #ff7b72)',
  '--cg-g': 'light-dark(#1b7a3a, #58d685)',
  '--cg-b': 'light-dark(#2560c4, #7fb0ff)',
} as CSSProperties;

const MID = '@media (max-width: 1239px)';
const NARROW = '@media (max-width: 899px)';
const FOCUS = '2px solid var(--color-accent)';
const RING =
  'conic-gradient(from -15deg, #ff4438, #f04fd8, #4b62ff, #35d3e8, #37d05c, #f2dc3c, #ff4438)';

const s = stylex.create({
  // ---- header ----
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 14},
  mark: {width: 26, height: 26, flexShrink: 0},
  headText: {display: 'flex', alignItems: 'baseline', gap: 10, minWidth: 0},
  quiet: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  wideOnly: {display: {default: 'inline-flex', [NARROW]: 'none'}},
  gap: {flex: 1},
  row: {display: 'flex', alignItems: 'center', gap: 4},

  // ---- frame ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 372px',
      [MID]: 'minmax(0, 1fr) 320px',
      [NARROW]: 'minmax(0, 1fr)',
    },
  },
  work: {
    display: 'grid',
    minWidth: 0,
    minHeight: 0,
    gridTemplateRows: {default: 'minmax(0, 1fr) 96px 288px', [NARROW]: 'auto auto minmax(0, 1fr)'},
  },
  upper: {
    display: 'grid',
    minHeight: 0,
    gridTemplateColumns: {default: '236px minmax(0, 1fr)', [MID]: 'minmax(0, 1fr)'},
  },
  looksColumn: {
    display: {default: 'flex', [MID]: 'none'},
    flexDirection: 'column',
    minHeight: 0,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  panelHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 40,
    flexShrink: 0,
    paddingInline: 14,
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },

  // ---- looks ----
  looks: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      [NARROW]: 'repeat(2, minmax(0, 1fr))',
    },
    gap: '10px 8px',
    paddingInline: 12,
    paddingBlock: '5px 12px',
    overflowY: 'auto',
    minHeight: 0,
    alignContent: 'start',
  },
  look: {
    display: 'block',
    alignSelf: 'start',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 8,
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 3,
  },
  lookArt: {
    display: 'block',
    borderRadius: 7,
    overflow: 'hidden',
    aspectRatio: '16 / 9',
    boxShadow: {
      default: '0 0 0 1px var(--color-border)',
      ':hover': '0 0 0 2px var(--color-border-emphasized)',
    },
  },
  lookOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--cg-brand)'},
  lookName: {
    display: 'block',
    marginBlockStart: 6,
    fontSize: 13,
    lineHeight: '17px',
    fontWeight: 500,
  },
  lookNote: {
    display: 'block',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  mix: {
    marginBlockStart: 'auto',
    paddingBlock: 12,
    paddingInline: 14,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  art: {display: 'block', width: '100%', height: '100%'},

  // ---- viewer ----
  viewer: {
    display: 'grid',
    gridTemplateRows: {default: '40px minmax(0, 1fr)', [NARROW]: '44px auto'},
    minWidth: 0,
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  viewerBar: {display: 'flex', alignItems: 'center', gap: 6, paddingInline: 12, minWidth: 0},
  version: {
    minWidth: 28,
    height: 26,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  versionOn: {backgroundColor: 'var(--cg-brand-soft)', color: 'var(--cg-brand)'},
  stage: {
    containerType: {default: 'size', [NARROW]: 'inline-size'},
    display: 'grid',
    placeItems: 'center',
    minHeight: 0,
    marginInline: {default: 12, [NARROW]: 0},
    borderRadius: {default: 10, [NARROW]: 0},
    backgroundColor: '#08090b',
    overflow: 'hidden',
  },
  picture: {
    position: 'relative',
    width: {default: 'min(100cqw, 177.778cqh)', [NARROW]: '100cqw'},
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    touchAction: 'none',
  },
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
  tagFoot: {insetBlockStart: 'auto', insetBlockEnd: 10, fontVariantNumeric: 'tabular-nums'},
  wipe: {
    position: 'absolute',
    insetBlock: 0,
    width: 44,
    marginInlineStart: -22,
    display: 'grid',
    placeItems: 'center',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: 'none',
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
  wipeFocus: {outline: {default: 'none', ':focus-visible': '3px solid #ffffff'}, outlineOffset: -3},

  // ---- clips ----
  clips: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInline: 12,
    overflowX: 'auto',
    minWidth: 0,
    minHeight: {default: 0, [NARROW]: 84},
    backgroundColor: 'var(--color-background-surface)',
    scrollbarWidth: 'none',
  },
  clip: {
    position: 'relative',
    display: 'block',
    flex: {default: '1 1 0', [NARROW]: '0 0 104px'},
    minWidth: 0,
    maxWidth: 240,
    height: {default: 72, [NARROW]: 60},
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    overflow: 'hidden',
    cursor: 'pointer',
    backgroundColor: '#08090b',
    boxShadow: {
      default: '0 0 0 1px var(--color-border)',
      ':hover': '0 0 0 2px var(--color-border-emphasized)',
    },
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  clipOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--cg-brand)'},
  clipShade: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'end',
    justifyContent: 'space-between',
    padding: 6,
    backgroundImage: 'linear-gradient(180deg, rgba(8,9,11,0) 45%, rgba(8,9,11,.8))',
    color: '#ffffff',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  done: {
    display: 'grid',
    placeItems: 'center',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#35b56a',
    color: '#06210f',
  },

  // ---- dock ----
  dock: {
    display: {default: 'grid', [NARROW]: 'flex'},
    flexDirection: 'column',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 292px', [MID]: 'minmax(0, 1fr) 248px'},
    minWidth: 0,
    minHeight: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
  },
  dockTabs: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: 10,
    paddingInline: 12,
    flexShrink: 0,
  },
  dockScroll: {flex: 1, minHeight: 0, overflowY: 'auto', paddingBlockEnd: 16},
  wheels: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'},
  },
  wheel: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    minWidth: 0,
    paddingInline: 12,
    paddingBlockEnd: 12,
    borderInlineEndWidth: {default: 1, [NARROW]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  wheelHead: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    height: 40,
    gap: 8,
    fontSize: 13,
  },
  wheelName: {fontWeight: 600, color: 'var(--color-text-primary)'},
  face: {
    position: 'relative',
    width: {default: 144, [NARROW]: 200},
    height: {default: 144, [NARROW]: 200},
    borderRadius: '50%',
    touchAction: 'none',
    cursor: 'crosshair',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 3,
    backgroundImage: RING,
  },
  faceInner: {
    position: 'absolute',
    inset: 7,
    borderRadius: '50%',
    backgroundColor: 'var(--cg-face)',
    boxShadow: '0 0 0 2px var(--color-background-body)',
    overflow: 'hidden',
  },
  faceTint: {position: 'absolute', inset: 0, backgroundImage: RING, opacity: 0.4},
  faceFade: {
    position: 'absolute',
    inset: 0,
    backgroundImage: 'radial-gradient(circle, var(--cg-face) 8%, transparent 78%)',
  },
  faceLines: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  puck: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginInlineStart: -8,
    marginBlockStart: -8,
    borderRadius: 8,
    borderWidth: 2.5,
    borderStyle: 'solid',
    borderColor: '#ffffff',
    boxShadow: '0 0 0 1.5px rgba(12,16,22,.75), 0 2px 5px rgba(0,0,0,.4)',
    pointerEvents: 'none',
  },
  jog: {
    position: 'relative',
    width: '100%',
    maxWidth: {default: 196, [NARROW]: 280},
    height: {default: 22, [NARROW]: 36},
    marginBlockStart: 10,
    borderRadius: 6,
    backgroundColor: 'var(--cg-well)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    overflow: 'hidden',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  jogTicks: {
    position: 'absolute',
    inset: 0,
    backgroundImage:
      'repeating-linear-gradient(90deg, var(--color-text-secondary) 0 1px, transparent 1px 8px)',
    opacity: 0.55,
    maskImage: 'linear-gradient(90deg, transparent, #000 40%, #000 60%, transparent)',
  },
  jogMark: {
    position: 'absolute',
    insetBlock: 3,
    insetInlineStart: '50%',
    width: 2,
    marginInlineStart: -1,
    borderRadius: 1,
    backgroundColor: 'var(--cg-brand)',
  },
  rgb: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    width: '100%',
    maxWidth: {default: 212, [NARROW]: 280},
    marginBlockStart: 10,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  rgbKey: {display: 'block', fontWeight: 600},
  r: {color: 'var(--cg-r)'},
  g: {color: 'var(--cg-g)'},
  b: {color: 'var(--cg-b)'},
  yy: {color: 'var(--color-text-secondary)'},

  // ---- trims ----
  trims: {
    display: 'flex',
    flexDirection: 'column',
    paddingInline: 16,
    paddingBlockEnd: 12,
    gap: {default: 8, [NARROW]: 14},
  },
  trimTop: {display: 'flex', justifyContent: 'space-between', fontSize: 13, lineHeight: '18px'},
  trimValue: {fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  trimBox: {
    position: 'relative',
    height: {default: 20, [NARROW]: 32},
    borderRadius: 6,
    outline: {default: 'none', ':focus-within': FOCUS},
    outlineOffset: 1,
  },
  trimTrack: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 'calc(50% - 3px)',
    height: 6,
    borderRadius: 3,
  },
  trimRest: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 6px)',
    width: 1,
    height: 12,
    backgroundColor: 'var(--color-text-secondary)',
  },
  trimThumb: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 8px)',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    boxShadow: '0 0 0 1px rgba(12,16,22,.28), 0 1px 4px rgba(12,16,22,.35)',
    pointerEvents: 'none',
  },
  native: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    margin: 0,
    opacity: 0,
    cursor: 'ew-resize',
  },

  // ---- scopes ----
  scopes: {
    display: {default: 'flex', [NARROW]: 'none'},
    flexDirection: 'column',
    minHeight: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
    paddingBlockEnd: 12,
  },
  scopesStack: {display: 'flex', flexDirection: 'column'},
  scopeGrow: {display: 'flex', flexDirection: 'column', flex: '1 1 0', minHeight: 0},
  scopeSquare: {display: 'flex', flexDirection: 'column', flex: '1.35 1 0', minHeight: 0},
  scopeShort: {display: 'flex', flexDirection: 'column', flex: '0.6 1 0', minHeight: 0},
  scopePhone: {flex: 'none', height: 260},
  screen: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    marginInline: 12,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#08090b',
  },
  trace: {
    position: 'absolute',
    insetInlineStart: 40,
    insetInlineEnd: 6,
    insetBlock: 10,
    width: 'calc(100% - 46px)',
    height: 'calc(100% - 20px)',
  },
  scale: {position: 'absolute', inset: '10px 6px 10px 0'},
  scaleLine: {
    position: 'absolute',
    insetInlineStart: 40,
    insetInlineEnd: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,.13)',
  },
  scaleText: {
    position: 'absolute',
    insetInlineStart: -36,
    width: 30,
    insetBlockStart: -7,
    textAlign: 'end',
    fontSize: 11,
    lineHeight: '14px',
    color: '#a2abb5',
    fontVariantNumeric: 'tabular-nums',
  },
  vectorBox: {
    position: 'absolute',
    inset: 8,
    display: 'grid',
    placeItems: 'center',
    containerType: 'size',
  },
  vectorSquare: {position: 'relative', width: 'min(100cqw, 100cqh)', aspectRatio: '1'},
  fill: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  histo: {
    position: 'absolute',
    inset: '8px 8px 6px',
    width: 'calc(100% - 16px)',
    height: 'calc(100% - 14px)',
  },
});

// ============= SMALL PARTS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#1c1f24" />
      <circle cx="13" cy="10" r="5.5" fill="#ff5a47" style={{mixBlendMode: 'screen'}} />
      <circle cx="9.8" cy="15.6" r="5.5" fill="#35c46a" style={{mixBlendMode: 'screen'}} />
      <circle cx="16.2" cy="15.6" r="5.5" fill="#4b7bff" style={{mixBlendMode: 'screen'}} />
    </svg>
  );
}

function Picture({shot, filterId}: {shot: ShotId; filterId?: string}) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <g filter={filterId == null ? undefined : \`url(#\${filterId})\`}>
        <rect width="640" height="360" fill="#000" />
        <use href={\`#shot-\${shot}\`} width="640" height="360" />
      </g>
    </svg>
  );
}

function ColorWheel({
  id,
  name,
  puck,
  onStart,
  onChange,
}: {
  id: WheelId;
  name: string;
  puck: Puck;
  onStart: () => void;
  onChange: (p: Puck) => void;
}) {
  const place = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const r = box.width / 2 - 14;
    let x = (e.clientX - box.left - box.width / 2) / r;
    let y = -(e.clientY - box.top - box.height / 2) / r;
    const d = Math.hypot(x, y);
    if (d > 1) {
      x /= d;
      y /= d;
    }
    onChange({...puck, x, y});
  };
  const onKey = (e: ReactKeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const move: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const d = move[e.key];
    if (d == null) return;
    e.preventDefault();
    onStart();
    const x = puck.x + d[0];
    const y = puck.y + d[1];
    const len = Math.max(1, Math.hypot(x, y));
    onChange({...puck, x: x / len, y: y / len});
  };
  const amount = Math.round(Math.hypot(puck.x, puck.y) * 100);
  const angle = Math.round(((Math.atan2(puck.y, puck.x) * 180) / Math.PI + 360) % 360);
  const px = 50 + puck.x * 40;
  const py = 50 - puck.y * 40;
  const far = Math.hypot(puck.x, puck.y) * 40;
  const reach = far > 11 ? (far - 6) / far : 0;
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={\`\${name} color balance\`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={amount}
      aria-valuetext={amount === 0 ? 'Neutral' : \`\${amount}% toward \${angle} degrees\`}
      data-wheel={id}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onStart();
        place(e);
      }}
      onPointerMove={e => {
        if (e.buttons === 1) place(e);
      }}
      onDoubleClick={() => onChange({...puck, x: 0, y: 0})}
      onKeyDown={onKey}
      {...stylex.props(s.face)}>
      <span {...stylex.props(s.faceInner)}>
        <span {...stylex.props(s.faceTint)} />
        <span {...stylex.props(s.faceFade)} />
      </span>
      <svg viewBox="0 0 100 100" aria-hidden="true" {...stylex.props(s.faceLines)}>
        <path d="M50 8v84M8 50h84" stroke="var(--cg-cross)" strokeWidth="0.7" />
        <circle cx="50" cy="50" r="20" fill="none" stroke="var(--cg-cross)" strokeWidth="0.7" />
        {reach > 0 && (
          <path
            d={\`M50 50L\${50 + (px - 50) * reach} \${50 + (py - 50) * reach}\`}
            stroke="var(--color-text-primary)"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        )}
      </svg>
      <span {...stylex.props(s.puck)} style={{left: \`\${px}%\`, top: \`\${py}%\`}} />
    </div>
  );
}

function JogWheel({
  name,
  value,
  onStart,
  onChange,
}: {
  name: string;
  value: number;
  onStart: () => void;
  onChange: (v: number) => void;
}) {
  const from = useRef({x: 0, v: 0});
  const onKey = (e: ReactKeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const d =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown'
        ? -step
        : e.key === 'ArrowRight' || e.key === 'ArrowUp'
          ? step
          : 0;
    if (d === 0) return;
    e.preventDefault();
    onStart();
    onChange(clamp(value + d, -1, 1));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={\`\${name} level\`}
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = {x: e.clientX, v: value};
        onStart();
      }}
      onPointerMove={e => {
        if (e.buttons === 1)
          onChange(clamp(from.current.v + (e.clientX - from.current.x) / 260, -1, 1));
      }}
      onDoubleClick={() => onChange(0)}
      onKeyDown={onKey}
      {...stylex.props(s.jog)}>
      <span {...stylex.props(s.jogTicks)} style={{backgroundPositionX: \`\${value * 260}px\`}} />
      <span {...stylex.props(s.jogMark)} />
    </div>
  );
}

function Trims({
  grade,
  onStart,
  onChange,
}: {
  grade: Grade;
  onStart: () => void;
  onChange: (patch: Partial<Grade>) => void;
}) {
  return (
    <div {...stylex.props(s.trims)}>
      {TRIMS.map(t => {
        const at = (grade[t.key] - t.min) / (t.max - t.min);
        const rest = (t.rest - t.min) / (t.max - t.min);
        return (
          <div key={t.key}>
            <div {...stylex.props(s.trimTop)}>
              <span>{t.name}</span>
              <span {...stylex.props(s.trimValue)}>{t.show(grade[t.key])}</span>
            </div>
            <div {...stylex.props(s.trimBox)}>
              <span {...stylex.props(s.trimTrack)} style={{backgroundImage: t.paint}} />
              <span
                {...stylex.props(s.trimRest)}
                style={{left: \`calc(8px + (100% - 16px) * \${rest})\`}}
              />
              <span {...stylex.props(s.trimThumb)} style={{left: \`calc((100% - 16px) * \${at})\`}} />
              <input
                type="range"
                aria-label={t.name}
                aria-valuetext={t.show(grade[t.key])}
                min={t.min}
                max={t.max}
                step={0.005}
                value={grade[t.key]}
                onPointerDown={onStart}
                onKeyDown={e => {
                  if (e.key.startsWith('Arrow') || e.key.startsWith('Page')) onStart();
                }}
                onChange={e => onChange({[t.key]: Number(e.target.value)} as Partial<Grade>)}
                onDoubleClick={() => onChange({[t.key]: t.rest} as Partial<Grade>)}
                {...stylex.props(s.native)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============= SCOPES =============

const SW = 240;
const SH = 135;

/** Draws a footage symbol to a small canvas once and keeps its pixels. */
function useShotPixels(shot: ShotId): Uint8ClampedArray | null {
  const cache = useRef(new Map<ShotId, Uint8ClampedArray>());
  const [pixels, setPixels] = useState<Uint8ClampedArray | null>(null);
  useEffect(() => {
    const known = cache.current.get(shot);
    if (known != null) {
      setPixels(known);
      return;
    }
    const symbol = document.getElementById(\`shot-\${shot}\`);
    const defs = symbol?.closest('svg');
    if (defs == null) return;
    let isLive = true;
    const inner = new XMLSerializer().serializeToString(defs);
    const markup = \`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">\${inner}<use href="#shot-\${shot}" width="640" height="360"/></svg>\`;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = SW;
      canvas.height = SH;
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      if (ctx == null) return;
      ctx.drawImage(image, 0, 0, SW, SH);
      const data = ctx.getImageData(0, 0, SW, SH).data;
      cache.current.set(shot, data);
      if (isLive) setPixels(data);
    };
    image.src = \`data:image/svg+xml;charset=utf-8,\${encodeURIComponent(markup)}\`;
    return () => {
      isLive = false;
    };
  }, [shot]);
  return pixels;
}

type WaveMode = 'parade' | 'waveform';
const TRACE: Vec3[] = [
  [255, 92, 80],
  [70, 226, 122],
  [92, 150, 255],
];

function plot(
  canvas: HTMLCanvasElement,
  bins: Float32Array,
  color: (i: number) => Vec3,
  gain: number,
) {
  const ctx = canvas.getContext('2d');
  if (ctx == null) return;
  const image = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < bins.length; i++) {
    if (bins[i] === 0) continue;
    const c = color(i);
    image.data[i * 4] = c[0];
    image.data[i * 4 + 1] = c[1];
    image.data[i * 4 + 2] = c[2];
    image.data[i * 4 + 3] = Math.min(255, 84 + Math.log1p(bins[i]) * gain);
  }
  ctx.putImageData(image, 0, 0);
}

function drawWave(canvas: HTMLCanvasElement, px: Uint8ClampedArray, mode: WaveMode) {
  const w = canvas.width;
  const h = canvas.height;
  const bins = new Float32Array(w * h);
  const third = w / 3;
  let seed = 7;
  const put = (x: number, v: number) => {
    // A little fixed-seed grain, so flat areas read as a trace and not a ruled line.
    seed = (seed * 16807) % 2147483647;
    const y = Math.round((1 - clamp(v + (seed / 2147483647 - 0.5) * 5, 0, 255) / 255) * (h - 2));
    bins[y * w + x] += 1;
    bins[(y + 1) * w + x] += 0.5;
  };
  for (let i = 0; i < SW * SH; i++) {
    const x = i % SW;
    const r = px[i * 4];
    const g = px[i * 4 + 1];
    const b = px[i * 4 + 2];
    if (mode === 'parade') {
      const at = Math.floor((x / SW) * (third - 10)) + 3;
      put(at, r);
      put(at + third, g);
      put(at + third * 2, b);
    } else {
      const at = Math.floor((x / SW) * (w - 4));
      const y = LUMA[0] * r + LUMA[1] * g + LUMA[2] * b;
      put(at, y);
      put(at + 1, y);
      put(at + 2, y);
    }
  }
  const pale: Vec3 = [190, 240, 214];
  plot(
    canvas,
    bins,
    mode === 'parade' ? i => TRACE[Math.min(2, Math.floor((i % w) / third))] : () => pale,
    62,
  );
}

function chroma(r: number, g: number, b: number): [number, number] {
  const y = LUMA[0] * r + LUMA[1] * g + LUMA[2] * b;
  return [(b - y) / 1.8556, (r - y) / 1.5748];
}

function drawVector(canvas: HTMLCanvasElement, px: Uint8ClampedArray) {
  const n = canvas.width;
  const bins = new Float32Array(n * n);
  let seed = 11;
  const grain = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647 - 0.5) * 4;
  };
  const tint = new Map<number, Vec3>();
  for (let i = 0; i < SW * SH; i++) {
    const r = px[i * 4];
    const g = px[i * 4 + 1];
    const b = px[i * 4 + 2];
    const [cb, cr] = chroma(r / 255, g / 255, b / 255);
    const x = Math.round(n / 2 + cb * n * 0.86 + grain());
    const y = Math.round(n / 2 - cr * n * 0.86 + grain());
    if (x < 0 || y < 0 || x >= n || y >= n) continue;
    const at = y * n + x;
    bins[at] += 1;
    const top = Math.max(r, g, b, 1);
    tint.set(at, [90 + (r / top) * 165, 90 + (g / top) * 165, 90 + (b / top) * 165]);
  }
  plot(canvas, bins, i => tint.get(i) ?? [255, 255, 255], 70);
}

function histogramPath(px: Uint8ClampedArray, channel: number): string {
  const bins = new Array<number>(64).fill(0);
  for (let i = channel; i < px.length; i += 4) bins[px[i] >> 2] += 1;
  const smooth = bins.map((v, i) => ((bins[i - 1] ?? v) + v * 2 + (bins[i + 1] ?? v)) / 4);
  const top = SW * SH * 0.055;
  const points = smooth.map(
    (v, i) =>
      \`\${((i / 63) * 300).toFixed(1)} \${(80 - Math.min(1, Math.sqrt(v / top)) * 78).toFixed(1)}\`,
  );
  return \`M0 80L\${points.join('L')}L300 80Z\`;
}

const TARGETS: Array<{name: string; rgb: Vec3}> = [
  {name: 'R', rgb: [0.75, 0, 0]},
  {name: 'Mg', rgb: [0.75, 0, 0.75]},
  {name: 'B', rgb: [0, 0, 0.75]},
  {name: 'Cy', rgb: [0, 0.75, 0.75]},
  {name: 'G', rgb: [0, 0.75, 0]},
  {name: 'Yl', rgb: [0.75, 0.75, 0]},
];

function Scopes({pixels, isPhone}: {pixels: Uint8ClampedArray | null; isPhone: boolean}) {
  const [mode, setMode] = useState<WaveMode>('parade');
  const wave = useRef<HTMLCanvasElement>(null);
  const vector = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (pixels == null || wave.current == null || vector.current == null) return;
    drawWave(wave.current, pixels, mode);
    drawVector(vector.current, pixels);
  }, [pixels, mode]);
  const crushed = useMemo(() => {
    if (pixels == null) return {low: 0, high: 0};
    let low = 0;
    let high = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const top = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
      if (top <= 3) low++;
      if (top >= 252) high++;
    }
    return {low: (low / (SW * SH)) * 100, high: (high / (SW * SH)) * 100};
  }, [pixels]);
  return (
    <>
      <div {...stylex.props(s.scopeGrow, isPhone && s.scopePhone)}>
        <div {...stylex.props(s.panelHead)}>
          <span style={{flex: 1}}>{mode === 'parade' ? 'RGB parade' : 'Luma waveform'}</span>
          <SegmentedControl
            label="Scope type"
            size="sm"
            value={mode}
            onChange={v => setMode(v as WaveMode)}>
            <SegmentedControlItem value="parade" label="Parade" />
            <SegmentedControlItem value="waveform" label="Luma" />
          </SegmentedControl>
        </div>
        <div {...stylex.props(s.screen)}>
          <div {...stylex.props(s.scale)}>
            {[1023, 768, 512, 256, 0].map((v, i) => (
              <span key={v} {...stylex.props(s.scaleLine)} style={{top: \`\${i * 25}%\`}}>
                <span {...stylex.props(s.scaleText)}>{v}</span>
              </span>
            ))}
          </div>
          <canvas
            ref={wave}
            width={720}
            height={360}
            role="img"
            aria-label={
              mode === 'parade'
                ? 'Red, green and blue levels across the frame'
                : 'Brightness across the frame'
            }
            {...stylex.props(s.trace)}
          />
        </div>
      </div>
      <div
        {...stylex.props(s.scopeSquare, isPhone && s.scopePhone)}
        style={isPhone ? {height: 340} : undefined}>
        <div {...stylex.props(s.panelHead)}>Vectorscope</div>
        <div {...stylex.props(s.screen)}>
          <div {...stylex.props(s.vectorBox)}>
            <div {...stylex.props(s.vectorSquare)}>
              <svg viewBox="0 0 200 200" aria-hidden="true" {...stylex.props(s.fill)}>
                <g fill="none" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="0.7">
                  <circle cx="100" cy="100" r="98" />
                  <circle cx="100" cy="100" r="49" />
                  <path d="M2 100h196M100 2v196" />
                </g>
                <path
                  d="M100 100L46.6 17.8"
                  stroke="#f0b48e"
                  strokeWidth="0.9"
                  strokeDasharray="4 3"
                />
                <text x="55" y="16" fill="#f0b48e" fontSize="7.5">
                  Skin
                </text>
              </svg>
              <canvas
                ref={vector}
                width={360}
                height={360}
                role="img"
                aria-label="Hue and saturation of the frame"
                {...stylex.props(s.fill)}
              />
              <svg viewBox="0 0 200 200" aria-hidden="true" {...stylex.props(s.fill)}>
                {TARGETS.map(t => {
                  const [cb, cr] = chroma(...t.rgb);
                  const x = 100 + cb * 172;
                  const y = 100 - cr * 172;
                  const out = 1 + 13 / Math.hypot(x - 100, y - 100);
                  return (
                    <g key={t.name}>
                      <rect
                        x={x - 5}
                        y={y - 5}
                        width="10"
                        height="10"
                        fill="none"
                        stroke="#e6eaee"
                        strokeWidth="0.8"
                        opacity="0.75"
                      />
                      <text
                        x={100 + (x - 100) * out}
                        y={103 + (y - 100) * out}
                        fill="#c6cdd4"
                        fontSize="8"
                        textAnchor="middle">
                        {t.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      </div>
      <div
        {...stylex.props(s.scopeShort, isPhone && s.scopePhone)}
        style={isPhone ? {height: 150} : undefined}>
        <div {...stylex.props(s.panelHead)}>
          <span style={{flex: 1}}>Histogram</span>
          <span
            {...stylex.props(s.quiet)}
            style={{fontVariantNumeric: 'tabular-nums', fontWeight: 400}}>
            Clipped {crushed.low.toFixed(1)}% low, {crushed.high.toFixed(1)}% high
          </span>
        </div>
        <div {...stylex.props(s.screen)}>
          <svg
            viewBox="0 0 300 80"
            preserveAspectRatio="none"
            role="img"
            aria-label="Histogram"
            {...stylex.props(s.histo)}>
            {pixels != null &&
              ['#ff5c50', '#46e27a', '#5c96ff'].map((c, i) => (
                <path
                  key={c}
                  d={histogramPath(pixels, i)}
                  fill={c}
                  fillOpacity="0.38"
                  stroke={c}
                  strokeWidth="1.2"
                  vectorEffect="non-scaling-stroke"
                  style={{mixBlendMode: 'screen'}}
                />
              ))}
          </svg>
        </div>
      </div>
    </>
  );
}

// ============= PAGE =============

type Tool = 'wheels' | 'trims' | 'looks' | 'scopes';

export default function VideoEditorColorGradingPage() {
  const [project, setProject] = useState<Project>(START);
  const [past, setPast] = useState<Project[]>([]);
  const [future, setFuture] = useState<Project[]>([]);
  const [shotId, setShotId] = useState<ShotId>('lighthouse');
  const [isBypassed, setIsBypassed] = useState(false);
  const [isWiping, setIsWiping] = useState(true);
  const [split, setSplit] = useState(38);
  const [tool, setTool] = useState<Tool>('wheels');
  const [phoneWheel, setPhoneWheel] = useState<WheelId>('gamma');
  const picture = useRef<HTMLDivElement>(null);
  const isPhone = useMediaQuery('(max-width: 899px)');
  const isMid = useMediaQuery('(max-width: 1239px)');
  const toast = useToast();

  const index = SHOTS.findIndex(x => x.id === shotId);
  const shot = SHOTS[index];
  const state = project[shotId];
  const grade = state.versions[state.active];
  const doneCount = SHOTS.filter(x => project[x.id].isDone).length;

  const source = useShotPixels(shotId);
  const pixels = useMemo(
    () => (source == null ? null : isBypassed ? source : runPixels(source, compile(grade))),
    [source, grade, isBypassed],
  );

  const mark = useCallback(() => {
    setPast(p => [...p.slice(-60), project]);
    setFuture([]);
  }, [project]);
  const change = (patch: Partial<Grade>) =>
    setProject(p => {
      const now = p[shotId];
      const versions = now.versions.map((v, i) => (i === now.active ? {...v, ...patch} : v));
      return {...p, [shotId]: {...now, versions}};
    });
  const undo = () => {
    const last = past[past.length - 1];
    if (last == null) return;
    setPast(past.slice(0, -1));
    setFuture([project, ...future]);
    setProject(last);
  };
  const redo = () => {
    const next = future[0];
    if (next == null) return;
    setFuture(future.slice(1));
    setPast([...past, project]);
    setProject(next);
  };
  const addVersion = () => {
    mark();
    setProject({
      ...project,
      [shotId]: {
        ...state,
        versions: [...state.versions, {...grade}],
        active: state.versions.length,
      },
    });
  };
  const toggleDone = () => {
    mark();
    const next = {...project, [shotId]: {...state, isDone: !state.isDone}};
    setProject(next);
    if (state.isDone) return;
    const left = SHOTS.find(x => !next[x.id].isDone);
    if (left == null) {
      toast({body: 'Every clip in the reel is graded'});
    } else {
      setShotId(left.id);
    }
  };
  const copyFrom = (id: ShotId) => {
    mark();
    const from = project[id];
    change({...from.versions[from.active]});
  };

  const moveWipe = (clientX: number) => {
    const box = picture.current?.getBoundingClientRect();
    if (box != null) setSplit(clamp(((clientX - box.left) / box.width) * 100, 4, 96));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input:not([type="range"]), textarea, [role="menu"], [role="listbox"]'))
        return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'b') setIsBypassed(v => !v);
      if (e.key === 'w') setIsWiping(v => !v);
      if (e.key === '[') setShotId(SHOTS[Math.max(0, index - 1)].id);
      if (e.key === ']') setShotId(SHOTS[Math.min(SHOTS.length - 1, index + 1)].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const showWipe = isWiping && !isBypassed;

  const looks = (
    <>
      <div {...stylex.props(s.looks)}>
        {LOOK_IDS.map(id => (
          <button
            key={id}
            type="button"
            aria-pressed={grade.look === id}
            onClick={() => {
              mark();
              change({look: id});
            }}
            {...stylex.props(s.look)}>
            <span {...stylex.props(s.lookArt, grade.look === id && s.lookOn)}>
              <Picture shot={shotId} filterId={\`look-\${id}\`} />
            </span>
            <span {...stylex.props(s.lookName)}>{LOOKS[id].name}</span>
            <span {...stylex.props(s.lookNote)}>{LOOKS[id].note}</span>
          </button>
        ))}
      </div>
      <div onPointerDownCapture={mark} {...stylex.props(s.mix)}>
        <Slider
          label="Look strength"
          value={Math.round(grade.mix * 100)}
          onChange={(v: number) => change({mix: v / 100})}
          valueDisplay="text"
          formatValue={(v: number) => \`\${v}%\`}
          isDisabled={grade.look === 'none'}
          disabledMessage="Pick a look first"
        />
      </div>
    </>
  );

  const wheels = WHEELS.filter(w => !isPhone || w.id === phoneWheel).map(w => {
    const puck = grade[w.id];
    const rgb = wheelRgb(w.id, puck);
    const luma = rgb[0] * LUMA[0] + rgb[1] * LUMA[1] + rgb[2] * LUMA[2];
    const isRest = puck.x === 0 && puck.y === 0 && puck.m === 0;
    return (
      <div key={w.id} {...stylex.props(s.wheel)}>
        <div {...stylex.props(s.wheelHead)}>
          <span {...stylex.props(s.wheelName)}>{w.name}</span>
          <span {...stylex.props(s.quiet)} style={{flex: 1}}>
            {w.reach}
          </span>
          <IconButton
            label={\`Reset \${w.name}\`}
            tooltip={\`Reset \${w.name}\`}
            icon={<Icon icon={RotateCcwIcon} size="sm" />}
            size="sm"
            variant="ghost"
            isDisabled={isRest}
            onClick={() => {
              mark();
              change({[w.id]: {x: 0, y: 0, m: 0}} as Partial<Grade>);
            }}
          />
        </div>
        <ColorWheel
          id={w.id}
          name={w.name}
          puck={puck}
          onStart={mark}
          onChange={p => change({[w.id]: p} as Partial<Grade>)}
        />
        <JogWheel
          name={w.name}
          value={puck.m}
          onStart={mark}
          onChange={m => change({[w.id]: {...puck, m}} as Partial<Grade>)}
        />
        <div {...stylex.props(s.rgb)}>
          <span>
            <span {...stylex.props(s.rgbKey, s.yy)}>Y</span>
            {level(luma)}
          </span>
          <span>
            <span {...stylex.props(s.rgbKey, s.r)}>R</span>
            {level(rgb[0])}
          </span>
          <span>
            <span {...stylex.props(s.rgbKey, s.g)}>G</span>
            {level(rgb[1])}
          </span>
          <span>
            <span {...stylex.props(s.rgbKey, s.b)}>B</span>
            {level(rgb[2])}
          </span>
        </div>
      </div>
    );
  });

  const trims = <Trims grade={grade} onStart={mark} onChange={change} />;
  const showLooksInDock = isMid && !isPhone && tool === 'looks';

  return (
    <Layout
      height="fill"
      style={{...BRAND, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <div {...stylex.props(s.headText)}>
              <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
                Harbor Light
              </Heading>
              <span {...stylex.props(s.quiet, s.wideOnly)}>Reel 2, color</span>
            </div>
            <span {...stylex.props(s.gap)} />
            <span {...stylex.props(s.quiet, s.wideOnly)} aria-live="polite">
              {doneCount} of {SHOTS.length} graded
            </span>
            <div {...stylex.props(s.row)}>
              <IconButton
                label="Undo"
                tooltip="Undo"
                variant="ghost"
                icon={<Icon icon={Undo2Icon} size="sm" />}
                isDisabled={past.length === 0}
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
              label={state.isDone ? 'Reopen clip' : 'Mark graded'}
              variant={state.isDone ? 'secondary' : 'primary'}
              onClick={toggleDone}
            />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
            {SHOTS.map(x => {
              const st = project[x.id];
              return <GradeFilter key={x.id} id={\`grade-\${x.id}\`} grade={st.versions[st.active]} />;
            })}
            {LOOK_IDS.map(id => (
              <GradeFilter key={id} id={\`look-\${id}\`} grade={{...grade, look: id, mix: 1}} />
            ))}
          </svg>
          <div {...stylex.props(s.frame)}>
            <div {...stylex.props(s.work)}>
              <div {...stylex.props(s.upper)}>
                <section aria-label="Looks" {...stylex.props(s.looksColumn)}>
                  <div {...stylex.props(s.panelHead)}>Looks</div>
                  {!isMid && looks}
                </section>
                <section aria-label="Viewer" {...stylex.props(s.viewer)}>
                  <div {...stylex.props(s.viewerBar)}>
                    {state.versions.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={\`Version \${i + 1}\`}
                        aria-pressed={i === state.active}
                        onClick={() => {
                          mark();
                          setProject({...project, [shotId]: {...state, active: i}});
                        }}
                        {...stylex.props(s.version, i === state.active && s.versionOn)}>
                        v{i + 1}
                      </button>
                    ))}
                    <IconButton
                      label="New version from this one"
                      tooltip="New version from this one"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      onClick={addVersion}
                    />
                    <span {...stylex.props(s.gap)} />
                    <DropdownMenu
                      button={{
                        label: 'Copy grade from',
                        variant: 'ghost',
                        size: 'sm',
                        icon: <Icon icon={CopyIcon} size="sm" />,
                        isIconOnly: isPhone,
                      }}
                      hasChevron={!isPhone}
                      items={SHOTS.filter(x => x.id !== shotId).map(x => ({
                        id: x.id,
                        label: \`\${x.number} \${x.name}\`,
                        onClick: () => copyFrom(x.id),
                      }))}
                    />
                    <ToggleButton
                      label="Wipe"
                      tooltip="Compare with the original (W)"
                      size="sm"
                      isPressed={isWiping}
                      onPressedChange={setIsWiping}
                      icon={<Icon icon={SplitSquareHorizontalIcon} size="sm" />}
                      isIconOnly={isPhone}
                    />
                    <ToggleButton
                      label="Bypass"
                      tooltip="Turn the grade off (B)"
                      size="sm"
                      isPressed={isBypassed}
                      onPressedChange={setIsBypassed}
                      icon={<Icon icon={EyeOffIcon} size="sm" />}
                      isIconOnly={isPhone}
                    />
                    <IconButton
                      label="Reset clip"
                      tooltip="Reset clip"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={RotateCcwIcon} size="sm" />}
                      onClick={() => {
                        mark();
                        change(FLAT);
                      }}
                    />
                  </div>
                  <div {...stylex.props(s.stage)}>
                    <div ref={picture} {...stylex.props(s.picture)}>
                      <Picture
                        shot={shotId}
                        filterId={isBypassed ? undefined : \`grade-\${shotId}\`}
                      />
                      {showWipe && (
                        <>
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              clipPath: \`inset(0 \${100 - split}% 0 0)\`,
                            }}>
                            <Picture shot={shotId} />
                          </div>
                          <span {...stylex.props(s.tag, s.tagStart)}>Original</span>
                          <span {...stylex.props(s.tag, s.tagEnd)}>Graded</span>
                          <div
                            role="slider"
                            tabIndex={0}
                            aria-label="Wipe position"
                            aria-valuemin={4}
                            aria-valuemax={96}
                            aria-valuenow={Math.round(split)}
                            onPointerDown={e => {
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                            onPointerMove={e => {
                              if (e.buttons === 1) moveWipe(e.clientX);
                            }}
                            onKeyDown={e => {
                              if (e.key === 'ArrowLeft') setSplit(clamp(split - 2, 4, 96));
                              if (e.key === 'ArrowRight') setSplit(clamp(split + 2, 4, 96));
                            }}
                            {...stylex.props(s.wipe, s.wipeFocus)}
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
                      {isBypassed && <span {...stylex.props(s.tag, s.tagStart)}>Grade off</span>}
                      <span {...stylex.props(s.tag, s.tagEnd, s.tagFoot)}>{shot.timecode}</span>
                    </div>
                  </div>
                </section>
              </div>
              <div role="group" aria-label="Clips" {...stylex.props(s.clips)}>
                {SHOTS.map(x => (
                  <button
                    key={x.id}
                    type="button"
                    aria-label={\`Clip \${x.number}, \${x.name}\${project[x.id].isDone ? ', graded' : ''}\`}
                    aria-pressed={x.id === shotId}
                    title={x.name}
                    onClick={() => setShotId(x.id)}
                    {...stylex.props(s.clip, x.id === shotId && s.clipOn)}>
                    <Picture shot={x.id} filterId={\`grade-\${x.id}\`} />
                    <span {...stylex.props(s.clipShade)}>
                      {x.number}
                      {project[x.id].isDone && (
                        <span {...stylex.props(s.done)}>
                          <Icon icon={CheckIcon} size="xsm" color="inherit" />
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
              <div {...stylex.props(s.dock)}>
                {isPhone && (
                  <div {...stylex.props(s.dockTabs)}>
                    <SegmentedControl
                      label="Tool"
                      layout="fill"
                      value={tool}
                      onChange={v => setTool(v as Tool)}
                      style={{width: '100%'}}>
                      <SegmentedControlItem value="wheels" label="Wheels" />
                      <SegmentedControlItem value="trims" label="Trims" />
                      <SegmentedControlItem value="looks" label="Looks" />
                      <SegmentedControlItem value="scopes" label="Scopes" />
                    </SegmentedControl>
                  </div>
                )}
                {isPhone ? (
                  <div {...stylex.props(s.dockScroll)}>
                    {tool === 'wheels' && (
                      <>
                        <div {...stylex.props(s.dockTabs)} style={{paddingTop: 0}}>
                          <SegmentedControl
                            label="Wheel"
                            size="sm"
                            value={phoneWheel}
                            onChange={v => setPhoneWheel(v as WheelId)}>
                            <SegmentedControlItem value="lift" label="Lift" />
                            <SegmentedControlItem value="gamma" label="Gamma" />
                            <SegmentedControlItem value="gain" label="Gain" />
                          </SegmentedControl>
                        </div>
                        {wheels}
                      </>
                    )}
                    {tool === 'trims' && trims}
                    {tool === 'looks' && looks}
                    {tool === 'scopes' && (
                      <div {...stylex.props(s.scopesStack)}>
                        <Scopes pixels={pixels} isPhone />
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {showLooksInDock ? (
                      <div {...stylex.props(s.dockScroll)}>
                        <div {...stylex.props(s.panelHead)}>Looks</div>
                        {looks}
                      </div>
                    ) : (
                      <div {...stylex.props(s.wheels)}>{wheels}</div>
                    )}
                    <div>
                      <div {...stylex.props(s.panelHead)}>
                        <span style={{flex: 1}}>Trims</span>
                        {isMid && (
                          <ToggleButton
                            label="Looks"
                            size="sm"
                            isPressed={tool === 'looks'}
                            onPressedChange={on => setTool(on ? 'looks' : 'wheels')}
                          />
                        )}
                      </div>
                      {trims}
                    </div>
                  </>
                )}
              </div>
            </div>
            <aside aria-label="Scopes" {...stylex.props(s.scopes)}>
              {!isPhone && <Scopes pixels={pixels} isPhone={false} />}
            </aside>
          </div>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};