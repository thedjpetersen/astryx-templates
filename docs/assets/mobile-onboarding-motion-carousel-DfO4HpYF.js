var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Switchback, Onboarding: one walk from the trailhead to the summit, told in four
 * pages of a single landscape.
 *
 * Frame: full-height scene | a native scroll-snap pager over it | text, dots and
 * the main button at the bottom. After the last page the summit takes the screen
 * and the first hike is suggested.
 *
 * Everything on the scene is worked out from one number, how far the pager has
 * scrolled. The hills slide at their own speeds, the sun crosses the sky, the
 * light changes, and the hiker follows the trail. Swiping, the button, the dots
 * and the arrow keys all move the same pager.
 *
 * Responsive contract: one 430px column at every width, full height. The scene
 * is anchored to the bottom of its area, so short phones lose sky, not trail.
 *
 * Motion: the scene only moves with your finger. With reduced motion on, pages
 * change at once and nothing drifts.
 *
 * Color policy: the scene has its own day and night palette. Everything below it
 * uses tokens and one pine green.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, ChevronLeftIcon, ClockIcon, MountainIcon, RouteIcon} from 'lucide-react';

// ============= DATA =============

type Pace = 'easy' | 'half' | 'summit';

const PAGES = [
  {
    title: 'Find a trail that fits today',
    body: 'Tell us how long you have. Switchback shows what you can walk and be home for dinner.',
  },
  {
    title: 'Keep going without signal',
    body: 'The map is on your phone before you leave, with every turn and every water stop.',
  },
  {
    title: 'Know when to turn back',
    body: 'We watch your pace and the sunset, and tell you while there’s still light to get down.',
  },
  {title: 'How far do you like to go?', body: ''},
];

const PACES: {
  id: Pace;
  name: string;
  note: string;
  trail: string;
  miles: string;
  climb: string;
  time: string;
}[] = [
  {
    id: 'easy',
    name: 'An easy hour',
    note: 'Flat paths, 2 to 3 miles',
    trail: 'Heron Pond Loop',
    miles: '2.4 mi',
    climb: '120 ft',
    time: '1 hr',
  },
  {
    id: 'half',
    name: 'Half a day',
    note: 'Some climbing, 5 to 7 miles',
    trail: 'Fern Hollow to the falls',
    miles: '5.8 mi',
    climb: '940 ft',
    time: '3 hr',
  },
  {
    id: 'summit',
    name: 'All the way up',
    note: 'Steep, 8 miles or more',
    trail: 'Kestrel Peak by the north ridge',
    miles: '9.6 mi',
    climb: '2,850 ft',
    time: '6 hr',
  },
];

const LAST = PAGES.length - 1;

// ============= SCENE =============

/** The trail runs across all four pages. Each page is 390 wide. */
const TRAIL: [number, number][] = [
  [60, 424],
  [130, 408],
  [210, 416],
  [300, 392],
  [390, 372],
  [450, 380],
  [560, 350],
  [640, 330],
  [700, 338],
  [790, 300],
  [860, 270],
  [930, 282],
  [1000, 250],
  [1080, 214],
  [1150, 222],
  [1220, 176],
  [1290, 140],
  [1365, 92],
];
const STOPS = [2, 6, 11, 17];

function smooth(points: [number, number][]): string {
  return points.reduce((path, [x, y], i) => {
    if (i === 0) return \`M\${x} \${y}\`;
    const [px, py] = points[i - 1];
    const mid = (px + x) / 2;
    return \`\${path}C\${mid} \${py} \${mid} \${y} \${x} \${y}\`;
  }, '');
}

/** Where the hiker is, and how far along the points that is, for a scroll of 0 to 3. */
function hikerAt(progress: number): [number, number] {
  const page = Math.min(LAST - 1, Math.floor(progress));
  const at = STOPS[page] + (STOPS[page + 1] - STOPS[page]) * (progress - page);
  const from = Math.min(TRAIL.length - 2, Math.floor(at));
  const t = at - from;
  const [ax, ay] = TRAIL[from];
  const [bx, by] = TRAIL[from + 1];
  const ease = t * t * (3 - 2 * t);
  return [ax + (bx - ax) * t, ay + (by - ay) * ease];
}

const TREES: [number, number, number][] = [
  [18, 452, 1.5],
  [96, 446, 1.1],
  [262, 440, 1.3],
  [342, 424, 1],
  [420, 420, 1.2],
  [506, 404, 1],
  [530, 402, 0.8],
  [604, 384, 1.1],
  [748, 362, 0.9],
  [826, 336, 1],
  [896, 332, 0.75],
  [962, 316, 0.8],
];

function Tree({x, y, size}: {x: number; y: number; size: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${size})\`}>
      <path d="M0 0V-12" stroke="var(--trunk)" strokeWidth="5" />
      <path d="M0 -70L17 -36H9L23 -8H-23L-9 -36H-17Z" fill="var(--pine)" />
      <path d="M0 -70L17 -36H9L23 -8H0Z" fill="var(--pine-shade)" />
    </g>
  );
}

function Hiker({x, y, isUp}: {x: number; y: number; isUp: boolean}) {
  return (
    <g transform={\`translate(\${x} \${y - 3})\`}>
      <ellipse cx="0" cy="3" rx="13" ry="3.5" fill="#000000" opacity="0.18" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-1 -20L-8 0M-1 -20L7 -11L6 1" stroke="var(--hiker-legs)" strokeWidth="5.5" />
        <path d="M0 -36L-1 -21" stroke="var(--hiker)" strokeWidth="12" />
        <path
          d={isUp ? 'M1 -38L13 -54M-1 -38L-12 -53' : 'M1 -35L10 -26L17 -29'}
          stroke="var(--hiker)"
          strokeWidth="4.5"
        />
        {!isUp && <path d="M17 -34L20 1" stroke="var(--hiker-legs)" strokeWidth="2" />}
      </g>
      <rect x="-14" y="-41" width="10" height="18" rx="4.5" fill="var(--pack)" />
      <circle cx="2" cy="-49" r="6.5" fill="var(--skin)" />
      <path d="M-5.5 -50.5C-5 -58 9 -58 9 -50.5L13 -50Z" fill="var(--pack)" />
    </g>
  );
}

/** Close to the lens, so they pass quickest. */
const CLOSE: [number, number, number][] = [
  [350, 560, 2.7],
  [402, 580, 2.2],
  [742, 556, 2.4],
  [830, 584, 3],
  [1130, 572, 2.6],
  [1196, 590, 2.1],
];

function Scene({progress, isDone}: {progress: number; isDone: boolean}) {
  const [hx, hy] = hikerAt(progress);
  const shift = progress * 390;
  const far = (speed: number) => \`translate(\${-shift * speed} 0)\`;
  const share = progress / LAST;
  const sunX = 70 + share * 250;
  const sunY = 146 - Math.sin(Math.PI * (0.12 + share * 0.8)) * 104;
  const camera = Math.max(0, 300 - hy) * 0.72;
  return (
    <svg
      viewBox="0 -140 390 640"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      {...stylex.props(s.scene)}>
      <defs>
        <linearGradient id="sb-morning" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-a)" />
          <stop offset="1" stopColor="var(--sky-b)" />
        </linearGradient>
        <linearGradient id="sb-evening" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--eve-a)" />
          <stop offset="0.75" stopColor="var(--eve-b)" />
        </linearGradient>
        <clipPath id="sb-walked">
          <rect x="0" y="-300" width={hx} height="1000" />
        </clipPath>
      </defs>
      <rect y="-400" width="390" height="900" fill="url(#sb-morning)" />
      <rect
        y="-400"
        width="390"
        height="900"
        fill="url(#sb-evening)"
        opacity={Math.max(0, (share - 0.3) / 0.7)}
      />
      <g fill="var(--star)">
        {[40, 92, 150, 205, 262, 318, 356, 120, 236, 300].map((x, i) => (
          <circle key={x} cx={x} cy={-70 + ((i * 47) % 210)} r={i % 3 === 0 ? 1.8 : 1.2} />
        ))}
      </g>
      <circle cx={sunX} cy={sunY} r="46" fill="var(--sun)" opacity="0.2" />
      <circle cx={sunX} cy={sunY} r="29" fill="var(--sun)" />

      <g transform={\`translate(0 \${camera * 0.2})\`}>
        <g transform={far(0.12)}>
          <path
            d="M-20 330L70 214L128 268L214 158L292 252L352 206L450 300L560 190L640 290L700 330V700H-20Z"
            fill="var(--range-far)"
          />
          <path
            d="M214 158L244 194L226 188L212 202L196 184ZM560 190L588 225L568 216L552 230L540 217Z"
            fill="var(--snow)"
          />
        </g>
      </g>
      <g transform={\`translate(0 \${camera * 0.45})\`}>
        <g transform={far(0.34)}>
          <path
            d="M-20 372C60 312 120 330 190 300C270 266 330 322 410 304C500 284 560 236 640 262C740 294 800 262 900 300V760H-20Z"
            fill="var(--range-mid)"
          />
        </g>
      </g>
      <g transform={\`translate(0 \${camera})\`}>
        <g transform={far(1)}>
          <path
            d="M1010 330C1090 260 1150 262 1220 196C1280 140 1320 110 1366 92C1410 108 1450 150 1500 182C1560 220 1600 250 1660 270V900H1010Z"
            fill="var(--peak)"
          />
          <path
            d="M1366 92C1410 108 1450 150 1500 182C1560 220 1600 250 1660 270V900H1440C1470 640 1330 330 1366 92Z"
            fill="var(--peak-shade)"
          />
          <path
            d="M1366 92C1392 101 1418 122 1444 144L1420 141L1404 156L1386 138L1366 156L1350 132L1322 136C1338 118 1352 100 1366 92Z"
            fill="var(--snow)"
          />
          <path
            d="M-60 428C40 396 120 412 210 418C320 412 380 366 460 380C560 380 640 324 710 338C810 330 850 264 930 284C1010 276 1070 210 1150 224C1220 220 1260 250 1330 330C1420 420 1500 480 1600 500V1000H-60Z"
            fill="var(--meadow)"
          />
          <path
            d="M-60 470C60 440 160 462 260 452C380 440 430 418 540 418C680 414 760 372 860 360C960 350 1040 330 1130 352C1220 376 1300 470 1600 560V1000H-60Z"
            fill="var(--meadow-low)"
          />
          <path
            d={smooth(TRAIL)}
            fill="none"
            stroke="var(--trail)"
            strokeWidth="5"
            strokeDasharray="1 11"
            strokeLinecap="round"
          />
          <path
            d={smooth(TRAIL)}
            fill="none"
            stroke="var(--walked)"
            strokeWidth="5"
            strokeLinecap="round"
            clipPath="url(#sb-walked)"
          />
          {TREES.map(([x, y, size]) => (
            <Tree key={x} x={x} y={y} size={size} />
          ))}
          <g transform="translate(168 404)">
            <path d="M0 6V-44" stroke="var(--trunk)" strokeWidth="6" strokeLinecap="round" />
            <path d="M-20 -46H16L27 -36L16 -26H-20Z" fill="var(--sign)" />
            <path d="M-12 -36H10" stroke="var(--sign-text)" strokeWidth="3" strokeLinecap="round" />
          </g>
          <path
            d="M556 372C590 360 616 372 652 366C640 384 604 398 566 392C548 388 542 378 556 372Z"
            fill="var(--water)"
          />
          <g transform="translate(1385 92)">
            <path d="M0 8V-46" stroke="var(--trunk)" strokeWidth="3.5" strokeLinecap="round" />
            <path
              d="M1 -46L28 -37L1 -27Z"
              fill="var(--pack)"
              {...stylex.props(s.flag, isDone && s.flagUp)}
            />
          </g>
          <Hiker x={hx} y={hy} isUp={isDone} />
        </g>
        <g transform={far(1.45)}>
          {CLOSE.map(([x, y, size]) => (
            <Tree key={x} x={x} y={y} size={size} />
          ))}
        </g>
      </g>
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #12171A)',
  '--color-background-body': 'light-dark(#E6ECE9, #080B0C)',
  '--color-accent': 'light-dark(#1E5B47, #8FD9B6)',
  '--color-text-accent': 'light-dark(#1E5B47, #8FD9B6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C2A1F)',
  '--color-accent-muted': 'light-dark(#E3F1EA, #1D3A30)',
  '--sky-a': 'light-dark(#8CC9E8, #101B33)',
  '--sky-b': 'light-dark(#E4F4F6, #2B4164)',
  '--eve-a': 'light-dark(#5E6FB5, #0A0F22)',
  '--eve-b': 'light-dark(#FFC79A, #4A3560)',
  '--sun': 'light-dark(#FFF0B8, #EDEFF7)',
  '--star': 'light-dark(transparent, #C9D4F0)',
  '--range-far': 'light-dark(#A9C6D6, #33476B)',
  '--range-mid': 'light-dark(#86B3AE, #26425A)',
  '--snow': 'light-dark(#FFFFFF, #B9C8E2)',
  '--peak': 'light-dark(#8E93A8, #46536F)',
  '--peak-shade': 'light-dark(#74798F, #364159)',
  '--meadow': 'light-dark(#6FAE74, #1F4C46)',
  '--meadow-low': 'light-dark(#4C9163, #173A38)',
  '--trail': 'light-dark(#EEF6DC, #7FA59B)',
  '--walked': 'light-dark(#FFF6D6, #FFD98A)',
  '--pine': 'light-dark(#2A6B50, #12332F)',
  '--pine-shade': 'light-dark(#1F5541, #0C2623)',
  '--trunk': 'light-dark(#6B4A35, #4A382E)',
  '--sign': 'light-dark(#C98A4B, #A5713E)',
  '--sign-text': 'light-dark(#FFF3DE, #F3DEBF)',
  '--water': 'light-dark(#A9DDF0, #3C6A92)',
  '--hiker': '#E8553A',
  '--hiker-legs': 'light-dark(#26324A, #8FA0C4)',
  '--pack': '#F5B431',
  '--skin': '#C98A66',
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
  grow: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  block: {display: 'block'},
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
});

const s = stylex.create({
  stage: {
    position: 'relative',
    flexGrow: 1,
    flexShrink: 1,
    minHeight: '110px',
    overflow: 'hidden',
    backgroundColor: 'var(--sky-b)',
  },
  scene: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  flag: {
    transformBox: 'fill-box',
    transformOrigin: '0% 50%',
    transform: 'scaleX(0)',
    transitionProperty: 'transform',
    transitionDuration: {default: '520ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 1.4, 0.4, 1)',
    transitionDelay: '260ms',
  },
  flagUp: {transform: 'scaleX(1)'},
  top: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    zIndex: 3,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInline: '12px',
    paddingBlockStart: 'max(10px, env(safe-area-inset-top))',
    pointerEvents: 'none',
  },
  chip: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--canvas)',
    fontSize: '15px',
    fontWeight: 600,
    boxShadow: 'var(--shadow-low)',
    pointerEvents: 'auto',
    transitionProperty: 'opacity',
    transitionDuration: '180ms',
  },
  chipBack: {paddingInline: 0, width: '44px', justifyContent: 'center'},
  gone: {opacity: 0, visibility: 'hidden', pointerEvents: 'none'},
  pager: {
    position: 'absolute',
    inset: 0,
    zIndex: 2,
    display: 'flex',
    overflowX: 'auto',
    overflowY: 'hidden',
    scrollSnapType: 'x mandatory',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    outlineWidth: {default: '0px', ':focus-visible': '3px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--canvas)',
    outlineOffset: '-6px',
  },
  panel: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    paddingInline: '24px',
    paddingBlockStart: '26px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
  },
  page: {
    width: '100%',
    height: '100%',
    flexShrink: 0,
    scrollSnapAlign: 'start',
    scrollSnapStop: 'always',
  },
  // Room for focus rings at the sides, clipped at the bottom while pages change.
  copy: {position: 'relative', marginInline: '-4px', marginBlockStart: '-4px', overflow: 'hidden'},
  words: {
    position: 'absolute',
    insetInline: '4px',
    insetBlockStart: '4px',
    transitionProperty: 'opacity, transform',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  wordsOff: {opacity: 0, visibility: 'hidden', transform: 'translateY(8px)'},
  lead: {
    margin: 0,
    marginBlockStart: '10px',
    fontSize: '17px',
    lineHeight: '25px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  paces: {display: 'flex', flexDirection: 'column', gap: '8px', marginBlockStart: '14px'},
  pace: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '60px',
    paddingInline: '16px',
    borderRadius: '18px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  paceOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent-muted)'},
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-on-accent)',
  },
  tickOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)'},
  dots: {display: 'flex', justifyContent: 'center', marginBlock: '14px 10px'},
  dotTap: {display: 'grid', placeItems: 'center', width: '32px', height: '32px'},
  dot: {
    height: '8px',
    borderRadius: '4px',
    backgroundColor: 'var(--color-accent)',
  },
  big: {height: '54px', borderRadius: '27px', fontSize: '17px', fontWeight: 600},
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    marginBlock: '20px 22px',
    paddingBlock: '16px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-accent-muted)',
  },
  fact: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    fontSize: '17px',
    lineHeight: '22px',
    fontWeight: 700,
  },
  again: {marginBlockStart: '8px'},
});

// ============= PAGE =============

export default function MobileOnboardingMotionCarousel() {
  const pager = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [pace, setPace] = useState<Pace | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const isReduced = useMediaQuery('(prefers-reduced-motion: reduce)');

  const page = Math.round(progress);
  const seen = isReduced ? page : progress;
  const chosen = PACES.find(each => each.id === pace);

  const go = (to: number) => {
    const el = pager.current;
    if (!el) return;
    const next = Math.min(LAST, Math.max(0, to));
    el.scrollTo({left: next * el.clientWidth, behavior: isReduced ? 'auto' : 'smooth'});
  };

  // The text area is as tall as the page in view, and in between while you swipe.
  const words = useRef<(HTMLDivElement | null)[]>([]);
  const [heights, setHeights] = useState<number[]>([150, 150, 150, 290]);
  useEffect(() => {
    if (isDone) return;
    const observer = new ResizeObserver(() =>
      setHeights(now => {
        const next = words.current.map(el => el?.offsetHeight ?? 0);
        return next.every((height, i) => height === now[i]) ? now : next;
      }),
    );
    words.current.forEach(el => el && observer.observe(el));
    return () => observer.disconnect();
  }, [isDone]);
  const from = Math.min(LAST - 1, Math.floor(seen));
  const height = heights[from] + (heights[from + 1] - heights[from]) * (seen - from);

  // A resize keeps the page you were on instead of the pixel you were on.
  const current = useRef(0);
  current.current = page;
  useEffect(() => {
    const el = pager.current;
    if (!el) return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      // The height changes while you swipe. Only a new width moves the pages.
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      el.scrollLeft = current.current * width;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const main = isDone
    ? isSaved
      ? 'Saved for later'
      : 'Save this trail'
    : page < LAST
      ? 'Next'
      : chosen
        ? 'Find my first trail'
        : 'Pick one to go on';

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <main {...stylex.props(shell.phone)}>
        <div {...stylex.props(s.stage)}>
          <Scene progress={seen} isDone={isDone} />
          <div
            ref={pager}
            role="region"
            aria-label="Introduction"
            aria-roledescription="carousel"
            tabIndex={isDone ? -1 : 0}
            onScroll={event => {
              const el = event.currentTarget;
              if (el.clientWidth > 0) setProgress(el.scrollLeft / el.clientWidth);
            }}
            onKeyDown={event => {
              if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
              event.preventDefault();
              go(page + (event.key === 'ArrowRight' ? 1 : -1));
            }}
            {...stylex.props(s.pager)}
            style={isDone ? {pointerEvents: 'none'} : undefined}>
            {PAGES.map((each, i) => (
              <div
                key={each.title}
                role="group"
                aria-roledescription="page"
                aria-label={\`\${i + 1} of \${PAGES.length}: \${each.title}\`}
                {...stylex.props(s.page)}
              />
            ))}
          </div>
          <div {...stylex.props(s.top)}>
            <button
              type="button"
              aria-label="Back"
              onClick={() => (isDone ? setIsDone(false) : go(page - 1))}
              {...stylex.props(shell.tap, s.chip, s.chipBack, page === 0 && s.gone)}>
              <Icon icon={ChevronLeftIcon} size="md" />
            </button>
            <button
              type="button"
              onClick={() => go(LAST)}
              {...stylex.props(shell.tap, s.chip, page === LAST && s.gone)}>
              Skip
            </button>
          </div>
        </div>

        <section {...stylex.props(s.panel)}>
          {isDone && chosen ? (
            <div aria-live="polite">
              <Heading level={1} xstyle={shell.h1}>
                Start with {chosen.trail}
              </Heading>
              <div {...stylex.props(s.facts)}>
                <span {...stylex.props(s.fact)}>
                  <Icon icon={RouteIcon} size="md" color="accent" />
                  {chosen.miles}
                </span>
                <span {...stylex.props(s.fact)}>
                  <Icon icon={MountainIcon} size="md" color="accent" />
                  {chosen.climb}
                </span>
                <span {...stylex.props(s.fact)}>
                  <Icon icon={ClockIcon} size="md" color="accent" />
                  {chosen.time}
                </span>
              </div>
            </div>
          ) : (
            <>
              <div {...stylex.props(s.copy)} style={{height: height + 8}}>
                {PAGES.map((each, i) => (
                  <div
                    key={each.title}
                    ref={el => {
                      words.current[i] = el;
                    }}
                    aria-hidden={i !== page}
                    {...stylex.props(s.words, i !== page && s.wordsOff)}>
                    <Heading level={i === 0 ? 1 : 2} xstyle={shell.h1}>
                      {each.title}
                    </Heading>
                    {i < LAST ? (
                      <p {...stylex.props(s.lead)}>{each.body}</p>
                    ) : (
                      <div role="radiogroup" aria-label={each.title} {...stylex.props(s.paces)}>
                        {PACES.map(({id, name, note}) => (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={pace === id}
                            tabIndex={i === page ? 0 : -1}
                            onClick={() => setPace(id)}
                            {...stylex.props(shell.tap, s.pace, pace === id && s.paceOn)}>
                            <span {...stylex.props(shell.grow)}>
                              <span {...stylex.props(shell.strong, shell.block)}>{name}</span>
                              <span {...stylex.props(shell.note, shell.block)}>{note}</span>
                            </span>
                            <span {...stylex.props(s.tick, pace === id && s.tickOn)}>
                              {pace === id && <Icon icon={CheckIcon} size="sm" />}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div {...stylex.props(s.dots)}>
                {PAGES.map((each, i) => {
                  const near = Math.max(0, 1 - Math.abs(seen - i));
                  return (
                    <button
                      key={each.title}
                      type="button"
                      aria-label={\`Page \${i + 1}\`}
                      aria-current={i === page ? 'step' : undefined}
                      onClick={() => go(i)}
                      {...stylex.props(shell.tap, s.dotTap)}>
                      <span
                        {...stylex.props(s.dot)}
                        style={{width: 8 + near * 16, opacity: 0.28 + near * 0.72}}
                      />
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <Button
            label={main}
            variant="primary"
            width="100%"
            icon={isDone && isSaved ? <Icon icon={CheckIcon} size="md" /> : undefined}
            isDisabled={page === LAST && !chosen}
            xstyle={s.big}
            onClick={() => {
              if (isDone) {
                setIsSaved(now => !now);
              } else if (page < LAST) go(page + 1);
              else {
                setIsSaved(false);
                setIsDone(true);
              }
            }}
          />
        </section>
      </main>
    </div>
  );
}
`;export{e as default};