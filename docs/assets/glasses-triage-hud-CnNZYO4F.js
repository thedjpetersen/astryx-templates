var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Glasses Triage HUD: answer the questions agents are stuck on, one at a time,
 * without taking out a phone.
 *
 * Frame: LayoutHeader (mark, what is left) | LayoutContent: the view through
 * one lens with a 600 by 600 display over a desk, and the wristband's gestures
 * under it | LayoutPanel end 344: every question and what came of it.
 *
 * A question shows what is asked, why now, and the choices, with the agent's
 * own pick first. Pinching answers it, the display says what happens next, and
 * the panel records it, where it can still be undone.
 *
 * Responsive contract:
 * - The display keeps its 600 by 600 layout and scales as one piece.
 * - >=1040px: the list of questions sits beside the lens.
 * - <1040px: the list opens in a Drawer from the header.
 * - Phone: the view crops to the middle of the lens.
 *
 * Color policy: the lens is optics, so it is dark in both schemes and uses the
 * HUD palette. Focus is a bright fill, because a display on glass can only add
 * light. The page around it uses tokens and flips.
 *
 * Fixture policy: four fixed questions. No clocks or network assets.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ChevronDownIcon, ChevronUpIcon, ClockIcon, ListIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Choice {
  label: string;
  /** What the display says after it is picked. */
  then: string;
}

interface Question {
  id: string;
  agent: string;
  ago: string;
  text: string;
  why: string;
  found: string[];
  /** The first one is what the agent would do. */
  choices: Choice[];
}

const QUESTIONS: Question[] = [
  {
    id: 'ship',
    agent: 'Checkout fix',
    ago: '4 min',
    text: 'Ship the fix to production?',
    why: '2% of shoppers have had it for 20 minutes with no errors.',
    found: ['All 212 tests pass', 'No failed payments since 6:20', 'Ravi wrote the code that broke'],
    choices: [
      {label: 'Ship it', then: 'Shipping to everyone'},
      {label: 'Wait for Ravi', then: 'Waiting for Ravi'},
    ],
  },
  {
    id: 'cert',
    agent: 'Certificate watch',
    ago: '18 min',
    text: 'Renew the certificate for api.acme.dev?',
    why: 'It runs out on Friday.',
    found: ['The same key can stay', 'It takes about a minute', 'Lena renewed it last year'],
    choices: [
      {label: 'Renew it', then: 'Renewing now'},
      {label: 'Ask Lena', then: 'Asked Lena'},
    ],
  },
  {
    id: 'branches',
    agent: 'Branch cleanup',
    ago: '1 hr',
    text: 'Delete the 14 oldest branches?',
    why: 'Three of them still have open work.',
    found: ['11 were merged months ago', 'Priya has two open drafts', 'One belongs to the release'],
    choices: [
      {label: 'Delete the 11', then: 'Deleting 11 branches'},
      {label: 'Delete all 14', then: 'Deleting 14 branches'},
      {label: 'Keep them', then: 'Keeping all 14'},
    ],
  },
  {
    id: 'reply',
    agent: 'Vendor inbox',
    ago: '2 hr',
    text: 'Tell Northwind yes to one more year?',
    why: 'Same price as now, $4,800.',
    found: ['They answer the same day', 'The other quote was $6,100', 'You can leave after 6 months'],
    choices: [
      {label: 'Say yes', then: 'Reply sent'},
      {label: 'Let me edit it', then: 'Draft is on your phone'},
    ],
  },
];

type Outcome = {kind: 'answered'; then: string} | {kind: 'later'};

// ============= STYLES =============

const UID = 'gth';

const PALETTE = {
  '--color-accent': 'light-dark(#7A3E12, #F0B483)',
  '--color-text-accent': 'light-dark(#7A3E12, #F0B483)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A1A05)',
  '--color-accent-muted': 'light-dark(rgba(122, 62, 18, 0.08), rgba(240, 180, 131, 0.13))',
  '--color-background-body': 'light-dark(#E9EDEE, #15181A)',
  '--color-background-surface': 'light-dark(#FBFCFC, #1B1F21)',
  '--color-text-secondary': 'light-dark(#566166, #A2ABB0)',
  '--color-border': 'light-dark(#D7DDDF, #2A3033)',
  // The frame is an object, so it is one color in both schemes.
  '--gl-rim-top': '#7C4A26',
  '--gl-rim': '#54301A',
  '--gl-rim-low': '#3A2010',
  '--gl-edge': '#A26A3E',
  '--gl-key': 'light-dark(#FFFFFF, #23282B)',
  '--gl-key-hover': 'light-dark(#F5F8F8, #2C3235)',
  '--gl-key-edge': 'light-dark(#CBD3D6, #394146)',
  '--gl-good': 'light-dark(#18794E, #6BD49C)',
} as CSSProperties;

/** Light on glass. Scheme-locked: a waveguide can only add light. */
const HUD = {
  ink: '#F6F9FF',
  dim: '#BECBD6',
  warm: '#FFC48A',
  good: '#93F0B8',
  fill: '#FFF1E2',
  onFill: '#24150A',
  onFillDim: '#6E563F',
  hair: 'rgba(226, 236, 244, 0.32)',
} as const;

const NARROW = '@media (max-width: 1039px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateX(28px)'}, to: {opacity: 1, transform: 'none'}});
const draw = stylex.keyframes({from: {strokeDashoffset: 1}, to: {strokeDashoffset: 0}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  body: {display: 'flex', flexDirection: 'column', height: '100%'},

  // ---- glasses ----
  stage: {position: 'relative', flexGrow: 1, minHeight: 0, overflow: 'hidden', colorScheme: 'dark'},
  glasses: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  hud: (size: string) => ({width: size, height: size}),
  hudBase: {position: 'absolute', top: '50%', insetInlineStart: '50%', transform: 'translate(-50%, -50%)'},
  canvas: (scale: string) => ({transform: \`scale(\${scale})\`}),
  canvasBase: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: 600,
    height: 600,
    boxSizing: 'border-box',
    transformOrigin: 'top left',
    color: HUD.ink,
    fontFamily: 'var(--font-family-body)',
    fontSize: 28,
    lineHeight: '36px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    textShadow: '0 0 20px rgba(150, 195, 255, 0.35)',
  },
  screen: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    flexGrow: 1,
    minHeight: 0,
    paddingInline: 12,
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '0.28s',
    animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
  },
  top: {display: 'flex', alignItems: 'center', gap: 16, fontSize: 27, lineHeight: '36px', color: HUD.warm},
  ago: {color: HUD.dim, marginInlineEnd: 'auto'},
  pips: {display: 'flex', gap: 8},
  pip: {width: 12, height: 12, borderRadius: '50%', boxSizing: 'border-box', borderWidth: 2.5, borderStyle: 'solid', borderColor: HUD.dim},
  pipDone: {backgroundColor: HUD.dim},
  pipNow: {width: 34, borderRadius: 6, borderColor: HUD.warm, backgroundColor: HUD.warm},
  question: {marginBlockStart: 14, fontSize: 48, lineHeight: '56px', fontWeight: 600, letterSpacing: '-0.022em', textWrap: 'balance'},
  why: {marginBlockStart: 12, fontSize: 28, lineHeight: '38px', color: HUD.dim, textWrap: 'pretty'},
  choices: {display: 'flex', flexDirection: 'column', gap: 6, marginBlockStart: 28, marginInline: -12},
  choice: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 80,
    paddingInline: 30,
    borderWidth: 0,
    borderRadius: 40,
    backgroundColor: 'transparent',
    color: HUD.ink,
    fontFamily: 'inherit',
    fontSize: 34,
    lineHeight: '44px',
    fontWeight: 600,
    textAlign: 'start',
    textShadow: 'inherit',
    cursor: 'pointer',
    outline: 'none',
    transitionProperty: 'background-color, color',
    transitionDuration: '0.14s',
  },
  choiceOn: {backgroundColor: HUD.fill, color: HUD.onFill, textShadow: 'none', boxShadow: '0 0 44px rgba(255, 196, 138, 0.3)'},
  choiceTight: {minHeight: 72},
  pick: {fontSize: 24, lineHeight: '34px', fontWeight: 500, color: HUD.dim, whiteSpace: 'nowrap'},
  pickOn: {color: HUD.onFillDim},
  found: {display: 'flex', flexDirection: 'column', gap: 20, margin: 0, marginBlockStart: 30, padding: 0, listStyle: 'none', fontSize: 34, lineHeight: '44px', fontWeight: 600},
  foundRow: {display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr)', columnGap: 18, alignItems: 'center'},
  foundDot: {width: 14, height: 14, borderRadius: '50%', backgroundColor: HUD.warm, justifySelf: 'center'},
  middle: {alignItems: 'center', textAlign: 'center', gap: 10},
  tick: {
    strokeDasharray: 1,
    animationName: {default: draw, [REDUCED]: 'none'},
    animationDuration: '0.45s',
    animationTimingFunction: 'ease-out',
  },
  big: {marginBlockStart: 14, fontSize: 48, lineHeight: '58px', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  soft: {fontSize: 29, lineHeight: '40px', color: HUD.dim},

  // ---- list of questions ----
  queue: {paddingBlock: 24, paddingInline: 12},
  queueHead: {paddingBlockStart: 16, paddingInlineStart: 24, paddingInlineEnd: 14},
  queueTitle: {fontSize: 16, lineHeight: '22px', paddingInline: 12, marginBlockEnd: 10},
  queueRows: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 2},
  queueItem: {display: 'flex', alignItems: 'center', borderRadius: 'var(--radius-element)', paddingInlineEnd: 6},
  queueNow: {backgroundColor: 'var(--color-accent-muted)'},
  queueRow: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 12,
    flexGrow: 1,
    minWidth: 0,
    paddingBlock: 12,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover:not(:disabled)': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  queueText: {display: 'block', fontWeight: 600, textWrap: 'pretty'},
  queueNote: {display: 'block', marginBlockStart: 1, color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '19px'},
  queueDone: {color: 'var(--gl-good)', fontWeight: 600},

  // ---- wristband ----
  keyOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)', color: 'var(--color-text-accent)'},
  band: {
    display: 'flex',
    justifyContent: 'center',
    flexShrink: 0,
    gap: {default: 10, [PHONE]: 8},
    paddingBlockStart: 14,
    paddingBlockEnd: 26,
    paddingInline: 16,
  },
  key: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: 'center',
    justifyContent: 'center',
    gap: {default: 10, [PHONE]: 4},
    minWidth: {default: 116, [PHONE]: 0},
    flexGrow: {default: 0, [PHONE]: 1},
    flexBasis: {default: 'auto', [PHONE]: 0},
    height: {default: 48, [PHONE]: 64},
    paddingInline: {default: 18, [PHONE]: 2},
    borderWidth: 0,
    borderRadius: {default: 24, [PHONE]: 18},
    backgroundColor: {default: 'var(--gl-key)', ':hover': 'var(--gl-key-hover)'},
    boxShadow: 'inset 0 0 0 1px var(--gl-key-edge)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: {default: 15, [PHONE]: 13},
    fontWeight: 500,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.97)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-text-primary)'},
    outlineOffset: 2,
  },
});

// ============= GLASSES =============

const LENS =
  'M470 78C620 42 1000 38 1150 72C1236 94 1260 168 1251 268C1238 440 1175 580 1050 642C920 704 720 704 590 650C450 592 386 440 379 280C375 170 396 98 470 78Z';
const BRIDGE = 'M205 110C255 88 345 88 395 110L390 236C356 196 332 184 300 184C268 184 244 196 210 236Z';
const ARM = 'M1200 124C1330 114 1440 114 1560 120V216C1450 208 1340 206 1230 224Z';

/** Units are the drawing's own; the lens sits in the middle of the view box. */
const VIEW = {x: 95, width: 1440, height: 740};

/**
 * One lens of a pair of glasses, seen from the inside. The world is drawn
 * inside the lens and children are laid out on a 600 by 600 display over it.
 */
function Glasses({world, label, children}: {world: ReactNode; label: string; children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(500);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => {
      const zoom = Math.max(element.clientWidth / VIEW.width, element.clientHeight / VIEW.height);
      setSize(Math.round(Math.min(element.clientWidth - 40, 512 * zoom, element.clientHeight - 90)));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  const mirror = 'translate(600 0) scale(-1 1)';
  return (
    <div ref={ref} {...stylex.props(s.stage)}>
      <svg viewBox={\`\${VIEW.x} 0 \${VIEW.width} \${VIEW.height}\`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.glasses)}>
        <defs>
          <clipPath id={\`\${UID}-lens\`}>
            <path d={LENS} />
          </clipPath>
          <linearGradient id={\`\${UID}-rim\`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--gl-rim-top)" />
            <stop offset="0.5" stopColor="var(--gl-rim)" />
            <stop offset="1" stopColor="var(--gl-rim-low)" />
          </linearGradient>
          <radialGradient id={\`\${UID}-calm\`}>
            <stop offset="0" stopColor="#04060C" stopOpacity="0.74" />
            <stop offset="0.45" stopColor="#04060C" stopOpacity="0.62" />
            <stop offset="1" stopColor="#04060C" stopOpacity="0.12" />
          </radialGradient>
          <linearGradient id={\`\${UID}-sheen\`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.16" />
            <stop offset="0.28" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* arm and nose bridge, behind the rims */}
        <path d={ARM} fill={\`url(#\${UID}-rim)\`} />
        <path d={BRIDGE} fill={\`url(#\${UID}-rim)\`} />
        <g fill="none" stroke={\`url(#\${UID}-rim)\`} strokeWidth="60" strokeLinejoin="round">
          <path d={LENS} />
          <path d={LENS} transform={mirror} />
        </g>
        <path d={LENS} transform={mirror} fill="#0B0E15" />
        <g clipPath={\`url(#\${UID}-lens)\`}>
          {world}
          <ellipse cx="815" cy="370" rx="620" ry="540" fill={\`url(#\${UID}-calm)\`} />
          <path d={LENS} fill={\`url(#\${UID}-sheen)\`} />
          <path d={LENS} fill="none" stroke="#000000" strokeOpacity="0.55" strokeWidth="16" />
        </g>
        <path d={LENS} fill="none" stroke="var(--gl-edge)" strokeWidth="1.500" />
      </svg>
      <div role="group" aria-label={label} {...stylex.props(s.hudBase, s.hud(\`\${size}px\`))}>
        <div {...stylex.props(s.canvasBase, s.canvas(\`\${size / 600}\`))}>{children}</div>
      </div>
    </div>
  );
}

/** A desk by the window, late in the day. It sits past the focus of the display. */
function Desk() {
  const code = [[40, 92], [58, 150], [58, 118], [76, 176], [76, 84], [58, 130], [40, 60]];
  return (
    <g>
      <defs>
        <linearGradient id={\`\${UID}-wall\`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor="#20343D" />
          <stop offset="1" stopColor="#0F1B22" />
        </linearGradient>
        <linearGradient id={\`\${UID}-sky\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6FA7B8" />
          <stop offset="1" stopColor="#E2BE94" />
        </linearGradient>
        <linearGradient id={\`\${UID}-wood\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8C5A34" />
          <stop offset="1" stopColor="#2E1A10" />
        </linearGradient>
        <radialGradient id={\`\${UID}-lamp\`}>
          <stop offset="0" stopColor="#FFE0AC" />
          <stop offset="0.25" stopColor="#FFBE74" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFBE74" stopOpacity="0" />
        </radialGradient>
        <filter id={\`\${UID}-far\`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect x="340" y="0" width="960" height="740" fill={\`url(#\${UID}-wall)\`} />
      <g filter={\`url(#\${UID}-far)\`}>
        {/* window */}
        <rect x="372" y="0" width="330" height="430" fill={\`url(#\${UID}-sky)\`} />
        <path d="M372 330l60-40 50 30 70-60 60 50 90-30v150H372z" fill="#44606A" />
        <path d="M530 0h14v430h-14zM372 196h330v12H372z" fill="#1A2A32" />
        {/* desk */}
        <path d="M340 540H1300V740H340z" fill={\`url(#\${UID}-wood)\`} />
        {/* screens */}
        <rect x="640" y="250" width="300" height="196" rx="10" fill="#0B1418" />
        <rect x="652" y="262" width="276" height="172" rx="4" fill="#16323B" />
        {code.map(([x, width], i) => (
          <rect key={i} x={652 + x} y={284 + i * 21} width={width} height="8" rx="4" fill={i % 3 === 0 ? '#7FD6C2' : i % 3 === 1 ? '#E7B27C' : '#8FB4C4'} />
        ))}
        <path d="M772 446h36l12 96h-60z" fill="#0B1418" />
        {/* lamp */}
        <path d="M1130 540V330l-70-64" fill="none" stroke="#0A1216" strokeWidth="14" />
        <path d="M1010 292l70-62 34 40-58 54z" fill="#0A1216" />
        <circle cx="1036" cy="326" r="230" fill={\`url(#\${UID}-lamp)\`} />
        {/* plant and mug */}
        <path d="M420 560c-10-90-60-120-60-180 50 20 74 70 78 116 6-70 30-120 80-140 4 70-40 110-60 204z" fill="#1E4A3A" />
        <rect x="396" y="540" width="96" height="86" rx="12" fill="#C9836A" />
        <rect x="1000" y="556" width="76" height="80" rx="12" fill="#D9D2C6" />
        <path d="M1076 576c34-4 34 44 0 40" fill="none" stroke="#D9D2C6" strokeWidth="12" />
      </g>
    </g>
  );
}

// ============= PAGE =============

function PinchGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5.500c3 .2 5.200 1.600 7 4.300M3 15c3.200-.300 5.500-1.800 7-5.200" />
      <circle cx="11.500" cy="9.800" r="1.500" fill="currentColor" />
      <path d="M15 6.500c1 2 1 4.600 0 6.600" />
    </svg>
  );
}


function DetailsGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 10H4M8.500 5.500 4 10l4.500 4.500" />
    </svg>
  );
}

function StateGlyph({outcome, isNow}: {outcome: Outcome | undefined; isNow: boolean}) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      {outcome?.kind === 'answered' ? (
        <>
          <circle cx="10" cy="10" r="8" fill="var(--gl-good)" />
          <path d="m6.500 10.300 2.400 2.400 4.700-5" fill="none" stroke="var(--color-background-surface)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : outcome?.kind === 'later' ? (
        <path d="M10 2.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zM10 6v4l2.800 1.800" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.800" strokeLinecap="round" />
      ) : (
        <circle cx="10" cy="10" r="7" fill="none" stroke={isNow ? 'var(--color-accent)' : 'var(--color-border-emphasized)'} strokeWidth={isNow ? 5 : 2} />
      )}
    </svg>
  );
}

interface QueueItemProps {
  question: Question;
  outcome: Outcome | undefined;
  isNow: boolean;
  onOpen: () => void;
  onReopen: () => void;
}

function QueueItem({question, outcome, isNow, onOpen, onReopen}: QueueItemProps) {
  const undo = outcome?.kind === 'later' ? 'Ask now' : 'Undo';
  return (
    <li {...stylex.props(s.queueItem, isNow && s.queueNow)}>
      <button type="button" disabled={outcome !== undefined} aria-current={isNow || undefined} onClick={onOpen} {...stylex.props(s.queueRow)}>
        <StateGlyph outcome={outcome} isNow={isNow} />
        <span>
          <span {...stylex.props(s.queueText)}>{question.text}</span>
          {outcome?.kind === 'answered' ? (
            <span {...stylex.props(s.queueNote, s.queueDone)}>{outcome.then}</span>
          ) : (
            <span {...stylex.props(s.queueNote)}>{outcome ? 'After lunch' : \`\${question.agent}, \${question.ago} ago\`}</span>
          )}
        </span>
      </button>
      {outcome && <Button label={undo} style={{flexShrink: 0}} aria-label={\`\${undo}: \${question.text}\`} size="sm" variant="ghost" onClick={onReopen} />}
    </li>
  );
}

interface ChoiceRowProps {
  label: string;
  isPick: boolean;
  isOn: boolean;
  isTight: boolean;
  onFocus: () => void;
  onPick: () => void;
}

function ChoiceRow({label, isPick, isOn, isTight, onFocus, onPick}: ChoiceRowProps) {
  return (
    <button type="button" aria-current={isOn || undefined} onMouseEnter={onFocus} onFocus={onFocus} onClick={onPick} {...stylex.props(s.choice, isTight && s.choiceTight, isOn && s.choiceOn)}>
      {label}
      {isPick && <span {...stylex.props(s.pick, isOn && s.pickOn)}>Relay’s pick</span>}
    </button>
  );
}

function Pip({isPast, isNow}: {isPast: boolean; isNow: boolean}) {
  return <span {...stylex.props(s.pip, isPast && s.pipDone, isNow && s.pipNow)} />;
}

export default function GlassesTriageHud() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [openId, setOpenId] = useState<string | null>('ship');
  const [focus, setFocus] = useState(0);
  const [isDetail, setIsDetail] = useState(false);
  /** What was just decided; the display says so before it moves on. */
  const [said, setSaid] = useState<string | null>(null);
  const [isListOpen, setIsListOpen] = useState(false);

  const question = QUESTIONS.find(q => q.id === openId);
  const left = QUESTIONS.filter(q => !outcomes[q.id]).length;
  const answered = Object.values(outcomes).filter(o => o.kind === 'answered').length;
  const later = Object.values(outcomes).filter(o => o.kind === 'later').length;

  const open = (id: string | null) => {
    setOpenId(id);
    setFocus(0);
    setIsDetail(false);
    setSaid(null);
  };

  useEffect(() => {
    if (said === null) return undefined;
    const timer = window.setTimeout(() => open(QUESTIONS.find(q => !outcomes[q.id])?.id ?? null), 1500);
    return () => window.clearTimeout(timer);
  }, [said, outcomes]);

  const decide = (outcome: Outcome, words: string) => {
    if (!question || said !== null) return;
    setOutcomes({...outcomes, [question.id]: outcome});
    setSaid(words);
  };
  const answer = (at = focus) => {
    if (!question) return;
    if (isDetail) setIsDetail(false);
    else decide({kind: 'answered', then: question.choices[at].then}, question.choices[at].then);
  };
  const putOff = () => decide({kind: 'later'}, 'I will ask again after lunch');
  const swipe = (by: number) => {
    if (question && !isDetail) setFocus(Math.min(question.choices.length - 1, Math.max(0, focus + by)));
  };
  const reopen = (id: string) => {
    const next = {...outcomes};
    delete next[id];
    setOutcomes(next);
    open(id);
    setIsListOpen(false);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (isListOpen) return;
      if (event.key === 'ArrowUp') swipe(-1);
      else if (event.key === 'ArrowDown') swipe(1);
      else if (event.key === 'ArrowLeft') setIsDetail(true);
      else if (event.key === 'ArrowRight' || event.key === 'Escape') setIsDetail(false);
      else if (event.key === 'Enter' && !target.closest('button')) answer();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isIdle = !question || said !== null;

  const queue = (
    <nav {...stylex.props(s.queue)} aria-label="Questions">
      {!isNarrow && (
        <Heading level={2} xstyle={s.queueTitle}>
          {left === 0 ? 'Nothing left to answer' : \`\${left} left to answer\`}
        </Heading>
      )}
      <ul {...stylex.props(s.queueRows)}>
        {QUESTIONS.map(q => (
          <QueueItem
            key={q.id}
            question={q}
            outcome={outcomes[q.id]}
            isNow={q.id === openId && !outcomes[q.id]}
            onOpen={() => {
              open(q.id);
              setIsListOpen(false);
            }}
            onReopen={() => reopen(q.id)}
          />
        ))}
      </ul>
    </nav>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <Heading level={1} xstyle={s.title}>
                Questions for you
              </Heading>
              {isNarrow && (
                <Button label={left === 0 ? 'All answered' : \`\${left} left\`} variant="secondary" icon={<Icon icon={ListIcon} size="sm" />} onClick={() => setIsListOpen(true)} />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Glasses">
            <div {...stylex.props(s.body)}>
              <Glasses world={<Desk />} label="Glasses display">
                {said !== null ? (
                  <div key="said" {...stylex.props(s.screen, s.middle)} role="status">
                    <svg width="104" height="104" viewBox="0 0 56 56" aria-hidden="true" fill="none" stroke={HUD.good} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="28" cy="28" r="22" pathLength="1" {...stylex.props(s.tick)} />
                      <path d="m18 29 7 7 13-15" pathLength="1" {...stylex.props(s.tick)} />
                    </svg>
                    <div {...stylex.props(s.big)}>{said}</div>
                  </div>
                ) : !question ? (
                  <div key="clear" {...stylex.props(s.screen, s.middle)}>
                    <div {...stylex.props(s.big)}>That is everyone</div>
                    <div {...stylex.props(s.soft)}>
                      {answered > 0 && \`\${answered} answered\`}
                      {answered > 0 && later > 0 && ', '}
                      {later > 0 && \`\${later} for after lunch\`}
                    </div>
                  </div>
                ) : (
                  <div key={\`\${question.id}\${isDetail}\`} {...stylex.props(s.screen)}>
                    <div {...stylex.props(s.top)}>
                      <span>{question.agent}</span>
                      <span {...stylex.props(s.ago)}>{question.ago}</span>
                      <span {...stylex.props(s.pips)} role="img" aria-label={\`\${left} left\`}>
                        {QUESTIONS.map(q => (
                          <Pip key={q.id} isPast={outcomes[q.id] !== undefined} isNow={q.id === openId} />
                        ))}
                      </span>
                    </div>
                    {isDetail ? (
                      <>
                        <div {...stylex.props(s.question)}>What it found</div>
                        <ul {...stylex.props(s.found)}>
                          {question.found.map(fact => (
                            <li key={fact} {...stylex.props(s.foundRow)}>
                              <span {...stylex.props(s.foundDot)} />
                              {fact}
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <>
                        <div {...stylex.props(s.question)}>{question.text}</div>
                        <div {...stylex.props(s.why)}>{question.why}</div>
                        <div {...stylex.props(s.choices)}>
                          {question.choices.map((choice, i) => (
                            <ChoiceRow
                              key={choice.label}
                              label={choice.label}
                              isPick={i === 0}
                              isOn={i === focus}
                              isTight={question.choices.length > 2}
                              onFocus={() => setFocus(i)}
                              onPick={() => answer(i)}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </Glasses>

              <div {...stylex.props(s.band)} role="group" aria-label="Wristband gestures">
                {isIdle && !question ? (
                  <button
                    type="button"
                    {...stylex.props(s.key)}
                    onClick={() => {
                      setOutcomes({});
                      open('ship');
                    }}>
                    Start over
                  </button>
                ) : (
                  <>
                    <button type="button" {...stylex.props(s.key)} onClick={() => swipe(-1)}>
                      <Icon icon={ChevronUpIcon} size="sm" />
                      Up
                    </button>
                    <button type="button" {...stylex.props(s.key)} onClick={() => swipe(1)}>
                      <Icon icon={ChevronDownIcon} size="sm" />
                      Down
                    </button>
                    <button type="button" {...stylex.props(s.key)} onClick={() => answer()}>
                      <PinchGlyph />
                      Pinch
                    </button>
                    <button type="button" aria-pressed={isDetail} {...stylex.props(s.key, isDetail && s.keyOn)} onClick={() => setIsDetail(!isDetail)}>
                      <DetailsGlyph />
                      Details
                    </button>
                    <button type="button" {...stylex.props(s.key)} onClick={putOff}>
                      <Icon icon={ClockIcon} size="sm" />
                      Later
                    </button>
                  </>
                )}
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={344} padding={0} label="Questions" style={{backgroundColor: 'var(--color-background-surface)'}}>
              {queue}
            </LayoutPanel>
          )
        }
      />
      {isNarrow && (
        <Drawer isOpen={isListOpen} onOpenChange={setIsListOpen} side="end" width={isPhone ? '100%' : 380} experimental={{isFullWidthOnMobile: true}} padding={0} label="Questions">
          <div {...stylex.props(s.queueHead)}>
            <DrawerHeader title={left === 0 ? 'Nothing left to answer' : \`\${left} left to answer\`} onOpenChange={setIsListOpen} />
          </div>
          {queue}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};