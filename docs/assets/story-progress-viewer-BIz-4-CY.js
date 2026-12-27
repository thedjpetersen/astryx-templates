var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Daybook: what your friends did today, one frame at a time.
 *
 * Frame: friends rail 296 | stage (fill). The stage shows the story you are
 * watching at full height with the previous and next friends beside it. On a
 * phone the story takes the whole screen and friends turn like a cube.
 *
 * Gestures: tap the start third to go back and the rest to go on, hold to
 * pause and hide everything but the picture, swipe between friends, pull down
 * to leave. Arrow keys and Space do the same. Typing a reply pauses too.
 *
 * One clock drives the segments, and every "3 new" count in the rail comes
 * from the set of frames you have actually opened.
 *
 * Responsive contract:
 *   >=900px  rail beside the stage, neighbors visible
 *   <900px   the story fills the screen, the close button opens the list
 *
 * Fixture policy: five friends, fourteen frames, every picture is inline SVG.
 */

import {
  memo,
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
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HeartIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  XIcon,
} from 'lucide-react';

// ============= SCENES =============

type SceneId = 'fjord' | 'aurora' | 'train' | 'city' | 'vases' | 'glazes' | 'dunes' | 'camp' | 'lighthouse' | 'wave' | 'dusk' | 'note';

const STARS = Array.from({length: 64}, (_, i) => ({x: (i * 137.5) % 360, y: ((i * 89.3) % 330) + 8, r: 0.6 + ((i * 7) % 5) * 0.28}));

function Sky({id, stops}: {id: string; stops: string[]}) {
  return (
    <>
      <defs>
        <linearGradient id={\`day-\${id}\`} x1="0" y1="0" x2="0" y2="1">
          {stops.map((color, i) => (
            <stop key={color} offset={i / (stops.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <rect y="-60" width="360" height="760" fill={\`url(#day-\${id})\`} />
    </>
  );
}

const SCENES: Record<SceneId, () => ReactNode> = {
  fjord: () => (
    <>
      <Sky id="fjord" stops={['#3F4C86', '#A66C93', '#F2977A', '#FFD29A', '#F7B98A', '#8D6C92']} />
      <circle cx="236" cy="318" r="34" fill="#FFF0CF" />
      <path d="M-10 352 44 270l30 34 52-86 40 62 26-24 48 66 46-40 84 74v60H-10z" fill="#B27C93" />
      <path d="M126 218l18 28-12 12-10-8-9 9zM44 270l11 13-12 9-9-7z" fill="#FFE1CC" opacity="0.85" />
      <path d="M-10 380 30 316l40 40 40-54 44 62 60-20 40 26 50-60 56 72v50H-10z" fill="#5A4C80" />
      <path d="M-10 400h380v320H-10z" fill="#4C4A7C" />
      <path d="M-10 400h380v44H-10z" fill="#F0A184" opacity="0.46" />
      <g stroke="#FFDDB4" strokeLinecap="round" strokeWidth="4">
        <path d="M206 414h60M196 430h82M214 448h44M204 468h66M222 490h30M212 514h48" opacity="0.85" />
        <path d="M30 440h50M84 470h34M290 476h40M306 520h30" opacity="0.28" />
      </g>
      <g>
        <path d="M58 492v52M92 492v58M128 492v54M160 492v46" stroke="#231A38" strokeWidth="5" />
        <path d="M46 484h126v10H46z" fill="#3A2747" />
        <path d="M56 428h106v56H56z" fill="#C6392F" />
        <path d="M46 432 109 392l63 40z" fill="#38243F" />
        <path d="M72 446h22v22H72zM124 446h22v22h-22z" fill="#FFD98C" />
        <path d="M83 446v22M72 457h22M135 446v22M124 457h22" stroke="#8D2620" strokeWidth="2.500" />
      </g>
      <path d="M-10 720V566c40-24 92-20 130-2s70 14 110 26 90 0 140 22v108z" fill="#1D1732" />
    </>
  ),
  dusk: () => (
    <>
      <Sky id="dusk" stops={['#1F2A5A', '#4B4E8E', '#9B77A6', '#EBA99C', '#5B5486']} />
      <path d="M262 120a26 26 0 1 0 22 40 30 30 0 0 1-22-40z" fill="#FFF3DA" />
      <path d="M-10 380 60 286l36 38 60-92 60 84 34-30 120 104v60H-10z" fill="#5E5A92" />
      <path d="M156 232l22 30-14 14-12-10-12 12z" fill="#E9D3E4" />
      <path d="M-10 420 50 366l50 30 70-50 70 60 60-30 70 50v300H-10z" fill="#3A3A6C" />
      <path d="M-10 470c80-30 160-20 230 0s110 10 150-6v260H-10z" fill="#23234A" />
    </>
  ),
  aurora: () => (
    <>
      <Sky id="aurora" stops={['#070B24', '#0C1B3F', '#123F55', '#1E5A62', '#0B1B34']} />
      <defs>
        <linearGradient id="day-ribbon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8E7BFF" stopOpacity="0" />
          <stop offset="0.45" stopColor="#3FE3B0" stopOpacity="0.75" />
          <stop offset="1" stopColor="#B6FFD9" stopOpacity="0" />
        </linearGradient>
        <filter id="day-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      {STARS.map(star => (
        <circle key={star.x} cx={star.x} cy={star.y} r={star.r} fill="#E8F6FF" />
      ))}
      <g fill="url(#day-ribbon)" filter="url(#day-soft)">
        <path d="M-30 90c80-70 120 60 200 0S320-10 400 60v210c-80-60-130 50-210 70S40 260-30 330z" />
        <path d="M-30 200c60-50 130 40 190 10s120-70 240 0v130c-90-50-150 20-220 30S30 330-30 380z" opacity="0.7" />
      </g>
      <path d="M-10 440 52 350l44 46 62-84 56 74 42-34 114 92v80H-10z" fill="#17335A" />
      <path d="M158 312l24 32-16 12-10-9-14 14zM52 350l16 17-14 11-11-9z" fill="#BFE9E4" />
      <path d="M-10 490c70-34 150-34 230-10s110 4 150-8v250H-10z" fill="#C7E2EE" />
      <path d="M-10 560c90-36 200-26 380 10v160H-10z" fill="#8FB6D2" />
      <path d="M196 452h92v50h-92z" fill="#2B1A22" />
      <path d="M186 458l56-40 56 40z" fill="#EAF7FB" />
      <path d="M212 466h20v20h-20zM254 466h20v20h-20z" fill="#FFC65C" />
      <path d="M205 502l-26 42h70l-12-42zM252 502l-6 42h60l-26-42z" fill="#FFD98A" opacity="0.38" />
      {[24, 60, 320].map((x, i) => (
        <path key={x} d={\`M\${x} \${540 + i * 6}l-22 0 14-26h-8l12-24h-6l12-26 12 26h-6l12 24h-8l14 26z\`} fill="#0D2138" />
      ))}
    </>
  ),
  train: () => (
    <>
      <rect y="-60" width="360" height="760" fill="#2A1E2B" />
      <path d="M0-60h360v150H0z" fill="#3A2937" />
      <path d="M0 520h360v180H0z" fill="#4A2F33" />
      <defs>
        <linearGradient id="day-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#28356E" />
          <stop offset="0.5" stopColor="#B06A8C" />
          <stop offset="0.75" stopColor="#FFB277" />
          <stop offset="1" stopColor="#5B3B5E" />
        </linearGradient>
        <clipPath id="day-pane">
          <rect x="36" y="130" width="288" height="320" rx="44" />
        </clipPath>
      </defs>
      <rect x="22" y="116" width="316" height="348" rx="56" fill="#5C4450" />
      <g clipPath="url(#day-pane)">
        <rect x="36" y="130" width="288" height="320" fill="url(#day-window)" />
        <circle cx="236" cy="336" r="28" fill="#FFE9BE" />
        <path d="M30 372l60-34 60 24 70-40 110 50v90H30z" fill="#6B3F68" />
        <path d="M30 396c80-20 200-14 300 0v60H30z" fill="#35234A" />
        <g strokeLinecap="round" strokeWidth="5">
          <path d="M40 412h120M190 420h130M60 434h180" stroke="#FFB277" opacity="0.35" />
          <path d="M70 190h90M200 170h70M130 214h50" stroke="#FFFFFF" opacity="0.16" />
        </g>
        <path d="M120 130v330" stroke="#1D1430" strokeWidth="9" opacity="0.55" />
        <path d="M30 236c100 26 200 26 300 0" stroke="#1D1430" strokeWidth="2.500" fill="none" opacity="0.6" />
        <path d="M60 130 20 460h60L150 130z" fill="#FFFFFF" opacity="0.07" />
      </g>
      <path d="M0 536h360v22H0z" fill="#8A5A47" />
      <path d="M0 558h360v142H0z" fill="#5E3A35" />
      <ellipse cx="250" cy="540" rx="46" ry="7" fill="#2A1820" opacity="0.5" />
      <path d="M220 474h54v44a18 18 0 0 1-18 18h-18a18 18 0 0 1-18-18z" fill="#F6EADB" />
      <path d="M274 484h8a12 12 0 0 1 0 24h-8" fill="none" stroke="#F6EADB" strokeWidth="6" />
      <path d="M236 462c-8-14 8-20 0-36M256 462c-8-14 8-20 0-36" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.35" />
      <path d="M66 520l100 0 14 16H54z" fill="#E8574A" />
      <path d="M70 512h96v9H70z" fill="#FBF1DF" />
    </>
  ),
  city: () => (
    <>
      <Sky id="city" stops={['#140F33', '#2C1B57', '#5A2A72', '#C4486F']} />
      <g fill="#1B1440">
        <path d="M0 210h70v300H0zM92 150h62v360H92zM246 176h58v340h-58zM300 250h70v260h-70zM170 260h70v250h-70z" />
      </g>
      {Array.from({length: 60}, (_, i) => {
        const col = [8, 28, 48, 100, 118, 136, 254, 272, 288, 310, 330, 180, 200, 220][i % 14];
        const row = 280 + Math.floor(i / 14) * 38 + (i % 3) * 5;
        return <rect key={i} x={col} y={row} width="10" height="16" rx="1.500" fill={i % 4 === 0 ? '#FF8FA8' : i % 5 === 0 ? '#7DE4FF' : '#FFD27A'} opacity={i % 7 === 0 ? 0.2 : 0.85} />;
      })}
      <circle cx="123" cy="206" r="22" fill="none" stroke="#FF5D8F" strokeWidth="6" />
      <path d="M113 206h20M123 196v20" stroke="#7DE4FF" strokeWidth="5" strokeLinecap="round" />
      <path d="M0 470h360v230H0z" fill="#120D2C" />
      <g strokeLinecap="round" strokeWidth="7" opacity="0.6">
        <path d="M20 500v60M120 496v96M136 520v50" stroke="#FF5D8F" />
        <path d="M60 490v70M270 494v90M312 512v44" stroke="#FFD27A" />
        <path d="M200 500v40M340 498v80" stroke="#7DE4FF" />
      </g>
      <path d="M176 470a50 46 0 0 1 100 0q-12-9-25 0-12-9-25 0-12-9-25 0-13-9-25 0z" fill="#F23F5D" />
      <path d="M226 424v78" stroke="#F6E9FF" strokeWidth="4" strokeLinecap="round" />
      <path d="M204 486c0-14 34-14 34 0l6 62h-46z" fill="#2E2362" />
      <circle cx="221" cy="470" r="10" fill="#E9B28C" />
      <path d="M208 548h10v30h-10zM226 548h10v30h-10z" fill="#0A0720" />
      <g stroke="#D8D3FF" strokeWidth="1.600" opacity="0.4" strokeLinecap="round">
        {Array.from({length: 34}, (_, i) => (
          <path key={i} d={\`M\${(i * 71) % 370} \${(i * 113) % 560}l-7 26\`} />
        ))}
      </g>
    </>
  ),
  vases: () => (
    <>
      <rect y="-60" width="360" height="760" fill="#EBD3BB" />
      <path d="M84 470V250a96 96 0 0 1 192 0v220z" fill="#F6E6D3" />
      <path d="M180 154a96 96 0 0 1 96 96v220H226z" fill="#DDBE9F" opacity="0.6" />
      <path d="M0 470h360v230H0z" fill="#B9764F" />
      <path d="M0 470h360v12H0z" fill="#D39468" />
      <ellipse cx="190" cy="516" rx="138" ry="13" fill="#7C4628" opacity="0.42" />
      <path d="M196 196c-6 60-10 90-8 150M194 250c20-16 34-20 46-40M192 284c-22-14-30-26-40-48M190 316c18-10 32-12 42-28" stroke="#5B6B43" strokeWidth="5" strokeLinecap="round" fill="none" />
      {[[196, 188], [244, 204], [148, 230], [236, 284], [170, 262], [222, 232]].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r={i % 2 ? 11 : 14} fill={i % 2 ? '#F6F0E2' : '#E8795A'} />
      ))}
      <path d="M172 340h36c0 26 38 40 38 92 0 52-30 82-56 82s-56-30-56-82c0-52 38-66 38-92z" fill="#2F5D74" />
      <path d="M172 340h36c0 26 38 40 38 92-10 14-18-10-28 4s-14 26-24 10-16-20-26-4-18 0-34-10c0-52 38-66 38-92z" fill="#9CC9CF" />
      <path d="M66 420h60c6 0 14 24 14 48 0 30-20 48-44 48s-44-18-44-48c0-24 8-48 14-48z" fill="#D8573B" />
      <path d="M62 432c20 10 50 10 70 0" stroke="#F6E6D3" strokeWidth="5" fill="none" />
      <path d="M252 452h64l-8 52a14 14 0 0 1-14 12h-20a14 14 0 0 1-14-12z" fill="#F3EDE2" />
      <path d="M254 468h60" stroke="#2F5D74" strokeWidth="5" />
    </>
  ),
  glazes: () => (
    <>
      <path d="M0-60h180v760H0z" fill="#1F5B6B" />
      <path d="M180-60h180v760H180z" fill="#E4A33A" />
      <ellipse cx="92" cy="428" rx="62" ry="10" fill="#0F3641" />
      <ellipse cx="268" cy="428" rx="62" ry="10" fill="#A86E14" />
      <path d="M74 206h36c0 34 44 60 44 128 0 58-30 94-62 94s-62-36-62-94c0-68 44-94 44-128z" fill="#EDE6D8" />
      <path d="M74 206h36c0 34 44 60 44 128-12 22-22-8-32 8s-16 34-28 12-18-20-30 0-22-8-34-20c0-68 44-94 44-128z" fill="#53B3BE" />
      <path d="M250 206h36c0 34 44 60 44 128 0 58-30 94-62 94s-62-36-62-94c0-68 44-94 44-128z" fill="#FFF3DC" />
      <path d="M250 206h36c0 34 44 60 44 128-12 22-22-8-32 8s-16 34-28 12-18-20-30 0-22-8-34-20c0-68 44-94 44-128z" fill="#B8432C" />
      <path d="M56 300c4-24 14-38 22-50M232 300c4-24 14-38 22-50" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" opacity="0.5" fill="none" />
    </>
  ),
  dunes: () => (
    <>
      <Sky id="dunes" stops={['#F2B8A0', '#F9CDA5', '#FFE3B5', '#FFE9C6']} />
      <circle cx="116" cy="236" r="58" fill="#FF7A4D" />
      <path d="M-10 350c60-40 110-30 160-6s110 20 220-30v400H-10z" fill="#EFAF7C" />
      <path d="M-10 392C70 330 130 380 190 340c20-14 38-16 60-6-30 30-20 60-70 90s-130 40-190 60z" fill="#E08A55" />
      <path d="M250 334c50 20 80 50 120 48v340H120c50-60 180-60 170-160-4-90-70-130-40-228z" fill="#C4622F" />
      <path d="M250 334c-30 60 30 120 40 200 8 80-90 90-170 186H-10V484c60-20 140-30 190-60s40-60 70-90z" fill="#F0A25F" />
      <path d="M250 334c-30 60 30 120 40 200" stroke="#FFD9A0" strokeWidth="3" fill="none" />
      <g stroke="#D98444" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.6">
        <path d="M30 520c40-14 80-12 120 0M10 556c50-16 110-14 160 2M50 592c40-12 80-10 116 2" />
      </g>
      <path d="M232 372l-52 46" stroke="#7A3416" strokeWidth="7" strokeLinecap="round" opacity="0.4" />
      <path d="M228 346c0-8 12-8 12 0l3 26h-18z" fill="#29405A" />
      <circle cx="234" cy="334" r="6" fill="#7A3A20" />
    </>
  ),
  camp: () => (
    <>
      <Sky id="camp" stops={['#0B0B2B', '#1D1650', '#4A2768', '#A8486B', '#E8895B']} />
      <defs>
        <filter id="day-haze" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>
      <path d="M-20 60C80 90 200 200 390 260l0-90C240 110 120 10 40-40z" fill="#C9A7FF" opacity="0.32" filter="url(#day-haze)" />
      {STARS.map(star => (
        <circle key={star.x} cx={star.x} cy={star.y} r={star.r * 1.1} fill="#FFF4DF" />
      ))}
      <path d="M-10 420h60l14-70h64l10 34h40l12-50h50l18 86h112v80H-10z" fill="#3A1B44" />
      <path d="M-10 480c90-24 260-24 380 0v240H-10z" fill="#1F1030" />
      <ellipse cx="196" cy="548" rx="150" ry="24" fill="#F08A4B" opacity="0.28" />
      <path d="M96 542l66-98 66 98z" fill="#F5B24E" />
      <path d="M162 444l66 98h-40z" fill="#C2622F" />
      <path d="M162 470l20 72h-40z" fill="#5A2230" />
      <path d="M262 548c-16-12-12-30 0-46 0 12 10 10 10 0 14 14 18 34 4 46z" fill="#FF6B3D" />
      <path d="M264 548c-8-8-4-18 4-26 6 8 10 18 4 26z" fill="#FFE08A" />
      <path d="M246 552l44-6M246 546l44 6" stroke="#5A2B1C" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  lighthouse: () => (
    <>
      <Sky id="light" stops={['#1A6C80', '#3FA0A2', '#A6D8C2', '#F4E9C5']} />
      <path d="M196 212 -20 130v90zM214 212 380 150v110z" fill="#FFF6D0" opacity="0.5" />
      <path d="M-10 404h380v316H-10z" fill="#12566A" />
      <g stroke="#7CC4C0" strokeWidth="4" strokeLinecap="round" opacity="0.65">
        <path d="M20 430h60M130 446h40M40 470h30M300 436h44M10 520h70M100 548h50M30 586h44" />
      </g>
      <path d="M370 720V424c-30-24-60-22-90-10-40-20-80-20-116 6-26 60 20 80-14 140 20 40-10 100-30 160z" fill="#26434A" />
      <path d="M370 440c-34-22-60-20-90-10-40-16-80-16-116 6 60 12 130 6 206 14z" fill="#7DB06A" />
      <path d="M182 238h46l12 190h-70z" fill="#FFF8EA" />
      <path d="M180 272h50l3 44h-56zM174 362h62l3 40h-68z" fill="#E0493B" />
      <path d="M176 228h58v12h-58z" fill="#223A40" />
      <path d="M186 198h38v30h-38z" fill="#FFE38C" />
      <path d="M180 200a25 25 0 0 1 50 0z" fill="#E0493B" />
      <path d="M199 326h12v18h-12z" fill="#223A40" />
      <path d="M250 392h64v40h-64z" fill="#FFF8EA" />
      <path d="M242 394l40-26 40 26z" fill="#E0493B" />
      <g stroke="#FFFFFF" strokeWidth="4" fill="none" strokeLinecap="round">
        <path d="M54 262q10-11 19 0q9-11 19 0M106 300q8-9 15 0q7-9 15 0M270 118q9-10 17 0q8-10 17 0" />
      </g>
    </>
  ),
  wave: () => (
    <>
      <Sky id="wave" stops={['#FFE1B0', '#FFC59B', '#F79C8A']} />
      <circle cx="270" cy="190" r="40" fill="#FFF7DF" />
      <path d="M-10 360h380v360H-10z" fill="#157A8C" />
      <path d="M-10 720V300C40 180 170 130 270 210c40 34 34 86-6 92 18-50-50-74-92-36-50 44-20 130 70 150 50 12 90 8 128-6v310z" fill="#0F5E78" />
      <path d="M-10 420C10 300 80 210 180 200c-80 40-120 130-60 230 40 60 140 80 250 50v240H-10z" fill="#1E97A3" />
      <path d="M-10 540c30-120 60-160 90-190-6 90 40 180 140 210 60 16 110 10 150-4v164H-10z" fill="#5CC4BE" />
      <path d="M270 210c40 34 34 86-6 92 12-34-16-56-44-54 14-12 30-8 38 2-4-24-34-34-60-24 14-24 50-36 72-16z" fill="#F6FFFB" />
      <g fill="#F6FFFB">
        {[[286, 316, 6], [300, 290, 4], [250, 322, 5], [312, 334, 3], [274, 340, 4], [232, 190, 4], [200, 178, 3]].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} />
        ))}
      </g>
      <path d="M96 482c34 18 76 24 116 14-30 20-90 20-116-14z" fill="#FF6A4D" />
      <path d="M150 486l8-26-14-20 18-20 18 12 16-8" fill="none" stroke="#23223F" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="168" cy="406" r="9" fill="#23223F" />
      <path d="M-10 600c120-40 260-30 380 10v110H-10z" fill="#C9F0E4" />
    </>
  ),
  note: () => (
    <>
      <Sky id="note" stops={['#F25C3B', '#E13F5E', '#7E2B73']} />
      <circle cx="300" cy="80" r="120" fill="#FFB067" opacity="0.4" />
      <path d="M-10 560c100-60 240-60 380 20v140H-10z" fill="#4A1B52" opacity="0.5" />
    </>
  ),
};

const Scene = memo(function Scene({id}: {id: SceneId}) {
  return (
    <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.scene)}>
      {SCENES[id]()}
    </svg>
  );
});

// ============= DATA =============

interface Frame {
  id: string;
  scene: SceneId;
  seconds: number;
  ago: string;
  text: string;
  isNote?: boolean;
  poll?: {options: [string, string]; votes: [number, number]};
}

interface Friend {
  id: string;
  name: string;
  tint: string;
  skin: string;
  hair: string;
  cut: 'long' | 'short' | 'bun' | 'curly' | 'cap';
  frames: Frame[];
}

const FRIENDS: Friend[] = [
  {
    id: 'jonas', name: 'Jonas Weber', tint: '#6A5BD0', skin: '#F0C3A0', hair: '#5B3A22', cut: 'short',
    frames: [
      {id: 'j1', scene: 'train', seconds: 6, ago: '9 hr ago', text: 'Night train to Vienna. I have the window and the good cup.'},
      {id: 'j2', scene: 'city', seconds: 6, ago: '3 hr ago', text: 'Arrived. It is raining and I love it.'},
    ],
  },
  {
    id: 'maya', name: 'Maya Chen', tint: '#0F8C84', skin: '#EDB892', hair: '#1E1A24', cut: 'long',
    frames: [
      {id: 'm1', scene: 'note', seconds: 5, ago: '7 hr ago', text: 'Day three. No signal, no plan, best trip in years.', isNote: true},
      {id: 'm2', scene: 'fjord', seconds: 8, ago: '5 hr ago', text: 'We slept in the red one. You can fish from the kitchen.'},
      {id: 'm3', scene: 'aurora', seconds: 7, ago: '2 hr ago', text: 'Everyone came outside in their socks.'},
      {id: 'm4', scene: 'dusk', seconds: 9, ago: '40 min ago', text: 'Last day tomorrow. What should we do?', poll: {options: ['Take the ferry', 'Climb the ridge'], votes: [14, 23]}},
    ],
  },
  {
    id: 'priya', name: 'Priya Nair', tint: '#C8553D', skin: '#B97A56', hair: '#2A1712', cut: 'bun',
    frames: [
      {id: 'p1', scene: 'vases', seconds: 6, ago: '4 hr ago', text: 'Out of the kiln this morning. Only one cracked.'},
      {id: 'p2', scene: 'glazes', seconds: 9, ago: '3 hr ago', text: 'Which glaze goes to the fair?', poll: {options: ['Tide', 'Ember'], votes: [31, 19]}},
    ],
  },
  {
    id: 'theo', name: 'Theo Martin', tint: '#D9822B', skin: '#8A5A3C', hair: '#17110E', cut: 'curly',
    frames: [
      {id: 't1', scene: 'dunes', seconds: 6, ago: '6 hr ago', text: 'Walked an hour to stand on this one.'},
      {id: 't2', scene: 'camp', seconds: 7, ago: '1 hr ago', text: 'Dinner is beans. The ceiling makes up for it.'},
    ],
  },
  {
    id: 'sofia', name: 'Sofia Ruiz', tint: '#2A7FB0', skin: '#E3A97F', hair: '#7A3E1D', cut: 'cap',
    frames: [
      {id: 's1', scene: 'lighthouse', seconds: 6, ago: '8 hr ago', text: 'The keeper let us climb to the lamp.'},
      {id: 's2', scene: 'wave', seconds: 6, ago: '2 hr ago', text: 'First one I stood up on. Please clap.'},
    ],
  },
];
const START_SEEN = ['j1', 'j2', 'm1'];
const REACTIONS = [
  {glyph: '❤️', name: 'Love'},
  {glyph: '😂', name: 'Laugh'},
  {glyph: '😮', name: 'Wow'},
  {glyph: '🔥', name: 'Fire'},
  {glyph: '👏', name: 'Clap'},
  {glyph: '😢', name: 'Tear'},
];
const firstName = (friend: Friend) => friend.name.split(' ')[0];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const palette = {
  '--day': 'light-dark(#D6402F, #FF7A66)',
  '--day-on': 'light-dark(#FFFFFF, #2C0803)',
  '--day-stage': 'light-dark(#E9EEF4, #0A0A0B)',
} as CSSProperties;

const rise = stylex.keyframes({
  '0%': {transform: 'translateY(0) scale(0.4)', opacity: 0},
  '15%': {transform: 'translateY(-40px) scale(1.15)', opacity: 1},
  '100%': {transform: 'translateY(-380px) scale(0.9)', opacity: 0},
});
const pop = stylex.keyframes({
  from: {transform: 'translateY(8px)', opacity: 0},
  to: {transform: 'translateY(0)', opacity: 1},
});

const s = stylex.create({
  page: {
    display: 'grid',
    height: '100dvh',
    minHeight: 480,
    overflow: 'hidden',
    backgroundColor: 'var(--day-stage)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  pageWide: {gridTemplateColumns: '296px minmax(0, 1fr)'},
  scene: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},

  // ---- rail ----
  rail: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    paddingBlock: 20,
    backgroundColor: 'var(--color-background-surface)',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, paddingInline: 20, marginBottom: 20},
  brandName: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.1875rem', lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.02em'},
  mark: {display: 'block', width: 28, height: 28},
  friends: {listStyle: 'none', margin: 0, paddingInline: 8, paddingBlock: 0, flexGrow: 1, overflowY: 'auto'},
  friend: {
    display: 'grid',
    gridTemplateColumns: '56px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    minHeight: 72,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  friendOn: {backgroundColor: {default: 'var(--color-background-muted)', [HOVER]: {default: 'var(--color-background-muted)', ':hover': 'var(--color-background-muted)'}}},
  friendName: {display: 'block', fontSize: '1rem', lineHeight: '22px', fontWeight: 600},
  friendMeta: {display: 'block', fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  fresh: {color: 'var(--day)', fontWeight: 600},
  sentGlyph: {fontSize: '1.125rem'},
  keys: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 12, rowGap: 8, alignItems: 'center', margin: 0, paddingInline: 20, paddingTop: 16, fontSize: '0.875rem', color: 'var(--color-text-secondary)'},
  keyCell: {display: 'flex', gap: 4},
  keyText: {margin: 0},

  // ---- portrait ring ----
  ring: {position: 'relative', display: 'block', flexShrink: 0},
  ringSvg: {display: 'block', width: '100%', height: '100%'},

  // ---- stage ----
  stage: {position: 'relative', minWidth: 0, minHeight: 0, overflow: 'hidden'},
  cube: {perspective: 1100, backgroundColor: '#0B0910'},
  track: {position: 'absolute', inset: 0, transformStyle: 'preserve-3d'},
  card: {
    position: 'absolute',
    overflow: 'hidden',
    backgroundColor: '#17141F',
    color: '#FFFFFF',
    backfaceVisibility: 'hidden',
    transitionProperty: 'transform, border-radius',
    transitionDuration: {default: '520ms', [CALM]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
  },
  cardDragged: {transitionDuration: '0ms'},
  cardWide: {boxShadow: 'var(--shadow-high)'},
  touch: {position: 'absolute', inset: 0, touchAction: 'none', cursor: 'pointer'},
  shadeTop: {position: 'absolute', insetInline: 0, top: 0, height: 150, backgroundImage: 'linear-gradient(to bottom, rgba(10, 8, 20, 0.72), rgba(10, 8, 20, 0.4) 50%, rgba(10, 8, 20, 0))', pointerEvents: 'none'},
  shadeBottom: {position: 'absolute', insetInline: 0, bottom: 0, height: 320, backgroundImage: 'linear-gradient(to top, rgba(10, 8, 20, 0.86), rgba(10, 8, 20, 0.5) 45%, rgba(10, 8, 20, 0))', pointerEvents: 'none'},
  chrome: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', pointerEvents: 'none', transitionProperty: 'opacity', transitionDuration: '180ms'},
  gone: {opacity: 0},
  live: {pointerEvents: 'auto'},
  segments: {display: 'flex', gap: 4, paddingInline: 12, paddingTop: 12},
  segment: {flexGrow: 1, flexBasis: 0, height: 3, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.36)', overflow: 'hidden'},
  segmentFill: {height: '100%', borderRadius: 3, backgroundColor: '#FFFFFF', transformOrigin: 'left center'},
  who: {display: 'flex', alignItems: 'center', gap: 10, paddingInlineStart: 12, paddingInlineEnd: 4, paddingTop: 8},
  whoName: {fontSize: '0.9375rem', lineHeight: '20px', fontWeight: 600},
  whoAgo: {fontSize: '0.8125rem', lineHeight: '18px', color: 'rgba(255, 255, 255, 0.82)'},
  grow: {flexGrow: 1, minWidth: 0},
  tool: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.16)'}},
    color: '#FFFFFF',
    cursor: 'pointer',
    pointerEvents: 'auto',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
    outlineOffset: -4,
  },
  caption: {margin: 0, paddingInline: 20, paddingBottom: 16, fontSize: '1.1875rem', lineHeight: '27px', fontWeight: 600, letterSpacing: '-0.01em', textWrap: 'balance', color: '#FFFFFF'},
  noteText: {margin: 'auto 0', paddingInline: 28, fontFamily: 'var(--font-family-heading)', fontSize: '2.375rem', lineHeight: '44px', fontWeight: 700, letterSpacing: '-0.035em', textWrap: 'balance', color: '#FFFFFF'},

  // ---- poll ----
  poll: {display: 'grid', gap: 8, paddingInline: 16, paddingBottom: 16},
  option: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingInline: 18,
    borderWidth: 0,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    color: '#17141F',
    fontFamily: 'inherit',
    fontSize: '1rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    pointerEvents: 'auto',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
    outlineOffset: 2,
  },
  optionFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, backgroundColor: '#FFC7B8', transitionProperty: 'width', transitionDuration: {default: '600ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)'},
  optionFillOther: {backgroundColor: '#DDDCE6'},
  above: {position: 'relative'},

  // ---- reply bar ----
  replyWrap: {paddingInline: 12, paddingBottom: 12},
  reactions: {display: 'flex', justifyContent: 'space-between', marginBottom: 8, animationName: pop, animationDuration: '180ms'},
  reaction: {
    display: 'grid',
    placeItems: 'center',
    width: 48,
    height: 48,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    fontSize: '1.75rem',
    lineHeight: 1,
    cursor: 'pointer',
    pointerEvents: 'auto',
    transform: {default: 'scale(1)', ':hover': 'scale(1.18)', ':active': 'scale(0.9)'},
    transitionProperty: 'transform',
    transitionDuration: '140ms',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
  },
  replyRow: {display: 'flex', alignItems: 'center', gap: 4, margin: 0},
  replyField: {
    flexGrow: 1,
    minWidth: 0,
    height: 44,
    boxSizing: 'border-box',
    paddingInline: 18,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'rgba(255, 255, 255, 0.55)', ':focus': '#FFFFFF'},
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(10, 8, 20, 0.3)',
    color: '#FFFFFF',
    fontFamily: 'inherit',
    fontSize: '1rem',
    outline: 'none',
    pointerEvents: 'auto',
    '::placeholder': {color: 'rgba(255, 255, 255, 0.86)'},
  },
  liked: {color: '#FF5C6C'},
  sent: {
    alignSelf: 'center',
    marginBottom: 12,
    paddingBlock: 8,
    paddingInline: 16,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    color: '#17141F',
    fontSize: '0.875rem',
    fontWeight: 600,
    animationName: pop,
    animationDuration: '220ms',
  },
  floaters: {position: 'absolute', insetInline: 0, bottom: 90, height: 0, pointerEvents: 'none'},
  floater: {position: 'absolute', bottom: 0, fontSize: '2.25rem', lineHeight: 1, animationName: rise, animationDuration: '1500ms', animationTimingFunction: 'cubic-bezier(0.2, 0.7, 0.4, 1)', animationFillMode: 'both', display: {default: 'block', [CALM]: 'none'}},

  // ---- neighbor cards ----
  neighbor: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', width: '100%', padding: 0, borderWidth: 0, backgroundColor: {default: 'rgba(10, 8, 20, 0.44)', [HOVER]: {default: 'rgba(10, 8, 20, 0.44)', ':hover': 'rgba(10, 8, 20, 0.28)'}}, color: '#FFFFFF', fontFamily: 'inherit', cursor: 'pointer', transitionProperty: 'background-color', transitionDuration: '160ms', outline: {default: 'none', ':focus-visible': '6px solid #FFFFFF'}, outlineOffset: -6},
  // Drawn at 2.4x because neighbors are scaled to 0.42.
  neighborInner: {display: 'grid', justifyItems: 'center', gap: 20},
  neighborName: {fontSize: '2.375rem', lineHeight: '46px', fontWeight: 600},
  neighborAgo: {fontSize: '2rem', lineHeight: '38px', color: 'rgba(255, 255, 255, 0.86)', marginTop: -14},
  arrow: {
    position: 'absolute',
    top: '50%',
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    marginTop: -22,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--color-background-popover)', [HOVER]: {default: 'var(--color-background-popover)', ':hover': 'var(--color-background-surface)'}},
    color: 'var(--color-text-primary)',
    boxShadow: 'var(--shadow-med)',
    cursor: 'pointer',
    zIndex: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // ---- list of days (after the last story, or closed on a phone) ----
  home: {position: 'absolute', inset: 0, overflowY: 'auto', backgroundColor: 'var(--color-background-body)', zIndex: 6},
  homeInner: {maxWidth: 860, marginInline: 'auto', paddingInline: 20, paddingBlock: {default: 56, '@media (max-width: 899px)': 24}},
  homeTitle: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '2rem', lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.03em', textWrap: 'balance'},
  homeSub: {margin: 0, marginTop: 6, marginBottom: 20, fontSize: '1rem', lineHeight: '24px', color: 'var(--color-text-secondary)'},
  tiles: {display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(148px, 1fr))', gap: 12, marginTop: 24},
  tile: {
    position: 'relative',
    display: 'block',
    aspectRatio: '3 / 4',
    padding: 0,
    borderWidth: 0,
    borderRadius: 20,
    overflow: 'hidden',
    color: '#FFFFFF',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  tileFoot: {position: 'absolute', insetInline: 0, bottom: 0, paddingInline: 14, paddingTop: 40, paddingBottom: 12, backgroundImage: 'linear-gradient(to top, rgba(10, 8, 20, 0.85), rgba(10, 8, 20, 0))'},
  tileRing: {position: 'absolute', top: 10, insetInlineStart: 10},
  tileName: {display: 'block', fontSize: '1rem', lineHeight: '22px', fontWeight: 600},
  tileMeta: {display: 'block', fontSize: '0.8125rem', lineHeight: '18px', color: 'rgba(255, 255, 255, 0.86)'},
});

// ============= PIECES =============

function DaybookMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M4 6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v19H7a3 3 0 0 1-3-3z" fill="var(--day)" />
      <path d="M9 17a5 5 0 0 1 10 0z" fill="var(--day-on)" />
      <path d="M14 6.500v2.500M7.700 9.700l1.700 1.700M20.300 9.700l-1.700 1.700M8 20.500h12" stroke="var(--day-on)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** A drawn portrait inside a ring with one arc per frame. */
function Portrait({friend, seen, size, onMedia = false}: {friend: Friend; seen: ReadonlySet<string>; size: number; onMedia?: boolean}) {
  const count = friend.frames.length;
  const round = 2 * Math.PI * 27;
  const gap = count === 1 ? 0 : 6;
  const arc = round / count - gap;
  return (
    <span style={{width: size, height: size}} {...stylex.props(s.ring)}>
      <svg viewBox="0 0 60 60" aria-hidden="true" {...stylex.props(s.ringSvg)}>
        <defs>
          <clipPath id={\`face-\${friend.id}\`}>
            <circle cx="30" cy="30" r="22.500" />
          </clipPath>
        </defs>
        {friend.frames.map((frame, i) => (
          <circle
            key={frame.id}
            cx="30"
            cy="30"
            r="27"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            stroke={seen.has(frame.id) ? (onMedia ? 'rgba(255, 255, 255, 0.45)' : 'var(--color-border-emphasized)') : onMedia ? '#FF6B57' : 'var(--day)'}
            strokeDasharray={\`\${arc} \${round - arc}\`}
            transform={\`rotate(\${-90 + (360 / count) * i + (gap / round) * 180} 30 30)\`}
          />
        ))}
        <g clipPath={\`url(#face-\${friend.id})\`}>
          <rect x="6" y="6" width="48" height="48" fill={friend.tint} />
          {friend.cut === 'long' && <path d="M17 50V27a13 13 0 0 1 26 0v23z" fill={friend.hair} />}
          {friend.cut === 'bun' && <circle cx="30" cy="12.500" r="6" fill={friend.hair} />}
          <path d="M12 56c0-10 8-14 18-14s18 4 18 14z" fill="#FFFFFF" opacity="0.9" />
          <path d="M26 36h8v9a4 4 0 0 1-8 0z" fill={friend.skin} />
          <ellipse cx="30" cy="29" rx="9" ry="10.500" fill={friend.skin} />
          {friend.cut === 'long' && <path d="M20 29c0-12 20-12 20 0-3-1-6-4-8-7-3 4-7 6-12 7z" fill={friend.hair} />}
          {friend.cut === 'short' && <path d="M20 27c-1-13 21-13 20 0-1-4-3-5-5-5-5 0-8 1-11-1-2 1-3 3-4 6z" fill={friend.hair} />}
          {friend.cut === 'bun' && <path d="M20.500 28c-1-13 20-13 19 0-1-5-5-7-9.500-7s-8.500 2-9.500 7z" fill={friend.hair} />}
          {friend.cut === 'curly' && [[21, 22], [25, 17.500], [31, 16], [37, 18.500], [40, 23]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill={friend.hair} />)}
          {friend.cut === 'cap' && <path d="M20 25c0-13 20-13 20 0l8 1.500v2H20z" fill={friend.hair} />}
        </g>
      </svg>
    </span>
  );
}

function freshLabel(friend: Friend, seen: ReadonlySet<string>) {
  const fresh = friend.frames.filter(frame => !seen.has(frame.id)).length;
  return fresh === 0 ? 'All seen' : \`\${fresh} new\`;
}

// ============= PAGE =============

export default function StoryProgressViewer() {
  const isWide = useMediaQuery('(min-width: 900px)', true);
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');

  const [at, setAt] = useState(1);
  const [frameOf, setFrameOf] = useState<number[]>(() => FRIENDS.map((_, i) => (i === 1 ? 1 : 0)));
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set([...START_SEEN, 'm2']));
  const [progress, setProgress] = useState(0.22);
  const [isPaused, setIsPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [reply, setReply] = useState('');
  const [isHome, setIsHome] = useState(false);
  const [votes, setVotes] = useState<Record<string, 0 | 1>>({});
  const [sent, setSent] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [burst, setBurst] = useState<{key: number; glyph: string} | null>(null);
  const [shift, setShift] = useState<number | null>(null);
  const [size, setSize] = useState({w: 0, h: 0});

  const stageRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const burstKey = useRef(0);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const read = () => setSize({w: stage.clientWidth, h: stage.clientHeight});
    read();
    const observer = new ResizeObserver(read);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const friend = FRIENDS[at];
  const frameIndex = frameOf[at];
  const frame = friend.frames[frameIndex];
  const isStopped = isPaused || isHolding || isTyping || isHome || shift !== null;

  // ---- moving around ----
  const goTo = useCallback((toFriend: number, toFrame: number) => {
    const id = FRIENDS[toFriend].frames[toFrame].id;
    setAt(toFriend);
    setFrameOf(list => list.map((value, i) => (i === toFriend ? toFrame : value)));
    setSeen(prev => (prev.has(id) ? prev : new Set(prev).add(id)));
    setProgress(0);
    setIsHome(false);
    setNotice('');
    setBurst(null);
  }, []);
  /** Opens a friend at their first unseen frame, or from the start. */
  const openFriend = useCallback(
    (index: number) => {
      const first = FRIENDS[index].frames.findIndex(item => !seen.has(item.id));
      goTo(index, first === -1 ? 0 : first);
      setIsPaused(false);
    },
    [goTo, seen],
  );
  const next = useCallback(() => {
    if (frameIndex < friend.frames.length - 1) goTo(at, frameIndex + 1);
    else if (at < FRIENDS.length - 1) goTo(at + 1, frameOf[at + 1] < FRIENDS[at + 1].frames.length ? Math.max(0, FRIENDS[at + 1].frames.findIndex(item => !seen.has(item.id))) : 0);
    else setIsHome(true);
  }, [at, frameIndex, frameOf, friend, goTo, seen]);
  const back = useCallback(() => {
    if (frameIndex > 0) goTo(at, frameIndex - 1);
    else if (at > 0) goTo(at - 1, FRIENDS[at - 1].frames.length - 1);
    else goTo(0, 0);
  }, [at, frameIndex, goTo]);

  // ---- the clock ----
  const elapsed = useRef(progress);
  elapsed.current = progress;
  const nextRef = useRef(next);
  nextRef.current = next;
  useEffect(() => {
    if (isStopped) return undefined;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last === 0 ? 0 : Math.min(100, now - last);
      last = now;
      const value = elapsed.current + dt / (frame.seconds * 1000);
      if (value >= 1) {
        nextRef.current();
        return;
      }
      setProgress(value);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isStopped, frame]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // ---- keyboard ----
  const keys = useRef({next, back, at, isHome, openFriend});
  keys.current = {next, back, at, isHome, openFriend};
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const k = keys.current;
      if (target.closest('input')) {
        if (e.key === 'Escape') (target as HTMLInputElement).blur();
        return;
      }
      if (k.isHome) return;
      if (e.key === 'ArrowRight') k.next();
      else if (e.key === 'ArrowLeft') k.back();
      else if (e.key === 'ArrowDown' && k.at < FRIENDS.length - 1) k.openFriend(k.at + 1);
      else if (e.key === 'ArrowUp' && k.at > 0) k.openFriend(k.at - 1);
      else if (e.key === ' ' && !target.closest('button')) setIsPaused(value => !value);
      else if (e.key === 'Escape') setIsHome(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- touch: tap, hold, swipe ----
  const press = useRef<{x: number; y: number; t: number; hold: number; mode: 'wait' | 'hold' | 'swipe' | 'pull'} | null>(null);
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (isTyping) {
      inputRef.current?.blur();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const hold = window.setTimeout(() => {
      if (press.current?.mode === 'wait') {
        press.current.mode = 'hold';
        setIsHolding(true);
      }
    }, 220);
    press.current = {x: e.clientX, y: e.clientY, t: e.timeStamp, hold, mode: 'wait'};
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (p.mode === 'wait' && Math.hypot(dx, dy) > 10) {
      window.clearTimeout(p.hold);
      p.mode = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'pull';
    }
    if (p.mode === 'swipe') {
      const share = -dx / cardW;
      const isEdge = (at === 0 && share < 0) || (at === FRIENDS.length - 1 && share > 0);
      setShift(isEdge ? share * 0.25 : share);
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    window.clearTimeout(p.hold);
    setIsHolding(false);
    setShift(null);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (e.type === 'pointercancel') return;
    if (p.mode === 'wait') {
      const box = e.currentTarget.getBoundingClientRect();
      if ((e.clientX - box.left) / box.width < 0.32) back();
      else next();
    } else if (p.mode === 'swipe') {
      const speed = -dx / Math.max(1, e.timeStamp - p.t);
      const want = -dx / cardW + speed * 0.5;
      if (want > 0.35 && at < FRIENDS.length - 1) openFriend(at + 1);
      else if (want < -0.35 && at > 0) openFriend(at - 1);
    } else if (p.mode === 'pull' && dy > 90) {
      setIsHome(true);
    }
  };

  // ---- replies ----
  const react = (glyph: string) => {
    burstKey.current += 1;
    setBurst({key: burstKey.current, glyph});
    setSent(prev => ({...prev, [friend.id]: glyph}));
    setNotice(\`Sent \${glyph} to \${firstName(friend)}\`);
    inputRef.current?.blur();
  };
  const sendReply = () => {
    if (!reply.trim()) return;
    setSent(prev => ({...prev, [friend.id]: '💬'}));
    setNotice(\`Reply sent to \${firstName(friend)}\`);
    setReply('');
    inputRef.current?.blur();
  };

  // ---- geometry ----
  const cardH = isWide ? Math.min(size.h - 48, 880) : size.h;
  const cardW = isWide ? Math.round((cardH * 9) / 16) : size.w;
  const SMALL = 0.42;
  const place = (offset: number) => {
    if (!isWide) return isCalm ? \`translateX(\${offset * 100}%)\` : \`translateZ(\${-cardW / 2}px) rotateY(\${offset * 90}deg) translateZ(\${cardW / 2}px)\`;
    const near = clampTo(offset, -1, 1);
    const far = offset - near;
    const x = near * (cardW / 2 + 84 + (cardW * SMALL) / 2) + far * (cardW * SMALL + 20);
    return \`translateX(\${x}px) scale(\${1 - Math.abs(near) * (1 - SMALL)})\`;
  };
  const totalFresh = FRIENDS.reduce((sum, item) => sum + item.frames.filter(f => !seen.has(f.id)).length, 0);

  return (
    <div style={palette} {...stylex.props(s.page, isWide && s.pageWide)}>
      {isWide && (
        <nav aria-label="Friends" {...stylex.props(s.rail)}>
          <div {...stylex.props(s.brand)}>
            <DaybookMark />
            <h1 {...stylex.props(s.brandName)}>Daybook</h1>
          </div>
          <ul {...stylex.props(s.friends)}>
            {FRIENDS.map((item, i) => {
              const label = freshLabel(item, seen);
              const isOn = i === at && !isHome;
              return (
                <li key={item.id}>
                  <button type="button" aria-current={isOn} onClick={() => openFriend(i)} {...stylex.props(s.friend, isOn && s.friendOn)}>
                    <Portrait friend={item} seen={seen} size={56} />
                    <span>
                      <span {...stylex.props(s.friendName)}>{item.name}</span>
                      <span {...stylex.props(s.friendMeta, label !== 'All seen' && s.fresh)}>{label}</span>
                    </span>
                    {sent[item.id] && <span title="You replied" {...stylex.props(s.sentGlyph)}>{sent[item.id]}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <dl {...stylex.props(s.keys)}>
            <dt {...stylex.props(s.keyCell)}><Kbd keys="left" /><Kbd keys="right" /></dt>
            <dd {...stylex.props(s.keyText)}>Back and next</dd>
            <dt {...stylex.props(s.keyCell)}><Kbd keys="up" /><Kbd keys="down" /></dt>
            <dd {...stylex.props(s.keyText)}>Change friend</dd>
            <dt {...stylex.props(s.keyCell)}><Kbd keys="space" /></dt>
            <dd {...stylex.props(s.keyText)}>Pause</dd>
          </dl>
        </nav>
      )}

      <main ref={stageRef} aria-label={isHome ? 'All friends' : \`\${friend.name}, story \${frameIndex + 1} of \${friend.frames.length}\`} {...stylex.props(s.stage, !isWide && s.cube)}>
        {size.w > 0 && (
          <div inert={isHome} {...stylex.props(s.track)}>
            {FRIENDS.map((item, i) => {
              const offset = i - at - (shift ?? 0);
              if (Math.abs(offset) > (isWide ? 2.6 : 1.4)) return null;
              const isActive = i === at;
              const index = frameOf[i];
              const shown = item.frames[index];
              const vote = votes[shown.id];
              const totals = shown.poll ? shown.poll.votes.map((n, o) => n + (vote === o ? 1 : 0)) : [];
              const sum = totals.reduce((a, b) => a + b, 0);
              return (
                <article
                  key={item.id}
                  inert={!isActive && !isWide}
                  style={{
                    width: cardW,
                    height: cardH,
                    left: (size.w - cardW) / 2,
                    top: (size.h - cardH) / 2,
                    transform: place(offset),
                    borderRadius: isWide ? (isActive ? 24 : 40) : 0,
                    zIndex: isActive ? 2 : 1,
                  }}
                  {...stylex.props(s.card, isWide && s.cardWide, shift !== null && s.cardDragged)}>
                  <Scene id={shown.scene} />
                  {isActive || !isWide ? (
                    <>
                      <div aria-hidden="true" {...stylex.props(s.shadeTop, isHolding && s.gone)} />
                      <div aria-hidden="true" {...stylex.props(s.shadeBottom, isHolding && s.gone)} />
                      {isActive && <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} {...stylex.props(s.touch)} />}
                      <div {...stylex.props(s.chrome, isHolding && s.gone)}>
                        <div aria-hidden="true" {...stylex.props(s.segments)}>
                          {item.frames.map((segment, k) => (
                            <div key={segment.id} {...stylex.props(s.segment)}>
                              <div style={{transform: \`scaleX(\${k < index ? 1 : k > index || !isActive ? 0 : progress})\`}} {...stylex.props(s.segmentFill)} />
                            </div>
                          ))}
                        </div>
                        <div {...stylex.props(s.who)}>
                          <Portrait friend={item} seen={seen} size={42} onMedia />
                          <div {...stylex.props(s.grow)}>
                            <div {...stylex.props(s.whoName)}>{item.name}</div>
                            <div {...stylex.props(s.whoAgo)}>{shown.ago}</div>
                          </div>
                          <button type="button" aria-label={isPaused ? 'Play' : 'Pause'} onClick={() => setIsPaused(value => !value)} {...stylex.props(s.tool)}>
                            <Icon icon={isPaused ? PlayIcon : PauseIcon} size="md" color="inherit" fill="currentColor" />
                          </button>
                          {!isWide && (
                            <button type="button" aria-label="Close and see all friends" onClick={() => setIsHome(true)} {...stylex.props(s.tool)}>
                              <Icon icon={XIcon} size="lg" color="inherit" />
                            </button>
                          )}
                        </div>
                        {shown.isNote ? <p {...stylex.props(s.noteText)}>{shown.text}</p> : <div {...stylex.props(s.grow)} />}
                        {isActive && notice && <div role="status" {...stylex.props(s.sent)}>{notice}</div>}
                        {!shown.isNote && <p {...stylex.props(s.caption)}>{shown.text}</p>}
                        {shown.poll && (
                          <div role="group" aria-label="Poll" {...stylex.props(s.poll)}>
                            {shown.poll.options.map((option, o) => {
                              const share = Math.round((totals[o] / sum) * 100);
                              return (
                                <button
                                  key={option}
                                  type="button"
                                  aria-label={vote === undefined ? \`Vote for \${option}\` : \`\${option}, \${share} percent\${vote === o ? ', your vote' : ''}\`}
                                  disabled={vote !== undefined}
                                  onClick={() => setVotes(prev => ({...prev, [shown.id]: o as 0 | 1}))}
                                  {...stylex.props(s.option)}>
                                  <span style={{width: vote === undefined ? '0%' : \`\${share}%\`}} {...stylex.props(s.optionFill, vote !== o && s.optionFillOther)} />
                                  <span {...stylex.props(s.above)}>{option}</span>
                                  {vote !== undefined && <span {...stylex.props(s.above)}>{share}%</span>}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <div {...stylex.props(s.replyWrap)}>
                          {isActive && isTyping && (
                            <div role="group" aria-label="Quick reactions" {...stylex.props(s.reactions)}>
                              {REACTIONS.map(item2 => (
                                <button key={item2.name} type="button" aria-label={item2.name} onPointerDown={e => e.preventDefault()} onClick={() => react(item2.glyph)} {...stylex.props(s.reaction)}>
                                  {item2.glyph}
                                </button>
                              ))}
                            </div>
                          )}
                          <form
                            onSubmit={e => {
                              e.preventDefault();
                              sendReply();
                            }}
                            {...stylex.props(s.replyRow)}>
                            <input
                              ref={isActive ? inputRef : undefined}
                              aria-label={\`Reply to \${item.name}\`}
                              placeholder={\`Reply to \${firstName(item)}\`}
                              value={isActive ? reply : ''}
                              tabIndex={isActive ? 0 : -1}
                              autoComplete="off"
                              onChange={e => setReply(e.target.value)}
                              onFocus={() => setIsTyping(true)}
                              onBlur={() => setIsTyping(false)}
                              {...stylex.props(s.replyField)}
                            />
                            {reply.trim() && isActive ? (
                              <button type="submit" aria-label="Send reply" onPointerDown={e => e.preventDefault()} {...stylex.props(s.tool)}>
                                <Icon icon={ArrowUpIcon} size="lg" color="inherit" />
                              </button>
                            ) : (
                              <button type="button" aria-label={\`Send a heart to \${firstName(item)}\`} onClick={() => react('❤️')} {...stylex.props(s.tool, sent[item.id] === '❤️' && s.liked)}>
                                <Icon icon={HeartIcon} size="lg" color="inherit" fill={sent[item.id] === '❤️' ? 'currentColor' : 'none'} />
                              </button>
                            )}
                          </form>
                        </div>
                      </div>
                      {isActive && burst && (
                        <div key={burst.key} aria-hidden="true" {...stylex.props(s.floaters)}>
                          {[8, 24, 38, 52, 66, 80, 30, 60].map((left, n) => (
                            <span key={left} style={{left: \`\${left}%\`, animationDelay: \`\${n * 70}ms\`}} {...stylex.props(s.floater)}>
                              {burst.glyph}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <button type="button" aria-label={\`Open \${item.name}\`} onClick={() => openFriend(i)} {...stylex.props(s.neighbor)}>
                      <span {...stylex.props(s.neighborInner)}>
                        <Portrait friend={item} seen={seen} size={150} onMedia />
                        <span {...stylex.props(s.neighborName)}>{firstName(item)}</span>
                        <span {...stylex.props(s.neighborAgo)}>{freshLabel(item, seen)}</span>
                      </span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {isWide && !isHome && size.w > 0 && (
          <>
            <button type="button" aria-label="Back" disabled={at === 0 && frameIndex === 0} onClick={back} style={{left: (size.w - cardW) / 2 - 64}} {...stylex.props(s.arrow)}>
              <Icon icon={ChevronLeftIcon} size="md" color="inherit" />
            </button>
            <button type="button" aria-label="Next" onClick={next} style={{left: (size.w + cardW) / 2 + 20}} {...stylex.props(s.arrow)}>
              <Icon icon={ChevronRightIcon} size="md" color="inherit" />
            </button>
          </>
        )}

        {isHome && (
          <section aria-label="All friends" {...stylex.props(s.home)}>
            <div {...stylex.props(s.homeInner)}>
              <h2 {...stylex.props(s.homeTitle)}>{totalFresh === 0 ? 'That was everyone today' : 'Today from your friends'}</h2>
              <p {...stylex.props(s.homeSub)}>{totalFresh === 0 ? 'Nothing new until someone posts again.' : \`\${totalFresh} \${totalFresh === 1 ? 'picture' : 'pictures'} you have not seen.\`}</p>
              <Button
                label={totalFresh === 0 ? 'Watch again' : 'Keep watching'}
                variant="primary"
                size="lg"
                icon={<Icon icon={totalFresh === 0 ? RotateCcwIcon : PlayIcon} size="sm" color="inherit" />}
                onClick={() => {
                  setIsPaused(false);
                  if (totalFresh === 0) {
                    setSeen(new Set());
                    goTo(0, 0);
                    return;
                  }
                  openFriend(FRIENDS.findIndex(item => item.frames.some(f => !seen.has(f.id))));
                }}
              />
              <div {...stylex.props(s.tiles)}>
                {FRIENDS.map((item, i) => {
                  const cover = item.frames.find(f => !seen.has(f.id) && !f.isNote) ?? item.frames[item.frames.length > 2 ? 1 : 0];
                  return (
                    <button key={item.id} type="button" aria-label={\`Watch \${item.name}, \${freshLabel(item, seen)}\`} onClick={() => openFriend(i)} {...stylex.props(s.tile)}>
                      <Scene id={cover.scene} />
                      <span {...stylex.props(s.tileRing)}>
                        <Portrait friend={item} seen={seen} size={48} onMedia />
                      </span>
                      <span {...stylex.props(s.tileFoot)}>
                        <span {...stylex.props(s.tileName)}>{item.name}</span>
                        <span {...stylex.props(s.tileMeta)}>{freshLabel(item, seen)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function clampTo(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value));
}
`;export{e as default};