var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Interior Design & Architecture Studio — the site for Halden Rowe, two
 * architects who design houses from the inside.
 *
 * Frame: header | one large room with the house plan and the sample tray beside
 * it | three measured details | the four phases for a chosen size of job | a
 * month calendar for a first call | footer. The page scrolls as one document.
 *
 * The lookbook is a house you can change. The plan is the navigation, and every
 * sample repaints the room, so a visitor arrives at the first call with a list
 * of materials they already like.
 *
 * Responsive contract:
 * - >=1100px: room beside plan and samples.
 * - 768-1099px: room, then plan and samples in two columns.
 * - <768px: one column, the room crops to its middle, samples wrap.
 *
 * Fixture policy: four drawn rooms, fixed samples, fixed January 2027 call
 * times. No clocks, randomness, or network images. At night the lamps come on.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';

// ============= ROOMS =============
// Every surface reads a variable, so choosing a sample repaints the drawing.

const WALL = 'var(--hr-wall)';
const TIMBER = 'var(--hr-timber)';
const CLOTH = 'var(--hr-cloth)';
const STONE = 'var(--hr-stone)';
const SHADE = '#140F0A';

function RoomDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="hr-day" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--hr-sky1)" />
          <stop offset="1" stopColor="var(--hr-sky2)" />
        </linearGradient>
        <linearGradient id="hr-shaft" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--hr-light)" stopOpacity="0.62" />
          <stop offset="1" stopColor="var(--hr-light)" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id="hr-fall" x1="0" x2="1">
          <stop offset="0" stopColor={SHADE} stopOpacity="0" />
          <stop offset="1" stopColor={SHADE} stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="hr-down" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={SHADE} stopOpacity="0" />
          <stop offset="1" stopColor={SHADE} stopOpacity="0.34" />
        </linearGradient>
        <radialGradient id="hr-lamp">
          <stop offset="0" stopColor="var(--hr-glow)" />
          <stop offset="1" stopColor="var(--hr-glow)" stopOpacity="0" />
        </radialGradient>
        <filter id="hr-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="hr-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" />
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.09  0 0 0 0 0.05  0 0 0 0.6 -0.2" />
        </filter>
        <pattern id="hr-veins" width="190" height="130" patternUnits="userSpaceOnUse">
          <path d="M-10 40 Q50 20 90 62 T200 50 M20 130 Q60 80 120 100 T200 96 M60 -10 Q80 20 130 14" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="3" fill="none" />
          <path d="M-10 74 Q60 60 96 92 T200 80" stroke={SHADE} strokeOpacity="0.18" strokeWidth="2" fill="none" />
        </pattern>
        <pattern id="hr-weave" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 2 H4 M4 6 H8 M2 4 V8 M6 0 V4" stroke={SHADE} strokeOpacity="0.16" strokeWidth="1.4" />
        </pattern>
        <pattern id="hr-wood" width="240" height="26" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q60 2 120 7 T240 6 M0 15 Q80 20 150 14 T240 16 M0 22 Q60 24 240 21" stroke={SHADE} strokeOpacity="0.15" strokeWidth="1.6" fill="none" />
        </pattern>
      </defs>
    </svg>
  );
}

function Shell({floorY}: {floorY: number}) {
  const boards = [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <>
      <rect width="1200" height={floorY} fill={WALL} />
      <rect y={floorY} width="1200" height={760 - floorY} fill={TIMBER} />
      {boards.map(i => (
        <path key={i} d={\`M\${600 + i * 92} \${floorY} L\${600 + i * 178} 760\`} stroke={SHADE} strokeOpacity="0.2" strokeWidth="2" />
      ))}
      <rect y={floorY - 16} width="1200" height="16" fill={WALL} />
      <path d={\`M0 \${floorY - 16} H1200 M0 \${floorY} H1200\`} stroke={SHADE} strokeOpacity="0.22" strokeWidth="2" />
    </>
  );
}

/** Shade, night, lamp light over the night, then grain. */
function Finish({lamps}: {lamps: [number, number, number][]}) {
  return (
    <>
      <rect width="1200" height="760" fill="url(#hr-fall)" />
      <rect width="1200" height="760" fill="var(--hr-night)" />
      {lamps.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="url(#hr-lamp)" style={{mixBlendMode: 'screen'}} />
      ))}
      <rect width="1200" height="760" filter="url(#hr-grain)" opacity="0.4" />
    </>
  );
}

function Living() {
  return (
    <>
      <Shell floorY={560} />
      <rect x="70" y="70" width="330" height="400" fill="url(#hr-day)" />
      <path d="M70 380 Q130 300 200 340 Q260 280 320 330 Q370 310 400 340 V470 H70Z" fill="var(--hr-leaf)" />
      <path d="M70 420 Q160 380 260 410 T400 400 V470 H70Z" fill="var(--hr-leaf2)" />
      <path d="M58 58 H412 V482 H58Z M235 58 V482 M58 200 H412" fill="none" stroke="#2A2A24" strokeWidth="11" />
      <path d="M36 484 H434 V560 H36Z" fill={TIMBER} />
      <path d="M36 484 H434 V560 H36Z" fill="url(#hr-wood)" />
      <path d="M24 470 H446 V490 H24Z" fill={TIMBER} />
      <path d="M24 486 H446 V492 H24Z" fill={SHADE} opacity="0.3" />
      <path d="M44 440 H250 Q262 440 262 452 V470 H44Z" fill={CLOTH} />
      <path d="M46 390 Q86 372 128 390 L120 450 H54Z" fill="#E9DFCB" />
      <path d="M104 396 Q146 380 184 400 L172 452 H112Z" fill={STONE} />
      <path d="M430 90 L720 560 H980 L640 90Z" fill="url(#hr-shaft)" filter="url(#hr-soft)" />
      <path d="M180 760 L330 580 H620 L640 760Z" fill="url(#hr-shaft)" filter="url(#hr-soft)" />

      <rect x="560" y="110" width="210" height="250" fill="#EFE7D6" />
      <rect x="560" y="110" width="210" height="250" fill="none" stroke="#2A2A24" strokeWidth="7" />
      <path d="M596 320 Q600 200 660 190 Q730 200 734 320Z" fill={CLOTH} />
      <circle cx="690" cy="190" r="34" fill={STONE} />
      <path d="M582 320 H748" stroke="#2A2A24" strokeWidth="5" />

      <ellipse cx="730" cy="640" rx="430" ry="66" fill="#E4D9C4" />
      <ellipse cx="730" cy="640" rx="390" ry="54" fill="none" stroke={CLOTH} strokeWidth="7" opacity="0.6" />
      <ellipse cx="780" cy="610" rx="300" ry="26" fill={SHADE} opacity="0.3" filter="url(#hr-soft)" />
      <path d="M520 470 Q520 408 580 406 H980 Q1040 408 1040 470 V590 H520Z" fill={CLOTH} />
      <path d="M520 470 Q520 408 580 406 H980 Q1040 408 1040 470 V590 H520Z" fill="url(#hr-weave)" />
      <path d="M560 500 H776 Q784 500 784 510 V560 H552 V510 Q552 500 560 500Z M792 500 H1000 Q1008 500 1008 510 V560 H784 V510 Q784 500 792 500Z" fill={CLOTH} />
      <path d="M560 500 H776 Q784 500 784 510 V524 H552 V510 Q552 500 560 500Z M792 500 H1000 Q1008 500 1008 510 V524 H784 V510 Q784 500 792 500Z" fill="#FFFFFF" opacity="0.14" />
      <path d="M784 408 V600 M552 540 H1008" stroke={SHADE} strokeOpacity="0.3" strokeWidth="3" />
      <path d="M496 482 Q496 456 526 456 Q556 456 556 484 V602 H496Z M1004 484 Q1004 456 1034 456 Q1064 456 1064 482 V602 H1004Z" fill={CLOTH} />
      <path d="M1004 484 Q1004 456 1034 456 Q1064 456 1064 482 V602 H1004Z" fill={SHADE} opacity="0.16" />
      <path d="M516 602 V622 M1044 602 V622" stroke={TIMBER} strokeWidth="14" />
      <path d="M590 440 Q640 418 690 442 L678 514 Q640 526 598 512Z" fill="#E9DFCB" />
      <path d="M900 436 Q950 420 992 446 L978 512 Q940 522 902 510Z" fill={STONE} />

      <ellipse cx="700" cy="690" rx="180" ry="16" fill={SHADE} opacity="0.34" filter="url(#hr-soft)" />
      <path d="M560 640 Q560 620 700 620 Q850 620 850 640 Q850 660 700 662 Q560 660 560 640Z" fill={STONE} />
      <path d="M560 640 Q560 620 700 620 Q850 620 850 640 Q850 660 700 662 Q560 660 560 640Z" fill="url(#hr-veins)" />
      <path d="M600 654 L590 694 M808 654 L820 694" stroke="#2A2A24" strokeWidth="10" strokeLinecap="round" />
      <path d="M640 628 h74 v-12 h-74Z M648 616 h60 v-10 h-60Z" fill={WALL} stroke={SHADE} strokeOpacity="0.3" />
      <path d="M760 630 Q748 594 764 582 H784 Q800 594 788 630Z" fill="#2A2A24" />
      <path d="M774 582 Q750 520 716 506 M774 582 Q780 510 812 484 M774 582 Q800 540 838 536" stroke="var(--hr-leaf2)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <g fill="var(--hr-leaf)">
        <ellipse cx="712" cy="502" rx="20" ry="10" transform="rotate(30 712 502)" />
        <ellipse cx="816" cy="478" rx="22" ry="11" transform="rotate(-50 816 478)" />
        <ellipse cx="844" cy="534" rx="20" ry="10" transform="rotate(-6 844 534)" />
        <ellipse cx="742" cy="532" rx="18" ry="9" transform="rotate(44 742 532)" />
      </g>

      <circle cx="1106" cy="290" r="210" fill="url(#hr-lamp)" />
      <path d="M1106 300 V640" stroke="#2A2A24" strokeWidth="8" />
      <ellipse cx="1106" cy="644" rx="46" ry="9" fill="#2A2A24" />
      <path d="M1062 220 H1150 L1174 306 H1038Z" fill="#F2E3C2" />
      <path d="M1062 220 H1150 L1174 306 H1038Z" fill="url(#hr-weave)" />
      <Finish lamps={[[1106, 270, 380], [660, 250, 150]]} />
    </>
  );
}

function Kitchen() {
  return (
    <>
      <Shell floorY={600} />
      <rect x="0" y="0" width="1200" height="600" fill={WALL} />
      <rect x="40" y="300" width="1120" height="112" fill={STONE} />
      <rect x="40" y="300" width="1120" height="112" fill="url(#hr-veins)" />
      <rect x="470" y="60" width="270" height="250" fill="url(#hr-day)" />
      <path d="M470 250 Q530 190 600 226 Q670 180 740 220 V310 H470Z" fill="var(--hr-leaf)" />
      <path d="M460 50 H750 V312 H460Z M605 50 V312" fill="none" stroke={TIMBER} strokeWidth="14" />
      <path d="M440 306 H770 V322 H440Z" fill={STONE} />
      <path d="M60 128 H400 V146 H60Z M810 128 H1140 V146 H810Z M60 226 H400 V244 H60Z M810 226 H1140 V244 H810Z" fill={TIMBER} />
      <path d="M60 146 H400 V152 H60Z M810 146 H1140 V152 H810Z M60 244 H400 V250 H60Z M810 244 H1140 V250 H810Z" fill={SHADE} opacity="0.26" />
      {[86, 128, 170].map(x => (
        <path key={x} d={\`M\${x} 128 v-34 q0 -8 8 -8 h18 q8 0 8 8 v34Z\`} fill="#EFE7D6" />
      ))}
      <path d="M230 128 Q220 84 250 76 Q246 62 262 62 Q278 62 274 76 Q304 84 294 128Z" fill={CLOTH} />
      <path d="M326 128 V86 H346 V128Z M350 128 V70 H372 V128Z M376 128 V92 H390 V128Z" fill={STONE} />
      <path d="M90 226 Q90 190 128 190 Q166 190 166 226Z M190 226 Q190 200 220 200 Q250 200 250 226Z" fill="#EFE7D6" />
      <path d="M290 226 v-46 h40 v46Z M340 226 v-32 h34 v32Z" fill="#8FA39A" opacity="0.8" />
      {[840, 880, 920, 960].map(x => (
        <ellipse key={x} cx={x + 16} cy="110" rx="17" ry="17" fill="#EFE7D6" stroke={SHADE} strokeOpacity="0.25" strokeWidth="2" />
      ))}
      <path d="M1040 128 Q1030 90 1060 80 Q1090 90 1082 128Z" fill="#2A2A24" />
      <path d="M1060 82 Q1040 40 1018 40 M1060 82 Q1070 30 1096 24 M1060 82 Q1080 60 1108 66" stroke="var(--hr-leaf2)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M850 226 V184 H900 V226Z M930 226 Q930 188 960 186 Q990 188 990 226Z M1020 226 V198 H1100 V226Z" fill={CLOTH} />

      <rect x="40" y="410" width="1120" height="18" fill={TIMBER} />
      <rect x="40" y="428" width="1120" height="176" fill={CLOTH} />
      {[40, 200, 360, 520, 680, 840, 1000].map(x => (
        <g key={x}>
          <path d={\`M\${x} 428 V604\`} stroke={SHADE} strokeOpacity="0.3" strokeWidth="3" />
          <path d={\`M\${x + 14} 446 H\${x + 146} V588 H\${x + 14}Z\`} fill="none" stroke={SHADE} strokeOpacity="0.2" strokeWidth="3" />
          <circle cx={x + 134} cy="470" r="6" fill="#C9A45C" />
        </g>
      ))}
      <path d="M600 410 V360 Q600 326 632 326 Q660 326 660 350" fill="none" stroke="#C9A45C" strokeWidth="9" strokeLinecap="round" />
      <path d="M560 410 H700 L690 428 H570Z" fill={SHADE} opacity="0.5" />
      <path d="M750 312 L1040 600 H1200 V480 L900 260Z" fill="url(#hr-shaft)" filter="url(#hr-soft)" />

      <ellipse cx="560" cy="736" rx="420" ry="18" fill={SHADE} opacity="0.4" filter="url(#hr-soft)" />
      <path d="M150 540 H970 L1000 572 H120Z" fill={STONE} />
      <path d="M150 540 H970 L1000 572 H120Z" fill="url(#hr-veins)" />
      <path d="M120 572 H1000 V590 H120Z" fill={STONE} />
      <path d="M120 572 H1000 V590 H120Z" fill={SHADE} opacity="0.2" />
      <path d="M160 590 H960 V734 H160Z" fill={TIMBER} />
      <path d="M160 590 H960 V734 H160Z" fill="url(#hr-wood)" />
      {Array.from({length: 26}, (_, i) => (
        <path key={i} d={\`M\${176 + i * 31} 590 V734\`} stroke={SHADE} strokeOpacity="0.2" strokeWidth="3" />
      ))}
      <path d="M300 540 Q290 506 340 502 H410 Q460 506 450 540Z" fill="#EFE7D6" />
      <circle cx="340" cy="500" r="21" fill="#D9A43A" />
      <circle cx="378" cy="492" r="23" fill="#C9632E" />
      <circle cx="414" cy="502" r="20" fill="#D9A43A" />
      <path d="M720 544 h120 l12 12 h-144Z" fill={TIMBER} />
      <path d="M742 544 Q746 512 790 512 Q824 514 824 544Z" fill="#B97A45" />
      <path d="M766 518 l8 14 M786 514 l8 14 M804 516 l6 12" stroke="#7E4A24" strokeWidth="4" strokeLinecap="round" />
      {[300, 560, 820].map(x => (
        <g key={x}>
          <circle cx={x} cy="262" r="130" fill="url(#hr-lamp)" />
          <path d={\`M\${x} 0 V214\`} stroke="#2A2A24" strokeWidth="4" />
          <path d={\`M\${x - 46} 262 Q\${x - 42} 212 \${x} 210 Q\${x + 42} 212 \${x + 46} 262Z\`} fill="#2A2A24" />
          <ellipse cx={x} cy="262" rx="46" ry="7" fill="#F6E3B4" />
        </g>
      ))}
      <Finish lamps={[[300, 300, 270], [560, 300, 270], [820, 300, 270]]} />
    </>
  );
}

function Bedroom() {
  return (
    <>
      <Shell floorY={590} />
      <path d="M150 330 H1050 V590 H150Z" fill={TIMBER} />
      <path d="M150 330 H1050 V590 H150Z" fill="url(#hr-wood)" />
      <path d="M150 324 H1050 V340 H150Z" fill={TIMBER} />
      <path d="M150 340 H1050 V346 H150Z" fill={SHADE} opacity="0.3" />
      {[330, 510, 690, 870].map(x => (
        <path key={x} d={\`M\${x} 346 V590\`} stroke={SHADE} strokeOpacity="0.24" strokeWidth="3" />
      ))}
      <rect x="880" y="60" width="250" height="230" fill="url(#hr-day)" />
      <circle cx="1040" cy="126" r="24" fill="var(--hr-light)" />
      <path d="M880 250 Q940 210 1000 236 T1130 220 V290 H880Z" fill="var(--hr-leaf)" />
      <path d="M870 50 H1140 V300 H870Z" fill="none" stroke="#2A2A24" strokeWidth="10" />
      <path d="M836 30 H1174 V44 H836Z" fill="#C9A45C" />
      <path d="M846 40 Q836 200 860 420 Q890 440 930 420 Q912 200 930 40Z M1164 40 Q1174 200 1150 420 Q1120 440 1090 420 Q1106 200 1086 40Z" fill="#EFE7D6" />
      <path d="M872 44 Q866 220 884 428 M900 44 Q894 220 910 428 M1140 44 Q1146 220 1128 428 M1112 44 Q1120 220 1106 428" stroke={SHADE} strokeOpacity="0.16" strokeWidth="5" fill="none" />
      <path d="M860 300 L520 760 H200 L760 180Z" fill="url(#hr-shaft)" filter="url(#hr-soft)" />

      <rect x="380" y="92" width="190" height="180" rx="95" fill="#EFE7D6" />
      <path d="M392 210 Q440 150 480 190 Q520 140 560 206 Q556 272 475 272 Q400 272 392 210Z" fill={CLOTH} />
      <circle cx="520" cy="146" r="18" fill={STONE} />
      <rect x="380" y="92" width="190" height="180" rx="95" fill="none" stroke="#C9A45C" strokeWidth="6" />

      <ellipse cx="600" cy="726" rx="480" ry="24" fill={SHADE} opacity="0.35" filter="url(#hr-soft)" />
      <path d="M270 420 Q270 390 300 390 H900 Q930 390 930 420 V560 H270Z" fill={CLOTH} />
      <path d="M270 420 Q270 390 300 390 H900 Q930 390 930 420 V560 H270Z" fill="url(#hr-weave)" />
      <path d="M435 392 V520 M600 392 V520 M765 392 V520" stroke={SHADE} strokeOpacity="0.22" strokeWidth="3" />
      <path d="M320 470 Q320 440 360 442 H520 Q566 440 566 474 V540 H316Z M634 474 Q634 440 680 442 H840 Q880 440 880 470 L884 540 H634Z" fill="#FBF6EC" />
      <path d="M400 500 Q400 474 432 474 H560 Q590 474 590 504 V556 H396Z M610 504 Q610 474 640 474 H768 Q800 474 800 500 L804 556 H610Z" fill={STONE} />
      <path d="M250 540 Q600 512 950 540 L990 700 Q600 730 210 700Z" fill="#F4ECDD" />
      <path d="M250 540 Q600 512 950 540 L956 566 Q600 540 244 566Z" fill="#FFFFFF" />
      <path d="M228 626 Q600 596 972 626 L1000 726 Q600 750 200 726Z" fill={CLOTH} />
      <path d="M228 626 Q600 596 972 626 L1000 726 Q600 750 200 726Z" fill="url(#hr-weave)" />
      <path d="M380 560 Q360 640 390 730 M620 548 Q640 640 606 738 M820 560 Q850 640 826 732" stroke={SHADE} strokeOpacity="0.14" strokeWidth="7" fill="none" strokeLinecap="round" />

      {[[186, 1], [1014, -1]].map(([x, side]) => (
        <g key={x}>
          <circle cx={x} cy="436" r="150" fill="url(#hr-lamp)" />
          <path d={\`M\${x - 62} 540 H\${x + 62} V662 H\${x - 62}Z\`} fill={TIMBER} />
          <path d={\`M\${x - 62} 540 H\${x + 62} V662 H\${x - 62}Z\`} fill={SHADE} opacity="0.14" />
          <path d={\`M\${x - 70} 528 H\${x + 70} V544 H\${x - 70}Z\`} fill={STONE} />
          <path d={\`M\${x - 50} 598 H\${x + 50}\`} stroke={SHADE} strokeOpacity="0.4" strokeWidth="3" />
          <path d={\`M\${x + side * 6} 528 V470\`} stroke="#C9A45C" strokeWidth="8" />
          <path d={\`M\${x + side * 6 - 24} 420 H\${x + side * 6 + 24} L\${x + side * 6 + 42} 476 H\${x + side * 6 - 42}Z\`} fill="#F2E3C2" />
        </g>
      ))}
      <Finish lamps={[[192, 450, 330], [1008, 450, 330]]} />
    </>
  );
}

function Bath() {
  return (
    <>
      <Shell floorY={600} />
      <rect y="600" width="1200" height="160" fill={STONE} />
      <rect y="600" width="1200" height="160" fill="url(#hr-veins)" />
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => (
        <path key={i} d={\`M\${600 + i * 160} 600 L\${600 + i * 270} 760\`} stroke={SHADE} strokeOpacity="0.2" strokeWidth="3" />
      ))}
      <path d="M0 664 H1200" stroke={SHADE} strokeOpacity="0.2" strokeWidth="3" />
      <rect y="300" width="1200" height="300" fill={CLOTH} />
      {Array.from({length: 21}, (_, i) => (
        <path key={i} d={\`M\${i * 60} 300 V600\`} stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="3" />
      ))}
      {[340, 390, 440, 490, 540].map(y => (
        <path key={y} d={\`M0 \${y} H1200\`} stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="3" />
      ))}
      <path d="M0 288 H1200 V304 H0Z" fill={STONE} />
      <path d="M470 300 V170 Q470 60 600 60 Q730 60 730 170 V300Z" fill="url(#hr-day)" />
      <path d="M470 250 Q530 200 600 230 Q660 190 730 226 V300 H470Z" fill="var(--hr-leaf)" />
      <path d="M470 300 V170 Q470 60 600 60 Q730 60 730 170 V300Z M600 60 V300 M470 180 H730" fill="none" stroke="#2A2A24" strokeWidth="9" />
      <path d="M730 160 L1100 600 L1040 760 H760 L700 300Z" fill="url(#hr-shaft)" filter="url(#hr-soft)" />

      <ellipse cx="600" cy="704" rx="310" ry="20" fill={SHADE} opacity="0.42" filter="url(#hr-soft)" />
      <path d="M306 470 H894 Q900 640 820 690 H380 Q300 640 306 470Z" fill="#FBF6EC" />
      <path d="M700 470 H894 Q900 640 820 690 H620 Q740 640 700 470Z" fill={SHADE} opacity="0.1" />
      <path d="M288 456 Q288 444 300 444 H900 Q912 444 912 456 Q912 474 900 474 H300 Q288 474 288 456Z" fill="#FFFFFF" />
      <path d="M288 462 Q288 474 300 474 H900 Q912 474 912 462Z" fill={SHADE} opacity="0.16" />
      <path d="M700 444 V350 Q700 318 670 318 Q644 318 644 346" fill="none" stroke="#C9A45C" strokeWidth="11" strokeLinecap="round" />
      <path d="M684 398 H716 M700 384 V412" stroke="#C9A45C" strokeWidth="11" strokeLinecap="round" />
      <path d="M340 446 V540 Q376 552 412 540 V446Z" fill={CLOTH} />
      <path d="M340 446 V540 Q376 552 412 540 V446Z" fill="#FFFFFF" opacity="0.32" />
      <path d="M340 520 Q376 532 412 520" stroke={SHADE} strokeOpacity="0.3" strokeWidth="4" fill="none" />

      <path d="M940 550 H1090 V568 H940Z" fill={TIMBER} />
      <path d="M956 568 L944 690 M1074 568 L1086 690 M950 630 H1080" stroke={TIMBER} strokeWidth="12" strokeLinecap="round" />
      <path d="M970 550 h76 v-16 h-76Z M976 534 h66 v-14 h-66Z" fill="#EFE7D6" />
      <path d="M1056 550 v-30 h18 v30Z" fill="#2A2A24" />

      <path d="M60 590 H230 V430 H60Z" fill={TIMBER} />
      <path d="M60 590 H230 V430 H60Z" fill="url(#hr-wood)" />
      <path d="M46 414 H244 V434 H46Z" fill={STONE} />
      <path d="M46 414 H244 V434 H46Z" fill="url(#hr-veins)" />
      <path d="M92 414 Q92 378 146 378 Q200 378 200 414Z" fill="#FFFFFF" />
      <path d="M146 378 V352 Q146 340 160 340" stroke="#C9A45C" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M145 434 V590" stroke={SHADE} strokeOpacity="0.3" strokeWidth="3" />
      <circle cx="146" cy="210" r="84" fill="var(--hr-sky2)" />
      <path d="M92 250 L186 146 M116 272 L212 168" stroke="#FFFFFF" strokeWidth="10" opacity="0.4" strokeLinecap="round" />
      <circle cx="146" cy="210" r="84" fill="none" stroke="#C9A45C" strokeWidth="8" />
      <circle cx="286" cy="200" r="120" fill="url(#hr-lamp)" />
      <path d="M286 226 V190" stroke="#C9A45C" strokeWidth="7" />
      <circle cx="286" cy="176" r="19" fill="#F6E3B4" />

      <path d="M980 250 V60" stroke="#2A2A24" strokeWidth="3" />
      <path d="M944 250 H1016 L1006 300 H954Z" fill={TIMBER} />
      {[[-60, 40], [-30, 70], [0, 84], [32, 70], [64, 38], [-44, 6], [46, 4]].map(([dx, dy]) => (
        <path key={dx} d={\`M980 254 Q\${980 + dx * 0.6} \${254 - 26} \${980 + dx} \${254 + dy}\`} stroke="var(--hr-leaf2)" strokeWidth="9" fill="none" strokeLinecap="round" />
      ))}
      <Finish lamps={[[286, 180, 340], [146, 210, 120]]} />
    </>
  );
}

// ============= FIXTURES =============

type RoomId = 'living' | 'kitchen' | 'bedroom' | 'bath';
const ROOMS: {id: RoomId; name: string; size: string; text: string; path: string; x: number; y: number}[] = [
  {id: 'living', name: 'Living room', size: '19 by 14 feet', text: 'The window seat hides the radiator and holds a tall person lying down. We measured one.', path: 'M10 10 H196 V138 H10Z', x: 103, y: 74},
  {id: 'kitchen', name: 'Kitchen', size: '15 by 14 feet', text: 'Shelves instead of upper cabinets, because the family uses the same nine plates.', path: 'M196 10 H350 V138 H196Z', x: 273, y: 74},
  {id: 'bedroom', name: 'Bedroom', size: '17 by 12 feet', text: 'The paneling is eight inches deep. All the wiring lives behind it, and so do the winter coats.', path: 'M10 138 H214 V250 H10Z', x: 172, y: 212},
  {id: 'bath', name: 'Bathroom', size: '11 by 12 feet', text: 'The tub sits under the window where the closet was. The view is a pear tree.', path: 'M214 138 H350 V250 H214Z', x: 282, y: 196},
];

type Group = 'wall' | 'cloth' | 'timber' | 'stone';
interface Sample {
  id: string;
  name: string;
  color: string;
}
const TRAY: {id: Group; name: string; where: string; samples: Sample[]}[] = [
  {id: 'wall', name: 'Paint', where: 'walls', samples: [{id: 'chalk', name: 'Chalk', color: '#DAD5C6'}, {id: 'fen', name: 'Fen', color: '#8E9A80'}, {id: 'brick', name: 'Old brick', color: '#B5735A'}, {id: 'slate', name: 'Wet slate', color: '#5F6F78'}]},
  {id: 'cloth', name: 'Cloth and cabinets', where: 'fabric', samples: [{id: 'moss', name: 'Moss wool', color: '#4F5B34'}, {id: 'rust', name: 'Rust linen', color: '#A4502F'}, {id: 'ink', name: 'Ink velvet', color: '#2C3E52'}, {id: 'plum', name: 'Plum felt', color: '#6A3346'}]},
  {id: 'timber', name: 'Timber', where: 'wood', samples: [{id: 'oak', name: 'White oak', color: '#C79B66'}, {id: 'walnut', name: 'Walnut', color: '#7A5236'}, {id: 'smoked', name: 'Smoked ash', color: '#4B3A2E'}]},
  {id: 'stone', name: 'Stone', where: 'stone', samples: [{id: 'travertine', name: 'Travertine', color: '#CDB596'}, {id: 'verde', name: 'Verde', color: '#5C7568'}, {id: 'rosso', name: 'Rosso', color: '#9C5548'}]},
];
type Scheme = Record<Group, string>;
const BUILT: Scheme = {wall: 'fen', cloth: 'rust', timber: 'oak', stone: 'travertine'};
const SCHEMES: {name: string; scheme: Scheme}[] = [
  {name: 'As we built it', scheme: BUILT},
  {name: 'Darker', scheme: {wall: 'slate', cloth: 'plum', timber: 'walnut', stone: 'rosso'}},
  {name: 'Quieter', scheme: {wall: 'chalk', cloth: 'moss', timber: 'oak', stone: 'verde'}},
];
function sampleOf(group: Group, id: string) {
  const list = TRAY.find(t => t.id === group)?.samples ?? [];
  return list.find(x => x.id === id) ?? list[0];
}
const isSame = (a: Scheme, b: Scheme) => a.wall === b.wall && a.cloth === b.cloth && a.timber === b.timber && a.stone === b.stone;

type Size = 'room' | 'floor' | 'house';
const JOBS: Record<Size, {fee: string; note: string; weeks: [number, number, number, number]}> = {
  room: {fee: '$4,800', note: 'One room, drawn and installed. Furniture and builders are billed at cost.', weeks: [1, 3, 6, 1]},
  floor: {fee: '$14,500', note: 'Up to 900 square feet, including permits if a wall moves.', weeks: [2, 6, 10, 8]},
  house: {fee: '$38,000', note: 'Every room, plus the structural drawings. We take two of these a year.', weeks: [3, 12, 14, 26]},
};
const PHASES = [
  {name: 'Measure', text: 'We spend a day in your house with a laser and a lot of questions.', paint: 'var(--hr-p1)'},
  {name: 'Draw', text: 'Plans first, then every wall. You get samples in a box, not a mood board.', paint: 'var(--hr-p2)'},
  {name: 'Order', text: 'We buy it, check it, and store it. You see one invoice a month.', paint: 'var(--hr-p3)'},
  {name: 'Install', text: 'Builders in, then us. We hang the last picture ourselves.', paint: 'var(--hr-p4)'},
];

/** January 2027 starts on a Friday. */
const OPEN_CALLS: Record<number, string[]> = {
  12: ['9:00 am', '1:30 pm'],
  13: ['10:00 am', '11:00 am', '4:00 pm'],
  15: ['9:30 am'],
  19: ['9:00 am', '2:00 pm', '3:00 pm'],
  21: ['11:00 am', '4:30 pm'],
  22: ['10:00 am', '1:00 pm'],
  26: ['9:00 am', '10:00 am', '2:30 pm'],
  28: ['1:00 pm', '4:00 pm'],
};
const WEEKDAYS = ['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
const dayName = (day: number) => WEEKDAYS[(day - 1) % 7];

// ============= THEME =============

const GROTESK = '"Helvetica Neue", "Neue Haas Grotesk Text", Archivo, Arial, system-ui, sans-serif';

const theme = {
  '--font-family-body': GROTESK,
  '--color-accent': 'light-dark(#6E2218, #E9A48F)',
  '--color-text-accent': 'light-dark(#6E2218, #F0B5A3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A0D07)',
  '--color-accent-muted': 'light-dark(rgba(110, 34, 24, 0.1), rgba(233, 164, 143, 0.16))',
  '--color-neutral': 'light-dark(rgba(35, 38, 28, 0.07), rgba(233, 235, 224, 0.1))',
  '--color-background-body': 'light-dark(#EFF0EB, #15170F)',
  '--color-background-surface': 'light-dark(#FFFFFF, #3A3F30)',
  '--color-background-card': 'light-dark(#FFFFFF, #20231A)',
  '--color-text-primary': 'light-dark(#1F2218, #ECEEE3)',
  '--color-text-secondary': 'light-dark(#5A5F50, #A9AE9C)',
  '--color-border': 'light-dark(rgba(35, 38, 28, 0.2), rgba(233, 235, 224, 0.2))',
  '--size-element-md': '44px',
  '--size-element-lg': '52px',
  '--radius-element': '0px',
  '--text-body-size': '16px',
  '--text-label-size': '15px',
  '--text-supporting-size': '14px',
  '--hr-sky1': 'light-dark(#BCD5DC, #101B36)',
  '--hr-sky2': 'light-dark(#F4EBD3, #33446B)',
  '--hr-leaf': 'light-dark(#7F9A62, #24402F)',
  '--hr-leaf2': 'light-dark(#5E7B48, #1B3226)',
  '--hr-light': 'light-dark(rgba(255, 238, 196, 0.9), rgba(150, 175, 230, 0.28))',
  '--hr-glow': 'light-dark(rgba(255, 215, 149, 0), rgba(255, 190, 110, 0.62))',
  '--hr-night': 'light-dark(rgba(12, 16, 32, 0), rgba(12, 16, 32, 0.4))',
  '--hr-paper': 'light-dark(#E2E4DB, #1D2017)',
  '--hr-line': 'light-dark(#1F2218, #ECEEE3)',
  '--hr-onbar': 'light-dark(#FFFFFF, #14160F)',
  '--hr-p1': 'light-dark(#8E9A80, #8E9A80)',
  '--hr-p2': 'light-dark(#6E2218, #C2705C)',
  '--hr-p3': 'light-dark(#C79B66, #C79B66)',
  '--hr-p4': 'light-dark(#2C3E52, #7E99B5)',
} as CSSProperties;

const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1099px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: GROTESK, fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1392, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 20}},
  header: {display: 'flex', alignItems: 'center', gap: 8, height: 72},
  brand: {marginInlineEnd: 'auto', fontWeight: 700, fontSize: 22, letterSpacing: '-0.03em'},
  btn: {paddingInline: 22},
  hideOnPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},

  top: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 8fr) minmax(0, 4fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 16, alignItems: 'end', paddingBlock: {default: '26px 30px', [PHONE]: '18px 24px'}},
  h1: {margin: 0, fontFamily: GROTESK, fontWeight: 600, fontSize: {default: 80, [NARROW]: 62, [PHONE]: 44}, lineHeight: {default: '78px', [NARROW]: '62px', [PHONE]: '45px'}, letterSpacing: '-0.05em', textWrap: 'balance'},
  lede: {margin: 0, fontSize: 18, lineHeight: '27px', maxWidth: 400},

  stage: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 8fr) minmax(0, 4fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 24, alignItems: 'start'},
  figure: {margin: 0},
  room: {display: 'block', width: '100%', height: {default: 'clamp(460px, calc(100dvh - 330px), 640px)', [NARROW]: 520, [PHONE]: 340}},
  roomWords: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 2fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 4, paddingBlockStart: 16},
  roomName: {margin: 0, fontFamily: GROTESK, fontWeight: 600, fontSize: 24, lineHeight: '28px', letterSpacing: '-0.03em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},
  side: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 26},
  plan: {display: 'block', width: '100%', height: 'auto'},
  planRoom: {cursor: 'pointer', outlineStyle: 'none', fill: {default: 'transparent', ':hover': 'var(--color-accent-muted)', ':focus-visible': 'var(--color-accent-muted)'}},
  planOn: {fill: 'var(--color-accent)'},

  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 3},
  tray: {display: 'flex', flexDirection: 'column', gap: 14},
  trayRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center'},
  trayName: {fontWeight: 600, fontSize: 16, lineHeight: '20px'},
  traySample: {display: 'block', color: 'var(--color-text-secondary)', fontSize: 15, lineHeight: '20px', fontWeight: 400},
  samples: {display: 'flex', gap: 6},
  sample: {width: 48, height: 48, overflow: 'hidden', transitionProperty: 'transform', transitionDuration: '0.18s', transform: {default: 'translateY(0)', ':hover': 'translateY(-3px)'}},
  sampleOn: {outlineWidth: 3, outlineColor: 'var(--color-text-primary)', outlineOffset: 2},
  looks: {display: 'flex', flexWrap: 'wrap', gap: 18},
  look: {minHeight: 44, fontSize: 16, color: 'var(--color-text-secondary)', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 5},
  lookOn: {color: 'var(--color-text-primary)', fontWeight: 600, textDecorationLine: 'underline'},

  section: {paddingBlock: {default: 112, [PHONE]: 68}},
  h2: {margin: 0, fontFamily: GROTESK, fontWeight: 600, fontSize: {default: 56, [PHONE]: 36}, lineHeight: {default: '57px', [PHONE]: '38px'}, letterSpacing: '-0.045em', textWrap: 'balance', maxWidth: 760},
  details: {display: 'grid', gridTemplateColumns: {default: '5fr 4fr 3fr', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 32, marginBlockStart: 44, alignItems: 'start'},
  detail: {display: 'block', width: '100%', height: {default: 380, [PHONE]: 300}, backgroundColor: 'var(--hr-paper)', marginBlockEnd: 14},

  phaseHead: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', gap: 24},
  fee: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 20, rowGap: 4, marginBlock: '40px 24px'},
  feeBig: {fontWeight: 600, fontSize: {default: 72, [PHONE]: 54}, lineHeight: 1, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  bar: {display: 'flex', height: 84, gap: 3},
  seg: {minWidth: 34, display: 'flex', alignItems: 'end', padding: 10, color: '#FFFFFF', fontWeight: 600, fontSize: 16, lineHeight: '18px', transitionProperty: 'flex-grow', transitionDuration: '0.45s', transitionTimingFunction: 'cubic-bezier(0.3, 0.7, 0.2, 1)'},
  phases: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 28, marginBlockStart: 28},
  phaseName: {display: 'flex', alignItems: 'center', gap: 10, margin: '0 0 6px', fontFamily: GROTESK, fontWeight: 600, fontSize: 21, lineHeight: '26px', letterSpacing: '-0.025em'},
  dot: {width: 14, height: 14, flexShrink: 0},

  callBand: {backgroundColor: 'var(--color-background-card)'},
  call: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 4fr) minmax(0, 4fr)', [NARROW]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 48, [PHONE]: 36}, alignItems: 'start'},
  callWords: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  chosen: {marginBlock: '26px 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8},
  chosenRow: {display: 'flex', alignItems: 'center', gap: 12, fontSize: 16},
  chip: {width: 28, height: 28, flexShrink: 0},
  month: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 2, textAlign: 'center'},
  monthName: {margin: '0 0 12px', fontFamily: GROTESK, fontWeight: 600, fontSize: 21, letterSpacing: '-0.025em'},
  week: {fontSize: 14, color: 'var(--color-text-secondary)', paddingBlock: 6},
  date: {height: 46, textAlign: 'center', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', cursor: 'default', opacity: 0.55, display: 'grid', placeItems: 'center'},
  dateOpen: {cursor: 'pointer', opacity: 1, fontWeight: 600, color: 'var(--color-text-primary)', backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-accent-muted)'}},
  dateOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  form: {display: 'flex', flexDirection: 'column', gap: 18},
  times: {display: 'flex', flexWrap: 'wrap', gap: 8},
  time: {minHeight: 46, paddingInline: 16, backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-accent-muted)'}, fontSize: 16, fontWeight: 600},
  timeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  bad: {margin: 0, color: 'var(--color-text-error)', fontSize: 15},

  footer: {paddingBlock: 40},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12},
});

// ============= PLAN AND DETAILS =============

function HousePlan({roomId, onPick}: {roomId: RoomId; onPick: (id: RoomId) => void}) {
  return (
    <svg viewBox="0 0 360 260" role="group" aria-label="Plan of the house. Choose a room." {...stylex.props(s.plan)}>
      {ROOMS.map(room => {
        const isOn = room.id === roomId;
        const pick = () => onPick(room.id);
        return (
          <g
            key={room.id}
            role="button"
            tabIndex={0}
            aria-pressed={isOn}
            aria-label={room.name}
            onClick={pick}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pick();
              }
            }}
            {...stylex.props(s.planRoom, isOn && s.planOn)}>
            <path d={room.path} />
          </g>
        );
      })}
      <g fill="none" stroke="var(--hr-line)" strokeWidth="1.4" opacity="0.42" pointerEvents="none">
        <path d="M18 40 h16 v70 h-16Z M70 104 h84 v22 h-84Z M92 60 h40 v18 h-40Z M330 20 h14 v110 h-14Z M236 52 h64 v26 h-64Z M206 20 h110 M60 170 h72 v66 h-72Z M66 176 h26 v14 h-26Z M100 176 h26 v14 h-26Z M250 224 h64 v18 h-64Z M222 150 h18 v34 h-18Z" />
        <circle cx="231" cy="167" r="5" />
      </g>
      <g fill="none" stroke="var(--hr-line)" pointerEvents="none">
        <path d="M10 10 H350 V250 H10Z" strokeWidth="6" />
        <path d="M196 10 V84 M196 112 V138 M10 138 H60 M88 138 H350 M214 138 V176 M214 204 V250" strokeWidth="5" />
        <path d="M196 112 A28 28 0 0 0 168 84 H196 M60 138 A28 28 0 0 1 88 166 V138 M214 204 A28 28 0 0 1 186 176 H214" strokeWidth="1.4" />
      </g>
      <g stroke="var(--color-background-body)" strokeWidth="3" pointerEvents="none">
        <path d="M10 34 V116 M244 10 H304 M10 176 V226 M350 176 V224" />
      </g>
      <g fontSize="13" fontWeight="600" textAnchor="middle" pointerEvents="none">
        {ROOMS.map(room => (
          <text key={room.id} x={room.x} y={room.y + (room.id === 'kitchen' ? 34 : room.id === 'living' ? -34 : 12)} fill={room.id === roomId ? 'var(--color-on-accent)' : 'var(--color-text-primary)'}>
            {room.name}
          </text>
        ))}
      </g>
    </svg>
  );
}

function Dim({x1, x2, y, label}: {x1: number; x2: number; y: number; label: string}) {
  return (
    <g>
      <path d={\`M\${x1} \${y} H\${x2} M\${x1} \${y - 9} V\${y + 9} M\${x2} \${y - 9} V\${y + 9}\`} stroke="var(--hr-line)" strokeWidth="1.5" />
      <text x={(x1 + x2) / 2} y={y - 10} textAnchor="middle" fontSize="16" fill="var(--hr-line)">
        {label}
      </text>
    </g>
  );
}

function SeatDetail() {
  return (
    <svg viewBox="0 0 520 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Section through the window seat, 24 inches deep and 18 inches high" {...stylex.props(s.detail)}>
      <path d="M96 30 H122 V320 H96Z" fill="var(--hr-line)" opacity="0.8" />
      <path d="M102 60 H116 V190 H102Z" fill="var(--hr-paper)" />
      <path d="M122 206 H392 V222 H122Z M376 222 H392 V320 H376Z" fill={TIMBER} />
      <path d="M126 176 Q126 168 136 168 H378 Q390 168 390 180 V206 H126Z" fill={CLOTH} />
      <path d="M128 90 Q160 84 172 108 L166 168 H128Z" fill={CLOTH} opacity="0.7" />
      <path d="M150 246 H300 V304 H150Z" fill="none" stroke="var(--hr-line)" strokeWidth="2" />
      <path d="M172 246 V304 M196 246 V304 M220 246 V304 M244 246 V304 M270 246 V304" stroke="var(--hr-line)" strokeWidth="2" />
      <path d="M320 292 q24 -14 0 -28 q24 -14 0 -28" stroke="var(--color-accent)" strokeWidth="2.4" fill="none" />
      <path d="M40 320 H480" stroke="var(--hr-line)" strokeWidth="3" />
      <path d="M210 150 Q220 118 244 126 M200 156 Q250 134 296 154 L362 146 M296 156 L340 120 L386 166" stroke="var(--hr-line)" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.24" />
      <circle cx="204" cy="118" r="18" fill="var(--hr-line)" opacity="0.24" />
      <Dim x1={122} x2={392} y={354} label="24 in" />
      <path d="M432 168 V320 M423 168 H441 M423 320 H441" stroke="var(--hr-line)" strokeWidth="1.5" />
      <text x="446" y="250" fontSize="16" fill="var(--hr-line)">
        18 in
      </text>
    </svg>
  );
}

function RailDetail() {
  return (
    <svg viewBox="0 0 420 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Stair rail turning a corner in one piece of timber" {...stylex.props(s.detail)}>
      <path d="M40 340 V290 H110 V240 H180 V190 H250 V140 H320 V90 H390" fill="none" stroke="var(--hr-line)" strokeWidth="3" />
      <path d="M40 340 V290 H110 V240 H180 V190 H250 V140 H320 V90 H390 V340Z" fill={STONE} opacity="0.5" />
      {[75, 145, 215, 285, 355].map((x, i) => (
        <path key={x} d={\`M\${x} \${290 - i * 50} V\${170 - i * 30}\`} stroke="var(--hr-line)" strokeWidth="3" />
      ))}
      <path d="M46 204 Q34 180 62 172 L346 44 Q374 34 382 60" fill="none" stroke={TIMBER} strokeWidth="22" strokeLinecap="round" />
      <path d="M46 204 Q34 180 62 172 L346 44 Q374 34 382 60" fill="none" stroke={SHADE} strokeOpacity="0.2" strokeWidth="3" />
      <circle cx="96" cy="84" r="46" fill="var(--color-background-card)" stroke="var(--hr-line)" strokeWidth="1.6" />
      <path d="M128 118 L176 126" stroke="var(--hr-line)" strokeWidth="1.6" />
      <path d="M72 84 Q72 60 96 60 Q120 60 120 84 Q120 102 108 104 H84 Q72 102 72 84Z" fill={TIMBER} stroke="var(--hr-line)" strokeWidth="2" />
    </svg>
  );
}

function PullDetail() {
  return (
    <svg viewBox="0 0 320 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Two drawers with a finger pull cut into the top edge, five eighths of an inch deep" {...stylex.props(s.detail)}>
      <path d="M50 56 H270 V170 H50Z M50 182 H270 V296 H50Z" fill={TIMBER} />
      <path d="M50 56 H270 V170 H50Z M50 182 H270 V296 H50Z" fill="url(#hr-wood)" />
      <path d="M116 56 H204 Q200 84 160 84 Q120 84 116 56Z M116 182 H204 Q200 210 160 210 Q120 210 116 182Z" fill={SHADE} opacity="0.6" />
      <path d="M50 56 H270 V170 H50Z M50 182 H270 V296 H50Z" fill="none" stroke="var(--hr-line)" strokeWidth="2.4" />
      <Dim x1={116} x2={204} y={42} label="3 1/2 in" />
      <Dim x1={50} x2={270} y={338} label="22 in" />
    </svg>
  );
}

// ============= PAGE =============

export default function SmbInteriorDesignStudio() {
  const [roomId, setRoomId] = useState<RoomId>('living');
  const [scheme, setScheme] = useState<Scheme>(BUILT);
  const [size, setSize] = useState<Size>('floor');
  const [day, setDay] = useState<number>(13);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [isTried, setTried] = useState(false);
  const [isBooked, setBooked] = useState(false);
  const roomRef = useRef<HTMLElement>(null);
  const howRef = useRef<HTMLElement>(null);
  const callRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const room = ROOMS.find(r => r.id === roomId) ?? ROOMS[0];
  const job = JOBS[size];
  const weeks = job.weeks[0] + job.weeks[1] + job.weeks[2] + job.weeks[3];
  const paint = {
    '--hr-wall': sampleOf('wall', scheme.wall).color,
    '--hr-cloth': sampleOf('cloth', scheme.cloth).color,
    '--hr-timber': sampleOf('timber', scheme.timber).color,
    '--hr-stone': sampleOf('stone', scheme.stone).color,
  } as CSSProperties;
  const hasMail = email.includes('@');
  const book = () => {
    setTried(true);
    if (time && name.trim() && hasMail) setBooked(true);
  };

  return (
    <div style={{...theme, ...paint}} {...stylex.props(s.root)}>
      <RoomDefs />
      <header {...stylex.props(s.wrap, s.header)}>
        <span {...stylex.props(s.brand)}>Halden Rowe</span>
        <Button variant="ghost" xstyle={s.hideOnPhone} label="The house" onClick={() => go(roomRef)} />
        <Button variant="ghost" xstyle={s.hideOnPhone} label="How it works" onClick={() => go(howRef)} />
        <Button variant="primary" xstyle={s.btn} label="Talk to us" onClick={() => go(callRef)} />
      </header>

      <main>
        <section ref={roomRef} {...stylex.props(s.wrap)}>
          <div {...stylex.props(s.top)}>
            <h1 {...stylex.props(s.h1)}>We design houses from the inside</h1>
            <p {...stylex.props(s.lede)}>This is one we finished on Alder Street. Walk through it, then swap the samples until it looks like yours.</p>
          </div>
          <div {...stylex.props(s.stage)}>
            <figure {...stylex.props(s.figure)}>
              <svg viewBox="0 0 1200 760" preserveAspectRatio="xMidYMax slice" role="img" aria-label={\`\${room.name}. \${sampleOf('wall', scheme.wall).name} walls, \${sampleOf('timber', scheme.timber).name} timber.\`} {...stylex.props(s.room)}>
                {roomId === 'living' && <Living />}
                {roomId === 'kitchen' && <Kitchen />}
                {roomId === 'bedroom' && <Bedroom />}
                {roomId === 'bath' && <Bath />}
              </svg>
              <figcaption aria-live="polite" {...stylex.props(s.roomWords)}>
                <div>
                  <h2 {...stylex.props(s.roomName)}>{room.name}</h2>
                  <p {...stylex.props(s.quiet)}>{room.size}</p>
                </div>
                <p {...stylex.props(s.quiet)}>{room.text}</p>
              </figcaption>
            </figure>
            <div {...stylex.props(s.side)}>
              <HousePlan roomId={roomId} onPick={setRoomId} />
              <div {...stylex.props(s.tray)}>
                {TRAY.map(group => (
                  <div key={group.id} role="group" aria-label={group.name} {...stylex.props(s.trayRow)}>
                    <span {...stylex.props(s.trayName)}>
                      {group.name}
                      <span {...stylex.props(s.traySample)}>{sampleOf(group.id, scheme[group.id]).name}</span>
                    </span>
                    <span {...stylex.props(s.samples)}>
                      {group.samples.map(sample => {
                        const isOn = scheme[group.id] === sample.id;
                        const pattern = group.id === 'wall' ? undefined : group.id === 'cloth' ? 'url(#hr-weave)' : group.id === 'timber' ? 'url(#hr-wood)' : 'url(#hr-veins)';
                        return (
                          <button key={sample.id} type="button" aria-pressed={isOn} aria-label={sample.name} title={sample.name} onClick={() => setScheme({...scheme, [group.id]: sample.id})} {...stylex.props(s.tap, s.sample, isOn && s.sampleOn)}>
                            <svg width="48" height="48" aria-hidden="true" style={{display: 'block'}}>
                              <rect width="48" height="48" fill={sample.color} />
                              {pattern && <rect width="48" height="48" fill={pattern} />}
                              {group.id === 'wall' && <path d="M0 38 H48 V48 H0Z" fill="#FFFFFF" opacity="0.4" />}
                            </svg>
                          </button>
                        );
                      })}
                    </span>
                  </div>
                ))}
                <div {...stylex.props(s.looks)}>
                  {SCHEMES.map(x => {
                    const isOn = isSame(x.scheme, scheme);
                    return (
                      <button key={x.name} type="button" aria-pressed={isOn} onClick={() => setScheme(x.scheme)} {...stylex.props(s.tap, s.look, isOn && s.lookOn)}>
                        {x.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Three things nobody notices, on purpose</h2>
          <div {...stylex.props(s.details)}>
            <article>
              <SeatDetail />
              <h3 {...stylex.props(s.roomName)}>The seat</h3>
              <p {...stylex.props(s.quiet)}>Heat comes up through a gap behind the cushion. In January the cat knows this.</p>
            </article>
            <article>
              <RailDetail />
              <h3 {...stylex.props(s.roomName)}>The rail</h3>
              <p {...stylex.props(s.quiet)}>One piece from the hall to the landing, so your hand never crosses a joint.</p>
            </article>
            <article>
              <PullDetail />
              <h3 {...stylex.props(s.roomName)}>The drawer</h3>
              <p {...stylex.props(s.quiet)}>No handles to catch a pocket on. You pull the wood itself.</p>
            </article>
          </div>
        </section>

        <section ref={howRef} {...stylex.props(s.wrap)}>
          <div {...stylex.props(s.phaseHead)}>
            <h2 {...stylex.props(s.h2)}>How long, and how much</h2>
            <SegmentedControl label="Size of the job" value={size} onChange={value => setSize(value as Size)}>
              <SegmentedControlItem value="room" label="One room" />
              <SegmentedControlItem value="floor" label="One floor" />
              <SegmentedControlItem value="house" label="A house" />
            </SegmentedControl>
          </div>
          <div aria-live="polite" {...stylex.props(s.fee)}>
            <span {...stylex.props(s.feeBig)}>{job.fee}</span>
            <span>
              and about {weeks} weeks. {job.note}
            </span>
          </div>
          <div aria-hidden="true" {...stylex.props(s.bar)}>
            {PHASES.map((phase, i) => (
              <div key={phase.name} style={{flexGrow: job.weeks[i], flexBasis: 0, backgroundColor: phase.paint, color: i === 0 || i === 2 ? '#1F2218' : 'var(--hr-onbar)'}} {...stylex.props(s.seg)}>
                {job.weeks[i]}
              </div>
            ))}
          </div>
          <div {...stylex.props(s.phases)}>
            {PHASES.map((phase, i) => (
              <article key={phase.name}>
                <h3 {...stylex.props(s.phaseName)}>
                  <span style={{backgroundColor: phase.paint}} {...stylex.props(s.dot)} />
                  {phase.name}, {job.weeks[i]} {job.weeks[i] === 1 ? 'week' : 'weeks'}
                </h3>
                <p {...stylex.props(s.quiet)}>{phase.text}</p>
              </article>
            ))}
          </div>
        </section>

        <div {...stylex.props(s.section)} style={{paddingBottom: 0}}>
          <section ref={callRef} {...stylex.props(s.callBand)}>
            <div {...stylex.props(s.wrap, s.section, s.call)}>
              <div {...stylex.props(s.callWords)}>
                <h2 {...stylex.props(s.h2)}>Thirty minutes, no charge</h2>
                <p {...stylex.props(s.quiet)} style={{marginTop: 16, maxWidth: 420}}>
                  Bring one photo of the room that bothers you most. We will have your samples on the table.
                </p>
                <ul {...stylex.props(s.chosen)}>
                  {TRAY.map(group => {
                    const sample = sampleOf(group.id, scheme[group.id]);
                    return (
                      <li key={group.id} {...stylex.props(s.chosenRow)}>
                        <span style={{backgroundColor: sample.color}} {...stylex.props(s.chip)} />
                        {sample.name}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div>
                <h3 {...stylex.props(s.monthName)}>January 2027</h3>
                <div {...stylex.props(s.month)}>
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={\`\${d}\${i}\`} aria-hidden="true" {...stylex.props(s.week)}>
                      {d}
                    </span>
                  ))}
                  {[0, 1, 2, 3, 4].map(i => (
                    <span key={i} />
                  ))}
                  {Array.from({length: 31}, (_, i) => {
                    const date = i + 1;
                    const isOpen = date in OPEN_CALLS;
                    const isOn = date === day;
                    return isOpen ? (
                      <button
                        key={date}
                        type="button"
                        aria-pressed={isOn}
                        aria-label={\`\${dayName(date)}, January \${date}\`}
                        onClick={() => {
                          setDay(date);
                          setTime(null);
                          setBooked(false);
                        }}
                        {...stylex.props(s.tap, s.date, s.dateOpen, isOn && s.dateOn)}>
                        {date}
                      </button>
                    ) : (
                      <span key={date} {...stylex.props(s.date)}>
                        {date}
                      </span>
                    );
                  })}
                </div>
              </div>
              {isBooked && time ? (
                <div role="status" {...stylex.props(s.form)}>
                  <h3 {...stylex.props(s.monthName)} style={{marginBottom: 0}}>
                    {dayName(day)}, January {day}, {time}
                  </h3>
                  <p {...stylex.props(s.quiet)}>
                    Marit will call you, {name.trim().split(' ')[0]}. The link and a short list of questions are on their way to {email.trim()}.
                  </p>
                  <Button variant="secondary" xstyle={s.btn} label="Pick another time" onClick={() => setBooked(false)} style={{alignSelf: 'start'}} />
                </div>
              ) : (
                <div {...stylex.props(s.form)}>
                  <h3 {...stylex.props(s.monthName)} style={{marginBottom: 0}}>
                    {dayName(day)}, January {day}
                  </h3>
                  <div role="group" aria-label="Time" {...stylex.props(s.times)}>
                    {(OPEN_CALLS[day] ?? []).map(t => {
                      const isOn = t === time;
                      return (
                        <button key={t} type="button" aria-pressed={isOn} onClick={() => setTime(t)} {...stylex.props(s.tap, s.time, isOn && s.timeOn)}>
                          {t}
                        </button>
                      );
                    })}
                  </div>
                  {isTried && !time && <p {...stylex.props(s.bad)}>Pick a time first.</p>}
                  <TextInput label="Your name" size="lg" value={name} onChange={setName} autoComplete="name" status={isTried && !name.trim() ? {type: 'error', message: 'Who should we ask for?'} : undefined} />
                  <TextInput label="Email" type="email" size="lg" value={email} onChange={setEmail} autoComplete="email" status={isTried && !hasMail ? {type: 'error', message: 'We send the link here'} : undefined} />
                  <Button variant="primary" size="lg" width="100%" label={time ? \`Book \${time}\` : 'Book the call'} onClick={book} />
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.quiet)}>Halden Rowe Architecture, 211 Water Street, Portland, Maine</p>
          <p {...stylex.props(s.quiet)}>(207) 555-0133, studio@haldenrowe.example</p>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};