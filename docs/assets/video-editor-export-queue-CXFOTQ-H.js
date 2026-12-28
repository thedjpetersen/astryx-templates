var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Export Queue: turn a finished reel into files and watch them render.
 *
 * Frame: LayoutHeader 52 | LayoutContent split into a work column (presets
 * beside the monitor, render queue below) and a 344px settings column that
 * ends in the file estimate and Add to queue.
 *
 * The estimate is worked out, not typed: picture and sound rates times the
 * marked range, checked against what the chosen drive has left once the queue
 * is done. The monitor shows what the file will hold, so a vertical size crops
 * it, captions and timecode appear on it, and a sound file has no picture.
 *
 * The queue renders one file at a time at that codec's real speed. Files can
 * be paused, moved ahead, retried on a drive with room, or removed.
 *
 * Responsive contract:
 * - >=1200px: presets, monitor, queue and settings all visible.
 * - 760 to 1199px: presets run across the top of the monitor.
 * - <760px: Settings and Queue are two views, with the estimate pinned below.
 *
 * Color policy: the monitor and range strip are picture and stay dark in both
 * schemes. Everything else is Astryx tokens.
 *
 * Fixture policy: fixed reel, drives and jobs. No clocks, no network.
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
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowUpIcon,
  CheckIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';

// ============= FOOTAGE =============
// Colors are literal here: this is picture, not chrome.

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
        <radialGradient id="ve-shoal" cx="0.72" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#5fc3b4" />
          <stop offset="0.45" stopColor="#1f8290" />
          <stop offset="1" stopColor="#0b3d56" />
        </radialGradient>
        <linearGradient id="ve-tower" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a2f3c" />
          <stop offset="1" stopColor="#18141d" />
        </linearGradient>
        <linearGradient id="ve-skin2" x1="0" y1="0" x2="1" y2="0.1">
          <stop offset="0" stopColor="#d69a6c" />
          <stop offset="0.55" stopColor="#a9693f" />
          <stop offset="1" stopColor="#70402a" />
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
  | 'aerial'
  | 'kettle';

// ============= REEL =============

const REEL_SECONDS = 876;
const FPS = 24;

interface Shot {
  art: ArtId;
  /** Where the shot ends, as a share of the reel. */
  end: number;
  caption: string;
}

const SHOTS: Shot[] = [
  {art: 'lighthouse', end: 0.12, caption: 'The light has been here longer than the town.'},
  {art: 'priya', end: 0.29, caption: 'We still check in with him every night at nine.'},
  {art: 'aerial', end: 0.41, caption: 'You feel the shoal before you see it.'},
  {art: 'wheelhouse', end: 0.63, caption: 'My father kept it lit for eleven days.'},
  {art: 'buoys', end: 0.72, caption: 'Every color is a family.'},
  {art: 'fog', end: 0.89, caption: 'In fog you listen, that is all.'},
  {art: 'rope', end: 1, caption: 'Then you tie up and go home.'},
];

// ============= FORMATS =============

type CodecId = 'h264' | 'h265' | 'hq' | 'proxy' | 'dcp' | 'wav';
type SizeId = 'uhd' | 'hd' | 'cinema' | 'tall' | 'square';

interface Codec {
  name: string;
  ext: string;
  /** Mbps at 3840 × 2160, 24 fps. Null when the person sets it. */
  fixed: number | null;
  /** Times faster than real time at 3840 × 2160. */
  speed: number;
  /** How far each bit goes compared with H.264. */
  thrift: number;
  soundMbps: number;
  sound: string;
}

const CODECS: Record<CodecId, Codec> = {
  h264: {name: 'H.264', ext: 'mp4', fixed: null, speed: 1.6, thrift: 1, soundMbps: 0.32, sound: 'AAC, 320 kbps'},
  h265: {name: 'H.265', ext: 'mp4', fixed: null, speed: 0.9, thrift: 1.7, soundMbps: 0.32, sound: 'AAC, 320 kbps'},
  hq: {name: 'ProRes 422 HQ', ext: 'mov', fixed: 707, speed: 3.1, thrift: 1, soundMbps: 2.3, sound: 'PCM, 24-bit'},
  proxy: {name: 'ProRes Proxy', ext: 'mov', fixed: 145, speed: 4.6, thrift: 1, soundMbps: 2.3, sound: 'PCM, 24-bit'},
  dcp: {name: 'JPEG 2000 (DCP)', ext: 'mxf', fixed: 235, speed: 0.4, thrift: 1, soundMbps: 6.9, sound: 'PCM, 5.1'},
  wav: {name: 'WAV, 24-bit', ext: 'wav', fixed: 0, speed: 60, thrift: 1, soundMbps: 2.3, sound: 'PCM, 24-bit'},
};

const SIZES: Record<SizeId, {name: string; w: number; h: number}> = {
  uhd: {name: '3840 × 2160', w: 3840, h: 2160},
  cinema: {name: '4096 × 1716', w: 4096, h: 1716},
  hd: {name: '1920 × 1080', w: 1920, h: 1080},
  tall: {name: '1080 × 1920', w: 1080, h: 1920},
  square: {name: '1080 × 1080', w: 1080, h: 1080},
};

interface Settings {
  codec: CodecId;
  size: SizeId;
  fps: number;
  mbps: number;
  timecode: boolean;
  captions: boolean;
}

type PresetId = 'youtube' | 'review' | 'vertical' | 'master' | 'cinema' | 'sound';

interface Preset {
  id: PresetId;
  name: string;
  detail: string;
  suffix: string;
  tint: string;
  settings: Settings;
}

const PRESETS: Preset[] = [
  {
    id: 'youtube', name: 'YouTube 4K', detail: 'H.264 at 45 Mbps', suffix: 'YouTube', tint: '#c8372d',
    settings: {codec: 'h264', size: 'uhd', fps: 24, mbps: 45, timecode: false, captions: false},
  },
  {
    id: 'review', name: 'Client review', detail: 'Small, with timecode', suffix: 'Review', tint: '#2d6fc4',
    settings: {codec: 'h264', size: 'hd', fps: 24, mbps: 8, timecode: true, captions: false},
  },
  {
    id: 'vertical', name: 'Vertical', detail: 'Cropped, captions on', suffix: 'Vertical', tint: '#8a4fc0',
    settings: {codec: 'h265', size: 'tall', fps: 30, mbps: 12, timecode: false, captions: true},
  },
  {
    id: 'master', name: 'Archive master', detail: 'ProRes 422 HQ', suffix: 'Master', tint: '#3d7a52',
    settings: {codec: 'hq', size: 'uhd', fps: 24, mbps: 45, timecode: false, captions: false},
  },
  {
    id: 'cinema', name: 'Festival print', detail: 'DCP for projection', suffix: 'DCP', tint: '#a8651d',
    settings: {codec: 'dcp', size: 'cinema', fps: 24, mbps: 45, timecode: false, captions: false},
  },
  {
    id: 'sound', name: 'Sound only', detail: 'WAV for the mixer', suffix: 'Mix', tint: '#4d5b69',
    settings: {codec: 'wav', size: 'hd', fps: 24, mbps: 8, timecode: false, captions: false},
  },
];

type DriveId = 'edit' | 'laptop' | 'stick';

interface Drive {
  id: DriveId;
  name: string;
  total: number;
  free: number;
  /** Largest single file the drive can hold, in GB. */
  limit?: number;
}

const DRIVES: Drive[] = [
  {id: 'edit', name: 'Edit drive', total: 1000, free: 612},
  {id: 'laptop', name: 'Laptop', total: 500, free: 38},
  {id: 'stick', name: 'Client thumb drive', total: 64, free: 58, limit: 4},
];

function pixelLoad(o: Settings): number {
  const size = SIZES[o.size];
  return (size.w * size.h * o.fps) / (3840 * 2160 * 24);
}

function pictureMbps(o: Settings): number {
  const codec = CODECS[o.codec];
  return codec.fixed == null ? o.mbps : codec.fixed * pixelLoad(o);
}

function gigabytes(o: Settings, seconds: number): number {
  return ((pictureMbps(o) + CODECS[o.codec].soundMbps) * seconds) / 8 / 1000;
}

function speedOf(o: Settings): number {
  return o.codec === 'wav' ? 60 : CODECS[o.codec].speed / Math.sqrt(pixelLoad(o));
}

interface Quality {
  bars: number;
  text: string;
}

/** Bits per pixel, weighted by codec, turned into something you can act on. */
function qualityOf(o: Settings): Quality {
  if (o.codec === 'wav') return {bars: 4, text: 'Full quality sound'};
  if (CODECS[o.codec].fixed != null) return {bars: 4, text: 'Set by the format'};
  const size = SIZES[o.size];
  const bits = ((o.mbps * 1e6) / (size.w * size.h * o.fps)) * CODECS[o.codec].thrift;
  if (bits < 0.05) return {bars: 1, text: 'Blocky in the water'};
  if (bits < 0.1) return {bars: 2, text: 'Soft when things move'};
  if (bits < 0.36) return {bars: 4, text: 'Looks clean'};
  return {bars: 4, text: 'More than it needs'};
}

// ============= QUEUE =============

type JobState = 'rendering' | 'waiting' | 'paused' | 'failed' | 'done';

interface Job {
  id: string;
  name: string;
  spec: string;
  art: ArtId | null;
  tall: boolean;
  seconds: number;
  gb: number;
  speed: number;
  done: number;
  state: JobState;
  drive: DriveId;
  problem?: string;
}

const JOBS: Job[] = [
  {
    id: 'j1', name: 'HarborLight_R1_Master.mov', spec: 'ProRes 422 HQ, 3840 × 2160', art: 'lighthouse',
    tall: false, seconds: 1284, gb: 113.8, speed: 3.1, done: 0.63, state: 'rendering', drive: 'edit',
  },
  {
    id: 'j2', name: 'HarborLight_Trailer_YouTube.mp4', spec: 'H.264, 3840 × 2160', art: 'aerial',
    tall: false, seconds: 90, gb: 0.5, speed: 1.6, done: 0, state: 'waiting', drive: 'edit',
  },
  {
    id: 'j3', name: 'HarborLight_R3_Review.mp4', spec: 'H.264, 1920 × 1080', art: 'fog',
    tall: false, seconds: 702, gb: 0.7, speed: 3.2, done: 0, state: 'waiting', drive: 'laptop',
  },
  {
    id: 'j4', name: 'HarborLight_R3_Master.mov', spec: 'ProRes 422 HQ, 3840 × 2160', art: 'buoys',
    tall: false, seconds: 702, gb: 62.2, speed: 3.1, done: 0.61, state: 'failed', drive: 'laptop',
    problem: 'The laptop ran out of space. This file needs 62\\u00a0GB.',
  },
  {
    id: 'j5', name: 'KettleOne_Vertical_v3.mp4', spec: 'H.265, 1080 × 1920', art: 'kettle',
    tall: true, seconds: 30, gb: 0.1, speed: 1.6, done: 1, state: 'done', drive: 'edit',
  },
];

/** Finished before the page opened, so their space is already in the drive figures. */
const SAVED = new Set(JOBS.filter(j => j.state === 'done').map(j => j.id));

const TICK = 500;

/** One step of the render: advance the running file, or start the next one. */
function advance(jobs: Job[]): Job[] {
  const running = jobs.find(j => j.state === 'rendering');
  if (running == null) {
    const next = jobs.find(j => j.state === 'waiting');
    if (next == null) return jobs;
    return jobs.map(j => (j.id === next.id ? {...j, state: 'rendering'} : j));
  }
  return jobs.map(j => {
    if (j.id !== running.id) return j;
    const done = Math.min(1, j.done + ((TICK / 1000) * j.speed) / j.seconds);
    return {...j, done, state: done >= 1 ? 'done' : 'rendering'};
  });
}

const left = (j: Job) => (j.seconds * (1 - j.done)) / j.speed;

// ============= FORMATTING =============

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');

function timecode(seconds: number): string {
  const f = Math.round((seconds % 1) * (FPS - 1));
  return \`\${two(seconds / 3600)}:\${two((seconds / 60) % 60)}:\${two(seconds % 60)}:\${two(f)}\`;
}

function spell(seconds: number): string {
  if (seconds < 55) return \`\${Math.max(5, Math.round(seconds / 5) * 5)} sec\`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return \`\${minutes} min\`;
  return \`\${Math.floor(minutes / 60)} hr \${minutes % 60} min\`;
}

function weigh(gb: number): string {
  if (gb < 1) return \`\${Math.max(1, Math.round(gb * 1000))} MB\`;
  return gb >= 100 ? \`\${Math.round(gb)} GB\` : \`\${gb.toFixed(1)} GB\`;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ============= STYLES =============

const BRAND = {
  '--eq-brand': 'light-dark(#1f5fbf, #7fb4ff)',
  '--eq-brand-soft': 'light-dark(#e1ecfb, #172a45)',
  '--eq-ring': 'light-dark(#2d6fc4, #6ea8f7)',
  '--eq-good': 'light-dark(#23854a, #55cf86)',
  '--eq-bad': 'light-dark(#c23529, #ff8074)',
} as CSSProperties;

const MID = '@media (max-width: 1199px)';
const NARROW = '@media (max-width: 759px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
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

  // ---- frame ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 344px',
      [MID]: 'minmax(0, 1fr) 316px',
      [NARROW]: 'minmax(0, 1fr)',
    },
  },
  work: {
    display: 'grid',
    minWidth: 0,
    minHeight: 0,
    gridTemplateRows: 'minmax(0, 1fr) minmax(0, 350px)',
  },
  upper: {
    display: 'grid',
    minHeight: 0,
    gridTemplateColumns: {default: '236px minmax(0, 1fr)', [MID]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'minmax(0, 1fr)', [MID]: 'auto minmax(0, 1fr)'},
  },

  // ---- presets ----
  presets: {
    display: 'flex',
    flexDirection: {default: 'column', [MID]: 'row'},
    gap: {default: 2, [MID]: 6},
    padding: 8,
    overflow: 'auto',
    scrollbarWidth: 'none',
    borderInlineEndWidth: {default: 1, [MID]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: {default: 'var(--color-background-surface)', [MID]: 'transparent'},
  },
  preset: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
    minHeight: 56,
    paddingInline: '8px 12px',
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  presetOn: {backgroundColor: 'var(--eq-brand-soft)'},
  presetName: {display: 'block', fontWeight: 600, whiteSpace: 'nowrap'},
  presetNote: {
    display: 'block',
    fontSize: 13,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  glyph: {width: 40, height: 40, flexShrink: 0},

  // ---- monitor ----
  viewer: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
    padding: {default: 14, [NARROW]: 0},
    gap: 10,
  },
  stage: {
    containerType: {default: 'size', [NARROW]: 'inline-size'},
    display: 'grid',
    placeItems: 'center',
    flex: {default: 1, [NARROW]: 'none'},
    minHeight: 0,
    borderRadius: {default: 10, [NARROW]: 0},
    backgroundColor: '#08090b',
    overflow: 'hidden',
  },
  picture: {
    position: 'relative',
    width: {default: 'min(100cqw, 177.778cqh)', [NARROW]: '100cqw'},
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    containerType: 'inline-size',
  },
  mask: {
    position: 'absolute',
    backgroundColor: 'rgba(6,7,9,.8)',
    transitionProperty: 'width, height',
    transitionDuration: {default: '180ms', [CALM]: '0ms'},
  },
  cropBox: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    boxSizing: 'border-box',
    padding: '3cqw 2cqw',
    pointerEvents: 'none',
  },
  cropEdge: {boxShadow: '0 0 0 1px rgba(255,255,255,.65)'},
  burn: {
    position: 'absolute',
    insetBlockStart: '2.4cqw',
    paddingBlock: '0.4cqw',
    paddingInline: '1.1cqw',
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,.6)',
    color: '#ffffff',
    fontSize: 'max(12px, 2.1cqw)',
    lineHeight: 1.35,
    fontVariantNumeric: 'tabular-nums',
  },
  caption: {
    color: '#ffffff',
    fontSize: 'max(13px, 2.7cqw)',
    lineHeight: 1.25,
    fontWeight: 600,
    textAlign: 'center',
    textWrap: 'balance',
    textShadow: '0 0 6px rgba(0,0,0,.75), 0 1px 2px rgba(0,0,0,.8)',
  },
  silent: {position: 'absolute', inset: 0, display: 'block'},

  // ---- range ----
  rangeWrap: {paddingInline: {default: 0, [NARROW]: 16}},
  range: {
    position: 'relative',
    display: 'flex',
    height: 46,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#08090b',
    touchAction: 'none',
    cursor: 'pointer',
  },
  rangeShot: {
    minWidth: 0,
    height: '100%',
    overflow: 'hidden',
    boxShadow: 'inset -1px 0 0 rgba(0,0,0,.7)',
    display: 'flex',
  },
  rangeOut: {position: 'absolute', insetBlock: 0, backgroundColor: 'rgba(6,7,9,.74)'},
  rangeFrame: {
    position: 'absolute',
    insetBlock: 0,
    boxSizing: 'border-box',
    borderBlockWidth: 3,
    borderBlockStyle: 'solid',
    borderBlockColor: '#ffffff',
    pointerEvents: 'none',
  },
  grip: {
    position: 'absolute',
    insetBlock: 0,
    width: 12,
    padding: 0,
    borderWidth: 0,
    backgroundColor: '#ffffff',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '3px solid var(--eq-ring)'},
    outlineOffset: -3,
    '::before': {
      content: '""',
      position: 'absolute',
      insetBlock: 15,
      insetInlineStart: 5,
      width: 2,
      borderRadius: 1,
      backgroundColor: '#5c6670',
    },
    '::after': {content: '""', position: 'absolute', insetBlock: -4, insetInline: -10},
  },
  gripIn: {borderStartStartRadius: 4, borderEndStartRadius: 4},
  gripOut: {borderStartEndRadius: 4, borderEndEndRadius: 4},
  needle: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: '#ff5a48',
    pointerEvents: 'none',
  },
  rangeText: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 28, marginBlockStart: 6},
  strong: {fontSize: 14, color: 'var(--color-text-primary)', whiteSpace: 'nowrap'},

  // ---- queue ----
  queue: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderBlockStartWidth: {default: 1, [NARROW]: 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  queueBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    minHeight: 48,
    paddingInline: {default: 16, [NARROW]: 16},
  },
  h2: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    whiteSpace: 'nowrap',
  },
  jobs: {
    flex: 1,
    minHeight: 0,
    margin: 0,
    paddingBlock: '0 10px',
    paddingInline: 8,
    overflowY: 'auto',
    listStyle: 'none',
  },
  job: {
    display: 'grid',
    gridTemplateColumns: {
      default: '72px minmax(0, 1.1fr) minmax(0, 1fr) 124px',
      [MID]: '72px minmax(0, 1fr) minmax(0, .9fr) 92px',
      [NARROW]: '72px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: 14,
    rowGap: 8,
    minHeight: 58,
    paddingInline: 8,
    paddingBlock: {default: 4, [NARROW]: '12px 8px'},
    borderRadius: 10,
    borderBlockEndWidth: {default: 0, [NARROW]: 1},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  jobLive: {backgroundColor: 'var(--eq-brand-soft)'},
  thumb: {
    display: 'grid',
    placeItems: 'center',
    width: 72,
    height: 41,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#08090b',
  },
  thumbTall: {height: '100%', aspectRatio: '9 / 16', overflow: 'hidden'},
  jobName: {
    display: 'block',
    fontSize: 14,
    lineHeight: '19px',
    fontWeight: 500,
    color: 'var(--color-text-primary)',
  },
  jobSpec: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  /** On phones the actions drop to the status line so names and sizes read in full. */
  jobText: {gridColumn: {default: 'auto', [NARROW]: '2 / -1'}},
  jobProgress: {minWidth: 0, gridColumn: {default: 'auto', [NARROW]: '1 / 3'}},
  jobActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 2,
    gridColumn: {default: 'auto', [NARROW]: 3},
  },
  statusLine: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  track: {
    height: 6,
    marginBlockStart: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--color-track)',
  },
  trackFill: {
    display: 'block',
    height: '100%',
    borderRadius: 3,
    backgroundColor: 'var(--eq-ring)',
    transitionProperty: 'width',
    transitionDuration: {default: \`\${TICK}ms\`, [CALM]: '0ms'},
    transitionTimingFunction: 'linear',
  },
  trackIdle: {backgroundColor: 'var(--color-text-disabled)'},
  trackBad: {backgroundColor: 'var(--eq-bad)'},
  bad: {color: 'var(--eq-bad)'},
  good: {color: 'var(--eq-good)'},
  spot: {display: 'inline-flex', flexShrink: 0},
  end: {textAlign: 'end'},

  // ---- settings ----
  settings: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: {default: 'var(--color-background-surface)', [NARROW]: 'transparent'},
  },
  fields: {
    flex: {default: 1, [NARROW]: 'none'},
    minHeight: 0,
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    paddingInline: 16,
    paddingBlock: '14px 16px',
  },
  field: {
    display: 'grid',
    gridTemplateColumns: '92px minmax(0, 1fr)',
    alignItems: 'center',
    gap: 12,
    minHeight: {default: 42, [NARROW]: 48},
    fontSize: 14,
    color: 'var(--color-text-primary)',
  },
  fieldEnd: {display: 'flex', justifyContent: 'flex-end'},
  rate: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 68px', alignItems: 'center', gap: 12},
  quality: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginInlineStart: 104,
    minHeight: 22,
    marginBlockEnd: 6,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  bars: {display: 'inline-flex', alignItems: 'flex-end', gap: 2, height: 12},
  barOne: {width: 3, borderRadius: 1, backgroundColor: 'var(--color-track)'},
  barGood: {backgroundColor: 'var(--eq-good)'},
  barWeak: {backgroundColor: 'var(--eq-bad)'},
  rule: {height: 1, marginBlock: 10, backgroundColor: 'var(--color-border)'},
  nameField: {paddingBlock: '6px 10px'},

  // ---- estimate ----
  estimate: {
    flexShrink: 0,
    paddingInline: 16,
    paddingBlock: {default: '14px 16px', [NARROW]: '12px calc(12px + env(safe-area-inset-bottom))'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  estimateTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  big: {
    fontSize: {default: 32, [NARROW]: 24},
    lineHeight: {default: '38px', [NARROW]: '30px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  disk: {
    display: 'flex',
    gap: 2,
    height: 10,
    marginBlock: '10px 8px',
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'var(--color-track)',
  },
  diskPart: {
    height: '100%',
    flexShrink: 0,
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', [CALM]: '0ms'},
  },
  diskUsed: {backgroundColor: 'var(--color-text-disabled)'},
  diskQueue: {
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--color-text-disabled) 0 3px, transparent 3px 6px)',
  },
  diskThis: {backgroundColor: 'var(--eq-ring)', minWidth: 3},
  diskOver: {backgroundColor: 'var(--eq-bad)'},
  verdict: {
    display: 'flex',
    gap: 6,
    minHeight: 20,
    marginBlockEnd: {default: 14, [NARROW]: 10},
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },

  // ---- phone ----
  phone: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  phoneTabs: {
    paddingInline: 16,
    paddingBlock: 10,
    flexShrink: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  phoneScroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
});

// ============= PICTURE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#2d6fc4" />
      <path d="M13 5.5v9M9.2 9.2L13 5.4l3.8 3.8" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 14.5v3.7c0 1.2.9 2.1 2.1 2.1h9.8c1.2 0 2.1-.9 2.1-2.1v-3.7" stroke="#cfe2fb" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const GLYPHS: Record<PresetId, ReactNode> = {
  youtube: <path d="M17 13.5v13l10.5-6.5z" fill="#fff" />,
  review: (
    <>
      <path d="M11 12h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-5 4.5V26h-4a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2z" fill="#fff" />
      <path d="M14 17h12M14 21h7" stroke="#2d6fc4" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  vertical: (
    <>
      <rect x="13.5" y="8.5" width="13" height="23" rx="3" fill="#fff" />
      <path d="M16.5 25.5h7M18 22h4" stroke="#8a4fc0" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  master: (
    <>
      <circle cx="20" cy="20" r="11" fill="#fff" />
      <g fill="#3d7a52">
        <circle cx="20" cy="13.6" r="2.7" />
        <circle cx="26.1" cy="18" r="2.7" />
        <circle cx="23.8" cy="25.2" r="2.7" />
        <circle cx="16.2" cy="25.2" r="2.7" />
        <circle cx="13.9" cy="18" r="2.7" />
        <circle cx="20" cy="20" r="1.6" />
      </g>
    </>
  ),
  cinema: (
    <>
      <path d="M8 14h24v12H8z" fill="#fff" />
      <path d="M8 10.5h24M8 29.5h24" stroke="#fff" strokeWidth="2.4" strokeDasharray="3 2.25" />
    </>
  ),
  sound: (
    <path d="M10 17v6M15 13v14M20 9.5v21M25 14v12M30 17.5v5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
  ),
};

function PresetGlyph({preset}: {preset: Preset}) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(s.glyph)}>
      <rect width="40" height="40" rx="10" fill={preset.tint} />
      {GLYPHS[preset.id]}
    </svg>
  );
}

function Frame({art}: {art: ArtId}) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <use href={\`#shot-\${art}\`} />
    </svg>
  );
}

function Mix({at}: {at: number}) {
  const path = useMemo(() => {
    let state = 211;
    return Array.from({length: 160}, (_, i) => {
      state = (state * 1103 + 12345) % 65536;
      const p = i / 160;
      const swell = 0.35 + 0.3 * Math.sin(p * 9) + 0.18 * Math.sin(p * 31 + 2);
      const v = Math.max(0.05, Math.min(0.95, swell * (0.5 + (state / 65536) * 0.8)));
      return \`M\${i * 4 + 2} \${180 - v * 130}V\${180 + v * 130}\`;
    }).join('');
  }, []);
  return (
    <svg viewBox="0 0 640 360" aria-hidden="true" {...stylex.props(s.art)}>
      <path d={path} stroke="#7fb4ff" strokeWidth="2.2" strokeLinecap="round" />
      <path d={\`M\${at * 640} 26V334\`} stroke="#ff5a48" strokeWidth="2" />
    </svg>
  );
}

/** What the file will hold at this moment: the crop, the captions, the timecode. */
function Monitor({settings, at}: {settings: Settings; at: number}) {
  const shot = SHOTS.find(x => at < x.end) ?? SHOTS[SHOTS.length - 1];
  if (settings.codec === 'wav') {
    return (
      <div {...stylex.props(s.picture)}>
        <Mix at={at} />
      </div>
    );
  }
  const {w, h} = SIZES[settings.size];
  const ratio = w / h / (16 / 9);
  const wide = ratio < 1 ? ratio * 100 : 100;
  const high = ratio > 1 ? 100 / ratio : 100;
  const side = (100 - wide) / 2;
  const lid = (100 - high) / 2;
  return (
    <div {...stylex.props(s.picture)}>
      <Frame art={shot.art} />
      <span {...stylex.props(s.mask)} style={{insetBlock: 0, left: 0, width: \`\${side}%\`}} />
      <span {...stylex.props(s.mask)} style={{insetBlock: 0, right: 0, width: \`\${side}%\`}} />
      <span {...stylex.props(s.mask)} style={{insetInline: 0, top: 0, height: \`\${lid}%\`}} />
      <span {...stylex.props(s.mask)} style={{insetInline: 0, bottom: 0, height: \`\${lid}%\`}} />
      <div
        {...stylex.props(s.cropBox, ratio < 0.99 && s.cropEdge)}
        style={{inset: \`\${lid}% \${side}%\`}}>
        {settings.timecode && (
          <span {...stylex.props(s.burn)}>{timecode(at * REEL_SECONDS)}</span>
        )}
        {settings.captions && <span {...stylex.props(s.caption)}>{shot.caption}</span>}
      </div>
    </div>
  );
}

// ============= RANGE =============

type Span = [number, number];

function RangeStrip({
  span,
  at,
  onSpan,
  onSeek,
}: {
  span: Span;
  at: number;
  onSpan: (span: Span) => void;
  onSeek: (at: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const where = (x: number) => {
    const box = strip.current?.getBoundingClientRect();
    return box == null ? 0 : clamp((x - box.left) / box.width, 0, 1);
  };
  const move = (side: 0 | 1, v: number) => {
    const next: Span =
      side === 0 ? [clamp(v, 0, span[1] - 0.02), span[1]] : [span[0], clamp(v, span[0] + 0.02, 1)];
    onSpan(next);
    onSeek(side === 0 ? next[0] : Math.max(next[0], next[1] - 0.001));
  };
  const grip = (side: 0 | 1) => ({
    role: 'slider',
    'aria-label': side === 0 ? 'Start of export' : 'End of export',
    'aria-valuemin': 0,
    'aria-valuemax': REEL_SECONDS,
    'aria-valuenow': Math.round(span[side] * REEL_SECONDS),
    'aria-valuetext': timecode(span[side] * REEL_SECONDS),
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (e.currentTarget.hasPointerCapture(e.pointerId)) move(side, where(e.clientX));
    },
    onKeyDown: (e: ReactKeyboardEvent) => {
      const step = {ArrowLeft: -1, ArrowRight: 1}[e.key];
      if (step == null) return;
      e.preventDefault();
      move(side, span[side] + (step * (e.shiftKey ? 10 : 1)) / REEL_SECONDS);
    },
  });
  return (
    <div
      ref={strip}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onSeek(where(e.clientX));
      }}
      onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) onSeek(where(e.clientX));
      }}
      {...stylex.props(s.range)}>
      {SHOTS.map((shot, i) => {
        const share = shot.end - (i === 0 ? 0 : SHOTS[i - 1].end);
        return (
          <span key={shot.art} {...stylex.props(s.rangeShot)} style={{width: \`\${share * 100}%\`}}>
            {Array.from({length: Math.max(1, Math.round(share * 10))}, (_, k) => (
              <Frame key={k} art={shot.art} />
            ))}
          </span>
        );
      })}
      <span {...stylex.props(s.rangeOut)} style={{left: 0, width: \`\${span[0] * 100}%\`}} />
      <span {...stylex.props(s.rangeOut)} style={{right: 0, width: \`\${(1 - span[1]) * 100}%\`}} />
      <span
        {...stylex.props(s.rangeFrame)}
        style={{left: \`\${span[0] * 100}%\`, right: \`\${(1 - span[1]) * 100}%\`}}
      />
      <span {...stylex.props(s.needle)} style={{left: \`\${at * 100}%\`}} />
      <button
        type="button"
        {...grip(0)}
        {...stylex.props(s.grip, s.gripIn)}
        style={{left: \`\${span[0] * 100}%\`}}
      />
      <button
        type="button"
        {...grip(1)}
        {...stylex.props(s.grip, s.gripOut)}
        style={{left: \`calc(\${span[1] * 100}% - 12px)\`}}
      />
    </div>
  );
}

// ============= QUEUE ROWS =============

function JobRow({
  job,
  wait,
  isFirst,
  isHeld,
  isTight,
  onPause,
  onResume,
  onFirst,
  onRetry,
  onRemove,
}: {
  job: Job;
  /** Seconds until this file starts. */
  wait: number;
  isFirst: boolean;
  isHeld: boolean;
  isTight: boolean;
  onPause: () => void;
  onResume: () => void;
  onFirst: () => void;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const percent = Math.floor(job.done * 100);
  const drive = DRIVES.find(d => d.id === job.drive)?.name ?? '';
  const isLive = job.state === 'rendering' && !isHeld;
  const line = {
    rendering: isHeld ? \`Paused at \${percent}%\` : \`\${percent}%, \${spell(left(job))} left\`,
    waiting: isHeld ? 'Waiting for the queue' : \`Starts in \${spell(wait)}\`,
    paused: \`Paused at \${percent}%\`,
    failed: job.problem ?? 'Stopped',
    done: \`Saved to \${drive}\`,
  }[job.state];
  return (
    <li {...stylex.props(s.job, isLive && s.jobLive)}>
      <span {...stylex.props(s.thumb)}>
        {job.art == null ? (
          <Mix at={0} />
        ) : job.tall ? (
          <span {...stylex.props(s.thumbTall)}>
            <Frame art={job.art} />
          </span>
        ) : (
          <Frame art={job.art} />
        )}
      </span>
      <span {...stylex.props(s.cut, s.jobText)}>
        <span {...stylex.props(s.jobName, s.cut)} title={job.name}>
          {job.name}
        </span>
        <span {...stylex.props(s.jobSpec, s.cut)}>
          {weigh(job.gb)}, {job.spec}
        </span>
      </span>
      <div {...stylex.props(s.jobProgress)}>
        <div {...stylex.props(s.statusLine, s.num, job.state === 'failed' && s.bad)}>
          {job.state === 'done' && (
            <span {...stylex.props(s.spot, s.good)}>
              <Icon icon={CheckIcon} size="sm" color="inherit" />
            </span>
          )}
          <span>{line}</span>
        </div>
        {job.state !== 'done' && job.state !== 'failed' && (job.done > 0 || isLive) && (
          <div
            role="progressbar"
            aria-label={\`Rendering \${job.name}\`}
            aria-valuenow={percent}
            {...stylex.props(s.track)}>
            <span
              {...stylex.props(s.trackFill, !isLive && s.trackIdle)}
              style={{width: \`\${job.done * 100}%\`}}
            />
          </div>
        )}
      </div>
      <span {...stylex.props(s.jobActions)}>
        {job.state === 'failed' && (
          <Button
            label="Retry"
            isIconOnly={isTight}
            tooltip="Render again to the edit drive"
            size="sm"
            variant="secondary"
            icon={<Icon icon={RotateCcwIcon} size="sm" />}
            onClick={onRetry}
          />
        )}
        {job.state === 'waiting' && !isFirst && (
          <IconButton
            label={\`Render \${job.name} next\`}
            tooltip="Render next"
            size="sm"
            variant="ghost"
            icon={<Icon icon={ArrowUpIcon} size="sm" />}
            onClick={onFirst}
          />
        )}
        {(job.state === 'rendering' || job.state === 'waiting') && (
          <IconButton
            label={\`Pause \${job.name}\`}
            tooltip="Pause"
            size="sm"
            variant="ghost"
            icon={<Icon icon={PauseIcon} size="sm" />}
            onClick={onPause}
          />
        )}
        {job.state === 'paused' && (
          <IconButton
            label={\`Resume \${job.name}\`}
            tooltip="Resume"
            size="sm"
            variant="ghost"
            icon={<Icon icon={PlayIcon} size="sm" />}
            onClick={onResume}
          />
        )}
        <IconButton
          label={job.state === 'done' ? \`Clear \${job.name}\` : \`Cancel \${job.name}\`}
          tooltip={job.state === 'done' ? 'Clear from the list' : 'Cancel'}
          size="sm"
          variant="ghost"
          icon={<Icon icon={XIcon} size="sm" />}
          onClick={onRemove}
        />
      </span>
    </li>
  );
}

function Field({name, children}: {name: string; children: ReactNode}) {
  return (
    <div {...stylex.props(s.field)}>
      <span aria-hidden="true">{name}</span>
      {children}
    </div>
  );
}

function QualityMeter({bars, text}: {bars: number; text: string}) {
  return (
    <div {...stylex.props(s.quality)}>
      <span aria-hidden="true" {...stylex.props(s.bars)}>
        {[1, 2, 3, 4].map(n => (
          <span
            key={n}
            {...stylex.props(
              s.barOne,
              n <= bars && s.barGood,
              n <= bars && bars < 3 && s.barWeak,
            )}
            style={{height: 3 + n * 2.25}}
          />
        ))}
      </span>
      {text}
    </div>
  );
}

function Estimate({
  drive,
  gb,
  claimed,
  wait,
  verdict,
  isBlocked,
  isFull,
  canAdd,
  onAdd,
}: {
  drive: Drive;
  gb: number;
  /** Space the queue already needs on this drive, in GB. */
  claimed: number;
  wait: number;
  verdict: string;
  isBlocked: boolean;
  isFull: boolean;
  canAdd: boolean;
  onAdd: () => void;
}) {
  const room = drive.free - claimed;
  const share = (n: number) => \`\${clamp((n / drive.total) * 100, 0, 100)}%\`;
  return (
    <section aria-label="Estimate" {...stylex.props(s.estimate)}>
      <div {...stylex.props(s.estimateTop)}>
        <span {...stylex.props(s.big)}>{weigh(gb)}</span>
        <span {...stylex.props(s.quiet, s.num)}>{spell(wait)} to render</span>
      </div>
      <div
        role="img"
        aria-label={\`\${drive.name}: \${weigh(room)} free before this file\`}
        {...stylex.props(s.disk)}>
        <span
          {...stylex.props(s.diskPart, s.diskUsed)}
          style={{width: share(drive.total - drive.free)}}
        />
        {claimed > 0 && (
          <span {...stylex.props(s.diskPart, s.diskQueue)} style={{width: share(claimed)}} />
        )}
        <span
          {...stylex.props(s.diskPart, s.diskThis, isBlocked && s.diskOver)}
          style={{width: share(isFull ? room : gb)}}
        />
      </div>
      <div {...stylex.props(s.verdict, isBlocked && s.bad)}>
        {isBlocked && (
          <span {...stylex.props(s.spot)} style={{paddingBlockStart: 2}}>
            <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
          </span>
        )}
        {verdict}
      </div>
      <Button
        label="Add to queue"
        variant="primary"
        size="lg"
        width="100%"
        isDisabled={!canAdd}
        onClick={onAdd}
      />
    </section>
  );
}

// ============= PAGE =============

const FULL: Span = [0, 1];

export default function VideoEditorExportQueue() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isTight = useMediaQuery('(max-width: 1199px)');
  const [presetId, setPresetId] = useState<PresetId | null>('youtube');
  const [settings, setSettings] = useState<Settings>(PRESETS[0].settings);
  const [stem, setStem] = useState('HarborLight_R2_YouTube');
  const [driveId, setDriveId] = useState<DriveId>('edit');
  const [span, setSpan] = useState<Span>(FULL);
  const [at, setAt] = useState(0.47);
  const [jobs, setJobs] = useState(JOBS);
  const [isHeld, setIsHeld] = useState(false);
  const [made, setMade] = useState(0);
  const [cleared, setCleared] = useState<Record<DriveId, number>>({edit: 0, laptop: 0, stick: 0});
  const [view, setView] = useState('settings');

  const isBusy = jobs.some(j => j.state === 'rendering' || j.state === 'waiting');
  useEffect(() => {
    if (isHeld || !isBusy) return undefined;
    const timer = setInterval(() => setJobs(advance), TICK);
    return () => clearInterval(timer);
  }, [isHeld, isBusy]);

  const codec = CODECS[settings.codec];
  const drive = DRIVES.find(d => d.id === driveId) ?? DRIVES[0];
  const seconds = (span[1] - span[0]) * REEL_SECONDS;
  const gb = gigabytes(settings, seconds);
  const speed = speedOf(settings);
  const quality = qualityOf(settings);
  const hasPicture = settings.codec !== 'wav';

  // Space the queue has spoken for on this drive, plus files it has written since
  // the page opened. Clearing a finished file from the list does not delete it.
  const claimed =
    cleared[driveId] +
    jobs
      .filter(j => j.drive === driveId && j.state !== 'failed' && !SAVED.has(j.id))
      .reduce((n, j) => n + j.gb, 0);
  const room = drive.free - claimed;
  const isTooBig = drive.limit != null && gb > drive.limit;
  const isFull = gb > room;
  const verdict = isTooBig
    ? \`This drive can’t hold a file over \${drive.limit} GB.\`
    : isFull
      ? \`Too big. \${drive.name} has \${weigh(Math.max(0, room))} left.\`
      : \`Leaves \${weigh(room - gb)} free on \${drive.name}.\`;

  const taken = jobs.map(j => j.name);
  const base = stem.trim();
  let file = \`\${base}.\${codec.ext}\`;
  for (let n = 2; taken.includes(file); n += 1) file = \`\${base}_\${n}.\${codec.ext}\`;
  const isRenamed = base !== '' && file !== \`\${base}.\${codec.ext}\`;

  // A preset stays lit only while the settings are still exactly its own.
  const set = (change: Partial<Settings>) => {
    const next = {...settings, ...change};
    const keys = Object.keys(next) as Array<keyof Settings>;
    setSettings(next);
    setPresetId(PRESETS.find(p => keys.every(k => p.settings[k] === next[k]))?.id ?? null);
  };
  const choose = (p: Preset) => {
    setPresetId(p.id);
    setSettings(p.settings);
    setStem(\`HarborLight_R2_\${p.suffix}\`);
  };

  const add = () => {
    const shot = SHOTS.find(x => span[0] < x.end) ?? SHOTS[0];
    const job: Job = {
      id: \`new\${made}\`,
      name: file,
      spec: hasPicture ? \`\${codec.name}, \${SIZES[settings.size].name}\` : codec.name,
      art: hasPicture ? shot.art : null,
      tall: settings.size === 'tall',
      seconds,
      gb,
      speed,
      done: 0,
      state: 'waiting',
      drive: driveId,
    };
    setMade(made + 1);
    setJobs(list => {
      const end = list.findIndex(j => j.state === 'failed' || j.state === 'done');
      return end === -1 ? [...list, job] : [...list.slice(0, end), job, ...list.slice(end)];
    });
    if (isPhone) setView('queue');
  };

  /** Takes files off the list, remembering the space the finished ones still use. */
  const drop = (gone: Job[]) => {
    const kept = {...cleared};
    for (const j of gone) if (j.state === 'done' && !SAVED.has(j.id)) kept[j.drive] += j.gb;
    setCleared(kept);
    setJobs(list => list.filter(j => !gone.some(g => g.id === j.id)));
  };
  const change = (id: string, next: Partial<Job>) =>
    setJobs(list => list.map(j => (j.id === id ? {...j, ...next} : j)));
  const active = jobs.filter(j => j.state === 'rendering' || j.state === 'waiting');
  const total = active.reduce((n, j) => n + left(j), 0);
  const waiting = jobs.filter(j => j.state === 'waiting');

  const presets = (
    <div role="group" aria-label="Presets" {...stylex.props(s.presets)}>
      {PRESETS.map(p => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.id === presetId}
          onClick={() => choose(p)}
          {...stylex.props(s.preset, p.id === presetId && s.presetOn)}>
          <PresetGlyph preset={p} />
          <span>
            <span {...stylex.props(s.presetName)}>{p.name}</span>
            <span {...stylex.props(s.presetNote)}>{p.detail}</span>
          </span>
        </button>
      ))}
    </div>
  );

  const viewer = (
    <section aria-label="Preview" {...stylex.props(s.viewer)}>
      <div {...stylex.props(s.stage)}>
        <Monitor settings={settings} at={at} />
      </div>
      <div {...stylex.props(s.rangeWrap)}>
        <RangeStrip span={span} at={at} onSpan={setSpan} onSeek={setAt} />
        <div {...stylex.props(s.rangeText)}>
          <span {...stylex.props(s.strong, s.num)}>
            {timecode(span[0] * REEL_SECONDS)}
            {' to '}
            {timecode(span[1] * REEL_SECONDS)}
          </span>
          <span {...stylex.props(s.gap)} />
          {span[0] > 0 || span[1] < 1 ? (
            <Button label="Whole reel" variant="ghost" size="sm" onClick={() => setSpan(FULL)} />
          ) : (
            <span {...stylex.props(s.quiet)}>Whole reel</span>
          )}
        </div>
      </div>
    </section>
  );

  const fields = (
    <div {...stylex.props(s.fields)}>
      <Field name="Format">
        <Selector
          label="Format"
          isLabelHidden
          width="100%"
          value={settings.codec}
          onChange={v => set({codec: v as CodecId})}
          options={(Object.keys(CODECS) as CodecId[]).map(id => ({
            value: id,
            label: CODECS[id].name,
          }))}
        />
      </Field>
      {hasPicture && (
        <>
          <Field name="Size">
            <Selector
              label="Size"
              isLabelHidden
              width="100%"
              value={settings.size}
              onChange={v => set({size: v as SizeId})}
              options={(Object.keys(SIZES) as SizeId[]).map(id => ({
                value: id,
                label: SIZES[id].name,
              }))}
            />
          </Field>
          <Field name="Frame rate">
            <SegmentedControl
              label="Frame rate"
              size="sm"
              layout="fill"
              value={String(settings.fps)}
              onChange={v => set({fps: Number(v)})}>
              {['24', '25', '30', '60'].map(v => (
                <SegmentedControlItem key={v} value={v} label={v} />
              ))}
            </SegmentedControl>
          </Field>
          <Field name="Bitrate">
            <div {...stylex.props(s.rate)}>
              <Slider
                label="Bitrate"
                isLabelHidden
                valueDisplay="none"
                min={2}
                max={100}
                isDisabled={codec.fixed != null}
                value={clamp(Math.round(pictureMbps(settings)), 2, 100)}
                onChange={(v: number) => set({mbps: v})}
              />
              <span {...stylex.props(s.num, s.end)} style={{whiteSpace: 'nowrap'}}>
                {Math.round(pictureMbps(settings))} Mbps
              </span>
            </div>
          </Field>
          <QualityMeter bars={quality.bars} text={quality.text} />
        </>
      )}
      <Field name="Sound">
        <span {...stylex.props(s.end)}>{codec.sound}</span>
      </Field>
      {hasPicture && (
        <>
          <div {...stylex.props(s.rule)} />
          <Field name="Captions">
            <span {...stylex.props(s.fieldEnd)}>
              <Switch
                label="Captions on the picture"
                isLabelHidden
                value={settings.captions}
                onChange={v => set({captions: v})}
              />
            </span>
          </Field>
          <Field name="Timecode">
            <span {...stylex.props(s.fieldEnd)}>
              <Switch
                label="Timecode on the picture"
                isLabelHidden
                value={settings.timecode}
                onChange={v => set({timecode: v})}
              />
            </span>
          </Field>
        </>
      )}
      <div {...stylex.props(s.rule)} />
      <div {...stylex.props(s.nameField)}>
        <TextInput
          label="File name"
          width="100%"
          value={stem}
          onChange={v => setStem(v.replace(/[\\\\/:*?"<>|]/g, ''))}
          status={
            base === ''
              ? {type: 'error', message: 'Name the file first'}
              : isRenamed
                ? {type: 'warning', message: \`Already in the queue. Saving as \${file}\`}
                : undefined
          }
        />
      </div>
      <Field name="Save to">
        <Selector
          label="Save to"
          isLabelHidden
          width="100%"
          value={driveId}
          onChange={v => setDriveId(v as DriveId)}
          options={DRIVES.map(d => ({value: d.id, label: d.name}))}
        />
      </Field>
    </div>
  );

  const isBlocked = isTooBig || isFull;
  const estimate = (
    <Estimate
      drive={drive}
      gb={gb}
      claimed={claimed}
      wait={seconds / speed}
      verdict={verdict}
      isBlocked={isBlocked}
      isFull={isFull}
      canAdd={!isBlocked && base !== ''}
      onAdd={add}
    />
  );

  // The running file always goes first, wherever it sits in the list.
  let wait = jobs.filter(j => j.state === 'rendering').reduce((n, j) => n + left(j), 0);
  const queue = (
    <section aria-label="Render queue" {...stylex.props(s.queue)} style={isPhone ? {flex: 1} : undefined}>
      <div {...stylex.props(s.queueBar)}>
        {!isPhone && <h2 {...stylex.props(s.h2)}>Queue</h2>}
        <span {...stylex.props(s.quiet, s.num)}>
          {active.length === 0
            ? 'Nothing to render'
            : isHeld
              ? \`\${active.length} on hold\`
              : \`\${active.length} to go, \${spell(total)}\`}
        </span>
        <span {...stylex.props(s.gap)} />
        {jobs.some(j => j.state === 'done') && (
          <Button
            label={isPhone ? 'Clear done' : 'Clear finished'}
            variant="ghost"
            size="sm"
            onClick={() => drop(jobs.filter(j => j.state === 'done'))}
          />
        )}
        <Button
          label={isHeld ? 'Resume queue' : 'Pause queue'}
          variant="secondary"
          size="sm"
          isDisabled={active.length === 0}
          icon={<Icon icon={isHeld ? PlayIcon : PauseIcon} size="sm" />}
          onClick={() => setIsHeld(!isHeld)}
        />
      </div>
      {jobs.length === 0 ? (
        <EmptyState
          isCompact
          title="The queue is empty"
          description="Pick a preset and add this reel to start rendering."
        />
      ) : (
        <ul {...stylex.props(s.jobs)}>
          {jobs.map(job => {
            const before = wait;
            if (job.state === 'waiting') wait += left(job);
            return (
              <JobRow
                key={job.id}
                job={job}
                wait={before}
                isFirst={waiting[0]?.id === job.id}
                isHeld={isHeld}
                isTight={isTight}
                onPause={() => change(job.id, {state: 'paused'})}
                onResume={() => change(job.id, {state: 'waiting'})}
                onFirst={() =>
                  setJobs(list => {
                    const rest = list.filter(j => j.id !== job.id);
                    const spot = rest.findIndex(j => j.state === 'waiting');
                    return [...rest.slice(0, spot), job, ...rest.slice(spot)];
                  })
                }
                onRetry={() =>
                  setJobs(list => {
                    const again: Job = {
                      ...job,
                      state: 'waiting',
                      done: 0,
                      drive: 'edit',
                      problem: undefined,
                    };
                    const rest = list.filter(j => j.id !== job.id);
                    const end = rest.findIndex(j => j.state === 'failed' || j.state === 'done');
                    return end === -1
                      ? [...rest, again]
                      : [...rest.slice(0, end), again, ...rest.slice(end)];
                  })
                }
                onRemove={() => drop([job])}
              />
            );
          })}
        </ul>
      )}
    </section>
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
            <span {...stylex.props(s.quiet)}>Reel 2, export</span>
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          {isPhone ? (
            <div {...stylex.props(s.phone)}>
              <div {...stylex.props(s.phoneTabs)}>
                <SegmentedControl label="View" layout="fill" value={view} onChange={setView}>
                  <SegmentedControlItem value="settings" label="New export" />
                  <SegmentedControlItem
                    value="queue"
                    label={active.length > 0 ? \`Queue (\${active.length})\` : 'Queue'}
                  />
                </SegmentedControl>
              </div>
              {view === 'queue' ? (
                queue
              ) : (
                <>
                  <div {...stylex.props(s.phoneScroll)}>
                    {viewer}
                    {presets}
                    {fields}
                  </div>
                  {estimate}
                </>
              )}
            </div>
          ) : (
            <div {...stylex.props(s.frame)}>
              <div {...stylex.props(s.work)}>
                <div {...stylex.props(s.upper)}>
                  {presets}
                  {viewer}
                </div>
                {queue}
              </div>
              <section aria-label="Settings" {...stylex.props(s.settings)}>
                {fields}
                {estimate}
              </section>
            </div>
          )}
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};