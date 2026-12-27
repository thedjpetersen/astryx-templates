var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Region Tile Cartogram — one hexagon per state, shaded by a metric you can
 * switch, scrub through eight years, and filter from the legend.
 *
 * Frame: LayoutHeader (mark, title, metric switch) | LayoutContent: the hex
 * map, the legend strip, and the year row in one panel | LayoutPanel end 360:
 * the state being read, trends for the pinned states, and the ranking.
 *
 * The legend is the data: every state is a dot at its value on the color
 * scale, and its two handles dim everything outside the range on the map and
 * in the ranking. Hovering a state anywhere finds it everywhere.
 *
 * Interaction: click a state to pin it (up to three, the oldest drops), arrow
 * keys walk the map, Play steps through the years. "Size by homes" turns the
 * equal tiles into a true cartogram.
 *
 * Responsive contract:
 * - >=1080px: map left, panel docked right.
 * - <1080px: one column, panel content below the map.
 * - <=640px: the whole map scales to the screen, so nothing pans; the metric
 *   switch takes its own line. The ranking repeats every tile at 40px.
 *
 * Fixture policy: sample figures per state for the last year, with earlier
 * years derived from fixed growth curves. No clocks or randomness.
 */

import {
  useEffect,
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
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Token} from '@astryxdesign/core/Token';
import {ArrowDownUpIcon, PauseIcon, PlayIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Region {
  code: string;
  name: string;
  /** Column in hex widths; odd rows sit half a hex to the right. */
  x: number;
  row: number;
  /** Homes, in millions. */
  homes: number;
  solar: number;
  cost: number;
  permit: number;
}

const region = (
  code: string,
  name: string,
  x: number,
  row: number,
  homes: number,
  solar: number,
  cost: number,
  permit: number,
): Region => ({code, name, x, row, homes, solar, cost, permit});

const REGIONS: Region[] = [
  region('AK', 'Alaska', 0, 0, 0.33, 9, 3.42, 24),
  region('ME', 'Maine', 10, 0, 0.75, 58, 2.98, 21),
  region('VT', 'Vermont', 8.5, 1, 0.34, 101, 2.94, 14),
  region('NH', 'New Hampshire', 9.5, 1, 0.65, 54, 3.05, 19),
  region('WA', 'Washington', 1, 2, 3.3, 34, 2.86, 26),
  region('MT', 'Montana', 2, 2, 0.53, 13, 2.91, 16),
  region('ND', 'North Dakota', 3, 2, 0.38, 2, 3.08, 12),
  region('MN', 'Minnesota', 4, 2, 2.6, 24, 3.12, 22),
  region('WI', 'Wisconsin', 5, 2, 2.8, 17, 2.97, 18),
  region('MI', 'Michigan', 7, 2, 4.6, 12, 3.16, 25),
  region('NY', 'New York', 8, 2, 8.6, 62, 3.19, 41),
  region('MA', 'Massachusetts', 9, 2, 3.0, 118, 3.24, 33),
  region('RI', 'Rhode Island', 10, 2, 0.49, 88, 3.28, 30),
  region('ID', 'Idaho', 1.5, 3, 0.79, 26, 2.71, 13),
  region('WY', 'Wyoming', 2.5, 3, 0.28, 8, 2.83, 11),
  region('SD', 'South Dakota', 3.5, 3, 0.41, 3, 3.01, 12),
  region('IA', 'Iowa', 4.5, 3, 1.43, 19, 2.89, 15),
  region('IL', 'Illinois', 5.5, 3, 5.4, 31, 2.95, 29),
  region('IN', 'Indiana', 6.5, 3, 3.0, 11, 2.88, 20),
  region('OH', 'Ohio', 7.5, 3, 5.3, 14, 2.79, 23),
  region('PA', 'Pennsylvania', 8.5, 3, 5.8, 27, 2.92, 31),
  region('CT', 'Connecticut', 9.5, 3, 1.54, 92, 3.21, 34),
  region('OR', 'Oregon', 1, 4, 1.86, 47, 2.93, 22),
  region('NV', 'Nevada', 2, 4, 1.33, 131, 2.42, 17),
  region('CO', 'Colorado', 3, 4, 2.6, 84, 2.87, 24),
  region('NE', 'Nebraska', 4, 4, 0.87, 6, 2.84, 14),
  region('MO', 'Missouri', 5, 4, 2.8, 16, 2.76, 19),
  region('KY', 'Kentucky', 6, 4, 2.0, 7, 2.72, 18),
  region('WV', 'West Virginia', 7, 4, 0.86, 8, 2.85, 21),
  region('MD', 'Maryland', 8, 4, 2.6, 71, 2.88, 38),
  region('NJ', 'New Jersey', 9, 4, 3.8, 104, 2.96, 42),
  region('CA', 'California', 1.5, 5, 14.6, 172, 2.66, 36),
  region('UT', 'Utah', 2.5, 5, 1.2, 96, 2.53, 15),
  region('KS', 'Kansas', 3.5, 5, 1.29, 10, 2.81, 13),
  region('AR', 'Arkansas', 4.5, 5, 1.4, 15, 2.69, 16),
  region('TN', 'Tennessee', 5.5, 5, 3.1, 5, 2.74, 17),
  region('VA', 'Virginia', 6.5, 5, 3.7, 32, 2.82, 28),
  region('DC', 'Washington, D.C.', 7.5, 5, 0.36, 79, 3.02, 47),
  region('DE', 'Delaware', 8.5, 5, 0.46, 64, 2.78, 26),
  region('AZ', 'Arizona', 2, 6, 3.2, 148, 2.38, 18),
  region('NM', 'New Mexico', 3, 6, 0.95, 74, 2.61, 20),
  region('OK', 'Oklahoma', 4, 6, 1.8, 7, 2.63, 14),
  region('MS', 'Mississippi', 5, 6, 1.34, 5, 2.73, 15),
  region('AL', 'Alabama', 6, 6, 2.3, 4, 2.77, 16),
  region('NC', 'North Carolina', 7, 6, 4.8, 28, 2.8, 24),
  region('HI', 'Hawaii', 0.5, 7, 0.57, 208, 3.35, 56),
  region('TX', 'Texas', 3.5, 7, 12.1, 43, 2.49, 19),
  region('LA', 'Louisiana', 4.5, 7, 2.1, 22, 2.7, 17),
  region('GA', 'Georgia', 6.5, 7, 4.5, 13, 2.67, 21),
  region('SC', 'South Carolina', 7.5, 7, 2.4, 33, 2.75, 20),
  region('FL', 'Florida', 7, 8, 10.1, 66, 2.45, 27),
];
const INDEX = new Map(REGIONS.map((item, i) => [item.code, i]));
const MOST_HOMES = Math.max(...REGIONS.map(item => item.homes));

const FIRST_YEAR = 2019;
const LAST_YEAR = 2026;
const YEARS = Array.from({length: LAST_YEAR - FIRST_YEAR + 1}, (_, i) => FIRST_YEAR + i);

type MetricId = 'solar' | 'cost' | 'permit';

interface Metric {
  id: MetricId;
  label: string;
  title: string;
  domain: [number, number];
  /** Rank 1 is the lowest value when lower is better. */
  lowerIsBetter: boolean;
  format: (value: number) => string;
  /** Share of the final value, by region and progress from 0 to 1. */
  history: (index: number, progress: number) => number;
}

const METRICS: Metric[] = [
  {
    id: 'solar',
    label: 'Homes with solar',
    title: 'Homes with rooftop solar, per 1,000',
    domain: [0, 210],
    lowerIsBetter: false,
    format: value => String(Math.round(value)),
    history: (index, progress) => {
      const from = 0.16 + ((index * 7) % 11) / 32;
      return from + (1 - from) * progress ** (1.1 + ((index * 5) % 7) / 8);
    },
  },
  {
    id: 'cost',
    label: 'Cost',
    title: 'Price of an installed system, per watt',
    domain: [2.2, 4.8],
    lowerIsBetter: true,
    format: value => \`$\${value.toFixed(2)}\`,
    history: (index, progress) => 1 + (0.24 + ((index * 3) % 9) / 60) * (1 - progress) ** 1.3,
  },
  {
    id: 'permit',
    label: 'Permit time',
    title: 'Days to get a permit',
    domain: [8, 76],
    lowerIsBetter: true,
    format: value => \`\${Math.round(value)} days\`,
    history: (index, progress) => 1 + (((index * 11) % 13) / 13 - 0.28) * 0.5 * (1 - progress),
  },
];
const METRIC_BY_ID = Object.fromEntries(METRICS.map(metric => [metric.id, metric])) as Record<
  MetricId,
  Metric
>;

function valueOf(metric: Metric, index: number, year: number): number {
  const progress = (year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR);
  return REGIONS[index][metric.id] * metric.history(index, progress);
}

function valuesFor(metric: Metric, year: number): number[] {
  return REGIONS.map((_, i) => valueOf(metric, i, year));
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** 1 for the best state in the metric's own direction. */
function rankOf(metric: Metric, values: number[], index: number): number {
  const mine = values[index];
  return values.filter(value => (metric.lowerIsBetter ? value < mine : value > mine)).length + 1;
}

// ============= COLOR =============

const STOPS = 5;

/** Position on the ramp. The curve gives the crowded low end more contrast. */
function rampAt(metric: Metric, value: number): number {
  const [low, high] = metric.domain;
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share ** 0.72;
}
function rampColor(t: number): string {
  const at = t * (STOPS - 1);
  const stop = Math.min(STOPS - 2, Math.floor(at));
  const mix = Math.round((at - stop) * 100);
  return \`color-mix(in oklab, var(--rt-\${stop + 1}) \${mix}%, var(--rt-\${stop}))\`;
}
/** The middle of the ramp takes dark text in both schemes. */
const inkOn = (t: number) =>
  t > 0.7 ? 'var(--rt-ink-high)' : t > 0.6 ? 'var(--rt-ink-mid)' : 'var(--rt-ink-low)';

const PIN_COLORS = ['var(--rt-pin-a)', 'var(--rt-pin-b)', 'var(--rt-pin-c)'];

// ============= STYLES =============

const PALETTE = {
  '--rt-brand': 'light-dark(#B45309, #FBBF24)',
  '--rt-0': 'light-dark(#FFF1CC, #33291A)',
  '--rt-1': 'light-dark(#FFD36B, #604315)',
  '--rt-2': 'light-dark(#F59E1B, #9A640F)',
  '--rt-3': 'light-dark(#C2560C, #DB9516)',
  '--rt-4': 'light-dark(#7A2A08, #FFDC73)',
  '--rt-ink-low': 'light-dark(#2B1403, #FFF8E8)',
  '--rt-ink-mid': 'light-dark(#2B1403, #2A1A03)',
  '--rt-ink-high': 'light-dark(#FFFFFF, #2A1A03)',
  '--rt-pin-a': 'light-dark(#1D4ED8, #7DB0FF)',
  '--rt-pin-b': 'light-dark(#BE185D, #FF8CC0)',
  '--rt-pin-c': 'light-dark(#0F766E, #4FD8C8)',
  '--rt-up': 'light-dark(#0B6B2B, #6FD58B)',
  '--rt-down': 'light-dark(#B3122D, #FF8C9A)',
} as CSSProperties;

const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto'},
  switcher: {flexBasis: {default: 'auto', [COMPACT]: '100%'}},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1200,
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
  sectionTitle: {fontSize: 15, lineHeight: '24px', fontWeight: 600, margin: 0},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  end: {textAlign: 'end'},

  // ---- map ----
  mapHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-2)',
  },
  map: {
    width: '100%',
    maxWidth: 716,
    marginInline: 'auto',
    marginBlock: 'var(--spacing-3)',
  },
  mapSvg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  tile: {cursor: 'pointer', outline: 'none'},
  hex: {
    transitionProperty: 'fill, transform, opacity',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.22, 0.8, 0.3, 1)',
  },
  cell: {fill: 'var(--color-background-muted)'},
  outline: {fill: 'none', pointerEvents: 'none'},
  focusRing: {
    fill: 'none',
    stroke: {default: 'transparent', ':is(:focus-visible > *)': 'var(--color-accent)'},
    strokeWidth: 0.05,
  },
  tileText: {
    fontFamily: 'var(--font-family-body)',
    fontWeight: 600,
    textAnchor: 'middle',
    pointerEvents: 'none',
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  tileValue: {
    display: {default: 'block', [COMPACT]: 'none'},
    fontWeight: 500,
    opacity: 0.86,
    fontVariantNumeric: 'tabular-nums',
  },
  outText: {fill: 'var(--color-text-secondary)'},

  // ---- legend ----
  legend: {position: 'relative', touchAction: 'pan-y', userSelect: 'none', cursor: 'ew-resize'},
  svg: {display: 'block', width: '100%', overflow: 'visible'},
  axisText: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 11,
    fontVariantNumeric: 'tabular-nums',
    fill: 'var(--color-text-secondary)',
  },
  handle: {
    position: 'absolute',
    bottom: 14,
    width: 28,
    height: 28,
    marginInlineStart: -14,
    cursor: 'ew-resize',
    outline: 'none',
    touchAction: 'none',
  },
  handleKnob: {
    position: 'absolute',
    inset: '3px 9px',
    borderRadius: 5,
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
    outline: {default: 'none', ':is(:focus-visible > *)': FOCUS},
    outlineOffset: 2,
  },
  yearRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-4)',
  },
  yearSlider: {flex: 1, minWidth: 0},
  yearValue: {
    fontSize: 20,
    lineHeight: '28px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: '-0.01em',
  },

  // ---- side panel ----
  side: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  stateName: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  stateLine: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-3)'},
  big: {
    fontSize: 32,
    lineHeight: '40px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto 64px',
    columnGap: 'var(--spacing-3)',
    rowGap: 4,
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '20px',
  },
  pins: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 28,
    marginBlock: 'var(--spacing-2) var(--spacing-3)',
  },
  pinDot: {width: 10, height: 10, borderRadius: 5, flexShrink: 0},
  lineLabel: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 11,
    fontWeight: 600,
    paintOrder: 'stroke',
    stroke: 'var(--color-background-body)',
    strokeWidth: 3,
  },
  rankHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBlockEnd: 'var(--spacing-1)'},
  rank: {
    display: 'grid',
    gridTemplateColumns: '22px 112px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    minHeight: {default: 28, [COMPACT]: 40},
    paddingInline: 8,
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  rankRead: {backgroundColor: 'var(--color-overlay-pressed)'},
  rankOut: {opacity: 0.4},
  rankName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  rankPinned: {fontWeight: 600},
  bar: {display: 'block', height: 10, borderRadius: 2, minWidth: 2},
});

// ============= HOOKS =============

function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (element == null) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

// ============= HEX MAP =============

// Drawn in hex widths: a tile is 1 wide, and rows are 0.866 apart.
const ROW = 0.866;
const RADIUS = 0.5774;
const HEX = Array.from({length: 6}, (_, i) => {
  const angle = (Math.PI / 3) * i + Math.PI / 6;
  return \`\${(Math.cos(angle) * RADIUS * 0.96).toFixed(4)},\${(Math.sin(angle) * RADIUS * 0.96).toFixed(4)}\`;
}).join(' ');
const center = (item: Region) => ({x: item.x + 0.5, y: item.row * ROW + RADIUS});

/** The closest tile in an arrow key's direction. */
function neighbor(from: number, dx: number, dy: number): number {
  const a = center(REGIONS[from]);
  let best = from;
  let bestScore = Infinity;
  REGIONS.forEach((item, i) => {
    const b = center(item);
    const along = (b.x - a.x) * dx + (b.y - a.y) * dy;
    const across = Math.abs((b.x - a.x) * dy) + Math.abs((b.y - a.y) * dx);
    if (along < 0.3) return;
    const score = along + across * 2;
    if (score < bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

function HexMap({
  metric,
  values,
  range,
  pins,
  reading,
  isSized,
  compact,
  onRead,
  onPin,
}: {
  metric: Metric;
  values: number[];
  range: [number, number];
  pins: string[];
  reading: number;
  isSized: boolean;
  compact: boolean;
  onRead: (index: number | null) => void;
  onPin: (code: string) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const onKeyDown = (event: ReactKeyboardEvent, index: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onPin(REGIONS[index].code);
      return;
    }
    const direction = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (direction == null) return;
    event.preventDefault();
    const next = neighbor(index, direction[0], direction[1]);
    ref.current?.querySelector<SVGGElement>(\`[data-tile="\${next}"]\`)?.focus();
  };
  const ring = (index: number, color: string) => {
    const {x, y} = center(REGIONS[index]);
    return (
      <polygon
        key={REGIONS[index].code}
        points={HEX}
        transform={\`translate(\${x} \${y})\`}
        stroke={color}
        strokeWidth={compact ? 0.1 : 0.06}
        strokeLinejoin="round"
        {...stylex.props(s.outline)}
      />
    );
  };

  return (
    <svg
      ref={ref}
      viewBox={\`0 0 11 \${8 * ROW + RADIUS * 2}\`}
      role="group"
      aria-label={\`Map of states, \${metric.title}\`}
      onPointerLeave={() => onRead(null)}
      {...stylex.props(s.mapSvg)}>
      {REGIONS.map((item, index) => {
        const {x, y} = center(item);
        const value = values[index];
        const t = rampAt(metric, value);
        const isOut = value < range[0] || value > range[1];
        const scale = isSized ? Math.max(0.16, Math.sqrt(item.homes / MOST_HOMES)) : 1;
        // Small hexes cannot hold their code, so it moves underneath.
        const fits = scale > (compact ? 0.6 : 0.5);
        const showValue = !isSized && !compact;
        return (
          <g
            key={item.code}
            data-tile={index}
            role="button"
            tabIndex={index === reading ? 0 : -1}
            aria-pressed={pins.includes(item.code)}
            aria-label={\`\${item.name}, \${metric.format(value)}\`}
            transform={\`translate(\${x} \${y})\`}
            onClick={() => onPin(item.code)}
            onPointerEnter={event => event.pointerType === 'mouse' && onRead(index)}
            onFocus={() => onRead(index)}
            onKeyDown={event => onKeyDown(event, index)}
            {...stylex.props(s.tile)}>
            <polygon points={HEX} opacity={isSized ? 0.6 : 0} {...stylex.props(s.cell)} />
            <polygon
              points={HEX}
              style={{fill: rampColor(t), transform: \`scale(\${scale})\`, opacity: isOut ? 0.16 : 1}}
              {...stylex.props(s.hex)}
            />
            <polygon points={HEX} transform="scale(1.06)" {...stylex.props(s.focusRing)} />
            <text
              y={fits ? (showValue ? -0.02 : 0.1) : Math.min(0.44, scale * RADIUS + 0.23)}
              fontSize={fits ? (compact ? 0.33 : 0.27) : compact ? 0.28 : 0.2}
              style={fits && !isOut ? {fill: inkOn(t)} : undefined}
              {...stylex.props(s.tileText, (!fits || isOut) && s.outText)}>
              {item.code}
            </text>
            {showValue && (
              <text
                y={0.24}
                fontSize={0.2}
                style={isOut ? undefined : {fill: inkOn(t)}}
                {...stylex.props(s.tileText, s.tileValue, isOut && s.outText)}>
                {metric.format(value).replace(' days', 'd')}
              </text>
            )}
          </g>
        );
      })}
      {/* Rings draw above every tile, so a neighbor never covers one. */}
      {!pins.includes(REGIONS[reading].code) && ring(reading, 'var(--color-text-primary)')}
      {pins.map((code, i) => ring(INDEX.get(code) ?? 0, PIN_COLORS[i]))}
    </svg>
  );
}

// ============= LEGEND =============

const LEGEND_H = 92;
const RAMP_Y = 62;

function Legend({
  metric,
  values,
  range,
  pins,
  reading,
  onRange,
  onRead,
}: {
  metric: Metric;
  values: number[];
  range: [number, number];
  pins: string[];
  reading: number;
  onRange: (range: [number, number]) => void;
  onRead: (index: number | null) => void;
}) {
  const [ref, width] = useWidth(700);
  const drag = useRef<'low' | 'high' | null>(null);
  const [low, high] = metric.domain;
  const x = (value: number) => ((value - low) / (high - low)) * width;
  const step = (high - low) / 40;

  // Stack dots that would overlap, so each state keeps its own mark.
  const size = Math.min(9, Math.max(6.5, width / 90));
  const dots = useMemo(() => {
    const stackHeights = new Map<number, number>();
    return values
      .map((value, index) => ({value, index}))
      .sort((a, b) => a.value - b.value)
      .map(({value, index}) => {
        const slot = Math.round(x(Math.min(high, Math.max(low, value))) / size);
        const level = stackHeights.get(slot) ?? 0;
        stackHeights.set(slot, level + 1);
        return {index, value, cx: slot * size, cy: RAMP_Y - 6 - size / 2 - level * size};
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, width, metric]);

  const setEnd = (end: 'low' | 'high', value: number) => {
    const next = Math.min(high, Math.max(low, value));
    onRange(end === 'low' ? [Math.min(next, range[1] - step), range[1]] : [range[0], Math.max(next, range[0] + step)]);
  };
  const valueAt = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return low + ((event.clientX - box.left) / box.width) * (high - low);
  };

  const handle = (end: 'low' | 'high') => {
    const value = range[end === 'low' ? 0 : 1];
    return (
      <div
        role="slider"
        tabIndex={0}
        aria-label={end === 'low' ? 'Lowest value shown' : 'Highest value shown'}
        aria-valuemin={low}
        aria-valuemax={high}
        aria-valuenow={Math.round(value * 100) / 100}
        aria-valuetext={metric.format(value)}
        onKeyDown={event => {
          const by = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1}[event.key];
          if (by == null) return;
          event.preventDefault();
          setEnd(end, value + by * step);
        }}
        style={{left: x(value)}}
        {...stylex.props(s.handle)}>
        <span {...stylex.props(s.handleKnob)} />
      </div>
    );
  };

  return (
    <div
      ref={ref}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const value = valueAt(event);
        drag.current = Math.abs(value - range[0]) < Math.abs(value - range[1]) ? 'low' : 'high';
        setEnd(drag.current, value);
      }}
      onPointerMove={event => {
        if (drag.current != null) setEnd(drag.current, valueAt(event));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onPointerLeave={() => onRead(null)}
      {...stylex.props(s.legend)}>
      <svg
        height={LEGEND_H}
        viewBox={\`0 0 \${width} \${LEGEND_H}\`}
        aria-hidden="true"
        {...stylex.props(s.svg)}>
        <defs>
          <linearGradient id="rt-ramp">
            {Array.from({length: 13}, (_, i) => (
              <stop
                key={i}
                offset={\`\${(i / 12) * 100}%\`}
                style={{stopColor: rampColor(rampAt(metric, low + ((high - low) * i) / 12))}}
              />
            ))}
          </linearGradient>
        </defs>
        <rect y={RAMP_Y - 1} width={width} height={10} rx={3} fill="url(#rt-ramp)" opacity={0.25} />
        <svg x={x(range[0])} y={RAMP_Y - 1} width={Math.max(0, x(range[1]) - x(range[0]))} height={10}>
          <rect x={-x(range[0])} width={width} height={10} fill="url(#rt-ramp)" />
        </svg>
        {dots.map(dot => {
          const pin = pins.indexOf(REGIONS[dot.index].code);
          const isRead = dot.index === reading;
          const isOut = dot.value < range[0] || dot.value > range[1];
          return (
            <circle
              key={dot.index}
              cx={dot.cx}
              cy={dot.cy}
              r={size / 2 - 0.6}
              onPointerEnter={event => event.pointerType === 'mouse' && onRead(dot.index)}
              style={{fill: isRead ? 'var(--color-text-primary)' : pin >= 0 ? PIN_COLORS[pin] : 'var(--rt-brand)'}}
              opacity={isOut ? 0.2 : isRead || pin >= 0 ? 1 : 0.55}
            />
          );
        })}
        {[0, 0.25, 0.5, 0.75, 1].map(share => (
          <text
            key={share}
            x={share * width}
            y={LEGEND_H - 2}
            textAnchor={share === 0 ? 'start' : share === 1 ? 'end' : 'middle'}
            {...stylex.props(s.axisText)}>
            {metric.format(low + (high - low) * share)}
          </text>
        ))}
      </svg>
      {handle('low')}
      {handle('high')}
    </div>
  );
}

// ============= TREND =============

const TREND_H = 132;

function Trend({
  metric,
  year,
  pins,
  reading,
}: {
  metric: Metric;
  year: number;
  pins: string[];
  reading: number;
}) {
  const [ref, width] = useWidth(320);
  const right = width - 28;
  const lines = [
    ...pins.map((code, i) => ({
      code,
      color: PIN_COLORS[i],
      dash: undefined as string | undefined,
      values: YEARS.map(at => valueOf(metric, INDEX.get(code) ?? 0, at)),
    })),
    ...(pins.includes(REGIONS[reading].code)
      ? []
      : [
          {
            code: REGIONS[reading].code,
            color: 'var(--color-text-primary)',
            dash: '3 3',
            values: YEARS.map(at => valueOf(metric, reading, at)),
          },
        ]),
  ];
  const middle = YEARS.map(at => median(valuesFor(metric, at)));
  const all = [...lines.flatMap(line => line.values), ...middle];
  const low = metric.domain[0] === 0 ? 0 : Math.min(...all) * 0.96;
  const high = Math.max(...all) * 1.04;
  const x = (i: number) => (i / (YEARS.length - 1)) * right;
  const y = (value: number) => TREND_H - 20 - ((value - low) / (high - low)) * (TREND_H - 30);
  const path = (values: number[]) =>
    values.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i).toFixed(1)},\${y(value).toFixed(1)}\`).join('');

  // Nudge end labels apart so close lines stay readable.
  let lastY = -Infinity;
  const labels = [...lines, {code: 'Mid', color: 'var(--color-text-secondary)', values: middle}]
    .map(line => ({...line, y: y(line.values[YEARS.length - 1])}))
    .sort((a, b) => a.y - b.y)
    .map(line => {
      lastY = Math.max(line.y, lastY + 13);
      return {...line, y: lastY};
    });
  const spill = Math.max(0, lastY - (TREND_H - 20));

  return (
    <div ref={ref}>
      <svg
        height={TREND_H}
        viewBox={\`0 0 \${width} \${TREND_H}\`}
        role="img"
        aria-label={\`\${metric.title}, \${FIRST_YEAR} to \${LAST_YEAR}\`}
        {...stylex.props(s.svg)}>
        <line
          x1={x(year - FIRST_YEAR)}
          x2={x(year - FIRST_YEAR)}
          y1={4}
          y2={TREND_H - 18}
          stroke="var(--color-border-emphasized)"
        />
        <path d={path(middle)} fill="none" stroke="var(--color-text-disabled)" strokeWidth={1.5} />
        {lines.map(line => (
          <g key={line.code}>
            <path
              d={path(line.values)}
              fill="none"
              stroke={line.color}
              strokeWidth={2}
              strokeDasharray={line.dash}
              strokeLinejoin="round"
            />
            <circle
              cx={x(year - FIRST_YEAR)}
              cy={y(line.values[year - FIRST_YEAR])}
              r={3.5}
              fill={line.color}
            />
          </g>
        ))}
        {labels.map(line => (
          <text key={line.code} x={right + 6} y={line.y + 4 - spill} fill={line.color} {...stylex.props(s.lineLabel)}>
            {line.code}
          </text>
        ))}
        <text x={0} y={TREND_H - 2} {...stylex.props(s.axisText)}>
          {FIRST_YEAR}
        </text>
        <text x={right} y={TREND_H - 2} textAnchor="end" {...stylex.props(s.axisText)}>
          {LAST_YEAR}
        </text>
      </svg>
    </div>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--rt-brand)" />
      <g fill="var(--color-background-card)">
        <path d="M10 6.6l3.6 2.1v4.2L10 15l-3.6-2.1V8.7z" />
        <path d="M18 6.6l3.6 2.1v4.2L18 15l-3.6-2.1V8.7z" opacity="0.55" />
        <path d="M14 13.6l3.6 2.1v4.2L14 22l-3.6-2.1v-4.2z" opacity="0.8" />
      </g>
    </svg>
  );
}

export default function RegionTileCartogram() {
  const stacked = useMediaQuery('(max-width: 1079px)');
  const compact = useMediaQuery('(max-width: 640px)');
  const [metricId, setMetricId] = useState<MetricId>('solar');
  const [year, setYear] = useState(LAST_YEAR);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSized, setIsSized] = useState(false);
  const [pins, setPins] = useState(['CA', 'TX']);
  const [hovered, setHovered] = useState<number | null>(null);
  const [isReversed, setIsReversed] = useState(false);
  const [ranges, setRanges] = useState<Partial<Record<MetricId, [number, number]>>>({});

  const metric = METRIC_BY_ID[metricId];
  const values = useMemo(() => valuesFor(metric, year), [metric, year]);
  const range = ranges[metricId] ?? metric.domain;
  const isNarrowed = range[0] > metric.domain[0] || range[1] < metric.domain[1];
  const reading = hovered ?? INDEX.get(pins[pins.length - 1]) ?? 0;
  const state = REGIONS[reading];
  const inRange = values.filter(value => value >= range[0] && value <= range[1]).length;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setYear(current => (current >= LAST_YEAR ? current : current + 1));
    }, 800);
    return () => clearInterval(timer);
  }, [isPlaying]);
  useEffect(() => {
    if (year === LAST_YEAR) setIsPlaying(false);
  }, [year]);

  const play = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (year === LAST_YEAR) setYear(FIRST_YEAR);
    setIsPlaying(true);
  };
  const pin = (code: string) => {
    setPins(current =>
      current.includes(code) ? current.filter(item => item !== code) : [...current, code].slice(-3),
    );
  };

  const change = values[reading] - valueOf(metric, reading, FIRST_YEAR);
  const isGood = change < 0 === metric.lowerIsBetter;
  const ranked = REGIONS.map((_, i) => i).sort((a, b) =>
    metric.lowerIsBetter ? values[a] - values[b] : values[b] - values[a],
  );
  if (isReversed) ranked.reverse();
  const highest = Math.max(...values);

  const side = (
    <div {...stylex.props(s.side)}>
      <div aria-live="polite">
        <h2 {...stylex.props(s.stateName)}>{state.name}</h2>
        <div {...stylex.props(s.stateLine)}>
          <span {...stylex.props(s.big)}>{metric.format(values[reading])}</span>
          {year > FIRST_YEAR && (
            <span style={{color: isGood ? 'var(--rt-up)' : 'var(--rt-down)'}} {...stylex.props(s.note, s.num)}>
              {change > 0 ? '+' : '−'}
              {metric.format(Math.abs(change))} since {FIRST_YEAR}
            </span>
          )}
        </div>
        <div {...stylex.props(s.facts)}>
          {METRICS.map(item => {
            const all = item.id === metricId ? values : valuesFor(item, year);
            return [
              <span key={\`\${item.id}-label\`} style={{color: 'var(--color-text-secondary)'}}>
                {item.label}
              </span>,
              <span key={\`\${item.id}-value\`} {...stylex.props(s.num, s.end)}>
                {item.format(all[reading])}
              </span>,
              <span
                key={\`\${item.id}-rank\`}
                style={{color: 'var(--color-text-secondary)'}}
                {...stylex.props(s.num, s.end)}>
                {rankOf(item, all, reading)} of {REGIONS.length}
              </span>,
            ];
          })}
        </div>
      </div>

      <div>
        <h2 {...stylex.props(s.sectionTitle)}>Since {FIRST_YEAR}</h2>
        <div {...stylex.props(s.pins)}>
          {pins.map((code, i) => (
            <Token
              key={code}
              label={REGIONS[INDEX.get(code) ?? 0].name}
              icon={<span style={{backgroundColor: PIN_COLORS[i]}} {...stylex.props(s.pinDot)} />}
              onRemove={() => pin(code)}
            />
          ))}
          {pins.length < 3 && (
            <span {...stylex.props(s.note)}>
              {pins.length === 0 ? 'Pick up to three states to compare' : 'Pick another to compare'}
            </span>
          )}
        </div>
        <Trend metric={metric} year={year} pins={pins} reading={reading} />
      </div>

      <div>
        <div {...stylex.props(s.rankHead)}>
          <h2 {...stylex.props(s.sectionTitle)}>
            {isNarrowed ? \`\${inRange} states in range\` : 'All states'}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            label={isReversed ? 'Last first' : 'Best first'}
            icon={<Icon icon={ArrowDownUpIcon} size="sm" />}
            onClick={() => setIsReversed(value => !value)}
          />
        </div>
        {ranked.map(index => {
          const item = REGIONS[index];
          const value = values[index];
          const pinIndex = pins.indexOf(item.code);
          return (
            <button
              key={item.code}
              type="button"
              aria-pressed={pinIndex >= 0}
              onClick={() => pin(item.code)}
              onPointerEnter={event => event.pointerType === 'mouse' && setHovered(index)}
              onPointerLeave={() => setHovered(null)}
              {...stylex.props(
                s.rank,
                index === reading && s.rankRead,
                (value < range[0] || value > range[1]) && s.rankOut,
              )}>
              <span style={{color: 'var(--color-text-secondary)'}} {...stylex.props(s.num)}>
                {rankOf(metric, values, index)}
              </span>
              <span {...stylex.props(s.rankName, pinIndex >= 0 && s.rankPinned)}>{item.name}</span>
              <span
                style={{
                  width: \`\${(value / highest) * 100}%\`,
                  backgroundColor: pinIndex >= 0 ? PIN_COLORS[pinIndex] : rampColor(rampAt(metric, value)),
                }}
                {...stylex.props(s.bar)}
              />
              <span {...stylex.props(s.num, s.end)} style={{minWidth: 44}}>
                {metric.format(value)}
              </span>
            </button>
          );
        })}
      </div>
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
              <Heading level={1} xstyle={s.title} style={{fontSize: 16, lineHeight: '24px'}}>
                Rooftop solar by state
              </Heading>
              <div {...stylex.props(s.switcher)}>
                <SegmentedControl
                  label="Metric"
                  size="sm"
                  layout={compact ? 'fill' : 'hug'}
                  value={metricId}
                  onChange={value => setMetricId(value as MetricId)}>
                  {METRICS.map(item => (
                    <SegmentedControlItem
                      key={item.id}
                      value={item.id}
                      label={compact && item.id === 'solar' ? 'Homes' : item.label}
                    />
                  ))}
                </SegmentedControl>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label={metric.title} {...stylex.props(s.panel)}>
                <div {...stylex.props(s.mapHead)}>
                  <h2 {...stylex.props(s.sectionTitle)}>{metric.title}</h2>
                  <Switch label="Size by homes" size="sm" value={isSized} onChange={setIsSized} />
                </div>
                <div {...stylex.props(s.map)}>
                  <HexMap
                    metric={metric}
                    values={values}
                    range={range}
                    pins={pins}
                    reading={reading}
                    isSized={isSized}
                    compact={compact}
                    onRead={setHovered}
                    onPin={pin}
                  />
                </div>
                <div {...stylex.props(s.mapHead)}>
                  <span {...stylex.props(s.note)}>
                    {isNarrowed
                      ? \`Showing \${metric.format(range[0])} to \${metric.format(range[1])}\`
                      : 'Drag either end to show part of the range'}
                  </span>
                  {isNarrowed && (
                    <Button
                      variant="ghost"
                      size="sm"
                      label="Show all"
                      onClick={() => setRanges(current => ({...current, [metricId]: undefined}))}
                    />
                  )}
                </div>
                <Legend
                  metric={metric}
                  values={values}
                  range={range}
                  pins={pins}
                  reading={reading}
                  onRange={next => setRanges(current => ({...current, [metricId]: next}))}
                  onRead={setHovered}
                />
                <div {...stylex.props(s.yearRow)}>
                  <IconButton
                    variant="primary"
                    size="sm"
                    label={isPlaying ? 'Pause' : 'Play the years'}
                    icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                    onClick={play}
                  />
                  <div {...stylex.props(s.yearSlider)}>
                    <Slider
                      label="Year"
                      isLabelHidden
                      min={FIRST_YEAR}
                      max={LAST_YEAR}
                      step={1}
                      value={year}
                      valueDisplay="none"
                      onChange={(value: number) => {
                        setIsPlaying(false);
                        setYear(value);
                      }}
                    />
                  </div>
                  <span {...stylex.props(s.yearValue)}>{year}</span>
                </div>
              </section>
              {stacked && <section {...stylex.props(s.panel)}>{side}</section>}
              <p {...stylex.props(s.note)}>Sample figures, for illustration only.</p>
            </div>
          </LayoutContent>
        }
        end={
          stacked ? undefined : (
            <LayoutPanel width={360} padding={5} hasDivider label="State details">
              {side}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};