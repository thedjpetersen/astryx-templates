var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wayline Scout: hold the map where you are, slide to what you found, let go.
 *
 * Frame: the map fills the phone. A name plate at the top, the day's finds in
 * a panel at the bottom, one round button for logging without the hold.
 *
 * Holding the map fans five choices around the finger. Sliding onto one and
 * letting go logs it there; letting go without sliding leaves the fan open to
 * tap. The fan turns away from whichever edge is near. A find's mile and
 * elevation are read off the trail and the terrain, not typed in.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the phone
 * stays 430px in the middle of the page. The map measures its own box.
 *
 * Container policy: the map is the surface. The panel holds plain rows.
 *
 * Fixture policy: the terrain is a formula, the trail a fixed line, and four
 * finds are already logged.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Icon} from '@astryxdesign/core/Icon';
import {DropletIcon, FootprintsIcon, PlusIcon, TentIcon, Trash2Icon, TreePineIcon, WavesIcon, XIcon} from 'lucide-react';

// ============= TERRAIN =============

type Point = [number, number];

const WORLD_W = 760;
const WORLD_H = 1080;
const CELL = 12;

const HILLS: [number, number, number, number][] = [
  [520, 250, 170, 1], [330, 120, 120, 0.62], [160, 420, 140, 0.55], [610, 620, 150, 0.7], [300, 760, 170, 0.6], [640, 940, 130, 0.45], [60, 930, 150, 0.4],
];

/** Height above the valley floor, 0 to about 1.1. */
function height(x: number, y: number) {
  const hills = HILLS.reduce((n, [hx, hy, wide, tall]) => n + tall * Math.exp(-((x - hx) ** 2 + ((y - hy) * 1.15) ** 2) / (2 * (wide * 0.62) ** 2)), 0);
  return hills + 0.035 * Math.sin(x / 38 + y / 90) + 0.03 * Math.cos(y / 41 - x / 77);
}

const LEVELS = Array.from({length: 13}, (_, i) => 0.08 + i * 0.075);

/** Walk each cell once per level: the part above it is filled, the crossing is a contour. */
function trace(level: number) {
  let fill = '';
  let line = '';
  for (let y = 0; y < WORLD_H; y += CELL) {
    let solid = 0;
    for (let x = 0; x < WORLD_W; x += CELL) {
      const corners: Point[] = [[x, y], [x + CELL, y], [x + CELL, y + CELL], [x, y + CELL]];
      const h = corners.map(([cx, cy]) => height(cx, cy) - level);
      const shape: Point[] = [];
      const cross: Point[] = [];
      corners.forEach((c, i) => {
        const next = corners[(i + 1) % 4];
        const a = h[i];
        const b = h[(i + 1) % 4];
        if (a > 0) shape.push(c);
        if (a > 0 !== b > 0) {
          const t = a / (a - b);
          const p: Point = [Math.round((c[0] + (next[0] - c[0]) * t) * 10) / 10, Math.round((c[1] + (next[1] - c[1]) * t) * 10) / 10];
          shape.push(p);
          cross.push(p);
        }
      });
      // Cells wholly above the level are drawn as one long strip.
      const whole = cross.length === 0 && shape.length === 4;
      if (whole) solid += CELL;
      if (solid > 0 && (!whole || x + CELL >= WORLD_W)) {
        fill += \`M\${(whole ? x + CELL : x) - solid} \${y}h\${solid}v\${CELL}h\${-solid}z\`;
        solid = 0;
      }
      if (cross.length > 0 && shape.length > 2) fill += \`M\${shape.map(p => p.join(' ')).join('L')}z\`;
      if (cross.length >= 2) line += \`M\${cross[0].join(' ')}L\${cross[1].join(' ')}\`;
      if (cross.length === 4) line += \`M\${cross[2].join(' ')}L\${cross[3].join(' ')}\`;
    }
  }
  return {fill, line};
}

const CONTOURS = LEVELS.map(trace);

const TRAIL: Point[] = [[250, 1080], [262, 1010], [214, 950], [205, 880], [262, 830], [352, 800], [418, 742], [428, 672], [372, 610], [300, 566], [268, 500], [304, 432], [376, 402], [432, 352], [420, 286], [448, 226], [512, 204], [560, 150], [548, 80], [590, 0]];

/** A smooth line through every point. */
const SMOOTH: Point[] = TRAIL.slice(0, -1).flatMap((p1, i): Point[] => {
  const p0 = TRAIL[Math.max(0, i - 1)];
  const p2 = TRAIL[i + 1];
  const p3 = TRAIL[Math.min(TRAIL.length - 1, i + 2)];
  return Array.from({length: 10}, (_, k): Point => {
    const t = k / 10;
    const f = (n: 0 | 1) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t ** 3);
    return [f(0), f(1)];
  });
});
const TRAIL_PATH = \`M\${SMOOTH.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}\`;
const PX_PER_MILE = 210;
const ALONG = SMOOTH.reduce<number[]>((sum, p, i) => [...sum, i === 0 ? 0 : sum[i - 1] + Math.hypot(p[0] - SMOOTH[i - 1][0], p[1] - SMOOTH[i - 1][1])], []);
const MILES = Array.from({length: Math.floor(ALONG[ALONG.length - 1] / PX_PER_MILE)}, (_, i) => ({mile: i + 1, at: SMOOTH[ALONG.findIndex(d => d >= (i + 1) * PX_PER_MILE)]}));

function describe([x, y]: Point) {
  let near = 0;
  SMOOTH.forEach((p, i) => { if (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(SMOOTH[near][0] - x, SMOOTH[near][1] - y)) near = i; });
  const off = Math.hypot(SMOOTH[near][0] - x, SMOOTH[near][1] - y);
  const feet = Math.round((5200 + height(x, y) * 2600) / 10) * 10;
  return \`Mile \${(ALONG[near] / PX_PER_MILE).toFixed(1)}, \${feet.toLocaleString('en-US')} ft\${off > 30 ? ', off trail' : ''}\`;
}

// ============= FINDS =============

type Kind = 'water' | 'tree' | 'washout' | 'camp' | 'tracks';

const KINDS: Record<Kind, {name: string; color: string; icon: typeof TentIcon}> = {
  water: {name: 'Water', color: '#1F6FB8', icon: DropletIcon},
  tree: {name: 'Tree down', color: '#3B6E2C', icon: TreePineIcon},
  washout: {name: 'Washout', color: '#A8440F', icon: WavesIcon},
  camp: {name: 'Campsite', color: '#8A5A08', icon: TentIcon},
  tracks: {name: 'Tracks', color: '#6B4597', icon: FootprintsIcon},
};
const KIND_IDS = Object.keys(KINDS) as Kind[];

interface Find {
  id: string;
  kind: Kind;
  at: Point;
  time: string;
}

const FINDS: Find[] = [
  {id: 'f4', kind: 'tree', at: [424, 690], time: '10:52'},
  {id: 'f3', kind: 'water', at: [330, 585], time: '10:20'},
  {id: 'f2', kind: 'tracks', at: [232, 846], time: '9:47'},
  {id: 'f1', kind: 'camp', at: [180, 930], time: '9:15'},
];

const HOLD_MS = 380;
const REACH = 96;
const STEP = 37;

/** Point the fan up, or down near the top, and lean it in from the sides so every choice fits. */
function aimFrom(x: number, y: number, width: number) {
  const edge = 34;
  const lean = (room: number) => (Math.acos(Math.min(1, Math.max(-1, (edge - room) / REACH))) * 180) / Math.PI;
  const turn = Math.max(0, 90 + 2 * STEP - lean(x)) - Math.max(0, 90 + 2 * STEP - lean(width - x));
  return y < 210 ? 90 - turn : -90 + turn;
}

const TOKENS = {
  '--fill': 'light-dark(#C44A14, #FF9A62)',
  '--on-fill': 'light-dark(#FFFFFF, #2C0F02)',
  '--land': 'light-dark(#DCE8C8, #1D2A20)',
  '--rise': 'light-dark(#F6EBCB, #8C7A4E)',
  '--contour': 'light-dark(#8E7A47, #B9A878)',
  '--lake': 'light-dark(#A9D2E6, #1E4A5E)',
  '--shore': 'light-dark(#5C9FBE, #4B8BA5)',
  '--trail': 'light-dark(#B23A0B, #FFA067)',
  '--paper': 'light-dark(#FFFFFF, #1F1F22)',
} as CSSProperties;

interface Menu {
  /** Where the fan opens, in the map's own box. */
  x: number;
  y: number;
  /** Which way the fan points, in degrees. */
  aim: number;
  world: Point;
}

// ============= SCREEN =============

export default function MobileRadialQuickMenuTemplate() {
  const [finds, setFinds] = useState(FINDS);
  const [cam, setCam] = useState<Point>([130, 330]);
  const [size, setSize] = useState<Point>([390, 844]);
  const [moving, setMoving] = useState(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [hot, setHot] = useState<Kind | null>(null);
  const [press, setPress] = useState<Point | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const map = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const hand = useRef({timer: 0, start: [0, 0] as Point, cam: [0, 0] as Point, mode: 'idle' as 'idle' | 'wait' | 'pan' | 'fan'});

  useEffect(() => {
    const el = map.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setSize([entry.contentRect.width, entry.contentRect.height]));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const clampCam = ([x, y]: Point): Point => [Math.min(WORLD_W - size[0], Math.max(0, x)), Math.min(WORLD_H - size[1] + PANEL, Math.max(0, y))];
  const spot = (e: PointerEvent): Point => {
    const r = map.current?.getBoundingClientRect();
    return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)];
  };

  const openAt = ([x, y]: Point) => {
    setMenu({x, y, aim: aimFrom(x, y, size[0]), world: [x + cam[0], y + cam[1]]});
    setHot(null);
    setPress(null);
  };
  const close = () => {
    setMenu(null);
    setHot(null);
  };
  const log = (kind: Kind) => {
    if (!menu) return;
    const before = finds;
    const find: Find = {id: \`n\${finds.length}-\${Math.round(menu.world[0])}\`, kind, at: menu.world, time: '11:06'};
    setFinds([find, ...finds]);
    setChosen(find.id);
    setToast({text: \`\${KINDS[kind].name} logged\`, undo: () => setFinds(before)});
    close();
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (menu) {
      close();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = spot(e);
    hand.current = {timer: window.setTimeout(() => { hand.current.mode = 'fan'; openAt(p); }, HOLD_MS), start: p, cam, mode: 'wait'};
    setPress(p);
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const h = hand.current;
    if (h.mode === 'idle') return;
    const [x, y] = spot(e);
    const dx = x - h.start[0];
    const dy = y - h.start[1];
    if (h.mode === 'wait' && Math.hypot(dx, dy) > 8) {
      window.clearTimeout(h.timer);
      h.mode = 'pan';
      setPress(null);
      setMoving(true);
    }
    if (h.mode === 'pan') setCam(clampCam([h.cam[0] - dx, h.cam[1] - dy]));
    if (h.mode === 'fan' && menu) {
      const far = Math.hypot(x - menu.x, y - menu.y);
      const angle = (Math.atan2(y - menu.y, x - menu.x) * 180) / Math.PI;
      const slot = Math.round((((angle - menu.aim + 540) % 360) - 180) / STEP) + 2;
      setHot(far > 34 && slot >= 0 && slot < KIND_IDS.length ? KIND_IDS[slot] : null);
    }
  };
  const up = () => {
    const h = hand.current;
    window.clearTimeout(h.timer);
    if (h.mode === 'fan' && hot) log(hot);
    if (h.mode === 'wait') setChosen(null);
    h.mode = 'idle';
    setPress(null);
    setMoving(false);
  };

  const show = (f: Find) => {
    setChosen(f.id);
    setCam(clampCam([f.at[0] - size[0] / 2, f.at[1] - (size[1] - PANEL) / 2]));
  };

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)} onKeyDown={e => { if (e.key === 'Escape') close(); }}>
        <div ref={map} {...stylex.props(styles.map)} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
          <div {...stylex.props(styles.world, !moving && styles.glide)} style={{transform: \`translate(\${-cam[0]}px, \${-cam[1]}px)\`}}>
            <Terrain />
            {finds.map(f => (
              <span key={f.id} aria-hidden="true" {...stylex.props(styles.marker, f.id === chosen && styles.markerOn)} style={{left: f.at[0], top: f.at[1], backgroundColor: KINDS[f.kind].color}}>
                <Icon icon={KINDS[f.kind].icon} size="sm" />
              </span>
            ))}
          </div>
          {press ? <span aria-hidden="true" {...stylex.props(styles.press)} style={{left: press[0], top: press[1]}} /> : null}
          {menu ? <span aria-hidden="true" {...stylex.props(styles.veil)} /> : null}
        </div>

        <header {...stylex.props(styles.plate)}>
          <Blaze />
          <div>
            <h1 {...stylex.props(styles.title)}>{menu ? (hot ? KINDS[hot].name : 'What did you find?') : 'Juniper Ridge'}</h1>
            <p aria-live="polite" {...stylex.props(styles.sub)}>{menu ? describe(menu.world) : 'Hold the map to log a find'}</p>
          </div>
        </header>

        {menu ? (
          <div role="menu" aria-label="What did you find?" {...stylex.props(styles.fan)} style={{left: menu.x, top: menu.y}}>
            <span aria-hidden="true" {...stylex.props(styles.origin)} />
            {KIND_IDS.map((k, i) => {
              const a = ((menu.aim + (i - 2) * STEP) * Math.PI) / 180;
              const to = {'--x': \`\${Math.cos(a) * REACH}px\`, '--y': \`\${Math.sin(a) * REACH}px\`, animationDelay: \`\${i * 28}ms\`, backgroundColor: KINDS[k].color} as CSSProperties;
              return (
                <button key={k} ref={i === 0 ? first : undefined} type="button" role="menuitem" aria-label={KINDS[k].name} {...stylex.props(styles.petal, hot === k && styles.petalHot)} style={to} onClick={() => log(k)} onFocus={() => setHot(k)} onMouseEnter={() => setHot(k)}>
                  <Icon icon={KINDS[k].icon} size="md" />
                </button>
              );
            })}
          </div>
        ) : null}

        <button
          type="button"
          aria-label={menu ? 'Close' : 'Log a find at the center of the map'}
          aria-expanded={menu !== null}
          {...stylex.props(styles.fab)}
          onClick={() => {
            if (menu) { close(); return; }
            openAt([size[0] / 2, (size[1] - PANEL) / 2 + 50]);
            window.setTimeout(() => first.current?.focus(), 30);
          }}
        >
          <Icon icon={menu ? XIcon : PlusIcon} size="lg" />
        </button>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        <section aria-label="Finds today" {...stylex.props(styles.panel)}>
          <h2 {...stylex.props(styles.h2)}>{finds.length === 0 ? 'Nothing logged yet' : \`\${finds.length} \${finds.length === 1 ? 'find' : 'finds'} today\`}</h2>
          <ul {...stylex.props(styles.list, styles.finds)}>
            {finds.map(f => (
              <li key={f.id} {...stylex.props(styles.find, f.id === chosen && styles.findOn)}>
                <button type="button" aria-label={\`Show \${KINDS[f.kind].name}, \${describe(f.at)}\`} {...stylex.props(styles.findMain)} onClick={() => show(f)}>
                  <span {...stylex.props(styles.badge)} style={{backgroundColor: KINDS[f.kind].color}}><Icon icon={KINDS[f.kind].icon} size="sm" /></span>
                  <span {...stylex.props(styles.findText)}>
                    <span {...stylex.props(styles.findName)}>{KINDS[f.kind].name}</span>
                    <span {...stylex.props(styles.sub)}>{describe(f.at)}</span>
                  </span>
                  {f.id === chosen ? null : <span {...stylex.props(styles.sub)}>{f.time}</span>}
                </button>
                {f.id === chosen ? (
                  <button type="button" aria-label={\`Remove \${KINDS[f.kind].name}\`} {...stylex.props(styles.iconButton)} onClick={() => { const before = finds; setFinds(finds.filter(x => x.id !== f.id)); setToast({text: \`Removed \${KINDS[f.kind].name.toLowerCase()}\`, undo: () => setFinds(before)}); }}><Icon icon={Trash2Icon} size="sm" /></button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

/** Height of the panel over the bottom of the map. */
const PANEL = 236;

function Terrain() {
  return (
    <svg width={WORLD_W} height={WORLD_H} viewBox={\`0 0 \${WORLD_W} \${WORLD_H}\`} aria-hidden="true" {...stylex.props(styles.block)}>
      <rect width={WORLD_W} height={WORLD_H} fill="var(--land)" />
      {CONTOURS.map((c, i) => <path key={i} d={c.fill} fill="var(--rise)" fillOpacity=".13" shapeRendering="crispEdges" />)}
      <path d="M470 470q44-22 78 6t24 66-52 42-70-22-14-68 34-24z" fill="var(--lake)" stroke="var(--shore)" strokeWidth="2" />
      <path d="M548 560q30 60 10 120t24 130-30 120 20 150M480 476Q440 440 452 400t-60-90-30-120" fill="none" stroke="var(--shore)" strokeWidth="3" strokeLinecap="round" />
      {CONTOURS.map((c, i) => <path key={i} d={c.line} fill="none" stroke="var(--contour)" strokeWidth={i % 4 === 0 ? 1.6 : 0.8} strokeOpacity={i % 4 === 0 ? 0.75 : 0.5} strokeLinecap="round" />)}
      <path d={TRAIL_PATH} fill="none" stroke="var(--paper)" strokeWidth="7" strokeLinejoin="round" strokeOpacity=".8" />
      <path d={TRAIL_PATH} fill="none" stroke="var(--trail)" strokeWidth="3.500" strokeDasharray="9 6" strokeLinejoin="round" />
      {MILES.map(m => (
        <g key={m.mile} transform={\`translate(\${m.at[0]} \${m.at[1]})\`}>
          <rect x="-11" y="-10" width="22" height="20" rx="5" fill="var(--paper)" stroke="var(--trail)" strokeWidth="1.500" /><text y="5" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--trail)">{m.mile}</text>
        </g>
      ))}
      <g fontSize="14" fontStyle="italic" fill="var(--color-text-primary)" stroke="var(--land)" strokeWidth="3.500" paintOrder="stroke"><text x="478" y="536">Heron Lake</text><text x="466" y="262">Juniper Peak</text><text x="110" y="440">Dry Knob</text></g>
      <path d="M503 226l8 14h-16z" fill="var(--color-text-primary)" />
    </svg>
  );
}

/** A trail blaze: two painted bars, the upper one offset to say the path turns. */
function Blaze() {
  return (
    <svg width="38" height="44" viewBox="0 0 38 44" role="img" aria-label="Wayline Scout" {...stylex.props(styles.block)}>
      <rect width="38" height="44" rx="10" fill="var(--fill)" /><rect x="19" y="7" width="9" height="14" rx="2" fill="var(--on-fill)" /><rect x="11" y="23" width="9" height="14" rx="2" fill="var(--on-fill)" />
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const bloom = stylex.keyframes({from: {opacity: 0, transform: 'translate(0, 0) scale(0.3)'}, to: {opacity: 1, transform: 'translate(var(--x), var(--y))'}});
const ring = stylex.keyframes({from: {opacity: 0.2, transform: 'scale(0.4)'}, to: {opacity: 1, transform: 'scale(1)'}});
const plant = stylex.keyframes({from: {transform: 'translateY(-26px) scale(1.5)', opacity: 0}, to: {transform: 'none', opacity: 1}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  block: {display: 'block', flexShrink: 0},
  iconButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', cursor: 'pointer', ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  map: {position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none', userSelect: 'none', cursor: 'grab', backgroundColor: 'var(--land)'},
  world: {position: 'absolute', top: 0, left: 0},
  glide: {transitionProperty: 'transform', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)'},
  marker: {position: 'absolute', display: 'grid', placeItems: 'center', width: '32px', height: '32px', marginInlineStart: '-16px', marginTop: '-16px', borderRadius: '50%', color: '#fff', boxShadow: '0 0 0 3px #fff, 0 4px 10px rgba(20, 25, 10, 0.4)', animationName: {default: plant, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '320ms', transitionProperty: 'scale', transitionDuration: '200ms'},
  markerOn: {scale: '1.3', zIndex: 2},
  press: {position: 'absolute', width: '72px', height: '72px', marginInlineStart: '-36px', marginTop: '-36px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '4px', borderStyle: 'solid', borderColor: 'var(--fill)', pointerEvents: 'none', animationName: ring, animationDuration: '380ms', animationTimingFunction: 'linear'},
  veil: {position: 'absolute', inset: 0, backgroundColor: 'rgba(16, 20, 12, 0.42)'},
  plate: {position: 'absolute', top: '12px', insetInline: '12px', display: 'flex', alignItems: 'center', gap: '12px', minHeight: '66px', paddingInline: '12px', borderRadius: '20px', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 6px 20px rgba(20, 25, 10, 0.24)', pointerEvents: 'none'},
  title: {margin: 0, fontSize: '20px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.015em'},
  fan: {position: 'absolute', width: 0, height: 0, zIndex: 3},
  origin: {position: 'absolute', width: '22px', height: '22px', left: '-11px', top: '-11px', borderRadius: '50%', backgroundColor: 'var(--fill)', boxShadow: '0 0 0 4px #fff'},
  petal: {position: 'absolute', left: '-28px', top: '-28px', display: 'grid', placeItems: 'center', width: '56px', height: '56px', padding: 0, borderWidth: 0, borderRadius: '50%', color: '#fff', boxShadow: '0 0 0 3px #fff, 0 6px 16px rgba(10, 14, 6, 0.4)', cursor: 'pointer', transform: 'translate(var(--x), var(--y))', animationName: {default: bloom, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '260ms', animationFillMode: 'backwards', animationTimingFunction: 'cubic-bezier(.34,1.5,.64,1)', transitionProperty: 'scale', transitionDuration: '120ms', outline: {default: 'none', ':focus-visible': '3px solid #fff'}, outlineOffset: '5px'},
  petalHot: {scale: '1.18', zIndex: 1},
  fab: {position: 'absolute', right: '16px', bottom: 'calc(236px + 16px)', display: 'grid', placeItems: 'center', width: '60px', height: '60px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', boxShadow: '0 6px 18px rgba(20, 25, 10, 0.36)', cursor: 'pointer', ...focus},
  panel: {position: 'absolute', insetInline: 0, bottom: 0, display: 'flex', flexDirection: 'column', height: '236px', borderStartStartRadius: '24px', borderStartEndRadius: '24px', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 -6px 20px rgba(20, 25, 10, 0.18)'},
  h2: {margin: 0, paddingInline: '16px', paddingTop: '16px', paddingBottom: '6px', fontSize: '18px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  finds: {flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  find: {display: 'flex', alignItems: 'center', paddingInlineEnd: '8px'},
  findOn: {backgroundColor: 'var(--color-overlay-hover)'},
  findMain: {display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0, height: '62px', paddingInlineStart: '16px', paddingInlineEnd: '8px', paddingBlock: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  badge: {display: 'grid', placeItems: 'center', width: '40px', height: '40px', flexShrink: 0, borderRadius: '50%', color: '#fff'},
  findText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  findName: {fontSize: '16px', lineHeight: '21px', fontWeight: 650},
  toastDock: {position: 'absolute', insetInlineStart: '12px', insetInlineEnd: '88px', bottom: '256px', zIndex: 5, pointerEvents: 'none'},
});
`;export{e as default};