var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wattling: what the house is drawing right now, and what it drew earlier.
 *
 * Frame: header | the house, cut open, with power running to each thing that is
 * on | total and cost at that moment | three hours you can scrub | everything
 * ranked by draw | what changed.
 *
 * One value, the minute, drives the whole page. Move it and the sky, the cables,
 * the total, the running cost and the order of the list all follow. At the right
 * edge the page is live.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one hue per appliance. The house is a picture
 * and its light follows the hour on the scrubber, not the color scheme.
 *
 * Fixture policy: a fixed 4:00 to 7:00 PM recording on an October day.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Switch} from '@astryxdesign/core/Switch';
import {CarIcon, FanIcon, HomeIcon, PlugIcon, RefrigeratorIcon, WashingMachineIcon} from 'lucide-react';

// ============= DATA =============

type Load = 'car' | 'heat' | 'dryer' | 'fridge' | 'rest';

/** Watts every ten minutes, 4:00 PM to 7:00 PM. */
const WATTS: Record<Load, number[]> = {
  car: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7200, 7200, 7200, 7200, 7200, 7200, 7200, 7200],
  heat: [0, 0, 3150, 3150, 3150, 0, 0, 0, 3150, 3150, 0, 3150, 3150, 3150, 0, 0, 3150, 3150, 3150],
  dryer: [0, 0, 0, 0, 0, 0, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 0, 0, 0, 0, 0, 0],
  fridge: [150, 150, 0, 0, 150, 150, 150, 0, 0, 150, 150, 0, 150, 150, 0, 0, 150, 150, 150],
  rest: [420, 440, 430, 460, 520, 560, 540, 610, 640, 690, 720, 690, 740, 860, 910, 880, 820, 790, 780],
};
const LAST = 18;
/** Used between midnight and 4:00 PM. */
const EARLIER_KWH = 16;
const RATE = 0.31;

const LOADS: {id: Load; name: string; icon: typeof CarIcon}[] = [
  {id: 'car', name: 'Car charger', icon: CarIcon},
  {id: 'heat', name: 'Heat pump', icon: FanIcon},
  {id: 'dryer', name: 'Dryer', icon: WashingMachineIcon},
  {id: 'fridge', name: 'Fridge', icon: RefrigeratorIcon},
  {id: 'rest', name: 'Everything else', icon: PlugIcon},
];
/** Bottom to top in the chart, steadiest first. */
const STACK: Load[] = ['rest', 'fridge', 'heat', 'dryer', 'car'];

function clock(tick: number): string {
  const minutes = tick * 10;
  return \`\${4 + Math.floor(minutes / 60)}:\${String(minutes % 60).padStart(2, '0')} PM\`;
}

function wattsAt(tick: number, delayed: boolean): Record<Load, number> {
  const now = {} as Record<Load, number>;
  for (const load of LOADS) now[load.id] = WATTS[load.id][tick];
  if (delayed && tick === LAST) now.car = 0;
  return now;
}

function sum(now: Record<Load, number>): number {
  return Object.values(now).reduce((all, watts) => all + watts, 0);
}

function costAt(tick: number): number {
  let kwh = EARLIER_KWH;
  for (let i = 0; i < tick; i++) kwh += sum(wattsAt(i, false)) / 6000;
  return kwh * RATE;
}

function say(watts: number): string {
  return watts >= 1000 ? \`\${(watts / 1000).toFixed(1)} kW\` : \`\${watts} W\`;
}

/** What switched on or off at each step, newest first. */
const CHANGES = Array.from({length: LAST}, (_, i) => LAST - i).flatMap(tick =>
  LOADS.filter(load => load.id !== 'rest' && load.id !== 'fridge').flatMap(load => {
    const before = WATTS[load.id][tick - 1];
    const after = WATTS[load.id][tick];
    if (before > 0 === after > 0) return [];
    return [{tick, load, isOn: after > 0, watts: Math.max(before, after)}];
  }),
);

// ============= HOUSE =============

const SKIES: {at: number; top: string; low: string; ground: string}[] = [
  {at: 0, top: '#5FA6DC', low: '#CFE8F5', ground: '#6E9A5B'},
  {at: 9, top: '#5E8FC9', low: '#F7DDB4', ground: '#66894F'},
  {at: 13, top: '#4A5896', low: '#F59E6C', ground: '#46603F'},
  {at: 16, top: '#262F63', low: '#A8607F', ground: '#2B3E33'},
  {at: 18, top: '#141A3D', low: '#43406F', ground: '#1D2B2A'},
];

function blend(a: string, b: string, t: number): string {
  const read = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return \`rgb(\${[0, 1, 2].map(i => Math.round(read(a, i) + (read(b, i) - read(a, i)) * t)).join()})\`;
}

function skyAt(tick: number) {
  const next = Math.max(1, SKIES.findIndex(sky => sky.at >= tick));
  const from = SKIES[next - 1];
  const to = SKIES[next];
  const t = (tick - from.at) / (to.at - from.at);
  return {
    top: blend(from.top, to.top, t),
    low: blend(from.low, to.low, t),
    ground: blend(from.ground, to.ground, t),
  };
}

/** Where each cable runs, from the meter on the left wall. */
const CABLES: Record<Load, string> = {
  heat: 'M96 226H74V262H52',
  rest: 'M96 210V132H176V112',
  fridge: 'M106 232H118',
  dryer: 'M104 214H111V181H207V206',
  car: 'M96 248V276H270V238H284',
};

function Cable({id, watts}: {id: Load; watts: number}) {
  const width = watts > 0 ? 2.5 + (watts / 7200) * 5.5 : 2;
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={CABLES[id]} stroke="#1B2130" strokeOpacity="0.28" strokeWidth={Math.max(3, width + 1.5)} />
      {watts > 0 && (
        <>
          <path d={CABLES[id]} stroke={\`var(--pic-\${id})\`} strokeWidth={width} />
          <path
            d={CABLES[id]}
            stroke="#FFFFFF"
            strokeWidth={Math.max(1.4, width * 0.42)}
            strokeDasharray="3 15"
            {...stylex.props(s.flow)}
            style={{animationDuration: \`\${Math.round(2600 - (watts / 7200) * 1900)}ms\`}}
          />
        </>
      )}
    </g>
  );
}

function House({tick, now}: {tick: number; now: Record<Load, number>}) {
  const sky = skyAt(tick);
  const dark = Math.min(1, Math.max(0, (tick - 8) / 7));
  const glow = 0.25 + dark * 0.75;
  const sunY = 70 + tick * 11;
  const wall = blend('#FFF6E6', '#F9DFAE', dark);
  const side = blend('#E7EDF2', '#5B6484', dark);
  return (
    <svg viewBox="0 0 390 300" role="img" aria-label={\`The house at \${clock(tick)}\`} {...stylex.props(s.house)}>
      <defs>
        <linearGradient id="hm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="1" stopColor={sky.low} />
        </linearGradient>
        <radialGradient id="hm-lamp">
          <stop offset="0" stopColor="#FFE9A8" />
          <stop offset="1" stopColor="#FFE9A8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="300" fill="url(#hm-sky)" />
      {[[30, 40], [78, 22], [120, 58], [292, 30], [338, 62], [364, 24], [250, 18], [16, 96]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.3" fill="#FFFFFF" opacity={Math.max(0, dark * 1.6 - 0.8)} />
      ))}
      <circle cx="334" cy={sunY} r="19" fill="#FFF1C9" opacity={Math.max(0, 1 - dark * 0.7)} />
      <path d="M0 236Q70 196 150 222T320 206T390 214V300H0Z" fill={sky.ground} opacity="0.55" />
      <rect y="266" width="390" height="34" fill={sky.ground} />

      {/* Garage */}
      <rect x="250" y="156" width="118" height="112" fill={side} />
      <rect x="258" y="166" width="102" height="102" fill={blend('#F4F0E7', '#D9BE8E', dark)} />
      <path d="M242 160L258 142H360L376 160Z" fill={blend('#7A4A3A', '#3B2838', dark)} />

      {/* House shell */}
      <rect x="86" y="96" width="166" height="172" fill={side} />
      <rect x="94" y="104" width="150" height="74" fill={wall} />
      <rect x="94" y="184" width="66" height="84" fill={wall} />
      <rect x="166" y="184" width="78" height="84" fill={blend('#EAF3F4', '#E6D3A8', dark)} />
      <path d="M72 102L169 34L266 102Z" fill={blend('#8E5442', '#43293B', dark)} />
      <path d="M72 102L169 34L266 102" fill="none" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="2" />
      <rect x="208" y="44" width="16" height="34" fill={blend('#8E5442', '#43293B', dark)} />

      {/* Upstairs: lamp, sofa, screen */}
      <circle cx="176" cy="120" r="46" fill="url(#hm-lamp)" opacity={glow * 0.9} />
      <path d="M176 104V113" stroke="#4B4038" strokeWidth="1.6" />
      <path d="M166 122L171 113H181L186 122Z" fill="#E0793F" />
      <rect x="108" y="150" width="52" height="16" rx="5" fill="#4F6D8F" />
      <rect x="104" y="156" width="60" height="16" rx="5" fill="#5F80A6" />
      <path d="M108 172V178M160 172V178" stroke="#33291F" strokeWidth="2.4" />
      <rect x="200" y="138" width="36" height="24" rx="2" fill="#20242F" />
      <rect x="203" y="141" width="30" height="18" fill="#7FC4E8" opacity={0.4 + dark * 0.6} />
      <rect x="196" y="166" width="42" height="12" rx="1" fill="#9A6A45" />

      {/* Kitchen: fridge and counter */}
      <rect x="118" y="206" width="28" height="62" rx="4" fill="#F7F9FA" stroke="#8D98A3" strokeWidth="1.4" />
      <path d="M118 228H146" stroke="#8D98A3" strokeWidth="1.4" />
      <path d="M123 213V221M123 234V246" stroke="#8D98A3" strokeWidth="2" strokeLinecap="round" />
      <circle cx="140" cy="214" r="2.4" fill={now.fridge > 0 ? 'var(--pic-fridge)' : '#C3CBD2'} />

      {/* Laundry: dryer */}
      <rect x="186" y="206" width="42" height="62" rx="4" fill="#F7F9FA" stroke="#8D98A3" strokeWidth="1.4" />
      <path d="M186 219H228" stroke="#8D98A3" strokeWidth="1.2" />
      <circle cx="207" cy="242" r="14" fill="#2C3645" stroke="#8D98A3" strokeWidth="2.4" />
      <g {...stylex.props(now.dryer > 0 && s.tumble)}>
        <path d="M197 244Q202 234 209 240T217 243Q214 252 207 252T197 244Z" fill={now.dryer > 0 ? 'var(--pic-dryer)' : '#5C6675'} />
      </g>

      {/* Heat pump */}
      <rect x="16" y="236" width="42" height="32" rx="3" fill="#EDF0F2" stroke="#8D98A3" strokeWidth="1.4" />
      <circle cx="37" cy="252" r="11.5" fill="#39424F" />
      <g {...stylex.props(now.heat > 0 && s.spin)}>
        {[0, 120, 240].map(turn => (
          <path
            key={turn}
            d="M37 252Q32 245 37 242Q43 244 37 252Z"
            transform={\`rotate(\${turn} 37 252)\`}
            fill={now.heat > 0 ? 'var(--pic-heat)' : '#8D98A3'}
          />
        ))}
      </g>

      {/* Car */}
      <ellipse cx="312" cy="268" rx="44" ry="3.5" fill="#000" opacity="0.2" />
      <path
        d="M272 258Q270 244 282 242L292 228Q295 224 301 224H322Q328 224 332 229L341 241Q353 243 353 253V260Q353 263 349 263H276Q272 263 272 258Z"
        fill="#C94B3E"
      />
      <path d="M289 241L297 230H309V241ZM313 230H322L332 241H313Z" fill="#253041" />
      <path d="M348 249H353V253H346Z" fill="#FFE9A8" />
      {[290, 335].map(cx => (
        <g key={cx}>
          <circle cx={cx} cy="262" r="8" fill="#1D222B" />
          <circle cx={cx} cy="262" r="3.4" fill="#9AA5B1" />
        </g>
      ))}

      <rect x="264" y="222" width="12" height="20" rx="3" fill="#F7F9FA" stroke="#8D98A3" strokeWidth="1.2" />
      {(Object.keys(CABLES) as Load[]).map(id => (
        <Cable key={id} id={id} watts={now[id]} />
      ))}
      <rect x="86" y="208" width="20" height="40" rx="4" fill="#DDE3E8" stroke="#56616D" strokeWidth="1.4" />
      <circle cx="96" cy="220" r="6.5" fill="#FFFFFF" stroke="#56616D" strokeWidth="1.2" />
      <path d="M97 215L93 221H96L95 225L99 219H96Z" fill="#E08A00" />
      <path d="M91 232H101M91 236H101M91 240H98" stroke="#56616D" strokeWidth="1.2" />
    </svg>
  );
}

// ============= CHART =============

const CHART = {width: 350, height: 132, max: 17};

function stackPaths() {
  const base = Array.from({length: LAST + 1}, () => 0);
  return STACK.map(id => {
    const low = [...base];
    WATTS[id].forEach((watts, i) => (base[i] += watts / 1000));
    const y = (kw: number) => (CHART.height - (kw / CHART.max) * CHART.height).toFixed(1);
    const x = (i: number) => ((i / LAST) * CHART.width).toFixed(1);
    const up = base.map((kw, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i)} \${y(kw)}\`).join('');
    const down = low
      .map((kw, i) => \`L\${x(i)} \${y(kw)}\`)
      .reverse()
      .join('');
    return {id, d: \`\${up}\${down}Z\`};
  });
}
const PATHS = stackPaths();

/** The last three hours, stacked. Drag anywhere on it to go to that minute. */
function Scrubber({tick, onChange}: {tick: number; onChange: (tick: number) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const share = (event.clientX - rect.left) / rect.width;
    onChange(Math.min(LAST, Math.max(0, Math.round(share * LAST))));
  };
  const place = (tick / LAST) * 100;
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Time"
      aria-valuemin={0}
      aria-valuemax={LAST}
      aria-valuenow={tick}
      aria-valuetext={\`\${clock(tick)}, \${say(sum(wattsAt(tick, false)))}\`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      onKeyDown={event => {
        const step = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 6, PageDown: -6}[event.key];
        if (event.key === 'Home') onChange(0);
        else if (event.key === 'End') onChange(LAST);
        else if (step) onChange(Math.min(LAST, Math.max(0, tick + step)));
        else return;
        event.preventDefault();
      }}
      {...stylex.props(s.scrubber)}>
      <svg viewBox={\`0 0 \${CHART.width} \${CHART.height}\`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.chart)}>
        {PATHS.map(path => (
          <path key={path.id} d={path.d} fill={\`var(--\${path.id})\`} stroke="var(--canvas)" strokeWidth="1" />
        ))}
        <rect
          x={(tick / LAST) * CHART.width}
          y="0"
          width={CHART.width - (tick / LAST) * CHART.width}
          height={CHART.height}
          fill="var(--canvas)"
          opacity="0.72"
        />
      </svg>
      <span {...stylex.props(s.playhead)} style={{insetInlineStart: \`\${place}%\`}}>
        <span {...stylex.props(s.grip)} />
      </span>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0F1218)',
  '--color-background-body': 'light-dark(#EDF0F3, #07090D)',
  '--color-background-muted': 'light-dark(rgba(20,30,40,.06), rgba(255,255,255,.1))',
  '--color-accent': 'light-dark(#1F5FBF, #8AB8FF)',
  '--color-text-accent': 'light-dark(#1F5FBF, #8AB8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04152F)',
  '--car': 'light-dark(#2F6FDB, #5E9BFF)',
  '--heat': 'light-dark(#E4572E, #FF7F57)',
  '--dryer': 'light-dark(#D99A00, #F2BC3B)',
  '--fridge': 'light-dark(#0E9C8A, #35CDB8)',
  '--rest': 'light-dark(#8A94A3, #77839A)',
  '--pic-car': '#3F86FF',
  '--pic-heat': '#FF6A3D',
  '--pic-dryer': '#FFB800',
  '--pic-fridge': '#19BFA9',
  '--pic-rest': '#FFFFFF',
  '--live': 'light-dark(#177A3D, #5FD98A)',
} as unknown as CSSProperties;

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const flow = stylex.keyframes({to: {strokeDashoffset: '-72px'}});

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
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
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
});

const s = stylex.create({
  time: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
    paddingInlineEnd: '10px',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  back: {height: '44px', marginInlineEnd: '8px'},
  dot: {width: '9px', height: '9px', borderRadius: '50%', backgroundColor: 'var(--live)'},
  house: {display: 'block', width: '100%', height: 'auto'},
  flow: {
    animationName: {default: flow, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  spin: {
    transformOrigin: '37px 252px',
    animationName: {default: spin, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '900ms',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  tumble: {
    transformOrigin: '207px 242px',
    animationName: {default: spin, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '1700ms',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  now: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingInline: '20px',
    paddingBlockStart: '14px',
  },
  kw: {
    margin: 0,
    fontSize: '56px',
    lineHeight: '58px',
    fontWeight: 700,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
  },
  unit: {marginInlineStart: '6px', fontSize: '22px', fontWeight: 600, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  cost: {paddingBlockEnd: '7px', textAlign: 'end'},
  costSum: {fontSize: '20px', lineHeight: '26px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  scrubber: {
    position: 'relative',
    marginInline: '20px',
    marginBlockStart: '12px',
    cursor: 'ew-resize',
    touchAction: 'pan-y',
    borderRadius: '4px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '6px',
  },
  chart: {display: 'block', width: '100%', height: '104px'},
  playhead: {
    position: 'absolute',
    insetBlock: '-2px',
    width: '2px',
    marginInlineStart: '-1px',
    backgroundColor: 'var(--color-text-primary)',
    pointerEvents: 'none',
  },
  grip: {
    position: 'absolute',
    insetBlockEnd: '-10px',
    insetInlineStart: '-10px',
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    borderWidth: '3px',
    borderStyle: 'solid',
    borderColor: 'var(--color-text-primary)',
    backgroundColor: 'var(--canvas)',
    boxSizing: 'border-box',
  },
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingInline: '20px',
    paddingBlockStart: '14px',
    paddingBlockEnd: '6px',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  list: {margin: 0, paddingInline: '20px', listStyleType: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '24px 1fr auto',
    alignItems: 'center',
    columnGap: '14px',
    minHeight: '60px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--canvas)',
  },
  off: {color: 'var(--color-text-secondary)'},
  bar: {
    height: '6px',
    marginBlockStart: '5px',
    borderRadius: '3px',
    transformOrigin: 'left',
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  watts: {fontSize: '16px', lineHeight: '22px', fontWeight: 600, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  heading: {paddingInline: '20px', paddingBlockStart: '26px', paddingBlockEnd: '8px'},
  tip: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    marginInline: '20px',
    marginBlockStart: '18px',
    paddingBlock: '16px',
    paddingInline: '18px',
    borderRadius: '20px',
    cursor: 'pointer',
    backgroundColor: 'var(--color-background-muted)',
  },
  change: {
    display: 'grid',
    gridTemplateColumns: '72px 1fr auto',
    alignItems: 'center',
    width: '100%',
    minHeight: '48px',
    fontSize: '15px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  end: {height: '28px'},
});

// ============= PAGE =============

export default function MobileHomeEnergyMeter() {
  const [tick, setTick] = useState(LAST);
  const [isDelayed, setIsDelayed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const isLive = tick === LAST;
  const now = wattsAt(tick, isDelayed);
  const total = sum(now);
  const ranked = [...LOADS].sort((a, b) => now[b.id] - now[a.id]);

  // Coming back to live replays what was missed instead of jumping over it.
  useEffect(() => {
    if (!isPlaying) return;
    if (tick === LAST) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => setTick(each => each + 1), 110);
    return () => clearTimeout(timer);
  }, [isPlaying, tick]);

  const go = (next: number) => {
    setIsPlaying(false);
    setTick(next);
  };

  // Rows glide to their new place when the order changes.
  const rows = useRef(new Map<Load, HTMLLIElement>());
  const tops = useRef(new Map<Load, number>());
  const order = ranked.map(load => load.id).join();
  useLayoutEffect(() => {
    rows.current.forEach((row, id) => {
      const top = row.offsetTop;
      const before = tops.current.get(id);
      tops.current.set(id, top);
      if (before !== undefined && before !== top && !isStill) {
        row.animate([{transform: \`translateY(\${before - top}px)\`}, {transform: 'none'}], {
          duration: 340,
          easing: 'cubic-bezier(.2,.8,.2,1)',
        });
      }
    });
  }, [order, isStill]);

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Icon icon={HomeIcon} size="md" color="accent" />
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            14 Fernhill Road
          </Heading>
          {isLive ? (
            <span {...stylex.props(s.time)}>
              <span {...stylex.props(s.dot)} />
              Live
            </span>
          ) : (
            <Button
              label="Back to live"
              variant="secondary"
              xstyle={s.back}
              onClick={() => (isStill ? go(LAST) : setIsPlaying(true))}
            />
          )}
        </header>

        <main {...stylex.props(shell.scroll)}>
          <House tick={tick} now={now} />

          <div {...stylex.props(s.now)}>
            <div>
              <p {...stylex.props(shell.note)}>{isLive ? 'Drawing now' : \`At \${clock(tick)}\`}</p>
              <p {...stylex.props(s.kw)}>
                {(total / 1000).toFixed(1)}
                <span {...stylex.props(s.unit)}>kW</span>
              </p>
            </div>
            <div {...stylex.props(s.cost)}>
              <p {...stylex.props(shell.note)}>Cost so far today</p>
              <p {...stylex.props(s.costSum)}>\${costAt(tick).toFixed(2)}</p>
            </div>
          </div>

          <Scrubber tick={tick} onChange={go} />
          <div aria-hidden="true" {...stylex.props(s.axis)}>
            <span>4 PM</span>
            <span>5 PM</span>
            <span>6 PM</span>
            <span>7 PM</span>
          </div>

          <ul {...stylex.props(s.list)}>
            {ranked.map(load => {
              const watts = now[load.id];
              return (
                <li
                  key={load.id}
                  ref={row => {
                    if (row) rows.current.set(load.id, row);
                    else rows.current.delete(load.id);
                  }}
                  {...stylex.props(s.row, watts === 0 && s.off)}>
                  <span style={{color: watts > 0 ? \`var(--\${load.id})\` : undefined, display: 'flex'}}>
                    <Icon icon={load.icon} size="lg" />
                  </span>
                  <div>
                    <div {...stylex.props(shell.strong)}>{load.name}</div>
                    {watts > 0 ? (
                      <div
                        {...stylex.props(s.bar)}
                        style={{width: \`\${Math.max(1.5, (watts / 7200) * 100)}%\`, backgroundColor: \`var(--\${load.id})\`}}
                      />
                    ) : null}
                  </div>
                  <span {...stylex.props(s.watts)}>{watts > 0 ? say(watts) : 'Off'}</span>
                </li>
              );
            })}
          </ul>

          <label {...stylex.props(s.tip)}>
            <div {...stylex.props(shell.grow)}>
              <p {...stylex.props(shell.strong)}>Charge the car after 11 PM</p>
              <p {...stylex.props(shell.note)}>
                {isDelayed ? 'Paused. It starts at 11 and is full by 5:30 AM.' : 'Night power costs 12 cents, not 31. Saves about $6.80.'}
              </p>
            </div>
            <Switch
              label="Charge the car after 11 PM"
              isLabelHidden
              value={isDelayed}
              onChange={on => {
                setIsDelayed(on);
                go(LAST);
              }}
            />
          </label>

          <Heading level={2} xstyle={[shell.section, s.heading]}>
            What changed
          </Heading>
          <ul {...stylex.props(s.list)}>
            {CHANGES.map(change => (
              <li key={\`\${change.tick}-\${change.load.id}\`}>
                <button
                  type="button"
                  onClick={() => go(change.tick)}
                  {...stylex.props(shell.tap, s.change)}>
                  <span {...stylex.props(shell.note, shell.num)}>{clock(change.tick)}</span>
                  <span>
                    {change.load.name} {change.isOn ? 'on' : 'off'}
                  </span>
                  <span {...stylex.props(shell.note, shell.num)}>
                    {change.isOn ? '+' : '−'}
                    {say(change.watts)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div {...stylex.props(s.end)} />
        </main>
      </div>
    </div>
  );
}
`;export{e as default};