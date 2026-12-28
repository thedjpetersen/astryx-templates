var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wedding & Portrait Photographer — the portfolio of Ines Calloway.
 *
 * Frame: one photograph fills the first screen with the header over it | a
 * filtered gallery in uneven columns | three sessions | the 2027 contact sheet
 * | a letter that writes itself | footer. The page scrolls as one document.
 *
 * Fifty-two Saturdays are the only thing this photographer sells, so the year
 * is drawn as a contact sheet: taken days are exposed frames, open days are
 * blank, and choosing one circles it in red pencil. The session, the date, and
 * the photograph a person liked all end up in the letter.
 *
 * Responsive contract:
 * - >=1024px: gallery in three columns, contact sheet thirteen frames across.
 * - 768-1023px: two gallery columns, nine frames across.
 * - <768px: two tight gallery columns, five frames across.
 *
 * Fixture policy: twelve drawn photographs and a fixed 2027 calendar. No
 * clocks, randomness, or network images. Photographs keep their own colors at
 * night, and the paper around them goes dark.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, XIcon} from 'lucide-react';

// ============= PHOTOGRAPHS =============
// Each photograph is drawn, not loaded. Depth of field comes from three shared
// blur filters, and every frame gets the same grain and corner falloff.

function Limb({d, w, c}: {d: string; w: number; c: string}) {
  return <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

function SharedDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        {[3, 9, 24].map(n => (
          <filter key={n} id={\`ic-b\${n}\`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation={n} />
          </filter>
        ))}
        <filter id="ic-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.08  0 0 0 0 0.08  0 0 0 0.75 -0.28" />
        </filter>
        <radialGradient id="ic-vig" cx="0.5" cy="0.48" r="0.75">
          <stop offset="0.55" stopColor="#0B0709" stopOpacity="0" />
          <stop offset="1" stopColor="#0B0709" stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id="ic-ridge-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2B4058" />
          <stop offset="0.45" stopColor="#8D7F86" />
          <stop offset="0.75" stopColor="#E9A877" />
          <stop offset="1" stopColor="#FBE0A6" />
        </linearGradient>
        <radialGradient id="ic-sun">
          <stop offset="0" stopColor="#FFF6D6" />
          <stop offset="0.2" stopColor="#FFE2A0" stopOpacity="0.8" />
          <stop offset="0.5" stopColor="#FFD28C" stopOpacity="0.32" />
          <stop offset="0.78" stopColor="#FFC57A" stopOpacity="0.07" />
          <stop offset="1" stopColor="#FFC57A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ic-dusk" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#16233C" />
          <stop offset="0.6" stopColor="#41506B" />
          <stop offset="1" stopColor="#8A6F6C" />
        </linearGradient>
        <linearGradient id="ic-silk" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#F8EFE2" />
          <stop offset="1" stopColor="#B99F88" />
        </linearGradient>
        <linearGradient id="ic-face-side" x1="0" x2="1">
          <stop offset="0" stopColor="#FFD9B4" />
          <stop offset="0.35" stopColor="#C98A62" />
          <stop offset="0.8" stopColor="#4A2A20" />
        </linearGradient>
        <linearGradient id="ic-cloth" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#1C6B78" />
          <stop offset="1" stopColor="#0E3642" />
        </linearGradient>
        <linearGradient id="ic-gray" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#B7B5B2" />
          <stop offset="0.72" stopColor="#DAD8D4" />
          <stop offset="1" stopColor="#A9A6A2" />
        </linearGradient>
        <linearGradient id="ic-beach" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#8FB2C6" />
          <stop offset="0.5" stopColor="#F3CDBB" />
          <stop offset="0.56" stopColor="#F7DCC4" />
          <stop offset="1" stopColor="#7F8D98" />
        </linearGradient>
        <linearGradient id="ic-pear" x1="0" x2="1" y1="0" y2="0.6">
          <stop offset="0" stopColor="#F3E27A" />
          <stop offset="0.55" stopColor="#C9B23C" />
          <stop offset="1" stopColor="#7C6A1C" />
        </linearGradient>
        <linearGradient id="ic-light" x1="0" x2="1">
          <stop offset="0" stopColor="#0B0709" stopOpacity="0" />
          <stop offset="1" stopColor="#0B0709" stopOpacity="0.62" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Ridge() {
  return (
    <>
      <rect width="1600" height="1000" fill="url(#ic-ridge-sky)" />
      <circle cx="1130" cy="560" r="560" fill="url(#ic-sun)" />
      <circle cx="1130" cy="560" r="46" fill="#FFF9E4" filter="url(#ic-b9)" />
      <g filter="url(#ic-b9)">
        <path d="M0 250 Q240 210 460 262 T900 226 Q980 230 1100 206 V222 Q920 262 700 268 T0 282Z" fill="#E7B195" opacity="0.5" />
        <path d="M900 330 Q1200 296 1600 336 V352 Q1240 330 900 346Z" fill="#FFD9AE" opacity="0.6" />
      </g>
      <g filter="url(#ic-b3)">
        <path d="M0 640 L180 560 L330 612 L520 520 L700 600 L880 556 L1040 610 L1260 540 L1440 606 L1600 556 V1000 H0Z" fill="#B98577" />
        <path d="M0 700 L240 632 L420 690 L640 610 L860 690 L1060 660 L1300 700 L1600 640 V1000 H0Z" fill="#8A6167" />
      </g>
      <path d="M0 780 L260 716 L520 776 L760 720 L1000 780 L1300 752 L1600 790 V1000 H0Z" fill="#574351" />
      <path d="M0 900 Q420 830 760 838 Q1060 834 1240 846 Q1420 860 1600 900 V1000 H0Z" fill="#241A24" />
      {Array.from({length: 90}, (_, i) => (
        <path key={i} d={\`M\${i * 18} \${902 - Math.sin((i / 90) * 3.1) * 62} q\${(i % 5) - 2} -\${14 + ((i * 7) % 18)} \${((i * 5) % 14) - 4} -\${26 + ((i * 11) % 26)}\`} stroke={i % 3 ? '#241A24' : '#8A5C48'} strokeWidth="2" fill="none" />
      ))}
      <g transform="translate(1070 842)">
        <path d="M-6 -196 Q-60 -210 -150 -176 Q-230 -146 -300 -170 Q-240 -110 -150 -110 Q-70 -112 -22 -150Z" fill="#FFF1D2" opacity="0.62" />
        <path d="M-26 -150 Q-34 -96 -60 -44 Q-88 0 -132 8 H14 Q8 -60 -2 -148Z" fill="#F4DFC6" />
        <path d="M-26 -150 Q-34 -96 -60 -44 Q-88 0 -132 8 H-70 Q-36 -50 -16 -150Z" fill="#CDAA96" />
        <ellipse cx="-12" cy="-176" rx="13" ry="16" fill="#B87E61" />
        <path d="M-26 -172 Q-32 -198 -10 -196 Q4 -196 2 -184 Q-10 -186 -14 -170Z" fill="#4A2A22" />
        <Limb d="M-12 -142 L16 -124 L40 -146" w={8} c="#C58F70" />
        <path d="M18 -158 Q34 -166 52 -156 Q58 -110 52 -76 H18 Q14 -112 18 -158Z" fill="#241A24" />
        <Limb d="M26 -78 L24 4 M44 -78 L48 4" w={15} c="#241A24" />
        <Limb d="M24 -148 L4 -118 L-18 -112" w={11} c="#30232F" />
        <ellipse cx="26" cy="-180" rx="13" ry="16" fill="#9A6148" />
        <path d="M14 -186 Q14 -202 30 -200 Q44 -198 40 -172 Q34 -184 14 -186Z" fill="#1A1218" />
        <path d="M54 -154 Q60 -112 54 -76 M41 -172 Q40 -166 34 -164 M54 -74 L54 0" stroke="#FFE2A0" strokeWidth="2.6" fill="none" opacity="0.9" />
      </g>
    </>
  );
}

const LIGHTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function Supper() {
  return (
    <>
      <rect width="1200" height="800" fill="url(#ic-dusk)" />
      <g filter="url(#ic-b24)">
        <path d="M0 420 Q60 210 190 250 Q260 140 380 250 Q470 170 560 290 Q640 190 760 270 Q880 150 980 260 Q1100 190 1200 300 V520 H0Z" fill="#101A22" />
        <ellipse cx="600" cy="560" rx="560" ry="130" fill="#D98A4E" opacity="0.4" />
      </g>
      {[0, 1, 2].map(row => (
        <g key={row} filter={row === 0 ? 'url(#ic-b9)' : 'url(#ic-b3)'}>
          <path d={\`M-20 \${70 + row * 70} Q\${300 + row * 60} \${190 + row * 66} 620 \${100 + row * 76} T1230 \${60 + row * 80}\`} stroke="#0E1620" strokeWidth="2" fill="none" />
          {LIGHTS.map(i => (
            <circle key={i} cx={i * 100 + row * 22} cy={104 + row * 72 + Math.sin(i * 0.95 + row) * 34} r={15 - row * 3} fill="#FFE1A0" opacity={0.92 - row * 0.12} />
          ))}
        </g>
      ))}
      <path d="M470 430 H730 L1180 800 H20Z" fill="#EFE2D0" />
      <path d="M470 430 H600 L600 800 H20Z" fill="#CDB9A6" opacity="0.7" />
      <path d="M584 430 H616 L700 800 H500Z" fill="#4C5B3E" />
      {Array.from({length: 26}, (_, i) => (
        <circle key={i} cx={600 + ((i * 37) % 100) - 50 - (i < 9 ? ((i * 37) % 100) / 2 - 25 : 0)} cy={440 + i * 14} r={5 + i * 0.55} fill={['#F5E9DC', '#D9836A', '#8FA06B', '#F2C6B2'][i % 4]} />
      ))}
      {[[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 2], [1, 2], [-1, 3], [1, 3]].map(([side, depth]) => {
        const k = 0.55 + depth * 0.32;
        const x = 600 + side * (168 + depth * 118);
        const y = 452 + depth * 74;
        const cloth = ['#26364A', '#6E3B3A', '#E3D3BF', '#32453C'][(depth + (side > 0 ? 1 : 0)) % 4];
        return (
          <g key={\`\${side}-\${depth}\`} transform={\`translate(\${x} \${y}) scale(\${k * side} \${k})\`} filter={depth === 0 ? 'url(#ic-b3)' : undefined}>
            <path d="M-34 90 Q-40 8 -4 0 Q42 4 46 96Z" fill={cloth} />
            <Limb d="M-10 26 L-46 60 L-74 58" w={14} c={cloth} />
            <circle cx="-6" cy="-24" r="22" fill={['#C98E6A', '#6E432E', '#E3B08A', '#8C5A3F'][(depth * 2 + (side > 0 ? 1 : 0)) % 4]} />
            <path d="M-20 -40 Q0 -58 18 -38 Q26 -8 12 0 Q10 -26 -20 -40Z" fill={['#2A1812', '#120D0C', '#7A4A24', '#C8B49A'][(depth + (side > 0 ? 2 : 0)) % 4]} />
          </g>
        );
      })}
      {[[560, 500, 1], [650, 556, 1.3], [520, 628, 1.7], [694, 706, 2.1]].map(([x, y, k]) => (
        <g key={x} transform={\`translate(\${x} \${y}) scale(\${k})\`}>
          <circle r="34" cy="-20" fill="#FFCF82" opacity="0.4" filter="url(#ic-b9)" />
          <rect x="-4" y="-12" width="8" height="24" fill="#FBF3E4" />
          <path d="M0 -14 Q-6 -22 0 -32 Q6 -22 0 -14Z" fill="#FFF3C8" />
        </g>
      ))}
    </>
  );
}

function Rose({x, y, r, a, b, c}: {x: number; y: number; r: number; a: string; b: string; c: string}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <circle r={r} fill={a} />
      <path d={\`M\${-r} 0 A\${r} \${r} 0 0 0 \${r * 0.5} \${r * 0.86} Q0 \${r * 0.6} \${-r * 0.5} \${r * 0.1}Z\`} fill={c} opacity="0.55" />
      <circle r={r * 0.68} cx={r * 0.06} cy={-r * 0.06} fill={b} />
      <path d={\`M\${-r * 0.5} \${-r * 0.1} A\${r * 0.5} \${r * 0.5} 0 1 1 \${r * 0.24} \${r * 0.4} M\${-r * 0.22} \${r * 0.16} A\${r * 0.28} \${r * 0.28} 0 1 1 \${r * 0.24} \${r * 0.04}\`} stroke={c} strokeWidth={r * 0.1} fill="none" strokeLinecap="round" />
    </g>
  );
}

const ROSES: [number, number, number, number][] = [
  [250, 430, 62, 0], [360, 360, 74, 1], [490, 370, 66, 2], [590, 450, 58, 0], [300, 540, 70, 2], [430, 480, 86, 0], [560, 570, 68, 1], [226, 620, 48, 1], [390, 620, 72, 3], [500, 668, 56, 2], [632, 640, 44, 3], [320, 700, 44, 0],
];
const ROSE_TONES = [
  ['#F3D9C9', '#FAEADF', '#C99C88'],
  ['#C4513F', '#D9705A', '#7E2A20'],
  ['#EFB49B', '#F6CDB8', '#B9705A'],
  ['#7C2F3A', '#9A4450', '#451620'],
];

function Bouquet() {
  return (
    <>
      <rect width="800" height="1200" fill="url(#ic-silk)" />
      <g filter="url(#ic-b9)">
        <path d="M120 0 Q180 500 60 1200 H160 Q260 560 200 0Z M420 0 Q470 600 380 1200 H470 Q540 600 500 0Z M660 0 Q690 520 640 1200 H760 Q780 500 740 0Z" fill="#8C6F5B" opacity="0.34" />
      </g>
      <path d="M330 700 Q360 960 340 1200 H460 Q450 940 490 700Z" fill="#46573A" />
      <path d="M372 720 Q392 960 384 1200 M430 720 Q426 960 432 1200" stroke="#27331F" strokeWidth="8" fill="none" />
      {[[150, 470, -60], [190, 340, -34], [330, 240, -10], [520, 236, 14], [650, 340, 42], [710, 540, 74], [170, 720, -110], [660, 740, 108], [440, 220, 2]].map(([x, y, turn]) => (
        <path key={\`\${x}\`} d="M0 90 Q-44 20 0 -78 Q44 20 0 90Z" transform={\`translate(\${x} \${y}) rotate(\${turn})\`} fill={x % 3 ? '#5D7049' : '#3E5035'} />
      ))}
      {ROSES.map(([x, y, r, tone]) => (
        <Rose key={\`\${x}\`} x={x} y={y} r={r} a={ROSE_TONES[tone][0]} b={ROSE_TONES[tone][1]} c={ROSE_TONES[tone][2]} />
      ))}
      {[[470, 290], [270, 330], [660, 540], [200, 540], [560, 750], [420, 730]].map(([x, y]) => (
        <g key={\`\${x}\`} fill="#FFF9EE">
          <circle cx={x} cy={y} r="13" />
          <circle cx={x + 26} cy={y - 20} r="10" />
          <circle cx={x - 18} cy={y - 24} r="9" />
        </g>
      ))}
      <path d="M300 860 Q400 820 500 852 L506 938 Q400 978 296 940Z" fill="#F7EDE0" />
      <path d="M330 940 Q300 1060 326 1180 M470 936 Q520 1050 486 1190" stroke="#F7EDE0" strokeWidth="18" fill="none" />
      <path d="M800 900 Q640 880 540 862 Q470 838 440 860 Q430 880 470 888 Q420 892 414 916 Q414 934 460 928 Q420 940 428 962 Q440 976 480 964 Q450 984 470 1000 Q520 1010 580 990 Q700 990 800 1040Z" fill="#D9A27E" />
      <path d="M0 960 Q140 900 260 894 Q330 868 356 886 Q364 902 326 912 Q376 914 380 936 Q376 952 332 946 Q368 960 356 980 Q340 990 300 978 Q200 1000 120 1050 L0 1110Z" fill="#8A5A41" />
      <circle cx="452" cy="906" r="8" fill="none" stroke="#F0D48A" strokeWidth="5" />
      <rect width="800" height="1200" fill="url(#ic-light)" opacity="0.5" />
    </>
  );
}

function Doorway() {
  return (
    <>
      <rect width="800" height="1200" fill="#15100F" />
      <path d="M250 860 V420 Q250 250 400 230 Q550 250 550 420 V860Z" fill="#FFF3D8" filter="url(#ic-b24)" />
      <path d="M262 860 V424 Q262 262 400 244 Q538 262 538 424 V860Z" fill="#FFE9BF" />
      <g filter="url(#ic-b9)">
        <path d="M262 700 Q320 640 380 690 Q440 630 538 700 V860 H262Z" fill="#B7B87A" />
        <circle cx="300" cy="600" r="70" fill="#A8AE6C" />
        <circle cx="520" cy="610" r="58" fill="#C3BF80" />
      </g>
      <path d="M190 880 V410 Q190 190 400 166 Q610 190 610 410 V880 H560 V420 Q560 240 400 220 Q240 240 240 420 V880Z" fill="#4A3A33" />
      <path d="M240 880 V420 Q240 240 400 220 Q560 240 560 420 V880 H546 V424 Q546 254 400 236 Q254 254 254 424 V880Z" fill="#C49A6E" />
      <path d="M262 860 H538 L760 1200 H40Z" fill="#E9BE86" opacity="0.85" filter="url(#ic-b9)" />
      <path d="M262 860 H538 L640 1200 H160Z" fill="#FFE3B2" opacity="0.6" filter="url(#ic-b24)" />
      {[0, 1, 2].map(i => (
        <g key={i} opacity={1 - i * 0.1}>
          <path d={\`M0 \${930 + i * 96} H\${200 - i * 46} V\${1000 + i * 110} H0Z\`} fill="#2B1F1B" />
          <path d={\`M0 \${930 + i * 96} H\${200 - i * 46} v10 H0Z\`} fill="#A87A52" />
          <path d={\`M800 \${930 + i * 96} H\${600 + i * 46} V\${1000 + i * 110} H800Z\`} fill="#2B1F1B" />
          <path d={\`M800 \${930 + i * 96} H\${600 + i * 46} v10 H800Z\`} fill="#A87A52" />
        </g>
      ))}
      <g transform="translate(396 910) scale(1.25)">
        <ellipse cx="0" cy="10" rx="110" ry="12" fill="#5A3520" opacity="0.6" filter="url(#ic-b3)" />
        <path d="M-58 -150 Q-84 -40 -110 6 H-2 Q-12 -80 -28 -150Z" fill="#DCC2A4" />
        <path d="M-58 -150 Q-84 -40 -110 6 H-76 Q-54 -80 -46 -150Z" fill="#FFF3DC" />
        <path d="M-52 -196 Q-90 -120 -104 -40 Q-70 -80 -50 -150Z" fill="#FFF6E4" opacity="0.6" />
        <circle cx="-42" cy="-176" r="17" fill="#6E4633" />
        <path d="M-60 -176 Q-60 -198 -40 -196 Q-24 -194 -26 -176 Q-40 -188 -60 -176Z" fill="#241512" />
        <path d="M10 -156 Q34 -166 60 -154 L58 -70 H12Z" fill="#1A1516" />
        <Limb d="M24 -74 L22 4 M46 -74 L50 4" w={19} c="#1A1516" />
        <Limb d="M16 -140 L-6 -104 L-26 -96" w={13} c="#1A1516" />
        <Limb d="M-34 -138 L-18 -108 L-14 -92" w={9} c="#6E4633" />
        <circle cx="34" cy="-182" r="17" fill="#8C5A41" />
        <path d="M16 -182 Q18 -204 38 -202 Q56 -198 50 -174 Q40 -188 16 -182Z" fill="#150E0D" />
        <path d="M60 -152 L58 -70 L58 2" stroke="#FFE3B2" strokeWidth="3" fill="none" />
      </g>
    </>
  );
}

function Window() {
  return (
    <>
      <rect width="800" height="1000" fill="#1F211B" />
      <ellipse cx="40" cy="380" rx="420" ry="560" fill="#8E8A6B" opacity="0.55" filter="url(#ic-b24)" />
      <g filter="url(#ic-b9)">
        <path d="M0 0 H70 V1000 H0Z" fill="#F7EBCB" />
        <path d="M70 0 H92 V1000 H70Z" fill="#3A3A2E" />
      </g>
      <path d="M476 300 Q470 180 600 190 Q720 214 706 360 Q700 470 636 540 Q560 560 540 520Z" fill="#1B100D" />
      <path d="M170 1000 Q190 830 350 770 L440 740 H590 Q730 790 780 1000Z" fill="#5B2B2B" />
      <path d="M170 1000 Q190 830 350 770 L400 756 Q300 860 290 1000Z" fill="#A8544A" />
      <path d="M430 600 Q440 700 410 762 Q480 820 580 760 Q560 640 622 480 L480 480Z" fill="url(#ic-face-side)" />
      <path d="M430 236 C388 252 356 296 350 344 C348 362 351 372 346 386 C338 406 318 434 304 458 C299 470 308 479 324 481 C332 483 333 491 329 501 C319 509 317 519 325 525 C329 529 327 532 323 536 C318 545 322 556 333 560 C339 564 335 574 335 584 C333 606 350 625 382 626 C430 628 470 600 500 560 L610 520 Q650 380 580 280 Q520 220 430 236Z" fill="url(#ic-face-side)" />
      <path d="M430 236 C388 252 356 296 350 344 C348 362 351 372 346 386 C338 406 318 434 304 458" stroke="#FFF0D4" strokeWidth="5" fill="none" opacity="0.8" />
      <path d="M356 384 Q384 366 416 380" stroke="#24130E" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M362 418 Q384 408 406 424 Q386 432 366 428Z" fill="#24130E" />
      <path d="M364 416 L350 408 M374 412 L364 400" stroke="#24130E" strokeWidth="4" strokeLinecap="round" />
      <path d="M324 524 Q344 520 358 528 Q342 536 324 534Z" fill="#7E2F28" />
      <path d="M420 226 Q470 160 580 196 Q690 240 676 390 Q664 500 600 548 Q590 470 540 440 Q500 420 508 360 Q470 330 440 262Z" fill="#1B100D" />
      <path d="M516 420 Q548 408 552 450 Q548 494 520 488Z" fill="#8A543B" />
      <circle cx="528" cy="506" r="9" fill="#F2D79A" />
      <path d="M440 236 Q520 196 600 230 M452 254 Q540 220 640 290" stroke="#6B4632" strokeWidth="5" fill="none" opacity="0.7" />
    </>
  );
}

function Fisherman() {
  return (
    <>
      <rect width="800" height="1000" fill="url(#ic-cloth)" />
      <g filter="url(#ic-b24)">
        <ellipse cx="230" cy="300" rx="260" ry="300" fill="#3E9AA3" opacity="0.6" />
        <path d="M500 0 Q560 400 480 1000 H800 V0Z" fill="#06222B" opacity="0.5" />
      </g>
      <path d="M60 1000 Q80 800 270 740 H530 Q720 800 740 1000Z" fill="#D9CDB6" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
        <path key={i} d={\`M\${130 + i * 66} 1000 Q\${190 + i * 52} 860 \${250 + i * 38} 760\`} stroke="#A7977C" strokeWidth="8" strokeDasharray="14 9" fill="none" />
      ))}
      <path d="M268 700 Q400 780 532 700 L546 770 Q400 850 254 770Z" fill="#C6B89E" />
      <path d="M286 620 H514 V720 Q400 790 286 720Z" fill="#9A6248" />
      <circle cx="244" cy="452" r="34" fill="#B77A5A" />
      <circle cx="556" cy="452" r="34" fill="#7C4A36" />
      <path d="M250 420 Q246 250 400 244 Q554 250 550 420 Q556 600 400 690 Q244 600 250 420Z" fill="#CB8E6C" />
      <path d="M258 470 Q250 700 400 806 Q550 700 542 470 Q524 548 474 548 Q400 520 326 548 Q276 548 258 470Z" fill="#EFE8DC" />
      <path d="M330 556 Q400 522 470 556 Q440 582 400 572 Q360 582 330 556Z" fill="#FFFFFF" />
      <path d="M366 586 Q400 600 434 586" stroke="#8C4A3C" strokeWidth="8" fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5, 6].map(i => (
        <path key={i} d={\`M\${296 + i * 35} \${612 + (3 - Math.abs(3 - i)) * 12} q\${(3 - i) * 5} 60 \${(3 - i) * 9} 106\`} stroke="#C9BEAC" strokeWidth="5" fill="none" strokeLinecap="round" />
      ))}
      <path d="M296 408 q34 -20 70 -2 M434 406 q38 -18 70 2" stroke="#EFE8DC" strokeWidth="14" fill="none" strokeLinecap="round" />
      <path d="M308 446 q26 -16 54 0 q-26 14 -54 0Z M438 446 q28 -16 54 0 q-28 14 -54 0Z" fill="#F4EADC" />
      <circle cx="336" cy="445" r="9" fill="#23404A" />
      <circle cx="466" cy="445" r="9" fill="#23404A" />
      <path d="M400 440 Q420 500 398 516 Q382 520 372 512" stroke="#7E4732" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M288 474 q-14 10 -22 6 M512 474 q14 10 22 6 M300 366 q100 -18 200 0" stroke="#8A5540" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M232 352 Q226 210 400 200 Q574 210 568 352 Q400 300 232 352Z" fill="#26313A" />
      <path d="M226 340 Q400 286 574 340 L578 384 Q400 330 222 384Z" fill="#37454F" />
      <rect width="800" height="1000" fill="url(#ic-light)" />
    </>
  );
}

function Dancer() {
  const skin = '#8A5237';
  return (
    <>
      <rect width="1000" height="1000" fill="url(#ic-gray)" />
      <ellipse cx="520" cy="900" rx="260" ry="26" fill="#3A3634" opacity="0.42" filter="url(#ic-b9)" />
      <path d="M470 380 Q300 250 150 330 Q60 390 30 540 Q130 450 220 470 Q160 560 180 690 Q260 540 380 520 Q440 500 500 440Z" fill="#C22B26" />
      <path d="M470 380 Q300 290 180 370 Q90 430 30 540 Q150 430 260 440 Q380 440 500 440Z" fill="#E2503F" />
      <path d="M220 470 Q300 440 420 440 Q300 500 180 690 Q160 560 220 470Z" fill="#8E1719" />
      <Limb d="M520 560 L390 640 L250 610" w={46} c={skin} />
      <Limb d="M390 640 L230 604" w={34} c={skin} />
      <Limb d="M540 560 L690 620 L800 760" w={46} c={skin} />
      <Limb d="M700 626 L812 776" w={33} c={skin} />
      <path d="M230 604 L170 580 L232 584Z M812 776 L858 836 L800 786Z" fill={skin} stroke={skin} strokeWidth="18" strokeLinejoin="round" />
      <path d="M470 560 Q470 460 482 376 Q530 350 584 380 Q572 470 592 566 Q530 610 470 560Z" fill="#C22B26" />
      <path d="M544 366 Q584 380 584 380 Q572 470 592 566 Q560 592 540 590 Q560 480 544 366Z" fill="#8E1719" />
      <Limb d="M488 384 L380 320 L320 210" w={23} c={skin} />
      <Limb d="M578 386 L700 330 L790 236" w={23} c={skin} />
      <Limb d="M534 370 L540 322" w={30} c={skin} />
      <ellipse cx="548" cy="282" rx="38" ry="46" fill={skin} transform="rotate(12 548 282)" />
      <path d="M508 270 Q510 218 566 226 Q600 236 594 268 Q560 252 532 268 Q522 292 508 270Z" fill="#17100E" />
      <circle cx="586" cy="222" r="25" fill="#17100E" />
      <path d="M320 210 l-10 -30 M790 236 l22 -24" stroke={skin} strokeWidth="13" strokeLinecap="round" />
      <path d="M596 392 L700 342 L780 262 M602 574 L700 616 L790 726" stroke="#E0A583" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.7" />
    </>
  );
}

function Runner({x, y, k, coat, flip}: {x: number; y: number; k: number; coat: string; flip: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${k * flip} \${k})\`}>
      <Limb d="M4 -70 L38 -44 L30 -4 L46 0" w={15} c="#2C2A33" />
      <Limb d="M-4 -70 L-26 -34 L-62 -30 L-68 -40" w={15} c="#2C2A33" />
      <path d="M-22 -66 Q-24 -120 -6 -140 Q22 -142 24 -110 Q28 -86 24 -62Z" fill={coat} />
      <Limb d="M8 -126 L38 -104 L58 -128" w={12} c={coat} />
      <Limb d="M-6 -126 L-38 -104 L-46 -76" w={12} c={coat} />
      <circle cx="12" cy="-162" r="19" fill="#C08A6A" />
      <path d="M-8 -160 Q-10 -188 14 -186 Q32 -182 30 -168 Q10 -174 2 -150 Q-20 -148 -34 -160 Q-18 -164 -8 -160Z" fill="#5A3422" />
    </g>
  );
}

function Beach() {
  return (
    <>
      <rect width="1200" height="800" fill="url(#ic-beach)" />
      <g filter="url(#ic-b9)">
        <path d="M0 160 Q260 130 520 170 T1200 140 V166 Q900 190 600 190 T0 190Z" fill="#FFF1E6" opacity="0.8" />
        <path d="M200 270 Q560 240 1000 280 V292 Q560 266 200 284Z" fill="#FFF1E6" opacity="0.8" />
      </g>
      <rect y="396" width="1200" height="58" fill="#6F92A3" />
      <path d="M0 452 Q200 438 400 454 T800 450 T1200 456 V478 Q900 462 600 480 T0 474Z" fill="#FDF6EE" />
      <path d="M0 470 Q300 462 640 484 T1200 470 V800 H0Z" fill="#C9B0A2" />
      <path d="M0 520 Q320 500 700 530 T1200 520 V600 Q800 570 420 590 T0 580Z" fill="#E9D3C6" opacity="0.8" />
      <g opacity="0.36" filter="url(#ic-b3)">
        <g transform="translate(0 1290) scale(1 -1)">
          <Runner x={520} y={640} k={1.25} coat="#D9A43A" flip={1} />
          <Runner x={760} y={650} k={1.0} coat="#B8432B" flip={1} />
        </g>
      </g>
      <Runner x={520} y={640} k={1.25} coat="#E9B348" flip={1} />
      <Runner x={760} y={650} k={1.0} coat="#C9482E" flip={1} />
      {[[590, 640], [470, 650], [820, 652], [700, 660]].map(([x, y]) => (
        <path key={x} d={\`M\${x} \${y} l-14 -26 M\${x + 14} \${y} l6 -22 M\${x + 28} \${y + 2} l22 -14\`} stroke="#FDF6EE" strokeWidth="4" strokeLinecap="round" />
      ))}
      <path d="M160 250 q18 -16 32 0 q14 -16 32 0 M260 210 q13 -12 24 0 q11 -12 24 0 M980 196 q13 -12 24 0 q11 -12 24 0" stroke="#4A5661" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  );
}

function Pears() {
  return (
    <>
      <rect width="800" height="1000" fill="#E79A8A" />
      <path d="M0 0 H470 L800 420 V640 H0Z" fill="#F4B7A3" />
      <rect y="640" width="800" height="360" fill="#F2C48D" />
      <path d="M0 640 H800 V664 H0Z" fill="#C98F5C" />
      <g fill="#A4583F" opacity="0.75">
        <path d="M250 806 Q420 760 620 700 L800 640 V730 L640 800 Q440 870 270 846Z" />
        <path d="M470 830 Q640 790 800 736 V826 Q660 880 500 868Z" />
      </g>
      <path d="M600 300 H740 L722 700 Q670 716 618 700Z" fill="#FFFFFF" opacity="0.3" />
      <path d="M607 440 H733 L722 700 Q670 716 618 700Z" fill="#CDE6EA" opacity="0.62" />
      <path d="M600 300 H740 L722 700 Q670 716 618 700Z" fill="none" stroke="#FFFFFF" strokeWidth="6" opacity="0.8" />
      <ellipse cx="670" cy="440" rx="63" ry="10" fill="#FFFFFF" opacity="0.7" />
      <path d="M622 320 L634 680" stroke="#FFFFFF" strokeWidth="10" opacity="0.75" strokeLinecap="round" />
      <path d="M640 440 L690 700" stroke="#C23B2A" strokeWidth="9" />
      <path d="M612 250 L642 440" stroke="#C23B2A" strokeWidth="9" />
      <path d="M250 330 Q316 330 322 420 Q326 500 380 570 Q440 680 380 780 Q320 850 230 846 Q130 840 96 756 Q70 660 136 566 Q180 500 180 420 Q186 330 250 330Z" fill="url(#ic-pear)" />
      <path d="M140 640 Q150 580 192 530" stroke="#FFF7C4" strokeWidth="22" strokeLinecap="round" fill="none" opacity="0.8" />
      <path d="M250 336 Q246 280 290 236" stroke="#4A2E16" strokeWidth="12" strokeLinecap="round" fill="none" />
      <path d="M262 290 Q340 210 420 250 Q360 320 262 290Z" fill="#54713C" />
      <g transform="translate(470 836) rotate(74)">
        <path d="M0 -250 Q50 -246 54 -180 Q58 -124 96 -76 Q134 0 90 70 Q50 112 -4 110 Q-70 108 -100 60 Q-130 -8 -88 -76 Q-52 -124 -52 -180 Q-46 -246 0 -250Z" fill="#B8452E" />
        <path d="M0 -250 Q50 -246 54 -180 Q58 -124 96 -76 Q134 0 90 70 Q70 92 40 102 Q70 0 20 -100 Q-6 -180 0 -250Z" fill="#7A2318" opacity="0.7" />
        <path d="M0 -246 Q-6 -290 20 -320" stroke="#4A2E16" strokeWidth="11" strokeLinecap="round" fill="none" />
      </g>
    </>
  );
}

function Stairs() {
  return (
    <>
      <rect width="800" height="1200" fill="#5B9CC4" />
      <path d="M0 0 H800 V420 L0 60Z" fill="#7DB4D3" opacity="0.6" />
      <path d="M0 330 L560 1010 V1200 H0Z" fill="#EFE7DB" />
      <path d="M560 1010 L800 1200 H560Z" fill="#B8AC9C" />
      {Array.from({length: 11}, (_, i) => (
        <g key={i}>
          <path d={\`M\${40 + i * 66} \${300 + i * 78} h70 v78 h-70Z\`} fill="#8D8274" />
          <path d={\`M\${40 + i * 66} \${300 + i * 78} h96 l-26 26 h-70Z\`} fill="#FFFAF0" />
          <path d={\`M\${106 + i * 66} \${326 + i * 78} v52 l26 -26 v-52Z\`} fill="#C8BBA9" />
        </g>
      ))}
      <path d="M0 300 H40 V378 L770 1200 H0Z" fill="#EFE7DB" />
      <path d="M0 640 L460 1200 H0Z" fill="#A89C8C" opacity="0.6" />
      <path d="M800 160 V1200 H700 V60Z" fill="#F6EFE4" />
      <path d="M700 60 V1200 H664 V20Z" fill="#9F9485" />
      <g transform="translate(418 716)">
        <path d="M0 2 L210 118 L250 104 L60 -30Z" fill="#4E463D" opacity="0.5" />
        <Limb d="M-10 -100 L-16 -46 L-6 0" w={20} c="#23252B" />
        <Limb d="M12 -100 L34 -56 L62 -78" w={20} c="#23252B" />
        <path d="M-40 -84 Q-46 -190 -22 -238 Q8 -252 34 -236 Q52 -180 58 -86 Q8 -70 -40 -84Z" fill="#F2B632" />
        <path d="M14 -244 Q34 -238 34 -236 Q52 -180 58 -86 Q36 -80 22 -78 Q34 -170 14 -244Z" fill="#C58618" />
        <Limb d="M-22 -222 L-50 -168 L-34 -120" w={20} c="#DDA024" />
        <circle cx="8" cy="-272" r="26" fill="#A76B4C" />
        <path d="M-20 -270 Q-24 -308 10 -306 Q40 -304 36 -270 Q30 -238 14 -244 Q20 -280 -20 -270Z" fill="#2A1712" />
      </g>
    </>
  );
}

function Pool() {
  return (
    <>
      <rect width="1000" height="1000" fill="#3FB4BE" />
      <g stroke="#B9F0EC" strokeWidth="5" fill="none" opacity="0.5" filter="url(#ic-b3)">
        {Array.from({length: 13}, (_, i) => (
          <path key={i} d={\`M-20 \${150 + i * 66} q50 -34 100 0 t100 -6 t100 8 t100 -8 t100 4 t100 -4 t100 8 t100 -6 t100 4 t100 0 t100 -4\`} />
        ))}
      </g>
      <path d="M250 110 H278 V1000 H250Z M720 110 H748 V1000 H720Z" fill="#17606E" opacity="0.6" filter="url(#ic-b3)" />
      <rect width="1000" height="110" fill="#F3E3CF" />
      {Array.from({length: 11}, (_, i) => (
        <path key={i} d={\`M\${i * 100} 0 V88\`} stroke="#D3BCA2" strokeWidth="3" />
      ))}
      <path d="M0 88 H1000 V120 H0Z" fill="#E4694B" />
      <path d="M0 120 H1000 V146 H0Z" fill="#17606E" opacity="0.5" />
      {[484, 984].map(x => (
        <g key={x}>
          {Array.from({length: 24}, (_, i) => (
            <rect key={i} x={x} y={132 + i * 38} width="15" height="28" rx="7" fill={i % 4 < 2 ? '#F5F0E6' : '#D8432F'} />
          ))}
        </g>
      ))}
      <path d="M770 0 H890 V330 H770Z" fill="#0E4450" opacity="0.4" transform="translate(-50 46)" filter="url(#ic-b9)" />
      <path d="M770 0 H890 V300 H770Z" fill="#F7F1E6" />
      <path d="M770 200 H890 V300 H770Z" fill="#E4694B" />
      <g transform="translate(300 620) rotate(-12)">
        <g fill="#0E4450" opacity="0.38" transform="translate(-34 52)" filter="url(#ic-b9)">
          <ellipse rx="58" ry="140" />
        </g>
        <Limb d="M-22 118 L-30 230 L-22 320" w={34} c="#C78B67" />
        <Limb d="M22 118 L34 226 L26 310" w={34} c="#C78B67" />
        <path d="M-52 -86 Q-44 30 -44 130 Q0 150 44 130 Q44 30 52 -86 Q0 -110 -52 -86Z" fill="#C78B67" />
        <path d="M-46 40 Q0 60 46 40 L44 134 Q0 154 -44 134Z" fill="#1D2B4A" />
        <Limb d="M-46 -76 L-96 -150 L-66 -236" w={26} c="#C78B67" />
        <Limb d="M46 -76 L120 -20 L134 80" w={26} c="#C78B67" />
        <circle cy="-140" r="41" fill="#D8432F" />
        <path d="M-24 -166 Q0 -184 22 -168" stroke="#FFB09C" strokeWidth="7" fill="none" strokeLinecap="round" />
        <path d="M-90 -260 q-40 -20 -70 0 M150 100 q40 30 30 70 M-40 340 q-30 40 -70 40 M50 330 q20 50 60 56" stroke="#EFFFFC" strokeWidth="10" fill="none" strokeLinecap="round" opacity="0.85" />
      </g>
    </>
  );
}

function Diner() {
  return (
    <>
      <rect width="1200" height="800" fill="#0C1630" />
      <path d="M0 0 H1200 V240 H0Z" fill="#13234A" />
      <g filter="url(#ic-b9)">
        {[[60, 90], [130, 150], [1080, 80], [1150, 170], [1020, 150]].map(([x, y]) => (
          <rect key={x} x={x} y={y} width="34" height="44" fill="#F0B968" opacity="0.6" />
        ))}
      </g>
      <rect x="170" y="210" width="860" height="350" rx="26" fill="#A9B6C4" />
      <rect x="170" y="210" width="860" height="52" rx="26" fill="#E5ECF2" />
      <rect x="170" y="276" width="860" height="14" fill="#C9372C" />
      <rect x="206" y="306" width="788" height="186" fill="#FFD88F" />
      <rect x="206" y="306" width="788" height="70" fill="#FFECBE" />
      {[300, 460, 620, 780, 940].map((x, i) => (
        <g key={x}>
          <path d={\`M\${x} 306 V340\`} stroke="#7A4A2A" strokeWidth="3" />
          <path d={\`M\${x - 24} 356 Q\${x} 326 \${x + 24} 356Z\`} fill={i % 2 ? '#C9372C' : '#1E6B70'} />
        </g>
      ))}
      <rect x="206" y="446" width="788" height="46" fill="#8A3B28" />
      {[[330, '#26364A', '#2A1812'], [520, '#C9A24A', '#7A4A24'], [590, '#6E3B3A', '#120D0C'], [850, '#32453C', '#C8B49A']].map(([x, coat, hair]) => (
        <g key={String(x)}>
          <path d={\`M\${Number(x) - 34} 470 Q\${Number(x) - 34} 404 \${x} 402 Q\${Number(x) + 34} 404 \${Number(x) + 34} 470Z\`} fill={String(coat)} />
          <circle cx={Number(x)} cy="384" r="19" fill={String(hair)} />
        </g>
      ))}
      <path d="M401 306 V492 M600 306 V492 M799 306 V492" stroke="#5F6E7E" strokeWidth="9" />
      <rect x="170" y="492" width="860" height="68" fill="#7A8898" />
      <path d="M170 512 H1030 M170 532 H1030" stroke="#CBD6E0" strokeWidth="4" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M470 100 V180 M470 100 H520 M470 140 H512 M470 180 H520 M560 180 L590 100 L620 180 M572 152 H608 M650 100 H716 M683 100 V180" stroke="#FF5A48" strokeWidth="24" opacity="0.5" filter="url(#ic-b9)" />
        <path d="M470 100 V180 M470 100 H520 M470 140 H512 M470 180 H520 M560 180 L590 100 L620 180 M572 152 H608 M650 100 H716 M683 100 V180" stroke="#FFD0C4" strokeWidth="8" />
      </g>
      <rect y="560" width="1200" height="240" fill="#141B2E" />
      <g filter="url(#ic-b9)">
        <rect x="220" y="580" width="760" height="150" fill="#F2B45E" opacity="0.42" />
        {[270, 380, 470, 600, 720, 850, 940].map((x, i) => (
          <rect key={x} x={x} y="566" width={26 + (i % 3) * 14} height={150 + (i % 4) * 22} fill={i === 3 ? '#FF6B54' : '#FFDFA0'} opacity="0.5" />
        ))}
      </g>
      <path d="M0 640 H1200 M0 700 H1200 M0 760 H1200" stroke="#0C1630" strokeWidth="7" opacity="0.5" strokeDasharray="90 26 40 18" />
      <g transform="translate(1086 640)">
        <Limb d="M-8 -80 L-14 0 M10 -80 L18 0" w={16} c="#0A0F1E" />
        <path d="M-28 -74 Q-26 -160 0 -166 Q28 -160 32 -74Z" fill="#0A0F1E" />
        <circle cy="-184" r="18" fill="#2A1E22" />
        <path d="M-90 -204 Q0 -300 90 -204Z" fill="#B3271E" />
        <path d="M0 -250 V-110" stroke="#0A0F1E" strokeWidth="5" />
        <path d="M-28 -78 Q-26 -156 -4 -164" stroke="#F2B45E" strokeWidth="4" fill="none" />
      </g>
    </>
  );
}

// ============= FIXTURES =============

type Kind = 'Weddings' | 'Portraits' | 'Editorial';

interface Photo {
  id: string;
  kind: Kind;
  title: string;
  note: string;
  w: number;
  h: number;
  art: ReactNode;
}
/** Ordered so that each of the three columns mixes tall and wide frames. */
const PHOTOS: Photo[] = [
  {id: 'window', kind: 'Portraits', title: 'Nadia, before the interview', note: 'We had nine minutes and one window.', w: 800, h: 1000, art: <Window />},
  {id: 'supper', kind: 'Weddings', title: 'Supper for forty', note: 'June, in her uncle’s orchard. The lights were his idea.', w: 1200, h: 800, art: <Supper />},
  {id: 'stairs', kind: 'Editorial', title: 'Yellow coat', note: 'For a travel magazine that only wanted the stairs.', w: 800, h: 1200, art: <Stairs />},
  {id: 'beach', kind: 'Portraits', title: 'Otis and Bea', note: 'I asked them to stand still. This is how that went.', w: 1200, h: 800, art: <Beach />},
  {id: 'bouquet', kind: 'Weddings', title: 'Garden roses, held tight', note: 'Two minutes before the doors opened.', w: 800, h: 1200, art: <Bouquet />},
  {id: 'pears', kind: 'Editorial', title: 'Two pears at noon', note: 'A cookbook cover. We ate the subject.', w: 800, h: 1000, art: <Pears />},
  {id: 'dancer', kind: 'Portraits', title: 'Imani, fourth jump', note: 'She said the third was better. She was wrong.', w: 1000, h: 1000, art: <Dancer />},
  {id: 'diner', kind: 'Editorial', title: 'Last order', note: 'It rained for two hours, which is why we were there.', w: 1200, h: 800, art: <Diner />},
  {id: 'fisherman', kind: 'Portraits', title: 'Mr. Teague', note: 'Fifty-one years on the same boat. He brought his own hat.', w: 800, h: 1000, art: <Fisherman />},
  {id: 'pool', kind: 'Editorial', title: 'Lane two', note: 'Taken from the diving board, very carefully.', w: 1000, h: 1000, art: <Pool />},
  {id: 'doorway', kind: 'Weddings', title: 'The only quiet minute', note: 'Everyone was already outside with rice.', w: 800, h: 1200, art: <Doorway />},
  {id: 'ridge', kind: 'Weddings', title: 'Wind, 40 miles an hour', note: 'We climbed for an hour and stayed for six minutes.', w: 1600, h: 1000, art: <Ridge />},
];

interface Session {
  id: string;
  kind: Kind;
  name: string;
  price: string;
  text: string;
  phrase: string;
  usesSaturday: boolean;
}
const SESSIONS: Session[] = [
  {id: 'day', kind: 'Weddings', name: 'A whole wedding day', price: '$4,200', text: 'Ten hours, one of me, one of Sol. About 600 finished photographs and a box of prints, five weeks later.', phrase: 'a whole wedding day', usesSaturday: true},
  {id: 'small', kind: 'Weddings', name: 'A small wedding', price: '$1,900', text: 'Three hours for the courthouse, the garden, or the kitchen. About 150 photographs, two weeks later.', phrase: 'a small wedding', usesSaturday: true},
  {id: 'portrait', kind: 'Portraits', name: 'A portrait', price: '$480', text: 'Ninety minutes at my studio or your house. You choose twelve, and I print one for your wall.', phrase: 'a portrait', usesSaturday: false},
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Every Saturday of 2027. The first is January 2. */
const SATURDAYS = Array.from({length: 52}, (_, i) => {
  const date = new Date(Date.UTC(2027, 0, 2 + i * 7));
  return {index: i, month: date.getUTCMonth(), day: date.getUTCDate()};
});
const TAKEN = [3, 6, 14, 17, 18, 19, 21, 22, 23, 24, 25, 27, 28, 30, 31, 34, 35, 36, 37, 38, 40, 41, 43, 47, 50];
const isTaken = (index: number) => TAKEN.includes(index);
const dateName = (index: number) => \`\${MONTHS[SATURDAYS[index].month]} \${SATURDAYS[index].day}\`;
/** The open Saturdays on either side of a taken one. */
function nearestOpen(index: number) {
  const before = SATURDAYS.filter(x => x.index < index && !isTaken(x.index)).pop();
  const after = SATURDAYS.find(x => x.index > index && !isTaken(x.index));
  return [before, after].filter(x => x !== undefined).map(x => x.index);
}

// ============= THEME =============

const theme = {
  '--color-accent': 'light-dark(#151314, #F3EFEA)',
  '--color-text-accent': 'light-dark(#151314, #F3EFEA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #151314)',
  '--color-accent-muted': 'light-dark(rgba(21, 19, 20, 0.08), rgba(243, 239, 234, 0.14))',
  '--color-neutral': 'light-dark(rgba(21, 19, 20, 0.06), rgba(243, 239, 234, 0.1))',
  '--color-background-body': 'light-dark(#FFFFFF, #131112)',
  '--color-background-surface': 'light-dark(#FFFFFF, #3A3536)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D1A1B)',
  '--color-text-primary': 'light-dark(#151314, #F3EFEA)',
  '--color-text-secondary': 'light-dark(#625C5D, #ABA3A1)',
  '--color-border': 'light-dark(rgba(21, 19, 20, 0.18), rgba(243, 239, 234, 0.2))',
  '--size-element-md': '44px',
  '--size-element-lg': '52px',
  '--radius-element': '2px',
  '--text-body-size': '16px',
  '--text-label-size': '15px',
  '--text-supporting-size': '14px',
  '--ic-red': 'light-dark(#C81E2B, #FF5A5F)',
  '--ic-film': 'light-dark(#151314, #050404)',
  '--ic-hole': 'light-dark(#FFFFFF, #4A4445)',
  '--ic-blank': 'light-dark(#EDE7DF, #D8CFC4)',
  '--ic-letter': 'light-dark(#F5F2EE, #1D1A1B)',
} as CSSProperties;

const DIDONE = 'Didot, "Bodoni 72", "Bodoni MT", "Bodoni Moda", "Playfair Display", Georgia, serif';
const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1023px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '27px'},
  wrap: {maxWidth: 1360, marginInline: 'auto', paddingInline: {default: 48, [PHONE]: 20}},
  btn: {paddingInline: 24},

  hero: {position: 'relative', height: {default: '100dvh', [PHONE]: '88dvh'}, minHeight: 560, maxHeight: 1100, overflow: 'hidden', backgroundColor: '#241A24'},
  heroArt: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  header: {position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: {default: 28, [PHONE]: 16}, height: 88, color: '#FFFFFF'},
  brand: {marginInlineEnd: 'auto', fontFamily: DIDONE, fontSize: 25, letterSpacing: '0.01em', whiteSpace: 'nowrap'},
  navLink: {minHeight: 44, color: '#FFFFFF', fontSize: 16, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 6},
  hideOnPhone: {display: {default: 'inline-block', [PHONE]: 'none'}},
  heroWords: {position: 'relative', zIndex: 1, paddingBlockStart: {default: 'min(9dvh, 90px)', [PHONE]: 28}},
  h1: {margin: 0, color: '#FFFFFF', fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 92, [NARROW]: 70, [PHONE]: 47}, lineHeight: {default: '94px', [NARROW]: '74px', [PHONE]: '51px'}, letterSpacing: '-0.02em', maxWidth: 820, textWrap: 'balance'},

  section: {paddingBlock: {default: 110, [PHONE]: 68}},
  h2: {margin: 0, fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 58, [PHONE]: 38}, lineHeight: {default: '62px', [PHONE]: '43px'}, letterSpacing: '-0.015em', textWrap: 'balance'},
  h3: {margin: 0, fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 34, [PHONE]: 27}, lineHeight: {default: '40px', [PHONE]: '33px'}, letterSpacing: '-0.01em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '25px'},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--ic-red)', outlineOffset: 3},

  workHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 24, marginBlockEnd: 36},
  wall: {columnCount: {default: 3, [NARROW]: 2}, columnGap: {default: 20, [PHONE]: 10}},
  frame: {display: 'block', width: '100%', breakInside: 'avoid', marginBlockEnd: {default: 20, [PHONE]: 10}, position: 'relative', overflow: 'hidden'},
  photo: {display: 'block', width: '100%', height: 'auto'},
  caption: {position: 'absolute', insetInline: 0, bottom: 0, paddingBlock: '60px 18px', paddingInline: 20, color: '#FFFFFF', fontFamily: DIDONE, fontSize: 22, lineHeight: '27px', backgroundImage: 'linear-gradient(rgba(11, 7, 9, 0), rgba(11, 7, 9, 0.72))', opacity: {default: 0, ':is(button:hover *)': 1, ':is(button:focus-visible *)': 1}, transitionProperty: 'opacity', transitionDuration: '0.2s', display: {default: 'block', [PHONE]: 'none'}},

  box: {colorScheme: 'dark', backgroundColor: '#0E0B0C', color: '#F3EFEA'},
  boxIn: {display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', height: '100dvh', boxSizing: 'border-box', padding: {default: 28, [PHONE]: 14}, gap: 18, outlineStyle: 'none'},
  boxTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 16, color: '#ABA3A1'},
  boxPhoto: {display: 'block', width: '100%', height: '100%', minHeight: 0},
  boxFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 16},
  boxTitle: {margin: 0, color: '#F3EFEA', fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 32, [PHONE]: 25}, lineHeight: {default: '38px', [PHONE]: '30px'}},
  boxNote: {margin: 0, color: '#ABA3A1', fontSize: 16},
  boxActs: {display: 'flex', gap: 8, alignItems: 'center'},
  light: {color: '#F3EFEA', backgroundColor: {default: 'rgba(243, 239, 234, 0.14)', ':hover': 'rgba(243, 239, 234, 0.24)'}, paddingInline: 20},
  round: {color: '#F3EFEA', backgroundColor: {default: 'rgba(243, 239, 234, 0.14)', ':hover': 'rgba(243, 239, 234, 0.24)'}},

  rows: {marginBlockStart: 40, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-text-primary)'},
  row: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 4fr) minmax(0, 5fr) 150px 150px', [NARROW]: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 32, rowGap: 14, alignItems: 'center', paddingBlock: 32, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  rowText: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, gridRow: {default: 'auto', [NARROW]: '2'}},
  price: {fontFamily: DIDONE, fontSize: {default: 34, [PHONE]: 27}, lineHeight: '40px', textAlign: 'end', fontVariantNumeric: 'lining-nums'},
  rowAct: {display: 'flex', justifyContent: {default: 'end', [NARROW]: 'start'}, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},

  yearHead: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 24, alignItems: 'end', marginBlockEnd: 36},
  sheet: {display: 'grid', gridTemplateColumns: {default: 'repeat(13, minmax(0, 1fr))', [NARROW]: 'repeat(9, minmax(0, 1fr))', [PHONE]: 'repeat(5, minmax(0, 1fr))'}, rowGap: 14, marginInline: {default: 0, [PHONE]: -20}},
  neg: {position: 'relative', display: 'block', height: {default: 92, [PHONE]: 88}, paddingBlock: 14, paddingInline: 3, backgroundColor: 'var(--ic-film)', backgroundImage: 'radial-gradient(circle, transparent 0 0)', textAlign: 'center'},
  holes: {position: 'absolute', insetInline: 0, height: 6, backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 5px, var(--ic-hole) 5px 13px, transparent 13px 18px)', opacity: 0.85},
  holesTop: {top: 4},
  holesEnd: {bottom: 4},
  pane: {display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', borderRadius: 2, fontSize: 14, lineHeight: '17px', fontVariantNumeric: 'tabular-nums'},
  paneOpen: {backgroundColor: 'var(--ic-blank)', color: '#151314'},
  paneTaken: {backgroundImage: 'linear-gradient(160deg, #5B4A3F, #241B1C 70%)', color: '#B9AFAA'},
  paneDay: {fontFamily: DIDONE, fontSize: 25, lineHeight: '27px', fontVariantNumeric: 'lining-nums'},
  pencil: {position: 'absolute', top: -8, bottom: -8, insetInline: -7, width: 'calc(100% + 14px)', height: 'calc(100% + 16px)', zIndex: 1, pointerEvents: 'none', overflow: 'visible'},
  answer: {marginBlockStart: 32, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20, minHeight: 52},
  answerText: {margin: 0, fontFamily: DIDONE, fontSize: {default: 28, [PHONE]: 23}, lineHeight: {default: '36px', [PHONE]: '30px'}, maxWidth: 780},

  letterBand: {backgroundColor: 'var(--ic-letter)'},
  letter: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 88, [NARROW]: 40}, alignItems: 'start'},
  words: {marginBlock: '28px 0', fontFamily: DIDONE, fontSize: {default: 34, [PHONE]: 25}, lineHeight: {default: '48px', [PHONE]: '36px'}},
  fill: {color: 'var(--ic-red)'},
  form: {display: 'flex', flexDirection: 'column', gap: 20},
  footer: {paddingBlock: 40},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12},
});

/** One finished print: the drawing, its grain, and its corner falloff. */
function Print({photo, fit, crop}: {photo: Photo; fit?: 'cover' | 'contain'; crop?: string}) {
  const box = \`0 0 \${photo.w} \${photo.h}\`;
  const size = fit === 'cover' ? s.heroArt : fit === 'contain' ? s.boxPhoto : s.photo;
  return (
    <svg viewBox={crop ?? box} preserveAspectRatio={fit === 'cover' ? 'xMidYMax slice' : 'xMidYMid meet'} role="img" aria-label={\`\${photo.title}. \${photo.note}\`} {...stylex.props(size)}>
      <svg width={photo.w} height={photo.h} viewBox={box}>
        {photo.art}
        <rect width={photo.w} height={photo.h} fill="url(#ic-vig)" />
        <rect width={photo.w} height={photo.h} filter="url(#ic-grain)" opacity="0.5" />
      </svg>
    </svg>
  );
}

// ============= PAGE =============

export default function SmbPhotographerPortfolio() {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [kind, setKind] = useState<Kind | 'All'>('All');
  const [openId, setOpenId] = useState<string | null>(null);
  const [likedId, setLikedId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState('day');
  const [picked, setPicked] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [extra, setExtra] = useState('');
  const [isTried, setTried] = useState(false);
  const [isSent, setSent] = useState(false);
  const workRef = useRef<HTMLElement>(null);
  const priceRef = useRef<HTMLElement>(null);
  const yearRef = useRef<HTMLElement>(null);
  const letterRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const shown = PHOTOS.filter(p => kind === 'All' || p.kind === kind);
  const openIndex = shown.findIndex(p => p.id === openId);
  const open = shown[openIndex];
  const step = (by: number) => {
    if (openIndex >= 0) setOpenId(shown[(openIndex + by + shown.length) % shown.length].id);
  };
  const session = SESSIONS.find(x => x.id === sessionId) ?? SESSIONS[0];
  const liked = PHOTOS.find(p => p.id === likedId);
  const isPickedTaken = picked !== null && isTaken(picked);
  const isPickedOpen = picked !== null && !isPickedTaken;
  const others = picked !== null && isPickedTaken ? nearestOpen(picked) : [];
  const hasMail = email.includes('@');
  const send = () => {
    setTried(true);
    if (name.trim() && hasMail) setSent(true);
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <SharedDefs />
      <section {...stylex.props(s.hero)}>
        <Print photo={PHOTOS[11]} fit="cover" crop={isPhone ? '690 0 500 1000' : undefined} />
        <header {...stylex.props(s.wrap, s.header)}>
          <span {...stylex.props(s.brand)}>Ines Calloway</span>
          <button type="button" onClick={() => go(workRef)} {...stylex.props(s.tap, s.navLink, s.hideOnPhone)}>
            Work
          </button>
          <button type="button" onClick={() => go(priceRef)} {...stylex.props(s.tap, s.navLink, s.hideOnPhone)}>
            Prices
          </button>
          <button type="button" onClick={() => go(yearRef)} {...stylex.props(s.tap, s.navLink)}>
            Open dates
          </button>
        </header>
        <div {...stylex.props(s.wrap, s.heroWords)}>
          <h1 {...stylex.props(s.h1)}>Photographs for people who hate being photographed</h1>
        </div>
      </section>

      <main>
        <section ref={workRef} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.workHead)}>
            <h2 {...stylex.props(s.h2)}>Twelve from last year</h2>
            <SegmentedControl label="Kind of work" value={kind} onChange={value => setKind(value as Kind | 'All')}>
              <SegmentedControlItem value="All" label="All" />
              <SegmentedControlItem value="Weddings" label="Weddings" />
              <SegmentedControlItem value="Portraits" label="Portraits" />
              <SegmentedControlItem value="Editorial" label="Editorial" />
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.wall)}>
            {shown.map(photo => (
              <button key={photo.id} type="button" aria-label={\`Open \${photo.title}\`} onClick={() => setOpenId(photo.id)} {...stylex.props(s.tap, s.frame)}>
                <Print photo={photo} />
                <span {...stylex.props(s.caption)}>{photo.title}</span>
              </button>
            ))}
          </div>
        </section>

        <section ref={priceRef} {...stylex.props(s.wrap)}>
          <h2 {...stylex.props(s.h2)}>What it costs</h2>
          <div {...stylex.props(s.rows)}>
            {SESSIONS.map(item => {
              const isOn = item.id === sessionId;
              return (
                <article key={item.id} {...stylex.props(s.row)}>
                  <h3 {...stylex.props(s.h3)}>{item.name}</h3>
                  <p {...stylex.props(s.quiet, s.rowText)}>{item.text}</p>
                  <div {...stylex.props(s.price)}>{item.price}</div>
                  <div {...stylex.props(s.rowAct)}>
                    <Button
                      variant={isOn ? 'primary' : 'secondary'}
                      xstyle={s.btn}
                      label={isOn ? \`\${item.name}, chosen\` : \`Choose \${item.name.toLowerCase()}\`}
                      onClick={() => {
                        setSessionId(item.id);
                        go(item.usesSaturday ? yearRef : letterRef);
                      }}>
                      {isOn ? 'Chosen' : 'Choose'}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section ref={yearRef} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.yearHead)}>
            <h2 {...stylex.props(s.h2)}>I have 52 Saturdays in 2027, and {52 - TAKEN.length} are still blank</h2>
            <p {...stylex.props(s.quiet)}>Pale frames are open and dark ones are taken. Circle one. Weekdays are almost always free, so just ask.</p>
          </div>
          <div role="group" aria-label="Saturdays in 2027" {...stylex.props(s.sheet)}>
            {SATURDAYS.map(x => {
              const isGone = isTaken(x.index);
              const isOn = picked === x.index;
              return (
                <button key={x.index} type="button" aria-pressed={isOn} aria-label={\`\${dateName(x.index)}, \${isGone ? 'taken' : 'open'}\`} onClick={() => setPicked(isOn ? null : x.index)} {...stylex.props(s.tap, s.neg)}>
                  <span {...stylex.props(s.holes, s.holesTop)} />
                  <span {...stylex.props(s.pane, isGone ? s.paneTaken : s.paneOpen)}>
                    <span>{MONTHS[x.month].slice(0, 3)}</span>
                    <span {...stylex.props(s.paneDay)}>{x.day}</span>
                  </span>
                  <span {...stylex.props(s.holes, s.holesEnd)} />
                  {isOn && (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.pencil)}>
                      <path d="M62 5 C24 -2 4 22 5 52 C6 84 30 99 58 95 C88 91 98 66 94 40 C90 14 66 2 38 9 M44 12 C70 2 94 18 97 44" fill="none" stroke="#E02733" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
          <div aria-live="polite" {...stylex.props(s.answer)}>
            {picked === null && <p {...stylex.props(s.quiet)}>Nothing circled yet.</p>}
            {isPickedOpen && picked !== null && (
              <>
                <p {...stylex.props(s.answerText)}>{dateName(picked)} is yours to ask for.</p>
                <Button variant="primary" size="lg" xstyle={s.btn} label="Put it in the letter" onClick={() => go(letterRef)} />
              </>
            )}
            {isPickedTaken && picked !== null && (
              <>
                <p {...stylex.props(s.answerText)}>Someone has {dateName(picked)}. The closest I can do:</p>
                {others.map(i => (
                  <Button key={i} variant="secondary" size="lg" xstyle={s.btn} label={dateName(i)} onClick={() => setPicked(i)} />
                ))}
              </>
            )}
          </div>
        </section>

        <section ref={letterRef} {...stylex.props(s.letterBand)}>
          <div {...stylex.props(s.wrap, s.section, s.letter)}>
            <div>
              <h2 {...stylex.props(s.h2)}>{isSent ? 'Thank you. I read these myself.' : 'Your letter, mostly written'}</h2>
              <p {...stylex.props(s.words)}>
                Dear Ines, my name is <span {...stylex.props(s.fill)}>{name.trim() || 'still blank'}</span> and I am asking about <span {...stylex.props(s.fill)}>{session.phrase}</span>
                {session.usesSaturday ? (
                  <>
                    {' '}
                    on <span {...stylex.props(s.fill)}>{isPickedOpen && picked !== null ? dateName(picked) : 'a date we can talk about'}</span>
                  </>
                ) : (
                  <> on any weekday</>
                )}
                .{liked ? \` I keep going back to “\${liked.title}”.\` : ''} {extra.trim()}
              </p>
            </div>
            {isSent ? (
              <div role="status" {...stylex.props(s.form)}>
                <p {...stylex.props(s.answerText)}>I will write back to {email.trim()} within two days, with a yes or with another date.</p>
                <Button variant="secondary" xstyle={s.btn} label="Change the letter" onClick={() => setSent(false)} style={{alignSelf: 'start'}} />
              </div>
            ) : (
              <div {...stylex.props(s.form)}>
                <TextInput label="Your name" size="lg" value={name} onChange={setName} autoComplete="name" status={isTried && !name.trim() ? {type: 'error', message: 'Please sign it'} : undefined} />
                <TextInput label="Email" type="email" size="lg" value={email} onChange={setEmail} autoComplete="email" status={isTried && !hasMail ? {type: 'error', message: 'I need somewhere to reply'} : undefined} />
                <TextArea label="Anything else" isOptional rows={3} value={extra} onChange={setExtra} placeholder="Where it is, who is coming, what you dread" />
                <Button variant="primary" size="lg" width="100%" label="Send the letter" onClick={send} />
              </div>
            )}
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.quiet)}>Ines Calloway, 9 Tannery Row, Hudson, New York</p>
          <p {...stylex.props(s.quiet)}>(518) 555-0167, ines@calloway.example</p>
        </div>
      </footer>

      <Dialog isOpen={open !== undefined} onOpenChange={isOpen => !isOpen && setOpenId(null)} variant="fullscreen" padding={0} xstyle={s.box} aria-label={open ? open.title : 'Photograph'}>
        {open && (
          <div
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === 'ArrowRight') step(1);
              if (e.key === 'ArrowLeft') step(-1);
            }}
            {...stylex.props(s.boxIn)}>
            <div {...stylex.props(s.boxTop)}>
              <span>
                {openIndex + 1} of {shown.length}
              </span>
              <IconButton variant="ghost" xstyle={s.round} label="Close" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={() => setOpenId(null)} />
            </div>
            <Print photo={open} fit="contain" />
            <div {...stylex.props(s.boxFoot)}>
              <div>
                <h2 {...stylex.props(s.boxTitle)}>{open.title}</h2>
                <p {...stylex.props(s.boxNote)}>{open.note}</p>
              </div>
              <div {...stylex.props(s.boxActs)}>
                <Button
                  variant="ghost"
                  xstyle={s.light}
                  label="Mention it in my letter"
                  onClick={() => {
                    setLikedId(open.id);
                    setOpenId(null);
                    window.setTimeout(() => go(letterRef), 60);
                  }}
                />
                <IconButton variant="ghost" xstyle={s.round} label="Previous photograph" icon={<Icon icon={ArrowLeftIcon} size="md" color="inherit" />} onClick={() => step(-1)} />
                <IconButton variant="ghost" xstyle={s.round} label="Next photograph" icon={<Icon icon={ArrowRightIcon} size="md" color="inherit" />} onClick={() => step(1)} />
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};