var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * EV Site Power Console — one grid connection, sixteen charging stalls, and a
 * fleet of vans that has to leave on time.
 *
 * Frame: LayoutHeader (mark, depot, time and price) | LayoutContent: the power
 * bar, then the site map | LayoutPanel end 348: the selected stall, then every
 * van that will leave short.
 *
 * The power bar is the control. Its handle is the grid limit. Moving it shares
 * the power out again: every van rises together until its request is met, its
 * canopy is full, or the site is out of power. Vans marked first go first.
 *
 * Interaction: drag the handle or use arrow keys (10 kW) and Page Up or Down
 * (50 kW). Stalls are buttons on the map. Priority, pause, and restart change
 * the split for everyone.
 *
 * Responsive contract:
 * - >=1280px: map and power left, stall docked right.
 * - <1280px: one column, the stall moves under the map.
 * - <900px: the map is redrawn with one canopy per row, not scaled down.
 *
 * Container policy: two panels in the column, plain sections in the inspector.
 *
 * Fixture policy: fixed stalls and a fixed 2:32 PM. Every total is derived.
 */

import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {PauseIcon, PlayIcon, RotateCcwIcon} from 'lucide-react';

// ============= FIXTURES =============

type FeederId = 'west' | 'east' | 'pad';

interface Feeder {
  id: FeederId;
  name: string;
  /** What the canopy's breaker allows. */
  limit: number;
}

const FEEDERS: Feeder[] = [
  {id: 'west', name: 'West canopy', limit: 300},
  {id: 'east', name: 'East canopy', limit: 300},
  {id: 'pad', name: 'Overflow lot', limit: 150},
];

interface Van {
  name: string;
  /** Most power it can take, in kW. */
  asks: number;
  /** Battery level and the level it needs, in percent. */
  level: number;
  needs: number;
  /** Battery size in kWh. */
  size: number;
  /** Minutes after midnight. */
  leaves: number;
}

interface Stall {
  id: string;
  feeder: FeederId;
  van?: Van;
  fault?: string;
}

const at = (hours: number, minutes: number) => hours * 60 + minutes;
const van = (name: string, asks: number, level: number, needs: number, size: number, leaves: number): Van => ({
  name,
  asks,
  level,
  needs,
  size,
  leaves,
});

const STALLS: Stall[] = [
  {id: 'A1', feeder: 'west', van: van('Truck 4', 90, 22, 85, 180, at(18, 0))},
  {id: 'A2', feeder: 'west', van: van('Van 11', 48, 58, 90, 110, at(16, 0))},
  {id: 'A3', feeder: 'west', van: van('Van 12', 75, 34, 90, 130, at(15, 50))},
  {id: 'A4', feeder: 'west'},
  {id: 'A5', feeder: 'west', van: van('Van 19', 22, 86, 95, 110, at(16, 0))},
  {id: 'A6', feeder: 'west', van: van('Truck 2', 55, 40, 80, 210, at(17, 30))},
  {id: 'B1', feeder: 'east', van: van('Truck 5', 100, 18, 75, 210, at(16, 45))},
  {
    id: 'B2',
    feeder: 'east',
    van: van('Van 7', 60, 47, 90, 130, at(17, 30)),
    fault: 'The charger found a ground fault in the cable at 2:18 PM and cut the power.',
  },
  {id: 'B3', feeder: 'east', van: van('Van 22', 40, 61, 90, 110, at(17, 0))},
  {id: 'B4', feeder: 'east', van: van('Van 23', 62, 45, 90, 130, at(17, 0))},
  {id: 'B5', feeder: 'east'},
  {id: 'B6', feeder: 'east', van: van('Van 30', 30, 79, 95, 110, at(16, 30))},
  {id: 'C1', feeder: 'pad', van: van('Van 33', 50, 52, 90, 130, at(18, 30))},
  {id: 'C2', feeder: 'pad'},
  {id: 'C3', feeder: 'pad', van: van('Van 35', 45, 49, 90, 130, at(18, 30))},
  {id: 'C4', feeder: 'pad', van: van('Van 36', 18, 88, 95, 110, at(18, 30))},
];

const NOW = at(14, 32);
const TRANSFORMER = 750;
const LOWEST_LIMIT = 200;
const BATTERY = 80;
const PRICE = 0.31;

// ============= MODEL =============

interface Settings {
  limit: number;
  isBatteryOn: boolean;
  first: string[];
  paused: string[];
  cleared: string[];
}

type Shares = Record<string, number>;

function isFaulted(stall: Stall, settings: Settings): boolean {
  return stall.fault != null && !settings.cleared.includes(stall.id);
}

function asksOf(stall: Stall, settings: Settings): number {
  if (stall.van == null || settings.paused.includes(stall.id) || isFaulted(stall, settings)) return 0;
  return stall.van.asks;
}

/**
 * Raise every van by 1 kW at a time. A van stops when it has what it asked
 * for or its canopy is full. Vans marked first go through a round of their own.
 */
function shareOut(settings: Settings): Shares {
  const shares: Shares = Object.fromEntries(STALLS.map(stall => [stall.id, 0]));
  const room = {west: 0, east: 0, pad: 0};
  for (const feeder of FEEDERS) room[feeder.id] = feeder.limit;
  let left = settings.limit + (settings.isBatteryOn ? BATTERY : 0);
  for (const isFirstRound of [true, false]) {
    const round = STALLS.filter(stall => settings.first.includes(stall.id) === isFirstRound);
    let isRising = true;
    while (isRising && left > 0) {
      isRising = false;
      for (const stall of round) {
        if (left > 0 && room[stall.feeder] > 0 && shares[stall.id] < asksOf(stall, settings)) {
          shares[stall.id] += 1;
          room[stall.feeder] -= 1;
          left -= 1;
          isRising = true;
        }
      }
    }
  }
  return shares;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function clock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return \`\${((hours + 11) % 12) + 1}:\${String(Math.round(minutes % 60)).padStart(2, '0')} \${hours < 12 ? 'AM' : 'PM'}\`;
}

/** Battery level when the van leaves, at a steady power. */
function levelAt(item: Van, power: number, minutes: number): number {
  return Math.min(100, item.level + ((power * (minutes - NOW)) / 60 / item.size) * 100);
}

function readyAt(item: Van, power: number): number | null {
  if (power <= 0) return null;
  return NOW + (((item.needs - item.level) / 100) * item.size * 60) / power;
}

type Status = 'free' | 'fault' | 'paused' | 'held' | 'full';

function statusOf(stall: Stall, share: number, settings: Settings): Status {
  if (isFaulted(stall, settings)) return 'fault';
  if (stall.van == null) return 'free';
  if (settings.paused.includes(stall.id)) return 'paused';
  return share < stall.van.asks ? 'held' : 'full';
}

// ============= STYLES =============

const PALETTE = {
  '--ev-brand': 'light-dark(#0A7C76, #45D3C8)',
  '--ev-on-brand': 'light-dark(#FFFFFF, #04211F)',
  '--ev-west': 'light-dark(#0A7C76, #2FB3A9)',
  '--ev-east': 'light-dark(#3D9BD1, #4A9FD0)',
  '--ev-pad': 'light-dark(#7C8FE0, #8593DC)',
  '--ev-charge': 'light-dark(#58C9BF, #1E8F87)',
  '--ev-van': 'light-dark(#FFFFFF, #3A3F45)',
  '--ev-van-line': 'light-dark(#8FA1AF, #808991)',
  '--ev-glass': 'light-dark(#44525E, #14171A)',
  '--ev-ground': 'light-dark(#E9EFF4, #2B2E32)',
  '--ev-paint': 'light-dark(#FFFFFF, #4B5057)',
  '--ev-held': 'light-dark(#9A4B00, #FFB45E)',
  '--ev-held-line': 'light-dark(#E08A2E, #D98A35)',
  '--ev-stop': 'light-dark(#B0162F, #FF95A2)',
  '--ev-stop-soft': 'light-dark(#FFDDE1, #4B1C24)',
  '--ev-track': 'light-dark(#E3EAF0, #34383D)',
  // The muted token all but disappears on the dark page background.
  '--ev-soft': 'light-dark(#E2EAF1, #2A2C31)',
  '--ev-cable': 'light-dark(#A9B7C3, #5B636B)',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  note: {margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sectionTitle: {margin: 0, fontSize: 15, lineHeight: '24px', fontWeight: 600},
  held: {color: 'var(--ev-held)'},
  stop: {color: 'var(--ev-stop)'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {flex: 1, minWidth: 0},
  title: {fontSize: 16, lineHeight: '24px'},
  headerWide: {display: {default: 'inline', [COMPACT]: 'none'}},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1240,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },

  stallPanel: {scrollMarginBlock: 16},

  // ---- power bar ----
  powerHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 'var(--spacing-3)'},
  big: {
    fontSize: 32,
    lineHeight: '40px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  powerNote: {flex: '1 1 220px', paddingBlockEnd: 6, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  powerSwitch: {paddingBlockEnd: 4},
  barArea: {position: 'relative', paddingBlockStart: 44, marginBlockStart: 'var(--spacing-1)'},
  bar: {position: 'relative', height: 44, borderRadius: 8, overflow: 'hidden', backgroundColor: 'var(--ev-track)'},
  segment: {
    position: 'absolute',
    insetBlock: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: 'none',
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  segmentFill: {
    position: 'absolute',
    inset: '0 1px 0 0',
    opacity: {default: 1, ':is(button:hover > *)': 0.82},
    outline: {default: 'none', ':is(:focus-visible > *)': FOCUS},
    outlineOffset: -3,
  },
  segmentOn: {
    boxShadow: 'inset 0 0 0 3px var(--color-text-primary), inset 0 0 0 5px var(--color-background-card)',
  },
  heldBack: {
    position: 'absolute',
    insetBlock: 0,
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--ev-held-line) 0 1.5px, transparent 1.5px 7px)',
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  handle: {
    position: 'absolute',
    top: 0,
    bottom: 24,
    width: 44,
    marginInlineStart: -22,
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: 'none',
    zIndex: 1,
  },
  handleLine: {
    position: 'absolute',
    insetInlineStart: 20,
    top: 34,
    bottom: 0,
    width: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
  },
  handleLabel: {
    position: 'absolute',
    top: 4,
    insetInlineStart: '50%',
    paddingInline: 10,
    borderRadius: 14,
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--color-background-card)',
    fontSize: 13,
    lineHeight: '28px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    outline: {default: 'none', ':is(:focus-visible > *)': FOCUS},
    outlineOffset: 2,
  },
  scale: {
    position: 'relative',
    height: 20,
    marginBlockStart: 8,
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  scaleMark: {position: 'absolute', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  scaleFirst: {transform: 'none'},
  scaleLast: {transform: 'translateX(-100%)'},
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-5)',
    rowGap: 4,
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '20px',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap'},
  swatch: {width: 12, height: 12, borderRadius: 3, flexShrink: 0},
  swatchHeld: {
    backgroundImage: 'repeating-linear-gradient(135deg, var(--ev-held-line) 0 1.5px, transparent 1.5px 4px)',
    boxShadow: 'inset 0 0 0 1px var(--ev-held-line)',
  },

  // ---- map ----
  map: {display: 'block', width: '100%', height: 'auto', marginInline: 'auto', overflow: 'visible'},
  mapTall: {maxWidth: 480},
  mapText: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 13,
    fill: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  mapStrong: {fill: 'var(--color-text-primary)', fontWeight: 600},
  mapHeld: {fill: 'var(--ev-held)', fontWeight: 600},
  mapStop: {fill: 'var(--ev-stop)', fontWeight: 600},
  cable: {
    fill: 'none',
    stroke: 'var(--ev-cable)',
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
    transitionProperty: 'stroke-width',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
  },
  bay: {cursor: 'pointer', outline: 'none'},
  bayGround: {
    fill: {default: 'var(--ev-ground)', ':is(g:hover > *)': 'var(--ev-track)'},
    stroke: {default: 'transparent', ':is(:focus-visible > *)': 'var(--color-accent)'},
    strokeWidth: 2,
  },
  bayOn: {stroke: 'var(--color-text-primary)'},
  bayFault: {fill: 'var(--ev-stop-soft)'},
  charge: {transitionProperty: 'y, height', transitionDuration: {default: '200ms', [REDUCED]: '0ms'}},

  // ---- inspector ----
  inspector: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  stallName: {margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 600},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-3)'},
  stat: {fontSize: 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},
  chart: {display: 'block', width: '100%', maxWidth: 420, height: 'auto', marginBlockStart: 8},
  controls: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ev-soft)',
  },
  shortRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    minHeight: 44,
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
});

// ============= POWER BAR =============

function PowerBar({
  shares,
  settings,
  selected,
  onLimit,
  onSelect,
}: {
  shares: Shares;
  settings: Settings;
  selected: string;
  onLimit: (limit: number) => void;
  onSelect: (id: string) => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const percent = (kw: number) => \`\${(kw / TRANSFORMER) * 100}%\`;
  const setLimit = (kw: number) =>
    onLimit(Math.min(TRANSFORMER, Math.max(LOWEST_LIMIT, Math.round(kw / 10) * 10)));

  const fromPointer = (event: ReactPointerEvent) => {
    const box = barRef.current?.getBoundingClientRect();
    if (box != null) setLimit(((event.clientX - box.left) / box.width) * TRANSFORMER);
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowLeft: -10,
      ArrowDown: -10,
      ArrowRight: 10,
      ArrowUp: 10,
      PageDown: -50,
      PageUp: 50,
    };
    const step = steps[event.key];
    if (event.key === 'Home') setLimit(LOWEST_LIMIT);
    else if (event.key === 'End') setLimit(TRANSFORMER);
    else if (step != null) setLimit(settings.limit + step);
    else return;
    event.preventDefault();
  };

  const used = sum(Object.values(shares));
  const asked = sum(STALLS.map(stall => asksOf(stall, settings)));
  // Near the right end the label slides left so it stays inside the panel.
  const labelShift = 50 + Math.max(0, (settings.limit - 640) / (TRANSFORMER - 640)) * 42;
  let cursor = 0;

  return (
    <div {...stylex.props(s.barArea)}>
      <div ref={barRef} {...stylex.props(s.bar)}>
        {STALLS.map(stall => {
          const share = shares[stall.id];
          const start = cursor;
          cursor += share;
          if (share === 0) return null;
          return (
            <button
              key={stall.id}
              type="button"
              aria-label={\`\${stall.van?.name}, \${share} kW\`}
              onClick={() => onSelect(stall.id)}
              style={{insetInlineStart: percent(start), width: percent(share)}}
              {...stylex.props(s.segment)}>
              <span
                style={{backgroundColor: \`var(--ev-\${stall.feeder})\`}}
                {...stylex.props(s.segmentFill, stall.id === selected && s.segmentOn)}
              />
            </button>
          );
        })}
        <span
          aria-hidden="true"
          style={{insetInlineStart: percent(used), width: percent(asked - used)}}
          {...stylex.props(s.heldBack)}
        />
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Grid limit"
        aria-valuemin={LOWEST_LIMIT}
        aria-valuemax={TRANSFORMER}
        aria-valuenow={settings.limit}
        aria-valuetext={\`\${settings.limit} kilowatts, \${asked - used} held back\`}
        onKeyDown={onKeyDown}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
        }}
        style={{insetInlineStart: percent(settings.limit)}}
        {...stylex.props(s.handle)}>
        <span {...stylex.props(s.handleLine)} />
        <span style={{transform: \`translateX(-\${labelShift}%)\`}} {...stylex.props(s.handleLabel)}>
          Limit {settings.limit} kW
        </span>
      </div>
      <div aria-hidden="true" {...stylex.props(s.scale)}>
        {[0, 250, 500, 750].map(mark => (
          <span
            key={mark}
            style={{insetInlineStart: percent(mark)}}
            {...stylex.props(s.scaleMark, mark === 0 && s.scaleFirst, mark === 750 && s.scaleLast)}>
            {mark === 0 ? '0' : mark === 750 ? '750 kW max' : mark}
          </span>
        ))}
      </div>
    </div>
  );
}

// ============= SITE MAP =============

interface Spot {
  x: number;
  y: number;
  /** Which side of the bay the charger is on. */
  isFlipped: boolean;
}

interface Plan {
  width: number;
  height: number;
  bayWidth: number;
  bayHeight: number;
  spots: Record<string, Spot>;
  /** Trunk from the transformer, then the run along the canopy. */
  trunks: Record<FeederId, string>;
  labels: Record<FeederId, {x: number; y: number; endX: number}>;
  transformer: {x: number; y: number; width: number; height: number};
  battery: {x: number; y: number; width: number; height: number; path: string};
}

/** The real layout: two canopies facing an aisle, the overflow lot past it. */
function widePlan(): Plan {
  const bayWidth = 76;
  const bayHeight = 124;
  const spots: Record<string, Spot> = {};
  STALLS.forEach(stall => {
    const n = Number(stall.id.slice(1)) - 1;
    if (stall.feeder === 'west') spots[stall.id] = {x: 156 + n * bayWidth, y: 52, isFlipped: false};
    if (stall.feeder === 'east') spots[stall.id] = {x: 156 + n * bayWidth, y: 256, isFlipped: true};
    if (stall.feeder === 'pad') spots[stall.id] = {x: 690 + n * bayWidth, y: 160, isFlipped: false};
  });
  return {
    width: 1000,
    height: 432,
    bayWidth,
    bayHeight,
    spots,
    trunks: {
      west: 'M58 176V38H594',
      east: 'M58 256V394H594',
      pad: 'M100 216H652V146H976',
    },
    labels: {
      west: {x: 156, y: 22, endX: 612},
      east: {x: 156, y: 422, endX: 612},
      pad: {x: 690, y: 130, endX: 994},
    },
    transformer: {x: 8, y: 176, width: 100, height: 80},
    battery: {x: 690, y: 330, width: 304, height: 56, path: 'M652 216V358H690'},
  };
}

/** Phones get one canopy per row, all fed from a riser on the left. */
function tallPlan(): Plan {
  const bayWidth = 55;
  const bayHeight = 116;
  const top = {west: 128, east: 312, pad: 496};
  const spots: Record<string, Spot> = {};
  STALLS.forEach(stall => {
    const n = Number(stall.id.slice(1)) - 1;
    spots[stall.id] = {x: 28 + n * bayWidth, y: top[stall.feeder], isFlipped: false};
  });
  const label = (feeder: FeederId, count: number) => ({
    x: 28,
    y: top[feeder] - 28,
    endX: 28 + count * bayWidth,
  });
  return {
    width: 358,
    height: 616,
    bayWidth,
    bayHeight,
    spots,
    trunks: {
      west: \`M10 56V\${top.west - 13}H340\`,
      east: \`M10 56V\${top.east - 13}H340\`,
      pad: \`M10 56V\${top.pad - 13}H232\`,
    },
    labels: {west: label('west', 6), east: label('east', 6), pad: label('pad', 6)},
    transformer: {x: 0, y: 4, width: 170, height: 52},
    battery: {x: 188, y: 4, width: 170, height: 52, path: 'M170 30H188'},
  };
}

function cableWidth(kw: number): number {
  return kw === 0 ? 1.5 : 2 + kw / 45;
}

function StallBay({
  stall,
  share,
  status,
  spot,
  plan,
  isOn,
  isFirst,
  onSelect,
}: {
  stall: Stall;
  share: number;
  status: Status;
  spot: Spot;
  plan: Plan;
  isOn: boolean;
  isFirst: boolean;
  onSelect: () => void;
}) {
  const {bayWidth, bayHeight} = plan;
  const isNarrow = bayWidth < 60;
  const {x, y, isFlipped} = spot;
  const middle = x + bayWidth / 2;
  const vanWidth = isNarrow ? 30 : 36;
  const vanHeight = isNarrow ? 66 : 74;
  const vanX = middle - vanWidth / 2;
  const vanY = isFlipped ? y + 26 : y + 24;
  const level = stall.van?.level ?? 0;
  const text =
    status === 'free' ? 'Free' : status === 'fault' ? 'Fault' : status === 'paused' ? 'Paused' : \`\${share} kW\`;
  const plugY = isFlipped ? y + bayHeight : y;
  const busY = isFlipped ? y + bayHeight + 14 : y - 14;
  // The windshield is at the end away from the charger.
  const nose = isFlipped ? vanY + 9 : vanY + vanHeight - 19;
  const clip = \`ev-van-\${stall.id}\`;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={isOn}
      aria-label={\`Stall \${stall.id}, \${stall.van?.name ?? 'free'}\${stall.van != null ? \`, \${text}, battery \${level}%\` : ''}\`}
      onClick={onSelect}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onSelect();
      }}
      {...stylex.props(s.bay)}>
      <path
        d={\`M\${middle} \${busY}V\${plugY + (isFlipped ? -4 : 4)}\`}
        strokeWidth={share === 0 ? 1.5 : 2 + share / 25}
        {...stylex.props(s.cable)}
      />
      <rect
        x={x + 2}
        y={y}
        width={bayWidth - 4}
        height={bayHeight}
        rx={8}
        {...stylex.props(s.bayGround, status === 'fault' && s.bayFault, isOn && s.bayOn)}
      />
      <text x={x + 9} y={isFlipped ? y + 18 : y + 17} {...stylex.props(s.mapText, isOn && s.mapStrong)}>
        {stall.id}
      </text>
      {isFirst && (
        <text x={x + bayWidth - 9} y={y + 17} textAnchor="end" {...stylex.props(s.mapText, s.mapStrong)}>
          1st
        </text>
      )}
      {stall.van != null ? (
        <g>
          <clipPath id={clip}>
            <rect x={vanX} y={vanY} width={vanWidth} height={vanHeight} rx={7} />
          </clipPath>
          <g clipPath={\`url(#\${clip})\`}>
            <rect x={vanX} y={vanY} width={vanWidth} height={vanHeight} fill="var(--ev-van)" />
            <rect
              x={vanX}
              y={vanY + vanHeight * (1 - level / 100)}
              width={vanWidth}
              height={(vanHeight * level) / 100}
              fill={status === 'fault' || status === 'paused' ? 'var(--ev-cable)' : 'var(--ev-charge)'}
              {...stylex.props(s.charge)}
            />
          </g>
          <rect
            x={vanX}
            y={vanY}
            width={vanWidth}
            height={vanHeight}
            rx={7}
            fill="none"
            stroke="var(--ev-van-line)"
            strokeWidth={1.5}
          />
          <rect x={vanX + 5} y={nose} width={vanWidth - 10} height={10} rx={3} fill="var(--ev-glass)" />
        </g>
      ) : (
        <path
          d={\`M\${vanX} \${vanY + 14}V\${vanY + 4}a4 4 0 0 1 4 -4H\${vanX + vanWidth - 4}a4 4 0 0 1 4 4V\${vanY + 14}\`}
          fill="none"
          stroke="var(--ev-paint)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      )}
      <text
        x={middle}
        y={y + bayHeight - 9}
        textAnchor="middle"
        {...stylex.props(
          s.mapText,
          status === 'full' && s.mapStrong,
          status === 'held' && s.mapHeld,
          status === 'fault' && s.mapStop,
        )}>
        {text}
      </text>
    </g>
  );
}

function SiteMap({
  shares,
  settings,
  selected,
  onSelect,
}: {
  shares: Shares;
  settings: Settings;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const isTall = useMediaQuery('(max-width: 899px)');
  const plan = useMemo(() => (isTall ? tallPlan() : widePlan()), [isTall]);
  const used = sum(Object.values(shares));
  const fromBattery = settings.isBatteryOn ? Math.min(BATTERY, used) : 0;
  const {transformer, battery} = plan;
  return (
    <svg
      viewBox={\`0 0 \${plan.width} \${plan.height}\`}
      role="group"
      aria-label="Site map"
      {...stylex.props(s.map, isTall && s.mapTall)}>
      <path d={battery.path} strokeWidth={cableWidth(fromBattery)} {...stylex.props(s.cable)} />
      {/* Thickest first, so the shared riser on phones shows every run. */}
      {FEEDERS.map(feeder => {
        const load = sum(STALLS.filter(stall => stall.feeder === feeder.id).map(stall => shares[stall.id]));
        const label = plan.labels[feeder.id];
        return (
          <g key={feeder.id}>
            <path d={plan.trunks[feeder.id]} strokeWidth={cableWidth(load)} {...stylex.props(s.cable)} />
            <text x={label.x} y={label.y} {...stylex.props(s.mapText, s.mapStrong)}>
              {feeder.name}
            </text>
            <text x={label.endX} y={label.y} textAnchor="end" {...stylex.props(s.mapText)}>
              {load} of {feeder.limit} kW
            </text>
          </g>
        );
      })}
      <rect
        x={transformer.x}
        y={transformer.y}
        width={transformer.width}
        height={transformer.height}
        rx={12}
        fill="var(--ev-west)"
      />
      <text
        x={transformer.x + transformer.width / 2}
        y={transformer.y + transformer.height / 2 - 4}
        textAnchor="middle"
        style={{fill: 'var(--ev-on-brand)'}}
        {...stylex.props(s.mapText)}>
        Grid
      </text>
      <text
        x={transformer.x + transformer.width / 2}
        y={transformer.y + transformer.height / 2 + 15}
        textAnchor="middle"
        style={{fill: 'var(--ev-on-brand)', fontSize: 16, fontWeight: 600}}
        {...stylex.props(s.mapText)}>
        {used - fromBattery} kW
      </text>
      <rect
        x={battery.x}
        y={battery.y}
        width={battery.width}
        height={battery.height}
        rx={12}
        fill="var(--ev-ground)"
      />
      <text
        x={battery.x + 14}
        y={battery.y + battery.height / 2 - 4}
        {...stylex.props(s.mapText, s.mapStrong)}>
        Site battery
      </text>
      <text x={battery.x + 14} y={battery.y + battery.height / 2 + 15} {...stylex.props(s.mapText)}>
        {settings.isBatteryOn ? \`Giving \${fromBattery} kW\` : 'Standing by'}
      </text>
      {STALLS.map(stall => (
        <StallBay
          key={stall.id}
          stall={stall}
          share={shares[stall.id]}
          status={statusOf(stall, shares[stall.id], settings)}
          spot={plan.spots[stall.id]}
          plan={plan}
          isOn={stall.id === selected}
          isFirst={settings.first.includes(stall.id)}
          onSelect={() => onSelect(stall.id)}
        />
      ))}
    </svg>
  );
}

// ============= FORECAST =============

/** Battery level from now until the van leaves, against the level it needs. */
function Forecast({item, power}: {item: Van; power: number}) {
  const width = 308;
  const height = 132;
  const top = 10;
  const bottom = 104;
  const x = (minutes: number) => 4 + ((minutes - NOW) / (item.leaves - NOW)) * (width - 44);
  const y = (level: number) => bottom - (level / 100) * (bottom - top);
  const end = levelAt(item, power, item.leaves);
  const isShort = end < item.needs - 0.5;
  const full = readyAt(item, power);
  const color = isShort ? 'var(--ev-held)' : 'var(--ev-brand)';
  // A van that fills up early goes flat for the rest of the wait.
  const fullAt = power > 0 ? NOW + (((100 - item.level) / 100) * item.size * 60) / power : item.leaves;
  const bend = Math.min(fullAt, item.leaves);
  const line = \`M\${x(NOW)} \${y(item.level)}L\${x(bend)} \${y(levelAt(item, power, bend))}L\${x(item.leaves)} \${y(end)}\`;
  return (
    <svg
      viewBox={\`0 0 \${width} \${height}\`}
      role="img"
      aria-label={\`Battery reaches \${Math.round(end)}% by \${clock(item.leaves)}, needs \${item.needs}%\`}
      {...stylex.props(s.chart)}>
      <path d={\`M4 \${bottom}H\${width - 40}\`} stroke="var(--color-border-emphasized)" />
      <path d={\`\${line}V\${bottom}H\${x(NOW)}Z\`} fill={color} opacity={0.12} />
      <path
        d={\`M4 \${y(item.needs)}H\${width - 40}\`}
        stroke="var(--color-text-secondary)"
        strokeDasharray="4 4"
      />
      <path d={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {full != null && full < item.leaves && !isShort && (
        <circle cx={x(full)} cy={y(item.needs)} r={4.5} fill={color} stroke="var(--color-background-card)" strokeWidth={2} />
      )}
      <circle cx={x(item.leaves)} cy={y(end)} r={4.5} fill={color} stroke="var(--color-background-card)" strokeWidth={2} />
      {isShort && Math.abs(y(end) - y(item.needs)) < 15 ? null : (
        <text x={width} y={y(item.needs) + 4} textAnchor="end" {...stylex.props(s.mapText)}>
          {item.needs}%
        </text>
      )}
      {isShort && (
        <text x={width} y={y(end) + 6} textAnchor="end" {...stylex.props(s.mapText, s.mapHeld)}>
          {Math.floor(end)}%
        </text>
      )}
      <text x={4} y={height - 6} {...stylex.props(s.mapText)}>
        Now
      </text>
      <text x={width - 40} y={height - 6} textAnchor="end" {...stylex.props(s.mapText)}>
        Leaves {clock(item.leaves)}
      </text>
    </svg>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--ev-brand)" />
      <path d="M15.6 5.5l-7 9.6h5l-1.3 7.4 7.1-9.9h-5.1z" fill="var(--ev-on-brand)" />
    </svg>
  );
}

const START: Settings = {limit: 500, isBatteryOn: false, first: [], paused: [], cleared: []};

function toggled(list: string[], id: string, isOn: boolean): string[] {
  return isOn ? [...list, id] : list.filter(item => item !== id);
}

export default function EvSitePowerConsole() {
  const isDocked = useMediaQuery('(min-width: 1280px)');
  const [settings, setSettings] = useState<Settings>(START);
  const [selectedId, setSelectedId] = useState('A3');

  const stallRef = useRef<HTMLElement>(null);

  // Below the map the stall is off screen, so picking one brings it into view.
  const select = (id: string) => {
    setSelectedId(id);
    stallRef.current?.scrollIntoView({block: 'end', behavior: 'smooth'});
  };
  const update = (patch: Partial<Settings>) => setSettings(current => ({...current, ...patch}));
  const shares = useMemo(() => shareOut(settings), [settings]);
  const used = sum(Object.values(shares));
  const asked = sum(STALLS.map(stall => asksOf(stall, settings)));
  const fromGrid = settings.isBatteryOn ? Math.max(0, used - BATTERY) : used;

  const short = STALLS.flatMap(stall => {
    if (stall.van == null) return [];
    const end = levelAt(stall.van, shares[stall.id], stall.van.leaves);
    return end < stall.van.needs - 0.5 ? [{stall, item: stall.van, end}] : [];
  }).sort((a, b) => a.item.leaves - b.item.leaves);

  const selected = STALLS.find(stall => stall.id === selectedId) ?? STALLS[0];
  const share = shares[selected.id];
  const status = statusOf(selected, share, settings);
  const feeder = FEEDERS.find(item => item.id === selected.feeder);
  const item = selected.van;
  const ready = item != null ? readyAt(item, share) : null;

  const inspector = (
    <div {...stylex.props(s.inspector)}>
      <div>
        <h2 {...stylex.props(s.stallName)}>{item?.name ?? 'Free stall'}</h2>
        <p {...stylex.props(s.note)}>
          Stall {selected.id}, {feeder?.name.toLowerCase()}
        </p>
      </div>

      {item == null && <p {...stylex.props(s.note)}>Nobody is plugged in here.</p>}

      {item != null && status === 'fault' && (
        <div>
          <p {...stylex.props(s.note)} style={{marginBottom: 12}}>
            {selected.fault} The van is at {item.level}% and leaves at {clock(item.leaves)}.
          </p>
          <Button
            variant="primary"
            label="Restart the charger"
            icon={<Icon icon={RotateCcwIcon} size="sm" />}
            onClick={() => update({cleared: [...settings.cleared, selected.id]})}
          />
        </div>
      )}

      {item != null && status !== 'fault' && (
        <>
          <div {...stylex.props(s.pair)}>
            <div>
              <div {...stylex.props(s.note)}>Getting</div>
              <div {...stylex.props(s.stat, status === 'held' && s.held)}>{share} kW</div>
              <div {...stylex.props(s.note)}>
                {status === 'full' ? 'All it asked for' : \`Asked for \${item.asks} kW\`}
              </div>
            </div>
            <div>
              <div {...stylex.props(s.note)}>Battery</div>
              <div {...stylex.props(s.stat)}>{item.level}%</div>
              <div {...stylex.props(s.note)}>Needs {item.needs}%</div>
            </div>
          </div>
          <div>
            <h3 {...stylex.props(s.sectionTitle)}>
              {ready != null && ready <= item.leaves
                ? \`Ready at \${clock(ready)}\`
                : \`Leaves \${Math.max(1, item.needs - Math.floor(levelAt(item, share, item.leaves)))}% short\`}
            </h3>
            <Forecast item={item} power={share} />
          </div>
          <div {...stylex.props(s.controls)}>
            <Switch
              label="Charge this one first"
              labelPosition="start"
              labelSpacing="spread"
              width="100%"
              value={settings.first.includes(selected.id)}
              onChange={isOn => update({first: toggled(settings.first, selected.id, isOn)})}
            />
            <Button
              variant="secondary"
              width="100%"
              label={status === 'paused' ? 'Resume charging' : 'Pause charging'}
              icon={<Icon icon={status === 'paused' ? PlayIcon : PauseIcon} size="sm" />}
              onClick={() => update({paused: toggled(settings.paused, selected.id, status !== 'paused')})}
            />
          </div>
        </>
      )}

      <section>
        <h3 {...stylex.props(s.sectionTitle)}>Leaving short</h3>
        {short.length === 0 && <p {...stylex.props(s.note)}>Every van will be ready in time.</p>}
        {short.map(row => (
          <button
            key={row.stall.id}
            type="button"
            onClick={() => setSelectedId(row.stall.id)}
            {...stylex.props(s.shortRow)}>
            <span style={{flex: 1}}>{row.item.name}</span>
            <span {...stylex.props(s.note, s.num)}>{clock(row.item.leaves)}</span>
            <span {...stylex.props(s.num, isFaulted(row.stall, settings) ? s.stop : s.held)}>
              {Math.floor(row.end)}% of {row.item.needs}%
            </span>
          </button>
        ))}
      </section>
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <div {...stylex.props(s.titles)}>
                <Heading level={1} xstyle={s.title}>
                  Alvarado depot
                </Heading>
              </div>
              <span {...stylex.props(s.note, s.num)}>
                2:32 PM<span {...stylex.props(s.headerWide)}>, peak price until 6:00 PM</span>
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label="Site power" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.powerHead)}>
                  <span {...stylex.props(s.big)}>{used} kW</span>
                  <span aria-live="polite" {...stylex.props(s.powerNote, s.num)} style={{whiteSpace: 'normal'}}>
                    {asked > used ? (
                      <>
                        of {asked} kW asked for,{' '}
                        <span {...stylex.props(s.held)}>{asked - used} kW held back</span>
                      </>
                    ) : (
                      'Every van gets what it asked for'
                    )}
                    . \${Math.round(fromGrid * PRICE)} an hour.
                  </span>
                  <span {...stylex.props(s.powerSwitch)}>
                    <Switch
                      label={\`Add \${BATTERY} kW from the battery\`}
                      size="sm"
                      value={settings.isBatteryOn}
                      onChange={isBatteryOn => update({isBatteryOn})}
                    />
                  </span>
                </div>
                <PowerBar
                  shares={shares}
                  settings={settings}
                  selected={selected.id}
                  onLimit={limit => update({limit})}
                  onSelect={setSelectedId}
                />
                <div {...stylex.props(s.legend)}>
                  {FEEDERS.map(row => (
                    <span key={row.id} {...stylex.props(s.legendItem)}>
                      <span style={{backgroundColor: \`var(--ev-\${row.id})\`}} {...stylex.props(s.swatch)} />
                      {row.name}
                    </span>
                  ))}
                  {asked > used && (
                    <span {...stylex.props(s.legendItem)}>
                      <span {...stylex.props(s.swatch, s.swatchHeld)} />
                      Held back
                    </span>
                  )}
                </div>
              </section>

              <section aria-label="Stalls" {...stylex.props(s.panel)}>
                <SiteMap shares={shares} settings={settings} selected={selected.id} onSelect={select} />
              </section>

              {!isDocked && (
                <section ref={stallRef} {...stylex.props(s.panel, s.stallPanel)}>
                  {inspector}
                </section>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={348} padding={5} hasDivider label="Selected stall">
              {inspector}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};