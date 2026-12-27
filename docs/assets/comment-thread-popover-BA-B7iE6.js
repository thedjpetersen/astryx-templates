var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Comment thread popover, shown where it lives: pinned to a design canvas.
 *
 * Frame: 56px file bar, a pannable canvas, and a 296px list of comments. Pins
 * keep their size at every zoom level. The open thread hangs off its pin, flips
 * to the side with room, and stays inside the canvas while either one moves.
 *
 * Interaction contract:
 *   pin                click opens the thread, drag moves it to another spot
 *   C, then click      drops a new pin with an empty composer
 *   @ in a composer    offers teammates; arrows and Enter pick one
 *   resolve            closes the thread, takes the pin off, moves the counts
 *   up / down          steps through the comments in the current list
 *   drag, scroll       pans; Cmd or Ctrl with scroll zooms; Esc steps back
 *
 * Responsive contract:
 *   >=860px   canvas with the list beside it, thread beside its pin
 *   <860px    list moves to a bottom sheet, the thread docks to the bottom
 *             edge, and the canvas pans so its pin stays in view above
 *
 * Color policy: the artboards are somebody's design file, so their colors are
 * literal and stay the same in both schemes. Everything around them is tokens.
 *
 * Fixture policy: fixed people and times, no clock, no network images.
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

import {Avatar} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowUpIcon,
  AtSignIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  EllipsisIcon,
  MessageCircleIcon,
  MessageCirclePlusIcon,
  MinusIcon,
  MousePointer2Icon,
  PlusIcon,
  RotateCcwIcon,
  SmilePlusIcon,
  XIcon,
} from 'lucide-react';

// ============= PEOPLE AND THREADS =============

type PersonId = 'nadia' | 'priya' | 'marcus' | 'sofia' | 'jonah';

interface Person {
  name: string;
  role: string;
  /** Avatar fill and initials. Opaque, because pins sit on top of artwork. */
  fill: string;
  ink: string;
}

const PEOPLE: Record<PersonId, Person> = {
  sofia: {name: 'Sofia Ortiz', role: 'Design lead', fill: 'light-dark(#E4DAFB, #4B3B7C)', ink: 'light-dark(#46218C, #E2D7FF)'},
  marcus: {name: 'Marcus Webb', role: 'Platform lead', fill: 'light-dark(#CDECE7, #1D4F4B)', ink: 'light-dark(#0B4A45, #B5EFE6)'},
  priya: {name: 'Priya Raman', role: 'Program lead', fill: 'light-dark(#FAD7E5, #6A2C48)', ink: 'light-dark(#7A1745, #FFD0E2)'},
  jonah: {name: 'Jonah Fields', role: 'Launch PM', fill: 'light-dark(#FBE3B5, #5C4313)', ink: 'light-dark(#6B4400, #FFE0A3)'},
  nadia: {name: 'Nadia Haas', role: 'Field research', fill: 'light-dark(#D3E5FB, #234A78)', ink: 'light-dark(#0D3E78, #CDE3FF)'},
};
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
const YOU: PersonId = 'nadia';

interface Message {
  id: string;
  who: PersonId;
  at: string;
  text: string;
  reactions: Record<string, PersonId[]>;
}

interface Thread {
  id: string;
  x: number;
  y: number;
  isResolved: boolean;
  isUnread: boolean;
  messages: Message[];
}

const THREADS: Thread[] = [
  {
    id: 't1',
    x: 962,
    y: 300,
    isResolved: false,
    isUnread: false,
    messages: [
      {
        id: 't1a',
        who: 'sofia',
        at: '09:12',
        text: 'Crews in the Bergen pilot thought this was finished at 64%. Could the ring stay open until the last tile is on the device?',
        reactions: {'👀': ['marcus', 'jonah']},
      },
      {
        id: 't1b',
        who: 'marcus',
        at: '09:40',
        text: 'It can. Tiles arrive in three passes, so I can report the slowest one instead of the average.',
        reactions: {'🙌': ['sofia', 'nadia', 'priya']},
      },
      {
        id: 't1c',
        who: 'priya',
        at: '10:05',
        text: '@Nadia Haas can you put this in front of the Oslo crew on Thursday?',
        reactions: {},
      },
    ],
  },
  {
    id: 't2',
    x: 508,
    y: 236,
    isResolved: false,
    isUnread: true,
    messages: [
      {
        id: 't2a',
        who: 'jonah',
        at: '08:51',
        text: 'The handles vanish against the river. Is there a darker outline we could use here?',
        reactions: {},
      },
      {
        id: 't2b',
        who: 'sofia',
        at: '09:03',
        text: 'Yes, adding a white casing around the orange line. @Jonah Fields I will update both frames.',
        reactions: {'👍': ['jonah']},
      },
    ],
  },
  {
    id: 't3',
    x: 204,
    y: 276,
    isResolved: false,
    isUnread: false,
    messages: [
      {
        id: 't3a',
        who: 'nadia',
        at: 'Yesterday',
        text: 'Two of the five crews turned off Hazards by accident. I would pull it out of this list and keep it always on.',
        reactions: {'💯': ['marcus', 'priya', 'sofia']},
      },
    ],
  },
  {
    id: 't4',
    x: 330,
    y: 682,
    isResolved: false,
    isUnread: false,
    messages: [
      {
        id: 't4a',
        who: 'marcus',
        at: 'Yesterday',
        text: 'We only know the number of edits, not how long they take. Please avoid promising a time in this one.',
        reactions: {},
      },
      {
        id: 't4b',
        who: 'sofia',
        at: 'Yesterday',
        text: 'Good call, it now counts edits.',
        reactions: {},
      },
    ],
  },
  {
    id: 't5',
    x: 634,
    y: 470,
    isResolved: true,
    isUnread: false,
    messages: [
      {
        id: 't5a',
        who: 'priya',
        at: 'Monday',
        text: 'Show the size before people tap Download. Some crews pay for data by the megabyte.',
        reactions: {'👍': ['sofia']},
      },
      {id: 't5b', who: 'sofia', at: 'Monday', text: 'Done, it sits next to the area name.', reactions: {}},
    ],
  },
  {
    id: 't6',
    x: 852,
    y: 112,
    isResolved: true,
    isUnread: false,
    messages: [
      {
        id: 't6a',
        who: 'jonah',
        at: 'Monday',
        text: 'Can this title match the one on the tablet?',
        reactions: {},
      },
    ],
  },
];

const EMOJI = ['👍', '🙌', '👀', '💯', '❤️', '😅', '🎉', '🤔'];

// ============= ARTBOARDS (world units) =============

interface Frame {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const FRAMES: Frame[] = [
  {id: 'tablet', name: 'Tablet, choose an area', x: 40, y: 60, w: 680, h: 470},
  {id: 'phone', name: 'Phone, downloading', x: 768, y: 60, w: 232, h: 470},
  {id: 'chips', name: 'Sync states', x: 40, y: 586, w: 960, h: 150},
];
const WORLD = {w: 1040, h: 776};

function frameAt(x: number, y: number) {
  const hit = FRAMES.find(f => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h);
  return hit ? hit.name : 'Canvas';
}

/** A closed, slightly irregular contour around a summit. */
function contour(cx: number, cy: number, r: number, seed: number, squash = 0.72) {
  const steps = 40;
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 1 + 0.1 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 5 + seed * 2.1) + 0.05 * Math.cos(a * 2 - seed);
    const px = cx + Math.cos(a) * r * wobble;
    const py = cy + Math.sin(a) * r * wobble * squash;
    d += \`\${i === 0 ? 'M' : 'L'}\${px.toFixed(1)} \${py.toFixed(1)}\`;
  }
  return \`\${d}z\`;
}

const FONT = 'var(--font-family-body)';

function Terrain() {
  return (
    <g>
      <rect width="500" height="470" fill="#E6EBDD" />
      <path d="M-10 330 C80 300 120 360 210 330 S360 250 510 300 V480 H-10z" fill="#D8E2CB" />
      <g fill="none" stroke="#B9C6A5" strokeWidth="1.2">
        {[24, 46, 70, 96, 124, 154, 186].map(r => <path key={r} d={contour(136, 128, r, 1.4)} />)}
        {[20, 42, 66, 92, 120, 150].map(r => <path key={r} d={contour(398, 356, r, 3.2)} />)}
      </g>
      <path d="M300 -10 C280 60 340 110 318 176 S238 262 262 330 S330 420 306 490" fill="none" stroke="#9CC4D6" strokeWidth="17" strokeLinecap="round" />
      <path d="M300 -10 C280 60 340 110 318 176 S238 262 262 330 S330 420 306 490" fill="none" stroke="#C3DEE8" strokeWidth="5" strokeLinecap="round" />
      <path d="M-10 226 C90 204 150 262 230 246 S400 176 510 208" fill="none" stroke="#FFFFFF" strokeWidth="7" />
      <path d="M-10 226 C90 204 150 262 230 246 S400 176 510 208" fill="none" stroke="#C9C2AE" strokeWidth="1.4" />
      <path d="M230 246 C236 300 180 340 190 480" fill="none" stroke="#FFFFFF" strokeWidth="4.5" />
      <g fill="#6C7A5B" fontFamily={FONT} fontSize="11.5">
        <text x="112" y="131">Ulriken 643</text>
        <text x="372" y="360">Sandvik ridge</text>
      </g>
    </g>
  );
}

function AreaOutline({points}: {points: [number, number][]}) {
  const d = points.map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x} \${y}\`).join('') + 'z';
  return (
    <g strokeLinejoin="round">
      <path d={d} fill="#EA6A1F" fillOpacity="0.13" stroke="#EA6A1F" strokeWidth="2.5" />
      {points.map(([x, y]) => (
        <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r="5.5" fill="#FFFFFF" stroke="#EA6A1F" strokeWidth="2.5" />
      ))}
    </g>
  );
}

const LAYERS = [
  {name: 'Work orders', color: '#EA6A1F', isOn: true},
  {name: 'Utilities', color: '#3B7FA6', isOn: true},
  {name: 'Parcels', color: '#8B7BB5', isOn: false},
  {name: 'Hazards', color: '#C2352B', isOn: true},
  {name: 'Contours', color: '#8FA072', isOn: true},
];

function TabletArt() {
  return (
    <g>
      <rect width="680" height="470" fill="#FFFFFF" />
      <g transform="translate(180 0)">
        <svg width="500" height="470" viewBox="0 0 500 470">
          <Terrain />
          <AreaOutline points={[[212, 92], [382, 118], [418, 252], [300, 330], [176, 268]]} />
        </svg>
      </g>
      <g fontFamily={FONT}>
        <text x="22" y="40" fontSize="18" fontWeight="600" fill="#1C2B26">New area</text>
        <text x="22" y="61" fontSize="12.5" fill="#5F6F69">Drag the corners to fit</text>
        <text x="22" y="106" fontSize="12.5" fontWeight="600" fill="#1C2B26">Layers</text>
        {LAYERS.map((layer, i) => (
          <g key={layer.name} transform={\`translate(22 \${128 + i * 34})\`}>
            <rect y="-11" width="14" height="14" rx="4" fill={layer.color} opacity={layer.isOn ? 1 : 0.35} />
            <text x="24" y="1" fontSize="13" fill={layer.isOn ? '#1C2B26' : '#6B7A74'}>{layer.name}</text>
            <rect x="110" y="-12" width="26" height="16" rx="8" fill={layer.isOn ? '#1F6B4F' : '#CFD8D3'} />
            <circle cx={layer.isOn ? 128 : 118} cy="-4" r="6" fill="#FFFFFF" />
          </g>
        ))}
        <text x="22" y="334" fontSize="12.5" fontWeight="600" fill="#1C2B26">On this tablet</text>
        <rect x="22" y="346" width="136" height="6" rx="3" fill="#E3E9E5" />
        <rect x="22" y="346" width="78" height="6" rx="3" fill="#1F6B4F" />
        <text x="22" y="372" fontSize="12.5" fill="#5F6F69">9.2 of 16 GB used</text>
      </g>
      <path d="M180 0V470" stroke="#DFE5E1" />
      <g transform="translate(206 388)">
        <rect width="448" height="60" rx="14" fill="#FFFFFF" />
        <rect x=".5" y=".5" width="447" height="59" rx="13.5" fill="none" stroke="#D5DDD8" />
        <g fontFamily={FONT}>
          <text x="20" y="27" fontSize="15" fontWeight="600" fill="#1C2B26">Sandvik north</text>
          <text x="20" y="45" fontSize="12.5" fill="#5F6F69">12.4 km², 386 MB</text>
          <rect x="324" y="12" width="110" height="36" rx="10" fill="#1F6B4F" />
          <text x="379" y="35" fontSize="13.5" fontWeight="600" fill="#FFFFFF" textAnchor="middle">Download</text>
        </g>
      </g>
    </g>
  );
}

function PhoneArt() {
  const circumference = 2 * Math.PI * 54;
  return (
    <g>
      <rect width="232" height="470" fill="#17302A" />
      <g opacity="0.28" fill="none" stroke="#6FA08D" strokeWidth="1.1">
        {[70, 96, 124, 154, 188, 224].map(r => <path key={r} d={contour(116, 204, r, 2.2, 1)} />)}
      </g>
      <g fontFamily={FONT} fill="#FFFFFF">
        <text x="20" y="28" fontSize="12.5" fontWeight="600">09:41</text>
        <path d="M200 20h12M200 24h12" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        <text x="20" y="66" fontSize="19" fontWeight="600">Sandvik north</text>
        <text x="20" y="86" fontSize="12.5" fill="#B9D0C7">Keep the app open</text>
      </g>
      <circle cx="116" cy="204" r="54" fill="#17302A" stroke="#2C4D43" strokeWidth="11" />
      <circle
        cx="116"
        cy="204"
        r="54"
        fill="none"
        stroke="#F58B45"
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray={\`\${circumference * 0.64} \${circumference}\`}
        transform="rotate(-90 116 204)"
      />
      <g fontFamily={FONT} fill="#FFFFFF" textAnchor="middle">
        <text x="116" y="212" fontSize="25" fontWeight="600">64%</text>
      </g>
      <g fontFamily={FONT} fontSize="13" fill="#E4EFEA">
        {[
          ['Base map', 'Ready'],
          ['Work orders', 'Ready'],
          ['Photos', '247 of 386 MB'],
        ].map(([label, value], i) => (
          <g key={label} transform={\`translate(20 \${316 + i * 30})\`}>
            <text>{label}</text>
            <text x="192" textAnchor="end" fill="#B9D0C7">{value}</text>
          </g>
        ))}
      </g>
      <rect x="20" y="410" width="192" height="40" rx="12" fill="#2C4D43" />
      <text x="116" y="435" fontFamily={FONT} fontSize="13.5" fontWeight="600" fill="#FFFFFF" textAnchor="middle">Pause</text>
    </g>
  );
}

const CHIPS = [
  {title: 'No signal', note: '14 edits wait on this tablet', tint: '#FBEBDD', ink: '#8A3B0A', kind: 'off'},
  {title: 'Sending', note: '9 of 14 edits sent', tint: '#E1EDF4', ink: '#1F5877', kind: 'sync'},
  {title: 'Up to date', note: 'Everyone has your edits', tint: '#DFF0E6', ink: '#1C6144', kind: 'done'},
] as const;

function ChipsArt() {
  return (
    <g>
      <rect width="960" height="150" fill="#FFFFFF" />
      {CHIPS.map((chip, i) => (
        <g key={chip.title} transform={\`translate(\${28 + i * 306} 38)\`} fontFamily={FONT}>
          <rect width="292" height="74" rx="16" fill={chip.tint} />
          <g transform="translate(37 37)" fill="none" stroke={chip.ink} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            {chip.kind === 'off' && <path d="M-9 -3a13 13 0 0 1 18 0M-4.5 2a6.5 6.5 0 0 1 9 0M0 7v.1M-10 -10 10 10" />}
            {chip.kind === 'sync' && <path d="M0 9V-8M-6 -2 0 -8 6 -2M-9 13H9" />}
            {chip.kind === 'done' && <path d="M-9 0 -3 6 9 -7" />}
          </g>
          <text x="66" y="33" fontSize="15" fontWeight="600" fill={chip.ink}>{chip.title}</text>
          <text x="66" y="53" fontSize="13" fill={chip.ink}>{chip.note}</text>
        </g>
      ))}
    </g>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'scale(0.96) translateY(4px)'},
  to: {opacity: 1, transform: 'none'},
});

const styles = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 56,
    flexShrink: 0,
    paddingInline: 16,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  barTitle: {minWidth: 0, flexGrow: 1, display: 'flex', flexDirection: 'column'},
  fileName: {
    margin: 0,
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  quiet: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  body: {display: 'flex', flexGrow: 1, minHeight: 0},

  // Canvas ------------------------------------------------------------------
  canvas: {
    position: 'relative',
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    touchAction: 'none',
    cursor: 'grab',
    userSelect: 'none',
  },
  canvasPlacing: {cursor: 'crosshair'},
  canvasPanning: {cursor: 'grabbing'},
  world: {position: 'absolute', top: 0, left: 0, transformOrigin: '0 0', overflow: 'visible', pointerEvents: 'none'},
  frameName: {
    position: 'absolute',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  pin: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    padding: 0,
    marginTop: -36,
    borderWidth: 0,
    borderRadius: '18px 18px 18px 4px',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    cursor: 'pointer',
    touchAction: 'none',
    transitionProperty: 'transform, background-color, opacity',
    transitionDuration: {default: '160ms', [CALM]: '0ms'},
    transformOrigin: '0 100%',
    transform: {default: 'none', ':hover': {default: 'none', [HOVER]: 'scale(1.08)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  pinOpen: {backgroundColor: 'var(--color-accent)', zIndex: 2, transform: 'scale(1.08)'},
  pinDone: {opacity: 0.6},
  pinDraft: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', zIndex: 2},
  pinDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 11,
    height: 11,
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-popover)',
  },
  guest: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'flex-start',
    pointerEvents: 'none',
  },
  guestName: {
    marginTop: 14,
    marginLeft: -3,
    paddingInline: 8,
    borderRadius: 8,
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 500,
    color: '#FFFFFF',
    backgroundColor: '#7A4FD0',
  },
  tools: {
    position: 'absolute',
    bottom: 16,
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: 6,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    cursor: 'default',
    zIndex: 3,
  },
  tool: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--color-text-primary)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  toolOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  toolRule: {width: 1, height: 20, marginInline: 4, backgroundColor: 'var(--color-border-emphasized)'},
  zoom: {minWidth: 46, textAlign: 'center', fontSize: 13, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},

  // Thread ------------------------------------------------------------------
  thread: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    width: 336,
    maxHeight: 'calc(100% - 24px)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    outline: '1px solid var(--color-border)',
    cursor: 'default',
    userSelect: 'text',
    touchAction: 'auto',
    zIndex: 4,
    animationName: {default: rise, [CALM]: 'none'},
    animationDuration: '180ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  threadDocked: {
    insetInline: 0,
    bottom: 0,
    width: 'auto',
    maxHeight: '64%',
    borderEndStartRadius: 0,
    borderEndEndRadius: 0,
  },
  threadHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    padding: '8px 8px 4px 16px',
    flexShrink: 0,
  },
  threadPlace: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  messages: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    margin: 0,
    padding: '4px 16px 14px',
    listStyle: 'none',
    overflowY: 'auto',
    minHeight: 0,
  },
  message: {display: 'grid', gridTemplateColumns: '28px 1fr', columnGap: 10},
  byline: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 24},
  bylineEnd: {marginInlineStart: 'auto', marginInlineEnd: -6},
  name: {fontWeight: 600},
  text: {margin: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap'},
  mention: {fontWeight: 500, color: 'var(--brand-text)'},
  mentionYou: {
    fontWeight: 600,
    color: 'var(--brand-text)',
    backgroundColor: 'var(--brand-wash)',
    borderRadius: 4,
    paddingInline: 3,
    marginInlineStart: -3,
  },
  reactions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8},
  reaction: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingInline: 9,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 999,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  reactionMine: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--brand-wash)', color: 'var(--brand-text)'},
  addReaction: {
    display: 'inline-grid',
    placeItems: 'center',
    width: 32,
    height: 26,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  emojiGrid: {display: 'grid', gridTemplateColumns: 'repeat(4, 40px)', gap: 2},
  emoji: {
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    fontSize: 20,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  doneNote: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    margin: '0 12px 12px',
    padding: '6px 6px 6px 12px',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-success-muted)',
    color: 'var(--color-text-success)',
    fontWeight: 500,
  },

  // Composer ----------------------------------------------------------------
  composer: {position: 'relative', flexShrink: 0, padding: '0 12px 12px'},
  composerAlone: {paddingTop: 12},
  field: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 2,
    padding: 5,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-popover)',
  },
  input: {
    flexGrow: 1,
    minWidth: 0,
    minHeight: 28,
    maxHeight: 120,
    padding: '4px 6px',
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    fieldSizing: 'content',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 14, '@media (max-width: 859px)': 16},
    lineHeight: '20px',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  send: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 28,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  sendIdle: {backgroundColor: 'var(--color-overlay-pressed)', color: 'var(--color-text-secondary)', cursor: 'default'},
  people: {
    position: 'absolute',
    bottom: 'calc(100% - 4px)',
    insetInline: 12,
    margin: 0,
    padding: 4,
    listStyle: 'none',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    outline: '1px solid var(--color-border)',
    zIndex: 1,
  },
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 40,
    paddingInline: 8,
    borderRadius: 'var(--radius-inner)',
    cursor: 'pointer',
  },
  personOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  personRole: {marginInlineStart: 'auto'},

  // List --------------------------------------------------------------------
  list: {
    display: 'flex',
    flexDirection: 'column',
    width: 296,
    flexShrink: 0,
    minHeight: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  listWide: {width: '100%', borderInlineStartWidth: 0},
  listHead: {display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 16px 12px'},
  listTitle: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28},
  rows: {margin: 0, padding: '0 8px 16px', listStyle: 'none', overflowY: 'auto', minHeight: 0},
  row: {
    display: 'grid',
    gridTemplateColumns: '28px 1fr',
    columnGap: 10,
    width: '100%',
    padding: '10px 8px',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    textAlign: 'start',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  rowTop: {display: 'flex', alignItems: 'center', gap: 6},
  rowTime: {marginInlineStart: 'auto'},
  excerpt: {
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  unread: {width: 8, height: 8, borderRadius: 999, backgroundColor: 'var(--color-accent)'},
  count: {
    display: 'grid',
    placeItems: 'center',
    minWidth: 20,
    height: 20,
    paddingInline: 6,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
  },
});

const rootVars = {
  '--color-accent': 'light-dark(#C2410C, #FF9254)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A1104)',
  '--brand-text': 'light-dark(#A8380A, #FFB287)',
  '--brand-wash': 'light-dark(rgba(194,65,12,0.10), rgba(255,146,84,0.16))',
  '--canvas': 'light-dark(#E9ECEF, #161719)',
} as CSSProperties;

// ============= MESSAGE PARTS =============

function Face({id, size = 24}: {id: PersonId; size?: 24 | 32}) {
  const {name, fill, ink} = PEOPLE[id];
  const tint = {'--color-neutral': fill, '--color-text-secondary': ink} as CSSProperties;
  return <Avatar name={name} size={size} style={tint} tooltip={false} />;
}

const MENTION = new RegExp(\`(@(?:\${PERSON_IDS.map(id => PEOPLE[id].name).join('|')}))\`, 'g');

function RichText({text}: {text: string}): ReactNode {
  return text.split(MENTION).map((part, i) => {
    if (!part.startsWith('@')) return part;
    const isYou = part.slice(1) === PEOPLE[YOU].name;
    return <span key={i} {...stylex.props(isYou ? styles.mentionYou : styles.mention)}>{part}</span>;
  });
}

function EmojiPicker({onPick}: {onPick: (emoji: string) => void}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      padding={2}
      label="Add a reaction"
      content={
        <div {...stylex.props(styles.emojiGrid)}>
          {EMOJI.map(emoji => (
            <button
              key={emoji}
              type="button"
              aria-label={\`React with \${emoji}\`}
              {...stylex.props(styles.emoji)}
              onClick={() => {
                onPick(emoji);
                setIsOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      }
    >
      <button type="button" aria-label="Add a reaction" {...stylex.props(styles.addReaction)}>
        <Icon icon={SmilePlusIcon} size="sm" color="inherit" />
      </button>
    </Popover>
  );
}

function MessageRow({message, onReact}: {message: Message; onReact: (emoji: string) => void}) {
  const reactions = Object.entries(message.reactions).filter(([, who]) => who.length > 0);
  return (
    <li {...stylex.props(styles.message)}>
      <Face id={message.who} />
      <div>
        <div {...stylex.props(styles.byline)}>
          <span {...stylex.props(styles.name)}>{message.who === YOU ? 'You' : PEOPLE[message.who].name}</span>
          <span {...stylex.props(styles.quiet)}>{message.at}</span>
          <span {...stylex.props(styles.bylineEnd)}><EmojiPicker onPick={onReact} /></span>
        </div>
        <p {...stylex.props(styles.text)}><RichText text={message.text} /></p>
        {reactions.length > 0 && <div {...stylex.props(styles.reactions)}>
          {reactions.map(([emoji, who]) => {
            const isMine = who.includes(YOU);
            const names = who.map(id => (id === YOU ? 'you' : PEOPLE[id].name)).join(', ');
            return (
              <button
                key={emoji}
                type="button"
                title={names}
                aria-pressed={isMine}
                aria-label={\`\${emoji} from \${names}\`}
                {...stylex.props(styles.reaction, isMine && styles.reactionMine)}
                onClick={() => onReact(emoji)}
              >
                <span aria-hidden>{emoji}</span>
                {who.length}
              </button>
            );
          })}
        </div>}
      </div>
    </li>
  );
}

interface ComposerProps {
  placeholder: string;
  sendLabel: string;
  isAlone?: boolean;
  hasAutoFocus?: boolean;
  onSend: (text: string) => void;
}

function Composer({placeholder, sendLabel, isAlone = false, hasAutoFocus = false, onSend}: ComposerProps) {
  const [text, setText] = useState('');
  const [cursor, setCursor] = useState(0);
  const [isMenuHidden, setIsMenuHidden] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);

  const query = /(?:^|\\s)@([A-Za-z]*)$/.exec(text);
  const matches = query && !isMenuHidden
    ? PERSON_IDS.filter(id => id !== YOU && PEOPLE[id].name.toLowerCase().includes(query[1].toLowerCase()))
    : [];
  const active = Math.min(cursor, Math.max(0, matches.length - 1));
  const isReady = text.trim().length > 0;

  useEffect(() => {
    if (hasAutoFocus) input.current?.focus({preventScroll: true});
  }, [hasAutoFocus]);

  const pick = (id: PersonId) => {
    setText(current => current.replace(/@[A-Za-z]*$/, \`@\${PEOPLE[id].name} \`));
    setCursor(0);
    input.current?.focus();
  };

  const send = () => {
    if (!isReady) return;
    onSend(text.trim());
    setText('');
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (matches.length > 0) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setCursor((active + step + matches.length) % matches.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        pick(matches[active]);
        return;
      }
      if (event.key === 'Escape') {
        // Close only the name list. The next Escape reaches the thread.
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
        setIsMenuHidden(true);
        return;
      }
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  return (
    <div {...stylex.props(styles.composer, isAlone && styles.composerAlone)}>
      {matches.length > 0 && (
        <ul role="listbox" aria-label="Teammates" {...stylex.props(styles.people)}>
          {matches.map((id, i) => (
            <li
              key={id}
              role="option"
              aria-selected={i === active}
              {...stylex.props(styles.person, i === active && styles.personOn)}
              onPointerEnter={() => setCursor(i)}
              onPointerDown={event => {
                event.preventDefault();
                pick(id);
              }}
            >
              <Face id={id} />
              {PEOPLE[id].name}
              <span {...stylex.props(styles.quiet, styles.personRole)}>{PEOPLE[id].role}</span>
            </li>
          ))}
        </ul>
      )}
      <div {...stylex.props(styles.field)}>
        <textarea
          ref={input}
          rows={1}
          value={text}
          placeholder={placeholder}
          aria-label={placeholder}
          {...stylex.props(styles.input)}
          onChange={event => {
            setText(event.target.value);
            setIsMenuHidden(false);
          }}
          onKeyDown={onKeyDown}
        />
        <IconButton
          label="Mention someone"
          size="sm"
          variant="ghost"
          icon={<Icon icon={AtSignIcon} size="sm" />}
          onClick={() => {
            setText(current => (current && !current.endsWith(' ') ? \`\${current} @\` : \`\${current}@\`));
            setIsMenuHidden(false);
            input.current?.focus();
          }}
        />
        <button
          type="button"
          aria-label={sendLabel}
          disabled={!isReady}
          {...stylex.props(styles.send, !isReady && styles.sendIdle)}
          onClick={send}
        >
          <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
        </button>
      </div>
    </div>
  );
}

// ============= COMMENT LIST =============

type ListView = 'open' | 'done';

interface CommentListProps {
  threads: Thread[];
  openCount: number;
  doneCount: number;
  unreadCount: number;
  view: ListView;
  selectedId: string | null;
  isWide?: boolean;
  onView: (view: ListView) => void;
  onSelect: (id: string) => void;
}

function CommentList({
  threads,
  openCount,
  doneCount,
  unreadCount,
  view,
  selectedId,
  isWide = false,
  onView,
  onSelect,
}: CommentListProps) {
  return (
    <aside aria-label="Comments" {...stylex.props(styles.list, isWide && styles.listWide)}>
      <div {...stylex.props(styles.listHead)}>
        <div {...stylex.props(styles.listTitle)}>
          <Heading level={3} accessibilityLevel={2}>Comments</Heading>
          {unreadCount > 0 && <span {...stylex.props(styles.quiet)}>{unreadCount} unread</span>}
        </div>
        <SegmentedControl
          label="Which comments to show"
          value={view}
          onChange={value => onView(value as ListView)}
          layout="fill"
          size="sm"
        >
          <SegmentedControlItem value="open" label={\`Open \${openCount}\`} />
          <SegmentedControlItem value="done" label={\`Resolved \${doneCount}\`} />
        </SegmentedControl>
      </div>
      {threads.length === 0 ? (
        <EmptyState
          isCompact
          headingLevel={3}
          title={view === 'open' ? 'Nothing left to answer' : 'Nothing resolved yet'}
          description={view === 'open' ? 'Press C and click the canvas to start a comment.' : 'Resolved comments are kept here.'}
        />
      ) : (
        <ul {...stylex.props(styles.rows)}>
          {threads.map(thread => {
            const first = thread.messages[0];
            const replies = thread.messages.length - 1;
            return (
              <li key={thread.id}>
                <button
                  type="button"
                  aria-current={thread.id === selectedId}
                  {...stylex.props(styles.row, thread.id === selectedId && styles.rowOn)}
                  onClick={() => onSelect(thread.id)}
                >
                  <Face id={first.who} />
                  <span>
                    <span {...stylex.props(styles.rowTop)}>
                      <span {...stylex.props(styles.name)}>{first.who === YOU ? 'You' : PEOPLE[first.who].name}</span>
                      {thread.isUnread && <span role="img" aria-label="Unread" {...stylex.props(styles.unread)} />}
                      <span {...stylex.props(styles.quiet, styles.rowTime)}>{first.at}</span>
                    </span>
                    <span {...stylex.props(styles.excerpt)}>{first.text}</span>
                    <span {...stylex.props(styles.quiet)}>
                      {frameAt(thread.x, thread.y).split(',')[0]}
                      {replies > 0 && \`, \${replies} \${replies === 1 ? 'reply' : 'replies'}\`}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

// ============= PAGE =============

interface View {
  x: number;
  y: number;
  k: number;
}

const THREAD_W = 336;
const DRAFT = 'draft';

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), Math.max(low, high));
}

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

function CommentCanvas() {
  const isNarrow = useMediaQuery('(max-width: 859px)');
  const toast = useToast();
  const [threads, setThreads] = useState(THREADS);
  const [selectedId, setSelectedId] = useState<string | null>('t1');
  const [draft, setDraft] = useState<{x: number; y: number} | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);
  const [listView, setListView] = useState<ListView>('open');
  const [isListOpen, setIsListOpen] = useState(false);
  const [size, setSize] = useState({w: 0, h: 0});
  const [view, setView] = useState<View>({x: 0, y: 0, k: 0.8});
  const [isPanning, setIsPanning] = useState(false);
  const [threadH, setThreadH] = useState(420);
  const canvas = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const hasFit = useRef(false);

  const selected = threads.find(thread => thread.id === selectedId) ?? null;
  const openThreads = threads.filter(thread => !thread.isResolved);
  const doneThreads = threads.filter(thread => thread.isResolved);
  const listed = listView === 'open' ? openThreads : doneThreads;
  const unreadCount = openThreads.filter(thread => thread.isUnread).length;
  const anchor = draft ?? selected;
  const position = selected ? listed.findIndex(thread => thread.id === selected.id) : -1;

  /** Put a world point in the part of the canvas the thread does not cover. */
  const centerOn = useCallback(
    (x: number, y: number) => {
      const el = canvas.current;
      if (!el) return;
      const {clientWidth: w, clientHeight: h} = el;
      setView(current => ({
        ...current,
        x: (isNarrow ? w * 0.5 : w * 0.45) - x * current.k,
        y: (isNarrow ? h * 0.22 : h * 0.45) - y * current.k,
      }));
    },
    [isNarrow],
  );

  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize({w, h});
      if (hasFit.current || w === 0) return;
      hasFit.current = true;
      if (w < 700) {
        const k = 0.72;
        setView({k, x: w * 0.5 - THREADS[0].x * k + 20, y: h * 0.24 - THREADS[0].y * k});
      } else {
        // Leave room for the open thread on the right of the last frame.
        const k = clamp(Math.min((w - THREAD_W - 66) / 962, (h - 90) / WORLD.h), 0.5, 1.2);
        setView({k, x: 4, y: Math.max(8, (h - WORLD.h * k) / 2 - 20)});
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setThreadH(el.offsetHeight));
    observer.observe(el);
    setThreadH(el.offsetHeight);
    return () => observer.disconnect();
  }, [selectedId, draft === null]);

  const zoomBy = useCallback((factor: number, at?: {x: number; y: number}) => {
    const el = canvas.current;
    if (!el) return;
    const px = at?.x ?? el.clientWidth / 2;
    const py = at?.y ?? el.clientHeight / 2;
    setView(current => {
      const k = clamp(current.k * factor, 0.3, 2.5);
      const ratio = k / current.k;
      return {k, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio};
    });
  }, []);

  // React attaches wheel listeners as passive, so this one is added by hand.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if ((event.target as HTMLElement).closest('[data-thread]')) return;
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        const box = el.getBoundingClientRect();
        zoomBy(Math.exp(-event.deltaY * 0.008), {x: event.clientX - box.left, y: event.clientY - box.top});
      } else {
        setView(current => ({...current, x: current.x - event.deltaX, y: current.y - event.deltaY}));
      }
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const select = (id: string) => {
    const thread = threads.find(item => item.id === id);
    if (!thread) return;
    setDraft(null);
    setIsPlacing(false);
    setSelectedId(id);
    setListView(thread.isResolved ? 'done' : 'open');
    setThreads(all => all.map(item => (item.id === id ? {...item, isUnread: false} : item)));
    const px = thread.x * view.k + view.x;
    const py = thread.y * view.k + view.y;
    if (isNarrow || px < 40 || px > size.w - 60 || py < 50 || py > size.h - 80) centerOn(thread.x, thread.y);
  };

  const step = (delta: number) => {
    if (listed.length === 0) return;
    select(listed[(Math.max(position, 0) + delta + listed.length) % listed.length].id);
  };

  const close = useCallback(() => {
    setDraft(null);
    setIsPlacing(false);
    setSelectedId(null);
  }, []);

  const startPlacing = useCallback(() => {
    setSelectedId(null);
    setDraft(null);
    setIsPlacing(current => !current);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        return;
      }
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'c' || event.key === 'C') startPlacing();
      if (event.key === 'v' || event.key === 'V') setIsPlacing(false);
      if (event.key === '+' || event.key === '=') zoomBy(1.2);
      if (event.key === '-') zoomBy(1 / 1.2);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, startPlacing, zoomBy]);

  const patch = (id: string, change: (thread: Thread) => Thread) =>
    setThreads(all => all.map(thread => (thread.id === id ? change(thread) : thread)));

  const newMessage = (text: string): Message => {
    const id = \`n\${nextId.current}\`;
    nextId.current += 1;
    return {id, who: YOU, at: 'Just now', text, reactions: {}};
  };

  const react = (threadId: string, messageId: string, emoji: string) =>
    patch(threadId, thread => ({
      ...thread,
      messages: thread.messages.map(message => {
        if (message.id !== messageId) return message;
        const who = message.reactions[emoji] ?? [];
        const next = who.includes(YOU) ? who.filter(id => id !== YOU) : [...who, YOU];
        return {...message, reactions: {...message.reactions, [emoji]: next}};
      }),
    }));

  const setResolved = (id: string, isResolved: boolean) => {
    patch(id, thread => ({...thread, isResolved}));
    if (isResolved) {
      setSelectedId(null);
      toast({
        body: 'Comment resolved',
        endContent: (
          <Button
            label="Undo"
            size="sm"
            variant="ghost"
            onClick={() => {
              patch(id, thread => ({...thread, isResolved: false}));
              setListView('open');
              setSelectedId(id);
            }}
          />
        ),
      });
    } else {
      setListView('open');
    }
  };

  const remove = (thread: Thread) => {
    setThreads(all => all.filter(item => item.id !== thread.id));
    setSelectedId(null);
    toast({
      body: 'Comment deleted',
      endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => setThreads(all => [...all, thread])} />,
    });
  };

  const startThread = (text: string) => {
    if (!draft) return;
    const message = newMessage(text);
    const id = \`t-\${message.id}\`;
    setThreads(all => [{id, ...draft, isResolved: false, isUnread: false, messages: [message]}, ...all]);
    setDraft(null);
    setListView('open');
    setSelectedId(id);
  };

  // Pan with a drag on empty canvas. A press that does not travel is a click:
  // it drops a pin in comment mode and closes the thread otherwise.
  const onCanvasDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('[data-chrome]')) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    const start = {x: event.clientX, y: event.clientY, vx: view.x, vy: view.y};
    let hasMoved = false;
    const move = (e: PointerEvent) => {
      if (!hasMoved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) return;
      hasMoved = true;
      setIsPanning(true);
      setView(current => ({...current, x: start.vx + e.clientX - start.x, y: start.vy + e.clientY - start.y}));
    };
    const up = (e: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setIsPanning(false);
      if (hasMoved || e.type === 'pointercancel') return;
      if (!isPlacing) {
        close();
        return;
      }
      const box = el.getBoundingClientRect();
      const x = (e.clientX - box.left - view.x) / view.k;
      const y = (e.clientY - box.top - view.y) / view.k;
      setDraft({x, y});
      setIsPlacing(false);
      if (isNarrow) centerOn(x, y);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const onPinDown = (event: ReactPointerEvent<HTMLButtonElement>, thread: Thread) => {
    if (event.button !== 0) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    const start = {x: event.clientX, y: event.clientY};
    let hasMoved = false;
    const move = (e: PointerEvent) => {
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!hasMoved && Math.hypot(dx, dy) < 4) return;
      hasMoved = true;
      patch(thread.id, item => ({...item, x: thread.x + dx / view.k, y: thread.y + dy / view.k}));
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (!hasMoved) return;
      // Swallow the click that follows a drag so moving a pin does not open it.
      el.addEventListener('click', e => e.stopImmediatePropagation(), {once: true, capture: true});
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  let cardStyle: CSSProperties = {};
  if (anchor && !isNarrow) {
    const px = anchor.x * view.k + view.x;
    const py = anchor.y * view.k + view.y;
    const isRight = px + 46 + THREAD_W < size.w - 8;
    cardStyle = {
      left: clamp(isRight ? px + 46 : px - THREAD_W - 12, 12, size.w - THREAD_W - 12),
      top: clamp(py - 60, 12, size.h - threadH - 12),
      transformOrigin: isRight ? '0 40px' : '100% 40px',
    };
  }

  const visiblePins = threads.filter(thread => !thread.isResolved || listView === 'done' || thread.id === selectedId);
  const list = (isWide: boolean) => (
    <CommentList
      threads={listed}
      openCount={openThreads.length}
      doneCount={doneThreads.length}
      unreadCount={unreadCount}
      view={listView}
      selectedId={selectedId}
      isWide={isWide}
      onView={value => {
        setListView(value);
        setSelectedId(null);
      }}
      onSelect={id => {
        select(id);
        setIsListOpen(false);
      }}
    />
  );

  return (
    <div {...stylex.props(styles.root)} style={rootVars}>
      <header {...stylex.props(styles.bar)}>
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
          <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
          <path d="M8 18.5V13a5 5 0 0 1 5-5h2a5 5 0 0 1 0 10h-6.5z" fill="var(--color-on-accent)" />
        </svg>
        <div {...stylex.props(styles.barTitle)}>
          <h1 {...stylex.props(styles.fileName)}>Atlas offline maps</h1>
          <span {...stylex.props(styles.quiet)}>Edited by Sofia at 10:18</span>
        </div>
        {!isNarrow && (
          <AvatarGroup size={24} aria-label="Viewing now">
            <Face id="sofia" />
            <Face id="marcus" />
            <Face id="nadia" />
          </AvatarGroup>
        )}
        {isNarrow && (
          <Button
            label={\`Comments, \${openThreads.length} open\`}
            variant="secondary"
            icon={<Icon icon={MessageCircleIcon} size="sm" />}
            onClick={() => setIsListOpen(true)}
          >
            {openThreads.length}
          </Button>
        )}
      </header>

      <div {...stylex.props(styles.body)}>
        <main
          ref={canvas}
          aria-label="Canvas"
          {...stylex.props(styles.canvas, isPlacing && styles.canvasPlacing, isPanning && styles.canvasPanning)}
          onPointerDown={onCanvasDown}
        >
          <svg
            width={WORLD.w}
            height={WORLD.h}
            role="img"
            aria-label="Three artboards: choosing an area on a tablet, downloading it on a phone, and the three sync states"
            {...stylex.props(styles.world)}
            style={{transform: \`translate(\${view.x}px, \${view.y}px) scale(\${view.k})\`}}
          >
            <defs>
              {FRAMES.map(frame => (
                <clipPath key={frame.id} id={\`ctp-\${frame.id}\`}>
                  <rect width={frame.w} height={frame.h} rx="6" />
                </clipPath>
              ))}
            </defs>
            {FRAMES.map(frame => (
              <g key={frame.id} transform={\`translate(\${frame.x} \${frame.y})\`} clipPath={\`url(#ctp-\${frame.id})\`}>
                {frame.id === 'tablet' && <TabletArt />}
                {frame.id === 'phone' && <PhoneArt />}
                {frame.id === 'chips' && <ChipsArt />}
              </g>
            ))}
          </svg>

          {FRAMES.map(frame => (
            <span
              key={frame.id}
              {...stylex.props(styles.frameName)}
              style={{left: frame.x * view.k + view.x, top: frame.y * view.k + view.y - 22}}
            >
              {frame.name}
            </span>
          ))}

          <div {...stylex.props(styles.guest)} style={{left: 420 * view.k + view.x, top: 336 * view.k + view.y}} aria-hidden>
            <svg width="18" height="20" viewBox="0 0 18 20">
              <path d="M1.5 1.5 16 7.5 9.5 10 7 17z" fill="#7A4FD0" stroke="#FFFFFF" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            <span {...stylex.props(styles.guestName)}>Sofia</span>
          </div>

          {visiblePins.map(thread => {
            const first = thread.messages[0];
            const isOpen = thread.id === selectedId;
            return (
              <button
                key={thread.id}
                type="button"
                data-chrome
                aria-expanded={isOpen}
                aria-label={\`Comment by \${PEOPLE[first.who].name}: \${first.text}\`}
                {...stylex.props(styles.pin, thread.isResolved && styles.pinDone, isOpen && styles.pinOpen)}
                style={{left: thread.x * view.k + view.x, top: thread.y * view.k + view.y}}
                onPointerDown={event => onPinDown(event, thread)}
                onClick={() => (isOpen ? close() : select(thread.id))}
              >
                <Face id={first.who} />
                {thread.isUnread && !isOpen && <span {...stylex.props(styles.pinDot)} />}
              </button>
            );
          })}

          {draft && (
            <span
              {...stylex.props(styles.pin, styles.pinDraft)}
              style={{left: draft.x * view.k + view.x, top: draft.y * view.k + view.y}}
            >
              <Icon icon={PlusIcon} size="sm" color="inherit" />
            </span>
          )}

          {(selected || draft) && (
            <section
              key={draft ? DRAFT : selectedId}
              ref={card}
              data-chrome
              data-thread
              aria-label={draft ? 'New comment' : 'Comment thread'}
              {...stylex.props(styles.thread, isNarrow && styles.threadDocked)}
              style={cardStyle}
            >
              {selected && !draft && (
                <>
                  <div {...stylex.props(styles.threadHead)}>
                    <span {...stylex.props(styles.quiet, styles.threadPlace)}>
                      {frameAt(selected.x, selected.y).split(',')[0]}
                      {position >= 0 && \`, \${position + 1} of \${listed.length}\`}
                    </span>
                    <IconButton label="Previous comment" size="sm" variant="ghost" icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => step(-1)} />
                    <IconButton label="Next comment" size="sm" variant="ghost" icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => step(1)} />
                    <DropdownMenu
                      hasChevron={false}
                      alignment="end"
                      button={{
                        label: 'More',
                        size: 'sm',
                        variant: 'ghost',
                        isIconOnly: true,
                        icon: <Icon icon={EllipsisIcon} size="sm" />,
                      }}
                      items={[
                        {
                          label: 'Mark as unread',
                          onClick: () => {
                            patch(selected.id, thread => ({...thread, isUnread: true}));
                            setSelectedId(null);
                          },
                        },
                        {
                          label: 'Delete comment',
                          variant: 'destructive',
                          isDisabled: selected.messages[0].who !== YOU,
                          description: selected.messages[0].who === YOU ? undefined : 'Only the author can delete it',
                          onClick: () => remove(selected),
                        },
                      ]}
                    />
                    {!selected.isResolved && (
                      <IconButton label="Resolve" size="sm" variant="ghost" icon={<Icon icon={CheckIcon} size="sm" />} onClick={() => setResolved(selected.id, true)} />
                    )}
                    <IconButton label="Close" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={close} />
                  </div>
                  <ul {...stylex.props(styles.messages)}>
                    {selected.messages.map(message => (
                      <MessageRow key={message.id} message={message} onReact={emoji => react(selected.id, message.id, emoji)} />
                    ))}
                  </ul>
                </>
              )}
              {selected && !draft && selected.isResolved ? (
                <div {...stylex.props(styles.doneNote)}>
                  <Icon icon={CheckIcon} size="sm" color="inherit" />
                  Resolved
                  <span style={{marginInlineStart: 'auto'}}>
                    <Button
                      label="Reopen"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={RotateCcwIcon} size="sm" />}
                      onClick={() => setResolved(selected.id, false)}
                    />
                  </span>
                </div>
              ) : (
                <Composer
                  placeholder={draft ? 'Add a comment' : 'Reply'}
                  sendLabel={draft ? 'Post comment' : 'Send reply'}
                  isAlone={draft !== null}
                  hasAutoFocus={draft !== null}
                  onSend={text => {
                    if (draft) startThread(text);
                    else if (selected) patch(selected.id, thread => ({...thread, messages: [...thread.messages, newMessage(text)]}));
                  }}
                />
              )}
            </section>
          )}

          {!(isNarrow && (selected || draft)) && (
            <div role="toolbar" aria-label="Canvas tools" data-chrome {...stylex.props(styles.tools)}>
              <button
                type="button"
                aria-pressed={!isPlacing}
                aria-label="Move"
                title="Move (V)"
                {...stylex.props(styles.tool, !isPlacing && styles.toolOn)}
                onClick={() => setIsPlacing(false)}
              >
                <Icon icon={MousePointer2Icon} size="sm" color="inherit" />
              </button>
              <button
                type="button"
                aria-pressed={isPlacing}
                title="Comment (C)"
                {...stylex.props(styles.tool, isPlacing && styles.toolOn)}
                onClick={startPlacing}
              >
                <Icon icon={MessageCirclePlusIcon} size="sm" color="inherit" />
                Comment
              </button>
              <span {...stylex.props(styles.toolRule)} />
              <IconButton label="Zoom out" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => zoomBy(1 / 1.2)} />
              <span {...stylex.props(styles.zoom)}>{Math.round(view.k * 100)}%</span>
              <IconButton label="Zoom in" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => zoomBy(1.2)} />
            </div>
          )}
        </main>
        {!isNarrow && list(false)}
      </div>

      {isNarrow && (
        <BottomSheet isOpen={isListOpen} onOpenChange={setIsListOpen} label="Comments" padding={0}>
          {list(true)}
        </BottomSheet>
      )}
    </div>
  );
}

export default function CommentThreadPopover() {
  return (
    <ToastViewport position="bottomStart">
      <CommentCanvas />
    </ToastViewport>
  );
}
`;export{e as default};