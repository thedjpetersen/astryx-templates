var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Metric Brush Explorer — six months of bike-share trips where every chart is
 * also a filter. Brush one and all the others answer.
 *
 * Frame: LayoutHeader (mark, title, trip count, clear) | LayoutContent: four
 * numbers, the filter row, the season chart with its zoomed trip view, then
 * start time, trip length, day, and rider charts.
 *
 * Each chart counts the trips that pass every filter except its own, so a
 * brush never hides the bars you could move it to. The faint bars behind are
 * all trips, scaled to the same height.
 *
 * Interaction: drag on a chart to brush, drag the brush to move it, drag an
 * end to resize it. Both ends are keyboard sliders. Day and rider rows toggle.
 *
 * Responsive contract:
 * - >=1000px: three charts in a row under the season panel.
 * - 641-999px: two columns, the day and rider panel spans both.
 * - <=640px: one column, numbers two-up, brush ends keep a 28px grab area.
 *   Nothing pans sideways.
 *
 * Container policy: one bordered panel per linked chart group.
 *
 * Fixture policy: trips come from a seeded generator at module load, so the
 * data and pixels never change. No clocks, no Math.random.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Token} from '@astryxdesign/core/Token';

// ============= FIXTURES =============

interface Trip {
  day: number;
  /** Minutes after midnight. */
  start: number;
  minutes: number;
  km: number;
  isMember: boolean;
  isElectric: boolean;
}

const DAYS = 182;
const MONTHS: [string, number][] = [
  ['Apr', 30],
  ['May', 31],
  ['Jun', 30],
  ['Jul', 31],
  ['Aug', 31],
  ['Sep', 30],
  ['Oct', 31],
];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Day 0 is Monday, April 6. */
function dateOf(day: number): {month: string; date: number; weekday: number} {
  let date = day + 6;
  for (const [month, length] of MONTHS) {
    if (date <= length) return {month, date, weekday: day % 7};
    date -= length;
  }
  return {month: 'Oct', date, weekday: day % 7};
}
const dayText = (day: number) => \`\${dateOf(day).month} \${dateOf(day).date}\`;

const STORM: [number, number] = [98, 105];

const TRIPS: Trip[] = (() => {
  let state = 20260406;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const normal = () => random() + random() + random() + random() - 2;
  const trips: Trip[] = [];
  for (let day = 0; day < DAYS; day++) {
    const isWeekend = day % 7 >= 5;
    const season = 0.55 + 0.6 * Math.exp(-(((day - 100) / 52) ** 2));
    const isStorm = day >= STORM[0] && day <= STORM[1];
    const weather = isStorm ? 0.16 : random() < 0.16 ? 0.45 : 1;
    const count = Math.round((isWeekend ? 17 : 15) * season * weather * (0.8 + random() * 0.4));
    for (let i = 0; i < count; i++) {
      const isMember = random() < (isWeekend ? 0.42 : 0.76);
      const isCommute = isMember && !isWeekend && random() < 0.72;
      const hour = isCommute
        ? random() < 0.48
          ? 8 + normal() * 0.8
          : 17.4 + normal() * 1.1
        : 14.2 + normal() * 4.2;
      const minutes = isMember ? 11 * Math.exp(normal() * 0.42) : 25 * Math.exp(normal() * 0.5);
      const isElectric = random() < (isMember ? 0.52 : 0.31);
      const rounded = Math.min(64, Math.max(3, minutes * (isWeekend ? 1.15 : 1)));
      trips.push({
        day,
        start: Math.min(23.9, Math.max(5, hour)) * 60,
        minutes: rounded,
        km: (rounded / 60) * (isElectric ? 17 : 12.5),
        isMember,
        isElectric,
      });
    }
  }
  return trips;
})();

// ============= MODEL =============

const HOUR_FROM = 5;
const HOUR_BINS = 19;
const LENGTH_STEP = 4;
const LENGTH_BINS = 17;

const hourBin = (trip: Trip) => Math.floor(trip.start / 60) - HOUR_FROM;
const lengthBin = (trip: Trip) => Math.min(LENGTH_BINS - 1, Math.floor(trip.minutes / LENGTH_STEP));

/** Inclusive bins. null means the chart is not filtering. */
type Range = [number, number] | null;

interface Filters {
  days: Range;
  hours: Range;
  lengths: Range;
  weekdays: number[];
  riders: ('member' | 'casual')[];
}
type Dimension = keyof Filters;

const NO_FILTERS: Filters = {days: null, hours: null, lengths: null, weekdays: [], riders: []};

const within = (value: number, range: Range) =>
  range == null || (value >= range[0] && value <= range[1]);

const TESTS: Record<Dimension, (trip: Trip, filters: Filters) => boolean> = {
  days: (trip, filters) => within(trip.day, filters.days),
  hours: (trip, filters) => within(hourBin(trip), filters.hours),
  lengths: (trip, filters) => within(lengthBin(trip), filters.lengths),
  weekdays: (trip, filters) =>
    filters.weekdays.length === 0 || filters.weekdays.includes(trip.day % 7),
  riders: (trip, filters) =>
    filters.riders.length === 0 || filters.riders.includes(trip.isMember ? 'member' : 'casual'),
};
const DIMENSIONS = Object.keys(TESTS) as Dimension[];

function passing(filters: Filters, except?: Dimension): Trip[] {
  const tests = DIMENSIONS.filter(name => name !== except).map(name => TESTS[name]);
  return TRIPS.filter(trip => tests.every(test => test(trip, filters)));
}

/** Trips per bin, members first. */
type Stack = [number, number];
function stacks(trips: Trip[], bins: number, binOf: (trip: Trip) => number): Stack[] {
  const result: Stack[] = Array.from({length: bins}, () => [0, 0]);
  for (const trip of trips) result[binOf(trip)][trip.isMember ? 0 : 1]++;
  return result;
}
const height = (stack: Stack) => stack[0] + stack[1];

const ALL = {
  days: stacks(TRIPS, DAYS, trip => trip.day),
  hours: stacks(TRIPS, HOUR_BINS, hourBin),
  lengths: stacks(TRIPS, LENGTH_BINS, lengthBin),
};

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function summarize(trips: Trip[]) {
  return {
    count: trips.length,
    median: median(trips.map(trip => trip.minutes)),
    km: trips.length === 0 ? 0 : trips.reduce((a, trip) => a + trip.km, 0) / trips.length,
    electric:
      trips.length === 0 ? 0 : (trips.filter(trip => trip.isElectric).length / trips.length) * 100,
  };
}
const OVERALL = summarize(TRIPS);

const whole = (n: number) => String(Math.round(n)).replace(/(\\d)(\\d{3})$/, '$1,$2');
const clock = (minutes: number) =>
  \`\${Math.floor(minutes / 60)}:\${String(Math.floor(minutes % 60)).padStart(2, '0')}\`;

const QUESTIONS: {label: string; filters: Filters}[] = [
  {
    label: 'Weekday commutes',
    filters: {...NO_FILTERS, hours: [2, 4], weekdays: [0, 1, 2, 3, 4]},
  },
  {
    label: 'Long weekend rides',
    filters: {...NO_FILTERS, lengths: [6, LENGTH_BINS - 1], weekdays: [5, 6]},
  },
  {label: 'The July storm', filters: {...NO_FILTERS, days: [STORM[0] - 10, STORM[1] + 10]}},
];

// ============= STYLES =============

const PALETTE = {
  '--mb-brand': 'light-dark(#0B74A6, #4DBDF0)',
  '--mb-brand-soft': 'light-dark(rgba(11, 116, 166, 0.1), rgba(77, 189, 240, 0.14))',
  '--mb-casual': 'light-dark(#E0762B, #FFAB66)',
  '--mb-ghost': 'light-dark(rgba(24, 58, 84, 0.1), rgba(226, 234, 242, 0.1))',
  '--mb-off': 'light-dark(#C3CDD6, #4E555E)',
  '--mb-dust': 'light-dark(rgba(24, 58, 84, 0.13), rgba(226, 234, 242, 0.13))',
} as CSSProperties;

const COMPACT = '@media (max-width: 640px)';
const MEDIUM = '@media (min-width: 641px) and (max-width: 999px)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 28},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1320,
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
  panelHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-3)',
  },
  sectionTitle: {fontSize: 15, lineHeight: '24px', fontWeight: 600, margin: 0},

  // ---- numbers and filters ----
  metrics: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [COMPACT]: 'repeat(2, minmax(0, 1fr))'},
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-3)',
  },
  metricLabel: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  metricLine: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 'var(--spacing-2)'},
  metricValue: {
    fontSize: {default: 28, [COMPACT]: 24},
    lineHeight: '36px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 32,
  },

  questions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 'var(--spacing-2)',
    marginInlineStart: {default: 'auto', [COMPACT]: 0},
  },

  // ---- brush ----
  brush: {
    position: 'relative',
    touchAction: 'pan-y',
    userSelect: 'none',
    cursor: 'crosshair',
  },
  svg: {display: 'block', width: '100%', overflow: 'visible'},
  window: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'var(--mb-brand-soft)',
    cursor: 'grab',
  },
  // Above the window tint, but clicks go through to it.
  bars: {position: 'relative', pointerEvents: 'none'},
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 28,
    marginInlineStart: -14,
    cursor: 'ew-resize',
    outline: 'none',
    touchAction: 'none',
  },
  edgeLine: {
    position: 'absolute',
    insetInlineStart: 13,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'var(--mb-brand)',
  },
  edgeGrip: {
    position: 'absolute',
    insetInlineStart: 9,
    top: 'calc(50% - 12px)',
    width: 10,
    height: 24,
    borderRadius: 5,
    backgroundColor: 'var(--mb-brand)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
    outline: {default: 'none', ':is(:focus-visible > *)': FOCUS},
    outlineOffset: 2,
  },
  axis: {
    position: 'relative',
    height: 20,
    marginBlockStart: 4,
    fontSize: 11,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  tick: {position: 'absolute', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  tickFirst: {transform: 'none'},
  tickLast: {transform: 'translateX(-100%)'},

  // ---- zoomed trips ----
  legend: {display: 'flex', gap: 'var(--spacing-4)', marginInlineStart: 'auto', fontSize: 12, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  dot: {width: 9, height: 9, borderRadius: 5},
  zoomHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 'var(--spacing-3)',
    marginBlock: 'var(--spacing-1) var(--spacing-2)',
  },
  // On phones this takes its own line, so reading a dot never reflows the page.
  zoomNote: {flexBasis: {default: 'auto', [COMPACT]: '100%'}},
  zoomTitle: {fontSize: 13, lineHeight: '20px', fontWeight: 600},
  axisText: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 11,
    fontVariantNumeric: 'tabular-nums',
    fill: 'var(--color-text-secondary)',
    paintOrder: 'stroke',
    stroke: 'var(--color-background-card)',
    strokeWidth: 4,
    strokeLinejoin: 'round',
  },
  empty: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--spacing-3)',
  },

  // ---- lower charts ----
  lower: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(3, minmax(0, 1fr))',
      [MEDIUM]: 'repeat(2, minmax(0, 1fr))',
      [COMPACT]: 'minmax(0, 1fr)',
    },
    gap: 'var(--spacing-4)',
  },
  lowerWide: {gridColumn: {default: 'auto', [MEDIUM]: '1 / -1'}},
  range: {marginInlineStart: 'auto', fontSize: 13, color: 'var(--color-text-secondary)'},
  row: {
    display: 'grid',
    gridTemplateColumns: '60px minmax(0, 1fr) 44px',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    paddingInline: 8,
    paddingBlock: 0,
    minHeight: {default: 21, [COMPACT]: 36},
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
  rowOff: {color: 'var(--color-text-secondary)'},
  bar: {
    position: 'relative',
    display: 'flex',
    height: 12,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-muted)',
  },
  end: {textAlign: 'end'},
  gap: {height: 'var(--spacing-3)'},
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

// ============= BRUSH CHART =============

type Drag =
  | {mode: 'low'}
  | {mode: 'high'}
  | {mode: 'move'; from: number; range: [number, number]}
  | {mode: 'new'; from: number};

interface Tick {
  at: number;
  label: string;
}

/** A histogram with two handles. A full-width range filters nothing. */
function BrushChart({
  label,
  bins,
  all,
  range,
  plotHeight,
  minSpan = 1,
  ticks,
  describe,
  onChange,
}: {
  label: string;
  bins: Stack[];
  all: Stack[];
  range: Range;
  plotHeight: number;
  minSpan?: number;
  ticks: Tick[];
  describe: (bin: number) => string;
  onChange: (range: Range) => void;
}) {
  const [ref, width] = useWidth(400);
  const drag = useRef<Drag | null>(null);
  const last = bins.length - 1;
  const [low, high] = range ?? [0, last];
  const step = width / bins.length;
  const top = Math.max(1, ...bins.map(height));
  const allTop = Math.max(...all.map(height));
  const gap = step > 9 ? 2 : step > 4 ? 1 : 0.4;

  const commit = (from: number, to: number) => {
    const a = Math.max(0, Math.min(from, to));
    const b = Math.min(last, Math.max(from, to));
    onChange(a === 0 && b === last ? null : [a, b]);
  };
  const binAt = (event: ReactPointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (box == null) return 0;
    return ((event.clientX - box.left) / box.width) * bins.length;
  };
  const clampBin = (position: number) => Math.min(last, Math.max(0, Math.floor(position)));

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const position = binAt(event);
    const reach = 14 / step;
    const toLow = Math.abs(position - low);
    const toHigh = Math.abs(position - (high + 1));
    event.currentTarget.setPointerCapture(event.pointerId);
    if (Math.min(toLow, toHigh) <= reach) {
      drag.current = {mode: toLow <= toHigh ? 'low' : 'high'};
    } else if (range != null && position > low && position < high + 1) {
      drag.current = {mode: 'move', from: position, range};
    } else {
      drag.current = {mode: 'new', from: clampBin(position)};
    }
  };
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (current == null) return;
    const position = binAt(event);
    if (current.mode === 'low') {
      commit(Math.min(high - minSpan + 1, Math.max(0, Math.round(position))), high);
    } else if (current.mode === 'high') {
      commit(low, Math.max(low + minSpan - 1, Math.min(last, Math.round(position) - 1)));
    } else if (current.mode === 'move') {
      const [a, b] = current.range;
      const shift = Math.min(last - b, Math.max(-a, Math.round(position - current.from)));
      commit(a + shift, b + shift);
    } else {
      const to = clampBin(position);
      if (Math.abs(to - current.from) + 1 >= minSpan) commit(current.from, to);
    }
  };

  const edge = (end: 'low' | 'high') => {
    const value = end === 'low' ? low : high;
    const move = (by: number) =>
      end === 'low'
        ? commit(Math.min(high - minSpan + 1, Math.max(0, low + by)), high)
        : commit(low, Math.max(low + minSpan - 1, Math.min(last, high + by)));
    return (
      <div
        role="slider"
        tabIndex={0}
        aria-label={\`\${label}, \${end === 'low' ? 'from' : 'to'}\`}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={value}
        aria-valuetext={describe(value)}
        onKeyDown={event => {
          const by = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -7, PageUp: 7}[
            event.key
          ];
          if (event.key === 'Escape') onChange(null);
          if (by == null) return;
          event.preventDefault();
          move(by);
        }}
        style={{left: (end === 'low' ? low : high + 1) * step}}
        {...stylex.props(s.edge)}>
        <span {...stylex.props(s.edgeLine)} />
        <span {...stylex.props(s.edgeGrip)} />
      </div>
    );
  };

  return (
    <div>
      <div
        ref={ref}
        role="group"
        aria-label={label}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        style={{height: plotHeight}}
        {...stylex.props(s.brush)}>
        {range != null && (
          <div
            style={{left: low * step, width: (high - low + 1) * step}}
            {...stylex.props(s.window)}
          />
        )}
        <svg
          height={plotHeight}
          viewBox={\`0 0 \${width} \${plotHeight}\`}
          aria-hidden="true"
          {...stylex.props(s.svg, s.bars)}>
          {all.map((stack, i) => {
            const h = (height(stack) / allTop) * (plotHeight - 4);
            return (
              <rect
                key={i}
                x={i * step + gap / 2}
                y={plotHeight - h}
                width={step - gap}
                height={h}
                fill="var(--mb-ghost)"
              />
            );
          })}
          {bins.map(([member, casual], i) => {
            const scale = (plotHeight - 4) / top;
            const isIn = i >= low && i <= high;
            return (
              <g key={i}>
                <rect
                  x={i * step + gap / 2}
                  y={plotHeight - member * scale}
                  width={step - gap}
                  height={member * scale}
                  fill={isIn ? 'var(--mb-brand)' : 'var(--mb-off)'}
                />
                <rect
                  x={i * step + gap / 2}
                  y={plotHeight - (member + casual) * scale}
                  width={step - gap}
                  height={casual * scale}
                  fill={isIn ? 'var(--mb-casual)' : 'var(--mb-off)'}
                />
              </g>
            );
          })}
          <line x1={0} x2={width} y1={plotHeight} y2={plotHeight} stroke="var(--color-border-emphasized)" />
        </svg>
        {edge('low')}
        {edge('high')}
      </div>
      <div aria-hidden="true" {...stylex.props(s.axis)}>
        {ticks.map(tick => (
          <span
            key={tick.label}
            style={{left: \`\${(tick.at / bins.length) * 100}%\`}}
            {...stylex.props(
              s.tick,
              tick.at === 0 && s.tickFirst,
              tick.at === bins.length && s.tickLast,
            )}>
            {tick.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ============= ZOOMED TRIPS =============

const ZOOM_TOP = 66;

function zoomTicks(low: number, high: number, width: number): Tick[] {
  const span = high - low + 1;
  // The shortest step whose labels still have room: days, then Mondays, then months.
  const room = (days: number) => (width / span) * days >= 56;
  const every = [1, 2, 7, 14].find(room);
  const ticks: Tick[] = [];
  for (let day = low; day <= high; day++) {
    const isTick =
      every == null
        ? dateOf(day).date === 1
        : every < 7
          ? (day - low) % every === 0
          : day % every === 0;
    if (isTick) ticks.push({at: day - low, label: every == null ? dateOf(day).month : dayText(day)});
  }
  return ticks;
}

function ZoomedTrips({
  low,
  high,
  shown,
  hidden,
  onClear,
}: {
  low: number;
  high: number;
  shown: Trip[];
  hidden: Trip[];
  onClear: () => void;
}) {
  const compact = useMediaQuery('(max-width: 640px)');
  const [ref, width] = useWidth(1200);
  const [near, setNear] = useState<Trip | null>(null);
  const plotHeight = compact ? 200 : 236;
  const span = high - low + 1;
  const x = (trip: Trip) => ((trip.day - low + trip.start / 1440) / span) * width;
  const y = (minutes: number) => plotHeight - (minutes / ZOOM_TOP) * plotHeight;
  const size = Math.min(9, Math.max(compact ? 3.4 : 4.2, 34 / Math.sqrt(span)));
  // One path per color: round caps turn zero-length lines into dots.
  const dots = (trips: Trip[]) =>
    trips.map(trip => \`M\${x(trip).toFixed(1)} \${y(trip.minutes).toFixed(1)}h0\`).join('');
  const active = near != null && shown.includes(near) ? near : null;

  const findNear = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    let best: Trip | null = null;
    let bestDistance = 24 ** 2;
    for (const trip of shown) {
      const distance = (x(trip) - px) ** 2 + (y(trip.minutes) - py) ** 2;
      if (distance < bestDistance) {
        best = trip;
        bestDistance = distance;
      }
    }
    setNear(best);
  };

  return (
    <div>
      <div {...stylex.props(s.zoomHead)}>
        <span {...stylex.props(s.zoomTitle, s.num)}>
          {active == null
            ? \`\${dayText(low)} to \${dayText(high)}\`
            : \`\${WEEKDAYS[active.day % 7]} \${dayText(active.day)}, \${clock(active.start)}\`}
        </span>
        <span {...stylex.props(s.note, s.num, s.zoomNote)}>
          {active == null
            ? 'Each dot is a trip, by length'
            : \`\${Math.round(active.minutes)} min, \${active.km.toFixed(1)} km, \${active.isMember ? 'member' : 'casual'}, \${active.isElectric ? 'electric' : 'pedal'} bike\`}
        </span>
      </div>
      <div
        ref={ref}
        onPointerMove={findNear}
        onPointerDown={findNear}
        onPointerLeave={() => setNear(null)}
        style={{position: 'relative', height: plotHeight}}>
        <svg
          height={plotHeight}
          viewBox={\`0 0 \${width} \${plotHeight}\`}
          role="img"
          aria-label={\`\${shown.length} trips from \${dayText(low)} to \${dayText(high)}, by day and length\`}
          {...stylex.props(s.svg)}>
          {span <= 60 &&
            Array.from({length: span}, (_, i) => low + i)
              .filter(day => day % 7 >= 5)
              .map(day => (
                <rect
                  key={day}
                  x={((day - low) / span) * width}
                  y={0}
                  width={width / span}
                  height={plotHeight}
                  fill="var(--color-background-muted)"
                />
              ))}
          {[20, 40, 60].map(minutes => (
            <line
              key={minutes}
              x1={0}
              x2={width}
              y1={y(minutes)}
              y2={y(minutes)}
              stroke="var(--color-border)"
            />
          ))}
          <g fill="none" strokeLinecap="round">
            <path d={dots(hidden)} stroke="var(--mb-dust)" strokeWidth={size} />
            <path d={dots(shown.filter(trip => trip.isMember))} stroke="var(--mb-brand)" strokeWidth={size} />
            <path d={dots(shown.filter(trip => !trip.isMember))} stroke="var(--mb-casual)" strokeWidth={size} />
          </g>
          <line x1={0} x2={width} y1={plotHeight} y2={plotHeight} stroke="var(--color-border-emphasized)" />
          {[20, 40, 60].map(minutes => (
            <text key={minutes} x={0} y={y(minutes) - 4} {...stylex.props(s.axisText)}>
              {minutes} min
            </text>
          ))}
          {active != null && (
            <circle
              cx={x(active)}
              cy={y(active.minutes)}
              r={size / 2 + 4}
              fill="none"
              stroke="var(--color-text-primary)"
              strokeWidth={2}
            />
          )}
        </svg>
        {shown.length === 0 && (
          <div {...stylex.props(s.empty)}>
            <span>No trips match all of these filters.</span>
            <Button variant="secondary" size="sm" label="Clear filters" onClick={onClear} />
          </div>
        )}
      </div>
      <div aria-hidden="true" {...stylex.props(s.axis)}>
        {zoomTicks(low, high, width).map(tick => (
          <span
            key={tick.label}
            style={{left: \`\${(tick.at / span) * 100}%\`}}
            {...stylex.props(
              s.tick,
              tick.at === 0 && s.tickFirst,
              tick.at / span > 0.97 && s.tickLast,
            )}>
            {tick.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--mb-brand)" />
      <g fill="none" stroke="var(--color-background-card)" strokeWidth="2" strokeLinejoin="round">
        <circle cx="9" cy="17.5" r="3.6" />
        <circle cx="19" cy="17.5" r="3.6" />
        <path d="M9 17.5l3-6.5h5.5L19 17.5M12 11l3 6.5M17.5 11l-.8-2.2H19" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function BarRow({
  label,
  parts,
  top,
  isPressed,
  isOff,
  onClick,
}: {
  label: string;
  parts: Stack;
  top: number;
  isPressed: boolean;
  isOff: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isPressed}
      onClick={onClick}
      {...stylex.props(s.row, isOff && s.rowOff)}>
      <span>{label}</span>
      <span {...stylex.props(s.bar)}>
        <span style={{width: \`\${(parts[0] / top) * 100}%\`, backgroundColor: isOff ? 'var(--mb-off)' : 'var(--mb-brand)'}} />
        <span style={{width: \`\${(parts[1] / top) * 100}%\`, backgroundColor: isOff ? 'var(--mb-off)' : 'var(--mb-casual)'}} />
      </span>
      <span {...stylex.props(s.num, s.end)}>{whole(height(parts))}</span>
    </button>
  );
}

function toggle<T>(list: T[], value: T, size: number): T[] {
  const next = list.includes(value) ? list.filter(item => item !== value) : [...list, value];
  return next.length === size ? [] : next;
}

const hourText = (bin: number) => \`\${bin + HOUR_FROM}:00\`;
const SEASON_TICKS: Tick[] = Array.from({length: DAYS}, (_, day) => day)
  .filter(day => day === 0 || dateOf(day).date === 1)
  .map(day => ({at: day, label: dateOf(day).month}));

export default function MetricBrushExplorer() {
  const [filters, setFilters] = useState<Filters>({...NO_FILTERS, days: [70, 132]});
  const [seasonRef, seasonWidth] = useWidth(1200);
  const set = <K extends Dimension>(name: K, value: Filters[K]) =>
    setFilters(current => ({...current, [name]: value}));
  const clear = () => setFilters(NO_FILTERS);

  const matched = useMemo(() => passing(filters), [filters]);
  const linked = useMemo(
    () => ({
      days: stacks(passing(filters, 'days'), DAYS, trip => trip.day),
      hours: stacks(passing(filters, 'hours'), HOUR_BINS, hourBin),
      lengths: stacks(passing(filters, 'lengths'), LENGTH_BINS, lengthBin),
      weekdays: stacks(passing(filters, 'weekdays'), 7, trip => trip.day % 7),
      riders: stacks(passing(filters, 'riders'), 2, trip => (trip.isMember ? 0 : 1)),
    }),
    [filters],
  );
  const [low, high] = filters.days ?? [0, DAYS - 1];
  const hidden = useMemo(() => {
    const keep = new Set(matched);
    return TRIPS.filter(trip => within(trip.day, filters.days) && !keep.has(trip));
  }, [matched, filters.days]);

  const summary = summarize(matched);
  const isFiltered = matched.length !== TRIPS.length;
  const weekdayTop = Math.max(1, ...linked.weekdays.map(height));
  const riderTop = Math.max(1, ...linked.riders.map(height));

  const hoursText =
    filters.hours && \`\${hourText(filters.hours[0])} to \${hourText(filters.hours[1] + 1)}\`;
  const lengthsText =
    filters.lengths &&
    (filters.lengths[1] === LENGTH_BINS - 1
      ? \`\${filters.lengths[0] * LENGTH_STEP} min or more\`
      : \`\${filters.lengths[0] * LENGTH_STEP} to \${(filters.lengths[1] + 1) * LENGTH_STEP} min\`);
  const weekdaysText = (() => {
    const days = [...filters.weekdays].sort((a, b) => a - b);
    if (days.join() === '0,1,2,3,4') return 'Weekdays';
    if (days.join() === '5,6') return 'Weekends';
    return days.map(day => WEEKDAYS[day]).join(', ');
  })();
  const chips: {name: Dimension; label: string}[] = [];
  if (filters.days) chips.push({name: 'days', label: \`\${dayText(low)} to \${dayText(high)}\`});
  if (hoursText) chips.push({name: 'hours', label: hoursText});
  if (lengthsText) chips.push({name: 'lengths', label: lengthsText});
  if (weekdaysText) chips.push({name: 'weekdays', label: weekdaysText});
  if (filters.riders.length > 0) {
    chips.push({name: 'riders', label: filters.riders[0] === 'member' ? 'Members' : 'Casual riders'});
  }

  const metrics = [
    {label: 'Trips', value: whole(summary.count), all: \`of \${whole(OVERALL.count)}\`},
    {
      label: 'Median length',
      value: summary.count === 0 ? '–' : \`\${Math.round(summary.median)} min\`,
      all: \`\${Math.round(OVERALL.median)} overall\`,
    },
    {
      label: 'Average distance',
      value: summary.count === 0 ? '–' : \`\${summary.km.toFixed(1)} km\`,
      all: \`\${OVERALL.km.toFixed(1)} overall\`,
    },
    {
      label: 'On an electric bike',
      value: summary.count === 0 ? '–' : \`\${Math.round(summary.electric)}%\`,
      all: \`\${Math.round(OVERALL.electric)}% overall\`,
    },
  ];

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <Heading level={1} xstyle={s.title} style={{fontSize: 16, lineHeight: '24px'}}>
                Harbor Bikes trips
              </Heading>
              {isFiltered && <Button variant="ghost" size="sm" label="Clear filters" onClick={clear} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <div aria-live="polite" {...stylex.props(s.metrics)}>
                {metrics.map(metric => (
                  <div key={metric.label}>
                    <div {...stylex.props(s.metricLabel)}>{metric.label}</div>
                    <div {...stylex.props(s.metricLine)}>
                      <span {...stylex.props(s.metricValue)}>{metric.value}</span>
                      <span {...stylex.props(s.note, s.num)}>{metric.all}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div {...stylex.props(s.filters)}>
                {chips.map(chip => (
                  <Token
                    key={chip.name}
                    label={chip.label}
                    onRemove={() => set(chip.name, NO_FILTERS[chip.name])}
                  />
                ))}
                <div {...stylex.props(s.questions)}>
                  {QUESTIONS.map(question => (
                    <Button
                      key={question.label}
                      variant="secondary"
                      size="sm"
                      label={question.label}
                      onClick={() => setFilters(question.filters)}
                    />
                  ))}
                </div>
              </div>

              <section {...stylex.props(s.panel)}>
                <div {...stylex.props(s.panelHead)}>
                  <h2 {...stylex.props(s.sectionTitle)}>Trips a day</h2>
                  <span {...stylex.props(s.note)}>Drag to zoom into part of the season</span>
                  <span {...stylex.props(s.legend)}>
                    <span {...stylex.props(s.legendItem)}>
                      <span style={{backgroundColor: 'var(--mb-brand)'}} {...stylex.props(s.dot)} />
                      Members
                    </span>
                    <span {...stylex.props(s.legendItem)}>
                      <span style={{backgroundColor: 'var(--mb-casual)'}} {...stylex.props(s.dot)} />
                      Casual
                    </span>
                  </span>
                </div>
                <BrushChart
                  label="Dates"
                  bins={linked.days}
                  all={ALL.days}
                  range={filters.days}
                  plotHeight={72}
                  minSpan={3}
                  ticks={SEASON_TICKS}
                  describe={dayText}
                  onChange={range => set('days', range)}
                />
                {/* Ties the brushed days to the full width of the view below. */}
                <div ref={seasonRef}>
                  <svg
                    height={22}
                    viewBox={\`0 0 \${seasonWidth} 22\`}
                    aria-hidden="true"
                    {...stylex.props(s.svg)}>
                    <polygon
                      points={\`\${(low / DAYS) * seasonWidth},0 \${((high + 1) / DAYS) * seasonWidth},0 \${seasonWidth},22 0,22\`}
                      fill="var(--mb-brand-soft)"
                    />
                  </svg>
                </div>
                <ZoomedTrips low={low} high={high} shown={matched} hidden={hidden} onClear={clear} />
              </section>

              <div {...stylex.props(s.lower)}>
                <section {...stylex.props(s.panel)}>
                  <div {...stylex.props(s.panelHead)}>
                    <h2 {...stylex.props(s.sectionTitle)}>Start time</h2>
                    <span {...stylex.props(s.range, s.num)}>{hoursText ?? 'All day'}</span>
                  </div>
                  <BrushChart
                    label="Start time"
                    bins={linked.hours}
                    all={ALL.hours}
                    range={filters.hours}
                    plotHeight={168}
                    ticks={[0, 3, 7, 11, 15, 19].map(bin => ({at: bin, label: hourText(bin)}))}
                    describe={hourText}
                    onChange={range => set('hours', range)}
                  />
                </section>
                <section {...stylex.props(s.panel)}>
                  <div {...stylex.props(s.panelHead)}>
                    <h2 {...stylex.props(s.sectionTitle)}>Trip length</h2>
                    <span {...stylex.props(s.range, s.num)}>{lengthsText ?? 'Any length'}</span>
                  </div>
                  <BrushChart
                    label="Trip length"
                    bins={linked.lengths}
                    all={ALL.lengths}
                    range={filters.lengths}
                    plotHeight={168}
                    ticks={[0, 5, 10, 15].map(bin => ({
                      at: bin,
                      label: bin === 0 ? '0' : \`\${bin * LENGTH_STEP} min\`,
                    }))}
                    describe={bin => \`\${bin * LENGTH_STEP} minutes\`}
                    onChange={range => set('lengths', range)}
                  />
                </section>
                <section {...stylex.props(s.panel, s.lowerWide)}>
                  <div {...stylex.props(s.panelHead)}>
                    <h2 {...stylex.props(s.sectionTitle)}>Day and rider</h2>
                  </div>
                  {WEEKDAYS.map((name, day) => (
                    <BarRow
                      key={name}
                      label={name}
                      parts={linked.weekdays[day]}
                      top={weekdayTop}
                      isPressed={filters.weekdays.includes(day)}
                      isOff={filters.weekdays.length > 0 && !filters.weekdays.includes(day)}
                      onClick={() => set('weekdays', toggle(filters.weekdays, day, 7))}
                    />
                  ))}
                  <div {...stylex.props(s.gap)} />
                  {(['member', 'casual'] as const).map((rider, i) => (
                    <BarRow
                      key={rider}
                      label={i === 0 ? 'Member' : 'Casual'}
                      parts={linked.riders[i]}
                      top={riderTop}
                      isPressed={filters.riders.includes(rider)}
                      isOff={filters.riders.length > 0 && !filters.riders.includes(rider)}
                      onClick={() => set('riders', toggle(filters.riders, rider, 2))}
                    />
                  ))}
                </section>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};