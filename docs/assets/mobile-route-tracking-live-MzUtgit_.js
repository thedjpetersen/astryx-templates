var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Dart — Live Route Tracking. A scooter crosses a real street grid to your door.
 *
 * Frame: full-bleed map · rounded panel with time, courier and drop-off.
 * Responsive contract: the map fills whatever height the panel leaves and crops
 *   evenly; from 480px a centered 430px column.
 * Container policy: map as canvas, one panel, no cards inside it.
 * Fixture policy: a scripted trip with one closed bridge. No wall clock; reduced
 *   motion moves the scooter in steps instead of gliding.
 */

import {useEffect, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ChevronRightIcon, DoorOpenIcon, MessageCircleIcon, PhoneIcon, RotateCcwIcon, StarIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {useMediaQuery} from '@astryxdesign/core/hooks';

const THEME = {
  '--brand': 'light-dark(#1F4FE0, #7FA6FF)',
  '--land': 'light-dark(#E6E9E1, #23282B)',
  '--building': 'light-dark(#D5DACF, #2E3539)',
  '--street': 'light-dark(#FFFFFF, #3E474D)',
  '--water': 'light-dark(#A9D3EE, #1B3E57)',
  '--park': 'light-dark(#BBDDA6, #2A4733)',
  '--tree': 'light-dark(#8DC174, #3C6A47)',
  '--old': 'light-dark(#8C939B, #8C98A3)',
  '--color-accent': 'light-dark(#1F4FE0, #7FA6FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #07163F)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// TRIP — points on the street grid; distances are map units.
// ---------------------------------------------------------------------------

type Point = readonly [number, number];

const FIRST: Point[] = [[62, 112], [62, 208], [180, 208], [180, 408], [240, 408]];
const DETOUR: Point[] = [[62, 112], [62, 208], [300, 208], [300, 408], [240, 408]];
const SPLIT = 214; // distance to the junction where the two routes part
const CLOSURE_AT = 172;
const START_AT = 78;
const PER_MINUTE = 36;
const PER_SECOND = 15;

function lengthOf(points: Point[]): number {
  return points.slice(1).reduce((sum, [x, y], i) => sum + Math.abs(x - points[i][0]) + Math.abs(y - points[i][1]), 0);
}

function locate(points: Point[], distance: number): {x: number; y: number; isWest: boolean} {
  let left = distance;
  let isWest = false;
  for (let i = 1; i < points.length; i += 1) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const leg = Math.abs(bx - ax) + Math.abs(by - ay);
    if (bx !== ax) isWest = bx < ax;
    if (left <= leg) return {x: ax + ((bx - ax) * left) / leg, y: ay + ((by - ay) * left) / leg, isWest};
    left -= leg;
  }
  const [x, y] = points[points.length - 1];
  return {x, y, isWest};
}

const line = (points: Point[]) => points.map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x} \${y}\`).join('');

function phaseText(distance: number, isRerouted: boolean, left: number): string {
  if (left < 70) return 'Ines is turning onto your street';
  if (isRerouted && distance < SPLIT) return 'Mill Bridge just closed, taking the next one';
  if (isRerouted && distance < SPLIT + 120) return 'Going around Mill Bridge';
  if (isRerouted) return 'Crossing Quay Bridge';
  return 'Ines has your food and is on the way';
}

const PLACES = ['Hand it to me', 'Leave at the door', 'Meet me outside'];
const QUICK = ['I’ll be right down', 'Buzz 4B when you’re here', 'No rush, thank you'];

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

const beat = stylex.keyframes({
  '0%': {transform: 'scale(0.6)', opacity: 0.45},
  '100%': {transform: 'scale(1.7)', opacity: 0},
});
const draw = stylex.keyframes({from: {strokeDashoffset: 1}, to: {strokeDashoffset: 0}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '310px', zIndex: 30, pointerEvents: 'none'},
  map: {position: 'absolute', insetInline: 0, top: 0, height: 'calc(100% - 272px)', backgroundColor: 'var(--land)'},
  mapArt: {display: 'block', width: '100%', height: '100%'},
  bridge: {position: 'absolute', insetInlineStart: '16px', top: '16px', display: 'flex', alignItems: 'center', gap: '10px', height: '44px', paddingInlineStart: '8px', paddingInlineEnd: '16px', borderRadius: '22px', backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-med)', fontSize: '16px', fontWeight: 650},
  replay: {position: 'absolute', insetInlineEnd: '16px', top: '16px', borderRadius: '22px', backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-med)'},
  pulse: {transformBox: 'fill-box', transformOrigin: 'center', animationName: {default: beat, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '1800ms', animationIterationCount: 'infinite', animationTimingFunction: 'ease-out'},
  newRoad: {animationName: {default: draw, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '900ms', animationTimingFunction: 'ease-out'},
  panel: {position: 'absolute', insetInline: 0, bottom: 0, height: '298px', display: 'flex', flexDirection: 'column', paddingInline: '20px', paddingTop: '22px', borderTopLeftRadius: '30px', borderTopRightRadius: '30px', backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)'},
  eta: {margin: 0, fontSize: '56px', lineHeight: '58px', fontWeight: 700, letterSpacing: '-0.045em', fontFamily: 'var(--font-family-heading)', fontVariantNumeric: 'tabular-nums'},
  phase: {margin: 0, marginTop: '4px', fontSize: '17px', lineHeight: '24px', minHeight: '24px'},
  track: {position: 'relative', height: '8px', marginTop: '18px', borderRadius: '4px', backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  fill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: '4px', backgroundColor: 'var(--brand)'},
  courier: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '64px', marginTop: '16px'},
  dropoff: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '64px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  roundIcon: {display: 'grid', placeItems: 'center', width: '52px', height: '44px', color: 'var(--brand)'},
  choices: {display: 'flex', flexDirection: 'column', gap: '8px'},
  choice: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '56px', paddingInline: '18px', borderRadius: '18px', backgroundColor: 'var(--color-background-muted)', fontSize: '17px', fontWeight: 600},
  choiceOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  landed: {fontSize: '34px', lineHeight: '38px', letterSpacing: '-0.03em'},
  stars: {display: 'flex', justifyContent: 'space-between', marginTop: '16px'},
  star: {display: 'grid', placeItems: 'center', width: '60px', height: '60px', borderRadius: '20px', color: 'var(--color-text-secondary)'},
  starOn: {color: '#F0A500'},
});

// ---------------------------------------------------------------------------
// ART
// ---------------------------------------------------------------------------

function Scooter() {
  return (
    <g>
      <circle r="24" fill="var(--color-background-surface)" stroke="var(--brand)" strokeWidth="4" />
      <g transform="translate(0 1)">
        <rect x="-15" y="-10" width="13" height="12" rx="2.5" fill="var(--brand)" />
        <path d="M-15 6h18l6-15h4" fill="none" stroke="var(--color-text-primary)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9-9 13 7" stroke="var(--color-text-primary)" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="-9" cy="9" r="4.6" fill="var(--color-background-surface)" stroke="var(--color-text-primary)" strokeWidth="3" />
        <circle cx="12" cy="9" r="4.6" fill="var(--color-background-surface)" stroke="var(--color-text-primary)" strokeWidth="3" />
        <circle cx="1" cy="-13" r="4" fill="#E0632F" />
        <path d="M1-9v7l5 1" stroke="#E0632F" strokeWidth="4" strokeLinecap="round" fill="none" />
      </g>
    </g>
  );
}

const BUILDINGS: [number, number, number, number][] = [
  [82, 72, 30, 26], [118, 72, 44, 26], [82, 128, 38, 62], [126, 128, 36, 28], [126, 162, 36, 28],
  [200, 72, 30, 28], [236, 72, 44, 28], [200, 128, 30, 62], [236, 128, 44, 28], [236, 162, 44, 28],
  [320, 124, 48, 26], [320, 168, 48, 24], [320, 72, 48, 28], [12, 72, 32, 28], [12, 128, 32, 62],
  [200, -30, 80, 62], [82, -30, 80, 62], [320, -30, 48, 62],
  [12, 228, 32, 40], [82, 228, 34, 60], [122, 228, 40, 28], [122, 262, 40, 26],
  [320, 228, 54, 26], [320, 260, 54, 32],
  [82, 428, 36, 40], [124, 428, 38, 62], [82, 474, 36, 40], [198, 428, 34, 30], [238, 428, 42, 30], [198, 464, 82, 34], [320, 428, 50, 60], [12, 428, 32, 60],
];

function CityMap({distance, isRerouted}: {distance: number; isRerouted: boolean}) {
  const route = isRerouted ? DETOUR : FIRST;
  const rider = locate(route, distance);
  const total = lengthOf(route);
  return (
    <svg viewBox="0 -34 390 572" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Map of the route from Fern and Broth to your door" {...stylex.props(styles.mapArt)}>
      <path d="M-40 316c80-22 130 16 220 6s150-26 260-6v52c-110-20-170-4-260 6s-140-28-220-6Z" fill="var(--water)" />
      <rect x="196" y="224" width="88" height="72" rx="14" fill="var(--park)" />
      {[[214, 244], [240, 238], [266, 250], [224, 272], [252, 276]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="8" fill="var(--tree)" />
      ))}
      <path d="M-20 384h64v26h-64Z" fill="var(--park)" />
      <g fill="var(--building)">
        {BUILDINGS.map(([x, y, w, h]) => (
          <rect key={\`\${x}-\${y}\`} x={x} y={y} width={w} height={h} rx="4" />
        ))}
      </g>
      <g fill="none" stroke="var(--street)" strokeWidth="16" strokeLinecap="round">
        <path d="M-10 112H400M-10 208H400M-10 408H400M62-60V300M180-60V580M300-60V580M62 380V580" />
      </g>
      <g fill="none" stroke="var(--street)" strokeWidth="8">
        <path d="M-10 46H400M62 298H180M300 158H400" />
      </g>
      {isRerouted ? (
        <>
          <path d="M180 208V408H240" fill="none" stroke="var(--old)" strokeWidth="5" strokeDasharray="3 11" strokeLinecap="round" />
          <path key="new" d={line(DETOUR)} pathLength="1" strokeDasharray="1" fill="none" stroke="var(--brand)" strokeOpacity="0.4" strokeWidth="10" strokeLinejoin="round" {...stylex.props(styles.newRoad)} />
          <g transform="translate(180 342)">
            <rect x="-22" y="-13" width="44" height="26" rx="7" fill="#D9362B" />
            <path d="M-13 0h26" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
          </g>
        </>
      ) : (
        <path d={line(FIRST)} fill="none" stroke="var(--brand)" strokeOpacity="0.4" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
      )}
      <path d={line(route)} fill="none" stroke="var(--brand)" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={\`\${distance} \${total}\`} />
      <g transform="translate(62 112)">
        <circle r="15" fill="#E0632F" stroke="#FFFFFF" strokeWidth="3.5" />
        <path d="M-6.500-1h13a6.500 6.500 0 0 1-13 0ZM-3-5v-2M2-5v-2" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(240 408)">
        <circle r="26" fill="var(--brand)" {...stylex.props(styles.pulse)} />
        <path d="M0 0c-6-9-19-17-19-31a19 19 0 0 1 38 0c0 14-13 22-19 31Z" fill="var(--color-text-primary)" />
        <path d="M-10-31 0-40l10 9v9h-20Z" fill="var(--color-background-surface)" />
      </g>
      <g transform={\`translate(\${rider.x} \${rider.y}) scale(\${rider.isWest ? -1 : 1} 1)\`}>
        <Scooter />
      </g>
    </svg>
  );
}

function Doorstep() {
  return (
    <svg viewBox="0 0 390 518" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Photo of your food by a green front door" {...stylex.props(styles.mapArt)}>
      <path d="M0 0h390v518H0Z" fill="#C9694A" />
      <g stroke="#B45A3D" strokeWidth="3">
        {Array.from({length: 18}, (_, i) => (
          <path key={i} d={\`M0 \${i * 26 + 8}H390M\${(i % 2) * 34 + 20} \${i * 26 + 8}v26M\${(i % 2) * 34 + 340} \${i * 26 + 8}v26\`} />
        ))}
      </g>
      <path d="M96 60h198v380H96Z" fill="#F1E7D6" />
      <path d="M110 76h170v364H110Z" fill="#1F5B4B" />
      <path d="M128 96h60v116h-60ZM202 96h60v116h-60Z" fill="#F6D58A" />
      <path d="M128 236h60v170h-60ZM202 236h60v170h-60Z" fill="#184A3D" />
      <circle cx="266" cy="262" r="7" fill="#E3B24C" />
      <text x="195" y="230" textAnchor="middle" fontSize="16" fontWeight="700" fill="#F1E7D6">
        4B
      </text>
      <path d="M0 440h390v78H0Z" fill="#8D8A86" />
      <path d="M104 440h182l18 30H86Z" fill="#4A4743" />
      <g transform="translate(228 376)">
        <path d="M0 0h70l-5 84H5Z" fill="#E9C48E" />
        <path d="M0 0h70l-3 14H3Z" fill="#D2A768" />
        <path d="M22 4V-10a13 13 0 0 1 26 0V4" fill="none" stroke="#A97C3F" strokeWidth="4" />
        <path d="M20 42h30a15 15 0 0 1-30 0Z" fill="#E0632F" />
      </g>
      <g transform="translate(40 384)">
        <path d="M0 40h44l-7 44H7Z" fill="#D98A5B" />
        <path d="M22 42C4 26 0 6 6-16c14 12 18 30 16 58Zm0 0C20 14 30-8 46-18c4 24-6 46-24 60Z" fill="#3F8A55" />
      </g>
    </svg>
  );
}

function InesFace() {
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden {...stylex.props(styles.block)}>
      <clipPath id="dart-ines">
        <circle cx="26" cy="26" r="26" />
      </clipPath>
      <g clipPath="url(#dart-ines)">
        <path d="M0 0h52v52H0Z" fill="#F7C9A9" />
        <path d="M8 56c0-14 8-20 18-20s18 6 18 20Z" fill="#1F4FE0" />
        <path d="M12 30c-3-22 31-22 28 0l-2 8H14Z" fill="#3A2118" />
        <path d="M21 32h10v8c-3 4-7 4-10 0Z" fill="#A5663F" />
        <ellipse cx="26" cy="26" rx="10" ry="12" fill="#C07F54" />
        <path d="M12 21C12 6 40 6 40 21Z" fill="#E0632F" />
        <path d="M10 21h32" stroke="#B94A1E" strokeWidth="4" strokeLinecap="round" />
        <path d="M22 26v1.500M30 26v1.500" stroke="#2A1710" strokeWidth="2.600" strokeLinecap="round" />
        <path d="M22 32c2 2.500 6 2.500 8 0" fill="none" stroke="#2A1710" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileRouteTrackingLiveTemplate() {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [distance, setDistance] = useState(START_AT);
  const [place, setPlace] = useState(PLACES[1]);
  const [sheet, setSheet] = useState<'place' | 'message' | null>(null);
  const [stars, setStars] = useState(0);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const isRerouted = distance >= CLOSURE_AT;
  const total = lengthOf(isRerouted ? DETOUR : FIRST);
  const left = Math.max(0, total - distance);
  const minutes = Math.max(1, Math.round(left / PER_MINUTE));
  const isHere = distance >= lengthOf(DETOUR);

  useEffect(() => {
    if (isHere) return undefined;
    const step = isStill ? 1500 : 40;
    const timer = window.setInterval(() => {
      setDistance(d => Math.min(lengthOf(DETOUR), d + (PER_SECOND * step) / 1000));
    }, step);
    return () => window.clearInterval(timer);
  }, [isStill, isHere]);

  const rate = (value: number) => {
    setStars(value);
    setToast({text: value > 3 ? 'Thanks, we’ll tell Ines' : 'Thanks, we’ll look into it'});
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.map)}>
          {isHere ? <Doorstep /> : <CityMap distance={distance} isRerouted={isRerouted} />}
          <span {...stylex.props(styles.bridge)}>
            <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
              <circle cx="15" cy="15" r="15" fill="var(--brand)" />
              <path d="M7 16 23 7l-6 16-3-6Z" fill="var(--color-on-accent)" />
            </svg>
            Fern &amp; Broth
          </span>
          {isHere ? (
            <span {...stylex.props(styles.replay)}>
              <IconButton
                label="Watch the trip again"
                variant="ghost"
                icon={<Icon icon={RotateCcwIcon} size="md" />}
                style={{width: 44, height: 44}}
                onClick={() => {
                  setDistance(START_AT);
                  setStars(0);
                }}
              />
            </span>
          ) : null}
        </div>

        <section aria-label="Your delivery" {...stylex.props(styles.panel)}>
          {isHere ? (
            <>
              <h1 {...stylex.props(styles.eta, styles.landed)}>Dinner’s at your door</h1>
              <p {...stylex.props(styles.phase)}>Two tonkotsu, one side of greens</p>
              <div role="radiogroup" aria-label="Rate the delivery" {...stylex.props(styles.stars)}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={stars === n}
                    aria-label={n === 1 ? '1 star' : \`\${n} stars\`}
                    {...stylex.props(styles.press, styles.star, n <= stars && styles.starOn)}
                    onClick={() => rate(n)}>
                    <StarIcon size={40} fill={n <= stars ? 'currentColor' : 'none'} strokeWidth={1.8} aria-hidden />
                  </button>
                ))}
              </div>
              <div {...stylex.props(styles.courier)}>
                <InesFace />
                <div {...stylex.props(styles.grow)}>
                  <p {...stylex.props(styles.title)}>Ines Marrow</p>
                  <p {...stylex.props(styles.sub)}>Went around a closed bridge for you</p>
                </div>
              </div>
            </>
          ) : (
            <>
              <h1 {...stylex.props(styles.eta)}>{minutes} min</h1>
              <p aria-live="polite" {...stylex.props(styles.phase)}>
                {phaseText(distance, isRerouted, left)}
              </p>
              <div {...stylex.props(styles.track)}>
                <span {...stylex.props(styles.fill)} style={{width: \`\${(distance / total) * 100}%\`}} />
              </div>
              <div {...stylex.props(styles.courier)}>
                <InesFace />
                <div {...stylex.props(styles.grow)}>
                  <p {...stylex.props(styles.title)}>Ines Marrow</p>
                  <p {...stylex.props(styles.sub)}>Blue scooter, KTR 41</p>
                </div>
                <IconButton label="Message Ines" variant="secondary" icon={<Icon icon={MessageCircleIcon} size="md" />} style={{width: 48, height: 48}} onClick={() => setSheet('message')} />
                <IconButton label="Call Ines" variant="primary" icon={<Icon icon={PhoneIcon} size="md" />} style={{width: 48, height: 48}} onClick={() => setToast({text: 'Calling Ines through Dart'})} />
              </div>
              <button type="button" {...stylex.props(styles.press, styles.dropoff)} onClick={() => setSheet('place')}>
                <span {...stylex.props(styles.roundIcon)}>
                  <Icon icon={DoorOpenIcon} size="lg" />
                </span>
                <span {...stylex.props(styles.title, styles.grow)}>{place}</span>
                <Icon icon={ChevronRightIcon} size="md" />
              </button>
            </>
          )}
        </section>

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

        <BottomSheet label="Drop-off" isOpen={sheet === 'place'} onOpenChange={() => setSheet(null)} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <Heading level={2}>Where should Ines go?</Heading>
            <div {...stylex.props(styles.choices)}>
              {PLACES.map(name => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === place}
                  {...stylex.props(styles.press, styles.choice, name === place && styles.choiceOn)}
                  onClick={() => {
                    setPlace(name);
                    setSheet(null);
                    setToast({text: 'Ines has the update'});
                  }}>
                  {name}
                </button>
              ))}
            </div>
          </div>
        </BottomSheet>

        <BottomSheet label="Message Ines" isOpen={sheet === 'message'} onOpenChange={() => setSheet(null)} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <Heading level={2}>Tell Ines</Heading>
            <div {...stylex.props(styles.choices)}>
              {QUICK.map(text => (
                <button
                  key={text}
                  type="button"
                  {...stylex.props(styles.press, styles.choice)}
                  onClick={() => {
                    setSheet(null);
                    setToast({text: \`Sent: \${text}\`});
                  }}>
                  {text}
                </button>
              ))}
            </div>
            <Button label="Never mind" variant="ghost" style={{height: 48}} onClick={() => setSheet(null)} />
          </div>
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};