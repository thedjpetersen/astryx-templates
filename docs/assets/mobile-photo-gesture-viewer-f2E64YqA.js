var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Saltline, Photo Gesture Viewer: a weekend of photos, and a dark room to look at
 * them one at a time.
 *
 * Frame: the album (title, favorites filter, photos by day edge to edge) | the
 * viewer over it (close, favorite, details | the photo | caption and filmstrip) |
 * a sheet with the photo’s details.
 *
 * A tapped photo grows out of its place in the album and shrinks back into the
 * place of whichever photo you end on. In the viewer: swipe to turn, pinch or
 * double tap to zoom, drag to look around, pull down to close, tap to hide the
 * controls. Each has a button or a key that does the same.
 *
 * Responsive contract: one 430px column at every width, full height. The viewer
 * fills the column, not the desktop. With a mouse, arrows appear at the sides.
 *
 * Color policy: the album uses tokens and one sea blue. The viewer is a dark
 * media surface in both schemes. The photos are drawings with fixed colors.
 *
 * Fixture policy: twelve drawn photos from July 3 to 5, 2026.
 */

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CameraIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  HeartIcon,
  InfoIcon,
  MapPinIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from 'lucide-react';

// ============= PHOTOS =============

interface Photo {
  id: number;
  caption: string;
  day: 'Friday' | 'Saturday' | 'Sunday';
  time: string;
  place: string;
  lens: string;
  width: number;
  height: number;
  /** Columns out of six, and height in the album. */
  span: number;
  tall: number;
  rows?: number;
  art: ReactNode;
}

function Gull({x, y, size = 1}: {x: number; y: number; size?: number}) {
  return (
    <path
      d="M-26 -4C-18 -15 -8 -13 0 0C8 -13 18 -15 26 -4C18 -8 8 -6 1 6H-1C-8 -6 -18 -8 -26 -4Z"
      transform={\`translate(\${x} \${y}) scale(\${size})\`}
      fill="#FFFFFF"
    />
  );
}

function Cypress({x, y, size, color}: {x: number; y: number; size: number; color: string}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${size})\`} fill={color}>
      <path d="M-5 0C-3 -40 -8 -60 -2 -92H4C2 -60 6 -40 7 0Z" />
      <path d="M-52 -84C-40 -104 -20 -98 -6 -112C10 -130 44 -122 62 -106C74 -96 62 -88 44 -90C20 -92 8 -80 -12 -80C-28 -80 -58 -74 -52 -84Z" />
      <path d="M-34 -58C-22 -72 2 -72 18 -76C38 -80 50 -66 36 -62C16 -58 -46 -46 -34 -58Z" />
    </g>
  );
}

const STARS = [
  [22, 30],
  [58, 74],
  [96, 22],
  [124, 96],
  [168, 48],
  [204, 18],
  [232, 88],
  [268, 40],
  [284, 118],
  [40, 132],
  [82, 158],
  [148, 142],
  [250, 160],
  [190, 122],
  [14, 190],
  [286, 200],
];

const PHOTOS: Photo[] = [
  {
    id: 1,
    caption: 'Almost there',
    day: 'Friday',
    time: '6:12 PM',
    place: 'Highway 1, Jenner',
    lens: '24 mm',
    width: 400,
    height: 300,
    span: 6,
    tall: 236,
    art: (
      <>
        <rect width="400" height="300" fill="#F9C58D" />
        <rect width="400" height="90" fill="#F3A97E" />
        <circle cx="92" cy="112" r="30" fill="#FFF1C9" />
        <path d="M0 132H400V300H0Z" fill="#3F8296" />
        <path
          d="M58 142H126M40 156H146M66 172H118"
          stroke="#FFE3B4"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M400 92C340 96 316 118 262 124C222 130 214 160 170 178C140 194 150 224 96 246C60 262 40 282 34 300H400Z"
          fill="#7A5B45"
        />
        <path
          d="M400 84C346 88 324 108 276 116C240 124 236 150 200 168C176 182 190 206 158 226C130 244 128 270 126 300H400Z"
          fill="#5C7D4A"
        />
        <path
          d="M400 120C350 124 330 140 306 152C276 168 300 188 262 212C226 236 214 262 208 300H316C318 262 330 240 352 216C376 190 350 176 400 158Z"
          fill="#4B4A53"
        />
        <path
          d="M400 138C360 142 340 156 326 168C308 186 326 202 300 224C276 246 266 268 262 300"
          fill="none"
          stroke="#F8D36B"
          strokeWidth="4"
          strokeDasharray="14 12"
        />
        <path d="M400 200C376 216 356 250 352 300H400Z" fill="#48683B" />
      </>
    ),
  },
  {
    id: 2,
    caption: 'First look at the water',
    day: 'Friday',
    time: '8:21 PM',
    place: 'Walk-On Beach',
    lens: '35 mm',
    width: 300,
    height: 400,
    span: 3,
    tall: 214,
    art: (
      <>
        <rect width="300" height="400" fill="#F2795B" />
        <rect y="70" width="300" height="70" fill="#F79A63" />
        <rect y="140" width="300" height="80" fill="#FCC077" />
        <circle cx="150" cy="200" r="62" fill="#FFEFC2" />
        <rect y="220" width="300" height="180" fill="#8E3F5E" />
        <path
          d="M96 236H204M78 254H222M106 272H194M84 292H216M116 312H184M100 334H200"
          stroke="#FBC384"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path d="M0 352C60 336 120 366 180 352C230 342 270 356 300 348V400H0Z" fill="#54263F" />
        <path
          d="M0 352C60 336 120 366 180 352C230 342 270 356 300 348"
          fill="none"
          stroke="#F8D6BB"
          strokeWidth="5"
        />
        <path
          d="M188 340V356M197 340V356"
          stroke="#24101C"
          strokeWidth="5.500"
          strokeLinecap="round"
        />
        <path d="M182 344C181 328 184 316 192.500 316C201 316 204 328 203 344Z" fill="#24101C" />
        <path d="M200 322L212 312" stroke="#24101C" strokeWidth="5" strokeLinecap="round" />
        <circle cx="192.500" cy="306" r="7" fill="#24101C" />
        <path d="M186 304C184 296 200 294 200 304L206 312L196 308Z" fill="#24101C" />
      </>
    ),
  },
  {
    id: 3,
    caption: 'Lights on',
    day: 'Friday',
    time: '9:04 PM',
    place: 'The house',
    lens: '35 mm',
    width: 320,
    height: 320,
    span: 3,
    tall: 214,
    art: (
      <>
        <rect width="320" height="320" fill="#39406F" />
        <rect y="120" width="320" height="90" fill="#7A6590" />
        <circle cx="262" cy="56" r="17" fill="#F9EFD2" />
        <path d="M0 196H320V320H0Z" fill="#4C5638" />
        <path d="M56 214V146L150 92L150 214Z" fill="#6B4A36" />
        <path d="M150 214V92L250 132V214Z" fill="#83604A" />
        <path d="M50 148L150 88L256 132L252 140L150 98L54 156Z" fill="#2E2630" />
        <path
          d="M70 150v64M86 141v73M102 132v82M118 122v92M134 113v101"
          stroke="#573A29"
          strokeWidth="2"
        />
        <rect x="168" y="138" width="30" height="42" fill="#FFD37A" />
        <rect x="208" y="146" width="28" height="68" fill="#FFC15C" />
        <path d="M183 138V180M168 159H198M222 146V214" stroke="#5B3E2C" strokeWidth="3" />
        <rect x="80" y="164" width="28" height="28" fill="#FFD37A" />
        <path d="M208 214H236L262 262H200Z" fill="#FFC15C" opacity="0.3" />
        <path d="M0 262C60 238 120 260 180 250C240 240 280 256 320 246V320H0Z" fill="#363F29" />
        <path
          d="M20 262L14 230M34 258L36 222M52 256L46 226M282 254L288 220M300 252L298 224M266 256L262 230"
          stroke="#77805A"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </>
    ),
  },
  {
    id: 4,
    caption: 'Fog at seven',
    day: 'Saturday',
    time: '7:02 AM',
    place: 'Cypress row',
    lens: '50 mm',
    width: 300,
    height: 400,
    span: 3,
    tall: 256,
    rows: 2,
    art: (
      <>
        <rect width="300" height="400" fill="#D9E2E3" />
        <circle cx="206" cy="96" r="34" fill="#F6F3E6" />
        <Cypress x={250} y={262} size={1.1} color="#B4C4C5" />
        <Cypress x={64} y={272} size={1.2} color="#A7B9BB" />
        <rect y="222" width="300" height="60" fill="#D9E2E3" opacity="0.65" />
        <Cypress x={176} y={312} size={1.6} color="#73908F" />
        <path d="M0 300C80 280 200 310 300 290V400H0Z" fill="#9DB3AE" />
        <Cypress x={74} y={362} size={2.1} color="#33504F" />
        <path d="M0 346C90 330 190 362 300 340V400H0Z" fill="#54716A" />
        <path
          d="M0 324C70 312 150 330 220 322"
          stroke="#E6EDEC"
          strokeWidth="14"
          strokeLinecap="round"
          opacity="0.55"
        />
      </>
    ),
  },
  {
    id: 5,
    caption: 'Someone lives here',
    day: 'Saturday',
    time: '8:40 AM',
    place: 'Shell Beach',
    lens: 'Close-up',
    width: 320,
    height: 320,
    span: 3,
    tall: 126,
    art: (
      <>
        <rect width="320" height="320" fill="#5E574F" />
        <path
          d="M36 70C76 14 236 8 288 74C334 140 300 276 216 300C120 324 18 276 16 184C14 134 14 102 36 70Z"
          fill="#1F7E8C"
        />
        <path
          d="M58 88C96 40 222 36 266 92C300 146 276 254 208 274C128 294 44 254 42 180C40 140 42 112 58 88Z"
          fill="#2FA3AC"
        />
        <path
          d="M138 78L158 124L208 118L176 156L200 200L152 184L118 220L118 170L74 148L122 132Z"
          fill="#F2703F"
          stroke="#F2703F"
          strokeWidth="20"
          strokeLinejoin="round"
        />
        <path
          d="M140 100V148M186 128L144 152M180 184L146 156M122 200L140 158M92 148L136 152"
          stroke="#FFC9A4"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="1 11"
        />
        <circle cx="232" cy="222" r="30" fill="#8C4C93" />
        <g stroke="#D795D8" strokeWidth="7" strokeLinecap="round">
          <path d="M232 222V186M232 222L262 202M232 222L266 232M232 222L248 254M232 222L216 254M232 222L198 232M232 222L202 202" />
        </g>
        <circle cx="232" cy="222" r="9" fill="#5C2C63" />
        <path
          d="M70 224C80 212 98 214 102 226C98 238 78 238 70 224ZM222 90C230 80 248 80 252 92C246 102 230 102 222 90Z"
          fill="#17606B"
        />
        <path
          d="M84 98C104 78 130 70 156 68M250 128C258 140 262 154 262 168"
          stroke="#BFEDEA"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />
      </>
    ),
  },
  {
    id: 6,
    caption: 'Black Point',
    day: 'Saturday',
    time: '10:15 AM',
    place: 'Black Point',
    lens: '24 mm',
    width: 400,
    height: 300,
    span: 3,
    tall: 126,
    art: (
      <>
        <rect width="400" height="300" fill="#A5D5E8" />
        <path
          d="M30 60H120M60 76H150M260 40H350M286 56H380"
          stroke="#E2F3F8"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <rect y="130" width="400" height="170" fill="#2F7DA0" />
        <path d="M0 152H400" stroke="#4A97B7" strokeWidth="10" />
        <path d="M58 172L68 112L88 96L108 118L116 172Z" fill="#6E5B4E" />
        <path d="M88 96L108 118L116 172H92Z" fill="#584639" />
        <path d="M154 184L160 146L176 138L190 184Z" fill="#7A6758" />
        <path
          d="M400 70L330 76L300 96L286 132L262 150L250 200L214 226L206 300H400Z"
          fill="#7F6A58"
        />
        <path d="M400 70L330 76L300 96L330 104L400 98Z" fill="#7DA35A" />
        <path
          d="M300 96L330 104L322 170L346 220L336 300H206L214 226L250 200L262 150L286 132Z"
          fill="#665244"
        />
        <path
          d="M44 176C70 166 100 182 130 174M142 190C164 180 184 194 206 186M150 236C180 220 210 240 238 226M20 262C60 246 110 270 170 256"
          stroke="#FFFFFF"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  {
    id: 7,
    caption: 'Lunch',
    day: 'Saturday',
    time: '1:20 PM',
    place: 'Stengel Beach',
    lens: '35 mm',
    width: 320,
    height: 320,
    span: 2,
    tall: 128,
    art: (
      <>
        <rect width="320" height="320" fill="#F4EDE2" />
        <path
          d="M0 40H320M0 120H320M0 200H320M0 280H320M40 0V320M120 0V320M200 0V320M280 0V320"
          stroke="#E0573F"
          strokeWidth="36"
          opacity="0.42"
        />
        <circle cx="122" cy="138" r="84" fill="#FFFFFF" />
        <circle cx="122" cy="138" r="64" fill="none" stroke="#D9E0E3" strokeWidth="3" />
        <path
          d="M74 124L150 88L172 134L96 172Z"
          fill="#E5AC5F"
          stroke="#E5AC5F"
          strokeWidth="12"
          strokeLinejoin="round"
        />
        <path
          d="M78 142L166 100M88 160L176 120"
          stroke="#6FA24C"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path d="M84 152L172 110" stroke="#E2503A" strokeWidth="7" strokeLinecap="round" />
        <circle cx="246" cy="226" r="42" fill="#F7CD3D" />
        <circle cx="246" cy="226" r="33" fill="#FCE588" />
        <path
          d="M246 196V256M216 226H276M225 205L267 247M267 205L225 247"
          stroke="#F7CD3D"
          strokeWidth="5"
        />
        <rect x="220" y="32" width="52" height="96" rx="20" fill="#2F8F86" />
        <rect x="234" y="16" width="24" height="26" rx="6" fill="#236E67" />
        <rect x="220" y="66" width="52" height="32" fill="#F4EDE2" />
        <circle cx="104" cy="268" r="20" fill="#C93B34" />
        <circle cx="142" cy="282" r="20" fill="#DD5148" />
        <path
          d="M104 250C110 236 124 230 134 232M142 263C142 250 138 238 134 232"
          stroke="#4E7A3A"
          strokeWidth="4"
          fill="none"
        />
      </>
    ),
  },
  {
    id: 8,
    caption: 'They wanted lunch too',
    day: 'Saturday',
    time: '1:32 PM',
    place: 'Stengel Beach',
    lens: '85 mm',
    width: 320,
    height: 320,
    span: 2,
    tall: 128,
    art: (
      <>
        <rect width="320" height="320" fill="#4F9CCB" />
        <rect y="238" width="320" height="82" fill="#2C6C97" />
        <path d="M0 238H320" stroke="#8CC4E3" strokeWidth="6" />
        <Gull x={120} y={104} size={2.7} />
        <Gull x={234} y={170} size={1.7} />
        <Gull x={246} y={62} size={1.1} />
        <Gull x={66} y={196} size={1.2} />
        <path d="M118 112L122 122L127 113Z" fill="#F5A63C" />
        <path
          d="M30 268H98M178 284H262M120 300H160"
          stroke="#5C9CC2"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </>
    ),
  },
  {
    id: 9,
    caption: 'The long way back',
    day: 'Saturday',
    time: '7:48 PM',
    place: 'Bluff Trail',
    lens: '50 mm',
    width: 300,
    height: 400,
    span: 2,
    tall: 128,
    art: (
      <>
        <rect width="300" height="400" fill="#F7D79A" />
        <circle cx="196" cy="150" r="54" fill="#FFF6D8" />
        <path d="M0 214H300V270H0Z" fill="#8CB2B4" />
        <path d="M0 250C80 226 190 262 300 232V400H0Z" fill="#C39A4E" />
        <path
          d="M138 400C146 340 190 310 176 276C170 258 184 250 196 244L206 246C200 260 216 268 218 288C222 324 206 350 214 400Z"
          fill="#F0D7A2"
        />
        <g stroke="#8C6426" strokeWidth="5" strokeLinecap="round" fill="none">
          <path d="M20 400C22 330 14 280 34 226M46 400C44 340 60 300 50 246M76 400C78 350 68 320 88 280M108 400C106 360 118 340 112 306M246 400C248 340 238 300 258 250M274 400C270 330 288 290 280 228M294 400C296 350 290 320 298 290" />
        </g>
        <g fill="#6F4C18">
          <path d="M34 226c-10-14-6-34 4-44c8 14 6 32-4 44ZM50 246c-10-12-8-30 0-40c8 12 8 28 0 40ZM88 280c-8-12-4-28 5-36c6 12 4 26-5 36ZM258 250c-8-14-4-30 5-40c6 14 4 30-5 40ZM280 228c-10-14-8-32 0-42c9 12 9 30 0 42Z" />
        </g>
      </>
    ),
  },
  {
    id: 10,
    caption: 'One more log',
    day: 'Saturday',
    time: '10:26 PM',
    place: 'Walk-On Beach',
    lens: '35 mm',
    width: 400,
    height: 300,
    span: 6,
    tall: 236,
    art: (
      <>
        <rect width="400" height="300" fill="#131B3A" />
        {STARS.map(([x, y], i) => (
          <circle key={i} cx={x * 1.34} cy={y * 0.72} r={i % 4 === 0 ? 2.4 : 1.4} fill="#DCE4FF" />
        ))}
        <path d="M0 168H400V200H0Z" fill="#20305C" />
        <path d="M0 194C120 184 280 200 400 188V300H0Z" fill="#3A2C38" />
        <ellipse cx="200" cy="244" rx="150" ry="36" fill="#F08A3C" opacity="0.26" />
        <ellipse cx="200" cy="246" rx="92" ry="22" fill="#F7A84C" opacity="0.35" />
        <path
          d="M200 124C214 152 246 172 240 212C236 236 220 246 200 246C180 246 160 236 160 210C160 188 178 180 180 160C190 168 194 176 194 184C202 166 204 146 200 124Z"
          fill="#F0642F"
        />
        <path
          d="M202 168C210 186 226 196 222 220C220 236 212 244 200 244C188 244 178 236 178 220C178 206 188 202 190 190C196 196 198 200 198 206C202 194 204 182 202 168Z"
          fill="#FBC04F"
        />
        <path
          d="M150 256L246 236M154 236L252 258"
          stroke="#5F3B27"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <g fill="#0B1024">
          <path d="M66 262C60 230 70 206 92 206C114 206 122 230 118 262Z" />
          <circle cx="92" cy="190" r="16" />
          <path d="M288 262C282 226 294 200 316 200C340 200 348 228 342 262Z" />
          <circle cx="316" cy="184" r="16" />
        </g>
        <path
          d="M112 216C116 226 118 240 118 254M106 182C108 186 108 192 106 198M294 214C290 224 288 240 288 254M302 176C300 182 300 188 302 193"
          stroke="#F29A4A"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="232" cy="120" r="2.500" fill="#FBC04F" />
        <circle cx="178" cy="104" r="2" fill="#F0642F" />
        <circle cx="216" cy="88" r="2" fill="#FBC04F" />
      </>
    ),
  },
  {
    id: 11,
    caption: 'Point Arena',
    day: 'Sunday',
    time: '9:10 AM',
    place: 'Point Arena Light',
    lens: '50 mm',
    width: 300,
    height: 400,
    span: 3,
    tall: 232,
    art: (
      <>
        <rect width="300" height="400" fill="#BFE0EA" />
        <path
          d="M20 90H100M40 110H140M196 150H280M210 60H270"
          stroke="#EAF6F9"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <rect y="268" width="300" height="132" fill="#3B88A4" />
        <path d="M30 288H120M10 306H86" stroke="#72B2C8" strokeWidth="6" strokeLinecap="round" />
        <path d="M130 300L140 116H176L186 300Z" fill="#FBF8F1" />
        <path d="M160 116H176L186 300H164Z" fill="#DDD8CC" />
        <rect x="130" y="104" width="56" height="12" rx="3" fill="#2F3A40" />
        <rect x="141" y="74" width="34" height="30" fill="#FFE39A" />
        <path d="M141 74V104M152 74V104M164 74V104M175 74V104" stroke="#2F3A40" strokeWidth="3" />
        <path d="M136 74L158 52L180 74Z" fill="#C6452F" />
        <path d="M158 52V40" stroke="#2F3A40" strokeWidth="4" strokeLinecap="round" />
        <rect x="150" y="146" width="12" height="20" rx="6" fill="#2F3A40" />
        <rect x="150" y="206" width="12" height="20" rx="6" fill="#2F3A40" />
        <path d="M194 302V262L226 240L260 262V302Z" fill="#FBF8F1" />
        <path
          d="M188 264L226 238L266 264"
          fill="none"
          stroke="#C6452F"
          strokeWidth="9"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <rect x="218" y="272" width="16" height="30" fill="#2F3A40" />
        <path d="M60 330C100 296 220 292 300 300V400H40C40 370 44 346 60 330Z" fill="#7FA459" />
        <path d="M60 330C44 346 40 370 40 400H112C100 372 96 344 104 312Z" fill="#8A7056" />
      </>
    ),
  },
  {
    id: 12,
    caption: 'Home through the redwoods',
    day: 'Sunday',
    time: '3:35 PM',
    place: 'Skaggs Springs Road',
    lens: '24 mm',
    width: 300,
    height: 400,
    span: 3,
    tall: 232,
    art: (
      <>
        <rect width="300" height="400" fill="#DCE9A6" />
        <path d="M120 0L40 400H130L170 0ZM210 0L200 400H262L240 0Z" fill="#F6F7CF" opacity="0.8" />
        <path d="M150 0h16l4 300h-22ZM204 0h14l6 290h-22ZM96 0h12l2 280h-18Z" fill="#8FA36A" />
        <path d="M0 292C80 276 220 276 300 290V400H0Z" fill="#6D8F4C" />
        <path d="M150 284L168 284L236 400H76Z" fill="#6E655C" />
        <path
          d="M159 292V302M159 316V332M158 350V376"
          stroke="#F8D36B"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M22 0H70L82 400H4Z" fill="#8A4A30" />
        <path d="M34 0L30 400M50 0L56 400" stroke="#6C3621" strokeWidth="5" />
        <path d="M242 0H288L300 400H226Z" fill="#7B4029" />
        <path d="M256 0L250 400M272 0L278 400" stroke="#5E2E1B" strokeWidth="5" />
        <path
          d="M0 0H300V40C262 66 238 40 204 58C170 76 150 46 116 60C80 76 52 48 0 70Z"
          fill="#3F6A3A"
        />
        <path
          d="M0 400V360C20 342 40 350 52 362C70 350 92 366 92 400ZM216 400C214 370 232 356 250 362C264 346 286 346 300 358V400Z"
          fill="#33592F"
        />
      </>
    ),
  },
];

const DAYS = [
  {name: 'Friday', date: 'July 3'},
  {name: 'Saturday', date: 'July 4'},
  {name: 'Sunday', date: 'July 5'},
] as const;

/** Fills its box the way a photo does, cropping what doesn’t fit. */
function Picture({photo}: {photo: Photo}) {
  return (
    <svg
      viewBox={\`0 0 \${photo.width} \${photo.height}\`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.picture)}>
      {photo.art}
    </svg>
  );
}

// ============= VIEWER =============

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const TOP = 64;
const FOOT = 150;
const GAP = 18;

/** Where a photo rests between the controls. */
function restingBox(photo: Photo, width: number, height: number): Box {
  const room = height - TOP - FOOT;
  const scale = Math.min(width / photo.width, room / photo.height);
  const w = photo.width * scale;
  const h = photo.height * scale;
  return {x: (width - w) / 2, y: TOP + (room - h) / 2, width: w, height: h};
}

interface View {
  zoom: number;
  x: number;
  y: number;
}

const REST: View = {zoom: 1, x: 0, y: 0};

function Viewer({
  photos,
  index,
  from,
  liked,
  captions,
  isReduced,
  onIndex,
  onLike,
  onInfo,
  tileBox,
  onClosed,
}: {
  photos: Photo[];
  index: number;
  from: Box;
  liked: number[];
  captions: Record<number, string>;
  isReduced: boolean;
  onIndex: (index: number) => void;
  onLike: (id: number) => void;
  onInfo: () => void;
  /** Where the photo sits in the album right now. */
  tileBox: (id: number) => Box | null;
  onClosed: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{width: number; height: number} | null>(null);
  const [phase, setPhase] = useState<'opening' | 'open' | 'closing'>('opening');
  const [view, setView] = useState(REST);
  const [turn, setTurn] = useState(0);
  const [pull, setPull] = useState({x: 0, y: 0});
  const [isDragging, setIsDragging] = useState(false);
  const [isBare, setIsBare] = useState(false);

  const photo = photos[index];
  const box = size ? restingBox(photo, size.width, size.height) : null;

  const pointers = useRef(new Map<number, {x: number; y: number}>());
  const gesture = useRef<{
    kind: 'wait' | 'turn' | 'pull' | 'pan' | 'pinch';
    x: number;
    y: number;
    at: number;
    view: View;
    spread: number;
  } | null>(null);
  const lastTap = useRef({at: 0, x: 0, y: 0});
  const tapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useLayoutEffect(() => {
    const el = stage.current!;
    const measure = () => setSize({width: el.clientWidth, height: el.clientHeight});
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fly = (start: Box, end: Box, done: () => void) => {
    const el = flyer.current;
    const frame = (at: Box) => ({
      left: \`\${at.x}px\`,
      top: \`\${at.y}px\`,
      width: \`\${at.width}px\`,
      height: \`\${at.height}px\`,
    });
    if (!el || isReduced) {
      done();
      return;
    }
    const motion = el.animate([frame(start), frame(end)], {
      duration: 320,
      easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
      fill: 'both',
    });
    motion.onfinish = done;
  };

  // Grow out of the album once the stage has been measured.
  const hasOpened = useRef(false);
  useLayoutEffect(() => {
    if (!box || hasOpened.current) return;
    hasOpened.current = true;
    fly(from, box, () => setPhase('open'));
    closeButton.current?.focus({preventScroll: true});
  });

  useEffect(() => () => clearTimeout(tapTimer.current), []);

  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    el.scrollTo({
      left: index * 46 - el.clientWidth / 2 + 24,
      behavior: isReduced ? 'auto' : 'smooth',
    });
  }, [index, isReduced]);

  const close = () => {
    if (!box || phase !== 'open') return;
    const shrink = 1 - Math.min(0.4, Math.abs(pull.y) / 900);
    const now: Box = {
      width: box.width * view.zoom * shrink,
      height: box.height * view.zoom * shrink,
      x: 0,
      y: 0,
    };
    now.x = box.x + box.width / 2 + view.x + pull.x - now.width / 2;
    now.y = box.y + box.height / 2 + view.y + pull.y - now.height / 2;
    const home = tileBox(photo.id);
    setPhase('closing');
    if (!home) {
      onClosed();
      return;
    }
    requestAnimationFrame(() => fly(now, home, onClosed));
  };

  /** Keeps a zoomed photo from being dragged off its own edges. */
  const bound = (next: View): View => {
    if (!box || !size) return next;
    const zoom = Math.min(4, Math.max(1, next.zoom));
    const roomX = Math.max(0, (box.width * zoom - size.width) / 2);
    const roomY = Math.max(0, (box.height * zoom - size.height) / 2);
    return {
      zoom,
      x: Math.min(roomX, Math.max(-roomX, next.x)),
      y: Math.min(roomY, Math.max(-roomY, next.y)),
    };
  };

  const zoomAt = (zoom: number, clientX?: number, clientY?: number) => {
    if (!box) return;
    if (zoom <= 1) {
      setView(REST);
      return;
    }
    const rect = stage.current!.getBoundingClientRect();
    const px = clientX === undefined ? 0 : clientX - rect.left - (box.x + box.width / 2);
    const py = clientY === undefined ? 0 : clientY - rect.top - (box.y + box.height / 2);
    setView(now => {
      const by = zoom / now.zoom;
      return bound({zoom, x: px - (px - now.x) * by, y: py - (py - now.y) * by});
    });
  };

  const go = (to: number) => {
    if (to < 0 || to >= photos.length) return;
    setView(REST);
    onIndex(to);
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (phase !== 'open') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    const [a, b] = [...pointers.current.values()];
    gesture.current = {
      kind: b ? 'pinch' : view.zoom > 1 ? 'pan' : 'wait',
      x: b ? (a.x + b.x) / 2 : event.clientX,
      y: b ? (a.y + b.y) / 2 : event.clientY,
      at: event.timeStamp,
      view,
      spread: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
    };
    setIsDragging(true);
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const now = gesture.current;
    if (!now || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    const [a, b] = [...pointers.current.values()];
    if (now.kind === 'pinch' && b && box) {
      const zoom = Math.min(
        4.5,
        Math.max(0.8, (now.view.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / now.spread),
      );
      const rect = stage.current!.getBoundingClientRect();
      const px = now.x - rect.left - (box.x + box.width / 2);
      const py = now.y - rect.top - (box.y + box.height / 2);
      const by = zoom / now.view.zoom;
      setView({
        zoom,
        x: px - (px - now.view.x) * by + (a.x + b.x) / 2 - now.x,
        y: py - (py - now.view.y) * by + (a.y + b.y) / 2 - now.y,
      });
      return;
    }
    const dx = event.clientX - now.x;
    const dy = event.clientY - now.y;
    if (now.kind === 'wait') {
      if (Math.hypot(dx, dy) < 8) return;
      now.kind = Math.abs(dx) > Math.abs(dy) ? 'turn' : 'pull';
    }
    if (now.kind === 'turn') {
      const isEdge = (index === 0 && dx > 0) || (index === photos.length - 1 && dx < 0);
      setTurn(isEdge ? dx * 0.3 : dx);
    } else if (now.kind === 'pull') setPull({x: dx, y: dy});
    else if (now.kind === 'pan') {
      const free = {...now.view, x: now.view.x + dx, y: now.view.y + dy};
      const kept = bound(free);
      // Past the edge it follows at a third of the speed, then springs back.
      setView({
        ...kept,
        x: kept.x + (free.x - kept.x) * 0.3,
        y: kept.y + (free.y - kept.y) * 0.3,
      });
    }
  };

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const now = gesture.current;
    if (!now || !pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size > 0) {
      const [rest] = [...pointers.current.values()];
      gesture.current = {...now, kind: 'pan', x: rest.x, y: rest.y, view};
      return;
    }
    gesture.current = null;
    setIsDragging(false);
    const dx = event.clientX - now.x;
    const dy = event.clientY - now.y;
    const time = Math.max(1, event.timeStamp - now.at);
    if (now.kind === 'turn') {
      const isFlick = Math.abs(dx) / time > 0.45 && Math.abs(dx) > 24;
      if (isFlick || Math.abs(dx) > (size?.width ?? 390) * 0.35) go(index + (dx < 0 ? 1 : -1));
      setTurn(0);
      return;
    }
    if (now.kind === 'pull') {
      if (Math.abs(dy) > 110 || Math.abs(dy) / time > 0.8) close();
      else setPull({x: 0, y: 0});
      return;
    }
    if (now.kind === 'pinch' || view.zoom !== 1) setView(view.zoom <= 1.05 ? REST : bound(view));
    if (Math.hypot(dx, dy) > 8) return;

    const last = lastTap.current;
    const isDouble =
      event.timeStamp - last.at < 300 &&
      Math.hypot(event.clientX - last.x, event.clientY - last.y) < 40;
    lastTap.current = {at: isDouble ? 0 : event.timeStamp, x: event.clientX, y: event.clientY};
    clearTimeout(tapTimer.current);
    if (isDouble) zoomAt(view.zoom > 1 ? 1 : 2.5, event.clientX, event.clientY);
    else tapTimer.current = setTimeout(() => setIsBare(bare => !bare), 300);
  };

  const isOpen = phase === 'open';
  const isZoomed = view.zoom > 1;
  const dim = phase === 'open' ? 1 - Math.min(0.7, Math.abs(pull.y) / 420) : 0;
  const isHidden = isBare || isZoomed || pull.y !== 0 || phase === 'closing';
  const shrink = 1 - Math.min(0.4, Math.abs(pull.y) / 900);
  const isLiked = liked.includes(photo.id);
  const caption = captions[photo.id] ?? photo.caption;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={\`\${caption}, photo \${index + 1} of \${photos.length}\`}
      onKeyDown={event => {
        if (event.key === 'Escape') close();
        if (event.key === 'ArrowRight') go(index + 1);
        if (event.key === 'ArrowLeft') go(index - 1);
        if (event.key === '+' || event.key === '=') zoomAt(Math.min(4, view.zoom * 1.6));
        if (event.key === '-') zoomAt(view.zoom / 1.6);
        if (event.key === 'Tab') {
          // Keep focus in the room while it is open.
          const stops = [
            ...event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])'),
          ];
          const first = stops[0];
          const final = stops[stops.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            final.focus();
          } else if (!event.shiftKey && document.activeElement === final) {
            event.preventDefault();
            first.focus();
          }
        }
      }}
      {...stylex.props(v.room)}>
      <div
        {...stylex.props(v.dark, !isDragging && v.fade)}
        style={{opacity: phase === 'opening' ? 1 : dim}}
      />
      <div
        ref={stage}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        {...stylex.props(v.stage)}>
        {size && isOpen && (
          <div
            {...stylex.props(v.track, !isDragging && v.glide)}
            style={{transform: \`translateX(\${-index * (size.width + GAP) + turn}px)\`}}>
            {photos.map((each, i) => {
              if (Math.abs(i - index) > 1) return null;
              const rest = restingBox(each, size.width, size.height);
              const isNow = i === index;
              return (
                <div
                  key={each.id}
                  {...stylex.props(v.slide, !isDragging && v.glide)}
                  style={{
                    left: i * (size.width + GAP) + rest.x,
                    top: rest.y,
                    width: rest.width,
                    height: rest.height,
                    transform: isNow
                      ? \`translate(\${view.x + pull.x}px, \${view.y + pull.y}px) scale(\${view.zoom * shrink})\`
                      : undefined,
                  }}>
                  <Picture photo={each} />
                </div>
              );
            })}
          </div>
        )}
        {!isOpen && (
          <div
            ref={flyer}
            {...stylex.props(v.flyer)}
            style={{left: from.x, top: from.y, width: from.width, height: from.height}}>
            <Picture photo={photo} />
          </div>
        )}
      </div>

      <div {...stylex.props(v.top, isHidden && v.gone)}>
        <button
          ref={closeButton}
          type="button"
          aria-label="Close"
          onClick={close}
          {...stylex.props(shell.tap, v.button)}>
          <Icon icon={XIcon} size="lg" />
        </button>
        <span {...stylex.props(v.count)}>
          {index + 1} of {photos.length}
        </span>
        <button
          type="button"
          aria-label="Favorite"
          aria-pressed={isLiked}
          onClick={() => onLike(photo.id)}
          {...stylex.props(shell.tap, v.button)}>
          <Icon
            icon={HeartIcon}
            size="lg"
            {...(isLiked ? {fill: '#FF6B6B', stroke: '#FF6B6B'} : {})}
          />
        </button>
      </div>

      {[-1, 1].map(by => {
        const isEnd = index + by < 0 || index + by >= photos.length;
        return (
          <button
            key={by}
            type="button"
            aria-label={by < 0 ? 'Previous photo' : 'Next photo'}
            disabled={isEnd}
            onClick={() => go(index + by)}
            {...stylex.props(
              shell.tap,
              v.button,
              v.arrow,
              by < 0 ? v.arrowStart : v.arrowEnd,
              (isHidden || isEnd) && v.gone,
            )}>
            <Icon icon={by < 0 ? ChevronLeftIcon : ChevronRightIcon} size="lg" />
          </button>
        );
      })}

      <div {...stylex.props(v.foot, isHidden && !isZoomed && v.gone, isZoomed && v.footZoomed)}>
        <div {...stylex.props(v.captionRow)}>
          <div {...stylex.props(shell.grow)} aria-live="polite">
            {!isZoomed && (
              <>
                <span {...stylex.props(shell.strong, shell.clip)}>{caption}</span>
                <span {...stylex.props(v.soft)}>
                  {photo.day}, {photo.time}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
            onClick={() => zoomAt(isZoomed ? 1 : 2.5)}
            {...stylex.props(shell.tap, v.button)}>
            <Icon icon={isZoomed ? ZoomOutIcon : ZoomInIcon} size="lg" />
          </button>
          {!isZoomed && (
            <button
              type="button"
              aria-label="Details"
              onClick={onInfo}
              {...stylex.props(shell.tap, v.button)}>
              <Icon icon={InfoIcon} size="lg" />
            </button>
          )}
        </div>
        {!isZoomed && (
          <div ref={strip} {...stylex.props(v.strip)}>
            {photos.map((each, i) => (
              <button
                key={each.id}
                type="button"
                aria-label={captions[each.id] ?? each.caption}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => go(i)}
                {...stylex.props(shell.tap, v.thumb, i === index && v.thumbOn)}>
                <Picture photo={each} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #101518)',
  '--color-background-body': 'light-dark(#E6ECEE, #080B0C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B2226)',
  '--color-accent': 'light-dark(#17607C, #86CFEA)',
  '--color-text-accent': 'light-dark(#17607C, #86CFEA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04222E)',
  '--color-accent-muted': 'light-dark(#E2EFF3, #18323C)',
} as CSSProperties;

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  scroll: {
    position: 'relative',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  body: {margin: 0, fontSize: '15px', lineHeight: '22px', textWrap: 'pretty'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  clip: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  mid: {height: '44px', fontSize: '15px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  picture: {display: 'block', width: '100%', height: '100%', pointerEvents: 'none'},
  album: {paddingInline: 0},
  top: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '12px',
    paddingInline: '20px',
    paddingBlockStart: '22px',
    paddingBlockEnd: '6px',
  },
  liked: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontSize: '15px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  likedOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  day: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '8px',
    paddingInline: '20px',
    paddingBlock: '16px 8px',
  },
  grid: {display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '3px'},
  tile: {position: 'relative', display: 'block', overflow: 'hidden', outlineOffset: '-4px'},
  // Out of the flow, so the drawing never decides how tall its row is.
  crop: {position: 'absolute', inset: 0},
  away: {visibility: 'hidden'},
  heart: {
    position: 'absolute',
    insetBlockEnd: '8px',
    insetInlineStart: '8px',
    display: 'flex',
    color: '#FFFFFF',
    filter: 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5))',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '14px',
    paddingInline: '20px',
    paddingBlock: '28px',
  },
  fact: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '46px'},
});

const v = stylex.create({
  room: {
    position: 'absolute',
    inset: 0,
    zIndex: 10,
    overflow: 'hidden',
    color: '#FFFFFF',
    colorScheme: 'dark',
  },
  dark: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#07090A',
    animationName: stylex.keyframes({from: {opacity: 0}}),
    animationDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  fade: {
    transitionProperty: 'opacity',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  stage: {
    position: 'absolute',
    inset: 0,
    touchAction: 'none',
    userSelect: 'none',
    overflow: 'hidden',
  },
  track: {position: 'absolute', inset: 0},
  glide: {
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  slide: {position: 'absolute'},
  flyer: {position: 'absolute', overflow: 'hidden'},
  top: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '64px',
    paddingInline: '8px',
    transitionProperty: 'opacity',
    transitionDuration: '180ms',
  },
  foot: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    paddingBlockEnd: 'max(14px, env(safe-area-inset-bottom))',
    transitionProperty: 'opacity',
    transitionDuration: '180ms',
  },
  footZoomed: {pointerEvents: 'none'},
  gone: {opacity: 0, pointerEvents: 'none', visibility: 'hidden'},
  button: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '48px',
    height: '48px',
    borderRadius: '24px',
    backgroundColor: {default: 'rgba(7, 9, 10, 0.4)', ':hover': 'rgba(255, 255, 255, 0.16)'},
    outlineColor: '#FFFFFF',
    pointerEvents: 'auto',
  },
  arrow: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 67px)',
    display: {default: 'none', '@media (hover: hover)': 'grid'},
    backgroundColor: {default: 'rgba(7, 9, 10, 0.5)', ':hover': 'rgba(7, 9, 10, 0.8)'},
  },
  arrowStart: {insetInlineStart: '10px'},
  arrowEnd: {insetInlineEnd: '10px'},
  count: {fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  captionRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '8px',
  },
  soft: {display: 'block', fontSize: '14px', lineHeight: '20px', color: '#B9C2C6'},
  strip: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    height: '62px',
    paddingInline: '20px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  thumb: {
    flexShrink: 0,
    width: '40px',
    height: '52px',
    borderRadius: '9px',
    overflow: 'hidden',
    opacity: 0.55,
    outlineColor: '#FFFFFF',
    transitionProperty: 'opacity, transform',
    transitionDuration: '180ms',
  },
  thumbOn: {opacity: 1, boxShadow: '0 0 0 2.5px #FFFFFF'},
});

// ============= PAGE =============

export default function MobilePhotoGestureViewer() {
  const phone = useRef<HTMLDivElement>(null);
  const tiles = useRef(new Map<number, HTMLButtonElement>());
  const [liked, setLiked] = useState([3, 10]);
  const [isLikedOnly, setIsLikedOnly] = useState(false);
  /** The photos being looked at, kept while the viewer is open. */
  const [open, setOpen] = useState<{photos: Photo[]; index: number; from: Box} | null>(null);
  const [captions, setCaptions] = useState<Record<number, string>>({});
  const [isInfo, setIsInfo] = useState(false);
  const [draft, setDraft] = useState('');
  const isReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const returnTo = useRef<number | null>(null);

  // The album takes focus back once it is no longer inert.
  useEffect(() => {
    if (open || returnTo.current === null) return;
    tiles.current.get(returnTo.current)?.focus({preventScroll: true});
    returnTo.current = null;
  }, [open]);

  const shown = isLikedOnly ? PHOTOS.filter(each => liked.includes(each.id)) : PHOTOS;
  const current = open ? open.photos[open.index] : PHOTOS[0];

  const boxOf = (id: number): Box | null => {
    const el = tiles.current.get(id);
    if (!el || !phone.current) return null;
    el.scrollIntoView({block: 'nearest'});
    const outer = phone.current.getBoundingClientRect();
    const inner = el.getBoundingClientRect();
    return {
      x: inner.left - outer.left - phone.current.clientLeft,
      y: inner.top - outer.top,
      width: inner.width,
      height: inner.height,
    };
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div ref={phone} {...stylex.props(shell.phone)}>
        <main inert={open !== null} {...stylex.props(shell.scroll, s.album)}>
          <header {...stylex.props(s.top)}>
            <div {...stylex.props(shell.grow)}>
              <Heading level={1} xstyle={shell.h1}>
                Sea Ranch
              </Heading>
              <p {...stylex.props(shell.body)}>With Noor and Theo</p>
            </div>
            <button
              type="button"
              aria-pressed={isLikedOnly}
              onClick={() => setIsLikedOnly(now => !now)}
              {...stylex.props(shell.tap, s.liked, isLikedOnly && s.likedOn)}>
              <Icon icon={HeartIcon} size="sm" fill={isLikedOnly ? 'currentColor' : 'none'} />
              Favorites {liked.length}
            </button>
          </header>

          {shown.length === 0 && (
            <div {...stylex.props(s.empty)}>
              <p {...stylex.props(shell.body)}>
                No favorites yet. Open a photo and tap the heart to keep it here.
              </p>
              <Button
                label="Show all photos"
                xstyle={shell.mid}
                onClick={() => setIsLikedOnly(false)}
              />
            </div>
          )}

          {DAYS.map(day => {
            const own = shown.filter(each => each.day === day.name);
            if (own.length === 0) return null;
            return (
              <section key={day.name}>
                <div {...stylex.props(s.day)}>
                  <Heading level={2} xstyle={shell.h2}>
                    {day.name}
                  </Heading>
                  <span {...stylex.props(shell.note)}>{day.date}</span>
                </div>
                <div {...stylex.props(s.grid)}>
                  {own.map(photo => {
                    const isAway = open !== null && current.id === photo.id;
                    return (
                      <button
                        key={photo.id}
                        ref={el => {
                          if (el) tiles.current.set(photo.id, el);
                          else tiles.current.delete(photo.id);
                        }}
                        type="button"
                        aria-label={\`Open \${captions[photo.id] ?? photo.caption}\`}
                        onClick={() => {
                          const from = boxOf(photo.id);
                          if (from) setOpen({photos: shown, index: shown.indexOf(photo), from});
                        }}
                        {...stylex.props(shell.tap, s.tile, isAway && s.away)}
                        style={{
                          gridColumn: \`span \${isLikedOnly ? 6 : photo.span}\`,
                          gridRow: !isLikedOnly && photo.rows ? \`span \${photo.rows}\` : undefined,
                          height: isLikedOnly || photo.rows ? undefined : photo.tall,
                          aspectRatio: isLikedOnly ? \`\${photo.width} / \${photo.height}\` : undefined,
                        }}>
                        <span {...stylex.props(s.crop)}>
                          <Picture photo={photo} />
                        </span>
                        {liked.includes(photo.id) && (
                          <span {...stylex.props(s.heart)}>
                            <Icon icon={HeartIcon} size="sm" fill="currentColor" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </main>

        {open && (
          <Viewer
            photos={open.photos}
            index={open.index}
            from={open.from}
            liked={liked}
            captions={captions}
            isReduced={isReduced}
            onIndex={index => setOpen(now => now && {...now, index})}
            onLike={id =>
              setLiked(now => (now.includes(id) ? now.filter(each => each !== id) : [...now, id]))
            }
            onInfo={() => {
              setDraft(captions[current.id] ?? current.caption);
              setIsInfo(true);
            }}
            tileBox={boxOf}
            onClosed={() => {
              returnTo.current = current.id;
              setOpen(null);
            }}
          />
        )}
      </div>

      <BottomSheet
        isOpen={isInfo}
        onOpenChange={setIsInfo}
        label="Photo details"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <form
          {...stylex.props(shell.sheetBody)}
          onSubmit={event => {
            event.preventDefault();
            setCaptions(now => ({...now, [current.id]: draft.trim() || current.caption}));
            setIsInfo(false);
          }}>
          <TextInput label="Caption" size="lg" value={draft} onChange={setDraft} />
          <div>
            <div {...stylex.props(s.fact)}>
              <Icon icon={ClockIcon} size="md" color="secondary" />
              <span {...stylex.props(shell.body)}>
                {current.day}, {DAYS.find(each => each.name === current.day)!.date} at{' '}
                {current.time}
              </span>
            </div>
            <div {...stylex.props(s.fact)}>
              <Icon icon={MapPinIcon} size="md" color="secondary" />
              <span {...stylex.props(shell.body)}>{current.place}</span>
            </div>
            <div {...stylex.props(s.fact)}>
              <Icon icon={CameraIcon} size="md" color="secondary" />
              <span {...stylex.props(shell.body)}>{current.lens}</span>
            </div>
          </div>
          <Button label="Save" type="submit" variant="primary" width="100%" xstyle={shell.cta} />
        </form>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};