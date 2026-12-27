var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Commons Meet: the room you stand in before a video call.
 *
 * Frame: 56px header | camera stage with background and device setup below it |
 * 352px join column.
 *
 * The self view is one drawn scene: a room, a person cut out from it, and a
 * filter chain. Every control changes that scene. The background tiles draw
 * the same scene small, the "you" tile on the right shows how others will see
 * it, and the microphone level drives the mouth, the mic button ring, and the
 * waveform from one function of time.
 *
 * Interaction contract:
 *   M / V                mute, camera on or off
 *   pick a microphone    changes its loudness, noise floor and the verdict
 *   test speaker         plays, asks if you heard it, "No" moves to the next one
 *   Join, Present        go into the call with exactly this setup; Leave returns
 *
 * Responsive contract:
 *   >=1024px  stage and setup | join column
 *   <1024px   one column: title, stage, join, then setup
 *   <640px    stage becomes 4:3, device cells stack, backgrounds scroll sideways
 *
 * Fixture policy: fixed people, times and devices. No clock and no camera.
 */

import {memo, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CameraIcon,
  CheckIcon,
  CopyIcon,
  FlipVertical2Icon,
  MicIcon,
  MicOffIcon,
  MonitorUpIcon,
  PhoneIcon,
  PhoneOffIcon,
  SmartphoneIcon,
  Volume2Icon,
  VideoIcon,
  VideoOffIcon,
} from 'lucide-react';

// ============= MEETING =============

type HairStyle = 'short' | 'bun' | 'long' | 'curly';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  style: HairStyle;
  hasGlasses?: boolean;
  hasBeard?: boolean;
  wall: [string, string];
}

interface Person {
  name: string;
  look: Look;
}

const ME: Person = {
  name: 'Marcus Webb',
  look: {skin: '#9A6544', hair: '#1E1613', shirt: '#2D6F78', style: 'short', hasGlasses: true, hasBeard: true, wall: ['#E8D9C3', '#CDB597']},
};

const HERE: Person[] = [
  {name: 'Priya Raman', look: {skin: '#B98058', hair: '#231815', shirt: '#C2553D', style: 'long', wall: ['#CBD8D2', '#A4B9B0']}},
  {name: 'Sofia Ortiz', look: {skin: '#E0AC85', hair: '#5A3420', shirt: '#E6B84C', style: 'bun', wall: ['#C9D3E6', '#9FB0CF']}},
  {name: 'Jonah Fields', look: {skin: '#F0C6A4', hair: '#A65F2D', shirt: '#4B5B8C', style: 'curly', wall: ['#E6CFC6', '#C9A498']}},
];

const AGENDA = [
  {topic: 'Checklist and open items', minutes: 4},
  {topic: 'Load test results', minutes: 6},
  {topic: 'Ship date decision', minutes: 5},
];

const LINK = 'meet.commons.co/atl-qx7-rve';

// ============= DEVICES =============

interface Mic {
  value: string;
  label: string;
  /** Loudness of the same voice through this device. */
  gain: number;
  /** Room noise it picks up when noise removal is off. */
  noise: number;
}

const MICS: Mic[] = [
  {value: 'yeti', label: 'Yeti desk microphone', gain: 1, noise: 0.16},
  {value: 'macbook', label: 'MacBook Pro microphone', gain: 0.4, noise: 0.24},
  {value: 'airpods', label: 'AirPods Pro', gain: 0.78, noise: 0.08},
];

interface Camera {
  value: string;
  label: string;
  /** How each camera frames the same desk. */
  frame: string;
}

const CAMERAS: Camera[] = [
  {value: 'display', label: 'Studio Display camera', frame: 'translate(0 0) scale(1)'},
  {value: 'macbook', label: 'MacBook Pro camera', frame: 'translate(-232 -150) scale(1.29)'},
  {value: 'phone', label: 'iPhone camera', frame: 'translate(96 54) scale(0.88)'},
];

const SPEAKERS = [
  {value: 'display', label: 'Studio Display speakers'},
  {value: 'airpods', label: 'AirPods Pro'},
  {value: 'macbook', label: 'MacBook Pro speakers'},
];

const TICK_MS = 90;

/** Speech comes in phrases of about four seconds with a pause after each. */
function voiceAt(tick: number): number {
  const t = (tick * TICK_MS) / 1000;
  const phase = ((t % 6.6) + 6.6) % 6.6;
  if (phase > 4.3) return 0;
  const edge = Math.min(1, phase * 4, (4.3 - phase) * 4);
  const syllable = 0.2 + 0.5 * Math.abs(Math.sin(t * 7.7)) + 0.3 * Math.abs(Math.sin(t * 4.1 + 0.8));
  return edge * syllable;
}

function micLevel(tick: number, mic: Mic, isCleaned: boolean): number {
  const hum = mic.noise * (0.75 + 0.25 * Math.sin(tick * 1.9));
  return Math.min(1, Math.max(isCleaned ? 0.03 : hum, voiceAt(tick) * mic.gain));
}

// ============= SCENES =============

type SceneId = 'none' | 'soft' | 'strong' | 'studio' | 'harbor' | 'loft' | 'ridge' | 'wash';

const SCENES: Array<{id: SceneId; label: string}> = [
  {id: 'none', label: 'No effect'},
  {id: 'soft', label: 'Slight blur'},
  {id: 'strong', label: 'Full blur'},
  {id: 'studio', label: 'Meeting room'},
  {id: 'harbor', label: 'Harbor'},
  {id: 'loft', label: 'City at night'},
  {id: 'ridge', label: 'Ridge'},
  {id: 'wash', label: 'Color wash'},
];

const BOOKS: Array<[x: number, w: number, h: number, fill: string]> = [
  [1160, 24, 112, '#A34A34'],
  [1186, 18, 96, '#E4C06A'],
  [1206, 30, 120, '#33565B'],
  [1238, 20, 104, '#D9D1C2'],
  [1260, 26, 116, '#7B8F6A'],
  [1420, 28, 108, '#3E4A6B'],
  [1450, 18, 94, '#C97B4A'],
];

/** The real room: window light on the left, shelves and a poster on the right. */
function HomeOffice({gid}: {gid: string}) {
  return (
    <g>
      <rect width="1600" height="900" fill={\`url(#\${gid}-wall)\`} />
      <rect x="96" y="70" width="350" height="470" rx="6" fill="#F7F1E6" />
      <rect x="116" y="90" width="150" height="430" fill={\`url(#\${gid}-sky)\`} />
      <rect x="276" y="90" width="150" height="430" fill={\`url(#\${gid}-sky)\`} />
      <path d="M116 430 C160 396 208 404 266 420 L266 520 L116 520Z M276 424 C320 384 372 392 426 408 L426 520 L276 520Z" fill="#8FAE8B" />
      <path d="M116 470 C170 446 220 452 266 460 L266 520 L116 520Z M276 462 C330 440 380 446 426 456 L426 520 L276 520Z" fill="#6A8E70" />
      <path d="M446 90 L980 520 L980 900 L520 900 L446 540Z" fill="#FFF3D8" opacity="0.22" />
      <rect x="84" y="540" width="374" height="16" rx="3" fill="#EFE6D6" />
      <g>
        <rect x="1190" y="96" width="250" height="200" rx="4" fill="#3A3430" />
        <rect x="1202" y="108" width="226" height="176" fill="#F3E7D0" />
        <path d="M1202 250 L1266 176 L1312 226 L1350 188 L1428 262 L1428 284 L1202 284Z" fill="#D0633F" />
        <circle cx="1382" cy="150" r="17" fill="#E9B44C" />
        <text x="1218" y="152" fontFamily="Georgia, serif" fontWeight="700" fontSize="34" fill="#3A3430">
          Atlas
        </text>
      </g>
      <rect x="1130" y="470" width="370" height="14" rx="2" fill="#8B6A4A" />
      {BOOKS.map(([x, w, h, fill]) => (
        <rect key={x} x={x} y={470 - h} width={w} height={h} rx="2" fill={fill} />
      ))}
      <path d="M1316 470 L1322 418 L1386 418 L1392 470Z" fill="#E9E2D4" />
      <path d="M1354 420 C1340 380 1310 366 1300 340 C1336 346 1352 372 1355 404 C1352 366 1362 336 1390 320 C1398 356 1376 388 1358 420Z" fill="#4F7A58" />
      <rect x="1130" y="700" width="370" height="14" rx="2" fill="#8B6A4A" />
      <rect x="1176" y="610" width="128" height="90" rx="6" fill="#5C6F73" />
      <circle cx="1240" cy="655" r="28" fill="#CBB894" />
      <rect x="1340" y="636" width="116" height="16" rx="2" fill="#D9D1C2" />
      <rect x="1334" y="654" width="124" height="20" rx="2" fill="#A34A34" />
      <rect x="1346" y="676" width="108" height="24" rx="2" fill="#E4C06A" />
    </g>
  );
}

function MeetingRoom() {
  return (
    <g>
      <rect width="1600" height="900" fill="#D8DEE2" />
      <rect y="0" width="1600" height="120" fill="#C6CED4" />
      {[0, 1, 2, 3, 4].map(i => (
        <g key={i}>
          <rect x={40 + i * 312} y="150" width="292" height="520" fill="#BFD3DC" />
          <path d={\`M\${60 + i * 312} 670 L\${220 + i * 312} 150 L\${290 + i * 312} 150 L\${130 + i * 312} 670Z\`} fill="#FFFFFF" opacity="0.32" />
        </g>
      ))}
      <rect y="670" width="1600" height="230" fill="#8A7360" />
      <rect y="670" width="1600" height="12" fill="#9F8772" />
      {[260, 800, 1340].map(x => (
        <g key={x}>
          <rect x={x - 2} width="4" height="110" fill="#4A535A" />
          <path d={\`M\${x - 74} 172 C\${x - 64} 122 \${x + 64} 122 \${x + 74} 172Z\`} fill="#34414A" />
          <ellipse cx={x} cy="173" rx="70" ry="8" fill="#FFE9B8" />
        </g>
      ))}
    </g>
  );
}

function Harbor({gid}: {gid: string}) {
  return (
    <g>
      <rect width="1600" height="900" fill={\`url(#\${gid}-dusk)\`} />
      <circle cx="1230" cy="420" r="86" fill="#FFE3B0" />
      <path d="M0 470 L190 390 L380 452 L610 372 L860 460 L1100 410 L1340 468 L1600 400 L1600 540 L0 540Z" fill="#7A5B7E" opacity="0.72" />
      <rect y="520" width="1600" height="380" fill={\`url(#\${gid}-sea)\`} />
      {[560, 596, 640, 694, 760].map((y, i) => (
        <rect key={y} x={1230 - 46 - i * 26} y={y} width={92 + i * 52} height={7 + i * 2} rx="6" fill="#FFD9A0" opacity={0.75 - i * 0.12} />
      ))}
      <g fill="#FFF6E8">
        <path d="M250 610 L250 440 L350 602Z" />
        <path d="M240 610 L240 470 L176 602Z" opacity="0.8" />
        <path d="M160 618 L366 618 L330 652 L196 652Z" fill="#5B3440" />
        <path d="M1452 566 L1452 470 L1510 562Z" />
        <path d="M1406 572 L1520 572 L1500 592 L1426 592Z" fill="#5B3440" />
      </g>
    </g>
  );
}

function CityAtNight({gid}: {gid: string}) {
  const towers: Array<[number, number, number]> = [[60, 150, 470], [230, 120, 330], [370, 190, 560], [580, 130, 410], [730, 170, 520], [930, 140, 380], [1090, 200, 600], [1310, 130, 450], [1460, 140, 540]];
  return (
    <g>
      <rect width="1600" height="900" fill={\`url(#\${gid}-night)\`} />
      {towers.map(([x, w, h], i) => (
        <g key={x}>
          <rect x={x} y={800 - h} width={w} height={h + 100} fill={i % 2 === 0 ? '#1B2745' : '#243357'} />
          {Array.from({length: Math.floor(h / 46)}, (_, row) =>
            Array.from({length: Math.floor(w / 34)}, (_, col) =>
              (row * 5 + col * 3 + i * 7) % 4 === 0 ? null : (
                <rect key={\`\${row}-\${col}\`} x={x + 12 + col * 34} y={816 - h + row * 46} width="16" height="22" fill="#FFD27A" opacity={(row + col + i) % 3 === 0 ? 0.9 : 0.4} />
              ),
            ),
          )}
        </g>
      ))}
      <g fill="#0B1020">
        <rect x="524" width="18" height="900" />
        <rect x="1058" width="18" height="900" />
        <rect y="130" width="1600" height="14" />
        <rect y="800" width="1600" height="100" />
      </g>
    </g>
  );
}

function Ridge({gid}: {gid: string}) {
  return (
    <g>
      <rect width="1600" height="900" fill={\`url(#\${gid}-morning)\`} />
      <circle cx="330" cy="240" r="60" fill="#FFF7DC" />
      <path d="M0 470 L240 300 L420 420 L700 220 L960 430 L1200 280 L1600 480 L1600 900 L0 900Z" fill="#A9C4C2" />
      <path d="M0 590 L320 420 L560 560 L880 400 L1180 580 L1420 450 L1600 560 L1600 900 L0 900Z" fill="#6E9A96" />
      <path d="M0 720 C260 620 480 700 760 650 C1040 600 1300 700 1600 630 L1600 900 L0 900Z" fill="#3F6F69" />
    </g>
  );
}

function ColorWash() {
  return (
    <g>
      <rect width="1600" height="900" fill="#F4D9C6" />
      <circle cx="240" cy="180" r="420" fill="#F2A98B" />
      <circle cx="1420" cy="120" r="400" fill="#8CC4C4" />
      <circle cx="1240" cy="820" r="440" fill="#F2CE7B" />
      <circle cx="220" cy="860" r="340" fill="#6FA3B8" />
    </g>
  );
}

function SceneDefs({gid}: {gid: string}) {
  return (
    <defs>
      <linearGradient id={\`\${gid}-wall\`} x1="0" y1="0" x2="1" y2="0.6">
        <stop offset="0" stopColor="#F0E3CF" />
        <stop offset="1" stopColor="#C4AB8C" />
      </linearGradient>
      <linearGradient id={\`\${gid}-sky\`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#A9D3E8" />
        <stop offset="1" stopColor="#EAF4F0" />
      </linearGradient>
      <linearGradient id={\`\${gid}-dusk\`} x1="0" y1="0" x2="0" y2="0.6">
        <stop offset="0" stopColor="#4D5C8A" />
        <stop offset="0.6" stopColor="#D58A83" />
        <stop offset="1" stopColor="#FBC48B" />
      </linearGradient>
      <linearGradient id={\`\${gid}-sea\`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#B7737C" />
        <stop offset="1" stopColor="#38456E" />
      </linearGradient>
      <linearGradient id={\`\${gid}-night\`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0E1630" />
        <stop offset="1" stopColor="#54447A" />
      </linearGradient>
      <linearGradient id={\`\${gid}-morning\`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#BFDDE6" />
        <stop offset="1" stopColor="#F7EBD3" />
      </linearGradient>
      <filter id={\`\${gid}-soft\`} x="-5%" y="-5%" width="110%" height="110%">
        <feGaussianBlur stdDeviation="8" />
      </filter>
      <filter id={\`\${gid}-strong\`} x="-5%" y="-5%" width="110%" height="110%">
        <feGaussianBlur stdDeviation="34" />
      </filter>
    </defs>
  );
}

const Backdrop = memo(function Backdrop({scene, gid}: {scene: SceneId; gid: string}) {
  if (scene === 'studio') return <MeetingRoom />;
  if (scene === 'harbor') return <Harbor gid={gid} />;
  if (scene === 'loft') return <CityAtNight gid={gid} />;
  if (scene === 'ridge') return <Ridge gid={gid} />;
  if (scene === 'wash') return <ColorWash />;
  return (
    <g>
      <rect width="1600" height="900" fill="#D9C6AB" />
      <g filter={scene === 'none' ? undefined : \`url(#\${gid}-\${scene})\`}>
        <HomeOffice gid={gid} />
      </g>
    </g>
  );
});

const CURLS: Array<[number, number, number]> = [
  [146, 118, 24], [152, 88, 26], [176, 68, 27], [206, 60, 28], [236, 70, 26], [254, 94, 25], [260, 122, 20],
];

/** One person, drawn in a 400 by 400 box. \`mouth\` runs from closed to open. */
function Portrait({look, mouth}: {look: Look; mouth: number}) {
  const {skin, hair, shirt, style} = look;
  const drop = 201 + mouth * 20;
  return (
    <g>
      {style === 'long' && <path d="M124 160 C112 80 150 46 202 46 C258 46 290 84 277 166 C282 222 292 262 280 300 L122 300 C110 260 124 212 124 160Z" fill={hair} />}
      {style === 'bun' && <circle cx="204" cy="50" r="28" fill={hair} />}
      <path d="M22 400 C28 326 86 298 156 282 L244 282 C314 298 372 326 378 400Z" fill={shirt} />
      <path d="M156 282 C166 318 234 318 244 282 L236 274 L164 274Z" fill="#000000" opacity="0.18" />
      <path d="M168 210 L232 210 L236 280 C222 304 178 304 164 280Z" fill={skin} />
      <path d="M168 214 L232 214 L234 244 C214 260 186 260 167 244Z" fill="#000000" opacity="0.16" />
      <ellipse cx="139" cy="158" rx="11" ry="17" fill={skin} />
      <ellipse cx="261" cy="158" rx="11" ry="17" fill={skin} />
      <path d="M138 140 C138 92 164 72 200 72 C236 72 262 92 262 140 C262 198 236 236 200 236 C164 236 138 198 138 140Z" fill={skin} />
      <path d="M212 72 C242 76 262 96 262 140 C262 198 236 236 204 236 C238 206 246 160 236 116 C232 98 224 84 212 72Z" fill="#000000" opacity="0.08" />
      {look.hasBeard && (
        <path d="M138 156 C138 206 164 243 200 243 C236 243 262 206 262 156 C256 180 246 188 232 184 C220 176 180 176 168 184 C154 188 144 180 138 156Z" fill={hair} opacity="0.92" />
      )}
      {style === 'short' && <path d="M134 150 C122 82 156 50 206 52 C254 54 280 86 266 150 C262 124 254 112 242 104 C214 98 178 100 156 106 C144 116 138 130 134 150Z" fill={hair} />}
      {style === 'bun' && <path d="M135 146 C128 84 158 56 202 56 C248 56 274 86 265 146 C258 116 236 92 202 90 C166 92 142 116 135 146Z" fill={hair} />}
      {style === 'long' && <path d="M133 168 C126 98 156 62 186 62 C184 96 160 118 133 168Z M182 60 C236 52 272 92 267 170 C258 132 222 116 182 60Z" fill={hair} />}
      {style === 'curly' && CURLS.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill={hair} />)}
      <g stroke={hair} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d={\`M160 \${134 - mouth * 2} Q172 \${126 - mouth * 3} 185 \${132 - mouth * 2}\`} />
        <path d={\`M215 \${132 - mouth * 2} Q228 \${126 - mouth * 3} 240 \${134 - mouth * 2}\`} />
      </g>
      <ellipse cx="173" cy="152" rx="5" ry="6" fill="#1C1512" />
      <ellipse cx="227" cy="152" rx="5" ry="6" fill="#1C1512" />
      <circle cx="175" cy="150" r="1.6" fill="#FFFFFF" />
      <circle cx="229" cy="150" r="1.6" fill="#FFFFFF" />
      <path d="M200 156 C198 168 194 174 196 178 Q201 181 206 178" stroke="#000000" strokeOpacity="0.28" strokeWidth="3" fill="none" strokeLinecap="round" />
      {mouth > 0.12 ? (
        <g>
          <path d={\`M181 199 Q200 203 219 199 Q200 \${drop + 8} 181 199Z\`} fill="#5B1F1C" />
          <path d="M185 200 Q200 203 215 200 L213 204 Q200 207 187 204Z" fill="#FFFFFF" />
        </g>
      ) : (
        <path d="M181 199 Q200 211 219 199" stroke={look.hasBeard ? '#D79A85' : '#8A3B33'} strokeWidth="4" fill="none" strokeLinecap="round" />
      )}
      {look.hasGlasses && (
        <g stroke="#26201D" strokeWidth="4" fill="#FFFFFF" fillOpacity="0.1">
          <rect x="152" y="138" width="42" height="31" rx="12" />
          <rect x="206" y="138" width="42" height="31" rx="12" />
          <path d="M194 150 Q200 146 206 150 M152 150 L140 147 M248 150 L260 147" fill="none" />
        </g>
      )}
    </g>
  );
}

interface FeedProps {
  scene: SceneId;
  mouth: number;
  frame?: string;
  isMirrored: boolean;
  isBrightened: boolean;
  label?: string;
}

/** The camera picture. The room blurs or is replaced; the person never does. */
function CameraFeed({scene, mouth, frame = CAMERAS[0].frame, isMirrored, isBrightened, label}: FeedProps) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{filter: isBrightened ? 'brightness(1.12) saturate(1.06)' : 'brightness(0.86) saturate(0.94)'}}
      {...stylex.props(s.feed)}>
      <SceneDefs gid={gid} />
      <g transform={isMirrored ? 'translate(1600 0) scale(-1 1)' : undefined}>
        <Backdrop scene={scene} gid={gid} />
        <g transform={frame}>
          <g transform="translate(400 100) scale(2)">
            <Portrait look={ME.look} mouth={mouth} />
          </g>
        </g>
      </g>
    </svg>
  );
}

/** Someone else's tile. */
function PersonTile({person, mouth, isSpeaking}: {person: Person; mouth: number; isSpeaking: boolean}) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <div {...stylex.props(s.tile, isSpeaking && s.tileSpeaking)}>
      <svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.feed)}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={person.look.wall[0]} />
            <stop offset="1" stopColor={person.look.wall[1]} />
          </linearGradient>
        </defs>
        <rect width="640" height="400" fill={\`url(#\${gid})\`} />
        <rect x="26" y="40" width="96" height="130" rx="4" fill="#FFFFFF" opacity="0.34" />
        <path d="M520 400 L526 316 L604 316 L610 400Z" fill="#FFFFFF" opacity="0.4" />
        <path d="M566 318 C548 262 520 250 512 216 C552 228 566 260 567 296 C562 250 578 218 610 204 C616 250 590 290 571 318Z" fill="#2F5D50" opacity="0.6" />
        <g transform="translate(120 0)">
          <Portrait look={person.look} mouth={mouth} />
        </g>
      </svg>
      <span {...stylex.props(s.tileName)}>{person.name.split(' ')[0]}</span>
    </div>
  );
}

function MeetMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="2" y="7" width="19" height="18" rx="6" fill="currentColor" />
      <path d="M22.5 14.2 L28 10.2 C28.9 9.6 30 10.2 30 11.3 L30 20.7 C30 21.8 28.9 22.4 28 21.8 L22.5 17.8Z" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

// ============= STYLES =============

const VARS = {
  '--meet-ink': 'light-dark(#0B6B78, #6FD3DF)',
  '--meet-on': 'light-dark(#FFFFFF, #04252B)',
  '--meet-soft': 'light-dark(rgba(11, 107, 120, 0.12), rgba(111, 211, 223, 0.18))',
  '--meet-quiet': 'light-dark(#C3CDD6, #4B5058)',
} as CSSProperties;

const STACKED = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {
    height: '100dvh',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  header: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: 56},
  mark: {display: 'block', width: 28, height: 28, flexShrink: 0, color: 'var(--meet-ink)'},
  brand: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  spacer: {flexGrow: 1},
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  hideOnPhone: {display: {default: 'block', [PHONE]: 'none'}},

  page: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 352px', [STACKED]: 'minmax(0, 1fr)'},
    gridTemplateAreas: {default: '"stage join" "setup join"', [STACKED]: '"stage" "join" "setup"'},
    gridTemplateRows: {default: 'auto 1fr', [STACKED]: 'none'},
    columnGap: 40,
    rowGap: {default: 20, [PHONE]: 24},
    maxWidth: {default: 1320, [STACKED]: 760},
    marginInline: 'auto',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingTop: {default: 24, [PHONE]: 16},
    paddingBottom: 32,
  },

  // ---- stage ----
  stage: {
    gridArea: 'stage',
    position: 'relative',
    aspectRatio: {default: '16 / 9', [PHONE]: '4 / 3'},
    borderRadius: {default: 24, [PHONE]: 20},
    overflow: 'hidden',
    backgroundColor: '#15191C',
    isolation: 'isolate',
  },
  feed: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', transitionProperty: 'filter', transitionDuration: {default: '240ms', [CALM]: '0ms'}},
  shade: {position: 'absolute', insetInline: 0, bottom: 0, height: 128, backgroundImage: 'linear-gradient(to top, rgba(10, 14, 16, 0.62), rgba(10, 14, 16, 0))', pointerEvents: 'none'},
  offStage: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, paddingBottom: 48, color: '#E9EDEF', fontSize: '1rem'},
  initials: {display: 'grid', placeItems: 'center', width: {default: 132, [PHONE]: 88}, height: {default: 132, [PHONE]: 88}, borderRadius: '50%', backgroundColor: '#2D6F78', color: '#FFFFFF', fontFamily: 'var(--font-family-heading)', fontWeight: 600, fontSize: {default: '2.75rem', [PHONE]: '1.875rem'}},
  stageName: {position: 'absolute', insetInlineStart: 20, top: 18, color: '#FFFFFF', fontWeight: 600, fontSize: '0.9375rem', textShadow: '0 1px 6px rgba(0, 0, 0, 0.55)'},
  stageTools: {position: 'absolute', insetInlineEnd: 14, top: 14, display: 'flex', gap: 8},
  dock: {position: 'absolute', insetInline: 0, bottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12},
  round: {
    display: 'grid',
    placeItems: 'center',
    width: 52,
    height: 52,
    borderWidth: 0,
    borderRadius: '50%',
    backgroundColor: {default: 'rgba(255, 255, 255, 0.94)', [HOVER]: {default: 'rgba(255, 255, 255, 0.94)', ':hover': '#FFFFFF'}},
    color: '#12181B',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid #FFFFFF'},
    outlineOffset: 3,
    transitionProperty: 'box-shadow, background-color',
    transitionDuration: {default: '90ms', [CALM]: '0ms'},
  },
  roundOff: {backgroundColor: {default: '#D3322B', [HOVER]: {default: '#D3322B', ':hover': '#BC2620'}}, color: '#FFFFFF'},
  roundSmall: {width: 40, height: 40, backgroundColor: {default: 'rgba(14, 18, 20, 0.58)', [HOVER]: {default: 'rgba(14, 18, 20, 0.58)', ':hover': 'rgba(14, 18, 20, 0.8)'}}, color: '#FFFFFF'},
  roundLeave: {width: 72, borderRadius: 26},
  ring: (size: number) => ({boxShadow: \`0 0 0 \${size}px rgba(255, 255, 255, 0.34)\`}),
  notice: {position: 'absolute', insetInline: 0, bottom: 86, display: 'flex', justifyContent: 'center', pointerEvents: 'none'},
  noticeText: {paddingInline: 14, paddingBlock: 6, borderRadius: 'var(--radius-full)', backgroundColor: 'rgba(14, 18, 20, 0.82)', color: '#FFFFFF', fontWeight: 500},
  joining: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: 'rgba(10, 14, 16, 0.72)', color: '#FFFFFF', fontSize: '1.125rem', fontWeight: 600, colorScheme: 'dark'},

  // ---- in the call ----
  call: {position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridAutoRows: 'minmax(0, 1fr)', gap: 8, padding: 10, paddingBottom: 88},
  callPresenting: {gridTemplateColumns: 'minmax(0, 1fr) 25%', gridTemplateRows: 'repeat(4, minmax(0, 1fr))'},
  shared: {gridRow: '1 / -1', gridColumn: 1, borderRadius: 14, overflow: 'hidden', backgroundColor: '#F6F3EC', color: '#1D2326', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: {default: 14, [PHONE]: 6}, padding: {default: 36, [PHONE]: 14}},
  sharedTitle: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '1.75rem', [PHONE]: '0.9375rem'}, lineHeight: 1.15},
  sharedLine: {display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: {default: '1rem', [PHONE]: '0.6875rem'}, lineHeight: 1.4, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: '#DAD3C4', paddingTop: {default: 12, [PHONE]: 4}},
  tile: {position: 'relative', overflow: 'hidden', borderRadius: 14, backgroundColor: '#22282C', minHeight: 0, outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent', outlineOffset: -3},
  tileSpeaking: {outlineWidth: 3, outlineColor: '#6FD3DF'},
  tileOff: {display: 'grid', placeItems: 'center', color: '#FFFFFF', fontWeight: 600},
  tileInitials: {display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: '50%', backgroundColor: '#2D6F78'},
  tileName: {position: 'absolute', insetInlineStart: 8, bottom: 6, display: 'inline-flex', alignItems: 'center', gap: 4, color: '#FFFFFF', fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 600, textShadow: '0 1px 4px rgba(0, 0, 0, 0.8)'},

  // ---- join column ----
  join: {gridArea: 'join', display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0},
  title: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2rem', [PHONE]: '1.625rem'}, lineHeight: 1.12, fontWeight: 700, letterSpacing: '-0.02em', textWrap: 'balance'},
  when: {marginTop: 8, fontSize: '0.9375rem', lineHeight: '22px', color: 'var(--color-text-secondary)'},
  people: {display: 'flex', flexDirection: 'column', gap: 10, order: {default: 0, [PHONE]: 1}},
  peopleGrid: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [STACKED]: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gridAutoRows: 104, gap: 8},
  actions: {display: 'flex', flexDirection: 'column', gap: 10},
  joinButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    height: 48,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--meet-ink)',
    color: 'var(--meet-on)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    filter: {default: 'none', [HOVER]: {default: 'none', ':hover': 'brightness(1.1)'}},
  },
  half: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8},
  sectionTitle: {fontWeight: 600, fontSize: '0.9375rem'},
  agenda: {display: 'flex', flexDirection: 'column', gap: 8, order: 2},
  agendaRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12},
  agendaBar: {display: 'flex', gap: 3, height: 6, marginBottom: 4},
  agendaPart: (minutes: number) => ({flexGrow: minutes, flexBasis: 0}),
  agendaFill: {borderRadius: 3, backgroundColor: 'var(--meet-ink)', opacity: {':nth-child(2)': 0.6, ':nth-child(3)': 0.34}},
  invite: {display: 'flex', alignItems: 'center', gap: 8, order: 3},
  link: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},

  // ---- setup ----
  setup: {gridArea: 'setup', display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0},
  scenes: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(8, minmax(0, 1fr))', [PHONE]: 'none'},
    gridAutoFlow: {default: 'row', [PHONE]: 'column'},
    gridAutoColumns: {default: 'auto', [PHONE]: '104px'},
    gap: 10,
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    marginInline: {default: 0, [PHONE]: -16},
    paddingInline: {default: 0, [PHONE]: 16},
    paddingBlock: 3,
    scrollbarWidth: 'none',
  },
  scene: {display: 'flex', flexDirection: 'column', gap: 6, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: '0.8125rem', lineHeight: '18px', textAlign: 'start', cursor: 'pointer', borderRadius: 12, outline: RING, outlineOffset: 3},
  sceneOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  sceneArt: {position: 'relative', width: '100%', aspectRatio: '16 / 10', borderRadius: 10, overflow: 'hidden', boxShadow: {default: 'none', [HOVER]: {default: 'none', ':hover': '0 0 0 2px var(--color-border-emphasized)'}}},
  sceneArtOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--meet-ink)'},
  sceneLabel: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  devices: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 20, rowGap: 24},
  device: {display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0},
  deviceRow: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 32, paddingInline: 4},
  verdict: {flexShrink: 0, fontWeight: 500},
  good: {color: 'var(--color-text-success)'},
  warn: {color: 'var(--color-text-warning)'},
  bad: {color: 'var(--color-text-error)'},
  wave: {flexGrow: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 28, overflow: 'hidden'},
  waveBar: (height: number) => ({height}),
  waveBase: {width: 3, borderRadius: 2, backgroundColor: 'var(--meet-ink)', flexShrink: 0},
  waveQuiet: {backgroundColor: 'var(--meet-quiet)'},
  heard: {flexGrow: 1},
});

// ============= PIECES =============

const WAVE_BARS = 26;

interface WaveformProps {
  /** Level for a moment, newest on the right. */
  levelAt: (barsAgo: number) => number;
  isLive: boolean;
}

function Waveform({levelAt, isLive}: WaveformProps) {
  const bars = Array.from({length: WAVE_BARS}, (_, i) => (isLive ? levelAt(WAVE_BARS - 1 - i) : 0));
  return (
    <div aria-hidden="true" {...stylex.props(s.wave)}>
      {bars.map((level, i) => (
        <span key={i} {...stylex.props(s.waveBase, level < 0.2 && s.waveQuiet, s.waveBar(Math.round(3 + level * 25)))} />
      ))}
    </div>
  );
}

const SceneTile = memo(function SceneTile({scene, label, isOn, onPick}: {scene: SceneId; label: string; isOn: boolean; onPick: (scene: SceneId) => void}) {
  return (
    <button type="button" role="radio" aria-checked={isOn} onClick={() => onPick(scene)} {...stylex.props(s.scene, isOn && s.sceneOn)}>
      <span {...stylex.props(s.sceneArt, isOn && s.sceneArtOn)}>
        <CameraFeed scene={scene} mouth={0} isMirrored isBrightened />
      </span>
      <span {...stylex.props(s.sceneLabel)}>{label}</span>
    </button>
  );
});

function SharedSlide() {
  return (
    <div {...stylex.props(s.shared)}>
      <div {...stylex.props(s.sharedTitle)}>Atlas launch check</div>
      {AGENDA.map(item => (
        <div key={item.topic} {...stylex.props(s.sharedLine)}>
          <span>{item.topic}</span>
          <span>{item.minutes} min</span>
        </div>
      ))}
    </div>
  );
}

// ============= PAGE =============

type Stage = 'lobby' | 'joining' | 'joined';
type Audio = 'computer' | 'phone';
type SpeakerTest = 'idle' | 'playing' | 'asking' | 'works';

export default function MeetPrecallLobby() {
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [tick, setTick] = useState(12);
  const [stage, setStage] = useState<Stage>('lobby');
  const [isPresenting, setIsPresenting] = useState(false);
  const [audio, setAudio] = useState<Audio>('computer');
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [scene, setScene] = useState<SceneId>('soft');
  const [isMirrored, setIsMirrored] = useState(true);
  const [isBrightened, setIsBrightened] = useState(true);
  const [isCleaned, setIsCleaned] = useState(true);
  const [micId, setMicId] = useState('yeti');
  const [cameraId, setCameraId] = useState('display');
  const [speakerId, setSpeakerId] = useState('display');
  const [test, setTest] = useState<SpeakerTest>('idle');
  const [isCopied, setIsCopied] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (isCalm) return;
    const timer = window.setInterval(() => setTick(t => t + 1), TICK_MS);
    return () => window.clearInterval(timer);
  }, [isCalm]);

  useEffect(() => {
    if (stage !== 'joining') return;
    const timer = window.setTimeout(() => setStage('joined'), 1500);
    return () => window.clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (test !== 'playing') return;
    const timer = window.setTimeout(() => setTest('asking'), 1700);
    return () => window.clearTimeout(timer);
  }, [test, speakerId]);

  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || el.closest('input, textarea, [role="listbox"], [role="menu"], [role="combobox"]')) return;
      if (event.key === 'm' || event.key === 'M') setIsMicOn(v => !v);
      if (event.key === 'v' || event.key === 'V') setIsCameraOn(v => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const mic = MICS.find(m => m.value === micId) ?? MICS[0];
  const camera = CAMERAS.find(c => c.value === cameraId) ?? CAMERAS[0];
  const isUsingPhone = audio === 'phone';
  const isHeard = isMicOn && !isUsingPhone;
  const voice = voiceAt(tick);
  const level = isHeard ? micLevel(tick, mic, isCleaned) : 0;
  const isTalkingMuted = !isHeard && !isUsingPhone && voice > 0.05;

  let verdict: ReactNode = <span {...stylex.props(s.verdict, s.good)}>Sounds clear</span>;
  if (isUsingPhone) verdict = <span {...stylex.props(s.verdict, s.secondary)}>Using phone</span>;
  else if (!isMicOn) verdict = <span {...stylex.props(s.verdict, s.bad)}>Muted</span>;
  else if (!isCleaned && mic.noise > 0.1) verdict = <span {...stylex.props(s.verdict, s.warn)}>Room noise</span>;
  else if (mic.gain < 0.5) verdict = <span {...stylex.props(s.verdict, s.warn)}>Too quiet</span>;

  const copyLink = () => {
    void navigator.clipboard?.writeText(\`https://\${LINK}\`).catch(() => undefined);
    setIsCopied(true);
    timers.current.push(window.setTimeout(() => setIsCopied(false), 1800));
  };

  const enter = (withScreen: boolean) => {
    setIsPresenting(withScreen);
    setStage('joining');
  };

  const pickSpeaker = (value: string) => {
    setSpeakerId(value);
    setTest('idle');
  };

  const tryNextSpeaker = () => {
    const at = SPEAKERS.findIndex(x => x.value === speakerId);
    setSpeakerId(SPEAKERS[(at + 1) % SPEAKERS.length].value);
    setTest('playing');
  };

  const cameraState = isCameraOn ? 'camera on' : 'camera off';
  const soundState = isUsingPhone ? 'your phone for sound' : isMicOn ? 'microphone on' : 'microphone muted';

  const selfTile = (
    <div {...stylex.props(s.tile, !isCameraOn && s.tileOff, level > 0.25 && s.tileSpeaking)}>
      {isCameraOn ? (
        <CameraFeed scene={scene} mouth={voice} frame={camera.frame} isMirrored={false} isBrightened={isBrightened} />
      ) : (
        <span {...stylex.props(s.tileInitials)}>MW</span>
      )}
      <span {...stylex.props(s.tileName)}>
        {!isHeard && !isUsingPhone && <Icon icon={MicOffIcon} size="xsm" color="inherit" label="Muted" />}
        {isUsingPhone && <Icon icon={PhoneIcon} size="xsm" color="inherit" label="On the phone" />}
        You
      </span>
    </div>
  );

  // While you listen in the call, Priya does the talking.
  const theirVoice = voiceAt(tick + 40);

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={56} padding={0} style={{paddingInline: 20}}>
            <div {...stylex.props(s.header)}>
              <MeetMark />
              <span {...stylex.props(s.brand)}>Commons Meet</span>
              <div {...stylex.props(s.spacer)} />
              <span {...stylex.props(s.secondary, s.tabular, s.hideOnPhone)}>10:28 AM, Thursday, July 16</span>
              <Avatar name={ME.name} size={32} tooltip="Marcus Webb, marcus@kestrel.co" />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <section aria-label={stage === 'joined' ? 'Meeting' : 'Camera preview'} {...stylex.props(s.stage)}>
                {stage === 'joined' ? (
                  <div {...stylex.props(s.call, isPresenting && s.callPresenting)}>
                    {isPresenting && <SharedSlide />}
                    {HERE.map((person, i) => (
                      <PersonTile key={person.name} person={person} mouth={i === 0 && level < 0.2 ? theirVoice : 0} isSpeaking={i === 0 && level < 0.2 && theirVoice > 0.1} />
                    ))}
                    {selfTile}
                  </div>
                ) : isCameraOn ? (
                  <>
                    <CameraFeed scene={scene} mouth={voice} frame={camera.frame} isMirrored={isMirrored} isBrightened={isBrightened} label={\`Your camera preview, \${SCENES.find(x => x.id === scene)?.label.toLowerCase()}\`} />
                    <div {...stylex.props(s.shade)} />
                    <span {...stylex.props(s.stageName)}>{ME.name}</span>
                  </>
                ) : (
                  <div {...stylex.props(s.offStage)}>
                    <span {...stylex.props(s.initials)}>MW</span>
                    Your camera is off
                  </div>
                )}

                {stage === 'lobby' && isCameraOn && (
                  <div {...stylex.props(s.stageTools)}>
                    <Tooltip content={isMirrored ? 'Show what others see' : 'Show as a mirror'} placement="start">
                      <button type="button" aria-label="Mirror my preview" aria-pressed={isMirrored} onClick={() => setIsMirrored(v => !v)} {...stylex.props(s.round, s.roundSmall)}>
                        <Icon icon={FlipVertical2Icon} size="sm" color="inherit" />
                      </button>
                    </Tooltip>
                  </div>
                )}

                {isTalkingMuted && stage !== 'joining' && (
                  <div role="status" {...stylex.props(s.notice)}>
                    <span {...stylex.props(s.noticeText)}>You are talking, but your microphone is off</span>
                  </div>
                )}

                <div {...stylex.props(s.dock)}>
                  <Tooltip content={isMicOn ? 'Mute (M)' : 'Unmute (M)'}>
                    <button type="button" aria-label={isMicOn ? 'Mute microphone' : 'Unmute microphone'} onClick={() => setIsMicOn(v => !v)} {...stylex.props(s.round, !isMicOn && s.roundOff, isHeard && s.ring(Math.round(level * 12)))}>
                      <Icon icon={isMicOn ? MicIcon : MicOffIcon} color="inherit" />
                    </button>
                  </Tooltip>
                  <Tooltip content={isCameraOn ? 'Turn camera off (V)' : 'Turn camera on (V)'}>
                    <button type="button" aria-label={isCameraOn ? 'Turn camera off' : 'Turn camera on'} onClick={() => setIsCameraOn(v => !v)} {...stylex.props(s.round, !isCameraOn && s.roundOff)}>
                      <Icon icon={isCameraOn ? VideoIcon : VideoOffIcon} color="inherit" />
                    </button>
                  </Tooltip>
                  {stage === 'joined' && (
                    <button type="button" aria-label="Leave the meeting" onClick={() => setStage('lobby')} {...stylex.props(s.round, s.roundOff, s.roundLeave)}>
                      <Icon icon={PhoneOffIcon} color="inherit" />
                    </button>
                  )}
                </div>

                {stage === 'joining' && (
                  <div role="status" {...stylex.props(s.joining)}>
                    <Spinner size="lg" aria-label="Joining" />
                    {isPresenting ? 'Joining and sharing your screen' : 'Joining'}
                    <Button label="Cancel" variant="secondary" onClick={() => setStage('lobby')} />
                  </div>
                )}
              </section>

              <aside aria-label="Join" {...stylex.props(s.join)}>
                <div>
                  <h1 {...stylex.props(s.title)}>Atlas launch check</h1>
                  <div {...stylex.props(s.when, s.tabular)}>
                    {stage === 'joined' ? 'You are in. It starts at 10:30.' : 'Starts in 2 minutes, 10:30 to 10:45'}
                    <br />
                    Hosted by Priya Raman
                  </div>
                </div>

                {stage !== 'joined' && (
                  <div {...stylex.props(s.people)}>
                    <span {...stylex.props(s.sectionTitle)}>3 people are here</span>
                    <div {...stylex.props(s.peopleGrid)}>
                      {HERE.map((person, i) => (
                        <PersonTile key={person.name} person={person} mouth={i === 1 ? theirVoice : 0} isSpeaking={i === 1 && theirVoice > 0.1} />
                      ))}
                      {selfTile}
                    </div>
                  </div>
                )}

                <div {...stylex.props(s.actions)}>
                  {stage === 'joined' ? (
                    <>
                      <Button
                        label={isPresenting ? 'Stop presenting' : 'Present'}
                        variant="secondary"
                        size="lg"
                        width="100%"
                        icon={<Icon icon={MonitorUpIcon} size="sm" />}
                        onClick={() => setIsPresenting(v => !v)}
                      />
                      <Button label="Leave" variant="destructive" size="lg" width="100%" onClick={() => setStage('lobby')} />
                    </>
                  ) : (
                    <>
                      <button type="button" disabled={stage === 'joining'} onClick={() => enter(false)} {...stylex.props(s.joinButton)}>
                        Join now
                      </button>
                      <div {...stylex.props(s.half)}>
                        <Button label="Present" variant="secondary" size="lg" width="100%" icon={<Icon icon={MonitorUpIcon} size="sm" />} onClick={() => enter(true)} />
                        <DropdownMenu
                          button={{label: 'Sound', variant: 'secondary', size: 'lg', width: '100%', icon: <Icon icon={isUsingPhone ? SmartphoneIcon : Volume2Icon} size="sm" />, children: isUsingPhone ? 'Phone' : 'Computer'}}
                          items={[
                            {label: 'Computer sound', description: 'Use this microphone and speaker', endContent: !isUsingPhone ? <Icon icon={CheckIcon} size="sm" /> : undefined, onClick: () => setAudio('computer')},
                            {label: 'Phone sound', description: 'We call (650) 555-0142', endContent: isUsingPhone ? <Icon icon={CheckIcon} size="sm" /> : undefined, onClick: () => setAudio('phone')},
                          ]}
                        />
                      </div>
                      <Text type="supporting" color="secondary">
                        You will join with your {cameraState} and {soundState}.
                      </Text>
                    </>
                  )}
                </div>

                <div {...stylex.props(s.agenda)}>
                  <span {...stylex.props(s.sectionTitle)}>Agenda</span>
                  <div aria-hidden="true" {...stylex.props(s.agendaBar)}>
                    {AGENDA.map(item => (
                      <span key={item.topic} {...stylex.props(s.agendaFill, s.agendaPart(item.minutes))} />
                    ))}
                  </div>
                  {AGENDA.map(item => (
                    <div key={item.topic} {...stylex.props(s.agendaRow)}>
                      <span>{item.topic}</span>
                      <span {...stylex.props(s.secondary, s.tabular)}>{item.minutes} min</span>
                    </div>
                  ))}
                </div>

                <div {...stylex.props(s.invite)}>
                  <span {...stylex.props(s.link)}>{LINK}</span>
                  <IconButton label={isCopied ? 'Link copied' : 'Copy the meeting link'} tooltip={isCopied ? 'Copied' : 'Copy link'} variant="ghost" icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />} onClick={copyLink} />
                </div>
              </aside>

              <section aria-label="Set up" {...stylex.props(s.setup)}>
                <div role="radiogroup" aria-label="Background" {...stylex.props(s.scenes)}>
                  {SCENES.map(item => (
                    <SceneTile key={item.id} scene={item.id} label={item.label} isOn={item.id === scene} onPick={setScene} />
                  ))}
                </div>

                <Heading level={2} style={{position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)'}}>
                  Devices
                </Heading>
                <div {...stylex.props(s.devices)}>
                  <div {...stylex.props(s.device)}>
                    <Selector label="Microphone" isLabelHidden startIcon={MicIcon} size="lg" width="100%" options={MICS} value={micId} onChange={setMicId} />
                    <div {...stylex.props(s.deviceRow)}>
                      <Waveform isLive={isHeard} levelAt={ago => micLevel(tick - ago, mic, isCleaned)} />
                      {verdict}
                    </div>
                    <div {...stylex.props(s.deviceRow)}>
                      <Switch label="Remove background noise" labelPosition="start" labelSpacing="spread" width="100%" value={isCleaned} onChange={checked => setIsCleaned(checked)} />
                    </div>
                  </div>

                  <div {...stylex.props(s.device)}>
                    <Selector label="Speaker" isLabelHidden startIcon={Volume2Icon} size="lg" width="100%" options={SPEAKERS} value={speakerId} onChange={pickSpeaker} />
                    <div {...stylex.props(s.deviceRow)}>
                      {test === 'idle' && <Button label="Play a test sound" variant="secondary" size="sm" onClick={() => setTest('playing')} />}
                      {test === 'playing' && <Waveform isLive levelAt={ago => 0.25 + 0.7 * Math.abs(Math.sin((tick - ago) * 0.55))} />}
                      {test === 'asking' && (
                        <>
                          <span {...stylex.props(s.heard)}>Did you hear it?</span>
                          <Button label="No" variant="ghost" size="sm" onClick={tryNextSpeaker} />
                          <Button label="Yes" variant="secondary" size="sm" onClick={() => setTest('works')} />
                        </>
                      )}
                      {test === 'works' && (
                        <>
                          <span {...stylex.props(s.heard, s.good, s.verdict)}>Your speaker works</span>
                          <Button label="Test again" variant="ghost" size="sm" onClick={() => setTest('playing')} />
                        </>
                      )}
                    </div>
                  </div>

                  <div {...stylex.props(s.device)}>
                    <Selector label="Camera" isLabelHidden startIcon={CameraIcon} size="lg" width="100%" options={CAMERAS} value={cameraId} onChange={setCameraId} />
                    <div {...stylex.props(s.deviceRow)}>
                      <Switch label="Brighten my video" labelPosition="start" labelSpacing="spread" width="100%" value={isBrightened} onChange={checked => setIsBrightened(checked)} />
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};