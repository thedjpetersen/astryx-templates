var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Media Bin: every clip, sound and graphic behind one documentary.
 *
 * Frame: LayoutHeader 52 (project, search, Import) | LayoutPanel start 208
 * (bins, smart bins, drive) | LayoutContent (label filters, view, clips) |
 * LayoutPanel end 332 (preview, label, proxy, edit points, camera notes).
 *
 * Moving the pointer across a clip scrubs it: the frame, the timecode and the
 * playhead follow. The preview on the right scrubs from its own filmstrip.
 * Labels, proxies, imports and Add to timeline all change the bins' counts.
 *
 * Keyboard: arrow keys walk the clips, Space plays the selected one.
 *
 * Responsive contract:
 * - >=1180px: bins, clips and preview side by side.
 * - 760 to 1179px: bins become chips, preview stays at 300px.
 * - <760px: two clips across, preview opens as a sheet.
 *
 * Color policy: frames, filmstrips and waveforms sit on dark media wells in
 * both schemes. Everything else is Astryx tokens.
 *
 * Fixture policy: fixed clips, lengths, sizes and dates. No clocks, no network.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  DownloadIcon,
  LayoutGridIcon,
  ListIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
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

/** Every shot is drawn once here and re-used wherever a frame is shown. */
function Footage() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="ve-day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5f9ec4" />
          <stop offset="0.7" stopColor="#bfdce0" />
          <stop offset="1" stopColor="#f1ead2" />
        </linearGradient>
        <linearGradient id="ve-daysea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5d9aa8" />
          <stop offset="1" stopColor="#1f5266" />
        </linearGradient>
        <radialGradient id="ve-shoal" cx="0.72" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#5fc3b4" />
          <stop offset="0.45" stopColor="#1f8290" />
          <stop offset="1" stopColor="#0b3d56" />
        </radialGradient>
        <linearGradient id="ve-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b4562" />
          <stop offset="0.6" stopColor="#c98b74" />
          <stop offset="1" stopColor="#f3c48c" />
        </linearGradient>
        <linearGradient id="ve-tower" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a2f3c" />
          <stop offset="1" stopColor="#18141d" />
        </linearGradient>
        <linearGradient id="ve-skin2" x1="0" y1="0" x2="1" y2="0.1">
          <stop offset="0" stopColor="#d69a6c" />
          <stop offset="0.55" stopColor="#a9693f" />
          <stop offset="1" stopColor="#70402a" />
        </linearGradient>
        <radialGradient id="ve-chart" cx="0.45" cy="0.45" r="0.8">
          <stop offset="0" stopColor="#1d5866" />
          <stop offset="1" stopColor="#0b2a38" />
        </radialGradient>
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
        <symbol id="shot-priya" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-tower)" />
          <g filter="url(#hl-soft)">
            <path d="M0 26h300v210H0z" fill="url(#hl-glass)" />
            <path d="M0 160c70-20 150-10 300-24v100H0z" fill="#5d8790" />
            <circle cx="70" cy="86" r="44" fill="#fff0cc" opacity="0.8" />
          </g>
          <path d="M142 18h12v226h-12zM0 14h308v14H0zM0 236h316v14H0zM300 14h14v236h-14z" fill="#141018" />
          <path d="M0 250h640v110H0z" fill="#120e15" />
          <g filter="url(#hl-soft)" opacity="0.95">
            <rect x="516" y="70" width="110" height="130" rx="5" fill="#33505a" />
            <rect x="528" y="84" width="86" height="42" fill="#7fb7ad" />
            <circle cx="540" cy="150" r="7" fill="#f08a4b" />
            <circle cx="566" cy="150" r="7" fill="#f2c65a" />
            <circle cx="592" cy="150" r="7" fill="#7dc48a" />
            <rect x="528" y="172" width="86" height="12" fill="#22363e" />
          </g>
          <path
            d="M300 106c-6-54 30-86 80-86 54 0 84 36 78 92 14 50 6 96-10 128H314c-22-34-28-84-14-134z"
            fill="#1f141b"
          />
          <circle cx="396" cy="22" r="26" fill="#1f141b" />
          <path
            d="M218 360c4-58 30-86 82-98l46-18h66l46 18c52 14 78 42 84 98z"
            fill="#2f6f73"
          />
          <path d="M218 360c4-58 30-86 82-98l24-10-26 108z" fill="#54a3a0" opacity="0.8" />
          <path d="M344 206h68v44c-6 24-22 36-36 36s-28-14-32-36z" fill="#8a5232" />
          <path d="M332 246c30 26 66 26 94 0l12 16c-10 32-34 46-60 46s-50-16-58-46z" fill="#e6b54a" />
          <path d="M332 246c14 14 30 20 48 20-22 12-46 6-58-6z" fill="#fbd987" opacity="0.8" />
          <path
            d="M316 124c0-46 26-72 62-72s62 26 62 72c0 54-26 104-62 104s-62-50-62-104z"
            fill="url(#ve-skin2)"
          />
          <path
            d="M308 134c-4-58 26-92 70-92 46 0 74 32 70 92-10-24-22-42-34-54-30 16-68 20-88 18-8 10-14 22-18 36z"
            fill="#2b1c24"
          />
          <path d="M340 120c8-6 18-6 25-1M392 119c8-5 18-5 25 1" fill="none" stroke="#2b1a18" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M341 133c7-6 15-6 21 0-7 4-15 4-21 0zM394 133c7-6 15-6 21 0-7 4-15 4-21 0z" fill="#f6e6d4" />
          <circle cx="351" cy="133" r="3.6" fill="#2a1614" />
          <circle cx="405" cy="133" r="3.6" fill="#2a1614" />
          <path d="M378 130c-2 18-8 26-7 32 3 5 12 6 18 1" fill="none" stroke="#7a4427" strokeWidth="3" strokeLinecap="round" />
          <path d="M354 184c14-7 34-7 48 0-12 13-36 13-48 0z" fill="#9c3f3a" />
          <path d="M354 184c14 3 34 3 48 0" fill="none" stroke="#6b2726" strokeWidth="2" />
          <circle cx="315" cy="166" r="5" fill="#f2c65a" />
          <path d="M316 128c0 40 14 76 36 94" fill="none" stroke="#ffe4bd" strokeWidth="2.8" opacity="0.6" strokeLinecap="round" />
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
        <symbol id="shot-gulls" viewBox="0 0 640 360">
          <rect width="640" height="260" fill="url(#ve-day)" />
          <path
            d="M0 92c70-18 150-10 210-24 60-12 90 14 160 6v18c-90 14-240 20-370 16zM330 162c80-14 170-2 310-22v14c-120 18-220 20-310 18z"
            fill="#ffffff"
            opacity="0.45"
          />
          <path d="M0 252c90-18 150-6 240-16 90-8 150-26 250-20 60 4 110 12 150 8v36H0z" fill="#6d95a0" />
          <rect y="252" width="640" height="108" fill="url(#ve-daysea)" />
          <path
            d="M20 280h120M200 272h90M340 290h170M80 316h190M420 330h180M540 272h70"
            stroke="#d9efe9"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.5"
          />
          <g fill="#f7f7f1">
            <path d="M118 118c18-20 40-24 62-12 18-16 44-14 60 4-20-6-40-4-54 14-6 4-12 4-18-2-14-12-30-12-50-4z" />
            <path d="M486 88c12-14 28-16 42-8 12-10 30-10 40 4-14-4-26-2-36 8-4 4-8 4-12 0-10-8-20-8-34-4z" />
            <path d="M548 206c10-10 22-12 32-6 10-8 22-8 30 2-10-2-20-2-26 6-4 2-6 2-10 0-8-6-16-6-26-2z" />
          </g>
          <path
            d="M340 176C296 120 240 104 164 118c50 10 84 32 116 78 18 22 36 28 58 26z"
            fill="#eef0ea"
          />
          <path d="M164 118c22-6 46-6 66-2-10 6-14 10-12 18-16-10-34-14-54-16z" fill="#26343d" />
          <path
            d="M352 178c26-64 78-100 158-110-42 28-62 58-76 104-10 32-34 52-68 52z"
            fill="#ffffff"
          />
          <path d="M510 68c-22 2-46 10-66 22 10 2 16 6 16 14 14-16 30-26 50-36z" fill="#26343d" />
          <path
            d="M288 214c22-34 62-50 98-42 16-14 38-12 48 6l22 10-24 6c-10 36-52 54-96 48-26 0-44 10-72 14 6-14 12-26 24-42z"
            fill="#fbfbf6"
          />
          <path d="M288 214c40 20 92 22 144-20-10 36-52 54-96 48-26 0-44 10-72 14 6-14 12-26 24-42z" fill="#c4d2d2" />
          <path d="M434 178l26 10-28 6c-2-6 0-12 2-16z" fill="#f0a63a" />
          <circle cx="414" cy="177" r="4" fill="#1c262c" />
        </symbol>
        <symbol id="shot-aerial" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#ve-shoal)" />
          <g fill="none" stroke="#c9f3e6" strokeLinecap="round" opacity="0.22" strokeWidth="3">
            <path d="M20 60c40-14 70 12 110 0M160 110c40-12 60 10 100 0M40 170c36-12 60 10 96 0M60 300c40-14 70 12 120 0M250 40c30-10 60 8 90 0M470 320c36-12 66 10 100 0M250 330c30-10 60 8 90 0M380 90c30-10 50 8 80 0" />
          </g>
          <path
            d="M470 0c-16 40 10 66 44 78 40 16 34 52 62 72 24 18 48 14 64 24V0z"
            fill="#e9f7ec"
            opacity="0.65"
          />
          <path d="M490 0c-10 34 14 54 42 64 40 16 36 48 60 66 18 14 34 12 48 20V0z" fill="#7a6a58" />
          <path d="M520 0c0 22 22 36 48 44 30 12 30 40 50 54l22 10V0z" fill="#a08f73" />
          <path d="M556 10l24 10-8 18-22-8zM600 48l22 14-14 16-18-12z" fill="#5d5146" opacity="0.7" />
          <path d="M90 236c-20 6-26 26-8 34 22 10 48 0 46-18-2-14-20-22-38-16z" fill="#e9f7ec" opacity="0.5" />
          <path d="M92 242c-14 4-18 18-6 24 16 6 34 0 32-12-2-10-14-14-26-12z" fill="#6d6152" />
          <g transform="translate(330 176) rotate(58)">
            <path d="M-16 40C-40 120-74 190-128 260c50-40 96-96 124-160z" fill="#dff8ee" opacity="0.5" />
            <path d="M16 40c24 80 58 150 112 220-50-40-96-96-124-160z" fill="#dff8ee" opacity="0.5" />
            <path d="M-10 60c-6 60-6 130 4 200h12c10-70 10-140 4-200z" fill="#f4fff9" opacity="0.75" />
            <path d="M0-78c24 26 30 60 28 96l-6 46h-44l-6-46c-2-36 4-70 28-96z" fill="#0a2c3c" opacity="0.35" transform="translate(12 10)" />
            <path d="M0-78c24 26 30 60 28 96l-6 46h-44l-6-46c-2-36 4-70 28-96z" fill="#f6f1e4" />
            <path d="M0-62c17 22 22 50 20 80l-5 38h-30l-5-38c-2-30 3-58 20-80z" fill="#b8764a" />
            <rect x="-15" y="-14" width="30" height="34" rx="6" fill="#c33f2e" />
            <rect x="-11" y="-10" width="22" height="10" rx="3" fill="#1b3a48" />
            <path d="M-12 30h24M-11 40h22" stroke="#8a5231" strokeWidth="2.4" />
            <circle cx="0" cy="46" r="6" fill="#e9b13f" />
          </g>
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


type ArtId =
  | 'lighthouse'
  | 'wheelhouse'
  | 'priya'
  | 'buoys'
  | 'fog'
  | 'rope'
  | 'gulls'
  | 'aerial'
  | 'traps'
  | 'chart';

// ============= CLIPS =============

type BinId = 'interviews' | 'harbor' | 'boatyard' | 'sound' | 'graphics' | 'card';
type LabelId = 'select' | 'scenic' | 'voice' | 'fix';
type SoundKind = 'speech' | 'music' | 'ambience';

/** Left, top and width of the camera's view into the drawn scene. */
type View = [number, number, number];

interface Clip {
  id: string;
  name: string;
  file: string;
  bin: BinId;
  art?: ArtId;
  title?: string;
  sound?: SoundKind;
  seed: number;
  from: View;
  to: View;
  seconds: number;
  fps: number;
  frame: string;
  codec: string;
  gigabytes: number;
  label: LabelId | null;
  proxy: 'ready' | 'none' | 'not needed';
  uses: string[];
  shot: string;
  order: number;
  camera: string;
  note: string;
}

const WIDE: View = [0, 0, 640];

function clip(
  id: string,
  name: string,
  file: string,
  bin: BinId,
  seconds: number,
  rest: Partial<Clip>,
): Clip {
  return {
    id,
    name,
    file,
    bin,
    seconds,
    seed: id.length * 31 + seconds,
    from: WIDE,
    to: WIDE,
    fps: 24,
    frame: '3840 × 2160',
    codec: 'ProRes 422 HQ',
    gigabytes: 8,
    label: null,
    proxy: 'ready',
    uses: [],
    shot: 'Oct 14',
    order: 0,
    camera: 'FX6, 35 mm',
    note: '',
    ...rest,
  };
}

const CLIPS: Clip[] = [
  clip('light', 'Last light', 'A012_C003_1014.mov', 'harbor', 42, {
    art: 'lighthouse', from: [0, 0, 640], to: [60, 20, 540], gigabytes: 3.6, label: 'select',
    uses: ['Reel 2 at 00:04:12', 'Trailer at 00:01:06'], order: 14,
    note: 'Slow push. Beam crosses frame at 31 seconds.',
  }),
  clip('anders1', 'Anders at the wheel', 'A013_C001_1015.mov', 'interviews', 402, {
    art: 'wheelhouse', from: [70, 0, 500], to: [90, 4, 480], gigabytes: 34.2, label: 'voice',
    uses: ['Reel 2 at 00:10:10'], shot: 'Oct 15', order: 21, camera: 'FX6, 50 mm',
    note: 'Best telling of the 1987 storm. Engine hum from minute four.',
  }),
  clip('aerial', 'Boat over the shoal', 'D004_C011_1016.mov', 'harbor', 58, {
    art: 'aerial', from: [40, 40, 500], to: [120, 0, 520], fps: 60, codec: 'H.265', gigabytes: 1.9,
    label: 'scenic', proxy: 'none', uses: ['Reel 2 at 00:07:21'], shot: 'Oct 16', order: 33,
    camera: 'Drone, 24 mm', note: 'Flat color profile. Needs the drone LUT.',
  }),
  clip('priya1', 'Priya on the tower radio', 'A014_C002_1016.mov', 'interviews', 523, {
    art: 'priya', from: [120, 0, 500], to: [140, 6, 460], gigabytes: 44.5, label: 'voice',
    uses: ['Reel 2 at 00:02:18', 'Reel 1 at 00:16:40'], shot: 'Oct 16', order: 35,
    camera: 'FX6, 50 mm', note: 'Answer on the last keeper starts at 03:12.',
  }),
  clip('buoys', 'Buoy wall', 'B041_C003_1014.mov', 'boatyard', 24, {
    art: 'buoys', from: [0, 0, 480], to: [160, 10, 480], gigabytes: 2.1, label: 'scenic',
    uses: ['Reel 2 at 00:23:09'], order: 12, camera: 'A7S, 85 mm', note: 'Slide left to right.',
  }),
  clip('gulls', 'Gulls off the stern', 'B042_C007_1015.mov', 'harbor', 31, {
    art: 'gulls', from: [0, 0, 640], to: [120, 30, 500], fps: 120, gigabytes: 6.8,
    label: 'select', proxy: 'none', shot: 'Oct 15', order: 24, camera: 'A7S, 200 mm',
    note: 'Slow motion. Usable from second nine.',
  }),
  clip('fog', 'Fog on the moorings', 'A011_C009_1013.mov', 'harbor', 76, {
    art: 'fog', from: [0, 20, 560], to: [80, 20, 560], gigabytes: 6.5, label: 'scenic',
    uses: ['Reel 2 at 00:27:09', 'Reel 3 at 00:00:00'], shot: 'Oct 13', order: 6,
    camera: 'FX6, 35 mm', note: 'Hold for the horn at 44 seconds.',
  }),
  clip('traps', 'Trap stack at dusk', 'B043_C002_1017.mov', 'boatyard', 19, {
    art: 'traps', from: [0, 0, 560], to: [80, 30, 560], gigabytes: 1.7, label: null,
    shot: 'Oct 17', order: 41, camera: 'A7S, 85 mm',
  }),
  clip('rope', 'Mooring line', 'B041_C006_1014.mov', 'boatyard', 16, {
    art: 'rope', from: [60, 20, 480], to: [100, 50, 400], gigabytes: 1.4, label: 'fix',
    uses: ['Reel 2 at 00:35:05'], order: 13, camera: 'A7S, 85 mm',
    note: 'Focus drifts in the last two seconds.',
  }),
  clip('anders2', 'Anders on the storm, take 2', 'A013_C004_1015.mov', 'interviews', 187, {
    art: 'wheelhouse', from: [130, 40, 300], to: [120, 36, 320], gigabytes: 15.9, label: 'select',
    shot: 'Oct 15', order: 22, camera: 'FX6, 85 mm', note: 'Tighter. He looks to camera once.',
  }),
  clip('priya2', 'Priya reads the log', 'A014_C005_1016.mov', 'interviews', 288, {
    art: 'priya', from: [220, 10, 320], to: [226, 14, 310], gigabytes: 24.5, label: null,
    proxy: 'none', shot: 'Oct 16', order: 36, camera: 'FX6, 85 mm',
    note: 'Clean audio is on the recorder, not the camera.',
  }),
  clip('horn', 'Fog horn, two blasts', 'SFX_horn_dock.wav', 'sound', 38, {
    sound: 'ambience', frame: 'Stereo', codec: 'WAV, 48 kHz', fps: 0, gigabytes: 0.01,
    proxy: 'not needed', uses: ['Reel 2 at 00:12:30'], shot: 'Oct 13', order: 7,
    camera: 'MixPre 6', note: 'Real horn, recorded from the pier.',
  }),
  clip('andersvo', 'Anders, lavalier', 'A013_anders_lav.wav', 'sound', 402, {
    sound: 'speech', frame: 'Mono', codec: 'WAV, 48 kHz', fps: 0, gigabytes: 0.06, label: 'voice',
    proxy: 'not needed', uses: ['Reel 2 at 00:10:10'], shot: 'Oct 15', order: 21,
    camera: 'MixPre 6', note: 'Synced to Anders at the wheel.',
  }),
  clip('score', 'Tidewater theme, full mix', 'score_tidewater_v5.wav', 'sound', 214, {
    sound: 'music', frame: 'Stereo', codec: 'WAV, 48 kHz', fps: 0, gigabytes: 0.07,
    proxy: 'not needed', uses: ['Reel 2 at 00:00:00', 'Trailer at 00:00:00'], shot: 'Dec 4',
    order: 66, camera: 'Composer upload', note: 'Stems are in the same folder.',
  }),
  clip('map', 'Route map', 'GFX_route_map.mov', 'graphics', 8, {
    art: 'chart', from: [0, 0, 640], to: [80, 60, 440], codec: 'ProRes 4444', gigabytes: 0.9,
    proxy: 'not needed', uses: ['Reel 2 at 00:06:02'], shot: 'Dec 9', order: 70,
    camera: 'Motion graphics', note: 'Boat path is a separate layer.',
  }),
  clip('lower', 'Name card, Anders', 'GFX_name_anders.mov', 'graphics', 6, {
    title: 'Anders Holm', codec: 'ProRes 4444', gigabytes: 0.4, proxy: 'not needed',
    uses: ['Reel 2 at 00:10:18'], shot: 'Dec 9', order: 71, camera: 'Motion graphics',
    note: 'Transparent background.',
  }),
];

const CARD: Clip[] = [
  clip('c1', 'Gulls, wide', 'B044_C001_1018.mov', 'card', 27, {
    art: 'gulls', from: [80, 40, 520], to: [0, 0, 640], gigabytes: 2.3, proxy: 'none',
    shot: 'Oct 18', order: 51, camera: 'A7S, 70 mm',
  }),
  clip('c2', 'Wake from above', 'D005_C002_1018.mov', 'card', 44, {
    art: 'aerial', from: [200, 100, 340], to: [140, 60, 420], fps: 60, codec: 'H.265',
    gigabytes: 1.4, proxy: 'none', shot: 'Oct 18', order: 52, camera: 'Drone, 24 mm',
  }),
  clip('c3', 'Lighthouse, morning', 'A015_C001_1018.mov', 'card', 63, {
    art: 'lighthouse', from: [60, 40, 420], to: [40, 20, 460], gigabytes: 5.4, proxy: 'none',
    shot: 'Oct 18', order: 53, camera: 'FX6, 85 mm',
  }),
  clip('c4', 'Buoys, close', 'B044_C003_1018.mov', 'card', 12, {
    art: 'buoys', from: [180, 60, 260], to: [240, 60, 260], gigabytes: 1, proxy: 'none',
    shot: 'Oct 18', order: 54, camera: 'A7S, 85 mm',
  }),
];

type SmartId = 'all' | 'unused' | 'heavy';
type Place = SmartId | BinId;

const BINS: Array<{id: BinId; label: string}> = [
  {id: 'interviews', label: 'Interviews'},
  {id: 'harbor', label: 'Harbor'},
  {id: 'boatyard', label: 'Boatyard'},
  {id: 'sound', label: 'Sound'},
  {id: 'graphics', label: 'Graphics'},
  {id: 'card', label: 'Card A015'},
];
const SMART: Array<{id: SmartId; label: string}> = [
  {id: 'all', label: 'Everything'},
  {id: 'unused', label: 'Not in the edit'},
  {id: 'heavy', label: 'Needs a proxy'},
];

const LABELS: Array<{id: LabelId; name: string; tone: string}> = [
  {id: 'select', name: 'Select', tone: 'var(--mb-green)'},
  {id: 'scenic', name: 'Scenic', tone: 'var(--mb-blue)'},
  {id: 'voice', name: 'Voice', tone: 'var(--mb-amber)'},
  {id: 'fix', name: 'Needs work', tone: 'var(--mb-red)'},
];

const DRIVE_GB = 1000;
const OTHER_GB = 583;

function isIn(c: Clip, place: Place): boolean {
  if (place === 'all') return true;
  if (place === 'unused') return c.uses.length === 0;
  if (place === 'heavy') return c.proxy === 'none';
  return c.bin === place;
}

// ============= FORMATTING =============

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');

function clock(seconds: number): string {
  return \`\${two(seconds / 60)}:\${two(seconds % 60)}\`;
}

function timecode(seconds: number, fps: number): string {
  const rate = fps === 0 ? 24 : fps;
  return \`\${clock(seconds)}:\${two((seconds % 1) * (rate - 0.01))}\`;
}

function weight(gb: number): string {
  return gb < 1 ? \`\${Math.round(gb * 1000)} MB\` : \`\${gb.toFixed(1)} GB\`;
}

// ============= STYLES =============

const BRAND = {
  '--mb-brand': 'light-dark(#0b6b62, #6fd8c9)',
  '--mb-brand-soft': 'light-dark(#dcf1ee, #12332f)',
  '--mb-ring': 'light-dark(#0f8a7e, #4fc9b8)',
  '--mb-green': 'light-dark(#1f9d55, #4fcf86)',
  '--mb-blue': 'light-dark(#2f7fd6, #6fb2ff)',
  '--mb-amber': 'light-dark(#c98508, #f2bd4b)',
  '--mb-red': 'light-dark(#cf3b30, #ff7d72)',
} as CSSProperties;

const MID = '@media (max-width: 1179px)';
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
  search: {width: {default: 260, [NARROW]: 'auto'}, flexGrow: {default: 0, [NARROW]: 1}, minWidth: 0},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},

  // ---- bins ----
  rail: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    paddingBlock: 12,
    paddingInline: 8,
    boxSizing: 'border-box',
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
  },
  bins: {
    display: 'flex',
    flexDirection: {default: 'column', [MID]: 'row'},
    flexShrink: 0,
    gap: {default: 2, [MID]: 4},
    overflowX: {default: 'visible', [MID]: 'auto'},
    scrollbarWidth: 'none',
    paddingInline: {default: 0, [MID]: 12},
    paddingBlock: {default: 0, [MID]: 8},
    borderBlockEndWidth: {default: 0, [MID]: 1},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  binBreak: {
    flexShrink: 0,
    height: {default: 1, [MID]: 'auto'},
    width: {default: 'auto', [MID]: 1},
    marginBlock: {default: 8, [MID]: 8},
    marginInline: {default: 12, [MID]: 4},
    backgroundColor: 'var(--color-border)',
  },
  bin: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    height: {default: 32, [NARROW]: 40},
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    whiteSpace: 'nowrap',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  binOn: {backgroundColor: 'var(--mb-brand-soft)', color: 'var(--mb-brand)', fontWeight: 600},
  binCount: {
    marginInlineStart: {default: 'auto', [MID]: 0},
    fontSize: 13,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  drive: {marginBlockStart: 'auto', paddingInline: 12, paddingBlock: '16px 6px'},
  driveRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-primary)',
  },
  meter: {
    display: 'flex',
    gap: 2,
    height: 8,
    marginBlockStart: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'var(--color-track)',
  },
  meterOther: {backgroundColor: 'var(--color-text-disabled)'},
  meterMine: {
    backgroundColor: 'var(--mb-ring)',
    transitionProperty: 'width',
    transitionDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },

  // ---- clip area ----
  area: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    minHeight: 48,
    paddingInline: {default: 16, [NARROW]: 12},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  labels: {display: 'flex', gap: 2, minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none'},
  label: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
    height: {default: 28, [NARROW]: 40},
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  labelOn: {
    backgroundColor: 'var(--color-overlay-pressed)',
    color: 'var(--color-text-primary)',
    fontWeight: 500,
  },
  dot: {width: 9, height: 9, borderRadius: 5, flexShrink: 0},
  sizer: {width: 96, display: {default: 'block', [MID]: 'none'}},
  sorter: {flexShrink: 0},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden'},
  grid: {
    display: 'grid',
    gap: {default: '18px 14px', [NARROW]: '16px 10px'},
    paddingInline: {default: 16, [NARROW]: 12},
    paddingBlock: '16px 32px',
  },

  // ---- tile ----
  tile: {
    display: 'block',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    textAlign: 'start',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  well: {
    position: 'relative',
    display: 'block',
    aspectRatio: '16 / 9',
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: '#0b0e11',
    boxShadow: '0 0 0 1px var(--color-border)',
  },
  wellOn: {
    boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--mb-ring)',
  },
  chip: {
    position: 'absolute',
    paddingBlock: 1,
    paddingInline: 6,
    borderRadius: 5,
    backgroundColor: 'rgba(8,9,11,.76)',
    color: '#f3f5f7',
    fontSize: 12,
    lineHeight: '17px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  chipTime: {insetBlockEnd: 6, insetInlineEnd: 6},
  chipFlag: {insetBlockStart: 6, insetInlineStart: 6},
  head2: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: '#ffffff',
    boxShadow: '0 0 0 1px rgba(0,0,0,.4)',
    pointerEvents: 'none',
  },
  name: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    marginBlockStart: 8,
    fontSize: 14,
    lineHeight: '18px',
    fontWeight: 500,
  },
  under: {
    display: 'block',
    marginBlockStart: 1,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },

  // ---- list ----
  list: {display: 'block', paddingInline: {default: 8, [NARROW]: 4}, paddingBlock: '4px 32px'},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '76px minmax(0, 1fr) 96px 62px 128px 74px 66px',
      [MID]: '76px minmax(0, 1fr) 62px 74px 66px',
      [NARROW]: '76px minmax(0, 1fr) 54px',
    },
    alignItems: 'center',
    columnGap: 14,
    width: '100%',
    minHeight: 54,
    paddingInline: 8,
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
  rowOn: {backgroundColor: 'var(--mb-brand-soft)'},
  listHead: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
    minHeight: 32,
    borderRadius: 0,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-body)',
    cursor: 'default',
  },
  rowWell: {borderRadius: 6, width: 76},
  end: {textAlign: 'end'},
  hideMid: {display: {default: 'block', [MID]: 'none'}},
  hideNarrow: {display: {default: 'block', [NARROW]: 'none'}},

  // ---- preview ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    padding: 16,
    height: '100%',
    boxSizing: 'border-box',
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
  },
  monitor: {
    position: 'relative',
    aspectRatio: '16 / 9',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0b0e11',
    flexShrink: 0,
  },
  film: {
    position: 'relative',
    display: 'flex',
    height: 40,
    marginBlockStart: 6,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: '#0b0e11',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  filmFrame: {flex: 1, minWidth: 0, boxShadow: 'inset -1px 0 0 rgba(0,0,0,.55)', overflow: 'hidden'},
  transport: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 6},
  tc: {fontSize: 14, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  clipName: {
    margin: 0,
    fontSize: 17,
    lineHeight: '22px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  note: {
    marginBlock: '4px 0',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  picks: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6},
  pick: {
    justifyContent: 'flex-start',
    height: {default: 32, [NARROW]: 44},
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'var(--color-text-primary)',
  },
  pickOn: {boxShadow: 'inset 0 0 0 2px var(--mb-ring)', backgroundColor: 'var(--mb-brand-soft)'},
  facts: {display: 'grid', margin: 0, gap: 7, fontSize: 14, lineHeight: '19px'},
  fact: {display: 'flex', justifyContent: 'space-between', gap: 16},
  factKey: {color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  factValue: {
    margin: 0,
    color: 'var(--color-text-primary)',
    textAlign: 'end',
    fontVariantNumeric: 'tabular-nums',
    overflowWrap: 'anywhere',
  },
  rule: {height: 1, backgroundColor: 'var(--color-border)', flexShrink: 0},
  proxy: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 32},
  proxyReady: {minHeight: 20},
  proxyTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--color-track)',
  },
  proxyFill: {display: 'block', height: '100%', backgroundColor: 'var(--mb-ring)'},
  sheet: {display: 'flex', flexDirection: 'column', gap: 16, paddingBlockEnd: 8},

  // ---- import ----
  card: {display: 'grid', gap: 2, paddingInline: 16},
  cardRow: {
    display: 'grid',
    gridTemplateColumns: '22px 96px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 68,
    paddingInline: 8,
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
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: 20,
    height: 20,
    borderRadius: 6,
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    color: 'transparent',
  },
  tickOn: {backgroundColor: 'var(--mb-ring)', boxShadow: 'none', color: 'var(--color-background-popover)'},
  dialogHead: {padding: '20px 20px 10px 24px'},
  dialogFoot: {display: 'flex', alignItems: 'center', gap: 8, padding: '16px 24px 24px'},
});

// ============= PICTURE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#0f8a7e" />
      <rect x="5" y="6" width="7" height="6" rx="1.6" fill="#fff" />
      <rect x="14" y="6" width="7" height="6" rx="1.6" fill="#bdf0e6" />
      <rect x="5" y="14" width="7" height="6" rx="1.6" fill="#bdf0e6" />
      <path d="M14 15.6c0-.9.7-1.6 1.6-1.6h3.8c.9 0 1.6.7 1.6 1.6v2.8c0 .9-.7 1.6-1.6 1.6h-3.8c-.9 0-1.6-.7-1.6-1.6z" fill="#fff" />
      <path d="M16.5 15.4v3.2l2.8-1.6z" fill="#0f8a7e" />
    </svg>
  );
}

/** One bar per slice of sound. Speech comes in phrases, music swells, air hums. */
function levels(kind: SoundKind, seed: number, count: number): number[] {
  let state = seed * 977 + 41;
  return Array.from({length: count}, (_, i) => {
    state = (state * 1103 + 12345) % 65536;
    const noise = state / 65536;
    const p = i / count;
    if (kind === 'speech') {
      const phrase = Math.sin(p * 46 + seed) + Math.sin(p * 17 + 1.3);
      return phrase < -0.5 ? 0.04 + noise * 0.05 : 0.22 + noise * 0.68;
    }
    if (kind === 'music') {
      return 0.22 + 0.42 * Math.sin(Math.PI * Math.min(1, p * 1.25)) + noise * 0.3;
    }
    const blast = Math.exp(-((p - 0.3) ** 2) / 0.006) + Math.exp(-((p - 0.62) ** 2) / 0.009);
    return Math.min(0.96, 0.1 + noise * 0.12 + blast * 0.72);
  });
}

const SOUND_TONE: Record<SoundKind, string> = {
  speech: '#f0c063',
  music: '#a99af0',
  ambience: '#5fd0bf',
};

function Wave({kind, seed, bars}: {kind: SoundKind; seed: number; bars: number}) {
  const path = useMemo(
    () =>
      levels(kind, seed, bars)
        .map((v, i) => \`M\${i * 4 + 2} \${50 - v * 40}V\${50 + v * 40}\`)
        .join(''),
    [kind, seed, bars],
  );
  return (
    <svg
      viewBox={\`0 0 \${bars * 4} 100\`}
      preserveAspectRatio="none"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <path d={path} stroke={SOUND_TONE[kind]} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function NameCard({title}: {title: string}) {
  return (
    <svg viewBox="0 0 640 360" aria-hidden="true" {...stylex.props(s.art)}>
      <defs>
        <pattern id="mb-check" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="#23282d" />
          <path d="M0 0h20v20H0zM20 20h20v20H20z" fill="#2d3339" />
        </pattern>
      </defs>
      <rect width="640" height="360" fill="url(#mb-check)" />
      <rect x="56" y="206" width="8" height="88" fill="#f2b54b" />
      <g fill="#ffffff" fontFamily="Figtree, system-ui, sans-serif">
        <text x="84" y="248" fontSize="46" fontWeight="650">
          {title}
        </text>
        <text x="84" y="286" fontSize="27" opacity="0.82">
          Keeper, third generation
        </text>
      </g>
    </svg>
  );
}

function Picture({clip: c, at, bars = 64}: {clip: Clip; at: number; bars?: number}) {
  if (c.sound != null) return <Wave kind={c.sound} seed={c.seed} bars={bars} />;
  if (c.title != null) return <NameCard title={c.title} />;
  const view = c.from.map((v, i) => v + (c.to[i] - v) * at);
  const height = (view[2] * 9) / 16;
  const top = Math.min(view[1], 360 - height);
  const left = Math.min(view[0], 640 - view[2]);
  return (
    <svg
      viewBox={\`\${left} \${Math.max(0, top)} \${view[2]} \${height}\`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <use href={\`#shot-\${c.art}\`} width="640" height="360" />
    </svg>
  );
}

// ============= PARTS =============

/** Pointer position across an element, 0 to 1. Null when the pointer is away. */
function useScrub() {
  const [at, setAt] = useState<number | null>(null);
  return {
    at,
    scrub: {
      onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
        if (e.pointerType === 'touch') return;
        const box = e.currentTarget.getBoundingClientRect();
        setAt(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)));
      },
      onPointerLeave: () => setAt(null),
    },
  };
}

function toneOf(label: LabelId | null): string | null {
  return LABELS.find(l => l.id === label)?.tone ?? null;
}

function usedText(c: Clip): string {
  if (c.uses.length === 0) return 'Not in the edit';
  if (c.uses.length === 1) return 'Used once';
  return c.uses.length === 2 ? 'Used twice' : \`Used \${c.uses.length} times\`;
}

function Well({
  clip: c,
  isOn,
  small,
  making,
}: {
  clip: Clip;
  isOn: boolean;
  small?: boolean;
  making?: number;
}) {
  const {at, scrub} = useScrub();
  const isSmall = small === true;
  return (
    <span {...scrub} {...stylex.props(s.well, isSmall && s.rowWell, isOn && !isSmall && s.wellOn)}>
      <Picture clip={c} at={at ?? 0} bars={isSmall ? 26 : 64} />
      {c.proxy === 'none' && !isSmall && (
        <span {...stylex.props(s.chip, s.chipFlag)}>
          {making == null ? 'No proxy' : \`Proxy \${Math.round(making)}%\`}
        </span>
      )}
      {!isSmall && (
        <span {...stylex.props(s.chip, s.chipTime)}>
          {at == null ? clock(c.seconds) : timecode(at * c.seconds, c.fps)}
        </span>
      )}
      {at != null && <span {...stylex.props(s.head2)} style={{insetInlineStart: \`\${at * 100}%\`}} />}
    </span>
  );
}

function Tile({
  clip: c,
  isOn,
  making,
  onPick,
}: {
  clip: Clip;
  isOn: boolean;
  making?: number;
  onPick: () => void;
}) {
  const tone = toneOf(c.label);
  return (
    <button
      type="button"
      data-clip={c.id}
      aria-label={\`\${c.name}, \${clock(c.seconds)}, \${usedText(c)}\`}
      aria-pressed={isOn}
      onClick={onPick}
      {...stylex.props(s.tile)}>
      <Well clip={c} isOn={isOn} making={making} />
      <span {...stylex.props(s.name)}>
        {tone != null && <span {...stylex.props(s.dot)} style={{backgroundColor: tone}} />}
        <span {...stylex.props(s.cut)}>{c.name}</span>
      </span>
      <span {...stylex.props(s.under, s.cut)}>{usedText(c)}</span>
    </button>
  );
}

function Row({clip: c, isOn, onPick}: {clip: Clip; isOn: boolean; onPick: () => void}) {
  const label = LABELS.find(l => l.id === c.label);
  return (
    <button
      type="button"
      data-clip={c.id}
      aria-pressed={isOn}
      onClick={onPick}
      {...stylex.props(s.row, isOn && s.rowOn)}>
      <Well clip={c} isOn={isOn} small />
      <span {...stylex.props(s.cut)}>{c.name}</span>
      <span {...stylex.props(s.label, s.hideMid)} style={{paddingInline: 0, height: 'auto'}}>
        {label != null && (
          <>
            <span
              {...stylex.props(s.dot)}
              style={{backgroundColor: label.tone, display: 'inline-block', marginInlineEnd: 7}}
            />
            {label.name}
          </>
        )}
      </span>
      <span {...stylex.props(s.num, s.end)}>{clock(c.seconds)}</span>
      <span {...stylex.props(s.quiet, s.hideMid, s.cut)}>{c.codec}</span>
      <span {...stylex.props(s.quiet, s.num, s.end, s.hideNarrow)}>{weight(c.gigabytes)}</span>
      <span {...stylex.props(s.quiet, s.num, s.end, s.hideNarrow)}>
        {c.uses.length === 0 ? 'Unused' : \`\${c.uses.length}×\`}
      </span>
    </button>
  );
}

function Fact({name, children}: {name: string; children: ReactNode}) {
  return (
    <div {...stylex.props(s.fact)}>
      <dt {...stylex.props(s.factKey)}>{name}</dt>
      <dd {...stylex.props(s.factValue)}>{children}</dd>
    </div>
  );
}

function Preview({
  clip: c,
  isPlaying,
  setPlaying,
  making,
  onLabel,
  onProxy,
  onAdd,
}: {
  clip: Clip;
  isPlaying: boolean;
  setPlaying: (on: boolean) => void;
  making: number | null;
  onLabel: (label: LabelId | null) => void;
  onProxy: () => void;
  onAdd: () => void;
}) {
  const [at, setAt] = useState(0.34);
  const film = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPlaying) return undefined;
    let last = 0;
    let frame = requestAnimationFrame(function step(now) {
      const passed = last === 0 ? 0 : (now - last) / 1000;
      last = now;
      setAt(p => (p + passed / Math.min(c.seconds, 60)) % 1);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, c.seconds]);

  const seek = (x: number) => {
    const box = film.current?.getBoundingClientRect();
    if (box == null) return;
    setAt(Math.min(1, Math.max(0, (x - box.left) / box.width)));
  };
  const onKey = (e: ReactKeyboardEvent) => {
    const step = {ArrowLeft: -0.02, ArrowRight: 0.02}[e.key];
    if (step == null) return;
    e.preventDefault();
    e.stopPropagation();
    setAt(p => Math.min(1, Math.max(0, p + step)));
  };

  return (
    <>
      <div>
        <div {...stylex.props(s.monitor)}>
          <Picture clip={c} at={at} bars={96} />
          {c.sound != null && (
            <span {...stylex.props(s.head2)} style={{insetInlineStart: \`\${at * 100}%\`}} />
          )}
        </div>
        <div
          ref={film}
          role="slider"
          tabIndex={0}
          aria-label="Position in clip"
          aria-valuemin={0}
          aria-valuemax={Math.round(c.seconds)}
          aria-valuenow={Math.round(at * c.seconds)}
          aria-valuetext={timecode(at * c.seconds, c.fps)}
          onKeyDown={onKey}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setPlaying(false);
            seek(e.clientX);
          }}
          onPointerMove={e => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e.clientX);
          }}
          {...stylex.props(s.film)}>
          {c.sound != null ? (
            <Wave kind={c.sound} seed={c.seed + 3} bars={150} />
          ) : (
            [0, 0.25, 0.5, 0.75, 1].map(p => (
              <span key={p} {...stylex.props(s.filmFrame)}>
                <Picture clip={c} at={p} />
              </span>
            ))
          )}
          <span {...stylex.props(s.head2)} style={{insetInlineStart: \`\${at * 100}%\`}} />
        </div>
        <div {...stylex.props(s.transport)}>
          <IconButton
            label={isPlaying ? 'Pause' : 'Play'}
            tooltip={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            size="sm"
            variant="secondary"
            icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
            onClick={() => setPlaying(!isPlaying)}
          />
          <span {...stylex.props(s.tc)}>{timecode(at * c.seconds, c.fps)}</span>
          <span {...stylex.props(s.gap)} />
          <span {...stylex.props(s.quiet, s.num)}>{clock(c.seconds)}</span>
        </div>
      </div>

      <div>
        <h2 {...stylex.props(s.clipName)}>{c.name}</h2>
        {c.note !== '' && <p {...stylex.props(s.note)}>{c.note}</p>}
      </div>

      <div role="group" aria-label="Label" {...stylex.props(s.picks)}>
        {LABELS.map(l => (
          <button
            key={l.id}
            type="button"
            aria-pressed={c.label === l.id}
            onClick={() => onLabel(c.label === l.id ? null : l.id)}
            {...stylex.props(s.label, s.pick, c.label === l.id && s.pickOn)}>
            <span {...stylex.props(s.dot)} style={{backgroundColor: l.tone}} />
            {l.name}
          </button>
        ))}
      </div>

      <Button label="Add to Reel 2" variant="primary" width="100%" onClick={onAdd} />

      <dl {...stylex.props(s.facts)}>
        {c.uses.map((u, i) => (
          <Fact key={\`\${u}-\${i}\`} name={i === 0 ? 'In the edit' : ''}>
            {u}
          </Fact>
        ))}
        {c.uses.length === 0 && <Fact name="In the edit">Not yet</Fact>}
      </dl>
      <div {...stylex.props(s.rule)} />
      <dl {...stylex.props(s.facts)}>
        <Fact name="File">{c.file}</Fact>
        <Fact name={c.sound == null ? 'Frame' : 'Channels'}>
          {c.fps === 0 ? c.frame : \`\${c.frame}, \${c.fps} fps\`}
        </Fact>
        <Fact name="Format">{c.codec}</Fact>
        <Fact name="Size">{weight(c.gigabytes)}</Fact>
        <Fact name={c.sound == null ? 'Camera' : 'Source'}>{c.camera}</Fact>
        <Fact name={c.bin === 'graphics' ? 'Made' : 'Recorded'}>{c.shot}</Fact>
      </dl>
      {c.proxy !== 'not needed' && (
        <>
          <div {...stylex.props(s.rule)} />
          <div {...stylex.props(s.proxy, c.proxy === 'ready' && s.proxyReady)}>
            <span {...stylex.props(s.factKey)}>Proxy</span>
            {making != null ? (
              <>
                <span
                  role="progressbar"
                  aria-label="Making proxy"
                  aria-valuenow={Math.round(making)}
                  {...stylex.props(s.proxyTrack)}>
                  <span {...stylex.props(s.proxyFill)} style={{width: \`\${making}%\`}} />
                </span>
                <span {...stylex.props(s.quiet, s.num)}>{Math.round(making)}%</span>
              </>
            ) : (
              <>
                <span {...stylex.props(s.gap)} />
                {c.proxy === 'ready' ? (
                  <span {...stylex.props(s.factValue)}>1080p, ready</span>
                ) : (
                  <Button label="Make a proxy" variant="secondary" size="sm" onClick={onProxy} />
                )}
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}

function ImportCard({
  isOpen,
  clips,
  onClose,
  onImport,
}: {
  isOpen: boolean;
  clips: Clip[];
  onClose: () => void;
  onImport: (ids: string[]) => void;
}) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const picked = clips.filter(c => !skipped.includes(c.id));
  const total = picked.reduce((n, c) => n + c.gigabytes, 0);
  const toggle = (id: string) =>
    setSkipped(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]));
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={560} padding={0}>
      <div {...stylex.props(s.dialogHead)}>
        <DialogHeader
          title="Import from card A015"
          subtitle="Recorded October 18"
          onOpenChange={open => !open && onClose()}
        />
      </div>
      {clips.length === 0 ? (
        <EmptyState
          isCompact
          title="Everything on this card is imported"
          description="Safe to eject it."
        />
      ) : (
        <div {...stylex.props(s.card)}>
          {clips.map(c => {
            const isPicked = !skipped.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                role="checkbox"
                aria-checked={isPicked}
                onClick={() => toggle(c.id)}
                {...stylex.props(s.cardRow)}>
                <span {...stylex.props(s.tick, isPicked && s.tickOn)}>
                  <Icon icon={CheckIcon} size="xsm" />
                </span>
                <span {...stylex.props(s.well)}>
                  <Picture clip={c} at={0} />
                </span>
                <span {...stylex.props(s.cut)}>
                  {c.name}
                  <span {...stylex.props(s.under, s.cut)}>{c.camera}</span>
                </span>
                <span {...stylex.props(s.quiet, s.num, s.end)}>
                  {clock(c.seconds)}
                  <br />
                  {weight(c.gigabytes)}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div {...stylex.props(s.dialogFoot)}>
        <span {...stylex.props(s.quiet, s.num)}>
          {picked.length > 0 ? \`\${weight(total)} to copy\` : ''}
        </span>
        <span {...stylex.props(s.gap)} />
        <Button label={clips.length === 0 ? 'Close' : 'Cancel'} variant="ghost" onClick={onClose} />
        {clips.length > 0 && (
          <Button
            label={picked.length === 1 ? 'Import 1 clip' : \`Import \${picked.length} clips\`}
            variant="primary"
            isDisabled={picked.length === 0}
            onClick={() => onImport(picked.map(c => c.id))}
          />
        )}
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

type Sort = 'edit' | 'name' | 'length' | 'size' | 'shot';

export default function VideoEditorMediaBin() {
  const toast = useToast();
  const isMid = useMediaQuery('(max-width: 1179px)');
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [clips, setClips] = useState(CLIPS);
  const [onCard, setOnCard] = useState(CARD);
  const [place, setPlace] = useState<Place>('all');
  const [label, setLabel] = useState<LabelId | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('edit');
  const [view, setView] = useState('grid');
  const [tile, setTile] = useState(196);
  const [pickedId, setPickedId] = useState('light');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [making, setMaking] = useState<Record<string, number>>({});

  const picked = clips.find(c => c.id === pickedId) ?? clips[0];
  const patch = (id: string, change: Partial<Clip>) =>
    setClips(list => list.map(c => (c.id === id ? {...c, ...change} : c)));

  // Proxies render a few percent at a time, then the clip leaves "Needs a proxy".
  const isMaking = Object.keys(making).length > 0;
  useEffect(() => {
    if (!isMaking) return undefined;
    const timer = setInterval(() => {
      setMaking(jobs => {
        const next: Record<string, number> = {};
        for (const [id, done] of Object.entries(jobs)) {
          if (done < 100) next[id] = Math.min(100, done + 4);
        }
        return next;
      });
    }, 120);
    return () => clearInterval(timer);
  }, [isMaking]);
  const finished = Object.keys(making).filter(id => making[id] >= 100);
  useEffect(() => {
    if (finished.length === 0) return;
    setClips(list => list.map(c => (finished.includes(c.id) ? {...c, proxy: 'ready'} : c)));
  }, [finished.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const needle = query.trim().toLowerCase();
  const found = clips.filter(
    c =>
      isIn(c, place) &&
      (needle === '' ||
        [c.name, c.file, c.note, c.camera, c.codec].some(t => t.toLowerCase().includes(needle))),
  );
  const shown = found
    .filter(c => label == null || c.label === label)
    .sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'length') return b.seconds - a.seconds;
      if (sort === 'size') return b.gigabytes - a.gigabytes;
      if (sort === 'shot') return a.order - b.order;
      return 0;
    });

  const pick = (id: string) => {
    setPickedId(id);
    setIsPlaying(false);
    if (isPhone) setIsSheetOpen(true);
  };

  const onGridKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key === ' ') {
      e.preventDefault();
      setIsPlaying(on => !on);
      return;
    }
    const cols =
      view === 'grid'
        ? getComputedStyle(e.currentTarget).gridTemplateColumns.split(' ').length
        : 1;
    const step = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols}[e.key];
    if (step == null) return;
    e.preventDefault();
    const next = shown[shown.findIndex(c => c.id === pickedId) + step];
    if (next == null) return;
    setPickedId(next.id);
    e.currentTarget.querySelector<HTMLElement>(\`[data-clip="\${next.id}"]\`)?.focus();
  };

  const media = clips.reduce((n, c) => n + c.gigabytes, 0);
  const bins = (
    <nav aria-label="Bins" {...stylex.props(s.bins)}>
      {[...SMART, null, ...BINS].map(b => {
        if (b == null) return <span key="break" {...stylex.props(s.binBreak)} />;
        const count = clips.filter(c => isIn(c, b.id)).length;
        if (b.id === 'card' && count === 0) return null;
        return (
          <button
            key={b.id}
            type="button"
            aria-pressed={place === b.id}
            onClick={() => setPlace(b.id)}
            {...stylex.props(s.bin, place === b.id && s.binOn)}>
            {b.label}
            <span {...stylex.props(s.binCount)}>{count}</span>
          </button>
        );
      })}
    </nav>
  );

  const preview = (
    <Preview
      key={picked.id}
      clip={picked}
      isPlaying={isPlaying}
      setPlaying={setIsPlaying}
      making={making[picked.id] ?? null}
      onLabel={next => patch(picked.id, {label: next})}
      onProxy={() => setMaking(jobs => ({...jobs, [picked.id]: 0}))}
      onAdd={() => {
        patch(picked.id, {uses: [...picked.uses, 'Reel 2 at 00:14:36']});
        toast({
          body: \`\${picked.name} added to the end of Reel 2\`,
          endContent: (
            <Button
              label="Undo"
              variant="ghost"
              size="sm"
              onClick={() => patch(picked.id, {uses: picked.uses})}
            />
          ),
        });
      }}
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
            <Heading
              level={1}
              xstyle={s.wide}
              style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              Harbor Light
            </Heading>
            <span {...stylex.props(s.quiet, s.wide)}>Media</span>
            <span {...stylex.props(s.gap, s.wide)} />
            <div {...stylex.props(s.search)}>
              <TextInput
                label="Search clips, notes and cameras"
                isLabelHidden
                width="100%"
                startIcon={SearchIcon}
                hasClear
                placeholder="Search clips and notes"
                value={query}
                onChange={v => setQuery(v)}
              />
            </div>
            <Button
              label="Import"
              variant="primary"
              isIconOnly={isPhone}
              icon={<Icon icon={DownloadIcon} size="sm" />}
              onClick={() => setIsImporting(true)}
            />
          </div>
        </LayoutHeader>
      }
      start={
        isMid ? undefined : (
          <LayoutPanel width={208} padding={0} hasDivider isScrollable={false} label="Bins">
            <div {...stylex.props(s.rail)}>
              {bins}
              <section aria-label="Edit drive" {...stylex.props(s.drive)}>
                <div {...stylex.props(s.driveRow)}>
                  <span>Edit drive</span>
                  <span {...stylex.props(s.quiet, s.num)}>
                    {Math.round(DRIVE_GB - OTHER_GB - media)} GB free
                  </span>
                </div>
                <div {...stylex.props(s.meter)}>
                  <span
                    {...stylex.props(s.meterOther)}
                    style={{width: \`\${(OTHER_GB / DRIVE_GB) * 100}%\`}}
                  />
                  <span
                    {...stylex.props(s.meterMine)}
                    style={{width: \`\${(media / DRIVE_GB) * 100}%\`}}
                  />
                </div>
              </section>
            </div>
          </LayoutPanel>
        )
      }
      end={
        isPhone ? undefined : (
          <LayoutPanel
            width={isMid ? 300 : 332}
            padding={0}
            hasDivider
            isScrollable={false}
            label="Selected clip">
            <div {...stylex.props(s.side)}>{preview}</div>
          </LayoutPanel>
        )
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.area)}>
            {isMid && bins}
            <div {...stylex.props(s.bar)}>
              <div role="group" aria-label="Filter by label" {...stylex.props(s.labels)}>
                {LABELS.map(l => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={label === l.id}
                    onClick={() => setLabel(label === l.id ? null : l.id)}
                    {...stylex.props(s.label, label === l.id && s.labelOn)}>
                    <span {...stylex.props(s.dot)} style={{backgroundColor: l.tone}} />
                    {l.name}
                    <span {...stylex.props(s.num)}>
                      {found.filter(c => c.label === l.id).length}
                    </span>
                  </button>
                ))}
              </div>
              <span {...stylex.props(s.gap)} />
              {view === 'grid' && (
                <div {...stylex.props(s.sizer)}>
                  <Slider
                    label="Thumbnail size"
                    isLabelHidden
                    valueDisplay="none"
                    min={140}
                    max={320}
                    value={tile}
                    onChange={(v: number) => setTile(v)}
                  />
                </div>
              )}
              {!isPhone && (
                <span {...stylex.props(s.sorter)}>
                  <Selector
                    label="Sort clips"
                    isLabelHidden
                    size="sm"
                    variant="ghost"
                    value={sort}
                    onChange={v => setSort(v as Sort)}
                    options={[
                      {value: 'edit', label: 'My order'},
                      {value: 'name', label: 'Name'},
                      {value: 'shot', label: 'Date recorded'},
                      {value: 'length', label: 'Longest'},
                      {value: 'size', label: 'Largest'},
                    ]}
                  />
                </span>
              )}
              <SegmentedControl label="View" size="sm" value={view} onChange={setView}>
                <SegmentedControlItem
                  value="grid"
                  label="Grid"
                  isLabelHidden
                  icon={<Icon icon={LayoutGridIcon} size="sm" />}
                />
                <SegmentedControlItem
                  value="list"
                  label="List"
                  isLabelHidden
                  icon={<Icon icon={ListIcon} size="sm" />}
                />
              </SegmentedControl>
            </div>
            <div {...stylex.props(s.scroll)}>
              {shown.length === 0 ? (
                <EmptyState
                  title="No clips here"
                  description="Try another bin, or clear the search and label."
                  actions={
                    <Button
                      label="Show everything"
                      variant="secondary"
                      onClick={() => {
                        setPlace('all');
                        setLabel(null);
                        setQuery('');
                      }}
                    />
                  }
                />
              ) : view === 'grid' ? (
                <div
                  role="group"
                  aria-label="Clips"
                  onKeyDown={onGridKey}
                  {...stylex.props(s.grid)}
                  style={{
                    gridTemplateColumns: isPhone
                      ? 'repeat(2, minmax(0, 1fr))'
                      : \`repeat(auto-fill, minmax(\${tile}px, 1fr))\`,
                  }}>
                  {shown.map(c => (
                    <Tile
                      key={c.id}
                      clip={c}
                      isOn={c.id === picked.id}
                      making={making[c.id]}
                      onPick={() => pick(c.id)}
                    />
                  ))}
                </div>
              ) : (
                <div role="group" aria-label="Clips" onKeyDown={onGridKey} {...stylex.props(s.list)}>
                  <div {...stylex.props(s.row, s.listHead)}>
                    <span />
                    <span>Name</span>
                    <span {...stylex.props(s.hideMid)}>Label</span>
                    <span {...stylex.props(s.end)}>Length</span>
                    <span {...stylex.props(s.hideMid)}>Format</span>
                    <span {...stylex.props(s.end, s.hideNarrow)}>Size</span>
                    <span {...stylex.props(s.end, s.hideNarrow)}>In edit</span>
                  </div>
                  {shown.map(c => (
                    <Row key={c.id} clip={c} isOn={c.id === picked.id} onPick={() => pick(c.id)} />
                  ))}
                </div>
              )}
            </div>
          </div>
          <ImportCard
            isOpen={isImporting}
            clips={onCard}
            onClose={() => setIsImporting(false)}
            onImport={ids => {
              setClips(list => [...onCard.filter(c => ids.includes(c.id)), ...list]);
              setOnCard(list => list.filter(c => !ids.includes(c.id)));
              setIsImporting(false);
              setPlace('card');
              setLabel(null);
              setQuery('');
              setPickedId(ids[0]);
              setMaking(jobs => ({...jobs, ...Object.fromEntries(ids.map(id => [id, 0]))}));
              toast({
                body: \`Imported \${ids.length === 1 ? '1 clip' : \`\${ids.length} clips\`}. Making proxies now.\`,
              });
            }}
          />
          {isPhone && (
            <BottomSheet
              isOpen={isSheetOpen}
              onOpenChange={setIsSheetOpen}
              label={picked.name}
              height="tall">
              <div {...stylex.props(s.sheet)}>{preview}</div>
            </BottomSheet>
          )}
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};