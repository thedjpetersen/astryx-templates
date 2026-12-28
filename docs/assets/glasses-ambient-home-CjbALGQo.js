var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Glasses Ambient Home: what the display shows when nobody asked it anything,
 * and the home screen one pinch away.
 *
 * Frame: LayoutHeader (mark, which screen) | LayoutContent: the view through
 * one lens, with a 600 by 600 display over the street | the wristband's four
 * gestures under it.
 *
 * Everything works the way the wearer would do it. Swipes move the bright row,
 * a pinch opens it, a double pinch goes back. Answering a question lowers the
 * count at rest; finishing the pairing code lands on home.
 *
 * Responsive contract:
 * - The display always keeps its 600 by 600 layout and scales as one piece.
 * - Wide: the whole lens, its rim, the bridge and the arm are in view.
 * - Phone: the view crops to the middle of the lens; gestures become a row of
 *   four with their names under the icons.
 *
 * Color policy: the lens is optics, so it is dark in both schemes and uses the
 * HUD palette. Only light can be drawn on it, so focus is a bright fill, never
 * a dark one. The page around it uses tokens and flips.
 *
 * Fixture policy: fixed time, place and code. No clocks or network assets.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ChevronDownIcon, ChevronUpIcon, CornerUpLeftIcon} from 'lucide-react';

// ============= FIXTURES =============

type Screen = 'pair' | 'rest' | 'home' | 'questions' | 'agents' | 'talk' | 'walk';
type RowId = 'questions' | 'agents' | 'talk' | 'walk';

const TIME = '6:42';
const DAY = 'Tuesday';
const CODE = ['A', '7', 'K', '2', '9', 'X'];

const QUESTIONS = [
  {id: 'q1', from: 'Checkout fix', text: 'Tests pass. Ship it to production?', yes: 'Ship it', no: 'Wait'},
  {id: 'q2', from: 'Branch cleanup', text: 'Delete 14 branches nobody has used since May?', yes: 'Delete', no: 'Keep'},
];

const AGENTS = [
  {name: 'Checkout fix', doing: 'Waiting for you', share: 0.92, isWaiting: true},
  {name: 'Usage report', doing: 'Reading 31 of 40 files', share: 0.78, isWaiting: false},
  {name: 'Docs search', doing: 'Building the index', share: 0.44, isWaiting: false},
  {name: 'Flaky tests', doing: 'Run 6 of 20', share: 0.3, isWaiting: false},
];

const WALK = {
  event: 'Dinner with Lena',
  when: '7:00',
  turn: 'Left on Alder',
  far: '300 ft',
  rest: '9 min to Bar Norte',
};

const HEARD = 'Remind me to call the vet when I get home';

// ============= STYLES =============

const UID = 'gah';

const PALETTE = {
  '--color-background-body': 'light-dark(#EDEAE4, #17181B)',
  '--color-background-surface': 'light-dark(#EDEAE4, #17181B)',
  '--color-text-secondary': 'light-dark(#625D54, #A7A9B0)',
  '--color-border': 'light-dark(#DBD6CC, #2B2D32)',
  // The frame is an object, so it is one color in both schemes.
  '--gl-rim-top': '#45474E',
  '--gl-rim': '#2A2C31',
  '--gl-rim-low': '#1F2125',
  '--gl-edge': '#5B5E67',
  '--gl-key': 'light-dark(#FFFFFF, #26282D)',
  '--gl-key-hover': 'light-dark(#F8F6F2, #303339)',
  '--gl-key-edge': 'light-dark(#D3CDC1, #3A3D44)',
} as CSSProperties;

/** Light on glass. Scheme-locked: a waveguide can only add light. */
const HUD = {
  ink: '#F6F9FF',
  dim: '#B9C6DC',
  sky: '#9CCBFF',
  good: '#93F0B8',
  warn: '#FFD27D',
  fill: '#E9F1FF',
  onFill: '#0B1322',
  onFillDim: '#44526B',
  hair: 'rgba(214, 228, 255, 0.28)',
} as const;

const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(10px)'}, to: {opacity: 1, transform: 'none'}});
const breathe = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.35}, '100%': {opacity: 1}});
const wave = stylex.keyframes({'0%': {transform: 'scaleY(0.25)'}, '50%': {transform: 'scaleY(1)'}, '100%': {transform: 'scaleY(0.25)'}});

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
    flexGrow: 1,
    minHeight: 0,
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '0.24s',
    animationTimingFunction: 'ease-out',
  },
  dim: {color: HUD.dim},

  // ---- at rest ----
  rest: {justifyContent: 'flex-end', alignItems: 'flex-start', paddingBlockEnd: 48, paddingInline: 20},
  restTime: {fontSize: 148, lineHeight: '140px', fontWeight: 300, letterSpacing: '-0.05em', marginInlineStart: -6},
  restDay: {fontSize: 32, lineHeight: '42px', color: HUD.dim},
  restCall: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    marginBlockStart: 30,
    fontSize: 32,
    lineHeight: '42px',
  },
  restDot: {
    width: 14,
    height: 14,
    borderRadius: '50%',
    backgroundColor: HUD.warn,
    boxShadow: \`0 0 18px \${HUD.warn}\`,
    animationName: {default: breathe, [REDUCED]: 'none'},
    animationDuration: '2.4s',
    animationIterationCount: 'infinite',
  },
  restDotCalm: {backgroundColor: HUD.good, boxShadow: \`0 0 18px \${HUD.good}\`, animationName: 'none'},

  // ---- lists ----
  list: {justifyContent: 'center'},
  top: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInline: 24,
    marginBlockEnd: 22,
    fontSize: 26,
    lineHeight: '36px',
    color: HUD.dim,
  },
  battery: {display: 'inline-flex', alignItems: 'center', gap: 10},
  rows: {display: 'flex', flexDirection: 'column', gap: 6},
  row: {
    display: 'grid',
    gridTemplateColumns: '56px minmax(0, 1fr)',
    columnGap: 20,
    alignItems: 'center',
    minHeight: 112,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 14,
    paddingInline: 24,
    borderWidth: 0,
    borderRadius: 34,
    backgroundColor: 'transparent',
    color: HUD.ink,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 'inherit',
    textAlign: 'start',
    textShadow: 'inherit',
    cursor: 'pointer',
    outline: 'none',
    transitionProperty: 'background-color, color',
    transitionDuration: '0.14s',
  },
  rowOn: {
    backgroundColor: HUD.fill,
    color: HUD.onFill,
    textShadow: 'none',
    boxShadow: '0 0 44px rgba(156, 203, 255, 0.32)',
  },
  rowName: {display: 'block', fontSize: 34, lineHeight: '42px', fontWeight: 600, letterSpacing: '-0.01em'},
  rowNote: {display: 'block', fontSize: 25, lineHeight: '34px', color: HUD.dim},
  rowNoteOn: {color: HUD.onFillDim},
  glyph: {display: 'block', width: 56, height: 56},

  // ---- question ----
  ask: {justifyContent: 'center', paddingInline: 24},
  askFrom: {fontSize: 27, lineHeight: '36px', color: HUD.warn},
  askText: {marginBlockStart: 10, fontSize: 48, lineHeight: '58px', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  answers: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBlockStart: 40},
  answer: {
    minHeight: 92,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: HUD.hair,
    borderRadius: 46,
    backgroundColor: 'transparent',
    color: HUD.ink,
    fontFamily: 'inherit',
    fontSize: 32,
    fontWeight: 600,
    cursor: 'pointer',
    outline: 'none',
  },
  answerOn: {borderColor: HUD.fill, backgroundColor: HUD.fill, color: HUD.onFill, boxShadow: '0 0 44px rgba(156, 203, 255, 0.32)'},
  calm: {justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 18},
  calmText: {fontSize: 44, lineHeight: '54px', fontWeight: 600, letterSpacing: '-0.015em'},

  // ---- agents ----
  agent: {display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', columnGap: 20, alignItems: 'center', minHeight: 108, paddingInline: 24},

  // ---- talk ----
  talk: {justifyContent: 'center', alignItems: 'center', textAlign: 'center', paddingInline: 24},
  bars: {display: 'flex', alignItems: 'center', gap: 9, height: 120, marginBlockEnd: 34},
  barSize: (height: string, delay: string) => ({height, animationDelay: delay}),
  barBase: {
    width: 9,
    borderRadius: 5,
    backgroundColor: HUD.sky,
    boxShadow: \`0 0 18px \${HUD.sky}\`,
    animationName: {default: wave, [REDUCED]: 'none'},
    animationDuration: '1.1s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  barStill: {animationName: 'none', height: 9, backgroundColor: HUD.good, boxShadow: \`0 0 18px \${HUD.good}\`},
  talkText: {fontSize: 42, lineHeight: '54px', fontWeight: 600, letterSpacing: '-0.015em', textWrap: 'balance', minHeight: 162},

  // ---- walk ----
  walk: {justifyContent: 'center', paddingInline: 24},
  walkTurn: {display: 'flex', alignItems: 'center', gap: 34},
  walkFar: {fontSize: 92, lineHeight: '96px', fontWeight: 600, letterSpacing: '-0.04em'},
  walkName: {marginBlockStart: 26, fontSize: 42, lineHeight: '52px', fontWeight: 600, letterSpacing: '-0.015em'},

  // ---- pair ----
  pair: {justifyContent: 'center', alignItems: 'center', textAlign: 'center'},
  pairSite: {marginBlockStart: 2, fontSize: 40, lineHeight: '52px', fontWeight: 600, color: HUD.sky},
  code: {display: 'flex', gap: 12, marginBlockStart: 38, marginBlockEnd: 38},
  codeCell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 80,
    height: 108,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: HUD.hair,
    fontFamily: 'var(--font-family-code)',
    fontSize: 60,
    fontWeight: 600,
  },
  codeSplit: {marginInlineStart: 18},
  codeDone: {borderColor: HUD.good, color: HUD.good},

  // ---- wristband ----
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
    minWidth: {default: 124, [PHONE]: 0},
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
  'M452 62C640 40 1010 36 1172 58C1240 68 1264 120 1252 220C1238 380 1200 520 1120 600C1050 668 900 690 760 688C600 686 490 650 436 560C390 480 372 320 378 180C380 110 400 68 452 62Z';
const BRIDGE = 'M210 96C260 78 340 78 390 96L392 210C360 176 330 164 300 164C270 164 240 176 208 210Z';
const ARM = 'M1240 60C1330 62 1440 66 1560 74V168C1450 160 1340 158 1230 176Z';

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

/** A wet street at dusk. Everything sits past the focus of the display. */
function Street() {
  const left = [[360, 60, 90], [440, 130, 84], [518, 40, 76], [588, 190, 60], [642, 240, 50]];
  const right = [[1170, 30, 110], [1080, 110, 96], [1002, 170, 82], [940, 90, 66], [888, 230, 56]];
  const lights = [
    [700, 408, 16, '#FF5A4D'], [744, 412, 13, '#FF7A5C'], [790, 404, 10, '#FF6A50'], [874, 410, 14, '#FFE3B0'],
    [930, 418, 19, '#FFF0CF'], [1004, 430, 26, '#FFE6B8'], [616, 424, 22, '#FF4F45'], [664, 330, 12, '#6FE0A8'],
    [1110, 300, 20, '#FFC46B'], [1150, 420, 30, '#FFB454'], [474, 330, 20, '#FFC46B'], [530, 380, 15, '#FFD9A0'],
  ] as const;
  return (
    <g>
      <defs>
        <linearGradient id={\`\${UID}-sky\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#101A38" />
          <stop offset="0.42" stopColor="#3A3A66" />
          <stop offset="0.6" stopColor="#A8626A" />
          <stop offset="0.68" stopColor="#E7A070" />
        </linearGradient>
        <linearGradient id={\`\${UID}-road\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7A5560" />
          <stop offset="0.3" stopColor="#2B2C42" />
          <stop offset="1" stopColor="#0C1020" />
        </linearGradient>
        <filter id={\`\${UID}-far\`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={\`\${UID}-glow\`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.500" />
        </filter>
      </defs>
      <rect x="340" y="0" width="960" height="740" fill={\`url(#\${UID}-sky)\`} />
      <g filter={\`url(#\${UID}-far)\`}>
        {left.map(([x, y, w]) => (
          <g key={x}>
            <rect x={x} y={y} width={w} height={440 - y} fill="#131A33" />
            {[0, 1, 2, 3, 4, 5].map(i => (
              <rect key={i} x={x + 12 + ((i * 31) % Math.max(12, w - 26))} y={y + 26 + i * 44} width="9" height="14" fill={i % 3 === 0 ? '#FFCF8A' : '#4A5480'} />
            ))}
          </g>
        ))}
        {right.map(([x, y, w]) => (
          <g key={x}>
            <rect x={x} y={y} width={w} height={440 - y} fill="#101730" />
            {[0, 1, 2, 3, 4, 5].map(i => (
              <rect key={i} x={x + 12 + ((i * 43) % Math.max(12, w - 26))} y={y + 34 + i * 42} width="9" height="14" fill={i % 2 === 0 ? '#FFCF8A' : '#414A75'} />
            ))}
          </g>
        ))}
        <path d="M340 440H1300V740H340Z" fill={\`url(#\${UID}-road)\`} />
        <path d="M340 440H640L420 740H340Z" fill="#171C31" />
        <path d="M1300 440H940L1210 740H1300Z" fill="#171C31" />
        {[0, 1, 2, 3].map(i => (
          <path key={i} d={\`M\${784 - i * 5} \${470 + i * 62}h\${10 + i * 10}l\${4 + i * 2} \${30 + i * 8}h-\${18 + i * 14}z\`} fill="#D9C7BE" opacity="0.35" />
        ))}
        {lights.map(([x, y, r, ink]) => (
          <ellipse key={\`\${x}r\`} cx={x} cy={y + 110} rx={r * 0.8} ry={r * 4} fill={ink} opacity="0.2" />
        ))}
      </g>
      <g filter={\`url(#\${UID}-glow)\`}>
        {lights.map(([x, y, r, ink]) => (
          <circle key={x} cx={x} cy={y} r={r} fill={ink} opacity="0.62" />
        ))}
      </g>
    </g>
  );
}

// ============= DISPLAY =============

type GlyphId = RowId;

function RowGlyph({id, isOn}: {id: GlyphId; isOn: boolean}) {
  const ink = isOn ? HUD.onFill : id === 'questions' ? HUD.warn : HUD.ink;
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.glyph)}>
      {id === 'questions' && (
        <>
          <path d="M10 14a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H27l-9 9v-9h-2a6 6 0 0 1-6-6z" />
          <path d="M28 16v9M28 31.500v.1" />
        </>
      )}
      {id === 'agents' && (
        <>
          <circle cx="28" cy="16" r="7" />
          <circle cx="15" cy="38" r="7" />
          <circle cx="41" cy="38" r="7" />
        </>
      )}
      {id === 'talk' && <path d="M12 23v10M20 15v26M28 9v38M36 17v22M44 23v10" />}
      {id === 'walk' && <path d="M44 46V28a8 8 0 0 0-8-8H12M22 9 11 20l11 11" />}
    </svg>
  );
}

function Ring({share, isWaiting}: {share: number; isWaiting: boolean}) {
  const around = 2 * Math.PI * 21;
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" fill="none" strokeWidth="6" strokeLinecap="round" {...stylex.props(s.glyph)}>
      <circle cx="28" cy="28" r="21" stroke={HUD.hair} />
      <circle cx="28" cy="28" r="21" stroke={isWaiting ? HUD.warn : HUD.sky} strokeDasharray={\`\${around * share} \${around}\`} transform="rotate(-90 28 28)" />
    </svg>
  );
}

function TopLine({title}: {title: string}) {
  return (
    <div {...stylex.props(s.top)}>
      <span>{title}</span>
      <span {...stylex.props(s.battery)}>
        84%
        <svg width="40" height="22" viewBox="0 0 40 22" aria-hidden="true" fill="none">
          <rect x="1.500" y="1.500" width="32" height="19" rx="6" stroke={HUD.dim} strokeWidth="2.500" />
          <rect x="6" y="6" width="20" height="10" rx="2.500" fill={HUD.dim} />
          <path d="M37.500 8v6" stroke={HUD.dim} strokeWidth="3" strokeLinecap="round" />
        </svg>
      </span>
    </div>
  );
}

const BAR_HEIGHTS = [34, 62, 96, 54, 112, 78, 118, 66, 100, 48, 82, 40];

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

function plural(n: number, one: string, many: string): string {
  return \`\${n} \${n === 1 ? one : many}\`;
}

export default function GlassesAmbientHome() {
  const [screen, setScreen] = useState<Screen>('home');
  const [focus, setFocus] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [isPaired, setIsPaired] = useState(false);
  const [heard, setHeard] = useState(0);

  const waiting = QUESTIONS.length - answered;
  const question = QUESTIONS[answered];

  const rows: {id: RowId; name: string; note: string}[] = [
    {
      id: 'questions',
      name: waiting > 0 ? \`\${plural(waiting, 'agent needs', 'agents need')} you\` : 'Nobody needs you',
      note: waiting > 0 ? QUESTIONS[answered].from : 'All answered',
    },
    {id: 'walk', name: \`\${WALK.event}, \${WALK.when}\`, note: WALK.rest},
    {id: 'agents', name: \`\${AGENTS.length} agents working\`, note: 'Usage report is nearly done'},
    {id: 'talk', name: 'Talk to Relay', note: 'Ask, or leave a note'},
  ];

  const go = (next: Screen, nextFocus = 0) => {
    setScreen(next);
    setFocus(nextFocus);
    setHeard(0);
    if (next === 'pair') setIsPaired(false);
  };

  useEffect(() => {
    if (!isPaired || screen !== 'pair') return undefined;
    const timer = window.setTimeout(() => go('home'), 1500);
    return () => window.clearTimeout(timer);
  }, [isPaired, screen]);

  const words = HEARD.split(' ');
  useEffect(() => {
    if (screen !== 'talk' || heard > words.length) return undefined;
    const timer = window.setTimeout(() => setHeard(heard + 1), heard === 0 ? 700 : heard === words.length ? 900 : 230);
    return () => window.clearTimeout(timer);
  }, [screen, heard, words.length]);

  const answer = () => {
    setAnswered(answered + 1);
    setFocus(0);
  };

  const pinch = (at = focus) => {
    if (screen === 'pair') setIsPaired(true);
    else if (screen === 'rest') go('home');
    else if (screen === 'home') go(rows[at].id);
    else if (screen === 'questions' && question) answer();
    else if (screen === 'talk' && heard > words.length) setHeard(0);
    else go('home', rows.findIndex(row => row.id === screen));
  };
  const back = () => {
    if (screen === 'home') go('rest');
    else if (screen !== 'rest') go('home', Math.max(0, rows.findIndex(row => row.id === screen)));
  };
  const swipe = (by: number) => {
    if (screen === 'rest') go('home');
    else if (screen === 'home') setFocus(Math.min(rows.length - 1, Math.max(0, focus + by)));
    else if (screen === 'questions') setFocus(focus === 0 ? 1 : 0);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        if (target.closest('[role="radiogroup"]')) return;
        swipe(-1);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        if (target.closest('[role="radiogroup"]')) return;
        swipe(1);
      } else if (event.key === 'Enter' && !target.closest('button')) pinch();
      else if (event.key === 'Escape') back();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isDone = heard > words.length;
  const tab = screen === 'pair' || screen === 'rest' ? screen : 'home';

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <Heading level={1} xstyle={s.title}>
                Relay for glasses
              </Heading>
              <SegmentedControl label="Screen" value={tab} onChange={value => go(value as Screen)}>
                <SegmentedControlItem value="pair" label="Pair" />
                <SegmentedControlItem value="rest" label="Rest" />
                <SegmentedControlItem value="home" label="Home" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Glasses">
            <div {...stylex.props(s.body)}>
              <Glasses world={<Street />} label="Glasses display">
                {screen === 'rest' && (
                  <div {...stylex.props(s.screen, s.rest)}>
                    <div {...stylex.props(s.restTime)}>{TIME}</div>
                    <div {...stylex.props(s.restDay)}>{DAY}, 61°</div>
                    <div {...stylex.props(s.restCall)}>
                      <span {...stylex.props(s.restDot, waiting === 0 && s.restDotCalm)} />
                      {waiting > 0 ? \`\${plural(waiting, 'agent needs', 'agents need')} you\` : 'All quiet'}
                    </div>
                  </div>
                )}

                {screen === 'home' && (
                  <div {...stylex.props(s.screen, s.list)}>
                    <TopLine title={TIME} />
                    <div {...stylex.props(s.rows)}>
                      {rows.map((row, i) => (
                        <button
                          key={row.id}
                          type="button"
                          aria-current={i === focus || undefined}
                          onMouseEnter={() => setFocus(i)}
                          onFocus={() => setFocus(i)}
                          onClick={() => pinch(i)}
                          {...stylex.props(s.row, i === focus && s.rowOn)}>
                          <RowGlyph id={row.id} isOn={i === focus} />
                          <span>
                            <span {...stylex.props(s.rowName)}>{row.name}</span>
                            <span {...stylex.props(s.rowNote, i === focus && s.rowNoteOn)}>{row.note}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {screen === 'questions' && question && (
                  <div key={question.id} {...stylex.props(s.screen, s.ask)}>
                    <div {...stylex.props(s.askFrom)}>{question.from}</div>
                    <div {...stylex.props(s.askText)}>{question.text}</div>
                    <div {...stylex.props(s.answers)}>
                      {[question.yes, question.no].map((label, i) => (
                        <button key={label} type="button" onMouseEnter={() => setFocus(i)} onFocus={() => setFocus(i)} onClick={answer} {...stylex.props(s.answer, i === focus && s.answerOn)}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {screen === 'questions' && !question && (
                  <div {...stylex.props(s.screen, s.calm)}>
                    <svg width="96" height="96" viewBox="0 0 56 56" aria-hidden="true" fill="none" stroke={HUD.good} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="28" cy="28" r="22" />
                      <path d="m18 29 7 7 13-15" />
                    </svg>
                    <div {...stylex.props(s.calmText)}>Nobody needs you</div>
                  </div>
                )}

                {screen === 'agents' && (
                  <div {...stylex.props(s.screen, s.list)}>
                    <TopLine title="Agents" />
                    {AGENTS.map((agent, i) => {
                      const isWaiting = agent.isWaiting && waiting === QUESTIONS.length;
                      return (
                        <div key={agent.name} {...stylex.props(s.agent)}>
                          <Ring share={agent.share} isWaiting={isWaiting} />
                          <span>
                            <span {...stylex.props(s.rowName)}>{agent.name}</span>
                            <span {...stylex.props(s.rowNote)}>{i === 0 && !isWaiting ? 'Going out now' : agent.doing}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {screen === 'talk' && (
                  <div {...stylex.props(s.screen, s.talk)}>
                    <div {...stylex.props(s.bars)} aria-hidden="true">
                      {BAR_HEIGHTS.map((height, i) => (
                        <span key={i} {...stylex.props(s.barBase, s.barSize(\`\${height}px\`, \`\${i * -0.13}s\`), isDone && s.barStill)} />
                      ))}
                    </div>
                    <div {...stylex.props(s.talkText)} aria-live="polite">
                      {heard === 0 ? 'Listening' : isDone ? 'I will remind you when you get home' : words.slice(0, heard).join(' ')}
                    </div>
                  </div>
                )}

                {screen === 'walk' && (
                  <div {...stylex.props(s.screen, s.walk)}>
                    <div {...stylex.props(s.walkTurn)}>
                      <svg width="150" height="150" viewBox="0 0 56 56" aria-hidden="true" fill="none" stroke={HUD.sky} strokeWidth="6.500" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M43 49V29a9 9 0 0 0-9-9H10M21 8 9 20l12 12" />
                      </svg>
                      <span {...stylex.props(s.walkFar)}>{WALK.far}</span>
                    </div>
                    <div {...stylex.props(s.walkName)}>{WALK.turn}</div>
                    <div {...stylex.props(s.restDay)}>{WALK.rest}</div>
                  </div>
                )}

                {screen === 'pair' && (
                  <div {...stylex.props(s.screen, s.pair)}>
                    <div {...stylex.props(s.restDay)}>{isPaired ? 'Paired with' : 'On your phone, go to'}</div>
                    <div {...stylex.props(s.pairSite)}>{isPaired ? 'Dana Okafor' : 'relay.example/pair'}</div>
                    <div {...stylex.props(s.code)} role="img" aria-label={\`Code \${CODE.join(' ')}\`}>
                      {CODE.map((letter, i) => (
                        <span key={letter} {...stylex.props(s.codeCell, i === 3 && s.codeSplit, isPaired && s.codeDone)}>
                          {letter}
                        </span>
                      ))}
                    </div>
                    <div {...stylex.props(s.restDay)}>{isPaired ? 'Opening home' : 'Good for 10 minutes'}</div>
                  </div>
                )}
              </Glasses>

              <div {...stylex.props(s.band)} role="group" aria-label="Wristband gestures">
                <button type="button" {...stylex.props(s.key)} onClick={() => swipe(-1)}>
                  <Icon icon={ChevronUpIcon} size="sm" />
                  Up
                </button>
                <button type="button" {...stylex.props(s.key)} onClick={() => swipe(1)}>
                  <Icon icon={ChevronDownIcon} size="sm" />
                  Down
                </button>
                <button type="button" {...stylex.props(s.key)} onClick={() => pinch()}>
                  <PinchGlyph />
                  Pinch
                </button>
                <button type="button" {...stylex.props(s.key)} onClick={back}>
                  <Icon icon={CornerUpLeftIcon} size="sm" />
                  Back
                </button>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};