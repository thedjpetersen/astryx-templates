var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Skyshed: tonight's sky, moved by one slider.
 *
 * Frame: a full-bleed sky with the time over it, the night as a draggable strip,
 *   site picker, and what is up, highest first.
 * Responsive contract: sky and strip scale with the column. From 480px up the
 *   column stays 430px wide and centered.
 * Container policy: the sky is one night photograph in both schemes, tinted by the
 *   hour, with everything that moves drawn over it; the list is flat rows
 *   on Astryx surface tokens. Red light forces dark and multiplies everything red.
 * Fixture policy: August 14, minutes after 7:30 PM. Altitudes come from each
 *   object's rise, transit and set; nothing about "up now" is stored.
 */

import {useEffect, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BellIcon, BellRingIcon, FlashlightIcon} from 'lucide-react';

import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

const THEME = {
  '--color-accent': 'light-dark(#22397F, #AFC2FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C1636)',
  '--night': '#0B1230',
} as CSSProperties;

/** Everything is multiplied by red, so quiet text has to start out nearly white. */
const RED = {colorScheme: 'dark', '--color-text-secondary': '#E4E4E4', '--color-border': 'rgba(255,255,255,0.28)'} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

// ---------------------------------------------------------------------------
// THE NIGHT
// ---------------------------------------------------------------------------

/** The photos live with the site, so the path follows wherever it is served from. */
function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

const END = 660;
const SUNSET = 42;
const DARK = 156;
const DAWN = 528;
const MOONSET = 320;
const BEST = {from: 335, to: 425, peak: 380};
/** Cloud cover each hour, percent. */
const CLOUD = [44, 40, 34, 28, 22, 14, 8, 6, 12, 22, 30, 36];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
function cloudAt(t: number): number {
  const i = clamp(t / 60, 0, 10.999);
  return Math.round(lerp(CLOUD[Math.floor(i)], CLOUD[Math.floor(i) + 1], i % 1));
}
function clock(t: number): string {
  const m = (19 * 60 + 30 + t) % 1440;
  const h = Math.floor(m / 60);
  return \`\${h % 12 === 0 ? 12 : h % 12}:\${String(m % 60).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
}
function span(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h === 0 ? \`\${m} min\` : m === 0 ? \`\${h} hr\` : \`\${h} hr \${m} min\`;
}

type Rgb = [number, number, number];
const SKY: {t: number; high: Rgb; low: Rgb}[] = [
  {t: 0, high: [74, 124, 190], low: [255, 196, 128]},
  {t: 42, high: [44, 78, 146], low: [244, 140, 98]},
  {t: 80, high: [24, 40, 96], low: [146, 88, 112]},
  {t: 118, high: [14, 22, 62], low: [52, 56, 108]},
  {t: 156, high: [8, 12, 36], low: [26, 36, 80]},
  {t: 528, high: [8, 12, 36], low: [26, 36, 80]},
  {t: 575, high: [18, 32, 84], low: [104, 84, 126]},
  {t: 620, high: [52, 86, 154], low: [240, 154, 118]},
  {t: 660, high: [92, 142, 204], low: [255, 212, 158]},
];
function skyAt(t: number): {high: string; low: string} {
  const i = clamp(SKY.findIndex(s => s.t >= t), 1, SKY.length - 1);
  const [a, b] = [SKY[i - 1], SKY[i]];
  const p = clamp((t - a.t) / (b.t - a.t), 0, 1);
  const mix = (x: Rgb, y: Rgb) => \`rgb(\${x.map((v, k) => Math.round(lerp(v, y[k], p))).join(' ')})\`;
  return {high: mix(a.high, b.high), low: mix(a.low, b.low)};
}
const darkness = (t: number) => clamp(t < 300 ? (t - 30) / (DARK - 30) : (650 - t) / (650 - DAWN), 0, 1);

type TargetId = 'saturn' | 'jupiter' | 'ring' | 'andromeda' | 'hercules';
interface Target {
  id: TargetId;
  name: string;
  kind: string;
  rise: number;
  transit: number;
  peak: number;
}
const TARGETS: Target[] = [
  {id: 'andromeda', name: 'Andromeda', kind: 'Galaxy', rise: 40, transit: 500, peak: 74},
  {id: 'ring', name: 'Ring Nebula', kind: 'Nebula', rise: -400, transit: 130, peak: 70},
  {id: 'saturn', name: 'Saturn', kind: 'Planet', rise: 90, transit: 435, peak: 46},
  {id: 'hercules', name: 'Hercules Cluster', kind: 'Star cluster', rise: -620, transit: -60, peak: 66},
  {id: 'jupiter', name: 'Jupiter', kind: 'Planet', rise: 300, transit: 740, peak: 62},
];
interface Place {
  altitude: number;
  azimuth: number;
}
function placeAt(target: {rise: number; transit: number; peak: number}, t: number): Place {
  const half = target.transit - target.rise;
  const p = (t - target.transit) / half;
  return {altitude: Math.abs(p) >= 1 ? -5 : target.peak * Math.cos((p * Math.PI) / 2), azimuth: 180 + p * 96};
}
const MOON = {rise: -300, transit: 10, peak: 34};

const SITES = [
  {id: 'yard', name: 'Backyard', trees: 21},
  {id: 'ridge', name: 'Ridge', trees: 8},
  {id: 'dam', name: 'Lake dam', trees: 13},
];

function bestMinute(target: Target, trees: number): number {
  let best = DARK;
  let score = -1;
  for (let t = DARK; t <= DAWN; t += 5) {
    const alt = placeAt(target, t).altitude;
    const value = alt < trees ? 0 : alt - (t < MOONSET ? 12 : 0) - cloudAt(t) * 0.6;
    if (value > score) [score, best] = [value, t];
  }
  return best;
}
const compass = (azimuth: number) => (azimuth < 112 ? 'east' : azimuth < 158 ? 'southeast' : azimuth < 202 ? 'south' : azimuth < 248 ? 'southwest' : 'west');

// ---------------------------------------------------------------------------
// SKY
// ---------------------------------------------------------------------------

const GROUND = 336;
const skyX = (azimuth: number) => 195 + ((azimuth - 180) / 96) * 205;
const skyY = (altitude: number) => GROUND - (altitude / 80) * 262;

/** The photograph has the faint stars. These few brighter ones turn with the hour. */
const STARS = Array.from({length: 34}, (_, i) => ({
  x: (i * 137.5) % 470,
  y: 14 + ((i * 89.3) % 240),
  r: 0.7 + ((i * 7) % 5) * 0.28,
  o: 0.4 + ((i * 11) % 6) * 0.1,
}));

const GLYPH: Record<TargetId, ReactNode> = {
  saturn: (
    <g>
      <circle r="7.500" fill="#F2D49B" />
      <ellipse rx="14" ry="4.200" fill="none" stroke="#D9B476" strokeWidth="2.600" transform="rotate(-18)" />
      <path d="M-7.500 0a7.500 7.500 0 0 1 15 0Z" fill="#F2D49B" transform="rotate(-18)" />
    </g>
  ),
  jupiter: (
    <g>
      <circle r="9" fill="#F0DCC2" />
      <path d="M-8.300-3.200h16.600M-8.800 1.800h17.600" stroke="#C48A5E" strokeWidth="2.600" />
      <circle cx="3.500" cy="4.800" r="1.700" fill="#B9603C" />
    </g>
  ),
  ring: (
    <g fill="none">
      <ellipse rx="8.500" ry="6.500" stroke="#7FD9D0" strokeWidth="4.400" />
      <ellipse rx="10.500" ry="8.500" stroke="#E88A7A" strokeWidth="1.600" />
      <circle r="1.300" fill="#FFFFFF" />
    </g>
  ),
  andromeda: (
    <g transform="rotate(-28)">
      <ellipse rx="15" ry="5" fill="#8FA7E8" opacity="0.55" />
      <ellipse rx="10" ry="3" fill="#C9D5FA" />
      <circle r="2.600" fill="#FFFFFF" />
    </g>
  ),
  hercules: (
    <g fill="#FFE9B8">
      {[
        [0, 0, 2.6],
        [4, -3, 1.7],
        [-4, -2, 1.8],
        [2, 5, 1.6],
        [-3, 4, 1.6],
        [7, 2, 1.3],
        [-8, 1, 1.3],
        [1, -7, 1.4],
        [6, 7, 1.1],
        [-6, -6, 1.1],
        [9, -5, 1],
        [-1, 9, 1],
      ].map(([x, y, r]) => (
        <circle key={\`\${x}\${y}\`} cx={x} cy={y} r={r} />
      ))}
    </g>
  ),
};

/** Tree line: a row of firs whose height is the site's blocked angle. */
function treeLine(trees: number): string {
  const top = skyY(trees);
  let d = \`M-10 400V\${top + 24}\`;
  for (let i = 0; i < 27; i += 1) {
    const x = -8 + i * 15.600;
    const tip = top + ((i * 53) % 17);
    d += \`L\${x} \${tip + 26}L\${x + 7.800} \${tip}L\${x + 15.600} \${tip + 26}\`;
  }
  return \`\${d}L420 400Z\`;
}

function Sky({t, trees, picked, onPick}: {t: number; trees: number; picked: TargetId | null; onPick: (id: TargetId) => void}) {
  const sky = skyAt(t);
  const dark = darkness(t);
  const cloud = cloudAt(t);
  const moon = placeAt(MOON, t);
  const fir = treeLine(trees);
  return (
    <div {...stylex.props(styles.backdrop)}>
      <img
        src={photo('catalog/shop-night-sky.webp')}
        alt=""
        draggable={false}
        {...stylex.props(styles.night)}
        style={{transform: \`translateX(\${-50 + (t / END - 0.5) * 7}%)\`}}
      />
      <svg viewBox="0 0 390 384" role="group" aria-label={\`The southern sky at \${clock(t)}\`} {...stylex.props(styles.sky)}>
        <defs>
          <linearGradient id="skyshed-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={sky.high} />
            <stop offset="0.920" stopColor={sky.low} />
          </linearGradient>
        </defs>
        <rect width="390" height="384" fill="url(#skyshed-sky)" opacity={0.94 * (1 - dark)} />
        <g fill="#fff" opacity={dark * (1 - cloud / 160) * (t < MOONSET ? 0.8 : 1)}>
          {STARS.map((s, i) => {
            const x = ((s.x + t * 0.36) % 470) - 40;
            return <circle key={i} cx={x} cy={s.y + (x - 195) ** 2 * 0.0008} r={s.r} opacity={s.o} />;
          })}
        </g>
        {moon.altitude > 0 ? (
          <g transform={\`translate(\${skyX(moon.azimuth)} \${skyY(moon.altitude)})\`}>
            <circle r="30" fill="#FFF6DC" opacity="0.1" />
            <circle r="15" fill="#54608C" />
            <path d="M0-15a15 15 0 0 1 0 30a21 21 0 0 0 0-30Z" fill="#FFF3D2" />
            <path d="M0-15a15 15 0 0 1 0 30Z" fill="#FFF3D2" />
          </g>
        ) : null}
        {TARGETS.map(target => {
          const {altitude, azimuth} = placeAt(target, t);
          if (altitude < 1) return null;
          const x = skyX(azimuth);
          const isPicked = picked === target.id;
          const label = target.name.split(' ')[0];
          const isRight = x > 330;
          return (
            <g
              key={target.id}
              role="button"
              tabIndex={-1}
              aria-label={target.name}
              transform={\`translate(\${x} \${skyY(altitude)})\`}
              opacity={0.25 + dark * 0.75}
              {...stylex.props(styles.star)}
              onClick={() => onPick(target.id)}>
              <circle r="24" fill="transparent" />
              {isPicked ? <circle r="22" fill="none" stroke="#fff" strokeWidth="2.200" /> : null}
              {GLYPH[target.id]}
              {altitude > trees + 4 && dark > 0.25 ? (
                <text x={isRight ? -28 : 28} y="5" textAnchor={isRight ? 'end' : 'start'} fill="#fff" fontSize="14" fontWeight={isPicked ? 700 : 600} {...stylex.props(styles.label)}>
                  {label}
                </text>
              ) : null}
            </g>
          );
        })}
        <g fill="#AEB9DA" opacity={cloud / 110} {...stylex.props(styles.clouds)}>
          <path d={\`M\${-60 + t * 0.09} 128q24-26 58-12 24-28 62-8 40-10 46 20Z\`} />
          <path d={\`M\${200 + t * 0.09} 92q20-24 50-10 28-22 56 0 34-4 36 18H\${200 + t * 0.09}Z\`} />
          <path d={\`M\${70 + t * 0.12} 214q28-28 64-10 32-18 58 4 30-2 34 14H\${70 + t * 0.12}Z\`} />
        </g>
        <path d={fir} fill="#070B1C" />
        <rect y={skyY(trees) + 22} width="390" height="384" fill="#070B1C" />
        <g transform="translate(286 312)">
          <path d="M0 24h72v60H0Z" fill="#11172F" />
          <path d="M-6 26 30 2l8 6-34 22Z" fill="#1D2547" />
          <path d="M78 26 42 2l12-2 32 24Z" fill="#1D2547" />
          <path d="M33 26 52-8" stroke="#8E9CC9" strokeWidth="7" strokeLinecap="round" />
          <path d="M14 42h18v14H14Z" fill="#FF6A4D" />
        </g>
      </svg>
      <span aria-hidden {...stylex.props(styles.veil)} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// NIGHT STRIP
// ---------------------------------------------------------------------------

const stripX = (t: number) => 20 + (t / END) * 350;
const cloudPath = \`M\${stripX(0)} 44\${CLOUD.map((c, i) => \`L\${stripX(i * 60)} \${44 - c * 0.62}\`).join('')}V44Z\`;

function NightStrip({t, onChange}: {t: number; onChange: (t: number) => void}) {
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 390;
    onChange(clamp(Math.round(((x - 20) / 350) * (END / 5)) * 5, 0, END));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = {ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 60, PageDown: -60}[event.key];
    if (step == null) return;
    event.preventDefault();
    onChange(clamp(t + step, 0, END));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Time tonight"
      aria-valuemin={0}
      aria-valuemax={END}
      aria-valuenow={t}
      aria-valuetext={\`\${clock(t)}, \${cloudAt(t)}% cloud\`}
      {...stylex.props(styles.strip)}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      onKeyDown={onKeyDown}>
      <svg viewBox="0 0 390 84" aria-hidden {...stylex.props(styles.stripArt)}>
        <defs>
          <linearGradient id="skyshed-night" x1="0" x2="1">
            <stop offset="0" stopColor="#F0A070" />
            <stop offset="0.080" stopColor="#B8708A" />
            <stop offset="0.170" stopColor="#3A427E" />
            <stop offset="0.236" stopColor="#0F1738" />
            <stop offset="0.800" stopColor="#0F1738" />
            <stop offset="0.880" stopColor="#4A4A88" />
            <stop offset="0.950" stopColor="#D08088" />
            <stop offset="1" stopColor="#F6B888" />
          </linearGradient>
          <clipPath id="skyshed-clip">
            <rect x="20" y="8" width="350" height="44" rx="12" />
          </clipPath>
        </defs>
        <g clipPath="url(#skyshed-clip)">
          <rect x="20" y="8" width="350" height="44" fill="url(#skyshed-night)" />
          <path d={cloudPath} transform="translate(0 8)" fill="#C6D0EE" opacity="0.5" />
          <rect x="20" y="8" width={stripX(MOONSET) - 20} height="5" fill="#FFE9B0" />
        </g>
        <rect x={stripX(BEST.from)} y="6" width={stripX(BEST.to) - stripX(BEST.from)} height="48" rx="10" fill="none" stroke="#7BE0A8" strokeWidth="3" />
        {[30, 150, 270, 390, 510, 630].map(m => (
          <text key={m} x={stripX(m)} y="74" textAnchor="middle" fontSize="13" fill="var(--color-text-secondary)">
            {clock(m).replace(':00', '')}
          </text>
        ))}
        <g transform={\`translate(\${stripX(t)} 0)\`}>
          <rect x="-7" y="1" width="14" height="58" rx="7" fill="#fff" stroke="var(--night)" strokeWidth="2.500" />
        </g>
      </svg>
    </div>
  );
}

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  brand: {position: 'relative', display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1, color: '#FFFFFF'},
  scene: {position: 'relative', flexShrink: 0},
  backdrop: {position: 'relative', overflow: 'hidden', backgroundColor: '#080C24'},
  // Taller than the scene, so the photograph's shoreline sits where the drawn trees start.
  night: {position: 'absolute', top: 0, left: '50%', height: '122%', width: 'auto', maxWidth: 'none', userSelect: 'none', transitionProperty: 'transform', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'ease-out'},
  veil: {position: 'absolute', insetInline: 0, top: 0, height: '104px', pointerEvents: 'none', backgroundImage: 'linear-gradient(180deg, rgba(6,9,28,0.62), rgba(6,9,28,0.4) 50%, rgba(6,9,28,0))'},
  clouds: {filter: 'blur(9px)'},
  label: {paintOrder: 'stroke', stroke: 'rgba(6,9,28,0.8)', strokeWidth: '4px', strokeLinejoin: 'round'},
  sky: {position: 'relative', display: 'block', width: '100%', height: 'auto', fontFamily: 'var(--font-family-body)'},
  star: {cursor: 'pointer', outlineStyle: 'none'},
  over: {position: 'absolute', insetInline: 0, top: 0, display: 'flex', alignItems: 'center', height: '60px', paddingInlineStart: '20px', paddingInlineEnd: '8px'},
  lamp: {display: 'flex', alignItems: 'center', gap: '8px', height: '44px', paddingInline: '14px', borderRadius: '22px', color: '#FFFFFF', fontSize: '15px', fontWeight: 600, backgroundColor: 'rgba(8,12,36,0.42)', outlineColor: '#FFFFFF'},
  lampOn: {backgroundColor: '#FFFFFF', color: '#0B1230'},
  now: {display: 'flex', alignItems: 'center', gap: '12px', paddingInline: '20px', paddingTop: '14px'},
  time: {margin: 0, fontSize: '34px', lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  strip: {flexShrink: 0, marginTop: '8px', touchAction: 'pan-y', cursor: 'pointer', ...focus, outlineOffset: '-2px'},
  stripArt: {display: 'block', width: '100%', height: 'auto', fontFamily: 'var(--font-family-body)', userSelect: 'none'},
  site: {paddingInline: '16px', paddingTop: '8px', paddingBottom: '8px'},
  row: {display: 'flex', alignItems: 'center', gap: '4px', minHeight: '72px', paddingInlineEnd: '12px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  rowMain: {display: 'flex', alignItems: 'center', gap: '14px', flexGrow: 1, minWidth: 0, minHeight: '72px', paddingInlineStart: '20px'},
  token: {display: 'block', flexShrink: 0, width: '48px', height: '48px', borderRadius: '24px', backgroundColor: 'var(--night)'},
  tokenOff: {opacity: 0.45},
  bell: {display: 'grid', placeItems: 'center', width: '48px', height: '48px', flexShrink: 0, borderRadius: '24px', color: 'var(--color-text-secondary)'},
  bellOn: {color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)'},
  red: {position: 'absolute', inset: 0, zIndex: 60, pointerEvents: 'none', backgroundColor: '#FF2B14', mixBlendMode: 'multiply'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '20px', zIndex: 30, pointerEvents: 'none'},
});

function ShedMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden {...stylex.props(styles.block)}>
      <path d="M3 15h24v13H3Z" fill="#fff" />
      <path d="M0 15 11 6l3 3-7 6ZM30 15 21 7l-3 2 6 6Z" fill="#fff" />
      <path d="m16 0 1.500 3.500L21 5l-3.500 1.500L16 10l-1.500-3.500L11 5l3.500-1.500Z" fill="#FFD778" />
    </svg>
  );
}

function summary(t: number): string {
  const cloud = cloudAt(t);
  if (t < SUNSET) return \`The sun sets in \${span(SUNSET - t)}\`;
  if (t < DARK) return \`Fully dark in \${span(DARK - t)}\`;
  if (t > DAWN) return 'Dawn is washing it out';
  return \`\${t < MOONSET ? 'Moon still up' : 'Dark, no moon'}, \${cloud}% cloud\`;
}

export default function MobileStargazingTonightTemplate() {
  const [t, setT] = useState(BEST.peak);
  const [siteId, setSiteId] = useState('ridge');
  const [picked, setPicked] = useState<TargetId | null>('saturn');
  const [bells, setBells] = useState<TargetId[]>(['andromeda']);
  const [isRed, setRed] = useState(false);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const site = SITES.find(s => s.id === siteId) ?? SITES[1];
  const isBest = t >= BEST.from && t <= BEST.to;

  const rows = TARGETS.map(target => ({target, ...placeAt(target, t)})).sort((a, b) => b.altitude - a.altitude);

  const where = (target: Target, altitude: number, azimuth: number) => {
    if (altitude < 1) return t < target.transit ? \`Rises at \${clock(target.rise)}\` : \`Set at \${clock(2 * target.transit - target.rise)}\`;
    if (altitude < site.trees) return \`Behind the trees, \${compass(azimuth)}\`;
    return \`\${Math.round(altitude)}° up, \${compass(azimuth)}\`;
  };
  const toggleBell = (target: Target) => {
    const before = bells;
    const isOn = bells.includes(target.id);
    setBells(isOn ? bells.filter(id => id !== target.id) : [...bells, target.id]);
    setToast({
      text: isOn ? \`No reminder for \${target.name}\` : \`Reminder at \${clock(bestMinute(target, site.trees))}\`,
      undo: () => setBells(before),
    });
  };

  return (
    <div {...stylex.props(styles.page)} style={{...THEME, ...(isRed ? RED : null)}}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.scene)}>
            <Sky t={t} trees={site.trees} picked={picked} onPick={setPicked} />
            <header {...stylex.props(styles.over)}>
              <span {...stylex.props(styles.brand)}>
                <ShedMark />
                <Heading level={1} style={{color: '#FFFFFF'}}>
                  Skyshed
                </Heading>
              </span>
              <button type="button" aria-pressed={isRed} {...stylex.props(styles.press, styles.lamp, isRed && styles.lampOn)} onClick={() => setRed(!isRed)}>
                <Icon icon={FlashlightIcon} size="sm" color="inherit" />
                Red light
              </button>
            </header>
          </div>

          <div {...stylex.props(styles.now)}>
            <div {...stylex.props(styles.grow)} aria-live="polite">
              <p {...stylex.props(styles.time)}>{clock(t)}</p>
              <p {...stylex.props(styles.sub)}>{summary(t)}</p>
            </div>
            <Button label={isBest ? 'Best time' : 'Go to best'} variant={isBest ? 'secondary' : 'primary'} isDisabled={isBest} style={{height: 48, paddingInline: 18, fontSize: 16}} onClick={() => setT(BEST.peak)} />
          </div>
          <NightStrip t={t} onChange={setT} />

          <div {...stylex.props(styles.site)}>
            <SegmentedControl label="Site" layout="fill" size="lg" style={{height: 48}} value={siteId} onChange={setSiteId}>
              {SITES.map(s => (
                <SegmentedControlItem key={s.id} value={s.id} label={s.name} style={{height: 44}} />
              ))}
            </SegmentedControl>
          </div>

          <ul aria-label="What is up" {...stylex.props(styles.list)}>
            {rows.map(({target, altitude, azimuth}) => {
              const isUp = altitude >= site.trees;
              const hasBell = bells.includes(target.id);
              return (
                <li key={target.id} {...stylex.props(styles.row)}>
                  <button
                    type="button"
                    aria-pressed={picked === target.id}
                    {...stylex.props(styles.press, styles.rowMain)}
                    onClick={() => {
                      setPicked(target.id);
                      setT(bestMinute(target, site.trees));
                    }}>
                    <svg viewBox="-24 -24 48 48" aria-hidden {...stylex.props(styles.token, !isUp && styles.tokenOff)}>
                      {GLYPH[target.id]}
                    </svg>
                    <span {...stylex.props(styles.grow)}>
                      <p {...stylex.props(styles.title)}>{target.name}</p>
                      <p {...stylex.props(styles.sub)}>{where(target, altitude, azimuth)}</p>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hasBell}
                    aria-label={\`Remind me about \${target.name}\`}
                    {...stylex.props(styles.press, styles.bell, hasBell && styles.bellOn)}
                    onClick={() => toggleBell(target)}>
                    <Icon icon={hasBell ? BellRingIcon : BellIcon} size="md" color="inherit" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        {isRed ? <div aria-hidden {...stylex.props(styles.red)} /> : null}
      </main>
    </div>
  );
}
`;export{e as default};