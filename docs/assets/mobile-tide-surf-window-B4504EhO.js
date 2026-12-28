var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ebbline: choosing when to surf. The sea on the screen is the tide, left is
 * sunrise and right is dark, and you set two buoys on the water.
 *
 * Frame: the day as one seascape with the score in the sky | tide, swell and wind
 * for the hours between the buoys | the other breaks for the same hours, best
 * first | dock.
 *
 * One pair of times drives everything. The score is the average of the half hours
 * between the buoys at the chosen break, and the list below is the same sum done
 * for every break, so it reorders as you drag.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome. The seascape is a picture: a bright day in
 * light mode, a moonlit one in dark mode.
 *
 * Fixture policy: one fixed Saturday. No clock is read.
 */

import {useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, WavesIcon} from 'lucide-react';

// ============= DATA =============

const FIRST = 5;
const LAST = 21;

/** Tide in feet, on the hour, 5 AM to 9 PM. */
const TIDE = [1.2, 1.7, 2.5, 3.4, 4.3, 5.0, 5.4, 5.3, 4.8, 4.0, 3.0, 2.1, 1.5, 1.3, 1.6, 2.4, 3.3];
/** Swell in feet and wind in mph, same hours. The wind turns onshore at 11. */
const SWELL = [4.1, 4.2, 4.4, 4.4, 4.2, 4.0, 3.8, 3.6, 3.5, 3.4, 3.4, 3.5, 3.6, 3.8, 3.9, 3.9, 3.8];
const WIND = [4, 4, 5, 6, 6, 7, 9, 12, 14, 15, 15, 14, 12, 10, 8, 6, 5];

type Spot = {id: string; name: string; about: string; miles: number; scores: number[]};

/** Each score covers one hour, starting at 5 AM. */
const SPOTS: Spot[] = [
  {id: 'cold', name: 'Cold Point', about: 'Long right off the headland', miles: 4, scores: [70, 88, 92, 96, 84, 72, 60, 57, 58, 50, 48, 55, 64, 68, 66, 40]},
  {id: 'pier', name: 'Pier South', about: 'Punchy, better with some water', miles: 6, scores: [48, 58, 70, 82, 90, 92, 80, 66, 60, 52, 44, 40, 42, 46, 50, 34]},
  {id: 'ferry', name: 'Ferry Flats', about: 'Soft and forgiving at low tide', miles: 11, scores: [52, 50, 48, 46, 42, 40, 44, 50, 58, 68, 78, 86, 90, 88, 80, 52]},
  {id: 'mouth', name: 'River Mouth', about: 'Fast sandbar, watch the rip', miles: 9, scores: [62, 74, 80, 78, 70, 58, 46, 40, 38, 42, 52, 64, 74, 78, 72, 46]},
  {id: 'cove', name: 'Smugglers Cove', about: 'Tucked out of the west wind', miles: 18, scores: [40, 46, 54, 62, 70, 76, 80, 82, 80, 76, 70, 62, 56, 52, 48, 30]},
];

const CREW = ['Noor', 'Teddy', 'Mika', 'Jules'];

// ============= ARITHMETIC =============

function scoreOf(spot: Spot, start: number, end: number): number {
  let sum = 0;
  let count = 0;
  for (let time = start; time < end; time += 0.5) {
    sum += spot.scores[Math.min(spot.scores.length - 1, Math.floor(time) - FIRST)];
    count += 1;
  }
  return Math.round(sum / count);
}

function at(list: number[], time: number): number {
  const index = Math.min(list.length - 2, Math.max(0, Math.floor(time) - FIRST));
  const share = time - FIRST - index;
  // A curve through the hourly readings, so the water has no corners.
  const [a, b, c, d] = [-1, 0, 1, 2].map(step => list[Math.min(list.length - 1, Math.max(0, index + step))]);
  return (
    b +
    0.5 * share * (c - a + share * (2 * a - 5 * b + 4 * c - d + share * (3 * (b - c) + d - a)))
  );
}

function bestStart(spot: Spot, length: number): number {
  let best = FIRST + 0.5;
  for (let start = FIRST + 0.5; start + length <= LAST - 0.5; start += 0.5) {
    if (scoreOf(spot, start, start + length) > scoreOf(spot, best, best + length)) best = start;
  }
  return best;
}

function clock(time: number, hasHalf = true): string {
  const hour = Math.floor(time);
  return \`\${hour > 12 ? hour - 12 : hour}\${time % 1 === 0 ? '' : ':30'}\${hasHalf ? (hour < 12 ? ' AM' : ' PM') : ''}\`;
}

function span(start: number, end: number): string {
  return start < 12 === end < 12 ? \`\${clock(start, false)} to \${clock(end)}\` : \`\${clock(start)} to \${clock(end)}\`;
}

function names(list: string[]): string {
  return list.join(', ').replace(/, ([^,]*)$/, ' and $1');
}

function verdict(score: number): string {
  if (score >= 85) return 'Go';
  if (score >= 70) return 'Worth it';
  if (score >= 55) return 'It’ll do';
  return 'Stay in bed';
}

// ============= SEASCAPE =============

const SEA = {width: 390, height: 410};
const EDGE = 14;

function seaX(time: number): number {
  return EDGE + ((time - FIRST) / (LAST - FIRST)) * (SEA.width - EDGE * 2);
}

function seaY(time: number): number {
  return 332 - at(TIDE, time) * 20;
}

function water(from: number, to: number, drop = 0): string {
  const points: string[] = [];
  for (let time = from; time <= to + 0.001; time += 0.25) points.push(\`\${seaX(time).toFixed(1)} \${(seaY(time) + drop).toFixed(1)}\`);
  return points.join('L');
}

const SURFACE = \`M0 \${seaY(FIRST)}L\${water(FIRST, LAST)}L390 \${seaY(LAST) - 7}\`;

function Buoy({color}: {color: string}) {
  return (
    <svg width="40" height="58" viewBox="0 0 40 58" aria-hidden="true">
      <path d="M20 4V14" stroke="#5B2A1C" strokeWidth="2.400" />
      <circle cx="20" cy="5" r="4" fill="#FFF3C9" />
      <path d="M12 34L16 13H24L28 34Z" fill={color} />
      <path d="M13.500 27L15 20H25L26.500 27Z" fill="#FFFFFF" />
      <path d="M5 34H35Q34 46 20 46T5 34Z" fill={color} />
      <path d="M7 39H33" stroke="#000" strokeOpacity="0.18" strokeWidth="3" />
      <path d="M2 45Q8 41 14 45T26 45T38 45" fill="none" stroke="#FFFFFF" strokeWidth="2.400" strokeLinecap="round" />
    </svg>
  );
}

function Seascape({
  start,
  end,
  score,
  spot,
  onChange,
}: {
  start: number;
  end: number;
  score: number;
  spot: Spot;
  onChange: (start: number, end: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const middle = (start + end) / 2;
  const slope = Math.atan2(seaY(middle + 0.5) - seaY(middle - 0.5), seaX(middle + 0.5) - seaX(middle - 0.5));
  const set = (which: 'start' | 'end', time: number) => {
    const half = Math.round(time * 2) / 2;
    if (which === 'start') onChange(Math.min(end - 1, Math.max(FIRST + 0.5, half)), end);
    else onChange(start, Math.max(start + 1, Math.min(LAST - 0.5, half)));
  };
  const timeAt = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return start;
    const x = ((event.clientX - rect.left) / rect.width) * SEA.width;
    return FIRST + ((x - EDGE) / (SEA.width - EDGE * 2)) * (LAST - FIRST);
  };
  return (
    <div ref={box} {...stylex.props(s.sea)}>
      <svg viewBox={\`0 0 \${SEA.width} \${SEA.height}\`} aria-hidden="true" {...stylex.props(s.fill)}>
        <defs>
          <linearGradient id="ts-sky" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--dawn)" />
            <stop offset="0.22" stopColor="var(--morning)" />
            <stop offset="0.55" stopColor="var(--noon)" />
            <stop offset="0.85" stopColor="var(--evening)" />
            <stop offset="1" stopColor="var(--dusk)" />
          </linearGradient>
          <linearGradient id="ts-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--sea)" />
            <stop offset="1" stopColor="var(--deep)" />
          </linearGradient>
          <clipPath id="ts-window">
            <rect x={seaX(start)} y="0" width={seaX(end) - seaX(start)} height={SEA.height} />
          </clipPath>
        </defs>
        <rect width="390" height="410" fill="url(#ts-sky)" />
        <circle cx={seaX(middle)} cy={132 + Math.abs(middle - 13) * 9} r="21" fill="var(--sun)" />
        <circle cx={seaX(middle)} cy={132 + Math.abs(middle - 13) * 9} r="36" fill="var(--sun)" opacity="0.25" />
        <path d="M232 178Q238 170 245 178Q252 170 258 178M268 160Q273 154 279 160Q285 154 290 160" fill="none" stroke="var(--bird)" strokeWidth="2" strokeLinecap="round" />
        <path d="M0 300V244L18 236L34 246L52 240L70 262L92 270L112 320H0Z" fill="var(--cliff)" />
        <path d="M24 244V214H32V246" fill="#FFF8EA" />
        <path d="M22 214H34L28 206Z" fill="#C8452F" />

        <path d={\`\${SURFACE}V410H0Z\`} fill="url(#ts-sea)" />
        <g clipPath="url(#ts-window)">
          <path d={\`\${SURFACE}V410H0Z\`} fill="var(--glow)" />
          <path d={SURFACE} fill="none" stroke="#FFFFFF" strokeWidth="5" />
        </g>
        {[34, 66].map((drop, index) => (
          <path
            key={drop}
            d={\`M0 \${seaY(FIRST) + drop}L\${water(FIRST, LAST, drop)}L390 \${seaY(LAST) + drop - 7}\`}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.24 - index * 0.08}
            strokeWidth="2"
            strokeDasharray="22 14"
          />
        ))}
        <path d="M0 384C60 368 110 374 160 382S300 386 390 372V410H0Z" fill="var(--sand)" />
        <path d="M296 378Q292 362 300 348M306 378Q312 364 306 354" fill="none" stroke="var(--weed)" strokeWidth="4" strokeLinecap="round" />
        <path d="M200 344Q210 336 222 344Q210 352 200 344ZM200 344L192 338V350Z" fill="var(--fish)" />

        {/* You, in the middle of the window */}
        <g transform={\`translate(\${seaX(middle)} \${seaY(middle)}) rotate(\${(slope * 180) / Math.PI})\`}>
          <path d="M-22 -4Q0 6 24 -8Q6 2 -22 -4Z" fill="#FFD75E" stroke="#7A4A12" strokeWidth="1" />
          <g fill="none" stroke="var(--suit)" strokeLinecap="round" strokeLinejoin="round">
            <path d="M-9 -3L-4 -13L5 -14L10 -4" strokeWidth="5" />
            <path d="M0 -14L3 -28" strokeWidth="7" />
            <path d="M3 -26L-9 -31M3 -26L15 -23" strokeWidth="3.600" />
          </g>
          <circle cx="5" cy="-36" r="5" fill="#8A5233" />
          <path d="M0 -37Q2 -43 8 -41L10 -38Z" fill="var(--suit)" />
        </g>
      </svg>

      <div {...stylex.props(s.sky)}>
        <Heading level={1} xstyle={shell.brand} style={{color: 'var(--sky-ink)'}}>
          {spot.name}, Saturday
        </Heading>
        <p aria-live="polite" {...stylex.props(s.score)}>
          {score}
          <span {...stylex.props(s.verdict)}>
            {verdict(score)}
            <br />
            {span(start, end)}
          </span>
        </p>
      </div>

      {(['start', 'end'] as const).map(which => {
        const time = which === 'start' ? start : end;
        return (
          <div
            key={which}
            role="slider"
            tabIndex={0}
            aria-label={which === 'start' ? 'Paddle out' : 'Come in'}
            aria-valuemin={FIRST + 0.5}
            aria-valuemax={LAST - 0.5}
            aria-valuenow={time}
            aria-valuetext={clock(time)}
            onKeyDown={event => {
              const by = {ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5}[event.key];
              if (by == null) return;
              event.preventDefault();
              set(which, time + by);
            }}
            onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={event => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) set(which, timeAt(event));
            }}
            {...stylex.props(shell.tap, s.buoy)}
            style={{
              insetInlineStart: \`\${(seaX(time) / SEA.width) * 100}%\`,
              insetBlockStart: \`\${(seaY(time) / SEA.height) * 100}%\`,
            }}>
            <Buoy color="#E2492F" />
            <span {...stylex.props(s.buoyTime)}>{clock(time, time % 1 === 0)}</span>
          </div>
        );
      })}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0B1420)',
  '--color-background-body': 'light-dark(#E3ECF1, #05090F)',
  '--color-background-muted': 'light-dark(rgba(10,50,80,.07), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(10,50,80,.09), rgba(255,255,255,.14))',
  '--color-accent': 'light-dark(#0E5A7D, #7CCBEA)',
  '--color-text-accent': 'light-dark(#0E5A7D, #7CCBEA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04202E)',
  '--color-accent-muted': 'light-dark(#DCEFF7, #17374A)',
  '--dawn': 'light-dark(#FBC9A8, #3A2C4E)',
  '--morning': 'light-dark(#DDEBEA, #26304F)',
  '--noon': 'light-dark(#BCE0F0, #1C3354)',
  '--evening': 'light-dark(#F7E0BE, #342E52)',
  '--dusk': 'light-dark(#DDB1B8, #1E1A36)',
  '--sun': 'light-dark(#FFF0B8, #F4EFD8)',
  '--bird': 'light-dark(#3C5F75, #8FA6C4)',
  '--cliff': 'light-dark(#7FA183, #24403F)',
  '--sea': 'light-dark(#3D9CC0, #1E5E80)',
  '--deep': 'light-dark(#125475, #0A2A40)',
  '--glow': 'light-dark(rgba(150,235,235,.38), rgba(110,215,225,.3))',
  '--sand': 'light-dark(#E8CF9C, #5D5540)',
  '--weed': 'light-dark(#2D7A62, #2A6A58)',
  '--fish': 'light-dark(#FFB38A, #D98A66)',
  '--suit': 'light-dark(#14233A, #E9F0FA)',
  '--sky-ink': 'light-dark(#10293A, #FFFFFF)',
} as unknown as CSSProperties;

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
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '31px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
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
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  sea: {position: 'relative', aspectRatio: '390 / 410', overflow: 'hidden', userSelect: 'none'},
  fill: {display: 'block', width: '100%', height: '100%'},
  sky: {
    position: 'absolute',
    insetInline: '20px',
    insetBlockStart: 'max(16px, env(safe-area-inset-top))',
    pointerEvents: 'none',
  },
  score: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    margin: 0,
    marginBlockStart: '2px',
    fontSize: '76px',
    lineHeight: '84px',
    fontWeight: 700,
    letterSpacing: '-0.05em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--sky-ink)',
  },
  verdict: {fontSize: '18px', lineHeight: '24px', fontWeight: 600, letterSpacing: '-0.005em'},
  buoy: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: '56px',
    height: '96px',
    marginInlineStart: '-28px',
    marginBlockStart: '-46px',
    borderRadius: '16px',
    touchAction: 'none',
    cursor: 'grab',
  },
  buoyTime: {
    marginBlockStart: '4px',
    fontSize: '16px',
    lineHeight: '22px',
    fontWeight: 700,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    color: '#FFFFFF',
    textShadow: '0 1px 3px rgba(0,30,50,.6)',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '1.3fr .75fr 1.1fr',
    gap: '12px',
    margin: 0,
    paddingInline: '20px',
    paddingBlockStart: '16px',
    paddingBlockEnd: '18px',
  },
  fact: {margin: 0},
  factValue: {display: 'block', margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  others: {paddingInline: '20px', paddingBlockEnd: '16px'},
  othersTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '48px'},
  best: {
    display: 'flex',
    alignItems: 'center',
    height: '44px',
    marginInlineEnd: '-10px',
    paddingInline: '10px',
    borderRadius: '14px',
    fontSize: '16px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
  },
  spots: {position: 'relative', margin: 0, padding: 0, listStyleType: 'none'},
  spotItem: {
    position: 'absolute',
    insetInline: 0,
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,.7,.2,1)',
  },
  spot: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    boxSizing: 'border-box',
    width: 'calc(100% + 20px)',
    height: '64px',
    marginInline: '-10px',
    paddingInline: '10px',
    borderRadius: '16px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  spotOn: {backgroundColor: 'var(--color-accent-muted)'},
  spotScore: {width: '34px', fontSize: '24px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  crew: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px'},
  mate: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '10px',
    borderRadius: '18px',
    fontSize: '16px',
    fontWeight: 500,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  mateOn: {fontWeight: 700, backgroundColor: 'var(--color-accent-muted)'},
  face: {
    display: 'grid',
    placeItems: 'center',
    width: '56px',
    height: '56px',
    borderRadius: '28px',
    fontSize: '22px',
    fontWeight: 700,
    color: '#FFFFFF',
  },
});

const FACES = ['#C8452F', '#2D7A62', '#7A4FB0', '#B06A10'];

// ============= PAGE =============

export default function MobileTideSurfWindow() {
  const [start, setStart] = useState(6);
  const [end, setEnd] = useState(9);
  const [spotId, setSpotId] = useState('cold');
  const [isInviting, setIsInviting] = useState(false);
  const [crew, setCrew] = useState(['Noor']);
  const [plan, setPlan] = useState<string>();

  const ranked = SPOTS.map(spot => ({spot, score: scoreOf(spot, start, end)})).sort((a, b) => b.score - a.score);
  const spot = SPOTS.find(each => each.id === spotId) ?? SPOTS[0];
  const score = scoreOf(spot, start, end);
  const middle = (start + end) / 2;
  const best = bestStart(spot, 3);
  const isBest = best === start && end - start === 3;
  const key = \`\${spot.id} \${start} \${end}\`;
  const isPlanned = plan === key;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <Seascape
            start={start}
            end={end}
            score={score}
            spot={spot}
            onChange={(nextStart, nextEnd) => {
              setStart(nextStart);
              setEnd(nextEnd);
            }}
          />

          <dl {...stylex.props(s.facts)}>
            <div>
              <dt {...stylex.props(shell.note)}>Tide</dt>
              <dd {...stylex.props(s.fact)}>
                <span {...stylex.props(s.factValue, shell.num)}>
                  {at(TIDE, start).toFixed(1)} to {at(TIDE, end).toFixed(1)} ft
                </span>
              </dd>
            </div>
            <div>
              <dt {...stylex.props(shell.note)}>Swell</dt>
              <dd {...stylex.props(s.fact)}>
                <span {...stylex.props(s.factValue, shell.num)}>{at(SWELL, middle).toFixed(1)} ft</span>
              </dd>
            </div>
            <div>
              <dt {...stylex.props(shell.note)}>{middle < 11 ? 'Offshore wind' : 'Onshore wind'}</dt>
              <dd {...stylex.props(s.fact)}>
                <span {...stylex.props(s.factValue, shell.num)}>{Math.round(at(WIND, middle))} mph</span>
              </dd>
            </div>
          </dl>

          <section {...stylex.props(s.others)}>
            <div {...stylex.props(s.othersTop)}>
              <Heading level={2} xstyle={shell.section}>
                Same hours, every break
              </Heading>
              {!isBest && (
                <button
                  type="button"
                  onClick={() => {
                    setStart(best);
                    setEnd(best + 3);
                  }}
                  {...stylex.props(shell.tap, s.best)}>
                  Best time
                </button>
              )}
            </div>
            <ul {...stylex.props(s.spots)} style={{height: SPOTS.length * 68}}>
              {SPOTS.map(each => {
                const rank = ranked.findIndex(row => row.spot.id === each.id);
                const isOn = each.id === spot.id;
                return (
                  <li key={each.id} {...stylex.props(s.spotItem)} style={{transform: \`translateY(\${rank * 68}px)\`}}>
                    <button
                      type="button"
                      aria-pressed={isOn}
                      onClick={() => setSpotId(each.id)}
                      {...stylex.props(shell.tap, s.spot, isOn && s.spotOn)}>
                      <span {...stylex.props(s.spotScore)}>{ranked[rank].score}</span>
                      <span {...stylex.props(shell.grow)}>
                        <span {...stylex.props(shell.strong)}>{each.name}</span>
                        <br />
                        <span {...stylex.props(shell.note)}>{each.about}</span>
                      </span>
                      <span {...stylex.props(shell.note, shell.num)}>{each.miles} mi</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Button
            label={isPlanned ? (crew.length === 0 ? 'You are going' : \`Asked \${names(crew)}\`) : \`Surf \${span(start, end)}\`}
            variant={isPlanned ? 'secondary' : 'primary'}
            width="100%"
            icon={<Icon icon={isPlanned ? CheckIcon : WavesIcon} size="sm" color="inherit" />}
            xstyle={shell.cta}
            onClick={() => setIsInviting(true)}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isInviting}
        onOpenChange={setIsInviting}
        label="Who is coming"
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              Who’s coming?
            </Heading>
            <p {...stylex.props(shell.body)}>
              {spot.name}, Saturday, {span(start, end)}. Looking like a {score}.
            </p>
          </div>
          <div {...stylex.props(s.crew)}>
            {CREW.map((name, index) => {
              const isOn = crew.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() => setCrew(list => (isOn ? list.filter(each => each !== name) : [...list, name]))}
                  {...stylex.props(shell.tap, s.mate, isOn && s.mateOn)}>
                  <span {...stylex.props(s.face)} style={{backgroundColor: FACES[index]}}>
                    {isOn ? <Icon icon={CheckIcon} size="lg" color="inherit" /> : name[0]}
                  </span>
                  {name}
                </button>
              );
            })}
          </div>
          <Button
            label={crew.length === 0 ? 'Go alone' : \`Ask \${names(crew)}\`}
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setPlan(key);
              setIsInviting(false);
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};