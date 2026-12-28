var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Broadcast Rundown Console: the producer's desk for a live half hour of news.
 *
 * Frame: LayoutContent only. A top row with what is on air, what is next and
 * the clocks; the whole show as one strip; the rundown; and the chosen story's
 * script and cues.
 *
 * It is really running. The clock ticks, the story on air counts down and then
 * over, and every start time under it is worked out again each second. Next to
 * each start is the latest it can start and still come off on time, so being
 * late is visible on every line. When the show runs long the console says by
 * how much, and offers the story whose length fits the hole best. Dropping,
 * bringing back, stretching, trimming and moving stories all go through the
 * same sums.
 *
 * Space takes the next story.
 *
 * Responsive contract:
 * - >1080px: two monitors and clocks in a row, rundown beside the script.
 * - <=1080px: one column. The next monitor and the late times go, and the
 *   script opens under the story you press.
 *
 * Fixture policy: one authored programme. The only clock is a one second tick.
 * No randomness, no network assets; every picture is drawn here.
 */

import {useEffect, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {ArrowDownIcon, ArrowUpIcon, CheckIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= PICTURES =============

/** Someone facing us, about 100 wide, chin at y 0. */
function Host({x, y, size = 1, skin, hair, coat, isLong}: {x: number; y: number; size?: number; skin: string; hair: string; coat: string; isLong?: boolean}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${size})\`}>
      {isLong && <path d="M-27 14c-8-52 0-74 27-74s35 22 27 74Z" fill={hair} />}
      <path d="M-58 100c0-60 16-82 44-88h28c28 6 44 28 44 88Z" fill={coat} />
      <path d="M-10-10h20v26L0 28-10 16Z" fill={skin} />
      <path d="M-14 12 0 40l14-28 6 4L0 62l-20-46Z" fill="#FFFFFF" opacity="0.92" />
      <ellipse cx="0" cy="-20" rx="21" ry="27" fill={skin} />
      <path d="M-23-18c-4-26 6-36 24-36s26 12 22 36c-4-12-8-16-12-20-10 6-20 6-28 4-4 4-6 8-6 16Z" fill={hair} />
      <circle cx="-8" cy="-18" r="2.500" fill="#1A1A1E" />
      <circle cx="8" cy="-18" r="2.500" fill="#1A1A1E" />
      <path d="M-6-5c4 3 8 3 12 0" stroke="#7A3A2A" strokeWidth="2.500" fill="none" strokeLinecap="round" />
    </g>
  );
}

const DANA = {skin: '#C98B63', hair: '#2A1D1A', coat: '#B4232F', isLong: true};
const THEO = {skin: '#7B4D35', hair: '#17141A', coat: '#24365C'};

type Scene = 'desk' | 'bridge' | 'map' | 'lunch' | 'bread' | 'ads' | 'fire' | 'mayor' | 'bus' | 'weather' | 'football' | 'swim' | 'raccoon' | 'choir';

const SCENES: Record<Scene, ReactNode> = {
  desk: (
    <>
      <path d="M0 0h320v180H0z" fill="#1B2A4E" />
      <path d="M0 96h26V60h24v36h16V44h26v52h20V70h30v26h22V36h22v60h26V58h28v38h18V48h26v48h36v84H0Z" fill="#2B4176" />
      <circle cx="262" cy="34" r="14" fill="#FFD98A" />
      <Host x={112} y={92} {...DANA} />
      <Host x={210} y={92} {...THEO} />
      <path d="M20 146h280l14 34H6Z" fill="#E9ECF2" />
      <path d="M20 146h280v7H20z" fill="#D7303C" />
    </>
  ),
  bridge: (
    <>
      <path d="M0 0h320v180H0z" fill="#6D7F92" />
      <path d="M0 40c60-16 90 8 150-4s110-10 170 4V0H0Z" fill="#56677A" />
      <path d="M0 132h320v48H0z" fill="#334A5E" />
      <path d="M0 116h320v11H0z" fill="#C2492F" />
      <path d="M196 30h12v104h-12zM60 30h12v104H60z" fill="#A63A24" />
      <path d="M0 72Q34 88 66 32q68 130 136 0 60 90 118 84" stroke="#A63A24" strokeWidth="5" fill="none" />
      <path d="M90 78v38M112 92v24M134 98v18M156 92v24M178 78v38M226 66v50M250 88v28M276 104v12" stroke="#A63A24" strokeWidth="3" />
      <Host x={250} y={104} size={1.05} skin="#8E5A3C" hair="#1E1512" coat="#F2B632" isLong />
      <path d="M233 146 243 124" stroke="#1A1A1E" strokeWidth="8" strokeLinecap="round" />
      <path d="M20 10l-8 26M70 4l-8 26M120 14l-8 26M170 2l-8 26M300 8l-8 26M40 70l-8 26M150 60l-8 26M94 140l-8 26M180 148l-8 24M20 130l-8 26M306 76l-8 26" stroke="#DCE6EE" strokeWidth="2.500" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  map: (
    <>
      <path d="M0 0h320v180H0z" fill="#E7E3D6" />
      <path d="M118 0c10 50-20 70 6 110s10 50 2 70h54c10-30-14-50-18-76s18-54 10-104Z" fill="#7FB4D6" />
      <path d="M0 58h320M0 134h320M58 0v180M246 0v180" stroke="#FFFFFF" strokeWidth="11" />
      <path d="M14 96h70l20-38h112l30 34h66" stroke="#D7303C" strokeWidth="8" fill="none" strokeLinejoin="round" />
      <path d="M14 104h72l24 30h112l26-34h64" stroke="#1F8A5B" strokeWidth="8" fill="none" strokeLinejoin="round" />
      <circle cx="146" cy="58" r="17" fill="#D7303C" />
      <path d="M138 50l16 16M154 50l-16 16" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  lunch: (
    <>
      <path d="M0 0h320v180H0z" fill="#F0C75E" />
      <rect x="34" y="34" width="252" height="118" rx="20" fill="#DDE4EA" />
      <rect x="48" y="48" width="104" height="90" rx="12" fill="#BFCAD4" />
      <rect x="166" y="48" width="106" height="40" rx="10" fill="#BFCAD4" />
      <rect x="166" y="98" width="106" height="40" rx="10" fill="#BFCAD4" />
      <path d="M60 114c6-40 74-40 80 0Z" fill="#E89A3C" />
      <circle cx="82" cy="96" r="5" fill="#C24A2B" />
      <circle cx="110" cy="92" r="5" fill="#C24A2B" />
      <g fill="#3D9A56">
        <circle cx="184" cy="68" r="9" />
        <circle cx="202" cy="66" r="9" />
        <circle cx="220" cy="70" r="9" />
        <circle cx="238" cy="66" r="9" />
      </g>
      <path d="M196 118c10-16 38-16 46 0-8 14-36 14-46 0Z" fill="#D7303C" />
    </>
  ),
  bread: (
    <>
      <path d="M0 0h320v180H0z" fill="#7C4B2C" />
      <path d="M0 132h320v48H0z" fill="#5C3520" />
      <path d="M32 134c-10-46 14-72 58-72s66 26 56 72Z" fill="#E2A457" />
      <path d="M62 80l18 22M88 74l18 24M112 80l16 22" stroke="#B87530" strokeWidth="6" strokeLinecap="round" />
      <path d="M170 134c-22-8-18-30 4-36l96-22c20-4 30 14 16 26l-60 32Z" fill="#D08C40" />
      <path d="M196 98l12 18M222 92l12 18M248 86l10 18" stroke="#F0C78A" strokeWidth="5" strokeLinecap="round" />
      <path d="M212 22h72v34h-72l-16-17Z" fill="#FFF4DC" />
      <path d="M224 39h46" stroke="#D7303C" strokeWidth="9" strokeLinecap="round" />
    </>
  ),
  ads: (
    <>
      <path d="M0 0h320v180H0z" fill="#D7303C" />
      <path d="M0 180 180 0h70L70 180ZM150 180 320 10v70L220 180Z" fill="#E8525B" />
      <circle cx="160" cy="90" r="46" fill="#FFFFFF" />
      <path d="M172 62c-22 6-34 20-34 38a22 22 0 1 0 22-20c4-6 8-8 14-10Z" fill="#D7303C" />
      <circle cx="160" cy="102" r="9" fill="#FFFFFF" />
    </>
  ),
  fire: (
    <>
      <path d="M0 0h320v180H0z" fill="#33263E" />
      <path d="M150 90c-30-40 10-50-10-90h110c-20 30 26 50-10 90Z" fill="#5B4A63" />
      <path d="M96 96h150v60H96z" fill="#54404A" />
      <path d="M96 96l30-22v22l30-22v22l30-22v22l30-22v22h30" fill="#6B525C" />
      <path d="M160 102c-22-22 4-34-4-60 30 14 44 40 24 60 10-4 12-10 12-18 12 18 4 34-12 40h-22c-14-6-14-16-10-26 2 4 6 4 12 4Z" fill="#FF8A2B" />
      <path d="M168 112c-8-12 4-18 4-30 14 12 18 26 6 38Z" fill="#FFE08A" />
      <path d="M0 154h320v26H0z" fill="#241A2D" />
      <path d="M24 118h70v36H24z" fill="#D7303C" />
      <path d="M30 124h22v14H30z" fill="#BFE0F2" />
      <circle cx="40" cy="156" r="9" fill="#111" />
      <circle cx="78" cy="156" r="9" fill="#111" />
      <path d="M92 120 148 84" stroke="#E8E8EC" strokeWidth="5" />
      <path d="M150 82c14-6 22-2 28 6" stroke="#9CCBE8" strokeWidth="6" fill="none" strokeLinecap="round" />
    </>
  ),
  mayor: (
    <>
      <path d="M0 0h320v180H0z" fill="#27405C" />
      <path d="M0 0h70v180H0zM250 0h70v180h-70z" fill="#1D3149" />
      <circle cx="160" cy="60" r="38" fill="#35557A" />
      <path d="M128 78h64M134 70V54h8v16M148 70V54h8v16M164 70V54h8v16M178 70V54h8v16M130 50l30-16 30 16Z" stroke="#7FA6CC" strokeWidth="4" fill="none" strokeLinejoin="round" />
      <Host x={84} y={94} {...DANA} size={1.1} />
      <Host x={236} y={94} size={1.1} skin="#E3B592" hair="#C9C4BC" coat="#3A6B4C" />
      <path d="M136 158h50v22h-50z" fill="#E9ECF2" />
      <path d="M130 150h62v10h-62z" fill="#FFFFFF" />
      <path d="M150 134h16v16h-16z" fill="#9CCBE8" />
    </>
  ),
  bus: (
    <>
      <path d="M0 0h320v180H0z" fill="#17203D" />
      <circle cx="270" cy="36" r="18" fill="#F5EFD6" />
      <circle cx="278" cy="31" r="16" fill="#17203D" />
      <path d="M0 140h320v40H0z" fill="#0F162B" />
      <path d="M20 168h40M90 168h40M160 168h40M230 168h40" stroke="#F2C94C" strokeWidth="5" />
      <rect x="44" y="52" width="216" height="98" rx="16" fill="#2FA3A0" />
      <path d="M58 68h40v36H58zM106 68h40v36h-40zM154 68h40v36h-40zM204 68h44v50h-44z" fill="#FFE9A8" />
      <path d="M44 116h216v9H44z" fill="#1F7A78" />
      <circle cx="92" cy="150" r="17" fill="#0B0F1C" />
      <circle cx="214" cy="150" r="17" fill="#0B0F1C" />
      <circle cx="92" cy="150" r="7" fill="#8A93A8" />
      <circle cx="214" cy="150" r="7" fill="#8A93A8" />
      <path d="M260 122l60 10v30l-60-28Z" fill="#FFE9A8" opacity="0.4" />
    </>
  ),
  weather: (
    <>
      <path d="M0 0h320v180H0z" fill="#3D8AC7" />
      <path d="M150 180c-20-30-56-26-60-60s30-30 38-60 50-50 92-42 60 40 100 30v132Z" fill="#7CC088" />
      <circle cx="230" cy="58" r="17" fill="#FFD23F" />
      <path d="M230 30v-8M230 94v-8M202 58h-8M266 58h-8M210 38l-6-6M250 78l6 6M250 38l6-6M210 78l-6 6" stroke="#FFD23F" strokeWidth="4" strokeLinecap="round" />
      <path d="M182 132a16 16 0 0 1 14-16 22 22 0 0 1 42-2 15 15 0 0 1 2 30h-44a14 14 0 0 1-14-12Z" fill="#FFFFFF" />
      <path d="M196 152l-5 13M214 152l-5 13M232 152l-5 13" stroke="#DCEBFA" strokeWidth="5" strokeLinecap="round" />
      <Host x={64} y={96} size={1.1} skin="#B57B52" hair="#1C1614" coat="#F27E3A" isLong />
    </>
  ),
  football: (
    <>
      <path d="M0 0h320v180H0z" fill="#2E8B4E" />
      <path d="M0 0h54v180H0zM108 0h54v180h-54zM216 0h54v180h-54z" fill="#349A58" />
      <path d="M160 0v180M320 40h-54v100h54" stroke="#E8F5EA" strokeWidth="4" fill="none" />
      <circle cx="160" cy="90" r="34" stroke="#E8F5EA" strokeWidth="4" fill="none" />
      <g>
        <circle cx="206" cy="60" r="11" fill="#7B4D35" />
        <path d="M192 74h28l4 38h-36Z" fill="#D7303C" />
        <path d="M196 112l-14 34M214 112l18 28" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
        <circle cx="112" cy="72" r="11" fill="#E3B592" />
        <path d="M98 86h28l4 36H94Z" fill="#2F5FD0" />
        <path d="M102 122l-8 32M120 122l16 28" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
      </g>
      <circle cx="248" cy="148" r="11" fill="#FFFFFF" />
      <path d="M248 141l6 5-2 7h-8l-2-7Z" fill="#1A1A1E" />
    </>
  ),
  swim: (
    <>
      <path d="M0 0h320v180H0z" fill="#F6C48E" />
      <path d="M0 74h320v106H0z" fill="#2E7D9A" />
      <circle cx="80" cy="72" r="24" fill="#FFF0C2" />
      <path d="M0 74h320v106H0z" fill="#2E7D9A" opacity="0.88" />
      <path d="M210 74v-18h54l-12 18Z" fill="#FFFFFF" />
      <path d="M0 98c20-10 40-10 60 0s40 10 60 0 40-10 60 0 40 10 60 0 40-10 80 0v14c-40-10-60-10-80 0s-40 10-60 0-40-10-60 0-40 10-60 0-40-10-60 0Z" fill="#46A0BC" />
      <circle cx="158" cy="116" r="17" fill="#C98B63" />
      <path d="M141 114a17 17 0 0 1 34 0Z" fill="#D7303C" />
      <path d="M170 124c14-34 34-40 52-22" stroke="#C98B63" strokeWidth="12" fill="none" strokeLinecap="round" />
      <path d="M0 132c30-12 60-12 90 0s60 12 90 0 70-12 140 0v48H0Z" fill="#256A85" />
      <path d="M116 142h34M196 150h40M40 156h50" stroke="#7CC3D8" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  raccoon: (
    <>
      <path d="M0 0h320v180H0z" fill="#CFA36B" />
      <path d="M14 14h60v44H14zM88 14h60v44H88zM162 14h60v44h-60zM236 14h60v44h-60zM14 70h60v44H14zM236 70h60v44h-60z" fill="#A67C48" />
      <path d="M26 22h36M100 22h36M174 22h36M248 22h36M26 78h36M248 78h36" stroke="#7A5830" strokeWidth="4" />
      <path d="M104 52l22 30M216 52l-22 30" stroke="#5E6470" strokeWidth="26" strokeLinecap="round" />
      <ellipse cx="160" cy="112" rx="60" ry="50" fill="#7C8390" />
      <path d="M102 104c16-14 38-12 50 4l8 16 8-16c12-16 34-18 50-4-6 22-26 32-46 24h-24c-20 8-40-2-46-24Z" fill="#2A2C33" />
      <circle cx="132" cy="110" r="9" fill="#FFFFFF" />
      <circle cx="188" cy="110" r="9" fill="#FFFFFF" />
      <circle cx="133" cy="111" r="5" fill="#111" />
      <circle cx="187" cy="111" r="5" fill="#111" />
      <path d="M136 136c10-12 38-12 48 0 0 16-10 22-24 22s-24-6-24-22Z" fill="#E6E8EC" />
      <ellipse cx="160" cy="134" rx="8" ry="6" fill="#17171B" />
      <path d="M0 158h320v22H0z" fill="#8A5F33" />
      <path d="M196 146h66v24h-66z" fill="#FFFFFF" />
      <path d="M196 146l33 14 33-14" stroke="#C9C4BC" strokeWidth="3" fill="none" />
    </>
  ),
  choir: (
    <>
      <path d="M0 0h320v180H0z" fill="#E88B6A" />
      <path d="M0 0h320v52H0z" fill="#C9637B" />
      <circle cx="250" cy="60" r="22" fill="#FFE3A3" />
      <path d="M0 96h320v84H0z" fill="#355C7D" />
      <path d="M0 142h320v38H0z" fill="#6B4A33" />
      <path d="M0 142h320v6H0z" fill="#8A6244" />
      {[50, 92, 134, 176, 218, 260].map((x, i) => (
        <g key={x} transform={\`translate(\${x} \${i % 2 ? 84 : 92})\`}>
          <path d="M-18 74c0-40 6-52 18-52s18 12 18 52Z" fill={i % 2 ? '#24365C' : '#F2EFE6'} />
          <circle cy="8" r="14" fill={['#C98B63', '#7B4D35', '#E3B592', '#A56C4C', '#E3B592', '#5C3A28'][i]} />
          <path d="M-14 6a14 14 0 0 1 28 0c-8-6-20-6-28 0Z" fill={['#2A1D1A', '#17141A', '#C98A3C', '#1E1512', '#8A4B2A', '#17141A'][i]} />
          <ellipse cy="14" rx="4" ry="5" fill="#6B2430" />
        </g>
      ))}
    </>
  ),
};

function Picture({scene}: {scene: Scene}) {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" {...stylex.props(s.picture)} aria-hidden>
      {SCENES[scene]}
    </svg>
  );
}

// ============= FIXTURES =============

interface Story {
  id: Scene | 'ads2' | 'goodnight';
  title: string;
  who: string;
  shot: string;
  scene: Scene;
  length: number;
  /** Seconds in, and what the gallery does. */
  cues: [number, string][];
  script: string;
  /** Something that has not turned up yet. */
  missing?: string;
  canDrop?: boolean;
  isBreak?: boolean;
  isDropped?: boolean;
}

const START_AT = 18 * 3600;
const OFF_AT = START_AT + 28 * 60 + 30;

const STORIES: Story[] = [
  {id: 'desk', title: 'Hello and headlines', who: 'Dana, Theo', shot: 'Camera 1', scene: 'desk', length: 45, cues: [[0, 'Camera 1'], [8, 'Headline pictures']], script: 'Good evening. The bridge is shut, the paint factory is on fire, and there is a raccoon in the post office. This is The Six.'},
  {id: 'bridge', title: 'The harbour bridge is shut', who: 'Imani', shot: 'Live', scene: 'bridge', length: 130, cues: [[0, 'Camera 2'], [15, 'Live from the bridge'], [110, 'Back to Dana']], script: 'Engineers closed the harbour bridge at four this afternoon after finding a crack you could post a letter through.'},
  {id: 'map', title: 'How to get home', who: 'Dana', shot: 'Map', scene: 'map', length: 65, cues: [[0, 'Map, full screen'], [40, 'Ferry times']], script: 'If you are heading north, go by the ring road. The ferry is free tonight, and it is running every ten minutes.'},
  {id: 'lunch', title: 'School lunches vote', who: 'Theo', shot: 'Clip', scene: 'lunch', length: 110, cues: [[0, 'Camera 3'], [12, 'Clip'], [100, 'Camera 3']], script: 'Every child in the city will get a hot lunch from September. The vote was close, and the peas were cold.'},
  {id: 'bread', title: 'What a loaf costs now', who: 'Theo', shot: 'Clip', scene: 'bread', length: 95, cues: [[0, 'Clip'], [80, 'Camera 3']], script: 'A loaf now costs forty cents more than it did at Christmas. We asked a baker to show us where the money goes.'},
  {id: 'ads', title: 'Break', who: '', shot: 'Adverts', scene: 'ads', length: 150, isBreak: true, cues: [[0, 'Adverts'], [140, 'Stand by in the studio']], script: 'No one is talking. Drink some water.'},
  {id: 'fire', title: 'Fire at the paint factory', who: 'Josef', shot: 'Live', scene: 'fire', length: 150, cues: [[0, 'Camera 2'], [10, 'Live from Dock Road'], [135, 'Camera 2']], script: 'Everyone is out and safe. Firefighters say it will burn until morning, and that the smoke may change color.'},
  {id: 'mayor', title: 'The mayor answers', who: 'Dana', shot: 'Camera 2', scene: 'mayor', length: 220, cues: [[0, 'Camera 2, both of them'], [12, 'Name on screen: Elin Strand, Mayor'], [95, 'Clip of the crack'], [130, 'Camera 1, close on the mayor'], [205, 'Dana thanks her']], script: 'Mayor Strand, the crack was reported in March. It is now October. What happened in between? People will be sitting in traffic tonight wanting to know who read that report, and what they did with it. When will the bridge open again?'},
  {id: 'bus', title: 'Buses all night', who: 'Theo', shot: 'Clip', scene: 'bus', length: 70, missing: 'The clip isn’t in yet', cues: [[0, 'Camera 3'], [9, 'Clip'], [60, 'Camera 3']], script: 'From tonight six routes will run until dawn. We rode the first one with a nurse, a baker and a man who had missed his stop.'},
  {id: 'choir', title: 'The choir on the pier', who: 'Dana', shot: 'Clip', scene: 'choir', length: 80, canDrop: true, cues: [[0, 'Clip'], [70, 'Camera 1']], script: 'With the bridge shut, the harbour went quiet. So the Dock Road choir walked out along the pier and filled it.'},
  {id: 'ads2', title: 'Break', who: '', shot: 'Adverts', scene: 'ads', length: 150, isBreak: true, cues: [[0, 'Adverts'], [140, 'Stand by in the studio']], script: 'No one is talking. Priya, you’re on after this.'},
  {id: 'weather', title: 'Weather', who: 'Priya', shot: 'Camera 4', scene: 'weather', length: 160, cues: [[0, 'Camera 4'], [20, 'Tonight'], [80, 'The week']], script: 'Rain until midnight, then clear. If you are near Dock Road, keep the windows shut.'},
  {id: 'football', title: 'Football', who: 'Sam', shot: 'Clip', scene: 'football', length: 180, cues: [[0, 'Camera 3'], [10, 'Goals'], [150, 'Table']], script: 'Two late goals, one of them on purpose. Sam has the evening’s football.'},
  {id: 'swim', title: 'She swam it twice', who: 'Sam', shot: 'Clip', scene: 'swim', length: 75, canDrop: true, missing: 'Her name needs checking', cues: [[0, 'Clip'], [65, 'Camera 3']], script: 'She swam the channel in eleven hours, had a sandwich, and swam back.'},
  {id: 'raccoon', title: 'Raccoon in the post office', who: 'Theo', shot: 'Clip', scene: 'raccoon', length: 40, canDrop: true, cues: [[0, 'Clip'], [34, 'Camera 1']], script: 'It came in on Monday with a parcel. It has since sorted, in the loosest sense, nine hundred letters.'},
  {id: 'goodnight', title: 'Goodnight', who: 'Dana, Theo', shot: 'Camera 1', scene: 'desk', length: 30, cues: [[0, 'Camera 1'], [18, 'Music'], [28, 'Fade']], script: 'That is The Six. Get home safe, and take the ferry.'},
];

// ============= THE SUMS =============

interface Show {
  stories: Story[];
  /** The story on air, by id; empty once the show is over. */
  live: string;
  elapsed: number;
  /** How long each finished story really took. */
  took: Record<string, number>;
}

const FIRST: Show = {
  stories: STORIES,
  live: 'mayor',
  elapsed: 141,
  took: {desk: 47, bridge: 138, map: 63, lunch: 108, bread: 92, ads: 150, fire: 149},
};

type Action =
  | {type: 'tick'}
  | {type: 'take'}
  | {type: 'again'}
  | {type: 'length'; id: string; by: number}
  | {type: 'drop'; id: string; isDropped: boolean}
  | {type: 'ready'; id: string}
  | {type: 'move'; id: string; by: number};

const change = (show: Show, id: string, patch: Partial<Story>): Show => ({...show, stories: show.stories.map(story => (story.id === id ? {...story, ...patch} : story))});

/** What is still to come, in order, without what was dropped. */
function comingOf(show: Show): Story[] {
  if (!show.live) return [];
  const at = show.stories.findIndex(({id}) => id === show.live);
  return show.stories.slice(at + 1).filter(({isDropped}) => !isDropped);
}

function run(show: Show, action: Action): Show {
  switch (action.type) {
    case 'tick':
      return show.live ? {...show, elapsed: show.elapsed + 1} : show;
    case 'take': {
      if (!show.live) return show;
      const next = comingOf(show)[0];
      return {...show, took: {...show.took, [show.live]: show.elapsed}, live: next?.id ?? '', elapsed: 0};
    }
    case 'again':
      return {...FIRST, live: 'desk', elapsed: 0, took: {}};
    case 'length': {
      const story = show.stories.find(({id}) => id === action.id);
      return story ? change(show, action.id, {length: Math.min(599, Math.max(5, story.length + action.by))}) : show;
    }
    case 'drop':
      return change(show, action.id, {isDropped: action.isDropped});
    case 'ready':
      return change(show, action.id, {missing: undefined});
    default: {
      const from = show.stories.findIndex(({id}) => id === action.id);
      const to = from + action.by;
      const live = show.stories.findIndex(({id}) => id === show.live);
      if (to <= live || to >= show.stories.length) return show;
      const stories = [...show.stories];
      [stories[from], stories[to]] = [stories[to], stories[from]];
      return {...show, stories};
    }
  }
}

interface Line {
  story: Story;
  state: 'done' | 'live' | 'coming' | 'dropped';
  /** When it starts, going by what has happened so far. */
  starts: number;
  /** The latest it can start and still come off on time. */
  latest: number;
  lasts: number;
}

function timesOf(show: Show): {lines: Line[]; ends: number; now: number} {
  const liveAt = show.live ? show.stories.findIndex(({id}) => id === show.live) : show.stories.length;
  let at = START_AT;
  let now = START_AT;
  const lines = show.stories.map((story, i): Line => {
    const state = i === liveAt ? 'live' : story.isDropped ? 'dropped' : i < liveAt ? 'done' : 'coming';
    let lasts = story.length;
    if (state === 'done') lasts = show.took[story.id] ?? 0;
    if (state === 'live') {
      lasts = Math.max(story.length, show.elapsed);
      now = at + show.elapsed;
    }
    const line = {story, state, starts: at, latest: 0, lasts} as Line;
    if (state !== 'dropped') at += lasts;
    return line;
  });
  const ends = at;
  let latest = OFF_AT;
  for (const line of [...lines].reverse()) {
    if (line.state !== 'dropped') latest -= line.lasts;
    line.latest = latest;
  }
  return {lines, ends, now: show.live ? now : ends};
}

const pad = (n: number) => String(n).padStart(2, '0');
const length = (seconds: number) => \`\${Math.floor(Math.abs(seconds) / 60)}:\${pad(Math.abs(seconds) % 60)}\`;
const clock = (seconds: number) => \`\${pad(Math.floor(seconds / 3600))}:\${pad(Math.floor(seconds / 60) % 60)}:\${pad(seconds % 60)}\`;

// ============= PIECES =============

function Monitor({story, isLive, time}: {story?: Story; isLive: boolean; time?: string}) {
  const name = story?.id === 'mayor' ? 'Elin Strand, Mayor' : '';
  return (
    <figure {...stylex.props(s.monitor, isLive ? s.monitorLive : s.monitorNext, !story && s.monitorOff)} aria-label={isLive ? \`On air: \${story?.title ?? 'nothing'}\` : \`Next: \${story?.title ?? 'nothing'}\`}>
      {story && <Picture scene={story.scene} />}
      {story ? <span {...stylex.props(s.lamp, isLive ? s.lampLive : s.lampNext)}>{isLive ? 'On air' : 'Next'}</span> : <span {...stylex.props(s.dark)}>{isLive ? 'Off air' : 'Nothing after this'}</span>}
      {isLive && name && <span {...stylex.props(s.nameTag, s.nameLive)}>{name}</span>}
      {story && isLive && time && <span {...stylex.props(s.bug)}>{time}</span>}
      {!isLive && story && <span {...stylex.props(s.nameTag, s.nameNext)}>{story.title}</span>}
    </figure>
  );
}

/** The whole show at one scale, with the line it must not cross. */
function Strip({lines, now, ends, chosen, onChoose}: {lines: Line[]; now: number; ends: number; chosen: string; onChoose: (id: string) => void}) {
  const last = Math.max(ends, OFF_AT) + 12;
  const at = (time: number) => \`\${((time - START_AT) / (last - START_AT)) * 100}%\`;
  return (
    <div {...stylex.props(s.strip)} role="group" aria-label="The whole show">
      {lines
        .filter(({state}) => state !== 'dropped')
        .map(({story, state, starts, lasts}) => (
          <button
            key={story.id}
            type="button"
            aria-label={\`\${story.title}, \${length(lasts)}\`}
            onClick={() => onChoose(story.id)}
            {...stylex.props(s.block, s.place(at(starts), \`calc(\${((lasts / (last - START_AT)) * 100).toFixed(3)}% - 3px)\`), state === 'done' && s.blockDone, story.isBreak && s.blockBreak, state === 'live' && s.blockLive, starts + lasts > OFF_AT + 3 && s.blockOver, story.id === chosen && s.blockChosen)}>
            <span {...stylex.props(s.blockText)}>{story.title}</span>
          </button>
        ))}
      <span {...stylex.props(s.offLine, s.left(at(OFF_AT)))} />
      <span {...stylex.props(s.nowLine, s.left(at(now)))} />
    </div>
  );
}

interface DetailProps {
  line: Line;
  elapsed: number;
  isFirst: boolean;
  isLast: boolean;
  send: (action: Action) => void;
}

function Detail({line, elapsed, isFirst, isLast, send}: DetailProps) {
  const {story, state} = line;
  const canChange = state === 'coming' || state === 'live';
  const words = story.script.split(' ');
  const read = state === 'live' ? Math.floor((elapsed / story.length) * words.length) : state === 'done' ? words.length : 0;
  const cueNow = state === 'live' ? story.cues.filter(([at]) => at <= elapsed).length - 1 : -1;
  return (
    <div {...stylex.props(s.detail)}>
      <h2 {...stylex.props(s.h2)}>{story.title}</h2>
      {state === 'dropped' ? (
        <div>
          <Button label="Bring it back" variant="primary" onClick={() => send({type: 'drop', id: story.id, isDropped: false})} />
        </div>
      ) : (
        canChange && (
          <div {...stylex.props(s.edits)}>
            <div {...stylex.props(s.stepper)}>
              <IconButton label="Five seconds shorter" variant="secondary" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => send({type: 'length', id: story.id, by: -5})} />
              <output {...stylex.props(s.stepValue)}>{length(story.length)}</output>
              <IconButton label="Five seconds longer" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => send({type: 'length', id: story.id, by: 5})} />
            </div>
            {state === 'coming' && (
              <>
                <IconButton label="Earlier" tooltip="Earlier" variant="ghost" icon={<Icon icon={ArrowUpIcon} size="sm" />} isDisabled={isFirst} onClick={() => send({type: 'move', id: story.id, by: -1})} />
                <IconButton label="Later" tooltip="Later" variant="ghost" icon={<Icon icon={ArrowDownIcon} size="sm" />} isDisabled={isLast} onClick={() => send({type: 'move', id: story.id, by: 1})} />
                <span {...stylex.props(s.push)} />
                <Button label="Drop" variant="secondary" onClick={() => send({type: 'drop', id: story.id, isDropped: true})} />
              </>
            )}
          </div>
        )
      )}
      {story.missing && state !== 'dropped' && (
        <div {...stylex.props(s.missing)}>
          <span>{story.missing}</span>
          <Button label="It’s here" variant="secondary" size="sm" onClick={() => send({type: 'ready', id: story.id})} />
        </div>
      )}
      <p {...stylex.props(s.script)}>
        {words.map((word, i) => (
          <span key={i} {...stylex.props(i < read && s.wordRead)}>
            {word}{' '}
          </span>
        ))}
      </p>
      <ol {...stylex.props(s.cues)} aria-label="Cues">
        {story.cues.map(([at, what], i) => (
          <li key={at} {...stylex.props(s.cue, i === cueNow && s.cueNow, (i < cueNow || state === 'done') && s.cueDone)}>
            <span {...stylex.props(s.cueAt)}>{length(at)}</span>
            {what}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ============= PAGE =============

export default function BroadcastRundownConsole() {
  const [show, send] = useReducer(run, FIRST);
  const [chosen, setChosen] = useState<string>('mayor');
  const isSmall = useMediaQuery('(max-width: 1080px)');
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => send({type: 'tick'}), 1000);
    return () => clearInterval(timer);
  }, []);

  // Keep the story on air near the top of the rundown, with the last one still in sight.
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[data-live="true"]');
    if (row && list.current && !isSmall) list.current.scrollTop = Math.max(0, row.offsetTop - 84);
  }, [show.live, isSmall]);

  const {lines, ends, now} = timesOf(show);
  const live = lines.find(({state}) => state === 'live');
  const coming = lines.filter(({state}) => state === 'coming');
  const next = coming[0]?.story;
  const left = live ? live.story.length - show.elapsed : 0;
  const over = ends - OFF_AT;
  const chosenLine = lines.find(({story}) => story.id === chosen) ?? lines[0];
  const firstComing = coming[0]?.story.id;

  // The story that fills the hole best, leaving the show no more than a little short.
  const cut = over > 3 ? [...coming].filter(({story}) => story.canDrop).sort((a, b) => Math.abs(over - a.lasts) - Math.abs(over - b.lasts))[0] : undefined;
  const back = live && over < -20 ? lines.filter(({state, story}) => state === 'dropped' && story.length <= -over + 10).sort((a, b) => b.story.length - a.story.length)[0] : undefined;

  let verdict = 'On time';
  if (over > 3) verdict = \`\${length(over)} over\`;
  if (over < -3) verdict = \`\${length(over)} short\`;

  const take = () => {
    if (next) setChosen(next.id);
    send({type: show.live ? 'take' : 'again'});
    if (!show.live) setChosen('desk');
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.key !== ' ' || (event.target as HTMLElement).tagName === 'BUTTON') return;
    event.preventDefault();
    take();
  };

  return (
    <div {...stylex.props(s.page)} style={brandVars} onKeyDown={onKey} tabIndex={-1}>
      <Layout
        height="fill"
        content={
          <LayoutContent padding={0}>
            <main {...stylex.props(s.main)}>
              <h1 {...stylex.props(s.hidden)}>The Six, Friday</h1>
              <section {...stylex.props(s.top)}>
                <Monitor story={live?.story} isLive time={clock(now).slice(0, 5)} />
                {!isSmall && <Monitor story={next} isLive={false} />}
                <div {...stylex.props(s.clocks)}>
                  <div {...stylex.props(s.pair)}>
                    <div>
                      <p {...stylex.props(s.big)}>{clock(now)}</p>
                      <p {...stylex.props(s.under)}>off at {clock(OFF_AT)}</p>
                    </div>
                    <div>
                      <p {...stylex.props(s.big, left < 0 && s.bigLate, live && left >= 0 && left <= 10 && s.bigSoon)}>
                        {left < 0 && '+'}
                        {length(left)}
                      </p>
                      <p {...stylex.props(s.under)}>{!live ? 'we’re off air' : left < 0 ? 'past its time' : 'left in this story'}</p>
                    </div>
                  </div>
                  <div {...stylex.props(s.verdict, over > 3 && s.verdictOver, over < -3 && s.verdictShort)} aria-live="polite">
                    <p {...stylex.props(s.verdictText)}>{verdict}</p>
                    {cut && (
                      <button type="button" onClick={() => send({type: 'drop', id: cut.story.id, isDropped: true})} {...stylex.props(s.fix)}>
                        Drop “{cut.story.title}”, {length(cut.lasts)}
                      </button>
                    )}
                    {back && (
                      <button type="button" onClick={() => send({type: 'drop', id: back.story.id, isDropped: false})} {...stylex.props(s.fix, s.fixShort)}>
                        Bring back “{back.story.title}”
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={take} {...stylex.props(s.take)}>
                    <span {...stylex.props(s.takeText)}>{next ? \`Go to \${lines.findIndex(({story}) => story.id === next.id) + 1}, \${next.title}\` : live ? 'Off air' : 'Start the show again'}</span>
                    {next?.missing && <span {...stylex.props(s.takeWarn)}>{next.missing}</span>}
                  </button>
                </div>
              </section>

              <Strip lines={lines} now={now} ends={ends} chosen={chosen} onChoose={setChosen} />

              <section {...stylex.props(s.lower)}>
                <div ref={list} {...stylex.props(s.list)} role="table" aria-label="Rundown">
                  <div role="row" {...stylex.props(s.row, s.head)}>
                    <span role="columnheader" aria-label="Number" />
                    <span role="columnheader">Story</span>
                    <span role="columnheader" {...stylex.props(s.wide)}>
                      Who
                    </span>
                    <span role="columnheader" {...stylex.props(s.wide)}>
                      Picture
                    </span>
                    <span role="columnheader" {...stylex.props(s.number)}>
                      Length
                    </span>
                    <span role="columnheader" {...stylex.props(s.number)}>
                      Starts
                    </span>
                    <span role="columnheader" {...stylex.props(s.number, s.wide)}>
                      No later than
                    </span>
                  </div>
                  {lines.map((line, i) => {
                    // A phone starts from the story just gone; the rest is history.
                    if (isSmall && line.state === 'done' && lines[i + 1]?.state === 'done') return null;
                    const {story, state, starts, latest, lasts} = line;
                    const drift = lasts - story.length;
                    return (
                      <div key={story.id} role="rowgroup">
                        <div
                          role="row"
                          data-live={state === 'live'}
                          aria-selected={story.id === chosen}
                          onClick={() => setChosen(isSmall && chosen === story.id ? '' : story.id)}
                          {...stylex.props(s.row, s.line, story.isBreak && s.rowBreak, story.id === chosen && s.rowChosen, state === 'done' && s.rowDone, state === 'dropped' && s.rowDropped, state === 'live' && s.rowLive)}>
                          <span role="cell" {...stylex.props(s.no)}>
                            {state === 'done' ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : i + 1}
                          </span>
                          <span role="cell" {...stylex.props(s.story)}>
                            <button type="button" {...stylex.props(s.title)}>
                              {story.title}
                            </button>
                            {story.id === firstComing && <span {...stylex.props(s.nextTag)}>Next</span>}
                            {story.missing && state === 'coming' && <span {...stylex.props(s.warn)}>{story.missing}</span>}
                          </span>
                          <span role="cell" {...stylex.props(s.wide, s.soft)}>
                            {story.who}
                          </span>
                          <span role="cell" {...stylex.props(s.wide, s.soft)}>
                            {story.shot}
                          </span>
                          <span role="cell" {...stylex.props(s.number)}>
                            {state === 'done' && drift !== 0 && (
                              <span {...stylex.props(s.drift)}>
                                {drift > 0 ? '+' : '−'}
                                {Math.abs(drift)}
                              </span>
                            )}
                            {length(lasts)}
                          </span>
                          <span role="cell" {...stylex.props(s.number)}>
                            {state === 'dropped' ? '' : clock(starts)}
                          </span>
                          <span role="cell" {...stylex.props(s.number, s.wide, s.soft, state === 'coming' && starts - latest > 3 && s.late)}>
                            {state === 'coming' ? clock(latest) : ''}
                          </span>
                        </div>
                        {isSmall && story.id === chosen && (
                          <div {...stylex.props(s.inline)}>
                            <Detail line={line} elapsed={show.elapsed} isFirst={story.id === firstComing} isLast={i === lines.length - 1} send={send} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {!isSmall && (
                  <aside {...stylex.props(s.aside)} aria-label="Chosen story">
                    <Detail line={chosenLine} elapsed={show.elapsed} isFirst={chosen === firstComing} isLast={lines[lines.length - 1].story.id === chosen} send={send} />
                  </aside>
                )}
              </section>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const SMALL = '@media (max-width: 1080px)';
const PHONE = '@media (max-width: 640px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--room': 'light-dark(#DDE1E6, #0B0D10)',
  '--desk': 'light-dark(#FFFFFF, #171A1F)',
  '--desk-lit': 'light-dark(#EEF1F4, #232830)',
  '--ink': 'light-dark(#14181D, #F1F3F6)',
  '--soft': 'light-dark(#57616C, #9CA6B2)',
  '--rule': 'light-dark(#E4E8EC, #262B32)',
  '--air': 'light-dark(#D41F2E, #E5303E)',
  '--go': 'light-dark(#0E7A4B, #1F9D63)',
  '--go-text': 'light-dark(#0B6B41, #5BD69A)',
  '--late': '#FFC21F',
  '--late-text': 'light-dark(#9A5B00, #FFC95C)',
  '--on-late': '#1D1500',
  '--block': 'light-dark(#8D99A6, #55606D)',
  '--block-done': 'light-dark(#C2CAD2, #2B3139)',
  '--color-background-surface': 'light-dark(#DDE1E6, #0B0D10)',
  '--color-accent': 'light-dark(#14181D, #F1F3F6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14181D)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--room)', color: 'var(--ink)', fontFamily: 'var(--font-family-body)', outline: 'none'},
  hidden: {position: 'absolute', width: 1, height: 1, margin: 0, overflow: 'hidden', clipPath: 'inset(50%)'},
  main: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gridTemplateRows: {default: 'auto auto minmax(0, 1fr)', [SMALL]: 'none'},
    gap: {default: 14, [PHONE]: 10},
    height: {default: '100%', [SMALL]: 'auto'},
    boxSizing: 'border-box',
    padding: {default: '14px 14px 0', [PHONE]: '10px 10px 24px'},
    backgroundColor: 'var(--room)',
  },
  wide: {display: {default: 'block', [SMALL]: 'none'}},

  // ---- top ----
  top: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 420fr) minmax(0, 420fr) minmax(480px, 544fr)', [SMALL]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 14, [PHONE]: 10}},
  monitor: {position: 'relative', margin: 0, aspectRatio: '16 / 9', borderRadius: 14, overflow: 'hidden', backgroundColor: '#0A0B0D', boxSizing: 'border-box', borderWidth: 5, borderStyle: 'solid'},
  monitorLive: {borderColor: 'var(--air)'},
  monitorNext: {borderColor: 'var(--go)'},
  monitorOff: {borderColor: 'var(--rule)', display: 'grid', placeItems: 'center'},
  dark: {fontSize: 20, lineHeight: '26px', fontWeight: 650, color: '#9CA6B2'},
  picture: {display: 'block', width: '100%', height: '100%'},
  lamp: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, paddingInline: 13, paddingBlockEnd: 3, borderEndEndRadius: 12, color: '#FFFFFF', fontSize: 15, lineHeight: '26px', fontWeight: 700},
  lampLive: {backgroundColor: 'var(--air)'},
  lampNext: {backgroundColor: 'var(--go)'},
  nameTag: {position: 'absolute', insetInlineStart: 14, insetBlockEnd: 14, maxWidth: 'calc(100% - 28px)', boxSizing: 'border-box', paddingInline: 12, borderRadius: 4, borderInlineStartWidth: 5, borderInlineStartStyle: 'solid', borderInlineStartColor: '#D41F2E', backgroundColor: '#FFFFFF', color: '#14181D', fontSize: 16, lineHeight: '32px', fontWeight: 700},
  nameLive: {insetInlineStart: 'auto', insetInlineEnd: 14},
  nameNext: {borderInlineStartWidth: 0, borderRadius: 8, backgroundColor: 'rgba(10, 11, 13, 0.82)', color: '#FFFFFF', fontWeight: 600},
  bug: {position: 'absolute', insetInlineEnd: 12, insetBlockStart: 10, paddingInline: 8, borderRadius: 6, backgroundColor: 'rgba(10, 11, 13, 0.7)', color: '#FFFFFF', fontSize: 15, lineHeight: '24px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},

  clocks: {display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0},
  pair: {display: 'flex', justifyContent: 'space-between', gap: 12, flexGrow: 1, paddingInline: 6},
  big: {margin: 0, fontSize: {default: 'clamp(38px, 4.1vw, 60px)', [PHONE]: 40}, lineHeight: 1.05, fontWeight: 700, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums', color: 'var(--ink)', whiteSpace: 'nowrap'},
  bigSoon: {color: 'var(--late-text)'},
  bigLate: {color: 'var(--air)'},
  under: {margin: 0, fontSize: 15, lineHeight: '20px', color: 'var(--soft)', fontVariantNumeric: 'tabular-nums'},
  verdict: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, minHeight: 60, boxSizing: 'border-box', paddingBlock: 9, paddingInline: 16, borderRadius: 14, backgroundColor: 'var(--desk)', color: 'var(--ink)'},
  verdictOver: {backgroundColor: 'var(--late)', color: 'var(--on-late)'},
  verdictShort: {backgroundColor: 'var(--desk)'},
  verdictText: {margin: 0, fontSize: 25, lineHeight: '30px', fontWeight: 750, letterSpacing: '-0.025em', color: 'inherit', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  fix: {
    minHeight: 40,
    paddingInline: 15,
    borderWidth: 0,
    borderRadius: 20,
    backgroundColor: '#1D1500',
    color: '#FFFFFF',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '19px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'},
    outlineOffset: 2,
  },
  fixShort: {backgroundColor: 'var(--ink)', color: 'var(--desk)'},
  take: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 66,
    padding: 8,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: 'var(--go)',
    color: '#FFFFFF',
    fontFamily: 'inherit',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.985)'},
    filter: {default: 'none', ':hover': {default: 'none', [HOVER]: 'brightness(1.08)'}},
    outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'},
    outlineOffset: 2,
  },
  takeText: {fontSize: 20, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  takeWarn: {fontSize: 14, lineHeight: '18px', fontWeight: 550},

  // ---- strip ----
  strip: {position: 'relative', height: 42},
  block: {
    position: 'absolute',
    insetBlock: 4,
    display: 'flex',
    alignItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: 'var(--block)',
    color: '#FFFFFF',
    fontFamily: 'inherit',
    cursor: 'pointer',
    overflow: 'hidden',
    outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'},
    outlineOffset: 1,
  },
  place: (left: string, width: string) => ({insetInlineStart: left, width}),
  left: (left: string) => ({insetInlineStart: left}),
  blockText: {display: {default: 'block', [SMALL]: 'none'}, paddingInline: 8, fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', maskImage: 'linear-gradient(90deg, #000 calc(100% - 14px), transparent)', overflow: 'hidden', width: '100%', textAlign: 'start'},
  blockDone: {backgroundColor: 'var(--block-done)', color: 'var(--soft)'},
  blockBreak: {backgroundImage: 'repeating-linear-gradient(115deg, transparent 0 7px, rgba(255, 255, 255, 0.22) 7px 11px)'},
  blockLive: {backgroundColor: 'var(--air)', color: '#FFFFFF'},
  blockOver: {backgroundColor: 'var(--late)', color: 'var(--on-late)'},
  blockChosen: {boxShadow: 'inset 0 0 0 2.5px var(--ink)'},
  nowLine: {position: 'absolute', insetBlock: -2, width: 4, marginInlineStart: -2, borderRadius: 2, backgroundColor: 'var(--ink)', boxShadow: '0 0 0 2px var(--room)', pointerEvents: 'none'},
  offLine: {position: 'absolute', insetBlock: -4, width: 0, borderInlineStartWidth: 3, borderInlineStartStyle: 'dashed', borderInlineStartColor: 'var(--ink)', pointerEvents: 'none'},

  // ---- rundown ----
  lower: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 392px', [SMALL]: 'minmax(0, 1fr)'}, gap: 14, minHeight: 0},
  list: {position: 'relative', minHeight: 0, overflowY: {default: 'auto', [SMALL]: 'clip'}, borderStartStartRadius: 16, borderStartEndRadius: 16, borderEndStartRadius: {default: 0, [SMALL]: 16}, borderEndEndRadius: {default: 0, [SMALL]: 16}, backgroundColor: 'var(--desk)', overflowX: {default: 'hidden', [SMALL]: 'clip'}},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '30px minmax(0, 1fr) 104px 84px 92px 88px 112px', [SMALL]: '26px minmax(0, 1fr) 66px 78px'},
    alignItems: 'center',
    columnGap: {default: 10, [PHONE]: 6},
    paddingInline: {default: 18, [PHONE]: 12},
    fontSize: 16,
    lineHeight: '21px',
  },
  head: {position: 'sticky', insetBlockStart: 0, zIndex: 2, height: 38, backgroundColor: 'var(--desk)', color: 'var(--soft)', fontSize: 14, boxShadow: 'inset 0 -1px 0 var(--rule)'},
  line: {minHeight: 46, cursor: 'pointer', boxShadow: 'inset 0 -1px 0 var(--rule)', backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--desk-lit)'}}},
  rowBreak: {color: 'var(--soft)', backgroundImage: 'repeating-linear-gradient(115deg, transparent 0 9px, var(--desk-lit) 9px 14px)'},
  rowChosen: {backgroundColor: {default: 'var(--desk-lit)', ':hover': 'var(--desk-lit)'}},
  rowDone: {color: 'var(--soft)'},
  rowDropped: {color: 'var(--soft)', textDecorationLine: 'line-through'},
  rowLive: {backgroundColor: {default: 'var(--air)', ':hover': 'var(--air)'}, color: '#FFFFFF', fontWeight: 650, minHeight: 54},
  no: {display: 'grid', justifyItems: 'start', fontVariantNumeric: 'tabular-nums', opacity: 0.75},
  story: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, minWidth: 0, paddingBlock: 8},
  title: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', fontWeight: 600, textAlign: 'start', textDecorationLine: 'inherit', cursor: 'pointer', borderRadius: 4, outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: 3},
  nextTag: {paddingInline: 9, borderRadius: 11, backgroundColor: 'var(--go)', color: '#FFFFFF', fontSize: 13, lineHeight: '21px', fontWeight: 650},
  warn: {fontSize: 14, lineHeight: '19px', fontWeight: 550, color: 'var(--late-text)'},
  soft: {opacity: 0.82, whiteSpace: 'nowrap'},
  number: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  drift: {marginInlineEnd: 8, fontSize: 14},
  late: {opacity: 1, color: 'var(--late-text)', fontWeight: 650},
  inline: {padding: 16, backgroundColor: 'var(--desk-lit)'},

  // ---- chosen story ----
  aside: {minHeight: 0, overflowY: 'auto', boxSizing: 'border-box', padding: 22, borderStartStartRadius: 16, borderStartEndRadius: 16, backgroundColor: 'var(--desk)'},
  detail: {display: 'flex', flexDirection: 'column', gap: 16},
  h2: {margin: 0, fontSize: 23, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)', textWrap: 'balance'},
  edits: {display: 'flex', alignItems: 'center', gap: 4},
  stepper: {display: 'flex', alignItems: 'center', gap: 4, marginInlineEnd: 6},
  stepValue: {minWidth: 58, textAlign: 'center', fontSize: 20, lineHeight: '26px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  push: {flexGrow: 1},
  missing: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '9px 10px 9px 14px', borderRadius: 14, backgroundColor: 'var(--late)', color: 'var(--on-late)', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  script: {margin: 0, fontSize: 21, lineHeight: '31px', fontWeight: 500, color: 'var(--ink)', textWrap: 'pretty'},
  wordRead: {opacity: 0.4},
  cues: {listStyle: 'none', margin: 0, padding: 0},
  cue: {display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr)', paddingBlock: 7, paddingInline: 10, marginInline: -10, borderRadius: 10, fontSize: 15, lineHeight: '20px', color: 'var(--ink)'},
  cueAt: {fontVariantNumeric: 'tabular-nums', opacity: 0.75},
  cueNow: {backgroundColor: 'var(--air)', color: '#FFFFFF', fontWeight: 650},
  cueDone: {color: 'var(--soft)', opacity: 0.75},
});
`;export{e as default};