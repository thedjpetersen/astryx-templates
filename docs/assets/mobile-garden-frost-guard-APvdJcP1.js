var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Coldframe, tonight's frost drawn over your own garden.
 *
 * Frame: the garden at night, with the temperature running across its sky | six
 * beds, the ones in trouble first | one button for all of them.
 *
 * Drag across the sky to move through the night and watch beds frost over when it
 * drops past what they can take. Cover a bed and it stays six degrees warmer. The
 * basil is in a pot, so it goes indoors instead. Whatever you put on tonight turns
 * into tomorrow morning's list.
 *
 * Responsive contract: one 430px column at every width, full height. The garden
 * scales with the column; the beds scroll under it.
 *
 * Color policy: the garden is a night scene in both modes. Everything below it
 * uses tokens and one frost blue.
 *
 * Fixture policy: one fixed night, 6 PM to 8 AM. No clock is read.
 */

import {useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, SunriseIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const PALETTE = {
  '--stage': 'light-dark(#FBFCFB, #0F1413)',
  '--page': 'light-dark(#E4EBE8, #18201E)',
  '--color-accent': 'light-dark(#24508F, #9CC4FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B2240)',
  '--color-accent-muted': 'light-dark(#E0EAF8, #1D3252)',
  '--risk': 'light-dark(#C2410C, #FF9361)',
  '--safe': 'light-dark(#2F7D4F, #74CF97)',
} as CSSProperties;

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--page)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '8px',
    minHeight: '60px',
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
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= TONIGHT =============

const HOURS = ['6 PM', '7 PM', '8 PM', '9 PM', '10 PM', '11 PM', '12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM', '7 AM', '8 AM'];
const TEMPS = [46, 44, 41, 39, 37, 35, 33, 31, 30, 29, 29.5, 31, 34, 39, 45];
const COLDEST = 9;
const LOW = 29;
const COVER = 6;

type BedId = 'tomato' | 'basil' | 'pepper' | 'lettuce' | 'kale' | 'garlic';

interface Bed {
  id: BedId;
  name: string;
  /** Damage starts below this. */
  limit: number;
  isPot?: boolean;
  x: number;
  y: number;
  morning: string;
}

const BEDS: Bed[] = [
  {id: 'tomato', name: 'Tomatoes', limit: 33, x: 76, y: 270, morning: 'Take the cover off the tomatoes'},
  {id: 'pepper', name: 'Peppers', limit: 35, x: 314, y: 270, morning: 'Take the cover off the peppers'},
  {id: 'basil', name: 'Basil', limit: 38, isPot: true, x: 195, y: 270, morning: 'Carry the basil back out'},
  {id: 'lettuce', name: 'Lettuce', limit: 28, x: 76, y: 344, morning: 'Take the cover off the lettuce'},
  {id: 'kale', name: 'Kale', limit: 20, x: 195, y: 344, morning: 'Take the cover off the kale'},
  {id: 'garlic', name: 'Garlic', limit: 15, x: 314, y: 344, morning: 'Take the cover off the garlic'},
];

/** Will it be hurt by this hour of the night? */
function isHurt(bed: Bed, isGuarded: boolean, hour: number): boolean {
  if (isGuarded && bed.isPot) return false;
  const coldest = Math.min(...TEMPS.slice(0, hour + 1));
  return coldest + (isGuarded ? COVER : 0) < bed.limit;
}

// ============= PLANTS =============

function Leaf({x, y, turn, size, fill}: {x: number; y: number; turn: number; size: number; fill: string}) {
  return <path d="M0 0C5-5 5-13 0-19C-5-13-5-5 0 0Z" fill={fill} transform={\`translate(\${x} \${y}) rotate(\${turn}) scale(\${size})\`} />;
}

function Plants({id, isFrosted, isAlone}: {id: BedId; isFrosted: boolean; isAlone?: boolean}) {
  const tint = (color: string) => (isFrosted ? \`color-mix(in oklab, \${color} 34%, #DCEBFA)\` : color);
  if (id === 'tomato') {
    return (
      <g>
        {[-32, 0, 32].map((x, i) => (isAlone && i !== 1 ? null : (
          <g key={x} transform={\`translate(\${x} \${i === 1 ? -4 : 0})\`}>
            <path d="M0 2V-44" stroke={tint('#B58A55')} strokeWidth="2" />
            {[-60, -20, 25, 62].map(turn => (
              <Leaf key={turn} x={0} y={-6} turn={turn} size={1.05} fill={tint('#3F8C46')} />
            ))}
            {[-48, 0, 46].map(turn => (
              <Leaf key={turn} x={0} y={-20} turn={turn} size={0.95} fill={tint('#58A957')} />
            ))}
            <circle cx="-7" cy="-13" r="4.600" fill={tint('#E8432F')} />
            <circle cx="7" cy="-19" r="4.200" fill={tint('#F0573E')} />
            <circle cx="1" cy="-30" r="3.600" fill={tint('#F28A3A')} />
          </g>
        )))}
      </g>
    );
  }
  if (id === 'pepper') {
    return (
      <g>
        {[-30, 2, 33].map((x, i) => (isAlone && i !== 1 ? null : (
          <g key={x} transform={\`translate(\${x} \${i === 1 ? -4 : 0})\`}>
            <path d="M0 2V-22" stroke={tint('#4C8B3F')} strokeWidth="2.500" />
            {[-70, -32, 0, 34, 70].map(turn => (
              <Leaf key={turn} x={0} y={-14} turn={turn} size={1.1} fill={tint(i === 1 ? '#4E9E4A' : '#3C8644')} />
            ))}
            <path d="M-8-16c-3 5-2 11 1 14 3-3 4-10 2-14Z" fill={tint('#F5B62C')} />
            <path d="M6-18c-2 5-1 11 2 14 3-4 3-10 1-14Z" fill={tint('#E8432F')} />
          </g>
        )))}
      </g>
    );
  }
  if (id === 'lettuce') {
    return (
      <g>
        {[-34, 0, 34].map((x, i) => (isAlone && i !== 1 ? null : (
          <g key={x} transform={\`translate(\${x} \${i === 1 ? -4 : 1})\`}>
            {[-74, -40, 0, 40, 74].map((turn, j) => (
              <Leaf key={turn} x={0} y={0} turn={turn} size={1.1} fill={tint(j % 2 ? '#A6D65B' : '#8CC64B')} />
            ))}
            <Leaf x={0} y={1} turn={-16} size={0.72} fill={tint('#D2EE8F')} />
            <Leaf x={0} y={1} turn={18} size={0.72} fill={tint('#D2EE8F')} />
          </g>
        )))}
      </g>
    );
  }
  if (id === 'kale') {
    return (
      <g>
        {[-34, 0, 34].map((x, i) => (isAlone && i !== 1 ? null : (
          <g key={x} transform={\`translate(\${x} \${i === 1 ? -4 : 1})\`}>
            {[-58, -20, 22, 58].map(turn => (
              <g key={turn} transform={\`rotate(\${turn})\`}>
                <path d="M0 0c-6-4-9-8-7-12-4-3-2-8 1-9-2-5 3-8 6-7 3-1 8 2 6 7 3 1 5 6 1 9 2 4-1 8-7 12Z" fill={tint('#2D6A5F')} />
                <path d="M0 0V-22" stroke={tint('#8FC7B5')} strokeWidth="1.400" />
              </g>
            ))}
          </g>
        )))}
      </g>
    );
  }
  if (id === 'garlic') {
    return (
      <g fill="none" strokeLinecap="round" strokeWidth="3">
        {[-38, -23, -8, 8, 23, 38].map((x, i) => (isAlone && Math.abs(x) > 8 ? null : (
          <g key={x} transform={\`translate(\${x} \${i % 2 ? -4 : 1})\`} stroke={tint(i % 2 ? '#7DB86A' : '#5FA25A')}>
            <path d="M0 0C-1-12-3-22-9-28M0 0C1-14 1-26 0-34M0 0C1-12 5-20 10-25" />
          </g>
        )))}
      </g>
    );
  }
  return (
    <g>
      {[-52, -26, 0, 26, 52].map(turn => (
        <Leaf key={turn} x={0} y={-12} turn={turn} size={1.35} fill={tint(turn % 52 === 0 ? '#5DB04E' : '#459A41')} />
      ))}
      <Leaf x={-4} y={-22} turn={-20} size={0.9} fill={tint('#86CF6C')} />
      <Leaf x={5} y={-22} turn={24} size={0.9} fill={tint('#86CF6C')} />
      <path d="M-19-14h38l-4 26a4 4 0 0 1-4 3h-22a4 4 0 0 1-4-3Z" fill={tint('#C96B41')} />
      <rect x="-22" y="-18" width="44" height="8" rx="3" fill={tint('#DE8155')} />
    </g>
  );
}

// ============= GARDEN =============

const W = 390;
const H = 384;
const xAt = (hour: number) => 26 + (hour / 14) * (W - 52);
const yAt = (temp: number) => 210 - (temp - 26) * 4.7;

/** Smooth between hours, and never colder or warmer than the forecast. */
const CURVE = (() => {
  const step = xAt(1) - xAt(0);
  const ys = TEMPS.map(yAt);
  const slope = ys.slice(1).map((y, i) => y - ys[i]);
  const tangent = ys.map((_, i) => {
    const before = slope[i - 1] ?? slope[0];
    const after = slope[i] ?? slope[slope.length - 1];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  let d = \`M\${xAt(0)} \${ys[0]}\`;
  for (let i = 0; i < slope.length; i += 1) {
    d += \`C\${xAt(i) + step / 3} \${ys[i] + tangent[i] / 3} \${xAt(i + 1) - step / 3} \${ys[i + 1] - tangent[i + 1] / 3} \${xAt(i + 1)} \${ys[i + 1]}\`;
  }
  return d;
})();

const STARS = Array.from({length: 34}, (_, i) => ({
  x: (i * 97 + 23) % W,
  y: (i * 53 + 11) % 178,
  r: 0.7 + ((i * 7) % 5) * 0.22,
}));

const g = stylex.create({
  scene: {position: 'relative', flexShrink: 0, overflow: 'hidden', color: '#FFFFFF', backgroundColor: '#0E1A33'},
  svg: {display: 'block', width: '100%', height: 'auto'},
  sky: {transitionProperty: 'opacity', transitionDuration: '300ms'},
  scrub: {
    position: 'absolute',
    insetInline: 0,
    top: '17%',
    height: '42%',
    touchAction: 'pan-y',
    cursor: 'ew-resize',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    outlineOffset: '-4px',
    borderRadius: '18px',
  },
  bed: {
    position: 'absolute',
    width: '31%',
    height: '18.500%',
    transform: 'translate(-50%, -62%)',
    borderRadius: '16px',
    outlineColor: '#FFFFFF',
  },
  cover: {
    transitionProperty: 'opacity, transform',
    transitionDuration: {default: '380ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  coverOff: {opacity: 0, transform: 'translateY(-34px)'},
  head: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(8px, env(safe-area-inset-top))',
  },
  name: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650, color: '#FFFFFF'},
  sunrise: {
    position: 'relative',
    color: '#FFFFFF',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.14)'},
    outlineColor: '#FFFFFF',
  },
});

function Garden({hour, guarded, onHour, onToggle}: {hour: number; guarded: BedId[]; onHour: (hour: number) => void; onToggle: (bed: Bed) => void}) {
  const box = useRef<HTMLDivElement | null>(null);
  const fromPointer = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((event.clientX - rect.left) / rect.width) * W;
    onHour(Math.max(0, Math.min(14, Math.round(((x - 26) / (W - 52)) * 14))));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to: Record<string, number> = {ArrowLeft: hour - 1, ArrowRight: hour + 1, Home: 0, End: 14};
    if (to[event.key] == null) return;
    event.preventDefault();
    onHour(Math.max(0, Math.min(14, to[event.key])));
  };
  const dusk = Math.max(0, 1 - hour / 4);
  const dawn = Math.max(0, (hour - 10.5) / 3.5);
  const x = xAt(hour);
  const y = yAt(TEMPS[hour]);
  const flagX = Math.max(50, Math.min(W - 50, x));
  const isBasilIn = guarded.includes('basil');
  return (
    <>
      <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(g.svg)}>
        <defs>
          <linearGradient id="cf-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0A1430" />
            <stop offset="1" stopColor="#25427A" />
          </linearGradient>
          <linearGradient id="cf-dusk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2C2A66" />
            <stop offset="0.6" stopColor="#8A4C86" />
            <stop offset="1" stopColor="#F08A6B" />
          </linearGradient>
          <linearGradient id="cf-dawn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2B5C9E" />
            <stop offset="0.6" stopColor="#7C93C4" />
            <stop offset="1" stopColor="#F2B69A" />
          </linearGradient>
          <clipPath id="cf-cold">
            <rect x="0" y={yAt(32)} width={W} height="60" />
          </clipPath>
        </defs>
        <rect width={W} height="250" fill="url(#cf-night)" />
        <rect width={W} height="250" fill="url(#cf-dusk)" opacity={dusk} {...stylex.props(g.sky)} />
        <rect width={W} height="250" fill="url(#cf-dawn)" opacity={dawn} {...stylex.props(g.sky)} />
        <g fill="#FFFFFF" opacity={Math.max(0.05, 1 - dusk - dawn)} {...stylex.props(g.sky)}>
          {STARS.map((star, i) => (
            <circle key={i} cx={star.x} cy={star.y} r={star.r} opacity={0.35 + (i % 4) * 0.18} />
          ))}
        </g>

        <path d="M0 222c50-16 96-14 150-4s120 8 240-10v50H0Z" fill="#16324A" />
        <g>
          <path d="M150 236v-34l26-19 26 19v34Z" fill="#0F2236" />
          <path d="M144 205l32-24 32 24" fill="none" stroke="#1F3D58" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          <rect x="164" y="205" width="24" height="22" rx="2" fill="#FFD98A" />
          {isBasilIn && (
            <g transform="translate(176 224) scale(.42)">
              <Plants id="basil" isFrosted={false} />
            </g>
          )}
          <path d="M176 205v22M164 216h24" stroke="#0F2236" strokeWidth="1.500" opacity={isBasilIn ? 0.25 : 1} />
        </g>
        <path d="M0 236c90-12 280-12 390 0v148H0Z" fill="#1E3A2E" />
        <path d="M0 300c120-14 270-14 390 0v84H0Z" fill="#234535" />

        {BEDS.map(bed => {
          const isGuarded = guarded.includes(bed.id);
          const isFrosted = isHurt(bed, isGuarded, hour);
          return (
            <g key={bed.id} transform={\`translate(\${bed.x} \${bed.y})\`}>
              {bed.isPot ? (
                <>
                  <ellipse cx="0" cy="16" rx="28" ry="6" fill="#10251C" />
                  {!isGuarded && <Plants id="basil" isFrosted={isFrosted} />}
                </>
              ) : (
                <>
                  <path d="M-46-10H46L56 10H-56Z" fill={isFrosted ? '#7D8794' : '#4A3122'} />
                  <Plants id={bed.id} isFrosted={isFrosted} />
                  <rect x="-57" y="9" width="114" height="13" rx="2" fill={isFrosted ? '#A79C97' : '#8D6240'} />
                  <path d="M-57 15.500h114" stroke="#000" strokeOpacity="0.18" />
                  <g {...stylex.props(g.cover, !isGuarded && g.coverOff)}>
                    <g transform={bed.id === 'tomato' ? 'translate(0 -4) scale(1 1.34)' : undefined}>
                      <path d="M-57 12C-57-54 57-54 57 12Z" fill="#EAF4FF" opacity="0.4" />
                      <path
                        d="M-57 12C-57-54 57-54 57 12M-30 12C-30-46-12-48-6-37M30 12C30-46 12-48 6-37M0 12V-37"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1.800"
                        strokeLinecap="round"
                        opacity="0.85"
                      />
                    </g>
                  </g>
                </>
              )}
              {isFrosted && (
                <g stroke="#FFFFFF" strokeWidth="1.500" strokeLinecap="round">
                  {[
                    [-34, -36],
                    [28, -40],
                    [4, -46],
                  ].map(([sx, sy]) => (
                    <path key={sx} d={\`M\${sx - 4} \${sy}h8M\${sx - 2} \${sy - 3.500}l4 7M\${sx + 2} \${sy - 3.500}l-4 7\`} />
                  ))}
                </g>
              )}
            </g>
          );
        })}

        <path d={\`\${CURVE}V0H\${xAt(0)}Z\`} fill="#7FB6FF" opacity="0.55" clipPath="url(#cf-cold)" />
        <path d={\`M0 \${yAt(32)}H\${W}\`} stroke="#FFFFFF" strokeWidth="1" strokeDasharray="2 5" opacity="0.7" />
        <text x={W - 12} y={yAt(32) - 6} textAnchor="end" fontSize="12" fill="#FFFFFF" opacity="0.85">
          Freezing
        </text>
        <path d={CURVE} fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        <path d={\`M\${x} \${y}V\${yAt(48) - 2}\`} stroke="#FFFFFF" strokeWidth="1.500" opacity="0.7" />
        <circle cx={x} cy={y} r="8" fill={TEMPS[hour] < 32 ? '#8FC3FF' : '#FFFFFF'} stroke="#13254A" strokeWidth="3" />
        <g transform={\`translate(\${flagX} \${yAt(48) - 20})\`}>
          <rect x="-46" y="-15" width="92" height="30" rx="15" fill="#FFFFFF" />
          <text y="5" textAnchor="middle" fontSize="14" fontWeight="700" fill="#13254A" style={{fontVariantNumeric: 'tabular-nums'}}>
            {HOURS[hour]} {Math.round(TEMPS[hour])}°
          </text>
        </g>
      </svg>
      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label="Hour of the night"
        aria-valuemin={0}
        aria-valuemax={14}
        aria-valuenow={hour}
        aria-valuetext={\`\${HOURS[hour]}, \${Math.round(TEMPS[hour])} degrees\`}
        {...stylex.props(g.scrub)}
        onKeyDown={onKeyDown}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          fromPointer(event);
        }}
        onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
        }}
      />
      {BEDS.map(bed => (
        <button
          key={bed.id}
          type="button"
          aria-pressed={guarded.includes(bed.id)}
          aria-label={bed.isPot ? \`\${bed.name} indoors\` : \`Cover \${bed.name}\`}
          {...stylex.props(shell.tap, g.bed)}
          style={{left: \`\${(bed.x / W) * 100}%\`, top: \`\${(bed.y / H) * 100}%\`}}
          onClick={() => onToggle(bed)}
        />
      ))}
    </>
  );
}

// ============= STYLES =============

const s = stylex.create({
  verdict: {paddingInline: '20px', paddingBlock: '16px 6px'},
  list: {margin: 0, padding: 0, listStyleType: 'none', paddingBlockEnd: '16px'},
  row: {
    display: 'grid',
    gridTemplateColumns: '44px 1fr auto',
    alignItems: 'center',
    gap: '14px',
    paddingInline: '16px',
    minHeight: '72px',
  },
  icon: {
    width: '44px',
    height: '44px',
    borderRadius: '14px',
    overflow: 'hidden',
  },
  rowTop: {display: 'flex', alignItems: 'baseline', gap: '8px'},
  bed: {fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  risk: {fontSize: '14px', color: 'var(--risk)', fontWeight: 600},
  safe: {fontSize: '14px', color: 'var(--safe)', fontWeight: 600},
  gauge: {display: 'block', width: '100%', height: '18px', overflow: 'visible', marginBlockStart: '4px'},
  move: {
    transitionProperty: 'cx, width, x, fill',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  toggle: {
    minWidth: '92px',
    height: '44px',
    paddingInline: '14px',
    borderRadius: '22px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'},
  },
  toggleOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-accent)'},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  tasks: {margin: 0, marginInline: '-10px', padding: 0, listStyleType: 'none'},
  task: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '56px', paddingInline: '10px', borderRadius: '16px', fontSize: '17px', lineHeight: '23px'},
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    flexShrink: 0,
    borderRadius: '13px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-text-secondary)',
    color: 'var(--color-on-accent)',
  },
  tickOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  struck: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
});

const gx = (temp: number) => ((temp - 14) / 32) * 160;

/** What this bed can take, and how cold it will get where it stands. */
function Gauge({bed, isGuarded}: {bed: Bed; isGuarded: boolean}) {
  const low = isGuarded ? (bed.isPot ? 45 : LOW + COVER) : LOW;
  const isShort = low < bed.limit;
  return (
    <svg viewBox="0 0 160 18" preserveAspectRatio="xMinYMid meet" aria-hidden="true" {...stylex.props(s.gauge)}>
      <rect x="0" y="7" width="160" height="4" rx="2" fill="var(--color-overlay-pressed)" />
      <rect x={gx(bed.limit)} y="7" width={160 - gx(bed.limit)} height="4" rx="2" fill="var(--safe)" opacity="0.5" />
      <rect
        x={Math.min(gx(low), gx(bed.limit))}
        y="6"
        width={Math.max(0, gx(bed.limit) - gx(low))}
        height="6"
        rx="3"
        fill="var(--risk)"
        {...stylex.props(s.move)}
      />
      <path d={\`M\${gx(bed.limit)} 2v14\`} stroke="var(--color-text-primary)" strokeWidth="2" strokeLinecap="round" />
      <circle cx={gx(low)} cy="9" r="6" fill={isShort ? 'var(--risk)' : 'var(--safe)'} stroke="var(--stage)" strokeWidth="2.500" {...stylex.props(s.move)} />
    </svg>
  );
}

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M3 22C3 4 25 4 25 22Z" fill="#FFFFFF" fillOpacity="0.22" stroke="#FFFFFF" strokeWidth="2.200" strokeLinejoin="round" />
      <path d="M14 21v-7M14 16c-3.500 0-5-2-5-4.500 3.500 0 5 2 5 4.500ZM14 14c3.500 0 5-2 5-4.500-3.500 0-5 2-5 4.500Z" fill="#9BE08D" stroke="#9BE08D" strokeWidth="1.200" strokeLinejoin="round" />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileGardenFrostGuard() {
  const [hour, setHour] = useState(COLDEST);
  const [guarded, setGuarded] = useState<BedId[]>([]);
  const [isMorning, setIsMorning] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);

  const atRisk = BEDS.filter(bed => isHurt(bed, false, COLDEST));
  const exposed = atRisk.filter(bed => !guarded.includes(bed.id));
  const toggle = (bed: Bed) =>
    setGuarded(all => (all.includes(bed.id) ? all.filter(each => each !== bed.id) : [...all, bed.id]));

  const tasks = [
    ...BEDS.filter(bed => guarded.includes(bed.id)).map(bed => bed.morning),
    'Knock the ice off the water trough',
    'Pick any lettuce that wilted',
  ];

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <section aria-label="Your garden tonight" {...stylex.props(g.scene)}>
          <Garden hour={hour} guarded={guarded} onHour={setHour} onToggle={toggle} />
          <header {...stylex.props(g.head)}>
            <Mark />
            <Heading level={1} xstyle={[shell.grow, g.name]} style={{color: '#FFFFFF'}}>
              Coldframe
            </Heading>
            <IconButton
              label="Tomorrow morning"
              variant="ghost"
              icon={<Icon icon={SunriseIcon} size="md" />}
              xstyle={[shell.round, g.sunrise]}
              style={{color: '#FFFFFF'}}
              onClick={() => setIsMorning(true)}
            />
          </header>
        </section>

        <main {...stylex.props(shell.scroll)}>
          <div aria-live="polite" {...stylex.props(s.verdict)}>
            <Heading level={2} xstyle={shell.title}>
              {exposed.length === 0
                ? 'Everything makes it'
                : exposed.length === 1
                  ? \`\${exposed[0].name} won’t make it\`
                  : \`\${exposed.length} beds won’t make it\`}
            </Heading>
            <p {...stylex.props(shell.note)}>
              It drops to {LOW}° at 3 AM{exposed.length === 0 ? ', and you’re ready for it' : ''}.
            </p>
          </div>
          <ul {...stylex.props(s.list)}>
            {BEDS.map(bed => {
              const isGuarded = guarded.includes(bed.id);
              const spare = (isGuarded ? LOW + COVER : LOW) - bed.limit;
              return (
                <li key={bed.id} {...stylex.props(s.row)}>
                  <svg viewBox={bed.isPot ? '-34 -48 68 68' : bed.id === 'tomato' ? '-29 -53 58 58' : '-25 -43 50 50'} aria-hidden="true" {...stylex.props(s.icon)} style={{backgroundColor: 'var(--color-overlay-hover)'}}>
                    <Plants id={bed.id} isFrosted={false} isAlone />
                  </svg>
                  <div>
                    <div {...stylex.props(s.rowTop)}>
                      <span {...stylex.props(s.bed)}>{bed.name}</span>
                      <span {...stylex.props(spare < 0 && !(isGuarded && bed.isPot) ? s.risk : s.safe)}>
                        {isGuarded && bed.isPot
                          ? 'Indoors'
                          : spare < 0
                            ? \`\${-spare}° too cold\`
                            : spare === 0
                              ? 'Just enough'
                              : \`\${spare}° to spare\`}
                      </span>
                    </div>
                    <Gauge bed={bed} isGuarded={isGuarded} />
                  </div>
                  <button
                    type="button"
                    aria-pressed={isGuarded}
                    {...stylex.props(shell.tap, s.toggle, isGuarded && s.toggleOn)}
                    onClick={() => toggle(bed)}>
                    {bed.isPot ? (isGuarded ? 'Inside' : 'Bring in') : isGuarded ? 'Covered' : 'Cover'}
                  </button>
                </li>
              );
            })}
          </ul>
        </main>

        <footer {...stylex.props(s.dock)}>
          {exposed.length > 0 ? (
            <Button
              label={exposed.length === 1 ? \`Protect the \${exposed[0].name.toLowerCase()}\` : exposed.length === 2 ? 'Protect both' : \`Protect all \${exposed.length}\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setGuarded(all => [...all, ...exposed.map(bed => bed.id)])}
            />
          ) : (
            <Button
              label="See tomorrow morning"
              variant="secondary"
              width="100%"
              icon={<Icon icon={SunriseIcon} size="sm" />}
              xstyle={shell.cta}
              onClick={() => setIsMorning(true)}
            />
          )}
        </footer>
      </div>

      <BottomSheet isOpen={isMorning} onOpenChange={setIsMorning} label="Tomorrow morning" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              Tomorrow, before 9 AM
            </Heading>
            <p {...stylex.props(shell.note)}>It’s back above 40° by 8. Covers left on will cook what’s under them.</p>
          </div>
          <ul {...stylex.props(s.tasks)}>
            {tasks.map(task => {
              const isDone = ticked.includes(task);
              return (
                <li key={task}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    {...stylex.props(shell.tap, s.task)}
                    onClick={() => setTicked(all => (isDone ? all.filter(each => each !== task) : [...all, task]))}>
                    <span {...stylex.props(s.tick, isDone && s.tickOn)}>{isDone && <Icon icon={CheckIcon} size="sm" strokeWidth={3} />}</span>
                    <span {...stylex.props(isDone && s.struck)}>{task}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsMorning(false)} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};