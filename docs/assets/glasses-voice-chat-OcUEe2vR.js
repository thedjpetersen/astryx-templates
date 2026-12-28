var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Glasses Voice Chat: talk to an agent on a walk and see only what helps.
 *
 * Frame: LayoutHeader (mark, transcript) | LayoutContent: the view through one
 * lens with a 600 by 600 display over a trail | one talk button with things to
 * ask on either side.
 *
 * A turn has four parts: listening shows your words as they are heard, a moment
 * of thinking, then the answer with one picture that is worth more than words
 * (a climb, a message, a photo, a song). The waveform is the state: blue when it hears
 * you, white when it speaks, a flat line when it rests.
 *
 * Responsive contract:
 * - The display keeps its 600 by 600 layout and scales as one piece.
 * - <900px: the things to ask sit in a scrolling row above the talk button.
 * - Phone: the view crops to the middle of the lens.
 *
 * Color policy: the lens is optics, so it is dark in both schemes and uses the
 * HUD palette. The page around it uses tokens and flips.
 *
 * Fixture policy: four scripted turns; no microphone, clocks or network.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {CaptionsIcon, MicIcon, SquareIcon} from 'lucide-react';

// ============= FIXTURES =============

type Phase = 'rest' | 'listening' | 'thinking' | 'speaking';
type PictureId = 'climb' | 'message' | 'photo' | 'song';

interface Turn {
  id: PictureId;
  ask: string;
  answer: string;
  /** What to do next, spoken or pinched. */
  next: string;
  done: string;
}

const TURNS: Turn[] = [
  {
    id: 'climb',
    ask: 'How far is the lookout?',
    answer: '1.2 miles, and the steep part is behind you.',
    next: 'Tell Lena I am on my way',
    done: 'Told Lena',
  },
  {
    id: 'message',
    ask: 'What did Lena say?',
    answer: 'She is at the lookout and saved you a spot.',
    next: 'Send a thumbs up',
    done: 'Sent',
  },
  {
    id: 'photo',
    ask: 'What is this mushroom?',
    answer: 'Fly agaric. Pretty, but do not eat it.',
    next: 'Keep the photo',
    done: 'Kept',
  },
  {
    id: 'song',
    ask: 'Play something calm',
    answer: 'Here is Slow River, by Ada Pell.',
    next: 'Play the next one',
    done: 'Next: Low Tide',
  },
];

// ============= STYLES =============

const UID = 'gvc';

const PALETTE = {
  '--color-accent': 'light-dark(#2F6A4A, #9BDDB6)',
  '--color-text-accent': 'light-dark(#2F6A4A, #9BDDB6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C2A1A)',
  '--color-accent-muted': 'light-dark(rgba(47, 106, 74, 0.09), rgba(155, 221, 182, 0.13))',
  '--color-background-body': 'light-dark(#F1F1EA, #161815)',
  '--color-background-surface': 'light-dark(#FCFCF8, #1D201C)',
  '--color-text-secondary': 'light-dark(#5C6157, #A6ACA0)',
  '--color-border': 'light-dark(#DDDDD2, #2C302A)',
  // The frame is an object, so it is one color in both schemes.
  '--gl-rim-top': '#7D8A79',
  '--gl-rim': '#56624F',
  '--gl-rim-low': '#3E4839',
  '--gl-edge': '#A4B29E',
  '--gl-key': 'light-dark(#FFFFFF, #262A24)',
  '--gl-key-hover': 'light-dark(#FAFAF5, #30352E)',
  '--gl-key-edge': 'light-dark(#D0D1C3, #3C4239)',
} as CSSProperties;

/** Light on glass. Scheme-locked: a waveguide can only add light. */
const HUD = {
  ink: '#F8FBF6',
  dim: '#C2CFC4',
  sky: '#9CD4FF',
  leaf: '#A5F0BE',
  red: '#FF8A78',
  hair: 'rgba(228, 240, 230, 0.34)',
  fill: '#EAF7EC',
  onFill: '#0E2014',
} as const;

const PHONE = '@media (max-width: 899px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(14px)'}, to: {opacity: 1, transform: 'none'}});
const word = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});
const drift = stylex.keyframes({from: {transform: 'translateX(0)'}, to: {transform: 'translateX(-300px)'}});
const run = stylex.keyframes({from: {transform: 'translateX(0)'}, to: {transform: 'translateX(560px)'}});
const ring = stylex.keyframes({from: {transform: 'scale(1)', opacity: 0.5}, to: {transform: 'scale(1.45)', opacity: 0}});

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
  talk: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', flexGrow: 1, minHeight: 0, paddingInline: 12},
  hint: {fontSize: 32, lineHeight: '44px', color: HUD.dim, marginBlockEnd: 20},
  asked: {fontSize: 28, lineHeight: '38px', color: HUD.dim, marginBlockEnd: 12},
  heard: {fontSize: 56, lineHeight: '68px', fontWeight: 600, letterSpacing: '-0.022em', color: HUD.sky, textWrap: 'balance', marginBlockEnd: 26},
  answer: {fontSize: 44, lineHeight: '55px', fontWeight: 600, letterSpacing: '-0.018em', textWrap: 'pretty', marginBlockEnd: 22, minHeight: 110},
  word: {
    animationName: {default: word, [REDUCED]: 'none'},
    animationDuration: '0.22s',
  },
  picture: {
    display: 'block',
    marginBlockEnd: 24,
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '0.35s',
    animationTimingFunction: 'ease-out',
  },
  climb: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  message: {
    display: 'grid',
    gridTemplateColumns: '84px minmax(0, 1fr)',
    columnGap: 22,
    alignItems: 'center',
    paddingBlock: 20,
    paddingInline: 22,
    borderRadius: 38,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: HUD.hair,
  },
  messageFace: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 84,
    height: 84,
    borderRadius: '50%',
    backgroundColor: '#FFC9A3',
    color: '#4A2208',
    fontSize: 38,
    fontWeight: 700,
    textShadow: 'none',
  },
  messageFrom: {fontSize: 25, lineHeight: '34px', color: HUD.dim},
  messageText: {fontSize: 32, lineHeight: '42px', fontWeight: 600},
  song: {display: 'grid', gridTemplateColumns: '148px minmax(0, 1fr)', columnGap: 26, alignItems: 'center'},
  photo: {display: 'block', width: 236, height: 188, borderRadius: 32},
  next: {
    alignSelf: 'flex-start',
    minHeight: 74,
    marginBlockEnd: 22,
    marginInlineStart: -4,
    paddingInline: 32,
    borderWidth: 0,
    borderRadius: 37,
    backgroundColor: HUD.fill,
    color: HUD.onFill,
    fontFamily: 'inherit',
    fontSize: 30,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': \`3px solid \${HUD.sky}\`},
    outlineOffset: 4,
    boxShadow: '0 0 40px rgba(165, 240, 190, 0.28)',
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '0.3s',
  },
  nextDone: {backgroundColor: 'transparent', color: HUD.leaf, boxShadow: 'none', paddingInline: 4, cursor: 'default'},
  wave: {display: 'block', width: '100%', height: 84, overflow: 'hidden', flexShrink: 0},
  waveLine: {
    animationName: {default: drift, [REDUCED]: 'none'},
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear',
  },
  waveSlow: {animationDuration: '2.6s'},
  waveMid: {animationDuration: '1.9s'},
  waveFast: {animationDuration: '1.4s'},
  thinker: {
    animationName: {default: run, [REDUCED]: 'none'},
    animationDuration: '0.9s',
    animationDirection: 'alternate',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },

  // ---- dock ----
  dock: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    justifyItems: 'center',
    columnGap: 20,
    rowGap: 14,
    flexShrink: 0,
    paddingBlockStart: 10,
    paddingBlockEnd: 22,
    paddingInline: {default: 24, [PHONE]: 0},
  },
  asks: {
    display: 'flex',
    gap: 10,
    justifySelf: {default: 'end', [PHONE]: 'stretch'},
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    paddingInline: {default: 0, [PHONE]: 16},
    paddingBlock: 2,
    scrollbarWidth: 'none',
  },
  asksAfter: {justifySelf: 'start'},
  onlyPhone: {display: {default: 'none', [PHONE]: 'flex'}},
  onlyWide: {display: {default: 'flex', [PHONE]: 'none'}},
  ask: {
    height: 44,
    flexShrink: 0,
    paddingInline: 18,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: {default: 'var(--gl-key)', ':hover': 'var(--gl-key-hover)'},
    boxShadow: 'inset 0 0 0 1px var(--gl-key-edge)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  askOn: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', color: 'var(--color-text-accent)'},
  mic: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 72,
    height: 72,
    padding: 0,
    borderWidth: 0,
    borderRadius: '50%',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.96)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  micRing: {
    position: 'absolute',
    inset: 0,
    borderRadius: '50%',
    backgroundColor: 'var(--color-accent)',
    zIndex: -1,
    pointerEvents: 'none',
    animationName: {default: ring, [REDUCED]: 'none'},
    animationDuration: '1.3s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-out',
  },
  micWrap: {position: 'relative', zIndex: 0},

  // ---- transcript ----
  logHead: {paddingBlockStart: 16, paddingInlineStart: 20, paddingInlineEnd: 14},
  log: {margin: 0, paddingBlock: 20, paddingInline: 20, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 22, fontSize: 15, lineHeight: '23px'},
  logAsk: {margin: 0, color: 'var(--color-text-secondary)'},
  logAnswer: {margin: 0, marginBlockStart: 2, fontWeight: 600},
  logDone: {margin: 0, marginBlockStart: 2, color: 'var(--color-text-accent)', fontSize: 14},
});

// ============= GLASSES =============

const LENS =
  'M446 92C620 50 980 36 1180 46C1254 52 1276 112 1262 206C1240 380 1180 520 1090 598C1010 664 890 690 770 688C620 686 510 652 450 566C398 490 378 350 376 236C376 150 388 106 446 92Z';
const BRIDGE = 'M205 112C255 82 345 82 395 112L388 216C356 182 332 170 300 170C268 170 244 182 212 216Z';
const ARM = 'M1244 50C1330 50 1440 54 1560 62V156C1450 148 1340 148 1240 168Z';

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

/** A trail through pines, just before sunset. It sits past the focus of the display. */
function Trail() {
  const pines = [
    [372, 640, 330], [430, 610, 250], [492, 590, 190], [548, 575, 150], [1240, 660, 380], [1176, 620, 270], [1110, 600, 210], [1056, 584, 160],
  ];
  return (
    <g>
      <defs>
        <linearGradient id={\`\${UID}-sky\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A4A66" />
          <stop offset="0.45" stopColor="#C98B6E" />
          <stop offset="0.62" stopColor="#F4C38A" />
        </linearGradient>
        <linearGradient id={\`\${UID}-path\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B98A5E" />
          <stop offset="1" stopColor="#3B2B1C" />
        </linearGradient>
        <filter id={\`\${UID}-far\`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <filter id={\`\${UID}-near\`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>
      <rect x="340" y="0" width="960" height="740" fill={\`url(#\${UID}-sky)\`} />
      <g filter={\`url(#\${UID}-far)\`}>
        <circle cx="930" cy="318" r="38" fill="#FFF0CC" />
        <path d="M340 400l110-90 90 50 130-130 120 120 90-60 130 90 110-70 180 110v320H340z" fill="#6E6A7E" />
        <path d="M340 450l150-60 140 50 150-80 160 80 150-50 210 90v260H340z" fill="#42566A" />
        <path d="M340 500l180-30 200 40 180-30 200 30 200-20v250H340z" fill="#23423C" />
        <path d="M340 560c200-40 700-40 960 0v180H340z" fill="#1A3226" />
        <path d="M800 520c-30 40 60 60 10 110-40 40-130 60-180 110h420c-40-60-140-80-150-130-8-40-60-50-60-90z" fill={\`url(#\${UID}-path)\`} />
      </g>
      <g filter={\`url(#\${UID}-near)\`}>
        {pines.map(([x, base, height]) => (
          <g key={x} fill="#0E2019">
            <path d={\`M\${x} \${base - height}l\${height * 0.2} \${height * 0.42}h-\${height * 0.08}l\${height * 0.12} \${height * 0.5}h-\${height * 0.48}l\${height * 0.12}-\${height * 0.5}h-\${height * 0.08}z\`} />
          </g>
        ))}
      </g>
    </g>
  );
}

// ============= DISPLAY =============

/** Two periods of a sine per 300 units, so a 300 unit shift loops cleanly. */
function wavePath(height: number, turns: number): string {
  let path = 'M0 42';
  for (let x = 0; x <= 900; x += 10) {
    const swell = 0.55 + 0.45 * Math.sin((x / 300) * Math.PI * 2);
    path += \`L\${x} \${(42 + Math.sin((x / 300) * Math.PI * 2 * turns) * height * swell).toFixed(1)}\`;
  }
  return path;
}

const WAVES = {
  listening: [wavePath(36, 3), wavePath(26, 4), wavePath(16, 5)],
  speaking: [wavePath(22, 2), wavePath(15, 3), wavePath(9, 4)],
};

function Wave({phase}: {phase: Phase}) {
  const ink = phase === 'listening' ? HUD.sky : HUD.ink;
  const paces = [s.waveSlow, s.waveMid, s.waveFast];
  return (
    <svg viewBox="0 0 576 84" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.wave)}>
      {(phase === 'rest' || phase === 'thinking') && <path d="M2 42H574" stroke={HUD.hair} strokeWidth="5" strokeLinecap="round" />}
      {phase === 'thinking' && <circle cx="8" cy="42" r="8" fill={HUD.leaf} {...stylex.props(s.thinker)} />}
      {(phase === 'listening' || phase === 'speaking') &&
        WAVES[phase].map((path, i) => (
          <path key={path} d={path} fill="none" stroke={ink} strokeOpacity={[1, 0.55, 0.3][i]} strokeWidth={[5, 4, 3][i]} strokeLinecap="round" {...stylex.props(s.waveLine, paces[i])} />
        ))}
    </svg>
  );
}

function Climb() {
  return (
    <svg viewBox="0 0 576 170" role="img" aria-label="The rest of the climb: 1.2 miles, 340 feet up" {...stylex.props(s.climb)}>
      <path d="M4 128C70 118 110 34 190 30C230 28 250 60 300 62" fill="none" stroke={HUD.hair} strokeWidth="7" strokeLinecap="round" />
      <path d="M300 62C360 64 400 50 440 40C490 26 520 20 562 16" fill="none" stroke={HUD.leaf} strokeWidth="9" strokeLinecap="round" />
      <circle cx="300" cy="62" r="15" fill={HUD.ink} />
      <path d="M562 14v-52" stroke={HUD.ink} strokeWidth="5" strokeLinecap="round" />
      <path d="M560-40l-34 13 34 13z" fill={HUD.ink} />
      <g fontSize="27" fontWeight="500" fill={HUD.dim}>
        <text x="300" y="112" textAnchor="middle" fill={HUD.ink}>
          You
        </text>
        <text x="572" y="112" textAnchor="end">
          26 min
        </text>
      </g>
    </svg>
  );
}

function Mushroom() {
  return (
    <svg viewBox="0 0 236 188" role="img" aria-label="Your photo of a red mushroom with white spots" {...stylex.props(s.photo)}>
      <defs>
        <clipPath id={\`\${UID}-photo\`}>
          <rect width="236" height="188" rx="32" />
        </clipPath>
      </defs>
      <g clipPath={\`url(#\${UID}-photo)\`}>
        <rect width="236" height="188" fill="#2F4A33" />
        <circle cx="42" cy="40" r="46" fill="#4B6B45" opacity="0.7" />
        <circle cx="206" cy="66" r="40" fill="#587A4C" opacity="0.6" />
        <path d="M0 150c60-20 170-22 236 0v40H0z" fill="#4A3423" />
        <path d="M100 92h40c-4 30 4 46 10 66H92c8-20 12-38 8-66z" fill="#F3EAD8" />
        <path d="M94 104c14 10 40 10 52 0l2 12c-16 9-40 9-56 0z" fill="#DDD0B6" />
        <path d="M34 98C40 44 82 22 120 22s80 22 86 76c-50 14-122 14-172 0z" fill="#D8382B" />
        <g fill="#FFF4E4">
          <ellipse cx="80" cy="62" rx="12" ry="9" />
          <ellipse cx="122" cy="42" rx="11" ry="7" />
          <ellipse cx="160" cy="66" rx="13" ry="9" />
          <ellipse cx="118" cy="80" rx="10" ry="7" />
          <ellipse cx="56" cy="86" rx="7" ry="5" />
          <ellipse cx="188" cy="88" rx="7" ry="5" />
        </g>
      </g>
      <rect x="1.500" y="1.500" width="233" height="185" rx="31" fill="none" stroke={HUD.hair} strokeWidth="3" />
    </svg>
  );
}

function Song() {
  return (
    <div {...stylex.props(s.song)}>
      <svg width="148" height="148" viewBox="0 0 148 148" aria-hidden="true">
        <defs>
          <clipPath id={\`\${UID}-cover\`}>
            <rect width="148" height="148" rx="30" />
          </clipPath>
        </defs>
        <g clipPath={\`url(#\${UID}-cover)\`}>
          <rect width="148" height="148" fill="#F2B78A" />
          <circle cx="104" cy="44" r="22" fill="#FFF1D8" />
          <path d="M0 74c30-16 52 14 82 0s44-10 66 0v74H0z" fill="#3E7F8C" />
          <path d="M0 98c30-16 52 14 82 0s44-10 66 0v50H0z" fill="#255A6B" />
          <path d="M0 122c30-16 52 14 82 0s44-10 66 0v26H0z" fill="#153C4C" />
        </g>
      </svg>
      <span>
        <div {...stylex.props(s.messageText)}>Slow River</div>
        <div {...stylex.props(s.messageFrom)}>Ada Pell</div>
        <svg width="380" height="30" viewBox="0 0 380 30" role="img" aria-label="0:12 of 4:05" style={{display: 'block', marginTop: 16}}>
          <path d="M4 12H376" stroke={HUD.hair} strokeWidth="7" strokeLinecap="round" />
          <path d="M4 12H40" stroke={HUD.ink} strokeWidth="7" strokeLinecap="round" />
        </svg>
      </span>
    </div>
  );
}

function Picture({id}: {id: PictureId}) {
  if (id === 'climb') return <Climb />;
  if (id === 'photo') return <Mushroom />;
  if (id === 'song') return <Song />;
  return (
    <div {...stylex.props(s.message)}>
      <span {...stylex.props(s.messageFace)}>L</span>
      <span>
        <div {...stylex.props(s.messageFrom)}>Lena, 5 min ago</div>
        <div {...stylex.props(s.messageText)}>Saved you a spot, bring the good snacks</div>
      </span>
    </div>
  );
}

// ============= PAGE =============

export default function GlassesVoiceChat() {
  const [turnIndex, setTurnIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('rest');
  /** How many words have been heard or said in this phase. */
  const [words, setWords] = useState(99);
  const [isAnswered, setIsAnswered] = useState(true);
  const [doneIds, setDoneIds] = useState<PictureId[]>([]);
  const [log, setLog] = useState<number[]>([0]);
  const [isLogOpen, setIsLogOpen] = useState(false);

  const turn = TURNS[turnIndex];
  const askWords = turn.ask.split(' ');
  const answerWords = turn.answer.split(' ');

  useEffect(() => {
    if (phase === 'rest') return undefined;
    const total = phase === 'listening' ? askWords.length : phase === 'speaking' ? answerWords.length : 0;
    const isOver = words >= total;
    const pause = phase === 'thinking' ? 1000 : isOver ? 650 : phase === 'listening' ? (words === 0 ? 600 : 260) : 210;
    const timer = window.setTimeout(() => {
      if (!isOver) setWords(words + 1);
      else if (phase === 'listening') {
        setPhase('thinking');
        setWords(0);
      } else if (phase === 'thinking') {
        setPhase('speaking');
        setIsAnswered(true);
        setLog(list => [...list, turnIndex]);
      } else setPhase('rest');
    }, pause);
    return () => window.clearTimeout(timer);
  }, [phase, words, askWords.length, answerWords.length, turnIndex]);

  const ask = (index: number) => {
    setTurnIndex(index);
    setPhase('listening');
    setWords(0);
    setIsAnswered(false);
    setDoneIds(ids => ids.filter(id => id !== TURNS[index].id));
  };
  const talk = () => {
    if (phase === 'rest') ask((turnIndex + 1) % TURNS.length);
    else {
      setPhase('rest');
      setWords(99);
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== ' ' || (event.target as HTMLElement).closest('button') || isLogOpen) return;
      event.preventDefault();
      talk();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isDone = doneIds.includes(turn.id);
  const act = () => setDoneIds([...doneIds, turn.id]);
  const spoken = phase === 'speaking' ? answerWords.slice(0, words) : answerWords;
  const micLabel = phase === 'rest' ? 'Talk' : 'Stop';

  const askButton = (index: number) => (
    <button key={TURNS[index].id} type="button" onClick={() => ask(index)} {...stylex.props(s.ask, index === turnIndex && phase !== 'rest' && s.askOn)}>
      {TURNS[index].ask}
    </button>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <Heading level={1} xstyle={s.title}>
                Walk to the lookout
              </Heading>
              <Button label="Transcript" variant="secondary" icon={<Icon icon={CaptionsIcon} size="sm" />} onClick={() => setIsLogOpen(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Glasses">
            <div {...stylex.props(s.body)}>
              <Glasses world={<Trail />} label="Glasses display">
                <div {...stylex.props(s.talk)} aria-live="polite">
                  {!isAnswered && (phase === 'listening' || phase === 'thinking') && (
                    <div {...stylex.props(s.heard)}>
                      {phase === 'listening' && words === 0
                        ? 'Go ahead'
                        : (phase === 'listening' ? askWords.slice(0, words) : askWords).join(' ')}
                    </div>
                  )}
                  {!isAnswered && phase === 'rest' && <div {...stylex.props(s.hint)}>Stopped. Talk when you are ready.</div>}
                  {isAnswered && (
                    <>
                      <div key={\`\${turn.id}-picture\`} {...stylex.props(s.picture)}>
                        <Picture id={turn.id} />
                      </div>
                      <div {...stylex.props(s.asked)}>{turn.ask}</div>
                      <div {...stylex.props(s.answer)}>
                        {spoken.map((text, i) => (
                          <span key={\`\${turn.id}\${i}\`} {...stylex.props(s.word)}>
                            {text}{' '}
                          </span>
                        ))}
                      </div>
                      {phase === 'rest' && (
                        <button type="button" disabled={isDone} onClick={act} {...stylex.props(s.next, isDone && s.nextDone)}>
                          {isDone ? turn.done : turn.next}
                        </button>
                      )}
                    </>
                  )}
                  {(phase !== 'rest' || !isAnswered) && <Wave phase={phase} />}
                </div>
              </Glasses>

              <div {...stylex.props(s.dock)}>
                <div {...stylex.props(s.asks, s.onlyWide)}>
                  {askButton(0)}
                  {askButton(1)}
                </div>
                <div {...stylex.props(s.asks, s.onlyPhone)}>{TURNS.map((_, i) => askButton(i))}</div>
                <div {...stylex.props(s.micWrap)}>
                  {phase === 'listening' && <span {...stylex.props(s.micRing)} />}
                  <button type="button" aria-label={micLabel} onClick={talk} {...stylex.props(s.mic)}>
                    <Icon icon={phase === 'rest' ? MicIcon : SquareIcon} size="lg" color="inherit" />
                  </button>
                </div>
                <div {...stylex.props(s.asks, s.asksAfter, s.onlyWide)}>
                  {askButton(2)}
                  {askButton(3)}
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={isLogOpen} onOpenChange={setIsLogOpen} side="end" width={400} experimental={{isFullWidthOnMobile: true}} padding={0} label="Transcript">
        <div {...stylex.props(s.logHead)}>
          <DrawerHeader title="Transcript" onOpenChange={setIsLogOpen} />
        </div>
        <ol {...stylex.props(s.log)}>
          {log.map((index, i) => (
            <li key={i}>
              <p {...stylex.props(s.logAsk)}>{TURNS[index].ask}</p>
              <p {...stylex.props(s.logAnswer)}>{TURNS[index].answer}</p>
              {i === log.lastIndexOf(index) && doneIds.includes(TURNS[index].id) && <p {...stylex.props(s.logDone)}>{TURNS[index].done}</p>}
            </li>
          ))}
        </ol>
      </Drawer>
    </div>
  );
}
`;export{e as default};