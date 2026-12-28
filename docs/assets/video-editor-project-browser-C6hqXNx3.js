var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Project Browser: the front door of an editing suite.
 *
 * Frame: LayoutHeader 52 (studio, search, New project) | LayoutPanel start 232
 * (stage filters with counts, storage meter) | LayoutContent (open project
 * band with its reels, then the wall of project cards).
 *
 * Every card carries the project's real timeline as a strip under the poster.
 * Moving the pointer across a card scrubs that strip. Selecting a card swaps
 * the band on top, archiving one moves its gigabytes off the working drive,
 * and New project adds a card that opens empty.
 *
 * Responsive contract:
 * - >=1080px: rail, band (poster beside reels), cards three or four across.
 * - 760 to 1079px: rail collapses into chips above the band.
 * - <760px: one column, band stacks, storage meter moves to the end.
 *
 * Color policy: posters and timeline strips are picture and stay dark in both
 * schemes. Everything else is Astryx tokens.
 *
 * Fixture policy: fixed projects, reels, sizes and dates. No clocks, no network.
 */

import {
  useMemo,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CopyIcon,
  FilmIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
} from 'lucide-react';

// ============= FOOTAGE =============
// Colors are literal here: this is picture, not chrome.

const PINES: Array<[number, number, number]> = [
  [34, 318, 1.5],
  [78, 336, 1.9],
  [128, 306, 1.1],
  [508, 300, 1.2],
  [548, 322, 1.7],
  [592, 308, 1.4],
  [626, 338, 2],
  [464, 288, 0.8],
];
const LANTERNS: Array<[number, number, number, string]> = [
  [46, 74, 1.1, '#ff9a4a'],
  [128, 96, 0.9, '#ffcf6b'],
  [208, 104, 1.05, '#ff7a55'],
  [292, 98, 0.85, '#ffcf6b'],
  [372, 92, 1.15, '#ff9a4a'],
  [456, 102, 0.9, '#ff7a55'],
  [536, 88, 1.05, '#ffcf6b'],
  [606, 66, 0.9, '#ff9a4a'],
];
const KELP: Array<[number, number, number, string]> = [
  [70, 1.25, 1, '#0f4a45'],
  [150, 0.95, -1, '#17635a'],
  [222, 0.7, 1, '#2a8371'],
  [438, 0.8, -1, '#2a8371'],
  [506, 1.05, 1, '#17635a'],
  [584, 1.35, -1, '#0f4a45'],
];
const FISH: Array<[number, number, number]> = [
  [300, 128, 1],
  [340, 116, 0.85],
  [334, 144, 0.95],
  [376, 132, 1.1],
  [372, 158, 0.8],
  [412, 146, 0.9],
  [410, 118, 0.7],
];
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
const MASTS = [
  [92, 70, 1],
  [170, 108, 0.7],
  [262, 40, 1.25],
  [372, 96, 0.8],
  [448, 62, 1.05],
  [548, 104, 0.72],
];

/** Every shot is drawn once here and re-used wherever a frame is shown. */
function Footage() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="ve-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b4562" />
          <stop offset="0.6" stopColor="#c98b74" />
          <stop offset="1" stopColor="#f3c48c" />
        </linearGradient>
        <linearGradient id="ve-alp" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f5c86" />
          <stop offset="0.55" stopColor="#93b7c9" />
          <stop offset="1" stopColor="#fbd9a8" />
        </linearGradient>
        <linearGradient id="ve-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#131033" />
          <stop offset="0.6" stopColor="#3b1f52" />
          <stop offset="1" stopColor="#7c3350" />
        </linearGradient>
        <radialGradient id="ve-lamp">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ff9a4a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ve-booth" cx="0.7" cy="0.35" r="0.9">
          <stop offset="0" stopColor="#a4552f" />
          <stop offset="0.5" stopColor="#4d2524" />
          <stop offset="1" stopColor="#190f17" />
        </radialGradient>
        <linearGradient id="ve-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4c4a52" />
          <stop offset="0.35" stopColor="#d8d4cf" />
          <stop offset="0.6" stopColor="#918d92" />
          <stop offset="1" stopColor="#2c2a32" />
        </linearGradient>
        <linearGradient id="ve-enamel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0f4d52" />
          <stop offset="0.3" stopColor="#2f949a" />
          <stop offset="0.7" stopColor="#1c747b" />
          <stop offset="1" stopColor="#0b3a40" />
        </linearGradient>
        <radialGradient id="ve-set" cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#ffd9b8" />
          <stop offset="1" stopColor="#ee9a74" />
        </radialGradient>
        <radialGradient id="ve-crust" cx="0.45" cy="0.2" r="0.95">
          <stop offset="0" stopColor="#eab268" />
          <stop offset="0.55" stopColor="#b86c2e" />
          <stop offset="1" stopColor="#5f2f16" />
        </radialGradient>
        <linearGradient id="ve-deep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fd6c4" />
          <stop offset="0.35" stopColor="#2b8f95" />
          <stop offset="1" stopColor="#06303f" />
        </linearGradient>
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
        <radialGradient id="hl-ball" cx="0.66" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#0a1218" stopOpacity="0.62" />
        </radialGradient>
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
        <symbol id="shot-traps" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-dusk)" />
          <circle cx="520" cy="196" r="120" fill="url(#hl-sun)" />
          <path d="M0 214c120-24 210-10 330-16 110-6 200-14 310-6v60H0z" fill="#5b5a72" opacity="0.8" />
          <rect y="236" width="640" height="124" fill="#3c3340" />
          <path d="M0 268h640M0 304h640M0 344h640" stroke="#201a24" strokeWidth="4" />
          <path d="M0 238h640" stroke="#c78b6d" strokeWidth="3" opacity="0.7" />
          {[
            [40, 206, '#4f7f6c'],
            [190, 206, '#a9553c'],
            [340, 206, '#4f7f6c'],
            [115, 112, '#c08a3e'],
            [265, 112, '#4a7488'],
            [190, 18, '#a9553c'],
          ].map(([x, y, c]) => (
            <g key={\`\${x}-\${y}\`} transform={\`translate(\${x} \${y})\`}>
              <path d="M0 92V34C0 12 14 2 34 2h76c20 0 34 10 34 32v58z" fill="#1b1720" opacity="0.72" />
              <path
                d="M12 92V34M30 92V8M48 92V4M66 92V4M84 92V4M102 92V4M120 92V10M134 92V30M0 74h144M0 56h144M0 38h144M6 20h132"
                stroke={String(c)}
                strokeWidth="2.6"
                opacity="0.8"
              />
              <path d="M48 92c4-24 14-34 24-34s20 10 24 34z" fill="#1b1720" stroke={String(c)} strokeWidth="3" />
              <path
                d="M0 92V34C0 12 14 2 34 2h76c20 0 34 10 34 32v58z"
                fill="none"
                stroke={String(c)}
                strokeWidth="6"
              />
            </g>
          ))}
          <g>
            <path d="M520 150c-10 40 6 70-4 110" stroke="#e8cf9e" strokeWidth="4" fill="none" />
            <rect x="496" y="236" width="44" height="84" rx="18" fill="#e4a12f" />
            <rect x="496" y="264" width="44" height="22" fill="#f3ead6" />
            <rect x="496" y="236" width="44" height="84" rx="18" fill="url(#hl-ball)" />
            <rect x="560" y="252" width="40" height="76" rx="17" fill="#c9402f" />
            <rect x="560" y="278" width="40" height="18" fill="#2d5d78" />
            <rect x="560" y="252" width="40" height="76" rx="17" fill="url(#hl-ball)" />
          </g>
        </symbol>
        <symbol id="shot-alpine" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-alp)" />
          <circle cx="486" cy="150" r="24" fill="#fff4d6" />
          <circle cx="486" cy="150" r="130" fill="url(#hl-sun)" opacity="0.8" />
          <path d="M0 220l70-58 44 26 70-70 60 62 52-32 74 60 80-64 60 44 70-52 60 48v90H0z" fill="#8fb0c4" opacity="0.8" />
          <path d="M96 276L288 58l206 218z" fill="#40607f" />
          <path d="M288 58l206 218H330l-26-70 14-44z" fill="#6f90a8" />
          <path d="M288 58l-66 74 26-6 14 20 22-24 8 22 18-14 20 22 10-20 26 4z" fill="#f5f6f0" />
          <path d="M288 58l78 78-26-4-10 20-20-22-6 4z" fill="#fff" />
          <path d="M0 268c90-40 170-30 250-14 110 22 240 20 390-34v140H0z" fill="#4e7a5a" />
          <path d="M0 304c110-34 220-10 320 6 120 20 220-6 320-36v86H0z" fill="#2f5a48" />
          <path
            d="M356 360c-10-22-60-28-54-46 6-16 74-14 66-32-6-12-44-12-40-24 2-6 14-8 22-10-2 4-10 6-10 10 0 10 54 12 58 28 4 22-52 22-44 38 8 14 54 16 66 36z"
            fill="#f0dcae"
          />
          {PINES.map(([x, y, k]) => (
            <g key={x} transform={\`translate(\${x} \${y}) scale(\${k})\`}>
              <path d="M0-46l10 16H5l10 15H8l11 17h-38l11-17h-7l10-15h-5z" fill="#143a34" />
              <path d="M0-46l10 16H5l10 15H8l11 17H0z" fill="#1f5145" />
              <path d="M-2 2h4v8h-4z" fill="#3a2a20" />
            </g>
          ))}
          <path d="M186 322l34-44 38 44z" fill="#f08a3c" />
          <path d="M220 278l38 44h-20z" fill="#b9551f" />
          <path d="M220 292l12 30h-24z" fill="#ffe2a0" />
        </symbol>
        <symbol id="shot-market" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-night)" />
          <g fill="#1d1540">
            <path d="M0 80h70v150H0zM84 48h86v182H84zM184 96h60v134h-60zM392 60h92v170h-92zM498 90h60v140h-60zM570 40h70v190h-70z" />
          </g>
          <g fill="#ffc86b" opacity="0.55">
            <path d="M98 66h10v12H98zM126 66h10v12h-10zM98 92h10v12H98zM410 80h10v12h-10zM438 80h10v12h-10zM438 106h10v12h-10zM590 62h10v12h-10zM590 92h10v12h-10zM18 104h10v12H18z" />
          </g>
          <path d="M0 262h640v98H0z" fill="#1c1230" />
          {[
            [20, '#d9473d', '#fbe6c8'],
            [230, '#2f8f86', '#fbe6c8'],
            [440, '#e0982d', '#fbe6c8'],
          ].map(([x, a, b]) => (
            <g key={x} transform={\`translate(\${x} 0)\`}>
              <rect x="10" y="182" width="160" height="106" fill="#5a2430" />
              <rect x="10" y="182" width="160" height="66" fill="#ffb95e" />
              <path d="M22 248v-30h18v30zM48 248v-22h22v22zM80 248v-36h14v36zM104 248v-20h24v20zM136 248v-30h18v30z" fill="#8a3a2c" />
              <path d="M4 246h172v44H4z" fill="#42192c" />
              <path d="M4 246h172v7H4z" fill="#ffd894" />
              {[0, 1, 2, 3, 4, 5].map(i => (
                <path
                  key={i}
                  d={\`M\${i * 30} 156h30v28c0 20-30 20-30 0z\`}
                  fill={String(i % 2 ? b : a)}
                />
              ))}
              <rect y="150" width="180" height="9" fill="#2a1230" />
            </g>
          ))}
          <path d="M0 42C160 118 480 118 640 34" fill="none" stroke="#0c0820" strokeWidth="3" />
          {LANTERNS.map(([x, y, k, c]) => (
            <g key={x} transform={\`translate(\${x} \${y}) scale(\${k})\`}>
              <circle r="52" fill="url(#ve-lamp)" />
              <path d="M0-26v10" stroke="#0c0820" strokeWidth="2.4" />
              <ellipse rx="17" ry="15" fill={c} />
              <ellipse rx="8" ry="15" fill="#ffe9b0" opacity="0.7" />
              <path d="M-8-16H8v4H-8zM-8 12H8v4H-8z" fill="#5a1f22" />
              <path d="M0 16v12" stroke={c} strokeWidth="3" />
            </g>
          ))}
          <g fill="#120a22">
            <circle cx="206" cy="232" r="13" />
            <path d="M182 330c-2-50 4-82 24-82s28 32 26 82z" />
            <circle cx="412" cy="240" r="12" />
            <path d="M390 330c-2-44 4-74 22-74s26 30 24 74z" />
            <circle cx="444" cy="258" r="9" />
            <path d="M430 330c-2-34 2-58 14-58s18 24 16 58z" />
          </g>
          <path
            d="M50 318h80M250 326h120M470 316h100M100 344h90M520 346h80"
            stroke="#ffb95e"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.45"
          />
        </symbol>
        <symbol id="shot-session" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-booth)" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <path key={i} d={\`M\${i * 84 - 10} 0h42v360h-42z\`} fill="#0f090e" opacity="0.22" />
          ))}
          <circle cx="470" cy="104" r="150" fill="url(#ve-lamp)" opacity="0.8" />
          <circle cx="470" cy="104" r="24" fill="#ffe7b4" />
          <g opacity="0.9">
            <rect x="452" y="222" width="188" height="150" rx="10" fill="#22161c" />
            <rect x="466" y="256" width="160" height="110" rx="4" fill="#4a3430" />
            <path d="M466 270h160M466 284h160M466 298h160M466 312h160M466 326h160M466 340h160" stroke="#2a1b1e" strokeWidth="4" />
            <circle cx="480" cy="239" r="6" fill="#e9b13f" />
            <circle cx="502" cy="239" r="6" fill="#cfc6bd" />
            <circle cx="524" cy="239" r="6" fill="#cfc6bd" />
            <circle cx="612" cy="239" r="5" fill="#e4452f" />
          </g>
          <g transform="rotate(-9 250 180)">
            <path d="M238 250h26v130h-26z" fill="#1a1318" />
            <rect x="186" y="40" width="130" height="212" rx="62" fill="url(#ve-steel)" />
            <path d="M186 102c0-34 28-62 62-62h6c34 0 62 28 62 62v44H186z" fill="#2a272e" />
            <path
              d="M192 70h118M187 86h128M186 102h130M186 118h130M186 134h130M206 52v92M226 43v101M246 40v104M266 40v104M286 46v98M304 60v84"
              stroke="#b7b1ac"
              strokeWidth="2.6"
              opacity="0.75"
            />
            <rect x="180" y="142" width="142" height="13" rx="4" fill="#e9b13f" />
            <circle cx="251" cy="196" r="12" fill="#1f1b22" />
            <path d="M251 188v8" stroke="#e9b13f" strokeWidth="3" strokeLinecap="round" />
            <path d="M168 170v70M334 170v70" stroke="#17111a" strokeWidth="11" strokeLinecap="round" />
            <path d="M168 238c20 34 146 34 166 0" stroke="#17111a" strokeWidth="11" fill="none" />
            <path d="M168 180l22 10M168 226l22-10M334 180l-22 10M334 226l-22-10" stroke="#c0392f" strokeWidth="4" />
            <path d="M200 84c4-20 16-32 32-36" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.5" />
          </g>
        </symbol>
        <symbol id="shot-kettle" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-set)" />
          <circle cx="150" cy="96" r="58" fill="#f6b48c" />
          <path d="M0 296h640v64H0z" fill="#d9774f" />
          <path d="M196 268h256v92H196z" fill="#f7e3cb" />
          <path d="M356 268h96v92h-96z" fill="#e2bfa0" />
          <ellipse cx="324" cy="268" rx="128" ry="18" fill="#fff2df" />
          <ellipse cx="338" cy="268" rx="104" ry="12" fill="#a65a3a" opacity="0.45" />
          <path d="M412 188c34-4 40-42 66-58l14 12c-26 24-26 72-72 88z" fill="#1a6a70" />
          <path d="M474 126l24 20-6 6-26-20z" fill="#0b3a40" />
          <path d="M250 132C246 66 280 40 326 40s80 26 76 92h-14c2-54-24-76-62-76s-64 22-62 76z" fill="#7d4a2c" />
          <path d="M272 70c10-20 28-30 54-30s44 10 54 30c-14-10-32-14-54-14s-40 4-54 14z" fill="#b87a4c" />
          <path d="M238 252c-20-50-8-120 40-134h96c48 14 60 84 40 134-4 14-16 18-34 18H272c-18 0-30-4-34-18z" fill="url(#ve-enamel)" />
          <path d="M262 124c10-14 32-20 64-20s54 6 64 20z" fill="#2f949a" />
          <path d="M258 122h136v7H258z" fill="#0b3a40" />
          <circle cx="326" cy="98" r="10" fill="#7d4a2c" />
          <path d="M262 150c-12 24-14 56-6 84" stroke="#c9f2ec" strokeWidth="9" strokeLinecap="round" fill="none" opacity="0.65" />
          <path d="M498 108c-10-16 12-24 0-42M520 96c-8-12 8-18 0-32" stroke="#fff6ea" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.8" />
        </symbol>
        <symbol id="shot-bread" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="#28343a" />
          <path d="M0 0h640v120H0z" fill="#1d282e" />
          <path d="M430 0l210 0v70c-60 30-150 20-210-70z" fill="#f2e6cf" opacity="0.12" />
          <path d="M30 206l520-30 70 98L90 344z" fill="#7a4c2c" />
          <path d="M30 206l60 138v14L24 222z" fill="#4a2c19" />
          <path d="M90 344l530-70v12L90 358z" fill="#5c371f" />
          <path d="M80 236l480-32M96 268l488-38M100 304l500-48" stroke="#5c371f" strokeWidth="2.4" opacity="0.8" />
          <ellipse cx="330" cy="270" rx="206" ry="28" fill="#1c0f08" opacity="0.6" />
          <path d="M118 236c-8-74 88-146 208-146s220 66 212 142c-4 38-80 52-206 54-130 2-210-10-214-50z" fill="url(#ve-crust)" />
          <g fill="#f5dcaa">
            <path d="M208 134c-20 30-26 66-20 104 6 4 14 4 20 0-6-40 4-74 24-104-6-6-16-6-24 0z" />
            <path d="M288 108c-22 38-30 82-24 132 6 4 16 4 22 0-6-48 6-94 28-132-8-6-18-6-26 0z" />
            <path d="M372 108c-18 38-24 82-18 130 6 4 16 4 22 0-4-46 4-90 22-128-8-6-18-6-26-2z" />
            <path d="M450 134c-14 28-18 62-12 98 6 4 14 4 20 0-4-34 2-66 16-94-8-8-16-8-24-4z" />
          </g>
          <g fill="#c98a45" opacity="0.8">
            <path d="M206 138c-14 30-18 62-14 98M286 112c-18 38-24 80-20 126M370 112c-14 36-18 78-14 124" stroke="#a5642c" strokeWidth="3" fill="none" />
          </g>
          <g fill="#fff8e8" opacity="0.75">
            {[
              [160, 196, 3],
              [250, 118, 4],
              [330, 102, 3],
              [340, 160, 4],
              [420, 140, 3],
              [490, 190, 4],
              [150, 224, 2.4],
              [240, 180, 3],
              [410, 206, 3],
              [86, 304, 3],
              [560, 262, 3],
              [200, 318, 4],
              [470, 300, 4],
            ].map(([x, y, r]) => (
              <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r={r} />
            ))}
          </g>
          <path d="M556 154c-10-40 10-84 46-116M572 130c-14-6-20-18-18-30 14 4 20 16 18 30zM574 122c12-8 26-6 34 4-12 8-26 6-34-4zM580 96c-12-8-16-20-12-32 12 6 16 20 12 32zM584 92c12-6 26-2 32 8-12 6-26 2-32-8z" stroke="#d9a951" strokeWidth="3" fill="#d9a951" />
        </symbol>
        <symbol id="shot-kelp" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-deep)" />
          <g fill="#e9fff2" opacity="0.16">
            <path d="M190 0h60L130 360H20zM300 0h40l-20 360h-90zM400 0h50l110 360H450zM500 0h34l106 220v100z" />
          </g>
          <path d="M0 326c120-30 200 6 320-6s220-26 320 0v40H0z" fill="#05222e" />
          {KELP.map(([x, k, flip, c]) => (
            <g key={x} transform={\`translate(\${x} 344) scale(\${k * flip} \${k})\`}>
              <path d="M0 0c-14-60 14-110 0-170s10-100 0-160" fill="none" stroke={c} strokeWidth="6" />
              {[0, 1, 2, 3, 4, 5, 6].map(i => (
                <g key={i} fill={c}>
                  <path d={\`M2 \${-28 - i * 44}c22-18 46-20 70-8-24 16-48 18-70 8z\`} />
                  <path d={\`M-2 \${-48 - i * 44}c-22-18-44-18-66-4 22 14 46 14 66 4z\`} />
                </g>
              ))}
            </g>
          ))}
          {FISH.map(([x, y, k]) => (
            <g key={\`\${x}-\${y}\`} transform={\`translate(\${x} \${y}) scale(\${k})\`}>
              <path d="M-16 0c8-10 22-10 32 0-10 10-24 10-32 0z" fill="#ffb35c" />
              <path d="M-14 0l-12-8v16z" fill="#f07f3a" />
              <path d="M-4-7c6 4 6 10 0 14" stroke="#fff0d0" strokeWidth="3" fill="none" />
              <circle cx="9" cy="-1.6" r="1.8" fill="#0b2028" />
            </g>
          ))}
        </symbol>
      </defs>
    </svg>
  );
}


type ArtId =
  | 'lighthouse'
  | 'fog'
  | 'traps'
  | 'alpine'
  | 'market'
  | 'session'
  | 'kettle'
  | 'bread'
  | 'kelp';

// ============= PROJECTS =============

type Stage = 'editing' | 'review' | 'delivered' | 'archived';
type StageFilter = 'all' | Stage;

interface Reel {
  id: string;
  name: string;
  /** Length in seconds. Zero means nothing has been cut yet. */
  seconds: number;
  edited: string;
  editor: string;
  seed: number;
  /** Where the playhead was left, 0 to 1. */
  head: number;
}

interface Project {
  id: string;
  name: string;
  kind: string;
  stage: Stage;
  /** Drawn art, or a painted cover for projects made in this session. */
  art?: ArtId;
  cover?: string;
  /** Color of the project's clips and of its slice in the storage meter. */
  tone: string;
  format: string;
  frame: [number, number];
  gigabytes: number;
  due: string;
  touched: number;
  edited: string;
  people: string[];
  reels: Reel[];
}

const FPS = 24;
const DRIVE_GB = 4000;

function reel(
  id: string,
  name: string,
  seconds: number,
  edited: string,
  editor: string,
  seed: number,
  head: number,
): Reel {
  return {id, name, seconds, edited, editor, seed, head};
}

const PROJECTS: Project[] = [
  {
    id: 'harbor',
    name: 'Harbor Light',
    kind: 'Documentary',
    stage: 'editing',
    art: 'lighthouse',
    tone: '#e08a5f',
    format: '4K, 24 fps',
    frame: [16, 9],
    gigabytes: 742,
    due: 'Picture lock Jan 22',
    touched: 9,
    edited: 'Today, 11:40 AM',
    people: ['Maren Voss', 'Theo Lindqvist', 'Priya Raman', 'Cal Whitaker'],
    reels: [
      reel('h2', 'Reel 2, the storm', 876, 'Today, 11:40 AM', 'Maren', 11, 0.62),
      reel('h1', 'Reel 1, last keeper', 1284, 'Yesterday', 'Maren', 4, 0.18),
      reel('h3', 'Reel 3, spring boats', 702, 'Dec 19', 'Theo', 23, 0.44),
      reel('ht', 'Trailer, 90 seconds', 90, 'Dec 16', 'Cal', 31, 0.81),
    ],
  },
  {
    id: 'kelp',
    name: 'Below the Canopy',
    kind: 'Documentary',
    stage: 'editing',
    art: 'kelp',
    tone: '#3aa695',
    format: '4K, 24 fps',
    frame: [16, 9],
    gigabytes: 516,
    due: 'Rough cut Feb 12',
    touched: 8,
    edited: 'Yesterday',
    people: ['Theo Lindqvist', 'Ines Moreau'],
    reels: [
      reel('k1', 'Assembly, forest dive', 1530, 'Yesterday', 'Theo', 41, 0.36),
      reel('k2', 'Selects, otters', 418, 'Dec 20', 'Ines', 8, 0.7),
    ],
  },
  {
    id: 'kettle',
    name: 'Kettle One',
    kind: 'Commercial',
    stage: 'review',
    art: 'kettle',
    tone: '#2f8f94',
    format: '4K, 30 fps',
    frame: [16, 9],
    gigabytes: 88,
    due: 'Client notes due Dec 30',
    touched: 7,
    edited: 'Dec 23',
    people: ['Cal Whitaker', 'June Okafor', 'Maren Voss'],
    reels: [
      reel('o1', 'Thirty seconds, v6', 30, 'Dec 23', 'Cal', 17, 0.55),
      reel('o2', 'Fifteen seconds, v4', 15, 'Dec 23', 'Cal', 19, 0.2),
      reel('o3', 'Vertical, v3', 30, 'Dec 22', 'June', 21, 0.9),
    ],
  },
  {
    id: 'market',
    name: 'Night Market',
    kind: 'Short film',
    stage: 'review',
    art: 'market',
    tone: '#c0567f',
    format: 'Scope, 24 fps',
    frame: [239, 100],
    gigabytes: 296,
    due: 'Director screening Jan 6',
    touched: 6,
    edited: 'Dec 21',
    people: ['Ines Moreau', 'Dev Sandhu'],
    reels: [
      reel('m1', 'Fine cut 3', 1122, 'Dec 21', 'Ines', 53, 0.77),
      reel('m2', 'Credits', 94, 'Dec 18', 'Dev', 58, 0.1),
    ],
  },
  {
    id: 'session',
    name: 'Studio Sessions 2',
    kind: 'Music film',
    stage: 'editing',
    art: 'session',
    tone: '#d0883a',
    format: 'HD, 25 fps',
    frame: [16, 9],
    gigabytes: 341,
    due: 'Mix delivery Jan 15',
    touched: 5,
    edited: 'Dec 19',
    people: ['Dev Sandhu', 'June Okafor'],
    reels: [
      reel('s1', 'Side A, multicam', 1488, 'Dec 19', 'Dev', 61, 0.3),
      reel('s2', 'Side B, multicam', 1392, 'Dec 17', 'Dev', 67, 0.05),
      reel('s3', 'Interview pickups', 366, 'Dec 12', 'June', 71, 0.6),
    ],
  },
  {
    id: 'alpine',
    name: 'Alpine Trail Diaries',
    kind: 'Series',
    stage: 'editing',
    art: 'alpine',
    tone: '#5b86b4',
    format: '4K, 24 fps',
    frame: [16, 9],
    gigabytes: 612,
    due: 'Episode 4 air date Feb 3',
    touched: 4,
    edited: 'Dec 18',
    people: ['June Okafor', 'Maren Voss', 'Theo Lindqvist'],
    reels: [
      reel('a4', 'Episode 4, the pass', 1320, 'Dec 18', 'June', 73, 0.48),
      reel('a3', 'Episode 3, base camp', 1296, 'Dec 5', 'June', 79, 0.99),
      reel('a2', 'Episode 2, treeline', 1308, 'Nov 21', 'Theo', 83, 0.99),
    ],
  },
  {
    id: 'bread',
    name: 'Slow Bread',
    kind: 'Short documentary',
    stage: 'delivered',
    art: 'bread',
    tone: '#b9793f',
    format: '4K, 24 fps',
    frame: [16, 9],
    gigabytes: 142,
    due: 'Delivered Dec 11',
    touched: 3,
    edited: 'Dec 11',
    people: ['Priya Raman'],
    reels: [reel('b1', 'Final, festival master', 684, 'Dec 11', 'Priya', 89, 0.99)],
  },
  {
    id: 'moorings',
    name: 'Fog Season',
    kind: 'Short film',
    stage: 'archived',
    art: 'fog',
    tone: '#7f9ba0',
    format: 'HD, 24 fps',
    frame: [16, 9],
    gigabytes: 204,
    due: 'Finished in March',
    touched: 2,
    edited: 'Mar 14',
    people: ['Maren Voss'],
    reels: [reel('f1', 'Final', 906, 'Mar 14', 'Maren', 97, 0.99)],
  },
  {
    id: 'traps',
    name: 'Boatyard Winter',
    kind: 'Documentary',
    stage: 'archived',
    art: 'traps',
    tone: '#a56b5a',
    format: '4K, 24 fps',
    frame: [16, 9],
    gigabytes: 388,
    due: 'Finished in February',
    touched: 1,
    edited: 'Feb 2',
    people: ['Theo Lindqvist'],
    reels: [reel('w1', 'Final', 1764, 'Feb 2', 'Theo', 101, 0.99)],
  },
];

const FILTERS: Array<{id: StageFilter; label: string}> = [
  {id: 'all', label: 'All projects'},
  {id: 'editing', label: 'Editing'},
  {id: 'review', label: 'In review'},
  {id: 'delivered', label: 'Delivered'},
  {id: 'archived', label: 'Archived'},
];

const STAGE_LABEL: Record<Stage, string> = {
  editing: 'Editing',
  review: 'In review',
  delivered: 'Delivered',
  archived: 'Archived',
};

interface Format {
  id: string;
  label: string;
  detail: string;
  format: string;
  frame: [number, number];
}

const FORMATS: Format[] = [
  {id: 'uhd', label: '4K film', detail: '3840 × 2160, 24 fps', format: '4K, 24 fps', frame: [16, 9]},
  {
    id: 'scope',
    label: 'Scope',
    detail: '4096 × 1716, 24 fps',
    format: 'Scope, 24 fps',
    frame: [239, 100],
  },
  {
    id: 'web',
    label: 'Web video',
    detail: '1920 × 1080, 30 fps',
    format: 'HD, 30 fps',
    frame: [16, 9],
  },
  {
    id: 'tall',
    label: 'Vertical',
    detail: '1080 × 1920, 30 fps',
    format: 'Vertical, 30 fps',
    frame: [9, 16],
  },
];

const COVERS = [
  {id: 'tide', name: 'Tide', paint: 'linear-gradient(140deg, #0e3b4c, #2b8f95 60%, #a9dccb)', tone: '#2b8f95'},
  {id: 'ember', name: 'Ember', paint: 'linear-gradient(140deg, #3a1530, #b4473f 60%, #f6b26b)', tone: '#c9604a'},
  {id: 'plum', name: 'Plum', paint: 'linear-gradient(140deg, #1c1740, #5d4a9c 60%, #d7a6cf)', tone: '#7a66b8'},
  {id: 'moss', name: 'Moss', paint: 'linear-gradient(140deg, #18281f, #4e7a5a 60%, #d9d79a)', tone: '#5e8c69'},
];

// ============= TIMELINE STRIP =============

const LANE_TONES = {title: '#a99af0', voice: '#5cc2a4', music: '#e2b04a'};

interface Clip {
  x: number;
  w: number;
}

/** Cuts a lane from a seed, so a reel always draws the same edit. */
function cut(seed: number, shortest: number, longest: number, gapEvery: number): Clip[] {
  const clips: Clip[] = [];
  let state = seed * 7919 + 13;
  let x = 0;
  while (x < 100) {
    state = (state * 1103 + 12345) % 65536;
    const w = shortest + (state / 65536) * (longest - shortest);
    state = (state * 1103 + 12345) % 65536;
    const skip = gapEvery > 0 && state % gapEvery === 0;
    if (!skip) clips.push({x, w: Math.min(w, 100 - x)});
    x += w;
  }
  return clips;
}

function Strip({seed, tone, isEmpty}: {seed: number; tone: string; isEmpty: boolean}) {
  const lanes = useMemo(
    () => [
      {y: 0, h: 5, clips: cut(seed + 3, 4, 11, 2).slice(1, 6), tone: LANE_TONES.title},
      {y: 6.5, h: 11, clips: cut(seed, 1.6, 7, 0), tone},
      {y: 19, h: 6, clips: cut(seed + 7, 5, 13, 3), tone: LANE_TONES.voice},
      {y: 26.5, h: 5.5, clips: cut(seed + 11, 18, 40, 0), tone: LANE_TONES.music},
    ],
    [seed, tone],
  );
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.art)}>
      {isEmpty ? (
        <path
          d="M0 6h100M0 18.2h100M0 25.8h100"
          stroke="#fff"
          strokeWidth="1"
          opacity="0.14"
          vectorEffect="non-scaling-stroke"
        />
      ) : (
        lanes.map(lane =>
          lane.clips.map(clip => (
            <rect
              key={\`\${lane.y}-\${clip.x}\`}
              x={clip.x}
              y={lane.y}
              width={Math.max(0.2, clip.w - 0.35)}
              height={lane.h}
              fill={lane.tone}
              opacity={lane.y === 6.5 ? 1 : 0.78}
            />
          )),
        )
      )}
    </svg>
  );
}

// ============= FORMATTING =============

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');

function timecode(seconds: number): string {
  const frames = Math.round((seconds % 1) * (FPS - 1));
  return \`\${two(seconds / 3600)}:\${two((seconds / 60) % 60)}:\${two(seconds % 60)}:\${two(frames)}\`;
}

function length(seconds: number): string {
  if (seconds === 0) return 'Empty';
  if (seconds < 100) return \`\${seconds} sec\`;
  return \`\${Math.round(seconds / 60)} min\`;
}

function size(gb: number): string {
  if (gb === 0) return 'No media yet';
  return gb >= 1000 ? \`\${(gb / 1000).toFixed(2)} TB\` : \`\${gb} GB\`;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function copyName(name: string, projects: Project[]): string {
  const base = \`\${name} copy\`;
  let next = base;
  for (let n = 2; projects.some(p => p.name === next); n += 1) next = \`\${base} \${n}\`;
  return next;
}

// ============= STYLES =============

const BRAND = {
  '--pb-brand': 'light-dark(#8a3b12, #ffb27d)',
  '--pb-brand-soft': 'light-dark(#fbe9dd, #3d2617)',
  '--pb-ring': 'light-dark(#b9541d, #ff9d5c)',
} as CSSProperties;

const MID = '@media (max-width: 1079px)';
const NARROW = '@media (max-width: 759px)';
const HOVER = '@media (hover: hover)';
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
  search: {width: {default: 280, [NARROW]: 'auto'}, flexGrow: {default: 0, [NARROW]: 1}, minWidth: 0},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},

  // ---- rail ----
  rail: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    boxSizing: 'border-box',
    paddingBlock: 12,
    paddingInline: 8,
    backgroundColor: 'var(--color-background-surface)',
  },
  filters: {
    display: 'flex',
    flexDirection: {default: 'column', [MID]: 'row'},
    gap: {default: 2, [MID]: 6},
    overflowX: {default: 'visible', [MID]: 'auto'},
    scrollbarWidth: 'none',
    paddingInline: {default: 0, [MID]: 20, [NARROW]: 16},
    paddingBlockStart: {default: 0, [MID]: 14},
  },
  filter: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    height: {default: 34, [NARROW]: 40},
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  filterOn: {backgroundColor: 'var(--pb-brand-soft)', color: 'var(--pb-brand)', fontWeight: 600},
  filterCount: {
    marginInlineStart: {default: 'auto', [MID]: 0},
    fontSize: 13,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  drive: {
    marginBlockStart: {default: 'auto', [MID]: 28},
    paddingInline: {default: 12, [MID]: 0},
    paddingBlockEnd: 6,
  },
  driveHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  driveName: {fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  meter: {
    display: 'flex',
    gap: 2,
    height: 10,
    marginBlock: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'var(--color-track)',
  },
  meterPart: {
    height: '100%',
    transitionProperty: 'width',
    transitionDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  legend: {display: 'grid', gap: 5, margin: 0, padding: 0, listStyle: 'none'},
  legendRow: {
    display: 'grid',
    gridTemplateColumns: '8px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  swatch: {width: 8, height: 8, borderRadius: 3},

  // ---- page ----
  page: {
    width: '100%',
    maxWidth: 1320,
    marginInline: 'auto',
    paddingInline: {default: 24, [MID]: 20, [NARROW]: 16},
    paddingBlock: {default: '20px 40px', [NARROW]: '14px 32px'},
    boxSizing: 'border-box',
  },

  // ---- open project band ----
  band: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 0.92fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    gap: {default: 24, [NARROW]: 14},
    alignItems: 'stretch',
  },
  bigPoster: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0b0d11',
    minHeight: {default: 296, [NARROW]: 0},
  },
  bigArt: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    aspectRatio: {default: 'auto', [NARROW]: '16 / 9'},
    overflow: 'hidden',
  },
  fill: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  bigStrip: {position: 'relative', height: 52, marginInline: 10, marginBlock: 8, flexShrink: 0},
  head2: {
    position: 'absolute',
    insetBlock: -3,
    width: 2,
    marginInlineStart: -1,
    borderRadius: 1,
    backgroundColor: '#ffffff',
    boxShadow: '0 0 0 1px rgba(0,0,0,.45)',
    pointerEvents: 'none',
  },
  tag: {
    position: 'absolute',
    insetBlockEnd: 8,
    insetInlineEnd: 8,
    paddingBlock: 2,
    paddingInline: 7,
    borderRadius: 6,
    backgroundColor: 'rgba(8,9,11,.76)',
    color: '#f3f5f7',
    fontSize: 12,
    lineHeight: '17px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  bandText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  bandTitle: {display: 'flex', alignItems: 'flex-start', gap: 12},
  title: {
    margin: 0,
    fontSize: {default: 28, [NARROW]: 22},
    lineHeight: {default: '34px', [NARROW]: '28px'},
    fontWeight: 650,
    letterSpacing: '-0.015em',
    color: 'var(--color-text-primary)',
    textWrap: 'balance',
  },
  facts: {
    marginBlockStart: 4,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  reels: {display: 'grid', marginBlockStart: 12, marginInline: -10},
  reel: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 128px 56px 92px',
      [MID]: 'minmax(0, 1fr) 56px 92px',
      [NARROW]: 'minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: 14,
    minHeight: 44,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  reelOn: {backgroundColor: 'var(--pb-brand-soft)'},
  reelStrip: {
    display: {default: 'block', [MID]: 'none'},
    height: 22,
    padding: 3,
    borderRadius: 5,
    backgroundColor: '#0b0d11',
  },
  end: {textAlign: 'end'},
  reelDate: {display: {default: 'block', [NARROW]: 'none'}},
  bandFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBlockStart: 'auto',
    paddingBlockStart: 14,
  },

  // ---- wall ----
  wallBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBlock: {default: '30px 14px', [NARROW]: '26px 12px'},
  },
  /** Lines the ghost selector's chevron up with the edge of the cards. */
  wallSort: {flexShrink: 0, marginInlineEnd: -12},
  wallTitle: {fontSize: 17, lineHeight: '24px', fontWeight: 600, color: 'var(--color-text-primary)'},
  wall: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(auto-fill, minmax(260px, 1fr))',
      [NARROW]: 'minmax(0, 1fr)',
    },
    gap: {default: '24px 20px', [NARROW]: '22px'},
  },
  card: {position: 'relative', minWidth: 0},
  cardHit: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    color: 'inherit',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  poster: {
    position: 'relative',
    display: 'block',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0b0d11',
    transitionProperty: 'box-shadow',
    transitionDuration: '140ms',
    boxShadow: {
      default: '0 0 0 1px var(--color-border)',
      ':hover': {[HOVER]: '0 0 0 1px var(--color-border), var(--shadow-med)'},
    },
  },
  posterOn: {
    boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--pb-ring)',
  },
  cardArt: {position: 'relative', display: 'block', aspectRatio: '16 / 9', overflow: 'hidden'},
  cardStrip: {position: 'relative', display: 'block', height: 28, marginInline: 7, marginBlock: 6},
  cover: {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    placeItems: 'center',
    paddingInline: '12%',
    color: '#ffffff',
    fontWeight: 650,
    letterSpacing: '-0.01em',
    lineHeight: 1.15,
    textAlign: 'center',
    textShadow: '0 1px 14px rgba(0,0,0,.35)',
    overflowWrap: 'anywhere',
  },
  cardText: {display: 'block', paddingBlockStart: 10, paddingInlineEnd: 40},
  cardName: {
    display: 'block',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  cardMeta: {
    display: 'block',
    marginBlockStart: 1,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  cardMenu: {position: 'absolute', insetInlineEnd: -4, insetBlockEnd: 8},
  stage: {
    position: 'absolute',
    insetBlockStart: 8,
    insetInlineStart: 8,
    paddingBlock: 2,
    paddingInline: 7,
    borderRadius: 6,
    backgroundColor: 'rgba(8,9,11,.76)',
    color: '#f3f5f7',
    fontSize: 12,
    lineHeight: '17px',
    fontWeight: 500,
  },
  fresh: {
    display: 'grid',
    placeItems: 'center',
    alignContent: 'center',
    gap: 8,
    width: '100%',
    aspectRatio: {default: '16 / 11', [NARROW]: '16 / 5'},
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      ':hover': 'var(--color-text-secondary)',
    },
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 3,
  },

  // ---- new project ----
  form: {
    display: 'grid',
    gridTemplateColumns: {default: '232px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    gap: {default: 24, [NARROW]: 16},
    paddingInline: 24,
  },
  preview: {
    display: 'grid',
    placeItems: 'center',
    height: {default: 232, [NARROW]: 150},
    borderRadius: 12,
    backgroundColor: '#0b0d11',
    padding: 14,
    boxSizing: 'border-box',
  },
  previewFrame: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 3,
    maxWidth: '100%',
    maxHeight: '100%',
    transitionProperty: 'width, height',
    transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  fields: {display: 'grid', gap: 18, minWidth: 0},
  label: {
    display: 'block',
    marginBlockEnd: 6,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--color-text-primary)',
  },
  formats: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8},
  formatGlyph: {display: {default: 'inline-flex', [NARROW]: 'none'}, flexShrink: 0},
  format: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border-emphasized)',
      ':hover': 'inset 0 0 0 1px var(--color-text-secondary)',
    },
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  formatOn: {
    boxShadow: 'inset 0 0 0 2px var(--pb-ring)',
    backgroundColor: 'var(--pb-brand-soft)',
  },
  formatText: {display: 'grid', minWidth: 0},
  formatNote: {fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  covers: {display: 'flex', gap: 10},
  coverDot: {
    width: 44,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  coverOn: {boxShadow: '0 0 0 2px var(--color-background-popover), 0 0 0 4px var(--pb-ring)'},
  formHead: {padding: '20px 20px 14px 24px'},
  formFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 24},
});

// ============= PARTS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#b9541d" />
      <path d="M6 11.5h14v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#fff" />
      <path d="M5.6 9.8l13.7-4 .8 2.7-13.7 4z" fill="#ffd9bd" />
      <path d="M8.6 8.9l2.3 1.9M12.4 7.8l2.3 1.9M16.2 6.7l2.3 1.9" stroke="#b9541d" strokeWidth="1.3" />
    </svg>
  );
}

function Artwork({project, big}: {project: Project; big?: boolean}) {
  if (project.art == null) {
    return (
      <span
        {...stylex.props(s.cover)}
        style={{background: project.cover, fontSize: big === true ? 34 : 20}}>
        {project.name}
      </span>
    );
  }
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.fill)}>
      <use href={\`#shot-\${project.art}\`} />
    </svg>
  );
}

function FrameGlyph({frame}: {frame: [number, number]}) {
  const k = 26 / Math.max(frame[0], frame[1]);
  const w = frame[0] * k;
  const h = frame[1] * k;
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect
        x={14 - w / 2}
        y={14 - h / 2}
        width={w}
        height={h}
        rx="2"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function useScrub(rest: number) {
  const [at, setAt] = useState<number | null>(null);
  return {
    at: at ?? rest,
    isScrubbing: at != null,
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch') return;
      const box = e.currentTarget.getBoundingClientRect();
      setAt(Math.min(1, Math.max(0, (e.clientX - box.left - 7) / (box.width - 14))));
    },
    onPointerLeave: () => setAt(null),
  };
}

function ProjectCard({
  project,
  isOpen,
  onOpen,
  onDuplicate,
  onArchive,
}: {
  project: Project;
  isOpen: boolean;
  onOpen: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
}) {
  const main = project.reels[0];
  const {at, isScrubbing, onPointerMove, onPointerLeave} = useScrub(main.head);
  const isArchived = project.stage === 'archived';
  return (
    <article {...stylex.props(s.card)}>
      <button
        type="button"
        aria-label={\`\${project.name}, \${STAGE_LABEL[project.stage]}, \${project.due}\`}
        aria-pressed={isOpen}
        onClick={onOpen}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        {...stylex.props(s.cardHit)}>
        <span {...stylex.props(s.poster, isOpen && s.posterOn)}>
          <span {...stylex.props(s.cardArt)} style={isArchived ? {filter: 'saturate(.35)'} : undefined}>
            <Artwork project={project} />
            {project.stage !== 'editing' && (
              <span {...stylex.props(s.stage)}>{STAGE_LABEL[project.stage]}</span>
            )}
            <span {...stylex.props(s.tag)}>
              {isScrubbing && main.seconds > 0
                ? timecode(at * main.seconds)
                : length(main.seconds)}
            </span>
          </span>
          <span {...stylex.props(s.cardStrip)}>
            <Strip seed={main.seed} tone={project.tone} isEmpty={main.seconds === 0} />
            {main.seconds > 0 && (
              <span {...stylex.props(s.head2)} style={{insetInlineStart: \`\${at * 100}%\`}} />
            )}
          </span>
        </span>
        <span {...stylex.props(s.cardText)}>
          <span {...stylex.props(s.cardName, s.cut)}>{project.name}</span>
          <span {...stylex.props(s.cardMeta, s.cut)}>{project.due}</span>
        </span>
      </button>
      <span {...stylex.props(s.cardMenu)}>
        <MoreMenu
          label={\`Actions for \${project.name}\`}
          size="sm"
          variant="ghost"
          alignment="end"
          items={[
            {label: 'Duplicate', icon: <Icon icon={CopyIcon} size="sm" />, onClick: onDuplicate},
            {
              label: isArchived ? 'Restore to the drive' : 'Archive',
              icon: <Icon icon={isArchived ? ArchiveRestoreIcon : ArchiveIcon} size="sm" />,
              onClick: onArchive,
            },
          ]}
        />
      </span>
    </article>
  );
}

function Band({
  project,
  reelId,
  onReel,
  onLaunch,
}: {
  project: Project;
  reelId: string;
  onReel: (id: string) => void;
  onLaunch: (reel: Reel) => void;
}) {
  const current = project.reels.find(r => r.id === reelId) ?? project.reels[0];
  const {at, onPointerMove, onPointerLeave} = useScrub(current.head);
  const hasCut = current.seconds > 0;
  return (
    <section aria-label="Open project" {...stylex.props(s.band)}>
      <div {...stylex.props(s.bigPoster)} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
        <div {...stylex.props(s.bigArt)}>
          <Artwork project={project} big />
          <span {...stylex.props(s.tag)}>
            {hasCut ? timecode(at * current.seconds) : 'Nothing cut yet'}
          </span>
        </div>
        <div {...stylex.props(s.bigStrip)}>
          <Strip seed={current.seed} tone={project.tone} isEmpty={!hasCut} />
          {hasCut && <span {...stylex.props(s.head2)} style={{insetInlineStart: \`\${at * 100}%\`}} />}
        </div>
      </div>
      <div {...stylex.props(s.bandText)}>
        <h2 {...stylex.props(s.title)}>{project.name}</h2>
        <div {...stylex.props(s.facts)}>
          {project.kind}. {project.format}. {project.due}.
        </div>
        <div {...stylex.props(s.reels)}>
          {project.reels.slice(0, 4).map(r => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === current.id}
              onClick={() => onReel(r.id)}
              onDoubleClick={() => onLaunch(r)}
              {...stylex.props(s.reel, r.id === current.id && s.reelOn)}>
              <span {...stylex.props(s.cut)}>{r.name}</span>
              <span {...stylex.props(s.reelStrip)}>
                <Strip seed={r.seed} tone={project.tone} isEmpty={r.seconds === 0} />
              </span>
              <span {...stylex.props(s.quiet, s.num, s.end)}>{length(r.seconds)}</span>
              <span {...stylex.props(s.quiet, s.end, s.reelDate)}>{r.edited.split(',')[0]}</span>
            </button>
          ))}
        </div>
        <div {...stylex.props(s.bandFoot)}>
          <Button
            label={hasCut ? 'Open reel' : 'Start editing'}
            variant="primary"
            icon={<Icon icon={hasCut ? PlayIcon : FilmIcon} size="sm" />}
            onClick={() => onLaunch(current)}
          />
          <span {...stylex.props(s.quiet, s.num, s.cut)}>{size(project.gigabytes)}</span>
          <span {...stylex.props(s.gap)} />
          <AvatarGroup size={24} aria-label={\`Team: \${project.people.join(', ')}\`}>
            {project.people.map(name => (
              <Avatar key={name} name={name} tooltip={name} />
            ))}
          </AvatarGroup>
        </div>
      </div>
    </section>
  );
}

function Drive({projects}: {projects: Project[]}) {
  const held = projects
    .filter(p => p.stage !== 'archived' && p.gigabytes > 0)
    .sort((a, b) => b.gigabytes - a.gigabytes);
  const used = held.reduce((n, p) => n + p.gigabytes, 0);
  const top = held.slice(0, 4);
  const rest = used - top.reduce((n, p) => n + p.gigabytes, 0);
  const isTight = DRIVE_GB - used < 600;
  return (
    <section aria-label="Working drive" {...stylex.props(s.drive)}>
      <div {...stylex.props(s.driveHead)}>
        <span {...stylex.props(s.driveName)}>Edit drive</span>
        <span
          {...stylex.props(s.quiet, s.num)}
          style={isTight ? {color: 'var(--color-text-warning)'} : undefined}>
          {size(DRIVE_GB - used)} free
        </span>
      </div>
      <div
        role="img"
        aria-label={\`\${size(used)} used of \${size(DRIVE_GB)}\`}
        {...stylex.props(s.meter)}>
        {held.map(p => (
          <span
            key={p.id}
            {...stylex.props(s.meterPart)}
            style={{width: \`\${(p.gigabytes / DRIVE_GB) * 100}%\`, backgroundColor: p.tone}}
          />
        ))}
      </div>
      <ul {...stylex.props(s.legend)}>
        {top.map(p => (
          <li key={p.id} {...stylex.props(s.legendRow)}>
            <span {...stylex.props(s.swatch)} style={{backgroundColor: p.tone}} />
            <span {...stylex.props(s.cut)}>{p.name}</span>
            <span {...stylex.props(s.num)}>{size(p.gigabytes)}</span>
          </li>
        ))}
        {rest > 0 && (
          <li {...stylex.props(s.legendRow)}>
            <span />
            <span>Everything else</span>
            <span {...stylex.props(s.num)}>{size(rest)}</span>
          </li>
        )}
      </ul>
    </section>
  );
}

function NewProject({
  isOpen,
  names,
  onClose,
  onCreate,
}: {
  isOpen: boolean;
  names: string[];
  onClose: () => void;
  onCreate: (project: Omit<Project, 'id' | 'touched'>) => void;
}) {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [name, setName] = useState('');
  const [formatId, setFormatId] = useState('uhd');
  const [coverId, setCoverId] = useState('tide');
  const [isTried, setIsTried] = useState(false);
  const format = FORMATS.find(f => f.id === formatId) ?? FORMATS[0];
  const cover = COVERS.find(c => c.id === coverId) ?? COVERS[0];
  const clean = name.trim();
  const isTaken = names.some(n => n.toLowerCase() === clean.toLowerCase());
  const problem = isTaken
    ? 'You already have a project with this name'
    : isTried && clean === ''
      ? 'Give the project a name'
      : null;
  const fit = Math.min(204 / format.frame[0], (isPhone ? 122 : 200) / format.frame[1]);
  const submit = () => {
    setIsTried(true);
    if (clean === '' || isTaken) return;
    onCreate({
      name: clean,
      kind: 'New project',
      stage: 'editing',
      cover: cover.paint,
      tone: cover.tone,
      format: format.format,
      frame: format.frame,
      gigabytes: 0,
      due: 'No date set',
      edited: 'Just now',
      people: ['Maren Voss'],
      reels: [reel('new', 'Reel 1', 0, 'Just now', 'Maren', 1, 0)],
    });
    setName('');
    setIsTried(false);
  };
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={680} padding={0} purpose="form">
      <div {...stylex.props(s.formHead)}>
        <DialogHeader title="New project" onOpenChange={open => !open && onClose()} />
      </div>
      <div {...stylex.props(s.form)}>
        <div {...stylex.props(s.preview)}>
          <div
            {...stylex.props(s.previewFrame)}
            style={{
              width: format.frame[0] * fit,
              aspectRatio: \`\${format.frame[0]} / \${format.frame[1]}\`,
            }}>
            <span {...stylex.props(s.cover)} style={{
                background: cover.paint,
                // Sized so the longest word fits the narrowest frame.
                fontSize: clamp(
                  (format.frame[0] * fit * 0.76) /
                    (0.62 * Math.max(...(clean || 'Untitled').split(/\\s+/).map(w => w.length))),
                  8,
                  18,
                ),
              }}>
              {clean === '' ? 'Untitled' : clean}
            </span>
          </div>
        </div>
        <div {...stylex.props(s.fields)}>
          <TextInput
            label="Name"
            value={name}
            onChange={v => setName(v)}
            onEnter={submit}
            hasAutoFocus
            placeholder="Winter swimmers"
            status={problem == null ? undefined : {type: 'error', message: problem}}
          />
          <div role="group" aria-label="Format">
            <span {...stylex.props(s.label)}>Format</span>
            <div {...stylex.props(s.formats)}>
              {FORMATS.map(f => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={f.id === formatId}
                  onClick={() => setFormatId(f.id)}
                  {...stylex.props(s.format, f.id === formatId && s.formatOn)}>
                  <span {...stylex.props(s.formatGlyph)}>
                    <FrameGlyph frame={f.frame} />
                  </span>
                  <span {...stylex.props(s.formatText)}>
                    <span>{f.label}</span>
                    <span {...stylex.props(s.formatNote)}>{f.detail}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Cover">
            <span {...stylex.props(s.label)}>Cover</span>
            <div {...stylex.props(s.covers)}>
              {COVERS.map(c => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={c.name}
                  aria-pressed={c.id === coverId}
                  onClick={() => setCoverId(c.id)}
                  {...stylex.props(s.coverDot, c.id === coverId && s.coverOn)}
                  style={{background: c.paint}}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div {...stylex.props(s.formFoot)}>
        <Button label="Cancel" variant="ghost" onClick={onClose} />
        <Button label="Create project" variant="primary" onClick={submit} />
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

type Sort = 'recent' | 'name' | 'size';

export default function VideoEditorProjectBrowser() {
  const toast = useToast();
  const isMid = useMediaQuery('(max-width: 1079px)');
  const [projects, setProjects] = useState(PROJECTS);
  const [openId, setOpenId] = useState('harbor');
  const [reelId, setReelId] = useState('h2');
  const [filter, setFilter] = useState<StageFilter>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const [isMaking, setIsMaking] = useState(false);
  const [made, setMade] = useState(0);

  const open = projects.find(p => p.id === openId) ?? projects[0];
  const inFilter = (p: Project, f: StageFilter) =>
    f === 'all' ? p.stage !== 'archived' : p.stage === f;

  const needle = query.trim().toLowerCase();
  const shown = projects
    .filter(p =>
      needle === ''
        ? inFilter(p, filter)
        : [p.name, p.kind, ...p.people, ...p.reels.map(r => r.name)].some(t =>
            t.toLowerCase().includes(needle),
          ),
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : sort === 'size'
          ? b.gigabytes - a.gigabytes
          : b.touched - a.touched,
    );

  const show = (project: Project) => {
    setOpenId(project.id);
    setReelId(project.reels[0].id);
  };

  const add = (project: Omit<Project, 'id' | 'touched'>, message: string) => {
    const next: Project = {
      ...project,
      id: \`made-\${made}\`,
      touched: 100 + made,
    };
    setMade(made + 1);
    setProjects([next, ...projects]);
    show(next);
    toast({body: message});
  };

  const archive = (project: Project) => {
    const before = project.stage;
    const isBack = before === 'archived';
    const put = (stage: Stage) =>
      setProjects(list => list.map(p => (p.id === project.id ? {...p, stage} : p)));
    put(isBack ? 'editing' : 'archived');
    toast({
      body: isBack
        ? \`\${project.name} is back on the edit drive\`
        : \`\${project.name} archived. \${size(project.gigabytes)} freed.\`,
      endContent: <Button label="Undo" variant="ghost" size="sm" onClick={() => put(before)} />,
    });
  };

  const filters = (
    <nav aria-label="Project stage" {...stylex.props(s.filters)}>
      {FILTERS.map(f => (
        <button
          key={f.id}
          type="button"
          aria-pressed={needle === '' && f.id === filter}
          onClick={() => {
            setFilter(f.id);
            setQuery('');
          }}
          {...stylex.props(s.filter, needle === '' && f.id === filter && s.filterOn)}>
          {f.label}
          <span {...stylex.props(s.filterCount)}>
            {projects.filter(p => inFilter(p, f.id)).length}
          </span>
        </button>
      ))}
    </nav>
  );

  const heading =
    needle !== ''
      ? \`\${shown.length} \${shown.length === 1 ? 'match' : 'matches'} for “\${query.trim()}”\`
      : (FILTERS.find(f => f.id === filter)?.label ?? 'All projects');

  return (
    <Layout
      height="fill"
      style={{...BRAND, height: '100dvh', fontSize: 14}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading
              level={1}
              xstyle={s.wide}
              style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              Saltbox Films
            </Heading>
            <span {...stylex.props(s.gap, s.wide)} />
            <div {...stylex.props(s.search)}>
              <TextInput
                label="Search projects, reels and people"
                isLabelHidden
                size="md"
                width="100%"
                startIcon={SearchIcon}
                hasClear
                placeholder="Search projects and reels"
                value={query}
                onChange={v => setQuery(v)}
              />
            </div>
            <Button
              label="New project"
              variant="primary"
              isIconOnly={isMid}
              icon={<Icon icon={PlusIcon} size="sm" />}
              onClick={() => setIsMaking(true)}
            />
          </div>
        </LayoutHeader>
      }
      start={
        isMid ? undefined : (
          <LayoutPanel width={232} padding={0} hasDivider label="Projects">
            <div {...stylex.props(s.rail)}>
              {filters}
              <Drive projects={projects} />
            </div>
          </LayoutPanel>
        )
      }
      content={
        <LayoutContent padding={0}>
          <Footage />
          {isMid && filters}
          <div {...stylex.props(s.page)}>
            <Band
              key={open.id}
              project={open}
              reelId={reelId}
              onReel={setReelId}
              onLaunch={r => toast({body: \`Opening \${open.name}, \${r.name}\`})}
            />
            <div {...stylex.props(s.wallBar)}>
              <h2 {...stylex.props(s.wallTitle, s.cut)} style={{margin: 0}}>
                {heading}
              </h2>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.wallSort)}>
                <Selector
                  label="Sort projects"
                  isLabelHidden
                  size="sm"
                  variant="ghost"
                  value={sort}
                  onChange={v => setSort(v as Sort)}
                  options={[
                    {value: 'recent', label: 'Last edited'},
                    {value: 'name', label: 'Name'},
                    {value: 'size', label: 'Largest first'},
                  ]}
                />
              </span>
            </div>
            {shown.length === 0 ? (
              <EmptyState
                title={needle === '' ? 'Nothing here yet' : 'No project matches that'}
                description={
                  needle === ''
                    ? 'Projects show up here when they reach this stage.'
                    : 'Search looks at project names, reels and people.'
                }
                actions={
                  <Button
                    label="Show all projects"
                    variant="secondary"
                    onClick={() => {
                      setQuery('');
                      setFilter('all');
                    }}
                  />
                }
              />
            ) : (
              <div {...stylex.props(s.wall)}>
                {shown.map(p => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    isOpen={p.id === open.id}
                    onOpen={() => show(p)}
                    onDuplicate={() =>
                      add({...p, name: copyName(p.name, projects), gigabytes: 0}, \`Copied \${p.name}. Media is shared.\`)
                    }
                    onArchive={() => archive(p)}
                  />
                ))}
                {needle === '' && filter === 'all' && (
                  <button type="button" onClick={() => setIsMaking(true)} {...stylex.props(s.fresh)}>
                    <Icon icon={PlusIcon} size="md" />
                    New project
                  </button>
                )}
              </div>
            )}
            {isMid && <Drive projects={projects} />}
          </div>
          <NewProject
            isOpen={isMaking}
            names={projects.map(p => p.name)}
            onClose={() => setIsMaking(false)}
            onCreate={project => {
              setIsMaking(false);
              setFilter('all');
              add(project, \`\${project.name} created\`);
            }}
          />
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};