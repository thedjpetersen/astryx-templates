var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Editing Workspace: the whole room for cutting reel 2 of a documentary.
 *
 * Frame: LayoutHeader 52 (reel, undo, Export) | LayoutContent split into an
 * upper row (footage and titles 274, viewer, inspector 292) and a 340px
 * timeline: toolbar 44, ruler 36, lanes 34 / 64 / 44 / 38 / 42.
 *
 * The picture lane has no gaps. Shots push and pull each other as they are
 * trimmed, reordered or removed, and the titles, dialog and sound pinned to a
 * shot travel with it. Every position is worked out from shot order, so
 * nothing can drift out of sync.
 *
 * The viewer plays either the reel or a clip from the footage list. A clip has
 * its own in and out points; Insert puts that range at the playhead.
 *
 * Keyboard: Space plays, J K L shuttle, arrows step a frame (Shift a second),
 * V select, B blade, S split, M marker, N snap, I and O set in and out,
 * Delete removes, Cmd or Ctrl + Z undoes.
 *
 * Responsive contract:
 * - >=1180px: footage, viewer and inspector above the timeline.
 * - 760 to 1179px: footage opens as a sheet.
 * - <760px: viewer over timeline. Footage and inspector open as sheets, lanes
 *   get taller, lane names shrink to icons.
 *
 * Color policy: the viewer and film frames are picture and stay as shot. Lane
 * colors come from paired light and dark values on the root.
 *
 * Fixture policy: fixed footage, fixed starting cut. No clocks, no network.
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
  type ReactNode,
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
  BookmarkPlusIcon,
  EyeIcon,
  EyeOffIcon,
  FilmIcon,
  FrameIcon,
  HeadphonesIcon,
  MagnetIcon,
  MicIcon,
  MousePointer2Icon,
  Music2Icon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Redo2Icon,
  ScissorsIcon,
  SearchIcon,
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
// Colors are literal here: this is picture, not chrome.

const SOUNDINGS: Array<[number, number, string]> = [
  [66, 74, '42'],
  [150, 226, '18'],
  [232, 116, '27'],
  [250, 306, '31'],
  [330, 60, '55'],
  [352, 214, '12'],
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

// ============= THE CUT =============

const FPS = 24;
const REEL_START = 2 * 3600 * FPS;
const f = (seconds: number) => Math.round(seconds * FPS);

/** Left, top and width of the camera's view into the drawn scene. */
type View = [number, number, number];
type LaneId = 'titles' | 'picture' | 'dialog' | 'sound' | 'music';
type TitleStyle = 'name' | 'chapter' | 'place';

interface Media {
  id: ArtId;
  name: string;
  about: string;
  seconds: number;
  from: View;
  to: View;
}

const MEDIA: Media[] = [
  {id: 'lighthouse', name: 'Last light', about: 'Slow push at dusk', seconds: 42, from: [0, 0, 640], to: [44, 14, 560]},
  {id: 'wheelhouse', name: 'Anders at the wheel', about: 'Interview, 50 mm', seconds: 148, from: [40, 0, 560], to: [66, 0, 520]},
  {id: 'priya', name: 'Priya in the tower', about: 'Interview, 50 mm', seconds: 112, from: [70, 0, 560], to: [92, 0, 530]},
  {id: 'aerial', name: 'Boat over the shoal', about: 'Drone, 60 fps', seconds: 58, from: [30, 20, 540], to: [90, 10, 520]},
  {id: 'fog', name: 'Fog at the moorings', about: 'Locked off, dawn', seconds: 96, from: [0, 0, 600], to: [40, 0, 600]},
  {id: 'buoys', name: 'Painted buoys', about: 'Pan left to right', seconds: 24, from: [0, 0, 520], to: [110, 20, 520]},
  {id: 'gulls', name: 'Gull off the stern', about: 'Handheld', seconds: 18, from: [60, 20, 540], to: [30, 10, 560]},
  {id: 'rope', name: 'Coiled line', about: 'Overhead, 85 mm', seconds: 15, from: [30, 10, 560], to: [70, 30, 500]},
  {id: 'chart', name: 'Harbor chart, 1962', about: 'Archive scan', seconds: 30, from: [0, 0, 600], to: [60, 20, 500]},
  {id: 'traps', name: 'Traps at sundown', about: 'Tripod, 35 mm', seconds: 36, from: [0, 0, 640], to: [24, 14, 590]},
];
const mediaOf = (id: ArtId) => MEDIA.find(m => m.id === id) as Media;

interface Shot {
  id: string;
  media: ArtId;
  /** First source frame used. */
  from: number;
  length: number;
  speed: number;
  opacity: number;
  scale: number;
  x: number;
  exposure: number;
  warmth: number;
  saturation: number;
}

/** A title or sound pinned to a shot. \`offset\` counts from the shot's start. */
interface Pinned {
  id: string;
  shot: string;
  lane: 'titles' | 'dialog' | 'sound';
  name: string;
  line2?: string;
  style?: TitleStyle;
  offset: number;
  length: number;
  from: number;
  gain: number;
  fadeIn: number;
  fadeOut: number;
}

interface Cue {
  id: string;
  name: string;
  start: number;
  length: number;
  source: number;
  gain: number;
  fadeIn: number;
  fadeOut: number;
}

interface Marker {
  id: string;
  at: number;
  note: string;
}

interface Cut {
  shots: Shot[];
  pinned: Pinned[];
  music: Cue[];
  markers: Marker[];
}

const LOOK = {speed: 1, opacity: 100, scale: 100, x: 0, exposure: 0, warmth: 0, saturation: 100};
const shot = (id: string, media: ArtId, from: number, seconds: number, rest: Partial<Shot> = {}) => ({
  ...LOOK,
  id,
  media,
  from: f(from),
  length: f(seconds),
  ...rest,
});
const title = (id: string, on: string, style: TitleStyle, name: string, line2: string, offset: number, seconds: number): Pinned => ({
  id, shot: on, lane: 'titles', style, name, line2, offset: f(offset), length: f(seconds), from: 0, gain: 0, fadeIn: 12, fadeOut: 12,
});
const sound = (id: string, on: string, lane: 'dialog' | 'sound', name: string, from: number, offset: number, seconds: number, gain: number, fade = 4): Pinned => ({
  id, shot: on, lane, name, offset: f(offset), length: f(seconds), from: f(from), gain, fadeIn: fade, fadeOut: fade,
});

const FIRST_CUT: Cut = {
  shots: [
    shot('s1', 'lighthouse', 6, 9),
    shot('s2', 'chart', 3, 6),
    shot('s3', 'wheelhouse', 121, 14, {exposure: 4, warmth: 8}),
    shot('s4', 'fog', 12, 8),
    shot('s5', 'aerial', 9, 10, {saturation: 108}),
    shot('s6', 'priya', 64, 13),
    shot('s7', 'buoys', 2, 7),
    shot('s8', 'gulls', 4, 6),
    shot('s9', 'rope', 1, 6),
    shot('s10', 'traps', 8, 9, {warmth: 10}),
  ],
  pinned: [
    title('t1', 's1', 'chapter', 'Harbor Light', 'Part two', 2, 5.5),
    title('t2', 's3', 'name', 'Anders Voll', 'Skipper of the Lise, 41 years', 1.5, 6),
    title('t3', 's5', 'place', 'Tern Shoal', 'Six miles out', 1.5, 5.5),
    title('t4', 's6', 'name', 'Priya Nair', 'Harbor pilot', 1.5, 5.5),
    sound('d1', 's3', 'dialog', 'Anders, take 2', 121, 0.5, 13, 1),
    sound('d2', 's4', 'dialog', 'Anders, take 2', 140, 0, 7, 1),
    sound('d3', 's6', 'dialog', 'Priya, take 1', 64, 0.5, 12, 2),
    sound('d4', 's7', 'dialog', 'Priya, take 1', 88, 0, 6, 2),
    sound('a1', 's1', 'sound', 'Waves on rock', 0, 0, 9, -10, 20),
    sound('a2', 's4', 'sound', 'Foghorn', 0, 1, 7, -8, 14),
    sound('a3', 's5', 'sound', 'Outboard', 4, 0, 10, -6, 18),
    sound('a4', 's8', 'sound', 'Gulls', 0, 0, 6, -9, 12),
    sound('a5', 's10', 'sound', 'Winch', 2, 1.5, 7, -12, 14),
  ],
  music: [
    {id: 'm1', name: 'Tidewater', start: 0, length: f(41), source: f(140), gain: -9, fadeIn: 24, fadeOut: 84},
    {id: 'm2', name: 'Low Lamp', start: f(53), length: f(35), source: f(96), gain: -10, fadeIn: 72, fadeOut: 72},
  ],
  markers: [
    {id: 'k1', at: f(15), note: 'Storm story starts'},
    {id: 'k2', at: f(47), note: 'Priya picks up the thread'},
    {id: 'k3', at: f(73), note: 'Hold for one more gull'},
  ],
};

interface Lane {
  id: LaneId;
  name: string;
  height: number;
  icon: typeof FilmIcon;
  isAudio: boolean;
}
const LANES: Lane[] = [
  {id: 'titles', name: 'Titles', height: 34, icon: TypeIcon, isAudio: false},
  {id: 'picture', name: 'Picture', height: 64, icon: FilmIcon, isAudio: false},
  {id: 'dialog', name: 'Dialog', height: 44, icon: MicIcon, isAudio: true},
  {id: 'sound', name: 'Sound', height: 38, icon: AudioLinesIcon, isAudio: true},
  {id: 'music', name: 'Music', height: 42, icon: Music2Icon, isAudio: true},
];

// ============= WORKING THE CUT =============

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pad = (n: number) => String(n).padStart(2, '0');
function timecode(frames: number): string {
  const total = Math.max(0, Math.round(frames));
  const s = Math.floor(total / FPS);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, total % FPS].map(pad).join(':');
}
const seconds = (frames: number) => \`\${(frames / FPS).toFixed(1)} s\`;

/** One clip with its place on the reel worked out. */
interface Placed {
  id: string;
  lane: LaneId;
  name: string;
  start: number;
  length: number;
  shot?: Shot;
  pinned?: Pinned;
  cue?: Cue;
}

function placeAll(cut: Cut): Placed[] {
  const out: Placed[] = [];
  let at = 0;
  for (const sh of cut.shots) {
    out.push({id: sh.id, lane: 'picture', name: mediaOf(sh.media).name, start: at, length: sh.length, shot: sh});
    for (const p of cut.pinned) {
      if (p.shot !== sh.id) continue;
      // Pinned clips end with their shot, however far it has been trimmed.
      const length = Math.min(p.length, sh.length - p.offset);
      if (length > 1) out.push({id: p.id, lane: p.lane, name: p.name, start: at + p.offset, length, pinned: p});
    }
    at += sh.length;
  }
  for (const m of cut.music) {
    const length = Math.min(m.length, at - m.start);
    if (length > 1) out.push({id: m.id, lane: 'music', name: m.name, start: m.start, length, cue: m});
  }
  return out;
}
const reelLength = (cut: Cut) => cut.shots.reduce((t, sh) => t + sh.length, 0);
const under = (placed: Placed[], lane: LaneId, frame: number) =>
  placed.find(p => p.lane === lane && frame >= p.start && frame < p.start + p.length);

/** Cuts a shot in two. Anything pinned across the cut is divided with it. */
function splitShot(cut: Cut, id: string, first: number, tag: string): Cut {
  const i = cut.shots.findIndex(sh => sh.id === id);
  const sh = cut.shots[i];
  if (sh == null || first < 2 || first > sh.length - 2) return cut;
  const second: Shot = {...sh, id: tag, from: sh.from + Math.round(first * sh.speed), length: sh.length - first};
  const pinned = cut.pinned.flatMap(p => {
    if (p.shot !== id) return [p];
    if (p.offset >= first) return [{...p, shot: tag, offset: p.offset - first}];
    const over = p.offset + p.length - first;
    if (over < 6) return [p];
    if (p.lane === 'titles') return [{...p, length: first - p.offset}];
    return [
      {...p, length: first - p.offset, fadeOut: 0},
      {...p, id: \`\${p.id}-\${tag}\`, shot: tag, offset: 0, length: over, from: p.from + first - p.offset, fadeIn: 0},
    ];
  });
  const shots = [...cut.shots.slice(0, i), {...sh, length: first}, second, ...cut.shots.slice(i + 1)];
  return {...cut, shots, pinned};
}

function insertAt(cut: Cut, frame: number, fresh: Shot, tag: string): Cut {
  let at = 0;
  for (let i = 0; i < cut.shots.length; i++) {
    const sh = cut.shots[i];
    if (frame <= at + 1) return {...cut, shots: [...cut.shots.slice(0, i), fresh, ...cut.shots.slice(i)]};
    if (frame < at + sh.length - 1) {
      const halves = splitShot(cut, sh.id, frame - at, tag);
      return {...halves, shots: [...halves.shots.slice(0, i + 1), fresh, ...halves.shots.slice(i + 1)]};
    }
    at += sh.length;
  }
  return {...cut, shots: [...cut.shots, fresh]};
}

function removeClip(cut: Cut, id: string): Cut {
  return {
    ...cut,
    shots: cut.shots.filter(sh => sh.id !== id),
    pinned: cut.pinned.filter(p => p.id !== id && p.shot !== id),
    music: cut.music.filter(m => m.id !== id),
  };
}

/** Changes whichever kind of clip carries this id. */
function patchClip(cut: Cut, id: string, change: Partial<Shot> & Partial<Pinned> & Partial<Cue>): Cut {
  const edit = <T extends {id: string}>(list: T[]) =>
    list.map(c => (c.id === id ? ({...c, ...change} as T) : c));
  return {...cut, shots: edit(cut.shots), pinned: edit(cut.pinned), music: edit(cut.music)};
}

/** Drops a pinned clip on whichever shot is under it, if there is room. */
function repin(cut: Cut, p: Pinned, wanted: number): Cut {
  let at = 0;
  for (const sh of cut.shots) {
    if (wanted < at + sh.length || sh === cut.shots[cut.shots.length - 1]) {
      const length = Math.min(p.length, sh.length);
      const offset = clamp(wanted - at, 0, sh.length - length);
      const isTaken = cut.pinned.some(
        o => o.id !== p.id && o.lane === p.lane && o.shot === sh.id && offset < o.offset + o.length && o.offset < offset + length,
      );
      return isTaken ? cut : patchClip(cut, p.id, {shot: sh.id, offset});
    }
    at += sh.length;
  }
  return cut;
}

// ============= SOUND =============

/** Repeatable noise in 0 to 1. */
function noise(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const volume = (db: number) => 10 ** (db / 20);

/** Loudness of a recording at a source frame, 0 to 1. */
function loudness(lane: LaneId, frame: number): number {
  const t = frame / FPS;
  if (lane === 'dialog') {
    const at = t * 2.7;
    const word = Math.floor(at);
    if (noise(word) < 0.15 || noise(Math.floor(t / 1.7) + 4) < 0.1) return 0.03;
    return Math.sin((at - word) * Math.PI) ** 0.6 * (0.42 + noise(word + 9) * 0.5) * (0.7 + noise(frame * 1.7) * 0.3);
  }
  if (lane === 'sound') return clamp(0.5 + 0.34 * Math.sin(t * 1.35) + (noise(frame) - 0.5) * 0.42, 0.06, 1);
  const beat = (t * 1.4) % 1;
  return clamp(0.4 + 0.24 * Math.sin(t / 4.4) + Math.exp(-beat * 5) * 0.32 + (noise(frame) - 0.5) * 0.18, 0.05, 1);
}

function fadeAt(p: Placed, frame: number): number {
  const src = p.pinned ?? p.cue;
  if (src == null) return 1;
  const a = src.fadeIn > 0 ? clamp((frame - p.start) / src.fadeIn, 0, 1) : 1;
  const b = src.fadeOut > 0 ? clamp((p.start + p.length - frame) / src.fadeOut, 0, 1) : 1;
  return Math.min(a, b);
}

function levelAt(placed: Placed[], lane: LaneId, frame: number): number {
  const p = under(placed, lane, frame);
  const src = p?.pinned ?? p?.cue;
  if (p == null || src == null) return 0;
  const from = p.pinned?.from ?? 0;
  return clamp(loudness(lane, from + frame - p.start) * volume(src.gain + (lane === 'dialog' ? 0 : 7)) * fadeAt(p, frame), 0, 1);
}

// ============= STYLES =============

const COLORS = {
  '--ws-brand': 'light-dark(#c2452d, #ff9a76)',
  '--ws-head': 'light-dark(#d9361a, #ff6a4a)',
  '--ws-well': 'light-dark(#e4eaf1, #121518)',
  '--ws-titles': 'light-dark(#dcd8fa, #38326b)',
  '--ws-titles-ink': 'light-dark(#34296f, #ddd8ff)',
  '--ws-dialog': 'light-dark(#c8e6f5, #17435a)',
  '--ws-dialog-ink': 'light-dark(#0b4058, #c0e7fa)',
  '--ws-dialog-wave': 'light-dark(#2a86ae, #58b8e2)',
  '--ws-sound': 'light-dark(#cde9d3, #214a30)',
  '--ws-sound-ink': 'light-dark(#164a27, #c4edcf)',
  '--ws-sound-wave': 'light-dark(#3c9157, #62bd80)',
  '--ws-music': 'light-dark(#f5dfb8, #51401d)',
  '--ws-music-ink': 'light-dark(#583b05, #f6dda9)',
  '--ws-music-wave': 'light-dark(#ae7817, #d5a249)',
  '--ws-select': 'light-dark(#17130f, #ffffff)',
} as CSSProperties;

const SMALL = '@media (max-width: 1179px)';
const NARROW = '@media (max-width: 759px)';
/** A tablet held upright: the picture hugs 16:9 and the lanes take the spare height. */
const TALL = '@media (min-width: 760px) and (max-width: 1179px) and (orientation: portrait)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 14},
  mark: {width: 26, height: 26, flexShrink: 0},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},
  gap: {flex: 1},
  row: {display: 'flex', alignItems: 'center', gap: 4},
  ellipsis: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  grow: {flex: 1, minWidth: 0},

  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateRows: {default: 'minmax(0, 1fr) 340px', [TALL]: 'minmax(0, 1fr) 470px', [NARROW]: 'auto minmax(0, 1fr)'},
  },
  upper: {
    display: 'grid',
    minHeight: 0,
    gridTemplateColumns: {
      default: '274px minmax(0, 1fr) 292px',
      [SMALL]: 'minmax(0, 1fr) 280px',
      [NARROW]: 'minmax(0, 1fr)',
    },
  },
  panel: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, backgroundColor: 'var(--color-background-surface)'},
  panelStart: {borderInlineEndWidth: 1, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-border)'},
  panelEnd: {borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  panelTop: {display: 'flex', flexDirection: 'column', gap: 8, padding: 10, flexShrink: 0},
  panelHead: {display: 'flex', alignItems: 'center', height: 44, flexShrink: 0, paddingInline: 14, fontSize: 14, fontWeight: 600},

  // ---- footage ----
  list: {display: 'flex', flexDirection: 'column', overflowY: 'auto', minHeight: 0, paddingInline: 6, paddingBlockEnd: 10},
  mediaRow: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    paddingInlineEnd: 4,
  },
  mediaOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  mediaButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    padding: 5,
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
    outlineOffset: -2,
  },
  thumb: {position: 'relative', width: 72, height: 41, flexShrink: 0, borderRadius: 5, overflow: 'hidden', backgroundColor: '#0b0d10'},
  uses: {
    position: 'absolute',
    insetInlineEnd: 3,
    insetBlockEnd: 3,
    minWidth: 16,
    paddingInline: 4,
    borderRadius: 4,
    boxSizing: 'border-box',
    backgroundColor: 'rgba(8,9,11,.78)',
    color: '#ffffff',
    fontSize: 11,
    lineHeight: '16px',
    fontWeight: 600,
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
  },
  none: {margin: 0, paddingInline: 10, paddingBlock: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  titleCard: {
    position: 'relative',
    display: 'block',
    width: '100%',
    marginBlockEnd: 8,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    overflow: 'hidden',
    aspectRatio: '16 / 8',
    cursor: 'pointer',
    containerType: 'inline-size',
    backgroundColor: '#0b0d10',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    filter: {default: 'none', ':hover': 'brightness(1.12)'},
  },
  titleShade: {position: 'absolute', inset: 0, backgroundColor: 'rgba(8,10,20,.34)'},

  // ---- viewer ----
  viewer: {
    display: 'grid',
    gridTemplateRows: {default: '44px minmax(0, 1fr) 50px', [NARROW]: 'auto 52px'},
    minWidth: 0,
    minHeight: 0,
    backgroundColor: 'var(--color-background-body)',
  },
  viewerTop: {display: {default: 'flex', [NARROW]: 'none'}, alignItems: 'center', gap: 6, paddingInline: 14, minWidth: 0},
  stage: {
    minWidth: 0,
    minHeight: 0,
    height: {default: 'auto', [NARROW]: '56.25vw'},
    aspectRatio: {default: 'auto', [TALL]: '16 / 9'},
    alignSelf: {default: 'stretch', [TALL]: 'center'},
    marginInline: {default: 14, [NARROW]: 0},
    containerType: 'size',
    display: 'grid',
    placeItems: 'center',
    borderRadius: {default: 10, [NARROW]: 0},
    backgroundColor: '#07080a',
    overflow: 'hidden',
  },
  picture: {position: 'relative', overflow: 'hidden', containerType: 'inline-size', backgroundColor: '#000', width: 'min(100cqw, 177.778cqh)', aspectRatio: '16 / 9'},
  layer: {position: 'absolute', inset: 0},
  warm: {position: 'absolute', inset: 0, mixBlendMode: 'soft-light', pointerEvents: 'none'},
  art: {display: 'block', width: '100%', height: '100%'},
  safe: {position: 'absolute', borderWidth: 1, borderStyle: 'solid', borderColor: 'rgba(255,255,255,.62)', pointerEvents: 'none', boxShadow: '0 0 0 1px rgba(0,0,0,.28)'},
  tag: {
    position: 'absolute',
    insetBlockStart: 10,
    insetInlineStart: 10,
    paddingInline: 8,
    borderRadius: 5,
    backgroundColor: 'rgba(8,9,11,.74)',
    color: '#ffffff',
    fontSize: 12,
    lineHeight: '22px',
    fontWeight: 500,
  },
  empty: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#9aa4ae', fontSize: 13},
  title: {position: 'absolute', color: '#ffffff', fontFamily: 'var(--font-family-heading)', textShadow: '0 .04em .5em rgba(10,8,14,.55)'},
  chapter: {inset: 0, display: 'grid', alignContent: 'center', justifyItems: 'center', textAlign: 'center'},
  lower: {insetInlineStart: '7%', insetBlockEnd: '10%', paddingInlineStart: '1.6cqw', borderInlineStartWidth: '.45cqw', borderInlineStartStyle: 'solid', borderInlineStartColor: '#ff9a76'},
  place: {insetInlineEnd: '7%', insetBlockStart: '9%', textAlign: 'end'},
  big: {fontSize: 'calc(7.6cqw * var(--title-size, 1))', lineHeight: 1.05, fontWeight: 700, letterSpacing: '-0.025em'},
  middle: {fontSize: 'calc(4.1cqw * var(--title-size, 1))', lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.015em'},
  small: {fontSize: 'calc(2.3cqw * var(--title-size, 1))', lineHeight: 1.4, fontWeight: 500, opacity: 0.92},

  transport: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', alignItems: 'center', gap: 12, paddingInline: 14},
  sourceBar: {display: 'grid', gridTemplateColumns: {default: 'auto auto minmax(0, 1fr) auto', [NARROW]: 'auto minmax(0, 1fr) auto'}, alignItems: 'center', gap: 12, paddingInline: 14},
  time: {fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', fontWeight: 500, whiteSpace: 'nowrap'},
  transportEnd: {display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, minWidth: 0},
  speed: {fontSize: 12, lineHeight: '18px', fontWeight: 600, color: 'var(--ws-brand)', fontVariantNumeric: 'tabular-nums'},

  // ---- range ----
  range: {position: 'relative', height: 32, cursor: 'ew-resize', touchAction: 'none', borderRadius: 6, outline: {default: 'none', ':focus-visible': FOCUS}},
  rangeTrack: {position: 'absolute', insetInline: 0, insetBlock: 10, borderRadius: 4, backgroundColor: 'var(--color-border-emphasized)'},
  rangeOn: {position: 'absolute', insetBlock: 6, borderRadius: 4, backgroundColor: 'var(--ws-brand)', opacity: 0.32},
  rangeGrip: {
    position: 'absolute',
    insetBlock: 4,
    width: 8,
    marginInlineStart: -4,
    borderRadius: 3,
    backgroundColor: 'var(--ws-brand)',
    cursor: 'ew-resize',
    touchAction: 'none',
    '::before': {content: '""', position: 'absolute', insetBlock: -6, insetInline: -8},
  },
  rangeHead: {position: 'absolute', insetBlock: 1, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)', pointerEvents: 'none'},

  // ---- inspector ----
  settings: {display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto', minHeight: 0, paddingInline: 14, paddingBlockEnd: 16},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', rowGap: 6, margin: 0, fontVariantNumeric: 'tabular-nums', fontSize: 13, lineHeight: '18px'},
  factKey: {color: 'var(--color-text-secondary)', fontSize: 12},
  factValue: {margin: 0},
  label: {display: 'block', marginBlockEnd: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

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
  tools: {display: 'flex', alignItems: 'center', gap: {default: 6, [NARROW]: 2}, paddingInline: {default: 10, [NARROW]: 6}, minWidth: 0},
  divider: {width: 1, height: 20, marginInline: 4, backgroundColor: 'var(--color-border)', flexShrink: 0},
  zoom: {width: {default: 140, [NARROW]: 84}},
  scroller: {position: 'relative', overflow: 'auto', minHeight: 0, overscrollBehavior: 'contain'},
  canvas: {position: 'relative', minHeight: '100%', minWidth: '100%'},
  ruler: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 4,
    display: 'flex',
    height: 36,
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
  },
  corner: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 3,
    flexShrink: 0,
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  rulerArea: {position: 'relative', flex: 1, cursor: 'ew-resize', touchAction: 'none', outline: {default: 'none', ':focus-visible': FOCUS}, outlineOffset: -2},
  tick: {position: 'absolute', insetBlockEnd: 0, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  tickText: {position: 'absolute', insetBlockStart: 4, paddingInlineStart: 5, fontSize: 11, lineHeight: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  marker: {
    position: 'absolute',
    insetBlockEnd: 0,
    width: 11,
    height: 13,
    marginInlineStart: -5.5,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'var(--ws-brand)',
    clipPath: 'polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%)',
    cursor: 'pointer',
    filter: {default: 'none', ':hover': 'brightness(1.15)', ':focus-visible': 'brightness(1.3)'},
  },
  lanes: {paddingBlock: 5},
  lane: {display: 'flex', position: 'relative', marginBlockEnd: 5},
  laneHead: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 3,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
    boxSizing: 'border-box',
    paddingInlineStart: {default: 14, [NARROW]: 0},
    paddingInlineEnd: {default: 6, [NARROW]: 0},
    justifyContent: {default: 'flex-start', [NARROW]: 'center'},
    backgroundColor: 'var(--color-background-surface)',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 500,
  },
  meter: {display: 'block', position: 'relative', height: 3, marginBlockStart: 3, marginInlineEnd: 8, borderRadius: 2, overflow: 'hidden', backgroundColor: 'var(--color-border-emphasized)'},
  meterFill: {position: 'absolute', inset: 0, transformOrigin: '0 50%', borderRadius: 2},
  laneBody: {position: 'relative', flex: 1, backgroundColor: 'var(--ws-well)'},
  blade: {cursor: 'crosshair'},
  off: {opacity: 0.36},
  clip: {
    position: 'absolute',
    insetBlock: 0,
    boxSizing: 'border-box',
    borderRadius: 6,
    overflow: 'hidden',
    cursor: 'grab',
    touchAction: {default: 'none', '@media (pointer: coarse)': 'pan-x pan-y'},
    userSelect: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    transitionProperty: 'left',
    transitionDuration: {default: '140ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  still: {transitionDuration: '0ms'},
  lifted: {transitionDuration: '0ms', zIndex: 2, boxShadow: 'var(--shadow-high)', cursor: 'grabbing', opacity: 0.94},
  clipBlade: {cursor: 'crosshair'},
  titles: {backgroundColor: 'var(--ws-titles)', color: 'var(--ws-titles-ink)'},
  pictureClip: {backgroundColor: '#15181c', color: '#ffffff'},
  dialog: {backgroundColor: 'var(--ws-dialog)', color: 'var(--ws-dialog-ink)'},
  sound: {backgroundColor: 'var(--ws-sound)', color: 'var(--ws-sound-ink)'},
  music: {backgroundColor: 'var(--ws-music)', color: 'var(--ws-music-ink)'},
  strip: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 0, pointerEvents: 'none'},
  clipName: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: 1,
    maxWidth: '100%',
    boxSizing: 'border-box',
    paddingInline: 8,
    fontSize: 12,
    lineHeight: '17px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  namePicture: {insetBlockStart: 4, insetInlineStart: 4, maxWidth: 'calc(100% - 8px)', borderRadius: 4, paddingInline: 6, backgroundColor: 'rgba(8,9,11,.74)'},
  nameTitle: {insetBlockStart: 'calc(50% - 8.5px)'},
  /** Clears the trim handles on the picked clip. */
  nameHeld: {
    insetInlineStart: {default: 12, '@media (pointer: coarse)': 21},
    maxWidth: {default: 'calc(100% - 24px)', '@media (pointer: coarse)': 'calc(100% - 42px)'},
  },
  fade: {position: 'absolute', insetBlockStart: 0, height: '100%', pointerEvents: 'none'},
  picked: {position: 'absolute', inset: 0, borderRadius: 6, boxShadow: 'inset 0 0 0 2px var(--ws-select), inset 0 0 0 3px var(--ws-well)', pointerEvents: 'none'},
  handle: {
    position: 'absolute',
    insetBlock: 0,
    width: {default: 9, '@media (pointer: coarse)': 18},
    backgroundColor: 'var(--ws-select)',
    cursor: 'ew-resize',
    touchAction: 'none',
    '::after': {content: '""', position: 'absolute', insetBlock: 'calc(50% - 7px)', insetInlineStart: 'calc(50% - 1.5px)', width: 3, borderRadius: 2, backgroundColor: 'var(--ws-well)'},
  },
  handleStart: {insetInlineStart: 0},
  handleEnd: {insetInlineEnd: 0},
  bladeLine: {position: 'absolute', insetBlock: 0, width: 0, borderInlineStartWidth: 1.5, borderInlineStartStyle: 'dashed', borderInlineStartColor: 'var(--ws-select)', pointerEvents: 'none', zIndex: 1},
  playhead: {position: 'absolute', insetBlock: 0, zIndex: 4, width: 2, marginInlineStart: -1, backgroundColor: 'var(--ws-head)', pointerEvents: 'none'},
  playheadTop: {position: 'sticky', insetBlockStart: 1, display: 'block', width: 13, height: 15, marginInlineStart: -5.5, borderRadius: '4px 4px 7px 7px', backgroundColor: 'var(--ws-head)'},
  under: {zIndex: 2},
  sheet: {display: 'flex', flexDirection: 'column', minHeight: 0, paddingBlock: '14px 16px'},
});

const TINT = {titles: s.titles, picture: s.pictureClip, dialog: s.dialog, sound: s.sound, music: s.music};
const WAVE: Partial<Record<LaneId, string>> = {
  dialog: 'var(--ws-dialog-wave)',
  sound: 'var(--ws-sound-wave)',
  music: 'var(--ws-music-wave)',
};
const NAME_STYLE: Partial<Record<LaneId, typeof s.nameTitle | typeof s.namePicture>> = {
  picture: s.namePicture,
  titles: s.nameTitle,
};

// ============= PICTURE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#1b2546" />
      <path d="M10.4 8.6L26 4.4v8z" fill="#ffd792" opacity="0.9" />
      <path d="M8.2 21.5L9 9.6h3l.9 11.9z" fill="#ff9a76" />
      <path d="M8.5 7.2h4v3h-4z" fill="#fff0c9" />
      <path d="M8 7.4l2.5-3 2.5 3z" fill="#ff9a76" />
      <path d="M5 22h11" stroke="#8ba0d8" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** A drawn scene seen through the camera, \`at\` 0 to 1 along its move. */
function Still({media, at = 0}: {media: ArtId; at?: number}) {
  const m = mediaOf(media);
  const [x, y, w] = [0, 1, 2].map(i => m.from[i] + (m.to[i] - m.from[i]) * at);
  return (
    <svg
      viewBox={\`\${x.toFixed(2)} \${y.toFixed(2)} \${w.toFixed(2)} \${((w * 9) / 16).toFixed(2)}\`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <use href={\`#shot-\${media}\`} width="640" height="360" />
    </svg>
  );
}

function TitleText({kind, name, line2}: {kind: TitleStyle; name: string; line2: string}) {
  const isChapter = kind === 'chapter';
  return (
    <span {...stylex.props(s.title, isChapter && s.chapter, kind === 'name' && s.lower, kind === 'place' && s.place)}>
      {isChapter && line2 !== '' && <span {...stylex.props(s.small)}>{line2}</span>}
      <span {...stylex.props(s.ellipsis, isChapter ? s.big : s.middle)}>{name}</span>
      {!isChapter && line2 !== '' && <span {...stylex.props(s.ellipsis, s.small)}>{line2}</span>}
    </span>
  );
}

function Program({placed, frame, hideTitles, hasGuides}: {placed: Placed[]; frame: number; hideTitles: boolean; hasGuides: boolean}) {
  const on = under(placed, 'picture', frame);
  const words = hideTitles ? undefined : under(placed, 'titles', frame);
  const sh = on?.shot;
  const warm = sh?.warmth ?? 0;
  return (
    <div role="img" aria-label={on == null ? 'Black frame' : \`Frame from \${on.name}\`} {...stylex.props(s.picture)}>
      {sh != null && on != null && (
        <div
          {...stylex.props(s.layer)}
          style={{
            opacity: sh.opacity / 100,
            transform: \`translateX(\${sh.x}%) scale(\${sh.scale / 100})\`,
            filter: \`brightness(\${1 + sh.exposure / 100}) saturate(\${sh.saturation / 100})\`,
          }}>
          <Still media={sh.media} at={(frame - on.start) / on.length} />
          {warm !== 0 && (
            <span {...stylex.props(s.warm)} style={{backgroundColor: warm > 0 ? '#ff8a1f' : '#1f7bff', opacity: Math.abs(warm) / 100}} />
          )}
        </div>
      )}
      {sh == null && <span {...stylex.props(s.empty)}>End of reel</span>}
      {words?.pinned != null && (
        <div {...stylex.props(s.layer)} style={{opacity: fadeAt(words, frame)}}>
          <TitleText kind={words.pinned.style ?? 'name'} name={words.pinned.name} line2={words.pinned.line2 ?? ''} />
        </div>
      )}
      {hasGuides && (
        <>
          <span {...stylex.props(s.safe)} style={{inset: '3.5%'}} />
          <span {...stylex.props(s.safe)} style={{inset: '7%'}} />
        </>
      )}
    </div>
  );
}

// ============= TIMELINE PARTS =============

const Filmstrip = memo(function Filmstrip({media, width, height}: {media: ArtId; width: number; height: number}) {
  const cell = Math.round((height * 16) / 9);
  const count = Math.max(1, Math.ceil(width / cell));
  const [x, y, w] = mediaOf(media).from;
  return (
    <svg width={count * cell} height={height} aria-hidden="true" {...stylex.props(s.strip)}>
      {Array.from({length: count}, (_, i) => (
        <g key={i}>
          <svg x={i * cell} width={cell} height={height} viewBox={\`\${x} \${y} \${w} \${(w * 9) / 16}\`} preserveAspectRatio="xMidYMid slice">
            <use href={\`#shot-\${media}\`} width="640" height="360" />
          </svg>
          <path d={\`M\${i * cell} 0v\${height}\`} stroke="#000" strokeOpacity="0.5" />
        </g>
      ))}
    </svg>
  );
});

const Waveform = memo(function Waveform({lane, from, gain, width, height, ppf}: {lane: LaneId; from: number; gain: number; width: number; height: number; ppf: number}) {
  const mid = 17 + (height - 19) / 2;
  const tall = (height - 20) / 2;
  const boost = volume(gain + (lane === 'dialog' ? 0 : 9));
  let d = '';
  for (let x = 2; x < width - 1; x += 3) {
    const h = clamp(loudness(lane, Math.round(from + x / ppf)) * boost, 0.06, 1) * tall;
    d += \`M\${x} \${(mid - h).toFixed(1)}V\${(mid + h).toFixed(1)}\`;
  }
  return (
    <svg width={Math.max(1, width)} height={height} aria-hidden="true" {...stylex.props(s.strip)}>
      <path d={d} stroke={WAVE[lane]} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
});

function Fade({side, width}: {side: 'in' | 'out'; width: number}) {
  if (width < 4) return null;
  const isIn = side === 'in';
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.fade)} style={{width, [isIn ? 'left' : 'right']: 0}}>
      <path d={isIn ? 'M0 100L100 0H0Z' : 'M0 0L100 100V0Z'} fill="#08090b" fillOpacity="0.14" />
      <path d={isIn ? 'M0 100L100 0' : 'M0 0L100 100'} stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

type Grab = 'move' | 'start' | 'end';
interface Drag {
  id: string;
  left: number;
}

interface LaneClipsProps {
  lane: Lane;
  placed: Placed[];
  picked: string | null;
  ppf: number;
  height: number;
  isBlade: boolean;
  isBusy: boolean;
  isOff: boolean;
  drag: Drag | null;
  onGrab: (e: ReactPointerEvent<HTMLElement>, clip: Placed, mode: Grab) => void;
  onBlade: (clip: Placed, clientX: number) => void;
  onPick: (id: string | null) => void;
}

/** One lane of clips. The playhead lives elsewhere so playback skips this. */
const LaneClips = memo(function LaneClips(props: LaneClipsProps) {
  const {lane, placed, picked, ppf, height, isBlade, isBusy, isOff, drag, onGrab, onBlade, onPick} = props;
  const [bladeX, setBladeX] = useState<number | null>(null);
  const carried = drag == null ? undefined : placed.find(p => p.id === drag.id);
  return (
    <div
      onPointerDown={e => {
        if (e.target === e.currentTarget) onPick(null);
      }}
      onPointerMove={e => {
        if (isBlade) setBladeX(e.clientX - e.currentTarget.getBoundingClientRect().left);
      }}
      onPointerLeave={() => setBladeX(null)}
      {...stylex.props(s.laneBody, isBlade && s.blade)}>
      {placed
        .filter(p => p.lane === lane.id)
        .map(p => {
          const width = Math.max(4, p.length * ppf - 1);
          const isPicked = p.id === picked;
          const isCarried = carried?.shot != null && (p.id === carried.id || p.pinned?.shot === carried.id);
          const left = isCarried && drag != null && carried != null ? drag.left + (p.start - carried.start) * ppf : p.start * ppf;
          const src = p.pinned ?? p.cue;
          return (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              aria-pressed={isPicked}
              aria-label={\`\${p.name}, \${lane.name}, starts \${timecode(p.start + REEL_START)}, \${seconds(p.length)}\`}
              onKeyDown={e => {
                if (e.key === 'Enter') onPick(p.id);
              }}
              onPointerDown={e => {
                if (e.button !== 0) return;
                if (isBlade) onBlade(p, e.clientX);
                else onGrab(e, p, 'move');
              }}
              {...stylex.props(s.clip, TINT[lane.id], isBusy && s.still, isBlade && s.clipBlade, isOff && s.off, isCarried && s.lifted)}
              style={{left, width}}>
              {p.shot != null && <Filmstrip media={p.shot.media} width={width} height={height} />}
              {lane.isAudio && src != null && (
                <Waveform lane={lane.id} from={p.pinned?.from ?? 0} gain={src.gain} width={width} height={height} ppf={ppf} />
              )}
              {src != null && lane.id !== 'titles' && (
                <>
                  <Fade side="in" width={src.fadeIn * ppf} />
                  <Fade side="out" width={src.fadeOut * ppf} />
                </>
              )}
              {width > 40 && (
                <span
                  {...stylex.props(s.clipName, NAME_STYLE[lane.id], isPicked && !isBlade && lane.id === 'picture' && s.nameHeld)}
                  style={lane.isAudio && src != null && src.fadeIn * ppf > 6 ? {paddingInlineStart: Math.min(src.fadeIn * ppf * 0.9 + 5, width / 3)} : undefined}>
                  {p.name}
                  {p.shot != null && p.shot.speed !== 1 && \` \${p.shot.speed}\\u00d7\`}
                </span>
              )}
              {isPicked && <span {...stylex.props(s.picked)} />}
              {isPicked && !isBlade && width > 30 && (
                <>
                  <span
                    data-edge="start"
                    onPointerDown={e => {
                      e.stopPropagation();
                      onGrab(e, p, 'start');
                    }}
                    {...stylex.props(s.handle, s.handleStart)}
                  />
                  <span
                    data-edge="end"
                    onPointerDown={e => {
                      e.stopPropagation();
                      onGrab(e, p, 'end');
                    }}
                    {...stylex.props(s.handle, s.handleEnd)}
                  />
                </>
              )}
            </div>
          );
        })}
      {isBlade && bladeX != null && <span {...stylex.props(s.bladeLine)} style={{left: bladeX}} />}
    </div>
  );
});

const Ruler = memo(function Ruler({ppf, width}: {ppf: number; width: number}) {
  const perSecond = ppf * FPS;
  const every = [1, 2, 5, 10, 15, 30].find(n => n * perSecond >= 58) ?? 60;
  const minor = every === 1 ? 0.25 : every / 5;
  return (
    <>
      {Array.from({length: Math.ceil(width / (minor * perSecond))}, (_, i) => (
        <span key={i}>
          <span {...stylex.props(s.tick)} style={{left: i * minor * perSecond, height: i % (every === 1 ? 4 : 5) === 0 ? 34 : 5}} />
          {i % (every === 1 ? 4 : 5) === 0 && (
            <span {...stylex.props(s.tickText)} style={{left: i * minor * perSecond}}>
              {Math.floor((i * minor) / 60)}:{pad(Math.round(i * minor) % 60)}
            </span>
          )}
        </span>
      ))}
    </>
  );
});

// ============= PANELS =============

function MediaPanel({cut, open, onOpen, onAdd, onTitle}: {
  cut: Cut;
  open: ArtId | null;
  onOpen: (id: ArtId) => void;
  onAdd: (id: ArtId) => void;
  onTitle: (kind: TitleStyle) => void;
}) {
  const [tab, setTab] = useState('footage');
  const [query, setQuery] = useState('');
  const found = MEDIA.filter(m => \`\${m.name} \${m.about}\`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <div {...stylex.props(s.panelTop)}>
        <SegmentedControl label="What to add" size="sm" layout="fill" value={tab} onChange={setTab}>
          <SegmentedControlItem value="footage" label="Footage" />
          <SegmentedControlItem value="titles" label="Titles" />
        </SegmentedControl>
        {tab === 'footage' && (
          <TextInput label="Search footage" isLabelHidden size="sm" placeholder="Search footage" startIcon={SearchIcon} hasClear value={query} onChange={v => setQuery(v)} />
        )}
      </div>
      {tab === 'footage' ? (
        <div {...stylex.props(s.list)}>
          {found.length === 0 && <p {...stylex.props(s.none)}>No footage matches “{query.trim()}”.</p>}
          {found.map(m => {
            const uses = cut.shots.filter(sh => sh.media === m.id).length;
            return (
              <div key={m.id} {...stylex.props(s.mediaRow, open === m.id && s.mediaOn)}>
                <button type="button" aria-label={\`Open \${m.name}\`} aria-pressed={open === m.id} onClick={() => onOpen(m.id)} {...stylex.props(s.mediaButton)}>
                  <span {...stylex.props(s.thumb)}>
                    <Still media={m.id} />
                    {uses > 1 && <span {...stylex.props(s.uses)}>{uses}×</span>}
                  </span>
                  <span {...stylex.props(s.grow)}>
                    <span {...stylex.props(s.ellipsis)}>{m.name}</span>
                    <span {...stylex.props(s.quiet, s.ellipsis)}>{Math.floor(m.seconds / 60)}:{pad(m.seconds % 60)}</span>
                  </span>
                </button>
                <IconButton label={\`Insert \${m.name} at playhead\`} tooltip="Insert 5 seconds at playhead" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" color="secondary" />} onClick={() => onAdd(m.id)} />
              </div>
            );
          })}
        </div>
      ) : (
        <div {...stylex.props(s.list)} style={{paddingInline: 10}}>
          {TITLE_KINDS.map(k => (
            <button key={k.kind} type="button" aria-label={\`Add \${k.label} at playhead\`} onClick={() => onTitle(k.kind)} {...stylex.props(s.titleCard)} style={{'--title-size': k.kind === 'chapter' ? 1.5 : 2.1} as CSSProperties}>
              <Still media={k.behind} />
              <span {...stylex.props(s.titleShade)} />
              <TitleText kind={k.kind} name={k.label} line2={k.line2} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

const TITLE_KINDS: Array<{kind: TitleStyle; label: string; line2: string; behind: ArtId}> = [
  {kind: 'name', label: 'Name', line2: 'What they do', behind: 'fog'},
  {kind: 'chapter', label: 'Chapter', line2: 'Part three', behind: 'lighthouse'},
  {kind: 'place', label: 'Place', line2: 'Where this is', behind: 'aerial'},
];

const signed = (v: number) => \`\${v > 0 ? '+' : v < 0 ? '\\u2212' : ''}\${Math.abs(v)}\`;

function Inspector({clip, onChange, onSpeed}: {
  clip: Placed;
  onChange: (change: Partial<Shot> & Partial<Pinned> & Partial<Cue>) => void;
  onSpeed: (speed: number) => void;
}) {
  const [tab, setTab] = useState('frame');
  const sh = clip.shot;
  const src = clip.pinned ?? clip.cue;
  const longest = Math.min(FPS * 5, Math.floor(clip.length / 2));
  const slider = (label: string, value: number, min: number, max: number, show: (v: number) => string, key: string) => (
    <Slider key={key} label={label} min={min} max={max} value={clamp(value, min, max)} valueDisplay="text" formatValue={show} onChange={(v: number) => onChange({[key]: v})} />
  );
  return (
    <div {...stylex.props(s.settings)}>
      <dl {...stylex.props(s.facts)}>
        <div>
          <dt {...stylex.props(s.factKey)}>Starts</dt>
          <dd {...stylex.props(s.factValue)}>{timecode(clip.start + REEL_START)}</dd>
        </div>
        <div>
          <dt {...stylex.props(s.factKey)}>Length</dt>
          <dd {...stylex.props(s.factValue)}>{seconds(clip.length)}</dd>
        </div>
      </dl>
      {sh != null && (
        <>
          <SegmentedControl label="Shot settings" size="sm" layout="fill" value={tab} onChange={setTab}>
            <SegmentedControlItem value="frame" label="Frame" />
            <SegmentedControlItem value="color" label="Color" />
          </SegmentedControl>
          {tab === 'frame' ? (
            <>
              <div>
                <span {...stylex.props(s.label)}>Speed</span>
                <SegmentedControl label="Speed" size="sm" layout="fill" value={String(sh.speed)} onChange={v => onSpeed(Number(v))}>
                  {['0.5', '1', '1.5', '2'].map(v => (
                    <SegmentedControlItem key={v} value={v} label={\`\${v}\\u00d7\`} />
                  ))}
                </SegmentedControl>
              </div>
              {slider('Scale', sh.scale, 100, 200, v => \`\${v}%\`, 'scale')}
              {slider('Position', sh.x, -30, 30, signed, 'x')}
              {slider('Opacity', sh.opacity, 0, 100, v => \`\${v}%\`, 'opacity')}
            </>
          ) : (
            <>
              {slider('Exposure', sh.exposure, -50, 50, signed, 'exposure')}
              {slider('Warmth', sh.warmth, -60, 60, signed, 'warmth')}
              {slider('Saturation', sh.saturation, 0, 200, v => \`\${v}%\`, 'saturation')}
              <Button
                label="Reset color"
                size="sm"
                variant="secondary"
                isDisabled={sh.exposure === 0 && sh.warmth === 0 && sh.saturation === 100}
                onClick={() => onChange({exposure: 0, warmth: 0, saturation: 100})}
              />
            </>
          )}
        </>
      )}
      {clip.pinned?.lane === 'titles' && (
        <>
          <TextInput label="Title" value={clip.pinned.name} onChange={v => onChange({name: v})} />
          <TextInput label="Second line" value={clip.pinned.line2 ?? ''} onChange={v => onChange({line2: v})} />
          <div>
            <span {...stylex.props(s.label)}>Style</span>
            <SegmentedControl label="Style" size="sm" layout="fill" value={clip.pinned.style ?? 'name'} onChange={v => onChange({style: v as TitleStyle})}>
              {TITLE_KINDS.map(k => (
                <SegmentedControlItem key={k.kind} value={k.kind} label={k.label} />
              ))}
            </SegmentedControl>
          </div>
        </>
      )}
      {src != null && clip.lane !== 'titles' && slider('Volume', src.gain, -30, 12, v => \`\${signed(v)} dB\`, 'gain')}
      {src != null && (
        <>
          {slider('Fade in', src.fadeIn, 0, longest, seconds, 'fadeIn')}
          {slider('Fade out', src.fadeOut, 0, longest, seconds, 'fadeOut')}
        </>
      )}
    </div>
  );
}

/** Scrubs one clip and sets the part worth keeping. */
function RangeBar({length, frame, range, onSeek, onRange}: {
  length: number;
  frame: number;
  range: [number, number];
  onSeek: (at: number) => void;
  onRange: (range: [number, number]) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const at = (clientX: number) => {
    const r = bar.current?.getBoundingClientRect();
    return r == null ? 0 : Math.round(clamp((clientX - r.left) / r.width, 0, 1) * length);
  };
  const drag = (use: (at: number) => void) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.buttons === 1 || e.type === 'pointerdown') {
      e.stopPropagation();
      if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
      use(at(e.clientX));
    }
  };
  const seek = drag(onSeek);
  const setIn = drag(v => {
    onRange([Math.min(v, range[1] - 12), range[1]]);
    onSeek(Math.min(v, range[1] - 12));
  });
  const setOut = drag(v => {
    onRange([range[0], Math.max(v, range[0] + 12)]);
    onSeek(Math.max(v, range[0] + 12));
  });
  const pct = (v: number) => \`\${(v / length) * 100}%\`;
  return (
    <div
      ref={bar}
      role="slider"
      tabIndex={0}
      aria-label="Clip position"
      aria-valuemin={0}
      aria-valuemax={length}
      aria-valuenow={frame}
      aria-valuetext={timecode(frame)}
      onPointerDown={seek}
      onPointerMove={seek}
      {...stylex.props(s.range)}>
      <span {...stylex.props(s.rangeTrack)} />
      <span {...stylex.props(s.rangeOn)} style={{left: pct(range[0]), right: \`calc(100% - \${pct(range[1])})\`}} />
      <span data-in="" onPointerDown={setIn} onPointerMove={setIn} {...stylex.props(s.rangeGrip)} style={{left: pct(range[0])}} />
      <span data-out="" onPointerDown={setOut} onPointerMove={setOut} {...stylex.props(s.rangeGrip)} style={{left: pct(range[1])}} />
      <span {...stylex.props(s.rangeHead)} style={{left: pct(frame)}} />
    </div>
  );
}

// ============= PAGE =============

interface History {
  past: Cut[];
  now: Cut;
  future: Cut[];
  /** Edits sharing a key fold into one undo step, such as a slider drag. */
  key: string | null;
}

const NO_LANES: Record<LaneId, boolean> = {titles: false, picture: false, dialog: false, sound: false, music: false};
const SNAP_PX = 7;

export default function VideoEditorWorkspacePage() {
  const [history, setHistory] = useState<History>({past: [], now: FIRST_CUT, future: [], key: null});
  const [picked, setPicked] = useState<string | null>('s3');
  const [frame, setFrame] = useState(f(18.5));
  const [rate, setRate] = useState(0);
  const [tool, setTool] = useState<'select' | 'blade'>('select');
  const [isSnapping, setIsSnapping] = useState(true);
  const [hasGuides, setHasGuides] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [off, setOff] = useState(NO_LANES);
  const [solo, setSolo] = useState<LaneId | null>(null);
  const [viewing, setViewing] = useState<'reel' | 'clip'>('reel');
  const [source, setSource] = useState<{media: ArtId; at: number; range: [number, number]}>({media: 'traps', at: f(4), range: [f(4), f(10)]});
  const [drag, setDrag] = useState<Drag | null>(null);
  const [isTrimming, setIsTrimming] = useState(false);
  const [sheet, setSheet] = useState<'clip' | 'media' | null>(null);
  const [room, setRoom] = useState(1000);
  const scroller = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isSmall = useMediaQuery('(max-width: 1179px)');
  const isTall = useMediaQuery('(min-width: 760px) and (max-width: 1179px) and (orientation: portrait)');
  const toast = useToast();

  const cut = history.now;
  const placed = useMemo(() => placeAll(cut), [cut]);
  const end = reelLength(cut);
  const chosen = placed.find(p => p.id === picked);
  const head = isPhone ? 44 : 148;
  // The scale holds still while a clip is being dragged, so edges stay under the pointer.
  const span = useRef(end);
  if (drag == null && !isTrimming) span.current = end;
  const fit = (room - head) / (span.current + FPS * 4);
  const ppf = Math.max(fit, isPhone ? 12 / FPS : 0) * 2 ** (zoom / 30);
  const width = Math.max(room - head, (end + FPS * 4) * ppf);

  const live = useRef({cut, placed, ppf, frame, end});
  live.current = {cut, placed, ppf, frame, end};

  const commit = useCallback((next: Cut, key: string | null = null) => {
    setHistory(h => {
      if (next === h.now) return h;
      const isSame = key != null && key === h.key;
      return {past: isSame ? h.past : [...h.past.slice(-80), h.now], now: next, future: [], key};
    });
  }, []);
  const undo = () =>
    setHistory(h => {
      const last = h.past[h.past.length - 1];
      return last == null ? h : {past: h.past.slice(0, -1), now: last, future: [h.now, ...h.future], key: null};
    });
  const redo = () =>
    setHistory(h => (h.future[0] == null ? h : {past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), key: null}));
  const tag = () => \`n\${nextId.current++}\`;

  const seek = useCallback((at: number) => {
    setRate(0);
    setViewing('reel');
    setFrame(clamp(Math.round(at), 0, live.current.end));
  }, []);
  const xToFrame = (clientX: number) => {
    const el = scroller.current;
    return el == null ? 0 : Math.max(0, Math.round((clientX - el.getBoundingClientRect().left + el.scrollLeft - head) / ppf));
  };
  const scrub = (clientX: number) => {
    const at = xToFrame(clientX);
    const edges = [...placed.filter(p => p.lane === 'picture').map(p => p.start), end, ...cut.markers.map(m => m.at)];
    const near = edges.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a), Infinity);
    seek(isSnapping && Math.abs(near - at) * ppf <= SNAP_PX ? near : at);
  };

  // ---- editing ----
  const grab = useCallback(
    (e: ReactPointerEvent<HTMLElement>, clip: Placed, mode: Grab) => {
      setPicked(clip.id);
      if (mode === 'move' && e.pointerType === 'touch') return;
      const x0 = e.clientX;
      const key = \`drag-\${nextId.current++}\`;
      const base = live.current.cut;
      const scale = live.current.ppf;
      let hasMoved = false;
      const others = base.shots.filter(sh => sh.id !== clip.id);
      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - x0;
        if (!hasMoved && Math.abs(dx) < 4) return;
        hasMoved = true;
        const by = Math.round(dx / scale);
        const {shot: sh, pinned: pin, cue} = clip;
        if (mode === 'move') {
          if (sh != null) {
            setDrag({id: clip.id, left: clip.start * scale + dx});
            const middle = clip.start + by + clip.length / 2;
            let at = 0;
            const index = others.findIndex(o => {
              const isBefore = middle < at + o.length / 2 + (at >= clip.start ? clip.length / 2 : 0);
              at += o.length;
              return isBefore;
            });
            const slot = index === -1 ? others.length : index;
            commit({...base, shots: [...others.slice(0, slot), sh, ...others.slice(slot)]}, key);
          } else if (pin != null) {
            commit(repin(live.current.cut, {...pin, length: clip.length}, clip.start + by), key);
          } else if (cue != null) {
            const i = base.music.findIndex(m => m.id === cue.id);
            const lowest = i > 0 ? base.music[i - 1].start + base.music[i - 1].length : 0;
            const highest = (base.music[i + 1]?.start ?? live.current.end) - clip.length;
            commit(patchClip(base, cue.id, {start: clamp(cue.start + by, lowest, Math.max(lowest, highest))}), key);
          }
          return;
        }
        setIsTrimming(true);
        const isStart = mode === 'start';
        if (sh != null) {
          const total = f(mediaOf(sh.media).seconds);
          if (isStart) {
            const delta = clamp(by, -Math.floor(sh.from / sh.speed), sh.length - 12);
            const pinned = base.pinned.map(p => (p.shot === sh.id ? {...p, offset: Math.max(0, p.offset - Math.max(0, delta))} : p));
            commit(patchClip({...base, pinned}, sh.id, {from: sh.from + Math.round(delta * sh.speed), length: sh.length - delta}), key);
          } else {
            commit(patchClip(base, sh.id, {length: clamp(sh.length + by, 12, Math.floor((total - sh.from) / sh.speed))}), key);
          }
        } else if (pin != null) {
          const on = live.current.placed.find(p => p.id === pin.shot);
          const mates = base.pinned.filter(p => p.shot === pin.shot && p.lane === pin.lane && p.id !== pin.id);
          if (isStart) {
            const wall = Math.max(0, ...mates.filter(p => p.offset < pin.offset).map(p => p.offset + p.length));
            const delta = clamp(by, Math.max(wall - pin.offset, pin.lane === 'titles' ? -1e6 : -pin.from), clip.length - 12);
            commit(patchClip(base, pin.id, {offset: pin.offset + delta, length: clip.length - delta, from: Math.max(0, pin.from + delta)}), key);
          } else {
            const wall = Math.min(on?.length ?? 0, ...mates.filter(p => p.offset > pin.offset).map(p => p.offset));
            commit(patchClip(base, pin.id, {length: clamp(clip.length + by, 12, wall - pin.offset)}), key);
          }
        } else if (cue != null) {
          const i = base.music.findIndex(m => m.id === cue.id);
          if (isStart) {
            const lowest = i > 0 ? base.music[i - 1].start + base.music[i - 1].length : 0;
            const delta = clamp(by, lowest - cue.start, clip.length - 24);
            commit(patchClip(base, cue.id, {start: cue.start + delta, length: clip.length - delta}), key);
          } else {
            const highest = (base.music[i + 1]?.start ?? live.current.end) - cue.start;
            commit(patchClip(base, cue.id, {length: clamp(clip.length + by, 24, Math.min(highest, cue.source))}), key);
          }
        }
      };
      const finish = () => {
        setDrag(null);
        setIsTrimming(false);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [commit],
  );

  const splitAt = (clip: Placed | undefined, at: number) => {
    if (clip == null) return;
    const id = tag();
    const first = at - clip.start;
    if (clip.shot != null) commit(splitShot(cut, clip.id, first, id));
    else if (first > 2 && first < clip.length - 2) {
      if (clip.pinned != null) {
        const p = clip.pinned;
        commit({
          ...cut,
          pinned: cut.pinned.flatMap(o =>
            o.id === p.id
              ? [{...p, length: first, fadeOut: 0}, {...p, id, offset: p.offset + first, from: p.from + first, length: clip.length - first, fadeIn: 0}]
              : [o],
          ),
        });
      } else if (clip.cue != null) {
        const c = clip.cue;
        commit({
          ...cut,
          music: cut.music.flatMap(o =>
            o.id === c.id ? [{...c, length: first, fadeOut: 0}, {...c, id, start: c.start + first, length: clip.length - first, fadeIn: 0}] : [o],
          ),
        });
      }
    }
    setPicked(id);
  };
  const cutters = useRef({splitAt, xToFrame});
  cutters.current = {splitAt, xToFrame};
  const blade = useCallback((clip: Placed, clientX: number) => cutters.current.splitAt(clip, cutters.current.xToFrame(clientX)), []);
  const splitHere = () => {
    const isOver = chosen != null && frame > chosen.start && frame < chosen.start + chosen.length;
    splitAt(isOver ? chosen : under(placed, 'picture', frame), frame);
  };
  const isLastShot = chosen?.shot != null && cut.shots.length === 1;
  const remove = () => {
    if (chosen == null || isLastShot) return;
    commit(removeClip(cut, chosen.id));
    setPicked(null);
    setSheet(null);
    setFrame(at => Math.min(at, chosen.shot != null ? end - chosen.length : end));
  };
  const insert = (media: ArtId, from: number, length: number) => {
    const id = tag();
    const next = insertAt(cut, frame, {...LOOK, id, media, from, length}, tag());
    commit(next);
    setPicked(id);
    setViewing('reel');
    setFrame(placeAll(next).find(p => p.id === id)?.start ?? frame);
    setSheet(null);
    toast({body: \`\${mediaOf(media).name} added, \${seconds(length)}\`, uniqueID: 'insert'});
  };
  const addTitle = (kind: TitleStyle) => {
    const on = under(placed, 'picture', Math.min(frame, end - 1));
    if (on == null) return;
    const isBusy = under(placed, 'titles', frame) != null;
    const next = placed.filter(p => p.lane === 'titles' && p.start > frame).map(p => p.start);
    const length = Math.min(f(4), on.start + on.length - frame, ...next.map(n => n - frame));
    if (isBusy || length < 12) {
      toast({body: isBusy ? 'There is already a title here. Move the playhead first.' : 'Not enough room for a title here.', uniqueID: 'title'});
      return;
    }
    const id = tag();
    const words = {name: ['New name', 'What they do'], chapter: ['New chapter', 'Part three'], place: ['New place', 'Where this is']}[kind];
    commit({...cut, pinned: [...cut.pinned, {id, shot: on.id, lane: 'titles', style: kind, name: words[0], line2: words[1], offset: frame - on.start, length, from: 0, gain: 0, fadeIn: 0, fadeOut: 8}]});
    setPicked(id);
    setViewing('reel');
    setSheet(isPhone ? 'clip' : null);
  };
  const addMarker = () => {
    const here = cut.markers.find(m => Math.abs(m.at - frame) < 4);
    if (here != null) commit({...cut, markers: cut.markers.filter(m => m !== here)});
    else commit({...cut, markers: [...cut.markers, {id: tag(), at: frame, note: \`Marker at \${timecode(frame + REEL_START)}\`}]});
  };
  const setSpeed = (speed: number) => {
    if (chosen?.shot == null) return;
    commit(patchClip(cut, chosen.id, {speed, length: Math.max(12, Math.round((chosen.shot.length * chosen.shot.speed) / speed))}));
  };
  const openClip = (media: ArtId) => {
    const total = f(mediaOf(media).seconds);
    const from = Math.round(total * 0.2);
    setSource({media, at: from, range: [from, Math.min(total, from + f(6))]});
    setRate(0);
    setViewing('clip');
    setSheet(null);
  };

  // ---- playback ----
  const isPlaying = rate !== 0;
  const isReel = viewing === 'reel';
  const sourceLength = f(mediaOf(source.media).seconds);
  const togglePlay = () => {
    if (!isPlaying && isReel && frame >= end) setFrame(0);
    setRate(isPlaying ? 0 : 1);
  };
  useEffect(() => {
    if (rate === 0) return;
    let raf = 0;
    let last: number | null = null;
    let carry = 0;
    const limit = isReel ? end : sourceLength;
    const tick = (now: number) => {
      if (last != null) carry += ((now - last) / 1000) * FPS * rate;
      last = now;
      const whole = Math.trunc(carry);
      carry -= whole;
      if (whole !== 0) {
        if (isReel) setFrame(at => clamp(at + whole, 0, limit));
        else setSource(o => ({...o, at: clamp(o.at + whole, 0, limit)}));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rate, isReel, end, sourceLength]);
  const position = isReel ? frame : source.at;
  const limit = isReel ? end : sourceLength;
  useEffect(() => {
    if ((rate > 0 && position >= limit) || (rate < 0 && position <= 0)) setRate(0);
  }, [rate, position, limit]);
  const step = (by: number) => {
    if (isReel) seek(frame + by);
    else {
      setRate(0);
      setSource(o => ({...o, at: clamp(o.at + by, 0, sourceLength)}));
    }
  };
  const setPoint = (side: 'in' | 'out') =>
    setSource(o => ({
      ...o,
      range: side === 'in' ? [Math.min(o.at, sourceLength - 12), Math.max(o.range[1], Math.min(o.at + 12, sourceLength))] : [Math.min(o.range[0], Math.max(0, o.at - 12)), Math.max(o.at, 12)],
    }));

  // ---- view ----
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el == null) return;
    const watch = new ResizeObserver(() => setRoom(el.clientWidth));
    watch.observe(el);
    setRoom(el.clientWidth);
    return () => watch.disconnect();
  }, []);
  const lastZoom = useRef(zoom);
  useLayoutEffect(() => {
    // Zoom keeps the playhead where it is on screen.
    const el = scroller.current;
    if (el == null || lastZoom.current === zoom) return;
    const before = ppf / 2 ** ((zoom - lastZoom.current) / 30);
    el.scrollLeft += live.current.frame * (ppf - before);
    lastZoom.current = zoom;
  }, [zoom, ppf]);
  useEffect(() => {
    const el = scroller.current;
    if (el == null) return;
    const x = frame * ppf;
    const view = el.clientWidth - head;
    if (x < el.scrollLeft || x > el.scrollLeft + view - 24) el.scrollLeft = Math.max(0, x - view * 0.35);
  }, [frame, ppf, head]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, [role="menu"], [role="radiogroup"], dialog')) return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (key === 'arrowleft' || key === 'arrowright') {
        e.preventDefault();
        step((key === 'arrowleft' ? -1 : 1) * (e.shiftKey ? FPS : 1));
      }
      if (key === 'j') setRate(r => (r < 0 ? Math.max(-4, r * 2) : -1));
      if (key === 'k') setRate(0);
      if (key === 'l') setRate(r => (r > 0 ? Math.min(4, r * 2) : 1));
      if (key === 'v') setTool('select');
      if (key === 'b') setTool('blade');
      if (key === 'n') setIsSnapping(v => !v);
      if (key === 's') splitHere();
      if (key === 'm') addMarker();
      if (key === 'i' && !isReel) setPoint('in');
      if (key === 'o' && !isReel) setPoint('out');
      if (key === 'delete' || key === 'backspace') remove();
      if (key === ' ' && el.closest('button') == null) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isLaneOff = (lane: Lane) => off[lane.id] || (solo != null && lane.isAudio && lane.id !== solo);
  const media = <MediaPanel cut={cut} open={isReel ? null : source.media} onOpen={openClip} onAdd={id => insert(id, f(2), f(5))} onTitle={addTitle} />;
  const inspector = chosen != null && (
    <Inspector
      clip={chosen}
      onChange={change => commit(patchClip(cut, chosen.id, change), \`\${chosen.id}:\${Object.keys(change).join()}\`)}
      onSpeed={setSpeed}
    />
  );
  const shuttle = (
    <div {...stylex.props(s.row)}>
      <IconButton label="Back one frame" tooltip="Back one frame" variant="ghost" icon={<Icon icon={StepBackIcon} size="sm" />} onClick={() => step(-1)} />
      <IconButton label={isPlaying ? 'Pause' : 'Play'} variant="secondary" icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />} onClick={togglePlay} />
      <IconButton label="Forward one frame" tooltip="Forward one frame" variant="ghost" icon={<Icon icon={StepForwardIcon} size="sm" />} onClick={() => step(1)} />
    </div>
  );

  return (
    <Layout
      height="fill"
      style={{...COLORS, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              Harbor Light
            </Heading>
            <span {...stylex.props(s.quiet, s.wide)}>Reel 2, cut 7</span>
            <span {...stylex.props(s.gap)} />
            <div {...stylex.props(s.row)}>
              <IconButton label="Undo" tooltip="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={history.past.length === 0} onClick={undo} />
              <IconButton label="Redo" tooltip="Redo" variant="ghost" icon={<Icon icon={Redo2Icon} size="sm" />} isDisabled={history.future.length === 0} onClick={redo} />
            </div>
            <Button label="Export" variant="primary" onClick={() => toast({body: \`Exporting reel 2, \${seconds(end)} in \${cut.shots.length} shots\`, uniqueID: 'export'})} />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.frame)}>
            <div {...stylex.props(s.upper)}>
              {!isSmall && (
                <section aria-label="Footage and titles" {...stylex.props(s.panel, s.panelStart)}>
                  {media}
                </section>
              )}
              <section aria-label="Viewer" {...stylex.props(s.viewer)}>
                {!isPhone && (
                  <div {...stylex.props(s.viewerTop)}>
                    <SegmentedControl label="Viewer" size="sm" value={viewing} onChange={v => { setRate(0); setViewing(v as 'reel' | 'clip'); }}>
                      <SegmentedControlItem value="reel" label="Reel" />
                      <SegmentedControlItem value="clip" label="Clip" />
                    </SegmentedControl>
                    <span {...stylex.props(s.quiet, s.ellipsis)} style={{paddingInlineStart: 6}}>
                      {isReel ? '1920 × 1080, 24 fps' : mediaOf(source.media).name}
                    </span>
                    <span {...stylex.props(s.gap)} />
                    {isReel && (
                      <ToggleButton label="Safe areas" size="sm" isPressed={hasGuides} onPressedChange={setHasGuides} icon={<Icon icon={FrameIcon} size="sm" />} />
                    )}
                  </div>
                )}
                <div {...stylex.props(s.stage)}>
                  {isReel ? (
                    <Program placed={placed} frame={frame} hideTitles={off.titles} hasGuides={hasGuides} />
                  ) : (
                    <div role="img" aria-label={\`Frame from \${mediaOf(source.media).name}\`} {...stylex.props(s.picture)}>
                      <Still media={source.media} at={source.at / sourceLength} />
                      {isPhone && <span {...stylex.props(s.tag)}>{mediaOf(source.media).name}</span>}
                    </div>
                  )}
                </div>
                {isReel ? (
                  <div {...stylex.props(s.transport)}>
                    <span {...stylex.props(s.time)}>{timecode(frame + REEL_START)}</span>
                    {shuttle}
                    <span {...stylex.props(s.transportEnd)}>
                      {Math.abs(rate) > 1 || rate < 0 ? <span {...stylex.props(s.speed)}>{signed(rate)}×</span> : null}
                      <span {...stylex.props(s.time, s.quiet)}>{isPhone ? seconds(end) : timecode(end + REEL_START)}</span>
                    </span>
                  </div>
                ) : (
                  <div {...stylex.props(s.sourceBar)}>
                    {!isPhone && <span {...stylex.props(s.time)}>{timecode(source.at).slice(3)}</span>}
                    {isPhone ? (
                      <IconButton label={isPlaying ? 'Pause' : 'Play'} variant="secondary" icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />} onClick={togglePlay} />
                    ) : (
                      shuttle
                    )}
                    <RangeBar length={sourceLength} frame={source.at} range={source.range} onSeek={at => { setRate(0); setSource(o => ({...o, at})); }} onRange={range => setSource(o => ({...o, range}))} />
                    <Button label={\`Insert \${seconds(source.range[1] - source.range[0])}\`} variant="secondary" onClick={() => insert(source.media, source.range[0], source.range[1] - source.range[0])} />
                  </div>
                )}
              </section>
              {!isPhone && (
                <section aria-label="Inspector" {...stylex.props(s.panel, s.panelEnd)}>
                  <div {...stylex.props(s.panelHead)}>
                    <span {...stylex.props(s.ellipsis)}>{chosen?.name ?? 'Nothing selected'}</span>
                  </div>
                  {inspector || <p {...stylex.props(s.none)} style={{paddingInline: 14, paddingBlock: 0}}>Select a clip in the timeline to change it.</p>}
                </section>
              )}
            </div>

            <section aria-label="Timeline" {...stylex.props(s.timeline)}>
              <div {...stylex.props(s.tools)}>
                <ToggleButton label="Select" tooltip="Select and move (V)" size="sm" isIconOnly isPressed={tool === 'select'} onPressedChange={() => setTool('select')} icon={<Icon icon={MousePointer2Icon} size="sm" />} />
                <ToggleButton label="Blade" tooltip="Cut where you click (B)" size="sm" isIconOnly isPressed={tool === 'blade'} onPressedChange={() => setTool(tool === 'blade' ? 'select' : 'blade')} icon={<Icon icon={ScissorsIcon} size="sm" />} />
                <ToggleButton label="Snap" tooltip="Snap the playhead to cuts (N)" size="sm" isIconOnly isPressed={isSnapping} onPressedChange={setIsSnapping} icon={<Icon icon={MagnetIcon} size="sm" />} />
                <span {...stylex.props(s.divider)} />
                {!isPhone && <Button label="Split at playhead" size="sm" variant="ghost" onClick={splitHere} />}
                <IconButton label="Marker" tooltip="Add or remove a marker (M)" size="sm" variant="ghost" icon={<Icon icon={BookmarkPlusIcon} size="sm" />} onClick={addMarker} />
                <IconButton label="Delete clip" tooltip="Delete and close up" size="sm" variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" />} isDisabled={chosen == null || isLastShot} onClick={remove} />
                {isPhone && <IconButton label="Clip settings" size="sm" variant="ghost" icon={<Icon icon={SlidersHorizontalIcon} size="sm" />} isDisabled={chosen == null} onClick={() => setSheet('clip')} />}
                {isSmall && <IconButton label="Add footage or a title" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setSheet('media')} />}
                <span {...stylex.props(s.gap)} />
                <Icon icon={ZoomInIcon} size="sm" color="secondary" />
                <div {...stylex.props(s.zoom)}>
                  <Slider label="Zoom" isLabelHidden value={zoom} valueDisplay="none" formatValue={(v: number) => \`\${(2 ** (v / 30)).toFixed(1)}×\`} onChange={(v: number) => setZoom(v)} />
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
                      aria-valuetext={timecode(frame + REEL_START)}
                      onPointerDown={e => {
                        if (e.target instanceof Element && e.target.closest('[data-marker]')) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        scrub(e.clientX);
                      }}
                      onPointerMove={e => {
                        if (e.buttons === 1 && e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e.clientX);
                      }}
                      {...stylex.props(s.rulerArea)}>
                      <Ruler ppf={ppf} width={width} />
                      {cut.markers.map(m => (
                        <button key={m.id} type="button" data-marker="" title={m.note} aria-label={\`Go to marker: \${m.note}\`} onClick={() => seek(m.at)} {...stylex.props(s.marker)} style={{left: m.at * ppf}} />
                      ))}
                    </div>
                  </div>
                  <div {...stylex.props(s.lanes)}>
                    {LANES.map(lane => {
                      const height = Math.round(lane.height * (isPhone ? 1.8 : isTall ? 1.5 : 1));
                      const isOff = isLaneOff(lane);
                      const OnIcon = lane.isAudio ? Volume2Icon : EyeIcon;
                      const OffIcon = lane.isAudio ? VolumeXIcon : EyeOffIcon;
                      const verb = lane.isAudio ? (off[lane.id] ? 'Unmute' : 'Mute') : off[lane.id] ? 'Show' : 'Hide';
                      const toggle = () => setOff(o => ({...o, [lane.id]: !o[lane.id]}));
                      return (
                        <div key={lane.id} role="group" aria-label={lane.name} {...stylex.props(s.lane)} style={{height}}>
                          <div {...stylex.props(s.laneHead)} style={{width: head}}>
                            {isPhone && lane.id === 'picture' && <Icon icon={lane.icon} size="sm" />}
                            {!isPhone && (
                              <span {...stylex.props(s.grow)}>
                                {lane.name}
                                {lane.isAudio && (
                                  <span aria-hidden="true" {...stylex.props(s.meter)}>
                                    <span {...stylex.props(s.meterFill)} style={{backgroundColor: WAVE[lane.id], transform: \`scaleX(\${isOff || !isReel ? 0 : levelAt(placed, lane.id, frame)})\`}} />
                                  </span>
                                )}
                              </span>
                            )}
                            {!isPhone && lane.isAudio && (
                              <IconButton label={solo === lane.id ? \`Stop soloing \${lane.name}\` : \`Solo \${lane.name}\`} tooltip={solo === lane.id ? 'Stop solo' : 'Solo'} size="sm" variant={solo === lane.id ? 'secondary' : 'ghost'} icon={<Icon icon={HeadphonesIcon} size="sm" color={solo === lane.id ? 'primary' : 'secondary'} />} onClick={() => setSolo(solo === lane.id ? null : lane.id)} />
                            )}
                            {lane.id !== 'picture' && (
                              <IconButton label={\`\${verb} \${lane.name}\`} tooltip={verb} size="sm" variant="ghost" icon={<Icon icon={off[lane.id] ? OffIcon : isPhone ? lane.icon : OnIcon} size="sm" color={off[lane.id] || isPhone ? 'primary' : 'secondary'} />} onClick={toggle} />
                            )}
                          </div>
                          <LaneClips lane={lane} placed={placed} picked={picked} ppf={ppf} height={height} isBlade={tool === 'blade'} isBusy={isTrimming || isPhone} isOff={isOff} drag={drag} onGrab={grab} onBlade={blade} onPick={setPicked} />
                        </div>
                      );
                    })}
                  </div>
                  <span aria-hidden="true" {...stylex.props(s.playhead)} style={{left: head + frame * ppf, zIndex: frame * ppf < (scroller.current?.scrollLeft ?? 0) ? 2 : 4}}>
                    <span {...stylex.props(s.playheadTop)} />
                  </span>
                </div>
              </div>
            </section>
          </div>
          <BottomSheet label={chosen?.name ?? 'Clip settings'} isOpen={isPhone && sheet === 'clip' && chosen != null} onOpenChange={open => setSheet(open ? 'clip' : null)} padding={0}>
            <div {...stylex.props(s.sheet)}>
              <div {...stylex.props(s.panelHead)}>{chosen?.name}</div>
              {inspector}
            </div>
          </BottomSheet>
          <BottomSheet label="Footage and titles" isOpen={isSmall && sheet === 'media'} onOpenChange={open => setSheet(open ? 'media' : null)} padding={0}>
            <div {...stylex.props(s.sheet)}>{media}</div>
          </BottomSheet>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};