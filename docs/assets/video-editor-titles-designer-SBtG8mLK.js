var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Titles Designer: build the name card that sits over an interview.
 *
 * Frame: LayoutHeader 52 | LayoutContent split into a work column (layers and
 * test shots beside the stage, timing strip, then the style shelf) and a 316px
 * inspector for the selected layer.
 *
 * Every title is a list of layers in 1920 × 1080 units. The stage, the shelf
 * thumbnails and playback all draw that same list, so the shelf always shows
 * your words in each style. Layers drag on the stage and catch on the safe
 * area and the center lines. Text that leaves the title safe area is called out.
 *
 * Keyboard: Space plays, arrows nudge the selected layer (Shift for ten),
 * Delete removes an added layer, Cmd or Ctrl + Z undoes.
 *
 * Responsive contract:
 * - >=1120px: layers, stage, shelf and inspector all visible.
 * - 760 to 1119px: the layers column drops and the stage bar picks layers.
 * - <760px: stage and timing on top, then Styles, Edit or Layers.
 *
 * Color policy: the stage and shelf thumbnails are picture and stay dark in
 * both schemes, and layer colors are the exact colors in the file. Everything
 * else is Astryx tokens.
 *
 * Fixture policy: fixed text, styles and shots. No clocks, no network.
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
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
import {useToast} from '@astryxdesign/core/Toast';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  EyeIcon,
  EyeOffIcon,
  FrameIcon,
  LockIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Redo2Icon,
  Trash2Icon,
  TriangleAlertIcon,
  Undo2Icon,
  UnlockIcon,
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
        <linearGradient id="ve-tower" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a2f3c" />
          <stop offset="1" stopColor="#18141d" />
        </linearGradient>
        <linearGradient id="ve-skin2" x1="0" y1="0" x2="1" y2="0.1">
          <stop offset="0" stopColor="#d69a6c" />
          <stop offset="0.55" stopColor="#a9693f" />
          <stop offset="1" stopColor="#70402a" />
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
      </defs>
    </svg>
  );
}


type ShotId = 'wheelhouse' | 'priya' | 'lighthouse' | 'fog';

const SHOTS: Array<{id: ShotId; name: string}> = [
  {id: 'wheelhouse', name: 'Anders'},
  {id: 'priya', name: 'Priya'},
  {id: 'lighthouse', name: 'Last light'},
  {id: 'fog', name: 'Fog, bright'},
];

// ============= LAYERS =============

type FontId = 'sans' | 'serif' | 'mono' | 'poster';
type Align = 'left' | 'center' | 'right';

interface Layer {
  id: string;
  kind: 'text' | 'shape';
  name: string;
  text: string;
  /** Anchor point in 1920 × 1080 units. Text hangs from it by its alignment. */
  x: number;
  y: number;
  align: Align;
  font: FontId;
  weight: number;
  size: number;
  tracking: number;
  leading: number;
  color: string;
  /** Shapes only. */
  w: number;
  h: number;
  radius: number;
  /** A filled plate behind the text, or none. */
  plate: string | null;
  outline: boolean;
  shadow: boolean;
  isHidden: boolean;
  isLocked: boolean;
}

const FONTS: Record<FontId, {name: string; stack: string}> = {
  sans: {name: 'Figtree', stack: 'Figtree, system-ui, sans-serif'},
  serif: {name: 'Georgia', stack: 'Georgia, "Times New Roman", serif'},
  mono: {name: 'SF Mono', stack: '"SF Mono", Menlo, Consolas, monospace'},
  poster: {name: 'Avenir Condensed', stack: '"Avenir Next Condensed", "Arial Narrow", Impact, sans-serif'},
};

const COLORS: Array<{name: string; value: string}> = [
  {name: 'White', value: '#ffffff'},
  {name: 'Paper', value: '#f6eedc'},
  {name: 'Amber', value: '#f3b54a'},
  {name: 'Coral', value: '#e8583d'},
  {name: 'Sea glass', value: '#7fd0c4'},
  {name: 'Deep sea', value: '#12525c'},
  {name: 'Ink', value: '#0f171d'},
];

const BLANK: Layer = {
  id: '',
  kind: 'text',
  name: '',
  text: '',
  x: 96,
  y: 860,
  align: 'left',
  font: 'sans',
  weight: 700,
  size: 64,
  tracking: 0,
  leading: 1.15,
  color: '#ffffff',
  w: 100,
  h: 10,
  radius: 0,
  plate: null,
  outline: false,
  shadow: false,
  isHidden: false,
  isLocked: false,
};

const NAME = 'Anders Holm';
const ROLE = 'Keeper, third generation';

const nameLayer = (rest: Partial<Layer>): Layer => ({
  ...BLANK,
  id: 'name',
  name: 'Name',
  text: NAME,
  ...rest,
});
const roleLayer = (rest: Partial<Layer>): Layer => ({
  ...BLANK,
  id: 'role',
  name: 'Role',
  text: ROLE,
  weight: 500,
  size: 36,
  ...rest,
});
const shapeLayer = (id: string, name: string, rest: Partial<Layer>): Layer => ({
  ...BLANK,
  id,
  name,
  kind: 'shape',
  ...rest,
});

interface TitleStyle {
  id: string;
  name: string;
  /** Which part of the frame the shelf thumbnail looks at. */
  look: 'low' | 'middle';
  layers: Layer[];
}

const STYLES: TitleStyle[] = [
  {
    id: 'harbor',
    name: 'Harbor',
    look: 'low',
    layers: [
      shapeLayer('bar', 'Bar', {x: 96, y: 822, w: 12, h: 164, color: '#f3b54a'}),
      nameLayer({x: 136, y: 806, size: 88, tracking: -1, shadow: true}),
      roleLayer({x: 138, y: 934, size: 42, color: '#f6eedc', shadow: true}),
    ],
  },
  {
    id: 'plate',
    name: 'Stacked plates',
    look: 'low',
    layers: [
      nameLayer({x: 96, y: 810, size: 76, color: '#0f171d', plate: '#f6eedc'}),
      roleLayer({x: 96, y: 922, size: 38, weight: 600, color: '#ffffff', plate: '#e8583d'}),
    ],
  },
  {
    id: 'letter',
    name: 'Letterpress',
    look: 'low',
    layers: [
      nameLayer({x: 1824, y: 802, align: 'right', font: 'serif', weight: 400, size: 92, color: '#f6eedc', shadow: true}),
      shapeLayer('bar', 'Rule', {x: 1624, y: 926, w: 200, h: 3, color: '#f3b54a'}),
      roleLayer({x: 1824, y: 946, align: 'right', font: 'serif', weight: 400, size: 44, color: '#f6eedc', shadow: true}),
    ],
  },
  {
    id: 'strip',
    name: 'Ship’s strip',
    look: 'low',
    layers: [
      shapeLayer('bar', 'Strip', {x: 0, y: 872, w: 1920, h: 124, color: '#12525c'}),
      shapeLayer('edge', 'Edge', {x: 0, y: 864, w: 1920, h: 8, color: '#f3b54a'}),
      nameLayer({x: 120, y: 892, size: 72}),
      roleLayer({x: 1800, y: 910, align: 'right', size: 40, color: '#7fd0c4'}),
    ],
  },
  {
    id: 'log',
    name: 'Logbook',
    look: 'low',
    layers: [
      nameLayer({x: 96, y: 860, font: 'mono', weight: 600, size: 58, color: '#7fd0c4', plate: '#0f171d'}),
      roleLayer({x: 96, y: 950, font: 'mono', weight: 400, size: 32, color: '#ffffff', plate: '#0f171d'}),
    ],
  },
  {
    id: 'poster',
    name: 'Poster',
    look: 'low',
    layers: [
      nameLayer({x: 960, y: 706, align: 'center', font: 'poster', weight: 800, size: 220, tracking: 2, leading: 1, color: '#ffffff', shadow: true}),
      roleLayer({x: 960, y: 938, align: 'center', size: 46, color: '#0f171d', weight: 600, plate: '#f3b54a'}),
    ],
  },
  {
    id: 'outline',
    name: 'Open outline',
    look: 'low',
    layers: [
      nameLayer({x: 96, y: 762, font: 'poster', weight: 800, size: 176, leading: 1, color: '#f6eedc', outline: true}),
      roleLayer({x: 102, y: 950, size: 38, weight: 600, color: '#f6eedc', shadow: true}),
    ],
  },
];

/** Puts a style on while keeping the words, and any layers added by hand. */
function dress(style: TitleStyle, now: Layer[]): Layer[] {
  const extra = now.filter(l => l.id.startsWith('added'));
  return [
    ...style.layers.map(l => ({...l, text: now.find(o => o.id === l.id)?.text ?? l.text})),
    ...extra.filter(l => !style.layers.some(o => o.id === l.id)),
  ];
}

// ============= MOTION =============

type MotionId = 'rise' | 'fade' | 'wipe' | 'slide' | 'spread' | 'type';

const MOTIONS: Array<{id: MotionId; name: string}> = [
  {id: 'rise', name: 'Rise'},
  {id: 'fade', name: 'Fade'},
  {id: 'wipe', name: 'Wipe'},
  {id: 'slide', name: 'Slide'},
  {id: 'spread', name: 'Letters spread'},
  {id: 'type', name: 'Typed'},
];

interface Timing {
  motion: MotionId;
  length: number;
  arrive: number;
  leave: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const settle = (p: number) => 1 - (1 - p) ** 3;

/** How far a layer has arrived at time t, 0 to 1. Later layers follow a beat behind. */
function presence(timing: Timing, t: number, order: number): number {
  const wait = order * Math.min(0.14, timing.arrive / 5);
  const span = Math.max(0.05, timing.arrive - wait);
  const inward = clamp((t - wait) / span, 0, 1);
  const outward = clamp((timing.length - t) / Math.max(0.05, timing.leave), 0, 1);
  return Math.min(settle(inward), settle(outward));
}

const cq = (units: number) => \`\${units / 19.2}cqw\`;

function moving(motion: MotionId, p: number): CSSProperties {
  if (p >= 1) return {};
  if (motion === 'fade') return {opacity: p};
  if (motion === 'rise') return {opacity: p, translate: \`0 \${cq((1 - p) * 56)}\`};
  if (motion === 'slide') return {opacity: p, translate: \`\${cq((p - 1) * 150)} 0\`};
  if (motion === 'spread') return {opacity: p};
  return {clipPath: \`inset(-20% \${(1 - p) * 101}% -20% -2%)\`};
}

function layerStyle(l: Layer, timing: Timing, p: number): CSSProperties {
  const shift = {left: '0', center: '-50%', right: '-100%'}[l.align];
  if (l.kind === 'shape') {
    return {
      left: cq(l.x),
      top: cq(l.y),
      width: cq(l.w),
      height: cq(l.h),
      borderRadius: cq(l.radius),
      backgroundColor: l.color,
      ...moving(timing.motion === 'rise' || timing.motion === 'spread' ? 'wipe' : timing.motion, p),
    };
  }
  const extra = timing.motion === 'spread' ? (1 - p) * 0.35 : 0;
  return {
    left: cq(l.x),
    top: cq(l.y),
    transform: \`translateX(\${shift})\`,
    fontFamily: FONTS[l.font].stack,
    fontWeight: l.weight,
    fontSize: cq(l.size),
    lineHeight: l.leading,
    letterSpacing: \`calc(\${cq(l.tracking)} + \${extra}em)\`,
    textAlign: l.align,
    color: l.outline ? 'transparent' : l.color,
    WebkitTextStroke: l.outline ? \`\${cq(4.4)} \${l.color}\` : undefined,
    textShadow: l.shadow
      ? \`0 \${cq(2)} \${cq(5)} rgba(0,0,0,.5), 0 0 \${cq(26)} rgba(0,0,0,.38)\`
      : undefined,
    backgroundColor: l.plate ?? undefined,
    padding: l.plate == null ? undefined : \`\${cq(l.size * 0.16)} \${cq(l.size * 0.38)}\`,
    ...moving(timing.motion, p),
  };
}

function lettering(l: Layer, timing: Timing, p: number): string {
  if (timing.motion !== 'type' || p >= 1) return l.text;
  return l.text.slice(0, Math.ceil(l.text.length * p));
}

// ============= SAFE AREA =============

// Title safe is the middle 90 percent of the frame, action safe the middle 93.
const SAFE = {left: 96, right: 1824, top: 54, bottom: 1026};

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

function isOutside(b: Box): boolean {
  return b.l < SAFE.left - 2 || b.r > SAFE.right + 2 || b.t < SAFE.top - 2 || b.b > SAFE.bottom + 2;
}

// ============= STYLES =============

const BRAND = {
  '--td-brand': 'light-dark(#96600a, #f7c46a)',
  '--td-brand-soft': 'light-dark(#fbf0da, #392b12)',
  '--td-ring': 'light-dark(#c98412, #f0b144)',
  '--td-bad': 'light-dark(#c23529, #ff8074)',
} as CSSProperties;

const MID = '@media (max-width: 1119px)';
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
  wide: {display: {default: 'inline-flex', [NARROW]: 'none'}},

  // ---- frame ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {default: 'minmax(0, 1fr) 316px', [MID]: 'minmax(0, 1fr) 284px', [NARROW]: 'minmax(0, 1fr)'},
  },
  work: {
    display: 'grid',
    minWidth: 0,
    minHeight: 0,
    gridTemplateColumns: 'minmax(0, 1fr)',
    gridTemplateRows: 'minmax(0, 1fr) 196px',
  },
  upper: {
    display: 'grid',
    minHeight: 0,
    gridTemplateColumns: {default: '228px minmax(0, 1fr)', [MID]: 'minmax(0, 1fr)'},
  },

  // ---- layers ----
  layers: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: 8,
    paddingBlock: '8px 14px',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  panelHead: {
    display: 'flex',
    alignItems: 'center',
    minHeight: 36,
    paddingInlineStart: 8,
  },
  h2: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  layer: {display: 'flex', alignItems: 'center', height: 40, borderRadius: 9},
  layerOn: {backgroundColor: 'var(--td-brand-soft)'},
  layerHit: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    height: '100%',
    paddingInline: '8px 4px',
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  layerOff: {color: 'var(--color-text-disabled)'},
  layerGlyph: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 24,
    height: 24,
    borderRadius: 6,
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  shapeGlyph: {width: 12, height: 12, borderRadius: 3, boxShadow: '0 0 0 1px var(--color-border)'},
  tests: {marginBlockStart: 'auto', paddingBlockStart: 18},
  testGrid: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingInline: 8},
  test: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 3,
  },
  testArt: {
    display: 'block',
    aspectRatio: '16 / 9',
    marginBlockEnd: 4,
    borderRadius: 7,
    overflow: 'hidden',
    boxShadow: '0 0 0 1px var(--color-border)',
  },
  ringOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--td-ring)'},

  // ---- stage ----
  center: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
  },
  stageBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    minHeight: 44,
    paddingInline: 14,
  },
  warn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
    fontSize: 13,
    color: 'var(--td-bad)',
  },
  well: {
    containerType: {default: 'size', [NARROW]: 'inline-size'},
    display: 'grid',
    placeItems: 'center',
    flex: {default: 1, [NARROW]: 'none'},
    minHeight: 0,
    marginInline: {default: 14, [NARROW]: 0},
    borderRadius: {default: 10, [NARROW]: 0},
    backgroundColor: '#08090b',
    overflow: 'hidden',
  },
  stage: {
    position: 'relative',
    width: {default: 'min(100cqw, 177.778cqh)', [NARROW]: '100cqw'},
    aspectRatio: '16 / 9',
    overflow: 'hidden',
  },
  sheet: {position: 'absolute', inset: 0, containerType: 'inline-size', overflow: 'hidden'},
  piece: {position: 'absolute', whiteSpace: 'pre', width: 'max-content', boxSizing: 'border-box'},
  live: {
    cursor: 'move',
    touchAction: 'none',
    userSelect: 'none',
    outlineWidth: 1,
    outlineStyle: 'solid',
    outlineColor: {default: 'transparent', ':hover': 'rgba(255,255,255,.7)'},
    outlineOffset: 3,
  },
  liveOn: {outlineWidth: 2, outlineColor: '#f0b144'},
  inert: {pointerEvents: 'none'},
  guides: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'},

  // ---- timing ----
  timing: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto minmax(0, 1fr) auto', [NARROW]: 'auto minmax(0, 1fr)'},
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
    paddingInline: 14,
    paddingBlock: '12px',
  },
  playGroup: {display: 'flex', alignItems: 'center', gap: 10},
  clock: {
    minWidth: 42,
    fontSize: 14,
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  motionPick: {width: {default: 158, [NARROW]: 'auto'}},
  strip: {position: 'relative', height: 38, touchAction: 'none', cursor: 'pointer'},
  stripSvg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  stripGrip: {
    position: 'absolute',
    insetBlock: 2,
    width: 24,
    marginInlineStart: -12,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    borderRadius: 6,
    '::after': {
      content: '""',
      position: 'absolute',
      insetBlock: 5,
      insetInlineStart: 10,
      width: 4,
      borderRadius: 2,
      backgroundColor: 'var(--color-background-surface)',
      boxShadow: '0 0 0 2px var(--td-ring)',
    },
  },
  stripText: {
    position: 'absolute',
    insetBlock: 0,
    display: 'grid',
    placeItems: 'center',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--td-brand)',
    pointerEvents: 'none',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  head2: {
    position: 'absolute',
    insetBlock: -3,
    width: 2,
    marginInlineStart: -1,
    borderRadius: 1,
    backgroundColor: '#e8483c',
    pointerEvents: 'none',
  },

  // ---- shelf ----
  shelf: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    minWidth: 0,
    borderBlockStartWidth: {default: 1, [NARROW]: 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  /** Lines ghost button text up with the edge of the shelf. */
  flush: {display: 'inline-flex', marginInlineEnd: -12},
  shelfBar: {display: 'flex', alignItems: 'center', gap: 8, height: 44, flexShrink: 0, paddingInline: 16},
  rail: {
    display: {default: 'flex', [NARROW]: 'grid'},
    gridTemplateColumns: {default: null, [NARROW]: 'minmax(0, 1fr) minmax(0, 1fr)'},
    gap: 12,
    paddingInline: 16,
    paddingBlock: '4px 14px',
    overflowX: {default: 'auto', [NARROW]: 'visible'},
    scrollbarWidth: 'none',
  },
  card: {
    flex: {default: '0 0 204px', [NARROW]: '1 1 auto'},
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  cardArt: {
    position: 'relative',
    display: 'block',
    aspectRatio: '204 / 100',
    marginBlockEnd: 7,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: '#08090b',
    boxShadow: {
      default: '0 0 0 1px var(--color-border)',
      ':hover': '0 0 0 2px var(--color-border-emphasized)',
    },
  },
  cardFrame: {position: 'absolute', aspectRatio: '16 / 9'},
  cardOn: {fontWeight: 600},

  // ---- inspector ----
  side: {
    minHeight: 0,
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    paddingInline: 16,
    paddingBlock: '10px 20px',
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  sideHead: {display: 'flex', alignItems: 'center', gap: 6, minHeight: 40},
  sideTitle: {
    margin: 0,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  field: {
    display: 'grid',
    gridTemplateColumns: '78px minmax(0, 1fr)',
    alignItems: 'center',
    gap: 12,
    minHeight: {default: 40, [NARROW]: 46},
    fontSize: 14,
    color: 'var(--color-text-primary)',
  },
  dial: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 44px', alignItems: 'center', gap: 10},
  end: {textAlign: 'end'},
  endRow: {display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8},
  rule: {height: 1, marginBlock: 10, backgroundColor: 'var(--color-border)'},
  swatches: {
    display: 'grid',
    gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
    gap: {default: 6, [NARROW]: 9},
    paddingBlock: 6,
  },
  swatch: {
    aspectRatio: '1',
    padding: 0,
    borderWidth: 0,
    borderRadius: '30%',
    boxShadow: 'inset 0 0 0 1px rgba(128,138,148,.55)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 3,
  },
  swatchOn: {
    boxShadow:
      'inset 0 0 0 1px rgba(128,138,148,.55), 0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--td-ring)',
  },
  noPlate: {
    backgroundImage:
      'linear-gradient(to top right, transparent calc(50% - 1px), var(--td-bad) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px))',
    backgroundColor: 'var(--color-background-surface)',
  },
  place: {display: 'flex', gap: 16, alignItems: 'center', paddingBlock: '10px 4px'},
  placeGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gridTemplateRows: 'repeat(3, 1fr)',
    width: {default: 132, [NARROW]: 176},
    aspectRatio: '16 / 10',
    padding: 4,
    borderRadius: 9,
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    flexShrink: 0,
  },
  placeSpot: {
    display: 'grid',
    placeItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--td-brand-soft)'},
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--td-brand)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  note: {
    margin: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },

  // ---- phone ----
  phone: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  phoneTabs: {paddingInline: 14, paddingBlock: '2px 10px', flexShrink: 0},
  phoneBody: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  phoneLayers: {padding: 8},
});

// ============= STAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#1d2429" />
      <path d="M7.4 6.5h11.2M13 6.5v9" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="5.4" y="18" width="15.2" height="3.4" rx="1.4" fill="#f3b54a" />
    </svg>
  );
}

function Shot({id}: {id: ShotId}) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <use href={\`#shot-\${id}\`} />
    </svg>
  );
}

const STILL: Timing = {motion: 'fade', length: 10, arrive: 0.1, leave: 0.1};

/** The title with nothing to grab: used by the style shelf. */
function Printed({layers}: {layers: Layer[]}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.sheet)}>
      {layers
        .filter(l => !l.isHidden)
        .map(l => (
          <span key={l.id} {...stylex.props(s.piece)} style={layerStyle(l, STILL, 1)}>
            {l.kind === 'text' ? l.text : null}
          </span>
        ))}
    </span>
  );
}

function Guides({snapX, snapY}: {snapX: number | null; snapY: number | null}) {
  return (
    <svg viewBox="0 0 1920 1080" {...stylex.props(s.guides)}>
      <g fill="none" stroke="#ffffff" strokeWidth="2.4">
        <rect x="67" y="38" width="1786" height="1004" opacity="0.32" />
        <rect
          x={SAFE.left}
          y={SAFE.top}
          width={SAFE.right - SAFE.left}
          height={SAFE.bottom - SAFE.top}
          strokeDasharray="14 10"
          opacity="0.72"
        />
        <path d="M936 540h48M960 516v48" opacity="0.72" />
      </g>
      <g stroke="#f0b144" strokeWidth="3.4">
        {snapX != null && <path d={\`M\${snapX} 0V1080\`} />}
        {snapY != null && <path d={\`M0 \${snapY}H1920\`} />}
      </g>
    </svg>
  );
}

function Piece({
  layer,
  timing,
  p,
  isOn,
  hold,
  handlers,
}: {
  layer: Layer;
  timing: Timing;
  p: number;
  isOn: boolean;
  hold: (id: string, el: HTMLElement | null) => void;
  handlers: {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: () => void;
    onDoubleClick: () => void;
  };
}) {
  const id = layer.id;
  const ref = useCallback((el: HTMLDivElement | null) => hold(id, el), [hold, id]);
  return (
    <div
      ref={ref}
      {...(layer.isLocked ? {} : handlers)}
      {...stylex.props(s.piece, s.live, isOn && s.liveOn, layer.isLocked && s.inert)}
      style={layerStyle(layer, timing, p)}>
      {layer.kind === 'text' ? lettering(layer, timing, p) : null}
    </div>
  );
}

// ============= TIMING STRIP =============

function TimingStrip({
  timing,
  t,
  onSeek,
  onTiming,
}: {
  timing: Timing;
  t: number;
  onSeek: (t: number) => void;
  onTiming: (change: Partial<Timing>) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const {length, arrive, leave} = timing;
  const where = (x: number) => {
    const box = strip.current?.getBoundingClientRect();
    return box == null ? 0 : clamp((x - box.left) / box.width, 0, 1) * length;
  };
  const a = (arrive / length) * 100;
  const b = 100 - (leave / length) * 100;
  const setArrive = (v: number) => onTiming({arrive: clamp(Math.round(v * 10) / 10, 0.1, 2)});
  const setLeave = (v: number) => onTiming({leave: clamp(Math.round(v * 10) / 10, 0.1, 2)});
  const grip = (which: 'arrive' | 'leave') => {
    const value = which === 'arrive' ? arrive : leave;
    const set = which === 'arrive' ? setArrive : setLeave;
    return {
      role: 'slider',
      'aria-label': which === 'arrive' ? 'Time to arrive' : 'Time to leave',
      'aria-valuemin': 0.1,
      'aria-valuemax': 2,
      'aria-valuenow': value,
      'aria-valuetext': \`\${value.toFixed(1)} seconds\`,
      onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const at = where(e.clientX);
        set(which === 'arrive' ? at : length - at);
      },
      onKeyDown: (e: ReactKeyboardEvent) => {
        const step = {ArrowLeft: -0.1, ArrowRight: 0.1}[e.key];
        if (step == null) return;
        e.preventDefault();
        e.stopPropagation();
        set(value + (which === 'arrive' ? step : -step));
      },
    };
  };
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
      {...stylex.props(s.strip)}>
      <svg viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.stripSvg)}>
        <rect y="2" width="100" height="34" fill="var(--color-background-muted)" />
        <path
          d={\`M0 36C\${a * 0.4} 36 \${a * 0.5} 2 \${a} 2H\${b}C\${b + (100 - b) * 0.5} 2 \${b + (100 - b) * 0.6} 36 100 36z\`}
          fill="var(--td-brand-soft)"
          stroke="var(--td-ring)"
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span {...stylex.props(s.stripText)} style={{left: \`\${a}%\`, right: \`\${100 - b}%\`}}>
        Holds for {(length - arrive - leave).toFixed(1)} s
      </span>
      <button type="button" {...grip('arrive')} {...stylex.props(s.stripGrip)} style={{left: \`\${a}%\`}} />
      <button type="button" {...grip('leave')} {...stylex.props(s.stripGrip)} style={{left: \`\${b}%\`}} />
      <span {...stylex.props(s.head2)} style={{left: \`\${(t / length) * 100}%\`}} />
    </div>
  );
}

// ============= INSPECTOR =============

function Field({name, children}: {name: string; children: ReactNode}) {
  return (
    <div {...stylex.props(s.field)}>
      <span aria-hidden="true">{name}</span>
      {children}
    </div>
  );
}

function Dial({
  name,
  value,
  min,
  max,
  step,
  show,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  show?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <Field name={name}>
      <div {...stylex.props(s.dial)}>
        <Slider
          label={name}
          isLabelHidden
          valueDisplay="none"
          min={min}
          max={max}
          step={step ?? 1}
          value={value}
          onChange={(v: number) => onChange(v)}
        />
        <span {...stylex.props(s.num, s.end)}>{show == null ? value : show(value)}</span>
      </div>
    </Field>
  );
}

function Swatches({
  label,
  value,
  allowsNone,
  onPick,
}: {
  label: string;
  value: string | null;
  allowsNone?: boolean;
  onPick: (color: string | null) => void;
}) {
  return (
    <div role="group" aria-label={label} {...stylex.props(s.swatches)}>
      {COLORS.map(c => (
        <button
          key={c.value}
          type="button"
          aria-label={c.name}
          title={c.name}
          aria-pressed={value === c.value}
          onClick={() => onPick(c.value)}
          {...stylex.props(s.swatch, value === c.value && s.swatchOn)}
          style={{backgroundColor: c.value}}
        />
      ))}
      {allowsNone === true && (
        <button
          type="button"
          aria-label="None"
          aria-pressed={value == null}
          onClick={() => onPick(null)}
          {...stylex.props(s.swatch, s.noPlate, value == null && s.swatchOn)}
        />
      )}
    </div>
  );
}

function Inspector({
  layer,
  canRemove,
  onChange,
  onRemove,
}: {
  layer: Layer;
  canRemove: boolean;
  onChange: (change: Partial<Layer>) => void;
  onRemove: () => void;
}) {
  const isText = layer.kind === 'text';
  return (
    <>
      <div {...stylex.props(s.sideHead)}>
        <h2 {...stylex.props(s.sideTitle, s.cut)}>{layer.name}</h2>
        <span {...stylex.props(s.gap)} />
        {canRemove && (
          <IconButton
            label={\`Remove \${layer.name}\`}
            tooltip="Remove"
            size="sm"
            variant="ghost"
            icon={<Icon icon={Trash2Icon} size="sm" />}
            onClick={onRemove}
          />
        )}
      </div>
      {isText ? (
        <>
          <div style={{paddingBlockEnd: 8}}>
            <TextInput
              label="Words"
              isLabelHidden
              width="100%"
              value={layer.text}
              onChange={v => onChange({text: v})}
            />
          </div>
          <Field name="Font">
            <Selector
              label="Font"
              isLabelHidden
              width="100%"
              value={layer.font}
              onChange={v => onChange({font: v as FontId})}
              options={(Object.keys(FONTS) as FontId[]).map(id => ({value: id, label: FONTS[id].name}))}
            />
          </Field>
          <Field name="Weight">
            <Selector
              label="Weight"
              isLabelHidden
              width="100%"
              value={String(layer.weight)}
              onChange={v => onChange({weight: Number(v)})}
              options={[
                {value: '400', label: 'Regular'},
                {value: '500', label: 'Medium'},
                {value: '600', label: 'Semibold'},
                {value: '700', label: 'Bold'},
                {value: '800', label: 'Extra bold'},
              ]}
            />
          </Field>
          <Field name="Align">
            <SegmentedControl
              label="Align"
              size="sm"
              layout="fill"
              value={layer.align}
              onChange={v => onChange({align: v as Align})}>
              <SegmentedControlItem
                value="left"
                label="Left"
                isLabelHidden
                icon={<Icon icon={AlignLeftIcon} size="sm" />}
              />
              <SegmentedControlItem
                value="center"
                label="Center"
                isLabelHidden
                icon={<Icon icon={AlignCenterIcon} size="sm" />}
              />
              <SegmentedControlItem
                value="right"
                label="Right"
                isLabelHidden
                icon={<Icon icon={AlignRightIcon} size="sm" />}
              />
            </SegmentedControl>
          </Field>
          <Dial name="Size" min={20} max={260} value={layer.size} onChange={v => onChange({size: v})} />
          <Dial
            name="Tracking"
            min={-6}
            max={40}
            value={layer.tracking}
            onChange={v => onChange({tracking: v})}
          />
          <div {...stylex.props(s.rule)} />
          <Field name="Color">
            <Swatches
              label="Text color"
              value={layer.color}
              onPick={c => c != null && onChange({color: c})}
            />
          </Field>
          <Field name="Plate">
            <Swatches
              label="Plate behind the text"
              value={layer.plate}
              allowsNone
              onPick={c => onChange({plate: c})}
            />
          </Field>
          <Field name="Outline">
            <span {...stylex.props(s.endRow)}>
              <Switch
                label="Outline only"
                isLabelHidden
                value={layer.outline}
                onChange={v => onChange({outline: v})}
              />
            </span>
          </Field>
          <Field name="Shadow">
            <span {...stylex.props(s.endRow)}>
              <Switch
                label="Shadow"
                isLabelHidden
                value={layer.shadow}
                onChange={v => onChange({shadow: v})}
              />
            </span>
          </Field>
        </>
      ) : (
        <>
          <Field name="Color">
            <Swatches
              label="Shape color"
              value={layer.color}
              onPick={c => c != null && onChange({color: c})}
            />
          </Field>
          <Dial name="Width" min={2} max={1920} value={layer.w} onChange={v => onChange({w: v})} />
          <Dial name="Height" min={2} max={400} value={layer.h} onChange={v => onChange({h: v})} />
          <Dial name="Corners" min={0} max={60} value={layer.radius} onChange={v => onChange({radius: v})} />
        </>
      )}
    </>
  );
}

function PlaceGrid({onPlace}: {onPlace: (col: number, row: number) => void}) {
  const rows = ['Top', 'Middle', 'Bottom'];
  const cols = ['left', 'center', 'right'];
  return (
    <div role="group" aria-label="Place the title" {...stylex.props(s.placeGrid)}>
      {rows.map((r, row) =>
        cols.map((c, col) => (
          <button
            key={\`\${r}\${c}\`}
            type="button"
            aria-label={\`\${r} \${c}\`}
            onClick={() => onPlace(col, row)}
            {...stylex.props(s.placeSpot)}>
            <svg width="22" height="12" viewBox="0 0 22 12" aria-hidden="true">
              <path
                d={[
                  'M2 3.5h16M2 8.5h9',
                  'M3 3.5h16M6.5 8.5h9',
                  'M4 3.5h16M11 8.5h9',
                ][col]}
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )),
      )}
    </div>
  );
}

// ============= PAGE =============

export default function VideoEditorTitlesDesigner() {
  const toast = useToast();
  const isMid = useMediaQuery('(max-width: 1119px)');
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [layers, setLayers] = useState<Layer[]>(STYLES[0].layers);
  const [past, setPast] = useState<Layer[][]>([]);
  const [future, setFuture] = useState<{at: Layer[] | null; list: Layer[][]}>({at: null, list: []});
  const [styles, setStyles] = useState(STYLES);
  const [styleId, setStyleId] = useState('harbor');
  const [pickedId, setPickedId] = useState('name');
  const [shot, setShot] = useState<ShotId>('wheelhouse');
  const [hasGuides, setHasGuides] = useState(true);
  const [snapLine, setSnapLine] = useState<[number | null, number | null]>([null, null]);
  const [timing, setTiming] = useState<Timing>({motion: 'rise', length: 6, arrive: 0.8, leave: 0.6});
  const [t, setT] = useState(1.4);
  const [isPlaying, setIsPlaying] = useState(false);
  const [outside, setOutside] = useState<string[]>([]);
  const [made, setMade] = useState(1);
  const [tab, setTab] = useState('styles');

  const stage = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const pieces = useRef(new Map<string, HTMLElement>());
  const drag = useRef<{x: number; y: number; layer: Layer; box: Box} | null>(null);
  const hold = useCallback((id: string, el: HTMLElement | null) => {
    if (el == null) pieces.current.delete(id);
    else pieces.current.set(id, el);
  }, []);

  const picked = layers.find(l => l.id === pickedId) ?? layers[0];

  // ---- history ----
  // Redo holds only while the page still shows what undo left behind, so a
  // click that changes nothing never throws it away.
  const ahead = future.at === layers ? future.list : [];
  const mark = useCallback(() => {
    setPast(list => (list[list.length - 1] === layers ? list : [...list.slice(-40), layers]));
  }, [layers]);
  const undo = useCallback(() => {
    const steps = past.filter(p => p !== layers);
    const last = steps[steps.length - 1];
    if (last == null) return;
    setFuture({at: last, list: [...(future.at === layers ? future.list : []), layers]});
    setPast(steps.slice(0, -1));
    setLayers(last);
  }, [past, future, layers]);
  const redo = useCallback(() => {
    const last = future.list[future.list.length - 1];
    if (last == null || future.at !== layers) return;
    setPast(list => [...list.filter(p => p !== layers), layers]);
    setFuture({at: last, list: future.list.slice(0, -1)});
    setLayers(last);
  }, [future, layers]);
  const canUndo = past.some(p => p !== layers);

  const change = useCallback(
    (id: string, next: Partial<Layer>) =>
      setLayers(list => list.map(l => (l.id === id ? {...l, ...next} : l))),
    [],
  );

  // ---- measuring, in 1920 × 1080 units ----
  const boxOf = (id: string): Box | null => {
    const el = pieces.current.get(id);
    const frame = stage.current?.getBoundingClientRect();
    if (el == null || frame == null || frame.width === 0) return null;
    const r = el.getBoundingClientRect();
    const k = 1920 / frame.width;
    return {
      l: (r.left - frame.left) * k,
      t: (r.top - frame.top) * k,
      r: (r.right - frame.left) * k,
      b: (r.bottom - frame.top) * k,
    };
  };
  const isResting = t > timing.arrive && t < timing.length - timing.leave;
  useLayoutEffect(() => {
    if (!isResting) return;
    const bad = layers
      .filter(l => l.kind === 'text' && !l.isHidden && l.text !== '')
      .filter(l => {
        const b = boxOf(l.id);
        return b != null && isOutside(b);
      })
      .map(l => l.name);
    setOutside(old => (old.join() === bad.join() ? old : bad));
  }, [layers, isResting]);

  // ---- playback ----
  useEffect(() => {
    if (!isPlaying) return undefined;
    let last = 0;
    let frame = requestAnimationFrame(function step(now) {
      const passed = last === 0 ? 0 : (now - last) / 1000;
      last = now;
      setT(v => (v + passed) % timing.length);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, timing.length]);

  const removePicked = useCallback(() => {
    if (!pickedId.startsWith('added')) return;
    mark();
    setLayers(list => list.filter(l => l.id !== pickedId));
    setPickedId('name');
  }, [pickedId, mark]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, [role="listbox"], [role="radiogroup"], [role="slider"]') != null) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' && el.closest('button') == null) {
        e.preventDefault();
        setIsPlaying(on => !on);
      }
      if (e.key === 'Delete' || e.key === 'Backspace') removePicked();
      const far = e.shiftKey ? 10 : 1;
      const dir = {ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far]}[
        e.key
      ];
      if (dir != null && !picked.isLocked) {
        e.preventDefault();
        mark();
        change(picked.id, {x: picked.x + dir[0], y: picked.y + dir[1]});
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, removePicked, mark, change, picked]);

  // ---- dragging ----
  const catchLine = (edges: number[], lines: number[]): [number, number | null] => {
    let best: [number, number | null] = [0, null];
    let near = 14;
    for (const line of lines) {
      for (const edge of edges) {
        const gap = line - edge;
        if (Math.abs(gap) < near) {
          near = Math.abs(gap);
          best = [gap, line];
        }
      }
    }
    return best;
  };
  const handlersFor = (layer: Layer) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      e.preventDefault();
      setPickedId(layer.id);
      const box = boxOf(layer.id);
      if (box == null) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPlaying(false);
      mark();
      drag.current = {x: e.clientX, y: e.clientY, layer, box};
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current;
      const width = stage.current?.getBoundingClientRect().width ?? 0;
      if (d == null || width === 0 || d.layer.id !== layer.id) return;
      const k = 1920 / width;
      const dx = (e.clientX - d.x) * k;
      const dy = (e.clientY - d.y) * k;
      const {l, r, t: top, b} = d.box;
      const [sx, lineX] = catchLine(
        [l + dx, (l + r) / 2 + dx, r + dx],
        [SAFE.left, 960, SAFE.right],
      );
      const [sy, lineY] = catchLine(
        [top + dy, (top + b) / 2 + dy, b + dy],
        [SAFE.top, 540, SAFE.bottom],
      );
      setSnapLine([lineX, lineY]);
      change(layer.id, {
        x: Math.round(d.layer.x + dx + sx),
        y: Math.round(d.layer.y + dy + sy),
      });
    },
    onPointerUp: () => {
      drag.current = null;
      setSnapLine([null, null]);
    },
    onDoubleClick: () => {
      if (isPhone) setTab('layer');
      document.querySelector<HTMLInputElement>('[data-words] input')?.focus();
    },
  });

  /** Moves every unlocked layer together, so the title keeps its shape. */
  const place = (col: number, row: number) => {
    const free = layers.filter(l => !l.isLocked && !l.isHidden);
    const boxes = free.map(l => boxOf(l.id)).filter((b): b is Box => b != null);
    if (boxes.length === 0) return;
    const l = Math.min(...boxes.map(b => b.l));
    const r = Math.max(...boxes.map(b => b.r));
    const top = Math.min(...boxes.map(b => b.t));
    const b = Math.max(...boxes.map(x => x.b));
    const isFull = r - l > SAFE.right - SAFE.left;
    const dx = isFull ? 0 : [SAFE.left - l, 960 - (l + r) / 2, SAFE.right - r][col];
    const dy = [SAFE.top - top, 540 - (top + b) / 2, SAFE.bottom - b][row];
    mark();
    setLayers(list =>
      list.map(x =>
        free.includes(x) ? {...x, x: Math.round(x.x + dx), y: Math.round(x.y + dy)} : x,
      ),
    );
  };

  const addText = () => {
    const id = \`added\${made}\`;
    setMade(made + 1);
    mark();
    setLayers(list => [
      ...list,
      {...BLANK, id, name: \`Text \${made}\`, text: 'New line', x: 96, y: 90 + ((made - 1) % 5) * 84, size: 54, shadow: true},
    ]);
    setPickedId(id);
  };

  const wear = (style: TitleStyle) => {
    mark();
    setLayers(dress(style, layers));
    setStyleId(style.id);
    if (!style.layers.some(l => l.id === pickedId)) setPickedId('name');
  };

  const saveStyle = () => {
    const mine = styles.length - STYLES.length + 1;
    const style: TitleStyle = {
      id: \`mine\${mine}\`,
      name: \`My style \${mine}\`,
      look: layers.some(l => l.kind === 'text' && l.y > 620) ? 'low' : 'middle',
      layers: layers.filter(l => !l.id.startsWith('added')),
    };
    setStyles([style, ...styles]);
    setStyleId(style.id);
    // New styles go first, so bring the start of the shelf back into view.
    rail.current?.scrollTo({left: 0});
    toast({body: \`\${style.name} saved to the shelf\`});
  };

  // ---- pieces of the page ----
  const layerList = (
    <>
      <div {...stylex.props(s.panelHead)}>
        <h2 {...stylex.props(s.h2)}>Layers</h2>
        <span {...stylex.props(s.gap)} />
        <IconButton
          label="Add text"
          tooltip="Add text"
          size="sm"
          variant="ghost"
          icon={<Icon icon={PlusIcon} size="sm" />}
          onClick={addText}
        />
      </div>
      {[...layers].reverse().map(l => (
        <div key={l.id} {...stylex.props(s.layer, l.id === picked.id && s.layerOn)}>
          <button
            type="button"
            aria-pressed={l.id === picked.id}
            onClick={() => setPickedId(l.id)}
            {...stylex.props(s.layerHit, l.isHidden && s.layerOff)}>
            <span aria-hidden="true" {...stylex.props(s.layerGlyph)}>
              {l.kind === 'text' ? (
                'T'
              ) : (
                <span {...stylex.props(s.shapeGlyph)} style={{backgroundColor: l.color}} />
              )}
            </span>
            <span {...stylex.props(s.cut)}>{l.name}</span>
          </button>
          <IconButton
            label={l.isLocked ? \`Unlock \${l.name}\` : \`Lock \${l.name}\`}
            size="sm"
            variant="ghost"
            icon={
              <Icon
                icon={l.isLocked ? LockIcon : UnlockIcon}
                size="sm"
                color={l.isLocked ? 'primary' : 'secondary'}
              />
            }
            onClick={() => {
              mark();
              change(l.id, {isLocked: !l.isLocked});
            }}
          />
          <IconButton
            label={l.isHidden ? \`Show \${l.name}\` : \`Hide \${l.name}\`}
            size="sm"
            variant="ghost"
            icon={
              <Icon
                icon={l.isHidden ? EyeOffIcon : EyeIcon}
                size="sm"
                color={l.isHidden ? 'primary' : 'secondary'}
              />
            }
            onClick={() => {
              mark();
              change(l.id, {isHidden: !l.isHidden});
            }}
          />
        </div>
      ))}
    </>
  );

  const tests = (
    <div {...stylex.props(s.tests)}>
      <div {...stylex.props(s.panelHead)}>
        <h2 {...stylex.props(s.h2)}>Try it over</h2>
      </div>
      <div {...stylex.props(s.testGrid)}>
        {SHOTS.map(x => (
          <button
            key={x.id}
            type="button"
            aria-pressed={x.id === shot}
            onClick={() => setShot(x.id)}
            {...stylex.props(s.test)}>
            <span {...stylex.props(s.testArt, x.id === shot && s.ringOn)}>
              <Shot id={x.id} />
            </span>
            {x.name}
          </button>
        ))}
      </div>
    </div>
  );

  const canvas = (
    <div {...stylex.props(s.well)}>
      <div ref={stage} {...stylex.props(s.stage)}>
        <Shot id={shot} />
        <div {...stylex.props(s.sheet)}>
          {layers.map((l, i) =>
            l.isHidden ? null : (
              <Piece
                key={l.id}
                layer={l}
                timing={timing}
                p={presence(timing, t, i)}
                isOn={l.id === picked.id && !isPlaying}
                hold={hold}
                handlers={handlersFor(l)}
              />
            ),
          )}
        </div>
        {hasGuides && !isPlaying && <Guides snapX={snapLine[0]} snapY={snapLine[1]} />}
      </div>
    </div>
  );

  const motion = (
    <div {...stylex.props(s.motionPick)}>
      <Selector
        label="Motion"
        isLabelHidden
        width="100%"
        value={timing.motion}
        onChange={v => {
          setTiming(old => ({...old, motion: v as MotionId}));
          setT(0);
          setIsPlaying(true);
        }}
        options={MOTIONS.map(m => ({value: m.id, label: m.name}))}
      />
    </div>
  );

  const timingRow = (
    <div {...stylex.props(s.timing)}>
      <div {...stylex.props(s.playGroup)}>
        <IconButton
          label={isPlaying ? 'Pause' : 'Play'}
          tooltip={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          variant="secondary"
          icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
          onClick={() => {
            if (!isPlaying) setT(0);
            setIsPlaying(!isPlaying);
          }}
        />
        <span {...stylex.props(s.clock)}>{t.toFixed(1)} s</span>
      </div>
      <TimingStrip
        timing={timing}
        t={t}
        onSeek={v => {
          setIsPlaying(false);
          setT(v);
        }}
        onTiming={next => setTiming(old => ({...old, ...next}))}
      />
      {!isPhone && motion}
    </div>
  );

  const shelf = (
    <section aria-label="Styles" {...stylex.props(s.shelf)}>
      <div {...stylex.props(s.shelfBar)}>
        <h2 {...stylex.props(s.h2)}>Styles</h2>
        <span {...stylex.props(s.gap)} />
        <span {...stylex.props(s.flush)}>
          <Button label="Save this style" variant="ghost" size="sm" onClick={saveStyle} />
        </span>
      </div>
      <div ref={rail} {...stylex.props(s.rail)}>
        {styles.map(x => (
          <button
            key={x.id}
            type="button"
            aria-pressed={x.id === styleId}
            onClick={() => wear(x)}
            {...stylex.props(s.card, x.id === styleId && s.cardOn)}>
            <span {...stylex.props(s.cardArt, x.id === styleId && s.ringOn)}>
              <StyleThumb style={x} shot={shot} now={layers} />
            </span>
            {x.name}
          </button>
        ))}
      </div>
    </section>
  );

  const inspector = (
    <div data-words="" onPointerDownCapture={mark} onKeyDownCapture={mark}>
      <Inspector
        layer={picked}
        canRemove={picked.id.startsWith('added')}
        onChange={next => {
          // Pasted and dictated words arrive without a key press.
          if ('text' in next) mark();
          change(picked.id, next);
        }}
        onRemove={removePicked}
      />
    </div>
  );

  const placing = (
    <div>
      <h2 {...stylex.props(s.h2)}>Place the title</h2>
      <div {...stylex.props(s.place)}>
        <PlaceGrid onPlace={place} />
        <p {...stylex.props(s.note)}>Every unlocked layer moves together, inside the safe area.</p>
      </div>
    </div>
  );

  const warning =
    outside.length > 0 ? (
      <span role="status" {...stylex.props(s.warn)}>
        <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
        <span {...stylex.props(s.cut)}>
          {outside.join(' and ')} {outside.length === 1 ? 'sits' : 'sit'} outside the title safe area
        </span>
      </span>
    ) : null;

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
            <span {...stylex.props(s.quiet, s.cut)}>Titles</span>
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
              isDisabled={ahead.length === 0}
              onClick={redo}
            />
            <Button
              label={isPhone ? 'Add' : 'Add to timeline'}
              variant="primary"
              isDisabled={layers.every(l => l.kind === 'shape' || l.isHidden || l.text.trim() === '')}
              onClick={() =>
                toast({
                  body: \`\${layers.find(l => l.id === 'name')?.text ?? 'Title'} added to Reel 2 at 00:10:18\`,
                })
              }
            />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          {isPhone ? (
            <div {...stylex.props(s.phone)}>
              {canvas}
              {timingRow}
              <div {...stylex.props(s.phoneTabs)}>
                <SegmentedControl label="Tools" layout="fill" value={tab} onChange={setTab}>
                  <SegmentedControlItem value="styles" label="Styles" />
                  <SegmentedControlItem value="layer" label="Edit" />
                  <SegmentedControlItem value="place" label="Layers" />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.phoneBody)}>
                {tab === 'styles' && shelf}
                {tab === 'layer' && <div {...stylex.props(s.side)}>{inspector}</div>}
                {tab === 'place' && (
                  <div {...stylex.props(s.phoneLayers)}>
                    {layerList}
                    <div style={{padding: '16px 8px 0'}}>
                      {warning}
                      {placing}
                      <div style={{paddingBlockStart: 14}}>
                        <Field name="Motion">{motion}</Field>
                      </div>
                    </div>
                    {tests}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div {...stylex.props(s.frame)}>
              <div {...stylex.props(s.work)}>
                <div {...stylex.props(s.upper)}>
                  {!isMid && (
                    <section aria-label="Layers" {...stylex.props(s.layers)}>
                      {layerList}
                      {tests}
                    </section>
                  )}
                  <section aria-label="Stage" {...stylex.props(s.center)}>
                    <div {...stylex.props(s.stageBar)}>
                      {isMid && (
                        <Selector
                          label="Layer"
                          isLabelHidden
                          size="sm"
                          width={180}
                          value={picked.id}
                          onChange={v => setPickedId(v)}
                          options={layers.map(l => ({value: l.id, label: l.name}))}
                        />
                      )}
                      {warning ?? <span {...stylex.props(s.quiet, s.cut)}>1920 × 1080, 24 fps</span>}
                      <span {...stylex.props(s.gap)} />
                      <ToggleButton
                        label="Safe areas"
                        size="sm"
                        isPressed={hasGuides}
                        onPressedChange={setHasGuides}
                        icon={<Icon icon={FrameIcon} size="sm" />}
                      />
                    </div>
                    {canvas}
                    {timingRow}
                  </section>
                </div>
                {shelf}
              </div>
              <section aria-label="Selected layer" {...stylex.props(s.side)}>
                {inspector}
                <div {...stylex.props(s.rule)} />
                {placing}
              </section>
            </div>
          )}
        </LayoutContent>
      }
    />
  );
}

/** A close crop of the frame, dressed in one style with the current words. */
function StyleThumb({style, shot, now}: {style: TitleStyle; shot: ShotId; now: Layer[]}) {
  const isLow = style.look === 'low';
  const isRight = style.layers.some(l => l.id === 'name' && l.align === 'right');
  const isCentered = style.layers.some(l => l.id === 'name' && l.align === 'center');
  const isWide = style.layers.some(l => l.w >= 1900 && !l.isHidden);
  const zoom = isWide ? 100 : isCentered ? 128 : 168;
  return (
    <span
      {...stylex.props(s.cardFrame)}
      style={{
        width: \`\${zoom}%\`,
        left: isCentered || isWide ? \`\${(100 - zoom) / 2}%\` : isRight ? \`\${102 - zoom}%\` : '-2%',
        ...(isLow ? {bottom: 0} : {top: '-22%'}),
      }}>
      <Shot id={shot} />
      <Printed layers={dress(style, now).filter(l => !l.id.startsWith('added'))} />
    </span>
  );
}
`;export{e as default};