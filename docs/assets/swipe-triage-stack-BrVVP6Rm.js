var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sweep: clear out old screenshots, one flick at a time.
 *
 * Frame: header 64 | card stage (fill) + decisions panel 340. The stage holds
 * one screenshot at a time with the next two behind it. The panel keeps every
 * decision and lets you flip any of them later.
 *
 * Motion: the card follows the pointer 1:1 and leans away from where you
 * grabbed it, so a pull on the bottom edge swings the other way. Release is
 * judged on distance plus speed. The cards behind step forward in proportion
 * to the pull. Buttons and arrow keys throw the card the same way a hand does.
 *
 * Nothing is deleted while you sort. The last screen shows what will go, lets
 * you rescue any of it, and only then asks for the delete.
 *
 * Responsive contract:
 *   >=1024px  stage beside the decisions panel
 *   <1024px   stage only, the tally sits in the header
 *
 * Fixture policy: fourteen drawn screenshots, fixed sizes and dates.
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
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {CheckIcon, ClockIcon, RotateCcwIcon, Trash2Icon, Undo2Icon} from 'lucide-react';

// ============= SCREENSHOTS =============

type ShotId = 'boarding' | 'accident' | 'wifi' | 'receipt' | 'recipe' | 'parking' | 'error' | 'shoes' | 'chat' | 'ticket' | 'sleep' | 'song' | 'terminal' | 'poll';

interface Shot {
  id: ShotId;
  title: string;
  taken: string;
  mb: number;
  hint: string;
}

const SHOTS: Shot[] = [
  {id: 'accident', title: 'Lock screen', taken: 'May 30', mb: 3.8, hint: 'Probably an accident'},
  {id: 'wifi', title: 'Studio wifi', taken: 'May 12', mb: 1.2, hint: 'You opened this 4 times'},
  {id: 'boarding', title: 'Boarding pass', taken: 'March 2', mb: 2.6, hint: 'The flight was March 3'},
  {id: 'recipe', title: 'Miso butter noodles', taken: 'April 18', mb: 2.9, hint: 'You opened this 6 times'},
  {id: 'parking', title: 'Parking spot', taken: 'April 9', mb: 1.7, hint: 'You left the garage April 9'},
  {id: 'ticket', title: 'Concert ticket', taken: 'June 1', mb: 2.2, hint: 'The show is July 18'},
  {id: 'error', title: 'Export failed', taken: 'February 21', mb: 1.4, hint: 'Sent to support that day'},
  {id: 'shoes', title: 'Trail shoes', taken: 'January 8', mb: 3.1, hint: 'This listing has ended'},
  {id: 'chat', title: 'Door code from Lena', taken: 'June 14', mb: 1.9, hint: 'The visit is this weekend'},
  {id: 'receipt', title: 'Coffee receipt', taken: 'March 27', mb: 1.6, hint: 'Already in your expenses'},
  {id: 'sleep', title: 'Sleep week', taken: 'April 30', mb: 2.4, hint: 'Not opened since'},
  {id: 'song', title: 'Song to look up', taken: 'May 21', mb: 4.1, hint: 'Already in your library'},
  {id: 'terminal', title: 'Rollback steps', taken: 'June 9', mb: 1.1, hint: 'You opened this yesterday'},
  {id: 'poll', title: 'Dinner poll', taken: 'March 15', mb: 1.8, hint: 'The poll closed March 16'},
];
const BY_ID = new Map(SHOTS.map(shot => [shot.id, shot]));

const line = (x: number, y: number, w: number, h = 8, fill = '#D9DEE5') => <rect key={\`\${x}-\${y}-\${w}\`} x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} />;

/** A QR-like grid from a fixed bit rule. */
const qr = (x: number, y: number, unit: number, fill: string) => {
  let d = '';
  const eye = (cx: number, cy: number) => {
    d += \`M\${x + cx * unit} \${y + cy * unit}h\${7 * unit}v\${7 * unit}h\${-7 * unit}zM\${x + (cx + 1) * unit} \${y + (cy + 1) * unit}v\${5 * unit}h\${5 * unit}v\${-5 * unit}zM\${x + (cx + 2) * unit} \${y + (cy + 2) * unit}h\${3 * unit}v\${3 * unit}h\${-3 * unit}z\`;
  };
  eye(0, 0);
  eye(14, 0);
  eye(0, 14);
  for (let i = 0; i < 441; i++) {
    const cx = i % 21;
    const cy = Math.floor(i / 21);
    if ((cx < 8 && cy < 8) || (cx > 12 && cy < 8) || (cx < 8 && cy > 12)) continue;
    if ((cx * 31 + cy * 17 + cx * cy * 7) % 11 < 5) d += \`M\${x + cx * unit} \${y + cy * unit}h\${unit}v\${unit}h\${-unit}z\`;
  }
  return <path d={d} fill={fill} fillRule="evenodd" />;
};

const SCREENS: Record<ShotId, () => ReactNode> = {
  accident: () => (
    <>
      <defs>
        <linearGradient id="sweep-lock" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#3B2A78" />
          <stop offset="0.55" stopColor="#C2557F" />
          <stop offset="1" stopColor="#FFB27A" />
        </linearGradient>
      </defs>
      <rect width="320" height="480" fill="url(#sweep-lock)" />
      <path d="M0 360c60-70 120-60 170-20s100 30 150-30v170H0z" fill="#5B2458" opacity="0.6" />
      <path d="M0 410c90-40 190-30 320 10v60H0z" fill="#2C1440" opacity="0.8" />
      <text x="160" y="74" textAnchor="middle" fontSize="16" fontWeight="600" fill="#FFFFFF">Saturday, May 30</text>
      <text x="160" y="150" textAnchor="middle" fontSize="84" fontWeight="700" letterSpacing="-4" fill="#FFFFFF">2:47</text>
      <rect x="20" y="380" width="280" height="62" rx="18" fill="#FFFFFF" opacity="0.24" />
      <rect x="34" y="394" width="34" height="34" rx="9" fill="#FFFFFF" />
      <path d="M43 411l6 6 11-12" stroke="#C2557F" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="80" y="408" fontSize="13" fontWeight="700" fill="#FFFFFF">Reminders</text>
      <text x="80" y="426" fontSize="13" fill="#FFFFFF">Water the ferns</text>
    </>
  ),
  wifi: () => (
    <>
      <rect width="320" height="480" fill="#F4E7C9" />
      <path d="M52 78 262 62l14 330-222 14z" fill="#E1CC9B" />
      <path d="M46 72 258 58l14 330-222 14z" fill="#FFFDF5" />
      <rect x="120" y="48" width="72" height="26" rx="3" fill="#E9A23B" opacity="0.75" transform="rotate(-4 156 61)" />
      <g transform="rotate(-3.800 160 230)" fill="#24201A">
        <g fill="none" stroke="#D3522F" strokeWidth="9" strokeLinecap="round">
          <path d="M120 134c22-22 56-22 78 0M134 152c14-13 36-13 50 0" />
        </g>
        <circle cx="159" cy="168" r="6" fill="#D3522F" />
        <text x="159" y="218" textAnchor="middle" fontSize="17" fill="#7A6F5B">Network</text>
        <text x="159" y="246" textAnchor="middle" fontSize="25" fontWeight="700">Kiln Studio</text>
        <text x="159" y="296" textAnchor="middle" fontSize="17" fill="#7A6F5B">Password</text>
        <text x="159" y="328" textAnchor="middle" fontSize="27" fontWeight="700" letterSpacing="0.500">wet-clay-42</text>
      </g>
    </>
  ),
  boarding: () => (
    <>
      <rect width="320" height="480" fill="#103A6B" />
      <circle cx="270" cy="50" r="130" fill="#1B4F8C" />
      <rect x="20" y="56" width="280" height="370" rx="22" fill="#FFFFFF" />
      <text x="40" y="92" fontSize="15" fontWeight="700" fill="#103A6B">Meridian Air</text>
      <text x="280" y="92" textAnchor="end" fontSize="15" fontWeight="600" fill="#5A6B80">MA 218</text>
      <text x="40" y="152" fontSize="44" fontWeight="700" letterSpacing="-1.500" fill="#0E1B2C">SFO</text>
      <text x="280" y="152" textAnchor="end" fontSize="44" fontWeight="700" letterSpacing="-1.500" fill="#0E1B2C">VIE</text>
      <path d="M142 138h40M176 130l10 8-10 8" stroke="#E2574C" strokeWidth="3.500" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="40" y="174" fontSize="13" fill="#5A6B80">San Francisco</text>
      <text x="280" y="174" textAnchor="end" fontSize="13" fill="#5A6B80">Vienna</text>
      {[['Gate', 'A14', 40], ['Seat', '22F', 130], ['Boards', '5:35 PM', 212]].map(([label, value, x]) => (
        <g key={label}>
          <text x={x} y="212" fontSize="12" fill="#5A6B80">{label}</text>
          <text x={x} y="232" fontSize="17" fontWeight="700" fill="#0E1B2C">{value}</text>
        </g>
      ))}
      <path d="M36 256h248" stroke="#C4CEDA" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
      <circle cx="20" cy="256" r="10" fill="#103A6B" />
      <circle cx="300" cy="256" r="10" fill="#1B4F8C" />
      {qr(97, 278, 6, '#0E1B2C')}
    </>
  ),
  recipe: () => (
    <>
      <rect width="320" height="480" fill="#FFF8EE" />
      <rect width="320" height="178" fill="#E98A3A" />
      <ellipse cx="160" cy="132" rx="112" ry="20" fill="#B9601B" opacity="0.5" />
      <path d="M52 84h216c0 52-40 72-108 72S52 136 52 84z" fill="#274B5F" />
      <ellipse cx="160" cy="84" rx="108" ry="26" fill="#FFE9BE" />
      <g fill="none" stroke="#F1B95A" strokeWidth="6" strokeLinecap="round">
        <path d="M84 82c20-16 44 14 66 0s40 12 80-4M96 94c26-10 46 10 70-2s34 6 54-4" />
      </g>
      <path d="M168 60l22 14-24 10z" fill="#5E8B3D" />
      <circle cx="122" cy="76" r="9" fill="#FFFFFF" />
      <circle cx="122" cy="76" r="4.500" fill="#F39A2D" />
      <path d="M236 14 176 84M256 22l-66 66" stroke="#7A3D14" strokeWidth="5" strokeLinecap="round" />
      <text x="24" y="218" fontSize="23" fontWeight="700" letterSpacing="-0.500" fill="#2B1C10">Miso butter noodles</text>
      <text x="24" y="240" fontSize="14" fill="#84705C">Serves 2, 15 minutes</text>
      {['200 g fresh noodles', '2 tbsp white miso', '3 tbsp butter', '1 egg yolk each', 'Lots of black pepper', 'Spring onion'].map((item, i) => (
        <g key={item}>
          <rect x="24" y={262 + i * 34} width="18" height="18" rx="5" fill={i < 2 ? '#E98A3A' : '#FFFFFF'} stroke="#E98A3A" strokeWidth="2" />
          {i < 2 && <path d={\`M28.500 \${271 + i * 34}l3.500 3.500 6-7\`} stroke="#FFFFFF" strokeWidth="2.600" fill="none" strokeLinecap="round" />}
          <text x="54" y={276 + i * 34} fontSize="15" fill="#2B1C10">{item}</text>
        </g>
      ))}
    </>
  ),
  parking: () => (
    <>
      <rect width="320" height="480" fill="#33383F" />
      <path d="M0 0h320v96H0z" fill="#23272C" />
      <path d="M20 40h96M150 40h150" stroke="#FFE9A8" strokeWidth="8" strokeLinecap="round" />
      <path d="M0 330h320v150H0z" fill="#4A5059" />
      <path d="M40 480 88 330M280 480l-48-150M160 480V330" stroke="#F4D35E" strokeWidth="7" />
      <rect x="92" y="110" width="136" height="236" fill="#F2B632" />
      <path d="M92 110h136v14H92zM92 332h136v14H92z" fill="#D69A1D" />
      <text x="160" y="224" textAnchor="middle" fontSize="92" fontWeight="800" letterSpacing="-4" fill="#23272C">P3</text>
      <text x="160" y="268" textAnchor="middle" fontSize="26" fontWeight="700" fill="#23272C">Row F, 118</text>
      <path d="M160 288v30M148 308l12 12 12-12" stroke="#23272C" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  ticket: () => (
    <>
      <rect width="320" height="480" fill="#17112B" />
      <rect x="20" y="36" width="280" height="408" rx="22" fill="#FF5A3C" />
      <circle cx="160" cy="158" r="92" fill="#FFC64A" />
      <path d="M160 66a92 92 0 0 1 0 184z" fill="#F1365F" />
      <circle cx="160" cy="158" r="34" fill="#17112B" />
      <path d="M96 158a64 64 0 0 1 64-64M224 158a64 64 0 0 1-64 64" fill="none" stroke="#17112B" strokeWidth="5" />
      <text x="40" y="292" fontSize="30" fontWeight="800" letterSpacing="-1" fill="#17112B">The Low Tides</text>
      <text x="40" y="318" fontSize="15" fontWeight="600" fill="#17112B">July 18, doors at 7 PM</text>
      <text x="40" y="338" fontSize="15" fontWeight="600" fill="#17112B">Foundry Hall, floor</text>
      <rect x="36" y="358" width="248" height="68" rx="12" fill="#FFFFFF" />
      {Array.from({length: 46}, (_, i) => (
        <rect key={i} x={50 + i * 4.8} y="370" width={1.4 + ((i * 5) % 4) * 0.8} height="44" fill="#17112B" />
      ))}
    </>
  ),
  error: () => (
    <>
      <rect width="320" height="480" fill="#DCE4EE" />
      {line(24, 40, 120, 14, '#BCC8D8')}
      {[0, 1, 2, 3, 4, 5].map(i => (
        <g key={i} opacity="0.7">
          <rect x="24" y={76 + i * 62} width="272" height="50" rx="12" fill="#F2F5F9" />
          {line(76, 92 + i * 62, 120, 8, '#C7D1DE')}
          <circle cx="50" cy={101 + i * 62} r="13" fill="#C7D1DE" />
        </g>
      ))}
      <rect width="320" height="480" fill="#1B2430" opacity="0.4" />
      <rect x="28" y="134" width="264" height="206" rx="24" fill="#FFFFFF" />
      <circle cx="160" cy="180" r="23" fill="#FCE1DE" />
      <path d="M160 169v13M160 190v.5" stroke="#D53A2C" strokeWidth="5" strokeLinecap="round" />
      <text x="160" y="232" textAnchor="middle" fontSize="19" fontWeight="700" fill="#111827">Export failed</text>
      <text x="160" y="256" textAnchor="middle" fontSize="14" fill="#5B6676">Error 5012 while saving page 14</text>
      <rect x="48" y="280" width="224" height="42" rx="21" fill="#1F2937" />
      <text x="160" y="306" textAnchor="middle" fontSize="15" fontWeight="600" fill="#FFFFFF">Try again</text>
    </>
  ),
  shoes: () => (
    <>
      <rect width="320" height="480" fill="#FFFFFF" />
      <rect width="320" height="284" fill="#DDEBE3" />
      <ellipse cx="164" cy="222" rx="120" ry="12" fill="#A9C4B5" />
      <path d="M44 198c-2-34 4-70 16-86 14 12 34 10 44-4 28 40 70 56 118 62 34 4 54 14 56 34z" fill="#EE6B3B" />
      <path d="M60 112c14 12 34 10 44-4l22 26-62 24c-8-14-8-32-4-46z" fill="#274B45" />
      <path d="M124 134l-20 14M142 148l-18 16M162 160l-16 16" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
      <path d="M40 196h240c0 18-8 24-22 24H62c-14 0-22-6-22-24z" fill="#FFF6DD" />
      <path d="M56 220v8M84 220v8M112 220v8M140 220v8M168 220v8M196 220v8M224 220v8M250 220v8" stroke="#274B45" strokeWidth="9" />
      <text x="24" y="322" fontSize="21" fontWeight="700" fill="#14231E">Ridgeline trail shoe</text>
      <text x="24" y="346" fontSize="14" fill="#62736B">Size 9, worn twice</text>
      <text x="24" y="390" fontSize="28" fontWeight="700" fill="#14231E">$48</text>
      <text x="84" y="389" fontSize="16" fill="#8A978F" textDecoration="line-through">$140</text>
      <rect x="24" y="412" width="272" height="44" rx="22" fill="#D5DBD8" />
      <text x="160" y="439" textAnchor="middle" fontSize="15" fontWeight="600" fill="#62736B">Sold</text>
    </>
  ),
  chat: () => (
    <>
      <rect width="320" height="480" fill="#F7F8FA" />
      <rect width="320" height="64" fill="#FFFFFF" />
      <circle cx="40" cy="36" r="16" fill="#8E6BD8" />
      <text x="40" y="41.500" textAnchor="middle" fontSize="14" fontWeight="700" fill="#FFFFFF">L</text>
      <text x="66" y="41.500" fontSize="16" fontWeight="700" fill="#14171C">Lena</text>
      <g fontSize="15">
        <rect x="16" y="86" width="216" height="62" rx="20" fill="#E6E9EE" />
        <text x="32" y="112" fill="#14171C">So glad you are coming!</text>
        <text x="32" y="133" fill="#14171C">I will be at the market.</text>
        <rect x="128" y="162" width="176" height="42" rx="20" fill="#2F6BF2" />
        <text x="146" y="188" fill="#FFFFFF">How do I get in?</text>
        <rect x="16" y="218" width="242" height="126" rx="20" fill="#E6E9EE" />
        <text x="32" y="246" fill="#14171C">Blue door, not the big one.</text>
        <text x="32" y="290" fontSize="32" fontWeight="700" letterSpacing="2" fill="#14171C">4471 #</text>
        <text x="32" y="324" fill="#14171C">Then up to the third floor.</text>
        <rect x="150" y="358" width="154" height="42" rx="20" fill="#2F6BF2" />
        <text x="168" y="384" fill="#FFFFFF">You are the best</text>
      </g>
      <rect x="16" y="424" width="288" height="40" rx="20" fill="#FFFFFF" stroke="#D8DDE4" strokeWidth="1.500" />
      <text x="34" y="449" fontSize="14" fill="#6B7480">Message</text>
    </>
  ),
  receipt: () => (
    <>
      <rect width="320" height="480" fill="#7A5236" />
      <path d="M0 120h320M0 260h320M0 400h320" stroke="#5F3D27" strokeWidth="4" />
      <path d="M62 30h196v400l-14-10-14 10-14-10-14 10-14-10-14 10-14-10-14 10-14-10-14 10-14-10-14 10-14-10-14 10z" fill="#FFFDF8" />
      <g fontFamily="var(--font-family-code)" fontSize="13" fill="#2B211A">
        <text x="160" y="72" textAnchor="middle" fontSize="19" fontWeight="700">Cinder &amp; Rye</text>
        <text x="160" y="92" textAnchor="middle" fill="#7D6C5E">March 27, 8:52 AM</text>
        {[['Cortado', '4.50'], ['Oat flat white', '5.25'], ['Rye toast', '6.00'], ['Cardamom bun', '4.75']].map(([item, price], i) => (
          <g key={item}>
            <text x="80" y={136 + i * 27}>{item}</text>
            <text x="240" y={136 + i * 27} textAnchor="end">{price}</text>
          </g>
        ))}
        <path d="M80 238h160" stroke="#2B211A" strokeWidth="1.500" strokeDasharray="4 4" />
        <text x="80" y="266">Tip</text>
        <text x="240" y="266" textAnchor="end">4.00</text>
        <text x="80" y="298" fontSize="19" fontWeight="700">Total</text>
        <text x="240" y="298" fontSize="19" fontWeight="700" textAnchor="end">24.50</text>
      </g>
      {Array.from({length: 30}, (_, i) => (
        <rect key={i} x={86 + i * 5} y="330" width={1.4 + ((i * 7) % 4) * 0.8} height="44" fill="#2B211A" />
      ))}
    </>
  ),
  sleep: () => (
    <>
      <rect width="320" height="480" fill="#0F1330" />
      <text x="24" y="58" fontSize="15" fontWeight="600" fill="#A9B0E0">April 24 to 30</text>
      <text x="24" y="112" fontSize="46" fontWeight="700" letterSpacing="-2" fill="#FFFFFF">6 h 48 m</text>
      <text x="24" y="136" fontSize="15" fill="#A9B0E0">Average time asleep</text>
      {[150, 190, 128, 206, 172, 224, 196].map((h, i) => (
        <g key={i}>
          <rect x={26 + i * 39} y={410 - h} width="26" height={h} rx="13" fill="#6F7BFF" />
          <rect x={26 + i * 39} y={410 - h * 0.44} width="26" height={h * 0.44} rx="13" fill="#B9F0E6" />
          <text x={39 + i * 39} y="436" textAnchor="middle" fontSize="13" fontWeight="600" fill="#A9B0E0">{'FSSMTWT'[i]}</text>
        </g>
      ))}
      <path d="M22 212h276" stroke="#FFFFFF" strokeWidth="1.500" strokeDasharray="3 6" opacity="0.6" />
    </>
  ),
  song: () => (
    <>
      <rect width="320" height="480" fill="#1D4038" />
      <rect x="36" y="44" width="248" height="248" rx="18" fill="#F3C969" />
      <clipPath id="sweep-cover">
        <rect x="36" y="44" width="248" height="248" rx="18" />
      </clipPath>
      <g clipPath="url(#sweep-cover)">
        <circle cx="206" cy="128" r="60" fill="#E9563A" />
        <path d="M36 230c50-50 90-30 130 0s80 20 118-20v90H36z" fill="#1D6B5C" />
        <path d="M36 262c60-30 120-20 248 10v30H36z" fill="#123B33" />
        <path d="M112 246v-92M112 154c-30-6-40 10-46 24M112 154c30-8 42 8 48 22M112 154c-8-22-26-28-44-22M112 154c10-20 26-26 44-18" stroke="#123B33" strokeWidth="8" fill="none" strokeLinecap="round" />
      </g>
      <text x="36" y="334" fontSize="23" fontWeight="700" letterSpacing="-0.500" fill="#FFFFFF">Slow Orchard</text>
      <text x="36" y="358" fontSize="16" fill="#A9CFC4">Marguerite Vale</text>
      {line(36, 382, 248, 5, '#3C6A5F')}
      {line(36, 382, 104, 5, '#FFFFFF')}
      <circle cx="140" cy="384.500" r="7" fill="#FFFFFF" />
      <circle cx="160" cy="430" r="25" fill="#FFFFFF" />
      <path d="M152 419v22M168 419v22" stroke="#1D4038" strokeWidth="6" strokeLinecap="round" />
      <path d="M100 430l18-11v22zM220 430l-18-11v22z" fill="#FFFFFF" />
    </>
  ),
  terminal: () => (
    <>
      <rect width="320" height="480" fill="#0E1116" />
      <rect width="320" height="42" fill="#1B2028" />
      <g>
        <circle cx="24" cy="21" r="6" fill="#FF6159" />
        <circle cx="44" cy="21" r="6" fill="#FFBD2E" />
        <circle cx="64" cy="21" r="6" fill="#28C941" />
      </g>
      <g fontFamily="var(--font-family-code)" fontSize="13.500">
        {[
          ['# If the deploy goes bad', '#7D8896'],
          ['$ ship status web', '#E6EDF3'],
          ['  live     r4182', '#F2CC60'],
          ['  previous r4179', '#7EE787'],
          ['', ''],
          ['# 1. Stop the rollout', '#7D8896'],
          ['$ ship hold web', '#E6EDF3'],
          ['', ''],
          ['# 2. Go back', '#7D8896'],
          ['$ ship to web r4179', '#E6EDF3'],
          ['  rolling back 64/64', '#7EE787'],
          ['  done in 41s', '#7EE787'],
          ['', ''],
          ['# 3. Tell the channel', '#7D8896'],
          ['$ ship say "rolled back"', '#E6EDF3'],
        ].map(([text, fill], i) => (
          <text key={i} x="20" y={76 + i * 25} fill={fill} xmlSpace="preserve">{text}</text>
        ))}
      </g>
      <rect x="20" y="438" width="9" height="18" fill="#E6EDF3" />
    </>
  ),
  poll: () => (
    <>
      <rect width="320" height="480" fill="#FBE4E4" />
      <text x="24" y="74" fontSize="28" fontWeight="700" letterSpacing="-0.800" fill="#3B1220">Where for Ana&apos;s</text>
      <text x="24" y="106" fontSize="28" fontWeight="700" letterSpacing="-0.800" fill="#3B1220">birthday?</text>
      {[['Mott Noodles', 0.82, '9'], ['Pier 9 Oysters', 0.45, '5'], ['Tacos in the park', 0.64, '7'], ['Cook at home', 0.18, '2']].map(([name, share, count], i) => (
        <g key={name as string}>
          <rect x="24" y={136 + i * 72} width="272" height="58" rx="16" fill="#FFFFFF" />
          <rect x="24" y={136 + i * 72} width={272 * (share as number)} height="58" rx="16" fill={i === 0 ? '#F07A8F' : '#F8CBD2'} />
          <text x="42" y={171 + i * 72} fontSize="16" fontWeight="600" fill="#3B1220">{name}</text>
          <text x="278" y={171 + i * 72} textAnchor="end" fontSize="16" fontWeight="700" fill="#3B1220">{count}</text>
        </g>
      ))}
      <text x="24" y="448" fontSize="14" fill="#8A4F5E">23 votes, closes March 16</text>
    </>
  ),
};

const Screen = memo(function Screen({id, xstyle}: {id: ShotId; xstyle?: stylex.StyleXStyles}) {
  return (
    <svg viewBox="0 0 320 480" preserveAspectRatio="xMidYMin slice" aria-hidden="true" fontFamily="var(--font-family-body)" {...stylex.props(s.screen, xstyle)}>
      {SCREENS[id]()}
    </svg>
  );
});

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const NARROW = '@media (max-width: 1023px)';

const palette = {
  '--keep': 'light-dark(#0F7A4A, #4FD592)',
  '--keep-on': 'light-dark(#FFFFFF, #03240F)',
  '--keep-soft': 'light-dark(#DDF3E6, #14352A)',
  '--toss': 'light-dark(#CF2E2E, #FF7B72)',
  '--toss-on': 'light-dark(#FFFFFF, #330605)',
  '--toss-soft': 'light-dark(#FCE5E3, #3D1C1B)',
  '--later': 'light-dark(#8A5A00, #F5C451)',
  '--later-on': 'light-dark(#FFFFFF, #2B1B00)',
  '--later-soft': 'light-dark(#FBEFD0, #38290D)',
} as CSSProperties;

const land = stylex.keyframes({
  from: {transform: 'translate3d(var(--from-x), var(--from-y), 0) rotate(var(--from-r))'},
  to: {transform: 'translate3d(0, 0, 0) rotate(0deg)'},
});

const SPRING = 'cubic-bezier(0.2, 1.3, 0.35, 1)';

const s = stylex.create({
  page: {display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
    minHeight: 64,
    boxSizing: 'border-box',
    paddingInline: {default: 24, [NARROW]: 16},
    backgroundColor: {default: 'var(--color-background-surface)', [NARROW]: 'transparent'},
    borderBottomWidth: {default: 1, [NARROW]: 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  mark: {display: 'block', width: 32, height: 32, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '22px', fontWeight: 700, letterSpacing: '-0.01em'},
  secondary: {fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  pips: {display: {default: 'flex', [NARROW]: 'none'}, gap: 4, width: 280},
  pip: {flexGrow: 1, flexBasis: 0, height: 6, borderRadius: 6, backgroundColor: 'var(--color-border-emphasized)', transitionProperty: 'background-color', transitionDuration: '240ms'},
  pipKeep: {backgroundColor: 'var(--keep)'},
  pipToss: {backgroundColor: 'var(--toss)'},

  main: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 340px', [NARROW]: 'minmax(0, 1fr)'}, flexGrow: 1, minHeight: 0},
  stage: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0, minHeight: 0, overflow: 'hidden'},
  glow: {position: 'absolute', insetBlock: 0, width: '46%', pointerEvents: 'none'},
  glowToss: {left: 0, backgroundImage: 'radial-gradient(ellipse at 0% 50%, var(--toss-soft), transparent 70%)'},
  glowKeep: {right: 0, backgroundImage: 'radial-gradient(ellipse at 100% 50%, var(--keep-soft), transparent 70%)'},

  // ---- cards ----
  deck: {position: 'relative', flexGrow: 1, alignSelf: 'stretch', minHeight: 0},
  card: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 28,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    overflow: 'hidden',
    transformOrigin: '50% 60%',
    transitionProperty: 'transform',
    transitionDuration: {default: '420ms', [CALM]: '0ms'},
    transitionTimingFunction: SPRING,
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  cardTop: {cursor: {default: 'grab', ':active': 'grabbing'}, touchAction: 'none'},
  cardHeld: {transitionDuration: '0ms'},
  cardGone: {transitionDuration: {default: '460ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.25, 0.6, 0.4, 1)', pointerEvents: 'none'},
  cardLand: {animationName: land, animationDuration: {default: '460ms', [CALM]: '1ms'}, animationTimingFunction: 'cubic-bezier(0.2, 1.05, 0.35, 1)'},
  screenWrap: {position: 'relative', flexGrow: 1, minHeight: 0},
  screen: {display: 'block', width: '100%', height: '100%'},
  veil: {position: 'absolute', inset: 0, backgroundColor: 'var(--color-background-surface)', pointerEvents: 'none', transitionProperty: 'opacity', transitionDuration: '300ms'},
  foot: {display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, minHeight: 76, boxSizing: 'border-box', paddingInline: 20, paddingBlock: 12},
  cardTitle: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.125rem', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  hint: {display: 'block', fontSize: '0.9375rem', lineHeight: '22px', color: 'var(--color-text-secondary)'},
  sizeText: {flexShrink: 0, textAlign: 'end', fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  stamp: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    width: 88,
    height: 88,
    marginTop: -44,
    top: '42%',
    borderRadius: 'var(--radius-full)',
    boxShadow: 'var(--shadow-high)',
    pointerEvents: 'none',
  },
  stampKeep: {left: 24, backgroundColor: 'var(--keep)', color: 'var(--keep-on)'},
  stampToss: {right: 24, backgroundColor: 'var(--toss)', color: 'var(--toss-on)'},
  stampLater: {left: '50%', top: 'auto', bottom: 24, marginInlineStart: -44, backgroundColor: 'var(--later)', color: 'var(--later-on)'},

  // ---- verdict buttons ----
  actions: {display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 20, flexShrink: 0, paddingTop: 4, paddingBottom: {default: 20, [NARROW]: 16}, zIndex: 2},
  action: {display: 'grid', justifyItems: 'center', gap: 6, width: 84, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: '0.875rem', lineHeight: '20px', fontWeight: 600, cursor: 'pointer', outline: 'none'},
  actionDisc: {
    display: 'grid',
    placeItems: 'center',
    width: 60,
    height: 60,
    borderRadius: 'var(--radius-full)',
    transitionProperty: 'transform, background-color, color',
    transitionDuration: {default: '180ms', [CALM]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.5, 1)',
    transform: {default: 'scale(1)', [HOVER]: {default: 'scale(1)', ':hover': 'scale(1.06)'}, ':active': 'scale(0.94)'},
  },
  discToss: {backgroundColor: 'var(--toss-soft)', color: 'var(--toss)'},
  discTossOn: {backgroundColor: 'var(--toss)', color: 'var(--toss-on)', transform: 'scale(1.14)'},
  discLater: {backgroundColor: 'var(--later-soft)', color: 'var(--later)'},
  discLaterOn: {backgroundColor: 'var(--later)', color: 'var(--later-on)', transform: 'scale(1.14)'},
  discKeep: {backgroundColor: 'var(--keep-soft)', color: 'var(--keep)'},
  discKeepOn: {backgroundColor: 'var(--keep)', color: 'var(--keep-on)', transform: 'scale(1.14)'},
  actionFocus: {borderRadius: 16, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 4},
  actionLabel: {display: 'inline-flex', alignItems: 'center', gap: 6},
  keyHint: {display: {default: 'inline-flex', [NARROW]: 'none'}},

  // ---- decisions panel ----
  panel: {display: {default: 'flex', [NARROW]: 'none'}, flexDirection: 'column', minHeight: 0, backgroundColor: 'var(--color-background-surface)', borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  panelTop: {padding: 24, paddingBottom: 20},
  panelLabel: {margin: 0, fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600},
  figure: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '2.625rem', lineHeight: '48px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  unit: {fontSize: '1.25rem', letterSpacing: '-0.01em', marginInlineStart: 4},
  history: {listStyle: 'none', margin: 0, padding: 0, flexGrow: 1, minHeight: 0, overflowY: 'auto', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingBlock: 8, paddingInline: 12},
  entry: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 68, paddingInline: 12},
  thumb: {display: 'block', width: 40, height: 52, borderRadius: 8, overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)'},
  entryName: {fontSize: '0.9375rem', lineHeight: '20px', fontWeight: 600},
  flip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    fontFamily: 'inherit',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    filter: {default: 'none', [HOVER]: {default: 'none', ':hover': 'brightness(0.96)'}},
  },
  flipKeep: {backgroundColor: 'var(--keep-soft)', color: 'var(--keep)'},
  flipToss: {backgroundColor: 'var(--toss-soft)', color: 'var(--toss)'},
  panelEmpty: {padding: 24, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},

  // ---- review ----
  review: {alignSelf: 'stretch', flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  reviewInner: {maxWidth: 720, marginInline: 'auto', paddingInline: 20, paddingTop: {default: 48, [NARROW]: 16}, paddingBottom: 40},
  reviewTitle: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2.25rem', [NARROW]: '1.75rem'}, lineHeight: {default: '42px', [NARROW]: '34px'}, fontWeight: 700, letterSpacing: '-0.03em', textWrap: 'balance'},
  reviewSub: {margin: 0, marginTop: 8, marginBottom: 20, fontSize: '1rem', lineHeight: '24px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  reviewActions: {display: 'flex', flexWrap: 'wrap', gap: 8},
  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(auto-fill, minmax(124px, 1fr))', [NARROW]: 'repeat(3, minmax(0, 1fr))'}, gap: 12, marginTop: 28},
  pick: {position: 'relative', display: 'block', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 16, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 3},
  pickShot: {position: 'relative', aspectRatio: '3 / 4', borderRadius: 16, overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)', transitionProperty: 'opacity, transform', transitionDuration: {default: '200ms', [CALM]: '0ms'}},
  pickKept: {opacity: 0.4, transform: 'scale(0.94)'},
  pickBadge: {position: 'absolute', top: 8, insetInlineEnd: 8, display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: 'var(--radius-full)', boxShadow: 'var(--shadow-med)'},
  badgeToss: {backgroundColor: 'var(--toss)', color: 'var(--toss-on)'},
  badgeKeep: {backgroundColor: 'var(--keep)', color: 'var(--keep-on)'},
  pickName: {display: 'block', marginTop: 8, fontSize: '0.875rem', lineHeight: '20px', fontWeight: 600},
  srOnly: {position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap'},
});

function SweepMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="32" height="32" rx="9" fill="#FFC53D" />
      <rect x="7" y="9" width="11" height="16" rx="3" fill="#8A5A00" transform="rotate(-14 12 17)" />
      <rect x="13" y="7" width="11" height="16" rx="3" fill="#1E1604" transform="rotate(12 18 15)" />
    </svg>
  );
}

// ============= PAGE =============

type Verdict = 'keep' | 'toss';
type Throw = Verdict | 'later';
interface Decision {
  id: ShotId;
  verdict: Verdict;
}
interface Pull {
  x: number;
  y: number;
  r: number;
}

const REACH = 110;
const START_DECIDED: Decision[] = [
  {id: 'receipt', verdict: 'toss'},
  {id: 'song', verdict: 'toss'},
  {id: 'wifi', verdict: 'keep'},
  {id: 'accident', verdict: 'toss'},
];
const START_QUEUE = SHOTS.map(shot => shot.id).filter(id => !START_DECIDED.some(item => item.id === id));
const megabytes = (list: Decision[]) => list.filter(item => item.verdict === 'toss').reduce((sum, item) => sum + BY_ID.get(item.id)!.mb, 0);

export default function SwipeTriageStack() {
  const isNarrow = useMediaQuery('(max-width: 1023px)');
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [queue, setQueue] = useState<ShotId[]>(START_QUEUE);
  const [decided, setDecided] = useState<Decision[]>(START_DECIDED);
  /** Undo steps: a verdict can be taken back, and so can a "later". */
  const [steps, setSteps] = useState<Array<{id: ShotId; how: Throw}>>(() => START_DECIDED.map(item => ({id: item.id, how: item.verdict})));
  const [pull, setPull] = useState<Pull | null>(null);
  const [gone, setGone] = useState<Array<{key: number; id: ShotId; how: Throw; from: Pull; isOut: boolean}>>([]);
  const [landing, setLanding] = useState<{id: ShotId; how: Throw} | null>(null);
  const [freed, setFreed] = useState<{count: number; mb: number} | null>(null);
  const [message, setMessage] = useState('');
  const [box, setBox] = useState({w: 0, h: 0});
  const deckRef = useRef<HTMLDivElement>(null);
  const goneKey = useRef(0);

  const isDone = queue.length === 0;
  const tossed = decided.filter(item => item.verdict === 'toss');
  const kept = decided.length - tossed.length;
  const freeing = megabytes(decided);

  useLayoutEffect(() => {
    const deck = deckRef.current;
    if (!deck) return undefined;
    const read = () => setBox({w: deck.clientWidth, h: deck.clientHeight});
    read();
    const observer = new ResizeObserver(read);
    observer.observe(deck);
    return () => observer.disconnect();
  }, [isDone]);

  const cardH = Math.min(box.h - (isNarrow ? 44 : 72), 660);
  const cardW = Math.min(box.w - 40, Math.round((cardH - 76) * 0.667));

  // ---- decisions ----
  const decide = useCallback(
    (how: Throw, from: Pull = {x: 0, y: 0, r: 0}) => {
      const id = queue[0];
      if (!id) return;
      const key = (goneKey.current += 1);
      setPull(null);
      setLanding(null);
      setGone(list => [...list, {key, id, how, from, isOut: false}]);
      requestAnimationFrame(() => requestAnimationFrame(() => setGone(list => list.map(item => (item.key === key ? {...item, isOut: true} : item)))));
      window.setTimeout(() => setGone(list => list.filter(item => item.key !== key)), 520);
      setQueue(list => (how === 'later' ? [...list.slice(1), id] : list.slice(1)));
      if (how !== 'later') setDecided(list => [{id, verdict: how}, ...list]);
      setSteps(list => [{id, how}, ...list]);
      const shot = BY_ID.get(id)!;
      setMessage(how === 'keep' ? \`Kept \${shot.title}.\` : how === 'toss' ? \`\${shot.title} will be deleted.\` : \`\${shot.title} moved to the end.\`);
    },
    [queue],
  );
  const undo = useCallback(() => {
    const step = steps[0];
    if (!step) return;
    setSteps(list => list.slice(1));
    setDecided(list => list.filter(item => item.id !== step.id));
    setQueue(list => [step.id, ...list.filter(id => id !== step.id)]);
    setGone([]);
    setLanding(step);
    setFreed(null);
    setMessage(\`\${BY_ID.get(step.id)!.title} is back on top.\`);
  }, [steps]);
  const flip = (id: ShotId) =>
    setDecided(list => list.map(item => (item.id === id ? {...item, verdict: item.verdict === 'keep' ? 'toss' : 'keep'} : item)));
  const restart = () => {
    setQueue(SHOTS.map(shot => shot.id));
    setDecided([]);
    setSteps([]);
    setFreed(null);
    setLanding(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea') || e.repeat) return;
      if (e.key === 'ArrowLeft') decide('toss');
      else if (e.key === 'ArrowRight') decide('keep');
      else if (e.key === 'ArrowUp') decide('later');
      else if (e.key.toLowerCase() === 'z' && freed === null) undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [decide, undo, freed]);

  // ---- the hand ----
  const hand = useRef<{x: number; y: number; lean: number; lastX: number; lastY: number; t: number; vx: number; vy: number} | null>(null);
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const grip = (e.clientY - rect.top) / rect.height;
    hand.current = {x: e.clientX, y: e.clientY, lean: grip < 0.62 ? 1 : -0.8, lastX: e.clientX, lastY: e.clientY, t: e.timeStamp, vx: 0, vy: 0};
    setLanding(null);
    setPull({x: 0, y: 0, r: 0});
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hand.current;
    if (!h) return;
    const dt = Math.max(1, e.timeStamp - h.t);
    h.vx = h.vx * 0.5 + ((e.clientX - h.lastX) / dt) * 0.5;
    h.vy = h.vy * 0.5 + ((e.clientY - h.lastY) / dt) * 0.5;
    h.lastX = e.clientX;
    h.lastY = e.clientY;
    h.t = e.timeStamp;
    const x = e.clientX - h.x;
    const y = e.clientY - h.y;
    setPull({x, y: y > 0 ? y * 0.4 : y, r: (x / 22) * h.lean});
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hand.current;
    hand.current = null;
    if (!h || !pull) return;
    const isFresh = e.timeStamp - h.t < 80 && e.type !== 'pointercancel';
    const x = pull.x + (isFresh ? h.vx * 160 : 0);
    const y = pull.y + (isFresh ? h.vy * 160 : 0);
    if (e.type !== 'pointercancel' && Math.abs(x) > REACH && Math.abs(x) >= Math.abs(y)) decide(x > 0 ? 'keep' : 'toss', pull);
    else if (e.type !== 'pointercancel' && y < -REACH) decide('later', pull);
    else setPull(null);
  };

  const isUp = pull !== null && -pull.y > Math.abs(pull.x);
  const toKeep = pull && !isUp ? Math.min(1, Math.max(0, pull.x / REACH)) : 0;
  const toToss = pull && !isUp ? Math.min(1, Math.max(0, -pull.x / REACH)) : 0;
  const toLater = pull && isUp ? Math.min(1, -pull.y / REACH) : 0;
  const depth = Math.max(toKeep, toToss, toLater);

  const exit = (how: Throw, from: Pull) => {
    if (how === 'later') return \`translate3d(\${from.x}px, \${-box.h - 80}px, 0) rotate(\${from.r}deg)\`;
    const side = how === 'keep' ? 1 : -1;
    return \`translate3d(\${side * (box.w / 2 + cardW)}px, \${from.y * 1.8 + 40}px, 0) rotate(\${side * 24}deg)\`;
  };

  const face = (id: ShotId) => {
    const shot = BY_ID.get(id)!;
    return (
      <div {...stylex.props(s.foot)}>
        <div {...stylex.props(s.grow)}>
          <h2 {...stylex.props(s.cardTitle, s.truncate)}>{shot.title}</h2>
          <span {...stylex.props(s.hint, s.truncate)}>{shot.hint}</span>
        </div>
        <div {...stylex.props(s.sizeText)}>
          {shot.taken}
          <br />
          {shot.mb} MB
        </div>
      </div>
    );
  };
  const frame = {width: cardW, height: cardH, left: (box.w - cardW) / 2, top: Math.max(8, (box.h - cardH - 32) / 2)};

  return (
    <div style={palette} {...stylex.props(s.page)}>
      <header {...stylex.props(s.header)}>
        <SweepMark />
        <div {...stylex.props(s.grow)}>
          <h1 {...stylex.props(s.title)}>{isNarrow ? 'Sweep' : 'Sweep your screenshots'}</h1>
          <div {...stylex.props(s.secondary)}>
            {isDone ? \`All \${SHOTS.length} sorted\` : isNarrow ? \`\${queue.length} left, \${freeing.toFixed(1)} MB to free\` : \`\${queue.length} of \${SHOTS.length} left to sort\`}
          </div>
        </div>
        <div aria-hidden="true" {...stylex.props(s.pips)}>
          {SHOTS.map((shot, i) => {
            const verdict = decided[decided.length - 1 - i]?.verdict;
            return <span key={shot.id} {...stylex.props(s.pip, verdict === 'keep' && s.pipKeep, verdict === 'toss' && s.pipToss)} />;
          })}
        </div>
        <IconButton label="Undo" tooltip="Undo (Z)" variant="ghost" size="lg" isDisabled={steps.length === 0 || freed !== null} icon={<Icon icon={Undo2Icon} size="sm" />} onClick={undo} />
      </header>

      <main {...stylex.props(s.main)}>
        {!isDone && (
          <section aria-label="Screenshot to sort" {...stylex.props(s.stage)}>
            <div aria-hidden="true" style={{opacity: toToss}} {...stylex.props(s.glow, s.glowToss)} />
            <div aria-hidden="true" style={{opacity: toKeep}} {...stylex.props(s.glow, s.glowKeep)} />
            <div ref={deckRef} {...stylex.props(s.deck)}>
              {box.h > 0 &&
                queue
                  .slice(0, 4)
                  .map((id, i) => ({id, i}))
                  .reverse()
                  .map(({id, i}) => {
                    const isTop = i === 0;
                    const back = Math.max(0, i - depth);
                    const isLanding = isTop && landing?.id === id;
                    const from = landing?.how === 'later' ? {x: 0, y: -box.h, r: 0} : {x: (landing?.how === 'keep' ? 1 : -1) * (box.w / 2 + cardW), y: 40, r: landing?.how === 'keep' ? 24 : -24};
                    return (
                      <div
                        key={id}
                        aria-hidden={!isTop}
                        onPointerDown={isTop ? onDown : undefined}
                        onPointerMove={isTop ? onMove : undefined}
                        onPointerUp={isTop ? onUp : undefined}
                        onPointerCancel={isTop ? onUp : undefined}
                        onAnimationEnd={() => setLanding(null)}
                        style={
                          {
                            ...frame,
                            '--from-x': \`\${from.x}px\`,
                            '--from-y': \`\${from.y}px\`,
                            '--from-r': \`\${from.r}deg\`,
                            transform: isTop ? \`translate3d(\${pull?.x ?? 0}px, \${pull?.y ?? 0}px, 0) rotate(\${pull?.r ?? 0}deg)\` : \`translate3d(0, \${back * 14 + back * 0.05 * cardH * 0.4}px, 0) scale(\${1 - back * 0.05})\`,
                            opacity: i === 3 ? depth : 1,
                          } as CSSProperties
                        }
                        {...stylex.props(s.card, isTop && s.cardTop, pull !== null && s.cardHeld, isLanding && !isCalm && s.cardLand)}>
                        <div {...stylex.props(s.screenWrap)}>
                          <Screen id={id} />
                          {!isTop && <div style={{opacity: Math.min(0.6, back * 0.32)}} {...stylex.props(s.veil)} />}
                          {isTop && (
                            <>
                              <div aria-hidden="true" style={{opacity: toKeep, transform: \`scale(\${0.5 + toKeep * 0.5})\`}} {...stylex.props(s.stamp, s.stampKeep)}>
                                <Icon icon={CheckIcon} size="lg" color="inherit" strokeWidth={3} style={{width: 44, height: 44}} />
                              </div>
                              <div aria-hidden="true" style={{opacity: toToss, transform: \`scale(\${0.5 + toToss * 0.5})\`}} {...stylex.props(s.stamp, s.stampToss)}>
                                <Icon icon={Trash2Icon} size="lg" color="inherit" strokeWidth={2.4} style={{width: 40, height: 40}} />
                              </div>
                              <div aria-hidden="true" style={{opacity: toLater, transform: \`scale(\${0.5 + toLater * 0.5})\`}} {...stylex.props(s.stamp, s.stampLater)}>
                                <Icon icon={ClockIcon} size="lg" color="inherit" strokeWidth={2.4} style={{width: 40, height: 40}} />
                              </div>
                            </>
                          )}
                        </div>
                        {face(id)}
                      </div>
                    );
                  })}
              {gone.map(item => (
                <div
                  key={item.key}
                  aria-hidden="true"
                  style={{...frame, transform: item.isOut ? exit(item.how, item.from) : \`translate3d(\${item.from.x}px, \${item.from.y}px, 0) rotate(\${item.from.r}deg)\`}}
                  {...stylex.props(s.card, s.cardGone)}>
                  <div {...stylex.props(s.screenWrap)}>
                    <Screen id={item.id} />
                  </div>
                  {face(item.id)}
                </div>
              ))}
            </div>
            <div {...stylex.props(s.actions)}>
              <button type="button" onClick={() => decide('toss')} {...stylex.props(s.action, s.actionFocus)}>
                <span {...stylex.props(s.actionDisc, s.discToss, toToss === 1 && s.discTossOn)}>
                  <Icon icon={Trash2Icon} size="lg" color="inherit" />
                </span>
                <span {...stylex.props(s.actionLabel)}>
                  Delete <span {...stylex.props(s.keyHint)}><Kbd keys="left" /></span>
                </span>
              </button>
              <button type="button" onClick={() => decide('later')} {...stylex.props(s.action, s.actionFocus)}>
                <span {...stylex.props(s.actionDisc, s.discLater, toLater === 1 && s.discLaterOn)}>
                  <Icon icon={ClockIcon} size="lg" color="inherit" />
                </span>
                <span {...stylex.props(s.actionLabel)}>
                  Later <span {...stylex.props(s.keyHint)}><Kbd keys="up" /></span>
                </span>
              </button>
              <button type="button" onClick={() => decide('keep')} {...stylex.props(s.action, s.actionFocus)}>
                <span {...stylex.props(s.actionDisc, s.discKeep, toKeep === 1 && s.discKeepOn)}>
                  <Icon icon={CheckIcon} size="lg" color="inherit" />
                </span>
                <span {...stylex.props(s.actionLabel)}>
                  Keep <span {...stylex.props(s.keyHint)}><Kbd keys="right" /></span>
                </span>
              </button>
            </div>
          </section>
        )}

        {isDone && (
          <section aria-label="Review" {...stylex.props(s.stage)}>
            <div {...stylex.props(s.review)}>
              <div {...stylex.props(s.reviewInner)}>
                {freed ? (
                  <>
                    <h2 {...stylex.props(s.reviewTitle)}>You freed {freed.mb.toFixed(1)} MB</h2>
                    <p {...stylex.props(s.reviewSub)}>{freed.count} screenshots are in Recently Deleted for 30 days. {SHOTS.length - freed.count} are still in your library.</p>
                    <Button label="Sort them again" variant="secondary" size="lg" icon={<Icon icon={RotateCcwIcon} size="sm" />} onClick={restart} />
                  </>
                ) : (
                  <>
                    <h2 {...stylex.props(s.reviewTitle)}>{tossed.length === 0 ? 'You are keeping everything' : \`\${tossed.length} ready to delete\`}</h2>
                    <p {...stylex.props(s.reviewSub)}>{tossed.length === 0 ? 'Tap a screenshot to delete it instead.' : 'Tap any screenshot to change your mind. Nothing is gone yet.'}</p>
                    <div {...stylex.props(s.reviewActions)}>
                      <Button
                        label={\`Delete \${tossed.length}, free \${freeing.toFixed(1)} MB\`}
                        variant="destructive"
                        size="lg"
                        isDisabled={tossed.length === 0}
                        onClick={() => {
                          setFreed({count: tossed.length, mb: freeing});
                          setSteps([]);
                        }}
                      />
                      <Button label="Start over" variant="ghost" size="lg" onClick={restart} />
                    </div>
                    <div {...stylex.props(s.grid)}>
                      {decided.map(item => {
                        const shot = BY_ID.get(item.id)!;
                        const isKept = item.verdict === 'keep';
                        return (
                          <button key={item.id} type="button" aria-label={isKept ? \`\${shot.title}, keeping. Delete instead\` : \`\${shot.title}, deleting. Keep instead\`} onClick={() => flip(item.id)} {...stylex.props(s.pick)}>
                            <span style={{display: 'block'}} {...stylex.props(s.pickShot, isKept && s.pickKept)}>
                              <Screen id={item.id} />
                            </span>
                            <span {...stylex.props(s.pickBadge, isKept ? s.badgeKeep : s.badgeToss)}>
                              <Icon icon={isKept ? CheckIcon : Trash2Icon} size="xsm" color="inherit" strokeWidth={2.6} />
                            </span>
                            <span {...stylex.props(s.pickName)}>{shot.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        <aside aria-label="Decisions" {...stylex.props(s.panel)}>
          <div {...stylex.props(s.panelTop)}>
            <h2 {...stylex.props(s.panelLabel)}>{freed ? 'Freed' : 'Ready to free'}</h2>
            <p {...stylex.props(s.figure)}>
              {freeing.toFixed(1)}
              <span {...stylex.props(s.unit)}>MB</span>
            </p>
            <div {...stylex.props(s.secondary)}>{tossed.length} to delete, {kept} to keep</div>
          </div>
          {decided.length === 0 ? (
            <div {...stylex.props(s.panelEmpty, s.secondary)}>Your decisions will show up here. You can change any of them.</div>
          ) : (
            <ul {...stylex.props(s.history)}>
              {decided.map(item => {
                const shot = BY_ID.get(item.id)!;
                const isKept = item.verdict === 'keep';
                return (
                  <li key={item.id} {...stylex.props(s.entry)}>
                    <span {...stylex.props(s.thumb)}>
                      <Screen id={item.id} />
                    </span>
                    <div {...stylex.props(s.grow)}>
                      <div {...stylex.props(s.entryName, s.truncate)}>{shot.title}</div>
                      <div {...stylex.props(s.secondary, s.truncate)}>{shot.mb} MB</div>
                    </div>
                    <button type="button" disabled={freed !== null} title={isKept ? 'Delete instead' : 'Keep instead'} aria-label={isKept ? \`Keeping \${shot.title}. Delete instead\` : \`Deleting \${shot.title}. Keep instead\`} onClick={() => flip(item.id)} {...stylex.props(s.flip, isKept ? s.flipKeep : s.flipToss)}>
                      <Icon icon={isKept ? CheckIcon : Trash2Icon} size="xsm" color="inherit" strokeWidth={2.4} />
                      {isKept ? 'Keep' : 'Delete'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </main>
      <div aria-live="polite" {...stylex.props(s.srOnly)}>{message}</div>
    </div>
  );
}
`;export{e as default};