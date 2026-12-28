var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pacelight — Run Route Recap. One runner, two drawings of the same 8.4 kilometers.
 *
 * Frame: header · three totals · route ribbon · readout at the runner · hill profile · splits.
 * Responsive contract: both drawings scale with the column; from 480px a centered 430px column.
 * Container policy: drawings sit on the bare page, splits are rows, no cards.
 * Fixture policy: 84 hundred-meter samples built from nine fixed splits (42:00 in total).
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ChevronLeftIcon, ShareIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const THEME = {
  '--color-accent': 'light-dark(#C2330F, #FF8A5C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35100A)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// THE RUN
// ---------------------------------------------------------------------------

const SAMPLES = 84; // one every hundred meters
const SPLITS = [302, 298, 292, 308, 320, 304, 284, 296, 290]; // seconds per km; the last covers 400 m
const LAST_KM = 0.4;
const WOBBLE = [0, 5, -3, 7, 2, -6, 4, -5, 3, -7];

const PACE = Array.from({length: SAMPLES}, (_, i) => SPLITS[Math.floor(i / 10)] + WOBBLE[i % 10]);
/** Color follows a short rolling average so the ribbon blends instead of flickering. */
const EFFORT = PACE.map((_, i) => {
  const near = PACE.slice(Math.max(0, i - 3), i + 4);
  return near.reduce((a, b) => a + b, 0) / near.length;
});
const HEIGHT = Array.from({length: SAMPLES + 1}, (_, i) => {
  const hill = (at: number, wide: number, tall: number) => tall * Math.exp(-(((i - at) / wide) ** 2));
  return 18 + hill(16, 9, 14) + hill(47, 9, 48) + hill(70, 6, 16) + Math.sin(i / 3) * 1.4;
});
const BEATS = Array.from({length: SAMPLES + 1}, (_, i) => {
  const effort = (HEIGHT[i] - 18) * 0.3 + (302 - PACE[Math.min(i, SAMPLES - 1)]) * 0.22;
  return Math.round(148 + Math.min(12, i * 0.5) + effort);
});

const pace = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(Math.round(seconds % 60)).padStart(2, '0')}\`;

/** Violet when easy, through magenta, to orange when pushing. */
function heat(seconds: number): string {
  const t = Math.max(0, Math.min(1, (318 - seconds) / 36));
  const stops = [[94, 62, 214], [214, 52, 138], [255, 122, 40]];
  const at = t * 2;
  const from = stops[Math.min(1, Math.floor(at))];
  const to = stops[Math.min(2, Math.floor(at) + 1)];
  const mix = at - Math.min(1, Math.floor(at));
  return \`rgb(\${from.map((c, i) => Math.round(c + (to[i] - c) * mix)).join(' ')})\`;
}

// ---------------------------------------------------------------------------
// ROUTE SHAPE — corner points, rounded, then resampled to even hundred-meter steps.
// ---------------------------------------------------------------------------

type Point = readonly [number, number];
const CORNERS: Point[] = [[214, 26], [176, 70], [92, 168], [100, 186], [176, 182], [186, 196], [140, 306], [152, 312], [298, 138], [290, 124], [226, 128], [216, 116], [258, 34], [246, 20], [222, 20]];

function soften(points: Point[]): Point[] {
  return points.flatMap((p, i): Point[] => {
    const q = points[(i + 1) % points.length];
    return [
      [p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25],
      [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75],
    ];
  });
}

function resample(points: Point[], count: number): Point[] {
  const loop = [...points, points[0]];
  const lengths = loop.slice(1).map((p, i) => Math.hypot(p[0] - loop[i][0], p[1] - loop[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  return Array.from({length: count + 1}, (_, n) => {
    let left = (total * n) / count;
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]) {
      left -= lengths[i];
      i += 1;
    }
    const t = Math.min(1, left / lengths[i]);
    return [loop[i][0] + (loop[i + 1][0] - loop[i][0]) * t, loop[i][1] + (loop[i + 1][1] - loop[i][1]) * t] as const;
  });
}

const OUTLINE = soften(soften(soften(soften(CORNERS))));
const PATH = resample(OUTLINE, SAMPLES);
const FINE = 4;
const FINE_PATH = resample(OUTLINE, SAMPLES * FINE);

/** Kilometer numerals sit just outside the loop. */
const NUMERALS = [1, 2, 3, 4, 5, 6, 7, 8].map(km => {
  const [x, y] = PATH[km * 10];
  const [ax, ay] = PATH[km * 10 - 1];
  const [bx, by] = PATH[km * 10 + 1];
  const length = Math.hypot(bx - ax, by - ay);
  return {km, x, y, labelX: x + ((by - ay) / length) * -23, labelY: y + ((bx - ax) / length) * 23 + 5};
});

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

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '20px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  totals: {display: 'flex', justifyContent: 'space-between', paddingInline: '20px', paddingTop: '2px'},
  total: {fontSize: '32px', lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  unit: {display: 'block', fontSize: '15px', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  draw: {display: 'block', width: '100%', height: 'auto', userSelect: 'none', borderRadius: '24px', ...focus, outlineOffset: '-4px'},
  route: {touchAction: 'none', cursor: 'grab'},
  hills: {touchAction: 'pan-y', cursor: 'ew-resize'},
  readout: {display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr 1fr', paddingInline: '20px', paddingBottom: '2px'},
  readValue: {display: 'block', fontSize: '20px', lineHeight: '26px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.015em'},
  readUnit: {display: 'block', fontSize: '13px', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  splits: {paddingInline: '20px', paddingTop: '18px', paddingBottom: '32px'},
  split: {display: 'grid', gridTemplateColumns: '28px 1fr 48px', alignItems: 'center', gap: '10px', width: '100%', height: '44px', fontSize: '17px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  splitBar: {display: 'block', height: '26px', borderRadius: '9px', transitionProperty: 'opacity', transitionDuration: '160ms'},
  splitTime: {textAlign: 'end'},
  poster: {borderRadius: '28px', overflow: 'hidden', backgroundColor: '#15101F', color: '#FFFFFF'},
  posterFoot: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingInline: '22px', paddingBottom: '20px', fontSize: '17px', fontWeight: 600},
  posterBig: {fontSize: '34px', fontWeight: 700, letterSpacing: '-0.03em'},
});

// ---------------------------------------------------------------------------
// DRAWINGS
// ---------------------------------------------------------------------------

function Ribbon() {
  return (
    <>
      {EFFORT.map((seconds, i) => {
        const points = FINE_PATH.slice(i * FINE, i * FINE + FINE + 1);
        return <path key={i} d={\`M\${points.map(([x, y]) => \`\${x.toFixed(1)} \${y.toFixed(1)}\`).join('L')}\`} fill="none" stroke={heat(seconds)} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />;
      })}
    </>
  );
}

function RouteDrawing({at, onMove, onKey, label}: {at: number; onMove: (at: number) => void; onKey: (event: KeyboardEvent) => void; label: string}) {
  const nearest = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 390;
    const y = ((event.clientY - box.top) / box.height) * 344 - 10;
    let best = 0;
    let bestDistance = Infinity;
    PATH.forEach(([px, py], i) => {
      // Prefer samples near the runner so the crossing never jumps the lead.
      const distance = Math.hypot(px - x, py - y) + Math.min(24, Math.abs(i - at) * 0.6);
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    onMove(best);
  };
  const [x, y] = PATH[at];
  return (
    <svg
      viewBox="0 -10 390 344"
      role="slider"
      tabIndex={0}
      aria-label="Place on the route"
      aria-valuemin={0}
      aria-valuemax={SAMPLES}
      aria-valuenow={at}
      aria-valuetext={label}
      onKeyDown={onKey}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        nearest(event);
      }}
      onPointerMove={event => event.currentTarget.hasPointerCapture(event.pointerId) && nearest(event)}
      {...stylex.props(styles.draw, styles.route)}>
      <Ribbon />
      {NUMERALS.map(({km, x: px, y: py, labelX, labelY}) => (
        <g key={km}>
          <circle cx={px} cy={py} r="3.5" fill="#FFFFFF" />
          <text x={labelX} y={labelY} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--color-text-secondary)">
            {km}
          </text>
        </g>
      ))}
      <circle cx={x} cy={y} r="17" fill="var(--color-background-surface)" stroke="var(--color-text-primary)" strokeWidth="4" />
      <circle cx={x} cy={y} r="10" fill={heat(EFFORT[Math.min(at, SAMPLES - 1)])} />
    </svg>
  );
}

const hillX = (i: number) => 20 + (i / SAMPLES) * 350;
const hillY = (meters: number) => 112 - meters * 1.32;

function HillDrawing({at, onMove, onKey, label}: {at: number; onMove: (at: number) => void; onKey: (event: KeyboardEvent) => void; label: string}) {
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onMove(Math.max(0, Math.min(SAMPLES, Math.round(((((event.clientX - box.left) / box.width) * 390 - 20) / 350) * SAMPLES))));
  };
  return (
    <svg
      viewBox="0 0 390 142"
      role="slider"
      tabIndex={0}
      aria-label="Place on the hills"
      aria-valuemin={0}
      aria-valuemax={SAMPLES}
      aria-valuenow={at}
      aria-valuetext={label}
      onKeyDown={onKey}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => event.currentTarget.hasPointerCapture(event.pointerId) && pick(event)}
      {...stylex.props(styles.draw, styles.hills)}>
      {EFFORT.map((seconds, i) => (
        <path key={i} d={\`M\${hillX(i)} 114V\${hillY(HEIGHT[i])}L\${hillX(i + 1) + 0.4} \${hillY(HEIGHT[i + 1])}V114Z\`} fill={heat(seconds)} />
      ))}
      {Array.from({length: 9}, (_, km) => (
        <text key={km} x={hillX(km * 10)} y="134" textAnchor="middle" fontSize="13" fill="var(--color-text-secondary)">
          {km}
        </text>
      ))}
      <path d={\`M\${hillX(at)} 16V114\`} stroke="var(--color-text-primary)" strokeWidth="3" strokeLinecap="round" />
      <circle cx={hillX(at)} cy={hillY(HEIGHT[at])} r="9" fill="var(--color-background-surface)" stroke="var(--color-text-primary)" strokeWidth="4" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

function Reading({value, unit}: {value: string; unit: string}) {
  return (
    <div>
      <span {...stylex.props(styles.readValue)}>{value}</span>
      <span {...stylex.props(styles.readUnit)}>{unit}</span>
    </div>
  );
}

export default function MobileRunRouteRecapTemplate() {
  const [at, setAt] = useState(46);
  const [isSharing, setSharing] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const km = at / 10;
  const activeSplit = Math.min(SPLITS.length - 1, Math.floor(at / 10));
  const seconds = PACE[Math.min(at, SAMPLES - 1)];
  const label = \`\${km.toFixed(1)} kilometers, \${pace(seconds)} per kilometer, \${BEATS[at]} beats a minute, \${Math.round(HEIGHT[at])} meters up\`;

  const onKey = (event: KeyboardEvent) => {
    const next = {ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, PageDown: at - 10, PageUp: at + 10, Home: 0, End: SAMPLES}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(SAMPLES, next)));
  };
  const jump = (index: number) => {
    setAt(Math.min(SAMPLES, index * 10 + (index === SPLITS.length - 1 ? 2 : 5)));
    scroller.current?.scrollTo({top: 0, behavior: 'smooth'});
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)} style={{paddingInlineStart: 8, gap: 4}}>
          <IconButton label="All runs" variant="ghost" icon={<Icon icon={ChevronLeftIcon} size="lg" />} style={{width: 44, height: 44}} onClick={() => setToast({text: 'This is your latest run'})} />
          <div {...stylex.props(styles.grow)}>
            <Heading level={1} style={{fontSize: 20}}>Riverside bolt</Heading>
          </div>
          <IconButton label="Share this run" variant="ghost" icon={<Icon icon={ShareIcon} size="md" />} style={{width: 44, height: 44}} onClick={() => setSharing(true)} />
        </header>

        <div ref={scroller} {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.totals)}>
            <div>
              <span {...stylex.props(styles.total)}>8.40</span>
              <span {...stylex.props(styles.unit)}>kilometers</span>
            </div>
            <div>
              <span {...stylex.props(styles.total)}>42:00</span>
              <span {...stylex.props(styles.unit)}>minutes</span>
            </div>
            <div>
              <span {...stylex.props(styles.total)}>5:00</span>
              <span {...stylex.props(styles.unit)}>average pace</span>
            </div>
          </div>

          <RouteDrawing at={at} onMove={setAt} onKey={onKey} label={label} />

          <div {...stylex.props(styles.readout)}>
            <Reading value={km.toFixed(1)} unit="km in" />
            <Reading value={pace(seconds)} unit="pace" />
            <Reading value={String(BEATS[at])} unit="heart rate" />
            <Reading value={\`\${Math.round(HEIGHT[at])} m\`} unit="height" />
          </div>
          <HillDrawing at={at} onMove={setAt} onKey={onKey} label={label} />

          <section {...stylex.props(styles.splits)}>
            <Heading level={2} style={{fontSize: 20, marginBottom: 6}}>Each kilometer</Heading>
            {SPLITS.map((split, i) => (
              <button key={i} type="button" aria-pressed={i === activeSplit} aria-label={\`Kilometer \${i + 1}, \${pace(split)} pace. Jump there\`} {...stylex.props(styles.press, styles.split)} onClick={() => jump(i)}>
                <span>{i === SPLITS.length - 1 ? '8.4' : i + 1}</span>
                <span {...stylex.props(styles.splitBar)} style={{width: \`\${40 + ((326 - split) / 42) * 60}%\`, backgroundColor: heat(split), opacity: i === activeSplit ? 1 : 0.55}} />
                <span {...stylex.props(styles.splitTime)}>{pace(i === SPLITS.length - 1 ? split * LAST_KM : split)}</span>
              </button>
            ))}
          </section>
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

        <BottomSheet label="Share this run" isOpen={isSharing} onOpenChange={setSharing} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <div {...stylex.props(styles.poster)}>
              <svg viewBox="20 -12 350 346" aria-hidden {...stylex.props(styles.draw)}>
                <Ribbon />
              </svg>
              <div {...stylex.props(styles.posterFoot)}>
                <span {...stylex.props(styles.posterBig)}>8.40 km</span>
                <span>42:00</span>
              </div>
            </div>
            <Button
              label="Save picture"
              variant="primary"
              style={{height: 50, fontSize: 17}}
              onClick={() => {
                setSharing(false);
                setToast({text: 'Saved to your photos'});
              }}
            />
          </div>
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};