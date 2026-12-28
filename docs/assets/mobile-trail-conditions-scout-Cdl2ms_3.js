var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Switchback: how far up is safe today, and what to carry.
 *
 * Frame: the mountain with the trail drawn on it, and a flag where you will turn
 * back | that distance as a stepper | the pack, which follows the flag | what
 * hikers said, lowest on the trail first | dock.
 *
 * One number, the mile you turn back at, drives the screen. The trail is colored
 * by what is underfoot; past the flag it fades to a dotted line. Time, warnings,
 * gear and reports are all worked out from that mile.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one color per surface: dry, mud, snow, ice. The
 * mountain has a day and a night version.
 *
 * Fixture policy: one fixed trail and five fixed reports. No clock is read.
 */

import {useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= DATA =============

type Ground = 'dry' | 'mud' | 'snow' | 'ice';

const TOP = 4.8;
const GROUND: {id: Ground; name: string; from: number; to: number; slow: number}[] = [
  {id: 'dry', name: 'Dry', from: 0, to: 1.6, slow: 0},
  {id: 'mud', name: 'Mud', from: 1.6, to: 2.4, slow: 5},
  {id: 'snow', name: 'Snow', from: 2.4, to: 3.4, slow: 10},
  {id: 'ice', name: 'Ice', from: 3.4, to: TOP, slow: 30},
];
const ICE = 3.4;

/** Where the trail is on the drawing at each mile, and how high it is there. */
const TRAIL: {mile: number; x: number; y: number; feet: number}[] = [
  {mile: 0, x: 46, y: 404, feet: 2400},
  {mile: 0.8, x: 196, y: 392, feet: 2720},
  {mile: 1.6, x: 318, y: 352, feet: 3275},
  {mile: 2.0, x: 226, y: 326, feet: 3450},
  {mile: 2.4, x: 122, y: 302, feet: 3750},
  {mile: 2.9, x: 214, y: 276, feet: 4160},
  {mile: 3.4, x: 286, y: 246, feet: 4600},
  {mile: 3.8, x: 226, y: 224, feet: 4900},
  {mile: 4.2, x: 170, y: 200, feet: 5200},
  {mile: 4.5, x: 214, y: 178, feet: 5400},
  {mile: TOP, x: 204, y: 146, feet: 5600},
];

type Report = {id: string; name: string; mile: number; hours: number; ground: Ground; text: string; color: string};

const REPORTS: Report[] = [
  {id: 'ana', name: 'Ana', mile: 0.7, hours: 2, ground: 'dry', text: 'Dry and quick. Lot was half full at eight.', color: '#B4552D'},
  {id: 'theo', name: 'Theo', mile: 1.7, hours: 5, ground: 'mud', text: 'Ankle deep by the creek. Stay on the left.', color: '#3C6E8F'},
  {id: 'wren', name: 'Wren', mile: 2.6, hours: 3, ground: 'snow', text: 'Packed snow, good footing. Poles helped.', color: '#7C4D9E'},
  {id: 'gus', name: 'Gus', mile: 3.6, hours: 2, ground: 'ice', text: 'Sheet ice across the traverse. I turned around.', color: '#2F7A5B'},
  {id: 'imani', name: 'Imani', mile: 4.8, hours: 20, ground: 'ice', text: 'Made it in spikes. Forty mile wind on top.', color: '#A33B55'},
];

type Gear = {id: string; name: string; from: number; art: ReactNode};

/** Gear joins the pack once you go past its mile. */
const GEAR: Gear[] = [
  {
    id: 'water',
    name: 'Water',
    from: 0,
    art: (
      <>
        <rect x="19" y="4" width="10" height="7" rx="2" fill="var(--g-dark)" />
        <path d="M17 12H31Q34 15 34 20V40Q34 44 30 44H18Q14 44 14 40V20Q14 15 17 12Z" fill="var(--g-blue)" />
        <path d="M14 26H34V36H14Z" fill="#FFFFFF" opacity="0.7" />
      </>
    ),
  },
  {
    id: 'jacket',
    name: 'Shell',
    from: 0,
    art: (
      <>
        <path d="M17 8L6 16L10 38L16 36V43H32V36L38 38L42 16L31 8Q24 14 17 8Z" fill="var(--g-red)" />
        <path d="M24 12V43" stroke="var(--g-dark)" strokeWidth="2" />
        <path d="M16 20V36M32 20V36" stroke="var(--g-dark)" strokeWidth="1.500" opacity="0.5" />
      </>
    ),
  },
  {
    id: 'lamp',
    name: 'Headlamp',
    from: 0,
    art: (
      <>
        <path d="M7 24Q7 8 24 8T41 24" fill="none" stroke="var(--g-dark)" strokeWidth="5" />
        <rect x="14" y="19" width="20" height="17" rx="5" fill="var(--g-gold)" />
        <circle cx="24" cy="27.500" r="5" fill="#FFFFFF" />
        <path d="M16 40L13 45M24 40V46M32 40L35 45" stroke="var(--g-gold)" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'lunch',
    name: 'Lunch',
    from: 2,
    art: (
      <>
        <path d="M4 34L24 10L44 34Z" fill="var(--g-gold)" />
        <path d="M4 34H44V41H4Z" fill="var(--g-gold)" />
        <path d="M4 34H44" stroke="var(--g-green)" strokeWidth="5" />
        <path d="M8 38.500H40" stroke="var(--g-red)" strokeWidth="3" />
      </>
    ),
  },
  {
    id: 'gaiters',
    name: 'Gaiters',
    from: 1.6,
    art: (
      <>
        <path d="M9 6H21L20 36Q14 40 8 36ZM27 6H39L40 36Q34 40 28 36Z" fill="var(--g-green)" />
        <path d="M9 12H21M27 12H39M8.500 28H20.500M27.500 28H39.500" stroke="var(--g-dark)" strokeWidth="2.500" />
        <path d="M8 38Q14 42 20 38L22 44H5ZM28 38Q34 42 40 38L43 44H26Z" fill="var(--g-dark)" />
      </>
    ),
  },
  {
    id: 'poles',
    name: 'Poles',
    from: 2.4,
    art: (
      <>
        <path d="M14 8L30 42M34 8L18 42" stroke="var(--g-blue)" strokeWidth="3" strokeLinecap="round" />
        <path d="M12 4L17 14M36 4L31 14" stroke="var(--g-dark)" strokeWidth="6" strokeLinecap="round" />
        <path d="M23 37L32 35M25 37L16 35" stroke="var(--g-dark)" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'spikes',
    name: 'Spikes',
    from: ICE,
    art: (
      <>
        <path d="M6 14Q24 4 42 14V24Q24 32 6 24Z" fill="none" stroke="var(--g-red)" strokeWidth="5" strokeLinejoin="round" />
        <path d="M9 28L12 40L15 29M20 30L24 43L28 30M33 29L36 40L39 28" fill="var(--g-dark)" stroke="var(--g-dark)" strokeWidth="2" strokeLinejoin="round" />
      </>
    ),
  },
];

// ============= ARITHMETIC =============

const round = (mile: number) => Math.round(mile * 10) / 10;

/** A smooth curve through the trail points, read by mile. */
function trailAt(mile: number): {x: number; y: number; feet: number} {
  const found = TRAIL.findIndex(point => point.mile > mile);
  const index = found === -1 ? TRAIL.length - 2 : Math.max(0, found - 1);
  const [a, b, c, d] = [-1, 0, 1, 2].map(step => TRAIL[Math.min(TRAIL.length - 1, Math.max(0, index + step))]);
  const t = Math.min(1, Math.max(0, (mile - b.mile) / (c.mile - b.mile)));
  const bend = (p: number, q: number, r: number, s2: number) =>
    q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s2 + t * (3 * (q - r) + s2 - p)));
  return {x: bend(a.x, b.x, c.x, d.x), y: bend(a.y, b.y, c.y, d.y), feet: b.feet + (c.feet - b.feet) * t};
}

function trailPath(from: number, to: number): string {
  const points: string[] = [];
  for (let mile = from; mile < to; mile += 0.05) {
    const {x, y} = trailAt(mile);
    points.push(\`\${x.toFixed(1)} \${y.toFixed(1)}\`);
  }
  const end = trailAt(to);
  points.push(\`\${end.x.toFixed(1)} \${end.y.toFixed(1)}\`);
  return \`M\${points.join('L')}\`;
}

/** Up and back: twenty minutes a mile, three a hundred feet, more on bad ground. */
function minutesFor(mile: number): number {
  const climb = trailAt(mile).feet - TRAIL[0].feet;
  const slow = GROUND.reduce((all, each) => all + Math.max(0, Math.min(mile, each.to) - each.from) * each.slow, 0);
  return Math.round(mile * 40 + climb * 0.03 + slow);
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour > 12 ? hour - 12 : hour}:\${String(minutes % 60).padStart(2, '0')}\`;
}

// ============= MOUNTAIN =============

function Pine({x, y, size}: {x: number; y: number; size: number}) {
  return (
    <path
      d={\`M\${x} \${y - size}L\${x + size * 0.34} \${y - size * 0.42}H\${x + size * 0.18}L\${x + size * 0.46} \${y}H\${x - size * 0.46}L\${x - size * 0.18} \${y - size * 0.42}H\${x - size * 0.34}Z\`}
      fill="var(--pine)"
    />
  );
}

const PINES: [number, number, number][] = [
  [18, 372, 34], [92, 372, 30], [122, 362, 26], [250, 366, 30], [276, 330, 24], [356, 330, 30], [378, 352, 36], [348, 392, 34], [300, 398, 28],
  [66, 344, 24], [44, 350, 28], [168, 354, 24], [148, 338, 20], [86, 326, 20], [320, 316, 20], [262, 402, 26], [374, 408, 32],
];

function Mountain({turn, picked, onTurn, onPick}: {turn: number; picked?: string; onTurn: (mile: number) => void; onPick: (id: string) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const flag = trailAt(turn);
  const drag = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((event.clientX - rect.left) / rect.width) * 390;
    const y = ((event.clientY - rect.top) / rect.height) * 424;
    let best = turn;
    let least = Infinity;
    for (let mile = 0.6; mile <= TOP + 0.001; mile += 0.1) {
      const point = trailAt(mile);
      const away = Math.hypot(point.x - x, point.y - y);
      if (away < least) {
        least = away;
        best = round(mile);
      }
    }
    onTurn(best);
  };
  return (
    <div ref={box} {...stylex.props(s.mountain)}>
      <svg viewBox="0 0 390 424" aria-hidden="true" {...stylex.props(s.fill)}>
        <defs>
          <linearGradient id="tc-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--sky-hi)" />
            <stop offset="0.7" stopColor="var(--sky-low)" />
          </linearGradient>
          <clipPath id="tc-body">
            <path d="M-20 424V372L28 324L62 300L98 252L132 214L156 178L182 152L204 128L222 150L240 158L262 196L296 224L322 266L352 292L410 344V424Z" />
          </clipPath>
        </defs>
        <rect width="390" height="424" fill="url(#tc-sky)" />
        <path d="M-10 330L40 262L78 292L120 236L170 296L240 250L300 214L342 252L400 206V424H-10Z" fill="var(--far)" />
        <path d="M-10 356L60 306L110 332L180 300L280 288L344 258L400 290V424H-10Z" fill="var(--mid)" />

        <g clipPath="url(#tc-body)">
          <rect y="100" width="390" height="324" fill="var(--rock)" />
          <path d="M204 128L222 150L240 158L262 196L296 224L322 266L352 292L410 344V424H250L268 340L232 300L246 236L216 200Z" fill="var(--rock-lo)" />
          <path d="M-20 100H326V284L306 304L282 280L256 300L232 284L206 304L176 288L150 306L128 286L104 304L80 288L40 316L-20 330Z" fill="var(--snow-cap)" />
          <path d="M204 128L222 150L240 158L262 196L296 224L322 266L330 286L306 304L282 280L256 300L232 284L246 236L216 200Z" fill="var(--snow-lo)" />
          <path d="M-20 372Q90 338 200 364T410 336V424H-20Z" fill="var(--meadow)" />
        </g>
        {PINES.map(([x, y, size]) => (
          <Pine key={\`\${x} \${y}\`} x={x} y={y} size={size} />
        ))}
        <path d="M-10 412Q190 402 400 414V424H-10Z" fill="var(--meadow-lo)" />
        <g transform="translate(16 378)">
          <path d="M0 12L16 0L32 12V30H0Z" fill="#8A4B2C" />
          <path d="M-4 13L16 -3L36 13L33 16L16 3L-1 16Z" fill="#4E2816" />
          <rect x="12" y="16" width="9" height="14" fill="#FFD98A" />
        </g>

        <path d={trailPath(0.12, TOP)} fill="none" stroke="var(--casing)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
        <path d={trailPath(turn, TOP)} fill="none" stroke="var(--unused)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
        {GROUND.filter(each => each.from < turn).map(each => (
          <path
            key={each.id}
            d={trailPath(Math.max(0.12, each.from), Math.min(each.to, turn))}
            fill="none"
            stroke={\`var(--\${each.id})\`}
            strokeWidth="6"
            strokeLinejoin="round"
          />
        ))}
      </svg>

      {REPORTS.map(report => {
        const {x, y} = trailAt(report.mile);
        const isPast = report.mile > turn;
        return (
          <button
            key={report.id}
            type="button"
            aria-label={\`\${report.name} at mile \${report.mile}\`}
            onClick={() => onPick(report.id)}
            {...stylex.props(shell.tap, s.pin)}
            style={{insetInlineStart: \`\${(x / 390) * 100}%\`, insetBlockStart: \`\${(y / 424) * 100}%\`}}>
            <span
              {...stylex.props(s.pinFace, isPast && s.pinPast, picked === report.id && s.pinOn)}
              style={{backgroundColor: report.color}}>
              {report.name[0]}
            </span>
          </button>
        );
      })}

      <div
        role="slider"
        tabIndex={0}
        aria-label="Turn back at"
        aria-valuemin={0.6}
        aria-valuemax={TOP}
        aria-valuenow={turn}
        aria-valuetext={\`\${turn} miles\`}
        onKeyDown={event => {
          const by = {ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1}[event.key];
          if (by == null) return;
          event.preventDefault();
          onTurn(round(Math.min(TOP, Math.max(0.6, turn + by))));
        }}
        onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) drag(event);
        }}
        {...stylex.props(shell.tap, s.flag)}
        style={{insetInlineStart: \`\${(flag.x / 390) * 100}%\`, insetBlockStart: \`\${(flag.y / 424) * 100}%\`}}>
        <svg width="56" height="62" viewBox="0 0 56 62" aria-hidden="true">
          <circle cx="16" cy="54" r="7" fill="#FFFFFF" stroke="#1B2326" strokeWidth="3" />
          <path d="M16 52V6" stroke="#1B2326" strokeWidth="3.500" strokeLinecap="round" />
          <path d="M17 7Q28 1 38 7T54 7V29Q46 35 38 29T17 29Z" fill="#F2B321" />
          <text x="36" y="24" textAnchor="middle" {...stylex.props(s.flagText)}>
            {turn.toFixed(1)}
          </text>
        </svg>
      </div>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0E1416)',
  '--color-background-body': 'light-dark(#E5EBEA, #070A0B)',
  '--color-background-muted': 'light-dark(rgba(20,50,50,.07), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(20,50,50,.09), rgba(255,255,255,.14))',
  '--color-accent': 'light-dark(#23573F, #8FD3AC)',
  '--color-text-accent': 'light-dark(#23573F, #8FD3AC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #07251A)',
  '--color-accent-muted': 'light-dark(#E0F0E6, #1D372B)',
  '--sky-hi': 'light-dark(#A5D2EA, #0D1A33)',
  '--sky-low': 'light-dark(#EDF4EE, #33456B)',
  '--sky-ink': 'light-dark(#10282E, #FFFFFF)',
  '--far': 'light-dark(#BCD3DE, #223155)',
  '--mid': 'light-dark(#9DBDC5, #1B2A47)',
  '--rock': 'light-dark(#8F9A9C, #43506A)',
  '--rock-lo': 'light-dark(#78858A, #344058)',
  '--snow-cap': 'light-dark(#FBFDFF, #8FA2C0)',
  '--snow-lo': 'light-dark(#DCE8F1, #7588A9)',
  '--meadow': 'light-dark(#94BD7C, #24443C)',
  '--meadow-lo': 'light-dark(#7DAA67, #1B352F)',
  '--pine': 'light-dark(#2C6048, #12302A)',
  '--casing': 'light-dark(#FFFFFF, #101927)',
  '--unused': 'light-dark(#6A767B, #C5D0E2)',
  '--dry': 'light-dark(#2E8B57, #5BD08E)',
  '--mud': 'light-dark(#9A5B1F, #E0A15A)',
  '--snow': 'light-dark(#2C77C4, #7DBBFF)',
  '--ice': 'light-dark(#C22258, #FF7FA6)',
  '--g-dark': 'light-dark(#2B3A3D, #C9D6D6)',
  '--g-blue': 'light-dark(#3E86C2, #6FB2E8)',
  '--g-red': 'light-dark(#D0512F, #F08362)',
  '--g-gold': 'light-dark(#E5A72A, #F0BE55)',
  '--g-green': 'light-dark(#4B8C5E, #79C08D)',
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
  step: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
    opacity: {default: 1, ':disabled': 0.35},
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
});

const s = stylex.create({
  mountain: {position: 'relative', aspectRatio: '390 / 424', overflow: 'hidden', userSelect: 'none'},
  fill: {display: 'block', width: '100%', height: '100%'},
  sky: {
    position: 'absolute',
    zIndex: 1,
    insetInline: '20px',
    insetBlockStart: 'max(14px, env(safe-area-inset-top))',
    pointerEvents: 'none',
  },
  top: {position: 'relative'},
  verdict: {
    margin: 0,
    marginBlockStart: '2px',
    fontSize: '32px',
    lineHeight: '38px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    color: 'var(--sky-ink)',
  },
  pin: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    width: '44px',
    height: '48px',
    marginInlineStart: '-22px',
    marginBlockStart: '-46px',
    paddingBlockStart: '4px',
    borderRadius: '22px',
  },
  pinFace: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: '28px',
    height: '28px',
    borderRadius: '14px',
    fontSize: '14px',
    fontWeight: 700,
    color: '#FFFFFF',
    boxShadow: '0 0 0 2.5px #FFFFFF, 0 3px 8px rgba(10,30,40,.4)',
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    '::after': {
      content: '""',
      position: 'absolute',
      insetBlockStart: 'calc(100% + 2px)',
      width: '2.5px',
      height: '9px',
      backgroundColor: '#FFFFFF',
    },
  },
  pinPast: {opacity: 0.6},
  pinOn: {transform: 'scale(1.25)', opacity: 1},
  flag: {
    position: 'absolute',
    width: '56px',
    height: '62px',
    marginInlineStart: '-16px',
    marginBlockStart: '-54px',
    borderRadius: '14px',
    touchAction: 'none',
    cursor: 'grab',
    filter: 'drop-shadow(0 3px 5px rgba(10,30,40,.35))',
  },
  flagText: {fontSize: '15px', fontWeight: 700, fill: '#2A1D02', fontVariantNumeric: 'tabular-nums'},
  key: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, auto)',
    justifyContent: 'space-between',
    margin: 0,
    paddingInline: '20px',
    paddingBlockStart: '14px',
    listStyleType: 'none',
    fontSize: '15px',
    lineHeight: '20px',
  },
  keyItem: {display: 'flex', alignItems: 'center', gap: '7px'},
  keyLine: {width: '20px', height: '6px', borderRadius: '3px'},
  turn: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginInline: '20px',
    marginBlockStart: '12px',
    paddingBlock: '12px',
    borderBlockWidth: '1px',
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
  },
  pack: {paddingInline: '20px', paddingBlockStart: '20px'},
  packTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockEnd: '12px'},
  gear: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px'},
  item: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    paddingBlockStart: '12px',
    paddingBlockEnd: '9px',
    borderRadius: '18px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 500,
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
  },
  itemOn: {fontWeight: 700, backgroundColor: 'var(--color-accent-muted)'},
  packed: {
    position: 'absolute',
    insetBlockStart: '6px',
    insetInlineEnd: '6px',
    display: 'grid',
    placeItems: 'center',
    width: '22px',
    height: '22px',
    borderRadius: '11px',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
  },
  said: {paddingInline: '20px', paddingBlockStart: '26px', paddingBlockEnd: '26px'},
  report: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '14px',
    marginInline: '-10px',
    paddingInline: '10px',
    paddingBlock: '12px',
    borderRadius: '16px',
  },
  reportOn: {backgroundColor: 'var(--color-accent-muted)'},
  reportPast: {opacity: 0.55},
  face: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '40px',
    height: '40px',
    borderRadius: '20px',
    fontSize: '17px',
    fontWeight: 700,
    color: '#FFFFFF',
  },
  reportTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px'},
});

// ============= PAGE =============

export default function MobileTrailConditionsScout() {
  const [turn, setTurn] = useState(4.2);
  const [packed, setPacked] = useState(['water', 'jacket']);
  const [picked, setPicked] = useState<string>();
  const [planned, setPlanned] = useState<number>();
  const reports = useRef<HTMLElement>(null);

  const isIcy = turn > ICE;
  const minutes = minutesFor(turn);
  const needed = GEAR.filter(gear => turn > gear.from);
  const packedCount = needed.filter(gear => packed.includes(gear.id)).length;
  const isPlanned = planned === turn;
  const change = (by: number) => setTurn(round(Math.min(TOP, Math.max(0.6, turn + by))));

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.top)}>
            <div {...stylex.props(s.sky)}>
              <Heading level={1} xstyle={shell.strong} style={{color: 'var(--sky-ink)'}}>
                Cascade Pass today
              </Heading>
              <p aria-live="polite" {...stylex.props(s.verdict)}>
                {isIcy ? \`Ice from mile \${ICE}\` : turn > 2.4 ? 'Good to go, in snow' : 'Good to go'}
              </p>
            </div>
            <Mountain
              turn={turn}
              picked={picked}
              onTurn={setTurn}
              onPick={id => {
                setPicked(id);
                reports.current?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
              }}
            />
          </div>

          <ul {...stylex.props(s.key)}>
            {GROUND.map(each => (
              <li key={each.id} {...stylex.props(s.keyItem)}>
                <span {...stylex.props(s.keyLine)} style={{backgroundColor: \`var(--\${each.id})\`}} />
                {each.name}
              </li>
            ))}
          </ul>

          <div {...stylex.props(s.turn)}>
            <div {...stylex.props(shell.grow)}>
              <p {...stylex.props(shell.section, shell.num)}>
                {Math.floor(minutes / 60)} hr{minutes % 60 === 0 ? '' : \` \${minutes % 60} min\`}
              </p>
              <p {...stylex.props(shell.note)}>
                {turn.toFixed(1)} miles up and back, {Math.round((trailAt(turn).feet - TRAIL[0].feet) / 50) * 50} ft climb
              </p>
            </div>
            <button type="button" aria-label="Turn back sooner" disabled={turn <= 0.6} onClick={() => change(-0.2)} {...stylex.props(shell.tap, shell.step)}>
              <Icon icon={MinusIcon} size="sm" />
            </button>
            <button type="button" aria-label="Go further" disabled={turn >= TOP} onClick={() => change(0.2)} {...stylex.props(shell.tap, shell.step)}>
              <Icon icon={PlusIcon} size="sm" />
            </button>
          </div>

          <section {...stylex.props(s.pack)}>
            <div {...stylex.props(s.packTop)}>
              <Heading level={2} xstyle={shell.section}>
                For that, you need
              </Heading>
              <span {...stylex.props(shell.note, shell.num)}>
                {packedCount} of {needed.length} packed
              </span>
            </div>
            <div {...stylex.props(s.gear)}>
              {needed.map(gear => {
                const isOn = packed.includes(gear.id);
                return (
                  <button
                    key={gear.id}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => setPacked(list => (isOn ? list.filter(id => id !== gear.id) : [...list, gear.id]))}
                    {...stylex.props(shell.tap, s.item, isOn && s.itemOn)}>
                    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
                      {gear.art}
                    </svg>
                    {gear.name}
                    {isOn && (
                      <span {...stylex.props(s.packed)}>
                        <Icon icon={CheckIcon} size="xsm" color="inherit" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section ref={reports} {...stylex.props(s.said)}>
            <Heading level={2} xstyle={shell.section}>
              From hikers up there
            </Heading>
            {REPORTS.map(report => (
              <article
                key={report.id}
                {...stylex.props(s.report, picked === report.id && s.reportOn, report.mile > turn && picked !== report.id && s.reportPast)}>
                <span aria-hidden="true" {...stylex.props(s.face)} style={{backgroundColor: report.color}}>
                  {report.name[0]}
                </span>
                <div {...stylex.props(shell.grow)}>
                  <div {...stylex.props(s.reportTop)}>
                    <span {...stylex.props(shell.strong)}>
                      {report.name}, mile {report.mile.toFixed(1)}
                    </span>
                    <span {...stylex.props(shell.note, shell.num)}>{report.hours} hr ago</span>
                  </div>
                  <p {...stylex.props(shell.body)}>{report.text}</p>
                </div>
              </article>
            ))}
          </section>
        </main>

        <footer {...stylex.props(shell.dock)}>
          {isIcy ? (
            <Button label={\`Turn back at \${ICE}, before the ice\`} variant="primary" width="100%" xstyle={shell.cta} onClick={() => setTurn(ICE)} />
          ) : (
            <Button
              label={isPlanned ? \`Planned. Back by \${clock(9 * 60 + minutes)}\` : \`Leave at 9, back by \${clock(9 * 60 + minutes)}\`}
              variant={isPlanned ? 'secondary' : 'primary'}
              width="100%"
              icon={isPlanned ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
              xstyle={shell.cta}
              onClick={() => setPlanned(isPlanned ? undefined : turn)}
            />
          )}
        </footer>
      </div>
    </div>
  );
}
`;export{e as default};