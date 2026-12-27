var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Audio Mixer: balance eight tracks and four buses for a documentary reel.
 *
 * Frame: LayoutHeader 52 (session, monitor switches, loudness, Bounce) |
 * console of 86px strips grouped by bus with the master pinned at the right |
 * 304px channel panel | 76px transport with the picture and a mix overview.
 *
 * The mix is computed, not animated. Each track has a fixed source level over
 * time. EQ, compressor, fader, pan, mute, solo and routing act on it, buses
 * add their tracks, and the master limiter reports what it had to take off.
 * Meters read that chain at the playhead, so they also answer while paused.
 *
 * Keyboard: Space plays. Faders, knobs and EQ points take arrow keys, and a
 * double click puts any of them back to its rest value.
 *
 * Responsive contract:
 * - >=1180px: strips, master and channel panel.
 * - 760 to 1179px: the channel panel opens as a bottom sheet.
 * - <760px: same, the picture leaves the transport, strips scroll sideways
 *   and the master stays pinned.
 *
 * Color policy: meter wells and the picture are instruments and stay dark in
 * both schemes. Bus colors come in light and dark pairs.
 *
 * Fixture policy: fixed session and fixed source levels. No clocks, no network.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {useToast} from '@astryxdesign/core/Toast';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {PauseIcon, PlayIcon, SkipBackIcon} from 'lucide-react';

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

// ============= SESSION =============

type BusId = 'dialogue' | 'music' | 'effects' | 'ambience';
type StripId = string;
type Band = {freq: number; gain: number};

interface Channel {
  id: StripId;
  name: string;
  bus: BusId;
  /** Fader in decibels. */
  level: number;
  /** -100 left to 100 right. */
  pan: number;
  isMuted: boolean;
  isSolo: boolean;
  hasEq: boolean;
  hasComp: boolean;
  hasThird: boolean;
  third: string;
  low: Band;
  mid: Band;
  high: Band;
  threshold: number;
  ratio: number;
  send: number;
  automation: string;
}

interface Bus {
  id: BusId;
  name: string;
  level: number;
  /** Stereo width in percent, 0 is mono. */
  width: number;
  isMuted: boolean;
}

const BUSES: Array<{id: BusId; name: string}> = [
  {id: 'dialogue', name: 'Dialogue'},
  {id: 'music', name: 'Music'},
  {id: 'effects', name: 'Effects'},
  {id: 'ambience', name: 'Ambience'},
];

const REST = {
  pan: 0,
  isMuted: false,
  isSolo: false,
  hasEq: true,
  hasComp: true,
  hasThird: true,
  threshold: -18,
  ratio: 3,
  send: -24,
  automation: 'read',
  low: {freq: 120, gain: 0},
  mid: {freq: 1000, gain: 0},
  high: {freq: 8000, gain: 0},
};

const CHANNELS: Channel[] = [
  {
    ...REST,
    id: 'narrator',
    name: 'Narrator',
    bus: 'dialogue',
    level: -2,
    third: 'De-ess',
    low: {freq: 110, gain: -4},
    mid: {freq: 2600, gain: 2.5},
    high: {freq: 9500, gain: 1.5},
    threshold: -20,
    ratio: 3.5,
  },
  {
    ...REST,
    id: 'anders',
    name: 'Anders lav',
    bus: 'dialogue',
    level: -3.5,
    pan: -8,
    third: 'Denoise',
    low: {freq: 160, gain: -6},
    mid: {freq: 420, gain: -3},
    high: {freq: 7000, gain: 3},
    threshold: -22,
    automation: 'touch',
  },
  {
    ...REST,
    id: 'boom',
    name: 'Boom',
    bus: 'dialogue',
    level: -11,
    pan: 10,
    third: 'Denoise',
    low: {freq: 180, gain: -5},
    hasComp: false,
  },
  {
    ...REST,
    id: 'strings',
    name: 'Strings',
    bus: 'music',
    level: -7.5,
    third: 'Tape',
    low: {freq: 90, gain: 1.5},
    mid: {freq: 2400, gain: -3.5},
    high: {freq: 11000, gain: 2},
    send: -14,
  },
  {
    ...REST,
    id: 'accordion',
    name: 'Accordion',
    bus: 'music',
    level: -9,
    pan: 28,
    third: 'Tape',
    mid: {freq: 1700, gain: -2},
    send: -16,
  },
  {
    ...REST,
    id: 'winch',
    name: 'Winch',
    bus: 'effects',
    level: -6,
    pan: -36,
    third: 'Gate',
    mid: {freq: 700, gain: 3},
    ratio: 5,
    threshold: -16,
  },
  {
    ...REST,
    id: 'gulls',
    name: 'Gulls',
    bus: 'effects',
    level: -12,
    pan: 46,
    third: 'Reverb',
    low: {freq: 260, gain: -9},
    send: -9,
    hasComp: false,
  },
  {
    ...REST,
    id: 'sea',
    name: 'Open sea',
    bus: 'ambience',
    level: -13,
    third: 'Width',
    low: {freq: 80, gain: -3},
    high: {freq: 6500, gain: -4},
    hasComp: false,
  },
];

const START_BUSES: Bus[] = [
  {id: 'dialogue', name: 'Dialogue', level: 0, width: 100, isMuted: false},
  {id: 'music', name: 'Music', level: -3, width: 100, isMuted: false},
  {id: 'effects', name: 'Effects', level: -2, width: 100, isMuted: false},
  {id: 'ambience', name: 'Ambience', level: -4, width: 100, isMuted: false},
];

const LENGTH = 96;
const SCENES: Array<{at: number; name: string; shot: ShotId}> = [
  {at: 0, name: 'Last light', shot: 'lighthouse'},
  {at: 18, name: 'Anders at the wheel', shot: 'wheelhouse'},
  {at: 46, name: 'Buoy wall', shot: 'buoys'},
  {at: 60, name: 'Fog', shot: 'fog'},
  {at: 78, name: 'Mooring', shot: 'rope'},
];

const AUTOMATION = [
  {value: 'off', label: 'Off'},
  {value: 'read', label: 'Read'},
  {value: 'touch', label: 'Touch'},
  {value: 'latch', label: 'Latch'},
  {value: 'write', label: 'Write'},
];

// ============= THE MIX =============

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const toPower = (db: number) => 10 ** (db / 10);
const toDb = (power: number) => 10 * Math.log10(Math.max(1e-9, power));
const FLOOR = -90;

/** Repeatable noise in 0 to 1. */
function noise(n: number): number {
  const v = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return v - Math.floor(v);
}

/** Speech: syllables with breaths between phrases, active inside \`spans\`. */
function speech(t: number, seed: number, top: number, spans: Array<[number, number]>): number {
  if (!spans.some(([a, b]) => t >= a && t < b)) return -62;
  const beat = Math.floor(t * 4.2);
  if (noise(Math.floor(t / 2.7) + seed * 3) < 0.14 || noise(beat + seed * 71) < 0.12) return -48;
  const inside = t * 4.2 - beat;
  return top - noise(beat + seed) * 9 - (1 - Math.sin(inside * Math.PI)) * 9;
}

/** Level of a recording before any processing, in dBFS. */
function sourceDb(id: StripId, t: number): number {
  switch (id) {
    case 'narrator':
      return speech(t, 3, -12, [
        [2, 17],
        [47, 59],
        [80, 93],
      ]);
    case 'anders':
      return speech(t, 8, -10, [
        [19, 45],
        [63, 76],
      ]);
    case 'boom':
      return speech(t, 8, -16, [
        [19, 45],
        [63, 76],
      ]);
    case 'strings':
      return -21 + 5 * Math.sin(t / 6.5) + 1.5 * Math.sin(t * 2.1) + (t > 58 ? 3 : 0);
    case 'accordion': {
      const phrase = (t % 8) / 8;
      return phrase < 0.7 ? -19 - 6 * Math.abs(Math.sin(t * 3.1)) : -50;
    }
    case 'winch': {
      const hit = t % 3.4;
      return -11 - hit * 16 - noise(Math.floor(t / 3.4)) * 8;
    }
    case 'gulls': {
      const call = noise(Math.floor(t * 1.4) + 500);
      return call > 0.55 ? -16 - (t * 1.4 - Math.floor(t * 1.4)) * 14 : -56;
    }
    case 'sea':
      return -24 + 4 * Math.sin(t / 2.9) + 2 * Math.sin(t / 1.3);
    default:
      return FLOOR;
  }
}

const RATE = 48000;
type Coeffs = [number, number, number, number, number, number];

/** Standard audio EQ biquads: low shelf, bell, high shelf. */
function biquad(kind: 'low' | 'mid' | 'high', {freq, gain}: Band): Coeffs {
  const a = 10 ** (gain / 40);
  const w = (2 * Math.PI * freq) / RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * (kind === 'mid' ? 0.9 : 0.75));
  if (kind === 'mid')
    return [1 + alpha * a, -2 * cos, 1 - alpha * a, 1 + alpha / a, -2 * cos, 1 - alpha / a];
  const k = kind === 'low' ? 1 : -1;
  const root = 2 * Math.sqrt(a) * alpha;
  return [
    a * (a + 1 - k * (a - 1) * cos + root),
    k * 2 * a * (a - 1 - k * (a + 1) * cos),
    a * (a + 1 - k * (a - 1) * cos - root),
    a + 1 + k * (a - 1) * cos + root,
    k * -2 * (a - 1 + k * (a + 1) * cos),
    a + 1 + k * (a - 1) * cos - root,
  ];
}

function responseDb([b0, b1, b2, a0, a1, a2]: Coeffs, freq: number): number {
  const w = (2 * Math.PI * freq) / RATE;
  const c1 = Math.cos(w);
  const c2 = Math.cos(2 * w);
  const s1 = Math.sin(w);
  const s2 = Math.sin(2 * w);
  const top = (b0 + b1 * c1 + b2 * c2) ** 2 + (b1 * s1 + b2 * s2) ** 2;
  const bottom = (a0 + a1 * c1 + a2 * c2) ** 2 + (a1 * s1 + a2 * s2) ** 2;
  return toDb(top / bottom);
}

function eqCurve(c: Channel, points: number): number[] {
  const bands = [biquad('low', c.low), biquad('mid', c.mid), biquad('high', c.high)];
  return Array.from({length: points}, (_, i) => {
    const freq = 30 * (18000 / 30) ** (i / (points - 1));
    return bands.reduce((sum, b) => sum + responseDb(b, freq), 0);
  });
}

/** Overall loudness change from the EQ, weighted toward the middle octaves. */
function eqGain(c: Channel): number {
  if (!c.hasEq) return 0;
  const curve = eqCurve(c, 12);
  const weights = curve.map((_, i) => Math.exp(-(((i - 5.5) / 3) ** 2)));
  const total = weights.reduce((a, b) => a + b, 0);
  return toDb(curve.reduce((sum, g, i) => sum + toPower(g) * weights[i], 0) / total);
}

interface Mix {
  channels: Channel[];
  buses: Bus[];
  master: number;
}

interface Reading {
  left: number;
  right: number;
  /** Gain reduction in decibels, 0 or more. */
  cut: number;
}

interface Prepared extends Mix {
  eq: number[];
  hasSolo: boolean;
}

const prepare = (mix: Mix): Prepared => ({
  ...mix,
  eq: mix.channels.map(eqGain),
  hasSolo: mix.channels.some(c => c.isSolo),
});

function readChannel(p: Prepared, index: number, t: number): Reading {
  const c = p.channels[index];
  let db = sourceDb(c.id, t) + p.eq[index];
  if (c.hasThird && c.third === 'Denoise' && db < -40) db -= 14;
  const cut = c.hasComp ? Math.max(0, db - c.threshold) * (1 - 1 / c.ratio) : 0;
  // Makeup gain returns half of what a typical peak loses.
  const makeup = c.hasComp ? Math.max(0, -12 - c.threshold) * (1 - 1 / c.ratio) * 0.5 : 0;
  const isSilent = c.isMuted || (p.hasSolo && !c.isSolo) || c.level <= -60;
  const out = isSilent ? FLOOR : db - cut + makeup + c.level;
  const angle = ((c.pan + 100) / 200) * (Math.PI / 2);
  return {
    left: out + 20 * Math.log10(Math.max(1e-4, Math.cos(angle) * Math.SQRT2)),
    right: out + 20 * Math.log10(Math.max(1e-4, Math.sin(angle) * Math.SQRT2)),
    cut,
  };
}

/** Reads the whole console at one moment. Keys are strip ids and "master". */
function readMix(p: Prepared, t: number): Record<string, Reading> {
  const out: Record<string, Reading> = {};
  const sum = {left: 0, right: 0};
  const byBus: Record<string, {left: number; right: number}> = {};
  p.channels.forEach((c, i) => {
    const r = readChannel(p, i, t);
    out[c.id] = r;
    const b = (byBus[c.bus] ??= {left: 0, right: 0});
    // The reverb comes back on the same bus, as loud as the send asks for.
    const wet = c.send <= -60 ? 0 : toPower(c.send);
    b.left += toPower(r.left) * (1 + wet);
    b.right += toPower(r.right) * (1 + wet);
  });
  for (const bus of p.buses) {
    const b = byBus[bus.id] ?? {left: 0, right: 0};
    const gain = bus.isMuted || bus.level <= -60 ? FLOOR : bus.level;
    const mid = (b.left + b.right) / 2;
    const side = ((b.left - b.right) / 2) * (bus.width / 100);
    b.left = Math.max(0, mid + side);
    b.right = Math.max(0, mid - side);
    out[bus.id] = {left: toDb(b.left) + gain, right: toDb(b.right) + gain, cut: 0};
    sum.left += toPower(out[bus.id].left);
    sum.right += toPower(out[bus.id].right);
  }
  const left = toDb(sum.left) + p.master;
  const right = toDb(sum.right) + p.master;
  // Peaks run a few decibels above the average level the model carries.
  const cut = Math.max(0, Math.max(left, right) + 4 + 1);
  out.master = {left: left - cut, right: right - cut, cut};
  return out;
}

/** Average loudness of the reel, gated the way broadcast meters gate it. */
function loudnessOf(p: Prepared): {integrated: number; shape: number[]} {
  const shape: number[] = [];
  const powers: number[] = [];
  for (let t = 0; t < LENGTH; t += 0.4) {
    const m = readMix(p, t).master;
    const power = toPower(m.left) + toPower(m.right);
    powers.push(power);
    shape.push(toDb(power));
  }
  const open = powers.filter(v => toDb(v) > -60);
  const mean = open.reduce((a, b) => a + b, 0) / Math.max(1, open.length);
  const gated = open.filter(v => toDb(v) > toDb(mean) - 10);
  const integrated = toDb(gated.reduce((a, b) => a + b, 0) / Math.max(1, gated.length)) - 0.7;
  return {integrated: Math.max(-70, integrated), shape};
}

// ============= SCALES =============

/** Fader travel: more room near 0, the way console faders are cut. */
const TAPER: Array<[number, number]> = [
  [-70, 0],
  [-60, 0.03],
  [-40, 0.15],
  [-30, 0.25],
  [-20, 0.39],
  [-10, 0.58],
  [-5, 0.69],
  [0, 0.8],
  [5, 0.9],
  [10, 1],
];
function mapRange(points: Array<[number, number]>, value: number, from: 0 | 1): number {
  const to = from === 0 ? 1 : 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (value <= b[from])
      return a[to] + ((Math.max(value, a[from]) - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
  }
  return points[points.length - 1][to];
}
const dbToTravel = (db: number) => mapRange(TAPER, db, 0);
const travelToDb = (at: number) => mapRange(TAPER, clamp(at, 0, 1), 1);

/** Meter travel in dBFS. */
const METER: Array<[number, number]> = [
  [-60, 0],
  [-40, 0.18],
  [-24, 0.44],
  [-12, 0.7],
  [-6, 0.84],
  [0, 1],
];
const dbToMeter = (db: number) => mapRange(METER, clamp(db, -60, 0), 0);

function showDb(db: number): string {
  if (db <= -60) return '\\u2212\\u221e';
  const v = Math.round(db * 10) / 10;
  return \`\${v > 0 ? '+' : v < 0 ? '\\u2212' : ''}\${Math.abs(v).toFixed(1)}\`;
}
const showPan = (p: number) =>
  Math.abs(p) < 1 ? 'C' : \`\${p < 0 ? 'L' : 'R'}\${Math.round(Math.abs(p))}\`;
function clock(t: number): string {
  const s = Math.floor(t);
  const fr = Math.floor((t - s) * 24);
  return \`01:0\${Math.floor(s / 60)}:\${String(s % 60).padStart(2, '0')}:\${String(fr).padStart(2, '0')}\`;
}

// ============= STYLES =============

const BRAND = {
  '--mx-brand': 'light-dark(#0f6d63, #58d3bf)',
  '--mx-dialogue': 'light-dark(#2563c9, #7fb0ff)',
  '--mx-music': 'light-dark(#8a3fbf, #cf9bf5)',
  '--mx-effects': 'light-dark(#b8520c, #ffab66)',
  '--mx-ambience': 'light-dark(#1f7a45, #6bd394)',
  '--mx-dialogue-soft': 'light-dark(#e4edfc, #1c2b44)',
  '--mx-music-soft': 'light-dark(#f3e8fb, #34203f)',
  '--mx-effects-soft': 'light-dark(#fcebdd, #40260f)',
  '--mx-ambience-soft': 'light-dark(#e0f3e7, #17341f)',
  '--mx-slot': 'light-dark(#edf1f6, #26292e)',
  '--mx-cap-top': 'light-dark(#ffffff, #5a6069)',
  '--mx-cap-low': 'light-dark(#c9d1da, #2b2f35)',
  '--mx-cap-edge': 'light-dark(#8e99a5, #0b0c0e)',
  '--mx-knob': 'light-dark(#ffffff, #3a3f46)',
  '--mx-knob-edge': 'light-dark(#aab4bf, #14161a)',
  '--mx-track': 'light-dark(#c3ccd6, #0c0d0f)',
  '--mx-mute': 'light-dark(#c4303c, #ff8088)',
  '--mx-solo': 'light-dark(#8a6400, #ffd35c)',
} as CSSProperties;

const SMALL = '@media (max-width: 1179px)';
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

  // ---- console ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 116px 304px',
      [SMALL]: 'minmax(0, 1fr) 116px',
      [NARROW]: 'minmax(0, 1fr) 96px',
    },
    backgroundColor: 'var(--color-background-surface)',
  },
  desk: {
    display: 'flex',
    overflowX: 'auto',
    overflowY: 'hidden',
    minWidth: 0,
    scrollSnapType: {default: 'none', [NARROW]: 'x proximity'},
  },
  group: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 'max-content',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  caption: {
    display: 'flex',
    alignItems: 'center',
    height: 28,
    flexShrink: 0,
    paddingInline: 10,
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  strips: {display: 'flex', flex: 1, minHeight: 0},
  strip: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    flex: '1 0 84px',
    width: 84,
    minWidth: 0,
    minHeight: 0,
    paddingBlock: 8,
    paddingInline: 6,
    boxSizing: 'border-box',
    borderInlineStartWidth: {default: 1, ':first-child': 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    scrollSnapAlign: 'start',
  },
  stripOn: {backgroundColor: 'var(--color-overlay-hover)'},
  slots: {display: 'flex', flexDirection: 'column', gap: 3, width: '100%'},
  slot: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    height: 22,
    paddingBlock: 0,
    paddingInline: 7,
    borderWidth: 0,
    borderRadius: 5,
    backgroundColor: {default: 'var(--mx-slot)', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
  },
  slotOff: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  lamp: {
    width: 6,
    height: 6,
    flexShrink: 0,
    borderRadius: 3,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  lampOn: {backgroundColor: 'var(--mx-brand)'},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  thumb: {
    display: 'block',
    width: '100%',
    height: 34,
    marginBlockStart: 6,
    borderRadius: 5,
    backgroundColor: 'var(--mx-slot)',
  },
  knobBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    marginBlockStart: 8,
    gap: 1,
  },
  knob: {
    display: 'block',
    width: 38,
    height: 38,
    borderRadius: 19,
    cursor: 'ns-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  small: {
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  switches: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 4,
    width: '100%',
    marginBlockStart: 8,
  },
  one: {gridTemplateColumns: '1fr'},
  lampButton: {
    height: {default: 24, [NARROW]: 32},
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'var(--mx-slot)', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
  },
  muteOn: {backgroundColor: 'var(--mx-mute)', color: 'var(--color-background-surface)'},
  soloOn: {backgroundColor: 'var(--mx-solo)', color: 'var(--color-background-surface)'},
  bay: {
    display: 'flex',
    justifyContent: 'center',
    gap: 5,
    flex: 1,
    minHeight: 120,
    width: '100%',
    marginBlockStart: 10,
  },
  fader: {
    position: 'relative',
    width: 44,
    height: '100%',
    cursor: 'ns-resize',
    touchAction: 'none',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  rail: {
    position: 'absolute',
    insetBlock: 14,
    insetInlineStart: 28,
    width: 4,
    borderRadius: 2,
    backgroundColor: 'var(--mx-track)',
  },
  marks: {position: 'absolute', insetBlock: 14, insetInline: 0},
  markLine: {
    position: 'absolute',
    insetInlineStart: 17,
    width: 26,
    height: 1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  markText: {
    position: 'absolute',
    insetInlineStart: 0,
    width: 14,
    marginBlockStart: -7,
    textAlign: 'end',
    fontSize: 10,
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  cap: {
    position: 'absolute',
    insetInlineStart: 18,
    width: 24,
    height: 34,
    marginBlockStart: -17,
    borderRadius: 5,
    backgroundImage:
      'linear-gradient(180deg, var(--mx-cap-top), var(--mx-cap-low) 46%, var(--mx-cap-top) 54%, var(--mx-cap-low))',
    boxShadow: '0 0 0 1px var(--mx-cap-edge), 0 4px 8px rgba(10,16,24,.28)',
  },
  capLine: {position: 'absolute', insetInline: 3, insetBlockStart: 16, height: 2, borderRadius: 1},
  meters: {
    position: 'relative',
    display: 'flex',
    gap: 2,
    width: 18,
    marginBlock: 14,
    padding: 2,
    boxSizing: 'border-box',
    borderRadius: 4,
    backgroundColor: '#0a0c0e',
  },
  metersWide: {width: 30, gap: 3, padding: 3},
  meter: {
    position: 'relative',
    flex: 1,
    overflow: 'hidden',
    borderRadius: 1,
    backgroundImage:
      'linear-gradient(0deg, #1f9d5b, #35c46f 62%, #f0c541 72%, #f2a13a 84%, #ef4b3c 95%)',
  },
  meterCover: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#14181b',
    transformOrigin: '50% 0',
  },
  meterCells: {
    position: 'absolute',
    inset: 0,
    backgroundImage: 'repeating-linear-gradient(0deg, #0a0c0e 0 1px, transparent 1px 4px)',
  },
  meterPeak: {position: 'absolute', insetInline: 0, height: 2, backgroundColor: '#f4f6f7'},
  readout: {
    marginBlockStart: 4,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  plate: {
    display: 'block',
    width: '100%',
    height: 30,
    marginBlockStart: 6,
    paddingBlock: 7,
    boxSizing: 'border-box',
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 6,
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    textAlign: 'center',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
  },
  dialogue: {backgroundColor: 'var(--mx-dialogue-soft)', color: 'var(--mx-dialogue)'},
  music: {backgroundColor: 'var(--mx-music-soft)', color: 'var(--mx-music)'},
  effects: {backgroundColor: 'var(--mx-effects-soft)', color: 'var(--mx-effects)'},
  ambience: {backgroundColor: 'var(--mx-ambience-soft)', color: 'var(--mx-ambience)'},
  plateOn: {boxShadow: '0 0 0 1.5px currentColor'},

  // ---- master ----
  master: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-body)',
  },
  masterStrip: {width: '100%', flex: 1, borderInlineStartWidth: 0},
  loud: {width: '100%', textAlign: 'center'},
  loudValue: {
    fontSize: 22,
    lineHeight: '26px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: '-0.01em',
  },
  loudGood: {color: 'var(--color-text-success)'},
  loudBad: {color: 'var(--color-text-error)'},
  limiter: {width: '100%', marginBlockStart: 12},
  limiterRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
  },
  limiterWell: {
    position: 'relative',
    height: 8,
    marginBlockStart: 4,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#0a0c0e',
  },
  limiterFill: {
    position: 'absolute',
    inset: 1,
    borderRadius: 2,
    backgroundColor: '#f2a13a',
    transformOrigin: '100% 50%',
    transform: 'scaleX(0)',
  },

  // ---- channel panel ----
  panel: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  panelHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 44,
    flexShrink: 0,
    paddingInline: 16,
    fontSize: 14,
    fontWeight: 600,
  },
  dot: {width: 9, height: 9, borderRadius: 3, flexShrink: 0},
  panelBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
    overflowY: 'auto',
    minHeight: 0,
    paddingInline: 16,
    paddingBlock: '2px 20px',
  },
  sectionHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
    marginBlockEnd: 6,
    fontSize: 13,
    fontWeight: 600,
  },
  graph: {
    position: 'relative',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#0c0f12',
    touchAction: 'none',
  },
  graphSvg: {display: 'block', width: '100%', height: '100%'},
  node: {
    position: 'absolute',
    width: 28,
    height: 28,
    marginInlineStart: -14,
    marginBlockStart: -14,
    borderRadius: 14,
    display: 'grid',
    placeItems: 'center',
    cursor: 'grab',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid #ffffff'},
    '::before': {
      content: '""',
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: '#ffffff',
      boxShadow: '0 0 0 3px rgba(88,211,191,.45)',
    },
  },
  hz: {
    position: 'absolute',
    insetBlockEnd: 4,
    paddingInlineStart: 4,
    fontSize: 11,
    lineHeight: '14px',
    color: '#9aa4ad',
    pointerEvents: 'none',
  },
  dim: {opacity: 0.45},
  bands: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    marginBlockStart: 8,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
  },
  compRow: {
    display: 'grid',
    gridTemplateColumns: '104px minmax(0, 1fr)',
    gap: 14,
    alignItems: 'center',
  },
  stack: {display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0},

  // ---- transport ----
  transport: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto auto minmax(0, 1fr)', [NARROW]: 'auto minmax(0, 1fr)'},
    alignItems: 'center',
    gap: {default: 14, [NARROW]: 8},
    height: 76,
    paddingInline: {default: 14, [NARROW]: 10},
  },
  screen: {
    display: {default: 'block', [NARROW]: 'none'},
    width: 106,
    height: 60,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#0a0c0e',
  },
  art: {display: 'block', width: '100%', height: '100%'},
  time: {
    fontSize: 14,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    paddingInlineStart: 6,
    display: {default: 'inline', [NARROW]: 'none'},
  },
  overview: {
    position: 'relative',
    height: 60,
    borderRadius: 6,
    backgroundColor: 'var(--mx-slot)',
    overflow: 'hidden',
    cursor: 'pointer',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  scene: {
    position: 'absolute',
    insetBlockStart: 0,
    height: '100%',
    boxSizing: 'border-box',
    paddingInline: 7,
    paddingBlock: 3,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border-emphasized)',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  wave: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 2,
    width: '100%',
    height: {default: 34, [NARROW]: 56},
  },
  now: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--mx-brand)',
    pointerEvents: 'none',
  },
  sheet: {paddingBlockStart: 14},
});

const TINT = {dialogue: s.dialogue, music: s.music, effects: s.effects, ambience: s.ambience};

// ============= HARDWARE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#0f6d63" />
      <g stroke="#bff3e7" strokeWidth="2" strokeLinecap="round">
        <path d="M7.5 6v14M13 6v14M18.5 6v14" opacity="0.45" />
      </g>
      <g fill="#fff">
        <rect x="4.8" y="13" width="5.4" height="3.4" rx="1.2" />
        <rect x="10.3" y="7.6" width="5.4" height="3.4" rx="1.2" />
        <rect x="15.8" y="11" width="5.4" height="3.4" rx="1.2" />
      </g>
    </svg>
  );
}

function arc(from: number, to: number, r: number): string {
  const at = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return \`\${(19 + r * Math.cos(a)).toFixed(2)} \${(19 + r * Math.sin(a)).toFixed(2)}\`;
  };
  const [a, b] = from < to ? [from, to] : [to, from];
  return \`M\${at(a)}A\${r} \${r} 0 \${b - a > 180 ? 1 : 0} 1 \${at(b)}\`;
}

/** Drag up or down to turn. Double click to center. */
function Knob({
  label,
  value,
  min,
  max,
  rest,
  show,
  color,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  rest: number;
  show: (v: number) => string;
  color: string;
  onChange: (v: number) => void;
}) {
  const from = useRef({y: 0, v: 0});
  const turn = (v: number) => ((v - min) / (max - min)) * 270 - 135;
  const onKey = (e: ReactKeyboardEvent) => {
    const d = {ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1}[e.key];
    if (d == null) return;
    e.preventDefault();
    onChange(clamp(value + d * (e.shiftKey ? 10 : 2), min, max));
  };
  return (
    <div {...stylex.props(s.knobBox)}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
        aria-valuetext={show(value)}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          from.current = {y: e.clientY, v: value};
        }}
        onPointerMove={e => {
          if (e.buttons === 1)
            onChange(
              clamp(
                Math.round(from.current.v + ((from.current.y - e.clientY) / 140) * (max - min)),
                min,
                max,
              ),
            );
        }}
        onDoubleClick={() => onChange(rest)}
        onKeyDown={onKey}
        {...stylex.props(s.knob)}>
        <svg viewBox="0 0 38 38" width="38" height="38" aria-hidden="true">
          <path
            d={arc(-135, 135, 17)}
            fill="none"
            stroke="var(--color-border-emphasized)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {Math.abs(value - rest) >= 1 && (
            <path
              d={arc(turn(rest), turn(value), 17)}
              fill="none"
              stroke={color}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}
          <circle cx="19" cy="19" r="12.5" fill="var(--mx-knob)" stroke="var(--mx-knob-edge)" />
          <path
            d="M19 8.8v6"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            transform={\`rotate(\${turn(value)} 19 19)\`}
          />
        </svg>
      </div>
      <span {...stylex.props(s.small)}>{show(value)}</span>
    </div>
  );
}

const FADER_MARKS = [10, 5, 0, -5, -10, -20, -30, -40];

function Fader({
  label,
  value,
  color,
  onChange,
}: {
  label: string;
  value: number;
  color: string;
  onChange: (db: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const grip = useRef(0);
  const at = dbToTravel(value);
  const travel = () => (box.current?.clientHeight ?? 200) - 28;
  const set = (t: number) => {
    const db = travelToDb(t);
    onChange(db < -60 ? -70 : Math.abs(db) < 0.35 ? 0 : Math.round(db * 10) / 10);
  };
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={-70}
      aria-valuemax={10}
      aria-valuenow={value}
      aria-valuetext={\`\${showDb(value)} dB\`}
      onPointerDown={e => {
        const top = e.currentTarget.getBoundingClientRect().top + 14;
        const y = 1 - (e.clientY - top) / travel();
        const isOnCap = Math.abs(y - at) * travel() < 18;
        grip.current = isOnCap ? y - at : 0;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (!isOnCap) set(y);
      }}
      onPointerMove={e => {
        if (e.buttons !== 1) return;
        const top = e.currentTarget.getBoundingClientRect().top + 14;
        set(1 - (e.clientY - top) / travel() - grip.current);
      }}
      onDoubleClick={() => onChange(0)}
      onKeyDown={e => {
        const d = {ArrowUp: 0.5, ArrowDown: -0.5, PageUp: 3, PageDown: -3}[e.key];
        if (d == null) return;
        e.preventDefault();
        onChange(clamp(value + d, -70, 10));
      }}
      {...stylex.props(s.fader)}>
      <span {...stylex.props(s.marks)}>
        {FADER_MARKS.map(m => (
          <span key={m}>
            <span {...stylex.props(s.markLine)} style={{top: \`\${(1 - dbToTravel(m)) * 100}%\`}} />
            <span {...stylex.props(s.markText)} style={{top: \`\${(1 - dbToTravel(m)) * 100}%\`}}>
              {Math.abs(m)}
            </span>
          </span>
        ))}
      </span>
      <span {...stylex.props(s.rail)} />
      <span {...stylex.props(s.marks)} style={{pointerEvents: 'none'}}>
        <span {...stylex.props(s.cap)} style={{top: \`\${(1 - at) * 100}%\`}}>
          <span {...stylex.props(s.capLine)} style={{backgroundColor: color}} />
        </span>
      </span>
    </div>
  );
}

/** Lit by the page's meter loop, which finds it by data-meter. */
function Meters({id, isWide = false}: {id: string; isWide?: boolean}) {
  return (
    <div aria-hidden="true" {...stylex.props(s.meters, isWide && s.metersWide)}>
      {['left', 'right'].map(side => (
        <span key={side} {...stylex.props(s.meter)}>
          <span data-meter={\`\${id}:\${side}\`} {...stylex.props(s.meterCover)} />
          <span {...stylex.props(s.meterCells)} />
          <span data-peak={\`\${id}:\${side}\`} {...stylex.props(s.meterPeak)} />
        </span>
      ))}
    </div>
  );
}

function curvePath(values: number[], width: number, height: number, span: number): string {
  return values
    .map(
      (v, i) =>
        \`\${i === 0 ? 'M' : 'L'}\${((i / (values.length - 1)) * width).toFixed(1)} \${(height / 2 - (v / span) * (height / 2)).toFixed(1)}\`,
    )
    .join('');
}

function areaPath(shape: number[], width: number, height: number): string {
  const n = shape.length - 1;
  const y = (db: number) => dbToMeter(db) * (height / 2 - 1);
  const top = shape.map(
    (v, i) => \`\${((i / n) * width).toFixed(1)} \${(height / 2 - y(v)).toFixed(1)}\`,
  );
  const low = shape
    .map((v, i) => \`\${((i / n) * width).toFixed(1)} \${(height / 2 + y(v)).toFixed(1)}\`)
    .reverse();
  return \`M\${top.join('L')}L\${low.join('L')}Z\`;
}

// ============= CHANNEL PANEL =============

type BandKey = 'low' | 'mid' | 'high';
const BAND_NAMES: Record<BandKey, string> = {low: 'Low', mid: 'Mid', high: 'High'};
const LIMITS: Record<BandKey, [number, number]> = {
  low: [40, 500],
  mid: [200, 6000],
  high: [2000, 16000],
};
const freqAt = (x: number) => 30 * 600 ** x;
const atFreq = (hz: number) => Math.log(hz / 30) / Math.log(600);
const showHz = (hz: number) =>
  hz >= 1000 ? \`\${(hz / 1000).toFixed(1)} kHz\` : \`\${Math.round(hz)} Hz\`;

function EqGraph({
  channel,
  onChange,
}: {
  channel: Channel;
  onChange: (patch: Partial<Channel>) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const values = eqCurve(channel, 90);
  const line = curvePath(values, 272, 150, 15);
  const move = (key: BandKey, x: number, y: number) => {
    const b = box.current?.getBoundingClientRect();
    if (b == null) return;
    const [lo, hi] = LIMITS[key];
    const freq = clamp(freqAt(clamp((x - b.left) / b.width, 0, 1)), lo, hi);
    const gain = clamp((0.5 - (y - b.top) / b.height) * 30, -12, 12);
    onChange({
      [key]: {freq: Math.round(freq), gain: Math.abs(gain) < 0.4 ? 0 : Math.round(gain * 10) / 10},
    } as Partial<Channel>);
  };
  return (
    <>
      <div ref={box} {...stylex.props(s.graph, !channel.hasEq && s.dim)} style={{height: 150}}>
        <svg
          viewBox="0 0 272 150"
          preserveAspectRatio="none"
          aria-hidden="true"
          {...stylex.props(s.graphSvg)}>
          {[100, 1000, 10000].map(hz => (
            <path
              key={hz}
              d={\`M\${atFreq(hz) * 272} 0V150\`}
              stroke="#fff"
              strokeOpacity="0.12"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {[-10, -5, 0, 5, 10].map(db => (
            <path
              key={db}
              d={\`M0 \${75 - db * 5}H272\`}
              stroke="#fff"
              strokeOpacity={db === 0 ? 0.28 : 0.09}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={\`\${line}L272 75L0 75Z\`} fill="#58d3bf" fillOpacity="0.2" />
          <path
            d={line}
            fill="none"
            stroke="#7fe6d4"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {[100, 1000, 10000].map(hz => (
          <span
            key={hz}
            aria-hidden="true"
            {...stylex.props(s.hz)}
            style={{left: \`\${atFreq(hz) * 100}%\`}}>
            {hz >= 1000 ? \`\${hz / 1000}k\` : hz}
          </span>
        ))}
        {(['low', 'mid', 'high'] as BandKey[]).map(key => {
          const band = channel[key];
          return (
            <span
              key={key}
              role="slider"
              tabIndex={0}
              aria-label={\`\${BAND_NAMES[key]} band\`}
              aria-valuemin={-12}
              aria-valuemax={12}
              aria-valuenow={band.gain}
              aria-valuetext={\`\${showDb(band.gain)} dB at \${showHz(band.freq)}\`}
              onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={e => {
                if (e.buttons === 1) move(key, e.clientX, e.clientY);
              }}
              onDoubleClick={() => onChange({[key]: {...band, gain: 0}} as Partial<Channel>)}
              onKeyDown={e => {
                const [lo, hi] = LIMITS[key];
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  onChange({
                    [key]: {
                      ...band,
                      gain: clamp(band.gain + (e.key === 'ArrowUp' ? 0.5 : -0.5), -12, 12),
                    },
                  } as Partial<Channel>);
                }
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  onChange({
                    [key]: {
                      ...band,
                      freq: Math.round(
                        clamp(band.freq * (e.key === 'ArrowRight' ? 1.06 : 0.943), lo, hi),
                      ),
                    },
                  } as Partial<Channel>);
                }
              }}
              {...stylex.props(s.node)}
              style={{left: \`\${atFreq(band.freq) * 100}%\`, top: \`\${50 - band.gain * 3.333}%\`}}
            />
          );
        })}
      </div>
      <div {...stylex.props(s.bands)}>
        {(['low', 'mid', 'high'] as BandKey[]).map(key => (
          <span key={key}>
            <span {...stylex.props(s.small)} style={{display: 'block'}}>
              {showHz(channel[key].freq)}
            </span>
            {showDb(channel[key].gain)} dB
          </span>
        ))}
      </div>
    </>
  );
}

function CompGraph({channel}: {channel: Channel}) {
  const x = (db: number) => ((db + 60) / 60) * 104;
  const knee = channel.threshold;
  const top = knee + (0 - knee) / channel.ratio;
  return (
    <div {...stylex.props(s.graph, !channel.hasComp && s.dim)} style={{height: 104}}>
      <svg viewBox="0 0 104 104" aria-hidden="true" {...stylex.props(s.graphSvg)}>
        <path d="M0 104L104 0" stroke="#fff" strokeOpacity="0.22" strokeDasharray="3 3" />
        <path d={\`M\${x(knee)} 0V104\`} stroke="#fff" strokeOpacity="0.2" />
        <path
          d={\`M0 104L\${x(knee)} \${104 - x(knee)}L104 \${104 - x(top)}\`}
          fill="none"
          stroke="#7fe6d4"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx={x(knee)} cy={104 - x(knee)} r="3.5" fill="#fff" />
      </svg>
    </div>
  );
}

function ChannelPanel({
  channel,
  onChange,
}: {
  channel: Channel;
  onChange: (patch: Partial<Channel>) => void;
}) {
  return (
    <>
      <div {...stylex.props(s.panelHead)}>
        <span {...stylex.props(s.dot)} style={{backgroundColor: \`var(--mx-\${channel.bus})\`}} />
        {channel.name}
      </div>
      <div {...stylex.props(s.panelBody)}>
        <section>
          <div {...stylex.props(s.sectionHead)}>
            Equalizer
            <Switch
              label="Equalizer"
              isLabelHidden
              size="sm"
              value={channel.hasEq}
              onChange={v => onChange({hasEq: v})}
            />
          </div>
          <EqGraph channel={channel} onChange={onChange} />
        </section>
        <section>
          <div {...stylex.props(s.sectionHead)}>
            Compressor
            <Switch
              label="Compressor"
              isLabelHidden
              size="sm"
              value={channel.hasComp}
              onChange={v => onChange({hasComp: v})}
            />
          </div>
          <div {...stylex.props(s.compRow)}>
            <CompGraph channel={channel} />
            <div {...stylex.props(s.stack)}>
              <Slider
                label="Threshold"
                min={-48}
                max={0}
                value={channel.threshold}
                isDisabled={!channel.hasComp}
                valueDisplay="text"
                formatValue={(v: number) => \`\${showDb(v).replace('.0', '')} dB\`}
                onChange={(v: number) => onChange({threshold: v})}
              />
              <Slider
                label="Ratio"
                min={1}
                max={10}
                step={0.5}
                value={channel.ratio}
                isDisabled={!channel.hasComp}
                valueDisplay="text"
                formatValue={(v: number) => \`\${v}:1\`}
                onChange={(v: number) => onChange({ratio: v})}
              />
            </div>
          </div>
        </section>
        <section {...stylex.props(s.stack)}>
          <Slider
            label="Send to harbor reverb"
            min={-60}
            max={0}
            value={channel.send}
            valueDisplay="text"
            formatValue={(v: number) => (v <= -60 ? 'Off' : \`\${showDb(v).replace('.0', '')} dB\`)}
            onChange={(v: number) => onChange({send: v})}
          />
          <Selector
            label="Goes to"
            value={channel.bus}
            options={BUSES.map(b => ({value: b.id, label: \`\${b.name} bus\`}))}
            onChange={v => onChange({bus: v as BusId})}
          />
          <Selector
            label="Automation"
            value={channel.automation}
            options={AUTOMATION}
            onChange={v => onChange({automation: v})}
          />
        </section>
      </div>
    </>
  );
}

// ============= PAGE =============

export default function VideoEditorAudioMixerPage() {
  const [mix, setMix] = useState<Mix>({channels: CHANNELS, buses: START_BUSES, master: 0});
  const [picked, setPicked] = useState<StripId>('narrator');
  const [time, setTime] = useState(24.6);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMono, setIsMono] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const isSmall = useMediaQuery('(max-width: 1179px)');
  const isPhone = useMediaQuery('(max-width: 759px)');
  const root = useRef<HTMLDivElement>(null);
  const peaks = useRef(new Map<string, number>());
  const toast = useToast();

  const prepared = useMemo(() => prepare(mix), [mix]);
  const loud = useMemo(() => loudnessOf(prepared), [prepared]);
  const channel = mix.channels.find(c => c.id === picked) ?? mix.channels[0];
  const isOnTarget = Math.abs(loud.integrated + 23) <= 1;

  const patch = (id: StripId, change: Partial<Channel>) =>
    setMix(m => ({...m, channels: m.channels.map(c => (c.id === id ? {...c, ...change} : c))}));
  const patchBus = (id: BusId, change: Partial<Bus>) =>
    setMix(m => ({...m, buses: m.buses.map(b => (b.id === id ? {...b, ...change} : b))}));

  /** Writes one moment of the mix straight to the meters, without a render. */
  const paint = useCallback(
    (t: number, fall: number) => {
      const el = root.current;
      if (el == null) return;
      const readings = readMix(prepared, t);
      if (isMono) {
        const m = readings.master;
        const both = toDb((toPower(m.left) + toPower(m.right)) / 2);
        readings.master = {...m, left: both, right: both};
      }
      for (const cover of el.querySelectorAll<HTMLElement>('[data-meter]')) {
        const key = cover.dataset.meter ?? '';
        const [id, side] = key.split(':');
        const at = dbToMeter(readings[id]?.[side as 'left' | 'right'] ?? FLOOR);
        cover.style.transform = \`scaleY(\${1 - at})\`;
        const held = fall === 0 ? at : Math.max(at, (peaks.current.get(key) ?? 0) - fall);
        peaks.current.set(key, held);
        const peak = cover.parentElement?.querySelector<HTMLElement>('[data-peak]');
        if (peak != null) {
          peak.style.bottom = \`\${Math.min(98.5, held * 100)}%\`;
          peak.style.opacity = held > 0.02 ? '1' : '0';
        }
      }
      const cut = readings.master.cut;
      const fill = el.querySelector<HTMLElement>('[data-limiter]');
      if (fill != null) fill.style.transform = \`scaleX(\${clamp(cut / 9, 0, 1)})\`;
      const text = el.querySelector<HTMLElement>('[data-limiter-text]');
      if (text != null) text.textContent = cut < 0.05 ? '0.0' : \`\\u2212\${cut.toFixed(1)}\`;
    },
    [prepared, isMono],
  );

  const now = useRef(time);
  now.current = time;
  useEffect(() => {
    if (!isPlaying) paint(time, 0);
  }, [paint, time, isPlaying]);
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last: number | null = null;
    let shown = 0;
    let at = now.current;
    const tick = (stamp: number) => {
      const step = last == null ? 0 : (stamp - last) / 1000;
      last = stamp;
      at = (at + step) % LENGTH;
      paint(at, step * 0.35);
      // The meters run every frame. The clock and playhead need fewer renders.
      if (stamp - shown > 60) {
        shown = stamp;
        setTime(at);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, paint]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== ' ' || el.closest('button, input, [role="listbox"], [role="combobox"], dialog'))
        return;
      e.preventDefault();
      setIsPlaying(v => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pick = (id: StripId) => {
    setPicked(id);
    if (isSmall) setIsSheetOpen(true);
  };
  const seekTo = (clientX: number, el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    setTime(clamp(((clientX - b.left) / b.width) * LENGTH, 0, LENGTH - 0.05));
  };
  const scene = [...SCENES].reverse().find(x => time >= x.at) ?? SCENES[0];

  const strip = (c: Channel) => {
    const color = \`var(--mx-\${c.bus})\`;
    const isPicked = c.id === picked && !isSmall;
    const slots: Array<{name: string; isOn: boolean; key: 'hasEq' | 'hasComp' | 'hasThird'}> = [
      {name: 'EQ', isOn: c.hasEq, key: 'hasEq'},
      {name: 'Comp', isOn: c.hasComp, key: 'hasComp'},
      {name: c.third, isOn: c.hasThird, key: 'hasThird'},
    ];
    return (
      <div
        key={c.id}
        role="group"
        aria-label={c.name}
        {...stylex.props(s.strip, isPicked && s.stripOn)}>
        <div {...stylex.props(s.slots)}>
          {slots.map(x => (
            <button
              key={x.key}
              type="button"
              aria-pressed={x.isOn}
              aria-label={\`\${x.name} on \${c.name}\`}
              onClick={() => patch(c.id, {[x.key]: !x.isOn} as Partial<Channel>)}
              {...stylex.props(s.slot, !x.isOn && s.slotOff)}>
              <span {...stylex.props(s.lamp, x.isOn && s.lampOn)} />
              <span {...stylex.props(s.cut)}>{x.name}</span>
            </button>
          ))}
        </div>
        <svg
          viewBox="0 0 72 34"
          preserveAspectRatio="none"
          aria-hidden="true"
          {...stylex.props(s.thumb)}>
          <path
            d="M0 17H72"
            stroke="var(--color-border-emphasized)"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={curvePath(eqCurve(c, 30), 72, 34, 13)}
            fill="none"
            stroke={c.hasEq ? color : 'var(--color-border-emphasized)'}
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <Knob
          label={\`\${c.name} pan\`}
          value={c.pan}
          min={-100}
          max={100}
          rest={0}
          show={showPan}
          color={color}
          onChange={v => patch(c.id, {pan: v})}
        />
        <div {...stylex.props(s.switches)}>
          <button
            type="button"
            aria-pressed={c.isMuted}
            aria-label={\`Mute \${c.name}\`}
            title="Mute"
            onClick={() => patch(c.id, {isMuted: !c.isMuted})}
            {...stylex.props(s.lampButton, c.isMuted && s.muteOn)}>
            M
          </button>
          <button
            type="button"
            aria-pressed={c.isSolo}
            aria-label={\`Solo \${c.name}\`}
            title="Solo"
            onClick={() => patch(c.id, {isSolo: !c.isSolo})}
            {...stylex.props(s.lampButton, c.isSolo && s.soloOn)}>
            S
          </button>
        </div>
        <div {...stylex.props(s.bay)}>
          <Fader
            label={\`\${c.name} level\`}
            value={c.level}
            color={color}
            onChange={v => patch(c.id, {level: v})}
          />
          <Meters id={c.id} />
        </div>
        <span {...stylex.props(s.readout)}>{showDb(c.level)}</span>
        <button
          type="button"
          aria-pressed={c.id === picked}
          onClick={() => pick(c.id)}
          {...stylex.props(s.plate, s.cut, TINT[c.bus], isPicked && s.plateOn)}>
          {c.name}
        </button>
      </div>
    );
  };

  const busStrip = (b: Bus) => {
    const color = \`var(--mx-\${b.id})\`;
    const feeds = mix.channels.filter(c => c.bus === b.id);
    return (
      <div key={b.id} role="group" aria-label={\`\${b.name} bus\`} {...stylex.props(s.strip)}>
        <div {...stylex.props(s.slots)} style={{height: 72}}>
          {feeds.slice(0, 3).map((c, i) => (
            <button
              key={c.id}
              type="button"
              aria-label={\`Open \${c.name}\`}
              onClick={() => pick(c.id)}
              {...stylex.props(s.slot)}>
              <span {...stylex.props(s.cut)}>
                {i === 2 && feeds.length > 3 ? \`\${feeds.length - 2} more\` : c.name}
              </span>
            </button>
          ))}
          {feeds.length === 0 && <span {...stylex.props(s.small)}>No tracks</span>}
        </div>
        <svg
          viewBox="0 0 72 34"
          preserveAspectRatio="none"
          aria-hidden="true"
          {...stylex.props(s.thumb)}>
          <path d={areaPath(busShapes[b.id], 72, 34)} fill={color} fillOpacity="0.55" />
        </svg>
        <Knob
          label={\`\${b.name} width\`}
          value={b.width}
          min={0}
          max={200}
          rest={100}
          show={v => \`\${Math.round(v)}%\`}
          color={color}
          onChange={v => patchBus(b.id, {width: v})}
        />
        <div {...stylex.props(s.switches, s.one)}>
          <button
            type="button"
            aria-pressed={b.isMuted}
            aria-label={\`Mute \${b.name} bus\`}
            title="Mute"
            onClick={() => patchBus(b.id, {isMuted: !b.isMuted})}
            {...stylex.props(s.lampButton, b.isMuted && s.muteOn)}>
            M
          </button>
        </div>
        <div {...stylex.props(s.bay)}>
          <Fader
            label={\`\${b.name} bus level\`}
            value={b.level}
            color={color}
            onChange={v => patchBus(b.id, {level: v})}
          />
          <Meters id={b.id} />
        </div>
        <span {...stylex.props(s.readout)}>{showDb(b.level)}</span>
        <span
          {...stylex.props(s.plate, s.cut, TINT[b.id])}
          style={{cursor: 'default', boxSizing: 'border-box'}}>
          {b.name}
        </span>
      </div>
    );
  };

  const busShapes = useMemo(() => {
    const out: Record<BusId, number[]> = {dialogue: [], music: [], effects: [], ambience: []};
    for (let i = 0; i < 48; i++) {
      const m = readMix(prepared, (i / 47) * (LENGTH - 0.1));
      for (const b of BUSES) out[b.id].push(Math.max(m[b.id].left, m[b.id].right));
    }
    return out;
  }, [prepared]);

  const soloed = mix.channels.filter(c => c.isSolo);

  return (
    <Layout
      ref={root}
      height="fill"
      style={{...BRAND, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              Harbor Light
            </Heading>
            <span {...stylex.props(s.quiet, s.wide)}>Mix 3, 48 kHz</span>
            <span {...stylex.props(s.gap)} />
            {soloed.length > 0 && (
              <Button
                label={
                  soloed.length === 1
                    ? \`Unsolo \${soloed[0].name}\`
                    : \`Unsolo \${soloed.length} tracks\`
                }
                variant="secondary"
                size="sm"
                onClick={() =>
                  setMix(m => ({...m, channels: m.channels.map(c => ({...c, isSolo: false}))}))
                }
              />
            )}
            <ToggleButton
              label="Mono"
              tooltip="Listen in mono"
              isPressed={isMono}
              onPressedChange={setIsMono}
            />
            <Button
              label="Bounce mix"
              variant="primary"
              onClick={() =>
                toast({
                  body: isOnTarget
                    ? \`Bounced at \${showDb(loud.integrated)} LUFS\`
                    : \`Bounced at \${showDb(loud.integrated)} LUFS. Broadcast wants \\u221223, give or take 1.\`,
                })
              }
            />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.frame)}>
            <div {...stylex.props(s.desk)}>
              {BUSES.map(b => {
                const members = mix.channels.filter(c => c.bus === b.id);
                if (members.length === 0) return null;
                return (
                  <section
                    key={b.id}
                    aria-label={\`\${b.name} tracks\`}
                    {...stylex.props(s.group)}
                    style={{flex: \`\${members.length} 0 auto\`}}>
                    <div {...stylex.props(s.caption, TINT[b.id])}>{b.name}</div>
                    <div {...stylex.props(s.strips)}>{members.map(strip)}</div>
                  </section>
                );
              })}
              <section
                aria-label="Buses"
                {...stylex.props(s.group)}
                style={{flex: '4 0 auto', borderInlineEndWidth: 0}}>
                <div {...stylex.props(s.caption)}>Buses</div>
                <div {...stylex.props(s.strips)}>{mix.buses.map(busStrip)}</div>
              </section>
            </div>
            <section aria-label="Master" {...stylex.props(s.master)}>
              <div {...stylex.props(s.caption)}>Master</div>
              <div {...stylex.props(s.strip, s.masterStrip)}>
                <div {...stylex.props(s.loud)} aria-live="polite">
                  <div {...stylex.props(s.loudValue, isOnTarget ? s.loudGood : s.loudBad)}>
                    {showDb(loud.integrated)}
                  </div>
                  <div {...stylex.props(s.small)}>LUFS</div>
                  <div {...stylex.props(s.small)}>
                    {isOnTarget ? 'On target' : loud.integrated > -23 ? 'Too loud' : 'Too quiet'}
                  </div>
                </div>
                <div {...stylex.props(s.limiter)}>
                  <div {...stylex.props(s.limiterRow)}>
                    <span>Limiter</span>
                    <span data-limiter-text>0.0</span>
                  </div>
                  <div {...stylex.props(s.limiterWell)}>
                    <span data-limiter {...stylex.props(s.limiterFill)} />
                  </div>
                </div>
                <div {...stylex.props(s.bay)}>
                  <Fader
                    label="Master level"
                    value={mix.master}
                    color="var(--mx-brand)"
                    onChange={v => setMix(m => ({...m, master: v}))}
                  />
                  <Meters id="master" isWide />
                </div>
                <span {...stylex.props(s.readout)}>{showDb(mix.master)}</span>
                <span
                  {...stylex.props(s.plate)}
                  style={{
                    cursor: 'default',
                    boxSizing: 'border-box',
                    backgroundColor: 'var(--mx-brand)',
                    color: 'var(--color-background-surface)',
                  }}>
                  Main out
                </span>
              </div>
            </section>
            {!isSmall && (
              <aside aria-label="Channel" {...stylex.props(s.panel)}>
                <ChannelPanel channel={channel} onChange={change => patch(channel.id, change)} />
              </aside>
            )}
          </div>
          <BottomSheet
            isOpen={isSmall && isSheetOpen}
            onOpenChange={setIsSheetOpen}
            label={channel.name}
            padding={0}>
            <div {...stylex.props(s.sheet)}>
              <ChannelPanel channel={channel} onChange={change => patch(channel.id, change)} />
            </div>
          </BottomSheet>
        </LayoutContent>
      }
      footer={
        <LayoutFooter hasDivider padding={0}>
          <div {...stylex.props(s.transport)}>
            <div {...stylex.props(s.screen)}>
              <svg
                viewBox="0 0 640 360"
                preserveAspectRatio="xMidYMid slice"
                role="img"
                aria-label={\`Picture: \${scene.name}\`}
                {...stylex.props(s.art)}>
                <use href={\`#shot-\${scene.shot}\`} width="640" height="360" />
              </svg>
            </div>
            <div {...stylex.props(s.row)}>
              <IconButton
                label="Back to start"
                tooltip="Back to start"
                variant="ghost"
                icon={<Icon icon={SkipBackIcon} size="sm" />}
                onClick={() => setTime(0)}
              />
              <IconButton
                label={isPlaying ? 'Pause' : 'Play'}
                variant="secondary"
                icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                onClick={() => setIsPlaying(!isPlaying)}
              />
              <span {...stylex.props(s.time)}>{clock(time)}</span>
            </div>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Playhead"
              aria-valuemin={0}
              aria-valuemax={LENGTH}
              aria-valuenow={Math.round(time)}
              aria-valuetext={\`\${clock(time)}, \${scene.name}\`}
              onPointerDown={e => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setIsPlaying(false);
                seekTo(e.clientX, e.currentTarget);
              }}
              onPointerMove={e => {
                if (e.buttons === 1) seekTo(e.clientX, e.currentTarget);
              }}
              onKeyDown={e => {
                if (e.key === 'ArrowLeft') setTime(Math.max(0, time - 1));
                if (e.key === 'ArrowRight') setTime(Math.min(LENGTH - 0.05, time + 1));
              }}
              {...stylex.props(s.overview)}>
              <svg
                viewBox="0 0 600 60"
                preserveAspectRatio="none"
                aria-hidden="true"
                {...stylex.props(s.wave)}>
                <path d={areaPath(loud.shape, 600, 60)} fill="var(--mx-brand)" fillOpacity="0.5" />
              </svg>
              {!isPhone &&
                SCENES.map((x, i) => (
                  <span
                    key={x.name}
                    {...stylex.props(s.scene)}
                    style={{
                      left: \`\${(x.at / LENGTH) * 100}%\`,
                      width: \`\${(((SCENES[i + 1]?.at ?? LENGTH) - x.at) / LENGTH) * 100}%\`,
                    }}>
                    {x.name}
                  </span>
                ))}
              <span {...stylex.props(s.now)} style={{left: \`\${(time / LENGTH) * 100}%\`}} />
            </div>
          </div>
        </LayoutFooter>
      }
    />
  );
}
`;export{e as default};